'use strict';
/* 《聖誕任務》HTML 重製第三十二輪（r32 使用者追加兩邊不要黑邊、真實場景延伸＋500項檢查；基底第三十一輪）
   r32 追加（非原版）：原版視野 640x480（面板129、場景高351）證據不變；
   寬螢幕加寬相機視野 VW、窄高螢幕加高 VH，場景真延伸非拉伸非模糊填邊，
   面板 640 寬置中不變形、兩側場景延伸，UI 畫面 640x480 置中+邊緣色延伸。
   第八輪證據：方向鍵 Up/PageUp=GP dir1(NE)、Right/PageDown=dir3(SE)、
   Down/End=dir5(SW)、Left/Home=dir7(NW)（CountDirPos 0x10066d70、輸入
   0x42d960 優先序，r2 §1.3）；碰撞=altitude AP格（SetOccupy 0x10053d40，
   def f13高度+f15 5x5 footprint，ProcessMove 0x100381c0）；精靈狀態→動作
   依 ASG seq id（shar chaa/swel swim/寶寶 slee+braw/deer asys+dfoo 等）。
   /* 第五輪（audit A/B/C error 修復；基底第四輪 SFG 全圖層+AP/WP）
   第五輪證據要點：named 道具名與 _good 箱逐圖等量（箱內容指定、money 走寶物池）、
   named keyN 為鑰匙門點、_doorXX&target 拉把與門點逐圖全對應、&long 含 &l=type2
   （非長感知，r2 §3.1）、MRF 座標表（選單/設定/讀檔/說明/Quest/結算/面板）。
   證據：原版資源靜態逆向 + xmas.exe 反組譯（見 README 證據台帳）。
   已證實常數：HP100、怪物傷害=Monster.txt 第6欄、感知半徑=第11欄格數、
   面板格位、偽裝秒數、商店 money>price、拉霸10元/3000ms、danger/super 狀態音、
   音效 ID 對應（General.txt）、任務 happen/have_object/arrive/continue。
   第三輪證實：玩家160GP/s=5格/s、躡腳84GP/s(0.525x)、怪物巡邏/追擊ASG速度、
   音效3腳步4躡腳7推箱12開關16放襪17誘餌落地19死亡20電擊23受傷42睡眠45拉霸
   (6=近戰攻擊非放襪、43缺表無聲、14無呼叫點未解)、商店doca=Feint/docb=Supply
   area篩選、拉霸獎品類別池、good箱quest池、武器v2=持續秒數v3未用、睡眠ASG時長、
   結算門檻公式、LINK卸貨原價退款、鑰匙門看後綴key(地圖無此門)。
   推定明標：怪物音效組物種對應、死亡回鎮恢復量、panel格心、碰撞形狀。 */
if (!window.GAME_DATA) { // 第二十輪 D：data.js 載入失敗顯示錯誤不空白
  window.__loadError = true; // 第二十一輪 D-10：進度 render 不得覆寫錯誤、不淡出
  const lt = document.getElementById('loadText');
  if (lt) lt.textContent = '遊戲資料載入失敗（js/data.js），請完整解壓後再開啟 index.html';
  throw new Error('GAME_DATA missing');
}
const D = window.GAME_DATA;
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
const W = 640, H = 480, PANEL_H = 129; // 原版 640x480 視野證據（r32 追加延伸不改原版常數）
// r32 使用者追加：動態邏輯視野。stage 寬高比>4:3 時 VH=480、VW>640（左右真實
// 場景延伸）；<4:3 時 VW=640、VH>480（上下延伸）。OX/OY=原版 640x480 UI 置中偏移，
// VIEW_H=面板上方場景高。等比不拉伸，場景像素 1:1 邏輯單位。
let VW = 640, VH = 480, OX = 0, OY = 0, VIEW_H = H - PANEL_H;
function resizeView() {
  const stage = cv.parentElement;
  const sw = stage ? stage.clientWidth : 0, sh = stage ? stage.clientHeight : 0;
  if (!sw || !sh) return;
  let nw, nh;
  if (sw / sh >= 4 / 3) { nh = 480; nw = Math.round(480 * sw / sh); }
  else { nw = 640; nh = Math.round(640 * sh / sw); }
  const capped = nw > 3840 || nh > 2400; // r32 A-004 極端比例封頂不拉伸
  nw = Math.max(640, Math.min(3840, nw));
  nh = Math.max(480, Math.min(2400, nh));
  if (capped) { // canvas 等比 contain 置中（stage flex 置中），不非等比拉伸
    const sc = Math.min(sw / nw, sh / nh);
    cv.style.width = Math.floor(nw * sc) + 'px';
    cv.style.height = Math.floor(nh * sc) + 'px';
  } else { cv.style.width = '100%'; cv.style.height = '100%'; }
  if (nw === VW && nh === VH && cv.width === nw && cv.height === nh) return;
  VW = nw; VH = nh; OX = Math.round((VW - W) / 2); OY = Math.round((VH - H) / 2);
  VIEW_H = VH - PANEL_H;
  cv.width = VW; cv.height = VH;
  ctx.imageSmoothingEnabled = false; // canvas resize 重置 context 狀態
}
if (typeof ResizeObserver !== 'undefined' && cv.parentElement)
  new ResizeObserver(resizeView).observe(cv.parentElement);
addEventListener('resize', resizeView);
addEventListener('orientationchange', resizeView);
if (window.visualViewport) visualViewport.addEventListener('resize', resizeView);
resizeView();
// r32：非遊戲畫面延伸區以原圖邊緣色填滿（640x480 UI 本體置中不裁不變形；
// 不用 cover 放大背景，避免裝置邊框重複出現；遊戲場景則真實延伸，見 drawGame）
const SCREEN_EDGE = { menu:'#f9eba9', exit:'#f9eba9', mail:'#695f58',
  team:'#ffffff', option:'#90a5d0', loading:'#bdd6ef', overwrite:'#111111',
  help:'#b9c7c2', loadscreen:'#202028', gamemenu:'#111111', quest:'#111111',
  results:'#f4e396', ending:'#f4e396' };
function screenCoverBg() {
  if (VW === W && VH === H) return;
  const sc = state.screen;
  if (sc === 'game' || sc === 'shop') return; // 場景本身延伸
  ctx.fillStyle = SCREEN_EDGE[sc] || '#101018';
  ctx.fillRect(0, 0, VW, VH);
}
// WP 像素座標（第四輪證據：APtoWP(x,y)=(64x+32(y&1),16y)，GameUtl_Ad.dll
// APtoGP 0x10066050 + GPtoWP 0x10065c70）。CELL=32px 為距離換算基準（推定）。
const CELL = 32;

const imgCache = {};
function img(src) {
  if (!imgCache[src]) { const i = new Image(); i.src = src; imgCache[src] = i; }
  return imgCache[src];
}
function ui(name) {
  // r23 去重（audit_c §3）：happy-0005/gbutton02/b[1-5]0003 與保留檔
  // byte 相同，alias 到保留檔（原重複檔已移除）；r23 ui PNG 轉 WebP、
  // r24 有損 q82（alpha 逐像素不變，r29 E-01 更正舊 lossless 註解），
  // JPG_UI 四張仍 .jpg、其餘 .webp
  if (name === 'happy-0005') name = 'happy-0004';
  else if (name === 'gbutton02') name = 'button02';
  else name = name.replace(/^b([1-5])0003$/, 'b$10001');
  const key = 'ui:' + name;
  if (!imgCache[key]) {
    const i = new Image();
    const JPG_UI = ['menu-back', 'finish-back', 'loading-back', 'option-back'];
    i.src = 'image/ui/' + name + (JPG_UI.includes(name) ? '.jpg' : '.webp');
    imgCache[key] = i;
  }
  return imgCache[key];
}
// 結算圖預載，避免首次進入缺圖閃爍（C059）
['finish-back','result-back','rgood0001','rgood0002','rsoso0001','rsoso0002','rbad0001','rbad0002',
 'enter-0000','enter-0001','santa-0000'].forEach(n=>ui(n));
for(let i=1;i<=7;i++)for(let f=0;f<6;f++)ui('sock'+i+'-000'+f);
for(let f=0;f<8;f++)ui('happy-000'+f);
for(let f=0;f<5;f++){ui('unhappy-000'+f);ui('unhappy-100'+f);} // 第十八輪 C bad=unhappy-100x 預載
['baby01','baby02','baby03'].forEach(b=>{for(let f=0;f<7;f++)ui(b+'-000'+f);for(let f=0;f<6;f++)ui(b+'-100'+f);});
function drawImg(im, x, y, w, h) {
  if (im.complete && im.naturalWidth) ctx.drawImage(im, x, y, w || im.naturalWidth, h || im.naturalHeight);
}

// ---------- 音效：ID 查 General.txt（已證實）；未定位 ID 不自創對應 ----------
// r23 去重（audit_c §3）：45.mp3 與 22.mp3 byte 相同，45 alias 到 22.mp3
const SOUND_FILES = { 45: '22.mp3',
                      90: 'danger1.mp3', 91: 'super1.mp3', 92: 'danger2.mp3',
                      93: 'super2.mp3', 94: 'danger3.mp3', 95: 'super3.mp3' };
const audioCache = {};
// 第十七輪 C：三滑桿定案 音樂=CD(0x1005)/整體=主喇叭(4)/動作=wave(0x1008)，
// 值0..100 步進10 預設40（ctor 0x414be0）；原版無靜音開關欄位
const volumes = { music: 40, master: 40, action: 40 };
let renderType = 1; // option.opt 第4欄預設1（0x414a35），繪製路徑語意未解
function lsGet(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function lsSet(k,v){ try{ localStorage.setItem(k,v); return true; }catch(e){ return false; } }
function saveSettings(){ lsSet('xmas_settings', JSON.stringify({volumes,renderType})); }
function syncMusicVol(){ if(stateMusic) stateMusic.audio.volume=volumes.action/100*volumes.master/100; } // 第十九輪 D
(function loadSettings(){
  try{ const d=JSON.parse(lsGet('xmas_settings')||'null');
    if(d && d.volumes && isFinite(d.volumes.master)){ // 舊0..10格式不遷移，回原版預設40
      ['music','master','action'].forEach(k=>{ if(isFinite(d.volumes[k]))
        volumes[k]=Math.max(0,Math.min(100,d.volumes[k])); });
      if(d.renderType===0||d.renderType===1) renderType=d.renderType; }
  }catch(e){}
})();
function sfxId(id, pos) {
  // 第十六輪 D 更正：256GP 衰減 0x440770 為死碼無呼叫點，34 呼叫點全走
  // PlayCenter 0x440960 全音量；移除距離衰減與 env 分流（pos 參數保留相容）
  if (!id) return;
  let vol = volumes.action/100 * volumes.master/100; // wave×主喇叭（第十七輪 C）
  if (vol<=0) return;
  const name = SOUND_FILES[id] || (id + '.mp3');
  try {
    if (!audioCache[name]) audioCache[name] = new Audio('sound/' + name);
    const a = audioCache[name].cloneNode();
    a.volume = Math.max(0, Math.min(1, vol)); a.play().catch(() => {});
  } catch (e) {}
}
let stateMusic = null; // {name, kind:'danger'|'super'}
let musicOffT = 0;
function setStateMusic(kind) {
  const area = (state.mapCode || '0000').slice(0, 2);
  const base = area === '02' ? 92 : area === '03' ? 94 : 90;
  const id = kind === 'danger' ? base : base + 1;
  const name = SOUND_FILES[id];
  if (stateMusic && stateMusic.name === name) { musicOffT = 0; return; }
  stopStateMusic();
  const a = new Audio('sound/' + name);
  a.loop = true; a.volume = volumes.action/100 * volumes.master/100; // 狀態音樂屬wave非CD
  a.play().catch(() => {});
  stateMusic = { name, kind, audio: a };
  musicOffT = 0;
}
function stopStateMusic() {
  if (stateMusic) { stateMusic.audio.pause(); stateMusic = null; }
}

// ---------- 輸入（80ms 輪詢閘門已證實；短按佇列保留） ----------
const keys = {};
const pressedQueue = [];
const repeatAt = {};
let dirBuffer = null; // 短按方向佇列（C106）
// r25 B R-24/R-25/R-08~R-10/S-10：畫面/對話切換後，Enter/Space 須放開
// 才接受下一次確認（長按 repeat/held 不跨畫面連鎖觸發）。放開即解除。
const confirmGate = { Enter: false, Space: false };
// r26 B-029：方向鍵長按跨畫面同確認閘門，須放開才接受 repeat
const dirGate = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false };
function armConfirmGate() {
  if (keys.Enter) confirmGate.Enter = true;
  if (keys.Space) confirmGate.Space = true;
  for (const c in dirGate) if (keys[c]) dirGate[c] = true;
}
// r26 B-084：Space/Escape/KeyH 鍵盤與觸控來源分開計數，一方放開不清另一方
const keySources = {};
function setKeySource(code, source, down) {
  const src = keySources[code] || (keySources[code] = { kb: 0, touch: 0 });
  src[source] = down ? 1 : 0;
  keys[code] = !!(src.kb || src.touch);
  if (!keys[code]) { // r26 B-083 放開時清掉已排入的舊 repeat，不留給下一幀
    if (confirmGate[code]) { confirmGate[code] = false;
      for (let i = pressedQueue.length - 1; i >= 0; i--)
        if (pressedQueue[i] === code) pressedQueue.splice(i, 1); }
    if (dirGate[code]) dirGate[code] = false;
  }
}
const touchPtrSets = []; // r26 C-119 clearKeys 連動重置全部觸控 ptr 集合
const lastPtrDownAt = {}; // r30 C30-01 click 去重：pointer 序列結束（up/cancel）後短窗內的 click 為同一序列，長按放開亦擋
const ptrUpAt = {}; function ptrSeqDone(id){ ptrUpAt[id] = performance.now(); }
const keyDownT = {}; let stickDownT = 0; // 第十輪 C0491：長按放開不補步
const DIR_CODES = { ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0],
  Home:[-1,-1], PageUp:[1,-1], End:[-1,1], PageDown:[1,1] };
addEventListener('keydown', e => {
  // r28 C28-061：聚焦觸控鈕（躡腳/說明/暫停/道具格）按 Enter/Space 只走
  // 按鈕 click 啟動，不入遊戲佇列（舊版 Enter 同時 toggle+選單確認雙動作）
  if ((e.code === 'Enter' || e.code === 'Space') && document.activeElement &&
      (['btnTiptoe','btnHelp','pauseBtn','btnA','btnB','cheatBtn'].includes(document.activeElement.id) ||
       document.activeElement.classList.contains('slotbtn') ||
       (document.activeElement.closest && document.activeElement.closest('#cheatMenu')))) return; // r31 追加漢堡鈕聚焦同守衛
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Tab','Home','PageUp',
       'PageDown','End','AltLeft','AltRight'].includes(e.code)) e.preventDefault();
  // r24 Q-21：修飾/功能鍵不入佇列（Shift/Alt 躡腳只看 keys 狀態），
  // 不再誤觸對話「其他鍵結束」；Tab 仍入佇列供遊戲脫偽裝，對話段另行忽略
  const modifierKey = /^(Shift|Alt|Control|Meta)(Left|Right)$/.test(e.code) ||
    e.code === 'CapsLock' || /^F([1-9]|1[0-2])$/.test(e.code);
  const _srcNew = !(keySources[e.code] && keySources[e.code].kb);
  if (_srcNew && !modifierKey) pressedQueue.push(e.code); // r26 B-084 觸控按住時鍵盤新按仍是邊緣
  else if (e.repeat && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Space'].includes(e.code)) {
    // 選單/對話長按連發（C005/C108）；遊戲移動不靠 repeat
    // r24 S-08：商店 Enter/Space 不吃 repeat，長按不連續購買（方向鍵選列仍連發）
    const now = performance.now();
    if (!dirGate[e.code] && (state.screen !== 'game' || state.dialog) &&
        !(state.screen === 'shop' && (e.code === 'Enter' || e.code === 'Space')) &&
        now - (repeatAt[e.code]||0) >= 110) {
      repeatAt[e.code] = now; pressedQueue.push(e.code);
    }
  }
  if (!keys[e.code]) keyDownT[e.code] = performance.now();
  setKeySource(e.code, 'kb', true);
});
addEventListener('keyup', e => {
  setKeySource(e.code, 'kb', false); // r26 B-083/B-084 來源計數+清舊 repeat
  const isoDir = { ArrowUp:0, PageUp:0, ArrowRight:1, PageDown:1,
                   ArrowDown:2, End:2, ArrowLeft:3, Home:3 }[e.code];
  // r25 A A-12：對話/攻擊/施放等 gate 期間短按不建 buffer，
  // 避免 gate 結束後 350ms 內補走非當下意圖的一步（追加輔助保留）
  const inGate = typeof state === 'undefined' || state.screen !== 'game' ||
    state.dialog || (state.player && state.player.attackT > 0) ||
    (state.actionAnim && [1242,1241,1021,1022].includes(state.actionAnim.seq));
  if (isoDir !== undefined && !inGate &&
      performance.now() - (keyDownT[e.code]||0) < 200)
    dirBuffer = { dir: isoDir, t: performance.now() }; // 僅短按（C0491）
});
function clearKeys(){ dirBuffer = null; pressedQueue.length = 0; // r25 A-14 殘留清除
  confirmGate.Enter = confirmGate.Space = false;
  for (const c in dirGate) dirGate[c] = false;
  for(const k in keys) keys[k]=false;
  for(const k in keySources) keySources[k].kb = keySources[k].touch = 0;
  // r26 C-119：失焦期間 pointerup 遺失時 ptrs/stickPointer 殘留會永久擋
  // 下一次按下，連動全清（觸控躡腳 toggle 狀態本身保留）
  touchPtrSets.forEach(s => s.clear());
  stickPointer = null;
  for(const k in touchDir) touchDir[k]=false;
  stickDir = null;
  if (typeof stickEl !== 'undefined') { stickEl.classList.remove('on');
    stickEl.style.setProperty('--kx','0px'); stickEl.style.setProperty('--ky','0px'); } }
addEventListener('blur', clearKeys);
document.addEventListener('visibilitychange', ()=>{ if(document.hidden) clearKeys(); });
function pressed(code) {
  if (confirmGate[code] || dirGate[code]) { // r25/r26 B-029 切換後未放開：吞掉 repeat/邊緣
    if (!keys[code]) { confirmGate[code] = false; dirGate[code] = false;
      // r26 B-083 已放開但佇列留有舊 repeat：全清且本幀不觸發
      let had = false;
      for (let i = pressedQueue.length - 1; i >= 0; i--)
        if (pressedQueue[i] === code) { pressedQueue.splice(i, 1); had = true; }
      if (had) return false;
    } else { const j = pressedQueue.indexOf(code);
      if (j >= 0) pressedQueue.splice(j, 1); return false; }
  }
  const i = pressedQueue.indexOf(code);
  if (i >= 0) { pressedQueue.splice(i, 1); return true; }
  return false;
}
const touchDir = {};
let touchTiptoe = false;
if (matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window) document.body.classList.add('touch');
// 圓形虛擬搖桿（使用者追加，第六輪）：圓形底盤＋圓形搖桿頭，拇指拖曳跟隨、
// 放開回中；死區 = max(10px, 底盤半徑 18%)；角度量化為原版四等角方向
// （NE/SE/SW/NW，與鍵盤方向鍵/Home/PageUp/End/PageDown 判定一致）；推幅只決定
// 方向，移動速度照原版（不做類比速度）。主方向同步方向鍵供選單導覽，
// 與第五輪方向鈕行為一致。pointer capture 追蹤，拖出底盤不丟失；
// 與 A/B 各自 pointer，多點觸控可邊走邊攻擊/互動。
// 搖桿量化為原版四個等角方向（NE/SE/SW/NW，第八輪）；選單導覽同步方向鍵
const STICK_DIRS = ['ne','se','sw','nw'];
const STICK_ARROW = { ne:'ArrowUp', se:'ArrowRight', sw:'ArrowDown', nw:'ArrowLeft' };
const stickEl = document.getElementById('stick');
let stickPointer = null, stickDir = null;
let stickNextRepeat = 0; // r24 G-09 搖桿選單長推連發（首推後380ms、其後130ms）
function setStickDir(dir) {
  // 第二十輪 D：搖桿方向與實體鍵盤分開（舊版清 keys[prev] 會吃掉仍按住的實體鍵）；
  // 移動走 touchDir，選單導覽只推 pressedQueue 不寫 keys。
  if (dir === stickDir) return;
  stickDir = dir;
  for (const d of STICK_DIRS) touchDir[d] = (d === dir);
  let code = STICK_ARROW[dir];
  // 第二十一輪 D-09：對話中搖桿不推方向鍵；第二十二輪 D：choice 對話放行選項切換
  const dlg = (typeof state !== 'undefined') ? state.dialog : null;
  // r25 B Q-28：choice 末句 se/nw 改映射 Down/Up 切換選項，
  // 不再推 ArrowRight/Left 被當「其他鍵」取消對話
  if (code && dlg && dlg.choice && dlg.idx >= dlg.lines.length - 1)
    code = { ne:'ArrowUp', se:'ArrowDown', sw:'ArrowDown', nw:'ArrowUp' }[dir];
  if (code && (!dlg || (dlg.choice && dlg.idx >= dlg.lines.length - 1))) {
    pressedQueue.push(code);
    stickNextRepeat = performance.now() + 380;
  }
}
function stickMove(e) {
  const r = stickEl.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2);
  const dy = e.clientY - (r.top + r.height / 2);
  const radius = r.width / 2, travel = radius * 0.56; // 搖桿頭直徑 44%（css）
  const dist = Math.hypot(dx, dy);
  let kx = dx, ky = dy;
  if (dist > travel) { kx = dx / dist * travel; ky = dy / dist * travel; }
  stickEl.style.setProperty('--kx', kx.toFixed(1) + 'px');
  stickEl.style.setProperty('--ky', ky.toFixed(1) + 'px');
  if (dist < Math.max(10, radius * 0.18)) setStickDir(null); // 死區
  else setStickDir(dx > 0 ? (dy >= 0 ? 'se' : 'ne') : dx < 0 ? (dy >= 0 ? 'sw' : 'nw') : (dy >= 0 ? 'se' : 'ne')); // r27 D E-02 象限邊界對稱
}
function resetJoystick(keepBuffer) {
  // r25 A-13：比照 A-12，gate 期間短推不建 buffer
  const inGate = typeof state === 'undefined' || state.screen !== 'game' ||
    state.dialog || (state.player && state.player.attackT > 0) ||
    (state.actionAnim && [1242,1241,1021,1022].includes(state.actionAnim.seq));
  if (keepBuffer && !inGate && stickDir && performance.now() - stickDownT < 200)
    dirBuffer = { dir: STICK_DIRS.indexOf(stickDir), t: performance.now() }; // 短推補走一步
  stickPointer = null;
  setStickDir(null);
  stickEl.classList.remove('on');
  stickEl.style.setProperty('--kx', '0px');
  stickEl.style.setProperty('--ky', '0px');
}
stickEl.addEventListener('pointerdown', e => {
  if (stickPointer !== null) return; // 已有手指在搖桿上，忽略第二指
  e.preventDefault();
  stickPointer = e.pointerId; stickDownT = performance.now();
  try { stickEl.setPointerCapture(e.pointerId); } catch (err) {}
  stickEl.classList.add('on');
  stickMove(e);
});
stickEl.addEventListener('pointermove', e => {
  if (e.pointerId !== stickPointer) return;
  e.preventDefault();
  stickMove(e);
});
const stickEnd = e => {
  if (e.pointerId !== stickPointer) return;
  e.preventDefault();
  resetJoystick(true);
};
stickEl.addEventListener('pointerup', stickEnd);
stickEl.addEventListener('pointercancel', stickEnd);
function bindBtn(id, code) {
  const b = document.getElementById(id);
  const ptrs = new Set(); touchPtrSets.push(ptrs); // 第十九輪 D 多指；r26 C-119
  b.addEventListener('pointerdown', e => { e.preventDefault();
    lastPtrDownAt[id] = performance.now(); // r29 C-07
    try { b.setPointerCapture(e.pointerId); } catch (err) {}
    if (!ptrs.size) pressedQueue.push(code);
    ptrs.add(e.pointerId); setKeySource(code, 'touch', true); });
  const off = e => { e.preventDefault(); ptrs.delete(e.pointerId); ptrSeqDone(id);
    if (!ptrs.size) setKeySource(code, 'touch', false); }; // r26 B-084
  b.addEventListener('pointerup', off);
  b.addEventListener('pointercancel', off);
}
bindBtn('btnA', 'Space');
// 第二十一輪 D-09：對話中說明鈕不推 KeyH（不誤結束對話）
(function(){ const b=document.getElementById('btnHelp'); const ptrs=new Set();
  touchPtrSets.push(ptrs); // r26 C-119
  b.addEventListener('pointerdown',e=>{ e.preventDefault();
    lastPtrDownAt.btnHelp = performance.now(); // r29 C-07
    try{b.setPointerCapture(e.pointerId);}catch(err){}
    if(!ptrs.size && !state.dialog) pressedQueue.push('KeyH');
    ptrs.add(e.pointerId); setKeySource('KeyH','touch',true); });
  const off=e=>{ e.preventDefault(); ptrs.delete(e.pointerId); ptrSeqDone('btnHelp');
    if(!ptrs.size) setKeySource('KeyH','touch',false); };
  b.addEventListener('pointerup',off); b.addEventListener('pointercancel',off); })();
const btnBEl = document.getElementById('btnB');
const btnBPtrs = new Set(); touchPtrSets.push(btnBPtrs); // 第二十輪 D；r26 C-119
btnBEl.addEventListener('pointerdown', e => {
  e.preventDefault(); lastPtrDownAt.btnB = performance.now(); // r29 C-07
  try { btnBEl.setPointerCapture(e.pointerId); } catch (err) {}
  if (!btnBPtrs.size) {
    // B 鈕映射 Esc 全畫面可用（C142）；遊戲中偽裝時先脫偽裝（按鈕標籤）
    if (state.screen === 'game' && state.disguise && !state.dialog) pressedQueue.push('Tab');
    else pressedQueue.push('Escape');
  }
  btnBPtrs.add(e.pointerId);
  setKeySource('Escape', 'touch', true); // r26 B-084
});
const btnBOff = e => { e.preventDefault(); btnBPtrs.delete(e.pointerId); ptrSeqDone('btnB');
  if (!btnBPtrs.size) setKeySource('Escape', 'touch', false); };
btnBEl.addEventListener('pointerup', btnBOff);
btnBEl.addEventListener('pointercancel', btnBOff);
const tiptoePtrs = new Set(); touchPtrSets.push(tiptoePtrs); // 第二十輪 D；r26 C-119
const btnTiptoeEl = document.getElementById('btnTiptoe');
btnTiptoeEl.addEventListener('pointerdown', e => {
  e.preventDefault(); lastPtrDownAt.btnTiptoe = performance.now(); // r29 C-07
  try { btnTiptoeEl.setPointerCapture(e.pointerId); } catch (err) {}
  if (!tiptoePtrs.size) { touchTiptoe = !touchTiptoe;
    btnTiptoeEl.classList.toggle('on', touchTiptoe);
    btnTiptoeEl.setAttribute('aria-pressed', String(touchTiptoe)); } // r26 C-073
  tiptoePtrs.add(e.pointerId);
});
const tiptoeOff = e => { e.preventDefault(); tiptoePtrs.delete(e.pointerId); ptrSeqDone('btnTiptoe'); };
btnTiptoeEl.addEventListener('pointerup', tiptoeOff);
btnTiptoeEl.addEventListener('pointercancel', tiptoeOff);
function resetTouchTiptoe() { // r24 G-21 新遊戲/讀檔重置躡腳 toggle 與按鈕顯示
  touchTiptoe = false; btnTiptoeEl.classList.remove('on');
  btnTiptoeEl.setAttribute('aria-pressed', 'false'); // r26 C-073
}
// r24 G-17：pauseBtn 改 pointerdown+preventDefault（比照其他觸控鈕），
// 不取得焦點，之後按 Space 不再於 keyup 重觸發 click 開選單；多指只觸發一次
(function(){ const b=document.getElementById('pauseBtn'); const ptrs=new Set();
  touchPtrSets.push(ptrs); // r26 C-119
  b.addEventListener('pointerdown', e=>{ e.preventDefault(); b.blur();
    lastPtrDownAt.pauseBtn = performance.now(); // r29 C-07
    try{b.setPointerCapture(e.pointerId);}catch(err){}
    // r29 C-04/C-05：暫停鈕僅 game 開選單；mail/loading 等畫面不動作，
    // 不再推 Escape 誤觸回主選單（離開走 B/Esc/畫面自身路徑）
    if (!ptrs.size && !state.dialog && state.screen === 'game' &&
        !(window.__loadProgress && !window.__loadProgress.finished))
      openGameMenu();
    ptrs.add(e.pointerId); });
  const off=e=>{ e.preventDefault(); ptrs.delete(e.pointerId); ptrSeqDone('pauseBtn'); };
  b.addEventListener('pointerup',off); b.addEventListener('pointercancel',off); })();
// r28 C28-053..059：pointerdown preventDefault 不阻止 click，tap 會雙路徑
// 抵銷（躡腳/暫停/說明）或雙推 Digit。去重守衛：detail>0 的 click 來自
// 指標（pointerdown 已執行）直接忽略；detail=0 為鍵盤 Enter/Space/輔助
// 科技啟動，照常執行且套與 pointer 路徑相同守衛（對話/載入）。
[['btnTiptoe',()=>{touchTiptoe=!touchTiptoe;btnTiptoeEl.classList.toggle('on',touchTiptoe);
  btnTiptoeEl.setAttribute('aria-pressed',String(touchTiptoe));}],
 ['btnHelp',()=>{ if(!state.dialog) pressedQueue.push('KeyH'); }],
 ['pauseBtn',()=>{ if(!state.dialog && state.screen==='game' &&
   !(window.__loadProgress && !window.__loadProgress.finished)) openGameMenu(); }],
 // r29 C-08：A/B 補 click（鍵盤聚焦 Enter/Space/輔助科技啟動與其他鈕一致，
 // keydown 已由聚焦守衛擋入佇列，只走此 click 一次）
 ['btnA',()=>{ pressedQueue.push('Space'); }],
 ['btnB',()=>{ if(state.screen==='game' && state.disguise && !state.dialog)
   pressedQueue.push('Tab'); else pressedQueue.push('Escape'); }]].forEach(([id,fn])=>{
  const b=document.getElementById(id);
  // r30 C30-01：pointerup/cancel 後 700ms 內的 click 為同一 pointer 序列
  // （含長按放開）忽略；鍵盤/輔助科技 click 無近期 pointer 結束，照常執行
  if(b) b.addEventListener('click',()=>{ if(performance.now()-(ptrUpAt[id]||0)<700) return; fn(); }); });
const slotsEl = document.getElementById('slots');
for (let i = 1; i <= 6; i++) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'slotbtn'; b.textContent = i;
  b.setAttribute('aria-label', '道具格 ' + i); // r25 C D-04
  b.addEventListener('pointerdown', e => { e.preventDefault();
    lastPtrDownAt['slot'+i] = performance.now(); // r29 C-07
    // 第十九輪 D 誤觸防護；第二十二輪 D：choice 對話數字格1/2可選
    const dlg = state.dialog;
    // r24 G-24：商店中放行數字格選購，與鍵盤 Digit 一致（原全擋成死鈕）
    if (dlg && !(dlg.choice && dlg.idx >= dlg.lines.length - 1 && i <= 2)) return;
    pressedQueue.push('Digit' + i); });
  b.addEventListener('pointerup', () => ptrSeqDone('slot'+i)); // r30 C30-01
  b.addEventListener('pointercancel', () => ptrSeqDone('slot'+i));
  b.addEventListener('click', e => { if (performance.now()-(ptrUpAt['slot'+i]||0)<700) return; // r30 C30-01 pointer 序列去重+對話守衛同 pointer
    const dlg = state.dialog;
    if (dlg && !(dlg.choice && dlg.idx >= dlg.lines.length - 1 && i <= 2)) return;
    pressedQueue.push('Digit' + i); });
  slotsEl.appendChild(b);
}
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) * VW / r.width, y = (e.clientY - r.top) * VH / r.height; // r32 動態視野
  state.click = { x, y, t: performance.now() };
});
let hoverPos = null;
cv.addEventListener('pointermove', e => {
  if (e.pointerType && e.pointerType !== 'mouse') return; // 第二十輪 D 觸控不留 hover
  const r = cv.getBoundingClientRect();
  hoverPos = { x:(e.clientX-r.left)*VW/r.width, y:(e.clientY-r.top)*VH/r.height }; // r32
});
cv.addEventListener('pointerup', e => {
  if (e.pointerType && e.pointerType !== 'mouse') hoverPos = null; });
cv.addEventListener('pointerleave', () => { hoverPos = null; }); // 第十九輪 D
cv.addEventListener('pointercancel', () => { hoverPos = null; });

// ---------- 資料整理 ----------
const ITEM_INFO = {};
function loadTable(table, kind) {
  (D.tables[table] || []).forEach(row => {
    if (row.length < 6) return;
    const prev = ITEM_INFO[row[0]];
    const areas = new Set(prev ? prev.areas : []);
    if (row[6]) areas.add(row[6]);
    ((D.itemAreas && D.itemAreas[row[0]]) || []).forEach(a=>areas.add(a));
    ITEM_INFO[row[0]] = { id: row[0], icon: row[1], name: row[4], price: +row[5] || 0,
                          area: row[6] || '', areas: [...areas],
                          v1: +row[7] || 0, v2: +row[8] || 0,
                          v3: +row[9] || 0, kind }; // r28 v3 語意未解、載入未用（疑特效傷害，勿實作）
  });
}
loadTable('Weapon', 'melee'); loadTable('WEAPON2', 'ranged'); loadTable('Supply', 'supply');
loadTable('Feint', 'feint'); loadTable('lure', 'lure'); loadTable('Treasure', 'treasure');
loadTable('Upgrade', 'upgrade'); loadTable('quest', 'quest');
// Monster.txt：[1]地圖 [2]物種 [5]傷害 [10]感知格 [25]AI輪詢ms（0-based，欄號-1）
const MONSTER_STATS = {};
(D.tables.Monster || []).forEach(r => {
  MONSTER_STATS[r[1].slice(0, 4) + ':' + r[2]] =
    { atk: +r[5] || 0, sightCells: +r[10] || 6, sightHiCells: +r[11] || +r[10] || 6,
      pollMs: +r[25] || 200,
      atkLo: +r[22] || 1000, atkHi: +r[23] || 2000,
      atkType: +r[6] || 0, bandLo: +r[12] || 0, bandHi: +r[13] || 0,
      longLo: +r[16] || 8000, longHi: +r[17] || 10000,
      // 第九輪（audit_b §3）：19/20停頓、21/22被打恢復、25吵醒延遲、27 idle
      pauseLo: +r[18] || 1000, pauseHi: +r[19] || 1800,
      recLo: +r[20] || 3500, recHi: +r[21] || 6000,
      wakeMs: +r[24] || 500, idleMs: +r[26] || 1500 };
});
const MAP_NAMES = { '0000': '玩具小鎮', '0001': '魯道夫的訓練教室',
  '0101': '死神鬼屋第一區', '0102': '死神鬼屋第二區', '0103': '死神鬼屋第三區',
  '0201': '海底城第一區', '0202': '海底城第二區', '0203': '海底城第三區',
  '0301': '食人族第一區', '0302': '食人族第二區', '0303': '食人族第三區' };
const PROGRESS_ORDER = ['0000', '0101', '0102', '0103', '0109',
                        '0201', '0202', '0203', '0209', '0301', '0302', '0303', '0309'];
const SCENE_ITEM = { // 每場景裝備（Char area 已證實）
  '01': { supply: 'candy1', lure: 'dbone', melee: 'base', ranged: 'ice', feint: ['stree', 'snow'], doll: 'skull' },
  '02': { supply: 'candy2', lure: 'fbone', melee: 'elec', ranged: 'oxyg', feint: ['wbox', 'paint'], doll: 'croco' },
  '03': { supply: 'turkey', lure: 'meat', melee: 'wolf', ranged: 'sleep', feint: ['scare', 'dino'], doll: 'bear' },
};

// area 篩選池（已證實：area 前兩碼=場景區碼或 99）
// 第十五輪 A-K01：池以 progressCode 章節為準（0x431720/表0x48cf80），
// 小鎮第二/三章商店/獎勵/拉霸池不再停第一章
function areaCode() { const c=progressCode().slice(0,2); return c==='00'?'01':c; }
function areaPool(kind) {
  const a=areaCode();
  return Object.values(ITEM_INFO).filter(it=>it.kind===kind &&
    (it.areas||[it.area]).some(ar=>ar.slice(0,2)===a || ar.slice(0,2)==='99'));
}
function randomFrom(pool) { return pool.length?pool[Math.floor(Math.random()*pool.length)]:null; }
// r24 V-18：地面道具類別->drawnId 應屬 kind（拾取/讀檔清理共用，防跨類給物）
function drawnKindOf(name) {
  const mm = String(name || '').match(/^(fein|supp|trea|lure|we01|we02|upgr|qu01|ure)/);
  if (!mm) return null;
  return { supp:'supply', lure:'lure', ure:'lure', we01:'melee',
           we02:'ranged', fein:'feint', trea:'treasure' }[mm[1]] || null;
}
const MON_SPEED={deat:[40,160],ddog:[65,156],babd:[18,18],shar:[50,160],swel:[60,128],
  babs:[18,18],abor:[33.3,160],pigg:[33.3,128],abob:[18,18],
  girl:[50,50],rdhh:[52.5,52.5],doca:[38,38],docb:[31.7,31.7],gamb:[44.1,44.1],
  grea:[75,75],greb:[18,18],grec:[68.8,68.8],gred:[18,18],gree:[50,50],
  gref:[43.8,43.8],deer:[50.4,50.4],baby:[18,18]};
const MON_SOUND={deat:[36,37,38,37],ddog:[24,25,26,25],babd:[24,25,26,25],
  shar:[30,31,32,42],swel:[33,34,35,42],babs:[33,34,35,42],
  abor:[27,28,29,28],pigg:[39,40,41,40],abob:[39,40,41,40]}; // 物種對應推定
// 第九輪：睡眠恢復改 Monster 第21/22欄隨機（BeAttacked 0x41cb10），SLEEP_SEC 已移除
// 第九輪武器表現表（audit_a §3，v1 為 key）：站立/移動/攻擊 seq 動作、攻擊 fps/時長
const WEAPON_VIS = {
  1:{stand:'SANTbbst0000',move:'SANTbbru0000',attack:'SANTbbba0000',fps:8,dur:0.875,atkT:3/8}, // base seq1101 ATTACK@3
  2:{stand:'santguns0000',move:'SANTguru0000',attack:'SANTgust0000',fps:8,dur:1.0,atkT:3/8},   // ice seq1103 無ATTACK事件,3/8近似推定
  3:{stand:'SANTshst0000',move:'SANTshru0000',attack:'SANTshba0000',fps:7,dur:1.0,atkT:2/7},   // elec seq1102 ATTACK@2
  4:{stand:'santguns0000',move:'SANTguru0000',attack:'SANTgust0000',fps:8,dur:1.0,atkT:3/8},   // oxyg
  5:{stand:'santbast0000',move:'santbaru0000',attack:'SANTbabx0000',fps:8,dur:0.875,atkT:3/8}, // wolf seq1104 attack@3
  6:{stand:'santguns0000',move:'SANTguru0000',attack:'SANTgust0000',fps:8,dur:1.0,atkT:3/8},   // sleep
};
function weaponVis(){ const i=state.equipped&&ITEM_INFO[state.equipped];
  if (i) return WEAPON_VIS[i.v1]||null;
  // r26 A-059：equipT 牆鐘到期落在攻擊中時以攻擊快照保圖，不中途換圖
  return (state.player && state.player.attackT > 0 && state.attackVis) || null; }
