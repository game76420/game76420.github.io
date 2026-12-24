/* 《夢遊先生》HTML5 原生重製引擎 v3
 * 資料由 extractor/extract.py v4 自原 SWF 靜態反編譯產生（v4 修正 MATRIX RotateSkew 對調）
 * （js/game-data.js + js/sound-data.js）。
 * 12fps 時間軸引擎：主時間軸 + 巢狀 sprite、display list、按鈕狀態機
 * （pressed capture）、AS1 動作、WebAudio 音效（44.1kHz SoundInfo 單位、
 * 左右聲道包絡）。不使用 Ruffle、不嵌入 SWF。
 * v2 修正清單見 更新紀錄_v2.md；v3 引擎修正見 更新紀錄_v3.md（宿主適配均明標）。
 */
'use strict';
const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const DATA = window.GAME_DATA;
const stageEl = document.getElementById('stage');
const hintEl = document.getElementById('hint');
if (!DATA) {
  hintEl.textContent = '遊戲資料載入失敗，請確認 js/game-data.js 存在後重新整理。';
  throw new Error('GAME_DATA missing');
}
const STAGE_W = DATA.stage.w, STAGE_H = DATA.stage.h, FPS = DATA.stage.fps;
/* 幀號一律由 DATA.main.labels 推導，不再散落 magic number（證據：主時間軸
 * 標籤 WaitT1=271、Intro=284、Tableau1-5=758/760/762/764/766、Finale=781，
 * 皆 0-based）。啟動時 assert 必要標籤存在，資料異常直接報錯不靜默跑錯幀。 */
const LABELS = DATA.main.labels || {};
for (const need of ['WaitT1', 'Intro', 'Tableau1', 'Tableau2', 'Tableau3',
                    'Tableau4', 'Tableau5', 'Finale']) {
  if (LABELS[need] === undefined) {
    hintEl.textContent = '遊戲資料異常：缺少主時間軸標籤 ' + need + '，請重新整理。';
    throw new Error('missing main label ' + need);
  }
}
const TABLEAU_FRAMES = [1, 2, 3, 4, 5].map(i => LABELS['Tableau' + i]);
const TRANSITION_FRAMES = TABLEAU_FRAMES.slice(0, 4).map(f => f + 1); // 759/761/763/765 過關畫面
const INTRO_FRAME = LABELS.Intro, WAITT1_FRAME = LABELS.WaitT1;
const FINALE_FRAME = LABELS.Finale;
function mainStopAfter(frame) {
  for (let i = frame; i < DATA.main.frameCount; i++) {
    const ev = DATA.main.frames[i][1] || [];
    if (ev.some(e => e[0] === 'a' && e[1].some(a => a[0] === 'Stop'))) return i;
  }
  return frame;
}
const INTRO_STOP_FRAME = mainStopAfter(INTRO_FRAME);   // 299 報紙停格（證據：main f299 Stop）
const FINALE_STOP_FRAME = mainStopAfter(FINALE_FRAME); // 785 結局報紙停格（證據：main f785 Stop）
/* 主選單 Stop 幀證據：main f224 Stop（WaitT1 之前最後一個 Stop）；
 * MENU_FRAME=225 為淡出完成幀（選單按鈕 31/34/37 自 f219 起淡入，
 * f224 停格時仍在淡出尾段），宿主跳選單用 225 呈現完整選單，保留並註明。 */
const MENU_STOP_FRAME = (() => {
  let stop = 224;
  for (let i = 0; i < WAITT1_FRAME; i++) {
    const ev = DATA.main.frames[i][1] || [];
    if (ev.some(e => e[0] === 'a' && e[1].some(a => a[0] === 'Stop'))) stop = i;
  }
  return stop;
})();
const MENU_FRAME = MENU_STOP_FRAME + 1;
const OPENING_END_FRAME = MENU_STOP_FRAME - 5; // f219 選單按鈕出現，之前為開場動畫
/* v4.8 移除存檔讀檔（使用者要求「不需要存檔讀檔功能」，原版有此功能）：
 * 原版存檔相關按鈕一律隱藏且不可點——主選單「載入遊戲」button34
 * （新遊戲31/載入34/離開37，f219 放置）、其他流程的載入 button39/46
 * （同圖形同 FSCommand:load）、過關畫面「儲存遊戲」button238
 * （儲存238/繼續235/離開37，transition 幀 759/761/763/765 放置）。
 * 隱藏在渲染（syncEntry display:none）與命中收集（collectButtonsInto
 * 跳過，含鍵盤 Tab）兩處同時生效；FSCommand save/load 亦改為不執行，
 * 不讀不寫 localStorage（既有存檔資料不清除、只是忽略）。
 * 隱藏後剩餘按鈕往中間靠攏補洞（宿主版面調整）：主選單新遊戲下移、
 * 離開上移各 16.5 單位（原載入鈕與新遊戲間距約 33）；過關畫面繼續/
 * 離開上移 17 單位（原儲存鈕間距約 34）。偏移同時套用到渲染矩陣與
 * 命中矩陣（entryMatrix 共用），看到的位置就是點得到的位置。 */
const HIDDEN_SAVE_BUTTONS = new Set([34, 39, 46, 238]);
function entryMatrix(entry) {
  const m = entry.matrix;
  if (!main || entry.owner !== main) return m;
  let dy = 0;
  if (main.frame <= MENU_FRAME) {
    if (entry.char === 31) dy = 16.5;
    else if (entry.char === 37) dy = -16.5;
  } else if (TRANSITION_FRAMES.includes(main.frame)) {
    if (entry.char === 235 || entry.char === 37) dy = -17;
  }
  if (!dy) return m;
  return [m[0], m[1], m[2], m[3], m[4], m[5] + dy];
}
/* v4.5 起播（開場動畫整段拿掉，使用者要求「開頭第一個動畫拿掉」）：
 * v4.1 已跳過教育網（f57 Stop、sprite6 內含 shape4「教育網」，f58 起
 * 薩爾巴坎開場）；v4.5 再拿掉整個開場段——證據：f58–218 為薩爾巴坎
 * 標誌＋標題開場動畫，選單按鈕 31/34/37 自 f219 起淡入，f224 Stop，
 * MENU_FRAME=225 為淡出完成、選單完整顯示幀。故啟動/restart 直接停在
 * MENU_FRAME（playing=false），首幀即主選單，不播開場、不會自己往下
 * 播進 WaitT1。解讀為整個開場都不播；若使用者想保留標題段再調整。
 * f1 licence GetURL2 與 f30 License 檢查本就被引擎忽略/無效，跳過
 * 無副作用；判定/關卡不變。 */
/* v4.7 字型全統一正黑體（使用者要求「全部統一正黑體」，非原版字型）：
 * UI 與遊戲內所有文字路徑（報紙/標題原明體襯線、Garamond/Times/Arial
 * 路徑）一律用微軟正黑體堆疊；PingFang TC / Noto Sans TC 是非
 * Windows 裝置沒有正黑體時的同類黑體 fallback。粗細/斜體維持原設定。 */
const FONT_STACK = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';
// 舞台尺寸/底色以提取資料為準，不再與 HTML/CSS 硬編重複
stageEl.setAttribute('viewBox',
  `${DATA.stage.x || 0} ${DATA.stage.y || 0} ${STAGE_W} ${STAGE_H}`);
stageEl.style.background = DATA.stage.bg;
// 按鈕 hit 判定用 SVG hit shape 路徑（SVGGeometryElement.isPointInFill/Stroke）
const hitPathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
hitPathEl.setAttribute('fill-rule', 'evenodd');

/* ---------- 繁體中文翻譯（DefineText 靜態文字；圖形內文字由提取器
 * shapeTextZh 全中文取代，與 image/ SVG 同源，v2 起已非保留原樣） ---------- */
const TEXT_ZH = {
  17: ['呈獻'],
  19: ['晚安，史努茲伯格先生  ©™ 薩爾巴坎公司 1999'],
  72: ['魯莽', '駕駛造成', '受害者。'],
  74: ['外交官史努茲伯格', '先生，明天將為超', '高速歐洲之星列車', '主持通車典禮。'],
  78: ['終於通車了！'],
  227: ['白化鱷魚', '在我們下水道裡', '出沒！'],
  228: ['歐洲之星的通車典禮已經', '取消。原定主持典禮的外', '交官史努茲伯格先生，自',
        '昨晚起便失蹤了，至今仍', '下落不明，警方與家屬正', '四處尋找他的蹤影。', ''],
  229: ['傳出失蹤消息！'],
  240: ['恭喜，史努茲伯格先生', '暫時安全了！'],
  624: ['你贏了！', '史努茲伯格先生', '平安回家了！'],
  628: ['史努茲伯格先生將', '在全城市民面前，', '為超高速歐洲之星', '主持通車典禮。'],
  631: ['請上車！', ''],
  // text21 原為「TM」兩字形（font18，main f159 起標誌旁）；全中文一致性改 ™ 符號
  21: ['™'],
};

function charType(id) {
  if (DATA.shapes[id]) return 'shape';
  if (DATA.sprites[id]) return 'sprite';
  if (DATA.buttons[id]) return 'button';
  if (DATA.texts[id]) return 'text';
  if (DATA.editTexts[id]) return 'editText';
  return 'unknown';
}

