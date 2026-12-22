/* 介面接線：選單、隊伍設定、說明、HUD、武器選單（全繁體中文）。
   中文以微軟正黑體渲染（CSS 與 Canvas 字型堆疊見 style.css / i18n.js），
   不使用原版英文字型冒充中文。 */
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const show = (id, on=true) => $(id).classList.toggle("hidden", !on);
  const esc = v => String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  /* 手機觸控偵測：粗指標裝置 / 曾觸控 / ?touch=1 強制（截圖測試用） */
  const forceTouch = new URLSearchParams(location.search).get("touch") === "1";
  let isTouch = forceTouch || matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
  function applyTouchClass() {
    document.body.classList.toggle("touch", isTouch);
    updateRotateHint();
  }
  function updateRotateHint() {
    const portrait = matchMedia("(orientation: portrait)").matches;
    show("rotateHint", isTouch && portrait);
  }
  addEventListener("resize", updateRotateHint);
  addEventListener("orientationchange", () => setTimeout(updateRotateHint, 60));
  addEventListener("touchstart", () => { if (!isTouch) { isTouch = true; applyTouchClass(); } },
    {passive:true, once:true});
  document.addEventListener("contextmenu", e => e.preventDefault()); // 防長按選單

  let teamDefs = JSON.parse(JSON.stringify(DEFAULT_TEAMS));
  let lastTheme = "snow";
  /* 設定與隊伍名保存（localStorage） */
  const store = {
    load() { try { return JSON.parse(localStorage.getItem("worms-html5-v8") || localStorage.getItem("worms-html5-v7") || localStorage.getItem("worms-html5-v6") || localStorage.getItem("worms-html5-v5") || localStorage.getItem("worms-html5-v3") || "{}"); }
             catch (e) { return {}; } },
    save() { try { localStorage.setItem("worms-html5-v8", JSON.stringify({
      teams: teamDefs, music: $("chkMusic").checked, sfx: $("chkSfx").checked,
      ai: $("chkAI").checked, volMusic: $("volMusic").value, volSfx: $("volSfx").value,
      quality: $("selQuality").value, league: Game.league, leagueMode: Game.leagueMode, wormStats: Game.wormStats,
      options:{rounds:+$("optRounds").value, move:+$("optMove").value,
        placing:$("optPlacing").value, mines:+$("optMines").value,
        replay:$("optReplay").checked, roundDisp:$("optRoundDisp").checked,
        sudden:$("optSudden").checked, banzai:$("optBanzai").checked,
        tracking:$("optTracking").checked} })); } catch (e) {} },
  };
  const savedRaw = store.load();
  const saved = (savedRaw && typeof savedRaw==="object" && !Array.isArray(savedRaw)) ? savedRaw : {}; // v10 壞存檔不卡死
  let leagueMode = saved.leagueMode!==false;
  if (Array.isArray(saved.teams) && saved.teams.length===2 &&
      saved.teams.every(t=>t && typeof t.name==="string" && Array.isArray(t.worms) && t.worms.length===4))
    teamDefs = saved.teams.map((t,i)=>({name:t.name.slice(0,16)||DEFAULT_TEAMS[i].name,
      worms:t.worms.map((n,j)=>String(n).slice(0,16)||DEFAULT_TEAMS[i].worms[j]),
      energy:[75,100,125,150,175,200,225,250,275,300,325,350,375,400,425,450,475,500].includes(+t.energy)?+t.energy:100,
      type:["human","cpu_good","cpu_ok","cpu_poor"].includes(t.type)?t.type:"human"}));
  for (let q=0;q<=10;q++) { const o=document.createElement("option");
    o.value=q; o.textContent=q; $("selQuality").appendChild(o); }
  $("selQuality").value = saved.quality!==undefined && saved.quality!=="" ? Math.max(0,Math.min(10,+saved.quality||0)) : 7;
  if (typeof saved.music === "boolean") $("chkMusic").checked = saved.music;
  if (typeof saved.sfx === "boolean") $("chkSfx").checked = saved.sfx;
  if (typeof saved.ai === "boolean") $("chkAI").checked = saved.ai;
  const vol10=v=>{ v=+v; if(!isFinite(v)) return null; return Math.max(0,Math.min(10,Math.round(v>10?v/10:v))); };
  if (saved.volMusic!==undefined && vol10(saved.volMusic)!==null) $("volMusic").value = vol10(saved.volMusic);
  if (saved.volSfx!==undefined && vol10(saved.volSfx)!==null) $("volSfx").value = vol10(saved.volSfx);
  if (saved.options && typeof saved.options==="object") { const o=saved.options;
    $("optRounds").value=[1,2,3,5].includes(+o.rounds)?o.rounds:2; $("optMove").value=[30,45,60,70].includes(+o.move)?o.move:60;
    $("optPlacing").value=["random","teams"].includes(o.placing)?o.placing:"random"; $("optMines").value=[0,4,8,12].includes(+o.mines)?+o.mines:8;
    $("optReplay").checked=o.replay!==false; $("optRoundDisp").checked=!!o.roundDisp;
    $("optSudden").checked=o.sudden!==false; $("optBanzai").checked=!!o.banzai;
    $("optTracking").checked=o.tracking!==false; }

  // 隊伍設定欄位
  for (let t=0;t<2;t++) {
    $("teamName"+t).value = teamDefs[t].name;
    const box = $("wormNames"+t);
    teamDefs[t].worms.forEach((n,i) => {
      const label = document.createElement("label");
      label.textContent = `蟲蟲${["一","二","三","四"][i]} `;
      const input = document.createElement("input");
      input.value = n; input.maxLength = 16; input.dataset.t = t; input.dataset.i = i;
      label.appendChild(input); box.appendChild(label);
    });
  }
  for (let t=0;t<2;t++) { const b=$("energyBtn"+t);
    b.textContent = teamDefs[t].energy || 100;
    $("type"+t).value = teamDefs[t].type || "human";
    b.title="點按 +25、長按或右鍵 -25（75–500 環繞）"; // v9 C50 觸控可減少
    let lpTimer=null, lpFired=false;
    b.addEventListener("pointerdown",()=>{ lpFired=false;
      lpTimer=setTimeout(()=>{ lpFired=true; let v=+b.textContent-25; if(v<75)v=500; b.textContent=v; },450); });
    ["pointerup","pointercancel","pointerleave"].forEach(ev=>b.addEventListener(ev,()=>clearTimeout(lpTimer)));
    b.onclick = () => { if (lpFired) { lpFired=false; return; }
      let v=+b.textContent+25; if (v>500) v=75; b.textContent=v; }; // 75-500環繞
    b.oncontextmenu = e => { e.preventDefault(); let v=+b.textContent-25; if (v<75) v=500; b.textContent=v; };
  }
  function readTeams() {
    for (let t=0;t<2;t++) {
      teamDefs[t].name = $("teamName"+t).value.trim() || DEFAULT_TEAMS[t].name;
      document.querySelectorAll(`#wormNames${t} input`).forEach(inp => {
        teamDefs[t].worms[+inp.dataset.i] = inp.value.trim() || DEFAULT_TEAMS[t].worms[+inp.dataset.i];
      });
      teamDefs[t].energy = +$("energyBtn"+t).textContent || 100;
      teamDefs[t].type = $("type"+t).value;
    }
    Game.setAI($("chkAI").checked); // 隊伍type由引擎isAI處理（雙隊）
  }

  let bannerEl = $("banner"), weaponPage = 0;
  let flowGen = 0, starting = false, booting = false, importing = false; // v10 防重入/競態
  const ALL_OVERLAYS = ["setup","intro","showcase","menu","selectTeams","wormOptions","audioOptions","loadSaveOptions","exitConfirm","teams","help","infoPanel","options","suddenAsk","pause","over","matchStats"];
  const hideAllOverlays = () => ALL_OVERLAYS.forEach(id=>show(id,false));
  const visibleOverlay = () => ALL_OVERLAYS.find(id=>!$(id).classList.contains("hidden"));
  function clearIdleTimers(){ clearTimeout(idleTimer); clearTimeout(attractTimer); }
  function exitAttractToMenu(){ if (window.__attractExit){removeEventListener("keydown",window.__attractExit);window.__attractExit=null;}
    Game.setAttract(false); attractDelay=5000; toMenu(); armIdle(); }
  Game.init($("game"), {
    onBanner(text) { bannerEl.textContent = text; show("banner", !!text); },
    onHud: updateHud,
    onOver(title, text) {
      if (Game.attract) { exitAttractToMenu(); return; } // attract不顯示結果、5秒再入（0x236ac）
      $("overTitle").textContent = title;
      { const box=$("overFront"); box.innerHTML="";
        const fc=frontCanvas(title,2,1); if(fc) box.appendChild(fc);
        if (kodataUrl) { const kd=document.createElement("img"); kd.className="kodataStrip";
          kd.alt=""; kd.src=kodataUrl; box.appendChild(kd); } } // KODATA 能量圖接結算（0x10948，v15）
      $("overText").textContent = text;
      hideAllOverlays(); show("over"); show("weaponPanel", false); show("touchUI", false); show("hud", false); show("banner",false); clearWeaponHover(); if(document.activeElement)document.activeElement.blur(); // v10 over不殘留overlay/焦點
    },
    onWeaponPanel: toggleWeapons,
    onMenu: toMenu,
    onPause: togglePause,
    onSuddenDeathAsk() { show("weaponPanel",false); clearWeaponHover(); $("suddenElapsed").textContent=`已用時間 ${Math.floor(Game.elapsedSec/60)}:${String(Game.elapsedSec%60).padStart(2,"0")}`; show("suddenAsk"); },
  });

  function fmtTime(s) { return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; }
  let kodataUrl = "", scorbdatUrl = "", font1Img = null;
  function drawClockFont(text) { // 原版 FONT1 數字
    const el = $("clock");
    if (!font1Img) { el.textContent = text; return; }
    let cv = $("clockCanvas");
    if (!cv) { cv = document.createElement("canvas"); cv.id = "clockCanvas";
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
  const FRONT_CHARSET = " ABCDEFGHIJKLMNOPQRSTUVWXYZ       1234567890  ()\"%+*'-./? =@:!";
  function frontCanvas(text, scale=2, variant=0) { // 標題改中文正黑體繪字（v13 完全翻譯，原 FRONTFNT 僅 ASCII）
    const str = String(text).slice(0, 24);
    const cv = document.createElement("canvas");
    const fs = 16 * scale;
    cv.width = Math.max(10, str.length * fs); cv.height = fs + 8; cv.className = "frontCanvas";
    cv.style.width = cv.width + "px"; cv.style.height = cv.height + "px";
    const fx = cv.getContext("2d");
    fx.font = `bold ${fs}px ${FONT_STACK}`; fx.textAlign = "center"; fx.textBaseline = "middle";
    fx.fillStyle = variant ? "#ff8a5e" : "#ffd75e";
    fx.fillText(str, cv.width / 2, cv.height / 2);
    cv.setAttribute("aria-hidden", "true");
    return cv;
  }
  function decorateFrontHeadings() { // data-front 標題上方加 FRONTFNT 原字（中文保留正黑體）
    document.querySelectorAll("[data-front]").forEach(h => {
      if (h.dataset.frontDone) return;
      const cv = frontCanvas(h.dataset.front, 2);
      if (cv) { h.parentNode.insertBefore(cv, h); h.dataset.frontDone = "1"; } });
  }

  const assetUrlCache = new Map();
  function assetUrl(path) { // 前端素材 URL 快取，缺檔回 null 不擋流程（v12）
    if (!assetUrlCache.has(path))
      assetUrlCache.set(path, Assets.url(path).catch(() => null));
    return assetUrlCache.get(path);
  }
  async function setImg(id, path) { const el = $(id); if (!el) return false;
    el.onerror=()=>el.classList.add("assetBroken"); // 缺檔/破圖隱藏不留破圖圖示（v19）
    el.onload=()=>el.classList.remove("assetBroken");
    const u = await assetUrl(path); if (!u) { el.classList.add("assetBroken"); return false; }
    el.src = u; return true; }
  const paletteCache = new Map();
  async function paletteCanvas(name) { // WCT/COLTAB 256色由 data/*.palette.json 繪色票（slim 無 logo2/3 色票 PNG，v15 補接）
    if (!paletteCache.has(name)) paletteCache.set(name, (async () => {
      try { const d = await Assets.json(`data/${name}.palette.json`);
        const colors = d && d.colors; if (!Array.isArray(colors) || !colors.length) return null;
        const cv = document.createElement("canvas"); cv.width = 256; cv.height = 14;
        cv.className = "paletteStrip paletteCanvas"; cv.setAttribute("aria-hidden","true");
        const c = cv.getContext("2d");
        colors.slice(0,256).forEach((rgb,i)=>{ c.fillStyle=`rgb(${rgb[0]|0},${rgb[1]|0},${rgb[2]|0})`;
          c.fillRect(i,0,1,14); }); // 逐色1px，256色全接
        return cv; } catch (e) { return null; } })());
    const cv = await paletteCache.get(name);
    return cv ? cv.cloneNode(true) && (()=>{ const n=document.createElement("canvas");
      n.width=cv.width; n.height=cv.height; n.className=cv.className;
      n.setAttribute("aria-hidden","true"); n.getContext("2d").drawImage(cv,0,0); return n; })() : null; }
  async function setPalette(id, name) { const el=$(id); if(!el) return false;
    if (await setImg(id, `image/palette/${name}.png`)) return true; // 有 PNG 用原圖
    const cv = await paletteCanvas(name); if (!cv) return false;
    cv.id = id; el.replaceWith(cv); return true; } // 缺 PNG 改 JSON 色票，不留破圖
  function frontGlyphCanvas(text, variant=0) { // FRONTFNT 10x10 雙色原字形（0x1098e載入/charset 0x5e678），僅 ASCII/數字
    const img = Game.img().frontfnt; if (!img) return null;
    const str = String(text).toUpperCase().slice(0,64); // FRONTFNT 64字形全接（v18）
    if (![...str].every(ch=>FRONT_CHARSET.includes(ch))) return null;
    const cv=document.createElement("canvas"); cv.width=Math.max(10,str.length*10); cv.height=10;
    cv.className="frontGlyphCanvas"; cv.style.width=(cv.width*2)+"px"; cv.style.height="20px";
    cv.title=text; const c=cv.getContext("2d"); c.imageSmoothingEnabled=false;
    [...str].forEach((ch,i)=>{ const idx=FRONT_CHARSET.indexOf(ch);
      if (idx>0) c.drawImage(img,(idx%32)*10,Math.floor(idx/32)*10+(variant?20:0),10,10,i*10,0,10,10); });
    return cv; }
  function appendFont1(el, text) { const cv=font1Canvas(text); if(cv){el.appendChild(cv);return true;} return false; }
  function appendFont2(el, text, row=0) { const cv=font2Canvas(text,row); if(cv){el.appendChild(cv);return true;} return false; }
  function appendFrontGlyph(el, text, variant=0) { const cv=frontGlyphCanvas(text,variant);
    if(cv){el.appendChild(cv);return true;} return false; }
  function font2Canvas(text, row=0) { // FONT2 5x6 四列色（0x10966 載入；戰鬥名字列=(team*2+roster)%4，engine 同式，v12 前端接）
    const img = Game.img().font2; if (!img) return null;
    const en = String(text).toUpperCase().slice(0, 59); // FONT2 全59字形不截斷（v18）
    if (!/^[ -~]+$/.test(en)) return null; // 中文不冒充，保留正黑體
    const cv = document.createElement("canvas");
    cv.width = Math.max(5, en.length * 5); cv.height = 6; cv.className = "font2Canvas";
    cv.style.width = (cv.width * 2) + "px"; cv.style.height = "12px"; cv.title = text;
    const c = cv.getContext("2d");
    [...en].forEach((ch, i) => { const idx = ch.charCodeAt(0) - 0x20; // 與 engine 同式
      if (idx >= 0 && idx < 59) c.drawImage(img, idx * 5, (row % 4) * 6, 5, 6, i * 5, 0, 5, 6); });
    return cv;
  }
  function font1Canvas(text) { // FONT1 8x8（0x10957 載入）前端數字/英文小標（v12，時鐘外擴）
    const img = font1Img || Game.img().font1; if (!img) return null;
    const en = String(text).toUpperCase().slice(0, 60); // FONT1 全60字形不截斷（v18）
    const cv = document.createElement("canvas");
    cv.width = Math.max(8, en.length * 8); cv.height = 8; cv.className = "font1Canvas";
    cv.style.width = (cv.width * 2) + "px"; cv.style.height = "16px"; cv.title = text;
    const c = cv.getContext("2d");
    [...en].forEach((ch, i) => { const idx = ch.charCodeAt(0) - 0x20;
      if (idx >= 0 && idx < 60) c.drawImage(img, idx * 8, 0, 8, 8, i * 8, 0, 8, 8); });
    return cv;
  }
  function iconCanvas(impl, rowOff=0) { // ICONS 24x24（0x1091b 載入，v12 HUD/選單接）
    const icons = Game.iconsImage(); const w = WEAPONS.find(x => x.impl === impl);
    if (!icons || !w || w.col === null) return null;
    const cv = document.createElement("canvas"); cv.width = cv.height = 24;
    cv.getContext("2d").drawImage(icons, w.col * 24, (w.row + rowOff) * 24, 24, 24, 0, 0, 24, 24);
    return cv;
  }
  function fontSpecimen() { // 字型字形逐字總覽接說明（FONT1 60/FONT2 59x4/FRONTFNT 64x2，v18）
    const box=$("helpAssets"); if(!box||box.dataset.done) return; box.dataset.done="1";
    const add=(label,cv)=>{ if(!cv)return; const d=document.createElement("div");
      d.className="assetSpecimen"; d.innerHTML=`<span>${label}</span>`; d.appendChild(cv); box.appendChild(d); };
    const f1=font1Img||Game.img().font1;
    if(f1){const cv=document.createElement("canvas");cv.width=480;cv.height=8;cv.className="specimenCanvas";
      cv.getContext("2d").drawImage(f1,0,0);add("小字型全字形",cv);}
    const f2=Game.img().font2;
    if(f2){const cv=document.createElement("canvas");cv.width=296;cv.height=24;cv.className="specimenCanvas";
      cv.getContext("2d").drawImage(f2,0,0);add("名字字型四列色全字形",cv);}
    const ff=Game.img().frontfnt;
    if(ff){const cv=document.createElement("canvas");cv.width=320;cv.height=40;cv.className="specimenCanvas";
      cv.getContext("2d").drawImage(ff,0,0);add("標題字型雙色全字形",cv);}
    const icons=Game.iconsImage(); // ICONS 13欄x4列逐格（含剪影列，0x1091b，v18）
    if(icons){const cv=document.createElement("canvas");cv.width=312;cv.height=96;cv.className="specimenCanvas";
      const c=cv.getContext("2d"); for(let r=0;r<4;r++)for(let col=0;col<13;col++)
        c.drawImage(icons,col*24,r*24,24,24,col*24,r*24,24,24);
      add("武器圖示全格",cv);}
    const scBox=document.createElement("div"); scBox.className="scThumbs"; // SC 12張縮圖+色票（0x22e13，v18）
    "0123456789ab".split("").forEach(async n=>{
      const d=document.createElement("div"); d.className="scThumb";
      const im=document.createElement("img"); im.alt="展示圖"; im.title="點按放大展示圖";
      im.onclick=()=>{ helpScIdx="0123456789ab".indexOf(n); $("helpSc").click(); };
      const u=await assetUrl("image/pics/sc"+n+".png"); if(u)im.src=u;
      d.appendChild(im);
      const cv=await paletteCanvas("pics_sc"+n); if(cv)d.appendChild(cv);
      scBox.appendChild(d); });
    const lab=document.createElement("div"); lab.className="assetSpecimen";
    lab.innerHTML="<span>展示圖與色票</span>"; lab.appendChild(scBox); box.appendChild(lab);
    const row=(label,paths)=>{ const d=document.createElement("div"); d.className="assetSpecimen";
      d.innerHTML=`<span>${label}</span>`; const r=document.createElement("div"); r.className="specimenRow";
      paths.forEach(async path=>{ const u=await assetUrl(path); if(!u)return;
        const im=document.createElement("img"); im.alt=label; im.onerror=()=>im.remove(); im.src=u; r.appendChild(im); });
      d.appendChild(r); box.appendChild(d); };
    row("能量條與底欄素材",["image/mars/kodata.png","image/mars/scorb.png","image/mars/scorbdat.png","image/mars/wlogo.png"]); // KODATA 0x10948/SCORB 0x1092a/SCORBDAT 0x10939/WLOGO 0x1097a（v19 總覽）
    row("開場商標圖",["image/mars/logo1.png","image/mars/logo2.png","image/mars/logo3.png"]); // LOGO1/2/3（v19）
    row("選單遠近景與主題背景",["image/mars/layer3.png","image/mars/layer2.png","image/hell/back2.png","image/hell/back1.png"]); // LAYER3 0x108ee/LAYER2 0x108df（v19）
    row("雪地地形與地獄地形",["image/pics/l1h.png","image/pics/l2h.png"]); // l1h 0x51000/l2h 0x51020（v19）
    row("水面八幀",Array.from({length:8},(_,i)=>`image/water/layer0_frame${i}.png`)); // WATER 0x108fd（v19）
    row("熔岩八幀",Array.from({length:8},(_,i)=>`image/hell/lava/layer0_frame${i}.png`)); // LAVA（v19）
    const pal=document.createElement("div"); pal.className="assetSpecimen"; // 21張色票全覽（v19）
    pal.innerHTML="<span>全部色票</span>"; const pr=document.createElement("div"); pr.className="specimenRow";
    ["mars_coltab1","mars_coltab1_remap","snow_coltab1","snow_coltab1_remap","hell_coltab1","hell_coltab1_remap",
     "mars_logo1","mars_logo2","mars_logo3",..."0123456789ab".split("").map(n=>"pics_sc"+n)]
     .forEach(async n=>{ const cv=await paletteCanvas(n); if(cv){cv.title=n;pr.appendChild(cv);} });
    pal.appendChild(pr); box.appendChild(pal);
  }
  let loadingDepth = 0;
  async function showLoading(msg) { // LOADING.WRW/WCT 字串 0x502dc/0x502f2、載入函式 0x145b1；
    // demo DATA/MARS 未附 LOADING 檔（缺檔），有檔才顯示圖，無檔以 FRONTFNT LOADING 字代（不合成冒充，v12）
    loadingDepth++;
    $("loadingMsg").textContent = msg || "載入中…";
    const box = $("loadingFront"); box.innerHTML = "";
    const fc = frontCanvas("載入中", 3); if (fc) box.appendChild(fc);
    show("loading");
    const u = await assetUrl("image/mars/loading.png");
    if (u) { $("loadingImg").src = u; $("loadingImg").classList.add("ready"); }
    setPalette("loadingPalette", "mars_coltab1"); // MARS COLTAB 色票（0x108d0，v15 JSON備援）
  }
  function hideLoading() { loadingDepth = Math.max(0, loadingDepth - 1);
    if (!loadingDepth) show("loading", false); }
  const THEME_PREVIEW = { // 主題載入表 0x10688-0x10864：snow=layer2/3+WATER、hell=back1/2+LAVA
    snow: {far:"image/mars/layer3.png", near:"image/mars/layer2.png",
      terrain:"image/pics/l1h.png", // 雪地地形圖（引擎同式，v14 接預覽）
      wave:"image/water/layer0_frame0.png", waveDir:"image/water/layer0_frame", palette:"image/palette/snow_coltab1.png", remap:"snow_coltab1_remap",
      caption:"雪地主題預覽"},
    hell: {far:"image/hell/back2.png", near:"image/hell/back1.png",
      terrain:"image/pics/l2h.png", // 地獄地形圖（v14）
      wave:"image/hell/lava/layer0_frame0.png", waveDir:"image/hell/lava/layer0_frame", palette:"image/palette/hell_coltab1.png", remap:"hell_coltab1_remap",
      caption:"地獄主題預覽"},
    mars: {far:"image/mars/layer3.png", near:"image/mars/layer2.png", // 火星 LAYER3/2（DATA/MARS 有檔，v22）
      terrain:"image/pics/l2h.png", // 火星地形 l2h（0x51020，引擎 theme!=snow 用 l2h）
      wave:"image/water/layer0_frame0.png", waveDir:"image/water/layer0_frame", palette:"image/palette/mars_coltab1.png", remap:"mars_coltab1_remap",
      caption:"火星主題預覽（地形／背景／色盤有檔，音樂 wo-mars 未附檔不冒充）"},
  };
  async function renderThemePreview() {
    const t = THEME_PREVIEW[$("selTheme").value] || THEME_PREVIEW.hell;
    $("themePreviewCaption").textContent = t.caption;
    setImg("themePreviewTerrain", t.terrain);
    setImg("themePreviewFar", t.far); setImg("themePreviewNear", t.near);
    setImg("themePreviewWave", t.wave); setImg("themePreviewPalette", t.palette);
    setPalette("themePreviewRemap", t.remap); // 主題 COLTAB 重映射色票（remap JSON，v17）
    clearInterval(renderThemePreview._waveTimer); let wf=0; // WATER/LAVA 逐幀8幀輪播（0x108fd，v15）
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      renderThemePreview._waveTimer=setInterval(()=>{ wf=(wf+1)%8;
        if (!$("selectTeams").classList.contains("hidden"))
          setImg("themePreviewWave", t.waveDir+wf+".png"); }, 240);
  }
  async function applyFrontendAssets() { // 前端載入表 0x108c6-0x10994 逐項接畫面（v12）
    setImg("menuLayerFar", "image/mars/layer3.png");   // LAYER3 選單遠景（0x108ee）
    setImg("menuLayerNear", "image/mars/layer2.png");  // LAYER2 選單近景（0x108df）
    setImg("menuPalette", "image/palette/mars_coltab1.png"); // MARS COLTAB 色票（0x108d0）
    setImg("setupWlogo", "image/mars/wlogo.png");      // WLOGO setup 標題（0x1097a）
    document.querySelectorAll("[data-wlogo]").forEach(async el => {
      const u = await assetUrl("image/mars/wlogo.png"); if (u) el.src = u; });
    setImg("helpSc", "image/pics/sc0.png");            // SC0 說明配圖（showcase 表 0x22e13 起 12 張）
    setImg("helpPalette", "image/palette/pics_sc0.png"); // 說明配圖色票（v14）
    setImg("setupPalette", "image/palette/mars_coltab1.png"); // 資源畫面色票（v14）
    setImg("setupScorb", "image/mars/scorb.png");      // 資源畫面底欄（0x1092a，v14）
    setImg("menuPaletteRemap", "image/palette/mars_coltab1_remap.png"); // 選單重映射色票（v14）
    setPalette("audioPalette", "mars_logo3"); // 音效選項商標色票（v14）
    setPalette("loadingLogoPalette", "mars_logo3"); // 載入商標色票（v14）
    setImg("showcaseWlogo", "image/mars/wlogo.png");   // 展示商標（0x1097a，v14）
    setImg("overScorb", "image/mars/scorb.png");       // SCORB 結算底欄（0x1092a）
    const scorb = await assetUrl("image/mars/scorb.png");
    if (scorb) document.querySelectorAll(".panel").forEach(panel => {
      if (panel.querySelector(".panelScorb")) return;
      const im = document.createElement("img"); im.className = "panelScorb";
      im.alt = ""; im.setAttribute("aria-hidden", "true"); im.src = scorb;
      panel.appendChild(im); }); // SCORB 條接各前端面板底部（v12）
    document.querySelectorAll("[data-scorbdat]").forEach(async el=>{ // SCORBDAT 條接各畫面（0x10939，v15）
      const u=await assetUrl("image/mars/scorbdat.png"); if(u) el.src=u; });
    document.querySelectorAll("[data-kodata]").forEach(async el=>{ // KODATA 條接各畫面（0x10948，v15）
      const u=await assetUrl("image/mars/kodata.png"); if(u) el.src=u; });
    document.querySelectorAll("[data-palette]").forEach(async el=>{ // 各面板色票條：PNG 優先、缺圖 JSON 備援（COLTAB/WCT，v17）
      if (el.dataset.paletteDone) return; el.dataset.paletteDone="1";
      const name=el.dataset.palette;
      const u=await assetUrl(`image/palette/${name}.png`);
      if (u) { el.src=u; return; }
      const cv=await paletteCanvas(name); if (cv) { cv.className=el.className+" paletteCanvas"; el.replaceWith(cv); } });
    document.querySelectorAll("[data-logo]").forEach(async el=>{ // LOGO1/2/3 縮圖接資源畫面（0x50308/0x50330，v17）
      const u=await assetUrl(`image/mars/${el.dataset.logo}.png`); if(u) el.src=u; });
    setPalette("menuPaletteRemap", "mars_coltab1_remap");
    const bw = $("btnWeaponsIcon"), ic = iconCanvas("bazooka");
    if (bw && ic) bw.getContext("2d").drawImage(ic, 0, 0); // 武器鈕 ICONS 火箭筒圖示
    renderThemePreview();
  }
  function updateHud(h) {
    if (updateHud._turn!==h.turnText) { updateHud._turn=h.turnText; $("turnInfo").textContent = h.turnText; }
    // KODATA 能量條：左條133+KO徽章+右條，滿寬 q=133*值/(4*max)
    { // KODATA單條：左條133+KO徽22+右條133（0x11910），顯示值逐tick趨近
      if (!updateHud._disp || h.resetDisp) updateHud._disp=[h.teams[0].hp,h.teams[1].hp];
      const nowMs=performance.now(), dtMs=Math.min(80,Math.max(0,nowMs-(updateHud._lastMs||nowMs))); updateHud._lastMs=nowMs;
      h.teams.forEach((t,i)=>{ const target=t.hp>0&&t.hp<10?10:t.hp; // 總HP 1..9最小顯示10（0x11c01）
        const step=2*Math.max(1,Math.min(4,dtMs/20))*(t.max/400); // 線性趨近（0x11916）
        const d=updateHud._disp[i];
        updateHud._disp[i]=d<target?Math.min(target,d+step):Math.max(target,d-step); });
      const bg = kodataUrl ? `background-image:url(${kodataUrl});background-size:288px 56px;` : "";
      const q0=Math.max(0,Math.min(133,Math.round(133*(updateHud._disp[0]||0)/Math.max(1,h.teams[0].max||400))||0)); // v10 防NaN
      const q1=Math.max(0,Math.min(133,Math.round(133*(updateHud._disp[1]||0)/Math.max(1,h.teams[1].max||400))||0));
      const barsHtml =
       `<div class="teamBar"><span style="color:${h.teams[0].color}">${esc(h.teams[0].name)}</span>
        <div class="bar" style="width:288px;height:14px;position:relative;${bg}background-position:0 -14px">
        <div class="fill" style="width:${q0}px;height:14px;${bg}background-position:0 0"></div>
        <div style="position:absolute;left:133px;top:-4px;width:22px;height:22px;${bg}background-position:-133px 0"></div>
        <div class="fill" style="position:absolute;right:0;top:0;width:${q1}px;height:14px;${bg}background-position:${-(288-q1)}px -14px"></div></div>
        <span style="color:${h.teams[1].color}">${esc(h.teams[1].name)}</span>
        <span>總血量 ${h.teams[0].hp}：${h.teams[1].hp}・存活 ${h.teams[0].alive}：${h.teams[1].alive}</span></div>`;
      if (updateHud._barsHtml!==barsHtml) { updateHud._barsHtml=barsHtml; $("teamBars").innerHTML=barsHtml; } }
    const wf = $("windFill");
     $("windBar").style.width="119px"; $("windBar").style.height="6px"; // v9 C33 總寬119=cap61+58不溢出 // 風力條高6（0x11d77）
    const cap = h.wind < 0 ? 61 : 58; // 負向cap61、正向cap58（0x11e3a）
    const wpx = Math.min(cap, Math.round(58*Math.abs(h.wind)/16));
    wf.style.width = wpx + "px";
    wf.style.left = h.wind < 0 ? (61-wpx)+"px" : "61px";
    const wt = h.windTarget!==undefined ? h.windTarget : h.wind;
    { const wtxt=wt===0?"無風":(wt<0?"← ":"→ ")+Math.abs(wt);
    if (updateHud._wind!==wtxt) { updateHud._wind=wtxt; $("windVal").textContent=wtxt;
      if (wt!==0) appendFont1($("windVal"), " "+Math.abs(wt)); } } // FONT1 風力數字（v17）
    let info = `${STR.weapon}：${h.weaponZh}（${h.ammo === Infinity ? STR.ammoInf : STR.ammoLeft(h.ammo)}）`;
    if (h.aimable && h.phase === "aim") { // v9 C02 噴火鑽三段吸附顯示
      const deg = h.weapon==="blowtorch" ? (h.aimDeg<=-16?-32:h.aimDeg>=16?32:0) : h.aimDeg;
      info += `・角度 ${deg}°（↑↓調整${h.weapon==="blowtorch"?"，噴火鑽三段 -32/0/32":""}）`; }
    if (h.weapon === "grenade" || h.weapon === "cluster") info += `・${STR.fuse(h.fuse)}`;
    if (h.shotsLeft) info += `・${STR.shotsLeft(h.shotsLeft)}`;
    if (h.needTarget) info += `・${STR.pickTarget}`;
    if (updateHud._info!==info) { updateHud._info=info; $("weaponInfo").textContent = info; }
    const powerVal=16+h.power*136;
    show("powerWrap", h.charging && powerVal>17); // power17不繪（0x117cd）
    $("powerBar").style.width="149px"; $("powerBar").style.height="6px";
    $("powerFill").style.width = Math.min(149, Math.round((powerVal-16)*149/134)) + "px";
    const showMatch = h.options && h.options.roundTimeDisp;
    const matchTxt = showMatch ? (h.matchTime>59 ? String(Math.floor(h.matchTime/60)) : String(h.matchTime).padStart(2,"0")) : ""; // 分顯示整除（0x2337c）
    const blink = showMatch && h.matchTime<=60 && ((h.tick||0)%32<16); // tick閃爍（0x2337c）
    drawClockFont(`${isFinite(h.turnTime)?String(h.turnTime).padStart(2,"0"):"  "}${matchTxt?" "+(blink?" ".repeat(matchTxt.length):matchTxt):""}`);
    $("clock").dataset.label = `回合 ${h.turnTime} 秒`;
    if (h.phase === "retreat") { $("weaponInfo").textContent =
      `撤退中！剩 ${Math.ceil(h.retreatTimer)} 秒，快逃開！`; updateHud._info=null; } // v10 快取失效，下一回合不卡撤退文字
    if (updateHud._fuse!==h.fuse) { updateHud._fuse=h.fuse; $("tFuse").textContent = `引信 ${h.fuse} 秒`; }
    { const low = Game.ammoOf(h.weapon)===1; // 剩1發剪影閃爍（ICONS row+2，v15；v17 修閃爍只畫一次）
      const blink = low && Math.floor(performance.now()/400)%2 ? 2 : 0;
      const key = h.weapon+"|"+blink;
      if (updateHud._iconKey!==key) { updateHud._iconKey=key;
        const ic = iconCanvas(h.weapon, blink), cv = $("hudWeaponIcon");
        if (cv && ic) { const c = cv.getContext("2d"); c.clearRect(0,0,24,24); c.drawImage(ic, 0, 0); }
        const bw = $("btnWeaponsIcon"); // 觸控武器鈕同步目前武器圖示（v17）
        if (bw && ic) { const c2 = bw.getContext("2d"); c2.clearRect(0,0,24,24); c2.drawImage(ic, 0, 0); } } }
    if (updateHud._wepSel!==h.weapon) { updateHud._wepSel=h.weapon; // v9 C35 差異更新
      document.querySelectorAll(".wep").forEach(el =>
        el.classList.toggle("sel", el.dataset.impl === h.weapon)); }
  }

  function clearWeaponHover() { document.querySelectorAll(".wep").forEach(el=>{ if(el._blink) clearInterval(el._blink); }); }
  function buildWeaponPanel() {
    clearWeaponHover();
    const panel = $("weaponPanel");
    panel.innerHTML = "<h3>選擇武器</h3>"; appendFrontGlyph(panel.querySelector("h3"), " "+(weaponPage+1)+"/2", 1); // FRONTFNT 第二色頁碼（v17）
    const close = document.createElement("button");
    close.textContent = "✕ 關閉"; close.className = "wepClose";
    close.style.cssText = "position:absolute;top:10px;right:12px;padding:6px 14px;font-size:15px";
    close.onclick = e => { AudioSys.playSfx(30,1,Game.debug.state().active?.x); clearWeaponHover(); show("weaponPanel", false); e.currentTarget.blur(); };
    panel.appendChild(close);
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
    pageBtn.textContent = `第 ${weaponPage+1}／${pages} 頁（點此翻頁）`; pageBtn.className="wepClose";
    pageBtn.onclick = e => { weaponPage=(weaponPage+1)%pages; AudioSys.playSfx(30,1,Game.debug.state().active?.x); buildWeaponPanel(); e.currentTarget.blur(); };
    panel.appendChild(pageBtn);
    for (const w of list.slice(weaponPage*12, weaponPage*12+12)) { // 兩頁各12槽
      const div = document.createElement("div");
      if (w.col===null) { div.className="wep off"; div.setAttribute("aria-hidden","true"); grid.appendChild(div); continue; } // 空白槽不繪製（0x13d5b）
      div.className = "wep"; div.dataset.impl = w.impl || "";
      const cv = document.createElement("canvas"); cv.width = cv.height = 24;
      const unavailable = w.demoMissing || !w.impl ||
        (w.impl && Game.ammoOf(w.impl) <= 0);
      if (icons && w.col!==null) { const drawIcon=row=>cv.getContext("2d").drawImage(icons,w.col*24,row*24,24,24,0,0,24,24);
        drawIcon(w.row+(unavailable?2:0));
        div.onmouseenter=()=>{ if(!unavailable){ let n=0; div._blink=setInterval(()=>drawIcon(w.row+(n++%2?2:0)),160);} }; // hover閃爍(counter&15)<8
        div.onmouseleave=()=>{ clearInterval(div._blink); drawIcon(w.row+(unavailable?2:0)); }; }
      div.appendChild(cv);
      const name = document.createElement("div"); name.textContent = w.zh; div.appendChild(name);
      const sub = document.createElement("div"); sub.className = "ammo";
      if (w.demoMissing) { sub.textContent = STR.demoMissing; div.classList.add("off"); }
      else if (!w.impl) { sub.textContent = STR.notImpl; div.classList.add("off"); }
      else {
        const a = Game.ammoOf(w.impl);
        sub.textContent = a === Infinity ? STR.ammoInf : STR.ammoLeft(a);
        if (a <= 0) div.classList.add("off");
        div.title = (WEAPON_RULES[w.impl]||{}).note || w.zh; // v10 規則缺失不崩面板
        div.tabIndex=0; div.setAttribute("role","button"); div.setAttribute("aria-label",w.zh);
        div.onclick = () => { const now=Game.ammoOf(w.impl);
          if (now > 0 && Game.setWeapon(w.impl)) { AudioSys.playSfx(30,1,Game.debug.state().active?.x); clearWeaponHover(); show("weaponPanel", false); if(document.activeElement)document.activeElement.blur(); }
          else buildWeaponPanel(); }; // v10 彈藥/回合已變時重建，不卡舊面板
        div.onkeydown = e => { if (e.code==="Enter") { e.preventDefault(); div.onclick(); } };
      }
      if (w.impl && Game.ammoOf(w.impl)!==Infinity) appendFont1(sub," "+Game.ammoOf(w.impl)); // FONT1 彈藥數字（v15）
      div.appendChild(sub);
      grid.appendChild(div);
    }
    panel.appendChild(grid);
  }
  function toggleWeapons() { // 右鍵：未開則開，已開則翻頁（0x139e9/0x13c92）
    if (Game.attract || Game.replaying || Game.mode!=="battle" || Game.paused ||
        !$("suddenAsk").classList.contains("hidden") || !$("over").classList.contains("hidden")) return; // v9 C18/C26
    const panel = $("weaponPanel");
    if (panel.classList.contains("hidden")) { buildWeaponPanel(); show("weaponPanel"); AudioSys.playSfx(30,1,Game.debug.state().active?.x); }
    else { weaponPage = (weaponPage+1)%2; buildWeaponPanel(); AudioSys.playSfx(30,1,Game.debug.state().active?.x); }
  }

  async function toMenu() {
    flowGen++; // v10 使進行中的 startGame/boot 失效
    if (window.__attractExit) { removeEventListener("keydown",window.__attractExit); window.__attractExit=null; }
    if (showcaseTimer) { clearInterval(showcaseTimer); showcaseTimer=null; showcaseIdx=0; AudioSys.setSuppress(false); }
    if (showcaseKeyExit) { removeEventListener("keydown",showcaseKeyExit); showcaseKeyExit=null; }
    clearWeaponHover();
    hideAllOverlays(); // v10 intro/showcase/infoPanel 不再殘留擋選單
    show("hud", false); show("weaponPanel", false); show("touchUI", false); show("banner", false);
    show("menu");
    Game.setMode("menu");
    { const bg=$("menuBg"); if (bg && bg.dataset.scReady) { // SC 底圖每次回選單輪換（追加，v11）
        const n="0123456789ab"[Math.floor(Math.random()*12)];
        Assets.url("image/pics/sc"+n+".png").then(u=>bg.src=u).catch(()=>{});
        setPalette("menuPalette", "pics_sc"+n); } } // SC底圖與WCT色票同步輪換（v15）
    if (document.activeElement) document.activeElement.blur();
  }
  function showMainMenu(){ toMenu(); armIdle(); }
  function openSub(id){ clearIdleTimers(); hideAllOverlays(); show(id); } // v10 子畫面不被attract/showcase搶
  function backTo(id){ hideAllOverlays(); show(id); if(id==="menu") armIdle(); else clearIdleTimers(); }
  async function startGame(theme) {
    if (starting) return false; // v10 連點/attract重入防護
    starting = true;
    const gen = ++flowGen;
    try {
      if (document.activeElement) document.activeElement.blur();
      readTeams(); lastTheme = theme;
      AudioSys.ensure(); clearIdleTimers();
      hideAllOverlays(); show("weaponPanel",false); show("banner",false); show("hud");
      showLoading("產生地形中…"); // LOADING 缺檔代字（v12）
      show("touchUI", isTouch); updateRotateHint();
      $("btnMenu").textContent = Game.attract ? "退出展示" : "選單"; // v10 手機attract可退出
      updateHud._disp=null; updateHud._barsHtml=null; drawClockFont._last=null;
      try { await Game.start(theme, teamDefs); } finally { hideLoading(); }
      if (gen !== flowGen) { await toMenu(); armIdle(); return false; } // v10 載入中已回選單
      buildWeaponPanel(); show("weaponPanel",false);
      return true;
    } catch (e) {
      Game.setAttract(false);
      await toMenu(); armIdle();
      const nt=document.querySelector("#menu .note"); if(nt) nt.textContent="開局失敗，已返回主選單："+e.message;
      return false;
    } finally { starting = false; }
  }

  function togglePause() {
    if (Game.mode !== "battle" || Game.attract || Game.replaying) return;
    if (!$("weaponPanel").classList.contains("hidden")) { clearWeaponHover(); show("weaponPanel",false); return; } // v10 ESC先關面板
    if (!$("suddenAsk").classList.contains("hidden")) return; // overlay互斥，必須先選SUDDEN/CONTINUE
    if (Game.debug.state().pPaused && $("pause").classList.contains("hidden"))
      dispatchEvent(new KeyboardEvent("keydown",{code:"KeyP"})); // v10 P暫停殘留自救（engine無API，見配合清單）
    const on = $("pause").classList.contains("hidden");
    if (on) { show("weaponPanel",false); clearWeaponHover(); } // v9 C26
    Game.setPaused(on); show("pause", on);
    
  }
  $("pauseResume").onclick = () => { AudioSys.playSfx(30,1); togglePause(); }; // QUIT OPTIONS 確認段30（v11）
  $("pauseSudden").onclick = () => { Game.manualSuddenDeath(); togglePause(); };
  $("pauseDraw").onclick = () => { if (Game.debug.state().pPaused) dispatchEvent(new KeyboardEvent("keydown",{code:"KeyP"})); Game.setPaused(false); show("pause",false); Game.drawRound(); }; // v10 pPaused不凍結判和
  $("pauseMenu").onclick = () => { Game.setPaused(false); show("pause", false); showMainMenu(); };
  $("suddenYes").onclick = () => { show("suddenAsk",false); show("pause",false); Game.confirmSuddenDeath(); };
  $("suddenNo").onclick = () => { show("suddenAsk",false); show("pause",false); Game.declineSuddenDeath(); };
  const menuClick = () => { AudioSys.ensure(); AudioSys.preloadFrontendSfx().then(() => AudioSys.playSfx(26, 1)); };
  // 前端確認段26（0x1f1a3，edx=0x80 置中）；主選單/子選單按鈕統一接（v11）
  ["btnTeams","btnOptions","btnRankings","btnCredits","btnExitDos","woGame","woWeapon",
   "woLoadSave","woAudio","woVideo","woExit","audioExit","loadSaveExit","selectExit",
   "exitNo","exitYes","helpBack","infoBack","overMenu","overAgain","overStats",
   "matchStatsBack","btnLeagueMode","btnHelp","btnShowcase","btnRes","setupBack"]
    .forEach(id => { const el = $(id); if (!el) return;
      const orig = el.onclick;
      el.onclick = e => { menuClick(); if (orig) orig.call(el, e); }; });
  $("btnOptions").onclick = () => { menuClick(); openSub("wormOptions"); }; // DOS WORM OPTIONS
  $("woGame").onclick = () => { menuClick(); openSub("options"); };
  $("woAudio").onclick = () => { menuClick(); openSub("audioOptions");
    AudioSys.ensure(); AudioSys.preloadAllSfx().then(async () => {
      $("audioStatus").textContent =
        `音效已載入 ${AudioSys.sfxLoadedCount()}／67 段；遊戲內可觸發 ${AudioSys.sfxPlayableCount()} 段，其餘七段不可達（測試仍可播）`;
      const infos = await AudioSys.allSongInfo(); // 四首樂器/時長（v14）
      $("songList").textContent = infos.filter(Boolean)
        .map(x=>`${x.zh}：樂器 ${x.instruments} 種（編號 ${x.instrumentList.join("、")}）・聲道 ${x.channels}・約 ${fmtTime(x.seconds)}・事件 ${x.events}・效果 ${x.effectList.map(e=>e.zh+"×"+e.count).join("、")}・音域 ${x.noteRange.join("～")}・聲像初值 ${x.panInit[0]}`).join("；") // ARM效果/音域/pan接顯示（v18）；時長fmtTime（v19，原定義未呼叫）
        + `；音效已載段：${AudioSys.sfxLoadedIndices().join("、")}`;
      const fa=AudioSys.frontendAudit(); // 未呼叫匯出全接顯示（v19）
      $("sfxAudit").textContent=`音效盤點：可觸發 ${fa.playable}／${fa.total} 段（${fa.playableIndices.join("、")}）；`
        +`不可達 ${fa.unreached.length} 段：${fa.unreached.map(x=>x.index+" "+x.reason).join("；")}；`
        +`品質 ${fa.quality}・混音率 ${fa.mixRate}；音樂測試八槽：${fa.slots.map(s=>s.slot+" "+s.zh+(s.song?"":"（未附檔）")).join("、")}`;
      $("sfxNames").textContent="音效段名："+fa.names.map((n,i)=>`${i} ${n}`).join("、");
      const ra=fa.remaining; // 剩餘素材追查顯示（v20）
      $("remainingAudit").textContent="剩餘追查："+ra.sfx.map(x=>`${x.index}段 ${x.verdict}（呼叫點 ${x.callsites.join("、")||"無"}；${x.condition}）`).join("；")
        +"。主題："+ra.themes.map(t=>`${t.index}${t.zh}${t.present?"有檔":"未附檔"}・曲槽${t.songSlot}${t.song?"":"缺檔"}・落水段${t.splash}`).join("、")
        +"。缺檔音樂："+ra.missingSongs.map(m=>m.arm).join("、")
        +`。載入圖：${ra.loading.wrw}／${ra.loading.wct} ${ra.loading.note}。`; }); };
  $("woLoadSave").onclick = () => { menuClick(); openSub("loadSaveOptions"); };
  // 武器選項證據：繪製0x1faf8、18項兩欄（x=0x50/0xf0,y步12）、名稱表0x5e776（字串0x506bf起）、彈藥表0x5e5d0（-1=無限）
  const WEAPON_OPT=[["火箭筒",-1],["追蹤飛彈",2],["手榴彈",-1],["集束炸彈",5],["霰彈槍",-1],["烏茲衝鋒槍",-1],
    ["火焰拳",-1],["龍焰球",-1],["炸藥",1],["地雷",2],["空襲",1],["瞬移",2],
    ["噴火槍",-1],["鑽頭",-1],["忍者繩",3],["高空彈跳繩",1],["鋼樑",3],["神風特攻",-1], // v23蹦極彈藥1（HTML5追加，原表-1）
    ["香蕉炸彈",1],["迷你機槍",1],["綿羊",1]]; // v21開放各1發（HTML5追加，demo初始0）
  $("woWeapon").onclick = () => { menuClick(); infoReturn="wormOptions"; openSub("infoPanel");
     $("infoTitle").textContent="武器選項";
    const OPT_IMPL=["bazooka","homing","grenade","cluster","shotgun","uzi","firepunch","dragonball",
      "dynamite","mine","airstrike","teleport","blowtorch","drill","ninja","bungee","girder","kamikaze","banana","minigun","sheep"]; // v23忍者繩/蹦極接impl，圖示不再剪影
    const OPT_ICON_COL=[[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],[9,0],[10,0],[11,0],
      [12,0],[0,1],[1,1],[2,1],[3,1],[4,1],[7,1],[6,1],[8,1]]; // ICONS（v17）；末3為v21開放武器圖示
    $("infoBody").innerHTML='<div class="weaponOptGrid">'+WEAPON_OPT.map(([n,a],i)=>
      `<div class="weaponOptRow"><span class="weaponOptIcon" data-opticon="${i}"></span><span>${n}</span><span>${a<0?"開啟（無限）":"開啟（"+a+" 發）"}</span></div>`).join("")+
      '</div><p class="note">依原版武器選項表列出十八種武器與彈藥，另開放香蕉炸彈、迷你機槍、綿羊各一發（HTML5 追加，試玩版初始彈藥為零）；忍者繩三發（彈藥依原版表、入口追加）與高空彈跳繩一發（追加）已開放，面板或 F8 選用。試玩版設定唯讀，不可在此更改。</p>';
    document.querySelectorAll("[data-opticon]").forEach(el=>{ const i=+el.dataset.opticon;
      const icons=Game.iconsImage(); if(!icons) return;
      const cv=document.createElement("canvas"); cv.width=cv.height=24; cv.className="weaponOptIconCv";
      const [col,row]=OPT_ICON_COL[i];
      cv.getContext("2d").drawImage(icons,col*24,(row+(OPT_IMPL[i]?0:2))*24,24,24,0,0,24,24); // 未開放用剪影列+2
      el.appendChild(cv); }); };
  // 影像選項證據：繪製0x200fb兩列、表0x5e84c（首列空白、次列雙重緩衝畫面0x508bc）、切換[0x21ade0]於0x201f7
  let doubleBuffer=localStorage.getItem("wormsDoubleBuffer")==="1";
  $("woVideo").onclick = () => { menuClick(); infoReturn="wormOptions"; openSub("infoPanel");
     $("infoTitle").textContent="影像選項";
    const render=()=>{ $("infoBody").innerHTML=
      `<button id="videoDouble" class="big" type="button">雙重緩衝畫面：${doubleBuffer?"開啟":"關閉"}</button>
       <p class="note">原版影像選項只有這一項。本版畫布本身即雙重緩衝，切換僅記錄偏好，不改變畫面。</p>`;
      $("videoDouble").onclick=()=>{ doubleBuffer=!doubleBuffer;
        try{localStorage.setItem("wormsDoubleBuffer",doubleBuffer?"1":"0");}catch(e){}
        menuClick(); render(); }; };
    render(); };
  $("woExit").onclick = () => { menuClick(); backTo("menu"); };
  $("audioExit").onclick = () => { menuClick(); AudioSys.stopTestMusic(); AudioSys.stopSfx(); backTo("wormOptions"); }; // 離開停測試音樂（v17）
  $("loadSaveExit").onclick = () => { menuClick(); backTo("wormOptions"); };
  let clearArmed=false;
  $("clearLeague").onclick = () => { // 確認畫面語意（0x50e9c）
    if (!clearArmed) { clearArmed=true;  $("clearLeague").textContent="確定清除聯賽統計？再按一次";
      setTimeout(()=>{clearArmed=false;$("clearLeague").textContent="清除聯賽統計";},4000); return; }
    clearArmed=false; $("clearLeague").textContent="清除聯賽統計";
    Game.clearLeagueStats(); store.save(); AudioSys.playSfx(30,1); }; // 清除聯賽段30無呼叫點、待證據（C1-20）
  function applyOptions() { Game.setOptions({roundsToWin:+$("optRounds").value, moveTime:+$("optMove").value,
      placing:$("optPlacing").value, maxMines:+$("optMines").value,
      replay:$("optReplay").checked, roundTimeDisp:$("optRoundDisp").checked,
      suddenDeath:$("optSudden").checked, banzai:$("optBanzai").checked,
      tracking:$("optTracking").checked}); store.save(); }
  ["optRounds","optMove","optPlacing","optMines","optReplay","optRoundDisp","optSudden","optBanzai","optTracking"]
    .forEach(id=>$(id).onchange=applyOptions); // 選項即時套用
  $("optionsBack").onclick = () => { menuClick(); applyOptions(); backTo("wormOptions"); }; // DOS EXIT回WORM OPTIONS
  const confirmOnce=(id,label,fn)=>{ const b=$(id);
    if(b.dataset.armed){ delete b.dataset.armed; b.textContent=label; fn(); return; }
    b.dataset.armed="1"; b.textContent=label+"？再按一次確認";
    setTimeout(()=>{delete b.dataset.armed; b.textContent=label;},4000); };
  $("optSave").onclick=()=>confirmOnce("optSave","儲存狀態",()=>{ applyOptions();
    $("optSave").textContent="已儲存"; setTimeout(()=>$("optSave").textContent="儲存狀態",1600); });
  $("optLoad").onclick=()=>confirmOnce("optLoad","讀取狀態",()=>{ const svRaw=store.load(), sv=(svRaw&&typeof svRaw==="object"&&!Array.isArray(svRaw))?svRaw:{}, o=(sv.options&&typeof sv.options==="object")?sv.options:null;
    if (sv.music!==undefined) { $("chkMusic").checked=sv.music; AudioSys.setMusic(sv.music); }
    if (sv.sfx!==undefined) { $("chkSfx").checked=sv.sfx; AudioSys.setSfx(sv.sfx); }
    if (sv.ai!==undefined) { $("chkAI").checked=sv.ai; Game.setAI(sv.ai); } // v9 C46 存/載對稱
    if (sv.volMusic!==undefined) $("volMusic").value=vol10(sv.volMusic)??6;
    if (sv.volSfx!==undefined) $("volSfx").value=vol10(sv.volSfx)??10;
    if (sv.quality!==undefined) $("selQuality").value=Math.max(0,Math.min(10,+sv.quality||0));
    AudioSys.setMusicVol($("volMusic").value/10); AudioSys.setSfxVol($("volSfx").value/10);
    AudioSys.setQuality(+$("selQuality").value);
    if (o) { $("optRounds").value=[1,2,3,5].includes(+o.rounds)?o.rounds:2;
    $("optMove").value=[30,45,60,70].includes(+o.move)?o.move:60; $("optPlacing").value=["random","teams"].includes(o.placing)?o.placing:"random"; $("optMines").value=[0,4,8,12].includes(+o.mines)?+o.mines:8; // v10 值域
    $("optReplay").checked=o.replay!==false; $("optRoundDisp").checked=!!o.roundDisp;
    $("optSudden").checked=o.sudden!==false; $("optBanzai").checked=!!o.banzai;
    $("optTracking").checked=o.tracking!==false; applyOptions(); } });
  $("optDefault").onclick=()=>confirmOnce("optDefault","預設狀態",()=>{ $("chkMusic").checked=true; $("chkSfx").checked=true; $("chkAI").checked=false;
    AudioSys.setMusic(true); AudioSys.setSfx(true); Game.setAI(false); // v9 C46
    $("volMusic").value=6; $("volSfx").value=10; $("selQuality").value=7;
    AudioSys.setMusicVol(0.6); AudioSys.setSfxVol(1); AudioSys.setQuality(7);
    $("optRounds").value=2; $("optMove").value=60; $("optPlacing").value="random";
    $("optMines").value=8; $("optReplay").checked=true; $("optRoundDisp").checked=false;
    $("optSudden").checked=true; $("optBanzai").checked=false; $("optTracking").checked=true; applyOptions(); });
  $("btnMenu").onclick = e => { if (Game.attract) exitAttractToMenu(); else togglePause(); e.currentTarget.blur(); }; // v10 手機attract出口
  let showcaseTimer = null, showcaseIdx = 0, idleTimer = null, showcaseKeyExit = null;
  let showcaseGen=0;
  async function startShowcase() {
    if (showcaseTimer) return; // v10 防雙interval
    const gen=++showcaseGen;
    clearIdleTimers();
    hideAllOverlays(); show("showcase");
    AudioSys.setSuppress(true); AudioSys.stopMusic(); // 展示停音樂
    if (showcaseKeyExit) removeEventListener("keydown",showcaseKeyExit);
    showcaseKeyExit=()=>stopShowcase();
    addEventListener("keydown",showcaseKeyExit); // 按鍵中斷（0x22eca）
    let stepping=false;
    const step = async () => {
      if (stepping) return; stepping=true; // v9 C24 載入競態防疊步
      const name = "sc" + "0123456789ab"[showcaseIdx % 12];
      const im=$("showcaseImg"); im.style.transition="opacity .45s"; im.style.opacity="0"; // fade out（0x22edb）
      await new Promise(r=>setTimeout(r,220));
      try { const u=await Assets.url("image/pics/" + name + ".png"); if(gen!==showcaseGen) return; im.src=u; } catch (e) {}
      requestAnimationFrame(()=>im.style.opacity="1"); // fade in（0x22df2）
      $("showcaseCaption").textContent = `展示圖 ${(showcaseIdx%12)+1}／12・點按返回選單`;
      appendFrontGlyph($("showcaseCaption"), " "+((showcaseIdx%12)+1)+"/12", showcaseIdx%2); // FRONTFNT 雙色交替張數（v17）
      setImg("showcasePalette", "image/palette/pics_" + name + ".png"); // 每張 SC 對應 WCT 色票條（0x22e52，v12）
      assetUrl("image/pics/sc" + "0123456789ab"[(showcaseIdx + 1) % 12] + ".png"); // 預載下一張
      assetUrl("image/palette/pics_sc" + "0123456789ab"[(showcaseIdx + 1) % 12] + ".png"); // 預載下一張色票（v14）
      paletteCanvas("pics_sc" + "0123456789ab"[(showcaseIdx + 1) % 12]); // 下一張色票 JSON 預載（v17）
      showcaseIdx++; stepping=false;
    };
    step(); showcaseTimer = setInterval(() => { if (showcaseIdx>=12) { stopShowcase(); return; } step(); }, 4000); // 每張4秒不循環
  }
  function stopShowcase() {
    showcaseGen++; // v10 在途載入失效
    clearInterval(showcaseTimer); showcaseTimer = null; showcaseIdx=0;
    if (showcaseKeyExit) { removeEventListener("keydown",showcaseKeyExit); showcaseKeyExit=null; }
    AudioSys.setSuppress(false); show("showcase", false);
    showMainMenu();
  }
  $("showcase").onclick = stopShowcase;
  $("btnShowcase").onclick = () => { menuClick(); startShowcase(); };
  let attractTimer=null, attractTheme="hell", attractDelay=30000, attractFirst=true;
  function armIdle() { // 30秒attract、63秒SC互斥（0x22c57）；結束5秒再入
    clearTimeout(idleTimer); clearTimeout(attractTimer);
    attractTimer = setTimeout(async () => {
      if (Game.mode === "menu" && !$("menu").classList.contains("hidden")) {
        clearTimeout(idleTimer); // SC互斥取消
        window.__attract280 = attractFirst && Math.floor(Math.random()*5)===0; // 首次1/5機率280秒
        attractFirst=false;
        Game.setAttract(true);
        const th=attractTheme; attractTheme = th==="hell"?"snow":"hell";
        Game.resetMatch();
        if (!await startGame(th)) return; // v10 開局失敗已回選單，不掛attract exit
        const exit=e=>{ if (e.code!=="Escape") return; attractDelay=30000; exitAttractToMenu(); };
        addEventListener("keydown",exit);
        window.__attractExit=exit;
      }
    }, attractDelay);
    idleTimer = setTimeout(() => {
      if (Game.mode === "menu" && !$("menu").classList.contains("hidden")) {
        clearTimeout(attractTimer); startShowcase(); }
    }, 63000); // SC閒置63秒（0x22f34）；attract30秒先到時由attract取消本計時
  }
  let lastArmMs=0;
  ["pointerdown","keydown","mousemove"].forEach(ev =>
    addEventListener(ev, () => { if (Game.mode === "menu" && !$("menu").classList.contains("hidden")) {
      const now=performance.now();
      if (ev==="mousemove" && now-lastArmMs<1000) return; // v9 C23 節流
      lastArmMs=now; attractDelay=30000; armIdle(); } }, {passive:true}));
  const selectedTeams=[true,true];
  function renderSelectTeams(){
    readTeams();
    $("selectTeamRows").innerHTML = teamDefs.map((t,i)=>
      `<label class="selectTeamRow"><input type="checkbox" data-selteam="${i}" ${selectedTeams[i]?"checked":""}>
       <span class="selTeamName" data-team="${i}">${esc(t.name)}</span><span>${esc(t.worms.join("、"))}</span><span class="selEnergyNum" data-energy="${t.energy}">能量 ${t.energy}</span>
       <span class="selectEnergyBar"><span class="selectEnergyFill" style="display:block;width:${Math.round(90*t.energy/500)}px;${kodataUrl?`background-image:url(${kodataUrl});background-size:288px 56px;background-position:0 ${-14*i}px;`:''}"></span></span></label>`).join(""); // KODATA 能量條接選隊（v11）；v15 隊列色列+FONT1能量數字+FONT2英文隊名
    document.querySelectorAll(".selEnergyNum").forEach(el=>appendFont1(el," "+el.dataset.energy));
    document.querySelectorAll(".selTeamName").forEach(el=>appendFont2(el," "+teamDefs[+el.dataset.team].name,+el.dataset.team*2));
    document.querySelectorAll("[data-selteam]").forEach(cb=>cb.onchange=()=>{
      selectedTeams[+cb.dataset.selteam]=cb.checked; renderSelectTeams(); });
    const lg=Game.league.map((l,i)=>`<tr><td>${esc(teamDefs[i].name)}</td><td>${l.P||0}</td><td>${l.W||0}</td><td>${l.F||0}</td><td>${l.A||0}</td><td>${l.D||0}</td></tr>`).join("");
    $("selectTeamTable").innerHTML=`<p>隊伍戰績（場次／勝場／敗場／造成傷害／承受傷害）</p>
      <table class="helpTable"><tr><td>隊伍</td><td>場次</td><td>勝場</td><td>敗場</td><td>造成傷害</td><td>承受傷害</td></tr>${lg}</table>`;
    document.querySelectorAll("#selectTeamTable td").forEach(el=>{ if(/^\d+$/.test(el.textContent)) appendFont1(el," "+el.textContent); }); // FONT1 戰績數字（v17）
    const n=selectedTeams.filter(Boolean).length;
    $("selectStart").disabled = n<2; // DOS START 需選滿2隊（0x1f16e）
    $("selectMsg").textContent = n<2 ? "至少選擇兩隊才能開始。" : "";
  }
  $("btnPlay").onclick = () => { AudioSys.playSfx(26,1); renderSelectTeams(); renderThemePreview(); openSub("selectTeams"); };
  $("selTheme").onchange = () => { renderThemePreview(); menuClick(); }; // 主題預覽 layer/back/wave/palette（v12）
  $("btnThemeSong").onclick = () => { AudioSys.ensure(); // playThemeSong 原未呼叫，選隊畫面接主題音樂（v19）
    const song=AudioSys.playThemeSong($("selTheme").value);
    $("selectMsg").textContent=song?`播放主題音樂：${AudioSys.songZh(song)}`:"火星音樂 wo-mars 試玩版未附檔，不冒充其他曲"; }; // v23
  $("selectExit").onclick = () => { menuClick(); backTo("menu"); };
  $("selectStart").onclick = () => { if (selectedTeams.filter(Boolean).length<2) return;
    AudioSys.playSfx(26,1); Game.resetMatch(); startGame($("selTheme").value); };
  $("btnTeams").onclick = () => { menuClick(); // v9 C16 TEAM表移隊伍畫面
    const lg=Game.league.map((l,i)=>`<tr><td>${esc(teamDefs[i].name)}</td><td>${l.P||0}</td><td>${l.W||0}</td><td>${l.F||0}</td><td>${l.A||0}</td><td>${l.D||0}</td></tr>`).join("");
    $("teamTable").innerHTML=`<p>隊伍戰績（場次／勝場／敗場／造成傷害／承受傷害）</p>
      <table class="helpTable"><tr><td>隊伍</td><td>場次</td><td>勝場</td><td>敗場</td><td>造成傷害</td><td>承受傷害</td></tr>${lg}</table>`;
    document.querySelectorAll("#teamTable td").forEach(el=>{ if(/^\d+$/.test(el.textContent)) appendFont1(el," "+el.textContent); }); // FONT1 戰績數字（v17）
    openSub("teams"); };
  let infoReturn="menu";
  $("infoBack").onclick = () => { menuClick(); backTo(infoReturn); };
  $("btnCredits").onclick = () => { menuClick(); infoReturn="menu"; openSub("infoPanel");
     $("infoTitle").textContent="製作名單";
    const lines=["PIETER OPDAM　程式與附加設計","GARY SYMONS　程式與附加設計",
      "KARL MORTON　影片與附加程式","ANDY DAVIDSON　概念與設計",
      "BJORN LYNNE　音效與音樂","RICO HOLMES　美術",
      "SIMON BUTLER　附加美術","CRIS BLYTH　影片動畫",
      "JOHN ALLARDICE　附加動畫","THE WOLVES　測試與品管",
      "MARTYN BROWN　製作"]; // 解碼plain=stored-(行號+1)（0x21d1f）
    $("infoBody").innerHTML=""; { const fc=frontCanvas("製作名單",2); if(fc) $("infoBody").appendChild(fc);
      const lg=document.createElement("img"); lg.className="helpSc"; lg.alt="開場圖";
      assetUrl("image/mars/logo1.png").then(u=>{ if(u) lg.src=u; }); $("infoBody").appendChild(lg); // LOGO1 接 credits（0x14647，v12）
      const pal=document.createElement("img"); pal.className="paletteStrip"; pal.alt="";
      assetUrl("image/palette/mars_logo1.png").then(u=>{ if(u) pal.src=u; }); $("infoBody").appendChild(pal);
      const lg2=document.createElement("img"); lg2.className="helpSc"; lg2.alt="開場圖二";
      assetUrl("image/mars/logo2.png").then(u=>{ if(u) lg2.src=u; }); $("infoBody").appendChild(lg2); // LOGO2 接名單（0x14674，v14）
      const pal2=document.createElement("img"); pal2.className="paletteStrip"; pal2.alt="";
      paletteCanvas("mars_logo2").then(cv=>{ if(cv) pal2.replaceWith(cv); }); $("infoBody").appendChild(pal2);
      const lg3=document.createElement("img"); lg3.className="helpSc"; lg3.alt="標題圖";
      assetUrl("image/mars/logo3.png").then(u=>{ if(u) lg3.src=u; }); $("infoBody").appendChild(lg3); // LOGO3 接名單（v15）
      paletteCanvas("mars_logo3").then(cv=>{ if(cv) $("infoBody").appendChild(cv); }); } // LOGO2/3 色票 JSON（v15）
    $("infoBody").innerHTML+="<pre style='text-align:left;font-family:monospace'>"+lines.join("\n")+"</pre>"+
      "<p>原版《百戰天蟲》© 1995 Team17。繁體中文重製依反編譯證據實作，不含原版素材。</p>";
    appendFrontGlyph($("infoBody"), " 1995", 1); // FRONTFNT 第二色年份（v17）
    lines.forEach((ln,i)=>{ const row=document.createElement("div"); row.className="creditFont2";
      appendFont2(row, ln.split("　")[0], i%4); $("infoBody").appendChild(row); }); }; // FONT2 作者名四列色（v15）
  $("btnRankings").onclick = () => { menuClick(); infoReturn="menu"; openSub("infoPanel");
     $("infoTitle").textContent="蟲蟲排名";
    const rows=teamDefs.flatMap((t,ti)=>t.worms.map((n,wi)=>{
        const st=(Game.wormStats&&Game.wormStats[ti]&&Game.wormStats[ti][wi])||{kills:0,turns:0};
        const pts=st.turns?Math.min(9999,Math.floor(st.kills*100/st.turns)):null; // PTS=kills*100/turns cap9999（0x204a0）
        return {worm:n,owner:t.name,pts,kills:st.kills||0}; }))
      .sort((a,b)=>((b.pts??-1)-(a.pts??-1))||(b.kills-a.kills))
      .map(l=>`<tr><td>${esc(l.worm)}</td><td>${esc(l.owner)}</td><td class="rankPts" data-pts="${l.pts===null?"":l.pts}">${l.pts===null?"-":l.pts}</td></tr>`).join("");
    $("infoBody").innerHTML=""; { const fc=frontCanvas("蟲蟲排名",2); if(fc) $("infoBody").appendChild(fc);
      
      const pal=document.createElement("img"); pal.className="paletteStrip"; pal.alt="";
      assetUrl("image/palette/mars_coltab1_remap.png").then(u=>{ if(u) pal.src=u; }); $("infoBody").appendChild(pal);
      const pal3=document.createElement("img"); pal3.className="paletteStrip"; pal3.alt="";
      paletteCanvas("mars_logo3").then(cv=>{ if(cv) pal3.replaceWith(cv); }); $("infoBody").appendChild(pal3);
      const lg3=document.createElement("img"); lg3.className="helpSc"; lg3.alt="標題圖";
      assetUrl("image/mars/logo3.png").then(u=>{ if(u) lg3.src=u; }); $("infoBody").appendChild(lg3); } // LOGO3+色票接排名（v15）
    $("infoBody").innerHTML+=`<table class="helpTable"><tr><td>蟲蟲</td><td>所屬隊伍</td><td>分數</td></tr>${rows}</table>
      <p>隊伍戰績表在「隊伍設定」畫面</p>`;
    document.querySelectorAll(".rankPts").forEach(el=>{ if(el.dataset.pts) appendFont1(el," "+el.dataset.pts); }); // FONT1 分數（v15）
    document.querySelectorAll("#infoBody td:nth-child(2)").forEach((el,i)=>appendFont2(el," "+el.textContent,i%4)); }; // FONT2 所屬隊伍四列色（v17）
  $("btnLeagueMode").onclick=()=>{ menuClick(); leagueMode=!leagueMode; Game.setLeagueMode(leagueMode);
    $("btnLeagueMode").textContent=leagueMode?"模式：聯賽":"模式：友誼賽"; store.save(); };
  $("btnExitDos").onclick=()=>{ menuClick(); $("exitMsg").textContent=""; openSub("exitConfirm"); }; // DOS YES/NO 0x1eb85
  $("exitNo").onclick=()=>{ menuClick(); backTo("menu"); };
  $("exitYes").onclick=()=>{ menuClick(); $("exitMsg").textContent="本版無法直接離開，請關閉分頁；或按「否」返回主選單。"; };
  let testSfxIdx=0;
  const SFX_UNREACHED = {32:"跳躍語音無呼叫點",33:"跳躍語音無呼叫點",
    56:"原版未用（0x38 為 state）",59:"原版未用（無立即數）",61:"死路徑計數器 -1（0x17ad1）",
    62:"原版未用（0x3e 為武器 id）",65:"火星落水音（火星已開放，引擎落水未接段65）"}; // v23剩7段；46/63忍者繩已可達移除，65待引擎配合
  async function playTestSfx(idx) { AudioSys.ensure();
    await AudioSys.loadSfx([idx]); AudioSys.playSfx(idx,1); // TEST載入全部67段，含未用段
    $("btnTestSfx").textContent=`音效測試 ${idx}／66${SFX_UNREACHED[idx]?"・"+SFX_UNREACHED[idx]:""}`;
    const info = AudioSys.sfxSegmentInfo(idx);
    const dur = info.seconds ? `・約 ${info.seconds.toFixed(2)} 秒・取樣率 ${info.sampleRate}・${info.channels} 聲道` : ""; // 段資訊全接（v17）
    $("audioStatus").textContent = (info.playable ? `第 ${idx} 段「${info.name}」：遊戲內可觸發${dur}`
      : `第 ${idx} 段「${info.name}」：${info.reason}，僅測試可播${dur}`)
      + (AudioSys.hasSfx(idx) ? "・已載入" : "・未載入"); // 段名接測試（v18）；hasSfx接顯示（v19）
    appendFont1($("audioStatus"), " "+idx+"/66"); } // FONT1 段號（v15）
  $("btnTestSfx").onclick=()=>{ const idx=testSfxIdx%67; testSfxIdx++; playTestSfx(idx); };
  $("btnTestSfxPrev").onclick=()=>{ testSfxIdx=(testSfxIdx+65)%67; const idx=testSfxIdx%67; testSfxIdx++; playTestSfx(idx); };
  $("btnTestMusic").onclick=()=>{ AudioSys.ensure(); const t=AudioSys.nextTestSong();
    // 原版音樂測試八槽（0x5083c/表0x5ec8c），未附檔槽標示不跳過（v14）
    $("btnTestMusic").textContent=`音樂測試 ${t.slot}／7：${t.zh}（點按下一槽）`;
    $("audioStatus").textContent = t.song ? `播放中：${t.zh}` : `${t.zh}，無法播放，再按下一槽`;
    if (t.song) AudioSys.songInfo(t.song).then(info=>{ if(info)
      $("audioStatus").textContent=`播放中：${info.zh}・樂器 ${info.instruments} 種・約 ${info.seconds} 秒`; }); }; // 曲目資訊接測試顯示（v17）
  $("teamsBack").onclick = () => { menuClick(); readTeams();
    const names=[...teamDefs[0].worms,...teamDefs[1].worms];
    if (new Set(names).size!==names.length) { $("teamsMsg").textContent="蟲蟲名字重複，請修改後再確定"; return; } // 0x50dd0
    $("teamsMsg").textContent="";
    store.save(); backTo("menu"); };
  for (let t=0;t<2;t++) $("teamsClear"+t).onclick = () => { readTeams(); // v9 C48 先保存另一隊編輯
    // 單隊CLEAR（0x50dee）
    const confirmText=`再按一次清除「${teamDefs[t].name}」`;
    if ($("teamsMsg").textContent!==confirmText) {
      $("teamsMsg").textContent=confirmText; return; }
    teamDefs[t]=JSON.parse(JSON.stringify(DEFAULT_TEAMS[t]));
    teamDefs[t].energy=100; teamDefs[t].type="human";
    $("teamName"+t).value=teamDefs[t].name;
    $("energyBtn"+t).textContent="100"; $("type"+t).value="human";
    document.querySelectorAll(`#wormNames${t} input`).forEach((inp,i)=>inp.value=teamDefs[t].worms[i]);
    store.save();
    $("teamsMsg").textContent="已清除並還原該隊預設"; };
  let helpScIdx = 0;
  $("helpSc").onclick = () => { // 說明配圖輪換12張展示圖+色票（0x22e13，v14）
    helpScIdx = (helpScIdx + 1) % 12;
    const n = "0123456789ab"[helpScIdx];
    setImg("helpSc", "image/pics/sc" + n + ".png");
    setImg("helpPalette", "image/palette/pics_sc" + n + ".png");
    $("helpScCaption").textContent = `展示圖 ${"一二三四五六七八九十"[helpScIdx] || helpScIdx+1}／十二，點圖換下一張`;
    appendFrontGlyph($("helpScCaption"), " "+(helpScIdx+1)+"/12", helpScIdx%2); // FRONTFNT 雙色交替張數（v17）
    const nx="0123456789ab"[(helpScIdx+1)%12];
    assetUrl("image/pics/sc"+nx+".png"); assetUrl("image/palette/pics_sc"+nx+".png"); // 預載下一張SC+色票（v15）
    menuClick(); };
  $("btnHelp").onclick = () => { menuClick(); openSub("help"); fontSpecimen(); }; // 字形/icons/SC總覽（v18）
  $("helpBack").onclick = () => { menuClick(); backTo("menu"); };
  $("btnWeapons").onclick = e => { toggleWeapons(); e.currentTarget.blur(); }; // v9 焦點不留按鈕
  $("overStats").onclick = () => { menuClick(); // v9 C16 MATCH STATISTICS獨立畫面（0x216bf）
    $("matchStatsBody").innerHTML = "<pre style='white-space:pre-wrap;text-align:left'>"+
      esc($("overText").textContent)+"</pre>";
    show("over",false); show("matchStats"); };
  $("matchStatsBack").onclick = () => { menuClick(); show("matchStats",false); show("over"); };
  $("overMenu").onclick = () => { menuClick(); if (Game.attract) exitAttractToMenu(); else showMainMenu(); };
  $("overAgain").onclick = () => { if (starting) return; if (Game.attract) { exitAttractToMenu(); return; }
    Game.nextRound(); startGame(lastTheme==="snow"?"hell":"snow"); };
  $("chkMusic").onchange = e => { AudioSys.setMusic(e.target.checked); store.save();
    if (e.target.checked && Game.mode === "menu") AudioSys.playMusic("worms");
    else if (e.target.checked && Game.mode === "battle" && lastTheme!=="mars")
      AudioSys.playMusic(lastTheme==="snow"?"wo-ice":"wo-hell"); }; // v9 C53；v23火星wo-mars未附檔不冒充地獄曲
  $("chkSfx").onchange = e => { AudioSys.setSfx(e.target.checked); store.save();
    if (e.target.checked) menuClick(); }; // 重開音效即播確認段26（v11）
  $("chkAI").onchange = e => { Game.setAI(e.target.checked); store.save(); };
  let saveTimer=null; const saveSoon=()=>{ clearTimeout(saveTimer); saveTimer=setTimeout(()=>store.save(),300); }; // v9 C52
  $("volMusic").oninput = e => { AudioSys.setMusicVol(e.target.value/10); saveSoon(); };
  $("volSfx").oninput = e => { AudioSys.setSfxVol(e.target.value/10); saveSoon(); };
  $("volSfx").onchange = () => { AudioSys.ensure(); AudioSys.loadSfx([30]).then(()=>AudioSys.playSfx(30,1)); }; // 音量預覽段30（v11）
  $("volMusic").onchange = () => { if (!AudioSys.currentSong) { AudioSys.ensure(); AudioSys.playMusic("worms"); } }; // 音樂音量預覽（v11）
  $("selQuality").onchange = e => { AudioSys.setQuality(+e.target.value); store.save(); };
  $("btnRes").onclick = () => { menuClick(); openSub("setup"); show("setupBack"); };
  $("setupBack").onclick = () => { menuClick(); backTo("menu"); };

  /* 手機觸控按鈕：按住/放開與鍵盤同一邏輯（Game.input） */
  function bindHold(id, down, up) {
    const el = $(id); const activePtrs=new Set(); // v9 C41 多指追蹤
    const start = e => { e.preventDefault();
      if (Game.mode!=="battle" || Game.paused) return; // v9 C42 pause/over不寫keys
      AudioSys.ensure();
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      if (!activePtrs.size) { el.classList.add("held"); down(); }
      activePtrs.add(e.pointerId); };
    const end = e => { e.preventDefault();
      if (!activePtrs.delete(e.pointerId)) return;
      if (!activePtrs.size) { el.classList.remove("held"); if (up) up(); } };
    el.addEventListener("pointerdown", start);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("lostpointercapture", end); // v9 C40
    el.addEventListener("pointerleave", end);
    el.addEventListener("contextmenu", e => e.preventDefault());
  }
  bindHold("tLeft",  () => Game.input.setKey("ArrowLeft", true),
                     () => Game.input.setKey("ArrowLeft", false));
  bindHold("tRight", () => Game.input.setKey("ArrowRight", true),
                     () => Game.input.setKey("ArrowRight", false));
  bindHold("tAimUp",   () => Game.input.setKey("ArrowUp", true),
                       () => Game.input.setKey("ArrowUp", false));
  bindHold("tAimDown", () => Game.input.setKey("ArrowDown", true),
                       () => Game.input.setKey("ArrowDown", false));
  let jumpHeld=false; bindHold("tJump", () => { if(!jumpHeld){jumpHeld=true;Game.input.jump();} }, () => jumpHeld=false); // v10 多指不連跳
  bindHold("tFire", () => Game.input.pressFire(), () => Game.input.releaseFire());
  $("tCenter").onclick = e => { Game.input.centerCamera(); e.currentTarget.blur(); };
  $("tBounce").onclick = e => { Game.input.cycleBounce(); e.currentTarget.blur(); };
  $("tFuse").onclick = e => { $("tFuse").textContent = `引信 ${Game.input.cycleFuse()} 秒`; e.currentTarget.blur(); };

  $("menu").addEventListener("mousemove", e => { // LAYER2/3 選單視差（追加，素材為原版 layer 圖，v12）
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const dx = (e.clientX / innerWidth - .5), dy = (e.clientY / innerHeight - .5);
    const far = $("menuLayerFar"), near = $("menuLayerNear");
    if (far) far.style.transform = `translate(${dx*-8}px,${dy*-4}px) scale(1.04)`;
    if (near) near.style.transform = `translate(${dx*-18}px,${dy*-8}px) scale(1.06)`;
  }, {passive:true});
  async function pickFolder(fileList) {
    if (importing || booting) return; importing=true; // v10 防重入
    const msg = $("setupMsg");
    try {
      msg.textContent = "正在存入資源，請稍候…";
      const n = await Assets.importFolder(fileList,
        (done, total) => msg.textContent = `正在存入資源 ${done}／${total}…`);
      msg.textContent = `已存入 ${n} 個檔案，正在載入…`;
      if (AudioSys.resetSfx) AudioSys.resetSfx(); // 匯入成功清舊SFX buffer
      await boot(true);
    } catch (e) { msg.textContent = e.message; } finally { importing=false; }
  }
  $("pickFolder").onclick = () => $("folderInput").click();
  $("folderInput").onchange = e => { const files=[...e.target.files]; e.target.value=""; pickFolder(files); };

  async function boot(fromImport=false) {
    if (booting) return; booting=true; // v10 防重入
    try { await bootInner(fromImport); } finally { booting=false; }
  }
  async function bootInner(fromImport=false) {
    const mode = fromImport ? Assets.mode : await Assets.detect();
    if (!mode) { show("setupBack",false); show("setup"); Game.setMode("setup"); return; }
    try {
      showLoading("載入資源中…");
      try { await Game.loadAssets(); } finally { hideLoading(); }
      $("menuLogo").src = await Assets.url("image/mars/logo3.png");
      try { $("menuWlogo").src = await Assets.url("image/mars/wlogo.png");
        $("menuWlogo").style.cssText="width:100%;max-width:640px;max-height:38vh;object-fit:contain;image-rendering:pixelated"; } catch (e) {}
      try { const scorb = await Assets.url("image/mars/scorb.png");
        $("hud").style.backgroundImage=`url(${scorb})`; $("hud").style.backgroundSize="320px 32px"; $("hud").style.backgroundPosition="right bottom";
        $("hud").style.backgroundRepeat="no-repeat"; } catch(e){}
      for (const n of "0123456789ab") { Assets.url("image/pics/sc"+n+".png").catch(()=>{});
        Assets.url("image/palette/pics_sc"+n+".png").catch(()=>{}); } // SC+WCT色票預載（v12）
      try { kodataUrl = await Assets.url("image/mars/kodata.png"); } catch (e) {}
      try { scorbdatUrl = await Assets.url("image/mars/scorbdat.png");
        $("windBar").style.backgroundImage = `url(${scorbdatUrl})`;
        $("powerBar").style.backgroundImage = `url(${scorbdatUrl})`;
        $("powerBar").style.backgroundPosition = "0 -6px";
      } catch (e) {}
      font1Img = Game.img().font1 || null;
      decorateFrontHeadings(); // FRONTFNT 標題（v11）
      applyFrontendAssets(); // layer/palette/wlogo/scorb/icons 前端接線（v12）
      AudioSys.preloadFrontendSfx().catch(()=>{}); // 前端確認/面板/環境音預載（v14）
      assetUrl("image/pics/l1h.png"); assetUrl("image/pics/l2h.png"); // 主題地形預覽預載（v14）
      ["mars_logo1","mars_logo2","mars_logo3","mars_coltab1","mars_coltab1_remap",
       "snow_coltab1","snow_coltab1_remap","hell_coltab1","hell_coltab1_remap",
       ..."0123456789ab".split("").map(n=>"pics_sc"+n)]
        .forEach(n=>paletteCanvas(n)); // 全部 21 張色票 JSON 預載（v17，原僅 6 張）
      assetUrl("image/water/layer0_frame0.png"); assetUrl("image/hell/lava/layer0_frame0.png"); // 水面/熔岩首幀預載（v15）
      try { $("menuBg").src = await Assets.url("image/pics/sc0.png"); $("menuBg").dataset.scReady="1"; } catch (e) {} // SC 圖作選單底（追加，v11）
      AudioSys.setMusic($("chkMusic").checked); AudioSys.setSfx($("chkSfx").checked);
      AudioSys.setMusicVol($("volMusic").value/10);
      AudioSys.setSfxVol($("volSfx").value/10);
      AudioSys.setQuality(+$("selQuality").value);
      Game.setAI($("chkAI").checked);
      { const num=v=>isFinite(+v)?+v:0; // v9 C47 存檔形狀驗證，損壞不顯示undefined/NaN
      if (Array.isArray(saved.league)&&saved.league.length===2)
        Game.setLeague(saved.league.map(l=>({P:num(l&&l.P),W:num(l&&l.W),F:num(l&&l.F),A:num(l&&l.A),D:num(l&&l.D)})));
      if (Array.isArray(saved.wormStats)&&saved.wormStats.length===2)
        Game.setWormStats(saved.wormStats.map(t=>Array.from({length:4},(_,i)=>{const w=Array.isArray(t)?t[i]:null;return{kills:num(w&&w.kills),turns:num(w&&w.turns)};}))); } Game.setLeagueMode(leagueMode); // v11 修註解吞碼：存檔 leagueMode 先前未套用
      $("btnLeagueMode").textContent=leagueMode?"模式：聯賽":"模式：友誼賽";
      show("setup", false);
      { const nt=document.querySelector("#menu .note"); // boot顯示Assets.notice於選單可見處
        if (nt && Assets.notice) nt.textContent = Assets.notice; }
      // 開場商標序列 LOGO1→LOGO2→LOGO3（點按跳過）
      const shot0 = ["localhost","127.0.0.1",""].includes(location.hostname) ? new URLSearchParams(location.search).get("shot") : null;
      if (!shot0 && !fromImport) {
        show("intro");
        for (const name of ["logo1","logo2","logo3"]) { // LOGO1/2 字串 0x50308/0x50330；LOGO3 為選單標題圖，序列第三張（v11）
          const im=$("introImg"); im.style.transition="opacity .45s"; im.style.opacity="0";
          try { im.src = await Assets.url(`image/mars/${name}.png`); } catch (e) {}
          setPalette("introPalette", `mars_${name}`); // 商標逐張色票（v14）
          requestAnimationFrame(()=>im.style.opacity="1");
          await new Promise(r => { const done=()=>{clearTimeout(t);removeEventListener("keydown",done);r();};
            const t = setTimeout(done, 2500);
            $("intro").onclick = done; addEventListener("keydown",done); }); // v10 鍵盤可跳intro
          im.style.opacity="0"; await new Promise(r=>setTimeout(r,220));
          if ($("intro").classList.contains("hidden")) break;
        }
        show("intro", false);
      }
      await toMenu(); armIdle();
      // 截圖/自動化測試參數：?shot=menu|snow|hell|weapons|aim
      const shotParam = new URLSearchParams(location.search).get("shot");
      const shot = ["localhost","127.0.0.1",""].includes(location.hostname) ? shotParam : null; // 測試參數僅本機
      if (shot === "snow" || shot === "aim" || shot === "weapons") await startGame("snow");
      if (shot === "hell") await startGame("hell");
      if (shot === "weapons") toggleWeapons();
      if (shot === "showcase") { startShowcase(); }
      if (shot === "pause") { await startGame("snow"); togglePause(); }
      if (shot === "intro") { show("menu", false); show("intro");
        $("introImg").src = await Assets.url("image/mars/logo2.png");
        setPalette("introPalette", "mars_logo2"); // 商標色票（v15）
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
        const nt=document.querySelector("#menu .note"); if(nt) nt.textContent="部分資源載入失敗，仍可操作選單："+e.message; }
      else { hideAllOverlays(); show("setup"); show("setupBack",false); $("setupMsg").textContent = "資源載入失敗：" + e.message; }
    }
  }
  addEventListener("keydown", e => {
    const vis = visibleOverlay();
    if (e.code==="Escape" && Game.mode!=="battle") {
      if (vis==="showcase") { stopShowcase(); return; }
      if (vis==="intro") return; // intro 任意鍵跳過已處理
      const parent={selectTeams:"menu",teams:"menu",help:"menu",exitConfirm:"menu",
        wormOptions:"menu",options:"wormOptions",audioOptions:"wormOptions",loadSaveOptions:"wormOptions",
        infoPanel:infoReturn,matchStats:"over"}[vis];
      if (parent) { e.preventDefault(); backTo(parent); return; }
      if (vis==="setup" && !$("setupBack").classList.contains("hidden")) { e.preventDefault(); backTo("menu"); return; }
    }
    if (["ArrowDown","ArrowUp","Home","End"].includes(e.code) && vis && Game.mode!=="battle") {
      const t=document.activeElement;
      if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return; // 表單內不搶方向鍵
      const btns=[...$(vis).querySelectorAll("button:not([disabled])")].filter(b=>b.offsetParent!==null);
      if (!btns.length) return;
      e.preventDefault();
      const i=btns.indexOf(t);
      const next=e.code==="Home"?btns[0]:e.code==="End"?btns[btns.length-1]
        :btns[(i+(e.code==="ArrowDown"?1:-1)+btns.length)%btns.length]||btns[0];
      next.focus();
    }
  });
  { let prevDyn = 0; // 段17：炸藥實體消失（爆炸）後排程（0x29a74 計數器=50，v11）
    setInterval(() => { try { const st = Game.debug.state();
      const dyn = st.entities.filter(t => t === "dynamite").length;
      if (st.mode === "battle" && dyn < prevDyn) AudioSys.scheduleAmbient17();
      prevDyn = dyn; } catch (e) {} }, 400); }
  if (isTouch || !("webkitdirectory" in $("folderInput"))) show("setupMobileNote");
  applyTouchClass();
  window.__worms = {Game, startGame, toMenu};
  boot();
})();