// WP->GP：u=(dx+2dy)/2（SE軸）, v=(dx-2dy)/2（NE軸）；GP距離=sqrt(dx²/2+2dy²)（A213）
function gpVec(dx,dy){ return [(dx+2*dy)/2,(dx-2*dy)/2]; }
function gpDist(a,b){ const dx=b.x-a.x,dy=b.y-a.y; return Math.sqrt(dx*dx/2+2*dy*dy); }
function gpCheb(a,b){ const [u,v]=gpVec(b.x-a.x,b.y-a.y); return Math.max(Math.abs(u),Math.abs(v)); }
function mpCheb(a,b){ const [au,av]=wpToMP(a.x,a.y); const [bu,bv]=wpToMP(b.x,b.y); return Math.max(Math.abs(au-bu),Math.abs(av-bv)); } // r27 U-16
function angleCos(fromDir,a,b){ // fromDir 0-3 iso；回傳與目標方向夾角 cos（GP 空間）
  const [fx,fy]=DIR_VEC[fromDir]; const [fu,fv]=gpVec(fx,fy);
  const [tu,tv]=gpVec(b.x-a.x,b.y-a.y);
  if (Math.hypot(tu,tv) < 0.01) return 1; // r25 A C-11 同位置視為命中（角度豁免）
  const fl=Math.hypot(fu,fv)||1, tl=Math.hypot(tu,tv)||1;
  return (fu*tu+fv*tv)/(fl*tl);
}
// 道具圖示快取（C077）；第十輪黑底透明化已烘焙進 image/object 圖 alpha（r23 轉 WebP，_sock 除外），
// 不再 runtime getImageData 去黑（file:// 雙擊時 canvas 被 taint、去黑靜默失敗留黑框）。
// stripW>0 時只取第一幀（_key 240x48 五幀）
const iconCache={};
// image/object 中僅有底線檔名的圖示（其餘去底線版存在）
const UNDERSCORE_ICONS=new Set(['key','money','moneyl','moneym','moneys','sock']); // 第十九輪 D 移除已刪 bad/dion
// r23：object PNG 轉 lossless WebP，唯 _sock.png 保留 PNG
function iconPath(icon){const n=String(icon).replace(/^_/,'');return 'image/object/'+(UNDERSCORE_ICONS.has(n)?'_':'')+n+(n==='sock'?'.png':'.webp');}
function iconImg(src,stripW){
  const key=src+'|'+(stripW||0);
  if(iconCache[key]) return iconCache[key];
  const im=img(src);
  if(!im.complete||!im.naturalWidth) return null;
  const w=stripW||im.naturalWidth,h=im.naturalHeight;
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const g=c.getContext('2d'); g.drawImage(im,0,0,w,h,0,0,w,h);
  iconCache[key]=c; return c;
}
function stripWOf(id) { // 第二十一輪 C-08 strip 圖裁第一幀寬
  return ({ key: 48, moneys: 32, moneym: 48, moneyl: 64 })[id] || 0; // 5幀 strip
}
function drawIconFit(src,cx,cy,box,stripW){
  const c=iconImg(src,stripW); if(!c) return;
  const sc=Math.min(box/c.width,box/c.height);
  const w=c.width*sc,h=c.height*sc;
  ctx.drawImage(c,cx-w/2,cy-h/2,w,h);
}
function textStroke(t,x,y,fill,lw){
  // r25 C C-04~C-10：描邊 3px 半透明黑近似陰影且小字糊，改預設 2px；
  // 面板小字傳 lw=1；已有底框/淺底文字改純 fill（見 toast/製作小組）
  ctx.lineWidth = lw || 2; ctx.strokeStyle='rgba(0,0,0,0.85)';
  ctx.strokeText(t,x,y); ctx.fillStyle=fill||'#fff'; ctx.fillText(t,x,y);
}
// GP 速度換 WP：moveEntToward 依方向換算（東 1.414x、北 0.707x）

// ---------- 狀態 ----------
const state = {
  screen: 'menu', menuSel: 0, helpSel: 0, helpPage: null, helpSub: 0, helpReturn: 'menu',
  map: null, mapCode: null, player: null, ents: [], items: [], named: [], objects: [],
  socks: [], boxes: [], doors: [], pool: [], cam: { x: 0, y: 0 }, time: 0,
  dialog: null, message: '', messageT: 0,
  hp: 100, money: 0, presents: 0, socksDone: 0, socksTotal: 0, keyCount: 0,
  slots: [null, null, null, null, null, null], equipped: null,
  disguise: null, disguiseT: 0, click: null, result: null,
  optionSel: 0, loadSel: 0, saveMode: false,
  progress: '0000', arrive: [], questState: {}, inventory: {}, introSeen: {}, visited: {},
  barDisabled: false, freeSlots: 0, shop: null, slot: {reels:[0,0,0],spinning:false,t:0,spinT:0,lever:false,free:false}, loadDest: null, loadT: 0,
  inputGateT: 0, lastDirKey: null, stepT: 0, equipT: 0, finished: false,
  optionReturn: 'menu', loadReturn: 'menu', questSel: 0, teamScroll: 0, teamT: 0,
  overwrite: null, mapState: {}, backpack: [], lures: [], levers: [],
  attackCdT: 0, pushSfxT: 0, pushing: false, pendingLure: null, pendingSock: null, renderTest: null, linkExit: null, exitSel: 0, alt: null, dynPush: [],
  drops: [], entrySave: null, presentKinds: {}, hurtT: 0, actionAnim: null, pendingAttack: null, hintFx: null,
  cheat: { infiniteLife: false, invincible: false }, cheatOpen: false, // r31 使用者追加（非原版，見漢堡選單）
};
function newPlayer(x, y) {
  return { x, y, dir: 1, frame: 0, animT: 0, moving: false, moveAnimT: 0, tiptoe: false,
           attackT: 0, dead: false };
}
function placeToPixel(x, y) { return [x, y]; } // 座標已是 WP 像素
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function showMessage(t) { state.message = t; state.messageT = 3; }

// ---------- 角色動畫 ----------
// 狀態->動作顯式映射（第八輪，ASG seq id 證據，audit_sprite §3.2/§5.1）。
// 舊 suffix fallback 為死碼（slice 長度不等）且會配錯（SANT stop->dinostop），移除。
const ACT_MAP = {
  shar:{chas:'sharchaa0000'}, swel:{walk:'swelswim0000'},
  abob:{stop:'abobslee0000',walk:'abobslee0000',chas:'abobbraw0000'},
  babd:{stop:'babdslee0000',walk:'babdslee0000',chas:'babdbraw0000'},
  babs:{stop:'babsslee0000',walk:'babsslee0000',chas:'babsbraw0000'},
  deer:{stop:'deerasys0000',walk:'deerdfoo0000',talk:'deerctak0000'}, // 第十六輪 A/C：合併重複鍵
  gamb:{walk:'gambfoot0000'},
  rdhh:{stop:'rdh1stop0000',walk:'rdh_foot0000',talk:'rdh3talk0000'},
  doca:{talk:'docatala0000'}, docb:{talk:'docbtala0000'},
}; // 第十五輪 B-259：NPC talk 圖映射
function charAction(charName, actionKey) {
  const c = D.chars[charName];
  if (!c) return null;
  const st = actionKey.slice(4, 8);
  const mapped = ACT_MAP[charName] && ACT_MAP[charName][st];
  if (mapped && c[mapped]) return c[mapped];
  if (c[actionKey]) return c[actionKey];
  return null;
}
// 第十七輪 A：ent 逐 seq fps/tick 全驅動。D.seqs 由 ASG 201 seq 產生
// （fps=B、時長=(A+1)/B、幀 tick 切換跳號=停留）；取代 FRAME_SEQ 等距推進
// 與 ent 統一 8fps。strip->seq 取同 strip 最小 id（stop1001/slee1003），
// look 交替（1001<->1002 等同 strip 相鄰 seq）交替時機推定明標。
const SEQ_BY_STRIP = {};
Object.entries(D.seqs || {}).forEach(([char, byId]) => {
  Object.entries(byId).forEach(([id, q]) => {
    const strip = q[2][0] && q[2][0][1];
    if (!strip) return;
    const k = char + '|' + strip;
    if (!SEQ_BY_STRIP[k] || +id < SEQ_BY_STRIP[k]) SEQ_BY_STRIP[k] = +id;
  });
});
function seqOf(char, id) { return D.seqs && D.seqs[char] && D.seqs[char][id]; }
function seqDur(q) { return (q[1] + 1) / q[0]; }
function entSeqDur(base, id, def) { const q = seqOf(base, id);
  return q ? seqDur(q) : (def || 0.5); } // 第二十一輪 A jump/doubt 逐種時長
function drawSeqId(char, seqId, dir, elapsed, px, py, loop) {
  const q = seqOf(char, seqId);
  if (!q) return false;
  const dur = seqDur(q);
  let t = Math.max(0, elapsed || 0);
  if (loop) t = t % dur; else t = Math.min(t, dur - 1e-6);
  const tick = Math.floor(t * q[0]);
  let fr = q[2][0];
  for (const f of q[2]) { if (f[0] <= tick) fr = f; else break; }
  const act = D.chars[char] && D.chars[char][fr[1]];
  if (!act) return false;
  const im = img('image/char/' + act.file.replace('.png', '.webp'));
  if (!im.complete || !im.naturalWidth) return true;
  if (act.frames % 4 !== 0) {
    const f = Math.min(fr[2], act.frames - 1);
    ctx.drawImage(im, f * act.w, 0, act.w, act.h, px - act.ax, py - act.ay, act.w, act.h);
    return true;
  }
  const fpd = Math.max(1, Math.floor(act.frames / 4));
  const f = (dir % 4) * fpd + Math.min(fr[2], fpd - 1);
  ctx.drawImage(im, f * act.w, 0, act.w, act.h, px - act.ax, py - act.ay, act.w, act.h);
  return true;
}
// elapsed=該狀態已播秒數；loop 預設循環，one-shot 傳 loop=false
function drawChar(charName, actionKey, dir, elapsed, px, py, loop, standObj) {
  const c = D.chars[charName];
  if (!c) return;
  const st = actionKey.slice(4, 8);
  const mapped = ACT_MAP[charName] && ACT_MAP[charName][st];
  const strip = (mapped && c[mapped]) ? mapped : actionKey;
  const seqId = SEQ_BY_STRIP[charName + '|' + strip];
  if (seqId && seqOf(charName, seqId)) {
    // idle look 交替：同 strip 相鄰 seq（1001->1002、1003->1004 等）
    const q = seqOf(charName, seqId), look = seqOf(charName, seqId + 1);
    // r26 A-031：look 首幀 strip 可為 *look/bhee/rdh2stop，以 seq id 配對
    // 不查首 strip，grea~gref/baby/deer/rdhh 站立隨機 look 才播得到
    if (loop !== false && look && look[2][0] &&
        (seqId === 1001 || seqId === 1003 || seqId === 1043 || seqId === 1008) &&
        // 第十九輪 A：1001/1002 隨機只屬 SANT/deer 等 DefaultAction char，
        // deat/ddog/shar/swel/abor/pigg/doca/docb/gamb/girl 的 stop 不隨機播 1002
        !['deat','ddog','shar','swel','abor','pigg','doca','docb','gamb','girl','deex'].includes(charName)) {
      // 第十八輪 A：DefaultAction 0x447b70 站立 seq=base+rand%2 隨機，
      // 非確定性交替；每站立週期（elapsed 歸零重起）隨機選一支播完再隨機。
      const durs = [seqDur(q), seqDur(look)];
      const so = standObj || drawChar; // 第十九輪：站立隨機狀態逐 ent，不再全域共用
      if (!so._stand || so._stand.key !== charName + '|' + seqId ||
          (elapsed || 0) < so._stand.last - 0.05 ||
          (elapsed || 0) - so._stand.start >= durs[so._stand.pick])
        so._stand = { key: charName + '|' + seqId, pick: Math.floor(Math.random() * 2),
                            start: elapsed || 0, last: elapsed || 0 };
      so._stand.last = elapsed || 0;
      drawSeqId(charName, seqId + so._stand.pick, dir,
                (elapsed || 0) - so._stand.start, px, py, false);
      return;
    }
    drawSeqId(charName, seqId, dir, elapsed, px, py, loop !== false);
    return;
  }
  // 無 seq 表對應（理論上不應發生）：全段循環保底
  const act = c[strip];
  if (!act) return;
  const im = img('image/char/' + act.file.replace('.png', '.webp'));
  if (!im.complete || !im.naturalWidth) return;
  const fpd = Math.max(1, Math.floor(act.frames / 4));
  const inner = Math.floor((elapsed || 0) * 8) % fpd;
  const f = (dir % 4) * fpd + inner;
  ctx.drawImage(im, f * act.w, 0, act.w, act.h, px - act.ax, py - act.ay, act.w, act.h);
}
const DIR8_GP = [[-1,1],[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0]]; // N..NW (u=SE,v=NE)
function dir8FromDelta(dx, dy) {
  const [u, v] = gpVec(dx, dy);
  if (Math.abs(u) < 0.01 && Math.abs(v) < 0.01) return -1; // 同格不改 dir
  const idx = ((Math.round(Math.atan2(v, u) / (Math.PI/4)) % 8) + 8) % 8;
  return [3,2,1,0,7,6,5,4][idx]; // theta 0=SE,45=E,90=NE,135=N,180=NW,-135=W,-90=SW,-45=S
}
function setEntDir(e, dx, dy) {
  // 第二十輪 A：SetDir(CPosition) 0x10038f50 以 SnapGP(目標)/SnapGP(目前)
  // 兩端 CountDir，同格不改 dir；舊連續 delta 28.1% 朝向不一致
  const [u0, v0] = wpToMP(e.x, e.y);
  const [u1, v1] = wpToMP(e.x + dx, e.y + dy);
  if (u0 === u1 && v0 === v1) return;
  const d8 = dir8FromDelta((u1-u0) + (v1-v0), ((u1-u0) - (v1-v0)) / 2);
  if (d8 < 0) return;
  e.dir8 = d8; e.dir = Math.floor(d8 / 2); // 顯示段 floor(dir/2)
}
function angleCos8(dir8, a, b) {
  const [fu, fv] = DIR8_GP[dir8 == null ? 3 : dir8];
  const [tu, tv] = gpVec(b.x - a.x, b.y - a.y);
  if (Math.hypot(tu, tv) < 0.01) return 1; // r25 A C-11 同位置視為命中
  const fl = Math.hypot(fu, fv) || 1, tl = Math.hypot(tu, tv) || 1;
  return (fu*tu + fv*tv) / (fl * tl);
}
function dirFromDelta(dx, dy) {
  // dir 0-3 = NE/SE/SW/NW。GP 兩軸 (u=SE軸 GP.x, v=NE軸 GP.y) 主導者判定；
  // 純螢幕東/西（|u|=|v|）依 dy 符號取 SE/NE、SW/NW，避免舊版一律 NE/SW
  // 造成往右走背對鏡頭（第八輪）。
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return 1;
  const [u, v] = gpVec(dx, dy);
  if (Math.abs(v) > Math.abs(u)) return v > 0 ? 0 : 2;
  if (Math.abs(u) > Math.abs(v)) return u > 0 ? 1 : 3;
  return dx >= 0 ? (dy > 0 ? 1 : 0) : (dy > 0 ? 2 : 3);
}
const DIR_VEC = [[1, -0.5], [1, 0.5], [-1, 0.5], [-1, -0.5]]; // NE SE SW NW (WP)

// ---------- 地圖載入 ----------
function snapshotMapState(){
  if(!state.mapCode||!state.map) return;
  state.mapState[state.mapCode]={
    socks: state.socks.map(x=>x.done), boxes: state.boxes.map(x=>x.used),
    items: state.items.map(x=>({taken:!!x.taken, drawnId:x.drawnId||null})),
    lures: (state.lures||[]).map(l=>({x:l.x,y:l.y,t:l.t,id:l.id})),
    doors: state.doors.map(x=>x.opened),
    plainDoors: (state.plainDoors||[]).map(x=>x.opened),
    levers: state.levers.map(x=>!!x.on),
    unnamedOps: (state.unnamedOps||[]).map(x=>!!x.on),
    push: state.dynPush.map(d=>({wp:[...d.wp],ap:[...d.ap],cells:d.cells.map(c=>[...c])})),
    pushObj: state.objects.filter(o=>{const df=state.map.defs[o[0]];
      return df&&df.f13===32;}).map(o=>[o[1],o[2]]), // 第十五輪：含 _mix 可推物
    ents: state.ents.map(e=>({x:e.x,y:e.y,state:e.state,pathIdx:e.pathIdx,src:e.srcIdx,copy:e.copyIdx,dir:e.dir,dir8:e.dir8})), // r27 L-04；r30 B30-04 原版 NPC dir 寫0x43c7ad/讀0x43cf93
    drops: (state.drops||[]).map(d=>({id:d.id,x:d.x,y:d.y,flyT:d.flyT||0,tx:d.tx,ty:d.ty})), // 第二十一輪 C-06 飛行入存檔
    socksDone: state.socksDone };
}
const NEXT_CHAIN = { '0000':'0001','0001':'0101','0101':'0102','0102':'0103',
  '0103':'0201','0201':'0202','0202':'0203','0203':'0301','0301':'0302',
  '0302':'0303','0303':'0000' }; // 場景 next 鏈（audit_a §5.1）
function loadMap(code, spawn) {
  if (!D.maps[code]) return false; // 第二十一輪 B-06 無效 code 不 crash
  // 第十九輪：跨場景清輸入佇列與 pending，避免卸貨/死亡中按鍵殘留誤觸新場景
  pressedQueue.length = 0; state.spaceLatch = false;
  armConfirmGate(); // r25 B R-08/R-10 按住 Space/Enter 跨場景不觸發首幀互動
  state.pendingSock = null; state.pendingLure = null; state.pendingAttack = null;
  // 第二十一輪 B-05/C-04：切圖/讀檔清拉霸轉動與動作殘留，獎品不落異圖
  if (state.slot) state.slot = {reels:[0,0,0],spinning:false,t:0,spinT:0,lever:false,free:!!state.slot.free};
  state.hintFx = null; state.actionAnim = null; state.attackCdT = 0; state.hurtT = 0;
  if(state.mapCode && state.mapCode!==code) snapshotMapState();
  // 第十四輪 D14：ARRIVE 僅 LINK/魯道夫/場景切換/讀檔/作弊加入 next
  // （0x43d690 五呼叫點），loadMap 不再通用加入（死亡/結算回鎮不推進）。
  const m = D.maps[code];
  state.map = m; state.mapCode = code;
  state.progress = progressCode(); // 衍生顯示值（ARRIVE 推導，第九輪）
  state.visited[code] = true;
  state.objects = m.objects.map(o => [...o]);
  // altitude AP 格 120x360（第八輪，SetOccupy 證據；alt_rle 由 SFG 重建）
  state.alt = new Int16Array(120 * 360);
  if (m.alt_rle) for (const ay in m.alt_rle)
    m.alt_rle[ay].forEach(([ax, val, run]) => {
      for (let i = 0; i < run; i++) state.alt[(+ay) * 120 + ax + i] = val;
    });
  // 第十輪：dyn_push 深拷貝。tryMove 會改 dyn.cells/ap，直接引用 data.js
  // 物件會跨 loadMap 殘留舊 footprint，重進地圖時清錯格、在牆上開洞（穿牆）。
  state.dynPush = (m.dyn_push || []).map(d => ({ ...d, ap: [...d.ap], wp: [...d.wp],
    cells: d.cells.map(c => [...c]) })); // r29 A-06 無 under 堆疊（原版 byte 格覆寫）
  // 第二十輪 B：dyn 綁定物件身分，不以最近鄰猜（箱推到景物旁會改推景物）
  state.dynPush.forEach(d => {
    d.objIdx = state.objects.findIndex(o => { const df = m.defs[o[0]];
      return df && df.f13 === d.f13 && Math.abs(o[1]-d.wp[0])<2 && Math.abs(o[2]-d.wp[1])<2; });
  });
  let sp = spawn;
  if (!sp && m.areas && m.areas.BIRTH) {
    // 第九輪：BIRTH rect 內隨機點（0x42b328，audit_c C23）
    const [x1,x2,y1,y2] = m.areas.BIRTH;
    const gx = x1 + Math.random() * (x2 - x1), gy = y1 + Math.random() * (y2 - y1);
    sp = [gx + gy, (gx - gy) / 2]; // GP->WP
  }
  if (!sp) sp = m.spawns.BIRTH || m.spawns.LINK || [320, 240];
  state.player = newPlayer(sp[0], sp[1]);
  state.player.dir = Math.floor(Math.random() * 4);
  if (blocked(sp[0], sp[1])) {
    outer: for (let r = 16; r < 480; r += 16)
      for (let a = 0; a < 16; a++) {
        const nx = sp[0] + Math.cos(a / 16 * Math.PI * 2) * r;
        const ny = sp[1] + Math.sin(a / 16 * Math.PI * 2) * r;
        // 第二十一輪 B-03：螺旋搜尋不壓活體、不入 LINK 區
        const [lax, lay] = wpToAP(nx, ny);
        const inLink = m.areas && m.areas.LINK &&
          (nx/2+ny) >= m.areas.LINK[0] && (nx/2+ny) <= m.areas.LINK[1] &&
          (nx/2-ny) >= m.areas.LINK[2] && (nx/2-ny) <= m.areas.LINK[3];
        if (!blocked(nx, ny) && !inLink &&
            !(m.ents && m.ents.some(e => { const [ex,ey]=wpToAP(e.path[0][0],e.path[0][1]);
              return ex===lax && ey===lay; }))) // 第二十二輪 B：避本圖 ents 非舊圖
          { state.player.x = nx; state.player.y = ny; break outer; }
      }
  }
  state.ents = m.ents.flatMap((e, srcIdx) => Array.from({length: Math.max(1, e.f||1)}, (_, copyIdx) => ({...e, srcIdx, copyIdx})).map(e => { // r27 A F-01 MCF f=生成隻數 0x4346e9
    const base = e.name.split('&')[0].replace(/\d+$/, '');
    const variant = e.name.includes('&') ? e.name.split('&').slice(1).join('&') : '';
    const isMonster = ['deat', 'ddog', 'babd', 'shar', 'swel', 'babs', 'abor', 'pigg', 'abob'].includes(base);
    const st = MONSTER_STATS[code + ':' + base] || { atk: 10, sightCells: 6, pollMs: 200, atkLo: 1000, atkHi: 2000 };
    return { name: e.name, base, variant, path: e.path, ranges: e.ranges,
             x: e.path[0][0], y: e.path[0][1],
             // 第二十一輪 B-04：初始朝向依 path 首段（無第二點維持 SE）
             dir: e.path.length>1 ? dirFromDelta(e.path[1][0]-e.path[0][0], e.path[1][1]-e.path[0][1]) : 1,
             dir8: e.path.length>1 ? dir8FromDelta(e.path[1][0]-e.path[0][0], e.path[1][1]-e.path[0][1]) : 3,
             frame: 0, animT: 0,
             pathIdx: 0, isMonster, atk: st.atk,
             // &f=感知512GP；&l（含 &long）=type2 中距型，非長感知（r2 §3.1，A212/A219）
             sight: /(^|&)f\d*$/.test(e.name) || variant==='f' ? 16 * CELL :
               (st.sightCells + Math.random() * Math.max(0,(st.sightHiCells||st.sightCells)-st.sightCells)) * CELL, // 第11/12欄隨機（第九輪）
             type2: /&l/.test(e.name), bandLo: st.bandLo||0, bandHi: st.bandHi||0,
             bandAtk: st.atkType||0, // r28 A M-01 Monster欄7=type2特效傷害（deat5/shar7/abor9，data r[6] 已載入）
             longLo: st.longLo||8000, longHi: st.longHi||10000,
             pauseLo: st.pauseLo||1000, pauseHi: st.pauseHi||1800,
             recLo: st.recLo||3500, recHi: st.recHi||6000,
             wakeMs: st.wakeMs||500, idleMs: st.idleMs||1500,
             sightHi: (st.sightHiCells||st.sightCells||6)*CELL, // r27 L-03 死欄保留（感知已用 sightHiCells）
             pollMs: st.pollMs, atkLo: st.atkLo, atkHi: st.atkHi,
             astarPath: null, astarIdx: 0, astarGoal: null, wakeT: 0,
             longT: 0, pauseT: 0, idleT: 0,
             initState: variant.includes('sleep') ? 'sleep' :
                    (variant.includes('dance') || variant.includes('worship')) ? 'ritual' : 'idle',
             state: variant.includes('sleep') ? 'sleep' :
                    (variant.includes('dance') || variant.includes('worship')) ? 'ritual' : 'idle',
             chaseT: 0, atkCdT: 0, stunT: 0, lureT: 0, lurePos: null, pollT: Math.random() * 0.2,
             atkAnimT: 0, pendingHitT: 0, pendingBand: false, justAttacked: false,
             // r29 D-01：+0x150 由 MCF 名 '&' 後首字決定（0x417876-417a60
             // 逐字比對 's'->type1/+0x150=3、'd'->2/4、'wo'->3/5）；
             // 寶寶呼叫僅 +0x150==3（&sleep 同伴）
             call150: variant.startsWith('s') ? 3 : variant.startsWith('d') ? 4
               : variant.startsWith('wo') ? 5 : 0,
             srcIdx: e.srcIdx, copyIdx: e.copyIdx };
  }));
  state.items = m.items.map(it => ({ ...it, x: it.pos[0], y: it.pos[1], taken: false }));
  state.named = m.named.map(n => ({ ...n, taken: false }));
  // 襪子物件（_sock def 放置）
  state.socks = [];
  state.objects.forEach((o, idx) => {
    const d = m.defs[o[0]];
    if (d && d.name.startsWith('_sock')) state.socks.push({ x: o[1], y: o[2], done: false, objIdx: idx });
  });
  state.socksTotal = state.socks.length;
  state.socksDone = 0;
  // 禮物箱：named 道具名與 _good 箱逐圖等量且同座標，箱內容為指定道具
  // （money 依 r3 §3.5 改走 Treasure area 池）；不另生地面拾取物（A238/B176）
  const namedAt = {};
  state.named.forEach(n=>{ namedAt[n.x+','+n.y]=n; });
  state.boxes = [];
  state.objects.forEach((o, objIdx) => {
    const d = m.defs[o[0]];
    if (d && (d.name.startsWith('_good') || d.name.startsWith('_bad'))) {
      const nm = namedAt[o[1]+','+o[2]];
      // 靈柩（_good-11/-12、_bad-11/-12）、書櫃/攤車等景物容器本身即
      // _good/_bad def（第十輪逐圖盤點 296 個），同走開箱互動，不另建物件。
      state.boxes.push({ kind: d.name.startsWith('_good') ? 'good' : 'bad',
                         name: d.name,
                         x: o[1], y: o[2], used: false, objIdx,
                         content: nm && ITEM_INFO[nm.name] ? nm.name : null });
    }
  });
  // 門點=named 且 def 為 _doorXX（含 Dxxx/m001/11/keyN 等）；拉把=named
  // _doorXX&target 且 def 為 _OP，逐段解析複合名（B108/B150）。
  // keyN 門點即鑰匙門（全名 _doorXX&keyN 含 key，r3 §4.2）；其餘門點
  // 逐圖全數被拉把對應、key 門全數未被對應（第五輪逐圖核對）。
  state.doors = []; state.levers = [];
  const doorByKey = {};
  state.named.forEach(n => {
    const d = m.defs[n.defi];
    if (!d || !d.name.startsWith('_door')) return;
    const door = { x:n.x, y:n.y, name:n.name, type:d.name,
                   keyDoor:/^key\d/.test(n.name), leverDoor:false, opened:false,
                   objIdx: state.objects.findIndex(o=>o[1]===n.x&&o[2]===n.y&&m.defs[o[0]]&&m.defs[o[0]].name===d.name) };
    state.doors.push(door);
    doorByKey[d.name+'&'+n.name]=door;
  });
  state.named.forEach(n => {
    const d = m.defs[n.defi];
    if (!d || !d.name.startsWith('_OP')) return;
    const targets=[];
    n.name.split(',').forEach(part=>{
      const mm=part.match(/^(_door\d+)&(.+)$/);
      if(!mm) return;
      mm[2].split('&').forEach(t=>{
        const door=doorByKey[mm[1]+'&'+t];
        if(door){ door.leverDoor=true; targets.push(door); }
      });
    });
    if(targets.length) state.levers.push({x:n.x,y:n.y,name:n.name,targets,on:false,objIdx:state.objects.findIndex(o=>o[1]===n.x&&o[2]===n.y&&m.defs[o[0]]&&m.defs[o[0]].name.startsWith('_OP'))});
  });
  // 第十八輪 B：未具名 _OP 放置（0301 _OP-01、0000 _OPcasino）靠物件名分派
  // （0x42dc60/0x42dcc2）；一般拉把已在 levers 者不重複收。
  const leverObjIdx = new Set(state.levers.map(l => l.objIdx));
  // 第十九輪 B：未具名 _door 放置 191 件是原版 plain 門（runtime 名即
  // _doorXX，Space 無 & 分支 SwitchDoor toggle+Sound11）；r18 只收具名門
  // 使 plain 門全打不開（使用者截圖訓練教室門）。比照 unnamedOps 建 plainDoors。
  state.plainDoors = [];
  state.objects.forEach((o, objIdx) => {
    const d = m.defs[o[0]];
    if (d && d.name.startsWith('_door') &&
        !state.doors.some(dr => dr.objIdx === objIdx))
      state.plainDoors.push({ x:o[1], y:o[2], name:d.name, type:d.name,
        keyDoor:false, leverDoor:false, plain:true, opened:false, objIdx });
  });
  state.unnamedOps = [];
  state.objects.forEach((o, objIdx) => {
    const d = m.defs[o[0]];
    if (d && d.name.startsWith('_OP') && !leverObjIdx.has(objIdx))
      state.unnamedOps.push({ x: o[1], y: o[2], name: d.name, objIdx, on: false });
  });
  state.pool = [];
  state.lures = []; state.linkExit = null;
  // 每圖狀態保存：重進不重生襪/箱/道具/門（A252/C120）
  const ms = state.mapState[code];
  if (ms) {
    state.socks.forEach((x,i)=>{ if(ms.socks&&ms.socks[i]) x.done=true; });
    state.boxes.forEach((x,i)=>{ if(ms.boxes&&ms.boxes[i]) x.used=true; });
    state.items.forEach((x,i)=>{ const sv=ms.items&&ms.items[i];
      if (sv===true) x.taken=true;
      else if (sv&&typeof sv==='object') { x.taken=!!sv.taken;
        if (sv.drawnId&&ITEM_INFO[sv.drawnId]&&
            ITEM_INFO[sv.drawnId].kind===drawnKindOf(x.name)) x.drawnId=sv.drawnId; } });
    state.doors.forEach((x,i)=>{ if(ms.doors&&ms.doors[i]) { x.opened=true; clearDoorAlt(x); } });
    state.plainDoors.forEach((x,i)=>{ if(ms.plainDoors&&ms.plainDoors[i]) { x.opened=true; clearDoorAlt(x); } });
    if (ms.levers) state.levers.forEach((x,i)=>{ x.on=!!ms.levers[i]; });
    if (ms.unnamedOps) state.unnamedOps.forEach((x,i)=>{ x.on=!!ms.unnamedOps[i]; });
    if (Array.isArray(ms.push)) ms.push.forEach((sv,i)=>{ const d=state.dynPush[i];
      if(d&&sv&&Array.isArray(sv.cells)){ d.cells.forEach(([ax,ay])=>{
        if(ax>=0&&ax<120&&ay>=0&&ay<360) state.alt[ay*120+ax]=0; });
        if(!Array.isArray(sv.wp)||!Array.isArray(sv.ap)) return;
        d.wp=[...sv.wp]; d.ap=[...sv.ap];
        d.cells=sv.cells.filter(c=>Array.isArray(c)).map(c=>[...c]);
        d.cells.forEach(([ax,ay])=>{ if(ax>=0&&ax<120&&ay>=0&&ay<360) state.alt[ay*120+ax]=d.f13; }); } });
    if (Array.isArray(ms.pushObj)) { let pi=0;
      state.objects.forEach(o=>{ const df=m.defs[o[0]];
        if(df&&df.f13===32){ if(ms.pushObj[pi]){ o[1]=ms.pushObj[pi][0]; o[2]=ms.pushObj[pi][1]; } pi++; } }); // 第十七輪 B pi 無條件遞增
    }
    if (Array.isArray(ms.ents)) { const _seenEnt = new Set(); // r28 E-11 crafted 重複 src/copy 首筆為準去重
      ms.ents.forEach((sv,i)=>{ // r28 N-03/E-07 舊檔（無 src）索引 i=srcIdx i、copy0 精確對齊
      const key = (sv&&sv.src!=null) ? sv.src+':'+(sv.copy||0) : i+':0';
      if (_seenEnt.has(key)) return; _seenEnt.add(key);
      const e=(sv&&sv.src!=null)?state.ents.find(x=>x.srcIdx===sv.src&&x.copyIdx===(sv.copy||0))
        :state.ents.find(x=>x.srcIdx===i&&x.copyIdx===0);
      if(e&&sv&&isFinite(sv.x)){ e.x=sv.x; e.y=sv.y; e.pathIdx=sv.pathIdx||0;
        if([0,1,2,3].includes(sv.dir)) e.dir=sv.dir; // r30 B30-04
        if(Number.isInteger(sv.dir8)&&sv.dir8>=0&&sv.dir8<=7) e.dir8=sv.dir8;
        if(['sleep','ritual','idle','patrol'].includes(sv.state)) e.state=sv.state; } }); }
    state.socksDone = state.socks.filter(x=>x.done).length;
    state.socks.forEach(x=>{ if(x.done) clearSockAlt(x); });
    // 第二十輪 B：restore 後依最終狀態重算 alt 優先序（開門清0→關門99→箱32），
    // 修 saved 格覆蓋已開門/襪格、壓關門格取代99 的順序不對稱
    state.doors.concat(state.plainDoors||[]).forEach(dr=>{
      if (dr.opened) clearDoorAlt(dr); });
    state.doors.concat(state.plainDoors||[]).forEach(dr=>{
      if (!dr.opened) restoreDoorAlt(dr); });
    // r29 A-06：restore 順序開門清0→關門99→箱 f13 直接覆寫（無 under 還原）
    state.dynPush.forEach(d=>{
      d.cells.forEach(([ax,ay])=>{ if(ax>=0&&ax<120&&ay>=0&&ay<360)
        state.alt[ay*120+ax] = d.f13; }); });
  }
  // r26 A-030：ents restore 後玩家與怪物/NPC 同 AP 格時螺旋重查避讓
  // （出生螺旋在 restore 前執行，只避 path[0]）
  { const [pax, pay] = wpToAP(state.player.x, state.player.y);
    if (state.ents.some(e => { const [ex, ey] = wpToAP(e.x, e.y);
        return ex === pax && ey === pay; })) {
      const sp0 = [state.player.x, state.player.y];
      outer2: for (let r = 16; r < 480; r += 16)
        for (let a = 0; a < 16; a++) {
          const nx = sp0[0] + Math.cos(a / 16 * Math.PI * 2) * r;
          const ny = sp0[1] + Math.sin(a / 16 * Math.PI * 2) * r;
          const [lax, lay] = wpToAP(nx, ny);
          const inLink2 = m.areas && m.areas.LINK &&
            (nx/2+ny) >= m.areas.LINK[0] && (nx/2+ny) <= m.areas.LINK[1] &&
            (nx/2-ny) >= m.areas.LINK[2] && (nx/2-ny) <= m.areas.LINK[3];
          if (!blocked(nx, ny) && !inLink2 &&
              !state.ents.some(e => { const [ex, ey] = wpToAP(e.x, e.y);
                return ex === lax && ey === lay; }))
            { state.player.x = nx; state.player.y = ny; break outer2; }
        }
    } }
  state.lures = (ms && Array.isArray(ms.lures))
    ? ms.lures.filter(l=>l&&ITEM_INFO[l.id]&&ITEM_INFO[l.id].kind==='lure'&&
        isFinite(l.x)&&isFinite(l.y)&&isFinite(l.t))
        .map(l=>({x:+l.x,y:+l.y,t:+l.t,id:l.id})) : []; // 第二十二輪 A kind檢查
  state.drops = (ms && Array.isArray(ms.drops))
    ? ms.drops.filter(d=>d&&ITEM_INFO[d.id]&&isFinite(d.x)&&isFinite(d.y))
        .map(d=>({id:d.id,x:+d.x,y:+d.y, // 第二十二輪 C V-03 保留飛行
          flyT:Math.max(0,Math.min(2,+d.flyT||0)),
          tx:isFinite(d.tx)?+d.tx:+d.x, ty:isFinite(d.ty)?+d.ty:+d.y})) : [];
  state.dialog = null; state.finished = false;
  // 第十四輪 D52：進場快照（原版 __SAV__ 語意近似），死亡重載同一場景還原
  snapshotMapState();
  showMessage(MAP_NAMES[code] || code);
}