/* ---------- 矩陣 / 色彩 ---------- */
const IDENT = [1, 0, 0, 1, 0, 0];
const CX_IDENT = [1, 1, 1, 1, 0, 0, 0, 0];
function matMul(m, n) { // m ∘ n（先套 n 再套 m）
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}
function matInvert(m) {
  const det = m[0] * m[3] - m[1] * m[2];
  if (!det) return null;
  return [
    m[3] / det, -m[1] / det, -m[2] / det, m[0] / det,
    (m[2] * m[5] - m[3] * m[4]) / det,
    (m[1] * m[4] - m[0] * m[5]) / det,
  ];
}
function matPoint(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
function cxCombine(parent, child) {
  if (!child) return parent;
  if (!parent) return child;
  const out = new Array(8);
  for (let i = 0; i < 4; i++) {
    out[i] = parent[i] * child[i];
    out[i + 4] = parent[i] * child[i + 4] + parent[i + 4];
  }
  return out;
}
/* RGB mult/add 逐色計算；alpha mult/add 改由群組 opacity 套用（見 syncEntry），
 * 避免多 path shape 重疊填色在淡入/淡出時逐 path 重複合成。
 * 本 SWF alpha add 永遠為 0、alpha mult 為群組不透明度，語意等價於 Flash。 */
function cxColor(cx, c) {
  if (!cx) return `rgba(${c[0]},${c[1]},${c[2]},${c[3] / 255})`;
  const r = Math.max(0, Math.min(255, Math.round(c[0] * cx[0] + cx[4])));
  const g = Math.max(0, Math.min(255, Math.round(c[1] * cx[1] + cx[5])));
  const b = Math.max(0, Math.min(255, Math.round(c[2] * cx[2] + cx[6])));
  return `rgba(${r},${g},${b},${c[3] / 255})`;
}
function cxOpacity(cx) {
  if (!cx) return 1;
  return Math.max(0, Math.min(1, cx[3] + cx[7] / 255));
}

/* ---------- 時間軸實例 ---------- */
const displayCache = new WeakMap(); // def -> [Map frameIndex->entryData]
let buttonsVersion = 0; // display 結構/矩陣變更時遞增，供按鈕清單與 hit 快取失效
const textRescalers = new Set(); // DefineText 中文縮放器，entry 銷毀時移除
function displayAt(def, frameIdx) {
  let perDef = displayCache.get(def);
  if (!perDef) { perDef = []; displayCache.set(def, perDef); }
  if (perDef[frameIdx]) return perDef[frameIdx];
  // 增量快照：自最近的已快取幀往後套 delta，不必每次自 frame0 重掃
  let start = 0;
  const map = new Map();
  for (let i = frameIdx - 1; i >= 0; i--) {
    if (perDef[i]) {
      for (const [k, v] of perDef[i]) map.set(k, v);
      start = i + 1;
      break;
    }
  }
  for (let i = start; i <= frameIdx; i++) {
    for (const op of def.frames[i][0]) {
      if (op.length === 1) map.delete(op[0]);
      else map.set(op[0], {
        depth: op[0], char: op[1], matrix: op[2] || IDENT,
        cx: op[3] || null, name: op[4] || '', clipDepth: op[5] || 0,
      });
    }
  }
  perDef[frameIdx] = map;
  // 快取上限：單一 def 超過 600 幀快照時清掉舊段（保留近 60 幀供 PrevFrame/
  // reset 跳轉），避免 sprite225/539 等千幀時間軸全程累積 Map。
  perDef._count = (perDef._count || 0) + 1;
  if (perDef._count > 600) {
    for (let i = 0; i < frameIdx - 60; i++) {
      if (perDef[i]) { perDef[i] = undefined; perDef._count--; }
    }
  }
  return map;
}

let actionQueue = [];   // {owner, actions} / {owner, sound:[id,info]}
const variables = {};   // 根時間軸變數（如 License）
let main = null;

function createTimeline(def, parent, name, charId) {
  return {
    def, parent: parent || null, name: name || '', charId: charId || 0,
    frame: 0, playing: true, display: new Map(), alive: true,
    entered: false, displayVersion: 0, vars: {},
  };
}
function killEntry(entry) {
  entry.alive = false;
  /* 選擇型 button160 按下即被格子群取代（entry 銷毀），但拖曳放下合成
   * 第二次點擊需要 capture 的 owner/ownerFrame，保留到 pointerup；
   * 一般按鈕維持銷毀即清 capture。 */
  if (capture && capture.entry === entry && entry.char !== 160) capture = null;
  if (entry.built && entry.built.rescalers) {
    for (const fn of entry.built.rescalers) textRescalers.delete(fn);
    entry.built.rescalers = [];
  }
  if (entry.node) { entry.node.remove(); entry.node = null; }
  if (entry.built && entry.built.gradientEls) {
    for (const g of entry.built.gradientEls) g.remove();
    entry.built.gradientEls = [];
  }
  if (entry.child) {
    entry.child.alive = false;
    for (const e of entry.child.display.values()) killEntry(e);
  }
}
function createEntry(owner, data) {
  const entry = {
    depth: data.depth, char: data.char, matrix: data.matrix, cx: data.cx,
    name: data.name, clipDepth: data.clipDepth, child: null,
    btnState: 'idle', owner, alive: true, type: charType(data.char),
  };
  if (charType(data.char) === 'sprite') {
    entry.child = createTimeline(DATA.sprites[data.char], owner, data.name, data.char);
    setFrame(entry.child, 0, true);
  }
  return entry;
}
function setDisplay(inst, targetMap) {
  const next = new Map();
  let changed = false;
  for (const [depth, data] of targetMap) {
    const old = inst.display.get(depth);
    if (old && old.char === data.char) {
      if (old.matrix !== data.matrix || old.name !== data.name) buttonsVersion++;
      old.matrix = data.matrix; old.cx = data.cx;
      old.name = data.name; old.clipDepth = data.clipDepth;
      if (old.child) old.child.name = data.name;
      next.set(depth, old);
    } else {
      if (old) killEntry(old);
      next.set(depth, createEntry(inst, data));
      changed = true;
    }
  }
  for (const [depth, old] of inst.display) {
    if (!next.has(depth)) { killEntry(old); changed = true; }
  }
  inst.display = next;
  if (changed) { inst.displayVersion++; buttonsVersion++; }
}
function setFrame(inst, frameIdx, force) {
  frameIdx = Math.max(0, Math.min(inst.def.frameCount - 1, frameIdx));
  // 同幀 goto/Next/Prev 不重跑該幀動作與音效（playhead 未重新進入）
  if (!force && inst.entered && frameIdx === inst.frame) return;
  inst.frame = frameIdx;
  inst.entered = true;
  const queueMark = actionQueue.length;
  setDisplay(inst, displayAt(inst.def, frameIdx));
  const f = inst.def.frames[frameIdx];
  const events = (f.length > 1 && f[1]) ? f[1] : [];
  // 本幀事件（依原 tag 順序）排在子 sprite 建構事件之前
  const items = events.map(ev => ev[0] === 's'
    ? { owner: inst, sound: ev[1] }
    : { owner: inst, actions: ev[1] });
  actionQueue.splice(queueMark, 0, ...items);
}
function advance(inst) {
  let next = inst.frame + 1;
  if (next >= inst.def.frameCount) next = 0;
  setFrame(inst, next, false); // 單幀 sprite 同幀 early-return，不重跑動作
}
function sortedEntries(inst) {
  // sort 結果快取：display 結構未變（displayVersion 相同）時重用同一陣列
  if (inst._sortedVersion !== inst.displayVersion || !inst._sortedEntries) {
    inst._sortedVersion = inst.displayVersion;
    inst._sortedEntries = [...inst.display.values()].sort((a, b) => a.depth - b.depth);
  }
  return inst._sortedEntries;
}
function collectTimelines(inst, list) {
  list.push(inst);
  for (const e of sortedEntries(inst)) {
    if (e.child) collectTimelines(e.child, list);
  }
}
function tick() {
  const list = [];
  collectTimelines(main, list);
  for (const inst of list) {
    if (inst.alive && inst.playing) {
      advance(inst);
      // 逐時間軸推進後即處理佇列：父幀動作（Stop/Play/NextFrame 對子）
      // 不再等全部時間軸都多進一幀後才生效
      processQueue();
    }
  }
  processQueue();
  updateButtons();
  render();
  updateHintState();
}

/* ---------- 目標解析（tellTarget） ---------- */
function resolveTarget(owner, path) {
  if (path === '' || path === '.') return owner;
  let cur = owner;
  const parts = path.split('/');
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part === '') { if (i === 0) cur = main; continue; }
    if (part === '.') continue;
    if (part === '..') { cur = cur.parent || main; continue; }
    if (part === '_root' || part === '_level0') { cur = main; continue; }
    // 重複實例名：明確取 depth 最高者（不再取決於 Map 插入順序）
    let found = null, foundDepth = -Infinity;
    for (const e of cur.display.values()) {
      if (e.child && e.name.toLowerCase() === part.toLowerCase()
          && e.depth > foundDepth) {
        found = e.child; foundDepth = e.depth;
      }
    }
    if (!found) return null;
    cur = found;
  }
  return cur;
}
function resetButtonStates(inst) {
  for (const e of inst.display.values()) {
    if (charType(e.char) === 'button') e.btnState = 'idle';
    if (e.child) resetButtonStates(e.child);
  }
  if (capture && capture.owner === inst) capture = null;
}

/* ---------- 提示 / FSCommand ---------- */
/* v4.8：存檔讀檔已移除（使用者要求），不再讀寫 localStorage 存檔；
 * currentWhere 只作內部目前關卡紀錄（跳關/where 告知），不持久化。 */
const MUTE_KEY = 'sleepwalker-muted';
let currentWhere = 1;
let hintFlashUntil = 0;
let hintTimer = null;
function mortTimeline() {
  if (!main) return null;
  for (const e of main.display.values()) {
    if (e.child && e.name === 'Mort') return e.child;
  }
  return null;
}
/* 死亡期間判定（證據：sprite232 Mort 實例置於 Tableau 幀，Stop 段
 * f0/17/35/…/160/183/192；關卡 sprite reset 幀 SetTarget ../Mort Play，
 * 如 sprite225 reset=1044。Mort playing 即死亡段播放中）。 */
function isDying() {
  const mort = mortTimeline();
  return !!(mort && mort.playing && TABLEAU_FRAMES.includes(main.frame));
}
function hasButtonChar(charId) {
  return collectButtons(main, IDENT, []).some(b => b.entry.char === charId);
}
function stateHint() {
  const base = '滑鼠或觸控點擊場景中的障礙物，幫助夢遊的先生安全通過。';
  if (!main) return base;
  const f = main.frame;
  if (userPaused) return '已暫停 — 按 Esc 或 P 繼續。';
  let text;
  if (isDying()) {
    // 死亡凍結期間不叫玩家點障礙（點擊跳過死亡段缺證據幀語意，見 v3 紀錄待證據）
    text = '哎呀，先生出事了 — 正在回到安全的地方，請稍候…';
  } else if (f < OPENING_END_FRAME) {
    text = '開場動畫 — 點擊畫面或按 Esc 跳到選單。';
  } else if (f <= MENU_FRAME) {
    text = '新遊戲／離開（回主選單；要結束遊戲請關閉分頁）；'
      + '也可開「☰ 選單」的「關卡選擇」直接開始任一關。';
  } else if (f >= INTRO_FRAME && f < TABLEAU_FRAMES[0]) {
    // 介紹 hint 時機（證據：button86 經 sprite87 於 main f299 起出現，
    // f284-298 動畫段尚無可點按鈕，不寫可點）
    if (f < INTRO_STOP_FRAME) text = '介紹動畫播放中，請稍候…';
    else if (!main.playing) text = '介紹 — 點擊報紙繼續，或點「跳過介紹」。';
    else if (hasButtonChar(86)) text = '介紹動畫播放中 — 點「跳過介紹」可直接開始。';
    else text = '介紹動畫播放中，請稍候…';
  } else if (TABLEAU_FRAMES.includes(f)) {
    text = '點擊場景中的障礙物，幫助夢遊的先生安全通過；時機很重要，太早或太晚都會出事。'
      + '想換關可開「☰ 選單」的「關卡選擇」直接跳關，不用回主選單。';
  } else if (TRANSITION_FRAMES.includes(f)) {
    text = '繼續下一關／離開回選單。';
  } else if (f > TABLEAU_FRAMES[4] && f < FINALE_STOP_FRAME) {
    text = '結局動畫播放中，請稍候…';
  } else if (f === FINALE_STOP_FRAME) {
    text = '結局 — 點擊報紙看結尾。';
  } else if (f > FINALE_STOP_FRAME) {
    text = '結尾動畫播放中，播完將回到主選單。';
  } else if (f > MENU_FRAME && f < INTRO_FRAME) {
    text = collectButtons(main, IDENT, []).length
      ? '請選擇新遊戲。' : '載入中，請稍候…';
  } else {
    text = base;
  }
  // 手勢前音效被 autoplay 政策丟棄，明示點擊開啟（宿主適配）
  if (!audioUnlocked) text = '點擊畫面開啟音效。' + text;
  return text;
}
let lastHintState = '';
function updateHintState() {
  if (Date.now() < hintFlashUntil) return;
  const text = stateHint();
  if (text !== lastHintState) {
    lastHintState = text;
    hintEl.textContent = text;
  }
  const label = main && main.frame < OPENING_END_FRAME ? '夢遊先生開場動畫'
    : main && main.frame <= MENU_FRAME ? '夢遊先生主選單'
    : main && TABLEAU_FRAMES.includes(main.frame) ? '夢遊先生遊戲關卡'
    : '夢遊先生遊戲畫面';
  if (stageEl.getAttribute('aria-label') !== label) {
    stageEl.setAttribute('aria-label', label);
  }
}
function flashHint(text, durationMs) {
  const dur = durationMs || 2600;
  hintEl.textContent = text;
  hintFlashUntil = Date.now() + dur;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => {
    hintFlashUntil = 0;
    lastHintState = '';
    updateHintState();
  }, dur);
}
/* v4.6 關卡選擇（宿主追加，非原版選單）；v4.11 使用者要求
 * 「不用回到主選單也可以直接跳關」——「關卡選擇」五鈕在漢堡面板內
 * 常駐顯示（CSS 不再以 at-menu 門控），主選單/介紹/關卡進行中/
 * 過場/結局/死亡段皆可跳。body.at-menu 仍依主選單狀態切換，
 * 供 index.html 面板自動收起 observer 與回主選單判斷使用。
 * 目前關卡標示：main 停在 TableauN 幀時第 N 鈕加 .is-current 與
 * aria-current（跳關入口幀/介紹/結局等非關卡幀不標示）。
 * 由 render() 每次同步（狀態變化必經 render/tick），不輪詢猜測；
 * class/標示未變時不寫 DOM。 */
