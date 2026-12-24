/* 介面接線：選單、隊伍設定、說明、HUD、武器選單（全繁體中文）。
   中文以微軟正黑體渲染（CSS 與 Canvas 字型堆疊見 style.css / i18n.js），
   不使用原版英文字型冒充中文。 */
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const joyState = {ptr:null, cx:0, cy:0, dx:0, dy:0, raf:0, lastX:0, lastY:0, ptrs:new Map()}; // 手機直式圓形搖桿狀態（使用者明定）；v6 多指接管/縮放重算
  const dirSources = {ArrowLeft:new Set(), ArrowRight:new Set(), ArrowUp:new Set(), ArrowDown:new Set()};
  let lastHudPhase = "aim", lastHudWeapon = ""; // v11 34 目前武器供點選門檻判斷 // v6 搖桿 tick 用快取 phase，不每幀建 debug state
  const heldResets = new Map(); // v6 按住中的觸控鈕重置函式（面板/暫停開啟時不殘留）
  function resetHeldButtons() { heldResets.forEach(fn=>fn()); }
  const composing = e => !!(e && (e.isComposing || e.keyCode===229)); // v6 中文輸入法組字中不觸發快捷鍵
  function syncModalInert() { // v6 aria-modal 開啟時背景 inert，輔助科技/鍵盤不落到背景
    const modal = ALL_OVERLAYS.some(id=>{ const e=$(id);
      return e && !e.classList.contains("hidden") && e.getAttribute("aria-modal")==="true"; });
    ["game","hud","touchUI","banner","rotateHint","weaponPanel"].forEach(id=>{
      const e=$(id); if (e) e.inert = modal; }); }
  function setDirKey(code, source, on) { const set=dirSources[code]; if (!set) return;
    if (on) set.add(source); else set.delete(source);
    if (typeof Game!=="undefined") Game.input.setKey(code, set.size>0); }
  const focusVisible = el => { if (!el) return; el.focus({preventScroll:true});
    if (el.scrollIntoView) el.scrollIntoView({block:"nearest",inline:"nearest"}); }; // U5 焦點不落捲動區外/被 sticky 遮住
  const show = (id, on=true) => { $(id).classList.toggle("hidden", !on);
    if (id==="over"||(id==="touchUI"&&!on)) resetJoystick();
    else if ((id==="weaponPanel"&&on)||id==="pause"||id==="suddenAsk") suspendJoystick(); // v12 面板/暫停只停輸入保留按住 ptr，關閉自動接管
    if (on && ["weaponPanel","pause","suddenAsk","over"].includes(id)) resetHeldButtons(); // v6 按住瞄準/發射開面板或暫停不續行
    if (id==="pause") { const bm=$("btnMenu"); if (bm) bm.setAttribute("aria-expanded", String(!!on)); } // v6 選單鈕展開狀態同步
    if (typeof ALL_OVERLAYS!=="undefined" && ALL_OVERLAYS.includes(id)) syncModalInert();
    if (["weaponPanel","pause","suddenAsk","over"].includes(id)) { const joy=document.getElementById("joystick");
      if (joy) { joy.classList.toggle("disabled", !!on); joy.setAttribute("aria-disabled", String(!!on)); } } // 面板/暫停開啟即停用外觀，不等 HUD 更新
    if (["over","matchStats","pause","suddenAsk"].includes(id)) window.__wormsModalOpen = ["over","matchStats","pause","suddenAsk"].some(x=>!$(x).classList.contains("hidden")); // v8結算/統計/暫停 modal 通知 engine 放行原生按鍵
    if (id==="weaponPanel") { document.body.classList.toggle("weaponOpen", !!on); window.__wormsWeaponPanelOpen = !!on; // U-04 通知 engine 面板開啟，忽略移動/開火鍵
      const bw=$("btnWeapons"); if (bw) bw.setAttribute("aria-expanded", String(!!on)); } }; // U4-08 武器鈕展開狀態同步
  window.__wormsWeaponPanelOpen = false; window.__wormsModalOpen = false;
  const sliceChars = (v,n) => [...String(v)].slice(0,n).join(""); // U4-33 以字元截斷，不切斷表情符號代理對
  const esc = v => String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  /* 手機觸控偵測：粗指標裝置 / 曾觸控 / ?touch=1 強制（截圖測試用） */
  const forceTouch = new URLSearchParams(location.search).get("touch") === "1";
  let isTouch = forceTouch || matchMedia("(pointer: coarse)").matches; // v28觸控筆電不誤顯觸控UI，首次觸控才切換
  function applyTouchClass() {
    document.body.classList.toggle("touch", isTouch);
    updateRotateHint();
  }
  let rotateDismissed=false, rotateTimer=null, rotateHintWasOn=false;
  function updateRotateHint() { // v24 B46：只在戰鬥直向顯示、可點關閉、6秒淡出
    const portrait = matchMedia("(orientation: portrait)").matches;
    const battle = !$("hud").classList.contains("hidden");
    const on = isTouch && portrait && battle && !rotateDismissed && !(typeof Game!=="undefined" && (Game.attract || Game.replaying)); // v8展示/重播不跳旋轉提示誤稱搖桿
    const hint = $("rotateHint");
    if (on) { // v6 寬>700 直式無搖桿，提示文案不誤稱可用搖桿
      const joy = innerWidth<=700;
      const txt = joy ? "建議橫向遊玩（直向可用搖桿，點按關閉）" : "建議橫向遊玩（點按關閉）";
      if (hint.textContent!==txt) hint.textContent = txt;
      hint.setAttribute("aria-label", joy
        ? "建議旋轉手機橫向遊玩，直向可用搖桿，點按關閉提示"
        : "建議旋轉手機橫向遊玩，點按關閉提示"); }
    show("rotateHint", on);
    { const blocked = !$("weaponPanel").classList.contains("hidden") ||
        ALL_OVERLAYS.some(id=>id!=="menu" && !$(id).classList.contains("hidden") && $(id).getAttribute("aria-modal")==="true");
      hint.tabIndex = (on && !blocked) ? 0 : -1; // v11 22 提示被面板蓋住時不進 Tab 序
      if (blocked && document.activeElement===hint) hint.blur(); }
    document.body.classList.toggle("rotateHintOn", on); // U4-04 HUD 上距只在提示顯示時預留
    if (on && !rotateHintWasOn) { // v6 只在出現時起算6秒，resize（工具列伸縮）不重設計時
      clearTimeout(rotateTimer);
      rotateTimer=setTimeout(()=>{ rotateDismissed=true; updateRotateHint(); },6000); } // U4-04 逾時即本局不再因 resize 重跳
    if (!on) { clearTimeout(rotateTimer);
      if (document.activeElement===hint) { const bm=$("btnMenu"); // v6 提示消失焦點不落 body
        if (battle && bm && !bm.disabled && isTouch) bm.focus({preventScroll:true});
        else if (battle) $("game").focus({preventScroll:true}); } } // v11 22 桌機不落隱藏選單鈕
    rotateHintWasOn = on;
  }
  document.addEventListener("DOMContentLoaded",()=>{ const r=$("rotateHint");
    if(r) { r.onclick=()=>{ rotateDismissed=true; updateRotateHint(); };
      r.onkeydown=e=>{ e.stopPropagation(); if(!composing(e)&&(e.code==="Enter"||e.code==="Space")){e.preventDefault();r.onclick();} }; } }); // v29鍵盤可啟用
  addEventListener("resize", updateRotateHint);
  addEventListener("orientationchange", () => setTimeout(updateRotateHint, 60));
  if (window.visualViewport) visualViewport.addEventListener("resize", updateRotateHint); // v13工具列伸縮/鍵盤開合即時更新直式提示與安全區版面
  if (matchMedia("(pointer: coarse)").addEventListener) matchMedia("(pointer: coarse)").addEventListener("change", e=>{ // v8觸控模式可退出，混合裝置接回滑鼠不殘留
    if (!forceTouch && !e.matches && isTouch) { isTouch=false; show("touchUI",false); applyTouchClass(); } });
  document.addEventListener("gesturestart", e=>{ // v12 只攔戰鬥 canvas 捏合，面板/說明放行縮放（無障礙）
    if (e.target===$("game") && typeof Game!=="undefined" && Game.mode==="battle" &&
        !$("hud").classList.contains("hidden")) e.preventDefault(); });
  addEventListener("pointerdown", e => { // v11 32 依實際 pointerType 切換，觸控筆電滑鼠/觸控交替不殘留
    if (forceTouch) return;
    if (e.pointerType==="touch" || e.pointerType==="pen") {
      if (!isTouch) { isTouch = true;
        if (typeof Game!=="undefined" && Game.mode==="battle" && !$("hud").classList.contains("hidden") &&
            !Game.attract && !Game.replaying) show("touchUI", true);
        applyTouchClass(); } }
    else if (e.pointerType==="mouse" && isTouch && matchMedia("(pointer: fine)").matches &&
        !(e.target.closest && e.target.closest("#hud,#touchUI,#weaponPanel")) &&
        !(typeof Game!=="undefined" && Game.mode==="battle" && e.target===$("game"))) { // v12 戰鬥點地圖指定目標不退出觸控模式
      isTouch = false; resetJoystick(); resetHeldButtons(); show("touchUI", false); applyTouchClass(); }
  }, {passive:true});
  document.addEventListener("contextmenu", e => { // v12 說明/資訊面板放行右鍵複製文字，戰鬥右鍵仍開武器列
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.target.closest && e.target.closest("#help,#infoPanel")) return;
    e.preventDefault(); });

  // U-13 資源提示不列檔案路徑/檔名，只給中文處置說明
  const cleanNotice = s => !s ? "" :
    (/index\.html|缺少：|image\/|data\//.test(s) ? "資源不完整，請重新下載完整遊戲包。" : s);
  let teamDefs = JSON.parse(JSON.stringify(DEFAULT_TEAMS))
    .map(t=>({...t, energy:100, type:"human"})); // U5 預設隊補 energy/type，chkAI 不誤判藍隊為電腦高手
  let lastTheme = "snow"; // 實際開局主題（隨機抽完的結果）；選擇值在 selTheme，預設 random
  const THEME_LIST = ["hell","snow","mars","forrest","desert","beach","candy","nam","junk","geiger","snow-variant"];
  const resolveTheme = sel => sel==="random" ? THEME_LIST[Math.floor(Math.random()*THEME_LIST.length)] : sel; // v24.3 隨機每局抽一張
  const restoreThemeChoice = (sv, explicitImport=false) => { // v24.3 預設隨機：舊存檔無 themeExplicit 旗標視為未自選，遷移為隨機；自選過的固定主題才還原
    if (sv.theme==="random") { $("selTheme").value="random"; return; }
    if (THEME_LIST.includes(sv.theme) && (explicitImport || sv.themeExplicit===true)) { $("selTheme").value=sv.theme; lastTheme=sv.theme; return; }
    $("selTheme").value="random"; };
  /* 設定與隊伍名保存（localStorage） */
  const validSave = o => !!o && typeof o==="object" && !Array.isArray(o) && ( // U4-32 欄位型別驗證，壞欄位不擋舊存檔回退
    (Array.isArray(o.teams) && o.teams.length===2 &&
      o.teams.every(t=>t && typeof t.name==="string" && Array.isArray(t.worms) && t.worms.length===4 &&
        t.worms.every(n=>typeof n==="string"))) ||
    (o.options && typeof o.options==="object" && !Array.isArray(o.options)) ||
    typeof o.music==="boolean");
  const store = {
    load() { for (const k of ["worms-html5-v8","worms-html5-v7","worms-html5-v6","worms-html5-v5","worms-html5-v3"]) {
               try { const v=localStorage.getItem(k); if(v){ const o=JSON.parse(v);
                 if(validSave(o)) return o; } } catch(e){} }
             return {}; },
    save() { if (store._suppress) return true; // v11 11 跨分頁套用中不回寫
      try { localStorage.setItem("worms-html5-v8", JSON.stringify({
      teams: teamDefs, music: $("chkMusic").checked, sfx: $("chkSfx").checked,
      ai: $("chkAI").checked, volMusic: $("volMusic").value, volSfx: $("volSfx").value,
      quality: $("selQuality").value, league: Game.league, leagueMode: Game.leagueMode, wormStats: Game.wormStats,
      options:{rounds:+$("optRounds").value, move:+$("optMove").value,
        placing:$("optPlacing").value, mines:+$("optMines").value,
        replay:$("optReplay").checked, roundDisp:$("optRoundDisp").checked,
        sudden:$("optSudden").checked, banzai:$("optBanzai").checked,
        tracking:$("optTracking").checked, cheat:$("optCheat").checked}, theme:$("selTheme").value, themeExplicit:$("selTheme").value!=="random", doubleBuffer })); 
      for (const k of ["worms-html5-v7","worms-html5-v6","worms-html5-v5","worms-html5-v3"]) localStorage.removeItem(k); // v28清舊鍵防復活
      store._warned=false; // v30儲存成功一次後重置警告旗標，之後失敗再提示
      document.querySelectorAll(".msg").forEach(nt=>{ // v8儲存成功清全部訊息列舊警告
        if (/^設定無法儲存/.test(nt.textContent)) nt.textContent=""; });
      { const as=$("audioStatus"); if (as && /^設定無法儲存/.test(as.textContent)) as.textContent=""; }
      return true; }
             catch (e) { console.warn("設定儲存失敗（瀏覽器儲存空間或權限）", e);
               { const warn="設定無法儲存（瀏覽器儲存受限），本次變更重開後不保留。";
                 if (!store._warned) { store._warned=true; // v28選單警告一次性
                   const nt=document.getElementById("menuMsg"); if (nt) nt.textContent=warn; }
                 document.querySelectorAll(".msg").forEach(vm=>vm.textContent=warn); // v8警告寫入全部訊息列，任何面板都看得見
                 $("audioStatus").textContent=warn; }
               return false; } },
  };
  const savedRaw = store.load();
  const saved = (savedRaw && typeof savedRaw==="object" && !Array.isArray(savedRaw)) ? savedRaw : {}; // v10 壞存檔不卡死
  let leagueMode = typeof saved.leagueMode==="boolean" ? saved.leagueMode : true; // v8非布林不誤判聯賽
  const statInt=v=>{ const n=Number(v); return Number.isFinite(n)?Math.max(0,Math.min(999999,Math.floor(n))):0; }; // v30戰績消毒：非負有限整數
  const sanitizeLeague=v=>Array.from({length:2},(_,i)=>{ const l=Array.isArray(v)?v[i]:null;
    return {P:statInt(l&&l.P),W:statInt(l&&l.W),F:statInt(l&&l.F),A:statInt(l&&l.A),D:statInt(l&&l.D)}; }); // v30補齊2隊
  const sanitizeWormStats=v=>Array.from({length:2},(_,t)=>Array.from({length:4},(_,i)=>{
    const w=Array.isArray(v)&&Array.isArray(v[t])?v[t][i]:null;
    return {kills:statInt(w&&w.kills),deaths:statInt(w&&w.deaths),turns:statInt(w&&w.turns)}; })); // v30補齊2x4並補deaths
  if (Array.isArray(saved.teams) && saved.teams.length===2 &&
      saved.teams.every(t=>t && typeof t.name==="string" && Array.isArray(t.worms) && t.worms.length===4 &&
        t.worms.every(n=>typeof n==="string")))
    teamDefs = saved.teams.map((t,i)=>({name:sliceChars(t.name,8)||DEFAULT_TEAMS[i].name,
      worms:t.worms.map((n,j)=>sliceChars(n,8)||DEFAULT_TEAMS[i].worms[j]),
      energy:[75,100,125,150,175,200,225,250,275,300,325,350,375,400,425,450,475,500].includes(+t.energy)?+t.energy:100,
      type:["human","cpu_good","cpu_ok","cpu_poor"].includes(t.type)?t.type:"human"}));
  for (let q=0;q<=10;q++) { const o=document.createElement("option");
    o.value=q; o.textContent=q; $("selQuality").appendChild(o); }
  const quality10 = v => (v===undefined||v===null||v===""||typeof v==="boolean"||!Number.isFinite(+v))
    ? null : Math.max(0,Math.min(10,Math.round(+v))); // v6 小數品質取整，不使下拉變空白
  $("selQuality").value = quality10(saved.quality) ?? 7; // U5 品質非數字回預設七，不變零
  if (typeof saved.music === "boolean") $("chkMusic").checked = saved.music;
  if (typeof saved.sfx === "boolean") $("chkSfx").checked = saved.sfx;
  if (typeof saved.ai === "boolean") $("chkAI").checked = saved.ai;
  if (saved.ai===true && teamDefs[1].type==="human") teamDefs[1].type="cpu_good"; // U5 無 teams 的 ai 存檔不遺失
  const vol10=v=>{ if (v===undefined||v===null||v===""||typeof v==="boolean") return null; v=+v; if(!isFinite(v)) return null; return Math.max(0,Math.min(10,Math.round(v>10?v/10:v))); }; // v8壞存檔音量不打成0
  if (saved.volMusic!==undefined && vol10(saved.volMusic)!==null) $("volMusic").value = vol10(saved.volMusic);
  if (saved.volSfx!==undefined && vol10(saved.volSfx)!==null) $("volSfx").value = vol10(saved.volSfx);
  if (saved.options && typeof saved.options==="object") { const o=saved.options;
    $("optRounds").value=[1,2,3,5].includes(+o.rounds)?o.rounds:2; $("optMove").value=[30,45,60,70].includes(+o.move)?o.move:60;
    $("optPlacing").value=["random","teams"].includes(o.placing)?o.placing:"random"; $("optMines").value=[0,4,8,12].includes(+o.mines)?+o.mines:8;
    $("optReplay").checked=o.replay!==false; $("optRoundDisp").checked=!!o.roundDisp;
    $("optSudden").checked=o.sudden!==false; $("optBanzai").checked=!!o.banzai;
    $("optTracking").checked=o.tracking!==false; $("optCheat").checked=!!o.cheat; }
  restoreThemeChoice(saved); // v24.3 預設隨機（舊存檔遷移），自選固定主題才還原

  // 隊伍設定欄位
  for (let t=0;t<2;t++) {
    $("teamName"+t).value = teamDefs[t].name;
    const box = $("wormNames"+t);
    teamDefs[t].worms.forEach((n,i) => {
      const label = document.createElement("label");
      label.textContent = `蟲蟲${["一","二","三","四"][i]} `;
      const input = document.createElement("input");
      input.value = sliceChars(n,8); input.dataset.t = t; input.dataset.i = i; // v25：修註解吞碼（v24 B51回歸，蟲名編輯失效）
      input.setAttribute("aria-label", (t===0?"紅隊":"藍隊")+"蟲蟲"+["一","二","三","四"][i]+"名字"); // v6 兩隊同名欄位可區分
      input.autocomplete = "off";
      input.setAttribute("enterkeyhint","done");
      input.oninput = e => { if (e.isComposing) return; const v=sliceChars(input.value,8); // v8組字中不截斷不打斷輸入法
        if (v!==input.value) input.value=v; };
      input.oncompositionend = () => { const v=sliceChars(input.value,8); if (v!==input.value) input.value=v; };
      input.onkeydown = e => { if (e.code==="Enter" && !composing(e)) { e.preventDefault();
        $("teamsBack").click(); } }; // v6 名字欄按確認鍵即確定
      label.appendChild(input); box.appendChild(label);
    });
  }
  for (let t=0;t<2;t++) { const b=$("energyBtn"+t);
    b.textContent = teamDefs[t].energy || 100;
    $("type"+t).value = teamDefs[t].type || "human";
    b.title="點按 +25、長按或右鍵 -25（75–500 環繞）";
    b.setAttribute("aria-label", (t===0?"紅隊":"藍隊")+"能量，點按加二十五，長按、右鍵、上檔鍵加點按或方向鍵左減二十五，方向鍵右加二十五"); // U5 左右調整、上下留給面板導覽
    let lpTimer=null, lpFired=false, ctxSuppressAt=0; // U-06 右鍵抑制只在 300ms 內有效
    b.addEventListener("pointerdown",()=>{ lpFired=false;
      lpTimer=setTimeout(()=>{ lpFired=true; let v=+b.textContent-25; if(v<75)v=500; b.textContent=v; },450); });
    ["pointerup","pointercancel","pointerleave"].forEach(ev=>b.addEventListener(ev,()=>{clearTimeout(lpTimer); if(ev!=="pointerup") lpFired=false;})); // v28滑出放開不吞下次點擊
    b.onkeydown = e => { if (e.code==="ArrowLeft"||e.code==="ArrowRight") { e.preventDefault(); e.stopPropagation(); // U5 左右調整能量，上下不劫持面板導覽
      let v=+b.textContent+(e.code==="ArrowLeft"?-25:25); if(v<75)v=500; if(v>500)v=75; b.textContent=v; } };
    b.onclick = e => { if (lpFired) { lpFired=false; return; }
      if (Date.now()-ctxSuppressAt<300) { ctxSuppressAt=0; return; } // U-06 只吞右鍵/長按後 300ms 內 click，下一次左鍵不被吞
      let v=+b.textContent+(e.shiftKey?-25:25); if (v>500) v=75; if (v<75) v=500; b.textContent=v; };
    b.oncontextmenu = e => { e.preventDefault(); clearTimeout(lpTimer); // v30取消長按計時，一次手勢只扣一次
      if (lpFired) { lpFired=false; ctxSuppressAt=Date.now(); return; }
      ctxSuppressAt=Date.now(); let v=+b.textContent-25; if (v<75) v=500; b.textContent=v; };
  }
  function syncEnergyAria() { [0,1].forEach(t=>{ const b=$("energyBtn"+t); // v6 能量鈕朗讀含目前值
    if (b) b.setAttribute("aria-label", (t===0?"紅隊":"藍隊")+"能量，目前 "+b.textContent+
      "，點按加二十五，長按、右鍵、上檔鍵加點按或方向鍵左減二十五，方向鍵右加二十五"); }); }
  [0,1].forEach(t=>{ const b=$("energyBtn"+t);
    if (b && window.MutationObserver) new MutationObserver(syncEnergyAria)
      .observe(b,{childList:true,characterData:true,subtree:true}); });
  syncEnergyAria();
  for (let t=0;t<2;t++) { const inp=$("teamName"+t);
    inp.setAttribute("enterkeyhint","done");
    inp.oninput = e => { if (e.isComposing) return; const v=sliceChars(inp.value,8); if (v!==inp.value) inp.value=v; }; // v8隊名組字中不截斷
    inp.oncompositionend = () => { const v=sliceChars(inp.value,8); if (v!==inp.value) inp.value=v; };
    inp.onkeydown = e => { if (e.code==="Enter" && !composing(e)) { e.preventDefault();
      $("teamsBack").click(); } }; }
  let lastCpuType="cpu_good"; // U5 記住上次電腦難度，chkAI 取消再勾選不跳回高手
  function syncChkAI() { // U4-14 電腦對手勾選反映藍隊任一電腦類型，標籤顯示目前難度
    const t=teamDefs[1].type, cb=$("chkAI");
    if (t && t!=="human") lastCpuType=t;
    cb.checked = t!=="human";
    const lab=cb.parentElement;
    const _shown = t && t!=="human" ? t : lastCpuType; // v8標籤顯示勾選後將還原的難度
    if (lab && lab.lastChild) lab.lastChild.textContent =
      ` 電腦對手（藍隊${_shown==="cpu_ok"?"普通":_shown==="cpu_poor"?"新手":"高手"}，本版追加）`;
    Game.setAI(cb.checked); }
  function readTeams() {
    for (let t=0;t<2;t++) { // v27重名驗證統一在readTeams（壞存檔不可繞過）
      teamDefs[t].name = $("teamName"+t).value.trim() || DEFAULT_TEAMS[t].name;
      document.querySelectorAll(`#wormNames${t} input`).forEach(inp => {
        teamDefs[t].worms[+inp.dataset.i] = inp.value.trim() || DEFAULT_TEAMS[t].worms[+inp.dataset.i];
      });
      teamDefs[t].energy = +$("energyBtn"+t).textContent || 100;
      teamDefs[t].type = $("type"+t).value;
      teamDefs[t].worms=teamDefs[t].worms.map(n=>sliceChars(n,8)); // v11 10 不靜默改名，重名交由確定/開始時提示
      document.querySelectorAll(`#wormNames${t} input`).forEach(inp=>inp.value=teamDefs[t].worms[+inp.dataset.i]); // v28回寫輸入框
      $("teamName"+t).value=teamDefs[t].name;
    }
    // v11 10 隊名/跨隊蟲名重複不自動改名，保留使用者輸入供畫面提示修正
    syncChkAI(); // v29 readTeams後對帳chkAI
  }

  let bannerEl = $("banner"), weaponPage = 0, helpReturn = "wormOptions"; // v10 說明返回來源（遊戲選項/F1）
  let showcaseReturn = "menu"; // v11 2 展示返回來源（閒置=主選單、手動=遊戲選項）
  const TICK_HZ = 50.078; // v17原版tick率（PIT除數0x40a2@0x151c3推導，見engine TICK_HZ）
  const tickMs = ticks => Math.round(ticks/TICK_HZ*1000); // v17原版tick量換算毫秒
  let graceUntil = 0, graceSeenTurn = null; // v11 4 回合寬限鎖定（HUD 無 grace 欄位，依回合文字切換起算 2 秒）
  const duplicateNames = () => { const all=[teamDefs[0].name,teamDefs[1].name,
      ...teamDefs[0].worms,...teamDefs[1].worms]; // v12 蟲名與任一隊名相同亦算重名
    return new Set(all).size!==all.length; };
  let weaponHoverPrev = null, weaponHoverText = ""; // v10 A 武器 hover banner 還原
  let flowGen = 0, starting = false, booting = false, importing = false; // v10 防重入/競態
  const ALL_OVERLAYS = ["setup","intro","showcase","menu","selectTeams","wormOptions","audioOptions","loadSaveOptions","exitConfirm","teams","help","infoPanel","options","suddenAsk","pause","over","matchStats"];
  const hideAllOverlays = () => { ALL_OVERLAYS.forEach(id=>show(id,false)); }; // v11 1 無預覽計時器需清
  const visibleOverlay = () => { const vis=ALL_OVERLAYS.filter(id=>!$(id).classList.contains("hidden"));
    if (!vis.length) return undefined;
    const modal=vis.filter(id=>$(id).getAttribute("aria-modal")==="true");
    const pool=modal.length?modal:vis; return pool[pool.length-1]; }; // v12 與 topModal 同判定：DOM 序最後者最上層
  function clearIdleTimers(){ clearTimeout(idleTimer); clearTimeout(attractTimer); }
  function exitAttractToMenu(manual=false){ if (window.__attractExit){removeEventListener("keydown",window.__attractExit);window.__attractExit=null;}
    Game.setAttract(false);
    // v14證據：手動退出（Space/Enter/Esc 0x2375d）下次attract延遲30秒、自然結束（0x236ac）5秒；
    // 舊版共用函式無條件5000覆寫手動30000，且輪替旗標使15秒後跳展示，皆非原版
    attractDelay=tickMs(manual?1500:250); idleShowcaseNext=false; // v17自然結束250tick後attract再入（0x236ac），舊版輪替旗標使15秒後跳展示非原版；展示改由選項手動/63秒閒置（適配明標）
    toMenu(); armIdle(); }
  Game.init($("game"), {
    onBanner(text) { bannerEl.textContent = String(text||"").replace(/HTML5\s*追加/g,"本版追加"); show("banner", !!text); }, // v11 17 作弊等 banner 純中文
    onHud: updateHud,
    onOver(title, text) {
      if (Game.attract) { exitAttractToMenu(); return; } // attract不顯示結果、5秒再入（0x236ac）
      $("overTitle").textContent = title;
      $("overFront").innerHTML=""; // U-15 結算標題只留 h2，不疊大字 canvas 重複
      $("overText").textContent = text;
      hideAllOverlays(); show("over"); show("weaponPanel", false); show("touchUI", false); show("hud", false); show("banner",false);
      clearTimeout(rotateTimer); rotateHintWasOn=false; show("rotateHint", false); document.body.classList.remove("rotateHintOn"); clearWeaponHover(); // v30結算不壓旋轉提示
      { const _st=Game.debug.state(); $("overAgain").textContent = // v8勝場達標按鈕寫新比賽不誤稱下一回合
          Math.max(...(_st.roundWins||[0]))>=((_st.options||{}).roundsToWin||2) ? "新比賽" : "下一回合"; }
      focusVisible($("overAgain")); // v30結算移焦點至下一回合
      if (!store.save()) $("overText").textContent += // v12 結算面板無 .msg，儲存失敗警告直接寫入結算文字可見處
        "\n\n設定無法儲存（瀏覽器儲存受限），本次戰績重開後不保留。";
    },
    onWeaponPanel: toggleWeapons,
    onAmmoGrant() { if (!$("weaponPanel").classList.contains("hidden")) { const f=document.activeElement?.dataset?.impl;
      const _p=$("weaponPanel"), scroll=_p.scrollTop, scrollL=_p.scrollLeft,
        gridL=_p.querySelector(".wepGrid")?.scrollLeft||0; buildWeaponPanel();
      _p.scrollTop=scroll; _p.scrollLeft=scrollL; // v11 26 重建保存 scrollLeft
      const _g=_p.querySelector(".wepGrid"); if (_g) _g.scrollLeft=gridL;
      const cell=f && document.querySelector(`.wep[data-impl="${f}"]`);
      if (cell && cell.getAttribute("aria-disabled")!=="true") { cell.focus({preventScroll:true});
        cell.scrollIntoView({block:"nearest",inline:"nearest"}); } // v11 26 焦點捲入
      else if (f) (document.querySelector(".wep.sel:not([aria-disabled])")||
        document.querySelector(".wep:not([aria-disabled])")||
        document.querySelector(".wepClose"))?.focus({preventScroll:true}); } }, // v28重建還原焦點；v6 不落禁用格
    onMenu: toMenu,
    onPause: togglePause,
    onSuddenDeathAsk() { show("weaponPanel",false); clearWeaponHover(); $("suddenElapsed").textContent=`已用時間 ${Math.floor(Game.elapsedSec/60)}:${String(Game.elapsedSec%60).padStart(2,"0")}`; show("suddenAsk"); $("suddenNo").focus({preventScroll:true}); }, // v28聚焦繼續
  });

  // U-03 突然死亡面板鍵盤啟用不被戰鬥鍵處理吞掉：面板內按鍵不冒泡到 engine
  { const el=$("suddenAsk"); if(el) el.addEventListener("keydown",e=>{
    if (e.code==="Escape" && !composing(e)) { e.preventDefault(); e.stopPropagation();
      $("suddenNo").click(); return; } // v12 突然死亡詢問 Esc 等同「繼續比賽／結束本回合」
    if (!composing(e) && ["Enter","Space"].includes(e.code)) e.stopPropagation(); }, true); }
  // U4-06 暫停面板跳脫鍵/P 直接繼續（焦點在按鈕時 engine 會擋下這兩鍵，舊版按了沒反應）
  { const el=$("pause"); if(el) el.addEventListener("keydown",e=>{
    if (e.code==="Escape" || e.code==="KeyP") { e.preventDefault(); e.stopPropagation();
      togglePause(); if ($("pause").classList.contains("hidden")) focusBattleMenu(); return; }
    if (!composing(e) && ["Enter","Space"].includes(e.code)) e.stopPropagation(); }); } // U5 方向鍵放行全域按鈕導覽
  // U-04 武器面板內按鍵不洩漏到戰鬥；U4-05 跳脫鍵由面板自己關閉（舊版放行給 engine 卻被其按鈕焦點閘門擋下）
  // U4-07 方向鍵在武器格間移動焦點（左右一格、上下一列）
  $("weaponPanel").addEventListener("keydown",e=>{
    if (e.code==="Tab") return; // v6 放行給文件層焦點陷阱，Tab 不落到背景/body
    if (composing(e)) return;
    if (e.code==="Escape") { e.preventDefault(); e.stopPropagation();
      clearWeaponHover(); show("weaponPanel",false); focusWeaponBtn(); return; }
    if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(e.code)) {
      e.preventDefault(); e.stopPropagation();
      const all=[...$("weaponPanel").querySelectorAll(".wep")]; // v6 依格位移動，空白/不可用槽不使上下鍵跳欄
      const avail=all.filter(el=>el.dataset.impl && el.getAttribute("aria-disabled")!=="true");
      if (!avail.length) return;
      if (e.code==="Home") { focusVisible(avail[0]); return; } // U5 Home/End 跳首末武器格
      if (e.code==="End") { focusVisible(avail[avail.length-1]); return; }
      const i=all.indexOf(document.activeElement);
      if (i<0) { focusVisible(["ArrowUp","ArrowLeft"].includes(e.code)
        ? avail[avail.length-1] : avail[0]); return; }
      const d=e.code==="ArrowRight"?1:e.code==="ArrowLeft"?-1:e.code==="ArrowDown"?12:-12; // v10 單列12格幾何
      for (let j=i+d; j>=0 && j<all.length; j+=d) {
        const el=all[j];
        if (el.dataset.impl && el.getAttribute("aria-disabled")!=="true") {
          focusVisible(el); return; } }
      return; }
    e.stopPropagation(); });
  function focusBattleMenu() { const bm=$("btnMenu"); // v10 桌機選單鈕隱藏，焦點落 canvas 不落隱藏鈕
    if (isTouch && bm && !bm.disabled) focusVisible(bm); else $("game").focus({preventScroll:true}); }
  function focusWeaponBtn() { const bw=$("btnWeapons"); // v10 桌機武器鈕隱藏（DOS 右鍵/Esc），焦點落 canvas
    if (isTouch && bw && !bw.disabled) focusVisible(bw); else focusBattleMenu(); }
  let canvasDownPos=null; // v11 34 微拖門檻記錄
  $("game").addEventListener("pointerdown",e=>{
    canvasDownPos={x:e.clientX,y:e.clientY};
    if (typeof Game!=="undefined" && Game.attract && Game.mode==="battle") {
      e.preventDefault(); e.stopPropagation(); exitAttractToMenu(); return; } // v11 6 展示點按退出且不啟動鏡頭拖曳
    if (!$("weaponPanel").classList.contains("hidden")) {
      e.preventDefault(); e.stopPropagation(); } }, true); // v11 27 開武器列停鏡頭拖曳
  ["pointermove","mousemove","wheel"].forEach(ev=>$("game").addEventListener(ev,e=>{
    if (!$("weaponPanel").classList.contains("hidden") ||
        (typeof Game!=="undefined" && Game.attract)) { // v11 6 展示中鏡頭不被滑鼠/拖曳帶走
      e.preventDefault(); e.stopPropagation(); } }, {capture:true,passive:false})); // v11 27 開列停平移/縮放
  $("game").addEventListener("click",e=>{ // v6 武器面板開啟時點地圖不指定目標/不開火
    if (!$("weaponPanel").classList.contains("hidden")) {
      e.preventDefault(); e.stopPropagation(); return; }
    if (["airstrike","teleport"].includes(lastHudWeapon) && canvasDownPos &&
        Math.hypot(e.clientX-canvasDownPos.x,e.clientY-canvasDownPos.y)>4) {
      e.preventDefault(); e.stopPropagation(); // v11 34 微拖>4px不誤射，點按語意不變
      bannerEl.textContent="拖曳只移鏡頭，未指定目標；請點按目標位置"; show("banner",true); } }, true);
  function fmtTime(s) { return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; }
  let kodataUrl = "", scorbdatUrl = "", font1Img = null;
  function drawClockFont(text) { // 原版 FONT1 數字
    const el = $("clock");
    if (!font1Img || /[^0-9: ]/.test(text)) { el.textContent = text; el.title = text; drawClockFont._last=null; return; } // U-12「無限」以中文顯示，不走點陣數字
    let cv = $("clockCanvas");
    if (!cv) { cv = document.createElement("canvas"); cv.id = "clockCanvas"; cv.setAttribute("aria-hidden","true"); // U4-30 時鐘容器已有中文 aria-label
      el.textContent = ""; el.appendChild(cv); }
    if (drawClockFont._last===text && cv.width) { el.title=text; return; }
    drawClockFont._last=text;
    cv.width = Math.max(14,text.length * 14); cv.height = 16;
    const c = cv.getContext("2d"); c.imageSmoothingEnabled = false;
    let x = 0;
    for (const ch of text) {
      if (/[0-9:]/.test(ch)) {
        const idx = ch.charCodeAt(0) - 0x20;
        c.drawImage(font1Img, idx*8, 0, 8, 8, x, 0, 14, 14);
      }
      x += 14; // 空格也佔寬，閃爍不跳動
    }
    el.title = text;
  }
  const assetUrlCache = new Map();
  window.__wormsClearAssetUrlCache = () => { assetUrlCache.clear(); paletteCache.clear(); }; // v8資源重置同步清ui快取
  function assetUrl(path) { // 前端素材 URL 快取，缺檔回 null 不擋流程（v12）
    if (!assetUrlCache.has(path)) { const pr=Assets.url(path).catch(() => null); // v26失敗不快取
      assetUrlCache.set(path, pr); pr.then(u=>{ if(!u && assetUrlCache.get(path)===pr) assetUrlCache.delete(path); }); }
    return assetUrlCache.get(path);
  }
  async function setImg(id, path) { const el = $(id); if (!el) return false;
    const seq=(el._imgSeq=(el._imgSeq||0)+1); // v26序號防舊圖覆蓋新圖
    el.onerror=()=>el.classList.add("assetBroken"); // 缺檔/破圖隱藏不留破圖圖示（v19）
    el.onload=()=>el.classList.remove("assetBroken");
    const u = await assetUrl(path); if (seq!==el._imgSeq) return false;
    if (!u) { el.classList.add("assetBroken"); return false; }
    el.src = u; return true; }
  const paletteCache = new Map(); // v11 14 色票繪製死函式已刪，保留快取容器供資源重置清除
  function iconCanvas(impl, rowOff=0) { // ICONS 24x24（0x1091b 載入，v12 HUD/選單接）
    const icons = Game.iconsImage(); const w = WEAPONS.find(x => x.impl === impl);
    if (!icons || !w || w.col === null) return null;
    const cv = document.createElement("canvas"); cv.width = cv.height = 24;
    cv.getContext("2d").drawImage(icons, w.col * 24, (w.row + rowOff) * 24, 24, 24, 0, 0, 24, 24);
    return cv;
  }
  let loadingDepth = 0, loadingTimer = null; // v11 7 載入逾時計時
  async function showLoading(msg) { // LOADING.WRW/WCT 字串 0x502dc/0x502f2、載入函式 0x145b1；
    // demo DATA/MARS 未附 LOADING 檔（缺檔），有檔才顯示圖，無檔以 FRONTFNT LOADING 字代（不合成冒充，v12）
    loadingDepth++;
    $("loadingMsg").textContent = msg || "載入中…"; // U-15 載入只留一處文字
    show("loading");
    clearTimeout(loadingTimer); const _exit=$("loadingExit"); if (_exit) _exit.classList.add("hidden");
    loadingTimer=setTimeout(()=>{ if (loadingDepth>0 && _exit) { _exit.classList.remove("hidden");
      $("loadingMsg").textContent="載入時間較久，可繼續等待或返回主選單。"; } },12000); // v11 7 逾時出口不卡死
    const u = (await Assets.hasFile("image/mars/loading.png").catch(() => false)) ? await assetUrl("image/mars/loading.png") : null; // v24：缺檔不請求
    if (u) { $("loadingImg").src = u; $("loadingImg").classList.add("ready"); }
  }
  function hideLoading() { loadingDepth = Math.max(0, loadingDepth - 1);
    if (!loadingDepth) { clearTimeout(loadingTimer); show("loading", false); } }
  let frontendGen=0; // v30前端素材世代，重匯入後舊非同步回填失效
  async function applyFrontendAssets() { // 前端載入表 0x108c6-0x10994 逐項接畫面（v12）
    const gen=++frontendGen;
    // v30已定案隱藏的展示素材（paletteStrip/kodataStrip/scorbdatBar/panelScorb/menuLayer/menuBg/
    // panelWlogo/setupLogos）不再載入，只抓畫面實際顯示者，避免浪費與無意義404
    setImg("helpSc", "image/pics/sc0.png");            // SC0 說明配圖（showcase 表 0x22e13 起 12 張）
    setImg("menuWlogo", "image/mars/wlogo.png");       // v9 DOS主選單背景WLOGO全幅（0x23969還原320x168）
    assetUrl("image/mars/wlogo.png").then(u=>{ if(u) document.documentElement.style.setProperty("--wlogo",`url(${u})`); }).catch(()=>{});
    assetUrl("image/mars/scorb.png").then(u=>{ if(u) document.documentElement.style.setProperty("--scorb",`url(${u})`); }).catch(()=>{});
    setImg("showcaseWlogo", "image/mars/wlogo.png");   // 展示商標（0x1097a，v14）
    const bw = $("btnWeaponsIcon"), ic = iconCanvas("bazooka");
    if (bw && ic) bw.getContext("2d").drawImage(ic, 0, 0); // 武器鈕 ICONS 火箭筒圖示
    if (gen!==frontendGen) return;
   
  }
  function updateHud(h) { lastHudPhase = h.phase; lastHudWeapon = h.weapon;
    if (h.turnText && graceSeenTurn!==h.turnText) { const first=!graceSeenTurn; graceSeenTurn=h.turnText;
      if (!first && h.phase==="aim") graceUntil=Date.now()+2000; } // v12 首個非空回合文字視首回合，空字串不誤鎖寬限
    { const hudEl=$("hud"), hh=hudEl.classList.contains("hidden")?0:hudEl.offsetHeight; // v10 實測 HUD 高
      if (hh && updateHud._hudH!==hh) { updateHud._hudH=hh;
        document.documentElement.style.setProperty("--hud-h", hh+"px"); } }
    { const bw=$("btnWeapons"), bm=$("btnMenu"); // U-21 不可用狀態 disabled 外觀，不假裝可點
      const wepOff = !!(Game.attract || Game.replaying || Game.replayKeyLock || Game.aiTurn || Game.paused || h.phase!=="aim" || h.charging || Date.now()<graceUntil); // v12 P 凍結暫停中武器鈕亦禁用
      if (bw.disabled!==wepOff) { bw.disabled=wepOff; bw.setAttribute("aria-disabled",String(wepOff));
        if (wepOff && document.activeElement===bw) focusWeaponBtn(); } // v12 禁用時焦點改落選單鈕/canvas，不落 BODY
      { const panelOpen2=!$("weaponPanel").classList.contains("hidden"); // v12 武器鈕 title/aria 說明禁用原因與開啟頁碼
        const reason=Game.paused?"暫停中":Date.now()<graceUntil?"回合寬限中，稍候再選武器"
          :h.charging?"蓄力中不可切換武器":Game.aiTurn?"電腦回合":Game.attract?"展示模式"
          :Game.replaying?"重播中":Game.replayKeyLock?"重播結束，鍵盤鎖定至回合重置":h.phase!=="aim"?"非瞄準階段":"";
        const lab=panelOpen2?`武器選單第 ${weaponPage+1} 頁，共 2 頁，點按翻頁`
          :wepOff?`開啟武器選單（目前不可用：${reason}）`:"開啟武器選單";
        if (updateHud._bwLab!==lab) { updateHud._bwLab=lab;
          bw.setAttribute("aria-label",lab); bw.title=wepOff&&!panelOpen2?reason:""; } }
      const menuOff = !!Game.replaying; // 展示模式選單鈕是退出出口，保持可用
      if (bm.disabled!==menuOff) { bm.disabled=menuOff; bm.setAttribute("aria-disabled",String(menuOff));
        if (menuOff && document.activeElement===bm) $("game").focus({preventScroll:true}); } // v12 禁用時焦點改落 canvas，不落 BODY
      if (Game.attract && !$("touchUI").classList.contains("hidden")) show("touchUI",false); }
    { const replayOff = !!(Game.attract || Game.replaying); // U5 重播中觸控鈕仍顯示可按卻無作用 → 隱藏，重播後還原
      if (replayOff && !$("touchUI").classList.contains("hidden")) show("touchUI",false);
      else if (!replayOff && isTouch && !$("hud").classList.contains("hidden") &&
               $("over").classList.contains("hidden") && $("touchUI").classList.contains("hidden"))
        show("touchUI",true); }
    { const joyOff = !!(Game.attract || Game.replaying || Game.replayKeyLock || Game.aiTurn || Game.paused ||
        !["aim","retreat","firing","busy2"].includes(h.phase) || !$("weaponPanel").classList.contains("hidden") || // v6 連射/霰彈第二槍可搖桿瞄準
        !$("pause").classList.contains("hidden") || !$("suddenAsk").classList.contains("hidden"));
      updateHud._joyTurn=h.turnText; // v11 31 回合切換保留按住向量，進入可用階段自動接管
      if (Game.attract || Game.replaying) resetJoystick();
      else if (Game.aiTurn || Game.paused ||
          !$("weaponPanel").classList.contains("hidden") || !$("pause").classList.contains("hidden") ||
          !$("suddenAsk").classList.contains("hidden")) suspendJoystick(); // v12 保留按住 ptr，解除後自動接管
      else if (!["aim","retreat","firing","busy2"].includes(h.phase))
        for (const c of Object.keys(dirSources)) setDirKey(c,"joystick",false); // v11 31 跨階段只停輸入不丟向量
      const joy=$("joystick");
      if (joy) { joy.classList.toggle("disabled", joyOff);
        joy.setAttribute("aria-disabled", String(joyOff)); } }
    { const panelOpen = !$("weaponPanel").classList.contains("hidden");
      const overlayOpen = panelOpen || !$("pause").classList.contains("hidden") ||
        !$("suddenAsk").classList.contains("hidden");
      const baseOff = !!(Game.attract || Game.replaying || Game.replayKeyLock || Game.aiTurn || Game.paused || overlayOpen); // v13重播鎖定期觸控禁用淡化，選單鈕保留
      const setOff = (id,off) => { const e=$(id); if (!e || e.disabled===off) return;
        e.disabled=off; e.setAttribute("aria-disabled",String(off));
        if (off && heldResets.has(id)) heldResets.get(id)(); }; // v6 禁用當下解除按住狀態
      // v6 AI/結算/面板期間觸控鈕禁用淡化，不假裝可按（回蟲在 AI 回合仍可看蟲）
      setOff("tJump", baseOff || !["aim","retreat"].includes(h.phase));
      setOff("tLeft", baseOff || !["aim","retreat","firing","busy2"].includes(h.phase)); // v8左右鈕比照禁用淡化不假裝可按
      setOff("tRight", baseOff || !["aim","retreat","firing","busy2"].includes(h.phase));
      setOff("tFire", baseOff || !["aim","drilling"].includes(h.phase)); // v8鑽地中發射鈕可用停鑽頭
      { const tf=$("tFire"), lab=h.phase==="drilling"?"停止":"發射";
        if (tf.textContent!==lab) { tf.textContent=lab; tf.setAttribute("aria-label", lab==="停止"?"停止鑽地":"發射，按住蓄力、放開發射"); } }
      setOff("tAimUp", baseOff || !["aim","firing","busy2"].includes(h.phase));
      setOff("tAimDown", baseOff || !["aim","firing","busy2"].includes(h.phase));
      setOff("tCenter", !!(Game.attract || Game.replaying || overlayOpen));
      const fuseOff = !(["grenade","cluster","banana"].includes(h.weapon) &&
        h.phase==="aim" && !baseOff && !h.charging && Date.now()>=graceUntil); // v11 33 鎖定期禁用
      // U5 非手榴彈類武器引信/彈跳鈕仍可按無反應 → 禁用並淡化
      setOff("tFuse", fuseOff); setOff("tBounce", fuseOff); }
    if ((h.phase!=="aim" || Game.aiTurn) && !$("weaponPanel").classList.contains("hidden")) { clearWeaponHover(); show("weaponPanel",false);
      if ($("weaponPanel").contains(document.activeElement)) // U5 武器鈕已禁用時焦點改落選單鈕，不落 body
        focusWeaponBtn(); }
    { const bt=h.bounceHigh?"彈跳 高":"彈跳 低"; if (updateHud._bounce!==bt) { updateHud._bounce=bt;
      $("tBounce").textContent=bt;
      $("tBounce").setAttribute("aria-label","切換彈跳高低，目前"+(h.bounceHigh?"高":"低")); } } // v29觸控彈跳文字與引擎同步；v6 朗讀含目前值
    if (updateHud._turn!==h.turnText) { updateHud._turn=h.turnText; $("turnInfo").textContent = h.turnText; }
    // KODATA 能量條：左條133+KO徽章+右條，滿寬 q=133*值/(4*max)
    { // KODATA單條：左條133+KO徽22+右條133（0x11910），顯示值逐tick趨近
      if (!updateHud._disp || h.resetDisp || updateHud._disp.length!==h.teams.length) updateHud._disp=h.teams.map(t=>t.hp);
      const nowMs=performance.now(), dtMs=Math.min(80,Math.max(0,nowMs-(updateHud._lastMs||nowMs))); updateHud._lastMs=nowMs;
      h.teams.forEach((t,i)=>{ const target=t.hp>0&&t.hp<10?10:t.hp; // 總HP 1..9最小顯示10（0x11c01）
        const step=2*Math.max(1,Math.min(4,dtMs/20))*(t.max/400); // 線性趨近（0x11916）
        const d=updateHud._disp[i];
        updateHud._disp[i]=d<target?Math.min(target,d+step):Math.max(target,d-step); });
      const bg = kodataUrl ? `background-image:url(${kodataUrl});` : "";
      const q0=Math.max(0,Math.min(133,Math.round(133*(updateHud._disp[0]||0)/Math.max(1,h.teams[0].max||400)/2)*2||0)); // v8能量條寬量化2px不每幀重建innerHTML
      const q1=Math.max(0,Math.min(133,Math.round(133*(updateHud._disp[1]||0)/Math.max(1,h.teams[1].max||400)/2)*2||0));
      const pct=q=>(q/288*100).toFixed(2)+"%"; // v30能量條以288座標系百分比定位，小螢幕不重疊
      const bgPct=q=>q>0?(28800/q).toFixed(2)+"%":"100%"; // fill背景寬還原為整條寬
      const barsKey=[h.teams.map(t=>[t.name,t.hp,t.alive,t.color,t.max].join("/")).join("|"),q0,q1,kodataUrl].join("#");
      const barsHtml = updateHud._barsKey===barsKey ? updateHud._barsHtml : h.teams.length>2
       ? `<div class="teamBar multiTeam">`+h.teams.map((tm,i)=>`<span style="color:${tm.color}">${esc(tm.name)} ${tm.hp}（存活${tm.alive}）</span>`).join("・")+`</div>` // v25 attract多隊HUD
       : `<div class="teamBar"><span style="color:${h.teams[0].color}">${esc(h.teams[0].name)}</span>
        <div class="bar" style="width:min(340px,36vw);height:18px;position:relative;${bg}background-size:100% 56px;background-position:0 -14px">
        <div class="fill" style="width:${pct(q0)};height:18px;background-color:${h.teams[0].color};${bg}background-size:${bgPct(q0)} 56px;background-position:0 0"></div>
        <div style="position:absolute;left:46.18%;top:-3px;width:7.64%;height:24px;${bg}background-size:1309.09% 56px;background-position:50% 0"></div>
        <div class="fill" style="position:absolute;left:auto;right:0;top:0;width:${pct(q1)};height:18px;background-color:${h.teams[1].color};${bg}background-size:${bgPct(q1)} 56px;background-position:100% -14px"></div></div>
        <span style="color:${h.teams[1].color}">${esc(h.teams[1].name)}</span></div>`;
      if (updateHud._barsHtml!==barsHtml) { updateHud._barsHtml=barsHtml; updateHud._barsKey=barsKey; $("teamBars").innerHTML=barsHtml; // v12 差異更新：key 未變不重組 DOM
        $("teamBars").setAttribute("aria-label", h.teams.map(t=>`${t.name}總血量${t.hp}，存活${t.alive}`).join("；")); } } // v10 總血量只供朗讀
    const wf = $("windFill"); // U-31 windBar 寬度回 CSS 控制，fill 以百分比定位（119 座標系：負向 cap61、正向 cap58，0x11e3a）
    const wt = Math.round(h.wind); // U-27 數字與條統一用顯示值，不用目標值
    const cap = wt < 0 ? 61 : 58; // v8風力條與數字同用捨入值，0.4不顯示無風卻有刻度
    const wpx = Math.min(cap, Math.round(58*Math.abs(wt)/16));
    const wr = $("windFillR"); // v10 左段/右段分開繪（0x11d77），中央留縫
    wf.style.width = (wt<0 ? wpx/119*100 : 0) + "%";
    wf.style.left = ((61-wpx)/119*100) + "%";
    if (wr) { wr.style.width = (wt>0 ? wpx/119*100 : 0) + "%"; wr.style.left = (61/119*100) + "%"; }
    { const wtxt=wt===0?"無風":(wt<0?"← ":"→ ")+Math.abs(wt);
    if (updateHud._wind!==wtxt) { updateHud._wind=wtxt; $("windVal").textContent=wtxt;
      $("windBox").setAttribute("aria-label", wt===0?"風力：無風"
        :"風力：向"+(wt<0?"左":"右")+" "+Math.abs(wt)); } } // v24：風力數字只顯示一次；v6 箭頭有中文朗讀
    let info = isTouch // U4-02 觸控版省略「武器：」與鍵盤提示，窄螢幕不切字/不換行擠壓
      ? `${h.weaponZh}（${h.ammo === Infinity ? STR.ammoInf : STR.ammoLeft(h.ammo)}）`
      : `${STR.weapon}：${h.weaponZh}（${h.ammo === Infinity ? STR.ammoInf : STR.ammoLeft(h.ammo)}）`;
    if (h.aimable && h.phase === "aim") { // v9 C02 噴火鑽三段吸附顯示
      const deg = h.weapon==="blowtorch" ? (h.aimDeg<=-16?-32:h.aimDeg>=16?32:0) : h.aimDeg;
      info += isTouch ? `・角度 ${deg}°`
        : `・角度 ${deg}°（↑↓調整${h.weapon==="blowtorch"?"，噴火鑽三段 -32/0/32":""}）`; }
    if (!isTouch && ["grenade","cluster","banana"].includes(h.weapon)) info += `・${STR.fuse(h.fuse)}・彈跳${h.bounceHigh?"高":"低"}`; // U-11 桌機顯示引信/彈跳；U4-02 觸控版小鈕已顯示，不重複擠壓 HUD
    if (h.shotsLeft) info += `・${STR.shotsLeft(h.shotsLeft)}`;
    if (h.needTarget) info += h.hasTarget
      ? (isTouch ? "・已設目標，可開火" : "・已預設目標，可直接開火（點選地圖可改目標）")
      : (["airstrike","teleport"].includes(h.weapon) ? "・點按目標位置（拖曳只移鏡頭、不發射）" : `・${STR.pickTarget}`); // v11 34 微拖誤射文案
    if (updateHud._info!==info) { updateHud._info=info; $("weaponInfo").textContent = info; }
    const powerVal=16+h.power*136;
    { const pw=$("powerWrap"), on=h.charging && powerVal>17; // power17不繪（0x117cd）；v10 預留高度 HUD 不跳動
      pw.classList.remove("hidden"); pw.classList.toggle("powerIdle", !on);
      pw.setAttribute("aria-hidden", String(!on)); }
    { const pv=h.charging?Math.round(Math.min(1,Math.max(0,h.power))*100):0; // U4-36 蓄力 meter 數值供輔助科技
      if (updateHud._powerAria!==pv) { updateHud._powerAria=pv;
        $("powerWrap").setAttribute("aria-valuenow",String(pv));
        $("powerWrap").setAttribute("aria-valuetext","百分之"+pv); } } // v6 蓄力朗讀含百分比
    { // v24 蓄力條比照原版：149×6（320×200 畫面 x165 y187，0x117cd/0x144b5），
      // 填充寬 trunc((power-16)*150/134) 上限149（0x11815-0x11849），
      // 已填=SCORBDAT 下半漸層（+0x780）、未填=上半暗紫（0x11860/0x11879）；
      // 依舞台寬等比放大（適配），手機直式亦同比例
      const stageW = Math.min(window.innerWidth||320, 1280);
      const W = Math.round(Math.max(180, Math.min(596, stageW*149/320)));
      const H = Math.max(10, Math.round(W*6/149));
      const pb=$("powerBar"), pf=$("powerFill");
      pb.style.width=W+"px"; pb.style.height=H+"px";
      const bgW=Math.round(W*320/149), bgH=H*2;
      pb.style.backgroundSize=bgW+"px "+bgH+"px"; pb.style.backgroundPosition="0 0";
      pf.style.backgroundSize=bgW+"px "+bgH+"px"; pf.style.backgroundPosition="0 -"+H+"px";
      const fill149=Math.min(149, Math.trunc(Math.max(0,powerVal-16)*150/134));
      pf.style.width=Math.round(fill149*W/149)+"px"; }
    { const tb=$("teamBars"); // v12 KODATA 頂部停駐（CSS top:16px，0x11f7a）；蓄力時上推 power/5（powerVal 由 HUD h.power 取得）
      if (tb) tb.style.transform=isTouch?""
        :`translateX(-50%) translateY(${h.charging?-Math.round(powerVal/5):0}px)`; }
    const showMatch = h.options && h.options.roundTimeDisp;
    const matchTxt = showMatch ? (h.matchTime>59 ? String(Math.floor(h.matchTime/60)) : String(h.matchTime).padStart(2,"0")) : ""; // 分顯示整除（0x2337c）
    const blink = showMatch && h.matchTime<=60 && ((h.tick||0)%32<16); // tick閃爍（0x2337c）
    drawClockFont(`${isFinite(h.turnTime)?String(h.turnTime).padStart(2,"0"):"無限"}${matchTxt?" "+(blink?" ".repeat(matchTxt.length):matchTxt):""}`); // U-12 無限回合顯示「無限」
    $("clock").dataset.label = isFinite(h.turnTime) ? `回合 ${h.turnTime} 秒` : "回合時間無限";
    $("clock").setAttribute("aria-label", isFinite(h.turnTime)
      ? `回合剩 ${h.turnTime} 秒，比賽剩 ${Math.max(0,Math.round(h.matchTime))} 秒`
      : `回合時間無限，比賽剩 ${Math.max(0,Math.round(h.matchTime))} 秒`); // U-12 aria 中文，不讀 Infinity
    if (h.phase === "retreat") { $("weaponInfo").textContent =
      `撤退中！剩 ${Math.ceil(h.retreatTimer)} 秒，快逃開！`; updateHud._info=null; } // v10 快取失效，下一回合不卡撤退文字
    if (updateHud._fuse!==h.fuse) { updateHud._fuse=h.fuse;
      $("tFuse").textContent = `引信 ${h.fuse} 秒`;
      $("tFuse").setAttribute("aria-label",`切換引信秒數，目前 ${h.fuse} 秒`); } // v6 朗讀含目前秒數
    { const low = Game.ammoOf(h.weapon)===1; // 剩1發剪影閃爍（ICONS row+2，v15；v17 修閃爍只畫一次）
      const blink = low && !matchMedia("(prefers-reduced-motion: reduce)").matches &&
        Math.floor(performance.now()/400)%2 ? 2 : 0; // v6 減少動態不閃爍
      const key = h.weapon+"|"+blink;
      if (updateHud._iconKey!==key) { updateHud._iconKey=key;
        const ic = iconCanvas(h.weapon, blink), cv = $("hudWeaponIcon");
        if (cv && ic) { const c = cv.getContext("2d"); c.clearRect(0,0,24,24); c.drawImage(ic, 0, 0); }
        const bw = $("btnWeaponsIcon"); // 觸控武器鈕同步目前武器圖示（v17）
        if (bw && ic) { const c2 = bw.getContext("2d"); c2.clearRect(0,0,24,24); c2.drawImage(ic, 0, 0); } } }
    if (updateHud._wepSel!==h.weapon) { updateHud._wepSel=h.weapon; // v9 C35 差異更新
      document.querySelectorAll(".wep").forEach(el => {
        el.classList.toggle("sel", el.dataset.impl === h.weapon);
        if (el.hasAttribute("aria-pressed")) el.setAttribute("aria-pressed",String(el.dataset.impl===h.weapon)); }); }
  }

  document.addEventListener("keydown", e => { // v9 DOS隊伍編輯Shift+Insert清除該行（README TEAM ENTRY）
    if (e.shiftKey && e.code==="Insert" && e.target && e.target.tagName==="INPUT") {
      e.preventDefault(); e.target.value=""; e.target.dispatchEvent(new Event("input",{bubbles:true})); } });
  function showWeaponHover(text) { // v10 A hover/聚焦顯示武器名（彈藥）（0x18865）
    if (!weaponHoverPrev) weaponHoverPrev = {text:bannerEl.textContent,
      hidden:bannerEl.classList.contains("hidden")};
    weaponHoverText = text; bannerEl.textContent = text; show("banner", true); }
  function clearWeaponHover() { // v11 24 只還原 banner，不清 sel 格閃爍 interval
    if (weaponHoverPrev) { const prev=weaponHoverPrev; weaponHoverPrev=null;
      if (bannerEl.textContent===weaponHoverText) { bannerEl.textContent=prev.text;
        show("banner", !prev.hidden && !!prev.text); } weaponHoverText=""; } }
  function buildWeaponPanel() {
    const _st=Game.debug.state(); // v8面板開頭取一次state共用，不逐格複製陣列
    clearWeaponHover();
    const panel = $("weaponPanel");
    panel.querySelectorAll(".wep").forEach(el=>{ if(el._blink) clearInterval(el._blink); }); // v11 24 重建才清舊閃爍
    panel.innerHTML = "";
    const head = document.createElement("div"); head.className = "wepHead"; // U-30 標題/翻頁/關閉列 sticky，捲動不捲走
    const title = document.createElement("h3"); title.id = "wepTitle";
    title.textContent = "選擇武器"; head.appendChild(title); // v6 頁碼只在翻頁鈕，標題列窄螢幕不折三列
    const close = document.createElement("button");
    close.textContent = "✕ 關閉"; close.className = "wepClose";
    close.onclick = e => { AudioSys.playSfx(30,1,_st.active?.x); clearWeaponHover(); show("weaponPanel", false); focusWeaponBtn(); }; // v30關閉後焦點回武器鈕（v9僅觸控顯示，桌機照DOS右鍵/Esc）
    panel.appendChild(head);
    const grid = document.createElement("div"); grid.className = "wepGrid";
    const icons = Game.iconsImage();
    // v21替代槽邏輯（原版面板槽依彈藥切換0x13775集束→香蕉/0x137d1烏茲→迷你/0x1382d地雷→綿羊）：
    // 替代武器彈藥>0時該槽顯示替代武器，耗盡自動回退原武器。選替代槽而非新增槽，維持原版24槽兩頁。
    const ALT={cluster:"banana",uzi:"minigun",mine:"sheep"};
    const list = WEAPONS.filter(w=>w.idx<=23).map(w=>{
      const alt=ALT[w.impl];
      if (alt && Game.ammoOf(alt)>0) return WEAPONS.find(x=>x.impl===alt)||w;
      return w; });
    const pages = 2;
    if (weaponPage>=pages) weaponPage=0;
    const pageBtn = document.createElement("button");
    pageBtn.textContent = `第 ${weaponPage+1}／${pages} 頁・翻頁`; pageBtn.className="wepClose"; pageBtn.dataset.pageBtn="1";
    pageBtn.setAttribute("aria-label",`武器選單第 ${weaponPage+1} 頁，共 ${pages} 頁，點按翻頁`);
    pageBtn.onclick = () => { weaponPage=(weaponPage+1)%pages; AudioSys.playSfx(30,1,_st.active?.x); buildWeaponPanel();
      document.querySelector('[data-page-btn="1"]')?.focus({preventScroll:true}); }; // v30翻頁後焦點保留在翻頁鈕
    head.appendChild(pageBtn); head.appendChild(close);
    const scrollHint=document.createElement("span"); scrollHint.className="wepScrollHint";
    scrollHint.textContent="左右捲動看全部武器"; scrollHint.setAttribute("aria-hidden","true");
    head.appendChild(scrollHint); // v11 42 直式捲動提示
    for (const w of list.slice(weaponPage*12, weaponPage*12+12)) { // 兩頁各12槽
      const div = document.createElement("div");
      if (w.col===null) { div.className="wep off"; div.setAttribute("aria-hidden","true"); grid.appendChild(div); continue; } // 空白槽不繪製（0x13d5b）
      div.className = "wep"; div.dataset.impl = w.impl || "";
      if (w.impl && _st.weapon===w.impl) div.classList.add("sel"); // v30開面板可聚焦目前武器
      const cv = document.createElement("canvas"); cv.width = cv.height = 24;
      cv.setAttribute("aria-hidden","true"); // v6 武器名/彈藥已在格子標籤，圖示不重複朗讀
      const unavailable = w.demoMissing || !w.impl ||
        (w.impl && Game.ammoOf(w.impl) <= 0);
      const ammoLabel = w.demoMissing ? STR.demoMissing : !w.impl ? STR.notImpl
        : Game.ammoOf(w.impl)===Infinity ? STR.ammoInf : STR.ammoLeft(Game.ammoOf(w.impl));
      const drawIcon = (icons && w.col!==null && !unavailable) // v10 33 不可用不繪圖示只留空格（0x13d5b），aria 保留
        ? row=>{ const c=cv.getContext("2d"); c.clearRect(0,0,24,24);
            c.drawImage(icons,w.col*24,row*24,24,24,0,0,24,24); } : null;
      const startBlink = () => { if (!drawIcon || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        clearInterval(div._blink); let n=0; // v10 34 當前格/hover 切剪影列閃爍（0x13d77）
        div._blink=setInterval(()=>{ if(!div.isConnected){clearInterval(div._blink);return;}
          drawIcon(w.row+(n++%2?2:0)); },160); };
      const stopBlink = () => { clearInterval(div._blink); if (drawIcon) drawIcon(w.row); };
      if (drawIcon) { drawIcon(w.row); if (div.classList.contains("sel")) startBlink(); }
      const extraTag=["banana","sheep","ninja","bungee","minigun"].includes(w.impl)?"（追加）":""; // v12 追加武器明標
    div.onmouseenter = div.onfocus = () => { showWeaponHover(w.zh+extraTag); startBlink(); }; // v12 hover banner 只顯示武器名不顯示彈藥（0x13e83）
      div.onmouseleave = div.onblur = () => { clearWeaponHover();
        if (div.classList.contains("sel")) startBlink(); else stopBlink(); };
      div.appendChild(cv);
      const name = document.createElement("div"); name.textContent = w.zh+extraTag; div.appendChild(name); // v12 觸控名稱小字含追加明標
      const sub = document.createElement("div"); sub.className = "ammo";
      if (w.demoMissing) { sub.textContent = STR.demoMissing; div.classList.add("off");
        div.setAttribute("role","button"); div.tabIndex=-1; // v11 25 不可用格語意完整但不進 Tab 序
        div.setAttribute("aria-disabled","true"); div.setAttribute("aria-label",w.zh+extraTag+"（不可用，"+STR.demoMissing+"）");
      div.title=w.zh+extraTag+"（不可用）";
      div.onclick=()=>{ clearWeaponHover(); bannerEl.textContent=w.zh+extraTag+"不可用："+STR.demoMissing; show("banner",true); }; } // v12 不可用格點擊 banner 說明
      else if (!w.impl) { sub.textContent = STR.notImpl; div.classList.add("off");
        div.setAttribute("role","button"); div.tabIndex=-1;
        div.setAttribute("aria-disabled","true"); div.setAttribute("aria-label",w.zh+extraTag+"（不可用，"+STR.notImpl+"）");
      div.title=w.zh+extraTag+"（不可用）";
      div.onclick=()=>{ clearWeaponHover(); bannerEl.textContent=w.zh+extraTag+"不可用："+STR.notImpl; show("banner",true); }; } // v12 不可用格點擊 banner 說明
      else {
        const a = Game.ammoOf(w.impl);
        sub.textContent = a === Infinity ? STR.ammoInf : STR.ammoLeft(a);
        if (a <= 0) div.classList.add("off");
        div.title = w.zh+extraTag + ((WEAPON_RULES[w.impl]||{}).note ? "・"+WEAPON_RULES[w.impl].note : ""); // v12 title 不顯示彈藥數（0x13e83）
        div.setAttribute("role","button");
        div.setAttribute("aria-label",w.zh+extraTag+"，"+sub.textContent+(unavailable?"（不可用）":"")); // U4-08 彈藥一併讀出（朗讀保留，視覺 hover 不顯示）
        div.setAttribute("aria-pressed",String(_st.weapon===w.impl)); // U4-08 目前武器狀態
        if (unavailable) { div.tabIndex=-1; div.setAttribute("aria-disabled","true"); } // v30不可用不進Tab序
        else div.tabIndex=0;
        div.onclick = () => { const now=Game.ammoOf(w.impl);
          if (now > 0 && Game.setWeapon(w.impl)) { AudioSys.playSfx(30,1,_st.active?.x); clearWeaponHover(); show("weaponPanel", false);
            focusWeaponBtn(); } // U5 選武器後焦點回武器鈕，不落 body
          else if (now > 0) { clearWeaponHover(); bannerEl.textContent=w.zh+extraTag+"目前不可切換（寬限/階段限制）"; show("banner",true);
        buildWeaponPanel(); (document.querySelector(".wep.sel:not([aria-disabled])")||
            document.querySelector(".wep:not([aria-disabled])")||document.querySelector(".wepClose"))?.focus({preventScroll:true}); }
      else { clearWeaponHover(); bannerEl.textContent=w.zh+extraTag+"不可用：彈藥已用完"; show("banner",true); } }; // v12 點不可用武器 banner 說明，不重建面板
        div.onkeydown = e => { if (!composing(e)&&(e.code==="Enter"||e.code==="Space")) { e.preventDefault(); e.stopPropagation(); div.onclick(); } }; // U-04 不洩漏空白/確認鍵到戰鬥；U4-05 跳脫/方向鍵冒泡給面板處理
      }
      // v24：彈藥數字已在 sub 文字顯示，不再疊 FONT1 重複字形
      div.appendChild(sub);
      grid.appendChild(div);
    }
    panel.appendChild(grid);
    { const bw=$("btnWeapons"); if (bw) { const lab=`武器選單第 ${weaponPage+1} 頁，共 2 頁，點按翻頁`;
      bw.setAttribute("aria-label",lab); updateHud._bwLab=lab; } } // v12 武器鈕 aria 依開啟頁碼
  }
  function toggleWeapons() { // 右鍵：未開則開，已開則翻頁（0x139e9/0x13c92）
    if (Game.paused) return; // v12 P 凍結暫停中不開/不翻武器列
    const _st=Game.debug.state();
    if ($("weaponPanel").classList.contains("hidden") && (_st.charging || Date.now()<graceUntil)) {
      bannerEl.textContent=_st.charging?"蓄力中不可切換武器":"回合寬限中，稍候再選武器";
      show("banner",true); return; } // v11 4 蓄力/寬限右鍵不開列並提示
    if (_st.phase!=="aim") { if (!$("weaponPanel").classList.contains("hidden")) {
      const hadFocus=$("weaponPanel").contains(document.activeElement);
      clearWeaponHover(); show("weaponPanel",false);
      if (hadFocus) focusWeaponBtn(); } return; } // v28非aim右鍵關面板不翻頁；v6 焦點不落 body
    if (Game.attract || Game.replaying || Game.mode!=="battle" || Game.paused || Game.aiTurn || // v29 AI回合不可手動開面板
        !$("suddenAsk").classList.contains("hidden") || !$("over").classList.contains("hidden")) return; // v9 C18/C26
    const panel = $("weaponPanel");
    if (panel.classList.contains("hidden")) {
      weaponPage=0; // v12 開列固定第一頁（0x139e9），取代 v11 定位目前武器頁
      buildWeaponPanel(); show("weaponPanel"); AudioSys.playSfx(30,1,_st.active?.x);
      const _sel=panel.querySelector(".wep.sel:not([aria-disabled])")||panel.querySelector(".wep:not([aria-disabled])")||
       panel.querySelector(".wepClose");
      _sel?.focus({preventScroll:true});
      requestAnimationFrame(()=>_sel?.scrollIntoView({block:"nearest",inline:"center"})); } // v11 42 開列捲到目前格
    else { weaponPage = (weaponPage+1)%2; buildWeaponPanel(); AudioSys.playSfx(30,1,_st.active?.x);
      const _f=panel.querySelector(".wep.sel:not([aria-disabled])")||panel.querySelector(".wep:not([aria-disabled])")||
       panel.querySelector('[data-page-btn="1"]'); _f?.focus({preventScroll:true});
      requestAnimationFrame(()=>_f?.scrollIntoView({block:"nearest",inline:"center"})); } // v11 42 翻頁捲入
  }

  async function toMenu() {
    flowGen++; // v10 使進行中的 startGame/boot 失效
    if (window.__attractExit) { removeEventListener("keydown",window.__attractExit); window.__attractExit=null; }
    if (showcaseTimer) { clearInterval(showcaseTimer); showcaseTimer=null; showcaseIdx=0; AudioSys.setSuppress(false); }
    if (showcaseKeyExit) { removeEventListener("keydown",showcaseKeyExit); showcaseKeyExit=null; }
    clearWeaponHover();
    hideAllOverlays(); show("loading",false); loadingDepth=0; clearTimeout(loadingTimer); // v11 7 回選單清載入逾時
    show("hud", false); show("weaponPanel", false); show("touchUI", false); show("banner", false);
    rotateHintWasOn=false; show("rotateHint", false); document.body.classList.remove("rotateHintOn"); AudioSys.cancelAmbient17?.(); // v28回選單隱藏直向提示、取消環境音
    show("menu");
    Game.setMode("menu");
    $("btnPlay").focus({preventScroll:true}); // U5 回主選單焦點落開始遊戲，不落 body
    if (Assets.notice) $("menuMsg").textContent=cleanNotice(Assets.notice); // v30資源完整性提示保留到回選單顯示
  }
  function showMainMenu(){ toMenu(); armIdle(); }
  function disarmConfirms(){ document.querySelectorAll("[data-armed]").forEach(b=>{ delete b.dataset.armed;
      clearTimeout(b._confirmTimer); clearTimeout(b._feedbackTimer); // v11 9 回饋 timer 一併清，不覆寫新狀態
      if (b._confirmLabel) b.textContent=b._confirmLabel; });
    ["optSave","optLoad","optDefault"].forEach(id=>{ const b=$(id); if(b) clearTimeout(b._feedbackTimer); });
    teamsClearArmed=-1; clearTimeout(teamsClearTimer); // v11 9 隊伍清除武裝 timer
    { const tm=$("teamsMsg"); if(tm && /^再按一次清除/.test(tm.textContent)) tm.textContent=""; }
    clearArmed=false; clearTimeout(clearTimer);
    const cl=$("clearLeague"); if(cl) { clearTimeout(cl._feedbackTimer); cl.textContent="清除聯賽與戰績統計"; }
    const om=$("optionsMsg"); if (om && /再按一次確認/.test(om.textContent)) om.textContent=""; } // v28離開畫面解除武裝
  const focusStack=[]; // v30記錄來源焦點，返回時還原
  function openSub(id){ clearIdleTimers(); flowGen++; disarmConfirms();
    const src=document.activeElement, srcOverlay=visibleOverlay();
    for (let i=focusStack.length-1;i>=0;i--)
      if (focusStack[i].overlay===id || (src && focusStack[i].src===src)) focusStack.splice(i,1); // v12 清同 src 舊筆，不累積失效焦點
    if (src && src!==document.body) focusStack.push({overlay:id,src,srcOverlay});
    hideAllOverlays(); show(id);
    // U-09 聚焦標題（不捲到底、不聚焦文字框彈手機鍵盤），面板捲回頂部
    const panel=$(id).querySelector(".panel")||$(id); panel.scrollTop=0; $(id).scrollTop=0; // v8 overlay捲動一併重置焦點不落畫面外
    const head=panel.querySelector("h1,h2");
    if (head) { head.tabIndex=-1; focusVisible(head); }
    else { const f=panel.querySelector("button:not([disabled])"); if(f) focusVisible(f); } }
  function backTo(id){ disarmConfirms(); hideAllOverlays(); show(id); if(id==="menu") armIdle(); else clearIdleTimers();
    let restored=null;
    for (let i=focusStack.length-1;i>=0;i--) if (focusStack[i].srcOverlay===id) {
      restored=focusStack[i].src; focusStack.splice(i,1); break; } // v12 只移除該筆，上層來源焦點保留
    if (restored && restored.isConnected && !restored.disabled) focusVisible(restored); // U5 還原焦點捲入可視區
    else { const f=$(id).querySelector("button:not([disabled])"); if(f) focusVisible(f); } }
  const topModal=()=>{ const id=visibleOverlay(); // v12 統一走 visibleOverlay 判定，不另算一份
    return id && $(id).getAttribute("aria-modal")==="true" ? $(id) : null; };
  document.addEventListener("keydown", e=>{ // v30 aria-modal Tab困住
    if (e.code!=="Tab") return;
    const box=topModal() || (!$("weaponPanel").classList.contains("hidden") ? $("weaponPanel") : null);
    if (!box) return;
    const els=[...box.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]')]
      .filter(el=>el.tabIndex>=0 && el.getClientRects().length &&
        getComputedStyle(el).visibility!=="hidden" && el.getAttribute("aria-disabled")!=="true"); // v11 21
    if (!els.length) return;
    const i=els.indexOf(document.activeElement);
    if (e.shiftKey && i<=0) { e.preventDefault(); focusVisible(els[els.length-1]); } // U5 焦點捲入可視區
    else if (!e.shiftKey && (i<0 || i===els.length-1)) { e.preventDefault(); focusVisible(els[0]); } });
  async function startGame(theme, defsOverride) {
    if (starting) return false; // v10 連點/attract重入防護
    starting = true;
    const gen = ++flowGen;
    try {
      if (document.activeElement) document.activeElement.blur();
      theme = resolveTheme(theme); // v24.3 隨機在此抽定，lastTheme 記實際地圖（音樂/落水等沿用）
      if (!defsOverride) readTeams(); lastTheme = theme;
      AudioSys.ensure(); clearIdleTimers();
      hideAllOverlays(); show("weaponPanel",false); show("banner",false); show("hud");
      showLoading("產生地形中…"); // LOADING 缺檔代字（v12）
      rotateDismissed=false; rotateHintWasOn=false; show("touchUI", isTouch && !Game.attract); updateRotateHint(); // U-21 展示模式不顯示觸控群（選單鈕退出） // v26每局重顯示直向提示
      $("btnMenu").textContent = Game.attract ? "退出展示" : "選單"; // v10 手機attract可退出
      $("btnMenu").setAttribute("aria-label", Game.attract ? "退出展示" : "開啟離開選項"); // v8展示中標籤同步
      if (Game.attract) $("btnMenu").removeAttribute("aria-haspopup"); else $("btnMenu").setAttribute("aria-haspopup","dialog");
      updateHud._disp=null; updateHud._barsHtml=null; drawClockFont._last=null;
      graceSeenTurn=null; graceUntil=0; // v11 4 新局首回合不誤鎖寬限
      try { await Game.start(theme, defsOverride||teamDefs); } finally { hideLoading(); }
      if (gen !== flowGen) { await toMenu(); armIdle(); return false; } // v10 載入中已回選單
      buildWeaponPanel(); show("weaponPanel",false);
      { const tb=$("teamBars"); if (tb && !isTouch) { tb.style.animation="none";
          void tb.offsetWidth; tb.style.animation=""; } } // v12 KODATA 能量條前端滑出（0x11f7a）
      focusBattleMenu(); // v12 開局後焦點落選單鈕/canvas，不落 BODY
      return true;
    } catch (e) {
      Game.setAttract(false);
      await toMenu(); armIdle();
      const nt=document.getElementById("menuMsg"); if(nt) nt.textContent="開局失敗，已返回主選單，請再試一次。"; // U-13 不串瀏覽器英文錯誤原文
      return false;
    } finally { starting = false; }
  }

  function togglePause(fromBtn=false) {
    if (!$("over").classList.contains("hidden") || !$("matchStats").classList.contains("hidden")) return; // v8結算/統計中Esc不疊開暫停
    if (Game.mode !== "battle" || Game.attract || Game.replaying) return;
    if (!$("weaponPanel").classList.contains("hidden")) { clearWeaponHover(); show("weaponPanel",false);
      if (!fromBtn) { focusWeaponBtn(); return; } } // v10 ESC先關面板；U5 點選單鈕直接開暫停；v6 Esc關面板焦點回武器鈕
    if (!$("suddenAsk").classList.contains("hidden")) return; // overlay互斥，必須先選SUDDEN/CONTINUE
    if (Game.debug.state().pPaused && $("pause").classList.contains("hidden"))
      dispatchEvent(new KeyboardEvent("keydown",{code:"KeyP"})); // v10 P暫停殘留自救（engine無API，見配合清單）
    const on = $("pause").classList.contains("hidden");
    if (on) { show("weaponPanel",false); clearWeaponHover();
      const pc=$("pauseCheat"); if(pc) pc.checked=$("optCheat").checked;
      $("pauseSudden").textContent=Game.suddenUsed?"突然死亡模式（已啟動或已用過）":"突然死亡模式（本版追加）";
      $("pauseSudden").disabled=Game.suddenUsed; } // v29開面板即顯示已用狀態
    Game.setPaused(on); show("pause", on);
    if (on) focusVisible($("pauseResume")); else focusBattleMenu(); // v8關閉暫停統一回焦選單鈕不落body
    
  }
  $("pauseResume").onclick = () => { AudioSys.playSfx(30,1); togglePause();
    if ($("pause").classList.contains("hidden")) focusBattleMenu(); }; // U4-06 繼續後焦點回選單鈕，不落 body
  $("pauseSudden").onclick = () => { AudioSys.playSfx(30,1);
    if (Game.manualSuddenDeath()) { togglePause(); focusBattleMenu(); } // U5 續戰焦點回選單鈕
    else { $("pauseSudden").textContent="突然死亡模式（已啟動或已用過）"; $("pauseSudden").disabled=true; } }; // v12 失敗即禁用，不假裝可再按
  { const pc=$("pauseCheat"); if (pc) pc.onchange=()=>{ $("optCheat").checked=pc.checked; applyOptions(); }; } // v28暫停面板作弊開關即時套用
  $("pauseDraw").onclick = () => { AudioSys.playSfx(30,1); if (Game.debug.state().pPaused) dispatchEvent(new KeyboardEvent("keydown",{code:"KeyP"})); Game.setPaused(false); show("pause",false); Game.drawRound(); focusBattleMenu(); }; // v11 3 判和後焦點回戰場不落隱藏鈕
  $("pauseMenu").onclick = () => { AudioSys.playSfx(30,1); Game.setPaused(false); show("pause", false); showMainMenu(); }; // v28暫停鈕音效
  $("suddenYes").onclick = () => { show("suddenAsk",false); show("pause",false); Game.confirmSuddenDeath(); focusBattleMenu(); }; // U5 選擇後焦點回選單鈕
  $("suddenNo").onclick = () => { show("suddenAsk",false); show("pause",false); Game.declineSuddenDeath(); focusBattleMenu(); };
  let _menuClickAt=0;
  const menuClick = () => { const now=performance.now();
    if (now-_menuClickAt<90) return; _menuClickAt=now; // v11 13 委派與 handler 內呼叫去重，不雙響
    AudioSys.ensure();
    AudioSys.preloadFrontendSfx().then(() => AudioSys.playSfx(26, 1)).catch(()=>{}); };
  // v11 13 原包裝在 handler 指派前執行多為死包裝，改事件委派統一確認音
  document.addEventListener("click",e=>{
    const b=e.target.closest && e.target.closest("button");
    if (b && ["btnPlay","btnTeams","btnOptions","btnRankings","btnCredits","btnExitDos","woGame","woWeapon",
      "woLoadSave","woAudio","woVideo","woExit","audioExit","loadSaveExit","selectExit","selectStart",
      "exitNo","exitYes","helpBack","infoBack","overMenu","overAgain","overStats","teamsBack",
      "matchStatsBack","btnLeagueMode","btnHelp","btnShowcase"].includes(b.id)) menuClick();
  },true);
  $("btnOptions").onclick = () => { menuClick(); openSub("wormOptions"); }; // DOS WORM OPTIONS
  $("woGame").onclick = () => { menuClick(); openSub("options"); };
  let woAudioSeq = 0, audioTestTouched = false, audioSwitchTouched = false; // v12 開關被使用者動過後非同步回填不覆寫
  $("woAudio").onclick = () => { menuClick(); openSub("audioOptions");
    const seq = ++woAudioSeq; audioTestTouched=false; audioSwitchTouched=false; // v25：連點/離開後舊非同步不回填
    AudioSys.ensure(); AudioSys.preloadAllSfx().then(async () => {
      if (seq !== woAudioSeq || $("audioOptions").classList.contains("hidden")) return;
      if (!audioTestTouched && !audioSwitchTouched) $("audioStatus").textContent = // v12 使用者已動開關/測試不覆寫其狀態
        `音效已載入 ${AudioSys.sfxLoadedCount()}／67 段`;
      const infos = await AudioSys.allSongInfo(); // 四首樂器/時長（v14）
      if (seq !== woAudioSeq || $("audioOptions").classList.contains("hidden")) return; // v30二次await後再查
      $("songList").textContent = infos.filter(Boolean)
        .map(x=>`${x.zh}：約 ${fmtTime(x.seconds)}`).join("；")
        + (AudioSys.lastMusicMissing ? `・注意：目前曲目缺 ${AudioSys.lastMusicMissing} 種樂器，部分聲道無聲` : ""); // v8缺樂器明示不靜默
      }).catch(()=>{ if (seq===woAudioSeq && !$("audioOptions").classList.contains("hidden"))
        $("audioStatus").textContent="音效載入失敗，請離開後重新開啟音效選項再試。"; }); }; // U4-37 載入失敗給中文提示，不空白
  $("woLoadSave").onclick = () => { menuClick(); openSub("loadSaveOptions"); };
  // 武器選項證據：繪製0x1faf8、18項兩欄（x=0x50/0xf0,y步12）、名稱表0x5e776（字串0x506bf起）、彈藥表0x5e5d0（-1=無限）
  const WEAPON_OPT=[["火箭筒","bazooka"],["追蹤飛彈","homing"],["手榴彈","grenade"],["集束炸彈","cluster"],["霰彈槍","shotgun"],["烏茲衝鋒槍","uzi"],
    ["火焰拳","firepunch"],["龍焰彈","dragonball"],["炸藥","dynamite"],["地雷","mine"],["空襲","airstrike"],["瞬移","teleport"],
    ["噴火鑽","blowtorch"],["氣動鑽","drill"],["忍者繩","ninja"],["高空彈跳繩","bungee"],["鋼樑","girder"],["神風特攻","kamikaze"],
    ["香蕉炸彈","banana"],["迷你機槍","minigun"],["綿羊","sheep"]].map(([n,id])=>[n,WEAPON_RULES[id].ammo===Infinity?-1:WEAPON_RULES[id].ammo,id]); // U-25 保留 id 供作弊狀態顯示 // v27彈藥由WEAPON_RULES產生不重複維護
  $("woWeapon").onclick = () => { menuClick(); infoReturn="wormOptions";
     $("infoTitle").textContent="武器選項"; // v8先填標題內容再開面板，朗讀不讀空/舊標題
    const OPT_IMPL=["bazooka","homing","grenade","cluster","shotgun","uzi","firepunch","dragonball",
      "dynamite","mine","airstrike","teleport","blowtorch","drill","ninja","bungee","girder","kamikaze","banana","minigun","sheep"]; // v23忍者繩/蹦極接impl，圖示不再剪影
    const OPT_ICON_COL=[[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],[9,0],[10,0],[11,0],
      [12,0],[0,1],[1,1],[2,1],[3,1],[4,1],[7,1],[6,1],[8,1]]; // ICONS（v17）；末3為v21開放武器圖示
    const cheatOn=$("optCheat").checked; // U-25 作弊開啟時香蕉/綿羊顯示無限，與 HUD 一致
    $("infoBody").innerHTML='<div class="weaponOptGrid">'+WEAPON_OPT.map(([n,a,id],i)=>
      `<div class="weaponOptRow"><span class="weaponOptIcon" data-opticon="${i}"></span><span>${n}</span><span>${cheatOn&&(id==="banana"||id==="sheep")?"開啟（無限，作弊模式）":a<0?"開啟（無限）":"開啟（"+a+" 發）"}</span></div>`).join("")+
      '</div><p class="note weaponOptNote">香蕉／綿羊／迷你機槍／忍者繩／高空彈跳繩為本版追加開放；作弊開啟時香蕉與綿羊無限並掉武器箱。替代槽：香蕉代集束、迷你代烏茲、綿羊代地雷，耗盡回退。本表唯讀。</p>';
    document.querySelectorAll("[data-opticon]").forEach(el=>{ const i=+el.dataset.opticon;
      const icons=Game.iconsImage(); if(!icons) return;
      const cv=document.createElement("canvas"); cv.width=cv.height=24; cv.className="weaponOptIconCv";
      cv.setAttribute("aria-hidden","true"); // U4-30 武器名文字已在旁邊，圖示為裝飾
      const [col,row]=OPT_ICON_COL[i];
      cv.getContext("2d").drawImage(icons,col*24,(row+(OPT_IMPL[i]?0:2))*24,24,24,0,0,24,24); // 未開放用剪影列+2
      el.appendChild(cv); }); openSub("infoPanel"); };
  // 影像選項證據：繪製0x200fb兩列、表0x5e84c（首列空白、次列雙重緩衝畫面0x508bc）、切換[0x21ade0]於0x201f7
  let doubleBuffer = typeof saved.doubleBuffer==="boolean" ? saved.doubleBuffer
    : (()=>{ try{return localStorage.getItem("wormsDoubleBuffer")==="1";}catch(e){return false;} })(); // v28併入存檔
  $("woVideo").onclick = () => { menuClick(); infoReturn="wormOptions";
     $("infoTitle").textContent="影像選項"; // v8先填再開
    const render=()=>{ $("infoBody").innerHTML=
      `<button id="videoDouble" class="big" type="button">雙重緩衝畫面：${doubleBuffer?"開啟":"關閉"}</button>
       <p class="note">原版影像選項只有這一項。本版畫布本身即雙重緩衝，切換僅記錄偏好，不改變畫面。</p>`;
      $("videoDouble").onclick=()=>{ doubleBuffer=!doubleBuffer; store.save(); // v28併入store
        menuClick(); render();
        $("videoDouble").focus({preventScroll:true}); }; }; // U4-23 重繪後焦點回切換鈕，不落 body
    render(); openSub("infoPanel"); };
  $("woExit").onclick = () => { menuClick(); backTo("menu"); };
  $("audioExit").onclick = () => { menuClick(); AudioSys.stopTestMusic(); AudioSys.stopSfx(); resetAudioTestLabels(); backTo("wormOptions");
    if ($("chkMusic").checked) AudioSys.playMusic("worms"); }; // v28離開恢復選單音樂
  $("loadSaveExit").onclick = () => { menuClick(); backTo("wormOptions"); };
  let clearArmed=false, clearTimer=null;
  $("clearLeague").onclick = () => { // 確認畫面語意（0x50e9c）
    if (clearArmed && performance.now()-($("clearLeague")._armedAt||0)<350) return; // v8長按不繞過確認
    if (!clearArmed) { clearArmed=true; $("clearLeague")._armedAt=performance.now();  $("clearLeague").textContent="確定清除聯賽與蟲蟲戰績？再按一次"; // U5 標籤與實際清除範圍一致
      $("optionsMsg").textContent="清除聯賽與蟲蟲戰績：再按一次確認，逾時自動取消。"; // v6 武裝狀態有朗讀提示
      clearTimeout(clearTimer); clearTimeout($("clearLeague")._feedbackTimer);
      clearTimer=setTimeout(()=>{clearArmed=false;$("clearLeague").textContent="清除聯賽與戰績統計";
        if (/再按一次確認/.test($("optionsMsg").textContent)) $("optionsMsg").textContent="已取消清除。";},4000); return; }
    clearArmed=false; clearTimeout(clearTimer); $("clearLeague").textContent="已清除聯賽與蟲蟲戰績"; // U4-22 清除完成有回饋
    $("optionsMsg").textContent="已清除聯賽與蟲蟲戰績。";
    $("clearLeague")._feedbackTimer=setTimeout(()=>{ if(!clearArmed) $("clearLeague").textContent="清除聯賽與戰績統計"; },1600);
    Game.clearLeagueStats(); store.save(); AudioSys.playSfx(30,1); }; // 清除聯賽段30無呼叫點、待證據（C1-20）
  function applyOptions() { Game.setOptions({roundsToWin:+$("optRounds").value, moveTime:+$("optMove").value,
      placing:$("optPlacing").value, maxMines:+$("optMines").value,
      replay:$("optReplay").checked, roundTimeDisp:$("optRoundDisp").checked,
      suddenDeath:$("optSudden").checked, banzai:$("optBanzai").checked,
      tracking:$("optTracking").checked, cheat:$("optCheat").checked}); store.save(); } // v27作弊開關套用
  ["optRounds","optMove","optPlacing","optMines","optReplay","optRoundDisp","optSudden","optBanzai","optTracking","optCheat"]
    .forEach(id=>$(id).onchange=applyOptions); // 選項即時套用
  $("optionsBack").onclick = () => { menuClick(); applyOptions(); backTo("wormOptions"); }; // DOS EXIT回WORM OPTIONS
  const confirmOnce=(id,label,fn)=>{ const b=$(id); b._confirmLabel=label;
    if (b.dataset.armed && performance.now()-(b._armedAt||0)<350) return; // v8確認鍵長按repeat不繞過二次確認
    clearTimeout(b._confirmTimer); clearTimeout(b._feedbackTimer); // v25：舊timer不覆寫新狀態
    if(b.dataset.armed){ delete b.dataset.armed; b.textContent=label; fn(); return; }
    b._armedAt=performance.now();
    document.querySelectorAll("[data-armed]").forEach(o=>{ if(o!==b){ // U4-21 同時只武裝一顆確認鈕
      delete o.dataset.armed; clearTimeout(o._confirmTimer);
      if(o._confirmLabel) o.textContent=o._confirmLabel; } });
    b.dataset.armed="1"; b.textContent=label+"？再按一次確認";
    const lm=$("loadSaveMsg"); if (lm) lm.textContent=label+"：再按一次確認，逾時自動取消。"; // v6 武裝狀態有朗讀提示
    b._confirmTimer=setTimeout(()=>{delete b.dataset.armed; b.textContent=label;
      if (lm && /再按一次確認/.test(lm.textContent)) lm.textContent="已取消"+label+"。";},4000); };
  $("optSave").onclick=()=>confirmOnce("optSave","儲存狀態",()=>{ applyOptions();
    const ok=store.save();
    $("optSave").textContent=ok?"已儲存":"儲存失敗（瀏覽器儲存受限）";
    $("loadSaveMsg").textContent=ok?"已儲存狀態。":"儲存失敗（瀏覽器儲存受限）。"; // U4-22 結果同步到 aria-live 訊息列
    clearTimeout($("optSave")._confirmTimer);
    $("optSave")._feedbackTimer=setTimeout(()=>{ // U4-21 回饋計時不解除之後重新武裝的狀態
      if (!$("optSave").dataset.armed) $("optSave").textContent="儲存狀態"; },1600); });
  $("optLoad").onclick=()=>confirmOnce("optLoad","讀取狀態",()=>{ const svRaw=store.load(), sv=(svRaw&&typeof svRaw==="object"&&!Array.isArray(svRaw))?svRaw:{}, o=(sv.options&&typeof sv.options==="object")?sv.options:null;
    if (!validSave(sv)) { // U-22 空存檔不覆寫現行設定；U4-32 型別壞掉的存檔同樣不套用
      $("loadSaveMsg").textContent="尚無存檔，未變更現行設定。"; return; }
    if (typeof sv.music==="boolean") { $("chkMusic").checked=sv.music; AudioSys.setMusic(sv.music); } // v29布林嚴格驗證防字串毒化
    if (typeof sv.sfx==="boolean") { $("chkSfx").checked=sv.sfx; AudioSys.setSfx(sv.sfx); }
    if (typeof sv.ai==="boolean") { $("chkAI").checked=sv.ai; Game.setAI(sv.ai);
      if (!Array.isArray(sv.teams)) { teamDefs[1].type=sv.ai?lastCpuType:"human"; $("type1").value=teamDefs[1].type; } } // U5 無 teams 的 ai 存檔還原到藍隊類型
    if (sv.volMusic!==undefined && vol10(sv.volMusic)!==null) $("volMusic").value=vol10(sv.volMusic); // v6 壞欄位保留現行值，不重置
    if (sv.volSfx!==undefined && vol10(sv.volSfx)!==null) $("volSfx").value=vol10(sv.volSfx);
    if (sv.quality!==undefined && quality10(sv.quality)!==null)
      $("selQuality").value=quality10(sv.quality); // v6 小數取整、壞欄位保留現行值
    AudioSys.setMusicVol($("volMusic").value/10); AudioSys.setSfxVol($("volSfx").value/10);
    AudioSys.setQuality(+$("selQuality").value);
    if (Array.isArray(sv.teams) && sv.teams.length===2 &&
        sv.teams.every(t=>t && typeof t.name==="string" && Array.isArray(t.worms) && t.worms.length===4 &&
          t.worms.every(n=>typeof n==="string"))) {
      teamDefs = sv.teams.map((t,i)=>({name:sliceChars(t.name,8)||DEFAULT_TEAMS[i].name,
        worms:t.worms.map((n,j)=>sliceChars(n,8)||DEFAULT_TEAMS[i].worms[j]),
        energy:[75,100,125,150,175,200,225,250,275,300,325,350,375,400,425,450,475,500].includes(+t.energy)?+t.energy:100,
        type:["human","cpu_good","cpu_ok","cpu_poor"].includes(t.type)?t.type:"human"}));
      teamDefs.forEach((t,i)=>{ const nm=$("teamName"+i); if(nm) nm.value=t.name;
        const eb=$("energyBtn"+i); if(eb) eb.textContent=String(t.energy);
        const tp=$("type"+i); if(tp) tp.value=t.type;
        document.querySelectorAll(`#wormNames${i} input`).forEach((inp,j)=>inp.value=t.worms[j]); });
    } // v25：讀取狀態一併還原隊伍
    syncChkAI(); // v30以藍隊類型為真相重算chkAI；U5 無 teams 時標籤亦同步，不殘留舊難度
    if (Array.isArray(sv.league)) Game.setLeague(sanitizeLeague(sv.league)); // v30消毒並補齊
    if (Array.isArray(sv.wormStats)) Game.setWormStats(sanitizeWormStats(sv.wormStats));
    if (typeof sv.leagueMode==="boolean") { leagueMode=sv.leagueMode; Game.setLeagueMode(leagueMode); }
    $("btnLeagueMode").textContent=leagueMode?"模式：聯賽":"模式：友誼賽";
    restoreThemeChoice(sv, true); // v24.3 匯入存檔視為明確選擇，固定主題照還原；無主題則隨機
    if (typeof sv.doubleBuffer==="boolean") doubleBuffer=sv.doubleBuffer;
    if (o) { $("optRounds").value=[1,2,3,5].includes(+o.rounds)?o.rounds:2;
    $("optMove").value=[30,45,60,70].includes(+o.move)?o.move:60; $("optPlacing").value=["random","teams"].includes(o.placing)?o.placing:"random"; $("optMines").value=[0,4,8,12].includes(+o.mines)?+o.mines:8; // v10 值域
    $("optReplay").checked=o.replay!==false; $("optRoundDisp").checked=!!o.roundDisp;
    $("optSudden").checked=o.sudden!==false; $("optBanzai").checked=!!o.banzai;
    $("optTracking").checked=o.tracking!==false; $("optCheat").checked=!!o.cheat; }
    applyOptions(); syncVolOutputs(); $("loadSaveMsg").textContent="已讀取存檔狀態。"; }); // U-22 讀取完成回饋
  $("optDefault").onclick=()=>confirmOnce("optDefault","預設狀態",()=>{ $("chkMusic").checked=true; $("chkSfx").checked=true; $("chkAI").checked=false;
    AudioSys.setMusic(true); AudioSys.setSfx(true); Game.setAI(false); // v9 C46
    $("volMusic").value=6; $("volSfx").value=10; $("selQuality").value=7;
    AudioSys.setMusicVol(0.6); AudioSys.setSfxVol(1); AudioSys.setQuality(7);
    $("optRounds").value=2; $("optMove").value=60; $("optPlacing").value="random";
    $("optMines").value=8; $("optReplay").checked=true; $("optRoundDisp").checked=false;
    $("optSudden").checked=true; $("optBanzai").checked=false; $("optTracking").checked=true; $("optCheat").checked=false;
    $("selTheme").value="random"; // v24.3 預設狀態主題回隨機
    leagueMode=true; Game.setLeagueMode(true); $("btnLeagueMode").textContent="模式：聯賽";
    Game.clearLeagueStats(); // v29預設狀態一併清聯賽統計與蟲蟲戰績
    doubleBuffer=false; try{localStorage.removeItem("wormsDoubleBuffer");}catch(e){}
    teamDefs=JSON.parse(JSON.stringify(DEFAULT_TEAMS));
    teamDefs.forEach((t,i)=>{ t.energy=100; t.type="human"; $("teamName"+i).value=t.name;
      $("energyBtn"+i).textContent="100"; $("type"+i).value="human";
      document.querySelectorAll(`#wormNames${i} input`).forEach((inp,j)=>inp.value=t.worms[j]); });
    lastCpuType="cpu_good"; // v11 12 預設重置記住的電腦難度
    Game.setAI(false); $("chkAI").checked=false; syncChkAI();
    document.querySelectorAll(".msg").forEach(m=>{ if(m.id!=="loadSaveMsg") m.textContent=""; });
    ["audioStatus","songList","teamsMsg"].forEach(id=>{ const e=$(id); if(e)e.textContent=""; }); // v11 12 清舊訊息
    selectedTeams[0]=true; selectedTeams[1]=true; // v30預設重置參賽勾選，開始鈕不殘留禁用
    testSfxIdx=66; testSfxSeq++; testMusicSeq++; // v30重置音效/音樂測試狀態並使在途回填失效
    $("btnTestSfx").textContent="音效測試下一段（67 段，編號 0～66）"; // v11 15
    $("btnTestSfxPrev").textContent="音效測試上一段（67 段，編號 0～66）";
    $("btnTestMusic").textContent="播放主題音樂";
    AudioSys.stopTestMusic(); AudioSys.stopSfx();
    if (Game.mode==="menu") AudioSys.playMusic("worms"); // v30停測試曲後恢復選單曲
    applyOptions(); syncVolOutputs(); $("loadSaveMsg").textContent="已還原預設狀態（聯賽統計與隊伍一併重置）。"; }); // U-22 預設完成回饋
  $("btnMenu").onclick = e => { if (Game.attract) exitAttractToMenu(true); else togglePause(true); e.currentTarget.blur(); }; // v14手機attract選單鈕=手動退出30秒（適配出口）
  let showcaseTimer = null, showcaseIdx = 0, idleTimer = null, showcaseKeyExit = null;
  let showcaseGen=0;
  async function startShowcase(from="menu") {
    if (showcaseTimer) return; // v10 防雙interval
    showcaseReturn=from; // v11 2 記錄來源
    const gen=++showcaseGen;
    clearIdleTimers();
    hideAllOverlays(); show("showcase"); $("showcase").focus({preventScroll:true}); // U4-12 展示模式焦點進展示區
    AudioSys.setSuppress(true); AudioSys.stopMusic(); // 展示停音樂
    if (showcaseKeyExit) removeEventListener("keydown",showcaseKeyExit);
    showcaseKeyExit=e=>{ if (!e.repeat && !composing(e) && e.code==="Escape") stopShowcase(); }; // v14展示鍵盤只Esc退出（0x22eca查Esc鍵狀態，無Space/Enter）；點按退出為手機適配保留
    addEventListener("keydown",showcaseKeyExit); // 按鍵中斷（0x22eca）
    let stepping=false;
    const step = async () => {
      if (stepping) return; stepping=true; // v9 C24 載入競態防疊步
      const name = "sc" + "0123456789ab"[showcaseIdx % 12];
      const im=$("showcaseImg"); im.style.transition="opacity .45s"; im.style.opacity="0"; // fade out（0x22edb）
      await new Promise(r=>setTimeout(r,220));
      try { const u=await Promise.race([Assets.url("image/pics/" + name + ".png"), // v8載入逾時重置stepping不卡張
        new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),3000))]);
        if(gen!==showcaseGen) { stepping=false; return; } im.src=u; } catch (e) {}
      requestAnimationFrame(()=>im.style.opacity="1"); // fade in（0x22df2）
      $("showcaseCaption").textContent = `展示圖 ${(showcaseIdx%12)+1}／12・點按返回${showcaseReturn==="wormOptions"?"遊戲選項":"主選單"}`; // v11 2
      // U-15 張數已在 caption 文字，不再疊點陣數字
      assetUrl("image/pics/sc" + "0123456789ab"[(showcaseIdx + 1) % 12] + ".png"); // 預載下一張（v30展示色票條已隱藏不載入）
      showcaseIdx++; stepping=false;
    };
    step(); showcaseTimer = setInterval(() => { if (showcaseIdx>=12) { stopShowcase(); return; } step(); }, tickMs(200)); // v17每張200tick（0x22eb8）不循環
  }
  function stopShowcase() {
    attractDelay=tickMs(1500); // v17 1500tick；v12 展示結束後閒置重新起算，不以 attract 的5秒再入間隔搶畫面
    showcaseGen++; // v10 在途載入失效
    clearInterval(showcaseTimer); showcaseTimer = null; showcaseIdx=0;
    if (showcaseKeyExit) { removeEventListener("keydown",showcaseKeyExit); showcaseKeyExit=null; }
    AudioSys.setSuppress(false); show("showcase", false);
    if (showcaseReturn==="wormOptions") { backTo("wormOptions");
      $("btnShowcase").focus({preventScroll:true}); } // v11 2 手動展示返回遊戲選項並回焦展示鈕
    else { showMainMenu(); $("btnPlay").focus({preventScroll:true}); }
  }
  $("showcase").onclick = stopShowcase;
  $("btnShowcase").onclick = () => { menuClick(); startShowcase("wormOptions"); }; // v11 2
  let attractTimer=null, attractTheme="hell", attractDelay=tickMs(1500), attractFirst=true, idleShowcaseNext=false; // v12 輪替旗標（待證據，見 armIdle）
  function armIdle() { // 30秒attract、63秒SC互斥（0x22c57）；結束5秒再入
    // v12 待證據明標：原兩計時並設時 attract 30秒必先到、展示63秒成死路徑；
    // 輪替（attract→展示→attract）為本版追加適配，非原版證據規則。
    clearTimeout(idleTimer); clearTimeout(attractTimer);
    if (idleShowcaseNext) { idleTimer=setTimeout(()=>{ if (Game.mode==="menu" &&
        !$("menu").classList.contains("hidden")) { idleShowcaseNext=false;
        clearTimeout(attractTimer); startShowcase("menu"); } }, Math.max(attractDelay,15000)); return; } // v12 展示至少閒置15秒，手動退出 attract 不立刻跳展示
    attractTimer = setTimeout(async () => {
      if (performance.now()-lastArmMs<1500 && Game.mode==="menu") { armIdle(); return; } // v8近期操作不被閒置流程搶走
      if (Game.mode === "menu" && !$("menu").classList.contains("hidden")) {
        clearTimeout(idleTimer); // SC互斥取消
        window.__attract280 = attractFirst && Math.floor(Math.random()*6)===0; // 首次1/6機率280秒（0x20d66，v25）
        attractFirst=false; idleShowcaseNext=true; // v12 下一輪閒置改展示，兩路徑皆可達（待證據）
        Game.setAttract(true);
        const th=attractTheme; attractTheme = th==="hell"?"snow":"hell";
        Game.resetMatch();
        // v25 attract原版多隊：rand(2,4)隊、CPU預設隊起點rand(0,3)依序輪替、type GOOD（0x22b51/0x22bd8/0x1f293）
        const ATTRACT_TEAMS=[
          {name:"紅隊",worms:["阿紅","小辣椒","火焰蟲","赤兔"]},
          {name:"藍隊",worms:["阿藍","小雪球","冰河蟲","蒼鷹"]},
          {name:"綠隊",worms:["阿綠","小草","青蛙蟲","翠玉"]},
          {name:"黃隊",worms:["阿黃","小蜜蜂","金甲蟲","向日葵"]}];
        const nT=2+Math.floor(Math.random()*3), sT=Math.floor(Math.random()*4);
        const attractDefs=Array.from({length:nT},(_,i)=>{ const b=ATTRACT_TEAMS[(sT+i)%4];
          return {name:b.name,worms:[...b.worms],energy:100,type:"cpu_good"}; });
        if (!await startGame(th, attractDefs)) return; // v10 開局失敗已回選單，不掛attract exit
        const exit=e=>{ if (composing(e) || !["Escape","Space","Enter"].includes(e.code)) return; exitAttractToMenu(true); }; // v26 attract退出Space/Enter/Esc（0x2375d）
        addEventListener("keydown",exit);
        window.__attractExit=exit;
      }
    }, attractDelay);
    idleTimer = setTimeout(() => {
      if (Game.mode === "menu" && !$("menu").classList.contains("hidden")) {
        clearTimeout(attractTimer); startShowcase("menu"); }
    }, tickMs(3150)); // v17 SC閒置3150tick（0x22f34）；attract30秒先到時由attract取消本計時
  }
  let lastArmMs=0;
  ["pointerdown","keydown","mousemove"].forEach(ev =>
    addEventListener(ev, () => { if (Game.mode === "menu" && !$("menu").classList.contains("hidden")) {
      const now=performance.now();
      if (ev==="mousemove" && now-lastArmMs<1000) return; // v9 C23 節流
      lastArmMs=now; attractDelay=tickMs(1500); armIdle(); } }, {passive:true}));
  const selectedTeams=[true,true];
  function updateSelectState(){ const n=selectedTeams.filter(Boolean).length; // v12 只更新開始鈕/訊息，不重繪整表
    $("selectStart").disabled = n<2 || duplicateNames();
    if (duplicateNames()) $("selectMsg").textContent = "隊名或蟲蟲名字重複（含與隊名相同），請回隊伍設定修改。";
    else if (n<2) $("selectMsg").textContent = "至少選擇兩隊才能開始。";
    else if (/至少選擇兩隊|名字重複/.test($("selectMsg").textContent)) $("selectMsg").textContent = ""; }
  function renderSelectTeams(){
    readTeams();
    $("selectTeamRows").innerHTML = teamDefs.map((t,i)=>
      `<label class="selectTeamRow${selectedTeams[i]?" sel":""}"><input type="checkbox" data-selteam="${i}" ${selectedTeams[i]?"checked":""}>
       <span class="selTeamName" data-team="${i}">${esc(t.name)}</span><span>${esc(t.worms.join("、"))}</span><span class="selEnergyNum" data-energy="${t.energy}">能量 ${t.energy}</span>
       <span class="selectEnergyBar"><span class="selectEnergyFill" style="display:block;width:${Math.round(100*t.energy/500)}%;background:${i===0?"#ff5a4e":"#4ea8ff"}"></span></span></label>`).join(""); // KODATA 能量條接選隊（v11）；v15 隊列色列+FONT1能量數字+FONT2英文隊名
    // v24：隊名/能量只顯示中文一次，不疊 FONT1/FONT2 重複字形
    document.querySelectorAll("[data-selteam]").forEach(cb=>cb.onchange=()=>{
      const idx=+cb.dataset.selteam; selectedTeams[idx]=cb.checked;
      const row=cb.closest(".selectTeamRow"); if (row) row.classList.toggle("sel",cb.checked);
      updateSelectState(); }); // v12 只更新該列 class 與開始狀態，焦點不遺失、不重繪整表
    const lg=Game.league.map((l,i)=>`<tr><td>${esc(teamDefs[i].name)}</td><td>${l.P||0}</td><td>${l.W||0}</td><td>${l.F||0}</td><td>${l.A||0}</td><td>${l.D||0}</td></tr>`).join("");
    $("selectTeamTable").innerHTML=`<p>隊伍戰績（場次／勝場／敗場／造成傷害／承受傷害；以隊伍位置累計，改名不重置）</p>
      <table class="helpTable statsTable"><tr><th scope="col">隊伍</th><th scope="col">場次</th><th scope="col">勝場</th><th scope="col">敗場</th><th scope="col">造成傷害</th><th scope="col">承受傷害</th></tr>${lg}</table>`;
    // v24：選隊戰績數字只顯示一次
    updateSelectState(); // v11 10 重名不靜默改名，擋開始並提示
  }
  $("btnPlay").onclick = () => { menuClick(); renderSelectTeams(); openSub("selectTeams"); } // v11 1 無主題預覽載入; // U-26 顯示後才啟動預覽計時器 // v28首次點擊有聲
  $("selTheme").onchange = () => { if ($("selTheme").value!=="random") lastTheme=$("selTheme").value; menuClick(); store.save();
    updateSelectState(); }; // v12 選火星即提示音樂未附檔
  $("selectExit").onclick = () => { menuClick(); backTo("menu");
    if ($("chkMusic").checked) AudioSys.playMusic("worms"); }; // U4-20 離開選隊恢復選單曲，不續播主題曲
  $("selectStart").onclick = () => { if (starting) return; // v6 載入中連點不重設比賽狀態
    if (duplicateNames()) { $("selectMsg").textContent="隊名或蟲蟲名字重複，請回隊伍設定修改。"; return; } // v11 10
    if (selectedTeams.filter(Boolean).length<2) return; // v24 B48
    menuClick(); Game.resetMatch(); startGame($("selTheme").value); };
  let teamsSnapshot=null;
  $("btnTeams").onclick = () => { menuClick(); teamsSnapshot=JSON.parse(JSON.stringify(teamDefs)); // v29進隊伍畫面快照四欄位供Esc還原
    const lg=Game.league.map((l,i)=>`<tr><td>${esc(teamDefs[i].name)}</td><td>${l.P||0}</td><td>${l.W||0}</td><td>${l.F||0}</td><td>${l.A||0}</td><td>${l.D||0}</td></tr>`).join("");
    $("teamTable").innerHTML=`<p>隊伍戰績（場次／勝場／敗場／造成傷害／承受傷害）</p>
      <table class="helpTable statsTable"><tr><th scope="col">隊伍</th><th scope="col">場次</th><th scope="col">勝場</th><th scope="col">敗場</th><th scope="col">造成傷害</th><th scope="col">承受傷害</th></tr>${lg}</table>`;
    // v24：隊伍戰績數字只顯示一次
    openSub("teams"); };
  let infoReturn="menu";
  $("infoBack").onclick = () => { menuClick(); backTo(infoReturn); };
  $("btnCredits").onclick = () => { menuClick(); infoReturn="menu";
     $("infoTitle").textContent="製作名單"; // v8先填再開
    const lines=["PIETER OPDAM　程式與附加設計","GARY SYMONS　程式與附加設計",
      "KARL MORTON　影片與附加程式","ANDY DAVIDSON　概念與設計",
      "BJORN LYNNE　音效與音樂","RICO HOLMES　美術",
      "SIMON BUTLER　附加美術","CRIS BLYTH　影片動畫",
      "JOHN ALLARDICE　附加動畫","THE WOLVES　測試與品管",
      "MARTYN BROWN　製作"]; // 解碼plain=stored-(行號+1)（0x21d1f）
    // v25：先寫文字再插入logo img，避免innerHTML+=摧毀非同步回填節點（v24 B24回歸）
    $("infoBody").innerHTML='<pre class="creditsPre">' // v10 製作名單置中文字列，不疊標題圖
      +lines.join("\n")+"</pre>"+
      '<p class="creditsNote">原版《百戰天蟲》© 1995 Team17。繁體中文重製依反編譯證據實作，不含原版素材。</p>';
    openSub("infoPanel");
    }; // v24：作者姓名只顯示一次，不疊 FONT2 重複列
  $("btnRankings").onclick = () => { menuClick(); infoReturn="menu";
     $("infoTitle").textContent="蟲蟲排名"; // v8先填再開
    const rows=teamDefs.flatMap((t,ti)=>t.worms.map((n,wi)=>{
        const st=(Game.wormStats&&Game.wormStats[ti]&&Game.wormStats[ti][wi])||{kills:0,turns:0};
        const pts=st.turns?Math.min(9999,Math.floor(st.kills*100/st.turns)):null; // PTS=kills*100/turns cap9999（0x204a0）
        return {worm:n,owner:t.name,pts,kills:isFinite(+st.kills)?+st.kills:0}; })) // v26防NaN
      .sort((a,b)=>((b.pts??-1)-(a.pts??-1))||(b.kills-a.kills))
      .map(l=>`<div class="rankRow"><span>${esc(l.worm)}</span><span>${esc(l.owner)}</span><span class="rankPts" data-pts="${l.pts===null?"":l.pts}">${l.pts===null?"-":l.pts}</span></div>`).join("");
    $("infoBody").innerHTML=""; // v24：排名只留表格，不疊標題圖/色票
    $("infoBody").innerHTML+=`<div class="rankRow rankHead"><span>蟲蟲</span><span>所屬隊伍</span><span class="rankPts">分數</span></div>${rows}
      <p class="creditsNote">隊伍戰績表在「隊伍設定」畫面</p>`; openSub("infoPanel"); // v10 排名文字列風
    }; // v24：排名分數/隊名只顯示一次
  $("btnLeagueMode").onclick=()=>{ const _now=performance.now();
    if (_now-($("btnLeagueMode")._lastClick||0)<350) return; $("btnLeagueMode")._lastClick=_now; // v8長按不連續切換模式反覆存檔
    menuClick(); leagueMode=!leagueMode; Game.setLeagueMode(leagueMode);
    $("btnLeagueMode").textContent=leagueMode?"模式：聯賽":"模式：友誼賽"; store.save(); };
  $("btnExitDos").onclick=()=>{ menuClick(); $("exitMsg").textContent=""; openSub("exitConfirm"); $("exitNo").focus({preventScroll:true}); }; // v29離開確認預設聚焦否
  $("exitConfirm").addEventListener("keydown",e=>{ if (e.repeat && ["Enter","Space"].includes(e.code)) { e.preventDefault(); e.stopPropagation(); } }); // v8長按不連環誤觸是/否
  $("exitNo").onclick=()=>{ menuClick(); backTo("menu"); };
  $("exitYes").onclick=()=>{ menuClick(); $("exitMsg").textContent="本版無法直接離開，請關閉分頁；或按「否」返回主選單。";
    $("exitNo").focus({preventScroll:true}); }; // U4-35 提示後焦點移「否」，確認鍵不重複觸發「是」
  let testSfxIdx=66; // v29目前段初始66，下一段播0、上一段播65
  function resetAudioTestLabels() { // U4-19 離開音效選項後測試標籤重置，重開不顯示已停止的曲目/段號
    testSfxIdx=66; testSfxSeq++; testMusicSeq++;
    $("btnTestSfx").textContent="音效測試下一段（67 段，編號 0～66）"; // v11 15
    $("btnTestSfxPrev").textContent="音效測試上一段（67 段，編號 0～66）"; // v12 上一段標籤同步重置
    $("btnTestMusic").textContent="播放主題音樂"; }
  const SFX_UNREACHED = {32:"原版未使用",33:"原版未使用",
    56:"原版未使用",59:"原版未使用",61:"原版不可達",
    62:"原版未使用"}; // v8玩家介面純中文不露位址；剩6段證據見audio註解
  let testSfxSeq=0;
  async function playTestSfx(idx) { audioTestTouched=true; const seq=++testSfxSeq; AudioSys.ensure(); // v24 B50：序號防連點競態
    await AudioSys.loadSfx([idx]); if(seq!==testSfxSeq) return; AudioSys.playSfx(idx,1); // TEST載入全部67段，含未用段
    $("btnTestSfx").textContent=`音效測試第 ${idx} 段／66（點按下一段）${SFX_UNREACHED[idx]?"・"+SFX_UNREACHED[idx]:""}`; // v11 15
    $("btnTestSfxPrev").textContent=`音效測試上一段（目前第 ${idx} 段／66）`; // v12 上一段標籤同步目前段號
    const info = AudioSys.sfxSegmentInfo(idx);
    const dur = info.seconds ? `・約 ${info.seconds.toFixed(2)} 秒・取樣率 ${info.sampleRate}・${info.channels} 聲道` : ""; // 段資訊全接（v17）
    $("audioStatus").textContent = (info.playable ? `第 ${idx} 段「${info.name}」：遊戲內可觸發${dur}`
      : `第 ${idx} 段「${info.name}」：${info.reason}，僅測試可播${dur}`)
      + (AudioSys.hasSfx(idx) ? "・已載入" : "・未載入")
      + (AudioSys.sfxOn ? "" : "・音效開關關閉中（無聲）"); // v28文案反映開關
    } // v24：音效段號只顯示一次
  $("btnTestSfx").onclick=()=>{ testSfxIdx=(testSfxIdx+1)%67; playTestSfx(testSfxIdx); }; // v29以目前段為狀態上下段不重複
  $("btnTestSfxPrev").onclick=()=>{ testSfxIdx=(testSfxIdx+66)%67; playTestSfx(testSfxIdx); };
  let testMusicSeq=0;
  $("btnTestMusic").onclick=()=>{ audioTestTouched=true; AudioSys.ensure(); const seq=++testMusicSeq; const t=AudioSys.nextTestSong();
    // 原版音樂測試八槽（0x5083c/表0x5ec8c），未附檔槽標示不跳過（v14）
    $("btnTestMusic").textContent=`音樂測試 ${t.slot}／7：${t.zh}（點按下一槽）`;
    $("audioStatus").textContent = t.song ? (AudioSys.musicOn?`播放中：${t.zh}`:`${t.zh}（音樂開關關閉中，無聲）`) : `${t.zh}，無法播放，再按下一槽`;
    if (t.song) AudioSys.songInfo(t.song).then(info=>{ if(info && seq===testMusicSeq)
      $("audioStatus").textContent=`${AudioSys.musicOn?"播放中":"已選（音樂關閉）"}：${info.zh}・樂器 ${info.instruments} 種・約 ${info.seconds} 秒`; }); }; // v28序號防舊資訊覆蓋
  $("teamsBack").onclick = () => { menuClick();
    { const entries=[0,1].map(t=>({v:$("teamName"+t).value.trim()||DEFAULT_TEAMS[t].name,el:$("teamName"+t),team:true}))
        .concat([0,1].flatMap(t=>[...document.querySelectorAll(`#wormNames${t} input`)]
          .map((inp,i)=>({v:inp.value.trim()||DEFAULT_TEAMS[t].worms[i],el:inp,team:false}))));
      const seen=new Map(); let dup=null;
      for (const en of entries) { if (seen.has(en.v)) { dup={en,prev:seen.get(en.v)}; break; } seen.set(en.v,en); }
      if (dup) { $("teamsMsg").textContent=dup.en.team&&dup.prev.team?"兩隊隊名相同，請修改後再確定"
          :(dup.en.team||dup.prev.team)?"蟲蟲名字不可與隊名相同，請修改後再確定"
          :"蟲蟲名字重複，請修改後再確定";
        focusVisible(dup.en.el); return; } } // v12 重名訊息顯示且焦點落重複欄位（focusVisible 捲入可視區）
    readTeams();
    if (duplicateNames()) { $("teamsMsg").textContent="隊名或蟲蟲名字重複，請修改後再確定";
      focusVisible($("teamName0")); return; } // 0x50dd0
    $("teamsMsg").textContent="";
    store.save(); backTo("menu"); };
  let teamsClearArmed=-1, teamsClearTimer=null, teamsClearAt=0;
  for (let t=0;t<2;t++) $("teamsClear"+t).onclick = () => {
    { const raw=[0,1].flatMap(tt=>[...document.querySelectorAll(`#wormNames${tt} input`)]
        .map((inp,i)=>inp.value.trim()||DEFAULT_TEAMS[tt].worms[i]));
      const tn=[0,1].map(tt=>$("teamName"+tt).value.trim()||DEFAULT_TEAMS[tt].name);
      if (new Set(raw).size!==raw.length) { $("teamsMsg").textContent="蟲蟲名字重複，請修改後再清除"; return; } // v6 清除前不靜默改名
      if (tn[0]===tn[1]) { $("teamsMsg").textContent="兩隊隊名相同，請修改後再清除"; return; } }
    readTeams(); // v9 C48 先保存另一隊編輯
    const confirmText=`再按一次清除「${teamDefs[t].name}」`;
    if (teamsClearArmed===t && performance.now()-(teamsClearAt||0)<350) return; // v8長按不繞過清除確認
    if (teamsClearArmed!==t) { teamsClearArmed=t; teamsClearAt=performance.now(); // v29武裝狀態獨立，離開畫面/逾時解除
      clearTimeout(teamsClearTimer); teamsClearTimer=setTimeout(()=>{teamsClearArmed=-1;
        if($("teamsMsg").textContent===confirmText)$("teamsMsg").textContent="";},4000);
      $("teamsMsg").textContent=confirmText; return; }
    teamsClearArmed=-1; clearTimeout(teamsClearTimer);
    teamDefs[t]=JSON.parse(JSON.stringify(DEFAULT_TEAMS[t]));
    teamDefs[t].energy=100; teamDefs[t].type="human";
    $("teamName"+t).value=teamDefs[t].name;
    $("energyBtn"+t).textContent="100"; $("type"+t).value="human";
    document.querySelectorAll(`#wormNames${t} input`).forEach((inp,i)=>inp.value=teamDefs[t].worms[i]);
    syncChkAI(); // v30清除藍隊同步勾選與AI
    store.save();
    teamsSnapshot=JSON.parse(JSON.stringify(teamDefs)); // U-28 清除後更新快照，跳脫鍵不靜默還原清除結果
    $("teamsMsg").textContent="已清除並還原該隊預設"; };
  let helpScIdx = 0;
  $("helpSc").onkeydown = e => { if(!composing(e)&&(e.code==="Enter"||e.code==="Space")){e.preventDefault();$("helpSc").click();} }; // v29鍵盤換圖
  $("helpSc").onclick = () => { // 說明配圖輪換12張展示圖+色票（0x22e13，v14）
    helpScIdx = (helpScIdx + 1) % 12;
    const n = "0123456789ab"[helpScIdx];
    setImg("helpSc", "image/pics/sc" + n + ".png"); // v30說明色票條已隱藏不載入
    $("helpScCaption").textContent = `展示圖 ${["一","二","三","四","五","六","七","八","九","十","十一","十二"][helpScIdx]}／十二，點圖換下一張`; // v25十一/十二不再顯示數字
    // U-15 張數已在 caption 文字，不再疊點陣數字
    const nx="0123456789ab"[(helpScIdx+1)%12];
    assetUrl("image/pics/sc"+nx+".png"); // 預載下一張SC（v15）
    menuClick(); };
  $("btnHelp").onclick = () => { menuClick(); helpReturn="wormOptions"; openSub("help"); }; // v10 說明移遊戲選項
  $("helpBack").onclick = () => { menuClick(); backTo(helpReturn); };
  $("btnWeapons").onclick = () => { AudioSys.ensure(); toggleWeapons(); }; // v10 與右鍵一致：開面板→再按循環翻頁，關閉用面板✕
  $("overStats").onclick = () => { menuClick(); // v9 C16 MATCH STATISTICS獨立畫面（0x216bf）
    $("matchStatsBody").innerHTML = "<pre style='white-space:pre-wrap;text-align:left'>"+
      esc($("overText").textContent)+"</pre>";
    show("over",false); show("matchStats"); $("matchStatsBack").focus({preventScroll:true}); }; // v30統計移焦點
  $("matchStatsBack").onclick = () => { menuClick(); show("matchStats",false); show("over"); $("overStats").focus({preventScroll:true}); }; // v30返回還原焦點
  $("overMenu").onclick = () => { menuClick(); if (Game.attract) exitAttractToMenu(); else showMainMenu(); };
  $("overAgain").onclick = async () => { menuClick(); if (starting) return;
    if (Game.attract) { exitAttractToMenu(); return; }
    if (await startGame($("selTheme").value)) Game.nextRound(); }; // v24.3 下一回合依選擇值：隨機重抽一張、固定主題沿用；先開局成功才推進回合
  $("chkMusic").onchange = e => { AudioSys.setMusic(e.target.checked); store.save();
    audioSwitchTouched=true; // v12 音樂開關切換同步 audioStatus，非同步回填不覆寫
    if (!$("audioOptions").classList.contains("hidden"))
      $("audioStatus").textContent=e.target.checked?"音樂開關：開啟":"音樂開關：關閉（無音樂，音效照常）";
    // A-14 切換音樂開關不覆寫現行曲目（戰鬥 intro 鼓聲/測試曲）：交給 setMusic 以 desiredSong 續播
    if (AudioSys.desiredSong) return;
    if (e.target.checked && Game.mode === "menu") AudioSys.playMusic("worms");
    else if (e.target.checked && Game.mode === "battle" && lastTheme!=="mars")
      AudioSys.playMusic((lastTheme==="snow"||lastTheme==="snow-variant")?"wo-ice":"wo-hell"); };
  $("chkSfx").onchange = e => { AudioSys.setSfx(e.target.checked); store.save(); audioSwitchTouched=true;
    if (e.target.checked) menuClick(); }; // 重開音效即播確認段26（v11）
  $("chkAI").onchange = e => { const want=e.target.checked; // v22先記使用者意圖：readTeams內syncChkAI依舊藍隊類型會把checked覆寫回false，後讀永遠false（點了沒打勾根因）
    readTeams(); $("type1").value=want?lastCpuType:"human"; // v8存檔前同步隊名/能量不遺失；U5還原上次難度
    teamDefs[1].type=$("type1").value; syncChkAI(); store.save(); }; // v28單一真相：同步藍隊類型
  $("type1").onchange = e => { readTeams(); teamDefs[1].type=e.target.value; // v8先同步輸入欄位再存；v29類型為唯一真相
    syncChkAI(); store.save(); };
  syncChkAI(); // U4-14 開機以藍隊類型對帳勾選與難度標籤
  $("type0").onchange = e => { readTeams(); teamDefs[0].type=e.target.value; store.save(); }; // v8先同步輸入欄位再存
  let saveTimer=null; const saveSoon=()=>{ clearTimeout(saveTimer); saveTimer=setTimeout(()=>{saveTimer=null;store.save();},300); }; // v9 C52
  const flushSaveSoon=()=>{ if (saveTimer) { clearTimeout(saveTimer); saveTimer=null; store.save(); } }; // v30關頁前flush音量存檔
  addEventListener("pagehide", flushSaveSoon);
  document.addEventListener("visibilitychange", ()=>{ if (document.hidden) flushSaveSoon(); });
  function syncVolOutputs(){ const a=$("volMusicVal"), b=$("volSfxVal"); // U-23 音量數值顯示同步
    if(a) a.textContent=$("volMusic").value; if(b) b.textContent=$("volSfx").value; }
  syncVolOutputs();
  $("volMusic").oninput = e => { AudioSys.setMusicVol(e.target.value/10); syncVolOutputs(); saveSoon(); };
  $("volSfx").oninput = e => { AudioSys.setSfxVol(e.target.value/10); syncVolOutputs(); saveSoon(); };
  let volPreviewTimer=null;
  $("volSfx").onchange = () => { clearTimeout(volPreviewTimer); // v6 連續調音量只預覽最後一次，不連播
    volPreviewTimer=setTimeout(()=>{ AudioSys.ensure();
      AudioSys.loadSfx([30]).then(()=>AudioSys.playSfx(30,1)); },350); }; // 音量預覽段30（v11）
  $("volMusic").onchange = () => { if (!AudioSys.currentSong && Game.mode==="menu" &&
      $("audioOptions").classList.contains("hidden")) { AudioSys.ensure(); AudioSys.playMusic("worms"); } }; // v30音效選項測試情境不搶播選單曲
  $("selQuality").onchange = e => { AudioSys.setQuality(+e.target.value); store.save(); };
  $("setupClear").onclick = async () => { // v11 8 只刪 worms 鍵，不清同源其他資料
    const _b=$("setupClear"), _r=$("setupRetry");
    _b.disabled=true; if(_r)_r.disabled=true; _b.textContent="清除中…";
    const _m=$("setupMsg"); if(_m)_m.textContent="清除中，請稍候…";
    try { Object.keys(localStorage).filter(k=>k.startsWith("worms")).forEach(k=>localStorage.removeItem(k)); } catch(e){}
    try { await new Promise(res=>{ const r=indexedDB.deleteDatabase("worms-html5-assets");
      r.onsuccess=r.onerror=r.onblocked=()=>res(); setTimeout(res,2000); }); } catch(e){}
    location.reload(); };
  $("setupRetry").onclick = () => location.reload();
  { const le=$("loadingExit"); if (le) le.onclick=()=>{ clearTimeout(loadingTimer);
      loadingDepth=0; show("loading",false); le.classList.add("hidden"); toMenu(); armIdle(); }; } // v11 7 // U4-25 資源載入失敗畫面可直接重新載入，不必手動重整

  /* 手機觸控按鈕：按住/放開與鍵盤同一邏輯（Game.input） */
  function bindHold(id, down, up, cancel) { // U-08 取消與放開分開
    const el = $(id); const activePtrs=new Set(); // v9 C41 多指追蹤
    const start = e => { e.preventDefault();
      if (e.button!==undefined && e.button!==0) return; // v6 右鍵按觸控鈕不蓄力/移動
      if (el.disabled) return;
      if (Game.mode!=="battle" || Game.paused) return; // v9 C42 pause/over不寫keys
      if (!$("weaponPanel").classList.contains("hidden")) return; // U5 武器面板開啟時觸控不移動/跳躍/發射
      AudioSys.ensure();
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      if (!activePtrs.size) { el.classList.add("held"); down(); }
      activePtrs.add(e.pointerId); };
    const end = (e,isCancel) => { e.preventDefault();
      if (!activePtrs.delete(e.pointerId)) return;
      if (!activePtrs.size) { el.classList.remove("held");
        const fn = isCancel ? (cancel||up) : up; if (fn) fn(); } }; // U-08 pointercancel 走取消，不誤射
    el.addEventListener("pointerdown", start);
    el.addEventListener("pointerup", e=>end(e,false));
    el.addEventListener("pointercancel", e=>end(e,true));
    el.addEventListener("lostpointercapture", e=>end(e,true));
    // v26 pointer capture後不以leave結束，避免滑出即放開
    el.addEventListener("contextmenu", e => e.preventDefault());
    const reset=()=>{ if (activePtrs.size) { activePtrs.clear(); el.classList.remove("held"); const fn=cancel||up; if (fn) fn(); } }; // U-08 失焦/隱藏比照取消
    heldResets.set(id, reset); // v6 面板/暫停/AI 時統一解除按住
    addEventListener("blur", reset); // v28失焦重置按住狀態
    document.addEventListener("visibilitychange", ()=>{ if (document.hidden) reset(); });
  }
  bindHold("tLeft",  () => setDirKey("ArrowLeft","btn",true),
                     () => setDirKey("ArrowLeft","btn",false));
  bindHold("tRight", () => setDirKey("ArrowRight","btn",true),
                     () => setDirKey("ArrowRight","btn",false));
  bindHold("tAimUp",   () => setDirKey("ArrowUp","btn",true),
                       () => setDirKey("ArrowUp","btn",false));
  bindHold("tAimDown", () => setDirKey("ArrowDown","btn",true),
                       () => setDirKey("ArrowDown","btn",false));
  let jumpHeld=false; bindHold("tJump", () => { if(!jumpHeld){jumpHeld=true;Game.input.jump();} }, () => jumpHeld=false); // v10 多指不連跳
  bindHold("tFire", () => Game.input.pressFire(), () => Game.input.releaseFire(),
    () => { Game.input.cancelFire && Game.input.cancelFire(); }); // U-08 取消蓄力不開火（engine 提供 cancelFire）
  $("tCenter").onclick = e => { if ($("weaponPanel").classList.contains("hidden")) Game.input.centerCamera();
    focusBattleMenu(); }; // v12 點擊後焦點落選單鈕/canvas，不 blur 落 BODY
  $("tBounce").onclick = e => { if (Game.mode==="battle" && !Game.paused &&
      $("weaponPanel").classList.contains("hidden")) { const v=Game.input.cycleBounce();
      $("tBounce").textContent = v?"彈跳 高":"彈跳 低"; updateHud._bounce=$("tBounce").textContent; }
    focusBattleMenu(); }; // v12 焦點不落 BODY
  $("tFuse").onclick = e => { if (Game.mode==="battle" && !Game.paused &&
      $("weaponPanel").classList.contains("hidden"))
      $("tFuse").textContent = `引信 ${Game.input.cycleFuse()} 秒`; focusBattleMenu(); }; // v12 焦點不落 BODY

  addEventListener("keydown", e => { // U5 面板開啟時封鎖戰鬥快捷鍵（焦點在面板外亦然）
    if ($("weaponPanel").classList.contains("hidden")) return;
    if (/^F([1-9]|1[01])$/.test(e.code) || /^Digit[1-5]$/.test(e.code) ||
        ["Equal","Minus","NumpadAdd","NumpadSubtract","KeyP","KeyM","Delete","KeyC"].includes(e.code)) {
      e.preventDefault(); e.stopPropagation(); } }, true);

  /* 手機直式圓形虛擬搖桿（使用者明定）：左下拖曳，水平行走、垂直瞄準、斜推同時；
     以既有 Game.input.setKey(Arrow*) 組合實現，不需 engine 新介面。死區＋分段 duty：
     小推慢走/慢瞄、大推全速；pointerId 分流與右邊按鈕多點觸控互不干擾。 */
  const joyEl = $("joystick"), joyKnob = $("joystickKnob");
  const joyEligible = () => isTouch && (matchMedia("(orientation: portrait) and (max-width: 700px)").matches || matchMedia("(orientation: landscape) and (max-height: 500px)").matches); // v13橫式矮螢幕亦給左下搖桿（左手移動瞄準、右手發射，適配明標）
  function resetJoystick() { joyState.ptrs.clear();
    if (joyState.ptr===null && !joyState.raf) {
      for (const c of Object.keys(dirSources)) setDirKey(c,"joystick",false);
      if (joyEl) joyEl.classList.remove("active");
      if (joyKnob) joyKnob.style.transform=""; return; }
    joyState.ptr=null; joyState.dx=0; joyState.dy=0;
    if (joyState.raf) { cancelAnimationFrame(joyState.raf); joyState.raf=0; }
    for (const c of Object.keys(dirSources)) setDirKey(c,"joystick",false);
    if (joyEl) joyEl.classList.remove("active");
    if (joyKnob) joyKnob.style.transform=""; } // 放開/重置回中停止
  function suspendJoystick() { for (const c of Object.keys(dirSources)) setDirKey(c,"joystick",false); } // v12 只停輸入保留 ptr/向量，解除阻擋自動接管
  function joyApply(now) { const DEAD=0.22;
    const total=Math.hypot(joyState.dx,joyState.dy); // v6 死區以總位移計，斜推0.21/0.21不再全無反應
    const axisOn = mag => { if (total<=DEAD || mag<=0.08) return false;
      const frac=mag<=DEAD ? 0.35
        : Math.min(1, 0.35+0.65*(mag-DEAD)/0.63); // 分段：死區外慢速→大推全速
      return frac>=0.98 || (now%110)/110 < frac; };
    setDirKey("ArrowLeft","joystick", axisOn(-joyState.dx));
    setDirKey("ArrowRight","joystick", axisOn(joyState.dx));
    setDirKey("ArrowUp","joystick", axisOn(-joyState.dy)); // 上推瞄準向上（同 tAimUp）
    setDirKey("ArrowDown","joystick", axisOn(joyState.dy)); }
  function joyTick(now) { joyState.raf=0;
    if (joyState.ptr===null) return;
    if (!joyEligible() || Game.mode!=="battle" || Game.attract || Game.replaying) {
      resetJoystick(); return; }
    if (Game.paused || Game.aiTurn || !$("weaponPanel").classList.contains("hidden") ||
        !$("pause").classList.contains("hidden") || !$("suddenAsk").classList.contains("hidden")) {
      suspendJoystick(); joyState.raf=requestAnimationFrame(joyTick); return; } // v12 AI/暫停/面板期間保留按住，解除自動接管
    if (!["aim","retreat","firing","busy2"].includes(lastHudPhase)) {
      for (const c of Object.keys(dirSources)) setDirKey(c,"joystick",false); // v11 31 保留 ptr/向量，停輸入
      joyState.raf=requestAnimationFrame(joyTick); return; } // 進入可用階段 joyApply 自動接管
    joyApply(now);
    joyState.raf=requestAnimationFrame(joyTick); }
  function joyVector(e) { joyVectorXY(e.clientX, e.clientY); }
  function joyVectorXY(clientX, clientY) { joyState.lastX=clientX; joyState.lastY=clientY;
    const r=joyEl.getBoundingClientRect(), rad=r.width/2;
    let dx=(clientX-(r.left+rad))/rad, dy=(clientY-(r.top+rad))/rad;
    const len=Math.hypot(dx,dy); if (len>1) { dx/=len; dy/=len; } // 夾在圓內
    joyState.dx=dx; joyState.dy=dy;
    const travel=rad*0.54;
    joyKnob.style.transform=`translate(${dx*travel}px,${dy*travel}px)`; }
  if (joyEl) {
    joyEl.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation();
      if ((e.button!==undefined && e.button!==0) || !joyEligible()) return; // v6 右鍵不啟動搖桿
      if (Game.mode!=="battle" || Game.attract || Game.replaying ||
          !$("over").classList.contains("hidden")) return;
      const joyBlocked=!!(Game.paused || Game.aiTurn ||
          !$("weaponPanel").classList.contains("hidden") ||
          !$("pause").classList.contains("hidden") || !$("suddenAsk").classList.contains("hidden")); // v12 AI/暫停/面板時先記錄 ptr，解除自動接管
      AudioSys.ensure();
      joyState.ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY}); // v6 第二指待命，第一指放開可接管
      try { joyEl.setPointerCapture(e.pointerId); } catch (err) {}
      if (joyState.ptr!==null) return;
      joyState.ptr=e.pointerId;
      joyEl.classList.add("active");
      joyVector(e); if (!joyBlocked) joyApply(performance.now());
      if (!joyState.raf) joyState.raf=requestAnimationFrame(joyTick); });
    joyEl.addEventListener("pointermove", e => {
      if (!joyState.ptrs.has(e.pointerId)) return;
      joyState.ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if (e.pointerId!==joyState.ptr) return;
      e.preventDefault(); e.stopPropagation(); joyVector(e); }); // 拖曳不捲頁/不平移畫布（capture＋touch-action:none）
    const joyEnd = e => { if (!joyState.ptrs.has(e.pointerId)) return;
      e.preventDefault(); e.stopPropagation();
      joyState.ptrs.delete(e.pointerId);
      if (e.pointerId!==joyState.ptr) return;
      const next=joyState.ptrs.entries().next(); // v6 換指接管，不必放開重按
      if (!next.done) { joyState.ptr=next.value[0];
        joyVectorXY(next.value[1].x, next.value[1].y); joyApply(performance.now());
        if (!joyState.raf) joyState.raf=requestAnimationFrame(joyTick); return; }
      resetJoystick(); };
    joyEl.addEventListener("pointerup", joyEnd);
    joyEl.addEventListener("pointercancel", joyEnd);
    joyEl.addEventListener("lostpointercapture", joyEnd);
    joyEl.addEventListener("contextmenu", e => e.preventDefault());
    addEventListener("resize", () => { if (!joyEligible()) resetJoystick(); // 旋轉橫式/桌機重置
      else if (joyState.ptr!==null) joyVectorXY(joyState.lastX, joyState.lastY); }); // v6 直式縮放後搖桿頭/向量重算
    addEventListener("orientationchange", () => setTimeout(()=>{
      if (!joyEligible()) resetJoystick();
      else if (joyState.ptr!==null) joyVectorXY(joyState.lastX, joyState.lastY); },60));
    addEventListener("blur", resetJoystick);
    document.addEventListener("visibilitychange", ()=>{ if (document.hidden) resetJoystick(); });
  }

  async function boot(fromImport=false) {
    if (booting) return; booting=true; // v10 防重入
    try { await bootInner(fromImport); } finally { booting=false; }
  }
  async function bootInner(fromImport=false) {
    const mode = fromImport ? Assets.mode : await Assets.detect();
    if (!mode) { show("loading",false); show("setup"); Game.setMode("setup"); $("setupRetry").focus({preventScroll:true}); // U5 失敗畫面焦點落重新載入
      if (Assets.notice) $("setupMsg").textContent=cleanNotice(Assets.notice); return; } // v29半套資源提示可見
    if (!fromImport) { // v30重匯入不以開頁快照回滾現行聯賽/蟲蟲戰績
      if (Array.isArray(saved.league)) Game.setLeague(sanitizeLeague(saved.league));
      if (Array.isArray(saved.wormStats)) Game.setWormStats(sanitizeWormStats(saved.wormStats));
      Game.setLeagueMode(leagueMode); }
    applyOptions(); // v27開機套用存檔選項含作弊模式（跨場保留0x12700）
    try {
      showLoading("載入資源中…");
      try { await Game.loadAssets(); } finally { hideLoading(); }
      // v9 LOGO3為開場圖（0x1ea30主選單只有WLOGO背景），不再作主選單縮小標題圖
      try { kodataUrl = await Assets.url("image/mars/kodata.png"); } catch (e) {}
      try { scorbdatUrl = await Assets.url("image/mars/scorbdat.png");
        $("windBar").style.backgroundImage = `url(${scorbdatUrl})`;
        $("powerBar").style.backgroundImage = `url(${scorbdatUrl})`; // v24 未填=上半暗紫
        $("powerFill").style.backgroundImage = `url(${scorbdatUrl})`; // v24 已填=下半漸層（位置由 updateHud 依高度設）
      } catch (e) {}
      font1Img = Game.img().font1 || null;
      applyFrontendAssets(); // layer/palette/wlogo/scorb/icons 前端接線（v12）
      AudioSys.setMusic($("chkMusic").checked); AudioSys.setSfx($("chkSfx").checked); // v8先套存檔開關/音量再預載，關閉不建ctx照載
      AudioSys.setMusicVol($("volMusic").value/10); AudioSys.setSfxVol($("volSfx").value/10);
      AudioSys.setQuality(+$("selQuality").value);
      if ($("chkSfx").checked) AudioSys.preloadFrontendSfx().catch(()=>{}); // 前端確認/面板/環境音預載（v14）
      // v11 1 隱藏主題預覽的地形/水面預載已刪，開局時引擎自行載入
      // v30選單底圖已隱藏，不載入
      AudioSys.setMusic($("chkMusic").checked); AudioSys.setSfx($("chkSfx").checked);
      AudioSys.setMusicVol($("volMusic").value/10);
      AudioSys.setSfxVol($("volSfx").value/10);
      AudioSys.setQuality(+$("selQuality").value);
      Game.setAI($("chkAI").checked);
      // v30戰績已於上方首次boot套用（消毒補齊），重匯入不回滾
      $("btnLeagueMode").textContent=leagueMode?"模式：聯賽":"模式：友誼賽";
      show("setup", false);
      { const nt=document.getElementById("menuMsg"); // boot顯示Assets.notice於選單可見處
        if (nt && Assets.notice) nt.textContent = cleanNotice(Assets.notice); }
      // 開場商標序列 LOGO1→LOGO2→LOGO3（點按跳過）
      const shot0 = ["localhost","127.0.0.1",""].includes(location.hostname) ? new URLSearchParams(location.search).get("shot") : null;
      if (!shot0 && !fromImport) {
        show("intro"); $("intro").focus({preventScroll:true}); // U4-12 開場可聚焦，輔助科技讀得到跳過說明
        let introSkip=false, introDone=null; // U4-11 點按/按鍵一次跳過整段開場，不必連點三張
        const skipIntro=()=>{ introSkip=true; if (introDone) introDone(); };
        const introKd=e=>{ if (!e.repeat && !composing(e) && ["Escape","Enter","Space"].includes(e.code)) skipIntro(); }; // v8長按repeat不誤觸下一焦點鈕 // v28修飾鍵不跳intro
        $("intro").onclick = skipIntro; addEventListener("keydown",introKd);
        for (const name of ["logo1","logo2","logo3"]) { // LOGO1/2 字串 0x50308/0x50330；LOGO3 為選單標題圖，序列第三張（v11）
          if (introSkip) break;
          const im=$("introImg"); im.style.transition="opacity .45s"; im.style.opacity="0";
          try { im.src = await Assets.url(`image/mars/${name}.png`); }
          catch (e) { continue; } // v8開場圖缺檔立即跳過不黑畫面等2.5秒
          if (introSkip) break;
          requestAnimationFrame(()=>im.style.opacity="1");
          await new Promise(r => { const done=()=>{clearTimeout(t);introDone=null;r();};
            const t = setTimeout(done, 2500); introDone=done; });
          if (introSkip) break;
          im.style.opacity="0"; await new Promise(r=>setTimeout(r,220));
          if ($("intro").classList.contains("hidden")) break;
        }
        removeEventListener("keydown",introKd); $("intro").onclick=null;
        show("intro", false);
      }
      if (Game.mode!=="battle") { await toMenu(); armIdle(); } // v27 boot完成不殺進行中戰鬥（intro期間開局競態）
      // 截圖/自動化測試參數：?shot=menu|snow|hell|weapons|aim
      const shotParam = new URLSearchParams(location.search).get("shot");
      const shot = ["localhost","127.0.0.1",""].includes(location.hostname) ? shotParam : null; // 測試參數僅本機
      if (shot === "snow" || shot === "aim" || shot === "weapons") await startGame("snow");
      if (shot === "hell") await startGame("hell");
      if (shot === "weapons") toggleWeapons();
      if (shot === "showcase") { startShowcase("menu"); }
      if (shot === "pause") { await startGame("snow"); togglePause(); }
      if (shot === "intro") { show("menu", false); show("intro");
        $("introImg").src = await Assets.url("image/mars/logo2.png");
        $("intro").onclick = () => { show("intro", false); toMenu(); }; }
      if (shot === "aim") { Game.debug.aim(-38, 1); }
      if (shot === "teams") { openSub("teams"); }
      if (shot === "options") { openSub("options"); }
      if (shot === "minigun") { await startGame("snow"); Game.debug.setWeapon("minigun"); }
      if (shot === "credits") $("btnCredits").click();
      if (shot === "rankings") $("btnRankings").click();
      if (shot === "dragon") { await startGame("hell"); Game.debug.setWeapon("dragonball"); Game.debug.fire(1); }
    } catch (e) {
      // 資源已偵測到就直接進選單，不因部分載入失敗退回詢問畫面（v9使用者需求）
      if (mode) { try { await toMenu(); armIdle(); } catch (e2) {}
        const nt=document.getElementById("menuMsg"); if(nt) nt.textContent="部分資源載入失敗，仍可操作選單，請重新下載完整遊戲包。"; } // U-13 不串英文原文
      else { hideAllOverlays(); show("loading",false); show("setup"); $("setupRetry").focus({preventScroll:true}); $("setupMsg").textContent = "資源載入失敗，請重新下載完整遊戲包。"; } // U-13 不串英文原文；U5 焦點落重新載入
    }
  }
  addEventListener("keydown", e => {
    if (composing(e)) return; // v6 輸入法組字中 Esc/方向鍵不離開面板
    const vis = visibleOverlay();
    if (e.code==="F1" && Game.mode!=="battle" && ["menu","wormOptions"].includes(vis)) {
      e.preventDefault(); helpReturn=vis; openSub("help"); return; } // v10 F1 開說明（戰鬥中 F1 仍為武器）
    if (e.code==="F1" && vis==="help") { e.preventDefault(); backTo(helpReturn); return; }
    if (e.code==="KeyP" && vis==="pause") { e.preventDefault(); togglePause(); return; } // v8暫停焦點落body時P與Esc同效
    if (e.code==="Escape" && Game.mode!=="battle") {
      if (vis==="showcase") { stopShowcase(); return; }
      if (vis==="intro") return; // intro 任意鍵跳過已處理
      const parent={selectTeams:"menu",teams:"menu",help:helpReturn,exitConfirm:"menu",
        wormOptions:"menu",options:"wormOptions",audioOptions:"wormOptions",loadSaveOptions:"wormOptions",
        infoPanel:infoReturn,matchStats:"over"}[vis];
      if (parent) { e.preventDefault();
        if (vis==="audioOptions") { AudioSys.stopTestMusic(); AudioSys.stopSfx(); resetAudioTestLabels();
          if ($("chkMusic").checked) AudioSys.playMusic("worms"); } // v28 Esc停測試音恢復選單曲
        if (vis==="teams" && teamsSnapshot) { teamDefs=JSON.parse(JSON.stringify(teamsSnapshot)); // v29 Esc還原名/蟲名/能量/類型全欄位
          teamDefs.forEach((t,i)=>{ $("teamName"+i).value=t.name; $("energyBtn"+i).textContent=String(t.energy);
            $("type"+i).value=t.type;
            document.querySelectorAll(`#wormNames${i} input`).forEach((inp,j)=>inp.value=t.worms[j]); });
          syncChkAI();
          store.save(); } // v30 Esc還原同步落盤，與清除結果一致
        if (vis==="options") applyOptions();
        if (vis==="selectTeams") {
          if ($("chkMusic").checked) AudioSys.playMusic("worms"); } // U5 Esc 離開選隊亦恢復選單曲
        backTo(parent); return; }
      if (vis==="setup") return; // v8設定畫面無返回路徑明示，只有重新載入/清除舊資料
    }
    if (["ArrowDown","ArrowUp","ArrowLeft","ArrowRight","Home","End"].includes(e.code) && vis &&
        (Game.mode!=="battle" || vis==="pause" || vis==="suddenAsk")) { // U5 暫停/突然死亡面板方向鍵導覽
      const t=document.activeElement;
      const isText=t && (t.tagName==="TEXTAREA" ||
        (t.tagName==="INPUT" && !["checkbox","radio","range"].includes(t.type)));
      if (t && t.tagName==="SELECT") return; // 下拉保留原生
      if (isText && !["ArrowUp","ArrowDown"].includes(e.code)) return; // v11 19 文字框左右/Home/End 留游標，上下移控件
      if (t && t.tagName==="INPUT" && t.type==="range" && ["ArrowLeft","ArrowRight"].includes(e.code)) return;
      if (t && t.tagName==="INPUT" && t.type==="checkbox" && ["ArrowLeft","ArrowRight"].includes(e.code)) {
        e.preventDefault(); const want=e.code==="ArrowRight"; // v11 20 勾選框右=勾選、左=取消
        if (t.checked!==want) { t.checked=want; t.dispatchEvent(new Event("change",{bubbles:true})); }
        return; }
      const boxEl=topModal()||$(vis); // v11 21 導覽限最上層
      const btns=[...boxEl.querySelectorAll(
        'button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]')]
        .filter(b=>b.getClientRects().length && b.tabIndex>=0 && b.type!=="hidden" &&
          getComputedStyle(b).visibility!=="hidden" && b.getAttribute("aria-disabled")!=="true");
      if (!btns.length) return;
      e.preventDefault();
      const i=btns.indexOf(t);
      const fwd=["ArrowDown","ArrowRight"].includes(e.code);
      let next=null;
      if (i>=0 && e.code.startsWith("Arrow")) { // v11 20 兩欄幾何：依畫面位置找同向最近控件
        const r=t.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2;
        let best=1e18;
        for (const b of btns) { if (b===t) continue; const q=b.getBoundingClientRect();
          const dx=(q.left+q.width/2)-cx, dy=(q.top+q.height/2)-cy;
          const along=e.code==="ArrowDown"?dy:e.code==="ArrowUp"?-dy:e.code==="ArrowRight"?dx:-dx;
          const cross=(e.code==="ArrowDown"||e.code==="ArrowUp")?Math.abs(dx):Math.abs(dy);
          if (along>4) { const score=along+cross*2.2; if (score<best){best=score;next=b;} } } }
      if (!next) next=e.code==="Home"?btns[0]:e.code==="End"?btns[btns.length-1]
        :i<0 ? (fwd?btns[0]:btns[btns.length-1])
        :btns[(i+(fwd?1:-1)+btns.length)%btns.length]||btns[0];
      focusVisible(next);
    }
  });
  // A-09 段17 改由 engine 連鎖爆炸處直接呼叫，ui 不再每 400ms 輪詢炸藥數
  addEventListener("storage", e=>{ if (e.key!=="worms-html5-v8" || !e.newValue) return;
    try { const sv=JSON.parse(e.newValue); if (!sv || typeof sv!=="object" || !validSave(sv)) return;
      store._suppress=true; // v11 11 同步全部欄位且不回寫造成乒乓
      try {
        if (Array.isArray(sv.league)) Game.setLeague(sanitizeLeague(sv.league));
        if (Array.isArray(sv.wormStats)) Game.setWormStats(sanitizeWormStats(sv.wormStats));
        if (typeof sv.leagueMode==="boolean") { leagueMode=sv.leagueMode; Game.setLeagueMode(leagueMode);
          $("btnLeagueMode").textContent=leagueMode?"模式：聯賽":"模式：友誼賽"; }
        const editingIn=id=>!$(id).classList.contains("hidden") && document.activeElement &&
          $(id).contains(document.activeElement); // v12 編輯中的面板不被跨分頁存檔覆寫
        const editingAudio=editingIn("audioOptions"), editingOptions=editingIn("options");
        if (!editingAudio) {
          if (typeof sv.music==="boolean") { $("chkMusic").checked=sv.music; AudioSys.setMusic(sv.music); }
          if (typeof sv.sfx==="boolean") { $("chkSfx").checked=sv.sfx; AudioSys.setSfx(sv.sfx); }
          if (sv.volMusic!==undefined && vol10(sv.volMusic)!==null) $("volMusic").value=vol10(sv.volMusic);
          if (sv.volSfx!==undefined && vol10(sv.volSfx)!==null) $("volSfx").value=vol10(sv.volSfx);
          if (sv.quality!==undefined && quality10(sv.quality)!==null) $("selQuality").value=quality10(sv.quality);
          AudioSys.setMusicVol($("volMusic").value/10); AudioSys.setSfxVol($("volSfx").value/10);
          AudioSys.setQuality(+$("selQuality").value); syncVolOutputs(); }
        restoreThemeChoice(sv); // v24.3 跨分頁同步同預設隨機規則
        if (typeof sv.doubleBuffer==="boolean") doubleBuffer=sv.doubleBuffer;
        const editingTeams = !$("teams").classList.contains("hidden") &&
          document.activeElement && $("teams").contains(document.activeElement);
        if (!editingTeams && Array.isArray(sv.teams) && sv.teams.length===2 &&
            sv.teams.every(t=>t && typeof t.name==="string" && Array.isArray(t.worms) && t.worms.length===4 &&
              t.worms.every(n=>typeof n==="string"))) {
          teamDefs = sv.teams.map((t,i)=>({name:sliceChars(t.name,8)||DEFAULT_TEAMS[i].name,
            worms:t.worms.map((n,j)=>sliceChars(n,8)||DEFAULT_TEAMS[i].worms[j]),
            energy:[75,100,125,150,175,200,225,250,275,300,325,350,375,400,425,450,475,500].includes(+t.energy)?+t.energy:100,
            type:["human","cpu_good","cpu_ok","cpu_poor"].includes(t.type)?t.type:"human"}));
          teamDefs.forEach((t,i)=>{ $("teamName"+i).value=t.name; $("energyBtn"+i).textContent=String(t.energy);
            $("type"+i).value=t.type;
            document.querySelectorAll(`#wormNames${i} input`).forEach((inp,j)=>inp.value=t.worms[j]); });
        }
        if (typeof sv.ai==="boolean" && !editingTeams) { $("chkAI").checked=sv.ai; }
        syncChkAI();
        const o=(sv.options && typeof sv.options==="object") ? sv.options : null;
        if (o && !editingOptions) { $("optRounds").value=[1,2,3,5].includes(+o.rounds)?o.rounds:2;
          $("optMove").value=[30,45,60,70].includes(+o.move)?o.move:60;
          $("optPlacing").value=["random","teams"].includes(o.placing)?o.placing:"random";
          $("optMines").value=[0,4,8,12].includes(+o.mines)?+o.mines:8;
          $("optReplay").checked=o.replay!==false; $("optRoundDisp").checked=!!o.roundDisp;
          $("optSudden").checked=o.sudden!==false; $("optBanzai").checked=!!o.banzai;
          $("optTracking").checked=o.tracking!==false; $("optCheat").checked=!!o.cheat;
          const pc=$("pauseCheat"); if(pc) pc.checked=$("optCheat").checked;
          applyOptions(); } // applyOptions 內 store.save 已被抑制
      } finally { store._suppress=false; }
    } catch(err){ store._suppress=false; } });
  setInterval(()=>{ if (!document.hidden && !$("hud").classList.contains("hidden") && Game.mode==="battle") Game.pushHud(); },250); // v12 背景分頁不推 HUD，teamBars 差異更新見 updateHud
  applyTouchClass(); window.__wormsUiReady=true; // v12 inline 載入逾時出口據此判斷 ui.js 已載入
  if (["localhost","127.0.0.1",""].includes(location.hostname)) window.__worms = {Game, startGame, toMenu}; // v24 B57：debug後門限本機
  boot();
})();