// ---------- 碰撞（altitude AP 格，第八輪；第十輪修正） ----------
// 原版：SetOccupy 0x10053d40 以 def f13(高度)+f15(5x5 footprint) 寫 MP 格，
// ProcessMove 0x100381c0 跨 AP 格時目標格 altitude!=0 或超出 120x360 即阻擋，
// 同 AP 格不查（出生在阻擋格者可走出）、被擋 snap 回目前 AP 格中心、無滑牆。
// 第十輪根因：data.js alt_rle/dyn_doors 原以轉置 footprint 映射生成
// （(i,j)=(2-b//5,2-b%5)，與 SetOccupy bit1=0 分支 (2-b%5,2-b//5) 相反），
// 牆 footprint 與視覺牆垂直、沿牆留缺口而穿牆、走廊側誤擋；已換回正確資料
// （work/r10/prove_transpose.py 證明、audit_collision10.md 量化）。
// 原版 round32（GPtoAP 0x10066160/GPtoMP 0x10065f60）：正數 (g+16)/32、
// 負數 (g-16)/32 截斷，負半格邊界與 Math.round 不同（第十輪對齊）。
function round32(g) { return Math.trunc((g + (g >= 0 ? 16 : -16)) / 32); }
function wpToAP(x, y) {
  const a = round32(x / 2 + y), b = round32(x / 2 - y);
  return ((a + b) & 1) ? [(a + b - 1) / 2, 2 * Math.floor((a - 1 - b) / 2) + 1]
                       : [(a + b) / 2, 2 * Math.floor((a - b) / 2)];
}
function blocked(x, y) {
  if (!state.alt) return false;
  const [ax, ay] = wpToAP(x, y);
  if (ax < 0 || ax >= 120 || ay < 0 || ay >= 360) return true;
  return state.alt[ay * 120 + ax] !== 0;
}
// r29 A-06：altitude 為 byte 格、AssAddRef 直接覆寫無 refcount/堆疊
// （GameUtl 0x10068b80；MoveObj 0x10052850 跨 AP 格清舊寫新、
// SwitchDoor 0x10055de0 開清0/關寫高皆覆寫）。推翻 r25 under 所有權
// 推定：推箱/開門覆蓋的門99/靜態32/襪99 不還原、離開留洞照原版。
function setAltCell(ax, ay, val) {
  if (ax < 0 || ax >= 120 || ay < 0 || ay >= 360 || !state.alt) return;
  state.alt[ay * 120 + ax] = val;
}
function clearDoorAlt(door) {
  // 開門 footprint 格寫 0（SwitchDoor 同法，含覆蓋鄰格副作用）
  (state.map.dyn_doors || []).forEach(d => {
    if (Math.abs(d.wp[0] - door.x) < 8 && Math.abs(d.wp[1] - door.y) < 8)
      d.cells.forEach(([ax, ay]) => setAltCell(ax, ay, 0));
  });
}
function clearSockAlt(sock) {
  // 第十三輪 A37：原版 put 分支 SetOccupy(sock,0) 0x445775 後 DelObj；
  // 完成襪子 footprint 格清 0（dyn_doors 同型資料以座標配對，襪子格 alt=99）
  // 第十五輪 B-100：只清襪 footprint（f15 單格），不掃 5x5 誤清鄰牆/門
  // 第二十一輪 B-09：dyn_doors 配對分支為死碼（52 襪 pair 全 0）移除，
  // 襪 footprint 單格 alt99 只清中心格
  const [ax, ay] = wpToAP(sock.x, sock.y);
  // r29 A-06：SetOccupy(sock,0) 直接覆寫中心格（箱壓襪格亦清 0，照原版）
  setAltCell(ax, ay, 0);
}
function restoreDoorAlt(door) {
  // 第十三輪 B20/B32：關門還原 altitude（SwitchDoor(obj,0)）
  (state.map.dyn_doors || []).forEach(d => {
    if (Math.abs(d.wp[0] - door.x) < 8 && Math.abs(d.wp[1] - door.y) < 8)
      d.cells.forEach(([ax, ay], i) =>
        setAltCell(ax, ay, d.vals ? d.vals[i] : 99)); // 第十五輪 D：dyn 格全 alt99
  });
}
// 第九輪視線（audit_b §2.1）：CScene::IsLineFree 0x10056110，MP 格 Bresenham、
// altitude 門檻（感知/誘餌 60、中距 32），altitude==65 且 32<=門檻<=60 例外可通。
function altAtWP(x, y) {
  if (!state.alt) return 0;
  const [ax, ay] = wpToAP(x, y);
  if (ax < 0 || ax >= 120 || ay < 0 || ay >= 360) return 99;
  return state.alt[ay * 120 + ax];
}
function wpToMP(x, y) { // GP=(x/2+y, x/2-y)，MP 格=GP round32（GPtoMP 0x10065f60）
  return [round32(x / 2 + y), round32(x / 2 - y)];
}
function mpToWP(u, v) { const gx = 32 * u, gy = 32 * v; return [gx + gy, (gx - gy) / 2]; }
function lineFree(a, b, threshold = 60) {
  let [x0, y0] = wpToMP(a.x, a.y);
  const [x1, y1] = wpToMP(b.x, b.y);
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, first = true, guard = 0;
  while (guard++ < 2000) {
    if (!first) {
      const [wx, wy] = mpToWP(x0, y0);
      const alt = altAtWP(wx, wy);
      if (alt > threshold && !(alt === 65 && threshold >= 32 && threshold <= 60))
        return false;
    }
    first = false;
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
  return true;
}
// r31 A06/A08：CheckHit 0x100536e0 沿線逐 AP 格判定。彈丸起點為
// CountPos 前移 offset（玩家 SleepBul tail3=51、shar sharkfire=48、
// deat gun-fire01=0），飛行上限 maxFlight（type0 params[1]=1000ms×速度、
// sharkfire type2 行程上限 arg192），CheckHit 點=彈丸 pos+單位向量*4GP
// （0x10026b6f）；live occupy AP 與彈丸 AP 相等即中（0x10053a29，先於
// 牆查，layer6 live 同 pos 先查），牆 alt>32 且 !=65 中牆（0x10053a93），
// z<=96（0x1005370b，本作彈丸 z 未模擬、恆<=96 明標）。mask 排除同陣營
// （ProcessFly 0x10026c24）：玩家彈只查怪物、怪物彈只查玩家。
// 回傳 travel=彈丸飛行距離（GP，自起點計）供延遲換算。
function projectileHit(fx, fy, tx, ty, offset, maxFlight, candidates) {
  const [ax, ay] = gpVec(tx - fx, ty - fy);
  const len = Math.hypot(ax, ay);
  if (len < 0.001) return { kind: 'none', travel: 0 };
  const ux = ax / len, uy = ay / len; // GP 單位向量
  const candAP = new Map();
  candidates.forEach(e => { const [ex, ey] = wpToAP(e.x, e.y);
    const k = ex + ',' + ey; if (!candAP.has(k)) candAP.set(k, e); });
  for (let s = 0; s <= maxFlight; s += 1) {
    const cs = offset + s + 4; // CheckHit 前探 4GP
    const wx = fx + (ux + uy) * cs, wy = fy + (ux - uy) / 2 * cs; // GP->WP
    const [apx, apy] = wpToAP(wx, wy);
    const ent = candAP.get(apx + ',' + apy);
    if (ent) return { kind: 'ent', ent, travel: s };
    const alt = altAtWP(wx, wy);
    if (alt > 32 && alt !== 65) return { kind: 'wall', travel: s };
  }
  return { kind: 'none', travel: maxFlight };
}
// 第九輪 A*（audit_b §1）：CStarSearch 0x10069c40，MP 格 8 鄰居、成本均一 1.0
// （斜向不乘√2）、斜向防切角、展開上限 500、無平滑；被擋放棄整條等輪詢重算。
function astarPath(from, to, tol = 1, extraBlock) {
  const [sx, sy] = wpToMP(from.x, from.y);
  const [gx, gy] = wpToMP(to.x, to.y);
  // r25 A G-11：extraBlock 為活體佔據 MP 格集合，視為暫時阻擋繞行（起點除外）
  const pass = (u, v) => { const [wx, wy] = mpToWP(u, v);
    return altAtWP(wx, wy) === 0 &&
      !(extraBlock && extraBlock.has(u + ',' + v) && !(u === sx && v === sy)); };
  const goalOk = (u, v) => (Math.abs(u - gx) <= tol && v === gy) ||
                           (Math.abs(v - gy) <= tol && u === gx);
  if (goalOk(sx, sy)) return [];
  // r26 A-178：goal 十字格全不可通行（活體封鎖/alt!=0）直接失敗，
  // 不展開至 500 上限每 poll 重演
  { let anyGoal = false;
    for (let k = -tol; k <= tol && !anyGoal; k++)
      anyGoal = pass(gx + k, gy) || pass(gx, gy + k);
    if (!anyGoal) return null; }
  const key = (u, v) => u + ',' + v;
  const open = [{ u: sx, v: sy, g: 0, f: Math.hypot(gx - sx, gy - sy), parent: null }];
  const seen = new Map([[key(sx, sy), open[0]]]);
  const DIRS = [[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1],[0,1],[1,1]];
  let pops = 0;
  while (open.length && pops < 500) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    pops++;
    if (goalOk(cur.u, cur.v)) {
      const path = [];
      for (let n = cur; n && n.parent; n = n.parent) {
        const [wx, wy] = mpToWP(n.u, n.v); path.unshift({ x: wx, y: wy });
      }
      return path;
    }
    for (const [du, dv] of DIRS) {
      const nu = cur.u + du, nv = cur.v + dv;
      if (!pass(nu, nv)) continue; // 第十三輪 B063：鄰居須 altitude==0，目標格亦然（0x10069c40）
      if (du && dv && (!pass(cur.u + du, cur.v) || !pass(cur.u, cur.v + dv)))
        continue; // 防切角
      const g = cur.g + 1;
      const ex = seen.get(key(nu, nv));
      if (ex && ex.g <= g) continue;
      const node = { u: nu, v: nv, g, f: g + Math.hypot(gx - nu, gy - nv), parent: cur };
      seen.set(key(nu, nv), node);
      open.push(node);
    }
  }
  return null; // 失敗不移動（MoveTo 0x41a850）
}
function pushObjectAt(x, y) {
  // 第二十輪 B/A：原版觸發=前方 snap 格 altitude==32（0x42d20e）+
  // GetFirstMovableObj；dyn_push f13=32 者可推（含 _mix 61筆），f13=60 不可推。
  // 舊 28x20WP 窗口容許沿向4-64GP/側向±32GP（quant 命中140 vs exact72）移除，
  // 改前方格 AP 與 dyn footprint/物件 AP 精確配對，物件身分以 objIdx 綁定。
  const [fax, fay] = wpToAP(x, y);
  for (const dyn of (state.dynPush || [])) {
    if (dyn.f13 !== 32 || dyn.objIdx == null || dyn.objIdx < 0) continue;
    const o = state.objects[dyn.objIdx]; if (!o) continue;
    const [oax, oay] = wpToAP(o[1], o[2]);
    if ((oax === fax && oay === fay) ||
        dyn.cells.some(([ax, ay]) => ax === fax && ay === fay))
      return o;
  }
  return null;
}
function pushDynOf(o) {
  return (state.dynPush || []).find(d => d.objIdx >= 0 &&
    state.objects[d.objIdx] === o) || null;
}
function liveOccupied(ax, ay, self) {
  // 第十五輪 B-045：活物件 AP 格互斥（GetLiveObj 0x100558c0）
  for (const e of state.ents) {
    if (e === self || e.state === 'dead') continue;
    const [ex, ey] = wpToAP(e.x, e.y);
    if (ex === ax && ey === ay) return true;
  }
  if (state.player && self !== state.player) {
    const [px, py] = wpToAP(state.player.x, state.player.y);
    if (px === ax && py === ay) return true;
  }
  return false;
}
function moveStep(p, dx, dy) {
  // 第十八輪 A：原版 ProcessMove（0x100381c0）只查候選點：同 AP 格直接接受，
  // 跨格查 GetLiveObj+GetAltitude 候選點一次。舊每 4px 採樣量化誤擋玩家步
  // 0.151%（6,040,200 步，work/r18/audit_a_quant.py）、false_allow=0 純加嚴，
  // 移除採樣改候選點單查（切角照原版只看目的格）。
  const [sax, say] = wpToAP(p.x, p.y);
  const nx = p.x + dx, ny = p.y + dy;
  const [ax, ay] = wpToAP(nx, ny);
  p._blockKind = null;
  if (ax === sax && ay === say) { p.x = nx; p.y = ny; return true; }
  if (ax < 0 || ax >= 120 || ay < 0 || ay >= 360) { p._blockKind = 'oob'; return false; }
  if (liveOccupied(ax, ay, p)) { p._blockKind = 'live'; return false; }
  if (state.alt && state.alt[ay * 120 + ax] !== 0) { p._blockKind = 'alt'; return false; }
  p.x = nx; p.y = ny; return true;
}
function tryMove(p, dx, dy, isPlayer) {
  // 第二十輪 A/B 推箱照原版重寫（0x42d0e0/0x44a380/0x44a170/0x444ee0）：
  // 躡腳 situation4 直接返回不可推；移動中 situation1 不可起始推箱；
  // 觸發=前方 snap 格 altitude==32 的 movable；每接受步箱鎖玩家正前方
  // 32GP 連續位置（GetNextPos 0x100390c0，不跳格心、不保持初始偏移）；
  // 跨 AP 格查 helper 候選+48GP（live/alt/_door），候選格本身不查；
  // helper 失敗不 snap、不播 push 圖。footprint 直接覆寫 alt（r29 A-06
  // 原版 byte 格無堆疊，箱離開清 0 不還原被覆蓋值）。
  if (isPlayer && (dx || dy) && state.pushing && !p.tiptoe) {
    const dir = dirFromDelta(dx, dy);
    const [vx, vy] = DIR_VEC[dir];
    const o = pushObjectAt(p.x + vx * 32, p.y + vy * 32);
    if (o) {
      const dyn = pushDynOf(o);
      const inB = (ax, ay) => ax >= 0 && ax < 120 && ay >= 0 && ay < 360;
      const nx = p.x + dx, ny = p.y + dy; // 玩家候選位置
      const bx = nx + vx * 32, by = ny + vy * 32; // 箱鎖定位置
      // 暫清箱 footprint 查 helper（候選+48GP）與箱目的地格
      let savedCells = null, savedAp = null;
      if (dyn) { savedCells = dyn.cells.map(c => [...c]); savedAp = [...dyn.ap];
        dyn.cells.forEach(([ax, ay]) => { if (inB(ax, ay))
          state.alt[ay*120+ax] = 0; }); } // r29 A-06 MoveObj 清舊格覆寫 0
      const [hax, hay] = wpToAP(nx + vx * 48, ny + vy * 48);
      const [bax, bay] = wpToAP(bx, by);
      // 第二十一輪 A-12：原版 helper 只查候選+48GP，不額外查箱目的地格；
      // A-13：玩家候選格查 live（不踏入活體格），alt 仍不查
      const [cax, cay] = wpToAP(nx, ny);
      // r29 D-02/A-06：移除 destOverlap 額外阻擋（原版 helper 0x44a170
      // 只查候選+48GP 點 live/alt/_door，不查 footprint 重疊；重疊時
      // alt 直接覆寫、離開清 0 照原版 byte 格語意）
      const destCells0 = dyn ? savedCells.map(([ax, ay]) =>
        [ax + bax - savedAp[0], ay + bay - savedAp[1]]) : [];
      const helperOk = inB(hax, hay) &&
        state.alt[hay*120+hax] === 0 && !liveOccupied(hax, hay, p) &&
        !(inB(cax, cay) && liveOccupied(cax, cay, p));
      if (!helperOk) {
        if (dyn) dyn.cells.forEach(([ax, ay]) => {
          if (inB(ax, ay)) state.alt[ay*120+ax] = dyn.f13; });
        state._pushBlocked = true; // boxOk=false 不播 push 圖（A27）
        return;
      }
      state._pushBlocked = false;
      p.x = nx; p.y = ny; // 候選格本身不查 alt/live（ProcessMove situation6）
      o[1] = bx; o[2] = by;
      if (dyn) {
        dyn.wp = [bx, by];
        const destCells = destCells0;
        // r29 A-06：SetOccupy(obj,h) 直接覆寫目的地格，不記錄 under
        destCells.forEach(([ax, ay]) => { if (inB(ax, ay))
          state.alt[ay*120+ax] = dyn.f13; });
        dyn.cells = destCells; dyn.ap = [bax, bay];
      }
      if (state.pushSfxT <= 0) { sfxId(7); state.pushSfxT = 0.5; }
      return;
    }
    state._pushBlocked = true;
  }
  if (moveStep(p, dx, dy)) return;
  if (isPlayer) {
    // 第十八輪 A：界外不 snap（0x100382c4 直接 return）；活體擋路靜默不 snap
    // 不播 stab（0x449aba）；alt 擋路 snap 回格心。stab 觸發（第二十輪 A）：
    // 站立朝向前方格 alt!=0 即播 seq1007（0x449750），不待跨格被擋。
    if (p._blockKind === 'oob' || p._blockKind === 'live') return;
    const [ax, ay] = wpToAP(p.x, p.y);
    p.x = 64 * ax + 32 * (ay & 1); p.y = 16 * ay;
    if (!state.actionAnim && p.attackT <= 0) // 第二十一輪 A-07 alt 被擋即播 stab
      state.actionAnim = { seq: 1007, t: 1.375, dur: 1.375 };
    return;
  }
  // 第九輪：原版 AI 不滑牆（CMotionMove::GetPath 0x1003d160 被擋放棄整條路徑），
  // 移除舊貼牆滑動；snap 回 AP 格心等下次輪詢 A* 重算（界外不 snap，第十八輪 A）
  if (p._blockKind === 'oob') { if (p.astarPath) p.astarPath = null; return; }
  const [ax, ay] = wpToAP(p.x, p.y);
  p.x = 64 * ax + 32 * (ay & 1); p.y = 16 * ay;
  if (p.astarPath) p.astarPath = null;
  p.nextAstarT = performance.now() + (p.pollMs || 200); // 第二十二輪 B 重算節流
}

// ---------- 選單 ----------
// MainMenu/GameMenu.mrf 座標（C001）：x271, y133/179/227/275/321, 200x46/48/48/46/45
const MENU_RECTS = [[271,133,200,46],[271,179,200,48],[271,227,200,48],
                    [271,275,200,46],[271,321,200,45]];
const MENU_ITEMS = [
  { label: '冒險開始', btn: 'button01', bg: 'b10000', action: () => { state.screen = 'mail'; } },
  { label: '讀取進度', btn: 'button02', bg: 'b20000',
    action: () => { state.saveMode=false; state.loadReturn='menu'; state.screen='loading'; } },
  { label: '遊戲設定', btn: 'button03', bg: 'b30000',
    action: () => { state.optionReturn='menu'; state.optionSel=0; state.screen='option'; } },
  { label: '製作小組', btn: 'button04', bg: 'b40000',
    action: () => { state.teamScroll=0; state.screen='team'; } },
  { label: '離開遊戲', btn: 'button05', bg: 'b50000', action: () => { state.screen='exit'; } },
];
function menuUpdate(items, selKey, backScreen) {
  if (pressed('ArrowUp')) { state[selKey] = (state[selKey] + items.length - 1) % items.length; sfxId(1); }
  if (pressed('ArrowDown')) { state[selKey] = (state[selKey] + 1) % items.length; sfxId(1); }
  if (pressed('Enter') || pressed('Space')) { sfxId(2); items[state[selKey]].action();
    state.click = null; return; } // 第十九輪 D：同幀鍵盤/點擊/Esc 互斥
  if (state.click) {
    items.forEach((it, i) => {
      const [x,y,w,h]=MENU_RECTS[i];
      if (state.click.x>=x && state.click.x<x+w && state.click.y>=y && state.click.y<y+h) { // 第二十一輪 D-02 半開區間
        state[selKey] = i; sfxId(2); it.action(); state.click._menuActed = true;
      }
    });
    const acted = state.click; state.click = null;
    if (acted && acted._menuActed) return;
  }
  if (backScreen && pressed('Escape')) state.screen = backScreen;
}
function drawMenu(back, items, sel) {
  drawImg(ui(back), 0, 0, W, H);
  items.forEach((it, i) => {
    const [x,y]=MENU_RECTS[i];
    // 選取顆畫 bX0000-0003 動畫取代 button（C002，不再被不透明圖蓋住）
    if (i === sel) drawImg(ui(it.bg.slice(0,2)+'000'+(Math.floor(state.time*4)%4)), x, y);
    else drawImg(ui(it.btn), x, y);
  });
  // Menu/test.mrf: menu-santa 39,176 129x129, 0000-0003（C003）
  drawImg(ui('menu-santa000' + (Math.floor(state.time*4)%4)), 39, 176, 129, 129);
}

// ---------- 說明 ----------
const HELP_PAGES = [['p1'], ['p2'], ['p3'], ['p4', 'p5'], ['p6'], ['p7', 'p8']];
const HELP_RECTS = [121,168,215,261,308,354].map(y=>[305,y,166,38]);
function drawHelp() {
  if (state.helpPage !== null) {
    const pages = HELP_PAGES[state.helpPage];
    drawImg(ui(pages[Math.min(state.helpSub || 0, pages.length - 1)]), 0, 0, W, H);
    return;
  }
  drawImg(ui('Help'), 0, 0, W, H);
  // HelpMain.mrf: 305,121/168/215/261/308/354 166x38（C028）
  HELP_RECTS.forEach((r,i)=>
    drawImg(ui('H_Btn' + (i + 1) + (i === state.helpSel ? '_E' : '_D')), r[0], r[1]));
}
function helpUpdate() {
  // 第二十輪 D：各分支互斥 return，Enter/Esc/click 同幀只執行一個動作
  if (state.helpPage !== null) {
    const pages = HELP_PAGES[state.helpPage];
    const wasH = pressed('KeyH'); // 第二十一輪 D-03：先存邊緣，H 一律離開說明
    if (wasH) { state.click = null; state.helpPage=null; state.helpSub=0;
      state.screen = state.helpReturn || 'menu'; return; }
    if (pressed('Escape')) {
      state.click = null;
      if ((state.helpSub||0) > 0) state.helpSub = 0; // 子頁 Esc 回同主題第一頁（C038）
      else { state.helpPage=null; state.helpSub=0; }
      return;
    }
    // Enter 只在有第二頁時翻頁（C039，原圖 footer）；
    // r29 C-03：Space（手機 A 鈕「確定」追加）比照 Enter 翻頁
    if ((pressed('Enter') || pressed('Space')) &&
        (state.helpSub||0) < pages.length-1) {
      state.helpSub++; sfxId(2); state.click = null; return; }
    pressed('Space');
    if (state.click) { state.click = null; sfxId(2);
      if ((state.helpSub||0) < pages.length-1) state.helpSub++;
      else if ((state.helpSub||0) > 0) state.helpSub = 0;
      else { state.helpPage=null; state.helpSub=0; } }
    return;
  }
  if (pressed('Escape') || pressed('KeyH')) {
    state.click = null; state.screen = state.helpReturn || 'menu'; return; }
  if (pressed('ArrowUp')) { state.helpSel = (state.helpSel + 5) % 6; sfxId(1); }
  if (pressed('ArrowDown')) { state.helpSel = (state.helpSel + 1) % 6; sfxId(1); }
  if (pressed('Enter') || pressed('Space')) { sfxId(2);
    state.helpPage = state.helpSel; state.helpSub = 0; state.click = null; return; }
  if (state.click) {
    HELP_RECTS.forEach((r,i)=>{
      if (state.click.x>=r[0] && state.click.x<=r[0]+r[2] &&
          state.click.y>=r[1] && state.click.y<=r[1]+r[3]) {
        state.helpSel=i; state.helpPage=i; state.helpSub=0; sfxId(2); // 第十八輪 D 點擊音
      }
    });
    state.click = null;
  }
}

// ---------- 任務系統（第十四輪照原版狀態機重寫，audit_d D01-D33） ----------
// 原版 status 0未啟動/1進行中/2進行中(預設)/3完成；present 空(talk)與
// A-0101 初始 status2（0x42b076/0x42b0f0）。分派 0x437670 清單序：
// 可結案 > 可接取 > doca/docb/rdhh 特殊 > status1/2 process。
const QUEST_BY_ID = {};
D.quests.forEach(q => { QUEST_BY_ID[q.id] = q; });
function qs(id) { return state.questState[id] || 0; }
function setQs(id, v) { if (v) state.questState[id] = v; else delete state.questState[id]; }
function initQuestState() {
  state.questState = {};
  D.quests.forEach(q => { if (!q.present) setQs(q.id, 2); });
  setQs('A-0101', 2);
}
function progressIdx(code) { return PROGRESS_ORDER.indexOf(code); }
// progress（audit_a §5）：P=max(目前場景, ARRIVE 集合)，字串字典序（0x43d4d0）
function progressCode() {
  let P = (state.mapCode || '0000').slice(0, 4);
  (state.arrive || []).forEach(a => { if (a.slice(0,4) > P) P = a.slice(0,4); });
  return P;
}
function arriveAdd(code) { // 0x43d690 去重加入
  if (code && !state.arrive.includes(code)) state.arrive.push(code);
}
function objectCount(id) {
  // D09：計數涵蓋面板/背包兩陣列（0x4039a0）；inventory 為背包任務物
  let n = state.inventory[id] || 0;
  state.slots.forEach(x => { if (x === id) n++; });
  (state.backpack || []).forEach(x => { if (x === id) n++; });
  if (state.equipped === id) n++;
  if (state.disguise === id) n++;
  if (['skull','croco','bear'].includes(id)) n += (state.presentKinds&&state.presentKinds[id])||0; // 第十五輪 C：娃娃逐種計數
  if (id === 'key') n += state.keyCount || 0; // 第二十一輪 B-02
  return n;
}
function termSatisfied(terms) {
  return terms.every(t => {
    if (!t || t.trim().startsWith(';')) return true; // B-2 分號列：ReadString 0x10047fe0 跳過分號行，原版可結案（第十五輪 A-B06 更正）
    const p = t.trim().split(/\s+/);
    const P = progressCode();
    if (p[0] === 'happen') return p.length >= 3 && P >= p[1] && P <= p[2]; // 兩端皆含 0x438610
    if (p[0] === 'quest_process') return qs(p[1]) !== 0; // status!=0 0x439820
    if (p[0] === 'have_object') return p.length >= 3 && objectCount(p[1]) === (+p[2]); // 恰等 0x438b00
    if (p[0] === 'arrive') return p.length >= 2 && P > p[1]; // 嚴格大於 0x438b00
    return false; // forever/未知 term 回 0
  });
}
function getMovePos() { // r28 B G-01/G-13 GetMovePos 0x10055390：候選過濾
  // operator==（MFC42D ord817）淨效果只有 lo 角格 MP(-1,-1) 能進候選
  // （推翻 r27「3x3 隨機」敘述）；lo 格 alt>0 或最終 AP 格被活體佔據
  // （0x10055693）即回 null 不給物
  const p = state.player; const [mu, mv] = wpToMP(p.x, p.y);
  const [x, y] = mpToWP(mu - 1, mv - 1);
  if (altAtWP(x, y) > 0) return null;
  const [ax, ay] = wpToAP(x, y);
  if (liveOccupied(ax, ay, null)) return null;
  return [x, y];
}
function throwItem(id, src) {
  // D26：give_object/獎勵為場景 Throw 掉落、玩家拾取（0x44ed50），非直接入庫
  if (!ITEM_INFO[id]) return;
  const p = state.player;
  // r28 B G-05：飛行源=給物者 NPC/物件位置（0x432391），非玩家位置；
  // 無源時退玩家位置（推定明標）。落點 GetMovePos lo 角格，無合格格不給物
  const sx = src && isFinite(src.x) ? src.x : p.x;
  const sy = src && isFinite(src.y) ? src.y : p.y;
  const spot = getMovePos();
  if (!spot) { showMessage('這裡放不下' + ITEM_INFO[id].name); return; }
  const tx = spot[0], ty = spot[1];
  const flyT = Math.min(0.75, Math.hypot(tx-sx, ty-sy) / 256);
  state.drops.push({ id, x: sx, y: sy, flyT, tx, ty });
  showMessage('得到' + ITEM_INFO[id].name + '（掉在地上，靠近拾取）');
}
function applyRewards(rewards, src) {
  rewards.forEach(r => {
    const p = r.split(/\s+/);
    if (p[0] === 'give_object') { throwItem(p[1], src); sfxId(21); }
    else if (p[0] === 'disable_object' && p[1] === 'bar') state.barDisabled = true;
    else if (p[0] === 'enable_object' && p[1] === 'bar') {
      state.barDisabled = false; state.freeSlots = 3; // 0x44f40d
    }
  });
}
function finishQuest(q, src) {
  // D20/D25/D30：先獎勵後對話；title+present 皆非空無條件 rand%3 隨機一件
  // (0x44ed50)；have_object 不扣物；status=3
  if (q.title && q.present) {
    const kind = ['lure','melee','ranged'][Math.floor(Math.random()*3)];
    const it = randomFrom(areaPool(kind));
    if (it) throwItem(it.id, src || state._talkEnt);
    sfxId(16); // missonend
  }
  applyRewards(q.reward_finish, src || state._talkEnt);
  setQs(q.id, 3);
}
function acceptQuest(q, ent) {
  const speaker = ent && ent.name;
  // D19：reward_enable、SetStatus(1) 在 talk_begin 之前
  applyRewards(q.reward_enable, ent);
  setQs(q.id, 1);
  // r28 B F-09：header（title）空跳過 qLit（0x437742），intro/continue 不點亮
  if (q.title) state.qLit = true; // 接任務設 Q 圖 santa（0x437991->0x4102a0）
  if (q.title && q.present) { showMessage('接到任務：' + q.title); sfxId(21); }
  startDialog(q.talk_begin.length ? q.talk_begin : [{ q: q.present }],
              null, null, speaker, q.id);
}
function startDialog(lines, onDone, choice, speaker, questId) {
  const flat = [];
  // r27 A F-02：qN 標籤查表（GetQuestion 0x10047ab0 第一相符；answer 標籤
  // =下一 question 鍵，查無結束）。無標籤（追加句）維持順序播放
  if (lines.some(it => it.ql)) {
    let cur = lines.find(it => it.ql === 'q1') || lines[0];
    const seen = new Set();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      // r29 A-02：原版 showQuestion 0x439ad0 把 question 與全部 answer
      // 選項同屏、Space 選 answer[0]（0x42c744）跳 al 下一題；出貨每
      // item 至多 1 answer，同屏呈現 q+answer 一畫面（不再拆兩畫面）
      if (cur.q) flat.push({ text: cur.q, who: speaker || 'npc',
                             answer: cur.a || null });
      else if (cur.a) flat.push({ text: cur.a, who: 'santa' });
      if (!cur.al) break;
      cur = lines.find(it => it.ql === cur.al);
    }
  } else lines.forEach(it => {
    if (it.q) flat.push({ text: it.q, who: speaker || 'npc',
                           answer: it.a || null }); // r29 A-02 同屏
    else if (it.a) flat.push({ text: it.a, who: 'santa' });
  });
  if (!flat.length) flat.push({ text:'……', who: speaker || 'npc' });
  stickNextRepeat = performance.now() + 380; // r26 B-028 搖桿推住開對話不連發切選項
  state.dialog = { lines: flat, idx: 0, onDone: onDone || null,
                   choice: choice || null, choiceSel: 0,
                   speaker: speaker || '', questId: questId || null };
}
function endDialog(cancelled) {
  const d = state.dialog;
  state.dialog = null;
  if (!d) return;
  // r29 A-03：原版其他鍵走 endDialog 0x439d50 並觸發結案檢查
  // 0x43b0d0（推翻 r24 Q-19 取消不結案推定）；取消亦跑 questId 結案
  // 檢查（continue 條件同正常讀完），僅 onDone 回呼取消時不執行
  if (d.questId) {
    const q = QUEST_BY_ID[d.questId];
    // r26 B-110：crafted continue status2 亦認結案（正常流程 status1）
    if (q && (qs(q.id) === 1 || (qs(q.id) === 2 && q.present === 'continue')) &&
        termSatisfied(q.term_finish)) finishQuest(q);
  }
  if (!cancelled && d.onDone) d.onDone();
}
function processDialog(ent, mine) {
  const q = mine.find(x => (qs(x.id) === 1 || qs(x.id) === 2) &&
                            x.talk_process.length);
  // r24 Q-19：continue 取消後重談走 process 句，讀完仍可結案給物不死任務
  if (q) { setQs(q.id, 2); // r28 B Q-18 process 分支 SetStatus(2) 0x437d19
    startDialog(q.talk_process, null, null, ent.name,
                       q.present === 'continue' ? q.id : null); return true; }
  return false;
}
function talkTo(ent) {
  state._talkEnt = ent; // r28 G-05 give 飛行源
  sfxId(11);
  const provider = ent.name;
  if (provider === 'docb1') state.hp = 100; // D32：無論分支回滿
  const mine = D.quests.filter(q => q.provider === provider); // 清單序
  // 1) 可結案（status1/2 且 finish 滿足；continue 走對話結束檢查 D21）
  const ready = mine.find(q => (qs(q.id) === 1 || qs(q.id) === 2) &&
    q.present !== 'continue' && termSatisfied(q.term_finish));
  if (ready) {
    finishQuest(ready, ent);
    if (ready.talk_finish.length)
      startDialog(ready.talk_finish, null, null, ent.name);
    return;
  }
  // 2) 可接取（status0 且 enable 滿足，清單序；B-3 在 A 主線前不被餓死）
  const avail = mine.find(q => qs(q.id) === 0 && termSatisfied(q.term_enable));
  if (avail) { acceptQuest(avail, ent); return; }
  // 3) 特殊 NPC（doca/docb/rdhh，0x437670；gamb1 無拉霸選單 D37）
  if (provider === 'doca1' || provider === 'docb1') {
    startDialog([{ q: provider === 'doca1' ? '嗨！小公公你好，任務執行得如何？需要幫忙嗎？'
                                           : '啊！小公公，真高興見到你！近來可好？需要幫忙嗎？' }],
      null, { options: ['1.我要買道具', '2.我要聊天'],
              actions: [() => openShop(provider),
                        () => processDialog(ent, mine)] }, ent.name);
    return;
  }
  if (provider === 'rdhh1' && state.mapCode === '0000') {
    // D41/D42：A-<progress> status!=0 出發；目的地 progressCode()
    const target = progressCode();
    const mq = QUEST_BY_ID['A-' + target];
    if (mq && qs(mq.id) !== 0) { // 原版只查 status!=0（A-G11）
      startDialog([{ q: '你的裝備都整理好了嗎？若是都準備完畢，我們就可以出發了。' }], null,
        { options: ['1.好，我們啟程吧！', '2.再等會兒，我還沒準備好哪！'],
          actions: [() => {
            arriveAdd(NEXT_CHAIN[state.mapCode]); // 魯道夫呼叫點 0x43ae30
            state.screen = 'loadscreen'; state.loadDest = target; state.loadT = 1.2;
          }, () => {}] }, ent.name);
      return;
    }
  }
  // 4) process 催促/閒聊（status1/2）
  processDialog(ent, mine);
}
function drawDialog() {
  // 對話泡泡圖 npc_talk_01/santa_talk_0 在 image/ui 內（r24 F-15 刪過時註解）；
  // 說話者區分、移除非原版提示（C050）、選項可點列（C051 部分）。
  const d = state.dialog;
  if (!d) return;
  const line = d.lines[d.idx] || { text:'', who:'npc' };
  // 第十五輪 C：原版對話泡泡圖 npc_talk_01/santa_talk_0（Panel/）
  // 第十八輪 D：泡泡左右帽等比、中段延展，避免整圖非等比拉伸變形
  const bub = ui(line.who === 'santa' ? 'santa_talk_0' : 'npc_talk_01');
  // r32：泡泡寬上限 720 置中，寬螢幕不無限拉長；文字/選項同偏移
  const bw = Math.min(VW - 80, 720), bx = Math.round((VW - bw) / 2);
  d._bx = bx; d._bw = bw;
  if (bub.complete && bub.naturalWidth) {
    const bh = 112, sw = bub.naturalWidth, sh = bub.naturalHeight;
    const capS = Math.round(sw * 0.30), capD = Math.round(capS * bh / sh);
    ctx.drawImage(bub, 0, 0, capS, sh, bx, VIEW_H - 118, capD, bh);
    ctx.drawImage(bub, capS, 0, sw - capS * 2, sh, bx + capD, VIEW_H - 118, bw - capD * 2, bh);
    ctx.drawImage(bub, sw - capS, 0, capS, sh, bx + bw - capD, VIEW_H - 118, capD, bh);
  }
  ctx.fillStyle = '#4a2c14';
  // 第十三輪 N05/N06：長句縮字寬不溢出框、選項列依文字行數下移不重疊
  let fontPx = 18, lines = 0;
  do { ctx.font = fontPx + 'px "Microsoft JhengHei",sans-serif';
       lines = countWrap(line.text || '', bw - 110); fontPx--; } // r32
  while (lines + (line.answer ? 1 : 0) > 3 && fontPx >= 13); // r29 A-02 同屏 answer 佔一行
  wrapText(line.text || '', bx + 80, VIEW_H - 82, bw - 110, 22); // r32
  const last = d.idx >= d.lines.length - 1;
  // r29 A-02：answer 選項同屏呈現（showQuestion 選項列，Space 選之推進）
  if (line.answer && !(last && d.choice)) {
    // r30 R30-A10：answer 完整呈現（0x439ad0），超寬縮字級不截字
    let ansPx = 16;
    ctx.font = 'bold ' + ansPx + 'px "Microsoft JhengHei",sans-serif';
    while (ansPx > 9 && ctx.measureText(line.answer).width > bw - 160) { // r32
      ansPx--; ctx.font = 'bold ' + ansPx + 'px "Microsoft JhengHei",sans-serif'; }
    const ans = line.answer;
    const ay = VIEW_H - 82 + (lines - 1) * 22 + 28;
    ctx.fillStyle = 'rgba(255,215,106,0.45)';
    ctx.fillRect(bx + 72, ay - 19, bw - 144, 24); // r32
    ctx.fillStyle = '#7a3b00'; ctx.fillText(ans, bx + 80, ay);
  }
  if (last && d.choice) {
    ctx.font = 'bold 17px "Microsoft JhengHei",sans-serif';
    // r24 F-13：optY 依實際行數下移（舊 min 夾死299，2行台詞第二行291
    // 落在選項底色內）；選項間距24，2行時底色300-324/324-348 不壓字
    const optY = VIEW_H - 82 + (lines - 1) * 22 + 28; d._optY = optY; d._lines = lines; // r32 A-068
    d.choice.options.forEach((t, i) => {
      const y = optY + i * 24;
      ctx.fillStyle = i === (d.choiceSel||0) ? 'rgba(255,215,106,0.45)' : 'rgba(255,215,106,0.18)';
      ctx.fillRect(bx + 72, y - 19, bw - 144, 24); // r32
      ctx.fillStyle = '#7a3b00'; ctx.fillText(t, bx + 80, y);
    });
  }
}
function countWrap(text, maxW) {
  let line = '', n = 1;
  for (const ch of text.replace(/\n/g, '')) {
    if (ctx.measureText(line + ch).width > maxW) { n++; line = ch; }
    else line += ch;
  }
  return n;
}
function wrapText(text, x, y, maxW, lh) {
  let line = '', yy = y;
  for (const ch of text.replace(/\n/g, '')) {
    if (ctx.measureText(line + ch).width > maxW) { ctx.fillText(line, x, yy); line = ch; yy += lh; }
    else line += ch;
  }
  if (line) ctx.fillText(line, x, yy);
}