const levelBtnEls = [...document.querySelectorAll('.levelBtn')];
let markedLevel = 0;
function syncMenuClass() {
  const atMenu = !!(main && main.frame <= MENU_FRAME);
  if (document.body.classList.contains('at-menu') !== atMenu) {
    document.body.classList.toggle('at-menu', atMenu);
  }
  const cur = main ? TABLEAU_FRAMES.indexOf(main.frame) + 1 : 0;
  if (cur !== markedLevel) {
    markedLevel = cur;
    for (const b of levelBtnEls) {
      const on = Number(b.dataset.level) === cur;
      b.classList.toggle('is-current', on);
      if (on) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    }
  }
}
function gotoMenu(message) {
  if (userPaused) setPaused(false);
  stopAllSounds(); // 世代遞增，解碼中的待播音效一併取消
  capture = null;
  pointer.down = false;
  setFrame(main, MENU_FRAME, true);
  main.playing = false;
  resetButtonStates(main);
  processQueue();
  render();
  updateHintState();
  if (message) flashHint(message);
}
/* 直接進第 where 關（v4.6 關卡選擇使用；原 FSCommand load 同路徑）：
 * 入口跳 WaitForFrame 幀，資料已全載入，直接進關卡，不閃現選單按鈕。
 * 證據：第 1 關 WaitT1 標籤=271；第 2-5 關入口 f234/244/254/264
 * 皆為 WaitForFrame(TableauN)+GotoFrame(TableauN) 幀，Tableau1-5
 * 為 f758/760/762/764/766。不涉及存檔（v4.8 已移除存檔讀檔）。 */
function enterLevel(where, message) {
  currentWhere = where;
  stopAllSounds(); // 世代遞增，上一關循環/解碼中待播音效一併取消
  /* v4.11 遊戲中跳關：清掉上一狀態待執行的動作/音效佇列，避免舊幀
   * 排入的 GotoFrame/音效在新關卡被 processQueue 誤執行。入口幀
   * display 不含 Tableau/Mort，setFrame 會銷毀舊關卡全部實例
   * （Var 裝置/Mort/按鈕狀態隨之重置），新關卡自 frame0 重建；
   * 跳目前關即重開該關。 */
  actionQueue = [];
  capture = null;
  pointer.down = false;
  pointer.id = null;
  const entryFrame = { 1: WAITT1_FRAME, 2: 234, 3: 244, 4: 254, 5: 264 }[where];
  setFrame(main, entryFrame, true);
  main.playing = true;
  resetButtonStates(main);
  render(); // 立即同步 body.at-menu 與目前關卡標示
  if (message) flashHint(message);
}
/* v4.6 關卡選擇（宿主追加功能，非原版選單——原版只有
 * 新遊戲/載入遊戲/離開，載入已於 v4.8 移除）：五關全開放不鎖，
 * 點任一關重用 enterLevel 入口幀路徑直接跳該關；判定/關卡邏輯
 * 不變。index.html 按鈕以自訂事件轉交至此。
 * v4.11：移除「只在主選單跳關」守衛（使用者要求遊戲中直接跳關）——
 * 主選單/介紹/五關進行中（含先生走動、死亡段）/過場/結局/暫停中
 * 皆受理；跳關前解除暫停、清鍵盤焦點與 pointer capture，enterLevel
 * 再清動作佇列與全部音效，狀態完整重置（見 enterLevel 註解）。 */
function jumpToLevel(n) {
  n = Number(n);
  if (!Number.isInteger(n) || n < 1 || n > 5) return;
  if (!main) return;
  unlockAudio(); // 按鈕點擊即手勢，順便解鎖音效
  if (userPaused) setPaused(false);
  focusEntry = null;
  keyboardMode = false;
  resetPointer();
  enterLevel(n, '已跳到第 ' + n + ' 關');
}
window.addEventListener('sleepwalker:jump-level', ev => {
  jumpToLevel(ev && ev.detail && ev.detail.level);
});
function handleGetURL(url, target) {
  if (url.startsWith('FSCommand:')) {
    const cmd = url.slice('FSCommand:'.length);
    if (cmd === 'where') {
      // where 只告知目前關卡（內部紀錄，不持久化）
      const n = parseInt(target, 10);
      if (n >= 1 && n <= 5) currentWhere = n;
    }
    // v4.8：FSCommand save/load 不執行（使用者要求移除存檔讀檔；
    // 對應按鈕已隱藏，此處再保底不讀不寫 localStorage）。
    return;
  }
  if (url === 'menu.htm') { gotoMenu('已回到主選單。'); return; }
  // SnoozTheme.htm（外部 MIDI 背景音樂，target=midi 共 5 處）不在 SWF 內，無法還原。
  if (DEBUG) console.info('[GetURL 忽略]', url, target);
}

/* ---------- AS1 動作執行 ---------- */
function executeActions(owner, actions) {
  let target = owner;
  const stack = [];
  let pc = 0, guard = 0;
  while (pc < actions.length && guard++ < 10000) {
    const a = actions[pc++];
    switch (a[0]) {
      case 'Play': if (target) target.playing = true; break;
      case 'Stop': if (target) target.playing = false; break;
      case 'NextFrame':
        if (target) {
          setFrame(target, Math.min(target.frame + 1, target.def.frameCount - 1));
          target.playing = false;
        }
        break;
      case 'PrevFrame':
        if (target) {
          setFrame(target, Math.max(target.frame - 1, 0));
          target.playing = false;
        }
        break;
      case 'GotoFrame':
        if (target) {
          setFrame(target, a[1]);
          target.playing = false;
          resetButtonStates(target);
        }
        break;
      case 'GotoLabel': {
        // 原版標籤大小寫不一致（如 GotoLabel 'EgoutOk' vs 幀標籤 'EgoutOK'），Flash 不分大小寫
        if (target) {
          const key = Object.keys(target.def.labels)
            .find(k => k.toLowerCase() === a[1].toLowerCase());
          if (key !== undefined) {
            setFrame(target, target.def.labels[key]);
            target.playing = false;
            resetButtonStates(target);
          } else if (DEBUG) {
            // 原版死路徑保留（如 sprite467 GotoLabel 'Tombe' 無標籤），僅記錄
            console.info('[GotoLabel 無標籤]', a[1]);
          }
        }
        break;
      }
      case 'SetTarget':
        target = resolveTarget(owner, a[1]);
        if (!target && DEBUG) console.info('[SetTarget 無目標]', a[1]);
        break;
      case 'WaitForFrame':
        // 全部幀皆已載入（本機資料），永遠通過；未載入時才跳過 a[2] 個動作
        if (target && a[1] >= target.def.frameCount) pc += a[2];
        break;
      case 'GetURL': handleGetURL(a[1], a[2]); break;
      case 'GetURL2':
        // Licence 外部變數載入（loadVariables）：離線不載入，License 變數維持未定義，
        // Test 幀檢查 StringEquals(License,"expire") 為假，正常進入 Start。
        if (DEBUG) console.info('[GetURL2 忽略] Licence loadVariables');
        break;
      case 'Push': for (const v of a[1]) stack.push(v); break;
      case 'GetVariable': {
        const name = String(stack.pop() ?? '');
        const colon = name.lastIndexOf(':');
        if (colon >= 0) {
          const path = name.slice(0, colon) || '/';
          const key = name.slice(colon + 1);
          const inst = resolveTarget(owner, path);
          stack.push(inst === main || !inst ? (variables[key] ?? '')
            : (inst.vars[key] ?? variables[key] ?? ''));
        } else {
          // 語意正確化（宿主適配明標）：無路徑變數屬目前 target 時間軸而非
          // owner；原版 SetVariable 0 次、GetVariable 僅 Licence 檢查，
          // 此改不影響任何原版路徑。target 為主時間軸時用根變數表。
          const inst = target || owner;
          stack.push(inst === main ? (variables[name] ?? '')
            : (inst.vars[name] ?? variables[name] ?? ''));
        }
        break;
      }
      case 'SetVariable': {
        const value = stack.pop();
        const name = String(stack.pop() ?? '');
        const colon = name.lastIndexOf(':');
        if (colon >= 0) {
          const inst = resolveTarget(owner, name.slice(0, colon) || '/');
          if (inst && inst !== main) inst.vars[name.slice(colon + 1)] = value;
          else variables[name.slice(colon + 1)] = value;
        } else {
          const inst = target || owner;
          if (inst === main) variables[name] = value;
          else inst.vars[name] = value;
        }
        break;
      }
      case 'StringEquals': {
        const b = stack.pop(), c = stack.pop();
        stack.push(String(c ?? '') === String(b ?? ''));
        break;
      }
      case 'Not': stack.push(!stack.pop()); break;
      case 'If': if (stack.pop()) pc = a[1]; break;
      case 'Jump': pc = a[1]; break;
      case 'StopSounds': stopAllSounds(); break;
      default: if (DEBUG) console.info('[未支援動作]', a[0]);
    }
  }
  if (guard >= 10000 && DEBUG) console.warn('[動作 guard 觸頂]', actions.length);
}
function processQueue() {
  let guard = 0;
  while (actionQueue.length && guard++ < 100000) {
    const item = actionQueue.shift();
    if (item.owner && item.owner.alive === false) continue;
    if (item.sound) playSound(item.sound[0], item.sound[1]);
    else executeActions(item.owner, item.actions);
  }
  if (guard >= 100000 && DEBUG) console.warn('[佇列 guard 觸頂]', actionQueue.length);
}

/* ---------- 音效（WebAudio） ----------
 * SoundInfo 的 inPoint/outPoint/包絡 Pos 單位是 44.1kHz 樣本（非音效取樣率），
 * v1 除以取樣率造成 4-8 倍誤差，v2 修正。
 * file:// 下 fetch 與 MediaElementSource 皆不可用，音效以 base64 內嵌
 * （js/sound-data.js）解碼為 AudioBuffer；sound/ WAV 保留供檢視。 */
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) {}
let audioCtx = null, masterGain = null, audioUnlocked = false;
const soundBuffers = {};   // id -> AudioBuffer
const soundDecoding = {};  // id -> Promise
const activeSounds = new Map(); // id -> Set<source>
/* 待播世代：playSound 在 decode.then 才建 source，stopAll/stopSound 必須
 * 能取消「解碼中」的待播。stopAllSounds 遞增全域世代、stopSound（含
 * syncStop）遞增該 id 世代，then 內比對不符即丟棄。 */
