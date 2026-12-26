'use strict';
/*
 * 敵人 AI（第十九輪；第十五輪依 EVIDENCE15 逐函數解碼套用，第十八輪修原地抖動）
 * ------------------------------------------------------------------
 * 證實（Fx CGameAI/CAIPlayerData）：30ms tick 決策、啟動延遲 >2300ms、
 * 危險格絕對時刻（放置+2800ms，伺服器引信強推定）、火焰到期
 * 爆炸+(power+20)*30ms、移動估時 1200/speed ms/格、危險檢查三式、
 * 評分（-5dist×2 次 BFS、被困敵 (40-dist)*20、道具 -500/-300/
 * max(0,v-10dist)、箱鄰 +250、危險 -100+(2800-剩餘ms)/3、封閉
 * -1000/-300/-100、敵封鎖 -400）、最佳格全掃描初值 -1000 嚴格大於、
 * 狀態只寫 1/3（2/4 死分支）、放球候選 edi 式與逃生硬門檻、攻擊
 * 600/800ms 與 720-200dist/speed、追擊 850-dist*coeff/speed、逃生
 * BFS 模擬放球、被困 state34 兩表時間差、道具價值全表、等級
 * setter 0x49eda0 跳表精確映射 1→欄位3(全800)／16→2(全1)／
 * 31→1(查表)／46→0(查表)／其餘值 no-op 保留建構子 0(查表)
 * （R40 靜態核對跳表 0x49ee0c 與索引表 0x49ee20；只影響道具
 * 價值，+0x3460 旗標只寫未見讀取、不接線）、動作碼 0左1上2右
 * 3下4放球5道具、跟隨容差 |dx|<9、-14<dy<4、方向死區 ±6/-8..+4。
 * 推定／單機自設（不宣稱原版）：flag bit 與 HTML grid(0空/1牆/2箱)
 * 對應、封閉長 counter 初值（以射線長近似）、+0x3c 狀態碼對應
 * （trapped→34）、難度三檔與 aggression/caution（原版無對應欄位，
 * 死參數不接線，R40）、
 * 救援/戳泡優先序、丟球/踢球/用道具情境觸發、觀戰互獵、無最佳格
 * 時巡邏、被困逾時前自救 fallback、遙控球危險以 2800ms 保守估計、
 * 滑動球終點危險、hazard 秒數。畫面不加非原版標籤。
 */