// ---------- 道具（面板格位已證實） ----------
function giveItem(id) {
  const info = ITEM_INFO[id];
  if (!info) return;
  if (info.kind === 'treasure') {
    if (id === 'sock') { showMessage('襪子'); }
    else { state.money += info.price; showMessage('金幣 +' + info.price); sfxId(10); }
    return true; // r27 D E-03
  }
  if (info.kind === 'upgrade') { state.keyCount++; showMessage('拿到金鑰匙'); sfxId(21); return true; }
  if (info.kind === 'quest') {
    if (['skull', 'croco', 'bear'].includes(id)) {
      state.presents++; state.presentKinds[id]=(state.presentKinds[id]||0)+1;
      showMessage('拿到禮物：' + info.name + '（禮物 ' + state.presents + '）');
    } else {
      state.inventory[id] = (state.inventory[id] || 0) + 1;
      showMessage('拿到' + info.name);
    }
    sfxId(21); return true;
  }
  const slotIdx = slotIndexOf(info);
  // 第十五輪 C：背包 900 格上限（EQUIP[8][900][6]），滿時取得失敗不遺失
  if (state.slots[slotIdx] && state.backpack.length >= 900) {
    showMessage('背包已滿'); return false;
  }
  // 面板格被佔時舊道具進背包暫存，不遺失（A230 部分：900格背包 UI 未做）
  if (state.slots[slotIdx] === id) {
    state.backpack.push(id); // 第十三輪 B135：同 id 重複取得入 900 背包不遺失
    showMessage('拿到' + info.name + '（背包）'); sfxId(21); return true;
  }
  if (state.slots[slotIdx])
    state.backpack.push(state.slots[slotIdx]);
  state.slots[slotIdx] = id;
  showMessage('拿到' + info.name + '（面板 ' + (slotIdx + 1) + '）');
  sfxId(21); return true;
}
function slotIndexOf(info){
  return info.kind==='supply'?0:info.kind==='lure'?1:
    info.kind==='feint'?(info.v1%2===1?2:3):info.kind==='melee'?4:5;
}
function refillSlot(i){
  if (state.slots[i]) return;
  const j=state.backpack.findIndex(id=>ITEM_INFO[id]&&slotIndexOf(ITEM_INFO[id])===i);
  if (j>=0) state.slots[i]=state.backpack.splice(j,1)[0];
}
// r30 R30-A08：lureSpotOk 落地重查已移除（ProcessThrow 無條件落地）
function useSlot(i) {
  // r24 C-22/P-12/P-13：攻擊/跳/施放/開關門 situation 期間擋道具使用，
  // 不再攻擊中換武器/偽裝使 pendingAttack 舊參數配新武器圖結算
  if ((state.player && state.player.attackT > 0) || state.pendingAttack ||
      (state.actionAnim && [1242, 1241, 1021, 1022].includes(state.actionAnim.seq)))
    return;
  const id = state.slots[i];
  if (!id) return;
  const info = ITEM_INFO[id];
  if (!info) return;
  if (info.kind === 'supply') {
    state.hp = Math.min(100, state.hp + info.v1);
    state.slots[i] = null; refillSlot(i);
    showMessage(info.name + '：生命回復 ' + info.v1); sfxId(22);
  } else if (info.kind === 'feint') {
    // 偽裝與武器同一狀態欄互斥（A234）
    state.equipped = null; state.equipT = 0;
    state.disguise = id;
    state.disguiseT = info.v2;
    state.slots[i] = null; refillSlot(i);
    showMessage('偽裝成' + info.name); sfxId(5);
  } else if (info.kind === 'melee' || info.kind === 'ranged') {
    state.disguise = null; state.disguiseT = 0; // 互斥（A234）
    state.equipped = id; state.equipT = info.v2; // v2=持續秒數（已證實）
    state.slots[i] = null; refillSlot(i); // 使用後消耗（A233）
    showMessage('裝備' + info.name + '（' + info.v2 + '秒），按空白鍵攻擊');
  } else if (info.kind === 'lure') {
    if (state.pendingLure) { showMessage('誘餌尚未落地'); return; } // 第二十一輪 C-03 不覆寫
    // 第二十二輪 A：cast situation14 期間不重丟（0x448932 return），
    // 舊版 pending 落地後 cast 剩0.375s 可覆寫 actionAnim
    if (state.actionAnim && state.actionAnim.seq === 1022) return;
    // 誘餌物件落地（A221）：落點為前方約2格（飛行/落點證據不足，推定明標）；
    // 怪物以自身感知半徑偵測誘餌，sfx17 為落地音
    const [fx,fy]=DIR_VEC[state.player.dir];
    // r27 B U-06/U-07：原版落點 0x42ea10 沿朝向逐格 i=1..6（每格32GP），
    // 候選 alt!=0 即停、movable 格跳過，落最遠合格格；第一格 alt!=0
    // 不丟不消耗（推翻前方64GP推定）
    const [smu, smv] = wpToMP(state.player.x, state.player.y);
    const [sx, sy] = mpToWP(smu, smv); // SnapGP 起點
    let lx = null, ly = null;
    for (let i = 1; i <= 6; i++) {
      const cx = sx + fx * 32 * i, cy = sy + fy * 32 * i;
      if (altAtWP(cx, cy) !== 0) break;
      // r28 D28-04 明標推定：movable 以中心±16GP 近似，原版
      // GetFirstMovableObj 0x100530f0 以圖像矩形包含判定
      const movable = state.ents.some(e => e.state !== 'dead' &&
        Math.abs(e.x - cx) < 16 && Math.abs(e.y - cy) < 16) ||
        state.dynPush.some(d => Math.abs(d.wp[0]-cx) < 16 && Math.abs(d.wp[1]-cy) < 16);
      if (movable) continue;
      lx = cx; ly = cy;
    }
    if (lx === null) { showMessage('這裡丟不出' + info.name); return; }
    state.slots[i] = null; refillSlot(i);
    // r29 A-07：cast seq1022 throw 事件@0.375s（0x4459eb）才 CreateObj
    // +Throw 飛行；cast 段 0.375s 誘餌尚未建立（不繪製/不入偵測候選）。
    // r30 R30-A02：Throw 384GP/s（GameUtl 0x1000d730/0x1000d9b0，
    // T=dist/32/12），飛行時長=gpDist(玩家,落點)/384
    const _flyT = gpDist(state.player, {x:lx, y:ly}) / 384;
    state.pendingLure = { t: 3/8 + _flyT, total: 3/8 + _flyT, castT: 3/8,
      flyT: _flyT, sx: state.player.x, sy: state.player.y, x: lx, y: ly, dur: info.v2, id };
    state.actionAnim = { seq:1022, t:0.75, dur:0.75 };
    // 第二十三輪 R1 回饋【使用者追加輔助、非原版規則】：落點不在任一怪物
    // 感知內（gpDist>=其 sight）或 lineFree 不通時，怪永遠不會理、誘餌又
    // 不消失，玩家看不出原因；此時提示靠近再丟。有怪在感知內且視線通
    // 維持原訊息。只改提示文字，不改丟出/偵測規則
    // r24 F-14：stun/lured 怪當下不偵測新誘餌，不計入提示
    // r28 L-12：提示比照偵測（最近件+lineFree，視線失敗不查次近）；
    // 追加提示僅供參考（poll 相位未計）
    const lureSeen = state.ents.some(e => {
      if (!e.isMonster || e.state==='dead' || e.state==='lured' || e.stunT>0) return false;
      const near = state.lures.concat([{x:lx,y:ly}])
        .filter(l=>gpDist(e,l)<e.sight).sort((a,b)=>gpDist(e,a)-gpDist(e,b))[0];
      return !!(near && lineFree(e, near)); });
    showMessage(lureSeen ? '丟出' + info.name + '引誘怪物'
      : info.name + '離怪物太遠，靠近一點再丟');
  }
}

// ---------- 商店（doca=Feint/docb=Supply area池，已證實） ----------
function shopGoods(provider) {
  // doca1=Feint、docb1=Supply，area 篩選清單（已證實）
  return areaPool(provider === 'doca1' ? 'feint' : 'supply');
}
function openShop(provider) {
  state.shop = { provider, sel: 0, goods: shopGoods(provider) };
  state.screen = 'shop';
}
function canGive(id){ const info=ITEM_INFO[id]; if(!info) return false;
  if (info.kind === 'treasure') return true; // 金幣不入容器
  if (info.kind === 'upgrade' || info.kind === 'quest') {
    // 第二十一輪 B-01：quest/upgrade 入 900 容器，總量檢查不繞過容量
    const inv = Object.values(state.inventory||{}).reduce((a,b)=>a+b,0);
    return state.backpack.length + inv + (state.presents||0) +
      (state.keyCount||0) < 900;
  }
  return !state.slots[slotIndexOf(info)] || state.backpack.length<900; }
function shopUpdate() {
  const s = state.shop;
  if (!s.goods.length) { state.shop=null; state.screen='game'; return; } // r27 D E-04
  if (pressed('ArrowUp')) { s.sel = (s.sel + s.goods.length - 1) % s.goods.length; sfxId(1); }
  if (pressed('ArrowDown')) { s.sel = (s.sel + 1) % s.goods.length; sfxId(1); }
  for (let i = 1; i <= 9; i++) // D36：數字鍵選購（0x43b010）
    if ((pressed('Digit'+i) || pressed('Numpad'+i)) && s.goods[i-1]) {
      s.sel = i - 1; pressedQueue.push('Enter');
    }
  const buy = () => { // 第十八輪 D：點擊直接購買（舊 push Enter 已過檢查只選不買）
    const it = s.goods[s.sel];
    if (it && state.money > it.price && canGive(it.id)) {
      if (giveItem(it.id) === false) { showMessage('背包已滿，無法購買'); return; }
      state.money -= it.price;
      sfxId(44);
    } else if (it && !canGive(it.id)) showMessage('背包已滿，無法購買'); // 第十九輪 C
    else showMessage('金幣不夠（需要大於價格）');
  };
  let bought = false;
  if (pressed('Enter') || pressed('Space')) { buy(); bought = true; }
  if (!bought && state.click) { // 第二十輪 D：Enter+click 同幀只買一次
    const c=state.click; state.click=null;
    if (c.x<OX+90||c.x>OX+W-90||c.y<OY+60||c.y>OY+440) { state.shop=null; state.screen='game'; return; } // r32 置中
    const i = Math.floor((c.y - OY - 150 + 17) / 34); // r32
    if (i >= 0 && i < s.goods.length) { s.sel = i; buy(); bought = true; }
  } else if (bought) state.click = null;
  if (!bought && pressed('Escape')) { state.shop = null; state.screen = 'game'; }
}
function drawShop() {
  drawGame(false); // 不透出 HUD/對話（C091）；商店版面仍近似（C053 部分）
  // r32：商店框 460x380 置中不變形，兩側場景延伸
  ctx.fillStyle = 'rgba(0,0,40,0.92)'; ctx.fillRect(OX + 90, OY + 60, W - 180, 380);
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3; ctx.strokeRect(OX + 90, OY + 60, W - 180, 380);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px "Microsoft JhengHei",sans-serif';
  ctx.fillText('你需要買甚麼東西呢？', OX + 120, OY + 105);
  ctx.font = '18px "Microsoft JhengHei",sans-serif';
  ctx.fillText('金幣 ' + state.money, OX + 460, OY + 105);
  state.shop.goods.forEach((it, i) => {
    const y = OY + 150 + i * 34; // r32
    if (y > OY + 410) return;
    // 第十三輪 S03：原版清單格式 %d.%s%3d（0x485cb4），無圖示/已持有/元/▶
    ctx.fillStyle = i === state.shop.sel ? '#ffd76a' : '#fff';
    ctx.fillText((i + 1) + '.' + it.name, OX + 150, y); // r32
    ctx.fillText(String(it.price).padStart(3, ' '), OX + 440, y); // r32
  });
  ctx.fillStyle = '#ffd76a'; ctx.font = '15px "Microsoft JhengHei",sans-serif';
  ctx.fillText('Enter 購買（金幣須大於價格）　Esc／B 離開', OX + 140, OY + 430); // r32
  if (state.messageT > 0) { ctx.font='bold 18px "Microsoft JhengHei",sans-serif';
    ctx.textAlign='center'; // 第二十輪 D：置中繪製防右溢出
    textStroke(state.message, OX + 320, OY + 455, '#ffe9a8'); ctx.textAlign='left'; } // r32
}

// ---------- 拉霸場景呈現（第十七輪 B：原版無子畫面，三輪 _cacino-01/02/03
// 場景物件 SetSpeed(10) 播幀、3000ms 三輪同時停止 rand%4 寫 status、
// 閘門靜默、獎品 Throw 飛向玩家；證據 0x42dcc2/0x445a40/0x4253e0/0x431b70） ----------
function pullSlot() {
  const s = state.slot;
  // 三閘門靜默跳出（停用/轉動中/金幣<10，免費次數亦須金幣>=10）
  if (state.barDisabled || s.spinning || state.money < 10) return;
  s.free = state.freeSlots > 0;
  if (!s.free) state.money -= 10; // 免費計數停止時才遞減（0x425621）
  // r29 B-04：拉下當下定案 finalReels 並入存檔，轉動中存讀還原同一局
  // 結果、不再停止時重抽刷三同（分佈同原版 rand%4、免費 2/3 強制三同）
  s.finalReels = [0, 1, 2].map(() => Math.floor(Math.random() * 4));
  if (s.free && Math.random() < 2 / 3)
    s.finalReels = [s.finalReels[1], s.finalReels[1], s.finalReels[1]];
  s.spinning = true; s.t = 3; s.spinT = 0; s.lever = true;
  state.actionAnim = { seq:1241, t:1.5, dur:1.5 }; // pull 動作（clos seq，推定對應）
  sfxId(45); sfxId(12);
}
function slotSceneUpdate(dt) {
  const s = state.slot;
  if (!s || !s.spinning) return;
  s.spinT += dt; s.t -= dt;
  const f = Math.floor(s.spinT * 10) % 4; // SetSpeed(10) 10fps 進幀
  s.reels = [f, f, f];
  if (s.t > 0) return;
  s.spinning = false; s.lever = false;
  // r29 B-04：停止揭示拉下時定案的 finalReels（舊存檔無此欄才現抽）
  s.reels = (Array.isArray(s.finalReels) && s.finalReels.length === 3)
    ? [...s.finalReels]
    : [0, 1, 2].map(() => Math.floor(Math.random() * 4)); // 同時停止
  s.finalReels = null;
  if (s.free) state.freeSlots = Math.max(0, state.freeSlots - 1);
  if (s.reels[0] === s.reels[1] && s.reels[1] === s.reels[2]) {
    const kinds = ['ranged', 'treasure', 'feint', 'lure'];
    const it = randomFrom(areaPool(kinds[s.reels[0]]));
    if (it) { // Throw：源 _OPcasino(3616,2576) -> 玩家附近落地
      const p = state.player; // r27 B S-08 落點 GetMovePos（0x431df9）
      const spot = getMovePos(); // r28 G-09 回 null 不給獎（0x431ccb），不 fallback 腳邊
      if (spot) state.drops.push({ id: it.id, x: 3616, y: 2576, tx: spot[0], ty: spot[1],
        flyT: Math.min(1.2, Math.hypot(spot[0]-3616, spot[1]-2576) / 1024) });
    }
  }
}

