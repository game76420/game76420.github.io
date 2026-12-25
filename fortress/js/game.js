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
const EXTRA_STAGE = { name_zh: "Random Stage", name_en: "stage00000", metaIdx: 0 }; // P48-06 原版無隱藏圖專名，紀錄0=Random Stage VA Stage.dat

// 道具 36 種：index = item.dat 記錄序 = 說明指標表序 = icon 幀序（已證實）
// S07 短名全數重建【適配】（映像/item.dat 無名稱）；desc 為【適配改寫】，原文見 SHOP_DESC
const ITEM_DEFS = [
  { id:0,  name:"輔助能量1", cat:"保護", kind:"self", desc:"回復自己 HP 上限 20%" },
  { id:1,  name:"輔助能量2", cat:"保護", kind:"self", desc:"回復自己 HP 上限 40%，用後結束回合" },
  { id:2,  name:"能量彈", cat:"保護", kind:"shot", desc:"落點半徑100內所有坦克回復 HP 30%" },
  { id:3,  name:"全隊能量", cat:"保護", kind:"team", desc:"全隊回復 HP 上限 20%，用後結束回合" },
  { id:4,  name:"護盾", cat:"保護", kind:"self", desc:"完全擋下一次爆炸傷害" },
  { id:5,  name:"隱形", cat:"保護", kind:"self", desc:"3 回合內敵方難以瞄準你" },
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
  { id:17, name:"移動提升", cat:"能力", kind:"self", desc:"4 回合移動距離兩倍" },
  { id:18, name:"增幅牆彈", cat:"氣候", kind:"shot", desc:"落點產生增幅牆 4 回合，穿過威力×1.5" },
  { id:19, name:"雪球彈", cat:"氣候", kind:"self", desc:"立即降雪 4 回合，熄滅火災" },
  { id:20, name:"起霧", cat:"氣候", kind:"self", desc:"立即全場濃霧 4 回合" },
  { id:21, name:"龍捲風彈", cat:"氣候", kind:"shot", desc:"落點出現龍捲風 4 回合" },
  { id:22, name:"竊聽", cat:"氣候", kind:"self", desc:"10 回合聽見敵方隊伍聊天" },
  { id:23, name:"竊取道具", cat:"氣候", kind:"self", desc:"竊取下一個人 使用過的功能" }, // P48-01 短名重建【適配】 VA 0x415920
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
// P48-07 商店說明 lang3 Big5 原文（VA 0x451b50-0x452154，短名為重建【適配】）
const SHOP_DESC = ["把目前的能量 提升 20%", "把目前的能量 提升 40%", "\"能量彈\" 被能量彈 炸到的位置 附近的坦克  都提昇 30% 的能量", "把同一隊的能量 提升 20%", "在敵方攻擊的時候 啟動保護功能 (只有乙次)", "讓敵方發現不到 自己的位置 (只有4次時效)", "發射解毒彈A 解除發射角度 及移動的鎖定", "發射解毒彈B 解除逆轉、 暈眩、 傻瓜、 濃霧炸彈 所散發之效果", "發射固角彈 被炸到的對象 會發生砲塔角度 不能移動的問題 (3次效果)", "被固定炸彈的對象 將發生無法移動的 問題 (3次效果)", "被能源破壞彈 炸到的對象 其發射能源 都將被減少一半 (3次效果)", "發射反轉彈 被炸到的對象 其位置會發生 反轉對調的現象 (3次效果)", "發射暈眩彈 被炸到的對象 其位置附近會出現 螢幕波浪現 (4次效果)", "發射傻瓜彈 被炸到的對象 其位置附近會出現 無法識別敵我的 現象 (4次效果)", "發射濃霧彈 被炸到的對象 其位置附近 會出現濃霧", "發射砲彈 被炸到的對象 會發生火災 讓對方耗損能量", "發射砲彈 被炸到的對象 會發生 濃厚的毒氣雲 讓對方耗費能量", "讓您可以移動 兩倍距離(5次效果)", "發射火牆彈 被炸到的位置 會出現火牆", "發射雪球彈 可以利用這個武器 消除火災或是毒氣雲", "可以產生濃霧", "發射龍捲風彈 被炸到的位置 會出現龍捲風", "竊聽對方 聊天的內容 (10次效果)", "竊取下一個人 使用過的功能", "使用同樣的 角度和力量 連續發射兩次", "使用 與火牆一樣效果 的功能", "轉換風向", "在濃霧裡 仍可以看到 敵方的位置", "發射召喚彈 召喚轟炸位置 附近的坦克", "發射傳送彈 移動坦克至所打的 位置附近", "發射解毒彈C 解除被炸到的位置 所有妨礙功能", "被超級解毒彈 炸到位置附近的所 有坦克、 都能解除 [大煙槍] 的減少能量功能", "發射衛星彈 從被炸到的位置 上空的衛星 發射雷射", "發射保護彈 從被炸到的位置 附近啟動保護裝置", "發射力量彈 從被炸到的位置 附近的敵方坦克 都會增加能量", "發射穿風彈 可以穿越龍捲風的 砲彈"];
ITEM_DEFS.forEach(it => { it.shopDesc = SHOP_DESC[it.id]; it.icon = it.id; it.price = D.items_price[it.id];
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
  playerName: clipBytes(store.get("f2_name") || "玩家", 12), // persist P48-15 byte截斷
  gold: 999999999, // v18 使用者指定初始用不完的錢
  inventory: (() => { try { const a = JSON.parse(store.get("f2_inv") || "[]");
    return Array.isArray(a) ? a.map(Number).filter(id => Number.isInteger(id) && id>=0 && id<36).slice(0,4) : []; } catch(e){ return []; } })(),
  selTank: storeInt("f2_tank", 1, 1, 12),
  chatMode: 0, // VA 0x427e25：0=全體(F7) 1=隊伍(F8)
  selStage: storeInt("f2_stage", 0, -1, 10),
  cpuCount: storeInt("f2_cpu", 1, 1, 7),
  // F04 房間容量獨立欄位（原版 [+0x4914]=4/6/8 VA 0x43135d 起），
  // 與實際人數 cpuCount 分開；建房對話開啟預設 8（VA 0x431325）
  roomCap: [4,6,8].includes(storeInt("f2_roomcap", 8, 4, 8))
    ? storeInt("f2_roomcap", 8, 4, 8) : 8,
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
  warTitle: clipBytes(store.get("f2_wartitle") == null ? "單機房間" : store.get("f2_wartitle"), 20), // P48-06 清空往返；預設【適配】
  macros: Array.from({ length: 8 }, (_, i) => clipBytes(store.get("f2_macro_" + (i + 1)) || "", 60)),
  buddy: (() => { try { const a = JSON.parse(store.get("f2_buddy") || "[]");
    // persist P48-05 固定20槽不壓縮，避免稀疏陣列索引位移 VA 0x426b29
    return Array.from({length:20},(_,i)=>Array.isArray(a)&&typeof a[i]==="string"?clipBytes(a[i],12):"");
  } catch(e){ return Array(20).fill(""); } })(),
  // v49.1【適配遷移】舊版預設開誤存 f2_teamcolor=1 者一次性重置為關（原版出貨預設關）；
  // 之後手動開啟才染色，ver 標記避免重複重置
  teamColor: (() => { if (store.get("f2_teamcolor_ver") !== "491") {
      store.set("f2_teamcolor_ver", "491"); store.set("f2_teamcolor", "0"); return false; }
    return store.get("f2_teamcolor") === "1"; })(),
  autoServer: store.get("f2_autoserver") === "1", // IN-08 VA 0x426dca：僅旗標+存檔，無連線作用
  wins: storeInt("f2_wins", 0, 0, 999999), losses: storeInt("f2_losses", 0, 0, 999999),
  helpFrom: "login", overlay: null, paused: false, gmIndex: 1, macroAt: 0,
};
function persist() {
  S.gold = Math.min(999999999, Math.max(0, S.gold|0));
  store.set("f2_name", S.playerName || "玩家");
  store.set("f2_inv", JSON.stringify(S.inventory));
  store.set("f2_tank", S.selTank); store.set("f2_stage", S.selStage);
  store.set("f2_cpu", S.cpuCount); store.set("f2_diff", S.difficulty);
  store.set("f2_roomcap", S.roomCap || 8); // F04
  store.set("f2_cpu_teams", JSON.stringify(S.cpuTeams));
  store.set("f2_items", S.itemsOn ? "1" : "0");
  store.set("f2_sound", S.soundOn ? "1" : "0");
  store.set("f2_music", S.musicOn ? "1" : "0");
  store.set("f2_wins", S.wins); store.set("f2_losses", S.losses);
  store.set("f2_team", S.team);
  store.set("f2_wartitle", S.warTitle || "");
  S.macros.forEach((m, i) => store.set("f2_macro_" + (i + 1), m || ""));
  store.set("f2_buddy", JSON.stringify(Array.from({length:20},(_,i)=>clipBytes(S.buddy[i]||"",12)))); // P48-05
  store.set("f2_teamcolor", S.teamColor ? "1" : "0");
  store.set("f2_autoserver", S.autoServer ? "1" : "0");
}

// ---------------- 圖片（只預載會用到的） ----------------
const IMG = {};
// v31 載入畫面：真實進度（圖片載完計入），完成或逾時才進入
let loadTotal = 0, loadDone = 0;
function loadProgress() {
  const pct = loadTotal ? 90 + Math.floor(loadDone / loadTotal * 10) : 100; // 前 90% 為 index 內嵌 script 載入進度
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
  const done = () => { if (!counted) { counted = true; loadDone++; loadProgress(); }
    // R49-24 戰鬥中才載完的圖補套逐圖palette（apply時未complete被跳過）
    if (S.battle && S.screen === "battle" && STAGE_PAL_REMAP[S.battle.stageIdx] &&
        /^(fx_|char\d|bullet\d|item_|explo|ui_play|ui_sitem)/.test(key) &&
        !palSwapped.some(([k]) => k === key))
      applyStagePalette(S.battle.stageIdx);
  };
  im.onload = done;
  im.onerror = () => { // 解碼/載入失敗重試（大包同時解碼偶有失敗，舊版直接放棄變黑畫面）
    if (++tries <= 3) setTimeout(() => { im.removeAttribute("src"); im.src = mapAsset(src); }, 300 * tries);
    else { done();
      // P-03【適配觸發】關鍵 UI 底圖/sheet 載入失敗進 error 致命畫面
      // （原版狀態8 VA 0x41c760；一般 fx 失敗維持 fallback 不觸發）
      if (/^(screen_|ui_)/.test(key) && S.screen !== "error")
        showFatalError();
    }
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
["login","lobby","wait","chat","shop","option","result","play","playitem","sitem","mouse"] // P47-01 rank 改走 fx_rank（slot100 VA 0x40fd63）；v54 移除 ui_terror/ui_tshop 重複提取載入（對話走 fx_terror/fx_tshop，audit54_assets §3.3）
  .forEach(k => loadImg("ui_"+k, "image/ui_"+k+".png"));
["wait","login","shop","result"].forEach(k => loadImg("banner_"+k, "image/banner_"+k+".png"));
for (let i=0;i<12;i++) { loadImg("explo_"+i, "image/explo_"+String(i).padStart(2,"0")+".png");
                         loadImg("explos_"+i, "image/explos_"+String(i).padStart(2,"0")+".png"); }
// v44 原版特效 sprite sheet（.img 靜態解碼，fxdata.js 幀 meta 含原版 hot spot）
// 證據：載入 slot/幀公式見 research/asset_xrefs.md；調色盤 stage00000.pal
// 與 v43 char/explo 烘焙一致（逐地圖 palette 差異待證據）
const FX = window.F2FX || {};
Object.keys(FX).forEach(n => loadImg("fx_"+n, "image/fx_"+n+".png"));
function drawFx(name, frame, x, y, opts) {
  const meta = FX[name]; if (!meta || !meta.length) return false;
  if (opts && opts.noWrap && (frame < 0 || frame >= meta.length)) return true; // A26/A27 超出幀空白不wrap VA 0x40bef0
  const im = IMG["fx_"+name];
  if (!im || !im.complete || !im.naturalWidth) return false;
  const f = meta[((frame % meta.length) + meta.length) % meta.length];
  if (!f || f[2] <= 1 && f[3] <= 1) return true; // 1x1 空幀（原版查無 sprite 不畫）
  const sc = (opts && opts.scale) || 1;
  if (opts && opts.alpha != null) ctx.globalAlpha = opts.alpha;
  if (opts && opts.flip) { // A46 transfer flip VA 0x40d4c7
    ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1);
    ctx.drawImage(im, f[0], f[1], f[2], f[3],
                  -f[4]*sc - f[2]*sc, y + f[5]*sc, f[2]*sc, f[3]*sc);
    ctx.restore();
  } else ctx.drawImage(im, f[0], f[1], f[2], f[3],
                x + f[4]*sc, y + f[5]*sc, f[2]*sc, f[3]*sc);
  if (opts && opts.alpha != null) ctx.globalAlpha = 1;
  return true;
}
function fxFrames(name) { return (FX[name] || []).length; }
// 原版 tick=50ms（VA 0x411240），HTML 60fps 每 3 frame 一 tick
function tickOf(b) { return Math.floor(b.time / 3); }

// ---------------- 音效 / 音樂 ----------------
const soundFiles = {};
(D.sounds||[]).forEach(n => { soundFiles[n.toLowerCase()] = n; });
const sfxWarned = new Set();
const activeSfx = new Set(), sfxCache = new Map(), sfxFrameAt = new Map();
const loopSfx = new Map(); // file -> Audio（循環音單例，VA 0x405b40 loop 旗標）
function sfxFile(name) { return soundFiles[String(name).toLowerCase()] || null; }
function stopSfx(name) { // VA 0x405ba0：依名停止（含循環與同名一次性）
  const file = sfxFile(name); if (!file) return;
  const loop = loopSfx.get(file);
  if (loop) { try { loop.pause(); } catch(e) {} loopSfx.delete(file); activeSfx.delete(loop); }
  [...activeSfx].forEach(a => {
    if (a._sfxFile === file) { try { a.pause(); } catch(e) {} activeSfx.delete(a); }
  });
}
function sfxLooping(name) { const f = sfxFile(name); return !!(f && loopSfx.has(f)); }
function sfx(name, vol, opts) {
  if (!S.soundOn) return false;
  const file = sfxFile(name);
  if (!file) {
    if (!sfxWarned.has(name)) { sfxWarned.add(name); console.warn("sfx 缺檔:", name); }
    return false;
  }
  opts = opts || {};
  // AU-05 原版無50ms合併：同名重播立即截斷重頭 VA 0x43e7c0
  // AU-02【音量平衡適配】原版無SetVolume，vol為HTML平衡（檔案相對響度被改）
  try {
    stopSfx(file); // 原版每 id 單 buffer：同名重播停掉重頭（VA 0x43e7c0）
    let tpl = sfxCache.get(file);
    if (!tpl) { tpl = new Audio(mapAsset("sound/" + file)); tpl.preload = "auto"; sfxCache.set(file, tpl); }
    const a = tpl.cloneNode();
    a._sfxFile = file;
    a.loop = !!opts.loop;
    a.volume = vol == null ? 0.7 : vol;
    activeSfx.add(a);
    if (opts.loop) loopSfx.set(file, a);
    a.onended = () => { activeSfx.delete(a);
      if (loopSfx.get(file) === a) loopSfx.delete(file); };
    const p = a.play();
    if (p && p.catch) p.catch(() => { activeSfx.delete(a);
      if (loopSfx.get(file) === a) loopSfx.delete(file); });
    return true;
  } catch(e) { return false; }
}
function sfxLoop(name, vol, restart) { // AU-08 建立事件restart重啟相位 VA 0x43e7c0；sync路徑不重啟
  if (!restart && sfxLooping(name)) return true;
  return sfx(name, vol, { loop: true, force: true });
}
const stopSfxLoop = stopSfx; // battle P-27/P-28/P-29 名稱別名
function stopMoveSfx(t) { stopSfxLoop(`Move${t.id}.wav`); } // S-18
function stopAllSfx() {
  activeSfx.forEach(a => { try { a.pause(); } catch(e) {} });
  activeSfx.clear(); loopSfx.clear();
}
function stopBattleLoopSfx() { // AU-10 離開戰鬥卸載全部戰鬥組含one-shot VA 0x4278a4
  ["heli.wav","Wind.wav","Firewall.wav","Chat.wav","Friend.wav","Enemy.wav",
   "Warring.wav","Turn.wav","Homming.wav"].forEach(stopSfx);
  for (let i = 1; i <= 13; i++) {
    stopSfx(`Move${i}.wav`); stopSfx(`Unmove${i}.wav`);
    stopSfx(`Fire${i}-1.wav`); stopSfx(`Fire${i}-2.wav`);
    stopSfx(`Bomb${i}-1.wav`); stopSfx(`Bomb${i}-2.wav`);
  }
}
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
  maybeLogoGestureSfx(); // D53-06 autoplay 擋下時首次手勢補播【適配明標】
}, true);
window.addEventListener("keydown", () => {
  if (!audioGestured) { audioGestured = true; ensureAudio();
    if (pendingMusic) { const n = pendingMusic; pendingMusic = null; playMusic(n); } }
  maybeLogoGestureSfx(); // D53-06 同上【適配明標】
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
  // AD-03【適配明標】音樂資產與退路：先試預渲染 OGG（work_v53 無 music/ 目錄時
  // 必失敗退回合成，待打包流程確認是否注入 OGG）；合成 setTimeout 排程在背景
  // 分頁節流下可能斷續；au.preload="auto" 被下行註解吞掉（無功能影響，附註）
  // v22 音樂改播預渲染 OGG 音檔
  if (S.musicOn && audioGestured && !forceSynth) {
    try {
      const au = new Audio("music/" + name.replace(".mid", ".ogg"));
      musicAudio = au;
      au.loop = true; au.volume = 0.85; // AU-12【音樂音量適配】原版無master volume au.preload = "auto";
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
                 nextIdx: 0, loopDur: Math.max(song.duration, lastEnd) }; // AU-11 無gap VA 0x405fc2
  scheduleMusic();
}
function scheduleMusic() {
  if (!musicState || !audioCtx) return;
  const st = musicState;
  const horizon = audioCtx.currentTime + 2.2;
  while (st.nextIdx < st.notes.length) {
    const [start, dur, midi, vel, ch, prog] = st.notes[st.nextIdx];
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
    // v45 依原版 .mid program change 家族選波形【GM 音色近似適配】
    // 鋼琴/鐘琴/吉他/貝斯(0-39)三角、弦樂/合唱(40-55)鋸齒+低通、
    // 銅管/簧管/笛(56-79)方波、合成主奏/墊(80-103)鋸齒、民族/打擊(104+)正弦
    const pr = prog || 0;
    o.type = pr < 40 ? "triangle" : pr < 56 ? "sawtooth" :
             pr < 80 ? "square" : pr < 104 ? "sawtooth" : "sine";
    o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    const v = Math.min(0.13, (vel / 127) * 0.15);
    const t0 = Math.max(t, audioCtx.currentTime);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(v, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, v * 0.45),
      t0 + Math.min(dur, 0.35));
    g.gain.linearRampToValueAtTime(0, t0 + dur);
    const f = audioCtx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = o.type === "sawtooth" ? 1600 :
                        o.type === "square" ? 2400 : 4200;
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
function stageBgmIndex(idx, seed) { // S08 選曲編號與標題表共用 [mgr+0xb24] VA 0x411bc7
  const list = STAGE_BGM[idx] || [idx];
  return list[Math.abs(seed|0) % list.length];
}
function stageBgmName(idx, seed) {
  return "Stage" + String(stageBgmIndex(idx, seed)).padStart(5,"0") + ".mid";
}
// S08 戰鬥標題表 VA 0x4508cc（17條；11/13/16 現行選曲永不產生，待證據）
const BGM_TITLES = ["Milyang Fortress","I know what you did last stage","The Profound",
  "Saving private Skull","Once in a Lifetime","The Invincible","Culture Shock","TeMP Time",
  "There's Something about Supertank","Be Higher","Tank Slayer","Welcome to Skull's Hell",
  "Life is so Beautiful","When Skull met the Gold-Crown","Fortress Gump","Egyptian Rule",
  "Mobile Suit Gundam"];
function musicForScreen() {
  if (!S.musicOn) return;
  if (S.screen === "battle" && S.battle)
    playMusic(stageBgmName(S.battle.stageIdx, S.battle.bgmSeed));
  else {
    // VA 0x411b57：GM 編號 = 畫面 id（login1/lobby2/shop3/wait4/chat5/result7/option10）
    const gm = { login:"GM01.mid", lobby:"GM02.mid", shop:"GM03.mid",
                 wait:"GM04.mid", chat:"GM05.mid", result:"GM07.mid",
                 option:"GM10.mid", server:"GM11.mid", load:"GM09.mid",
                 error:"GM08.mid" }[S.screen]; // P47-11 VA 0x411b57 GM=畫面id
    if (gm) playMusic(gm);
    else if (S.screen === "help") { // AD-08【適配明標】help 沿用來源曲，原版無此畫面對應曲
      const hg = { login:"GM01.mid", lobby:"GM02.mid", shop:"GM03.mid",
        wait:"GM04.mid", chat:"GM05.mid", result:"GM07.mid",
        option:"GM10.mid", server:"GM11.mid", load:"GM09.mid" }[S.helpFrom];
      if (hg) playMusic(hg); else stopMusic();
    } else stopMusic(); // logo 無 BGM，音效 logo.wav 見 S-04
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
// E05 extra byte（server 紀錄 rank 後一 byte，解析 VA 0x43b100/0x43b7a0/
// 0x43ba70/0x43bb00）：非零時原版畫 sprite 200+byte 並 rank 右移 6px，
// 但 slot 200 全映像無載入（loader 0x439e30 無 push 0xc8），繪製靜默
// 跳過，實際效果僅 rank +6px（audit54 §1）。byte 業務名稱屬 server
// 語意【待證據】。單機無 server 紀錄，呼叫端 extra=0【適配】。
function drawRankExtra(rankByte, x, y, extraByte) {
  drawFx("rank", rankByte, x + (extraByte ? 6 : 0), y);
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
// VA 0x44db8c 索引[96,1,2,3,116,108,60,4]；名牌文字直接用 palette 色（11 張 stage .pal 實測全同）
const TEAM_COLORS = ["#ffffff","#ffff00","#ff0000","#0000ff",
                     "#7f57bf","#5b9793","#a7874b","#cfff6f"];
// B54-1 blend 有效頁定案（audit54_blend §1.3，推翻前案）：
// resultIdx=table[3-mode][bg][src]；mode1 隱形→page2 src≈0.3、
// mode2 道具停用→page1 src≈0.5、mode3 隊伍染色→page0 src≈0.7。
// 隊伍色 RGB（TEAM_COLORS 同表 VA 0x44db8c）僅供 blend54 資料未載入
// 時 fallback 0.7*src+0.3*隊伍色【適配明標】，正常走精確預烘焙。
const TEAM_RGB = [[255,255,255],[255,255,0],[255,0,0],[0,0,255],
                  [127,87,191],[91,151,147],[167,135,75],[207,255,111]];
function byteLen(str){ let n=0; for(const ch of String(str)) n+=ch.codePointAt(0)<128?1:2; return n; } // T45 Big5 byte 計
function clipBytes(str,max){ let out="",n=0; for(const ch of String(str)){ const w=ch.codePointAt(0)<128?1:2; if(n+w>max)break; out+=ch;n+=w; } return out; }
function padName12(name){ const n=clipBytes(name,12); return n+" ".repeat(Math.max(0,12-byteLen(n))); } // T35 %-12s
function txt(s, x, y, o = {}) {
  const size = o.size || 12;
  s = String(s);
  // E03 置中/右齊以 byte 長公式算起點（小字 center-3*byteLen、大字
  // center-4*byteLen，VA 見 audit53_ui E03），不用比例字寬漂移；
  // 補位數字（%8d/%4d/%9d/%12d 等）逐字 6px 步進【粗體字型適配保留】
  if (o.align === "center") { x -= (size / 4) * byteLen(s); o = { ...o, align: "left" }; }
  else if (o.align === "right") { x -= (size / 2) * byteLen(s); o = { ...o, align: "left" }; }
  if (/^\[ *\d+\]$/.test(s) || /^ *[-\d][\d \/]*$/.test(s) && s.startsWith(" ")) {
    [...s].forEach((ch, i) => { if (ch !== " ") txt(ch, x + i * 6 * size / 12, y, { ...o, align: "left" }); });
    return;
  }
  // v41 全文字粗黑體【適配：使用者要求】，不再走點陣字（模糊）
  ctx.font = `900 ${size}px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif`;
  ctx.textAlign = o.align || "left";
  // 原版文字色=palette 索引 0xff：選單純綠、shop 黑、戰鬥白、result 金
  // T02 索引255逐pal：server=(44,68,92)；battle恆白【適配：原版隨stage pal，待證據】
  const screenColor = { login:"#00ff00", lobby:"#00ff00", wait:"#00ff00",
    chat:"#00ff00", option:"#00ff00", shop:"#000000",
    result:"#ebc445", battle:"#ffffff", server:"rgb(44,68,92)",
    load:"#ffffff" }[S.screen] || "#ffffff";
  if (o.shadow !== false) { // T01 原版影 (+1,0)，非 (+1,+1)
    ctx.fillStyle = o.shadowColor || "rgba(0,0,0,.85)";
    ctx.fillText(s, x + 1, y + size - 2);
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
function clipText(s, maxW, size = 12) { // T45 原版裁切硬切、無省略號
  s = String(s);
  if (textW(s, size) <= maxW) return s;
  while (s.length && textW(s, size) > maxW) s = s.slice(0, -1);
  return s;
}
function drawBanner(screen) {
  // VA 0x411819：iinfo02=login/chat/option(54幀)、iinfo03=lobby/shop/result(32)、
  // iinfo01=wait(8)、iinfo04=server/load(14)；help【適配】同 lobby
  const key = { login:"login", chat:"login", option:"login",
                lobby:"shop", shop:"shop", result:"shop", help:"shop",
                wait:"wait", server:"result", load:"result" }[screen];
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
function openBannerUrl() { // D-12 橫幅點擊開 charinfo URL（VA 0x410d76）
  const urls = D.charinfo_urls || [];
  const key = { login:"login", chat:"login", option:"login", lobby:"shop",
                wait:"wait", shop:"shop", result:"shop", server:"result", load:"result" }[S.screen]; // P01 橫幅對應
  const meta = key && D.banners && D.banners[key];
  if (!meta || !urls.length) return;
  const f = Math.floor(S.uiTick / 12) % meta.frames;
  const url = urls[f % urls.length]; // 槽位對應待證據，幀序對應【適配】
  if (/^https?:\/\//i.test(url || ""))
    window.open(url, "_blank", "noopener"); // 外連【適配】
}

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
  // 原版按鈕音效配對（VA 0x402640 arg5=hover/[btn+0xd0]、arg6=click/[btn+0xd4]；
  // Select 組=hover、Push 組=click，id=-1 不播，此處以 false 表示）
  const hoverSfx = o.hoverSfx === undefined ? "select2.wav" : o.hoverSfx;
  const clickSfx = o.clickSfx === undefined ? "Push2.wav" : o.clickSfx;
  const rec = { ...o, el: b, hoverSfx, clickSfx };
  b.disabled = !!o.disabled;
  // AD-05【適配明標】hover 僅在按鈕元素上 pointermove 觸發（原版 mouse-move
  // 全域判定、state3/4 不播 VA 0x402590）；觸控不播 hover 屬適配
  b.addEventListener("pointermove", e => {
    const pt = stageXY(e);
    const hit = pickBtn(pt.x, pt.y);
    if (hit !== hoverBtn) {
      hoverBtn = hit;
      // VA 0x402630：hover 變更播 hover 音（pickBtn 已排除 disabled/selected）
      if (hit && e.pointerType !== "touch" && hit.hoverSfx)
        sfx(hit.hoverSfx, 0.35, { force: true });
      // D53-05 非按鈕格（商店格）hover 選取變更回呼，音效由回呼依變更播
      if (hit && e.pointerType !== "touch" && hit.onHover) hit.onHover(e);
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
      pressed.action(); // VA 0x40257f：先派發事件、再播 click 音
      if (pressed.clickSfx) sfx(pressed.clickSfx, 0.5, { force: true });
    }
  });
  // AD-05【適配明標】鍵盤/輔助觸發（detail=0）播 click 音，原版無此路徑；
  // 滑鼠 click 由 pointerup 語意取代
  b.onclick = e => {
    if (e.detail === 0 && !b.disabled && !rec.selected && o.action) {
      o.action();
      if (clickSfx) sfx(clickSfx, 0.5, { force: true });
    }
  };
  ui.appendChild(b);
  UI_BTNS.push(rec);
  return rec;
}
// 原版 bitmap 按鈕：frame 為四態 base（0 normal/1 pressed/2 hover/3 disabled）
function bmpBtn(id, x, y, sheet, frame, label, action, o = {}) {
  const m = frameMeta(sheet, frame) || { w: 66, h: 30 };
  // E01 原版按鈕 y=452、幀高28-31，底緣超出480由舞台裁切
  // （0x402640 建立座標即繪製/熱區座標），不 clamp 上移/左移
  // D53-04 每顆按鈕建立時明寫 hover/click id（CreateButton VA 0x402640）：
  // 逐鈕以 o.sfxPair 明寫（pairN=SelectN hover/PushN click），未明寫者為
  // 原版 pair2（多數小鈕/捲軸/面板鈕/option 開關/battle 聊天·跳過·武器）。
  // pair1：login LOGIN/ID CHANGE、lobby 底列 JOIN/NOTICE/RANKING/OPTION、
  //   noticePrev、wait SERVER/CREATE/SHOP、chat START/TITLE/SHOP、shop BUY/SELL
  // pair3：login NEW ID/EXIT、各畫面 EXIT、lobby notice QUIT、battle EXIT
  // （建立 VA 見各呼叫點註解；移除舊標籤/y 啟發式推測）
  const pair = o.sfxPair || 2;
  return regBtn({ id, x, y, w: o.w || m.w, h: o.h || m.h, sheet, frame,
                  label, action, disabled: o.disabled, selected: o.selected,
                  title: o.title, cls: o.cls,
                  hoverSfx: o.hoverSfx === undefined ? `Select${pair}.wav` : o.hoverSfx,
                  clickSfx: o.clickSfx === undefined ? `Push${pair}.wav` : o.clickSfx });
}
function hitBtn(id, x, y, w, h, label, action, o = {}) {
  // v26 邊界修正：命中區不超出640x480舞台（HUD武器格原483）
  w = Math.min(w, 640 - x); h = Math.min(h, 480 - y);
  // D53-04 hitBtn 同逐鈕明寫 o.sfxPair（未明寫=pair2）；hoverSfx/clickSfx
  // 明寫（含 false 無聲）優先於 sfxPair
  const pair = o.sfxPair || 2;
  return regBtn({ id, x, y, w, h, label, action, disabled: o.disabled,
                  title: o.title, cls: o.cls, dataId: o.dataId,
                  squareText: o.squareText, onHover: o.onHover,
                  hoverSfx: o.hoverSfx === undefined ? `Select${pair}.wav` : o.hoverSfx,
                  clickSfx: o.clickSfx === undefined ? `Push${pair}.wav` : o.clickSfx });
}
let _deferBtnDraw = false, _btnDrawPending = false; // P49-19 橫幅depth10000<按鈕65534 VA 0x411819
function drawButtons() {
  if (_deferBtnDraw) { _btnDrawPending = true; return; }
  for (const b of UI_BTNS) {
    if (b.squareText) {
      ctx.fillStyle = pressBtn === b ? "#54430a" : hoverBtn === b ? "#2c4486" : "#22366e";
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = "#9db8ff"; ctx.lineWidth = 2;
      ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
      // T04 方形按鈕大字左對齊 (x+5,y+2) VA 0x405390
      txt(b.squareText, b.x + 5, b.y + 2,
          { size: 13, color: "#00ff00", shadow: false });
    } else if (b.sheet) {
      // 原版狀態映射（VA 0x40240f）：停用+3、選取/按下+1、hover+2、正常+0；
      // 狀態4 選取不接受 hover/按下，恆 +1
      const off = b.disabled ? 3 : b.selected ? 1
        : pressBtn === b ? 1 : hoverBtn === b ? 2 : 0;
      drawFrame(b.sheet, b.frame + off, b.x, b.y);
    }
  }
}
function fedit(id, x, y, w, h, value, maxlen, label, oninput, opts = {}) {
  const inp = el(`<input type="${opts.password ? "password" : "text"}" class="fedit" id="${id}"
    style="${rectStyle(x, y, w, h)};padding:0;caret-color:transparent;font-size:1.875cqw"
    aria-label="${esc(label)}" autocomplete="off" spellcheck="false">`);
  // E02 原版欄位文字起點即錨點無內縮、caret sprite 在 x+6*byteLen
  // （0x406360/0x406442），故 padding:0、原生 caret 透明只留點陣
  // caret、字級全 12（1.875cqw=12/640，蓋 #pname/macro/buddy 縮字）
  inp.value = value; inp._maxBytes = maxlen; // T45 maxLen 為 byte 上限
  inp.addEventListener("input", () => {
    if (byteLen(inp.value) > maxlen) inp.value = clipBytes(inp.value, maxlen);
    oninput(inp.value);
  });
  inp.addEventListener("keydown", e => {
    e.stopPropagation();
    // IN-10/20 VA 0x406860：Tab/Shift+Tab 依序、Enter 跳下一欄；
    // 越界/末欄 Enter/Esc 送事件（option=存檔回 lobby，其餘 blur）
    const fields = [...ui.querySelectorAll("input.fedit")].filter(f => f.style.display !== "none" && !f.readOnly);
    const idx = fields.indexOf(inp);
    // F07 option：確認事件 0x1000001 寫回、Esc 事件 0x1000002 丟棄
    // VA 0x426bcf；opts.onExit(kind) 區分，其餘畫面 blur
    const exitField = kind => {
      if (opts.onExit) opts.onExit(kind);
      else if (S.screen === "option") { commitOption(); setScreen("lobby"); }
      else inp.blur();
    };
    if (e.key === "Tab") {
      e.preventDefault();
      const nxt = fields[idx + (e.shiftKey ? -1 : 1)];
      if (nxt) { nxt.focus(); nxt.select && nxt.select(); } else exitField("confirm");
    } else if (e.key === "Enter") {
      if (opts.onEnter) { e.preventDefault(); opts.onEnter(); }
      else {
        e.preventDefault();
        const nxt = fields[idx + 1];
        if (nxt) { nxt.focus(); nxt.select && nxt.select(); } else exitField("confirm");
      }
    } else if (e.key === "Escape") exitField("esc");
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") e.preventDefault(); // subclass 吞 Up/Down
  });
  inp.addEventListener("pointerdown", e => e.stopPropagation());
  ui.appendChild(inp);
  return inp;
}
// v45 t 組對話框（0x405550 置中 263x124、無按鈕自動消失；timeout 換算【適配】）
function showDialog(name, frame, ms) {
  // P47-15 原版 timeout 單位 tick(50ms)：常用3=200ms/10=550ms；
  // 單機可讀性保留 1800ms【適配明標】，showDialogTicks 為原版換算
  S.dialog = { name, frame, until: performance.now() + (ms || 1800) };
}
function showDialogTicks(name, frame, ticks) {
  S.dialog = { name, frame, until: ticks < 0 ? Infinity : performance.now() + (ticks + 1) * 50 };
}
// P-02 terror 僅幀10 有直接對話呼叫（id310 VA 0x42d341，server
// 連線失敗）；幀0-9 經 error 狀態8 sprite=[global+0x78]+300
// （VA 0x41c7e3）顯示，寫入點未逐一整理【待證據】不自行指定觸發。
// 單機以幀10 接 server timeout 列【適配觸發明標】
function showTerror(frame) { showDialogTicks("terror", frame, 10); }
// P-03 error 致命畫面（狀態8 init VA 0x41c760：底圖 slot1000、
// EXIT sprite1001 (572,452)、terror 對話 timeout10 VA 0x41c7e3；
// GM08 為 error 畫面曲）。觸發情境與 EXIT 回 login 為【適配】
// （原版 EXIT 結束程式 VA 0x41c880）；terror 幀號未知時不猜不畫。
function showFatalError(terrorFrame) {
  setScreen("error");
  if (terrorFrame != null) showTerror(terrorFrame);
}
function uiError() {
  buildMobilePanel("error");
  hitBtn("errExit", 572, 452, 68, 29, "EXIT 離開（回登入）",
    () => setScreen("login"), { cls: "cellhit", sfxPair: 3 });
}
function drawError() {
  drawScreenBg("error"); // screen_error 幀0 640x480 VA 0x41c8d0
  const b = UI_BTNS.find(v => v.id === "errExit");
  const off = !b ? 0 : b.disabled ? 3 : pressBtn === b ? 1
    : hoverBtn === b ? 2 : 0; // EXIT 四態幀1-4 VA 0x40240f
  drawFx("error", 1 + off, 572, 452);
  drawButtons();
}
function uiServer() {
  buildMobilePanel("server");
  // UF-093..106 server四鈕狀態幀走fx（ui_sheets無server，舊bmpBtn靜默不畫bug）
  // base EXIT1009(572,452)/REFRESH1013(479,450)/上捲1001(571,191)/下捲1005(573,344)
  // D53-04 server EXIT sprite1009 建立 VA 0x42b69c pair3；REFRESH 1013 VA 0x42b6c2 pair1；上/下捲 pair2
  hitBtn("srvExit", 572, 452, 68, 29, "EXIT 離開", () => setScreen("login"), { sfxPair: 3 });
  hitBtn("srvRefresh", 479, 450, 68, 30, "REFRESH 重新整理", () => {
    S.serverTick = 0; toast("單機伺服器列表（適配）", 1400);
  }, { sfxPair: 1 });
  // IN-22 VA 0x42cce6：點列選取、再點同列（已連線列）才進入
  for (let i = 0; i < 4; i++)
    hitBtn("srvRow" + i, 130, 184 + 16 * i, 430, 16, "選擇伺服器列 " + (i + 1),
      () => { if (S.srvSel === i) {
          // P-02【適配觸發】Beta timeout 列再點=連線失敗 terror 幀10
          // （VA 0x42d341）；Gamma Full 列=tlogin 幀2 超過允許人數
          // （id322 VA 0x42ce32）；Alpha Check 列僅提示【適配】
          if (i === 2) { showTerror(10); return; }
          if (i === 3) { showDialog("tlogin", 2); return; }
          if (i === 1) { toast("Alpha 檢查中…（單機適配）", 1400); return; }
          // S04 歡迎原文 VA 0x44fe78起（單機列對應Alpha【適配】）
          S.welcomeMsg = "歡迎進入 " + ["Alpha","Alpha","Beta","Gamma"][i] + " 坦克決戰區";
          setScreen("login");
        } else S.srvSel = i; },
      { cls: "cellhit" });
  hitBtn("srvUp", 571, 191, 59, 57, "伺服器列表上捲",
    () => { S.srvSel = Math.max(0, (S.srvSel || 0) - 1); },
    { disabled: (S.srvSel || 0) <= 0 });
  hitBtn("srvDn", 573, 344, 57, 57, "伺服器列表下捲",
    () => { S.srvSel = Math.min(3, (S.srvSel || 0) + 1); },
    { disabled: (S.srvSel || 0) >= 3 });
}
function drawServer() {
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  drawFx("server", 0, 0, 0);
  const tick = Math.floor(S.uiTick / 3);
  drawFx("server", 17 + (tick % 27), 54, 304); // 動畫 VA 0x42c8ad
  drawFx("server", 44 + (Math.floor(tick / 2) % 13), 20, 67); // 紅鳥 VA 0x42c8dc
  const big = IMG["tank_big_" + S.selTank];
  if (big && big.complete && big.naturalWidth) ctx.drawImage(big, 316, 265);
  // 單機伺服器列表【適配假資料】：列 y=190+16n、名稱x144、狀態x410
  // T30 列 y190+16n、狀態 %5dms（列色見下 E25 audit54 定案）
  // E25 值：>0正常、-1 Check..、-2 timeout、999 Full（0x42c998）
  const rows = [["單機伺服器（本機）", "    1ms", 1], ["Alpha", "Check..", -1],
                ["Beta", "timeout", -2], ["Gamma", "F u l l", 999]]; // S04 與歡迎字串大小寫一致
  const sel = S.srvSel || 0;
  rows.forEach((r, i) => {
    const y = 190 + 16 * i;
    // E25 色 VA 0x42c998-0x42c9f6（branchless，audit54 推翻 audit53）：
    // 值>0 選取19=(230,207,146)/未選255=(44,68,92)；-1 Check 色10=
    // (104,153,40)；-2 timeout/Full(flag0) 色84=(83,95,108)，皆 server.pal
    const col = r[2] === -1 ? "rgb(104,153,40)"
      : (r[2] === -2 || r[2] >= 999) ? "rgb(83,95,108)"
      : i === sel ? "rgb(230,207,146)" : "rgb(44,68,92)";
    if (i === 0) txt(">", 136, y, { size: 12, color: col, shadow: false }); // E25 >僅已連線列（本機列【適配】）
    txt(r[0], 144, y, { size: 12, color: col, shadow: false });
    txt(r[1], 410, y, { size: 12, color: col, shadow: false });
    // E25 延遲條 x490+6k、y=列y、5x12、條數floor(ms/40)+1、Check0、timeout/full6（0x42cb2b）
    const bars = r[2] === -1 ? 0 : (r[2] === -2 || r[2] >= 999) ? 6 : Math.floor(r[2] / 40) + 1;
    for (let k = 0; k < bars; k++) {
      ctx.fillStyle = ["#3a6ea5","#4a8ac2","#5aa8d8","#7ac2e8","#a8dcf5","#d8f2ff"][k];
      ctx.fillRect(490 + 6 * k, y, 5, 12); // 色塊近似【適配：原字元'2'+k】
    }
  });
  // T31 計數 %2d/%2d 大字 (560,126)+(561,126) 雙畫色255
  txt(" 1/ 4", 560, 126, { size: 13, color: "rgb(44,68,92)", shadow: false });
  txt(" 1/ 4", 561, 126, { size: 13, color: "rgb(44,68,92)", shadow: false });
  // T32 跑馬燈裁切 x127..519,y120..135 色255【內容適配】
  ctx.save(); ctx.beginPath(); ctx.rect(127, 120, 392, 15); ctx.clip();
  const mq = "單機伺服器（本機）— 點列選取、再點同列進入";
  txt(mq, 519 - ((Math.floor(S.uiTick / 3) * 2) % (textW(mq, 12) + 392)), 120, // A06 2px/tick VA 0x42b894
      { size: 12, color: "rgb(44,68,92)", shadow: false });
  ctx.restore();
  { // UF-093..106 狀態off：停用+3/按下+1/hover+2/正常+0（VA 0x40240f）
    const off = id => { const b = UI_BTNS.find(v => v.id === id);
      return !b ? 0 : b.disabled ? 3 : pressBtn === b ? 1 : hoverBtn === b ? 2 : 0; };
    drawFx("server", 1 + off("srvUp"), 571, 191);
    drawFx("server", 5 + off("srvDn"), 573, 344);
    drawFx("server", 9 + off("srvExit"), 572, 452);
    drawFx("server", 13 + off("srvRefresh"), 479, 450);
  }
  drawButtons();
}
function drawLoad() {
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  drawFx("load", 0, 0, 0);
  // 彩色幀左至右揭露：可見寬=步數x4.944（VA 0x41e44e），71步
  const step = Math.min(71, S.loadStep || 0);
  const meta = FX.load && FX.load[1];
  if (meta && IMG.fx_load && IMG.fx_load.complete) {
    const w = Math.min(meta[2], step * 4.94444);
    ctx.drawImage(IMG.fx_load, meta[0], meta[1], w, meta[3],
                  163 + meta[4], 85 + meta[5], w, meta[3]);
  }
  // T33 左對齊 (330,463) 小字；原版色0=洋紅疑透明鍵【待證據】，暫白明標
  txt("Fortress2 Blue Version 392", 330, 463,
      { size: 12, color: "#ffffff", shadow: false });
}
function setScreen(name) {
  // v26 適配：上一畫面 toast 不帶到下一畫面（如戰鬥訊息壓結算）
  if (typeof toastEl !== "undefined" && toastEl) {
    clearTimeout(toastEl._t); toastEl.style.opacity = 0;
  }
  S.screen = name;
  if (name !== "battle") { stopBattleLoopSfx(); restoreStagePalette(); }
  if (name !== "logo") {
    // D53-06 手勢補播【適配】：補播後立即跳過時不截斷，讓 logo 音播完
    if (!S._logoKeepSfx) stopSfx("logo.wav");
    S._logoKeepSfx = false;
    S._logoSfxPlayed = false; S._logoSfxT = 0; S._logoSfxReplayed = false;
    S._logoGestureSfx = false; S._logoSfxBlocked = false; }
  S.keys = {}; if (typeof dragCam !== "undefined") dragCam = null;
  S.overlay = null; S.paused = false;
  ui.innerHTML = "";
  UI_BTNS = []; hoverBtn = null; pressBtn = null;
  if (name === "logo") { buildMobilePanel("logo");
    // D53-06 logo ctor 載入後立即播 id50（VA 0x4262ae），stage0 counter==110
    // 再播一次（VA 0x42637b，見 update）；autoplay 未手勢時可能被擋，記旗標待補播
    S._logoSfxPlayed = true; S._logoSfxT = 0; S._logoSfxReplayed = false;
    S._logoGestureSfx = false; S._logoKeepSfx = false;
    S._logoSfxBlocked = !audioGestured;
    playLogoSfx();
  }
  else if (name === "notice") { S.noticeTimer = 0; buildMobilePanel("notice"); }
  else if (name === "server") { S.serverTick = 0; uiServer(); }
  else if (name === "load") { buildMobilePanel("load"); }
  else if (name === "login") uiLogin();
  else if (name === "lobby") uiLobby();
  else if (name === "wait") uiWait();
  else if (name === "chat") uiChat();
  else if (name === "shop") uiShop();
  else if (name === "option") uiOption();
  else if (name === "battle") uiBattle();
  else if (name === "result") uiResult();
  else if (name === "help") uiHelp();
  else if (name === "error") uiError(); // P-03
  if (["login","lobby","chat","option","wait","shop","result","server","load"].includes(name) &&
      !(name === "wait" && S.createDlg) && // E15 建房對話期間底層停用
      !isPortraitCoarse()) // E04 server/load 橫幅補熱區 (169,1,468,60)
    hitBtn("bannerLink", 169, 1, 468, 60, "廣告橫幅（外連）", openBannerUrl,
           { cls: "cellhit", hoverSfx: false, clickSfx: false });
  musicForScreen();
}
// AD-06【適配明標】覆蓋層為適配 UI，原版無工具列/此覆蓋層；overlay 按鈕無音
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
// AD-06【適配明標】confirmOverlay 無音（適配 UI）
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
  "聊天模式（原版）：F7 = 全體聊天、F8 = 隊伍聊天；戰鬥巨集恆全體",
  "發射（原版）：按住空白鍵以原始力度單位蓄力，放開發射；滿力自動發射",
  "道具（原版）：F9–F12 或點 HUD 道具格；每回合限用 1 個，開砲前使用",
  "鏡頭（原版）：Ctrl+C 回到玩家坦克；滑鼠邊緣捲動（Ctrl+M 原版無效）",
  "巨集（原版規格）：Ctrl+F1–F8 顯示巨集（OPTION 畫面編輯），2 秒冷卻",
  "商店（原版）：4 分類直欄，左右箭頭捲動該欄，BUY 購買、SELL 退回",
  "適配保留鍵：A/D/W/S、1/2、C、M、滑鼠/觸控蓄力與拖曳鏡頭（非原版）",
  "回合順序：delay 公式為原版；單機累計排序為適配（原版伺服器排序）",
  "風力/天氣：風力 -35..35 隨機漫步；雪/霧/龍捲風/增幅牆/道具箱事件",
  "勝負：擊毀所有電腦坦克獲勝；掉出地圖或 HP 歸零即出局",
  "聊天指令（原版 /h）：/w ID 查詢、/wb 好友、/wg 結盟、/go 進入遊戲室",
  "聊天指令（原版 /h）：/exlist 隔離名單、/ex 隔離/解除、\"ID 私密對談",
  "註：原版以 /h 顯示指令列表，本頁為單機適配；鍵位/物理/公式多已定案",
];
// v6: notice 表格分欄文案（內容寬 <=310px，DATE 欄標原版/適配）
const NOTICE_ROWS = [
  ["流程", "登入→大廳 JOIN→房間列表→房內選坦克/地圖→START", "適配"],
  ["移動", "← → 或 NumPad4/6，轉向耗一 tick", "原版"],
  ["角度", "↑ ↓ 或 NumPad8/2，每 tick 1°含坡度", "原版"],
  ["武器", "F3 武器1、F4 武器2、F5 跳過回合", "原版"],
  ["聊天", "F7 全體、F8 隊伍；戰鬥巨集恆全體", "原版"],
  ["發射", "按住空白鍵蓄力，放開發射，滿力自動射", "原版"],
  ["道具", "F9–F12 或點 HUD 格，每回合限 1 個", "原版"],
  ["鏡頭", "Ctrl+C 回玩家坦克、邊緣捲動", "原版"],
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
    b.onclick = () => { fn(); // D53-04【適配明標】手機面板以標籤推測 Push3/Push1/Push2（S-01/S-02 比照，非原版逐鈕配對）
      sfx(/^(EXIT|START)\b/.test(label) ? "Push3.wav"
        : cls === "mr-start" ? "Push1.wav" : "Push2.wav", 0.5, { force: true });
      b.blur(); };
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
    row(btn("進入遊戲", () => { ensureAudio(); setScreen("server"); }, "mr-start")); // P48-04 logo直達server VA 0x4265be
  } else if (kind === "notice") {
    title("NOTICE 公告（原版畫面）");
    row(btn("進入遊戲", () => { ensureAudio(); setScreen("server"); }, "mr-start"));
  } else if (kind === "server") {
    title("SELECT SERVER 選擇伺服器（單機）");
    row(btn("進入遊戲", () => { ensureAudio(); setScreen("login"); }, "mr-start"));
  } else if (kind === "load") {
    title("NOW LOADING 載入中…");
  } else if (kind === "login" && S.idChange) {
    title("ID CHANGE");
    const inp = document.createElement("input");
    inp.className = "mr-input"; inp.value = S.playerName;
    inp.setAttribute("aria-label", "新名稱"); // S12 byte截斷（非maxLength字元）
    inp.oninput = () => { if (byteLen(inp.value) > 12) inp.value = clipBytes(inp.value, 12); };
    wrap.appendChild(inp);
    const pw = document.createElement("input");
    pw.className = "mr-input"; pw.type = "password";
    pw.placeholder = "PASSWORD（單機免填）";
    wrap.appendChild(pw);
    row(btn("LOGIN 確定改名", () => {
          if (!inp.value.trim()) { showDialog("tlogin", 3); return; } // P-01
          S.playerName = inp.value.trim();
          store.set("f2_name", S.playerName);
          S.idChange = false; setScreen("login");
        }, "mr-start"),
        btn("EXIT 取消", () => { S.idChange = false; setScreen("login"); }));
  } else if (kind === "login") {
    title("INPUT YOUR ID");
    const inp = document.createElement("input");
    inp.className = "mr-input"; inp.value = S.playerName;
    inp.setAttribute("aria-label", "玩家名稱"); // S12 byte截斷
    inp.oninput = () => { if (byteLen(inp.value) > 12) inp.value = clipBytes(inp.value, 12);
      S.playerName = inp.value.trim() || "玩家"; store.set("f2_name", S.playerName); };
    wrap.appendChild(inp);
    const start = () => loginSequence(inp.value); // D54-10
    row(btn("LOGIN", start, "mr-start"),
        btn("ID CHANGE", () => { S.idChange = true; setScreen("login"); }),
        btn("NEW ID", () => confirmOverlay("重置戰績、金幣與道具？", "重置", () => {
          S.wins = 0; S.losses = 0; S.gold = 999999999; S.inventory = [];
          persist(); toast("已重置"); })));
  } else if (kind === "lobby") {
    title(`${S.playerName}　金幣 ${S.gold}　勝 ${S.wins} / 敗 ${S.losses}`);
    row(btn("JOIN 房間列表", () => { setScreen("wait"); }, "mr-start"));
    row(btn("NOTICE 說明", () => {
          S.lobbyPanel = S.lobbyPanel === "notice" ? null : "notice"; setScreen("lobby"); }),
        btn("RANKING 戰績", () => {
          S.lobbyPanel = S.lobbyPanel === "ranking" ? null : "ranking"; setScreen("lobby"); }));
    row(btn("OPTION 設定", () => setScreen("option")),
        btn("EXIT 登入", () => setScreen("login")));
  } else if (kind === "wait") {
    title(`${S.warTitle || "單機房間"}（${S.cpuCount + 1} 人／容量 ${S.roomCap || 8}）`);
    row(btn("CREATE 建立房間", () => createRoomEnter(), "mr-start"));
    row(btn("WAIT ROOM 進入房間", () => tryEnterRoom()));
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
      const r = btn(`${it.name}　${it.price}　${it.shopDesc}`, () => { // P48-07 原文
        if (S.inventory.length >= 4) { showDialog("tshop", 0); return; }
        if (S.gold < it.price) { showDialog("tshop", 1); return; }
        S.gold -= it.price; S.inventory.push(it.id);
        persist(); setScreen("shop");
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
          S.inventory.splice(i, 1); persist(); setScreen("shop");
        }, "mr-row")));
      wrap.appendChild(inv);
    }
    row(btn("EXIT 返回", () => setScreen(S.shopFrom || "wait"), "mr-start")).classList.add("mr-sticky");
  } else if (kind === "option") {
    title("OPTION 設定");
    row(btn(`音樂 ${S.musicOn ? "開" : "關"}`, () => {
          ensureAudio(); toggleMusic(); setScreen("option"); }),
        btn(`音效 ${S.soundOn ? "開" : "關"}`, () => {
          S.soundOn = !S.soundOn; /* AU-09 原版只寫旗標不停止已播聲音 VA 0x426e83 */
          persist(); refreshBar(); setScreen("option");
          }),
        btn(`隊伍色 ${S.teamColor ? "開" : "關"}`, () => {
          S.teamColor = !S.teamColor; persist(); setScreen("option"); }));
    const tmp = optionSnapshot(); // F07 手機欄位同暫存、EXIT 才寫回
    const wt = document.createElement("input");
    wt.className = "mr-input"; wt.value = tmp.warTitle || "";
    wt.placeholder = "WAR TITLE 房名"; // S12 byte截斷20
    wt.oninput = () => { if (byteLen(wt.value) > 20) wt.value = clipBytes(wt.value, 20);
      tmp.warTitle = wt.value; };
    wrap.appendChild(wt);
    for (let i = 0; i < 8; i++) {
      const m = document.createElement("input");
      m.className = "mr-input"; m.value = tmp.macros[i] || "";
      m.placeholder = `巨集 Ctrl+F${i + 1}（最多60 bytes）`; // S12
      const idx = i;
      m.oninput = () => { if (byteLen(m.value) > 60) m.value = clipBytes(m.value, 60);
        tmp.macros[idx] = m.value; };
      wrap.appendChild(m);
    }
    row(btn("EXIT 大廳", () => { commitOption(); setScreen("lobby"); },
      "mr-start")).classList.add("mr-sticky");
  } else if (kind === "result") {
    // v26：豎版標題只顯示勝隊，避免長結算文案擠壓/換行
    title(!S.battle ? "結算" : S.battle.winner === "draw" ? "平手"
      : `${"ABCDEFGH"[S.battle.winTeam ?? S.team]} TEAM 勝利`);
    row(btn("START 再來一局", () => startBattle(), "mr-start"));
    row(btn("JOIN 回大廳", () => { setScreen("lobby"); musicForScreen(); }),
        btn("EXIT 回房間", () => setScreen("chat")));
  } else if (kind === "error") {
    title("ERROR 致命錯誤（素材載入失敗）");
    row(btn("EXIT 回登入", () => setScreen("login"), "mr-start"));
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
// D54-10 login 連線狀態字串群接入（原文 VA 0x44fdd0/0x44fd3c/
// 0x44fd98）；單機假登入時序 350ms/步為【適配】。空 ID→tlogin3
// 非登記ID（VA 0x424f58）【適配觸發，P-01】
function loginSequence(rawName) {
  if (S._loginBusy) return;
  const name = String(rawName || "").trim();
  if (!name) { showDialog("tlogin", 3); return; }
  ensureAudio();
  S.playerName = clipBytes(name, 12);
  store.set("f2_name", S.playerName);
  S._loginBusy = true;
  const steps = ["正與遊戲主機連接中 請稍等一下",
                 "已經與遊戲主機連接上了", "祝您今天過的愉快"];
  S.loginStatus = steps[0];
  steps.slice(1).forEach((t, i) =>
    setTimeout(() => { S.loginStatus = t; }, 350 * (i + 1)));
  setTimeout(() => {
    S.loginStatus = null; S._loginBusy = false;
    if (S.screen === "login") setScreen("lobby");
  }, 350 * steps.length);
}
function uiLogin() {
  buildMobilePanel("login");
  // v6.1: ID 輸入欄入幀29底線內（底線絕對 x251-369/y183、ID 標籤
  // y155-164，量測見更新紀錄_v6.1.md）；舊 y162 壓住 ID 標籤
  const inp = fedit("pname", 255, 170, 116, 16, S.playerName, 12, "玩家名稱", // T05 (255,170) max12 VA 0x424375
    v => { S.playerName = v.trim() || "玩家"; store.set("f2_name", S.playerName); });
  inp.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); start(); }
  });
  function start() { loginSequence(inp.value); } // D54-10
  if (S.idChange) {
    inp.style.display = "none";
    // v7: ID CHANGE 原版對話（幀13+14+15=293，見 drawLogin）輸入欄
    // ID 底線絕對 x245-395/y164、PASSWORD 底線 y195、FORTRESS2 ID y225
    // T07 (255,170)max12/(255,201)max8密碼遮罩/(255,232)max8 VA 0x42446b起
    const idInp = fedit("idChangeId", 255, 170, 148, 16, S.playerName, 12,
      "新 ID", () => {});
    fedit("idChangePw", 255, 201, 148, 16, "", 8, "密碼（單機免填）", () => {},
          { password: true });
    const fid = fedit("idChangeFid", 255, 232, 148, 16, S.playerName, 8,
      "FORTRESS2 ID", () => {});
    fid.readOnly = true;
    const done = () => {
      if (!idInp.value.trim()) { showDialog("tlogin", 3); return; } // P-01
      S.playerName = idInp.value.trim();
      store.set("f2_name", S.playerName);
      S.idChange = false; setScreen("login");
    };
    idInp.addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); done(); } });
    // D53-04 改名對話為適配重用：配對保留現行 pair2/pair3 明寫【適配】，
    // 與原 LOGIN pair1/EXIT pair3 不一致（次要，報告未要求改行為）
    bmpBtn("idChangeOk", 214, 400, "login", 5, "LOGIN 確定改名", done, { sfxPair: 2 });
    bmpBtn("idChangeCancel", 360, 400, "login", 1, "EXIT 取消",
      () => { S.idChange = false; setScreen("login"); }, { sfxPair: 3 });
    idInp.focus(); idInp.select();
    return;
  }
  // D53-04 login LOGIN sprite1005 建立 VA 0x42369e pair1、ID CHANGE 1009
  // VA 0x4236c0 pair1、NEW ID 1017 VA 0x4236e8 pair3、EXIT pair3
  bmpBtn("btnStart", 0, 452, "login", 5, "LOGIN 單機開始", start, { sfxPair: 1 });
  bmpBtn("btnIdChange", 91, 452, "login", 9, "ID CHANGE 改名",
    () => { S.idChange = true; setScreen("login"); }, { sfxPair: 1 });
  bmpBtn("btnNewId", 481, 452, "login", 17, "NEW ID 重置戰績",
    () => confirmOverlay("重置戰績、金幣與道具？", "重置", () => {
      S.wins = 0; S.losses = 0; S.gold = 999999999; S.inventory = [];
      persist(); toast("已重置");
    }), { sfxPair: 3 });
  bmpBtn("btnExit", 573, 452, "login", 1, "EXIT 回標題", () => {
    S.logoStep = 0; S.logoTimer = 0; setScreen("logo"); // A13 stage0黑畫面
  }, { sfxPair: 3 });
  if (S.loginRetry) { // retry 對話【適配觸發：S.loginRetry=true 時】
    // D53-04 retry 對話 sprite2001/2005 建立 VA 0x423a8e/0x423ab3 pair1
    hitBtn("retryOk", 236, 277, 64, 22, "RETRY 重試",
      () => { S.loginRetry = false; setScreen("login"); }, { cls: "cellhit", sfxPair: 1 });
    hitBtn("retryCancel", 343, 277, 64, 22, "CANCEL 取消",
      () => { S.loginRetry = false; setScreen("login"); }, { cls: "cellhit", sfxPair: 1 });
  }
}
function isPortraitCoarse() {
  return matchMedia("(pointer: coarse) and (orientation: portrait)").matches;
}
function drawLogin() {
  drawScreenBg("login");
  drawFrame("login", 21 + (Math.floor(S.uiTick / 3) % 8), 75, 243); // A07 每幀1tick VA 0x424a74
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
  // S04 登入狀態原文 VA 0x44fcdc/0x44fd0c/0x44fe94（位置【適配】，原座標待證據）
  if (!S.idChange) {
    txt('如您已加入會員,可以選按下方的"Login"按鈕登入', 320, 404, { size: 12, align: "center" });
    txt('如您未申請 ID 請選擇下方的"NEW ID"按鈕註冊申請', 320, 420, { size: 12, align: "center" });
    txt("本軟體所有的權利皆隸屬於C.C.R公司 MARS 小組所有", 320, 436, { size: 11, align: "center" });
    if (S.loginStatus) txt(S.loginStatus, 320, 388, { size: 12, align: "center", color: "#ffe98a" }); // D54-10
    else if (S.welcomeMsg) txt(S.welcomeMsg, 320, 388, { size: 12, align: "center", color: "#ffe98a" });
  }
  { // P50-04 欄位型 caret 恆顯示 VA 0x406461（counter 無遞增點）
    const ae = document.activeElement;
    if (ae && ae.classList && ae.classList.contains("fedit")) {
      const r = ae.getBoundingClientRect(), st = cv.getBoundingClientRect();
      const fx = (r.left - st.left) / st.width * W, fy = (r.top - st.top) / st.height * H;
      drawFrameRaw("login", 16, fx + 6 * byteLen(ae.value || ""), fy);
    }
  }
  if (S.loginRetry) {
    drawFx("retry", 9, 217, 181); // 對話框 VA 0x424ad6
    // P-04 RETRY sprite2001 (236,277)/CANCEL sprite2005 (343,277)
    // 狀態公式 base+state（VA 0x423a61/0x40240f：0正常/1按下/2hover/
    // 3停用）；幀0 韓文版定案不畫
    const off = id => { const b = UI_BTNS.find(v => v.id === id);
      return !b ? 0 : b.disabled ? 3 : pressBtn === b ? 1
        : hoverBtn === b ? 2 : 0; };
    drawFx("retry", 1 + off("retryOk"), 236, 277);
    drawFx("retry", 5 + off("retryCancel"), 343, 277);
  }
  drawButtons();
}

// ---------------- Lobby ----------------
function uiLobby() {
  buildMobilePanel("lobby");
  // D53-04 lobby 底列 JOIN/NOTICE/RANKING/OPTION pair1、EXIT pair3
  bmpBtn("bWait", 0, 452, "lobby", 1, "JOIN 進入房間列表",
    () => { setScreen("wait"); }, { sfxPair: 1 });
  bmpBtn("bNotice", 91, 452, "lobby", 9, "NOTICE 公告/說明",
    () => { S.lobbyPanel = S.lobbyPanel === "notice" ? null : "notice"; setScreen("lobby"); }, { sfxPair: 1 });
  bmpBtn("bRanking", 183, 452, "lobby", 13, "RANKING 戰績",
    () => { S.lobbyPanel = S.lobbyPanel === "ranking" ? null : "ranking"; setScreen("lobby"); }, { sfxPair: 1 });
  bmpBtn("bOption", 481, 452, "lobby", 17, "OPTION 設定",
    () => setScreen("option"), { sfxPair: 1 });
  bmpBtn("btnExit", 572, 452, "lobby", 5, "EXIT 回登入",
    () => setScreen("login"), { sfxPair: 3 });
  // VA 0x41ec80 起子功能鈕；單機功能【適配】，座標/幀照原版
  const scrollBtns = () => { // 捲軸六鈕 id10/15/11/12/13/14
    [[39,109],[59,144],[43,217],[47,247],[51,325],[55,353]].forEach(([f,y],i) =>
      bmpBtn("panelScroll" + i, 552, y, "lobby", f, "捲動（單機一頁）",
        () => {} /* P48-13 單頁無動作 */));
  };
  if (S.lobbyPanel === "notice") {
    // D53-04 lobby 面板 QUIT sprite1022 建立 VA 0x41edf9 pair3；
    // noticePrev sprite1026 VA 0x41ee19 pair1；其餘面板鈕 pair2
    bmpBtn("bPanelQuit", 507, 401, "lobby", 22, "QUIT 關閉公告",
      () => { S.lobbyPanel = null; setScreen("lobby"); }, { sfxPair: 3 });
    bmpBtn("noticePrev", 84, 401, "lobby", 26, "上一頁",
      () => {} /* P48-13 單頁無動作 */, { sfxPair: 1 });
    bmpBtn("noticeFind", 170, 401, "lobby", 68, "FIND 搜尋玩家",
      () => { S.lobbyPanel = "find"; setScreen("lobby"); });
    bmpBtn("noticeNext", 291, 401, "lobby", 30, "下一頁",
      () => {} /* P48-13 單頁無動作 */);
    bmpBtn("noticeTop", 350, 399, "lobby", 94, "回頂端",
      () => {} /* P48-13 單頁無動作 */);
    bmpBtn("noticeRank", 395, 401, "lobby", 34, "RANKING 戰績",
      () => { S.lobbyPanel = "ranking"; setScreen("lobby"); });
    scrollBtns();
    // P48-13 揭示板列雙擊選取+載入編輯 VA 0x421f54（內容單機【適配】）
    // E08 熱區與繪製列對齊 y131+18i（原熱區141/列高24逐列漂移）
    const board = hitBtn("boardRows", 37, 131, 478, 18 * Math.min(15, NOTICE_ROWS.length),
      "揭示板列（雙擊選取）", () => {}, { cls: "cellhit" });
    board.el.addEventListener("dblclick", e => {
      const pt = stageXY(e);
      const row = Math.floor((pt.y - 131) / 18);
      if (row >= 0 && row < NOTICE_ROWS.length) {
        S.boardSel = row;
        S.boardEdit = NOTICE_ROWS[row].join(" ");
        toast(`已選取：${S.boardEdit}`, 2200);
      }
    });
  }
  if (S.lobbyPanel === "ranking") {
    bmpBtn("rankFind", 173, 404, "lobby", 68, "FIND 搜尋玩家",
      () => { S.lobbyPanel = "find"; setScreen("lobby"); });
    bmpBtn("rankPrev", 258, 402, "lobby", 64, "上一頁",
      () => {} /* P48-13 單頁無動作 */);
    bmpBtn("rankNext", 337, 402, "lobby", 76, "下一頁",
      () => {} /* P48-13 單頁無動作 */);
    bmpBtn("bPanelQuit", 406, 404, "lobby", 72, "QUIT 關閉戰績",
      () => { S.lobbyPanel = null; setScreen("lobby"); });
    scrollBtns();
  }
  if (S.lobbyPanel === "find") {
    // UF-051..054 欄位底圖三模式（原版互斥子畫面）：0=FIND ID83(250,175)max12
    // 1=NUMBER92(250,155)+ID93(250,199) 2=TITLE82(95,105)max50；FIND鈕循環模式【呈現適配】
    const fm = S.findMode || 0;
    const anchor = fm === 2 ? [95, 105, 380, 50] : fm === 1 ? [250, 199, 150, 12] : [250, 175, 150, 12];
    fedit("findId", anchor[0], anchor[1], anchor[2], 16, S.findQuery || "", anchor[3], "搜尋玩家 ID",
      v => { S.findQuery = v; });
    if (fm === 1) // E10 mode1 雙欄：1092 (250,155) 補建欄位，max【待證據】暫12
      fedit("findId2", 250, 155, 150, 16, S.findQuery2 || "", 12, "搜尋編號",
        v => { S.findQuery2 = v; });
    bmpBtn("findGo", 528, 93, "lobby", 84, "搜尋（切換欄位模式）",
      () => { S.findMode = ((S.findMode || 0) + 1) % 3; setScreen("lobby"); });
    bmpBtn("findQuit", 528, 259, "lobby", 88, "QUIT 關閉搜尋",
      () => { S.lobbyPanel = null; setScreen("lobby"); });
  }
}
// 原版公告表格幀 lobby21（欄位量測 NO x13-68/ID x71-165/
// TITLE x168-486/DATE x489-590，列 y128+18i）；說明共用此面板
function drawNoticePanel() {
  drawFrameRaw("lobby", 21, 5, 72);
  // E06 標題裁切 x18..620/y86..100、左對齊捲動、色255綠
  // （0x422690/0x42045e）。D54-02：捲動只用長文 entry0 VA 0x44f710；
  // 維護標題 entry1「系統正在維護中」VA 0x44f700 為獨立條目，
  // 單機無維護狀態不串接不顯示（更正 audit49 S05 Processing.. 為
  // EN entry1 非 TW）。捲速【待證據】暫2px/tick。
  { const scroll = "為這裡是Fortress2會員專用的佈告欄。為避免別人使用上的不便，請大家注意使用時的禮儀。如果任意撰寫不雅的文字或謠言等內容，將會受到處罰。";
    ctx.save(); ctx.beginPath(); ctx.rect(18, 86, 602, 14); ctx.clip();
    const span = textW(scroll, 12) + 602;
    txt(scroll, 620 - ((Math.floor(S.uiTick / 3) * 2) % span), 86,
        { size: 12, color: "#00ff00", shadow: false });
    ctx.restore(); }
  NOTICE_ROWS.slice(0, 15).forEach((r, i) => { // E07 至多15列 y131+18i
    const y = 131 + 18 * i;
    if (S.boardSel === i) { ctx.fillStyle = "rgba(0,255,0,.18)"; ctx.fillRect(37, y, 478, 16); } // P48-13 選取列【適配呈現】
    // E07 選取色255/未選19依 boardSel（原綁死第0列）；特殊ID前綴強制色4【待證據】
    const o = { size: 12, color: S.boardSel === i ? "#00ff00" : "rgb(230,207,146)", shadow: false };
    txt(String(i + 1).padStart(8, " "), 18, y, o); // %8d x18
    txt(r[0], 80, y, o);
    txt(clipText(r[1], 310, 12), 172, y, o);
    txt(r[2], 491, y, o); // E07 x491欄（語意待證據，內容原版/適配標記【適配】）
    txt(String(i + 1).padStart(4, " "), 598, y, o); // E07 %4d x598（數字內容【適配】）
  });
}
function drawLobby() {
  drawScreenBg("lobby");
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
    // VA 0x4204ef：ranking 面板幀38 (18,75)；欄位 VA 0x422ac0
    drawFrameRaw("lobby", 38, 18, 75);
    const o = { size: 12, color: "#00ff00", shadow: false }; // T10 色255
    txt(`Num   : ${String(1).padStart(6, " ")}`, 43, 97, o);
    txt(`ID   : ${clipText(S.playerName, 160, 12)}`, 180, 97, o);
    { const d = new Date(); // S10 日期格式 VA 0x44fb40（內容本機【適配】）
      const p2 = n => String(n).padStart(2, "0");
      txt(`Date : ${d.getFullYear()}/${p2(d.getMonth()+1)}/${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`, 360, 97, o); }
    // F08 Title 緩衝上限50字 VA 0x422db4（內容【適配】）；Cnt 為
    // u16 VA 0x422bc4，0xffff 為無資料 sentinel 不顯示數字
    txt(clipBytes(`Title : 勝 ${S.wins} 敗 ${S.losses}`, 50), 43, 112, o);
    { const cnt = (S.wins + S.losses) & 0xffff;
      txt(cnt === 0xffff ? "Cnt :       "
        : `Cnt : ${String(cnt).padStart(6, " ")}`, 426, 112, o); }
    // T11 清單列 (36,140+12i) 綠字【內容適配】
    txt(clipText(`${S.playerName}　勝${S.wins} 敗${S.losses} 金幣${S.gold}`, 520, 12), 36, 140, o);
  } else if (S.lobbyPanel === "find") {
    // VA 0x420519：FIND 面板幀63 (142,72)；結果 x VA 0x422984
    drawFrameRaw("lobby", 63, 142, 72);
    const fm = S.findMode || 0;
    const q = (S.findQuery || "").trim();
    // E10 結果列與欄位對話擇一：有查詢字串時只畫結果列，不再壓吉祥物圖
    if (!q) {
      if (fm === 0) drawFrame("lobby", 83, 250, 175); // UF-052 FIND ID吉祥物欄
      else if (fm === 1) { drawFrame("lobby", 93, 250, 199); drawFrame("lobby", 92, 250, 155); } // UF-053/054 雙欄
      else drawFrame("lobby", 82, 95, 105); // UF-051 TITLE欄
    }
    { const ae = document.activeElement; // UF-049 lobby caret80
      if (ae && (ae.id === "findId" || ae.id === "findId2")) { // P50-04 欄位型恆顯
        const ax = fm === 2 ? 95 : 250;
        const ay = ae.id === "findId2" ? 155 : fm === 2 ? 105 : fm === 1 ? 199 : 175;
        drawFrameRaw("lobby", 80, ax + 6 * byteLen(ae.value || ""), ay); } }
    const o = { size: 12, color: "rgb(230,207,146)", shadow: false }; // T12 符合色19
    if (q && S.playerName.includes(q)) { // 本機搜尋【適配】y131、%9d x173、名x276、%12d x404
      txt(String(1).padStart(9, " "), 173, 131, o);
      drawRankExtra(rankByteFromWins(S.wins), 258, 131, 0); // E09 rank無extra (258,y)
      txt(clipText(S.playerName, 120, 12), 276, 131, o);
      // F09 分數適配定義非負，FIND 與 chat 統一夾0（原版 %12d 有號）
      txt(String(Math.max(0, S.wins * 100 - S.losses * 30)).padStart(12, " "), 404, 131, o);
    } else if (q) // E09 未找到色255綠，位置【適配】；S10 VA 0x4541ac
      txt(`${q} 不在本遊戲主機`, 276, 131, { ...o, color: "#00ff00" });
  }
  drawButtons();
}

// IN-16/17 房間聊天【單機適配呈現】：格式 <%-12s> %s（T35 VA 0x44e8e4）、
// Fourword 過濾（chat 0x41b187/wait 0x43299d，與戰鬥巨集不同）
function roomChatPush(text, type) {
  if (!S.roomChat) S.roomChat = [];
  S.roomChat.push({ text, type: type || 0 });
  if (S.roomChat.length > 12) S.roomChat.splice(0, S.roomChat.length - 12);
}
const HELP_CMD_LINES = [ // S03 /h九列原文 VA 0x454274-0x4543d0（「輔註」原文錯字保留）
  "坦克大決戰 的輔註命令列表",
  "    Alt+PrtSc    : 列印申請的內容",
  "    /wg 結盟名稱 : 表示結盟成員們的現在位置。",
  "    /wb          : 查詢正在線上的好友名單",
  "    /w ID        : 查詢這個使用者目前的狀態",
  "    /go          : 進入到您所指定的遊戲室",
  "    /exlist      : 列出隔離名單",
  "    /ex          : 把您所選取的ID談話對象 隔離/解除",
  '    "ID          : 要求對方使用者進行 私密對談.',
];
function exidList() { try { const a = JSON.parse(store.get("f2_exid") || "[]");
  return Array.isArray(a) ? a : []; } catch(e) { return []; } }
function exlistRows(push) { // D54-08 名單列 %-14s VA 0x450dd4，每列5個
  const list = exidList();
  for (let i = 0; i < list.length; i += 5)
    push(list.slice(i, i + 5)
      .map(n => n + " ".repeat(Math.max(0, 14 - byteLen(n)))).join(""));
}
function sendRoomChat(raw, inChatRoom) {
  if (!raw) return;
  // D54-04 chat 房間無斜線指令解析（VA 0x41b734 起：僅 " 私聊與
  // 一般聊天，斜線開頭當一般文字）；私聊回顯 <%-12s> VA 0x44e8e4
  if (inChatRoom) {
    if (raw.startsWith('"')) {
      const mm = raw.slice(1).match(/^(\S+)\s+(.*)$/s);
      if (mm) {
        roomChatPush(`<${padName12(S.playerName)}> ${filterFourword(mm[2])}`, 0);
        return;
      }
    }
    roomChatPush(`<${padName12(S.playerName)}> ${filterFourword(raw)}`, 0);
    return; // D53-02 自送無聲 VA 0x42a7f3
  }
  // wait 指令解析（回應字串原文、內容單機【適配】）
  const push = t => roomChatPush(t, 3);
  let m;
  if (/^\/(h|H|\?)\s*$/.test(raw)) { HELP_CMD_LINES.forEach(push); return; }
  if (/^\/(exlist|EXLIST)\s*$/.test(raw)) {
    push(`總共隔離了 ${exidList().length} 個區域的聊天要求`); // VA 0x454244
    exlistRows(push); return; // D54-08
  }
  if (/^\/(ex|EX)\s*$/.test(raw)) return; // D54-05 無參數無聲 VA 0x433ef7
  if ((m = raw.match(/^\/(ex|EX)\s+(.+)$/))) {
    const name = clipBytes(m[2].trim(), 12);
    const list = exidList(); const at = list.indexOf(name);
    if (at >= 0) list.splice(at, 1); else if (name && list.length < 100) list.push(name);
    store.set("f2_exid", JSON.stringify(list));
    push(`${name} 使用者正在  ${at >= 0 ? "隔離停止" : "隔離"} Alias 聊天中`); return; // VA 0x450af4
  }
  if ((m = raw.match(/^\/(w|W)\s+(.+)$/))) {
    const q = m[2].trim();
    // D54-07 先印尋找列 VA 0x454234；本機裸句 VA 0x454224；
    // 長度門檻訊息屬 /wg 非 /w（移除誤用）
    push(`尋找 ${q} 使用者`);
    if (q === S.playerName) push("在閒置遊戲區");
    else if (/^電腦[1-7]$/.test(q)) push(`${q} 使用者在 1 號的遊戲區`); // VA 0x454178【內容適配】
    else push(`${q} 不在本遊戲主機`); // VA 0x4541ac
    return;
  }
  if (/^\/(wb|WB)\s*$/.test(raw)) {
    S.buddy.filter(Boolean).forEach(n => push(`${n} 在閒置的遊戲室`)); // VA 0x4541dc【名單適配】
    push("好友區已搜尋完畢"); return; // VA 0x4541f8
  }
  if ((m = raw.match(/^\/(wg|WG)\s+(.+)$/))) {
    const q = m[2].trim();
    // D54-06 參數 byte 長須 3-9（VA 0x433596，訊息 VA 0x4541c0）；
    // 成員列 %s 在閒置的遊戲室 VA 0x4541dc 單機無團體資料不列【適配】
    if (byteLen(q) <= 2 || byteLen(q) >= 10) push("所輸入的ID字元太短或太長了");
    else { push(`找尋 ${q}`); push("團體會員區已搜尋完畢"); } // VA 0x4541f0/0x454160
    return;
  }
  if ((m = raw.match(/^\/(go|GO)\s*(\d*)\s*$/))) {
    // D54-05 參數須 1-1000，否則無聲返回 VA 0x433cf9/0x434221
    const n = Number(m[2]);
    if (n >= 1 && n <= 1000) { push(`移至 ${n} 遊戲區`); setScreen("chat"); } // VA 0x454264【內容適配】
    return;
  }
  if (raw.startsWith('"')) {
    const mm = raw.slice(1).match(/^(\S+)\s+(.*)$/s);
    if (mm) roomChatPush(`{${padName12(S.playerName)}} ${filterFourword(mm[2])}`, 0); // D53-02 自送無聲，Chat 僅收到時播 VA 0x42a7f3
    else push("您所使用的命令是錯誤的,請在閒置的遊戲區中用 /h 查看命令列表確認.");
    return;
  }
  // D54-05 未知斜線指令當一般聊天送出 [%-12s] VA 0x43352d
  // （長版無效命令 VA 0x450a78 屬戰鬥指令表，非 wait 回應）
  const text = filterFourword(raw);
  if (raw.startsWith("/"))
    roomChatPush(`[${padName12(S.playerName)}] ${text}`, 0);
  else roomChatPush(`<${padName12(S.playerName)}> ${text}`, 0); // D53-02 自送無聲 VA 0x42a7f3
}
function sendRoomMacro(n) { // 冷卻40tick=2s、空巨集無聲、過濾（IN-16/17）
  const now = performance.now();
  if (now - S.macroAt < 2000) return;
  const text = macroText(n);
  if (!text) return;
  S.macroAt = now;
  roomChatPush(`<${padName12(S.playerName)}> ${filterFourword(text)}`, 0);
}
// ---------------- Wait 房間列表 ----------------
// P-01 t 組對話觸發【適配明標】：素材/幀/座標為原版（對話框
// VA 0x405550 263x124 置中），單機觸發情境為適配對照：
// 建房無標題→tlobby0（VA 0x41f91d）、包廂開設錯誤→twait1
// （VA 0x4350c6）、密碼錯誤→twait2（VA 0x4355e9）、登入 ID
// 問題→tlogin3（VA 0x424f58）。tshop2 伺服器錯誤單機無對應不接。
function createRoomEnter() {
  if (!String(S.warTitle || "").trim()) { showDialog("tlobby", 0); return false; }
  if (S.cpuCount + 1 > (S.roomCap || 8)) { showDialog("twait", 1); return false; }
  S.createDlg = false; S.joinPwDlg = false; S._pwOk = true;
  setScreen("chat"); return true;
}
function tryEnterRoom() {
  if (S.cpuCount + 1 > (S.roomCap || 8)) { showDialog("twait", 1); return false; }
  if (S.roomPassword && !S._pwOk) {
    S.joinPwDlg = true; setScreen("wait"); return false;
  }
  setScreen("chat"); return true;
}
function uiWait() {
  buildMobilePanel("wait");
  const roomBtn = hitBtn("room0", 11, 78, 245, 47, "單機房間 進入（雙擊加入）",
    () => { S.roomSel = true; }, { cls: "cellhit" }); // IN-21 單擊選取、雙擊加入
  roomBtn.el.addEventListener("dblclick", () => tryEnterRoom()); // P-01
  // T17 輸入欄 (20,426)；Enter 送出【單機適配呈現】
  const winp = fedit("waitChat", 20, 426, 560, 16, "", 64, "聊天輸入（Enter 送出）",
    () => {}, { onEnter: () => { sendRoomChat(winp.value); winp.value = ""; } });
  // D53-04 wait SERVER/CREATE/SHOP pair1、WAIT ROOM sprite1016 建立
  // VA 0x42fc23 pair2、EXIT pair3；徽章/捲軸 pair2
  bmpBtn("bServer", 0, 452, "wait", 39, "SERVER 回大廳",
    () => setScreen("lobby"), { sfxPair: 1 });
  bmpBtn("bCreate", 94, 452, "wait", 4, "CREATE 建立單機房",
    () => { S.createDlg = !S.createDlg;
           // F04 建房對話開啟預設容量8、id14 選取態 VA 0x431325
           if (S.createDlg) { S.roomCap = 8; persist(); }
           setScreen("wait"); }, { sfxPair: 1 });
  if (S.createDlg) { // 建房欄位 VA 0x43119c/0x4311c4【適配流程】
    fedit("createTitle", 178, 146, 200, 16, S.warTitle || "", 20, "房名",
      v => { S.warTitle = v; persist(); });
    // E15 建房密碼欄 flag1 遮罩（0x4311c4 sprite1072 max12，逐字* 0x4063eb）
    fedit("createPw", 179, 190, 120, 16, S.roomPassword || "", 12, "密碼（單機免填）",
      v => { S.roomPassword = v; }, { password: true }); // UF-032/067 密碼旗標來源【適配】
    // V53 建立/取消移至容量鈕(220/245/270,215 VA 0x4312d9)左右空位，不再重疊【適配位置：原版無此二文字鈕，Enter確認】
    hitBtn("createOk", 172, 212, 44, 24, "建立房間",
      () => createRoomEnter(), { cls: "cellhit" }); // P-01 無標題/超容量對話
    hitBtn("createCancel", 293, 212, 44, 24, "取消建房",
      () => { S.createDlg = false; setScreen("wait"); }, { cls: "cellhit" });
  }
  if (S.joinPwDlg && !S.createDlg) { // P-01 加入密碼房欄位 VA 0x4345e4【流程適配】
    const pwInp = fedit("joinPw", 190, 175, 140, 16, "", 12, "房間密碼",
      () => {}, { password: true,
        onEnter: () => {
          if (pwInp.value === S.roomPassword) {
            S._pwOk = true; S.joinPwDlg = false; setScreen("chat");
          } else showDialog("twait", 2); // 密碼錯誤 VA 0x4355e9
        } });
    hitBtn("joinOk", 182, 205, 44, 24, "確認密碼",
      () => { if (pwInp.value === S.roomPassword) {
                S._pwOk = true; S.joinPwDlg = false; setScreen("chat");
              } else showDialog("twait", 2); }, { cls: "cellhit" });
    hitBtn("joinCancel", 250, 205, 44, 24, "取消加入",
      () => { S.joinPwDlg = false; setScreen("wait"); }, { cls: "cellhit" });
  }
  bmpBtn("bWaitRoom", 185, 452, "wait", 16, "WAIT ROOM 進入房間",
    () => tryEnterRoom(), { sfxPair: 2 });
  bmpBtn("bShop", 480, 452, "wait", 12, "SHOP 商店",
    () => { S.shopFrom = "wait"; setScreen("shop"); }, { sfxPair: 1 });
  bmpBtn("btnExit", 573, 452, "wait", 8, "EXIT 回大廳",
    () => setScreen("lobby"), { sfxPair: 3 });
  // VA wait init 0x42fb00：捲動/閃電鈕（單機無伺服器列表，點擊僅提示，適配）
  const noop = label => () => toast(label + "（單機無伺服器列表）", 1400);
  bmpBtn("wPageL", 432, 231, "wait", 20, "房間頁上捲", noop("房間頁"));
  bmpBtn("wPageR", 467, 231, "wait", 24, "房間頁下捲", noop("房間頁"));
  bmpBtn("wUserUp", 521, 228, "wait", 44, "使用者列表上捲", noop("使用者列表"));
  bmpBtn("wUserDn", 596, 228, "wait", 48, "使用者列表下捲", noop("使用者列表"));
  // V53 容量鈕4/6/8：原版僅建房對話內建立 id12/13/14 (220/245/270,215) sprite1052/1055/1058
  // VA 0x4312d9/0x4312fd/0x431320，handler設容量[+0x4914]=4/6/8 VA 0x43135d/0x43139f/0x4313e1
  // F04 徽章 handler 只寫容量 [+0x4914]=4/6/8 與按鈕 state
  // （VA 0x43135d/0x43139f/0x4313e1），不改實際人數 cpuCount
  if (S.createDlg) [[52,220,4],[55,245,6],[58,270,8]].forEach(([f,x,cap],i) =>
    bmpBtn("wBadge" + i, x, 215, "wait", f, `房間容量 ${cap} 人`,
      () => { S.badgeSel = i; S.roomCap = cap; persist(); setScreen("wait"); },
      { selected: (S.roomCap || 8) === cap }));
  bmpBtn("wRefresh", 561, 229, "wait", 67, "重新整理使用者列表",
    noop("重新整理使用者列表"));
  bmpBtn("wChatUp", 600, 282, "wait", 31, "聊天上捲", noop("聊天捲動"));
  bmpBtn("wChatDn", 600, 377, "wait", 35, "聊天下捲", noop("聊天捲動"));
  if (S.createDlg || S.joinPwDlg) { // E15 對話開啟停用底層（0x4026e0(...,0) 0x4311f2起）
    // 只留對話內建立/取消/容量鈕；房間格、主鈕、捲動、徽章外控制全停用
    // （disabled 同步繪製停用幀+3、pickBtn 跳過、DOM 不可點/不可聚焦）
    const keep = new Set(["createOk", "createCancel", "wBadge0", "wBadge1", "wBadge2",
                          "joinOk", "joinCancel"]);
    for (const b of UI_BTNS) if (!keep.has(b.id)) {
      b.disabled = true; if (b.el) b.el.disabled = true;
    }
    winp.disabled = true; winp.style.display = "none"; // 聊天欄隨聊天區隱藏
  }
}
function drawWait() {
  drawScreenBg("wait");
  { const big = IMG["tank_big_" + S.selTank]; // E11 tank_big sprite450+type (340,266) 0x431c72 自然尺寸
    if (big && big.complete && big.naturalWidth) ctx.drawImage(big, 340, 266); }
  if (S.roomSel) drawFrameRaw("wait", 1, 11, 78); // E12 選取框僅選取房間時畫
  // v6: 房號置中房號欄 x18-38、房名對齊上條 y82-95、圖示中心對齊上條
  // T13 房號 [%3d] (24,84) 選取紅、房名 (56,84) 色255
  // F02 房號色：選取=2紅、未選=1黃 VA 0x431d99-0x431da6
  txt("[  1]", 24, 84, { size: 12, shadow: false,
        color: S.roomSel ? "#ff0000" : "#ffff00" });
  txt(clipText(S.warTitle || "單機房間", 152, 12), 56, 84,
      { size: 12, color: "#00ff00", shadow: false });
  // UF-057/058 狀態橫條28 WAITING/29 PLAYING/30 FULL VA 0x431e09【觸發適配】
  drawFrameRaw("wait", (S.battle && !S.battle.ended) ? 29
    : (S.cpuCount + 1 >= (S.roomCap || 8) ? 30 : 28), 22, 101);
  // F04 容量圖示 sprite1064+(cap-4)/2 VA 0x431e20，依 roomCap
  drawFrameRaw("wait", 64 + (((S.roomCap || 8) - 4) / 2), 133, 84);
  drawFrameRaw("wait", S.itemsOn ? 61 : 62, 153, 84); // VA 0x431e5c 模式
  drawFrameRaw("wait", S.roomPassword ? 74 : 75, 173, 84); // UF-067 鎖74有密碼/75無 VA 0x431eb3
  // UF-068..072 wait76-80群組橫條原版無引用：v49移除（不再誤繪）
  if (S.roomSel) { // UF-059/066 詳情面板43+選取黃框63 VA 0x431f69/0x4324e8
    drawFrameRaw("wait", 43, 11, 78);
    drawFrameRaw("wait", 63, 11, 78);
    const names = [S.playerName,
      ...Array.from({ length: S.cpuCount }, (_, i) => `電腦${i + 1}`)];
    // E12 詳情玩家列雙欄：名 x44+120*(i%2)、y106+14*floor(i/2)、至多8列，
    // rank x26+120col（extra變體見E05）
    names.slice(0, 8).forEach((n, i) => {
      const col = i % 2, y = 106 + 14 * Math.floor(i / 2);
      drawRankExtra(i === 0 ? rankByteFromWins(S.wins) : 0, 26 + 120 * col, y, 0);
      txt(clipText(n, 72, 12), 44 + 120 * col, y,
          { size: 12, color: "#00ff00", shadow: false });
    });
    txt(clipText(S.warTitle || "單機房間", 150, 12), 56, 84,
        { size: 12, color: "#00ff00", shadow: false });
  }
  const users = [S.playerName,
    ...Array.from({ length: S.cpuCount }, (_, i) => `電腦${i + 1}`)];
  // E13 使用者列 y82+14i 至多10列（人數上限8為CPU數【適配】）、
  // rank x526（extra時520+532見E05）、名x544；F03 自己色48=
  // (211,233,255)、他人色18/255 旗標分（VA 0x43258e，wait!!.pal
  // 量測色18=(239,227,174)、色255=(0,255,0)；旗標語意【待證據】，
  // 單機電腦列取色18 分支【適配明標】，朋友色81 無資料未接）
  users.slice(0, 10).forEach((n, i) => {
    drawRankExtra(i === 0 ? rankByteFromWins(S.wins) : 0, 526, 82 + i * 14, 0);
    txt(clipText(n, 88, 12), 544, 82 + i * 14,
        { size: 12, color: i === 0 ? "rgb(211,233,255)" : "rgb(239,227,174)", shadow: false });
  });
  // v7: 聊天區改原版聊天紀錄式呈現（系統/玩家訊息列）；tank_big 見 E11
  // T16 標題 (20,248) 色255、影 (20,249) 色0
  if (!S.createDlg && !S.joinPwDlg) { // V53 對話開啟不畫聊天區 VA 0x432686（提示被機器人裁切重疊）
  txt("單機頻道", 20, 249, { size: 12, color: "rgb(0,0,59)", shadow: false });
  txt("單機頻道", 20, 248, { size: 12, color: "#00ff00", shadow: false });
  // E14 聊天列 (20,267+15i) 至多10列；逐列顏色byte語意【待證據】，
  // type3系統列暫色4、type0玩家/私訊色255【適配對應明標】
  const waitLines = (S.roomChat && S.roomChat.length) ? S.roomChat.slice(-10)
    : [{ text: "單機頻道", type: 3 },
       { text: `電腦 ${S.cpuCount} 台（${DIFFS[S.difficulty].name}）已待命`, type: 3 },
       { text: `<${padName12(S.playerName)}> CREATE 建立房間，或雙擊房間格進入`, type: 0 }]; // S03 去[系統]前綴
  waitLines.forEach((m, i) =>
    txt(clipText(m.text, 560, 12), 20, 267 + 15 * i,
        { size: 12, shadow: false,
          color: m.type === 3 ? "rgb(217,255,134)" : "#00ff00" }));
  }
  // 徽章改bmpBtn四態（drawButtons繪製）UF-060..065
  { const ae = document.activeElement; // UF-056 wait caret3：聊天欄(20+6*byteLen,426) VA 0x43272a
    if (ae && ae.id === "waitChat" && Math.floor(S.uiTick / 3) % 20 < 10)
      drawFrameRaw("wait", 3, 20 + 6 * byteLen(ae.value || ""), 426);
    else if (ae && ae.classList && ae.classList.contains("fedit")) { // P50-04 欄位型恆顯
      const r = ae.getBoundingClientRect(), st = cv.getBoundingClientRect();
      drawFrameRaw("wait", 3,
        (r.left - st.left) / st.width * W + 6 * byteLen(ae.value || ""),
        (r.top - st.top) / st.height * H);
    } }
  if (S.createDlg) { // UF-056建房欄位：只畫71+72（73為加入密碼房欄位）VA 0x43119c
    drawFrame("wait", 71, 178, 146);
    drawFrame("wait", 72, 179, 190);
    if (S.joinPwDlg) drawFrame("wait", 73, 182, 169); // 加入密碼房欄位 VA 0x4345e4
    txt("建立", 194, 218, { size: 12, bold: true, align: "center" }); // V53 容量鈕左空位
    txt("取消", 315, 218, { size: 12, bold: true, align: "center" }); // V53 容量鈕右空位
  }
  if (S.joinPwDlg && !S.createDlg) { // P-01 密碼欄位幀73 VA 0x4345e4
    drawFrame("wait", 73, 182, 169);
    txt("確認", 204, 211, { size: 12, bold: true, align: "center" });
    txt("取消", 272, 211, { size: 12, bold: true, align: "center" });
  }
  drawButtons();
}

// ---------------- Chat 房間內準備 ----------------
const STAGE_OPTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, -1];
function stageOptLabel(v) { // S09 英文記錄名單獨顯示 VA 0x419e7f（中文名為翻譯【適配】不混排）
  return v === 0 || v === -1 ? "Random Stage" : STAGES[v].name_en;
}
// v11 手機豎版房間介面（適配）：大字卡片式，橫式/桌機維持原版 bitmap
function buildMobileRoom() {
  const wrap = el(`<div id="mobileRoom"></div>`);
  const refresh = () => setScreen("chat");
  const btn = (label, fn, cls) => {
    const b = document.createElement("button");
    b.textContent = label; if (cls) b.className = cls;
    b.onclick = () => { fn(); // D53-04【適配明標】手機面板以標籤推測 Push3/Push1/Push2（S-01/S-02 比照，非原版逐鈕配對）
      sfx(/^(EXIT|START)\b/.test(label) ? "Push3.wav"
        : cls === "mr-start" ? "Push1.wav" : "Push2.wav", 0.5, { force: true });
      b.blur(); };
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
      S.team = idx; persist(); refresh();
    }, idx === S.team ? "sel" : ""));
  }
  wrap.appendChild(teams);
  // 坦克格 1-12 + 隨機
  const tanks = document.createElement("div"); tanks.className = "mr-tanks";
  for (let i = 0; i < 12; i++) {
    const idx = i;
    tanks.appendChild(btn(`${TANKS[idx].name_zh} HP${TANKS[idx].hp} 移${TANKS[idx].move} 角${TANKS[idx].angle_min}-${TANKS[idx].angle_max} 力${TANKS[idx].max_power}`, () => {
      S.selTank = idx + 1; persist(); refresh();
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
    ensureAudio(); startBattle(); }, "mr-start"));
  acts.appendChild(btn("SHOP", () => { S.shopFrom = "chat"; setScreen("shop"); }));
  acts.appendChild(btn("EXIT", () => { S._pwOk = false; setScreen("wait"); }));
  wrap.appendChild(acts);
  ui.appendChild(wrap);
}
function uiChat() {
  buildMobileRoom();
  // IN-17 房內聊天輸入【座標適配：原版欄位座標未追，置玩家列下方】
  const cinp = fedit("roomChat", 14, 306, 330, 14, "", 64, "聊天輸入（Enter 送出）",
    () => {}, { onEnter: () => { sendRoomChat(cinp.value, true); cinp.value = ""; } }); // D54-04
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
      () => { S.team = i; persist(); },
      { selected: false });
  for (let i = 0; i < 12; i++) {
    const c = i % 6, r = Math.floor(i / 6);
    bmpBtn("tank" + (i + 1), 14 + 50 * c, 354 + 48 * r,
      "chat", 26 + 4 * i, "坦克 " + TANKS[i].name_zh,
      () => { S.selTank = i + 1; persist(); },
      { cls: "tankcell", w: 45 });
  }
  bmpBtn("tankRandom", 312, 354, "chat", 22, "隨機坦克",
    () => { S.selTank = 1 + Math.floor(Math.random() * 12); persist(); // 原版隨機池 1-12
            toast("隨機坦克：" + tankDef(S.selTank).name_zh); },
    { cls: "tankcell", w: 45 }); // E19 frame22幀寬45，熱區同寬
  hitBtn("tankInfo", 393, 354, 238, 92, "坦克資訊（點擊循環）",
    () => { S.selTank = S.selTank % 12 + 1; persist(); },
    { cls: "cellhit" });
  const cycleStage = d => {
    let i = STAGE_OPTS.indexOf(S.selStage);
    i = (i + d + STAGE_OPTS.length) % STAGE_OPTS.length;
    S.selStage = STAGE_OPTS[i]; persist();
  };
  bmpBtn("stagePrev", 390, 326, "chat", 18, "上一張地圖", () => cycleStage(-1));
  bmpBtn("stageNext", 615, 326, "chat", 14, "下一張地圖", () => cycleStage(1));
  // v8: 點電腦列右段切換該台隊伍 A-H（同字母同隊，原版隊伍語意）
  for (let i = 0; i < S.cpuCount; i++) {
    const idx = i;
    hitBtn("cpuTeam" + idx, 347, 93 + 29 * (idx + 1), 281, 24,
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
    if (row <= 7) hitBtn(id, 347, 93 + 29 * row, 281, 24, label, fn, { cls: "cellhit" });
    else hitBtn(id, 60 + 130 * (k - (7 - S.cpuCount)), 66, 118, 20, label, fn, { cls: "cellhit" });
  });
  // UF-025..028 READY幀143-146非房主路徑 VA 0x41882e（單機預設房主START；
  // S.isHost=false 時顯示READY切換就緒，新狀態觸發屬【適配】）
  if (S.isHost === false)
    // D53-04 chat READY sprite1143 建立 VA 0x418862 pair2、ITEM 1139
    // VA 0x418940 pair2、START sprite1010 VA 0x41a835 pair1、TITLE/SHOP pair1、EXIT pair3
    bmpBtn("bReady", 0, 452, "chat", 143, "READY 就緒",
      () => { S.ready = !S.ready; }, { selected: !!S.ready, sfxPair: 2 });
  else bmpBtn("bStart", 0, 452, "chat", 10, "START 開始戰鬥",
    () => { // AD-04【適配明標】房間倒數縮短 30 tick（原版 cnt1..199、%10 Turn
      // VA 0x41a12a/0x41a1cf 等比縮放，Turn 於 30/20/10 共 3 聲）；setInterval
      // 50ms 與 uiTick 脫鉤，背景分頁節流會拉長（附註）。倒數吉祥物 VA 0x41a17d
      ensureAudio();
      if (S.countdown != null) return;
      S.countdown = 30;
      const iv = setInterval(() => {
        if (S.screen !== "chat") { clearInterval(iv); S.countdown = null; return; }
        if (S.countdown % 10 === 0) sfx("Turn.wav", 0.4); // S-06 cnt%10 Turn VA 0x41a12a
        if (--S.countdown <= 0) {
          clearInterval(iv); S.countdown = null; startBattle();
        }
      }, 50);
    }, { sfxPair: 1 });
  bmpBtn("bItem", 92, 452, "chat", 139, "ITEM 道具開關",
    () => { S.itemsOn = !S.itemsOn; persist(); }, { sfxPair: 2 }); // 狀態圖示 (470,68) f165/166
  bmpBtn("bTitle", 183, 452, "chat", 171, "TITLE 房名",
    () => {
      S.titleEdit = true;
      const ov = showOverlay(`<div class="terrorbox">
        <div class="terrortitle">CHANGE TITLE</div>
        <div class="terrorbody"><input type="text" id="warTitleInp"
          class="fedit-inline" aria-label="房名"></div>
        <div class="terrorbtns"><button class="sqbtn" id="ovOk">確定</button>
        <button class="sqbtn" id="ovCancel">取消</button></div></div>`);
      const inp = ov.querySelector("#warTitleInp");
      inp.value = S.warTitle || ""; inp.focus(); // S12 byte截斷20
      inp.oninput = () => { if (byteLen(inp.value) > 20) inp.value = clipBytes(inp.value, 20); };
      ov.querySelector("#ovOk").onclick = () => {
        S.warTitle = clipBytes(inp.value.trim(), 20); persist();
        S.titleEdit = false; closeOverlay(); };
      ov.querySelector("#ovCancel").onclick = () => {
        S.titleEdit = false; closeOverlay(); };
    }, { sfxPair: 1 });
  bmpBtn("bShop", 480, 452, "chat", 6, "SHOP 商店",
    () => { S.shopFrom = "chat"; setScreen("shop"); }, { sfxPair: 1 });
  bmpBtn("btnExit", 572, 452, "chat", 2, "EXIT 回房間列表",
    () => { S._pwOk = false; setScreen("wait"); }, { sfxPair: 3 }); // P-01 再入需密碼
}
function drawChat() {
  drawScreenBg("chat");
  // VA 0x41a068：人數圖示(450,68)、道具開關(470,68) f165開/f166關、
  // 鎖(490,68) f167/f168、房名 x520
  drawFrameRaw("chat", 162 + (((S.roomCap || 8) - 4) / 2), 450, 68); // F04 依 roomCap VA 0x41a018
  drawFrameRaw("chat", S.itemsOn ? 165 : 166, 470, 68);
  drawFrameRaw("chat", S.roomPassword ? 167 : 168, 490, 68); // UF-032 鎖167/168 VA 0x41a098
  txt(clipText(S.warTitle || "單機房間", 100, 12), 520, 71,
      { size: 12, bold: true }); // VA 0x41a0b6
  // T20 房號 %3d (14,71)、房名 (44,71) 色255
  txt("  1", 14, 71, { size: 12, color: "#00ff00", shadow: false });
  txt(clipText(S.warTitle || "單機房間", 200, 12), 44, 71,
      { size: 12, color: "#00ff00", shadow: false });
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
    const y = 93 + 29 * i; // VA 0x419930
    // F01 房主列 MASTER 幀193 與 READY 互斥 VA 0x4199d9-0x419a44：
    // 房主只畫193、非房主依 ready 畫195/194 閃爍（電腦視為就緒【適配】）
    if (i === 0 && S.isHost !== false) drawFrameRaw("chat", 193, 38, y - 2);
    else if (i > 0 || S.ready) drawFrameRaw("chat", 195, 43, y);
    else if (Math.floor(S.uiTick / 3) % 20 < 10) drawFrameRaw("chat", 194, 43, y);
    if (r.tank && r.tank <= 12) drawFrameRaw("chat", 147 + r.tank, 10, y);
    else if (r.tank === 13) drawFrameRaw("chat", 147, 10, y);
    // T18 名 (88,y) 隊伍色、影 (89,y) 色0=(0,103,0)；rank無extra (66,y) E05
    drawRankExtra(i === 0 ? rankByteFromWins(S.wins) : 0, 66, y, 0);
    txt(clipText(r.name, 72, 12), 89, y, { size: 12, color: "rgb(0,103,0)", shadow: false });
    txt(clipText(r.name, 72, 12), 88, y, { size: 12, color: TEAM_COLORS[r.team], shadow: false });
    // E16 狀態 x168 依原版狀態色：store色1黃/gaming色2紅/result色3藍
    // （0x419b28）、適配標題色4；S11 字串【觸發適配】。D54-09：
    // Now gaming VA 0x44e8b8 單機無指派路徑（戰鬥中不在 chat 畫面），
    // 色對應保留為死分支明標，不宣稱三種狀態都已接
    const status = i === 0 && S.roomStatus ? S.roomStatus : r.status;
    txt(status, 168, y, { size: 12, shadow: false,
      color: status === "In the store" ? "#ffff00"
        : status === "Now gaming" ? "#ff0000"
        : status === "In the result" ? "#0000ff" : "rgb(217,255,134)" });
    drawFrameRaw("chat", 106 + r.team, 58 + 72 * r.team, y + 14);
    // E17 每有人列畫分數 %8d 數字幀127+digit x559+8k y+6（0x419930）；
    // CPU分數值0【適配明標】
    drawDigits("chat", 127, // T22 %8d pad8
      i === 0 ? Math.max(0, S.wins * 100 - S.losses * 30) : 0, 559, y + 6, 8, 8);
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
    txt(label, 515, 330, { size: sz, bold: true, align: "center" }); // T21/ST-03 中心x515
  }
  // 坦克資訊面板 f114 隨機 / f115-126 id1-12；id13 無面板（適配文字）
  // 標籤量測（ui_chat.png f114-126 全幀一致，見 decompile_v4_ui.md）：
  // 面板相對座標標籤 x88-134、7 列 y15-19 起步進 8px（高 5px）。
  // 面板繪於 (393,354)，故標籤絕對 x481-527、列頂 y369+8i。
  // 數值放標籤右側 x535（相對 142，與最寬標籤 FIRE RANGE 右緣
  // 相對 134 間隔 8px），列步進同標籤 8px，10px 字對齊列頂。
  if (S.selTank <= 12) {
    drawFrameRaw("chat", 114 + S.selTank, 393, 354); // VA 0x419ed1
    const t = tankDef(S.selTank), shots = WEAPON_SHOTS[t.id] || [1, 1];
    // W30/P47-02 原版面板無數值、只有能力條（下）；數值疊加移除
    // SPECIAL 列（相對 y63-67）無對應數值資料，不冒充填值；
    // HP/力度改放面板右下空白區（相對 y73 起，標籤與坦克名下方），
    // x490 避開坦克名（相對 x<=80）與 SPECIAL 標籤（相對 x87-120）。
    txt(clipText(`HP ${t.hp} 力度 ${t.max_power} ${["","武器2附火","武器2中毒","大範圍","三連發","武器2毒雲","穿透/追蹤","多連發","三連發","武器2地雷160x2","武器2衛星","雪天強化/固定","低血強化"][t.id]||""}`, 92, 10), 534, 427,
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
  // ST-03 幀188-191 為坦克 SPECIAL 圖示 (540+12i,420) VA 0x419f63：
  // mask=坦克記錄 byte+0x60（mgr+0x4a0）=tail3[0]，bit8/4/2/1 控制
  { const mask = (tankDef(S.selTank).tail3 || [0])[0];
    [8, 4, 2, 1].forEach((bit, i) => {
      if (mask & bit) drawFrame("chat", 188 + i, 540 + 12 * i, 420);
    }); }
  // P47-02 能力條 x530 y372+8i 兩列高（色36/39 chat pal）VA 0x419f09；
  // 長度：防禦/移動/力度 x4/5、武器攻擊/5、角度範圍；緩動 cur+=trunc((t-cur)/8)
  if (S.selTank <= 12) {
    const t = tankDef(S.selTank);
    const targets = [Math.trunc(t.defense * 4 / 5), Math.trunc(t.move * 4 / 5),
      Math.trunc(t.weapon1_attack / 5), Math.trunc(t.weapon2_attack / 5),
      t.angle_max - t.angle_min, Math.trunc(t.max_power * 4 / 5)];
    if (!S._abilityCur) S._abilityCur = [0,0,0,0,0,0];
    if (S.uiTick % 3 < 1) targets.forEach((tg, i) => {
      const d = tg - S._abilityCur[i];
      if (d) S._abilityCur[i] += Math.trunc(d / 8) || Math.sign(d);
    });
    S._abilityCur.forEach((len, i) => {
      const y = 372 + 8 * i;
      ctx.fillStyle = "rgb(252,74,60)"; ctx.fillRect(530, y - 1, Math.max(0, len), 1);
      ctx.fillStyle = "rgb(174,29,0)"; ctx.fillRect(530, y, Math.max(0, len), 1);
    });
  }
  // 房內聊天列【適配位置】與輸入欄上方
  if (S.roomChat && S.roomChat.length)
    txtLines(S.roomChat.slice(-3).map(m => clipText(m.text, 330, 12)),
             14, 262, 15, { size: 12, color: "#00ff00", shadow: false });
  // E18 CHANGE TITLE 現行置中 DOM overlay【適配明標】；原版欄位
  // sprite1192 (255,110) max20（0x4194a7）與 caret 公式解讀【待證據】，
  // 不再畫誤導的 frame192（實際圖面壓橫幅）與不對齊 caret。
  if (S.countdown != null && S.countdown < 10) // AD-04/P50-03【適配】吉祥物僅 countdown<10、每5tick換幀（原版 cnt1..199 顯示等比縮放）VA 0x41a0e6
    drawFrame("chat", 169 + (Math.floor(S.countdown / 5) % 2), 100, 400);
  drawButtons();
}

// ---------------- Shop ----------------
function shopItemAt(col, row) {
  const g = SHOP_GROUPS[col][1];
  return g[(S.shopScroll[col] + row) % g.length];
}
function uiShop() {
  S.shopTouched = false; // S06 進商店先招呼
  if (S.shopKind === "inv" && S.inventory[S.shopInvSel] == null) S.shopKind = "shop";
  buildMobilePanel("shop");
  // D53-05 商店格非按鈕：滑鼠移動選取即變更並播 Select2（VA 0x4302f2）、
  // 單擊無 Push、雙擊格確認播 Push2 一次（VA 0x430e29/0x43466f，封包 0x4012 前）；
  // BUY 鈕 click Push1 為不同路徑（VA 0x42df91）。觸控/鍵盤單擊選取屬適配、無 Push
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 3; r++) {
      const cell = hitBtn(`shopcell_${c}_${r}`, 63 + 103 * c, 88 + 84 * r, 79, 73,
        `道具格 分類${c + 1} 第${r + 1}件（雙擊購買）`,
        () => { S.shopSel = shopItemAt(c, r); S.shopKind = "shop"; S.shopTouched = true; },
        { cls: "shopcell cellhit", hoverSfx: false, clickSfx: false,
          onHover: () => {
            const id = shopItemAt(c, r);
            if (S.shopKind !== "shop" || S.shopSel !== id) {
              S.shopSel = id; S.shopKind = "shop"; S.shopTouched = true;
              sfx("Select2.wav", 0.35, { force: true });
            }
          } });
      // IN-15 雙擊上半格=BUY id2 VA 0x42f219（下半 SELL 對已配備格見下）
      cell.el.addEventListener("dblclick", e => {
        const pt = stageXY(e);
        S.shopSel = shopItemAt(c, r); S.shopKind = "shop"; S.shopTouched = true; // F05
        const buy = UI_BTNS.find(b => b.id === "bBuy");
        if (pt.y < 88 + 84 * r + 37 && buy && buy.action) {
          sfx("Push2.wav", 0.5, { force: true }); // D53-05 雙擊確認僅一次
          buy.action();
        }
      });
    }
    // F06 捲動 handler 只改捲動偏移 mod 件數 VA 0x42ee05，
    // 不改選取 id/價格/說明
    bmpBtn(`arrowL_${c}`, [63,166,269,372][c], 333, "shop", 49,
      `分類${c + 1} 上捲`,
      () => { const n = SHOP_GROUPS[c][1].length;
              S.shopScroll[c] = (S.shopScroll[c] - 1 + n) % n; });
    bmpBtn(`arrowR_${c}`, [115,219,321,424][c], 333, "shop", 13,
      `分類${c + 1} 下捲`,
      () => { const n = SHOP_GROUPS[c][1].length;
              S.shopScroll[c] = (S.shopScroll[c] + 1) % n; });
  }
  for (let i = 0; i < 4; i++) {
    const invBtn = hitBtn(`inv_${i}`, [231, 291, 351, 411][i], 384, 54, 49, `已配備格 ${i + 1}（雙擊退回）`,
      () => { if (S.inventory[i] != null) {
                S.shopKind = "inv"; S.shopInvSel = i; S.shopTouched = true;
                S.shopSel = S.inventory[i]; } },
      { cls: "cellhit", hoverSfx: false, clickSfx: false, // D53-05 同商店格
        onHover: () => {
          if (S.inventory[i] == null) return;
          if (S.shopKind !== "inv" || S.shopInvSel !== i) {
            S.shopKind = "inv"; S.shopInvSel = i; S.shopTouched = true;
            S.shopSel = S.inventory[i];
            sfx("Select2.wav", 0.35, { force: true });
          }
        } });
    invBtn.el.addEventListener("dblclick", () => { // IN-15 雙擊下半=SELL id3
      if (S.inventory[i] == null) return;
      S.shopKind = "inv"; S.shopInvSel = i; S.shopSel = S.inventory[i];
      const sell = UI_BTNS.find(b => b.id === "bSell");
      if (sell && sell.action) {
        sfx("Push2.wav", 0.5, { force: true }); // D53-05 雙擊確認僅一次
        sell.action();
      }
    });
  }
  bmpBtn("bBuy", 0, 452, "shop", 5, "BUY 購買", () => {
    const it = ITEM_DEFS[S.shopSel];
    if (!S.shopTouched || S.shopKind !== "shop") return; // F05 未選取不買
    if (S.inventory.length >= 4) { showDialog("tshop", 0); return; }
    if (S.gold < it.price) { showDialog("tshop", 1); return; }
    // P-01 tshop 幀2 伺服器錯誤（VA 0x42f59b）單機無對應，不接明標
    S.gold -= it.price; S.inventory.push(it.id);
    persist();
  }, { disabled: false, sfxPair: 1 }); // D53-04 BUY sprite1005 建立 VA 0x42df91 pair1
  bmpBtn("bSell", 90, 452, "shop", 9, "SELL 退回", () => {
    if (S.shopKind !== "inv") return;
    const id = S.inventory[S.shopInvSel];
    if (id == null) return;
    S.gold = Math.min(999999999, S.gold + ITEM_DEFS[id].price);
    S.inventory.splice(S.shopInvSel, 1);
    S.shopKind = "shop"; persist();
  }, { sfxPair: 1 }); // D53-04 SELL sprite1009 建立 VA 0x42dfb3 pair1
  bmpBtn("bBack", 572, 452, "shop", 1, "EXIT 返回", () => {
    S.roomStatus = "In the store"; // S11 VA 0x44e8c4【觸發適配】
    setScreen(S.shopFrom || "wait");
    setTimeout(() => { if (S.roomStatus === "In the store") S.roomStatus = null; }, 4000);
  }, { sfxPair: 3 }); // D53-04 shop EXIT pair3
}
function drawDigits(sheet, base, value, x, y, step, pad) {
  // F10 原版固定字數迴圈（result 6/chat 8/shop 10），超寬只畫前
  // pad 字（含前導空格位）VA 0x42aea6 起，不向右溢出欄位
  const s = String(Math.max(0, Math.floor(value))).padStart(pad, " ").slice(0, pad);
  [...s].forEach((ch, i) => {
    if (ch !== " ") drawFrame(sheet, base + (+ch), x + i * step, y);
  });
}
function drawShop() {
  drawScreenBg("shop");
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 3; r++) {
      const id = shopItemAt(c, r);
      const im = IMG["item_" + id];
      if (im && im.complete && im.naturalWidth)
        ctx.drawImage(im, 63 + 103 * c, 88 + 84 * r, 79, 73);
      // F05 初始選取 -1 VA 0x42e639：未觸碰無選取框
      if (S.shopTouched && S.shopKind === "shop" && id === S.shopSel)
        drawFrameRaw("shop", 17, 62 + 103 * c, 87 + 84 * r);
    }
  }
  S.inventory.forEach((id, i) => {
    // v46: 原版已配備格 x=231/291/351/411、y=384（VA 0x42f024 迴圈，步進60）
    drawFrameRaw("sitem", id, [231, 291, 351, 411][i], 384);
    if (S.shopTouched && S.shopKind === "inv" && S.shopInvSel === i) // F05
      drawFrameRaw("shop", 18, [230, 290, 350, 410][i], 383);
  });
  drawDigits("shop", 19, S.gold, 38, 407, 8, 10); // 金幣base19 VA 0x42f163
  // UF-073..092 價格數字：商店選取base29／已配備base39 VA 0x42f0e1；
  // F05 價格值 -1 整欄不畫 VA 0x42f0b1，未選取價格欄空白
  if (S.shopTouched)
    drawDigits("shop", S.shopKind === "shop" ? 29 : 39,
               ITEM_DEFS[S.shopSel].price, 128, 407, 8, 10);
  const it = ITEM_DEFS[S.shopSel];
  // S06 未選/初始顯示招呼原文 VA 0x451b38；E20 說明無物品名行
  // （0x42f181），移除重構短名行回復 y=229-8n（原多一行全段上移8px）
  const lines = S.shopTouched
    ? wrapShopDesc(it.shopDesc || it.desc)
    : wrapShopDesc("我可以幫上 什麼忙嗎?");
  const y0 = 229 - 8 * lines.length; // T25 首列 y=229-8n、中心 x548（E03 byte置中）
  lines.forEach((s, i) =>
    txt(s, 548, y0 + i * 16,
        { size: 12, align: "center", color: "#000000", shadow: false })); // 色87黑
  for (const b of UI_BTNS) {
    if (b.id === "bBuy") b.disabled = !S.shopTouched || S.shopKind !== "shop"; // F05
    if (b.id === "bSell") b.disabled = S.shopKind !== "inv";
    if (b.el) b.el.disabled = !!b.disabled;
  }
  drawButtons();
}
function wrapShopDesc(s) {
  // E21 原版說明預切行 stride19 bytes、每行至多約18 bytes（0x42f181）；
  // 以 Big5 byte 長<=18 換行並保留原空格，不用比例寬度估算
  const lines = []; let cur = "";
  const pushLong = w => { // 無空格長段硬切18 bytes
    while (byteLen(w) > 18) { const part = clipBytes(w, 18); lines.push(part); w = w.slice(part.length); }
    return w;
  };
  for (const tok of String(s).split(/( +)/)) { // 空格 token 原樣保留
    if (!tok) continue;
    if (/^ +$/.test(tok)) { if (cur && byteLen(cur + tok) <= 18) cur += tok; continue; }
    const cand = cur + tok;
    if (cur.trim() && byteLen(cand) > 18) { lines.push(cur.trimEnd()); cur = pushLong(tok); }
    else cur = byteLen(cand) > 18 ? pushLong(cand.trimStart()) : cand;
  }
  if (cur.trim()) lines.push(cur.trimEnd());
  return lines.length ? lines : [""];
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
// F07 option 欄位暫存：進畫面快照、oninput 只寫暫存；EXIT 與末欄
// Enter/Tab 越界（事件 0x1000001 VA 0x426c0a）才寫回 S+persist；
// Esc（0x1000002 VA 0x426bed）丟棄編輯回 lobby。開關鈕即時生效。
let optionTemp = null;
function optionSnapshot() {
  if (!optionTemp) optionTemp = { warTitle: S.warTitle || "",
    macros: [...S.macros], buddy: [...S.buddy] };
  return optionTemp;
}
function commitOption() {
  if (optionTemp) {
    S.warTitle = optionTemp.warTitle;
    S.macros = [...optionTemp.macros];
    S.buddy = [...optionTemp.buddy];
    optionTemp = null;
  }
  persist();
}
function discardOption() { optionTemp = null; }
function uiOption() {
  const tmp = optionSnapshot();
  buildMobilePanel("option");
  const onExit = kind => {
    if (kind === "esc") discardOption(); else commitOption();
    setScreen("lobby");
  };
  fedit("warTitle", 68, 120, 522, 15, tmp.warTitle, 20, "WAR TITLE 房名",
    v => { tmp.warTitle = v; }, { onExit });
  for (let i = 0; i < 8; i++)
    fedit("macro" + i, 137, 177 + 16 * i, 451, 14, tmp.macros[i] || "", 60,
      `巨集 Ctrl+F${i + 1}`, v => { tmp.macros[i] = v; }, { onExit });
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 5; c++) {
      const i = r * 5 + c;
      fedit("buddy" + i, 73 + 104 * c, 347 + 16 * r, 90, 14,
        tmp.buddy[i] || "", 12, `BUDDY ${i + 1}`,
        v => { tmp.buddy[i] = v; }, { onExit });
    }
  bmpBtn("optAuto", 71, 430, "option", 17, "AUTO SERVER",
    () => { S.autoServer = !S.autoServer; persist(); }); // IN-08 VA 0x426dca
  // E22 勾選圈 sprite1016 21x21 為指示圖非按鈕，移除22x22圈熱區
  bmpBtn("optTeam", 230, 432, "option", 21, "TEAM COLOR",
    () => { S.teamColor = !S.teamColor; persist(); });
  bmpBtn("optMusic", 388, 430, "option", 25, "MUSIC 音樂開關",
    () => { ensureAudio(); toggleMusic(); });
  bmpBtn("optEffect", 491, 430, "option", 29, "EFFECT 音效開關",
    () => { S.soundOn = !S.soundOn; /* AU-09 原版只寫旗標不停止已播聲音 VA 0x426e83 */
            persist(); refreshBar();
            });
  // D53-04 option 開關鈕 pair2、EXIT pair3
  bmpBtn("bBack", 572, 452, "option", 10, "EXIT 回大廳",
    () => { commitOption(); setScreen("lobby"); }, { sfxPair: 3 }); // F07 EXIT 寫回 VA 0x426cf4
}
function drawOption() {
  drawScreenBg("option");
  drawFrameRaw("option", 9, 61, 117); // 欄位(68,120)+ox/oy(-7,-3)
  for (let i = 0; i < 8; i++) drawFrameRaw("option", 1 + i, 66, 176 + 16 * i);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 5; c++)
      drawFrameRaw("option", 15, 72 + 104 * c, 346 + 16 * r); // c4=488
  // E23 TV幀 1033+(counter/3)%3 每幀停留3 ticks（0x426f30）；uiTick/3=tick
  drawFrameRaw("option", 33 + (Math.floor(S.uiTick / 9) % 3), 7, 59);
  if (isPortraitCoarse()) {
    const tmp = optionTemp || S; // F07 暫存顯示
    txt(clipText(tmp.warTitle || "", 516, 12), 70, 120, { size: 12 });
    tmp.macros.forEach((m, i) => {
      if (m) txt(clipText(m, 444, 11), 139, 177 + 16 * i, { size: 11 });
    });
  }
  if (S.autoServer) drawFrameRaw("option", 16, 49, 431); // IN-08 勾選 (49,431)
  if (S.teamColor) drawFrameRaw("option", 16, 208, 431);
  if (S.musicOn) drawFrameRaw("option", 16, 366, 431);
  if (S.soundOn) drawFrameRaw("option", 16, 469, 431);
  { // caret 幀14（2x12）於焦點欄位文字尾
    const ae = document.activeElement;
    if (ae && ae.classList && ae.classList.contains("fedit")) { // P49-03 caret恆顯示不閃爍 VA 0x406461
      const r = ae.getBoundingClientRect(), st = cv.getBoundingClientRect();
      const cx = (r.left - st.left) / st.width * W + 6 * byteLen(ae.value || ""); // E02 caret x+6*byteLen
      const cy = (r.top - st.top) / st.height * H;
      drawFrameRaw("option", 14, cx, cy);
    }
  }
  drawButtons();
}

// ---------------- Help（適配：error 底圖） ----------------
function uiHelp() {
  buildMobilePanel("help");
  bmpBtn("bBack", 572, 450, "lobby", 5, "EXIT 返回",
    () => setScreen(S.helpFrom || "login"), { sfxPair: 3 });
  // 底圖烘焙 JOIN/NOTICE/RANKING/OPTION 補命中（回大廳對應面板）；D53-04 同 lobby 底列 pair1
  bmpBtn("hJoin", 0, 452, "lobby", 1, "JOIN", () => setScreen("wait"), { sfxPair: 1 });
  bmpBtn("hNotice", 91, 452, "lobby", 9, "NOTICE", () => { S.lobbyPanel="notice"; setScreen("lobby"); }, { sfxPair: 1 });
  bmpBtn("hRank", 183, 452, "lobby", 13, "RANKING", () => { S.lobbyPanel="ranking"; setScreen("lobby"); }, { sfxPair: 1 });
  bmpBtn("hOpt", 481, 452, "lobby", 17, "OPTION", () => setScreen("option"), { sfxPair: 1 });
}
function drawHelp() {
  // v7: 說明改原版公告表格面板（lobby 底圖+幀21），不再用
  // error 底圖+現代文字頁；內容仍為適配說明，DATE 欄標原版/適配
  drawScreenBg("lobby");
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
  if (musicAudio) musicAudio.volume = 0.25; // AD-03/AD-06【適配】暫停 overlay duck 0.25、closeOverlay 還原 0.85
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
  // AD-08【適配明標】bAgain/bLobby 為適配鈕，配對不在原版證據範圍，保留現行明寫
  bmpBtn("bAgain", 0, 452, "chat", 10, "START 再來一局", () => startBattle(), { sfxPair: 3 });
  bmpBtn("bLobby", 92, 452, "lobby", 1, "JOIN 回大廳",
    () => { setScreen("lobby"); musicForScreen(); }, { sfxPair: 1 });
  bmpBtn("bBack", 572, 452, "result", 2, "EXIT 回房間", () => {
    S.roomStatus = "In the result"; // S11 VA 0x44e8a8【觸發適配】
    setScreen("chat");
    setTimeout(() => { if (S.roomStatus === "In the result") S.roomStatus = null; }, 4000);
  }, { sfxPair: 3 }); // D53-04 result EXIT pair3
}
function drawResult() {
  const b = S.battle;
  const win = b && b.winner === "player";
  const draw = b && b.winner === "draw";
  drawScreenBg("result");
  const winTank = b ? b.tanks.find(t => t.alive && t.team === b.winTeam) : null;
  const winTeam = b && b.winTeam != null ? b.winTeam
    : win ? S.team : (winTank ? winTank.team : (S.team + 1) % 8);
  if (!draw) drawFrame("result", 43 + winTeam, 339, 118);
  if (draw) txt("平手", 339, 104, { size: 28, bold: true, align: "center" });
  if (b) {
    b.tanks.forEach((t, i) => {
      const y = 159 + 35 * i; // VA 0x42ae23：列 y=159+35i
      // 原版無平手路徑（VA 0x428eb8 勝隊 byte 單一裁決）；平手適配呈現
      // 比照溢出行為：LOST 底圖+全列灰階+無獎勵+無隊伍字母
      const winnerSide = !draw && t.team === winTeam;
      drawFrame("result", (winnerSide ? 6 : 19) + (t.id - 1), 90, y);
      drawRankExtra(t.rankByte ?? 0, 126, y - 6, 0); // E24 rank無extra (126,y-6) 0x42af7a
      // 名字隊伍色表 VA 0x44db8c + 暗紅陰影偏移(+1,0)
      // T28 名恆隊伍色（TEAM COLOR 只染戰鬥坦克）、影 rgb(54,0,0)
      txt(clipText(t.name, 105, 13), 141, y - 10,
          { size: 13, bold: true, color: "rgb(54,0,0)", shadow: false });
      txt(clipText(t.name, 105, 13), 140, y - 10,
          { size: 13, bold: true, color: TEAM_COLORS[t.team ?? 0], shadow: false });
      if (!draw && winnerSide) { // F10 勝隊列恆畫 %6d（含0）VA 0x42ae83
        drawDigits("result", 33, b.displayReward || 0, 255, y, 10, 6);
        const coins = Math.floor((b.displayReward || 0) / 5000);
        const step = coins ? Math.min(36, Math.floor(170 / coins)) : 36;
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
  if (S.selStage === -1) return 0; // 【適配】直選隱藏地圖（原版不可直選）
  if (S.selStage >= 1 && S.selStage <= 10) return S.selStage;
  // VA 0x41933b：r=rand%21，r>=11 時 r-=10（stage0 機率1/21、1-10 各2/21）
  const r = Math.floor(Math.random() * 21);
  return r >= 11 ? r - 10 : r;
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
// ST-17/18 逐圖 palette：char/fx/HUD 以 stage00000.pal 烘焙，
// stages3/4/6 idx40/42/43/47/93/94（+127）、1/7/8/9/10 idx126/127 與 stage0 差1階；
// 精確 RGB 換色（該色在 stage0 pal 無碰撞，實測）
const STAGE_PAL_REMAP = {
  1: [[[59,43,63],[0,0,0]], [[43,31,47],[0,0,0]]],
  3: [[[148,140,123],[147,140,123]], [[120,114,102],[120,113,102]],
      [[106,101,91],[105,101,91]], [[49,49,49],[48,48,48]],
      [[94,74,63],[94,73,63]], [[82,58,43],[81,58,43]]],
  7: [[[59,43,63],[0,0,0]], [[43,31,47],[0,0,0]]],
  8: [[[59,43,63],[0,0,0]], [[43,31,47],[0,0,0]]],
  9: [[[59,43,63],[0,0,0]], [[43,31,47],[0,0,0]]],
  10: [[[59,43,63],[0,0,0]], [[43,31,47],[0,0,0]]],
};
STAGE_PAL_REMAP[4] = [...STAGE_PAL_REMAP[3], [[43,31,47],[47,51,0]]];
STAGE_PAL_REMAP[6] = [...STAGE_PAL_REMAP[3], [[43,31,47],[47,51,0]]];
const palCache = new Map(); let palSwapped = [];
function restoreStagePalette() {
  for (const [k, orig] of palSwapped) IMG[k] = orig;
  palSwapped = [];
}
function applyStagePalette(idx) {
  restoreStagePalette();
  const map = STAGE_PAL_REMAP[idx];
  if (!map) return;
  const lut = new Map(map.map(([a, b]) => [(a[0]<<16)|(a[1]<<8)|a[2], b]));
  for (const k of Object.keys(IMG)) {
    if (!/^(fx_|char\d|bullet\d|item_|explo|ui_play|ui_sitem)/.test(k)) continue;
    const im = IMG[k];
    if (!im || !im.complete || !im.naturalWidth) continue;
    const ck = idx + ":" + k;
    let cv2 = palCache.get(ck);
    if (!cv2) {
      cv2 = document.createElement("canvas");
      cv2.width = im.naturalWidth; cv2.height = im.naturalHeight;
      const g = cv2.getContext("2d", { willReadFrequently: true });
      g.drawImage(im, 0, 0);
      try {
        const d = g.getImageData(0, 0, cv2.width, cv2.height);
        for (let i = 0; i < d.data.length; i += 4) {
          if (!d.data[i+3]) continue;
          const hit = lut.get((d.data[i]<<16)|(d.data[i+1]<<8)|d.data[i+2]);
          if (hit) { d.data[i] = hit[0]; d.data[i+1] = hit[1]; d.data[i+2] = hit[2]; }
        }
        g.putImageData(d, 0, 0);
      } catch (e) { continue; }
      cv2.complete = true; cv2.naturalWidth = cv2.width; cv2.naturalHeight = cv2.height;
      palCache.set(ck, cv2);
    }
    palSwapped.push([k, im]); IMG[k] = cv2;
  }
}
function startBattle() {
  if (!S.cpuTeams.slice(0, S.cpuCount).some(tm => tm !== S.team)) {
    toast("至少需要一支敵隊，請調整隊伍"); return;
  }
  S.keys = {};
  const idx = stageIndex();
  const st = loadStageImages(idx);
  if (!st) { toast("地圖資料載入失敗"); return; }
  const worldW = st.fg.w, worldH = WORLD_H;
  const b = {
    stageIdx: idx, stage: st, worldW, worldH,
    camX: 0, camY: 0, // ST-25 開場巡覽自 (0,0) 起 VA 0x401981
    camTargetX: 0, camTargetY: 0, focusX: 320, focusY: 240,
    tanks: [], projectiles: [], explosions: [], zones: [], texts: [],
    fires: [], mines: [], satellites: [], fallingBomb: null,
    groundBoxes: [], // C-E6 地面道具箱（VA 0x413f30）
    fallingTargetIdx: Math.floor(Math.random()*8), // C-E2 VA 0x427594
    rewardPool: 0, displayReward: 0, // C-E8/E9 VA 0x43b9a0
    powerMarkerX: 226, lastPowerMarkerX: 226, // A-E12 VA 0x4274f9
    leaves: [], fxParticles: [],
    wind: Math.floor(Math.random()*37) - 13, // VA 0x42751b: rand%37-13
    windDir: Math.random() < 0.5 ? -1 : 1,
    windCountdown: 5 + Math.floor(Math.random()*20),
    snowRounds: 0, fogRounds: 0,
    turn: 0, turnSerial: 0, phase: "loading", phaseT: 0,
    current: null, winner: null, reward: 0, resultText: "",
    mask: null, indMask: null, fgCanvas: null, indCanvas: null,
    time: 0, shots: 0, hits: 0,
    aiPlan: null, charge: null, message: "", abandoned: false,
    chatLog: [], chatInput: { open: false, text: "", y: 480 }, hudDelay: -1, // P48-03 初值-1不畫
    acc: 0, ended: false, autoShot: null,
    animState: { active:false, timer:0, frame:0 },
  };
  b.bgmSeed = Math.floor(Math.random()*65536);
  S.battle = b;
  // v45 load 載入畫面（狀態9，71步揭露；P49-05 每tick一步 VA 0x41128b）
  S.loadStep = 0; S.loadReady = false; S._loadAcc = 0;
  setScreen("load");
  const fgImg = st.fg.img;
  const ready = () => { S.loadReady = true; };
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
    // 【適配】原版client無最小間距(server word決定 VA 0x43bd7f)；單機依人數放大間距避免相鄰出生
    const minGap = Math.max(90, Math.min(420, Math.floor((b.worldW - 120) / (defs.length * 1.6))));
    for (let tries=0; tries<60 && (surfaceY(b,x)==null ||
         b.tanks.some(t => Math.abs(t.x - x) < minGap)); tries++)
      x = 60 + Math.floor(Math.random()*65536) % Math.max(1,b.worldW-100);
    if (surfaceY(b,x)==null || b.tanks.some(t => Math.abs(t.x - x) < minGap)) {
      for (let gap=minGap; gap>=0; gap-=10) {
        let found=null;
        for (let sx=60; sx<b.worldW-40; sx+=10)
          if (surfaceY(b,sx)!=null && !b.tanks.some(t=>Math.abs(t.x-sx)<gap)) { found=sx; break; }
        if (found!=null) { x=found; break; }
      }
    }
    b.tanks.push(makeTank(d, x, b));
  });
  applyStagePalette(b.stageIdx); // ST-17/18
  // ST-27 leave 160 個 y=6i、x=rand%(mapW+2000)-1000 VA 0x42730c
  const leafN = fxFrames("leave" + String(b.stageIdx).padStart(2,"0"));
  b.leaves = leafN ? Array.from({length:160}, (_, i) => ({
    x: Math.floor(Math.random() * (b.worldW + 2000)) - 1000,
    y: 6 * i,
    frame: Math.floor(Math.random() * leafN),
  })) : [];
  b.debris = []; b.leafSpawnTick = 0; // D4 VA 0x42741a a58=0
  // ST-25 開場鏡頭巡覽逐槽 VA 0x428241；點擊跳過【適配】
  b.phase = "tour"; b.tourSlot = -1; b.tourT = 0; // D5 a68=-1 VA 0x427450
  b.camX = 0; b.camY = 0; setFocus(b, 0, 0, 1); // VA 0x427450 ctor focus(0,0) flag=1 snap左上，首tick到達判定後才focus槽0 VA 0x428241
  refreshHudItems(); refreshWeaponBtns();
}
function finishTour(b) { // ST-25 巡完才首回合
  if (b.phase !== "tour") return;
  b.phase = "aim";
  nextTurn(b, true);
  if (b.current)
    pushChatLog(b, `地圖：${stageName(b.stageIdx)}｜${b.current.name} 先攻`, 5, false);
  refreshHudItems(); refreshWeaponBtns();
}
function surfaceY(b, x) {
  // 原版地表查詢 VA 0x401dd0：由上往下第一個 palette index!=0
  return groundY(b, x, 0);
}
// 【適配】rankByte 原版為伺服器下發欄位（繪製 VA 0x42aff1：id=100+rankByte），
// 本機無等級換算式；單機以累計勝場對應幀 0-9，門檻為適配自訂，非原版數值。
const RANK_WIN_THRESHOLDS = [0, 1, 3, 5, 8, 12, 18, 25, 35, 50];
function rankByteFromWins(wins) {
  let r = 0;
  RANK_WIN_THRESHOLDS.forEach((need, i) => { if (wins >= need) r = i; });
  return r;
}
function makeTank(d, x, b) {
  const def = tankDef(d.id);
  const y = surfaceY(b, x);
  return {
    id:d.id, def, isPlayer:d.isPlayer, name:d.name, team:d.team ?? 0,
    // 【適配】rankByte：玩家依累計勝場（開戰時快照），電腦無伺服器紀錄固定 0
    rankByte: d.rankByte != null ? clamp(d.rankByte|0, 0, 9)
      : d.isPlayer ? rankByteFromWins(S.wins) : 0,
    x, y: y == null ? 100 : y, hp:def.hp, maxHp:def.hp,
    angle: Math.trunc((def.angle_min + def.angle_max) / 2), // VA 0x43dc9d
    facing: -1, weapon:1, // D1/ST-06 全員出生朝左 VA 0x408481 ctor facing=0、0x411bf0 無覆寫；玩家亦朝左（操作感不同仍照證據，移動轉向後才變）
    moveLeft:def.move, delayAcc:500 + def.delay, alive:true,
    items: d.isPlayer ? (S.itemsOn ? [...S.inventory] : [])
                      : (S.itemsOn ? aiItems() : []),
    shieldTimer:0, shieldShowT:0, poison:false, usedItem:false,
    powerMul:1, amplifiedNext:false, fireAttach:false, poisonAttach:false,
    throughTornado:false,
    pendingItemShot:null, autoDouble:null,
    vx:0, vy:0, falling:false, fallSpeed:0, dmgDealt:0, turnTime:0, movedPx:0,
    moveTicks:0, moveAcc:0, turnWait:0, slope:0,
    effects:{}, active:{}, lastMiss:null, warnedLow:false,
    action:0, pose:0, poseTick:1, actionRepeat:1, itemup:null, dmgNum:null, hereCounter:0, poisonCounter:0, eavesdropRounds:0, defogRounds:0, stealRounds:0, // W33/T48-05/06/P48-01 counter；poisonCounter=[+0x2fc] D53-12
  };
}
function aiItems() {
  // 【適配】電腦道具池（AI 自創）；決策分支涵蓋池內道具
  const pool = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35]; // AI池【適配】含竊聽/竊取
  const out = [];
  while (out.length < 3) {
    const id = pool[Math.floor(Math.random()*pool.length)];
    if (!out.includes(id)) out.push(id);
  }
  return out;
}
function groundY(b, x, fromY) {
  const fg = b.stage.fg;
  if (x < 0 || x >= fg.w) return null; // ST-15 原版出界回10000 VA 0x401dd0
  // D2 地形列固定960 VA 0x401730/0x40195c：fromY>=960回null VA 0x401de5，
  // 掃描上限 min(fg.h,960-fg.oy)（stage3底981/stage7底1017超出部分不存在），起點不夾取
  if (fromY != null && fromY >= 960) return null;
  const ix = Math.round(x);
  const maxY = Math.min(fg.h, 960 - fg.oy);
  const rawStart = fromY == null ? 0 : Math.round(fromY - fg.oy);
  if (rawStart >= maxY) return null;
  for (let y=Math.max(0,rawStart);y<maxY;y++) if (b.mask[y*fg.w+ix]) return fg.oy + y;
  return null;
}
function solidAt(b, x, y) {
  const fg = b.stage.fg;
  if (y >= 960) return false; // D2 y>=960無地形列 VA 0x401dd0
  const ix = Math.round(x), iy = Math.round(y - fg.oy);
  if (ix < 0 || ix >= fg.w || iy < 0 || iy >= Math.min(fg.h, 960 - fg.oy)) return false;
  return b.mask[iy*fg.w+ix] === 1;
}
function destroyTerrain(b, x, y, r) {
  // B22 VA 0x401ec0：橢圓 rx≈0.75r、ry=0.5r，R=trunc(r/2) 逐列 span
  const fg = b.stage.fg;
  if (y >= 960) return; // D2 span清除y>=960直接返回 VA 0x401e32
  const cx = Math.round(x), cy = Math.round(y - fg.oy);
  const R = Math.trunc(r/2);
  const g = b.fgCtx;
  g.save(); g.globalCompositeOperation = "destination-out";
  for (let dy=-R; dy<=R; dy++) {
    const yy = cy + dy;
    if (yy < 0 || yy >= fg.h || fg.oy + yy >= 960) continue; // D2 列<960 VA 0x40195c
    const hw = R === 0 ? 0
      : Math.trunc(1.5*R*Math.sqrt(Math.max(0, 1-(dy/R)*(dy/R))));
    const x0 = Math.max(0, cx-hw), x1 = Math.min(fg.w-1, cx+hw);
    for (let xx=x0; xx<=x1; xx++) {
      const i = yy*fg.w+xx;
      if (!(b.indMask && b.indMask[i])) b.mask[i] = 0;
    }
    g.fillRect(x0, yy, x1-x0+1, 1);
  }
  g.restore();
}
function effR2Of(radius) { // VA 0x407b79：r*r+trunc(r*r/4)（整數）
  return radius*radius + Math.trunc(radius*radius/4);
}
// 護盾整體取消（B19/C-E18/C-E21）：範圍內「每一台」有盾坦克都被消耗
// （VA 0x407e7e 迴圈不中斷），回傳是否有任一消耗。dy 不加 17。
function consumeShieldsInRange(b, x, y, range2) {
  let consumed = false;
  for (const t of b.tanks) {
    if (!t.alive || t.shieldTimer <= 0) continue;
    const dx = x - t.x, dy = y - t.y;
    if (dx*dx + dy*dy < range2) {
      t.shieldTimer = 0; t.shieldShowT = 75; // 25 tick
      consumed = true;
      b.texts.push({x:t.x, y:t.y-60, text:"護盾擋下！", color:"#9fe8ff", t:0});
    }
  }
  return consumed;
}
function shieldCancelsExplosion(b, x, y, radius) {
  return consumeShieldsInRange(b, x, y, effR2Of(radius));
}
function aliveTanks(b){ return b.tanks.filter(t=>t.alive); }
// v8 組隊：同隊為隊友，AI 只打不同隊（原版同字母同隊語意）
function enemiesOf(b, t){ return b.tanks.filter(o=>o.alive && o.team !== t.team); }
function alliesOf(b, t){ return b.tanks.filter(o=>o.alive && o.team === t.team); }
function effectPresent(t, name){ // R49-18 呈現類命中即生效（counter非零）VA 0x40da33
  return effectActive(t, name) || (t.effects && t.effects[name] > 0);
}
function effectActive(t, name){
  if (name === "eavesdrop") return t.eavesdropRounds > 0; // T48-05 全場遞減
  if (name === "defog") return t.defogRounds > 0; // T48-06 全場遞減
  return !!(t.active && t.active[name]);
}
function lowHpThreshold(t){
  return t.id === 12 ? Math.trunc(t.maxHp/2) : Math.trunc(t.maxHp*3/10);
} // VA 0x43dc50 截斷
function slopeBase(b, t) {
  // VA 0x40a6d0：x-9/x/x+9 取樣，dy=右-左，slope=atan(dy/18)
  const c = groundY(b,t.x,t.y-18) ?? 10000;
  let l = groundY(b,t.x-9,t.y-18) ?? 10000;
  let r = groundY(b,t.x+9,t.y-18) ?? 10000;
  if (l > c+30 && r < c+30) l = 2*c - r;
  if (r > c+30 && l < c+30) r = 2*c - l;
  return Math.trunc(Math.atan2(r-l, 18) * 57.29579143313326); // 整數坡度
}
function slopeFor(b, t, dir) {
  const base = slopeBase(b,t);
  return (dir == null ? t.facing : dir) === 1 ? -base : base;
}
// v45 char 296 幀 action 狀態機（evidence_char.md：SetAction 0x40a9b0、
// 結束轉移 0x40aad0、pose 每2tick+1 0x409076；repeat 總輪數=值本身 VA 0x40aad4）
const ACTION_OFFSET=[0,5,15,25,75,80,90,100,125,175,225,226,276];
const ACTION_POSES=[1,10,10,10,5,10,10,5,10,10,1,10,20];
const ACTION_SLOPE=[1,0,0,1,0,0,0,1,1,1,0,1,0];
function setAction(t, a, force) {
  // D53-10 原版先處理音效、後守衛（VA 0x40a9b0）：action9 播 Unmove＋停 Move
  // （VA 0x40aa0c）、action8 播 Move 循環（VA 0x40aabd）、其餘停 Move＋停
  // id10 幻影（VA 0x40aa2a/0x40aa39，id10 從未載入、無對應檔，靜默無-op）；
  // 被守衛擋下時音效副作用已發生
  stopSfxLoop(`Move${t.id}.wav`);
  if (a === 8) sfxLoop(`Move${t.id}.wav`, 0.22);
  if (a === 9) sfx(`Unmove${t.id}.wav`, 0.35);
  if (!force) {
    if (t.action === 3 && a !== 3 && a !== 4) return; // 開火中守衛 VA 0x40aa5c
    if (t.falling && a === 11) return; // 下落中禁低血待機 VA 0x40aa6f
    // W35 原版無同 action 守衛 VA 0x40a9b0（高頻呼叫端已自行守衛）
  }
  if ((a === 10 || a === 5) && !t.fallSpeed) t.fallSpeed = 1;
  t.action = a; t.pose = 0; // W33 poseTick 持久相位、不重置 VA 0x409076
  t.actionRepeat = (t.def.fields_11_23 || [])[a] ?? 1; // D-03 countdown=repeat[action]
}
function idleAction(t){ return t.hp >= lowHpThreshold(t) ? 0 : 11; }
function updateTankAction(b, t) {
  if (b.time % 3 >= 1) return; // 每 tick 一次（60fps/3）
  if (!t.alive) { if (t.action !== 12) setAction(t, 12, true); }
  else if (t.falling && t.action !== 10 && t.action !== 3) setAction(t, 10);
  else if (!t.falling && t.action === 10) setAction(t, idleAction(t));
  else if ((t.action === 0 || t.action === 11) && t.action !== idleAction(t))
    setAction(t, idleAction(t));
  else if (t.action === 0 && b.current !== t && Math.random() < 0.01)
    setAction(t, Math.random() < 0.5 ? 1 : 2); // 隨機待機 VA 0x40a3e9
  if (++t.poseTick < 2) return;
  t.poseTick = 0;
  ++t.pose;
  // P49-02 pose遞增到5才生成子彈+播Fire VA 0x4090a6（9-10 tick延遲，手感影響明標）
  if (t.action === 3 && t.pose === 5 && b.pendingShot && b.pendingShot.t === t)
    spawnPendingShot(b);
  if (t.pose < ACTION_POSES[t.action]) return;
  t.pose = 0;
  const a = t.action;
  if (a === 3) t.action = 4; // 3->4 不重置 countdown（原版怪癖，repeat[3]=1）
  else if ([1,2,4,5,6,7].includes(a)) {
    // D-03：先遞減，>0 重播同 action，否則回 idle（VA 0x40aad4/0x40ab00）
    if (--t.actionRepeat > 0) t.pose = 0;
    else t.action = idleAction(t);
  }
  else if (a === 9) t.pose = ACTION_POSES[9] - 1; // 受阻定格
}
function charFrameOffset(b, t) {
  const a = t.action || 0;
  if (ACTION_SLOPE[a]) {
    // slope=clamp(trunc(round(角度)/15),-2,2) VA 0x40a6d0；正=上坡
    const idx = clamp(Math.trunc(slopeFor(b,t) / 15), -2, 2);
    return ACTION_OFFSET[a] + (ACTION_POSES[a] > 1 ? 5 * t.pose : 0) + idx + 2;
  }
  return ACTION_OFFSET[a] + t.pose;
}
function effectiveAngle(b, t) {
  t.slope = slopeFor(b,t);
  return Math.round(t.angle) + t.slope;
}
function checkBattleEnd(b) {
  if (b.ended) return true;
  if (b._deferEnd > 0) return false; // T48-10 結算中途不判勝，tick末/afterShot才查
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
  // VA 0x415190/0x414ee0：原版 dur=參賽者數+1 但同回合遞減，
  // HTML settle 時序晚一回合，故 dur=參賽者數使 active 回合數相等
  const dur = b.tanks.length;
  const meW = b.tanks.find(t => t.isPlayer);
  // T48-13 本機霧燈生效時雪不套用 VA 0x415683；T48-07 火災清除延至結算
  if (!b.snowRounds && !(meW && meW.defogRounds > 0) && Math.random() < 1/25) {
    b.snowRounds = dur; b._snowJust = true;
    toast("隨機天氣：降雪", 1800);
  }
  if (!b.fogRounds && b.stageIdx !== 0 && Math.random() < 1/50) {
    b.fogRounds = dur; b._fogJust = true; toast("隨機天氣：濃霧", 1800);
  }
  if (!b.zones.some(z=>z.kind==="tornado") && Math.random() < 1/50) {
    const x = 50 + Math.floor(Math.random()*Math.max(1,b.worldW-100));
    b.zones.push({kind:"tornado",x,y:groundY(b,x,0)??600,r:55,rounds:dur,owner:null,justCreated:true,counter:0,phase:0}); sfxLoop("Wind.wav",0.7,true); // AU-08
    toast("隨機事件：龍捲風", 1800);
  }
  if (!b.zones.some(z=>z.kind==="amplify") &&
      (b.stageIdx === 0 || Math.random() < 1/15)) {
    const x = 50 + Math.floor(Math.random()*Math.max(1,b.worldW-100));
    b.zones.push({kind:"amplify",x,y:groundY(b,x,0)??600,r:55,rounds:dur,owner:null,justCreated:true,counter:0,phase:0}); sfxLoop("Firewall.wav",0.7,true); // AU-08
    if (b.stageIdx !== 0) toast("隨機事件：增幅牆", 1800);
  }
  syncZoneLoopSfx(b); // S-17 隨機事件 zone 亦循環（建立函式同路徑）
}
function syncZoneLoopSfx(b) { // S-17：zone 存在才循環、消失即停（VA 0x414f30）
  const hasT = b.zones.some(z => z.kind === "tornado");
  const hasA = b.zones.some(z => z.kind === "amplify");
  if (hasT) { if (!sfxLooping("Wind.wav")) sfxLoop("Wind.wav", 0.7); }
  else stopSfx("Wind.wav");
  if (hasA) { if (!sfxLooping("Firewall.wav")) sfxLoop("Firewall.wav", 0.7); }
  else stopSfx("Firewall.wav");
}
function settleWeatherAndZones(b) {
  // T48-03/05/06/14 全場結算 VA 0x414ee0：天氣/zone遞減→竊聽/查看(竊取)/霧燈遞減
  // →全坦克中毒結算→火災/毒雲壽命逆序結算
  if (b._snowJust) b._snowJust = false; else if (b.snowRounds > 0) b.snowRounds--;
  if (b._fogJust) b._fogJust = false; else if (b.fogRounds > 0) b.fogRounds--;
  for (const z of b.zones) {
    if (z.kind === "poison") continue;
    if (z.justCreated) z.justCreated = false; else z.rounds--;
  }
  for (const z of [...b.zones].reverse()) { // T48-14 毒雲逆序 VA 0x415160
    if (z.kind !== "poison") continue;
    if (z.justCreated) z.justCreated = false; else z.rounds--;
  }
  b.zones = b.zones.filter(z => z.rounds > 0);
  syncZoneLoopSfx(b);
  for (const t of b.tanks) {
    t.throughTornado = false;
    if (t.eavesdropRounds > 0) t.eavesdropRounds--;
    if (t.stealRounds > 0) t.stealRounds--;
    if (t.defogRounds > 0) t.defogRounds--;
  }
  // T48-03/04 中毒全場每回合結算、不遞減，低血解除 VA 0x414fb4
  for (const t of b.tanks) {
    if (!t.alive || !t.poison || t.action === 12) continue;
    if (t.hp <= lowHpThreshold(t)) {
      t.poison = false;
      b.texts.push({x:t.x,y:t.y-60,text:"中毒解除",color:"#7dff8a",t:0});
    } else {
      damageTankRaw(b, t, (t.def.tail3[0] & 8) ? 20 : 40, null, "毒", "poison");
    }
  }
  const spread = [];
  for (const f of [...b.fires].reverse()) { // T48-14 火災逆序 VA 0x415130
    f.life--;
    if (f.life >= 0 && !f.spreadDone) {
      f.spreadDone = true;
      const dirs = f.spreadDir ? [f.spreadDir*10] : [-10,10];
      dirs.forEach(dx => {
        const x = f.x+dx, gy = groundY(b,x,f.y-16);
        if (gy != null && Math.abs(gy-f.y) < 15 &&
            !b.fires.some(o=>Math.abs(o.x-x)<6) &&
            !spread.some(o=>Math.abs(o.x-x)<6)) {
          const counter = Math.floor(Math.random()*18); // D53-13 同 createFire 單一 counter
          spread.push({x,y:gy,life:2,timer:counter*3,counter,animPhase:counter,
                       owner:f.owner,spreadDir:Math.sign(dx),spreadDone:false});
        }
      });
    }
  }
  b.fires = b.fires.filter(f => f.life >= 0).concat(spread);
  if (b.snowRounds > 0) {
    b.fires = [];
    b.zones = b.zones.filter(z => z.kind !== "poison");
    syncZoneLoopSfx(b);
  }
}
function nextTurn(b, first) {
  b.tanks.forEach(t => { stopMoveSfx(t); t._blockedSfxOn = false; });
  b._deferEnd = 0;
  if (checkBattleEnd(b)) return;
  // T48-07 先擲風力/天氣/落箱，有落箱只進event、結算延至落地 VA 0x415670
  // audit54 §3：首回合同管線（0x6100 房主生成 0x415190，套用 0x415670
  // 無首回合分支；ctor 本地隨機 wind 0x42751b 必須靠廣播覆寫才同步），
  // 故不分首回合一律 updateWind+rollWeather（stage0 增幅恆生在內部）。
  updateWind(b); rollWeather(b);
  if (S.itemsOn && Math.random() < 1/15) {
    let target = null;
    for (let k=0;k<8 && !target;k++) {
      b.fallingTargetIdx = (b.fallingTargetIdx + 1) % 8;
      target = b.tanks[b.fallingTargetIdx] || null;
    }
    if (target) {
      const _hx = target.x + Math.floor(Math.random()*51) - 20;
      b.fallingBomb = { x: _hx, heliX: _hx, heliT: 0,
                        y: 25, vy: 1, phase:"warn", t:0, pendingFirst:!!first };
      b.phase = "event"; b.phaseT = 0;
      setFocus(b, _hx, 0, 1); // VA 0x41401c/0x4140b3 warn 生成 snap 至 (x,0)
      sfxLoop("heli.wav", 0.6, true); // AU-08 建立重啟
      toast("道具箱落下中！", 1800);
      refreshHudItems(); refreshWeaponBtns();
      return;
    }
  }
  beginTurn(b, first);
}
function beginTurn(b, first) {
  b._deferEnd = 0;
  if (checkBattleEnd(b)) return;
  if (!first) settleWeatherAndZones(b);
  else {
    b._snowJust = b._fogJust = false;
    b.zones.forEach(z => { z.justCreated = false; });
  }
  if (checkBattleEnd(b)) return; // 中毒/結算死亡後才判勝 T48-10
  const alive = aliveTanks(b);
  if (!alive.length) { checkBattleEnd(b); return; }
  const minD = Math.min(...alive.map(t=>t.delayAcc));
  const ties = alive.filter(t=>t.delayAcc===minD);
  const cur = ties[b.turnSerial % ties.length] /* P50-01【適配】delay 封包送 server VA 0x414314，next slot 由 server 0x6110[11] 指定 VA 0x415670，首 slot 由 0x6000 請求後 server 指定；client 無 tie/首攻規則（audit54 §8 仍卡 server） */;
  b.current = cur;
  b.turnSerial++;
  cur.active = {};
  for (const k in cur.effects) {
    if (cur.effects[k] > 0) { cur.active[k] = true; cur.effects[k]--; }
  }
  if (cur.shieldTimer > 0) cur.shieldTimer--;
  cur.moveLeft = cur.active.moveLock ? 0 :
    cur.def.move * ((cur.active.moveUp || cur.effects.moveUp > 0) ? 2 : 1);
  cur.usedItem = false;
  cur.pendingItemShot = null; // B53-03 VA 0x4145d3/0x414619：待發投射道具跨自己回合失效不退還
  cur.fireAttach = false;
  cur.poisonAttach = false;
  cur.amplifiedNext = !!cur.active.powerUp;
  cur.powerMul = cur.amplifiedNext ? 1.5 : 1;
  cur.turnTime = 0; cur.movedPx = 0; cur.moveTicks = 0;
  cur._timerSfxAt = null; // D53-11 每回合重置計時音狀態，避免跳過同值那一聲
  cur.moveAcc = 0; cur.turnWait = 0; cur.fired = false;
  b.turn++;
  if (cur.isPlayer) b._hudTimerStarted = true;
  b.phase = cur.isPlayer ? "aim" : "aiThink";
  b.phaseT = 0; b.aiPlan = null; b.charge = null;
  b._camHold = false; // v52 手動鏡頭保持至回合切換【適配】
  // VA 0x4147eb-0x414838：本機傻瓜 counter!=0 時不設 focus
  { const me = b.tanks.find(t => t.isPlayer);
    if (!me || !effectActive(me, "stupidity")) centerCamOn(b, cur); }
  { const me = b.tanks.find(t => t.isPlayer);
    if (me && !cur.isPlayer && effectActive(me, "eavesdrop") && Math.random() < 0.6) {
      const same = cur.team === me.team;
      pushChatLog(b, `${same ? ">T<" : ">W<"} {${padName12(cur.name)}} ${same ? "掩護我" : "瞄準玩家"}`, same ? 1 : 3, true);
    } }
  if (!first)
    pushChatLog(b, `${cur.name} 的回合｜風力 ${b.wind>0?"→":b.wind<0?"←":"・"} ${Math.abs(b.wind)}`, 5, false);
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
  const winTeamCount = b.winTeam != null ? (teamCounts[b.winTeam] || 1) : 1;
  const maxTeamCount = Math.max(...Object.values(teamCounts));
  b.displayReward = draw ? 0 : Math.min(500000,
      Math.floor((10000*participants + (b.rewardPool || 0)) / winTeamCount) +
      Math.max(0, maxTeamCount-winTeamCount)*10000);
  b.reward = win ? b.displayReward : draw ? 0 : 500; // 敗小額適配；平手無獎勵
  S.gold = Math.min(999999999, S.gold + b.reward);
  if (win) S.wins++;
  else if (!draw) S.losses++;
  const me = b.tanks.find(t=>t.isPlayer);
  if (S.itemsOn && me) S.inventory = [...me.items].slice(0,4);
  persist();
  b.resultText = `${stageName(b.stageIdx)}｜回合 ${b.turn}｜玩家 HP ${Math.max(0,Math.round(me ? me.hp : 0))}` +
                 `｜玩家命中 ${b.hits}/${b.shots}`;
  setTimeout(() => {
    if (S.battle === b && !b.abandoned && S.screen === "battle") setScreen("result");
  }, 1600);
}
// v52 鏡頭 focus 模型（VA 0x401b30 setFocus / 0x401c50 追趕）
// focus 夾 x[0,mapW-1] y[0,959]；目標 cam=focus-(320,240) 夾 x[0,mapW-641] y[0,560]。
// flag!=0：cam 先設 focus-(320,240) 再朝夾取目標 trunc(差/8) 一步（實質 snap，
// 回合開始 0x415a7f/落箱warn 0x41401c/衛星雷射 0x40cae5 皆 flag=1）。
// flag=0：只設 focus，cam 每 tick trunc(差/8)、差!=0 最少 +-1 追趕。
function camStepAxis(cur, target) {
  const d = target - cur;
  if (!d) return cur;
  let step = Math.trunc(d / 8);
  if (!step) step = d > 0 ? 1 : -1;
  return cur + step;
}
function setFocus(b, x, y, flag) {
  b.focusX = clamp(Math.trunc(x), 0, Math.max(0, b.worldW - 1));
  b.focusY = clamp(Math.trunc(y), 0, 959);
  b.camTargetX = clamp(b.focusX - 320, 0, Math.max(0, b.worldW - 641));
  b.camTargetY = clamp(b.focusY - 240, 0, 560);
  if (flag) {
    b.camX = camStepAxis(b.focusX - 320, b.camTargetX);
    b.camY = camStepAxis(b.focusY - 240, b.camTargetY);
    b.camX = clamp(b.camX, 0, Math.max(0, b.worldW - 641));
    b.camY = clamp(b.camY, 0, 560);
  }
}
function stepCamera(b) { // 每 tick 一步 VA 0x401cf7-0x401dc2
  b.camX = clamp(camStepAxis(Math.trunc(b.camX), b.camTargetX),
                 0, Math.max(0, b.worldW - 641));
  b.camY = clamp(camStepAxis(Math.trunc(b.camY), b.camTargetY), 0, 560);
}
function centerCamOn(b, t, flag) { setFocus(b, t.x, t.y, flag); }
function onTankDeathSfx(b, t) { // S-09：每台坦克死亡依隊伍播（VA 0x4149f1/0x414a00）
  const me = b.tanks.find(x => x.isPlayer);
  const myTeam = me ? me.team : S.team;
  sfx(t.team === myTeam ? "Friend.wav" : "Enemy.wav", 0.7, { force: true });
}
function healTankNum(t, amt) { // T41 回復走負值路徑
  if (amt <= 0) return;
  if (!t.dmgNum || t.dmgNum.t >= 120) t.dmgNum = { value: 0, t: 0 };
  t.dmgNum.value -= amt; t.dmgNum.t = 0;
}
function damageTankRaw(b, t, dmg, attacker, label, source) {
  if (!t.alive || dmg <= 0) return 0;
  // 護盾改為爆炸前整體取消（B19 VA 0x407e60），此處不再逐台擋
  dmg = Math.trunc(dmg);
  if (dmg <= 0) return 0;
  delete t.effects.invisible; if (t.active) delete t.active.invisible;
  const dealt = Math.min(dmg, t.hp);
  t.hp -= dmg;
  if (attacker) attacker.dmgDealt += dealt;
  // T41 每坦克單一累積傷害數字、40tick VA 0x40aca0（標籤為舊適配，已移除）
  if (!t.dmgNum || t.dmgNum.t >= 120) t.dmgNum = { value: 0, t: 0 };
  t.dmgNum.value += dmg; t.dmgNum.t = 0;
  if (t.hp > lowHpThreshold(t)) t.warnedLow = false;
  if (t.isPlayer && t.hp > 0 && t.hp <= lowHpThreshold(t) && !t.warnedLow) {
    t.warnedLow = true; toast("警告：HP 過低！", 1800);
  }
  if (t.hp <= 0) {
    // AD-01【適配明標】致死立即 action12＋Friend/Enemy＋explo 爆炸圖；原版致死
    // 先 action5、死亡封包才 action12＋音效（VA 0x4149a0/0x4149f1/0x414a00）、
    // 無爆炸實體（W44）。單機保留，音效時點提前屬適配
    t.hp = 0; t.alive = false; setAction(t, 12, true);
    onTankDeathSfx(b, t);
    b.explosions.push({x:t.x,y:t.y-10,r:46,t:0,max:84,fx:"explo"});
    toast(`${t.name} 被擊毀！`, 2000);
  } else if (source === "shell") setAction(t, 5); // 爆風受擊
  else if (source === "env") setAction(t, 7); // 直擊/中毒受擊
  return dmg;
}
function explode(b, x, y, radius, attack, attacker, opts) {
  opts = opts || {};
  const shielded = new Set();
  // v45 爆炸圖定案（evidence_bl.md）：BL 路徑 9 格中實際顯示 BL 的只有
  // t1w1=BRock、t11w1=BLWater、t11w2=BSWater（每幀2tick）；
  // t8/t10/t12 兩武器被 per-tank explo 覆寫（lifespan49、每幀2tick）；
  // 其餘格 per-tank explo 1幀/tick 最多20tick，t5 與 t4 共用 explo041/042
  // （explo051 永不播放）；缺檔依 flag：t3w1/地雷→explo、其餘→explos。
  let fxName, fxTicks, fxDiv = 3; // div: 60fps frame/幀
  const ft = opts.fxTank, fw = opts.fxWeapon || 1;
  const BL = {"1-1":["brock",20], "11-1":["blwater",18], "11-2":["bswater",18]};
  if (ft && BL[ft+"-"+fw]) {
    [fxName, fxTicks] = BL[ft+"-"+fw]; fxDiv = 6;
  } else if (ft) {
    const srcTank = ft === 5 ? 4 : ft === 13 ? 0 : ft;
    const cand = "explo" + String(srcTank).padStart(2,"0") + fw;
    if (fxFrames(cand)) {
      fxName = cand;
      if ([8,10,12].includes(ft)) { fxTicks = 49; fxDiv = 6; }
      else fxTicks = 20;
    } else if (ft === 3 && fw === 1) { fxName = "explo"; fxTicks = 28; }
    else { fxName = "explos"; fxTicks = 18; }
  } else if (opts.mode === "mine") { fxName = "explo"; fxTicks = 28; }
  else { fxName = radius >= 34 ? "explo" : "explos";
         fxTicks = fxName === "explo" ? 28 : 18; }
  b.explosions.push({ x, y, r:radius, t:0, max:fxTicks*3, fx:fxName, div:fxDiv,
                      laser:opts.laser || null, ty:opts.ty });
  // W28 碎片 2*radius 顆 VA 0x413770（BL/雷射格、埋雷、衛星不呼叫；
  // 素材 type 幀未接入，色塊呈現【適配】，總量上限600【適配效能】）
  if (opts.fxTank && ![8,10,11,12].includes(opts.fxTank) && !opts.mode) {
    b.debris = b.debris || [];
    const n = Math.min(2 * radius, Math.max(0, 600 - b.debris.length));
    for (let i = 0; i < n; i++)
      b.debris.push({ x: x + (Math.random()*2-1)*radius, y: y + (Math.random()*2-1)*radius,
        vx: (Math.random()*2-1)*2, vy: -Math.random()*2, t: 0,
        max: (50 + Math.random()*50) * 3,
        type: opts.fxTank === 1 && (opts.fxWeapon||1) === 1 ? 3 + Math.floor(Math.random()*3)
              : Math.floor(Math.random()*3) });
  }
  b._shake = Math.min(7, 2 + radius / 12); // v39 命中震動適配
  if (!opts.noTerrain) destroyTerrain(b, x, y, radius); // B22 橢圓
  if (attack > 0) {
    const effR2 = effR2Of(radius), effR = Math.sqrt(effR2); // B15 整數版
    const atk = opts.amplified ? Math.trunc(attack * 3 / 2) : attack;
    const dyOff = opts.dyOff ?? ((opts.mode === "mine" ||
                   opts.mode === "satellite") ? 0 : 17); // B16
    for (const t of aliveTanks(b)) {
      if (opts.onlyTanks && !opts.onlyTanks.includes(t)) continue; // 地雷
      const dx = Math.round(x - t.x), dy = Math.round(y - t.y + dyOff);
      const dist2 = dx*dx + dy*dy;
      if (dist2 >= effR2) continue;
      let dmg = Math.trunc(atk * Math.trunc(effR - Math.sqrt(dist2)) / radius);
      dmg = Math.trunc(dmg * 100 / t.def.defense);
      const aByte = opts.weaponByte ?? 0, dByte = t.def.tail3[0];
      if (opts.mode === "satellite") {
        if (dByte & 2) dmg = Math.trunc(dmg * 7 / 10);
      } else if (opts.mode === "mine") {
        if ((aByte & dByte) !== 0) dmg = Math.trunc(dmg * 7 / 10); // C-E19 單段
      } else {
        if ((aByte & dByte) & 0xf0) dmg = Math.trunc(dmg * 8 / 10);
        if ((dByte & 0x10) && (aByte & 0x80)) dmg += Math.trunc(dmg / 10);
        if ((aByte & dByte) & 0x0f) dmg = Math.trunc(dmg * 9 / 10);
      }
      if (dmg <= 0) { setAction(t, 5); continue; } // B15 dmg0 仍切受擊
      damageTankRaw(b, t, dmg, attacker, opts.label || null, "shell");
    }
  }
  for (const t of aliveTanks(b)) settleTank(b, t);
  return shielded; // 恆空集合（護盾已於爆炸前取消，B19）；保留相容回傳
}
function settleTank(b, t) {
  if (!t.alive) return;
  const gy = groundY(b, t.x, t.y - 15); // B25 VA 0x40a970
  if (gy == null || gy - t.y > 1) {
    if (!t.falling) { t.falling = true; t.fallSpeed = 1; t.vy = 1; }
  } else if (!t.falling) {
    if (gy >= t.y) t.y = gy; // 只向下吸附 0..1px，不向上傳送
    t.vy = 0; t.fallSpeed = 0;
  }
  // falling 中由 updateBattle tick 物理落地，此處不吸附
}
function createFire(b, x, y, owner) {
  if (b.snowRounds > 0) return; // VA 0x413d70 雪天不建立
  const gy = groundY(b,x,y-60);
  // D53-13/C-E11 單一 counter=rand%18（VA 0x413ddf）同時驅動 frame 與傷害：
  // frame=counter、每 tick +1 mod18、counter 回 0 時傷害（傷害恆落幀 0，
  // 首次傷害 1..18 tick）；timer=counter*3 為 frame 計相位，animPhase 同步 counter
  // C-E14 不設 justCreated
  const counter = Math.floor(Math.random()*18);
  b.fires.push({x,y:gy==null?y:gy,life:2,timer:counter*3,counter,animPhase:counter,owner,
                spreadDir:0,spreadDone:false}); // A32 隨機相位 VA 0x413ddf
}
function createPoisonCloud(b, x, y, owner) {
  // VA 0x413e10/0x40b380：雪天不建立；矩形判定、每8tick直接扣1/2、
  // 隨風漂移 wind/40、期限初值4每回合遞減；不設中毒狀態
  if (b.snowRounds > 0) return;
  // C-E15 不設 justCreated：active 建立回合+後續3回合
  b.zones.push({kind:"poison",x,y,r:50,rounds:4,owner,timer:0,counter:0}); // A31
}
function applyPoisonArea(b, x, y, radius) {
  // W14 effR2=r2+trunc(r2/4)、dy 不加17、中毒4回合 VA 0x406ed0
  const effR2 = radius*radius + Math.trunc(radius*radius/4);
  aliveTanks(b).forEach(t => {
    const dx = x - t.x, dy = y - t.y;
    if (dx*dx + dy*dy < effR2) t.poison = true; // T48-04 無回合遞減 VA 0x406f5e
  });
}
function createSatellite(b, x, y, owner, amplifiedDamage, fromItem) {
  if (!b._camHold) setFocus(b, x, 0, 1); // VA 0x41401c 衛星 spawn snap (x,0)
  // B21 VA 0x40ca50：目標點 (x, groundY(x,48))；無地表原版哨兵 10000
  // 待證據，HTML 夾 960【適配明標】
  const gy = groundY(b, x, 48);
  b.satellites.push({x, y: gy == null ? 960 : Math.min(gy, 960), owner,
                     amplifiedDamage:!!amplifiedDamage,
                     phase:"descend", t:0, laserT:0,
                     lockChecked:false, shieldCancelled:false, fromItem:!!fromItem});
}
function muzzle(t) {
  return { x: t.x + t.facing*12, y: t.y - 20 }; // VA 0x409b57 附近
}
function initialVelocity(b, t, angle, power, slope) {
  // A03 坡度於開火時凍結 VA 0x40a80f；A02 無零速守衛 VA 0x411d30
  const eff = Math.round(angle) + (slope ?? slopeFor(b,t));
  const rad = eff * 0.01745328888888889; // 3.141592/180, VA 0x44a620
  const vx = Math.trunc(power * Math.cos(rad)), vy = Math.trunc(power * Math.sin(rad));
  return { vx: t.facing * vx / 3, vy: -vy / 3 };
}
function shotOffsets(t, shots) {
  // B3 逐台偏移（VA 見 patchspec）；9 發 dvx 不乘 facing
  const f = t.facing;
  if (shots === 9) { // tank7w2 dvx 1.8／tank13w2 dvx 1.5，dvy 皆 1.5
    const ax = t.id === 7 ? 1.8 : 1.5, out = [];
    for (let i=0;i<9;i++)
      out.push([ax*(1-Math.floor(i/3)), 1.5*(1-(i%3))]);
    return out;
  }
  if (shots === 3) {
    if (t.id === 8) return [[0,0],[0,0],[0,0]]; // 差異在 wobble（B4）
    if (t.id === 7) // dvx ±1.5／dvy ±2（與 tank4/13 互換）
      return [[1.5*f,-2],[0,0],[-1.5*f,2]]; // W04 dvx=-1.5f(i-1) VA 0x41272c
    return [[2*f,-1.5],[0,0],[-2*f,1.5]]; // W03 dvx=-2f(i-1) VA 0x412322
  }
  if (shots === 2) {
    if (t.id === 9) return [[0,0],[2*f,0]]; // 第1發零偏移
    return [[0,0],[0,0]]; // tank12w2 零偏移，差異在 wobble
  }
  return [[0,0]];
}
function fire(b, t, angle, power, opts) { // P49-02 只排程pendingShot，pose5才生成 VA 0x409076
  if (!t.alive || b.ended || b.pendingShot) return false;
  power = clamp(Math.round(power), 1, t.def.max_power);
  // B53-04 VA 0x409076 第二發重讀同一組欄位：opts=雙發第二發沿用第一發附加旗標
  const fl = opts || { itemShot: t.pendingItemShot ?? null,
    fireAttach: t.fireAttach, poisonAttach: t.poisonAttach,
    amplifiedNext: t.amplifiedNext, throughTornado: t.throughTornado };
  if (!opts && t.autoDouble && t.autoDouble.angle != null)
    Object.assign(t.autoDouble, fl); // 第一發旗標存入雙發，第二發同等附加
  b.pendingShot = { t, angle, power, weapon: t.weapon, facing: t.facing, age: 0,
    itemShot: fl.itemShot ?? null, slope: slopeFor(b,t), // A03 凍結
    fireAttach: fl.fireAttach, poisonAttach: fl.poisonAttach,
    amplifiedNext: fl.amplifiedNext, throughTornado: fl.throughTornado };
  t.pendingItemShot = null;
  t.fireAttach = false; t.poisonAttach = false;
  t.amplifiedNext = false; t.throughTornado = false;
  t.fired = true;
  if (t.isPlayer && b.pendingShot.itemShot == null) { b.shots++; b._shotHitCounted = false; }
  stopMoveSfx(t); // S-18 切 action 停 Move 循環
  setAction(t, 3);
  b._camHold = false; // v52 開火後恢復追彈【適配：手動保持至開火】
  b.phase = "flying"; b.phaseT = 0;
  return true;
}
function spawnPendingShot(b) {
  const ps = b.pendingShot; if (!ps) return;
  b.pendingShot = null;
  const t = ps.t, angle = ps.angle, power = ps.power;
  t.weapon = ps.weapon; t.facing = ps.facing;
  const itemShot = ps.itemShot;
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
    // VA 0x413099 強化量；門檻伺服器決定【適配/待證據 W12】攻擊 +1/2、半徑 +1/10
    atk += Math.trunc(atk/2); rad += Math.trunc(rad/10);
  }
  const weaponByte = t.def.tail3[t.weapon];
  const center = shots === 2 ? 0 : Math.floor(shots/2); // B3 兩發 attach 在第1發
  const offsets = shotOffsets(t, shots);
  const m = muzzle(t);
  const v0 = initialVelocity(b,t,angle,power,ps.slope);
  for (let i=0;i<shots;i++) {
    b.projectiles.push({
      x:m.x, y:m.y,
      vx:v0.vx + offsets[i][0]/3, // dvx 已含 facing（9發不乘，B3）
      vy:v0.vy + offsets[i][1]/3,
      wobble: itemShot==null && t.weapon===2 && t.id===8 ? [-2,0,2][i]
            : itemShot==null && t.weapon===2 && t.id===12 ? [-1,1][i] : 0,
      wobbleTick: 0, tornadoCaptured: false, tornadoX: 0,
      owner:t, weapon:t.weapon, attack:atk, baseAttack:atk,
      radius:rad, baseRadius:rad, weaponByte,
      itemShot: i === 0 ? itemShot : null,
      // W10 固有附火/附毒與道具 attach 分開計 VA 0x4082a8/0x406c66
      attachFire: i===center && ps.fireAttach,
      attachPoison: i===center && ps.poisonAttach,
      inherentFire: i===center && itemShot==null && t.id===1 && t.weapon===2,
      inherentPoison: i===center && itemShot==null && t.id===5 && t.weapon===2,
      anim: 0, spin: 0, // W24 每彈自有 anim/自轉計數 VA 0x407003
      poisonArea: itemShot==null && t.id===2 && t.weapon===2,
      pierceStages: itemShot==null && t.weapon===1 ?
        (t.id===6 ? 4 : t.id===13 ? 3 : 0) : 0,
      homing: itemShot==null && t.weapon===2 && (t.id===6 || t.id===13),
      homed:false,
      mineShot: itemShot==null && t.id===9 && t.weapon===2,
      satelliteShot: itemShot==null && t.id===10 && t.weapon===2,
      moveFixShot: itemShot==null && t.id===11 && t.weapon===2,
      t:0, trail:[], amplified:itemShot==null && !!ps.amplifiedNext, done:false, // C1
      // v52 主彈 +0x70：單發/道具彈恆主、3發中心、9發 i4、t12w2 i0、t9w2 兩發皆主
      main: itemShot != null || shots === 1 ||
            (shots === 3 && i === 1) || (shots === 9 && i === 4) ||
            (shots === 2 && (t.id === 9 || i === 0)),
      windAcc: b.wind/900,
      grav: GRAV, throughTornado: itemShot==null && ps.throughTornado, // C1 fitem旗標恆0 VA 0x406f80
    });
    // D53-01 Homming 於追蹤彈生成當下每發播一次（tank13 ctor VA 0x40c42c、
    // tank6 ctor VA 0x40e6e8）；鎖定時無聲。同 id 重播停掉重頭（VA 0x405b40）
    if (itemShot == null && t.weapon === 2 && (t.id === 6 || t.id === 13))
      sfx("Homming.wav", 0.5);
  }
    // V53 上次力道標記僅本機開火更新 VA 0x40a0a3-0x40a0d6（本機送封包路徑，遠端/AI不覆寫）
    if (t.isPlayer) b.lastPowerMarkerX = 226 + Math.trunc(power * 320 / t.def.max_power);
  // P49-20 砲口flame定案不存在 VA 0x409076（flame僅爆炸碎片），已移除生成
  sfx(`Fire${t.id}-${t.weapon}.wav`, 0.8); // P49-02 Fire音於pose5 VA 0x4090af
}
function stepBallistic(p) {
  // VA 0x407100：原版每tick整段移動→取樣→加速。9子步+4a/9補償使
  // tick末位置/速度與原版等價（audit54 §5 證明）；tick內取樣點與事件
  // 時機為近似【適配 A10】，精確版須改 tick 模型（audit54 §5 規格）。
  const cx = p.tornadoCaptured ? 0 : 4*p.windAcc/3;
  const cy = p.tornadoCaptured ? 0 : 4*(p.grav ?? GRAV)/3;
  p.x += (p.vx-cx)/3; p.y += (p.vy-cy)/3; p.t++;
  if (!p.tornadoCaptured) {
    p.vx += p.windAcc/3; p.vy += (p.grav ?? GRAV)/3;
  }
}
function stepProjectile(b, p) {
  p.age = (p.age || 0) + 1; // frame 計（pierce 中斷 substep 也不偏移 tick 邊界）
  // VA 0x40e630/0x40c560 追蹤：vy>0、完成 1 tick（p.t>=9）後、只追一次
  if (p.homing && !p.homed && p.t >= 9 && p.t % 9 === 0 && p.vy > 0) {
    // A06 索敵中心=預測10tick後位置 VA 0x40c57c（vx為px/frame，*30）
    const cx = Math.trunc(p.x + p.vx * 30), cy = Math.trunc(p.y + p.vy * 30);
    let best=null,bestD2=150*150;
    for (const t of b.tanks) {
      const d2 = (t.x-cx)*(t.x-cx) + (t.y-cy)*(t.y-cy);
      if (d2 < bestD2) { bestD2=d2; best=t; }
    }
    if (best) {
      const dx=best.x-Math.trunc(p.x), dy=best.y-Math.trunc(p.y);
      const k = Math.abs(dx)+Math.abs(dy) < 70 ? 5 : 10;
      p.vx=dx/(k*3); p.vy=dy/(k*3);
      p.windAcc=0; p.grav=0; p.homed=true; p.homingTarget=best; // D53-01 鎖定無聲，Homming 於生成時播
    }
  }
  for (let s=0;s<3;s++) {
    const px = p.x, py = p.y;
    p.trail.push({x:p.x,y:p.y});
    if (p.trail.length > 40) p.trail.shift();
    stepBallistic(p);
    // B9 VA 0x407400：沿軌跡逐 1px 取樣（整數點），每點先地形後坦克（B11），
    // 命中座標取整；未命中才查增幅牆（B8：|x-wx|<=25，任意 y）
    const segDx = p.x - px, segDy = p.y - py;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(segDx), Math.abs(segDy))));
    for (let k=1;k<=steps;k++) {
      const ix = Math.round(px + segDx*k/steps);
      const iy = Math.round(py + segDy*k/steps);
      if (solidAt(b, ix, iy)) return impact(b, p, ix, iy, null);
      for (const t of b.tanks) { // B10 VA 0x414900：21x18 框，含射手與死者
        const tx = Math.round(t.x), ty = Math.round(t.y);
        if (ix >= tx-10 && ix <= tx+10 && iy >= ty-17 && iy <= ty)
          return impact(b, p, ix, iy, t);
      }
      if (!p.amplified) {
        for (const z of b.zones) {
          if (z.kind === "amplify" && Math.abs(ix - z.x) <= 25) {
            p.amplified = true;
            b.texts.push({x:ix,y:iy-20,text:"增幅！",color:"#ffe98a",t:0});
            break;
          }
        }
      }
    }
    // B12 VA 0x407353：出界消滅（不爆炸）；界外 100px 內風往圖內才可飛回
    if (p.y >= 960 || p.x < -100 || p.x >= b.worldW + 100 ||
        (p.x < 0 && b.wind <= 0) || (p.x >= b.worldW && b.wind >= 0)) {
      b.texts.push({x:clamp(p.x,40,b.worldW-40), y:b.worldH-40, text:"落空", color:"#bcd0ff", t:0});
      if (p.main) p.owner.lastMiss = { x:p.x, y:p.y, target: p.owner._aiTarget || enemiesOf(b,p.owner)[0] || null }; // AI53-05【適配】
      if (p.itemShot != null) b._lastItemShot = p.itemShot; // v50 測試修復：出界亦結算 bytes[4]
      return true;
    }
  }
  // ---- 以下每 tick（3 frame）執行一次 ----
  if (p.age % 3 === 0) {
    // W24 anim 每 tick +1 mod4、t1w1/t12w2 自轉 VA 0x407003
    p.anim = ((p.anim || 0) + 1) % 4;
    if ((p.owner.id === 1 && p.weapon === 1) || (p.owner.id === 12 && p.weapon === 2))
      p.spin = ((p.spin || 0) + 1) % 8;
    // W26 smoke/laser 尾跡逐格 VA 0x413970/0x413a10；W27 增幅 powerup VA 0x40701c
    if (p.itemShot == null && b.fxParticles.length < 240) {
      const key = p.owner.id + "-" + p.weapon;
      const SMOKE = ["1-2","4-1","4-2","5-1","5-2","6-1","7-1","7-2","13-1","13-2"];
      const LASER = ["8-1","8-2","10-1","10-2","12-1","12-2"];
      if (SMOKE.includes(key))
        b.fxParticles.push({kind:"smoke", x:p.x + Math.floor(Math.random()*19)-9,
          y:p.y + Math.floor(Math.random()*19)-9, t:0, max:999, frames:8,
          counter:Math.random()<0.5?-1:0}); // A36 VA 0x40f680
      else if (LASER.includes(key))
        b.fxParticles.push({kind:"laser", x:p.x, y:p.y, t:0, max:30, frames:10});
      if (p.amplified)
        b.fxParticles.push({kind:"powerup", x:p.x, y:p.y, t:0, max:24, frames:9});
    }
    // B7 VA 0x407145 龍捲風捕捉：僅看 x∈[tx-40,tx+40]，不看 y
    if (p.tornadoCaptured) {
      const tx = p.tornadoX;
      if (p.x < tx-40 || p.x > tx+40) {
        if (p.y < 50) { // 釋放，恢復一般加速度
          p.tornadoCaptured = false;
          p.windAcc = b.wind/900; p.grav = GRAV;
        } else { // 反 vx 並沿速度推進回界內，x/y 同步（VA 0x40728b/0x407306
          // 每圈 x100+=vx100 且 y100+=vy100，audit54 §4；同 tick 完成）
          p.vx = -p.vx;
          while (Math.trunc(p.x) < tx-40 || Math.trunc(p.x) > tx+40) {
            p.x += p.vx*3; p.y += p.vy*3;
          }
        }
      }
    } else {
      for (const z of b.zones) {
        if (z.kind !== "tornado" || p.x < z.x-40 || p.x > z.x+40) continue;
        if (p.throughTornado) { // VA 0x4071c0：只設增幅、不捕捉
          if (!p.amplified) {
            p.amplified = true;
            b.texts.push({x:p.x,y:p.y-20,text:"穿龍捲風增幅！",color:"#ffe98a",t:0});
          }
        } else {
          // 捕捉瞬間改速（px/tick 單位，現行 vx/vy 為 px/frame 須 ÷3 存回）
          // audit54 §5：原版捕捉在加速前（VA 0x407145），現行 tick 末已
          // 加速，先扣回本 tick 加速度（風 wind/100、重力 1 px/tick）
          let vxT = p.vx*3 - b.wind/100, vyT = -Math.abs(p.vy*3 - 1);
          if (vyT > -10) vyT = -10;
          vxT = vxT === 0 ? -7 : Math.sign(vxT) * clamp(Math.abs(vxT), 7, 15);
          p.vx = vxT/3; p.vy = vyT/3;
          p.tornadoCaptured = true; p.tornadoX = z.x;
        }
        break;
      }
    }
    // B4 VA 0x40e120/0x40c090 wobble：碰撞後 y+=3*wobble，每 6 tick 反號
    if (p.wobble && p._wobbleSkipAge !== p.age) { // A05 先反號後位移 VA 0x40e13d
      if (++p.wobbleTick > 5) { p.wobbleTick = 0; p.wobble = -p.wobble; }
      p.y += 3 * p.wobble;
    }
    if (p._wobbleSkipAge === p.age) p._wobbleSkipAge = -1; // impact 已套用（audit54 §5）
    p.x = Math.trunc(p.x); p.y = Math.trunc(p.y); // B03 tick末量化 VA 0x407578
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
  // audit54 §5：原版 wobble 在碰撞後、爆炸前 y+=3*w（VA 0x40e120），
  // 現行 impact 於子步觸發尚未套用本 tick wobble，於此補上（含反號
  // tick）；directTank 已以 wobble 前 y 判定，與原版一致。pierce 續飛
  // 時標記本 tick 已套用，tick 段不重複（狀態推進與 tick 段相同）。
  if (p.wobble) {
    if (++p.wobbleTick > 5) { p.wobbleTick = 0; p.wobble = -p.wobble; }
    y += 3 * p.wobble;
    p._wobbleSkipAge = p.age + ((3 - (p.age % 3)) % 3);
  }
  if (p.itemShot != null) b._lastItemShot = p.itemShot; // P47-09 bytes[4] 判定
  const item = p.itemShot;
  // D53-08 基底 bullet update 先播 Bomb（VA 0x40713c），子類爆炸函式才做
  // 護盾檢查（VA 0x407e60）：護盾擋下 Bomb 音照播（B19）
  // S-13 道具彈命中一律 Bomb1-1（VA 0x40d5a5）；S-14 地雷命中即播 Bomb9-2
  sfx(p.itemShot != null ? "Bomb1-1.wav" : `Bomb${owner.id}-${p.weapon}.wav`, 0.85);
  // B19 VA 0x4075a6：命中點護盾檢查，任一台在 effR 內有盾→
  // 全部消耗、子彈消滅：不爆炸、不挖地、不傷人、不觸發 attach/埋雷
  if (item == null && !p.satelliteShot) {
    const shieldRadius = p.pierceStages > 0
      ? Math.max(1, Math.trunc(p.baseRadius * p.pierceStages / 4))
      : p.radius;
    if (shieldCancelsExplosion(b, x, y, shieldRadius)) {
      // v52 護盾取消不搶鏡頭（原版 setFocus 無 impact 呼叫點）
      checkBattleEnd(b);
      return true;
    }
  }
  const allNear = () => aliveTanks(b).filter(t =>
    (t.x-x)*(t.x-x) + (t.y-y)*(t.y-y) <= 10000);
  const finishAttach = () => { // W10 各生一次
    if (p.attachFire) createFire(b,x,y,owner);
    if (p.inherentFire) createFire(b,x,y,owner);
    if (p.attachPoison) createPoisonCloud(b,x,y,owner);
    if (p.inherentPoison) createPoisonCloud(b,x,y,owner);
  };
  // AD-02【適配明標】道具彈/衛星彈視覺爆炸圖 explos 18tick（item29/32/21/18 等、
  // satelliteShot）；原版道具彈命中走 FItem 子類，各路徑圖種/長度未逐一查證（待證據）
  const visualFx = r => b.explosions.push( // B24 僅視覺【適配】，不挖地
    {x, y, r, t:0, max:54, fx:"explos"});
  if (item === 29) { // B28 VA 0x40d6d0：不夾 x、不吸附地表
    visualFx(26);
    if (owner.alive) {
      const gy = groundY(b, x, y - 15);
      if (gy != null && gy < y) {
        owner.x = x + (p.vx >= 0 ? -1 : 1); owner.y = y + 16;
        owner.falling = true; owner.fallSpeed = 1; owner.vx = 0; owner.vy = 1;
      } else {
        owner.x = x; owner.y = y;
        owner.falling = false; owner.fallSpeed = 0; owner.vx = 0; owner.vy = 0;
        settleTank(b, owner);
      }
      toast(`${owner.name} 傳送完成`);
    }
  } else if (item === 32) {
    visualFx(30);
    createSatellite(b,x,y,owner,false,true); // C-E22 道具32 恆 270
  } else if (item === 21) {
    visualFx(34);
    // B53-07 VA 0x415610/0x402b90：單一實體，存續中重建只重置counter(=4→rounds3+just)，不移位不疊加
    { const ez = b.zones.find(z => z.kind === "tornado");
      if (ez) { ez.rounds = 3; ez.justCreated = true; }
      else b.zones.push({kind:"tornado", x, y, r:55, rounds:3, owner, justCreated:true,counter:0,phase:0}); }
    sfxLoop("Wind.wav", 0.7, true); // AU-08 // S-17 龍捲風循環（VA 0x415628）
  } else if (item === 18) {
    visualFx(30);
    // B53-07 VA 0x415640/0x402b90：增幅牆同龍捲，單一實體只重置持續
    { const ez = b.zones.find(z => z.kind === "amplify");
      if (ez) { ez.rounds = 3; ez.justCreated = true; }
      else b.zones.push({kind:"amplify", x, y, r:55, rounds:3, owner, justCreated:true,counter:0,phase:0}); }
    sfxLoop("Firewall.wav", 0.7, true); // AU-08 // S-17 增幅牆循環（VA 0x415658）
  } else if (item != null) {
    visualFx(36);
    const targets = allNear();
    if (item === 2) {
      targets.forEach(t => {
        const before = t.hp;
        t.hp = Math.min(t.maxHp, t.hp + Math.trunc(t.maxHp*0.3));
        healTankNum(t, t.hp - before); // T41/T42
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
      centerCamOn(b, owner); // VA 0x40db48 召喚 focus 射手 flag=0
      targets.forEach(t => {
        t.x = owner.x; t.y = owner.y;
        t.vx = 0; t.vy = 0; t.fallSpeed = 0; t.falling = false;
        settleTank(b, t);
        toast(`${t.name} 被召喚到射手位置`);
      });
    } else if (item === 33) {
      targets.forEach(t => { t.shieldTimer = 10;
        b.texts.push({x:t.x,y:t.y-60,text:"護盾",color:"#9fe8ff",t:0}); });
    } else if (item === 34) {
      targets.forEach(t => { applyEffect(b,t,"powerUp",1);
        b.texts.push({x:t.x,y:t.y-60,text:"力量提升",color:"#ffe98a",t:0}); });
    }
  } else if (p.mineShot && !directTank) {
    const gy = groundY(b,x,y); // B20 VA 0x40e378：埋雷 y=groundY(hitX,hitY)
    b.mines.push({x,y:gy==null?y:gy,owner,weaponByte:p.weaponByte,bornAt:b.time});
    b.texts.push({x,y:y-24,text:"地雷",color:"#ffe98a",t:0});
  } else if (p.satelliteShot) {
    visualFx(24); // 子彈本身不挖地，衛星結算才破壞（B21/B24）
    createSatellite(b,x,y,owner,p.amplified); // 坦克10w2 增幅→405
  } else if (p.pierceStages > 0) { // B13 分母一律 4、無免疫時間
    const stages = p.pierceStages;
    const atk = Math.trunc(p.baseAttack * stages / 4);
    const rad = Math.max(1, Math.trunc(p.baseRadius * stages / 4));
    explode(b,x,y,rad,atk,owner,{amplified:p.amplified,weaponByte:p.weaponByte,fxTank:owner.id,fxWeapon:p.weapon});
    p.pierceStages--;
    if (p.pierceStages > 0) {
      p.x=x; p.y=y; // A07 續飛起點=命中像素、回退本substep加速 VA 0x407122
      if (!p.tornadoCaptured) { p.vx-=p.windAcc/3; p.vy-=(p.grav??GRAV)/3; }
      // v52 pierce 續飛不搶鏡頭，子彈 update 跟隨（VA 0x4073ea）
      checkBattleEnd(b);
      return false;
    }
    finishAttach();
  } else {
    explode(b,x,y,p.radius,p.attack,owner,
            {amplified:p.amplified,weaponByte:p.weaponByte,
             fxTank:owner.id,fxWeapon:p.weapon,
             dyOff: p.mineShot ? 0 : 17}); // B16 tank9w2 直擊 dy+0
    if (p.poisonArea) applyPoisonArea(b,x,y,p.radius);
    if (p.moveFixShot) {
      aliveTanks(b).forEach(t => {
        if ((t.x-x)*(t.x-x)+(t.y-y)*(t.y-y) < p.radius*p.radius)
          applyEffect(b,t,"moveLock",3); // W15 固定3回合 VA 0x40f230
      });
    }
    finishAttach();
  }
  if (item != null || p.mineShot || p.satelliteShot) finishAttach();
  if (item == null) {
    const hitFoe = (directTank && directTank.team !== owner.team) ||
      enemiesOf(b,owner).some(t=>Math.hypot(t.x-x,t.y-y)<p.radius);
    if (hitFoe && owner.isPlayer && !b._shotHitCounted) { b.hits++; b._shotHitCounted = true; }
    if (p.main) { // AI53-05【適配】僅主彈寫 lastMiss、目標為實際瞄準對象
      owner.lastMiss = hitFoe ? null
        : { x, y, target: owner._aiTarget || enemiesOf(b,owner)[0] || null };
    }
  }
  // v52 爆炸不搶鏡頭：focus 停在子彈最後位置（原版無 impact setFocus），
  // 下回合 flag=1 snap 至行動坦克，避免多發逐發跳焦點。
  checkBattleEnd(b);
  return true;
}
function delayForTurn(t) {
  // VA 0x40b040；時間項 ((401-remainingTicks)/20)*10（魔數除法核對）
  // AI53-14【適配】AI 呈現加速，delay 時間項以等效人類 tick（調角+蓄力）計
  const elapsedTicks = Math.min(401, Math.max(Math.floor((t.turnTime||0)/3),
    t.isPlayer ? 0 : (t._aiEquivTicks || 0)));
  return 500 + t.def.delay
    + Math.floor(elapsedTicks/20)*10
    + Math.floor((t.moveTicks||0)/6)*10
    + (t.fired ? (t.weapon===2 ? 200 : 100) : 0)
    + (t.usedItem ? 200 : 0);
}
function delayLevel(t) { // P47-14 level=4-min(5,trunc((delay-500)/120)) VA 0x40b200；顯示用途待證據
  return 4 - Math.min(5, Math.trunc((delayForTurn(t) - 500) / 120));
}
function afterShot(b) {
  const t = b.current;
  b._deferEnd = 0; // T48-10 回合結束判定點
  if (checkBattleEnd(b)) return;
  if (t && t.alive && t.autoDouble && t.autoDouble.angle != null) {
    const shot = t.autoDouble; t.autoDouble = null;
    toast(`${t.name} 雙發彈：同角度同力量再射一次`);
    b.phase = "autoFire"; b.phaseT = 0; b.autoShot = { t, ...shot };
    return;
  }
  if (t) { t.delayLevel = delayLevel(t); // P48-03 level死儲存 VA 0x40b200
    if (t.isPlayer) b.hudDelay = delayForTurn(t); // P48-03 HUD=最近回合delay VA 0x40b277
    t.delayAcc += delayForTurn(t); }
  const alive = aliveTanks(b);
  if (alive.length) {
    const minDelay = Math.min(...alive.map(x=>x.delayAcc));
    alive.forEach(x => x.delayAcc -= minDelay);
  }
  nextTurn(b);
}
function trySteal(b, actor, itemId) {
  // P48-01 竊取攔截 VA 0x415920/0x4161a0：掃描不分隊、無id例外(B53-05)；排除使用者本人【適配邊界】
  const thief = b.tanks.find(x => x.alive && x !== actor && x.stealRounds > 0);
  if (!thief) return null;
  thief.stealRounds = 0;
  if (thief.items.length < 4) thief.items.push(itemId);
  else if (thief.isPlayer) {
    S.gold = Math.min(999999999, S.gold + ITEM_DEFS[itemId].price); persist();
  }
  thief.itemup = { id:itemId, t:0 }; setAction(thief, 6);
  // audit54 §7：竊取攔截對竊取者 setFocus flag=1 snap（VA 0x415a7f/
  // 0x4162ee，推翻 v52 誤判）；_camHold 為 HTML 適配守衛，原版無條件
  if (!b._camHold) centerCamOn(b, thief, 1);
  toast(`${thief.name} 竊取了 ${ITEM_DEFS[itemId].name}！`, 2600);
  refreshHudItems();
  return thief;
}
function useItem(b, t, idx) {
  if (t.usedItem || idx < 0 || idx >= t.items.length || !t.alive) return false;
  if (b.phase !== "aim" && b.phase !== "aiThink") return false;
  const id = t.items[idx];
  const def = ITEM_DEFS[id];
  // C-E8 VA 0x414c77/0x414c1c：成功用道具累積半價入獎勵 pool
  // （投射道具於使用當下計；default 失敗路徑不呼叫）
  const addPool = () => {
    b.rewardPool = (b.rewardPool || 0) + Math.floor(def.price / 2);
  };
  if (trySteal(b, t, id)) { // P48-01 原效果取消、道具轉入竊取者
    t.items.splice(idx,1); t.usedItem = true;
    refreshHudItems(); refreshWeaponBtns();
    return "stolen"; // AI53-03【適配】與成功使用區分，AI 不保留原意圖
  }
  t.items.splice(idx,1); t.usedItem = true;
  toast(`${t.name} 使用 ${def.name}`);
  // v45 itemup 頭上動畫（道具22/23例外 VA 0x415bad；全隊道具複製同隊）
  if (id !== 22 && id !== 23) {
    t.itemup = { id, t:0 }; setAction(t, 6);
    if (id === 3 || id === 27)
      alliesOf(b,t).forEach(a => { if (a !== t) a.itemup = { id, t:0 }; });
  }
  // byte9=1 為投射道具（VA 0x415750）；其餘立即生效
  switch(id) {
    case 0: { const b0 = t.hp; t.hp = Math.min(t.maxHp, t.hp + Math.trunc(t.maxHp*0.2)); healTankNum(t, t.hp-b0); break; }
    case 1: {
      const b1 = t.hp;
      t.hp = Math.min(t.maxHp, t.hp + Math.trunc(t.maxHp*0.4));
      healTankNum(t, t.hp - b1); }
      t.fired = false;
      addPool();
      afterShot(b); return true;
    case 3: // byte8 immediate（VA 0x416068）：用後立即結束回合，同 idx1
      alliesOf(b,t).forEach(a => { const ba = a.hp;
        a.hp = Math.min(a.maxHp, a.hp + Math.trunc(a.maxHp*0.2));
        healTankNum(a, a.hp - ba); });
      t.fired = false;
      addPool();
      afterShot(b); return true;
    case 4: t.shieldTimer = 10; break;
    case 5: applyEffect(b,t,"invisible",2); t.active.invisible = true; break; // B53-01 counter=3 VA 0x415e69：立即active+後續2回合
    case 15: t.fireAttach = true; break;
    case 16: t.poisonAttach = true; break;
    case 17: applyEffect(b,t,"moveUp",3); t.active.moveUp = true; // B53-02 counter=4 VA 0x415e96：使用回合+後續3
      t.moveLeft *= 2; break; // VA 0x415e96：目前剩餘移動量立即×2
    case 19: b.snowRounds = 4; b._snowJust = false; break; // B53-10/11 VA 0x4155e0 只寫counter，火/毒結算才清；清just旗標防多1回合
    case 20: b.fogRounds = 4; b._fogJust = false; break; // B53-11 VA 0x4155f0 counter覆寫4，清just旗標
    case 22: // T48-05 同隊全員counter=10全場遞減 VA 0x415efd
      alliesOf(b,t).forEach(a => { a.eavesdropRounds = 10; }); break;
    case 23: // P48-01 竊取counter=2 VA 0x415f53
      t.stealRounds = 2;
      toast(`${t.name} 竊取待命：下一個人使用的道具將被竊取`, 2600);
      break;
    case 24: t.autoDouble = { pending:true }; break;
    case 25: t.amplifiedNext = true; t.powerMul = 1.5; break;
    case 26: b.wind = -b.wind; break; // B53-08 VA 0x415f92 僅風力取負，漂移方向/倒數不動
    case 27: // T48-06 counter=10全場遞減 VA 0x415fa3；P48-15 清全域霧 VA 0x416001
      alliesOf(b,t).forEach(a => { a.defogRounds = 10; });
      // B53-09 VA 0x415ffb-0x416025：僅使用者與本機玩家同隊才清全域霧
      { const me27 = b.tanks.find(x => x.isPlayer);
        if (me27 && t.team === me27.team) { b.fogRounds = 0; b._fogJust = false; } }
      break;
    case 35: t.throughTornado = true; break; // VA 0x416062：只穿龍捲風+增幅，風力不歸零
    default:
      if (t.pendingItemShot != null) { toast("已有待發投射道具"); t.items.splice(idx,0,id); t.usedItem=false; return false; }
      t.pendingItemShot = id; break;
  }
  addPool();
  return true;
}
function updateObjects(b, dt, seg) {
  if (b.ended) return;
  // T48-01 實體type次序 VA 0x402cf0：毒雲100→火災150→(子彈300)→地雷/地面箱400
  // →(坦克1000)→衛星/直升機1050→zone1100→落下箱1200；seg分段由updateBattle依序呼叫
  if (!seg || seg === "pre") {
    // zone動畫counter/phase A33/A34（每tick）
    if (b.time % 3 < dt) for (const z of b.zones) {
      if (z.kind === "tornado") {
        z._flip = !z._flip;
        if (z._flip) z.counter = ((z.counter || 0) + 1) % 4;
        z.phase = ((z.phase || 0) + 8) % 74;
      } else if (z.kind === "amplify") {
        z.counter = ((z.counter || 0) + 1) % 5;
        z.phase = ((z.phase || 0) + 5) % 75;
      } // D53-13 poison counter 不在此獨立遞增，與傷害共用 timer 計數（下）
    }
    // 毒雲 VA 0x40b380：隨風漂移、每8tick矩形結算扣1/2（雪天清除在結算，T48-07）
    // D53-13 counter [+0x40] 每 tick +1 mod8、回 0 傷害、frame=counter/2：
    // counter 由同一 timer 計數推導（floor(timer/3)%8），不依建立 frame 相位偏移
    for (const z of b.zones) {
      if (z.kind !== "poison") continue;
      z.x += b.wind/40 * dt/3;
      z.timer = (z.timer || 0) + dt;
      z.counter = Math.floor(z.timer / 3) % 8;
      if (z.timer >= 24) {
        z.timer -= 24;
        z.counter = Math.floor(z.timer / 3) % 8; // 回 0 傷害，frame 同步回 0
        for (const t of aliveTanks(b)) {
          if (t.y-17 <= z.y+20 && t.y >= z.y-20 &&
              t.x+10 >= z.x-40 && t.x-10 <= z.x+40) {
            const dmg = (t.def.tail3[0] & 8) ? 1 : 2;
            damageTankRaw(b,t,dmg,z.owner,"毒雲","env");
          }
        }
      }
    }
    // 火災 VA 0x40ba90：每18tick傷害
    for (const f of [...b.fires]) {
      const fgy = groundY(b, f.x, f.y - 5);
      if (fgy == null || fgy > f.y) {
        b.fires = b.fires.filter(o => o !== f);
        continue;
      }
      f.y = fgy;
      f.timer += dt;
      // D53-13 counter 與 timer 同步：frame=counter，timer 回捲（counter 回 0）才傷害
      f.counter = Math.floor(f.timer / 3) % 18;
      f.animPhase = f.counter;
      if (f.timer >= 54) {
        f.timer -= 54;
        f.counter = Math.floor(f.timer / 3) % 18;
        f.animPhase = f.counter;
        for (const t of aliveTanks(b)) {
          if (Math.abs(t.x-f.x) <= 10 && t.y >= f.y-17 && t.y <= f.y+2) {
            const dmg = (t.def.tail3[0] & 4) ? 1 : t.id === 11 ? 4 : 2;
            damageTankRaw(b,t,dmg,f.owner,"火","env");
          }
        }
      }
    }
    if (seg) return;
  }
  if (!seg || seg === "mine") {
    // 地雷 VA 0x40e850；T48-02 同tick觸發檢查（無bornAt守衛）
    b.mines = b.mines.filter(m => {
      const gy = groundY(b, m.x, m.y - 2);
      if (gy == null || gy > m.y) {
        b.explosions.push({x:m.x,y:m.y,r:30,t:0,max:84,fx:"explo"}); // A29 28tick
        return false;
      }
      const triggers = aliveTanks(b).filter(t =>
        t.id !== 8 && t.id !== 11 && t.x >= 0 && t.x <= b.worldW && t.y <= 960 &&
        (t.x-m.x)*(t.x-m.x) + (t.y-m.y)*(t.y-m.y) < effR2Of(30)/4);
      if (!triggers.length) return true;
      if (consumeShieldsInRange(b, m.x, m.y, effR2Of(30))) return false;
      explode(b,m.x,m.y,30,320,m.owner,{mode:"mine",weaponByte:m.weaponByte,
              label:"地雷",onlyTanks:triggers});
      return false;
    });
    // 地面道具箱 VA 0x40cfa0：落地後下一tick才檢查（type400<1200，T48-02）
    if (b.groundBoxes) b.groundBoxes = b.groundBoxes.filter(box => {
      if (b.time - (box.bornAt || 0) < 3) return true;
      // v50 寶箱吃不到修復：拾取先於地面消失爆炸判定；y 容差放寬至坦克高
      // 【適配】原版 boxY-8..+2 VA 0x40d056，斜坡上 |dx|<=26 時地表高差可逾窗
      const picker0 = aliveTanks(b).find(t =>
        Math.abs(t.x-box.x) <= 26 && t.y >= box.y-18 && t.y <= box.y+8);
      if (picker0) {
        const itemId = Math.floor(Math.random()*36);
        if (picker0.items.length < 4) {
          picker0.items.push(itemId);
          picker0.itemup = { id:itemId, t:0 };
          toast(`${picker0.name} 拾得道具箱：${ITEM_DEFS[itemId].name}`,2200);
        } else if (picker0.isPlayer) {
          // B53-06 VA 0x40ad50：滿欄換全價僅本機拾取者；B53-12 VA 0x40adef→0x40aca0 清隱形+金額浮字
          S.gold = Math.min(999999999, S.gold + ITEM_DEFS[itemId].price); persist();
          delete picker0.effects.invisible;
          if (picker0.active) delete picker0.active.invisible;
          if (!picker0.dmgNum || picker0.dmgNum.t >= 120) picker0.dmgNum = { value: 0, t: 0 };
          picker0.dmgNum.value += ITEM_DEFS[itemId].price; picker0.dmgNum.t = 0;
          toast(`${picker0.name} 道具欄已滿，寶箱換成金幣 ${ITEM_DEFS[itemId].price}`,2200);
        } else {
          toast(`${picker0.name} 道具欄已滿，寶箱消失`,2200); // B53-06 AI滿欄不給玩家錢
        }
        b.explosions.push({x:box.x,y:box.y-10,r:24,t:0,max:54,fx:"explos"}); // AD-02【適配】拾箱 explos54，原版有無待證據
        refreshHudItems();
        return false;
      }
      const gy = groundY(b, box.x, box.y - 1);
      if (gy == null || gy > box.y) {
        if (consumeShieldsInRange(b, box.x, box.y, 2500)) return false;
        b.explosions.push({x:box.x,y:box.y,r:30,t:0,max:54,fx:"explos"}); // AD-02【適配】地面箱消失 explos54（落箱落地 explos 圖 VA 0x40cfa0，長度待證據）
        destroyTerrain(b, box.x, box.y, 30);
        for (const t of aliveTanks(b)) {
          const dist = Math.hypot(t.x-box.x, t.y-box.y+17);
          if (dist < Math.sqrt(500)) {
            const dmg = Math.trunc(t.def.defense *
              Math.trunc(Math.sqrt(500)-dist) / 10);
            damageTankRaw(b,t,dmg,null,"道具箱","shell");
          }
        }
        aliveTanks(b).forEach(t=>settleTank(b,t));
        return false;
      }
      return true; // 無人拾取留地面箱 VA 0x40cfa0；竊取不攔 VA 0x40d020
    });
    if (seg) return;
  }
  if (!seg || seg === "sat") {
    // 衛星 VA 0x40ca50：下降13tick、鎖定6+11tick、雷射10tick，r66/atk270
    b.satellites = b.satellites.filter(sat => {
      sat.t += dt;
      if (sat.phase === "descend" && sat.t >= 39) { sat.phase="lock"; sat.t=0; const gy2=groundY(b,sat.x,48); sat.y=gy2==null?960:Math.min(gy2,960); } // A09 目標y下降結束才算 VA 0x40ca84
      else if (sat.phase === "lock") {
        if (!sat.lockChecked && sat.t >= 18) {
          sat.lockChecked = true;
          sat.shieldCancelled = consumeShieldsInRange(b, sat.x, sat.y, 2500);
        }
        if (sat.t >= 51) {
          sat.phase="laser"; sat.t=0;
          if (!b._camHold) setFocus(b, sat.x, sat.y, 1); // VA 0x40cae5 flag=1 snap
          if (!sat.shieldCancelled) {
            // P49-06 道具32與坦克10w2同ion實體，爆炸圖一律BL覆寫 VA 0x40cb64
            explode(b,sat.x,sat.y,66,sat.amplifiedDamage?405:270,sat.owner,
                    {mode:"satellite",label:"衛星",noTerrain:false,
                     fxTank:10,fxWeapon:2});
          }
        }
      } else if (sat.phase === "laser" && sat.t >= 30) return false;
      return true;
    });
    if (seg) return;
  }
  if (!seg || seg === "fall") {
    // 落下道具箱 VA 0x40d4f0/0x40b770；T48-07 落地/出界才beginTurn
    const fb = b.fallingBomb;
    if (fb) {
      fb.t += dt;
      if (fb.phase === "warn") {
        // v52 warn 期 focus 停在生成 snap (x,0)，不逐幀搶（VA 0x41401c）
        if (fb.t >= 111) { fb.phase="fall"; fb.t=0; }
      } else {
        // C2 tick步進 VA 0x40b770：y+=vy;vy++;x+=floor(wind/2)/10；落地y>gy
        fb.heliT = (fb.heliT || 0) + dt;
        if (fb.heliT >= 78 && !fb._heliDone) { fb._heliDone = true; stopSfx("heli.wav"); }
        if (!b._camHold) centerCamOn(b,fb); // VA 0x40b809 flag=0
        if (fb.t % 3 === 0) {
          if (fb.y >= 960 || fb.x < 0 || fb.x >= b.worldW) {
            b.fallingBomb = null;
            if (!b.ended) beginTurn(b, fb.pendingFirst);
          } else {
            const yPrev = fb.y;
            fb.y += fb.vy; fb.vy++;
            fb.x += Math.floor(b.wind/2)/10;
            const gy = groundY(b, Math.trunc(fb.x), yPrev - 2);
            if (gy != null && fb.y > gy) {
              b.groundBoxes.push({x:Math.trunc(fb.x), y:gy, bornAt:b.time});
              b.fallingBomb = null;
              if (!b.ended) beginTurn(b, fb.pendingFirst);
            }
          }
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
    const px = p.x, py = p.y;
    stepBallistic(p);
    const segDx = p.x - px, segDy = p.y - py;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(segDx), Math.abs(segDy))));
    for (let k=1;k<=steps;k++) {
      const ix = Math.round(px + segDx*k/steps);
      const iy = Math.round(py + segDy*k/steps);
      if (solidAt(b, ix, iy)) return { x:ix, y:iy, hit:null };
      for (const o of b.tanks) {
        const tx = Math.round(o.x), ty = Math.round(o.y);
        if (ix >= tx-10 && ix <= tx+10 && iy >= ty-17 && iy <= ty)
          return { x:ix, y:iy, hit:o };
      }
    }
    if (p.y >= 960 || p.x < -100 || p.x >= b.worldW + 100 ||
        (p.x < 0 && b.wind <= 0) || (p.x >= b.worldW && b.wind >= 0))
      return { x:p.x, y:p.y, hit:null };
  }
  return { x:p.x, y:p.y, hit:null };
}
function aiChooseShot(b, t, target, opts = {}) {
  // AI53-01/02/04/05/06【適配】mode 分敵/自瞄/傳送；傻瓜目標豁免友軍罰；
  // 固角/能源破壞先約束搜尋域；lastMiss 不再平移全知搜尋解
  const mode = opts.mode || "enemy";
  const diff = DIFFS[S.difficulty];
  const pers = PERSONALITY[t.id];
  const aMin = t.def.angle_min, aMax = t.def.angle_max;
  const pref = clamp(pers.anglePref, aMin, aMax);
  let errMul = 1;
  if (effectActive(t,"vertigo")) errMul *= 1.8; // P47-13【適配】
  if ((b.fogRounds > 0 || effectActive(t,"fog")) && !effectActive(t,"defog")) errMul *= 1.7; //【適配】
  if (effectActive(t,"reverse")) errMul *= 2.2; //【適配】
  if (mode === "enemy" && target && effectActive(target,"invisible")) errMul *= 2.6; //【適配】
  errMul = Math.min(errMul, 4); // AI53-16【適配】誤差倍率上限，避免乘法堆疊成亂射
  const weaponRadius = t.weapon === 1 ? t.def.weapon1_radius : t.def.weapon2_radius;
  // AI53-06【適配】評分半徑依實際效果：投射道具100、衛星66、zone55、傳送落點
  const pend = t.pendingItemShot;
  const radius = pend == null ? weaponRadius
    : pend === 32 ? 66 : (pend === 18 || pend === 21) ? 55
    : pend === 29 ? 0 : 100;
  // AI53-13【適配】霧/隱形時目標位置加噪聲且不給直擊獎勵（全知搜尋補償）
  const hiddenSigma = mode !== "enemy" || diff.aimErr ? 0
    : (target && effectActive(target,"invisible")) ? 70
    : ((b.fogRounds > 0 || effectActive(t,"fog")) && !effectActive(t,"defog")) ? 50 : 0;
  const aimSigma = mode === "enemy" ? (diff.aimErr || hiddenSigma) : 0;
  const aimX = target.x + (aimSigma ? gauss()*aimSigma : 0);
  const aimY = (target.y-14) + (hiddenSigma ? gauss()*hiddenSigma*0.5 : 0);
  const shots = pend == null ? (WEAPON_SHOTS[t.id]||[1,1])[t.weapon-1] : 1;
  function score(angle, power) {
    const land = simulateShot(b, t, angle, power, diff.windFix);
    const distAim = Math.hypot(land.x-aimX, land.y-aimY);
    let s;
    if (mode === "self") {
      // AI53-01/09 落點距自己越近越好；直擊敵人/敵人在效果半徑內重罰
      s = distAim;
      if (land.hit && land.hit.alive && land.hit.team !== t.team) s += 500;
      for (const f of enemiesOf(b,t))
        if (Math.hypot(land.x-f.x, land.y-(f.y-14)) <= 100) s += 320;
    } else if (mode === "escape") {
      s = distAim;
      if (land.hit && land.hit.alive) s += 500; // 不傳送到任何坦克身上
      if (Math.hypot(land.x-t.x, land.y-(t.y-14)) < 100) s += 260;
      for (const a of alliesOf(b,t)) {
        if (a === t) continue;
        if (Math.hypot(land.x-a.x, land.y-(a.y-14)) < 60) s += 320;
      }
    } else {
      if (!aimSigma && land.hit === target) s = -120;
      else if (land.hit && land.hit.team === t.team && land.hit !== t) s = 500; // 誤傷友軍（含死者濺射風險）重罰
      else if (!aimSigma && land.hit && land.hit.alive && land.hit.team !== t.team) s = -40;
      else s = distAim; // AI53-06 直擊死敵人不獎勵，以距離評分
      const selfDist = Math.hypot(land.x-t.x, land.y-(t.y-14));
      if (selfDist < radius + 30) s += 260;
      let nearestAlly = selfDist;
      for (const a of alliesOf(b,t)) {
        if (a === t) continue;
        const d = Math.hypot(land.x-a.x, land.y-(a.y-14));
        nearestAlly = Math.min(nearestAlly, d);
        if (opts.stupidTarget && a === target) continue; // AI53-02 傻瓜目標豁免濺射罰
        if (d < radius + 20) s += 320;
      }
      // AI53-06 多發散布風險依落點距自己/隊友距離，非所有候選同值常數
      if (shots > 1)
        s += (shots-1) * Math.max(0, radius + 60 - nearestAlly) * 0.5;
    }
    s += Math.abs(angle - pref) * (diff.prefW ?? 0.22);
    return { angle, power, score:s, land };
  }
  // AI53-04 搜尋域先套固角/能源破壞約束
  const angleLock = effectActive(t,"angleLock");
  const pMax = t.def.max_power;
  const pMin = effectActive(t,"powerHalf") ? Math.floor(pMax/2) : 1;
  const loA = angleLock ? t.angle : aMin, hiA = angleLock ? t.angle : aMax;
  let best = null;
  for (let angle=loA; angle<=hiA; angle+=4)
    for (let power=Math.max(2,pMin); power<=pMax; power+=2) {
      const r = score(angle, power);
      if (!best || r.score < best.score) best = r;
    }
  for (const power of [pMin, pMax]) { // 步2可能跳過 pMin/pMax，補評確保可達
    const r = score(best.angle, power);
    if (r.score < best.score) best = r;
  }
  for (let angle=Math.max(loA,best.angle-4); angle<=Math.min(hiA,best.angle+4); angle+=1)
    for (let power=Math.max(pMin,best.power-2); power<=Math.min(pMax,best.power+2); power+=1) {
      const r = score(angle, power);
      if (r.score < best.score) best = r;
    }
  const boundedGauss = () => clamp(gauss(), -2.2, 2.2);
  best.angle = angleLock ? t.angle :
    clamp(best.angle + boundedGauss()*diff.angleErr*errMul, aMin, aMax);
  best.power = clamp(best.power + boundedGauss()*diff.powerErr*errMul, pMin, pMax);
  return best;
}
function aiPlanTurn(b, t) {
  const diff = DIFFS[S.difficulty];
  const pers = PERSONALITY[t.id];
  t._aiEquivTicks = 0; // AI53-14【適配】
  let foes = enemiesOf(b,t);
  if (!foes.length) return null;
  // AI53-18【適配】解毒後重規劃保留原目標/武器，不全套重擲
  const resume = (t.usedItem && t._aiResume && t._aiResume.target &&
    t._aiResume.target.alive) ? t._aiResume : null;
  // 傻瓜效果：可能把友軍當目標；隱形目標優先序降低
  let stupidTarget = false;
  if (!resume && effectActive(t,"stupidity") && Math.random() < 0.4) {
    const allies = alliesOf(b,t).filter(a=>a!==t);
    if (allies.length) { foes = allies; stupidTarget = true; }
  }
  let target = resume ? resume.target : foes[0];
  if (!resume) {
    // AI53-12【適配】選目標計 dy/殘血/護盾，不只水平距離
    const targetScore = f => Math.abs(f.x-t.x) + Math.abs(f.y-t.y)*0.3
      - Math.max(0, 300-f.hp)*0.5 + (f.shieldTimer > 0 ? 150 : 0)
      + (S.difficulty==="hard" ? f.hp*0.25 : 0)
      + (effectActive(f,"invisible") ? 420 : 0);
    for (const f of foes) if (targetScore(f) < targetScore(target)) target = f;
    if (stupidTarget && target.team === t.team) { /* 傻瓜目標保留 */ }
    else stupidTarget = false;
  }
  t.facing = target.x >= t.x ? 1 : -1;
  // 武器選擇：AI53-15【適配】期望傷害計 delay 成本/半徑/多發破盾，困難確定性
  const shots = WEAPON_SHOTS[t.id] || [1,1];
  const dmg1 = t.def.weapon1_attack * shots[0];
  const dmg2 = (t.id === 9 ? 160 : t.def.weapon2_attack) * shots[1];
  const dist0 = Math.abs(target.x - t.x);
  if (resume) t.weapon = resume.weapon;
  else {
    const val1 = dmg1 + t.def.weapon1_radius*0.5 +
      (target.shieldTimer > 0 ? (shots[0]-1)*30 : 0);
    const val2 = dmg2 - 40 + t.def.weapon2_radius*0.5 +
      (target.shieldTimer > 0 ? (shots[1]-1)*30 : 0);
    if (S.difficulty === "hard") t.weapon = val2 > val1 ? 2 : 1;
    else {
      let w2prob = val2 / Math.max(1, val1 + val2);
      if (target.hp < dmg2 && dist0 < 520) w2prob += 0.22;
      if (dist0 > 760) w2prob -= 0.15;
      t.weapon = Math.random() < clamp(w2prob, 0.08, 0.85) ? 2 : 1;
    }
  }
  // AI53-10【適配】移動擲骰與道具17共用，避免白用
  const moveRoll = Math.random() < diff.moveSmart;
  // 道具決策（優先序：保命 > 輔助 > 攻擊）
  // AI53-16/18【適配】保命道具不受 itemSmart gate；已用道具不再決策
  let itemIdx = -1;
  const hpFrac = t.hp/t.maxHp;
  const find = id => t.items.indexOf(id);
  const foeNear110 = enemiesOf(b,t).some(f =>
    Math.hypot(f.x-t.x, f.y-t.y) <= 110); // AI53-09 自瞄範圍道具波及守衛
  if (S.itemsOn && t.items.length && !t.usedItem &&
      (Math.random() < diff.itemSmart ||
       (hpFrac < 0.5 && (find(1)>=0 || find(0)>=0 || find(3)>=0)))) {
    if (hpFrac < 0.3 && find(1)>=0) itemIdx = find(1);
    else if (hpFrac < 0.45 && find(0)>=0) itemIdx = find(0);
    else if (hpFrac < 0.5 && find(3)>=0) itemIdx = find(3);
    else if (!foeNear110 && find(31)>=0 && t.poison) itemIdx = find(31);
    else if (!foeNear110 && find(6)>=0 && (effectActive(t,"angleLock")||effectActive(t,"moveLock")||effectActive(t,"powerHalf"))) itemIdx = find(6);
    else if (!foeNear110 && find(7)>=0 && (effectActive(t,"reverse")||effectActive(t,"vertigo")||effectActive(t,"stupidity")||effectActive(t,"fog"))) itemIdx = find(7);
    else if (!foeNear110 && find(30)>=0 && (effectActive(t,"angleLock")||effectActive(t,"moveLock")||effectActive(t,"powerHalf")||effectActive(t,"reverse")||effectActive(t,"vertigo")||effectActive(t,"stupidity")||effectActive(t,"fog"))) itemIdx = find(30);
    else if (b.snowRounds===0 && find(19)>=0 &&
      alliesOf(b,t).some(a=>b.fires.some(f=>Math.hypot(f.x-a.x,f.y-a.y)<=60))) itemIdx = find(19); // AI53-08
    else if ((b.fogRounds>0||effectActive(t,"fog")) && find(27)>=0) itemIdx = find(27);
    else if (find(26)>=0 && Math.abs(b.wind)>=15 &&
      Math.sign(b.wind) !== Math.sign(target.x-t.x)) itemIdx = find(26); // AI53-07 風向不利才轉換
    else if (b.fogRounds===0 && !effectActive(t,"fog") && find(20)>=0 && hpFrac < 0.5 && Math.random()<0.4) itemIdx = find(20); // AI53-08【適配】本發同受霧誤差，換後續遮蔽
    else if (b.zones.some(z=>z.kind==="tornado") && find(35)>=0) itemIdx = find(35);
    else if (target.hp < 340 && find(24)>=0) itemIdx = find(24);
    else if (find(25)>=0 && Math.random()<pers.aggr*0.5) itemIdx = find(25);
    else if (find(4)>=0 && t.shieldTimer===0 && hpFrac < 0.6) itemIdx = find(4); // AI53-08
    else if (find(5)>=0 && !effectActive(t,"invisible") && !(t.effects.invisible>0) && hpFrac < 0.55) itemIdx = find(5); // AI53-08
    else if (find(17)>=0 && moveRoll && !effectActive(t,"moveUp") && !(t.effects.moveUp>0) && (dist0 < 170 || dist0 > 780)) itemIdx = find(17); // AI53-08/10
    else if (!foeNear110 && find(2)>=0 && hpFrac < 0.55) itemIdx = find(2);
    else if (!foeNear110 && find(33)>=0 && hpFrac < 0.65) itemIdx = find(33);
    else if (find(9)>=0 && Math.random()<0.35) itemIdx = find(9);
    else if (find(12)>=0 && Math.random()<0.3) itemIdx = find(12);
    else if (find(8)>=0 && Math.random()<0.25) itemIdx = find(8);
    else if (find(10)>=0 && Math.random()<0.25) itemIdx = find(10);
    else if (find(11)>=0 && Math.random()<0.25) itemIdx = find(11);
    else if (find(13)>=0 && Math.random()<0.25) itemIdx = find(13);
    else if (find(14)>=0 && Math.random()<0.25) itemIdx = find(14);
    else if (find(18)>=0 && Math.random()<0.25) itemIdx = find(18);
    else if (find(28)>=0 && dist0 > 650 && Math.random()<0.3) itemIdx = find(28);
    else if (!foeNear110 && find(34)>=0 && Math.random()<0.3) itemIdx = find(34);
    else if (find(29)>=0 && (hpFrac < 0.35 ||
      enemiesOf(b,t).filter(f=>Math.abs(f.x-t.x)<220).length >= 2)) itemIdx = find(29);
    else if (find(32)>=0 && Math.random()<0.4) itemIdx = find(32);
    else if (find(21)>=0 && Math.random()<0.3) itemIdx = find(21);
    else if (find(23)>=0 && Math.random()<0.35) itemIdx = find(23); // AI竊取【適配決策】
    else if (find(22)>=0 && Math.random()<0.2) itemIdx = find(22);
    else if (find(15)>=0 && Math.random()<0.3) itemIdx = find(15);
    else if (find(16)>=0 && Math.random()<0.3) itemIdx = find(16);
  }
  // 移動決策：AI53-10 預算依實際 moveLeft（含延續 moveUp/固移0）；
  // 傳送/自瞄範圍道具跳過移動（不走進危險區、不離開隊友半徑）
  let moveTo = null;
  const dist = Math.abs(target.x - t.x);
  const chosenItem = itemIdx>=0 ? t.items[itemIdx] : null;
  const moveBudget = t.moveLeft * 1.5 * (chosenItem===17 ? 2 : 1);
  if (!effectActive(t,"moveLock") && moveRoll &&
      chosenItem!==29 && chosenItem!==2 && chosenItem!==33) {
    if (dist < 170) moveTo = t.x + (t.x<target.x?-1:1) * moveBudget * 0.8;
    else if (dist > 780 && (Math.random() < pers.movePref || chosenItem===17))
      moveTo = t.x + (target.x>t.x?1:-1) * moveBudget * 0.8;
    else if (Math.random() < 0.18) moveTo = t.x + rand(-1,1) * moveBudget * 0.6;
    if (moveTo != null) {
      moveTo = clamp(moveTo, 24, b.worldW-24);
      const mgy = groundY(b, moveTo, t.y - 30);
      // AI53-11【適配】目的地查地雷/火/毒雲/龍捲/坡度，路徑逐10px查懸崖落差
      let bad = mgy == null || Math.abs(mgy - t.y) > 90 ||
        b.tanks.some(o=>o.alive && o!==t && Math.abs(o.x-moveTo)<36) ||
        (b.mines||[]).some(m=>Math.hypot(m.x-moveTo, m.y-mgy)<40) ||
        b.fires.some(f=>Math.hypot(f.x-moveTo, f.y-mgy)<40) ||
        b.zones.some(z=>(z.kind==="poison" && Math.hypot(z.x-moveTo, z.y-mgy)<60) ||
                         (z.kind==="tornado" && Math.abs(z.x-moveTo)<55)) ||
        (mgy != null && Math.abs(slopeBase(b,{x:moveTo,y:mgy})) > 50);
      if (!bad) {
        let py = t.y;
        const step = moveTo > t.x ? 10 : -10;
        for (let x=t.x+step; step>0 ? x<moveTo : x>moveTo; x+=step) {
          const gy = groundY(b, x, py - 30);
          if (gy == null || gy - py > 20 || py - gy > 30) { bad = true; break; }
          py = gy;
        }
      }
      if (bad) moveTo = null;
    }
  }
  return { target, itemIdx, moveTo, shot:null, stage:0, timer:0,
           fromAngle:t.angle, lastX:t.x, stuckT:0, stupidTarget };
}
function aiStep(b, dt) {
  const t = b.current;
  if (!t || !t.alive) { afterShot(b); return; }
  if (!b.aiPlan) {
    // AI53-11【適配】下落中等待落地再規劃（上限180 frame），瞄準/開火位置一致
    if (t.falling) {
      b._aiFallWait = (b._aiFallWait || 0) + dt;
      if (b._aiFallWait < 180) return;
    }
    b._aiFallWait = 0;
    b.aiPlan = aiPlanTurn(b,t);
    if (!b.aiPlan) { afterShot(b); return; }
    if (b.aiPlan.itemIdx >= 0) {
      const idx = b.aiPlan.itemIdx; b.aiPlan.itemIdx = -1;
      const itemId = t.items[idx];
      const used = t.usedItem ? false : useItem(b,t,idx);
      if (b.current !== t || b.phase !== "aiThink") return;
      // AI53-03【適配】意圖以實際 pending 為準：被竊取不自瞄/不傳送瞄準
      if (used !== "stolen" && t.pendingItemShot === itemId) {
        if (itemId === 29) b.aiPlan.teleportAim = true;
        if ([2,6,7,30,31,33,34].includes(itemId)) b.aiPlan.selfAim = true;
      }
    }
    // AI53-03 重規劃/既有 pending 意圖不依賴 plan 旗標存活
    if (t.pendingItemShot === 29) b.aiPlan.teleportAim = true;
    if ([2,6,7,30,31,33,34].includes(t.pendingItemShot)) b.aiPlan.selfAim = true;
    if (b.aiPlan.teleportAim || b.aiPlan.selfAim) b.aiPlan.moveTo = null; // AI53-10
  }
  const plan = b.aiPlan;
  plan.timer += dt;
  if (plan.stage === 0) {
    if (t.falling) { // AI53-11 移動中掉落等待落地
      plan.fallWait = (plan.fallWait || 0) + dt;
      if (plan.fallWait < 180) return;
    }
    if (plan.moveTo != null && Math.abs(t.x-plan.moveTo) > 3 && t.moveLeft > 0 && plan.timer < t.def.move*3*((effectActive(t,"moveUp")||t.effects.moveUp>0)?2:1)) {
      const dir = Math.sign(plan.moveTo - t.x);
      moveTank(b,t,dir,dt);
      if (Math.abs(t.x - plan.lastX) < 0.01) plan.stuckT += dt; else plan.stuckT = 0;
      plan.lastX = t.x;
      // v52 遠端/AI 坦克移動不設 focus（VA 0x40a676 僅本機 action8/10）
      if (plan.stuckT < 40) return; // AI53-11 陡坡步頻慢，門檻18→40避免誤判卡住
    }
    t.moveAcc = 0; stopSfxLoop(`Move${t.id}.wav`);
    plan.stage = 1; plan.timer = 0;
    if (!plan.target.alive) {
      const foes = enemiesOf(b,t);
      if (!foes.length) { afterShot(b); return; }
      plan.target = foes.reduce((a,f)=>Math.abs(f.x-t.x)<Math.abs(a.x-t.x)?f:a);
      plan.stupidTarget = false;
    }
    t.facing = plan.target.x >= t.x ? 1 : -1;
    if (plan.selfAim) {
      const selfT = { x:t.x, y:t.y, hp:t.hp };
      plan.shot = aiChooseShot(b,t,selfT,{mode:"self"});
      plan.fireFacing = t.facing;
      t._aiTarget = null;
    } else if (plan.teleportAim) {
      const escape = { x: clamp(t.x + (t.x<plan.target.x?-1:1)*320, 40, b.worldW-40),
                       y: t.y, hp: 9999 };
      t.facing = escape.x >= t.x ? 1 : -1;
      plan.shot = aiChooseShot(b,t,escape,{mode:"escape"});
      t.facing = plan.target.x >= t.x ? 1 : -1;
      // 傳送方向以 escape 為準，發射前再翻回
      plan.fireFacing = escape.x >= t.x ? 1 : -1;
      t._aiTarget = null;
    } else {
      plan.shot = aiChooseShot(b,t,plan.target,{mode:"enemy",stupidTarget:!!plan.stupidTarget});
      plan.fireFacing = t.facing;
      t._aiTarget = plan.target; // AI53-05
    }
    // AI53-14【適配】等效人類 tick=調角量+蓄力量
    t._aiEquivTicks = Math.abs(plan.shot.angle - t.angle) + plan.shot.power;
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
      // AI53-03 selfAim 同 teleportAim 豁免目標死亡重規劃（意圖不遺失）
      if (!plan.teleportAim && !plan.selfAim && plan.target && !plan.target.alive) {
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
      t._aiResume = { target: plan.target, weapon: t.weapon }; // AI53-18
      b.charge = null; b.aiPlan = null;
      fire(b,t,shot.angle,shot.power);
    }
  }
}
// D53-09 轉向/受阻/落下/AI結束/蓄力/nextTurn 停 Move 循環但 action 仍為 8 時，
// 後續移動須補啟動循環（原版 SetAction(8) 每次重播 VA 0x40aabd）；
// action 已為 8 不重切，避免 pose 重置
function ensureMoveAction(t) {
  if (t.action !== 8) setAction(t, 8);
  else if (!sfxLooping(`Move${t.id}.wav`)) sfxLoop(`Move${t.id}.wav`, 0.22);
}
function moveTank(b, t, dir, dt) {
  // VA 0x40953e：轉向先耗 tick；acc+=(75-slope)*2；x+=acc/100；slope>=70 不可走
  if (!t.alive || t.falling) return false;
  if (t.turnWait > 0) { t.turnWait--; return false; }
  // A-E7 轉向在 moveLock/moveLeft 檢查之前（用完/鎖定仍可轉向，不計 delay）
  if (t.facing !== dir) {
    t.facing = dir; t.moveAcc = 0; t.turnWait = 2;
    stopSfxLoop(`Move${t.id}.wav`);
    return false;
  }
  const blocked = () => {
    t.moveAcc = 0; // A-E8 受阻清 acc
    t.moveTicks += 1/3; // A-E4 受阻推牆也計 delay 移動單位
    stopSfxLoop(`Move${t.id}.wav`);
    if (t.action !== 9) setAction(t, 9); // W36 Unmove 由 setAction 播
    return false;
  };
  if (effectActive(t,"moveLock") || t.moveLeft <= 0) return blocked();
  const slope = slopeFor(b,t,dir); // 已整數（A-E5）
  t.slope = slope;
  if (slope >= 70) return blocked();
  // A-E6 步高：前方 9px 地表高於 y-18（ahead<=y-19）受阻
  const ahead = groundY(b, t.x + dir*9, t.y - 20) ?? 10000;
  if (ahead <= t.y - 19) return blocked();
  const consume = Math.min(1/3, t.moveLeft);
  t.moveAcc += (75 - slope) * 2 * consume;
  const dx = Math.trunc(t.moveAcc / 100);
  if (dx === 0) {
    t.moveLeft -= consume; t.moveTicks += consume;
    ensureMoveAction(t);
    return true;
  }
  const nx = clamp(t.x + dir*dx, 16, b.worldW-16); // 邊界夾取適配保留
  if (nx === t.x) return blocked();
  const gy = groundY(b, nx, t.y - 15);
  t.moveAcc %= 100;
  t.moveLeft -= consume; t.movedPx += dx;
  t.x = nx;
  if (gy == null || gy > t.y + 15) {
    // A-E14 進入落下：先清 6 tick 計數餘數再計本 frame
    t.moveTicks = Math.floor(t.moveTicks/6)*6 + consume;
    t.falling = true; t.fallSpeed = 1; t.vy = 1;
    stopSfxLoop(`Move${t.id}.wav`);
    return true;
  }
  t.moveTicks += consume;
  t.y = gy; t.falling = false; t.fallSpeed = 0; t.vy = 0;
  ensureMoveAction(t); // 移動動作（W35 呼叫端守衛）
  return true;
}

// ---------------- 戰鬥 HUD / 觸控 ----------------
// HUD 座標證據見 research/decompile_v4_ui.md §8（VA 0x4177c0）。
let hudEls = {};
function uiBattle() {
  const setWeapon = w => { // IN-04 無回合守衛、作用於玩家坦克 VA 0x427f75
    const b = S.battle;
    const me = b && b.tanks.find(t => t.isPlayer);
    if (me) { me.weapon = w; refreshWeaponBtns(); }
  };
  hitBtn("hW1", 3, 456, 24, 23, "武器1（F3）", () => setWeapon(1),
         { cls: "cellhit" });
  hitBtn("hW2", 121, 456, 24, 23, "武器2（F4）", () => setWeapon(2),
         { cls: "cellhit" });
  for (let i = 0; i < 4; i++)
    hitBtn("hItem" + i, 176 + 28 * i, 391, 26, 24, `道具格 ${i + 1}`,
      () => { const b = S.battle;
              if (b && b.current && useItem(b, b.current, i)) {
                refreshHudItems(); refreshWeaponBtns(); } },
      { cls: "cellhit", hoverSfx: false, clickSfx: false });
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
  // H13：原版 EXIT 初始停用（f6 灰），條件成立才啟用，點擊無確認框
  // D53-04 battle EXIT pair3、聊天模式/跳過/武器 pair2
  bmpBtn("hQuit", 598, 461, "play", 3, "EXIT 離開戰鬥", () => quitBattle(),
         { disabled: true, sfxPair: 3 });
  // v19 豎版戰鬥完整面板：武器/道具/跳過/聊天/離開（適配）
  {
    const wrap = el(`<div id="mobileRoom"></div>`);
    const mk = (label, fn, cls) => {
      const b = document.createElement("button");
      b.textContent = label; if (cls) b.className = cls;
      b.onclick = () => { fn(); sfx("Push2.wav", 0.5, { force: true }); b.blur(); }; // D53-04【適配明標】手機戰鬥面板 Push2
      return b;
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
    // 【適配】豎版保留確認離開（原版 EXIT 初始停用見 H13，手機無 Esc 暫停選單）
    row(mk("離開戰鬥", () => confirmOverlay("確定離開戰鬥？本局不結算。", "離開戰鬥",
          () => quitBattle())));
    // v50 手機補齊【適配】：聊天/模式/巨集/暫停/回鏡頭
    const chatRow = document.createElement("div"); chatRow.className = "mr-ctrl";
    const chatIn = document.createElement("input");
    chatIn.type = "text"; chatIn.maxLength = 64; chatIn.placeholder = "聊天訊息";
    chatIn.style.cssText = "flex:2;font-size:16px;min-height:40px";
    const sendChat = () => {
      const b = S.battle; if (!b || !chatIn.value) return;
      if (!b.chatInput) b.chatInput = { open:true, text:"", y:458 };
      b.chatInput.open = true; b.chatInput.text = chatIn.value;
      submitChatInput(b); chatIn.value = "";
    };
    chatIn.addEventListener("keydown", e => { if (e.key === "Enter") sendChat(); });
    chatRow.appendChild(chatIn);
    chatRow.appendChild(mk("送出", sendChat));
    chatRow.appendChild(mk("全體", () => { S.chatMode = 0; toast("全體聊天模式（F7）", 1200); }));
    chatRow.appendChild(mk("隊伍", () => { S.chatMode = 1; toast("隊伍聊天模式（F8）", 1200); }));
    wrap.appendChild(chatRow);
    const macroRow = document.createElement("div"); macroRow.className = "mr-ctrl";
    for (let i = 1; i <= 8; i++) {
      const n = i;
      macroRow.appendChild(mk("巨" + n, () => { if (S.battle) battleMacro(S.battle, n); }));
    }
    wrap.appendChild(macroRow);
    row(mk("暫停", () => showPauseOverlay()),
        mk("回坦克", () => { const b = S.battle; const me = b && b.tanks.find(t => t.isPlayer);
                             if (me) { b._camHold = true; centerCamOn(b, me); } }),
        mk("聊天欄", () => { if (S.battle) openChatInput(S.battle); }));
    // 移動/角度/發射整合進面板（按住有效）
    const ctrl = document.createElement("div"); ctrl.className = "mr-ctrl";
    const hold = (label, k) => {
      const b = document.createElement("button"); b.textContent = label;
      const on = e => { e.preventDefault(); try{b.setPointerCapture(e.pointerId);}catch(_){} S.keys[k] = true; };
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
    <div class="touch" id="touchUtil" style="top:8px;right:8px;gap:6px">
      <button id="tChat" aria-label="聊天">聊天</button>
      <button id="tPause" aria-label="暫停">暫停</button>
      <button id="tCam" aria-label="鏡頭回坦克">回坦克</button>
    </div>
  </div>`);
  ui.appendChild(p);
  hudEls = {};
  p.querySelectorAll("button").forEach(btn =>
    btn.addEventListener("pointerdown", () => btn.blur()));
  p.querySelectorAll(".touch button[data-k]").forEach(btn => {
    const k = btn.dataset.k;
    const on = e => { e.preventDefault(); try{btn.setPointerCapture(e.pointerId);}catch(_){} S.keys[k] = true; btn.classList.add("pressed"); };
    const off = e => { e.preventDefault(); S.keys[k] = false; btn.classList.remove("pressed"); };
    btn.addEventListener("pointerdown", on);
    btn.addEventListener("pointerup", off);
    btn.addEventListener("pointercancel", off);
    btn.addEventListener("pointerleave", off);
    btn.addEventListener("contextmenu", e => e.preventDefault());
  });
  p.querySelector("#tChat").onclick = () => { if (S.battle) openChatInput(S.battle); };
  p.querySelector("#tPause").onclick = () => showPauseOverlay();
  p.querySelector("#tCam").onclick = () => { const b = S.battle;
    const me = b && b.tanks.find(t => t.isPlayer);
    if (me) { b._camHold = true; centerCamOn(b, me); } };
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
  const chatInp = fedit("battleChat", 153, 463, 440, 14, "", 64,
    "聊天輸入（Enter 送出）", v => {
      if (S.battle && S.battle.chatInput) S.battle.chatInput.text = v;
    });
  chatInp.style.display = "none"; chatInp.style.opacity = "0";
  chatInp.addEventListener("keydown", e => {
    if (e.key === "Tab") e.preventDefault(); // IN-10 戰鬥聊天 Tab 無動作
    else if (e.key === "Enter") { e.preventDefault(); submitChatInput(S.battle); }
    else if (e.key === "Escape") { e.preventDefault(); closeChatInput(S.battle); }
  });
  S.battleChatInputEl = chatInp;
  refreshHudItems(); refreshWeaponBtns();
}
function hudBtn(id) { return UI_BTNS.find(b => b.id === id); }
function refreshWeaponBtns() {
  const b = S.battle;
  const w1 = hudBtn("hW1"), w2 = hudBtn("hW2");
  if (!w1 || !w2) return;
  const cur = b && b.current;
  const me = b && b.tanks.find(t => t.isPlayer); // H01 武器圖示/選取態恆玩家坦克
  const mine = cur && cur.isPlayer && b.phase === "aim";
  const w = me ? me.weapon : 1;
  w1.selected = w === 1; w2.selected = w === 2;
  w1.disabled = false; w2.disabled = false; // 原版武器鈕無停用態（H08）
  w1.el.disabled = false; w2.el.disabled = false;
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
      : `道具格 ${i + 1} ${ITEM_DEFS[id].name}，${ITEM_DEFS[id].shopDesc}`);
    btn.el.title = id == null ? "" : ITEM_DEFS[id].shopDesc; // S07 原文
  }
}
// U01 聊天輸入欄（play f1 底圖、f2 游標；滑入表 VA 0x44dee8）
function openChatInput(b) {
  if (!b) return;
  // IN-03 自己回合蓄力中不能開欄 VA 0x429a56
  if (b.current && b.current.isPlayer && b.charge) return;
  if (!b.chatInput) b.chatInput = { open: false, text: "", y: 480 };
  b.chatInput.open = true;
  b.chatInput.text = ""; // IN-03 開欄清文字
  S.keys = {}; // IN-12 欄開啟跳過坦克輸入 VA 0x409505
  const el = S.battleChatInputEl; // 透明 DOM input 供 IME，文字由 canvas 繪製【適配】
  if (el) { el.value = ""; el.style.display = "block"; el.focus(); }
}
function closeChatInput(b) {
  if (!b || !b.chatInput) return;
  b.chatInput.open = false;
  const el = S.battleChatInputEl;
  if (el) { el.blur(); el.style.display = "none"; }
}
function submitChatInput(b) {
  if (!b || !b.chatInput) return;
  const raw = b.chatInput.text || ""; // IN-11 不 trim、空字串關欄
  if (raw) {
    // IN-19 指令 /ex /exlist / 與 " 私聊 VA 0x429272【單機回應適配】
    if (/^\/(exlist|EXLIST)\s*$/.test(raw)) { // S02 VA 0x450abc
      pushChatLog(b, `您總共隔離了 ${exidList().length} 個區域的聊天要求`, 5, false);
      exlistRows(t => pushChatLog(b, t, 5, false)); // D54-08
    } else if (/^\/(ex|EX)\s+/.test(raw)) {
      const name = clipBytes(raw.replace(/^\/(ex|EX)\s+/, "").trim(), 12);
      const list = exidList();
      const at = list.indexOf(name);
      if (at >= 0) list.splice(at, 1); else if (name && list.length < 100) list.push(name);
      store.set("f2_exid", JSON.stringify(list));
      // S02 VA 0x450af4 原文語序保留
      pushChatLog(b, `${name} 使用者正在  ${at >= 0 ? "隔離停止" : "隔離"} Alias 聊天中`, 5, false);
    }
    else if (raw.startsWith("/")) // S02 VA 0x44e050
      pushChatLog(b, "您所使用的命令是錯誤的.", 5, false);
    else if (raw.startsWith('"')) {
      const m = raw.slice(1).match(/^(\S+)\s+(.*)$/s);
      pushChatLog(b, m ? `{${padName12(S.playerName)}} ${filterFourword(m[2])}`
                       : "您所使用的命令是錯誤的.", 3, false);
    } else {
      const text = filterFourword(raw); // D-15
      // T35 全體 [%-12s] %s、隊伍 {%-12s} %s；T36 隊伍 type1【推定明標】
      pushChatLog(b, S.chatMode ? `{${padName12(S.playerName)}} ${text}`
                                : `[${padName12(S.playerName)}] ${text}`,
                  S.chatMode ? 1 : 0, false);
    }
  }
  b.chatInput.text = "";
  if (S.battleChatInputEl) S.battleChatInputEl.value = "";
  closeChatInput(b);
}
function drawChatInput(b) {
  const ci = b.chatInput;
  if (!ci || (!ci.open && ci.y >= 480)) return;
  drawFrameRaw("play", 1, 148, ci.y);
  if (ci.text) txt(ci.text, 153, ci.y + 5,
                   { size: 12, color: "#ffffff", shadow: false }); // 色255
  // 游標 f2：證據公式 x=153+6×字數；中文寬度改 textW【適配】
  drawFrameRaw("play", 2, 153 + textW(ci.text || "", 12), ci.y + 5);
}
// U02 聊天/系統訊息列（上限 20 行；type 對應原版色表序，語意對應屬【適配】：
// 0白=全體、1紅=警告、2淺綠=隊伍、3藍、4淺藍、5灰=系統）
function pushChatLog(b, text, type, incoming) {
  if (!b) return;
  if (!b.chatLog) b.chatLog = [];
  b.chatLog.push({ text: String(text), type: type || 0, at: b.time }); // T34 300tick到期
  if (b.chatLog.length > 20) b.chatLog.splice(0, b.chatLog.length - 20);
  if (incoming) sfx("Chat.wav", 0.6); // S-05：收到相符頻道訊息才播（VA 0x42a7f3）
}
function drawHud(b) {
  const cur = b.current;
  const me = b.tanks.find(t => t.isPlayer);
  const hud = me || cur; // H01：原版 HUD 恆為玩家坦克（VA 0x43bdfe），非當前坦克
  // U02 戰場聊天列 20 行（VA 0x4284ba：x20、影 x21 色0、y10+16k、色表 [255,2,4,48,3,80]）
  // T34 色表 [255,2,4,48,3,80] VA 0x4286e4
  const CHAT_COLORS = ["rgb(255,255,255)", "rgb(255,0,0)", "rgb(207,255,111)",
                       "rgb(199,227,255)", "rgb(0,0,255)", "rgb(142,158,169)"];
  if (b.chatLog) b.chatLog = b.chatLog.filter(m => b.time - (m.at || 0) < 900);
  (b.chatLog || []).slice(-20).forEach((m, i) => {
    const y = 10 + 16 * i; if (y >= 330) return;
    txt(m.text, 21, y, { size: 12, color: "#000000", shadow: false });
    txt(m.text, 20, y, { size: 12, color: CHAT_COLORS[m.type] || CHAT_COLORS[0], shadow: false });
  });
  // P47-07 竊聽改聊天列 >W< 顯示（nextTurn），無武器/道具動向列
  // P49-13/S08 右上：y5 stage紀錄名（stage0="Random Stage" VA 0x428581）、
  // y20「≡ BGM標題」VA 0x428620（非房名/地圖名）
  const stageRec = b.stageIdx === 0 ? "Random Stage"
    : ((STAGES[b.stageIdx] && STAGES[b.stageIdx].name_en) || "Random Stage");
  const bgmTitle = BGM_TITLES[stageBgmIndex(b.stageIdx, b.bgmSeed)] || "";
  txt(stageRec, 635, 5, { size: 12, align: "right", color: "#000000", shadow: false });
  txt(stageRec, 634, 5, { size: 12, align: "right", color: "#ffffff", shadow: false });
  txt(`≡ ${bgmTitle}`, 635, 20, { size: 12, align: "right", color: "#000000", shadow: false });
  txt(`≡ ${bgmTitle}`, 634, 20, { size: 12, align: "right", color: "#ffffff", shadow: false });
  // HUD 底圖 play!! f0
  drawFrameRaw("play", 0, 0, 377);
  if (!hud) { drawButtons(); drawChatInput(b); return; }
  const wOf = (v, max) => Math.trunc(320 * clamp(max ? v / max : 0, 0, 1));
  const rect = (x, y, w, h, color) => {
    if (w > 0) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
  };
  // H02 Energy 殘影＋前景三層（VA 0x4177f7；殘影更新 0x427c94 每 tick）
  if (b.hudHp == null || b.hudHpTank !== hud) {
    b.hudHp = hud.hp; b.hudHpTank = hud; b._hudHpTick = tickOf(b);
  } else if (b._hudHpTick !== tickOf(b)) {
    b._hudHpTick = tickOf(b);
    if (b.hudHp < hud.hp) b.hudHp = hud.hp;
    else if (b.hudHp > hud.hp)
      b.hudHp = Math.max(hud.hp, b.hudHp - Math.max(1, (b.hudHp - hud.hp) / 8));
  }
  const low = hud.hp < lowHpThreshold(hud);
  rect(226, 421, wOf(b.hudHp, hud.maxHp), 13,
       low ? "rgb(251,155,131)" : "rgb(71,127,51)"); // 殘影色33/76
  const hpW = wOf(hud.hp, hud.maxHp);
  rect(226, 421, hpW, 1, low ? "rgb(187,23,7)" : "rgb(95,151,35)"); // 上線色38/9
  rect(226, 422, hpW, 11, low ? "rgb(219,35,19)" : "rgb(183,235,91)"); // 主體色37/5
  rect(226, 433, hpW, 1, low ? "rgb(251,123,99)" : "rgb(255,255,255)"); // 下線色34/96
  // H03 Power 三層（VA 0x4179a6：y439 色39、y440–451 色38、y452 色35）
  const powerVal = (b.charge && cur === hud && !b.charge.ai) ? b.charge.power : 0;
  const pw = wOf(powerVal, hud.def.max_power);
  rect(226, 439, pw, 1, "rgb(155,15,0)");
  rect(226, 440, pw, 12, "rgb(187,23,7)");
  rect(226, 452, pw, 1, "rgb(251,91,67)");
  // H04 Move 三層＋超額疊層（VA 0x417a3b：分母恆 base；超額全寬 63/61/58＋餘數 61/58/56）
  const moveBase = hud.def.move;
  const moveLayers = (w, c1, c2, c3) => {
    rect(226, 458, w, 1, c1); rect(226, 459, w, 11, c2); rect(226, 470, w, 1, c3);
  };
  if (hud.moveLeft > moveBase) {
    moveLayers(320, "rgb(95,75,39)", "rgb(143,115,63)", "rgb(207,175,111)");
    moveLayers(wOf(hud.moveLeft % moveBase, moveBase),
               "rgb(143,115,63)", "rgb(207,175,111)", "rgb(247,215,159)");
  } else {
    moveLayers(wOf(Math.max(0, hud.moveLeft), moveBase),
               "rgb(143,115,63)", "rgb(207,175,111)", "rgb(247,215,159)");
  }
  // 【適配】標籤牌/槽分隔線（沿現行 v6）
  ctx.fillStyle = "#000000";
  ctx.fillRect(224, 420, 2, 15); ctx.fillRect(224, 438, 2, 16);
  ctx.fillRect(224, 457, 2, 15);
  // H12 力度標記恆畫、初始 x226（VA 0x4182df、init 0x4274fe/0x42750a）
  drawFrame("play", 37, b.powerMarkerX ?? 226, 436);
  drawFrame("play", 38, b.lastPowerMarkerX ?? 226, 455);
  if (b.charge && cur === hud && !b.charge.ai) {
    const mx = 226 + 320 * clamp(b.charge.power / hud.def.max_power, 0, 1);
    drawFrame("play", 37, mx, 436); // 蓄力跟隨觸發條件待證據 P03，沿現行
    txt(`力度 ${Math.round(b.charge.power)}`, 386, 440,
        { size: 12, bold: true, align: "center" }); // 【適配】力度數字
  }
  // 角度儀（H06 線色 VA 0x417d9b：上下限色20、坡度色51、有效角色36、皆線寬1）
  const cx = 74, cy = 427, facing = hud.facing;
  const needle = (deg, r0, r1, color, width) => {
    const a = deg * Math.PI / 180;
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * facing * r0, cy - Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * facing * r1, cy - Math.sin(a) * r1);
    ctx.stroke();
  };
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; // 水平線色96（VA 0x417f94）
  ctx.beginPath(); ctx.moveTo(27, cy); ctx.lineTo(122, cy); ctx.stroke();
  needle(hud.def.angle_min, 0, 40, "rgb(215,171,91)", 1);
  needle(hud.def.angle_max, 0, 40, "rgb(215,171,91)", 1);
  const slope = slopeFor(b, hud);
  needle(slope, -43, 43, "rgb(123,159,199)", 1);
  needle(effectiveAngle(b, hud), 20, 48, "rgb(251,51,39)", 1);
  drawFrame("play", 54, cx, cy);
  drawDigits("play", 39, Math.round(hud.angle), 80, 443, 7, 3);
  // H07 坡度負號 y443（VA 0x417d1c，色49）
  const slopeR = slope; // P-20 已整數
  drawDigits("play", 39, Math.abs(slopeR), 57, 443, 7, 2);
  if (slopeR < 0) {
    ctx.strokeStyle = "rgb(171,203,235)"; ctx.lineWidth = 1;
    const signX = slopeR <= -10 ? 50 : 57;
    ctx.beginPath(); ctx.moveTo(signX, 443); ctx.lineTo(signX + 5, 443); ctx.stroke();
  }
  // H05 風力三層、正負同色、無中心線（VA 0x417bd1：y469 色77、y470 h6 色75、y476 色73）
  const wl = Math.abs(b.wind);
  if (wl > 0) {
    const wx = b.wind > 0 ? 75 : 74 - wl;
    rect(wx, 469, wl, 1, "rgb(47,103,31)");
    rect(wx, 470, wl, 6, "rgb(103,151,75)");
    rect(wx, 476, wl, 1, "rgb(167,199,135)");
  }
  // H08 武器圖示 x3/121、四態（VA 按鈕 id2/id3 (3,460)/(121,460)、狀態映射 0x40240f；
  // 選取/按下 +1、hover +2，武器2 為 +3/+4/+5；無停用態）
  const wbase = 73 + 6 * (hud.id - 1);
  const w1Btn = hudBtn("hW1"), w2Btn = hudBtn("hW2");
  const wOff = (btn, sel) => sel ? 1 : pressBtn === btn ? 1 : hoverBtn === btn ? 2 : 0;
  drawFrameRaw("play", wbase + wOff(w1Btn, hud.weapon === 1), 3, 456);
  drawFrameRaw("play", wbase + 3 + wOff(w2Btn, hud.weapon === 2), 121, 456);
  // H09 道具格（VA 0x4181ef：x176+28i y391 不裁切；道具模式關時
  // 填色81 rect 後 blend mode2 疊圖示 VA 0x418251-0x41829e，B54-3 精確）
  if (me) { // R49-10 變暗條件僅道具模式關閉 VA 0x4181ef；模式開任何回合正常繪製
    for (let i = 0; i < 4; i++) {
      const id = me.items[i], x = 176 + 28 * i;
      if (id != null) {
        if (!S.itemsOn) {
          ctx.fillStyle = "rgb(119,137,147)"; ctx.fillRect(x, 391, 26, 24);
          const dis = disabledItemFx(id, b.stageIdx);
          if (dis) ctx.drawImage(dis.cv, x, 391);
          else { ctx.save(); ctx.globalAlpha = 0.5; // 資料未載入 fallback【適配】
            drawFrameRaw("playitem", id, x, 391); ctx.restore(); }
        } else drawFrameRaw("playitem", id, x, 391);
      }
      const btn = hudBtn("hItem" + i);
      if (btn && hoverBtn === btn && id != null)
        drawFrameRaw("playitem", 36, x, 391); // hover幀36不限usable
    }
  }
  // H10 DELAY x392（VA 0x4180e0：值≠−1 才畫；值來源待證據 P04，暫以玩家 delayAcc）
  if (b.hudDelay != null && b.hudDelay !== -1) // P48-03 不顯示delayAcc
    drawDigits("play", 63, Math.min(99999, Math.round(b.hudDelay)), 392, 407, 10, 5);
  // H11 倒數 x579/607、起跳 20（VA 0x418140：timer/20；timer 401 起跳 0x4145a1）
  if (b._hudTimerStarted) {
    const remainSec = clamp(Math.floor((TURN_LIMIT - (hud.turnTime || 0)) / 60), 0, 20);
    drawDigits("play", 27, remainSec, 579, 434, 28, 2);
  }
  const snd = hudBtn("hSound"), mus = hudBtn("hMusic");
  if (snd) snd.selected = S.chatMode === 0;
  if (mus) mus.selected = S.chatMode === 1;
  // H13 EXIT 初始停用、戰鬥結束才啟用（VA init setEnable(1,0) 0x427301；
  // 原版啟用點為倒數結束旗標/封包，單機以 b.ended 對應）
  const quit = hudBtn("hQuit");
  if (quit) {
    const en = !!b.ended;
    if (quit.disabled !== !en) { quit.disabled = !en; quit.el.disabled = !en; }
  }
  drawButtons();
  drawChatInput(b); // U01
}

function startCharge(source) {
  const b = S.battle;
  if (!b || S.paused || b.phase !== "aim" || !b.current.isPlayer) return;
  if (b.charge) return;
  const t = b.current;
  stopMoveSfx(t); // S-18 蓄力中不移動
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
// D-15 Fourword 過濾：子字串命中整串換隨機符號（VA 0x43c2b0/0x43c280；
// 原版 6 種正規化變體未全追，英文不分大小寫為近似【適配】）
function filterFourword(text) {
  const words = D.fourword || [];
  if (!text || !words.length) return text;
  const hay = String(text).toLowerCase();
  // D54-03 含 ? 的詞為原表死詞（正規化 VA 0x416640 丟棄標點、
  // 檢查 VA 0x43c2b0 字面比對無萬用），過濾時排除，打問號不整串換
  const hit = words.some(w => w && !String(w).includes("?") &&
    hay.includes(String(w).toLowerCase()));
  if (!hit) return text;
  const syms = "!@#$%^&*-+=|\\`?~"; // 符號表 VA 0x457660
  return [...String(text)].map(() =>
    syms[Math.floor(Math.random() * syms.length)]).join("");
}
function macroText(n) { return (S.macros[n - 1] || "").trim(); }
function clickBtnById(id) {
  const b = UI_BTNS.find(x => x.id === id);
  if (b && !b.disabled && b.action) { b.action(); return true; }
  return false;
}
function battleMacro(b, n) { // IN-02 恆全體、無過濾、空/冷卻無聲 VA 0x429b1a
  const now = performance.now();
  if (now - S.macroAt < 2000) return;
  const text = macroText(n);
  if (!text) return;
  S.macroAt = now;
  pushChatLog(b, `[${padName12(S.playerName)}] ${text}`, 0, false);
}
window.addEventListener("keydown", e => {
  const tag = (e.target && e.target.tagName) || "";
  const inField = tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
  if (/^F([1-9]|1[0-2])$/.test(e.key) && !e.ctrlKey) e.preventDefault();
  if (S.screen === "logo") { // IN-06 任意 keydown 跳過 VA 0x4266b0
ensureAudio(); logoSkip(); return;
  }
  if (S.screen === "notice" && !e.repeat) { setScreen("server"); return; }
  // IN-05 聊天欄開啟打字中仍可 F7/F8/Ctrl+F 巨集 VA 0x429d10/0x429b1a
  if (S.screen === "battle" && S.battle && S.battle.chatInput && S.battle.chatInput.open) {
    if (e.key === "F7" || e.key === "F8") {
      e.preventDefault(); S.chatMode = e.key === "F8" ? 1 : 0; refreshWeaponBtns(); return;
    }
    if (e.ctrlKey && /^F[1-8]$/.test(e.key) && !e.shiftKey) {
      e.preventDefault(); battleMacro(S.battle, +e.key.slice(1)); return;
    }
    if (inField) return; // Esc/Enter 由輸入欄 handler
  }
  if ((S.screen === "wait" || S.screen === "chat") && e.ctrlKey &&
      /^F[1-8]$/.test(e.key) && !e.shiftKey) {
    e.preventDefault(); sendRoomMacro(+e.key.slice(1)); return; // IN-16/17
  }
  if (e.key === "Escape") {
    if (e.repeat) return;
    if (S.overlay) { closeOverlay(); return; }
    if (S.screen === "battle") { showPauseOverlay(); return; }
    if (S.screen === "shop") { setScreen(S.shopFrom || "lobby"); return; }
    if (S.screen === "help") { setScreen(S.helpFrom || "login"); return; }
    if (S.screen === "error") { setScreen("login"); return; } // P-03【適配】同 EXIT
    if (S.screen === "wait") { setScreen("lobby"); return; }
    if (S.screen === "chat") { setScreen("wait"); return; }
    if (S.screen === "option") { discardOption(); setScreen("lobby"); return; } // F07 Esc 丟棄
    if (S.screen === "lobby" && S.lobbyPanel) { S.lobbyPanel = null; setScreen("lobby"); return; } // IN-14 面板 Esc
    if (S.screen === "lobby") { setScreen("login"); return; } // 【適配】
    if (S.screen === "result") { setScreen("chat"); return; }
    return;
  }
  if (inField) return;
  if (S.paused) return;
  // IN-07 Ctrl+M 原版為死旗標無效果 VA 0x410b8b；plain M【適配】切音樂
  if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "m" || e.key === "M")) {
    e.preventDefault(); toggleMusic(); return;
  }
  if (S.screen !== "battle") { // IN-14/18 各畫面鍵盤
    if (S.screen === "result" && e.key === "Enter") { e.preventDefault(); clickBtnById("bBack"); }
    else if (S.screen === "server" && e.key === "ArrowUp") { e.preventDefault(); clickBtnById("srvUp"); }
    else if (S.screen === "server" && e.key === "ArrowDown") { e.preventDefault(); clickBtnById("srvDn"); }
    else if (S.screen === "lobby" && S.lobbyPanel &&
             (e.key === "PageUp" || e.key === "PageDown")) {
      e.preventDefault(); // P48-13 PgUp/PgDn實際翻頁（單頁無動作）VA 0x420d00
      clickBtnById(e.key === "PageUp"
        ? (S.lobbyPanel === "notice" ? "noticePrev" : "rankPrev")
        : (S.lobbyPanel === "notice" ? "noticeNext" : "rankNext"));
    }
    return;
  }
  const b = S.battle;
  if (!b) return;
  if (e.key === "Enter" && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault(); openChatInput(b); return; // U01
  }
  if (e.ctrlKey && /^F[1-8]$/.test(e.key)) {
    e.preventDefault();
    const n = +e.key.slice(1);
    if (e.shiftKey) {
      const old = macroText(n);
      const text = window.prompt(`編輯巨集 ${n}（最多60 bytes，中文30字）`, old); // S12
      if (text != null) {
        S.macros[n-1] = clipBytes(text, 60); persist();
        toast(`巨集 ${n} 已儲存`);
      }
    } else battleMacro(b, n); // IN-02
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
  { // IN-04 F3/F4 無回合守衛、作用於玩家坦克 VA 0x429c6b
    // D53-03 F3 VA 0x429c6b／F4 VA 0x429c98 直接派發 0x436950(1,2/3,0)，
    // 不經 mouseup 音效路徑（click 音僅 VA 0x40257f），鍵盤切換無聲；1/2 適配鍵同
    const meW = b.tanks.find(t => t.isPlayer);
    if (meW && (e.key === "F3" || (e.key === "1" && !e.ctrlKey && !e.altKey && !e.metaKey))) {
      e.preventDefault(); meW.weapon = 1; refreshWeaponBtns();
    } else if (meW && (e.key === "F4" || (e.key === "2" && !e.ctrlKey && !e.altKey && !e.metaKey))) {
      e.preventDefault(); meW.weapon = 2; refreshWeaponBtns();
    }
  }
  if (b.current && b.current.isPlayer && b.phase === "aim") {
    if (e.key === "F5") {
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
  if ((e.key === "c" || e.key === "C") && !e.altKey && !e.metaKey) {
    if (e.ctrlKey) e.preventDefault();
    // IN-01 Ctrl+C 回玩家坦克 VA 0x42a03f；plain C【適配】同
    const meC = b.tanks.find(t => t.isPlayer);
    if (meC) { b._camHold = true; centerCamOn(b, meC); } // VA 0x42a092 flag=0
  }
});
window.addEventListener("keyup", e => {
  if (e.key === "PrintScreen" && ["battle","chat","wait"].includes(S.screen)) {
    // persist P48-23 普通PrintScreen提示 VA 0x4290f6；Alt=舉報（單機無伺服器【適配】）
    // D54-01 battle 用戰鬥表版多「您」VA 0x450b14，chat/wait 用
    // 房間表版 VA 0x44e068（更正 audit49 S01 只列後者）
    let msg = S.screen === "battle"
      ? "您可以利用 ALT+PrtSC 鍵列印本畫面並寄到本公司來申請亦可,如您有安全上的考量."
      : "可以利用 ALT+PrtSC 鍵列印本畫面並寄到本公司來申請亦可,如您有安全上的考量.";
    if (e.altKey) {
      S._reportCount = (S._reportCount || 0) + 1;
      msg = S._reportCount > 2 ? "請注意!!同一畫面資訊請勿發送兩次."
        : "請把您所申請的資料再發送乙次.（單機無伺服器）";
    }
    if (S.screen === "battle" && S.battle) pushChatLog(S.battle, msg, 3, false);
    else roomChatPush(msg, 3);
    return;
  }
  const map = { ArrowLeft:"left", ArrowRight:"right", ArrowUp:"up", ArrowDown:"down",
                a:"left", d:"right", w:"up", s:"down",
                A:"left", D:"right", W:"up", S:"down" };
  const codeMap = { Numpad4:"left", Numpad6:"right", Numpad8:"up", Numpad2:"down" };
  const dirKey = map[e.key] || codeMap[e.code];
  if (dirKey) S.keys[dirKey] = false;
  if (e.key === " ") releaseCharge("key");
  // IN-13..18 Ctrl+字母 keyup 觸發（放開字母且 Ctrl 仍按住）VA 0x410b8b 模式
  if (!e.ctrlKey || e.altKey || e.metaKey) return;
  const k = e.key.toLowerCase();
  if (k === "m") { S._ctrlMDead = !S._ctrlMDead; return; } // IN-07 死旗標
  const tag = (e.target && e.target.tagName) || "";
  if (tag === "INPUT" || tag === "TEXTAREA") return;
  const act = id => { e.preventDefault(); clickBtnById(id); };
  if (S.screen === "login") {
    if (k === "l") act("btnStart"); else if (k === "i") act("btnIdChange");
    else if (k === "n") act("btnNewId"); else if (k === "x") act("btnExit");
  } else if (S.screen === "lobby" && S.lobbyPanel === "notice") {
    // P48-13 NOTICE面板Ctrl VA 0x420ea5
    if (k === "f") act("noticeFind"); else if (k === "n") act("noticeNext");
    else if (k === "p") act("noticePrev"); else if (k === "q") act("bPanelQuit");
    else if (k === "w") { e.preventDefault(); toast("WRITE（單機揭示板唯讀）【適配】", 1400); }
    else if (k === "d") act("panelScroll1"); else if (k === "s") act("panelScroll3");
    else if (k === "u") act("panelScroll2");
  } else if (S.screen === "lobby" && S.lobbyPanel === "ranking") {
    // P48-13 RANKING面板Ctrl VA 0x420d3c
    if (k === "f") act("rankFind"); else if (k === "n") act("rankNext");
    else if (k === "p") act("rankPrev"); else if (k === "q") act("bPanelQuit");
    else if (k === "d") act("panelScroll1"); else if (k === "s") act("panelScroll3");
    else if (k === "u") act("panelScroll2");
  } else if (S.screen === "lobby" && !S.lobbyPanel) {
    if (k === "n") act("bNotice"); else if (k === "o") act("bOption");
    else if (k === "r") act("bRanking"); else if (k === "x") act("btnExit");
  } else if (S.screen === "shop") {
    if (k === "x") act("bBack"); // IN-15
  } else if (S.screen === "wait") {
    if (k === "c") act("bCreate"); else if (k === "o") act("bShop");
    else if (k === "x") act("btnExit");
  } else if (S.screen === "chat") {
    if (k >= "a" && k <= "h") act("team" + (k.charCodeAt(0) - 97));
    else if (k === "i") act("bItem"); else if (k === "n") act("stageNext");
    else if (k === "p") act("stagePrev"); else if (k === "o") act("bShop");
    else if (k === "r") { e.preventDefault(); toast("READY（單機房主直接 START）【適配】", 1400); }
    else if (k === "s") act("bStart"); else if (k === "t") act("bTitle");
    else if (k === "x") act("btnExit");
  } else if (S.screen === "result") {
    if (k === "x") act("bBack");
  } else if (S.screen === "option" || S.screen === "help") {
    if (k === "x") act("bBack");
  } else if (S.screen === "server") {
    if (k === "x") act("srvExit");
  } else if (S.screen === "error") {
    if (k === "x") act("errExit"); // P-03
  }
});
window.addEventListener("blur", clearKeysAndCharge);
// AD-03【適配明標】visibilitychange 暫停音樂＋suspend AudioContext（AU-21）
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
let mouseX = -999, mouseY = -999, mouseSeenAt = 0, mouseIsMouse = false;
let dragCam = null;
cv.addEventListener("contextmenu", e => e.preventDefault());
cv.addEventListener("pointermove", e => {
  const r = cv.getBoundingClientRect();
  mouseX = (e.clientX - r.left) / r.width * W;
  mouseY = (e.clientY - r.top) / r.height * H;
  mouseSeenAt = performance.now();
  mouseIsMouse = e.pointerType === "mouse";
  S.mousePos = { x: mouseX, y: mouseY, active: true,
                 touch: e.pointerType === "touch" };
  if (dragCam && e.pointerId === dragCam.id && S.battle && S.screen === "battle") {
    const dx = e.clientX - dragCam.x, dy = e.clientY - dragCam.y;
    if (Math.hypot(dx, dy) > 10) dragCam.active = true;
    if (dragCam.active) {
      const b = S.battle;
      b.camX = clamp(dragCam.camX - dx / r.width * W, 0, Math.max(0, b.worldW - 641));
      b.camY = clamp(dragCam.camY - dy / r.height * H, 0, 560);
      // v52 拖曳同步 focus 並保持手動焦點至開火/回合切換【適配】，
      // 否則追彈/落箱下一幀立刻搶回（跑錯焦點主因之一）。
      b._camHold = true;
      setFocus(b, b.camX + 320, b.camY + 240, 0);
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
if (S.screen === "logo") { ensureAudio(); logoSkip(); return; }
  if (S.screen === "notice") { setScreen("server"); return; }
  if (S.screen !== "battle" || S.paused || e.button !== 0) return;
  if (S.battle && S.battle.phase === "tour") { finishTour(S.battle); return; } // ST-25 跳過【適配】
  if (dragCam) return;
  const r0 = cv.getBoundingClientRect();
  const px = (e.clientX - r0.left) / r0.width * W;
  const py = (e.clientY - r0.top) / r0.height * H;
  if (px >= 227 && px <= 545 && py >= 431 && py <= 453) {
    S.battle.powerMarkerX = Math.trunc(px); // 原版點擊只設力度標記，不蓄力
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
function finishFlyingIfDone(b) {
  // P49-02 安全守衛【適配】：射手死亡取消pending；逾60frame強制生成防卡死
  if (b.pendingShot && !b.pendingShot.t.alive) b.pendingShot = null;
  else if (b.pendingShot && ++b.pendingShot.age > 180) spawnPendingShot(b);
  // T48-08/09 最後一發/衛星結算即結束，不等下落/爆炸/10tick VA 0x414150
  if (b.phase !== "flying" || b.projectiles.length || b.satellites.length ||
      b.pendingShot) return false; // P49-02 pose5前不結束回合
  const cur = b.current;
  const lastItem = b._lastItemShot; b._lastItemShot = null;
  if (lastItem != null && ITEM_DEFS[lastItem].bytes[4] === 0 &&
      cur && cur.alive && !b.ended &&
      !(cur.autoDouble && cur.autoDouble.angle != null)) { // B53-04 bytes[4]結算只在雙發第二發後
    b.phase = cur.isPlayer ? "aim" : "aiThink"; b.phaseT = 0;
    cur.fired = false;
    toast(`${cur.name} 解毒彈後可再行動`);
    refreshHudItems(); refreshWeaponBtns();
    return true;
  }
  afterShot(b);
  return true;
}
function updateBattle(b, dt) {
  b.time += dt;
  const tickBoundary = b.time % 3 < dt;
  // VA 0x4281e7 追趕在實體更新前；flag=0 focus 變更下一 tick 才反映
  if (tickBoundary && (!dragCam || !dragCam.active)) stepCamera(b);
  if (b.leaves) {
    const leafN = fxFrames("leave" + String(b.stageIdx).padStart(2,"0")) || 1;
    for (const lf of b.leaves) {
      lf.y += dt; lf.x += b.wind / 30 * dt;
      if (tickBoundary) lf.frame = (lf.frame + 1) % leafN;
    }
    b.leaves = b.leaves.filter(lf => lf.y <= 960);
    // D4 leave補充相位 VA 0x42741a/0x4281ec：counter初值0、a58==0即補、之後每4tick
    if (tickBoundary) {
      if ((b.leafSpawnTick ?? 0) % 4 === 0)
        b.leaves.push({ x: Math.floor(Math.random() * (b.worldW + 2000)) - 1000,
                        y: 0, frame: Math.floor(Math.random() * leafN) });
      b.leafSpawnTick = (b.leafSpawnTick ?? 0) + 1;
    }
  }
  // A35 雪實體粒子 VA 0x413bc0：雪天每tick生5、life50+rand50、y+3px/tick
  if (!b.snowParticles) b.snowParticles = [];
  if (tickBoundary) {
    if (b.snowRounds > 0)
      for (let i = 0; i < 5; i++)
        b.snowParticles.push({ x: Math.floor(Math.random()*b.worldW),
          y: Math.floor(Math.random()*960), life: 50 + Math.floor(Math.random()*50) });
    b.snowParticles = b.snowParticles.filter(sp => {
      if (b.snowRounds <= 0) return false;
      sp.life--; sp.y += 3;
      sp.x += (b.wind + Math.floor(Math.random()*51) - 25) / 10;
      return sp.life >= 0; // P49-08 無y出界死亡 VA 0x40f5a3
    });
  }
  if (b.debris) b.debris = b.debris.filter(d => {
    d.t += dt; d.x += d.vx * dt / 3; d.y += d.vy * dt / 3; d.vy += dt / 9;
    return d.t < d.max;
  });
  for (const t of b.tanks) if (t.dmgNum && t.dmgNum.t < 999) t.dmgNum.t += dt;
  if (b.fxParticles) b.fxParticles = b.fxParticles.filter(pt => {
    if (pt.kind === "smoke") { // A36 counter隨機+1/+2、>=7死亡 VA 0x40f720
      pt.t++;
      if (tickBoundary) pt.counter = (pt.counter ?? 0) + (Math.random() < 0.5 ? 1 : 2);
      return pt.counter < 7;
    }
    return pt.t++ < pt.max; // D53-14 壽命實繪 frame 數＝max（舊 ++t<max 少 1 frame）
  });
  b.phaseT += dt;
  if (b.phase === "tour") {
    b.tourT += dt;
    const arrived = b.camX === b.camTargetX && b.camY === b.camTargetY;
    if ((arrived && (b.tourSlot >= 0 || tickBoundary)) || b.tourT > 300) { // D5 首tick停(0,0)才進槽0 VA 0x428241
      b.tourSlot++; b.tourT = 0;
      if (b.tourSlot >= b.tanks.length) { finishTour(b); return; }
      centerCamOn(b, b.tanks[b.tourSlot]);
    }
    for (const t of b.tanks) updateTankAction(b, t);
    return;
  }
  if (b.chatInput && b.time % 3 === 0) {
    const table = [458, 460, 465, 475, 480], ci = b.chatInput;
    const target = ci.open ? 458 : 480;
    if (ci.y !== target) {
      const idx = table.indexOf(ci.y);
      ci.y = table[idx + (ci.open ? -1 : 1)] ?? target;
    }
  }
  if (b.ended) {
    b.explosions = b.explosions.filter(e => e.t++ < e.max); // D53-14 壽命＝max frame
    b.texts = b.texts.filter(t => ++t.t < 95);
    return;
  }
  // T48-01/10/11 次序：毒雲→火災→爆炸圖→子彈→地雷/地面箱→坦克→衛星→落下箱
  b._deferEnd = 1;
  updateObjects(b, dt, "pre");
  b.explosions = b.explosions.filter(e => e.t++ < e.max); // D53-14 壽命＝max frame
  b.texts = b.texts.filter(t => ++t.t < 95);
  if (b.projectiles.length) {
    const hadProj = b.projectiles.length;
    // audit54 §6 主彈轉移 VA 0x414150/0x402cf0：逐顆結算（生成序）、
    // 死亡當下立即轉移給第一顆存活者其餘清 main；已步進新主彈本
    // tick 不 snap（focus 停上一 tick），未步進者本 tick 稍後 snap。
    const stepped = new Set();
    b.projectiles = b.projectiles.filter(p => {
      const dead = stepProjectile(b, p);
      stepped.add(p);
      if (dead && p.main) {
        let transferred = false;
        for (const q of b.projectiles) {
          if (q === p) continue;
          q.main = !transferred;
          if (!transferred) q._justTransferred = stepped.has(q);
          transferred = true;
        }
      }
      return !dead;
    });
    if (hadProj && !b.projectiles.length) b._mineDue = true; // R49-20 結算frame同tick查地雷
    if (b.projectiles.length && !b._camHold) {
      // 主彈每 tick flag=1 snap（VA 0x4073c9 ebx=1），以主彈 age%3
      // 對齊其 tick 邊界（與 stepProjectile tick 段同相位）；t9w2
      // 兩主彈取後更新者；剛接手且已步進者本 tick 不 snap
      const mains = b.projectiles.filter(p =>
        p.main && !p._justTransferred && p.age % 3 === 0);
      const p = mains[mains.length - 1];
      if (p) setFocus(b, p.tornadoCaptured ? p.tornadoX : p.x, p.y, 1);
    }
    b.projectiles.forEach(p => { p._justTransferred = false; });
  }
  // R49-20 地雷/地面箱段在finishFlying之前（同tick檢查 VA 0x40e850）；
  // R49-21 每tick檢查一次（tickBoundary守衛；結算frame額外一次【適配明標】）
  if (tickBoundary || b._mineDue) { b._mineDue = false; updateObjects(b, dt, "mine"); }
  if (finishFlyingIfDone(b)) { b._deferEnd = 0; return; }
  // 坦克段 T48-11：計時→action→輸入→出界→下落
  let cur = b.current;
  if (cur && cur.alive && (b.phase === "aim" || b.phase === "aiThink")) {
    cur.turnTime += dt;
    const remainTicks = 401 - Math.floor(cur.turnTime / 3);
    // D53-11 原版先播後 decrement/逾時（VA 0x408e3f）：播放點 400,380,…,20,0
    // 共 21 聲，remain=0 播 Turn（remain/20>5 Warring 否則 Turn）
    if (remainTicks >= 0 && remainTicks % 20 === 0 &&
        cur._timerSfxAt !== remainTicks) {
      cur._timerSfxAt = remainTicks;
      sfx(remainTicks / 20 > 5 ? "Warring.wav" : "Turn.wav", 0.5, { force: true });
    }
    // T48-12 逾時在輸入之前判定 VA 0x408e22
    if (cur.turnTime >= TURN_LIMIT) {
      toast("回合時間到，跳過本回合");
      cur.fired = false; b.charge = null;
      b._deferEnd = 0; afterShot(b); return;
    }
    if (TURN_LIMIT - cur.turnTime === 300) toast("剩 5 秒！", 1500);
  }
  for (const t of b.tanks) {
    updateTankAction(b, t);
    if (t.itemup && ++t.itemup.t >= 60) t.itemup = null;
    if (t.shieldShowT > 0) t.shieldShowT--;
    // A18 here counter僅自己回合每tick+1 mod8 VA 0x408ddc
    if (tickBoundary && t === cur && t.alive &&
        (b.phase === "aim" || b.phase === "aiThink"))
      t.hereCounter = ((t.hereCounter || 0) + 1) % 8;
    // D53-12/T48-03 中毒 action7：per-tank counter [+0x2fc] 每 tick +1、
    // (c+1)%10==0 觸發，條件中毒且非 action12 且未死亡（VA 0x40903a-0x409071）；
    // 開火中由 setAction 守衛擋下（音效副作用照 D53-10）
    if (tickBoundary) {
      t.poisonCounter = (t.poisonCounter || 0) + 1;
      if (t.poisonCounter % 10 === 0 && t.alive && t.poison && t.action !== 12)
        setAction(t, 7);
    }
  }
  cur = b.current;
  if ((b.phase === "aim" || b.phase === "aiThink") && cur && !cur.alive) {
    b._deferEnd = 0; afterShot(b); return;
  }
  if (b.phase === "aim" && cur && cur.isPlayer && cur.alive &&
      !(b.chatInput && b.chatInput.open)) {
    // P48-02 眩暈改全螢幕波浪（draw段），不再擺動角度
    const rev = effectActive(cur,"reverse") ? -1 : 1;
    cur._angHold = (S.keys.up || S.keys.down) ? (cur._angHold || 0) + dt : 0;
    const angMul = cur._angHold > 18 ? Math.min(2, 1 + (cur._angHold - 18) / 30) : 1;
    const angleSpeed = effectActive(cur,"angleLock") ? 0 : (1/3) * angMul;
    if (S.keys.up) cur.angle += angleSpeed * rev;
    if (S.keys.down) cur.angle -= angleSpeed * rev;
    cur.angle = clamp(cur.angle, cur.def.angle_min, cur.def.angle_max);
    if (!b.charge && (S.keys.left || S.keys.right)) {
      if (S.keys.left && S.keys.right) {
        if (S._lastDir === "right") moveTank(b, cur, 1*rev, 1);
        else moveTank(b, cur, -1*rev, 1);
      } else if (S.keys.left) moveTank(b, cur, -1*rev, 1);
      else moveTank(b, cur, 1*rev, 1);
      centerCamOn(b, cur);
    } else {
      cur.moveAcc = 0;
      stopSfxLoop(`Move${cur.id}.wav`);
      if (cur.action === 8 || cur.action === 9)
        setAction(cur, idleAction(cur));
    }
    if (b.charge && !b.charge.ai) {
      b.charge.power += 1/3;
      if (b.charge.power >= cur.def.max_power) {
        b.charge.power = cur.def.max_power;
        b._deferEnd = 0;
        releaseCharge(b.charge.source);
        return;
      }
    }
  }
  if (b.phase === "aiThink" && cur && !cur.isPlayer && cur.alive)
    aiStep(b, dt);
  if (b.phase === "autoFire" && b.phaseT > 24) {
    const s = b.autoShot; b.autoShot = null;
    b._deferEnd = 0;
    if (s && s.t.alive && !checkBattleEnd(b)) {
      s.t.facing = s.facing; s.t.weapon = s.weapon;
      // B53-04 第二發沿用第一發投射道具/attach/威力/穿風
      fire(b, s.t, s.angle, s.power, { itemShot: s.itemShot ?? null,
        fireAttach: !!s.fireAttach, poisonAttach: !!s.poisonAttach,
        amplifiedNext: !!s.amplifiedNext, throughTornado: !!s.throughTornado });
    } else afterShot(b);
    return;
  }
  for (const t of b.tanks) {
    if (t.alive && (t.x < 0 || t.x >= b.worldW || t.y >= 960)) {
      // AD-01【適配明標】掉出地圖死亡無 explo，較接近原版（音效時點同上）
      t.hp = 0; t.alive = false; setAction(t, 12, true);
      onTankDeathSfx(b, t);
      toast(`${t.name} 掉出地圖！`, 2000);
    }
  }
  if (b.time % 3 === 0) {
    for (const t of b.tanks) {
      // C7 觸發面 VA 0x40ab95：action12/10/5/7或fallSpeed!=0；死者亦下落
      if (!t.falling && (t.action === 0 || t.action === 11)) {
        const gy0 = groundY(b, t.x, t.y - 15);
        if (gy0 == null || gy0 - t.y > 1) {
          t.falling = true; t.fallSpeed = 1; t.vy = 1;
        }
      }
      if (!t.falling && ![12,10,5,7].includes(t.action) && !t.fallSpeed) continue;
      if (!t.falling) { t.falling = true; if (!t.fallSpeed) t.fallSpeed = 1; }
      const gy = groundY(b, t.x, t.y - 15) ?? 10000;
      const fs = t.fallSpeed || 1;
      if (t.y + fs < gy) { t.fallSpeed = fs + 1; t.y += t.fallSpeed; }
      else if (fs >= 5) { t.y = gy - fs; t.fallSpeed = 1; }
      else { t.y = gy; t.fallSpeed = 0; t.falling = false; }
      t.vy = t.fallSpeed;
      // v52 本機坦克下落跟隨 flag=0（VA 0x40a676 action10；遠端不跟）
      if (t.isPlayer && t.falling && !b._camHold) centerCamOn(b, t);
    }
  }
  updateObjects(b, dt, "sat");
  if (finishFlyingIfDone(b)) { b._deferEnd = 0; return; }
  updateObjects(b, dt, "fall");
  b._deferEnd = 0;
  if (checkBattleEnd(b)) return; // T48-10 tick末判定
  if (tickBoundary) {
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
  // VA 0x428398/0x42842c：邊緣 focus +-30/tick flag=0；v52 改以 focus 為準
  // （舊版以 clamp 後 camTarget 重建 focus，邊界反向跳焦點）。
  // 僅滑鼠：觸控拖曳後 mouseSeen 殘留曾造成邊緣誤捲【適配防護】。
  if (b.phase !== "tour" && !dragCam && tickBoundary && mouseIsMouse &&
      performance.now() - mouseSeenAt < 2500 &&
      (mouseX < 10 || mouseX > 630 || mouseY < 10 || mouseY > 470)) {
    let fx = b.focusX, fy = b.focusY;
    if (mouseX < 10) fx -= 30;
    if (mouseX > 630) fx += 30;
    if (mouseY < 10) fy -= 30;
    if (mouseY > 470) fy += 30;
    setFocus(b, fx, fy, 0);
    b._camHold = false;
  }
  if (b._shake > 0) b._shake = Math.max(0, b._shake - dt * 0.7);
}
function playLogoSfx() { // S-04/D53-06 logo 音 ctor VA 0x4262ae、110tick VA 0x42637b
  sfx("logo.wav", 0.8, { force: true });
}
function maybeLogoGestureSfx() {
  // D53-06【適配明標】autoplay 限制下 ctor/110tick 播可能無聲，首次手勢補播一次；
  // 若手勢同時觸發 logoSkip，_logoKeepSfx 使 setScreen 不截斷補播（1 秒內有效）
  if (S.screen !== "logo" || !S._logoSfxBlocked || S._logoGestureSfx) return;
  S._logoGestureSfx = true; S._logoSfxBlocked = false; S._logoKeepSfx = true;
  playLogoSfx();
  setTimeout(() => { if (S.screen === "logo") S._logoKeepSfx = false; }, 1000);
}
function logoAdvance() { // A13 stage機 VA 0x426330；P48-04 結束直達server
  if (S.logoStep < 3) { S.logoStep++; S.logoTimer = 0; }
  else { S.logoStep = 0; S.logoTimer = 0; setScreen("server"); }
}
function logoSkip() { S.logoStep = 0; S.logoTimer = 0; setScreen("server"); } // A13 按鍵/點擊直達結尾 VA 0x4266b0
function update(dt) {
  S.uiTick += dt;
  if (S.screen === "logo") {
    S.logoTimer += dt;
    // D53-06 stage0 counter==110 再播 logo.wav（VA 0x42637b）；ctor 已先播一次
    if (S.logoStep === 0 && !S._logoSfxReplayed && S.logoTimer >= 330) {
      S._logoSfxReplayed = true; playLogoSfx();
      if (audioGestured) S._logoSfxBlocked = false;
    }
    // D53-07 以 >= 進段對齊 121/81/71/71 tick
    if (S.logoTimer >= (LOGO_DUR[S.logoStep] || 213)) logoAdvance();
    return;
  }
  if (S.screen === "notice") {
    S.noticeTimer = (S.noticeTimer || 0) + dt;
    if (S.noticeTimer > 1800) setScreen("server"); // P47-15 600tick=30s VA 0x4267e0
    return;
  }
  if (S.screen === "load") { // P49-05 每tick(3frame)恰1步、不補跑 VA 0x41128b
    S._loadAcc = (S._loadAcc || 0) + dt;
    while (S._loadAcc >= 3) { S._loadAcc -= 3;
      S.loadStep = Math.min(71, (S.loadStep || 0) + 1); }
    if (S.loadStep >= 71 && S.loadReady && S.battle) {
      const b = S.battle; setScreen("battle");
      if (!b.abandoned) initBattleField(b);
    }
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
// D53-07 stage0 121tick、各組淡入25+停留31/21/21+淡出25=81/71/71tick（frame=×3）
const LOGO_DUR = [363, 243, 213, 213]; // A13 VA 0x426330
// D53-07 palette VA 0x439f90 edi=100-arg、arg100=黑/arg0=全亮：stage1 淡入、
// stage3 淡出（audit48 A13 方向標籤更正）；drawLogo alpha 淡入→停留→淡出正確不改
function drawLogo() {
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  if (S.logoStep === 0) return; // A13 stage0黑畫面
  const key = ["screen_logo_ccr", "screen_logo_mars", "screen_logo2"][S.logoStep - 1];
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
                shop: "shop", option: "option", help: "error", error: "error",
                result: (S.battle && S.battle.winner === "player")
                  ? "result" : "result_lose" }[name];
  if (key) drawImageFit(IMG["screen_" + key], 0, 0, W, H);
}
function drawCursor() {
  const m = S.mousePos;
  if (!m || !m.active || m.touch) return;
  if (S.screen === "notice" || S.screen === "logo") return; // VA 0x411845
  let frame = 10 + (Math.floor(S.uiTick / 3) % 4); // A03 每幀1tick VA 0x436a90
  if (S.screen === "battle") {
    const dx = m.x < 10 ? -1 : m.x > 630 ? 1 : 0;
    const dy = m.y < 10 ? -1 : m.y > 470 ? 1 : 0;
    const map = { "1,0": 1, "1,-1": 2, "0,-1": 3, "-1,-1": 4,
                  "-1,0": 5, "-1,1": 6, "0,1": 7, "1,1": 8 };
    if (dx || dy) frame = map[dx + "," + dy];
  } else if (m.y >= 5 && m.y <= 61 &&
             ((m.x >= 5 && m.x <= 165) || (m.x >= 170 && m.x <= 636))) { // VA 0x410dbd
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
  // AD-07【適配明標】tankPose 坡度平滑，避免像素地形取樣使姿勢逐幀抖動換幀
  t._poseSlope = t._poseSlope == null ? slope
    : t._poseSlope + (slope - t._poseSlope) * 0.25;
  const s = t._poseSlope;
  const base = s < -30 ? 0 : s < -10 ? 2 : s <= 10 ? 4 : s <= 30 ? 6 : 8;
  return base + (t.facing === 1 ? 1 : 0); // v14 奇數朝右、偶數朝左
}
function drawTank(b, t) {
  // AD-07/v30 移動平滑【適配明標】：邏輯座標整數步進（原版 tick），繪製座標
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
  // v45 char 296 幀全動作繪製（evidence_char.md §10）：主層朝左、
  // 翻轉層朝右（sheet 偶數主層/奇數翻轉層），原尺寸 hot spot、y-1
  const frameOff = charFrameOffset(b, t);
  const me0 = b.tanks.find(v => v.isPlayer);
  // B54-8 傻瓜狀態繪製替換 VA 0x408819 起：本機傻瓜 counter!=0 時
  // 全員以本機 tankType＋本機隊伍色繪製，名牌/HP 亦同（位置/動作/
  // 存活仍為各坦克自身）
  const stupid = me0 && effectPresent(me0, "stupidity");
  const disp = stupid ? me0 : t;
  const charName = "char" + String(disp.id).padStart(2,"0");
  const sheetIdx = frameOff * 2 + (t.facing === 1 ? 1 : 0);
  const invisible = effectActive(t,"invisible") || t.effects.invisible > 0;
  const sameTeam = me0 && t.team === me0.team;
  // P48-15 霧中敵方整台不畫 VA 0x408777（除霧不使個人霧中敵人可見）
  if (me0 && !sameTeam && (b.fogRounds > 0 || effectPresent(me0,"fog"))) return; // R49-18
  if (invisible && !sameTeam) return; // W39 敵隱形整台不畫 VA 0x4087b3
  ctx.save();
  // B54-4 同隊隱形 mode1→page2 src≈0.3（VA 0x4088a8/0x408994），且
  // 隱形分支優先於隊伍染色不疊加；bg 為任意底層不可精確預烘焙，
  // alpha0.3 為【適配近似，量化地板 MAE≈25.9】
  if (invisible) {
    ctx.globalAlpha = 0.3;
    if (!drawFx(charName, sheetIdx, x, y - 1)) {
      ctx.fillStyle = t.isPlayer ? "#ffd75a" : "#ff7a5a";
      ctx.fillRect(x-20, y-20, 40, 20);
    }
  } else if (S.teamColor) {
    // B54-2 隊伍染色 mode3→page0、bg=隊伍色索引常數（VA 0x40890a/
    // 0x4089e9），blend54_data.js 逐 stage 精確預烘焙
    const tint = blendedTeamFx(charName, sheetIdx, disp.team, b.stageIdx);
    if (tint) ctx.drawImage(tint.cv, x + tint.ox, y - 1 + tint.oy);
    else drawFx(charName, sheetIdx, x, y - 1);
  } else if (!drawFx(charName, sheetIdx, x, y - 1)) {
    ctx.fillStyle = t.isPlayer ? "#ffd75a" : "#ff7a5a";
    ctx.fillRect(x-20, y-20, 40, 20);
  }
  ctx.restore();
  // W27 powerup 改飛行尾跡，坦克頭上圖示移除
  if (t.itemup) { // A22 counter1..20 frame=5id+trunc(c/4) VA 0x408a44
    const c = Math.floor(t.itemup.t / 3) + 1;
    drawFx("itemup", 5 * t.itemup.id + Math.trunc(c / 4), x, y - 51, {noWrap:true});
  }
  // W48/W49/W50 名牌在坦克下方、無框、隊伍色+影(+1,0)、rank 左側；
  // HP條固定32x6、w=trunc(30*hp/max)、w>=10綠76/w<10紅36；死亡畫名牌不畫條
  const barY = (y + 4 > 330) ? y - 46 : y + 4; // VA 0x408a7e
  if (t.alive) {
    ctx.fillStyle = "rgb(255,255,255)"; ctx.fillRect(x - 16, barY, 32, 6);
    const w = Math.trunc(30 * Math.max(0, disp.hp) / disp.maxHp); // B54-8 HP 亦同
    if (w > 0) {
      ctx.fillStyle = w >= 10 ? "rgb(71,127,51)" : "rgb(251,51,39)";
      ctx.fillRect(x - 15, barY + 1, w, 4);
    }
  }
  const nameLen = byteLen(disp.name); // B54-8 名牌亦同
  const edi = x - 3 * nameLen - 8; // VA 0x408c3b
  drawFx("rank", disp.rankByte ?? 0, edi, barY + 10); // P47-01 id=100+rankByte
  txt(disp.name, edi + 17, barY + 10, { size: 12, color: "#000000", shadow: false });
  txt(disp.name, edi + 16, barY + 10,
      { size: 12, color: TEAM_COLORS[disp.team], shadow: false });
  // 效果圖示字串【適配 W54】置名牌右側
  const effIcons = [];
  if (t.shieldTimer > 0) effIcons.push("盾");
  if (t.poison) effIcons.push("毒");
  if (effectPresent(t,"vertigo")) effIcons.push("暈"); // R49-18
  if (effectActive(t,"moveLock")) effIcons.push("固");
  if (effectActive(t,"angleLock")) effIcons.push("角");
  if (invisible) effIcons.push("隱");
  if (effectActive(t,"powerHalf")) effIcons.push("能");
  if (effectPresent(t,"reverse")) effIcons.push("反");
  if (effectActive(t,"stupidity")) effIcons.push("傻");
  if (effectPresent(t,"fog")) effIcons.push("霧");
  if (effectActive(t,"moveUp")) effIcons.push("移");
  if (effectActive(t,"eavesdrop")) effIcons.push("聽");
  if (effectActive(t,"defog")) effIcons.push("燈");
  if (t.stealRounds > 0) effIcons.push("竊");
  if (t.pendingItemShot != null) effIcons.push("待");
  if (t.fireAttach) effIcons.push("火");
  if (t.poisonAttach) effIcons.push("毒雲");
  if (t.autoDouble) effIcons.push("雙");
  if (effIcons.length)
    txt(effIcons.join(""), edi + 16 + textW(disp.name, 12) + 4, barY + 10,
        { size: 12, color: "#bcd0ff" });
  // T41 傷害數字：40tick、y-50起每tick上升1、紅36/回復59、無前綴不淡出
  if (t.dmgNum && t.dmgNum.t < 120 && t.dmgNum.value !== 0) {
    const str = String(t.dmgNum.value);
    txt(str, x - 4 * str.length, y - 50 - t.dmgNum.t / 3,
        { size: 13, color: t.dmgNum.value > 0 ? "rgb(251,51,39)" : "rgb(191,159,91)",
          shadow: false });
  }
  // AD-07【適配明標】shield 相位全域（b.time）vs per-tank，audit48 已定不計錯誤
  // R12 shield最後畫 VA 0x408d93
  if (t.shieldShowT > 0) {
    if (!drawFx("shield", Math.floor(b.time/3) % 5, x, y))
      { ctx.strokeStyle = "rgba(120,220,255,.9)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y-20, 34, 0, Math.PI*2); ctx.stroke(); }
  }
}
const tintCache = new Map();
// B54-2/B54-3 blend54 精確查表（js/blend54_data.js，證據見
// research/audit54_blend.md）：隊伍染色 mode3→page0 bg=隊伍色索引
// （VA 0x40890a）；道具停用 mode2→page1 bg=索引81（VA 0x41829e）。
// char/playitem PNG 為 stage0 palette 無損烘焙，RGB 反查 src 索引
// 位置；白色 96/255 歧義取 96（255 的 64px 明標，audit54_blend §3.1）
let blend54 = null;
function blend54Init() {
  if (blend54 || !window.F2BLEND54) return blend54;
  const D = window.F2BLEND54;
  const dec = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
  const keyMap = b64 => { const k = dec(b64), m = new Map();
    for (let i = 0; i < k.length / 3; i++) {
      const key = (k[i*3] << 16) | (k[i*3+1] << 8) | k[i*3+2];
      if (!m.has(key)) m.set(key, i); } return m; };
  blend54 = { dict: dec(D.dictB64), charKey: keyMap(D.charKeyB64),
    itemKey: keyMap(D.itemKeyB64), teamRes: dec(D.teamResB64),
    itemRes: dec(D.itemResB64), nChar: D.charSrc.length,
    nItem: D.itemSrc.length };
  return blend54;
}
function origImg(key) { // 繞過 applyStagePalette 換色，取 stage0 烘焙原圖
  const hit = palSwapped.find(([k]) => k === key);
  return hit ? hit[1] : IMG[key];
}
function exactBlendFx(img, sx, sy, w, h, keyMap, res, resBase) {
  const B = blend54Init();
  if (!B || !img || !img.complete || !img.naturalWidth) return null;
  const cv2 = document.createElement("canvas");
  cv2.width = Math.max(1, w); cv2.height = Math.max(1, h);
  const g = cv2.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, sx, sy, w, h, 0, 0, w, h);
  try {
    const d = g.getImageData(0, 0, cv2.width, cv2.height), px = d.data;
    for (let i = 0; i < px.length; i += 4) {
      if (!px[i+3]) continue;
      const pos = keyMap.get((px[i] << 16) | (px[i+1] << 8) | px[i+2]);
      if (pos == null) continue; // 未知色保留原色（不猜）
      const di = res[resBase + pos] * 3;
      px[i] = B.dict[di]; px[i+1] = B.dict[di+1]; px[i+2] = B.dict[di+2];
    }
    g.putImageData(d, 0, 0);
  } catch (e) { return null; }
  return cv2;
}
function blendedTeamFx(name, frame, team, stageIdx) {
  const meta = FX[name]; if (!meta || !meta.length) return null;
  const f = meta[((frame % meta.length) + meta.length) % meta.length];
  const stage = Math.min(10, Math.max(0, stageIdx || 0));
  const key = name + ":" + frame + ":team" + team + ":stage" + stage;
  let hit = tintCache.get(key);
  if (!hit) {
    const B = blend54Init();
    let cv2 = B && exactBlendFx(origImg("fx_" + name), f[0], f[1], f[2], f[3],
      B.charKey, B.teamRes, ((stage * 8) + (team & 7)) * B.nChar);
    if (!cv2) { // 資料未載入 fallback：0.7*src+0.3*隊伍色【適配明標】
      const im = IMG["fx_" + name];
      if (!im || !im.complete || !im.naturalWidth) return null;
      cv2 = document.createElement("canvas");
      cv2.width = Math.max(1, f[2]); cv2.height = Math.max(1, f[3]);
      const g = cv2.getContext("2d", { willReadFrequently: true });
      g.drawImage(im, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
      try {
        const img = g.getImageData(0, 0, cv2.width, cv2.height), d = img.data;
        const base = TEAM_RGB[team & 7];
        for (let i = 0; i < d.length; i += 4) {
          if (!d[i + 3]) continue;
          d[i]     = base[0] * 0.3 + d[i] * 0.7;
          d[i + 1] = base[1] * 0.3 + d[i + 1] * 0.7;
          d[i + 2] = base[2] * 0.3 + d[i + 2] * 0.7;
        }
        g.putImageData(img, 0, 0);
      } catch (e) { return null; }
    }
    hit = { cv: cv2, ox: f[4], oy: f[5] };
    if (tintCache.size > 400) tintCache.clear();
    tintCache.set(key, hit);
  }
  return hit;
}
// B54-3 道具停用精確變暗：底色索引81=(119,137,147) 由呼叫端先填，
// 此 canvas 透明像素留底色（VA 0x418251 填 rect 後疊圖示）
function disabledItemFx(id, stageIdx) {
  const m = frameMeta("playitem", id); if (!m) return null;
  const stage = Math.min(10, Math.max(0, stageIdx || 0));
  const key = "disabledItem:" + id + ":stage" + stage;
  let hit = tintCache.get(key);
  if (!hit) {
    const B = blend54Init();
    const cv2 = B && exactBlendFx(origImg("ui_playitem"), m.x, m.y, m.w, m.h,
      B.itemKey, B.itemRes, stage * B.nItem);
    if (!cv2) return null; // 資料未載入時呼叫端 fallback alpha0.5【適配】
    hit = { cv: cv2, w: m.w, h: m.h };
    if (tintCache.size > 400) tintCache.clear();
    tintCache.set(key, hit);
  }
  return hit;
}
function tintedFx(name, frame, color) {
  const meta = FX[name]; if (!meta || !meta.length) return null;
  const im = IMG["fx_" + name];
  if (!im || !im.complete || !im.naturalWidth) return null;
  const f = meta[((frame % meta.length) + meta.length) % meta.length];
  const key = name + ":" + frame + ":" + color;
  let hit = tintCache.get(key);
  if (!hit) {
    const cv2 = document.createElement("canvas");
    cv2.width = Math.max(1, f[2]); cv2.height = Math.max(1, f[3]);
    const g = cv2.getContext("2d");
    g.drawImage(im, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color; g.fillRect(0, 0, cv2.width, cv2.height);
    hit = { cv: cv2, ox: f[4], oy: f[5] };
    if (tintCache.size > 400) tintCache.clear();
    tintCache.set(key, hit);
  }
  return hit;
}
function fogAlphaFor(b, t) {
  // B54-5 霧=palette idx128-255 向白 60%（VA 0x4017ee push 0x3c、
  // 公式 0x43a030）；本機死亡後以 40% 重建（VA 0x428948）故死亡後
  // 0.40。overlay 為【適配近似】（stage0 低索引層/leave 等殘差明標，
  // audit54_blend §5.1），全場/個人相同不疊加
  if (!t) return 0;
  if (effectActive(t,"defog")) return 0;
  if (!(b.fogRounds > 0 || effectPresent(t,"fog"))) return 0; // R49-18
  return (t.isPlayer && !t.alive) ? 0.40 : 0.60;
}
function drawBattle() {
  const b = S.battle;
  ctx.fillStyle = "#87b5e0"; ctx.fillRect(0,0,W,VIEW_H);
  if (!b) return;
  const st = b.stage;
  const tick = tickOf(b);
  // R01-R18 depth序 VA 0x437e70：bg/anim0→leave650→rain700→zone900→fg940
  // →ion/transfer950→落箱951→坦克1000→homming1001→powerup1670/smoke1690
  // →mine/地面箱1600/laser1680→子彈1700→flame1750→爆炸1800→fire1850→chemi1900
  const bg = st.bg.img;
  if (bg && bg.complete && bg.naturalWidth)
    ctx.drawImage(bg, st.bg.ox - b.camX/2, st.bg.oy - b.camY/2);
  if (b.animState.active && st.anim.length) {
    const l = st.anim[Math.min(b.animState.frame, st.anim.length-1)];
    if (l.img.complete && l.img.naturalWidth)
      ctx.drawImage(l.img, l.ox - b.camX / 2, l.oy - b.camY / 2);
  }
  if (b.leaves) { // P49-07 leave恆不透明depth650 VA 0x40df69（blend分支死碼）
    const leafName = "leave" + String(b.stageIdx).padStart(2,"0");
    for (const lf of b.leaves) {
      const x = lf.x - b.camX, y = lf.y - b.camY;
      if (x > -60 && x < W+60 && y > -60 && y < VIEW_H+60)
        drawFx(leafName, lf.frame, x, y);
    }
  }
  if (b.snowParticles) for (const sp of b.snowParticles) { // R18/A35 rain depth700
    const x = sp.x - b.camX, y = sp.y - b.camY;
    if (x > -20 && x < W+20 && y > -20 && y < VIEW_H+20)
      drawFx("rain", (sp.life >> 1) % 2, x, y);
  }
  for (const z of b.zones) { // R04 zone在fg之下
    const x = z.x-b.camX, y = z.y-b.camY;
    if (z.kind === "amplify") {
      // A34 pwall 75px平鋪、phase+5/tick、frame=(counter+段y)%5 VA 0x40f430
      let ok = false;
      for (let sy = -(z.phase || 0); sy < 1035; sy += 75)
        ok = drawFx("pwall", (((z.counter || 0) + sy) % 5 + 5) % 5,
                    x, sy - b.camY) || ok;
      if (!ok) { ctx.fillStyle = "rgba(255,220,90,.34)"; ctx.fillRect(x-12, y-180, 24, 200); }
    } else if (z.kind === "tornado") {
      // A33 tornado 74px平鋪、phase+8/tick、基礎幀2tick VA 0x40fa30
      let ok = false;
      for (let sy = -(z.phase || 0); sy < 1034; sy += 74)
        ok = drawFx("tornado", (((z.counter || 0) + sy) % 4 + 4) % 4,
                    x, sy - b.camY) || ok;
      if (!ok) { ctx.fillStyle = "rgba(190,220,255,.30)";
        ctx.beginPath(); ctx.arc(x, y, z.r+60, 0, Math.PI*2); ctx.fill(); }
    }
  }
  // D2 fg繪製列<960 VA 0x401aef：stage3/7底邊超出960部分不畫
  const fgDrawH = Math.max(0, Math.min(st.fg.h, 960 - st.fg.oy));
  if (b.fgCanvas && fgDrawH > 0) ctx.drawImage(b.fgCanvas, 0, 0, st.fg.w, fgDrawH, st.fg.ox - b.camX, st.fg.oy - b.camY, st.fg.w, fgDrawH);
  if (b.indCanvas && fgDrawH > 0) ctx.drawImage(b.indCanvas, 0, 0, st.fg.w, fgDrawH, st.fg.ox - b.camX, st.fg.oy - b.camY, st.fg.w, fgDrawH);
  // B54-5 霧 overlay 移至 fg/ind 之後、ion/tanks 之前：stage 層
  // （idx128-255）向白 60%，坦克/HUD/文字（低索引）不再被洗白
  { const fogA = fogAlphaFor(b, b.tanks.find(t=>t.isPlayer) || b.current);
    if (fogA > 0) {
      ctx.fillStyle = `rgba(255,255,255,${fogA})`;
      ctx.fillRect(0, 0, W, VIEW_H);
    } }
  // ion衛星 A42四state幀公式 VA 0x40c8a0
  for (const sat of b.satellites) {
    const x=sat.x-b.camX, y=sat.y-b.camY;
    // C3 絕對y：下降0->52(4/tick)、鎖定48、上升48-5/tick VA 0x40c8a0
    const satY = (sat.phase === "descend" ? 4*Math.ceil(sat.t/3)
      : sat.phase === "laser" ? 48 - 5*Math.ceil(sat.t/3) : 48) - b.camY;
    if (sat.phase === "descend") drawFx("ion", 0, x, satY);
    else if (sat.phase === "lock" && sat.t < 18)
      drawFx("ion", Math.floor(sat.t / 3), x, satY); // state2幀0-5
    else if (sat.phase === "lock") {
      drawFx("ion", 6 + (tick % 4), x, satY); // state3頂部幀6-9
      // P-05 光束 id=0x7a8+flagOffset+(counter%4) VA 0x40c9b4：
      // 道具32 flag=1 幀10-13；坦克10w2 增幅 flag=0 幀14-17（16x24）
      const beam = (sat.amplifiedDamage ? 14 : 10) + (tick % 4);
      for (let yy = 48 - b.camY; yy <= y; yy += 24) drawFx("ion", beam, x, yy); // C3 光束48起平鋪
    } else drawFx("ion", 0, x, satY); // state4固定幀0上升
  }
  if (b.fallingBomb) {
    const fb=b.fallingBomb, x=fb.x-b.camX, y=fb.y-b.camY;
    const flip = fb.x >= b.worldW / 2; // A46
    if (fb.phase === "warn") {
      // A46 state1每tick換幀、state2每2tick VA 0x40d3f0
      const frame = fb.t < 78 ? Math.floor(fb.t / 3) % 10
        : Math.floor((fb.t - 78) / 6) % 10; // C4 state2幀由0起 VA 0x40d4b4
      drawFx("transfer", frame, x, (fb.t < 78 ? 2*Math.floor(fb.t/3) : 50) - b.camY, {flip}); // C4 下降段
      drawFx("here", Math.floor(tick/2) % 4, x, VIEW_H - 6); // 落點提示【適配重用】
    } else {
      if ((fb.heliT||0) < 78) // C4 state4 x固定spawn、滿26tick才消失
        drawFx("transfer", Math.floor((fb.heliT||0) / 3) % 10, (fb.heliX??fb.x)-b.camX,
               50 - Math.floor((fb.heliT||0) / 3) * 2 - b.camY, {flip});
      if (!drawFx("item", 1 + (tick % 8), x, y)) {
        ctx.fillStyle = "#ffe98a"; ctx.fillRect(x-13,y-13,26,26);
      }
    }
  }
  for (const t of b.tanks) drawTank(b,t);
  if (b.current && b.current.alive && (b.phase === "aim" || b.phase === "aiThink")) {
    const cx = (b.current._rx ?? b.current.x) - b.camX;
    const cy = (b.current._ry ?? b.current.y) - b.camY;
    drawFx("here", (b.current.hereCounter || 0) >> 1, cx, cy - 51); // A18；AD-07 here 相位全域 vs per-tank 不計錯誤【適配明標】
  }
  // A41 homming鎖定框：追蹤彈鎖定後、vy>0、1tick/幀幀7空白 VA 0x40c4f0
  for (const p of b.projectiles) {
    if (p.homing && p.homed && p.homingTarget && p.vy > 0)
      drawFx("homming", tick % 8, p.homingTarget.x - b.camX,
             p.homingTarget.y - b.camY - 14, {noWrap:true});
  }
  // R14 powerup/smoke在子彈之下
  if (b.fxParticles) for (const pt of b.fxParticles) {
    if (pt.kind !== "powerup" && pt.kind !== "smoke") continue;
    const frame = pt.kind === "smoke" ? pt.counter
      : Math.min(pt.frames - 1, Math.floor(pt.t / 3));
    if (frame >= 0) drawFx(pt.kind, frame, pt.x - b.camX, pt.y - b.camY, {noWrap:true});
  }
  // R07/R09/R11 mine/地面箱/laser在坦克之上、子彈之下
  for (const m of b.mines) {
    const x=m.x-b.camX, y=m.y-b.camY;
    const meT = b.tanks.find(t=>t.isPlayer);
    const visible = b.snowRounds > 0 ||
      (m.owner && meT && m.owner.team === meT.team);
    if (!visible) continue;
    if (!drawFx("mine", Math.floor(tick/2) % 4, x, y)) {
      ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(x,y-4,7,0,Math.PI*2); ctx.fill();
    }
  }
  for (const box of (b.groundBoxes || [])) {
    const x=box.x-b.camX, y=box.y-b.camY;
    if (!drawFx("item", 0, x, y)) {
      ctx.fillStyle = "#ffe98a"; ctx.fillRect(x-13,y-13,26,26);
    }
  }
  if (b.fxParticles) for (const pt of b.fxParticles) {
    if (pt.kind !== "laser") continue;
    drawFx("laser", Math.min(pt.frames - 1, Math.floor(pt.t / 3)),
           pt.x - b.camX, pt.y - b.camY);
  }
  for (const p of b.projectiles) {
    if (p.tornadoCaptured && p.vx >= 0) continue;
    const x = p.x-b.camX, y = p.y-b.camY;
    // V53 原版 bucket VA 0x407ac0：螢幕角 atan2(vy,vx) 正規化0-360，bucket=7-trunc(deg/45)
    // （右7/右下6/下5/左下4/左3/左上2/上1/右上0）；舊版 atan2(-vy,vx) 上下鏡射致尾部著地
    let deg = Math.atan2(p.vy, p.vx) * 180 / Math.PI;
    if (deg < 0) deg += 360;
    const spin = (p.owner.id === 1 && p.weapon === 1) ||
                 (p.owner.id === 12 && p.weapon === 2);
    const dir = spin ? (p.spin || 0) : Math.max(0, Math.min(7, 7 - Math.trunc(deg / 45)));
    const frame = 4 * dir + (p.anim || 0);
    let ok = false;
    if (p.itemShot != null) ok = drawFx("fitem", frame, x, y);
    else ok = drawFx("bullet" + String(p.owner.id).padStart(2,"0"),
                     (p.weapon - 1) * 32 + frame, x, y);
    if (!ok) {
      const im = IMG[`bullet${p.owner.id}_${(p.weapon-1)*4+(p.anim||0)}`];
      if (im && im.complete && im.naturalWidth) ctx.drawImage(im, x-10, y-10);
      else { ctx.fillStyle = "#222"; ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2); ctx.fill(); }
    }
  }
  // A39 flame碎片 frame=4type+(life%4)反向循環 VA 0x40bde0
  if (b.debris) for (const d of b.debris) {
    const lifeTicks = Math.max(0, Math.ceil((d.max - d.t) / 3));
    if (!drawFx("flame", 4 * d.type + (lifeTicks % 4),
                d.x - b.camX, d.y - b.camY, {noWrap:true})) {
      ctx.fillStyle = "#c8a165";
      ctx.fillRect(d.x - b.camX, d.y - b.camY, 2, 2);
    }
  }
  // P49-20 砲口flame繪製段移除（定案無此功能）
  for (const e of b.explosions) {
    const x = e.x-b.camX, y = e.y-b.camY;
    if (e.laser) {
      ctx.strokeStyle = "rgba(140,230,255,.9)"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x, y-160); ctx.lineTo(x, (e.ty||e.y)-b.camY); ctx.stroke();
    }
    const frame = Math.floor(e.t / (e.div || 3));
    // A26/A27 超出檔案幀空白不wrap
    if (!drawFx(e.fx || "explo", frame, x, y, {noWrap:true})) {
      if (frame < fxFrames(e.fx || "explo")) {
        ctx.fillStyle = "rgba(255,160,40,.8)";
        ctx.beginPath(); ctx.arc(x,y,e.r*(0.5+e.t/e.max),0,Math.PI*2); ctx.fill();
      }
    }
  }
  for (const f of b.fires) { // R06/A32 fire depth1850、每團隨機相位
    const x=f.x-b.camX, y=f.y-b.camY;
    if (!drawFx("fire", (f.counter ?? f.animPhase ?? 0) % 18, x, y)) { // D53-13 frame=counter，與傷害同相位
      ctx.fillStyle = "rgba(255,110,40,.75)";
      ctx.beginPath(); ctx.ellipse(x,y-8,16,12,0,0,Math.PI*2); ctx.fill();
    }
  }
  for (const z of b.zones) { // R05/A31 chemi depth1900、只播幀0-3
    if (z.kind !== "poison") continue;
    const x = z.x-b.camX, y = z.y-b.camY;
    if (!drawFx("chemi", Math.floor((z.counter || 0) / 2) % 4, x, y)) {
      ctx.fillStyle = "rgba(120,255,90,.30)"; ctx.fillRect(x-40, y-20, 80, 37);
    }
  }
  // D3 本機死亡 palette 藍灰單色化 VA 0x42895c-0x428a94（0x43a100 全palette lum混合0xa0b4ff、
  // 再以40%重建霧palette、清defog/個人霧counter）；canvas無索引palette，以 'color' blend
  // （保留亮度、套色相/飽和）近似【適配】，僅戰場區（HUD不染），霧overlay在其後疊加次序同原版
  const meDead = b.tanks.find(t=>t.isPlayer);
  if (meDead && !meDead.alive) {
    meDead.defogRounds = 0;
    if (meDead.effects) delete meDead.effects.fog;
    if (meDead.active) delete meDead.active.fog;
    ctx.save();
    ctx.globalCompositeOperation = "color";
    if (ctx.globalCompositeOperation === "color") {
      ctx.fillStyle = "#a0b4ff"; ctx.fillRect(0, 0, W, VIEW_H);
    }
    ctx.restore();
  }
  // B54-5 霧 overlay 已移至 fg 後 tanks 前（見上）；本機死亡染色
  // 維持 'color' 近似【適配】，ImageData 精確公式待裁決不自行處理
  ctx.textAlign = "center"; ctx.font = "900 15px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif";
  for (const t of b.texts) { // R16 浮動文字【適配】
    ctx.globalAlpha = 1 - t.t/95;
    ctx.fillStyle = t.color;
    ctx.strokeStyle = "#000"; ctx.lineWidth = 3;
    const x=t.x-b.camX, y=t.y-b.camY-t.t*0.55;
    ctx.strokeText(t.text, x, y); ctx.fillText(t.text, x, y);
  }
  ctx.globalAlpha = 1;
  drawHud(b);
}

// P48-02 眩暈波浪表 VA 0x45509c（38phase x 32列，靜態提取）
const WAVE_TABLE = [0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 7, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 24, 25, 26, 27, 28, 29, 29, 30, 30, 31, 31, 0, 1, 1, 2, 2, 3, 3, 4, 5, 6, 7, 8, 10, 11, 13, 14, 16, 17, 19, 20, 22, 23, 25, 26, 27, 28, 29, 30, 30, 31, 31, 32, 0, 0, 1, 1, 2, 2, 3, 3, 4, 5, 6, 7, 8, 10, 11, 13, 14, 16, 17, 19, 20, 22, 23, 25, 26, 27, 28, 29, 30, 30, 31, 31, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 9, 11, 12, 14, 15, 17, 18, 20, 21, 23, 24, 26, 27, 28, 29, 30, 31, 31, 32, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 9, 11, 12, 14, 15, 17, 18, 20, 21, 23, 24, 26, 27, 28, 29, 30, 31, 31, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 8, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 24, 25, 27, 28, 29, 30, 31, 31, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 8, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 24, 25, 27, 28, 29, 30, 31, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8, 9, 10, 11, 13, 14, 16, 17, 19, 20, 22, 23, 25, 26, 28, 29, 30, 31, 0, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 9, 10, 11, 12, 14, 15, 17, 18, 20, 22, 24, 25, 27, 28, 29, 30, 31, 0, 1, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 10, 11, 12, 13, 15, 16, 18, 19, 21, 22, 24, 25, 27, 28, 30, 31, 0, 1, 2, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 11, 12, 13, 14, 16, 17, 19, 20, 22, 23, 25, 26, 28, 29, 31, 0, 1, 2, 3, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 12, 13, 14, 15, 17, 18, 20, 21, 23, 24, 26, 27, 29, 30, 1, 2, 3, 4, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 13, 14, 15, 16, 18, 19, 21, 22, 24, 25, 27, 28, 30, 31, 0, 2, 3, 4, 5, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 14, 15, 16, 17, 19, 20, 22, 23, 25, 26, 28, 29, 31, 0, 1, 3, 4, 5, 6, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 15, 16, 17, 18, 20, 21, 23, 24, 26, 27, 29, 30, 1, 2, 4, 5, 6, 7, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 16, 17, 18, 19, 21, 22, 24, 25, 27, 28, 30, 31, 0, 2, 3, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15, 16, 17, 18, 19, 20, 22, 23, 25, 26, 28, 29, 31, 0, 1, 3, 4, 6, 7, 8, 9, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15, 16, 16, 17, 18, 19, 20, 21, 23, 24, 26, 27, 29, 30, 1, 2, 4, 5, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 16, 16, 17, 17, 18, 19, 20, 21, 22, 24, 25, 27, 28, 30, 31, 0, 2, 3, 5, 6, 8, 9, 10, 11, 12, 13, 13, 14, 14, 15, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22, 23, 25, 26, 28, 29, 31, 0, 1, 3, 4, 6, 7, 9, 10, 11, 12, 13, 14, 14, 15, 15, 16, 16, 17, 17, 18, 18, 19, 19, 20, 21, 22, 23, 24, 26, 28, 29, 31, 1, 2, 4, 5, 7, 8, 10, 11, 12, 13, 14, 15, 15, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 22, 23, 24, 25, 27, 28, 30, 31, 0, 2, 3, 5, 6, 8, 9, 11, 12, 13, 14, 15, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 23, 24, 25, 26, 28, 29, 31, 0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 14, 15, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 24, 25, 26, 27, 29, 30, 1, 2, 4, 5, 7, 8, 10, 11, 13, 14, 15, 16, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 25, 26, 27, 28, 30, 31, 0, 2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 16, 17, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 24, 25, 26, 27, 28, 29, 31, 0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 15, 16, 17, 18, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26, 27, 28, 29, 30, 1, 2, 4, 5, 7, 8, 10, 11, 13, 14, 16, 17, 18, 19, 20, 21, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26, 26, 27, 28, 29, 30, 31, 0, 2, 3, 5, 6, 8, 9, 11, 12, 15, 15, 17, 18, 19, 20, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26, 26, 27, 27, 28, 29, 30, 31, 0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 15, 16, 18, 19, 20, 21, 22, 23, 23, 24, 24, 25, 25, 26, 26, 27, 27, 28, 28, 29, 30, 31, 0, 1, 2, 4, 5, 7, 8, 10, 11, 13, 14, 16, 17, 19, 20, 21, 22, 23, 24, 24, 25, 25, 26, 26, 27, 27, 28, 28, 29, 29, 30, 31, 0, 1, 2, 3, 5, 6, 8, 9, 11, 12, 14, 15, 17, 18, 20, 21, 22, 23, 24, 25, 25, 26, 26, 27, 27, 28, 28, 29, 29, 30, 30, 31, 0, 1, 2, 3, 4, 6, 7, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 23, 24, 25, 26, 26, 27, 27, 28, 28, 29, 29, 30, 30, 31, 31, 0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 13, 14, 16, 17, 19, 20, 22, 23, 24, 25, 26, 27, 27, 28, 28, 29, 29, 30, 30, 31, 31, 32, 0, 0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 13, 14, 16, 17, 19, 20, 22, 23, 24, 25, 26, 27, 27, 28, 28, 29, 29, 30, 30, 31, 31, 0, 1, 1, 2, 3, 4, 5, 6, 8, 9, 11, 12, 14, 15, 17, 18, 20, 21, 23, 24, 25, 26, 27, 28, 28, 29, 29, 30, 30, 31, 31, 32, 0, 0, 1, 1, 2, 3, 4, 5, 6, 8, 9, 11, 12, 14, 15, 17, 18, 20, 21, 23, 24, 25, 26, 27, 28, 28, 29, 29, 30, 30, 31, 31, 0, 1, 1, 2, 2, 3, 4, 5, 6, 7, 9, 10, 12, 13, 15, 16, 18, 19, 20, 21, 23, 24, 25, 26, 27, 28, 28, 29, 29, 30, 30, 31];
let waveCanvas = null;
function applyWaveFlip() {
  const b = S.battle; if (!b) return;
  const me = b.tanks.find(t => t.isPlayer); if (!me) return;
  const vertigo = effectPresent(me, "vertigo"); // R49-18 命中即波浪
  const reverse = effectPresent(me, "reverse");
  if (!vertigo && !reverse) return;
  // VA 0x411872：僅逆轉=垂直翻轉0x439510、僅眩暈=波浪0x439710、皆有=0x439950
  if (!waveCanvas) { waveCanvas = document.createElement("canvas");
    waveCanvas.width = cv.width; waveCanvas.height = cv.height; }
  const wg = waveCanvas.getContext("2d");
  wg.setTransform(1,0,0,1,0,0);
  wg.clearRect(0,0,cv.width,cv.height);
  wg.drawImage(cv, 0, 0);
  const phase = Math.floor(S.uiTick / 3) % 38; // present/tick節奏
  ctx.setTransform(1,0,0,1,0,0);
  for (let y = 0; y < H; y++) {
    let src = y;
    if (vertigo) src = (y & ~31) + WAVE_TABLE[phase * 32 + (y & 31)];
    if (reverse) src = H - 1 - src;
    src = clamp(src, 0, H - 1);
    ctx.drawImage(waveCanvas, 0, src * 2, cv.width, 2, 0, y * 2, cv.width, 2);
  }
  ctx.setTransform(2,0,0,2,0,0);
}
function draw() {
  _btnDrawPending = false;
  _deferBtnDraw = ["login","lobby","wait","chat","shop","option","result","server","load","help"].includes(S.screen);
  if (S.screen === "logo") drawLogo();
  else if (S.screen === "notice") {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    if (!drawFx("notice", 0, 0, 0)) drawImageFit(IMG.fx_notice, 0, 0, W, H);
  }
  else if (S.screen === "battle") drawBattle();
  else if (S.screen === "login") drawLogin();
  else if (S.screen === "lobby") drawLobby();
  else if (S.screen === "wait") drawWait();
  else if (S.screen === "chat") drawChat();
  else if (S.screen === "shop") drawShop();
  else if (S.screen === "option") drawOption();
  else if (S.screen === "help") drawHelp();
  else if (S.screen === "result") drawResult();
  else if (S.screen === "server") drawServer();
  else if (S.screen === "load") drawLoad();
  else if (S.screen === "error") drawError(); // P-03
  // P49-19 序位：元素0 < 橫幅10000 < 按鈕/欄位/對話65534 < 游標65535 VA 0x411819
  _deferBtnDraw = false;
  if (["login","lobby","wait","chat","shop","option","result","server","load","help"].includes(S.screen))
    drawBanner(S.screen);
  if (_btnDrawPending) { _btnDrawPending = false; drawButtons(); }
  if (S.dialog) {
    if (performance.now() > S.dialog.until) S.dialog = null;
    else drawFx(S.dialog.name, S.dialog.frame, 320, 240);
  }
  drawCursor();
  if (S.screen === "battle") applyWaveFlip(); // P48-02 合成段效果含HUD/游標
}
let lastTs = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  ctx.setTransform(2, 0, 0, 2, 0, 0); // v42 畫布2x，文字不點陣化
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
// AD-06【適配明標】工具列 btnSound 開啟播 Push2，原版無工具列
document.getElementById("btnSound").onclick = function() {
  S.soundOn = !S.soundOn; /* AU-09 原版只寫旗標不停止已播聲音 VA 0x426e83 */ persist();
  this.setAttribute("aria-pressed", S.soundOn);
  this.textContent = S.soundOn ? "音效：開" : "音效：關";
  if (S.soundOn) { ensureAudio(); sfx("Push2.wav", 0.5, { force: true }); }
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
  createPoisonCloud, afterShot, beginTurn, trySteal,
  slopeFor, tankPose, effectiveAngle, initialVelocity, damageTankRaw, checkBattleEnd,
  shotOffsets, delayLevel, groundY, finishTour, applyStagePalette,
  spawnPendingShot, setFocus, stepCamera, centerCamOn, BGM_TITLES, stageBgmIndex, HELP_CMD_LINES, sendRoomChat,
  showFatalError, showTerror, loginSequence, blend54Init, blendedTeamFx, disabledItemFx, fogAlphaFor };