let soundGen = 0;
const soundGenById = {};
let soundSeq = 0; // 全域播放序號，供同時播放上限淘汰真最舊
function ensureAudio() {
  if (audioCtx) return audioCtx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  audioCtx = new AC();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = muted ? 0 : 1;
  masterGain.connect(audioCtx.destination);
  // iOS interrupted / 系統暫停後自動嘗試恢復（暫停/隱藏期間不搶）
  audioCtx.addEventListener('statechange', () => {
    if ((audioCtx.state === 'interrupted' || audioCtx.state === 'suspended')
        && audioUnlocked && !userPaused && !document.hidden) resumeAudio();
  });
  return audioCtx;
}
function resumeAudio() {
  if (!audioCtx) return;
  try {
    const pr = audioCtx.resume();
    if (pr && pr.catch) pr.catch(e => { if (DEBUG) console.info('[resume 失敗]', e); });
  } catch (e) { if (DEBUG) console.info('[resume 失敗]', e); }
}
function decodeSound(id) {
  if (soundBuffers[id]) return Promise.resolve(soundBuffers[id]);
  if (soundDecoding[id]) return soundDecoding[id];
  const b64 = (window.SOUND_DATA || {})[id];
  if (!b64 || !ensureAudio()) return Promise.resolve(null);
  let bytes;
  try {
    const bin = atob(b64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } catch (e) {
    if (DEBUG) console.info('[音效 base64 解碼失敗]', id, e);
    return Promise.resolve(null); // 不快取失敗，下次觸發可重試
  }
  // 舊 Safari decodeAudioData 只有 callback 形式、無 Promise，雙支援包裝
  soundDecoding[id] = new Promise((resolve, reject) => {
    let pr;
    try { pr = audioCtx.decodeAudioData(bytes.buffer, resolve, reject); }
    catch (e) { reject(e); return; }
    if (pr && pr.then) pr.then(resolve, reject);
  }).then(buf => { soundBuffers[id] = buf; return buf; })
    .catch(e => {
      delete soundDecoding[id]; // 失敗不永久快取，允許重試
      if (DEBUG) console.info('[音效解碼失敗]', id, e);
      return null;
    });
  return soundDecoding[id];
}
let predecodeScheduled = false;
function schedulePredecode() {
  if (predecodeScheduled) return;
  predecodeScheduled = true;
  // 分批 idle 預解碼 47 音效：按鈕音（DefineButtonSound 10 鈕）優先，
  // 其餘每批 6 個，避免解鎖瞬間主執行緒長任務卡住首次點擊。
  const btnIds = [];
  for (const sounds of Object.values(DATA.buttonSounds || {})) {
    for (const snd of sounds) if (snd && !btnIds.includes(String(snd[0]))) btnIds.push(String(snd[0]));
  }
  const rest = Object.keys(DATA.sounds).filter(id => !btnIds.includes(id));
  const queue = [...btnIds, ...rest];
  const step = () => {
    for (const id of queue.splice(0, 6)) decodeSound(id);
    if (!queue.length) return;
    if (window.requestIdleCallback) requestIdleCallback(step, { timeout: 1000 });
    else setTimeout(step, 30);
  };
  step();
}
function unlockAudio() {
  if (!ensureAudio()) return;
  if ((audioCtx.state === 'suspended' || audioCtx.state === 'interrupted')
      && !userPaused && !document.hidden) {
    resumeAudio();
  }
  if (!audioUnlocked) {
    audioUnlocked = true;
    schedulePredecode();
    lastHintState = '';
    updateHintState(); // 移除「點擊畫面開啟音效」前綴
  }
}
function stopSound(id) {
  soundGenById[id] = (soundGenById[id] || 0) + 1; // 取消該 id 解碼中待播
  const set = activeSounds.get(id);
  if (!set) return;
  for (const src of [...set]) { try { src.stop(); } catch (e) {} }
  set.clear();
}
function stopAllSounds() {
  soundGen++; // 取消全部解碼中待播（gotoMenu/restart/load 皆經此）
  for (const id of [...activeSounds.keys()]) {
    const set = activeSounds.get(id);
    for (const src of [...set]) { try { src.stop(); } catch (e) {} }
    set.clear();
  }
}
function activeCount() {
  let n = 0;
  for (const set of activeSounds.values()) n += set.size;
  return n;
}
function playSound(id, info) {
  info = info || {};
  if (info.syncStop) { stopSound(id); return; }
  if (!DATA.sounds[id]) return;
  if (info.syncNoMultiple && activeSounds.get(id) && activeSounds.get(id).size) return;
  if (!audioUnlocked) {
    if (DEBUG) console.info('[手勢前音效丟棄]', id);
    return; // 手勢前被 autoplay 政策擋下，丟棄短音效（hint 已明示點擊開啟）
  }
  if (!ensureAudio()) return;
  const gen = soundGen, idGen = soundGenById[id] || 0;
  decodeSound(id).then(buf => {
    if (!buf || !audioCtx) return;
    if (gen !== soundGen || idGen !== (soundGenById[id] || 0)) return; // 已被 stop 取消
    if (info.syncNoMultiple && activeSounds.get(id) && activeSounds.get(id).size) return;
    // 同時播放上限 64，超限淘汰最舊（v1 上限 24 直接丟棄新音效）
    while (activeCount() >= 64) {
      // 淘汰真最舊：以全域播放序號最小者為準（非 Map 迭代序）
      let oldest = null, oldestSet = null;
      for (const set of activeSounds.values()) {
        for (const src of set) {
          if (!oldest || src._seq < oldest._seq) { oldest = src; oldestSet = set; }
        }
      }
      if (!oldest) break;
      try { oldest.stop(); } catch (e) {}
      oldestSet.delete(oldest);
    }
    const meta = DATA.sounds[id];
    // inPoint/outPoint 鉗制在音效長度內，避免 start offset 超出 buffer
    const inSec = Math.max(0, Math.min(info.inPoint ? info.inPoint / 44100 : 0,
      Math.max(0, meta.duration - 0.01)));
    const outSec = Math.max(inSec + 0.01, Math.min(
      info.outPoint ? info.outPoint / 44100 : meta.duration, meta.duration));
    const segDur = Math.max(0.01, outSec - inSec);
    const loops = Math.max(1, info.loopCount || 1);
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    // 左右聲道包絡：雙 gain 分別送入 merger 左右聲道（保留聲像掃移）
    const gainL = audioCtx.createGain(), gainR = audioCtx.createGain();
    const merger = audioCtx.createChannelMerger(2);
    src.connect(gainL); src.connect(gainR);
    gainL.connect(merger, 0, 0); gainR.connect(merger, 0, 1);
    merger.connect(masterGain);
    const now = audioCtx.currentTime;
    const env = info.envelope && info.envelope.length ? info.envelope : null;
    const envAt = posSec => {
      if (!env) return [1, 1];
      const pos = posSec * 44100;
      if (pos <= env[0][0]) return [env[0][1] / 32768, env[0][2] / 32768];
      for (let i = 0; i < env.length - 1; i++) {
        if (pos <= env[i + 1][0]) {
          const t = (pos - env[i][0]) / Math.max(1, env[i + 1][0] - env[i][0]);
          return [
            (env[i][1] + (env[i + 1][1] - env[i][1]) * t) / 32768,
            (env[i][2] + (env[i + 1][2] - env[i][2]) * t) / 32768,
          ];
        }
      }
      const last = env[env.length - 1];
      return [last[1] / 32768, last[2] / 32768];
    };
    const [l0, r0] = envAt(inSec);
    gainL.gain.setValueAtTime(Math.min(1, l0), now);
    gainR.gain.setValueAtTime(Math.min(1, r0), now);
    if (env) {
      for (let iter = 0; iter < loops; iter++) {
        for (const pt of env) {
          const ptSec = pt[0] / 44100;
          if (ptSec <= inSec || ptSec > outSec) continue;
          const when = now + iter * segDur + (ptSec - inSec);
          gainL.gain.linearRampToValueAtTime(Math.min(1, pt[1] / 32768), when);
          gainR.gain.linearRampToValueAtTime(Math.min(1, pt[2] / 32768), when);
        }
        const [le, re] = envAt(outSec);
        gainL.gain.linearRampToValueAtTime(Math.min(1, le), now + (iter + 1) * segDur);
        gainR.gain.linearRampToValueAtTime(Math.min(1, re), now + (iter + 1) * segDur);
      }
    }
    src._seq = ++soundSeq;
    if (!activeSounds.has(id)) activeSounds.set(id, new Set());
    activeSounds.get(id).add(src);
    src.onended = () => {
      const set = activeSounds.get(id);
      if (set) set.delete(src);
      try { src.disconnect(); gainL.disconnect(); gainR.disconnect(); merger.disconnect(); }
      catch (e) {}
    };
    if (loops > 1) {
      src.loop = true;
      src.loopStart = inSec;
      src.loopEnd = outSec;
      src.start(now, inSec);
      src.stop(now + segDur * loops);
    } else {
      src.start(now, inSec, segDur);
    }
  });
}

/* ---------- SVG 繪製 ----------
 * 原 SWF 全為向量 shape，渲染層用 inline SVG：每個 shape 一組 <path>
 * （fill-rule evenodd、漸層用 SVG gradient、線條用 stroke），
 * sprite/button/text 以 <g> + transform matrix 對應 display list。
 * RGB cxform 以 JS 計算實際顏色寫入 SVG 屬性；alpha cxform 以群組
 * opacity 套用。DOM 節點依 entry 實例持久化，每幀只同步變化。 */
const SVGNS = 'http://www.w3.org/2000/svg';
const svgDefs = document.createElementNS(SVGNS, 'defs');
const bgRect = document.createElementNS(SVGNS, 'rect');
bgRect.setAttribute('x', DATA.stage.x || 0);
bgRect.setAttribute('y', DATA.stage.y || 0);
bgRect.setAttribute('width', STAGE_W);
bgRect.setAttribute('height', STAGE_H);
bgRect.setAttribute('fill', DATA.stage.bg);
const rootGroup = document.createElementNS(SVGNS, 'g');
const focusRect = document.createElementNS(SVGNS, 'rect');
focusRect.setAttribute('fill', 'none');
focusRect.setAttribute('stroke', '#ffd75e');
focusRect.setAttribute('stroke-width', '2');
focusRect.setAttribute('stroke-dasharray', '5 3');
focusRect.style.display = 'none';
focusRect.style.pointerEvents = 'none';
/* v4.9：滑鼠 hover 矩形方框已依使用者要求移除（原宿主適配 hoverRect），
 * 可點提示只保留游標 pointer；鍵盤 Tab 焦點框 focusRect 保留。 */
stageEl.append(svgDefs, bgRect, rootGroup, focusRect);
svgDefs.appendChild(hitPathEl); // isPointInFill 需節點在 DOM 內（defs 內不渲染）
let gradientSeq = 0;

function svgEl(tag, attrs) {
  const el = document.createElementNS(SVGNS, tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}
function matrixAttr(m) { return `matrix(${m[0]} ${m[1]} ${m[2]} ${m[3]} ${m[4]} ${m[5]})`; }
function cxKey(cx) { return cx ? cx.join(',') : ''; }

/* shape 節點：回傳 {node, recolor(cx), gradientEls} */
function buildShapeNode(id) {
  const sh = DATA.shapes[id];
  const g = svgEl('g');
  const painters = [];
  const gradientEls = [];
  if (!sh) return { node: g, recolor() {}, gradientEls };
  // shape 圖形內文字全中文（提取器 SHAPE_TEXT_ZH，與 image/ SVG 同源）
  const zh = (DATA.shapeTextZh || {})[id];
  const hideF = zh ? (zh.h === 'all' ? new Set(sh.fills.keys()) : new Set(zh.h || [])) : new Set();
  const hideL = zh ? (zh.hl === 'all' ? new Set(sh.lines.keys()) : new Set(zh.hl || [])) : new Set();
  let host = g;
  if (zh && zh.clip) {
    const cid = 'zhclip' + (++gradientSeq);
    const clip = svgEl('clipPath', { id: cid });
    clip.appendChild(svgEl('rect', { x: zh.clip[0], y: zh.clip[1], width: zh.clip[2], height: zh.clip[3] }));
    svgDefs.appendChild(clip);
    gradientEls.push(clip);
    host = svgEl('g', { 'clip-path': `url(#${cid})` });
    g.appendChild(host);
  }
  sh.fills.forEach((f, fi) => {
    if (hideF.has(fi)) return;
    const path = svgEl('path', { d: f.d, 'fill-rule': 'evenodd' });
    if (f.t === 's') {
      painters.push(cx => path.setAttribute('fill', cxColor(cx, f.c)));
    } else if (f.t === 'g') {
      const gid = 'grad' + (++gradientSeq);
      const spread = { 1: 'reflect', 2: 'repeat' }[f.spread || 0] || 'pad';
      const grad = svgEl(f.kind === 'linear' ? 'linearGradient' : 'radialGradient', {
        id: gid, gradientUnits: 'userSpaceOnUse', spreadMethod: spread,
        gradientTransform: matrixAttr(f.m),
      });
      if (f.kind === 'linear') {
        grad.setAttribute('x1', -819.2); grad.setAttribute('y1', 0);
        grad.setAttribute('x2', 819.2); grad.setAttribute('y2', 0);
      } else {
        grad.setAttribute('cx', 0); grad.setAttribute('cy', 0); grad.setAttribute('r', 819.2);
        grad.setAttribute('fx', (f.focal || 0) * 819.2); grad.setAttribute('fy', 0);
      }
      const stopEls = f.stops.map(([ratio, col]) => {
        const stop = svgEl('stop', { offset: ratio / 255 });
        grad.appendChild(stop);
        return [stop, col];
      });
      svgDefs.appendChild(grad);
      gradientEls.push(grad);
      path.setAttribute('fill', `url(#${gid})`);
      painters.push(cx => {
        for (const [stop, col] of stopEls) {
          const rgba = cxColor(cx, col);
          const m = rgba.match(/rgba\((\d+),(\d+),(\d+),([\d.]+)\)/);
          stop.setAttribute('stop-color', `rgb(${m[1]},${m[2]},${m[3]})`);
          stop.setAttribute('stop-opacity', m[4]);
        }
      });
    } else {
      // bitmap fill 本 SWF 不存在；防護：不以 SVG 預設黑填色誤呈現
      path.setAttribute('fill', 'none');
    }
    host.appendChild(path);
  });
  sh.lines.forEach((l, li) => {
    if (hideL.has(li)) return;
    const path = svgEl('path', {
      d: l.d, fill: 'none', 'stroke-width': Math.max(l.w, 0.01),
      'stroke-linejoin': 'round', 'stroke-linecap': 'round',
    });
    painters.push(cx => path.setAttribute('stroke', cxColor(cx, l.c)));
    host.appendChild(path);
  });
  if (zh) {
    for (const [rx, ry, rw, rh, rc] of zh.covers || []) {
      const rect = svgEl('rect', { x: rx, y: ry, width: rw, height: rh });
      painters.push(cx => rect.setAttribute('fill', cxColor(cx, rc)));
      g.appendChild(rect);
    }
    for (const [d, rc] of zh.paths || []) {
      const path = svgEl('path', { d });
      painters.push(cx => path.setAttribute('fill', cxColor(cx, rc)));
      g.appendChild(path);
    }
    for (const t of zh.texts || []) {
      const [txt, tx, ty, size, col, anchor, weight, fam, spacing, rotate, stroke, sw] = t;
      const text = svgEl('text', {
        x: tx, y: ty, 'font-size': size, 'text-anchor': anchor,
        'font-weight': weight, 'letter-spacing': spacing,
        'font-family': FONT_STACK, /* v4.7 全統一正黑體（fam 原明/黑之分不再用） */
      });
      if (rotate) text.setAttribute('transform', `rotate(${rotate} ${tx} ${ty})`);
      if (stroke) {
        text.setAttribute('stroke-width', sw);
        painters.push(cx => text.setAttribute('stroke', cxColor(cx, stroke)));
      }
      painters.push(cx => text.setAttribute('fill', cxColor(cx, col)));
      text.textContent = txt;
      g.appendChild(text);
    }
  }
  return { node: g, recolor(cx) { for (const p of painters) p(cx); }, gradientEls };
}

function buildTextNode(id) {
  const t = DATA.texts[id];
  const g = svgEl('g', { transform: matrixAttr(t.matrix) });
  const painters = [];
  const rescalers = [];
  const zh = TEXT_ZH[id];
  t.records.forEach((r, ri) => {
    const font = DATA.fonts[r.font] || {};
    /* v4.7 全統一正黑體：原 Garamond(font239)/Times/Arial 分流移除，
     * 粗細/斜體仍依原 font 資料。 */
    const weight = font.bold ? '700' : '400';
    const style = font.italic ? 'italic' : 'normal';
    if (zh && zh[ri] !== undefined) {
      const line = zh[ri];
      if (!line) return;
      const size = r.height / 20;
      const text = svgEl('text', {
        'font-size': size, 'font-family': FONT_STACK,
        'font-weight': weight, 'font-style': style,
      });
      text.textContent = line;
      g.appendChild(text);
      // 依原英文行寬縮放 X 貼近版面；量測失敗不鎖定，字型載入後重量測
      let scaled = false;
      const rescale = () => {
        let measured = 0;
        try { measured = text.getComputedTextLength(); } catch (e) {}
        if (!measured) return;
        scaled = true;
        const origWidth = r.glyphs.reduce((s, gg) => s + gg[1], 0) / 20;
        const rawScale = origWidth / measured;
        const scaleX = Math.max(0.55, Math.min(1.3, rawScale));
        if (scaleX !== rawScale && DEBUG) {
          // 鉗制觸及記錄：中文行寬與原英文差異過大，保留鉗制避免過扁/過寬
          console.info('[DefineText scaleX 鉗制]', id, line,
            rawScale.toFixed(2), '->', scaleX);
        }
        text.setAttribute('transform',
          `translate(${r.x / 20} ${r.y / 20}) scale(${scaleX} 1)`);
      };
      const rescaler = () => { scaled = false; rescale(); };
      rescalers.push(rescaler);
      textRescalers.add(rescaler); // entry 銷毀時由 killEntry 移除，不累積
      painters.push(cx => {
        text.setAttribute('fill', cxColor(cx, r.color));
        if (!scaled) rescale();
      });
    } else {
      // 原版字形路徑（向量）
      const glyphs = font.glyphs || [];
      const scale = (r.height / 20) / 1024;
      let x = r.x / 20;
      const paths = [];
      for (const [gi, adv] of r.glyphs) {
        const d = glyphs[gi];
        if (d) {
          const path = svgEl('path', {
            d, 'fill-rule': 'evenodd',
            transform: `translate(${x} ${r.y / 20}) scale(${scale})`,
          });
          g.appendChild(path);
          paths.push(path);
        }
        x += adv / 20;
      }
      painters.push(cx => {
        for (const p of paths) p.setAttribute('fill', cxColor(cx, r.color));
      });
    }
  });
  return { node: g, rescalers, recolor(cx) { for (const p of painters) p(cx); } };
}
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => { for (const fn of [...textRescalers]) fn(); });
}