// ---------- 遊戲更新 ----------
function inputVector() {
  // 原版只有四個等角移動方向（r2 §1.3 證據）：Up/PageUp=NE、Right/PageDown=SE、
  // Down/End=SW、Left/Home=NW，優先序如列。舊版螢幕八方向（正東/正北/45度斜）
  // 與精靈朝向不一致，是「走動怪怪的」主因（第八輪）。
  let dir = -1;
  if (keys.ArrowUp || keys.PageUp || touchDir.ne) dir = 0;
  else if (keys.ArrowRight || keys.PageDown || touchDir.se) dir = 1;
  else if (keys.ArrowDown || keys.End || touchDir.sw) dir = 2;
  else if (keys.ArrowLeft || keys.Home || touchDir.nw) dir = 3;
  if (dir < 0) return null;
  const [vx, vy] = DIR_VEC[dir];
  // GP 速度 160 沿 GP 軸 -> WP 速度 160*(1,±0.5)（NE: GP(0,160)->WP(160,-80)）
  return { dx: 160 * vx, dy: 160 * vy, dir, key: 'iso' + dir };
}
// ---------- 開箱互動（第十輪，使用者回報面對箱子按方向鍵打不開） ----------
// 原版證據（靜態反組譯，work/r10/audit_box10.md）：輸入 0x42d960 轉向消耗
// 一次 80ms 輪詢；同方向才呼叫移動步 0x42d0e0，取前方一格 GetNextPos
// （32GP）以 GetFirstMovableObj（GameUtl 0x100530f0，只掃該 AP 格具名
// 物件）找物件，優先序 altitude==32 推箱 > 名稱 Left(5)="_good" /
// Left(4)="_bad" 互動（vtable+0x50=0x4476b0，不移動）> _sock > 關門。
// 互動 0x4476b0：status=0 才 SwitchController(1)，good 送 randobj 事件
// （&後綴指定內容、money 改寶物池，r3 §3.5）+音效9，bad 金幣-10（下限0）
// +音效8；已開（status!=0）不重複給物。
// 舊版「碰觸 ≤56WP px 自動開」非原版且失效：斜向接近路徑距箱心最近
// 57.2~57.7px、又被 altitude footprint 擋下 snap，永遠進不了 56px
// （第十輪修正前實測）。改為面對+方向鍵（搖桿 touchDir 同路徑）。
// 推定明標：HTML 連續移動非原版逐格 MotionMove，玩家常停在格外偏移處，
// 故除原版 exact（前方32GP 的 AP 格==箱 AP 格）外，容許 GP Chebyshev
// ≤64（2格）且按下方向為朝向箱子的主導 GP 軸時開啟；已開箱只在 exact
// 時擋下該次移動（比照原版不移動），容許範圍內不擋路。
function openBox(b) {
  if (b.used) return false;
  // 第十六輪 C：內容為 panel 道具且背包滿時不開箱、不遺失
  if (b.kind !== 'bad' && b.content && b.content !== 'money' && !canGive(b.content)) {
    showMessage('背包已滿'); return false; }
  // 第二十輪 B：隨機內容（content=null/money）先抽定，背包滿不開箱不遺失
  let drawn = null;
  if (b.kind !== 'bad' && (!b.content || b.content === 'money')) {
    drawn = randomFrom(areaPool(b.content === 'money' ? 'treasure' : 'quest'));
    if (drawn && !canGive(drawn.id)) { showMessage('背包已滿'); return false; }
  }
  b.used = true;
  if (b.kind === 'bad') { state.actionAnim = { seq:1231, t:0.9, dur:0.9 }; // 第十七輪 A surp seq1231 10fps（0x4478e1）
    const deducted = Math.min(10, state.money); // 第二十一輪 B-11 顯示實際扣額
    state.money -= deducted;
    showMessage('倒楣！金幣 -' + deducted); sfxId(8);
  } else {
    state.actionAnim = { seq:1005, t:1.5, dur:1.5 }; // 第十七輪 A happ seq1005 8fps（0x4477f1）
    sfxId(9);
    if (b.content && b.content !== 'money') giveItem(b.content);
    else if (drawn) giveItem(drawn.id);
    else { state.money += 10; showMessage('金幣 +10'); }
  }
  return true;
}
function facingBox(dir) {
  // 第十一輪放寬（推定明標，work/r11/audit_box11.md）：第十輪 cheb<=64+
  // 主導軸嚴格判定，自然操作多條失敗路徑——車道偏移>51.2 時判定窗寬
  // <一步12.8GP，輪詢點整段跳過；放開時機/短按/轉向吃輪詢亦漏。
  // 放寬：cheb<=96、朝向分量>=0.5*另一軸；前方格襪子/拉把不再否決
  // 已進範圍的箱子（原版優先序為 exact 前方格語意，容許範圍內不套用）。
  const p = state.player;
  const [vx, vy] = DIR_VEC[dir];
  const [nax, nay] = wpToAP(p.x + vx * 32, p.y + vy * 32); // 前方一格 AP
  let best = null, bestD = Infinity;
  for (const b of state.boxes) {
    const [bax, bay] = wpToAP(b.x, b.y);
    const exact = bax === nax && bay === nay;
    if (b.used) { if (exact && !best) best = { box: b, used: true, _d: 0 };
      continue; } // 第二十一輪 B-12 used exact 不遮蔽未開箱
    const [u, v] = gpVec(b.x - p.x, b.y - p.y); // u=SE軸、v=NE軸（GP）
    const toward = dir === 0 ? (v > 0 && v >= 0.5 * Math.abs(u))
      : dir === 1 ? (u > 0 && u >= 0.5 * Math.abs(v))
      : dir === 2 ? (v < 0 && -v >= 0.5 * Math.abs(u))
      : (u < 0 && -u >= 0.5 * Math.abs(v));
    if (!exact && !(toward && Math.max(Math.abs(u), Math.abs(v)) <= 96)) continue;
    const d = Math.hypot(u, v);
    if (d < bestD) { bestD = d; best = { box: b, used: false }; }
  }
  return best;
}
function nearestBoxAssist() {
  // 第十一輪追加輔助（推定/追加明標）：Space/點箱開啟最近未開箱，
  // 與 NPC/拉把/門的 Space 操作一致；範圍 cheb<=96GP，不看面向。
  const p = state.player;
  let best = null, bestD = Infinity;
  for (const b of state.boxes) {
    if (b.used) continue;
    const [u, v] = gpVec(b.x - p.x, b.y - p.y);
    if (Math.max(Math.abs(u), Math.abs(v)) > 96) continue;
    if (!lineFree(p, b)) continue; // r27 B D-05 assist 不隔牆
    const d = Math.hypot(u, v);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}
function frontObj() {
  // 第十八輪 B：原版 Space/移動步前方一格（GetNextPos 32GP）→
  // GetFirstMovableObj（GameUtl 0x100530f0）只掃該 AP 格：活物件優先，
  // 具名場景物件同格 last-wins。回傳 {kind:'live'|'lever'|'unnamed'|
  // 'casino'|'door'|'box'|'sock', ref} 或 null。
  const p = state.player;
  const [vx, vy] = DIR_VEC[p.dir];
  const [fax, fay] = wpToAP(p.x + vx * 32, p.y + vy * 32);
  for (const e of state.ents) {
    if (e.state === 'dead') continue;
    const [ex, ey] = wpToAP(e.x, e.y);
    if (ex === fax && ey === fay) return { kind: 'live', ref: e };
  }
  let best = null;
  const consider = (kind, ref) => {
    if (ref.objIdx == null || ref.objIdx < 0) return;
    const o = state.objects[ref.objIdx]; if (!o) return;
    const [ox, oy] = wpToAP(o[1], o[2]);
    if (ox === fax && oy === fay && (!best || ref.objIdx >= best.ref.objIdx))
      best = { kind, ref };
  };
  state.levers.forEach(l => consider('lever', l));
  (state.unnamedOps || []).forEach(l =>
    consider(l.name.startsWith('_OPcasino') ? 'casino' : 'unnamed', l));
  state.doors.forEach(d => consider('door', d));
  (state.plainDoors||[]).forEach(d => consider('door', d));
  state.boxes.forEach(b => consider('box', b));
  state.socks.forEach(sk => { if (!sk.done) consider('sock', sk); });
  // 第二十輪 B：推物在前方格時不穿透互動門/箱/襪（GetFirstMovableObj 回推物）
  // r24 D-09(B)：推物無條件優先（原版 altitude==32 分支在 _good/_bad 之前），
  // 不再因 objIdx 較小被同格箱/門遮蔽；live 仍在上方先回傳
  // r25 A G-03：推物判定與 pushObjectAt 統一認 footprint 格，
  // 面對箱邊格按 Space 不再穿透互動後方門/箱
  const pushO = pushObjectAt(p.x + vx * 32, p.y + vy * 32);
  if (pushO) { const dyn = pushDynOf(pushO);
    if (dyn) best = { kind: 'push',
      ref: { objIdx: dyn.objIdx, x: dyn.wp[0], y: dyn.wp[1] } }; }
  return best;
}
function spaceAssistObj() {
  // 第十九輪追加輔助（使用者截圖回報「缺少空白鍵」）：手機 A 鈕即空白鍵，
  // 但原版前方一格判定太嚴，自然站位（搖桿停位偏移）常錯格按 A 無反應。
  // 前方格無 _OP/_door 時，容許範圍 cheb<=96GP 且朝向分量>=0.5*另一軸
  // （同第十一輪開箱放寬口徑）找最近拉把/拉霸/門；背對不觸發，保留原版優先序。
  const p = state.player, dir = p.dir;
  let best = null, bestD = Infinity;
  const consider = (kind, ref) => {
    const [u, v] = gpVec(ref.x - p.x, ref.y - p.y);
    const toward = dir === 0 ? (v > 0 && v >= 0.5 * Math.abs(u))
      : dir === 1 ? (u > 0 && u >= 0.5 * Math.abs(v))
      : dir === 2 ? (v < 0 && -v >= 0.5 * Math.abs(u))
      : (u < 0 && -u >= 0.5 * Math.abs(v));
    if (!toward || Math.max(Math.abs(u), Math.abs(v)) > 96) return;
    if (!lineFree(p, ref)) return; // r27 B S-15 assist 不隔牆
    const d = Math.hypot(u, v);
    if (d < bestD) { bestD = d; best = { kind, ref }; }
  };
  state.levers.forEach(l => consider('lever', l));
  (state.unnamedOps || []).forEach(l =>
    consider(l.name.startsWith('_OPcasino') ? 'casino' : 'unnamed', l));
  state.doors.forEach(d => {
    if ((d.keyDoor || d.leverDoor) && d.opened) return; // 已開 amp 門不遮蔽 plain 門
    consider('door', d); });
  (state.plainDoors||[]).forEach(d => consider('door', d));
  return best;
}
// 原版無誘餌佔用標記（obj+0x18=z 飛行高度，r27 證實）
function resolveAttack(ranged, info, aim, offset, maxFlight) {
  const p = state.player;
  let targets;
  if (ranged && aim) {
    // r30 R30-A03 快照瞄準；r31 A04/A05/A06：飛行上限 1000ms×192=192GP
    // （step1 type0 params[1]=1000，+0x54=224 對 type0 段無效 W-36 已解），
    // 最大行程 51+192+4=247GP；無目標 aim 只定方向、同上限飛完全程；
    // 命中改 CheckHit AP 格判定（projectileHit），牆 alt>32 且!=65 擋彈，
    // 沿線先命中者為準，不以當下角度/距離重查、轉向不失效
    const hit = projectileHit(aim.fx, aim.fy, aim.x, aim.y,
      offset == null ? 51 : offset, maxFlight == null ? 192 : maxFlight,
      state.ents.filter(e => e.isMonster && e.state !== 'dead'));
    targets = hit.kind === 'ent' ? [hit.ent] : [];
  } else {
    // r28 W-02/C-03 近戰 MP 格 Chebyshev<=1（CountAttackTo 0x446d30）
    targets = state.ents.filter(e=>e.isMonster && e.state!=='dead' &&
        mpCheb(e,p)<=1 &&
        angleCos(p.dir,p,e) >= Math.cos(80*Math.PI/180))
      .sort((a,b)=>gpDist(a,p)-gpDist(b,p));
  }
  targets.forEach(target => {
    // lured 怪被打釋放 lureRef，誘餌保留在 lures 可被重新偵測
    // （r27 證實無佔用標記機制，obj+0x18=z 飛行高度）
    if (target.lureRef) { target.lureRef = null; target.lureT = 0; } // r27 U-11 誘餌保留可再偵測
    target.callTarget = null; target.callFailT = 0; // r26 A-109 被打不清舊 callTarget 會復活
    if (['abob','babd','babs'].includes(target.base)) {
      target.state = 'chase'; target.stunT = 0;
      // 第十六輪 A：BeAttacked 0x41e350 扣攻擊者金錢 10、下限0、浮字-10（哭聲 ID43 見下行）
      state.money = Math.max(0, state.money - 10);
      showMessage('-10'); sfxId(43); return; // 第十七輪 D：嬰兒哭 ID43（0x41dd55）補檔補呼叫
    }
    target.stunT = Math.max(target.stunT,
      ((target.recLo||3500) + Math.random() * ((target.recHi||6000)-(target.recLo||3500))) / 1000);
    const ms = MON_SOUND[target.base];
    // B-275：近戰 BeAttacked(attacker,1,NULL)->dizzy 圖+ms[1]；遠程 sleep+ms[3]
    if (ms) sfxId(ranged ? ms[3] : ms[1], target);
    target.state = 'stun'; target.weaponSleep = ranged;
    showMessage(ranged ? '怪物睡著了' : '怪物被打暈了');
  });
}
function updateGame(dt) {
  const p = state.player;
  // r24 B-14：attackCdT 移到卸貨/死亡/對話 early-return 之後，
  // 與 equip/disguise/pendingAttack/actionAnim/hurtT 同口徑凍結
  // LINK 逐件卸貨退款，每件 200ms（A248）
  if (state.linkExit) {
    pressedQueue.length = 0; // 第二十二輪 A：卸貨中清佇列防殘留誤丟
    state.linkExit.t -= dt;
    if (state.linkExit.t <= 0) {
      const id = state.linkExit.queue.shift();
      if (id && ITEM_INFO[id]) { state.money += ITEM_INFO[id].price; sfxId(10);
        showMessage('卸下'+ITEM_INFO[id].name+'退款 +'+ITEM_INFO[id].price); }
      state.linkExit.t = 0.2;
      if (!state.linkExit.queue.length) {
        const ok=state.linkExit.success; state.linkExit=null; finishMap(ok);
      }
    }
    return; // 卸貨中怪物停攻（D06 修正，推定）
  }
  if (p.dead) { pressedQueue.length = 0; // 第二十二輪 A 同上
    // D04/D05：死亡狀態不可操作，5秒後重載同一場景
    p.deadT -= dt;
    if (p.deadT <= 0) reloadAfterDeath();
    return;
  }
  if (state.dialog) {
    // r24 Q-21：Tab（脫偽裝鍵）不算對話「其他鍵」；修飾/功能鍵已不入佇列
    for (let i = pressedQueue.length - 1; i >= 0; i--)
      if (pressedQueue[i] === 'Tab') pressedQueue.splice(i, 1);
    dirBuffer = null; // r25 A-12 對話中不留短按 buffer
    state.ents.forEach(e => { e.seqElapsed = (e.seqElapsed||0) + dt;
      // r25 A B-07：對話中 NPC moveAnimT 遞減至 0，不再 walk 圖原地踏步
      if (e.moveAnimT > 0) e.moveAnimT = Math.max(0, e.moveAnimT - dt); });
    const d = state.dialog;
    const last = d.idx >= d.lines.length - 1;
    if (last && d.choice) {
      let pick = -1;
      if (pressed('Digit1') || pressed('Numpad1')) pick = 0;
      else if (pressed('Digit2') || pressed('Numpad2')) pick = 1;
      else if (pressed('ArrowUp') || pressed('ArrowDown'))
        d.choiceSel = 1 - (d.choiceSel || 0); // 追加操作（Q11，手機/方向鍵）
      else if (pressed('Enter') || pressed('Space')) pick = d.choiceSel || 0;
      else if (pressed('ArrowLeft') || pressed('ArrowRight')) { /* r25 Q-28 左右不取消 */ }
      else if (state.click) {
        const c=state.click; state.click=null;
        // r32 A-068：以目前視野重算泡泡幾何，resize 後第一幀不誤判
        const _bw = Math.min(VW - 80, 720), _bx = Math.round((VW - _bw) / 2);
        const _optY = VIEW_H - 82 + ((d._lines || 1) - 1) * 22 + 28;
        d.choice.options.forEach((t,i)=>{
          const y=_optY+i*24; // r24 F-13 與繪製間距同步
          if(c.x>=_bx+72&&c.x<=_bx+_bw-72&&c.y>=y-19&&c.y<=y+5) pick=i; // r32
        });
      }
      if (pick >= 0) {
        const act = d.choice.actions[pick];
        state.dialog = null;
        if (act) act();
        // r26 B-019：聊天接新對話 dialog 布林前後皆 true，frame 末閘門
        // 不武裝；act 後直接武裝，長按 Enter/Space 不取消/跳句新對話
        armConfirmGate(); stickNextRepeat = performance.now() + 380;
      } else if (pressedQueue.length) { // A-I05 其他鍵取消對話（0x43b042）
        pressedQueue.length = 0; endDialog(true); // r29 A-03 取消亦結案檢查
      }
      return;
    }
    // D64：Space 推進、其他鍵結束對話（觸發結案檢查）；點擊推進為追加
    if (pressed('Space') || state.click) {
      state.click = null;
      d.idx++;
      // r26 B-027：推進到 choice 末句時重置搖桿連發，推住不立即切選項
      if (d.choice && d.idx >= d.lines.length - 1)
        stickNextRepeat = performance.now() + 380;
      if (d.idx >= d.lines.length) endDialog();
    } else if (pressedQueue.length) {
      pressedQueue.length = 0;
      endDialog(true); // r29 A-03 其他鍵取消亦結案檢查
    }
    return;
  }
  if (state.attackCdT>0) state.attackCdT-=dt; // r24 B-14 見上方凍結口徑
  if (state.pushSfxT>0) state.pushSfxT-=dt; // r25 A A-21 同凍結口徑
  if (pressed('KeyH')) { state.helpReturn='game'; state.screen='help';
    state.helpPage=null; state.helpSub=0; return; }
  if (pressed('Escape')) { openGameMenu(); return; }
  if (pressed('KeyQ')) { state.qLit=false; state.screen='quest'; return; } // r28 F-17 開任務面板清 qLit（0x42cba6）
  // r26 A-013/B-087：inLinkNow 判定提前至 click/Tab/移動/拾取之前；
  // 出生/讀檔在 LINK 內首幀交下方卸貨結算，不先開箱/脫偽裝/走出/拾取
  const inLinkNow = state.mapCode !== '0000' && state.map && state.map.areas &&
    state.map.areas.LINK && (() => { const [x1,x2,y1,y2] = state.map.areas.LINK;
      const gx = p.x/2 + p.y, gy = p.x/2 - p.y;
      return gx >= x1 && gx <= x2 && gy >= y1 && gy <= y2; })();
  if (state.click) { // 面板 q 按鈕 133,VIEW_H+71 46x47（C070）
    const c=state.click; state.click=null;
    if (c.x>=OX+133&&c.x<=OX+179&&c.y>=VIEW_H+71&&c.y<=VIEW_H+118) { // r32 面板置中
      state.qLit=false; state.screen='quest'; return; // r28 F-17
    }
    // 第十一輪追加：點箱子開啟（範圍內），與 Space 輔助同路徑（推定明標）
    // 第二十一輪 B-13：點中箱取最近點擊件，本身在 assist 範圍即可開
    // r25 B D-34：點箱限定遊戲視窗內（c.y<VIEW_H），點面板/HUD 不開箱
    // r32：面板兩側延伸場景可點箱，面板本體（OX..OX+640, VIEW_H..VH）不點
    const clickBox = (c.y < VIEW_H || c.x < OX || c.x > OX + W) ? state.boxes.filter(b => !b.used &&
      Math.abs(b.x - state.cam.x - c.x) < 60 && Math.abs(b.y - state.cam.y - 30 - c.y) < 60)
      .sort((a,b)=>Math.hypot(a.x-state.cam.x-c.x,a.y-state.cam.y-30-c.y)-
                   Math.hypot(b.x-state.cam.x-c.x,b.y-state.cam.y-30-c.y))[0] : null;
    // r25 B D-05：點箱加 attack/pending/actionAnim gate（同 useSlot 清單），
    // 不在攻擊/開關門動畫中覆寫 actionAnim
    if (clickBox && !inLinkNow && !(p.attackT > 0) && !state.pendingAttack &&
        !(state.actionAnim && [1242,1241,1021,1022].includes(state.actionAnim.seq))) {
      const [u,v]=gpVec(clickBox.x-state.player.x, clickBox.y-state.player.y);
      if (Math.max(Math.abs(u),Math.abs(v)) <= 96 && lineFree(p, clickBox)) { openBox(clickBox); return; } } // r28 C-10 點箱不隔牆
  }
  for (let i = 1; i <= 6; i++)
    if (!inLinkNow && (pressed('Digit'+i) || pressed('Numpad'+i))) {
      if (state.mapCode === '0000' && i > 1) continue; // D63 小鎮僅1可用
      useSlot(i-1);
    }
  if (!inLinkNow && pressed('Tab') && state.disguise) { // r26 A-013 偽裝入卸貨退款
    state.disguise = null; state.disguiseT = 0; showMessage('解除偽裝'); sfxId(5);
  }
  if (state.disguiseT > 0) {
    state.disguiseT -= dt;
    if (state.disguiseT <= 0) { state.disguise = null; showMessage('偽裝效果結束'); sfxId(5); }
  }
  p.tiptoe = !state.disguise && // 第二十一輪 A-08 偽裝時躡腳旗標不另計（situation 單值）
    !!(keys.ShiftLeft || keys.ShiftRight || keys.AltLeft || keys.AltRight || touchTiptoe);
  // 80ms 輸入輪詢閘門 + 轉向消耗一次輪詢（已證實）。第八輪：累積真實 dt
  // 逐閘門補步（低幀率手機/FB 不再慢動作走不動），每幀最多補 5 步。
  state.inputGateT -= dt;
  let v = inputVector();
  // 第十八輪 A：移動 gate 0x449920 擋 situation {3攻擊,7open,8clos,9jump,
  // 14cast}，期間不可移動/轉向；happ/surp/stab 不設 situation 不擋。
  if (p.attackT > 0 || (state.actionAnim &&
      [1242, 1241, 1021, 1022].includes(state.actionAnim.seq))) { v = null;
    dirBuffer = null; } // r25 A-12 gate 期間清 buffer
  if (inLinkNow) { v = null; dirBuffer = null; } // r26 B-087 LINK 內首幀不走出卸貨區
  let buffered = false;
  if (!v && dirBuffer && performance.now() - dirBuffer.t < 350 && state.inputGateT <= 0 &&
      !(p.attackT > 0 || (state.actionAnim && [1242,1241,1021,1022].includes(state.actionAnim.seq)))) {
    const dir = dirBuffer.dir; const again = dirBuffer.again; dirBuffer = null; buffered = true;
    const [vx, vy] = DIR_VEC[dir];
    v = { dx: 160 * vx, dy: 160 * vy, dir, key: 'iso' + dir, again };
  }
  p.moving = false; p.movingRaw = false; // 第二十一輪 A-06 每幀重置，僅實際位移設 true
  let guard = 0;
  while (v && !p.dead && state.inputGateT <= 0 && guard++ < 5) {
    state.inputGateT += 0.08;
    const nd = v.dir;
    if (nd !== p.dir) {
      p.dir = nd; // 只轉向不移動（已證實）
      // r26 A-006：轉向清除 stab 1007，停步後不復播、感知不以 stab 判定
      if (state.actionAnim && state.actionAnim.seq === 1007) state.actionAnim = null;
      // 第十一輪：短按補步只轉向就耗掉，玩家以為按了沒反應；再補一步
      // 讓短按朝箱鍵能走到開箱檢查（推定放寬，搖桿短推同路徑）。
      if (buffered && !v.again) dirBuffer = { dir: nd, t: performance.now(), again: true };
    } else {
      p.dir = nd;
      let scale = p.tiptoe ? 0.525 : 1; // 躡腳 84/160（已證實）
      if (state.disguise) scale = ({stree:.2,snow:.2,wbox:.167,paint:.225,scare:.167,dino:.231})[state.disguise] || .2;
      else if (state.equipped && ITEM_INFO[state.equipped] && ITEM_INFO[state.equipped].v1 === 5)
        // 第十七輪 A：熊偶 baru f5/dur=93.3GP/s；r24 A-10 取 min，
        // 躡腳 84GP/s 不被武器速蓋過加速
        scale = Math.min(scale, 93.3 / 160);
      // 第二十輪 A/B：probe 與 tryMove 統一前方32GP點；躡腳不可推箱；
      // 移動中 situation1 不可起始推箱（接近不降速，停步後才起始）
      const [pvx, pvy] = DIR_VEC[nd];
      const pushProbe = !p.tiptoe &&
        (state.pushing || !(p.moveAnimT > 0)) &&
        !!pushObjectAt(p.x + pvx * 32, p.y + pvy * 32);
      if (pushProbe) scale = Math.min(scale, 18 / 160); // 推箱 18GP/s（A210）
      state.pushing = pushProbe;
      // 開箱（第十輪）：已面對該方向才檢查（轉向輪詢不開箱，比照原版）；
      // 推箱優先於開箱（原版 altitude==32 分支在 _good/_bad 之前）。
      // 鍵盤方向鍵與手機搖桿（touchDir）都經 inputVector 走同一路徑。
      // 第十九輪 B：exact 前方襪優先於追加放寬開箱（sock-box 近鄰 30 對）
      const foExact = state.pushing ? null : frontObj();
      const fb = (state.pushing || (foExact &&
        ['sock','push','live'].includes(foExact.kind))) ? null : facingBox(nd);
      // 第十八輪 B：_sock 移動步前方格觸發（0x42d33a），有禮物才 interact，
      // 無禮物不移動不觸發；舊面對 cheb<=64 自動觸發移除。
      const foSock = (!fb && !state.pushing) ? foExact : null;
      if (fb) {
        if (!fb.used) openBox(fb.box); // 已開箱 exact 時只擋移動不重複給物
        state.pushing = false;
      } else if (foSock && foSock.kind === 'sock') {
        if (state.presents > 0 && !state.pendingSock) {
          state.actionAnim = { seq:1021, t:0.833, dur:0.833 }; // jump put@0.5s
          state.pendingSock = { t: 0.5, sock: foSock.ref };
        }
        state.pushing = false;
      } else {
        const ox = p.x, oy = p.y;
        tryMove(p, v.dx * scale * 0.08, v.dy * scale * 0.08, true);
        if (state._pushBlocked) { state.pushing = false; state._pushBlocked = false; }
        if (p.x !== ox || p.y !== oy) {
          // r26 A-006：實際移動清除 stab 1007（同轉向）
          if (state.actionAnim && state.actionAnim.seq === 1007) state.actionAnim = null;
          p.moving = true; p.movingRaw = true; // 第二十輪 A 感知用真實位移
          p.moveAnimT = 0.12; // 第九輪：移動狀態跨幀保持（見下）
          // 第十一輪掃掠補查（推定放寬）：移動後再查一次，治判定窗跳過/
          // 放開剛進範圍無下一次輪詢（audit_box11 路徑1/2）。
          if (!state.pushing) { const fb2 = facingBox(nd); if (fb2 && !fb2.used) openBox(fb2.box); }
        }
      }
    }
    state.lastDirKey = v.key;
    if (buffered) break;
  }
  if (!v) { state.lastDirKey = null; state.pushing = false; p.movingRaw = false;
    state.inputGateT = Math.max(state.inputGateT, 0); } // B-036
  // 第九輪根因修正（使用者回報「移動的時候人物不會變換圖片動作」）：
  // 舊版 p.moving 只在 80ms 輪詢閘門步進的那一幀為 true，60fps 下約 4/5 幀
  // 為 false 而繪製站立 staa，runa 幀又只在閘門推進，看起來定格滑行。
  // 改：實際位移後 moveAnimT 保持 0.12 秒跨幀，動畫幀以真實 dt 連續推進
  // （runa seq1011 10fps、躡腳 walk seq1014 12fps，ASG 證據）。
  if (p.moveAnimT > 0) {
    p.moveAnimT -= dt;
    p.moving = true;
    // 第二十三輪（audit_e §1.5）：moveElapsed 每幀無條件以真實 dt 推進
    // （第九/十七輪原設計）；第二十一輪 A-09 誤把 elapsed 一併綁
    // movingRaw，60Hz 下動畫時鐘只剩 20.8%＝滑行。步聲判定才留
    // movingRaw 閘門，保留 A-09「停步尾巴不響步聲」意圖
    const prev = p.moveElapsed || 0;
    p.moveElapsed = prev + dt;
    if (p.movingRaw) {
      // 第十七輪 A：步聲對齊 seq sound tick（runa@1,5/10s、walk@2,7/12s）
      const dur = p.tiptoe ? 10/12 : 0.8;
      const ticks = p.tiptoe ? [2/12, 7/12] : [0.1, 0.5];
      ticks.forEach(tk => { // 第二十輪 A：逐 tick 週期變化判定，wrap 邊界不雙響
        if (Math.floor((prev - tk) / dur) !== Math.floor((p.moveElapsed - tk) / dur))
          sfxId(p.tiptoe ? 4 : 3);
      });
    }
    p.standElapsed = 0;
  } else { p.moveElapsed = 0;
    if (!(p.attackT > 0) && !state.actionAnim && !(state.hurtT > 0))
      p.standElapsed = (p.standElapsed || 0) + dt; } // 第二十輪 A
  p.pushElapsed = state.pushing ? (p.pushElapsed || 0) + dt : 0;
  if (state.inputGateT < -0.4) state.inputGateT = -0.4; // 防切分頁後暴衝
  if (p.attackT > 0) p.attackT -= dt;
  // r25 A C-05 到期結算在 Space 攻擊段前；r26 A-059 equipT 改牆鐘遞減
  // （推定：v2=持續秒數，連攻不再把 14 秒武器延至數百秒；攻擊圖以
  // attackVis 快照保圖，pending 已有 info 快照）
  if (state.equipT > 0) {
    state.equipT -= dt;
    if (state.equipT <= 0 && state.equipped) { state.equipped = null; showMessage('武器效果結束'); }
  }
  if (state.actionAnim) { state.actionAnim.t -= dt;
    if (state.actionAnim.t <= 0) state.actionAnim = null; }
  if (state.pendingLure) { state.pendingLure.t -= dt;
    if (state.pendingLure.t <= 0) { const pl = state.pendingLure; state.pendingLure = null;
      // r30 R30-A08：ProcessThrow 到期無條件 MoveObj 至定案落點
      // （GameUtl 0x1000dadb-0x1000db09），不重查/搬移/退還；
      // alt byte 格覆寫照原版語意（落點格不另寫高，誘餌非阻擋物）
      state.lures.push({ x: pl.x, y: pl.y, t: pl.dur, id: pl.id }); sfxId(17); } }
  if (state.pendingSock) { state.pendingSock.t -= dt;
    if (state.pendingSock.t <= 0) { const ps = state.pendingSock; state.pendingSock = null;
      const sk = ps.sock;
      if (!sk.done && state.presents > 0) {
        sk.done = true; clearSockAlt(sk); state.presents--; state.socksDone++; state.money += 100;
        const dollKind = (SCENE_ITEM[state.mapCode.slice(0,2)]||{}).doll; // 第二十一輪 B-10 本區娃娃優先扣
        for (const k of [dollKind,'skull','croco','bear'])
          if (k && state.presentKinds[k]>0) { state.presentKinds[k]--; break; }
        showMessage('把禮物放進襪子（' + state.socksDone + '/' + state.socksTotal + '）金幣+100');
        sfxId(16);
      } } }
  slotSceneUpdate(dt); // 第十七輪 B：拉霸場景計時與畫面狀態解耦
  if (state.hurtT > 0) state.hurtT -= dt;
  if (state.hintFx) { state.hintFx.t -= dt; if (state.hintFx.t<=0) state.hintFx=null; }
  // 第十五輪 B-150：攻擊命中延遲至 ATTACK 事件幀再判定
  if (state.pendingAttack) {
    state.pendingAttack.t -= dt;
    if (state.pendingAttack.t <= 0) {
      const pa = state.pendingAttack; state.pendingAttack = null;
      resolveAttack(pa.ranged, pa.info, pa.aim, pa.offset, pa.maxFlight); // r30 快照；r31 AP 格結算
    }
  }
  // 第十八輪 B Space 分派大改（0x42d960/0x42dc60/0x42ddc6、latch +0x2660）：
  // 原版按住輪詢+latch，前方一格單一物件三分支 _OP(casino/拉把)>_door>攻擊；
  // Enter 非場景互動鍵移除；NPC 對話為 keydown Space+場景0000+96GP 最近
  // （0x42c799）獨立路徑；Space/點箱輔助開箱為使用者追加，插攻擊前保留明標。
  const spacePressed = pressed('Space');
  // 短按邊緣亦算按住一幀（慢幀/FB 下 keys.Space 可能在幀間放開被漏檢）
  // r25 B R-08~R-10/S-10/R-12：切換後未放開的 held、LINK 內首幀不觸發
  const spaceHeld = (keys.Space || spacePressed) && !confirmGate.Space && !inLinkNow;
  if (!spaceHeld) state.spaceLatch = false;
  // r25 B Q-31/D-35：攻擊/pending/開關門/跳/施放期間 Space 不開對話、
  // 不拉把/開門/拉霸/輔助開箱（同 useSlot gate 清單，推定統一）
  const spaceBusy = p.attackT > 0 || !!state.pendingAttack ||
    (state.actionAnim && [1242,1241,1021,1022].includes(state.actionAnim.seq));
  let npcTalked = false;
  if (spacePressed && !spaceBusy && !inLinkNow && state.mapCode === '0000') {
    const npc = state.ents.filter(e => !e.isMonster && gpDist(e, p) <= 96)
      .sort((a,b)=>gpDist(a,p)-gpDist(b,p))[0];
    if (npc) { talkTo(npc); npcTalked = true;
      // r25 A E-17：NPC 互動消耗本次 Space（含無對話可開），
      // 續按不落攻擊段；放開後才接受下一次
      // r26 A-137：不直接 return，該幀拾取/LINK/updateEnts/死亡判定照跑
      armConfirmGate(); state.spaceLatch = true; }
  }
  let spaceHandled = npcTalked;
  // 第二十二輪 B：jump/cast gate 期間 Space 不覆寫 actionAnim（pending 不遠距完成）
  if (spaceHeld && spaceBusy) spaceHandled = true; // r25 D-35 擴及攻擊/開關門
  if (spaceHeld && !spaceHandled) {
    let fo = frontObj();
    if (!fo) fo = spaceAssistObj(); // 第二十輪 B：exact 前方有物件（襪/箱/live/推物）assist 不搶
    if (fo && (fo.kind === 'lever' || fo.kind === 'unnamed' || fo.kind === 'casino')) {
      if (!state.spaceLatch) {
        state.spaceLatch = true;
        if (fo.kind === 'casino') pullSlot(); // 三閘門靜默，吞鍵不落攻擊
        else if (fo.kind === 'unnamed') {
          fo.ref.on = !fo.ref.on; // 只切 frame+Sound12（0x445c34），無門
          state.actionAnim = { seq: fo.ref.on?1242:1241, t:1.5, dur:1.5 };
          sfxId(12);
        } else {
          const lever = fo.ref;
          lever.on = !lever.on;
          lever.targets.forEach(dr=>{
            dr.opened = !dr.opened;
            if (dr.opened) clearDoorAlt(dr); else restoreDoorAlt(dr);
          });
          state.actionAnim = { seq: lever.on?1242:1241, t:1.5, dur:1.5 };
          showMessage(lever.targets.some(dr=>dr.opened) ? // 第二十一輪 B-07 共享門以實際門狀態判
            '拉動拉把，門開了' : '拉動拉把，門關上了');
          sfxId(12);
        }
      }
      spaceHandled = true; // latch 擋下不落攻擊（0x42e054）；第十九輪改旗標不 return 凍結全場
    }
    if (fo && fo.kind === 'door') {
      const door = fo.ref;
      const isAmp = door.keyDoor || door.leverDoor;
      if (!(isAmp && door.opened)) { // 已開 & 門落攻擊（0x42dfe6）
        if (!state.spaceLatch) {
          state.spaceLatch = true;
          if (door.keyDoor && !door.opened) {
            if (state.keyCount > 0) {
              state.keyCount--; door.opened = true; clearDoorAlt(door);
              showMessage('用金鑰匙打開了門'); sfxId(13);
              saveCheckpoint();
            } else { showMessage('這是鑰匙門，需要金鑰匙'); sfxId(18); state.hintFx={img:'hint-key',t:2.5}; }
          } else if (door.leverDoor) {
            showMessage('這道門要由拉把開啟'); sfxId(18); state.hintFx={img:'hint-bar',t:2.5};
          } else if (door.opened) {
            door.opened = false; restoreDoorAlt(door); showMessage('關上了門'); sfxId(11);
            state.actionAnim = { seq:1241, t:1.5, dur:1.5 };
          } else {
            door.opened = true; clearDoorAlt(door); showMessage('打開了門'); sfxId(11);
            state.actionAnim = { seq:1242, t:1.5, dur:1.5 };
          }
        }
        spaceHandled = true; // latch 擋下不提示不攻擊（0x42e044）
      }
    }
    // 追加輔助（明標）：新按壓開最近未開箱（cheb<=96），前方 _OP/_door 已優先
    if (!spaceHandled && spacePressed && !fo) { // 第二十一輪 B-08 exact 前方有物件不隔物開箱
      const assistBox = nearestBoxAssist();
      if (assistBox) { openBox(assistBox); spaceHandled = true; }
    }
    // 攻擊不受 latch 擋：按住連攻，冷卻在攻擊段（0x446380）
    if (!spaceHandled && state.equipped && state.attackCdT<=0) {
      const info = ITEM_INFO[state.equipped];
      const wv = WEAPON_VIS[info.v1] || {dur:0.875};
      state.attackVis = wv; // r26 A-059 裝備快照（equipT 牆鐘到期保圖）
      state.attackCdT = wv.dur; p.attackT = wv.dur; p.attackDur = wv.dur;
      const ranged = info.kind === 'ranged';
      if (ranged) sfxId(15);
      else { if (info.v1 === 3) sfxId(20); sfxId(6); }
      // r30 遠程彈速 192GP/s（SleepBul tail2=192）；r31 A02/A03/A04/A05：
      // 索敵 GetUnhurtLiveObj 0x10054bc0 只查半徑256GP/mask/lineFree/
      // situation!=2（stun 排除），無角度80°、無>64GP下限（0x446380）；
      // 起點前移51GP（Fire 0x10024dd0 CountPos tail3=51），延遲以
      // CheckHit 探測 travel/192（約 max(0,dist-51)/192，AP 格進入略早）；
      // 飛行上限192GP（1000ms），無目標朝前方64GP定方向飛完全程
      let _flyDelay = 0, _aim = null;
      if (ranged) {
        const _tgt = state.ents.filter(e => e.isMonster && e.state !== 'dead' &&
            !(e.stunT > 0) && gpDist(e, p) <= 8 * CELL &&
            lineFree(p, e, 32))
          .sort((a, b) => gpDist(a, p) - gpDist(b, p))[0];
        const [fvx, fvy] = DIR_VEC[p.dir];
        _aim = _tgt ? { fx: p.x, fy: p.y, x: _tgt.x, y: _tgt.y }
                    : { fx: p.x, fy: p.y, x: p.x + fvx * 64, y: p.y + fvy * 64 };
        _flyDelay = projectileHit(_aim.fx, _aim.fy, _aim.x, _aim.y, 51, 192,
          state.ents.filter(e => e.isMonster && e.state !== 'dead')).travel / 192;
      }
      state.pendingAttack = { t: (wv.atkT || 3/8) + _flyDelay, ranged, info,
        aim: _aim, offset: 51, maxFlight: 192 };
    }
  }
  // 拾取 MCF 物品（容許約 1 格）
  const scene = SCENE_ITEM[state.mapCode.slice(0, 2)] || SCENE_ITEM['01'];
  if (!inLinkNow) state.items.forEach((it, idx) => { // r26 B-087 LINK 首幀不先拾取
    if (it.taken || gpDist(it, p) > 1.25 * CELL) return; // GP 度量（C0568）
    const mm = it.name.match(/^(fein|supp|trea|lure|we01|we02|upgr|qu01|ure)/);
    if (!mm) return;
    const cat = mm[1];
    const kindOf = { supp:'supply', lure:'lure', ure:'lure', we01:'melee',
                     we02:'ranged', fein:'feint', trea:'treasure' }; // =drawnKindOf 對照
    // 第十七輪 D：先抽定道具再 canGive 檢查（fein 奇/偶槽抽到佔槽件遺失修正）
    let drawn = null;
    if (['supp','lure','ure','we01','we02','fein','trea'].includes(cat)) { // 第十八輪 C 地面trea137件補給物
      // 第十九輪 C：身分首次接近時定案並保存，不逐幀重抽（原版 randobj 載圖定身分近似）
      if (!it.drawnId) { const r = randomFrom(areaPool(kindOf[cat])); it.drawnId = r && r.id; }
      drawn = it.drawnId ? ITEM_INFO[it.drawnId] : null;
      if (!drawn || !canGive(it.drawnId)) return;
      drawn = { id: it.drawnId };
    }
    // 第二十二輪 C：qu01/upgr 先 canGive，滿900不 taken 不超收
    if (cat === 'upgr' && !canGive('key')) return;
    if (cat === 'qu01') { const qid=(it.name.split('&')[1]||'').replace(/\d+$/,'');
      if (qid && ITEM_INFO[qid] && !canGive(qid)) return; }
    it.taken = true;
    // 無 & 後綴從 area 池隨機（已證實，非交替/固定）
    if (cat === 'upgr') giveItem('key');
    else if (cat === 'qu01') {
      const id = (it.name.split('&')[1] || '').replace(/\d+$/, '');
      if (id && ITEM_INFO[id]) giveItem(id);
    } else if (drawn) giveItem(drawn.id);
  });
  // Throw 掉落拾取（D26）；r26 B-087 LINK 首幀不拾取（飛行照常結算下方 LINK）
  state.drops = (state.drops || []).filter(dr => {
    if (inLinkNow && !(dr.flyT > 0)) return true;
    if (dr.flyT > 0) { // 第十七輪 B：Throw 飛行插值（時長推定），落地才可拾取
      dr.flyT -= dt;
      const k = Math.min(1, dt / Math.max(0.01, dr.flyT + dt));
      dr.x += (dr.tx - dr.x) * k; dr.y += (dr.ty - dr.y) * k;
      return true;
    }
    if (gpDist(dr, p) <= 1.25 * CELL) {
      if (!canGive(dr.id)) { if (state.messageT<=0) showMessage('背包已滿'); return true; } // 第十九輪 C 訊息節流
      giveItem(dr.id); return false; }
    return true;
  });
  // 襪子放禮物改移動步前方格觸發（第十八輪 B，見移動段 foSock）
  // LINK 出口：第九輪改 GP 矩形包含判定（GetArea 0x426e66，audit_c C23），
  // 取代舊中心距離≤64；逐件卸貨退款、偽裝清除
  const m = state.map;
  // 第二十二輪 C：pendingSock 先結算再判 LINK（放襪0.5s內踏入不漏計）
  if (state.pendingSock && state.mapCode !== '0000' && m.areas && m.areas.LINK) {
    const [lx1,lx2,ly1,ly2] = m.areas.LINK;
    const lgx = p.x/2 + p.y, lgy = p.x/2 - p.y;
    if (lgx >= lx1 && lgx <= lx2 && lgy >= ly1 && lgy <= ly2) {
      const ps = state.pendingSock; state.pendingSock = null;
      const sk = ps.sock;
      if (!sk.done && state.presents > 0) {
        sk.done = true; clearSockAlt(sk); state.presents--; state.socksDone++; state.money += 100;
        const dollKind = (SCENE_ITEM[state.mapCode.slice(0,2)]||{}).doll;
        for (const k of [dollKind,'skull','croco','bear'])
          if (k && state.presentKinds[k]>0) { state.presentKinds[k]--; break; }
        showMessage('把禮物放進襪子（' + state.socksDone + '/' + state.socksTotal + '）金幣+100'); // r27 D E-07
        sfxId(16);
      }
    }
  }
  if (state.mapCode !== '0000' && !state.finished && m.areas && m.areas.LINK) {
    const [x1,x2,y1,y2] = m.areas.LINK;
    const gx = p.x/2 + p.y, gy = p.x/2 - p.y; // WP->GP
    if (gx >= x1 && gx <= x2 && gy >= y1 && gy <= y2) {
      arriveAdd(NEXT_CHAIN[state.mapCode]); // LINK 呼叫點 0x426efe
      const queue=state.slots.filter(Boolean);
      // 第十輪 C0581：裝備中武器/偽裝/背包一併卸貨退款，不直接清除
      if (state.equipped) queue.push(state.equipped); // 第十五輪：同 id 逐件退款不去重
      if (state.disguise) queue.push(state.disguise);
      (state.backpack||[]).forEach(id=>queue.push(id)); state.backpack=[];
      state.slots=[null,null,null,null,null,null];
      state.equipped=null; state.equipT=0;
      state.disguise=null; state.disguiseT=0;
      if (queue.length) { state.linkExit={queue,t:0,success:state.socksDone>0}; return; }
      finishMap(state.socksDone > 0);
      return;
    }
  }
  // 第二十二輪 A：誘餌未被偵測不先到期（原版 follow 偵測起算 v2、
  // 到期 DelObj 0x419a4d）；舊版落地起算7秒消失使骨頭常沒反應。
  // 誘餌由跟隨怪 lureT 到期時移除（updateEnts），未偵測不先到期。
  // 第二十二輪 B：怪物子步（dt clamp0.25 單步40GP 可跨牆），每步<=0.05s
  { let remain = dt; while (remain > 0) { const step = Math.min(remain, 0.05);
      updateEnts(step); remain -= step; } }
  updateStateMusic(dt);
  if (state.cheat && state.cheat.infiniteLife && state.hp < 1) state.hp = 1; // r31 追加生命無限不歸零
  if (state.hp <= 0 && !p.dead) { state.hp = 0; p.dead = true; p.deadT = 5.0; sfxId(19); } // 5000ms 0x4257e0
}
function inActionRect(e, pt) {
  // r29 A-04/A-05：原版 action rect 膨脹 sight(GP)（InflateRect
  // 0x418fba-419047 追擊放棄、0x418211-418285 偵測前過濾）；ranges
  // 菱形四角（WP）轉 GP rect、膨脹 e.sight，玩家 GP 點在外即無目標。
  // ranges 與 action rect 對應為推定（MCF 欄位來源未定位，r29 M-37）
  if (!e.ranges || !e.ranges.length) return true;
  const gx = pt.x / 2 + pt.y, gy = pt.x / 2 - pt.y;
  return e.ranges.some(quad => {
    let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
    quad.forEach(([x, y]) => { const u = x / 2 + y, v = x / 2 - y;
      mnx = Math.min(mnx, u); mxx = Math.max(mxx, u);
      mny = Math.min(mny, v); mxy = Math.max(mxy, v); });
    return gx >= mnx - e.sight && gx < mxx + e.sight &&
           gy >= mny - e.sight && gy < mxy + e.sight;
  });
}
function canDetect(e, dt = 0) {
  // 第二十輪 A 感知照原版 situation 單值分派重寫（0x418150）：
  // GetAngle 0x10066960 為 acos 半角，站立/躡腳/偽裝奇數移動門檻 90°
  // （舊 cos45 錐寬一半、側面45-90°漏偵測），stab situation13 門檻45°；
  // busy（攻擊/推箱/受傷/open/clos/jump/cast）先於躡腳旗標不查角；
  // 偽裝站立不暴露、移動偶數不暴露奇數查90、偽裝+stab 查45；
  // 睡眠安靜=situation0/4/13 或偽裝（busy 吵醒，含躡腳鍵+busy）。
  const p = state.player;
  if (!inActionRect(e, p)) { e.wakeT = 0; return false; } // r29 A-05 偵測前 rect+sight 過濾
  if (gpDist(e,p) > e.sight) { e.wakeT = 0; return false; }
  if (!lineFree(e, p, 60)) { e.wakeT = 0; return false; }
  const disguised = !!state.disguise;
  const dInfo = disguised ? ITEM_INFO[state.disguise] : null;
  const busy = p.attackT > 0 || state.pushing || state.hurtT > 0 ||
    (state.actionAnim && [1022,1021,1242,1241].includes(state.actionAnim.seq));
  // r25 A 根因1 A-03/A-04/D-03：感知改連續移動狀態 p.moving
  // （moveAnimT 跨幀保持），movingRaw 只留步聲閘門；舊版 movingRaw
  // 僅 80ms 閘門幀為 true，睡眠吵醒/背後偵測相位相依幾乎不成立
  const stab = !busy && state.actionAnim && state.actionAnim.seq === 1007 &&
    !p.moving;
  const cos = angleCos8(e.dir8, e, p);
  if (e.state === 'sleep') {
    if (disguised || stab || (!busy && (p.tiptoe || !p.moving))) { // r29 A-01 睡眠偽裝無條件安靜（0x418344-4183b5，推翻 r28 M-09）
      e.wakeT = 0; return false; }
    e.wakeT = (e.wakeT || 0) + dt;
    if (e.wakeT * 1000 < (e.wakeMs || 500)) return false;
    return true;
  }
  if (busy) return true;
  if (stab) return cos >= Math.cos(Math.PI/4);
  if (disguised) {
    if (!p.moving) return false;
    if (dInfo && dInfo.v1 % 2 === 0) return false;
    return cos >= 0; // 半角90
  }
  if (p.tiptoe) return cos >= 0;
  if (p.moving) return true; // 正常移動不查角度
  return cos >= 0; // 站立半角90
}
function settleMonsterHit(e) {
  const p = state.player;
  // r31 A01：abor type2 特效名 +0x204 空（ctor 0x420850 未設，deat
  // 0x408a50=gun-fire01、shar 0x408e30=sharkfire），DoFire 0x10017090
  // 空名 Use 失敗回0，無彈丸無傷害；atta 動畫/冷卻/站位保留
  if (e.pendingBand && e.base === 'abor') return;
  // r31 A08：type2 以 Fire 時快照 aim 沿線 CheckHit AP 格判定
  // （0x41a460 定案玩家位置），不以當下帶距/角度/視線重查；
  // 玩家逃離快照線/隔牆皆照彈道結果。近戰維持 MP 格+半角80
  const hit = e.pendingBand
    ? (e.pendingAim && projectileHit(e.pendingAim.fx, e.pendingAim.fy,
        e.pendingAim.x, e.pendingAim.y, e.pendingOffset || 0,
        e.pendingMaxFlight || 192, [p]).kind === 'ent')
    : (mpCheb(e,p) <= 1 && angleCos8(e.dir8,e,p) >= Math.cos(80*Math.PI/180)); // r28 M-20 MP格
  if (!hit) return;
  // r31 使用者追加無敵：不受傷害、不被擊暈（hurtT 不觸發），與生命無限分清
  if (state.cheat && state.cheat.invincible) return;
  // r28 M-01：type2 中距扣欄7 bandAtk（deat5/shar7；abor9 不發射），近戰扣欄6 atk
  const dmg = e.pendingBand ? (e.bandAtk != null ? e.bandAtk : e.atk) : e.atk;
  // r31 使用者追加生命無限：照常扣血/受傷反應，但血不歸零（下限1）
  state.hp = (state.cheat && state.cheat.infiniteLife)
    ? Math.max(1, state.hp - dmg) : Math.max(0, state.hp - dmg);
  if (state.hurtT <= 0) { state.hurtT = 0.833; sfxId(23); }
  showMessage('被怪物攻擊！生命 -' + dmg);
  const ms = MON_SOUND[e.base]; if (ms) sfxId(ms[0], e);
}
function babyCall(baby) {
  // r29 D-01：寶寶呼叫同伴（0x41e6a0，RequestLiveObj 半徑256GP
  // mask0xe0000）僅 obj+0x150==3 者（0x41e769 cmp3，即 MCF 名
  // &sleep 同伴，call150 對映見 loadMap）；先 setter 清 +0x150=0
  // （0x41e773，同一同伴不重複被呼叫），再 MoveTo(1,寶寶位置)
  // （0x41e7a5），不查玩家感知、無 chase 分支（推翻 r25 D-18）。
  // r30 R30-A06/A07：原版只查半徑256/mask/+0x150==3，無狀態排除
  // （0x41e6a0）；stun/lured 同伴亦清 +0x150 並 MoveTo。dead 物件
  // 已離 live 清單（mask 查詢不回傳）保留排除。原版僅 MoveTo
  // （0x41e7a5）不覆寫狀態：chase/stun/lured 不降級，callTarget
  // 待其回非 chase 流程後執行（MoveTo 對狀態影響未逐證，推定明標）；
  // sleep/ritual/idle/patrol 以 patrol+callTarget 近似 MoveTo
  state.ents.forEach(o => {
    if (o === baby || !o.isMonster || o.state === 'dead' || o.call150 !== 3) return;
    if (gpDist(o, baby) <= 256) {
      o.call150 = 0; // setter +0x150=0
      o.callTarget = { x: baby.x, y: baby.y }; o.callFailT = 0;
      if (o.state !== 'chase' && o.state !== 'lured' && !(o.stunT > 0)) {
        o.pauseT = 0; o.doubtT = 0; o.pendingHitT = 0; o.justAttacked = false;
        o.atkAnimT = 0; o.atkAnimDur = 0;
        o.astarPath = null; o.astarGoal = null;
        o.wakeT = 0; o.longT = 0;
        o.longDur = (o.longLo + Math.random()*(o.longHi-o.longLo))/1000;
        o.state = 'patrol';
        setEntDir(o, baby.x-o.x, baby.y-o.y);
      }
    }
  });
}
function lureFlightPos(pl) { // r28 L-07/L-08 飛行誘餌目前位置插值（弧高推定）
  // r29 A-07：cast 段（throw 事件前）誘餌尚未建立，casting=true 時
  // 不繪製、不入偵測候選；飛行段以 flyT 起算插值
  const flyT = isFinite(pl.flyT) ? pl.flyT
    : Math.max(0, (pl.total || pl.t || 0.375) - 0.375);
  const castRemain = isFinite(pl.castT) ? Math.max(0, pl.t - flyT) : 0;
  const sx = isFinite(pl.sx) ? pl.sx : pl.x, sy = isFinite(pl.sy) ? pl.sy : pl.y;
  if (castRemain > 0)
    return { x: sx, y: sy, lift: 0, id: pl.id, casting: true };
  const k = flyT > 0 ? Math.max(0, Math.min(1, 1 - pl.t / flyT)) : 1;
  // r30 R30-A09：原版 z=2560*t*(T-t)+startZ*(T-t)/T（GameUtl
  // 0x1000da94，常數2560.0）；startZ 未解（L-32）以0計，弧高隨
  // 飛行時長平方增長（T=0.5s 時峰值160GP），非固定24
  const _t = k * flyT;
  return { x: sx + (pl.x - sx) * k, y: sy + (pl.y - sy) * k,
           lift: 2560 * _t * (flyT - _t), id: pl.id, casting: false };
}
function updateEnts(dt) {
  const p = state.player;
  state.ents.forEach(e => {
    if (e.state === 'dead') return;
    // r25 A B-15：狀態變更在 update 端重置 seqElapsed（畫面外剔除期間
    // 不靠繪製偵測 _lastAction，atta/chew 相位不錯位）
    if (e._stateSeen !== e.state) { e._stateSeen = e.state; e.seqElapsed = 0; }
    e.seqElapsed = (e.seqElapsed || 0) + dt; // 第十七輪 A seq 表驅動
    if (e.atkCdT > 0) e.atkCdT -= dt;
    // r24 D-39：atkAnimT 全狀態頂部統一遞減（舊版 chase+jumpT>0 時
    // 非 chase 段與 chase 段皆跳過而凍結）；非 chase 時 pendingHit
    // 直接作廢、pauseT 遞減，不留舊命中回 chase 結算
    if (e.atkAnimT > 0) e.atkAnimT -= dt;
    if (e.pauseT > 0) e.pauseT -= dt; // r25 A B-22 pauseT 全狀態頂部統一遞減
    if (e.state !== 'chase') {
      if (e.pendingHitT > 0) e.pendingHitT = 0;
    }
    if (e.moveAnimT > 0) e.moveAnimT -= dt;
    // 第二十二輪 B：doubt/jump/wake 全狀態遞減，跨狀態轉移不殘留凍結圖
    if (e.doubtT > 0 && e.state !== 'idle') e.doubtT -= dt;
    if (e.jumpT > 0 && e.state !== 'chase' && e.state !== 'lured') e.jumpT -= dt;
    if (e.state !== 'sleep') e.wakeT = 0;
    if (!e.isMonster) {
      if (e.path.length > 1) {
        const target = e.path[e.pathIdx % e.path.length];
        if (gpDist(e, {x:target[0],y:target[1]}) < 40) { e.pathIdx++; e.npcFailT = 0; } // 第十八輪 A B59 GP度量
        else {
          const mr = moveEntToward(e, { x: target[0], y: target[1] }, (MON_SPEED[e.base]||[40,40])[0]*dt, 0);
          // r25 A E-09（推定）：waypoint 不可達/被擋持續 2 秒跳下一 path 點，
          // 不再永久站立（原版跳點語意未定位）
          if (mr < 0) { e.npcFailT = (e.npcFailT || 0) + dt;
            if (e.npcFailT >= 2) { e.npcFailT = 0; e.pathIdx++; e.astarPath = null; } }
          else e.npcFailT = 0;
        }
      }
      return;
    }
    if (e.stunT > 0) {
      e.stunT -= dt;
      // 第九輪：到期直接轉追擊攻擊者（state7 handler 0x419cf0），非回巡邏
      if (e.stunT <= 0) { e.weaponSleep=false;
        // 轉 chase 時若仍掛 lureRef（非 lured）一併釋放，誘餌保留可再偵測
        if (e.lureRef && e.state !== 'lured') { e.lureRef = null; e.lureT = 0; }
        e.state = 'chase'; e.longT = 0;
        e.longDur = (e.longLo + Math.random()*(e.longHi-e.longLo))/1000; }
      return;
    }
    const d = gpDist(e,p);
    if (e.state === 'lured') {
      e.lureT -= dt; // 第二十二輪 A：jump 吃時長（絕對到期）
      const lureAlive = e.lureRef && state.lures.includes(e.lureRef);
      if (e.lureT <= 0 || !lureAlive) {
        if (lureAlive && e.lureT <= 0) state.lures = state.lures.filter(l=>l!==e.lureRef); // 先到期刪件
        e.lureRef = null; e.state = 'idle'; e.idleT = 0; return;
      }
      if (e.jumpT > 0) { e.jumpT -= dt; return; } // 第二十一輪 A-02 誘餌 jump 期間不移動
      // r25 B-15：進入 chew 範圍在 update 端重置相位（剔除期間亦然）
      const chewing = !!(e.lurePos && mpCheb(e, e.lurePos) <= 1); // r27 U-16 MP格cheb<=1 0x419b13
      if (chewing && !e._chewing) e.seqElapsed = 0;
      e._chewing = chewing;
      if (e.lurePos && mpCheb(e,e.lurePos) > 1) // r27 U-16
        // 第二十三輪 R3（audit_d §6.2）：tol 0→1，原版 follow cheb<=1 格
        // 不 MoveTo；精確目標格不可達時容許停在相鄰格，不站著不動
        moveEntToward(e, e.lurePos, (MON_SPEED[e.base]||[40,160])[1]*dt, 1);
      return;
    }
    // AI 輪詢間隔 = Monster.txt 第26欄 ms（已證實欄位）
    e.pollT -= dt;
    if (e.pollT <= 0) {
      e.pollT = e.pollMs / 1000;
      // 誘餌偵測：GetExtObj 取最近件、距離嚴格<半徑（0x100551d0）、
      // 無種類檢查、無角度、IsLineFree60；偵測起算完整 v2（0x418054）。
      // 多怪共用同一件；先取最近件，視線失敗不查次近。
      // r28 L-07：飛行中誘餌（z>0，0x417fa1）入候選順序，最近件為
      // 飛行件即不偵測次近已落地件，等落地後再偵測
      const _cand = state.lures.slice();
      // r29 A-07：cast 段誘餌未建立不入候選；飛行段（z>0）入候選順序
      if (state.pendingLure) { const _fp = lureFlightPos(state.pendingLure);
        if (!_fp.casting) _cand.push(Object.assign(_fp, { flying: true })); }
      const _near = _cand.filter(l=>gpDist(e,l)<e.sight)
        .sort((a,b)=>gpDist(e,a)-gpDist(e,b))[0];
      const lure = (_near && !_near.flying && lineFree(e,_near)) ? _near : null;
      if (lure && e.state !== 'lured') { // 第九輪：state3/4/5（睡/舞/拜）亦偵測誘餌（0x4188d0）
        e.atkAnimT = 0; e.atkAnimDur = 0; // r26 A-038 轉 lured 不續播 atta/grip
        e.state='lured'; e.lureRef=lure; e.callTarget = null;
        e.lureT=(ITEM_INFO[lure.id]||{}).v2 || lure.t || 7;
        e.lurePos={x:lure.x,y:lure.y};
        // 第二十一輪 A-02：誘餌偵測 Turn+jump seq1231（0x4180aa）
        setEntDir(e, lure.x-e.x, lure.y-e.y);
        e.jumpT = entSeqDur(e.base, 1231, 0.75); e.jumpDur = e.jumpT;
        if (['abob','babd','babs'].includes(e.base)) babyCall(e); // A-05
      } else if (canDetect(e, e.pollMs / 1000)) {
        if (e.state === 'sleep') { showMessage('怪物醒了！'); }
        if (e.state !== 'chase') { e.atkAnimT = 0; e.atkAnimDur = 0; // r26 A-038
          const ms = MON_SOUND[e.base]; if (ms) sfxId(ms[2], e);
          e.longT = 0; e.longDur = (e.longLo + Math.random()*(e.longHi-e.longLo))/1000;
          // 第二十一輪 A-01/A-16：偵測 Turn 朝玩家+jump seq1231（0x4186e2）
          setEntDir(e, p.x-e.x, p.y-e.y);
          e.jumpT = entSeqDur(e.base, 1231, 0.75); e.jumpDur = e.jumpT;
          if (['abob','babd','babs'].includes(e.base)) babyCall(e); // A-05
        } // B075 偵測重置長週期
        e.state = 'chase'; e.callTarget = null;
      } else if (e.state === 'chase' && d > e.sight) { e.state = 'idle'; e.idleT = 0; }
      // r29 A-04：活動範圍放棄改 action rect 膨脹 sight(GP)
      // （0x418fba-419047），取代舊 ranges bbox±256WP（y 向過寬）
      if (e.state==='chase' && !inActionRect(e, p)) { e.state='idle'; e.idleT=0; }
    }
    if (e.state === 'sleep' || e.state === 'ritual') return;
    if (e.state === 'idle') {
      if (e.doubtT > 0) { e.doubtT -= dt; return; } // 第二十一輪 A-03 doubt 後才起 idleT
      // B027 第27欄 idle 站立後轉巡邏；寶寶 idle 轉 sleep（0x41d380）
      e.idleT = (e.idleT || 0) + dt;
      if (e.idleT * 1000 >= (e.idleMs || 1500)) {
        e.idleT = 0;
        e.state = ['abob','babd','babs'].includes(e.base) ? 'sleep'
          : (e.initState === 'sleep' || e.initState === 'ritual') ? e.initState : 'patrol';
      }
      return;
    }
    if (e.state === 'chase') {
      if (e.jumpT > 0) { e.jumpT -= dt; return; } // 第二十一輪 A-01 jump 期間不決策
      if (p.dead) { e.state = 'idle'; e.idleT = 0; e.astarPath = null; return; }
      if (d > e.sight) { e.state = 'idle'; e.idleT = 0; e.astarPath = null; return; } // B-234 放棄轉 idle
      e.chaseT = (e.chaseT||0) + dt;
      // 第九輪追擊放棄：偽裝站立（0x419085）；距離>感知在輪詢處理
      if (state.disguise && !p.moving) { // r25 D-04 連續移動判定（原 movingRaw 非閘門幀即放棄）
        e.state = 'idle'; e.idleT = 0; e.astarPath = null;
        e.doubtT = entSeqDur(e.base, 1221, 0.75); e.doubtDur = e.doubtT; return; }
      // atkAnimT 已在頂部統一遞減（r24 D-39），長停頓不凍結命中
      // 第九輪長週期停頓（第17/18欄 8-10秒，停第19/20欄 0.8-1.8秒，0x41915e）
      if (e.pauseT > 0) { // pauseT 已頂部統一遞減（r25 B-22）
        if (e.pendingHitT > 0) { e.pendingHitT -= dt;
          if (e.pendingHitT <= 0 && !p.dead) settleMonsterHit(e); } // 第二十輪 A 到期即結算不延遲
        return; }
      e.longT = (e.longT || 0) + dt;
      if (!e.longDur) e.longDur = (e.longLo + Math.random()*(e.longHi-e.longLo))/1000;
      if (e.longT > e.longDur) {
        e.longT = 0;
        e.longDur = (e.longLo + Math.random()*(e.longHi-e.longLo))/1000;
        e.pauseT = ((e.pauseLo||1000) + Math.random()*((e.pauseHi||1800)-(e.pauseLo||1000)))/1000;
        return;
      }
      // type2 中距帶（第13/14欄，A219 部分：特效/投射語意未解，
      // 以站位+同傷害/冷卻近似）；帶外追擊、帶內停步攻擊
      const inBand = e.type2 && e.bandHi>0 &&
        d > e.bandLo*CELL && d <= e.bandHi*CELL;
      if (e.pendingHitT > 0) { // B-239 attack 事件幀命中
        e.pendingHitT -= dt;
        if (e.pendingHitT <= 0 && !p.dead) settleMonsterHit(e);
        return;
      }
      if (e.atkCdT > 0 && e.justAttacked) return; // B-241 冷卻閘門擋分派
      e.justAttacked = false;
      if (e.type2 && e.bandHi>0 && e.bandLo>0 && d <= e.bandLo*CELL) {
        // B-244 帶外/太近移至帶內位置，不近戰（0x41bef0 近似）；
        // r24 D-06：現行 Monster 表 bandLo 全0，此分支為死碼明標，
        // 加 bandLo>0 守衛保留欄位語意待證時不誤觸（行為不變）
        const away = { x: e.x + (e.x-p.x), y: e.y + (e.y-p.y) };
        moveEntToward(e, away, (MON_SPEED[e.base]||[40,160])[1]*dt);
      } else if (!inBand || (inBand && !lineFree(e,p,32)))
        moveEntToward(e, p, (MON_SPEED[e.base]||[40,160])[1]*dt);
      else setEntDir(e, p.x-e.x, p.y-e.y);
      const meleeTrig = !e.type2 && mpCheb(e,p) <= 1; // r28 M-20 MP格 cheb
      if ((meleeTrig || (inBand && lineFree(e,p,32))) && e.atkCdT <= 0 && e.atk > 0) {
        e.atkCdT = (e.atkLo + Math.random() * (e.atkHi - e.atkLo)) / 1000;
        e.justAttacked = true;
        // 第十七輪 A：atta seq 時長與 attack tick/fps 逐種
        e.atkAnimT = {abor:0.5,ddog:0.533,deat:0.6,pigg:0.857,shar:0.875,swel:0.4}[e.base] || 0.5;
        e.atkAnimDur = e.atkAnimT; // r25 B-15 atta one-shot 相位基準
        e.pendingHitT = {abor:2/10,ddog:4/15,deat:4/10,pigg:3/7,shar:3/8,swel:2/10}[e.base] || 3/8;
        e.pendingBand = inBand;
        // r31 A07/A08：type2 快照 aim + 飛行延遲。deat gun-fire01
        // tail=[0,3,320,0] 速度320 offset0 上限1000ms 行程320；
        // shar sharkfire tail=[0,32,224,48] 速度224 offset48
        // step1 type2 行程上限 arg bandHi<<5=192；abor 特效空不發射
        // （A01，pendingHitT 只走 atta tick、不結算傷害）
        if (inBand && e.base !== 'abor') {
          const _fx = e.base === 'shar'
            ? { speed: 224, offset: 48, maxFlight: (e.bandHi || 6) * CELL }
            : { speed: 320, offset: 0, maxFlight: 320 };
          e.pendingAim = { fx: e.x, fy: e.y, x: p.x, y: p.y };
          e.pendingOffset = _fx.offset; e.pendingMaxFlight = _fx.maxFlight;
          e.pendingHitT += projectileHit(e.x, e.y, p.x, p.y,
            _fx.offset, _fx.maxFlight, [p]).travel / _fx.speed;
        } else { e.pendingAim = null; e.pendingOffset = 0; e.pendingMaxFlight = 192; }
        // r25 A D-27：攻擊觸發強制以連續 delta 定向（同 MP 格 setEntDir
        // 不轉向時 settle 半角以舊朝向判定會自失）；同點維持原朝向
        const d8 = dir8FromDelta(p.x-e.x, p.y-e.y);
        if (d8 >= 0) { e.dir8 = d8; e.dir = Math.floor(d8 / 2); }
        else setEntDir(e, p.x-e.x, p.y-e.y);
      }
      return;
    }
    e.chaseT = 0;
    if (e.callTarget) { // r25 D-18 感知外同伴 MoveTo 寶寶位置（推定）
      if (e.jumpT > 0) return; // jumpT 已頂部遞減（非 chase/lured）
      const mr = moveEntToward(e, e.callTarget, (MON_SPEED[e.base]||[40,160])[1]*dt, 1);
      if (mr === 0 || gpDist(e, e.callTarget) < 48) {
        e.callTarget = null; e.callFailT = 0; e.state = 'idle'; e.idleT = 0; }
      else if (mr < 0) { // r26 A-106（推定，比照 NPC 2 秒）不可達逾時回 idle
        e.callFailT = (e.callFailT || 0) + dt;
        if (e.callFailT >= 2) { e.callTarget = null; e.callFailT = 0;
          e.astarPath = null; e.state = 'idle'; e.idleT = 0; } }
      else e.callFailT = 0;
      return;
    }
    if (e.path.length > 1) {
      const target = e.path[e.pathIdx % e.path.length];
      if (gpDist(e, {x:target[0],y:target[1]}) < 40) { // 第十八輪 A B60
        e.pathIdx++; e.patrolFailT = 0;
        if (e.pathIdx % e.path.length === 0) { // 第二十一輪 A-11 直接回復初始狀態不經 idle
          e.state = ['abob','babd','babs'].includes(e.base) ? 'sleep' : e.initState;
          e.idleT = 0; }
      } else {
        const mr = moveEntToward(e, { x: target[0], y: target[1] }, (MON_SPEED[e.base]||[40,160])[0]*dt, 0);
        // r26 A-110（推定，比照 NPC 跳點）waypoint 不可達持續 2 秒跳下一點
        if (mr < 0) { e.patrolFailT = (e.patrolFailT || 0) + dt;
          if (e.patrolFailT >= 2) { e.patrolFailT = 0; e.pathIdx++; e.astarPath = null; } }
        else e.patrolFailT = 0;
      }
    } else {
      if (!e.randTarget || gpDist(e, e.randTarget) < 40) {
        const a = Math.random()*Math.PI*2, r = Math.random()*96; // GetRandPos96（B-230）
        e.randTarget = { x: e.path[0][0] + Math.cos(a)*r, y: e.path[0][1] + Math.sin(a)*r/2 };
        e.randFailT = 0;
        if (blocked(e.randTarget.x, e.randTarget.y)) e.randTarget = null;
      }
      if (e.randTarget) {
        // r24 D-36：A* 不可達持續失敗1秒清目標重抽，不再站立到被偵測；
        // 已到達容差（回傳0）亦重抽下一個徘徊點
        const mr = moveEntToward(e, e.randTarget, (MON_SPEED[e.base]||[40,160])[0]*dt, 0);
        if (mr < 0) { e.randFailT = (e.randFailT || 0) + dt;
          if (e.randFailT >= 1) { e.randTarget = null; e.randFailT = 0; e.astarPath = null; } }
        else if (mr === 0) { e.randTarget = null; e.randFailT = 0; }
        else e.randFailT = 0;
      }
    }
  });
}
function moveEntToward(e, target, gpStep, tol) { // 第二十一輪 A-14 tol 依目標活體
  // 第九輪：A* 路徑逐格走（每次目標格改變或路徑耗盡/被擋才重算，
  // 對應原版每次 MoveTo 重算、輪詢第26欄節流）；無路徑不移動
  const [tgu, tgv] = wpToMP(target.x, target.y);
  const goalKey = tgu + ',' + tgv;
  const now = performance.now();
  const needPath = !e.astarPath || e.astarIdx >= e.astarPath.length;
  const goalMoved = e.astarGoal !== goalKey;
  // 重算節流：原版 MoveTo 受第26欄輪詢控制；目標格改變但路徑未耗盡時
  // 至多每 pollMs 重算一次，避免每幀 A* 拖慢（第九輪效能修正）
  if (needPath && !e.astarPath && now < (e.nextAstarT || 0) &&
      e.astarGoal === goalKey) return -1; // 第二十輪 A 失敗/已到達節流不每幀重算（r24 G-08）
  if (needPath || (goalMoved && now >= (e.nextAstarT || 0))) {
    e.nextAstarT = now + (e.pollMs || 200);
    e.astarPath = astarPath(e, target, tol == null ? 1 : tol);
    if (!e.astarPath) { // 第二十一輪 A-15 AdjustMovePos fallback：沿線最遠可達點再搜
      for (let k = 0.75; k >= 0.25 && !e.astarPath; k -= 0.25) {
        const mid = { x: e.x + (target.x-e.x)*k, y: e.y + (target.y-e.y)*k };
        if (altAtWP(mid.x, mid.y) === 0) e.astarPath = astarPath(e, mid, 0);
      }
    }
    e.astarIdx = 0; e.astarGoal = goalKey;
    if (!e.astarPath) return -1;
    // r24 G-08：goalOk 回 []（已在容差內）視為已到達，轉 null+節流，
    // 不再每子步重算 astar（[] truthy 繞過失敗節流）
    if (!e.astarPath.length) { e.astarPath = null; return 0; }
  }
  let wp = e.astarPath[e.astarIdx];
  while (wp && Math.hypot(wp.x - e.x, wp.y - e.y) < 6) wp = e.astarPath[++e.astarIdx];
  if (!wp) { // 路徑走完視為已到達（原版不補精確點）；r24 G-08 節流防重算
    e.astarPath = null; e.nextAstarT = now + (e.pollMs || 200); return 0;
  }
  if (blocked(wp.x, wp.y)) { e.astarPath = null;
    e.nextAstarT = now + (e.pollMs || 200); return -1; } // 被擋放棄整條+節流
  { const [wax,way] = wpToAP(wp.x, wp.y);
    if (liveOccupied(wax, way, e)) {
      // r25 A G-11：waypoint 被活體佔據改以活體 MP 格為暫時阻擋重搜繞行，
      // 不再整路放棄後節流重算同一最短路反覆卡在活體旁；重搜節流 pollMs
      if (now < (e.liveRetryT || 0)) return -1;
      e.liveRetryT = now + (e.pollMs || 200);
      const liveBlock = new Set();
      state.ents.forEach(o => { if (o !== e && o.state !== 'dead') {
        const [u,v] = wpToMP(o.x, o.y); liveBlock.add(u + ',' + v); } });
      if (state.player && e !== state.player) {
        const [u,v] = wpToMP(state.player.x, state.player.y);
        liveBlock.add(u + ',' + v); }
      const alt = astarPath(e, target, tol == null ? 1 : tol, liveBlock);
      if (!alt) { e.astarPath = null; return -1; }
      if (!alt.length) { e.astarPath = null; return 0; } // 已在容差內
      e.astarPath = alt; e.astarIdx = 0;
      wp = e.astarPath[e.astarIdx];
      while (wp && Math.hypot(wp.x - e.x, wp.y - e.y) < 6) wp = e.astarPath[++e.astarIdx];
      if (!wp) { e.astarPath = null; return 0; }
      const [nax,nay] = wpToAP(wp.x, wp.y);
      if (blocked(wp.x, wp.y) || liveOccupied(nax, nay, e)) return -1;
    } }
  const dx = wp.x - e.x, dy = wp.y - e.y;
  const len = Math.hypot(dx, dy);
  if (!len) return 0;
  setEntDir(e, dx, dy);
  const sx = dx / len, sy = dy / len;
  const step = Math.min(len, gpStep / Math.sqrt(sx * sx / 2 + 2 * sy * sy));
  const ox = e.x, oy = e.y;
  tryMove(e, sx * step, sy * step, false);
  const displaced = (e.x !== ox || e.y !== oy);
  if (displaced && !e._blockKind) e.moveAnimT = 0.12; // 第二十輪 A NPC walk 依實際位移
  // r25 A G-07/G-08：被擋（_blockKind，含 snap 位移）或無位移回 -1，
  // randTarget 失敗計時不再被假移動歸零、r24 重抽在步進被擋路徑生效
  return (displaced && !e._blockKind) ? 1 : -1;
}
function updateStateMusic(dt) {
  const danger = state.ents.some(e => e.isMonster && e.state === 'chase');
  const want = danger ? 'danger' : (state.equipped ? 'super' : null);
  if (want) setStateMusic(want);
  else if (stateMusic) {
    musicOffT += dt;
    if (musicOffT > 2.5) stopStateMusic(); // 解除約2.5秒停止（已證實）
  }
}
function saveCheckpoint() {
  // 第十五輪 A-E03：__SAV__ 只在讀檔完成/開鑰匙門寫入，非每 loadMap
  snapshotMapState();
  state.entrySave = JSON.parse(JSON.stringify({
    mapCode: state.mapCode, hp: state.hp, money: state.money,
    presents: state.presents, presentKinds: state.presentKinds,
    slots: state.slots, equipped: state.equipped, equipT: state.equipT,
    disguise: state.disguise, disguiseT: state.disguiseT, backpack: state.backpack,
    inventory: state.inventory, questState: state.questState, arrive: state.arrive,
    keyCount: state.keyCount, barDisabled: state.barDisabled,
    freeSlots: state.freeSlots, mapState: state.mapState, qLit: !!state.qLit, // 第十九輪 D
    x: state.player.x, y: state.player.y, dir: state.player.dir }));
}
function reloadAfterDeath() {
  // D52/D53：死亡逾5000ms重載同一場景（PLAY<目前場景>+__SAV__），
  // 不經結算、不回鎮；還原進場快照（__SAV__ 語意近似，推定明標）
  const es = state.entrySave;
  const code = state.mapCode; // 重載目前場景 PLAY<目前>+__SAV__（0x425940）
  if (es) {
    const c = JSON.parse(JSON.stringify(es));
    state.hp = c.hp > 0 ? c.hp : 100; state.money = c.money;
    state.presents = c.presents; state.presentKinds = c.presentKinds || {};
    state.slots = c.slots;
    state.equipped = c.equipped; state.equipT = c.equipT;
    state.disguise = c.disguise; state.disguiseT = c.disguiseT;
    state.backpack = c.backpack; state.inventory = c.inventory;
    state.questState = c.questState; state.arrive = c.arrive;
    state.keyCount = c.keyCount; state.barDisabled = c.barDisabled;
    state.freeSlots = c.freeSlots; state.mapState = c.mapState; state.qLit = !!c.qLit;
  } else state.hp = 100;
  state.mapCode = null; // 不 snapshot 死亡場景狀態
  // r29 B-01：checkpoint 座標守衛——entrySave.mapCode 與目前圖不符時
  // 不以舊圖 x/y 在目前圖出生（可落入鎖區），改目前圖 BIRTH 出生；
  // 狀態回滾保留（__SAV__ 語意近似推定明標，見上方）
  const _sameMap = es && es.mapCode === code;
  loadMap(code, (_sameMap && isFinite(es.x) && isFinite(es.y)) ? [es.x, es.y] : undefined);
  if (_sameMap && [0,1,2,3].includes(es.dir)) state.player.dir = es.dir; // 第二十一輪 C-05
  state.screen = 'game';
}
function finishMap(success) {
  if (state.finished) return;
  state.finished = true;
  snapshotMapState();
  // 0000/0001 不建結算（D47）；訓練後回小鎮不自動播 rdhh 對話（D55 無證據移除）
  if (state.mapCode==='0001' || state.mapCode==='0000') {
    loadMap('0000'); state.screen='game';
    return;
  }
  const total = state.socksTotal, done = state.socksDone;
  // 結算等級公式（D48）：good done>floor(5total/6)；soso done>floor(total/2)
  let grade = 2;
  if (total > 0 && done > Math.floor(total * 5 / 6)) grade = 0;
  else if (total > 0 && done > Math.floor(total / 2)) grade = 1; // 第十五輪 C：0x416f71
  state.result = { success: grade < 2, grade, socks: done, total,
                   money: state.money, hp: Math.max(0, state.hp),
                   mapCode: state.mapCode };
  state.screen = 'results';
  stopStateMusic();
}
function openGameMenu() {
  // r26 B-089/B-090：卸貨/死亡中觸控暫停不得繞過（存讀檔/回選單棄卸貨、
  // 避死亡重載）；與鍵盤佇列清除同口徑
  if (state.dialog || state.screen==='shop' || state.linkExit ||
      (window.__loadProgress && !window.__loadProgress.finished) || // r28 C28-028
      (state.player && state.player.dead)) return; // C131
  state.screen = 'gamemenu'; state.menuSel = 0;
}

// ---------- 繪製遊戲 ----------
function drawGame(showUi=true) {
  const m = state.map, p = state.player;
  const [ppx, ppy] = placeToPixel(p.x, p.y);
  // 第十三輪接縫細線（使用者手機回報）：相機取整，靜態磚/物件目的座標
  // 全整數，避免手機 GPU 小數座標邊緣 AA 透出黑底格線（work/r13/seam_fix.md）
  // r32 追加延伸：相機以 VW/VIEW_H 置中玩家，看到更多真實地圖；
  // 場景畫滿 VH（面板兩側亦場景延伸，面板本體蓋中央）
  state.cam.x = Math.round(ppx - VW / 2);
  state.cam.y = Math.round(ppy - VIEW_H / 2);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, VH);
  const atlas = img('image/map/' + state.mapCode + '.webp'); // r23 map 轉 WebP、r24 有損 q76（alpha 不變，r29 E-01；_mini 仍 .jpg）
  if (atlas.complete && atlas.naturalWidth && m.layers) {
    // SFG 組0-3 全圖層（第四輪）；AP->WP=(64x+32(y&1),16y)
    m.layers.forEach(rows => {
      rows.forEach(row => {
        const ay = row[0];
        if (ay === -1) { // GP 直接座標單筆
          const def = m.defs[row[2][0]];
          if (def && def.rect &&
              row[1] + def.rect[2] >= state.cam.x && row[1] - def.rect[2] <= state.cam.x + VW && // r32
              row[3] + def.rect[3] >= state.cam.y && row[3] - def.rect[3] <= state.cam.y + VH) // 第二十一輪 B-14 剔除 r32 底延伸至 VH
            ctx.drawImage(atlas, def.rect[0], def.rect[1], def.rect[2], def.rect[3],
                          row[1] - state.cam.x - def.ax, row[3] - state.cam.y - def.ay,
                          def.rect[2], def.rect[3]);
          return;
        }
        const py = 16 * ay;
        if (py < state.cam.y - 320 || py > state.cam.y + VH + 160) return; // 第二十輪 B margin涵蓋maxAy113 r32
        const x0 = row[1], cells = row[2], off = (ay & 1) * 32;
        const c0 = Math.max(0, Math.floor((state.cam.x - 192 - off) / 64) - x0);
        const c1 = Math.min(cells.length, Math.ceil((state.cam.x + VW + 192 - off) / 64) - x0 + 1); // r32
        for (let c = c0; c < c1; c++) {
          const px = 64 * (x0 + c) + off;
          const def = m.defs[cells[c]];
          if (!def || !def.rect) continue;
          ctx.drawImage(atlas, def.rect[0], def.rect[1], def.rect[2], def.rect[3],
                        px - state.cam.x - def.ax, py - state.cam.y - def.ay,
                        def.rect[2], def.rect[3]);
        }
      });
    });
  }
  // 第十一輪穿模修正：照原版三段式繪製（靜態反編譯證據 work/r11/audit_depth.md）
  // CScene::Render 0x1004f010 / SetPreView 0x1004f740：組0-5→陰影→組6-7 靜態
  // 全在動態之下；RenderExtObject 0x100501c0 動態逐一畫、畫完立刻
  // RenderCoverObject 0x10050ea0 把前方象限靜態物件重畫蓋回。
  // 舊版 depth=WP y 單一排序：玩家站牆/門東北側端（物件偏移 +96,+16）時
  // 整面牆 sprite 蓋掉玩家右半身（穿模）；原版 cover 半平面不成立不重畫。
  // altitude/footprint 不參與繪製（證實），物件格=placement AP 格。
  const apOf = (x, y) => wpToAP(x, y); // r26 A-198 doneSockObjs 死碼移除
  const cellGP = (apx, apy) => [32 * apx + 16 * (apy & 1) + 16 * apy,
                                 32 * apx + 16 * (apy & 1) - 16 * apy]; // APtoGP 0x10066050
  const objList = [];
  state.objects.forEach((o, idx) => {
    const [apx, apy] = apOf(o[1], o[2]);
    objList.push({ o, px: o[1], py: o[2], apx, apy, idx });
  });
  // 組內掃描序 apy↑、apx↑（RenderObject 0x1004fac0），同格維持 data 原序（推定）
  objList.sort((a, b) => a.apy - b.apy || a.apx - b.apx || a.idx - b.idx);
  // 第十二輪查證（work/r12/audit12.md）：容器 MAG 皆 2 幀，f12(SetSpeed)=0
  // 使 GetCurFrame 恆 0，繪製幀=controller status（RenderObject 0x1004fd44
  // 起）；開箱 SwitchController(1) 即切 frame1 開啟圖（禮物箱掀蓋、靈柩
  // 開蓋、書櫃/攤車開啟狀態），無中間動畫幀、瞬間切換。frame1 圖集
  // image/map/<code>_open.webp（r23 轉 WebP、r24 有損 q76 alpha 不變，r29 E-01）、def.rect1/ax1/ay1。
  const openAtlas = img('image/map/' + state.mapCode + '_open.webp');
  const usedBoxObjs = new Set(state.boxes.filter(b => b.used).map(b => b.objIdx));
  // 第十三輪 B16-B31：門/拉把 status=1 畫 frame1（同容器機制）
  state.doors.forEach(dr => { if (dr.opened && dr.objIdx >= 0) usedBoxObjs.add(dr.objIdx); });
  (state.plainDoors||[]).forEach(dr => { if (dr.opened && dr.objIdx >= 0) usedBoxObjs.add(dr.objIdx); });
  state.levers.forEach(l => { if (l.on && l.objIdx >= 0) usedBoxObjs.add(l.objIdx); });
  (state.unnamedOps||[]).forEach(l => { if (l.on && l.objIdx >= 0) usedBoxObjs.add(l.objIdx); }); // 第十八輪 B
  const removedObjs = new Set(state.socks.filter(sk=>sk.done).map(sk=>sk.objIdx)); // B-099 完成襪 DelObj 移除
  // RenderMask 真身（第十二輪證實）：遮罩面 SetOpacity(50,白,0) 在
  // Sys2D 0x10028630 把 (x+y) 奇格填白、SetColorKey(白) 使白格透明，
  // 疊到精靈暫存面後以黑為色鍵貼回——即棋盤網點穿孔，不是灰色 alpha。
  // 第十一輪 globalAlpha 0.6 灰色半透明為誤近似，已移除。
  // r30 D A-14/A-15/A-16：相位基準=場景座標，可見 iff (sceneX+sceneY)
  // 偶、穿孔 iff 奇（RenderMask 0x1001ec35 裁切矩形 left+top 奇偶分支）
  const coverCanvas = drawGame._coverCanvas ||
    (drawGame._coverCanvas = document.createElement('canvas')); // 第二十一輪 B-16 快取
  const coverCtx = coverCanvas.getContext('2d');
  if (!drawGame._checkerPat) {
    const checker = document.createElement('canvas');
    checker.width = checker.height = 2;
    const chkCtx = checker.getContext('2d');
    chkCtx.fillStyle = '#000';
    chkCtx.fillRect(0, 0, 1, 1); chkCtx.fillRect(1, 1, 1, 1);
    drawGame._checkerPat = coverCtx.createPattern(checker, 'repeat');
  }
  const checkerPat = drawGame._checkerPat;
  const drawObj = (d, clipRect) => {
    const def = m.defs[d.o[0]];
    if (!def || !def.rect || !atlas.complete || !atlas.naturalWidth) return;
    const sx = Math.round(d.px - state.cam.x), sy = Math.round(d.py - state.cam.y);
    const opened = ((usedBoxObjs.has(d.idx)) ||
                    (def.name === '_OPcasino' && state.slot && state.slot.lever)) &&
                   def.rect1 && openAtlas.complete && openAtlas.naturalWidth;
    // 第十七輪 B：拉霸三輪場景幀（def.frames 四幀，停格=status）
    const reelF = (def.frames && openAtlas.complete && openAtlas.naturalWidth)
      ? def.frames[state.slot.reels[[' _cacino-01',' _cacino-02',' _cacino-03']
          .indexOf(' ' + def.name)] || 0] : null;
    // 第十三輪 A55/F12：f12(SetSpeed)>0 物件依原版 GetCurFrame 播幀
    // （每 1000/f12 ms 進幀循環，Sys2D 0x1001e180）
    // r28 D28-01 SFG flag bit2=每實例 rand()%maxFrame 隨機起始幀
    // （0x1004eca0；出貨僅 0000 _screen-01 flag=4，data.js 已保存）
    let _phase = 0;
    if (def.flag & 4) { state._animPhase = state._animPhase || {};
      const _k = state.mapCode + ':' + d.idx;
      if (state._animPhase[_k] == null)
        state._animPhase[_k] = Math.floor(Math.random() * (def.anim ? def.anim.length : 1));
      _phase = state._animPhase[_k]; }
    const animF = (!opened && def.anim && def.f12 &&
                   openAtlas.complete && openAtlas.naturalWidth)
      ? def.anim[(Math.floor(state.time * def.f12) + _phase) % def.anim.length] : null;
    const src = (opened || animF || reelF) ? openAtlas : atlas;
    const r = reelF ? reelF : opened ? def.rect1 : animF ? animF : def.rect;
    const ax = reelF ? reelF[4] : opened ? def.ax1 : animF ? animF[4] : def.ax;
    const ay = reelF ? reelF[5] : opened ? def.ay1 : animF ? animF[5] : def.ay;
    if (!clipRect) {
      if (d.o[3] & 2) { // 第十七輪 B：鏡像放置 flag bit1（軸向鏡像，ax 對稱修正推定）
        ctx.save(); ctx.translate(sx, 0); ctx.scale(-1, 1);
        ctx.drawImage(src, r[0], r[1], r[2], r[3], -(r[2] - ax), sy - ay, r[2], r[3]);
        ctx.restore();
      } else ctx.drawImage(src, r[0], r[1], r[2], r[3], sx - ax, sy - ay, r[2], r[3]);
      return;
    }
    // cover：裁切在動態 rect 內重畫，棋盤穿孔露出底下角色（原版網點）
    const cx0 = Math.floor(clipRect[0]), cy0 = Math.floor(clipRect[1]);
    const cw = Math.ceil(clipRect[0] + clipRect[2]) - cx0;
    const ch = Math.ceil(clipRect[1] + clipRect[3]) - cy0;
    if (cw <= 0 || ch <= 0) return;
    coverCanvas.width = cw; coverCanvas.height = ch;
    if (d.o[3] & 2) { // 第十九輪 B：cover 重畫同步鏡像 flag bit1
      coverCtx.save(); coverCtx.translate(sx - cx0, 0); coverCtx.scale(-1, 1);
      coverCtx.drawImage(src, r[0], r[1], r[2], r[3],
                         -(r[2] - ax), sy - ay - cy0, r[2], r[3]);
      coverCtx.restore();
    } else coverCtx.drawImage(src, r[0], r[1], r[2], r[3],
                       sx - ax - cx0, sy - ay - cy0, r[2], r[3]);
    coverCtx.globalCompositeOperation = 'destination-out';
    coverCtx.fillStyle = checkerPat;
    coverCtx.save();
    // r30 D A-16：移除場景奇格=(screen+cam)奇格；cam 奇偶偶時圖案移1
    coverCtx.translate(-(cx0 & 1) + (((state.cam.x + state.cam.y) & 1) ? 0 : 1),
                       -(cy0 & 1));
    coverCtx.fillRect(0, 0, cw + 1, ch + 1);
    coverCtx.restore();
    coverCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(coverCanvas, cx0, cy0);
  };
  // 靜態層：objects 全畫在動態之下
  objList.forEach(d => {
    if (removedObjs.has(d.idx)) return;
    const def = m.defs[d.o[0]];
    if (!def || !def.rect) return;
    const openedC = usedBoxObjs.has(d.idx) && def.rect1;
    const rrC = openedC ? def.rect1 : def.rect;
    const ox = d.px - (openedC ? def.ax1 : def.ax), oy = d.py - (openedC ? def.ay1 : def.ay);
    if (ox + rrC[2] + 160 < state.cam.x || ox - 160 > state.cam.x + VW ||
        oy + rrC[3] + 160 < state.cam.y || oy - 160 > state.cam.y + VH) return; // 第二十輪 B 鏡像/anim幀剔除放寬 r32
    drawObj(d, null);
  });
  // AP 格索引供 cover 掃描（窗 apx±3、apy+1..+15）
  const objByCell = new Map();
  objList.forEach(d => {
    const k = d.apx + ',' + d.apy;
    if (!objByCell.has(k)) objByCell.set(k, []);
    objByCell.get(k).push(d);
  });
  const coverRedraw = (dynPx, dynPy, rect) => {
    const [dapx, dapy] = apOf(dynPx, dynPy);
    const [, baseGy] = cellGP(dapx, dapy);
    for (let apy = dapy + 1; apy <= dapy + 15; apy++)
      for (let apx = dapx - 3; apx <= dapx + 3; apx++) {
        const cell = objByCell.get(apx + ',' + apy);
        if (!cell) continue;
        const [cgx, cgy] = cellGP(apx, apy);
        // 半平面條件照抄原版（0x1005124a-0x10051264，第二式右邊確為 baseGP.y）
        if (!(cgy <= baseGy && cgx >= baseGy)) continue;
        cell.forEach(d => {
          if (removedObjs.has(d.idx)) return;
          const def = m.defs[d.o[0]];
          if (!def || !def.rect) return;
          const opened = usedBoxObjs.has(d.idx) && def.rect1;
          const rr = opened ? def.rect1 : def.rect;
          const ox = d.px - state.cam.x - (opened ? def.ax1 : def.ax);
          const oy = d.py - state.cam.y - (opened ? def.ay1 : def.ay);
          if (ox + rr[2] + 160 < rect[0] || ox - 160 > rect[0] + rect[2] ||
              oy + rr[3] + 160 < rect[1] || oy - 160 > rect[1] + rect[3]) return;
          drawObj(d, rect);
        });
      }
  };
  const charRect = (base, action, sx, sy) => {
    const act = charAction(base, action);
    return act ? [sx - act.ax, sy - act.ay, act.w, act.h] : [sx - 33, sy - 71, 66, 82];
  };
  // r26 A-039/A-040：cover rect 依實際繪製 seq/strip 尺寸聯集計，
  // 不以 action strip 或固定 76x92 近似（jump/doubt/chew/weaponSleep、
  // SANT 大 sprite 遮擋網點裁切不足）
  const stripRect = (base, strip, sx, sy) => {
    const act = (D.chars[base] && D.chars[base][strip]) || charAction(base, strip);
    return act ? [sx - act.ax, sy - act.ay, act.w, act.h] : [sx - 33, sy - 71, 66, 82];
  };
  const seqRect = (base, seqId, sx, sy, fallback) => {
    const q = seqOf(base, seqId);
    if (!q) return fallback || [sx - 33, sy - 71, 66, 82];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, any = false;
    q[2].forEach(f => { const act = D.chars[base] && D.chars[base][f[1]];
      if (!act) return; any = true;
      x0 = Math.min(x0, sx - act.ax); y0 = Math.min(y0, sy - act.ay);
      x1 = Math.max(x1, sx - act.ax + act.w); y1 = Math.max(y1, sy - act.ay + act.h); });
    return any ? [x0, y0, x1 - x0, y1 - y0] : (fallback || [sx - 33, sy - 71, 66, 82]);
  };
  const unionRect = (a, b) => { const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]);
    return [x0, y0, Math.max(a[0] + a[2], b[0] + b[2]) - x0,
            Math.max(a[1] + a[3], b[1] + b[3]) - y0]; };
  // r26 A-035：action 判定抽出共用，畫面外剔除期間亦更新 _lastAction
  const entActionOf = e => {
    let action = e.base + 'stop0000';
    if (e.isMonster) {
      if (e.state === 'sleep') action = e.base + 'slee0000';
      else if (e.state === 'stun') {
        const stunAct = {abor:'abordizz0000',deat:'deatclub0000',ddog:'ddogclub0000',
          pigg:'piggdizz0000',shar:'sharelec0000',swel:'swelelec0000'}[e.base];
        action = e.weaponSleep ? e.base + 'slee0000' : (stunAct || e.base + 'slee0000');
      }
      else if (e.atkAnimT > 0)
        action = e.base + (['ddog','pigg'].includes(e.base) ? 'grip0000' : 'atta0000');
      else if (e.state === 'lured' && e.lurePos && mpCheb(e, e.lurePos) <= 1 /* r28 L-02 chew 同步 MP格 */)
        action = seqOf(e.base,1113) ? e.base + 'chew0000' : e.base + 'slee0000';
      else if (e.state === 'chase' || e.state === 'lured') action = e.base + 'chas0000';
      else if (e.state === 'ritual')
        action = e.base + ((/worship/.test(e.name) && D.chars[e.base][e.base+'wors0000'])
          ? 'wors0000' : 'danc0000');
      else if (e.state === 'patrol') action = e.base + 'walk0000';
      else action = e.base + 'stop0000';
    } else if (state.dialog && state.dialog.speaker === e.name &&
               charAction(e.base, e.base + 'talk0000'))
      action = e.base + 'talk0000';
    else if (e.path.length > 1 && e.moveAnimT > 0) action = e.base + 'walk0000';
    return action;
  };
  const entRectOf = (e, action, sx, sy) => { // r26 A-039 實際 seq
    const fb = charRect(e.base, action, sx, sy);
    if (e.isMonster && e.state === 'lured' && e.lurePos &&
        mpCheb(e, e.lurePos) <= 1 /* r28 L-02 chew 同步 MP格 */ && seqOf(e.base, 1113))
      return seqRect(e.base, 1113, sx, sy, fb);
    if (e.isMonster && e.jumpT > 0 &&
        (e.state==='chase' || e.state==='lured' || e.callTarget) && seqOf(e.base, 1231))
      return seqRect(e.base, 1231, sx, sy, fb);
    if (e.isMonster && e.doubtT > 0 && e.state==='idle' && seqOf(e.base, 1221))
      return seqRect(e.base, 1221, sx, sy, fb);
    if (e.isMonster && e.state === 'stun' && e.weaponSleep && seqOf(e.base, 1112))
      return seqRect(e.base, 1112, sx, sy, fb);
    const mapped = ACT_MAP[e.base] && ACT_MAP[e.base][action.slice(4, 8)];
    const strip = (mapped && D.chars[e.base] && D.chars[e.base][mapped]) ? mapped : action;
    const seqId = SEQ_BY_STRIP[e.base + '|' + strip];
    if (!seqId) return fb;
    let r = seqRect(e.base, seqId, sx, sy, fb);
    // look 交替可能播 seqId+1，rect 取聯集
    if ((seqId === 1001 || seqId === 1003 || seqId === 1043 || seqId === 1008) &&
        seqOf(e.base, seqId + 1) &&
        !['deat','ddog','shar','swel','abor','pigg','doca','docb','gamb','girl','deex'].includes(e.base))
      r = unionRect(r, seqRect(e.base, seqId + 1, sx, sy, fb));
    return r;
  };
  const drawList = [];
  state.ents.forEach(e => drawList.push({ kind: 'ent', e, px: e.x, py: e.y }));
  state.items.forEach(it => { if (!it.taken) drawList.push({ kind: 'item', it, px: it.x, py: it.y }); });
  state.lures.forEach(l => drawList.push({ kind: 'lure', l, px: l.x, py: l.y }));
  if (state.pendingLure) { const fp = lureFlightPos(state.pendingLure); // r28 L-08 飛行誘餌可見
    if (!fp.casting) // r29 A-07 cast 段未建立不繪製
      drawList.push({ kind: 'lure', l: fp, px: fp.x, py: fp.y }); }
  (state.drops || []).forEach(dr => drawList.push({ kind: 'drop', dr, px: dr.x, py: dr.y }));
  drawList.push({ kind: 'player', px: ppx, py: ppy });
  // 動態掃描序以 (apy,apx) 近似原版對角掃描（推定）
  drawList.forEach(d => { const [apx, apy] = apOf(d.px, d.py); d.apx = apx; d.apy = apy; });
  drawList.sort((a, b) => a.apy - b.apy || a.apx - b.apx);
  drawList.forEach(d => {
    const sx = Math.round(d.px - state.cam.x), sy = Math.round(d.py - state.cam.y); // 第二十輪 B dest取整防抖動
    if (d.kind !== 'player' && (sx < -170 || sx > VW + 170 ||
        sy < -210 || sy > VH + 170)) { // 第二十一輪 B-15 視窗剔除 r32 A-030 邊距170
      // r26 A-035：剔除期間同狀態 action 變更仍重置 seqElapsed
      if (d.kind === 'ent') { const a2 = entActionOf(d.e);
        if (d.e._lastAction !== a2) { d.e._lastAction = a2; d.e.seqElapsed = 0; } }
      return; }
    if (d.kind === 'ent') {
      const e = d.e;
      const action = entActionOf(e); // r26 A-035 共用判定
      if (e._lastAction !== action) { e._lastAction = action; e.seqElapsed = 0; }
      if (e.isMonster && e.state === 'lured' && e.lurePos &&
          mpCheb(e, e.lurePos) <= 1 /* r28 L-02 chew 同步 MP格 */ && seqOf(e.base, 1113))
        drawSeqId(e.base, 1113, e.dir, e.seqElapsed || 0, sx, sy, true); // A-04 chew
      else if (e.isMonster && e.jumpT > 0 && (e.state==='chase'||e.state==='lured'||e.callTarget) && seqOf(e.base, 1231)) // r26 A-037 callTarget jump 不原地踏步
        drawSeqId(e.base, 1231, e.dir, (e.jumpDur||0.75) - e.jumpT, sx, sy, false); // A-01 jump
      else if (e.isMonster && e.doubtT > 0 && e.state==='idle' && seqOf(e.base, 1221))
        drawSeqId(e.base, 1221, e.dir, (e.doubtDur||0.75) - e.doubtT, sx, sy, false); // A-03 doubt
      else if (e.isMonster && e.state === 'stun' && e.weaponSleep && seqOf(e.base, 1112))
        drawSeqId(e.base, 1112, e.dir, e.seqElapsed || 0, sx, sy, true); // weaponSleep seq1112
      else if (e.isMonster && e.atkAnimT > 0 &&
               e.state !== 'sleep' && e.state !== 'stun')
        // r25 B-15：atta/grip one-shot 以 atkAnimT 推 elapsed，不 loop 捲回首幀
        drawChar(e.base, action, e.dir,
          Math.max(0, (e.atkAnimDur || 0.5) - e.atkAnimT), sx, sy, false, e);
      else drawChar(e.base, action, e.dir, e.seqElapsed || 0, sx, sy, undefined, e);
      coverRedraw(d.px, d.py, entRectOf(e, action, sx, sy)); // r26 A-039
      // 睡眠靠原版動畫幀，不加 Zz 自創標記（C087）
    } else if (d.kind === 'lure') {
      const info=ITEM_INFO[d.l.id];
      if(info) drawIconFit(iconPath(info.icon),sx,sy-14-(d.l.lift||0),34, stripWOf(d.l.id));
      coverRedraw(d.px, d.py, [sx - 17, sy - 31, 34, 34]); // 第二十輪 B
    } else if (d.kind === 'drop') {
      const info=ITEM_INFO[d.dr.id];
      if(info) drawIconFit(iconPath(info.icon),sx,sy-14,34, stripWOf(d.dr.id)); // C-08 金幣 strip 裁第一幀
      coverRedraw(d.px, d.py, [sx - 17, sy - 31, 34, 34]);
    } else if (d.kind === 'item') {
      // 地面道具畫道具圖示本身（C086）；類別代表圖示依場景裝備表
      const scene=SCENE_ITEM[state.mapCode.slice(0,2)]||SCENE_ITEM['01'];
      const cat=(d.it.name.match(/^(fein|supp|trea|lure|we01|we02|upgr|qu01|ure)/)||[])[1];
      const repId={supp:scene.supply,lure:scene.lure,ure:scene.lure,we01:scene.melee,
        we02:scene.ranged,fein:scene.feint[0],trea:'moneys',upgr:'key',
        qu01:(d.it.name.split('&')[1]||'').replace(/\d+$/,'')}[cat];
      const drawId = (d.it.drawnId && ITEM_INFO[d.it.drawnId]) ? d.it.drawnId : repId;
      const info=ITEM_INFO[drawId]; // 第二十二輪 A 身分已定案畫實際道具
      if(info) drawIconFit(iconPath(info.icon),sx,sy-14,34, stripWOf(drawId)); // C-08
      coverRedraw(d.px, d.py, [sx - 17, sy - 31, 34, 34]);
    } else if (d.kind === 'player') {
      // 第八輪映射：攻擊 bbba（seq1101，非 stab 站立環視）、移動 runa
      // （seq1011）/躡腳 walk（seq1014）、站立 staa idle 幀序、偽裝站立專用圖
      let pSeq = null, pStrip = null; // r26 A-040 cover rect 依實際圖
      if (p.dead) { pSeq = 1032; drawSeqId('SANT', 1032, p.dir,
        5.0 - Math.max(0, p.deadT || 0), sx, sy, false); } // deat seq1032 播一次停末幀
      else if (state.hurtT > 0) { pSeq = 1111;
        drawSeqId('SANT', 1111, p.dir, 0.833 - state.hurtT, sx, sy, false);
      } else if (state.pushing) { // 第二十輪 A pushing>偽裝/actionAnim
        pStrip = 'SANTpush0000';
        drawChar('SANT', 'SANTpush0000', p.dir, p.pushElapsed || 0, sx, sy);
      } else if (p.attackT > 0) { // 第二十輪 A attack>cast actionAnim
        const wv = weaponVis() || {attack:'SANTbbba0000',fps:8,dur:0.875};
        pStrip = wv.attack;
        drawChar('SANT', wv.attack, p.dir,
          (p.attackDur||wv.dur) - p.attackT, sx, sy, false);
      } else if (state.actionAnim && !(p.moving &&
          [1007, 1005, 1231].includes(state.actionAnim.seq))) {
        // 第十九輪 A：stab/happ/surp 不設 situation，移動時新 motion 取代，
        // 繪製讓移動圖，不滑行播動作至播完
        const aa = state.actionAnim;
        if (aa.seq) { pSeq = aa.seq; drawSeqId('SANT', aa.seq, p.dir, aa.dur - Math.max(0, aa.t), sx, sy, false); }
        else { pStrip = aa.act; drawChar('SANT', aa.act, p.dir, aa.dur - Math.max(0, aa.t), sx, sy, false); }
      } else if (state.disguise) {
        // B097-100 偽裝外觀逐種：stree stst/stwa、snow shso/shwa、
        // wbox bost/bowa、paint scst/scwa（seq1201-1214）
        const DISG = { stree:['SANTstst0000','SANTstwa0000'],
          snow:['SANTshso0000','SANTshwa0000'], wbox:['SANTbost0000','SANTbowa0000'],
          paint:['SANTscst0000','SANTscwa0000'] };
        if (DISG[state.disguise]) {
          pStrip = DISG[state.disguise][p.moving?1:0];
          drawChar('SANT', pStrip, p.dir,
            p.moving ? (p.moveElapsed||0) : (p.standElapsed||0), sx, sy);
        } else {
          const base = state.disguise === 'dino' ? 'dino' :
                       state.disguise === 'scare' ? 'scar' : 'santba';
          const act = base === 'santba'
            ? (p.moving ? 'santbaru0000' : 'santbast0000')
            : base + (p.moving ? 'walk0000' : 'stop0000');
          pStrip = act;
          drawChar('SANT', act, p.dir, p.moving ? (p.moveElapsed||0) : (p.standElapsed||0), sx, sy);
        }
      } else if (p.moving) {
        const wv = weaponVis();
        pStrip = p.tiptoe ? 'SANTwalk0000' : (wv ? wv.move : 'SANTruna0000');
        drawChar('SANT', pStrip, p.dir, p.moveElapsed || 0, sx, sy);
      } else {
        const wv = weaponVis();
        pStrip = wv ? wv.stand : 'SANTstaa0000';
        drawChar('SANT', pStrip, p.dir, p.standElapsed || 0, sx, sy);
      }
      // 受傷不加自創紅閃（C088）；r26 A-040 rect 依實際 seq/strip
      // （stand look 交替 seq 聯集，武器站立 seq 同理）
      { let pr = pSeq ? seqRect('SANT', pSeq, sx, sy)
                      : stripRect('SANT', pStrip, sx, sy);
        if (!pSeq && pStrip && !p.moving) {
          const sid = SEQ_BY_STRIP['SANT|' + pStrip];
          if (sid && seqOf('SANT', sid + 1) &&
              [1001, 1003, 1043, 1008].includes(sid))
            pr = unionRect(pr, seqRect('SANT', sid + 1, sx, sy, pr));
        }
        coverRedraw(d.px, d.py, pr); }
    }
  });
  if (!showUi) return; // 商店/拉霸底層不透 HUD/對話/toast（C091）
  drawHud();
  drawPanel();
  drawDialog();
  if (state.hintFx) { // 第十六輪 B 開門失敗浮動圖示（時長2.5s推定明標）
    const hi = ui(state.hintFx.img);
    if (hi.complete && hi.naturalWidth) {
      const rise = (2.5 - state.hintFx.t) * 12;
      ctx.save(); ctx.globalAlpha = Math.min(1, state.hintFx.t);
      ctx.drawImage(hi, VW/2 - hi.naturalWidth/2, VIEW_H/2 - 90 - rise); // r32
      ctx.restore();
    }
  }
  if (state.messageT > 0 && !state.dialog) {
    // toast 為追加提示（C085 部分）：縮小並只在遊戲畫面（C068）
    let toastPx = 16; // 第二十輪 D 長訊息縮字不溢出框
    ctx.font = toastPx + 'px "Microsoft JhengHei",sans-serif';
    while (ctx.measureText(state.message).width > Math.min(596, VW - 44) && toastPx > 11) { // r32
      toastPx--; ctx.font = toastPx + 'px "Microsoft JhengHei",sans-serif'; }
    const tw=Math.min(624, VW - 16, ctx.measureText(state.message).width+28); // r32
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect((VW-tw)/2, VIEW_H-40, tw, 30);
    ctx.textAlign='center';
    ctx.fillStyle = '#ffe9a8'; // r25 C-08 toast 已有底框，純 fill 不描邊
    ctx.fillText(state.message, VW/2, VIEW_H-19);
    ctx.textAlign='left';
  }
}
function moneyText(v) { // r31 B31-01/B31-03 原版 0x435dae：>=1000000 顯示 %dM（整除百萬），否則 %d
  v = Math.floor(v || 0);
  return v >= 1000000 ? Math.floor(v / 1000000) + 'M' : String(v);
}
function drawHud() {
  ctx.font = 'bold 18px "Microsoft JhengHei",sans-serif';
  // r31 B31-03：原版金錢顯示 0x435ce0——money 精靈（+0x1090，載入名
  // 'money' 0x42a577）繪於 (0,0)、數字 x=精靈寬+4、%d/%dM；本作左上角
  // 有 r31 使用者追加漢堡鈕，圖示/數字右移 44px 避讓（追加優先明標），
  // _money strip 320x47=10幀、取首幀 32x47
  const _mi = img('image/object/_money.webp');
  // r32：漢堡鈕 46 CSS px，邏輯偏移依顯示縮放換算，手機不遮金錢/禮物 HUD
  const hudOff = Math.max(44, Math.ceil(54 * VW / Math.max(1, cv.clientWidth || VW)));
  if (_mi.complete && _mi.naturalWidth)
    ctx.drawImage(_mi, 0, 0, 32, 47, hudOff, 0, 32, 47);
  textStroke(moneyText(state.money), hudOff + 36, 30, '#ffd76a');
  textStroke('禮物 ' + state.presents, hudOff, 68);
  const sockText = '襪子 ' + state.socksDone + '/' + state.socksTotal;
  textStroke(sockText, VW - 14 - ctx.measureText(sockText).width, 26); // r32 右緣
  // 第十八輪 D：移除 HUD 重複鑰匙圖×N（MainPanel 已有鑰匙圖，無數量字證據）
  ctx.textAlign = 'center';
  // r32 A-045：橫版 touch centerBar 頂中央 pill 不遮秒數，秒數下移避讓
  const timerY = (document.body.classList.contains('touch') &&
    cv.clientWidth > cv.clientHeight)
    ? Math.max(26, Math.ceil(56 * VH / Math.max(1, cv.clientHeight))) : 26;
  if (state.disguise)
    textStroke(Math.ceil(state.disguiseT) + ' 秒', VW/2, timerY, '#aee2ff'); // r32
  else if (state.equipped)
    textStroke(Math.ceil(state.equipT) + ' 秒', VW/2, timerY, '#ffd76a'); // r32
  ctx.textAlign = 'left';
  // 躡腳不加非原版文字（C084）
}
function drawPanel() {
  drawImg(ui('panel-back'), OX, VIEW_H, W, PANEL_H); // r32 面板640寬置中不變形，兩側場景延伸
  // 生命條：起點(174,33) 213x32，水平位移裁切（已證實）
  const blood = ui('panel-blood');
  if (blood.complete && blood.naturalWidth) {
    const off = Math.round(213 * (1 - Math.max(0, Math.min(100, state.hp)) / 100)); // 第十八輪 D 整數裁切
    if (off < 213) ctx.drawImage(blood, off, 0, 213 - off, 32, OX + 174 + off, VIEW_H + 33, 213 - off, 32); // r32
  }
  // 不疊生命/金幣非原版文字壓血條（C075）
  // 第十七輪 C：六格 rect 原版表（0x410b70）30x30、圖示原尺寸置中（0x410320）、
  // 數量 "%2d" 同名總數（面板+裝備+背包，0x4039a0），空格不畫不顯示0
  const slotRect = [[242,87],[289,76],[335,87],[381,75],[427,62],[467,87]];
  for (let i = 0; i < 6; i++) {
    const [rx, ry] = [OX + slotRect[i][0], VIEW_H + slotRect[i][1]]; // r32
    const id = state.slots[i];
    if (id && ITEM_INFO[id]) {
      const c = iconImg(iconPath(ITEM_INFO[id].icon));
      if (c) ctx.drawImage(c, rx + Math.floor((30 - c.width) / 2),
                              ry + Math.floor((30 - c.height) / 2));
      let n = 0;
      state.slots.forEach(x => { if (x === id) n++; });
      (state.backpack || []).forEach(x => { if (x === id) n++; });
      if (state.equipped === id) n++;
      if (state.disguise === id) n++;
      ctx.font = 'bold 14px "Microsoft JhengHei",sans-serif';
      ctx.textAlign = 'center';
      textStroke(String(n).padStart(2, ' '), rx + 15, ry + 30 - 2, '#fff', 1); // r25 C-07 面板小字描邊減細
      ctx.textAlign = 'left';
    }
  }
  // MainPanel.mrf：q 133,71 46x47（hover Q0002）、鑰匙 36,62、七指示燈暗態
  const qHover = hoverPos && hoverPos.x>=OX+133&&hoverPos.x<=OX+179&& // r32
                 hoverPos.y>=VIEW_H+71&&hoverPos.y<=VIEW_H+118;
  drawImg(ui(state.qLit ? 'panel-santa' : qHover ? 'panel-Q0002' : 'panel-Q0001'), // 第十八輪 D Q點亮=接任務旗標
          OX + 133, VIEW_H+71, 46, 47); // 第十七輪 C Q 狀態圖 [Q0001,santa,Q0001] r32
  drawImg(ui(state.keyCount>0?'panel-key':'panel-keyb'), OX + 36, VIEW_H+62, 28, 42); // r32
  // 第十六輪 D：七指示燈=鑰匙門進度（0x4100c0）：opened 亮、total 內暗、超額隱藏
  const keyDoors = state.doors.filter(d=>d.keyDoor);
  const keyOpened = keyDoors.filter(d=>d.opened).length;
  [[14,77],[18,63],[30,51],[44,47],[60,52],[71,63],[75,78]].forEach((pt,i)=>{
    if (i >= keyDoors.length) return;
    drawImg(ui(i < keyOpened ? 'panel-light0'+(i+1) : 'panel-0'+(i+1)), OX + pt[0], VIEW_H+pt[1]); // r32
  });
  // 小地圖 mapbox + mini 圖 + 玩家點（C079，落點依面板右圓量測推定）
  const mini=img('image/map/'+state.mapCode+'_mini.jpg');
  ctx.save();
  ctx.beginPath(); ctx.arc(OX + 586,VIEW_H+71,42,0,Math.PI*2); ctx.clip(); // r32
  if (mini.complete&&mini.naturalWidth)
    ctx.drawImage(mini,OX + 544,VIEW_H+29,85,86); // r32
  const b=state.map.bounds;
  if (b) {
    const mx=OX + 544+85*(state.player.x-b[0])/Math.max(1,b[2]-b[0]); // r32
    const my=VIEW_H+29+86*(state.player.y-b[1])/Math.max(1,b[3]-b[1]);
    ctx.fillStyle='#ff3b30'; ctx.beginPath();
    ctx.arc(Math.max(OX + 548,Math.min(OX + 624,mx)),Math.max(VIEW_H+33,Math.min(VIEW_H+109,my)),4,0,Math.PI*2); // r32
    ctx.fill(); ctx.strokeStyle='#fff'; ctx.lineWidth=1.5; ctx.stroke();
  }
  ctx.restore();
  drawImg(ui('mapbox'), OX + 544, VIEW_H+28, 85, 86); // r32
}

