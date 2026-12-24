"use strict";
/* 瘋狂坦克 Fortress 2 Blue HTML5 單機重製 v4
   v3 依原版 build 392 解包映像靜態反編譯復刻：50ms tick 換算、原版鍵位
   （方向/NumPad、Space、F3/F4/F5、F9-F12、Ctrl+C/M）、定點物理換算、
   爆炸/delay/道具/坦克特殊/天氣/鏡頭公式。證據與待證據見
   research/decompile_v3.md；AI、離線流程、觸控與 A/D/W/S、1/2、C/M
   等保留鍵為明標適配。 */
const cv = document.getElementById("game");
const ctx = cv.getContext("2d");
const ui = document.getElementById("ui");
const toastEl = document.getElementById("toast");
const srEl = document.getElementById("srStatus");
const D = window.F2DATA;
const W = 640, H = 480, HUD_H = 103, VIEW_H = H - HUD_H;

// 安全儲存：localStorage 例外（隱私模式/封鎖）時退回記憶體，不讓遊戲死亡
const memStore = {};
const store = {
  _lsFail: false,
  get(k) { if (store._lsFail && k in memStore) return memStore[k];
    try { const v = localStorage.getItem(k); return v == null && k in memStore ? memStore[k] : v; }
    catch (e) { return memStore[k] ?? null; } },
  set(k, v) { memStore[k] = String(v);
    try { localStorage.setItem(k, String(v)); } catch (e) { store._lsFail = true; } },
};
function storeNum(k, def) {
  const raw = store.get(k);
  if (raw == null || raw === "") return def;
  const n = Number(raw);
  return Number.isFinite(n) ? n : def;
}
function storeInt(k, def, lo, hi) {
  return Math.min(hi, Math.max(lo, Math.round(storeNum(k, def))));
}

const TANKS = D.tanks;
const STAGES = D.stages; // 0=Random,1..10 具名,11=空白尾筆（不可選）
const EXTRA_STAGE = { name_zh: "隱藏地圖", name_en: "stage00000（名稱待證據）", metaIdx: 0 };

// 道具 36 種：index = item.dat 記錄序 = 說明指標表序 = icon 幀序（已證實）
const ITEM_DEFS = [
  { id:0,  name:"輔助能量1", cat:"保護", kind:"self", desc:"回復自己 HP 上限 20%" },
  { id:1,  name:"輔助能量2", cat:"保護", kind:"self", desc:"回復自己 HP 上限 40%，用後結束回合" },
  { id:2,  name:"能量彈", cat:"保護", kind:"shot", desc:"落點半徑100內所有坦克回復 HP 30%" },
  { id:3,  name:"全隊能量", cat:"保護", kind:"team", desc:"全隊回復 HP 上限 20%，用後結束回合" },
  { id:4,  name:"護盾", cat:"保護", kind:"self", desc:"完全擋下一次爆炸傷害" },
  { id:5,  name:"隱形", cat:"保護", kind:"self", desc:"4 回合內敵方難以瞄準你" },
  { id:6,  name:"解毒彈A", cat:"保護", kind:"shot", desc:"半徑100內解除固角/固定/能源破壞" },
  { id:7,  name:"解毒彈B", cat:"保護", kind:"shot", desc:"半徑100內解除反轉/暈眩/傻瓜/個人濃霧" },
  { id:8,  name:"固角彈", cat:"干擾", kind:"shot", desc:"落點附近敵人 3 回合不能調整角度" },
  { id:9,  name:"固定彈", cat:"干擾", kind:"shot", desc:"落點附近敵人 3 回合不能移動" },
  { id:10, name:"能源破壞彈", cat:"干擾", kind:"shot", desc:"半徑100內 3 回合蓄力由半力開始" },
  { id:11, name:"反轉彈", cat:"干擾", kind:"shot", desc:"落點附近敵人 3 回合操作反轉" },
  { id:12, name:"暈眩彈", cat:"干擾", kind:"shot", desc:"落點附近敵人 4 回合瞄準不穩" },
  { id:13, name:"傻瓜彈", cat:"干擾", kind:"shot", desc:"落點附近敵人 4 回合分不清敵我" },
  { id:14, name:"濃霧彈", cat:"干擾", kind:"shot", desc:"半徑100內所有坦克個人濃霧 3 回合" },
  { id:15, name:"火焰彈", cat:"能力", kind:"self", desc:"附加下一發：落點產生火災" },
  { id:16, name:"毒氣彈", cat:"能力", kind:"self", desc:"附加下一發：落點產生毒氣雲" },
  { id:17, name:"移動提升", cat:"能力", kind:"self", desc:"5 回合移動距離兩倍" },
  { id:18, name:"增幅牆彈", cat:"氣候", kind:"shot", desc:"落點產生增幅牆 4 回合，穿過威力×1.5" },
  { id:19, name:"雪球彈", cat:"氣候", kind:"self", desc:"立即降雪 4 回合，熄滅火災" },
  { id:20, name:"起霧", cat:"氣候", kind:"self", desc:"立即全場濃霧 4 回合" },
  { id:21, name:"龍捲風彈", cat:"氣候", kind:"shot", desc:"落點出現龍捲風 4 回合" },
  { id:22, name:"竊聽", cat:"氣候", kind:"self", desc:"10 回合得知電腦的武器與道具動向" },
  { id:23, name:"查看道具", cat:"氣候", kind:"self", desc:"查看下一台電腦的道具欄" },
  { id:24, name:"雙發彈", cat:"能力", kind:"self", desc:"同角度同力量自動連續發射兩次" },
  { id:25, name:"威力提升", cat:"能力", kind:"self", desc:"本回合砲彈如穿增幅牆，攻擊 +50%" },
  { id:26, name:"風向轉換", cat:"氣候", kind:"self", desc:"立即全場風向反轉" },
  { id:27, name:"霧燈", cat:"氣候", kind:"self", desc:"全隊 10 回合不受濃霧影響" },
  { id:28, name:"召喚彈", cat:"能力", kind:"shot", desc:"半徑100內所有坦克召喚到射手位置" },
  { id:29, name:"傳送彈", cat:"能力", kind:"shot", desc:"移動到砲彈落點附近" },
  { id:30, name:"解毒彈C", cat:"保護", kind:"shot", desc:"半徑100內解除 A+B 妨礙（不清毒）" },
  { id:31, name:"超級解毒彈", cat:"保護", kind:"shot", desc:"半徑100內只解除中毒" },
  { id:32, name:"衛星彈", cat:"能力", kind:"shot", desc:"落點上空衛星雷射直擊" },
  { id:33, name:"保護彈", cat:"保護", kind:"shot", desc:"半徑100內所有坦克啟動護盾" },
  { id:34, name:"力量彈", cat:"氣候", kind:"shot", desc:"半徑100內所有坦克下回合攻擊×1.5" },
  { id:35, name:"穿風彈", cat:"氣候", kind:"self", desc:"本回合砲彈穿過龍捲風並增幅×1.5（風力照常）" },
];
ITEM_DEFS.forEach(it => { it.icon = it.id; it.price = D.items_price[it.id];
  it.bytes = (D.item_bytes || [])[it.id] || [0,0,0,0,0,0]; });
const SHOP_GROUPS = [
  ["保護", [0,1,2,3,4,33,5,6,7,30,31]],
  ["干擾", [8,9,10,11,12,13,14]],
  ["能力", [15,16,17,24,25,28,29,32]],
  ["氣候/其他", [18,34,19,26,20,21,35,27,22,23]],
];

const DIFFS = {
  // 【適配】AI 為重製版新設計；v5 依離線模擬 N=800x2 種子拉開間距
  // （簡單加目標誤判 aimErr、困難移除個性偏好權重 prefW）
  easy:   { name:"簡單", angleErr:7.0, powerErr:5.2, windFix:0.0, aimErr:170, prefW:0.35, moveSmart:0.25, itemSmart:0.5 },
  normal: { name:"普通", angleErr:3.2, powerErr:2.6, windFix:0.5, aimErr:0, prefW:0.22, moveSmart:0.6, itemSmart:0.85 },
  hard:   { name:"困難", angleErr:1.25, powerErr:1.0, windFix:1.0, aimErr:0, prefW:0, moveSmart:0.9, itemSmart:1.0 },
};
const PERSONALITY = {
  1:{anglePref:62,aggr:.6,movePref:.3}, 2:{anglePref:45,aggr:.7,movePref:.4},
  3:{anglePref:38,aggr:.8,movePref:.2}, 4:{anglePref:35,aggr:.5,movePref:.7},
  5:{anglePref:35,aggr:.5,movePref:.7}, 6:{anglePref:42,aggr:.6,movePref:.3},
  7:{anglePref:45,aggr:.7,movePref:.3}, 8:{anglePref:30,aggr:.8,movePref:.5},
  9:{anglePref:35,aggr:.6,movePref:.4}, 10:{anglePref:45,aggr:.7,movePref:.4},
  11:{anglePref:42,aggr:.6,movePref:.5},12:{anglePref:30,aggr:.9,movePref:.8},
  13:{anglePref:40,aggr:.9,movePref:.5},
};
// 武器多連發（工廠 VA 0x411d30/jump table 0x413468 定案）
const WEAPON_SHOTS = { 4:[1,3], 6:[1,1], 7:[3,9], 8:[1,3], 9:[1,2],
                       10:[1,1], 11:[1,1], 12:[1,2], 13:[3,9] };

const S = {
  screen: "logo", logoStep: 0, logoTimer: 0,
  playerName: (store.get("f2_name") || "玩家").slice(0,12),
  gold: 999999999, // v18 使用者指定初始用不完的錢
  inventory: (() => { try { const a = JSON.parse(store.get("f2_inv") || "[]");
    return Array.isArray(a) ? [...new Set(a.map(Number).filter(id => Number.isInteger(id) && id>=0 && id<36))].slice(0,4) : []; } catch(e){ return []; } })(),
  selTank: storeInt("f2_tank", 1, 1, 12),
  chatMode: 0, // VA 0x427e25：0=全體(F7) 1=隊伍(F8)
  selStage: storeInt("f2_stage", 0, -1, 10),
  cpuCount: storeInt("f2_cpu", 1, 1, 7),
  difficulty: ["easy","normal","hard"].includes(store.get("f2_diff")) ? store.get("f2_diff") : "normal",
  cpuTeams: (() => { try {
    const a = JSON.parse(store.get("f2_cpu_teams") || "null");
    if (Array.isArray(a))
      return Array.from({length:7},(_,i)=>Math.max(0,Math.min(7,(a[i]??i+1)|0)));
  } catch (e) {}
  return [1,2,3,4,5,6,7]; })(), // v8 每台電腦隊伍 A-H 可自訂
  itemsOn: store.get("f2_items") !== "0",
  soundOn: store.get("f2_sound") !== "0",
  musicOn: store.get("f2_music") !== "0",
  battle: null, keys: {}, mouse: {x:320,y:240,down:false,seen:false},
  shopSel: 0, shopCat: 0, shopFrom: "wait",
  team: Math.min(7, storeInt("f2_team", 0, 0, 7)),
  shopScroll: [0, 0, 0, 0], shopKind: "shop", shopInvSel: 0,
  lobbyPanel: null, uiTick: 0,
  mousePos: { x: 320, y: 240, active: false, touch: false },
  warTitle: (store.get("f2_wartitle") || "單機房間").slice(0,20),
  macros: Array.from({ length: 8 }, (_, i) => (store.get("f2_macro_" + (i + 1)) || "").slice(0,60)),
  buddy: (() => { try { const a = JSON.parse(store.get("f2_buddy") || "[]");
    return Array.isArray(a) ? a.filter(v=>typeof v==="string").map(v=>v.slice(0,12)).slice(0,20) : []; } catch(e){ return []; } })(),
  teamColor: store.get("f2_teamcolor") !== "0",
  wins: storeInt("f2_wins", 0, 0, 999999), losses: storeInt("f2_losses", 0, 0, 999999),
  helpFrom: "login", overlay: null, paused: false, gmIndex: 1, macroAt: 0,
};
function persist() {
  S.gold = Math.min(999999999, Math.max(0, S.gold|0));
  store.set("f2_name", S.playerName || "玩家");
  store.set("f2_inv", JSON.stringify(S.inventory));
  store.set("f2_tank", S.selTank); store.set("f2_stage", S.selStage);
  store.set("f2_cpu", S.cpuCount); store.set("f2_diff", S.difficulty);
  store.set("f2_cpu_teams", JSON.stringify(S.cpuTeams));
  store.set("f2_items", S.itemsOn ? "1" : "0");
  store.set("f2_sound", S.soundOn ? "1" : "0");
  store.set("f2_music", S.musicOn ? "1" : "0");
  store.set("f2_wins", S.wins); store.set("f2_losses", S.losses);
  store.set("f2_team", S.team);
  store.set("f2_wartitle", S.warTitle || "");
  S.macros.forEach((m, i) => store.set("f2_macro_" + (i + 1), m || ""));
  store.set("f2_buddy", JSON.stringify(S.buddy));
  store.set("f2_teamcolor", S.teamColor ? "1" : "0");
}

// ---------------- 圖片（只預載會用到的） ----------------
const IMG = {};
// v31 載入畫面：真實進度（圖片載完計入），完成或逾時才進入
let loadTotal = 0, loadDone = 0;
function loadProgress() {
  const pct = loadTotal ? Math.floor(loadDone / loadTotal * 100) : 100;
  const f = document.getElementById("loadFill");
  const t = document.getElementById("loadText");
  if (f) f.style.width = pct + "%";
  if (t) t.textContent = `載入中… ${pct}%（${loadDone}/${loadTotal}）`;
  if (loadDone >= loadTotal) hideLoading();
}
function hideLoading() {
  const el = document.getElementById("loading");
  if (el) { el.style.opacity = "0"; setTimeout(() => el.remove(), 300); }
}
setTimeout(hideLoading, 20000); // 逾時強制進入防卡死（圖片失敗會重試，正常會先載完）
// 素材解析不依賴 shim 載入順序：直接查內嵌映射，查不到才交給 shim/原路徑
let assetLower = null, assetLowerCount = -1;
function mapAsset(u) {
  const A = window.__F2ASSETS || {};
  if (A[u]) return A[u];
  const keys = Object.keys(A);
  if (keys.length !== assetLowerCount) {
    assetLower = {}; assetLowerCount = keys.length;
    keys.forEach(k => { assetLower[k.toLowerCase()] = A[k]; });
  }
  if (assetLower[u.toLowerCase()]) return assetLower[u.toLowerCase()];
  return window.__F2MapAsset ? window.__F2MapAsset(u) : u;
}
function loadImg(key, src) {
  const im = new Image(); IMG[key] = im; loadTotal++;
  let tries = 0, counted = false;
  const done = () => { if (!counted) { counted = true; loadDone++; loadProgress(); } };
  im.onload = done;
  im.onerror = () => { // 解碼/載入失敗重試（大包同時解碼偶有失敗，舊版直接放棄變黑畫面）
    if (++tries <= 3) setTimeout(() => { im.removeAttribute("src"); im.src = mapAsset(src); }, 300 * tries);
    else done();
  };
  im.src = mapAsset(src); return im;
}
["logo_ccr","logo_mars","logo2","login","lobby","wait","shop","result","result_lose","chat","option","error"]
  .forEach(n => loadImg("screen_"+n, "image/screen_"+n+".png"));
for (let i=1;i<=13;i++) {
  loadImg("tank_big_"+i, "image/tank_big_"+String(i).padStart(2,"0")+".png");
  // v6.1: 坦克姿勢幀 0-9 全載（坡度五段 x 左右，見 drawTank）
  for (let p=0;p<10;p++)
    loadImg(`char${i}_${p}`, `image/char${String(i).padStart(2,"0")}_${p}.png`);
  for (let p=0;p<8;p++) loadImg(`bullet${i}_${p}`, `image/bullet${String(i).padStart(2,"0")}_${p}.png`);
}
for (let i=0;i<36;i++) loadImg("item_"+i, "image/item_"+String(i).padStart(2,"0")+".png");
["login","lobby","wait","chat","shop","option","result","play","playitem","sitem","mouse","terror","tshop"]
  .forEach(k => loadImg("ui_"+k, "image/ui_"+k+".png"));
["wait","login","shop","result"].forEach(k => loadImg("banner_"+k, "image/banner_"+k+".png"));
for (let i=0;i<12;i++) { loadImg("explo_"+i, "image/explo_"+String(i).padStart(2,"0")+".png");
                         loadImg("explos_"+i, "image/explos_"+String(i).padStart(2,"0")+".png"); }

// ---------------- 音效 / 音樂 ----------------
const soundFiles = {};
(D.sounds||[]).forEach(n => { soundFiles[n.toLowerCase()] = n; });
const sfxWarned = new Set();
const activeSfx = new Set(), sfxCache = new Map(), sfxFrameAt = new Map();
function sfx(name, vol) {
  if (!S.soundOn) return;
  const file = soundFiles[name.toLowerCase()];
  if (!file) {
    if (!sfxWarned.has(name)) { sfxWarned.add(name); console.warn("sfx 缺檔:", name); }
    return;
  }
  const now = performance.now();
  if (now - (sfxFrameAt.get(file) || 0) < 50) return; // 同幀同名合併防爆音
  sfxFrameAt.set(file, now);
  try {
    let tpl = sfxCache.get(file);
    if (!tpl) { tpl = new Audio(mapAsset("sound/" + file)); tpl.preload = "auto"; sfxCache.set(file, tpl); }
    const a = tpl.cloneNode();
    a.volume = vol == null ? 0.7 : vol;
    activeSfx.add(a);
    a.onended = () => activeSfx.delete(a);
    const p = a.play(); if (p && p.catch) p.catch(()=>activeSfx.delete(a));
  } catch(e) {}
}
function stopAllSfx() { activeSfx.forEach(a => { try{a.pause();}catch(e){} }); activeSfx.clear(); }
let audioCtx = null, masterGain = null, musicTimer = null, musicNodes = [];
let musicState = null;
function ensureAudio() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext||window.webkitAudioContext)();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.9;
      const comp = audioCtx.createDynamicsCompressor();
      masterGain.connect(comp).connect(audioCtx.destination);
      // v20 簡易殘響，接近原版 GM 空間感
      try {
        const verb = audioCtx.createConvolver();
        const len = Math.floor(audioCtx.sampleRate * 1.4);
        const buf = audioCtx.createBuffer(2, len, audioCtx.sampleRate);
        for (let c = 0; c < 2; c++) {
          const d = buf.getChannelData(c);
          for (let i = 0; i < len; i++)
            d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
        }
        verb.buffer = buf;
        const wet = audioCtx.createGain(); wet.gain.value = 0.22;
        masterGain.connect(verb).connect(wet).connect(comp);
      } catch(e){}
    } catch(e){}
  }
  if (audioCtx && audioCtx.state === "suspended") {
    const p = audioCtx.resume(); if (p && p.catch) p.catch(()=>{});
  }
}
window.addEventListener("pointerdown", () => {
  ensureAudio(); // v16 每次觸碰都喚醒，避免 ctx 被系統暫停後無聲
  if (!audioGestured) { audioGestured = true;
    if (pendingMusic) { const n = pendingMusic; pendingMusic = null; playMusic(n); }
    else if (S.musicOn && !musicState) musicForScreen(); }
}, true);
window.addEventListener("keydown", () => {
  if (!audioGestured) { audioGestured = true; ensureAudio();
    if (pendingMusic) { const n = pendingMusic; pendingMusic = null; playMusic(n); } }
}, true);
function stopMusic() {
  if (musicAudio) { try { musicAudio.pause(); musicAudio.removeAttribute("src"); musicAudio.load(); } catch(e){} musicAudio = null; }
  pendingMusic = null;
  if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
  musicNodes.forEach(n => { try{n.stop();}catch(e){} });
  musicNodes = []; musicState = null;
}
let pendingMusic = null, audioGestured = false;
let musicAudio = null;
function playMusic(name, forceSynth) {
  if (musicState && musicState.name === name) return;
  stopMusic();
  // v22 音樂改播預渲染 OGG 音檔
  if (S.musicOn && audioGestured && !forceSynth) {
    try {
      const au = new Audio("music/" + name.replace(".mid", ".ogg"));
      musicAudio = au;
      au.loop = true; au.volume = 0.85; au.preload = "auto";
      // v26 適配：OGG 載入/播放失敗退回即時合成，不靜默無聲
      const fallback = () => {
        if (musicAudio === au && musicState && musicState.name === name) {
          musicAudio = null; musicState = null; playMusic(name, true);
        }
      };
      au.addEventListener("error", fallback, { once: true });
      const pr = au.play();
      if (pr && pr.catch) pr.catch(fallback);
      musicState = { name, notes: [], startAt: 0, nextIdx: 0, loopDur: 0 };
      return;
    } catch(e) {}
  }
  if (!S.musicOn || !window.F2MUSIC || !F2MUSIC[name]) { pendingMusic = null; return; }
  if (!audioGestured) { pendingMusic = name; return; } // 手勢前不建 AudioContext
  ensureAudio(); if (!audioCtx) { pendingMusic = name; return; }
  pendingMusic = null;
  const song = F2MUSIC[name];
  const notes = song.notes
    .filter(n => n[2] >= 0 && n[2] <= 108) // v20 含鼓組 ch9，接近原版 GM
    .slice().sort((a,b) => a[0]-b[0]);
  if (!notes.length) return;
  const lastEnd = Math.max(...notes.map(n => n[0] + n[1]));
  musicState = { name, notes, startAt: audioCtx.currentTime + 0.1,
                 nextIdx: 0, loopDur: Math.max(song.duration, lastEnd) + 0.5 };
  scheduleMusic();
}
function scheduleMusic() {
  if (!musicState || !audioCtx) return;
  const st = musicState;
  const horizon = audioCtx.currentTime + 2.2;
  while (st.nextIdx < st.notes.length) {
    const [start, dur, midi, vel, ch] = st.notes[st.nextIdx];
    const t = st.startAt + start;
    if (t > horizon) break;
    st.nextIdx++;
    if (t + dur < audioCtx.currentTime) continue;
    const t0d = Math.max(t, audioCtx.currentTime);
    if (ch === 9) { // 鼓組：噪聲爆發，音高決定明暗
      const len = Math.max(1, Math.floor(audioCtx.sampleRate * Math.min(dur, 0.18)));
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = audioCtx.createBufferSource(); src.buffer = buf;
      const f = audioCtx.createBiquadFilter();
      f.type = midi < 40 ? "lowpass" : "highpass";
      f.frequency.value = midi < 40 ? 300 : 5000;
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(Math.min(0.2, vel / 127 * 0.22), t0d);
      g.gain.exponentialRampToValueAtTime(0.001, t0d + Math.min(dur, 0.18));
      src.connect(f).connect(g).connect(masterGain);
      src.start(t0d); musicNodes.push(src);
      continue;
    }
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    // v20 柔和合成：低音正弦、主旋律三角、伴奏柔方波+低通，避免刺耳
    o.type = midi < 50 ? "sine" : ch % 3 === 0 ? "triangle" : "sawtooth";
    o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    const v = Math.min(0.13, (vel / 127) * 0.15);
    const t0 = Math.max(t, audioCtx.currentTime);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(v, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, v * 0.45),
      t0 + Math.min(dur, 0.35));
    g.gain.linearRampToValueAtTime(0, t0 + dur);
    const f = audioCtx.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = o.type === "sawtooth" ? 1400 : 4200;
    o.connect(f).connect(g).connect(masterGain);
    o.start(t0); o.stop(t0 + dur + 0.05);
    o.onended = () => { const i = musicNodes.indexOf(o); if (i>=0) musicNodes.splice(i,1); };
    musicNodes.push(o);
  }
  const loopAt = st.startAt + st.loopDur;
  if (st.nextIdx >= st.notes.length && audioCtx.currentTime >= loopAt - 2.2) {
    const name = st.name;
    musicTimer = setTimeout(() => { musicState = null; playMusic(name, true); },
      Math.max(0, (loopAt - audioCtx.currentTime) * 1000));
    return;
  }
  musicTimer = setTimeout(scheduleMusic, 400);
}
const STAGE_BGM = [[0],[1,2,3],[8,9,10],[8,9],[8,10,12,4],[12,4,14],[15],
                   [1,5,6],[2,3,7],[6,10],[9,12,14]]; // VA 0x4574d0/0x457520
function stageBgmName(idx, seed) {
  const list = STAGE_BGM[idx] || [idx];
  const n = list[Math.abs(seed|0) % list.length];
  return "Stage" + String(n).padStart(5,"0") + ".mid";
}
function musicForScreen() {
  if (!S.musicOn) return;
  if (S.screen === "battle" && S.battle)
    playMusic(stageBgmName(S.battle.stageIdx, S.battle.bgmSeed));
  else {
    // VA 0x411b57：GM 編號 = 畫面 id（login1/lobby2/shop3/wait4/chat5/result7/option10）
    const gm = { login:"GM01.mid", lobby:"GM02.mid", shop:"GM03.mid",
                 wait:"GM04.mid", chat:"GM05.mid", result:"GM07.mid",
                 option:"GM10.mid" }[S.screen];
    if (gm) playMusic(gm);
    else if (S.screen === "help") {
      const hg = { login:"GM01.mid", lobby:"GM02.mid", shop:"GM03.mid",
        wait:"GM04.mid", chat:"GM05.mid", result:"GM07.mid",
        option:"GM10.mid" }[S.helpFrom];
      if (hg) playMusic(hg); else stopMusic();
    } else stopMusic(); // logo=gm12 無檔靜音
  }
}

// ---------------- 小工具 ----------------
function toast(msg, ms) {
  toastEl.textContent = msg; toastEl.style.opacity = 1;
  if (srEl) srEl.textContent = msg;
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.style.opacity = 0, ms || 2200);
}
function el(html) { const d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }
function esc(s){ return String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }
function rand(a,b){ return a + Math.random()*(b-a); }
function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }
function gauss(){ let u=0,v=0; while(!u)u=Math.random(); while(!v)v=Math.random();
  return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); }
function tankDef(id){ return TANKS[id-1]; }
function stageName(idx){ return idx === 0 ? EXTRA_STAGE.name_zh : STAGES[idx].name_zh; }