function buildEditTextNode(id) {
  const t = DATA.editTexts[id];
  const g = svgEl('g');
  /* 刻意不可編輯（宿主適配明標）：editText3（variable=message）僅置於
   * main f32 Licence 幀；Test 幀（f30）檢查 License="expire"，離線不載入
   * Licence 外部變數故永遠 GotoFrame Start，Licence 幀不可達。不做輸入
   * 框、不接鍵盤，僅唯讀呈現變數文字。 */
  g.setAttribute('aria-hidden', 'true');
  g.style.pointerEvents = 'none';
  const clipId = 'editClip' + (++gradientSeq); // 序號 id，同 char 多實例不衝突
  const clip = svgEl('clipPath', { id: clipId });
  clip.appendChild(svgEl('rect', {
    x: t.bounds[0], y: t.bounds[1],
    width: t.bounds[2] - t.bounds[0], height: t.bounds[3] - t.bounds[1],
  }));
  svgDefs.appendChild(clip);
  g.setAttribute('clip-path', `url(#${clipId})`);
  let lastText = null, lastCx = null;
  return {
    node: g,
    gradientEls: [clip],
    recolor(cx) {
      const text = String(variables[t.variable] ?? t.text ?? '');
      const key = cxKey(cx);
      if (text === lastText && key === lastCx) return;
      const textChanged = text !== lastText;
      lastText = text; lastCx = key;
      if (!textChanged) {
        for (const el of g.querySelectorAll('text')) {
          el.setAttribute('fill', cxColor(cx, t.color || [255, 255, 255, 255]));
        }
        return;
      }
      g.textContent = '';
      const size = (t.height || 240) / 20;
      const lineHeight = size + (t.leading || 0) / 20;
      const maxWidth = (t.bounds[2] - t.bounds[0])
        - ((t.leftMargin || 0) + (t.rightMargin || 0)) / 20;
      const rawLines = text.split(/\r\n|\r|\n/);
      const lines = [];
      // wordWrap 以 getComputedTextLength 實測斷行（量測失敗退字寬估計）
      const measureEl = svgEl('text', {
        'font-size': size, 'font-family': FONT_STACK,
      });
      g.appendChild(measureEl);
      const measure = str => {
        if (!str) return 0;
        try {
          measureEl.textContent = str;
          const w = measureEl.getComputedTextLength();
          if (w) return w;
        } catch (e) {}
        return [...str].reduce((sum, ch) =>
          sum + (ch.charCodeAt(0) > 255 ? size : size * 0.55), 0);
      };
      for (const raw of rawLines) {
        if (!t.wordWrap || !raw) { lines.push(raw); continue; }
        let cur = '';
        for (const word of raw.split(/(\s+)/)) {
          if (measure(word) > maxWidth && word.trim()) {
            // 單詞超寬：逐字斷
            if (cur) { lines.push(cur); cur = ''; }
            for (const ch of word) {
              if (measure(cur + ch) > maxWidth && cur) { lines.push(cur); cur = ch; }
              else cur += ch;
            }
            continue;
          }
          const trial = cur + word;
          if (measure(trial) > maxWidth && cur) {
            lines.push(cur); cur = word.trimStart();
          } else cur = trial;
        }
        lines.push(cur);
      }
      measureEl.remove();
      lines.forEach((line, i) => {
        if (!line) return; // 空行保留行高偏移（不 filter 掉）
        const el = svgEl('text', {
          'font-size': size,
          'font-family': FONT_STACK,
          fill: cxColor(cx, t.color || [255, 255, 255, 255]),
          // 基線 = 上緣 + ascent（_sans font2 ascent 約 0.8em），非整行高
          y: t.bounds[1] + size * 0.8 + i * lineHeight,
        });
        if (t.align === 2) {
          el.setAttribute('text-anchor', 'middle');
          el.setAttribute('x', (t.bounds[0] + t.bounds[2]) / 2);
        } else if (t.align === 1) {
          el.setAttribute('text-anchor', 'end');
          el.setAttribute('x', t.bounds[2] - (t.rightMargin || 0) / 20);
        } else {
          el.setAttribute('x', t.bounds[0] + (t.leftMargin || 0) / 20
            + (i === 0 ? (t.indent || 0) / 20 : 0));
        }
        el.textContent = line;
        g.appendChild(el);
      });
    },
  };
}

function buildButtonNode(entry) {
  const btn = DATA.buttons[entry.char];
  const g = svgEl('g');
  const gradientEls = [];
  // 依 record depth 排序渲染（v1 依 tag 序，button235 up record depth=8 會錯層）
  const records = [...btn.records].sort((a, b) => a.depth - b.depth);
  const recordNodes = records.map(r => {
    const rg = svgEl('g', { transform: matrixAttr(r.matrix) });
    const shapeNode = buildShapeNode(r.char);
    gradientEls.push(...(shapeNode.gradientEls || []));
    rg.appendChild(shapeNode.node);
    g.appendChild(rg);
    return { record: r, node: rg, shapeNode };
  });
  return {
    node: g,
    gradientEls,
    recolor(cx) {
      // outDown 顯示 Up 圖形（Flash 按鈕狀態圖），拖回才顯示 Down
      const stateBit = entry.btnState === 'overUp' ? 2
        : entry.btnState === 'overDown' ? 4 : 1;
      for (const rn of recordNodes) {
        const visible = !!(rn.record.state & stateBit);
        rn.node.style.display = visible ? '' : 'none';
        if (visible) {
          rn.node.style.opacity = cxOpacity(rn.record.cx);
          rn.shapeNode.recolor(cxCombine(cx, rn.record.cx));
        }
      }
    },
  };
}

function syncEntry(entry, parentNode, parentCx) {
  if (!entry.node) {
    const type = entry.type || charType(entry.char);
    if (type === 'unknown' && DEBUG && !syncEntry._warned?.has(entry.char)) {
      (syncEntry._warned = syncEntry._warned || new Set()).add(entry.char);
      console.info('[未知 charType]', entry.char);
    }
    if (type === 'shape') entry.built = buildShapeNode(entry.char);
    else if (type === 'text') entry.built = buildTextNode(entry.char);
    else if (type === 'editText') entry.built = buildEditTextNode(entry.char);
    else if (type === 'button') entry.built = buildButtonNode(entry);
    else entry.built = { node: svgEl('g'), recolor() {} }; // sprite 容器
    entry.node = svgEl('g');
    entry.node.appendChild(entry.built.node);
    entry._cxKey = null;
    entry._matrixKey = null;
  }
  if (entry.node.parentNode !== parentNode) parentNode.appendChild(entry.node);
  // v4.8：存檔/載入按鈕隱藏不顯示（命中收集亦跳過，見 collectButtonsInto）
  const hiddenSave = HIDDEN_SAVE_BUTTONS.has(entry.char);
  if (entry._hiddenSave !== hiddenSave) {
    entry._hiddenSave = hiddenSave;
    entry.node.style.display = hiddenSave ? 'none' : '';
  }
  const em = entryMatrix(entry); // v4.8 補洞偏移與命中共用同一矩陣
  const mk = em.join(',');
  if (entry._matrixKey !== mk) {
    entry._matrixKey = mk;
    entry.node.setAttribute('transform', matrixAttr(em));
  }
  const cx = cxCombine(parentCx, entry.cx);
  // 群組 opacity 只套本層 cx（祖先層已各自套用，避免巢狀雙重乘算）
  const opacity = cxOpacity(entry.cx);
  if (entry._opacity !== opacity) {
    entry._opacity = opacity;
    entry.node.style.opacity = opacity >= 1 ? '' : opacity;
  }
  // EditText 變數文字可能在 cx 不變時改變，需每幀檢查
  const key = cxKey(cx) + '|' + entry.btnState;
  if (entry._cxKey !== key || entry.type === 'editText') {
    entry._cxKey = key;
    entry.built.recolor(cx);
  }
  if (entry.child) syncTimeline(entry.child, entry.built.node, cx);
}
function syncTimeline(inst, parentNode, cx) {
  const entries = sortedEntries(inst); // sort 快取，結構未變不重排
  for (const entry of entries) syncEntry(entry, parentNode, cx);
  // DOM 順序只在 display 結構改變時重排（v1 每幀 appendChild 全樹重排）
  if (inst._syncedVersion !== inst.displayVersion) {
    inst._syncedVersion = inst.displayVersion;
    for (const entry of entries) {
      if (entry.node) parentNode.appendChild(entry.node);
    }
  }
}
let renderEnabled = true;
function render() {
  syncMenuClass(); // v4.6/v4.11：at-menu 狀態與目前關卡標示同步
  if (renderEnabled && main) {
    syncTimeline(main, rootGroup, null);
    updateFocusRect();
  }
}