// ---------- 結算 / 存檔 ----------
function drawResults() {
  // 第十八輪 C 結算 MRF 全表重寫（Finish01/02/03.mrf 解析+loader 0x40b240+
  // Process 0x416e50）：寶寶完成=100x、未完成=000x（更正第十六輪相反推定）；
  // 逐隻座標、幀序全 12fps、揭示前靜態 0000、首件約1.8s、等級第 total+1 tick。
  drawImg(ui('finish-back'), 0, 0, W, H);
  const r = state.result || { success:true, grade:0, socks:0, total:0, mapCode:'0101' };
  const grade = r.grade ?? (r.success?0:2);
  const total=Math.min(7,r.total||0), done=Math.min(total,r.socks||0);
  if (!r._t0) r._t0 = state.time;
  const el = state.time - r._t0;
  const shown = total===0 ? 0 : Math.max(0, Math.min(total, Math.floor(el - 0.8)));
  const graded = total>0 && el >= total + 1.8;
  const area=(r.mapCode||'0101').slice(0,2);
  const babyName = area==='02' ? 'baby03' : area==='03' ? 'baby02' : 'baby01';
  const BABY_POS = {
    '01': [[163,290],[228,290],[291,290],[353,290],[419,289],[483,289],[549,288]],
    '02': [[147,294],[212,294],[277,294],[343,294],[407,294],[471,294],[535,293]],
    '03': [[161,288],[224,287],[288,287],[352,286],[417,284],[482,283],[548,283]] }[area] ||
    [[163,290],[228,290],[291,290],[353,290],[419,289],[483,289],[549,288]];
  const santaPos = area==='02' ? [1,101] : area==='03' ? [1,103] : [0,99];
  const enterPos = area==='02' ? [16,384] : area==='03' ? [16,386] : [15,376];
  const drawEnter = () => drawImg(ui('enter-000'+([1,0][Math.floor(state.time*12)%2])),
                                  enterPos[0], enterPos[1], 148, 42);
  if (area !== '01') drawEnter(); // 02/03 enter 在 santa 前（MRF 元素序）
  // 等級/結果底圖 (13,9,164x74)，等級幀序 [2,1]@12fps
  if (graded) drawImg(ui(['rgood','rsoso','rbad'][grade]+'000'+([2,1][Math.floor(state.time*12)%2])), 13, 9, 164, 74);
  else drawImg(ui('result-back'), 13, 9, 164, 74);
  // 襪：未揭示/未完成靜態0000；完成 [5,2,3,4,1]@12fps 播一次停0001
  for (let i=0;i<total;i++) {
    let f = 0;
    if (i < shown && i < done) {
      const tick = Math.floor((el - 1.8 - i) * 12);
      f = [5,2,3,4,1][Math.min(4, Math.max(0, tick))];
    }
    drawImg(ui('sock'+(i+1)+'-000'+f), 178+i*63, 9, 63, 197);
  }
  // 寶寶：未揭示靜態0000；完成100x[5,1,2,3,4,0]、未完成000x[6,2,3,4,5,1]
  // （01區寶寶6未完成5幀[6,3,4,5,2]）@12fps 循環
  for (let i=0;i<total;i++) {
    let name = babyName+'-0000';
    if (i < shown) {
      const t12 = Math.floor(state.time*12);
      if (i < done) name = babyName+'-100'+[5,1,2,3,4,0][t12%6];
      else if (area==='01' && i===5) name = babyName+'-000'+[6,3,4,5,2][t12%5];
      else name = babyName+'-000'+[6,2,3,4,5,1][t12%6];
    }
    drawImg(ui(name), BABY_POS[i][0], BABY_POS[i][1]);
  }
  // 聖誕老人：揭示前 santa-0000 自始顯示；graded 後 good/soso/bad 動畫12fps
  if (!graded) drawImg(ui('santa-0000'), santaPos[0], santaPos[1], 188, 300);
  else if (grade===0) drawImg(ui('happy-000'+[7,1,2,3,4,5,6,0][Math.floor(state.time*12)%8]), santaPos[0], santaPos[1], 188, 300);
  else if (grade===1) drawImg(ui('unhappy-000'+[4,1,2,3,0][Math.floor(state.time*12)%5]), santaPos[0], santaPos[1], 188, 300);
  else {
    const seq = area==='02' ? [4,2,3,1] : [4,1,2,3,0];
    drawImg(ui('unhappy-100'+seq[Math.floor(state.time*12)%seq.length]), santaPos[0], santaPos[1], 188, 300);
  }
  if (area === '01') drawEnter();
}
function saveGame(slot) {
  snapshotMapState();
  // 第十九輪 C：原版存檔截圖中央 rect(160,120)-(480,360) 縮 84x63（0x43e67a）；
  // 存檔當下在選單畫面，先重繪遊戲一幀再裁切（推定近似原版時機）
  let preview = null;
  try {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); // r32 存檔畫面 translate 中先還原
    drawGame(false);
    const pc = document.createElement('canvas'); pc.width = 84; pc.height = 63;
    // r32 中央 320x240 裁切（原版 rect(160,120)-(480,360) 於延伸視野取中央）
    pc.getContext('2d').drawImage(cv, Math.round((VW - 320) / 2),
      Math.round((VH - 240) / 2), 320, 240, 0, 0, 84, 63); // r32 A-103 原版 rect 取景
    ctx.restore();
    preview = pc.toDataURL('image/jpeg', 0.8);
  } catch (e) { preview = null; }
  const data = { mapCode: state.mapCode, hp: state.hp, money: state.money,
                 presents: state.presents, presentKinds: state.presentKinds,
                 slots: state.slots, equipped: state.equipped,
                 equipT: state.equipT, disguise: state.disguise, disguiseT: state.disguiseT,
                 backpack: state.backpack, mapState: state.mapState,
                 keyCount: state.keyCount, progress: progressCode(), arrive: state.arrive,
                 questState: state.questState, inventory: state.inventory,
                 introSeen: state.introSeen, visited: state.visited,
                 barDisabled: state.barDisabled, freeSlots: state.freeSlots, qLit: !!state.qLit,
                 x: state.player.x, y: state.player.y, dir: state.player.dir,
                 slotState: state.slot.spinning ? {spinning:true,t:state.slot.t,
                   spinT:state.slot.spinT, // r29 B-04 同一局還原
                   finalReels:state.slot.finalReels ? [...state.slot.finalReels] : null,
                   free:!!state.slot.free,reels:[...state.slot.reels]} : null,
                 pendingLure: state.pendingLure,
                 preview, displayName: MAP_NAMES[state.mapCode] || state.mapCode };
  let ok = lsSet('xmas_save_'+slot, JSON.stringify(data));
  if (!ok && data.preview) { data.preview = null; // 第二十一輪 C-07 去 preview 重試
    ok = lsSet('xmas_save_'+slot, JSON.stringify(data)); }
  if (ok) showMessage('已存檔到欄位 ' + (slot + 1) + '（' +
    (MAP_NAMES[state.mapCode]||state.mapCode) + ' 金幣' + state.money + '）');
  else showMessage('存檔失敗：瀏覽器儲存不可用');
  saveSettings();
  return ok;
}
function loadGame(slot) {
  const raw = lsGet('xmas_save_' + slot);
  if (!raw) { showMessage('這個欄位沒有存檔'); return false; }
  let d;
  try { d = JSON.parse(raw); } catch(e) {
    showMessage('存檔損壞，無法讀取'); return false; // C127
  }
  // schema 驗證 + 預設值（C128）
  if (!d || typeof d!=='object' || !D.maps[d.mapCode]) {
    showMessage('存檔損壞，無法讀取'); return false;
  }
  const num=(v,def)=>isFinite(+v)?+v:def;
  // r29 B-03：hp<=0 存檔拒讀（不進遊戲首幀死亡、不寫 hp0 checkpoint）
  if (d.hp !== undefined && num(d.hp, 100) <= 0) {
    showMessage('存檔損壞，無法讀取'); return false;
  }
  // r29 B-02：讀檔失敗完整回滾——備份全部 state 欄位（淺拷貝；loadMap
  // 以新物件取代 map/player/ents/alt 等，舊參照不受污染），可變純
  // 資料欄（mapState/visited/entrySave/questState 等）另深拷貝，
  // throw 時 slot/dialog/shop/result/player/map 一併還原不半還原
  const _deep = o => o == null ? o : JSON.parse(JSON.stringify(o));
  const backup = { ...state };
  ['mapState','visited','entrySave','questState','inventory','introSeen',
   'presentKinds','slots','backpack','arrive'].forEach(k => backup[k] = _deep(state[k]));
  state.hp=Math.max(0,Math.min(100,num(d.hp,100)));
  state.money=Math.min(999999999,Math.floor(Math.max(0,num(d.money,0)))); // r31 B31-01 原版 %dM 顯示，上限放寬不截百萬
  state.presents=Math.min(900,Math.floor(Math.max(0,num(d.presents,0))));
  state.slots=Array.isArray(d.slots)
    ? [0,1,2,3,4,5].map(i=>{ const id=d.slots[i];
        return (ITEM_INFO[id] &&
          ['supply','lure','feint','melee','ranged'].includes(ITEM_INFO[id].kind) &&
          slotIndexOf(ITEM_INFO[id])===i) ? id : null; }) // 第二十一輪 C-02
    : [null,null,null,null,null,null]; // 第十九輪 C：格位 kind 驗證
  state.equipped=(ITEM_INFO[d.equipped] &&
    ['melee','ranged'].includes(ITEM_INFO[d.equipped].kind))?d.equipped:null;
  state.equipT=state.equipped?Math.min(120,Math.max(0,num(d.equipT,0))):0;
  if (state.equipped && state.equipT<=0) state.equipped=null;
  state.disguise=(ITEM_INFO[d.disguise]&&ITEM_INFO[d.disguise].kind==='feint')?d.disguise:null; // C118+第十九輪 kind 驗證
  state.disguiseT=state.disguise?Math.min(120,Math.max(0,num(d.disguiseT,0))):0;
  if (state.disguise && state.disguiseT<=0) state.disguise=null;
  // r26 B-107：先 slice 上限再 filter，crafted 超長陣列成本有界
  state.backpack=Array.isArray(d.backpack)?d.backpack.slice(0,9000).filter(id=>ITEM_INFO[id]&&
    ['supply','lure','feint','melee','ranged'].includes(ITEM_INFO[id].kind)):[]; // 第十九輪 C
  state.mapState=(d.mapState&&typeof d.mapState==='object')?d.mapState:{};
  state.keyCount=Math.min(99,Math.floor(Math.max(0,num(d.keyCount,d.hasKey?1:0))));
  state.progress=PROGRESS_ORDER.includes(d.progress)?d.progress:'0000';
  // V11 逐欄 schema 驗證，防 arrive=["9999"] 使 P 爆炸等損壞存檔
  const validCodes = Object.keys(D.maps);
  // r25 B V-11：arrive 去重且長度<=11（地圖數）
  // r26 B-108：先 slice 上限再驗證去重
  state.arrive=Array.isArray(d.arrive)
    ? [...new Set(d.arrive.slice(0,110).filter(a=>validCodes.includes(a)))].slice(0,11) : [];
  const cleanObj=(o,ok)=>{ const r={}; if(o&&typeof o==='object')
    Object.keys(o).forEach(k=>{ if(ok(k,o[k])) r[k]=o[k]; }); return r; };
  state.questState={};
  if (d.questState && typeof d.questState==='object')
    Object.keys(d.questState).forEach(k=>{
      if (!QUEST_BY_ID[k]) return;
      const v=d.questState[k];
      let n=[1,2,3].includes(v)?v:v==='active'?1:v==='done'?3:v==='given'?3:0;
      // r26 B-110：crafted continue status2 正規化為 1，可給物結案
      if (n === 2 && QUEST_BY_ID[k].present === 'continue') n = 1;
      if (n) state.questState[k]=n;
    });
  // r25 B V-10：舊/缺失 questState 補 talk 與 A-0101 初始 status2
  // （同 initQuestState；已有紀錄含完成 3 不覆寫）
  D.quests.forEach(q => { if (!q.present && !state.questState[q.id])
    state.questState[q.id] = 2; });
  if (!state.questState['A-0101']) state.questState['A-0101'] = 2;
  state.inventory=cleanObj(d.inventory,(k,v)=>ITEM_INFO[k]&&
    ITEM_INFO[k].kind==='quest'&&!['skull','croco','bear'].includes(k)&&
    isFinite(v)&&v>=0); // 第二十輪 C panel/娃娃不入 inventory
  // r24 V-14：inventory 每種 clamp<=900，防 crafted 值破壞 have 恰等/溢位
  Object.keys(state.inventory).forEach(k=>
    state.inventory[k]=Math.min(900,Math.floor(state.inventory[k])));
  { // r25 B V-13：inventory 總和截<=900（EQUIP 900 容器語意，同 presentKinds）
    let remain = 900;
    Object.keys(state.inventory).forEach(k => {
      state.inventory[k] = Math.min(remain, state.inventory[k]);
      remain -= state.inventory[k]; }); }
  state.introSeen=cleanObj(d.introSeen,(k,v)=>QUEST_BY_ID[k]&&!!v);
  state.visited=cleanObj(d.visited,(k,v)=>validCodes.includes(k)&&!!v);
  state.mapState=cleanObj(state.mapState,k=>validCodes.includes(k));
  // 第二十輪 C mapState 內層 schema：pathIdx 整數、cells 數值界內、布林陣列
  Object.entries(state.mapState).forEach(([msCode,ms])=>{
    if (!ms||typeof ms!=='object') return;
    // r24 V-17：座標以該圖 bounds±256 為界（同 spawn 容差），界外丟棄回原位
    const _mb=(D.maps[msCode]||{}).bounds;
    const inBounds=(x,y)=>!_mb||(x>=_mb[0]-256&&x<=_mb[2]+256&&y>=_mb[1]-256&&y<=_mb[3]+256);
    // r25 B V-15/V-17/V-19：crafted 陣列截到該圖實際長度（上限以資料
    // 物件計數推導），防記憶體/存檔膨脹與逐幀清理成本
    const _mm = D.maps[msCode] || {};
    const _objCount = pred => (_mm.objects || []).filter(o => {
      const df = (_mm.defs || {})[o[0]]; return df && pred(df); }).length;
    // r30 B30-01/E G-23/G-24：items 上限移出註解；plainDoors/unnamedOps
    // caps 改與 state 同口徑（全物件-具名），crafted 截斷不寬鬆
    const _namedDoorN = (_mm.named || []).filter(n => { const df = (_mm.defs || {})[n.defi];
      return df && df.name.startsWith('_door'); }).length;
    const _leverN = (_mm.named || []).filter(n => { const df = (_mm.defs || {})[n.defi];
      return df && df.name.startsWith('_OP'); }).length;
    const _caps = {
      socks: _objCount(df => df.name.startsWith('_sock')),
      boxes: _objCount(df => df.name.startsWith('_good') || df.name.startsWith('_bad')),
      doors: _namedDoorN,
      plainDoors: Math.max(0, _objCount(df => df.name.startsWith('_door')) - _namedDoorN),
      levers: _leverN,
      unnamedOps: Math.max(0, _objCount(df => df.name.startsWith('_OP')) - _leverN),
      ents: (_mm.ents || []).reduce((a,e)=>a+Math.max(1,e.f||1),0),
      items: (_mm.items || []).length,
      push: (_mm.dyn_push || []).length,
      pushObj: _objCount(df => df.f13 === 32),
    };
    ['socks','boxes','doors','plainDoors','levers','unnamedOps'].forEach(k=>{
      if (Array.isArray(ms[k])) ms[k]=ms[k].slice(0,_caps[k]).map(v=>!!v);
      else delete ms[k]; });
    if (Array.isArray(ms.ents)) ms.ents = ms.ents.slice(0, _caps.ents);
    if (Array.isArray(ms.items)) ms.items = ms.items.slice(0, _caps.items);
    if (Array.isArray(ms.push)) ms.push = ms.push.slice(0, _caps.push);
    if (Array.isArray(ms.pushObj)) ms.pushObj = ms.pushObj.slice(0, _caps.pushObj);
    if (Array.isArray(ms.ents)) ms.ents=ms.ents.map(e=>
      (e&&isFinite(e.x)&&isFinite(e.y))?{x:+e.x,y:+e.y,
        src:isFinite(e.src)?Math.floor(e.src):null,copy:isFinite(e.copy)?Math.floor(e.copy):0,
        pathIdx:Math.max(0,Math.floor(+e.pathIdx||0)),
        dir:[0,1,2,3].includes(e.dir)?e.dir:null, // r30 B30-04 白名單
        dir8:(Number.isInteger(e.dir8)&&e.dir8>=0&&e.dir8<=7)?e.dir8:null,
        state:['sleep','ritual','idle','patrol'].includes(e.state)?e.state:'idle'}:null);
    if (Array.isArray(ms.push)) ms.push=ms.push.map((sv,pi2)=>{
      if (!sv||!Array.isArray(sv.wp)||!Array.isArray(sv.ap)||!Array.isArray(sv.cells))
        return null;
      if (!isFinite(sv.wp[0])||!isFinite(sv.wp[1])||!inBounds(+sv.wp[0],+sv.wp[1])||
          !(sv.ap[0]>=0&&sv.ap[0]<120&&sv.ap[1]>=0&&sv.ap[1]<360)) return null; // r24 V-17
      // r25 V-17：cells 截原 footprint 長度並去重
      const _cellCap = (((_mm.dyn_push || [])[pi2] || {}).cells || []).length || 25;
      const _seenCell = new Set();
      // r26 B-117：cells 先 slice 上限再清理，crafted 超長成本有界
      const cells=sv.cells.slice(0, Math.max(25, _cellCap)).filter(c=>Array.isArray(c)&&isFinite(c[0])&&isFinite(c[1])&&
        c[0]>=0&&c[0]<120&&c[1]>=0&&c[1]<360)
        .map(c=>[Math.floor(c[0]),Math.floor(c[1])])
        .filter(c=>{ const k=c[0]+','+c[1];
          if (_seenCell.has(k)) return false; _seenCell.add(k); return true; })
        .slice(0, _cellCap);
      return {wp:[+sv.wp[0],+sv.wp[1]],ap:[Math.floor(+sv.ap[0]),
        Math.floor(+sv.ap[1])],cells}; });
    if (Array.isArray(ms.pushObj)) ms.pushObj=ms.pushObj.map(o=>
      (Array.isArray(o)&&isFinite(o[0])&&isFinite(o[1])&&inBounds(+o[0],+o[1]))
        ?[+o[0],+o[1]]:null); // r24 V-17 界外丟棄，restore 保留原物件座標
    // 第二十一輪 C-10：items/lures/drops/socksDone 清理、座標界
    // 第二十二輪 C V-02：保留 {taken,drawnId} 物件（舊 !!v 使地面道具全消失）
    if (Array.isArray(ms.items)) ms.items = ms.items.map((v,i) => {
      // r24 V-18：drawnId 須與該地面道具類別 kind 相符，跨類丟棄重抽
      const srcItem = ((D.maps[msCode]||{}).items||[])[i];
      const wantKind = srcItem ? drawnKindOf(srcItem.name) : null;
      return v === true ? true : (v && typeof v === 'object')
        ? { taken: !!v.taken,
            drawnId: (v.drawnId && ITEM_INFO[v.drawnId] &&
              ITEM_INFO[v.drawnId].kind === wantKind) ? v.drawnId : null }
        : false; });
    else delete ms.items;
    if (isFinite(ms.socksDone)) ms.socksDone = Math.max(0, Math.floor(ms.socksDone));
    else delete ms.socksDone;
    // r25 B V-21：drops 座標與飛行落點以該圖 bounds±256 驗界（同 spawn）
    const cleanDrop = d => (d && ITEM_INFO[d.id] && isFinite(d.x) && isFinite(d.y) &&
      inBounds(+d.x, +d.y) &&
      (!isFinite(d.tx) || !isFinite(d.ty) || inBounds(+d.tx, +d.ty)))
      ? { id:d.id, x:+d.x, y:+d.y, flyT:Math.max(0,Math.min(2,+d.flyT||0)),
          tx:isFinite(d.tx)?+d.tx:+d.x, ty:isFinite(d.ty)?+d.ty:+d.y } : null;
    if (Array.isArray(ms.drops)) ms.drops = ms.drops.slice(0,900).map(cleanDrop).filter(Boolean);
    else delete ms.drops;
    if (Array.isArray(ms.lures)) ms.lures = ms.lures.slice(0,900).filter(l =>
      l && ITEM_INFO[l.id] && ITEM_INFO[l.id].kind==='lure' &&
      isFinite(l.x) && isFinite(l.y) && inBounds(+l.x, +l.y) && // r25 V-22
      isFinite(l.t) && l.t > 0 && l.t <= 60)
      .map(l=>({x:+l.x,y:+l.y,t:+l.t,id:l.id}));
    else delete ms.lures;
    // r24 V-17：ents 界外丟棄該筆（restore 保留出生 path 位置），不歸0,0
    if (Array.isArray(ms.ents)) ms.ents = ms.ents.map(e =>
      (e && inBounds(e.x, e.y)) ? e : null);
  });
  state.barDisabled=!!d.barDisabled; state.freeSlots=Math.min(99,Math.floor(Math.max(0,num(d.freeSlots,0))));
  state.qLit = d.qLit !== undefined ? !!d.qLit
    : Object.values(state.questState).some(v=>v===1); // 第十九輪 D：舊存檔 Q 燈遷移
  // 第十七輪 C：設定在 option.opt 與存檔分離，讀檔不覆寫設定
  // 第二十二輪 C：spawn 界外改 BIRTH（防虛空軟鎖）
  const _b=(D.maps[d.mapCode]||{}).bounds;
  const spawn=(isFinite(d.x)&&isFinite(d.y)&&(!_b||
    (+d.x>=_b[0]-256&&+d.x<=_b[2]+256&&+d.y>=_b[1]-256&&+d.y<=_b[3]+256)))
    ?[+d.x,+d.y]:undefined;
  state.presentKinds = (d.presentKinds && typeof d.presentKinds==='object')
    ? cleanObj(d.presentKinds,(k,v)=>['skull','croco','bear'].includes(k)&&isFinite(v)&&v>=0) : {};
  { // r24 V-15：presentKinds 每種 clamp 且總和<=900
    let remain = 900;
    ['skull','croco','bear'].forEach(k=>{
      if (state.presentKinds[k] == null) return;
      state.presentKinds[k] = Math.min(remain, Math.floor(state.presentKinds[k]));
      remain -= state.presentKinds[k]; }); }
  { const sum=Object.values(state.presentKinds).reduce((a,b)=>a+b,0);
    // r26 B-114：crafted presentKinds={} 不使 presents 歸 0，比照缺失補 skull
    if (d.presentKinds && typeof d.presentKinds==='object' && (sum > 0 || !state.presents))
      state.presents=sum; // 第二十輪 C presents/kinds 總和校正
    else if (state.presents>0) state.presentKinds={skull:state.presents}; }
  if (state.equipped && state.disguise) { state.disguise=null; state.disguiseT=0; } // 互斥清理
  state.backpack = state.backpack.slice(0,900);
  state.mapCode=null; // 避免 snapshot 蓋掉讀入的 mapState
  try { loadMap(d.mapCode, spawn); }
  catch(e) { // r29 B-02 全欄回滾（見 backup 註解）
    Object.assign(state, backup);
    showMessage('存檔損壞，無法讀取'); return false; }
  if ([0,1,2,3].includes(d.dir)) state.player.dir = d.dir;
  if (d.slotState && d.slotState.spinning && d.mapCode==='0000' &&
      !state.barDisabled && (!d.slotState.free || state.freeSlots>0))
    // 第二十輪 C 拉霸轉動中存檔還原；第二十二輪 C 驗小鎮/免費次數
    state.slot={reels:(Array.isArray(d.slotState.reels)?d.slotState.reels:[0,0,0])
        .slice(0,3).map(v=>Math.max(0,Math.min(3,Math.floor(+v||0)))), // C-09
      // r29 B-04：還原定案 finalReels 與 spinT，同一局不重抽刷獎
      finalReels:(Array.isArray(d.slotState.finalReels)&&d.slotState.finalReels.length===3)
        ? d.slotState.finalReels.map(v=>Math.max(0,Math.min(3,Math.floor(+v||0)))) : null,
      spinning:true,t:Math.max(0.1,Math.min(3,num(d.slotState.t,3))),
      spinT:Math.max(0,Math.min(3,num(d.slotState.spinT,0))),lever:true,
      free:!!d.slotState.free};
  state.pendingLure=(d.pendingLure&&ITEM_INFO[d.pendingLure.id]&&
    ITEM_INFO[d.pendingLure.id].kind==='lure' && // 第二十一輪 C-09
    isFinite(d.pendingLure.x)&&isFinite(d.pendingLure.y)&&
    // r25 B V-23：pendingLure 座標以該圖 bounds±256 驗界
    (!_b || (+d.pendingLure.x>=_b[0]-256&&+d.pendingLure.x<=_b[2]+256&&
            +d.pendingLure.y>=_b[1]-256&&+d.pendingLure.y<=_b[3]+256)) &&
    isFinite(d.pendingLure.t)&&isFinite(d.pendingLure.dur))
    ? {t:Math.max(0,Math.min(2,+d.pendingLure.t)),x:+d.pendingLure.x,
       y:+d.pendingLure.y,dur:Math.max(0,Math.min(60,+d.pendingLure.dur)),
       sx:isFinite(d.pendingLure.sx)?+d.pendingLure.sx:+d.pendingLure.x,
       sy:isFinite(d.pendingLure.sy)?+d.pendingLure.sy:+d.pendingLure.y,
       total:isFinite(d.pendingLure.total)?Math.max(0.01,Math.min(2,+d.pendingLure.total))
         :Math.max(0.01,Math.min(2,+d.pendingLure.t)),
       // r29 A-07：cast/fly 分段欄位還原（舊存檔無 flyT 以 total-0.375 推）
       castT:isFinite(d.pendingLure.castT)?Math.max(0,Math.min(0.375,+d.pendingLure.castT)):0.375,
       flyT:isFinite(d.pendingLure.flyT)?Math.max(0,Math.min(2,+d.pendingLure.flyT))
         :Math.max(0,Math.min(2,+d.pendingLure.t)-0.375),
       id:d.pendingLure.id} : null;
  // r25 A F-21 + r29 A-07：還原 pendingLure 同步補 cast actionAnim
  // （cast 段剩 castRemain+0.375、飛行段剩 0.375-已飛），落地前不可移動
  if (state.pendingLure) {
    const _pl = state.pendingLure;
    const _castRemain = Math.max(0, _pl.t - (_pl.flyT || 0));
    state.actionAnim = { seq:1022, dur: 0.75,
      t: Math.max(0, Math.min(0.75, _castRemain > 0 ? _castRemain + 0.375
        : 0.375 - ((_pl.flyT || 0) - _pl.t))) };
  }
  saveCheckpoint(); // 讀檔完成寫 __SAV__ 0x42a754
  stopStateMusic(); // r24 H-22 舊場景音樂不先恢復，新場景重新判定
  resetTouchTiptoe(); // r24 G-21
  state.screen = 'game';
  return true;
}
const SLOT_RECTS=[[210,145,317,72],[210,217,317,71],[210,288,317,75]];
function slotInfo(i) {
  if (!state._slotCache) state._slotCache = {};
  const raw = lsGet('xmas_save_' + i);
  if (!raw) return null;
  if (state._slotCache[i] && state._slotCache[i].raw === raw)
    return state._slotCache[i].data;
  let data = null;
  try { const d = JSON.parse(raw);
    // r26 B-133：數字/陣列/字串 crafted 存檔顯示 EMPTY，不顯示空白名+$0
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('bad slot');
    // r25 B V-27：preview 只接受自家 data:image/jpeg 且限長，
    // crafted 外部 URL 不在開讀檔畫面時載入；mapCode 驗證後才組 mini 路徑
    const code = D.maps[d.mapCode] ? d.mapCode : null;
    const preview = (typeof d.preview === 'string' &&
      d.preview.startsWith('data:image/jpeg;base64,') &&
      d.preview.length <= 200000) ? d.preview : null;
    data = { money: Math.max(0, Math.min(999999999, Math.floor(+d.money || 0))), // r31 B31-01
             name: String(d.displayName || (code && MAP_NAMES[code]) || code || '').slice(0, 64),
             preview };
    const im = new Image();
    im.src = preview || (code ? 'image/map/' + code + '_mini.jpg' : '');
    data.img = im;
  } catch (e) { data = null; }
  state._slotCache[i] = { raw, data };
  return data;
}
function drawSlotRows() { // 第二十輪 C loading/overwrite 共用完整槽列
  // 第二十一輪 D-06/C-01：捲動窗跟隨 loadSel（r20 抽函數遺失賦值，槽4-10不可見）
  state.loadSel = Math.max(0, Math.min(9, Math.floor(state.loadSel) || 0));
  state.loadOff = Math.max(0, Math.min(7, state.loadOff || 0));
  if (state.loadSel < state.loadOff) state.loadOff = state.loadSel;
  if (state.loadSel > state.loadOff + 2) state.loadOff = state.loadSel - 2;
  SLOT_RECTS.forEach((r,row)=>{
    const i = (state.loadOff||0) + row;
    drawImg(ui('load0'+(row+1)+(i===state.loadSel?'-light':'')),r[0],r[1]);
    const d = slotInfo(i);
    if (d && d.img && d.img.complete && d.img.naturalWidth)
      ctx.drawImage(d.img, r[0]+7, r[1]+6, 84, 63);
    ctx.font='bold 17px "Microsoft JhengHei",sans-serif'; ctx.fillStyle='#3a2a12';
    ctx.fillText(String(i+1), r[0]+96, r[1]+27);
    if (d) {
      // r29 C-06：長 displayName 以 measureText 截寬至槽列內（約210px）加省略
      let _nm = d.name;
      while (_nm.length > 1 && ctx.measureText(_nm + '…').width > 210)
        _nm = _nm.slice(0, -1);
      if (_nm !== d.name) _nm += '…';
      ctx.fillText(_nm, r[0]+96, r[1]+47);
      ctx.fillText('$' + moneyText(d.money), r[0]+96, r[1]+66); // r31 B31-01 槽列比照 %dM
    } else ctx.fillText('EMPTY', r[0]+96, r[1]+47);
  });
  if ((state.loadOff||0) > 0) drawImg(ui('loadup'), 528, 160);
  if ((state.loadOff||0) < 7) drawImg(ui('loaddown'), 527, 338);
}
function newGame() {
  state.hp = 100; state.money = 0; state.presents = 0;
  state.slots = [null, null, null, null, null, null]; state.equipped = null;
  state.equipT=0; state.backpack=[]; state.mapState={}; state.lures=[];
  state.drops=[]; state.dialog=null; state.shop=null; state.slot={reels:[0,0,0],spinning:false,t:0,spinT:0,lever:false,free:false}; state.pendingLure=null; state.pendingSock=null;
  state.result=null; state.linkExit=null; state.menuSel=0;
  state.keyCount = 0; state.disguise = null; state.disguiseT = 0;
  state.progress = '0000'; state.arrive = []; state.inventory = {};
  initQuestState(); // D16/D17：talk 與 A-0101 初始 status2
  state.introSeen = {}; state.visited = {}; state.barDisabled = false; state.freeSlots = 0; state.qLit = false;
  // 信件後先進 0001 訓練教室（Mail.mrf target=PLAY00010001）
  state.presentKinds = {}; state.hurtT = 0;
  state.actionAnim=null; state.pendingAttack=null; state.attackCdT=0;
  state.hintFx=null; state.inputGateT=0; state.spaceLatch=false; // 第十九輪 C
  state.questSel = 0; state.helpSel = 0; state.loadSel = 0; state.optionSel = 0;
  // r25 B V-34：newGame 重置殘留 UI 狀態（舊 toast/捲窗/覆蓋/測試不帶入新局）
  state.message=''; state.messageT=0; state.loadOff=0;
  state.helpPage=null; state.helpSub=0; state.helpReturn='menu';
  state.optionReturn='menu'; state.loadReturn='menu'; state.saveMode=false;
  state.overwrite=null; state.renderTest=null; state.teamScroll=0; state.teamT=0;
  state.exitSel=0; state.loadDest=null; state.loadT=0;
  state.pushSfxT=0; state.pushing=false; dirBuffer=null;
  state.mapCode=null;
  stopStateMusic(); // r24 H-22
  resetTouchTiptoe(); // r24 G-21
  loadMap('0001');
  saveCheckpoint(); // 出貨 __SAV__ 為訓練初始
  state.screen = 'game';
}