window.EnemyAI = (function () {
  /* R46 原版方向序 上/左/下/右（方向表 0x54f3ac 原始值) */
  var DIRS = [
    { name: 'up', dx: 0, dy: -1, code: 1 }, /* R47 動作碼0左1上2右3下 */
    { name: 'left', dx: -1, dy: 0, code: 0 },
    { name: 'down', dx: 0, dy: 1, code: 3 },
    { name: 'right', dx: 1, dy: 0, code: 2 }
  ];
  var DIR_BY_NAME = { up: DIRS[0], left: DIRS[1], down: DIRS[2], right: DIRS[3] };
  var OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };
  var CONSTANTS = {
    tickMs: 30, startDelayMs: 2300, fuseMs: 2800, chainDelayMs: 0 /* R46 連鎖無額外80ms */,
    bestInit: -1000, attackWindowMs: 600, attackFarMs: 800,
    trappedFlameMs: 200, trappedDangerMs: 1000
  };

  function num(v, def) { var n = Number(v); return isFinite(n) ? n : def; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function key(x, y) { return x + ',' + y; }
  function cols(world) { return Math.max(1, num(world && world.COLS, 15) | 0); }
  function rows(world) { return Math.max(1, num(world && world.ROWS, 13) | 0); }
  function gridAt(world, x, y) {
    if (!world || typeof world.gridAt !== 'function') return 1;
    if (x < 0 || y < 0 || x >= cols(world) || y >= rows(world)) return 1;
    var g = world.gridAt(x, y);
    return isFinite(g) ? g : 1;
  }
  function tileOf(world, e) {
    if (world && typeof world.tileOf === 'function' && e) {
      var t = world.tileOf(e);
      if (t && isFinite(t.x) && isFinite(t.y)) return { x: t.x | 0, y: t.y | 0 };
    }
    if (e && isFinite(e.gx) && isFinite(e.gy)) return { x: e.gx | 0, y: e.gy | 0 };
    if (e && isFinite(e.x) && isFinite(e.y))
      return { x: Math.floor(e.x / 40), y: Math.floor(e.y / 40) };
    return { x: 0, y: 0 };
  }
  function balloonAt(world, x, y) {
    if (world && typeof world.balloonAt === 'function') return world.balloonAt(x, y);
    var list = (world && world.balloons) || [];
    for (var i = 0; i < list.length; i++)
      if (list[i].gx === x && list[i].gy === y && !(list[i].airT > 0)) return list[i];
    return null;
  }
  function balloonCount(world, bot) {
    if (world && typeof world.balloonCount === 'function')
      return Math.max(0, num(world.balloonCount(bot), 0));
    return ((world && world.balloons) || []).filter(function (b) {
      return b.owner === bot; }).length;
  }
  function speedOf(e) { return clamp(num(e && (e.aiInitSpeedLv!==undefined?e.aiInitSpeedLv:e.speedLv), 5), 1, 30); } /* R46 AI讀初始屬性欄位 */
  function powerOf(e) { return clamp(num(e && (e.aiInitPower!==undefined?e.aiInitPower:e.power), 1) | 0, 1, 15); }
  function bombOf(e) { return clamp(num(e && (e.aiInitBombs!==undefined?e.aiInitBombs:e.maxBalloons), 1) | 0, 0, 20); }
  function moveMsPerCell(bot) { return 1200 / speedOf(bot); } /* 證實 */
  function isEnemy(bot, e) {
    if (!e || e === bot || !e.alive) return false;
    if (bot.team === undefined || e.team === undefined) return !!e.isPlayer !== !!bot.isPlayer;
    return e.team !== bot.team;
  }
  function isTeammate(bot, e) {
    return !!e && e !== bot && !!e.alive && bot.team !== undefined &&
      e.team !== undefined && e.team === bot.team;
  }
  function isVisible(bot, e) { /* A15-25 統一可見判定（camo/scanner） */
    return !!e && (!(e.camo > 0) || (bot && bot.scanner > 0));
  }
  function specialState(bot) { /* +0x3c 語意推定：trapped→34 */
    if (bot && isFinite(bot.specialState)) return bot.specialState | 0;
    return bot && bot.trapped > 0 ? 34 : 0;
  }

  function splashTilesOf(world, gx, gy, range, hollow) {
    var tiles;
    if (world && typeof world.splashTiles === 'function')
      tiles = world.splashTiles(gx, gy, range).slice();
    else {
      /* R52 C路 與engine火焰一致:查Passable旗標(0x4137b0)、
       * 火焰不入箱格(state2,0x414437)。 */
      tiles = [{ x: gx, y: gy }];
      DIRS.forEach(function (d) {
        var px = gx, py = gy;
        for (var i = 1; i <= range; i++) {
          var x = gx + d.dx * i, y = gy + d.dy * i, g = gridAt(world, x, y);
          if (g === 1) break;
          if (world && typeof world.passStepOk49 === 'function' &&
              !world.passStepOk49(px, py, x, y)) break;
          if (g === 2) break;
          tiles.push({ x: x, y: y });
          px = x; py = y;
        }
      });
    }
    if (hollow) { /* hollow 穿箱但不入箱格/不穿旗標，與 engine balloonTiles 一致 */
      var seen = {};
      tiles.forEach(function (t) { seen[key(t.x, t.y)] = true; });
      DIRS.forEach(function (d) {
        var px = gx, py = gy;
        for (var i = 1; i <= range; i++) {
          var x = gx + d.dx * i, y = gy + d.dy * i;
          if (gridAt(world, x, y) === 1) break;
          if (world && typeof world.passStepOk49 === 'function' &&
              !world.passStepOk49(px, py, x, y)) break;
          if (gridAt(world, x, y) !== 2 && !seen[key(x, y)])
            tiles.push({ x: x, y: y });
          px = x; py = y;
        }
      });
    }
    return tiles;
  }
  /* R52 C路 火焰命中箱格(state2):AI危險表須含箱格,否則candidate
   * 射線bd(0x4a0fc0)與箱鄰+250(0x4a03c0)永遠讀不到危險值。 */
  function hitBoxesOf52(world, gx, gy, range, hollow) {
    if (world && typeof world.splashHitBoxes52 === 'function')
      return world.splashHitBoxes52(gx, gy, range, hollow);
    var hits = [];
    DIRS.forEach(function (d) {
      var px = gx, py = gy;
      for (var i = 1; i <= range; i++) {
        var x = gx + d.dx * i, y = gy + d.dy * i, g = gridAt(world, x, y);
        if (g === 1) break;
        if (world && typeof world.passStepOk49 === 'function' &&
            !world.passStepOk49(px, py, x, y)) break;
        if (g === 2) {
          hits.push({ x: x, y: y });
          if (!hollow) break;
        }
        px = x; py = y;
      }
    });
    return hits;
  }
  function entityAt52(world, x, y, except) {
    return (world.entities || []).some(function (e) {
      if (!e || !e.alive || e === except) return false;
      var t = tileOf(world, e);
      return t.x === x && t.y === y;
    });
  }
  function balloonTilesOf(world, b) {
    if (world && typeof world.balloonTiles === 'function' && !b._sim)
      return world.balloonTiles(b);
    return splashTilesOf(world, b.gx, b.gy, num(b.range, 1), !!b.hollow);
  }
  /* 滑動球預測終點（推定）：沿 slide 方向至阻擋前一格 */
  function slideStop(world, b) {
    var d = DIR_BY_NAME[b.slide];
    if (!d) return null;
    var x = b.gx, y = b.gy;
    for (var i = 0; i < 20; i++) {
      var nx = x + d.dx, ny = y + d.dy;
      /* R52 C路 與engine滑球一致:人物格/旗標格前停,不高估終點危險 */
      if (gridAt(world, nx, ny) !== 0 || balloonAt(world, nx, ny) ||
          entityAt52(world, nx, ny, null) ||
          (world && typeof world.passStepOk49 === 'function' &&
           !world.passStepOk49(x, y, nx, ny))) break;
      x = nx; y = ny;
    }
    return (x === b.gx && y === b.gy) ? null : { x: x, y: y };
  }

  /*
   * 危險資訊（秒）：balloon=水球爆炸剩餘（連鎖迭代取最早，A15-04）、
   * flame=火焰到期剩餘、hazard=地面危險（自設秒數）、danger=balloon
   * 與 hazard 的 min（安全判定用）、all=danger 與 flame0（相容舊
   * dangerMap）。遙控未引爆以 2.8s 保守估計（推定揭露）。
   */
  function dangerInfo(world, extraBalloon) {
    var balloons = ((world && world.balloons) || []).slice();
    if (extraBalloon) balloons.push(extraBalloon);
    var entries = balloons.map(function (b) {
      var t = (b.remote && !(b.timer <= 0.08)) ? Math.max(0, 2.8 - Math.max(0, num(world && world.elapsed,0) - num(b.placedAt,0))) : Math.max(0, num(b.timer, 2.8)); /* R46 遙控絕對爆炸時刻 */
      var tiles = balloonTilesOf(world, b);
      var stop = b.slide ? slideStop(world, b) : null;
      if (stop) {
        var seen = {};
        tiles.forEach(function (tl) { seen[key(tl.x, tl.y)] = true; });
        splashTilesOf(world, stop.x, stop.y, num(b.range, 1), !!b.hollow)
          .forEach(function (tl) {
            if (!seen[key(tl.x, tl.y)]) tiles.push(tl); });
      }
      /* R52 C路 爆炸地面:任一水球爆炸即引爆未覆蓋Tile07格威力1
       * (0x414c90),危險表併入其十字火焰,連鎖判定一併生效。 */
      if (world && world.explosiveCells52 && world.explosiveCells52.length) {
        var seen52 = {};
        tiles.forEach(function (tl) { seen52[key(tl.x, tl.y)] = true; });
        world.explosiveCells52.forEach(function (c) {
          if (gridAt(world, c.x, c.y) === 2) return;
          if (typeof world.movableAt50 === 'function' &&
              world.movableAt50(c.x, c.y)) return;
          splashTilesOf(world, c.x, c.y, 1, false).forEach(function (tl) {
            if (!seen52[key(tl.x, tl.y)]) {
              seen52[key(tl.x, tl.y)] = true; tiles.push(tl); } });
        });
      }
      var boxes52 = hitBoxesOf52(world, b.gx, b.gy, num(b.range, 1), !!b.hollow);
      if (stop) hitBoxesOf52(world, stop.x, stop.y, num(b.range, 1), !!b.hollow)
        .forEach(function (hb) { boxes52.push(hb); });
      return { b: b, eff: t, tiles: tiles, boxes52: boxes52 };
    });
    /* 連鎖：B 在 A 水柱內 → effB = min(effB, effA+0.08)（engine 連鎖延遲） */
    for (var iter = 0; iter < entries.length; iter++) {
      var changed = false;
      entries.forEach(function (a) {
        entries.forEach(function (bb) {
          if (a === bb || bb.b.airT > 0) return;
          var hit = a.tiles.some(function (t) {
            return t.x === bb.b.gx && t.y === bb.b.gy; });
          if (hit && a.eff < bb.eff) { bb.eff = a.eff; changed = true; } /* R46 波及時刻即自身時刻 */
        });
      });
      if (!changed) break;
    }
    var balloon = {}, flame = {}, hazard = {}, danger = {}, all = {};
    var boxDanger52 = {};
    entries.forEach(function (en) {
      en.tiles.forEach(function (t) {
        var k = key(t.x, t.y);
        if (balloon[k] === undefined || en.eff < balloon[k]) balloon[k] = en.eff;
      });
      /* R52 箱格危險(state2)併入balloon表供candidate/箱鄰+250讀取 */
      (en.boxes52 || []).forEach(function (t) {
        var k = key(t.x, t.y);
        if (boxDanger52[k] === undefined || en.eff < boxDanger52[k])
          boxDanger52[k] = en.eff;
        if (balloon[k] === undefined || en.eff < balloon[k]) balloon[k] = en.eff;
      });
    });
    ((world && world.splashes) || []).forEach(function (s) {
      var remain = Math.max(0, num(s.timer, 0));
      (s.tiles || []).forEach(function (t) {
        var k = key(t.x, t.y);
        if (flame[k] === undefined || remain < flame[k]) flame[k] = remain;
      });
    });
    ((world && world.hazards) || []).forEach(function (h) {
      var k = key(h.gx, h.gy), v = h.kind === 'trap' ? 0.5 : 0.9; /* 自設 */
      if (hazard[k] === undefined || v < hazard[k]) hazard[k] = v;
    });
    [balloon, hazard].forEach(function (m) {
      Object.keys(m).forEach(function (k) {
        if (danger[k] === undefined || m[k] < danger[k]) danger[k] = m[k];
      });
    });
    Object.keys(danger).forEach(function (k) { all[k] = danger[k]; });
    Object.keys(flame).forEach(function (k) { all[k] = 0; });
    return { balloon: balloon, flame: flame, hazard: hazard,
             danger: danger, all: all, entries: entries,
             boxDanger52: boxDanger52 };
  }
  function dangerMap(world, extraBalloon) {
    return dangerInfo(world, extraBalloon).all;
  }

  /*
   * 危險檢查 0x49e970（證實）：dangerMs=爆炸剩餘ms，flameMs=火焰到期
   * 剩餘ms（無火焰傳 null），dist=到達步數。
   *   (dist+1)*1200/speed < dangerMs+extra  或
   *   (dist-1)*1200/speed > dangerMs+2800（保守窗）
   *   且 flameMs < (dist-1)*1200/speed
   */
  function dangerCheckMs(bot, dangerMs, flameMs, dist, extraMs) {
    var move = moveMsPerCell(bot);
    if (dangerMs !== null && dangerMs !== undefined && isFinite(dangerMs)) {
      var early = (dist + 1) * move < dangerMs + (extraMs || 0);
      var late = (dist - 1) * move > dangerMs + CONSTANTS.fuseMs;
      if (!early && !late) return false;
    }
    if (flameMs !== null && flameMs !== undefined && isFinite(flameMs)) {
      if (!(flameMs < (dist - 1) * move)) return false;
    }
    return true;
  }
  function cellSafeAt(bot, info, x, y, dist) {
    var k = key(x, y);
    var d = info.danger[k], f = info.flame[k];
    return dangerCheckMs(bot,
      d === undefined ? null : d * 1000,
      f === undefined ? null : f * 1000, dist, 0);
  }

  function passableFor(world, bot, x, y, startKey, fromX, fromY, noPush55) {
    if (x < 0 || y < 0 || x >= cols(world) || y >= rows(world)) return false;
    /* R49 Passable方向旗標:有來源格時查出格/進格(原版逐步判定0x4138c0) */
    if (fromX !== undefined && world && typeof world.passStepOk49 === 'function' &&
        !world.passStepOk49(fromX, fromY, x, y)) return false;
    var g = gridAt(world, x, y);
    if (g === 1) return false; /* R50 A地面/static footprint/AI一致避讓 */
    if (g === 2 && !(bot.ride === 'airship' || bot.ride === 'airshipBroken')) {
      /* R50 可推箱:再前方暢通時AI路徑可穿(移動接觸推動,單機一致性推定;
       * 原版AI flag B阻擋,推動由Move觸發) */
      /* R55 Ocean19開局自殺根因:逃生判定(noPush55)不可把可推箱當可穿——
       * 推箱後箱占據再前方格,BFS模型卻當箱消失續行,誤判有退路;
       * Ocean19走廊段(12,11)放球後推箱(12,10)->(12,9)封死唯一安全格。
       * 原版AI flag B阻擋箱格(推動由Move觸發,R50註),逃生BFS 0x49eab0
       * 依flag判定不含推箱;一般評分路徑仍可推箱探索。 */
      if (noPush55) return false;
      var mb50 = world && typeof world.movableAt50 === 'function' &&
        world.movableAt50(x, y);
      if (!mb50 || fromX === undefined) return false;
      var bx50 = x + (x - fromX), by50 = y + (y - fromY);
      /* R52 C路 與engine推箱一致:再前方進格旗標(帳篷側面)與有人
       * 皆推不動,舊版AI路徑規劃推箱進旗標格/有人格後卡住。 */
      if (gridAt(world, bx50, by50) !== 0 || balloonAt(world, bx50, by50) ||
          entityAt52(world, bx50, by50, bot) ||
          (world && typeof world.passStepOk49 === 'function' &&
           !world.passStepOk49(x, y, bx50, by50)))
        return false;
    } /* R48 PassBox AI知穿箱(0x49eeed讀getter) */
    /* R50 輸送帶逆向進入會被推回,路徑避讓(單機一致性推定) */
    if (fromX !== undefined && world && typeof world.convDirAt50 === 'function') {
      var cd50 = world.convDirAt50(x, y);
      if (cd50) {
        var step50 = x > fromX ? 'right' : x < fromX ? 'left' :
          y > fromY ? 'down' : 'up';
        if (OPPOSITE[step50] === cd50) return false;
      }
    }
    if (g !== 0 && g !== 2) return false;
    if (balloonAt(world, x, y) && key(x, y) !== startKey) return false;
    return true;
  }

  /* BFS（到達時刻檢查 A15-05）；blocked 為 0x1000 標記集合 */
  function bfs(bot, world, info, sx, sy, blocked, maxDepth, noPush55) {
    var dist = {}, parent = {}, order = [];
    var startKey = key(sx, sy);
    dist[startKey] = 0;
    var q = [{ x: sx, y: sy }], head = 0;
    while (head < q.length) {
      var cur = q[head++], d = dist[key(cur.x, cur.y)];
      order.push({ x: cur.x, y: cur.y, dist: d });
      if (maxDepth !== undefined && d >= maxDepth) continue;
      for (var i = 0; i < DIRS.length; i++) {
        var nx = cur.x + DIRS[i].dx, ny = cur.y + DIRS[i].dy, k = key(nx, ny);
        if (dist[k] !== undefined) continue;
        if (blocked && blocked[k]) continue;
        if (!passableFor(world, bot, nx, ny, startKey, cur.x, cur.y, noPush55)) continue;
        if (!cellSafeAt(bot, info, nx, ny, d + 1)) continue;
        dist[k] = d + 1;
        parent[k] = { from: cur, dir: DIRS[i].name };
        q.push({ x: nx, y: ny });
      }
      /* R50 傳送配對邊(Village00,觸發推定):目前格為傳送側格時
       * 以1步到配對側格,路徑回溯以目前格為前驅 */
      if (world && typeof world.teleportAt50 === 'function' &&
          !(maxDepth !== undefined && d >= maxDepth)) {
        var tp50 = world.teleportAt50(cur.x, cur.y);
        if (tp50) {
          var tk50 = key(tp50.x, tp50.y);
          if (dist[tk50] === undefined && !(blocked && blocked[tk50]) &&
              !entityAt52(world, tp50.x, tp50.y, bot) && /* R52 目的地有人不傳送 */
              passableFor(world, bot, tp50.x, tp50.y, startKey) &&
              cellSafeAt(bot, info, tp50.x, tp50.y, d + 1)) {
            dist[tk50] = d + 1;
            parent[tk50] = { from: cur, dir: 'teleport50' };
            q.push({ x: tp50.x, y: tp50.y });
          }
        }
      }
    }
    return { dist: dist, parent: parent, order: order };
  }
  function pathFromParent(parent, sx, sy, tx, ty) {
    if (sx === tx && sy === ty) return { dirs: [], cells: [{ x: sx, y: sy }] };
    var dirs = [], cells = [{ x: tx, y: ty }], cur = { x: tx, y: ty }, guard = 0;
    while (!(cur.x === sx && cur.y === sy) && guard++ < 400) {
      var p = parent[key(cur.x, cur.y)];
      if (!p) return null;
      dirs.unshift(p.dir);
      cur = p.from;
      cells.unshift({ x: cur.x, y: cur.y });
    }
    return { dirs: dirs, cells: cells };
  }
  /* 原版回溯：dist 場逐格找 dist-1 鄰格（dir0→3 先中先取） */
  function backtrace(dist, sx, sy, tx, ty, world) { /* R49 world供方向旗標回溯檢查 */
    var cells = [{ x: tx, y: ty }], cur = { x: tx, y: ty }, guard = 0;
    while (!(cur.x === sx && cur.y === sy) && guard++ < 400) {
      var d = dist[key(cur.x, cur.y)];
      if (d === undefined || d <= 0) return null;
      var found = null;
      for (var i = 0; i < DIRS.length; i++) {
        var nx = cur.x + DIRS[i].dx, ny = cur.y + DIRS[i].dy;
        if (dist[key(nx, ny)] === d - 1 &&
            !(world && typeof world.passStepOk49 === 'function' &&
              !world.passStepOk49(nx, ny, cur.x, cur.y))) { found = { x: nx, y: ny }; break; }
      }
      /* R52 C路 BFS含傳送邊但backtrace只找相鄰格,Village00跨傳送
       * 最佳格回null變wander;補傳送配對前驅(配對格dist=d-1)。 */
      if (!found && world && typeof world.teleportAt50 === 'function') {
        var tp52 = world.teleportAt50(cur.x, cur.y);
        if (tp52 && dist[key(tp52.x, tp52.y)] === d - 1)
          found = { x: tp52.x, y: tp52.y };
      }
      if (!found) return null; /* 原版找不到格不變；HTML 回 null 觸發重算 */
      cur = found;
      cells.unshift(cur);
    }
    var dirs = [];
    for (var j = 1; j < cells.length; j++) {
      var dx = cells[j].x - cells[j - 1].x, dy = cells[j].y - cells[j - 1].y;
      dirs.push(dx === 1 && dy === 0 ? 'right' : dx === -1 && dy === 0 ? 'left' :
        dy === 1 && dx === 0 ? 'down' : dy === -1 && dx === 0 ? 'up' : 'teleport50');
    }
    return { dirs: dirs, cells: cells };
  }
  function findPath(bot, world, sx, sy, isGoal, info, noPush55) {
    info = info || dangerInfo(world);
    var r = bfs(bot, world, info, sx, sy, null, undefined, noPush55);
    var best = null;
    r.order.forEach(function (c) {
      if (c.dist === 0) return;
      if (isGoal(c.x, c.y) && (!best || c.dist < best.dist)) best = c;
    });
    if (!best) return null;
    var p = pathFromParent(r.parent, sx, sy, best.x, best.y);
    if (!p) return null;
    p.dirs.cells = p.cells;
    p.dirs.goal = best;
    return p.dirs;
  }

  /*
   * R18 封閉長依原版 0x49e350 逐式重寫（取代 R15 射線長近似）：
   * 近似把出生口袋（3 格）四向值全算 <=3，enclosedCount=8 使全格
   * blocked、bestCell=null，AI 只能隨機 wander 原地抖動、不放球。
   * 原版：射線 grid +0x4c（0x49e240）與封閉 grid +0xc7c 分開；
   * 封閉長沿 dir 遞迴，flag=1 時加垂直兩射線修正（a>b 時
   * a+floor((b-a)/2)，否則 b），存值=counter*len，失敗葉 counter=1，
   * 每層有修正 counter++。counter 初值在原版未初始化堆疊，但遞迴
   * 必達失敗葉重設為 1，故初值不影響結果（R18 解碼）。
   * precompute 0x49e4d0 順序 y→x→dir，已存值跳過，照抄。
   */
  function rayValues(world, info) {
    var memo = {};
    function ray(x, y, di) {
      var mk = x + ',' + y + ',' + di;
      if (memo[mk] !== undefined) return memo[mk];
      memo[mk] = 0;
      var d = DIRS[di], nx = x + d.dx, ny = y + d.dy;
      var g = gridAt(world, nx, ny), v;
      /* R52 C路 射線/封閉長不穿Passable旗標(帳篷側面視同封閉,
       * 逐步判定0x4138c0一致性;原版射線flag對應推定揭露) */
      if (g !== 0 || (world && typeof world.passStepOk49 === 'function' &&
          !world.passStepOk49(x, y, nx, ny))) v = 0;
      else if (info.balloon[key(nx, ny)] !== undefined) v = 0; /* R46 射線封閉:水球格flag&7!=0回0(0x49e240) */
      else v = 1 + ray(nx, ny, di);
      memo[mk] = v;
      return v;
    }
    var out = {};
    for (var y = 0; y < rows(world); y++)
      for (var x = 0; x < cols(world); x++) {
        if (gridAt(world, x, y) !== 0) continue;
        out[key(x, y)] = [ray(x, y, 0), ray(x, y, 1), ray(x, y, 2), ray(x, y, 3)];
      }
    return out;
  }
  function closedValues(world, info) {
    var rays = rayValues(world, info);
    var out = {};
    function rec(x, y, di, counter, flag) {
      if (x < 0 || y < 0 || x >= cols(world) || y >= rows(world) ||
          gridAt(world, x, y) !== 0) {
        counter.v = 1;
        return 0;
      }
      var d = DIRS[di];
      var len = rec(x + d.dx, y + d.dy, di, counter, 1) + 1;
      if (flag) {
        var rv = rays[key(x, y)] || [0, 0, 0, 0];
        var a = rv[(di + 1) % 4], b = rv[(di + 3) % 4];
        if (a !== 0 || b !== 0) {
          counter.v++;
          len += a > b ? a + Math.trunc((b - a) / 2) : b; /* R46 向零截斷除法 */
        }
      }
      if (!out[key(x, y)]) out[key(x, y)] = [undefined, undefined, undefined, undefined];
      out[key(x, y)][di] = counter.v * len;
      return len;
    }
    for (var y = 0; y < rows(world); y++)
      for (var x = 0; x < cols(world); x++) {
        if (gridAt(world, x, y) !== 0) continue;
        for (var di = 0; di < 4; di++) {
          if (out[key(x, y)] && out[key(x, y)][di] !== undefined) continue;
          rec(x, y, di, { v: 1 }, 0);
        }
      }
    return out;
  }
  function enclosedCount(vals) {
    if (!vals) return 8;
    var c = 0;
    vals.forEach(function (v) { c += (v <= 1 ? 1 : 0) + (v <= 3 ? 1 : 0); });
    return c;
  }

  /*
   * 道具價值全表 0x49f9a0（證實，EVIDENCE15 §8 更正方向）；
   * levelField 3→800、2→1 先於查表（含 blind 等，A15-14）。
   * HTML type 對應名稱字串屬對應推定；未列名回 0（不給 500）。
   */
  function itemValue(type, bot) {
    bot = bot || {};
    var lf = bot.ai && bot.ai.levelField;
    if (lf === 3) return 800;
    if (lf === 2) return 1;
    var bomb = bombOf(bot), power = powerOf(bot), speed = speedOf(bot);
    var state = specialState(bot);
    switch (type) {
      case 'balloon': return bomb <= 1 ? 610 : bomb <= 3 ? 540 : 490;
      case 'power': return power <= 1 ? 599 : power <= 3 ? 520 : 470;
      case 'speed': return speed <= 4 ? 611 : speed <= 6 ? 560 : 530;
      case 'kick': return 580;
      case 'glove': return 560;
      case 'maxpower': return power <= 4 ? 550 : 480;
      case 'hollow': return 530; case 'hollowbomb': return 540; /* R46 HollowBomb540分開 */ /* ItemHollow；HollowBomb 540 無法區分，揭露 */
      case 'candy': case 'candy1': case 'candy2':
      case 'icecon': case 'icecon1': case 'icecon2': return 620;
      case 'airship': case 'chicken':
        return (bomb >= 2 && bomb + power >= 6) ? 560 : 0;
      case 'owl': return speed <= 5 ? 570 : 540;
      case 'turtle': case 'airshipBroken': case 'octopus0':
      case 'railcar': case 'kart': return 0;
      case 'turtle1': case 'octopus1': return 610;
      case 'coin': case 'coinSilver': case 'coinGold': return 530;
      case 'pocketBronze': case 'pocketSilver': case 'pocketGold': return 570;
      case 'pocket': return 610; /* LucciPocket0/1 */
      case 'dart': return state === 34 ? 570 : 0;
      case 'oxygen': case 'scanner': return state !== 0 ? 470 : 0;
      case 'needle': return 570;
      case 'potion': case 'motor': case 'can': return 0;
      case 'bond': case 'pin': return (state === 0 || state === 33 || state === 35) ? 480 : 0; /* R21 A Pin價值480 */
      case 'trap':
        return (state === 0 || state === 33 || state === 35 || state === 37) ? 490 : 0;
      case 'reddevil': return speed <= 4 ? 610 : 560;
      case 'skate': return speed <= 4 ? 600 : 555;
      case 'goggle': return 540;
      case 'camo': return 545;
      case 'spring': return (state === 32 || state === 34 || state === 49) ? 0 : 550;
      case 'drill':
        return (state === 32 || state === 34 || state === 48 || state === 49) ? 0 : 540;
      case 'remote': return (state === 32 || state === 34) ? 0 : 555;
      case 'banana': case 'banana1': return 480;
      case 'banana2': return 485;
      case 'banana3': return 490;
      case 'banana8': return 495;
      case 'blind': case 'waterproof': case 'nitro': case 'skeleton0':
        return 0;
      default: return 0; /* 未列名（shield/passbox/fuel/skeleton1 等）證實預設 0 */
    }
  }

  /*
   * 逃生 BFS 0x49eab0（證實骨架）：模擬放球 delay=dist*1200/speed，
   * 爆炸=delay+2800；到任一 danger==0 且火焰已熄格回傳 true。
   * extraBlocked：攻擊時暫標敵四鄰 0x1000。
   */
  function escapeCheck(bot, world, gx, gy, dist, opts) {
    opts = opts || {};
    var info = opts.info || dangerInfo(world);
    var startKey = key(gx, gy);
    if (balloonAt(world, gx, gy) && !opts.allowBalloonStart) return false;
    var simMs = null, simTiles = {};
    if (opts.simulate !== false) {
      simMs = dist * moveMsPerCell(bot) + CONSTANTS.fuseMs;
      splashTilesOf(world, gx, gy, powerOf(bot), bot.hollow > 0)
        .forEach(function (t) { simTiles[key(t.x, t.y)] = true; });
    }
    function dangerMsAt(k) {
      var d = info.danger[k];
      var ms = d === undefined ? null : d * 1000;
      if (simMs !== null && simTiles[k])
        ms = ms === null ? simMs : Math.min(ms, simMs);
      return ms;
    }
    function flameMsAt(k) {
      var f = info.flame[k];
      return f === undefined ? null : f * 1000;
    }
    var seen = {}, q = [{ x: gx, y: gy, d: 0 }], head = 0;
    seen[startKey] = true;
    while (head < q.length) {
      var cur = q[head++], ck = key(cur.x, cur.y);
      var total = dist + cur.d;
      /* R52 C路 可推箱格非可站立安全格(飛碟PassBox除外):
       * 舊版逃生/放球候選以箱格為安全格,實際站不上去。 */
      if (dangerMsAt(ck) === null &&
          dangerCheckMs(bot, null, flameMsAt(ck), total, 0) &&
          !(gridAt(world, cur.x, cur.y) === 2 &&
            !(bot.ride === 'airship' || bot.ride === 'airshipBroken')) &&
          !(cur.d === 0 && opts.simulate !== false))
        return true;
      for (var i = 0; i < DIRS.length; i++) {
        var nx = cur.x + DIRS[i].dx, ny = cur.y + DIRS[i].dy, k = key(nx, ny);
        if (seen[k]) continue;
        if (opts.extraBlocked && opts.extraBlocked[k]) continue;
        if (!passableFor(world, bot, nx, ny, startKey, cur.x, cur.y, true)) continue; /* R55 逃生不推箱 */
        if (!dangerCheckMs(bot, dangerMsAt(k), flameMsAt(k), dist + cur.d + 1, 0))
          continue;
        seen[k] = true;
        q.push({ x: nx, y: ny, d: cur.d + 1 });
      }
      /* R52 C路 逃生BFS認傳送邊(Village00):與bfs一致,舊版
       * 逃生/放球/攻擊/追擊判定不認傳送,誤判無退路。 */
      if (world && typeof world.teleportAt50 === 'function') {
        var tp52 = world.teleportAt50(cur.x, cur.y);
        if (tp52) {
          var tk52 = key(tp52.x, tp52.y);
          if (!seen[tk52] && !(opts.extraBlocked && opts.extraBlocked[tk52]) &&
              !entityAt52(world, tp52.x, tp52.y, bot) &&
              passableFor(world, bot, tp52.x, tp52.y, startKey) &&
              dangerCheckMs(bot, dangerMsAt(tk52), flameMsAt(tk52),
                            dist + cur.d + 1, 0)) {
            seen[tk52] = true;
            q.push({ x: tp52.x, y: tp52.y, d: cur.d + 1 });
          }
        }
      }
    }
    return false;
  }
  function hasEscape(world, bot, gx, gy) {
    return escapeCheck(bot, world, gx, gy, 0, { allowBalloonStart: true });
  }

  /*
   * 放球候選 0x4a0fc0（證實，更正第九輪）：raySum 全項、edi 式、
   * 逃生容差（edi+=5/3 且 score-=3/2 無條件）、ray>0&&edi>0 門檻、
   * delta==0 不標記、delta!=0 逃生通過才標記（狀態 3）。
   */
  function candidateEval(bot, world, info, closed, gx, gy, dist) {
    info = info || dangerInfo(world);
    closed = closed || closedValues(world, info);
    var delta = bombOf(bot) - balloonCount(world, bot); /* R46 delta可為負不截斷 */
    var candDanger = info.balloon[key(gx, gy)];
    var result = { raySum: 0, edi: 0, delta: delta, scoreDelta: 0,
                   scorePenalty: 0, pathMark: 0, skipped: false, escape: null };
    if (delta === 0 && candDanger !== undefined) {
      result.skipped = true;
      return result;
    }
    var items = world.items || [];
    var raySum = 0;
    DIRS.forEach(function (dir) {
      var px52 = gx, py52 = gy;
      for (var i = 1; i <= powerOf(bot); i++) {
        var x = gx + dir.dx * i, y = gy + dir.dy * i, g = gridAt(world, x, y);
        if (g === 1) break; /* 牆：flag 對應推定，停止無分 */
        /* R52 C路 射線不穿Passable旗標(火焰0x4137b0一致):
         * 舊版計入帳篷側面/Building四角後方箱子與道具分。 */
        if (world && typeof world.passStepOk49 === 'function' &&
            !world.passStepOk49(px52, py52, x, y)) break;
        if (g === 2) {
          var bd = info.balloon[key(x, y)];
          if (bd === undefined) raySum += 2;
          else if (bd !== candDanger) raySum -= 3;
          else raySum += 1;
          if (!(bot.hollow > 0)) break; /* R52 hollow火焰穿箱,射線續計 */
          px52 = x; py52 = y;
          continue;
        }
        px52 = x; py52 = y;
        if (balloonAt(world, x, y)) continue; /* R46 射線穿水球不加分不停止(分支不可達) */
        var it = null;
        for (var j = 0; j < items.length; j++)
          if (items[j].gx === x && items[j].gy === y) { it = items[j]; break; }
        if (it) raySum += itemValue(it.type, bot) !== 0 ? -5 : 3;
      }
    });
    var edi = 20 * (((delta <= 3 ? 1 : 0) + 1) * raySum + 20) -
      dist * (delta === 0 ? 5 : 20);
    var vals = closed[key(gx, gy)] || [0, 0, 0, 0];
    vals.forEach(function (v) {
      if (v <= 3) { edi += 5; result.scorePenalty -= 3; }
      else if (v <= 5) { edi += 3; result.scorePenalty -= 2; }
    });
    result.raySum = raySum;
    result.edi = edi;
    if (raySum > 0 && edi > 0) {
      if (delta === 0) {
        result.scoreDelta = edi; /* 不設 path-mark */
      } else {
        result.escape = escapeCheck(bot, world, gx, gy, dist, { info: info });
        if (result.escape) {
          result.scoreDelta = edi;
          result.pathMark = 1;
        }
      }
    }
    return result;
  }
  function candidateScore(bot, world, danger, gx, gy) {
    var info = danger && danger.balloon ? danger : dangerInfo(world);
    var start = tileOf(world, bot);
    var dist = Math.abs(gx - start.x) + Math.abs(gy - start.y);
    return candidateEval(bot, world, info, null, gx, gy, dist).edi;
  }

  /*
   * 攻擊 0x49f350（證實）：Manhattan<=4、候選 danger!=0、敵 Chebyshev
   * <=power、600/800ms 門檻、火焰可達（HTML 以 splash 含敵格對應，
   * 推定）、暫標敵四鄰後逃生檢查、720-200dist/speed。
   */
  function attackEval(bot, world, info, gx, gy, dist) {
    info = info || dangerInfo(world);
    var start = tileOf(world, bot);
    var result = { ok: false, scoreDelta: 0, pathMark: 0, enemy: null,
                   reason: '' };
    if (Math.abs(gx - start.x) + Math.abs(gy - start.y) > 4) {
      result.reason = 'manhattan>4'; return result;
    }
    var candDanger = info.balloon[key(gx, gy)];
    if (candDanger === undefined) { result.reason = 'candidate-safe'; return result; }
    var enemy = null, et = null;
    var entities = world.entities || [];
    for (var i = 0; i < entities.length; i++) {
      var e = entities[i];
      if (!isEnemy(bot, e) || !isVisible(bot, e)) continue;
      var t = tileOf(world, e);
      if (Math.max(Math.abs(t.x - gx), Math.abs(t.y - gy)) <= powerOf(bot)) {
        enemy = e; et = t; break;
      }
    }
    if (!enemy) { result.reason = 'no-enemy'; return result; }
    result.enemy = enemy;
    var enemyDanger = info.balloon[key(et.x, et.y)];
    if (enemyDanger !== undefined) {
      var diffMs = (enemyDanger - candDanger) * 1000;
      /* unsigned 差 <=600 且敵爆炸剩餘 >=800 → 放棄（證實） */
      if (diffMs >= 0 && diffMs <= CONSTANTS.attackWindowMs &&
          enemyDanger * 1000 >= CONSTANTS.attackFarMs) {
        result.reason = '600/800'; return result;
      }
    }
    var hit = splashTilesOf(world, gx, gy, powerOf(bot), bot.hollow > 0)
      .some(function (t) { return t.x === et.x && t.y === et.y; });
    if (!hit) { result.reason = 'no-flame'; return result; }
    var extraBlocked = {};
    DIRS.forEach(function (d) {
      var nx = et.x + d.dx, ny = et.y + d.dy;
      if (gridAt(world, nx, ny) === 0 && !balloonAt(world, nx, ny)) extraBlocked[key(nx, ny)] = true; /* R46 只封flag&7==0 */
    });
    if (!escapeCheck(bot, world, gx, gy, dist,
        { info: info, extraBlocked: extraBlocked })) {
      result.reason = 'no-escape'; return result;
    }
    result.ok = true;
    result.scoreDelta = 720 - Math.trunc(200 * dist / speedOf(bot)); /* R46 整數 */
    result.pathMark = 1;
    return result;
  }

  /* 追擊 0x49f190（證實）：強弱式、coeff 190/240/270、850 公式 */
  function chaseEval(bot, world, info, distMap, enemy) {
    info = info || dangerInfo(world);
    var et = tileOf(world, enemy);
    var result = { ok: false, scoreDelta: 0, pathMark: 0, target: null,
                   coeff: 270, strength: 0, reason: '' };
    var enemyDist = distMap ? distMap[key(et.x, et.y)] : undefined;
    if (enemyDist === undefined || enemyDist < 0) {
      result.reason = 'unreachable'; return result;
    }
    var s = 2 * (speedOf(bot) - speedOf(enemy)) - powerOf(enemy) -
      bombOf(enemy) + bombOf(bot) + powerOf(bot);
    result.strength = s;
    var coeff = 270;
    if (s >= -1 && bombOf(bot) > 1 && powerOf(bot) > 1 && speedOf(bot) > 4)
      coeff = s > 1 ? 190 : 240;
    result.coeff = coeff;
    var bonus = 850 - Math.trunc(enemyDist * coeff / speedOf(bot)); /* R46 整數 */
    if (bonus < 0) { result.reason = 'negative'; return result; }
    var target = null;
    for (var i = 0; i < DIRS.length; i++) {
      var nx = et.x + DIRS[i].dx, ny = et.y + DIRS[i].dy;
      /* R52 C路 追擊目標格不可為可推箱格(站不上去,飛碟除外) */
      if (gridAt(world, nx, ny) === 2 &&
          !(bot.ride === 'airship' || bot.ride === 'airshipBroken')) continue;
      if (distMap[key(nx, ny)] !== undefined &&
          distMap[key(nx, ny)] + 1 === enemyDist) {
        target = { x: nx, y: ny }; break;
      }
    }
    if (!target) target = { x: et.x, y: et.y };
    result.target = target;
    if (balloonAt(world, target.x, target.y)) {
      result.reason = 'target-balloon'; return result;
    }
    var targetDist = distMap[key(target.x, target.y)];
    if (targetDist === undefined) { result.reason = 'target-unreachable'; return result; }
    if (!escapeCheck(bot, world, target.x, target.y,
        Math.max(0, enemyDist - 1), { info: info })) {
      result.reason = 'no-escape'; return result;
    }
    result.ok = true;
    result.scoreDelta = bonus;
    result.pathMark = 1;
    result.targetDist = targetDist;
    return result;
  }

  /*
   * 評分 orchestrator 0x4a1450/0x4a03c0（證實骨架）：
   * BFS1 -5dist → 敵/道具/箱/危險/封閉 → BFS2 再 -5dist →
   * 候選 → 攻擊 → 追擊 → 最佳格全掃描（初值 -1000、嚴格大於、
   * 跳過 blocked/dist<0、同分取 y,x 掃描序先者）。
   */
  function scoreCells(bot, world, danger) {
    var info = danger && danger.balloon ? danger : dangerInfo(world);
    var start = tileOf(world, bot);
    var closed = closedValues(world, info);
    var score = {}, blocked = {}, pathMark = {};
    var y, x, k;
    for (y = 0; y < rows(world); y++)
      for (x = 0; x < cols(world); x++) score[key(x, y)] = 0;

    var bfs1 = bfs(bot, world, info, start.x, start.y, null);
    bfs1.order.forEach(function (c) { score[key(c.x, c.y)] += -5 * c.dist; });

    var entities = (world.entities || []).filter(function (e) {
      return e && e.alive && e !== bot; });
    var enemies = entities.filter(function (e) {
      return isEnemy(bot, e) && isVisible(bot, e); });
    var hasEnemy = entities.some(function (e) { return isEnemy(bot, e); });
    var nearestEnemyDist = 99;
    entities.forEach(function (e) { /* R46 被困加分在隊伍檢查前,隊友同得(0x4a07a7) */
      if (e.trapped > 0) {
        var tt = tileOf(world, e), dd = bfs1.dist[key(tt.x, tt.y)];
        score[key(tt.x, tt.y)] += (40 - (dd === undefined ? -1 : dd)) * 20;
      }
    });
    enemies.forEach(function (e) {
      var t = tileOf(world, e), d = bfs1.dist[key(t.x, t.y)];
      if (d !== undefined && d < nearestEnemyDist) nearestEnemyDist = d;
    });
    /* 敵封鎖 0x49ee80：敵周圍 BFS<=3、至少 3 向封閉值<3 → -400+標記 */
    enemies.forEach(function (e) {
      if (e.trapped > 0) return;
      var t = tileOf(world, e);
      var r = bfs(e, world, info, t.x, t.y, null, 3);
      r.order.forEach(function (c) {
        if (gridAt(world, c.x, c.y) !== 0 || balloonAt(world, c.x, c.y)) return; /* R46 封鎖只flag&7==0 */
        var vals = closed[key(c.x, c.y)] || [0, 0, 0, 0];
        var low = vals.filter(function (v) { return v < 3; }).length;
        if (low >= 3) {
          score[key(c.x, c.y)] -= 400;
          blocked[key(c.x, c.y)] = true;
        }
      });
    });
    /* 道具與箱鄰、危險、封閉 */
    if (true) {
      var seenItemCell = {};
      (world.items || []).forEach(function (it) {
        k = key(it.gx, it.gy);
        if (seenItemCell[k]) return;
        seenItemCell[k] = true;
        var d = bfs1.dist[k];
        if (d === undefined) return;
        /* R19 不可拾取道具降 0 分（單機一致性修正揭露）：比照
           engine pickup 上限，已滿/已有/不消耗者不再吸引 AI 站定
           （如 Ice06 滿速站 skate 打滿 180s）；證實價值表不動 */
        var unpickable =
          (it.type === 'blind' || it.type === 'waterproof') ||
          (it.type === 'balloon' && bot.maxBalloons >= bot.maxBalloonCap) ||
          ((it.type === 'power' || it.type === 'maxpower') &&
            bot.power >= bot.maxPower) ||
          ((it.type === 'speed' || it.type === 'skate') &&
            bot.speedLv >= bot.maxSpeedLv) ||
          (it.type === 'kick' && bot.kick) ||
          (it.type === 'reddevil' && bot.kick &&
            bot.speedLv >= bot.maxSpeedLv);
        var v = unpickable ? 0 : itemValue(it.type, bot);
        if (v < 0) { score[k] -= 500; blocked[k] = true; }
        else if (v === 0) score[k] -= 300;
        else score[k] += Math.max(0, v - 10 * d);
      });
    }
    for (y = 0; y < rows(world); y++)
      for (x = 0; x < cols(world); x++) {
        if (gridAt(world, x, y) === 2 &&
            info.balloon[key(x, y)] !== undefined &&
            (world.items || []).some(function(it){return it.gx===x&&it.gy===y;})) { /* R46 箱鄰+250需同格道具旗標 */
          DIRS.forEach(function (d) {
            var nx = x + d.dx, ny = y + d.dy;
            if (nx >= 0 && ny >= 0 && nx < cols(world) && ny < rows(world))
              score[key(nx, ny)] += 250;
          });
        }
      }
    bfs1.order.forEach(function (c) {
      k = key(c.x, c.y);
      var bd = info.balloon[k];
      if (bd !== undefined)
        score[k] += -100 + Math.trunc((CONSTANTS.fuseMs - bd * 1000) / 3); /* R46 整數除法 */
      /* R52 C路 可推箱格closed未定義->count8誤標blocked,使BFS2
       * 推箱路徑全被封死(R50推箱路徑失效);箱格不套封閉罰。 */
      var count = gridAt(world, c.x, c.y) === 2 ? 0 : enclosedCount(closed[k]);
      if (count >= 8) { score[k] -= 1000; blocked[k] = true; }
      else if (count >= 6 && nearestEnemyDist >= 0 && nearestEnemyDist <= 5)
        score[k] -= 300;
      else if (count >= 4 && nearestEnemyDist >= 0 && nearestEnemyDist <= 5)
        score[k] -= 100;
    });

    var bfs2 = bfs(bot, world, info, start.x, start.y, blocked);
    bfs2.order.forEach(function (c) { score[key(c.x, c.y)] += -5 * c.dist; });

    var candidate = {}, attack = {};
    bfs2.order.forEach(function (c) {
      k = key(c.x, c.y);
      /* R52 C路 可推箱格非放球候選/攻擊格(站不上去,飛碟除外) */
      if (gridAt(world, c.x, c.y) === 2 &&
          !(bot.ride === 'airship' || bot.ride === 'airshipBroken')) return;
      var cand = candidateEval(bot, world, info, closed, c.x, c.y, c.dist);
      candidate[k] = cand;
      score[k] += cand.scorePenalty + cand.scoreDelta;
      if (cand.pathMark) pathMark[k] = 1;
      var atk = attackEval(bot, world, info, c.x, c.y, c.dist);
      attack[k] = atk;
      if (atk.ok) { score[k] += atk.scoreDelta; pathMark[k] = 1; }
    });
    var chase = [];
    enemies.forEach(function (e) {
      var ch = chaseEval(bot, world, info, bfs2.dist, e);
      chase.push(ch);
      if (ch.ok && ch.target) {
        var tk = key(ch.target.x, ch.target.y);
        score[tk] += ch.scoreDelta;
        pathMark[tk] = 1;
      }
    });

    var best = CONSTANTS.bestInit, bestCell = null;
    for (y = 0; y < rows(world); y++)
      for (x = 0; x < cols(world); x++) {
        k = key(x, y);
        if (blocked[k]) continue;
        /* R52 C路 最佳格不可為可推箱格(飛碟PassBox除外) */
        if (gridAt(world, x, y) === 2 &&
            !(bot.ride === 'airship' || bot.ride === 'airshipBroken')) continue;
        if (bfs2.dist[k] === undefined || bfs2.dist[k] < 0) continue;
        if (score[k] > best) { best = score[k]; bestCell = { x: x, y: y }; }
      }
    return { score: score, dist: bfs2.dist, dist1: bfs1.dist,
             blocked: blocked, pathMark: pathMark, candidate: candidate,
             attack: attack, chase: chase, best: best, bestCell: bestCell,
             hasEnemy: hasEnemy, nearestEnemyDist: nearestEnemyDist,
             closed: closed, info: info, start: start };
  }

  /* 被困自救 0x49e690（證實）：state34、火焰表<200ms、危險無或>1000ms */
  function trappedSelfRescue(bot, world, info) {
    if (!bot || !(bot.trapped > 0)) return false;
    if (specialState(bot) !== 34) return false;
    info = info || dangerInfo(world);
    var t = tileOf(world, bot), k = key(t.x, t.y);
    var flame = info.flame[k], danger = info.danger[k];
    var literal = flame !== undefined && flame * 1000 < CONSTANTS.trappedFlameMs &&
      (danger === undefined || danger * 1000 > CONSTANTS.trappedDangerMs);
    if (literal) return true;
    /* 單機 fallback（推定揭露）：逾時前 1s 自救，避免有針等死 */
    return bot.trapped <= 1.0 &&
      (danger === undefined || danger * 1000 > CONSTANTS.trappedDangerMs);
  }

  function actionCode(dir, place, useItem) {
    if (useItem) return 5;
    if (place) return 4;
    return dir && DIR_BY_NAME[dir] ? DIR_BY_NAME[dir].code : -1;
  }
  function outputDir(bot, dir) {
    if (!dir) return null;
    /* 反向狀態動作分派方向+2（證實）；engine moveEntity 亦翻轉，
       故輸出反向補償，實際移動朝目標（A15-23） */
    if (bot && bot.reverse > 0) return OPPOSITE[dir]; /* R50 香蕉Slide不反轉(0x48a990),移除slip補償 */
    return dir;
  }
  /* 跟隨容差（證實值、座標系對應推定）：目標格中心、|dx|<9、-14<dy<4 */
  function arrivedAtCell(bot, cell) {
    var tx = cell.x * 40 + 20, ty = cell.y * 40 + 20;
    var dx = num(bot.x, tx) - tx, dy = num(bot.y, ty) - ty;
    return Math.abs(dx) < 7 && Math.abs(dy) < 7; /* R18:半徑13 AABB須完全在格內(7+13<20),否則逃生格仍壓鄰格水柱被困 */
  }
  function dirTowardCell(bot, tile, cell) {
    var tx = cell.x * 40 + 20, ty = cell.y * 40 + 20;
    var dx = tx - num(bot.x, tile.x * 40 + 20);
    var dy = ty - num(bot.y, tile.y * 40 + 20);
    var stepX = cell.x - tile.x, stepY = cell.y - tile.y;
    /* R18 對齊修正:舊分支以相鄰格中心距離判定永遠不成立(死碼),
       改以目前格中心偏移判定,偏移>7px(20-13)先對齊再轉向,防切角卡牆 */
    var offX = num(bot.x, tile.x * 40 + 20) - (tile.x * 40 + 20);
    var offY = num(bot.y, tile.y * 40 + 20) - (tile.y * 40 + 20);
    if (stepX !== 0 && Math.abs(offY) > 7)
      return offY > 0 ? 'up' : 'down';
    if (stepY !== 0 && Math.abs(offX) > 7)
      return offX > 0 ? 'left' : 'right';
    if (stepX > 0) return 'right';
    if (stepX < 0) return 'left';
    if (stepY > 0) return 'down';
    if (stepY < 0) return 'up';
    if (Math.abs(dx) >= 6) return dx > 0 ? 'right' : 'left';
    if (dy >= 4) return 'down';
    if (dy <= -4) return 'up'; /* R16 死區-8..4使AI停格邊緣自殺 */
    return null;
  }

  function sanitizeBot(bot) {
    if (!bot || typeof bot !== 'object') return null;
    if (!bot.ai || typeof bot.ai !== 'object') bot.ai = {};
    var ai = bot.ai;
    if (!isFinite(ai.timer)) ai.timer = 0;
    if (!isFinite(ai.tickAcc)) ai.tickAcc = 1; /* 首 tick 立即決策 */
    if (!isFinite(ai.aggression)) ai.aggression = 0.8;
    if (!isFinite(ai.caution)) ai.caution = 0.95;
    ai.think = 0.03;
    bot.speedLv = speedOf(bot);
    bot.power = powerOf(bot);
    if (!isFinite(bot.maxBalloons)) bot.maxBalloons = 1;
    if (!isFinite(bot.cooldown)) bot.cooldown = 0;
    if (!isFinite(bot.trapped)) bot.trapped = 0;
    if (!isFinite(bot.x) || !isFinite(bot.y)) { /* R45 NaN回出生格,不瞬移(0,0)實體格 */
      bot.x = (bot.spawnGx != null ? bot.spawnGx * 40 + 20 : 60);
      bot.y = (bot.spawnGy != null ? bot.spawnGy * 40 + 20 : 60); }
    return bot;
  }

  function setPath(ai, cells, stateName, pathState, target) {
    ai.pathCells = cells;
    ai.path = [];
    for (var i = 1; i < cells.length; i++) {
      var dx = cells[i].x - cells[i - 1].x, dy = cells[i].y - cells[i - 1].y;
      ai.path.push(dx === 1 && dy === 0 ? 'right' : dx === -1 && dy === 0 ? 'left' :
        dy === 1 && dx === 0 ? 'down' : dy === -1 && dx === 0 ? 'up' : 'teleport50');
    }
    ai.state = stateName;
    ai.pathState = pathState;
    ai.targetCell = target || cells[cells.length - 1];
  }
  function followPath(bot, world, info) {
    var ai = bot.ai, tile = tileOf(world, bot);
    if (!ai.pathCells || !ai.pathCells.length) return null;
    while (ai.pathCells.length > 1 &&
           tile.x === ai.pathCells[1].x && tile.y === ai.pathCells[1].y &&
           arrivedAtCell(bot, ai.pathCells[1]))
      ai.pathCells.shift();
    while (ai.pathCells.length > 1 &&
           tile.x === ai.pathCells[0].x && tile.y === ai.pathCells[0].y &&
           !(tile.x === ai.pathCells[1].x && tile.y === ai.pathCells[1].y))
      break;
    if (ai.pathCells.length === 1) {
      var only = ai.pathCells[0];
      if (tile.x === only.x && tile.y === only.y)
        return arrivedAtCell(bot, only) ? null : dirTowardCell(bot, tile, only);
        /* R16 格邊緣停留:半徑13與鄰格水柱重疊會被炸,須走到格中心 */
      if (Math.abs(only.x - tile.x) + Math.abs(only.y - tile.y) !== 1)
        return undefined; /* 路徑失效 */
      return dirTowardCell(bot, tile, only);
    }
    var next = ai.pathCells[1];
    if (Math.abs(next.x - ai.pathCells[0].x) +
        Math.abs(next.y - ai.pathCells[0].y) !== 1) {
      /* R50 傳送步:走到目前側格中心觸發傳送,傳送後路徑失效重算 */
      if (tile.x === ai.pathCells[0].x && tile.y === ai.pathCells[0].y)
        return arrivedAtCell(bot, ai.pathCells[0]) ? null :
          dirTowardCell(bot, tile, ai.pathCells[0]);
      return undefined;
    }
    if (tile.x === ai.pathCells[0].x && tile.y === ai.pathCells[0].y) {
      if (Math.abs(next.x - tile.x) + Math.abs(next.y - tile.y) !== 1)
        return undefined;
    } else if (tile.x === next.x && tile.y === next.y) {
      ai.pathCells.shift();
      return followPath(bot, world, info);
    } else {
      /* 偏離路徑：找目前格在路徑中的位置，否則失效重算（A15-24） */
      var idx = -1;
      ai.pathCells.forEach(function (c, i) {
        if (c.x === tile.x && c.y === tile.y) idx = i; });
      if (idx < 0) return undefined;
      ai.pathCells = ai.pathCells.slice(idx);
      return followPath(bot, world, info);
    }
    /* 下一格失效（新水球/箱/危險到達時刻）即重規劃 */
    if (!passableFor(world, bot, next.x, next.y, key(tile.x, tile.y), tile.x, tile.y))
      return undefined;
    if (ai.state === 'flee' || ai.state === 'doomed') {
      /* 逃生中允許穿越可通過危險檢查的格 */
      if (!cellSafeAt(bot, info, next.x, next.y, 1) &&
          info.danger[key(next.x, next.y)] !== undefined &&
          info.danger[key(next.x, next.y)] < 0.3)
        return undefined;
    }
    return dirTowardCell(bot, tile, next);
  }

  function nearestTrappedPath(bot, world, info, wantEnemy) {
    var tile = tileOf(world, bot), best = null;
    (world.entities || []).forEach(function (e) {
      if (!e || !e.alive || !(e.trapped > 0) || e === bot) return;
      if (wantEnemy ? !isEnemy(bot, e) : !isTeammate(bot, e)) return;
      if (!isVisible(bot, e)) return;
      var t = tileOf(world, e);
      if (t.x === tile.x && t.y === tile.y) {
        best = { entity: e, cells: [tile], dist: 0 };
        return;
      }
      var p = findPath(bot, world, tile.x, tile.y, function (x, y) {
        return x === t.x && y === t.y; }, info);
      if (p && p.cells && (!best || p.cells.length < best.cells.length))
        best = { entity: e, cells: p.cells, dist: p.cells.length - 1 };
    });
    return best;
  }

  /* 情境用道具（自設觸發，指定種類不經玩家優先序 A15-22） */
  function situationalItem(bot, world, info, tile) {
    if (bot.trapped > 0) return null;
    if ((bot.reverse > 0 || bot.slow > 0 ||
         bot.autoIgnite > 0) && bot.potion > 0) return 'potion'; /* R50 藥水只清三timer(0x488630),slip不觸發 */
    if (bot.scannerItem > 0 && !(bot.scanner > 0) &&
        (world.entities || []).some(function (e) {
          return isEnemy(bot, e) && e.camo > 0; }))
      return 'scannerItem';
    if (bot.ride === 'kart' && bot.fuelItem > 0 && num(bot.fuel, 0) < 240) return 'fuelItem'; /* R50 燃料tick<240警告區 */
    if (bot.ride === 'airshipBroken' && bot.spanner > 0) return 'spanner';
    if (bot.ride === 'railcar' && bot.motor > 0 && bot.rideSpeedLv !== 9) return 'motor';
    if ((bot.ride === 'turtle' || bot.ride === 'octopus0') && bot.can > 0) return 'can';
    if (bot.dart > 0) {
      /* R48 AI射鏢改瞄同行列敵方靜止水球(原版飛鏢目標水球0x48bcc0;AI主動使用無原版證據,單機自設揭露) */
      var dartDir = null;
      (world.balloons || []).forEach(function (b) {
        if (dartDir || b.slide || (b.airT > 0)) return;
        if (b.owner && !isEnemy(bot, b.owner)) return;
        if (b.gx !== tile.x && b.gy !== tile.y) return;
        var d = Math.abs(b.gx - tile.x) + Math.abs(b.gy - tile.y);
        if (d === 0 || d > 6) return;
        var dx = Math.sign(b.gx - tile.x), dy = Math.sign(b.gy - tile.y);
        for (var i = 1; i < d; i++)
          if (gridAt(world, tile.x + dx * i, tile.y + dy * i) !== 0) return;
        dartDir = dx === 1 ? 'right' : dx === -1 ? 'left' :
          dy === 1 ? 'down' : 'up';
      });
      if (dartDir) return { kind: 'dart', dir: dartDir };
    }
    return null;
  }

  /*
   * 主決策：回傳 {dir, place, state, pathState, action, useItem,
   * useItemKind, useTool, throwDir, targetCell, best, scoreGrid}
   */
  function decide(bot, world, dt) {
    var idle = { dir: null, place: false, state: 'idle', pathState: 0,
                 action: -1, useItem: false, useItemKind: null,
                 useTool: false, throwDir: null };
    if (!sanitizeBot(bot) || !world ||
        typeof world.gridAt !== 'function' ||
        typeof world.tileOf !== 'function')
      return idle;
    dt = isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 0.03;
    var ai = bot.ai;
    ai.tickAcc += dt;
    var tile = tileOf(world, bot);
    var info = (world._dangerInfo && world._dangerInfo.balloon)
      ? world._dangerInfo : dangerInfo(world);
    var myKey = key(tile.x, tile.y);
    var myDanger = info.danger[myKey];
    var myFlame = info.flame[myKey];

    /* 啟動延遲 >2300ms（per-bot，證實；engine 亦擋） */
    if (isFinite(bot.aiReadyAt) && isFinite(world.elapsed) &&
        world.elapsed <= bot.aiReadyAt) {
      ai.state = 'wait';
      return { dir: null, place: false, state: 'wait', pathState: 0,
               action: -1, useItem: false, useItemKind: null,
               useTool: false, throwDir: null };
    }

    /* 被困：兩表自救 + 朝安全格/隊友漂移（不隨機亂漂 A15-16） */
    if (bot.trapped > 0) {
      var rescue = trappedSelfRescue(bot, world, info) &&
        (bot.needle > 0 || bot.oxygen > 0);
      ai.timer -= dt;
      if (ai.timer <= 0 || !ai.dir) {
        ai.timer = 0.4;
        var safe = findPath(bot, world, tile.x, tile.y, function (x, y) {
          return gridAt(world, x, y) === 0 && /* R52 箱格非安全目標 */
            info.danger[key(x, y)] === undefined &&
            info.flame[key(x, y)] === undefined;
        }, info, true); /* R55 被困不可推箱(engine trapped不推) */
        if (safe && safe.length) ai.dir = safe[0];
        else {
          var mate = null, mateD = 1e9;
          (world.entities || []).forEach(function (e) {
            if (!isTeammate(bot, e) || e.trapped > 0) return;
            var t = tileOf(world, e);
            var d = Math.abs(t.x - tile.x) + Math.abs(t.y - tile.y);
            if (d < mateD) { mateD = d; mate = t; }
          });
          if (mate && (mate.x !== tile.x || mate.y !== tile.y))
            ai.dir = Math.abs(mate.x - tile.x) >= Math.abs(mate.y - tile.y)
              ? (mate.x > tile.x ? 'right' : 'left')
              : (mate.y > tile.y ? 'down' : 'up');
          else if (!ai.dir) ai.dir = 'left';
        }
      }
      ai.state = 'trapped';
      return { dir: outputDir(bot, ai.dir), place: false, state: 'trapped',
               pathState: 0, action: actionCode(ai.dir, false, rescue),
               useItem: rescue,
               useItemKind: rescue ? (bot.needle > 0 ? 'needle' : 'oxygen') : null,
               useTool: false, throwDir: null };
    }

    /*
     * R18 路徑承諾＋flee 遲滯（對齊原版 +0x344c：有路徑只跟隨，
     * 重算由事件觸發；EVIDENCE15 §2 證實）。舊版每 30ms 全評分
     * 重算＋像素重疊即 flee，形成 flee↔score 邊界極限環原地抖動。
     * 緊急危險才中斷：火焰，或爆炸剩餘 <0.75s（自設遲滯揭露）；
     * 非緊急危險交給評分 BFS 到達時刻檢查（原版無 flee 模式）。
     * 重算事件：無路徑、路徑失效、水球/火焰/道具/存活被困簽名
     * 變化、到達目標；1.5s 保底重算為自設（原版為移動>30px 事件）。
     */
    var centerDanger = myDanger !== undefined || myFlame !== undefined;
    var overlapDanger = false, overlapUrgent = false;
    var bx0 = Math.floor((bot.x - 13) / 40), bx1 = Math.floor((bot.x + 13) / 40);
    var by0 = Math.floor((bot.y - 13) / 40), by1 = Math.floor((bot.y + 13) / 40);
    for (var yy = by0; yy <= by1; yy++)
      for (var xx = bx0; xx <= bx1; xx++) {
        var od = info.danger[key(xx, yy)], of = info.flame[key(xx, yy)];
        if (od !== undefined || of !== undefined) overlapDanger = true;
        if (of !== undefined || (od !== undefined && od < 0.75))
          overlapUrgent = true;
      }
    var inDanger = centerDanger || overlapDanger;
    var urgentDanger = myFlame !== undefined ||
      (myDanger !== undefined && myDanger < 0.75) || overlapUrgent;
    var worldSig = (world.balloons || []).map(function (b) {
        return b.id + '@' + b.gx + ',' + b.gy; }).join(';') + '|' +
      (world.splashes || []).length + '|' + (world.items || []).length + '|' +
      (world.entities || []).map(function (e) {
        return (e.alive ? 1 : 0) + (e.trapped > 0 ? 't' : ''); }).join('');
    var fleeCommitted = ai.state === 'flee' && ai.pathCells &&
      ai.pathCells.length > 0;
    var recompute = !ai.pathCells || ai.tickAcc >= 1.5 ||
      (urgentDanger && !fleeCommitted) ||
      (centerDanger && !fleeCommitted && ai.pathState !== 3) ||
      (worldSig !== ai.worldSig && !fleeCommitted);
    var dir = null;

    if (!recompute) {
      dir = followPath(bot, world, info);
      if (dir === undefined) recompute = true;
    }
    if (recompute) {
      ai.tickAcc = 0;
      ai.thinkTick = true;
      ai.worldSig = worldSig;
      if (urgentDanger || centerDanger) { /* R18 放球後立即逃生,不站等緊急門檻 */
        var flee = findPath(bot, world, tile.x, tile.y, function (x, y) {
          return gridAt(world, x, y) === 0 && /* R52 箱格非逃生目標 */
            info.danger[key(x, y)] === undefined &&
            info.flame[key(x, y)] === undefined;
        }, info, true); /* R55 逃生路徑不推箱,與escapeCheck一致 */
        if (flee && flee.cells && flee.cells.length > 1) {
          setPath(ai, flee.cells, 'flee', 1, flee.goal);
        } else {
          /* 無路可逃：最大化存活（最晚爆炸格）+ 自救道具（A15-06） */
          var r = bfs(bot, world, info, tile.x, tile.y, null);
          var bestCell = tile, bestTime = myDanger === undefined ? 1e9 : myDanger;
          r.order.forEach(function (c) {
            if (gridAt(world, c.x, c.y) === 2) return; /* R52 箱格站不上去 */
            var d = info.danger[key(c.x, c.y)];
            var t = d === undefined ? 1e9 : d;
            if (t > bestTime) { bestTime = t; bestCell = c; }
          });
          var p = (bestCell.x === tile.x && bestCell.y === tile.y)
            ? { cells: [tile] }
            : pathFromParent(r.parent, tile.x, tile.y, bestCell.x, bestCell.y);
          setPath(ai, p && p.cells ? p.cells : [tile], 'doomed', 1, bestCell);
        }
      } else if (bot.ride === 'kart' && num(bot.fuel, 0) < 240 && /* R52 B 燃料tick單位,警告門檻240(0x48af8d) */
          world.gasCells50 && world.gasCells50.length &&
          !world.gasCells50.some(function (g) {
            return g.x === tile.x && g.y === tile.y; })) {
        /* R50 卡丁低油前往GasRight加油(單機一致性推定) */
        var gasSet50 = {};
        world.gasCells50.forEach(function (g) { gasSet50[key(g.x, g.y)] = true; });
        var gasPath50 = findPath(bot, world, tile.x, tile.y, function (x, y) {
          return !!gasSet50[key(x, y)] &&
            info.danger[key(x, y)] === undefined;
        }, info);
        if (gasPath50 && gasPath50.cells && gasPath50.cells.length > 1)
          setPath(ai, gasPath50.cells, 'gas50', 1, gasPath50.goal);
        else setPath(ai, [tile], 'wander', 1, tile);
      } else {
        var pop = nearestTrappedPath(bot, world, info, true);
        var rescuePath = nearestTrappedPath(bot, world, info, false);
        var trappedTarget = null, trappedState = null;
        if (pop && rescuePath)
          trappedTarget = pop.dist <= rescuePath.dist ? pop : rescuePath;
        else trappedTarget = pop || rescuePath;
        if (trappedTarget)
          trappedState = trappedTarget === pop ? 'pop' : 'rescue';
        if (trappedTarget && trappedTarget.cells.length > 1) {
          setPath(ai, trappedTarget.cells, trappedState, 1,
            trappedTarget.cells[trappedTarget.cells.length - 1]);
        } else if (trappedTarget && trappedTarget.cells.length === 1) {
          setPath(ai, [tile], trappedState, 1, tile);
        } else {
          var scored = scoreCells(bot, world, info);
          ai.scoreGrid = scored.score;
          ai.best = scored.best;
          ai.bestCell = scored.bestCell;
          ai.candidate = scored.candidate;
          ai.attack = scored.attack;
          ai.chase = scored.chase;
          if (scored.bestCell) {
            var bk = key(scored.bestCell.x, scored.bestCell.y);
            var path = backtrace(scored.dist, tile.x, tile.y,
              scored.bestCell.x, scored.bestCell.y, world);
            if (path && !scored.pathMark[bk] &&
                (info.danger[bk] !== undefined ||
                 info.flame[bk] !== undefined))
              path = { cells: [tile] }; /* R18 不前往不放球的危險最佳格,防flee來回 */
            if (path && path.cells.length === 1 && !scored.pathMark[bk] &&
                centerDanger) {
              /* R18 防站死（自設揭露）：危險格最佳=自己格時往安全
                 鄰格移動；安全格站定等待為原版行為,不來回踱步 */
              var nb = null, nbScore = -Infinity;
              DIRS.forEach(function (d) {
                var nx = tile.x + d.dx, ny = tile.y + d.dy, nk = key(nx, ny);
                if (!passableFor(world, bot, nx, ny, myKey, tile.x, tile.y)) return;
                if (info.danger[nk] !== undefined ||
                    info.flame[nk] !== undefined) return;
                if (scored.score[nk] > nbScore) {
                  nbScore = scored.score[nk]; nb = { x: nx, y: ny };
                }
              });
              if (nb) setPath(ai, [tile, nb], 'score', 1, nb);
              else setPath(ai, path.cells, 'score', 1, scored.bestCell);
            } else if (path && path.cells.length === 1) {
              /* R18 防站定不玩（自設揭露）：安全格最佳=自己連續
                 （含放球標記但逃生/額度不過而放不了的情形）
                 連續重算仍站定（R21 F5 計數含任何recompute，非僅保底），改主動前往最近箱鄰/道具/敵鄰格 */
              ai.standRecomputes = (ai.standRecomputes || 0) + 1;
              var goal = null;
              if (ai.standRecomputes > 2) {
                var enemyTiles = {};
                (world.entities || []).forEach(function (e) {
                  if (isEnemy(bot, e)) {
                    var et = tileOf(world, e);
                    enemyTiles[key(et.x, et.y)] = true;
                  }
                });
                Object.keys(scored.dist).forEach(function (ck) {
                  var dd = scored.dist[ck];
                  if (!dd || dd < 1) return;
                  var cx = Number(ck.split(',')[0]);
                  var cy = Number(ck.split(',')[1]);
                  if (info.danger[ck] !== undefined ||
                      info.flame[ck] !== undefined) return;
                  var nearBox = DIRS.some(function (d) {
                    return gridAt(world, cx + d.dx, cy + d.dy) === 2; });
                  var nearEnemy = DIRS.some(function (d) {
                    return enemyTiles[key(cx + d.dx, cy + d.dy)]; });
                  var hasItem = (world.items || []).some(function (it) {
                    return it.gx === cx && it.gy === cy; });
                  if ((nearBox || nearEnemy || hasItem) &&
                      (!goal || dd < goal.dist))
                    goal = { x: cx, y: cy, dist: dd, nearBox: nearBox };
                  else if (!goal && (!ai.farGoal || dd > ai.farGoal.dist))
                    ai.farGoal = { x: cx, y: cy, dist: dd, nearBox: false };
                });
                if (!goal) goal = ai.farGoal || null;
                ai.farGoal = null;
              }
              if (goal) {
                var gp = backtrace(scored.dist, tile.x, tile.y, goal.x, goal.y, world);
                ai.standRecomputes = 0;
                if (gp) setPath(ai, gp.cells, 'score',
                  goal.nearBox && balloonCount(world, bot) < bombOf(bot) ? 3 : 1,
                  goal);
                else setPath(ai, path.cells, 'score',
                  scored.pathMark[bk] ? 3 : 1, scored.bestCell);
              } else setPath(ai, path.cells, 'score',
                scored.pathMark[bk] ? 3 : 1, scored.bestCell);
            } else if (path) {
              ai.standRecomputes = 0;
              setPath(ai, path.cells, 'score',
                scored.pathMark[bk] ? 3 : 1, scored.bestCell);
            } else {
              setPath(ai, [tile], 'wander', 1, tile);
            }
          } else {
            /* 無最佳格（全 blocked/不可達）：安全鄰格巡邏（自設） */
            var opts = DIRS.filter(function (d) {
              var nx = tile.x + d.dx, ny = tile.y + d.dy;
              return passableFor(world, bot, nx, ny, myKey, tile.x, tile.y) &&
                info.danger[key(nx, ny)] === undefined &&
                info.flame[key(nx, ny)] === undefined;
            });
            if (opts.length) {
              var od = opts[Math.floor(Math.random() * opts.length)];
              setPath(ai, [tile, { x: tile.x + od.dx, y: tile.y + od.dy }],
                'wander', 1, { x: tile.x + od.dx, y: tile.y + od.dy });
            } else setPath(ai, [tile], 'wander', 1, tile);
          }
        }
      }
      dir = followPath(bot, world, info);
      if (dir === undefined) dir = null;
    }

    /* 到達目標格：狀態 3 才放球，逃生硬門檻（無退路不放 A15-12） */
    var place = false;
    var atTarget = ai.targetCell && tile.x === ai.targetCell.x &&
      tile.y === ai.targetCell.y;
    if (atTarget && arrivedAtCell(bot, ai.targetCell) && ai.pathState === 3 && !urgentDanger &&
        bot.cooldown <= 0 && balloonCount(world, bot) < bombOf(bot) &&
        !balloonAt(world, tile.x, tile.y)) {
      if (escapeCheck(bot, world, tile.x, tile.y, 0, { info: info })) {
        place = true;
        ai.pathCells = null;
        ai.pathState = 0;
        ai.state = 'place';
      }
    }
    if (atTarget && ai.pathState === 1 && arrivedAtCell(bot, ai.targetCell) &&
        ((ai.pathCells && ai.pathCells.length > 1 &&
          (ai.state === 'score' || ai.state === 'wander' ||
           ai.state === 'pop' || ai.state === 'rescue')) ||
         (ai.state === 'flee' && !overlapDanger))) {
      ai.pathCells = null; /* R18 到達即重算（路徑承諾結束） */
      ai.tickAcc = 1;
    }

    /* 丟球情境（自設）：站自己球上、有手套、朝最近敵方向 */
    var throwDir = null;
    if (!place && !inDanger && bot.glove) {
      var standing = balloonAt(world, tile.x, tile.y);
      if (standing && standing.owner === bot) {
        var nearest = null, nd = 1e9;
        (world.entities || []).forEach(function (e) {
          if (!isEnemy(bot, e) || !isVisible(bot, e)) return;
          var t = tileOf(world, e);
          var d = Math.abs(t.x - tile.x) + Math.abs(t.y - tile.y);
          if (d < nd) { nd = d; nearest = t; }
        });
        if (nearest && nd <= 8)
          throwDir = Math.abs(nearest.x - tile.x) >= Math.abs(nearest.y - tile.y)
            ? (nearest.x > tile.x ? 'right' : 'left')
            : (nearest.y > tile.y ? 'down' : 'up');
      }
    }
    /* 踢球情境（自設）：球在前方、 beyond 空且敵在同線時主動踢 */
    if (!place && !dir && bot.kick && !inDanger) {
      for (var ki = 0; ki < DIRS.length && !dir; ki++) {
        var kd = DIRS[ki];
        var kb = balloonAt(world, tile.x + kd.dx, tile.y + kd.dy);
        if (!kb || kb.slide) continue;
        var bx = tile.x + kd.dx * 2, by = tile.y + kd.dy * 2;
        /* R52 C路 踢入旗標格/有人格滑不動,與engine踢球一致不觸發 */
        if (gridAt(world, bx, by) !== 0 || balloonAt(world, bx, by) ||
            entityAt52(world, bx, by, bot) ||
            (world && typeof world.passStepOk49 === 'function' &&
             !world.passStepOk49(tile.x + kd.dx, tile.y + kd.dy, bx, by))) continue;
        if (info.danger[key(bx, by)] !== undefined) continue;
        var enemyBeyond = (world.entities || []).some(function (e) {
          if (!isEnemy(bot, e) || !isVisible(bot, e)) return false;
          var t = tileOf(world, e);
          return kd.dx !== 0
            ? (t.y === tile.y && Math.sign(t.x - tile.x) === kd.dx)
            : (t.x === tile.x && Math.sign(t.y - tile.y) === kd.dy);
        });
        if (enemyBeyond) dir = kd.name;
      }
    }

    var itemUse = (!place && !inDanger)
      ? situationalItem(bot, world, info, tile) : null;
    var useItemKind = null, itemDir = null;
    if (itemUse) {
      if (typeof itemUse === 'string') useItemKind = itemUse;
      else { useItemKind = itemUse.kind; itemDir = itemUse.dir; }
    }
    var useTool = false;
    if (ai.state === 'doomed' && (bot.spring > 0 || bot.drill > 0))
      useTool = true; /* 無路可逃自救（自設） */
    else if (!inDanger && bot.drill > 0 && dir) {
      var dd = DIR_BY_NAME[dir];
      if (dd && gridAt(world, tile.x + dd.dx, tile.y + dd.dy) === 2)
        useTool = true;
    }

    var outDir = outputDir(bot, dir);
    return { dir: outDir, place: place, state: ai.state || 'wander',
             pathState: ai.pathState || 0,
             action: actionCode(dir, place, !!useItemKind),
             useItem: !!useItemKind, useItemKind: useItemKind,
             itemDir: itemDir, useTool: useTool, throwDir: throwDir,
             targetCell: ai.targetCell || null, best: ai.best,
             scoreGrid: ai.scoreGrid || null };
  }

  /*
   * 個性。等級映射依原版 setter 0x49eda0 精確跳表（R40 靜態核對
   * 索引表 0x49ee20／跳表 0x49ee0c，唯一呼叫點 0x442308 開局
   * 逐座位迴圈）：1→(+0x345c=3,+0x3460=1)、16→(2,1)、31→(1,1)、
   * 46→(0,0)，其餘值（2-15/17-30/32-45/47+）no-op，保留建構子
   * 0x49e210 初值 (0,0)。舊版「中間值內插」（<=16→2、>16→1）與
   * 跳表矛盾，R40 移除；練習預設未調整的 lv10 因此落入查表分支
   * （原版練習初始等級值未證實，屬引擎預設揭露）。levelField 只
   * 影響道具價值（wrapper 0x4a0330：3→800、2→1、其餘查表）；
   * levelFlag（+0x3460）原版只寫未見讀取（全檔直接位移搜尋），
   * 僅保存不接線。難度/aggression/caution 原版無對應欄位（setter
   * 只寫上述兩整數欄位），為單機自設死參數，decide 不讀取、
   * 不自創接線；難度實質差異只有引擎速度偏移（engine.js）。
   * isPractice 參數保留相容呼叫端，原版 setter 不以練習模式分流
   * （呼叫點條件為座位旗標），故映射不依 isPractice 改變。
   * think 固定 30ms tick（證實），timer 初值 0（A15-01）。
   */
  function makePersonality(difficulty, level, index, isPractice) {
    var base = {
      easy: { aggression: 0.55, caution: 0.85 },
      normal: { aggression: 0.80, caution: 0.95 },
      hard: { aggression: 0.97, caution: 0.99 }
    }[difficulty] || { aggression: 0.80, caution: 0.95 };
    var lv = isFinite(level) ? Math.round(level) : 10;
    var idx = isFinite(index) ? index : 0;
    var jitter = (idx - 4) * 0.008; /* 置中，seat1/7 差 0.048（A15-17） */
    var levelField = 0, levelFlag = 0; /* 建構子 0x49e210 初值 */
    if (lv === 1) { levelField = 3; levelFlag = 1; }
    else if (lv === 16) { levelField = 2; levelFlag = 1; }
    else if (lv === 31) { levelField = 1; levelFlag = 1; }
    /* lv===46 與其餘值：setter 分支 (0,0)／no-op，維持初值 */
    return {
      level: lv, levelField: levelField, levelFlag: levelFlag,
      aggression: clamp(base.aggression + jitter, 0.05, 0.97),
      caution: clamp(base.caution, 0.05, 0.99),
      think: 0.03, timer: 0, tickAcc: 1,
      path: null, pathCells: null, pathState: 0, targetCell: null,
      dir: null, state: 'wander', startDelayMs: CONSTANTS.startDelayMs
    };
  }

  return { decide: decide, makePersonality: makePersonality,
           dangerMap: dangerMap, dangerInfo: dangerInfo,
           itemValue: itemValue, scoreCells: scoreCells,
           candidateScore: candidateScore, candidateEval: candidateEval,
           attackEval: attackEval, chaseEval: chaseEval,
           escapeCheck: escapeCheck, hasEscape: hasEscape,
           findPath: findPath, dangerCheckMs: dangerCheckMs,
           trappedSelfRescue: trappedSelfRescue, actionCode: actionCode,
           closedValues: closedValues, rayValues: rayValues,
           enclosedCount: enclosedCount,
           isEnemy: isEnemy, isVisible: isVisible,
           moveMsPerCell: moveMsPerCell, CONSTANTS: CONSTANTS };
})();