/* ---------- 按鈕命中與狀態機 ----------
 * trackAsMenu 全為 false：按下起始按鈕 capture 期間，其他按鈕不進
 * overDown（A 按下拖到 B 放開不觸發 B；按住期間新出現的格子按鈕
 * 不繼承 down）。cond 旗標：1 Idle→OverUp, 2 OverUp→Idle,
 * 4 OverUp→OverDown, 8 OverDown→OverUp, 16 OverDown→OutDown,
 * 32 OutDown→OverDown, 64 OutDown→Idle, 128 Idle→OverDown,
 * 256 OverDown→Idle。快速跨段時合成中間 transition。 */
const pointer = { x: -9999, y: -9999, down: false, inside: false, id: null,
                  downX: 0, downY: 0 };
let capture = null; // {entry, owner, ownerFrame} 按下起始按鈕
/* SVGGeometryElement 支援偵測：不支援 isPointInFill/Stroke 或 DOMPoint
 * 時退回 bounds 矩形判定，不讓舊瀏覽器整體點不到按鈕（宿主適配）。 */
const HAS_GEOM_HIT = typeof DOMPoint !== 'undefined'
  && typeof hitPathEl.isPointInFill === 'function'
  && typeof hitPathEl.isPointInStroke === 'function';
let buttonsCache = null, buttonsCacheVersion = -1;
function collectButtonsInto(inst, matrix, list) {
  for (const entry of sortedEntries(inst)) {
    if (entry.alive === false) continue;
    if (HIDDEN_SAVE_BUTTONS.has(entry.char)) continue; // v4.8 存檔/載入鈕不可點
    const m = matMul(matrix, entryMatrix(entry));
    if (entry.type === 'button') list.push({ entry, owner: inst, matrix: m });
    else if (entry.type === 'sprite' && entry.child) {
      collectButtonsInto(entry.child, m, list);
    }
  }
  return list;
}
function collectButtons(inst, matrix, list) {
  // 根呼叫快取：display 結構/矩陣未變（buttonsVersion 相同）直接重用，
  // 避免 updateButtons 每 tick 全樹掃描（第一關數百 SVG 節點）。
  if (inst === main && matrix === IDENT) {
    if (buttonsCache && buttonsCacheVersion === buttonsVersion) return buttonsCache;
    buttonsCache = collectButtonsInto(inst, matrix, []);
    buttonsCacheVersion = buttonsVersion;
    return buttonsCache;
  }
  return collectButtonsInto(inst, matrix, list || []);
}
/* button86「跳過介紹」中文 hit（證據：hit record shape85 為原英文外框，
 * 可見 record shape82/83/84 中文 texts 寬於英文字形填色，超出處點不到）。
 * 將 zh texts 估計 bbox 納入命中與 bbox；僅 button86，不擴及其他按鈕判定。 */
function zhTextBBox(btn) {
  if (btn.entry.char !== 86) return null;
  const def = DATA.buttons[btn.entry.char];
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const r of def.records) {
    const zh = (DATA.shapeTextZh || {})[r.char];
    if (!zh || !zh.texts) continue;
    const m = matMul(btn.matrix, r.matrix);
    for (const t of zh.texts) {
      const [txt, tx, ty, size, , anchor, , , spacing] = t;
      const w = [...txt].reduce((sum, ch) =>
        sum + (ch.charCodeAt(0) > 255 ? size : size * 0.55), 0)
        + (spacing || 0) * Math.max(0, txt.length - 1);
      const lx = anchor === 'middle' ? tx - w / 2
        : anchor === 'end' ? tx - w : tx;
      for (const [cx, cy] of [[lx, ty - size], [lx + w, ty - size],
                              [lx, ty + size * 0.25], [lx + w, ty + size * 0.25]]) {
        const [px, py] = matPoint(m, cx, cy);
        x1 = Math.min(x1, px); y1 = Math.min(y1, py);
        x2 = Math.max(x2, px); y2 = Math.max(y2, py);
      }
    }
  }
  return x1 === Infinity ? null : [x1, y1, x2, y2];
}
function buttonBBox(btn) {
  if (btn._bbox) return btn._bbox;
  const def = DATA.buttons[btn.entry.char];
  let records = def.records.filter(r => r.state & 8);
  if (!records.length) records = def.records;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const r of records) {
    const sh = DATA.shapes[r.char];
    if (!sh) continue;
    const m = matMul(btn.matrix, r.matrix);
    for (const [cx, cy] of [[sh.bounds[0], sh.bounds[1]], [sh.bounds[2], sh.bounds[1]],
                            [sh.bounds[0], sh.bounds[3]], [sh.bounds[2], sh.bounds[3]]]) {
      const [px, py] = matPoint(m, cx, cy);
      x1 = Math.min(x1, px); y1 = Math.min(y1, py);
      x2 = Math.max(x2, px); y2 = Math.max(y2, py);
    }
  }
  const zh = zhTextBBox(btn);
  if (zh) {
    x1 = Math.min(x1, zh[0]); y1 = Math.min(y1, zh[1]);
    x2 = Math.max(x2, zh[2]); y2 = Math.max(y2, zh[3]);
  }
  btn._bbox = [x1, y1, x2, y2];
  return btn._bbox;
}
function buttonHit(btn, x, y) {
  const bb = buttonBBox(btn);
  if (x < bb[0] || x > bb[2] || y < bb[1] || y > bb[3]) return false; // bbox 預篩
  const zh = zhTextBBox(btn);
  if (zh && x >= zh[0] && x <= zh[2] && y >= zh[1] && y <= zh[3]) return true;
  if (!HAS_GEOM_HIT) return true; // 無幾何 API：bounds 矩形判定
  const def = DATA.buttons[btn.entry.char];
  let records = def.records.filter(r => r.state & 8);
  if (!records.length) records = def.records;
  try {
    for (const r of records) {
      const inv = matInvert(matMul(btn.matrix, r.matrix));
      if (!inv) continue;
      const [lx, ly] = matPoint(inv, x, y);
      const sh = DATA.shapes[r.char];
      if (!sh) continue;
      const pt = new DOMPoint(lx, ly);
      for (const f of sh.fills) {
        // 大路徑 d 快取：相同 d 不重複 setAttribute（每 tick hit 成本）
        if (hitPathEl._d !== f.d) { hitPathEl._d = f.d; hitPathEl.setAttribute('d', f.d); }
        if (hitPathEl.isPointInFill(pt)) return true;
      }
      for (const l of sh.lines) {
        if (hitPathEl._d !== l.d) { hitPathEl._d = l.d; hitPathEl.setAttribute('d', l.d); }
        const sw = Math.max(l.w, 0.01);
        if (hitPathEl._sw !== sw) {
          hitPathEl._sw = sw;
          hitPathEl.setAttribute('stroke-width', sw);
        }
        if (hitPathEl.isPointInStroke(pt)) return true;
      }
    }
  } catch (e) {
    return true; // 幾何 API 異常退 bounds 矩形判定
  }
  return false;
}
let lastHitCache = null; // {x, y, version, result}
function topButtonAt(x, y) {
  if (lastHitCache && lastHitCache.x === x && lastHitCache.y === y
      && lastHitCache.version === buttonsVersion) {
    return lastHitCache.result;
  }
  const list = collectButtons(main, IDENT, []);
  let result = null;
  for (let i = list.length - 1; i >= 0; i--) {
    if (buttonHit(list[i], x, y)) { result = list[i]; break; }
  }
  lastHitCache = { x, y, version: buttonsVersion, result };
  return result;
}
function transition(entry, owner, cond) {
  const def = DATA.buttons[entry.char];
  const sounds = DATA.buttonSounds[entry.char];
  if (sounds) {
    const idx = { 2: 0, 1: 1, 4: 2, 8: 3 }[cond];
    if (idx !== undefined && sounds[idx]) playSound(sounds[idx][0], sounds[idx][1]);
  }
  for (const ca of def.actions) {
    if (ca.cond & cond) executeActions(owner, ca.actions);
  }
  processQueue();
}
function setBtnState(btn, next, conds) {
  btn.entry.btnState = next;
  for (const cond of conds) {
    if (btn.entry.alive === false) break;
    transition(btn.entry, btn.owner, cond);
  }
}
/* 按下前先走 Idle→OverUp（cond1）：觸控/鍵盤無 hover，若直接設 overUp
 * 再進 overDown，cond1 與 DefineButtonSound over 音（buttonSounds 10 鈕
 * 有 over 音，證據）永遠不觸發。先 transition [1]，updateButtons 再 [4]。 */
function pressButton(btn) {
  if (btn && btn.entry.btnState === 'idle') setBtnState(btn, 'overUp', [1]);
}
function updateButtons() {
  if (!main) return;
  if (userPaused) {
    // 暫停期間模態封鎖舞台按鈕（宿主適配）
    stageEl.style.cursor = 'default';
    return;
  }
  const top = pointer.inside ? topButtonAt(pointer.x, pointer.y) : null;
  const list = collectButtons(main, IDENT, []);
  for (const btn of list) {
    const entry = btn.entry;
    if (entry.alive === false) continue;
    const hit = top && top.entry === entry;
    const st = entry.btnState;
    /* 選擇型拖曳預覽（宿主適配）：button160 按下即展開格子（證據：
     * sprite165/305/432/504/508 f0 button160 cond76 NextFrame，f1 格子群），
     * 拖曳中讓指向的格子進 overUp 顯示原版 hover 幽影（state6 record），
     * 不觸發格子動作（cond1 不在 cond8/76 內）；放開合成第二次點擊。 */
    if (pointer.down && capture && capture.entry.char === 160
        && capture.owner === btn.owner && capture.entry !== entry
        && capture.ownerFrame !== undefined
        && capture.owner.frame !== capture.ownerFrame) {
      if (hit && st === 'idle') setBtnState(btn, 'overUp', [1]);
      else if (!hit && st === 'overUp') setBtnState(btn, 'idle', [2]);
      continue;
    }
    if (pointer.down && capture && capture.entry !== entry) {
      // capture 期間其他按鈕不進 overDown；若先前 hover 則退回 idle
      if (st === 'overUp') setBtnState(btn, 'idle', [2]);
      continue;
    }
    if (pointer.down && !capture) {
      // 在空白處按下：拖入按鈕不觸發（pressed capture 語意）
      if (st === 'overUp') setBtnState(btn, 'idle', [2]);
      continue;
    }
    if (st === 'idle') {
      if (hit && !pointer.down) setBtnState(btn, 'overUp', [1]);
    } else if (st === 'overUp') {
      if (!hit && !pointer.down) setBtnState(btn, 'idle', [2]);
      else if (hit && pointer.down) setBtnState(btn, 'overDown', [4]);
      else if (!hit && pointer.down) setBtnState(btn, 'idle', [2]);
    } else if (st === 'overDown') {
      if (hit && !pointer.down) setBtnState(btn, 'overUp', [8]);
      else if (!hit && pointer.down) setBtnState(btn, 'outDown', [16]);
      else if (!hit && !pointer.down) setBtnState(btn, 'idle', [16, 64]);
    } else if (st === 'outDown') {
      if (hit && pointer.down) setBtnState(btn, 'overDown', [32]);
      else if (!hit && !pointer.down) setBtnState(btn, 'idle', [64]);
      else if (hit && !pointer.down) setBtnState(btn, 'overUp', [32, 8]);
    }
  }
  if (!pointer.down) capture = null;
  stageEl.style.cursor = top && !isDying() ? 'pointer' : 'default';
}
function stagePos(ev) {
  const rect = stageEl.getBoundingClientRect();
  /* v4.3 旋轉橫置輸入映射（宿主適配，不改判定）：body.landscape-mode
   * 且 viewport 直式時 #wrap 被 CSS rotate(90deg)，rect 寬高互換，
   * 舞台 local x 沿螢幕 +y、local y 沿螢幕 -x。內容區（letterbox 後）
   * 沿螢幕 y 長 STAGE_W*scale、沿螢幕 x 寬 STAGE_H*scale，皆置中：
   * stageX 由 clientY 距內容上緣、stageY 由內容右緣距 clientX 換算。
   * viewport 已真橫式時 CSS 解除旋轉，此分支不成立、走原公式。 */
  if (document.body.classList.contains('landscape-mode')
      && window.matchMedia('(orientation: portrait)').matches) {
    const scale = Math.min(rect.height / STAGE_W, rect.width / STAGE_H);
    const top = rect.top + (rect.height - STAGE_W * scale) / 2;
    const right = rect.left + (rect.width + STAGE_H * scale) / 2;
    return [(ev.clientY - top) / scale + (DATA.stage.x || 0),
            (right - ev.clientX) / scale + (DATA.stage.y || 0)];
  }
  // preserveAspectRatio meet 的 letterbox 換算
  const scale = Math.min(rect.width / STAGE_W, rect.height / STAGE_H);
  const ox = rect.left + (rect.width - STAGE_W * scale) / 2;
  const oy = rect.top + (rect.height - STAGE_H * scale) / 2;
  return [(ev.clientX - ox) / scale + (DATA.stage.x || 0),
          (ev.clientY - oy) / scale + (DATA.stage.y || 0)];
}
function pointerInsideStage(x, y) {
  return x >= (DATA.stage.x || 0) && x <= (DATA.stage.x || 0) + STAGE_W
    && y >= (DATA.stage.y || 0) && y <= (DATA.stage.y || 0) + STAGE_H;
}
/* v4.4 輸入接法（宿主適配，不改判定）：pointer 事件改在 window 層接，
 * 自己以 stagePos 判斷是否落在舞台內，不再依賴事件 hit-testing 把事件
 * 送到 SVG 舞台。真機回報「手機橫式無法點畫面」：stagePos 公式本身
 * headless 實測正確，更可能是 Android WebView 在 CSS transform 旋轉
 * （橫置模式）後 hit-testing 不把 pointer 事件送到旋轉後的 SVG，或
 * 真橫式有 overlay/手勢攔截。window 層接事件可繞過 hit-testing：
 * 只要事件有進到頁面，座標落在舞台內就處理；工具列/互動元素與
 * 舞台外座標直接放行，工具列按鈕照常運作、不誤觸舞台邏輯。 */