// r24 V-23/F-24：存讀檔畫面 toast（失敗訊息當下可見，不等回 game 變過期提示）
function drawScreenToast() {
  if (state.messageT <= 0) return;
  ctx.font='bold 18px "Microsoft JhengHei",sans-serif'; ctx.textAlign='center';
  textStroke(state.message, W/2, 455, '#ffe9a8'); ctx.textAlign='left';
}
// ---------- 主迴圈 ----------
let lastT = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(0.25, (now - lastT) / 1000)); // 第八輪：低幀率不慢動作
  lastT = now;
  // r24 B-03：圖片載入未完成前擋全部輸入（鍵盤/觸控/點擊），
  // 進度條不再被提前操作抵銷、未載入圖不呈現黑畫面遊玩
  if (window.__loadProgress && !window.__loadProgress.finished) {
    pressedQueue.length = 0; state.click = null;
    dirBuffer = null; stickDir = null; stickNextRepeat = 0; // r25 A-15
    for (const k in keys) keys[k] = false;
    for (const k in touchDir) touchDir[k] = false;
    if (typeof keySources !== 'undefined') for (const k in keySources) keySources[k].kb = keySources[k].touch = 0; // r27 D E-01
    if (typeof stickPointer !== 'undefined' && stickPointer !== null) resetJoystick(false);
    if (typeof resetTouchTiptoe === 'function') resetTouchTiptoe(); // r27 C27-038
    requestAnimationFrame(frame);
    return;
  }
  state.time += dt;
  // 第二十輪 C/D：對話中與不繪 toast 的畫面凍結 messageT，提示不被吞/不過期
  if (state.messageT > 0 && !state.dialog &&
      ['game','shop','option','loading','overwrite'].includes(state.screen)) // r24 V-23/F-24
    state.messageT -= dt;
  // 第十五輪 A-O04：暫停類畫面停狀態音樂，回遊戲恢復
  if (stateMusic && stateMusic.audio) {
    const paused = !['game','loadscreen'].includes(state.screen);
    if (paused && !stateMusic.audio.paused) stateMusic.audio.pause();
    else if (!paused && stateMusic.audio.paused)
      stateMusic.audio.play().catch(()=>{});
  }
  resizeView(); // r32 stage 尺寸變化（旋轉/分割/觸控列）即時跟隨
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // r32 A-079：不 clearRect——各畫面皆全幅繪製，切畫面幀保留上一幀不黑閃
  // 第二十輪 D：說明鈕/H 在 shop/option/loading/results/team/exit/mail 等畫面可用
  if (!['game','menu','gamemenu','quest','help','loadscreen','ending']
        .includes(state.screen) && !state.renderTest && pressed('KeyH')) { // D-05 測試中 H 不跳出
    state.helpReturn = state.screen; state.screen = 'help';
    state.helpPage = null; state.helpSub = 0; state.click = null;
  }
  const _prevScreen = state.screen, _prevDialog = state.dialog; // r25/r26 B-019 物件身分
  // r24 G-09：搖桿維持方向時選單類畫面連發方向鍵（比照鍵盤 repeat），
  // game 畫面移動走 touchDir 不連發；對話僅 choice 末句放行（同 setStickDir）
  if (stickDir && (state.screen !== 'game' || state.dialog) && performance.now() >= stickNextRepeat) {
    const dlg = state.dialog;
    if (!dlg || (dlg.choice && dlg.idx >= dlg.lines.length - 1)) {
      // r25 B Q-29：choice 連發同 Q-28 映射 se/nw->Down/Up，不取消對話
      pressedQueue.push(dlg && dlg.choice
        ? { ne:'ArrowUp', se:'ArrowDown', sw:'ArrowDown', nw:'ArrowUp' }[stickDir]
        : STICK_ARROW[stickDir]);
      stickNextRepeat = performance.now() + 130;
    }
  }
  // r32：非遊戲/商店畫面邊緣色填延伸區、640x480 UI 置中；點擊座標同步偏移
  screenCoverBg();
  const _uiScreen = !['game', 'shop'].includes(state.screen);
  if (_uiScreen && (OX || OY)) {
    if (state.click && !state.click._r32off) {
      state.click = { ...state.click, x: state.click.x - OX, y: state.click.y - OY, _r32off: true };
    }
    ctx.translate(OX, OY);
  }
  switch (state.screen) {
    case 'menu':
      drawMenu('menu-back', MENU_ITEMS, state.menuSel);
      if (pressed('KeyH')) { state.helpReturn='menu'; state.screen='help';
        state.helpPage=null; state.helpSub=0; break; } // 第十八輪 D 說明鈕主選單可用
      menuUpdate(MENU_ITEMS, 'menuSel', null);
      break;
    case 'mail':
      drawImg(ui('mail'), 0, 0, W, H); // Mail.mrf 只有 mail 全屏（C009）
      if (pressed('Escape')) state.screen = 'menu';
      else if (pressed('Enter') || pressed('Space') || state.click) {
        state.click = null;
        newGame();
      } // 第十八輪 D Enter+Esc 同幀互斥
      break;
    case 'team': {
      ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,H);
      drawImg(ui('team-back'), 0, 0, W, H);
      drawImg(ui('team-mark'), 83, 42); // Team.mrf 83,42 200x176（C024）
      // Credit.txt 全文捲動（C025）
      const CREDIT=["- 製作與發行 -", "數位玩具", "", "", "- 產品經理及執行製作 -", "溫韻華", "", "", "- 程式 -", "遊戲主程式︰朱鄭盟", "程式支援︰劉堯民", "工具軟體︰劉堯民、高華興", "安裝程式︰周大鈞、高華興", "", "", "- 美術 -", "美術總監︰陳厚璋", "首席動作指導︰周瑞珩", "人物角色造形設計︰", "    陳厚璋、陳厚逸", "    柯良典", "角色3D模型製作及動作執行︰", "    周瑞珩、吳銀富", "裝備物件設計與製作︰", "    吳銀富、柯良典", "場景設計與3D模型製作︰", "    陳厚璋、陳厚逸", "    溫韻華", "選單與介面設計︰陳厚逸", "選單與介面製作︰吳銀富", "安裝畫面製作︰李東峻", "特效︰陳厚璋", "產品廣告製作︰", "    陳厚璋、王志忠", "雙包裝封盒設計︰王志忠", "海報設計︰王志忠", "", "", "- 遊戲動畫 -", "分鏡腳本︰", "    高偉傑、陳厚璋", "    陳厚逸", "片頭動畫製作︰", "    周瑞珩、高世傑", "片尾動畫製作︰吳傳浩", "片頭動畫剪輯︰柯良典", "動畫壓縮技術︰", "    周大鈞、周瑞珩", "", "", "- 遊戲企劃 -", "故事原創︰陳厚璋", "企劃︰陳厚逸", "劇本與任務撰寫︰高偉傑", "關卡設計︰", "    陳厚逸、溫韻華", "    鄭振男", "宣傳文案︰陳厚逸、高偉傑", "", "", "- 聖誕任務網站 -", "網站設計與美術︰李東峻", "網站程式︰林銘潔", "", "", "- 委外製作 -", "食人族場景3D模型製作︰", "    Louis、Ning", "音樂︰", "    2W音樂多媒體工作室-", "    魏維成、陳婉鈺", "音效︰", "    2W音樂多媒體工作室-", "    魏維成、陳婉鈺", "動畫與預告片剪輯︰", "    總編輯影像工作室", "動畫與預告片音樂音效︰", "    頌國際音樂有限公司", "", "", "- 使用手冊 -", "手冊文字編輯︰", "    陳厚逸、高偉傑", "手冊美術編輯︰王志忠", "", "", "- 遊戲測試 -", "周大鈞、高華興、邱廷英", "鄭振男、高偉傑、王克偉", "方　寧、吳文霞、高世傑", "吳銀富、郭憶茹、張瑜俐", "陳靜怡", "", "", "- 台灣總經銷 -", "第三波股份有限公司", "", "", "- 特別感謝 -", "陳素靜", "魏婉麗", "楊淑芬", "張耀文", "吳傳浩", "參與測試與提供意見", "之所有玩家", "", "", "", "本遊戲獻給", "所有熱情的夢幻玩家….."];
      state.teamScroll += dt*28;
      const totalH=CREDIT.length*24;
      if (state.teamScroll>totalH+200) state.teamScroll=0;
      ctx.font='17px "Microsoft JhengHei",sans-serif'; ctx.textAlign='center';
      CREDIT.forEach((t,i)=>{
        const y=470-state.teamScroll+i*24;
        if(y>20&&y<470&&t.trim()) { ctx.fillStyle='#333'; // r25 C-10 淺底深字純 fill
          ctx.fillText(t,400,y); }
      });
      ctx.textAlign='left';
      if (pressed('ArrowDown')) state.teamScroll+=120;
      if (pressed('ArrowUp')) state.teamScroll=Math.max(0,state.teamScroll-120);
      if (state.click) { state.click=null; state.teamScroll+=200; }
      if (pressed('Escape') || pressed('Enter') || pressed('Space')) state.screen = 'menu'; // 第十九輪 D 手機A鈕可離開
      break;
    }
    case 'option': {
      // 第十七輪 C：滑桿 音樂CD/整體主喇叭/動作wave，值0..100步進10預設40，
      // 軌道(314,178/230/280) x=314+floor(值*207/100)，movebar 未選black/選中light，
      // 調整無音、上下ID1、滑桿Enter無動作；顯示速率=效能測試（wait+計數）
      drawImg(ui(state.optionReturn==='gamemenu'?'option-back2':'option-back'),0,0,W,H);
      const OPT_RECTS=[[201,140,99,51],[201,191,99,52],[201,243,99,51],
                       [201,294,99,53],[300,319,178,48]];
      const OPT_KEYS=['music','master','action'];
      const TRACK_Y=[178,230,280];
      OPT_RECTS.forEach((r,i)=>
        drawImg(ui('option-0'+(i+1)+(i===state.optionSel?'light':'')),r[0],r[1]));
      OPT_KEYS.forEach((k,i)=>{
        const x=314+Math.floor(volumes[k]*207/100);
        drawImg(ui(i===state.optionSel?'movebar-light':'movebar-black'),x-8,TRACK_Y[i]-17);
      });
      if (state.renderTest) {
        if (pressed('Escape')) { state.renderTest = null; // 第二十一輪 D-05 Esc 取消測試
          showMessage('顯示速率測試已取消'); break; }
        const rt = state.renderTest;
        rt.count[rt.type]++; rt.t += dt;
        const wi = ui('wait');
        if (wi.complete && wi.naturalWidth)
          ctx.drawImage(wi, (W-wi.naturalWidth)/2, (H-wi.naturalHeight)/2);
        ctx.font='bold 20px "Microsoft JhengHei",sans-serif'; ctx.textAlign='center';
        textStroke((rt.type+1)+'-'+rt.count[rt.type], W/2, H/2+90, '#c0c0c0');
        ctx.textAlign='left';
        if (rt.t >= 2) {
          if (rt.type === 0) { rt.type = 1; rt.t = 0; }
          else {
            renderType = rt.count[1] > rt.count[0] ? 1 : 0; // 平手取type0
            state.renderTest = null; saveSettings();
            showMessage('顯示速率最佳化完成（type' + renderType + '）');
          }
        }
        break;
      }
      if (pressed('ArrowUp')) { state.optionSel=(state.optionSel+4)%5; sfxId(1); }
      if (pressed('ArrowDown')) { state.optionSel=(state.optionSel+1)%5; sfxId(1); }
      const adjust=d=>{
        const k=OPT_KEYS[state.optionSel];
        if(!k) return;
        volumes[k]=Math.max(0,Math.min(100,volumes[k]+d*10));
        if(stateMusic) stateMusic.audio.volume=volumes.action/100*volumes.master/100;
        saveSettings(); // 調整無音效（原版無Sound呼叫）
      };
      if (pressed('ArrowLeft')) adjust(-1);
      if (pressed('ArrowRight')) adjust(1);
      let optActed = false;
      if (pressed('Enter') || pressed('Space')) {
        optActed = true; // 第二十輪 D Enter+click 同幀互斥
        if (state.optionSel===3) { // 預設值 40/40/40
          volumes.music=40; volumes.master=40; volumes.action=40; saveSettings(); syncMusicVol(); sfxId(2);
        } else if (state.optionSel===4) {
          state.renderTest={type:0,t:0,count:[0,0]}; sfxId(2); // 鍵盤啟動補音
        } // 滑桿 Enter 無動作（原版）
      }
      if (!optActed && state.click) {
        const c=state.click; state.click=null;
        let hit=false;
        OPT_RECTS.forEach((r,i)=>{
          if(!hit && c.x>=r[0]&&c.x<r[0]+r[2]&&c.y>=r[1]&&c.y<r[1]+r[3]){ // D-04 半開+單命中
            if (state.optionSel!==i) sfxId(1); // 標籤選取變更音
            state.optionSel=i; hit=true;
            if(i===3){volumes.music=40;volumes.master=40;volumes.action=40;saveSettings();syncMusicVol();sfxId(2);}
            if(i===4){state.renderTest={type:0,t:0,count:[0,0]};sfxId(2);}
          }
        });
        TRACK_Y.forEach((y,i)=>{
          if(c.x>=314&&c.x<=521&&Math.abs(c.y-y)<=20){
            state.optionSel=i; hit=true;
            volumes[OPT_KEYS[i]]=Math.max(0,Math.min(100,Math.round((c.x-314)/207*10)*10)); syncMusicVol(); saveSettings(); // D-01 調整無音
          }
        });
        if(!hit && Math.hypot(c.x-95,c.y-425)<=48)
          state.screen=state.optionReturn||'menu';
      } else if (optActed) state.click = null;
      if (!optActed && pressed('Escape')) state.screen=state.optionReturn||'menu';
      if (state.messageT > 0) { ctx.font='bold 18px "Microsoft JhengHei",sans-serif';
        textStroke(state.message, 210, 130, '#ffe9a8'); }
      break;
    }
    case 'loading': {
      // 第十九輪 C：原版 10 槽捲動窗（MenuLoad 0x4130e0，DATA01..10），
      // 可見 3 列 offset 0..7，頂/底列方向鍵捲窗，預覽 84x63 於槽+(7,6)，
      // 文字槽+(96,10) 三行編號/顯示名或 EMPTY/$金幣（0x413730）
      const back=state.saveMode?'save-back':
        (state.loadReturn==='gamemenu'?'loading-back2':'loading-back');
      drawImg(ui(back),0,0,W,H);
      drawSlotRows();
      let acted = false;
      if (pressed('ArrowUp')) {
        if (state.loadSel > 0) state.loadSel--; sfxId(1); }
      if (pressed('ArrowDown')) {
        if (state.loadSel < 9) state.loadSel++; sfxId(1); }
      const choose=()=>{
        if (acted) return; acted = true; // 第十九輪 D 同幀互斥
        if (state.saveMode) {
          if (lsGet('xmas_save_'+state.loadSel)) {
            state.overwrite={slot:state.loadSel,sel:1}; state.screen='overwrite';
          } else { state._slotCache=null;
            if (saveGame(state.loadSel)) state.screen='game'; }
        } else if (lsGet('xmas_save_'+state.loadSel)) loadGame(state.loadSel);
        // 空槽 Enter 原版靜默（0x414323），不顯示自創訊息
      };
      if (pressed('Enter') || pressed('Space')) { sfxId(2); choose(); }
      if (!acted && state.click) { // 第二十輪 D Enter 後 click 不改 loadSel
        const c=state.click; state.click=null;
        // 第二十一輪 D-07：箭頭可點擊捲窗（手機）
        if (c.x>=520&&c.x<=565&&c.y>=150&&c.y<=200 && state.loadOff>0) {
          state.loadOff--; state.loadSel=Math.min(state.loadSel,state.loadOff+2); sfxId(1);
        } else if (c.x>=520&&c.x<=565&&c.y>=330&&c.y<=380 && state.loadOff<7) {
          state.loadOff++; state.loadSel=Math.max(state.loadSel,state.loadOff); sfxId(1);
        } else SLOT_RECTS.forEach((r,row)=>{ // D-08 半開區間+acted 守衛
          if(!acted && c.x>=r[0]&&c.x<r[0]+r[2]&&c.y>=r[1]&&c.y<r[1]+r[3]){
            state.loadSel=(state.loadOff||0)+row; sfxId(2); choose(); // 第十九輪 D 點擊音
          }
        });
      } else if (acted) state.click = null;
      if (!acted && pressed('Escape'))
        state.screen=state.saveMode?'gamemenu':(state.loadReturn||'menu');
      drawScreenToast(); // r24 V-23/F-24
      break;
    }
    case 'overwrite': {
      // Overwrite.mrf 210x127，ok 96,56 / cancel 96,84（C012/C124 部分：
      // 觸發條件推定為存檔覆蓋）
      // 第十九輪 C：Overwrite 疊在槽列畫面上（0x413b72），SetView(279,171)
      drawImg(ui('save-back'),0,0,W,H);
      drawSlotRows(); // 第二十輪 C 預覽/編號/顯示名/$金幣/箭頭齊全
      const ox=279,oy=171;
      drawImg(ui('overwrite-back'),ox,oy,210,127);
      const ow=state.overwrite||{slot:0,sel:1};
      drawImg(ui(ow.sel===0?'ok-light':'ok'),ox+96,oy+56);
      drawImg(ui(ow.sel===1?'cancel-light':'cancel'),ox+96,oy+84);
      if (pressed('ArrowUp')||pressed('ArrowDown')) ow.sel=1-ow.sel;
      let decided=false;
      const decide=ok=>{
        if (decided) return; decided=true; // 第十九輪 D 同幀互斥
        state.overwrite=null; state._slotCache=null;
        if(ok){ if (saveGame(ow.slot)) state.screen='game'; else state.screen='loading'; }
        else state.screen='loading';
      };
      if (pressed('Enter')||pressed('Space')) decide(ow.sel===0);
      if (pressed('Escape')) decide(false);
      if (state.click) {
        const c=state.click; state.click=null;
        if(c.x>=ox+96&&c.x<=ox+177&&c.y>=oy+56&&c.y<=oy+82) decide(true);
        else if(c.x>=ox+96&&c.x<=ox+177&&c.y>=oy+84&&c.y<=oy+110) decide(false);
      }
      drawScreenToast(); // r24 V-23/F-24
      break;
    }
    case 'help':
      drawHelp(); helpUpdate();
      break;
    case 'loadscreen':
      drawImg(img('image/ui/loading_' + state.loadDest + '.jpg'), 0, 0, W, H);
      state.loadT -= dt;
      if (state.loadT <= 0) {
        loadMap(state.loadDest);
        state.screen = 'game';
      }
      break;
    case 'game':
      // r32 A-070：update 前以目前 VW/VIEW_H 重算 cam，resize 後點箱不偏移
      if (state.map && state.player) {
        const [_px, _py] = placeToPixel(state.player.x, state.player.y);
        state.cam.x = Math.round(_px - VW / 2);
        state.cam.y = Math.round(_py - VIEW_H / 2);
      }
      if (!state.cheatOpen) updateGame(dt); // r31 追加漢堡選單開啟時凍結遊戲
      else { pressedQueue.length = 0; state.click = null; }
      if (state.screen === 'game' || state.screen === 'shop') drawGame(state.screen==='game');
      break;
    case 'shop':
      drawShop(); shopUpdate();
      break;
    case 'gamemenu': {
      ctx.fillStyle='#000'; ctx.fillRect(0,0,W,H); // 不透底層遊戲/HUD（C044）
      const items = [
        { label: '存檔', btn: 'gbutton01', action: () => { state.saveMode=true; state.loadReturn='gamemenu'; state.screen='loading'; } },
        { label: '讀檔', btn: 'gbutton02', action: () => { state.saveMode=false; state.loadReturn='gamemenu'; state.screen='loading'; } },
        { label: '設定', btn: 'gbutton03', action: () => { state.optionReturn='gamemenu'; state.optionSel=0; state.screen='option'; } },
        { label: '回遊戲', btn: 'gbutton04', action: () => { state.screen = 'game'; } },
        { label: '回主選單', btn: 'gbutton05', action: () => { stopStateMusic(); state.menuSel = 0; state.screen = 'menu'; } }, // r26 B-073
      ];
      drawImg(ui('gmenu-back'), 0, 0, W, H);
      items.forEach((it, i) => {
        const [x,y]=MENU_RECTS[i];
        // 選取顆畫 gX0000 高亮圖取代 gbutton（C043）
        drawImg(ui(i===state.menuSel?'g'+(i+1)+'0000':it.btn), x, y);
      });
      if (pressed('KeyH')) { state.helpReturn='gamemenu'; state.screen='help';
        state.helpPage=null; state.helpSub=0; break; }
      menuUpdate(items, 'menuSel', 'game');
      break;
    }
    case 'quest': {
      if (pressed('KeyH')) { state.helpReturn='quest'; state.screen='help';
        state.helpPage=null; state.helpSub=0; break; } // 第十九輪 D 說明鈕可用
      // D56：MenuQuest 固定21筆（0x48ca3c）；status0尚未啟動/3已完成/1,2 title+present
      ctx.fillStyle='#000'; ctx.fillRect(0,0,W,H);
      drawImg(ui('quest-back'),0,0,W,H);
      const Q_RECTS=[[215,140,38,35],[212,175,38,30],[211,205,38,31],
                     [211,236,38,31],[215,268,36,30],[219,298,34,31],[223,329,36,32]];
      const QIDS=['A-0101','A-0102','A-0103','B-1','C-1','C-2','C-3',
        'A-0201','A-0202','A-0203','B-2','C-4','C-5','C-6',
        'A-0301','A-0302','A-0303','B-3','C-7','C-8','C-9']; // 第十五輪 A-J：原版表 0x48ca3c 章節分組序
      const list=QIDS.map(id=>QUEST_BY_ID[id]).filter(Boolean);
      state.questSel=Math.max(0,Math.min(state.questSel,list.length-1));
      const qoff=Math.max(0,Math.min(state.questSel-3,list.length-7));
      Q_RECTS.forEach((r,i)=>{
        const idx=qoff+i;
        drawImg(ui('quest-bu0'+(i+1)+(idx===state.questSel?'light':'get')),r[0],r[1]);
      });
      ctx.font='bold 19px "Microsoft JhengHei",sans-serif';
      const q=list[state.questSel], st=qs(q.id);
      if (st===0) textStroke('任務尚未啟動',285,190,'#ffe9a8');
      else if (st===3) textStroke('任務已經完成',285,190,'#ffe9a8');
      else {
        textStroke(q.title||q.id,285,190,'#ffe9a8');
        ctx.font='17px "Microsoft JhengHei",sans-serif';
        wrapText(q.present||'',285,225,300,26);
      }
      ctx.font='15px "Microsoft JhengHei",sans-serif'; ctx.fillStyle='#ffd76a';
      ctx.fillText((state.questSel+1)+' / '+list.length,285,370);
      if (pressed('ArrowUp')) { state.questSel=Math.max(0,state.questSel-1); sfxId(1); }
      if (pressed('ArrowDown')) { state.questSel=Math.min(list.length-1,state.questSel+1); sfxId(1); }
      if (state.click) {
        const c=state.click; state.click=null;
        Q_RECTS.forEach((r,i)=>{
          if(c.x>=r[0]&&c.x<r[0]+r[2]&&c.y>=r[1]&&c.y<r[1]+r[3]&& // 第二十二輪 D 半開
             state.questSel!==qoff+i) { state.questSel=qoff+i; sfxId(1); }
        });
        if (Math.hypot(c.x-95,c.y-425)<=48) state.screen='game';
      }
      if (pressed('Escape')||pressed('KeyQ')) state.screen='game'; // 第二十輪 C H 已在段首處理
      break;
    }
    case 'exit': {
      // 離開遊戲結束畫面（C027；瀏覽器無法關閉分頁，明示平台限制）
      drawImg(ui('menu-back'),0,0,W,H);
      ctx.font='bold 28px "Microsoft JhengHei",sans-serif'; ctx.textAlign='center';
      textStroke('感謝遊玩《聖誕任務》',W/2,210,'#ffe9a8');
      ctx.font='17px "Microsoft JhengHei",sans-serif';
      textStroke('瀏覽器版無法自動關閉分頁，請直接關閉此分頁。',W/2,250);
      textStroke('按 Enter／Esc 回主選單',W/2,290);
      ctx.textAlign='left';
      if (pressed('Enter')||pressed('Space')||pressed('Escape')||state.click) {
        state.click=null; state.screen='menu';
      }
      break;
    }
    case 'results':
      drawResults();
      if (pressed('Enter') || pressed('Space') || state.click) { // Enter原版0x416d80+Sound2；Space/點擊手機追加
        state.click = null; sfxId(2);
        // D50：0303 結算後 ANIMEND 結局（0x425ae0 case4），否則回小鎮
        if (state.result && state.result.mapCode === '0303') state.screen = 'ending';
        else { loadMap('0000'); state.screen = 'game'; }
      }
      break;
    case 'ending': {
      // ANIMEND.MRF 內容屬 Movies 缺包未自創劇情；以原版 happy/enter 圖呈現（推定）
      drawImg(ui('finish-back'),0,0,W,H);
      drawImg(ui('happy-000'+(Math.floor(state.time*6)%8)),306,60,188,300);
      drawImg(ui('enter-000'+(Math.floor(state.time*2)%2)),326,386,148,42);
      if (pressed('Enter') || pressed('Space') || state.click) {
        state.click = null; state.screen = 'menu';
      }
      break;
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); // r32 還原 UI 置中 translate
  // r25 B R-24/R-25：本幀畫面/對話切換且 Enter/Space 仍按住，
  // 武裝確認閘門，須放開才接受下一次（長按不跨畫面連鎖）
  if (state.screen !== _prevScreen || state.dialog !== _prevDialog)
    armConfirmGate(); // r26 B-019 dialog 物件換新亦武裝
  // toast 只在遊戲畫面（C068）；click 每幀末清除防殘留誤觸（C112/C113）
  state.click = null;
  pressedQueue.length = 0;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// ---- r31 使用者追加（非原版，後續不得改掉）：左上角漢堡選單 ----
