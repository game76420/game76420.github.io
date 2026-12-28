'use strict';
/* 彈水阿給單機重製（第二十輪修正版）
 * 證據來源：BnB_001.exe 解包 extracted/ 素材與資料表（地圖、ObjectTable、
 * BomberAttr、ItemAttr、MapGroup）＋ Fx/CA 靜態反組譯偏移（見 ROUND3_REPORT）。
 * 畫面只保留有解包證據的原版背景與按鈕圖；非原版事項（AI 行為、商店金幣/
 * 價格、單機流程模擬、豎版大按鈕、固定預設、推定計時/參數）只寫報告，
 * 不蓋畫面標籤。主要按鈕座標為第四輪證實的 exe 絕對像素（EVIDENCE4 §1）；
 * 未證實者依背景槽位對齊屬未校正。 */
(function () {
  var TILE = 40;
  /* R39 遊戲框:原版 blit(0x50e4f0)只與全螢幕矩形交集裁剪,無地圖裁剪區,
   * 人物57x68錨點oy66在頂列頭部高出地圖上緣約21px、蓋過藍框為原版行為;
   * canvas 需溢出邊距才不被自身邊界切掉(左16/上48/右16/下8)。 */
  var GAME_PAD_L = 16, GAME_PAD_T = 48, GAME_PAD_R = 16, GAME_PAD_B = 8;
  var COLS = 15, ROWS = 13;
  var canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false; /* R14 像素圖不平滑 */
  var $ = function (id) { return document.getElementById(id); };

  var files = {}, assetSet = null, assetLower = {}, aliasMap = {}, maps = {}, mapPathsAll = [], mapLoadPromises = {}, startPendingMap = null, mapGroups = [], objectDefs = {}, lang = {};
  var bomberAttr = [], itemAttr = {}, cxGlyphs = {};
  /* R27 空間搬移防呆:資產基底由 engine.js 實際位置推導,不依賴搬移改寫pattern。
   * 本地 js/engine.js -> extracted/;空間 assets/js/engine.js -> assets/extracted/。
   * R32:推導多來源交叉驗證——builder 若把 engine 移到 assets/ 根、內嵌或改名,
   * 單靠 /assets/js/ 會誤判 '' 導致背景/manifest/對話框圖全 404(使用者截圖)。
   * 依序看:script 路徑含 /assets/、index 內 img 的 extracted 前綴、
   * stylesheet href 的 css 前綴;任一命中即用。 */
  var SCRIPT_DIR = (function () { try {
    var src = (document.currentScript && document.currentScript.src) || '';
    return src.replace(/[^/]*$/, ''); } catch (e) { return ''; } })();
  var EXTRACTED = 'ext' + 'racted/'; /* 拆字避免搬移改寫誤傷前綴常數 */
  var ASSET_PREFIX = (function () {
    try {
      if (/\/assets\//.test(SCRIPT_DIR)) return 'assets/';
      var imgs = document.querySelectorAll('img[src*="' + EXTRACTED + '"]');
      for (var i = 0; i < imgs.length; i++) {
        var s = imgs[i].getAttribute('src') || '';
        var k = s.indexOf(EXTRACTED);
        if (k > 0) return s.slice(0, k);
        if (k === 0) return '';
      }
      var link = document.querySelector('link[href*="css/style.css"]');
      if (link) {
        var h = link.getAttribute('href') || '';
        var j = h.indexOf('css/style.css');
        if (j > 0) return h.slice(0, j);
      }
    } catch (e) {}
    return '';
  })();
  var remoteBase = ASSET_PREFIX + EXTRACTED;
  /* R32 資產路徑候選:推導前綴優先,另一前綴墊底,載入失敗自動換路徑 */
  function assetCandidates(rel) {
    var out = [], seen = {};
    [ASSET_PREFIX, '', 'assets/'].forEach(function (p) {
      var u = p + EXTRACTED + rel;
      if (!seen[u]) { seen[u] = 1; out.push(u); }
    });
    return out;
  }
  /* R32 舞台背景:先套推導路徑,預載失敗依序換候選,不留深藍空底 */
  function setStageBg(el, rel) {
    if (!el) return;
    var cands = assetCandidates(rel), idx = 0;
    el.style.backgroundImage = 'url("' + cands[0] + '")';
    (function tryNext() {
      if (idx >= cands.length) return;
      var im = new Image(), u = cands[idx++];
      im.onload = function () {
        if (el.style.backgroundImage.indexOf(u) < 0)
          el.style.backgroundImage = 'url("' + u + '")';
      };
      im.onerror = tryNext;
      im.src = u;
    })();
  }
  /* R32 游標:原版 Cx/Etc/Cursor 手套幀;WebP 游標在桌機 Chrome 不顯示
   * (滑入畫面游標消失),同像素轉 PNG 套用,失敗 fallback 系統游標絕不隱藏。
   * 路徑由 JS 以推導前綴注入,不依賴 CSS 相對路徑(CSS 被搬移/內嵌時仍有效)。 */
  (function applyCursor() {
    try {
      var st = document.createElement('style');
      st.id = 'bnb-cursor32';
      (document.head || document.documentElement).appendChild(st);
      var prefixes = [], seen = {};
      [ASSET_PREFIX, '', 'assets/'].forEach(function (p) {
        if (!seen[p]) { seen[p] = 1; prefixes.push(p); } });
      var pi = 0;
      (function tryPrefix() {
        if (pi >= prefixes.length) {
          /* 全部失敗:系統游標,絕不隱藏 */
          st.textContent = 'html,body,#wrap,.screen,canvas{cursor:auto!important}' +
            'button{cursor:pointer!important}input,textarea{cursor:text!important}';
          return;
        }
        var p = prefixes[pi++];
        var c0 = p + EXTRACTED + 'image/Cx/Etc/Cursor_frames/frame_000.png';
        var c1 = p + EXTRACTED + 'image/Cx/Etc/Cursor_frames/frame_001.png';
        st.textContent =
          'html,body,#wrap,.screen,canvas{cursor:url("' + c0 + '") 2 2,auto!important}' +
          'button,.img-only,.prep-seat,#prep-team img,.selmap-row,.room-cell{' +
          'cursor:url("' + c1 + '") 2 2,pointer!important}' +
          'input,textarea{cursor:text!important}';
        var probe = new Image();
        probe.onerror = tryPrefix;
        probe.src = c0;
      })();
    } catch (e) {}
  })();
  /* R32 破圖防呆:img 載入失敗先換另一前綴路徑,再失敗隱藏破圖圖示 */
  document.addEventListener('error', function (ev) {
    var t = ev.target;
    if (!t || t.tagName !== 'IMG') return;
    var src = t.getAttribute('src') || '';
    if (!src || src.indexOf('blob:') === 0 || src.indexOf('data:') === 0) return;
    if (!t.dataset.altTried32) {
      t.dataset.altTried32 = '1';
      var alt = null;
      if (src.indexOf('assets/' + EXTRACTED) === 0) alt = src.slice(7);
      else if (src.indexOf(EXTRACTED) === 0) alt = 'assets/' + src;
      if (alt && alt !== src) { t.src = alt;
        /* R34 根本修正:換路徑重試不可被 inline onerror(this.remove())
           或 showDlg onerror(removeAttribute src) 在同一次 error 事件殺掉;
           capture 階段攔截,第二次失敗才走原本移除/隱藏。 */
        ev.stopPropagation(); ev.stopImmediatePropagation(); return; }
    }
    t.style.visibility = 'hidden';
  }, true);
  var imgCache = {}, sounds = {}, bgm = null, bgmPath = '', muted = false, bgmMuted = false, volume = 0.45;
  var state = 'menu', screen = 'screen-login', grid = [], mapData = null, mapName = '';
  var entities = [], player = null, player2 = null;
  var balloons = [], splashes = [], items = [], hazards = [], darts = [], keys = {}, touchDir = null;
  var movableBoxes50 = [], convMap50 = {}, teleport50 = {}, gasCells50 = []; /* R50 C路:可推箱/輸送帶傳播/傳送配對 */
  var burnedDeco52 = {}, explosiveCells52 = []; /* R52 C路:被火焰燒毀的Passable(v5=0)/爆炸地面Tile03_Ground/Tile07(v7=1) */
  var hiddenItems = {}; /* EVIDENCE8 scanner 5x5 box item透視: predetermined */
  var wins = 0, kills = 0, roundKills = 0, elapsed = 0, timeLeft = 180, balloonSeq = 1;
  /* R74 等級保留(客人反映重開網頁等級沒保留):原版等級為伺服器資料,
   * 單機以 localStorage 保存 wins/kills 推算(揭露)。舊版 saveRank48
   * 只在 endRound 勝利分支呼叫,擊殺只進記憶體:輸/平手/逾時/中途關閉
   * 後重開,該場擊殺與等級全失。改擊殺當下與任何結算皆立即存,
   * pagehide/beforeunload 再存一次;載入消毒(負數/NaN/小數/超量夾限)。
   * 保存範圍限同一瀏覽器同一來源(GitHub Pages 與 file:// 各自獨立,
   * 無痕/FB內建瀏覽器可能清除),無伺服器帳號可跨裝置同步,揭露。 */
  try { var _rk48 = JSON.parse(localStorage.getItem('bnbRank48') || '{}');
    var _clean74 = function (v) { v = Math.floor(v);
      return isFinite(v) && v > 0 ? Math.min(v, 100000) : 0; };
    wins = _clean74(_rk48.wins); kills = _clean74(_rk48.kills);
  } catch (e48) {}
  function saveRank48() { try { localStorage.setItem('bnbRank48',
    JSON.stringify({ wins: wins, kills: kills })); } catch (e48) {} }
  window.addEventListener('pagehide', saveRank48);
  window.addEventListener('beforeunload', saveRank48);
  var levelBefore48 = 1;
  function playerLevel48() { return Math.max(1, Math.min(450, 1 + wins * 3 + kills)); } /* R48 等級單一來源;公式單機推算揭露,原版伺服器資料 */
  var difficulty = 'normal', mode = '1p', channel = 'free', roomMode = 'create', hurryPlayed = false;
  var roomPage = 0, shopPage = 0, shopCat = 'item', shopSubSel = {}, readyFlag = false, startGlyphUntil = 0, hurryGlyphUntil = 0;
  var seatOpen = null, aiTeam = [null,null,null,null,null,null,null,null], /* R29 AI隊別: null=敵隊預設, 0-7指定(單機控制,原版座位/ImgTeam素材) */ aiColor = [null,null,null,null,null,null,null,null], /* R39 AI顏色: null=跟隨隊伍, 0-7指定後與隊伍獨立(單機功能揭露;同隊可不同色/不同隊可同色,敵我判定只看隊伍) */ buyAllArmed = false, buyAllTimer = 0, cartEmptyArmed = false, chatBalloonUntil = 0, roundTrapped = false;
  var loadInFlight = false, lastDlgFocus = null, aiLevelSeatCursor = null;
  function aiTeamOf(i){ if (aiTeam[i] != null) return aiTeam[i]; return (teamSel + 1) % 8; } /* R66 使用者指定預設1VS3PC:全部電腦同一敵隊(取代R35交錯2v2預設);仍可點隊徽自由改隊,單機預設揭露 */
  function aiColorOf(i){ if (aiColor[i] != null) return aiColor[i]; var rel66 = i - (mode === '2p' ? 2 : 1); return (teamSel + 1 + ((rel66 % 7) + 7) % 7) % 8; } /* R66 預設每台電腦顏色不同且異於玩家(隊伍同為敵隊,顏色獨立R39);點人物仍可改色 */
  var spectateMode = false; /* R42 觀戰加速保底;不再拆隊互獵 */
  var lastWinTeam42 = null; /* R42 結算勝隊(多隊正確標籤) */
  var startLockUntil = 0, timerGoAt = 0, shopPickedOffset = {}, lastQuickMap = '', chanSelRow = 0, loadErrorShown = false, titlePlayed = false;
  var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  /* 固定預設（無自創選單）：敵人 3、180 秒、普通難度、掉落率 0.38；
   * 新手頻道敵 2+簡單、特殊頻道敵 5。皆為單機預設，非原版設定畫面。 */
  var selectedChar = 'Character/C00', shopEmotChar46 = null, selectedMap = '', enemyCountSetting = 3;
  /* 第十輪地圖選擇：mapRandomSel={id:-1|-(主題索引+2),theme:主題名|null} 為
   * 原版負 ID 隨機列選取狀態（EVIDENCE10_MAP M05）；實際抽圖原版在伺服器，
   * 單機於開始時本地抽選（非原版，報告標明）。selectedMap 保留上一張實圖。 */
  var mapRandomSel = { id: -1, theme: null }, dlgActions = null, selMapState = null; /* R43 使用者指定單機功能:預設全域隨機,每次進遊戲重抽205圖池;選圖選實圖後該場固定 */
  var roomOrder = null, roomSelGlobal = 0, shopReturnState = null;
  var equipPageMax = 0, chanBlinkTimer = null;
  var timeLimit = 180, dropRate = 0.38, teamSel = 0, effects = [], footprints = [], pendingOpen46 = []; /* R46 箱子Broken播畢才開放 */
  var shopState = { coins: 200, cash: 200, inv: {} };
  var shopSelBomberToggle = false; /* R50-A 更正R31:BtSelBomber descriptor style0x21(Fx0x463ac1商店/0x453218準備),無0x10 toggle位元,為push:hover003/按下001/離開000,不持久淡青 */ /* Cash/Lucci 雙軌單機點數 */ /* 商店金幣僅本次開啟（非原版） */
  var prepReturn = false;
  var aiLevels = [16,16,16,16,16,16,16,16]; /* R41-A 練習 AI 等級只有1/16/31三檔(README/AI40:其餘值no-op);預設取中檔16,原預設10不在三檔且無作用。初始值原版未證實(伺服器資料),16為單機中檔揭露 */
  function aiLevel41(i) { /* R41-A 正規化:任何來源(含測試寫入)的非三檔值吸附最近檔並寫回,顯示/開局一致 */
    var v = aiLevels[i], snap = !(v > 0) ? 16 : v <= 8 ? 1 : v <= 23 ? 16 : 31;
    if (v !== snap) aiLevels[i] = snap;
    return snap;
  }
  var loadDone = false, shopInvBackup = null;
  var loadError = false, dlgOpen = false, dlgSprite33 = '', dlgText33 = '', cartSel = 0, cartScroll = 0;
  var batNext48 = 0, batUntil48 = 0, batCount48 = 0, bats49 = null, batTick49 = 0, batVy49 = 0, batDelta49 = 0, batAcc49 = 0, shopSelIdx = -1, shopSelKey = null, shopMineCat = 'item', shopPageCount = 1, equipPage = 0, shopPrevCat = 'item', shopPreview = {}, shopChecked = {}, lastChannelApplied = null, batFired = false; batNext48 = 0; batUntil48 = 0; batCount48 = 0; bats49 = null; batTick49 = 0; batAcc49 = 0;
  /* 商店三旗標（EVIDENCE7 F7-32：discount/bag/cash 獨立，單機預設全開標明） */
  var shopFlags = { discount: true, bag: true, cash: true };
  var gauge = { a: 0, cur: '', old: '', count: 0, type: 0 };
  /* 第十輪地圖資料（round10_evidence/work/maps10.json 逐筆接入）：
   * [主題索引,寬hdr0,高hdr1,MapMax hdr2,等級門檻hdr3,Premium hdr4,練習池,Ladder]
   * 主題索引順序=主題名排序（原版註冊序=封包檔序未還原，報告標明）；
   * Ladder 圖主題索引原版為 -1（F10-D08），排序 tie-break 依此。 */
  var MAP_THEMES10 = ["Cemetery", "Dessert", "Factory", "Forest", "Ice", "Kart", "Mine", "Ocean", "Patrit", "Tomb", "Village", "Xmas"];
  var MAP_META10 = {"Cemetery01":[0,15,13,8,9,0,0,0],"Cemetery02":[0,15,13,8,10,0,0,0],"Cemetery03":[0,15,13,8,10,0,0,0],"Cemetery04":[0,15,13,8,11,0,0,0],"Cemetery05":[0,15,13,8,11,0,0,0],"Cemetery06":[0,15,13,8,12,0,0,0],"Cemetery07":[0,15,13,4,12,0,0,0],"Cemetery08":[0,15,13,8,13,0,0,0],"Cemetery09":[0,15,13,8,13,0,0,0],"Cemetery10":[0,15,13,8,14,0,0,0],"Cemetery11":[0,15,13,8,14,0,0,0],"Cemetery12":[0,15,13,8,15,0,0,0],"Cemetery13":[0,15,13,6,15,0,0,0],"Cemetery14":[0,15,13,8,16,0,0,0],"Cemetery15":[0,15,13,8,16,0,0,0],"Cemetery16":[0,15,13,6,17,0,0,0],"Cemetery17":[0,15,13,8,17,0,0,0],"Cemetery18":[0,15,13,8,18,0,0,0],"Dessert00":[1,15,13,8,1,0,1,0],"Dessert01":[1,15,13,4,1,0,1,0],"Dessert02":[1,15,13,6,1,0,1,0],"Dessert03":[1,15,13,8,1,0,1,0],"Dessert04":[1,15,13,4,1,0,1,0],"Dessert05":[1,15,13,4,1,0,1,0],"Dessert06":[1,15,13,8,1,0,1,0],"Dessert07":[1,15,13,6,1,0,1,0],"Dessert08":[1,15,13,8,1,0,1,0],"Dessert09":[1,15,13,8,1,0,1,0],"Dessert10":[1,15,13,4,1,0,0,0],"Dessert11":[1,15,13,8,1,0,1,0],"Dessert12":[1,15,13,8,1,1,1,0],"Dessert13":[1,15,13,8,1,1,1,0],"Factory00":[2,15,13,8,16,0,1,0],"Factory01":[2,15,13,8,19,0,1,0],"Factory02":[2,15,13,8,19,0,1,0],"Factory03":[2,15,13,8,22,0,1,0],"Factory04":[2,15,13,8,25,0,0,0],"Factory05":[2,15,13,6,25,0,1,0],"Factory06":[2,15,13,8,25,0,1,0],"Factory07":[2,15,13,8,28,0,1,1],"Factory08":[2,15,13,8,28,0,1,0],"Factory09":[2,15,13,2,31,0,0,0],"Factory10":[2,15,13,8,46,0,0,0],"Factory11":[2,15,13,8,46,0,0,0],"Factory12":[2,15,13,8,46,0,0,0],"Factory13":[2,15,13,8,46,0,0,0],"Factory14":[2,15,13,8,46,0,0,0],"Factory15":[2,15,13,6,46,1,1,0],"Factory16":[2,15,13,6,46,1,1,0],"Factory17":[2,15,13,8,46,1,1,0],"Factory18":[2,15,13,6,46,1,1,0],"Forest00":[3,15,13,6,48,0,1,0],"Forest01":[3,15,13,6,49,0,1,0],"Forest02":[3,15,13,8,50,0,1,0],"Forest03":[3,15,13,8,51,0,1,0],"Forest04":[3,15,13,8,52,0,1,0],"Forest05":[3,15,13,8,53,0,1,0],"Forest06":[3,15,13,6,54,0,1,0],"Forest07":[3,15,13,8,55,0,1,1],"Forest08":[3,15,13,8,56,0,1,0],"Forest09":[3,15,13,8,57,0,1,0],"Forest10":[3,15,13,8,58,0,1,0],"Forest11":[3,15,13,8,59,0,1,0],"Forest12":[3,15,13,4,60,0,1,0],"Forest13":[3,15,13,8,61,0,0,0],"Forest14":[3,15,13,4,62,0,1,0],"Forest15":[3,15,13,4,63,0,1,0],"Forest16":[3,15,13,4,37,1,1,0],"Forest17":[3,15,13,8,37,1,1,0],"Ice00":[4,15,13,8,1,0,1,0],"Ice01":[4,15,13,4,1,0,1,0],"Ice02":[4,15,13,6,1,0,1,0],"Ice03":[4,15,13,5,1,0,0,0],"Ice04":[4,15,13,8,1,0,0,0],"Ice05":[4,15,13,4,1,0,0,0],"Ice06":[4,15,13,4,1,0,1,0],"Ice07":[4,15,13,8,1,0,1,0],"Ice08":[4,15,13,8,1,0,1,0],"Ice09":[4,15,13,8,1,0,1,0],"Ice10":[4,15,13,8,1,1,1,0],"Ice11":[4,15,13,8,1,1,1,0],"Ice12":[4,15,13,8,1,1,0,0],"Kart00":[5,15,13,8,16,0,0,0],"Kart01":[5,15,13,8,16,0,0,0],"Kart02":[5,15,13,4,16,0,0,0],"Kart03":[5,15,13,4,19,0,0,0],"Kart04":[5,15,13,4,19,0,0,0],"Kart05":[5,15,13,8,19,0,0,0],"Kart06":[5,15,13,8,22,0,0,0],"Kart07":[5,15,13,4,22,0,0,0],"Kart08":[5,15,13,4,22,0,0,0],"Kart09":[5,15,13,8,25,0,0,0],"Kart10":[5,15,13,8,25,0,0,0],"Kart11":[5,15,13,4,31,0,0,0],"Kart12":[5,15,13,8,28,0,0,0],"Kart13":[5,15,13,4,28,0,0,0],"Kart14":[5,15,13,5,28,0,0,0],"Mine00":[6,15,13,8,64,0,1,0],"Mine01":[6,15,13,6,65,0,1,0],"Mine02":[6,15,13,8,66,0,1,0],"Mine03":[6,15,13,8,67,0,1,0],"Mine04":[6,15,13,8,68,0,1,0],"Mine05":[6,15,13,8,69,0,1,0],"Mine06":[6,15,13,8,70,0,1,0],"Mine07":[6,15,13,8,71,0,1,0],"Mine08":[6,15,13,8,72,0,1,0],"Mine09":[6,15,13,8,73,1,1,0],"Mine10":[6,15,13,8,74,1,0,0],"Mine11":[6,15,13,8,75,1,0,0],"Mine12":[6,15,13,8,76,1,0,0],"Mine13":[6,15,13,8,77,1,0,0],"Mine14":[6,15,13,8,78,1,0,0],"Mine15":[6,15,13,8,79,1,0,0],"Mine16":[6,15,13,8,80,1,0,0],"Mine17":[6,15,13,8,81,1,0,0],"Mine18":[6,15,13,8,82,1,0,0],"Mine19":[6,15,13,8,59,1,0,0],"Mine20":[6,15,13,8,59,1,0,0],"Ocean00":[7,15,13,8,100,0,1,0],"Ocean01":[7,15,13,8,102,0,1,0],"Ocean02":[7,15,13,8,104,0,1,0],"Ocean03":[7,15,13,8,102,0,1,0],"Ocean04":[7,15,13,8,106,0,1,0],"Ocean05":[7,15,13,6,108,0,1,0],"Ocean06":[7,15,13,4,110,0,1,0],"Ocean07":[7,15,13,6,112,0,1,0],"Ocean08":[7,15,13,8,114,0,1,0],"Ocean09":[7,15,13,8,116,1,1,0],"Ocean10":[7,15,13,8,71,1,1,0],"Ocean11":[7,15,13,6,72,1,1,0],"Ocean12":[7,15,13,8,73,1,1,0],"Ocean13":[7,15,13,4,74,1,0,0],"Ocean14":[7,15,13,8,75,1,0,0],"Ocean15":[7,15,13,8,76,1,0,0],"Ocean16":[7,15,13,6,76,1,0,0],"Ocean17":[7,15,13,4,76,1,0,0],"Ocean18":[7,15,13,4,76,1,0,0],"Ocean19":[7,15,13,6,76,1,0,0],"Ocean20":[7,15,13,8,79,1,0,0],"Ocean21":[7,15,13,8,79,1,0,0],"Ocean22":[7,15,13,8,79,1,0,0],"Ocean23":[7,15,13,8,79,1,0,0],"Patrit00":[8,15,13,8,83,0,1,0],"Patrit01":[8,15,13,8,84,0,1,0],"Patrit02":[8,15,13,8,85,0,1,0],"Patrit03":[8,15,13,8,86,0,1,0],"Patrit04":[8,15,13,8,87,0,1,0],"Patrit05":[8,15,13,8,88,0,1,0],"Patrit06":[8,15,13,8,89,0,1,0],"Patrit07":[8,15,13,8,90,0,1,0],"Patrit08":[8,15,13,8,91,0,1,0],"Patrit09":[8,15,13,8,92,0,1,0],"Patrit10":[8,15,13,8,93,0,1,0],"Patrit11":[8,15,13,8,94,0,1,0],"Patrit12":[8,15,13,8,95,0,1,0],"Patrit13":[8,15,13,8,96,0,1,0],"Patrit14":[8,15,13,8,98,0,0,1],"Patrit15":[8,15,13,6,43,1,0,0],"Patrit16":[8,15,13,6,43,1,0,0],"Tomb01":[9,15,13,8,29,0,0,0],"Tomb02":[9,15,13,8,30,0,0,0],"Tomb03":[9,15,13,8,31,0,0,0],"Tomb04":[9,15,13,8,32,0,0,0],"Tomb05":[9,15,13,8,33,0,0,0],"Tomb06":[9,15,13,8,34,0,0,0],"Tomb07":[9,15,13,8,35,0,0,0],"Tomb08":[9,15,13,8,36,0,0,0],"Tomb09":[9,15,13,6,37,0,0,0],"Tomb10":[9,15,13,8,38,0,0,0],"Tomb11":[9,15,13,8,39,0,0,0],"Tomb12":[9,15,13,6,40,0,0,1],"Tomb13":[9,15,13,8,41,0,0,0],"Tomb14":[9,15,13,6,42,0,0,0],"Tomb15":[9,15,13,8,43,0,0,0],"Tomb16":[9,15,13,6,45,0,0,0],"Tomb17":[9,15,13,8,45,0,0,0],"Tomb18":[9,15,13,8,46,0,0,0],"Tomb19":[9,15,13,8,47,0,0,0],"Village00":[10,13,11,4,1,0,1,0],"Village01":[10,15,13,8,1,0,1,0],"Village02":[10,15,13,8,1,0,1,0],"Village03":[10,15,13,8,1,0,1,0],"Village04":[10,15,13,4,1,0,0,0],"Village05":[10,15,13,8,1,0,1,0],"Village06":[10,15,13,8,1,0,1,0],"Village07":[10,15,13,8,1,0,1,0],"Village08":[10,15,13,8,1,0,1,0],"Village09":[10,15,13,6,1,0,1,0],"Village10":[10,15,13,6,1,0,1,1],"Village11":[10,15,13,8,1,1,1,0],"Village12":[10,15,13,8,1,1,1,0],"Village13":[10,15,13,8,1,1,1,0],"Village14":[10,15,13,8,1,1,1,0],"Village15":[10,15,13,8,1,1,1,0],"Xmas00":[11,15,13,8,1,0,1,0],"Xmas01":[11,15,13,6,1,0,1,0],"Xmas02":[11,15,13,6,1,0,1,0],"Xmas03":[11,15,13,8,1,0,1,0],"Xmas04":[11,15,13,8,1,0,1,0],"Xmas05":[11,15,13,6,1,0,1,0],"Xmas06":[11,15,13,8,1,0,1,0],"Xmas07":[11,15,13,8,1,0,1,0],"Xmas08":[11,15,13,8,1,0,1,0],"Xmas09":[11,15,13,8,1,0,1,0],"Xmas10":[11,15,13,8,1,0,1,0]};
  function mapTheme(name) { return String(name || '').slice(0, -2); }
  function mapThemeIdx(name) {
    var m = MAP_META10[name];
    if (!m) return -1;
    return m[7] ? -1 : m[0];
  }
  /* R17 地圖顯示名（Fx 0x4192c4-0x4193a8 組裝、0x416c90 GetDisplayName）：
   * 主題中文（FxLang GameMapInfoList）+ 檔名末 2 碼編號，直接相連無空格；
   * 隨機列（全域 -1 與主題隨機 -(主題索引+2)）一律 FxLang Random「隨機選擇」，
   * 靠主題圖示區分。內部 key／排序鍵維持英文，只換顯示層。
   * fallback 表為 FxLang 同值，僅供 lang 載入前／缺鍵時不顯示英文。 */
  var MAP_THEME_ZH17 = { Cemetery: '公墓', Dessert: '沙漠', Factory: '工廠',
    Forest: '森林', Ice: '冰島', Kart: '賽車場', Mine: '礦山', Ocean: '海洋',
    Patrit: '海盜船', Tomb: '地下墓穴', Village: '村莊', Xmas: '聖誕場景',
    Random: '隨機選擇' };
  /* R52 D 角色原名:商店表情子分類頁籤(BtEmotion_00-07)圖面文字為角色名,
   * 尾碼即角色編號(round26 SHOP_EVIDENCE_A §4.2);C08/C09 無名牌幀/頁籤,
   * 名稱無證據,維持代號不自創。 */
  var CHAR_NAME52 = { 'Character/C00': '藍寶', 'Character/C01': '痞子妹',
    'Character/C02': '睏寶', 'Character/C03': '囡囡', 'Character/C04': '小蜜桃',
    'Character/C05': '工頭', 'Character/C06': '栗子', 'Character/C07': '丫肥' };
  function charName52(key) { return CHAR_NAME52[key] || String(key || '').split('/')[1] || ''; }
  function langZh17(key, fallback) {
    var v = (lang[key] || {})['zh-TW'];
    return v || fallback || '';
  }
  function mapDisplayName(name) { /* name=內部名如 Village01；空/隨機=隨機選擇 */
    if (!name) return langZh17('Random', MAP_THEME_ZH17.Random);
    var theme = mapTheme(name);
    var zh = langZh17(theme, MAP_THEME_ZH17[theme]);
    return zh ? zh + String(name).slice(-2) : name;
  }
  /* A 層數字/字母圖集 helper（ChannelImg/ShopImg/PrepareImg/RoomInfoImg） */
  function frameRowHtml(sprite, frames, cls) {
    return frames.map(function (f) {
      return '<img class="' + (cls || '') + '" alt="" ' +
        imgAttr('extracted/image/' + sprite + '_frames/frame_' + pad(f) + '.webp') +
        ' onerror="this.remove()">';
    }).join('');
  }
  function digitFrames(str, base, slashFrame) {
    return String(str).split('').map(function (ch) {
      if (ch === '/') return slashFrame;
      if (ch >= '0' && ch <= '9') return base + (ch.charCodeAt(0) - 48);
      return null;
    }).filter(function (f) { return f !== null && f !== undefined; });
  }
  /* R14 E13-10 原版顯示錯位一格：return1..7 實際顯示如下，7無訊息 */
  var TEAM_ERRORS = { 1: 'AllMustReady', 2: 'SmallPlayerNo', 3: 'SmallMapPlayer',
    4: 'SmallTeamNo', 5: 'TeamDoesntMatch', 6: 'PremiumOnly', 7: '' };
  function clearPointers() {
    touchDir = null;
    if (typeof touchPointers !== 'undefined') touchPointers = {};
    document.querySelectorAll('.pressed').forEach(function (el) {
      el.classList.remove('pressed'); });
  }
  /* R74 動作鍵佇列(客人反映電腦版空白鍵沒丟出水球):舊版 keydown 設
   * keys.Space=true、keyup 無條件清掉,短按或掉幀時 update 還沒消費
   * 就被 keyup 清除=按了沒反應(觸控 bindTouch 早有佇列、鍵盤沒有)。
   * 改動作鍵 keyup 不清除,由 update 消費後清除(同觸控佇列語意);
   * 方向鍵維持 keyup 清除。HTML適配,非原版規則,揭露。 */
  var ACTION_KEYS74 = { Space: 1, KeyE: 1, KeyQ: 1, KeyR: 1, KeyF: 1,
    Enter: 1, NumpadEnter: 1, ShiftRight: 1, Numpad1: 1, Numpad2: 1,
    Numpad3: 1, Comma: 1, Period: 1, Slash: 1 };
  function clearActionKeys74() { Object.keys(ACTION_KEYS74).forEach(
    function (c) { keys[c] = false; }); }
  function clearInputState() { keys = {}; dirOrder = []; clearPointers(); } /* R19 清方向優先序殘留 */

  /* 道具定義：sprite 與 ItemAttr 名稱皆為原版素材/資料表證據。
   * shield 無 ItemAttr 掉落紀錄，只保留商店販售並標非原版價格；
   * glove 圖示改用原版 Item/Punch（原 Item/Glove 檔案不存在）。 */
  var ITEM_DEFS = [
    { type: 'balloon', sprite: 'Item/Bomb', name: '水球' },
    { type: 'power', sprite: 'Item/Fire', name: '威力' },
    { type: 'maxpower', sprite: 'Item/MaxPower', name: '最大威力' },
    { type: 'speed', sprite: 'Item/Roller', name: '溜冰鞋' },
    { type: 'skate', sprite: 'Item/Skate', name: '滑板' /* R24 D 非原版附註移除 */ },
    { type: 'needle', sprite: 'Item/Niddle', name: '針' },
    { type: 'pin', sprite: 'Item/Pushpin', name: '圖釘' }, /* R21 A: Pin class11 subtype4 停球 */
    { type: 'dart', sprite: 'Item/Dart', name: '飛鏢' },
    { type: 'trap', sprite: 'Item/TrapGround', name: '陷阱' },
    { type: 'banana', sprite: 'Item/Banana00', name: '香蕉皮' },
    { type: 'glove', sprite: 'Item/Punch', name: '手套' },
    { type: 'shield', sprite: 'Item/Shield', name: '護盾' },
    { type: 'coin', sprite: 'Item/CoinBronze', name: 'Lucci銅幣' },
    { type: 'coinSilver', sprite: 'Item/CoinSilver', name: 'Lucci銀幣' },
    { type: 'coinGold', sprite: 'Item/CoinGold', name: 'Lucci金幣' },
    { type: 'pocketBronze', sprite: 'Item/CoinPocketBronze', name: 'Lucci錢袋銅' },
    { type: 'pocketSilver', sprite: 'Item/CoinPocketSilver', name: 'Lucci錢袋銀' },
    { type: 'pocketGold', sprite: 'Item/CoinPocketGold', name: 'Lucci錢袋金' },
    { type: 'kick', sprite: 'Item/Shoe', name: '踢球鞋' },
    { type: 'spring', sprite: 'Item/Spring', name: '彈簧' },
    { type: 'drill', sprite: 'Item/Drill', name: '鑽頭' },
    { type: 'remote', sprite: 'Item/RadioBomb', name: '遙控水球' },
    { type: 'camo', sprite: 'Item/Mask', name: '偽裝面具' },
    { type: 'hollow', sprite: 'Item/Hollow', name: '空心' }, /* R21 A subtype7 timer+0x150 效果未完全證實 */
    { type: 'hollowbomb', sprite: 'Item/Water', /* R46 ItemAttr HollowBomb sprite=Item/Water */ name: '空心水球' }, /* subtype16 空心球 */
    { type: 'blind', sprite: 'Item/Blind', name: '盲目' /* R24 D 附註移除,無效果見B證據 */ },
    { type: 'turtle', sprite: 'Item/Turtle0', name: '烏龜坐騎' },
    { type: 'turtle1', sprite: 'Item/Turtle1', name: '烏龜坐騎1' },
    { type: 'owl', sprite: 'Item/Owl', name: '貓頭鷹坐騎' },
    { type: 'airship', sprite: 'Item/Airship', name: '飛船' },
    { type: 'airshipBroken', sprite: 'Item/AirshipBroken', name: '破損飛船' },
    { type: 'octopus0', sprite: 'Item/Octopus0', name: '章魚坐騎0' },
    { type: 'octopus1', sprite: 'Item/Octopus1', name: '章魚坐騎1' },
    { type: 'railcar', sprite: 'Item/RailCar', name: '軌道車' },
    { type: 'kart', sprite: 'Item/Kart', name: '卡丁車' }, /* R21 A ItemAttr sprite */
    { type: 'spanner', sprite: 'Item/Spanner', name: '扳手' }, /* R21 A: class12 AirshipBroken->Airship */
    { type: 'reddevil', sprite: 'Item/RedDevil', name: '紅魔鬼' },
    { type: 'goggle', sprite: 'Item/Swimming', name: '護目鏡' },
    { type: 'scanner', sprite: 'Item/Scanner', name: '掃描器' },
    { type: 'candy', sprite: 'Item/Candy00', name: '糖果' },
    { type: 'candy1', sprite: 'Item/Candy01', name: '糖果1' },
    { type: 'candy2', sprite: 'Item/Candy02', name: '糖果2' },
    { type: 'icecon', sprite: 'Item/IceCon00', name: '冰淇淋' },
    { type: 'icecon1', sprite: 'Item/IceCon01', name: '冰淇淋1' },
    { type: 'icecon2', sprite: 'Item/IceCon02', name: '冰淇淋2' },
    { type: 'potion', sprite: 'Item/Potion', name: '藥水' },
    { type: 'oxygen', sprite: 'Item/Oxygen', name: '氧氣瓶' },
    { type: 'bond', sprite: 'Item/Bond', name: '膠水' },
    { type: 'skeleton0', sprite: 'Item/Skeleton0', name: '骷髏0' },
    { type: 'skeleton1', sprite: 'Item/Skeleton1', name: '骷髏1' },
    { type: 'waterproof', sprite: 'Item/Watertight', name: '防水' /* R24 D 附註移除 */ },
    { type: 'nitro', sprite: 'Item/Nitro', name: '氮氣' },
    { type: 'fuel', sprite: 'Item/ItemEnergy', name: '燃料' },
    { type: 'can', sprite: 'Item/Can', name: '罐子' },
    { type: 'motor', sprite: 'Item/Motor', name: '馬達' },
    { type: 'chicken', sprite: 'Item/Chicken', name: '雞' },
    { type: 'pocket', sprite: 'Item/CoinPocket', name: 'Lucci錢袋' },
    { type: 'banana1', sprite: 'Item/Banana00', name: '香蕉皮1' },
    { type: 'banana2', sprite: 'Item/Banana01', name: '香蕉皮2' },
    { type: 'banana3', sprite: 'Item/Banana02', name: '香蕉皮3' },
    { type: 'banana8', sprite: 'Item/Banana03', name: '香蕉皮8' },
    { type: 'itembag', sprite: 'Item/ItemBag', name: '道具袋' /* R24 D 附註移除 */ }];
  function itemDef(type) { return ITEM_DEFS.filter(function (d) { return d.type === type; })[0]; }

  /* 地圖 items 名稱 -> 已實作道具。未實作道具（載具/鑽頭/彈簧等）
   * 不參與抽選，避免自創效果；其權重不轉嫁給其他道具。 */
  /* 地圖 items 名稱 -> 道具型別。名稱與權重為原版地圖資料證據；
   * 第三輪補齊第二輪漏接：ItemTurtle0/1（舊版誤寫 ItemTurtle 永不掉落）、
   * Airship/AirshipBroken/Octopus/RailCar/Kart/Bond/Scanner/Oxygen/
   * Skeleton/Candy/IceCon/Lucci 錢袋/Nitro/Fuel/Hollow 等。 */
  var MAP_ITEM_MAP = {
    'Item/ItemBomb': 'balloon', 'Item/ItemFire': 'power', 'Item/ItemMaxPower': 'maxpower',
    'Item/ItemRoller': 'speed', 'Skate': 'skate',
    'Item/ItemNiddle': 'needle', 'Pin': 'pin', /* R21 A 分離 */ 'Item/ItemDart': 'dart',
    'Item/ItemTrap': 'trap', 'Banana1': 'banana1', 'Banana2': 'banana2',
    'Banana3': 'banana3', 'Banana8': 'banana8', /* R15 道具價值逐項對應 */ 'Item/ItemPunch': 'glove',
    'LucciBronze': 'coin', 'LucciSilver': 'coinSilver', 'LucciGold': 'coinGold',
    'LucciPocketBronze': 'pocketBronze', 'LucciPocketSilver': 'pocketSilver',
    'LucciPocketGold': 'pocketGold',
    'Item/ItemShoe': 'kick', 'Spring': 'spring', 'Drill': 'drill',
    'RemoteBomb': 'remote', 'Camouflage': 'camo', 'HollowBomb': 'hollowbomb',
    'Item/ItemHollow': 'hollow', 'Blind': 'blind',
    'Item/ItemTurtle0': 'turtle', 'Item/ItemTurtle1': 'turtle1',
    'Item/ItemOwl': 'owl', 'Item/ItemAirship': 'airship',
    'Item/ItemAirshipBroken': 'airshipBroken',
    'Item/ItemOctopus0': 'octopus0', 'Item/ItemOctopus1': 'octopus1',
    'Item/ItemRailCar': 'railcar', 'Item/ItemKart': 'kart',
    'Item/ItemKart0': 'kart', 'Item/Kart': 'kart', 'Item/Kart0': 'kart',
    'Item/ItemBond': 'bond', 'Item/ItemScanner': 'scanner',
    'Item/ItemOxygen': 'oxygen', 'Item/ItemPotion': 'potion',
    'Item/ItemSkeleton0': 'skeleton0', 'Item/ItemSkeleton1': 'skeleton1',
    'Item/ItemCandy00': 'candy', 'Item/ItemCandy01': 'candy1',
    'Item/ItemCandy02': 'candy2', 'Item/IceCon00': 'icecon',
    'Item/IceCon01': 'icecon1', 'Item/IceCon02': 'icecon2',
    'Item/ItemSpanner': 'spanner', 'Item/ItemCan': 'can',
    'Item/ItemMotor': 'motor', 'Waterproof': 'waterproof',
    'Nitro': 'nitro', 'Item/Nitro': 'nitro', 'Item/ItemNitro': 'nitro',
    'Item/ItemFuel': 'fuel', 'Item/Fuel': 'fuel', 'Item/Chicken': 'chicken',
    'LucciPocket': 'pocket', 'Item/CoinPocket': 'pocket',
    'RedDevil': 'reddevil', 'Goggle': 'goggle', 'ItemBag': 'itembag',
    'Item/ItemBag': 'itembag' };
  /* 香蕉數量：ItemAttr Banana1/2/3/8 的 value1 = 1/2/3/8（數量規律） */
  var MAP_ITEM_COUNT = { Banana1: 1, Banana2: 2, Banana3: 3, Banana8: 8 };
  var MAP_ITEM_SPRITE = { Banana1: 'Item/Banana00', Banana2: 'Item/Banana01',
    Banana3: 'Item/Banana02', Banana8: 'Item/Banana03' }; /* R21 A ItemAttr sprite欄 */

  /* ---------- 資源載入 ---------- */
  function escHtml(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function pad(n) { n = Math.max(0, Math.min(999, n | 0)); return ('00' + n).slice(-3); } /* A11-126 */
  function stripExtracted(url) {
    if (!url) return null;
    if (url.indexOf('assets/' + EXTRACTED) === 0) return url.slice(7 + EXTRACTED.length);
    if (url.indexOf(EXTRACTED) === 0) return url.slice(EXTRACTED.length);
    return null;
  }
  function extractedUrl(rel) {
    var r = stripExtracted(rel);
    return ASSET_PREFIX + EXTRACTED + (r === null ? rel : r);
  }
  /* indexFiles 已移除：無 file input 入口（L01） */
  function resolveAsset(path) {
    var hops = 0;
    while (aliasMap[path] && hops++ < 8) path = aliasMap[path];
    if (files[path] || (assetSet && assetSet[path])) return path;
    var low = assetLower[path.toLowerCase()], hops2 = 0;
    while (low && aliasMap[low] && hops2++ < 8) low = aliasMap[low];
    return low || null;
  }
  function aliasUrl(url) {
    var rel = stripExtracted(url);
    if (rel === null) return url;
    var hops = 0;
    while (aliasMap[rel] && hops++ < 8) rel = aliasMap[rel]; /* 去重 alias 鏈 */
    return extractedUrl(rel);
  }
  function assetExists(path) {
    if (!assetSet) return false; /* manifest 載入前不假設存在 */
    return !!resolveAsset(path);
  }
  /* A10-129：所有動態 img src 經 aliasUrl 還原去重 alias（物理檔不存在時
   * 指向 canonical）；fixImgs 同步修正 innerHTML 內字面路徑。 */
  function imgHidden39(img) { /* R39 隱藏畫面圖不搶先載 pack */
    var el = img;
    while (el && el !== document.body) {
      if (el.classList && el.classList.contains('hidden')) return true;
      el = el.parentElement;
    }
    return false;
  }
  function fixImgs(root) {
    if (!root) return;
    var fixOne = function (img) {
      var src = img.getAttribute('src');
      var rel = stripExtracted(src);
      if (rel === null) return;
      var _ab = atlasBlobFor(rel); if (_ab) { img.setAttribute('src', _ab); return; } /* R16 alias canonical */
      var pack = atlasPackFor(rel);
      if (pack && atlasPackReady[pack] && !atlasIndex54[rel]) { /* R54 索引判斷 */
        /* A12 素材接線: pack 已到但未含此影格(新匯入 Fx/Etc、Fx/Item 等
         * 非遊戲物件不在 atlas12 內) -> 逐圖載入,不永遠等待 */
        var fx12 = aliasUrl(src); if (fx12 !== src) img.setAttribute('src', fx12);
        return;
      }
      if (pack && atlasPackFailed[pack] !== true) {
        /* 等 pack blob 填入,不逐圖發網路請求;pack 失敗時還原 */
        img.dataset.atlas = rel;
        img.removeAttribute('src');
        /* R39 隱藏畫面(遊戲/觸控圖)不在登入頁搶載 pack,
         * 進該畫面 show()->fixImgs 才載;pack 到達亦會回填。 */
        if (!imgHidden39(img)) loadAtlasPack(pack, 'high');
        return;
      }
      var fixed = aliasUrl(src);
      if (fixed !== src) { img.style.visibility = '';
        delete img.dataset.altTried32; img.setAttribute('src', fixed); } /* R34 */
    };
    if (root.tagName === 'IMG') fixOne(root);
    if (root.querySelectorAll) root.querySelectorAll('img[data-atlas]').forEach(function (im) {
      var rel = im.dataset.atlas, blob = atlasBlobFor(rel);
      if (blob) { im.src = blob; delete im.dataset.atlas; }
      else { var pk = atlasPackFor(rel);
        if (pk && (atlasPackReady[pk] || atlasPackFailed[pk])) {
          im.src = aliasUrl('extracted/' + rel); delete im.dataset.atlas; /* R16 pack已到缺幀逐圖fallback */
        } else if (pk && !imgHidden39(im)) loadAtlasPack(pk, 'high'); }
    });
    if (root.querySelectorAll) paintCx12(root); /* A12 CxUni 字形渲染 */
    if (!root.querySelectorAll) return; /* A11-125 root 本身 */
    root.querySelectorAll('img[src^="' + EXTRACTED + '"],img[src^="assets/' + EXTRACTED + '"]').forEach(fixOne);
  }
  /* innerHTML 字面路徑中央 alias 還原（防去重後 404） */
  if (window.MutationObserver) {
    new MutationObserver(function (muts) {
      muts.forEach(function (mu) {
        mu.addedNodes.forEach(function (node) {
          if (node.nodeType === 1) fixImgs(node);
        });
      });
    }).observe(document.getElementById('wrap') || document.documentElement, { childList: true, subtree: true }); /* A11-125 限舞台 */
  }
  function readJson(path) {
    if (window.__bnbData36 && window.__bnbData36[path] !== undefined)
      return Promise.resolve(JSON.parse(JSON.stringify(window.__bnbData36[path]))); /* R36 file:// 內嵌 */
    if (files[path]) return files[path].text().then(JSON.parse).catch(function () { return null; });
    var early = window.__bnbEarly;
    if (early && early[path]) {
      var ep = early[path]; early[path] = null;
      return ep.then(function (d) { return d || readJson(path); });
    }
    if (assetExists(path)) {
      /* R34 根本修正:readJson 與 manifest/背景/游標/atlas 一樣逐候選前綴試,
         成功者回寫 ASSET_PREFIX/remoteBase。舊版單一路徑 remoteBase,
         前綴推導一錯全部 JSON 404 -> criticalOk=false -> DlgWait 空框卡登入
         (early manifest 成功又繞過 fetchManifest 的前綴校正,永不自癒)。 */
      var rel34 = aliasMap[path] || path;
      var cands34 = assetCandidates(rel34), ci34 = 0;
      var attempt34 = function () {
        if (ci34 >= cands34.length) return Promise.resolve(null);
        var u34 = cands34[ci34++];
        return fetch(u34, { credentials: 'omit', mode: 'cors',
          signal: (typeof AbortSignal!=='undefined'&&AbortSignal.timeout)?AbortSignal.timeout(10000):undefined })
          .then(function (r) {
            if (!r.ok) return attempt34();
            var k34 = u34.indexOf(EXTRACTED);
            if (k34 >= 0) { ASSET_PREFIX = u34.slice(0, k34);
              remoteBase = ASSET_PREFIX + EXTRACTED; }
            return r.json();
          }).catch(attempt34);
      };
      return attempt34();
    }
    return Promise.resolve(null);
  }
  function fileUrl(path) {
    var resolved = resolveAsset(path) || path;
    if (files[resolved]) return URL.createObjectURL(files[resolved]);
    if (remoteBase && assetExists(path)) return remoteBase + resolved;
    return null;
  }
  /* R35 音訊路徑候選(比照圖片雙前綴自癒):推導前綴優先,另一前綴墊底 */
  function audioUrls35(path) {
    var resolved = resolveAsset(path) || path;
    if (files[resolved]) return [URL.createObjectURL(files[resolved])];
    if (!assetExists(path)) return [];
    return assetCandidates(resolved);
  }
  var audioWarned35 = {};
  function audioWarn35(what, url, err) {
    var k = what + '|' + url;
    if (audioWarned35[k]) return; audioWarned35[k] = 1;
    try { console.warn('[BnB audio]', what, url, err && err.name || err || ''); } catch (e) {}
  }
  function makeAudio35(path, what) {
    var urls = audioUrls35(path);
    if (!urls.length) return null;
    var a = new Audio(urls[0]); a.preload = 'auto'; a._urls35 = urls; a._urlIdx35 = 0;
    a.addEventListener('error', function () {
      if (a._urlIdx35 + 1 < a._urls35.length) { /* 換前綴重試並回寫 */
        a._urlIdx35++; a.src = a._urls35[a._urlIdx35];
        var pre = a._urls35[a._urlIdx35].slice(0,
          a._urls35[a._urlIdx35].length - (resolveAsset(path) || path).length -
          EXTRACTED.length);
        ASSET_PREFIX = pre; remoteBase = pre + EXTRACTED;
        try { a.load(); } catch (e) {}
      } else audioWarn35(what || path, a.src, a.error);
    });
    return a;
  }
  var spritePathCache = {}, brokenUntil = {};
  /* 第十二輪效能: 關鍵素材釘選(不被快取逐出)、idle 背景佇列、關鍵預載 promise */
  var imgPinned = {}, criticalPromises = {}, criticalReady = {};
  var idleQueue = [], idleRunning = false;
  function queueIdle(fn) { idleQueue.push(fn); pumpIdle(); }
  function pumpIdle() {
    if (idleRunning) return; idleRunning = true;
    var step = function (deadline) {
      /* R39 效能: 時間預算分批(8ms/批);遊戲進行中背景佇列降為
       * 500ms 滴漏1項,不與 draw/update/AI 搶主執行緒(素材已在
       * 準備頁前預載,滴漏僅補非關鍵幀/音效)。 */
      var playing39 = (state === 'playing' && screen === 'main');
      var n = 0, t039 = performance.now();
      while (idleQueue.length && n < (playing39 ? 1 : 6) &&
             (playing39 || performance.now() - t039 < 8) &&
             (!deadline || deadline.timeRemaining() > 4)) {
        try { idleQueue.shift()(); } catch (e) {} n++;
      }
      if (idleQueue.length) setTimeout(schedule, playing39 ? 500 : 120);
      else idleRunning = false;
    };
    var schedule = function () {
      if (window.requestIdleCallback) requestIdleCallback(step, { timeout: 900 });
      else setTimeout(function () { step(null); }, 120);
    };
    schedule();
  }
  var imgCacheAdds40 = 0; /* R40 效能:逐出掃描節流計數 */
  function evictImgCache() {
    /* R40:舊版每次 frameImage 快取未命中都 Object.keys 全表掃描,
     * 且逐出時整表清空 spritePathCache,下一幀全部未命中重建
     * 候選路徑+resolveAsset,形成快取抖動。改為每新增64張才掃描
     * 一次(上限1600+64有界),且不清空 spritePathCache——命中路徑
     * 本就驗證 imgCache[cp] 存在,失效條目會自行刪除重解析。 */
    if (imgCacheAdds40 < 64) return;
    imgCacheAdds40 = 0;
    var keys = Object.keys(imgCache);
    if (keys.length <= 1600) return;
    var removed = 0;
    for (var i = 0; i < keys.length && removed < 300; i++) {
      if (imgPinned[keys[i]]) continue;
      delete imgCache[keys[i]]; removed++;
    }
  }
  function trackImg(img) {
    if (!img) return Promise.resolve(false);
    if (img.complete && !img.dataset.atlasPending)
      return Promise.resolve(img.naturalWidth > 0);
    return new Promise(function (res) {
      img.addEventListener('load', function () {
        floorRetryAt = 0;
        /* 不逐幀 await decode(): 關鍵影格數百張全解碼實測造成 CPU 風暴
         * 拖慢啟動;blob 本地影格首次 drawImage 解碼成本低。 */
        res(true);
      }, { once: true });
      img.addEventListener('error', function () { res(false); }, { once: true });
    });
  }
  /* 第十二輪擴大(使用者截圖: 地磚出但人物圓點佔位/水球水柱慢):
   * 全部遊戲物件 sprite 打包成二進位 pack(js/atlas12-*.bin,產生器
   * round12_evidence/work/make_atlas12.py): common=水球/水柱/泡泡/道具/
   * 影子/特效/側欄, char-Cxx=上場角色核心圖層(Start/Walk/Blink/肖像),
   * extra/charx=坐騎/Ghost/結算/角色其餘圖層(背景)。
   * pack 未到時 sprite 以 waiter 等待填入 blob,不逐圖請求;
   * pack 缺失(空間未同步)自動 fallback 逐圖,不崩潰。 */
  var atlasBlobs = {}, atlasIndex54 = {}, atlasPacks = {}, atlasPackReady = {},
      atlasPackFailed = {}, atlasWaiters = {};
  function atlasPackFor(path) {
    if (!path || path.indexOf('image/Fx/') !== 0) return null;
    var rest = path.slice(9);
    var m = rest.match(/^Character\/(C\d\d)-([A-Za-z]+)/);
    if (m) return 'atlas12-char' +
      (/^(Start|Walk|Blink|Portrait)/.test(m[2]) ? '' : 'x') +
      '-' + m[1] + '.bin';
    if (/^(Bomb|Item|Shadow|AIaider|Etc)\//.test(rest))
      return 'atlas12-common.bin';
    if (/^Game\/(Start|HurryUp|SelfIndicator|UndergroundWater|First|FinalFlag|FirstFlag|CaptainFlag|Timer|ItemBox|Gauge|Bat|CoinEff|Footprint|KartSand)/.test(rest))
      return 'atlas12-common.bin';
    if (/^(Ship|Theme)\//.test(rest) || /^Game\//.test(rest))
      return 'atlas12-extra.bin';
    return null;
  }
  var atlasInstantiating39 = {};
  function instantiateAtlasPaths(paths) {
    /* pack 到達後分批建立 Image 預解碼(跳過 alias 重複路徑),
     * 之後任何影格首次出現即完整,不逐張等解碼。
     * R39: 每批12張+idle 時間片;遊戲進行中暫停(blob 本地解碼
     * 首次 drawImage 成本低),避免預解碼風暴拖 FPS;重入去重。 */
    var list = paths.filter(function (path) {
      return !imgCache[path] && !aliasMap[path] &&
        !atlasInstantiating39[path]; });
    list.forEach(function (path) { atlasInstantiating39[path] = 1; });
    var i = 0;
    (function chunk() {
      if (state === 'playing' && screen === 'main') {
        setTimeout(chunk, 600); return;
      }
      var t039 = performance.now();
      while (i < list.length && performance.now() - t039 < 4) { /* R54 預解碼預算10->4ms */
        /* R40 修復:舊版迴圈內 i 從未遞增,第一張建好後 continue
         * 空轉到10ms預算耗盡,每批 idle 回呼都燒滿10ms且永不結束,
         * extra/charx 預解碼也永遠只完成第一張。 */
        var path40 = list[i++];
        delete atlasInstantiating39[path40];
        if (imgCache[path40]) continue;
        var img = new Image(); img.decoding = 'async';
        img.onload = function () { floorRetryAt = 0; };
        img.src = atlasBlobFor(path40); /* R54 需求時才建blob URL */
        imgCache[path40] = img; imgCacheAdds40++;
      }
      if (i < list.length) {
        if (window.requestIdleCallback)
          requestIdleCallback(chunk, { timeout: 400 });
        else setTimeout(chunk, 90);
      }
    })();
  }
  function loadAtlasPack(name, prio) {
    if (atlasPacks[name]) return atlasPacks[name];
    /* R32 pack 候選目錄:script同目錄/推導js/assets/js/js,依序試 */
    var packDirs = [], packSeen = {};
    [ASSET_PREFIX + 'js/', SCRIPT_DIR, 'assets/js/', 'js/'].forEach(function (d) {
      if (d && !packSeen[d]) { packSeen[d] = 1; packDirs.push(d); } });
    var fetchPack = function (di) {
      if (di >= packDirs.length) return Promise.reject(new Error('no pack ' + name));
      return fetch(packDirs[di] + name,
        { credentials: 'omit', priority: prio || 'high', signal: (typeof AbortSignal!=='undefined'&&AbortSignal.timeout)?AbortSignal.timeout(12000):undefined })
        .then(function (r) {
          if (!r.ok) return fetchPack(di + 1);
          return r.arrayBuffer();
        }).catch(function () { return fetchPack(di + 1); });
    };
    var emb36 = window.__bnbPacks36 && window.__bnbPacks36[name];
    /* R39: 內嵌 pack base64 改 data: fetch 非同步解碼,不以 atob
     * 逐字迴圈阻塞主執行緒(common 224KB+角色包);失敗退回 atob。 */
    var packSrc36 = emb36 ? fetch(
        'data:application/octet-stream;base64,' + emb36)
        .then(function (r) { return r.arrayBuffer(); })
        .catch(function () {
          var bin = atob(emb36), u8 = new Uint8Array(bin.length);
          for (var i36 = 0; i36 < bin.length; i36++)
            u8[i36] = bin.charCodeAt(i36);
          return u8.buffer; })
      : fetchPack(0); /* R36 file:// 內嵌 pack */
    atlasPacks[name] = packSrc36.then(function (buf) {
        var dv = new DataView(buf);
        var magic = String.fromCharCode.apply(null,
          Array.prototype.slice.call(new Uint8Array(buf, 0, 8)));
        if (magic !== 'BNB12PK1') throw new Error('bad pack ' + name);
        var hl = dv.getUint32(8, true);
        var header = JSON.parse(new TextDecoder().decode(
          new Uint8Array(buf, 12, hl)));
        var dataStart = 12 + hl, paths = [];
        /* R39 pack 影格 blob 建立分片(80/批): common 數百幀同步
         * 建 Blob+objectURL 曾阻塞進大廳/準備頁主執行緒。 */
        var entries39 = [];
        Object.keys(header.g).forEach(function (sprite) {
          header.g[sprite].forEach(function (e) {
            entries39.push([sprite, e]); });
        });
        /* R54 效能:pack 到達只登記索引(buf/offset/len),不再逐幀
         * 建 Blob+createObjectURL(common545+extra343+charx每隻202幀,
         * 開局背景包在遊戲中切片建URL實測 createObjectURL 佔主執行緒
         * 約6.6%+Blob/fetch,幀時間p95被拖到66ms)。Blob URL 改
         * atlasBlobFor 需求時才建一次並快取,未用到的幀零成本;
         * 索引登記本身廉價,同步完成,pack 就緒不再等切片。 */
        entries39.forEach(function (en54) {
          var sprite = en54[0], e = en54[1];
          var path = 'image/Fx/' + sprite + '_frames/frame_' +
            pad(e[0]) + '.webp';
          atlasIndex54[path] = [buf, dataStart + e[1], e[2]];
          paths.push(path);
          var ws = atlasWaiters[path];
          if (ws) {
            delete atlasWaiters[path];
            ws.forEach(function (img) {
              delete img.dataset.atlasPending;
              img.src = atlasBlobFor(path);
            });
          }
        });
        return Promise.resolve(paths).then(function (paths) {
        atlasPackReady[name] = true;
        document.querySelectorAll('img[data-atlas]').forEach(function (im) {
          var rel = im.dataset.atlas;
          var blob54 = atlasBlobFor(rel);
          if (blob54) {
            im.src = blob54; delete im.dataset.atlas;
          } else if (atlasPackFor(rel) === name) {
            /* pack 未含此影格(新素材) -> 逐圖 fallback */
            setImgSrc(im, 'extracted/' + rel); delete im.dataset.atlas;
          }
        });
        Object.keys(atlasWaiters).forEach(function (path) {
          if (atlasPackFor(path) !== name || atlasIndex54[path]) return; /* R54 */
          var ws2 = atlasWaiters[path]; delete atlasWaiters[path];
          ws2.forEach(function (img) {
            delete img.dataset.atlasPending;
            img.src = fileUrl(path) || ('extracted/' + path);
          });
        });
        /* common/char 核心影格由關鍵預載逐幀解碼;extra/charx 背景預解碼。
         * 全量預解碼實測造成啟動 CPU 風暴,故分級。 */
        if (/extra|charx/.test(name)) instantiateAtlasPaths(paths);
        return true;
        });
      }).catch(function () {
        if (!atlasPackFailed[name]) {
          /* 第十三輪: pack 為唯一副本,失敗先重試一次再 fallback */
          atlasPackFailed[name] = 'retry';
          delete atlasPacks[name];
          return new Promise(function (res) {
            setTimeout(function () { res(loadAtlasPack(name, prio)); }, 700);
          });
        }
        atlasPackFailed[name] = true;
        document.querySelectorAll('img[data-atlas]').forEach(function (im) {
          if (atlasPackFor(im.dataset.atlas) === name) {
            setImgSrc(im, 'extracted/' + im.dataset.atlas);
            delete im.dataset.atlas;
          }
        });
        Object.keys(atlasWaiters).forEach(function (path) {
          if (atlasPackFor(path) !== name) return;
          var ws = atlasWaiters[path]; delete atlasWaiters[path];
          ws.forEach(function (img) {
            delete img.dataset.atlasPending;
            var u = fileUrl(path) || ('extracted/' + path);
            img.src = u;
          });
        });
        return false;
      });
    return atlasPacks[name];
  }
  function makeImg(path, prio) {
    var img = new Image();
    img.decoding = 'async';
    try { img.fetchPriority = prio || 'high'; } catch (e) {}
    img.onload = function () { floorRetryAt = 0; };
    var blob54m = atlasBlobFor(path); /* R54 */
    if (blob54m) img.src = blob54m;
    else {
      var pack = atlasPackFor(path);
      if (pack && atlasPackReady[pack]) img.src = fileUrl(path);
      else if (pack && atlasPackFailed[pack] !== true) {
        img.dataset.atlasPending = pack;
        (atlasWaiters[path] = atlasWaiters[path] || []).push(img);
        loadAtlasPack(pack, prio === 'low' ? 'low' : 'high');
      } else img.src = fileUrl(path);
    }
    imgCache[path] = img; imgCacheAdds40++; /* R40 */
    return img;
  }
  /* 第十三輪壓縮: extracted 逐圖副本已刪除去重,atlas 為唯一副本。
   * DOM 圖統一走 blob:setImgSrc(直接賦值)/imgAttr(innerHTML 模板,
   * pack 未到時只給 data-atlas 不給 src,避免瀏覽器搶先逐圖請求 404)。
   * pack 已到但缺幀(58 幀未打包)或非 pack 圖 -> 逐圖 fallback(檔案保留)。 */
  function atlasBlobFor(rel) {
    if (atlasBlobs[rel]) return atlasBlobs[rel];
    var ent54 = atlasIndex54[rel];
    if (!ent54) {
      var c = aliasMap[rel];
      if (c && c !== rel) return atlasBlobFor(c);
      return null;
    }
    /* R54 首次需求才建 Blob URL 並快取(見 loadAtlasPack) */
    var url54 = URL.createObjectURL(new Blob(
      [new Uint8Array(ent54[0], ent54[1], ent54[2])],
      { type: 'image/webp' }));
    atlasBlobs[rel] = url54;
    return url54;
  }
  var imgSwapCache35 = {};
  function setImgSrc(el, url) {
    if (!el || !url) return;
    var rel0 = stripExtracted(url);
    if (rel0 !== null) {
      var rel = rel0;
      var blob = atlasBlobFor(rel);
      if (blob) { delete el.dataset.atlas;
        if (el.getAttribute('src') !== blob) el.src = blob; return; }
      var pack = atlasPackFor(rel);
      if (pack && !atlasPackReady[pack] && atlasPackFailed[pack] !== true) {
        el.dataset.atlas = rel;
        /* R35: 已有可見圖時不移除src等atlas(避免灰底閃爍),pack到達後填入 */
        if (!(el.complete && el.naturalWidth > 0)) el.removeAttribute('src');
        loadAtlasPack(pack, 'high'); return;
      }
    }
    var target35 = aliasUrl(url);
    if (el.getAttribute('src') === target35) return; /* R35 同圖不重設 */
    /* R35 1P/2P閃爍根因:換幀直接賦src,新幀未載入/解碼期間圖消失只剩灰底。
     * 已有可見圖時先預載解碼新幀,完成才切換;失敗保留舊圖不閃。 */
    if (el.tagName === 'IMG' && el.complete && el.naturalWidth > 0 &&
        el.getAttribute('src')) {
      var token35 = (el._swapToken35 = (el._swapToken35 || 0) + 1);
      var pre35 = imgSwapCache35[target35];
      if (pre35 && pre35.complete && pre35.naturalWidth > 0) {
        el.src = target35; return;
      }
      if (!pre35) { pre35 = new Image(); pre35.decoding = 'async';
        pre35.src = target35; imgSwapCache35[target35] = pre35; }
      var apply35 = function () {
        if (el._swapToken35 === token35 && pre35.naturalWidth > 0)
          el.src = target35;
      };
      if (pre35.complete) apply35();
      else { pre35.addEventListener('load', apply35);
        if (pre35.decode) pre35.decode().then(apply35).catch(function () {}); }
      return;
    }
    el.src = target35;
  }
  function imgAttr(url) {
    var rel0 = stripExtracted(url);
    if (rel0 !== null) {
      var rel = rel0;
      var blob = atlasBlobFor(rel);
      if (blob) return 'src="' + blob + '"';
      var pack = atlasPackFor(rel);
      if (pack && !atlasPackReady[pack] && atlasPackFailed[pack] !== true) {
        loadAtlasPack(pack, 'high');
        return 'data-atlas="' + rel + '"';
      }
    }
    return 'src="' + aliasUrl(url) + '"';
  }
  function frameImage(sprite, frameIdx, prio) {
    if (!sprite) return null;
    var cacheKey = sprite + '|' + frameIdx;
    if (spritePathCache[cacheKey]) {
      var cp = spritePathCache[cacheKey];
      if (imgCache[cp] && (imgCache[cp].dataset.atlasPending ||
          !(imgCache[cp].complete && !imgCache[cp].naturalWidth)))
        return imgCache[cp];
      delete spritePathCache[cacheKey];
    }
    var candidates = [
      'image/Fx/' + sprite + 'LayerCombined_frames/frame_' + pad(frameIdx) + '.webp',
      'image/Fx/' + sprite + '_frames/frame_' + pad(frameIdx) + '.webp',
      'image/Fx/' + sprite + 'LayerStatic_frames/frame_' + pad(frameIdx) + '.webp',
      'image/Fx/' + sprite + 'LayerCombined_frames/frame_000.webp',
      'image/Fx/' + sprite + '_frames/frame_000.webp'];
    evictImgCache(); /* 第十二輪: 上限900->1600且不逐出當前地圖關鍵素材 */
    for (var i = 0; i < candidates.length; i++) {
      var path = resolveAsset(candidates[i]);
      if (!path) continue;
      if (!imgCache[path]) makeImg(path, prio);
      if (imgCache[path].dataset.atlasPending) {
        spritePathCache[cacheKey] = path; return imgCache[path]; }
      if (imgCache[path].complete && imgCache[path].naturalWidth > 0) {
        spritePathCache[cacheKey] = path; return imgCache[path]; }
      if (!imgCache[path].complete) { spritePathCache[cacheKey] = path; return imgCache[path]; }
      /* 壞圖不永久記住：5 秒後可重試（素材回加後，L12） */
      if (!brokenUntil[path] || Date.now() > brokenUntil[path]) {
        brokenUntil[path] = Date.now() + 30000; delete imgCache[path]; /* A10-131 退避30s */
      }
    }
    return null;
  }
  /* 人物多圖層：LayerStatic（底層）+ LayerAdjust（配件層）疊加；
   * 兩層皆存在時不用 LayerCombined（證據：Character/C00-*-LayerStatic/
   * LayerAdjust/LayerCombined 三組影格並存）。 */
  var layerPathCache40 = {}; /* R40 圖層路徑快取 */
  function frameImageLayer(sprite, frameIdx, layer, prio) {
    /* R40:每人每幀2圖層都重組字串+resolveAsset(alias鏈+小寫查表),
     * 路徑解析結果快取(manifest 未載入 assetSet 為空時不快取,
     * 避免把未就緒的解析結果凍結)。 */
    var ck40 = sprite + '|' + frameIdx + '|' + layer;
    var path = layerPathCache40[ck40];
    if (!path) {
      path = resolveAsset('image/Fx/' + sprite + layer + '_frames/frame_' +
        pad(frameIdx) + '.webp');
      if (!path) return null;
      if (assetSet) layerPathCache40[ck40] = path;
    }
    if (!imgCache[path]) { evictImgCache(); makeImg(path, prio); }
    return imgCache[path];
  }
  /* R20 隊伍染色（證據 round20_evidence/TEAM_COLOR_EVIDENCE.md）：
   * m_coloridx 0-7=A-H（Fx 0x4890c5 欄位+0x78）；LayerAdjust 載入時
   * 依 .data 三表 ΔH@0x5733f8/ΔL@0x573438/ΔS@0x573478 做 HLS 偏移
   * （染色函式 0x5081d0，H wrap360、L/S clamp0-1；分量順序 H/L/S 證實（R21 CF C2：呼叫端參數序
   * 0x40565f、RGB→HLS 0x507720 (&H,&L,&S)、HLS→RGB 0x507b60），
   * 模擬與 ImgTeam 徽章色吻合、H隊 ΔS=-1 成灰）。Static 不染色。 */
  var TEAM_DH=[0,45,27,128,-175,-155,-77,0];
  var TEAM_DL=[0,0,0.03,-0.01,0,0,0,0.05];
  var TEAM_DS=[0,0,0.45,-0.55,-0.33,0,-0.16,-1];
  function teamColorIdx(e){ if(!e) return 0; var t=(e.colorTeam!=null?e.colorTeam:(e.team==null?0:e.team)); /* R35 顏色用開局隊別,觀戰拆隊不變色 */
    return t>=100 ? ((t-100)%8+8)%8 : ((t%8)+8)%8; } /* 觀戰100+index映射0-7，單機揭露 */
  function rgbToHls(r,g,b){ r/=255;g/=255;b/=255;
    var mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;
    if(mx===mn) return [0,l,0];
    var d=mx-mn,s=l>0.5?d/(2-mx-mn):d/(mx+mn),h;
    if(mx===r) h=(g-b)/d+(g<b?6:0); else if(mx===g) h=(b-r)/d+2; else h=(r-g)/d+4;
    return [h*60,l,s]; }
  function hlsToRgb(h,l,s){ h=((h%360)+360)%360/360;
    l=Math.max(0,Math.min(1,l)); s=Math.max(0,Math.min(1,s));
    if(s===0){ var v=Math.round(l*255); return [v,v,v]; }
    var q=l<0.5?l*(1+s):l+s-l*s, pp=2*l-q;
    function f(t){ if(t<0)t+=1; if(t>1)t-=1;
      if(t<1/6) return pp+(q-pp)*6*t; if(t<1/2) return q;
      if(t<2/3) return pp+(q-pp)*(2/3-t)*6; return pp; }
    return [Math.round(f(h+1/3)*255),Math.round(f(h)*255),Math.round(f(h-1/3)*255)]; }
  var dyeCache=(typeof WeakMap!=='undefined')?new WeakMap():null;
  function dyedCanvas(img,idx){
    if(!img||!idx) return img;
    var w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
    if(!w||!h) return img;
    var per=dyeCache&&dyeCache.get(img);
    var ck=idx+'|'+(img.src||''); /* R21 F1 快取鍵含src，換幀不凍結 */
    if(per&&per[ck]) return per[ck];
    try{
      var c=document.createElement('canvas'); c.width=w; c.height=h;
      /* R40 willReadFrequently:避免 GPU canvas readback 停頓 */
      var cx=c.getContext('2d',{willReadFrequently:true}); cx.drawImage(img,0,0);
      var id=cx.getImageData(0,0,w,h),d=id.data;
      /* R40 逐像素純量版:公式/運算序/四捨五入與 rgbToHls+hlsToRgb
       * 完全相同(像素結果一致),但不逐像素配置2個陣列。 */
      var dh40=TEAM_DH[idx],dl40=TEAM_DL[idx],ds40=TEAM_DS[idx];
      for(var i=0;i<d.length;i+=4){ if(!d[i+3]) continue;
        var r40=d[i]/255,g40=d[i+1]/255,b40=d[i+2]/255;
        var mx40=Math.max(r40,g40,b40),mn40=Math.min(r40,g40,b40);
        var l40=(mx40+mn40)/2,h40=0,s40=0;
        if(mx40!==mn40){ var dd40=mx40-mn40;
          s40=l40>0.5?dd40/(2-mx40-mn40):dd40/(mx40+mn40);
          if(mx40===r40) h40=(g40-b40)/dd40+(g40<b40?6:0);
          else if(mx40===g40) h40=(b40-r40)/dd40+2;
          else h40=(r40-g40)/dd40+4;
          h40*=60; }
        var hh40=(((h40+dh40)%360)+360)%360/360;
        var ll40=Math.max(0,Math.min(1,l40+dl40));
        var ss40=Math.max(0,Math.min(1,s40+ds40));
        if(ss40===0){ var v40=Math.round(ll40*255);
          d[i]=v40; d[i+1]=v40; d[i+2]=v40; continue; }
        var q40=ll40<0.5?ll40*(1+ss40):ll40+ss40-ll40*ss40;
        var pp40=2*ll40-q40;
        var t40=hh40+1/3; if(t40<0)t40+=1; if(t40>1)t40-=1;
        d[i]=Math.round((t40<1/6?pp40+(q40-pp40)*6*t40:t40<1/2?q40:
          t40<2/3?pp40+(q40-pp40)*(2/3-t40)*6:pp40)*255);
        t40=hh40; if(t40<0)t40+=1; if(t40>1)t40-=1;
        d[i+1]=Math.round((t40<1/6?pp40+(q40-pp40)*6*t40:t40<1/2?q40:
          t40<2/3?pp40+(q40-pp40)*(2/3-t40)*6:pp40)*255);
        t40=hh40-1/3; if(t40<0)t40+=1; if(t40>1)t40-=1;
        d[i+2]=Math.round((t40<1/6?pp40+(q40-pp40)*6*t40:t40<1/2?q40:
          t40<2/3?pp40+(q40-pp40)*(2/3-t40)*6:pp40)*255); }
      cx.putImageData(id,0,0);
      if(dyeCache){ per=per||{}; per[ck]=c; dyeCache.set(img,per); }
      return c;
    }catch(err){ return img; }
  }
  var dyeUrlCache40={}; /* R40 染色 dataURL 快取(src|idx) */
  function applyTeamDye(root){
    (root||document).querySelectorAll('img[data-dye]').forEach(function(im){
      var idx=+im.dataset.dye; if(!idx||im.dataset.dyed) return;
      var go=function(){ if(im.dataset.dyed||!im.naturalWidth) return;
        delete im.dataset.dyeWait; /* R21 F1 換幀只等新幀load */
        /* R40 肖像每300ms換幀循環4幀,舊版每次都重新染色+toDataURL
         * PNG編碼;以 src|idx 快取 dataURL,循環幀直接命中。 */
        var uk40=(im.src||'')+'|'+idx, url40=dyeUrlCache40[uk40];
        if(!url40){ var c=dyedCanvas(im,idx);
          if(!c||c===im) return;
          url40=c.toDataURL();
          if(Object.keys(dyeUrlCache40).length>256) dyeUrlCache40={};
          dyeUrlCache40[uk40]=url40; }
        im.dataset.dyed='1'; delete im.dataset.atlas; im.src=url40; };
      if(!im.dataset.dyeWait&&im.complete&&im.naturalWidth) go();
      /* R40 load 監聽只掛一次:舊版每次 applyTeamDye(肖像換幀
       * 每300ms)都新增監聽,長局累積數百個,load 時全數觸發。 */
      if(!im._dyeHooked40){ im._dyeHooked40=1;
        im.addEventListener('load',function(){
          var ix40=+im.dataset.dye; if(!ix40||im.dataset.dyed) return;
          /* idx 可能已變更(換隊),以當下 dataset 為準重跑 */
          var keep40=idx; idx=ix40; go(); idx=keep40; }); }
    });
  }
  var cellDefCache40 = {}; /* R40 cellImage 定義解析快取 */
  function cellImage(objectName, animName) {
    if (!objectName) return null;
    /* 先查 ObjectTable 對照（例 Tile01_Box/Box00 -> Tile01/Brick00、
     * TileConv/ConvDD00 -> TileConv/Conveyor04），再退回命名推測 */
    var defs = objectDefs[objectName];
    if (defs && defs.length) {
      /* R40:每幀每格重跑 filter(/default/ regex)/frames 總和迴圈;
       * def 選擇與 total 只依 (objectName,animName) 決定,快取之
       * (Glitter/Goal 輪替仍依 elapsed 在 matches 內選,語意不變)。 */
      var ck40 = objectName + '|' + (animName || '');
      var ent40 = cellDefCache40[ck40];
      if (!ent40) {
        var matches40 = null, def0 = null;
        if (animName) {
          matches40 = defs.filter(function (d) {
            return d.anim === animName || d.anim.indexOf(animName) >= 0;
          });
          if (!matches40.length) {
            cellDefCache40[ck40] = { none: 1 }; return null; }
        } else {
          for (var i0 = 0; i0 < defs.length; i0++)
            if (/default/i.test(defs[i0].anim)) { def0 = defs[i0]; break; }
          if (!def0) def0 = defs[0];
        }
        ent40 = { matches: matches40, def: def0, totals: {} };
        cellDefCache40[ck40] = ent40;
      }
      if (ent40.none) return null;
      var def = ent40.matches
        ? ent40.matches[Math.floor(elapsed * 1.5) % ent40.matches.length]
        : ent40.def;
      if (def && def.sprite && def.frames && def.frames.length) {
        var total = def._total40; /* R40 total 快取掛 def 本身,同名動畫不撞鍵 */
        if (total == null) { total = 0;
          def.frames.forEach(function (f) { if (f[1] <= 1000) total += f[1]; });
          def._total40 = total; }
        var pos = total > 0 ? (elapsed / 0.03) % total : 0, idx = def.frames[0][0];
        for (var j = 0; j < def.frames.length; j++) {
          if (def.frames[j][1] > 1000) { idx = def.frames[j][0]; break; }
          if (pos < def.frames[j][1]) { idx = def.frames[j][0]; break; }
          pos -= def.frames[j][1];
        }
        var img = frameImage(def.sprite, idx);
        if (img) return img;
      }
    }
    var m = objectName.match(/^(Tile\d+)(?:_[A-Za-z]+)?\/(.+)$/);
    if (m) return frameImage(m[1] + '/' + m[2], 0);
    var m2 = objectName.match(/^TileConv\/(.+)$/);
    return m2 ? frameImage('TileConv/' + m2[1], 0) : null;
  }

  var SOUND_MAP = {
    place: 'sound/Fx/Wave/BombIgnite.mp3', splash: 'sound/Fx/Wave/BombExplode.mp3',
    pop: 'sound/Fx/Wave/ItemPop.mp3', trap: 'sound/Fx/Wave/LockedIn.mp3',
    release: 'sound/Fx/Wave/Release.mp3', item: 'sound/Fx/Wave/ItemEaten.mp3',
    die: 'sound/Fx/Wave/Die.mp3', /* EVIDENCE9: ItemRelease 不在 Fx 音效表，移除接線（檔案保留） */
    win: 'sound/Fx/Wave/Win.mp3', lose: 'sound/Fx/Wave/Lose.mp3', draw: 'sound/Fx/Wave/Draw.mp3',
    hurry: 'sound/Fx/Wave/HurryUp.mp3', banana: 'sound/Fx/Wave/Banana.mp3',
    start0: 'sound/Fx/Wave/GameStart_0.mp3', /* BomberWalk 從未以常數 id 播放，移除 walk 接線 */
    timerGo: 'sound/Fx/Wave/TimerGo.mp3', timerExpired: 'sound/Fx/Wave/TimerExpired_0.mp3', /* R52 B TimerExpired_0 id18 逾時播放(Fx 0x4475dc);TimerExpired_1無播放點不接 */
    button: 'sound/Cx/Wave/ButtonDown_0.mp3', hover: 'sound/Cx/Wave/MouseMove_0.mp3', bat: 'sound/Fx/Wave/Bat.mp3', drill: 'sound/Fx/Wave/Drill.mp3',
    /* R47 Flash無播放點,移除死接線(檔案保留) */ fuel: 'sound/Fx/Wave/FuelWarning.mp3',
    ghost: 'sound/Fx/Wave/Ghost.mp3', ghostTrans: 'sound/Fx/Wave/GhostTrans.mp3',
    ship0: 'sound/Fx/Wave/ItemShip00.mp3', ship1: 'sound/Fx/Wave/ItemShip01.mp3',
    kartNitro: 'sound/Fx/Wave/KartNitro.mp3', mine: 'sound/Fx/Wave/MineSet.mp3',
    refuel: 'sound/Fx/Wave/Refuel.mp3',
    springShort: 'sound/Fx/Wave/SpringShort.mp3', spring: 'sound/Fx/Wave/Spring.mp3', /* R48 越3格播Spring id32,其餘SpringShort id33 */ /* Spring 從未播放，只播 SpringShort 0x48c1e4 */
    motor: 'sound/Fx/Wave/UseMotor.mp3',
    /* A12-050 EVIDENCE12 §6 原版播放點: RallyPoint 0x49dc2e 集結點、
     * ScreenShot Fx 0x4c2e48/CA id8、Title CA CTitleStage id7 */
    rally: 'sound/Fx/Wave/RallyPoint.mp3',
    screenshot: 'sound/Cx/Wave/ScreenShot.mp3',
    title: 'sound/Cx/Wave/Title.mp3',
    /* EVIDENCE7 F7-11：Close/Connect/BlockDown/GameStart_1/Bonus/KartMove/
     * KartAccel 與 _1/_2 變體客戶端從不播放，已移除接線；errorSnd 為
     * DigiQ 安裝器音效（非遊戲本體），僅作停用回饋並標明 */
    /* errorSnd(DigiQ 安裝器音)非原版遊戲音，第十輪移除接線（檔案保留） */
    };
  var soundsQueued39 = false;
  function loadSounds(full39) {
    /* 第十二輪: 舊版啟動即載全部音效(35檔約276KB,含124KB單檔)與地圖
     * 素材搶頻寬;改 button/hover 先行,其餘 idle 分批背景載入。
     * R39: 登入階段只載 button/hover/title(登入必需);其餘遊戲
     * 音效進準備頁才 idle 分批,不在登入頁發 30+ mp3 請求。
     * 未載入音效 play() 懶建立即時抓取,不影響功能。 */
    ['button', 'hover', 'title'].forEach(function (k) {
      if (sounds[k] || !SOUND_MAP[k]) return;
      var a35 = makeAudio35(SOUND_MAP[k], k);
      if (a35) sounds[k] = a35;
    });
    if (!full39 || soundsQueued39) return;
    soundsQueued39 = true;
    Object.keys(SOUND_MAP).forEach(function (k) {
      if (k === 'button' || k === 'hover' || k === 'title') return;
      queueIdle(function () {
        if (sounds[k]) return;
        var a35 = makeAudio35(SOUND_MAP[k], k);
        if (a35) sounds[k] = a35;
      });
    });
  }
  var lastPlayAt = {};
  function play(name) {
    if (muted) return;
    if (!sounds[name]) { /* R35 懶建立:未預載當場建 */
      if (!SOUND_MAP[name]) return;
      var la35 = makeAudio35(SOUND_MAP[name], name);
      if (!la35) return; sounds[name] = la35;
    }
    var now = Date.now(), gap = name === 'hover' ? 250 : (name === 'splash' || name === 'kartNitro') ? 0 : 45; /* R52 B BombExplode(0x415404)/KartNitro(0x489694)Play第二參數0,不做同名去重 */
    if (lastPlayAt[name] && now - lastPlayAt[name] < gap) return;
    lastPlayAt[name] = now;
    try {
      if (name === 'ship0' && play._ship && !play._ship.paused) return;
      var a = sounds[name].cloneNode();
      a.volume = volume;
      if (name === 'ship0') { play._ship = a;
        setTimeout(function () { try { a.pause(); } catch (e2) {} }, 2500); }
      a.play().catch(function (e35) { if (e35 && e35.name !== 'NotAllowedError') audioWarn35(name, a.src, e35); }); /* R35 */
    } catch (e) {}
  }
  var bgmWanted = '', bgmTimer = 0;
  function setBgm(path, delayMs) {
    bgmWanted = path || '';
    if (bgmPath === path && bgm) { if (!bgmMuted /* R46 音效關不管BGM */ && state !== 'paused') bgm.play() /* R24 F1 */.catch(function () {}); return; }
    if (bgm) bgm.pause();
    bgm = null; bgmPath = '';
    clearTimeout(bgmTimer);
    var u = path && fileUrl(path);
    if (!u) return; /* manifest 未載入：finishLoad 以 bgmWanted 重試 */
    /* 第十二輪: BGM 延後啟動(預設450ms)。快速點通登入->頻道->大廳->
     * 準備時中間曲不下載;進遊戲時不與地圖/角色素材搶頻寬。 */
    var startBgm35 = function () {
      if (bgmWanted !== path || bgmPath === path) return;
      var a35 = makeAudio35(path, 'bgm'); if (!a35) return;
      bgm = a35; bgm.loop = true; bgm.volume = volume; bgmPath = path;
      var bgmSelf = bgm;
      bgm.addEventListener('error', function () {
        if (bgm === bgmSelf && bgm._urlIdx35 + 1 >= bgm._urls35.length) {
          bgm = null; bgmPath = ''; audioWarn35('bgm', path, bgmSelf.error);
        } else if (bgm === bgmSelf && !bgmMuted /* R46 音效關不管BGM */)
          bgm.play().catch(function () {}); /* 換前綴後續播 */
      });
      if (!bgmMuted /* R46 音效關不管BGM */ && state !== 'paused')
        bgm.play().catch(function (e35) {
          if (e35 && e35.name !== 'NotAllowedError') audioWarn35('bgm', bgm.src, e35);
        });
    };
    /* R35 已有使用者啟用時同步建立播放(不脫離手勢被autoplay擋);
     * 未啟用保留延遲避免快速切畫面下載中間曲,首次手勢由unlock補播 */
    if (window.navigator && navigator.userActivation &&
        navigator.userActivation.hasBeenActive) startBgm35();
    else bgmTimer = setTimeout(startBgm35, delayMs == null ? 450 : delayMs);
  }
  /* EVIDENCE7 F7-14：BGM = Mp3/ + 地圖 basename 去掉最後2字元，同名 mp3。
   * R39：Carol00-03/Kartfast 原檔補回（證據包 SHA 一致）+manifest 登記；
   * 精確曲名直對可播（伺服器 BGM 名/條件觸發入口），不自創輪替規則：
   * Carol 在 Fx/CA 無字串引用、Kartfast 僅封包條件欄位觸發（見 MUSIC_UI） */
  function startBgm(name) {
    var base = String(name || '');
    var track = /^(Carol0[0-3]|Kartfast)$/.test(base) ? base
      : base.length > 2 ? base.slice(0, -2) : base;
    var path = 'music/Fx/MP3/' + track + '.mp3';
    if (track && assetExists(path)) setBgm(path, 700);
    else setBgm('music/Fx/MP3/Prepare.mp3', 700);
  }

  /* ---------- 動畫播放器（依 ObjectTable 定義，delay 單位=邏輯tick 30ms，Fx 0x447530） ---------- */
  function AnimPlayer(objectKey) {
    this.defs = objectDefs[objectKey] || [];
    this.current = null; this.framePos = 0; this.tick = 0; this.done = false;
  }
  AnimPlayer.prototype.play = function (namePart, restart) {
    if (!restart && this._want === namePart && this.current) return true; /* P04 快取 */
    this._want = namePart;
    var want = namePart.toLowerCase().replace(/\s+/g, '');
    var found = null;
    for (var i = 0; i < this.defs.length; i++) {
      var anim = this.defs[i].anim.toLowerCase().replace(/^\d+\s*/, '').replace(/\s+/g, '');
      if (anim === want) { found = this.defs[i]; break; }
    }
    if (!found) {
      for (var j = 0; j < this.defs.length; j++) {
        var an = this.defs[j].anim.toLowerCase().replace(/^\d+\s*/, '').replace(/\s+/g, '');
        if (an.indexOf(want) === 0) {
          found = this.defs[j]; break;
        }
      }
    }
    if (!found) return false;
    if (this.current !== found || restart) {
      this.current = found; this.framePos = 0; this.tick = 0; this.done = false;
    }
    return true;
  };
  AnimPlayer.prototype.update = function (dt) {
    if (!this.current || !this.current.frames.length || this.done) return;
    this.tick += dt / 0.03; /* 邏輯 tick=30ms（Fx 0x447530） */
    var guard = 0;
    while (guard++ < 100) {
      var delay = this.current.frames[this.framePos][1];
      if (delay > 1000) return; /* R46 sentinel(LockedIn32767/BubbleLock-1)停留此幀不結束,靠狀態切換 */
      if (this.tick < Math.max(1, delay)) return;
      this.tick -= Math.max(1, delay);
      if (this.framePos >= this.current.frames.length - 1) {
        if (/Die|Ghost|Hurrah|ExpKill|ExpLive|Broken|Start|Release|Slide|Jump|Drill|Throw|Faint|Locked/.test(this.current.anim)) /* R46 one-shot清單補全 */ { /* R14 Broken one-shot */
          this.done = true; return; /* A11-139 一次性動畫 done */
        }
        this.framePos = 0;
      } else this.framePos++;
    }
  };
  AnimPlayer.prototype.image = function () {
    if (!this.current) return null;
    /* R54 同影格 Image 快取:每幀不重組 sprite|frame 鍵查表;
     * 壞圖(complete且無naturalWidth)不凍結,失效重查。 */
    var idx54 = this.current.frames[this.framePos][0];
    if (this._img54 && this._img54Sprite === this.current.sprite &&
        this._img54Idx === idx54 &&
        !(this._img54.complete && !this._img54.naturalWidth &&
          !this._img54.dataset.atlasPending))
      return this._img54;
    var img54 = frameImage(this.current.sprite, idx54);
    this._img54 = img54; this._img54Sprite = this.current.sprite;
    this._img54Idx = idx54;
    return img54;
  };
  AnimPlayer.prototype.images = function () {
    if (!this.current) return [];
    var idx = this.current.frames[this.framePos][0];
    /* R40 同幀圖層陣列快取:每人每幀不重組陣列/重查圖層路徑;
     * 僅雙層齊全時快取(缺層時不凍結,素材到達後可補齊)。
     * 快取的是 Image 物件本身,atlas 後填 src 仍即時反映。 */
    var ck40 = this.current.sprite + '|' + idx;
    if (this._images40Key === ck40 && this._images40) return this._images40;
    var st = frameImageLayer(this.current.sprite, idx, 'LayerStatic');
    var ad = frameImageLayer(this.current.sprite, idx, 'LayerAdjust');
    if (st && ad) { this._images40Key = ck40;
      return (this._images40 = [st, ad]); }
    var one = this.image();
    return one ? [one] : [];
  };
  AnimPlayer.prototype.duration = function () {
    if (!this.current) return 0;
    var sum = 0;
    this.current.frames.forEach(function (f) { if (f[1] <= 1000) sum += f[1]; });
    return sum * 0.03;
  };

  /* ---------- 遊戲邏輯 ---------- */
  function gridAt(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return 1;
    return grid[y][x];
  }
  function tileOf(e) { return { x: Math.floor(e.x / TILE), y: Math.floor(e.y / TILE) }; }
  function balloonAt(x, y) {
    for (var i = 0; i < balloons.length; i++)
      if (balloons[i].gx === x && balloons[i].gy === y && !(balloons[i].airT > 0))
        return balloons[i]; /* R14 空中球未登記落點，不擋路/不可踢/不連鎖 */
    return null;
  }
  /* R49 Passable方向旗標/D2/固定道具(TileInfo.bin values: v1..v4=dir0左1上2右3下旗標,
   * v3=type1的D2條件、v6=type3的D2條件;Fx 0x49ddd0出格/0x49dd70進格反向/建圖0x415e85,0x415e8b)。
   * 只列受限者:全1者(Herb/Plant/BasicBlock_pass/Building奇數/IceHouse十字)行為同無旗標不列。 */
  var PASS_FLAGS49 = {
    'Tile01_Passable/TentRed': [0,1,0,1], 'Tile01_Passable/TentBlue': [0,1,0,1],
    'Tile01_Passable/TentOrange': [0,1,0,1], 'Tile03_Passable/Shower01': [0,1,0,1],
    'Tile12_Passable/GasRight00': [0,1,0,1], 'Tile12_Passable/GasRight01': [0,1,0,1],
    'Tile10_Passable/Building00': [0,0,0,0], 'Tile10_Passable/Building02': [0,0,0,0],
    'Tile10_Passable/Building06': [0,0,0,0], 'Tile10_Passable/Building08': [0,0,0,0],
    'Tile02_Passble/IceHouse00': [0,0,0,0], 'Tile02_Passble/IceHouse02': [0,0,0,0],
    'Tile02_Passble/IceHouse06': [0,0,0,0], 'Tile02_Passble/IceHouse08': [0,0,0,0] };
  /* D2登記: type3且v6!=0者全為Passable Building00-08; type1且v3!=0且在205圖出現者
   * Building00/Oldtree00/well00(footprint高v1=4寬v2=2,右下錨點)。D2唯一讀取點為彈簧
   * 0x48bfb0(起點格與逐格皆查,非零整體失敗),getter 0x486390無呼叫者:非不可放球格。 */
  var D2_PASS49 = { 'Tile10_Passable/Building00':1, 'Tile10_Passable/Building01':1,
    'Tile10_Passable/Building02':1, 'Tile10_Passable/Building03':1,
    'Tile10_Passable/Building04':1, 'Tile10_Passable/Building05':1,
    'Tile10_Passable/Building06':1, 'Tile10_Passable/Building07':1,
    'Tile10_Passable/Building08':1 };
  /* R50 更正:values[1]=寬4,values[2]=高2,左下錨點(舊版高寬互換+右下錨點錯誤) */
  var D2_STATIC49 = { 'Tile10_Static/Building00': [4,2],
    'Tile10_Static/Oldtree00': [4,2], 'Tile09_Static/well00': [4,2] };
  /* R50 C路 TileInfo 屬性表(205圖實際出現名稱,values[0]=type,[1]=寬,[2]=高/可推旗標,
   * [3]=輸送速度/D2條件,[6]=A登記/D2條件,[9]=Diver水格;建圖0x415920/0x415c08分派,
   * footprint x..x+寬-1,y-高+1..y 左下錨點 0x415a4f/0x415dae) */
  var A_FLOOR50 = {"Tile07_Ground/IslandA00": [1, 1], "Tile07_Ground/IslandA01": [1, 1], "Tile07_Ground/IslandA02": [1, 1], "Tile07_Ground/IslandA03": [1, 1], "Tile07_Ground/IslandA04": [1, 1], "Tile07_Ground/IslandA05": [1, 1], "Tile07_Ground/IslandA06": [1, 1], "Tile07_Ground/IslandA07": [1, 1], "Tile07_Ground/IslandA08": [1, 1], "Tile07_Ground/IslandA09": [1, 1], "Tile07_Ground/IslandA10": [1, 1], "Tile07_Ground/IslandA11": [1, 1], "Tile07_Ground/IslandA12": [1, 1], "Tile07_Ground/IslandA13": [1, 1], "Tile07_Ground/IslandA14": [1, 1], "Tile07_Ground/IslandA15": [1, 1], "Tile08_Ground/Cliff00": [1, 3], "Tile08_Ground/Cliff01": [1, 3], "Tile09_Ground/Waterway00": [2, 2], "Tile09_Ground/Waterway01": [2, 2], "Tile09_Ground/Waterway02": [2, 2], "Tile09_Ground/Waterway03": [2, 2], "Tile09_Ground/WaterwayH01": [2, 1], "Tile09_Ground/WaterwayH02": [2, 1], "Tile09_Ground/WaterwayH03": [2, 1], "Tile09_Ground/WaterwayH04": [2, 1], "Tile09_Ground/WaterwayH05": [2, 1], "Tile09_Ground/WaterwayH06": [2, 1], "Tile09_Ground/WaterwayH07": [2, 1], "Tile09_Ground/WaterwayH08": [2, 1], "Tile09_Ground/WaterwayW00": [1, 2], "Tile09_Ground/WaterwayW01": [1, 2], "Tile09_Ground/WaterwayW02": [1, 2], "Tile09_Ground/WaterwayW03": [1, 2], "Tile09_Ground/WaterwayW04": [1, 2], "Tile09_Ground/WaterwayW06": [1, 2], "Tile09_Ground/WaterwayW08": [1, 2], "Tile09_Ground/WaterwayW10": [1, 2]};
  /* R55 地板錨點(frames.json ox/oy):43x43幀ox=1,oy=40,不透明區(1,1)-(40,40);
   * 原版左上=(40gx-ox,40gy+39-oy)=(40gx-1,40gy-1)恰覆本格。舊版忽略錨點
   * 以(40gx,40gy)繪製,左/上露1px縫、右/下疊1px,海洋水面/冰面格線隔線。
   * 其餘265種地板中245種為ox=0,oy=39(或多格oy=39+40*(高-1),A_FLOOR50已涵蓋)。 */
  var FLOOR_OXOY55 = {"Tile02_Ground/Ice00": [1, 40], "Tile02_Ground/Ice01": [1, 40], "Tile07_Ground/IslandA00": [1, 40], "Tile07_Ground/IslandA01": [1, 40], "Tile07_Ground/IslandA02": [1, 40], "Tile07_Ground/IslandA03": [1, 40], "Tile07_Ground/IslandA04": [1, 40], "Tile07_Ground/IslandA05": [1, 40], "Tile07_Ground/IslandA06": [1, 40], "Tile07_Ground/IslandA07": [1, 40], "Tile07_Ground/IslandA08": [1, 40], "Tile07_Ground/IslandA09": [1, 40], "Tile07_Ground/IslandA10": [1, 40], "Tile07_Ground/IslandA11": [1, 40], "Tile07_Ground/Tile00": [1, 40], "Tile07_Ground/Tile01": [1, 40], "Tile07_Ground/WoodRoad00": [1, 40], "Tile07_Ground/WoodRoad01": [1, 40], "Tile07_Ground/WoodRoad02": [1, 40], "Tile07_Ground/WoodRoad03": [1, 40]};
  /* R56 物件原版錨點(frames.json ox/oy,205圖344種;Chest01-03無幀資訊維持舊置中):
   * 原版左上=(40gx-ox,40gy+39-oy)(tile init 0x49ca10 m_nX=40gx,m_nY=40gy+39;
   * 主繪製0x47fa10經0x47f070算座標blit 0x50e290)。舊版置中/底對齊
   * (cx=gx*40+20,bottom=(gy+1)*40)普遍左偏0.5px、上偏1-2px(草叢/帳篷5px),
   * 物件底緣未覆本格底2列,露出地板草色=海洋06一堆格線(R55只修地板錨點未修物件)。 */
  var OBJ_OXOY56 = {"Tile03_Box/BoxBlue":[1,47],"Tile08_Box/Mineral00":[1,49],"Tile03_Static/Block00":[0,47],"Tile00_Static/Tree00":[0,69],"Tile03_Box/BoxSky":[1,47],"Tile00_Box/BoxOrange":[1,44],"Tile01_Static/Rock00":[0,46],"Tile00_Box/BoxRed":[1,44],"Tile02_Box/Box00":[0,49],"Tile01_Box/Box00":[1,44],"Tile07_Box/WaterBox00":[0,47],"Tile10_Box/BasicBlock07":[1,45],"Tile04_Box/Box02":[0,44],"Tile01_Box/Box01":[1,44],"Tile10_Box/BasicBlock06":[1,45],"Tile07_Box/WaterBox01":[0,47],"Tile09_Box/Moss01":[1,45],"Tile04_Box/Box03":[0,44],"Tile04_Box/Box01":[0,44],"Tile04_Box/Box00":[0,44],"Tile12_Box/Brick00":[1,44],"Tile05_Box/Block01":[1,48],"Tile05_Box/Plant00":[5,50],"Tile08_Box/Mineral01":[1,49],"Tile08_Box/Mineral02":[1,49],"Tile05_Box/Block02":[1,48],"Tile04_Static/MetalBox00":[0,44],"Tile06_Box/Box01":[1,44],"Tile08_Box/Box00":[1,47],"Tile09_Box/Sewage03":[1,45],"Tile08_Box/Box01":[1,47],"Tile05_Box/Plant01":[5,50],"Tile09_Box/Moss00":[1,45],"Tile05_Static/Rock01":[0,50],"Tile02_Box/Box03":[1,43],"Tile09_Box/Sewage01":[1,45],"Tile05_Static/Rock00":[0,50],"Tile06_Box/Gift00":[1,44],"Tile01_Box/Structure00":[1,44],"Tile08_Box/Mineral03":[1,49],"Tile00_Passable/Herb00":[4,60],"Tile08_Static/HardBox01":[0,53],"Tile03_Box/PaperBox00":[1,45],"Tile02_Static/Tree00":[0,69],"Tile06_Box/Box00":[1,44],"Tile10_Box/BasicBlock04":[1,45],"Tile02_Box/Box01":[0,49],"Tile09_Box/Sewage04":[1,45],"Tile02_Static/Tree02":[0,69],"Tile12_Static/Tire00":[0,66],"Tile12_Box/Brick01":[1,44],"Tile06_Box/Gift01":[1,44],"Tile02_Box/Box02":[0,49],"Tile03_Box/Safety00":[1,45],"Tile00_Box/BoxGray":[1,44],"Tile07_Static/Tile00":[1,40],"Tile07_Box/WoodBox01":[0,46],"Tile07_Box/GreenBox05":[0,46],"Tile02_Static/Wood00":[0,58],"Tile00_Static/HouseBlue":[0,56],"Tile05_Static/Rock03":[0,50],"Tile08_Static/Rock00":[0,53],"Tile05_Passable/Plant02":[4,60],"Tile05_Static/Rock02":[0,50],"Tile03_Static/Block01":[0,47],"Tile07_Box/GreenBox06":[0,46],"Tile10_Passable/BasicBlock_pass00":[4,63],"Tile07_Static/Tile01":[1,40],"Tile00_Static/HouseRed":[0,56],"Tile00_Static/HouseYellow":[0,56],"Tile09_Box/Sewage02":[1,45],"Tile08_Static/HardBox00":[0,59],"Tile09_Static/Skull03":[0,47],"Tile07_Static/Rock04":[0,49],"Tile07_Static/Rock03":[0,49],"Tile02_Static/Tree01":[0,69],"Tile09_Static/MarblePillar02":[0,47],"Tile05_Box/Plant06":[1,53],"Tile07_Box/GreenBox00":[0,44],"Tile04_Static/Rope":[0,64],"Tile05_Box/Plant04":[1,53],"Tile04_Static/MetalPillar00":[0,61],"Tile10_Static/Cross00":[0,64],"Tile10_Passable/BasicBlock_pass01":[4,63],"Tile06_Static/Flowerpot":[0,53],"Tile07_Box/GreenBox01":[0,44],"Tile09_Box/Sewage00":[1,45],"Tile07_Static/RockA01":[0,48],"Tile09_Static/MarblePillar01":[0,47],"Tile10_Box/BasicBlock01":[1,45],"Tile03_Static/Block02":[0,48],"Tile08_Static/BoxJewel00":[0,62],"Tile08_Static/Rock01":[0,53],"Tile10_Static/Cross01":[0,64],"Tile07_Box/Clam01":[0,55],"Tile09_Static/Skull02":[0,47],"Tile10_Static/BasicBlockHard02":[0,47],"Tile08_Box/Box02":[1,68],"Tile08_Static/Rock02":[0,57],"Tile05_Box/Flower01":[0,51],"Tile12_Static/SafetyRock00":[0,46],"Tile04_Static/Chest04":[0,57],"Tile07_Box/GreenBox03":[0,44],"Tile10_Box/BasicBlock05":[1,45],"Tile10_Box/BasicBlock_Movable02":[1,44],"Tile10_Box/BasicBlock02":[1,45],"Tile10_Static/StonePillar00":[0,130],"Tile06_Static/Block05":[1,62],"Tile05_Passable/Plant03":[4,60],"Tile12_Box/Safety00":[1,45],"Tile08_Static/Sign00":[4,87],"Tile08_Static/BoxJewel01":[0,64],"Tile08_Static/RockJewel00":[2,63],"Tile07_Static/Rock01":[0,49],"Tile05_Box/Block00":[1,48],"Tile04_Static/WaterTank_03":[0,64],"Tile06_Static/Bell00":[0,62],"Tile07_Box/Clam00":[0,55],"Tile03_Static/Block03":[0,47],"Tile07_Static/Tree":[0,67],"Tile09_Static/Skull00":[0,54],"Tile10_Static/BasicBlockHard00":[0,47],"Tile10_Box/BasicBlock_Movable00":[1,44],"Tile07_Box/WoodBox00":[0,44],"Tile06_Static/Block03":[1,62],"Tile06_Box/Box04":[1,44],"Tile07_Box/GreenBox02":[0,44],"Tile12_Static/SafetyRock01":[0,46],"Tile06_Static/Block02":[1,51],"Tile10_Static/BasicBlockHard04":[0,47],"Tile05_Box/Flower00":[0,51],"Tile08_Static/WoodPole00":[0,105],"Tile07_Static/Rock05":[0,49],"Tile07_Static/RockA00":[0,48],"Tile06_Static/Block00":[1,51],"Tile10_Static/BasicBlockHard01":[0,47],"Tile05_Box/Plant07":[1,53],"Tile05_Static/Tree01":[0,57],"Tile01_Static/Tree00":[15,88],"Tile06_Box/Box07":[1,44],"Tile10_Static/BasicBlockHard03":[0,47],"Tile06_Box/Box08":[1,44],"Tile12_Static/Tire02":[0,66],"Tile05_Box/Plant08":[1,53],"Tile06_Box/Box06":[1,44],"Tile02_Static/Snowman00":[0,69],"Tile09_Static/StonePillar02":[0,79],"Tile09_Static/StonePillar01":[0,79],"Tile06_Box/Box02":[1,44],"Tile01_Static/Structure01":[0,62],"Tile01_Passable/TentBlue":[4,66],"Tile05_Static/Well00":[0,83],"Tile05_Box/Plant05":[1,53],"Tile06_Box/Box03":[1,44],"Tile01_Static/Tree01":[15,88],"Tile12_Static/Tire04":[0,66],"Tile07_Static/Island01":[0,60],"Tile06_Box/Box05":[1,44],"Tile10_Static/StoneFenceHori00":[0,91],"Tile04_Static/Structure01":[0,70],"Tile06_Static/Snowman01":[0,66],"Tile10_Static/StoneFenceVert03":[0,94],"Tile01_Static/Structure02":[0,62],"Tile09_Static/MarblePillar00":[0,47],"Tile05_Static/Tree00":[0,57],"Tile09_Box/WoodBox01":[1,45],"Tile06_Static/Lamp01":[1,67],"Tile10_Static/MiddleBlockHard02":[0,59],"Tile07_Box/GreenBox04":[0,46],"Tile09_Static/Skull01":[0,54],"Tile08_Static/Sign01":[4,87],"Tile04_Static/Lamp01":[0,91],"Tile06_Box/Box09":[1,44],"Tile10_Box/BasicBlock_Mov00":[1,46],"Tile10_Static/StoneFenceHori02":[0,91],"Tile01_Passable/TentOrange":[4,66],"Tile02_Static/Snowman02":[0,69],"Tile09_Box/Bucket00":[1,48],"Tile09_Box/WoodBox02":[1,45],"Tile06_Static/Block01":[1,51],"Tile10_Static/StoneFenceHori01":[0,90],"Tile10_Static/StoneFenceVert00":[0,86],"Tile09_Static/StonePillar00":[0,110],"Tile06_Static/Bell01":[0,62],"Tile10_Static/BasicBlockHard05":[0,47],"Tile10_Box/BasicBlock_Mov01":[1,46],"Tile10_Static/StoneFenceHori04":[0,88],"Tile01_Static/Cactus03":[0,71],"Tile10_Static/StoneFenceVert01":[0,83],"Tile10_Static/StoneFenceVert02":[0,86],"Tile12_Static/Tire03":[0,66],"Tile12_Box/WoodBox01":[1,44],"Tile07_Static/Rock06":[5,76],"Tile09_Static/GraveStone03":[0,79],"Tile09_Static/GraveStone00":[0,79],"Tile06_Static/Block07":[1,83],"Tile01_Passable/TentRed":[4,66],"Tile05_Box/Plant09":[1,53],"Tile07_Static/Rock07":[5,76],"Tile09_Box/Sewage05":[1,45],"Tile09_Box/WoodBox00":[1,45],"Tile06_Static/Snowman00":[0,66],"Tile01_Static/Structure03":[0,62],"Tile02_Static/Snowman01":[0,69],"Tile09_Box/Bucket01":[1,48],"Tile06_Static/Lamp00":[1,67],"Tile10_Static/StoneFenceHori03":[0,90],"Tile01_Static/Cactus02":[0,71],"Tile05_Box/Apple00":[3,51],"Tile12_Static/ColorBox00":[0,53],"Tile07_Static/Rock00":[0,49],"Tile09_Box/WoodBox03":[1,45],"Tile06_Static/Block04":[1,62],"Tile03_Static/TruckRed":[0,141],"Tile07_Static/Island02":[0,60],"Tile09_Static/GraveStone02":[0,79],"Tile10_Static/Tomb00":[0,105],"Tile10_Static/Tomb02":[0,105],"Tile01_Static/Cactus00":[0,69],"Tile10_Static/MiddleBlockHard00":[0,87],"Tile01_Static/VendingMachine01":[0,66],"Tile03_Static/Glass01":[0,83],"Tile12_Static/GasLeft00":[0,82],"Tile12_Passable/GasRight00":[0,82],"Tile07_Static/ShipRed":[1,103],"Tile07_Static/Island00":[0,100],"Tile04_Static/Structure02":[0,76],"Tile09_Static/GraveStone01":[0,79],"Tile03_Static/machine":[0,140],"Tile07_Box/GreenBox07":[0,46],"Tile07_Static/ShipBlue":[1,103],"Tile07_Static/RockA02":[0,48],"Tile09_Static/StoneStep00":[0,165],"Tile09_Static/StoneStep01":[0,165],"Tile06_Static/Block06":[1,62],"Tile12_Static/ColorBox01":[0,53],"Tile07_Static/Rock09":[0,49],"Tile04_Static/WaterTank_02":[0,64],"Tile03_Static/TruckGreen":[0,141],"Tile03_Static/Glass00":[0,83],"Tile05_Static/Temple01":[1,121],"Tile12_Static/Tire01":[0,66],"Tile08_Static/LeftRock01":[0,80],"Tile04_Static/StoneTurtle":[0,55],"Tile04_Static/Lamp02":[0,91],"Tile04_Static/WaterTank_01":[0,64],"Tile10_Static/MiddleBlockHard01":[0,87],"Tile01_Static/VendingMachine00":[0,66],"Tile08_Static/FireWood":[0,97],"Tile07_Static/ShipOrange":[1,103],"Tile04_Static/MastTileA":[6,161],"Tile04_Static/WaterTank_00":[0,64],"Tile00_Static/Windmill":[0,150],"Tile10_Static/Tomb01":[0,105],"Tile10_Passable/Building00":[1,40],"Tile10_Passable/Building01":[1,40],"Tile10_Passable/Building02":[1,40],"Tile10_Passable/Building03":[1,40],"Tile10_Passable/Building04":[1,40],"Tile10_Passable/Building05":[1,40],"Tile10_Passable/Building06":[1,40],"Tile10_Passable/Building07":[1,40],"Tile10_Passable/Building08":[1,40],"Tile03_Static/SafetySign03":[0,93],"Tile03_Static/SafetySign02":[0,93],"Tile05_Box/Mushroom00":[1,51],"Tile12_Static/GasLeft01":[0,82],"Tile12_Passable/GasRight01":[0,82],"Tile07_Static/Rock08":[1,81],"Tile09_Box/WoodBox05":[1,45],"Tile09_Box/Bag01":[1,48],"Tile10_Static/MiddleCross00":[0,87],"Tile10_Static/Building00":[0,140],"Tile02_Passble/IceHouse00":[1,40],"Tile02_Passble/IceHouse01":[1,40],"Tile02_Passble/IceHouse02":[1,40],"Tile02_Passble/IceHouse03":[1,40],"Tile02_Passble/IceHouse04":[1,40],"Tile02_Passble/IceHouse05":[1,40],"Tile02_Passble/IceHouse06":[1,40],"Tile02_Passble/IceHouse07":[1,40],"Tile02_Passble/IceHouse08":[1,40],"Tile12_Static/Signal00":[0,94],"Tile08_Static/RightRock00":[0,90],"Tile09_Box/Bag03":[1,48],"Tile06_Static/Snowman02":[0,66],"Tile10_Static/MiddleBlockHard03":[0,59],"Tile01_Static/Cactus01":[0,69],"Tile01_Static/VendingMachine02":[0,66],"Tile02_Static/Cabin00":[0,160],"Tile08_Static/RockJewel01":[0,84],"Tile08_Static/RightFire01":[1,107],"Tile08_Static/LeftFire00":[0,122],"Tile07_Static/LightTower":[0,174],"Tile10_Static/MiddleCross02":[0,87],"Tile01_Static/Oasis00":[0,147],"Tile03_Static/SafetySign01":[0,93],"Tile03_Static/SafetySign00":[0,93],"Tile12_Box/WoodBox02":[1,44],"Tile06_Static/ChristmasTree01":[0,138],"Tile10_Static/MiddleCross01":[0,87],"Tile10_Static/MiddleCross03":[0,87],"Tile03_Static/SafetySign04":[0,93],"Tile05_Box/Mushroom01":[1,51],"Tile12_Static/TrafficSign02":[0,82],"Tile09_Static/well00":[0,159],"Tile09_Static/Coffin00":[0,134],"Tile06_Static/Fireplace":[0,126],"Tile05_Static/TempleA02":[0,116],"Tile05_Static/TempleA01":[5,128],"Tile00_Static/Fountain00":[0,111],"Tile12_Static/TrafficSign01":[0,82],"Tile12_Static/Truck00":[0,134],"Tile12_Static/Oil_Station":[4,144],"Tile08_Static/RightRock02":[0,76],"Tile08_Static/RightFire00":[0,102],"Tile08_Static/RightRock01":[0,90],"Tile08_Static/RightRock03":[0,87],"Tile07_Static/Island03":[0,140],"Tile04_Static/StoneLodumani":[8,124],"Tile09_Static/Coffin02":[0,134],"Tile06_Static/Block08":[1,83],"Tile03_Static/SafetySign05":[0,93],"Tile05_Static/Tree02":[40,116],"Tile05_Static/Tree03":[40,116],"Tile12_Box/WoodBox00":[1,44],"Tile08_Static/Jewel":[0,109],"Tile08_Static/LeftRock00":[0,106],"Tile08_Static/LeftFire01":[0,99],"Tile08_Static/LeftRock03":[0,87],"Tile09_Box/Bag02":[1,48],"Tile06_Static/ChristmasTree00":[18,277],"Tile10_Static/Oldtree00":[0,176],"Tile02_Event/Snowman00_c":[0,69],"Tile12_Static/Signal01":[0,94],"Tile08_Static/LeftRock02":[0,73],"Tile04_Static/Stone":[1,71],"Tile09_Static/Coffin01":[0,134],"Tile05_Box/Apple01":[4,51],"Tile02_Event/Cabin00_c":[0,160],"Tile12_Static/TrafficSign00":[0,82],"Tile08_Static/TopCave01":[0,57],"Tile09_Box/WoodBox04":[1,45],"Tile09_Box/Sewage06":[1,45]};
  function drawObj56(img, objectName, gx, gy) {
    if (!img || !(img.naturalWidth || img.width)) return false;
    var a56 = OBJ_OXOY56[objectName];
    if (a56) { ctx.drawImage(img, gx * TILE - a56[0], gy * TILE + 39 - a56[1]); return true; }
    return drawSprite(img, gx * TILE + 20, (gy + 1) * TILE, img.naturalWidth || TILE);
  }
  var STATIC_FP50 = {"Tile00_Static/Fountain00": [3, 1], "Tile00_Static/Windmill": [3, 1], "Tile01_Static/Oasis00": [4, 2], "Tile02_Event/Cabin00_c": [4, 2], "Tile02_Static/Cabin00": [4, 2], "Tile03_Static/TruckGreen": [2, 3], "Tile03_Static/TruckRed": [2, 3], "Tile03_Static/machine": [3, 2], "Tile04_Static/MastTileA": [3, 1], "Tile05_Static/Temple01": [4, 1], "Tile05_Static/Well00": [3, 2], "Tile06_Static/ChristmasTree00": [3, 2], "Tile06_Static/ChristmasTree01": [2, 1], "Tile06_Static/Fireplace": [3, 2], "Tile07_Static/Island00": [2, 2], "Tile07_Static/Island01": [2, 1], "Tile07_Static/Island02": [3, 1], "Tile07_Static/Island03": [2, 3], "Tile07_Static/LightTower": [4, 2], "Tile07_Static/Rock08": [4, 1], "Tile07_Static/Rock09": [2, 1], "Tile07_Static/RockA02": [2, 1], "Tile07_Static/ShipBlue": [2, 1], "Tile07_Static/ShipOrange": [2, 1], "Tile07_Static/ShipRed": [2, 1], "Tile08_Static/FireWood": [2, 1], "Tile08_Static/Jewel": [3, 2], "Tile08_Static/LeftRock00": [1, 2], "Tile08_Static/RockJewel01": [2, 1], "Tile08_Static/TopCave01": [2, 1], "Tile08_Static/WoodPole00": [3, 1], "Tile09_Static/Coffin00": [2, 3], "Tile09_Static/Coffin01": [2, 3], "Tile09_Static/Coffin02": [2, 3], "Tile09_Static/StoneStep00": [2, 2], "Tile09_Static/StoneStep01": [2, 2], "Tile09_Static/well00": [4, 2], "Tile10_Static/Building00": [4, 2], "Tile10_Static/MiddleBlockHard00": [1, 2], "Tile10_Static/MiddleBlockHard01": [1, 2], "Tile10_Static/MiddleBlockHard02": [2, 1], "Tile10_Static/MiddleBlockHard03": [2, 1], "Tile10_Static/Oldtree00": [4, 2], "Tile10_Static/Tomb00": [2, 2], "Tile10_Static/Tomb01": [2, 2], "Tile10_Static/Tomb02": [2, 2], "Tile12_Static/Oil_Station": [4, 2], "Tile12_Static/Truck00": [3, 2]};
  var MOVABLE50 = {}; MOVABLE50["Tile00_Box/BoxGray"]=1; MOVABLE50["Tile01_Box/Structure00"]=1; MOVABLE50["Tile02_Box/Box03"]=1; MOVABLE50["Tile03_Box/PaperBox00"]=1; MOVABLE50["Tile03_Box/Safety00"]=1; MOVABLE50["Tile04_Box/Box03"]=1; MOVABLE50["Tile05_Box/Block00"]=1; MOVABLE50["Tile06_Box/Box00"]=1; MOVABLE50["Tile06_Box/Box01"]=1; MOVABLE50["Tile07_Box/Clam00"]=1; MOVABLE50["Tile07_Box/Clam01"]=1; MOVABLE50["Tile07_Box/WoodBox00"]=1; MOVABLE50["Tile07_Box/WoodBox01"]=1; MOVABLE50["Tile08_Box/Box00"]=1; MOVABLE50["Tile08_Box/Box01"]=1; MOVABLE50["Tile09_Box/Bag01"]=1; MOVABLE50["Tile09_Box/Bag02"]=1; MOVABLE50["Tile09_Box/Bag03"]=1; MOVABLE50["Tile09_Box/Bucket00"]=1; MOVABLE50["Tile09_Box/Bucket01"]=1; MOVABLE50["Tile09_Box/WoodBox00"]=1; MOVABLE50["Tile09_Box/WoodBox01"]=1; MOVABLE50["Tile09_Box/WoodBox02"]=1; MOVABLE50["Tile09_Box/WoodBox03"]=1; MOVABLE50["Tile09_Box/WoodBox04"]=1; MOVABLE50["Tile09_Box/WoodBox05"]=1; MOVABLE50["Tile10_Box/BasicBlock_Mov00"]=1; MOVABLE50["Tile10_Box/BasicBlock_Mov01"]=1; MOVABLE50["Tile10_Box/BasicBlock_Movable00"]=1; MOVABLE50["Tile10_Box/BasicBlock_Movable02"]=1; MOVABLE50["Tile12_Box/Safety00"]=1; MOVABLE50["Tile12_Box/WoodBox00"]=1; MOVABLE50["Tile12_Box/WoodBox01"]=1; MOVABLE50["Tile12_Box/WoodBox02"]=1;
  function movableAt50(x, y) {
    for (var i = 0; i < movableBoxes50.length; i++)
      if (movableBoxes50[i].gx === x && movableBoxes50[i].gy === y)
        return movableBoxes50[i];
    return null;
  }
  function convDirAt50(x, y) { return convMap50[x + ',' + y] || null; }
  function teleportAt50(x, y) { return teleport50[x + ',' + y] || null; }
  /* R49 18圖固定道具放置段187筆(原版Map/*.bin尾段 count+len/name+x,y,100;
   * 182筆在箱格=箱內預定道具,5筆在static格不承載見報告;名稱/座標逐筆原版資料) */
  var FIXED_ITEMS49 = {"Cemetery07": [["Drill", 3, 2], ["Drill", 11, 2], ["Drill", 3, 7], ["Drill", 11, 7], ["Spring", 2, 5], ["Spring", 12, 5], ["Spring", 2, 10], ["Spring", 12, 10]], "Cemetery13": [["Spring", 0, 2], ["Spring", 14, 2], ["Spring", 7, 2], ["Spring", 2, 8], ["Spring", 12, 8], ["Spring", 7, 10], ["Banana8", 5, 6], ["Banana8", 9, 6]], "Cemetery17": [["Drill", 0, 2], ["Drill", 1, 4], ["Drill", 2, 2], ["Drill", 3, 7], ["Drill", 4, 4], ["Drill", 4, 11], ["Drill", 4, 8], ["Drill", 4, 5], ["Drill", 6, 10], ["Drill", 6, 7], ["Drill", 6, 4], ["Drill", 6, 3], ["Drill", 8, 7], ["Drill", 8, 11], ["Drill", 12, 2], ["Drill", 12, 4], ["Drill", 12, 10], ["Drill", 11, 7], ["Drill", 10, 3], ["Drill", 10, 8], ["Drill", 10, 9], ["Drill", 10, 11]], "Kart02": [["Item/Kart", 4, 10], ["Item/Kart", 4, 11], ["Item/Kart", 4, 12], ["Item/Kart", 5, 12], ["Item/Kart", 1, 7], ["Item/Kart", 1, 8], ["Item/Kart", 14, 0], ["Item/Kart", 14, 12], ["Item/Nitro", 3, 1], ["Item/Nitro", 12, 6], ["Item/Nitro", 11, 1]], "Kart03": [["Item/Kart", 8, 5], ["Item/Kart", 6, 5], ["Item/Kart", 3, 8], ["Item/Kart", 5, 10], ["Item/Kart", 10, 10], ["Item/Kart", 12, 7], ["Item/Nitro", 1, 0]], "Kart04": [["Item/Kart", 3, 0], ["Item/Kart", 4, 0], ["Item/Kart", 5, 0], ["Item/Kart", 0, 4], ["Item/Kart", 0, 5], ["Item/Kart", 0, 6], ["Item/Nitro", 0, 7], ["Item/Nitro", 6, 0]], "Kart05": [["Item/Kart", 2, 0], ["Item/Kart", 8, 0], ["Item/Kart", 12, 0], ["Item/Kart", 0, 7], ["Item/Kart", 14, 7], ["Item/Kart", 2, 12], ["Item/Kart", 8, 12], ["Item/Kart", 12, 12]], "Kart06": [["Item/Kart0", 8, 9], ["Item/Kart0", 2, 7], ["Item/Kart0", 4, 7], ["Item/Kart0", 6, 7], ["Item/Kart0", 8, 7], ["Item/Kart0", 10, 7], ["Item/Kart0", 3, 7], ["Item/Kart0", 4, 7], ["Item/Kart0", 2, 9], ["Item/Kart0", 4, 9], ["Item/Kart0", 6, 9], ["Item/Kart0", 8, 9]], "Kart07": [["Item/Kart", 8, 2], ["Item/Kart", 2, 12], ["Item/Kart", 2, 8], ["Item/Kart", 12, 10], ["Item/Kart", 6, 5], ["Item/Kart", 8, 7], ["Item/Kart", 4, 7], ["Item/Kart", 6, 4]], "Kart08": [["Item/Kart", 1, 3], ["Item/Kart", 5, 2], ["Item/Kart", 7, 2], ["Item/Kart", 2, 5]], "Kart09": [["Item/ItemBomb", 9, 2], ["Item/ItemBomb", 3, 8], ["Item/ItemKart", 2, 0], ["Item/ItemKart", 9, 0], ["Item/ItemKart", 14, 2], ["Item/ItemKart", 14, 8], ["Item/ItemKart", 12, 12], ["Item/ItemKart", 5, 12], ["Item/ItemKart", 0, 10], ["Item/ItemKart", 0, 4], ["Nitro", 4, 3], ["Nitro", 6, 5], ["Nitro", 8, 7], ["Nitro", 10, 9]], "Kart10": [["Item/ItemBomb", 11, 9], ["Item/ItemBomb", 4, 2], ["Item/ItemBomb", 4, 3], ["Item/ItemFire", 5, 2], ["Item/ItemBomb", 11, 8], ["Item/ItemFire", 10, 9], ["Item/ItemKart", 2, 1], ["Item/ItemKart", 0, 4], ["Item/ItemKart", 1, 12], ["Item/ItemKart", 4, 11], ["Item/ItemKart", 9, 12], ["Item/ItemKart", 14, 11], ["Item/ItemKart", 14, 6], ["Item/ItemKart", 14, 1], ["Nitro", 5, 3], ["Nitro", 10, 8]], "Kart11": [["Item/Kart", 14, 8], ["Item/Kart", 13, 8], ["Item/Kart", 12, 8], ["Item/Kart", 14, 6], ["Item/Kart", 13, 6], ["Item/Kart", 12, 6], ["Item/Kart", 11, 6], ["Item/Kart", 7, 12], ["Item/Nitro", 14, 9], ["Item/Nitro", 13, 9], ["Item/Nitro", 12, 9], ["Item/Nitro", 11, 9]], "Kart12": [["Item/ItemBomb", 5, 4], ["Item/ItemBomb", 9, 4], ["Item/ItemBomb", 9, 8], ["Item/ItemFire", 5, 6], ["Item/ItemBomb", 5, 8], ["Item/ItemFire", 9, 6], ["Item/ItemKart", 3, 0], ["Item/ItemKart", 10, 0], ["Item/ItemKart", 14, 3], ["Item/ItemKart", 14, 8], ["Item/ItemKart", 11, 12], ["Item/ItemKart", 4, 12], ["Item/ItemKart", 0, 9], ["Item/ItemKart", 0, 4], ["Nitro", 7, 4], ["Nitro", 7, 8]], "Kart13": [["Item/Kart", 1, 2], ["Item/Kart", 13, 2], ["Item/Kart", 1, 10], ["Item/Kart", 13, 10], ["Item/Kart", 2, 1], ["Item/Kart", 12, 1], ["Item/Kart", 2, 11], ["Item/Kart", 12, 11]], "Kart14": [["Item/Kart", 3, 0], ["Item/Kart", 11, 0], ["Item/Kart", 0, 9], ["Item/Kart", 7, 12], ["Item/Kart", 14, 9], ["Item/Nitro", 0, 3], ["Item/Nitro", 14, 3], ["Item/Nitro", 4, 9], ["Item/Nitro", 11, 12]], "Mine05": [["Drill", 2, 1], ["Drill", 9, 1], ["Drill", 14, 3], ["Drill", 14, 8], ["Drill", 11, 11], ["Drill", 5, 11], ["Drill", 3, 11], ["Drill", 2, 5]], "Mine19": [["Drill", 3, 1], ["Drill", 9, 1], ["Drill", 13, 3], ["Drill", 13, 8], ["Drill", 11, 11], ["Drill", 5, 11], ["Drill", 3, 11], ["Drill", 1, 5]]};
  function cellObj49(x, y) {
    var c = mapData && mapData.grid[y] && mapData.grid[y][x];
    return c && c.object ? c.object : null;
  }
  function passFlagsAt(x, y) { var o = cellObj49(x, y); return o ? PASS_FLAGS49[o] || null : null; }
  function d2At(x, y) {
    var o = cellObj49(x, y);
    if (o && D2_PASS49[o]) return true;
    for (var ay = y; ay < y + 2; ay++) for (var ax = x - 3; ax <= x; ax++) {
      var a = cellObj49(ax, ay), wh = a && D2_STATIC49[a];
      if (wh && x >= ax && x < ax + wh[0] && y > ay - wh[1] && y <= ay)
        return true; /* R50 footprint x..x+3,y-1..y */
    }
    return false;
  }
  function passStepOk49(fx, fy, tx, ty) {
    var dx = tx - fx, dy = ty - fy;
    if (!dx && !dy) return true;
    var dir = dx < 0 ? 0 : dx > 0 ? 2 : dy < 0 ? 1 : 3;
    var ef = passFlagsAt(fx, fy); if (ef && !ef[dir]) return false;
    var tf = passFlagsAt(tx, ty); if (tf && !tf[(dir + 2) % 4]) return false;
    return true;
  }
  function passable(x, y) { return gridAt(x, y) === 0 && !balloonAt(x, y); }
  /* R52 C路 火焰傳播還原(Fx 0x4142f0/逐步判定0x4137b0/爆炸處理0x414c90):
   * 逐步只查A陣列(硬阻擋grid1)與Passable方向旗標,且僅Passable
   * values[5]!=0者查旗標(Tent/GasRight/Building/IceHouse/Shower,
   * 即PASS_FLAGS49受限表;Herb/Plant/BasicBlock_pass全1不擋);
   * E旗標格(固定箱/可推箱footprint,grid2)火焰不進入,只設state=2
   * 摧毀箱子(0x414437/0x415343),故火焰格不含箱格,箱格另以
   * splashHitBoxes52回報。舊版火焰穿帳篷側面/進Building四角格/
   * 含入箱格(傷害/道具摧毀/AI danger皆誤判)。 */
  function splashTiles(gx, gy, range) {
    var tiles = [{ x: gx, y: gy, dir: 'center', dist: 0 }];
    Object.keys(DIRS).forEach(function (name) {
      var d = DIRS[name], px = gx, py = gy;
      for (var i = 1; i <= range; i++) {
        var x = gx + d[0] * i, y = gy + d[1] * i, g = gridAt(x, y);
        if (g === 1) break;
        if (!passStepOk49(px, py, x, y)) break;
        if (g === 2) break;
        tiles.push({ x: x, y: y, dir: name, dist: i });
        px = x; py = y;
      }
    });
    return tiles;
  }
  function splashHitBoxes52(gx, gy, range, hollow) {
    var hits = [];
    Object.keys(DIRS).forEach(function (name) {
      var d = DIRS[name], px = gx, py = gy;
      for (var i = 1; i <= range; i++) {
        var x = gx + d[0] * i, y = gy + d[1] * i, g = gridAt(x, y);
        if (g === 1) break;
        if (!passStepOk49(px, py, x, y)) break;
        if (g === 2) {
          hits.push({ x: x, y: y, dir: name, dist: i });
          if (!hollow) break;
        }
        px = x; py = y;
      }
    });
    return hits;
  }
  function balloonTiles(b) { /* A11-095 hollow 延伸範圍（穿箱但不入箱格/不穿旗標） */
    var tiles = splashTiles(b.gx, b.gy, b.range);
    if (!b.hollow) return tiles;
    var seen = {};
    tiles.forEach(function (t) { seen[t.x + ',' + t.y] = true; });
    Object.keys(DIRS).forEach(function (name) {
      var d = DIRS[name], px = b.gx, py = b.gy;
      for (var i = 1; i <= b.range; i++) {
        var x = b.gx + d[0] * i, y = b.gy + d[1] * i;
        if (gridAt(x, y) === 1) break;
        if (!passStepOk49(px, py, x, y)) break;
        if (gridAt(x, y) !== 2 && !seen[x + ',' + y])
          tiles.push({ x: x, y: y, dir: name, dist: i });
        px = x; py = y;
      }
    });
    return tiles;
  }
  /* R52 C路 火焰燒毀Passable:state1格Passable且values[5]==0者
   * vtable+0xc傳0移除(0x41530f-0x41531f);values[5]=1者不移除。
   * 205圖可燒624格:Herb00/Plant02/Plant03/BasicBlock_pass00/01。 */
  var BURNABLE52 = { 'Tile00_Passable/Herb00': 1,
    'Tile05_Passable/Plant02': 1, 'Tile05_Passable/Plant03': 1,
    'Tile10_Passable/BasicBlock_pass00': 1,
    'Tile10_Passable/BasicBlock_pass01': 1 };
  function burnDeco52(tiles) {
    tiles.forEach(function (t) {
      var o = cellObj49(t.x, t.y);
      if (o && BURNABLE52[o]) burnedDeco52[t.x + ',' + t.y] = 1;
    });
  }
  var world = { get COLS() { return COLS; }, get ROWS() { return ROWS; },
    gridAt: gridAt, balloonAt: balloonAt, passable: passable,
    passFlagsAt: passFlagsAt, d2At: d2At, passStepOk49: passStepOk49,
    movableAt50: movableAt50, convDirAt50: convDirAt50,
    teleportAt50: teleportAt50,
    get movableBoxes50() { return movableBoxes50; },
    get gasCells50() { return gasCells50; },
    get bats49() { return bats49; }, set bats49(v) { bats49 = v; },
    splashTiles: splashTiles, balloonTiles: balloonTiles, tileOf: tileOf,
    splashHitBoxes52: splashHitBoxes52,
    get explosiveCells52() { return explosiveCells52; },
    get burnedDeco52() { return burnedDeco52; },
    get items() { return items; }, get balloons() { return balloons; },
    get splashes() { return splashes; }, get hazards() { return hazards; },
    get entities() { return entities; }, get player() { return player; },
    get elapsed() { return elapsed; }, /* R15 AI 啟動延遲 per-bot */
    get players() { return entities.filter(function (e) { return e.isPlayer; }); },
    balloonCount: function (e) {
      return balloons.filter(function (b) { return b.owner === e; }).length;
    } };

  /* BomberAttr 第二輪證據：v2=最大速度、v4=最大水球數、v6=最大威力已證實
   * （Fx 0x487c90/0x487b70/0x487be0 cap 使用點）；v1/v3/v5 為初始值推定。
   * 絕對速度 px/s 換算無證據，仍為推定。水球引信 2.8s 為 AI 危險模型證實、伺服器引信強推定（EVIDENCE9 §1：entry.time+2800ms）；泡泡 5s 仍為推定：
   * 第二輪已證實 Fx 2500ms（0x434d9c）是 CUser 網路邏輯、5000ms
   * （0x42f4f0）是 CMainSystem ping，兩者都不是引信/泡泡計時。 */
  function makeEntity(name, charKey, gx, gy, isPlayer, index, aiLevel) {
    var attr = bomberAttr.filter(function (a) { return a.name === charKey; })[0];
    var v = attr ? attr.values : [];
    var speedLv = v[1] || 5;
    return { name: name, charKey: charKey, isPlayer: isPlayer, index: index,
      x: gx * TILE + 20, y: gy * TILE + 20, spawnGx: gx, spawnGy: gy, dir: 'down', moving: false, /* R45 出生格記錄 */
      speedLv: speedLv, maxSpeedLv: v[2] || 9,
      speed: speedLv / 0.03 /* R46 速度恆整數等級,移除難度偏移 */, /* 速度等級=px/tick（0x48ad70）；R15 非法 difficulty 不 NaN */
      aiReadyAt: elapsed + 2.3, /* R15 啟動延遲 >2300ms per-bot（證實） */
      alive: true, trapped: 0, escape: 0, invuln: 0, cooldown: 0, passId: 0, passIds: {}, dying: 0,
      maxBalloons: v[3] || 1, maxBalloonCap: v[4] || 10,
      power: v[5] || 1, maxPower: v[6] || 9,
      aiInitSpeedLv: speedLv, aiInitBombs: v[3] || 1, aiInitPower: v[5] || 1, /* R46 AI初始屬性 */
      needle: 0, shield: 0, banana: 0, dart: 0, trapItem: 0, glove: 0, slip: 0, coins: 0,
      bond: 0, oxygen: 0, potion: 0, nitro: 0, fuel: 0, can: 0, motor: 0, pin: 0, spanner: 0, hollow7: 0, rideSpeedLv: 0,
      waterproof: 0, collect: 0, boost: 0, stuck: 0,
      kick: false, spring: 0, drill: 0, remote: 0, camo: 0,
      hollow: 0, blind: 0, autoIgnite: 0, diver: 0, scanner: 0, aiLevel: aiLevel || 16, /* R41-A */ ride: null, rideHp: 0, reverse: 0, slow: 0,
      ghost: 0, actionAnim: 0, actionName: '', startAnim: 0.9, releaseAnim: 0,
      lapSeq50: -1, lapCount50: 0, teleportCd50: 0, /* R50 Lap檢查點序/圈數(0x48e175) */
      anim: new AnimPlayer(charKey), bubbleAnim: new AnimPlayer('Bomb/Bubble'),
      ghostAnim: new AnimPlayer('Game/Ghost'), ghostT: 0, trappedTick: 0,
      team: isPlayer ? teamSel : aiTeamOf(index), /* R35 AI自由分配:預設逐台不同隊,點隊徽循環 */
      colorTeam: isPlayer ? teamSel : aiColorOf(index), /* R39 顏色獨立於隊伍,開局固定全程(準備/遊戲/觀戰/結算一致) */
      ai: isPlayer ? null : EnemyAI.makePersonality(difficulty,
        roomMode === 'practice' ? (aiLevel || 16) : 16, index, /* R41-A 非練習亦用三檔中檔,不用no-op的10 */
        roomMode === 'practice'),
      attrValues: v };
  }
  function setAction(e, name) { /* A10-093 依 ObjectTable duration */
    e.actionName = name;
    var dirCap = e.dir[0].toUpperCase() + e.dir.slice(1);
    e.anim.play(name + ' ' + dirCap, true) || e.anim.play(name, true);
    e.actionAnim = e.anim.duration() || 0.4;
  }
  function glyphRow(el, sprite, count) {
    if (!el || (el.dataset.sprite === sprite && el.childElementCount)) return; /* 快取不重建（L11） */
    el.dataset.sprite = sprite;
    el.innerHTML = '';
    for (var i = 0; i < count; i++) {
      var img = document.createElement('img');
      img.alt = '';
      setImgSrc(img, 'extracted/image/Fx/' + sprite + '_frames/frame_' + pad(i) + '.webp');
      el.appendChild(img);
    }
  }
  function buildGlyphs() {
    /* Start 五幀/HurryUp 七幀為逐字圖（ObjectTable Effect/StartGame、
     * Effect/HurryUp），並排顯示；舊版只顯示第一幀放大為錯誤。 */
    glyphRow($('glyph-start'), 'Game/Start', 5);
    glyphRow($('glyph-hurry'), 'Game/HurryUp', 7);
  }
  function validateStart(enemySeats, spawnCount, actualMap) { /* R14 實際地圖驗證 */
    /* 錯誤碼（F10-D03）：3 人數太少、4 人數超過 MapMax hdr[2]；
     * 1 等級門檻 hdr[3]/7 Premium hdr[4] 因單機玩家等級/Premium 狀態
     * 無原版證據，不排除、不假造（資料欄位已接入 MAP_META10，報告標明） */
    if (!enemySeats.length) return 3;
    var meta = MAP_META10[actualMap || mapName || selectedMap];
    var total = enemySeats.length + (mode === '2p' ? 2 : 1);
    if (meta && total > meta[3]) return 4;
    if (total > spawnCount) return 4; /* A11-111 出生點不足不自創補點 */
    var teams35 = {}; teams35[teamSel] = 1;
    enemySeats.forEach(function (si) { teams35[aiTeamOf(si)] = 1; });
    if (Object.keys(teams35).length < 2) return 4; /* R35 至少兩隊(SmallTeamNo=4) */
    return 0;
  }
  /* 隨機列單機抽圖（原版負 ID 送伺服器抽選，F10-M05；本地抽法非原版） */
  var drawnRandomMap = null; /* A12-045 抽圖結果與 selectedMap 分離 */
  function drawRandomMap() {
    if (!mapRandomSel) return selectedMap;
    /* R43 使用者指定:全域隨機池=全部205圖(不分練習池);主題隨機限該主題。
     * 依目前上場人數過濾人數上限不足圖,避免抽到開不了的圖(單機取捨揭露);
     * 避免與上一場同圖,讓每次進去明顯不同。 */
    var pool = existingMapNames();
    if (mapRandomSel.theme)
      pool = pool.filter(function (n) {
        return mapTheme(n) === mapRandomSel.theme; });
    var total43 = openEnemyCount() + (mode === '2p' ? 2 : 1);
    var cap43 = pool.filter(function (n) {
      return MAP_META10[n] && MAP_META10[n][3] >= total43; });
    if (cap43.length) pool = cap43;
    if (pool.length > 1 && drawnRandomMap)
      pool = pool.filter(function (n) { return n !== drawnRandomMap; });
    if (!pool.length) return selectedMap;
    drawnRandomMap = pool[Math.floor(Math.random() * pool.length)];
    return drawnRandomMap; /* 不覆寫 selectedMap */
  }
  function startLevel(resumed) {
    mapName = mapRandomSel
      ? (resumed && drawnRandomMap ? drawnRandomMap : drawRandomMap())
      : selectedMap;
    mapData = maps[mapName];
    if (!mapData) { /* 地圖懶載入：載入後自動開始，不假裝已載入 */
      if (startPendingMap !== mapName) {
        startPendingMap = mapName;
        showDlg('Cx/Dialog/DlgWait', [
          { sprite: 'Cx/Dialog/BtClose', label: '取消', has004: 1,
            fn: function () { startPendingMap = null; closeDlg(); } }
        ], '');
        ensureMap(mapName).then(function (ok) {
          var pending = startPendingMap; startPendingMap = null;
          if (pending === mapName && ok) { closeDlg(); startLevel(true); }
          else if (pending === mapName) showDlg('Fx/Dialog/DlgRoomInfo', null,
            TEAM_ERRORS[1]);
        });
      }
      return false;
    }
    /* 第十二輪: 關鍵素材(tile/物件/上場角色圖層/主題/側欄)未齊時,
     * 在準備頁以原版 DlgWait 短等(上限6s逾時照常開始),進遊戲即完整,
     * 不再進遊戲後看綠底逐格補圖。不加自創 HUD/選單。 */
    var crit = preloadMapAssets(mapName);
    if (!resumed && crit && !crit.ready) {
      if (startPendingMap !== mapName) {
        startPendingMap = mapName;
        showDlg('Cx/Dialog/DlgWait', [
          { sprite: 'Cx/Dialog/BtClose', label: '取消', has004: 1,
            fn: function () { startPendingMap = null; closeDlg(); } }
        ], '');
        Promise.race([crit,
          new Promise(function (r) { setTimeout(r, 6000); })]).then(function () {
          var pending = startPendingMap; startPendingMap = null;
          if (pending === mapName) { closeDlg(); startLevel(true); }
        });
      }
      return false;
    }
    clearInputState(); batFired = false; batNext48 = 0; bats49 = null; batTick49 = 0; batAcc49 = 0; /* R49 */ shopPickedOffset = {}; gauge = { a: 0, cur: '', old: '', count: 0, type: 0 };
    COLS = mapData.width; ROWS = mapData.height;
    canvas.width = COLS * TILE + GAME_PAD_L + GAME_PAD_R;
    canvas.height = ROWS * TILE + GAME_PAD_T + GAME_PAD_B;
    /* R39 小地圖置中公式雙軸(R23 G1-2 地圖原點20,40/框600x520):
     * 原點x=20+(15-COLS)*20、y=40+(13-ROWS)*20;舊版只置中x,
     * Village00 13x11 貼上緣40,頂列人物半身被切、下方灰框多80px。
     * canvas 位置再扣溢出邊距,地圖本體仍落在原點。 */
    canvas.style.width = ((COLS * TILE + GAME_PAD_L + GAME_PAD_R) / 8) + '%';
    canvas.style.aspectRatio = canvas.width + '/' + canvas.height;
    canvas.style.left = ((20 + (15 - COLS) * 20 - GAME_PAD_L) / 8) + '%';
    canvas.style.top = ((40 + (13 - ROWS) * 20 - GAME_PAD_T) / 6) + '%';
    setStageBg($('main'), 'image/Fx/Game/' +
      (mode === '2p' ? 'CAStage2p.webp' : 'CAStage.webp')); /* R32 雙路徑fallback */
    grid = mapData.grid.map(function (row) { return row.map(function (c) { return c.kind; }); });
    /* R50 C路建圖登記還原(Fx 0x415a0e地面層/0x415d71固定層):
     * A地面(type0且v6!=0)與Static(type1)footprint設硬阻擋kind1,
     * 人物/AI/水柱/滑球/彈簧/放球一致繼承(0x413160 A/C皆擋,PassBox亦擋);
     * Event _c(type1但JSON kind0)依TileInfo分派同Static(0x415c3d)。
     * 可推箱(type2且v2!=0,0x415c9d)登記動態清單;輸送帶傳播出口格
     * (0x414110);Village00傳送配對(bin尾段,觸發推定見update)。 */
    movableBoxes50 = []; convMap50 = {}; teleport50 = {}; gasCells50 = [];
    burnedDeco52 = {}; explosiveCells52 = []; /* R52 C路 */
    (function build50() {
      var convSrc = [];
      for (var by = 0; by < ROWS; by++) for (var bx = 0; bx < COLS; bx++) {
        var cell = mapData.grid[by][bx];
        var af = cell.floor && A_FLOOR50[cell.floor];
        if (af) for (var fy = by - af[1] + 1; fy <= by; fy++)
          for (var fx = bx; fx < bx + af[0]; fx++)
            if (fx >= 0 && fy >= 0 && fx < COLS && fy < ROWS &&
                grid[fy][fx] === 0) grid[fy][fx] = 1;
        if (cell.object === 'Tile02_Event/Snowman00_c' && grid[by][bx] === 0)
          grid[by][bx] = 1; /* R50 type1 1x1 Event static */
        var sf = cell.object && STATIC_FP50[cell.object];
        if (sf) for (var sy = by - sf[1] + 1; sy <= by; sy++)
          for (var sx = bx; sx < bx + sf[0]; sx++)
            if (sx >= 0 && sy >= 0 && sx < COLS && sy < ROWS &&
                grid[sy][sx] === 0) grid[sy][sx] = 1;
        if (cell.object && MOVABLE50[cell.object] && grid[by][bx] === 2)
          movableBoxes50.push({ gx: bx, gy: by, object: cell.object,
            px: bx * TILE, py: by * TILE, slide50: null, slideT50: 0 });
        if (cell.object && /^Tile12_Passable\/GasRight/.test(cell.object))
          gasCells50.push({ x: bx, y: by });
        if (cell.floor === 'Tile03_Ground/Tile07')
          explosiveCells52.push({ x: bx, y: by }); /* R52 v7=1爆炸地面(0x414f36) */
        var cm = cell.floor && cell.floor.match(/TileConv\/Conv([UDLR])([UDLR])/);
        if (cm) {
          /* R52 C路 轉角輸送帶:本格推動方向=第一字母(values[4]來向mask,
           * 方向查詢0x49d470回傳mask bit),出口鄰格傳播=第二字母
           * (values[5]出口,傳播0x414110寫入1<<exit)。舊版本格誤用
           * 出口方向,40格轉角帶提前一格轉向。 */
          var dirMap52 = { U: 'up', D: 'down', L: 'left', R: 'right' };
          convMap50[bx + ',' + by] = dirMap52[cm[1]];
          convSrc.push({ x: bx, y: by, dir: dirMap52[cm[2]] });
        }
      }
      convSrc.forEach(function (c) { /* 0x414110出口鄰格寫入方向bit+速度 */
        var d = DIRS[c.dir], nx = c.x + d[0], ny = c.y + d[1];
        if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS &&
            !convMap50[nx + ',' + ny]) convMap50[nx + ',' + ny] = c.dir;
      });
      if (mapName === 'Village00') {
        /* bin傳送配對(1,9)<->(1,1),(11,1)<->(11,9)端點為Tree00 static格;
         * 可站立側格(0,1)<->(0,9),(12,1)<->(12,9)為單機觸發推定 */
        teleport50['0,1'] = { x: 0, y: 9 }; teleport50['0,9'] = { x: 0, y: 1 };
        teleport50['12,1'] = { x: 12, y: 9 }; teleport50['12,9'] = { x: 12, y: 1 };
      }
    })();
    balloons = []; splashes = []; items = []; hazards = []; darts = [];
    hiddenItems = {}; grid.forEach(function(row,hy){row.forEach(function(k,hx){ if(k===2 && Math.random()<dropRate){ var hd=pickMapItem(); if(hd) hiddenItems[hx+','+hy]=hd; }});});
    /* R49 固定道具:覆蓋隨機預定掉落(b2=100推定必出;static格5筆不承載) */
    (FIXED_ITEMS49[mapName] || []).forEach(function (f49) {
      if (gridAt(f49[1], f49[2]) !== 2) return;
      var type49 = MAP_ITEM_MAP[f49[0]], def49 = type49 && itemDef(type49);
      if (!def49) return;
      var attr49 = itemAttr[f49[0].replace(/^Item\//, '')] || itemAttr[f49[0]];
      hiddenItems[f49[1] + ',' + f49[2]] = { type: def49.type,
        sprite: MAP_ITEM_SPRITE[f49[0]] || def49.sprite,
        count: MAP_ITEM_COUNT[f49[0]] || (attr49 && attr49.values ? attr49.values[1] : 0) || 0 };
    });
    effects = []; footprints = []; pendingOpen46 = [];
    elapsed = 0; roundKills = 0; hurryPlayed = false; roundTrapped = false; levelBefore48 = playerLevel48();
    spectateMode = false; lastWinTeam42 = null; /* R42 */
    timeLeft = timeLimit;
    /* R50 Village00 bin重解析:真出生點4個,JSON誤把傳送配對段解成
     * (2,1),(9,1)額外出生點(客戶端解析0x415735起) */
    var spawns = mapName === 'Village00'
      ? [[0, 0], [12, 0], [12, 10], [0, 10]]
      : (mapData.spawns && mapData.spawns.length)
      ? mapData.spawns.slice()
      : [[1, 1], [COLS - 2, 1], [1, ROWS - 2], [COLS - 2, ROWS - 2]];
    var seenSpawn = {};
    spawns = spawns.filter(function (sp) {
      var k = sp[0] + ',' + sp[1];
      if (seenSpawn[k]) return false; seenSpawn[k] = 1;
      return gridAt(sp[0], sp[1]) === 0;
    });
    /* A11-111 不自創出生點補滿；不足由 validateStart 錯誤碼4 擋下 */
    var charKey = selectedChar || 'Character/C00';
    /* 選角格證實順序全程共用（第五輪證據），座位/P2/敵人一致 */
    var botChars = ['Character/C00','Character/C01','Character/C03','Character/C05',
      'Character/C04','Character/C06','Character/C02','Character/C07',
      'Character/C08','Character/C09'] /* A10-070 敵人池納 C08/C09 */
      .filter(function (c) { return c !== charKey; });
    /* M09/H09：以開啟座位清單為單一來源（角色/等級/出生點對應座位），
     * 實際敵人 0 時拒絕開始並顯示錯誤碼，不進死局 */
    var enemySeats = [];
    for (var si2 = (mode === '2p' ? 2 : 1); si2 < 8; si2++)
      if (!seatOpen || seatOpen[si2]) enemySeats.push(si2);
    if (!seatOpen) enemySeats = enemySeats.slice(0, enemyCountSetting);
    var errCode = validateStart(enemySeats, spawns.length, mapName); /* R14 以過濾後出生點+實際地圖驗證，不靜默減敵 */
    if (errCode) { showDlg('Fx/Dialog/DlgRoomInfo', null,
      TEAM_ERRORS[errCode]);
      state = 'menu'; return false; }
    enemySeats = enemySeats.slice(0, Math.max(0,
      spawns.length - (mode === '2p' ? 2 : 1)));
    if (!enemySeats.length) { showDlg('Fx/Dialog/DlgRoomInfo', null,
      TEAM_ERRORS[4]); state = 'menu'; return false; }
    enemyCountSetting = enemySeats.length;
    var name1 = ($('login-id') && $('login-id').value.trim()) ||
      (mode === '2p' ? '玩家1' : '你');
    var name2 = ($('login-id2') && $('login-id2').value.trim()) || '玩家2';
    /* R70 出生分配:原版出生索引與隊伍由伺服器開局封包opcode0x74逐座位
     * 下發(處理0x451fb0,出生索引+0x2dc/隊伍coloridx+0x27c獨立欄位),
     * 客戶端以索引查地圖出生表放人(0x4430d0),零配對運算;伺服器配
     * 索引演算法未解。單機扮演伺服器分配(揭露,非還原原版):只重排
     * 既有出生格索引一人一格,不新增/移動出生格。玩家固定spawns[0],
     * 其餘上場者窮舉指派,字典序目標:最大化異隊最小曼哈頓距離→
     * 最小化同隊最大距離(同隊相鄰)→最大化異隊距離和→最小化同隊
     * 距離和→最小化與原座位序位移→索引序小者優先(確定性)。
     * 改隊後開局依當下隊伍重算;ai.js不動。 */
    var spawnAssign70 = (function () {
      var parts70 = [{ seat: 0, team: teamSel }];
      if (mode === '2p') parts70.push({ seat: 1, team: teamSel });
      enemySeats.forEach(function (seat) {
        parts70.push({ seat: seat, team: aiTeamOf(seat) }); });
      var assign70 = { 0: 0 }, rest70 = parts70.slice(1);
      if (!rest70.length || spawns.length < parts70.length) return assign70;
      var best70 = null, bestKey70 = null, used70 = { 0: 1 }, cur70 = [];
      var dist70 = function (a, b) {
        return Math.abs(spawns[a][0] - spawns[b][0]) +
               Math.abs(spawns[a][1] - spawns[b][1]); };
      var better70 = function (k, b) { /* k是否優於b(字典序,已正規化為越大越好) */
        if (!b) return true;
        for (var i = 0; i < k.length; i++) {
          if (k[i] !== b[i]) return k[i] > b[i];
        }
        return false;
      };
      var search70 = function (idx) {
        if (idx === rest70.length) {
          var full70 = [0].concat(cur70), minCross = 1e9, maxSame = 0,
              sumCross = 0, sumSame = 0, disp = 0, i, j, d;
          for (i = 0; i < parts70.length; i++) {
            disp += Math.abs(full70[i] - parts70[i].seat);
            for (j = i + 1; j < parts70.length; j++) {
              d = dist70(full70[i], full70[j]);
              if (parts70[i].team === parts70[j].team) {
                if (d > maxSame) maxSame = d; sumSame += d;
              } else {
                if (d < minCross) minCross = d; sumCross += d;
              }
            }
          }
          if (minCross === 1e9) minCross = 0;
          var key70 = [minCross, -maxSame, sumCross, -sumSame, -disp]
            .concat(full70.map(function (v) { return -v; }));
          if (better70(key70, bestKey70)) {
            bestKey70 = key70; best70 = full70.slice();
          }
          return;
        }
        for (var s = 0; s < spawns.length; s++) {
          if (used70[s]) continue;
          used70[s] = 1; cur70.push(s);
          search70(idx + 1);
          cur70.pop(); delete used70[s];
        }
      };
      search70(0);
      if (best70) parts70.forEach(function (p, i) {
        assign70[p.seat] = best70[i]; });
      return assign70;
    })();
    player = makeEntity(name1, charKey, spawns[0][0], spawns[0][1], true, 0);
    var sp2_70 = (mode === '2p' && spawns[spawnAssign70[1]])
      ? spawns[spawnAssign70[1]] : spawns[1];
    player2 = (mode === '2p' && sp2_70)
      ? makeEntity(name2, botChars[0], sp2_70[0], sp2_70[1], true, 1) : null;
    entities = [player].concat(player2 ? [player2] : []);
    enemySeats.forEach(function (seat, bi) {
      var sp = spawns[spawnAssign70[seat]] ||
        spawns[seat] || spawns[(player2 ? 2 : 1) + bi];
      entities.push(makeEntity('Computer' + seat, /* R52 D 與座位名牌Computer+座位序一致 */ /* R23 H AIName=Computer Fx字串證據 */
        botChars[(seat - 1) % botChars.length], sp[0], sp[1], false, seat,
        aiLevel41(seat))); /* R41-A */
    });
    /* R18/R19 封閉出生點清箱（單機保底揭露，原版無此規則）：
       R18 處理四鄰全箱/牆；R19 擴充至出生口袋——可達空格
       component<=3 且口袋內無「相鄰有箱且火焰外有逃生格」時
       （如 Forest13 四角 3 格 L 形口袋，AI 永不放球打滿 180s），
       開局清除口袋所有相鄰箱子(kind2)，其餘地圖不動 */
    entities.forEach(function (e) {
      var t = tileOf(e), comp = [], seen = {}, queue = [[t.x, t.y]];
      seen[t.x + ',' + t.y] = true;
      while (queue.length && comp.length <= 3) {
        var c = queue.shift(); comp.push(c);
        [[1,0],[-1,0],[0,1],[0,-1]].forEach(function (d) {
          var nx = c[0] + d[0], ny = c[1] + d[1], k = nx + ',' + ny;
          if (!seen[k] && gridAt(nx, ny) === 0) {
            seen[k] = true; queue.push([nx, ny]);
          }
        });
      }
      if (comp.length > 3) return;
      var pw = e.power || 1;
      var canBomb = comp.some(function (c) {
        var adjBox = [[1,0],[-1,0],[0,1],[0,-1]].some(function (d) {
          return gridAt(c[0] + d[0], c[1] + d[1]) === 2; });
        if (!adjBox) return false;
        return comp.some(function (s) {
          return !((s[0] === c[0] && Math.abs(s[1] - c[1]) <= pw) ||
                   (s[1] === c[1] && Math.abs(s[0] - c[0]) <= pw));
        });
      });
      if (canBomb) return;
      comp.forEach(function (c) {
        [[1,0],[-1,0],[0,1],[0,-1]].forEach(function (d) {
          var nx = c[0] + d[0], ny = c[1] + d[1];
          if (grid[ny] && grid[ny][nx] === 2) {
            grid[ny][nx] = 0; delete hiddenItems[nx + ',' + ny];
            movableBoxes50 = movableBoxes50.filter(function (m) {
              return !(m.gx === nx && m.gy === ny); }); /* R50 */
          }
        });
      });
    });
    var inv = shopState.inv || {};
    if (shopInvBackup) { /* 重入 startLevel 先退回舊備份（M20） */
      Object.keys(shopInvBackup).forEach(function (k) {
        inv[k] = (inv[k] || 0) + shopInvBackup[k]; });
    }
    shopInvBackup = {};
    ['needle', 'shield', 'dart', 'trapItem', 'banana', 'glove', 'spring', 'drill',
     'oxygen', 'potion', 'bond', 'nitro', 'remote'].forEach(function (k) {
      if (inv[k]) { shopInvBackup[k] = inv[k]; player[k] = inv[k]; inv[k] = 0; }
    });
    /* H07: P2 不再免費複製針/氧氣；共用池扣減：P2 使用時扣 player 庫存（useItem） */
    shopState.inv = inv;
    state = 'playing';
    show('main');
    $('overlay').classList.add('hidden');
    play('start0'); startLockUntil = elapsed + 0.9; timerGoAt = 0; /* R52 B TimerGo非開局音:剩餘(1s,10s)才播(Fx 0x447530) */
    startGlyphUntil = elapsed + 1.4; /* 以對局時間計，暫停凍結（M25） */
    $('glyph-start').classList.remove('hidden');
    $('glyph-hurry').classList.add('hidden');
    startBgm(mapName);
    var gt = $('game-theme');
    if (gt) { setImgSrc(gt, 'extracted/image/Fx/Theme/' +
      mapName.slice(0, -2) + '_frames/frame_001.webp'); /* F10-D05 去尾2碼 */
      gt.onerror = function () { this.removeAttribute('src'); }; }
    var gm = $('game-mode-img');
    if (gm) setImgSrc(gm, 'extracted/image/Fx/Etc/GameModeImg_frames/frame_' +
      pad(mode === '2p' ? 1 : 0) + '.webp');
    $('main').classList.toggle('dual', mode === '2p');
    var p2btn = $('btn-p2-balloon-touch');
    if (p2btn) p2btn.classList.toggle('hidden', mode !== '2p');
    var p2row = $('touch-p2');
    if (p2row) p2row.classList.toggle('hidden', mode !== '2p');
    drawGameMapName();
    buildSidePanel();
    hudCache = '';
    updateHud();
    return true;
  }
  /* R22 水球卡死修正：舊 blockedAt 以半徑13四角點判碰撞，人物角落已
   * 重疊水球格（敵人放球/滑動球/丟球落地壓住角落）且中心在格外時，
   * 往任何方向小步移動四角仍在球格內而全被擋，四方向位移皆0卡死。
   * 修法（最小、保留阻擋）：以 AABB 與實體格重疊量判定；新進入實體格
   * 仍擋（不能穿球/穿牆），已重疊時只允許不加深任一軸重疊的移動
   * （脫困/切向滑行），往球心加深重疊仍擋。半徑13沿用既有值
   * （原版盒40x40整格 Fx 0x4896fd，本版26px盒不改尺寸屬單機揭露）；
   * 原版依據：移動0x4896b0前緣未跨格不查格(0x489a13)、未對齊物件
   * 已與目前盒重疊則跳過(0x489994)、移動量夾擠部分移動(0x489f6f)，
   * 格判定0x413160不分主人、無passId概念。證據round22_evidence。 */
  function solidOverlap(e, px, py) {
    var r = e.isPlayer ? 12 : 16 /* R73 轉角容許度:玩家半徑14->12,容忍+-6->+-8px(使用者要求;視覺多深入方塊2px揭露,AI維持16) */, out = {}, et = tileOf(e); /* R68 玩家半徑14(轉彎容忍±6,雪克式;AI維持16不動) R42 碰撞半徑13->16:原版盒40x40(Fx0x4896fd)半寬20,人物內容寬約34;26px盒使視覺穿入方塊約7px,32px盒貼近內容且走廊40px仍可通行(吸附對齊) */
    var x0 = Math.floor((px - r) / TILE), x1 = Math.floor((px + r) / TILE);
    var y0 = Math.floor((py - r) / TILE), y1 = Math.floor((py + r) / TILE);
    for (var gy = y0; gy <= y1; gy++) for (var gx = x0; gx <= x1; gx++) {
      var ox = Math.min(px + r, (gx + 1) * TILE) - Math.max(px - r, gx * TILE);
      var oy = Math.min(py + r, (gy + 1) * TILE) - Math.max(py - r, gy * TILE);
      if (ox <= 0 || oy <= 0) continue;
      var gv48 = gridAt(gx, gy);
      var solid = gv48 !== 0 && !(gv48 === 2 && (e.ride === 'airship' || e.ride === 'airshipBroken')); /* R48 PassBox:飛碟/破損飛碟穿箱不穿牆(Ship v4=2->0x488080,格判定0x413160) */
      /* R50 推動中可推箱未對齊以40x40盒阻擋,PassBox亦不可穿(動態迴圈0x4898e1) */
      if (!solid && movableBoxes50.some(function (mb) {
            return mb.slide50 && mb.gx === gx && mb.gy === gy; })) solid = true;
      if (!solid) {
        var b = balloonAt(gx, gy);
        if (b && b.id !== e.passId && !(e.passIds && e.passIds[b.id]) &&
            !(et.x === gx && et.y === gy)) solid = true;
        if (!solid) for (var bi2 = 0; bi2 < balloons.length; bi2++) {
          var sb = balloons[bi2]; /* R24 S2 滑動球下一格核心擋 Fx0x43e310 */
          if (sb.slide && !(sb.airT > 0) && sb.id !== e.passId &&
              !(e.passIds && e.passIds[sb.id]) && !(et.x === gx && et.y === gy) &&
              sb.gx + DIRS[sb.slide][0] === gx && sb.gy + DIRS[sb.slide][1] === gy) {
            solid = true; break; }
        }
      }
      if (solid) out[gx + ',' + gy] = { ox: ox, oy: oy };
    }
    return out;
  }
  function blockedAt(e, px, py) {
    /* R49 Passable方向旗標:前緣(r16)跨入新格時查出格/進格旗標(原版0x489a3d起
     * 四角查0x49ddd0+0x49de70;本版以中心軸前緣格近似,角落細判定未還原揭露) */
    var dx49 = px - e.x, dy49 = py - e.y;
    if (dx49 || dy49) {
      /* R50 前緣兩角各查Passable出/進格旗標(0x489a3d四角查0x49ddd0/0x49de70;
       * 舊版只查中心軸前緣格,角落切入單向門格不擋) */
      var horiz49 = Math.abs(dx49) >= Math.abs(dy49);
      var rr68 = e.isPlayer ? 12 : 16; /* R73 旗標角落同半徑12 */ /* R68 玩家旗標角落同半徑14 */
      var corners49 = horiz49
        ? [[px + Math.sign(dx49) * rr68, py - rr68], [px + Math.sign(dx49) * rr68, py + rr68]]
        : [[px - rr68, py + Math.sign(dy49) * rr68], [px + rr68, py + Math.sign(dy49) * rr68]];
      for (var ci49 = 0; ci49 < 2; ci49++) {
        var fx49 = Math.floor(corners49[ci49][0] / TILE);
        var fy49 = Math.floor(corners49[ci49][1] / TILE);
        var cx49 = Math.floor((corners49[ci49][0] - dx49) / TILE);
        var cy49 = Math.floor((corners49[ci49][1] - dy49) / TILE);
        if ((fx49 !== cx49 || fy49 !== cy49) &&
            Math.abs(fx49 - cx49) + Math.abs(fy49 - cy49) === 1 &&
            !passStepOk49(cx49, cy49, fx49, fy49)) return true;
      }
    }
    var prop = solidOverlap(e, px, py), keys = Object.keys(prop);
    if (!keys.length) return false;
    var cur = solidOverlap(e, e.x, e.y);
    for (var i = 0; i < keys.length; i++) {
      var c = cur[keys[i]];
      if (!c) return true; /* 新進入實體格：擋 */
      if (prop[keys[i]].ox > c.ox + 1e-9 ||
          prop[keys[i]].oy > c.oy + 1e-9) return true; /* 加深重疊：擋 */
    }
    return false; /* 已重疊且不加深：允許脫困 */
  }
  function ghostMove(e, d, dt) { /* R45: <=2px子步進+blockedAt,邊界夾擠 */
    var dist = 150 * dt, steps = Math.max(1, Math.ceil(dist / 2));
    for (var i = 0; i < steps; i++) {
      var nx = Math.max(20, Math.min(COLS * TILE - 20, e.x + d[0] * dist / steps));
      var ny = Math.max(20, Math.min(ROWS * TILE - 20, e.y + d[1] * dist / steps));
      if (blockedAt(e, nx, ny)) break;
      e.x = nx; e.y = ny;
    }
  }
  function moveEntity(e, dirName, dt) {
    /* R68 轉彎修順(對照雪克星球2):玩家dt切<=1/60小步,低幀率
     * 不跳過轉彎對齊窗(雪克切1/30步);AI不切,決策/時序不動。 */
    if (e.isPlayer && dt > 1 / 60 && !e._sub68) {
      e._sub68 = true;
      var n68 = Math.ceil(dt / (1 / 60));
      for (var si68 = 0; si68 < n68; si68++) moveEntity(e, dirName, dt / n68);
      e._sub68 = false;
      return;
    }
    e.moving = false;
    if (!dirName) return;
    if (e.reverse > 0) /* R46 香蕉只滑倒動畫8tick,不反轉輸入(0x48a990) */
      dirName = { up: 'down', down: 'up', left: 'right', right: 'left' }[dirName];
    var d = DIRS[dirName]; e.dir = dirName;
    if (e.stuck > 0 || e.slip > 0 || (e.actionAnim > 0 && /^(Faint|Slide|Slide Ride|Throw|Drill)$/.test(e.actionName))) { e.moving = false; return; } /* R50 Slide27-30/SlideRide39-42(0x48a990狀態)/Faint2/Throw16-19/Drill35-38非移動狀態,動畫期間不可移動 */
    /* 坐騎速度加成依 ItemAttr 船紀錄 value1（Airship10/Owl5/Turtle0 2/
     * Turtle1 9/Broken2/Octopus0 2/Octopus1 9/RailCar2/Kart5，語意推定） */
    var rideLv = e.rideSpeedLv || { airship: 10, owl: 5, turtle: 2, turtle1: 9,
      airshipBroken: 2, octopus0: 2, octopus1: 9, railcar: 2, kart: 5 }[e.ride] || 0;
    /* R21 A 騎乘速度取代玩家速度 (Fx 0x48aded, Ship v1); 單位換算同speedLv推定。
     * R23 A 被困速度原版固定2px/tick (Fx 0x48ad70, tick30ms 0x447530)
     * =66.7px/s，不隨速度等級，取代舊x0.35。證據round23 A_movement。 */
    var kartLv50 = rideLv; /* R50 卡丁燃料速度(0x48e989):0<fuel<240減半(奇數(speed-1)/2),fuel=0固定2,不下車 */
    if (e.ride === 'kart') kartLv50 = e.fuel > 0 && e.fuel < 240 ? Math.floor((rideLv - 1) / 2) : e.fuel <= 0 ? 2 : rideLv;
    var sp = (e.trapped > 0 || e.slow > 0 ? 2 / 0.03 : /* R46 膠水慢速固定2px/tick(0x48adb8),非x0.55 */
      (e.ride ? kartLv50 / 0.03 : e.speed) * (e.boost > 0 ? 2 : 1)) * dt; /* R46 氮氣distx2(0x48e9b1)非x1.55 */
    /* R50 可推箱推動(動態物件+0x728,移動接觸觸發0x440450;推箱查A/C
     * 0x496aa3):前方格為可推箱且再前方暢通(非牆/箱/A地面/footprint/
     * 水球/人物)且Passable進格旗標允許時,箱滑一格,grid與預定道具跟隨;
     * 騎乘PassBox(飛碟)穿箱不推,被困不推。推動速度單機推定=人物速度。 */
    if (e.trapped <= 0 && e.ride !== 'airship' && e.ride !== 'airshipBroken') {
      var pt50 = tileOf(e);
      var mb50 = movableAt50(pt50.x + d[0], pt50.y + d[1]);
      if (mb50 && !mb50.slide50 &&
          (d[0] > 0 ? e.x + 18 >= mb50.gx * TILE : d[0] < 0 ? e.x - 18 <= (mb50.gx + 1) * TILE :
           d[1] > 0 ? e.y + 18 >= mb50.gy * TILE : e.y - 18 <= (mb50.gy + 1) * TILE)) {
        var bx50 = mb50.gx + d[0], by50 = mb50.gy + d[1];
        if (gridAt(bx50, by50) === 0 && !balloonAt(bx50, by50) &&
            passStepOk49(mb50.gx, mb50.gy, bx50, by50) &&
            !entities.some(function (o) { var ot = tileOf(o);
              return o.alive && o !== e && ot.x === bx50 && ot.y === by50; })) {
          grid[mb50.gy][mb50.gx] = 0; grid[by50][bx50] = 2;
          var hid50 = hiddenItems[mb50.gx + ',' + mb50.gy];
          if (hid50) { delete hiddenItems[mb50.gx + ',' + mb50.gy];
            hiddenItems[bx50 + ',' + by50] = hid50; }
          mb50.slide50 = dirName; mb50.slideT50 = 0;
          mb50.fromX50 = mb50.gx * TILE; mb50.fromY50 = mb50.gy * TILE;
          mb50.gx = bx50; mb50.gy = by50;
        }
      }
    }
    /* 踢球（m_fAbKickBomb 0xd8）：有踢球鞋時走進水球格將其踢滑 */
    if (e.kick && e.trapped <= 0) {
      var kt = tileOf(e), kb = balloonAt(kt.x + d[0], kt.y + d[1]);
      if (kb && !kb.slide && kb.id !== e.passId && !(e.passIds && e.passIds[kb.id]) &&
          (d[0] > 0 ? e.x + 18 >= kb.gx * TILE : d[0] < 0 ? e.x - 18 <= (kb.gx + 1) * TILE :
           d[1] > 0 ? e.y + 18 >= kb.gy * TILE : e.y - 18 <= (kb.gy + 1) * TILE /* R45 踢球門檻半徑16+2px接觸容差(子步進停在邊界前<2px) */)) { /* R24 S3 碰撞接觸才踢 Fx0x489f44 */
        var kx = kb.gx + d[0], ky = kb.gy + d[1];
        if (gridAt(kx, ky) === 0 && passStepOk49(kb.gx, kb.gy, kx, ky)) { /* R52 滑入帳篷側面/Building四角被旗標擋(逐步判定0x4138c0) */
          kb.slide = dirName; kb.slideT = 0.06; kb.slideDist = 40; kb.slideFrom = { gx: kb.gx, gy: kb.gy }; /* R14 不立即跳格 */ /* Kick 滑動 step 公式見 update；無證據音效 */
        }
      }
    }
    var cy = Math.floor(e.y / TILE) * TILE + 20;
    var cx = Math.floor(e.x / TILE) * TILE + 20;
    /* R68 有界轉角輔助(玩家走路中換向才啟動):提早/過晚轉彎時
     * 靠攏目標改32px內在按壓方向通暢的最近格中心(最多滑32px);
     * 站著按方向撞牆不自動側移(使用者R65裁決),不選遠處通暢
     * 行/列(不恢復R63最大174px)。AI不啟動。 */
    if (e.isPlayer && e._assistDir68 === dirName &&
        elapsed < (e._assistUntil68 || 0)) {
      /* 輔助鎖定:轉彎途中主移動成功會改_lastDir,目標須保持到滑完 */
      if (d[0] === 0 && e._assistCx68 != null) cx = e._assistCx68;
      if (d[0] !== 0 && e._assistCy68 != null) cy = e._assistCy68;
    } else if (e.isPlayer && e._lastDir68 && e._lastDir68 !== dirName &&
        elapsed - (e._lastMoveAt68 || -9) < 0.45 /* R73 輔助觸發窗0.3->0.45s(拇指換向較慢) */) {
      var perp68 = (d[0] !== 0) !== (DIRS[e._lastDir68][0] !== 0);
      if (perp68 && d[0] === 0) {
        var bestCx68 = cx, bestDist68 = 41; /* R73 輔助範圍32->40px(最多滑一格) */
        [cx - TILE, cx, cx + TILE].forEach(function (cand68) {
          var dist68 = Math.abs(cand68 - e.x);
          if (dist68 < bestDist68 &&
              gridAt(Math.floor(cand68 / TILE),
                     Math.floor(e.y / TILE) + d[1]) === 0) {
            bestCx68 = cand68; bestDist68 = dist68;
          }
        });
        cx = bestCx68;
        if (bestCx68 !== Math.floor(e.x / TILE) * TILE + 20) {
          e._assistDir68 = dirName; e._assistCx68 = bestCx68;
          e._assistCy68 = null; e._assistUntil68 = elapsed + 0.8; /* R73 輔助鎖定0.6->0.8s */
        }
      } else if (perp68) {
        var bestCy68 = cy, bestDistY68 = 41; /* R73 同上 */
        [cy - TILE, cy, cy + TILE].forEach(function (cand68) {
          var dist68 = Math.abs(cand68 - e.y);
          if (dist68 < bestDistY68 &&
              gridAt(Math.floor(e.x / TILE) + d[0],
                     Math.floor(cand68 / TILE)) === 0) {
            bestCy68 = cand68; bestDistY68 = dist68;
          }
        });
        cy = bestCy68;
        if (bestCy68 !== Math.floor(e.y / TILE) * TILE + 20) {
          e._assistDir68 = dirName; e._assistCy68 = bestCy68;
          e._assistCx68 = null; e._assistUntil68 = elapsed + 0.8; /* R73 輔助鎖定0.6->0.8s */
        }
      }
    }
    /* R23 A 子步進夾擠：主移動/吸附切<=2px子步逐段過blockedAt，
     * 貼近原版移動量夾擠部分移動 (Fx 0x489f6f)，被擋貼到邊界為止
     * 非整步取消；不動盒尺寸/passIds。證據round23 A_movement。 */
    var tryMove23 = function (dx, dy) {
      var dist = Math.max(Math.abs(dx), Math.abs(dy));
      if (!dist) return false;
      var steps = Math.max(1, Math.ceil(dist / 2)), moved = false;
      for (var si = 0; si < steps; si++) {
        var tx = e.x + dx / steps, ty = e.y + dy / steps;
        if (blockedAt(e, tx, ty)) break;
        e.x = tx; e.y = ty; moved = true;
      }
      return moved;
    };
    /* R66 控制恆速重做(基準R62;使用者指定保留恆速、轉彎吸附不要):
     * 不加R63選通暢行/列的轉彎吸附(不自動滑向別的行/列),
     * 只保留R62原有往目前格中心靠攏(Fx0x48d080,R24 S1輔助量
     * <=剩餘距離;R65全刪吸附後AI自殺,故不刪)。R62吸附sp與
     * 主移動sp同幀疊加,斜向合成最高sqrt2倍、貼牆吸附+滑行
     * 最高2倍,感覺突然加速。修:每幀總位移上限=sp,吸附與
     * 主移動合成向量等比縮放,貼牆滑行只用剩餘額度。 */
    var off66 = d[0] !== 0 ? cy - e.y : cx - e.x;
    var snap66 = Math.sign(off66) * Math.min(sp, Math.abs(off66));
    /* R73 轉角容許度:輔助鎖定中靠攏1.5倍速(只限玩家/目標格中心,
     * 不選別的行列);短按轉向也滑得進路口。AI不啟動。 */
    if (e.isPlayer && e._assistDir68 === dirName &&
        elapsed < (e._assistUntil68 || 0))
      snap66 = Math.sign(off66) * Math.min(sp * 1.5, Math.abs(off66));
    var pvx66 = d[0] !== 0 ? 0 : snap66, pvy66 = d[0] !== 0 ? snap66 : 0;
    var startX66 = e.x, startY66 = e.y, mainMoved68 = false;
    if (e.isPlayer) {
      /* R68 玩家轉彎修順(使用者指定對照雪克星球2 movePlayer):
       * 中心靠攏額外疊加全速+主移動全速(雪克寫法),不再R66合成
       * 縮放各70.7%拖速;合成上限sqrt2倍僅偏離修正短暫期間,
       * 只往目前格中心、不選別的行/列(不恢復R63自動側移)。
       * AI維持R66恆速縮放原樣,避免AI自殺回歸。 */
      if (pvx66 || pvy66) tryMove23(pvx66, pvy66);
      mainMoved68 = tryMove23(d[0] * sp, d[1] * sp);
    } else {
      var mag66 = Math.hypot(pvx66 + d[0] * sp, pvy66 + d[1] * sp);
      var sc66 = mag66 > sp ? sp / mag66 : 1;
      if (pvx66 || pvy66) tryMove23(pvx66 * sc66, pvy66 * sc66);
      mainMoved68 = tryMove23(d[0] * sp * sc66, d[1] * sp * sc66);
    }
    if (mainMoved68) { e.moving = true; }
    else {
      /* 貼牆滑行:往目前格中心靠攏避免AI卡轉角,只用剩餘額度 */
      var used66 = Math.hypot(e.x - startX66, e.y - startY66);
      var remain66 = Math.max(0, sp - used66);
      var offNow66 = d[0] !== 0 ? cy - e.y : cx - e.x;
      if (remain66 > 0 && Math.abs(offNow66) > 2) {
        var slide66 = Math.sign(offNow66) *
          Math.min(remain66, Math.abs(offNow66));
        if (d[0] !== 0) { if (tryMove23(0, slide66)) e.moving = true; }
        else if (tryMove23(slide66, 0)) e.moving = true;
      }
    }
    if (e.x !== startX66 || e.y !== startY66) e.moving = true;
    if (mainMoved68) { e._lastDir68 = dirName; e._lastMoveAt68 = elapsed; }
    sweepPassIds(e);
  }

  /* H05：逐 id 檢查完全離開球格後刪除通行權，不依賴 moveEntity */
  function sweepPassIds(e) {
    if (!e.passIds) { e.passIds = {}; return; }
    Object.keys(e.passIds).forEach(function (id) {
      var b = balloons.filter(function (x) { return String(x.id) === id; })[0];
      if (!b || e.x + 16 <= b.gx * TILE || e.x - 16 >= (b.gx + 1) * TILE ||
          e.y + 16 <= b.gy * TILE || e.y - 16 >= (b.gy + 1) * TILE)
        delete e.passIds[id];
    });
    var left = Object.keys(e.passIds);
    e.passId = left.length ? parseInt(left[left.length - 1], 10) : 0;
  }
  /* 道具抽選：地圖 items 權重優先；地圖未列基本道具時用 ItemAttr
   * values[0] 權重（推定語意）。掉落率本身無證據，選項已標非原版。 */
  function pickMapItem() {
    /* R48 基礎池(ItemAttr v0>0,v7=0;三能力79.5%)+地圖表附加合併;伺服器合併公式無證據標推定。修130圖基礎三者掉落率0矛盾。護盾非原版不入池。 */
    var pool = [], total = 0;
    var BASE48 = { balloon: 3650, power: 2800, speed: 2000, owl: 350, turtle: 340,
      glove: 300, kick: 150, airship: 150, turtle1: 60, airshipBroken: 70,
      maxpower: 150, hollow: 200, skeleton0: 200, skeleton1: 200 }; /* R50 ItemAttr v0>0,v7=0全池10620,補漏750 */
    Object.keys(BASE48).forEach(function (type) {
      pool.push({ type: type, sprite: null, w: BASE48[type], count: 0 }); total += BASE48[type];
    });
    if (mapData && mapData.items) {
      mapData.items.forEach(function (it) {
        var type = MAP_ITEM_MAP[it.name];
        var attr = itemAttr[it.name.replace(/^Item\//, '')] || itemAttr[it.name];
        /* R50 D 地圖表明列權重者不因v7=1刪除(Lucci六種/RedDevil);v7僅基礎池排除 */
        if (type && type !== 'blind' && type !== 'waterproof' && it.value > 0)
          { pool.push({ type: type, sprite: MAP_ITEM_SPRITE[it.name] || null, w: it.value, count: MAP_ITEM_COUNT[it.name] || (attr && attr.values ? attr.values[1] : 0) || 0 }); total += it.value; }
      });
    }
    if (total > 0) {
      var r = Math.random() * total;
      for (var i = 0; i < pool.length; i++) {
        r -= pool[i].w;
        if (r <= 0) {
          var def = itemDef(pool[i].type);
          return { type: def.type, sprite: pool[i].sprite || def.sprite, count: pool[i].count };
        }
      }
    }
    var d0 = itemDef('balloon');
    return { type: d0.type, sprite: d0.sprite, count: 0 };
  }
  function placeBalloon(e) {
    if (!e.alive || e.trapped > 0 || e.cooldown > 0 || e.stuck > 0) return false;
    var t = tileOf(e);
    if (gridAt(t.x, t.y) !== 0 || balloonAt(t.x, t.y) ||
        world.balloonCount(e) >= e.maxBalloons) return false;
    var isRemote = false; /* R21 A Remote使用即放球(0x48c4a0),一般放球不消耗remote */
    if (balloonSeq > 1000000000) balloonSeq = 1;
    var b = { id: balloonSeq++, gx: t.x, gy: t.y, owner: e, timer: 2.8, placedAt: elapsed,
              range: e.power, anim: new AnimPlayer('Bomb/Bomb'),
              remote: isRemote, hollow: e.hollow > 0, blind: false,
              slide: null, slideT: 0 };
    b.anim.play(b.remote ? 'Remote' : 'Default');
    /* MineSet 實際為修理路徑音效（EVIDENCE4 §4.2），遙控放球不播 */
    balloons.push(b); e.passId = b.id; e.passIds[b.id] = true; e.cooldown = 0.2;
    if (e.isPlayer) play('place'); /* R52 B BombIgnite僅本地(+0x90>=0,0x48bc4b) */
    return true;
  }
  function spawnBroken(gx, gy) {
    /* 箱子 Broken 動畫（ObjectTable 102 個箱子物件定義） */
    var cell = mapData && mapData.grid[gy] && mapData.grid[gy][gx];
    var mb50 = movableAt50(gx, gy); /* R50 推動後箱子以自身物件播Broken並移除動態登記 */
    if (mb50) movableBoxes50 = movableBoxes50.filter(function (m) { return m !== mb50; });
    var obj50 = mb50 ? mb50.object : (cell && cell.object);
    if (!obj50) return;
    var anim = new AnimPlayer(obj50);
    if (anim.play('Broken', true)) {
      var dur46 = anim.duration() || 0.3;
      effects.push({ x: gx * TILE + 20, y: (gy + 1) * TILE, t: 0,
                     anim: anim, dur: dur46 }); /* R14 Broken不loop重播 */
      pendingOpen46.push({ gx: gx, gy: gy, t: dur46 }); /* R46 動畫播畢才開放(0x49ce60),期間仍阻擋 */
      return dur46;
    }
    pendingOpen46.push({ gx: gx, gy: gy, t: 0.21 }); return 0.21;
  }
  function releaseHiddenItem(gx, gy) { /* H01 共用預定掉落：水柱與鑽頭一致 */
    var def = hiddenItems[gx + ',' + gy];
    if (!def) return false;
    delete hiddenItems[gx + ',' + gy];
    items.push({ gx: gx, gy: gy, type: def.type, sprite: def.sprite,
                 count: def.count || 0 });
    return true;
  }
  function explode(b) {
    balloons = balloons.filter(function (x) { return x !== b; });
    var tiles = balloonTiles(b); /* R52 火焰格不含箱格/不穿旗標 */
    splashes.push({ tiles: tiles, timer: (b.range + 20) * 0.03, age: 0, owner: b.owner, /* R46 火焰到期(power+20)*30ms(0x4a26a0) */
                    range: b.range, blind: !!b.blind });
    play('splash');
    function breakBox52(x, y) {
      if (gridAt(x, y) === 2 &&
          !pendingOpen46.some(function (p) { return p.gx === x && p.gy === y; })) {
        spawnBroken(x, y); /* R46 不立即grid=0,pendingOpen到期才開放 */
        releaseHiddenItem(x, y);
      }
    }
    function flameEffects52(ftiles) {
      /* A11-096 水柱摧毀地面道具/陷阱/香蕉/膠水(箱格火焰不入,不摧毀箱下道具) */
      var tileSet = {};
      ftiles.forEach(function (t) { tileSet[t.x + ',' + t.y] = true; });
      items = items.filter(function (it) { return !tileSet[it.gx + ',' + it.gy]; });
      hazards = hazards.filter(function (h) { return !tileSet[h.gx + ',' + h.gy]; });
      burnDeco52(ftiles); /* R52 燒毀Herb/Plant/BasicBlock_pass */
      ftiles.forEach(function (t) {
        var other = balloonAt(t.x, t.y);
        /* 連鎖：遙控水球被波及也要爆（舊版 timer=0.08 卡死不爆，已修） */
        if (other && other.timer > 0.001) other.timer = 0.001; /* R46 連鎖無額外80ms,波及時刻即爆(0x4a1800) */
      });
    }
    flameEffects52(tiles);
    splashHitBoxes52(b.gx, b.gy, b.range, b.hollow)
      .forEach(function (t) { breakBox52(t.x, t.y); });
    /* R52 C路 爆炸地面Tile03_Ground/Tile07(values[7]=1,地面+0x68):
     * 任一爆炸事件(0x414c90)掃全圖,未被FixedBox(type2,0x414f49)
     * 或可推箱(0x414280查找,0x414f88)覆蓋者生成威力1水球並以
     * 中心+四向1格傳播火焰(0x414f05-0x415222);站在其上的水球
     * 被波及連鎖(0x414e40)。205圖63格(Factory10-14/Mine15),
     * 開局未覆蓋3格,箱子炸開後陸續露出。舊版完全未實作。 */
    explosiveCells52.forEach(function (c) {
      if (gridAt(c.x, c.y) === 2 || movableAt50(c.x, c.y)) return;
      var etiles = splashTiles(c.x, c.y, 1);
      splashes.push({ tiles: etiles, timer: 21 * 0.03, age: 0,
                      owner: b.owner, range: 1, blind: false });
      flameEffects52(etiles);
      splashHitBoxes52(c.x, c.y, 1, false)
        .forEach(function (t) { breakBox52(t.x, t.y); });
    });
    balloons.forEach(function (o) {
      if (o.timer > 0.001 && explosiveCells52.some(function (c) {
            return c.x === o.gx && c.y === o.gy; }))
        o.timer = 0.001; /* R52 站在爆炸地面上的水球連鎖(0x414e40) */
    });
  }
  function trapEntity(e, by) {
    if (!e.alive || e.trapped > 0 || e.invuln > 0) return;
    if (e.shield > 0) { e.shield--; consumeShopBackup(e, 'shield'); e.invuln = 2; return; } /* R26 B-01 護盾消耗記帳 */ /* 護盾擋無證據音效 */
    if (e.ride && e.rideHp > 0) {
      /* R48 受擊直接下騎不降級(0x48ab41下騎0x4879e0;AirshipBroken為獨立掉落靠Spanner升級);下騎免疫ShipRideCount=-50推定約1.5s */
      e.rideHp = 0; e.ride = null; e.rideSpeedLv = 0; e.invuln = 1.5; play('ship1');
      return;
    }
    /* R46 被困不播RallyPoint集結音(無證據) */ /* A12-050 RallyPoint 集結點事件(單機詮釋: 玩家被困呼救) */
    e.trapped = 5; e.escape = 0; e.trappedTick = 0; e.trappedBy = by; /* 5s 推定，alpha 線索約6.24s未證實 */
    if (e.isPlayer) roundTrapped = true;
    e.bubbleAnim.play('Lock', true);
    e.anim.play('Locked In', true);
    play('trap');
  }
  function killEntity(e, by) {
    if (!e.alive) return;
    e.alive = false; e.trapped = 0; e.deaths = (e.deaths || 0) + 1; /* R23 G2 死亡數欄x296 */
    e.bubbleFx = { anim: e.bubbleAnim, t: 0.36 }; /* R14 ExpKill可達 */
    e.bubbleAnim.play('ExpKill', true);
    e.anim.play('Die', true);
    e.dying = e.anim.duration() || 92 * 0.03; /* R50 OT Die總92tick,不截斷 */
    if (by && by !== e) by.kills = (by.kills || 0) + 1;
    if (!e.isPlayer && by && by.isPlayer) { kills++; roundKills++; saveRank48(); /* R74 擊殺當下存等級,輸/中途關閉不遺失 */ /* A11-119 P2 擊殺計入 */
      effects.push({ x: e.x, y: e.y - 40, t: 0, sprite: 'Game/SmallNice', kind50: 'nice' }); /* R50 SmallNice init y-40(0x47c330) */ }
    play('pop'); play('ghostTrans');
    play('die'); play('ghost'); /* R52 B Die(0x43f96c)/Ghost(0x43fc60)無本地門檻,AI死亡亦播 */
    buildSidePanel();
  }
  /* R21 A 坐騎配件升級 (Fx class12 0x488800/class13 0x488890):
   * Spanner Broken->Airship, Can Turtle0->1/Octopus0->1,
   * Motor RailCar速度2->9不換sprite。呼叫端負責扣數量。 */
  function tryUpgradeRide(e, kind) {
    var to = null;
    if (kind === 'spanner' && e.ride === 'airshipBroken') to = 'airship';
    else if (kind === 'can' && e.ride === 'turtle') to = 'turtle1';
    else if (kind === 'can' && e.ride === 'octopus0') to = 'octopus1';
    else if (kind === 'motor' && e.ride === 'railcar' && e.rideSpeedLv !== 9) {
      e.rideSpeedLv = 9; if (e.isPlayer) play('motor'); return true; } /* R52 B UseMotor id30僅本地(0x488938),非ItemShip00 */
    if (!to) return false;
    e.ride = to; e.rideSpeedLv = 0;
    e.rideAnim = new AnimPlayer('Ship/' + RIDE_TYPES[to]);
    if (e.isPlayer) play('mine'); /* R52 B Spanner/Can修理音MineSet id25僅本地(0x488872),非ItemShip00 */
    return true;
  }
  var RIDE_TYPES = { turtle: 'Turtle0', turtle1: 'Turtle1', owl: 'Owl',
    airship: 'Airship', airshipBroken: 'AirshipBroken', octopus0: 'Octopus0',
    octopus1: 'Octopus1', railcar: 'RailCar', kart: 'Kart' };
  /* R71 道具欄最後拾取覆寫(原版0x42dd10 v1>0->0x48de20覆寫Gauge單槽):
   * 數量型道具拾取即登記顯示,含鑽頭/彈簧x03;能力/坐騎/金錢v1=0不登記。 */
  var GAUGE71 = { dart: ['dart', 'Item/Dart'], oxygen: ['oxygen', 'Item/Oxygen'],
    needle: ['needle', 'Item/Niddle'], scanner: ['scannerItem', 'Item/Scanner'],
    potion: ['potion', 'Item/Potion'], bond: ['bond', 'Item/Bond'],
    trap: ['trapItem', 'Item/Trap'], spanner: ['spanner', 'Item/Spanner'],
    can: ['can', 'Item/Can'], motor: ['motor', 'Item/Motor'],
    spring: ['spring', 'Item/Spring'], drill: ['drill', 'Item/Drill'],
    remote: ['remote', 'Item/RadioBomb'], pin: ['pin', 'Item/Pushpin'],
    banana: ['banana', 'Item/Banana00'], banana1: ['banana', 'Item/Banana00'],
    banana2: ['banana', 'Item/Banana00'], banana3: ['banana', 'Item/Banana00'],
    banana8: ['banana', 'Item/Banana00'], nitro: ['nitro', 'Item/Nitro'],
    fuel: ['fuelItem', 'Item/ItemEnergy'] };
  function pickup(e) {
    if (e.ride === 'airship' || e.ride === 'airshipBroken') return; /* R48 NotEatItem:騎飛碟不吃道具(Ship v3=1->0x4880c0) */
    var t = tileOf(e);
    for (var i = items.length - 1; i >= 0; i--) {
      if (items[i].gx === t.x && items[i].gy === t.y) {
        var type = items[i].type, cnt = items[i].count || 0;
        if (items[i].swapLock === e) continue; /* R14 換騎舊坐騎需離開格才可再撿 */
        if (e.trapped > 0 && type !== 'needle' && type !== 'oxygen') continue;
        /* Blind/Waterproof 拾取預設分支無反應（EVIDENCE7 F7-17）：不消耗 */
        if (type === 'blind' || type === 'waterproof') continue;
        /* R46 能力滿格照常拾取消耗clamp(0x487b70等恆回傳成功),不留在地上 */
        if ((RIDE_TYPES[type] && e.ride) || /* R21 A 已騎乘不可撿新坐騎 0x4878a0 */
            (type === 'reddevil' && e.kick && e.speedLv >= e.maxSpeedLv)) continue;
        items.splice(i, 1);
        /* 數量依 ItemAttr value1 規律（飛鏢3/氧氣1/針1/藥水3/膠水3/
         * 陷阱2/彈簧3/鑽頭3/遙控3/盲目3/氮氣3）；效果參數多為推定。 */
        if (type === 'balloon') e.maxBalloons = Math.min(e.maxBalloonCap, e.maxBalloons + 1);
        if (type === 'power') e.power = Math.min(e.maxPower, e.power + 1);
        if (type === 'maxpower') e.power = e.maxPower;
        if (type === 'speed' && e.speedLv < e.maxSpeedLv) { e.speedLv++; e.speed += 1 / 0.03; }
        if (type === 'skate') { e.speedLv = e.maxSpeedLv; e.speed = e.speedLv / 0.03; }
        if (type === 'kick') e.kick = true;
        if (type === 'spring') e.spring += (cnt || 3); /* A11-097 數量依 cnt */
        if (type === 'drill') e.drill += (cnt || 3);
        if (type === 'remote') e.remote += (cnt || 3);
        if (type === 'camo') { e.camo = 15; } /* R46 偽裝不播Flash(無觸發證據) */ /* CamouflageTimer 500 tick=15s */
        if (type === 'hollowbomb') { e.hollow = 15; } /* subtype16 timer+0x15c 500tick */
        if (type === 'hollow') { e.hollow7 = 15; e.diver = 0; } /* subtype7 +0x150,互清Goggle 0x485e20 */
        if (RIDE_TYPES[type]) {
          e.ride = type; e.rideHp = 1; e.rideSpeedLv = 0;
          e.rideAnim = new AnimPlayer('Ship/' + RIDE_TYPES[type]); play('ship0');
          if (type === 'kart') { e.fuel = 680; } /* R50 燃料計680tick(0x488137) */
          /* R52 B 撿飛碟不播UseMotor:該音僅Motor升級路徑(0x488890) */
          /* R21 A 先有配件後撿坐騎自動消耗升級 (Fx 0x42de17->0x486130) */
          if ((type === 'turtle' || type === 'octopus0') && e.can > 0) { e.can--; tryUpgradeRide(e, 'can'); }
          else if (type === 'railcar' && e.motor > 0) { e.motor--; tryUpgradeRide(e, 'motor'); }
          else if (type === 'airshipBroken' && e.spanner > 0) { e.spanner--; tryUpgradeRide(e, 'spanner'); }
        }
        if (type === 'spanner') e.spanner += (cnt || 1);
        if (type === 'pin') e.pin += (cnt || 3); /* ItemAttr數量3 */
        if (type === 'reddevil') { e.kick = true; e.speedLv = Math.min(e.maxSpeedLv, e.speedLv + 3); e.speed = e.speedLv / 0.03;  } /* 效果 4,3,3,3 */
        if (type === 'goggle') { e.diver = 15; e.hollow7 = 0; } /* 效果17,互清Hollow 0x485f20 */
        if (type === 'scanner') e.scannerItem = (e.scannerItem || 0) + (cnt || 1); /* R14 category24使用分派：持有後按道具鍵啟用400tick */
        if (type === 'candy' || type === 'candy1' || type === 'candy2' ||
            type === 'icecon' || type === 'icecon1' || type === 'icecon2') {
          e.collect++; /* 效果99 僅送封包0x95（EVIDENCE7），客戶端不給幣/分 */
          effects.push({ x: e.x, y: e.y - 30, t: 0, sprite: 'Game/CoinEffImg', kind50: 'coin' }); /* R50 CoinEffect */
        }
        if (type === 'potion') e.potion += (cnt || 3);
        if (type === 'oxygen') e.oxygen += (cnt || 1);
        if (type === 'bond') e.bond += (cnt || 3);
        if (type === 'skeleton0') { e.autoIgnite = 12; setAction(e, 'Faint'); } /* A12-049 骷髏不誤用 GhostTrans */ /* 效果8 AutoIgniteTimer 400 tick */
        if (type === 'skeleton1') { e.reverse = 12; setAction(e, 'Faint'); } /* 效果9 ReversedDirTimer 400 tick */
        if (type === 'nitro') e.nitro += (cnt || 3);
        if (type === 'fuel') e.fuelItem = (e.fuelItem || 0) + (cnt || 1); /* R14 category32使用分派 */
        if (type === 'can') e.can += (cnt || 1);
        if (type === 'motor') { e.motor += (cnt || 1); } /* R46 UseMotor為使用音,撿取不播 */
        /* Lucci 面額依 ItemAttr value3：銅10/銀20/金50/袋銅100/袋銀200/袋金500 */
        if (type === 'coin') e.coins += 10;
        if (type === 'coinSilver') e.coins += 20;
        if (type === 'coinGold') e.coins += 50;
        if (type === 'pocketBronze') e.coins += 100;
        if (type === 'pocketSilver') e.coins += 200;
        if (type === 'pocketGold') e.coins += 500;
        if (type === 'pocket') e.coins += 5000; /* R21 F4 ItemAttr LucciPocket0 value3=5000（205圖無此掉落） */
        if (type === 'chicken' || type === 'itembag') { e.collect++; } /* R52 B ItemEaten統一於下方本地門檻,不重複/不給AI */
        if (type.indexOf('coin') === 0 || type.indexOf('pocket') === 0)
          effects.push({ x: e.x, y: e.y - 30, t: 0, sprite: 'Game/CoinEffImg', kind50: 'coin' }); /* R50 CoinEffect */
        if (type === 'needle') e.needle += (cnt || 1);
        if (type === 'shield') e.shield += (cnt || 1);
        if (type.indexOf('banana') === 0) e.banana += (cnt || 1); /* R15 banana1/2/3/8 */
        if (type === 'dart') e.dart += (cnt || 3);
        if (type === 'trap') e.trapItem += (cnt || 2);
        if (type === 'glove') e.glove = 1;
        /* A12-055 局內拾取記入 offset,消耗時先抵拾取不扣商店備份 */
        if (e.isPlayer && shopInvBackup) { /* R14 以實際給予量記帳，含trap->trapItem */
          var acctKey = type === 'trap' ? 'trapItem' : (type.indexOf('banana')===0 ? 'banana' : type); /* R29 */
          var acctAmt = { needle: cnt || 1, oxygen: cnt || 1, dart: cnt || 3,
            trapItem: cnt || 2, banana: cnt || 1, bond: cnt || 3,
            potion: cnt || 3, nitro: cnt || 3, spring: cnt || 3,
            drill: cnt || 3, remote: cnt || 3 }[acctKey];
          if (acctAmt) shopPickedOffset[acctKey] =
            (shopPickedOffset[acctKey] || 0) + acctAmt;
        }
        if (GAUGE71[type]) e.gauge71 = GAUGE71[type][0]; /* R71 最後拾取覆寫道具欄 */
        if (e.isPlayer) play('item'); /* R52 B ItemEaten拾取僅本地含P2(0x43f4db,+0x90>=0) */
        /* A11-099 被困拾針/氧氣自動使用自救 */
        if (e.trapped > 0 && (type === 'needle' || type === 'oxygen')) useItem(e);
        break; /* A11-097 同格一次只撿一件 */
      }
    }
  }
  /* A11-092 道具選擇單一來源：useItem 與 gauge 共用 currentUsable。
   * 優先序：被困針/氧氣 > 卡丁氮氣 > 骷髏/反轉/緩速時藥水 >
   * 坐騎馬達/罐子 > 膠水 > 香蕉 > 陷阱 > 藥水 > 飛鏢。 */
  function currentUsable(e, forceKey) {
    if (!e || !e.alive) return null;
    if (forceKey) { /* R15 AI 指定道具種類，不經玩家優先序（A15-22） */
      var poolF = (e === player2 && player) ? player : e;
      var srcF = (forceKey === 'needle' || forceKey === 'oxygen') ? poolF : e;
      if (!(srcF[forceKey] > 0)) return null;
      return { key: forceKey, sprite: '', count: srcF[forceKey], pool: srcF };
    }
    var pool = (e === player2 && player) ? player : e;
    if (e.trapped > 0) {
      if (pool.needle > 0) return { key: 'needle', sprite: 'Item/Niddle', count: pool.needle, pool: pool };
      if (pool.oxygen > 0) return { key: 'oxygen', sprite: 'Item/Oxygen', count: pool.oxygen, pool: pool };
      return null;
    }
    if (e.ride === 'kart' && e.nitro > 0)
      return { key: 'nitro', sprite: 'Item/Nitro', count: e.nitro, pool: e };
    if (e.potion > 0 && (e.autoIgnite > 0 || e.reverse > 0 || e.slow > 0))
      return { key: 'potion', sprite: 'Item/Potion', count: e.potion, pool: e };
    if (e.spanner > 0 && e.ride === 'airshipBroken')
      return { key: 'spanner', sprite: 'Item/Spanner', count: e.spanner, pool: e };
    if (e.motor > 0 && e.ride === 'railcar' && e.rideSpeedLv !== 9)
      return { key: 'motor', sprite: 'Item/Motor', count: e.motor, pool: e };
    if (e.can > 0 && (e.ride === 'turtle' || e.ride === 'octopus0'))
      return { key: 'can', sprite: 'Item/Can', count: e.can, pool: e };
    if (e.scannerItem > 0 && !(e.scanner > 0))
      return { key: 'scannerItem', sprite: 'Item/Scanner', count: e.scannerItem, pool: e };
    if (e.fuelItem > 0 && e.ride === 'kart') /* R46 燃料限卡丁狀態(0x489600查+0x12c) */
      return { key: 'fuelItem', sprite: 'Item/ItemEnergy', /* R46 Item/Fuel不存在破圖,改ItemEnergy */ count: e.fuelItem, pool: e };
    var order = [['bond', 'Item/Bond'], ['banana', 'Item/Banana00'],
      ['trapItem', 'Item/Trap'], ['pin', 'Item/Pushpin'],
      ['dart', 'Item/Dart'], ['remote', 'Item/RadioBomb']]; /* R21 A pin/remote使用類 */
    /* R14 potion無負面狀態不消耗（證實），已由上方條件保證，不入一般優先序 */
    for (var i = 0; i < order.length; i++)
      if (e[order[i][0]] > 0)
        return { key: order[i][0], sprite: order[i][1], count: e[order[i][0]], pool: e };
    return null;
  }
  function consumeShopBackup(e, key) {
    /* A11-112/A12-055 商店道具消耗記帳: 退回只退未消耗備份;
     * P2 共用 P1 商店池(currentUsable pool=player, useTool P2 亦然);
     * 局內拾取同種道具先抵消耗(shopPickedOffset),不誤扣備份。 */
    if ((e === player || e === player2) && shopInvBackup) {
      if (shopPickedOffset[key] > 0) shopPickedOffset[key]--;
      else if (shopInvBackup[key] > 0) shopInvBackup[key]--;
    }
  }
  function useItem(e, forceKey) {
    if (!e.alive || ((e.itemCd || 0) > 0 && !(e.trapped > 0))) return false; /* R15 被困自救繞過 itemCd（A15-16） */
    if (e.stuck > 0 && !(e.trapped > 0)) return false; /* R24 S6 定身不可用道具 Fx0x4865d0 */
    var u = currentUsable(e, forceKey);
    /* R71 原版鑽頭/彈簧為Gauge當前道具以道具鍵使用(0x48c830->class26/27):
     * 道具欄顯示鑽頭/彈簧時E鍵同F鍵useTool,不白扣數量。 */
    if (!forceKey && !(e.trapped > 0) &&
        ((e.gauge71 === 'drill' && e.drill > 0) ||
         (e.gauge71 === 'spring' && e.spring > 0) ||
         (!u && (e.drill > 0 || e.spring > 0))))
      return useTool(e, e.gauge71 === 'spring' && e.spring > 0 ? 'spring' : null);
    if (!u) return false;
    if (u.key === 'potion' && !(e.autoIgnite > 0 || e.reverse > 0 || e.slow > 0))
      return false; /* R52 B 藥水三timer全零不成功不消耗(0x488630) */
    var t = tileOf(e);
    /* R24 S4/S5 Remote 放不下/超額在扣數量前擋下,不遺失道具(單機一致性) */
    if (u.key === 'remote' && !(e.trapped > 0) &&
        (gridAt(t.x, t.y) !== 0 || balloonAt(t.x, t.y) ||
         world.balloonCount(e) >= e.maxBalloons)) return false;
    u.pool[u.key]--;
    consumeShopBackup(u.pool, u.key);
    if (e.trapped > 0) {
      e.trapped = 0; e.escape = 0; e.invuln = 1.5; e.releaseAnim = 16 * 0.03; /* R50 OT Release總16tick */
      e.bubbleFx = { anim: e.bubbleAnim, t: 0.36 }; e.bubbleAnim.play('ExpLive', true);
      play('release'); /* R14 釋放anim+音效共用路徑，不多播pop */
      return true;
    }
    e.itemCd = 0.3;
    if (u.key === 'scannerItem') { e.scanner = 400 * 0.03; }
    else if (u.key === 'fuelItem') { e.fuel = 680; } /* R52 B 燃料道具僅重置680(0x489600),無Refuel音;Refuel僅GasRight(0x48b031) */
    else if (u.key === 'nitro') { e.boost = 10 * 0.03; play('kartNitro'); } /* R50 +0x16e0計數0..9後-1(0x48ea4e/0x48ec02),10tick */
    else if (u.key === 'motor' || u.key === 'can' || u.key === 'spanner') {
      tryUpgradeRide(e, u.key); /* R21 A 配件升級,條件已由currentUsable保證 */ }
    else if (u.key === 'pin') {
      hazards.push({ gx: t.x, gy: t.y, kind: 'pin', owner: e, arm: 0, ownerGrace: 0 });
    } else if (u.key === 'remote') {
      /* R21 A 使用即在玩家格放遙控球 (0x48c4a0); 引爆方式推定揭露 */
      if (gridAt(t.x, t.y) === 0 && !balloonAt(t.x, t.y)) {
        var rb = { id: balloonSeq++, gx: t.x, gy: t.y, owner: e, timer: 2.8,
          placedAt: elapsed, range: e.power, anim: new AnimPlayer('Bomb/Bomb'),
          remote: true, hollow: e.hollow > 0, blind: false, slide: null, slideT: 0 };
        rb.anim.play('Remote'); balloons.push(rb);
        e.passId = rb.id; e.passIds[rb.id] = true;
        if (e.isPlayer) play('place'); /* R52 B 遙控放球同BombIgnite本地門檻(0x48bc4b) */
      } else { u.pool[u.key]++; /* 放不下不消耗 */ }
    }
    else if (u.key === 'bond') {
      hazards.push({ gx: t.x, gy: t.y, kind: 'bond', owner: e, arm: 0.8, ownerGrace: 2 });
      /* R46 膠水放置不播MineSet修理音 */
    } else if (u.key === 'banana') {
      hazards.push({ gx: t.x, gy: t.y, kind: 'banana', owner: e, arm: 0.8, ownerGrace: 2 });
    } else if (u.key === 'trapItem') {
      hazards.push({ gx: t.x, gy: t.y, kind: 'trap', owner: e, arm: 0.8, ownerGrace: 2, dir: e.dir }); /* R50 D OT TrapGround Horizontal/Vertical */
    } else if (u.key === 'potion') {
      e.autoIgnite = 0; e.reverse = 0; e.slow = 0; /* 藥水清三 timer（0x488630） */
      if (e.isPlayer) play('item'); /* R52 B 藥水成功本地播ItemEaten(0x4886c5) */
    } else if (u.key === 'dart') {
      darts.push({ x: e.x, y: e.y, dir: e.dir, owner: e, sx: t.x, sy: t.y,
        life: Math.max(COLS, ROWS) * TILE / 420 + 0.1 }); /* R52 B 飛鏢raycast至牆/箱/球為止(0x48bcc0),射程不受1.2s截斷;速度420為既有推定不變 */
    }
    return true;
  }
  function useTool(e, forceTool71) {
    if (!e.alive || e.trapped > 0 || e.stuck > 0 || e.ride || (e.toolCd || 0) > 0) return false; /* R46 騎乘中彈簧/鑽頭不可用(0x48bfb0/0x48c2c0查+0x1fc) */ /* R14 */
    var t = tileOf(e), d = DIRS[e.dir];
    if (e.drill > 0 && forceTool71 !== 'spring') {
      var bx = t.x + d[0], by = t.y + d[1];
      if (gridAt(bx, by) === 2) {
        e.drill--; consumeShopBackup(e, 'drill'); spawnBroken(bx, by); /* R46 鑽頭同兩段開放 */ e.toolCd = 0.35;
        setAction(e, 'Drill'); play('drill');
        releaseHiddenItem(bx, by); /* H01 鑽頭讀預定掉落，不再隨機幽靈道具 */
        return true;
      }
    }
    if (e.spring > 0) {
      /* R48 彈簧原版(0x48bfb0):越過1~3格連續阻擋(牆/箱/水球)落第2~4格暢通格;相鄰暢通不能跳,阻擋>=4失敗,不消耗 */
      /* R49 D2/方向旗標(0x48c097起點D2、0x48c0c4出格旗標、0x48c130逐格D2整體失敗、
       * 0x48c185落點進格旗標為0視同阻擋格續跳) */
      var dir49 = e.dir === 'left' ? 0 : e.dir === 'up' ? 1 : e.dir === 'right' ? 2 : 3;
      var exit49 = passFlagsAt(t.x, t.y);
      var blocked48 = 0, land48 = null;
      if (!d2At(t.x, t.y) && !(exit49 && !exit49[dir49]))
      for (var dist48 = 1; dist48 <= 4; dist48++) {
        var nx48 = t.x + d[0] * dist48, ny48 = t.y + d[1] * dist48;
        if (nx48 < 0 || ny48 < 0 || nx48 >= COLS || ny48 >= ROWS) break;
        if (d2At(nx48, ny48)) { blocked48 = 99; break; }
        if (gridAt(nx48, ny48) !== 0 || balloonAt(nx48, ny48)) { blocked48++; continue; }
        var entry49 = passFlagsAt(nx48, ny48);
        if (entry49 && !entry49[(dir49 + 2) % 4]) { blocked48++; continue; }
        land48 = { x: nx48, y: ny48 }; break;
      }
      if (land48 && blocked48 >= 1 && blocked48 <= 3) {
        e.spring--; consumeShopBackup(e, 'spring');
        e.x = land48.x * TILE + 20; e.y = land48.y * TILE + 20;
        e.passIds = {}; e.passId = 0; e.toolCd = 0.35; setAction(e, 'Jump');
        play(blocked48 === 3 ? 'spring' : 'springShort');
        return true;
      }
      e.toolCd = 0.35;
    }
    return false;
  }
  function detonateRemote(e) {
    if (!e.alive || e.trapped > 0) return false; /* R14 被困不可引爆（明定） */
    var mine = balloons.filter(function (b) { return b.owner === e && b.remote && !(b.airT > 0); });
    if (!mine.length) return false;
    mine.forEach(function (b) { b.timer = Math.min(b.timer, 0.01); });
    return true; /* 引爆無證據音效（RallyPoint 非此事件） */
  }
  function throwBalloon(e) {
    /* A12-052/053 Throw 公式證實(EVIDENCE12 §3, Fx 0x483730):
     * time=300 起,沿方向逐格 +75(座標 wrap),步數<6 遇阻跳3格 +360,
     * 之後再跳3格 +360,落點搜尋逐格 +120 找可落格(wrap 繞回判定),
     * 找到 +200。time 為封包 0x8d 時間參數(與 Kick 600 同欄位,單位
     * ms 強推定);本地空中動畫 phase 門檻 3/14/11/11 tick 驅動,
     * airDur=(3+14+11+11)*0.03 屬單機詮釋,不直接以 time 計時。
     * 能力欄位 m_fAbThrowBomb(手套為能力不消耗,A12-054)且非被困。 */
    if (!e.glove || !e.alive || e.trapped > 0 || e.stuck > 0 || e.ride || (e.throwCd || 0) > 0) return false; /* R14; R75 騎乘不可投擲 Fx 0x487e20 查+0x1fc */
    var t = tileOf(e), b = balloonAt(t.x, t.y);
    if (!b || b.owner !== e) return false;
    var d = DIRS[e.dir];
    function wrapX(x) { return ((x % COLS) + COLS) % COLS; }
    function wrapY(y) { return ((y % ROWS) + ROWS) % ROWS; }
    function cellFree(x, y) {
      /* R46 丟球落點只查硬阻擋C判定(0x483800),不排除危害/道具/人物 */
      return gridAt(x, y) === 0 && !balloonAt(x, y);
    }
    var time = 300, cx = t.x, cy = t.y, steps = 0, blocked = false;
    while (steps < 6) {
      cx = wrapX(cx + d[0]); cy = wrapY(cy + d[1]); steps++; time += 75;
      if (!cellFree(cx, cy)) { blocked = true; break; }
    }
    if (blocked && steps < 6) { /* 遇阻跳3格 +360 */
      cx = wrapX(cx + d[0] * 3); cy = wrapY(cy + d[1] * 3); time += 360;
    }
    /* 之後再跳3格 +360(不論有無阻擋) */
    cx = wrapX(cx + d[0] * 3); cy = wrapY(cy + d[1] * 3); time += 360;
    /* 落點搜尋: 逐格 +120,繞回起點判定 */
    var startX = cx, startY = cy, found = null, guard = 0;
    while (guard++ < COLS * ROWS + 2) {
      if (cellFree(cx, cy) && !(cx === t.x && cy === t.y)) {
        found = { x: cx, y: cy }; break;
      }
      cx = wrapX(cx + d[0]); cy = wrapY(cy + d[1]); time += 120;
      if (cx === startX && cy === startY) break;
    }
    if (!found) return false;
    time += 200;
    b.throwMs = time; /* 封包時間參數(單機保存供驗證) */
    b.airFrom = { x: b.gx * TILE + 20, y: b.gy * TILE + 20 };
    b.gx = found.x; b.gy = found.y;
    b.airTo = { x: found.x * TILE + 20, y: found.y * TILE + 20 };
    b.airDur = Math.max(0.39, time / 1000); /* R46 空中時間隨軌跡time參數,非固定1.17s */ b.airT = b.airDur;
    entities.forEach(function (o) { sweepPassIds(o); });
    b.slide = null; setAction(e, 'Throw'); e.throwCd = 0.3; /* R14 滑動中丟球落地不續滑 */
    return true;
  }
  function placeOrThrow75(e) {
    /* R75 原版 action4 語意(Fx 0x402570 空白->action4; 0x4426e0):
       先放球; 放不了(球數>=上限 0x442768 / 腳下格被擋或已有球
       0x413160,0x44279a)自動改投擲 0x4427ef->0x483730。
       投擲需 Punch(手套)能力 m_fAbThrowBomb+0xf0、未騎乘、腳下有球;
       無手套站球上按空白原版也不丟。Q丟球為單機追加保留揭露。 */
    if (!e.alive || e.trapped > 0 || e.stuck > 0) return false;
    var t = tileOf(e);
    var canPlace = gridAt(t.x, t.y) === 0 && !balloonAt(t.x, t.y) &&
      world.balloonCount(e) < e.maxBalloons;
    if (canPlace) return placeBalloon(e);
    return throwBalloon(e);
  }
  var dirOrder = [];
  function lastDir(primary, secondary) { /* A10-106 最後按下方向優先 */
    var map = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    for (var i = dirOrder.length - 1; i >= 0; i--) {
      var code = dirOrder[i];
      if (keys[code] && (primary.indexOf(code) >= 0 ||
          secondary.indexOf(code) >= 0)) return map[code];
    }
    return null;
  }
  /* R40 原地壓縮:與 filter 相同順序/保留條件,不逐幀配置新陣列 */
  function compact40(arr, fn) {
    var w = 0;
    for (var r = 0; r < arr.length; r++) if (fn(arr[r])) arr[w++] = arr[r];
    arr.length = w; return arr;
  }
  function ageFx(dt, withDarts) { /* R37:水柱逐格壽命19tick/中心8+威力(OT證據),老化與state解耦 */
    if (!(dt > 0)) return;
    compact40(splashes, function (s) {
      s.timer -= dt; s.age += dt; return s.timer > 0;
    });
    if (effects.length > 120) effects = effects.slice(-120);
    if (footprints.length > 200) footprints = footprints.slice(-200);
    compact40(effects, function (fx) {
      fx.t += dt;
      if (fx.anim) { fx.anim.update(dt); return fx.t < (isFinite(fx.dur) && fx.dur > 0 ? fx.dur : 0.6); }
      if (fx.kind50 === 'nice') fx.y -= dt / 0.03; /* R50 SmallNice y-1/tick,壽命67tick(0x47e220) */
      return fx.t < (fx.frames ? fx.frames.length * 0.03 : fx.kind50 === 'coin' ? 25 * 0.03 : fx.kind50 === 'nice' ? 67 * 0.03 : 0.8); /* R50 CoinEffect計數>24隱藏(0x47bec0) */
    });
    compact40(footprints, function (fp) { fp.t += dt; return fp.t < (fp.kind === 'sand' ? 24 : 9) * 0.03; }); /* R50 OT總delay:KartSand24tick/Footprint9tick */
    for (var pi46 = pendingOpen46.length - 1; pi46 >= 0; pi46--) {
      pendingOpen46[pi46].t -= dt;
      if (pendingOpen46[pi46].t <= 0) {
        if (grid[pendingOpen46[pi46].gy]) grid[pendingOpen46[pi46].gy][pendingOpen46[pi46].gx] = 0;
        pendingOpen46.splice(pi46, 1);
      }
    }
    /* R42 泡泡破裂殘影根因:killEntity設bubbleFx後alive=false,舊老化只在
       alive分支,死亡者ExpKill泡泡永不消失卡在原地。改ageFx全員老化
       (含死亡/結算/例外),0.36s播完移除。 */
    entities.forEach(function (e) {
      if (e.bubbleFx) { e.bubbleFx.t -= dt; e.bubbleAnim.update(dt);
        if (e.bubbleFx.t <= 0) e.bubbleFx = null; }
    });
    if (withDarts) compact40(darts, function (d) { d.life -= dt; return d.life > 0; });
  }
  function update(dt) {
    if (state !== 'playing' || screen !== 'main') return; /* H03 背景不續跑 */
    elapsed += dt; timeLeft -= dt;
    if (timeLeft < 10 && timeLeft > 1) { /* R52 B TimerGo id20:剩餘(1000,10000)ms反覆嘗試(Fx 0x4475fb),以逐秒+去重參數1近似 */
      var tg52 = Math.ceil(timeLeft);
      if (timerGoAt !== tg52) { timerGoAt = tg52; play('timerGo'); } }
    /* 倒數警告無證據音效（FuelWarning 為燃料事件，A10-095） */
    if (timeLeft <= 30 && timeLeft > 0 && !hurryPlayed) {
      hurryPlayed = true; play('hurry');
      hurryGlyphUntil = elapsed + 2.2;
      $('glyph-hurry').classList.remove('hidden');
    }
    if (startGlyphUntil && elapsed > startGlyphUntil) { startGlyphUntil = 0; $('glyph-start').classList.add('hidden'); }
    if (hurryGlyphUntil && elapsed > hurryGlyphUntil) { hurryGlyphUntil = 0; $('glyph-hurry').classList.add('hidden'); }
    /* hdr[8] 蝙蝠事件（EVIDENCE7 F7-30）：檔案值以毫秒計觸發屬推定 */
    /* R48 蝙蝠群:header[7]秒週期生成(0x4134a8,header[7]x1000寫map+0x44),Cemetery/Tomb;僅視覺+音效,無抓人證據不實作傷害 */
    if (mapData && mapData.header && mapData.header[7] > 0 &&
        elapsed >= (batNext48 || mapData.header[7])) {
      batNext48 = elapsed + mapData.header[7];
      /* R49 蝙蝠群原版公式(0x47cd20初始化/0x47e290 update):數量rand%25+6,
       * 起始表0x575060前count組+rand%60,y再+rand%500-50,vy=rand%5-2 */
      var BAT_START49 = [[806,56],[811,26],[829,42],[823,75],[832,14],[870,52],
        [818,55],[845,62],[835,88],[809,105],[987,74],[857,79],[840,133],[874,104],
        [893,143],[1091,62],[892,11],[852,115],[853,5],[866,166],[922,53],[895,90],
        [1105,92],[921,169],[822,142],[855,44],[1347,60],[1321,84],[1034,117],[1030,30]];
      batCount48 = 6 + Math.floor(Math.random() * 25);
      batVy49 = Math.floor(Math.random() * 5) - 2; batDelta49 = 0;
      batTick49 = 0; batAcc49 = 0;
      var batYOff49 = Math.floor(Math.random() * 500) - 50;
      bats49 = [];
      for (var bi49 = 0; bi49 < batCount48; bi49++)
        bats49.push({ x: BAT_START49[bi49][0] + Math.floor(Math.random() * 60),
          y: BAT_START49[bi49][1] + Math.floor(Math.random() * 60) + batYOff49 });
      play('bat');
    }
    if (bats49 && bats49.length) { /* R49 每30ms tick:20tick換delta,5tick vy夾-5..5,逐隻隨機漫步,x<-40移除 */
      batAcc49 += dt;
      while (batAcc49 >= 0.03) {
        batAcc49 -= 0.03; batTick49++;
        if (batTick49 % 20 === 0) batDelta49 = Math.floor(Math.random() * 3) - 1;
        if (batTick49 % 5 === 0)
          batVy49 = Math.max(-5, Math.min(5, batVy49 + batDelta49));
        bats49 = bats49.filter(function (bt49) {
          bt49.x += -17 + Math.floor(Math.random() * 7);
          bt49.y += batVy49 - 6 + Math.floor(Math.random() * 13);
          return bt49.x >= -40;
        });
      }
    }
    if (timeLeft <= 0) { play('timerExpired'); /* R52 B 逾時播TimerExpired_0 id18(Fx 0x4475dc,總時180000ms) */
      var aliveT = entities.filter(function (e) { return e.alive; });
      var teamsT42 = {}; aliveT.forEach(function (e) { teamsT42[e.team] = 1; });
      var teamListT42 = Object.keys(teamsT42);
      /* R42 逾時:只剩一隊該隊勝;多隊存活平手(A11-102推定);無存活平手 */
      if (teamListT42.length === 1) { lastWinTeam42 = aliveT[0].team;
        endRound(lastWinTeam42 === teamSel, '', false); }
      else { lastWinTeam42 = null; endRound(false, '', true); }
      return;
    }
    var dir = touchDir;
    if (!dir) dir = lastDir(['KeyW','KeyS','KeyA','KeyD'],
      mode === '1p' ? ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'] : []);
    if (player.alive && elapsed >= startLockUntil) { /* A11-110 開局鎖定 */
      moveEntity(player, dir, dt);
      /* H01：動作鍵消費後一律清除（觸控點按佇列語意），不殘留自動連放 */
      if (keys.Space) { keys.Space = false; placeOrThrow75(player); } /* R75 空白放/丟同鍵原版 */
      if (keys.KeyE) { keys.KeyE = false; if (player.cooldown <= 0) useItem(player); }
      if (keys.KeyQ) { keys.KeyQ = false; throwBalloon(player); }
      if (keys.KeyR) { keys.KeyR = false; detonateRemote(player); }
      if (keys.KeyF) { keys.KeyF = false; if (player.cooldown <= 0) useTool(player); }
    } else if (player.ghost > 0 && dir) {
      /* 死亡後幽靈觀戰移動（Ghost 動畫證據；不影響比賽，行為推定） */
      var gd = DIRS[dir]; player.dir = dir; player.moving = true;
      ghostMove(player, gd, dt); /* R45 幽靈觀戰查碰撞不穿牆 */
    } else { player.moving = false;
      keys.Space = keys.KeyE = keys.KeyQ = keys.KeyR = keys.KeyF = false; }
    if (player2 && !player2.alive && player2.ghost > 0) {
      var gd2 = keys.ArrowUp ? 'up' : keys.ArrowDown ? 'down' :
        keys.ArrowLeft ? 'left' : keys.ArrowRight ? 'right' : null;
      player2.moving = !!gd2;
      if (gd2) { player2.dir = gd2; ghostMove(player2, DIRS[gd2], dt); } /* R45 */
    }
    if (player2 && player2.alive && elapsed >= startLockUntil) {
      var dir2 = lastDir(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'], []);
      moveEntity(player2, dir2, dt);
      if (keys.Enter || keys.NumpadEnter) {
        keys.Enter = keys.NumpadEnter = false; placeOrThrow75(player2); } /* R75 P2放球鍵同fallback(鍵位改編揭露) */
      if (keys.ShiftRight) { keys.ShiftRight = false;
        if (player2.cooldown <= 0) useItem(player2); }
      /* P2 丟球/引爆/彈簧鑽頭鍵（鍵位非原版證據，報告揭露） */
      if (keys.Numpad1 || keys.Comma) { keys.Numpad1 = keys.Comma = false;
        throwBalloon(player2); }
      if (keys.Numpad2 || keys.Period) { keys.Numpad2 = keys.Period = false; detonateRemote(player2); }
      if (keys.Numpad3 || keys.Slash) { keys.Numpad3 = keys.Slash = false;
        useTool(player2); }
    } else if (player2) { /* R24 F3 鎖定期/死亡清 P2 動作鍵,比照 P1 */
      keys.Enter = keys.NumpadEnter = keys.ShiftRight = keys.Numpad1 =
        keys.Numpad2 = keys.Numpad3 = keys.Comma = keys.Period = keys.Slash = false; }
    world._dangerInfo = EnemyAI.dangerInfo ? EnemyAI.dangerInfo(world) : null;
    world._danger = world._dangerInfo ? world._dangerInfo.all : null;
    /* R15 觀戰：玩家全滅且敵>1 時 AI 改互為敵隊打完（使用者要求；
       同隊救援改戳泡，避免無限救援拖到逾時 A15-18，單機規則揭露） */
    if (!spectateMode) {
      var aliveP15 = entities.filter(function (e) { return e.team === teamSel && e.alive; });
      var aliveH35 = entities.filter(function (e) { return e.isPlayer && e.alive; });
      var aliveE15 = entities.filter(function (e) { return !e.isPlayer && e.alive; });
      /* R35 卡死保底:人類全滅即觀戰加速+計時上限45遊戲秒(牆鐘約15s),
       * 保證到結算不僵持;玩家隊全滅才拆隊互獵,隊友存活保留隊別判定。
       * 顏色用colorTeam不隨拆隊變(見teamColorIdx)。單機保底揭露。 */
      if (!aliveH35.length && aliveE15.length > 1 && entities.length > 1) {
        /* R42 修根因:舊版玩家隊全滅時把存活AI拆成100+座位互敵,
           導致敵隊明明只剩一隊(應立即敗北結算)卻同隊互打到剩一人。
           改:絕不改寫team;只剩一隊由下方勝負判定立即結算;
           多個敵隊存活才觀戰加速等其分勝負。 */
        spectateMode = true;
        if (timeLeft > 45) timeLeft = 45;
      }
    }
    entities.forEach(function (e) {
      if (e.isPlayer || !e.alive) return;
      /* AI 啟動延遲 >2300ms per-bot（orchestrator 0x4a1450 證實） */
      if (elapsed <= (e.aiReadyAt || 2.3)) return;
      var decision = EnemyAI.decide(e, world, dt);
      if (decision.useItem && decision.useItemKind) {
        if (decision.itemDir) e.dir = decision.itemDir;
        useItem(e, decision.useItemKind);
      }
      if (decision.useTool) {
        if (decision.dir) e.dir = decision.dir;
        useTool(e);
      }
      if (decision.throwDir) { e.dir = decision.throwDir; throwBalloon(e); }
      if (decision.place) placeBalloon(e);
      /* AI 引爆遙控：敵（異隊、未偽裝、未被困）在水柱內且自己/同隊不在
         水柱內時確定性引爆（A15-19/22/25，觸發方式單機自設） */
      if (e.trapped <= 0) {
        var myRemote = balloons.filter(function (b) {
          return b.owner === e && b.remote && !(b.airT > 0); });
        if (myRemote.length) {
          var splashKeys = {};
          myRemote.forEach(function (b) {
            balloonTiles(b).forEach(function (t) {
              splashKeys[t.x + ',' + t.y] = true; });
          });
          var friendlyIn = entities.some(function (o) {
            if (!o.alive || (o !== e && o.team !== e.team)) return false;
            var ot = tileOf(o);
            return !!splashKeys[ot.x + ',' + ot.y];
          });
          var enemyIn = entities.some(function (o) {
            if (!o.alive || o === e || o.team === e.team ||
                o.trapped > 0 || o.camo > 0) return false;
            var ot = tileOf(o);
            return !!splashKeys[ot.x + ',' + ot.y];
          });
          /* R18 遙控球防卡死（自設）：水柱含箱子或放置逾2.8s且
             自己/同隊不在水柱內即引爆，避免水球額度被占滿站定 */
          var boxIn = myRemote.some(function (b) { /* R52 火焰不入箱格,改查hitBoxes */
            return splashHitBoxes52(b.gx, b.gy, b.range, b.hollow).length > 0; });
          var aged = myRemote.some(function (b) {
            return elapsed - (b.placedAt || 0) > 2.8; });
          if (!friendlyIn && (enemyIn || boxIn || aged)) detonateRemote(e);
        }
      }
      moveEntity(e, decision.dir, dt);
    });
    darts = darts.filter(function (d) {
      var v = DIRS[d.dir];
      d.x += v[0] * 420 * dt; d.y += v[1] * 420 * dt; d.life -= dt;
      var gx = Math.floor(d.x / TILE), gy = Math.floor(d.y / TILE);
      if (d.life <= 0 || gridAt(gx, gy) !== 0) return false;
      /* R48 飛鏢目標為靜止水球(0x48bcc0 raycast查水球0x43e3b0,牆箱B陣列擋);命中消球不爆炸為伺服器端推定(opcode0x8e請求,客戶端無爆炸路徑);不射人 */
      var hitB = (gx === d.sx && gy === d.sy) ? null : balloonAt(gx, gy); /* R52 B raycast自相鄰格起,不命中自身格水球(0x48bdc0) */
      if (hitB && !hitB.slide && !(hitB.airT > 0)) {
        balloons = balloons.filter(function (x) { return x !== hitB; });
        return false;
      }
      return true;
    });
    /* H01 掃描器透視已移至 draw()，update 繪製會被 clearRect 清掉 */
    hazards.forEach(function (h) { h.arm = Math.max(0, (h.arm || 0) - dt);
      h.ownerGrace = Math.max(0, (h.ownerGrace || 0) - dt);
      if (h.owner && h.owner.alive) { var ht = tileOf(h.owner);
        if (ht.x === h.gx && ht.y === h.gy) h.ownerGrace = Math.max(h.ownerGrace, 0.5); }
    }); /* R14 owner站著不觸發自己陷阱，離開後才倒數 */
    entities.forEach(function (e) {
      if (!e.alive || e.trapped > 0) return;
      e.slip = Math.max(0, (e.slip || 0) - dt);
      e.stuck = Math.max(0, (e.stuck || 0) - dt);
      var t = tileOf(e);
      hazards = hazards.filter(function (h) {
        if (h.kind !== 'pin' && h.arm <= 0 && h.gx === t.x && h.gy === t.y && /* R21 A 踩Pin無效 0x42bafe */
            !(h.owner === e && h.ownerGrace > 0)) {
          if (h.kind === 'banana') {
            e.slip = 8 * 0.03; /* R46 Slide總delay8tick */
            setAction(e, e.ride ? 'Slide Ride' : 'Slide');
            if (e.isPlayer) play('banana'); /* R52 B Banana id31僅本地(+0x90>=0,0x42bad6) */
          } else if (h.kind === 'bond') {
            e.slow = 400 * 0.03; /* R46 膠水400tick慢速(0x485f60寫+0x168=400),可移動放球,藥水可解;無證據音效不播MineSet */
          } else { trapEntity(e, h.owner);
            effects.push({ x: h.gx * TILE + 20, y: (h.gy + 1) * TILE, t: 0,
              sprite: 'Item/TrapGround', frames: [8,9,10,11,9,10,11,9,10,11,9,10,11] /* R46 OT Blowup13幀 */ }); } /* OT Blowup */
          return false;
        }
        return true;
      });
    });
    /* R50 輸送帶:TileConv values[3]=2速度,[4]=來向mask,[5]=出口方向
     * (地面init0x49d540/方向查詢0x49d470);傳播出口格亦推動(0x414110);
     * 速度2px/tick=66.7px/s換算推定(舊版自設55且不含傳播格)。
     * 定身(stuck)不推;被困不推沿用。 */
    entities.forEach(function (e) {
      if (!e.alive || e.trapped > 0 || e.stuck > 0 || !mapData) return;
      var t = tileOf(e);
      var dirName = convDirAt50(t.x, t.y);
      if (dirName) {
        var d = DIRS[dirName];
        if (!e.moving) e.dir = dirName; /* 朝向依輸送方向0x48aa66推定 */
        var cdist = 2 / 0.03 * dt, /* R50 TileConv TileInfo v3=2px/tick(0x49d540 +0x48) */ csteps = Math.max(1, Math.ceil(cdist / 2)); /* R45 輸送帶子步進防隧穿 */
        for (var ci = 0; ci < csteps; ci++) {
          var nx = e.x + d[0] * cdist / csteps, ny = e.y + d[1] * cdist / csteps;
          if (blockedAt(e, nx, ny)) break;
          e.x = nx; e.y = ny;
        }
      }
    });
    /* R50 可推箱滑動動畫(格位已於推動時更新B/E登記0x43f0ef) */
    movableBoxes50.forEach(function (mb) {
      if (!mb.slide50) { mb.px = mb.gx * TILE; mb.py = mb.gy * TILE; return; }
      mb.slideT50 += dt;
      var k50 = Math.min(1, mb.slideT50 / 0.24); /* 滑動時長單機推定 */
      mb.px = mb.fromX50 + (mb.gx * TILE - mb.fromX50) * k50;
      mb.py = mb.fromY50 + (mb.gy * TILE - mb.fromY50) * k50;
      if (k50 >= 1) mb.slide50 = null;
    });
    /* R50 Village00傳送(配對證實0x415fb0,觸發格推定)+Lap檢查點
     * (0x48e166:卡丁狀態查Lap物件序號,依序0..4遞增,回Start圈數+1
     * 0x48e202)+GasRight加油(v7=100啟用0x414bb5,加油量推定)。 */
    entities.forEach(function (e) {
      if (!e.alive || !mapData) return;
      e.teleportCd50 = Math.max(0, (e.teleportCd50 || 0) - dt);
      var t = tileOf(e);
      var tp50 = teleportAt50(t.x, t.y);
      if (tp50 && e.trapped <= 0 && e.teleportCd50 <= 0 &&
          Math.abs(e.x - (t.x * TILE + 20)) < 10 &&
          Math.abs(e.y - (t.y * TILE + 20)) < 10 &&
          gridAt(tp50.x, tp50.y) === 0 && !balloonAt(tp50.x, tp50.y) &&
          !entities.some(function (o) { var ot = tileOf(o); /* R52 目的地有人不重疊傳送(單機一致性) */
            return o !== e && o.alive && ot.x === tp50.x && ot.y === tp50.y; })) {
        e.x = tp50.x * TILE + 20; e.y = tp50.y * TILE + 20;
        e.teleportCd50 = 1.5; e.passIds = {}; e.passId = 0;
        t = tp50;
      }
      var cell50 = mapData.grid[t.y] && mapData.grid[t.y][t.x];
      var floor50 = cell50 && cell50.floor;
      if (e.ride === 'kart' && floor50 &&
          mapData.header && mapData.header[10] === 1) { /* R56 Kart圖型別1(0x412230);非Kart圖不計Lap */
        var seq50 = /^Tile12_Ground\/Start/.test(floor50) ? 0 :
          (floor50.match(/LapTile0([1-4])_/) || [])[1];
        if (seq50 !== undefined && seq50 !== null) {
          seq50 = Number(seq50);
          /* R56 原版序(0x48e5b7/0x48e175):只接受seq=現序+1;Start=0,Lap01-04=1-4。
           * 踩Lap04圈數+1(0x48e202/0x48e706),序重設0(未滿3圈)或-1(已滿3圈);
           * 滿3圈後再踩Start=完賽,原版送opcode154(0x43cce0)由伺服器以
           * opcode163結算;單機等價=完賽者隊伍獲勝立即結算(伺服器名次規則未解)。
           * 地圖參數maxSeq=4/總圈數=3:15張Kart bin header[11]=4,[12]=3
           * (0x412220讀map+0x14150陣列;現行hd只帶到[10],故常數並註明來源)。 */
          if (seq50 === e.lapSeq50 + 1) {
            if (seq50 === 0 && e.lapCount50 === 3) {
              e.lapSeq50 = 0; e.lapCount50++; /* 0x48e674-0x48e688完賽圈數再+1 */
              if (state !== 'over') { lastWinTeam42 = e.team;
                endRound(e.team === teamSel, '', false); }
            } else {
              e.lapSeq50 = seq50;
              if (seq50 === 4) { e.lapCount50++;
                e.lapSeq50 = e.lapCount50 === 3 ? -1 : 0; }
            }
          }
        }
        if (cell50.object && /^Tile12_Passable\/GasRight/.test(cell50.object) &&
            e.fuel < 680) { /* R52 B 移除舊單位cap3/dt*1.5,加油量由下方+7/tick上限680(0x48aeb8)唯一決定 */
          if (e.isPlayer && !e._gasSnd50) play('refuel'); /* R52 B Refuel僅本地(0x48b00f起+0x90>=0) */
          e._gasSnd50 = 1;
        } else e._gasSnd50 = 0;
      }
    });
    balloons.slice().forEach(function (b) {
      /* 遙控球不倒數；被連鎖/引爆設 timer<=0.08 後正常倒數（修卡死） */
      if (!b.remote || b.timer <= 0.08) b.timer -= dt;
      b.anim.update(dt);
      if (b.airT > 0) b.airT = Math.max(0, b.airT - dt); /* Throw 空中 */
      if (b.slide) {
        /* Kick 滑動 step（EVIDENCE11_MECH 2.3）：dist>152 step=(dist-1)/8+1、
         * dist>20 step=20、否則 step=dist（px/update tick，tick=30ms） */
        b.slideT -= dt;
        if (b.slideT <= 0) {
          var d = DIRS[b.slide], nx = b.gx + d[0], ny = b.gy + d[1];
          /* R21 A Pin停滑動球 (Fx 0x483b20 kind4): 跨入Pin格消耗Pin並停 */
          var pinH = hazards.filter(function (h) { return h.kind === 'pin' && h.gx === nx && h.gy === ny; })[0];
          if (pinH && gridAt(nx, ny) === 0 && passStepOk49(b.gx, b.gy, nx, ny) && !balloonAt(nx, ny) &&
              !entities.some(function (e) { var t = tileOf(e); return e.alive && t.x === nx && t.y === ny; })) { /* R45 Pin停球不入人物格 */
            hazards = hazards.filter(function (h) { return h !== pinH; });
            b.gx = nx; b.gy = ny; b.slide = null; /* R46 Pin停球無證據音效不播MineSet */
          } else
          if (gridAt(nx, ny) === 0 && passStepOk49(b.gx, b.gy, nx, ny) && !balloonAt(nx, ny) &&
              !entities.some(function (e) { var t = tileOf(e); return e.alive && t.x === nx && t.y === ny; })) {
            /* R46 滑動步長以剩餘距離計(0x483d06):掃最遠可達格 */
            var rem46 = 1, sx46 = nx, sy46 = ny;
            while (gridAt(sx46 + d[0], sy46 + d[1]) === 0 &&
                   passStepOk49(sx46, sy46, sx46 + d[0], sy46 + d[1]) &&
                   !balloonAt(sx46 + d[0], sy46 + d[1])) { sx46 += d[0]; sy46 += d[1]; rem46++; }
            var distPx = rem46 * 40;
            var stepPx = distPx > 152 ? Math.floor((distPx - 1) / 8) + 1
              : distPx > 20 ? 20 : distPx;
            b.gx = nx; b.gy = ny;
            b.slideT = Math.ceil(distPx / stepPx) * 0.03;
          } else b.slide = null;
        }
      }
      if (b.timer <= 0) explode(b);
    });
    ageFx(dt); /* R37 特效老化抽出,結算/例外亦老化不殘留 */
    entities.forEach(function (e) {
      if (!e.alive) {
        if (e.dying > 0) {
          e.dying -= dt; e.anim.update(dt); e.bubbleAnim.update(dt);
          if (e.dying <= 0 && e.isPlayer) {
            e.ghost = 1; e.ghostT = 0; e.ghostAnim.play('Ghost In', true); e.anim.play('Ghost Appear', true); play('ghostTrans');
          }
        } else if (e.ghost > 0) {
          /* Game/Ghost OT：Ghost In -> Trans -> Walk/Stop/Run（Big） */
          var gdir = e.dir[0].toUpperCase() + e.dir.slice(1);
          e.ghostT = (e.ghostT || 0) + dt;
          if (e.ghostT < 2.34) e.ghostAnim.play('Ghost In'); /* R46 OT Ghost In 78tick=2.34s */
          else if (e.ghostT < 2.34 + (gdir === 'Down' ? 28 : 60) * 0.03) /* R50 Trans Down總28tick(後16幀delay1),餘60tick */ e.ghostAnim.play('Trans ' + gdir);
          else e.ghostAnim.play((e.moving ? 'Walk ' : 'Stop ') + gdir); /* R50 OT Ghost Walk05-08(sprite Ghost),Run13-16為Big非一般移動 */
          e.ghostAnim.update(dt);
          e.anim.play((e.moving ? 'Ghost Walk ' : 'Ghost Stop ') + gdir);
          e.anim.update(dt);
        }
        return;
      }
      e.cooldown = Math.max(0, e.cooldown - dt);
      e.itemCd = Math.max(0, (e.itemCd || 0) - dt);
      e.toolCd = Math.max(0, (e.toolCd || 0) - dt);
      e.throwCd = Math.max(0, (e.throwCd || 0) - dt);
      e.invuln = Math.max(0, e.invuln - dt);
      if (e.trapped <= 0) { /* A10-099 被困期間效果計時暫停（明定） */
        e.camo = Math.max(0, e.camo - dt);
        e.hollow = Math.max(0, e.hollow - dt);
        e.hollow7 = Math.max(0, (e.hollow7||0) - dt);
        e.diver = Math.max(0, e.diver - dt);
        e.scanner = Math.max(0, (e.scanner || 0) - dt);
      }
      e.reverse = Math.max(0, e.reverse - dt);
      e.autoIgnite = Math.max(0, e.autoIgnite - dt);
      sweepPassIds(e);
      if (e.ride === 'kart') { /* R50 燃料:移動狀態-1/tick(0x48af72),<240警告一次(0x48af8d),夾0不下車;GasRight格(v7=100)+7/tick上限680(0x48aeb8) */
        var gt50 = tileOf(e), gcell50 = mapData && mapData.grid[gt50.y] && mapData.grid[gt50.y][gt50.x];
        if (gcell50 && /GasRight/.test(gcell50.object || '')) e.fuel = Math.min(680, e.fuel + 7 * dt / 0.03);
        else if (e.moving) { var pf50 = e.fuel; e.fuel = Math.max(0, e.fuel - dt / 0.03);
          if (e.isPlayer && pf50 >= 240 && e.fuel < 240) play('fuel'); /* R52 B FuelWarning僅本地(0x48af95) */
          else if (e.isPlayer && pf50 > 0 && e.fuel <= 0) play('fuel'); } /* R52 B 燃料歸零第二播放點(0x48b003) */
      }
      if (e.autoIgnite > 0 && e.trapped <= 0 && e.cooldown <= 0) placeBalloon(e);
      e.slow = Math.max(0, e.slow - dt);
      e.boost = Math.max(0, e.boost - dt);
      e.actionAnim = Math.max(0, e.actionAnim - dt);
      e.startAnim = Math.max(0, e.startAnim - dt);
      e.releaseAnim = Math.max(0, e.releaseAnim - dt);
      if (e.moving && Math.random() < dt * 5) {
        if (e.ride === 'kart')
          footprints.push({ x: e.x, y: e.y + 16, t: 0, dir: e.dir, kind: 'sand' });
        else if (!e.ride) {
          e.stepAlt = !e.stepAlt; /* R14 左右腳交替 */
          footprints.push({ x: e.x, y: e.y + 18, t: 0, dir: e.dir,
            kind: 'water', alt: e.stepAlt });
        }
      }
      /* 被困時也可拾取氧氣瓶/針自救（舊版被困不可拾取） */
      pickup(e);
      if (e.trapped <= 0 && e.invuln <= 0) {
        for (var i = 0; i < splashes.length; i++) {
          /* R46 水柱傷害窗口age tick[2,幀數-2](0x441543),首2末1tick不傷 */
          var ageTick46 = splashes[i].age / 0.03;
          if (ageTick46 < 2) continue;
          /* R52 C路 傷害窗[2,幀數-2](R37):方向格19幀->17,中心格
           * 8+威力幀->6+威力;舊版全格17,威力1中心格多傷10tick。 */
          var hit = splashes[i].tiles.some(function (s) {
            if (ageTick46 > (s.dist === 0 ? 6 + (splashes[i].range || 1) : 17))
              return false;
            return e.x + 13 > s.x * TILE && e.x - 13 < (s.x + 1) * TILE &&
              e.y + 13 > s.y * TILE && e.y - 13 < (s.y + 1) * TILE; });
          if (hit) { trapEntity(e, splashes[i].owner); break; }
        }
      }
      if (e.trapped > 0) {
        e.trapped -= dt;
        e.trappedTick = (e.trappedTick || 0) + dt / 0.03;
        e.bubbleAnim.update(dt);
        /* AI 無隨機掙脫累積（EVIDENCE11_MECH 2.2）；玩家連打為單機機制 */
        if (e.isPlayer && e.escape >= 12) {
          e.trapped = 0; e.escape = 0; e.invuln = 1.5; e.releaseAnim = 16 * 0.03; /* R50 OT Release總16tick */
          e.bubbleAnim.play('ExpLive', true);
          play('pop'); play('release');
        } else if (e.trapped <= 0) killEntity(e, e.trappedBy);
      }
      if (e.ride && RIDE_TYPES[e.ride]) { /* R14 Ship OT Move/Stop/Boost */
        if (!e.rideAnim || e.rideAnimKey !== e.ride) {
          e.rideAnim = new AnimPlayer('Ship/' + RIDE_TYPES[e.ride]);
          e.rideAnimKey = e.ride;
        }
        e.rideAnim.play((e.ride === 'kart' && e.boost > 0 ? 'Boost ' :
          e.moving ? 'Move ' : 'Stop ') +
          e.dir[0].toUpperCase() + e.dir.slice(1));
        e.rideAnim.update(dt);
      }
      var dirCap = e.dir[0].toUpperCase() + e.dir.slice(1);
      if (e.trapped > 0) e.anim.play(e.moving ? 'Locked In Move ' + dirCap : 'Locked In Stop');
      else if (e.actionAnim > 0) e.anim.play(e.actionName + ' ' + dirCap) || e.anim.play(e.actionName);
      else if (e.releaseAnim > 0) e.anim.play('Release');
      else if (e.startAnim > 0) e.anim.play('Start');
      else if (e.ride) e.anim.play((e.moving ? 'Ride ' : 'Stop Ride ') + dirCap);
      else if (e.moving) e.anim.play('Walk' + dirCap);
      else e.anim.play('Stop ' + dirCap); /* R46 AI待機同Stop四向,非Blink循環 */
      e.anim.update(dt);
    });
    entities.forEach(function (a) {
      if (!a.alive || a.trapped > 0) return;
      entities.forEach(function (b) {
        if (a !== b && b.alive && b.trapped > 0 && b.invuln <= 0 &&
            Math.hypot(a.x - b.x, a.y - b.y) < 24) {
          var midG = gridAt(Math.floor((a.x + b.x) / 2 / TILE),
            Math.floor((a.y + b.y) / 2 / TILE));
          if (midG !== 0) return; /* R14 隔牆不可救援/戳殺 */
          if (a.team === b.team) { /* A11-098 同隊救援、異隊戳殺 */
            b.trapped = 0; b.escape = 0; b.invuln = 1.5; b.releaseAnim = 16 * 0.03; /* R50 OT Release */
            a.rescues = (a.rescues || 0) + 1; /* R37 結算救援數欄(表頭frame35語意) */
            b.bubbleFx = { anim: b.bubbleAnim, t: 0.36 };
            b.bubbleAnim.play('ExpLive', true);
            play('release');
          } else killEntity(b, a);
        }
      });
    });
    var aliveAll = entities.filter(function (e) { return e.alive; });
    var teams42 = {}; aliveAll.forEach(function (e) { teams42[e.team] = 1; });
    var teamList42 = Object.keys(teams42);
    var anyDying = entities.some(function (e) { return e.dying > 0; });
    if (!anyDying && entities.length >= 1) {
      /* R42 勝負判定(隊伍存活制):存活者只剩同一隊即該隊勝立即結算,
         不論剩幾人(敵隊死光/同隊多人存活皆然);個人戰每人不同隊,
         自然剩一人結束;全滅平手;多隊存活繼續(玩家隊滅則觀戰)。
         原版判定由伺服器封包下達(證據見round42),此為單機等價規則。 */
      if (aliveAll.length === 0) { lastWinTeam42 = null; endRound(false, '', true); }
      else if (teamList42.length === 1) { lastWinTeam42 = aliveAll[0].team;
        endRound(lastWinTeam42 === teamSel, '', false); }
    }
    updateHud(); /* R14 蝙蝠/飛機繪製移入 draw()，不再被 clearRect 清掉 */
  }
  function endRound(won, text, isDraw) {
    if (state === 'over') return;
    state = 'over';
    play(isDraw ? 'draw' : won ? 'win' : 'lose');
    if (won) { wins++; spawnAirplane(); } /* Airplane1 單機模擬觸發 */
    saveRank48(); /* R74 勝/敗/平手/逾時結算一律存等級(舊版只存勝利) */
    /* H07 結算比照離開退未用商店道具差額，不再沒收 */
    if (shopInvBackup) {
      Object.keys(shopInvBackup).forEach(function (k) {
        /* A11-112 只退未消耗備份（consumeShopBackup 記帳） */
        shopState.inv[k] = (shopState.inv[k] || 0) + Math.max(0, shopInvBackup[k]);
      });
      shopInvBackup = null;
    }
    /* H07 獎勵只發 Lucci(coins) 一軌，面板 coins 欄為拾取全額入帳 */
    shopState.coins += (won ? 100 : 0) + roundKills * 20 +
      ((player ? player.coins : 0) + (player2 ? player2.coins : 0));
    shopSave29(); /* R39 結算獎勵/退道具立即保存,不等回商店才寫入 */
    updateLucci41(); /* R41-A 結算入帳後底欄同步 */
    if (won && player && player.alive) { player.anim.play('Hurrah', true);  }
    /* Win/Lose/Draw 三幀逐字圖並排（ObjectTable Effect/WinGame 等）；
     * Perfect：獲勝且玩家未被困（Game/Perfect 證據，條件推定） */
    var perfect = won && !roundTrapped;
    var nice = won && !perfect && roundKills >= 3; /* Nice 條件推定（E07） */
    glyphRow($('overlay-img'), 'Game/' + (isDraw ? 'Draw' : perfect ? 'Perfect' :
      nice ? 'Nice' : won ? 'Win' : 'Lose'), nice ? 1 : 3);
    var ovImg = $('overlay-img');
    if (ovImg) ovImg.style.top = (nice ? 77 / 6 : 73 / 6) + '%'; /* Nice y77/WinLose y73 證實 */
    buildResultPanel(won, isDraw);
    var rpEl = $('result-panel');
    if (rpEl) { rpEl.classList.remove('rp-slide'); void rpEl.offsetWidth; rpEl.classList.add('rp-slide'); }
    var hero = (player2 && player2.alive && !(player && player.alive)) ? player2 : player;
    setPortraitLayers($('overlay-portrait-wrap'), hero, hero.alive); /* A10-127 依存活非勝負 */
    entities.forEach(function (e) { /* A10-092 幽靈離場動畫 */
      if (e.ghost > 0) { e.ghostAnim.play('Ghost Out', true);
        e.anim.play('Ghost Disappear', true); /* R46 人物OT無Ghost Out,為57 Ghost Disappear */ }
    });
    $('overlay').classList.remove('hidden');
    announce12(isDraw ? '平手' : won ? '勝利' : '敗北'); /* A12-072 */
    syncTouch();
    setBgm('music/Fx/MP3/Prepare.mp3', 1500); /* R46 結算jingle先播,BGM延後不互蓋 */
  }

  function portraitFrame(alive) {
    /* OT Portrait Default [0x160,1,0,1,0,1,0] / Die [0,1,2,3,1,2,3...] tick 序 */
    var tick = Math.floor(elapsed / 0.03);
    if (!alive) { var ds46=[[0,7],[1,5],[2,5],[3,5],[1,5],[2,5],[3,5]]; var dp46=tick%37; for (var di46=0;di46<ds46.length;di46++){ if(dp46<ds46[di46][1]) return ds46[di46][0]; dp46-=ds46[di46][1]; } return 0; } /* R46 Die肖像首幀7tick */
    var seq = [[0,160],[1,5],[0,5],[1,5],[0,5],[1,5],[0,5]], total = 185, pos = tick % total;
    for (var i = 0; i < seq.length; i++) { if (pos < seq[i][1]) return seq[i][0]; pos -= seq[i][1]; }
    return 0;
  }
  function portraitLayersHtml(e, cls) {
    var dyeIdx=(e&&e.team!=null)?teamColorIdx(e):(e&&e.coloridx)||0;
    var fr = pad(portraitFrame(e.alive));
    var base = 'extracted/image/Fx/' + e.charKey +
      (e.alive ? '-PortraitLayer' : '-PortraitDieLayer');
    return '<span class="portrait-layers ' + (cls || '') + '" data-char="' + e.charKey +
      '" data-alive="' + (e.alive ? 1 : 0) + '">' +
      '<img class="portrait" alt="" ' + imgAttr(base + 'Static_frames/frame_' + fr + '.webp') + ' onerror="this.remove()">' +
      '<img class="portrait portrait-adjust" data-dye="' + dyeIdx + '" alt="" ' + imgAttr(base + 'Adjust_frames/frame_' + fr + '.webp') + ' onerror="this.remove()"></span>';
  }
  function setPortraitLayers(wrap, e, aliveOverride) {
    if (!wrap || !e) return;
    var tmp = { charKey: e.charKey, team: e.team, colorTeam: e.colorTeam, alive: aliveOverride !== undefined ? aliveOverride : e.alive }; /* R39 結算肖像保留自訂顏色,不被觀戰拆隊改色 */
    wrap.innerHTML = portraitLayersHtml(tmp, 'overlay-portrait-layers'); applyTeamDye(wrap);
  }
  /* 推定補幀 ResultImg 000-014：數字0-9/%/./x//- 字形（逐幀用途未證實） */
  function resultGlyphs(str) {
    var sym = { '%': 10, '.': 11, 'x': 12, '/': 13, '-': 14 };
    return String(str).split('').map(function (ch) {
      if (ch === ' ') return '<span style="width:.7cqw"></span>';
      var f = (ch >= '0' && ch <= '9') ? ch.charCodeAt(0) - 48 : sym[ch];
      return f === undefined ? '' :
        '<img alt="' + ch + '" ' + imgAttr('extracted/image/Fx/Game/ResultImg_frames/frame_' +
        pad(f) + '.webp') + ' onerror="this.remove()">';
    }).join('');
  }
  function buildResultPanel(won, isDraw) {
    var panel = $('result-panel');
    if (!panel) return;
    panel.classList.remove('hidden');
    var rows = entities.slice().sort(function (a, b) {
      return (b.alive - a.alive) || ((b.kills || 0) - (a.kills || 0)) ||
        ((a.index || 0) - (b.index || 0)); /* A10-119 次序鍵=座位 */
    }).slice(0, 8);
    var head = [33, 34, 35, 36, 37].map(function (f, i) {
      var x = [103, 234, 283, 339, 392][i]; /* Fx0x494890 表頭x,y13 */
      var w = [105, 44, 44, 44, 55][i]; /* R39 明定原圖寬,防atlas自然尺寸膨脹;frame33 ID兩字分居105寬圖兩端為原版 */
      return '<img class="rp-head" alt="" style="left:' + (x / 8) +
        'cqw;width:' + (w / 8) + 'cqw" ' + imgAttr('extracted/image/Fx/Game/ResultImg_frames/frame_' + pad(f) +
        '.webp') + ' onerror="this.remove()">';
    }).join('');
    /* R23 G2 分數統計: 列欄位依Fx 0x494980/0x494da0: 名次frame15+列序
     * x12,勝負標籤frame25-28 x35,名字x123,擊破x245,死亡x296,
     * 經驗%x330 NN.N%(0x494900),等級圖示x410(0x42e2c0),右側讚語
     * frame39-46 x450,本機標記GaugeImg017 x-9;原版列無肖像,
     * Mission/Player01/02非結算元素,底部summary/Lucci為單機附加,
     * 全移除(G/H)。經驗%/讚語選幀為單機資料,公式伺服器未解揭露。 */
    var perfectR = won && !roundTrapped;
    var niceR = won && !perfectR && roundKills >= 3;
    var praiseF = perfectR ? 39 : 41; /* R24 C4 神39/40 x450,高手41/42 x454 Fx0x4952b7 */
    panel.style.background = 'rgba(0,0,0,.94)'; /* R41-A 面板不透出地圖/道具與文字重疊(原alpha.502為R39證據值,PLAY40#4可讀性修正,揭露偏離) */
    var patGrid = '<div class="rp-pat-grid" aria-hidden="true" style="opacity:1">' + /* R41-A 九宮格不透明 */
      [0,1,2,3,4,5,6,7,8].map(function (f) {
        return '<img alt="" ' + imgAttr('extracted/image/Fx/Game/PatResultDlg_frames/frame_' +
          pad(f) + '.webp') + ' onerror="this.style.visibility=\'hidden\'">';
      }).join('') + '</div>';
    var expGlyphs = function (e) {
      var denom = Math.max(1, entities.length - 1);
      var v = Math.min(999, Math.round((e.kills || 0) / denom * 1000));
      var ip41 = Math.floor(v / 10); /* R41-A 經驗格式一致:整數部右對齊兩位寬,個位數以空白補位( 0.0%/33.3%),不再00.0%與33.3%混排;小數一位+%全列相同 */
      var str = (ip41 < 10 ? ' ' + ip41 : String(ip41)) + '.' + (v % 10) + '%';
      return str.split('').map(function (ch) {
        if (ch === ' ') return '<span style="display:inline-block;width:1.75cqw"></span>';
        var f = ch === '.' ? 11 : ch === '%' ? 10 : ch.charCodeAt(0) - 48;
        return '<img class="' + (ch === '.' ? 'rp-dot' : '') + '" alt="' + ch + '" ' +
          imgAttr('extracted/image/Fx/Game/ResultImg_frames/frame_' + pad(f) +
          '.webp') + ' onerror="this.remove()">';
      }).join('');
    };
    panel.innerHTML = patGrid + head + rows.map(function (e, i) {
      var y = (48 + 25 * i) / 8; /* 列距48+25i Fx 0x495530 */
      var teamWon = lastWinTeam42 != null ? e.team === lastWinTeam42 : (player && e.team === player.team ? won : !won); /* R42 多隊只有勝隊標勝利 */
      var outF = isDraw ? 28 : teamWon ? ((e.isPlayer && niceR) ? 26 : 25) : 27;
      return '<div class="rp-row" style="top:' + y + 'cqw">' +
        (i === 0 /* R41-A 第一名標籤只給第1列;其餘列顯示正確名次圖frame15+i(原版硬編本機列恆第一名見R37證據,PLAY40#4依指示修正,揭露偏離) */
          ? '<img class="rp-local" alt="第1名" ' + imgAttr('extracted/image/Fx/Game/GaugeImg_frames/frame_017.webp') + ' onerror="this.remove()">'
          : '<img class="rp-rank" alt="第' + (i + 1) + '名" ' + imgAttr('extracted/image/Fx/Game/ResultImg_frames/frame_' +
            pad(15 + i) + '.webp') + ' onerror="this.remove()">') +
        '<img class="rp-outcome-row" alt="" ' + imgAttr('extracted/image/Fx/Game/ResultImg_frames/frame_' +
        pad(outF) + '.webp') + ' onerror="this.remove()">' +
        (e.isPlayer ? '<img class="rp-expbar" alt="" ' + imgAttr('extracted/image/Fx/Game/ResultImg_frames/frame_038.webp') + ' onerror="this.remove()">' : '') +
         '<span class="rp-name">' + escHtml(String(e.name).slice(0, 12)) + '</span>' +
        '<span class="rp-num" style="left:30.625cqw">' +
          resultGlyphs(Math.min(99, e.kills || 0)) /* R41-A 三位數溢入救援欄,顯示上限99 */ + '</span>' +
        '<span class="rp-num" style="left:37cqw">' +
          resultGlyphs(Math.min(99, e.rescues || 0)) /* R41-A 同上防溢入經驗欄 */ + '</span>' +
        '<span class="rp-exp">' + expGlyphs(e) + '</span>' +
        levelIconsHtml(e, 'rp-level') +
        (e.isPlayer && playerLevel48() > levelBefore48 ? '<img class="rp-levelup48" alt="等級提昇" style="position:absolute;left:56.75cqw;top:.125cqw;height:2.125cqw" ' + imgAttr('extracted/image/Fx/Game/ResultImg_frames/frame_029.webp') + ' onerror="this.remove()">' : e.isPlayer ? '<span class="rp-praise-wrap" style="left:' + (praiseF === 39 ? 56.25 : 56.75) + 'cqw">' +
          [praiseF, praiseF + 1].map(function (pf, pi) {
            return '<img class="rp-praise rp-praise-' + pi + '" alt="" style="width:' +
              (praiseF === 39 ? 83 / 8 : 55 / 8) + 'cqw" ' + /* R39 神83x17 x450/高手55x17 x454 明定寬 */
              imgAttr('extracted/image/Fx/Game/ResultImg_frames/frame_' + pad(pf) +
              '.webp') + ' onerror="this.remove()">';
          }).join('') + '</span>' : '') +
        '</div>';
    }).join('');
    applyTeamDye(panel);
  }
  function drawGameMapName() {
    var cv = $('game-mapname');
    if (!cv) return;
    var c2 = cv.getContext('2d');
    c2.clearRect(0, 0, cv.width, cv.height);
    /* R17 header 顯示中文名（CxUni 字形齊全）；內部 mapName 維持英文 */
    var dispName17 = mapDisplayName(mapName);
    cv.setAttribute('aria-label', dispName17); /* R23 H title浮字移除 */
    drawCxText(c2, dispName17, 0, 2, 1, '#ffffff');
  }

  /* ---------- 繪圖 ---------- */
  function drawSprite(img, cx, bottom, w) {
    var iw=img&&(img.naturalWidth||img.width), ih=img&&(img.naturalHeight||img.height);
    if (!img || !iw) return false;
    var h = w * ih / iw;
    ctx.drawImage(img, cx - w / 2, bottom - h, w, h);
    return true;
  }
  function flameFrameIndex(s, t) {
    var defs = objectDefs[s.blind ? 'Flame/FlameBlind' : 'Flame/Flame'] || [];
    var name = t.dir === 'center'
      ? 'FireC' + ('0' + Math.min(10, Math.max(1, s.range || 1))).slice(-2)
      : 'Fire' + { left: 'L', up: 'U', right: 'R', down: 'D' }[t.dir] +
        /* R37 後綴=剩餘長度 威力-距離+1(反編譯證據),非距離 */
        ('0' + Math.min(10, Math.max(1, (s.range || 1) - (t.dist || 1) + 1))).slice(-2);
    /* R40 def 查找快取:舊版每水柱格每幀線性掃50個動畫並逐一
     * regex replace;def 只依 (blind,name) 決定。OT 未載入
     * (defs 空)時不快取 null。 */
    var ck40 = (s.blind ? 'B' : 'F') + name;
    var def40 = flameDefCache40[ck40];
    if (def40 === undefined) {
      def40 = null;
      for (var i = 0; i < defs.length; i++)
        if (defs[i].anim.replace(/^\d+\s*/, '') === name) { def40 = defs[i]; break; }
      if (defs.length) flameDefCache40[ck40] = def40;
    }
    if (!def40) return 0;
    var tick = Math.floor(s.age / 0.03), frames = def40.frames;
    for (var j = 0; j < frames.length; j++) {
      if (tick < frames[j][1]) return frames[j][0];
      tick -= frames[j][1];
    }
    return -1; /* R37 超出OT幀表即消失,不clamp末幀(中心格提早移除) */
  }
  var flameDefCache40 = {};
  var floorCache = null, floorCacheKey = '', floorRetryAt = 0, drawLeader = null, drawAliveEnemies = 0;
  /* R40 地圖格分類清單:mapData.grid 不可變(grid 為其 kind 複本,
   * 僅箱子2->0),分類只算一次;舊版每幀4趟全圖掃描+regex
   * (TileConv/Waterway/Start)判讀每格。 */
  var defsReady40 = false;
  function mapCells40() {
    if (mapData._cells40) return mapData._cells40;
    if (!defsReady40)
      for (var k40 in objectDefs) { defsReady40 = true; break; }
    var cells = { conv: [], deco: [], water: [], statik: [], box: [],
      statikAnim: [] };
    for (var yy = 0; yy < ROWS; yy++) for (var xx = 0; xx < COLS; xx++) {
      var cell = mapData.grid[yy][xx], ent = { x: xx, y: yy, cell: cell };
      if (cell.floor && /TileConv/.test(cell.floor)) cells.conv.push(ent);
      if (cell.floor && /Waterway/.test(cell.floor)) cells.water.push(ent);
      if (cell.kind === 0 && cell.object && !STATIC_FP50[cell.object] &&
          cell.object !== 'Tile02_Event/Snowman00_c') {
        ent.isStart = /Start/.test(cell.object); cells.deco.push(ent); }
      /* R50 Event _c type1依TileInfo為Static繪製;可推箱改動態繪製 */
      if (cell.kind === 2 && !MOVABLE50[cell.object]) cells.box.push(ent);
      if (cell.kind === 1 || STATIC_FP50[cell.object] ||
          cell.object === 'Tile02_Event/Snowman00_c') {
        cells.statik.push(ent);
        /* 動畫 static(cellImage 預設 def 多幀且首幀非 sentinel)
         * 幀變時需重建靜態快取;其餘 static 圖恆定。 */
        var defs = objectDefs[cell.object] || [], def = null;
        for (var di = 0; di < defs.length; di++)
          if (/default/i.test(defs[di].anim)) { def = defs[di]; break; }
        if (!def) def = defs[0];
        if (def && def.frames && def.frames.length > 1 &&
            def.frames[0][1] <= 1000) cells.statikAnim.push(ent);
      }
    }
    cells.objects = cells.deco.concat(cells.statik, cells.box).sort(function(a,b){return (a.y-b.y)||(a.x-b.x);}); /* R55 deco+static+固定箱同陣列逐列(CGameMap+0x41c,Draw 0x4139c0) */
    if (defsReady40) mapData._cells40 = cells; /* OT 未就緒不凍結分類 */
    else cells.statikAnim = cells.statik.slice();
    return cells;
  }
  /* R40 static 背景層(房屋/樹,R25 證據屬背景層不進 y 排序)
   * 整層快取 offscreen:舊版每幀逐格 drawImage(Village01 63格);
   * 快取含溢出邊距,繪製順序/座標/缺圖 fallback 與逐格版完全
   * 相同;動畫 static(如風車)幀圖變更時才重建,缺圖0.12s重試。 */
  var staticCache40 = null, staticCacheKey40 = '', staticRetryAt40 = 0,
      staticAnimImgs40 = [], staticPartial40 = false;
  function drawStaticLayer40(cells) {
    var animImgs = cells.statikAnim.map(function (ent) {
      return cellImage(ent.cell.object); });
    var animChanged = animImgs.length !== staticAnimImgs40.length ||
      animImgs.some(function (im, i) { return im !== staticAnimImgs40[i]; });
    var key = mapName + '|' + COLS + 'x' + ROWS;
    if (!staticCache40 || staticCacheKey40 !== key || animChanged ||
        (staticPartial40 && performance.now() >= staticRetryAt40)) {
      var fc = document.createElement('canvas');
      fc.width = COLS * TILE + GAME_PAD_L + GAME_PAD_R;
      fc.height = ROWS * TILE + GAME_PAD_T + GAME_PAD_B;
      var fx = fc.getContext('2d');
      fx.setTransform(1, 0, 0, 1, GAME_PAD_L, GAME_PAD_T);
      var allLoaded = true;
      cells.statik.forEach(function (ent) {
        if (grid[ent.y][ent.x] !== 1) return;
        var sobj = cellImage(ent.cell.object);
        var iw = sobj && (sobj.naturalWidth || sobj.width);
        var ih = sobj && (sobj.naturalHeight || sobj.height);
        if (sobj && iw && ih) {
          var w = sobj.naturalWidth || TILE; /* R38 原尺寸 */
          fx.drawImage(sobj, ent.x * TILE + 20 - w / 2,
            (ent.y + 1) * TILE - w * ih / iw, w, w * ih / iw);
        } else {
          fx.fillStyle = '#2e6b34';
          fx.fillRect(ent.x * TILE + 2, ent.y * TILE + 2, TILE - 4, TILE - 4);
          allLoaded = false;
        }
      });
      staticCache40 = fc;
      staticCacheKey40 = key;
      staticPartial40 = !allLoaded;
      if (!allLoaded) staticRetryAt40 = performance.now() + 120;
      staticAnimImgs40 = animImgs;
    }
    ctx.drawImage(staticCache40, -GAME_PAD_L, -GAME_PAD_T);
  }
  var passer40 = [], passerUsed40 = []; /* R40 deco 踩踏者索引池 */
  var drawPool40 = [], drawList40 = []; /* R40 drawables 物件池 */
  function pushDrawable40(y, pri, kind, ref, gx, gy) {
    var d = drawPool40[drawList40.length];
    if (!d) { d = {}; drawPool40.push(d); }
    d.y = y; d.pri = pri; d.kind = kind; d.gx = gx; d.gy = gy;
    d.it = d.s = d.t = d.b = d.h = d.d = d.fp = d.e = null;
    if (kind === 'item') d.it = ref;
    else if (kind === 'balloon') d.b = ref;
    else if (kind === 'hazard') d.h = ref;
    else if (kind === 'dart') d.d = ref;
    else if (kind === 'footprint') d.fp = ref;
    else if (kind === 'entity') d.e = ref;
    else if (kind === 'movable50') d.mb50 = ref; /* R50 */
    drawList40.push(d);
    return d;
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, GAME_PAD_L, GAME_PAD_T); /* R39 溢出邊距 */
    ctx.clearRect(-GAME_PAD_L, -GAME_PAD_T, canvas.width, canvas.height);
    ctx.fillStyle = '#79b657'; ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
    if (!mapData) return;
    var y, x, cell;
    /* A10-096 靜態 floor 快取 offscreen（圖未載入完成時不快取） */
    var fk = mapName + '|' + COLS + 'x' + ROWS;
    if (floorCache && floorCacheKey === fk) {
      ctx.drawImage(floorCache, 0, 0);
    } else if (elapsed < floorRetryAt && floorCache && floorCacheKey === fk + '|partial') {
      ctx.drawImage(floorCache, 0, 0); /* A11-104 缺圖不每幀重建 */
    } else {
      var allLoaded = true;
      var fc = document.createElement('canvas');
      fc.width = COLS * TILE; fc.height = ROWS * TILE; /* R39 floor快取只含地圖本體 */
      var fx = fc.getContext('2d');
      for (y = 0; y < ROWS; y++) for (x = 0; x < COLS; x++) {
        cell = mapData.grid[y][x];
        var floor = cellImage(cell.floor);
        if (floor && floor.naturalWidth) {
          var af50 = A_FLOOR50[cell.floor]; /* R50 多格地面左下錨點:圖往上展開 */
          var fo55 = FLOOR_OXOY55[cell.floor]; /* R55 43x43地板錨點-1,-1消隔線 */
          fx.drawImage(floor, x * TILE - (fo55 ? fo55[0] : 0),
            y * TILE - (af50 ? (af50[1] - 1) * TILE : 0) + (fo55 ? 39 - fo55[1] : 0));
        } /* R38 原尺寸繪製:41x41幀不透明區40x40,縮放40造成透明邊格線 */
        else if (cell.floor) allLoaded = false;
      }
      ctx.drawImage(fc, 0, 0);
      if (allLoaded) { floorCache = fc; floorCacheKey = fk; }
      else { floorCache = fc; floorCacheKey = fk + '|partial';
        floorRetryAt = elapsed + 0.12; } /* 第十二輪: 缺圖重試縮短 */
    }
    /* R40 leader/存活敵數單趟計算(舊版2次filter+sort;同分取
     * 第一位存活者,與穩定排序結果相同) */
    drawLeader = null; drawAliveEnemies = 0;
    var bestKills40 = -1;
    entities.forEach(function (o) { if (!o.alive) return;
      if (!o.isPlayer) drawAliveEnemies++;
      if ((o.kills || 0) > bestKills40) {
        bestKills40 = o.kills || 0; drawLeader = o; } });
    var cells40 = mapCells40(); /* R40 分類清單(見 mapCells40) */
    /* R14 輸送帶 floor 動畫逐幀畫，不凍結在 floor 快取 */
    cells40.conv.forEach(function (ent) {
      var convImg = cellImage(ent.cell.floor);
      if (convImg) ctx.drawImage(convImg, ent.x * TILE, ent.y * TILE); /* R38 原尺寸 */
    });
    /* R40 圖層:deco/passable(草叢/帳篷/冰屋等高物件)改在方塊之後、
     * static 之前畫(見 drawMidLayer40),高物件頂部不再被上方方塊切掉;
     * 人物/水球仍在 deco 之後,不回歸遮擋。 */
    function drawDeco40() {
    if (cells40.deco.length) {
      passerUsed40.length = 0;
      entities.forEach(function (e) { if (e.alive) {
        var et = tileOf(e);
        if (et.x >= 0 && et.y >= 0 && et.x < COLS && et.y < ROWS) {
          var pi40 = et.y * COLS + et.x;
          if (!passer40[pi40]) passerUsed40.push(pi40);
          passer40[pi40] = e; } } });
    }
    /* 可通行裝飾物（原始 kind=0 且有 object）也要畫。
     * 第十四輪 bug 修復：箱子（原始 kind=2）被炸掉後 grid 清為 0，
     * 舊條件只看目前 grid，會把 mapData 裡的箱子 object 當裝飾物
     * 重新畫回來，造成「箱子炸掉卻沒消失」。必須同時要求原始
     * cell.kind===0，炸掉的箱子才真正消失（破壞動畫由 effects 播）。 */
    cells40.deco.forEach(function (ent) {
      x = ent.x; y = ent.y; cell = ent.cell;
      if (grid[y][x] === 0 && !burnedDeco52[x + ',' + y]) { /* R52 已燒毀不畫 */
        var passer = passer40[y * COLS + x];
        var deco = null;
        if (passer) {
          var vert = passer.dir === 'up' || passer.dir === 'down';
          deco = cellImage(cell.object, vert ? 'ShakenVert' : 'ShakenHorz') ||
            cellImage(cell.object, 'Pressed') || cellImage(cell.object, 'Glitter');
        }
        deco = deco || cellImage(cell.object,
          ent.isStart && Math.floor(elapsed / 2) % 2 ? 'Goal' : 'Glitter') ||
          cellImage(cell.object);
        if (deco) drawObj56(deco, cell.object, x, y); /* R56 原版錨點 */
      }
    });
    passerUsed40.forEach(function (pi40) { passer40[pi40] = null; });
    }
    /* R55 統一「下面往上蓋住」(使用者裁決,與反編譯一致):原版
     * CGameMap::Draw 0x4139c0 逐列y=0..12,列內逐格物件tile
     * (static/passable/固定箱同陣列+0x41c,建立0x415c08分派)、
     * 同格道具、水柱、清單A(m_nY<=39+40y:水球/可推箱/動態)、
     * 清單B(人物);排序鍵m_nY(+0x28),插入排序0x413570同Y穩定,
     * 無z欄位。下方列後畫蓋住上方物件下緣;高物件頂部上溢
     * (花12px/Bell23px/Wood19px)蓋住上方鄰居下緣,不被切。
     * 舊版方塊整層先+deco/static中間層+動態整層後(R40/R25定序)
     * 造成花頂被上方岩石切、柱頂藍球被上方固定/可推箱切、
     * 水球壓原木;本輪改逐列交錯,推翻R40/R25字面定序(報告揭露)。 */
    var scannerList55 = [];
    function setupPasser55() {
      passerUsed40.length = 0;
      if (!cells40.deco.length) return;
      entities.forEach(function (e) { if (e.alive) {
        var et = tileOf(e);
        if (et.x >= 0 && et.y >= 0 && et.x < COLS && et.y < ROWS) {
          var pi40 = et.y * COLS + et.x;
          if (!passer40[pi40]) passerUsed40.push(pi40);
          passer40[pi40] = e; } } });
    }
    function drawObjectEnt55(ent) {
        var gx = ent.x, gy = ent.y, cell = ent.cell;
        if (cell.kind === 0 && !STATIC_FP50[cell.object] &&
            cell.object !== 'Tile02_Event/Snowman00_c') {
          if ((grid[gy][gx] !== 0 && !(grid[gy][gx] === 2 && movableAt50(gx, gy))) || burnedDeco52[gx + ',' + gy]) return; /* R52 已燒毀不畫;R68 可推箱佔passable格(grid=2)屋頂/草叢仍畫,不整格消失 */
          var passer = passer40[gy * COLS + gx], deco = null;
          if (passer) {
            var vert = passer.dir === 'up' || passer.dir === 'down';
            deco = cellImage(cell.object, vert ? 'ShakenVert' : 'ShakenHorz') ||
              cellImage(cell.object, 'Pressed') || cellImage(cell.object, 'Glitter');
          }
          deco = deco || cellImage(cell.object,
            ent.isStart && Math.floor(elapsed / 2) % 2 ? 'Goal' : 'Glitter') ||
            cellImage(cell.object);
          if (deco) drawObj56(deco, cell.object, gx, gy); /* R56 原版錨點 */
        } else if (cell.kind === 2) { /* R55 固定箱併入逐列物件層 */
          if (grid[gy][gx] !== 2 ||
              pendingOpen46.some(function(p){return p.gx===gx&&p.gy===gy;})) return; /* R46 破壞中不畫底圖 */
          var bobj = cellImage(cell.object);
          if (!drawObj56(bobj, cell.object, gx, gy)) { /* R56 原版錨點 */
            ctx.fillStyle = '#c47b3a';
            ctx.fillRect(gx * TILE + 2, gy * TILE + 2, TILE - 4, TILE - 4);
          }
          occlude68(gx * TILE + 20, (gy + 1) * TILE - 1,
            gx * TILE - 4, gy * TILE - 8, 48, 48); /* R68 固定箱在房子後被蓋 */
          if (hiddenItems[gx + ',' + gy] &&
              [player, player2].some(function (pp) {
                if (!pp || !pp.alive || !(pp.scanner > 0)) return false;
                var pt = tileOf(pp);
                return Math.abs(gx - pt.x) <= 2 && Math.abs(gy - pt.y) <= 2;
              }))
            scannerList55.push({ gx: gx, gy: gy,
              sprite: hiddenItems[gx + ',' + gy].sprite });
        } else if (grid[gy][gx] === 1 || STATIC_FP50[cell.object] ||
            cell.object === 'Tile02_Event/Snowman00_c') {
          if (grid[gy][gx] !== 1 && !STATIC_FP50[cell.object] &&
              cell.object !== 'Tile02_Event/Snowman00_c') return;
          var sobj = cellImage(cell.object);
          var iw = sobj && (sobj.naturalWidth || sobj.width);
          var ih = sobj && (sobj.naturalHeight || sobj.height);
          if (sobj && iw && ih) {
            drawObj56(sobj, cell.object, gx, gy); /* R56 原版錨點(多格static左下錨點格同式) */
          } else {
            ctx.fillStyle = '#2e6b34';
            ctx.fillRect(gx * TILE + 2, gy * TILE + 2, TILE - 4, TILE - 4);
          }
        }
    }
    /* UndergroundWater Safe/Dangerous OT 序（觸發：Waterway 地磚/水柱覆蓋，推定） */
    if (cells40.water.length) {
      /* R40 水柱覆蓋格集合只建一次(舊版每水格掃全部水柱格) */
      var splashSet40 = {};
      splashes.forEach(function (sp) { sp.tiles.forEach(function (t) {
        splashSet40[t.y * COLS + t.x] = 1; }); });
      cells40.water.forEach(function (ent) {
        var inSplash = splashSet40[ent.y * COLS + ent.x];
        var ugSeq = inSplash ? [9,10,11,10] : [0,1,2,3,4,5,4,5,6];
        var ug = frameImage('Game/UndergroundWater',
          ugSeq[Math.floor(elapsed / 0.06) % ugSeq.length]);
        if (ug) drawSprite(ug, ent.x * TILE + 20, (ent.y + 1) * TILE, TILE);
      });
    }
    /* R25 使用者指示：爆炸範圍提示(RedZone)移除繪製；爆炸/AI危險判定不變。
     * R40 使用者指示:「樹木房屋應該擋住方塊,飛碟不應該被擋住」
     * (Village00 噴泉 Fountain00 被方塊遮、屋頂/樹冠被上方方塊列切)。
     * 圖層改為:地面層 -> 方塊 -> deco/passable -> static(樹/房屋/
     * 噴泉,整層快取) -> 掃描器透視 -> 動態 y 排序(道具<水柱<
     * 水球/危害/飛鏢/腳印<人物,含飛船坐騎)。static 在方塊之後故
     * 擋住方塊、噴泉不被方塊擋;動態仍在 static 之後,保留 R25
     * 「水球/道具/人物不被下方屋頂切」(LAYER_ORDER_EVIDENCE:
     * Fx CGameMap::Draw 0x4139c0 分段、static Draw 0x49c940 只畫
     * 閃爍,主圖非逐列繪製)。實際繪製點見 drawMidLayer40。 */
    /* R66 公墓04穿牆重做(基準R62,fixed63-65作廢不沿用):
     * R62只補人物隱藏,水球放進房子十字通道仍畫在屋頂上
     * (使用者影片左下/右下房子屋頂藍水球),水柱/飛鏢/陷阱/
     * 口香糖同理。原版證據:水球Draw 0x4830b0、水柱0x494440、
     * 飛鏢0x47dd60、陷阱0x47dea0、口香糖0x47de00皆查所在格
     * passable tile(0x412ce0取格驗類別3),valid時跳過繪製,
     * 與人物0x48fa80同一套躲藏機制。空中水球不隱藏。
     * 已燒毀deco不隱藏(valid對應推定,同R62)。只改繪製,
     * 不動移動/碰撞/AI。 */
    function passableCell66(gx, gy) {
      var c = mapData && mapData.grid && mapData.grid[gy] &&
        mapData.grid[gy][gx];
      return !!(c && c.object && /_Passable\/|_Passble\//.test(c.object) &&
        !burnedDeco52[gx + ',' + gy]);
    }
    /* R68 公墓04遮擋重繪(使用者指定適配,與原版不同揭露):
     * 原版證據(DECOMPILE68):人物0x48fa80/水球0x4830b0/水柱
     * 0x494440/飛鏢0x47dd60/口香糖0x47de00/陷阱0x47dea0/
     * 可推箱0x49d0d0進valid type3格整體跳過繪製(突然不見);
     * 固定箱0x49caf0/道具0x4983e0/腳印0x47bde0不隱藏畫屋頂上。
     * 使用者要求改「被房子蓋住」:動態物件照畫,畫完重繪蓋住它
     * 的passable物件圖(alpha邊緣漸進遮擋,進出不整體消失/彈出;
     * 完全在內看不見同原版結果)。深度判定:地面點在遮擋群
     * 矩形內、或在群北側(後方)且圖重疊才重繪;南側前景/東西
     * 側旁不重繪,維持壓屋頂底緣。被困(原版31-34例外)/ghost/
     * dying不重繪。自標箭頭重繪後再畫(保留定位,追加揭露)。
     * 只改繪製,不動grid/碰撞/AI。 */
    function occluderGroups68() {
      if (mapData._occ68) return mapData._occ68;
      var cells68 = {}, list68 = [];
      cells40.deco.forEach(function (ent) {
        if (/_Passable\/|_Passble\//.test(ent.cell.object || '')) {
          cells68[ent.x + ',' + ent.y] = ent; list68.push(ent);
        }
      });
      var seen68 = {}, groups68 = [];
      list68.forEach(function (ent) {
        var k68 = ent.x + ',' + ent.y;
        if (seen68[k68]) return;
        var stack68 = [ent], comp68 = [];
        seen68[k68] = 1;
        while (stack68.length) {
          var cur68 = stack68.pop(); comp68.push(cur68);
          [[1,0],[-1,0],[0,1],[0,-1]].forEach(function (dd68) {
            var nk68 = (cur68.x + dd68[0]) + ',' + (cur68.y + dd68[1]);
            if (cells68[nk68] && !seen68[nk68]) {
              seen68[nk68] = 1; stack68.push(cells68[nk68]);
            }
          });
        }
        var xs68 = comp68.map(function (c) { return c.x; });
        var ys68 = comp68.map(function (c) { return c.y; });
        groups68.push({ cells: comp68,
          x0: Math.min.apply(null, xs68) * TILE,
          y0: Math.min.apply(null, ys68) * TILE,
          x1: (Math.max.apply(null, xs68) + 1) * TILE,
          y1: (Math.max.apply(null, ys68) + 1) * TILE });
      });
      mapData._occ68 = groups68;
      return groups68;
    }
    function redrawOccluderCell68(ent) {
      var gx = ent.x, gy = ent.y, cell = ent.cell;
      if ((grid[gy][gx] !== 0 && !(grid[gy][gx] === 2 && movableAt50(gx, gy))) || burnedDeco52[gx + ',' + gy]) return; /* R68 同上 */
      var passer = passer40[gy * COLS + gx], deco = null;
      if (passer) {
        var vert = passer.dir === 'up' || passer.dir === 'down';
        deco = cellImage(cell.object, vert ? 'ShakenVert' : 'ShakenHorz') ||
          cellImage(cell.object, 'Pressed') || cellImage(cell.object, 'Glitter');
      }
      deco = deco || cellImage(cell.object,
        ent.isStart && Math.floor(elapsed / 2) % 2 ? 'Goal' : 'Glitter') ||
        cellImage(cell.object);
      if (deco) drawObj56(deco, cell.object, gx, gy);
    }
    /* 地面點(gpx,gpy)+圖矩形(rx,ry,rw,rh):被遮擋群蓋住部分重繪 */
    function occlude68(gpx, gpy, rx, ry, rw, rh) {
      var groups68 = occluderGroups68();
      if (!groups68.length) return;
      var prevAlpha68 = ctx.globalAlpha;
      ctx.globalAlpha = 1;
      groups68.forEach(function (g68) {
        /* R68 入口過渡帶:南/西/東外20px內即開始被蓋,露出部分
         * 隨進入逐漸縮小,不整體突然消失;北側本來後方遮擋。 */
        var inside68 = gpx >= g68.x0 - 20 && gpx < g68.x1 + 20 &&
          gpy >= g68.y0 && gpy < g68.y1 + 20;
        var behind68 = gpy < g68.y0 && gpx >= g68.x0 - 30 &&
          gpx < g68.x1 + 30;
        if (!inside68 && !behind68) return;
        if (rx + rw <= g68.x0 - 8 || rx >= g68.x1 + 8 ||
            ry + rh <= g68.y0 - 24 || ry >= g68.y1 + 8) return;
        g68.cells.forEach(function (ent) {
          /* 只重繪與圖矩形重疊的格(高圖上溢24px容差) */
          if (ent.x * TILE + TILE + 8 < rx || ent.x * TILE - 8 > rx + rw ||
              ent.y * TILE + TILE + 8 < ry || ent.y * TILE - 24 > ry + rh)
            return;
          redrawOccluderCell68(ent);
        });
      });
      ctx.globalAlpha = prevAlpha68;
    }
    function drawFootprint25(fp) {
      var dirCap = fp.dir[0].toUpperCase() + fp.dir.slice(1);
      var sprite = fp.kind === 'sand' ? 'Game/KartSand_' + dirCap + '00'
        : 'Game/Footprint_Water_' + dirCap;
      var fpTick50 = Math.floor(fp.t / 0.03); /* R50 OT Footprint delay3/KartSand delay[6,3,3,6,3,3] */
      var fpFrame50 = fp.kind === 'sand' ? (fpTick50 < 6 ? 0 : fpTick50 < 9 ? 1 : fpTick50 < 12 ? 2 : fpTick50 < 18 ? 3 : fpTick50 < 21 ? 4 : 5)
        : ((fp.dir === 'up' && !fp.alt) || (fp.dir === 'down' && fp.alt) ? 3 : 0) + Math.min(2, Math.floor(fpTick50 / 3)); /* R50 Footprint01 Up Left3-5/Right0-2,03 Down Left0-2/Right3-5,00/02單組0-2 */
      var img = frameImage(sprite, fpFrame50);
      if (img) { ctx.globalAlpha = 1; /* R50 OT無alpha淡出證據 */
        drawSprite(img, fp.x, fp.y + 8, fp.kind === 'sand' ? 60 : 40); ctx.globalAlpha = 1; } /* R52 B 原生寬:Footprint_Water40/KartSand60(frames.json) */
    }
    /* 水柱：原版 Bomb/Fire00 影格（Flame/Flame 定義），依方向取影格組 */
    function drawSplashTile25(s, t) {
        /* Flame/Flame OT 50 動畫：FireC<威力>/Fire<LURD><距離> 影格序（每幀1 tick） */
        var idx = flameFrameIndex(s, t);
        if (idx < 0) return; /* R37 該格動畫已結束 */
        var img = frameImage(s.blind ? 'Bomb/FireBlind' : 'Bomb/Fire00', idx);
        if (img && img.naturalWidth)
          ctx.drawImage(img, t.x * TILE - 1, t.y * TILE - 1, TILE + 2, TILE + 2);
        else {
          ctx.fillStyle = 'rgba(70,180,255,.65)';
          ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
        }
    }
    function drawDart25(d) {
      var idx = { left: 0, up: 1, right: 2, down: 3 }[d.dir];
      /* 推定補幀 Shadow 007：飛鏢小影 */
      var dsh = frameImage('Shadow/Shadow', 7);
      if (dsh) { ctx.globalAlpha = 0.5; drawSprite(dsh, d.x, d.y + 16, 24);
        ctx.globalAlpha = 1; }
      var img = frameImage('Item/ThrownDart', idx) ||
        frameImage('Item/Dart', 0); /* A11-090 飛鏢圖 ThrownDart */
      if (img) drawSprite(img, d.x, d.y + 14, 40); /* R52 B ThrownDart原生40x40(frames.json) */
    }
    /* R40 主繪製:方塊先畫,deco/static 中間層,動態再依 bottom
     * 排序 道具<水柱<水球/動態危害/飛鏢/腳印<人物;地面危害
     * 香蕉/膠水/圖釘屬地面層先畫。 */
    function drawItem25(it) {
      /* R37 道具原生41x68 ox0 oy66:左=40gx頂=40gy-27,不浮動,無ItemBox底框
       * (ItemBox00/01為HUD圖Fx0x445687,誤畫地面已移除);影子frame007推定alpha0.5 */
      var ish = frameImage('Shadow/Shadow', 7);
      if (ish) { ctx.globalAlpha = 0.5;
        ctx.drawImage(ish, it.gx * TILE, it.gy * TILE - 27); ctx.globalAlpha = 1; }
      var img = frameImage(it.sprite, /coin|pocket/.test(it.type) ? Math.floor(elapsed / 0.06) % 8 : 0 /* R50 Item/Lucci 8幀delay2 */)
        || frameImage(it.sprite, 0);
      if (img) ctx.drawImage(img, it.gx * TILE, it.gy * TILE - 27);
    }
    function drawHazard25(h) {
      var sprite = h.kind === 'banana' ? 'Item/BananaGround'
        : h.kind === 'bond' ? 'Item/BondGround'
        : h.kind === 'pin' ? 'Item/PushpinGround' : 'Item/TrapGround';
      var hFrame = h.kind === 'trap'
        ? ((h.dir === 'up' || h.dir === 'down') ? [0,1,2,3] : [4,5,6,7])[Math.floor(elapsed / 0.03) % 4] /* R50 D OT TrapGround Vertical0-3/Horizontal4-7 delay1 */
        : h.kind === 'bond' ? Math.floor(elapsed / 0.09) % 5 /* R46 BondGround每幀delay3tick */ : 0; /* R52 B BananaGround/PushpinGround皆單幀(frames.json),無4幀動畫 */
      /* 推定補幀 Shadow：陷阱002 方影、香蕉/膠水006 橢圓影 */
      var hsh = frameImage('Shadow/Shadow', h.kind === 'trap' ? 2 : 6);
      if (hsh) { ctx.globalAlpha = h.kind === 'trap' ? 0.35 : 0.5;
        drawSprite(hsh, h.gx * TILE + 20, (h.gy + 1) * TILE, 36);
        ctx.globalAlpha = 1; }
      var img = frameImage(sprite, hFrame) || frameImage(sprite, 0);
      if (img) drawSprite(img, h.gx * TILE + 20, (h.gy + 1) * TILE, 40); /* R52 B 危害地面原生寬40(frames.json) */
    }
    function drawBalloon25(b) {
      /* 推定補幀 Shadow：遙控011 方影、空心008 小影、滑動004-006 輪替、一般010 圓影 */
      var bshF = b.remote ? 11 : b.hollow ? 8 : b.slide
        ? [4, 5, 6][Math.floor(elapsed * 10) % 3] : 10;
      var bsh = frameImage('Shadow/Shadow', bshF);
      if (bsh) { ctx.globalAlpha = b.remote ? 0.35 : 0.5;
        drawSprite(bsh, b.gx * TILE + 20, (b.gy + 1) * TILE, 34);
        ctx.globalAlpha = 1; }
      var img = b.anim.image() || frameImage('Bomb/Bomb00', 0);
      if (img && b.airT > 0 && b.airFrom && b.airTo) {
        var ap = 1 - b.airT / Math.max(0.01, b.airDur);
        var ax = b.airFrom.x + (b.airTo.x - b.airFrom.x) * ap;
        var ay = b.airFrom.y + (b.airTo.y - b.airFrom.y) * ap -
          Math.sin(ap * Math.PI) * 46; /* 空中弧線（phase z 表語意推定） */
        drawSprite(img, ax, ay + 20, 46); /* R52 B Bomb00原生46x50(frames.json) */
      } else if (img) { if (b.hollow) ctx.globalAlpha = 0.5; /* R46 空心球alpha0x80(0x4830b0) */
        drawSprite(img, b.gx * TILE + 20, (b.gy + 1) * TILE, 46); ctx.globalAlpha = 1; } /* R52 B Bomb00原生寬46 */
    }
    /* 障礙物與角色依 y 排序，避免遮擋錯誤 */
    hazards.forEach(function (h) {
      if (h.kind !== 'trap') drawHazard25(h); }); /* 地面層 */
    /* R40 drawables 物件池:舊版每幀配置約100個排序物件;
     * 推入順序/排序鍵不變,穩定排序結果與舊版相同。 */
    drawList40.length = 0;
    /* R55 固定箱改在逐列物件層(drawObjectEnt55),不再整層先畫 */
    movableBoxes50.forEach(function (mb) { /* R50 可推箱動態繪製(滑動位置) */
      if (grid[mb.gy] && grid[mb.gy][mb.gx] === 2 &&
          !pendingOpen46.some(function(p){return p.gx===mb.gx&&p.gy===mb.gy;})) {
        var md50 = pushDrawable40(mb.py + TILE, 3, 'movable50', mb, mb.gx, mb.gy); /* R55 可推箱屬清單A,與水球同段逐列 */
      }
    });
    items.forEach(function (it) {
      pushDrawable40((it.gy + 1) * TILE, 1, 'item', it); });
    splashes.forEach(function (sp) { sp.tiles.forEach(function (t) {
      var d = pushDrawable40((t.y + 1) * TILE, 2, 'splash', null);
      d.s = sp; d.t = t; }); });
    balloons.forEach(function (b) {
      if (!(b.airT > 0 && b.airTo))
        pushDrawable40((b.gy + 1) * TILE, 3, 'balloon', b); });
    hazards.forEach(function (h) {
      if (h.kind === 'trap')
        pushDrawable40((h.gy + 1) * TILE, 3, 'hazard', h); });
    darts.forEach(function (d) { pushDrawable40(d.y + 20, 3, 'dart', d); });
    footprints.forEach(function (fp) {
      pushDrawable40(fp.y + 20, 3, 'footprint', fp); });
    entities.forEach(function (e) {
      if (e.alive || e.dying > 0 || e.ghost > 0)
        pushDrawable40(e.y + 1, 4, 'entity', e); /* R56 人物以中心所在列釋放:下方列物件(大砲/木頭)蓋住身體下緣,依使用者裁決下面往上蓋住;舊e.y+20使人物跨列邊界時晚一列釋放蓋住下方物件 */ });
    /* R55 逐列交錯:每列先物件(deco/static/固定箱,逐格x),
     * 再掃描器圖示,再該列動態(道具<水柱<可推箱/水球/陷阱/
     * 飛鏢/腳印<人物)。動態列段=floor((底邊-1)/40),對應原版
     * 清單A/B以m_nY<=39+40y逐列釋放。下方列物件因此蓋住
     * 上方水球/人物/花/柱頂球的下緣(下面往上蓋住)。 */
    setupPasser55(); scannerList55.length = 0;
    ctx.save(); /* R55 裁切放寬至canvas溢出邊距:邊界人物耳朵/高物件可超出地圖框
     * (原版blit無地圖矩形clip證據,僅螢幕邊界;R41左右clip切左耳,本輪推翻) */
    ctx.beginPath(); ctx.rect(-GAME_PAD_L, -GAME_PAD_T,
      COLS * TILE + GAME_PAD_L + GAME_PAD_R,
      ROWS * TILE + GAME_PAD_T + GAME_PAD_B); ctx.clip();
    function drawDynamic55(d) {
      /* R68 每種動態畫完重繪遮擋群蓋住重疊部分(見occlude68) */
      if (d.kind === 'item') { drawItem25(d.it);
        occlude68(d.it.gx * TILE + 20, (d.it.gy + 1) * TILE - 1,
          d.it.gx * TILE, d.it.gy * TILE - 27, 41, 68); return; }
      if (d.kind === 'splash') { drawSplashTile25(d.s, d.t);
        occlude68(d.t.x * TILE + 20, (d.t.y + 1) * TILE - 1,
          d.t.x * TILE - 1, d.t.y * TILE - 1, TILE + 2, TILE + 2); return; }
      if (d.kind === 'hazard') { drawHazard25(d.h);
        occlude68(d.h.gx * TILE + 20, (d.h.gy + 1) * TILE - 1,
          d.h.gx * TILE, d.h.gy * TILE, TILE, TILE); return; }
      if (d.kind === 'balloon') { drawBalloon25(d.b);
        occlude68(d.b.gx * TILE + 20, (d.b.gy + 1) * TILE - 1,
          d.b.gx * TILE - 3, d.b.gy * TILE - 10, 46, 50); return; }
      if (d.kind === 'dart') { drawDart25(d.d);
        occlude68(d.d.x, d.d.y + 14, d.d.x - 20, d.d.y - 20, 40, 40); return; }
      if (d.kind === 'footprint') { drawFootprint25(d.fp);
        occlude68(d.fp.x, d.fp.y + 8, d.fp.x - 30, d.fp.y - 12, 60, 40); return; }
      if (d.kind === 'movable50') {
        var mbd50 = d.mb50, mimg50 = mbd50 && cellImage(mbd50.object);
        if (mbd50 && mimg50) { var ma56 = OBJ_OXOY56[mbd50.object];
          if (ma56) ctx.drawImage(mimg50, mbd50.px - ma56[0], mbd50.py + 39 - ma56[1]); /* R56 原版錨點 */
          else drawSprite(mimg50, mbd50.px + 20, mbd50.py + TILE, mimg50.naturalWidth || TILE); }
        if (mbd50) occlude68(mbd50.px + 20, mbd50.py + 39,
          mbd50.px - 4, mbd50.py - 8, 48, 48);
        return;
      }
      var e = d.e;
      /* R68 人物不整體隱藏,改畫完由occlude68重繪房子蓋住
       * (使用者指定適配;原版0x48fa80整人不畫,揭露不同)。 */
      /* R37 SelfIndicator改頭頂繪製(原位置腳下被遮,頭頂為圖面推定) */
      /* 推定補幀 Shadow 依狀態切幀（逐幀用途未證實）：幽靈007/008 輪替、
       * 死亡009、被困001 環影、坐騎003 寬影、脫困/無敵004-006 輪替、
       * 偽裝012 小影、一般000 */
      /* R37 影子frame000原生57x68同錨點alpha0x80(Fx0x406f30);狀態猜幀移除待shadow-id */
      var shadow = frameImage('Shadow/Shadow', 0);
      if (shadow) { ctx.globalAlpha = 0.5;
        ctx.drawImage(shadow, e.x - 28, e.y - 47);
        ctx.globalAlpha = 1; }
      if (e.ride && RIDE_TYPES[e.ride]) { /* R14 OT Move/Stop/Boost 幀序 */
        var rideImg = e.rideAnim ? e.rideAnim.image() : null;
        if (!rideImg) {
          var rideDir = e.dir[0].toUpperCase() + e.dir.slice(1);
          rideImg = frameImage('Ship/' + RIDE_TYPES[e.ride] + '-' + rideDir, 0);
        }
        if (rideImg) drawSprite(rideImg, e.x, e.y + 24, 56);
      }
      if (e.camo > 0) ctx.globalAlpha = e.isPlayer ? 0.45 : 0.15;
      /* R23 B ItemHollow subtype7 本人alpha0x80透明 (Fx繪製分支,
       * timer+0x150=500tick=15s); 穿牆/免疫查不到不加。 */
      /* R49 Hollow(subtype7,+0x150=500tick)/Diver(subtype17,+0x180=500tick)
       * 繪製分支證實(0x48b0a0等):同隊alpha0x80,異隊走替代繪製0x50bb90
       * (像素語意未解,單機以不畫本體近似,推定揭露);Diver僅未騎乘且所在格
       * 物件+0x70!=0時同分支(+0x70語意推定水道格,沿用cells40.water)。
       * AI是否忽略hollow目標無證據,不改AI。 */
      var tile49 = tileOf(e);
      /* R50 Diver水格=地面values[9]=1(Tile07 Tile00/Tile01,ground+0x70
       * 0x49d57e);舊版誤用Waterway(v9=0且A硬阻擋根本站不上) */
      var cell49 = mapData.grid[tile49.y] && mapData.grid[tile49.y][tile49.x];
      var invis49 = e.hollow7 > 0 || (e.diver > 0 && !e.ride && cell49 &&
        (cell49.floor === 'Tile07_Ground/Tile00' ||
         cell49.floor === 'Tile07_Ground/Tile01'));
      var hideBody49 = invis49 && player && e.team !== player.team;
      if (invis49 && !hideBody49) ctx.globalAlpha = Math.min(ctx.globalAlpha, 0.5);
      if (e.invuln > 0 && Math.floor(elapsed * 12) % 2 === 0) ctx.globalAlpha = 0.45;
      /* 多圖層疊加：LayerStatic + LayerAdjust */
      if (e.ghost > 0 && e.ghostAnim && e.ghostAnim.current) {
        var gimg = e.ghostAnim.image();
        if (gimg) drawSprite(gimg, e.x, e.y + 20, 74); /* R52 B Ghost原生74x103(frames.json) */
        ctx.globalAlpha = 1;
        return;
      }
      var layers = hideBody49 ? [] : e.anim.images();
      if (!layers.length && !hideBody49)
        layers = [frameImage(e.charKey + '-Walk' + e.dir[0].toUpperCase() + e.dir.slice(1), 0)];
      var drew = hideBody49; /* R49 異隊隱形不畫本體/不落fallback圓,僅保留影子 */
      layers.forEach(function (img, li) {
        /* R40 每人染色結果快取:同幀圖+同隊色不重查 WeakMap/組鍵;
         * dyedCanvas 回傳原圖(未載入)時不快取,載入後可補染。 */
        var di = img;
        if (li === 1 && layers.length > 1) {
          var ti40 = teamColorIdx(e);
          if (e._dye40Img === img && e._dye40Idx === ti40) di = e._dye40Canvas;
          else { di = dyedCanvas(img, ti40);
            if (di !== img || !ti40) { e._dye40Img = img;
              e._dye40Idx = ti40; e._dye40Canvas = di; } }
        }
        var dw=di&&(di.naturalWidth||di.width), dh=di&&(di.naturalHeight||di.height); /* R38 染色層為canvas無naturalWidth,補width後備,非0隊人物不再缺層 */
        if (dw && dh) { ctx.drawImage(di, e.x - 28, e.y + 21 - dh); drew = true; } }); /* R37 原生57x68 ox8 oy66 */
      /* R29 已裝備chacc/emot遊戲內顯示(原版CharDecoSet在玩家物件§1.4;圖示疊圖單機替代) */
      if (e.isPlayer && e.alive && !hideBody49) {
        ['chacc'].forEach(function(cat29, ci29){ /* R46 表情只在準備名片,遊戲內不畫 */
          var g29 = equippedGood(cat29); if (!g29) return;
          var im29 = frameImage(g29.img, 0); /* R29 */
          if (im29) ctx.drawImage(im29, e.x + 8, e.y - 58 + ci29 * 26, 24, 24);
        });
      }
      if (!drew) {
        ctx.fillStyle = e.isPlayer ? '#ff8c1a' : '#3a7bd5';
        ctx.beginPath(); ctx.arc(e.x, e.y - 8, 16, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      /* First（擊殺領先）/FinalFlag（剩1敵）特效，觸發條件推定 */
      var killLeader = drawLeader;
      if (e.alive && e === killLeader && (e.kills || 0) > 0) {
        var firstImg = frameImage('Game/FirstFlag', Math.floor(elapsed / 0.12) % 4); /* R50 D OT FirstPlaceFlag sprite=FirstFlag delay4tick */
        if (firstImg) drawSprite(firstImg, e.x, e.y - 34, 41); /* R50 D 原生41x65 */
      }
      if (e.alive && !e.isPlayer && drawAliveEnemies === 1) {
        var finalImg = frameImage('Game/FinalFlag', Math.floor(elapsed / 0.12) % 4); /* R50 D OT FinalFlag delay4tick */
        if (finalImg) drawSprite(finalImg, e.x + 22, e.y - 30, 41); /* R50 D 原生41x65 */
      }
      if (e.trapped > 0) {
        var bubble = e.bubbleAnim.image() || frameImage('Bomb/Bubble00', 0);
        /* EVIDENCE9 泡泡 alpha：state0 tick<=150 為128/256，之後 min(256,128+110*(t-150)/50) */
        var btick = e.trappedTick || 0;
        ctx.globalAlpha = btick <= 150 ? 128 / 256
          : Math.min(256, 128 + 110 * (btick - 150) / 50) / 256;
        if (bubble) drawSprite(bubble, e.x, e.y + 20, 72); /* R52 B Bubble00原生72x72 oy65(frames.json) */
        ctx.globalAlpha = 1;
/* 被困紅色倒數條為自創 HUD，第四輪移除；泡泡動畫表示被困 */
      }
      /* R68 人物遮擋:被困(原版31-34例外)/ghost/dying不蓋;
       * 自標箭頭在遮擋後畫,玩家知道躲藏位置(追加揭露) */
      if (e.alive && e.trapped <= 0 && !(e.ghost > 0) && !(e.dying > 0))
        occlude68(e.x, e.y + 19, e.x - 28, e.y - 47, 57, 68);
      if (e.isPlayer && e.alive && !(e.ghost > 0)) {
        var indSeq68 = [0,1,2,3,4,5,6,7,8,7,6,5,4,3,2,1,0];
        var indF68 = indSeq68[Math.floor(elapsed / 0.09) % 17];
        var ind68 = frameImage(e === player2 ?
          'Game/SelfIndicator01' : 'Game/SelfIndicator00', indF68) ||
          frameImage('Game/SelfIndicator', indF68);
        if (ind68) ctx.drawImage(ind68, e.x - 15, e.y - 88);
      }
    }
    drawList40.sort(function (a, b) {
      return (Math.floor((a.y - 1) / TILE) - Math.floor((b.y - 1) / TILE)) ||
        (a.pri - b.pri) || (a.y - b.y); });
    var oi55 = 0, di55 = 0;
    for (var row55 = -1; row55 <= ROWS; row55++) {
      while (oi55 < cells40.objects.length &&
             cells40.objects[oi55].y === row55)
        drawObjectEnt55(cells40.objects[oi55++]);
      scannerList55.forEach(function (sc) {
        if (sc.gy !== row55) return;
        var simg = frameImage(sc.sprite, 0);
        if (simg) { ctx.globalAlpha = 0.75;
          drawSprite(simg, sc.gx * TILE + 20, (sc.gy + 1) * TILE, 26);
          ctx.globalAlpha = 1; }
      });
      while (di55 < drawList40.length &&
             Math.floor((drawList40[di55].y - 1) / TILE) <= row55)
        drawDynamic55(drawList40[di55++]);
    }
    balloons.forEach(function (b) { /* R25 空中水球晚期層 Fx 0x413f1e */
      if (b.airT > 0 && b.airTo) drawBalloon25(b); });
    entities.forEach(function (e) { /* R14 ExpLive/ExpKill 泡泡爆裂可達 */
      if (e.bubbleFx) { var bf = e.bubbleAnim.image();
        if (bf) { ctx.globalAlpha = 196 / 256; /* R52 B ExpLive/ExpKill alpha0xc4(0x4840f0) */
          drawSprite(bf, e.x, e.y + 20, 72); ctx.globalAlpha = 1;
          occlude68(e.x, e.y + 19, e.x - 36, e.y - 52, 72, 72); } }
    });
    effects.forEach(function (fx) {
      if (fx.anim) {
        var aimg = fx.anim.image();
        if (aimg) drawSprite(aimg, fx.x, fx.y, TILE);
        occlude68(fx.x, fx.y - 1, fx.x - 24, fx.y - 48, 48, 48); /* R68 Broken等特效被房子蓋 */
        return;
      }
      var img = fx.frames ? frameImage(fx.sprite, fx.frames[Math.min(fx.frames.length - 1, Math.floor(fx.t / 0.03))]) : frameImage(fx.sprite, fx.kind50 === 'nice' ? 0 : Math.min(21, Math.floor(fx.t / 0.03))) || frameImage(fx.sprite, 0); /* R50 CoinEffImg22幀逐tick;R52 B SmallNice單幀(frames.json) */
      var fxY50 = fx.y + 16;
      if (fx.kind50 === 'coin') { var ct50 = Math.floor(fx.t / 0.03), cq50 = 4 - Math.floor(ct50 / 2); fxY50 = fx.y - 67 + 2 * cq50 * cq50 + 16; } /* R50 拋物線y=base-0x43+2*(4-(t>>1))^2(0x47bed9) */
      if (img) drawSprite(img, fx.x, fxY50, fx.kind50 === 'coin' ? 13 : fx.kind50 === 'nice' ? 27 : 34); /* R52 B 原生寬CoinEffImg13/SmallNice27(frames.json) */
      occlude68(fx.x, fx.y - 1, fx.x - 24, fxY50 - 40, 48, 56); /* R68 Coin/Nice被房子蓋 */
    });
    passerUsed40.forEach(function (pi40) { passer40[pi40] = null; });
    ctx.restore(); /* R41-A */
    if (bats49 && bats49.length) { /* R49 原版舞台座標(800x600)換算畫布本地:扣地圖原點 */
      var batOx49 = 20 + (15 - COLS) * 20, batOy49 = 40 + (13 - ROWS) * 20;
      bats49.forEach(function (bt49, bi49) {
        var bimg49 = frameImage('Game/Bat00', Math.floor(batTick49 / 2) % 4); /* R50 OT Game/Bat delay2,同群同步 */
        if (bimg49 && bimg49.naturalWidth)
          ctx.drawImage(bimg49, bt49.x - batOx49, bt49.y - batOy49);
      });
    }
    drawAirplane(ctx);
  }
  function levelIcon(e) {
    var lv = Math.min(7, Math.max(0, e.isPlayer ? wins :
      Math.floor((e.aiLevel || 16) / 4))); /* R41-A */
    return 'extracted/image/Fx/Item/LevelIcon00' + lv + '_frames/frame_000.webp';
  }
  /* R24 C5 等級圖示 LevelIcons 三層合成 17x15 (Fx 0x42e2c0/0x42e5a0);
   * 等級值伺服器資料,單機以 wins/aiLevel 推算揭露 */
  function levelIconsHtml(e, cls) {
    var level = e.isPlayer ? playerLevel48() : 1; /* R48 AI不以練習等級冒充階級,固定1級揭露 */
    return '<span class="' + cls + '">' + levelIconFrames(level).map(function (f) {
      return '<img alt="" ' + imgAttr('extracted/image/Cx/Etc/LevelIcons_frames/frame_' +
        pad(f) + '.webp') + ' onerror="this.remove()">';
    }).join('') + '</span>';
  }
  function buildSidePanel() {
    var box = $('side-players');
    if (!box) return;
    /* R23 C/G 側欄: 列(660,69+43i)表0x574250,肖像42x31,Handle(660,rowY)
     * 0x4437ef,等級圖示(707,rowY+1)0x4435f9,名字(704,rowY+21)0x44366f。
     * 排名牌僅mode1(0x443801)一般模式不顯示;First/Captain旗屬場上
     * 標記非側欄(C包),移除側欄旗幟與名次牌(H多餘提示)。 */
    box.innerHTML = entities.map(function (e, i) {
      return '<div class="side-player' + (e.alive ? '' : ' dead') +
        '" style="top:' + ((69 + 43 * i) / 6) + '%">' +
        portraitLayersHtml(e, 'side-portrait') +
        '<img class="portrait-handle" alt="" ' + imgAttr('extracted/image/Fx/Etc/PortraitHandle_frames/frame_000.webp') + ' onerror="this.remove()">' +
        levelIconsHtml(e, 'level') +
         '<span class="side-name">' + escHtml(String(e.name).slice(0, 12)) + '</span>' +
        '</div>';
    }).join('');
    applyTeamDye(box);
  }
  function abilityIcons(e) {
    if (!e) return '';
    var list = [];
    if (e.kick) list.push(['Item/Shoe', '']);
    if (e.spanner) list.push(['Item/Spanner', e.spanner]);
    if (e.pin) list.push(['Item/Pushpin', e.pin]);
    if (e.can) list.push(['Item/Can', e.can]);
    if (e.motor) list.push(['Item/Motor', e.motor]);
    if (e.glove) list.push(['Item/Punch', '']);
    if (e.remote) list.push(['Item/RadioBomb', e.remote]);
    if (e.hollow) list.push(['Item/Hollow', '']);
    if (e.scanner > 0) list.push(['Item/Scanner', Math.ceil(e.scanner)]);
    if (e.diver > 0) list.push(['Item/Swimming', Math.ceil(e.diver)]);
    if (e.camo > 0) list.push(['Item/Mask', Math.ceil(e.camo)]);
    if (e.ride) list.push(['Item/' + (RIDE_TYPES[e.ride] || 'Turtle0'), '']);
    if (e.needle) list.push(['Item/Niddle', e.needle]);
    if (e.oxygen) list.push(['Item/Oxygen', e.oxygen]);
    if (e.shield) list.push(['Item/Shield', e.shield]);
    if (e.banana) list.push(['Item/Banana00', e.banana]);
    if (e.bond) list.push(['Item/Bond', e.bond]);
    if (e.potion) list.push(['Item/Potion', e.potion]);
    if (e.dart) list.push(['Item/Dart', e.dart]);
    if (e.spring) list.push(['Item/Spring', e.spring]);
    if (e.drill) list.push(['Item/Drill', e.drill]);
    return list.slice(0, 12).map(function (a) { /* A11-105 限12 */
      return '<span class="ab"><img alt="" ' + imgAttr('extracted/image/Fx/' + a[0] +
        '_frames/frame_000.webp') + ' onerror="this.remove()">' +
        (a[1] === '' ? '' : '<span>' + a[1] + '</span>') + '</span>';
    }).join('');
  }
  /* Gauge 完整公式（EVIDENCE7 F7-01~04，Fx 0x48b5a0）：錨點一般(662,524)、
   * 特殊單人(666,528)、另一側(726,524)；數字底圖 GaugeImg frame_012 在
   * (662,512)/(719,498)，數量 min(count,99) 在 +14；切換動畫 a=21→0→-21，
   * 每幀 a=int(a*0.7)，舊圖 x=ebx+36-36a/53 等（見 updateGauge） */
  function gaugeCurrent() {
    if (!player || !player.alive) return null;
    /* R71 最後拾取覆寫優先(原版0x48de20):吃鑽頭/彈簧顯示x03,
     * 不再被固定優先序遮蔽;被困針/氧氣安全優先保留(單機揭露)。 */
    if (player.trapped <= 0 && player.gauge71) {
      var gk71 = Object.keys(GAUGE71).filter(function (k) {
        return GAUGE71[k][0] === player.gauge71; })[0];
      if (gk71 && player[player.gauge71] > 0)
        return { type: 1, sprite: GAUGE71[gk71][1],
          count: player[player.gauge71] };
    }
    var u = currentUsable(player); /* A11-092 與 useItem 同一選擇 */
    if (u) return { type: 1, sprite: u.sprite, count: u.count };
    /* R71 商店帶入鑽頭/彈簧無拾取登記時fallback顯示(原版庫存層mode2揭露) */
    if (player.trapped <= 0 && player.drill > 0)
      return { type: 1, sprite: 'Item/Drill', count: player.drill };
    if (player.trapped <= 0 && player.spring > 0)
      return { type: 1, sprite: 'Item/Spring', count: player.spring };
    if (player.ride && player.trapped <= 0)
      return { type: 2, sprite: 'Item/' +
        (RIDE_TYPES[player.ride] || 'Turtle0'),
        count: Math.ceil((player.fuel || 0) / 68) || player.rideHp || 1 }; /* R50 tick換算顯示(680=10) */
    return null;
  }
  /* R40 HUD DOM 最小寫入:元素快取+style/class 只在變更時寫。
   * 舊版 updateGauge 每幀對多個元素各寫4個 style 屬性與
   * classList,觸發 style recalc/layout 失效,即使值未變。 */
  var elCache40 = {};
  function gel40(id) {
    var el = elCache40[id];
    if (el && el.isConnected) return el;
    el = $(id); if (el) elCache40[id] = el;
    return el;
  }
  function setGaugeStyle40(el, x, y, w, h) {
    var sty = (x / 8) + '%|' + (y / 6) + '%|' + (w / 8) + '|' + (h / 8);
    if (el._gsty40 === sty) return;
    el._gsty40 = sty;
    el.style.left = (x / 8) + '%'; el.style.top = (y / 6) + '%';
    el.style.width = (w / 8) + 'cqw'; el.style.height = (h / 8) + 'cqw';
  }
  function setHidden40(el, hidden) {
    if (el.classList.contains('hidden') !== hidden)
      el.classList.toggle('hidden', hidden);
  }
  function setGaugeImg(id, sprite, x, y, w, h) {
    var el = gel40(id); if (!el) return;
    if (!sprite) { setHidden40(el, true); return; }
    setHidden40(el, false);
    var src = 'extracted/image/Fx/' + sprite + '_frames/frame_000.webp';
    if (el.dataset.src !== src) { el.dataset.src = src; setImgSrc(el, src); } /* A11-106 alias */
    setGaugeStyle40(el, x, y, w, h);
  }
  /* 推定補幀 GaugeImg 001-011/013-016 + GaugeBg 001：油量/威力條
   * （005=2P油量表、006=1P油量表、000=MY POWER 既有、003 漸層條、
   * 001/002 刻度、004 剩餘個數、007-016 數字0-9；逐幀用途未證實） */
  function setGaugeBox(id, src, x, y, w, h) {
    var el = gel40(id); if (!el) return null;
    if (!src) { setHidden40(el, true); return el; }
    setHidden40(el, false);
    if (el.dataset.src !== src) { el.dataset.src = src; setImgSrc(el, src); }
    setGaugeStyle40(el, x, y, w, h);
    return el;
  }
  function updatePowerGauge() {
    /* R23 C Gauge整組僅mode1專用(Fx 0x443d72),一般模式不顯示;
     * 側欄推定power條/標籤/tick無原版證據,移除(H)。 */
    var on = false;
    if (!on) {
      /* R40 整組停用狀態只寫一次,不每幀重複 DOM 寫入 */
      if (!updatePowerGauge._hidden40) {
        updatePowerGauge._hidden40 = 1;
        setGaugeBox('gauge-power', null); setGaugeBox('gauge-tick', null);
        setGaugeBox('gauge-bg', null);
        var bw0 = gel40('gauge-bar-wrap'); if (bw0) setHidden40(bw0, true);
      }
      return;
    }
    /* R21 B3.3 本機Gauge底板座標證實 GaugeBg frame1 (21,492)176x69
     * (Fx 0x4945e0 表0x575cd8),但整組條/數字語意未證實,單獨顯示
     * 遮擋地圖/聊天(截圖實測),故不啟用,列未解;power條維持推定揭露。 */
    setGaugeBox('gauge-bg', null);
    var riding = !!player.ride;
    var frac = riding
      ? (player.ride === 'kart' ? (player.fuel || 0) / 680 /* R50 燃料tick/680 */
        : (player.rideHp > 0 ? 1 : 0)) /* A11-106 rideHp 上限1 */
      : (player.power || 1) / Math.max(1, player.maxPower || 9);
    frac = Math.max(0.02, Math.min(1, frac));
    var labelF = riding ? (mode === '2p' ? 5 : 6) : 0;
    setGaugeBox('gauge-power',
      'extracted/image/Fx/Game/GaugeImg_frames/frame_' + pad(labelF) + '.webp',
      662, 486, 128, 17);
    var bw = $('gauge-bar-wrap');
    if (bw) {
      bw.classList.remove('hidden');
      bw.style.left = (706 / 8) + '%'; bw.style.top = (490 / 6) + '%';
      bw.style.width = (80 * frac / 8) + 'cqw';
      bw.style.height = (10 / 8) + 'cqw';
    }
    setGaugeBox('gauge-tick',
      'extracted/image/Fx/Game/GaugeImg_frames/frame_' +
      pad(frac < 0.3 ? 2 : 1) + '.webp',
      706 + 80 * frac - 1, 490, 2, 10);
  }
  /* R39 道具框灰塊:ItemBox00/01 圖內含灰色空槽(00:(11,22)57x50;
   * 01:雙槽(7,18)/(71,18)57x50),使用者回報為異常灰塊。保留原框/
   * 1P2P標籤,僅將灰槽填回框底色#63aeff,道具圖示仍疊於其上。 */
  var itemBoxFrameCache39 = {};
  function setItemBoxFrame39(ibf, ibSrc) {
    var cached = itemBoxFrameCache39[ibSrc];
    if (cached) { ibf.src = cached; return; }
    var im = new Image();
    im.onload = function () {
      try {
        var cv = document.createElement('canvas');
        cv.width = im.naturalWidth; cv.height = im.naturalHeight;
        var cx = cv.getContext('2d');
        cx.drawImage(im, 0, 0);
        cx.fillStyle = '#63aeff';
        if (/ItemBox01/.test(ibSrc)) {
          cx.fillRect(5, 16, 61, 54); cx.fillRect(69, 16, 61, 54);
        } else cx.fillRect(9, 20, 61, 54); /* 含灰槽邊框線一併填平 */
        var url = cv.toDataURL();
        itemBoxFrameCache39[ibSrc] = url;
        if (ibf.dataset.src === ibSrc) ibf.src = url;
      } catch (e) { setImgSrc(ibf, ibSrc); }
    };
    im.onerror = function () { setImgSrc(ibf, ibSrc); };
    setImgSrc(im, ibSrc);
    if (im.complete && im.naturalWidth) im.onload();
  }
  var gaugeSig40 = null; /* R40 updateGauge 無變更早退簽名 */
  function updateGauge() {
    updatePowerGauge();
    var ibf = gel40('itembox-frame'); /* R23 G1-8 ItemBox00/01(647,439) Fx 0x443a47 */
    if (ibf) { var ibSrc = 'extracted/image/Fx/Game/ItemBox' +
      (mode === '2p' ? '01' : '00') + '_frames/frame_000.webp';
      if (ibf.dataset.src !== ibSrc) { ibf.dataset.src = ibSrc;
        setItemBoxFrame39(ibf, ibSrc); } }
    var cur = gaugeCurrent();
    var playerCount40 = 0;
    entities.forEach(function (e) { if (e.isPlayer) playerCount40++; });
    var special = mode === '1p' && playerCount40 === 1;
    /* R40 簽名未變且無切換動畫(gauge.a/old)時 DOM 已是目標狀態,
     * 整段早退;動畫期間(a!=0)照常逐幀更新與衰減。 */
    var sig40 = mode + '|' + (special ? 1 : 0) + '|' +
      (cur ? cur.sprite + '|' + cur.count + '|' + cur.type : '');
    if (sig40 === gaugeSig40 && !gauge.a && !gauge.old) return;
    gaugeSig40 = sig40;
    var ebx = special ? 666 : (mode === '2p' ? 726 : 662);
    var edi = (special ? 528 : 524) - 66; /* R23 G1-8 道具圖示frame oy66,錨點(662,524)上緣458 */
    var x2 = special ? 719 : ebx, y2 = special ? 498 : 512;
    if (!cur || !cur.count) {
      gauge.cur = ''; gauge.a = 0;
      setGaugeImg('gauge-old', null); setGaugeImg('gauge-new', null);
      setGaugeImg('gauge-num-bg', null); /* gauge-bg為本機底板,不在此清 */
      var gn0 = gel40('gauge-num'); if (gn0) setHidden40(gn0, true);
      return;
    }
    if (gauge.cur && gauge.cur !== cur.sprite) {
      gauge.old = gauge.cur;
      if (!gauge.a) gauge.a = 21;
    }
    gauge.cur = cur.sprite; gauge.count = cur.count; gauge.type = cur.type;
    var a = gauge.a;
    if (gauge.old && a > 0) {
      setGaugeImg('gauge-old', gauge.old, ebx + 36 - 36 * a / 53,
        edi - 10 + 10 * a / 53, 28 * a / 53 + 14, 46 * a / 53 + 23);
      setGaugeImg('gauge-new', cur.sprite, ebx + 21 * a / 53,
        edi - 34 * a / 53, 42 - 42 * a / 53, 69 - 69 * a / 53);
    } else if (gauge.old && a <= 0) {
      setGaugeImg('gauge-old', gauge.old, ebx + 36, edi - 10, 14, 23);
      setGaugeImg('gauge-new', cur.sprite, ebx, edi, 42, 69);
      gauge.old = '';
    } else if (a < 0) {
      setGaugeImg('gauge-old', null);
      setGaugeImg('gauge-new', cur.sprite, ebx - 36 * a / 53,
        edi + 10 * a / 53, 28 * a / 53 + 42, 46 * a / 53 + 69);
    } else {
      setGaugeImg('gauge-old', null);
      setGaugeImg('gauge-new', cur.sprite, ebx, edi, 42, 69);
    }
    /* 推定補幀：GaugeBg 底板（000 一般/001 雙人鏡像，推定）+
     * GaugeImg 004 剩餘個數標籤 + 007-016 數字字形顯示數量（上限99；
     * frame_012 即數字5，改由字形序列顯示；坐騎型別byte3跳過條件未對應） */
    /* R21 B3.2 移除推定附加: 側欄gauge-bg底板與gauge-num-bg frame004
     * 無原版證據(原版(x2,y2)畫frame12、frame004在下方Gauge),不再顯示 */
    setGaugeImg('gauge-num-bg', null);
    var gn = gel40('gauge-num');
    if (gn) {
      setHidden40(gn, false);
      var cntStr = ('0' + Math.min(cur.count, 99)).slice(-2); /* R71 原版數量xNN兩位(0x48ba6f) */
      if (gn.dataset.cnt !== cntStr) {
        gn.dataset.cnt = cntStr;
        gn.setAttribute('aria-label', cntStr);
        /* R23 G1-8 數量ResultImg frame12 x+(676,512)數字14x11 Fx 0x48ba6f */
        gn.innerHTML = '<img alt="x" ' + imgAttr('extracted/image/Fx/Game/ResultImg_frames/frame_012.webp') + '>' +
          cntStr.split('').map(function (ch) {
          return '<img alt="' + ch +
            '" ' + imgAttr('extracted/image/Fx/Game/ResultImg_frames/frame_' +
            pad(parseInt(ch, 10)) + '.webp') + '>';
        }).join('');
      }
      var gnSty40 = x2 + '|' + y2; /* R40 位置未變不寫 style */
      if (gn._gsty40 !== gnSty40) { gn._gsty40 = gnSty40;
        gn.style.left = (x2 / 8) + '%'; gn.style.top = (y2 / 6) + '%'; } /* x圖662+數字676 */
    }
    if (gauge.a !== 0 && performance.now() - (gauge.lastDecay || 0) >= 16) {
      gauge.lastDecay = performance.now(); /* R14 幀率無關衰減 */
      gauge.a = Math.trunc(gauge.a * 0.7);
      if (gauge.a === 0 && gauge.old) gauge.a = -21;
      else if (gauge.a === 0 && a > 0) gauge.a = -21;
    }
  }
  var hudCache = '';
  function updateHud() {
    var t = Math.max(0, Math.ceil(timeLeft));
    /* R39 Timer原版分鐘亦2位補零(0x50e6d0補零抑制旗標=0):03:00;
     * 舊版只畫1位分,冒號(背景烘焙)前空一格成「3 :00」。 */
    var text = ('0' + Math.floor(t / 60)).slice(-2) + ':' +
      ('0' + t % 60).slice(-2);
    /* R54 hudKey 改迴圈計數+字串串接,不每幀配置 filter 陣列/欄位陣列 */
    var alive54 = 0, remote54 = 0, hi54;
    for (hi54 = 0; hi54 < entities.length; hi54++)
      if (entities[hi54].alive) alive54++;
    for (hi54 = 0; hi54 < balloons.length; hi54++)
      if (balloons[hi54].remote && balloons[hi54].owner === player) remote54++;
    var hudKey = alive54 + '|' + remote54 + '|' + (player ?
      player.maxBalloons + ',' + player.power + ',' + player.speedLv + ',' +
      player.needle + ',' + player.shield + ',' + player.dart + ',' +
      player.trapItem + ',' + player.banana + ',' + player.glove + ',' +
      player.kick + ',' + player.spanner + ',' + player.pin + ',' +
      player.spring + ',' + player.drill + ',' + player.remote + ',' +
      Math.ceil(player.camo) + ',' + Math.ceil(player.hollow) + ',' +
      player.ride + ',' + player.coins + ',' + player.motor + ',' +
      player.can + ',' + Math.ceil(player.diver || 0) + ',' + player.bond +
      ',' + player.oxygen + ',' + player.potion + ',' + player.nitro + ',' +
      (player.trapped > 0) + ',' + Math.ceil(player.scanner || 0) + ',' +
      (player2 ? player2.alive + ',' + (player2.trapped > 0) + ',' +
        player2.needle + ',' + player2.oxygen + ',' + (player2.kills || 0)
        : '') + ',' + Math.ceil(player.fuel || 0) : '');
    var st0 = gel40('side-time'); /* R40 */
    if (st0 && st0.dataset.t !== text) {
      st0.dataset.t = text;
      var parts = text.split(':');
      var dig = function (str) { return str.split('').map(function (ch) {
        return '<img alt="' + ch + '" ' + imgAttr('extracted/image/Fx/Game/Timer_frames/frame_' +
          pad(parseInt(ch, 10)) + '.webp') + '>'; }).join(''); };
      st0.innerHTML = '<span class="t-min">' + dig(parts[0]) + '</span>' +
        '<span class="t-sec">' + dig(parts[1]) + '</span>';
    }
    updateGauge();
    var gc10 = gaugeCurrent();
    var itemBtn = gel40('btn-item-touch'); /* R40 */
    if (itemBtn) {
      var iimg = itemBtn._img40 || (itemBtn._img40 =
        itemBtn.querySelector('img'));
      var wantSrc = 'extracted/image/Fx/' +
        (gc10 ? gc10.sprite : 'Item/Pushpin') + '_frames/frame_000.webp';
      if (iimg && iimg.dataset.src !== wantSrc) {
        iimg.dataset.src = wantSrc; setImgSrc(iimg, wantSrc); }
    }
    var gsBtn = gel40('btn-game-shop'); /* R40 */
    if (gsBtn) {
      var playing10 = state === 'playing';
      if (gsBtn.dataset.playing !== String(playing10)) { /* A11-107 變更才寫 */
        gsBtn.dataset.playing = String(playing10);
        gsBtn.classList.toggle('disabled-btn', playing10);
        var gsImg = gsBtn.querySelector('img[data-sprite]');
        if (gsImg) setImgSrc(gsImg, 'extracted/image/' + gsImg.dataset.sprite +
          '_frames/frame_' + (playing10 ? '002' : '000') + '.webp');
      }
    }
    /* M04 ItemBox 動畫獨立低頻更新，不受 hudCache 凍結 */
    var ibFrame = Math.floor(elapsed * 2) % 5;
    if (updateHud._ib !== ibFrame) {
      updateHud._ib = ibFrame;
      document.querySelectorAll('#side-items .itembox > img:first-child').forEach(function (im) {
        setImgSrc(im, 'extracted/image/Fx/Etc/ItemBox_frames/frame_' + pad(ibFrame) + '.webp'); });
      document.querySelectorAll('#side-items .itembox-cursor').forEach(function (im) {
        setImgSrc(im, 'extracted/image/Fx/Etc/ItemBoxCursor_frames/frame_' + pad(ibFrame % 2) + '.webp'); });
    }
    if (hudKey === hudCache) return;
    hudCache = hudKey;
    if (player) {
      var ico = function (sprite, n) {
        return n ? '<span class="ab"><img alt="" ' + imgAttr('extracted/image/Fx/' + sprite +
          '_frames/frame_000.webp') + ' onerror="this.remove()"><span>' + n + '</span></span>' : '';
      };
      /* R30 證據(round30_evidence/ITEMBOX_EVIDENCE.md):原版側欄只有
       * ItemBox單槽+當前道具+xNN(Fx 0x443a47/0x48b5a0),無逐種道具列/
       * 能力列/Etc ItemBox灰格;舊兩列疊框為破版根源,移除渲染。 */
      $('side-items').innerHTML = '';
      var tb = function (id, on) { var el = $(id); if (el) el.classList.toggle('disabled', !on); };
    tb('btn-item-touch', !!(player.bond || player.banana || player.trapItem ||
      player.potion || player.dart || player.pin || player.remote ||
      player.spanner || player.motor || player.can ||
      (player.trapped > 0 && (player.needle || player.oxygen))));
    tb('btn-throw-touch', !!player.glove);
    tb('btn-detonate-touch', balloons.some(function (b) { return b.remote && b.owner === player; }));
    tb('btn-spring-touch', !!(player.spring || player.drill));
    var spLab = $('spring-label');
    if (spLab) { /* A12-001 標籤依持有道具,不裁切 */
      var spText = player.drill && !player.spring ? '鑽頭'
        : player.spring && !player.drill ? '彈簧' : '彈簧鑽頭';
      if (spLab.textContent !== spText) spLab.textContent = spText;
      var spBtn = $('btn-spring-touch');
      if (spBtn) spBtn.setAttribute('aria-label', spText);
    }
    var ab = $('side-abilities');
      if (ab) ab.innerHTML = ''; /* R30 同上:原版無能力圖示列 */
    }
  }

  /* ---------- 流程 ---------- */
  var preloadedScreens = {}; var stageBgDone39 = {}; /* R39 */
  function show(id) {
    if (id !== 'screen-shop' && buyAllArmed) {
      buyAllArmed = false; clearTimeout(buyAllTimer); /* M15 離開商店清 armed */
    }
    document.querySelectorAll('.chat-balloon-dyn').forEach(function (b) {
      b.classList.add('hidden'); });
    screen = id;
    if (id === 'screen-prepare') { /* R41-A PLAY41#15 回準備清上一場殘留,準備頁不讀舊對局狀態 */
      spectateMode = false; elapsed = 0; entities = [];
      player = null; player2 = null;
      balloons = []; splashes = []; items = []; hazards = []; darts = [];
      effects = []; footprints = []; pendingOpen46 = []; timeLeft = timeLimit;
      roundKills = 0; hurryPlayed = false; roundTrapped = false;
    }
    var stageEl = $('wrap');
    if (stageEl) document.documentElement.style.setProperty('--u',
      (stageEl.getBoundingClientRect().width / 800) + 'px'); /* A11-086 選圖字級依舞台 */
    /* H03：離開遊戲畫面（商店/大廳等）清除 paused/over，不背景續跑 */
    if (id !== 'screen-channel' && chanBlinkTimer) {
      clearInterval(chanBlinkTimer); chanBlinkTimer = null;
      var cs0 = $('chan-sel'); if (cs0) delete cs0.dataset.blink;
    }
    if (id === 'screen-channel') selectChannel(channel); /* A12-016 進頻道才啟 blink */
    if (id !== 'main' && (state === 'paused' || state === 'over') &&
        !(id === 'screen-shop' && shopReturnState)) { /* A12-061 */
      state = 'menu'; clearInputState();
      $('overlay').classList.add('hidden');
    }
    ['screen-login', 'screen-channel', 'screen-room', 'screen-prepare', 'screen-shop', 'main']
      .forEach(function (sc) { $(sc).classList.toggle('hidden', sc !== id); });
    /* R74 進遊戲畫面清殘留焦點:準備頁聊天欄/登入欄/開始鈕焦點若留著
     * (Safari 點按鈕不移焦點),空白/方向會打進隱藏輸入欄被吃掉。
     * 遊戲中聊天欄由 Enter 主動開啟聚焦,不受影響。HTML適配揭露。 */
    if (id === 'main' && document.activeElement &&
        document.activeElement !== document.body &&
        document.activeElement.blur) document.activeElement.blur();
    /* R39 效能分級: 舞台背景進頁才載(登入頁不預載其餘5頁背景);
     * 準備/遊戲背景由 fillPrep/startLevel 依地圖變體設定,不在此。 */
    var stageBg39 = { 'screen-login': 'Cx/StageLogin/CAStage',
      'screen-channel': 'Cx/StageChannel/CAStage',
      'screen-room': 'Fx/Channel/CAStage',
      'screen-shop': 'Fx/Shop/CAStage' }[id];
    if (stageBg39 && !stageBgDone39[id]) {
      stageBgDone39[id] = 1;
      setStageBg($(id), 'image/' + stageBg39 + '.webp');
    }
    fixImgs($(id)); /* R39 進頁才觸發該頁 pack 圖載入 */
    if (id === 'screen-room') { buildRoomCells39(); syncRoomPage(); }
    /* R39 遊戲關鍵素材進準備頁前預載: 頻道頁即分片開始(登入頁不載),
     * 經大廳選房進準備頁時多已就緒,不阻塞大廳切頁;
     * startLevel 仍有 DlgWait 等待保底。 */
    if ((id === 'screen-channel' || id === 'screen-room') &&
        loadDone && selectedMap) {
      if (maps[selectedMap]) preloadMapAssets(selectedMap);
      else ensureMap(selectedMap);
    }
    if (id === 'screen-prepare') loadSounds(true); /* R39 遊戲音效此時分批 */
    /* M15：畫面→BGM 對照集中（大廳/商店繼承來源，不播錯 StageChannel） */
    var bgmByScreen = { 'screen-login': 'music/Cx/MP3/StageLogin.mp3',
      'screen-channel': 'music/Cx/MP3/StageChannel.mp3',
      /* R41-A PLAY41#1 大廳回StageChannel(頻道/大廳同Fx/Channel舞台,
       * MUSIC_UI證據StageChannel觸發);舊版大廳繼承來源曲:暫停EXIT後
       * Village paused靜默、結算EXIT播Prepare與大廳不符。商店仍繼承來源。 */
      'screen-room': 'music/Cx/MP3/StageChannel.mp3',
      'screen-prepare': 'music/Fx/MP3/Prepare.mp3' };
    if (bgmByScreen[id]) setBgm(bgmByScreen[id]);
    if (!preloadedScreens[id]) { /* P06：依頁面預載狀態幀 */
      preloadedScreens[id] = true;
      /* 第十二輪: 狀態幀(hover/按下/選取/停用)改 idle 低優先背景載入,
       * 不與當頁/地圖關鍵素材搶頻寬;用到時瀏覽器即時抓取亦可。 */
      document.querySelectorAll('#' + id + ' img[data-sprite]').forEach(function (img) {
        var sprite = img.dataset.sprite, has004 = img.dataset.has004;
        ['001', '002', '003'].concat(has004 ? ['004'] : [])
          .forEach(function (n) {
            queueIdle(function () {
              if (!assetSet || !assetExists('image/' + sprite + '_frames/frame_' + n + '.webp')) return;
              var pre = new Image(); pre.decoding = 'async';
              try { pre.fetchPriority = 'low'; } catch (e) {}
              setImgSrc(pre, 'extracted/image/' + sprite + '_frames/frame_' + n + '.webp');
            });
          });
      });
    }
    updateLucci41(); /* R41-A */
    syncTouch();
  }
  /* 每頁大按鈕依該頁原版功能不同（使用者要求，第六輪改原版按鈕圖放大）；
   * 只觸發既有原版按鈕/功能，不自創功能；無原版圖者保留文字並於報告揭露 */
  /* R40-G 幽靈click防護：暫停鈕 pointerdown 即 togglePause→syncTouch
   * 重建觸控列，同一觸控合成的 click 落到新列同座標「離開」直接退大廳
   * （PLAY40#1 實測事件序證實）。觸控列模式切換後 450ms 內忽略
   * touch-page-btn click；overlay 顯示後 400ms 內忽略其 click/按鈕，
   * 防結算瞬間的遊戲點擊誤觸再玩一局（H10 防誤觸保留）。 */
  var touchSwapAt40 = 0, touchInGame40 = null, overlayShownAt40 = 0,
    overlayState40 = '';
  function syncOverlayActions40() {
    var box = $('overlay-actions'); if (!box) return;
    var st = screen === 'main' && (state === 'paused' || state === 'over')
      ? state : '';
    if (st && st !== overlayState40) overlayShownAt40 = performance.now();
    overlayState40 = st;
    box.classList.toggle('hidden', !st);
    box.classList.toggle('is-pause', st === 'paused');
    box.classList.toggle('is-over', st === 'over');
    var bc = $('btn-overlay-continue'), ba = $('btn-overlay-again'),
      bp = $('btn-overlay-prepare');
    if (bc) bc.classList.toggle('hidden', st !== 'paused');
    if (ba) ba.classList.toggle('hidden', st !== 'over');
    if (bp) bp.classList.toggle('hidden', st !== 'over');
  }
  function touchBtn(d) {
    var b = document.createElement('button');
    b._def = d; /* A12-004 就地更新時同步閉包,click 讀最新 _def */
    b.className = 'touch-page-btn' + (d.wide ? ' wide' : '') +
      (d.selected ? ' selected' : '') + (d.disabled ? ' disabled' : '') +
      (d.small ? ' small' : '');
    b.setAttribute('aria-label', d.label);
    if (d.selected) b.setAttribute('aria-current', 'true');
    if (d.disabled) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); } /* A12-003 真 disabled 無聲 */
    if (d.sprite && assetSet) { /* manifest 前不請求可能 alias 的圖 */
      var img = document.createElement('img');
      img.alt = '';
      setImgSrc(img, 'extracted/image/' + d.sprite + '_frames/frame_' +
        (d.disabled && assetExists('image/' + d.sprite + '_frames/frame_002.webp') ? '002' /* R47 停用幀002不以has004為條件(CA 0x417d20) */ : d.selected && assetExists('image/' + d.sprite + '_frames/frame_003.webp') ? '003' : '000') + '.webp');
      img.onerror = function () {
        if (img.src.indexOf('frame_000') < 0)
          setImgSrc(img, 'extracted/image/' + d.sprite + '_frames/frame_000.webp');
        else img.remove();
      };
      b.appendChild(img);
    }
    var sp = document.createElement('span');
    sp.className = 'tb-label'; sp.textContent = d.label;
    b.appendChild(sp);
    b.addEventListener('click', function () {
      var cur = b._def || d;
      if (cur.disabled) return; /* A12-003 停用無聲 */
      if (performance.now() - touchSwapAt40 < 450) return; /* R40-G 幽靈click */
      cur.fn(); b.blur();
    });
    return b;
  }
  function clickId(id) { return function () { var el = $(id); if (el) el.click(); }; }
  function clickSel(sel) { return function () { var el = document.querySelector(sel); if (el) el.click(); }; }
  var seatCursor = 1, charCursor = 0;
  function openEnemyCount() { /* A12-038 實際開啟敵座位數 */
    if (!seatOpen) return enemyCountSetting;
    return seatOpen.filter(function (o, j) {
      return o && j > (mode === '2p' ? 1 : 0); }).length;
  }
  function ensureCartVisible() { /* A12-034 cartSel 捲入6列視窗 */
    if (cartSel < cartScroll) cartScroll = cartSel;
    if (cartSel >= cartScroll + 6) cartScroll = cartSel - 5;
    renderShop();
  }
  function announce12(text) { /* A12-072 live region 播報 */
    var lr = $('live-region'); if (lr) lr.textContent = text;
  }
  function syncTouch() {
    var pages = $('touch-pages'), game = $('touch-game');
    if (!pages || !game) return;
    var inGame = screen === 'main' && state === 'playing';
    if (touchInGame40 !== null && touchInGame40 !== inGame)
      touchSwapAt40 = performance.now(); /* R40-G 模式切換起算幽靈click窗 */
    touchInGame40 = inGame;
    syncOverlayActions40(); /* R40-G 桌機暫停/結算按鈕隨狀態顯隱 */
    game.classList.toggle('hidden', !inGame);
    /* R57 暫停改位置:topbar 留在#touch-game 流程第一列(舞台
       正下方),豎版靠右對齊 EXIT 下方紅框空位、橫版面板靠左;
       不再搬到#wrap 絕對定位覆蓋舞台左上(R56)。 */
    var topbar57 = $('touch-topbar');
    if (topbar57 && topbar57.parentNode !== game)
      game.insertBefore(topbar57, game.firstChild);
    if (topbar57) topbar57.classList.toggle('hidden', !inGame);
    pages.classList.toggle('hidden', inGame);
    if (inGame) { pages.innerHTML = ''; delete pages.dataset.sig;
      hideTouchSelMap47(); return; }
    /* R47 豎版選地圖:下方改大列高可捲動選單(使用者指定手機功能);
       桌機#touch不顯示、橫版維持原大按鈕組,原版DlgSelMap不刪 */
    if (dlgOpen && selMapState && isPortrait47()) {
      pages.classList.add('hidden');
      renderTouchSelMap47();
      return;
    }
    hideTouchSelMap47();
    var D = function (label, fn, sprite, opt) {
      var d = { label: label, fn: fn, sprite: sprite || null };
      if (opt) for (var k in opt) d[k] = opt[k];
      return d;
    };
    var defs = [];
    var touchCols = 0;
    if (dlgOpen && selMapState) {
      /* 選地圖豎版操作組（觸控替代，功能對應證據行為，標籤清楚） */
      defs = selMapTouchDefs(D);
      touchCols = 3;
    } else if (dlgOpen && dlgActions && dlgActions.length) {
      /* A10-075 對話框開啟時大按鈕=對話框操作（不再只剩關閉） */
      dlgActions.forEach(function (a, ai) {
        if (a.disabled && !a.keepDisabled) return; /* R25 disabled佔位不進豎版 */
        var small = (a.w || 101) <= 20; /* checkbox小圖示改文字鈕,不成空方塊 */
        defs.push(D((a.label || '確定') + (small ? (a.selected ? '·開' : '·關') : ''),
          function () {
            var btn = document.querySelector(
              '#dlg-actions .dlg-action[data-idx="' + ai + '"]');
            if (btn) btn.click(); else if (a.fn) a.fn();
          }, small ? null : a.sprite,
          { has004: a.has004, selected: !!a.selected, disabled: !!a.disabled }));
      });
      /* A12-005 actions 已含取消/關閉語意者不加額外關閉鈕 */
      var hasClose12 = dlgActions.some(function (a) {
        return a.fn === closeDlg || /取消|關閉/.test(a.label || ''); });
      if (!hasClose12) defs.push(D('關閉對話框', function () { closeDlg(); },
        'Fx/Dialog/Bt_CLOSE'));
      touchCols = defs.length <= 4 ? 2 : 3;
    } else if (dlgOpen) defs.push(D('關閉對話框', function () { closeDlg(); },
      'Fx/Dialog/Bt_CLOSE', { wide: 1 }));
    if (!dlgOpen && screen === 'screen-login') defs = defs.concat([
      D('啟動遊戲', clickId('btn-login'), 'Cx/StageLogin/BtLoginOk', { wide: 1 }),
      D('1P', clickId('btn-mode-single'), 'Cx/StageLogin/BtSingleMode', { selected: mode === '1p' }),
      D('2P', clickId('btn-mode-dual'), 'Cx/StageLogin/BtDualMode', { selected: mode === '2p' }),
      D('申請帳號', clickId('btn-newid'), 'Cx/StageLogin/BtLoginNewId'),
      D('輸入帳號/密碼', function () {
        var ids = mode === '2p' ? ['login-id', 'login-pw', 'login-id2', 'login-pw2']
          : ['login-id', 'login-pw'];
        var cur = ids.indexOf(document.activeElement && document.activeElement.id);
        var tgt12 = $(ids[(cur + 1) % ids.length]);
        tgt12.focus();
        if (tgt12.scrollIntoView) tgt12.scrollIntoView({ block: 'center' }); /* A12-007 軟鍵盤不遮輸入欄 */
      }, null), /* R39 UI#2 TextBox 無字圖示改純文字鈕 */
      D('說明', function () { showHelpDlg(); }, null) /* R39 UI#2 禁 Dlg 背景當圖示 */,
      D('離開', clickId('btn-exit'), 'Cx/StageLogin/BtLoginExit')]);
    else if (!dlgOpen && screen === 'screen-channel') defs = defs.concat([
      D(loadDone ? '進入' : loadError ? '載入失敗·重試' : '載入中',
        clickId('btn-enter'), 'Cx/StageChannel/BtEnter',
        { wide: 1, disabled: !loadDone && !loadError, has004: 1 }),
      D('新手', clickSel('.chan[data-chan="normal"]'), 'Cx/StageChannel/BtNormal', { selected: channel === 'normal' }),
      D('無差別', clickSel('.chan[data-chan="free"]'), 'Cx/StageChannel/BtFree', { selected: channel === 'free' }),
      D('優惠', clickSel('.chan[data-chan="premium"]'), 'Cx/StageChannel/BtPremium', { selected: channel === 'premium' }),
      D('特殊', clickSel('.chan[data-chan="special"]'), 'Cx/StageChannel/BtSpecial', { selected: channel === 'special' }),
      /* A12-008 停用鈕合併: 清單翻頁舞台保留停用,豎版改伺服器/公告/
       * 下載資訊對話框(線上功能於框內誠實停用),不再半版死鈕 */
      D(chanSelRow >= 0 ? '頻道列已選' : '選取頻道列', function () {
        selectChanRow(0); }, 'Cx/StageChannel/SelChannelImg',
        { selected: chanSelRow >= 0 }),
      D('伺服器選擇', function () { showMultiServerDlg(); },
        'Cx/MultiServer/BtJoin'),
      D('補給站公告', function () { showNexonClubDlg(); },
        'Cx/StageChannel/BtBbs', { has004: 1 }),
      D('下載/更新', function () { showChannelDownloadDlg(); },
        'Cx/StageChannel/BtDownload', { has004: 1 }),
      D('離開', clickId('btn-channel-back'), 'Cx/StageChannel/BtExit')]);
    else if (!dlgOpen && screen === 'screen-room') {
      defs = defs.concat([
        D('開啟新局', clickSel('.room-create'), 'Fx/Channel/BtCreate'),
        D('快速加入', clickSel('.room-quick'), 'Fx/Channel/BtQuickJoin'),
        D('練習模式', clickSel('.room-practice'), 'Fx/Channel/BtPractice'),
        D('彈水老街', clickId('btn-shop'), 'Fx/Channel/BtShop'),
        D('訊息', function () { showLobbyOnlineDlg('message'); },
          'Fx/Channel/BtMessage'),
        D('排名', function () { showLobbyOnlineDlg('ranking'); },
          'Fx/Channel/BtRanking'),
        D('等待室', function () { showLobbyOnlineDlg('waitroom'); },
          'Fx/Channel/BtWaitRoom'),
        D('朋友', function () { showFriendDlg(); }, 'Fx/Channel/BtFriends'),
        D('公會', function () { showGuildDlg(); }, 'Fx/Channel/BtGuild'),
        D('房間上一頁', clickId('btn-room-left'), 'Fx/Channel/BtLeft'),
        D('房間下一頁', clickId('btn-room-right'), 'Fx/Channel/BtRight'),
        D('個人資料', clickId('btn-myinfo'), 'Fx/Channel/BtMyInfo', { has004: 1 }),
        D('密語', clickId('btn-whisper'), 'Fx/Channel/BtWhisper'),
        D('離開', clickId('btn-room-back'), 'Fx/Channel/BtExit', { wide: 1 })]);
      var roomNames = roomNamesOrdered();
      for (var ri = 0; ri < 6; ri++) (function (ri) {
        var ridx = roomPage * 6 + ri;
        var rn = ridx < roomNames.length ? roomNames[ridx] : '';
        defs.push(D('房間' + (ri + 1) + (rn ? '·' + mapDisplayName(rn) : '·空') /* R17 中文顯示名 */, function () {
          var cells = document.querySelectorAll('#room-cells .room-cell');
          if (cells[ri]) cells[ri].click();
        }, rn ? 'Fx/Theme/' + rn.slice(0, -2) : null,
          { disabled: !rn, selected: ridx === roomSelGlobal }));
      })(ri);
    }
    else if (!dlgOpen && screen === 'screen-shop') {
      var cats = [['道具','item','Fx/Shop/BtItem'],['裝備飾品','chacc','Fx/Shop/BtChAcc'],
        ['背景樣式','acc','Fx/Shop/BtAccessory'],['表情','emot','Fx/Shop/BtEmotion'],
        ['套裝販賣','discount','Fx/Shop/BtDiscount'],['購物籃','bag','Fx/Shop/BtShoppingBag']];
      cats.forEach(function (c) {
        defs.push(D(c[0], clickId('btn-shop-cat-' + c[1]), c[2], { selected: shopCat === c[1] }));
      });
      if (shopCat === 'bag') {
        var cartNames10 = shopGoods().filter(function (it) {
          return cartCount(it.key) > 0; });
        var cartCur10 = cartNames10[cartSel];
        defs.push(D('選列上·' + (cartCur10 ? (cartCur10.name || cartCur10.key) : '空'),
          function () { cartSel = Math.max(0, cartSel - 1);
            cartScroll = Math.min(cartScroll, cartSel); renderShop(); },
          'Fx/Shop/BtSelBar', { disabled: !cartNames10.length }));
        defs.push(D('選列下', function () {
          cartSel = Math.min(Math.max(0, cartNames10.length - 1), cartSel + 1);
          if (cartSel >= cartScroll + 6) cartScroll = cartSel - 5;
          renderShop(); }, 'Fx/Shop/BtSelBar',
          { disabled: !cartNames10.length }));
        defs.push(D('數量+', function () {
          ensureCartVisible(); /* A12-034 先捲入視窗再操作 */
          var btns = document.querySelectorAll('#shop-cart .cart-plus');
          var b = btns[cartSel - cartScroll]; if (b) b.click(); },
          'Fx/Shop/BtShop_+', { disabled: !cartNames10.length }));
        defs.push(D('數量-', function () {
          ensureCartVisible();
          var btns = document.querySelectorAll('#shop-cart .cart-minus');
          var b = btns[cartSel - cartScroll]; if (b) b.click(); },
          'Fx/Shop/BtShop_-', { disabled: !cartNames10.length }));
        defs.push(D('刪除列', function () {
          ensureCartVisible();
          var btns = document.querySelectorAll('#shop-cart .cart-del');
          var b = btns[cartSel - cartScroll]; if (b) b.click(); },
          'Fx/Shop/BtShop_Delete', { disabled: !cartNames10.length }));
        defs.push(D(cartEmptyArmed ? '再按淨空' : '淨空購物籃', clickSel('#shop-cart .cart-empty-btn'), 'Fx/Shop/BtShop_Empty', { has004: 1, selected: cartEmptyArmed }));
        defs.push(D('立即購入', clickSel('#shop-cart .cart-purchase-btn'), 'Fx/Shop/BtShop_Purchase'));
        defs.push(D('繼續購物', clickSel('#shop-cart .cart-goshop-btn'), 'Fx/Shop/BtShop_GoShoppimg'));
        defs.push(D('造型初始', clickId('btn-shop-back2'), 'Fx/Shop/BtBack', { disabled: true })); /* R26 bag頁無造型初始鈕 */
      } else {
        var subs = document.querySelectorAll('#shop-sub .shop-sub-btn');
        subs.forEach(function (sb, si) {
          var simg = sb.querySelector('img[data-sprite]');
          /* A12-010/025/026 子分類標籤: 表情依 type 名(EVIDENCE12 §4.2
           * 推定對應),acc/chacc 編號,Best=推薦(全部),Lucci=幣別 */
          var SUB_LABELS = SHOP_SUB_LABEL52; /* R52 D 子分類圖面文字表 */
          defs.push(D(SUB_LABELS[simg ? simg.dataset.sprite.split('/').pop() : ''] ||
            ('子分類' + (si + 1)), function () {
            var cur = document.querySelectorAll('#shop-sub .shop-sub-btn')[si];
            if (cur) cur.click();
          }, simg ? simg.dataset.sprite : null,
            { selected: si === (shopSubSel[shopCat] || 0) }));
        });
        /* A12-030 以 shopSelKey 找本頁位置,不以全域索引取模 */
        defs.push(D('選商品', function () {
          var items10 = document.querySelectorAll('#shop-items .shop-item');
          if (!items10.length) return;
          var curPos = -1;
          items10.forEach(function (el, i) {
            if (el.dataset.key === shopSelKey) curPos = i; });
          items10[(curPos + 1) % items10.length].click();
        }, 'Fx/Shop/SelectBox'));
        defs.push(D('購買選取', function () {
          var buy12 = document.querySelector(
            '#shop-items .shop-buy[data-key="' + shopSelKey + '"]');
          if (!buy12 && shopSelIdx >= 0) { /* 不在本頁先切頁 */
            shopPage = Math.floor(shopSelIdx / 8); renderShop();
            buy12 = document.querySelector(
              '#shop-items .shop-buy[data-key="' + shopSelKey + '"]');
          }
          if (buy12 && !buy12.disabled) buy12.click();
        }, 'Fx/Shop/BtBuy'));
        /* A12-010 我的*4 合併為目前分類一顆(舞台四鈕保留) */
        defs.push(D('持有欄', clickId('btn-shop-mine-' +
          (['item','chacc','acc','emot'].indexOf(shopCat) >= 0 ? shopCat : 'item')),
          'Fx/Shop/BtItemMine', { selected: shopMineCat === (['item','chacc','acc','emot'].indexOf(shopCat) >= 0 ? shopCat : 'item') }));
        defs.push(D('詳細說明', clickId('btn-shop-info'), 'Fx/Shop/BtInfo'));
        defs.push(D('贈送', clickId('btn-shop-present'), 'Fx/Shop/BtShop_Present', { has004: 1 }));
        defs.push(D('點數儲值', clickId('btn-shop-charge'), 'Fx/Shop/BtCharge', { disabled: !shopFlags.cash, has004: 1 }));
        defs.push(D('上一頁', clickId('btn-shop-left'), 'Fx/Shop/BtLeft',
          { disabled: shopPage <= 0 }));
        defs.push(D('下一頁', clickId('btn-shop-right'), 'Fx/Shop/BtRight',
          { disabled: shopPage >= shopPageCount - 1 }));
        defs.push(D('換角色', function () { cycleShopChar(1); },
          'Fx/Prepare/BtSelBomber')); /* R50-A push無selected */
        defs.push(D('物品欄上一頁', clickId('btn-shop-char-left'), 'Fx/Shop/BtLeft'));
        defs.push(D('物品欄下一頁', clickId('btn-shop-char-right'), 'Fx/Shop/BtRight'));
        if (shopCat === 'item' || shopCat === 'discount')
          defs.push(D('全部購買', clickId('btn-shop-buyall'), 'Fx/Shop/BtBuyAll')); /* R26 一按入籃 */
      }
      defs.push(D('離開', clickId('btn-shop-back'), 'Fx/Shop/BtExit', { wide: 1 }));
    }
    else if (!dlgOpen && screen === 'screen-prepare') {
      var validSeats = [];
      for (var vs = (mode === '2p' ? 2 : 1); vs < 8; vs++) validSeats.push(vs);
      if (validSeats.indexOf(seatCursor) < 0) seatCursor = validSeats[0];
      var CELL_LABELS = ['C00','C01','C03','C05','C04','C06','C02','C07','C08','C09'];
      var nextChar = CELL_LABELS[(CELL_LABELS.indexOf(selectedChar.slice(-3)) + 1) % CELL_LABELS.length];
      var openSeats = validSeats.filter(function (x) { return !seatOpen || seatOpen[x]; });
      if (aiLevelSeatCursor === null || openSeats.indexOf(aiLevelSeatCursor) < 0)
        aiLevelSeatCursor = openSeats[0];
      var practiceSeat = aiLevelSeatCursor;
      defs = defs.concat([
        D(readyFlag ? '開始' : '準備完成', clickId('btn-ready'),
          readyFlag ? 'Fx/Prepare/BtStart' : 'Fx/Prepare/BtReady',
          { wide: 1, has004: 1, disabled: readyFlag && openEnemyCount() <= 0 }), /* A12-038 實際敵人數 */
        D('選擇地圖', clickId('btn-sel-map'), 'Fx/Prepare/BtSelMap'),
        D('隨機角色', clickId('btn-sel-rand'), 'Fx/Prepare/BtSelRandBomber'),
        D('上一隻角色', function () {
          var all = ['Character/C00','Character/C01','Character/C03',
            'Character/C05','Character/C04','Character/C06','Character/C02',
            'Character/C07','Character/C08','Character/C09'];
          var idx = all.indexOf(selectedChar);
          selectedChar = all[(idx - 1 + all.length) % all.length];
          fillPrep(); syncTouch(); play('button');
        }, 'Fx/Prepare/BtSelBomber'), /* A11-061 C08/C09 可達 */
        D('選角色·' + charName52('Character/' + nextChar), /* R52 D 原名 */ function () {
          var all = ['Character/C00','Character/C01','Character/C03',
            'Character/C05','Character/C04','Character/C06','Character/C02',
            'Character/C07','Character/C08','Character/C09'];
          var idx = all.indexOf(selectedChar);
          selectedChar = all[(idx + 1) % all.length];
          fillPrep(); syncTouch(); play('button');
        }, 'Fx/Prepare/BtSelBomber'),
        /* A12-011 標籤顯示目前狀態,不自動前進;下一座位獨立 */
        D('座位' + (seatCursor + 1) + '·' +
          (!seatOpen || seatOpen[seatCursor] ? '開→關' : '關→開'), function () {
          var seats = document.querySelectorAll('.prep-seat');
          if (seats[seatCursor]) seats[seatCursor].click();
          syncTouch();
        }, 'Fx/Prepare/BtCloseSlot'),
        D('下一座位', function () {
          var idx = validSeats.indexOf(seatCursor);
          seatCursor = validSeats[(idx + 1) % validSeats.length];
          fillPrep(); syncTouch(); play('button');
        }, 'Fx/Prepare/BtOpenSlot'),
        D('隊伍切換→' + ((teamSel + 1) % 8 + 1), function () {
          var teams = document.querySelectorAll('#prep-team .team-btn');
          if (teams.length) teams[(teamSel + 1) % teams.length].click();
          else play('button');
        }, 'Fx/Prepare/ImgTeam'),
        D('AI隊伍·座位' + (seatCursor + 1), function () {
          var badge = document.querySelector('.ai-team-badge[data-seat="' + seatCursor + '"]');
          if (badge) badge.click(); else play('button');
          syncTouch();
        }, 'Fx/Prepare/ImgTeam'), /* R29 豎版AI隊伍控制 */
        D('AI顏色·座位' + (seatCursor + 1), function () { /* R39 豎版AI顏色控制(獨立於隊伍) */
          if (seatCursor > (mode === '2p' ? 1 : 0)) {
            aiColor[seatCursor] = (aiColorOf(seatCursor) + 1) % 8;
            fillPrep();
          }
          play('button'); syncTouch();
        }, 'Fx/Prepare/ImgTeam'),
        D('彈水老街', clickId('btn-prep-shop'), 'Fx/Prepare/BtShop'),
        D('密語', clickId('btn-prep-whisper'), 'Fx/Channel/BtWhisper')]);
      if (roomMode === 'practice' && practiceSeat !== undefined) {
        defs.push(D('AI+座位' + (practiceSeat + 1) + '·' +
          aiLevel41(practiceSeat), function () { /* R41-A */
          var b = document.querySelector('#prep-practice .lv-up[data-seat="' +
            practiceSeat + '"]'); if (b) b.click(); else play('button');
        }, 'Fx/PraticePrepare/Bt_LevelUp'));
        defs.push(D('AI-座位' + (practiceSeat + 1) + '·' +
          aiLevel41(practiceSeat), function () { /* R41-A */
          var b = document.querySelector('#prep-practice .lv-down[data-seat="' +
            practiceSeat + '"]'); if (b) b.click(); else play('button');
        }, 'Fx/PraticePrepare/Bt_LevelDown'));
        defs.push(D('練習說明', function () { showPracticeNoticeDlg(); },
          null)); /* R47 同上 */
        defs.push(D('AI座位切換·' + (practiceSeat + 1), function () {
          var idx = openSeats.indexOf(aiLevelSeatCursor);
          aiLevelSeatCursor = openSeats[(idx + 1) % openSeats.length];
          syncTouch();
        }, 'Fx/Prepare/BtSelBomber'));
      }
      defs.push(D('離開', clickId('btn-prep-back'), 'Fx/Prepare/BtExit', { wide: 1 }));
    }
    else if (!dlgOpen && screen === 'main' && state === 'paused') defs = defs.concat([
      D('繼續', function () { togglePause(); }, 'Fx/Dialog/Bt_Ok', { wide: 1 }),
      D('選項', function () {
        showDlg('Fx/Dialog/DlgOption', [
          { sprite: 'Fx/Dialog/BtCheckBox', label: muted ? '音效開' : '音效關', has004: 1,
            selected: muted, fn: function () { muted = !muted; /* R46 音效開關不暫停BGM */
              dlgActions[0].selected = muted;
              dlgActions[0].label = muted ? '音效開' : '音效關';
              refreshDlgAction(0); syncTouch(); } },
          { sprite: 'Fx/Dialog/BtCheckBox', label: bgmMuted ? '音樂開' : '音樂關', has004: 1,
            selected: bgmMuted, fn: function () {
              bgmMuted = !bgmMuted;
              if (bgm) { if (bgmMuted) bgm.pause(); else if (!muted && state !== 'paused') bgm.play().catch(function () {}); } /* A12-041 暫停中不播 BGM */
              dlgActions[1].selected = bgmMuted;
              dlgActions[1].label = bgmMuted ? '音樂開' : '音樂關';
              refreshDlgAction(1); syncTouch(); } },
          { sprite: 'Fx/Dialog/Bt_Ok', label: '確定', has004: 1, fn: closeDlg }
        ], '', ''); /* R25 OPTION_ball疊圖移除 */
      }, null), /* R47 Dlg背景不作圖示 */
      D('按鍵', function () { showKeyMapDlg(); }, null) /* R39 UI#2 同上 */,
      D('彈水老街', clickId('btn-game-shop'), 'Fx/Prepare/BtShop'),
      D('離開', clickId('btn-game-exit'), 'Fx/Game/BtExit')]);
    else if (!dlgOpen && screen === 'main' && state === 'over') defs = defs.concat([
      D('再玩一局', function () { play('button'); startLevel(); }, 'Fx/Prepare/BtStart', { wide: 1 }),
      D('回準備', function () { play('button'); state = 'menu';
        $('overlay').classList.add('hidden'); show('screen-prepare'); fillPrep(true); }, 'Fx/Dialog/Bt_Back'),
      D('彈水老街', clickId('btn-game-shop'), 'Fx/Prepare/BtShop'),
      D('離開', clickId('btn-game-exit'), 'Fx/Game/BtExit')]);
    else if (!defs.length) defs = [D('回大廳', function () { show('screen-room'); }, 'Fx/Channel/BtExit', { wide: 1 })];
    /* M22：依顆數加欄，避免短螢幕列數爆量 */
    if (!touchCols) {
      if (screen === 'screen-room') touchCols = 4; /* A12-009 20顆5列,短螢幕不擠 */
      else if (screen === 'screen-shop') touchCols = shopCat === 'bag' ? 3 : 5; /* A12-010 */
    }
    pages.className = touchCols ? 'cols' + touchCols :
      defs.length <= 6 ? 'cols3' : defs.length <= 8 ? 'cols2' :
      defs.length <= 12 ? '' : defs.length <= 20 ? 'cols5' : 'cols6';
    pages.id = 'touch-pages';
    var sig = screen + '|' + state + '|' + (dlgOpen ? 'dlg|' : '') +
      defs.map(function (d) {
        return d.label + ':' + (d.sprite || '') + ':' + (d.wide ? 1 : 0) +
          ':' + (d.key || '');
      }).join('|');
    if (pages.dataset.sig === sig && pages.childElementCount === defs.length) {
      /* A12-004 就地更新同步閉包(_def)/class/標籤/disabled,不重建 DOM */
      Array.prototype.forEach.call(pages.children, function (b, bi) {
        var d = defs[bi]; if (!d) return;
        b._def = d;
        b.className = 'touch-page-btn' + (d.wide ? ' wide' : '') +
          (d.selected ? ' selected' : '') + (d.disabled ? ' disabled' : '') +
          (d.small ? ' small' : '');
        b.disabled = !!d.disabled;
        b.setAttribute('aria-label', d.label);
        if (d.selected) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
        var lb = b.querySelector('.tb-label');
        if (lb) lb.textContent = d.label;
        var im = b.querySelector('img');
        if (im && d.sprite) setImgSrc(im, 'extracted/image/' + d.sprite +
          '_frames/frame_' + (d.disabled && assetExists('image/' + d.sprite + '_frames/frame_002.webp') ? '002' : /* R47 同上 */
            d.selected && assetExists('image/' + d.sprite + '_frames/frame_003.webp') ? '003' : '000') + '.webp');
      });
      return;
    }
    pages.dataset.sig = sig;
    pages.innerHTML = '';
    defs.forEach(function (d) { pages.appendChild(touchBtn(d)); });
  }
  function fillPrep(resetReady) {
    /* A12-043 重建前記錄焦點座位/角色,重建後還原 */
    var focusSeat12 = document.activeElement &&
      document.activeElement.classList &&
      document.activeElement.classList.contains('prep-seat')
      ? Array.prototype.indexOf.call(
          document.querySelectorAll('.prep-seat'), document.activeElement) : -1;
    /* 第十二輪: 進準備頁/換圖/換角/換座位即依當前組合預載關鍵素材 */
    if (selectedMap && !mapRandomSel) {
      if (maps[selectedMap]) preloadMapAssets(selectedMap);
      else ensureMap(selectedMap);
    } else if (selectedMap) preloadMapAssets(selectedMap);
    scheduleExtraPacks(seatedChars());
    var prepScreen = $('screen-prepare');
    /* A12 素材接線: Ladder 地圖(meta[7])準備背景 CAStageLadder/2p */
    var isLadder12 = MAP_META10[selectedMap] && MAP_META10[selectedMap][7];
    if (prepScreen) setStageBg(prepScreen, 'image/Fx/Prepare/' +
      (isLadder12 ? (mode === '2p' ? 'CAStageLadder2p.webp' : 'CAStageLadder.webp')
                  : (mode === '2p' ? 'CAStage2p.webp' : 'CAStage.webp')));
    /* M11 僅進頁/座位增減重置 ready；換地圖/選角/隊伍保留 */
    if (resetReady) readyFlag = false;
    var readyBtn = $('btn-ready');
    if (readyBtn) {
      readyBtn.classList.remove('selected'); /* R50-A BtReady style0x21 push(Fx0x45337f),ready態由座位READY圖呈現,按鈕不釘frame003/filter */
      readyBtn.setAttribute('aria-pressed', readyFlag ? 'true' : 'false');
      var rimg = readyBtn.querySelector('img');
      if (rimg) { rimg.dataset.sprite = readyFlag ? 'Fx/Prepare/BtStart' : 'Fx/Prepare/BtReady';
        setImgSrc(rimg, 'extracted/image/Fx/Prepare/' + (readyFlag ? 'BtStart' : 'BtReady') +
          '_frames/frame_' + (readyFlag && openEnemyCount() <= 0 ? '002' : '000') + '.webp'); } /* A12-038 */
    }
    /* M12 大按鈕游標與舞台選取同步 */
    var CELL0 = ['Character/C00','Character/C01','Character/C03','Character/C05',
      'Character/C04','Character/C06','Character/C02','Character/C07'];
    if (CELL0.indexOf(selectedChar) >= 0) charCursor = CELL0.indexOf(selectedChar);
    var box = $('prep-seats');
    var chars = bomberAttr.length
      ? bomberAttr.map(function (a) { return a.name; }).sort()
      : ['Character/C00'];
    if (chars.indexOf(selectedChar) < 0) selectedChar = chars[0];
    var bots = ['Character/C00','Character/C01','Character/C03','Character/C05','Character/C04','Character/C06','Character/C02','Character/C07','Character/C08','Character/C09'].filter(function (c) { return c !== selectedChar; }); /* A10-070 */
    var maxEnemy = mode === '2p' ? 6 : 7;
    if (enemyCountSetting > maxEnemy) enemyCountSetting = maxEnemy;
    if (seatOpen) enemyCountSetting = seatOpen.filter(function (o, j) {
      return o && j > (mode === '2p' ? 1 : 0); }).length;
    /* 座位座標證實：(37/140/243/346,110/210)（Fx 0x456c80 初始化） */
    var SEATS = [[37,110],[140,110],[243,110],[346,110],[37,210],[140,210],[243,210],[346,210]];
    box.innerHTML = '';
    for (var i = 0; i < 8; i++) {
      (function (i) {
        var div = document.createElement('div');
        div.className = 'prep-seat' + (i === seatCursor ? ' seat-cursor' : '');
        div.setAttribute('aria-label', '座位' + (i + 1));
        div.tabIndex = i > (mode === '2p' ? 1 : 0) ? 0 : -1;
        div.setAttribute('role', 'button'); /* A11-062/070 */
        div.style.left = (SEATS[i][0] / 8) + '%';
        div.style.top = (SEATS[i][1] / 6) + '%';
        if (!seatOpen || seatOpen.length !== 8)
          seatOpen = [true,true,true,true,false,false,false,false];
        var key = null, closed = false;
        if (i === 0) key = selectedChar;
        else if (mode === '2p' && i === 1) key = bots[0];
        else if (seatOpen[i]) key = bots[(i - 1) % bots.length];
        else closed = true;
        var slotBg = document.createElement('img');
        slotBg.className = 'seat-slot-bg'; slotBg.alt = '';
        /* BtOpenSlot/BtCloseSlot 換圖（0x453786）：開座 Open、關座 Close，含 hover/按下/選取幀 */
        var slotSprite = closed ? 'BtCloseSlot' : 'BtOpenSlot';
        setImgSrc(slotBg, 'extracted/image/Fx/Prepare/' + slotSprite + '_frames/frame_000.webp');
        slotBg.onerror = function () { this.remove(); };
        div.appendChild(slotBg);
        div.addEventListener('mouseenter', function () {
          setImgSrc(slotBg, 'extracted/image/Fx/Prepare/' + slotSprite + '_frames/frame_003.webp'); });
        div.addEventListener('mouseleave', function () {
          setImgSrc(slotBg, 'extracted/image/Fx/Prepare/' + slotSprite + '_frames/frame_000.webp'); });
        div.addEventListener('mousedown', function () {
          setImgSrc(slotBg, 'extracted/image/Fx/Prepare/' + slotSprite + '_frames/frame_001.webp'); });
        div.addEventListener('mouseup', function () {
          setImgSrc(slotBg, 'extracted/image/Fx/Prepare/' + slotSprite + '_frames/frame_003.webp'); });
        if (key) {
          /* R20 座位人物 Static+Adjust 染色（原版座位肖像傳 coloridx 0x465192） */
          var seatTeam20=(i===0||(mode==='2p'&&i===1))?teamSel:aiTeamOf(i); /* R35 */
          var seatColor39=(i===0||(mode==='2p'&&i===1))?teamSel:aiColorOf(i); /* R39 顏色與隊伍獨立 */
          ['LayerStatic','LayerAdjust'].forEach(function(layer){
            var img=document.createElement('img');
            img.className='seat-char'; img.alt='';
            if(layer==='LayerAdjust') img.dataset.dye=seatColor39;
            if(i>(mode==='2p'?1:0)){ /* R39 點座位人物改顏色(單機功能,不新增面板);Shift反向 */
              img.style.pointerEvents='auto'; img.style.cursor='pointer';
              img.title='AI 顏色：'+'ABCDEFGH'[seatColor39]+'（點擊切換顏色，Shift 反向；隊伍點左上隊徽）';
              img.addEventListener('click',function(ev){
                ev.stopPropagation();
                aiColor[i]=(aiColorOf(i)+(ev.shiftKey?7:1))%8;
                seatCursor=i; fillPrep(); syncTouch(); play('button');
              });
            }
            setImgSrc(img,'extracted/image/Fx/'+key+'-WalkDown'+layer+'_frames/frame_000.webp');
            img.onerror=function(){this.remove();};
            div.appendChild(img);
          });
          /* PrepareImg 名牌底(12開/13關/14空)+角色名牌20-27(C00-C07) */
          var plate = document.createElement('img');
          plate.className = 'seat-nameplate'; plate.alt = '';
          setImgSrc(plate, 'extracted/image/Fx/Prepare/PrepareImg_frames/frame_' +
            pad(closed ? 13 : 12) + '.webp');
          plate.onerror = function () { this.remove(); };
          div.appendChild(plate);
          /* R23 C5 名牌seat+(6,10)86x20,名稱seatY+14寬86置中 Fx 0x4a3010 */
          var pname = document.createElement('span');
          pname.className = 'seat-playername' + (i > (mode === '2p' ? 1 : 0) ? ' ai-name35' : ''); /* R35 避隊徽 */
          pname.textContent = i === 0 ? (($('login-id') && $('login-id').value.trim()) || '你')
            : (mode === '2p' && i === 1 ? (($('login-id2') && $('login-id2').value.trim()) || '玩家2')
            : 'Computer' + i);
          div.appendChild(pname);
          var charIdx10 = ['Character/C00','Character/C01','Character/C02',
            'Character/C03','Character/C04','Character/C05','Character/C06',
            'Character/C07'].indexOf(key);
          if (charIdx10 >= 0) {
            var cname = document.createElement('img');
            cname.className = 'seat-charname'; cname.alt = charName52(key); /* R52 D 名牌原名 */
            setImgSrc(cname, 'extracted/image/Fx/Prepare/PrepareImg_frames/frame_' +
              pad(20 + charIdx10) + '.webp');
            cname.onerror = function () { this.remove(); };
            div.appendChild(cname);
          }
          if (i === 0 && readyFlag) { /* PrepareImg READY(11)/START(10) */
            var rdy = document.createElement('img');
            rdy.className = 'seat-ready'; rdy.alt = 'READY';
            setImgSrc(rdy, 'extracted/image/Fx/Prepare/PrepareImg_frames/frame_' +
              pad(enemyCountSetting > 0 ? 10 : 11) + '.webp');
            rdy.onerror = function () { this.remove(); };
            div.appendChild(rdy);
          }
        } else {
          var plate2 = document.createElement('img');
          plate2.className = 'seat-nameplate'; plate2.alt = '';
          setImgSrc(plate2, 'extracted/image/Fx/Prepare/PrepareImg_frames/frame_013.webp');
          plate2.onerror = function () { this.remove(); };
          div.appendChild(plate2);
          var shade35 = document.createElement('img'); /* R35 frame14黑罩alpha26/255 */
          shade35.className = 'seat-nameplate seat-shade35'; shade35.alt = '';
          setImgSrc(shade35, 'extracted/image/Fx/Prepare/PrepareImg_frames/frame_014.webp');
          shade35.onerror = function () { this.remove(); };
          div.appendChild(shade35);
          var qimg = document.createElement('img');
          qimg.className = 'seat-q'; qimg.alt = '?';
          setImgSrc(qimg, 'extracted/image/Fx/Prepare/PrepareImg_frames/frame_016.webp');
          qimg.onerror = function () { this.remove(); };
          div.appendChild(qimg);
        }
        if (i === 0) { /* PrepareImg 座位底15 + 旗19/28 */
          var seatBg15 = document.createElement('img');
          seatBg15.className = 'seat-slot-bg'; seatBg15.alt = '';
          seatBg15.style.opacity = '0.35';
          setImgSrc(seatBg15, 'extracted/image/Fx/Prepare/PrepareImg_frames/frame_015.webp');
          seatBg15.onerror = function () { this.remove(); };
          div.insertBefore(seatBg15, div.firstChild);
          var flag10 = document.createElement('img');
          flag10.className = 'seat-flag'; flag10.alt = '';
          setImgSrc(flag10, 'extracted/image/Fx/Prepare/PrepareImg_frames/frame_' +
            pad(roomMode === 'practice' ? 28 : 19) + '.webp');
          flag10.onerror = function () { this.remove(); };
          div.appendChild(flag10);
        }
        if (i === 0) {
          var cap = document.createElement('img');
          cap.className = 'seat-team'; cap.alt = ''; cap.style.height = '4cqw'; /* R52-A08 CaptainFlag原生31x32 */
          cap.style.left = 'auto'; cap.style.right = '4%';
          setImgSrc(cap, 'extracted/image/Fx/Game/CaptainFlag_frames/frame_000.webp');
          cap.onerror = function () { this.remove(); };
          div.appendChild(cap);
          /* R20 原版座位無A-H圓徽章；ImgTeam frame40白勾（0x4652af） */
          var team=document.createElement('img');
          team.className='seat-team'; team.alt=''; team.style.height='4.75cqw'; /* R52-A09 ImgTeam原生35x38 */
          setImgSrc(team,'extracted/image/Fx/Prepare/ImgTeam_frames/frame_040.webp');
          team.onerror=function(){this.remove();};
          div.appendChild(team);
        }
        if (roomMode === 'practice' && i > 0 && key) {
          var lv = document.createElement('img');
          lv.className = 'seat-level'; lv.alt = '';
          setImgSrc(lv, 'extracted/image/Fx/Item/LevelIcon00' +
            Math.min(7, Math.floor(aiLevel41(i) / 4)) /* R41-A */ + '_frames/frame_000.webp');
          lv.onerror = function () { this.remove(); };
          div.appendChild(lv);
        }
        if (key && i > (mode === '2p' ? 1 : 0)) {
          /* R29 AI隊伍控制: 原版ImgTeam隊徽(座位左上,同P1隊徽位置)點擊循環隊別
           * 敵隊→與玩家同隊→其餘隊別;不新增面板,座位本體仍開/關座 */
          var tb29 = document.createElement('img');
          tb29.className = 'seat-team ai-team-badge'; tb29.alt = '';
          tb29.dataset.seat = i;
          tb29.setAttribute('role','button');
          tb29.setAttribute('aria-label','AI座位'+(i+1)+'隊伍'+'ABCDEFGH'[seatTeam20]+'顏色'+'ABCDEFGH'[aiColorOf(i)]); tb29.title='AI 隊伍：'+'ABCDEFGH'[seatTeam20]+' 隊／顏色：'+'ABCDEFGH'[aiColorOf(i)]+'（點擊切換隊伍，Shift/右鍵反向；Alt+點擊或滾輪切換顏色，點人物亦可）';
          setImgSrc(tb29,'extracted/image/Fx/Prepare/ImgTeam_frames/frame_'+pad(seatTeam20*5+2)+'.webp');
          tb29.onerror=function(){this.remove();};
          var cycleTeam35 = function (dir) {
            var cur = aiTeamOf(i);
            aiTeam[i] = (cur + dir + 8) % 8; seatCursor = i;
            fillPrep(); syncTouch(); play('button');
          };
          var cycleColor39 = function (dir) { /* R39 顏色獨立循環,不動隊伍 */
            aiColor[i] = (aiColorOf(i) + dir + 8) % 8; seatCursor = i;
            fillPrep(); syncTouch(); play('button');
          };
          tb29.addEventListener('click', function(ev){
            ev.stopPropagation();
            if (ev.altKey) cycleColor39(ev.shiftKey ? -1 : 1); /* R39 */
            else cycleTeam35(ev.shiftKey ? -1 : 1); /* R35 */
          });
          tb29.addEventListener('wheel', function(ev){ /* R39 滾輪改顏色 */
            if (ev.ctrlKey) return; /* R54 Ctrl+滾輪縮放放行 */
            ev.preventDefault(); ev.stopPropagation();
            cycleColor39(ev.deltaY > 0 ? 1 : -1);
          }, { passive: false });
          tb29.addEventListener('contextmenu', function(ev){
            ev.preventDefault(); ev.stopPropagation(); cycleTeam35(-1); /* R35 右鍵反向 */
          });
          div.appendChild(tb29);
        }
        if (key && i === 0) {
          /* R29 已裝備造型套用到準備名片格(原版CGameSlot三處共用,USE_EVIDENCE §1.4/2.1;
           * 逐件槽位為單機分配揭露): acc背景左下, chacc右上, emot左上小圖 */
          [['acc','seat-equip-acc'],['chacc','seat-equip-chacc'],['emot','seat-equip-emot']].forEach(function(cfg){
            var g29 = equippedGood(cfg[0]); if(!g29) return;
            var im29=document.createElement('img');
            im29.className=cfg[1]; im29.alt=''; im29.dataset.key=g29.key;
            setImgSrc(im29,'extracted/image/Fx/'+g29.img+'_frames/frame_000.webp');
            im29.onerror=function(){this.remove();};
            if(cfg[0]==='emot'){im29.style.cursor='pointer';im29.title='表情';
              im29.addEventListener('click',function(ev){ev.stopPropagation();
                im29.animate([{transform:'scale(1)'},{transform:'scale(1.8) rotate(-8deg)'},{transform:'scale(1.8) rotate(8deg)'},{transform:'scale(1)'}],{duration:700});
                play('button');});} /* R44 表情觸發(原版準備房觸發0x4a2b70,按鍵未解改點圖示揭露) */
            div.appendChild(im29);
          });
        }
        div.addEventListener('keydown', function (ev) {
          if ((ev.key === 'Enter' || ev.key === ' ') &&
              i > (mode === '2p' ? 1 : 0)) { ev.preventDefault(); div.click(); }
          else if ((ev.key === 't' || ev.key === 'T') && key &&
              i > (mode === '2p' ? 1 : 0)) { /* R35 T鍵循環AI隊伍 */
            ev.preventDefault();
            aiTeam[i] = (aiTeamOf(i) + (ev.shiftKey ? 7 : 1)) % 8;
            seatCursor = i; fillPrep(); syncTouch(); play('button');
          }
          else if ((ev.key === 'c' || ev.key === 'C') && key &&
              i > (mode === '2p' ? 1 : 0)) { /* R39 C鍵循環AI顏色(獨立於隊伍) */
            ev.preventDefault();
            aiColor[i] = (aiColorOf(i) + (ev.shiftKey ? 7 : 1)) % 8;
            seatCursor = i; fillPrep(); syncTouch(); play('button');
          }
        });
        if (i > (mode === '2p' ? 1 : 0)) div.addEventListener('click', function () {
          /* A12-042 座位上限依 MapMax: 開座超出上限先提示不開啟 */
          if (!seatOpen[i] && !mapRandomSel && MAP_META10[selectedMap]) {
            var total12 = openEnemyCount() + (mode === '2p' ? 2 : 1) + 1;
            if (total12 > MAP_META10[selectedMap][3]) {
              announce12('地圖人數上限 ' + MAP_META10[selectedMap][3] + '，無法再開座位');
              play('button'); return;
            }
          }
          seatOpen[i] = !seatOpen[i]; seatCursor = i;
          enemyCountSetting = seatOpen.filter(function (o, j) {
            return o && j > (mode === '2p' ? 1 : 0); }).length;
          fillPrep(enemyCountSetting === 0); play('button'); /* A10-065 */
        });
        box.appendChild(div);
      })(i);
    }
    /* 選角色 8 格座標證實：表 0x5744b0 (491/587/683,52/122/192)，中央為隨機鈕；
     * 10 角色以目前選取為中心輪替顯示 8 格（格內角色對應未證實，報告揭露） */
    var CELLS = [[491,52],[587,52],[683,52],[491,122],[683,122],[491,192],[587,192],[683,192]];
    var ALL_CHARS = ['Character/C00','Character/C01','Character/C03','Character/C05',
      'Character/C04','Character/C06','Character/C02','Character/C07',
      'Character/C08','Character/C09'];
    var selIdx9 = ALL_CHARS.indexOf(selectedChar);
    var winStart = selIdx9 > 7 ? selIdx9 - 7 : 0; /* L07 C08/C09 輪替可達 */
    var CELL_CHARS = ALL_CHARS.slice(winStart, winStart + 8);
    if (selIdx9 >= 0) charCursor = selIdx9 - winStart;
    var cbox = $('prep-chars');
    cbox.innerHTML = '';
    CELLS.forEach(function (cell, ci) {
      var c = CELL_CHARS[ci];
      var b = document.createElement('button');
      b.setAttribute('aria-label', '角色' + charName52(c)); /* R52 D 原名 */
      b.className = c === selectedChar ? 'selected' : '';
      b.style.left = (cell[0] / 8) + '%';
      b.style.top = (cell[1] / 6) + '%';
      b.innerHTML = '<img class="cell-bg" alt="" ' + imgAttr('extracted/image/Fx/Prepare/BtSelBomber_frames/frame_' +
        (c === selectedChar ? '003' : '000') + '.webp') + ' onerror="this.remove()">' +
        portraitLayersHtml({ charKey: c, alive: true, team: teamSel }, 'cell-char');
      var cellBg = b.querySelector('.cell-bg');
      if (c !== selectedChar && cellBg) {
        b.addEventListener('mouseenter', function () { /* R50-A push style0x21(Fx0x453218)hover=frame003 */
          setImgSrc(cellBg, 'extracted/image/Fx/Prepare/BtSelBomber_frames/frame_003.webp'); });
        b.addEventListener('mouseleave', function () {
          setImgSrc(cellBg, 'extracted/image/Fx/Prepare/BtSelBomber_frames/frame_000.webp'); });
        b.addEventListener('mousedown', function () {
          setImgSrc(cellBg, 'extracted/image/Fx/Prepare/BtSelBomber_frames/frame_001.webp'); });
        b.addEventListener('mouseup', function () {
          setImgSrc(cellBg, 'extracted/image/Fx/Prepare/BtSelBomber_frames/frame_003.webp'); });
      }
      b.addEventListener('click', function () {
        selectedChar = c; charCursor = ci; fillPrep(); play('button');
      });
      cbox.appendChild(b);
    });
    var teamBox = $('prep-team');
    if (teamBox) {
      teamBox.innerHTML = '';
      for (var ti = 0; ti < 8; ti++) {
        (function (idx) {
          /* R20 原版選隊（0x44e510）：offset0無人/2佔據(像素同0)/
           * 3,4 hover每6tick閃爍；勾40=P1/41=P2/42=同隊。offset1無證據不用 */
          var cell = document.createElement('span');
          cell.className = 'team-cell';
          var timg = document.createElement('img');
          timg.className = 'team-btn'; timg.alt = '隊伍' + (idx + 1);
          timg.setAttribute('aria-label', '隊伍' + (idx + 1));
          var marker = document.createElement('img');
          marker.className = 'team-marker'; marker.alt = '';
          marker.onerror = function () { this.remove(); };
          var enemyTeam20=-1; /* R35 AI多隊:佔據判定改逐座位 */
          var mark20 = idx===teamSel ? (mode==='2p'?42:40) : null;
          var setTeam = function (off) {
            setImgSrc(timg, 'extracted/image/Fx/Prepare/ImgTeam_frames/frame_' +
              pad(idx * 5 + off) + '.webp');
            if (mark20 === null) marker.classList.add('hidden');
            else { marker.classList.remove('hidden');
              setImgSrc(marker, 'extracted/image/Fx/Prepare/ImgTeam_frames/frame_' +
                pad(mark20) + '.webp'); }
          };
          var base = function () {
            setTeam((idx===teamSel||[1,2,3,4,5,6,7].some(function(si35){return si35>(mode==='2p'?1:0)&&seatOpen&&seatOpen[si35]&&aiTeamOf(si35)===idx;})) ? 2 : 0); }; /* R35 */
          base();
          timg.onerror = function () { this.remove(); };
          var hoverTimer20=null;
          timg.addEventListener('mouseenter', function () {
            var flip=0; setTeam(3);
            hoverTimer20=setInterval(function(){ if(!timg.isConnected){clearInterval(hoverTimer20);hoverTimer20=null;return;} flip^=1; setTeam(3+flip); },180); }); /* R21 F3 detached自清 */
          timg.addEventListener('mouseleave', function(){
            if(hoverTimer20) clearInterval(hoverTimer20); hoverTimer20=null; base(); });
          timg.addEventListener('click', function () {
            if(hoverTimer20) clearInterval(hoverTimer20); hoverTimer20=null; /* R24 F19 */
            teamSel = idx; fillPrep(); play('button');
          });
          cell.appendChild(timg); cell.appendChild(marker);
          teamBox.appendChild(cell);
        })(ti);
      }
    }
    applyTeamDye(document.getElementById('screen-prepare'));
    /* 地圖區證據版面（F10-D06/D12）：主題大圖 frame0(587,316)84x65 純顯示、
     * 名稱(678,326)、MapSize(678,342)=hdr[1] X hdr[0]、MapMax(678,358)=hdr[2]；
     * 隨機狀態顯示 ? X ? / ?。無預覽縮圖、主題圖不可點。 */
    var themeImg = $('prep-theme');
    var meta10 = MAP_META10[selectedMap];
    var dispTheme = mapRandomSel
      ? (mapRandomSel.theme || 'Random') : mapTheme(selectedMap);
    if (themeImg) {
      setImgSrc(themeImg, 'extracted/image/Fx/Theme/' + dispTheme +
        '_frames/frame_000.webp');
      themeImg.onclick = null; /* R17 */
      themeImg.onerror = function () { this.removeAttribute('src'); };
    }
    var cemEl = $('prep-cemetery');
    if (cemEl) {
      var isCem12 = selectedMap && selectedMap.indexOf('Cemetery') === 0;
      cemEl.classList.toggle('hidden', !isCem12);
      if (isCem12) setImgSrc(cemEl, 
        'extracted/image/Fx/Tile10/cemetery_frames/frame_000.webp');
    }
    var pcx = $('prep-cx');
    if (pcx && !pcx.innerHTML) {
      pcx.innerHTML = ''; /* R16 長字串條壓準備頁,移除素材展示 */
      paintCx12(pcx);
    }
    var mnEl = $('prep-map-name'), msEl = $('prep-map-size'),
        mmEl = $('prep-map-max');
    if (mnEl) mnEl.textContent = mapRandomSel
      ? mapDisplayName(null) /* R17 主題隨機亦顯示隨機選擇，靠主題圖區分 */
      : (selectedMap ? mapDisplayName(selectedMap) : '');
    /* A12-048 隨機 ? 以 PrepareImg frame16 圖字,數字全圖字；
     * R17 補 FxLang MapSize「地圖尺寸」/MapMax「人數限制」標籤（原版 %s: 格式） */
    var mapSizeLbl17 = langZh17('MapSize', '地圖尺寸');
    var mapMaxLbl17 = langZh17('MapMax', '人數限制');
    /* R19 準備頁尺寸裁切修正：原版三行皆純文字繪製（Fx 0x4514c6/
       0x4515d2/0x4516d9，x=678，格式 "%s:%d X %d"/"%s:? X ?"/
       "%s:%d"/"%s:?"），數字圖混排使寬度超出灰框內緣 x=763；
       改回原版純文字格式（座標不動） */
    if (msEl) msEl.textContent = mapSizeLbl17 + ':' +
      (mapRandomSel || !meta10 ? '? X ?' : meta10[1] + ' X ' + meta10[2] /* R50 D 寬X高 */);
    if (mmEl) mmEl.textContent = mapMaxLbl17 + ':' +
      (mapRandomSel || !meta10 ? '?' : meta10[3]);
    /* A12-046/047/EVIDENCE12 §7 能力面板證實: 原點(320,45)160x80,
     * 底圖固定 frame17(frame18 語意未證實不用),名牌 frame20+編號於
     * +(50,7)(C08/C09 無名牌幀不畫,A12-037),三列 bar x=54 h=11
     * y=26水球/40水柱/54速度,max下init上,寬=value*100/10(分母推定10),
     * 顏色證實;BomberAttr v1速度init v2速度max v3水球init v4水球max
     * v5水柱init v6水柱max */
    var abPanel = $('prep-ability-panel');
    if (abPanel) {
      var attr12 = bomberAttr.filter(function (a) {
        return a.name === selectedChar; })[0];
      var v12 = attr12 ? attr12.values : [0,5,7,1,10,1,7];
      var charNum12 = parseInt(selectedChar.slice(-2), 10);
      var bar12 = function (y, maxV, initV, maxC, initC) {
        return '<span class="ab-bar" style="left:' + (54/160*100) +
          '%;top:' + (y/80*100) + '%;width:' + (Math.min(100, maxV*10)/160*100) +
          '%;height:' + (11/80*100) + '%;background:rgb(' + maxC + ')"></span>' +
          '<span class="ab-bar" style="left:' + (54/160*100) +
          '%;top:' + (y/80*100) + '%;width:' + (Math.min(100, initV*10)/160*100) +
          '%;height:' + (11/80*100) + '%;background:rgb(' + initC + ')"></span>';
      };
      abPanel.innerHTML =
        '<img class="ab-bg" alt="" ' + imgAttr('extracted/image/Fx/Prepare/PrepareImg_frames/frame_017.webp') + ' onerror="this.remove()">' +
        (charNum12 <= 7
          ? '<img class="ab-name" alt="' + charName52(selectedChar) + '" ' /* R52 D 原名 */ + imgAttr('extracted/image/Fx/Prepare/PrepareImg_frames/frame_' +
            pad(20 + charNum12) + '.webp') + ' onerror="this.remove()">'
          : '') + /* R23 H 無名牌提示移除 */
        bar12(26, v12[4], v12[3], '195,232,150', '238,254,228') +
        bar12(40, v12[6], v12[5], '131,210,19', '195,232,150') +
        bar12(54, v12[2], v12[1], '28,155,0', '131,210,19');
      abPanel.setAttribute('aria-label', '能力面板 ' + charName52(selectedChar) + /* R52 D 原名 */
        ' 水球' + v12[3] + '/' + v12[4] + ' 水柱' + v12[5] + '/' + v12[6] +
        ' 速度' + v12[1] + '/' + v12[2]);
      fixImgs(abPanel);
    }
    if (prepScreen) prepScreen.classList.toggle('dual', mode === '2p');
    fillPractice();
    if (focusSeat12 >= 0) {
      var seats12 = document.querySelectorAll('.prep-seat');
      if (seats12[focusSeat12]) seats12[focusSeat12].focus();
    }
    if (screen === 'screen-prepare') syncTouch();
  }
  /* 練習模式 AI 等級：按鈕表 0x574768、LevelUp ID 3600+i / LevelDown 3700+i、
   * 等級邊界 1-31（Fx 0x459bd0 證實）；等級對行為影響未證實，僅影響思考間隔（推定） */
  function fillPractice() {
    var box = $('prep-practice');
    if (!box) return;
    var on = roomMode === 'practice';
    box.classList.toggle('hidden', !on);
    box.innerHTML = '';
    if (!on) return;
    var title = document.createElement('img');
    title.className = 'title-practice'; title.alt = '';
    setImgSrc(title, 'extracted/image/Fx/PraticePrepare/TitlePractice_frames/frame_000.webp');
    title.onerror = function () { this.remove(); };
    box.appendChild(title);
    var TABLE = [[107,143],[210,143],[313,143],[416,143],[107,243],[210,243],[313,243],[416,243]];
    TABLE.forEach(function (cell, i) {
      if (i === 0) return;
      if (mode === '2p' && i === 1) return; /* A12-039 P2座位不放AI等級鈕 */
      if (seatOpen && !seatOpen[i]) return;
      [['Bt_LevelUp', 0, 1], ['Bt_LevelDown', 43, -1]].forEach(function (cfg) {
        var b = document.createElement('button');
        b.className = 'lv-btn ' + (cfg[2] > 0 ? 'lv-up' : 'lv-down');
        b.dataset.seat = i;
        b.setAttribute('aria-label', '座位' + (i + 1) + ' AI等級' +
          (cfg[2] > 0 ? '+' : '-'));
        b.style.left = (cell[0] / 8) + '%';
        b.style.top = ((cell[1] + cfg[1]) / 6) + '%';
        b.innerHTML = '<img alt="" data-sprite="Fx/PraticePrepare/' + cfg[0] +
          '" ' + imgAttr('extracted/image/Fx/PraticePrepare/' + cfg[0] + '_frames/frame_000.webp') + ' onerror="this.remove()">';
        b.addEventListener('click', function () {
          /* R15 等級步進 15 強推定：只停 1/16/31（證實三檔） */
          var curLv = aiLevel41(i); /* R41-A */
          aiLevels[i] = cfg[2] > 0 ? (curLv < 16 ? 16 : 31)
            : (curLv > 16 ? 16 : 1);
          fillPrep(); play('button');
        });
        box.appendChild(b);
      });
      var num = document.createElement('span');
      num.className = 'lv-num';
      num.style.left = ((cell[0] - 30) / 8) + '%'; /* R21 單機排版: 等級數字原版位置未證實(B6.4),移回座位內鈕左側避重疊 */
      num.style.top = ((cell[1] + 18) / 6) + '%';
      num.setAttribute('aria-label', 'AI等級' + aiLevel41(i)); /* R41-A */
      num.innerHTML = frameRowHtml('Fx/Prepare/PrepareImg',
        digitFrames(String(aiLevel41(i)), 0, null)); /* R41-A */
      box.appendChild(num);
    });
  }
  /* ===== 第十二輪 CxUni 字形擴充 + 素材接線 helpers =====
   * CxUniGlyphs 1,431 字原只畫地圖名 ASCII;本輪以原版字形渲染商店/
   * 地圖/道具/頻道/個人資料等實際中文標籤(逐字驗證存在於字形表,
   * 缺字不使用)。canvas 以 data-cx 標記,paintCx12 繪製。 */
  function cx12Html(text) {
    /* R35 字體清晰:背板2倍預繪(26/字x28),CSS顯示原尺寸,縮放不糊 */
    return '<canvas class="cx12-text" data-cx="' + escHtml(text) +
      '" width="' + (String(text).length * 52) + '" height="56" role="img" aria-label="' +
      escHtml(text) + '"></canvas>';
  }
  function paintCx12(root) {
    if (!root || !root.querySelectorAll || !Object.keys(cxGlyphs).length) return;
    root.querySelectorAll('canvas[data-cx]').forEach(function (cv) {
      var text = cv.dataset.cx || '';
      if (cv.dataset.painted === text) return;
      cv.dataset.painted = text;
      var c2 = cv.getContext('2d');
      c2.clearRect(0, 0, cv.width, cv.height);
      drawCxText(c2, text, 0, 4, 4, '#123a5c'); /* R37 4倍背板非整數縮放不丟列 */
    });
  }
  /* 素材接線: sprite 全影格列(狀態幀/圖示組)與單圖;Tier B 座標未校正,
   * 線上功能以 disabled action 誠實停用,不自創流程。 */
  /* R24 F8 死碼 asset12Img 移除(零呼叫) */
  function asset12Disabled(sprite, label) {
    return { sprite: sprite, label: label, has004: 1, disabled: true,
      fn: function () {} };
  }
  function drawCxText(c2, text, x, y, scale, color) {
    c2.fillStyle = color || '#fff';
    var cx = x;
    String(text).split('').forEach(function (ch) {
      var g = cxGlyphs[ch];
      if (g) {
        if (g.b && !g.rows) { /* 緊湊編碼還原 12x12 bitmap */
          var raw = atob(g.b), rows = [], bp = 0;
          for (var ry0 = 0; ry0 < 12; ry0++) {
            var row0 = '';
            for (var rx0 = 0; rx0 < 12; rx0++) {
              row0 += (raw.charCodeAt(bp >> 3) & (0x80 >> (bp & 7))) ? '#' : '.';
              bp++;
            }
            rows.push(row0);
          }
          g.rows = rows;
        }
        g.rows.forEach(function (row, ry) {
          row.split('').forEach(function (px, rx) {
            if (px === '#') c2.fillRect(cx + rx * scale, y + ry * scale, scale, scale);
          });
        });
        cx += (g.w + 1) * scale;
      } else cx += 7 * scale;
    });
    return cx - x;
  }
  /* ---------- 載入 ---------- */

  /* 第七輪素材壓縮：地圖/ObjectTable 字典編碼 v2 解碼（舊格式透傳） */
  function decodeMap(d, mapName10) {
    if (d && d.v === 3) { /* 第九輪字串編碼：f/o base36 逗號串、k 數字串（無損） */
      d = { v: 2, w: d.w, h: d.h, t: d.t, s: d.s, i: d.i, hd: d.hd, d: d.d,
        f: d.f.split(',').map(function (x) { return parseInt(x, 36); }),
        o: d.o.split(',').map(function (x) { return parseInt(x, 36) - 1; }),
        k: d.k.split('').map(function (x) { return parseInt(x, 10); }) };
    }
    if (!d || d.v !== 2) return d;
    var grid = [];
    for (var y = 0; y < d.h; y++) {
      var row = [];
      for (var x = 0; x < d.w; x++) {
        var j = y * d.w + x;
        row.push({ floor: d.d[d.f[j]],
                   object: d.o[j] < 0 ? null : d.d[d.o[j]],
                   kind: d.k[j] });
      }
      grid.push(row);
    }
    /* hdr[3]=等級門檻、hdr[4]=Premium（F10-D03，非主題）；主題=檔名去尾2碼 */
    return { width: d.w, height: d.h, spawns: d.s,
             items: d.i, grid: grid, header: d.hd,
             name: mapName10 || '', theme: mapName10 ? mapName10.slice(0, -2) : '',
             mapMax: d.hd ? d.hd[2] : 0, levelReq: d.hd ? d.hd[3] : 0,
             premium: d.hd ? d.hd[4] : 0 };
  }
  function decodeObjectTable(o) {
    if (!o || (o.v !== 2 && o.v !== 4)) return o;
    var out = {};
    Object.keys(o.defs).forEach(function (k) {
      var v = o.defs[k];
      out[k] = v === null ? null : v.map(function (e) {
        return { anim: o.anims[e[0]], sprite: o.sprites[e[1]],
                 frames: o.v === 4 ? o.seqs[e[2]] : e[2] };
      });
    });
    return out;
  }
  function decodeGlyphs(g) {
    if (!g) return {};
    if (g.glyphs) return g.glyphs;
    /* 緊湊編碼：chars + w(base36 字元) + bitmap blob 單次 base64（無損） */
    var raw = atob(g.b), out = {};
    for (var i = 0; i < g.chars.length; i++) {
      var rows = [], bp = i * 144;
      for (var ry = 0; ry < 12; ry++) {
        var row = '';
        for (var rx = 0; rx < 12; rx++) {
          row += (raw.charCodeAt(bp >> 3) & (0x80 >> (bp & 7))) ? '#' : '.';
          bp++;
        }
        rows.push(row);
      }
      out[g.chars[i]] = { w: parseInt(g.w[i], 36), rows: rows };
    }
    return out;
  }
  function existingMapNames() {
    /* 選圖清單只列 manifest 實際存在的地圖（空間子集同步安全） */
    return Object.keys(MAP_META10).filter(function (name) {
      return !assetSet || assetExists('other/Fx/Map/' + name + '.json');
    }).sort();
  }
  function ensureMap(name) {
    if (maps[name]) return Promise.resolve(true);
    if (mapLoadPromises[name]) return mapLoadPromises[name];
    var path = 'other/Fx/Map/' + name + '.json';
    if (assetSet && !assetExists(path)) return Promise.resolve(false);
    mapLoadPromises[name] = readJson(path).then(function (data) {
      data = decodeMap(data, name);
      if (data && data.grid && data.width && data.height) {
        maps[name] = data;
        /* R39 登入/頻道階段只載地圖 JSON,不預載遊戲素材 */
        if (screen === 'screen-channel' || screen === 'screen-room' ||
            screen === 'screen-prepare' || screen === 'main')
          preloadMapAssets(name);
        return true;
      }
      return false;
    }).catch(function () { return false; })
      .then(function (ok) { delete mapLoadPromises[name]; return ok; });
    return mapLoadPromises[name];
  }
  /* 第十二輪地圖預載重寫(根因: 舊版無條件預載輸送帶32幀+全部物件動畫幀,
   * 角色卻只預載用不到的 LayerCombined frame0,實際上場的
   * LayerStatic/LayerAdjust Start 幀全在進遊戲後才逐張請求):
   * 關鍵=地圖實際 floor/object 預設動畫幀+上場角色 Start 圖層+肖像+
   * 主題/舞台/側欄首幀,高優先並回傳完成 promise 供開始等待;
   * 背景=其餘動畫幀(Walk/Stop/Die/物件其他動畫/Bomb/Bubble 等)idle 低優先。
   * 輸送帶僅地圖實際有 TileConv 時預載。 */
  function animDefOf(key, name) {
    var defs = objectDefs[key] || [];
    var want = name.toLowerCase().replace(/\s+/g, '');
    for (var i = 0; i < defs.length; i++) {
      var an = defs[i].anim.toLowerCase().replace(/^\d+\s*/, '').replace(/\s+/g, '');
      if (an === want) return defs[i];
    }
    for (var j = 0; j < defs.length; j++) {
      var an2 = defs[j].anim.toLowerCase().replace(/^\d+\s*/, '').replace(/\s+/g, '');
      if (an2.indexOf(want) === 0) return defs[j];
    }
    return null;
  }
  function seatedChars() {
    var charKey = selectedChar || 'Character/C00';
    var bots = ['Character/C00','Character/C01','Character/C03','Character/C05',
      'Character/C04','Character/C06','Character/C02','Character/C07',
      'Character/C08','Character/C09'].filter(function (c) { return c !== charKey; });
    var chars = [charKey];
    if (mode === '2p') chars.push(bots[0]);
    var enemySeats = [];
    for (var si = (mode === '2p' ? 2 : 1); si < 8; si++)
      if (!seatOpen || seatOpen[si]) enemySeats.push(si);
    if (!seatOpen) enemySeats = enemySeats.slice(0, enemyCountSetting);
    enemySeats.forEach(function (seat) {
      chars.push(bots[(seat - 1) % bots.length]); });
    return chars;
  }
  var extraPacksScheduled = {};
  function scheduleExtraPacks(chars) {
    /* extra/charx(坐騎/Ghost/結算/角色其餘圖層)進準備頁後背景抓,
     * 不拖慢啟動;每組只排一次。 */
    if (screen !== 'screen-prepare' && screen !== 'main') return;
    if (!extraPacksScheduled.extra) {
      extraPacksScheduled.extra = 1;
      queueIdle(function () { loadAtlasPack('atlas12-extra.bin', 'low'); });
    }
    chars.forEach(function (c) {
      var k = 'charx-' + c;
      if (extraPacksScheduled[k]) return;
      extraPacksScheduled[k] = 1;
      queueIdle(function () {
        loadAtlasPack('atlas12-charx-' + c.slice(-3) + '.bin', 'low'); });
    });
  }
  function preloadMapAssets(name) {
    var data = maps[name];
    if (!data || !data.grid || !Object.keys(objectDefs).length)
      return Promise.resolve(false);
    var chars = seatedChars();
    var sig = name + '|' + mode + '|' + chars.join(',');
    if (criticalPromises[sig]) return criticalPromises[sig];
    var critImgs = [], seen = {}, critJobs39 = [];
    function crit(sprite, frame, layer) {
      if (!sprite) return;
      var key = sprite + '|' + (frame || 0) + '|' + (layer || '');
      if (seen[key]) return; seen[key] = 1;
      critJobs39.push([sprite, frame || 0, layer || '']);
    }
    function critRun39(job) {
      var sprite = job[0], frame = job[1], layer = job[2];
      var img = layer ? frameImageLayer(sprite, frame, layer, 'high')
                      : frameImage(sprite, frame, 'high');
      if (img) {
        critImgs.push(img);
        /* R21 crit 釘選改直接列 frameImage 候選路徑，不再全掃 imgCache
         * （量測：啟動 loadDone 約2.2s 本地；全掃為 O(crit×cache)） */
        ['LayerCombined', '', 'LayerStatic'].forEach(function (suf) {
          [frame || 0, 0].forEach(function (fr) {
            var cp = resolveAsset('image/Fx/' + sprite + (layer || suf) +
              '_frames/frame_' + pad(fr) + '.webp');
            if (cp) { imgPinned[cp] = 1;
              if (aliasMap[cp]) imgPinned[aliasMap[cp]] = 1; }
          });
        });
      }
    }
    function bg(sprite, frame, layer) {
      if (!sprite) return;
      var key = 'bg|' + sprite + '|' + (frame || 0) + '|' + (layer || '');
      if (seen[key]) return; seen[key] = 1;
      queueIdle(function () {
        if (layer) frameImageLayer(sprite, frame || 0, layer, 'low');
        else frameImage(sprite, frame || 0, 'low');
      });
    }
    /* 地圖實際 floor/object: 預設動畫幀關鍵,其他動畫背景 */
    var objs = {};
    data.grid.forEach(function (row) { row.forEach(function (cell) {
      if (cell.floor) objs[cell.floor] = 1;
      if (cell.object) objs[cell.object] = 1;
    }); });
    Object.keys(objs).forEach(function (obj) {
      var defs = objectDefs[obj];
      if (defs && defs.length) {
        var def = null;
        for (var i = 0; i < defs.length; i++)
          if (/default/i.test(defs[i].anim)) { def = defs[i]; break; }
        if (!def) def = defs[0];
        defs.forEach(function (d) {
          if (!d.sprite || !d.frames) return;
          d.frames.forEach(function (f) {
            if (d === def) crit(d.sprite, f[0]); else bg(d.sprite, f[0]); });
        });
      } else {
        var m = obj.match(/^(Tile\d+)(?:_[A-Za-z]+)?\/(.+)$/);
        if (m) crit(m[1] + '/' + m[2], 0);
        var m2 = obj.match(/^TileConv\/(.+)$/);
        if (m2) crit('TileConv/' + m2[1], 0);
      }
      if (/Waterway/.test(obj))
        [0,1,2,3,4,5,6,9,10,11].forEach(function (f) {
          crit('Game/UndergroundWater', f); });
    });
    /* 上場角色: Start 圖層全幀+肖像首幀關鍵;Walk/Stop/Blink/Die 等背景 */
    chars.forEach(function (c) {
      /* 上場角色核心圖層全幀關鍵(Start/Walk四向/Stop/Blink/肖像),
       * 進遊戲即完整,不出現圓點佔位;其餘圖層由 charx pack 背景補齊 */
      ['Start','WalkDown','Blink'].forEach(function (an) {
        var d = animDefOf(c, an);
        if (d && d.frames) d.frames.forEach(function (f) {
          crit(d.sprite, f[0], 'LayerStatic');
          crit(d.sprite, f[0], 'LayerAdjust'); });
      });
      ['WalkLeft','WalkRight','WalkUp'].forEach(function (an) {
        var d = animDefOf(c, an);
        if (d) { crit(d.sprite, 0, 'LayerStatic');
                 crit(d.sprite, 0, 'LayerAdjust'); }
      }); /* 其餘 Walk 幀由 pack idle 預解碼補齊(blob 本地,無網路等待) */
      [0, 1].forEach(function (f) {
        crit(c + '-Portrait', f, 'LayerStatic');
        crit(c + '-Portrait', f, 'LayerAdjust'); });
      crit(c + '-PortraitDie', 0, 'LayerStatic');
      crit(c + '-PortraitDie', 0, 'LayerAdjust');
    });
    /* 主題/舞台/側欄/開局字形首幀 */
    crit('Theme/' + name.slice(0, -2), 1);
    crit('Etc/GameModeImg', mode === '2p' ? 1 : 0);
    [0,1,2,3,4].forEach(function (f) { crit('Game/Start', f); });
    [0,1,2].forEach(function (f) { crit('Game/SelfIndicator00', f); });
    if (mode === '2p') [0,1,2].forEach(function (f) {
      crit('Game/SelfIndicator01', f); });
    [3,4,5,6,7,8].forEach(function (f) { bg('Game/SelfIndicator00', f); });
    [0,1,10,12].forEach(function (f) { crit('Shadow/Shadow', f); });
    crit('Etc/PortraitHandle', 0);
    crit('Etc/ItemBox', 0); crit('Etc/ItemBoxCursor', 0);
    [1,2,3,4].forEach(function (f) { bg('Etc/ItemBox', f); });
    bg('Etc/ItemBoxCursor', 1);
    [0,3].forEach(function (f) { crit('Game/Timer', f); });
    [1,2,4,5,6,7,8,9].forEach(function (f) { bg('Game/Timer', f); });
    for (var ri = 0; ri < chars.length; ri++) crit('Game/GaugeImg', 17 + ri);
    crit('Game/GaugeImg', 4); crit('Game/GaugeBg', mode === '2p' ? 1 : 0);
    /* 遊戲舞台背景(CSS background,非 imgCache): 以 Image 預熱快取 */
    var stagePath = 'image/Fx/Game/' + (mode === '2p' ? 'CAStage2p.webp' : 'CAStage.webp');
    if (assetExists(stagePath)) {
      var st = new Image(); st.decoding = 'async';
      try { st.fetchPriority = 'high'; } catch (e) {}
      st.src = fileUrl(stagePath); critImgs.push(st);
    }
    /* 通用物件全幀關鍵: 水球/遙控/盲目/泡泡/水柱Fire00+FireBlind/
     * 影子/紅區/道具圖示/道具箱/HurryUp,首次出現即完整 */
    var critRange = function (sprite, max) {
      for (var f = 0; f <= max; f++) crit(sprite, f); };
    critRange('Bomb/Bomb00', 3); critRange('Bomb/BombRadio', 3);
    critRange('Bomb/BombBlind', 3); critRange('Bomb/Bubble00', 8);
    critRange('Bomb/Fire00', 99); /* FireBlind 由 idle 預解碼 */
    critRange('Shadow/Shadow', 13); /* R25 RedZone提示移除,不預載 */
    critRange('Game/HurryUp', 6);
    crit('Game/ItemBox00', 0); crit('Game/ItemBox01', 0);
    ITEM_DEFS.forEach(function (d) { crit(d.sprite, 0); });
    ['Item/TrapGround','Item/BondGround','Item/BananaGround',
     'Item/PushpinGround'].forEach(function (sp) { crit(sp, 0); });
    /* pack 本體亦為關鍵條件;extra/charx 背景載入(坐騎/Ghost/其餘圖層) */
    var packNames = ['atlas12-common.bin'].concat(chars.map(function (c) {
      return 'atlas12-char-' + c.slice(-3) + '.bin'; }));
    var packPromises = packNames.map(function (n) {
      return loadAtlasPack(n, 'high'); });
    scheduleExtraPacks(chars);
    /* R39 crit 建圖分片(48/批): 進大廳觸發預載不阻塞切頁;
     * startLevel 以 promise 等待保底,規則不變。 */
    var critDone39 = new Promise(function (resolve39) {
      var ji39 = 0;
      (function slice39() {
        var end39 = Math.min(critJobs39.length, ji39 + 48);
        for (; ji39 < end39; ji39++) critRun39(critJobs39[ji39]);
        if (ji39 < critJobs39.length) { setTimeout(slice39, 0); return; }
        resolve39(true);
      })();
    });
    var promise = critDone39.then(function () {
      return Promise.all(
        packPromises.concat(critImgs.map(trackImg)));
    }).then(function () {
      criticalReady[sig] = true; promise.ready = true;
      /* 關鍵完成後 idle 分批預解碼 pack 其餘影格(Walk其他向/FireBlind/
       * 道具輪替幀等),首次出現即完整且不塞啟動主執行緒 */
      queueIdle(function () {
        instantiateAtlasPaths(Object.keys(atlasIndex54)); }); /* R54 */
      /* R39 預染色: 上場角色 LayerAdjust 幀在準備頁 idle 先算
       * 兩隊色 dyedCanvas 快取,遊戲中 draw 不再首次逐像素染色。 */
      var dyeJobs39 = [];
      chars.forEach(function (c) {
        ['Start','WalkDown','WalkLeft','WalkRight','WalkUp','Blink']
          .forEach(function (an) {
            var d = animDefOf(c, an);
            if (d && d.frames) d.frames.forEach(function (f) {
              dyeJobs39.push([d.sprite, f[0]]); });
          });
      });
      var dyeIdx39 = [teamSel % 8, (teamSel + 1) % 8];
      for (var di39 = 1; di39 < 8; di39++) /* R39 自訂AI顏色一併預染色 */
        if (dyeIdx39.indexOf(aiColorOf(di39)) < 0) dyeIdx39.push(aiColorOf(di39));
      (function dyeSlice39() {
        var n39 = 0;
        while (dyeJobs39.length && n39 < 3) {
          if (state === 'playing' && screen === 'main') break;
          var job39 = dyeJobs39.shift(); n39++;
          var im39 = frameImageLayer(job39[0], job39[1],
            'LayerAdjust', 'low');
          if (im39 && im39.complete && im39.naturalWidth)
            dyeIdx39.forEach(function (ix) { dyedCanvas(im39, ix); });
        }
        if (dyeJobs39.length &&
            !(state === 'playing' && screen === 'main'))
          queueIdle(dyeSlice39);
      })();
      return true;
    });
    promise.ready = critJobs39.length === 0 &&
      packNames.every(function (n) {
        return atlasPackReady[n] || atlasPackFailed[n]; }) &&
      critImgs.every(function (im) {
        return im.complete && !im.dataset.atlasPending &&
          im.naturalWidth > 0; });
    if (promise.ready) criticalReady[sig] = true;
    criticalPromises[sig] = promise;
    return promise;
  }
  function finishLoad(mapPaths) {
    mapPathsAll = mapPaths.slice();
    /* 第十二輪: 初始地圖 JSON 與 ObjectTable 等平行抓取(舊版串行等全部
     * JSON 才抓地圖);候選依 manifest 存在性,空間子集無 Village01 時
     * 退回清單首張,不會抓不存在的圖。preload 待 objectDefs 就緒後補。 */
    var names0 = existingMapNames();
    var cand0 = (selectedMap && names0.indexOf(selectedMap) >= 0)
      ? selectedMap
      : (names0.indexOf('Village01') >= 0 ? 'Village01' : names0[0] || '');
    var earlyMap = cand0 ? ensureMap(cand0) : Promise.resolve(false);
    return Promise.all([
      readJson('other/Fx/ObjectTable/ObjectTable.json'),
      readJson('other/Fx/Etc/FxLang.json'),
      Promise.resolve({}),
      readJson('other/Fx/Attr/BomberAttr.json'),
      readJson('other/Fx/Attr/ItemAttr.json'),
      readJson('other/Fx/Attr/MapGroup.json'),
      readJson('other/CxUniGlyphs.json')
    ]).then(function (results) {
      objectDefs = decodeObjectTable(results[0]) || {};
      lang = results[1] || {};
      bomberAttr = (results[3] || []).slice().sort(function (a, b) {
        return a.name < b.name ? -1 : 1;
      });
      itemAttr = {};
      /* R46 ItemAttr成對列:空值名(掉落名)配對下一列sprite值,查表不再全miss */
      var ia46 = (results[4] && results[4].items) || [];
      ia46.forEach(function (it, ii) {
        if (it.values && it.values.length) itemAttr[it.name] = it;
        else if (ia46[ii + 1] && ia46[ii + 1].values && ia46[ii + 1].values.length)
          itemAttr[it.name] = ia46[ii + 1];
      });
      mapGroups = results[5] || [];
      cxGlyphs = decodeGlyphs(results[6]);
      /* 地圖載入優化（使用者實測「地圖很久才出現」）：
       * 舊版啟動載全部205地圖JSON；新版只載初始地圖，其餘懶載入，
       * 選圖清單以 MAP_META10+manifest 存在性列出（205/114 不變）。 */
      var names = existingMapNames();
      var practice = practicePoolNames();
      selectedMap = (selectedMap && names.indexOf(selectedMap) >= 0)
        ? selectedMap
        : (practice.indexOf('Village01') >= 0 ? 'Village01' : names[0] || '');
      return earlyMap.then(function () {
        return ensureMap(selectedMap);
      }).then(function () { return names; });
    }).then(function (names) {
      var criticalOk = Object.keys(objectDefs).length > 0 &&
        Object.keys(lang).length > 0 && Object.keys(cxGlyphs).length > 0 &&
        bomberAttr.length >= 10 && names.length > 0 && !!maps[selectedMap];
      loadDone = criticalOk;
      loadError = !loadDone;
      loadSounds();
      ['CantDecideMap','AllMustReady','SmallPlayerNo','SmallMapPlayer',
       'SmallTeamNo','TeamDoesntMatch','PremiumOnly'].forEach(function (k, i) {
        if (lang[k] && lang[k]['zh-TW']) TEAM_ERRORS[i + 1] = lang[k]['zh-TW'];
      });
      if (bgmWanted) setBgm(bgmWanted);
      else {
        var bgmRestore = { 'screen-login': 'music/Cx/MP3/StageLogin.mp3',
          'screen-channel': 'music/Cx/MP3/StageChannel.mp3',
          'screen-prepare': 'music/Fx/MP3/Prepare.mp3' }[screen];
        if (bgmRestore) setBgm(bgmRestore);
      }
      buildGlyphs(); paintCx12(document);
      var tp10 = $('touch-pages'); if (tp10) tp10.dataset.sig = '';
      fixImgs(document);
      setLoginMode(mode, true); selectChannel(channel); syncEnterBtn();
      if (screen === 'screen-prepare') fillPrep();
      if (screen === 'screen-shop') renderShop();
      if (screen === 'screen-room') syncRoomPage(); /* R39 大廳格進頁才建 */
      syncTouch();
      if (loadError) {
        /* R27 關鍵JSON失敗(manifest成功但readJson失敗)也要自動重試,
         * 舊版只在catch重試,空間路徑錯誤時直接卡WAITING */
        var rc = window.__bnbLoadRetryCount || 0;
        window.__bnbLoadRetryCount = rc + 1;
        /* R34 登入與載入解耦:背景重試(快3次後慢速),不再彈 DlgWait 擋第一畫面 */
        setTimeout(loadFromServer, rc < 3 ? 800 * (rc + 1) : 15000);
      } else {
        window.__bnbLoadRetryCount = 0;
        if (dlgOpen && dlgText33 && (screen === 'screen-login' || screen === 'screen-channel'))
          closeDlg(); /* R34 只關載入失敗框 */
        /* R39 不在登入頁預載遊戲素材;已在大廳/準備頁(快速點通)才補 */
        if (screen === 'screen-channel' || screen === 'screen-room' ||
            screen === 'screen-prepare' || screen === 'main')
          setTimeout(function () { preloadMapAssets(selectedMap); }, 0);
      }
    });
  }
  function loadFromServer() {
    if (loadInFlight) return Promise.resolve(); /* M13 併發鎖 */
    /* R36 file:// 內嵌資料照常載入,不再擋 */
    loadInFlight = true;
    maps = {}; assetSet = null; assetLower = {}; aliasMap = {};
    imgCache = {}; spritePathCache = {}; brokenUntil = {};
    imgPinned = {}; criticalPromises = {}; criticalReady = {};
    preloadedScreens = {}; sounds = {}; soundsQueued39 = false; /* A11-124 重試清快取 */
    if (window.__bnbEarly && window.__bnbEarly.prefix) { /* 空前綴不覆蓋推導 */
      ASSET_PREFIX = window.__bnbEarly.prefix;
      remoteBase = ASSET_PREFIX + EXTRACTED; /* R34 early 成功前綴校正 */
    }
    var earlyM = window.__bnbEarly && window.__bnbEarly.manifest;
    if (window.__bnbEarly) window.__bnbEarly.manifest = null;
    /* R32 manifest 雙前綴都試,成功者回寫 ASSET_PREFIX/remoteBase */
    var fetchManifest = function () {
      var cands = assetCandidates('manifest.json'), ci = 0;
      var attempt = function () {
        if (ci >= cands.length) return Promise.reject(new Error('no manifest'));
        var u = cands[ci++];
        return fetch(u, { credentials: 'omit', signal: (typeof AbortSignal!=='undefined'&&AbortSignal.timeout)?AbortSignal.timeout(10000):undefined }).then(function (r) {
          if (!r.ok) return attempt();
          ASSET_PREFIX = u.slice(0, u.length - EXTRACTED.length - 'manifest.json'.length);
          remoteBase = ASSET_PREFIX + EXTRACTED;
          return r.json();
        }).catch(attempt);
      };
      return attempt();
    };
    var embMan36 = window.__bnbData36 && window.__bnbData36.manifest;
    return (embMan36 ? Promise.resolve(JSON.parse(JSON.stringify(embMan36)))
      : earlyM ? earlyM.then(function (m) { return m || fetchManifest(); })
      : fetchManifest()).then(function (manifest) {
      var list;
      if (manifest && (manifest.v === 2 || manifest.v === 3 || manifest.v === 4)) {
        var dirs = manifest.dirs;
        if (manifest.v >= 3) /* dirs segment 字典還原 */
          dirs = manifest.dirs.map(function (parts) {
            return parts.map(function (pi) { return manifest.segs[pi]; }).join('/'); });
        list = [];
        (manifest.ranges || []).forEach(function (r) {
          if (manifest.v === 4) { /* v4: [dirIdx,start,end] frame_*.webp */
            for (var i4 = r[1]; i4 <= r[2]; i4++)
              list.push(dirs[r[0]] + '/frame_' + ('000' + i4).slice(-3) + '.webp');
          } else {
            for (var i = r[2]; i <= r[3]; i++)
              list.push(dirs[r[0]] + '/' + r[1] + ('000' + i).slice(-3) + r[4]);
          }
        });
        (manifest.files || []).forEach(function (f) {
          var fname = typeof f[1] === 'number'
            ? 'frame_' + ('000' + f[1]).slice(-3) + '.webp' : f[1];
          list.push((dirs[f[0]] ? dirs[f[0]] + '/' : '') + fname);
        });
        /* 去重 alias 因子化表：[aliasDirIdx, aliasName, canonDirIdx, canonName] */
        aliasMap = {};
        ((manifest.alias && manifest.alias.a) || []).forEach(function (a) {
          var adirs = (manifest.alias.dirs && manifest.alias.dirs.length) ? manifest.alias.dirs : dirs;
          var ad = adirs[a[0]], cd = adirs[a[2]];
          if (Array.isArray(ad)) ad = ad.map(function (pi) { return manifest.segs[pi]; }).join('/');
          if (Array.isArray(cd)) cd = cd.map(function (pi) { return manifest.segs[pi]; }).join('/');
          var an = typeof a[1] === 'number' ? 'frame_' + pad(a[1]) + '.webp' : a[1];
          var cn = typeof a[3] === 'number' ? 'frame_' + pad(a[3]) + '.webp' : a[3];
          aliasMap[(ad ? ad + '/' : '') + an] = (cd ? cd + '/' : '') + cn;
        });
        Object.keys(aliasMap).forEach(function (k) { list.push(k); });
      } else list = Array.isArray(manifest) ? manifest : (manifest.files || []);
      assetSet = {}; assetLower = {};
      var mapPaths = [];
      list.forEach(function (m) {
        var p = String(m.path || m).replace(/\\/g, '/');
        assetSet[p] = true; assetLower[p.toLowerCase()] = p;
        if (/^other\/Fx\/Map\/.+\.json$/.test(p)) mapPaths.push(p);
      });
      if (!mapPaths.length) throw new Error('manifest has no maps');
      return finishLoad(mapPaths);
    }).then(function () { loadInFlight = false; })
    .catch(function (err) {
      loadInFlight = false;
      /* R26 桌機首載失敗自動重試一次,再顯示等待框 */
      var rc2 = window.__bnbLoadRetryCount || 0;
      window.__bnbLoadRetryCount = rc2 + 1;
      console.error(err); loadError = true; loadDone = false;
      syncTouch();
      /* R34 背景重試不彈框擋登入(原版 DlgWait 為連線等待,非本機載入門檻) */
      setTimeout(loadFromServer, rc2 < 3 ? 800 * (rc2 + 1) : 15000);
    });
  }
  function showLoadError() {
    /* R34 http 載入失敗走背景重試,不再以 DlgWait 模態擋登入/頻道;
       僅 file:// 無法 fetch 時提示(原版登入舞台本機即顯示)。 */
    if (true) { /* R36 file:// 已可玩,載入失敗一律背景重試不彈框 */
      if (!loadInFlight && !loadDone) setTimeout(loadFromServer, 1000);
      return;
    }
    if (screen !== 'screen-login' && screen !== 'screen-channel') return;
    showDlg('Cx/Dialog/DlgWait', [
      { sprite: 'Fx/Dialog/Bt_Ok', label: '重試載入', has004: 1, x: 10, y: 191, w: 101, h: 33,
        fn: function () { closeDlg(); loadError = false; window.__bnbLoadRetryCount = 0;
          syncTouch(); loadFromServer(); } },
      { sprite: assetSet ? 'Cx/Dialog/BtWaitCancel' : 'Fx/Dialog/Bt_Cancel', label: '取消', has004: 1, x: 121, y: 191, w: 101, h: 33, fn: closeDlg }
    ], location.protocol !== 'file:'
      ? '載入失敗，可重試' /* R24 D 揭露句移除 */
      : '請以 http 伺服器開啟（file:// 無法載入素材）');
  }
  /* R33 看門狗:載入成功後殘留 DlgWait 自動關閉;空白死框強制顯示文字/標籤 */
  setInterval(function () {
    if (!dlgOpen) return;
    if (loadDone && /DlgWait/.test(dlgSprite33) && dlgText33 &&
        (screen === 'screen-login' || screen === 'screen-channel')) { closeDlg(); return; } /* R34 只關載入失敗框,不誤關離開等故意等待框 */
    var im33 = $('dlg-img'), tx33 = $('dlg-text');
    if (im33 && !(im33.complete && im33.naturalWidth > 0)) {
      if (tx33 && dlgText33 && tx33.classList.contains('hidden')) {
        tx33.textContent = dlgText33; tx33.classList.remove('hidden');
      }
      document.querySelectorAll('#dlg-actions .dlg-action').forEach(function (b) {
        var bi = b.querySelector('img');
        if (!bi || !(bi.complete && bi.naturalWidth > 0)) b.classList.add('label-fallback33');
      });
    }
  }, 1000);
  /* R26 桌機修正:各頁背景改JS設定(與素材路徑同一改寫規則),
   * 避免CSS相對路徑在空間版搬移後失效只剩深藍底色 */
  /* R39 只先載登入舞台背景;其餘進頁才載(show 內 stageBg39) */
  stageBgDone39['screen-login'] = 1;
  setStageBg($('screen-login'), 'image/Cx/StageLogin/CAStage.webp');
  /* R32 chat-input背景原只有CSS相對路徑,改JS雙路徑設定同舞台背景 */
  /* R37 聊天框改CSS純色底(#0079d6中心幀色),不再平鋪九宮格角幀 */
  /* R36 file:// 雙擊直接玩:內嵌資料+相對路徑素材,全 protocol 照常載入 */
  /* R39 登入頁不預載遊戲 atlas pack(common+角色包解碼/建 blob
   * 阻塞首屏);進大廳 preloadMapAssets 才高優先載,準備頁補齊。 */
  loadFromServer();

  function togglePause() {
    if (screen !== 'main') return;
    clearPointers(); clearActionKeys74(); /* R74 暫停前排入的動作不留到恢復時誤放 */
    play('button');
    announce12(state === 'playing' ? '暫停' : '繼續遊戲'); /* A12-072 */
    if (state === 'playing') {
      state = 'paused';
      /* R37 暫停無原版證據(單機附加揭露):移除放大肖像,顯示明確暫停標示 */
      $('overlay-img').innerHTML = '<span class="pause-label">暫停<br><small>點畫面或按 P / Esc 繼續</small></span>';
      var pw37 = $('overlay-portrait-wrap'); if (pw37) pw37.style.display = 'none';
      $('overlay').classList.remove('hidden');
      var rp = $('result-panel'); if (rp) rp.classList.add('hidden');
      if (bgm) bgm.pause();
      var gc = $('game-chat'); if (gc) gc.classList.add('hidden');
    } else if (state === 'paused') {
      state = 'playing';
      var pw37b = $('overlay-portrait-wrap'); if (pw37b) pw37b.style.display = '';
      $('overlay').classList.add('hidden');
      if (bgm && !bgmMuted /* R46 音效關不管BGM */) bgm.play().catch(function () {});
      /* R38 暫停回復不顯示聊天框(原版平時隱藏) */
    }
    syncTouch();
  }
  /* R40-G 恢復 README 操作：暫停點畫面繼續、結算點面板外再玩一局，
   * 並補桌機可見按鈕（同豎版既有功能/圖）；H10 防誤觸改以顯示後
   * 400ms 忽略窗達成，不再整體停用（PLAY40#2/#3）。 */
  (function () {
    var ov = $('overlay'); if (!ov) return;
    function fresh40() { return performance.now() - overlayShownAt40 >= 400; }
    ov.addEventListener('click', function (ev) {
      if (screen !== 'main' || !fresh40()) return;
      if (ev.target.closest && ev.target.closest('#overlay-actions')) return;
      if (state === 'paused') togglePause();
      else if (state === 'over' &&
          !(ev.target.closest && ev.target.closest('#result-panel'))) {
        play('button'); startLevel();
      }
    });
    var bc = $('btn-overlay-continue'), ba = $('btn-overlay-again'),
      bp = $('btn-overlay-prepare');
    if (bc) bc.addEventListener('click', function () {
      if (state === 'paused' && fresh40()) togglePause(); bc.blur(); });
    if (ba) ba.addEventListener('click', function () {
      if (state === 'over' && fresh40()) { play('button'); startLevel(); }
      ba.blur(); });
    if (bp) bp.addEventListener('click', function () {
      if (state !== 'over' || !fresh40()) return;
      play('button'); state = 'menu';
      $('overlay').classList.add('hidden'); show('screen-prepare');
      fillPrep(true); bp.blur();
    });
  })();

  /* ---------- 流程按鈕 ---------- */
  /* R35 按鈕狀態幀依反編譯(CA 0x417d20):非toggle 000正常/001按下/002停用/003-004 hover發光交替;toggle選取003;
   * 事件委派讓動態建立按鈕（商店子分類/房間格/練習等級）也有狀態幀 */
  /* R50-A toggle(style 0x11)清單:頻道分類CA0x426e83/0x426f7c/0x427075/0x42716e;
   * 大廳BtAll/BtFriends/BtGuild Fx0x44afa0/0x44b088/0x44b171;BtCheckBox CA0x40f917。
   * descriptor style->物件+0x60(CA0x417ac0),Fx0x4b569e testb $0x10,0x60:toggle無hover發光,
   * 狀態0/2/3/4->frame000/001/002/003,停用frame004;非toggle hover003<->004/按下001/停用002。 */
  function isToggleSprite50(sprite) {
    return /(^|\/)Bt(Normal|Free|Premium|Special|All|Friends|Guild|CheckBox)$/.test(sprite || '');
  }
  /* R50-A push停用幀frame002(CA0x417d20):箭頭邊界停用換幀,不只加disabled-btn class */
  function setDisabledFrame50(id, dis) {
    var el = $(id); if (!el) return;
    el.classList.toggle('disabled-btn', !!dis);
    el.disabled = !!dis;
    el.setAttribute('aria-disabled', dis ? 'true' : 'false');
    var img = el.querySelector('img[data-sprite]');
    if (img) setImgSrc(img, 'extracted/image/' + img.dataset.sprite +
      '_frames/frame_' + (dis ? '002' : '000') + '.webp');
  }
  function spriteImg(ev) {
    var btn = ev.target.closest ? ev.target.closest('button') : null;
    if (btn && btn.classList.contains('disabled-btn')) return null;
    var img = btn ? btn.querySelector('img[data-sprite]') : null;
    if (!img) return null;
    var sprite = img.dataset.sprite;
    return { btn: btn, img: img, sprite: sprite,
      setFrame: function (n) {
        if (!assetSet) return; /* R35 manifest前alias未就緒不換幀(404閃爍) */
        if (!assetExists('image/' + sprite + '_frames/frame_' +
            n + '.webp')) return;
        setImgSrc(img, 'extracted/image/' + sprite + '_frames/frame_' +
          n + '.webp');
      } };
  }
  document.addEventListener('mouseover', function (ev) {
    if (window.matchMedia && !window.matchMedia('(hover:hover)').matches) return;
    var t = spriteImg(ev); if (!t) return;
    if (ev.relatedTarget && t.btn.contains(ev.relatedTarget)) return; /* A11-127 子元素間不閃幀 */
    if (!t.btn.classList.contains('selected') && !isToggleSprite50(t.sprite)) { /* R50-A toggle無hover幀;BtSelBomber style0x21為push有hover */
      t.setFrame('003'); /* R35 hover發光003<->004交替(CA 0x417d20,間隔推定) */
      if (!t.btn._hoverTimer35) { var flip35 = 0;
        t.btn._hoverTimer35 = setInterval(function () {
          if (!t.btn.isConnected || !t.btn.dataset.hovered) {
            clearInterval(t.btn._hoverTimer35); t.btn._hoverTimer35 = null; return; }
          flip35 ^= 1; t.setFrame(flip35 ? '004' : '003');
        }, 360); }
    }
    if (!t.btn.dataset.hovered) { t.btn.dataset.hovered = '1'; play('hover'); }
  });
  document.addEventListener('mouseout', function (ev) {
    var t = spriteImg(ev); if (!t) return;
    if (ev.relatedTarget && t.btn.contains(ev.relatedTarget)) return;
    delete t.btn.dataset.hovered;
    if (t.btn._hoverTimer35) { clearInterval(t.btn._hoverTimer35); t.btn._hoverTimer35 = null; }
    t.setFrame(t.btn.classList.contains('selected') ? '003' : '000');
  });
  document.addEventListener('mousedown', function (ev) {
    var t = spriteImg(ev); if (!t) return;
    /* R50-A toggle已選取按下=frame002,未選取=001(Fx0x4b5400狀態2/3);push=001 */
    t.setFrame(isToggleSprite50(t.sprite) &&
      t.btn.classList.contains('selected') ? '002' : '001');
  });
  document.addEventListener('mouseup', function (ev) {
    var t = spriteImg(ev); if (!t) return;
    /* R50-A toggle放開回目前選取態003/000(click後由父層更新),不閃hover幀;push回003 */
    t.setFrame(isToggleSprite50(t.sprite)
      ? (t.btn.classList.contains('selected') ? '003' : '000') : '003');
  });
  document.querySelectorAll('img[data-sprite]').forEach(function (img) {
    var base = 'extracted/image/' + img.dataset.sprite + '_frames/frame_';
    img.addEventListener('error', function () {
      if (img.src.indexOf('frame_000') < 0) setImgSrc(img, base + '000.webp'); /* R35 走alias/前綴 */
    });
  });
  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('button') : null;
    if (btn && screen !== 'main') btn.blur(); /* L16 Space/Enter 不重觸發 */
  });
  function doLogin() {
    /* 帳號密碼可填可不填，空白直接進頻道（使用者要求；單機模擬） */
    if (dlgOpen && /DlgWait/.test(dlgSprite33)) closeDlg(); /* R34 等待框永不擋登入 */
    else if (dlgOpen) return;
    play('button');
    show('screen-channel'); /* 空白帳密直接進(原則保留);載入背景繼續 */
    if (!loadDone && !loadInFlight) loadFromServer();
  }
  $('btn-login').addEventListener('click', doLogin);
  /* A10-007 Enter 依序跳欄、末欄才啟動（空白仍可直接進） */
  [['login-id', 'login-pw'], ['login-pw', null],
   ['login-id2', 'login-pw2'], ['login-pw2', null]].forEach(function (cfg) {
    $(cfg[0]).addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' || ev.isComposing) return;
      if (cfg[1] && (mode === '2p' || cfg[0] === 'login-id'))
        $(cfg[1]).focus();
      else doLogin();
    });
  });
  /* A10-009 軟鍵盤 visualViewport 調整 */
  if (window.visualViewport) {
    var vvHandler = function () {
      var wrap = $('wrap'); if (!wrap) return;
      if (window.innerWidth <= 820 &&
          window.visualViewport.height < window.innerHeight - 80)
        wrap.style.height = window.visualViewport.height + 'px';
      else wrap.style.height = ''; /* A11-008 鍵盤收起/旋轉還原 */
    };
    window.visualViewport.addEventListener('resize', vvHandler);
    window.visualViewport.addEventListener('scroll', vvHandler);
    window.addEventListener('resize', vvHandler);
    window.addEventListener('resize', function () { syncTouch(); }); /* R47 旋轉切換豎版選圖選單 */
    window.addEventListener('orientationchange', function () {
      setTimeout(syncTouch, 60); });
  }
  /* 對話框（座標未校正標明）：底圖 + 原版按鈕 token 接既有流程；
   * actions=[{sprite,label,fn,disabled,has004,selected}]，text 為說明文字 */
  /* A12-069 DLG8_COORDS 死碼移除(證據見 EVIDENCE8) */
  var DLG9_ORIGINS = {"Fx/Dialog/DlgCreate":[229,166,342,268],"Cx/Dialog/DlgHelp":[229,101,342,398],"Fx/Dialog/DlgKeyMap":[199,134,402,332],"Fx/Dialog/DlgMacro":[244,108,312,384],"Fx/Dialog/DlgSelMap":[236,91,327,418],"Fx/Dialog/DlgMyinfo":[191,39,418,522],"Fx/Dialog/DlgDigiQ":[186,139,428,322],"Cx/Dialog/DlgNotice":[229,199,342,202],"Cx/Dialog/DlgRetNotice":[229,199,342,202],"Fx/Dialog/DlgPracticeNotice":[229,199,342,202],"Cx/Dialog/DlgPoll":[264,151,272,298],"Fx/Dialog/DlgRoomInfo":[251,100,297,400],"Fx/Dialog/DlgRoomInfo12":[251,52,297,496],"Fx/Dialog/DlgSelectUser":[199,154,402,292],"Fx/Dialog/DlgPassword":[243,228,314,144],"Fx/Dialog/DlgShopPresent":[199,158,402,284],"Fx/Dialog/DlgShopCoupon":[199,183,402,234],"Fx/Dialog/DlgShopText":[229,101,342,398],"Fx/Dialog/DlgJuminCheck":[199,193,402,214],"Fx/Dialog/DlgUserInfo":[190,17,419,565],"Fx/Dialog/DlgWhisper":[229,211,342,177],"Cx/Dialog/DlgNewUser":[204,41,392,517],"Cx/Dialog/DlgNewUserSuccess":[98,56,604,487],"Cx/Dialog/DlgWait":[284,179,232,242],"Fx/Shop/Popup_BuyCash":[199,73,402,454],"Fx/Shop/Popup_BuyLucci":[199,73,402,454],"Fx/Shop/Popup_Discount":[196,51,408,498],"Fx/Shop/Popup_Info":[199,74,402,452],"Fx/Shop/Popup_ShBag":[199,74,402,452],"Fx/Shop/Popup_Charge":[229,191,342,218],"Fx/Dialog/DlgOption":[208,74,384,451],"Fx/Dialog/DlgMission":[260,197,279,205],"Fx/Dialog/DlgFriendList":[120,120,560,360],"Fx/Dialog/DlgRefusalList":[261,144,277,312],"Cx/Dialog/DlgWebNotice":[154,57,492,485],"Cx/Dialog/DlgNexonClub":[229,204,342,192],"Cx/Dialog/DlgLogin":[229,204,342,192],"Fx/Dialog/DlgCreateExchange":[229,166,342,268],"Fx/Dialog/DlgCreateLadder":[229,166,342,268],"Fx/Dialog/DlgSelectUserExchange":[199,154,402,292],"Fx/Dialog/DlgShopSelectUser":[199,153,402,294],"Fx/Dialog/DlgMyinfo_popup01":[219,73,362,454],"Fx/Dialog/DlgUserinfoLadder":[221,213,358,173],"Fx/Shop/Popup_InfoAcc":[199,74,402,452],"Fx/Shop/_Popup_Discount":[196,73,408,454],"Fx/Shop/ShopPresent":[199,74,402,452],"Fx/Shop/ShopPresent_Lucci":[199,74,402,452],"Fx/Shop/ShopBuy_Lucci":[199,74,402,452]}; /* R16 後5組同尺寸類比置中推定,防fallback拉伸 */ /* EVIDENCE9 43組精確原點 (x,y,w,h)，第八輪差(+1,+1) */
  function refreshDlgAction(idx) {
    var a = dlgActions && dlgActions[idx];
    var b = document.querySelector('#dlg-actions .dlg-action[data-idx="' + idx + '"]') ||
      document.querySelectorAll('#dlg-actions .dlg-action')[idx];
    if (!a || !b) return;
    b.classList.toggle('selected', !!a.selected);
    var im = b.querySelector('img');
    if (im) setImgSrc(im, 'extracted/image/' + a.sprite + '_frames/frame_' +
      (a.disabled && isToggleSprite50(a.sprite) && assetExists('image/' + a.sprite + '_frames/frame_004.webp') ? '004'
        : a.disabled && assetExists('image/' + a.sprite + '_frames/frame_002.webp') ? '002'
        : a.selected && assetExists('image/' + a.sprite + '_frames/frame_003.webp') ? '003' : '000') + '.webp'); /* R50-A 停用幀 */
    var sp = b.querySelector('span');
    if (sp) sp.textContent = a.label || '';
    b.setAttribute('aria-label', a.label || '');
  }
  function showDlg(sprite, actions, text, listHtml, fields) {
    var ov = $('dlg-overlay'), im = $('dlg-img');
    if (!ov || !im) return;
    var wasDlgOpen12 = dlgOpen;
    var _w0=$('dlg-wait-num'); if(_w0) clearInterval(_w0._timer); if(typeof levelFxTimer!=='undefined'&&levelFxTimer) clearInterval(levelFxTimer); /* R16 取代時清timer */
    dlgOpen = true; dlgSprite33 = sprite; dlgText33 = text || '';
    dlgActions = actions || null;
    var closeBtn10 = $('dlg-close');
    /* R25 全域CLOSE無原版證據(SelMap原版無X鈕為先例),每框隱藏,面板自身OK/Cancel/Close為準 */
    if (closeBtn10) closeBtn10.classList.add('hidden');
    var listEl10 = $('dlg-list');
    if (listEl10) listEl10.classList.remove('selmap');
    if (!wasDlgOpen12) lastDlgFocus = document.activeElement; /* A12-065 疊開保留最初焦點 */
    var org = DLG9_ORIGINS[sprite];
    var dlgBox = $('dlg-box');
    if (dlgBox) {
      if (org) { /* 精確原點/尺寸（800x600 座標系換算 %/cqw） */
        dlgBox.style.left = (org[0] / 8) + '%'; dlgBox.style.top = (org[1] / 6) + '%';
        dlgBox.style.width = (org[2] / 8) + 'cqw'; dlgBox.style.height = (org[3] / 8) + 'cqw';
        dlgBox.style.transform = 'none';
      } else {
        dlgBox.style.left = '50%'; dlgBox.style.top = '50%';
        dlgBox.style.width = ''; dlgBox.style.height = '';
        dlgBox.style.transform = 'translate(-50%,-50%)';
      }
    }
    im.style.visibility = '';
    delete im.dataset.altTried32; /* R34 每框重置換路徑重試(舊值殘留使新框圖一次失敗即死) */
    setImgSrc(im, 'extracted/image/' + sprite + '_frames/frame_000.webp');
    var txt = $('dlg-text');
    /* R33 防空白死框:DlgWait/載入失敗文字必須可見;其他框圖載入成功後隱藏文字,
       圖失敗或逾時未載入則顯示文字,絕不留無字無鈕深色空框 */
    if (txt) {
      var showTxt33 = !!text && (/DlgWait/.test(sprite) || /DlgRoomInfo|DlgNotice|NOTICE/.test(sprite)); /* R38 錯誤訊息文字可見 */
      txt.textContent = text || '';
      txt.classList.toggle('hidden', !showTxt33);
      if (text) announce12(text);
    }
    im.onload = function () {
      if (txt && !/DlgWait|DlgRoomInfo|DlgNotice|NOTICE/.test(dlgSprite33)) txt.classList.add('hidden');
    };
    im.onerror = function () {
      im.removeAttribute('src');
      if (txt && dlgText33) { txt.textContent = dlgText33; txt.classList.remove('hidden'); }
      document.querySelectorAll('#dlg-actions .dlg-action').forEach(function (b) {
        b.classList.add('label-fallback33'); });
    };
    setTimeout(function () {
      if (!dlgOpen || dlgSprite33 !== sprite) return;
      if (!(im.complete && im.naturalWidth > 0)) {
        if (txt && dlgText33) { txt.textContent = dlgText33; txt.classList.remove('hidden'); }
        document.querySelectorAll('#dlg-actions .dlg-action').forEach(function (b) {
          var bi = b.querySelector('img');
          if (!bi || !(bi.complete && bi.naturalWidth > 0)) b.classList.add('label-fallback33');
        });
      }
    }, 900);
    var list = $('dlg-list');
    if (list) { list.innerHTML = listHtml || '';
      list.classList.toggle('hidden', !listHtml); fixImgs(list); }
    var wait = $('dlg-wait-num');
    if (wait) {
      var isWait = /DlgWait/.test(sprite);
      wait.classList.toggle('hidden', !isWait);
      if (isWait) {
        wait.style.visibility = ''; delete wait.dataset.altTried32; /* R34 */
        var wn = 0;
        setImgSrc(wait, 'extracted/image/Cx/Dialog/WaitNumber_frames/frame_000.webp');
        clearInterval(wait._timer);
        wait._timer = setInterval(function () {
          if (!dlgOpen) { clearInterval(wait._timer); return; }
          wn = (wn + 1) % 10;
          setImgSrc(wait, 'extracted/image/Cx/Dialog/WaitNumber_frames/frame_' +
            pad(wn) + '.webp');
        }, 300);
      }
    }
    var box = $('dlg-actions');
    if (box) {
      /* R25 disabled佔位鈕不進面板(原版控件位置查無,疊圖破版);功能鈕保留 */
      var panelActions = (actions || [{ sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1,
        fn: closeDlg }]).filter(function (a) { return !a.disabled || a.keepDisabled; });
      if (!panelActions.length) panelActions = [{ sprite: 'Cx/Dialog/BtClose',
        label: '關閉', has004: 1, fn: closeDlg }];
      /* R25 無座標功能鈕:面板底部原版尺寸(101x33)置中列,多列往上;座標查無者單機排版揭露 */
      if (org) {
        var noCoord = panelActions.filter(function (a) { return a.x === undefined; });
        var perRow = Math.max(1, Math.floor((org[2] - 16) / 109));
        noCoord.forEach(function (a, i) {
          var row = Math.floor(i / perRow), col = i % perRow;
          var inRow = Math.min(perRow, noCoord.length - row * perRow);
          var totalW = inRow * 101 + (inRow - 1) * 8;
          a._ax = Math.round((org[2] - totalW) / 2 + col * 109);
          /* R25 有證據座標鈕(如RoomInfo CLOSE y334)時,無座標鈕排在其上方不重疊 */
          var coordTop = Math.min.apply(null, panelActions
            .filter(function (q) { return q.y !== undefined; })
            .map(function (q) { return q.y; }).concat([org[3]]));
          a._ay = Math.min(org[3] - 41, coordTop - 41) - row * 37;
        });
      }
      box.classList.add('coord-mode');
      box.innerHTML = '';
      panelActions
        .forEach(function (a) {
          var b = document.createElement('button');
          b.className = 'img-only dlg-action' + (a.selected ? ' selected' : '') +
            (a.disabled ? ' disabled-btn' : '') + (a.x !== undefined ? ' coord' : '');
          b.setAttribute('aria-label', a.label || '');
          b.dataset.idx = String((dlgActions || []).indexOf(a));
          if (org && (a.x !== undefined || a._ax !== undefined)) {
            b.classList.add('coord');
            b.style.left = ((a.x !== undefined ? a.x : a._ax) / org[2] * 100) + '%';
            b.style.top = ((a.y !== undefined ? a.y : a._ay) / org[3] * 100) + '%';
            b.style.width = ((a.w || 101) / org[2] * 100) + '%';
            b.style.height = ((a.h || 33) / org[3] * 100) + '%';
          }
          if (a.disabled) { b.setAttribute('aria-disabled', 'true'); b.disabled = true; b.tabIndex = -1; }
          b.innerHTML = '<img alt="" data-sprite="' + a.sprite + '"' +
            (a.has004 ? ' data-has004="1"' : '') +
            ' ' + imgAttr('extracted/image/' + a.sprite + '_frames/frame_' +
            (a.disabled && isToggleSprite50(a.sprite) && assetExists('image/' + a.sprite + '_frames/frame_004.webp') ? '004' /* R50-A toggle停用004 */ : a.disabled && assetExists('image/' + a.sprite + '_frames/frame_002.webp') ? '002' /* R47 同上 */ : a.selected && assetExists('image/' + a.sprite + '_frames/frame_003.webp') ? '003' : '000') +
            '.webp') + ' onerror="this.remove()"><span>' + (a.label || '') + '</span>';
          b.classList.add('label-fallback33');
          (function (btn) {
            var bi = btn.querySelector('img');
            if (!bi) return;
            var done33 = function () {
              if (bi.complete && bi.naturalWidth > 0) btn.classList.remove('label-fallback33');
            };
            bi.addEventListener('load', done33);
            bi.addEventListener('error', function () { btn.classList.add('label-fallback33'); });
            setTimeout(done33, 50); setTimeout(done33, 1000);
          })(b);
          b.addEventListener('click', function () {
            if (a.disabled) return; /* 停用無聲 */
            play('button'); if (a.fn) a.fn();
          });
          box.appendChild(b);
        });
    }
    /* 證據座標編輯欄（NewUser/Create/Whisper/UserInfo 等） */
    var oldFields = ov.querySelectorAll('.dlg-edit,.dlg-field-label,.dlg-create-pwstate');
    oldFields.forEach(function (el) { el.remove(); });
    if (fields && org && dlgBox) {
      fields.forEach(function (f) {
        var inp = document.createElement('input');
        inp.className = 'dlg-edit'; inp.id = f.id || '';
        inp.setAttribute('aria-label', f.label || '欄位');
        if (f.type) inp.type = f.type;
        if (f.maxlength) inp.maxLength = f.maxlength;
        if (f.disabled) inp.disabled = true;
        inp.autocomplete = 'off';
        inp.style.left = (f.x / org[2] * 100) + '%';
        inp.style.top = (f.y / org[3] * 100) + '%';
        inp.style.width = ((f.w || 100) / org[2] * 100) + '%';
        inp.style.height = ((f.h || 12) / org[3] * 100) + '%';
        dlgBox.appendChild(inp);
      });
    }
    ov.classList.remove('hidden'); /* A12-066 統一播音點: 只在 click,不在 showDlg */
    syncTouch();
    var firstBtn = box && box.querySelector('.dlg-action:not(.disabled-btn)');
    if (firstBtn) firstBtn.focus(); /* 焦點陷阱起點 */
  }
  function closeDlg() {
    if (window.__selMapClearHold) window.__selMapClearHold(); /* A11-077 */
    var le = $('dlg-list'); if (le) le.onwheel = null;
    dlgOpen = false; dlgSprite33 = ''; dlgText33 = '';
    dlgActions = null;
    selMapState = null;
    var listEl11 = $('dlg-list');
    if (listEl11) listEl11.classList.remove('selmap');
    document.querySelectorAll('#dlg-overlay .dlg-edit,#dlg-overlay .dlg-field-label,#dlg-overlay .dlg-create-pwstate').forEach(function (el) { el.remove(); }); /* R46 關框清編輯欄防殘影 */
    $('dlg-overlay').classList.add('hidden');
    var wait = $('dlg-wait-num');
    if (wait) { clearInterval(wait._timer); wait.classList.add('hidden'); } /* R55 關框隱藏WaitNumber,防殘留疊到選地圖(黃色0) */
    syncTouch();
    /* A12-065 還原前查 isConnected 與可見性 */
    if (lastDlgFocus && lastDlgFocus.isConnected && lastDlgFocus.focus &&
        lastDlgFocus.offsetParent !== null) lastDlgFocus.focus();
    lastDlgFocus = null;
  }
  $('dlg-close').addEventListener('click', closeDlg);
  $('btn-newid').addEventListener('click', function () {
    /* CNewUserDlg 18 控制項證實座標（EVIDENCE11_COORDS §1.5）：
     * 13 編輯欄 ID6000,6002-6006,6008,6014,6007,6013,6015,6016（語意標籤查無，
     * 不自創標籤文字）、checkbox 6011(155,420)/6012(213,420)/6017同意(137,458)、
     * ConfirmId(269,64)ID6001、Ok(90,505)ID6018、Cancel(200,505)ID2。
     * 單機無伺服器：確認ID只檢查首欄非空並回饋；同意未勾確定停用。 */
    var checked = false, check6011 = false, check6012 = false;
    var fields = [
      [156,71,100,6000],[156,97,100,6002],[156,123,100,6003],
      [156,149,100,6004],[156,175,100,6005],[156,201,100,6006],
      [156,228,100,6008],[156,255,180,6014],[156,316,100,6007],
      [156,341,180,6013],[156,366,180,6015],[156,391,180,6016]
    ].map(function (f, fi) {
      return { x: f[0], y: f[1], w: f[2], h: 12, id: 'newuser-' + f[3],
        label: '申請欄位（第' + (fi + 1) + '欄）', maxlength: 32 }; /* A12-014 序號非ID數字 */
    });
    function refreshOk() {
      if (!dlgActions) return;
      dlgActions[4].disabled = !checked;
      var b = document.querySelector('#dlg-actions .dlg-action[data-idx="4"]');
      if (b) { b.disabled = !checked; b.classList.toggle('disabled-btn', !checked);
        var im = b.querySelector('img');
        if (im) setImgSrc(im, 'extracted/image/Cx/Dialog/BtNewUserOk_frames/frame_' +
          (checked ? '000' : '002') + '.webp'); }
      syncTouch();
    }
    showDlg('Cx/Dialog/DlgNewUser', [
      { sprite: 'Cx/Dialog/BtNewUserConfirmId', label: '確認ID', has004: 1,
        x: 269, y: 64, w: 80, h: 33, fn: function () { /* R50-A 原生80x33(CA0x40f3d3),舊100x32拉伸 */
          var idEl = $('newuser-6000');
          var txt = $('dlg-text');
          if (txt) { txt.textContent = ''; /* R24 D 非原版提示移除+空白條bug */
            txt.classList.add('hidden'); }
        } },
      { sprite: 'Cx/Dialog/BtCheckBox', label: '選項一' /* A12-005 語意查無標序號 */, has004: 1,
        x: 155, y: 420, w: 16, h: 16, fn: function () { /* R52-A25 BtCheckBox原生16x16 */
          check6011 = !check6011;
          var el = $('newuser-6014'); if (el && check6011) el.value = '';
          dlgActions[1].selected = check6011; refreshDlgAction(1); syncTouch(); } },
      { sprite: 'Cx/Dialog/BtCheckBox', label: '選項二', has004: 1,
        x: 213, y: 420, w: 16, h: 16, fn: function () { /* R52-A26 */
          check6012 = !check6012;
          var el = $('newuser-6013'); if (el && check6012) el.value = '';
          dlgActions[2].selected = check6012; refreshDlgAction(2); syncTouch(); } },
      { sprite: 'Cx/Dialog/BtCheckBox', label: '同意', has004: 1,
        x: 137, y: 458, w: 16, h: 16, fn: function () { /* R52-A27 */
          checked = !checked;
          dlgActions[3].selected = checked; refreshDlgAction(3); refreshOk(); } },
      { sprite: 'Cx/Dialog/BtNewUserOk', label: '確定', has004: 1, disabled: true,
        x: 90, y: 505, w: 101, h: 33, fn: function () { /* R52-A28 BtNewUserOk原生101x33 */
          if (!checked) return;
          showDlg('Cx/Dialog/DlgNewUserSuccess', [
            { sprite: 'Cx/Dialog/BtNewUserSuccessClose', label: '關閉',
              has004: 1, x: 259, y: 439, w: 87, h: 26, fn: closeDlg } /* R52-A30 原生87x26 */
          ], '');
        } },
      { sprite: 'Cx/Dialog/BtNewUserCancel', label: '取消', /* R47 無frame004 */
        x: 200, y: 505, w: 101, h: 33, fn: closeDlg } /* R52-A29 BtNewUserCancel原生101x33 */
    ], '', null, fields);
  });
  $('btn-exit').addEventListener('click', function () {
    /* A10-001 只留一顆取消；單機無法關閉視窗，誠實呈現等待/取消 */
    showDlg('Cx/Dialog/DlgWait', [
      { sprite: 'Cx/Dialog/BtWaitCancel', label: '取消', has004: 1,
        x: 66, y: 191, w: 101, h: 33, fn: closeDlg }
    ], '');
  });
  function syncEnterBtn() {
    var el = $('btn-enter'); if (!el) return;
    el.classList.toggle('disabled-btn', !loadDone);
    el.disabled = !loadDone && !loadError; /* A12-013 載入態統一真 disabled */
    el.setAttribute('aria-disabled', loadDone ? 'false' : 'true');
    var img = el.querySelector('img[data-sprite]');
    if (img) setImgSrc(img, 'extracted/image/' + img.dataset.sprite +
      '_frames/frame_' + (loadDone ? '000' : '002') + '.webp');
  }
  /* A12-018/EVIDENCE12 §5: 四分類是篩選器(type範圍 normal1/free0/
   * premium2-42/special72-100),SelChannelImg 13列是頻道清單列;
   * 切分類清除列選取(-1)不顯示選取框。單機模擬清單: 每分類1列
   * (標明模擬),點列選取顯示框,再點同一列進入(原版派發語意)。 */
  var CHAN_TYPE_RANGE = { normal: [1, 1], free: [0, 0],
    premium: [2, 42], special: [72, 100] };
  function selectChanRow(row) {
    if (chanSelRow === row) { $('btn-enter').click(); return; }
    chanSelRow = row; play('button'); renderChanRows(); syncTouch();
  }
  function renderChanRows() {
    var box = $('chan-rows'); if (!box) return;
    box.innerHTML = '';
    var labels = { normal: '新手', free: '無差別', premium: '優惠', special: '特殊' };
    var row = document.createElement('button');
    row.className = 'chan-row' + (chanSelRow === 0 ? ' selected' : '');
    row.style.left = (580 / 8) + '%'; row.style.top = (80 / 6) + '%';
    row.style.width = (173 / 8) + 'cqw'; row.style.height = (23 / 8) + 'cqw'; /* R52-A03 */
    row.setAttribute('aria-label', '單機模擬頻道列 ' + labels[channel] +
      '（type ' + CHAN_TYPE_RANGE[channel].join('-') + '，非原版伺服器清單）');
    row.innerHTML = '<span>' + labels[channel] + '頻道</span>'; /* R23 H 揭露前綴移除 */
    row.addEventListener('click', function () { selectChanRow(0); });
    box.appendChild(row);
    var selEl = $('chan-sel');
    if (selEl) {
      selEl.style.display = chanSelRow >= 0 ? '' : 'none';
      selEl.style.top = ((80 + 23 * Math.max(0, chanSelRow)) / 6) + '%';
    }
  }
  function selectChannel(name) {
    if (channel !== name) chanSelRow = -1; /* 篩選清除選取(證實) */
    channel = name;
    document.querySelectorAll('.chan').forEach(function (x) {
      x.classList.toggle('selected', x.dataset.chan === name);
      var img = x.querySelector('img[data-sprite]');
      if (img) setImgSrc(img, 'extracted/image/' + img.dataset.sprite +
        '_frames/frame_' + (x.dataset.chan === name && assetSet ? '003' : '000') + '.webp');
    });
    renderChanRows();
    syncTouch();
    var sel = $('chan-sel');
    if (sel && screen === 'screen-channel' && !sel.dataset.blink &&
        !(window.matchMedia &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      sel.dataset.blink = '1';
      var bf = 0;
      chanBlinkTimer = setInterval(function () {
        if (screen !== 'screen-channel') return;
        bf = bf === 1 ? 3 : 1;
        setImgSrc(sel, 'extracted/image/Cx/StageChannel/SelChannelImg_frames/frame_' + pad(bf) + '.webp');
      }, 450);
    }
  }
  document.querySelectorAll('.chan').forEach(function (b) {
    b.addEventListener('click', function () { selectChannel(b.dataset.chan); play('button'); });
  });
  selectChannel('free');
  function applyChannelDefaults() {
    /* A12-019 同頻道重進保留玩家調整;切換頻道才套單機預設差別
     * (敵數/難度/時限/掉率為單機自設,非原版證據,報告標明) */
    if (lastChannelApplied === channel && seatOpen) return;
    enemyCountSetting = 3; difficulty = 'normal'; timeLimit = 180; dropRate = 0.38;
    if (channel === 'normal') { difficulty = 'easy'; }
    /* R66 使用者指定:進入遊戲預設1玩家VS3電腦,各頻道皆3台
     * (取代舊頻道敵數2/5/4單機預設);座位仍可手動增減。 */
    /* H11：切換頻道時重建座位預設，同頻道重進保留玩家座位設定 */
    if (!seatOpen || lastChannelApplied !== channel) {
      seatOpen = [true,true,true,true,true,true,true,true].map(function (v, i) {
        return i === 0 || i <= enemyCountSetting + (mode === '2p' ? 1 : 0);
      });
    }
    lastChannelApplied = channel;
  }
  $('btn-enter').addEventListener('click', function () {
    if (!loadDone || !Object.keys(maps).length) {
      if (loadError) { loadError = false; syncTouch(); loadFromServer(); }
      else play('button');
      return;
    }
    play('button');
    applyChannelDefaults();
    show('screen-room');
  });
  $('btn-channel-back').addEventListener('click', function () {
    play('button'); show('screen-login'); /* A12-020 返回登入保留頻道/座位設定 */
  });
  $('btn-room-back').addEventListener('click', function () {
    play('button'); show('screen-channel');
  });
  document.querySelectorAll('.room-go').forEach(function (b) {
    b.addEventListener('click', function () {
      roomMode = b.dataset.room;
      play('button');
      if (roomMode === 'create' && !b.dataset.confirmed) {
        var createChecks = [true, false, false]; /* R25 原版初始分組勾選0x46d3b4 */
        showDlg('Fx/Dialog/DlgCreate', [
          { sprite: 'Fx/Dialog/BtCheckBox', label: '分組模式', has004: 1,
            selected: true, x: 152, y: 89, w: 16, h: 16, fn: function () {
              /* R25 分組/無限制互斥單選 OnCommand 0x46d090 */
              createChecks[0] = !createChecks[0];
              createChecks[1] = !createChecks[0];
              dlgActions[0].selected = createChecks[0];
              dlgActions[1].selected = createChecks[1];
              refreshDlgAction(0); refreshDlgAction(1); syncTouch(); } },
          { sprite: 'Fx/Dialog/BtCheckBox', label: '無限制', has004: 1,
            x: 238, y: 89, w: 16, h: 16, fn: function () {
              createChecks[1] = !createChecks[1];
              createChecks[0] = !createChecks[1];
              dlgActions[0].selected = createChecks[0];
              dlgActions[1].selected = createChecks[1];
              refreshDlgAction(0); refreshDlgAction(1); syncTouch(); } },
          { sprite: 'Fx/Dialog/BtCheckBox', label: '私人房間', has004: 1,
            x: 197, y: 172, w: 16, h: 16, fn: function () {
              createChecks[2] = !createChecks[2];
              dlgActions[2].selected = createChecks[2];
              refreshDlgAction(2);
              /* R25 私人房間勾選啟用房間密碼欄+狀態幀(DlgCreateImg f0/f1原位) */
              var pw = $('create-5004');
              if (pw) { pw.disabled = !createChecks[2];
                if (!createChecks[2]) pw.value = ''; }
              document.querySelectorAll('.dlg-create-pwstate').forEach(
                function (el) { el.classList.toggle('hidden', !createChecks[2]); });
              syncTouch(); } },
          { sprite: 'Cx/Dialog/BtCreateOk', label: '建立', has004: 1,
            disabled: false, keepDisabled: true, x: 66, y: 197, w: 101, h: 33, fn: function () {
              closeDlg(); b.dataset.confirmed = '1'; b.click();
              delete b.dataset.confirmed; } },
          { sprite: 'Cx/Dialog/BtCreateCancel', label: '取消', has004: 1,
            x: 176, y: 197, w: 101, h: 33, fn: closeDlg }
        ], '', '', /* R25 DlgCreateImg四幀疊清單移除 */
          [{ x: 153, y: 119, w: 142, h: 14, id: 'create-5002', label: '房間名稱', maxlength: 22 },
           { x: 153, y: 147, w: 142, h: 14, id: 'create-5004', label: '房間密碼',
             type: 'password', disabled: true, maxlength: 8 }]);
        /* R25 密碼啟用狀態幀原位疊放 Draw 0x46d020: f0@(42,140) f1@(148,142),預設隱藏 */
        var dlgBox25 = $('dlg-box');
        if (dlgBox25) [[0,42,140,105,27],[1,148,142,153,23]].forEach(function (cfg) {
          var im = document.createElement('img');
          im.className = 'dlg-create-pwstate hidden'; im.alt = '';
          im.style.cssText = 'position:absolute;z-index:2;pointer-events:none;left:' +
            (cfg[1] / 342 * 100) + '%;top:' + (cfg[2] / 268 * 100) + '%;width:' +
            (cfg[3] / 342 * 100) + '%;height:' + (cfg[4] / 268 * 100) + '%';
          im.src = extractedUrl('image/Fx/Dialog/DlgCreateImg_frames/frame_' +
            pad(cfg[0]) + '.webp');
          dlgBox25.appendChild(im);
        });
        /* R25 OK驗證 0x46cf40: 房名1-22且密碼0-8才啟用,初始停用 */
        var validateCreate = function () {
          var nm = $('create-5002'), pw2 = $('create-5004');
          var ok = nm && nm.value.length <= 22 && /* R46 使用者指定:房間名稱可空白直接開 */
            (!pw2 || pw2.value.length <= 8);
          if (dlgActions && dlgActions[3]) {
            dlgActions[3].disabled = !ok;
            var btn = document.querySelector(
              '#dlg-actions .dlg-action[data-idx="3"]');
            if (btn) { btn.disabled = !ok;
              btn.classList.toggle('disabled-btn', !ok);
              var im2 = btn.querySelector('img');
              if (im2) setImgSrc(im2,
                'extracted/image/Cx/Dialog/BtCreateOk_frames/frame_' +
                (ok ? '000' : '002') + '.webp'); }
          }
          syncTouch();
        };
        ['create-5002', 'create-5004'].forEach(function (id) {
          var el = $(id);
          if (el) el.addEventListener('input', validateCreate);
        });
        validateCreate();
        return;
      }
      /* R43 每次進準備頁預設全域隨機(使用者指定單機功能):
       * 準備頁顯示隨機選擇,開始時自205圖池重抽;想固定圖在選地圖選實圖。 */
      mapRandomSel = { id: -1, theme: null };
      setBgm('music/Fx/MP3/Prepare.mp3');
      show('screen-prepare');
      fillPrep(true);
    });
  });
  $('btn-prep-back').addEventListener('click', function () {
    play('button'); show('screen-room'); /* BGM 繼承，不播錯頻道曲（M15） */
  });

  /* 商店（金幣/價格為非原版單機功能，道具圖為原版素材） */
  var SHOP_ITEMS = [
    { key: 'needle', price: 50, img: 'Item/Niddle' }, /* R21 A 商店針圖示 */
    { key: 'shield', price: 80, img: 'Item/Shield' },
    { key: 'dart', price: 60, img: 'Item/Dart' },
    { key: 'trapItem', price: 60, img: 'Item/Trap' } /* R46 商品圖改道具圖 */,
    { key: 'banana', price: 40, img: 'Item/Banana00' },
    { key: 'glove', price: 100, img: 'Item/Punch' },
    { key: 'spring', price: 70, img: 'Item/Spring' },
    { key: 'drill', price: 90, img: 'Item/Drill' },
    { key: 'oxygen', price: 45, img: 'Item/Oxygen' },
    { key: 'potion', price: 55, img: 'Item/Potion' },
    { key: 'bond', price: 65, img: 'Item/Bond' },
    { key: 'nitro', price: 75, img: 'Item/Nitro' },
    { key: 'remote', price: 85, img: 'Item/RadioBomb' }];
  /* A12-025/EVIDENCE12 §4.2 表情 type 索引表證實: 0微笑1生氣2愛心
   * 3難過4招呼5害羞6跳舞7特殊;子分類按鈕序 00,01,03,05,04,06,02,07 */
  var SHOP_EMOTIONS = ['EmotSmile', 'EmotAngry', 'EmotLove', 'EmotSad',
    'EmotGreet', 'EmotShy', 'EmotDance', 'EmotSpecial'];
  var EMOT_SUB_TYPES = [0, 1, 3, 5, 4, 6, 2, 7];
  var SHOP_ACCESSORIES = ['Item/BanReflex', /* R46 糖果同名同圖去重,保留Candy00 */
    'Item/PremiumTicketDay', 'Item/PremiumTicketMonth', 'Item/RoomTicket',
    'Item/SelfExpl01', 'Item/SelfExpl', 'Item/Strength', 'Item/SuperChief',
    'Item/Trap', 'Item/Water', /* A12 素材接線: 商店展示圖示(效果未證實僅收藏) */
    'Item/LevelIcon007', 'Item/CoinGold',
    'Item/CoinPocketGold', 'Item/Candy00', 'Item/Turtle0', 'Item/Owl',
    'Item/Airship', 'Item/Kart0', 'Item/ItemBag', 'Item/Niddle',
    'Item/Pushpin', 'Item/Skate', 'Item/Bond', /* R46 造型圖改道具圖非地面圖 */ 'Item/CoinSilver',
    'Item/IceCon00', 'Item/Chicken'];
  var SHOP_CHACC = ['Item/Mask', 'Item/Swimming', 'Item/Scanner', 'Item/RedDevil',
    'Item/Skeleton0', 'Item/Skeleton1', 'Item/Watertight', 'Item/Hollow',
    'Item/Shield', 'Item/Shoe', 'Item/Spanner', 'Item/Motor', 'Item/Can',
    'Item/ItemEnergy', 'Item/Octopus0', 'Item/RailCar'];
  /* R39 商品中文名稱:原版名稱為伺服器目錄字串(0xca +0x18,AB證據),
   * 客戶端包/FxLang 無名稱表,查不到原版目錄名;以下沿用既有 ITEM_DEFS
   * 中文描述名與表情型別表(0微笑1生氣2愛心3難過4招呼5害羞6跳舞7特殊),
   * 其餘為單機描述名,報告明列,不宣稱原版名稱。 */
  var SHOP_NAME39 = {
    needle: '針', shield: '護盾', dart: '飛鏢', trapItem: '陷阱',
    banana: '香蕉皮', glove: '手套', spring: '彈簧', drill: '鑽頭',
    oxygen: '氧氣瓶', potion: '藥水', bond: '膠水', nitro: '氮氣',
    remote: '遙控水球',
    emot_EmotSmile: '微笑表情', emot_EmotAngry: '生氣表情',
    emot_EmotLove: '愛心表情', emot_EmotSad: '難過表情',
    emot_EmotGreet: '招呼表情', emot_EmotShy: '害羞表情',
    emot_EmotDance: '跳舞表情', emot_EmotSpecial: '特殊表情',
    chacc_0: '偽裝面具', chacc_1: '護目鏡', chacc_2: '掃描器',
    chacc_3: '紅魔鬼', chacc_4: '骷髏0', chacc_5: '骷髏1',
    chacc_6: '防水', chacc_7: '空心', chacc_8: '護盾',
    chacc_9: '踢球鞋', chacc_10: '扳手', chacc_11: '馬達',
    chacc_12: '罐子', chacc_13: '燃料', chacc_14: '章魚坐騎0',
    chacc_15: '軌道車',
    /* R49 D-1 acc名稱錯位修正:acc_1..25各回本件名,刪孤兒acc_26(證據D) */
    acc_0: '反射卡', acc_1: '高級入場券(日)', acc_2: '高級入場券(月)',
    acc_3: '房間入場券', acc_4: '自爆01', acc_5: '自爆', acc_6: '力量',
    acc_7: '超級隊長', acc_8: '陷阱', acc_9: '水滴', acc_10: '等級圖示007',
    acc_11: 'Lucci金幣', acc_12: 'Lucci錢袋金', acc_13: '糖果',
    acc_14: '烏龜坐騎', acc_15: '貓頭鷹坐騎', acc_16: '飛船',
    acc_17: '卡丁車', acc_18: '道具袋', acc_19: '針', acc_20: '圖釘',
    acc_21: '滑板', acc_22: '膠水', acc_23: 'Lucci銀幣',
    acc_24: '冰淇淋', acc_25: '雞' };
  /* R52 D 商店子分類圖面文字(round26 SHOP_EVIDENCE_A §4.1-4.4 名稱表0x5747a8):
   * 表情頁籤是角色名非表情型別;acc/chacc為格子/治裝分類名。觸控標籤與
   * 子分類鈕 aria 共用此表,不再顯示 Cash/微笑/背景1/配件1 等自創名。 */
  var SHOP_SUB_LABEL52 = { BtCash: '點數商品', BtLucci: 'LUCCI商品',
    BtBest: '推薦商品', BtEmotion_00: '藍寶', BtEmotion_01: '痞子妹',
    BtEmotion_02: '睏寶', BtEmotion_03: '囡囡', BtEmotion_04: '小蜜桃',
    BtEmotion_05: '工頭', BtEmotion_06: '栗子', BtEmotion_07: '丫肥',
    BtAccessory_00: '格子背景', BtAccessory_01: '格子裝飾',
    BtAccessory_02: '格子前景', BtAccessory_03: '慶祝背景',
    BtAccessory_04: '勳章', BtChAcc_01: '頭部治裝',
    BtChAcc_02: '全身治裝', BtChAcc_04: 'LUCCI商品' };
  function shopName39(it) {
    return (it && (SHOP_NAME39[it.key] || it.name)) || '';
  }
  /* A11-052/A12-035/036 __bnbShop 與 shopLoad/shopSave 死碼已移除 */
  /* 右欄道具欄槽位座標（背景圖槽位，%）：中央角色周圍 8 格(R49 D註解修正,行為不變) */
  var EQUIP_SLOTS = [[63.75, 57.833], [71.5, 57.833], [79.25, 57.833], [87, 57.833],
    [63.75, 67.167], [71.5, 67.167], [79.25, 67.167], [87, 67.167]]; /* R26 (510/572/634/696,347/403) */
  /* H03/H06 購物車待結帳 + 幣別分帳：cart=待結帳、inv=已入庫；
   * 分帳 {key:{cash:[數量,金額],coins:[數量,金額]}}，退款依原幣別原金額，防洗幣 */
  function equippedGood(cat) {
    /* R39 試穿預覽僅商店內顯示(shopPreview),未購買不得進準備/遊戲生效;
     * 商店槽位顯示另用 preview||equipped(renderShop),不受此影響 */
    var k = (shopState.equipped || {})[cat];
    if (!k) return null;
    return shopGoods().filter(function(g){return g.key===k;})[0] || null;
  }
  /* R29 購買持久化(單機): 重整不遺失持有/餘額/裝備;原版為伺服器帳號資料揭露 */
  /* R41-A LUCCI/點數888殘影(PLAY40#5):底圖LUCCI數字框本身印有888底紋,
   * 準備/遊戲頁原無數字元素覆蓋而整排透出;新增實底欄覆滿框內(x259-471,
   * y574-587舞台座標量測)並顯示實際Lucci餘額(綠數字幀同商店frame19+d)。
   * 同時修1px捲動(PLAY40#13):#live-region sr-only 1px落在舞台下方使
   * document高769>視窗768,改fixed貼頂不佔文件流。只注入style,不改css檔。 */
  function updateLucci41() {
    if (!document.getElementById('r41a-style')) {
      var st41 = document.createElement('style'); st41.id = 'r41a-style';
      st41.textContent = '#live-region{position:fixed;left:0;top:0}' +
        '.lucci41{position:absolute;left:37.6%;top:95.55%;width:23.4%;' /* R41-A 框內緣x385/1024量測,不壓LUCCI字 */ +
        'height:2.35%;background:#005595;display:flex;align-items:center;' +
        'padding-left:.6cqw;z-index:3;pointer-events:none}' +
        '.lucci41 img{height:1.75cqw;width:1.25cqw}';
      document.head.appendChild(st41);
    }
    ['screen-prepare', 'main'].forEach(function (sid) {
      var host = $(sid); if (!host) return;
      var el = host.querySelector('.lucci41');
      if (!el) { el = document.createElement('div');
        el.className = 'lucci41'; host.appendChild(el); }
      var v41 = Math.max(0, Math.floor(shopState.coins || 0));
      el.setAttribute('aria-label', 'LUCCI ' + v41);
      el.innerHTML = frameRowHtml('Fx/Shop/ShopImg',
        digitFrames(String(v41), 19, null));
      if (String(v41).length > 12) /* R41-A 超大額縮寬不溢框 */
        el.querySelectorAll('img').forEach(function (im41) {
          im41.style.width = (22 / String(v41).length) + 'cqw'; });
      fixImgs(el);
    });
  }
  function shopSave29() {
    try { localStorage.setItem('bnbShop29', JSON.stringify({
      cash: shopState.cash, coins: shopState.coins, inv: shopState.inv,
      equipped: shopState.equipped || {}, cart: shopState.cart || {},
      cartCur: shopState.cartCur || {}, checked: shopChecked })); } catch (e) {} /* R39 購物籃一併保存,重載不遺失待結帳 */
  }
  function shopLoad29() {
    try {
      var d = JSON.parse(localStorage.getItem('bnbShop29') || 'null');
      if (d && typeof d.cash === 'number') {
        shopState.cash = Math.max(0, Math.floor(d.cash) || 0); /* R41-A 存檔餘額消毒:負數/NaN/小數不進顯示與扣款 */
        shopState.coins = Math.max(0, Math.floor(d.coins) || 0);
        var clean46 = function (o) { var r = {}; if (o && typeof o === 'object')
          Object.keys(o).forEach(function (k) { var v = Math.floor(o[k]);
            if (isFinite(v) && v > 0) r[k] = Math.min(v, 999); }); return r; };
        shopState.inv = clean46(d.inv); shopState.equipped = d.equipped || {};
        shopState.cart = clean46(d.cart); shopState.cartCur = {};
        if (d.cartCur) Object.keys(d.cartCur).forEach(function (k) {
          if (d.cartCur[k] === 'cash' || d.cartCur[k] === 'coins') shopState.cartCur[k] = d.cartCur[k]; }); /* R46 存檔逐欄消毒 */
        if (d.checked) shopChecked = d.checked; /* R39 */
      }
    } catch (e) {}
  }
  shopLoad29();
  var shopGoodsCache40 = null; /* R40 商品表靜態,記憶化 */
  function shopGoods() {
    /* R28 商品幣別為商品欄位(0x4623e0 +0xd8:0=Cash,1=Lucci);單機商品表
     * 以分類頁籤模型賦值:道具Cash頁/其餘Best頁=Cash,LUCCI頁=Lucci(揭露) */
    /* R40:舊版每次呼叫重建全部商品物件陣列;equippedGood 在
     * draw 中每人每幀呼叫(2分類x60fps),改為只建一次。
     * 呼叫端皆唯讀(filter/forEach),不修改回傳物件。 */
    if (shopGoodsCache40) return shopGoodsCache40;
    return (shopGoodsCache40 = SHOP_ITEMS.map(function (it) { return { key: it.key, img: it.img, price: it.price, cat: 'item', cur: 'cash' }; }).concat(
      SHOP_EMOTIONS.map(function (n) { return { img: 'Shop/' + n, emot: true, key: 'emot_' + n, price: 30, name: n, cat: 'emot', cur: 'cash' }; }),
      SHOP_CHACC.map(function (n, i) { return { img: n, key: 'chacc_' + i, price: 60, name: n, cat: 'chacc', cur: 'cash' }; }),
      SHOP_ACCESSORIES.map(function (n, i) { return { img: n, key: 'acc_' + i, price: 50, name: n, cat: 'acc', cur: 'cash' }; })));
  }
  function shopGoodByKey(key) {
    return shopGoods().filter(function (g) { return g.key === key; })[0] || null;
  }
  function shopUnique(it) { return it.cat === 'emot' || it.cat === 'acc' || it.cat === 'chacc' || it.key === 'glove'; }
  function shopInvTotal() {
    return Object.keys(shopState.inv || {}).reduce(function (a, k) { return a + (shopState.inv[k] || 0); }, 0);
  }
  function shopCartKinds() {
    return Object.keys(shopState.cart || {}).filter(function (k) { return shopState.cart[k] > 0; }).length;
  }
  /* R28 入籃不扣款(0x45f140);種類上限10、單件數量上限10(推定0x4249f0) */
  function shopAddCart(it, qty) {
    qty = qty || 1;
    shopState.cart = shopState.cart || {};
    if (shopUnique(it) && (ownedCount(it.key) >= 1 || qty > 1)) return false;
    if (!cartCount(it.key) && shopCartKinds() >= 10) return false;
    if (cartCount(it.key) + qty > 10) return false;
    var wasInCart39 = cartCount(it.key) > 0;
    shopState.cart[it.key] = cartCount(it.key) + qty;
    shopState.cartCur = shopState.cartCur || {};
    /* R39 已在籃中增量(+號)保留原入籃幣別,不被 shopGoods 預設 cash 覆寫翻幣 */
    if (it.cur && !wasInCart39) shopState.cartCur[it.key] = it.cur; /* R29 Lucci頁入籃結帳幣別 */
    if (shopChecked[it.key] === undefined) shopChecked[it.key] = true;
    return true;
  }
  /* R28 直接購買:成功才扣款入庫(0x465530/0x45ebd0),失敗不扣款天然回滾 */
  function shopDirectBuy(it, cur) {
    cur = cur || it.cur || 'cash';
    if (shopUnique(it) && ownedCount(it.key) >= 1) return false;
    if (shopInvTotal() >= 400) return false; /* InventoryFull上限400(0x45d760) */
    if (shopState[cur] < it.price) return false;
    shopState[cur] -= it.price;
    shopState.inv[it.key] = (shopState.inv[it.key] || 0) + 1;
    if (it.cat === 'chacc' || it.cat === 'acc' || it.cat === 'emot') {
      shopState.equipped = shopState.equipped || {};
      shopState.equipped[it.cat] = it.key;
      shopPreview[it.cat] = it.key;
    }
    return true;
  }
  function ledgerAdd(map, key, cur, price) {
    map[key] = map[key] || { cash: [0, 0], coins: [0, 0] };
    if (typeof map[key] === 'string') map[key] = { cash: [0, 0], coins: [0, 0] };
    map[key][cur][0]++; map[key][cur][1] += price;
  }
  function ledgerRefund(map, key, count, fallbackPrice) {
    var left = count, entry = map[key];
    if (!entry || typeof entry === 'string') {
      shopState.coins += fallbackPrice * count; return;
    }
    ['cash', 'coins'].forEach(function (cur) {
      if (left <= 0) return;
      var take = Math.min(left, entry[cur][0]);
      if (take > 0) {
        var amt = Math.round(entry[cur][1] * take / entry[cur][0]);
        shopState[cur] += amt;
        entry[cur][0] -= take; entry[cur][1] -= amt; left -= take;
      }
    });
    if (left > 0) shopState.coins += fallbackPrice * left;
  }
  function cartCount(key) {
    shopState.cart = shopState.cart || {};
    return shopState.cart[key] || 0;
  }
  function ownedCount(key) { return (shopState.inv[key] || 0) + cartCount(key); }
  /* A12-036 shopPrice 死碼移除(折扣價於 list 建構處計算) */
  function renderShop() {
    shopSave29(); /* R29 */
    /* R50-A Mine四鈕(style0x01 Fx0x41ed30迴圈)父層選取態同步:選中frame003其餘000(比照分類setShopCat) */
    [['btn-shop-mine-item','item'],['btn-shop-mine-chacc','chacc'],
     ['btn-shop-mine-acc','acc'],['btn-shop-mine-emot','emot']].forEach(function (cfg) {
      var el = $(cfg[0]); if (!el) return;
      var on = shopMineCat === cfg[1];
      el.classList.toggle('selected', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
      var img = el.querySelector('img[data-sprite]');
      if (img) setImgSrc(img, 'extracted/image/' + img.dataset.sprite +
        '_frames/frame_' + (on ? '003' : '000') + '.webp');
    });
    var s = shopState;
    if (s.cash === undefined) s.cash = wins * 100 + kills * 20;
    /* R30 餘額數字幀逐位(證據SHOP_UI §4):Cash黃frame009+d步距16@(590,506),
     * Lucci綠frame019+d步距10@(595,543),Fx 0x465e58;金額單機 */
    var dig30 = function (v, base, cls) {
      return String(Math.max(0, Math.floor(v || 0))).split('').map(function (ch) {
        return '<img alt="' + ch + '" class="' + cls + '" ' +
          imgAttr('extracted/image/Fx/Shop/ShopImg_frames/frame_' +
          pad(base + parseInt(ch, 10)) + '.webp') + '>';
      }).join('');
    };
    var sc30 = $('shop-coins'), sp30 = $('shop-points');
    sc30.innerHTML = dig30(s.coins, 19, 'bal-lucci');
    sp30.innerHTML = dig30(s.cash, 9, 'bal-cash');
    sc30.style.width = '23.2cqw'; sp30.style.width = '13cqw'; /* R41-A 餘額遮罩加寬覆滿背景888殘影尾端(PLAY40#5) */
    sc30.setAttribute('aria-label', String(s.coins));
    sp30.setAttribute('aria-label', String(s.cash));
    /* R41-A 大額餘額(>=7位)數字縮寬不溢出遮罩/儲值鈕露888 */
    [[sc30, s.coins, 23.2], [sp30, s.cash, 13]].forEach(function (cfg41) {
      var len41 = String(Math.max(0, Math.floor(cfg41[1] || 0))).length;
      if (len41 > 6) cfg41[0].querySelectorAll('img').forEach(function (im41) {
        im41.style.width = (cfg41[2] / len41) + 'cqw'; });
    });
    fixImgs(sc30); fixImgs(sp30);
    /* 三旗標呈現（EVIDENCE7）：discount/bag/cash 獨立停用 */
    [['btn-shop-cat-discount', shopFlags.discount],
     ['btn-shop-cat-bag', shopFlags.bag],
     ['btn-shop-charge', shopFlags.cash]].forEach(function (cfg) {
      var el = $(cfg[0]); if (!el) return;
      el.classList.toggle('disabled-btn', !cfg[1]);
      el.disabled = !cfg[1]; /* A12-068 */
      el.setAttribute('aria-disabled', cfg[1] ? 'false' : 'true');
      var img = el.querySelector('img[data-sprite]'); /* R50-A 停用frame002,啟用回選取/正常幀 */
      if (img) setImgSrc(img, 'extracted/image/' + img.dataset.sprite +
        '_frames/frame_' + (!cfg[1] ? '002'
          : el.classList.contains('selected') ? '003' : '000') + '.webp');
    });
    /* H08 購物袋舞台狀態：bag 顯示 BtBack、隱藏 BuyAll/翻頁/Mine/選角箭頭 */
    var inBag = shopCat === 'bag';
    /* R28 BuyAll/造型初始同座標(708,276)/(709,275)切換顯示:有預覽顯示BuyAll */
    [['btn-shop-back2', !inBag && shopCat !== 'item' && shopCat !== 'discount' &&
       !Object.keys(shopPreview).some(function (c) { return shopPreview[c]; })],
     ['btn-shop-buyall', !inBag && shopFlags.bag && shopCat !== 'item' && shopCat !== 'discount' &&
       Object.keys(shopPreview).some(function (c) { return shopPreview[c]; })],
     ['btn-shop-left', !inBag], ['btn-shop-right', !inBag],
     ['btn-shop-char-left', !inBag], ['btn-shop-char-right', !inBag],
     ['btn-shop-mine-item', !inBag], ['btn-shop-mine-chacc', !inBag],
     ['btn-shop-mine-acc', !inBag], ['btn-shop-mine-emot', !inBag]
    ].forEach(function (cfg) {
      var el = $(cfg[0]); if (el) el.style.display = cfg[1] ? 'block' : 'none'; /* M01 */
    });
    ['item','acc','emot','chacc','discount','bag'].forEach(function (cat) {
      var el = $('btn-shop-cat-' + cat); if (!el) return;
      el.classList.toggle('selected', shopCat === cat);
      var im = el.querySelector('img[data-sprite]');
      if (im) setImgSrc(im, 'extracted/image/' + im.dataset.sprite +
        '_frames/frame_' + (shopCat === cat ? '003' : '000') + '.webp');
    });
    var charImg = $('shop-char');
    if (charImg) setImgSrc(charImg, 'extracted/image/Fx/' + (shopCat === 'emot' && shopEmotChar46 ? shopEmotChar46 : selectedChar) +
      '-WalkDownLayerCombined_frames/frame_000.webp');
    /* R30 人物/裝備槽(證據SHOP_UI §1):原版人物本體CharDeco模板合成
     * 不疊商品圖示(模板素材查不到);已裝備/試穿件畫進24裝備槽30x30
     * (表0x574860)+四角面板ShopImg frame000-003(表0x5749e0)。
     * 槽與分類對應查不到,單機安排揭露:chacc十字內圈首槽、emot十字
     * 內圈左槽、acc十字外圈上槽;圖示26x42於槽+(4,-1)(0x45d4e8)。 */
    ['acc','chacc','emot'].forEach(function(cat30){
      var ov = document.getElementById('shop-preview-' + cat30);
      if (ov) { ov.style.display = 'none'; ov.dataset.key = ''; }
    });
    var slotBox30 = document.getElementById('shop-slots30');
    if (!slotBox30) {
      slotBox30 = document.createElement('div'); slotBox30.id = 'shop-slots30';
      var scr30 = $('screen-shop'); if (scr30) scr30.appendChild(slotBox30);
    }
    var PANEL30 = [[494,33],[664,33],[494,181],[664,181]];
    var SLOT30 = { chacc:[619,68], emot:[544,135], acc:[619,34] };
    var html30 = PANEL30.map(function (xy, i) {
      return '<img alt="" class="shop-panel30" ' +
        imgAttr('extracted/image/Fx/Shop/ShopImg_frames/frame_' + pad(i) + '.webp') +
        ' style="left:' + (xy[0]/8) + '%;top:' + (xy[1]/6) + '%" onerror="this.remove()">';
    }).join('');
    ['chacc','emot','acc'].forEach(function (cat30) {
      var key30 = shopPreview[cat30] || (shopState.equipped || {})[cat30];
      var g30 = key30 ? shopGoods().filter(function (g) { return g.key === key30; })[0] : null;
      if (!g30) return;
      var xy = SLOT30[cat30];
      html30 += '<img alt="" class="shop-slot-icon30" data-cat="' + cat30 +
        '" data-key="' + g30.key + '" ' +
        imgAttr('extracted/image/Fx/' + g30.img + '_frames/frame_000.webp') +
        ' style="left:' + ((xy[0]+4)/8) + '%;top:' + ((xy[1]-1)/6) + '%" onerror="this.remove()">';
    });
    if (slotBox30.dataset.html !== html30) {
      slotBox30.dataset.html = html30; slotBox30.innerHTML = html30; fixImgs(slotBox30);
    }
    var owned = shopGoods().filter(function (it) { return (s.inv[it.key] || 0) > 0 && it.cat === shopMineCat; }); /* R28 Mine=持有欄類別頁籤(0x41e230),非左側篩選 */
    var equip = $('shop-equip');
    if (equip) {
      equip.style.display = inBag ? 'none' : ''; /* A10-052 bag 不疊 equip */
      equipPageMax = Math.max(0, Math.ceil(owned.length / EQUIP_SLOTS.length) - 1);
      equipPage = Math.min(equipPage, equipPageMax);
      var equipStart = equipPage * EQUIP_SLOTS.length;
      /* ShopImg 面板0-3(依分類)/槽4/選取槽5/空X6/標記8 */
      var panelF = { item: 0, chacc: 1, acc: 2, emot: 3 }[shopMineCat] || 0;
      /* R30 持有格(證據SHOP_UI §2):空格不畫(背景已有灰格);有物圖示
       * 原尺寸41x68於格+(10,2)(錨點格+(10,68) 0x41e5a8);數量純數字
       * 格+(40,38)無x(0x41e5c2);選取框frame005 62x57僅選取格
       * (0x41e4e5,選取=已裝備/預覽件);已裝備標記僅已裝備件於格+(0,-5)
       * (sprite名查不到,frame008替代揭露)。 */
      equip.innerHTML = EQUIP_SLOTS.map(function (slot, i) {
          var it = owned[equipStart + i];
          if (!it) return '<span class="equip-cell" data-key="" style="left:' +
            slot[0] + '%;top:' + slot[1] + '%"></span>';
          var eq30 = (shopState.equipped || {})[it.cat] === it.key ||
            shopPreview[it.cat] === it.key;
          return '<span class="equip-cell" data-key="' + it.key + '" data-cat="' + it.cat +
            '" style="left:' + slot[0] + '%;top:' + slot[1] + '%">' +
            (eq30 ? '<img alt="" class="equip-sel30" ' +
              imgAttr('extracted/image/Fx/Shop/ShopImg_frames/frame_005.webp') +
              ' onerror="this.remove()">' +
              '<img alt="" class="equip-mark30" ' +
              imgAttr('extracted/image/Fx/Shop/ShopImg_frames/frame_008.webp') +
              ' onerror="this.remove()">' : '') +
            '<img alt="" class="equip-icon30" ' + imgAttr('extracted/image/Fx/' + it.img +
              '_frames/frame_000.webp') + ' onerror="this.remove()">' +
            '<span class="equip-count">' + (s.inv[it.key] || 0) + '</span></span>';
        }).join('');
      fixImgs(equip);
      equip.querySelectorAll('.equip-cell[data-key]').forEach(function (cell) {
        if (!cell.dataset.key) return;
        cell.style.pointerEvents = 'auto'; cell.style.cursor = 'pointer';
        cell.addEventListener('click', function () {
          /* R28 持有欄點選裝備/預覽(0x45c390) */
          var cat = cell.dataset.cat;
          if (cat === 'chacc' || cat === 'acc' || cat === 'emot') {
            shopState.equipped = shopState.equipped || {};
            shopState.equipped[cat] = cell.dataset.key;
            shopPreview[cat] = cell.dataset.key;
          }
          play('button'); renderShop();
        });
      });
      /* A10-051 物品欄翻頁邊界停用態 */
      [['btn-shop-char-left', equipPage <= 0],
       ['btn-shop-char-right', equipPage >= equipPageMax]].forEach(function (cfg) {
        setDisabledFrame50(cfg[0], cfg[1]); /* R50-A 停用frame002 */
      });
    }
    var curEl = $('shop-currency');
    if (curEl) curEl.setAttribute('aria-label', '目前幣別：' + (shopCurrency() === 'cash' ? 'Cash' : 'Lucci')); /* R19 非原版常駐標籤移除，僅留無障礙標籤 */
    var bag = $('shop-bag');
    if (bag) {
      bag.classList.toggle('on', inBag); /* A11-035 只在購物袋頁顯示 */
      var bagItems = [];
      shopGoods().forEach(function (it) {
        if (cartCount(it.key)) bagItems.push(it); /* A12-033 bag槽顯示購物車非已擁有 */
      });
      bag.innerHTML = '';
      for (var bi = 0; bi < 8; bi++) {
        var slot = document.createElement('div');
        slot.className = 'bag-slot';
        slot.innerHTML = '<img class="bag-slot-bg" alt="" ' + imgAttr('extracted/image/Fx/Shop/ShopImg_frames/frame_004.webp') + ' onerror="this.remove()">';
        if (bagItems[bi]) {
          slot.innerHTML += '<img alt="" ' + imgAttr('extracted/image/Fx/' + bagItems[bi].img +
            '_frames/frame_000.webp') + ' onerror="this.remove()">' +
            '<span class="bag-count">' + cartCount(bagItems[bi].key) + '</span>';
        }
        bag.appendChild(slot);
      }
    }
    var sub = $('shop-sub');
    if (sub) {
      var SUBS = {
        item: [['BtCash',30],['BtLucci',96]],
        emot: [['BtBest',30],['BtEmotion_00',95],['BtEmotion_01',128],['BtEmotion_03',174],
               ['BtEmotion_05',207],['BtEmotion_04',240],['BtEmotion_06',286],
               ['BtEmotion_02',319],['BtEmotion_07',353],['BtLucci',384]],
        acc: [['BtBest',30],['BtAccessory_00',96],['BtAccessory_01',158],
              ['BtAccessory_02',220],['BtAccessory_03',283],['BtAccessory_04',347],['BtLucci',385]],
        /* EVIDENCE11 §5.2：chacc 只有 BtBest/BtChAcc_01/02/04（flag開版面）；
         * discount/shoppingBag 無子分類。座標證實，商品對應仍推定。 */
        chacc: [['BtBest',30],['BtChAcc_01',97],['BtChAcc_02',160],
                ['BtChAcc_04',223]],
        discount: [], bag: [] };
      sub.innerHTML = '';
      (SUBS[shopCat] || []).forEach(function (cfg, si) {
        var name = cfg[0];
        var b = document.createElement('button');
        b.className = 'img-only shop-sub-btn' + (si === (shopSubSel[shopCat] || 0) ? ' selected' : '');
        b.setAttribute('aria-label', '子分類' + (SHOP_SUB_LABEL52[name] || name)); /* R52 D 圖面文字 */
        b.style.left = (cfg[1] / 8) + '%';
        b.innerHTML = '<img alt="" data-has004="1" data-sprite="Fx/Shop/' + name +
          '" ' + imgAttr('extracted/image/Fx/Shop/' + name + '_frames/frame_' +
          (si === (shopSubSel[shopCat] || 0) ? '003' : '000') + '.webp') + ' onerror="this.remove()">';
        b.addEventListener('click', function () {
          shopSubSel[shopCat] = si; shopPage = 0; shopSelIdx = -1; shopSelKey = null;
          /* R28 表情子分類更新人物(0x466174->0x45bce0) */
          if (shopCat === 'emot' && si >= 1 && si <= 8)
            shopEmotChar46 = 'Character/C0' + [0,1,3,5,4,6,2,7][si - 1]; /* R46 表情預覽角色不改遊戲選角 */
          renderShop(); play('button');
        });
        sub.appendChild(b);
      });
    }
    /* 商店背景變體：Lucci 子分類/購物袋（CAStage_Lucci/ShBag/ShBag_Lucci） */
    var shopScreen = $('screen-shop');
    if (shopScreen) {
      /* R26 背景由Cash旗標決定(0x45ffc0),非幣別子分類 */
      setStageBg(shopScreen, 'image/Fx/Shop/CAStage' +
        (shopCat === 'bag' ? (shopFlags.cash ? '_ShBag' : '_ShBag_Lucci')
          : shopFlags.cash ? '' : '_Lucci') + '.webp');
    }
    renderCart();
    var box = $('shop-items');
    box.innerHTML = '';
    var perPage = 8, list = [];
    var sub0 = shopSubSel[shopCat] || 0;
    if (shopCat === 'item') list = SHOP_ITEMS.map(function (it) {
      return { key: it.key, img: it.img, price: it.price, cat: 'item',
        cur: sub0 === 1 ? 'coins' : 'cash' }; }); /* 道具子分類=幣別頁(0x463526) */
    else if (shopCat === 'discount') {
      /* R28 套裝販賣=組合商品(Popup_Discount 6格),非8折;組成/價格單機自訂揭露 */
      var goods28 = shopGoods();
      var mkSet = function (idx, keys) {
        var parts = keys.map(shopGoodByKey).filter(Boolean);
        return { key: 'set_' + idx, img: parts[0].img, cat: 'discount', cur: 'cash',
          price: parts.reduce(function (a, g) { return a + g.price; }, 0),
          parts: parts, name: '套裝' + (idx + 1) };
      };
      list = [mkSet(0, ['chacc_0', 'acc_0', 'emot_EmotSmile']),
              mkSet(1, ['chacc_3', 'acc_1', 'emot_EmotLove']),
              mkSet(2, ['chacc_4', 'acc_2', 'emot_EmotDance']),
              mkSet(3, ['needle', 'shield', 'dart'])];
    }
    else if (shopCat === 'emot') list = SHOP_EMOTIONS.map(function (n, i) {
      return { img: 'Shop/' + n, emot: true, key: 'emot_' + n, price: 30, group: i, cat: 'emot',
        cur: sub0 === 9 ? 'coins' : 'cash' }; /* group=type,LUCCI頁幣別 */
    });
    else if (shopCat === 'chacc') list = SHOP_CHACC.map(function (n, i) {
      return { img: n, key: 'chacc_' + i, price: 60, group: i % 3, cat: 'chacc',
        cur: sub0 === 3 ? 'coins' : 'cash' }; }); /* R50 D BtChAcc_04底圖文字LUCCI商品(round26 SHOP_EVIDENCE_A 4.4),第4頁為Lucci幣別 */
    else if (shopCat === 'bag') list = [];
    else list = SHOP_ACCESSORIES.map(function (n, i) {
      return { img: n, key: 'acc_' + i, price: 50, group: i % 5, cat: 'acc',
        cur: sub0 === 6 ? 'coins' : 'cash' }; });
    /* M04 子分類真篩選（商品-子分類對應未證實，group 對應屬推定）；
     * item 子分類 Cash/Lucci 為幣別切換（M05） */
    var subIdx = shopSubSel[shopCat] || 0;
    if (subIdx > 0 && shopCat !== 'item' && shopCat !== 'discount') {
      var subCount = { emot: 10, acc: 7, chacc: 4 }[shopCat] || 0;
      var isLucciSub = ((shopCat === 'emot' || shopCat === 'acc') && subIdx === subCount - 1) || (shopCat === 'chacc' && subIdx === 3); /* R50 D */
      if (!isLucciSub) {
        /* 表情依 type 對應(推定);acc/chacc 模數分組維持推定標明 */
        var wantGroup = shopCat === 'emot' ? EMOT_SUB_TYPES[subIdx - 1] : subIdx - 1;
        var filtered = list.filter(function (it) { return it.group === wantGroup; });
        list = filtered; /* R26 B-04 空結果不靜默忽略篩選 */
      }
    }
    var pages = Math.max(1, Math.ceil(list.length / perPage)); shopPageCount = pages;
    shopPage = Math.min(Math.max(0, shopPage), pages - 1);
    var pn = $('shop-page-num');
    if (pn) {
      pn.setAttribute('aria-label', (shopPage + 1) + '/' + pages);
      pn.innerHTML = shopCat === 'bag' ? '' :
        frameRowHtml('Fx/Shop/ShopImg',
          digitFrames((shopPage + 1) + '/' + pages, 39, 49));
      fixImgs(pn);
    }
    [['btn-shop-left', shopPage <= 0], ['btn-shop-right', shopPage >= pages - 1]]
      .forEach(function (cfg) { setDisabledFrame50(cfg[0], cfg[1]); }); /* R50-A 翻頁邊界停用frame002 */
    if (shopSelKey) {
      var foundIdx = list.findIndex(function (it) { return it.key === shopSelKey; });
      if (foundIdx >= 0) shopSelIdx = foundIdx; /* A11-038 以 key 跨頁/篩選 */
    }
    /* R28 選取可為無(-1),不自動選第一件(CD P1);選取不在清單則清除 */
    if (shopSelKey && !list.some(function (it) { return it.key === shopSelKey; })) {
      shopSelKey = null; shopSelIdx = -1;
    }
    if (shopSelIdx >= list.length) { shopSelIdx = -1; shopSelKey = null; }
    var ITEM_SLOTS = [[33,149],[240,149],[33,235],[240,235],[33,321],[240,321],[33,407],[240,407]];
    list.slice(shopPage * perPage, shopPage * perPage + perPage).forEach(function (it, slotIdx) {
      var div = document.createElement('div');
      div.className = 'shop-item';
      div.style.left = (ITEM_SLOTS[slotIdx][0] / 8) + '%';
      div.style.top = (ITEM_SLOTS[slotIdx][1] / 6) + '%';
      div.style.width = (206 / 8) + 'cqw'; /* R28 格206x85證據 */
      div.style.height = (85 / 8) + 'cqw';
      var globalIdx = shopPage * perPage + slotIdx;
      div.innerHTML = (shopSelIdx === globalIdx
        ? '<img class="shop-selectbox' + (it.emot ? ' emot' : '') + '" alt="" ' + imgAttr('extracted/image/Fx/Shop/' + /* R52-A12 */
          (it.emot ? 'SelectBoxSingle' : 'SelectBox') +
          '_frames/frame_000.webp') + ' onerror="this.remove()">' : '') +
        '<img class="shop-icon" alt="" ' + imgAttr('extracted/image/Fx/' + it.img +
        '_frames/frame_000.webp') + ' onerror="this.remove()">';
      div.dataset.key = it.key; /* A12-030 */
      div.setAttribute('role', 'button'); div.tabIndex = 0;
      div.setAttribute('aria-label', '商品' + shopName39(it)); /* R39 中文名稱 */
      div.addEventListener('click', function () {
        shopSelIdx = globalIdx; shopSelKey = it.key;
        /* R28 試穿預覽toggle(0x45e160/0x45cb20):裝備/背景/表情點選套預覽 */
        if (it.cat === 'chacc' || it.cat === 'acc' || it.cat === 'emot') {
          shopPreview[it.cat] = shopPreview[it.cat] === it.key ? null : it.key;
          shopPreviewCur46[it.cat] = it.cur; /* R46 預覽幣別記錄,BuyAll不翻Cash */
        }
        renderShop(); play('button');
      });
      div.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); div.click(); }
      });
      if (it.key) {
        var name39 = document.createElement('span'); /* R39 商品格中文名稱(使用者回報缺名;原版格繪製查無名稱,位置單機安排揭露) */
        name39.className = 'shop-name'; name39.textContent = shopName39(it);
        div.appendChild(name39);
        var price = document.createElement('span');
        price.className = 'shop-price' + (it.cur === 'coins' ? ' shop-price-lucci' : ''); /* R50 D Lucci數字幀10x14 */
        price.setAttribute('aria-label', '價格' + it.price);
        price.innerHTML = (it.cur === 'cash' ? 'Cash ' : 'Lucci ') +
          frameRowHtml('Fx/Shop/ShopImg', digitFrames(String(it.price), it.cur === 'cash' ? 9 : 19, null)); /* R46 Lucci價綠小數字base19 */ /* R26 價格幣別前綴(0x465059) */
        div.appendChild(price);
        var ownedSpan = document.createElement('span');
        ownedSpan.className = 'shop-owned';
        ownedSpan.innerHTML = (shopState.inv[it.key] || 0)
          ? 'x' + frameRowHtml('Fx/Shop/ShopImg',
              digitFrames(String(shopState.inv[it.key]), 19, null)) : ''; /* R46 持有只計已入庫,入籃未結帳不算 */
        div.appendChild(ownedSpan);
        fixImgs(div);
        var b = document.createElement('button');
        b.className = 'shop-buy'; b.dataset.key = it.key; b.setAttribute('aria-label', '購買');
        var bImg = document.createElement('img'); bImg.alt = ''; b.appendChild(bImg);
        /* BtBuy 偏移證實 (+149,+56)；狀態幀 hover/按下/選取 */
        b.style.left = (149 / 8) + 'cqw';
        b.style.top = (56 / 8) + 'cqw';
        /* BtBuy frame_003 選取態（ASSET_CATALOG7 §1.8） */
        /* R28 BUY不查餘額先開彈窗(0x45c900);同款限購才停用(AlreadyHave) */
        var cantBuy = shopUnique(it) && ownedCount(it.key) >= 1;
        var buySpr = it.cur === 'cash' ? 'BtBuy' : 'BtBuy_Lucci'; /* R26 幣別BUY色 */
        setImgSrc(bImg, 'extracted/image/Fx/Shop/' + buySpr + '_frames/frame_' +
          (cantBuy ? '002' : shopSelIdx === globalIdx ? '003' : '000') + '.webp');
        b.dataset.cantBuy = cantBuy ? '1' : '';
        b.disabled = cantBuy; /* A11-039 真 disabled */
        /* R52-A23/A24 BtBuy/BtBuy_Lucci 5幀push鈕: hover 003<->004交替(同通用按鈕360ms), 按下001, 放開回003 */
        var buyHover52 = null;
        b.addEventListener('mouseenter', function () {
          if (b.dataset.cantBuy) return;
          var bf = 3;
          setImgSrc(bImg, 'extracted/image/Fx/Shop/' + buySpr + '_frames/frame_003.webp');
          clearInterval(buyHover52);
          buyHover52 = setInterval(function () {
            if (!document.contains(b)) { clearInterval(buyHover52); return; }
            bf = bf === 3 ? 4 : 3;
            setImgSrc(bImg, 'extracted/image/Fx/Shop/' + buySpr + '_frames/frame_00' + bf + '.webp');
          }, 360);
        });
        b.addEventListener('mouseleave', function () { clearInterval(buyHover52); setImgSrc(bImg, 'extracted/image/Fx/Shop/' + buySpr + '_frames/frame_' + (cantBuy ? '002' : shopSelIdx === globalIdx ? '003' : '000') + '.webp'); }); /* A12-031 cantBuy 保留004 */
        b.addEventListener('mousedown', function () { if (!cantBuy) { clearInterval(buyHover52); setImgSrc(bImg, 'extracted/image/Fx/Shop/' + buySpr + '_frames/frame_001.webp'); } });
        b.addEventListener('mouseup', function () { if (!cantBuy) setImgSrc(bImg, 'extracted/image/Fx/Shop/' + buySpr + '_frames/frame_003.webp'); });
        b.addEventListener('click', function (ev) {
          ev.stopPropagation(); shopSelIdx = globalIdx; shopSelKey = it.key;
          confirmShopBuy(it);
        });
        div.appendChild(b);
      }
      /* R28 HOT為商品資料旗標(0x465280),單機無資料不自訂顯示 */
      box.appendChild(div);
    });
    if (screen === 'screen-shop') syncTouch(); /* H04 */
  }
  function shopCurrency(it) {
    /* R28 幣別為商品欄位+0xd8(0x4623e0),不再由分類/子分類推導 */
    if (!shopFlags.cash) return 'coins';
    return (it && it.cur) || 'cash';
  }
  function doShopBuy(it, cur, priceOverride) {
    /* R28 入籃不扣款(0x45f140);套裝入籃為組成件逐件 */
    var ok = true;
    if (it.parts) {
      var need = it.parts.filter(function (g) { return !cartCount(g.key); }).length;
      if (shopCartKinds() + need > 10) ok = false;
      else it.parts.forEach(function (g) { if (!shopAddCart(g)) ok = false; });
    } else ok = shopAddCart(it);
    play('button'); renderShop();
    return ok;
  }
  function shopPopupFields(it, cur) {
    /* R26 彈窗欄位填值:圖示/價格/餘額/持有(單機資料,欄位位置依底圖) */
    var bal = cur === 'cash' ? shopState.cash : shopState.coins;
    return '<div class="shop-popup-fields"><span class="shop-popup-name">' +
      shopName39(it) + '</span><img alt="" ' + imgAttr('extracted/image/Fx/' + it.img +
      '_frames/frame_000.webp') + ' style="position:absolute;left:12%;top:24%;height:16%;width:auto" onerror="this.remove()">' +
      '<span style="position:absolute;left:51%;top:36.5%;font-size:2cqw;color:#123;font-weight:700">' +
      (cur === 'cash' ? 'Cash ' : 'Lucci ') + it.price + '</span>' +
      '<span style="position:absolute;left:51%;top:44.2%;width:27%;background:#005595;font-size:2cqw;color:#d8f4ff;font-weight:700;padding:0 .4cqw">' + bal + '</span>' + /* R41-A 餘額移入底圖888欄位框內並實底遮罩,不再浮在框上方露殘影(PLAY40#5) */
      '<span style="position:absolute;left:12%;top:42%;font-size:1.8cqw;color:#123">x' + (shopState.inv[it.key] || 0) + '</span></div>'; /* R46 彈窗持有只計入庫 */
  }
  function shopPresentDlg(it, cur) {
    /* R26 送禮:DlgShopPresent ID欄(181,121)150x20上限12,確認/取消(119,170)/(206,170)77x36 (0x477c40) */
    showDlg('Fx/Dialog/DlgShopPresent', [
      { sprite: 'Fx/Dialog/BtShopConfirm', label: '確認贈送', has004: 1, x: 119, y: 170, w: 78, h: 37, /* R52-A31 原生78x37 */
        fn: function () {
          var idEl = $('present-id');
          if (!idEl || !idEl.value.trim()) { play('button'); return; }
          if (shopUnique(it) && ownedCount(it.key) >= 1) { play('button'); return; } /* R46 送禮查唯一造型已擁有不扣款 */
          if (shopState[cur] < it.price) { play('button'); shopLowBalanceDlg(cur); return; } /* R39 不足給原版訊息,不靜默 */
          shopState[cur] -= it.price; /* 單機送禮扣款,無伺服器對象(揭露) */
          closeDlg(); play('button'); renderShop(); } },
      { sprite: 'Fx/Dialog/BtShopCancel', label: '取消', has004: 1, x: 206, y: 170, w: 78, h: 37, fn: closeDlg } /* R52-A32 原生78x37 */
    ], '', '', [{ x: 181, y: 121, w: 150, h: 20, id: 'present-id', label: '贈送對象ID', maxlength: 12 }]);
  }
  function shopLowBalanceDlg(cur) {
    /* R39 餘額不足原版只顯示 FxLang 訊息(LowCashBalance 0x462744/LowLucci
     * 驗證鏈0x45d760),Popup_Charge 韓文底圖觸發點查不到,不在此路徑顯示;
     * 文字取 FxLang zh-TW 原文,fallback 同值 */
    showNoticeDlg(cur === 'cash'
      ? langZh17('LowCashBalance', '餘額不足，請先儲值')
      : langZh17('LowLucci', 'Lucci餘額不足'));
  }
  function shopChargeDlg() {
    /* R26 Popup_Charge=Cash餘額不足儲值提示(素材文字),不接真實付款 */
    showDlg('Fx/Shop/Popup_Charge', [
      { sprite: 'Fx/Shop/BtPopup_Charge', label: '點數儲值', has004: 1, x: 62, y: 160, w: 88, h: 37,
        fn: function () { play('button'); closeDlg(); } }, /* R28 儲值回URL開瀏覽器(0x460640),單機不接付款,鈕關框不假裝 */
      { sprite: 'Fx/Shop/BtPopup_NoCharge', label: '不儲值', has004: 1, x: 180, y: 160, w: 88, h: 37, fn: closeDlg }
    ], '');
  }
  function shopPopupActions(it, cur, mode) {
    /* R26 五鈕原版座標/尺寸(0x476620):購買39/贈送122/移至購物欄205/取消301,y364;
     * Lucci贈送停用(0x476944);儲值(297,200)僅Cash購買模式 */
    var acts = [
      { sprite: 'Fx/Shop/BtPopup_Purchase', label: '購買', has004: 1, x: 39, y: 364, w: 80, h: 37,
        fn: function () { closeDlg();
          /* R28 直接購買成功才扣款(0x45ebd0);套裝逐件入庫 */
          var ok;
          if (it.parts) {
            ok = shopState[cur] >= it.price && shopInvTotal() + it.parts.length <= 400 &&
              it.parts.every(function (g) { return !shopUnique(g) || ownedCount(g.key) < 1; });
            if (ok) { shopState[cur] -= it.price;
              it.parts.forEach(function (g) { shopState.inv[g.key] = (shopState.inv[g.key] || 0) + 1;
                if (g.cat==='chacc'||g.cat==='acc'||g.cat==='emot') {
                  shopState.equipped = shopState.equipped || {};
                  shopState.equipped[g.cat] = g.key; shopPreview[g.cat] = g.key; } }); }
          } else ok = shopDirectBuy(it, cur);
          if (!ok && shopState[cur] < it.price) shopLowBalanceDlg(cur);
          else if (!ok && it.parts && shopInvTotal() + it.parts.length > 400)
            showNoticeDlg(langZh17('InventoryFull', '道具欄已滿，若仍要購入物品，請先刪除一部份物品')); /* R50 D FxLang原文 */ /* R46 依失敗原因分訊息 */
          else if (!ok && it.parts && it.parts.some(function(g){return cartCount(g.key)>0 && !(shopState.inv[g.key]>0);}))
            showNoticeDlg('套裝組成件已在購物籃中');
          else if (!ok) showNoticeDlg(langZh17('AlreadyHave', '已有的物品')); /* R50 D FxLang原文 */ /* R44 套裝靜默失敗修正,訊息單機揭露 */ /* R39 Cash/Lucci不足皆原版訊息,非韓文Popup_Charge */
          play('button'); renderShop(); } },
      { sprite: 'Fx/Shop/BtPopup_Present', label: '贈送', has004: 1, x: 122, y: 364, w: 80, h: 37,
        disabled: cur !== 'cash', keepDisabled: true, fn: function () { shopPresentDlg(it, cur); } },
      { sprite: 'Fx/Shop/BtPopup_ShoppingBag', label: '移至購物欄', has004: 1, x: 205, y: 364, w: 89, h: 37,
        fn: function () { if (doShopBuy(it, cur)) { closeDlg(); setShopCat('bag', 'btn-shop-cat-bag'); } } },
      { sprite: 'Fx/Shop/BtPopup_Cancel', label: '取消', has004: 1, x: 301, y: 364, w: 64, h: 37, fn: closeDlg }];
    if (mode === 0 && cur === 'cash') acts.push(
      { sprite: 'Fx/Shop/BtPopupCharge', label: '點數儲值', has004: 1, x: 297, y: 200, w: 72, h: 24,
        fn: shopChargeDlg });
    return acts;
  }
  function confirmShopBuy(it) {
    /* R28 BUY不查餘額先開彈窗(0x45c900),檢查在購買流程 */
    var cur = shopCurrency(it);
    var bg = it.parts ? 'Fx/Shop/Popup_Discount'
      : (it.cat === 'chacc' || it.cat === 'acc')
        ? (cur === 'cash' ? 'Fx/Shop/Popup_BuyCashAcc' : 'Fx/Shop/Popup_BuyLucciAcc')
        : (cur === 'cash' ? 'Fx/Shop/Popup_BuyCash' : 'Fx/Shop/Popup_BuyLucci');
    showDlg(bg, shopPopupActions(it, cur, 0), '', shopPopupFields(it, cur));
  }
  function renderCart() {
    var cart = $('shop-cart');
    if (!cart) return;
    var on = shopCat === 'bag';
    cart.classList.toggle('hidden', !on);
    var bi38 = $('btn-shop-info'), bp38 = $('btn-shop-present');
    if (bi38) bi38.classList.toggle('hidden', on); /* R38 購物籃頁隱藏詳細說明/送禮,避免掉出面板 */
    if (bp38) bp38.classList.toggle('hidden', on);
    $('shop-items').style.display = on ? 'none' : '';
    if (!on) { cart.innerHTML = ''; return; }
    shopState.cart = shopState.cart || {};
    shopState.cartCur = shopState.cartCur || {};
    var owned = shopGoods().filter(function (it) { return cartCount(it.key) > 0; });
    cart.innerHTML = '';
    /* 6 列視窗 + 捲軸 (427,180) 18x144 id5015（EVIDENCE9），列高22 */
    cartScroll = Math.min(Math.max(0, cartScroll), Math.max(0, owned.length - 6));
    cartSel = owned.length ? Math.min(Math.max(0, cartSel), owned.length - 1) : 0;
    owned.slice(cartScroll, cartScroll + 6).forEach(function (it, i) {
      var rowIdx = cartScroll + i;
      var top = (188 + 22 * i) / 6;
      var row = document.createElement('div');
      row.className = 'cart-row'; row.style.top = top + '%';
      /* R24 F10 死碼 CART_NAMES 移除 */
      var _unit = it.price; /* R28 單價為商品欄位,不再混價平均(消套利D3) */
      var _line = _unit * cartCount(it.key);
      row.innerHTML = '<img class="cart-check" alt="" ' + imgAttr('extracted/image/Fx/Shop/BtCheckBox_frames/frame_' + (shopChecked[it.key] === false ? '000' : '003') + '.webp') + ' onerror="this.remove()">' +
        '<img class="cart-icon" alt="" ' + imgAttr('extracted/image/Fx/' + it.img +
          '_frames/frame_000.webp') + ' onerror="this.remove()">' +
        '<span class="cart-name">' + shopName39(it) + '</span>' + /* R39 購物籃品名欄(背景表頭品名證實) */
        '<span class="cart-unit">' + _unit + '</span>' +
        '<span class="cart-qty">' + cartCount(it.key) + '</span>' +
        '<span class="cart-line">' + _line + '</span>'; /* R26 四欄品名圖/單價/數量/價格+勾選框 */
      fixImgs(row);
      cart.appendChild(row);
      var chk = row.querySelector('.cart-check');
      if (chk) { chk.style.pointerEvents = 'auto'; chk.style.cursor = 'pointer';
        chk.addEventListener('click', function () {
          shopChecked[it.key] = shopChecked[it.key] === false; play('button'); renderShop(); }); }
      var mk = function (cls, sprite, dy, fn) {
        var b = document.createElement('button');
        b.className = cls; b.style.top = ((188 + 22 * i + dy) / 6) + '%';
        b.innerHTML = '<img alt="" data-has004="1" data-sprite="Fx/Shop/' + sprite +
          '" ' + imgAttr('extracted/image/Fx/Shop/' + sprite + '_frames/frame_000.webp') + ' onerror="this.remove()">';
        b.setAttribute('aria-label', sprite);
        b.addEventListener('click', fn);
        cart.appendChild(b);
      };
      mk('cart-sel', 'BtSelBar', 1, function () {
        cartSel = rowIdx; play('button');
        /* R28 選取條開mode2彈窗,單一關閉(169,364) */
        showDlg(it.cat === 'chacc' || it.cat === 'acc' ? 'Fx/Shop/Popup_ShBagAcc' : 'Fx/Shop/Popup_ShBag',
          [{ sprite: 'Fx/Shop/BtPopup_Close', label: '關閉', has004: 1, x: 169, y: 364, w: 64, h: 37, fn: closeDlg }],
          '', shopPopupFields(it, (shopState.cartCur||{})[it.key] || shopCurrency(it))); /* R46 購物籃詳細用入籃幣別 */
        renderShop(); });
      mk('cart-plus', 'BtShop_+', 0, function () {
        if (!shopAddCart(it)) play('button'); else { play('button'); renderShop(); }
      });
      mk('cart-minus', 'BtShop_-', 9, function () {
        if (cartCount(it.key) <= 0) return;
        shopState.cart[it.key]--; /* R28 入籃未扣款,減量不退款 */
        play('button'); renderShop();
      });
      mk('cart-del', 'BtShop_Delete', -1, function () {
        shopState.cart[it.key] = 0; delete shopChecked[it.key];
        cartSel = 0; cartScroll = 0; /* R28 刪列重置選取/捲動 */
        play('button'); renderShop();
      });
    });
    var totalEl = document.createElement('div');
    totalEl.className = 'cart-total';
    var totCash = 0, totCoins = 0;
    owned.forEach(function (it) {
      if (shopChecked[it.key] === false) return;
      if (((shopState.cartCur||{})[it.key] || shopCurrency(it)) === 'cash') totCash += it.price * cartCount(it.key);
      else totCoins += it.price * cartCount(it.key);
    });
    totalEl.innerHTML = '<span class="tot-cash">' + totCash + '</span><span class="tot-lucci">' + totCoins + '</span>'; /* R26 合計雙欄對齊背景欄位 */
    cart.appendChild(totalEl); /* A10-059 分帳合計 */
    var scrollDisabled = owned.length <= 6;
    [['cart-scroll-up', 'Cx/Etc/VScroll_BtUp', function () {
        cartScroll = Math.max(0, cartScroll - 1); renderShop(); }],
     ['cart-scroll-down', 'Cx/Etc/VScroll_BtDown', function () {
        cartScroll = Math.min(Math.max(0, owned.length - 6), cartScroll + 1); renderShop(); }]]
    .forEach(function (cfg, ci) {
      var sb = document.createElement('button');
      sb.className = cfg[0] + (scrollDisabled ? ' disabled-btn' : ''); sb.disabled = scrollDisabled;
      sb.style.left = (427 / 8) + '%';
      sb.style.top = ((180 + ci * 126) / 6) + '%'; /* R52-A22 下箭頭底對齊捲動區底324 */
      sb.setAttribute('aria-label', ci ? '購物車下捲' : '購物車上捲');
      sb.innerHTML = '<img alt="" data-sprite="' + cfg[1] +
        '" ' + imgAttr('extracted/image/' + cfg[1] + '_frames/frame_' +
        (scrollDisabled ? '002' : '000') /* R50-A VScroll停用002非hover003 */ + '.webp') + ' onerror="this.remove()">';
      sb.addEventListener('click', function () {
        if (scrollDisabled) { play('button'); return; } cfg[2](); });
      cart.appendChild(sb);
    });
    var cartEmpty = !owned.length;
    [['cart-empty-btn', 'BtShop_Empty', function () {
        if (cartEmpty) { play('button'); return; }
        /* R28 清空有確認框(0x465fee),不再armed兩段 */
        showDlg('Fx/Shop/Popup_ShBag', [
          { sprite: 'Fx/Dialog/BtShopConfirm', label: '確認清空', has004: 1, x: 119, y: 364, w: 78, h: 37, fn: function () { /* R52-A31 */
              shopGoods().forEach(function (it) { shopState.cart[it.key] = 0; });
              shopChecked = {}; cartSel = 0; cartScroll = 0;
              closeDlg(); play('button'); renderShop(); } },
          { sprite: 'Fx/Shop/BtPopup_Close', label: '關閉', has004: 1, x: 206, y: 364, w: 64, h: 37, fn: closeDlg }
        ], '');
      }],
     ['cart-purchase-btn', 'BtShop_Purchase', function () {
        if (cartEmpty) { play('button'); return; }
        /* R28 結帳逐件扣款入庫,部分成功可發生(0x462ee0);只結勾選列 */
        var okN = 0, failN = 0;
        owned.slice().forEach(function (it) {
          if (shopChecked[it.key] === false) return;
          var cur = (shopState.cartCur||{})[it.key] || shopCurrency(it), qty = cartCount(it.key), bought = 0; /* R29 */
          while (bought < qty && shopState[cur] >= it.price && shopInvTotal() < 400 &&
                 !(shopUnique(it) && (shopState.inv[it.key] || 0) >= 1)) {
            shopState[cur] -= it.price;
            shopState.inv[it.key] = (shopState.inv[it.key] || 0) + 1;
            bought++;
          }
          if (bought) {
            okN += bought;
            if (it.cat === 'chacc' || it.cat === 'acc' || it.cat === 'emot') {
              shopState.equipped = shopState.equipped || {};
              shopState.equipped[it.cat] = it.key; shopPreview[it.cat] = it.key;
            }
          }
          if (bought < qty) failN += qty - bought;
          shopState.cart[it.key] = qty - bought;
          if (!shopState.cart[it.key]) delete shopChecked[it.key];
        });
        cartSel = 0; cartScroll = 0;
        play('button'); renderShop();
        showDlg('Fx/Shop/Popup_ShBag', [
          { sprite: 'Fx/Shop/BtPopup_Close', label: '關閉', has004: 1, x: 169, y: 364, w: 64, h: 37, fn: closeDlg }
        ], '', '<span style="position:absolute;left:30%;top:40%;font-size:2.2cqw;color:#123;font-weight:700">' +
          okN + ' / ' + failN + '</span>');
      }],
     ['cart-goshop-btn', 'BtShop_GoShoppimg', function () {
        /* R28 繼續購物回上一非籃類別(0x45f120) */
        setShopCat(shopPrevCat || 'item', 'btn-shop-cat-' + (shopPrevCat || 'item')); }]
    ].forEach(function (cfg) {
      var b = document.createElement('button');
      var disabled = cartEmpty && cfg[0] !== 'cart-goshop-btn';
      b.className = cfg[0] + (disabled ? ' disabled-btn' : '') +
        (cfg[0] === 'cart-empty-btn' && cartEmptyArmed ? ' selected' : '');
      b.setAttribute('aria-label', { 'cart-empty-btn': '淨空購物籃',
        'cart-purchase-btn': '立即購入', 'cart-goshop-btn': '繼續購物' }[cfg[0]] || cfg[0]); /* R52 D 圖面文字,非英文class名 */
      if (disabled) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
      b.innerHTML = '<img alt="" data-has004="1" data-sprite="Fx/Shop/' + cfg[1] +
        '" ' + imgAttr('extracted/image/Fx/Shop/' + cfg[1] + '_frames/frame_' +
        (disabled ? '002' : (cfg[0] === 'cart-empty-btn' && cartEmptyArmed ? '003' : '000')) +
        '.webp') + ' onerror="this.remove()">';
      b.addEventListener('click', cfg[2]);
      cart.appendChild(b);
    });
  }
  $('btn-shop').addEventListener('click', function () {
    play('button'); renderShop(); show('screen-shop');
  });
  $('btn-shop-back').addEventListener('click', function () {
    play('button'); cartEmptyArmed = false;
    if (shopReturnState === 'paused' || shopReturnState === 'over') {
      /* A10-113/A12-061 回暫停/結算面板不遺失 */
      var retState12 = shopReturnState;
      shopReturnState = null; prepReturn = false;
      show('main'); state = retState12;
      $('overlay').classList.remove('hidden');
      syncTouch(); return;
    }
    state = 'menu'; clearInputState();
    var back = prepReturn ? 'screen-prepare' : 'screen-room';
    prepReturn = false;
    show(back);
    if (back === 'screen-prepare') fillPrep(false); /* A12-040 保留 ready */
  });
  $('btn-shop-back2').addEventListener('click', function () {
    /* R28 造型初始回復已裝備造型(0x45c620->0x45bda0) */
    play('button');
    shopPreview = {}; var shopPreviewCur46 = {};
    var eq = shopState.equipped || {};
    Object.keys(eq).forEach(function (c) { shopPreview[c] = eq[c]; });
    renderShop();
  });
  $('btn-shop-selbomber').addEventListener('click', function () { cycleShopChar(1); }); /* R26 BtSelBomber(580,135) */
  function shopSetByKey39(key) {
    /* R39 套裝組成與 renderShop discount 清單同一來源,供詳細/送禮重建 */
    var SETS39 = [['chacc_0', 'acc_0', 'emot_EmotSmile'],
      ['chacc_3', 'acc_1', 'emot_EmotLove'],
      ['chacc_4', 'acc_2', 'emot_EmotDance'],
      ['needle', 'shield', 'dart']];
    var idx = parseInt(String(key).slice(4), 10);
    if (!(idx >= 0 && idx < SETS39.length)) return null;
    var parts = SETS39[idx].map(shopGoodByKey).filter(Boolean);
    return { key: key, img: parts[0].img, cat: 'discount', cur: 'cash',
      price: parts.reduce(function (a, g) { return a + g.price; }, 0),
      parts: parts, name: '套裝' + (idx + 1) };
  }
  function selectedShopItem() {
    /* R28 無選取不fallback看不見商品(D2) */
    if (!shopSelKey) return null;
    if (shopSelKey.indexOf('set_') === 0) return shopSetByKey39(shopSelKey); /* R39 套裝詳細/送禮不再靜默無反應 */
    var g = shopGoodByKey(shopSelKey);
    if (g) { /* 幣別依目前頁籤模型 */
      var sub = shopSubSel[shopCat] || 0;
      g = Object.assign({}, g, { cur: shopCat === 'item' ? (sub === 1 ? 'coins' : 'cash')
        : shopCat === 'emot' ? (sub === 9 ? 'coins' : 'cash')
        : shopCat === 'acc' ? (sub === 6 ? 'coins' : 'cash')
        : shopCat === 'chacc' ? (sub === 3 ? 'coins' : 'cash') : g.cur }); /* R50 D chacc第4頁LUCCI商品 */
    }
    return g;
  }
  $('btn-shop-info').addEventListener('click', function () {
    var it = selectedShopItem();
    if (!it) { play('button'); return; }
    var cur = shopCurrency(it);
    showDlg(it.parts ? 'Fx/Shop/Popup_Discount'
      : shopCat === 'acc' || shopCat === 'chacc' ? 'Fx/Shop/Popup_InfoAcc' : 'Fx/Shop/Popup_Info',
      shopPopupActions(it, cur, 1), '', shopPopupFields(it, cur)); /* R39 套裝詳細用組合商品底圖 */
  });
  $('btn-shop-present').addEventListener('click', function () {
    /* R28 舞台送禮Lucci可行(0x4627a4);彈窗內贈送鈕Lucci停用維持 */
    var it = selectedShopItem();
    if (!it) { play('button'); return; }
    shopPresentDlg(it, shopCurrency(it));
  });
  $('btn-shop-charge').addEventListener('click', function () {
    if (!shopFlags.cash) { play('button'); return; }
    shopChargeDlg();
  });

  /* ---------- 輸入與版面 ---------- */
  function keyCode74(ev) { /* R74 鍵碼正規化:code 缺失時以 key 對映 */
    if (ev.code && ev.code !== 'Unidentified') return ev.code;
    var k = ev.key || '';
    if (k === ' ' || k === 'Spacebar') return 'Space';
    if (/^Arrow(Up|Down|Left|Right)$/.test(k)) return k;
    if (k === 'Enter') return 'Enter';
    if (k === 'Escape' || k === 'Esc') return 'Escape';
    if (/^[a-zA-Z]$/.test(k)) return 'Key' + k.toUpperCase();
    return ev.code || '';
  }
  window.addEventListener('keydown', function (ev) {
    var kc = keyCode74(ev);
    /* R54 瀏覽器縮放快捷鍵(Ctrl/Cmd + -/+/0)一律放行,不攔截
       (對話框開啟時舊碼會 preventDefault 擋掉 Ctrl+-) */
    if ((ev.ctrlKey || ev.metaKey) &&
        ['Minus','Equal','Digit0','NumpadSubtract','NumpadAdd','Numpad0']
          .indexOf(kc) >= 0) return;
    var tag = (ev.target && ev.target.tagName) || '';
    if (dlgOpen) {
      if (ev.isComposing) return; /* R16 IME組字放行 */
      if (tag === 'INPUT' && kc !== 'Escape' && kc !== 'Tab') return; /* R16 編輯欄可打字 */
      if (selMapState) { selMapKeydown(ev); return; }
      if (kc === 'Escape') { ev.preventDefault();
        startPendingMap = null; /* A12-067 DlgWait Escape 視同取消清 pending */
        closeDlg(); return; }
      if (kc === 'Tab') {
        ev.preventDefault();
        /* A12-064 Tab 循環納入編輯欄 */
        var btns = Array.prototype.slice.call(
          document.querySelectorAll('#dlg-overlay input:not([disabled]), ' +
            '#dlg-actions .dlg-action:not([disabled]), #dlg-close:not(.hidden)'));
        if (btns.length) {
          var idx = btns.indexOf(document.activeElement);
          btns[(idx + (ev.shiftKey ? -1 : 1) + btns.length) % btns.length].focus();
        }
        return;
      }
      if (['Enter','Space'].indexOf(kc) < 0) ev.preventDefault();
      return;
    }
    if (screen === 'screen-shop' && shopCat === 'bag' && kc === 'Delete') {
      var delGoods = shopGoods().filter(function (it) { return cartCount(it.key) > 0; });
      var delIt = delGoods[Math.min(cartSel, delGoods.length - 1)];
      if (delIt) { shopState.cart[delIt.key] = 0; delete shopChecked[delIt.key];
        cartSel = 0; cartScroll = 0; renderShop(); }
      return;
    }
    if (screen === 'screen-shop' && tag !== 'INPUT' && tag !== 'BUTTON' &&
        ['ArrowLeft','ArrowRight','Enter'].indexOf(kc) >= 0) {
      /* A10-047 商店鍵盤選商品 */
      var shopItems10 = document.querySelectorAll('#shop-items .shop-item');
      if (shopItems10.length) {
        ev.preventDefault();
        if (kc === 'Enter') {
          var buy12 = document.querySelector(
            '#shop-items .shop-buy[data-key="' + shopSelKey + '"]');
          if (buy12 && !buy12.disabled) buy12.click();
        } else {
          var cur10 = -1;
          shopItems10.forEach(function (el, i) {
            if (el.dataset.key === shopSelKey) cur10 = i; });
          var next10 = (cur10 + (kc === 'ArrowRight' ? 1 : -1) +
            shopItems10.length) % shopItems10.length;
          shopItems10[next10].click();
        }
        return;
      }
    }
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
      /* R74 遊戲畫面中焦點殘留在隱藏輸入欄(準備聊天欄等)時,空白/方向
       * 被打字吃掉=按了沒反應;只有主動開啟的遊戲聊天欄可打字,其餘
       * 殘留焦點先 blur 再照遊戲鍵處理。HTML適配揭露。 */
      /* R74 聊天欄 Enter 送出/Esc 關閉由聊天欄 handler 先處理並隱藏,
       * 事件冒泡到 window 時已是 hidden,若再照遊戲鍵處理會誤觸暫停/
       * 重開聊天;這兩鍵在聊天欄一律不進遊戲鍵。 */
      if (ev.target.id === 'game-chat' &&
          (kc === 'Enter' || kc === 'Escape')) return;
      var chatOpen74 = screen === 'main' && ev.target.id === 'game-chat' &&
        !ev.target.classList.contains('hidden');
      if (screen !== 'main' || chatOpen74) return;
      if (ev.target.blur) ev.target.blur();
      tag = '';
    }
    if (kc === 'Escape' && screen !== 'main') {
      if (screen === 'screen-prepare') $('btn-prep-back').click();
      else if (screen === 'screen-shop') $('btn-shop-back').click();
      else if (screen === 'screen-room') $('btn-room-back').click();
      else if (screen === 'screen-channel') $('btn-channel-back').click();
      return;
    }
    if (tag === 'BUTTON' && screen === 'main' && state === 'playing' &&
        ['Space', 'Enter'].indexOf(kc) >= 0) ev.preventDefault(); /* R74 只攔遊戲中,暫停/結算鈕空白啟用保留 */
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(kc) >= 0)
      ev.preventDefault();
    if (state === 'playing' || screen !== 'main') {
      keys[kc] = true;
      if (/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(kc) &&
          dirOrder.indexOf(kc) < 0) dirOrder.push(kc);
    }
    /* M18 掙脫計數只在 playing/main 累積 */
    var canEscape = state === 'playing' && screen === 'main';
    if (canEscape && player && player.alive && player.trapped > 0 && !ev.repeat &&
        /^Key[WASD]$/.test(kc)) player.escape += 1.6;
    if (canEscape && player2 && player2.alive && player2.trapped > 0 && !ev.repeat &&
        /^Arrow/.test(kc)) player2.escape += 1.6;
    if (canEscape && mode === '1p' && player && player.alive && player.trapped > 0 &&
        !ev.repeat && /^Arrow/.test(kc)) player.escape += 1.6;
    if ((kc === 'KeyP' || kc === 'Escape') && screen === 'main' && (state === 'playing' || state === 'paused')) togglePause();
    if (kc === 'Enter' && screen === 'main' && state === 'playing' && mode !== '2p') {
      var gc38 = $('game-chat'); /* R38 原版Enter顯示TempChatEdit;2p時Enter為P2放球不攔 */
      if (gc38 && gc38.classList.contains('hidden')) { gc38.classList.remove('hidden'); gc38.focus(); }
    }
  });
  window.addEventListener('keyup', function (ev) {
    var kc = keyCode74(ev);
    if (!ACTION_KEYS74[kc]) keys[kc] = false; /* R74 動作鍵佇列:update 消費後清除,短按不遺失 */
    dirOrder = dirOrder.filter(function (c) { return c !== kc; });
  });
  window.addEventListener('blur', function () {
    clearInputState();
    if (state === 'playing' && screen === 'main') togglePause();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      clearInputState();
      if (state === 'playing' && screen === 'main') togglePause();
      if (bgm) bgm.pause();
    } else if (bgm && bgm.paused && !bgmMuted /* R46 音效關不管BGM */ && state !== 'paused') { /* A11-115 */
      bgm.play().catch(function () {}); /* 回前景恢復 BGM */
    }
  });
  /* H02 modal 全守衛：click/pointerdown/mousedown/focusin/wheel/touchstart */
  /* A12-063 wheel/touchstart 須 passive:false 才可 preventDefault;
   * 加 contextmenu/dragstart 守衛 */
  ['click','pointerdown','mousedown','touchstart','wheel',
   'contextmenu','dragstart'].forEach(function (type) {
    document.addEventListener(type, function (ev) {
      if (type === 'wheel' && ev.ctrlKey) return; /* R54 Ctrl+滾輪縮放放行 */
      if (!dlgOpen) return;
      if (ev.target.closest && ev.target.closest('#dlg-overlay')) return;
      if (ev.target.closest && ev.target.closest('#touch-pages button')) return;
      if (ev.target.closest && ev.target.closest('#touch-selmap')) return; /* R47 豎版選圖選單 */
      ev.stopPropagation(); ev.preventDefault();
    }, { capture: true, passive: false });
  });
  document.addEventListener('focusin', function (ev) {
    if (!dlgOpen) return;
    if (ev.target.closest && (ev.target.closest('#dlg-overlay') ||
        ev.target.closest('#touch-pages button') ||
        ev.target.closest('#touch-selmap'))) return; /* R47 */
    ev.stopPropagation();
    var firstBtn = document.querySelector('#dlg-actions .dlg-action:not(.disabled-btn)');
    if (firstBtn) firstBtn.focus();
  }, true);
  document.addEventListener('paste', function (ev) {
    if (dlgOpen && !(ev.target.closest && ev.target.closest('#dlg-overlay'))) {
      ev.stopPropagation(); ev.preventDefault(); }
  }, true);
  /* R51 熱修:FB內建瀏覽器滑動方向控制被當文字選取。
     CSS已全域禁選取/callout;JS再擋 selectstart/dragstart/contextmenu
     (長按選單),輸入框除外,避免瀏覽器接管手勢送pointercancel斷控制。
     HTML適配修正,非原版規則,揭露。 */
  function r51Editable(t) {
    return !!(t && t.closest &&
      t.closest('input,textarea,[contenteditable]'));
  }
  ['selectstart', 'dragstart', 'contextmenu'].forEach(function (type) {
    document.addEventListener(type, function (ev) {
      if (r51Editable(ev.target)) return;
      ev.preventDefault();
    }, { capture: true, passive: false });
  });
  document.addEventListener('selectionchange', function () {
    var sel = window.getSelection && window.getSelection();
    if (!sel || sel.isCollapsed) return;
    if (r51Editable(sel.anchorNode && sel.anchorNode.parentElement)) return;
    try { sel.removeAllRanges(); } catch (e) {}
  });
  /* R54 瀏覽器縮放補償:舞台以100vw/100dvh撐滿,Ctrl+-時CSS像素
     反向增加,物理尺寸不變=縮不小。以載入時devicePixelRatio為
     基準,縮放後dpr同比例變化,係數=dpr/基準dpr寫入--zoom-comp,
     CSS舞台/面板尺寸乘係數,縮小真的縮小、放大真的放大、
     Ctrl+0回復1。手機雙指捏合走visualViewport不改dpr,不受影響;
     視窗拖曳縮放dpr不變,仍由vw/dvh跟隨。HTML適配,非原版規則。 */
  (function () {
    var baseDpr = window.devicePixelRatio || 1;
    function applyZoomComp() {
      var f = (window.devicePixelRatio || 1) / baseDpr;
      if (!(f > 0)) f = 1;
      f = Math.min(5, Math.max(0.2, f));
      var root = document.documentElement;
      if (Math.abs(f - 1) < 0.001) {
        root.style.removeProperty('--zoom-comp');
        root.classList.remove('zoom-comp-in');
      } else {
        root.style.setProperty('--zoom-comp', String(f));
        root.classList.toggle('zoom-comp-in', f > 1);
      }
      window.__bnbZoomComp = f;
    }
    applyZoomComp();
    window.addEventListener('resize', applyZoomComp);
    (function watchDpr() {
      try {
        var mq = window.matchMedia(
          '(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
        var onChange = function () { applyZoomComp(); watchDpr(); };
        if (mq.addEventListener) mq.addEventListener('change', onChange, { once: true });
        else if (mq.addListener) mq.addListener(onChange);
      } catch (e) {}
    })();
  })();
  /* 豎版大按鈕多點觸控：pointerId 追蹤，方向與放球可同時按 */
  var touchPointers = {};
  function bindTouch(el, down, up) {
    if (!el) return;
    el.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      if (el.classList.contains('disabled')) { play('button'); return; }
      try { el.setPointerCapture(ev.pointerId); } catch (e) {}
      touchPointers[ev.pointerId] = el;
      el.classList.add('pressed');
      down();
    });
    ['pointerup', 'pointercancel'].forEach(function (t) {
      el.addEventListener(t, function (ev) {
        ev.preventDefault();
        delete touchPointers[ev.pointerId];
        el.classList.remove('pressed');
        if (up) up();
      });
    });
  }
  /* R67 十字鍵(雪克星球2寫法移植,HTML適配非原版規則;使用者
   * 指定「把雪克星球2的十字鍵寫法改成給這個遊戲用」)。
   * 判定照雪克 stickMove(shake2_html/game/js/main.js):固定
   * 圓心向量 dx,dy;dist<8px 死區無方向(回中心停止);方向
   * 遲滯1.25倍——目前水平時垂直須 |dy|>|dx|*1.25 才換軸,
   * 反之亦然,對角附近不抖;圓鈕跟隨手指、位移夾限
   * max=寬/2-14;pointer capture、滑動不放開即可換向、放開/
   * 取消重置圓鈕與方向。移除 R62 錨點滑動判定(refX/refY)。
   * 保留 BnB 語意:touchDir、joy.dataset.dir、被困掙脫計數
   * (方向改變時 player.escape+=1.6)、第二指登記接管、
   * getCoalescedEvents、版面快取(按下/旋轉才量)、translate3d
   * 圓鈕、多點觸控同時按水球、blur/visibility reset。
   * 雪克原寫法只有豎版十字、橫版圓形;本輪橫豎版都十字
   * (使用者要求,適配差異揭露)。尺寸/位置/排列不變。 */
  (function () {
    var joy = $('joystick'), knob = $('joystick-knob');
    if (!joy || !knob) return;
    var activeId = null, pointers67 = {};
    var cx67 = 0, cy67 = 0, w67 = 0;
    var cur67 = null, knobX67 = 0, knobY67 = 0;
    function refresh67() {
      var r = joy.getBoundingClientRect();
      cx67 = r.left + r.width / 2; cy67 = r.top + r.height / 2;
      w67 = r.width;
    }
    function setKnob67(dx, dy) {
      if (Math.abs(dx - knobX67) < 0.5 && Math.abs(dy - knobY67) < 0.5)
        return;
      knobX67 = dx; knobY67 = dy;
      knob.style.transform = 'translate(-50%,-50%) translate3d(' +
        dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
    }
    function applyDir67(dir) {
      if (dir !== cur67 && dir && state === 'playing' &&
          screen === 'main' && player && player.trapped > 0)
        player.escape += 1.6;
      cur67 = dir;
      touchDir = (state === 'playing') ? dir : null;
      joy.dataset.dir = dir || '';
    }
    function update67(x, y) {
      var dx = x - cx67, dy = y - cy67;
      var dist = Math.hypot(dx, dy), max67 = w67 / 2 - 14;
      var kx = dx, ky = dy;
      if (dist > max67 && dist > 0) {
        kx = dx * max67 / dist; ky = dy * max67 / dist;
      }
      setKnob67(kx, ky);
      if (dist < 8) { /* 死區8px:回中心停止 */
        if (cur67) applyDir67(null);
        return;
      }
      /* 方向遲滯1.25倍:斜滑不抖動換軸(雪克 stickMove) */
      var horiz = Math.abs(dx) > Math.abs(dy), dir;
      if (cur67 === 'left' || cur67 === 'right') {
        dir = (!horiz && Math.abs(dy) > Math.abs(dx) * 1.05 /* R73 換軸遲滯1.25->1.05,斜滑更易轉向 */)
          ? (dy > 0 ? 'down' : 'up') : (dx > 0 ? 'right' : 'left');
      } else if (cur67 === 'up' || cur67 === 'down') {
        dir = (horiz && Math.abs(dx) > Math.abs(dy) * 1.05 /* R73 同上 */)
          ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      } else {
        dir = horiz ? (dx > 0 ? 'right' : 'left')
                    : (dy > 0 ? 'down' : 'up');
      }
      if (dir !== cur67) applyDir67(dir);
    }
    function resetJoy() {
      activeId = null; pointers67 = {};
      joy.classList.remove('pressed'); setKnob67(0, 0);
      if (cur67) applyDir67(null);
      touchDir = null; joy.dataset.dir = '';
    }
    joy.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      pointers67[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      if (activeId !== null) return; /* 第二指登記待接管 */
      activeId = ev.pointerId;
      try { joy.setPointerCapture(ev.pointerId); } catch (e) {}
      joy.classList.add('pressed');
      refresh67();
      update67(ev.clientX, ev.clientY);
    });
    joy.addEventListener('pointermove', function (ev) {
      var rec67 = pointers67[ev.pointerId];
      if (rec67) { rec67.x = ev.clientX; rec67.y = ev.clientY; }
      if (ev.pointerId !== activeId) return;
      var x = ev.clientX, y = ev.clientY;
      if (ev.getCoalescedEvents) {
        var list67 = ev.getCoalescedEvents();
        if (list67 && list67.length) {
          var last67 = list67[list67.length - 1];
          x = last67.clientX; y = last67.clientY;
        }
      }
      update67(x, y);
    }, { passive: true });
    ['pointerup', 'pointercancel'].forEach(function (type) {
      joy.addEventListener(type, function (ev) {
        delete pointers67[ev.pointerId];
        if (ev.pointerId !== activeId) return;
        var rest67 = Object.keys(pointers67);
        if (rest67.length) { /* 主指放開,第二指接管不中斷 */
          activeId = isNaN(+rest67[0]) ? rest67[0] : +rest67[0];
          var p67 = pointers67[rest67[0]];
          cur67 = null;
          update67(p67.x, p67.y);
          return;
        }
        ev.preventDefault(); resetJoy();
      });
    });
    window.addEventListener('blur', resetJoy);
    window.addEventListener('resize', function () {
      if (activeId !== null) refresh67();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) resetJoy();
    });
  })();
  /* 快速點按佇列（CODE_AUDIT6 T09）：down 排入動作，update 消費後清除，
   * up 不清除，避免短於一幀的點按漏失 */
  bindTouch($('btn-balloon'), function () { if (state === 'playing') keys.Space = true; }, null);
  bindTouch($('btn-item-touch'), function () { if (state === 'playing') keys.KeyE = true; }, null);
  bindTouch($('btn-throw-touch'), function () { if (state === 'playing') keys.KeyQ = true; }, null);
  bindTouch($('btn-detonate-touch'), function () { if (state === 'playing') keys.KeyR = true; }, null);
  bindTouch($('btn-spring-touch'), function () { if (state === 'playing') keys.KeyF = true; }, null);
  /* R52 暫停防誤觸:不在 pointerdown 觸發,須在暫停鈕按下並於鈕內放開;
     拇指滑過/擦到/滑入後放開皆不暫停(豎版排列重排見 style.css R52) */
  (function () {
    var el = $('btn-pause-touch'); if (!el) return;
    var downId = null;
    el.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); downId = ev.pointerId;
      try { el.setPointerCapture(ev.pointerId); } catch (e) {}
      el.classList.add('pressed');
    });
    el.addEventListener('pointerup', function (ev) {
      ev.preventDefault(); el.classList.remove('pressed');
      if (ev.pointerId !== downId) return; downId = null;
      var r = el.getBoundingClientRect();
      if (ev.clientX >= r.left && ev.clientX <= r.right &&
          ev.clientY >= r.top && ev.clientY <= r.bottom) togglePause();
    });
    el.addEventListener('pointercancel', function () {
      downId = null; el.classList.remove('pressed');
    });
  })();
  bindTouch($('btn-p2-balloon-touch'), function () {
    if (state === 'playing') keys.Enter = true; }, null);
  document.querySelectorAll('.p2-dir').forEach(function (btn) {
    bindTouch(btn, function () {
      keys[btn.dataset.p2dir] = true;
      if (dirOrder.indexOf(btn.dataset.p2dir) < 0)
        dirOrder.push(btn.dataset.p2dir);
    }, function () {
      keys[btn.dataset.p2dir] = false;
      dirOrder = dirOrder.filter(function (c) {
        return c !== btn.dataset.p2dir; });
    });
  });
  /* A12-056 P2 豎版丟球/引爆/彈簧鑽頭(鍵位 Comma/Period/Slash 對應) */
  bindTouch($('btn-p2-throw-touch'), function () {
    if (state === 'playing') keys.Comma = true; }, null);
  bindTouch($('btn-p2-detonate-touch'), function () {
    if (state === 'playing') keys.Period = true; }, null);
  bindTouch($('btn-p2-spring-touch'), function () {
    if (state === 'playing') keys.Slash = true; }, null);
  bindTouch($('btn-p2-item-touch'), function () {
    if (state === 'playing') keys.ShiftRight = true; }, null);
  function showChatBalloon(text) {
    var host = $(screen);
    if (!host) return;
    var b = host.querySelector('.chat-balloon-dyn');
    if (!b) {
      b = document.createElement('div');
      b.className = 'chat-balloon-dyn hidden';
      b.innerHTML = '<img alt=""><span></span>';
      host.appendChild(b);
    }
    text = String(text).slice(0, 60); /* M14 長度上限 */
    /* R16 ChatBalloon 16幀為7-13px切片,舊版依字數選一幀拉伸26cqw嚴重變形;
     * 組裝序無證據,改CSS白底泡泡(單機詮釋)不拉切片 */
    b.querySelector('img').removeAttribute('src');
    b.querySelector('span').textContent = text;
    if (screen === 'main' && player) {
      var hostRect = host.getBoundingClientRect(), cvRect = canvas.getBoundingClientRect();
      b.style.left = ((cvRect.left - hostRect.left +
        (player.x + GAME_PAD_L) / canvas.width * cvRect.width) / hostRect.width * 100) + '%';
      b.style.top = ((cvRect.top - hostRect.top +
        (player.y + GAME_PAD_T) / canvas.height * cvRect.height) / hostRect.height * 100) + '%';
    } else if (screen === 'screen-room') { b.style.left = '42%'; b.style.top = '82%'; } /* A12-023 泡泡在聊天欄上方不壓欄 */
    else if (screen === 'screen-prepare') { b.style.left = '34%'; b.style.top = '85%'; }
    else { b.style.left = '50%'; b.style.top = '78%'; }
    b.classList.remove('hidden');
    chatBalloonUntil = performance.now() + 3000;
    setTimeout(function () {
      if (performance.now() >= chatBalloonUntil) b.classList.add('hidden');
    }, 3100);
  }
  [['room-chat'], ['prep-chat'], ['game-chat']].forEach(function (cfg) {
    var el = $(cfg[0]);
    if (!el) return;
    el.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { el.blur(); if (cfg[0] === 'game-chat') el.classList.add('hidden'); return; }
      if (ev.key !== 'Enter' || ev.isComposing) return; /* A11-031/108 IME */
      var text = el.value.trim();
      el.value = '';
      if (cfg[0] === 'game-chat') el.classList.add('hidden'); /* R38 送出後隱藏 */
      if (!text) { el.blur(); return; }
      play('button');
      showChatBalloon(text); /* room/prep/game 皆顯示（M16） */
      el.blur();
    });
  });
  show('screen-login');
  setBgm('music/Cx/MP3/StageLogin.mp3');
  var unlockAudio35 = function () { /* R35 首次互動解鎖(手勢內同步) */
    loadSounds();
    if (bgmWanted && (!bgm || bgmPath !== bgmWanted)) setBgm(bgmWanted, 0);
    else if (bgm && bgm.paused && !bgmMuted /* R46 音效關不管BGM */ && state !== 'paused')
      bgm.play().catch(function () {});
    if (!titlePlayed && screen === 'screen-login') { titlePlayed = true; play('title'); }
  };
  document.addEventListener('pointerdown', unlockAudio35);
  document.addEventListener('touchend', unlockAudio35);
  window.addEventListener('keydown', unlockAudio35);
  window.addEventListener('keydown', function (ev) {
    /* A12-050 ScreenShot 播放點(Fx 0x4c2e48): PrintScreen 鍵 */
    if (ev.code === 'PrintScreen') play('screenshot');
  });

  var last = performance.now(), loopErrStreak = 0;
  function loop(now) {
    var dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); /* R37 負dt防護 */
    last = now;
    try { update(dt);
      /* R19 觀戰加速（單機保底揭露，原版無此設定）：觀戰時 3 倍速，
         每 tick 規則/AI 決策不變，僅縮短牆鐘等待（最差 180s 遊戲
         時間之觀戰段約縮為 1/3）；玩家死後仍等 AI 打完才結算 */
      if (spectateMode && state === 'playing') {
        update(dt);
        if (spectateMode && state === 'playing') update(dt);
      }
      loopErrStreak = 0; } catch (err) {
      try { ageFx(dt, true); } catch (e37) {} /* R37 例外不凍結特效 */
      /* R19 持久例外不逐幀洗版/凍結無提示：節流記錄，連續失敗顯示錯誤對話框 */
      loopErrStreak++;
      if (loopErrStreak === 1 || loopErrStreak % 300 === 0) console.error(err);
      if (loopErrStreak === 180) showDlg('Cx/Dialog/DlgWait', [
        { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1, fn: closeDlg }
      ] , ''); /* R23 H 無證據錯誤句移除 */
    }
    if (Math.floor(now / 300) !== Math.floor((now - dt * 1000) / 300)) { /* R14 準備頁肖像也換幀 */
      var dieFrame = pad(Math.floor(now / 300) % 4);
      /* R40 肖像只存在於準備/遊戲畫面;其他畫面(登入/頻道/大廳/
       * 商店)不掃描隱藏 DOM、不觸發換幀染色。進準備/遊戲後
       * 下一個300ms tick 即更新,fillPrep/buildSidePanel 亦重建。 */
      if (screen === 'main' || screen === 'screen-prepare')
      document.querySelectorAll('.portrait-layers').forEach(function (wrap) {
        var alive = wrap.dataset.alive === '1';
        var fr = pad(portraitFrame(alive));
        if (wrap.dataset.frame === fr) return; /* R14 同幀不重設 */
        wrap.dataset.frame = fr;
        var base = 'extracted/image/Fx/' + wrap.dataset.char +
          (alive ? '-PortraitLayer' : '-PortraitDieLayer');
        wrap.querySelectorAll('img.portrait').forEach(function (img, ii) {
          if (ii === 1) { delete img.dataset.dyed; img.dataset.dyeWait='1'; } /* R21 F1 換幀等新幀load再染色 */
          setImgSrc(img, base + (ii === 0 ? 'Static' : 'Adjust') +
            '_frames/frame_' + fr + '.webp'); /* R14 atlas blob 下肖像換幀修復 */
        });
        applyTeamDye(wrap);
      });
      document.querySelectorAll('img.flag[data-flag]').forEach(function (img) {
        setImgSrc(img, 'extracted/image/Fx/Game/' + img.dataset.flag +
          '_frames/frame_' + dieFrame + '.webp');
      });
    }
    if (state === 'over' && screen === 'main') {
      ageFx(dt, true); /* R37 結算水花/特效老化消失,不凍結殘留 */
      /* A11-103 結算續更新 Ghost Out/Hurrah 動畫 */
      entities.forEach(function (e) {
        if (e.ghost > 0) { e.ghostAnim.update(dt); e.anim.update(dt); }
        else if (e.alive) e.anim.update(dt);
      });
      elapsed += dt;
    }
    try { /* R35 draw例外不凍結迴圈 */
      if (screen === 'main' && (state === 'playing' || state === 'over' ||
          Math.floor(now / 300) !== Math.floor((now - dt * 1000) / 300))) draw();
    } catch (err35) { if (!loop._drawErr35) { loop._drawErr35 = 1; console.error(err35); } }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);


  /* ---------- 第三輪：各頁接線（原版按鈕圖；線上功能無面板證據只播錯誤音） ---------- */
  function setLoginMode(m, silent) {
    if (mode !== m) lastChannelApplied = null; /* M06 座位預設重建 */
    mode = m;
    var lt = document.querySelector('.login-table');
    if (lt) setImgSrc(lt, 'extracted/image/Cx/StageLogin/LoginTable' +
      (m === '2p' ? '01' : '00') + '_frames/frame_000.webp'); /* LoginTable01 雙人表 */
    $('screen-login').classList.toggle('dual', m === '2p');
    $('login-id2').classList.toggle('hidden', m !== '2p');
    $('login-pw2').classList.toggle('hidden', m !== '2p');
    [['btn-mode-single', m === '1p'], ['btn-mode-dual', m === '2p']].forEach(function (cfg) {
      var el = $(cfg[0]);
      el.classList.remove('selected'); /* R35 原版非toggle無選取幀(CA 0x40b5b0) */
      el.setAttribute('aria-pressed', cfg[1] ? 'true' : 'false');
      var img = el.querySelector('img[data-sprite]');
      if (img) setImgSrc(img, 'extracted/image/' + img.dataset.sprite +
        '_frames/frame_000.webp');
    });
    if (!silent) play('button');
    if (screen === 'screen-login') syncTouch(); /* H04 */
  }
  $('btn-mode-single').addEventListener('click', function () { setLoginMode('1p'); });
  $('btn-mode-dual').addEventListener('click', function () { setLoginMode('2p'); });
  setLoginMode('1p', true);
  loadSounds(); buildGlyphs(); /* 早期音效/字形（M21/L11） */

  /* cycleChannel 已移除：箭頭語意依證據（H07） */
  /* BtLeft00/Right00 slot8 無作用（EVIDENCE6 F6-04），不做類型循環 */
  /* BtLeft00/Right00 slot8 無作用、Left01/Right01 清單翻頁±13 邊界停用 */
  ['btn-chan-left', 'btn-chan-right', 'btn-chan-left01', 'btn-chan-right01']
    .forEach(function (id) {
      var el = $(id); if (!el) return;
      el.classList.add('disabled-btn'); el.setAttribute('aria-disabled', 'true');
      el.disabled = true; el.tabIndex = -1; /* A11-015 真 disabled */
      var img = el.querySelector('img[data-sprite]');
      if (img) /* R50-A Left01/Right01僅4幀亦有停用frame002,不以has004為條件 */
        setImgSrc(img, 'extracted/image/' + img.dataset.sprite + '_frames/frame_002.webp');
    });
  ['btn-room-all'].forEach(function (id) { /* A12 其餘改接資訊對話框(線上停用於框內) */
    var el = $(id);
    if (!el) return;
    el.classList.add('disabled-btn'); el.setAttribute('aria-disabled', 'true');
    el.disabled = true; el.tabIndex = -1;
    var img = el.querySelector('img[data-sprite]');
    if (img && img.dataset.has004)
      setImgSrc(img, 'extracted/image/' + img.dataset.sprite + '_frames/frame_002.webp');
  });
  /* A12 素材接線入口: 頻道/大廳線上功能資訊對話框 */
  [['btn-chan-bbs', showNexonClubDlg], ['btn-room-bbs', showNexonClubDlg],
   ['btn-chan-download', showChannelDownloadDlg],
   ['btn-chan-patch', showChannelDownloadDlg],
   ['btn-chan-remove', showChannelDownloadDlg],
   ['btn-friends', showFriendDlg], ['btn-guild', showGuildDlg]
  ].forEach(function (cfg) {
    var el = $(cfg[0]); if (!el) return;
    el.addEventListener('click', function () { play('button'); cfg[1](); });
  });
  $('btn-room-showall').addEventListener('click', function () {
    roomPage = 0;
    $('btn-room-showall').classList.remove('selected'); /* R50-A BtShowAll style0x21 push(Fx0x44aa8f),無持久選取幀 */
    syncRoomPage(); play('button');
  });
  /* 大廳房間（單機模擬，報告標明）：房間順序持久化供交換槽位（A10-027）；
   * 格內版面依證據相對座標：主題圖示+(105,52)、名稱+(121,52)、人數+(232,52)
   * （F10-D06）；ChannelImg 字母/數字/狀態圖接線。 */
  function roomNamesOrdered() {
    var names = existingMapNames();
    var nameSet = {}; names.forEach(function (n) { nameSet[n] = 1; });
    if (!roomOrder || roomOrder.length !== names.length ||
        roomOrder.some(function (n) { return !nameSet[n]; }))
      roomOrder = names.slice();
    return roomOrder;
  }
  function roomOccupancy(ridx, name) {
    var meta = MAP_META10[name];
    var max = meta ? meta[3] : 8;
    var cur = 1 + ((ridx * 3 + 1) % max);
    var status = cur >= max ? 51 : (ridx % 5 === 4 ? 50 : 52);
    return { cur: cur, max: max, status: status };
  }
  function channelNameHtml(name) {
    /* R17 房間格地圖名改中文顯示名；ChannelImg 字母圖無法渲染中文
     * （非 A-Z0-9 會被丟棄），改 CxUni 字形 canvas（呼叫端 paintCx12） */
    return cx12Html(mapDisplayName(name));
  }
  var roomCellsBuilt39 = false;
  function buildRoomCells39() { /* R39 進大廳才建房間格,不在登入頁載大廳圖 */
    if (roomCellsBuilt39) return;
    var box = $('room-cells');
    if (!box) return;
    roomCellsBuilt39 = true;
    var SLOTS = [[26,104],[26,185],[26,266],[307,104],[307,185],[307,266]];
    SLOTS.forEach(function (slot, slotIdx) {
      var b = document.createElement('button');
      b.setAttribute('aria-label', '房間' + (slotIdx + 1));
      b.className = 'room-cell';
      b.style.left = (slot[0] / 8) + '%';
      b.style.top = (slot[1] / 6) + '%';
      b.style.width = (275 / 8) + 'cqw';
      b.style.height = (77 / 8) + 'cqw';
      b.innerHTML = '<img alt="" data-sprite="Fx/Channel/BtSessionSlot" ' + imgAttr('extracted/image/Fx/Channel/BtSessionSlot_frames/frame_000.webp') + ' onerror="this.remove()">' +
        '<img class="room-status" alt="" onerror="this.remove()">' +
        '<span class="room-num"></span>' +
        '<img class="room-theme" alt="" onerror="this.remove()">' +
        '<span class="room-name"></span><span class="room-players"></span>';
      b.addEventListener('click', function () {
        if (!loadDone) { play('button'); return; }
        var names = roomNamesOrdered();
        var ridx = roomPage * 6 + slotIdx;
        if (ridx >= names.length) { play('button'); return; }
        play('button'); roomSelGlobal = ridx;
        selectedMap = names[ridx]; mapRandomSel = null;
        roomMode = 'quick';
        setBgm('music/Fx/MP3/Prepare.mp3');
        show('screen-prepare'); fillPrep(true); /* A11-025 */
      });
      box.appendChild(b);
      var info = document.createElement('button');
      info.className = 'room-info';
      info.style.left = ((slot[0] + 236) / 8) + '%';
      info.style.top = ((slot[1] + 12) / 6) + '%';
      info.innerHTML = '<img alt="" data-sprite="Fx/Channel/BtRoomInfo" ' + imgAttr('extracted/image/Fx/Channel/BtRoomInfo_frames/frame_000.webp') + ' onerror="this.remove()">';
      info.setAttribute('aria-label', '房間資訊' + (slotIdx + 1));
      info.addEventListener('click', function () {
        var names = roomNamesOrdered();
        var ridx2 = roomPage * 6 + slotIdx;
        var rn = ridx2 < names.length ? names[ridx2] : '';
        if (!rn) { play('button'); return; }
        var prevSelGlobal = roomSelGlobal; /* A11-023 交換前保留原選取 */
        var meta = MAP_META10[rn] || [0,15,13,8,1,0,0,0];
        var occ = roomOccupancy(ridx2, rn);
        /* RoomInfoImg：圖示0/1、水球2-4、骷髏5、橘數字6-15 */
        var infoHtml =
          '<div style="display:flex;gap:1cqw;align-items:center;justify-content:center">' +
          '<img alt="" ' + imgAttr('extracted/image/Fx/Theme/' + rn.slice(0,-2) +
          '_frames/frame_000.webp') + ' style="height:8cqw" onerror="this.remove()">' +
          '<img alt="" ' + imgAttr('extracted/image/Fx/Dialog/RoomInfoImg_frames/frame_' +
          pad(meta[7] ? 5 : meta[5] ? 1 : 0) + '.webp') + ' style="height:3cqw" onerror="this.remove()">' +
          '<img alt="" ' + imgAttr('extracted/image/Fx/Dialog/RoomInfoImg_frames/frame_' +
          pad(2 + (occ.cur % 3)) + '.webp') + ' style="height:3.4cqw" onerror="this.remove()">' +
          '<img alt="VS" ' + imgAttr('extracted/image/Fx/Channel/ChannelImg_frames/frame_053.webp') + ' style="height:2.4cqw" onerror="this.remove()"></div>' +
          '<div style="display:flex;gap:.2cqw;align-items:center;justify-content:center;color:#fff;font-size:1.9cqw">' +
          '' + frameRowHtml('Fx/Dialog/RoomInfoImg',
            digitFrames(String(occ.cur), 6, null)) + '<span>/</span>' +
            frameRowHtml('Fx/Dialog/RoomInfoImg',
            digitFrames(String(occ.max), 6, null)) +
          '' + frameRowHtml('Fx/Dialog/RoomInfoImg',
            digitFrames(String(meta[1]), 6, null)) + '<span>X</span>' +
            frameRowHtml('Fx/Dialog/RoomInfoImg',
            digitFrames(String(meta[2]), 6, null)) + /* A11-026 分隔符 */
          '' + frameRowHtml('Fx/Dialog/RoomInfoImg',
            digitFrames(String(meta[4]), 6, null)) + '</div>';
        showDlg('Fx/Dialog/DlgRoomInfo', [
          { sprite: 'Fx/Dialog/Bt_Ok', label: '進入', fn: function () {
              closeDlg(); selectedMap = rn; mapRandomSel = null;
              roomMode = 'quick';
              show('screen-prepare'); fillPrep(true); } }, /* A11-025 */
          { sprite: 'Fx/Channel/BtChannel', label: '頻道', has004: 1, disabled: !loadDone, fn: function () {
              closeDlg(); show('screen-channel'); } },
          { sprite: 'Fx/Channel/BtSessionSlotExchange', label: '交換槽位',
            fn: function () {
              var names2 = roomNamesOrdered();
              var a = prevSelGlobal, b2 = roomPage * 6 + slotIdx;
              if (a === b2) a = (b2 + 1) % names2.length; /* 同格與相鄰交換 */
              if (names2[a] && names2[b2] && a !== b2) {
                var tmp = names2[a]; names2[a] = names2[b2]; names2[b2] = tmp;
              }
              roomSelGlobal = b2;
              closeDlg(); syncRoomPage(); } },
          { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1,
            x: 98, y: 334, w: 101, h: 33, fn: closeDlg } /* DlgRoomInfo BtClose 證實 R52-A33 原生101x33 */
        ], '', infoHtml); /* R24 D 房間資訊重複地圖名移除 */
      });
      box.appendChild(info);
    });
  }
  function roomPageMax() {
    return Math.max(0, Math.ceil(Object.keys(maps).length / 6) - 1);
  }
  function syncRoomPage() {
    roomPage = Math.max(0, Math.min(roomPageMax(), roomPage)); /* A11-030 夾限 */
    var names = roomNamesOrdered();
    document.querySelectorAll('#room-cells .room-cell').forEach(function (c, i) {
      var ridx = roomPage * 6 + i;
      var rn = ridx < names.length ? names[ridx] : '';
      c.classList.toggle('selected', ridx === roomSelGlobal);
      c.classList.toggle('disabled-btn', !rn);
      delete c.dataset.hovered; /* A10-029 */
      var img = c.querySelector('img[data-sprite]');
      if (img) setImgSrc(img, 'extracted/image/Fx/Channel/BtSessionSlot_frames/frame_' +
        (ridx === roomSelGlobal ? '003' : '000') + '.webp');
      c.setAttribute('aria-label', '房間' + (i + 1) + (rn ? ' ' + mapDisplayName(rn) : ' 空') + '（單機模擬房間狀態）'); /* A12-021 */
      var nm = c.querySelector('.room-name');
      if (nm) { nm.innerHTML = rn ? channelNameHtml(rn) : ''; paintCx12(nm); }
      var th = c.querySelector('.room-theme');
      if (th) {
        if (rn) { setImgSrc(th, 'extracted/image/Fx/Theme/' +
          rn.slice(0, -2) + '_frames/frame_001.webp'); th.style.display = ''; }
        else th.style.display = 'none';
      }
      var pl = c.querySelector('.room-players');
      var st = c.querySelector('.room-status');
      var num = c.querySelector('.room-num');
      if (rn) {
        var occ = roomOccupancy(ridx, rn);
        if (pl) { pl.innerHTML = frameRowHtml('Fx/Channel/ChannelImg',
          digitFrames(occ.cur + '/' + occ.max, 39, 49)); fixImgs(pl); }
        if (st) { setImgSrc(st, 'extracted/image/Fx/Channel/ChannelImg_frames/frame_' +
          pad(occ.status) + '.webp'); st.style.display = ''; }
        if (num) { num.innerHTML = frameRowHtml('Fx/Channel/ChannelImg',
          digitFrames(String(ridx + 1), 0, null)) +
          '<img alt="" ' + imgAttr('extracted/image/Fx/Channel/ChannelImg_frames/frame_' +
          pad(ridx % 7 === 6 ? 12 : ridx % 5 === 3 ? 11 : 10) +
          '.webp') + ' onerror="this.remove()">'; fixImgs(num); }
      } else {
        if (pl) pl.innerHTML = '';
        if (st) st.style.display = 'none';
        if (num) num.innerHTML = '';
      }
    });
    [['btn-room-left', roomPage <= 0], ['btn-room-left2', roomPage <= 0],
     ['btn-room-right', roomPage >= roomPageMax()],
     ['btn-room-right2', roomPage >= roomPageMax()]].forEach(function (cfg) {
      setDisabledFrame50(cfg[0], cfg[1]); /* R50-A 邊界停用frame002 */
    });
    syncTouch();
  }
  $('btn-room-left').addEventListener('click', function () {
    roomPage = Math.max(0, roomPage - 1); play('button'); syncRoomPage();
  });
  $('btn-room-right').addEventListener('click', function () {
    roomPage = Math.min(roomPageMax(), roomPage + 1); play('button'); syncRoomPage();
  });
  $('btn-room-left2').addEventListener('click', function () {
    roomPage = Math.max(0, roomPage - 1); play('button'); syncRoomPage();
  });
  $('btn-room-right2').addEventListener('click', function () {
    roomPage = Math.min(roomPageMax(), roomPage + 1); play('button'); syncRoomPage();
  });

  $('btn-sel-rand').addEventListener('click', function () {
    var chars = bomberAttr.length ? bomberAttr.map(function (a) { return a.name; }).sort()
      : ['Character/C00','Character/C01','Character/C03','Character/C05','Character/C04','Character/C06','Character/C02','Character/C07','Character/C08','Character/C09'];
    if (!chars.length) return;
    selectedChar = chars[Math.floor(Math.random() * chars.length)];
    fillPrep(); play('button');
  });
  /* ===== 第十輪地圖選擇（EVIDENCE10_MAP F10-M01..M16 / MAPDATA F10-D03..D11） =====
   * DlgSelMap 原點(236,91)327x418；Name(41,78)110x25 ID1500、
   * Size(151,78)57x25 ID1501、Player(208,78)61x25 ID1502、
   * SelBar x15 (50,115+14i)214x15 ID1600+i、OK(57,344)101x33 ID1、
   * Cancel(167,344) ID2、捲軸(269,105)17x229 ID1000。無其他控制項。 */
  function practicePoolNames() {
    /* PraticeMapGroup 萬用展開：? 結尾前綴比對（Xmas? -> Xmas00-10），
     * 逐地圖判歸屬天然去重（Village01 重複不影響）=114 張 */
    var group = null;
    mapGroups.forEach(function (g) {
      if (/Pratice|Practice/i.test(g.group)) group = g.maps; });
    if (!group) return existingMapNames().filter(function (n) {
      return MAP_META10[n] && MAP_META10[n][6]; });
    return existingMapNames().filter(function (name) {
      return group.some(function (pat) {
        return pat.slice(-1) === '?'
          ? name.indexOf(pat.slice(0, -1)) === 0 : pat === name;
      });
    });
  }
  function mapPoolNames() {
    /* 一般模式全部 205（非練習補集）；練習池 114（F10-D10）。
     * 等級門檻 hdr[3]/Premium hdr[4] 欄位已接入 MAP_META10；單機玩家
     * 等級/Premium 狀態無原版證據，採不排除（報告標明，不自創 UI 開關）。 */
    if (roomMode === 'practice') return practicePoolNames();
    return existingMapNames();
  }
  function selMapEntryName(e) {
    /* R17 顯示名：實圖=主題中文+編號；全域/主題隨機一律隨機選擇 */
    if (e.map) return mapDisplayName(e.map);
    return mapDisplayName(null);
  }
  function selMapEntrySortKey(e) {
    /* R17 名稱排序鍵維持英文內部名（原 strcmp 序），不隨顯示中文化改變 */
    return e.map || e.theme || 'Random';
  }
  function buildSelMapList() {
    /* BuildList：逐圖收錄，每主題首張通過圖後 append 主題隨機 -(idx+2)，
     * 最後 append 全域隨機 -1（F10-M05） */
    var pool = mapPoolNames(), list = [], seenTheme = {};
    pool.forEach(function (name) {
      list.push({ map: name });
      var ti = MAP_META10[name] ? MAP_META10[name][0] : -1;
      if (ti >= 0 && !seenTheme[ti]) {
        seenTheme[ti] = 1;
        list.push({ id: -(ti + 2), theme: MAP_THEMES10[ti], themeIdx: ti });
      }
    });
    if (list.length) list.push({ id: -1, theme: null, themeIdx: -1 });
    return list;
  }
  function selMapComparator(a, b, sortId, dir) {
    /* Comparator 0x46ef60：回真=a 應排在 b 之後；-1 永遠第一 */
    if (a.id === -1) return false;
    if (b.id === -1) return true;
    if (sortId === 1500) {
      var na = selMapEntrySortKey(a), nb = selMapEntrySortKey(b);
      var cmp = na < nb ? -1 : na > nb ? 1 : 0; /* strcmp byte 序 */
      return dir === 1 ? cmp > 0 : cmp < 0;
    }
    /* 大小/人數：主題隨機列視為最小，群聚 -1 之後（兩方向皆然） */
    if (!a.map) return false;
    if (!b.map) return true;
    var ma = MAP_META10[a.map], mb = MAP_META10[b.map];
    var ka = sortId === 1501 ? ma[1] * ma[2] : ma[3];
    var kb = sortId === 1501 ? mb[1] * mb[2] : mb[3];
    if (ka !== kb) return dir === 1 ? ka > kb : ka < kb;
    var ta = mapThemeIdx(a.map), tb = mapThemeIdx(b.map);
    return dir === 1 ? ta > tb : ta < tb;
  }
  function sortSelMapList(list, sortId, dir) {
    /* 交換排序（Sort 0x46f1f0 原樣，不保證穩定） */
    for (var i = 0; i < list.length; i++)
      for (var j = i + 1; j < list.length; j++)
        if (selMapComparator(list[i], list[j], sortId, dir)) {
          var tmp = list[i]; list[i] = list[j]; list[j] = tmp;
        }
    /* R43 全域隨機 -1 永遠第一列(Comparator證據意圖;交換排序不保證,明確前移) */
    for (var k = 0; k < list.length; k++)
      if (list[k].id === -1) { list.unshift(list.splice(k, 1)[0]); break; }
    return list;
  }
  function selMapMaxTop() {
    return selMapState ? Math.max(0, selMapState.list.length - 15) : 0;
  }
  function selMapSetTop(v) {
    if (!selMapState) return;
    selMapState.top = Math.max(0, Math.min(selMapMaxTop(), v));
    renderSelMapRows();
  }
  function openSelMap() {
    if (!loadDone) { play('button'); return; }
    var stageEl2 = $('wrap');
    if (stageEl2) document.documentElement.style.setProperty('--u',
      (stageEl2.getBoundingClientRect().width / 800) + 'px');
    var list = sortSelMapList(buildSelMapList(), 1500, 1);
    /* Refresh：selected=-1 無預選、top=目前地圖列索引（夾限至 count-15） */
    var curIdx = -1;
    list.forEach(function (e, i) {
      if (mapRandomSel ? e.id === mapRandomSel.id : e.map === selectedMap)
        curIdx = i;
    });
    /* R43 開選圖先看到第一列全域隨機選擇,可先選隨機地圖(top=0,不捲到目前圖) */
    selMapState = { list: list, selected: -1, sortId: 1500, dir: 1,
      top: 0, wheelAcc: 0 };
    dlgOpen = true; dlgSprite33 = 'Fx/Dialog/DlgSelMap'; dlgText33 = '';
    /* R55 DlgSelMap控件僅Name/Size/Player/SelBar/OK/Cancel/捲軸,
     * 無WaitNumber;openSelMap不經showDlg,須自行清DlgWait殘留數字 */
    var wait55 = $('dlg-wait-num');
    if (wait55) { clearInterval(wait55._timer); wait55.classList.add('hidden'); }
    dlgActions = null;
    lastDlgFocus = document.activeElement;
    var org = DLG9_ORIGINS['Fx/Dialog/DlgSelMap'];
    var dlgBox = $('dlg-box');
    dlgBox.style.left = (org[0] / 8) + '%';
    dlgBox.style.top = (org[1] / 6) + '%';
    dlgBox.style.width = (org[2] / 8) + 'cqw';
    dlgBox.style.height = (org[3] / 8) + 'cqw';
    dlgBox.style.transform = 'none';
    var im = $('dlg-img');
    setImgSrc(im, 'extracted/image/Fx/Dialog/DlgSelMap_frames/frame_000.webp');
    im.onerror = function () { im.removeAttribute('src'); };
    $('dlg-text').classList.add('hidden');
    /* R46 使用者截圖:開房間編輯欄(房名/密碼)殘留疊到選圖列表藍條遮擋,開選圖先清欄位 */
    document.querySelectorAll('#dlg-overlay .dlg-edit,#dlg-overlay .dlg-field-label,#dlg-overlay .dlg-create-pwstate').forEach(function (el) { el.remove(); });
    $('dlg-actions').innerHTML = '';
    var closeBtn = $('dlg-close');
    if (closeBtn) closeBtn.classList.add('hidden'); /* 原版無 X 鈕 */
    var listEl = $('dlg-list');
    listEl.classList.remove('hidden');
    listEl.classList.add('selmap');
    listEl.innerHTML = '';
    /* 欄位排序鈕 + OK/Cancel（證據座標，% 換算 327x418） */
    var ctrls = [
      { id: 1500, sprite: 'Fx/Dialog/BtSelMapName', label: '依名稱排序',
        x: 41, y: 78, w: 110, h: 25 },
      { id: 1501, sprite: 'Fx/Dialog/BtSelMapSize', label: '依大小排序',
        x: 151, y: 78, w: 57, h: 25 },
      { id: 1502, sprite: 'Fx/Dialog/BtSelMapPlayer', label: '依人數排序',
        x: 208, y: 78, w: 61, h: 25 },
      { id: 1, sprite: 'Fx/Dialog/BtSelMapOk', label: '確定',
        x: 57, y: 344, w: 101, h: 33 },
      { id: 2, sprite: 'Fx/Dialog/BtSelMapCancel', label: '取消',
        x: 167, y: 344, w: 101, h: 33 }];
    ctrls.forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'selmap-ctrl';
      b.dataset.ctrlId = c.id;
      b.setAttribute('aria-label', c.label);
      b.style.left = (c.x / 327 * 100) + '%';
      b.style.top = (c.y / 418 * 100) + '%';
      b.style.width = (c.w / 327 * 100) + '%';
      b.style.height = (c.h / 418 * 100) + '%';
      b.innerHTML = '<img alt="" data-sprite="' + c.sprite + '" ' +
        imgAttr('extracted/image/' + c.sprite + '_frames/frame_000.webp') +
        ' onerror="this.remove()">';
      b.addEventListener('click', function () { selMapCommand(c.id); });
      listEl.appendChild(b);
    });
    /* 捲軸 (269,105)17x229 ID1000：箭頭步進1、軌道頁進-14/+13、拖曳 */
    var scroll = document.createElement('div');
    scroll.className = 'selmap-scroll';
    scroll.dataset.ctrlId = 1000;
    scroll.style.left = (269 / 327 * 100) + '%';
    scroll.style.top = (105 / 418 * 100) + '%';
    scroll.style.width = (17 / 327 * 100) + '%';
    scroll.style.height = (229 / 418 * 100) + '%';
    scroll.innerHTML =
      '<button class="scroll-arrow scroll-up" aria-label="上捲" style="top:0;height:7.86%">' +
      '<img alt="" ' + imgAttr('extracted/image/Cx/Etc/VScroll_BtUp_frames/frame_000.webp') + ' onerror="this.remove()"></button>' +
      '<div class="scroll-track" style="top:7.86%;height:84.28%"></div>' +
      '<div class="scroll-thumb" style="height:7.86%"><img alt="" ' +
      imgAttr('extracted/image/Cx/Etc/VScroll_Ball_frames/frame_000.webp') +
      ' onerror="this.remove()"></div>' +
      '<button class="scroll-arrow scroll-down" aria-label="下捲" style="bottom:0;height:7.86%">' +
      '<img alt="" ' + imgAttr('extracted/image/Cx/Etc/VScroll_BtDown_frames/frame_000.webp') + ' onerror="this.remove()"></button>';
    listEl.appendChild(scroll);
    bindSelMapScroll(scroll);
    var rowsBox = document.createElement('div');
    rowsBox.id = 'selmap-rows';
    listEl.appendChild(rowsBox);
    $('dlg-overlay').classList.remove('hidden');
    play('button');
    renderSelMapRows();
    syncTouch();
    var nameBtn = listEl.querySelector('[data-ctrl-id="1500"]');
    if (nameBtn) nameBtn.focus();
  }
  function bindSelMapScroll(scroll) {
    var holdTimer = null, holdInterval = null;
    function clearHold() {
      if (holdTimer) clearTimeout(holdTimer);
      if (holdInterval) clearInterval(holdInterval);
      holdTimer = holdInterval = null;
    }
    window.__selMapClearHold = clearHold; /* A11-077 closeDlg 清除 */
    [['.scroll-up', -1], ['.scroll-down', 1]].forEach(function (cfg) {
      var btn = scroll.querySelector(cfg[0]);
      btn.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        selMapSetTop(selMapState.top + cfg[1]);
        clearHold();
        holdTimer = setTimeout(function () { /* 按住500ms後連續步進 */
          holdInterval = setInterval(function () {
            selMapSetTop(selMapState.top + cfg[1]); }, 50);
        }, 500);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) {
        btn.addEventListener(t, clearHold);
      });
    });
    var track = scroll.querySelector('.scroll-track');
    var thumb = scroll.querySelector('.scroll-thumb');
    track.addEventListener('pointerdown', function (ev) {
      var rect = scroll.getBoundingClientRect();
      var thumbRect = thumb.getBoundingClientRect();
      if (ev.clientY < thumbRect.top)
        selMapSetTop(selMapState.top - 14); /* 頁進上 -14（原版不對稱） */
      else if (ev.clientY > thumbRect.bottom)
        selMapSetTop(selMapState.top + 13); /* 頁進下 +13 */
      ev.preventDefault();
    });
    thumb.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      var rect = scroll.getBoundingClientRect();
      var trackTop = rect.top + rect.height * 0.0786;
      var trackLen = rect.height * 0.8428 - rect.height * 0.0786;
      function move(e2) {
        var ratio = trackLen > 0
          ? (e2.clientY - trackTop) / trackLen : 0;
        selMapSetTop(Math.round(
          Math.max(0, Math.min(1, ratio)) * selMapMaxTop()));
      }
      function up() { /* R24 F6 pointercancel 一併清理 */
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', up);
      }
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', up);
      move(ev);
    });
    var listEl = $('dlg-list');
    listEl.onwheel = function (ev) {
      if (ev.ctrlKey) return; /* R54 Ctrl+滾輪縮放放行 */
      if (!selMapState) { listEl.onwheel = null; return; }
      if (!selMapState) return;
      ev.preventDefault();
      selMapState.wheelAcc += ev.deltaMode === 1 ? ev.deltaY * 50
        : ev.deltaMode === 2 ? ev.deltaY * 750 : ev.deltaY; /* A11-078 */
      while (selMapState.wheelAcc >= 50) {
        selMapState.wheelAcc -= 50;
        selMapSetTop(selMapState.top + 1); /* 滾輪1格1列 */
      }
      while (selMapState.wheelAcc <= -50) {
        selMapState.wheelAcc += 50;
        selMapSetTop(selMapState.top - 1);
      }
    };
  }
  function renderSelMapRows() {
    if (!selMapState) return;
    var rowsBox = $('selmap-rows');
    if (!rowsBox) return;
    var st = selMapState;
    rowsBox.innerHTML = '';
    for (var i = 0; i < 15; i++) {
      (function (i) {
        var idx = st.top + i;
        var e = st.list[idx];
        var row = document.createElement('button');
        row.className = 'selmap-row' + (idx === st.selected ? ' selected-row' : '');
        row.dataset.row = i;
        row.dataset.ctrlId = 1600 + i;
        row.tabIndex = -1; /* SelBar style0x22 不可 Space 選取（F10-M13） */
        row.style.left = (50 / 327 * 100) + '%';
        row.style.top = ((115 + 14 * i) / 418 * 100) + '%';
        row.style.width = (214 / 327 * 100) + '%';
        row.style.height = (15 / 418 * 100) + '%';
        if (!e) { row.disabled = true; rowsBox.appendChild(row); return; }
        var meta = e.map ? MAP_META10[e.map] : null;
        var theme = e.map ? e.map.slice(0, -2) : (e.theme || 'Random');
        var sizeTxt = e.map
          ? ('  ' + meta[1]).slice(-2) + ' X ' + ('  ' + meta[2]).slice(-2)
          : '?? X ??';
        var playerTxt = e.map ? ('  ' + meta[3]).slice(-2) : '??';
        row.setAttribute('aria-label', selMapEntryName(e) + ' ' +
          sizeTxt + ' ' + playerTxt);
        row.innerHTML =
          '<img class="selbar-bg" alt="" ' + imgAttr(
            'extracted/image/Fx/Dialog/BtSelMapSelBar_frames/frame_' +
            (idx === st.selected ? '003' : '000') + '.webp') +
          ' onerror="this.remove()">' +
          '<img class="selmap-icon" alt="" style="left:' + (2 / 214 * 100) +
          '%" ' + imgAttr('extracted/image/Fx/Theme/' + theme +
            '_frames/frame_001.webp') + ' onerror="this.remove()">' +
          '<span class="selmap-name" style="left:' + (15 / 214 * 100) +
          '%;max-width:' + (98 / 214 * 100) + '%">' +
          escHtml(selMapEntryName(e)) + '</span>' +
          '<span class="selmap-size" style="left:' + (115 / 214 * 100) +
          '%">' + sizeTxt + '</span>' +
          '<span class="selmap-players" style="left:' + (190 / 214 * 100) +
          '%">' + playerTxt + '</span>';
        row.addEventListener('click', function () {
          selMapCommand(1600 + i);
        });
        row.addEventListener('dblclick', function () {
          if (!selMapState) return;
          selMapState.selected = st.top + i;
          selMapConfirm();
        });
        rowsBox.appendChild(row);
      })(i);
    }
    /* 排序欄位選取態 + 捲軸 thumb/箭頭停用態 */
    document.querySelectorAll('#dlg-list .selmap-ctrl').forEach(function (b) {
      var id = parseInt(b.dataset.ctrlId, 10);
      var isSort = id >= 1500 && id <= 1502;
      b.classList.toggle('selected', isSort && id === st.sortId);
      var img = b.querySelector('img');
      if (img && isSort) setImgSrc(img, 'extracted/image/' +
        img.dataset.sprite + '_frames/frame_' +
        (id === st.sortId ? '003' : '000') + '.webp');
    });
    var thumb = document.querySelector('#dlg-list .scroll-thumb');
    if (thumb) {
      var maxTop = selMapMaxTop();
      var ratio = maxTop > 0 ? st.top / maxTop : 0;
      thumb.style.top = (7.86 + ratio * (84.28 - 7.86)) + '%';
    }
    [['.scroll-up', st.top <= 0],
     ['.scroll-down', st.top >= selMapMaxTop()]].forEach(function (cfg) {
      var btn = document.querySelector('#dlg-list ' + cfg[0]);
      if (!btn) return;
      btn.classList.toggle('disabled-btn', cfg[1]);
      var img = btn.querySelector('img');
      if (img) setImgSrc(img, 'extracted/image/Cx/Etc/' +
        (cfg[0] === '.scroll-up' ? 'VScroll_BtUp' : 'VScroll_BtDown') +
        '_frames/frame_' + (cfg[1] && assetSet ? '002' : '000') /* R50-A 同上 */ + '.webp');
    });
  }
  function selMapCommand(id) {
    if (!selMapState) return;
    var st = selMapState;
    if (id === 1) { /* OK：無選取無作用 */
      if (st.selected < 0) return;
      selMapConfirm(); return;
    }
    if (id === 2) { closeDlg(); play('button'); return; } /* Cancel 不套用 */
    if (id >= 1500 && id <= 1502) {
      if (id === st.sortId) st.dir = st.dir === 1 ? 0 : 1;
      else { st.sortId = id; st.dir = 1; }
      sortSelMapList(st.list, st.sortId, st.dir);
      /* selected 為列索引，排序後不跟隨地圖（原版行為） */
      play('button'); renderSelMapRows(); syncTouch(); return;
    }
    if (id >= 1600 && id <= 1614) {
      var idx = st.top + (id - 1600);
      if (idx < 0 || idx >= st.list.length) return;
      if (idx === st.selected) { selMapConfirm(); return; }
      st.selected = idx;
      play('button'); renderSelMapRows(); syncTouch();
    }
  }
  function selMapConfirm() {
    if (!selMapState || selMapState.selected < 0) return;
    var e = selMapState.list[selMapState.selected];
    if (!e) return;
    if (e.map) { selectedMap = e.map; mapRandomSel = null; }
    else mapRandomSel = { id: e.id, theme: e.theme };
    closeDlg();
    play('button');
    fillPrep();
  }
  function selMapKeydown(ev) {
    /* Enter/Esc/Tab（F10-M13）；無方向鍵選列（原版） */
    if (ev.code === 'Escape') { ev.preventDefault(); closeDlg(); return; }
    if (ev.code === 'Enter') {
      ev.preventDefault();
      if (selMapState.selected >= 0) selMapConfirm();
      return;
    }
    if (ev.code === 'Tab') {
      ev.preventDefault();
      var btns = Array.prototype.slice.call(document.querySelectorAll(
        '#dlg-list .selmap-ctrl'));
      if (btns.length) {
        var idx = btns.indexOf(document.activeElement);
        btns[(idx + (ev.shiftKey ? -1 : 1) + btns.length) %
          btns.length].focus();
      }
      return;
    }
    if (ev.code !== 'Space') ev.preventDefault();
  }

  /* ===== R47 豎版選地圖下方選單（使用者指定單機/手機擴充，非原版UI）=====
   * 與原版 DlgSelMap 共用 selMapState：點列=選取（同步上方視窗列與
   * 捲動位置），確定/取消走 selMapCommand(1/2) 同原版路徑；
   * 隨機選擇永遠第一列（sortSelMapList 保證），名稱白字（R43）。 */
  var touchSelMapSig47 = '', touchSelMapLastSel47 = -2;
  function isPortrait47() {
    return !!(window.matchMedia &&
      window.matchMedia('(orientation: portrait)').matches);
  }
  /* R59 豎版:主畫面拉最大(舞台放大裁去右側欄),人物列/計時/
   * 能力/道具移到畫面下方橫著排列;橫版/桌機移回原側欄。
   * 手機排列屬 HTML 適配,非原版規則,揭露。 */
  function layoutPortraitPlayers59() {
    var row = $('portrait-players'), panel = $('side-panel');
    if (!row || !panel) return;
    var portrait = window.matchMedia &&
      window.matchMedia('(pointer:coarse) and (orientation:portrait)').matches;
    ['side-players', 'side-time', 'side-abilities', 'side-items'].forEach(function (id) {
      var el = $(id); if (!el) return;
      if (portrait) { if (el.parentNode !== row) row.appendChild(el); }
      else if (el.parentNode !== panel) panel.appendChild(el);
    });
  }
  if (window.matchMedia) {
    var mq59 = window.matchMedia('(pointer:coarse) and (orientation:portrait)');
    if (mq59.addEventListener) mq59.addEventListener('change', layoutPortraitPlayers59);
    window.addEventListener('resize', layoutPortraitPlayers59);
  }
  layoutPortraitPlayers59();
  function hideTouchSelMap47() {
    var menu = $('touch-selmap');
    if (menu) menu.classList.add('hidden');
    touchSelMapSig47 = ''; touchSelMapLastSel47 = -2;
  }
  function touchSelMapRow47(e, idx) {
    var meta = e.map ? MAP_META10[e.map] : null;
    var theme = e.map ? e.map.slice(0, -2) : (e.theme || 'Random');
    var themeZh = langZh17(theme, MAP_THEME_ZH17[theme]) || theme;
    var name, info;
    if (e.map) {
      name = selMapEntryName(e);
      info = themeZh + ' · ' + meta[1] + ' X ' + meta[2] + ' · ' +
        meta[3] + '人';
    } else if (e.id === -1) {
      name = selMapEntryName(e); /* 隨機選擇 */
      info = '全部地圖 · 每次進遊戲隨機';
    } else {
      name = themeZh + '隨機';
      info = themeZh + '主題隨機 · ?? X ?? · ??人';
    }
    return '<button type="button" class="tsm-row" data-idx="' + idx +
      '" aria-label="' + escHtml(name + ' ' + info) + '">' +
      '<img alt="" loading="lazy" decoding="async" ' + imgAttr(
        'extracted/image/Fx/Theme/' + theme + '_frames/frame_001.webp') +
      ' onerror="this.remove()">' +
      '<span class="tsm-main"><span class="tsm-name">' + escHtml(name) +
      '</span><span class="tsm-info">' + escHtml(info) + '</span></span>' +
      '<span class="tsm-check">✓</span></button>';
  }
  function renderTouchSelMap47() {
    var menu = $('touch-selmap');
    if (!menu || !selMapState) return;
    var st = selMapState;
    menu.classList.remove('hidden');
    var sig = st.sortId + '|' + st.dir + '|' + st.list.length + '|' +
      roomMode;
    if (touchSelMapSig47 !== sig) {
      touchSelMapSig47 = sig;
      var sorts = [[1500, '名稱'], [1501, '大小'], [1502, '人數']];
      var head = '<div class="tsm-head">' + sorts.map(function (c) {
        return '<button type="button" class="tsm-sort' +
          (st.sortId === c[0] ? ' selected' : '') + '" data-sort="' + c[0] +
          '" aria-label="依' + c[1] + '排序">' + c[1] +
          (st.sortId === c[0] ? (st.dir ? ' ↑' : ' ↓') : '') +
          '</button>';
      }).join('') + '</div>';
      var rows = st.list.map(touchSelMapRow47).join('');
      menu.innerHTML = head + '<div class="tsm-list" role="listbox" ' +
        'aria-label="地圖清單">' + rows + '</div>' +
        '<div class="tsm-foot">' +
        '<button type="button" class="tsm-cancel" aria-label="取消">取消</button>' +
        '<button type="button" class="tsm-ok" aria-label="確定">確定</button></div>';
      menu.querySelectorAll('.tsm-sort').forEach(function (b) {
        b.addEventListener('click', function () {
          selMapCommand(parseInt(b.dataset.sort, 10)); b.blur();
        });
      });
      menu.querySelector('.tsm-cancel').addEventListener('click', function () {
        selMapCommand(2);
      });
      menu.querySelector('.tsm-ok').addEventListener('click', function () {
        selMapCommand(1);
      });
      var listEl = menu.querySelector('.tsm-list');
      listEl.addEventListener('click', function (ev) {
        var row = ev.target.closest ? ev.target.closest('.tsm-row') : null;
        if (!row || !selMapState) return;
        var idx = parseInt(row.dataset.idx, 10);
        if (idx < 0 || idx >= selMapState.list.length) return;
        selMapState.selected = idx;
        /* 同步上方原版視窗捲動,使選取列在其15列視窗內可見 */
        if (idx < selMapState.top) selMapState.top = idx;
        if (idx > selMapState.top + 14) selMapState.top = idx - 14;
        selMapState.top = Math.max(0,
          Math.min(selMapMaxTop(), selMapState.top));
        play('button'); renderSelMapRows(); syncTouch();
        row.blur();
      });
      touchSelMapLastSel47 = -2; /* 重建後依選取捲入 */
    }
    /* 就地更新選取標示與確定鈕,不重建清單(保留捲動位置) */
    var selChanged = touchSelMapLastSel47 !== st.selected;
    touchSelMapLastSel47 = st.selected;
    menu.querySelectorAll('.tsm-row').forEach(function (row) {
      var on = parseInt(row.dataset.idx, 10) === st.selected;
      row.classList.toggle('selected', on);
      if (on) row.setAttribute('aria-selected', 'true');
      else row.removeAttribute('aria-selected');
    });
    var ok = menu.querySelector('.tsm-ok');
    if (ok) {
      var selName = st.selected >= 0 && st.list[st.selected]
        ? (st.list[st.selected].map
            ? selMapEntryName(st.list[st.selected])
            : st.list[st.selected].id === -1
              ? selMapEntryName(st.list[st.selected])
              : (langZh17(st.list[st.selected].theme,
                  MAP_THEME_ZH17[st.list[st.selected].theme]) ||
                st.list[st.selected].theme) + '隨機')
        : '';
      ok.disabled = !(st.selected >= 0);
      ok.textContent = selName ? '確定·' + selName : '確定';
      ok.setAttribute('aria-label', ok.textContent);
    }
    if (selChanged && st.selected >= 0) {
      var listEl2 = menu.querySelector('.tsm-list');
      var selRow = menu.querySelector(
        '.tsm-row[data-idx="' + st.selected + '"]');
      if (listEl2 && selRow) {
        var lr = listEl2.getBoundingClientRect();
        var rr = selRow.getBoundingClientRect();
        if (rr.top < lr.top || rr.bottom > lr.bottom)
          selRow.scrollIntoView({ block: 'nearest' });
      }
    }
  }
  function selMapTouchDefs(D) {
    var st = selMapState;
    var selName = st && st.selected >= 0
      ? selMapEntryName(st.list[st.selected]) : '未選取';
    function moveSel(delta) {
      if (!selMapState) return;
      var s2 = selMapState;
      if (s2.selected < 0)
        s2.selected = delta > 0 ? s2.top : Math.min(s2.list.length - 1, s2.top + 14);
      else s2.selected = Math.max(0, Math.min(s2.list.length - 1,
        s2.selected + delta));
      if (s2.selected < s2.top) s2.top = s2.selected;
      if (s2.selected > s2.top + 14) s2.top = s2.selected - 14;
      s2.top = Math.max(0, Math.min(selMapMaxTop(), s2.top));
      play('button'); renderSelMapRows(); syncTouch();
    }
    return [
      D('上一列', function () { moveSel(-1); }, 'Cx/Etc/VScroll_BtUp'),
      D('下一列', function () { moveSel(1); }, 'Cx/Etc/VScroll_BtDown'),
      /* A12-044 翻頁同步 selected(移至該頁首列) */
      D('上頁', function () {
        selMapState.top = Math.max(0, selMapState.top - 14);
        selMapState.selected = selMapState.top;
        renderSelMapRows(); syncTouch(); play('button'); },
        'Cx/Etc/VScroll_BtUp'),
      D('下頁', function () {
        selMapState.top = Math.min(selMapMaxTop(), selMapState.top + 13);
        selMapState.selected = selMapState.top;
        renderSelMapRows(); syncTouch(); play('button'); },
        'Cx/Etc/VScroll_BtDown'),
      D('排序名稱' + (st.sortId === 1500 ? (st.dir ? '↑' : '↓') : ''),
        function () { selMapCommand(1500); }, 'Fx/Dialog/BtSelMapName',
        { selected: st.sortId === 1500 }),
      D('排序大小' + (st.sortId === 1501 ? (st.dir ? '↑' : '↓') : ''),
        function () { selMapCommand(1501); }, 'Fx/Dialog/BtSelMapSize',
        { selected: st.sortId === 1501 }),
      D('排序人數' + (st.sortId === 1502 ? (st.dir ? '↑' : '↓') : ''),
        function () { selMapCommand(1502); }, 'Fx/Dialog/BtSelMapPlayer',
        { selected: st.sortId === 1502 }),
      D('確定·' + selName, function () { selMapCommand(1); },
        'Fx/Dialog/BtSelMapOk', { wide: 1, disabled: !(st && st.selected >= 0) }), /* A12-044 未選取停用 */
      D('取消', function () { selMapCommand(2); }, 'Fx/Dialog/BtSelMapCancel')
    ];
  }
  $('btn-sel-map').addEventListener('click', function () {
    openSelMap(); /* BtSelMap 只開對話框，無 shift 上下張（X04） */
  });
  /* Ready/Start 同一控制項換圖（Fx 0x45344d 證實）：先按準備換 Start 圖，再按開始 */
  $('btn-ready').addEventListener('click', function () {
    if (!readyFlag) {
      readyFlag = true;
      var img = $('btn-ready').querySelector('img');
      if (img) { img.dataset.sprite = 'Fx/Prepare/BtStart';
        setImgSrc(img, 'extracted/image/Fx/Prepare/BtStart_frames/frame_000.webp'); }
      play('button'); syncTouch();
    } else {
      if (!loadDone) {
        showDlg('Fx/Dialog/DlgRoomInfo', null,
          TEAM_ERRORS[1]); return; }
      /* 第十二輪: 選定/隨機地圖未載入時由 startLevel 以 DlgWait 載入後開始 */
      if (openEnemyCount() <= 0) { /* A12-038 實際敵人數 */
        showDlg('Fx/Dialog/DlgRoomInfo', null,
          TEAM_ERRORS[3]); return; }
      play('button');
      startLevel();
    }
  });

  function setShopCat(cat, btnId) {
    if ((cat === 'discount' && !shopFlags.discount) ||
        (cat === 'bag' && !shopFlags.bag)) { play('button'); return; }
    if (shopCat !== 'bag' && cat === 'bag') shopPrevCat = shopCat;
    shopCat = cat; shopPage = 0; buyAllArmed = false; clearTimeout(buyAllTimer); cartEmptyArmed = false; shopSelIdx = -1; shopSelKey = null;
    ['btn-shop-cat-item', 'btn-shop-cat-acc', 'btn-shop-cat-emot', 'btn-shop-cat-chacc',
     'btn-shop-cat-discount', 'btn-shop-cat-bag']
      .forEach(function (id) {
        var el = $(id);
        el.classList.toggle('selected', id === btnId);
        var img = el.querySelector('img[data-sprite]');
        if (img) setImgSrc(img, 'extracted/image/' + img.dataset.sprite +
          '_frames/frame_' + (id === btnId ? '003' : '000') + '.webp');
      });
    renderShop(); play('button'); syncTouch();
  }
  $('btn-shop-cat-item').addEventListener('click', function () { setShopCat('item', 'btn-shop-cat-item'); });
  $('btn-shop-cat-acc').addEventListener('click', function () { setShopCat('acc', 'btn-shop-cat-acc'); });
  $('btn-shop-cat-emot').addEventListener('click', function () { setShopCat('emot', 'btn-shop-cat-emot'); });
  $('btn-shop-cat-chacc').addEventListener('click', function () { setShopCat('chacc', 'btn-shop-cat-chacc'); });
  $('btn-shop-cat-discount').addEventListener('click', function () { setShopCat('discount', 'btn-shop-cat-discount'); });
  $('btn-shop-cat-bag').addEventListener('click', function () { setShopCat('bag', 'btn-shop-cat-bag'); });
  $('btn-shop-mine-item').addEventListener('click', function () { if (shopMineCat !== 'item') { shopMineCat = 'item'; equipPage = 0; } play('button'); renderShop(); syncTouch(); });
  $('btn-shop-mine-chacc').addEventListener('click', function () { if (shopMineCat !== 'chacc') { shopMineCat = 'chacc'; equipPage = 0; } play('button'); renderShop(); syncTouch(); });
  $('btn-shop-mine-acc').addEventListener('click', function () { if (shopMineCat !== 'acc') { shopMineCat = 'acc'; equipPage = 0; } play('button'); renderShop(); syncTouch(); });
  $('btn-shop-mine-emot').addEventListener('click', function () { if (shopMineCat !== 'emot') { shopMineCat = 'emot'; equipPage = 0; } play('button'); renderShop(); syncTouch(); });
  $('btn-shop-left').addEventListener('click', function () {
    shopPage = Math.max(0, shopPage - 1); shopSelIdx = -1; shopSelKey = null; renderShop(); play('button');
  });
  $('btn-shop-right').addEventListener('click', function () {
    shopPage = Math.min(shopPageCount - 1, shopPage + 1); shopSelIdx = -1; shopSelKey = null;
    renderShop(); play('button');
  });

  function cycleShopChar(step) {
    /* R27 SetBomberIdx 0x45bce0 mod8:商店換角只循環C00-C07 */
    var chars = ['Character/C00','Character/C01','Character/C02','Character/C03',
      'Character/C04','Character/C05','Character/C06','Character/C07'];
    if (!chars.length) return;
    var i = chars.indexOf(selectedChar);
    selectedChar = chars[(i + step + chars.length) % chars.length];
    /* R50-A push:點擊只換角(Fx0x465fb5),按鈕幀由hover/press通用機制,放開003離開000 */
    var sb = $('btn-shop-selbomber');
    if (sb) { sb.classList.remove('selected');
      var sbImg = sb.querySelector('img[data-sprite]');
      if (sbImg) setImgSrc(sbImg, 'extracted/image/Fx/Prepare/BtSelBomber_frames/frame_003.webp'); }
    renderShop(); play('button'); syncTouch();
  }
  /* 舞台左右箭頭為 inventory 翻頁（5150/5151）；換角色用 BtSelBomber 大按鈕 */
  $('btn-shop-char-left').addEventListener('click', function () {
    equipPage = Math.max(0, equipPage - 1); renderShop(); play('button'); });
  $('btn-shop-char-right').addEventListener('click', function () {
    equipPage++; renderShop(); play('button'); });
  $('btn-shop-buyall').addEventListener('click', function () {
    /* R28 BuyAll收預覽造型入籃(0x461120):去重、已持有剔除、種數>=10擋、不扣款 */
    var keys = Object.keys(shopPreview).map(function (c) { return shopPreview[c]; })
      .filter(Boolean).filter(function (k, i, a) { return a.indexOf(k) === i; })
      .filter(function (k) { return (shopState.inv[k] || 0) < 1 && !cartCount(k); });
    play('button');
    if (!keys.length) { renderShop(); return; }
    if (shopCartKinds() + keys.length >= 10 && shopCartKinds() + keys.length > 10) { renderShop(); return; }
    if (shopCartKinds() + keys.length > 10) { renderShop(); return; }
    keys.forEach(function (k) { var g = shopGoodByKey(k); if (g) {
      var cat46 = Object.keys(shopPreview).filter(function(c){return shopPreview[c]===k;})[0];
      shopAddCart(Object.assign({}, g, { cur: shopPreviewCur46[cat46] || g.cur })); } });
    setShopCat('bag', 'btn-shop-cat-bag'); syncTouch();
  });
  $('btn-game-exit').addEventListener('click', function () {
    play('button');
    /* 未結算離開：退回商店道具（第四輪修 M9） */
    if (shopInvBackup) {
      /* 只退未消耗差額（CODE_AUDIT6 M12）：以玩家現持有量為準 */
      Object.keys(shopInvBackup).forEach(function (k) {
        var left = player ? Math.min(shopInvBackup[k], player[k] || 0) : 0;
        shopState.inv[k] = (shopState.inv[k] || 0) + left;
      });
      shopInvBackup = null;
    }
    shopSave29(); /* R39 離開退道具立即保存 */
    state = 'menu'; clearInputState();
    $('overlay').classList.add('hidden'); show('screen-room'); syncTouch();
  });
  $('btn-game-shop').addEventListener('click', function () {
    /* 原版遊戲商店派發無狀態 guard（EVIDENCE6 F6-18）；暫停/結算可進商店，
     * 遊戲進行中不中斷對局（單機限制，報告揭露） */
    if (state === 'playing') { play('button'); return; }
    play('button'); prepReturn = false;
    shopReturnState = (state === 'paused' || state === 'over') ? state : null; /* A12-061 */
    if (!shopReturnState) { state = 'menu'; clearInputState(); }
    $('overlay').classList.add('hidden'); renderShop(); show('screen-shop');
  });
  var prepWhisper = $('btn-prep-whisper');
  if (prepWhisper) prepWhisper.addEventListener('click', function () {
    /* BtWhisper (400,532) id9876 EVIDENCE9；單機無伺服器，誠實停用送出 */
    showDlg('Fx/Dialog/DlgWhisper', [
      { sprite: 'Fx/Dialog/BtWhisperOk', label: '送出', disabled: true,
        has004: 1, x: 66, y: 112, w: 101, h: 33, fn: function () {} },
      asset12Disabled('Fx/Dialog/BtWhisperSend', '送出'),
      { sprite: 'Fx/Dialog/BtWhisperCancel', label: '取消', has004: 1,
        x: 176, y: 112, w: 101, h: 33, fn: closeDlg }
    ], '', '',
    [{ x: 153, y: 82, w: 80, h: 12, id: 'whisper-edit',
       label: '密語對象', maxlength: 12 }]); /* DlgWhisper 編輯欄證實 */
  });
  var prepOpenClose = $('btn-prep-openclose');
  if (prepOpenClose) prepOpenClose.addEventListener('click', function () {
    /* Prepare Open/Close (684,32) id3502：切換目前座位游標開關 */
    var seats = document.querySelectorAll('.prep-seat');
    if (seats[seatCursor]) seats[seatCursor].click();
    play('button');
  });
  $('btn-prep-shop').addEventListener('click', function () {
    play('button'); prepReturn = true; renderShop(); show('screen-shop');
  });


  /* ===== 第十一輪新模組（EVIDENCE11_MECH） ===== */
  /* Level effector：Rotate000 240/Twinkle000-007 448/LevelIcons 46=734幀。
   * setter 0x42e950/0x42eaa0、step 公式、update 0x42e3e0、draw 0x42e5a0 證實；
   * 原版觸發在 DlgUserInfo 套用使用者資料（encrypted int），單機 level 來源
   * 為模擬（勝場推算），報告標明。 */
  var LEVEL_ROTATE = ['Level/Rotate000'];
  var LEVEL_TWINKLE = ['Level/Twinkle000','Level/Twinkle001','Level/Twinkle002',
    'Level/Twinkle003','Level/Twinkle004','Level/Twinkle005','Level/Twinkle006',
    'Level/Twinkle007'];
  var LEVEL_TWINKLE_FRAMES = [4,4,70,90,60,60,80,80];
  function levelStep(n, twinkle) {
    if (twinkle) return n % 10 === 0
      ? { mode: 1, step: n / 10 } : { mode: 0, step: Math.floor(n / 2) };
    return n % 30 === 0
      ? { mode: 1, step: Math.floor(Math.floor(n / 3) / 5) }
      : { mode: 0, step: Math.floor(n / 2) };
  }
  var levelFx = { rotateIdx: -1, twinkleIdx: -1, frame: 0, sub: 0,
    duration: 4, repeat: 2, cooldown: 0, total: 0, level: 1 };
  function setLevelRotate(idx) { /* 0x42e950，-1 清除 */
    levelFx.rotateIdx = idx; levelFxReset();
  }
  function setLevelTwinkle(idx) { /* 0x42eaa0，-1 清除 */
    levelFx.twinkleIdx = idx; levelFxReset();
  }
  function levelFxReset() {
    var steps = [];
    if (levelFx.rotateIdx >= 0) steps.push(levelStep(240, false).step);
    if (levelFx.twinkleIdx >= 0)
      steps.push(levelStep(LEVEL_TWINKLE_FRAMES[levelFx.twinkleIdx], true).step);
    levelFx.total = steps.length ? Math.min.apply(null, steps) : 0;
    levelFx.frame = 0; levelFx.sub = 0; levelFx.repeat = 2; levelFx.cooldown = 0;
  }
  function levelFxUpdate() { /* 0x42e3e0 語意：回傳碼 0/2/3/4 */
    if (levelFx.total <= 1) return 0;
    if (levelFx.cooldown > 0) { levelFx.cooldown--; return 0; }
    levelFx.sub++;
    if (levelFx.sub < levelFx.duration) return 4;
    levelFx.sub = 0; levelFx.frame++;
    if (levelFx.frame >= levelFx.total) {
      levelFx.frame = 0; levelFx.repeat--;
      if (levelFx.repeat <= 0) {
        levelFx.repeat = 2;
        levelFx.cooldown = Math.floor(Math.random() * 31) + 60;
        return 2;
      }
      return 2;
    }
    return 3;
  }
  function levelIconFrames(level) {
    /* A12-060 證實(EVIDENCE12 §1.1, drawer 0x42e2c0): level 夾限1..450,
     * n=level-1, a=n%3, b=(n/3)%5, c=(n/15)%15, d=n/225, base=23d;
     * frames=[base+b+3, base+a, base+c+8](46幀恰好用滿) */
    var n = Math.max(1, Math.min(450, level)) - 1;
    var a = n % 3, b = Math.floor(n / 3) % 5,
        c = Math.floor(n / 15) % 15, d = Math.floor(n / 225);
    return [23 * d + b + 3, 23 * d + a, 23 * d + c + 8];
  }
  function levelEffectorFields(level) {
    /* EVIDENCE12 §1.2 effector 表欄位: +0/+4/+8 同上三幀,
     * +0xc=d(mode0), +0x10=5*(3d+c%3)+((n/45)%5)(mode1 rotate),
     * +0x14=5d+((n/45)%5)(mode1 twinkle) */
    var n = Math.max(1, Math.min(450, level)) - 1;
    var c = Math.floor(n / 15) % 15, d = Math.floor(n / 225);
    return { icons: levelIconFrames(level), mode0: d,
      rotate1: 5 * (3 * d + (c % 3)) + (Math.floor(n / 45) % 5),
      twinkle1: 5 * d + (Math.floor(n / 45) % 5) };
  }
  function drawLevelFx(container, level) {
    if (!container) return;
    levelFx.level = Math.max(1, Math.min(450, level));
    var icons = levelIconFrames(levelFx.level).map(function (f) {
      return '<img alt="" ' + imgAttr('extracted/image/Cx/Etc/LevelIcons_frames/frame_' +
        pad(f) + '.webp') + ' onerror="this.remove()">';
    }).join('');
    /* A12-060 draw 0x42e5a0: 先畫欄位+0/+4; cooldown 非零畫 +8 frame;
     * cooldown 為零畫 Rotate(mode0欄位d/mode1欄位+0x10, frame=欄位*step
     * +frameCounter)與 Twinkle(mode0 d/mode1 +0x14) */
    var lf = levelEffectorFields(levelFx.level);
    icons = [lf.icons[0], lf.icons[1]].concat(
      levelFx.cooldown > 0 ? [lf.icons[2]] : []).map(function (f) {
      return '<img alt="" ' + imgAttr('extracted/image/Cx/Etc/LevelIcons_frames/frame_' +
        pad(f) + '.webp') + ' onerror="this.remove()">';
    }).join('');
    var rot = '', twi = '';
    if (levelFx.cooldown === 0 && levelFx.rotateIdx >= 0) {
      var rStep = levelStep(240, false).step;
      var rField = levelStep(240, false).mode === 1 ? lf.rotate1 : lf.mode0;
      var rFrame = rField * rStep + levelFx.frame;
      rot = '<img class="level-rotate" alt="" ' + imgAttr('extracted/image/Fx/' +
        LEVEL_ROTATE[levelFx.rotateIdx] + '_frames/frame_' +
        pad(Math.min(239, rFrame)) + '.webp') + ' onerror="this.remove()">';
    }
    if (levelFx.cooldown === 0 && levelFx.twinkleIdx >= 0) {
      var tN = LEVEL_TWINKLE_FRAMES[levelFx.twinkleIdx];
      var tStep = levelStep(tN, true).step;
      var tField = levelStep(tN, true).mode === 1 ? lf.twinkle1 : lf.mode0;
      var tFrame = Math.min(tN - 1, tField * tStep + levelFx.frame);
      twi = '<img class="level-twinkle" alt="" ' + imgAttr('extracted/image/Fx/' +
        LEVEL_TWINKLE[levelFx.twinkleIdx] + '_frames/frame_' +
        pad(tFrame) + '.webp') + ' onerror="this.remove()">';
    }
    container.innerHTML = '<span class="level-icons">' + icons + '</span>' +
      rot + twi;
    fixImgs(container);
  }
  var levelFxTimer = null;
  /* ===== 第十二輪素材接線對話框(ASSETS12 107組) ===== */
  function showMultiServerDlg() {
    showDlg('Cx/Dialog/DlgWait', [
      asset12Disabled('Cx/MultiServer/BtJoin', '加入'),
      { sprite: 'Cx/MultiServer/BtExit', label: '離開', has004: 1, fn: closeDlg },
      asset12Disabled('Cx/StageChannel/BtLeft', '上一頁'),
      asset12Disabled('Cx/StageChannel/BtRight', '下一頁')
    ], '',
      
      
      '');
  }
  function showNexonClubDlg() {
    showDlg('Cx/Dialog/DlgNexonClub', [
      { sprite: 'Cx/Dialog/BtLoginOk', label: '確定', has004: 1, fn: closeDlg }
    ], '',
      
      '');
  }
  function showChannelDownloadDlg() {
    showDlg('Cx/Dialog/DlgWebNotice', [
      asset12Disabled('Cx/Etc/BtWebExit', '離開網頁'),
      { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1, fn: closeDlg }
    ], '',
      
      '');
  }
  function showWebDlg() {
    showDlg('Cx/Dialog/DlgWebNotice', [
      asset12Disabled('Cx/Etc/BtWebExit', '離開網頁'),
      { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1, fn: closeDlg }
    ], '',
      
      
      
      '');
  }
  function showFriendDlg() {
    showDlg('Fx/Dialog/DlgFriendList', [
      asset12Disabled('Fx/Dialog/BtFriend00', '好友'),
      asset12Disabled('Fx/Dialog/BtFriend01', '好友名單'),
      asset12Disabled('Fx/Dialog/Bt_add', '加入好友'),
      asset12Disabled('Fx/Dialog/Bt_RefusalList', '名單'),
      asset12Disabled('Fx/Dialog/Popup_ListDelete', '刪除名單'),
      { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1, fn: closeDlg }
    ], '',
      
      '');
  }
  function showGuildDlg() {
    showDlg('Fx/Dialog/DlgRoomInfo', [
      { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1, fn: closeDlg }
    ], '',
      
      
      
      '');
  }
  function showLobbyOnlineDlg(kind) {
    if (kind === 'ranking') {
      showDlg('Fx/Dialog/DlgUserinfoLadder', [
        asset12Disabled('Fx/Channel/BtRanking', '排名'),
        { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1, fn: closeDlg }
      ], '',
        
        
        
        '');
    } else if (kind === 'waitroom') {
      showDlg('Fx/Dialog/DlgRoomInfo12', [
        asset12Disabled('Fx/Channel/BtWaitRoom', '等待室'),
        { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1, fn: closeDlg }
      ], '',
        '');
    } else {
      showDlg('Fx/Dialog/DlgWhisper', [
        asset12Disabled('Fx/Channel/BtMessage', '訊息'),
        asset12Disabled('Fx/Dialog/Bt_Crazymini', 'CrazyMini'),
        { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1, fn: closeDlg }
      ], '',
        '');
    }
  }
  function showPracticeNoticeDlg() {
    showDlg('Fx/Dialog/DlgPracticeNotice', [
      { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1, fn: closeDlg }
    ], '',
      
      '');
  }
  function showUserInfoDlg() {
    /* DlgUserInfo 底圖回加（DLG9 有字串引用）；Level 觸發單機模擬：
     * level=1+wins*3 夾限450，Rotate/Twinkle index 由 level 推算 */
    var level = playerLevel48();
    setLevelRotate(0);
    setLevelTwinkle(level % 8);
    showDlg('Fx/Dialog/DlgUserInfo', [
      asset12Disabled('Fx/Dialog/BtUserinfotab0', '分頁一'),
      asset12Disabled('Fx/Dialog/BtUserinfotab1', '分頁二'),
      asset12Disabled('Fx/Dialog/BtUserinforResult', '結果'),
      asset12Disabled('Fx/Dialog/BtUserinforLadder', 'Ladder'),
      asset12Disabled('Fx/Dialog/BtUserinforPrivate', '個人'),
      asset12Disabled('Fx/Dialog/BtMyInfoModify', '修改資料'),
      asset12Disabled('Fx/Dialog/Bt_InfoChange', '變更'),
      asset12Disabled('Fx/Dialog/Bt_InfoSearch', '查詢'),
      asset12Disabled('Fx/Dialog/Bt_InfoWhisper', '密語'),
      asset12Disabled('Fx/Dialog/Bt_infoAdjust', '調整'),
      asset12Disabled('Fx/Dialog/BtShopInfoPresent', '贈送'),
      { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1, fn: function () {
          if (levelFxTimer) { clearInterval(levelFxTimer); levelFxTimer = null; }
          closeDlg(); } }
    ], '等級 ' + level, ''); /* R25 level-fx疊圖移除 */
    var box = $('level-fx-box');
    if (box) drawLevelFx(box, level);
    if (levelFxTimer) clearInterval(levelFxTimer);
    levelFxTimer = setInterval(function () {
      if (!dlgOpen) { clearInterval(levelFxTimer); levelFxTimer = null; return; }
      levelFxUpdate(); drawLevelFx($('level-fx-box'), level);
    }, 90);
  }
  function showHelpDlg() {
    /* DlgHelp BtClose(121,332) 證實；文字區(51,94)222x222 ID4567 */
    showDlg('Cx/Dialog/DlgHelp', [
      { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1,
        x: 121, y: 332, w: 101, h: 33, fn: closeDlg }, /* R52-A34 BtClose原生101x33 */
      { sprite: 'Cx/Etc/BtWebExit', label: '網頁功能', has004: 1,
        fn: function () { showWebDlg(); } }
    ], '', /* R23 H 操作說明句無原版證據移除 */
      '');
  }
  function showKeyMapDlg() {
    /* DlgKeyMap BtClose(150,264) ID2000 證實 */
    showDlg('Fx/Dialog/DlgKeyMap', [
      asset12Disabled('Fx/Dialog/Bt_MacroSetUp', '巨集設定'),
      { sprite: 'Cx/Dialog/BtClose', label: '關閉', has004: 1,
        x: 150, y: 264, w: 101, h: 33, fn: closeDlg } /* R52-A35 BtClose原生101x33 */
    ], '', /* R23 H */
      
      '');
  }
  function showNoticeDlg(text) {
    /* DlgNotice/BtNoticeClose 回加（DLG9 有字串引用） */
    showDlg('Cx/Dialog/DlgNotice', [
      { sprite: 'Cx/Dialog/BtNoticeClose', label: '關閉', has004: 1, x: 128, y: 160, w: 87, h: 26, fn: closeDlg } /* R50-A 原座標(128,160)Fx0x471b7e/CA0x41041e,原生87x26 */
    ], text);
  }
  /* WhisperLog 16幀：Arrow/Bottom/Middle/Top 各4；Init 0x438780；
   * 大廳 layout 表 0x574330、準備 0x5745b0 座標數值證實；
   * ID Arrow8000/Item1-7 8010-8070；Arrow 切換7項目，點擊設密語對象 */
  var WHISPER_LAYOUT_ROOM = [42,567,74,12,116,561,0,0,0,0,0,0,0,0,33,538,33,518,33,498,33,478,33,458,33,438,33,417,42,542,42,522,42,502,42,482,42,462,42,442,42,422];
  var WHISPER_LAYOUT_PREP = [38,540,74,12,112,534,0,0,0,0,0,0,0,0,29,511,29,491,29,471,29,451,29,431,29,411,29,390,38,515,38,495,38,475,38,455,38,435,38,415,38,395];
  var whisperNames = [], whisperOpen = { room: false, prep: false };
  function renderWhisperLog(which) {
    var box = $(which === 'room' ? 'whisper-log-room' : 'whisper-log-prep');
    if (!box) return;
    var L = which === 'room' ? WHISPER_LAYOUT_ROOM : WHISPER_LAYOUT_PREP;
    box.innerHTML = '';
    var arrow = document.createElement('button');
    arrow.className = 'whisper-arrow';
    arrow.setAttribute('aria-label', '密語紀錄');
    arrow.style.left = (L[0] / 8) + '%'; arrow.style.top = (L[1] / 6) + '%';
    arrow.innerHTML = '<img alt="" ' + imgAttr('extracted/image/Fx/WhisperLog/BtWhisperLogArrow_frames/frame_000.webp') + ' onerror="this.remove()">';
    arrow.addEventListener('click', function () {
      whisperOpen[which] = !whisperOpen[which];
      renderWhisperLog(which); play('button');
    });
    box.appendChild(arrow);
    if (!whisperOpen[which]) { fixImgs(box); return; }
    var sprites = ['BtWhisperLogBottom','BtWhisperLogMiddle','BtWhisperLogMiddle',
      'BtWhisperLogMiddle','BtWhisperLogMiddle','BtWhisperLogMiddle','BtWhisperLogTop'];
    for (var i = 0; i < 7; i++) {
      (function (i) {
        var name = whisperNames[i] || '';
        var item = document.createElement('button');
        item.className = 'whisper-item';
        item.disabled = !name; /* 僅文字非空項目 enable（證實） */
        item.setAttribute('aria-label', name ? '密語 ' + name : '空紀錄');
        item.style.left = (L[14 + i * 2] / 8) + '%';
        item.style.top = (L[15 + i * 2] / 6) + '%';
        /* R52-A20/A21 WhisperLog原生高: Bottom23/Middle21/Top22 */
        item.style.height = ((i === 0 ? 23 : i === 6 ? 22 : 21) / 8) + 'cqw';
        item.innerHTML = '<img alt="" ' + imgAttr('extracted/image/Fx/WhisperLog/' +
          sprites[i] + '_frames/frame_000.webp') + ' onerror="this.remove()">' +
          '<span>' + escHtml(name) + '</span>';
        item.addEventListener('click', function () {
          var input = document.querySelector(
            which === 'room' ? '#room-chat' : '#prep-chat');
          if (input) { input.value = '/w ' + name + ' '; input.focus(); }
          play('button');
        });
        box.appendChild(item);
      })(i);
    }
    fixImgs(box);
  }
  /* Airplane1 8幀：packet 0xab->0x444f80->0x4995d0，duration 5 tick/幀；
   * 單機無封包，觸發為模擬（結算勝利時飛過），報告標明 */
  var airplaneFx = null;
  function spawnAirplane() {
    airplaneFx = { frame: 0, tick: 0, x: -180 };
  }
  function drawAirplane(ctx2) {
    if (!airplaneFx) return;
    var nowMs = performance.now();
    if (!airplaneFx.t0) airplaneFx.t0 = nowMs;
    var el = (nowMs - airplaneFx.t0) / 1000; /* R14 dt-based，不綁幀率 */
    airplaneFx.frame = Math.floor(el / (5 * 0.03)) % 8;
    airplaneFx.x = -180 + el * 240;
    var img = frameImage('Bonus/Airplane1', airplaneFx.frame);
    if (img && img.complete && img.naturalWidth)
      ctx2.drawImage(img, airplaneFx.x, 30);
    if (airplaneFx.x > 820) airplaneFx = null;
  }
  /* Ladder loading 6幀：CLadderLoading 載入證實；單機觸發模擬（Ladder 圖開始） */
  function showLadderLoading(done) {
    showDlg('Cx/Dialog/DlgWait', [
      { sprite: 'Cx/Dialog/BtClose', label: '取消', has004: 1, fn: closeDlg }
    ], '', ''); /* R25 Ladder三圖疊等待面板移除 */
    setTimeout(function () { var t=$('dlg-text'); if (dlgOpen && t && /Ladder/.test(t.textContent)) closeDlg(); if (done) done(); }, 600);
  }
  var btnMyInfo = $('btn-myinfo');
  if (btnMyInfo) btnMyInfo.addEventListener('click', function () {
    play('button'); showUserInfoDlg();
  });
  var btnWhisper = $('btn-whisper');
  if (btnWhisper) btnWhisper.addEventListener('click', function () {
    whisperOpen.room = !whisperOpen.room;
    renderWhisperLog('room'); play('button');
  });
  renderWhisperLog('room'); renderWhisperLog('prep');
  /* 聊天送出紀錄密語對象（/w 名稱）供 WhisperLog 項目 */
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter') return;
    var v = ev.target && ev.target.value;
    if (typeof v === 'string' && v.indexOf('/w ') === 0) {
      var nm = v.slice(3).trim().split(/\s+/)[0];
      if (nm && whisperNames.indexOf(nm) < 0) {
        whisperNames.unshift(nm); whisperNames = whisperNames.slice(0, 7);
        renderWhisperLog('room'); renderWhisperLog('prep');
      }
    }
  }, true);

  /* 自動化測試掛鉤（非原版，僅供本輪驗證；正式版保留揭露） */
  /* A12-070 測試掛鉤只在 localhost/?test=1 暴露,正式空間不暴露 */
  if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) ||
      /[?&]test=1/.test(location.search)) window.__bnbTest = {
    get state() { return state; }, get screen() { return screen; },
    get maps() { return maps; }, get entities() { return entities; },
    get player() { return player; }, get balloons() { return balloons; },
    get splashes() { return splashes; }, get items() { return items; },
    get grid() { return grid; }, get objectDefs() { return objectDefs; },
    startLevel: startLevel, placeBalloon: placeBalloon, explode: explode,
    splashTiles: splashTiles, trapEntity: trapEntity, killEntity: killEntity,
    update: update, show: show, fillPrep: fillPrep, renderShop: renderShop,
    setTimeLeft: function (v) { timeLeft = v; },
    get elapsed() { return elapsed; },
    set elapsed(v) { elapsed = v; }, /* R15 測試掛鉤 */
    get world() { return world; },
    get spectateMode() { return spectateMode; },
    get aiLevels() { return aiLevels; },
    set difficulty(v) { difficulty = v; },
    useTool: useTool, detonateRemote: detonateRemote, useItem: useItem, blockedAt: blockedAt, gridAt: gridAt, ghostMove: ghostMove,
    passFlagsAt: passFlagsAt, d2At: d2At, passStepOk49: passStepOk49,
    movableAt50: movableAt50, convDirAt50: convDirAt50,
    teleportAt50: teleportAt50,
    get movableBoxes50() { return movableBoxes50; },
    get bats49() { return bats49; },
    get hiddenItems() { return hiddenItems; }, get mapData() { return mapData; },
    throwBalloon: throwBalloon, placeOrThrow75: placeOrThrow75, placeBalloon: placeBalloon, moveEntity: moveEntity, pickup: pickup,
    get items2() { return items; }, get hazards() { return hazards; },
    renderShop2: renderShop,
    assetExists: assetExists, frameImage: frameImage,
    get selectedMap() { return selectedMap; },
    set selectedMap(v) { selectedMap = v; },
    get selectedChar() { return selectedChar; },
    set selectedChar(v) { selectedChar = v; },
    get enemyCountSetting() { return enemyCountSetting; },
    set enemyCountSetting(v) { enemyCountSetting = v; },
    get mode() { return mode; }, set mode(v) { mode = v; },
    get difficulty() { return difficulty; },
    get shopState() { return shopState; },
    get effects() { return effects; },
    pickMapItem: pickMapItem, togglePause: togglePause,
    endRound: endRound, applyChannelDefaults: applyChannelDefaults,
    selectChannel: selectChannel, setLoginMode: setLoginMode,
    syncTouch: syncTouch, setShopCat: setShopCat, openSelMap: openSelMap, startBgm: startBgm, playSound: play, soundMap: SOUND_MAP,
    selMapCommand: selMapCommand, mapPoolNames: mapPoolNames, renderTouchSelMap47: renderTouchSelMap47, isPortrait47: isPortrait47,
    practicePoolNames: practicePoolNames, buildSelMapList: buildSelMapList,
    sortSelMapList: sortSelMapList, selMapComparator: selMapComparator,
    get selMapState() { return selMapState; },
    get mapRandomSel() { return mapRandomSel; },
    set mapRandomSel(v) { mapRandomSel = v; }, /* R49 測試固定地圖 */
    get roomOrder() { return roomNamesOrdered(); },
    get shopCat() { return shopCat; },
    get shopFlags() { return shopFlags; },
    get dlgOpen() { return dlgOpen; }, closeDlg: closeDlg,
    get loadDone() { return loadDone; }, get loadError() { return loadError; },
    get assetPrefix() { return ASSET_PREFIX; }, get build() { return window.__bnbBuild; },
    ensureMap: ensureMap, existingMapNames: existingMapNames,
    showUserInfoDlg: showUserInfoDlg, showNoticeDlg: showNoticeDlg,
    renderWhisperLog: renderWhisperLog, spawnAirplane: spawnAirplane,
    setLevelRotate: setLevelRotate, setLevelTwinkle: setLevelTwinkle,
    levelStep: levelStep, get levelFx() { return levelFx; },
    showLadderLoading: showLadderLoading,
    levelIconFrames: levelIconFrames, levelEffectorFields: levelEffectorFields,
    showMultiServerDlg: showMultiServerDlg, showFriendDlg: showFriendDlg,
    showGuildDlg: showGuildDlg, showLobbyOnlineDlg: showLobbyOnlineDlg,
    showWebDlg: showWebDlg, drawRandomMap: drawRandomMap,
    get chanSelRow() { return chanSelRow; },
    get drawnRandomMap() { return drawnRandomMap; },
    get roomMode() { return roomMode; }, set roomMode(v) { roomMode = v; },
    get mapName() { return mapName; }, openEnemyCount: openEnemyCount,
    get wins74() { return wins; }, get kills74() { return kills; },
    get level74() { return playerLevel48(); }, saveRank74: saveRank48,
    get teamSel() { return teamSel; }, set teamSel(v) { teamSel = v; },
    teamColorIdx: teamColorIdx, get aiTeam() { return aiTeam; }, aiTeamOf: aiTeamOf, get aiColor() { return aiColor; }, aiColorOf: aiColorOf, equippedGood: equippedGood,
    get audio() { return { muted: muted, bgmMuted: bgmMuted, bgmPath: bgmPath,
      bgmSrc: bgm ? bgm.src : '', bgmPaused: bgm ? bgm.paused : null,
      bgmTime: bgm ? bgm.currentTime : 0, sounds: Object.keys(sounds).length,
      assetPrefix: ASSET_PREFIX }; } }; /* R35 音訊診斷 */
})();