function isInteractiveTarget(ev) {
  const t = ev.target;
  return !!(t && t.closest
    && t.closest('#toolbar, button, a, input, select, textarea'));
}
let moveQueued = false;
window.addEventListener('pointermove', ev => {
  if (pointer.id !== null && ev.pointerId !== pointer.id) return;
  const [x, y] = stagePos(ev);
  const inside = pointerInsideStage(x, y);
  // 未追蹤中的滑鼠 hover 只在舞台內更新；移出舞台時清 inside 一次。
  if (pointer.id === null && !inside && !pointer.inside) return;
  // 滑鼠移動即回到指標模式，否則鍵盤模式會永久壓住 hover 高亮。
  if (ev.pointerType === 'mouse' && keyboardMode && inside) {
    keyboardMode = false;
    focusEntry = null;
  }
  pointer.x = x; pointer.y = y; pointer.inside = inside;
  if (!moveQueued) {
    moveQueued = true;
    requestAnimationFrame(() => {
      moveQueued = false;
      updateButtons(); render();
    });
  }
});
window.addEventListener('pointerdown', ev => {
  if (ev.button !== 0) return; // 只接受主按鈕（右鍵/中鍵不觸發）
  if (pointer.id !== null) return; // 多點觸控只追蹤第一指
  if (isInteractiveTarget(ev)) return; // 工具列按鈕照常運作，不吞不誤觸
  const [x, y] = stagePos(ev);
  if (!pointerInsideStage(x, y)) return; // 舞台外放行（如點工具列外空白）
  ev.preventDefault();
  unlockAudio();
  if (document.activeElement && document.activeElement.blur) {
    document.activeElement.blur();
  }
  /* 不再 setPointerCapture：window 層本來就收得到 move/up/cancel，
   * 拖曳出舞台也能 releaseOutside；capture 在旋轉/WebView 下反而
   * 可能讓事件被綁到 hit-test 異常的元素。 */
  pointer.id = ev.pointerId;
  pointer.x = x; pointer.y = y; pointer.inside = true;
  pointer.downX = x; pointer.downY = y;
  if (userPaused) {
    // 暫停期間封鎖舞台按鈕（宿主適配模態）；仍允許解鎖音效
    pointer.down = false; pointer.id = null;
    return;
  }
  // 開場動畫點擊跳過（宿主適配；選單按鈕 f219 出現後不再跳過）
  if (main && main.frame < OPENING_END_FRAME && !topButtonAt(x, y)) {
    skipIntro();
    pointer.down = false; pointer.id = null;
    return;
  }
  pointer.down = true;
  const top = pointer.inside ? topButtonAt(x, y) : null;
  capture = top ? { entry: top.entry, owner: top.owner, ownerFrame: top.owner.frame } : null;
  pressButton(top); // 先 cond1（over 音），updateButtons 再進 overDown
  if (!top && main && TABLEAU_FRAMES.includes(main.frame) && !isDying()) {
    // 點錯/點空輕微回饋（宿主適配）：只閃 hint，不改變任何判定/時機
    flashHint('這裡沒有可點的障礙物 — 點場景中的物件試試。', 900);
  }
  updateButtons(); render();
});
function endPointer(ev, cancelled) {
  if (pointer.id !== null && ev.pointerId !== pointer.id) return;
  const [x, y] = stagePos(ev);
  pointer.x = x; pointer.y = y;
  pointer.inside = cancelled ? false : pointerInsideStage(x, y);
  /* 選擇型拖曳放下（宿主適配、僅輸入映射）：button160 按下已展開格子，
   * 按住拖到格子放開等效「第二次點擊」該格子——合成 press（cond1→4）
   * + release（cond8），判定格與點擊窗口不變；僅限 button160 開啟者
   * （五個選擇 sprite 證據見 updateButtons），一般按鈕拖曳取消語意不變。
   * 拖曳距離門檻 4 單位避免原地點擊誤合成格子點擊。 */
  if (!cancelled && pointer.inside && capture
      && capture.entry.char === 160
      && capture.ownerFrame !== undefined
      && capture.owner.frame !== capture.ownerFrame
      && Math.hypot(x - pointer.downX, y - pointer.downY) > 4) {
    const top = topButtonAt(x, y);
    if (top && top.owner === capture.owner && top.entry !== capture.entry) {
      pointer.down = true;
      capture = { entry: top.entry, owner: top.owner, ownerFrame: top.owner.frame };
      pressButton(top);
      updateButtons(); // overDown：cond76 格子在此觸發
      pointer.down = false;
      pointer.id = null;
      updateButtons(); // release：cond8 格子在此觸發
      render();
      return;
    }
  }
  pointer.down = false;
  pointer.id = null;
  updateButtons(); render();
}
window.addEventListener('pointerup', ev => {
  if (ev.button !== 0) return;
  if (pointer.id === null) return; // 非舞台追蹤中的放開（如工具列按鈕）
  endPointer(ev, false);
});
window.addEventListener('pointercancel', ev => {
  if (pointer.id === null) return;
  endPointer(ev, true);
});
stageEl.addEventListener('pointerleave', () => {
  if (!pointer.down) { pointer.inside = false; updateButtons(); render(); }
});
stageEl.addEventListener('contextmenu', ev => ev.preventDefault());
stageEl.addEventListener('wheel', ev => ev.preventDefault(), { passive: false });
function resetPointer() {
  pointer.down = false;
  pointer.id = null;
  pointer.inside = false;
  if (capture && capture.entry.alive !== false) {
    // blur/隱藏時以 releaseOutside 語意收尾，不誤觸 release
    const btn = { entry: capture.entry, owner: capture.owner };
    if (btn.entry.btnState === 'overDown') setBtnState(btn, 'idle', [16, 64]);
    else if (btn.entry.btnState === 'outDown') setBtnState(btn, 'idle', [64]);
    else if (btn.entry.btnState === 'overUp') setBtnState(btn, 'idle', [2]);
  }
  // 拖曳預覽中的格子 overUp 一併退回 idle（不觸發動作）
  if (main) {
    for (const btn of collectButtons(main, IDENT, [])) {
      if (btn.entry.btnState === 'overUp' && (!capture || btn.entry !== capture.entry)) {
        btn.entry.btnState = 'idle';
      }
    }
  }
  capture = null;
  stageEl.style.cursor = 'default';
}
window.addEventListener('blur', () => { resetPointer(); render(); });

/* ---------- 鍵盤操作（宿主適配、非原版規則） ---------- */
let keyboardMode = false;
let focusEntry = null;
function focusableButtons() {
  return collectButtons(main, IDENT, []);
}
function clampRectToStage(rectEl, bb) {
  // 焦點框 clamp 舞台內（如新遊戲 bbox x328-502 超出 500 寬）
  const sx = DATA.stage.x || 0, sy = DATA.stage.y || 0;
  const x1 = Math.max(sx, bb[0] - 2), y1 = Math.max(sy, bb[1] - 2);
  const x2 = Math.min(sx + STAGE_W, bb[2] + 2);
  const y2 = Math.min(sy + STAGE_H, bb[3] + 2);
  rectEl.setAttribute('x', x1);
  rectEl.setAttribute('y', y1);
  rectEl.setAttribute('width', Math.max(4, x2 - x1));
  rectEl.setAttribute('height', Math.max(4, y2 - y1));
  rectEl.style.display = '';
}
function updateFocusRect() {
  if (!keyboardMode || !focusEntry || focusEntry.alive === false) {
    focusRect.style.display = 'none';
  } else {
    const btn = focusableButtons().find(b => b.entry === focusEntry);
    if (!btn) focusRect.style.display = 'none';
    else clampRectToStage(focusRect, buttonBBox(btn));
  }
}
/* Tab 停靠點：舞台按鈕 + 瘦身列（☰/暫停）+ 漢堡面板展開時的面板
 * 按鈕（含關卡選擇五鈕，v4.11 遊戲中亦然；面板收起時不進循環）。
 * 格子群組（同一 owner 超過 8 個
 * 按鈕，如天線 65 格）只佔一個 Tab 停靠點，群組內以方向鍵移動，
 * 不必 Tab 數十次。舞台焦點與 DOM 焦點互斥。 */
function tabStops() {
  const list = focusableButtons();
  const byOwner = new Map();
  for (const btn of list) {
    if (!byOwner.has(btn.owner)) byOwner.set(btn.owner, []);
    byOwner.get(btn.owner).push(btn);
  }
  const stops = [];
  const seenGroups = new Set();
  for (const btn of list) {
    const group = byOwner.get(btn.owner);
    if (group.length > 8) {
      if (seenGroups.has(btn.owner)) continue;
      seenGroups.add(btn.owner);
      const rep = group.find(b => b.entry === focusEntry) || group[0];
      stops.push({ btn: rep });
    } else {
      stops.push({ btn });
    }
  }
  /* v4.7 漢堡：瘦身列 ☰/暫停常駐 Tab；面板展開才納入面板按鈕 */
  const menuBtnEl = document.getElementById('menuBtn');
  const pauseBtnEl = document.getElementById('pauseBtn');
  const menuPanelEl = document.getElementById('menuPanel');
  if (menuBtnEl) stops.push({ toolbar: menuBtnEl });
  if (pauseBtnEl) stops.push({ toolbar: pauseBtnEl });
  if (menuPanelEl && !menuPanelEl.hidden) {
    for (const b of levelBtnEls) stops.push({ toolbar: b });
    for (const id of ['hintToggleBtn', 'landscapeBtn']) {
      const b = document.getElementById(id);
      if (b) stops.push({ toolbar: b });
    }
    stops.push({ toolbar: restartBtn }, { toolbar: muteBtn });
  }
  return stops;
}
function applyTabStop(stop) {
  if (stop.toolbar) {
    keyboardMode = false;
    focusEntry = null;
    stop.toolbar.focus();
  } else {
    keyboardMode = true;
    focusEntry = stop.btn.entry;
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
  }
  render();
}
function moveTabFocus(dir) {
  const stops = tabStops();
  let idx = stops.findIndex(st => st.toolbar
    ? document.activeElement === st.toolbar
    : st.btn.entry === focusEntry);
  idx = idx < 0 ? (dir > 0 ? 0 : stops.length - 1)
    : (idx + dir + stops.length) % stops.length;
  applyTabStop(stops[idx]);
}
/* 方向鍵空間移動：往該方向最近的按鈕中心（格子群組內限制同 owner），
 * 取代舊的循序 ±1，64 格以方向鍵逐格移動。 */