// 三項：生命無限開關（照常扣血/受傷反應、血不歸零）、跳關（11 地圖可選）、
// 無敵開關（不受傷害/不被擊暈）。與原版規則分開揭露；開關不入存檔、
// 本次遊玩期間有效。桌機/手機橫豎可用，文字無陰影（css 無 text-shadow）。
const CHEAT_MAPS = ['0000','0001','0101','0102','0103','0201','0202','0203','0301','0302','0303'];
function cheatJump(code) {
  if (!D.maps[code]) return false;
  state.cheatOpen = false;
  const menu = document.getElementById('cheatMenu');
  if (menu) menu.hidden = true;
  const btn = document.getElementById('cheatBtn');
  if (btn) btn.setAttribute('aria-expanded', 'false');
  state.dialog = null; state.shop = null; state.linkExit = null;
  if (!state.mapCode) { initQuestState(); state.hp = 100; } // 主選單直接跳關先初始化
  if (state.hp <= 0) state.hp = 100; // 追加跳關順便復活，不卡死亡狀態
  loadMap(code);
  state.screen = 'game';
  showMessage('跳關：' + (MAP_NAMES[code] || code));
  return true;
}
(function initCheatMenu() {
  const btn = document.getElementById('cheatBtn');
  const menu = document.getElementById('cheatMenu');
  if (!btn || !menu) return;
  const lifeBtn = document.getElementById('cheatLife');
  const invBtn = document.getElementById('cheatInvincible');
  const jumpBox = document.getElementById('cheatJump');
  function sync() {
    if (lifeBtn) { lifeBtn.textContent = '生命無限：' + (state.cheat.infiniteLife ? '開' : '關');
      lifeBtn.setAttribute('aria-pressed', String(state.cheat.infiniteLife));
      lifeBtn.classList.toggle('on', state.cheat.infiniteLife); }
    if (invBtn) { invBtn.textContent = '無敵：' + (state.cheat.invincible ? '開' : '關');
      invBtn.setAttribute('aria-pressed', String(state.cheat.invincible));
      invBtn.classList.toggle('on', state.cheat.invincible); }
    if (jumpBox) jumpBox.querySelectorAll('button').forEach(b =>
      b.classList.toggle('on', b.dataset.map === state.mapCode));
  }
  if (jumpBox && !jumpBox.children.length) {
    CHEAT_MAPS.forEach(code => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cheatmap'; b.dataset.map = code;
      b.textContent = code + ' ' + (MAP_NAMES[code] || code);
      b.addEventListener('click', () => { cheatJump(code); sync(); });
      jumpBox.appendChild(b);
    });
  }
  btn.addEventListener('click', () => {
    state.cheatOpen = !state.cheatOpen;
    menu.hidden = !state.cheatOpen;
    btn.setAttribute('aria-expanded', String(state.cheatOpen));
    if (state.cheatOpen) { clearKeys(); sync(); }
    btn.blur();
  });
  if (lifeBtn) lifeBtn.addEventListener('click', () => {
    state.cheat.infiniteLife = !state.cheat.infiniteLife;
    if (state.cheat.infiniteLife && state.hp < 1) state.hp = 1;
    sync(); lifeBtn.blur();
  });
  if (invBtn) invBtn.addEventListener('click', () => {
    state.cheat.invincible = !state.cheat.invincible;
    if (state.cheat.invincible) state.hurtT = 0;
    sync(); invBtn.blur();
  });
  const closeBtn = document.getElementById('cheatClose');
  if (closeBtn) closeBtn.addEventListener('click', () => {
    state.cheatOpen = false; menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false'); closeBtn.blur();
  });
  sync();
})();
// 測試用掛鉤（不影響遊玩）
window.__xmas = { state, loadMap, resizeView, getView: () => ({ VW, VH, OX, OY, VIEW_H }), frontObj, giveItem, useSlot, talkTo, newGame, finishMap, blocked, wpToAP, inputVector, qs, progressCode, endDialog, reloadAfterDeath, saveCheckpoint, resolveAttack, babyCall, lureFlightPos, projectileHit, settleMonsterHit, moneyText, cheatJump, ITEM_INFO }; // r31 測試掛鉤