// ---------------- 畫面 UI（v4 原版 bitmap 復刻） ----------------
// 座標/幀/VA 證據見 research/decompile_v4_ui.md。畫面以 canvas 在
// 640x480 邏輯座標繪原版底圖+橫幅+按鈕四態幀+文字；DOM 只留透明
// 命中區（button.hit）與輸入框（input.fedit），無現代面板/圓角/漸層。
let UI_BTNS = [];
let hoverBtn = null, pressBtn = null;
function rectStyle(x, y, w, h) {
  return `left:${x/6.4}%;top:${y/4.8}%;width:${w/6.4}%;height:${h/4.8}%`;
}
function frameMeta(sheet, idx) {
  const s = D.ui_sheets && D.ui_sheets[sheet];
  return s ? s.frames[idx] : null;
}
function drawFrame(sheet, idx, x, y) {
  const img = IMG["ui_" + sheet], m = frameMeta(sheet, idx);
  if (!img || !m || !img.complete || !img.naturalWidth) return;
  ctx.drawImage(img, m.x, m.y, m.w, m.h, x + m.ox, y + m.oy, m.w, m.h);
}
function drawFrameRaw(sheet, idx, x, y) { // 不加 ox/oy（格子圖示）
  const img = IMG["ui_" + sheet], m = frameMeta(sheet, idx);
  if (!img || !m || !img.complete || !img.naturalWidth) return;
  ctx.drawImage(img, m.x, m.y, m.w, m.h, x, y, m.w, m.h);
}
// 原版 TIIME 點陣字（taiwan-12-12 + ENG-8-16 子集，js/font.js）
let fontData = null;
function loadFontData() {
  if (fontData || !window.F2FONT) return fontData;
  const dec = b64 => { const bin = atob(b64);
    const a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a; };
  fontData = { map: new Map([...window.F2FONT.chars].map((c, i) => [c, i])),
               glyphs: dec(window.F2FONT.glyphs),
               ascii: dec(window.F2FONT.ascii) };
  return fontData;
}
function txtBitmap(s, x, y, o, color) {
  const F = loadFontData();
  if (!F) return false;
  const size = o.size || 12, scale = size / 12;
  const adv = ch => (ch.codePointAt(0) < 128 ? 6 : 12) * scale;
  let w = 0; for (const ch of s) w += adv(ch);
  let cx = o.align === "center" ? x - w / 2
         : o.align === "right" ? x - w : x;
  const top = y + (size - 12 * scale) / 2;
  const px = Math.max(1, Math.round(scale));
  ctx.fillStyle = color;
  for (const ch of s) {
    const code = ch.codePointAt(0);
    if (code < 128) {
      const base = code * 16;
      for (let row = 0; row < 16; row++) {
        const bits = F.ascii[base + row];
        if (!bits) continue;
        for (let col = 0; col < 8; col++)
          if (bits & (0x80 >> col))
            // v6: ASCII 墨跡列 2-11 以 (row-1)*scale 對齊 CJK 底線
            // （舊 *0.75 使英文/數字浮高約 2px，中英混排歪斜）
            ctx.fillRect(cx + col * scale * 0.75, top + (row - 1) * scale, px, px);
      }
    } else if (F.map.has(ch)) {
      const base = F.map.get(ch) * 32;
      for (let row = 0; row < 12; row++) {
        const bits = F.glyphs[base + row * 2] | (F.glyphs[base + row * 2 + 1] << 8);
        if (!bits) continue;
        for (let col = 0; col < 16; col++)
          if (bits & (0x8000 >> col))
            ctx.fillRect(cx + col * scale, top + row * scale, px, px);
      }
    } else if (ch !== "　" && ch !== " ") {
      ctx.font = `${size}px "Microsoft JhengHei",sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(ch, cx, y + size - 3); // v6 缺字 fallback 基線對齊
    }
    cx += adv(ch);
  }
  return true;
}
function txt(s, x, y, o = {}) {
  const size = o.size || 12;
  const screenColor0 = { login:"#00ff00", lobby:"#00ff00", wait:"#00ff00",
    chat:"#00ff00", option:"#00ff00", shop:"#000000",
    result:"#ebc445", battle:"#ffffff" }[S.screen] || "#ffffff";
  if (size <= 16 && window.F2FONT) {
    if (o.shadow !== false) txtBitmap(s, x + 1, y + 1, o, "rgba(0,0,0,.85)");
    txtBitmap(s, x, y, o, o.color || screenColor0);
    return;
  }
  ctx.font = `900 ${size}px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif`;
  ctx.textAlign = o.align || "left";
  // 原版文字色=palette 索引 0xff：選單純綠、shop 黑、戰鬥白、result 金
  const screenColor = { login:"#00ff00", lobby:"#00ff00", wait:"#00ff00",
    chat:"#00ff00", option:"#00ff00", shop:"#000000",
    result:"#ebc445", battle:"#ffffff" }[S.screen] || "#ffffff";
  if (o.shadow !== false) {
    ctx.fillStyle = "rgba(0,0,0,.85)";
    ctx.fillText(s, x + 1, y + size - 1);
  }
  ctx.fillStyle = o.color || screenColor;
  ctx.fillText(s, x, y + size - 2);
  ctx.textAlign = "left";
}
function txtLines(lines, x, y, step, o = {}) {
  lines.forEach((s, i) => txt(s, x, y + i * step, o));
}
// v6 對齊工具：點陣字寬量測（CJK=size、ASCII=size/2）與欄位裁切
function textW(s, size = 12) {
  let w = 0;
  for (const ch of String(s)) w += ch.codePointAt(0) < 128 ? size / 2 : size;
  return w;
}
function clipText(s, maxW, size = 12) {
  s = String(s);
  if (textW(s, size) <= maxW) return s;
  while (s.length && textW(s + "…", size) > maxW) s = s.slice(0, -1);
  return s + "…";
}
function drawBanner(screen) {
  const key = { login:"login", lobby:"login", chat:"login", option:"login",
                wait:"wait", shop:"shop", result:"result" }[screen];
  if (!key) return;
  const meta = D.banners && D.banners[key];
  const img = IMG["banner_" + key];
  if (!meta || !img || !img.complete || !img.naturalWidth) return;
  const f = Math.floor(S.uiTick / 12) % meta.frames; // 每幀 4 tick
  ctx.drawImage(img, 0, f * 60, 468, 60, 169, 1, 468, 60);
}
// VA 0x439dd0：逐像素不透明區命中（alpha pick），非矩形。
// 按下記錄 pressed、放開點重新 pick 同一顆才觸發（0x4024e0/0x402520）；
// state3 disabled / state4 selected 不接受按下。
const alphaCache = new Map();
function frameAlpha(sheet, idx) {
  const key = sheet + ":" + idx;
  if (alphaCache.has(key)) return alphaCache.get(key);
  const m = frameMeta(sheet, idx);
  let bits = null;
  if (m && m.a) {
    const bin = atob(m.a);
    bits = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bits[i] = bin.charCodeAt(i);
  }
  alphaCache.set(key, bits);
  return bits;
}
function btnStateOff(b) {
  return b.disabled ? 3 : pressBtn === b ? 1
    : b.selected ? 1 : hoverBtn === b ? 2 : 0;
}
function pickBtn(x, y, expand = 0) {
  if (expand) { const exact = pickBtn(x, y, 0); if (exact) return exact; }
  for (let i = UI_BTNS.length - 1; i >= 0; i--) {
    const b = UI_BTNS[i];
    if (b.disabled || b.selected) continue;
    if (x < b.x - expand || x >= b.x + b.w + expand ||
        y < b.y - expand || y >= b.y + b.h + expand) continue;
    if (expand && (x < b.x || x >= b.x + b.w || y < b.y || y >= b.y + b.h))
      return b; // 【適配】粗指標擴大命中（繪製不變）
    if (b.sheet) {
      const m = frameMeta(b.sheet, b.frame + btnStateOff(b));
      const bits = m && frameAlpha(b.sheet, b.frame + btnStateOff(b));
      if (m && bits) {
        const lx = Math.floor(x - b.x - m.ox), ly = Math.floor(y - b.y - m.oy);
        if (lx < 0 || ly < 0 || lx >= m.w || ly >= m.h) continue;
        const bit = ly * m.w + lx;
        if (!(bits[bit >> 3] & (1 << (bit & 7)))) continue;
      }
    }
    return b;
  }
  return null;
}
function stageXY(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W,
           y: (e.clientY - r.top) / r.height * H };
}
function regBtn(o) {
  const b = el(`<button type="button" class="hit ${o.cls || ""}"
    style="${rectStyle(o.x, o.y, o.w, o.h)}"
    ${o.id ? `id="${o.id}"` : ""} aria-label="${esc(o.label || "")}"
    ${o.title ? `title="${esc(o.title)}"` : ""}></button>`);
  if (o.dataId != null) b.dataset.id = o.dataId;
  const rec = { ...o, el: b };
  b.disabled = !!o.disabled;
  b.addEventListener("pointermove", e => {
    const pt = stageXY(e);
    const hit = pickBtn(pt.x, pt.y);
    if (hit !== hoverBtn) {
      hoverBtn = hit;
      const now = performance.now();
      if (hit && e.pointerType !== "touch" && hit.hoverSfx !== false && now - (window._hoverSfxAt||0) > 320) {
        window._hoverSfxAt = now; sfx("select.wav", 0.25);
      }
    }
  });
  b.addEventListener("pointerleave", () => {
    if (hoverBtn === rec) hoverBtn = null;
  });
  b.addEventListener("pointerdown", e => {
    ensureAudio();
    const pt = stageXY(e);
    pressBtn = pickBtn(pt.x, pt.y, e.pointerType === "touch" ? 8 : 0);
    if (pressBtn) { e.stopPropagation(); b.blur(); }
  });
  b.addEventListener("pointerup", e => {
    const pt = stageXY(e);
    const hit = pickBtn(pt.x, pt.y, e.pointerType === "touch" ? 8 : 0);
    const pressed = pressBtn;
    pressBtn = null;
    if (e.pointerType === "touch") hoverBtn = null;
    if (pressed && hit === pressed && pressed.action) {
      e.stopPropagation();
      pressed.action();
    }
  });
  // 鍵盤/輔助觸發（detail=0）保留；滑鼠 click 由 pointerup 語意取代
  b.onclick = e => {
    if (e.detail === 0 && !b.disabled && !rec.selected && o.action) o.action();
  };
  ui.appendChild(b);
  UI_BTNS.push(rec);
  return rec;
}
// 原版 bitmap 按鈕：frame 為四態 base（0 normal/1 pressed/2 hover/3 disabled）
function bmpBtn(id, x, y, sheet, frame, label, action, o = {}) {
  const m = frameMeta(sheet, frame) || { w: 66, h: 30 };
  // v26 邊界修正：底部列 y452+幀高30/31 超出480被裁，底緣對齊480
  y = Math.min(y, 480 - (o.h || m.h));
  x = Math.min(x, 640 - (o.w || m.w));
  return regBtn({ id, x, y, w: o.w || m.w, h: o.h || m.h, sheet, frame,
                  label, action, disabled: o.disabled, selected: o.selected,
                  title: o.title, cls: o.cls });
}
function hitBtn(id, x, y, w, h, label, action, o = {}) {
  // v26 邊界修正：命中區不超出640x480舞台（HUD武器格原483）
  w = Math.min(w, 640 - x); h = Math.min(h, 480 - y);
  return regBtn({ id, x, y, w, h, label, action, disabled: o.disabled,
                  title: o.title, cls: o.cls, dataId: o.dataId,
                  squareText: o.squareText, hoverSfx: o.hoverSfx });
}
function drawButtons() {
  for (const b of UI_BTNS) {
    if (b.squareText) {
      ctx.fillStyle = pressBtn === b ? "#54430a" : hoverBtn === b ? "#2c4486" : "#22366e";
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = "#9db8ff"; ctx.lineWidth = 2;
      ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
      txt(b.squareText, b.x + b.w / 2, b.y + b.h / 2 - 6,
          { size: 13, bold: true, align: "center", color: "#ffe98a" });
    } else if (b.sheet) {
      const off = b.disabled ? 3 : pressBtn === b ? 1
        : (hoverBtn === b || b.selected) ? 2 : 0;
      // 選中原版畫 base+1（pressed 態）；hover 為 base+2
      drawFrame(b.sheet, b.frame + (b.selected && hoverBtn !== b && pressBtn !== b && !b.disabled ? 1 : off), b.x, b.y);
    }
  }
}
function fedit(id, x, y, w, h, value, maxlen, label, oninput) {
  const inp = el(`<input type="text" class="fedit" id="${id}"
    style="${rectStyle(x, y, w, h)}" maxlength="${maxlen}"
    aria-label="${esc(label)}" autocomplete="off" spellcheck="false">`);
  inp.value = value;
  inp.addEventListener("input", () => oninput(inp.value));
  inp.addEventListener("keydown", e => {
    e.stopPropagation();
    if (e.key === "Escape") inp.blur();
  });
  inp.addEventListener("pointerdown", e => e.stopPropagation());
  ui.appendChild(inp);
  return inp;
}
function setScreen(name) {
  // v26 適配：上一畫面 toast 不帶到下一畫面（如戰鬥訊息壓結算）
  if (typeof toastEl !== "undefined" && toastEl) {
    clearTimeout(toastEl._t); toastEl.style.opacity = 0;
  }
  S.screen = name;
  S.keys = {}; if (typeof dragCam !== "undefined") dragCam = null;
  S.overlay = null; S.paused = false;
  ui.innerHTML = "";
  UI_BTNS = []; hoverBtn = null; pressBtn = null;
  if (name === "logo") buildMobilePanel("logo");
  else if (name === "login") uiLogin();
  else if (name === "lobby") uiLobby();
  else if (name === "wait") uiWait();
  else if (name === "chat") uiChat();
  else if (name === "shop") uiShop();
  else if (name === "option") uiOption();
  else if (name === "battle") uiBattle();
  else if (name === "result") uiResult();
  else if (name === "help") uiHelp();
  musicForScreen();
}
function showOverlay(html, onMount) {
  const prevFocus = (S.overlay && S.overlay._prevFocus) || document.activeElement;
  const old = S.overlay; if (old) { old.remove(); S.overlay = null; }
  const ov = el(`<div class="overlay" role="dialog" aria-modal="true">${html}</div>`);
  ui.appendChild(ov);
  S.overlay = ov; S.paused = true;
  ov._prevFocus = prevFocus;
  const first = ov.querySelector("#ovCancel") || ov.querySelector("button");
  if (first) first.focus();
  ov.addEventListener("keydown", e => {
    if (e.key !== "Tab") return;
    const btns = [...ov.querySelectorAll("button:not(:disabled)")];
    if (!btns.length) return;
    const i = btns.indexOf(document.activeElement);
    e.preventDefault();
    btns[(i + (e.shiftKey ? -1 : 1) + btns.length) % btns.length].focus();
  });
  if (onMount) onMount(ov);
  return ov;
}
function closeOverlay() {
  if (S.overlay) {
    const prev = S.overlay._prevFocus;
    S.overlay.remove(); S.overlay = null;
    if (prev && prev.isConnected) prev.focus({ preventScroll: true });
  }
  S.paused = false;
  if (musicAudio) musicAudio.volume = 0.85;
}
// 確認框：仿 terror.img 263x124 樣式（淺藍標題列黑字、深藍內文白字）
function confirmOverlay(msg, okText, onOk) {
  const ov = showOverlay(`<div class="terrorbox">
    <div class="terrortitle">確認</div>
    <div class="terrorbody">${esc(msg)}</div>
    <div class="terrorbtns">
      <button class="sqbtn" id="ovOk">${esc(okText)}</button>
      <button class="sqbtn" id="ovCancel">取消</button>
    </div></div>`);
  ov.querySelector("#ovOk").onclick = () => { closeOverlay(); onOk(); };
  ov.querySelector("#ovCancel").onclick = () => closeOverlay();
}
const HELP_LINES = [
  "流程：登入 → 大廳 JOIN → 房間列表 CREATE → 房間內選坦克/地圖 → START",
  "移動（原版）：← → 或 NumPad4/6；轉向先耗一 tick，蓄力中不能移動",
  "角度（原版）：↑ ↓ 或 NumPad8/2，每 tick 1°，含地形坡度修正",
  "武器（原版）：F3 = 武器1、F4 = 武器2、F5 = 跳過回合（或點 HUD 箭頭）",
  "聊天模式（原版）：F7 = 全體聊天、F8 = 隊伍聊天；巨集送出依模式標示",
  "發射（原版）：按住空白鍵以原始力度單位蓄力，放開發射；滿力自動發射",
  "道具（原版）：F9–F12 或點 HUD 道具格；每回合限用 1 個，開砲前使用",
  "鏡頭/音樂（原版）：Ctrl+C 回到目前坦克、Ctrl+M 音樂；滑鼠邊緣捲動",
  "巨集（原版規格）：Ctrl+F1–F8 顯示巨集（OPTION 畫面編輯），2 秒冷卻",
  "商店（原版）：4 分類直欄，左右箭頭捲動該欄，BUY 購買、SELL 退回",
  "適配保留鍵：A/D/W/S、1/2、C、M、滑鼠/觸控蓄力與拖曳鏡頭（非原版）",
  "回合順序：delay 公式為原版；單機累計排序為適配（原版伺服器排序）",
  "風力/天氣：風力 -35..35 隨機漫步；雪/霧/龍捲風/增幅牆/道具箱事件",
  "勝負：擊毀所有電腦坦克獲勝；掉出地圖或 HP 歸零即出局",
  "註：原版無說明畫面，本頁為單機適配；鍵位/物理/公式多已反編譯定案",
];
// v6: notice 表格分欄文案（內容寬 <=310px，DATE 欄標原版/適配）
const NOTICE_ROWS = [
  ["流程", "登入→大廳 JOIN→房間列表→房內選坦克/地圖→START", "適配"],
  ["移動", "← → 或 NumPad4/6，轉向耗一 tick", "原版"],
  ["角度", "↑ ↓ 或 NumPad8/2，每 tick 1°含坡度", "原版"],
  ["武器", "F3 武器1、F4 武器2、F5 跳過回合", "原版"],
  ["聊天", "F7 全體、F8 隊伍；巨集依模式標示", "原版"],
  ["發射", "按住空白鍵蓄力，放開發射，滿力自動射", "原版"],
  ["道具", "F9–F12 或點 HUD 格，每回合限 1 個", "原版"],
  ["鏡頭", "Ctrl+C 回坦克、Ctrl+M 音樂、邊緣捲動", "原版"],
  ["巨集", "Ctrl+F1–F8 顯示，OPTION 編輯，冷卻 2 秒", "原版"],
  ["商店", "4 分類直欄，箭頭捲動，BUY/SELL", "原版"],
  ["保留鍵", "A/D/W/S、1/2、C、M、滑鼠觸控蓄力", "適配"],
];
function helpHtml() {
  return `<div class="helptext">${HELP_LINES.map(esc).join("<br>")}</div>`;
}


// v12 全頁手機豎版操作面板（適配）：大字大鈕，橫式/桌機維持原版 bitmap
function buildMobilePanel(kind) {
  const wrap = el(`<div id="mobileRoom"></div>`);
  const btn = (label, fn, cls) => {
    const b = document.createElement("button");
    b.textContent = label; if (cls) b.className = cls;
    b.onclick = () => { sfx("select.wav", 0.3); fn(); b.blur(); };
    return b;
  };
  const title = t => {
    const d = document.createElement("div");
    d.className = "mr-title"; d.textContent = t; wrap.appendChild(d);
  };
  const row = (...bs) => {
    const d = document.createElement("div"); d.className = "mr-ctrl";
    bs.forEach(b => d.appendChild(b)); wrap.appendChild(d);
    return d;
  };
  if (kind === "logo") {
    title("瘋狂坦克 Fortress 2 Blue");
    row(btn("進入遊戲", () => { ensureAudio(); setScreen("login"); }, "mr-start"));
  } else if (kind === "login" && S.idChange) {
    title("ID CHANGE");
    const inp = document.createElement("input");
    inp.className = "mr-input"; inp.value = S.playerName;
    inp.maxLength = 12; inp.setAttribute("aria-label", "新名稱");
    wrap.appendChild(inp);
    const pw = document.createElement("input");
    pw.className = "mr-input"; pw.type = "password";
    pw.placeholder = "PASSWORD（單機免填）";
    wrap.appendChild(pw);
    row(btn("LOGIN 確定改名", () => {
          S.playerName = inp.value.trim() || S.playerName;
          store.set("f2_name", S.playerName);
          S.idChange = false; setScreen("login");
        }, "mr-start"),
        btn("EXIT 取消", () => { S.idChange = false; setScreen("login"); }));
  } else if (kind === "login") {
    title("INPUT YOUR ID");
    const inp = document.createElement("input");
    inp.className = "mr-input"; inp.value = S.playerName;
    inp.maxLength = 12; inp.setAttribute("aria-label", "玩家名稱");
    inp.oninput = () => { S.playerName = inp.value.trim() || "玩家"; store.set("f2_name", S.playerName); };
    wrap.appendChild(inp);
    const start = () => {
      ensureAudio(); sfx("Select1.wav");
      S.playerName = inp.value.trim() || "玩家";
      store.set("f2_name", S.playerName); setScreen("lobby");
    };
    row(btn("LOGIN", start, "mr-start"),
        btn("ID CHANGE", () => { S.idChange = true; setScreen("login"); }),
        btn("NEW ID", () => confirmOverlay("重置戰績、金幣與道具？", "重置", () => {
          S.wins = 0; S.losses = 0; S.gold = 999999999; S.inventory = [];
          persist(); toast("已重置"); })));
  } else if (kind === "lobby") {
    title(`${S.playerName}　金幣 ${S.gold}　勝 ${S.wins} / 敗 ${S.losses}`);
    row(btn("JOIN 房間列表", () => { sfx("Select1.wav"); setScreen("wait"); }, "mr-start"));
    row(btn("NOTICE 說明", () => {
          S.lobbyPanel = S.lobbyPanel === "notice" ? null : "notice"; setScreen("lobby"); }),
        btn("RANKING 戰績", () => {
          S.lobbyPanel = S.lobbyPanel === "ranking" ? null : "ranking"; setScreen("lobby"); }));
    row(btn("OPTION 設定", () => setScreen("option")),
        btn("EXIT 登入", () => setScreen("login")));
  } else if (kind === "wait") {
    title(`${S.warTitle || "單機房間"}（${S.cpuCount + 1} 人）`);
    row(btn("CREATE 建立房間", () => { sfx("Select1.wav"); setScreen("chat"); }, "mr-start"));
    row(btn("WAIT ROOM 進入房間", () => setScreen("chat")));
    row(btn("SHOP 商店", () => { S.shopFrom = "wait"; setScreen("shop"); }),
        btn("EXIT 大廳", () => setScreen("lobby")));
  } else if (kind === "shop") {
    title(`SHOP　金幣 ${S.gold}　已配備 ${S.inventory.length}/4`);
    const cat = S._mobileShopCat || 0;
    const tabs = document.createElement("div"); tabs.className = "mr-ctrl";
    SHOP_GROUPS.forEach((g, i) => tabs.appendChild(btn(g[0], () => {
      S._mobileShopCat = i; setScreen("shop");
    }, i === cat ? "sel" : "")));
    wrap.appendChild(tabs);
    const list = document.createElement("div"); list.className = "mr-rows";
    for (const id of SHOP_GROUPS[cat][1]) {
      const it = ITEM_DEFS[id];
      const r = btn(`${it.name}　${it.price}　${it.desc}`, () => {
        if (S.inventory.length >= 4) { toast("購買道具無儲存空間"); sfx("Push1.wav"); return; }
        if (S.gold < it.price) { toast("金額不足"); sfx("Push1.wav"); return; }
        S.gold -= it.price; S.inventory.push(it.id);
        persist(); sfx("Fix.wav"); setScreen("shop");
      }, "mr-row");
      list.appendChild(r);
    }
    wrap.appendChild(list);
    if (S.inventory.length) {
      title("已配備（點退回）");
      const inv = document.createElement("div"); inv.className = "mr-rows";
      S.inventory.forEach((id, i) => inv.appendChild(btn(
        `${ITEM_DEFS[id].name}　退回 ${ITEM_DEFS[id].price}`, () => {
          S.gold = Math.min(999999999, S.gold + ITEM_DEFS[id].price);
          S.inventory.splice(i, 1); persist(); sfx("Fix.wav"); setScreen("shop");
        }, "mr-row")));
      wrap.appendChild(inv);
    }
    row(btn("EXIT 返回", () => setScreen(S.shopFrom || "wait"), "mr-start")).classList.add("mr-sticky");
  } else if (kind === "option") {
    title("OPTION 設定");
    row(btn(`音樂 ${S.musicOn ? "開" : "關"}`, () => {
          ensureAudio(); toggleMusic(); setScreen("option"); }),
        btn(`音效 ${S.soundOn ? "開" : "關"}`, () => {
          S.soundOn = !S.soundOn; if (!S.soundOn) stopAllSfx();
          persist(); refreshBar(); setScreen("option");
          if (S.soundOn) sfx("Select1.wav"); }),
        btn(`隊伍色 ${S.teamColor ? "開" : "關"}`, () => {
          S.teamColor = !S.teamColor; persist(); setScreen("option"); }));
    const wt = document.createElement("input");
    wt.className = "mr-input"; wt.value = S.warTitle || "";
    wt.maxLength = 20; wt.placeholder = "WAR TITLE 房名";
    wt.onchange = () => { S.warTitle = wt.value; persist(); };
    wrap.appendChild(wt);
    for (let i = 0; i < 8; i++) {
      const m = document.createElement("input");
      m.className = "mr-input"; m.value = S.macros[i] || "";
      m.maxLength = 60; m.placeholder = `巨集 Ctrl+F${i + 1}`;
      const idx = i;
      m.onchange = () => { S.macros[idx] = m.value; persist(); };
      wrap.appendChild(m);
    }
    row(btn("EXIT 大廳", () => setScreen("lobby"), "mr-start")).classList.add("mr-sticky");
  } else if (kind === "result") {
    // v26：豎版標題只顯示勝隊，避免長結算文案擠壓/換行
    title(!S.battle ? "結算" : S.battle.winner === "draw" ? "平手"
      : `${"ABCDEFGH"[S.battle.winTeam ?? S.team]} TEAM 勝利`);
    row(btn("START 再來一局", () => startBattle(), "mr-start"));
    row(btn("JOIN 回大廳", () => { setScreen("lobby"); musicForScreen(); }),
        btn("EXIT 回房間", () => setScreen("chat")));
  } else if (kind === "help") {
    title("操作說明");
    const d = document.createElement("div"); d.className = "mr-rows";
    NOTICE_ROWS.forEach(r => {
      const b = btn(`${r[0]}：${r[1]}（${r[2]}）`, () => {}, "mr-row");
      b.disabled = true; d.appendChild(b);
    });
    wrap.appendChild(d);
    row(btn("EXIT 返回", () => setScreen(S.helpFrom || "login"), "mr-start")).classList.add("mr-sticky");
  }
  ui.appendChild(wrap);
}

// ---------------- Login ----------------
function uiLogin() {
  buildMobilePanel("login");
  // v6.1: ID 輸入欄入幀29底線內（底線絕對 x251-369/y183、ID 標籤
  // y155-164，量測見更新紀錄_v6.1.md）；舊 y162 壓住 ID 標籤
  const inp = fedit("pname", 252, 166, 116, 16, S.playerName, 12, "玩家名稱",
    v => { S.playerName = v.trim() || "玩家"; store.set("f2_name", S.playerName); });
  inp.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); start(); }
  });
  function start() {
    ensureAudio(); sfx("Select1.wav");
    S.playerName = inp.value.trim() || "玩家";
    store.set("f2_name", S.playerName);
    setScreen("lobby");
  }
  if (S.idChange) {
    inp.style.display = "none";
    // v7: ID CHANGE 原版對話（幀13+14+15=293，見 drawLogin）輸入欄
    // ID 底線絕對 x245-395/y164、PASSWORD 底線 y195、FORTRESS2 ID y225
    const idInp = fedit("idChangeId", 246, 147, 148, 16, S.playerName, 12,
      "新 ID", () => {});
    fedit("idChangePw", 246, 178, 148, 16, "", 12, "密碼（單機免填）", () => {});
    const fid = fedit("idChangeFid", 246, 208, 148, 16, S.playerName, 12,
      "FORTRESS2 ID", () => {});
    fid.readOnly = true;
    const done = () => {
      S.playerName = idInp.value.trim() || "玩家";
      store.set("f2_name", S.playerName);
      S.idChange = false; setScreen("login");
    };
    idInp.addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); done(); } });
    bmpBtn("idChangeOk", 214, 400, "login", 5, "LOGIN 確定改名", done);
    bmpBtn("idChangeCancel", 360, 400, "login", 1, "EXIT 取消",
      () => { S.idChange = false; setScreen("login"); });
    idInp.focus(); idInp.select();
    return;
  }
  bmpBtn("btnStart", 0, 452, "login", 5, "LOGIN 單機開始", start);
  bmpBtn("btnIdChange", 91, 452, "login", 9, "ID CHANGE 改名",
    () => { S.idChange = true; setScreen("login"); });
  bmpBtn("btnNewId", 481, 452, "login", 17, "NEW ID 重置戰績",
    () => confirmOverlay("重置戰績、金幣與道具？", "重置", () => {
      S.wins = 0; S.losses = 0; S.gold = 999999999; S.inventory = [];
      persist(); toast("已重置");
    }));
  bmpBtn("btnExit", 573, 452, "login", 1, "EXIT 回標題", () => {
    S.logoStep = 2; S.logoTimer = 0; setScreen("logo");
  });
}
function isPortraitCoarse() {
  return matchMedia("(pointer: coarse) and (orientation: portrait)").matches;
}
function drawLogin() {
  drawScreenBg("login");
  drawBanner("login");
  drawFrame("login", 21 + (Math.floor(S.uiTick / 6) % 8), 75, 243);
  // v6.1 證據（底圖像素量測，見更新紀錄_v6.1.md）：幀29 INPUT YOUR ID
  // 212x77（ox-49,oy-63）只是對話角色上切片，底緣 y76 為 ID 底線；
  // 幀30 281x216（ox-82,oy-37）為下切片（PASSWORD＋角色身體），
  // 77+216=293 與 lobby 幀83/wait 幀73/chat 幀192 完整版 281x293
  // 同高，螢幕框左緣差 33px（212 寬框置於 281 寬身體 x+33）。
  // 兩切片同錨點 x=255 上下疊合：幀29 落點 (206,107)-(418,184)、
  // 幀30 落點 (173,184)-(454,400)，接縫 y184 螢幕邊連續。
  // v6 只畫幀29 故對話在 y184 被切一半（中央深藍面板只是底圖）。
  // 【適配】原 tank_big 剪影與左側統計字會被完整對話遮住，移除
  // tank_big（大廳仍顯示），統計移入螢幕內、提示移至角色腳下。
  drawFrame("login", 30, 255, 221); // 下切片先畫
  drawFrame("login", 29, 255, 170); // 上切片 INPUT YOUR ID
  // v7: 移除 v6.1 適配文字（免密碼/勝敗金幣/提示），螢幕內只留
  // 原版 ID/PASSWORD 欄位圖形，接近原版登入畫面
  if (isPortraitCoarse() && !S.idChange)
    txt(clipText(S.playerName, 112, 12), 254, 168, { size: 12 });
  if (S.idChange) {
    // v7: ID CHANGE 對話幀13(212x72)+14(212x31)+15(281x190)=293
    // 與幀29+30 同拼合規律（螢幕框 x+33）；置中落點：幀13 (214,93)
    // 幀14 (214,165) 幀15 (181,196)，身體底 y386
    ctx.fillStyle = "rgba(4,6,20,.55)"; ctx.fillRect(0, 0, W, H);
    drawFrameRaw("login", 15, 181, 196);
    drawFrameRaw("login", 14, 214, 165);
    drawFrameRaw("login", 13, 214, 93);
    if (isPortraitCoarse()) {
      txt(clipText(S.playerName, 144, 12), 248, 149, { size: 12 });
      txt(clipText(S.playerName, 144, 12), 248, 210, { size: 12 });
    }
  }
  drawButtons();
}

// ---------------- Lobby ----------------
function uiLobby() {
  buildMobilePanel("lobby");
  bmpBtn("bWait", 0, 452, "lobby", 1, "JOIN 進入房間列表",
    () => { sfx("Select1.wav"); setScreen("wait"); });
  bmpBtn("bNotice", 91, 452, "lobby", 9, "NOTICE 公告/說明",
    () => { S.lobbyPanel = S.lobbyPanel === "notice" ? null : "notice"; setScreen("lobby"); });
  bmpBtn("bRanking", 183, 452, "lobby", 13, "RANKING 戰績",
    () => { S.lobbyPanel = S.lobbyPanel === "ranking" ? null : "ranking"; setScreen("lobby"); });
  bmpBtn("bOption", 481, 452, "lobby", 17, "OPTION 設定",
    () => setScreen("option"));
  bmpBtn("btnExit", 572, 452, "lobby", 5, "EXIT 回登入",
    () => setScreen("login"));
  if (S.lobbyPanel === "notice")
    bmpBtn("bPanelQuit", 507, 401, "lobby", 22, "QUIT 關閉公告",
      () => { S.lobbyPanel = null; setScreen("lobby"); });
  if (S.lobbyPanel === "ranking") {
    bmpBtn("bPanelQuit", 406, 404, "lobby", 72, "QUIT 關閉戰績",
      () => { S.lobbyPanel = null; setScreen("lobby"); });
    hitBtn("rankFind", 158, 404, 64, 22, "FIND（單機無伺服器）",
      () => toast("FIND（單機無伺服器列表）", 1400), { cls: "cellhit" });
    hitBtn("rankPrev", 252, 404, 40, 22, "上一頁", () => toast("只有一頁", 1200), { cls: "cellhit" });
    hitBtn("rankNext", 322, 404, 40, 22, "下一頁", () => toast("只有一頁", 1200), { cls: "cellhit" });
  }
}
// 原版公告表格幀 lobby21（欄位量測 NO x13-68/ID x71-165/
// TITLE x168-486/DATE x489-590，列 y128+18i）；說明共用此面板
function drawNoticePanel() {
  drawFrameRaw("lobby", 21, 5, 72);
  txt("操作說明", 319, 86, { size: 12, align: "center",
      color: "#ffffff", shadow: false });
  NOTICE_ROWS.forEach((r, i) => {
    const y = 130 + 18 * i, o = { size: 12, color: "#102040", shadow: false };
    txt(String(i + 1), 41, y, { ...o, align: "center" });
    txt(r[0], 75, y, o);
    txt(clipText(r[1], 310, 12), 172, y, o);
    txt(r[2], 540, y, { ...o, align: "center" });
  });
}
function drawLobby() {
  drawScreenBg("lobby");
  drawBanner("lobby");
  const t = tankDef(S.selTank);
  const stageLabel = S.selStage === 0 ? "隨機地圖"
    : S.selStage === -1 ? EXTRA_STAGE.name_zh : STAGES[S.selStage].name_zh;
  // v7: 移除五列白色適配文字，改聊天式小字列於面板左下（原版
  // 資訊列位置語意），中央留給坦克剪影
  txtLines([
    clipText(`${S.playerName}　金幣 ${S.gold}　勝 ${S.wins} / 敗 ${S.losses}`, 216, 12),
    clipText(`${t.name_zh}（${t.name_en}）　${stageLabel}`, 216, 12),
    clipText(`電腦 ${S.cpuCount} 台（${DIFFS[S.difficulty].name}）　道具 ${S.itemsOn ? "開啟" : "關閉"} ${S.inventory.length}/4`, 216, 12),
  ], 92, 316, 16, { size: 12, color: "#00ff00" }); // v11 綠字上移，第三列不再被面板底邊切到
  const big = IMG["tank_big_" + S.selTank];
  if (big && big.complete && big.naturalWidth)
    ctx.drawImage(big, 312, 205, 240, 162); // v6 還原原版錨點（舊左移112）；
  // 玩家名已在白字列，移除壓 CATAPULT 的自創名牌文字
  if (S.lobbyPanel === "notice") {
    drawNoticePanel();
  } else if (S.lobbyPanel === "ranking") {
    // v6: 依 f63 欄位分欄（RANK x158-239/ID x242-359/POINT x362-481）
    drawFrameRaw("lobby", 63, 142, 72);
    txt(`勝 ${S.wins}　敗 ${S.losses}　金幣 ${S.gold}`, 321, 86,
        { size: 12, align: "center", color: "#ffe98a", shadow: false });
    const o = { size: 12, color: "#102040", shadow: false };
    txt("1", 199, 130, { ...o, align: "center" });
    txt(clipText(S.playerName, 105, 12), 250, 130, o);
    txt(String(S.wins * 100 - S.losses * 30), 473, 130,
        { ...o, align: "right" });
  }
  drawButtons();
}

// ---------------- Wait 房間列表 ----------------
function uiWait() {
  buildMobilePanel("wait");
  hitBtn("room0", 11, 78, 245, 47, "單機房間 進入", () => setScreen("chat"),
         { cls: "cellhit" });
  bmpBtn("bServer", 0, 452, "wait", 39, "SERVER 回大廳",
    () => setScreen("lobby"));
  bmpBtn("bCreate", 94, 452, "wait", 4, "CREATE 建立單機房",
    () => { sfx("Select1.wav"); setScreen("chat"); });
  bmpBtn("bWaitRoom", 185, 452, "wait", 16, "WAIT ROOM 進入房間",
    () => setScreen("chat"));
  bmpBtn("bShop", 480, 452, "wait", 12, "SHOP 商店",
    () => { S.shopFrom = "wait"; setScreen("shop"); });
  bmpBtn("btnExit", 572, 452, "wait", 8, "EXIT 回大廳",
    () => setScreen("lobby"));
  // VA wait init 0x42fb00：捲動/閃電鈕（單機無伺服器列表，點擊僅提示，適配）
  const noop = label => () => toast(label + "（單機無伺服器列表）", 1400);
  bmpBtn("wPageL", 432, 232, "wait", 20, "房間頁上捲", noop("房間頁"));
  bmpBtn("wPageR", 467, 232, "wait", 24, "房間頁下捲", noop("房間頁"));
  bmpBtn("wUserUp", 521, 229, "wait", 44, "使用者列表上捲", noop("使用者列表"));
  bmpBtn("wUserDn", 596, 229, "wait", 48, "使用者列表下捲", noop("使用者列表"));
  bmpBtn("wRefresh", 561, 229, "wait", 67, "重新整理使用者列表",
    noop("重新整理使用者列表"));
  bmpBtn("wChatUp", 600, 282, "wait", 31, "聊天上捲", noop("聊天捲動"));
  bmpBtn("wChatDn", 600, 377, "wait", 35, "聊天下捲", noop("聊天捲動"));
}
function drawWait() {
  drawScreenBg("wait");
  drawBanner("wait");
  drawFrameRaw("wait", 1, 11, 78); // 房間選取框
  // v6: 房號置中房號欄 x18-38、房名對齊上條 y82-95、圖示中心對齊上條
  txt("1", 28, 83, { size: 12, bold: true, align: "center",
      color: "#102040", shadow: false });
  txt(clipText(S.warTitle || "單機房間", 152, 12), 44, 83,
      { size: 12, bold: true, color: "#102040", shadow: false });
  drawFrameRaw("wait", 28, 22, 101); // WAITING
  drawFrameRaw("wait", 64 + (S.cpuCount + 1 > 6 ? 2 : S.cpuCount + 1 > 4 ? 1 : 0),
               209, 80); // v8 容量圖示原版只有 4/6/8（幀64/65/66）
  drawFrameRaw("wait", 62, 229, 80); // 無密碼
  const users = [S.playerName,
    ...Array.from({ length: S.cpuCount }, (_, i) => `電腦${i + 1}`)];
  users.forEach((n, i) =>
    txt(clipText(n, 88, 12), 527, 84 + i * 16, { size: 12 }));
  // v7: 聊天區改原版聊天紀錄式呈現（系統/玩家訊息列），移除
  // 說明文案與 tank_big 剪影，聊天區回歸空白紀錄區
  txtLines([
    "[系統] 單機頻道",
    `[系統] 電腦 ${S.cpuCount} 台（${DIFFS[S.difficulty].name}）已待命`,
    `${S.playerName} : CREATE 建立房間，或點房間格進入`,
  ], 20, 246, 16, { size: 12, color: "#00ff00" });
  drawButtons();
}

// ---------------- Chat 房間內準備 ----------------
const STAGE_OPTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, -1];
function stageOptLabel(v) {
  return v === 0 ? "隨機地圖 Random" : v === -1
    ? `${EXTRA_STAGE.name_zh} stage00000` : `${STAGES[v].name_zh} ${STAGES[v].name_en}`;
}
// v11 手機豎版房間介面（適配）：大字卡片式，橫式/桌機維持原版 bitmap
function buildMobileRoom() {
  const wrap = el(`<div id="mobileRoom"></div>`);
  const refresh = () => setScreen("chat");
  const btn = (label, fn, cls) => {
    const b = document.createElement("button");
    b.textContent = label; if (cls) b.className = cls;
    b.onclick = () => { sfx("select.wav", 0.3); fn(); b.blur(); };
    return b;
  };
  const title = document.createElement("div");
  title.className = "mr-title";
  title.textContent = `${S.warTitle || "單機房間"}（${S.cpuCount + 1} 人）`;
  wrap.appendChild(title);
  // 玩家列：點電腦列切隊伍
  const rows = document.createElement("div"); rows.className = "mr-rows";
  const mkRow = (name, status, team, onClick) => {
    const r = document.createElement("button"); r.className = "mr-row";
    r.innerHTML = `<span class="mr-name"></span><span class="mr-status"></span>` +
      `<span class="mr-team team${team}">${"ABCDEFGH"[team]}</span>`;
    r.querySelector(".mr-name").textContent = name;
    r.querySelector(".mr-status").textContent = status;
    if (onClick) r.onclick = onClick; else r.disabled = true;
    return r;
  };
  rows.appendChild(mkRow(S.playerName, tankDef(S.selTank).name_zh, S.team, null));
  for (let i = 0; i < S.cpuCount; i++) {
    const idx = i;
    rows.appendChild(mkRow(`電腦${idx + 1}`,
      `${DIFFS[S.difficulty].name} AI${S.cpuTeams[idx] === S.team ? " 隊友" : ""}（點切隊）`,
      S.cpuTeams[idx],
      () => { S.cpuTeams[idx] = (S.cpuTeams[idx] + 1) % 8; persist(); refresh(); }));
  }
  wrap.appendChild(rows);
  // v29 人數設定面板：總人數直接點選、難度分段、道具開關
  const seg = (label, opts, cur, fn) => {
    const box = document.createElement("div"); box.className = "mr-seg";
    const lb = document.createElement("div"); lb.className = "mr-seg-label";
    lb.textContent = label; box.appendChild(lb);
    const row = document.createElement("div"); row.className = "mr-seg-row";
    opts.forEach(([val, text]) => row.appendChild(
      btn(text, () => { fn(val); persist(); refresh(); }, val === cur ? "sel" : "")));
    box.appendChild(row); return box;
  };
  wrap.appendChild(seg(`總人數（你＋電腦 ${S.cpuCount} 台）`,
    [2,3,4,5,6,7,8].map(n => [n, `${n}人`]), S.cpuCount + 1,
    v => { S.cpuCount = v - 1; }));
  wrap.appendChild(seg("電腦難度",
    [["easy","簡單"],["normal","普通"],["hard","困難"]], S.difficulty,
    v => { S.difficulty = v; }));
  wrap.appendChild(seg(`道具（已配 ${S.inventory.length}/4）`,
    [[true,"開啟"],[false,"關閉"]], S.itemsOn,
    v => { S.itemsOn = v; }));
  // 我的隊伍 A-H
  const teams = document.createElement("div"); teams.className = "mr-teams";
  for (let i = 0; i < 8; i++) {
    const idx = i;
    teams.appendChild(btn("ABCDEFGH"[idx], () => {
      S.team = idx; persist(); sfx("select2.wav", 0.4); refresh();
    }, idx === S.team ? "sel" : ""));
  }
  wrap.appendChild(teams);
  // 坦克格 1-12 + 隨機
  const tanks = document.createElement("div"); tanks.className = "mr-tanks";
  for (let i = 0; i < 12; i++) {
    const idx = i;
    tanks.appendChild(btn(`${TANKS[idx].name_zh} HP${TANKS[idx].hp} 移${TANKS[idx].move} 角${TANKS[idx].angle_min}-${TANKS[idx].angle_max} 力${TANKS[idx].max_power}`, () => {
      S.selTank = idx + 1; persist(); sfx("select2.wav", 0.4); refresh();
    }, S.selTank === idx + 1 ? "sel" : ""));
  }
  tanks.appendChild(btn("隨機", () => {
    S.selTank = 1 + Math.floor(Math.random() * 12); persist(); refresh(); }));
  wrap.appendChild(tanks);
  // 地圖
  const stage = document.createElement("div"); stage.className = "mr-stage";
  const cycleStage = d => {
    let i = STAGE_OPTS.indexOf(S.selStage);
    i = (i + d + STAGE_OPTS.length) % STAGE_OPTS.length;
    S.selStage = STAGE_OPTS[i]; persist(); refresh();
  };
  stage.appendChild(btn("◀", () => cycleStage(-1)));
  const sl = document.createElement("span");
  sl.textContent = stageOptLabel(S.selStage); stage.appendChild(sl);
  stage.appendChild(btn("▶", () => cycleStage(1)));
  wrap.appendChild(stage);
  // 開始/商店/離開
  const acts = document.createElement("div"); acts.className = "mr-acts mr-sticky";
  // v33 手機底部人數操作：◀ N人 ▶ 與 START 同列 sticky
  acts.appendChild(btn("◀", () => {
    S.cpuCount = Math.max(1, S.cpuCount - 1); persist(); refresh(); }));
  acts.appendChild(btn(`${S.cpuCount + 1}人`, () => {}));
  acts.appendChild(btn("▶", () => {
    S.cpuCount = Math.min(7, S.cpuCount + 1); persist(); refresh(); }));
  acts.appendChild(btn("START 開始", () => {
    ensureAudio(); sfx("Select3.wav"); startBattle(); }, "mr-start"));
  acts.appendChild(btn("SHOP", () => { S.shopFrom = "chat"; setScreen("shop"); }));
  acts.appendChild(btn("EXIT", () => setScreen("wait")));
  wrap.appendChild(acts);
  ui.appendChild(wrap);
}
function uiChat() {
  buildMobileRoom();
  // v32 頂欄自訂房間人數（自己1玩家＋電腦）：◀ ▶ 調總人數2-8
  hitBtn("cpuMinus", 332, 66, 26, 22, "減少人數",
    () => { S.cpuCount = Math.max(1, S.cpuCount - 1); persist(); setScreen("chat"); },
    { cls: "cellhit" });
  hitBtn("cpuPlus", 418, 66, 26, 22, "增加人數",
    () => { S.cpuCount = Math.min(7, S.cpuCount + 1); persist(); setScreen("chat"); },
    { cls: "cellhit" });
  for (let i = 0; i < 8; i++)
    bmpBtn("team" + i, 9 + 44 * i, 326, "chat", 74 + 4 * i,
      "隊伍 " + "ABCDEFGH"[i],
      () => { S.team = i; persist(); sfx("select2.wav", 0.4); },
      { selected: false });
  for (let i = 0; i < 12; i++) {
    const c = i % 6, r = Math.floor(i / 6);
    bmpBtn("tank" + (i + 1), [14,64,114,164,213,263][c], 354 + 48 * r,
      "chat", 26 + 4 * i, "坦克 " + TANKS[i].name_zh,
      () => { S.selTank = i + 1; persist(); sfx("select2.wav", 0.4); },
      { cls: "tankcell", w: [45,45,45,44,45,44][c] });
  }
  bmpBtn("tankRandom", 312, 354, "chat", 22, "隨機坦克",
    () => { S.selTank = 1 + Math.floor(Math.random() * 12); persist(); // 原版隨機池 1-12
            sfx("select2.wav", 0.4); toast("隨機坦克：" + tankDef(S.selTank).name_zh); },
    { cls: "tankcell", w: 44 });
  hitBtn("tankInfo", 391, 354, 238, 92, "坦克資訊（點擊循環）",
    () => { S.selTank = S.selTank % 12 + 1; persist(); sfx("select2.wav", 0.4); },
    { cls: "cellhit" });
  const cycleStage = d => {
    let i = STAGE_OPTS.indexOf(S.selStage);
    i = (i + d + STAGE_OPTS.length) % STAGE_OPTS.length;
    S.selStage = STAGE_OPTS[i]; persist(); sfx("select2.wav", 0.4);
  };
  bmpBtn("stagePrev", 390, 326, "chat", 18, "上一張地圖", () => cycleStage(-1));
  bmpBtn("stageNext", 615, 326, "chat", 14, "下一張地圖", () => cycleStage(1));
  // v8: 點電腦列右段切換該台隊伍 A-H（同字母同隊，原版隊伍語意）
  for (let i = 0; i < S.cpuCount; i++) {
    const idx = i;
    hitBtn("cpuTeam" + idx, 347, 92 + 29 * (idx + 1), 281, 24,
      `電腦${idx + 1} 隊伍（點擊切換）`,
      () => { S.cpuTeams[idx] = (S.cpuTeams[idx] + 1) % 8; persist(); },
      { cls: "cellhit" });
  }
  // 單機適配控制：優先放空玩家列右段，列滿時移至頂欄（介面不增新框）
  const ctrlActs = [
    ["cpuCycle", "電腦數量（點擊切換）",
     () => { S.cpuCount = S.cpuCount % 7 + 1; persist(); setScreen("chat"); }],
    ["diffCycle", "電腦難度（點擊切換）",
     () => { const ks = ["easy", "normal", "hard"];
             S.difficulty = ks[(ks.indexOf(S.difficulty) + 1) % 3]; persist(); }],
    ["itemsToggle", "道具開關（點擊切換）",
     () => { S.itemsOn = !S.itemsOn; persist(); }],
  ];
  ctrlActs.forEach(([id, label, fn], k) => {
    const row = S.cpuCount + 1 + k;
    if (row <= 7) hitBtn(id, 347, 92 + 29 * row, 281, 24, label, fn, { cls: "cellhit" });
    else hitBtn(id, 60 + 130 * (k - (7 - S.cpuCount)), 66, 118, 20, label, fn, { cls: "cellhit" });
  });
  bmpBtn("bStart", 0, 452, "chat", 10, "START 開始戰鬥",
    () => { ensureAudio(); sfx("Select3.wav"); startBattle(); });
  bmpBtn("bItem", 92, 452, "chat", 139, "ITEM 道具開關",
    () => { S.itemsOn = !S.itemsOn; persist(); }); // 狀態圖示 (470,68) f165/166
  bmpBtn("bTitle", 183, 452, "chat", 171, "TITLE 房名",
    () => {
      const ov = showOverlay(`<div class="terrorbox">
        <div class="terrortitle">CHANGE TITLE</div>
        <div class="terrorbody"><input type="text" id="warTitleInp"
          class="fedit-inline" maxlength="20" aria-label="房名"></div>
        <div class="terrorbtns"><button class="sqbtn" id="ovOk">確定</button>
        <button class="sqbtn" id="ovCancel">取消</button></div></div>`);
      const inp = ov.querySelector("#warTitleInp");
      inp.value = S.warTitle || ""; inp.focus();
      ov.querySelector("#ovOk").onclick = () => {
        S.warTitle = inp.value.trim(); persist(); closeOverlay(); };
      ov.querySelector("#ovCancel").onclick = () => closeOverlay();
    });
  bmpBtn("bShop", 480, 452, "chat", 6, "SHOP 商店",
    () => { S.shopFrom = "chat"; setScreen("shop"); });
  bmpBtn("btnExit", 572, 452, "chat", 2, "EXIT 回房間列表",
    () => setScreen("wait"));
}
function drawChat() {
  drawScreenBg("chat");
  drawBanner("chat");
  // VA 0x41a068：人數圖示(450,68)、道具開關(470,68) f165開/f166關、
  // 鎖(490,68) f167/f168、房名 x520
  drawFrameRaw("chat", 162 + (S.cpuCount + 1 > 6 ? 2 : S.cpuCount + 1 > 4 ? 1 : 0), 450, 68);
  drawFrameRaw("chat", S.itemsOn ? 165 : 166, 470, 68);
  drawFrameRaw("chat", 168, 490, 68);
  txt(clipText(S.warTitle || "單機房間", 100, 12), 524, 70,
      { size: 12, bold: true });
  // v32 頂欄人數控制文字（紅框位置）
  txt("◀", 338, 70, { size: 13, bold: true, color: "#ffe98a" });
  txt(`人數 ${S.cpuCount + 1}人`, 362, 70, { size: 12, bold: true, color: "#ffe98a" });
  txt("▶", 424, 70, { size: 13, bold: true, color: "#ffe98a" });
  const rows = [{ name: S.playerName, tank: S.selTank,
                  status: tankDef(S.selTank).name_zh, team: S.team }];
  for (let i = 0; i < S.cpuCount; i++)
    rows.push({ name: `電腦${i + 1}`, tank: null,
                status: `${DIFFS[S.difficulty].name} AI${S.cpuTeams[i] === S.team ? " 隊友" : ""}`,
                team: S.cpuTeams[i] });
  rows.forEach((r, i) => {
    const y = 92 + 29 * i;
    if (r.tank && r.tank <= 12) drawFrameRaw("chat", 147 + r.tank, 10, y);
    else if (r.tank === 13) drawFrameRaw("chat", 147, 10, y);
    // v6: 文字入深色欄 y93-104（y+1）、狀態欄原版錨點 x168 附近、
    // 隊伍改畫原版色條 f106-113 於 A-H 段（取代懸空文字）
    txt(clipText(r.name, 72, 12), 88, y + 1, { size: 12, color: "#00ff00" });
    txt(r.status, 170, y + 1, { size: 12, color: "#00ff00" });
    drawFrameRaw("chat", 106 + r.team, 58 + 72 * r.team, y + 15);
  });
  // 單機適配控制文字（空列右段）
  const ctrl = [
    `電腦數量 ${S.cpuCount} 台（共${S.cpuCount + 1}人）`,
    `電腦難度 ${DIFFS[S.difficulty].name}`,
    `道具 ${S.itemsOn ? "開啟" : "關閉"} ${S.inventory.length}/4`,
  ];
  // v35 整齊化：原版房間無自加控制文字，設定集中頂欄人數＋底部面板，
  // 空列保持原版空欄，不再畫電腦數量/難度/道具/點列提示等雜訊文字
  { // v6: 地圖名入安全區 x406-614，超寬降字級/只留中文，不壓箭頭
    let label = stageOptLabel(S.selStage), sz = 12;
    if (textW(label, sz) > 200) sz = 11;
    if (textW(label, sz) > 204) label = label.split(" ")[0];
    txt(label, 510, 330, { size: sz, bold: true, align: "center" });
  }
  // 坦克資訊面板 f114 隨機 / f115-126 id1-12；id13 無面板（適配文字）
  // 標籤量測（ui_chat.png f114-126 全幀一致，見 decompile_v4_ui.md）：
  // 面板相對座標標籤 x88-134、7 列 y15-19 起步進 8px（高 5px）。
  // 面板繪於 (393,354)，故標籤絕對 x481-527、列頂 y369+8i。
  // 數值放標籤右側 x535（相對 142，與最寬標籤 FIRE RANGE 右緣
  // 相對 134 間隔 8px），列步進同標籤 8px，10px 字對齊列頂。
  if (S.selTank <= 12) {
    drawFrameRaw("chat", 114 + S.selTank, 391, 354);
    const t = tankDef(S.selTank), shots = WEAPON_SHOTS[t.id] || [1, 1];
    txtLines([
      `${t.defense}`, `${t.move}`, `${t.weapon1_attack}${shots[0] > 1 ? "x" + shots[0] : ""}`,
      `${t.id === 9 ? "160x2" : t.weapon2_attack + (shots[1] > 1 ? "x" + shots[1] : "")}`,
      `${t.angle_min}-${t.angle_max}`, `${t.weapon1_radius}/${t.weapon2_radius}`,
    ], 534, 367, 8, { size: 8, color: "#00ff00" }); // v28 字級8墨高8.33不黏連
    // SPECIAL 列（相對 y63-67）無對應數值資料，不冒充填值；
    // HP/力度改放面板右下空白區（相對 y73 起，標籤與坦克名下方），
    // x490 避開坦克名（相對 x<=80）與 SPECIAL 標籤（相對 x87-120）。
    txt(clipText(`HP ${t.hp} 力度 ${t.max_power} ${["","武器2附火","武器2中毒","大範圍","三連發","武器2毒雲","穿透/追蹤","多連發","三連發","武器2地雷320","武器2衛星","雪天強化/固定","低血強化"][t.id]||""}`, 92, 10), 534, 427,
        { size: 10, color: "#ffe98a" });
  } else {
    ctx.fillStyle = "#2a3a5c"; ctx.fillRect(393, 354, 238, 92);
    const t = tankDef(13);
    txtLines([`SUPER TANK ${t.name_zh}（適配）`,
      `HP ${t.hp} 防禦 ${t.defense} 移動 ${t.move}`,
      `武器 ${t.weapon1_attack} / ${t.weapon2_attack}`,
      `角度 ${t.angle_min}-${t.angle_max} 力度 ${t.max_power}`,
      "點資訊面板循環坦克"],
      400, 358, 16, { size: 11, color: "#ffe98a" });
  }
  // 選中隊伍/坦克以 pressed 態呈現：drawButtons 前同步 selected
  for (const b of UI_BTNS) {
    if (b.id && b.id.startsWith("team")) b.selected = +b.id.slice(4) === S.team;
    if (b.id && b.id.startsWith("tank") && b.id !== "tankRandom" && b.id !== "tankInfo")
      b.selected = +b.id.slice(4) === S.selTank;
  }
  drawButtons();
}

// ---------------- Shop ----------------
function shopItemAt(col, row) {
  const g = SHOP_GROUPS[col][1];
  return g[(S.shopScroll[col] + row) % g.length];
}
function uiShop() {
  if (S.shopKind === "inv" && S.inventory[S.shopInvSel] == null) S.shopKind = "shop";
  buildMobilePanel("shop");
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 3; r++) {
      hitBtn(`shopcell_${c}_${r}`, [62,166,268,371][c], 88 + 84 * r, 79, 73,
        `道具格 分類${c + 1} 第${r + 1}件`,
        () => { S.shopSel = shopItemAt(c, r); S.shopKind = "shop";
                sfx("select2.wav", 0.4); },
        { cls: "shopcell cellhit" });
    }
    bmpBtn(`arrowL_${c}`, [63,167,269,372][c], 333, "shop", 49,
      `分類${c + 1} 上捲`,
      () => { const n = SHOP_GROUPS[c][1].length;
              S.shopScroll[c] = (S.shopScroll[c] - 1 + n) % n;
              S.shopSel = shopItemAt(c, 0); S.shopKind = "shop"; sfx("select.wav",0.3); });
    bmpBtn(`arrowR_${c}`, [115,219,321,424][c], 333, "shop", 13,
      `分類${c + 1} 下捲`,
      () => { const n = SHOP_GROUPS[c][1].length;
              S.shopScroll[c] = (S.shopScroll[c] + 1) % n;
              S.shopSel = shopItemAt(c, 0); S.shopKind = "shop"; sfx("select.wav",0.3); });
  }
  for (let i = 0; i < 4; i++)
    hitBtn(`inv_${i}`, [230, 292, 352, 412][i], 384, 54, 49, `已配備格 ${i + 1}`,
      () => { if (S.inventory[i] != null) {
                S.shopKind = "inv"; S.shopInvSel = i;
                S.shopSel = S.inventory[i]; sfx("select2.wav", 0.4); } },
      { cls: "cellhit" });
  bmpBtn("bBuy", 0, 452, "shop", 5, "BUY 購買", () => {
    const it = ITEM_DEFS[S.shopSel];
    if (S.shopKind !== "shop") return;
    if (S.inventory.length >= 4) { toast("購買道具無儲存空間"); sfx("Push1.wav"); return; }
    if (S.gold < it.price) { toast("金額不足"); sfx("Push1.wav"); return; }
    S.gold -= it.price; S.inventory.push(it.id);
    persist(); sfx("Fix.wav");
  }, { disabled: false });
  bmpBtn("bSell", 90, 452, "shop", 9, "SELL 退回", () => {
    if (S.shopKind !== "inv") return;
    const id = S.inventory[S.shopInvSel];
    if (id == null) return;
    S.gold = Math.min(999999999, S.gold + ITEM_DEFS[id].price);
    S.inventory.splice(S.shopInvSel, 1);
    S.shopKind = "shop"; persist(); sfx("Fix.wav");
  });
  bmpBtn("bBack", 572, 452, "shop", 1, "EXIT 返回",
    () => setScreen(S.shopFrom || "wait"));
}
function drawDigits(sheet, base, value, x, y, step, pad) {
  const s = String(Math.max(0, Math.floor(value))).padStart(pad, " ");
  [...s].forEach((ch, i) => {
    if (ch !== " ") drawFrame(sheet, base + (+ch), x + i * step, y);
  });
}
function drawShop() {
  drawScreenBg("shop");
  drawBanner("shop");
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 3; r++) {
      const id = shopItemAt(c, r);
      const im = IMG["item_" + id];
      if (im && im.complete && im.naturalWidth)
        ctx.drawImage(im, [62,166,268,371][c], 88 + 84 * r, 79, 73);
      if (S.shopKind === "shop" && id === S.shopSel)
        drawFrameRaw("shop", 17, [61,165,267,370][c], 87 + 84 * r);
    }
  }
  S.inventory.forEach((id, i) => {
    // v6: 圖示中心對齊暗格中心（格 pitch 首段 62 非 60）
    drawFrameRaw("sitem", id, [230, 292, 352, 412][i], 384);
    if (S.shopKind === "inv" && S.shopInvSel === i)
      drawFrameRaw("shop", 18, [229, 291, 351, 411][i], 383);
  });
  drawDigits("shop", 19, S.gold, 38, 407, 8, 10);
  drawDigits("shop", 19, ITEM_DEFS[S.shopSel].price, 128, 407, 8, 10);
  const it = ITEM_DEFS[S.shopSel];
  // v6: 泡泡安全矩形 x496-598（寬102）、中心 (547,223)；依像素寬換行
  const lines = [it.name, clipText(`（${it.cat}）${it.price}`, 102, 12),
    ...wrapTextPx(it.desc, 102, 12)];
  const y0 = 223 - ((lines.length - 1) * 16 + 11) / 2;
  lines.forEach((s, i) =>
    txt(s, 547, y0 + i * 16,
        { size: 12, bold: i === 0, align: "center",
          color: "#000000", shadow: false }));
  for (const b of UI_BTNS) {
    if (b.id === "bBuy") b.disabled = S.shopKind !== "shop";
    if (b.id === "bSell") b.disabled = S.shopKind !== "inv";
    if (b.el) b.el.disabled = !!b.disabled;
  }
  drawButtons();
}
function wrapText(s, n) {
  const out = [];
  for (let i = 0; i < s.length; i += n) out.push(s.slice(i, i + n));
  return out;
}
function wrapTextPx(s, maxW, size = 12) { // v6 依像素寬換行
  const out = []; let cur = "";
  for (const ch of String(s)) {
    if (cur && textW(cur + ch, size) > maxW) { out.push(cur); cur = ch; }
    else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

// ---------------- Option ----------------
function uiOption() {
  buildMobilePanel("option");
  fedit("warTitle", 68, 118, 522, 15, S.warTitle || "", 20, "WAR TITLE 房名",
    v => { S.warTitle = v; persist(); });
  for (let i = 0; i < 8; i++)
    fedit("macro" + i, 137, 176 + 16 * i, 451, 14, S.macros[i] || "", 60,
      `巨集 Ctrl+F${i + 1}`, v => { S.macros[i] = v; persist(); });
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 5; c++) {
      const i = r * 5 + c;
      fedit("buddy" + i, (c === 4 ? 490 : 75 + 104 * c), 346 + 16 * r, 90, 14,
        S.buddy[i] || "", 12, `BUDDY ${i + 1}`,
        v => { S.buddy[i] = v; persist(); });
    }
  bmpBtn("optAuto", 71, 430, "option", 17, "AUTO SERVER（停用）",
    () => {}, { disabled: true });
  bmpBtn("optTeam", 230, 432, "option", 21, "TEAM COLOR",
    () => { S.teamColor = !S.teamColor; persist(); });
  hitBtn("optTeamCircle", 208, 431, 22, 22, "TEAM COLOR 圈", () => { S.teamColor = !S.teamColor; persist(); }, { cls: "cellhit" });
  bmpBtn("optMusic", 388, 430, "option", 25, "MUSIC 音樂開關",
    () => { ensureAudio(); toggleMusic(); });
  hitBtn("optMusicCircle", 366, 431, 22, 22, "MUSIC 圈", () => { ensureAudio(); toggleMusic(); }, { cls: "cellhit" });
  bmpBtn("optEffect", 491, 430, "option", 29, "EFFECT 音效開關",
    () => { S.soundOn = !S.soundOn; if (!S.soundOn) stopAllSfx();
            persist(); refreshBar();
            if (S.soundOn) { ensureAudio(); sfx("Select1.wav"); } });
  hitBtn("optEffectCircle", 469, 431, 22, 22, "EFFECT 圈", () => {
    S.soundOn = !S.soundOn; if (!S.soundOn) stopAllSfx(); persist(); refreshBar();
    if (S.soundOn) { ensureAudio(); sfx("Select1.wav"); } }, { cls: "cellhit" });
  bmpBtn("bBack", 572, 452, "option", 10, "EXIT 回大廳",
    () => setScreen("lobby"));
}
function drawOption() {
  drawScreenBg("option");
  drawBanner("option");
  drawFrameRaw("option", 9, 61, 116);
  for (let i = 0; i < 8; i++) drawFrameRaw("option", 1 + i, 66, 176 + 16 * i);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 5; c++)
      drawFrameRaw("option", 15, (c === 4 ? 487 : 72 + 104 * c), 346 + 16 * r);
  drawFrameRaw("option", 33 + (Math.floor(S.uiTick / 3) % 3), 7, 59);
  if (isPortraitCoarse()) {
    txt(clipText(S.warTitle || "", 516, 12), 70, 120, { size: 12 });
    S.macros.forEach((m, i) => {
      if (m) txt(clipText(m, 444, 11), 139, 177 + 16 * i, { size: 11 });
    });
  }
  if (S.teamColor) drawFrameRaw("option", 16, 208, 431);
  if (S.musicOn) drawFrameRaw("option", 16, 366, 431);
  if (S.soundOn) drawFrameRaw("option", 16, 469, 431);
  drawButtons();
}

// ---------------- Help（適配：error 底圖） ----------------
function uiHelp() {
  buildMobilePanel("help");
  bmpBtn("bBack", 572, 450, "lobby", 5, "EXIT 返回",
    () => setScreen(S.helpFrom || "login"));
  // 底圖烘焙 JOIN/NOTICE/RANKING/OPTION 補命中（回大廳對應面板）
  bmpBtn("hJoin", 0, 452, "lobby", 1, "JOIN", () => setScreen("wait"));
  bmpBtn("hNotice", 91, 452, "lobby", 9, "NOTICE", () => { S.lobbyPanel="notice"; setScreen("lobby"); });
  bmpBtn("hRank", 183, 452, "lobby", 13, "RANKING", () => { S.lobbyPanel="ranking"; setScreen("lobby"); });
  bmpBtn("hOpt", 481, 452, "lobby", 17, "OPTION", () => setScreen("option"));
}
function drawHelp() {
  // v7: 說明改原版公告表格面板（lobby 底圖+幀21），不再用
  // error 底圖+現代文字頁；內容仍為適配說明，DATE 欄標原版/適配
  drawScreenBg("lobby");
  drawBanner("lobby");
  drawNoticePanel();
  drawButtons();
}
function showHelpOverlay() {
  const ov = showOverlay(`<div class="helpbox">
    <div class="terrortitle">操作說明（戰鬥暫停中）</div>
    ${helpHtml()}
    <div class="terrorbtns">
      <button class="sqbtn" id="ovClose">回到戰鬥</button>
    </div></div>`);
  ov.querySelector("#ovClose").onclick = () => closeOverlay();
}
function showPauseOverlay() {
  if (musicAudio) musicAudio.volume = 0.25;
  const ov = showOverlay(`<div class="terrorbox">
    <div class="terrortitle">暫停</div>
    <div class="terrorbody">戰鬥暫停中</div>
    <div class="terrorbtns">
      <button class="sqbtn" id="ovResume">繼續戰鬥</button>
      <button class="sqbtn" id="ovHelp">操作說明</button>
      <button class="sqbtn" id="ovQuit">離開戰鬥</button>
    </div></div>`);
  ov.querySelector("#ovResume").onclick = () => closeOverlay();
  ov.querySelector("#ovHelp").onclick = () => showHelpOverlay();
  ov.querySelector("#ovQuit").onclick = () => { closeOverlay(); quitBattle(); };
}
function quitBattle() {
  if (S.battle && S.battle.ended) { setScreen("result"); return; }
  if (S.battle) {
    S.battle.abandoned = true;
    const me = S.battle.tanks.find(t => t.isPlayer);
    if (S.itemsOn && me) { S.inventory = [...me.items].slice(0, 4); persist(); }
  }
  S.battle = null; S.keys = {};
  setScreen("chat"); musicForScreen();
}

// ---------------- Result ----------------
function uiResult() {
  buildMobilePanel("result");
  // v7: 自繪方框鈕改原版 bitmap 鈕（chat START 幀10 / lobby JOIN 幀1）
  bmpBtn("bAgain", 0, 452, "chat", 10, "START 再來一局", () => startBattle());
  bmpBtn("bLobby", 92, 452, "lobby", 1, "JOIN 回大廳",
    () => { setScreen("lobby"); musicForScreen(); });
  bmpBtn("bBack", 572, 452, "result", 2, "EXIT 回房間",
    () => setScreen("chat"));
}
function drawResult() {
  const b = S.battle;
  const win = b && b.winner === "player";
  const draw = b && b.winner === "draw";
  drawScreenBg("result");
  drawBanner("result");
  const winTank = b ? b.tanks.find(t => t.alive && t.team === b.winTeam) : null;
  const winTeam = b && b.winTeam != null ? b.winTeam
    : win ? S.team : (winTank ? winTank.team : (S.team + 1) % 8);
  if (!draw) drawFrame("result", 43 + winTeam, 339, 118);
  if (draw) txt("平手", 339, 104, { size: 28, bold: true, align: "center" });
  if (b) {
    b.tanks.forEach((t, i) => {
      const y = 150 + 38 * i;
      // 原版無平手路徑（VA 0x428eb8 勝隊 byte 單一裁決）；平手適配呈現
      // 比照溢出行為：LOST 底圖+全列灰階+無獎勵+無隊伍字母
      const winnerSide = !draw && t.team === winTeam;
      drawFrame("result", (winnerSide ? 6 : 19) + (t.id - 1), 90, y);
      // 名字隊伍色表 VA 0x44db8c + 暗紅陰影偏移(+1,0)
      const TEAM_COLORS = ["#ffffff","#ffff00","#ff0000","#0000ff",
                           "#9570cc","#73aaa7","#b89c63","#d9ff86"];
      txt(clipText(t.name, 105, 13), 141, y - 10,
          { size: 13, bold: true, color: "#360000", shadow: false });
      txt(clipText(t.name, 105, 13), 140, y - 10,
          { size: 13, bold: true, color: S.teamColor ? TEAM_COLORS[t.team ?? 0] : "#ffffff", shadow: false });
      txt(t.def.name_zh + (t.alive ? "" : "（出局）"), 140, y + 7,
          { size: 11, color: "#dbe6ff" });
      if (!draw && b.reward > 0 && ((win && i === b.tanks.findIndex(u => u.team === winTeam)) || (!win && t.isPlayer))) {
        drawDigits("result", 33, b.reward, 255, y, 10, 6);
        const coins = Math.min(20, Math.floor(b.reward / 1000));
        const step = coins ? Math.min(36, 170 / coins) : 36;
        for (let c = 0; c < coins; c++)
          drawFrame("result", 32, 350 + c * step, y);
      }
    });
    { // v6: 摘要置中面板 x48-606，超寬降字級
      const s = `${b.resultText}　金幣+${b.reward}　目前 ${S.gold}　勝${S.wins}/敗${S.losses}`;
      txt(s, 320, 428, { size: textW(s, 12) > 540 ? 11 : 12, bold: true,
          align: "center", color: "#102040", shadow: false });
    }
  }
  drawButtons();
}

// ---------------- 戰鬥 ----------------
// 原版邏輯 tick=50ms（VA 0x411240）。HTML 以 60fps 呈現，下列常數為
// tick 值換算：角度/蓄力/移動每 frame 取 tick/3，加速度取 tick/9。
const GRAV = 1/9;              // 1px/tick^2（VA 0x411d30 各 case mov 0x64）
const TURN_LIMIT = 1203;       // 401 tick（VA 0x4145a1）×3 frame
const WORLD_H = 960;           // 原版地圖 row 陣列固定 960（VA 0x401730）
function stageIndex() {
  if (S.selStage === -1) return 0;
  if (S.selStage >= 1 && S.selStage <= 10) return S.selStage;
  return 1 + Math.floor(Math.random()*10);
}
const stageImgCache = new Map();
function loadStageImages(idx) {
  const meta = D.stage_meta[idx];
  if (!meta) return null;
  const layers = meta.layers.map(l => {
    let im = stageImgCache.get(l.file);
    if (!im) { im = new Image(); let t = 0;
      im.onerror = () => { if (++t <= 3) setTimeout(() => { im.removeAttribute("src"); im.src = mapAsset(l.file); }, 300 * t); };
      im.src = mapAsset(l.file); stageImgCache.set(l.file, im);
      while (stageImgCache.size > 40) stageImgCache.delete(stageImgCache.keys().next().value); }
    return { ...l, img: im };
  });
  // 保留原版動畫層順序（含重複幀）；啟動節奏見 updateBattle
  // v6: 動畫層為背景座標系修補塊；ox<-1000 者為 bg 拼貼，非動畫幀
  return { idx, layers, fg: layers[0], bg: layers[1],
           anim: layers.slice(2).filter(l => l.ox > -1000) };
}
function startBattle() {
  if (!S.cpuTeams.slice(0, S.cpuCount).some(tm => tm !== S.team)) {
    toast("至少需要一支敵隊，請調整隊伍"); sfx("Push1.wav"); return;
  }
  S.keys = {};
  const idx = stageIndex();
  const st = loadStageImages(idx);
  if (!st) { toast("地圖資料載入失敗"); return; }
  const worldW = st.fg.w, worldH = WORLD_H;
  const b = {
    stageIdx: idx, stage: st, worldW, worldH,
    camX: 0, camY: Math.max(0, worldH - VIEW_H),
    camTargetX: 0, camTargetY: Math.max(0, worldH - VIEW_H), camTick: 0,
    tanks: [], projectiles: [], explosions: [], zones: [], texts: [],
    fires: [], mines: [], satellites: [], fallingBomb: null,
    wind: Math.floor(Math.random()*37) - 13, // VA 0x42751b: rand%37-13
    windDir: Math.random() < 0.5 ? -1 : 1,
    windCountdown: 5 + Math.floor(Math.random()*20),
    snowRounds: 0, fogRounds: 0,
    turn: 0, turnSerial: 0, phase: "loading", phaseT: 0, impactT: 0,
    current: null, winner: null, reward: 0, resultText: "",
    mask: null, indMask: null, fgCanvas: null, indCanvas: null,
    time: 0, shots: 0, hits: 0,
    aiPlan: null, charge: null, message: "", abandoned: false,
    acc: 0, ended: false, autoShot: null,
    animState: { active:false, timer:0, frame:0 },
  };
  b.bgmSeed = Math.floor(Math.random()*65536);
  S.battle = b;
  setScreen("battle");
  const fgImg = st.fg.img;
  const ready = () => { if (S.battle === b && !b.abandoned) initBattleField(b); };
  if (fgImg.complete && fgImg.naturalWidth) ready();
  else {
    fgImg.onload = ready;
    fgImg.onerror = () => {
      if (S.battle !== b) return;
      toast("地圖圖載入失敗，已回設定畫面");
      S.battle = null; setScreen("chat");
    };
  }
}
function decodeMask(b64, n) {
  const out = new Uint8Array(n);
  if (!b64) return out;
  const bin = atob(b64);
  for (let i=0;i<n;i++) out[i] = (bin.charCodeAt(i>>3) >> (i&7)) & 1;
  return out;
}
function initBattleField(b) {
  const fg = b.stage.fg;
  const c = document.createElement("canvas");
  c.width = fg.w; c.height = fg.h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(fg.img, 0, 0);
  b.fgCanvas = c; b.fgCtx = g;
  const meta = D.stage_meta[b.stageIdx];
  b.mask = decodeMask(meta.mask_b64, fg.w*fg.h);
  if (!meta.mask_b64) {
    try {
      const data = g.getImageData(0,0,fg.w,fg.h).data;
      for (let i=0;i<fg.w*fg.h;i++) b.mask[i] = data[i*4+3] > 10 ? 1 : 0;
    } catch(e) { /* file:// canvas 受污染時靠內嵌遮罩 */ }
  }
  b.indMask = decodeMask(meta.indestructible_b64, fg.w*fg.h);
  if (meta.indestructible_b64) {
    // 神殿 tail=1000：palette index>=240 不可破壞（VA 0x41cb38/0x401e20）
    const mc = document.createElement("canvas"); mc.width = fg.w; mc.height = fg.h;
    const mg = mc.getContext("2d");
    const img = mg.createImageData(fg.w, fg.h);
    for (let i=0;i<b.indMask.length;i++) if (b.indMask[i]) {
      img.data[i*4]=255; img.data[i*4+1]=255; img.data[i*4+2]=255; img.data[i*4+3]=255;
    }
    mg.putImageData(img,0,0);
    const ic = document.createElement("canvas"); ic.width = fg.w; ic.height = fg.h;
    const ig = ic.getContext("2d");
    ig.drawImage(c,0,0);
    ig.globalCompositeOperation = "destination-in";
    ig.drawImage(mc,0,0);
    b.indCanvas = ic;
  }
  let solid = 0;
  for (let i=0;i<b.mask.length;i++) solid += b.mask[i];
  if (solid < 100) {
    toast("地形資料異常，已回設定畫面");
    S.battle = null; setScreen("chat"); return;
  }
  const defs = [{ id:S.selTank, isPlayer:true, name:S.playerName, team:S.team }];
  const used = new Set([S.selTank]);
  for (let i=0;i<S.cpuCount;i++) {
    let id; do { id = 1 + Math.floor(Math.random()*12); } while (used.has(id)); // 原版池1-12
    used.add(id);
    defs.push({ id, isPlayer:false, name:"電腦"+(i+1), team:S.cpuTeams[i] });
  }
  defs.forEach(d => {
    // 原版出生 x=serverWord%(mapWidth-100)+60（VA 0x43bd7f）
    let x = 60 + Math.floor(Math.random()*65536) % Math.max(1,b.worldW-100);
    // 【適配】無地表或與已出生坦克太近（<70px）時重抽，避免八人擠疊
    for (let tries=0; tries<40 && (surfaceY(b,x)==null ||
         b.tanks.some(t => Math.abs(t.x - x) < 70)); tries++)
      x = 60 + Math.floor(Math.random()*65536) % Math.max(1,b.worldW-100);
    if (surfaceY(b,x)==null || b.tanks.some(t => Math.abs(t.x - x) < 70)) {
      for (let gap=70; gap>=0; gap-=10) {
        let found=null;
        for (let sx=60; sx<b.worldW-40; sx+=10)
          if (surfaceY(b,sx)!=null && !b.tanks.some(t=>Math.abs(t.x-sx)<gap)) { found=sx; break; }
        if (found!=null) { x=found; break; }
      }
    }
    b.tanks.push(makeTank(d, x, b));
  });
  b.phase = "aim";
  nextTurn(b, true);
  if (b.current) {
    b.camX = b.camTargetX; b.camY = b.camTargetY;
    toast(`地圖：${stageName(b.stageIdx)}｜${b.current.name} 先攻`, 2600);
  }
  refreshHudItems(); refreshWeaponBtns();
}
function surfaceY(b, x) {
  // 原版地表查詢 VA 0x401dd0：由上往下第一個 palette index!=0
  return groundY(b, x, 0);
}
function makeTank(d, x, b) {
  const def = tankDef(d.id);
  const y = surfaceY(b, x);
  return {
    id:d.id, def, isPlayer:d.isPlayer, name:d.name, team:d.team ?? 0,
    x, y: y == null ? 100 : y, hp:def.hp, maxHp:def.hp,
    angle: (def.angle_min + def.angle_max) / 2, // VA 0x43dae0
    facing: d.isPlayer ? 1 : -1, weapon:1,
    moveLeft:def.move, delayAcc:500 + def.delay, alive:true,
    items: d.isPlayer ? (S.itemsOn ? [...S.inventory] : [])
                      : (S.itemsOn ? aiItems() : []),
    shield:false, shieldTimer:0, poison:false, usedItem:false,
    powerMul:1, amplifiedNext:false, fireAttach:false, poisonAttach:false,
    throughTornado:false,
    pendingItemShot:null, autoDouble:null,
    vx:0, vy:0, falling:false, dmgDealt:0, turnTime:0, movedPx:0,
    moveTicks:0, moveAcc:0, turnWait:0, slope:0,
    effects:{}, active:{}, lastMiss:null, warnedLow:false,
  };
}
function aiItems() {
  // 【適配】電腦道具池（AI 自創）；決策分支涵蓋池內道具
  const pool = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,24,25,26,27,28,29,30,31,32,33,34,35];
  const out = [];
  while (out.length < 3) {
    const id = pool[Math.floor(Math.random()*pool.length)];
    if (!out.includes(id)) out.push(id);
  }
  return out;
}
function groundY(b, x, fromY) {
  const fg = b.stage.fg;
  const ix = clamp(Math.round(x), 0, fg.w-1);
  const startY = fromY == null ? 0 : clamp(Math.round(fromY - fg.oy), 0, fg.h-1);
  for (let y=startY;y<fg.h;y++) if (b.mask[y*fg.w+ix]) return fg.oy + y;
  return null;
}
function solidAt(b, x, y) {
  const fg = b.stage.fg;
  const ix = Math.round(x), iy = Math.round(y - fg.oy);
  if (ix < 0 || ix >= fg.w || iy < 0 || iy >= fg.h) return false;
  return b.mask[iy*fg.w+ix] === 1;
}
function destroyTerrain(b, x, y, r) {
  const fg = b.stage.fg;
  const cx = Math.round(x), cy = Math.round(y - fg.oy);
  const x0 = Math.max(0, cx-r), x1 = Math.min(fg.w-1, cx+r);
  const y0 = Math.max(0, cy-r), y1 = Math.min(fg.h-1, cy+r);
  for (let yy=y0;yy<=y1;yy++) for (let xx=x0;xx<=x1;xx++) {
    const dx=xx-cx, dy=yy-cy, i=yy*fg.w+xx;
    if (dx*dx+dy*dy <= r*r && !(b.indMask && b.indMask[i])) b.mask[i] = 0;
  }
  const g = b.fgCtx;
  g.save(); g.globalCompositeOperation = "destination-out";
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI*2); g.fill(); g.restore();
}
function aliveTanks(b){ return b.tanks.filter(t=>t.alive); }
// v8 組隊：同隊為隊友，AI 只打不同隊（原版同字母同隊語意）
function enemiesOf(b, t){ return b.tanks.filter(o=>o.alive && o.team !== t.team); }
function alliesOf(b, t){ return b.tanks.filter(o=>o.alive && o.team === t.team); }
function effectActive(t, name){ return !!(t.active && t.active[name]); }
function lowHpThreshold(t){ return t.id === 12 ? t.maxHp/2 : t.maxHp*3/10; }
function slopeBase(b, t) {
  // VA 0x40a6d0：x-9/x/x+9 取樣，dy=右-左，slope=atan(dy/18)
  const c = groundY(b,t.x,t.y-18) ?? 10000;
  let l = groundY(b,t.x-9,t.y-18) ?? 10000;
  let r = groundY(b,t.x+9,t.y-18) ?? 10000;
  if (l > c+30 && r < c+30) l = 2*c - r;
  if (r > c+30 && l < c+30) r = 2*c - l;
  return Math.atan2(r-l, 18) * 57.29579143313326;
}
function slopeFor(b, t, dir) {
  const base = slopeBase(b,t);
  return (dir == null ? t.facing : dir) === 1 ? -base : base;
}
function effectiveAngle(b, t) {
  t.slope = slopeFor(b,t);
  return t.angle + t.slope;
}
function checkBattleEnd(b) {
  if (b.ended) return true;
  // v8 組隊 + v26 多隊修正：只剩一支存活隊伍才結束。玩家隊全滅
  // 但仍有兩支以上敵隊時續戰至分出勝隊，不提早判 cpu 勝。
  const aliveTeams = [...new Set(b.tanks.filter(t => t.alive).map(t => t.team))];
  if (aliveTeams.length > 1) return false;
  b.winTeam = aliveTeams.length ? aliveTeams[0] : null;
  endBattle(b, !aliveTeams.length ? "draw"
    : aliveTeams[0] === S.team ? "player" : "cpu");
  return true;
}
function updateWind(b) {
  // VA 0x415190：隨機漫步，clamp ±35，方向 countdown 5..24
  b.wind += Math.floor(Math.random()*6) * b.windDir;
  let clamped = false;
  if (b.wind > 35) { b.wind = 35; clamped = true; }
  if (b.wind < -35) { b.wind = -35; clamped = true; }
  if (clamped && Math.random() < 0.25) {
    b.windDir *= -1; b.windCountdown = 5 + Math.floor(Math.random()*20);
  }
  if (--b.windCountdown <= 0) {
    b.windDir *= -1; b.windCountdown = 5 + Math.floor(Math.random()*20);
  }
}
function rollWeather(b) {
  // VA 0x415190：只在未啟動時擲；隨機持續=玩家數+1
  const dur = b.tanks.length + 1;
  if (!b.snowRounds && Math.random() < 1/25) {
    b.snowRounds = dur; b.fires = [];
    toast("隨機天氣：降雪", 1800);
  }
  if (!b.fogRounds && b.stageIdx !== 0 && Math.random() < 1/50) {
    b.fogRounds = dur; toast("隨機天氣：濃霧", 1800);
  }
  if (!b.zones.some(z=>z.kind==="tornado") && Math.random() < 1/50) {
    const x = 50 + Math.floor(Math.random()*Math.max(1,b.worldW-100));
    b.zones.push({kind:"tornado",x,y:groundY(b,x,0)??600,r:55,rounds:dur,owner:null});
    toast("隨機事件：龍捲風", 1800);
  }
  if (!b.zones.some(z=>z.kind==="amplify") &&
      (b.stageIdx === 0 || Math.random() < 1/15)) {
    const x = 50 + Math.floor(Math.random()*Math.max(1,b.worldW-100));
    b.zones.push({kind:"amplify",x,y:groundY(b,x,0)??600,r:55,rounds:dur,owner:null});
    if (b.stageIdx !== 0) toast("隨機事件：增幅牆", 1800);
  }
}
function settleWeatherAndZones(b) {
  if (b.snowRounds > 0) b.snowRounds--;
  if (b.fogRounds > 0) b.fogRounds--;
  b.zones.forEach(z => { if (z.justCreated) z.justCreated = false; else z.rounds--; });
  b.zones = b.zones.filter(z => z.rounds > 0);
  // 火災結算 VA 0x40baf0：壽命遞減、左右蔓延
  const spread = [];
  b.fires.forEach(f => {
    if (f.justCreated) { f.justCreated = false; return; }
    f.life--;
    if (f.life >= 0) [-10,10].forEach(dx => {
      const x = f.x+dx, gy = groundY(b,x,f.y-30);
      if (gy != null && Math.abs(gy-f.y) <= 20 &&
          !b.fires.some(o=>Math.abs(o.x-x)<6) &&
          !spread.some(o=>Math.abs(o.x-x)<6))
        spread.push({x,y:gy,life:2,timer:0,owner:f.owner,justCreated:true});
    });
  });
  b.fires = b.fires.filter(f => f.life >= 0).concat(spread);
  if (b.snowRounds > 0) b.fires = [];
}
function nextTurn(b, first) {
  if (checkBattleEnd(b)) return;
  if (!first) {
    settleWeatherAndZones(b);
    updateWind(b);
    rollWeather(b);
  } else if (b.stageIdx === 0) {
    rollWeather(b);
  }
  let cur = null, guard = 0;
  while (guard++ < 20) {
    cur = null;
    { const alive = aliveTanks(b);
      const minD = Math.min(...alive.map(t=>t.delayAcc));
      const ties = alive.filter(t=>t.delayAcc===minD);
      cur = ties[b.turnSerial % ties.length] || null; }
    if (!cur) { checkBattleEnd(b); return; }
    b.current = cur;
    b.turnSerial++;
    cur.active = {};
    for (const k in cur.effects) {
      if (cur.effects[k] > 0) { cur.active[k] = true; cur.effects[k]--; }
    }
    if (cur.shieldTimer > 0) cur.shieldTimer--;
    cur.shield = cur.shieldTimer > 0;
    cur.moveLeft = cur.active.moveLock ? 0 :
      cur.def.move * ((cur.active.moveUp || cur.effects.moveUp > 0) ? 2 : 1);
    cur.usedItem = false;
    cur.amplifiedNext = cur.amplifiedNext || !!cur.active.powerUp;
    cur.powerMul = cur.amplifiedNext ? 1.5 : 1;
    // v28 附加狀態保留至真正發射（跳過回合不吞，與 pending 一致）
    // autoDouble 跨回合保留（VA 0x414430 不重置 0x2e8）；
    // pendingItemShot 比照保留，避免跳過回合吞道具（原版待證據，適配）
    cur.weapon = 1; cur.turnTime = 0; cur.movedPx = 0; cur.moveTicks = 0;
    cur.moveAcc = 0; cur.turnWait = 0; cur.fired = false;
    // 中毒結算 VA 0x414fba：低 HP 門檻解除，否則固定 40/抗毒 20
    if (cur.poison) {
      if (cur.hp <= lowHpThreshold(cur)) {
        cur.poison = false;
        b.texts.push({x:cur.x,y:cur.y-60,text:"中毒解除",color:"#7dff8a",t:0});
      } else {
        damageTankRaw(b, cur, (cur.def.tail3[0] & 8) ? 20 : 40, null, "毒", "env");
      }
    }
    if (cur.alive) break;
    if (checkBattleEnd(b)) return;
    cur.delayAcc += 100000;
  }
  if (!cur || !cur.alive) return;
  b.turn++;
  b.phase = cur.isPlayer ? "aim" : "aiThink";
  b.phaseT = 0; b.aiPlan = null; b.charge = null;
  centerCamOn(b, cur);
  // 落下道具箱事件 VA 0x415505：道具模式 1/15，目標坦克 x+rand%51-20
  if (S.itemsOn && Math.random() < 1/15) {
    const alive = aliveTanks(b);
    const target = alive[Math.floor(Math.random()*alive.length)];
    b.fallingBomb = { x: target.x + Math.floor(Math.random()*51) - 20,
                      y: 25, vy: 1, phase:"warn", t:0, nextPhase:b.phase };
    b.phase = "event";
    toast("道具箱落下中！", 1800);
  } else if (!first) {
    toast(`${cur.name} 的回合｜風力 ${b.wind>0?"→":b.wind<0?"←":"・"} ${Math.abs(b.wind)}`, 1600);
  }
  sfx("Turn.wav", 0.5);
  refreshHudItems(); refreshWeaponBtns();
}
function endBattle(b, winner) {
  if (b.ended) return;
  b.ended = true;
  b.phase = "over"; b.winner = winner;
  if (b.winTeam == null && winner !== "draw") {
    const alive = b.tanks.find(t => t.alive);
    b.winTeam = winner === "player" ? S.team : alive ? alive.team : null;
  }
  const win = winner === "player", draw = winner === "draw";
  const participants = b.tanks.length;
  const cpuCount = b.tanks.filter(t=>!t.isPlayer).length;
  // 原版獎勵池 VA 0x43b9a0：10000*參賽者/隊伍人數+人數劣勢補償，上限500000。
  // 敗/平金額原版由伺服器決定且不顯示；小額為明標適配。
  // VA 0x43b9a0：(10000*參賽者)/勝隊人數 + (最大隊人數-勝隊人數)*10000，上限500000
  const teamCounts = {};
  b.tanks.forEach(t => { teamCounts[t.team] = (teamCounts[t.team]||0)+1; });
  const winTeamCount = teamCounts[S.team] || 1;
  const maxTeamCount = Math.max(...Object.values(teamCounts));
  b.reward = win ? Math.min(500000,
      Math.floor(10000*participants/winTeamCount) +
      Math.max(0, maxTeamCount-winTeamCount)*10000)
    : draw ? 0 : 500; // 敗原版伺服器決定小額適配；平手無獎勵
  S.gold = Math.min(999999999, S.gold + b.reward);
  if (win) { S.wins++; sfx("Friend.wav"); }
  else if (!draw) { S.losses++; sfx("Enemy.wav"); }
  const me = b.tanks.find(t=>t.isPlayer);
  if (S.itemsOn && me) S.inventory = [...me.items].slice(0,4);
  persist();
  b.resultText = `${stageName(b.stageIdx)}｜回合 ${b.turn}｜玩家 HP ${Math.max(0,Math.round(me ? me.hp : 0))}` +
                 `｜玩家命中 ${b.hits}/${b.shots}`;
  setTimeout(() => {
    if (S.battle === b && !b.abandoned && S.screen === "battle") setScreen("result");
  }, 1600);
}
function centerCamOn(b, t) {
  // VA 0x401b30：desired=target-(320,240)，之後每 tick 1/8 追趕
  b.camTargetX = clamp(t.x - 320, 0, Math.max(0, b.worldW - W));
  b.camTargetY = clamp(t.y - 240, 0, Math.max(0, b.worldH - VIEW_H));
}
function damageTankRaw(b, t, dmg, attacker, label, source) {
  if (!t.alive || dmg <= 0) return 0;
  if (t.shieldTimer > 0 && source !== "env") {
    t.shieldTimer = 0; t.shield = false;
    b.texts.push({x:t.x,y:t.y-60,text:"護盾擋下！",color:"#9fe8ff",t:0});
    return 0;
  }
  dmg = Math.trunc(dmg);
  if (dmg <= 0) return 0;
  delete t.effects.invisible; if (t.active) delete t.active.invisible;
  const dealt = Math.min(dmg, t.hp);
  t.hp -= dmg;
  if (attacker) attacker.dmgDealt += dealt;
  b.texts.push({ x:t.x, y:t.y-46, text:"-"+dmg+(label?" "+label:""),
                 color:"#ffdf5a", t:0 });
  if (t.hp > lowHpThreshold(t)) t.warnedLow = false;
  if (t.isPlayer && t.hp > 0 && t.hp <= lowHpThreshold(t) && !t.warnedLow) {
    t.warnedLow = true; sfx("Warring.wav", 0.7); toast("警告：HP 過低！", 1800);
  }
  if (t.hp <= 0) {
    t.hp = 0; t.alive = false;
    b.explosions.push({x:t.x,y:t.y-10,r:46,t:0,max:26});
    toast(`${t.name} 被擊毀！`, 2000);
  }
  return dmg;
}
function explode(b, x, y, radius, attack, attacker, opts) {
  opts = opts || {};
  const shielded = new Set();
  b.explosions.push({ x, y, r:radius, t:0, max:26 });
  b._shake = Math.min(7, 2 + radius / 12); // v39 命中震動適配
  if (!opts.noTerrain) destroyTerrain(b, x, y, Math.round(radius*0.72));
  if (attack > 0) {
    const effR = Math.sqrt(1.25) * radius; // VA 0x407b70
    const atk = attack * (opts.amplified ? 1.5 : 1);
    for (const t of aliveTanks(b)) {
      const dx = x - t.x;
      const dy = y - t.y + (opts.mode === "mine" ? 0 : 17);
      const dist = Math.hypot(dx, dy);
      if (dist >= effR) continue;
      let dmg = Math.trunc(atk * Math.trunc(effR - dist) / radius);
      dmg = Math.trunc(dmg * 100 / t.def.defense);
      const aByte = opts.weaponByte ?? 0, dByte = t.def.tail3[0];
      if (opts.mode === "satellite") {
        if (dByte & 2) dmg = Math.trunc(dmg * 7 / 10);
      } else if (opts.mode === "mine") {
        if ((aByte & dByte) & 0xf0) dmg = Math.trunc(dmg * 7 / 10); // VA 0x40ec27
        if ((aByte & dByte) & 0x0f) dmg = Math.trunc(dmg * 9 / 10);
      } else {
        if ((aByte & dByte) & 0xf0) dmg = Math.trunc(dmg * 8 / 10);
        if ((dByte & 0x10) && (aByte & 0x80)) dmg += Math.trunc(dmg / 10);
        if ((aByte & dByte) & 0x0f) dmg = Math.trunc(dmg * 9 / 10);
      }
      const hadShield = t.shieldTimer > 0;
      damageTankRaw(b, t, dmg, attacker, opts.label || null, "shell");
      if (hadShield && t.shieldTimer === 0) shielded.add(t);
    }
  }
  for (const t of aliveTanks(b)) settleTank(b, t);
  return shielded;
}
function settleTank(b, t) {
  const gy = groundY(b, t.x, t.y - 4);
  if (gy == null) { t.falling = true; t.vy = Math.max(t.vy, 0); }
  else if (t.y < gy - 2) { t.falling = true; }
  else { t.y = gy; t.falling = false; t.vy = 0; }
}
function createFire(b, x, y, owner) {
  if (b.snowRounds > 0) return; // VA 0x413d70 雪天不建立
  const gy = groundY(b,x,y-60);
  b.fires.push({x,y:gy==null?y:gy,life:2,timer:0,owner,justCreated:true});
}
function createPoisonCloud(b, x, y, owner) {
  // VA 0x413e10/0x40b380：雪天不建立；矩形判定、每8tick直接扣1/2、
  // 隨風漂移 wind/40、期限初值4每回合遞減；不設中毒狀態
  if (b.snowRounds > 0) return;
  b.zones.push({kind:"poison",x,y,r:50,rounds:4,owner,justCreated:true,timer:0});
}
function applyPoisonArea(b, x, y, radius) {
  const effR = Math.sqrt(1.25)*radius;
  aliveTanks(b).forEach(t => {
    if (Math.hypot(x-t.x,y-t.y+17) < effR) t.poison = true;
  });
}
function createSatellite(b, x, y, owner, amplifiedDamage) {
  b.satellites.push({x,y,owner,amplifiedDamage:!!amplifiedDamage,
                     phase:"descend",t:0,laserT:0});
  sfx("heli.wav", 0.6);
}
function muzzle(t) {
  return { x: t.x + t.facing*12, y: t.y - 20 }; // VA 0x409b57 附近
}
function initialVelocity(b, t, angle, power) {
  const eff = angle + slopeFor(b,t);
  const rad = eff * 0.01745328888888889; // 3.141592/180, VA 0x44a620
  let vx = Math.trunc(power * Math.cos(rad)), vy = Math.trunc(power * Math.sin(rad));
  if (vx === 0 && vy === 0) { vx = Math.cos(rad) >= 0 ? 1 : 0; vy = Math.sin(rad) > 0 ? 1 : 0; }
  return { vx: t.facing * vx / 3, vy: -vy / 3 };
}
function shotOffsets(shots) {
  // 速度偏移定點（屌哥例 VA 0x412322）；其餘台精確偏移待證據，沿用同格距
  if (shots === 2) return [[-1,-0.75],[1,0.75]];
  if (shots === 3) return [[-2,-1.5],[0,0],[2,1.5]];
  if (shots === 9) {
    const out=[];
    for (const vy of [-1.5,0,1.5]) for (const vx of [-2,0,2]) out.push([vx,vy]);
    return out;
  }
  return [[0,0]];
}
function fire(b, t, angle, power) {
  if (!t.alive || b.ended) return false;
  power = clamp(Math.round(power), 1, t.def.max_power);
  const itemShot = t.pendingItemShot ?? null;
  const shots = itemShot != null ? 1 :
    (WEAPON_SHOTS[t.id] || [1,1])[t.weapon-1];
  let atk = t.weapon === 1 ? t.def.weapon1_attack : t.def.weapon2_attack;
  if (t.id === 9 && t.weapon === 2) atk = 160; // VA 0x43dd93 減半
  let rad = t.weapon === 1 ? t.def.weapon1_radius : t.def.weapon2_radius;
  if (t.id === 11 && b.snowRounds > 0) {
    // VA 0x412ec5/0x412fa5：水鬼雪天攻擊/半徑各 +1/4
    atk += Math.trunc(atk/4); rad += Math.trunc(rad/4);
  }
  if (t.id === 12 && t.hp <= t.maxHp/2) {
    // VA 0x413099：章魚燒低血攻擊 +1/2、半徑 +1/10
    atk += Math.trunc(atk/2); rad += Math.trunc(rad/10);
  }
  const weaponByte = t.def.tail3[t.weapon];
  const center = Math.floor(shots/2);
  const offsets = shotOffsets(shots);
  const m = muzzle(t);
  const v0 = initialVelocity(b,t,angle,power);
  for (let i=0;i<shots;i++) {
    b.projectiles.push({
      x:m.x, y:m.y,
      vx:v0.vx + offsets[i][0]*t.facing/3,
      vy:v0.vy + offsets[i][1]/3,
      owner:t, weapon:t.weapon, attack:atk, baseAttack:atk,
      radius:rad, baseRadius:rad, weaponByte,
      itemShot: i === 0 ? itemShot : null,
      attachFire: i===center && (t.fireAttach || (itemShot==null && t.id===1 && t.weapon===2)),
      attachPoison: i===center && (t.poisonAttach || (itemShot==null && t.id===5 && t.weapon===2)),
      poisonArea: itemShot==null && t.id===2 && t.weapon===2,
      pierceStages: itemShot==null && t.weapon===1 ?
        (t.id===6 ? 4 : t.id===13 ? 3 : 0) : 0,
      pierceMax: t.id===6 ? 4 : t.id===13 ? 3 : 4,
      pierceImmune:0,
      homing: itemShot==null && t.weapon===2 && (t.id===6 || t.id===13),
      homed:false,
      mineShot: itemShot==null && t.id===9 && t.weapon===2,
      satelliteShot: itemShot==null && t.id===10 && t.weapon===2,
      moveFixShot: itemShot==null && t.id===11 && t.weapon===2,
      t:0, trail:[], amplified:!!t.amplifiedNext, done:false,
      windAcc: b.wind/900,
      grav: GRAV, throughTornado: t.throughTornado,
    });
  }
  if (t.isPlayer)
    b.lastPowerMarkerX = 226 + power * 320 / t.def.max_power; // VA 0x40a0d6
  t._firedItem = itemShot != null;
  t.pendingItemShot = null;
  t.fireAttach = false; t.poisonAttach = false; t.amplifiedNext = false; t.throughTornado = false;
  t.fired = true;
  if (t.isPlayer && itemShot == null) { b.shots++; b._shotHitCounted = false; }
  sfx(`Fire${t.id}-${t.weapon}.wav`, 0.8);
  if ((t.id === 6 || t.id === 13) && t.weapon === 2 && itemShot == null) sfx("Homming.wav", 0.5);
  b.phase = "flying"; b.phaseT = 0; b.impactT = 0;
  return true;
}
function stepBallistic(p) {
  // VA 0x407100：先移動，後加速（60fps 子步換算）
  p.x += p.vx/3; p.y += p.vy/3; p.t++;
  p.vx += p.windAcc/3; p.vy += (p.grav ?? GRAV)/3;
}
function stepProjectile(b, p) {
  // VA 0x40e630/0x40c560：vy>0、spawn 後第一 tick 不追、只追一次；
  // 搜尋中心=預測位置 pos+vel/10，目標 (x,y) 本體，完全不排除
  // （自己/隊友/死者/隱形皆可），半徑150，速度 dx/10（曼哈頓<70 時 dx/5）per tick
  if (p.homing && !p.homed && p.t > 9 && p.vy > 0) {
    const cx = p.x + p.vx/10, cy = p.y + p.vy/10;
    let best=null,bestD2=150*150;
    for (const t of b.tanks) {
      const d2 = (t.x-cx)*(t.x-cx) + (t.y-cy)*(t.y-cy);
      if (d2 < bestD2) { bestD2=d2; best=t; }
    }
    if (best) {
      const dx=best.x-p.x, dy=best.y-p.y;
      const k = Math.abs(dx)+Math.abs(dy) < 70 ? 5 : 10;
      p.vx=dx/(k*3); p.vy=dy/(k*3); // vx 單位 px/frame，per tick 位移=3*vx
      p.windAcc=0; p.grav=0; p.homed=true;
      sfx("Homming.wav",0.5);
    }
  }
  for (let s=0;s<3;s++) {
    const px = p.x, py = p.y;
    p.trail.push({x:p.x,y:p.y});
    if (p.trail.length > 40) p.trail.shift();
    stepBallistic(p);
    for (const z of b.zones) {
      if (z.kind === "amplify" && !p.amplified &&
          Math.abs(p.x-z.x) < 12 && p.y > z.y-180 && p.y < z.y+20) {
        p.amplified = true;
        b.texts.push({x:p.x,y:p.y-20,text:"增幅！",color:"#ffe98a",t:0});
        sfx("Firewall.wav", 0.6);
      }
      if (z.kind === "tornado" && Math.abs(p.x-z.x) <= 40 &&
          Math.hypot(p.x-z.x,p.y-z.y) < z.r + 60) {
        // VA 0x4071a0：x±40 內，穿風彈設增幅旗標跳過捕捉；否則捲起
        if (p.throughTornado) {
          if (!p.amplified) {
            p.amplified = true;
            b.texts.push({x:p.x,y:p.y-20,text:"穿龍捲風增幅！",color:"#ffe98a",t:0});
          }
        } else {
          p.vy -= 0.18; p.vx += (p.x < z.x ? -0.04 : 0.04); // 【適配】龍捲風彈道量待證據
        }
      }
    }
    if (p.pierceImmune > 0) { p.pierceImmune--; continue; }
    for (const t of aliveTanks(b)) {
      if (t === p.owner && p.t < 14) continue;
      if (Math.abs(p.x - t.x) < 17 && p.y > t.y-38 && p.y < t.y+4) {
        return impact(b, p, p.x, p.y, t);
      }
    }
    for (let k=1;k<=3;k++) {
      const ix = px + (p.x-px)*k/3, iy = py + (p.y-py)*k/3;
      if (solidAt(b, ix, iy)) return impact(b, p, ix, iy, null);
    }
    if (p.y > b.worldH + 80 || p.x < -120 || p.x > b.worldW + 120) {
      b.texts.push({x:clamp(p.x,40,b.worldW-40), y:b.worldH-40, text:"落空", color:"#bcd0ff", t:0});
      p.owner.lastMiss = { x:p.x, y:p.y, target: enemiesOf(b,p.owner)[0] || null };
      return true;
    }
  }
  return false;
}
function applyEffect(b, t, name, turns) {
  t.effects[name] = turns; // 原版直接覆寫，不疊加取大
}
function clearEffects(t, names) {
  names.forEach(n => { delete t.effects[n]; if (t.active) delete t.active[n]; });
}
function impact(b, p, x, y, directTank) {
  const owner = p.owner;
  if (!(p.mineShot && !directTank)) sfx(`Bomb${owner.id}-${p.weapon}.wav`, 0.85);
  b.impactT = 0;
  const item = p.itemShot;
  const allNear = () => aliveTanks(b).filter(t =>
    (t.x-x)*(t.x-x) + (t.y-y)*(t.y-y) <= 10000);
  const finishAttach = () => {
    if (p.attachFire) createFire(b,x,y,owner);
    if (p.attachPoison) createPoisonCloud(b,x,y,owner);
  };
  if (item === 29) {
    const tx = clamp(x, 20, b.worldW-20);
    const gy = groundY(b, tx, y - 60);
    explode(b, x, y, 26, 0, owner);
    if (gy != null && owner.alive) { owner.x = tx; owner.y = gy; owner.falling = false; owner.vy = 0;
      toast(`${owner.name} 傳送完成`); }
    else toast(`${owner.name} 傳送落點無地表，未移動`);
  } else if (item === 32) {
    explode(b, x, y, 30, 0, owner);
    createSatellite(b,x,y,owner,p.amplified);
  } else if (item === 21) {
    explode(b, x, y, 34, 0, owner);
    b.zones.push({kind:"tornado", x, y, r:55, rounds:3, owner, justCreated:true});
    sfx("Wind.wav", 0.7);
  } else if (item === 18) {
    explode(b, x, y, 30, 0, owner);
    b.zones.push({kind:"amplify", x, y, r:55, rounds:3, owner, justCreated:true});
    sfx("Firewall.wav", 0.7);
  } else if (item != null) {
    explode(b, x, y, 36, 0, owner);
    const targets = allNear();
    if (item === 2) {
      targets.forEach(t => {
        t.hp = Math.min(t.maxHp, t.hp + Math.trunc(t.maxHp*0.3));
        b.texts.push({x:t.x,y:t.y-46,text:"回復30%",color:"#7dff8a",t:0});
      });
    } else if ([8,9,10,11,12,13,14].includes(item)) {
      const names = {8:"angleLock",9:"moveLock",10:"powerHalf",11:"reverse",
                     12:"vertigo",13:"stupidity",14:"fog"};
      const turns = {8:3,9:3,10:3,11:3,12:4,13:4,14:3};
      targets.forEach(t => {
        applyEffect(b,t,names[item],turns[item]);
        b.texts.push({x:t.x,y:t.y-60,text:ITEM_DEFS[item].name,color:"#ffb0b0",t:0});
      });
    } else if ([6,7,30,31].includes(item)) {
      const sets = {
        6:["angleLock","moveLock","powerHalf"],
        7:["reverse","vertigo","stupidity","fog"],
        30:["angleLock","moveLock","powerHalf","reverse","vertigo","stupidity","fog"],
        31:[],
      };
      targets.forEach(t => {
        clearEffects(t, sets[item]);
        if (item === 31) t.poison = false;
        b.texts.push({x:t.x,y:t.y-60,text:"解除妨礙",color:"#7dff8a",t:0});
      });
    } else if (item === 28) {
      targets.forEach((t, i) => {
        const nx = clamp(owner.x + (i - (targets.length-1)/2) * 36, 20, b.worldW-20);
        const gy = groundY(b, nx, owner.y - 60);
        t.x = nx; if (gy != null) { t.y = gy; t.falling = false; }
        else t.falling = true;
        t.vy = 0;
        toast(`${t.name} 被召喚到射手位置`);
      });
    } else if (item === 33) {
      targets.forEach(t => { t.shieldTimer = 10; t.shield = true;
        b.texts.push({x:t.x,y:t.y-60,text:"護盾",color:"#9fe8ff",t:0}); });
    } else if (item === 34) {
      targets.forEach(t => { applyEffect(b,t,"powerUp",1);
        b.texts.push({x:t.x,y:t.y-60,text:"力量提升",color:"#ffe98a",t:0}); });
    }
  } else if (p.mineShot && !directTank) {
    const gy = groundY(b,x,y-30);
    b.mines.push({x,y:gy==null?y:gy,owner,weaponByte:p.weaponByte,armTurn:b.turnSerial});
    b.texts.push({x,y:y-24,text:"地雷",color:"#ffe98a",t:0});
  } else if (p.satelliteShot) {
    explode(b,x,y,24,0,owner);
    createSatellite(b,x,y,owner,p.amplified);
  } else if (p.pierceStages > 0) {
    const stages = p.pierceStages;
    const atk = Math.trunc(p.baseAttack * stages / (p.pierceMax || 4));
    const rad = Math.max(1, Math.trunc(p.baseRadius * stages / (p.pierceMax || 4)));
    explode(b,x,y,rad,atk,owner,{amplified:p.amplified,weaponByte:p.weaponByte});
    p.pierceStages--;
    if (p.pierceStages > 0) {
      p.pierceImmune = 18;
      centerCamOn(b,{x,y});
      checkBattleEnd(b);
      return false;
    }
    finishAttach();
  } else {
    const shielded = explode(b,x,y,p.radius,p.attack,owner,
            {amplified:p.amplified,weaponByte:p.weaponByte});
    if (p.poisonArea) aliveTanks(b).forEach(t => {
      if (!shielded.has(t)) applyPoisonArea(b,x,y,p.radius);
    });
    if (p.moveFixShot) {
      aliveTanks(b).forEach(t => {
        if (!shielded.has(t) && (t.x-x)*(t.x-x)+(t.y-y)*(t.y-y) < p.radius*p.radius)
          applyEffect(b,t,"moveLock",2);
      });
    }
    finishAttach();
  }
  if (item != null || p.mineShot || p.satelliteShot) finishAttach();
  if (item == null) {
    const hitFoe = (directTank && directTank.team !== owner.team) ||
      enemiesOf(b,owner).some(t=>Math.hypot(t.x-x,t.y-y)<p.radius);
    if (hitFoe) {
      owner.lastMiss = null; // 命中清除舊修正
      if (owner.isPlayer && !b._shotHitCounted) { b.hits++; b._shotHitCounted = true; }
    } else {
      const foe = enemiesOf(b,owner)[0] || null;
      owner.lastMiss = { x, y, target: foe };
    }
  }
  centerCamOn(b, {x, y});
  checkBattleEnd(b);
  return true;
}
function delayForTurn(t) {
  // VA 0x40b040；時間項 ((401-remainingTicks)/20)*10（魔數除法核對）
  const elapsedTicks = Math.min(401, Math.floor((t.turnTime||0)/3));
  return 500 + t.def.delay
    + Math.floor(elapsedTicks/20)*10
    + Math.floor((t.moveTicks||0)/6)*10
    + (t.fired ? (t._firedItem ? 100 : t.weapon===2?200:100) : 0)
    + (t.usedItem ? 200 : 0);
}
function afterShot(b) {
  const t = b.current;
  if (checkBattleEnd(b)) return;
  if (t && t.alive && t.autoDouble && t.autoDouble.angle != null) {
    const shot = t.autoDouble; t.autoDouble = null;
    toast(`${t.name} 雙發彈：同角度同力量再射一次`);
    b.phase = "autoFire"; b.phaseT = 0; b.autoShot = { t, ...shot };
    return;
  }
  if (t) t.delayAcc += delayForTurn(t);
  const alive = aliveTanks(b);
  if (alive.length) {
    const minDelay = Math.min(...alive.map(x=>x.delayAcc));
    alive.forEach(x => x.delayAcc -= minDelay);
  }
  nextTurn(b);
}
function useItem(b, t, idx) {
  if (t.usedItem || idx < 0 || idx >= t.items.length || !t.alive) return false;
  if (b.phase !== "aim" && b.phase !== "aiThink") return false;
  const id = t.items[idx];
  const def = ITEM_DEFS[id];
  t.items.splice(idx,1); t.usedItem = true;
  sfx("Fix.wav", 0.7);
  toast(`${t.name} 使用 ${def.name}`);
  // byte9=1 為投射道具（VA 0x415750）；其餘立即生效
  switch(id) {
    case 0: t.hp = Math.min(t.maxHp, t.hp + Math.trunc(t.maxHp*0.2)); break;
    case 1:
      t.hp = Math.min(t.maxHp, t.hp + Math.trunc(t.maxHp*0.4));
      t.fired = false;
      afterShot(b); return true;
    case 3: // byte8 immediate（VA 0x416068）：用後立即結束回合，同 idx1
      alliesOf(b,t).forEach(a =>
        a.hp = Math.min(a.maxHp, a.hp + Math.trunc(a.maxHp*0.2)));
      t.fired = false;
      afterShot(b); return true;
    case 4: t.shieldTimer = 10; t.shield = true; break;
    case 5: applyEffect(b,t,"invisible",3); t.active.invisible = true; break;
    case 15: t.fireAttach = true; break;
    case 16: t.poisonAttach = true; break;
    case 17: { const wasUp = effectActive(t,"moveUp") || t.effects.moveUp > 0;
      applyEffect(b,t,"moveUp",4); t.active.moveUp = true;
      if (!wasUp && !effectActive(t,"moveLock")) t.moveLeft += t.def.move; break; }
    case 19: b.snowRounds = 4; b.fires = []; break;
    case 20: b.fogRounds = 4; break;
    case 22: applyEffect(b,t,"eavesdrop",9); t.active.eavesdrop = true; break;
    case 23: {
      const foes = enemiesOf(b,t).slice().sort((a,c)=>a.delayAcc-c.delayAcc);
      if (foes.length) toast(`查看道具：${foes[0].name} 持有 ${
        foes[0].items.map(i=>ITEM_DEFS[i].name).join("、") || "（無）"}`, 3200);
      break; }
    case 24: t.autoDouble = { pending:true }; break;
    case 25: t.amplifiedNext = true; t.powerMul = 1.5; break;
    case 26: b.wind = -b.wind; b.windDir = -b.windDir; break; // VA 0x415f92 全場取負
    case 27: applyEffect(b,t,"defog",9); t.active.defog = true;
      alliesOf(b,t).forEach(a => { applyEffect(b,a,"defog",9);
        if (a.active) a.active.defog = true; }); break;
    case 35: t.throughTornado = true; break; // VA 0x416062：只穿龍捲風+增幅，風力不歸零
    default:
      if (t.pendingItemShot != null) { toast("已有待發投射道具"); t.items.splice(idx,0,id); t.usedItem=false; return false; }
      t.pendingItemShot = id; break;
  }
  return true;
}
function updateObjects(b, dt) {
  if (b.ended) return;
  // 火災 VA 0x40ba90：每 18 tick 傷害（60fps=54 frame）
  if (b.snowRounds > 0) b.fires = [];
  for (const f of b.fires) {
    f.timer += dt;
    if (f.timer >= 54) {
      f.timer -= 54;
      for (const t of aliveTanks(b)) {
        if (Math.abs(t.x-f.x) <= 10 && t.y >= f.y-17 && t.y <= f.y+2) {
          const dmg = (t.def.tail3[0] & 4) ? 1 : t.id === 11 ? 4 : 2;
          damageTankRaw(b,t,dmg,f.owner,"火","env");
        }
      }
      if (checkBattleEnd(b)) return;
    }
  }
  // 毒雲 VA 0x40b380/0x40b400：隨風漂移、每8tick(24frame)矩形結算扣1/2、雪天消失
  if (b.snowRounds > 0) b.zones = b.zones.filter(z => z.kind !== "poison");
  for (const z of b.zones) {
    if (z.kind !== "poison") continue;
    z.x += b.wind/40 * dt/3;
    z.timer = (z.timer || 0) + dt;
    if (z.timer >= 24) {
      z.timer -= 24;
      for (const t of aliveTanks(b)) {
        if (t.y-17 <= z.y+20 && t.y >= z.y-20 &&
            t.x+10 >= z.x-40 && t.x-10 <= z.x+40) {
          const dmg = (t.def.tail3[0] & 8) ? 1 : 2;
          damageTankRaw(b,t,dmg,z.owner,"毒雲","env");
          if (checkBattleEnd(b)) return;
        }
      }
    }
  }
  // 地雷 VA 0x40e850：排除 id8/id11，傷害基礎 320、半徑30
  b.mines = b.mines.filter(m => {
    if (m.armTurn != null && b.turnSerial <= m.armTurn) return true;
    const trigger = aliveTanks(b).some(t =>
      t.id !== 8 && t.id !== 11 &&
      (t.x-m.x)*(t.x-m.x) + (t.y-m.y)*(t.y-m.y) < 1.25*30*30);
    if (!trigger) return true;
    sfx(`Bomb${m.owner.id}-2.wav`, 0.85);
    explode(b,m.x,m.y,30,320,m.owner,{mode:"mine",weaponByte:m.weaponByte,label:"地雷"});
    checkBattleEnd(b);
    return false;
  });
  // 衛星 VA 0x40ca50：鎖定5tick、雷射10tick，半徑66、攻擊270
  b.satellites = b.satellites.filter(sat => {
    sat.t += dt;
    if (sat.phase === "descend" && sat.t >= 30) { sat.phase="lock"; sat.t=0; }
    else if (sat.phase === "lock" && sat.t >= 15) {
      sat.phase="laser"; sat.t=0;
      sfx(`Bomb${sat.owner.id}-2.wav`, 0.9);
      explode(b,sat.x,sat.y,66,sat.amplifiedDamage?405:270,sat.owner,
              {mode:"satellite",label:"衛星",noTerrain:false});
      checkBattleEnd(b);
    } else if (sat.phase === "laser" && sat.t >= 30) return false;
    return true;
  });
  // 落下道具箱 VA 0x40d4f0/0x40b770/0x40cfa0
  const fb = b.fallingBomb;
  if (fb) {
    fb.t += dt;
    if (fb.phase === "warn") {
      centerCamOn(b,fb);
      if (fb.t >= 75) { fb.phase="fall"; fb.t=0; }
    } else {
      fb.vy += dt/3;
      fb.y += fb.vy*dt/3;
      fb.x += b.wind*dt/600;
      centerCamOn(b,fb);
      const gy = groundY(b,fb.x,fb.y-6);
      if (fb.y >= WORLD_H || fb.x < -40 || fb.x > b.worldW+40) {
        b.fallingBomb = null;
        if (!b.ended) { b.phase = fb.nextPhase; refreshHudItems(); refreshWeaponBtns(); }
      } else if (gy != null && fb.y >= gy) {
        fb.y = gy;
        const nearTank = aliveTanks(b).find(t =>
          Math.abs(t.x-fb.x) <= 16 && t.y >= fb.y-8 && t.y <= fb.y+2);
        if (nearTank) {
          const itemId = Math.floor(Math.random()*36);
          if (nearTank.items.length < 4) {
            nearTank.items.push(itemId); sfx("Fix.wav", 0.7);
            toast(`${nearTank.name} 拾得道具箱：${ITEM_DEFS[itemId].name}`,2200);
          } else if (nearTank.isPlayer) {
            S.gold = Math.min(999999999, S.gold + ITEM_DEFS[itemId].price); persist();
            toast(`道具箱換成金幣 ${ITEM_DEFS[itemId].price}`,2200);
          }
          b.explosions.push({x:fb.x,y:fb.y-10,r:24,t:0,max:20});
        } else {
          // VA 0x40d0f0/0x40d280：半徑平方500，傷害=防禦*trunc(sqrt500-dist)/10
          b.explosions.push({x:fb.x,y:fb.y,r:30,t:0,max:26});
          sfx("Bomb1-1.wav", 0.8);
          destroyTerrain(b,fb.x,fb.y,30);
          for (const t of aliveTanks(b)) {
            const dist = Math.hypot(t.x-fb.x,t.y-fb.y+17);
            if (dist < Math.sqrt(500)) {
              const dmg = Math.trunc(t.def.defense *
                Math.trunc(Math.sqrt(500)-dist) / 10);
              damageTankRaw(b,t,dmg,null,"道具箱","shell");
            }
          }
          aliveTanks(b).forEach(t=>settleTank(b,t));
        }
        b.fallingBomb = null;
        if (!checkBattleEnd(b)) {
          b.phase = fb.nextPhase;
          if (b.current) toast(`${b.current.name} 的回合｜風力 ${b.wind>0?"→":b.wind<0?"←":"・"} ${Math.abs(b.wind)}`,1600);
          refreshHudItems(); refreshWeaponBtns();
        }
      }
    }
  }
}

// ---------------- AI（新設計） ----------------
function simulateShot(b, t, angle, power, windFix) {
  // 【適配】AI 模擬共用原版換算物理；windFix 為難度參數
  const m = muzzle(t);
  const v0 = initialVelocity(b,t,angle,power);
  const p = { x:m.x, y:m.y, vx:v0.vx, vy:v0.vy, t:0,
    windAcc: b.wind * windFix / 900, grav:GRAV };
  for (let i=0;i<2700;i++) {
    stepBallistic(p);
    for (const o of aliveTanks(b)) {
      if (o === t && p.t < 14) continue;
      if (Math.abs(p.x-o.x) < 17 && p.y > o.y-38 && p.y < o.y+4)
        return { x:p.x, y:p.y, hit:o };
    }
    if (solidAt(b,p.x,p.y)) return { x:p.x, y:p.y, hit:null };
    if (p.y > b.worldH+80 || p.x < -120 || p.x > b.worldW+120)
      return { x:p.x, y:p.y, hit:null };
  }
  return { x:p.x, y:p.y, hit:null };
}
function aiChooseShot(b, t, target) {
  const diff = DIFFS[S.difficulty];
  const pers = PERSONALITY[t.id];
  const aMin = t.def.angle_min, aMax = t.def.angle_max;
  const pref = clamp(pers.anglePref, aMin, aMax);
  // 霧/暈眩/隱形目標增加誤差（三段同倍率）
  let errMul = 1;
  if (effectActive(t,"vertigo")) errMul *= 1.8;
  if ((b.fogRounds > 0 || effectActive(t,"fog")) && !effectActive(t,"defog")) errMul *= 1.7;
  if (effectActive(t,"reverse")) errMul *= 2.2;
  if (target && effectActive(target,"invisible")) errMul *= 2.6;
  const radius = t.weapon === 1 ? t.def.weapon1_radius : t.def.weapon2_radius;
  // 【適配】簡單難度以偏移假目標評分（目標誤判），不偷看真目標直擊
  const aimX = target.x + (diff.aimErr ? gauss()*diff.aimErr : 0);
  function score(angle, power) {
    const land = simulateShot(b, t, angle, power, diff.windFix);
    let s;
    if (!diff.aimErr && land.hit === target) s = -120;
    else if (land.hit && land.hit.team === t.team && land.hit !== t) s = 500; // 誤傷友軍重罰
    else if (!diff.aimErr && land.hit) s = -40;
    else s = Math.hypot(land.x-aimX, land.y-(target.y-14));
    // 自傷/隊友濺射風險
    const selfDist = Math.hypot(land.x-t.x, land.y-(t.y-14));
    if (selfDist < radius + 30) s += 260;
    for (const a of alliesOf(b,t)) {
      if (a === t) continue;
      const d = Math.hypot(land.x-a.x, land.y-(a.y-14));
      if (d < radius + 20) s += 320;
    }
    if ((WEAPON_SHOTS[t.id]||[1,1])[t.weapon-1] > 1) s += 15; // 多連發保守罰
    s += Math.abs(angle - pref) * (diff.prefW ?? 0.22);
    return { angle, power, score:s, land };
  }
  let best = null;
  const pMax = t.def.max_power;
  for (let angle=aMin; angle<=aMax; angle+=4)
    for (let power=2; power<=pMax; power+=2) {
      const r = score(angle, power);
      if (!best || r.score < best.score) best = r;
    }
  for (let angle=Math.max(aMin,best.angle-4); angle<=Math.min(aMax,best.angle+4); angle+=1)
    for (let power=Math.max(1,best.power-2); power<=Math.min(pMax,best.power+2); power+=1) {
      const r = score(angle, power);
      if (r.score < best.score) best = r;
    }
  if (t.lastMiss && t.lastMiss.target === target && S.difficulty !== "easy") {
    const dx = (t.lastMiss.x - target.x) * t.facing;
    best.power = clamp(best.power - clamp(dx/90, -3, 3), 1, pMax);
  }
  const boundedGauss = () => clamp(gauss(), -2.2, 2.2);
  best.angle = effectActive(t,"angleLock") ? t.angle :
    clamp(best.angle + boundedGauss()*diff.angleErr*errMul, aMin, aMax);
  best.power = clamp(best.power + boundedGauss()*diff.powerErr*errMul, 1, pMax);
  if (effectActive(t,"powerHalf"))
    best.power = Math.max(best.power, Math.floor(pMax/2));
  return best;
}
function aiPlanTurn(b, t) {
  const diff = DIFFS[S.difficulty];
  const pers = PERSONALITY[t.id];
  let foes = enemiesOf(b,t);
  if (!foes.length) return null;
  // 傻瓜效果：可能把友軍當目標；隱形目標優先序降低
  if (effectActive(t,"stupidity") && Math.random() < 0.4) {
    const allies = alliesOf(b,t).filter(a=>a!==t);
    if (allies.length) foes = allies;
  }
  let target = foes[0];
  for (const f of foes) {
    const score = Math.abs(f.x-t.x)
      + (S.difficulty==="hard" ? f.hp*0.25 : 0)
      + (effectActive(f,"invisible") ? 420 : 0);
    const cur = Math.abs(target.x-t.x)
      + (S.difficulty==="hard" ? target.hp*0.25 : 0)
      + (effectActive(target,"invisible") ? 420 : 0);
    if (score < cur) target = f;
  }
  t.facing = target.x >= t.x ? 1 : -1;
  // 武器選擇：依期望傷害（攻擊×發數）與距離/半徑，不盲目隨機
  const shots = WEAPON_SHOTS[t.id] || [1,1];
  const dmg1 = t.def.weapon1_attack * shots[0];
  const dmg2 = (t.id === 9 ? 160 : t.def.weapon2_attack) * shots[1];
  const dist0 = Math.abs(target.x - t.x);
  let w2prob = dmg2 / Math.max(1, dmg1 + dmg2);
  if (target.hp < dmg2 && dist0 < 520) w2prob += 0.22;
  if (dist0 > 760) w2prob -= 0.15;
  t.weapon = Math.random() < clamp(w2prob, 0.08, 0.85) ? 2 : 1;
  // 道具決策（優先序：保命 > 輔助 > 攻擊）
  let itemIdx = -1;
  if (S.itemsOn && t.items.length && Math.random() < diff.itemSmart) {
    const hpFrac = t.hp/t.maxHp;
    const find = id => t.items.indexOf(id);
    if (hpFrac < 0.3 && find(1)>=0) itemIdx = find(1);
    else if (hpFrac < 0.45 && find(0)>=0) itemIdx = find(0);
    else if (hpFrac < 0.5 && find(3)>=0) itemIdx = find(3);
    else if (find(31)>=0 && t.poison) itemIdx = find(31);
    else if (find(6)>=0 && (effectActive(t,"angleLock")||effectActive(t,"moveLock")||effectActive(t,"powerHalf"))) itemIdx = find(6);
    else if (find(7)>=0 && (effectActive(t,"reverse")||effectActive(t,"vertigo")||effectActive(t,"stupidity")||effectActive(t,"fog"))) itemIdx = find(7);
    else if (find(30)>=0 && (effectActive(t,"angleLock")||effectActive(t,"moveLock")||effectActive(t,"powerHalf")||effectActive(t,"reverse")||effectActive(t,"vertigo")||effectActive(t,"stupidity")||effectActive(t,"fog"))) itemIdx = find(30);
    else if (b.fires.length && find(19)>=0) itemIdx = find(19);
    else if ((b.fogRounds>0||effectActive(t,"fog")) && find(27)>=0) itemIdx = find(27);
    else if (find(20)>=0 && hpFrac < 0.5 && Math.random()<0.4) itemIdx = find(20);
    else if (b.zones.some(z=>z.kind==="tornado") && find(35)>=0) itemIdx = find(35);
    else if (target.hp < 340 && find(24)>=0) itemIdx = find(24);
    else if (find(25)>=0 && Math.random()<pers.aggr*0.5) itemIdx = find(25);
    else if (find(4)>=0 && hpFrac < 0.6) itemIdx = find(4);
    else if (find(5)>=0 && hpFrac < 0.55) itemIdx = find(5);
    else if (find(17)>=0 && (dist0 < 170 || dist0 > 780)) itemIdx = find(17);
    else if (find(2)>=0 && hpFrac < 0.55) itemIdx = find(2);
    else if (find(33)>=0 && hpFrac < 0.65) itemIdx = find(33);
    else if (find(9)>=0 && Math.random()<0.35) itemIdx = find(9);
    else if (find(12)>=0 && Math.random()<0.3) itemIdx = find(12);
    else if (find(6)>=0 && (effectActive(t,"angleLock")||effectActive(t,"moveLock")||effectActive(t,"powerHalf"))) itemIdx = find(6);
    else if (find(7)>=0 && (effectActive(t,"reverse")||effectActive(t,"vertigo")||effectActive(t,"stupidity")||effectActive(t,"fog"))) itemIdx = find(7);
    else if (find(30)>=0 && (effectActive(t,"angleLock")||effectActive(t,"reverse")||effectActive(t,"vertigo"))) itemIdx = find(30);
    else if (find(31)>=0 && t.poison) itemIdx = find(31);
    else if (find(8)>=0 && Math.random()<0.25) itemIdx = find(8);
    else if (find(10)>=0 && Math.random()<0.25) itemIdx = find(10);
    else if (find(11)>=0 && Math.random()<0.25) itemIdx = find(11);
    else if (find(13)>=0 && Math.random()<0.25) itemIdx = find(13);
    else if (find(14)>=0 && Math.random()<0.25) itemIdx = find(14);
    else if (find(18)>=0 && Math.random()<0.25) itemIdx = find(18);
    else if (find(28)>=0 && dist0 > 650 && Math.random()<0.3) itemIdx = find(28);
    else if (find(34)>=0 && Math.random()<0.3) itemIdx = find(34);
    else if (find(29)>=0 && (hpFrac < 0.35 ||
      enemiesOf(b,t).filter(f=>Math.abs(f.x-t.x)<220).length >= 2)) itemIdx = find(29);
    else if (find(32)>=0 && Math.random()<0.4) itemIdx = find(32);
    else if (find(21)>=0 && Math.random()<0.3) itemIdx = find(21);
    else if (find(15)>=0 && Math.random()<0.3) itemIdx = find(15);
    else if (find(16)>=0 && Math.random()<0.3) itemIdx = find(16);
  }
  // 移動決策（道具移動提升會在 useItem 後放大 moveLeft，moveTo 依放大後估算）
  let moveTo = null;
  const dist = Math.abs(target.x - t.x);
  const moveBudget = t.def.move * 1.5 * ((itemIdx>=0 && t.items[itemIdx]===17) ? 2 : 1);
  if (!effectActive(t,"moveLock") && Math.random() < diff.moveSmart) {
    if (dist < 170) moveTo = t.x + (t.x<target.x?-1:1) * moveBudget * 0.8;
    else if (dist > 780 && Math.random() < pers.movePref)
      moveTo = t.x + (target.x>t.x?1:-1) * moveBudget * 0.8;
    else if (Math.random() < 0.18) moveTo = t.x + rand(-1,1) * moveBudget * 0.6;
    if (moveTo != null) {
      moveTo = clamp(moveTo, 24, b.worldW-24);
      const mgy = groundY(b, moveTo, t.y - 30);
      if (mgy == null || Math.abs(mgy - t.y) > 90 ||
          b.tanks.some(o=>o.alive && o!==t && Math.abs(o.x-moveTo)<36)) moveTo = null;
    }
  }
  return { target, itemIdx, moveTo, shot:null, stage:0, timer:0,
           fromAngle:t.angle, lastX:t.x, stuckT:0 };
}
function aiStep(b, dt) {
  const t = b.current;
  if (!t || !t.alive) { afterShot(b); return; }
  if (!b.aiPlan) {
    b.aiPlan = aiPlanTurn(b,t);
    if (!b.aiPlan) { afterShot(b); return; }
    if (b.aiPlan.itemIdx >= 0) {
      const idx = b.aiPlan.itemIdx; b.aiPlan.itemIdx = -1;
      const itemId = t.items[idx];
      if (t.usedItem) { b.aiPlan.itemIdx = -1; }
      else if (!useItem(b,t,idx)) { b.aiPlan.itemIdx = -1; }
      else {
      if (b.current !== t || b.phase !== "aiThink") return;
      // 傳送彈：瞄準脫困點（遠離目標的地表），不是敵人臉上
      if (itemId === 29) {
        b.aiPlan.teleportAim = true;
      }
      if ([2,6,7,30,31,33,34].includes(itemId)) b.aiPlan.selfAim = true;
      }
    }
  }
  const plan = b.aiPlan;
  plan.timer += dt;
  if (plan.stage === 0) {
    if (plan.moveTo != null && Math.abs(t.x-plan.moveTo) > 3 && t.moveLeft > 0 && plan.timer < t.def.move*3*((effectActive(t,"moveUp")||t.effects.moveUp>0)?2:1)) {
      const dir = Math.sign(plan.moveTo - t.x);
      moveTank(b,t,dir,dt);
      if (Math.abs(t.x - plan.lastX) < 0.01) plan.stuckT += dt; else plan.stuckT = 0;
      plan.lastX = t.x;
      centerCamOn(b,t);
      if (plan.stuckT < 18) return;
    }
    plan.stage = 1; plan.timer = 0;
    if (!plan.target.alive) {
      const foes = enemiesOf(b,t);
      if (!foes.length) { afterShot(b); return; }
      plan.target = foes[0];
    }
    t.facing = plan.target.x >= t.x ? 1 : -1;
    if (plan.selfAim) {
      const selfT = { x:t.x, y:t.y, hp:t.hp };
      plan.shot = aiChooseShot(b,t,selfT);
      plan.fireFacing = t.facing;
    } else if (plan.teleportAim) {
      const escape = { x: clamp(t.x + (t.x<plan.target.x?-1:1)*320, 40, b.worldW-40),
                       y: t.y, hp: 9999 };
      t.facing = escape.x >= t.x ? 1 : -1;
      plan.shot = aiChooseShot(b,t,escape);
      t.facing = plan.target.x >= t.x ? 1 : -1;
      // 傳送方向以 escape 為準，發射前再翻回
      plan.fireFacing = escape.x >= t.x ? 1 : -1;
    } else {
      plan.shot = aiChooseShot(b,t,plan.target);
      plan.fireFacing = t.facing;
    }
    plan.fromAngle = t.angle;
    return;
  }
  if (plan.stage === 1) {
    const k = clamp(plan.timer/27, 0, 1); // v9 調角等待減半
    t.angle = plan.fromAngle + (plan.shot.angle-plan.fromAngle)*k;
    t.facing = plan.fireFacing;
    if (k >= 1) { plan.stage = 2; plan.timer = 0; }
    return;
  }
  if (plan.stage === 2) {
    b.charge = { power: plan.shot.power * clamp(plan.timer/27,0,1), ai:true }; // v9 蓄力等待縮短
    if (plan.timer >= 27) {
      if (!plan.teleportAim && plan.target && !plan.target.alive) {
        const foes = enemiesOf(b,t);
        b.charge = null; b.aiPlan = null;
        if (!foes.length) { afterShot(b); return; }
        return; // 下一幀重新規劃目標
      }
      const shot = plan.shot;
      t.facing = plan.fireFacing;
      t.angle = shot.angle;
      if (t.autoDouble && t.autoDouble.pending)
        t.autoDouble = { angle: shot.angle, power: shot.power, facing: t.facing, weapon: t.weapon };
      b.charge = null; b.aiPlan = null;
      fire(b,t,shot.angle,shot.power);
    }
  }
}
let lastUnmoveSfx = 0, lastMoveSfx = 0;
function moveTank(b, t, dir, dt) {
  // VA 0x40953e：轉向先耗 tick；acc+=(75-slope)*2；x+=acc/100；slope>=70 不可走
  if (effectActive(t,"moveLock") || t.moveLeft <= 0 || !t.alive || t.falling) return false;
  if (t.turnWait > 0) { t.turnWait--; return false; }
  if (t.facing !== dir) {
    t.facing = dir; t.moveAcc = 0; t.turnWait = 2;
    return false;
  }
  const slope = slopeFor(b,t,dir);
  t.slope = slope;
  const blocked = () => {
    const now = performance.now();
    if (t.isPlayer && now - lastUnmoveSfx > 700) {
      lastUnmoveSfx = now; sfx(`Unmove${t.id}.wav`, 0.35);
    }
    return false;
  };
  if (slope >= 70) return blocked();
  const consume = Math.min(1/3, t.moveLeft);
  t.moveAcc += (75 - slope) * 2 * consume;
  const dx = Math.trunc(t.moveAcc / 100);
  if (dx === 0) {
    t.moveLeft -= consume; t.moveTicks += consume;
    return true;
  }
  const nx = clamp(t.x + dir*dx, 16, b.worldW-16);
  if (nx === t.x) { t.moveAcc = 0; return blocked(); }
  const gy = groundY(b, nx, t.y - 30);
  if (gy == null) {
    t.x = nx; t.falling = true; t.vy = 0;
    t.moveAcc %= 100; t.moveLeft -= consume; t.moveTicks += consume;
    t.movedPx += dx;
    return true;
  }
  if (gy < t.y - 26) { t.moveAcc = 0; return blocked(); }
  t.moveAcc %= 100;
  t.moveLeft -= consume; t.moveTicks += consume; t.movedPx += dx;
  t.x = nx;
  if (gy > t.y + 15) { t.falling = true; t.vy = 0; }
  else { t.y = gy; t.falling = false; }
  { const now = performance.now();
    if (now - (t._moveSfxAt || 0) > 700) { t._moveSfxAt = now; sfx(`Move${t.id}.wav`, 0.22); } }
  return true;
}

// ---------------- 戰鬥 HUD / 觸控 ----------------
// HUD 座標證據見 research/decompile_v4_ui.md §8（VA 0x4177c0）。
let hudEls = {};
function uiBattle() {
  const setWeapon = w => {
    const b = S.battle;
    if (b && b.current && b.current.isPlayer && b.phase === "aim") {
      b.current.weapon = w; sfx("select2.wav", 0.4); refreshWeaponBtns();
    }
  };
  hitBtn("hW1", 2, 456, 24, 23, "武器1（F3）", () => setWeapon(1),
         { cls: "cellhit" });
  hitBtn("hW2", 121, 456, 24, 23, "武器2（F4）", () => setWeapon(2),
         { cls: "cellhit" });
  for (let i = 0; i < 4; i++)
    hitBtn("hItem" + i, 176 + 28 * i, 392, i === 3 ? 21 : 24, 22, `道具格 ${i + 1}`,
      () => { const b = S.battle;
              if (b && b.current && useItem(b, b.current, i)) {
                refreshHudItems(); refreshWeaponBtns(); } },
      { cls: "cellhit" });
  // VA 0x429c3d：id5 喇叭=F7 全體聊天、id6 對講=F8 隊伍聊天（非音效/音樂）
  bmpBtn("hSound", 455, 397, "play", 15, "全體聊天（F7）", () => {
    S.chatMode = 0; toast("全體聊天模式（F7）", 1400); refreshWeaponBtns();
  });
  bmpBtn("hMusic", 503, 397, "play", 11, "隊伍聊天（F8）",
    () => { S.chatMode = 1; toast("隊伍聊天模式（F8）", 1400);
            refreshWeaponBtns(); });
  bmpBtn("hSkip", 564, 396, "play", 55, "跳過回合（F5）", () => {
    const b = S.battle;
    if (b && b.current && b.current.isPlayer && b.phase === "aim") {
      b.current.fired = false; b.charge = null;
      toast("跳過本回合"); afterShot(b);
    }
  });
  bmpBtn("hQuit", 598, 461, "play", 3, "EXIT 離開戰鬥", () =>
    confirmOverlay("確定離開戰鬥？本局不結算。", "離開戰鬥", () => quitBattle()));
  // v19 豎版戰鬥完整面板：武器/道具/跳過/聊天/離開（適配）
  {
    const wrap = el(`<div id="mobileRoom"></div>`);
    const mk = (label, fn, cls) => {
      const b = document.createElement("button");
      b.textContent = label; if (cls) b.className = cls;
      b.onclick = () => { sfx("select.wav", 0.3); fn(); b.blur(); }; return b;
    };
    const title = document.createElement("div");
    title.className = "mr-title"; title.id = "mrBattleInfo";
    title.textContent = "戰鬥操作";
    wrap.appendChild(title);
    const row = (...bs) => {
      const d = document.createElement("div"); d.className = "mr-ctrl";
      bs.forEach(b => d.appendChild(b)); wrap.appendChild(d);
    };
    row(mk("武器1", () => setWeapon(1)), mk("武器2", () => setWeapon(2)),
        mk("跳過回合", () => {
          const b = S.battle;
          if (b && b.current && b.current.isPlayer && b.phase === "aim") {
            b.current.fired = false; b.charge = null;
            toast("跳過本回合"); afterShot(b);
          }
        }));
    const items = document.createElement("div"); items.className = "mr-ctrl";
    for (let i = 0; i < 4; i++) {
      const idx = i;
      const me0 = S.battle && S.battle.tanks.find(t => t.isPlayer);
      const id = S.itemsOn && me0 ? me0.items[idx] : null;
      items.appendChild(mk(id != null ? ITEM_DEFS[id].name : `道具${idx + 1} 空`, () => {
        const b = S.battle;
        if (b && b.current && b.current.isPlayer && b.phase === "aim" &&
            useItem(b, b.current, idx)) {
          refreshHudItems(); refreshWeaponBtns(); setScreen("battle");
        }
      }));
    }
    wrap.appendChild(items);
    row(mk("離開戰鬥", () => confirmOverlay("確定離開戰鬥？本局不結算。", "離開戰鬥",
          () => quitBattle())));
    // 移動/角度/發射整合進面板（按住有效）
    const ctrl = document.createElement("div"); ctrl.className = "mr-ctrl";
    const hold = (label, k) => {
      const b = document.createElement("button"); b.textContent = label;
      const on = e => { e.preventDefault(); S.keys[k] = true; };
      const off = e => { e.preventDefault(); S.keys[k] = false; };
      b.addEventListener("pointerdown", on);
      b.addEventListener("pointerup", off);
      b.addEventListener("pointercancel", off);
      b.addEventListener("pointerleave", off);
      b.addEventListener("contextmenu", e => e.preventDefault());
      return b;
    };
    const ang = document.createElement("div");
    ang.style.display = "flex"; ang.style.flexDirection = "column";
    ang.style.gap = "6px"; ang.style.flex = "1";
    ang.appendChild(hold("角＋", "up")); ang.appendChild(hold("角－", "down"));
    const fire = document.createElement("button");
    fire.textContent = "發射"; fire.className = "mr-start";
    fire.addEventListener("pointerdown", e => { e.preventDefault(); startCharge("touch"); });
    const fireUp = e => { e.preventDefault(); releaseCharge("touch"); };
    fire.addEventListener("pointerup", fireUp);
    fire.addEventListener("pointercancel", fireUp);
    fire.addEventListener("pointerleave", e => {
      if (S.battle && S.battle.charge && S.battle.charge.source === "touch") fireUp(e);
    });
    fire.addEventListener("contextmenu", e => e.preventDefault());
    ctrl.appendChild(hold("←", "left")); ctrl.appendChild(hold("→", "right"));
    ctrl.appendChild(ang); ctrl.appendChild(fire);
    wrap.appendChild(ctrl);
    ui.appendChild(wrap);
  }
  // 觸控控制（適配，原版無）：方形半透明，只在粗指標裝置顯示（CSS）
  const p = el(`<div style="position:absolute;inset:0;pointer-events:none">
    <div class="touch" id="touchLeft">
      <button data-k="left" aria-label="向左移動">←</button>
      <button data-k="right" aria-label="向右移動">→</button>
    </div>
    <div class="touch" id="touchRight">
      <button data-k="up" aria-label="角度增加">角＋</button>
      <button data-k="down" aria-label="角度減少">角－</button>
    </div>
    <div class="touch" id="touchFire">
      <button id="tFire" aria-label="按住蓄力，放開發射">發射</button>
    </div>
  </div>`);
  ui.appendChild(p);
  hudEls = {};
  p.querySelectorAll("button").forEach(btn =>
    btn.addEventListener("pointerdown", () => btn.blur()));
  p.querySelectorAll(".touch button[data-k]").forEach(btn => {
    const k = btn.dataset.k;
    const on = e => { e.preventDefault(); S.keys[k] = true; btn.classList.add("pressed"); };
    const off = e => { e.preventDefault(); S.keys[k] = false; btn.classList.remove("pressed"); };
    btn.addEventListener("pointerdown", on);
    btn.addEventListener("pointerup", off);
    btn.addEventListener("pointercancel", off);
    btn.addEventListener("pointerleave", off);
    btn.addEventListener("contextmenu", e => e.preventDefault());
  });
  const tf = p.querySelector("#tFire");
  tf.addEventListener("pointerdown", e => {
    e.preventDefault(); tf.classList.add("pressed"); startCharge("touch");
  });
  const fireUp = e => {
    e.preventDefault(); tf.classList.remove("pressed"); releaseCharge("touch");
  };
  tf.addEventListener("pointerup", fireUp);
  // v9: 手指滑出/系統取消視同放開，立即以目前力度發射，不吞蓄力
  tf.addEventListener("pointercancel", fireUp);
  tf.addEventListener("pointerleave", e => {
    if (S.battle && S.battle.charge && S.battle.charge.source === "touch")
      fireUp(e);
  });
  tf.addEventListener("contextmenu", e => e.preventDefault());
  refreshHudItems(); refreshWeaponBtns();
}
function hudBtn(id) { return UI_BTNS.find(b => b.id === id); }
function refreshWeaponBtns() {
  const b = S.battle;
  const w1 = hudBtn("hW1"), w2 = hudBtn("hW2");
  if (!w1 || !w2) return;
  const cur = b && b.current;
  const mine = cur && cur.isPlayer && b.phase === "aim";
  const w = cur ? cur.weapon : 1;
  w1.selected = w === 1; w2.selected = w === 2;
  w1.disabled = !mine; w2.disabled = !mine;
  w1.el.disabled = !mine; w2.el.disabled = !mine;
  w1.el.setAttribute("aria-pressed", w === 1);
  w2.el.setAttribute("aria-pressed", w === 2);
  const skip = hudBtn("hSkip");
  if (skip) { skip.disabled = !mine; skip.el.disabled = !mine; }
  const info = document.getElementById("mrBattleInfo");
  if (info && cur) info.textContent =
    `回合 ${b.turn}｜${cur.name} HP ${Math.ceil(cur.hp)}｜武器${w}｜風力 ${b.wind}`;
}
function refreshHudItems() {
  const b = S.battle;
  if (!b) return;
  const me = b.tanks.find(t => t.isPlayer);
  const cur = b.current;
  const canUse = cur && cur.isPlayer && b.phase === "aim" && !cur.usedItem;
  for (let i = 0; i < 4; i++) {
    const btn = hudBtn("hItem" + i);
    if (!btn) continue;
    const id = me && S.itemsOn ? me.items[i] : null;
    btn.disabled = id == null || !canUse;
    btn.el.disabled = btn.disabled;
    btn.el.setAttribute("aria-label", id == null
      ? `道具格 ${i + 1} 空`
      : `道具格 ${i + 1} ${ITEM_DEFS[id].name}，${ITEM_DEFS[id].desc}`);
    btn.el.title = id == null ? "" : ITEM_DEFS[id].desc;
  }
}
function drawHud(b) {
  const cur = b.current;
  const me = b.tanks.find(t => t.isPlayer);
  // 聊天式資訊列（原版位置 x20,y10 步進16；內容單機適配）+ 地圖名右上
  const phaseText = b.phase === "aim" ? "你的回合" :
    b.phase === "aiThink" ? `${cur ? cur.name : ""} 思考中` :
    b.phase === "flying" ? "砲彈飛行中" :
    b.phase === "autoFire" ? "雙發彈" : b.phase;
  let line1 = `回合 ${b.turn} ${phaseText} 風力 ${b.wind > 0 ? "→" : b.wind < 0 ? "←" : "・"}${Math.abs(b.wind)}`;
  if (b.snowRounds > 0) line1 += ` 降雪(${b.snowRounds})`;
  if (b.fogRounds > 0) line1 += ` 濃霧(${b.fogRounds})`;
  // v7: 左上資訊瘦身為聊天式兩列小字（原版位置 x20,y10 步進16）
  txt(line1, 20, 10, { size: 12 });
  if (cur)
    txt(`${cur.name} HP ${Math.ceil(cur.hp)} 角度 ${Math.round(cur.angle)}°`,
        20, 26, { size: 12, color: "#00ff00" });
  if (me && effectActive(me, "eavesdrop")) {
    const foes = b.tanks.filter(t => !t.isPlayer && t.alive);
    if (foes.length) txt(clipText("竊聽：" + foes.map(f =>
      `${f.name}武${f.weapon}[${f.items.map(i=>ITEM_DEFS[i].name).join(",")}]`).join(" "), 600, 12),
                 20, 42, { size: 12, color: "#9fe8ff" });
  }
  txt(stageName(b.stageIdx), 635, 10, { size: 12, align: "right" });
  // HUD 底圖 play!! f0（alpha 上緣圓盤凸入戰場）
  drawFrameRaw("play", 0, 0, 377);
  if (!cur) { drawButtons(); return; }
  // 三條 Energy/Power/Move（x226 寬320，實心色）
  if (b.hudHp == null || b.hudHpTank !== cur) {
    b.hudHp = cur.hp; b.hudHpTank = cur;
  }
  b.hudHp += (cur.hp - b.hudHp) / 8;
  if (Math.abs(cur.hp - b.hudHp) < 0.5) b.hudHp = cur.hp;
  const bar = (y, h, frac, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(226, y, 320 * clamp(frac, 0, 1), h);
  };
  bar(421, 13, b.hudHp / cur.maxHp,
      cur.hp < lowHpThreshold(cur) ? "rgb(251,155,131)" : "rgb(71,127,51)");
  bar(439, 13, b.charge ? b.charge.power / cur.def.max_power : 0,
      "rgb(187,23,7)");
  const moveTotal = cur.def.move *
    ((cur.active && cur.active.moveUp) || cur.effects.moveUp > 0 ? 2 : 1);
  bar(458, 12, cur.moveLeft / moveTotal, "rgb(143,115,63)");
  // v6: 重畫標籤牌/槽分隔線，Energy 綠字與綠條不再視覺相連
  ctx.fillStyle = "#000000";
  ctx.fillRect(224, 420, 2, 15); ctx.fillRect(224, 438, 2, 16);
  ctx.fillRect(224, 457, 2, 15);
  // VA 0x4182df：目標力度標記常駐 (markerX,436)；上次力度標記 y455
  drawFrame("play", 37, b.powerMarkerX ?? 226, 436);
  if (b.lastPowerMarkerX != null)
    drawFrame("play", 38, b.lastPowerMarkerX, 455);
  if (b.charge) {
    const mx = 226 + 320 * clamp(b.charge.power / cur.def.max_power, 0, 1);
    drawFrame("play", 37, mx, 436);
    if (!b.charge.ai) // v6: 移入 Power 槽列 y440，且不洩漏 AI 力度
      txt(`力度 ${Math.round(b.charge.power)}`, 386, 440,
          { size: 12, bold: true, align: "center" });
  }
  // 角度儀
  const cx = 74, cy = 427, facing = cur.facing;
  const needle = (deg, r0, r1, color, width) => {
    const a = deg * Math.PI / 180;
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * facing * r0, cy - Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * facing * r1, cy - Math.sin(a) * r1);
    ctx.stroke();
  };
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(27, cy); ctx.lineTo(122, cy); ctx.stroke();
  needle(cur.def.angle_min, 0, 40, "#8a94b8", 1);
  needle(cur.def.angle_max, 0, 40, "#8a94b8", 1);
  const slope = slopeFor(b, cur);
  needle(slope, -43, 43, "#58c8d8", 1);
  needle(effectiveAngle(b, cur), 20, 48, "#ff3030", 2);
  drawFrame("play", 54, cx, cy);
  drawDigits("play", 39, Math.round(cur.angle), 80, 443, 7, 3);
  // VA 0x417d1c：左欄 %3d 朝向調整後坡度，負號 5px 線色索引0x31
  const slopeR = Math.round(slope);
  drawDigits("play", 39, Math.abs(slopeR), 57, 443, 7, 2);
  if (slopeR < 0) {
    ctx.strokeStyle = "#abcdeb"; ctx.lineWidth = 1;
    const signX = slopeR <= -10 ? 50 : 57; // v6 %3d 符號位
    ctx.beginPath(); ctx.moveTo(signX, 448); ctx.lineTo(signX + 5, 448); ctx.stroke();
  }
  // 風力條（綠條內，中心 x74，長=|wind|）
  ctx.fillStyle = b.wind >= 0 ? "#58d158" : "#ffd75a";
  const wl = Math.abs(b.wind);
  if (wl > 0) ctx.fillRect(b.wind > 0 ? 75 : 74 - wl, 469, wl, 8);
  ctx.fillStyle = "#c03028"; ctx.fillRect(74, 469, 1, 8); // 中心分隔線
  // 武器圖示鈕（f73-150）
  const wbase = 73 + 6 * (cur.id - 1);
  drawFrameRaw("play", wbase + (cur.weapon === 1 ? 1 : 0), 2, 456);
  drawFrameRaw("play", wbase + 3 + (cur.weapon === 2 ? 1 : 0), 121, 456);
  // 道具格
  if (me && S.itemsOn) {
    for (let i = 0; i < 4; i++) {
      const id = me.items[i];
      if (id != null) { // v6 第4格內框至 x280，圖示裁切不壓 DELAY 框
        if (i === 3) {
          ctx.save(); ctx.beginPath(); ctx.rect(260, 392, 21, 22); ctx.clip();
          drawFrameRaw("playitem", id, 258, 391); ctx.restore();
        } else drawFrameRaw("playitem", id, 175 + 28 * i, 391);
      }
      const btn = hudBtn("hItem" + i);
      if (btn && hoverBtn === btn && id != null)
        drawFrameRaw("playitem", 36, 175 + 28 * i, 391);
    }
  }
  // DELAY / 倒數
  drawDigits("play", 63, Math.min(99999, Math.round(cur.delayAcc)), 389, 407, 10, 5);
  const remainSec = Math.max(0, Math.ceil((TURN_LIMIT - (cur.turnTime || 0)) / 60));
  if (cur.isPlayer && (b.phase === "aim"))
    drawDigits("play", 27, remainSec, 582, 434, 28, 2);
  const snd = hudBtn("hSound"), mus = hudBtn("hMusic");
  if (snd) snd.selected = S.chatMode === 0;
  if (mus) mus.selected = S.chatMode === 1;
  drawButtons();
}

function startCharge(source) {
  const b = S.battle;
  if (!b || S.paused || b.phase !== "aim" || !b.current.isPlayer) return;
  if (b.charge) return;
  const t = b.current;
  // 能源破壞：由 max_power/2 開始，仍可蓄滿（VA 0x409b7e）
  b.charge = { power: effectActive(t,"powerHalf") ?
    Math.floor(t.def.max_power/2) : 1, source }; // v9 起始力度1，短按即發
}
function cancelCharge(source) {
  const b = S.battle;
  if (b && b.charge && b.charge.source === source) b.charge = null;
}
function releaseCharge(source) {
  const b = S.battle;
  if (!b || !b.charge || b.charge.source !== source) return;
  const power = b.charge.power;
  b.charge = null;
  if (S.paused || b.phase !== "aim" || !b.current.isPlayer || !b.current.alive) return;
  const t = b.current;
  const finalPower = clamp(Math.floor(power), 1, t.def.max_power);
  if (t.autoDouble && t.autoDouble.pending)
    t.autoDouble = { angle:t.angle, power:finalPower, facing:t.facing, weapon:t.weapon };
  fire(b, t, t.angle, finalPower);
  refreshHudItems(); refreshWeaponBtns();
}

// ---------------- 輸入 ----------------

// ---------------- 輸入 ----------------
function clearKeysAndCharge() {
  S.keys = {};
  if (S.battle && S.battle.charge && !S.battle.charge.ai) S.battle.charge = null;
  document.querySelectorAll(".touch button.pressed")
    .forEach(b => b.classList.remove("pressed"));
}
function macroText(n) { return (S.macros[n - 1] || "").trim(); }
window.addEventListener("keydown", e => {
  const tag = (e.target && e.target.tagName) || "";
  const inField = tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
  if (/^F([1-9]|1[0-2])$/.test(e.key) && !e.ctrlKey) e.preventDefault();
  if (S.screen === "logo") {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (["Tab","Shift","Control","Alt","Meta","CapsLock"].includes(e.key)) return;
    if (/^F([1-9]|1[0-2])$/.test(e.key)) return;
    ensureAudio(); logoAdvance(); return;
  }
  if (e.key === "Escape") {
    if (e.repeat) return;
    if (S.overlay) { closeOverlay(); return; }
    if (S.screen === "battle") { showPauseOverlay(); return; }
    if (S.screen === "shop") { setScreen(S.shopFrom || "lobby"); return; }
    if (S.screen === "help") { setScreen(S.helpFrom || "login"); return; }
    if (S.screen === "wait") { setScreen("lobby"); return; }
    if (S.screen === "chat") { setScreen("wait"); return; }
    if (S.screen === "option") { setScreen("lobby"); return; }
    if (S.screen === "lobby") { setScreen("login"); return; }
    if (S.screen === "result") { setScreen("chat"); return; }
    return;
  }
  if (inField) return;
  if (S.paused) return;
  // 原版 Ctrl+M / Ctrl+C；plain M/C 為明標適配保留鍵
  if (((e.ctrlKey && !e.altKey && !e.metaKey && (e.key === "m" || e.key === "M"))) ||
      (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "m" || e.key === "M"))) {
    e.preventDefault(); toggleMusic(); return;
  }
  if (S.screen !== "battle") return;
  const b = S.battle;
  if (!b) return;
  if (e.ctrlKey && /^F[1-8]$/.test(e.key)) {
    e.preventDefault();
    const n = +e.key.slice(1);
    if (e.shiftKey) {
      const old = macroText(n);
      const text = window.prompt(`編輯巨集 ${n}（最多60字）`, old);
      if (text != null) {
        S.macros[n-1] = text.slice(0,60); persist();
        toast(`巨集 ${n} 已儲存`);
      }
    } else {
      const now = performance.now();
      if (now - S.macroAt < 2000) { toast("巨集冷卻中", 900); return; }
      const text = macroText(n);
      if (!text) { toast(`巨集 ${n} 未設定（Shift+Ctrl+F${n} 編輯）`, 1800); return; }
      S.macroAt = now;
      toast(`${S.chatMode ? "[隊伍]" : "[全體]"}[${S.playerName}] ${text}`, 2600);
    }
    return;
  }
  const map = { ArrowLeft:"left", ArrowRight:"right", ArrowUp:"up", ArrowDown:"down",
                a:"left", d:"right", w:"up", s:"down",
                A:"left", D:"right", W:"up", S:"down" };
  const codeMap = { Numpad4:"left", Numpad6:"right", Numpad8:"up", Numpad2:"down" };
  const dirKey = map[e.key] || codeMap[e.code];
  if (dirKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
    S.keys[dirKey] = true; S._lastDir = dirKey; e.preventDefault();
  }
  if (e.key === "Enter" && document.activeElement &&
      document.activeElement.tagName === "BUTTON") {
    e.preventDefault(); document.activeElement.blur(); return;
  }
  if (e.key === " " && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault();
    if (document.activeElement && document.activeElement.tagName === "BUTTON")
      document.activeElement.blur();
    if (!e.repeat) startCharge("key");
  }
  if (b.current && b.current.isPlayer && b.phase === "aim") {
    if (e.key === "F3" || (e.key === "1" && !e.ctrlKey && !e.altKey && !e.metaKey)) {
      e.preventDefault(); b.current.weapon = 1; sfx("select2.wav",0.4); refreshWeaponBtns();
    } else if (e.key === "F4" || (e.key === "2" && !e.ctrlKey && !e.altKey && !e.metaKey)) {
      e.preventDefault(); b.current.weapon = 2; sfx("select2.wav",0.4); refreshWeaponBtns();
    } else if (e.key === "F5") {
      e.preventDefault();
      b.current.fired = false; b.charge = null;
      toast("跳過本回合"); afterShot(b);
    }
  }
  if (e.key === "F7" || e.key === "F8") {
    // VA 0x429c3d 跳表 id5/id6 → [state+0x119c] 聊天模式
    e.preventDefault();
    S.chatMode = e.key === "F8" ? 1 : 0;
    toast(S.chatMode ? "隊伍聊天模式（F8）" : "全體聊天模式（F7）", 1400);
    refreshWeaponBtns();
  }
  if (["F9","F10","F11","F12"].includes(e.key)) {
    e.preventDefault();
    const idx = +e.key.slice(1) - 9;
    if (b.current && b.current.isPlayer && b.phase === "aim" &&
        useItem(b, b.current, idx)) { refreshHudItems(); refreshWeaponBtns(); }
  }
  if ((e.key === "c" || e.key === "C") && b.current && !e.altKey && !e.metaKey) {
    if (e.ctrlKey) e.preventDefault();
    centerCamOn(b, b.current);
  }
});
window.addEventListener("keyup", e => {
  const map = { ArrowLeft:"left", ArrowRight:"right", ArrowUp:"up", ArrowDown:"down",
                a:"left", d:"right", w:"up", s:"down",
                A:"left", D:"right", W:"up", S:"down" };
  const codeMap = { Numpad4:"left", Numpad6:"right", Numpad8:"up", Numpad2:"down" };
  const dirKey = map[e.key] || codeMap[e.code];
  if (dirKey) S.keys[dirKey] = false;
  if (e.key === " ") releaseCharge("key");
});
window.addEventListener("blur", clearKeysAndCharge);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearKeysAndCharge();
    if (musicAudio) musicAudio.pause();
    if (audioCtx && audioCtx.state === "running") audioCtx.suspend().catch(()=>{});
  } else if (S.musicOn) {
    if (musicAudio) { const p = musicAudio.play(); if (p && p.catch) p.catch(()=>{}); }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(()=>{});
  }
});
let mouseX = -999, mouseY = -999, mouseSeenAt = 0;
let dragCam = null;
cv.addEventListener("contextmenu", e => e.preventDefault());
cv.addEventListener("pointermove", e => {
  const r = cv.getBoundingClientRect();
  mouseX = (e.clientX - r.left) / r.width * W;
  mouseY = (e.clientY - r.top) / r.height * H;
  mouseSeenAt = performance.now();
  S.mousePos = { x: mouseX, y: mouseY, active: true,
                 touch: e.pointerType === "touch" };
  if (dragCam && e.pointerId === dragCam.id && S.battle && S.screen === "battle") {
    const dx = e.clientX - dragCam.x, dy = e.clientY - dragCam.y;
    if (Math.hypot(dx, dy) > 10) dragCam.active = true;
    if (dragCam.active) {
      const b = S.battle;
      b.camX = clamp(dragCam.camX - dx / r.width * W, 0, Math.max(0, b.worldW - W));
      b.camY = clamp(dragCam.camY - dy / r.height * H, 0, Math.max(0, b.worldH - VIEW_H));
      b.camTargetX = b.camX; b.camTargetY = b.camY;
    }
  }
});
ui.addEventListener("pointermove", e => {
  const r = cv.getBoundingClientRect();
  S.mousePos = { x: (e.clientX - r.left) / r.width * W,
                 y: (e.clientY - r.top) / r.height * H,
                 active: true, touch: e.pointerType === "touch" };
});
document.getElementById("stage").addEventListener("pointerleave",
  () => { S.mousePos.active = false; });
cv.addEventListener("pointerdown", e => {
  ensureAudio();
  if (S.screen === "logo") { logoAdvance(); return; }
  if (S.screen !== "battle" || S.paused || e.button !== 0) return;
  if (dragCam) return;
  const r0 = cv.getBoundingClientRect();
  const px = (e.clientX - r0.left) / r0.width * W;
  const py = (e.clientY - r0.top) / r0.height * H;
  if (px >= 227 && px <= 545 && py >= 438 && py <= 453) {
    S.battle.powerMarkerX = px; // 原版點擊 Power 條只設力度標記，不蓄力
    return;
  }
  dragCam = { id:e.pointerId, x:e.clientX, y:e.clientY,
              camX:S.battle.camX, camY:S.battle.camY, active:false,
              touch: e.pointerType === "touch" };
  if (!dragCam.touch) startCharge("mouse"); // 觸控點戰場只拖鏡頭（有發射鈕）
});
window.addEventListener("pointerup", e => {
  pressBtn = null;
  if (e.pointerType === "touch") hoverBtn = null;
  if (!dragCam || e.pointerId !== dragCam.id) return;
  const r1 = cv.getBoundingClientRect();
  const outside = e.clientX < r1.left || e.clientX > r1.right ||
                  e.clientY < r1.top || e.clientY > r1.bottom;
  if (dragCam.touch) { /* 觸控不蓄力 */ }
  else if (dragCam.active || outside) cancelCharge("mouse");
  else releaseCharge("mouse");
  dragCam = null;
});
window.addEventListener("pointercancel", e => {
  pressBtn = null; hoverBtn = null;
  if (!dragCam || e.pointerId !== dragCam.id) return;
  if (dragCam.active) cancelCharge("mouse"); else releaseCharge("mouse");
  dragCam = null;
});

// ---------------- 更新（固定時間步進） ----------------
function updateBattle(b, dt) {
  b.time += dt;
  b.phaseT += dt;
  const cur = b.current;
  if (cur && cur.alive && (b.phase === "aim" || b.phase === "aiThink"))
    cur.turnTime += dt;
  if (b.ended) {
    b.explosions = b.explosions.filter(e => ++e.t < e.max);
    b.texts = b.texts.filter(t => ++t.t < 95);
    return;
  }
  updateObjects(b, dt);
  // 地圖動畫 VA 0x401c50：閒置時每 tick 1/40 啟動，播放20 tick
  if (b.time % 3 < dt) {
    const a = b.animState;
    if (!a.active) {
      if (b.stage.anim.length && Math.random() < 1/40) {
        a.active = true; a.timer = 0; a.frame = 0;
      }
    } else {
      a.timer++;
      a.frame = Math.min(b.stage.anim.length-1, Math.floor(a.timer/2));
      if (a.timer >= 20) a.active = false;
    }
  }
  let anyFalling = false;
  for (const t of b.tanks) {
    if (!t.alive) continue;
    if (t.falling || Math.abs(t.vx) > 0.05) {
      anyFalling = true;
      const prevY = t.y;
      t.vy += 1/9; t.y += t.vy; t.x += t.vx; t.vx *= 0.86;
      t.x = clamp(t.x, 8, b.worldW-8);
      const gy = groundY(b, t.x, prevY - 6);
      if (gy != null && t.y >= gy) {
        t.y = gy; t.falling = false; t.vy = 0; // 原版無摔落傷害（VA 0x40ab90）
      }
      if (t.y > b.worldH + 40) {
        t.hp = 0; t.alive = false;
        toast(`${t.name} 掉出地圖！`, 2000);
        if (checkBattleEnd(b)) return;
      }
    }
  }
  if ((b.phase === "aim" || b.phase === "aiThink") && cur && !cur.alive) {
    afterShot(b); return;
  }
  if (b.phase === "aim" && cur && cur.isPlayer && cur.alive) {
    if (effectActive(cur,"vertigo") && !effectActive(cur,"angleLock")) {
      if (cur._vertBase == null) cur._vertBase = cur.angle;
      if (!S.keys.up && !S.keys.down)
        cur.angle = cur._vertBase + Math.sin(b.time*0.28) * 4;
      else cur._vertBase = cur.angle;
    } else cur._vertBase = null;
    const rev = effectActive(cur,"reverse") ? -1 : 1;
    // v39 手感適配：角度短按精準1°/tick，長按加速至2倍（原版1°/tick待證據上限）
    cur._angHold = (S.keys.up || S.keys.down) ? (cur._angHold || 0) + dt : 0;
    const angMul = cur._angHold > 18 ? Math.min(2, 1 + (cur._angHold - 18) / 30) : 1;
    const angleSpeed = effectActive(cur,"angleLock") ? 0 : (1/3) * angMul;
    if (S.keys.up) cur.angle += angleSpeed * rev;
    if (S.keys.down) cur.angle -= angleSpeed * rev;
    cur.angle = clamp(cur.angle, cur.def.angle_min, cur.def.angle_max);
    if (!b.charge) {
      if (S.keys.left && S.keys.right) {
        if (S._lastDir === "right") moveTank(b, cur, 1*rev, 1);
        else moveTank(b, cur, -1*rev, 1);
      } else if (S.keys.left) moveTank(b, cur, -1*rev, 1);
      else if (S.keys.right) moveTank(b, cur, 1*rev, 1);
      if (S.keys.left || S.keys.right) centerCamOn(b, cur);
    }
    if (b.charge && !b.charge.ai) {
      b.charge.power += 1/3;
      if (b.charge.power >= cur.def.max_power) {
        b.charge.power = cur.def.max_power;
        releaseCharge(b.charge.source); // 滿力自動發射 VA 0x409bd3
        return;
      }
    }
    const remain = TURN_LIMIT - cur.turnTime;
    if (remain <= 0) {
      toast("回合時間到，跳過本回合");
      sfx("Warring.wav", 0.6);
      cur.fired = false; b.charge = null;
      afterShot(b); return;
    }
    if (remain === 300) { sfx("Warring.wav", 0.5); toast("剩 5 秒！", 1500); }
    else if (remain < 300 && remain % 60 === 0) sfx("select2.wav", 0.18);
  }
  if (b.phase === "aiThink" && cur && !cur.isPlayer && cur.alive) {
    if (cur.turnTime > TURN_LIMIT) { cur.fired=false; afterShot(b); return; }
    aiStep(b, dt);
  }
  if (b.phase === "autoFire") {
    if (b.phaseT > 24) { // v9 雙發間隔 45->24 幀
      const s = b.autoShot; b.autoShot = null;
      if (s && s.t.alive && !checkBattleEnd(b)) {
        s.t.facing = s.facing; s.t.weapon = s.weapon;
        fire(b, s.t, s.angle, s.power);
      } else afterShot(b);
    }
  }
  if (b.phase === "flying") {
    b.projectiles = b.projectiles.filter(p => !stepProjectile(b, p));
    if (b.projectiles.length) {
      const p = b.projectiles[0];
      centerCamOn(b, p);
    } else if (!anyFalling && !b.satellites.length) {
      b.impactT += dt;
      if (b.impactT > 30) { afterShot(b); return; } // v9 落彈後等待 55->30 幀
    }
  }
  b.explosions = b.explosions.filter(e => ++e.t < e.max);
  b.texts = b.texts.filter(t => ++t.t < 95);
  // 原版邊緣捲動 VA 0x428398：x<10/>630、y<10/>470，目標±30
  if (b.phase === "aim" && cur && cur.isPlayer && !dragCam &&
      performance.now() - mouseSeenAt < 2500) {
    let tx = b.camTargetX + 320, ty = b.camTargetY + 240;
    if (mouseX < 10) tx -= 30;
    if (mouseX > 630) tx += 30;
    if (mouseY < 10) ty -= 30;
    if (mouseY > VIEW_H - 10 && mouseY < VIEW_H + 30) ty += 30;
    b.camTargetX = clamp(tx-320, 0, Math.max(0,b.worldW-W));
    b.camTargetY = clamp(ty-240, 0, Math.max(0,b.worldH-VIEW_H));
  }
  // 鏡頭每 tick 追趕差值 1/8（VA 0x401c50），60fps 每3 frame 一步
  // v39 手感適配：鏡頭逐幀指數趨近（原每3幀跳1/8頓挫），目標不變
  if (!dragCam || !dragCam.active) {
    b.camX += (b.camTargetX - b.camX) * 0.16;
    b.camY += (b.camTargetY - b.camY) * 0.16;
    if (Math.abs(b.camTargetX - b.camX) < 0.5) b.camX = b.camTargetX;
    if (Math.abs(b.camTargetY - b.camY) < 0.5) b.camY = b.camTargetY;
  }
  if (b._shake > 0) b._shake = Math.max(0, b._shake - dt * 0.7);
}
function logoAdvance() {
  if (S.logoStep < 2) { S.logoStep++; S.logoTimer = 0; }
  else { S.logoStep = 0; S.logoTimer = 0; setScreen("login"); }
}
function update(dt) {
  S.uiTick += dt;
  if (S.screen === "logo") {
    S.logoTimer += dt;
    if (S.logoTimer > (LOGO_DUR[S.logoStep] || 210)) logoAdvance();
    return;
  }
  if (S.screen === "battle" && S.battle && !S.paused) {
    const b = S.battle;
    b.acc = Math.min(4, (b.acc || 0) + dt);
    while (b.acc >= 1) { updateBattle(b, 1); b.acc -= 1; }
  }
}

// ---------------- 繪製 ----------------
function drawImageFit(img, x, y, w, h) {
  if (img && img.complete && img.naturalWidth) ctx.drawImage(img, x, y, w, h);
  else { ctx.fillStyle = "#101a38"; ctx.fillRect(x, y, w, h); }
}
const LOGO_DUR = [240, 210, 210]; // 淡入75+停留90/60/60+淡出75（tick*3）
function drawLogo() {
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  const key = ["screen_logo_ccr", "screen_logo_mars", "screen_logo2"][S.logoStep];
  const t = S.logoTimer, dur = LOGO_DUR[S.logoStep] || 210;
  const alpha = t < 75 ? t / 75 : t > dur - 75 ? Math.max(0, (dur - t) / 75) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  drawImageFit(IMG[key], 0, 0, W, H);
  ctx.restore();
}
function drawScreenBg(name) {
  ctx.fillStyle = "#0a1128"; ctx.fillRect(0, 0, W, H);
  const key = { login: "login", lobby: "lobby", wait: "wait", chat: "chat",
                shop: "shop", option: "option", help: "error",
                result: (S.battle && S.battle.winner === "player")
                  ? "result" : "result_lose" }[name];
  if (key) drawImageFit(IMG["screen_" + key], 0, 0, W, H);
}
function drawCursor() {
  const m = S.mousePos;
  if (!m || !m.active || m.touch) return;
  let frame = 10 + (Math.floor(S.uiTick / 6) % 4); // 掃帚動畫
  if (S.screen === "battle") {
    const dx = m.x < 10 ? -1 : m.x > 630 ? 1 : 0;
    const dy = m.y < 10 ? -1 : m.y > 470 ? 1 : 0;
    const map = { "1,0": 1, "1,-1": 2, "0,-1": 3, "-1,-1": 4,
                  "-1,0": 5, "-1,1": 6, "0,1": 7, "1,1": 8 };
    if (dx || dy) frame = map[dx + "," + dy];
  } else if (m.y >= 5 && m.y <= 61 && m.x >= 170 && m.x <= 636) {
    frame = 9; // 橫幅區手指
  }
  drawFrame("mouse", frame, m.x + 1, m.y + 1);
}

// v6.1 坦克姿勢選幀（使用者回報：移動時整圖不動、永遠傾斜）。
// 證據（原版素材像素量測，見更新紀錄_v6.1.md）：每台 char 幀 0-9
// 為坡度五段 x 左右鏡像（成對幀逐像素鏡像 diff=0，13 台皆然）：
// 偶數朝左、奇數朝右（v14 使用者回報方向反，幀圖目視查證：
// char05 幀4 砲口朝左、幀5 朝右，v6.1 奇偶判反）；0/1 陡下坡、2/3 緩下坡、4/5 平地、
// 6/7 緩上坡、8/9 陡上坡（以車頭方向計）。v6 永遠只畫幀0 再
// 水平翻轉，故平地也陡傾、移動不換幀。原版選幀門檻公式仍
// 待證據，門檻 ±10/±30 度為【適配】（姿勢目測傾角約 0/20/40
// 度取中點）；坡度本身用原版 slopeFor（VA 0x40a6d0，x±9 取樣）。
function tankPose(b, t) {
  const slope = slopeFor(b, t); // 朝向相對：正=上坡、負=下坡（度）
  // 【適配】平滑避免像素地形取樣使姿勢逐幀抖動換幀
  t._poseSlope = t._poseSlope == null ? slope
    : t._poseSlope + (slope - t._poseSlope) * 0.25;
  const s = t._poseSlope;
  const base = s < -30 ? 0 : s < -10 ? 2 : s <= 10 ? 4 : s <= 30 ? 6 : 8;
  return base + (t.facing === 1 ? 1 : 0); // v14 奇數朝右、偶數朝左
}
function drawTank(b, t) {
  // v30 移動平滑【適配】：邏輯座標整數步進（原版 tick），繪製座標
  // 指數趨近邏輯座標，消除一格一格跳的僵硬感；大位移（出生/傳送）直接吸附
  if (t._rx == null || Math.abs(t.x - t._rx) > 60 || Math.abs(t.y - t._ry) > 60) {
    t._rx = t.x; t._ry = t.y;
  } else {
    t._rx += (t.x - t._rx) * 0.52; // v39 跟手
    t._ry += (t.y - t._ry) * 0.38;
  }
  const shX = b._shake ? (Math.random() - 0.5) * b._shake : 0;
  const shY = b._shake ? (Math.random() - 0.5) * b._shake : 0;
  const x = t._rx - b.camX + shX, y = t._ry - b.camY + shY;
  if (x < -70 || x > W+70 || y < -90 || y > VIEW_H+70) return;
  const pose = tankPose(b, t);
  const img = IMG[`char${t.id}_${pose}`];
  const meta = D.sprite_meta[String(t.id)]?.poses?.[pose];
  const invisible = effectActive(t,"invisible") || t.effects.invisible > 0;
  ctx.save();
  if (invisible && !t.isPlayer) ctx.globalAlpha = 0.16;
  else if (invisible) ctx.globalAlpha = 0.55;
  if (img && img.complete && img.naturalWidth) {
    const sw = meta?.w || img.naturalWidth, sh = meta?.h || img.naturalHeight;
    const ox = meta?.ox ?? -sw/2, oy = meta?.oy ?? -sh;
    // v30 連續傾角【適配】：姿勢幀只有五段，殘餘坡度以小角度旋轉補間，
    // 上下坡不再突然換幀跳一截；移動中加履帶上下微震
    const nominal = [ -40, -20, 0, 20, 40 ][Math.floor(pose / 2)];
    const residual = clamp((t._poseSlope || 0) - nominal, -12, 12);
    const moving = Math.abs(t.x - t._rx) > 0.4;
    const bob = moving ? Math.sin(performance.now() / 45) * 0.8 : 0;
    ctx.translate(x, y + bob);
    ctx.rotate(-residual * t.facing * Math.PI / 180 * 0.6);
    ctx.drawImage(img, ox, oy, sw, sh);
  } else {
    ctx.fillStyle = t.isPlayer ? "#ffd75a" : "#ff7a5a";
    ctx.fillRect(x-20, y-20, 40, 20);
  }
  ctx.restore();
  // v7: 移除自繪砲管黑線，角度只看原版 HUD 角度儀/數字
  if (t.shieldTimer > 0) {
    ctx.strokeStyle = "rgba(120,220,255,.9)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y-20, 34, 0, Math.PI*2); ctx.stroke();
  }
  ctx.save();
  if (invisible && !t.isPlayer) ctx.globalAlpha = 0.16;
  // v6: 名牌/血條錨定 sprite 頂、原版色盤+點陣字、效果圖示移名牌右
  const spriteTop = y + (meta?.oy ?? -32); // 依當前姿勢幀頂
  const me = b.tanks.find(x => x.isPlayer);
  const ally = me && t.team === me.team;
  const label = `[${"ABCDEFGH"[t.team] || "?"}] ${t.name} ${t.def.name_zh}${ally && !t.isPlayer ? " 隊友" : ""}`;
  const tw = Math.max(52, textW(label, 12) + 10);
  // v26 適配：名牌/血條夾在畫面內，靠邊坦克不再被切掉隊伍字母
  const lx = clamp(x, tw / 2 + 2, W - tw / 2 - 2);
  const barY = Math.max(19, spriteTop - 10), labelY = barY - 17;
  ctx.fillStyle = "#2c445c"; ctx.fillRect(lx - tw / 2, labelY, tw, 16);
  ctx.strokeStyle = "#000000"; ctx.lineWidth = 1;
  ctx.strokeRect(lx - tw / 2 + 0.5, labelY + 0.5, tw - 1, 15);
  txt(label, lx, labelY + 2, { size: 12, align: "center",
      color: t.isPlayer ? "#ffe98a" : ally ? "#7dff8a" : "#ff8a7a" });
  const frac = clamp(t.hp / t.maxHp, 0, 1);
  ctx.fillStyle = "rgb(19,23,27)"; ctx.fillRect(lx - tw / 2, barY, tw, 6);
  ctx.fillStyle = frac <= 0.3 ? "rgb(251,155,131)" : "rgb(71,127,51)";
  ctx.fillRect(lx - tw / 2 + 1, barY + 1, (tw - 2) * frac, 4);
  ctx.strokeStyle = "#000000";
  ctx.strokeRect(lx - tw / 2 + 0.5, barY + 0.5, tw - 1, 5);
  // v7: 移除回合黃箭頭，當前坦克以名牌色區分（玩家黃字）
  const effIcons = [];
  if (t.shieldTimer > 0) effIcons.push("盾");
  if (t.poison) effIcons.push("毒");
  if (effectActive(t,"vertigo")) effIcons.push("暈");
  if (effectActive(t,"moveLock")) effIcons.push("固");
  if (effectActive(t,"angleLock")) effIcons.push("角");
  if (invisible) effIcons.push("隱");
  if (effectActive(t,"powerHalf")) effIcons.push("能");
  if (effectActive(t,"reverse")) effIcons.push("反");
  if (effectActive(t,"stupidity")) effIcons.push("傻");
  if (effectActive(t,"fog")) effIcons.push("霧");
  if (effectActive(t,"moveUp")) effIcons.push("移");
  if (effectActive(t,"eavesdrop")) effIcons.push("聽");
  if (effectActive(t,"defog")) effIcons.push("燈");
  if (t.pendingItemShot != null) effIcons.push("待");
  if (t.fireAttach) effIcons.push("火");
  if (t.poisonAttach) effIcons.push("毒雲");
  if (t.autoDouble) effIcons.push("雙");
  if (t.amplifiedNext) effIcons.push("增");
  if (effIcons.length) {
    const eff = effIcons.join("");
    const effW = textW(eff, 12);
    // 靠右緣時效果字改放名牌左側，不超出畫面
    const effX = lx + tw / 2 + 3 + effW <= W - 2
      ? lx + tw / 2 + 3 : lx - tw / 2 - 3 - effW;
    txt(eff, effX, labelY + 2, { size: 12, color: "#bcd0ff" });
  }
  ctx.restore();
}
function fogAlphaFor(b, t) {
  if (!t) return 0;
  if (effectActive(t,"defog")) return 0;
  let a = 0;
  if (b.fogRounds > 0) a = Math.max(a, 0.55);
  if (effectActive(t,"fog")) a = Math.max(a, 0.6);
  return a;
}
function drawBattle() {
  const b = S.battle;
  ctx.fillStyle = "#87b5e0"; ctx.fillRect(0,0,W,VIEW_H);
  if (!b) return;
  const st = b.stage;
  const bg = st.bg.img;
  if (bg && bg.complete && bg.naturalWidth) {
    // VA 0x4019e0：背景 -camX/2,-camY/2
    ctx.drawImage(bg, st.bg.ox - b.camX/2, st.bg.oy - b.camY/2);
  }
  if (b.animState.active && st.anim.length) {
    const l = st.anim[Math.min(b.animState.frame, st.anim.length-1)];
    if (l.img.complete && l.img.naturalWidth)
      ctx.drawImage(l.img, l.ox - b.camX / 2, l.oy - b.camY / 2); // v6 背景座標系
  }
  if (b.fgCanvas) ctx.drawImage(b.fgCanvas, st.fg.ox - b.camX, st.fg.oy - b.camY);
  if (b.indCanvas) ctx.drawImage(b.indCanvas, st.fg.ox - b.camX, st.fg.oy - b.camY);
  // 區域
  for (const z of b.zones) {
    const x = z.x-b.camX, y = z.y-b.camY;
    const colors = { poison:"rgba(120,255,90,.30)",
      amplify:"rgba(255,220,90,.34)", tornado:"rgba(190,220,255,.30)" };
    ctx.fillStyle = colors[z.kind] || "rgba(255,255,255,.25)";
    if (z.kind === "poison") ctx.fillRect(x-40, y-20, 80, 37);
    else if (z.kind === "amplify") ctx.fillRect(x-12, y-180, 24, 200);
    else { ctx.beginPath(); ctx.arc(x, y, z.r+60, 0, Math.PI*2); ctx.fill(); }
    ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "900 12px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif"; ctx.textAlign = "center";
    ctx.fillText({poison:"毒氣",amplify:"增幅牆",tornado:"龍捲風"}[z.kind] || "",
                 x, y+4);
  }
  for (const f of b.fires) {
    const x=f.x-b.camX, y=f.y-b.camY;
    ctx.fillStyle = "rgba(255,110,40,.75)";
    ctx.beginPath(); ctx.ellipse(x,y-8,16,12,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "900 11px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif"; ctx.textAlign="center";
    ctx.fillText("火",x,y-4);
  }
  for (const m of b.mines) {
    const x=m.x-b.camX, y=m.y-b.camY;
    // VA 0x40e7e0：雪天或同隊才畫，否則不畫（非半透明）
    const meT = b.tanks.find(t=>t.isPlayer);
    const visible = b.snowRounds > 0 ||
      (m.owner && meT && m.owner.team === meT.team);
    if (!visible) continue;
    ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(x,y-4,7,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = "#ffe98a"; ctx.font = "900 10px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif"; ctx.textAlign="center";
    ctx.fillText("雷",x,y-1);
  }
  for (const sat of b.satellites) {
    const x=sat.x-b.camX, y=sat.y-b.camY;
    ctx.strokeStyle = sat.phase==="laser" ? "rgba(140,230,255,.95)" : "rgba(255,233,138,.8)";
    ctx.lineWidth = sat.phase==="laser" ? 6 : 2;
    ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,y); ctx.stroke();
    ctx.fillStyle = "#dbe6ff"; ctx.font = "900 12px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif"; ctx.textAlign="center";
    ctx.fillText("衛星",x,Math.max(14,y-90));
  }
  if (b.fallingBomb) {
    const fb=b.fallingBomb, x=fb.x-b.camX, y=fb.y-b.camY;
    ctx.fillStyle = "#ffe98a"; ctx.strokeStyle="#000"; ctx.lineWidth=2;
    ctx.fillRect(x-13,y-13,26,26); ctx.strokeRect(x-13,y-13,26,26);
    ctx.fillStyle="#7a4a00"; ctx.font = "900 13px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif"; ctx.textAlign="center";
    ctx.fillText("箱",x,y+5);
    if (fb.phase==="warn") {
      ctx.fillStyle="rgba(255,90,90,.9)";
      ctx.beginPath(); ctx.moveTo(x,VIEW_H-34); ctx.lineTo(x-8,VIEW_H-18);
      ctx.lineTo(x+8,VIEW_H-18); ctx.closePath(); ctx.fill();
    }
  }
  for (const t of b.tanks) if (t.alive) drawTank(b,t);
  // 砲彈（依武器選幀組、sprite_meta 錨點、速度方向旋轉）
  for (const p of b.projectiles) {
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    p.trail.forEach((pt,i) => {
      const x=pt.x-b.camX, y=pt.y-b.camY;
      i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
    });
    ctx.stroke();
    const frame = Math.floor(b.time/4) % 4;
    const im = IMG[`bullet${p.owner.id}_${(p.weapon-1)*4+frame}`];
    const x = p.x-b.camX, y = p.y-b.camY;
    if (im && im.complete && im.naturalWidth) {
      const meta = D.sprite_meta[String(p.owner.id)]?.bullet?.[(p.weapon-1)*4+frame];
      const w = meta?.w || im.naturalWidth, h = meta?.h || im.naturalHeight;
      ctx.save(); ctx.translate(x,y); ctx.rotate(Math.atan2(p.vy,p.vx));
      ctx.drawImage(im, meta?.ox ?? -w/2, meta?.oy ?? -h/2, w, h); ctx.restore();
    } else {
      ctx.fillStyle = "#222"; ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2); ctx.fill();
    }
  }
  // 爆炸（大爆炸用 explo_*，依原生比例不拉正方形）
  for (const e of b.explosions) {
    const x = e.x-b.camX, y = e.y-b.camY;
    if (e.laser) {
      ctx.strokeStyle = "rgba(140,230,255,.9)"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x, y-160); ctx.lineTo(x, (e.ty||e.y)-b.camY); ctx.stroke();
    }
    const frame = Math.min(11, Math.floor(e.t / e.max * 12));
    const big = e.r >= 34;
    const im = IMG[(big ? "explo_" : "explos_") + frame];
    if (im && im.complete && im.naturalWidth) {
      const targetW = e.r * 2.6;
      const targetH = targetW * im.naturalHeight / im.naturalWidth;
      ctx.globalAlpha = 1 - e.t/e.max*0.55;
      ctx.drawImage(im, x-targetW/2, y-targetH*0.72, targetW, targetH);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = "rgba(255,160,40,.8)";
      ctx.beginPath(); ctx.arc(x,y,e.r*(0.5+e.t/e.max),0,Math.PI*2); ctx.fill();
    }
  }
  ctx.textAlign = "center"; ctx.font = "900 15px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif";
  for (const t of b.texts) {
    ctx.globalAlpha = 1 - t.t/95;
    ctx.fillStyle = t.color;
    ctx.strokeStyle = "#000"; ctx.lineWidth = 3;
    const x=t.x-b.camX, y=t.y-b.camY-t.t*0.55;
    ctx.strokeText(t.text, x, y); ctx.fillText(t.text, x, y);
  }
  ctx.globalAlpha = 1;
  // 霧/雪全場效果
  const fogA = fogAlphaFor(b, b.tanks.find(t=>t.isPlayer) || b.current);
  if (fogA > 0) { ctx.fillStyle = `rgba(225,235,248,${fogA})`; ctx.fillRect(0,0,W,VIEW_H); }
  if (b.snowRounds > 0) {
    ctx.fillStyle = "rgba(255,255,255,.85)";
    for (let i=0;i<70;i++) {
      const sx = ((i*97 + b.time*1.6) % W + W) % W;
      const sy = ((i*57 + b.time*2.3) % VIEW_H + VIEW_H) % VIEW_H;
      ctx.fillRect(sx, sy, 3, 3);
    }
  }
  drawHud(b);
}

function draw() {
  if (S.screen === "logo") drawLogo();
  else if (S.screen === "battle") drawBattle();
  else if (S.screen === "login") drawLogin();
  else if (S.screen === "lobby") drawLobby();
  else if (S.screen === "wait") drawWait();
  else if (S.screen === "chat") drawChat();
  else if (S.screen === "shop") drawShop();
  else if (S.screen === "option") drawOption();
  else if (S.screen === "help") drawHelp();
  else if (S.screen === "result") drawResult();
  drawCursor();
}
let lastTs = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  const dt = lastTs ? clamp((ts-lastTs)/16.666, 0, 4) : 1;
  lastTs = ts;
  update(dt);
  draw();
}

// ---------------- 工具列 ----------------
function refreshBar() {
  const bs = document.getElementById("btnSound");
  bs.textContent = S.soundOn ? "音效：開" : "音效：關";
  bs.setAttribute("aria-pressed", S.soundOn);
  const bm = document.getElementById("btnMusic");
  bm.textContent = S.musicOn ? "音樂：開" : "音樂：關";
  bm.setAttribute("aria-pressed", S.musicOn);
}
function toggleMusic() {
  S.musicOn = !S.musicOn; persist(); refreshBar();
  if (S.musicOn) musicForScreen(); else stopMusic();
}
document.getElementById("btnSound").onclick = function() {
  S.soundOn = !S.soundOn; if (!S.soundOn) stopAllSfx(); persist();
  this.setAttribute("aria-pressed", S.soundOn);
  this.textContent = S.soundOn ? "音效：開" : "音效：關";
  if (S.soundOn) { ensureAudio(); sfx("Select1.wav"); }
};
document.getElementById("btnMusic").onclick = function() {
  ensureAudio(); toggleMusic();
};
{ const rh=document.getElementById("rotateHint"); if(rh) rh.onclick=()=>rh.classList.add("hidden"); }
document.getElementById("hamburger").onclick = () =>
  document.getElementById("bar").classList.toggle("collapsed");
document.getElementById("btnFull").onclick = function() {
  const wrap = document.getElementById("wrap");
  // v15 手機原生 fullscreen 在 iframe 內會卡住，改 CSS 偽全螢幕
  if (matchMedia("(pointer: coarse)").matches) {
    const on = document.body.classList.toggle("pseudoFull");
    this.setAttribute("aria-pressed", on);
    this.textContent = on ? "離開全螢幕" : "全螢幕";
    return;
  }
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(()=>toast("無法離開全螢幕"));
  } else if (wrap.requestFullscreen) {
    wrap.requestFullscreen().catch(()=>toast("此瀏覽器不允許全螢幕"));
  } else toast("此瀏覽器不支援全螢幕");
};
document.addEventListener("fullscreenchange", () => {
  const on = !!document.fullscreenElement;
  const btn = document.getElementById("btnFull");
  btn.setAttribute("aria-pressed", on);
  btn.textContent = on ? "離開全螢幕" : "全螢幕";
});
document.getElementById("btnHelp").onclick = () => {
  if (S.screen === "battle") showHelpOverlay();
  else { S.helpFrom = S.screen === "logo" ? "login" : S.screen; setScreen("help"); }
};
(function initToolbar() {
  document.getElementById("btnSound").textContent = S.soundOn ? "音效：開" : "音效：關";
  document.getElementById("btnSound").setAttribute("aria-pressed", S.soundOn);
  document.getElementById("btnMusic").textContent = S.musicOn ? "音樂：開" : "音樂：關";
  document.getElementById("btnMusic").setAttribute("aria-pressed", S.musicOn);
})();
setScreen("logo");
requestAnimationFrame(loop);
// 測試掛勾（自動對戰/命中率/全流程測試用）
window.__F2__ = { S, D, ITEM_DEFS, SHOP_GROUPS, startBattle, useItem,
  simulateShot, aiChooseShot, aiPlanTurn, fire, nextTurn, setScreen,
  stageName, DIFFS, WEAPON_SHOTS, delayForTurn, explode, moveTank,
  UI_BTNS: () => UI_BTNS, shopItemAt, pickBtn, stageBgmName,
  musicName: () => musicState && musicState.name,
  createPoisonCloud, afterShot,
  slopeFor, tankPose, effectiveAngle, initialVelocity, damageTankRaw, checkBattleEnd };