function moveArrowFocus(dx, dy) {
  const list = focusableButtons();
  if (!list.length) { focusEntry = null; return; }
  keyboardMode = true;
  if (document.activeElement && document.activeElement.blur) {
    document.activeElement.blur();
  }
  const cur = list.find(b => b.entry === focusEntry);
  if (!cur) { focusEntry = list[0].entry; render(); return; }
  const group = list.filter(b => b.owner === cur.owner);
  const pool = group.length > 8 ? group : list;
  const cb = buttonBBox(cur);
  const cx = (cb[0] + cb[2]) / 2, cy = (cb[1] + cb[3]) / 2;
  let best = null, bestScore = Infinity;
  for (const btn of pool) {
    if (btn.entry === focusEntry) continue;
    const bb = buttonBBox(btn);
    const px = (bb[0] + bb[2]) / 2 - cx, py = (bb[1] + bb[3]) / 2 - cy;
    const primary = px * dx + py * dy;
    if (primary <= 1) continue;
    const perp = Math.abs(px * dy - py * dx);
    const score = primary + perp * 2;
    if (score < bestScore) { bestScore = score; best = btn; }
  }
  if (best) focusEntry = best.entry;
  render();
}
function activateFocused() {
  if (userPaused) return; // 暫停模態封鎖
  const btn = focusableButtons().find(b => b.entry === focusEntry);
  if (!btn) return;
  const bb = buttonBBox(btn);
  // 在 bbox 內找命中點，模擬按下+放開
  for (let gy = 0; gy <= 10; gy++) for (let gx = 0; gx <= 10; gx++) {
    const x = bb[0] + (bb[2] - bb[0]) * gx / 10;
    const y = bb[1] + (bb[3] - bb[1]) * gy / 10;
    if (buttonHit(btn, x, y)) {
      pointer.x = x; pointer.y = y; pointer.inside = true; pointer.down = true;
      pointer.downX = x; pointer.downY = y;
      capture = { entry: btn.entry, owner: btn.owner, ownerFrame: btn.owner.frame };
      pressButton(btn); // 先 cond1（over 音）再 overDown
      updateButtons();
      pointer.down = false;
      updateButtons();
      render();
      return;
    }
  }
}
let userPaused = false;
function setPaused(v) {
  userPaused = v;
  stageEl.classList.toggle('paused', v); // CSS 覆蓋/變暗由 style.css .paused 處理
  if (v) resetPointer(); // 按住中暫停以 releaseOutside 收尾，不留 stuck 狀態
  if (audioCtx) {
    if (v) { try { audioCtx.suspend(); } catch (e) {} }
    else if (audioUnlocked && !document.hidden) resumeAudio();
  }
  lastHintState = '';
  updateHintState();
  render();
}
function skipIntro() {
  if (!main || main.frame >= OPENING_END_FRAME) return;
  if (userPaused) setPaused(false); // Esc 跳開場清暫停，不帶著暫停進選單
  stopAllSounds();
  setFrame(main, MENU_FRAME, true);
  main.playing = false;
  resetButtonStates(main);
  processQueue();
  render();
  updateHintState();
}
function inMenuFrame() {
  return main && main.frame >= OPENING_END_FRAME && main.frame <= MENU_FRAME;
}
document.addEventListener('keydown', ev => {
  const tag = (document.activeElement || {}).tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  unlockAudio();
  if (ev.key === 'Escape') {
    if (main && main.frame < OPENING_END_FRAME) { skipIntro(); ev.preventDefault(); }
    else if (inMenuFrame()) { ev.preventDefault(); } // 選單 Esc 不暫停
    else { setPaused(!userPaused); ev.preventDefault(); }
  } else if (ev.key === 'p' || ev.key === 'P') {
    if (!inMenuFrame()) setPaused(!userPaused);
  } else if (ev.key === 'Tab') {
    moveTabFocus(ev.shiftKey ? -1 : 1); // 含工具列 restart/mute
    ev.preventDefault();
  } else if (ev.key.startsWith('Arrow')) {
    if (!userPaused) {
      const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0],
                     ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const [dx, dy] = dirs[ev.key] || [1, 0];
      moveArrowFocus(dx, dy);
    }
    ev.preventDefault();
  } else if ((ev.key === 'Enter' || ev.key === ' ') && keyboardMode && focusEntry) {
    // 工具列按鈕有 DOM 焦點時 keyboardMode 為 false，走原生 click，不雙重觸發
    activateFocused();
    ev.preventDefault();
  }
});
document.addEventListener('pointerdown', () => {
  if (keyboardMode) { keyboardMode = false; focusEntry = null; render(); }
}, true);

/* ---------- 工具列 / 主迴圈 ---------- */
function restart(toMenu) {
  stopAllSounds(); // 世代遞增，解碼中待播一併取消
  if (userPaused) setPaused(false);
  actionQueue = [];
  capture = null;
  focusEntry = null;
  keyboardMode = false;
  resetPointer();
  textRescalers.clear(); // 舊 entry 縮放器不跨重啟累積
  buttonsVersion++;      // 按鈕/hit 快取失效
  for (const k of Object.keys(variables)) delete variables[k];
  currentWhere = 1;
  clearTimeout(hintTimer);
  hintFlashUntil = 0;
  lastHintState = '';
  rootGroup.textContent = '';
  for (const g of [...svgDefs.querySelectorAll('linearGradient,radialGradient,clipPath')]) {
    g.remove();
  }
  main = createTimeline(DATA.main, null, '', 0);
  /* v4.5：開場動畫整段拿掉，啟動/restart 直接停主選單（證據見
   * MENU_FRAME 上方註解）；playing=false 停格，不會往下播進 WaitT1。
   * toMenu 參數保留相容既有呼叫（restart(false) 啟動、restart(true)
   * 回主選單），兩者現在同為直接進選單。 */
  void toMenu;
  main.playing = false;
  setFrame(main, MENU_FRAME, true);
  resetButtonStates(main);
  processQueue();
  render();
  updateHintState();
}
const restartBtn = document.getElementById('restartBtn');
restartBtn.addEventListener('pointerdown', unlockAudio);
restartBtn.addEventListener('focus', () => {
  // DOM 焦點與舞台鍵盤焦點互斥
  if (keyboardMode) { keyboardMode = false; focusEntry = null; render(); }
});
/* v4.8：回主選單不用詢問（使用者要求）——點一次直接回主選單，
 * 移除二次確認流程；面板由 at-menu 狀態變化自動收起（index.html）。 */
restartBtn.addEventListener('click', () => {
  restart(true);
  restartBtn.blur();
});
const muteBtn = document.getElementById('muteBtn');
function syncMuteBtn() {
  muteBtn.textContent = muted ? '音效：關' : '音效：開';
  muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
}
muteBtn.addEventListener('pointerdown', unlockAudio);
muteBtn.addEventListener('focus', () => {
  if (keyboardMode) { keyboardMode = false; focusEntry = null; render(); }
});
muteBtn.addEventListener('click', () => {
  unlockAudio();
  muted = !muted;
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
  if (masterGain) masterGain.gain.value = muted ? 0 : 1;
  syncMuteBtn();
  muteBtn.blur();
});
syncMuteBtn();
window.addEventListener('resize', () => render());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    resetPointer();
    if (audioCtx && audioCtx.state === 'running') {
      try { audioCtx.suspend(); } catch (e) {}
    }
  } else {
    lastTime = performance.now();
    accumulator = 0;
    if (audioCtx && audioUnlocked && !userPaused) resumeAudio();
  }
});

restart(false);
const loadingEl = document.getElementById('loading');
if (loadingEl) loadingEl.remove();
if (DEBUG) {
  if (params.get('start')) {
    const label = params.get('start');
    if (main.def.labels[label] !== undefined) {
      setFrame(main, main.def.labels[label], true);
      processQueue(); render();
    }
  }
  if (params.get('frame')) {
    setFrame(main, parseInt(params.get('frame'), 10) || 0, true);
    processQueue(); render();
  }
  const ff = parseInt(params.get('ff') || '0', 10);
  for (let i = 0; i < ff; i++) tick();
}

let lastTime = performance.now(), accumulator = 0;
const pausedParam = DEBUG && params.get('pause') === '1';
function loop(now) {
  requestAnimationFrame(loop);
  if (pausedParam || userPaused || document.hidden) {
    lastTime = now;
    accumulator = 0;
    return;
  }
  // 掉幀時補跑維持 12fps 遊戲速度（上限 1 秒），切 tab 回來不補跑
  accumulator += Math.min(now - lastTime, 1000);
  lastTime = now;
  const step = 1000 / FPS;
  let n = 0;
  while (accumulator >= step && n < 12) { tick(); accumulator -= step; n++; }
  if (n === 12) accumulator = 0;
}
requestAnimationFrame(loop);

/* ---------- 測試 / 除錯介面（僅 ?debug=1） ---------- */
if (DEBUG) {
  const timelineState = (inst, path) => {
    const out = { path, char: inst.charId, name: inst.name, frame: inst.frame + 1,
      frameCount: inst.def.frameCount, playing: inst.playing, children: [] };
    for (const e of [...inst.display.values()].sort((a, b) => a.depth - b.depth)) {
      if (e.child) out.children.push(timelineState(e.child, path + '/' + (e.name || e.char)));
    }
    return out;
  };
  window.__game = {
    data: DATA,
    main: () => main,
    tick, restart, render,
    setRenderEnabled(v) { renderEnabled = !!v; if (v) render(); },
    gotoLabel(label) { setFrame(main, main.def.labels[label], true); processQueue(); render(); },
    gotoFrame(n) { setFrame(main, n, true); processQueue(); render(); },
    state: () => timelineState(main, 'main'),
    buttons() {
      return collectButtons(main, IDENT, []).map(btn => ({
        char: btn.entry.char, ownerChar: btn.owner.charId, ownerName: btn.owner.name,
        state: btn.entry.btnState, bbox: buttonBBox(btn),
        actions: DATA.buttons[btn.entry.char].actions,
      }));
    },
    hitAt(x, y) {
      const top = topButtonAt(x, y);
      return top ? { char: top.entry.char, ownerChar: top.owner.charId, ownerName: top.owner.name } : null;
    },
    click(x, y) {
      pointer.x = x; pointer.y = y; pointer.inside = true; pointer.down = true;
      pointer.downX = x; pointer.downY = y;
      const top = topButtonAt(x, y);
      capture = top ? { entry: top.entry, owner: top.owner, ownerFrame: top.owner.frame } : null;
      pressButton(top);
      updateButtons();
      pointer.down = false;
      updateButtons();
      render();
    },
    press(x, y) {
      pointer.x = x; pointer.y = y; pointer.inside = true; pointer.down = true;
      pointer.downX = x; pointer.downY = y;
      const top = topButtonAt(x, y);
      capture = top ? { entry: top.entry, owner: top.owner, ownerFrame: top.owner.frame } : null;
      pressButton(top);
      updateButtons();
      pointer.down = false;
      updateButtons();
    },
    setPointer(x, y, down) {
      pointer.x = x; pointer.y = y; pointer.inside = true; pointer.down = !!down;
      if (down && !capture) {
        pointer.downX = x; pointer.downY = y;
        const top = topButtonAt(x, y);
        capture = top ? { entry: top.entry, owner: top.owner, ownerFrame: top.owner.frame } : null;
        pressButton(top);
      }
      updateButtons(); render();
    },
    debugState: () => ({
      pointer: { ...pointer },
      capture: capture ? { char: capture.entry.char, ownerChar: capture.owner.charId,
        ownerFrame: capture.ownerFrame, ownerFrameNow: capture.owner.frame } : null,
      paused: userPaused, dying: isDying(),
    }),
    audioState: () => ({
      unlocked: audioUnlocked,
      ctx: audioCtx ? audioCtx.state : 'none',
      active: activeCount(),
      decoded: Object.keys(soundBuffers).length,
    }),
  };
}
