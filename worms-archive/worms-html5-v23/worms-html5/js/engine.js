/* 遊戲引擎 v8（可玩核心 + 手機觸控：拖曳平移、雙指縮放、觸控輸入 API）。
   證據常數（README.TXT / EVIDENCE.md）：2 隊×4 蟲、血量 100、回合 60 秒、
   比賽 10 分鐘、武器傷害與彈藥（js/i18n.js WEAPON_RULES）、地形 960×400、
   出生抽樣 x∈[32,927] 且 TAB 高度 32–334、掉水/熔岩/出左右界即死、
   血量歸零自爆、sprite 16×16（朝左翻轉）、透明索引 128。
   待證據常數（README/EXE 未查得，用合理值先行，見 EVIDENCE.md §13）：
   重力、投射速度、風力範圍與影響、爆炸半徑、擊退、墜落傷害、
   移動/跳躍速度、自爆傷害、空襲單顆傷害、神風傷害。 */
"use strict";
const Game = (() => {
  const WORLD_W = 960, TERRAIN_H = 400, WORLD_H = 432;
  const VIEW_W = 640, VIEW_H = 432;
  const GRAV = 299; // 重力61/幀²≈298.8px/s²
  const TURN_SEC = 60, MATCH_SEC = 600, WORM_HP = 100;
  // SFX 段號：證實 14/45/50/55/64/65，其餘依呼叫點推測（sfx_palette.md §2）
  // v4 逐段核對（research_v4_audio_sprite 附錄A）：未用段僅 56/59/62
  const SFX = {splash:14, timeUp:45, surrender:50, explosion:55, lava:64, snot:65,
    launch:43, gun:12, firePunch:52, bounce:13, land:[3,4,5], tumble:[6,7,8],
    chargeVoice:[51,22,58], fuseVoice:[16,23,31], place:38,
    teleport:49, teleportFx:18, dynamiteFuse:29, torchNoise:44, menuStart:26, confirm:30,
    kamikaze:37, outFall:42, state13:20, state14:25, impact:40, drillNoise:53, girderPlace:53,
    knockFly:11, headPlant:10, ambient:17, ninjaAttach:46, ninjaSwing:63}; // 段46附著0x1c17c(type0x41)/段63擺盪0x2c23d（v22追查接上） // v6 語意定案（research_v6 C02-C13）
  const SFX_ALL = Array.from({length:67},(_,i)=>i)
    .filter(i=>![32,33,56,59,61,62,65].includes(i)); // 段46/63忍者繩可達後載入（v22）；其餘排除無呼叫點段
  const sfx = (v,vol=1,x)=>AudioSys.playSfx(Array.isArray(v)?AudioSys.pick(v):v,vol,x);
  const MAXDMG={bazooka:50,homing:50,grenade:50,cluster:30,shotgun:25,uzi:5,minigun:5,
    firepunch:30,dragonball:30,dynamite:75,mine:75,airstrike:30,blowtorch:15,drill:15,kamikaze:50,
    banana:50,sheep:75}; // ccf2 0x189d5；香蕉eax=50（0x18d33）綿羊eax=75（0x18b3e跳入）
  // v20剩餘58格追查：舊「cheat stub 0x1e1d7」定案更正——0x1e1bf是調色盤淡入完成檢查
  // （[0x5e650]淡入階、[0x5e660]旗標，呼叫點0x14cf1），與武器無關。
  // 真閘門是彈藥欄位：蟲結構172B，迷你槍+0x12/香蕉+0x16/綿羊+0x1a（相對0x21cd00），
  // 選武器函式查彈藥>0才切替代武器（0x18d8c/0x18ca2/0x18b6d），面板槽亦依彈藥切換
  // （0x13775/0x137d1/0x1382d）。demo初始彈藥表0x5e5d0此三者為0，故正常流程選不到；
  // 開火分派與實體邏輯完整存在（香蕉state54->0x1818e、綿羊state62->0x1879b）。
  // 忍者繩/蹦極state64-66（0x40-42）開火分派無入口（0x17fc7：>0x3e落0x16f96），
  // 選武器函式0x18abf-0x18ef9亦無此二者（字串僅選項表0x50791/0x507a0、面板表0x51b55/0x51b2c），
  // 但附著（0x1c14e type=0x41、段46@0x1c17c）、擺盪（0x2c2a7）、繩長調整
  // （0x2c44a上鍵-0x400下限0x800、0x2c477下鍵+0x400上限0x12c00，即4..150px步2px/tick）、
  // 擺盪音段63（0x2c216速度>0x2000@0x2c23d）皆存在。v22依使用者要求以HTML5追加最小入口接上。
  const REMAINING_SPRITE={bananaHold:[900,915],bananaProj:[736,743],sheep:[860,871],
    ninjaBungee:[880,892],englishText:"全中文不接（PAUSED/DEMO改中文繪字）",stampMask:"挖洞遮罩非繪製（stampFlash閃光已接）",remaining:"僅英文圖與遮罩"}; // v23最後剩餘定案
  const FALLBACK_RULES={banana:{ammo:1,dmg:50,radius:45,wind:false,charge:true},
    sheep:{ammo:1,dmg:75,radius:45,wind:false,charge:false},
    ninja:{ammo:3,dmg:0,radius:0,wind:false,charge:false},
    bungee:{ammo:1,dmg:0,radius:0,wind:false,charge:false}}; // v22追加入口：忍者繩彈藥3（武器選項表證據）、蹦極1（HTML5追加）
  const ruleOf=id=>WEAPON_RULES[id]||FALLBACK_RULES[id];
  const dir30Of=(v)=>({x:Math.trunc(v.x*30),y:Math.trunc(v.y*30)}); // dir30量化 0x25fa1
  const unitToPx=u=>u/512*50.078;
  let canvas, ctx, hooks = {};
  let img = {}, waterFrames = [], lavaFrames = [];
  let mode = "setup"; // setup | menu | battle | over
  let theme = "snow";
  const THEME_INDEX={snow:1,mars:2,hell:3}; // 主題索引（0x10660跳表，v20/v22）
  const themeIndex=()=>THEME_INDEX[theme]??1;
  const splashSeg=()=>theme==="mars"?65:theme==="hell"?64:14; // 落水分派theme2->65/3->64/其他14（0x16fe8-0x1702f，v23）
  const playSplash=x=>{ if(AudioSys.playSplashForTheme) AudioSys.playSplashForTheme(themeIndex(),1,x); else AudioSys.playSfx(splashSeg(),1,x); }; // 段65火星落水engine呼叫（v23）
  const themeSong=()=>theme==="snow"?"wo-ice":theme==="hell"?"wo-hell":null; // 火星wo-mars未附檔不冒充（v23）
  let terrainCanvas, remapCanvas, mask; // mask Uint8Array 960x400
  let teams = [], worms = [], projectiles = [], entities = [], particles = [], floaters = [];
  let turnTeam = 0, turnIndex = [0, 0], active = null;
  let phase = "aim"; // aim | busy | retreat
  let turnTime = TURN_SEC, matchTime = MATCH_SEC, wind = 0, windDisp = 0;
  let options = {moveTime:60, roundsToWin:2, placing:'random', maxMines:8, roundTimeDisp:false, suddenDeath:true, tracking:true, banzai:false, replay:true};
  let roundWins=[0,0], roundNum=1, surrendered=[false,false], matchStartTs=0, shake=0, explosions=[], voiceFlags={}, deathTimer=0, introTimer=0;
  let weapon = "bazooka", fuse = 3, shotsLeft = 0;
  let charging = false, power = 0, mouseTarget = null, needTarget = false;
  let camX = 160, camTargetX = 160, camY = 0, camTargetY = 0, zoom = 1;
  let keys = {}, mouse = {x:0, y:0, wx:0, wy:0};
  const viewW = () => VIEW_W / zoom, viewH = () => VIEW_H / zoom;
  const clampCamX = v => clamp(v, 0, Math.max(0, WORLD_W - viewW()));
  const clampCamY = v => clamp(v, 0, Math.max(0, WORLD_H - viewH()));
  function centerCamOn(x, y) {
    camTargetX = clampCamX(x - viewW()/2);
    if (y !== undefined) camTargetY = clampCamY(y - viewH()/2);
  }
  let busyTimer = 0, bannerTimer = 0, lastTs = 0, started = false;
  let retreatTimer = 0, bounceHigh = true, nameMode = 0, paused = false; // 彈跳 MAX/MIN 二段
  let aiEnabled = false, suddenDeathOn = true, suddenDeathUsed = false, aiTimer = 0, aiPlan = null, remapTimer = 0, idleVoiceTimer = 8;
  let teamTypes=['human','human'], attract=false, gameTime=0, selectTimer=0, endGuard=false;
  let pendingSfx=[], replayRec=null, replayPlay=null, introMusicDone=false, chargeVoiceDone=false;
  let killCount=0, shotDeaths=0, lastHurt=null, lastAttacker=null, attackPose=null, elapsedTicks=0, drawForced=false, league=[{P:0,W:0,F:0,A:0,D:0},{P:0,W:0,F:0,A:0,D:0}], busyDelay=0, chargeTicks=0, camTickAcc=0, replayFlash=0;
  let uziCapTotal=0, aiMoving=false, aiElapsed=0; // AI整回合看門狗（v10）
  let nameModeTeam=0, delCooldown=0, pCooldown=0, pPaused=false, fKeyCooldown=0;
  let bannerQueue=[], turnElapsed=0, lockedReplay=true, leagueMode=true;
  let pendingShots=[], airStrikeTimer=-1, airStrikeData=null, currentMaxDmg=50;
  let dmgDealt=[0,0], bestShot={dmg:0,team:-1}, shotDmg=0, enemyVoiceSaid=false;
  let suddenActive=false, wormStats=[[],[]], matchStats=[], shotKills=0, lastFKey=null, fToggle=0, edgeScroll={x:0,y:0};
  let shakePhase=0, shakeAmp=0, airstrikeTurn=false, mineArmTimer=0, pendingKillFlag=false, prevActive=null;
  let lastWinner=-1, deathWorm=null, deathFlag=false, lastMainVictim=null, voiceDmgSelf=0, voiceDmgOther=0, matchAgg=null; // v9 C1語音/統計
  let zoomTarget=1, maskCache=null, girderMaskCache={};
  let uziFiring = false, uziTimer = 0, uziShots = 0, uziDmgCap = {}, drillEntity = null, matchEnding = false;
  let miniFiring=false, miniTimer=0, miniShots=0;
  let ammo = [{}, {}];

  const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
  const rand = (a,b) => a + Math.random() * (b - a);

  async function loadAssets() {
    const need = {
      logo1:"image/mars/logo1.png", logo2:"image/mars/logo2.png",
      logo3:"image/mars/logo3.png", wlogo:"image/mars/wlogo.png",
      layer2:"image/mars/layer2.png", layer3:"image/mars/layer3.png",
      back1:"image/hell/back1.png", back2:"image/hell/back2.png",
      l1h:"image/pics/l1h.png", l2h:"image/pics/l2h.png", l1s:"image/pics/l1s.png", // 雪地變體追加（v22/v23，缺檔不擋）
      worms:"image/mars/worms.png", icons:"image/mars/icons.png",
      kodata:"image/mars/kodata.png", scorb:"image/mars/scorb.png",
      scorbdat:"image/mars/scorbdat.png", font1:"image/mars/font1.png",
      font2:"image/mars/font2.png", frontfnt:"image/mars/frontfnt.png",
      waterSheet:"image/water_sheet.png", lavaSheet:"image/hell/lava_sheet.png",
    }; // v11 水/熔岩整表備援（逐幀缺檔時裁切，WATER/LAVA原檔）
    for (let i=0;i<12;i++) need["sc"+i] =
      "image/pics/sc" + "0123456789ab"[i] + ".png"; // SC0-SCB 展示圖
    await Promise.all(Object.entries(need).map(async ([k,p]) => {
      try { img[k] = await Assets.image(p); }
      catch (e) { if (["logo3","l1h","l2h","worms","icons"].includes(k)) throw e; }
    }));
    waterFrames = []; lavaFrames = [];
    const waveJobs = [];
    for (let l=0;l<5;l++){ waterFrames.push([]); lavaFrames.push([]);
      for (let f=0;f<8;f++){
        waveJobs.push(Assets.image(`image/water/layer${l}_frame${f}.png`)
          .then(im => waterFrames[l][f] = im));
        waveJobs.push(Assets.image(`image/hell/lava/layer${l}_frame${f}.png`)
          .then(im => lavaFrames[l][f] = im));
      } }
    await Promise.all(waveJobs);
    // v6 接上提取 data 對照檔（manifest/色盤/圖示表/SFX表/KODATA規則/sprite幀表）
    img._data = {};
    for (const [k,p] of Object.entries({manifest:"data/manifest.json",iconsWeapons:"data/icons_weapons.json",
      sfxSegments:"data/sfx_segments.json",referenceTables:"data/reference_tables.json",
      spriteFrames:"data/worms_sprite_frames.json",kodata:"data/kodata.json",
      waterFrames:"data/water_frames.json",lavaFrames:"data/lava_frames.json",
      snowRemap:"data/snow_coltab1_remap.palette.json",hellRemap:"data/hell_coltab1_remap.palette.json"}))
      // v11 接上對照檔並實際驅動：anim表/幀非空/KODATA條/水熔岩幀規格/COLTAB remap係數（0x5b38e/0x11910/0x10528）
      try { img._data[k] = await Assets.json(p); } catch(e) {}
    // v19盤點接線：sfx_segments reachable驅動戰鬥載入清單（原硬編碼排除表與json雙維護）
    const segList=(img._data.sfxSegments&&img._data.sfxSegments.segments)||[];
    const reach=segList.filter(x=>x.reachable).map(x=>x.index);
    img._data.sfxReachable=[...new Set([...(reach.length?reach:SFX_ALL),46,63,65])]; // 段65火星落水v23可達 // 段46/63忍者繩v22可達，舊json reachable未含亦載入
    img._data.sfxUnreached=segList.filter(x=>!x.reachable).map(x=>x.index);
    img._data.sfxNames={}; for(const x of segList) img._data.sfxNames[x.index]=x.name_zh;
    const sfxLoad=AudioSys.loadSfx(img._data.sfxReachable).catch(()=>{}); // 單次載入去重（D33）
    await Promise.race([sfxLoad, new Promise(r=>setTimeout(r,4000))]); // 逾時不擋，背景續載同一Promise
    // data對照檔實際使用（D68）：以sfx_segments驗證段清單、icons_weapons驗證武器表
    if (img._data.sfxSegments && img._data.sfxSegments.segments)
      img._data.sfxSegCount=img._data.sfxSegments.segments.length;
    if (img._data.iconsWeapons && img._data.iconsWeapons.weapons)
      img._data.iconWeaponCount=img._data.iconsWeapons.weapons.length;
    // v11: anim_table 67筆驅動 wormFrame/anchor；spriteFrames 非空表擋空格幀
    const at=img._data.referenceTables&&img._data.referenceTables.anim_table;
    if (at&&Array.isArray(at.data)&&at.data.length>=67) img._data.animTable=at.data;
    const sf=img._data.spriteFrames;
    if (sf&&Array.isArray(sf.frames)) img._data.spriteNonempty=new Set(sf.frames.filter(f=>f.nonempty).map(f=>f.index));
    if (img._data.kodata) img._data.kodataStrips=img._data.kodata.strips||4;
    img._data.waveSpec={water:img._data.waterFrames||null,lava:img._data.lavaFrames||null};
    // v19: manifest/reference/kodata/icons/sprite/wave/remap欄位由只登記改實際驅動
    const mf=img._data.manifest||{};
    img._data.keyFiles=mf.key_files||[];
    img._data.missingKey=img._data.keyFiles.filter(f=>f.endsWith(".png")&&!Object.values(img).some(v=>v&&v.src&&v.src.includes(f.split("/").pop())));
    img._data.legacyResources=(mf.resources_summary&&mf.resources_summary.legacy)||[];
    img._data.auditFailed=(mf.audit_summary&&mf.audit_summary.resources_failed)||0;
    img._data.sheetMap=mf.sheet_map||{};
    const rt=img._data.referenceTables||{};
    img._data.fontSpec=rt.fonts||{}; img._data.iconSpec=rt.icons||{};
    img._data.stampOffsets=(rt.stamp_masks&&rt.stamp_masks.left_offsets)||{};
    img._data.stampDig=(rt.stamp_masks&&rt.stamp_masks.dig_pixels)||{};
    img._data.iconMap={};
    for(const w of ((img._data.iconsWeapons||{}).weapons||[])) if(w.col!==null&&w.col!==undefined) img._data.iconMap[w.name]={col:w.col,row:w.row};
    const sf2=img._data.spriteFrames||{};
    img._data.spriteGeom={cols:sf2.cols||20,rows:sf2.rows||48,cell:(sf2.cell==="16x16"?16:16),nonempty:sf2.nonempty_count||868,animCovered:sf2.anim_covered||0};
    img._data.kodataSeg=(img._data.kodata&&img._data.kodata.segments)||{left_bar:[0,133],ko_badge:[133,22],right_bar:[155,133]};
    img._data.kodataStripH=(img._data.kodata&&img._data.kodata.strip_h)||14;
    for(const k of ["snowRemap","hellRemap"]) if(img._data[k]) img._data[k+"Info"]={changed:img._data[k].changed_colors,tail:img._data[k].tail_unchanged,distinct:img._data[k].distinct_colors,tint:(img._data[k].colors||[])[1]};
  }

  function solid(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || x >= WORLD_W || y < 0) return false;
    if (y >= TERRAIN_H) return false;
    return mask[y * WORLD_W + x] === 1;
  }
  function groundY(x, fromY) {
    for (let y = Math.max(0, Math.floor(fromY)); y < TERRAIN_H; y++)
      if (solid(x, y)) return y;
    return null;
  }

  async function start(themeName, teamDefs) {
    theme = themeName;
    let tab = null;
    const snowVariant = theme==="snow-variant" || theme==="l1s"; // 雪地變體地形選項（HTML5追加，v23）
    try { tab = await Assets.json(snowVariant ? "data/l1s.tab.json" : theme === "snow" ? "data/l1h.tab.json" : "data/l2h.tab.json"); }
    catch (e) { tab = null; } // tab缺失時由地形mask推表面，不擋開局（v9直接進入）
    const terrainImg = snowVariant ? (img.l1s||img.l1h) : theme === "snow" ? img.l1h : img.l2h; // 變體缺檔回退l1h不破圖（v23）
    if (snowVariant) theme="snow"; // 變體沿用雪地音樂/落水/摩擦（v23）
    if (!terrainImg) throw new Error("地形圖未載入");
    terrainCanvas = document.createElement("canvas");
    terrainCanvas.width = WORLD_W; terrainCanvas.height = TERRAIN_H;
    const tctx = terrainCanvas.getContext("2d", {willReadFrequently:true});
    tctx.drawImage(terrainImg, 0, 0);
    mask = new Uint8Array(WORLD_W * TERRAIN_H);
    try { const data = tctx.getImageData(0, 0, WORLD_W, TERRAIN_H).data;
      for (let i=0;i<mask.length;i++) mask[i] = data[i*4+3] > 40 ? 1 : 0; }
    catch(e) { // file://畫布污染：以tab表面高度建mask，不擋開局（v10）
      if (tab && tab.surface_y) for (let x=0;x<WORLD_W;x++) {
        const sy=tab.surface_y[x]; if (Number.isFinite(sy))
          for (let y=Math.max(0,Math.floor(sy));y<TERRAIN_H;y++) mask[y*WORLD_W+x]=1; } }
    img._data.tabInfo=tab?{columns:tab.columns,candidates:tab.spawn_candidates,min:tab.surface_min,max:tab.surface_max}:null; // v19 tab欄位驅動/稽核
    if (tab && tab.columns && tab.columns!==WORLD_W) tab=null;
    if (!tab || !tab.surface_y) { tab = {surface_y: []};
      for (let x=0;x<WORLD_W;x++) { let y=999;
        for (let yy=0;yy<TERRAIN_H;yy++) if (mask[yy*WORLD_W+x]) { y=yy; break; }
        tab.surface_y[x]=y; } }

    teams = teamDefs.map((t,i) => ({name:t.name, color: i===0 ? "#ff5a4e" : "#4ea8ff", energy:t.energy||100}));
    teamTypes = teamDefs.map(t=>t.type||'human');
    worms = []; projectiles = []; entities = []; particles = []; floaters = [];
    ammo = [{}, {}];
    for (const id of Object.keys(WEAPON_RULES))
      for (let t=0;t<2;t++) ammo[t][id] = WEAPON_RULES[id].ammo;
    for (const id of Object.keys(FALLBACK_RULES))
      for (let t=0;t<2;t++) if (ammo[t][id]===undefined) ammo[t][id]=FALLBACK_RULES[id].ammo; // v21開放彈藥1（HTML5追加）
    const placed = [];
    const sampleX = () => { // 抽樣器 0x23f6e：x=32+rand(896)，表面 y 32..334
      for (let k=0;k<100000;k++) { const x=32+Math.floor(Math.random()*897); // x含928、內部重抽（0x23f88，v16）
        const h=tab.surface_y[x]; if (h>=32 && h<=334) return {x,h}; }
      return null; };
    const boxFree = (x,y) => !placed.some(p=>Math.abs(p.x-x)<24 && Math.abs(p.y-y)<24); // 24x24 方框排斥 0x24241
    let teamsX=32; // TEAMS連續掃描游標（0x24433，v16）
    for (let t=0;t<2;t++) { for (let i=0;i<4;i++) {
      let x=100, y=100, ok=false;
      if (options.placing === 'teams') { // TEAMS放置0x2441c：連續掃描、x=命中+1、下一蟲+24
        for (let sx=teamsX; sx<928 && !ok; sx+=1) { const h=tab.surface_y[sx];
          if (h>=8 && h<=334) { x=sx+1; y=h; ok=true; teamsX=x+24; } }
      } else {
        for (let tries=0; tries<512 && !ok; tries++) {
          const smp = sampleX(); if (!smp) continue;
          const gy = groundY(smp.x, Math.max(0, smp.h-2));
          if (gy===null || !boxFree(smp.x, gy-2)) continue;
          x=smp.x; y=gy-2; ok=true;
        }
      }
      if (!ok) continue; // 512次失敗不放置（0x24365）
      placed.push({x,y});
      const hp0 = teamDefs[t].energy || WORM_HP;
      worms.push({team:t, name:teamDefs[t].worms[i], x, y, vx:0, vy:0, pending:0, walkCounter:0, savedBounce:true,
                  hp:hp0, alive:true, facing:-1, aimStep:0,
                  savedWeapon:'bazooka', savedFuse:3, turnDelay:0, crouch:0, idleT:0, deadT:0, stateAnim:null, tumble:false, dispHp:hp0,
                  grounded:true, fallFrom:null, anim:Math.random()*10, hurtT:0, roster:i, stats:{kills:0,taken:0,dealt:0,bestKills:0,turnsTaken:0,acted:false}});
    } teamsX+=104; } // 隊末間距（0x244aa，v16）
    // 開局預置地雷（預設8，0x244d6）
    for (let m=0;m<(options.maxMines||0);m++) {
      for (let tries=0;tries<512;tries++) { const smp=sampleX(); if(!smp) continue;
        const gy=groundY(smp.x, Math.max(0,smp.h-2));
        if (gy===null || !boxFree(smp.x,gy-2) || !solid(smp.x,gy-2)) continue; // 需solid(x,y)（0x244d6）
        if (entities.some(e=>e.type==='mine'&&Math.abs(e.x-smp.x)<24&&Math.abs(e.y-(gy-2))<24)) continue;
        placed.push({x:smp.x,y:gy-2});
        entities.push({type:'mine',x:smp.x,y:gy-2,vx:0,vy:0,fuse:Infinity,preset:true,armT:0,counter:0});
        break; }
    }
    zoom = 1; zoomTarget=1; camY = camTargetY = 0; dmgDealt=[0,0]; bestShot={dmg:0,team:-1}; lockedReplay=options.replay; pendingShots=[]; airStrikeTimer=-1; drawForced=false; killCount=0;
    turnTeam = Math.floor(Math.random()*2); turnIndex = [0, 0]; // 先手隨機rand(0,隊數-1)（0x12c93，A2-27）
    matchTime = attract ? (window.__attract280?280:120) : MATCH_SEC+5; // 本體維持10分+原版250tick寬限（0x20d43）
    matchEnding=false; suddenDeathUsed=false; suddenActive=false; paused=false; pPaused=false;
    drillEntity=null; uziFiring=false; miniFiring=false; endGuard=false; introMusicDone=false;
    replayRec=null; replayPlay=null; nameMode=0; nameModeTeam=0; delCooldown=0; pCooldown=0; fKeyCooldown=0;
    bannerQueue=[]; bannerTimer=0; keys={}; voiceFlags={}; enemyVoiceSaid=false; pendingSfx=[];
    shake=0; windDisp=0; aiMoving=false; aiPlan=null; aiTimer=0; charging=false; power=0;
    shotsLeft=0; needTarget=false; mouseTarget=null; lastFKey=null; fToggle=0; edgeScroll={x:0,y:0};
    matchStats=worms.map(w=>w.stats); shotKills=0; deathTimer=0; deathWorm=null; deathFlag=false; lastMainVictim=null; voiceDmgSelf=0; voiceDmgOther=0; idleVoiceTimer=8; ambientTimer=8;
    shakeAmp=0; shakePhase=0; airstrikeTurn=false; mineArmTimer=0; pendingKillFlag=false; prevActive=null;
    girderStep=4; busyDelay=0; busyTimer=0; retreatTimer=0; camX=camTargetX=0; attackPose=null; lastAttacker=null; lastHurt=null;
    mousePauseCam=0; chargeTicks=0; update._burstCounter=undefined; update._burstAcc=0; selectTimer=0; // 開局重置補齊（A3-16）
    explosions=[]; surrendered=[false,false]; matchStartTs=performance.now(); introTimer=(attract?99:549)/50; // attract intro99tick（0x13592）
    mode = "battle";
    if (attract) { const ts=themeSong(); if(ts) AudioSys.playMusic(ts); else AudioSys.stopMusic&&AudioSys.stopMusic(); } // 火星無音樂不冒充（v23）
    else { AudioSys.playMusic("wo-drums"); banner("地形產生完成"); } // 開局intro鼓聲（0x134dd），attract抑制訊息
    beginTurn(true);
  }

  function aliveWorms(t) { return worms.filter(w => w.alive && (t===undefined || w.team===t)); }
  const isAI = t => attract || teamTypes[t]!=='human' || (aiEnabled && t===1);
  function beginTurn(first=false) {
    if (prevActive && prevActive!==active) { prevActive.savedAim=prevActive.aimStep; prevActive.savedFuse=fuse; prevActive.savedBounce=bounceHigh; prevActive.savedWeapon=weapon; }
    pendingKillFlag=false; airstrikeTurn=false;
    settlePending(); pendingKillFlag=true; // 結算後即時死亡旗標（0x1d924）
    if (checkEnd()) return;
    if (!first) turnTeam = 1 - turnTeam;
    const list = aliveWorms(turnTeam);
    if (!list.length) { checkEnd(); return; }
    pendingShots=[]; airStrikeTimer=-1; airStrikeData=null; // 跨回合殘留trigger不生成（v10）
    uziFiring=false; miniFiring=false; drillEntity=null; aiElapsed=0;
    // 固定名冊順序輪替，跳過已死亡（原版行為對齊）
    for (let k=0;k<4;k++) {
      const cand = worms.find(w=>w.team===turnTeam && w.roster===(turnIndex[turnTeam]+k)%4);
      if (cand && cand.alive) { active = cand; turnIndex[turnTeam] = cand.roster+1; break; }
    }
    if (!active || !active.alive || active.team!==turnTeam) active = list[0]; // 名冊異常fallback（v10）
    turnTime = options.moveTime>=70 ? Infinity : (Number.isFinite(options.moveTime)&&options.moveTime>0 ? options.moveTime : 60);
    phase = "aim"; charging = false; power = 0;
    active._aiMoveCount=0; active.stats.turnsTaken++; active.stats.acted=true; shotKills=0;
    { const remap={minigun:"uzi",sheep:"mine",banana:"cluster"}; // 彈藥耗盡回退原武器（替代槽邏輯0x13775/0x137d1/0x1382d）
      let sw=(remap[active.savedWeapon] && !(ammo[turnTeam][active.savedWeapon]>0)) ? remap[active.savedWeapon] : active.savedWeapon;
      if (["homing","dynamite","mine","airstrike","teleport","kamikaze","prod","ninja","bungee"].includes(sw)) sw="bazooka";
      weapon = (sw && ammo[turnTeam][sw]>0) ? sw : "bazooka"; } // 保存武器remap/排除（0x175f1）
    prevActive=active;
    if (active.savedAim!==undefined) active.aimStep=active.savedAim; // 每蟲保存瞄準（推定）
    currentMaxDmg=MAXDMG[weapon]||50; turnElapsed=0; shotDmg=0;
    fuse = active.savedFuse || 3; bounceHigh = active.savedBounce!==false; selectTimer=0;
    shotsLeft = 0; needTarget = false; mouseTarget = null;
    wind = attract ? 0 : Math.floor(Math.random()*33)-16;
    if (wind>0 && windDisp<=0) windDisp=-1; else if (wind<0 && windDisp>=0) windDisp=0; // 符號snap，顯示值跨回合保留（0x11dd6）
    remapTimer = first ? introTimer : 0; // 重映射只在比賽開始 intro（v4 C65）
    remapCanvas = document.createElement("canvas");
    remapCanvas.width = WORLD_W; remapCanvas.height = TERRAIN_H;
    const rctx = remapCanvas.getContext("2d");
    { const pal=img._data&&(theme==="hell"?img._data.hellRemap:img._data.snowRemap);
      const c=pal&&pal.coefficients; // COLTAB1 remap係數 gray=(2R+5G+B)/8, c/256（0x10528，v11接data）
      rctx.filter = c&&c.length===3
        ? `grayscale(0.9) sepia(0.6) saturate(${Math.max(.2,c[0]/160)}) brightness(${Math.max(.5,c[2]/256)})`
        : (theme==="hell" ? "grayscale(0.85) sepia(0.7) hue-rotate(-25deg) saturate(1.6)"
                          : "grayscale(0.85) sepia(0.5) hue-rotate(150deg) saturate(1.3)"); }
    rctx.drawImage(terrainCanvas, 0, 0);
    aiTimer = 0; aiPlan = null; active.idleT = 0; shotDeaths=0; active.aimTick=0; active._gCool=0; active.turnDelay=0; active.crouch=0; active.fireAnim=0; busyDelay=0; // 回合重置補齊（A3-16/A3-14）
    if (isAI(turnTeam)) keys = {}; // AI接手清鍵（0x2da39）
    camTargetX=clampCamX(active.x-160); camTargetY=clampCamY(active.y-112); // 回合置中偏移x-160,y-112（0x170f3）
    if (first && !attract) banner(STR.getEm); // 段61非回合開始（v4 C23）
    if (isAI(turnTeam) && !attract) banner(STR.aiTurn);
    if (active) fx("star",active.x,active.y-18,{life:0.4,size:20}); // 回合開始作用蟲星芒裝飾（v18）
    pushHud();
  }
  function banner(text) { // 訊息佇列4槽（0x1131d）；attract抑制（GENERATED LANDSCAPE例外0x188ec）
    if (attract && text && !text.startsWith("地形")) return;
    if (!text) { bannerQueue=[]; if (hooks.onBanner) hooks.onBanner(""); bannerTimer=0; return; }
    if (bannerQueue.length<4) bannerQueue.push(text);
    if (bannerTimer<=0) { if (hooks.onBanner) { try { hooks.onBanner(bannerQueue.shift()); } catch(e) { bannerQueue.shift(); } } bannerTimer=1.6; } } // hook例外不卡訊息佇列（v10）
  function teamScore(t) { // 評分 0x23122：SD開存活數主導，關總血參與
    if (surrendered[t]) return -1;
    return aliveWorms(t).reduce((s,w)=>s+(options.suddenDeath?0x10000:(w.hp+2000)*256),0);
  }
  function checkEnd() {
    if (endGuard) return true;
    if (!teams.length || !worms.length) return false; // 開局前呼叫不炸流程（v10）
    const a = surrendered[0]?0:aliveWorms(0).length, b = surrendered[1]?0:aliveWorms(1).length;
    if (a && b && matchTime > 0) return false;
    endGuard = true; mode = "over";
    const sa=teamScore(0), sb=teamScore(1);
    let winner = drawForced ? -1 : (sa>sb?0:sb>sa?1:-1); lastWinner=winner; // 判和即和局（0x21348）
    if (winner>=0) roundWins[winner]++;
    const matchWin = winner>=0 && roundWins[winner]>=options.roundsToWin;
    if (!matchAgg) matchAgg=[0,1].map(()=>[0,1,2,3].map(()=>({kills:0,taken:0,dealt:0,bestKills:0,turnsTaken:0,acted:false,deaths:0})));
    for (const w of worms) { const a=matchAgg[w.team][w.roster]; // 每局併入match累計器（C13）
      a.kills+=w.stats.kills; a.taken+=w.stats.taken; a.dealt+=w.stats.dealt;
      a.bestKills=Math.max(a.bestKills,w.stats.bestKills); a.turnsTaken+=w.stats.turnsTaken;
      a.acted=a.acted||w.stats.acted; if (!w.alive) a.deaths++; }
    if (matchWin && !attract && leagueMode) { // 聯賽統計（0x232b5）：A=對敵傷害、D=承受傷害
      for (let t=0;t<2;t++) { league[t].P++; if (t===winner) league[t].W++; else league[t].F++;
        league[t].A += matchAgg[t].reduce((s,a)=>s+a.dealt,0);
        league[t].D += matchAgg[t].reduce((s,a)=>s+a.taken,0); } } // 整場累計（C13）
    if (matchWin && !attract && leagueMode) { // 每蟲長期統計，非FRIENDLY/attract才累計（0x217dd）
      for (let t=0;t<2;t++) for (let r=0;r<4;r++) { const a=matchAgg[t][r];
        if (!wormStats[t]) wormStats[t]=[];
        const st=wormStats[t][r]||(wormStats[t][r]={kills:0,deaths:0,turns:0});
        st.kills+=a.kills; st.turns+=a.turnsTaken; st.deaths+=a.deaths;
      } } // 整場累計（C13）
    const elapsed = Math.round(elapsedTicks/50); // tick累計（0x5e8d4）
    let title, text;
    if (winner<0) { title = STR.draw; text = `${STR.matchEnd} 勝場 ${roundWins[0]}：${roundWins[1]}・已用時間 ${Math.floor(elapsed/60)}:${String(elapsed%60).padStart(2,'0')}`; }
    else { title = (matchWin?STR.win(teams[winner].name):teams[winner].name+" 贏得本回合！");
      text = `勝場 ${roundWins[0]}：${roundWins[1]}（先贏 ${options.roundsToWin} 局）・已用時間 ${Math.floor(elapsed/60)}:${String(elapsed%60).padStart(2,'0')}`; }
    { // MATCH STATISTICS四獎項（0x21718-0x21857），同分後者勝、未行動不納入
      const cand=worms.filter(w=>matchAgg[w.team][w.roster].acted).map(w=>({name:w.name,alive:w.alive,stats:matchAgg[w.team][w.roster]})); // 獎項整場統計（C13）
      const pick=(keyFn,better,init)=>{ let best=null,bk=init;
        for (const w of cand) { const k=keyFn(w.stats,w); if (better(k,bk)) { bk=k; best=w; } }
        return {w:best,k:bk}; };
      const wotm=pick(st=>((st.dealt-st.taken)<<16)+st.dealt,(k,b)=>k>=b,0);
      const useless=pick((st,w)=>(st.dealt<<8)|(w.alive?0:1),(k,b)=>k<=b,0x7fffffff);
      const best=pick(st=>(st.bestKills<<16)+st.dealt,(k,b)=>k>=b,0);
      const violent=pick(st=>(st.kills<<16)+st.dealt,(k,b)=>k>=b,0);
      const line=(label,r,val)=>r.w&&r.k!==0&&r.k!==0x7fffffff?`・${label} ${r.w.name}（${val(r.w.stats)}）`:"";
      text += `・比賽統計：紅隊傷害 ${matchAgg[0].reduce((s,a)=>s+a.dealt,0)}／藍隊傷害 ${matchAgg[1].reduce((s,a)=>s+a.dealt,0)}` +
        line("全場最佳蟲蟲",wotm,st=>st.dealt-st.taken) +
        line("最佳一擊",best,st=>st.bestKills) +
        line("最暴力",violent,st=>st.kills) +
        line("最沒用",useless,st=>st.dealt);
    }
    AudioSys.stopMusic();
    if (hooks.onOver) { try { hooks.onOver(title, text, {winner, matchWin, roundWins:[...roundWins]}); } catch(e) {} } // 結算hook例外不凍結（v10）
    return true;
  }

  // 圖章遮罩逐像素（0x29a94）：遮罩byte!=0x80才挖；sheet座標（v7 D44定案）
  const STAMPS={61:[256,573],41:[200,545],25:[168,545],21:[144,545],9:[128,545]};
  function sheetAlpha() { if (maskCache || !img.worms) return maskCache;
    try { const c=document.createElement("canvas"); c.width=320; c.height=768;
      const g=c.getContext("2d",{willReadFrequently:true}); g.drawImage(img.worms,0,0);
      maskCache=g.getImageData(0,0,320,768).data; } catch(e) { maskCache=null; } // 畫布污染退回幾何圖章（v10）
    return maskCache; }
  function carveMaskAt(left, top, size) { // 左上角定位，逐像素挖除
    const data=sheetAlpha(); const src=(img._data&&img._data.referenceTables&&img._data.referenceTables.stamp_masks&&img._data.referenceTables.stamp_masks.stamps[size])||STAMPS[size]; // reference_tables圖章座標驅動（0x29a94 v11）
    const x0=Math.max(0,Math.floor(left)), y0=Math.max(0,Math.floor(top));
    const x1=Math.min(WORLD_W,Math.floor(left)+size), y1=Math.min(TERRAIN_H,Math.floor(top)+size);
    if (x1<=x0||y1<=y0) return;
    const tctx=terrainCanvas.getContext("2d");
    let imgd=null; try { imgd=tctx.getImageData(x0,y0,x1-x0,y1-y0); } catch(e) {} // 污染時只挖mask（v10）
    for (let yy=y0;yy<y1;yy++) for (let xx=x0;xx<x1;xx++) {
      const mx=xx-Math.floor(left), my=yy-Math.floor(top);
      const dig = (data&&src) ? data[((src[1]+my)*320+(src[0]+mx))*4+3]>0
        : Math.pow(Math.abs((mx-size/2)/(size/2)),3)+Math.pow(Math.abs((my-size/2)/(size/2)),3)<=1;
      if (dig) { mask[yy*WORLD_W+xx]=0; if (imgd) imgd.data[((yy-y0)*(x1-x0)+(xx-x0))*4+3]=0; } }
    if (imgd) tctx.putImageData(imgd,x0,y0); }
  function carveStamp(x, y, w, h) { // 非爆炸圖章（鑽/拳/神風）：矩形逐像素挖除
    const x0=Math.max(0,Math.floor(x-w/2)), y0=Math.max(0,Math.floor(y-h/2));
    const x1=Math.min(WORLD_W,Math.ceil(x+w/2)), y1=Math.min(TERRAIN_H,Math.ceil(y+h/2));
    if (x1<=x0||y1<=y0) return;
    const tctx=terrainCanvas.getContext("2d");
    let imgd=null; try { imgd=tctx.getImageData(x0,y0,x1-x0,y1-y0); } catch(e) {}
    for (let yy=y0;yy<y1;yy++) for (let xx=x0;xx<x1;xx++) {
      mask[yy*WORLD_W+xx]=0; if (imgd) imgd.data[((yy-y0)*(x1-x0)+(xx-x0))*4+3]=0; }
    if (imgd) tctx.putImageData(imgd,x0,y0); }
  function sampleTerrainColor(x,y,fallback="#c8b088") { // 地形採樣色（0x29b99，v18碎片共用）
    try { const px=terrainCanvas.getContext("2d").getImageData(clamp(Math.floor(x),0,959),clamp(Math.floor(y),0,399),1,1).data;
      if (px[3]>40) return `rgb(${px[0]},${px[1]},${px[2]})`; } catch(e) {}
    return fallback; }
  function spawnDebris(x,y,n=8) { // 碎片實體（0x298ad）顏色採樣地形（0x29b99，v18）
    const dc=sampleTerrainColor(x,Math.min(399,y+4));
    for (let i=0;i<n;i++) particles.push({debris:true,x:x+rand(-6,6),y:y-4,
      vx:rand(-120,120),vy:rand(-220,-60),life:rand(.6,1.2),color:i%3?dc:"#fff3a0",r:1.6,bounces:0,phys:true});
  }
  function fx(kind,x,y,opts={}) { // v15戰鬥素材粒子：星芒/水花/火焰/瞬移星/圖章閃光（sheet原圖裁切）
    particles.push({fx:kind,x,y,vx:opts.vx||0,vy:opts.vy||0,life:opts.life||0.4,
      maxLife:opts.life||0.4,age:0,size:opts.size||16,dir:opts.dir||1}); }
  function explode(x, y, radius, maxDmg, opts={}) {
    if (![x,y,radius,maxDmg].every(Number.isFinite) || radius<=0 || maxDmg<0) return; // NaN爆炸不污染pending/hp（v10）
    if (options.banzai) radius = Math.min(90, Math.trunc(radius*3/2)); // BANZAI 0x25b40
    const ey0=y+(opts.oy||0), ex0=x+(opts.ox||0); // 實體座標判定（0x25ac7）
    if (ey0 >= 382 || ey0 <= -32) { // 出界特殊路徑（0x25ad0）
      if (ey0 > 0 && ex0 <= 960) return; // 下方出界x<=960靜默、不查x>=0（0x25c17，v16更正A3-23）
      shakeAmp += 0x200; if (!opts.quiet) sfx(SFX.explosion, 0x40/255, x); return; }
    // 延遲結算：傷害+2tick、挖洞+5tick、上限8滿槽丟棄新爆炸（0x25b17）
    if (explosions.length >= 8) return;
    explosions.push({x,y,radius,maxDmg,age:0,opts});
    shakeAmp += radius>40?0xe00:radius>=32?0xa00:0x400; // 震幅單位累加無cap（0x25bd8）
    if (!opts.quiet) { // 爆炸段55：半徑>40雙播、<=40音量3r+32（v4 C25）
      if (radius>40) { sfx(SFX.explosion,1,x-160); sfx(SFX.explosion,1,x+160); }
      else sfx(SFX.explosion,(radius*3+32)/255,x); // ebx=3r+32（0x25bbb）
    }
    particles.push({boom:true,ex:x+(opts.ox||0),ey:y+(opts.oy||0),x,y,r:radius,life:0.2,maxLife:0.2,frame:0,age:0});
  }
  function settleExplosion(ex) {
    const {x,y,radius,maxDmg,opts}=ex;
    const exX=x+(opts.ox||0), exY=y+(opts.oy||0); // 實體座標
    // 結算順序：碎片→地雷→炸藥→蟲傷害（0x2a4c1）
    const exempt = options.banzai ? [34,84] : [23,56];
    if (!exempt.includes(radius) && !airstrikeTurn) { // 碎片擊飛集束/空襲彈（0x298ad），空襲回合抑制
      for (const q of projectiles) if (["clusterlet","airbomb"].includes(q.type)) {
        const dx=q.x-(exX+Math.trunc(radius/2)), dy=q.y-(exY+Math.trunc(radius/2));
        if (dx*dx+dy*dy<radius*radius) {
          q.vx=Math.sign(dx||1)*1.565*(radius-Math.abs(dx));
          q.vy=-0.782*(radius-Math.abs(dy)); q.y-=1; } } }
    for (const e of entities) {
      const d=Math.hypot(e.x-exX,e.y-exY);
      { const mdx=e.x-(exX+Math.trunc(radius/2)), mdy=e.y-(exY+Math.trunc(radius/2));
        if (e.type==="mine" && mdx*mdx+mdy*mdy<radius*radius) { // 地雷擊飛中心+係數3.13（0x29790）
          const dist=Math.max(Math.abs(mdx),Math.abs(mdy));
          const scale=Math.trunc((radius*radius-(mdx*mdx+mdy*mdy))*50/(radius*radius));
          if (dist===0) { e.vx=0; e.vy=-scale*3.13; }
          else { e.vx=mdx*scale/dist*3.13; e.vy=mdy*scale/dist*3.13; }
          e.y-=1; } }
      { const Rp=Math.trunc(12*radius/10), ccx=exX+Math.trunc(Rp/2), ccy=exY+Math.trunc(Rp/2);
        const cdx=Math.trunc(e.x-ccx), cdy=Math.trunc(e.y-ccy);
        if (e.type==="dynamite" && cdx*cdx+cdy*cdy<Rp*Rp && !e.dead) { // 連鎖R'=12R/10中心+R'/2整數d2（0x299a5，v16）
          e.dead=true; explode(e.x,e.y,45,50,{push:0,ox:-24,oy:-24}); } } // 連鎖45/50 push0（0x29a68）
    }
    // 傷害中心（0x28cd8）：cx=實體x+(r>50?(r/2)*7/10:r/2)，cy=實體y+r/2+6+push
    const cx=exX+(radius>50?7*Math.trunc(radius/2)/10:Math.trunc(radius/2)), cy=exY+Math.trunc(radius/2)+6+(opts.push||0); // cx保留subpx（0x28cff，v16）
    let nearSame=false, nearEnemy=false; const victims=[];
    for (const w of worms) {
      if (!w.alive) continue;
      if (entities.some(e=>(e.type==="ninja"||e.type==="bungee")&&e.worm===w&&!e.dead)) { w.anim+=dt; continue; } // 繩索物理由實體驅動（v22）
      const dx=Math.trunc(w.x-cx), dy=Math.trunc(w.y-cy), d2=dx*dx+dy*dy; // 整數px（0x28db2，v16）
      if (d2 < radius*radius) {
        let dmgF = Math.trunc(maxDmg*Math.trunc((radius*radius-d2)*235/256)/(radius*radius));
        if (dmgF >= Math.trunc(maxDmg*3/4)) dmgF += Math.trunc(maxDmg/10);
        const dmg = clamp(dmgF||1, 1, maxDmg);
        damage(w, dmg);
        let dist = Math.max(Math.abs(dx),Math.abs(dy)); // 切比雪夫 0x28150
        let ddx=dx, ddy=dy;
        if (dist===0) { dist=1; ddy=-1; } // dist0特例（0x28eda）
        w.vx += dmg*ddx*3.1299/dist; // 擊退係數32單位（0x28cd8，v16）
        { const inc=dmg*ddy*3.1299/dist;
          const incU=(Math.trunc(inc/50.078*512)|1); // trunc非round（v16）
          w.vy = Math.trunc(w.vy/50.078*512/2)/512*50.078 + incU/512*50.078; }
        w.facing = w.vx>0?1:-1; // vx<=0朝左
        if (!w.tumble) sfx(SFX.tumble[Math.floor(Math.random()*3)],1,w.x); // 擊飛開始翻滾段6/7/8（0x29003，C1-11）
        w.tumble = true;
        if (!solid(w.x,w.y-4)) w.y -= 1; // 防卡查上方（0x28ff1）
        w.grounded=false;
        victims.push({w, capped:Math.min(dmg,w.hp)}); // 封頂傷害主受害蟲模型（0x28eaf，C1-04）
      } else if (d2 >= radius*radius && d2 < (radius+16)*(radius+16)) { // 近鄰彙總含等號圈（A3-23）
        if (w.team===turnTeam) nearSame=true; else nearEnemy=true; }
    }
    if (victims.length) { // 只看主受害蟲（封頂傷害最大，0x1d503，C1-04）
      let main=victims[0]; for (const v of victims) if (v.capped>main.capped) main=v;
      for (const v of victims) { if (v.w===active) voiceDmgSelf+=v.capped; else voiceDmgOther+=v.capped; } // 段15門檻（0x1d5e4，C1-03）
      const mw=main.w;
      if (mw===active) voiceFlags.self=true;
      else if (mw.team===turnTeam) voiceFlags.same=true;
      else { if (!enemyVoiceSaid) voiceFlags.firstEnemy=true; // 段60（0x1d503）
        if (Math.random()<0.5) voiceFlags.enemy=true; // enemy 50%（0x1d56c）
        if (main.capped===currentMaxDmg) voiceFlags.samePose=true; } // 段9傷害=maxDmg（0x1d590）
      if (main.capped>Math.trunc(currentMaxDmg*3/4)) voiceFlags.big=true; // 段54門檻推定（參數待證據，C1-05）
      if (lastMainVictim===mw && Math.random()<0.5) voiceFlags.again=true; // 段39主受害蟲相同50%（0x1d5a8）
      lastMainVictim=mw;
      if (active && active._hurtBy===mw) { voiceFlags.revenge=true; active._hurtBy=null; } // 段0消耗（0x2917a）
    } else if ((nearSame||nearEnemy) && Math.floor(Math.random()*4)===0) { // 無人受傷才近鄰、兩旗標並存（0x29156，C1-06）
      if (nearSame) voiceFlags.nearSame=true;
      if (nearEnemy) voiceFlags.nearEnemy=true; }
  }
  function carveExplosion(ex) {
    const {x,y,radius,opts}=ex;
    const stamp = radius>=50?61:radius>=32?41:25; // 三級圖章（0x2a50c）
    const exX=x+(opts.ox||0), exY=y+(opts.oy||0);
    // 地形採樣色（0x29b99）：沿垂直每2px取色，跳過透明與重複，最多4色
    const cols=[]; const tctx=terrainCanvas.getContext("2d");
    const sampX=exX+(stamp===61?32:stamp===41?24:12), sampLen=stamp===61?61:stamp===41?47:21;
    try { for (let k=0; 2*k<sampLen && cols.length<4; k++) { // 採樣0x29b99：(x,y+2k)向下、跳透明與連續重複（A1-24）
      const px=tctx.getImageData(clamp(Math.floor(sampX),0,959),clamp(Math.floor(exY+2*k),0,399),1,1).data;
      if (px[3]>40) { const c=`rgb(${px[0]},${px[1]},${px[2]})`; if (cols[cols.length-1]!==c) cols.push(c); } } } catch(e){}
    while (cols.length<4) cols.push(["#8a8a8a","#a0a0a0","#b8b8b8","#d0d0d0"][cols.length]); // 預設索引0x41-44近似
    const off=(img._data&&img._data.stampOffsets&&img._data.stampOffsets[String(stamp)])||(stamp===61?[-4,-4]:stamp===41?[-2,6]:[-2,10]); // 圖章偏移reference_tables驅動（0x2a1b3/0x2a297/0x2a376，v19）
    carveMaskAt(exX+off[0], exY+off[1], stamp); fx("stampFlash",exX,exY,{life:0.15,size:stamp}); fx("star",exX+stamp/2,exY+stamp/2,{life:0.3,size:stamp}); // 爆炸挖洞stamp閃光+星芒裝飾（0x29a94，v17/v18）
    const gx=exX+(stamp===61?32:stamp===41?24:12), gy=exY+32; // 粒子生成點entity偏移
    const n = stamp===25?32:64;
    const irand=(a,b)=>Math.floor(rand(a,b+1));
    for (let i=0;i<n;i++) particles.push({x:gx,y:gy,vx:unitToPx(irand(-1024,1024)),vy:unitToPx(irand(-1536,-512)),
      life:999,color:cols[irand(0,3)],r:1,bounces:0,phys:true,pixel:true}); // 整數單位rand+rand選色（A1-23/25）
    spawnDebris(gx,gy,stamp===61?10:6); // 爆炸碎片圖採樣色（0x298ad/0x29b99，v18）
    const nb = stamp===61?16:stamp===41?12:8;
    for (let i=0;i<nb;i++) particles.push({x:gx,y:gy,vx:unitToPx(irand(-1024,1024)),vy:unitToPx(irand(-1536,-512)),
      life:32/50,ageTicks:0,color:cols[irand(0,3)],r:1,bounces:0,phys:true,typeB:true}); // typeB壽命32tick（A1-22）
  }
  function damage(w, dmg) { // pending累加，結算才扣血（0x1d1e0/0x1d924）
    if (!w || !w.alive || !Number.isFinite(dmg) || dmg <= 0) return;
    dmg = Math.min(999, Math.round(dmg));
    lastHurt=w; if (active && w!==active) w._hurtBy=active; // 上次傷該蟲者（ccf6，C1-04）
    w.pending = (w.pending||0) + dmg; w.hurtT = 88/50; // state14全段560-581 dur88tick（0x5b38e，v12）
    w.stats.taken+=dmg;
    if (active && w.team!==active.team) active.stats.dealt+=dmg; // 自傷/同隊不計dealt（0x229de）
    if (active && w.team!==active.team) { dmgDealt[turnTeam]+=dmg; shotDmg+=dmg; if (shotDmg>bestShot.dmg) bestShot={dmg:shotDmg,team:turnTeam}; } // 只計敵隊（A3-22）
    if (w===active) { // 自傷中斷鑽/連射/霰彈第二槍（0x29063）
      if (drillEntity) { drillEntity.dead=true; drillEntity=null; }
      uziFiring=false; miniFiring=false; shotsLeft=0;
      if (phase==="firing" || phase==="drilling") { phase="busy"; busyTimer=0; } // 中斷連射/鑽頭必離開phase（v10卡住）
      entities=entities.filter(e=>!(e.type==='kamikaze'&&e.worm===w)); } // 自傷取消神風（0x29063）
    floaters.push({x:w.x, y:w.y-24, text:"-"+dmg, life:1.2, color:"#ffd75e"}); pushHud();
    if (pendingKillFlag && w.pending>=w.hp) { w.hp=0; w.pending=0; kill(w,"hp"); }
  }
  function settlePending() {
    for (const w of worms) {
      if (!w.alive || !w.pending) continue;
      if (!Number.isFinite(w.pending)) w.pending=0;
      if (!Number.isFinite(w.hp)) w.hp=0;
      const shown=Math.min(w.pending,w.hp); w.hp -= shown; w.pending = 0; // 過量封頂原hp
      if (w.hp <= 0) { w.hp = 0; kill(w, "hp"); }
    }
    pushHud();
  }
  function kill(w, cause) {
    if (!w || !w.alive) return;
    w.alive = false; killCount++; shotDeaths++;
    if (w===active) { charging=false; power=0; uziFiring=false; miniFiring=false; shotsLeft=0;
      if (["aim","retreat","firing","drilling","busy2"].includes(phase)) { phase="busy"; busyTimer=0; } } // active死亡必進busy結算（v10卡住）
    if (active && w.team!==active.team && w!==active) { active.stats.kills++; shotKills++;
      if (shotKills>active.stats.bestKills) active.stats.bestKills=shotKills; }
    if (cause === "water" || cause === "out") deathFlag=true; // 死亡旗標連動清除（0x16fab，C1-03/18）
    if (cause === "water") { playSplash(w.x); // 火星段65/地獄64/雪地14（0x16ffb，v23）
      voiceFlags.water=true; if (worms.indexOf(w)%4===0) voiceFlags.drown=true; // 兩旗標並存（0x17034/0x1703e，C1-18）
      banner(theme==="hell" ? STR.burned(w.name) : STR.drowned(w.name)); fx(theme==="hell"?"lavaFx":"splash",w.x,382,{life:0.64,size:32}); spawnDebris(w.x,380,4); } // 落水水花+碎片（v15/v18）
    else if (cause === "out") { sfx(SFX.outFall,1,w.x); voiceFlags.water=true;
      if (worms.indexOf(w)%4===0) voiceFlags.drown=true; banner(STR.blownOut(w.name)); } // 段42帶座標（C1-18）
    else if (cause === "kamikaze") { banner(STR.died(w.name)); } // 神風已爆炸，不再自爆
    else { banner(STR.died(w.name)); deathTimer=48/50; deathWorm=w; deathFlag=true; // 48tick自死亡動畫開始（0x1dbee，C1-01）
      entities.push({type:"deathanim", x:w.x, y:w.y, t:2.0, worm:w}); } // 死亡220-244、25幀x4tick=2.0秒（0x5b47e）
  }

  const AIMABLE = ["bazooka","homing","grenade","cluster","banana","shotgun","uzi","minigun","blowtorch","airstrike","ninja","bungee"]; // 忍者繩/蹦極瞄準（v22追加入口） // 香蕉state0x36在瞄準白名單（0x19a57，v20） // 白名單含0x38空襲（0x19a5d，v16）
  function aimVector(w) {
    w = w || active;
    let step = w.aimStep||0;
    if (weapon==="blowtorch") step = step>16?32:step<-16?-32:0; // 三方向量化（0x25f55）
    const a = -step*2*Math.PI/256;
    return {x: Math.cos(a) * w.facing, y: Math.sin(a)};
  }
  function fire(power01) {
    const rule = ruleOf(weapon);
    if (!rule || !active || !active.alive || mode!=="battle") return false; // 死蟲/未知武器不開火（v10）
    if (!Number.isFinite(power01)) power01=0;
    power01=clamp(power01,0,1);
    if (!(ammo[turnTeam][weapon] > 0)) return false; // undefined/NaN彈藥視為無彈（v10）
    if (pendingShots.length) return false; // trigger未生成前不疊第二發（單槽0x276ac，v10）
    // 單槽語意：主投射物共用slot0（0x276ac）、第二陣列共用（0x2614b）、烏茲8槽（0x27b5e）
    if (["bazooka","homing","shotgun","dragonball"].includes(weapon) &&
        (projectiles.some(p=>["bazooka","homing","shotgun","dragonball"].includes(p.type)) ||
         pendingShots.some(q=>["bazooka","homing"].includes(q.type)))) return false;
    if (["grenade","cluster","banana","dynamite"].includes(weapon) &&
        (projectiles.some(p=>["grenade","cluster","banana"].includes(p.type)) ||
         pendingShots.some(q=>["grenade","cluster"].includes(q.type)) ||
         entities.some(e=>e.type==="dynamite"&&!e.dead))) return false;
    if (["uzi","minigun"].includes(weapon) &&
        projectiles.filter(p=>["uzi","minigun"].includes(p.type)).length>=8) return false;
    active.savedWeapon = weapon; active.savedFuse = fuse; active.savedBounce = bounceHigh;
    attackPose = weapon; lastAttacker = active; if (!replayRec) shotDeaths = 0;
    if (lockedReplay && options.replay && !attract && !replayRec && ["bazooka","homing","grenade","shotgun","dynamite","mine","airstrike","kamikaze","firepunch","dragonball","blowtorch","drill","prod","girder"] /*錄製14呼叫點0x16e21 A2-28*/.includes(weapon))
      replayRec = {weapon, frames:[], t:0, deaths0:killCount, recAcc:0,
        startMask:mask.slice(), startTerrain:(()=>{const c=document.createElement("canvas");
          c.width=WORLD_W;c.height=TERRAIN_H;c.getContext("2d").drawImage(terrainCanvas,0,0);return c;})()}; // 快照+地形備份（0x10010）
    const v = aimVector(); const d30 = dir30Of(v);
    const isGren = ["grenade","cluster","banana"].includes(weapon); // 香蕉生成點同手榴彈（v20）
    const sx = isGren ? active.x+active.facing*6 : active.x+(active.facing>0?3:-5)+d30.x*0.2;
    const sy = isGren ? active.y-12 : active.y-5+d30.y*0.2; // 生成點dir30偏移每單位0.2px（0x276ac）
    const powerVal = Math.round(16 + power01*136); // power整數16..152（0x1a632）
    const velQ = {x: unitToPx(Math.trunc(((powerVal-15)*d30.x*349)/256)),
                  y: unitToPx(Math.trunc(((powerVal-15)*d30.y*349)/256))}; // trunc速度（0x277c0）
    currentMaxDmg = MAXDMG[weapon]||currentMaxDmg; // ccf2欄位（0x189d5）
    active.savedAim = active.aimStep;
    const spend = () => { if (ammo[turnTeam][weapon] !== Infinity) ammo[turnTeam][weapon]--; };
    active.fireAnim = weapon==="uzi"?84/50:weapon==="minigun"?72/50:weapon==="teleport"?0:({grenade:15,cluster:15,shotgun:15,kamikaze:31,firepunch:7,dragonball:12,prod:11,blowtorch:11,drill:15}[weapon]||7)*4/50; // 連射計數84/72、瞬移幀由實體驅動（0x1831d/0x19dd6，v16） // 段長=end-start（0x5b38e，v12） // step=4每幀4tick（0x5b38e）
    active.fireAnimTotal = active.fireAnim;
    switch (weapon) {
      case "bazooka": case "grenade": case "cluster": case "banana": case "homing": { // 香蕉開火分派state54->type55（0x17ffc/0x1818e，v20）
        spend();
        const w0=weapon, fuse0=fuse, target0=mouseTarget, owner0=active;
        const trig = (isGren||w0==="banana") ? 48 : w0==="homing" ? 12 : 4; // 香蕉trigger同手榴彈48（待證據，v20） // trigger tick：baz4/homing12/gren48（0x1bc1b，A2-05/06）
        pendingShots.push({t:trig/50, type:w0, fn:()=>{ // 生成移至trigger幀
          if (w0==="bazooka"||w0==="homing") { sfx(SFX.launch,1,sx); fx("star",sx,sy,{life:0.24}); particles.push({typeB:true,x:sx,y:sy,vx:0,vy:-20,life:32/50,ageTicks:0,color:"#aaa",r:1,bounces:0,phys:true}); } // 發射星芒+冒煙（v15）
          const rb=w0==="homing"?0.5:2/3; // 生成速度回退偏移（0x27814/0x278de）
          projectiles.push({type:w0, x:sx-(["grenade","cluster","banana"].includes(w0)?0:velQ.x*rb/50.078), y:sy-(w0==="homing"?2:0)-(["grenade","cluster","banana"].includes(w0)?0:velQ.y*rb/50.078), vx:velQ.x, vy:velQ.y, age:w0==="homing"?1:0,
            fuse: (["grenade","cluster","banana"].includes(w0)) ? fuse0 : null, target: target0, spin:0, owner:owner0, // 移除重複age覆蓋（A2-11）
            fuseVoiceDone:false});
        }});
        endAction(); break; }
      case "sheep": { // 綿羊開火state62->0x1879b：段38、生成實體0x2c706（v20）
        spend(); sfx(38,1,active.x);
        entities.push({type:"sheep",x:active.x+active.facing*6,y:active.y-6,
          vx:active.facing*unitToPx(256),vy:0,fuse:5,owner:active});
        banner(STR.retreat); startRetreat(250/50); break; }
      case "shotgun": { // dir30x400速度（0x2791d），生成y+1
        spend(); sfx(SFX.gun,1,sx); fx("star",sx,sy,{life:0.2}); // 段12立即播（0x18227，A2-07）霰彈槍口星芒（v15）
        { const _o=active; pendingShots.push({t:24/50,type:"shotgun",fn:()=>{ sfx(13,1,_o.x); projectiles.push({type:"shotgun",x:sx,y:sy+1,vx:unitToPx(d30.x*400),vy:unitToPx(d30.y*400),spin:0,age:0,owner:_o}); }}); } // 段13霰彈生成音（0x27995，C1-07），owner捕獲不串回合（v10）
        if (shotsLeft === 0) { shotsLeft = 1; phase = "busy2"; busyTimer=0; }
        else { shotsLeft = 0; endAction(); } // 第二槍結束回合（W11）
        pushHud(); break; }
      case "uzi": { // 固定打完14發，放開不停，期間鎖操作
        if (!uziFiring) { spend(); uziFiring = true; uziTimer = 0; uziShots = 0; uziDmgCap = {}; phase="firing"; update._burstCounter=undefined; update._burstAcc=1; } // 開火當tick先遞減（0x27d28，v16）
        break; }
      case "minigun": { // 迷你機槍24發（0x18371）；替代武器彈藥閘門demo初始0不可達，僅debug（0x18d8c，v20更正）
        if (!miniFiring) { spend(); miniFiring = true; miniTimer = 0; miniShots = 0; uziDmgCap = {}; phase="firing"; update._burstCounter=undefined; update._burstAcc=1; } // 開火當tick先遞減（v16）
        break; }
      case "dragonball": { // 水平直射vx=+-0x600單位、vy=0、壽命20tick、不可瞄準（0x27a72）
        spend(); // 龍焰發射原版無音效（段22僅蓄力語音0x1a608）
        { const _o=active,_f=active.facing;
          pendingShots.push({t:24/50,type:"dragonball",fn:()=>projectiles.push({type:"dragonball",x:_o.x+(_f>0?1:-3),y:_o.y-3,
            vx:_f*unitToPx(0x600),vy:0,spin:0,age:0,life:20/50,owner:_o})}); } // 延遲24tick（A2-08）
        endAction(); break; }
      case "firepunch": case "prod": {
        spend();
        const isProd=weapon==="prod", _o=active, _f=active.facing;
        // 延遲判定：firepunch24tick/prod28tick（A2-09/10）；命中盒0x1d223（A2-19）
        pendingShots.push({t:(isProd?28:24)/50,type:weapon,fn:()=>{
          const cxp=_o.x+(_f>0?(isProd?5:4):(isProd?-6:-9)), cyp=_o.y-4;
          const w = worms.find(w=>w.alive && w!==_o && !w.tumble && !w.stateAnim
            && Math.abs(w.x-cxp)<12 && (isProd?Math.abs(w.y-_o.y)<14:(w.y>cyp-17&&w.y<cyp+25)));
          if (w) { if (rule.dmg) damage(w, currentMaxDmg);
            w.vx = _f*(isProd?unitToPx(512):unitToPx(768));
            w.vy = isProd?0:-unitToPx(1024); if (!isProd && !solid(w.x,w.y-2)) w.y-=2;
            w.grounded=false; w.tumble=true; w.facing=_f;
            sfx(isProd?[3,4,5][Math.floor(Math.random()*3)]:SFX.knockFly, isProd?0x40/255:0x80/255, isProd?_o.x:w.x); } // 推音量0x40、active聲像（0x1c060，C1-15）
          if (!isProd) { _o._punchCarve=0;
            if (!solid(_o.x,_o.y-4)) _o.y-=4;
            _o.vy=-150; _o.grounded=false; sfx(SFX.firePunch,1,_o.x); }
        }});
        phase="busy"; busyTimer=-0.8; charging=false; power=0; break; } // 50tick delay
      case "dynamite": { // 拋出受重力（v4 F3）
        spend(); sfx(SFX.place,1,active.x); // 炸藥放置段38（0x26293）
        entities.push({type:"dynamite",x:active.x+active.facing*3,y:active.y-4,
          vx:active.facing*unitToPx(1),vy:-unitToPx(61),fuse:5,counter:0});
        banner(STR.retreat); startRetreat(250/50) /*撤退上限250tick A2-15*/; break; } // 撤退=剩餘回合時間
      case "mine": { // 放置點蟲x、物理地雷（v4 F4）
        spend(); sfx(38,1,active.x); // Mine放置段38
        const mines=entities.filter(e=>e.type==="mine");
        if (mines.length>=24) mines[0].dead=true; // 24槽滿覆寫（0x2a956）
        mineArmTimer=250/50; entities.push({type:"mine",x:active.x,y:active.y-1,vx:0,vy:0,fuse:Infinity,armT:0,counter:0}); // 全域武裝計時（0x183d4）
        banner(STR.retreat); startRetreat(250/50) /*撤退上限250tick A2-15*/; break; }
      case "girder": {
        if (!mouseTarget || !Number.isFinite(mouseTarget.x) || !Number.isFinite(mouseTarget.y)) { needTarget = true; mouseTarget=null; banner(STR.pickTarget); pushHud(); return false; }
        if (girderOverlap(mouseTarget.x,mouseTarget.y,girderStep*45)>0) { sfx(SFX.confirm,1,mouseTarget.x); banner(STR.invalidSpot); mouseTarget=null; needTarget=true; pushHud(); return false; } // 無效放置段30（0x2b320），保持選點狀態（v10）
        spend(); sfx(SFX.girderPlace,1,mouseTarget.x); placeGirder(mouseTarget.x, mouseTarget.y, girderStep*45); fx("star",mouseTarget.x,mouseTarget.y,{life:0.3}); // 鋼樑放置段53+星芒（v15）
        mouseTarget = null; phase="busy"; busyTimer=-0.8; charging=false; power=0; break; }
      case "airstrike": { // 依半場方向、間距16跨度112（v4 F5），段18兩次
        if (!mouseTarget || !Number.isFinite(mouseTarget.x) || !Number.isFinite(mouseTarget.y)) { needTarget = true; mouseTarget=null; banner(STR.pickTarget); pushHud(); return false; }
        spend(); airstrikeTurn=true; sfx(66,1,active.x);
        const dir = mouseTarget.x<480 ? -1 : 1;
        airStrikeData={x:mouseTarget.x,dir,owner:active}; airStrikeTimer=1/50; // 延遲1tick生成（0x1a0b4）
        mouseTarget = null; endAction(); break; }
      case "teleport": {
        if (!mouseTarget || !Number.isFinite(mouseTarget.x) || !Number.isFinite(mouseTarget.y)) { needTarget = true; mouseTarget=null; banner(STR.pickTarget); pushHud(); return false; }
        const tx = Math.trunc(mouseTarget.x)+4, ty = Math.trunc(mouseTarget.y)+2;
        let invalid=false;
        for (let i=0;i<8;i++) if (solid(tx-2+i,ty-2+i)) invalid=true; // 對角8點合法性（0x19d16）
        if (invalid) { banner(STR.invalidSpot); mouseTarget=null; needTarget=true; pushHud(); return false; }
        spend(); sfx(SFX.teleport,1,active.x); // 瞬移確認段49
        entities.push({type:"teleport",worm:active,tx,ty,tick:0,stage:0}); // 總長約226tick（C1-12）
        mouseTarget = null; phase="busy"; busyTimer=0; break; }
      case "blowtorch": case "drill": { // 21幀固定行程（v4 G2/G3）
        if (drillEntity && !drillEntity.dead && drillEntity.worm===active && phase==="drilling") { drillEntity.stopReq=true; break; } // e184=1 cycle-end才停（0x19b8f，v16）
        if (drillEntity && (drillEntity.dead || drillEntity.worm!==active)) { drillEntity.dead=true; drillEntity=null; } // 殘留鑽頭不吃掉本回合開火（v10）
        spend();
        const bv = aimVector();
        drillEntity = {type:weapon, worm:active, t:weapon==='blowtorch'?468/50:745/50, total:weapon==='blowtorch'?468/50:745/50, hitDone:new Set(), tick:0, _stepIdx:0, _noiseIdx:0, _carveTick:25, // 鑽744+1收尾/噴火424+44反向（0x1c223/0x1c8a1，v16）
          dirx: weapon==="drill" ? 0 : bv.x, diry: weapon==="drill" ? 1 : bv.y};
        entities.push(drillEntity); phase = "drilling"; pushHud(); break; }
      case "kamikaze": {
        spend(); // trigger後才衝刺並播37（0x1bfee）
        entities.push({type:"kamikaze", worm:active, t:0, count:0, windup:120/50}); // state32 trigger490約120tick（0x1c510）
        endAction(); break; }
      case "ninja": case "bungee": { // HTML5追加最小入口（原版分派無入口0x17fc7）：沿瞄準射線找附著點
        if (entities.some(e=>(e.type==="ninja"||e.type==="bungee")&&e.worm===active&&!e.dead)) { detachRope(true); break; } // 再按發射脫離
        const rv=aimVector(); let ax=null, ay=null;
        for (let d=12; d<=220; d+=2) { const px=active.x+rv.x*d, py=active.y-8+rv.y*d;
          if (solid(px,py)) { ax=px; ay=py; break; } }
        if (ax===null) { banner("繩索沒有勾住地形"); pushHud(); return false; } // 未勾住不扣彈藥
        spend(); sfx(SFX.ninjaAttach,1,active.x); // 附著段46（0x1c17c）
        entities.push({type:weapon, worm:active, x:ax, y:ay,
          len:clamp(Math.hypot(active.x-ax,active.y-8-ay),4,150), t:0, swingCd:0}); // 繩長4..150（0x2c44a/0x2c477）
        active.grounded=false; active.tumble=false;
        banner(weapon==="ninja"?"忍者繩：方向鍵擺盪、上下收放繩、空白脫離":"高空彈跳繩：方向鍵擺盪、空白脫離");
        break; }
      case "skip": banner(STR.turnOf(teams[turnTeam].name, active.name)+" 跳過"); phase="busy"; busyTimer=-0.8; break;
      case "surrender": {
        AudioSys.playSfx(SFX.surrender,1,active.x);
        surrendered[turnTeam]=true;
        banner(`${teams[turnTeam].name} 已投降！`);
        phase="busy"; busyTimer=-0.8; charging=false; power=0; break; }
    }
    pushHud(); return true;
  }
  function endAction() { phase = "busy"; busyTimer = 0; charging = false; power = 0; }
  function startRetreat(sec) { // 撤退不扣5秒（扣250tick僅忍者繩脫離0x2c28d）
    phase = "retreat"; retreatTimer = sec; charging = false; power = 0; pushHud();
  }
  const ropeOf = w => entities.find(e=>(e.type==="ninja"||e.type==="bungee")&&e.worm===w&&!e.dead);
  function detachRope(boost=false) { const e=active&&ropeOf(active); if (!e) return false;
    e.dead=true; active.grounded=false;
    if (boost) active.vy=Math.min(active.vy,0)-unitToPx(512); // 脫離保留擺盪速度（HTML5追加操作）
    banner("已脫離繩索"); pushHud(); return true; }
  let girderStep = 4; // 8向步進，初始4
  function girderBitmap(angleDeg) { // 鋼樑bitmap逐像素（0x2b477）：水平/斜向圖縮至32x9 alpha
    const key=Math.round(angleDeg)%180;
    if (girderMaskCache[key]) return girderMaskCache[key];
    const data=sheetAlpha(); const cells=[];
    const src=(Math.round(angleDeg/45)%2===0)?[48,736,128,32]:[0,752,128,32];
    for (let ly=-4;ly<=4;ly++) for (let lx=-16;lx<16;lx++) {
      let on=true;
      if (data) { const px=src[0]+Math.floor((lx+16)/32*src[2]), py=src[1]+Math.floor((ly+4)/9*src[3]);
        on=data[(py*320+px)*4+3]>0; }
      if (on) cells.push([lx,ly]); }
    girderMaskCache[key]=cells; return cells; }
  function girderCells(cx,cy,angleDeg) {
    const a=angleDeg*Math.PI/180, ca=Math.cos(a), sa=Math.sin(a);
    return girderBitmap(angleDeg).map(([lx,ly])=>[Math.round(cx+lx*ca-ly*sa),Math.round(cy+lx*sa+ly*ca)]); }
  function girderOverlap(cx, cy, angleDeg) { // bitmap逐像素重疊計數，零重疊才放置（0x2b666）
    let n=0; for (const [xx,yy] of girderCells(cx,cy,angleDeg)) if (solid(xx,yy)) n++;
    return n; }
  function placeGirder(cx, cy, angleDeg) {
    const len = 32, thick = 9, a = // 長32厚9
       angleDeg * Math.PI/180;
    const tctx = terrainCanvas.getContext("2d");
    tctx.save(); tctx.translate(cx, cy); tctx.rotate(a);
    if (img.worms) { const gs=(Math.round(angleDeg/45)%2===0)?[48,736]:[0,752]; tctx.drawImage(img.worms,gs[0],gs[1],128,32,-len/2,-thick/2,len,thick); } // 斜向鋼樑bitmap（v15，原一律水平圖）
    else { tctx.fillStyle="#7d8a99"; tctx.fillRect(-len/2,-thick/2,len,thick); }
    tctx.restore();
    for (const [xx,yy] of girderCells(cx,cy,angleDeg)) // bitmap遮罩寫入地形
      if (xx>=0&&xx<WORLD_W&&yy>=0&&yy<TERRAIN_H) mask[yy*WORLD_W+xx]=1;
  }

  function updateProjectiles(dt) {
    for (const p of [...projectiles]) { // 快照迭代，新碎片下幀才更新（A3-24）
      const rule = ruleOf(p.type) || {dmg:30, radius:24, wind:false};
      p.age = (p.age||0) + dt*50; // tick
      if (Math.floor(p.age)%4===0 && p._fxAge!==Math.floor(p.age)) { p._fxAge=Math.floor(p.age); // v15投射物尾跡素材
        if (p.type==="dragonball") fx("flameFx",p.x,p.y,{life:0.3,dir:p.vx>0?1:-1});
        else if (["bazooka","homing"].includes(p.type)) particles.push({typeB:true,x:p.x,y:p.y,vx:0,vy:-15,life:32/50,ageTicks:0,color:"#aaa",r:1,bounces:0,phys:true});
        else if (["clusterlet","airbomb"].includes(p.type) && Math.floor(p.age)%8===0) fx("star",p.x,p.y,{life:0.18,size:10});
        else if (["grenade","cluster","banana"].includes(p.type) && Math.floor(p.age)%8===0)
          particles.push({typeB:true,x:p.x,y:p.y,vx:0,vy:-10,life:24/50,ageTicks:0,color:"#aaa",r:1,bounces:0,phys:true}); } // 手榴彈/集束/香蕉冒煙尾跡typeB（v17）
      if (![p.x,p.y,p.vx,p.vy,p.age].every(Number.isFinite) || p.age>1500) { p.dead=true; continue; } // 投射物30秒/NaN看門狗（v10）
      const steering = p.type === "homing" && p.target && p.age>25 && p.age<250; // 轉向窗25<timer<250（0x28178）
      const applyVel = () => { // 先以舊速度移動、再更新速度（0x284cd）
        if (steering) { // 追蹤增量px/tick，不乘dt（0x28178，v7更正弱50倍）
          const dx=Math.trunc(p.target.x)-Math.trunc(p.x), dy=Math.trunc(p.target.y-2)-Math.trunc(p.y); // 整數px（0x28178，v16）
          const L=Math.round(Math.hypot(dx,dy)); if (L===0) return;
          const denom=clamp(1024-L,256,1024), k=denom/(1024*L)*50.078*dt*50.078;
          p.vx += dx*k; p.vy += dy*k; // 轉向期不加重力
          { const q=50.078/512; p.vx=Math.round(p.vx/q)*q; p.vy=Math.round(p.vy/q)*q; } // 量化回整數單位（0x2822c，v16）
          const cap=unitToPx(8*512); // 單分量上限8px/tick，另一分量等比例
          if (Math.abs(p.vx)>cap) { const f=cap/Math.abs(p.vx); p.vx*=f; p.vy*=f; }
          else if (Math.abs(p.vy)>cap) { const f=cap/Math.abs(p.vy); p.vx*=f; p.vy*=f; }
        } else if (!["dragonball","shotgun","uzi","minigun"].includes(p.type)) {
          if (['clusterlet','airbomb'].includes(p.type)) { if (p.vy<801) p.vy+=GRAV*dt; }
          else if ((["grenade","cluster","banana"].includes(p.type)) && p.vx===0 && p.vy===0) {} // 靜止不加重力
          else p.vy = Math.min(p.vy + GRAV*dt, 1602);
          if (p.type==="bazooka") { const step = Math.trunc(Math.abs(wind)*10/16);
            p.vx += Math.sign(wind)*unitToPx(Math.trunc(step*512/75))*dt*50; } } };
      if (p.life !== undefined) { p.life -= dt; if (p.life<=0) { if (p.type==="dragonball") { entities=entities.filter(e=>e.type!=="flame"); entities.push({type:"flame",x:p.x+4,y:p.y+1,t:32/50,dir:p.vx>0?1:-1}); } p.dead=true; continue; } } // 龍焰壽命結束生成火焰（0x28888，v16）
      if (["shotgun","uzi","minigun"].includes(p.type) && Math.trunc(p.y)<=17) { p.dead=true; continue; } // 0x285f0

      if (p.fuse !== null && p.fuse !== undefined) {
        if (!Number.isFinite(p.fuse)) p.fuse=0;
        p.fuse -= dt;
        if (!p.fuseVoiceDone && p.type==="grenade" && p.vx===0 && p.vy===0 && p.fuse>37/50 &&
            worms.some(w=>w.alive&&Math.hypot(w.x-p.x,w.y-p.y)<100)) {
          // 首次接近100px後33tick播；接近時引信剩餘<33tick則永不播（0x27082）
          if (p.fuseVoiceAt===undefined) p.fuseVoiceAt=p.fuse-33/50;
          if (p.fuseVoiceAt>0 && p.fuse<=p.fuseVoiceAt) {
            p.fuseVoiceDone=true; sfx(SFX.fuseVoice,1,p.x); } }
        if (p.fuse <= 0) p._fuseExpired=true; // 先移動/反彈後引爆（0x271a0，v16）
      }
      // 線段步進碰撞（每px，防穿隧 0x284cd）
      const steps = Math.max(1, Math.ceil(Math.hypot(p.vx,p.vy)*dt));
      let hit=false;
      for (let i=0;i<steps && !hit;i++) {
        p.x += p.vx*dt/steps; p.y += p.vy*dt/steps;
        p.spin = ((p.spin||0) + (p.vx>0?8:-8)*dt*50/steps) % 128; if (p.spin<0) p.spin+=128; // float累積不trunc（A3-18）
        if (p._bounceFx) p._bounceFx += p._bounceFx>0?-dt*50:dt*50, Math.abs(p._bounceFx)<0.5 && (p._bounceFx=0);
        // 蟲遮罩近似盒：右向dx[-3,5]左向[-6,2]、dy[-8,0]，翻滾不入遮罩（0xb8808，A1-05/06）
        const hitWorm = worms.find(w => w.alive && !w.tumble && p.y>=w.y-9 && p.y<=w.y+1 &&
          (w.facing>0 ? (p.x>=w.x-4&&p.x<=w.x+6) : (p.x>=w.x-7&&p.x<=w.x+3)) &&
          !(["shotgun","uzi","minigun","dragonball"].includes(p.type) && w===p.owner));
        if (p.type==="grenade" || p.type==="cluster") {
          const wormHit = hitWorm && hitWorm!==p.owner;
          if ((p.y>8 && solid(p.x,p.y)) || wormHit) {
            const below=solid(p.x,p.y+1), above=solid(p.x,p.y-4);
            const side=[1,2,3].some(d=>solid(p.x+Math.sign(p.vx||1)*d,p.y-3));
            const ovx=p.vx, ovy=p.vy;
            const bnc=(v,c)=>unitToPx(Math.trunc(c*v/50.078*512)); // 探針分類只改對應分量（0x266c2，v16）
            if (side && (below||wormHit)) { p.vx=bnc(p.vx,-0.6); p.vy=bnc(p.vy,-0.6); if(!bounceHigh)p.vy/=3; } // 角落
            else if (side && !above) { p.vx=bnc(p.vx,-0.6); }
            else if (above && p.vy<0 && !below && !wormHit) { p.vy=bnc(p.vy,-0.3); if(!bounceHigh)p.vy/=3; } // 上方-0.3、MIN只除vy
            else if (below || wormHit) { p.vy=bnc(p.vy,-0.6); if(!bounceHigh)p.vy/=3; }
            else { p.vx=bnc(p.vx,-0.6); p.vy=bnc(p.vy,-0.4); }
            if (p.type==="grenade") { if (Math.abs(ovx-ovx*0)>25||Math.abs(p.vx-ovx)>25) p._bounceFx=4;
              if (Math.abs(p.vy-ovy)>25) p._bounceFx=-4; } // 反彈星芒計數（A1-16）
            if (p.vy>-37.56 && p.vy<0 && below) p.vy=0; // >-384單位歸零（0x26830，v16）
            if (p.vy===0) { p.vx=unitToPx(Math.trunc(p.vx/50.078*512*230/256)); if (Math.abs(p.vx)<unitToPx(102)) p.vx=0; } // 摩擦單位域（0x26f09，v16）
            /* 手榴彈彈跳原版無音、不設nearEnemy（C1-06/07） */
            hit=true;
          }
        } else if (p.type==="clusterlet" || p.type==="airbomb") {
          // 碎片撞蟲遮罩+地形（0x2ad5d，A1-07），24/30偏移(-8,-28)push10
          if (p.y>8 && p.y<382 && p.x>=0 && p.x<960 && (solid(p.x,p.y)||solid(p.x,p.y+1)||hitWorm)) {
            explode(p.x,p.y,24,30,{push:10,ox:-8,oy:-28}); p.dead=true; hit=true; }
        } else if (p.type==="shotgun" || p.type==="uzi" || p.type==="minigun") {
          if (hitWorm) { bulletHit(p,hitWorm); p.dead=true; hit=true; }
          else if (solid(p.x,p.y)) { bulletHit(p,null); p.dead=true; hit=true; }
        } else if (p.type==="dragonball") {
          for (const e of entities) if (e.type==="mine") {
            const mdx=e.x-(p.x+6), mdy=e.y-(p.y+6), md2=mdx*mdx+mdy*mdy; // 擊飛中心+6（0x28750，v16）
            if (md2<256) { const dist=Math.max(Math.abs(mdx),Math.abs(mdy),1);
              const scale=Math.trunc((256-md2)*50/256);
              e.vx=mdx*scale/dist*3.13; e.vy=mdy*scale/dist*3.13; e.y-=1; } }
          const dw=worms.find(w=>w.alive&&w!==p.owner&&!w.tumble&&!w.stateAnim&&
            Math.abs(w.x-(p.x+2))<12 && w.y>p.y-3 && w.y<p.y+15); // 判定盒dy(-3,15)（0x28663，v16）
          if (p.y>16 && dw) { damage(dw,currentMaxDmg);
            dw.vx=(p.vx>0?unitToPx(0x533):-unitToPx(0x533)); dw.vy=-unitToPx(0x300); dw.y-=1;
            dw.facing=p.vx>0?1:-1; dw.grounded=false; dw.tumble=true; sfx(SFX.knockFly,1,p.x);
            entities=entities.filter(e=>e.type!=="flame"); entities.push({type:"flame",x:p.x+4,y:p.y+1,t:32/50,dir:p.vx>0?1:-1}); // 命中蟲亦生成火焰（0x28888，v16）
            p.dead=true; hit=true; }
          else if (p.y>16 && solid(p.x,p.y)) {
            entities=entities.filter(e=>e.type!=="flame");
            entities.push({type:"flame",x:p.x+4,y:p.y+1,t:32/50,dir:p.vx>0?1:-1}); p.dead=true; hit=true; }
        } else if (p.y>16 && (hitWorm || solid(p.x,p.y))) { detonate(p); p.dead=true; hit=true; } // y<=16不碰撞續飛
      }
      applyVel(); // 移動後更新速度（B07）
      if (p._fuseExpired && !p.dead) { detonate(p); p.dead=true; }
      { const isFrag=["clusterlet","airbomb"].includes(p.type);
        const isGren=["grenade","cluster","banana"].includes(p.type);
        const yOut=(["bazooka","homing"].includes(p.type)?p.y:p.y-1)>382;
        const xOut=isGren?(p.x<-32||p.x>992):(p.x<1||p.x>960); // 手榴彈左出界也清除（v10）
        if (yOut || xOut) {
          if ((["bazooka","grenade","cluster"].includes(p.type)) && Math.floor(Math.random()*5)===0)
            sfx(41,0x80/255,p.x);
          if (yOut && p.x>=0 && p.x<=960) fx(theme==="hell"?"lavaFx":"splash",p.x,382,{life:0.5,size:24}); // 投射物落水水花404-415（WATER 0x108fd，v18）
          if (yOut && (["bazooka","homing"].includes(p.type)||isFrag)) spawnDebris(p.x,380,6);
          p.dead=true;
        } }
    }
    projectiles = projectiles.filter(p => !p.dead);
  }
  function bulletHit(p, w) {
    const isUzi = p.type==="uzi"||p.type==="minigun", R = isUzi?16:20;
    if (isUzi && !uziFiring && !miniFiring) return; // 連射結束子彈完全無效（0x288fe）
    const cap = p.type==="minigun"?80:50;
    const stamp=isUzi?9:21;
    carveMaskAt(p.x-stamp/2+(isUzi?Math.trunc(p.vx/400.6):0),p.y-stamp/2+(isUzi?Math.trunc(p.vy/400.6):0),stamp); fx("stampFlash",p.x,p.y,{life:0.12,size:stamp}); // 子彈圖章9/21閃光（0x29a94，v15）
    const nd=isUzi?64:128;
    for (let i=0;i<nd;i++) particles.push({x:p.x,y:p.y,
      vx:rand(-50,150)*Math.sign(p.vx||1),vy:rand(-100,100),life:.5,
      color:["#fff3a0","#ffb02e",sampleTerrainColor(p.x,p.y+2),"#888"][i%4],r:1,bounces:0,phys:true,pixel:true});
    const minePow=isUzi?16:20;
    for (const e of entities) {
      if (e.type==="mine") { const mdx=Math.trunc(e.x-(isUzi?(p.vx>0?p.x-2:p.x+8):(p.x+(p.vx>0?0:10)))), mdy=Math.trunc(e.y-(p.y-5)), md2=mdx*mdx+mdy*mdy; // 擊飛中心（0x29790，v16）
        if (md2<minePow*minePow) { const dist=Math.max(Math.abs(mdx),Math.abs(mdy),1);
          const scale=Math.trunc((minePow*minePow-md2)*50/(minePow*minePow));
          e.vx=mdx*scale/dist*3.1299; e.vy=mdy*scale/dist*3.1299; e.y-=1; } }
      if (e.type==="dynamite" && !e.dead) { const cdx=Math.trunc(e.x-(p.x+19)), cdy=Math.trunc(e.y-(p.y+19));
        if (cdx*cdx+cdy*cdy<38*38) { e.dead=true; explode(e.x,e.y,45,50,{push:0,ox:-24,oy:-24}); } } // 連鎖R32->38中心+19（0x299a5，v16）
    }
    const cx=isUzi?(p.vx>0?p.x-2:p.x+8):(p.x+(p.vx>0?0:10)), cy=isUzi?p.y+3:p.y-1;
    for (const o of worms) if (o.alive) {
      const dx=Math.trunc(o.x-cx), dy=Math.trunc(o.y-cy), d2=dx*dx+dy*dy; // 整數dx/dy無-7偏移（0x291f8，v16）
      if (d2<R*R) { let dmg = isUzi?Math.trunc(5*(256-d2)/256):Math.min(25,Math.trunc(25*(400-d2)/400)+2); // 烏茲徑向衰減/霰彈恆+2（0x2926a，v16）
        if (isUzi && (o.pending||0)>=cap) dmg=0;
        if (dmg>0) damage(o,dmg);
        o.vx += Math.sign(dx||1)*unitToPx(768);
        o.vy = o.vy/2 + Math.sign(dy||1)*unitToPx(768); // dy=0擊退+768（0x29387，v16）
        if (isUzi) { const bc=update._burstCounter??(miniFiring?72:84);
          const divisor=Math.max(1,(p.type==="minigun"?bc>>2:bc>>3)); o.vx/=divisor; o.vy/=divisor; } // counter>>3（A3-20）
        if (!o.tumble) sfx(SFX.tumble[Math.floor(Math.random()*3)],1,o.x); // 子彈擊飛翻滾音（0x295f9，C1-11）
        o.tumble=true; o.grounded=false; }
    }
  }
  function detonate(p) {
    if (["bazooka","homing"].includes(p.type)) { p.x-=Math.trunc(p.vx/50.078/2); p.y-=Math.trunc(p.vy/50.078/2); } // 引爆回退（0x28a4d）
    const rule = ruleOf(p.type) || {dmg:30, radius:24};
    const offMap={bazooka:[-16,-24,0],homing:[-16,-24,0],grenade:[-16,-24,5],cluster:[-12,-24,10],airbomb:[-8,-28,10],clusterlet:[-8,-28,10]}; // 火箭push=0（0x28a4d）
    const [ox,oy,push]=offMap[p.type]||[-8,-12,0]; // 逐呼叫點實體偏移（v6 A08）
    explode(p.x, p.y, rule.radius, rule.dmg, {push, ox, oy});
    if (p.type === "cluster" || p.type === "banana") { // 香蕉母彈分裂小彈（映射，v20）
      projectiles = projectiles.filter(q=>!(["airbomb","clusterlet"].includes(q.type)&&(q.slot??0)<5));
      for (let i=0;i<5;i++)
        projectiles.push({type:"clusterlet", slot:i, x:p.x, y:p.y-8/512,
          vx:unitToPx(Math.floor(rand(-768,769))), vy:unitToPx(Math.floor(rand(-2048,-1023))), spin:0, age:0, owner:p.owner});
    }
  }
  function updateEntities(dt) {
    for (const e of [...entities]) { // 快照迭代（A3-24）
      if (!["dynamite","deathbomb","deathanim","teleport","mine","blowtorch","drill","kamikaze","flame","sheep","ninja","bungee"].includes(e.type)) { e.dead=true; continue; } // 未知實體不卡busy（v10）
      if (e.t!==undefined && !Number.isFinite(e.t)) e.t=0;
      if (e.tick!==undefined && !Number.isFinite(e.tick)) e.tick=999;
      if (e.windup!==undefined && !Number.isFinite(e.windup)) e.windup=0;
      if (e.count!==undefined && !Number.isFinite(e.count)) e.count=999;
      if (["teleport","blowtorch","drill","kamikaze"].includes(e.type) && (!e.worm || !e.worm.alive)) {
        e.dead=true; if (drillEntity===e) drillEntity=null;
        if (phase==="drilling" || phase==="busy") { phase="busy"; busyTimer=Math.min(busyTimer,0); } continue; } // 實體主人死亡立即結束（v10）
      if (e.type === "dynamite" || e.type === "deathbomb") {
        if (e.type === "dynamite") { e.counter=(e.counter||0)+dt*50; e.y+=e.vy*dt; // 先移動後重力、不移動x（0x261ed，v16）
          e.vy=unitToPx((Math.trunc(e.vy/50.078*512)+61)|1); // vy=(vy+61)|1單位（v16）
          if (solid(e.x,e.y+1) && e.vy>0) { e.vy=unitToPx(Math.trunc(-0.6*(e.vy/50.078*512))/2); if (e.vy>-37.56) e.vy=0; } // 炸藥反彈減半（0x27431）
          { const rt=Math.round(e.fuse*50); // 引信剩餘tick相位timer&0xf==0（0x27231，C1-08）
            if (rt!==e._lastFuseTick) { e._lastFuseTick=rt;
              if (rt>0 && (rt&15)===0) { sfx(SFX.dynamiteFuse,0x30/255,e.x); fx("star",e.x+8,e.y-12,{life:0.18,size:10}); } } } } // 引信火花星芒（v15）
        if ((e.y>382||e.x<0||e.x>960) && !e.dead) { if (Math.floor(Math.random()*5)===0) sfx(41,0x80/255,e.x);
          if (e.y>382&&e.x>=0&&e.x<=960) fx(theme==="hell"?"lavaFx":"splash",e.x,382,{life:0.5,size:24}); // 實體落水水花404-415/火焰946-951（v17）
          e.dead=true; continue; } // 實體落水段41（0x28b10）
        if (!Number.isFinite(e.fuse)) e.fuse=0;
        e.fuse -= dt;
        if (e.fuse <= 0) {
          if (e.type==="dynamite" && e.chain) explode(e.x,e.y,45,50,{push:0,ox:-24,oy:-24});
          else if (e.type==="dynamite") explode(e.x,e.y,75,75,{push:2,ox:-24,oy:-24});
          else explode(e.x,e.y,38,50,{push:0,ox:-24,oy:-32});
          e.dead=true;
        }
      } else if (e.type === "deathanim") {
        e.t -= dt;
        if (e.t<=0) { explode(e.x,e.y,25,30,{push:10,ox:(e.worm.facing>0?-4:-14),oy:-24}); // 死亡實體朝向偏移（0x1b78b）
          particles.push({debris:true,x:e.x,y:e.y,vx:rand(-25,25),vy:rand(-75,-50),life:1.2,color:sampleTerrainColor(e.x,e.y+2),r:1.6,bounces:0,phys:true},{debris:true,x:e.x,y:e.y,vx:rand(-25,25),vy:rand(-50,-25),life:1.2,color:sampleTerrainColor(e.x,e.y+2),r:1.6,bounces:0,phys:true});
          e.dead=true; }
      } else if (e.type === "teleport") { // 63tick段18#1、151tick移動、226tick段18#2出現（0x19dd6/0x1be34，C1-12）
        e.tick=(e.tick||0)+dt*50;
        if (e.stage===0 && e.tick>=63) { e.stage=1; sfx(SFX.teleportFx,1,e.worm.x); fx("sparkle",e.worm.x,e.worm.y-8,{life:0.5,size:24}); } // 瞬移消失星芒（v15）
        if (e.stage===1 && e.tick>=151) { e.stage=2; e.worm.x=e.tx; e.worm.y=e.ty; } // 只寫x/y不清vx（0x1be34，v16）
        if (e.stage===2 && e.tick>=226) { e.stage=3; e.worm.vy=unitToPx(0x300);
          sfx(SFX.teleportFx,1,e.tx); fx("sparkle",e.tx,e.ty-8,{life:0.5,size:24}); e.dead=true; phase="busy"; busyTimer=0; } // 瞬移出現星芒（v15）
      } else if (e.type === "mine") { // 物理地雷（0x2a9c0）：vy先加重力、反彈MAX、旋轉計數依vx
        { let inc=Math.trunc(e.vx*0.16); if (inc===0&&e.vx!==0) inc=Math.sign(e.vx);
          e.counter=(((e.counter||0)+inc*dt*50)%128+128)%128; } // 計數trunc(vx單位/64)（A1-21/A3-18）
        if (e.armT>0) e.armT-=dt;
        e.vy += GRAV*dt; e.x += e.vx*dt; e.y += e.vy*dt;
        if (e.y>382||e.x<0||e.x>960) { if (Math.floor(Math.random()*5)===0) sfx(41,0x80/255,e.x);
          if (e.y>382&&e.x>=0&&e.x<=960) fx(theme==="hell"?"lavaFx":"splash",e.x,382,{life:0.5,size:24}); e.dead=true; continue; } // 落水水花（v17）
        if ((solid(e.x-3,e.y-4)&&e.vx<0)||(solid(e.x+4,e.y-4)&&e.vx>0)) e.vx=unitToPx(Math.trunc(-0.6*(e.vx/50.078*512))); // 地雷側面反彈（0x2a9c0，v16）
        if (solid(e.x,e.y+1) && e.vy>0) { if (Math.abs(e.vx)>50||e.vy>50) sfx(40,1,e.x); // |vx|或|vy|>0x100單位（0x2abaa）
          e.vy*=-0.6; if (e.vy>-37.56) e.vy=0; }
        if (e.vy===0 && solid(e.x,e.y+1)) { e.vx=unitToPx(Math.trunc(e.vx/50.078*512*230/256)); if (Math.abs(e.vx)<unitToPx(102)) e.vx=0; } // 地雷摩擦（0x26f09，v16）
        if (mineArmTimer<=0) { // 觸發盒dx(-17,17)dy(-12,20)嚴格（0x27ed4，A1-27）
          const tw=worms.find(w=>w.alive && w.stateAnim?.kind!==24 &&
            (w.x-(e.x-1))>-17 && (w.x-(e.x-1))<17 && (w.y-(e.y-2))>-12 && (w.y-(e.y-2))<20);
          if (tw) { tw.x-=tw.vx/50; tw.y-=tw.vy/50; // 回退一tick速度（A1-28）
            fx("star",e.x,e.y-4,{life:0.24}); explode(e.x,e.y,45,50,{push:5,ox:-24,oy:-24}); e.dead=true; } } // 地雷觸發星芒（v15）
      } else if (e.type === "blowtorch" || e.type === "drill") {
        // cycle模型（v16）：鑽60+36x19=744步移y+3/噪聲25+36k；噴火44+20x19=424步移x+-3y0/+-2/噪聲25+20k/反向44
        const w=e.worm, prevTick=e.tick||0; e.tick=prevTick+dt*50; e.t-=dt;
        const isDrill=e.type==="drill";
        const stepAt=k=>isDrill?60+36*k:44+20*k, noiseAt=k=>25+(isDrill?36:20)*k;
        if (w.alive) {
          while (e._stepIdx<20 && e.tick>=stepAt(e._stepIdx)) { e._stepIdx++;
            if (isDrill) w.y+=3; else { w.x+=Math.sign(e.dirx||w.facing)*3; w.y+=Math.sign(e.diry)*2; }
            if (e.stopReq && e._stepIdx<20) { e._stepIdx=20; e.tick=isDrill?744:424; e.t=isDrill?1/50:44/50; } }
          while (e._noiseIdx<20 && e.tick>=noiseAt(e._noiseIdx)) { e._noiseIdx++;
            if (isDrill) { const probe=solid(w.x,w.y+4)||worms.some(o=>o.alive&&o!==w&&Math.abs(o.x-w.x)<=6&&w.y+4>=o.y-9&&w.y+4<=o.y+1);
              if (probe) sfx(SFX.drillNoise,1,w.x); // 探針(x,y+4)含蟲遮罩（0x1c366，v16）
              carveStamp(w.x+(w.facing>0?6:-6), w.y-1, 16, 8); fx("stampFlash",w.x+(w.facing>0?6:-6),w.y-1,{life:0.1,size:9}); // 圖章中心prevx+-6,prevy-1（0x1c1af，v16）+閃光v17
              if (!solid(w.x,w.y+4)) { w.vy+=unitToPx(61); w.y+=w.vy/50.078; } // 重力只在噪聲tick查（0x1c408，v16）
              if (w.y>376) { e.tick=744; e.t=1/50; } // prevy>376提前收尾（0x1c44d，v16）
              particles.push({typeB:true,x:w.x,y:w.y,vx:rand(-30,30),vy:-40,life:32/50,ageTicks:0,color:"#999",r:1,bounces:0,phys:true}); spawnDebris(w.x,w.y+2,2); // 鑽頭碎片採樣色（v18）
            } else { sfx(SFX.torchNoise,0x20/255,w.x); fx("flameFx",w.x+e.dirx*10,w.y-6+e.diry*6,{life:0.32,dir:e.dirx}); } }
          if (!isDrill) while (e._carveTick<=424 && e.tick>=e._carveTick) { e._carveTick+=4;
            carveStamp(w.x+e.dirx*6, w.y-3+e.diry*5, 16, 13); if(Math.floor(e.tick)%16<4) spawnDebris(w.x+e.dirx*8,w.y,1); fx("flameFx",w.x+e.dirx*10,w.y-3+e.diry*5,{life:0.2,dir:e.dirx}); } // 首挖+25後每4tick（0x1cbe4，v16）+火焰圖v17
          w.vy=isDrill?w.vy:0;
          for (const o of worms) if (o.alive&&o!==w&&!o.tumble) {
            const cx=w.x+(isDrill?(w.facing>0?2:-4):Math.sign(e.dirx||w.facing)*6);
            const cy=w.y+(isDrill?0:(e.diry<-0.5?-8:e.diry>0.5?0:-3));
            const hw=isDrill?18:11; // 判定盒鑽18/噴火11、dy(-6,14)（0x1c223/0x1c8a1，v16）
            if (Math.abs(o.x-cx)<hw && o.y-cy>-6 && o.y-cy<14) {
              damage(o,currentMaxDmg);
              o.vx=Math.sign(o.x-w.x||1)*unitToPx(768);
              if (!isDrill) { o.vy=-unitToPx(384); o.facing=Math.sign(o.x-w.x||1); sfx(SFX.land,1,w.x); } // 命中音active聲像（0x1cb82，v16）
              o.y-=1; o.tumble=true; o.grounded=false; } }
        }
        if (e.t<=0 || w.y>382) { e.dead=true; if (drillEntity===e) drillEntity=null;
          if (isDrill && w.alive) { w.y-=1; w.x+=w.facing*2; } // 鑽收尾位移（0x19c8f，v16）
          if (!isDrill && w.alive && e.diry>0.5) w.y-=3; // 噴火下斜收尾y-3（0x19d02，v16）
          if (phase==="drilling") { phase="busy"; busyTimer=-1; } } // e230=50tick delay（v16）
      } else if (e.type === "kamikaze") {
        e.t+=dt; e.count+=dt*50; const w=e.worm;
        if (e.windup>0) { e.windup-=dt;
          if (e.windup<=0 && w.vx===0) sfx(SFX.kamikaze,1,w.x); } // 段37僅vx==0（0x1bfd7，C1-17）
        else if (w.alive) { w.x += w.facing*unitToPx(4096)*dt; carveStamp(w.x+(w.facing>0?7:-5),w.y-3,14,10); if(Math.floor(e.count)%6===0) particles.push({typeB:true,x:w.x-w.facing*8,y:w.y-4,vx:0,vy:-25,life:32/50,ageTicks:0,color:"#aaa",r:1,bounces:0,phys:true}); // 神風衝刺冒煙（v15）
          const kcx=w.x+(w.facing>0?13:-15);
          const hitW=!e.hitDone&&worms.find(o=>o.alive&&o!==w&&!o.tumble&&Math.abs(o.x-kcx)<18&&(o.y-w.y)>-10&&(o.y-w.y)<10); // 命中盒dy(-10,10)（0x1c588，v16）
          if (hitW) { e.hitDone=true; damage(hitW,30); hitW.vx=w.facing*unitToPx(1536); hitW.vy=-unitToPx(2560);
            hitW.facing=w.facing; hitW.y-=1; hitW.tumble=true; sfx(SFX.knockFly,1,hitW.x); }
          if (solid(w.x+(w.facing>0?8:-12),w.y) && e.count>145) { // 探針右+8左-12,y=w.y（0x1c66b，v16）
            explode(w.x,w.y,38,50,{push:0,ox:-24,oy:-32}); kill(w,"kamikaze"); e.dead=true; }
          else if (w.x<=0||w.x>=952) { kill(w,"out"); e.dead=true; } // 出界死亡不爆炸（0x1c510，A2-20）
          else if (w.y>382) { e.dead=true; } }
        else e.dead=true;
      }
    }
    for (const e of entities) if ((e.type==="ninja"||e.type==="bungee") && !e.dead) { // 擺盪物理（0x2c2a7，v22接上）
      const w=e.worm;
      if (!w || !w.alive || !solid(e.x,e.y)) { e.dead=true; continue; } // 附著地形被挖掉即脫離
      e.t=(e.t||0)+dt; e.swingCd=Math.max(0,(e.swingCd||0)-dt);
      if (w===active && !isAI(turnTeam) && phase==="aim") { // 繩長調整步2px/tick、4..150（0x2c44a/0x2c477）
        if (keys.ArrowUp) e.len=clamp(e.len-100*dt,4,150);
        if (keys.ArrowDown) e.len=clamp(e.len+100*dt,4,150); }
      w.vy+=GRAV*dt;
      if (w===active && !isAI(turnTeam) && phase==="aim") { // 左右鍵切線泵盪（HTML5追加操作）
        const dx=w.x-e.x, dy=(w.y-8)-e.y, dl=Math.hypot(dx,dy)||1;
        const pump=((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*260*dt;
        w.vx+=(-dy/dl)*pump*Math.sign(dx||1)*-1; w.vy+=(dx/dl)*pump*Math.sign(dx||1)*-1; }
      w.x+=w.vx*dt; w.y+=w.vy*dt;
      { const dx=w.x-e.x, dy=(w.y-8)-e.y, dl=Math.hypot(dx,dy)||1, ux=dx/dl, uy=dy/dl;
        if (e.type==="ninja") { // 剛性繩約束：位置投影至繩長、去除徑向速度
          w.x=e.x+ux*e.len; w.y=e.y+8+uy*e.len;
          const vr=w.vx*ux+w.vy*uy; if (vr>0) { w.vx-=vr*ux; w.vy-=vr*uy; } }
        else { // 蹦極彈性：超過繩長才拉回
          const stretch=dl-e.len;
          if (stretch>0) { w.vx-=ux*stretch*14*dt; w.vy-=uy*stretch*14*dt;
            w.vx*=Math.pow(0.995,dt*50); w.vy*=Math.pow(0.995,dt*50); } }
        const speed=Math.hypot(w.vx,w.vy);
        if (speed>unitToPx(0x2000)/8 && e.swingCd<=0) { sfx(SFX.ninjaSwing,1,w.x); e.swingCd=1.2; } // 擺盪段63速度門檻（0x2c216/0x2c23d）
        w.facing=w.vx>=0?1:-1; w.grounded=false; w.tumble=false; }
      if (solid(w.x,w.y)) { while (w.y>8 && solid(w.x,w.y)) w.y-=1; w.vx*=0.4; w.vy=Math.min(w.vy,0); } // 撞地形減速不埋地
      if (w.y>382) { e.dead=true; kill(w,"water"); }
      if (w.x<0||w.x>960) { e.dead=true; kill(w,"out"); }
    }
    for (const e of entities) if (e.type==="sheep" && !e.dead) { // 綿羊實體：行走+重力+引信（0x2c706生成，v20）
      e.fuse=(Number.isFinite(e.fuse)?e.fuse:5)-dt;
      e.vy=Math.min((e.vy||0)+GRAV*dt,1602); e.x+=(e.vx||0)*dt; e.y+=e.vy*dt;
      if (solid(e.x,e.y+1)&&e.vy>0) { e.y=Math.floor(e.y); e.vy=0;
        if (solid(e.x+Math.sign(e.vx||1)*6,e.y-4)) e.vx=-e.vx; } // 撞牆轉向（待證據）
      if (e.y>382||e.x<0||e.x>960) { e.dead=true; continue; }
      const tw=worms.find(w=>w.alive&&w!==e.owner&&Math.abs(w.x-e.x)<10&&Math.abs(w.y-e.y)<12);
      if (e.fuse<=0||tw) { explode(e.x,e.y,45,75,{push:5,ox:-24,oy:-24}); e.dead=true; } }
    for (const e of entities) if (e.type==="flame") { if (!Number.isFinite(e.t)) e.t=0; e.t-=dt; if (e.t<=0) e.dead=true; }
    entities = entities.filter(e => !e.dead);
  }
  function updateWorms(dt) {
    for (const w of worms) {
      if (!w.alive) continue;
      if (![w.x,w.y].every(Number.isFinite)) { kill(w,"out"); continue; } // 座標NaN蟲不永生卡局（v10）
      if (!Number.isFinite(w.vx)) w.vx=0;
      if (!Number.isFinite(w.vy)) w.vy=0;
      if (!Number.isFinite(w.hp)) w.hp=0;
      if (w.hp<=0 && !(w.pending>0)) { kill(w,"hp"); continue; } // hp歸零未死看門狗（v10）
      w.anim += dt; w.idleT=(w.idleT||0)+dt; if (w.hurtT>0) w.hurtT-=dt;
      w._px=w.x; w._py=w.y; // prev座標供連射生成（0x27b85，v16）
      if (w.vy>unitToPx(2048)) { w.tumble=true; w.crouch=0; } // 高速墜落翻滾清be（0x1b701，v16）
      if (w._punchCarve!==undefined && w.vy<0) { w._punchCarve+=dt*50;
        if (w._punchCarve>=3) { w._punchCarve=0; carveStamp(w.x+(w.facing>0?4:-4), w.y-8, 16, 14); } }
      else if (w.vy>=0) w._punchCarve=undefined;
      if (w.fireAnim>0) w.fireAnim-=dt;
      if (w.stateAnim) { w.stateAnim.t+=dt*50;
        if (w.stateAnim.kind===13 && !w.stateAnim.sfxDone && w.stateAnim.t>=112) {
          w.stateAnim.sfxDone=true; sfx(SFX.headPlant,1,w.x); } // 幀288段10（step=4）
        const dur={12:40,13:172,14:88}[w.stateAnim.kind]||40; // (end-start)*16/step（0x5b38e）
        if (w.stateAnim.t>=dur) w.stateAnim=null; }
      w.dispHp=w.hp; // hp顯示不漸進（0x10e1d只讀hp）
      if (w.crouch>0) { w.crouch-=dt;
        if (w.crouch<=0) { // be==66無條件起跳，淨空才y-4（0x1950a，v16）
          if (!solid(w.x,w.y-4) && !solid(w.x,w.y-8)) w.y-=4;
          w.vy=-unitToPx(1023); w.vx=(w.facing||-1)*unitToPx(486); if(!w.facing)w.facing=-1; w.grounded=false; }
        if (w.crouch>0) continue; }
      while (w.y>8 && solid(w.x,w.y)) { w.y-=1; w.vy=0; } // 埋地脫困至y=8（0x1b338）
      const supported = solid(w.x,w.y+1); // 支撐只查(x,y+1)
      if ((!supported || w.y<8) || w.vy<0) { // 無地面或y<8才加重力
        w.grounded=false; // 空中grounded必為假，busy結算/跳躍判定一致（v10）
        w.vy += GRAV*dt; // 空中無摩擦
        const nx=w.x+w.vx*dt, ny=w.y+w.vy*dt;
        if ((solid(w.x-3,w.y-4)||solid(w.x+4,w.y-4)) && w.vx!==0 &&
            ((w.vx<0&&solid(nx-3,w.y-4))||(w.vx>0&&solid(nx+4,w.y-4)))) {
          w.vx=-0.6*w.vx; if (w.tumble) w.facing=-w.facing; } // 撞牆-0.6vx（0x1ad8f）
        else w.x=nx;
        if (w.vy<0 && solid(w.x,ny-8)) { const ov=w.vy; w.vy=-w.vy;
          if (Math.abs(ov)>6.25) { sfx(SFX.land,1,w.x); fx("star",w.x,w.y-10,{life:0.2,size:12}); } } // 頭撞星芒（0x1abb0，v15）
        else w.y=ny;
        if (w.vy>0) { const gy=groundY(w.x,w.y-2);
          if (gy!==null && w.y>=gy && gy-w.y<8) { const impact=w.vy;
            w.y=gy; w.vy=0; w.grounded=true;
            if (w.tumble) carveStamp(w.x,w.y-8,16,16);
            if (w.crouch>0 && impact>unitToPx(1536)) { w.stateAnim={kind:14,t:0}; w.vx=0; w.crouch=0; sfx(SFX.state14,1,w.x); } // state14需be!=0（0x1adf9，v16）
            if (w.tumble && Math.abs(w.vx)<25 && impact>unitToPx(1792)) { // state13後覆寫非互斥（0x1aeec，v16）
              w.stateAnim={kind:13,t:0}; w.vx=0; w.tumble=false; sfx(SFX.state13,1,w.x); }
            else if (w.tumble && impact>50) sfx(SFX.land,1,w.x); if(impact>50) particles.push({typeB:true,x:w.x,y:w.y-2,vx:rand(-20,20),vy:-30,life:32/50,ageTicks:0,color:"#bbb",r:1,bounces:0,phys:true}); // 落地塵冒煙（v15）
          } }
      } else { w.grounded=true; w.vy=0;
        if (w.tumble && Math.abs(w.vx)<10 && Math.abs(w.vy)<10) { w.stateAnim={kind:12,t:0}; w.vx=0; w.tumble=false; } // 站穩|vx|,|vy|<102單位（0x1b001，v16）
        { const nx=w.x+w.vx*dt; // 地面滑行x積分（0x1b56c，v16修凍結）
          if ((w.vx<0&&solid(nx-3,w.y-4))||(w.vx>0&&solid(nx+4,w.y-4))) { w.vx=unitToPx(Math.trunc(-0.6*(w.vx/50.078*512))); if(w.tumble)w.facing=-w.facing; }
          else w.x=nx; }
        w.vx *= Math.pow(theme==="snow"?248/256:230/256, dt*50); // 每tick摩擦230/256、滑面248/256（0x1b118）
        if (Math.abs(w.vx)<unitToPx(1)) w.vx=0; // 停止門檻1單位（v16）
        const gy=groundY(w.x,w.y-8); if (gy!==null && Math.abs(gy-w.y)<=8) w.y=gy; } // y吸附限8px不貼天花板（v16）
      if (w.x<0 || w.x>960) kill(w,"out"); // 邊界0x1b74a
      else if (w.y>382) kill(w,"water");
    }
    for (const w of worms) if (w.alive && w.tumble && w.vx!==0) {
      const o=worms.filter(o=>o.alive&&o!==w&&!o.tumble&&o.vx===0&&o.vy===0&&!o.stateAnim&&
        Math.abs(o.x-w.x)<=9&&(o.y-w.y)>=-1&&(o.y-w.y)<=9).sort((a,b)=>worms.indexOf(a)-worms.indexOf(b))[0]; // 中心列三cell近似（A1-08）
      if (o) { o.vx=w.vx; o.tumble=true; o.facing=w.vx>0?1:-1; o.vy=0; } } // 蟲蟲碰撞不播翻滾音（C1-11）
  }
  function moveActive(dt) {
    if (!active || !active.alive) return; // 蓄力只擋移動不擋瞄準
    if (!Number.isFinite(active.aimStep)) active.aimStep=0;
    active.aimStep=clamp(Math.round(active.aimStep),-64,64);
    if (active.facing!==1 && active.facing!==-1) active.facing=-1; // facing/aimStep正規化（v10）
    if (isAI(turnTeam) && !aiMoving) return; // AI回合鎖玩家輸入（v6 flow26）
    if (phase!=="aim" && phase!=="retreat" && phase!=="firing" && phase!=="busy2") return; // 連射/霰彈第二槍前可瞄（0x19a00，v16）
    if (ropeOf(active)) return; // 繩上方向鍵改擺盪/收放繩（v22）
    const canMove = (phase==="aim" || weapon==="dynamite" || weapon==="mine")
      && active.vy>=0 && active.vy<=unitToPx(512) && !active.tumble && !active.stateAnim
      && active.crouch<=0 && !needTarget && turnTime>0; // 移動閘門（0x1a3ef/0x1a748，v16）
    const dir = (canMove&&!charging) ? ((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0)) : 0;
    if (dir) { active.idleT=0; // 移動重置閒置計時，state15不常駐（v12）
      if (dir!==active.facing) { active.facing=dir; active.turnDelay=4; }
      if (active.turnDelay>0) active.turnDelay-=dt*50;
      else {
        const nx = active.x + dir*17.2*dt;
        const probeX = nx + dir*4;
        let gy=null;
        for (let y=Math.floor(active.y-32); y<active.y+16; y++) if (solid(probeX,y)) { gy=y; break; }
        if (gy===null) { active.x=nx; active.walkCounter=(active.walkCounter||0)+dt*50; } // 懸崖邊walkCounter亦增（0x110f5，v16）
        else if (active.y-gy<8 && !solid(probeX,gy-4)) { active.x=nx; active.walkCounter=(active.walkCounter||0)+dt*50; } // 爬坡上限7px/4px（0x1994e，v16）
      }
    }
    if ((phase==="aim"||phase==="firing"||phase==="busy2") && !charging && !needTarget && AIMABLE.includes(weapon)) { // busy2可瞄、target模式擋（0x1a6ec，v16） // 蓄力中不可瞄（0x19a00 power!=16，A3-04更正v8）
      if (weapon==="blowtorch") { // 三方向8tick冷卻一按跳（0x19b13，A3-05）
        active._gCool=(active._gCool||0)-dt*50;
        if (active._gCool<=0 && keys.ArrowUp) { active.aimStep=active.aimStep<0?0:32; active._gCool=8; pushHud(); }
        else if (active._gCool<=0 && keys.ArrowDown) { active.aimStep=active.aimStep>0?0:-32; active._gCool=8; pushHud(); }
      } else {
        active.aimTick=Math.min(5,(Number.isFinite(active.aimTick)?active.aimTick:0)+dt*50);
        while (active.aimTick>=1) { active.aimTick-=1;
          if (keys.ArrowUp) { active.aimStep=clamp(active.aimStep+1,-64,64); if (active.aimStep%4===0) pushHud(); }
          if (keys.ArrowDown) { active.aimStep=clamp(active.aimStep-1,-64,64); if (active.aimStep%4===0) pushHud(); }
        }
      }
    }
    if (phase==="aim" && weapon==="girder" && !charging) { // 鋼樑只動girderStep不污染aimStep（A3-06）
      active._gCool=(active._gCool||0)-dt*50;
      if (active._gCool<=0 && keys.ArrowUp) { girderStep=(girderStep+1)%8; active._gCool=8; }
      else if (active._gCool<=0 && keys.ArrowDown) { girderStep=(girderStep+7)%8; active._gCool=8; }
    }
  }
  function simulateShot(w, target, weaponId, aimStep, power01, fuseSec, bounce=true) {
    const a=-aimStep*2*Math.PI/256, facing=target.x>=w.x?1:-1;
    const d30={x:Math.trunc(Math.cos(a)*facing*30),y:Math.trunc(Math.sin(a)*30)};
    const powerVal=Math.round(16+power01*136); // 整數power（A3-21）
    const isGrenS=weaponId!=="bazooka";
    let x=isGrenS?w.x+facing*6:w.x+(facing>0?3:-5)+d30.x*0.2, y=isGrenS?w.y-12:w.y-5+d30.y*0.2;
    let vx=unitToPx(Math.trunc(((powerVal-15)*d30.x*349)/256)), vy=unitToPx(Math.trunc(((powerVal-15)*d30.y*349)/256));
    const dt=1/50; let t=0, best=1e9, flightTicks=0;
    while (t<6) { t+=dt;
      vy+=GRAV*dt;
      if (weaponId==="bazooka") vx+=Math.sign(wind)*unitToPx(Math.trunc(Math.trunc(Math.abs(wind)*10/16)*512/75))*dt*50;
      x+=vx*dt; y+=vy*dt;
      const dNow=Math.hypot(x-target.x,y-target.y);
      if (dNow<best) best=dNow; // 取最小距離（修v5覆寫bug）
      flightTicks++;
      if (weaponId!=="bazooka" && t>=fuseSec) break;
      if (solid(x,y)) { if (weaponId!=="bazooka" && bounce && Math.abs(vy)>40) {
          vx*=-0.6; vy*=-0.6; if (!bounce) { vx/=3; vy/=3; } y-=1; } // 探針分類近似（A3-21）
        else break; }
      if (y>382) break;
    }
    let score=best*best;
    if (weaponId!=="bazooka") { const mod=flightTicks%50; // 引信窗（0x2f03d）
      if (flightTicks<40 || (mod>10 && mod<40)) score+=1e6; }
    return score;
  }
  function dangerScore(aiWorm, target) { // 打包四位元組（0x2e3e8，半徑40px）
    if (target.team===aiWorm.team) return 0;
    let safe=16, near=0, enemies=0, gain=0;
    const dAi=(target.x-aiWorm.x)**2+(target.y-aiWorm.y)**2;
    if (dAi<65536) near++; if (dAi<16384) near++; if (dAi<6400) near++;
    for (const o of worms) if (o.alive) {
      const d2=(o.x-target.x)**2+(o.y-target.y)**2;
      if (d2>=1600) continue;
      if (o.team===aiWorm.team) { safe-=2; if (o.hp<25) safe--; if (o.hp<50) safe--; }
      else { enemies++; gain+=2; if (o.hp<25) gain++; if (o.hp<50) gain++; } }
    for (const e of entities) if (e.type==="mine"||e.type==="dynamite") {
      const d2=(e.x-target.x)**2+(e.y-target.y)**2;
      if (d2<1600) gain++; if (d2<400) gain++; } // 地雷/炸藥收益+1/+1
    return ((clamp(safe,0,255)<<24)|(clamp(near,0,255)<<16)|(clamp(enemies,0,255)<<8)|clamp(gain,0,255))>>>0; }
  function updateAI(dt) { // CPU狀態機骨架（0x31bb4/0x3142d）
    if (!isAI(turnTeam) || !active || !active.alive) return;
    if (phase==="retreat") { // 射後撤退掃描選向（0x3176f）：避地雷/懸崖/近敵
      let dir=active.facing>0?-1:1;
      const dangerAt=d=>{ const gy=groundY(active.x+d*20,active.y-8);
        return entities.some(e=>e.type==="mine"&&(e.x-active.x)*d>0&&Math.abs(e.x-active.x)<32) ||
        gy===null || gy-active.y>32 || active.y-gy>32 ||
        worms.some(o=>o.alive&&o.team!==turnTeam&&(o.x-active.x)*d>0&&Math.abs(o.x-active.x)<32); }; // 撤退查落差/上升/近敵（0x302ce，v16）
      if (dangerAt(dir) && !dangerAt(-dir)) dir=-dir;
      aiMoving=true;
      keys.ArrowLeft = dir<0; keys.ArrowRight = dir>0;
      moveActive(dt); keys.ArrowLeft=keys.ArrowRight=false; aiMoving=false; return;
    }
    if (phase!=="aim") return;
    const diff = attract || teamTypes[turnTeam]==="human" ? "cpu_good" : teamTypes[turnTeam]; // chkAI藍隊human時明確GOOD
    if (!Number.isFinite(aiTimer)) aiTimer=0;
    if (!Number.isFinite(aiElapsed)) aiElapsed=0;
    aiTimer += dt; aiElapsed += dt;
    if (aiElapsed>65) { aiPlan=null; aiTimer=0; aiElapsed=0; charging=false; power=0;
      banner(STR.turnOf(teams[turnTeam].name,active.name)+" 跳過"); endAction(); return; } // AI整回合65秒看門狗，moveTime無限也不卡（v10）
    if (aiTimer>60) { aiPlan=null; aiTimer=0; banner(STR.turnOf(teams[turnTeam].name,active.name)+" 跳過"); endAction(); return; } // 3000tick逾時跳過不發射（0x31b4c）
    if (!aiPlan) {
      const pert = diff==="cpu_ok"?32:diff==="cpu_poor"?64:0; // 目標擾動（0x2e8b1）
      // 武器：火箭/手榴彈，手榴彈無彈改集束（0x2f701/0x2f768）
      const wids = ["bazooka", ammo[turnTeam].grenade>0 ? "grenade" :
        (ammo[turnTeam].cluster>0 ? "cluster" : "bazooka")];
      if (ammo[turnTeam].shotgun>0) wids.push("shotgun");
      if (ammo[turnTeam].banana>0) wids.push("banana"); // v21 AI可選香蕉（同手榴彈彈道規劃）
      if (ammo[turnTeam].minigun>0) wids.push("minigun"); // v21 AI可選迷你機槍（同霰彈視線規劃） // 無霰彈不規劃霰彈，避免fire失敗重規劃死循環（v10）
      let best=null, bestShotgun=null; // baz/gren與shotgun分開規劃（A2-23）
      for (const target0 of aliveWorms(1-turnTeam)) {
        const pertMag=pert?Math.floor(Math.random()*(pert+1)):0;
        const tx=clamp(target0.x+(Math.random()<0.5?-pertMag:pertMag),4,956); // 符號+整數幅度兩段擲（0x2e8b1）
        let ty=target0.y-2; while (ty>0 && solid(tx,ty)) ty--; const gy=groundY(tx,ty); const target={x:tx, y:gy!==null?gy:target0.y}; // 自目標y-2雙向掃描貼表面（0x2e937，v16）
        const danger=dangerScore(active,target0);
        for (const wid of [...new Set(wids)]) {
          if (wid==="shotgun"||wid==="minigun") { // 霰彈/迷你視線檢查（v21）（0x2e65a）
            let los=true; for (let d=8;d<Math.hypot(target.x-active.x,target.y-active.y);d+=8) {
              const px=active.x+(target.x-active.x)*d/Math.hypot(target.x-active.x,target.y-active.y);
              const py=active.y-8+(target.y-active.y)*d/Math.hypot(target.x-active.x,target.y-active.y);
              if (solid(px,py)) { los=false; break; } }
            if (!los) continue;
            const step=clamp(Math.round(-Math.atan2(target.y-active.y,Math.abs(target.x-active.x))*256/(2*Math.PI)),-64,64);
            const dist=Math.hypot(target.x-active.x,target.y-active.y);
            const err2=(dist*Math.sin((step*2*Math.PI/256)-Math.atan2(active.y-target.y,Math.abs(target.x-active.x))))**2;
            const sc=err2; // score=落點誤差平方（0x2d979，v16）
            const hpThresh=diff==="cpu_poor"?500:diff==="cpu_ok"?25:17; // hp上限表[17,25,500]（0x2d96d，v16）
            const errMax=diff==="cpu_poor"?256:diff==="cpu_ok"?64:4;
            if (wid==="shotgun" && (target0.hp>hpThresh || err2>=errMax)) continue; // 迷你不限hp門檻（v21簡單AI）
            const pw2=clamp(dist*12000/100000,50/152,1); // power下限50（0x2f3ef，v16）
            if (!bestShotgun || sc<bestShotgun.sc || (sc===bestShotgun.sc && danger>bestShotgun.danger))
              bestShotgun={sc,danger,target:target0,weapon:wid,step,power:pw2,fuse:3,bounce:true};
            continue; }
          for (let step=-64; step<=64; step+=4) // 下射角至-64（0x2eb45，v16）
            for (let pw=0.15; pw<=1.01; pw+=0.085)
              for (const fs of wid==="bazooka"?[3]:[1,2,3,4,5])
                for (const bn of wid==="bazooka"?[true]:[true,false]) {
                  const sc=simulateShot(active,target,wid,step,pw,fs,bn);
                  if (!best || sc<best.sc || (sc<=best.sc+64 && danger>best.danger)) // +64窗tie-breaker
                    best={sc,danger,target:target0,weapon:wid,step,power:pw,fuse:fs,bounce:bn};
                } }
      }
      // 兩方案比較：皆<=64或相等比danger，否則低分勝；shotgun獨立門檻（A2-23/24）
      if (bestShotgun && (!best || best.sc>1024) && bestShotgun.sc<256) best=bestShotgun; // 誤差平方門檻（v16）
      if (best && best.sc>1024 && ammo[turnTeam].sheep>0) { const foe2=aliveWorms(1-turnTeam)[0];
        if (foe2) best={sc:512,danger:0,target:foe2,weapon:"sheep",step:0,power:1,fuse:3,bounce:true}; } // v21 AI打不到時放綿羊
      // A2-25：打不到時依序考慮homing/airstrike/teleport（ammo檢查）
      if (best && best.sc>1024) {
        const foe=aliveWorms(1-turnTeam)[0];
        if (foe && ammo[turnTeam].homing>0)
          best={sc:512,danger:0,target:foe,weapon:"homing",step:32,power:0.7,fuse:3,bounce:true,mouseTarget:{x:foe.x,y:foe.y}};
        else if (foe && ammo[turnTeam].airstrike>0)
          best={sc:512,danger:0,target:foe,weapon:"airstrike",step:0,power:1,fuse:3,bounce:true,mouseTarget:{x:foe.x,y:foe.y}};
        else if (ammo[turnTeam].teleport>0 && active.hp<40) {
          const gy2=groundY(clamp(active.x+(active.x<480?200:-200),40,920),0);
          if (gy2!==null) best={sc:512,danger:0,target:active,weapon:"teleport",step:0,power:1,fuse:3,bounce:true,
            mouseTarget:{x:clamp(active.x+(active.x<480?200:-200),40,920),y:gy2-4}}; }
      }
      aiPlan = best; aiTimer = Math.min(aiTimer,0.5);
      if (aiPlan) {
        // 分數門檻：打不到先移動接近（狀態92，>1024）
        if (aiPlan.sc>1024 && (active._aiMoveCount||0)<2) { // 兩方案門檻移動後重規劃（0x31649）
          aiPlan.moving=true; aiPlan.moveT=0; aiPlan.lastX=active.x; aiPlan.stuckT=0;
        }
        const perr = diff==="cpu_ok"?25:diff==="cpu_poor"?50:0; // 力量誤差（0x2ea40），僅火箭/手榴彈類
        if (perr && ["grenade","cluster"].includes(aiPlan.weapon)) { // 誤差僅gren/cluster不套火箭（0x2ea51，v16）
          let pv=16+aiPlan.power*136;
          pv += pv>150 ? -Math.floor(Math.random()*(perr+1)) : Math.floor(Math.random()*(perr+1));
          pv = Math.min(149,Math.ceil(pv/perr)*perr); // 向上量化、上限149（0x2dec0，v16）
          aiPlan.power=clamp((pv-16)/136,0.05,(149-16)/136); }
        if (diff==="cpu_poor" && aiPlan.weapon==="shotgun" && Math.random()<0.5)
          aiPlan.power=0; // POOR霰彈1/2力量歸零（0x2f661）改跳過射擊
        active.facing=aiPlan.target.x>=active.x?1:-1;
      }
    }
    if (!aiPlan) return;
    if (aiPlan.target && aiPlan.target!==active && !aiPlan.target.alive) { aiPlan=null; aiTimer=0; charging=false; power=0; return; } // 目標已死重規劃（v10）
    if (aiPlan.moving) { // 移動掃描（0x2fe5f）：地雷32px停、落差32停、近敵反向
      aiPlan.moveT+=dt;
      let dir = aiPlan.target.x>=active.x?1:-1;
      const mineNear=entities.some(e=>e.type==="mine"&&(e.x-active.x)**2+(e.y-active.y)**2<=1024);
      const dropY=groundY(active.x+dir*16,active.y-8);
      if (mineNear || dropY===null || dropY-active.y>32 || active.y-dropY>32 || solid(active.x+dir*16,active.y-8) || active.y>=378) { aiPlan.moving=false; aiPlan.moved=true; // 移動停止條件（0x30045，v16）
        active._aiMoveCount=(active._aiMoveCount||0)+1; aiPlan=null; aiTimer=0; return; }
      if (Math.abs(active.x-aiPlan.target.x)<64 && !aiPlan._reversed) { dir=-dir; aiPlan._reversed=true; } // 近敵只反向一次（0x2ff61，v16）
      aiMoving=true;
      keys.ArrowRight = dir>0; keys.ArrowLeft = dir<0;
      const beforeX=active.x;
      moveActive(dt);
      keys.ArrowLeft=keys.ArrowRight=false; aiMoving=false;
      if (Math.abs(active.x-beforeX)<0.01) { aiPlan.stuckT+=dt;
        if (aiPlan.stuckT>8/50) { aiPlan.moving=false; aiPlan=null; aiTimer=0; active._aiMoveCount=(active._aiMoveCount||0)+1; return; } } // AI移動不跳躍、卡住重規劃（0x2fe5f，v16）
      else aiPlan.stuckT=0;
      const adoptDist=64-(diff==="cpu_poor"?32:diff==="cpu_ok"?16:0); // 採用距離>64-難度x16（0x30197）
      if (aiPlan.moveT>3 || Math.abs(active.x-aiPlan.target.x)<adoptDist) {
        aiPlan.moving=false; aiPlan.moved=true;
        aiPlan=null; aiTimer=0; active._aiMoveCount=(active._aiMoveCount||0)+1; // 移動後再評估
      }
      return;
    }
    if (aiTimer<1) return; // 等待50tick
    // 切武器/引信/彈跳逐步（每16tick按鍵節奏簡化為延遲後套用）
    if (aiPlan.weapon==="shotgun" && aiPlan.power===0) { aiPlan=null; endAction(); return; }
    if (!aiPlan.applied) { aiPlan.applied=true;
      const changes=(weapon!==aiPlan.weapon)+(fuse!==aiPlan.fuse)+(bounceHigh!==aiPlan.bounce);
      weapon=aiPlan.weapon; fuse=aiPlan.fuse; bounceHigh=aiPlan.bounce; selectTimer=changes*16/50; // 每項切換16tick、已正確不延遲（0x2e03a，v16）
      if (aiPlan.mouseTarget) { mouseTarget=aiPlan.mouseTarget; needTarget=false; }
      pushHud(); return; } // 16tick按鍵節奏（0x2e03a）
    if (selectTimer>0) return;
    if (["airstrike","teleport"].includes(weapon) && aiPlan.applied) {
      aiPlan=null; aiTimer=0; if (!fire(1)) endAction(); return; } // 目標型武器直接確認（A2-25），失敗必換回合（v10）
    active.aimTick=(active.aimTick||0)+dt*50;
    if (active.aimTick>=4) { active.aimTick=0; // 瞄準每4tick一步（0x2dea0）
      if (active.aimStep<aiPlan.step) active.aimStep++;
      else if (active.aimStep>aiPlan.step) active.aimStep--; }
    if (active.aimStep!==aiPlan.step) return;
    if (aiPlan.weapon==="shotgun") { const pw=aiPlan.power; aiPlan=null; aiTimer=0; charging=false; power=0; active._aiMoveCount=0; if(!fire(pw))endAction(); return; } // AI霰彈power17立即發射（0x2deab，v16）
    // 蓄力過程可見
    if (!aiPlan.charging) { aiPlan.charging=true; charging=true; power=0; chargeTicks=0; chargeVoiceDone=false; }
    power=Math.min(aiPlan.power, power+dt/(68/50)); pushHud(); // 蓄力68tick滿（0x1a632，v16）
    if (!Number.isFinite(aiPlan.power) || !Number.isFinite(aiPlan.step)) { aiPlan=null; aiTimer=0; charging=false; power=0; endAction(); return; } // AI計劃NaN不卡蓄力（v10）
    if (power>=aiPlan.power) { const pw=aiPlan.power; aiPlan=null; aiTimer=0;
      charging=false; power=0; active._aiMoveCount=0; if (!fire(pw)) endAction(); } // AI開火失敗必換回合（v10）
  }
  let ambientTimer=8, mousePauseCam=0, lastMouseX=0, lastMouseY=0;
  function dispatchVoice() { // 語音分派優先序（0x1d660）：60>15>2/19>54>38>9>0>57>39>24>41>27/35/36
    const f=voiceFlags; voiceFlags={}; const x=active&&active.x;
    if (["airstrike","cluster","banana","minigun","uzi"].includes(weapon)) { delete f.big; delete f.samePose; delete f.nearEnemy; } // pose清除集合（0x1d682，C1-02）
    if (deathFlag) { delete f.big; delete f.enemy; delete f.again; delete f.samePose; deathFlag=false; } // 分派前死亡清除（0x1d6af，C1-03）
    if (voiceDmgOther>voiceDmgSelf) delete f.self; // 段15門檻：他人總和>自傷不播（0x1d649，C1-03）
    voiceDmgSelf=0; voiceDmgOther=0;
    if (f.firstEnemy && !enemyVoiceSaid) { enemyVoiceSaid=true; sfx(60,1,x); } // 段60一次性（0x1d6fb）
    else if (f.self) sfx(15,1,x);
    else if (f.same) sfx(Math.random()<0.5?2:19,1,x);
    else if (f.big) sfx(54,1,x);
    else if (f.drown) sfx(38,1,x);
    else if (f.samePose) sfx(9,1,x);
    else if (f.revenge) sfx(0,1,x);
    else if (f.water) sfx(57,1,x);
    else if (f.again) sfx(39,1,x);
    else if (f.nearSame) sfx(24,1,x);
    else if (f.nearEnemy) sfx(41,1,x);
    else if (f.enemy) sfx([27,35,36][Math.floor(Math.random()*3)],1,x);
  }
  function update(dt) {
    if (!Number.isFinite(dt) || dt<=0) return;
    if (paused || pPaused) return; // P暫停（0x131fe）
    // 計時器NaN看門狗：任一NaN都可能凍結phase/AI/intro（v10）
    if (!Number.isFinite(introTimer)) introTimer=0;
    if (!Number.isFinite(busyTimer)) busyTimer=0;
    if (!Number.isFinite(busyDelay)) busyDelay=0;
    if (!Number.isFinite(retreatTimer)) retreatTimer=0;
    if (!Number.isFinite(bannerTimer)) bannerTimer=0;
    if (!Number.isFinite(matchTime)) matchTime=MATCH_SEC;
    if (!Number.isFinite(selectTimer) || selectTimer<0) selectTimer=0;
    if (!Number.isFinite(mineArmTimer)) mineArmTimer=0;
    if (!Number.isFinite(chargeTicks)) chargeTicks=0;
    if (!Number.isFinite(camX)) camX=camTargetX=0;
    if (!Number.isFinite(camY)) camY=camTargetY=0;
    if (!Number.isFinite(zoom) || zoom<=0) zoom=zoomTarget=1;
    gameTime += dt; if (mode==="battle") { elapsedTicks += dt*50; turnElapsed += dt*50; }
    if (mineArmTimer>0) mineArmTimer-=dt;
    if (delCooldown>0) delCooldown-=dt; if (pCooldown>0) pCooldown-=dt; if (fKeyCooldown>0) fKeyCooldown-=dt;
    if (mode==="battle") { // trigger只在戰鬥生成，不串到over/menu（v10）
      for (const q of [...pendingShots]) { q.t-=dt; if (q.t<=0) { try { q.fn(); } catch(e) {} } }
      pendingShots=pendingShots.filter(q=>q.t>0 && Number.isFinite(q.t)); }
    if (mode==="battle" && airStrikeTimer>0) { airStrikeTimer-=dt;
      if (airStrikeTimer<=0 && airStrikeData) { const {x:tx,dir,owner}=airStrikeData; airStrikeData=null;
        projectiles=projectiles.filter(p=>!(["airbomb","clusterlet"].includes(p.type)&&(p.slot??0)>=1&&(p.slot??0)<=8));
        for (let i=0;i<8;i++) projectiles.push({type:"airbomb",slot:i+1,x:tx-dir*112+dir*i*16,y:-i*10,
          vx:dir*unitToPx(256),vy:unitToPx(1),fuse:null,spin:0,age:0,owner}); fx("star",tx,10,{life:0.3}); } } // 空襲生成星芒（v15）vy=1單位（0x25d3c）
    for (const q of pendingSfx) { q.t-=dt; if (q.t<=0) sfx(q.seg,q.vol,q.x); }
    pendingSfx = pendingSfx.filter(q=>q.t>0);
    if (selectTimer>0) { selectTimer-=dt; if (selectTimer<=0) selectTimer=0; } // clamp浮點殘值（A3-01）
    if (mode==="battle" && !introMusicDone) {
      if (introTimer>0) introTimer-=dt;
      if (introTimer<=0) { introMusicDone=true; const ts=themeSong(); if(ts) AudioSys.playMusic(ts); } // 火星wo-mars未附檔（v23）
    }
    if (remapTimer > 0) remapTimer -= dt;
    if (bannerTimer > 0) { bannerTimer -= dt;
      if (bannerTimer <= 0) { if (bannerQueue.length) { if (hooks.onBanner) hooks.onBanner(bannerQueue.shift()); bannerTimer=1.6; }
        else if (hooks.onBanner) hooks.onBanner(""); } }
    // 鏡頭移位平滑以tick計（差值>>3，0x1691e）
    camTickAcc = Math.min(5,(Number.isFinite(camTickAcc)?camTickAcc:0) + dt*50);
    while (camTickAcc>=1) { camTickAcc-=1;
      camX += (camTargetX-camX)/8; camY += (camTargetY-camY)/8;
      if (windDisp!==wind) windDisp += Math.sign(wind-windDisp); // 顯示每tick移1（0x12f35）
    }
    if (mode==="battle" && weapon==="girder" && phase==="aim") { // 僅鋼樑模式margin平移、無一般邊緣捲動（0x147b5，v16）
      const mx=mouse.wx-camTargetX, my=mouse.wy-camTargetY;
      if (mx<32) camTargetX=clampCamX(mouse.wx-32); else if (mx>viewW()-32) camTargetX=clampCamX(mouse.wx-(viewW()-32));
      if (my<32) camTargetY=clampCamY(mouse.wy-32); else if (my>viewH()-32) camTargetY=clampCamY(mouse.wy-(viewH()-32)); }
    window.__wormsCamX = camX;
    if (zoom!==zoomTarget) { const step=0x600/0x10000*dt*50; // M鍵漸變縮放約43tick（0x12f89）
      zoom += clamp(zoomTarget-zoom,-step,step); if (Math.abs(zoomTarget-zoom)<0.01) zoom=zoomTarget; }
    if (Math.abs(camTargetX-camX)<0.5) camX=camTargetX;
    if (Math.abs(camTargetY-camY)<0.5) camY=camTargetY;
    { const prevPhase=shakePhase; shakePhase=(shakePhase+dt*50*32)%256; if (shakePhase<prevPhase) { shakeAmp=Math.trunc(shakeAmp*160/256); if (shakeAmp<128) shakeAmp=0; } } // 相位回捲衰減（0x16a9b）
    if (mode !== "battle") return;
    if (introTimer<=0 && !replayPlay) matchTime -= dt; // 前端/intro/重播不扣（0x14e08）
    if (matchTime <= 0 && !matchEnding) {
      if (options.suddenDeath && !suddenDeathUsed && aliveWorms(0).length && aliveWorms(1).length
          && hooks.onSuddenDeathAsk) {
        matchTime = 0; paused = true;
        try { hooks.onSuddenDeathAsk(); } catch(e) { paused=false; matchEnding=true; phase="busy"; busyTimer=0; } // hook例外不永遠paused（v10）
      } else { matchTime = 0; matchEnding = true;
        banner(STR.matchEnd); phase = "busy"; busyTimer = 0; } // 比賽結束無段45呼叫點（C1-09）
    }
    if (matchEnding && !projectiles.length && !entities.some(e=>e.type!=="mine")) { checkEnd(); return; } // 地雷不卡結束（F25）
    // 環境聲段17計數器[0x5e9e0]查無寫入點，原版可能不可達，待證據不自創計時播放（v8 C11）
    // 閒置語音依剩餘時間（v4 C16）
    idleVoiceTimer -= dt;
    if (idleVoiceTimer <= 0) { idleVoiceTimer = 72/50; // 閒置動畫週期72tick（0x1ce22，C1-19）
      if (phase==="aim" && active && active.alive && active.grounded && isFinite(turnTime)) {
        const remainTicks=turnTime*50; // 剩餘時間門檻（0x1ce15，C1-19）
        if (remainTicks>500) sfx(Math.random()<0.5?28:48,1,active.x);
        else if (remainTicks>150) sfx(34,1,active.x);
      } }
    if (deathTimer>0) { deathTimer-=dt;
      if (deathTimer<=0) sfx(Math.random()<0.5?1:47,1,deathWorm?deathWorm.x:(active&&active.x)); } // 死亡語音1/47隨機、死蟲聲像（0x1d9f0，C1-01）
    if ((uziFiring||miniFiring) && active && active.alive) {
      const mini = miniFiring, total = mini?24:14, spread = mini?4:2;
      // 計數器節奏（0x27d0c）：烏茲84起%6、迷你72起%3，首發第6/3tick
      if (update._burstCounter===undefined) update._burstCounter=mini?72:84;
      update._burstAcc=Math.min(10,(Number.isFinite(update._burstAcc)?update._burstAcc:0)+dt*50);
      while (update._burstAcc>=1 && (uziFiring||miniFiring)) { update._burstAcc-=1;
        update._burstCounter--;
        const c=update._burstCounter;
        if (mini ? c%2===1 : (c&3)===3) sfx(21,1,active.x); // 連射音相位滿基準
        if (mini ? c%3===0 : c%6===0) {
          if (mini) miniShots++; else uziShots++;
          const shots = mini?miniShots:uziShots;
          const v=aimVector(), a=Math.atan2(v.y,v.x)+(Math.floor(Math.random()*(spread*2+1))-spread)*2*Math.PI/256;
          const bv={x:Math.cos(a),y:Math.sin(a)}, bd=dir30Of(bv); // 散佈後dir30x400（0x27b5e）
          if (projectiles.filter(q=>["uzi","minigun"].includes(q.type)).length<8) projectiles.push({type:mini?"minigun":"uzi",
            x:(active._px??active.x)+(active.facing>0?3:-5)+dir30Of(v).x*0.2, y:(active._py??active.y)-5+dir30Of(v).y*0.2+1, // prev座標生成（0x27b85，v16）
            vx:unitToPx(bd.x*400),vy:unitToPx(bd.y*400),spin:0,age:0,owner:active}); fx("star",active.x+active.facing*14,active.y-6+dir30Of(v).y*0.4,{life:0.14,size:12}); // 烏茲/迷你逐發槍口星芒（v15）
          if (shots>=total) { uziFiring=false; miniFiring=false; update._burstCounter=undefined;
            phase="busy"; busyTimer=0; }
        } }
    } else { update._burstCounter=undefined;
      if ((uziFiring||miniFiring) && (!active || !active.alive)) { uziFiring=false; miniFiring=false;
        if (phase==="firing") { phase="busy"; busyTimer=0; } } } // 連射中死亡必離開firing（v10卡住）
    if (!["aim","busy","busy2","retreat","firing","drilling"].includes(phase)) { phase="busy"; busyTimer=0; } // 未知phase看門狗（v10）
    if (active && !active.alive && ["aim","retreat","firing","drilling","busy2"].includes(phase)) {
      charging=false; power=0; uziFiring=false; miniFiring=false; phase="busy"; busyTimer=0; } // 死active不留在可操作phase（v10）
    if (phase==="drilling" && (!drillEntity || drillEntity.dead)) { phase="busy"; busyTimer=0; } // drilling無實體看門狗（v10）
    if (phase==="firing" && !uziFiring && !miniFiring) { phase="busy"; busyTimer=0; } // firing無連射看門狗（v10）
    if (!replayPlay) { // 重播播放凍結物理/實體/爆炸（B42）
      if (introTimer<=0) { updateAI(dt); moveActive(dt); } // intro期間凍結AI/移動（A3-11）
      updateWorms(dt); updateProjectiles(dt); updateEntities(dt);
    }
    if (replayRec && !replayPlay && replayRec.frames.length<16000) { // 固定50tick取樣
      replayRec.recAcc=Math.min(10,(Number.isFinite(replayRec.recAcc)?replayRec.recAcc:0)+dt*50);
      while (replayRec.recAcc>=1 && replayRec.frames.length<16000) { replayRec.recAcc-=1;
        replayRec.frames.push({worms:worms.map(w=>({x:w.x,y:w.y,hp:w.hp,alive:w.alive,facing:w.facing})),
          proj:projectiles.map(p=>({type:p.type,x:p.x,y:p.y,vx:p.vx,vy:p.vy})), camX, camY}); } }
    if (!replayPlay) { // 爆炸延遲結算佇列
      for (const ex of [...explosions]) { const prev=ex.age; ex.age+=dt*50; // 快照迭代（A3-24）
        if (prev<2 && ex.age>=2) settleExplosion(ex);
        if (prev<5 && ex.age>=5) carveExplosion(ex); }
      explosions = explosions.filter(ex=>ex.age<10); }
    if (replayPlay && (!replayPlay.frames || !replayPlay.frames.length || !Number.isFinite(replayPlay.t))) replayPlay=null; // 空重播不卡（v10）
    if (replayPlay) { replayPlay.t+=dt; replayFlash+=dt;
      const idx=Math.min(replayPlay.frames.length-1, Math.floor(replayPlay.t*50));
      const fr=replayPlay.frames[idx];
      if (fr) { fr.worms.forEach((fw,i)=>{ if (worms[i]) { worms[i].x=fw.x; worms[i].y=fw.y; worms[i].facing=fw.facing; } });
        replayPlay.proj=fr.proj; camTargetX=clampCamX(fr.camX); camTargetY=clampCamY(fr.camY); }
      if (idx>=replayPlay.frames.length-1 || replayPlay.t>replayPlay.frames.length/50+0.5) {
        // 還原結算後狀態
        if (replayPlay.endState) replayPlay.endState.forEach((fw,i)=>{ if (worms[i]) Object.assign(worms[i],fw); });
        if (replayPlay.endEntities) entities=replayPlay.endEntities;
        if (replayPlay.endProjectiles) projectiles=replayPlay.endProjectiles;
        if (replayPlay.endAmmo) ammo=JSON.parse(JSON.stringify(replayPlay.endAmmo),(k,v)=>v==="__inf"?Infinity:v);
        if (replayPlay.endWeapon) { weapon=replayPlay.endWeapon; fuse=replayPlay.endFuse; bounceHigh=replayPlay.endBounce; }
        if (replayPlay.endMask) { mask.set(replayPlay.endMask);
          const tc=terrainCanvas.getContext("2d"); tc.clearRect(0,0,WORLD_W,TERRAIN_H);
          tc.drawImage(replayPlay.endTerrain,0,0); }
        replayPlay=null; phase="busy"; busyTimer=0; if(!checkEnd()) beginTurn(); } } // 播完才beginTurn一次（F55）
    if (Object.keys(voiceFlags).length && !explosions.length) dispatchVoice();
    for (const p of particles) { p.life-=dt;
      if (p.boom) { p.age=(p.age||0)+dt*50; p.frame=Math.min(9,Math.floor(p.age)); }
      else if (p.phys) { p.vy+=GRAV*dt; p.x+=p.vx*dt; p.y+=p.vy*dt;
        if (p.typeB) p.ageTicks=(p.ageTicks||0)+dt*50*4;
        const hitMask=worms.some(w=>w.alive&&!w.tumble&&p.y>=w.y-9&&p.y<=w.y+1&&Math.abs(p.x-w.x)<=6); // 粒子查蟲遮罩（A1-10）
        if (solid(p.x,p.y)||hitMask) { p.bounces++; if (!p.typeB && p.bounces>5) p.life=0;
          else { p.vy=-p.vy/3; p.vx=-p.vx/3; } } }
      else if (p.fx) { p.age=(p.age||0)+dt; p.x+=p.vx*dt; p.y+=p.vy*dt; } // v15素材粒子不加重力
      else { p.vy+=GRAV*0.55*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; } }
    for (const p of particles) if (p.phys && p.y>382 && p.x>=0 && p.x<=960 && !p._splashed) { p._splashed=true; p.life=Math.min(p.life,0.05); if (Math.random()<0.08) fx(theme==="hell"?"lavaFx":"splash",p.x,382,{life:0.4,size:16}); } // 粒子入水小水花（v18）
    particles = particles.filter(p=>p.life>0 && Number.isFinite(p.x) && Number.isFinite(p.y)
      && p.x>-64 && p.x<WORLD_W+64 && p.y>-128 && p.y<WORLD_H+64); // life999粒子出界清除，不拉鏡頭（v10）
    for (const f of floaters) { f.life-=dt; f.y-=30*dt; } // 傷害數字上升
    floaters = floaters.filter(f=>f.life>0);
    if (phase==="retreat") { retreatTimer-=dt; pushHud();
      if (retreatTimer<=0) { phase="busy"; busyTimer=0; } }
    if (charging && (!active || !active.alive)) { charging=false; power=0; } // 蓄力中死亡取消（v10）
    if (charging && !isAI(turnTeam)) { chargeTicks+=dt*50;
      const powerVal=Math.min(152,16+Math.floor(chargeTicks)*2); // power>150才開火，滿152（0x1a632）
      power=(powerVal-16)/136;
      if (!chargeVoiceDone && chargeTicks<=1 && ["bazooka","homing","grenade","cluster","banana"].includes(weapon)) { chargeVoiceDone=true; sfx(SFX.chargeVoice,1,active.x); } // power==16起始tick、5種type（0x1a5bc，C1-20）
      if (powerVal>150) { charging=false; fx("star",active.x,active.y-14,{life:0.25}); fire(1); } pushHud(); } // 蓄力滿星芒（v15）
    if (isFinite(turnTime) && phase!=="busy2" && phase!=="retreat" && !replayPlay && introTimer<=0) { // intro/撤退不扣回合計時（0x17b24，v16）
      const prevSec=Math.ceil(turnTime); turnTime-=dt;
      if (Math.ceil(turnTime)!==prevSec && turnTime<=6 && turnTime>0 && phase==="aim" && !matchEnding && active) sfx(SFX.confirm,1,active.x); // 倒數段30閘門（0x1a29d，C1-09/C27推定）
      if (turnTime<=0) { turnTime=0;
        if (phase==="aim") { if (active) AudioSys.playSfx(SFX.timeUp,1,active.x); banner("時間到！"); entities=entities.filter(e=>e.type!=="ninja"&&e.type!=="bungee"); endAction(); } // 時間到收繩（v22）
        else if (["firing","drilling","busy2"].includes(phase)) {
          charging=false; power=0; uziFiring=false; miniFiring=false; shotsLeft=0;
          if (drillEntity) { drillEntity.dead=true; drillEntity=null; }
          phase="busy"; busyTimer=0; } } // 回合時間到必離開所有可操作phase（v10）
    }
    if (phase==="aim" || phase==="retreat" || phase==="firing" || phase==="drilling") {
      pushHud();
    } else if ((phase==="busy" || phase==="busy2") && !replayPlay) { // 重播中鎖phase
      busyTimer+=dt;
      const activeEvents = projectiles.length || pendingShots.length || airStrikeTimer>0 ||
        uziFiring || miniFiring || entities.some(e=>e.type!=="mine") || explosions.length ||
        worms.some(w=>w.alive&&(!w.grounded||Math.abs(w.vx)>=8||Math.abs(w.vy)>=8)); // pendingShots未生成不結算換回合（v10卡住主因之一）
      if (activeEvents) busyDelay=50/50; else busyDelay-=dt; // 事件延遲e230=50tick（0x17950）
      if (busyTimer>30) { explosions=[]; projectiles=[]; pendingShots=[]; airStrikeTimer=-1; airStrikeData=null;
        entities=entities.filter(e=>e.type==="mine"); uziFiring=false; miniFiring=false; drillEntity=null;
        charging=false; power=0; replayRec=null;
        for (const w of worms) if (w.alive && (!Number.isFinite(w.vx)||!Number.isFinite(w.vy))) { w.vx=0; w.vy=0; w.grounded=true; }
        busyDelay=0; } // 防卡看門狗：busy逾30秒強制結算（HTML5追加，v10流程卡住修復）
      if (!activeEvents && busyDelay<=0 && busyTimer>0.2) {
        settlePending();
        entities=entities.filter(e=>e.type==="mine");
        const deathsThisShot = killCount - (replayRec?replayRec.deaths0:killCount);
        if (replayRec && deathsThisShot>=2 && replayRec.frames.length>0 && !replayPlay && !attract && options.replay) {
          // 雙殺才重播（0x17915），延遲後快照幀重演
          replayPlay={frames:replayRec.frames, t:0, proj:[],
            endState:worms.map(w=>({x:w.x,y:w.y,vx:w.vx,vy:w.vy,hp:w.hp,pending:w.pending,dispHp:w.dispHp,alive:w.alive,facing:w.facing,grounded:w.grounded,tumble:w.tumble})),
            endEntities:entities.map(e=>({...e})), endProjectiles:projectiles.map(p=>({...p})),
            endAmmo:JSON.parse(JSON.stringify(ammo,(k,v)=>v===Infinity?"__inf":v)), endWeapon:weapon, endFuse:fuse, endBounce:bounceHigh,
            endMask:mask.slice(), endTerrain:(()=>{const c=document.createElement("canvas");
              c.width=WORLD_W;c.height=TERRAIN_H;c.getContext("2d").drawImage(terrainCanvas,0,0);return c;})(),
            startMask:replayRec.startMask, startTerrain:replayRec.startTerrain};
          if (replayPlay.startMask) { mask.set(replayPlay.startMask);
            const tc=terrainCanvas.getContext("2d"); tc.clearRect(0,0,WORLD_W,TERRAIN_H);
            tc.drawImage(replayPlay.startTerrain,0,0); } // 地形還原先clear（B43）
          replayRec=null; replayFlash=0;
        } else { replayRec=null;
          if (phase==="busy2" && shotsLeft>0 && active && active.alive && ammo[turnTeam].shotgun>0) { phase="aim"; pushHud(); } // 第二槍前置檢查（v10）
          else if (!checkEnd()) beginTurn(); }
      }
    }
    // 鏡頭包圍盒跟隨（ACTION TRACKING 0x14865）
    if (options.tracking && mousePauseCam<=0) {
      const pts=[];
      for (const w of worms) if (w.alive && (Math.hypot(w.vx,w.vy)>=25 || w===active)) pts.push(w);
      for (const p of projectiles) if (Math.hypot(p.vx,p.vy)>=50) pts.push(p); // 高速投射物（0x14865）
      for (const p of particles) if (p.phys && Math.hypot(p.vx||0,p.vy||0)>=25) pts.push(p);
      for (const ex of explosions) pts.push(ex); // 靜態地雷/實體不拉鏡頭
      if (pts.length) {
        const xs=pts.map(p=>p.x), ys=pts.map(p=>p.y);
        centerCamOn((Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2);
      }
    }
    if (mousePauseCam>0) mousePauseCam-=dt;
  }

  /* ---------- 繪製 ---------- */
  const animEntry = i => (img._data&&img._data.animTable&&img._data.animTable[i])||null; // 0x5b38e
  const animFrame = (i,tick) => { const e=animEntry(i); if(!e) return null;
    const [st,en,step]=e, len=Math.abs(en-st); if(!len) return st;
    return st+Math.sign(en-st||1)*(Math.floor(Math.abs(tick)/(16/Math.max(1,Math.abs(step))))%len); };
  // v12: 表驅動段幀（0x5b38e）：tick以step推進、end不含、反向段step<0
  const animSegFrame = (i,tick,loop=false) => { const e=animEntry(i);
    const FALLBACK={12:[520,530,4],13:[260,303,4],14:[560,582,4],15:[420,438,4],23:[320,339,4],24:[339,320,-3]};
    const [st,en,step]=e||FALLBACK[i]||[0,5,4], len=Math.abs(en-st); if(!len) return st;
    let k=Math.floor(Math.abs(tick)*Math.abs(step)/16); k=loop?k%len:Math.min(len-1,k);
    return st+Math.sign(en-st||1)*k; };
  function drawSprite(frame, x, y, flip=false, scale=1) {
    if (!img.worms || !Number.isFinite(frame)) return; // 缺sprite不炸render（v10）
    frame=Math.round(frame);
    if (img._data&&img._data.spriteNonempty&&!img._data.spriteNonempty.has(frame)) frame=0; // 空格幀fallback（v11 spriteFrames）
    const cols=(img._data&&img._data.spriteGeom&&img._data.spriteGeom.cols)||20; // sprite_frames cols驅動（v19，原硬編碼20）
    const sx = (frame % cols) * 16, sy = Math.floor(frame / cols) * 16;
    ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img.worms, sx, sy, 16, 16, -8*scale, -16*scale, 16*scale, 16*scale);
    ctx.restore();
  }
  function drawFont1(text, x, y, scale=1) { // 原版8x8字距8 // 原版 FONT1 8x8 字格 (char-0x20)*8
    if (!img.font1) return false;
    const str = String(text).toUpperCase();
    let cx = x - str.length*8*scale/2;
    for (const ch of str) {
      const idx = ch.charCodeAt(0) - 0x20;
      const fs=(img._data&&img._data.fontSpec&&img._data.fontSpec.FONT1)||{count:60,empty:[0,3,4,6,28,30,59]};
      if (idx > 0 && idx < fs.count && !fs.empty.includes(idx)) // FONT1 count/empty由reference_tables驅動（v19）
        ctx.drawImage(img.font1, idx*8, 0, 8, 8, cx, y, 8*scale, 8*scale);
      cx += 8*scale;
    }
    return true;
  }
  const FRONT_CHARSET=" ABCDEFGHIJKLMNOPQRSTUVWXYZ       1234567890  ()\"%+*'-./? =@:!"; // 0x5e678
  function drawFrontFnt(text,x,y,variant=0){ if(!img.frontfnt) return false;
    const cs=(img._data&&img._data.fontSpec&&img._data.fontSpec.FRONTFNT&&img._data.fontSpec.FRONTFNT.charset)||FRONT_CHARSET;
    const str=String(text).toUpperCase().replace(/_/g,"-"); let cx=x-str.length*10/2;
    for(const ch of str){ const idx=cs.indexOf(ch);
      if(idx>0) ctx.drawImage(img.frontfnt,(idx%32)*10,Math.floor(idx/32)*10+(variant?20:0),10,10,cx,y,10,10);
      cx+=10; } return true; } // FRONTFNT 10x10雙色變體（v11 engine接）
  function wormFrame(w) {
    const hold = {bazooka:20, homing:20, grenade:0, cluster:0, shotgun:40, uzi:760, minigun:780,
      firepunch:60, dragonball:60, dynamite:0, mine:0, airstrike:0, teleport:0, shotgunSeg:[340,360,380],
      blowtorch:80, drill:100, girder:100, kamikaze:0, prod:0, skip:0, surrender:0, banana:0, sheep:0, ninja:880, bungee:880}; // select state start（0x18abf-0x18ef9，v12）
    const seg = w.aimStep>16?2:w.aimStep<-16?1:0; // 瞄準三段中/下更正（0x1bab7）
    if (charging && w===active && (weapon==="grenade"||weapon==="cluster"||weapon==="banana")) return 500+Math.min(14,Math.floor(power*15)); // 蓄力state5/37/55幀500-514（0x5b38e，v12）
    if (charging && w===active && (weapon==="bazooka"||weapon==="homing")) return 20+Math.min(4,Math.floor(power*5)); // 蓄力持姿20-24依power（v14）
    if (w.fireAnim>0 && w===active) {
      const fa={bazooka:[131,151,171][seg],homing:[131,151,171][seg], // state44-46同段trigger134/154/174（0x5b38e，v12）
        grenade:500,cluster:500,banana:900,shotgun:[340,360,380][seg],uzi:[800,820,840][seg],
        minigun:[582,610,638][seg],firepunch:180,dragonball:540,prod:667,kamikaze:460,
        blowtorch:[120,140,160][seg],drill:200,teleport:320};
      const len={grenade:15,cluster:15,banana:16,shotgun:15,kamikaze:31,drill:15,firepunch:7,dragonball:12,prod:11,blowtorch:11}[weapon]||7; // 段長=end-start（v12）
      if (weapon==="uzi") return [801,821,841][seg]+Math.min(18,Math.floor((w.fireAnimTotal-w.fireAnim)*50*3/16)); // 起幀+1 step3（0x18302，v16）
      if (weapon==="minigun") return [583,611,639][seg]+Math.min(27,Math.floor((w.fireAnimTotal-w.fireAnim)*50/4)); // 起幀583（0x18366，v16）
      if (fa[weapon]!==undefined) {
        const total=w.fireAnimTotal||0.35;
        return fa[weapon]+Math.min(len-1,Math.floor((total-w.fireAnim)/total*len)); }
    }
    const ropeEnt = entities.find(e=>(e.type==="ninja"||e.type==="bungee")&&e.worm===w&&!e.dead);
    if (ropeEnt) { const ang=Math.atan2((w.y-8)-ropeEnt.y,w.x-ropeEnt.x); // state64-66幀880-892依擺盪角全可達（v22）
      return 880+((Math.floor((ang+Math.PI)/(2*Math.PI)*13)%13)+13)%13; }
    const drillEnt = entities.find(e=>(e.type==="blowtorch"||e.type==="drill")&&e.worm===w);
    if (drillEnt) { const elapsed=drillEnt.tick||0; // cycle幀（v16）
      if (drillEnt.type==="drill") return elapsed<60 ? 200+Math.min(14,Math.floor(elapsed/4))
        : 206+Math.min(8,Math.floor(((elapsed-60)%36)/4)); // 首cycle60後206-214重複36（0x1c223）
      const base=[120,140,160][seg];
      if (elapsed>=424) return base+11-Math.min(11,Math.floor((elapsed-424)/4)); // 反向44tick（0x19c11）
      return elapsed<44 ? base+Math.min(10,Math.floor(elapsed/4))
        : base+6+Math.min(4,Math.floor(((elapsed-44)%20)/4)); } // 首cycle44後126-130重複20（0x1c8a1）
    const kamEnt = entities.find(e=>e.type==="kamikaze"&&e.worm===w);
    if (kamEnt) return kamEnt.windup>0 ? 460+Math.min(30,Math.floor(kamEnt.count/4)) : 490+Math.floor(kamEnt.count/4)%2; // state32段460-490/state33衝刺490-491（0x5b38e，v12）
    const telEnt = entities.find(e=>e.type==="teleport"&&e.worm===w);
    if (telEnt) { const tt=telEnt.tick||0; // 確認後75tick才消失動畫、151後select幀（0x19dd6，v16）
      return tt<75 ? 0 : tt<151 ? 320+Math.min(18,Math.floor((tt-75)/4)) : 0; }
    if (w.hurtT>0 && w.grounded && !charging && !w.stateAnim) return 560+Math.min(21,Math.floor((88/50-w.hurtT)*50/4)); // 受傷state14全段560-581（0x5b38e，v12）
    if (w.stateAnim) return animSegFrame(w.stateAnim.kind,w.stateAnim.t); // 落地三態表驅動（0x5b38e，v12）
    if (!w.grounded) return w.tumble ? (theme==="snow"?311+Math.floor(w.anim*12.5)%4:303+Math.floor(w.anim*12.5)%8)
      : (w.vy<0?530:535)+Math.min(4,Math.floor(w.anim*12.5)%5); // 空中依vy分上升530/下降535（v14）
    if (w.tumble && Math.abs(w.vx)>=10) return 520+Math.floor(w.anim*12.5)%10; // 地面滑行state12 520-529（v12）
    if (w===active && ["aim","retreat","firing","busy","busy2","drilling"].includes(phase) && hold[weapon]!==undefined) {
      if (w.crouch>0) return 520+Math.min(9,Math.floor((0.4-w.crouch)*12.5)); // 蹲伏跳state12 520-529（v12）
      const moving = (keys.ArrowLeft||keys.ArrowRight) && phase!=="firing";
      const walkF = moving ? Math.floor((w.walkCounter||0)/4)%5 : 0; // 持姿段長5走路循環（0x5b38e，v12）
      let f = (weapon==="shotgun" ? [340,360,380][seg] : hold[weapon]) + walkF; // state7-9霰彈三段（v12）
      w._slopeDy=0;
      { const gl=groundY(w.x-6,w.y-4), gr=groundY(w.x+6,w.y-4); // 坡度幀+5/+10全持姿段適用（0x1d1a3，v12）
        if (gl!==null&&gr!==null) { const sd=(gr-gl)*w.facing; // 坡度相對朝向（0x1da75/0x1da95 欄位正負，v17）
          if (sd>4) { f+=5; w._slopeDy=3; } else if (sd<-4) { f+=10; w._slopeDy=-1; } } } // 走路中亦套坡度子段+5/+10含walk幀（0x1d1a9，v17）；霰彈345-354在段內不溢出
      return f;
    }
    if (mode==="over" && w.alive) return animFrame(15,Math.floor(w.anim*100))??420+Math.floor(w.anim*25)%18; // 勝利state15 animFrame表驅動（v19接未呼叫函式）
    if (w===active && w.idleT>10 && turnElapsed>150) return 420+Math.floor(w.anim*12.5)%18; // 閒置state15 420-437（0x5b38e，v12）
    // 非作用蟲待機鏈state26-30：180-186(step4)→186(step16)→187(step8)→188-189→190-192（0x5b38e，v12）
    { const cyc=Math.floor(w.anim*12.5)%18; // step16/8停留（0x5b38e state27/28，v14）
      return cyc<7 ? 180+cyc : cyc<11 ? 186 : cyc<13 ? 187 : cyc<15 ? 188+(cyc-13) : 190+Math.min(2,cyc-15); }
  }
  function render() {
    const W = canvas.width, H = canvas.height;
    const vw = viewW(), vh = viewH();
    const scale = Math.min(W / vw, H / vh);
    const ox = (W - vw*scale)/2, oy = (H - vh*scale)/2;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle = theme === "hell" ? "#2a0805" : "#274b7a";
    ctx.fillRect(0,0,W,H);
    ctx.setTransform(scale,0,0,scale,ox,oy);
    ctx.imageSmoothingEnabled = false;
    if (mode === "setup" || mode === "menu") {
      // v21清理：選單只留乾淨漸層底，SC展示圖/WLOGO/KODATA/SCORB不在正常選單疊圖
      // （素材保留於展示模式與說明總覽；原v11/v14/v19疊圖造成截圖混亂）
      const g = ctx.createLinearGradient(0,0,0,VIEW_H);
      g.addColorStop(0,"#274b7a"); g.addColorStop(1,"#101f38");
      ctx.fillStyle = g; ctx.fillRect(0,0,VIEW_W,VIEW_H);
      return;
    }
    // 背景層（視差平鋪）
    const far = theme==="hell" ? img.back2 : img.layer3; // layer3載入0x106c3/back2（v18逐層）
    const near = theme==="hell" ? img.back1 : img.layer2; // layer2載入0x106b4/back1
    { const sg=ctx.createLinearGradient(0,0,0,VIEW_H); // 天空底色漸層襯layer透明區（v18）
      sg.addColorStop(0,theme==="hell"?"#3a0d06":"#274b7a"); sg.addColorStop(1,theme==="hell"?"#120302":"#14102a");
      ctx.fillStyle=sg; ctx.fillRect(0,0,vw,VIEW_H); }
    for (const [im, par, y, h] of [[far,1/3,140,192],[near,2/3,196,192]]) { // 視差x/y同比例（layer載入0x106b4/0x10783，v15）
      if (!im) continue;
      const off = -((camX*par) % 864);
      ctx.save(); ctx.globalAlpha = par<0.5 ? (theme==="hell"?0.85:0.75) : 1; // 遠景主題alpha（v18）
      for (let x=off-864, k=0; x<vw+864; x+=432, k++) { // 鏡像交替平鋪消接縫（v18）
        if (k%2) { ctx.save(); ctx.translate(x+432,y-camY*par); ctx.scale(-1,1); ctx.drawImage(im,0,0,432,h); ctx.restore(); }
        else ctx.drawImage(im, x, y - camY*par, 432, h); }
      ctx.restore();
    }
    ctx.fillStyle = theme==="hell" ? "#4a0d06" : "#14102a";
    ctx.fillRect(0, 388 - camY, vw, VIEW_H-388 + camY);
    ctx.save(); ctx.translate(-camX+Math.sin(shakePhase*Math.PI/128)*shakeAmp/512, -camY+Math.sin((shakePhase+80)*Math.PI/128)*shakeAmp/1024); // 正弦震屏
    if (terrainCanvas) ctx.drawImage(
      remapTimer > 0 && remapCanvas ? remapCanvas : terrainCanvas, 0, 0);
    // 水 / 熔岩（5 層 × 8 幀）
    const frames = theme==="hell" ? lavaFrames : waterFrames;
    const sheet = theme==="hell" ? img.lavaSheet : img.waterSheet;
    const spec = img._data&&img._data.waveSpec&&(theme==="hell"?img._data.waveSpec.lava:img._data.waveSpec.water);
    const fw=(spec&&spec.frame_width)||216, fh=(spec&&spec.frame_height)||11; // water/lava_frames.json規格（v11）
    const fi = Math.floor(gameTime/0.06) % 8; // 60ms/幀
    const layers=(spec&&spec.layers)||5, fpl=(spec&&spec.frames_per_layer)||8; // water/lava_frames layers驅動（v19）
    for (let l=layers-1;l>=0;l--) {
      const im = frames[l] && frames[l][((l%2?fi-l*2:fi+l*2)%8+8)%8]; // 水/熔岩逐層反向相位（v17，80幀全用）
      ctx.save(); ctx.globalAlpha=0.55+l*0.11; // 五層逐層不透明度、水位376起（WATER 0x108fd，v18）
      const xo=(l%2?-1:1)*((fi*3+l*17)%fw); // 逐層水平相位偏移（v18）
      for (let x=-fw;x<WORLD_W+fw;x+=fw) {
        if (im) ctx.drawImage(im, x+xo, TERRAIN_H - 24 + l*6, fw, fh);
        else if (sheet) { const fr2=spec&&spec.frame_rects&&spec.frame_rects[l*fpl+(((l%2?fi-l*2:fi+l*2)%fpl+fpl)%fpl)];
          ctx.drawImage(sheet,fr2?fr2.sx:0,fr2?fr2.sy:(l*fpl+fi)*fh,fw,fh,x+xo,TERRAIN_H-24+l*6,fw,fh); } // frame_rects驅動整表備援（v19）
      }
      ctx.restore();
    }
    ctx.fillStyle = theme==="hell" ? "rgba(255,150,60,0.55)" : "rgba(180,230,255,0.55)";
    ctx.fillRect(0, TERRAIN_H-24, WORLD_W, 1); // 水面/熔岩面高光線（v18）
    { const wg=ctx.createLinearGradient(0,TERRAIN_H+6,0,WORLD_H); // 水下漸層（v18）
      wg.addColorStop(0,theme==="hell"?"#7a2408":"#185496"); wg.addColorStop(1,theme==="hell"?"#2a0805":"#0a2a4a");
      ctx.fillStyle=wg; ctx.fillRect(0, TERRAIN_H+6, WORLD_W, WORLD_H-TERRAIN_H-6); }
    // 地面影子（裝飾層，v18）：實體/蟲/投射物橢圓影
    ctx.save(); ctx.fillStyle="rgba(0,0,0,0.28)";
    for (const e of entities) if (["mine","dynamite"].includes(e.type)) { ctx.beginPath(); ctx.ellipse(e.x,e.y+3,8,2,0,0,Math.PI*2); ctx.fill(); }
    for (const w of worms) if (w.alive && w.grounded) { ctx.beginPath(); ctx.ellipse(w.x,w.y+3,9,2.5,0,0,Math.PI*2); ctx.fill(); }
    for (const p of projectiles) { const gy=groundY(p.x,p.y); if (gy!==null && gy-p.y<120) { ctx.globalAlpha=0.28*(1-(gy-p.y)/120); ctx.beginPath(); ctx.ellipse(p.x,gy+1,5,1.5,0,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=1; } }
    ctx.restore();
    // 地雷/炸藥
    for (const e of entities) { if(!img.worms && ["deathanim","sheep","mine","dynamite","flame"].includes(e.type)) continue; // 缺sheet不炸render（v19盤點破圖防護）
      if (e.type==="deathanim") { drawSprite(220+Math.min(23,Math.floor((2.0-e.t)*12.5)), e.x, e.y+1, e.worm.facing<=0, 2.05); // 死亡依facing翻轉（A1-03/26）
        if (e.t<0.4) ctx.drawImage(img.worms,(79%20)*16,Math.floor(79/20)*16,16,16,e.x-8,e.y-36,16,16); // 死亡尾幀星芒79（v17）
        if (nameMode!==2 && !(nameMode===1 && e.worm.team!==nameModeTeam) && zoom<=1) {
          ctx.font=`bold 10px ${FONT_STACK}`; ctx.textAlign="center";
          ctx.fillStyle=teams[e.worm.team].color; ctx.fillText(e.worm.name, e.x, e.y-40); } }
      if (e.type==="sheep") { const fr=860+Math.floor(gameTime*8)%12; drawSprite(fr,e.x,e.y+1,(e.vx||0)<=0,1); // 羊幀860-871（彈藥閘門，v20）
        if (Math.floor(gameTime*8)%12===0) ctx.drawImage(img.worms,(78%20)*16,Math.floor(78/20)*16,16,16,e.x-8,e.y-20,12,12); } // 羊跳星芒78（v17映射）
      if (e.type==="mine") { const fr=Math.floor((e.counter||0)/16)%8;
        ctx.save(); if (!e.preset && (e.armT||0)<1) ctx.globalAlpha=0.6; ctx.drawImage(img.worms,fr*16,357,16,7,e.x-4,e.y-4,16,7); ctx.restore(); // 地雷src y357、未武裝淡化（0x2ace8，v18）
        if (e.triggered && Math.floor(gameTime*8)%2===0) ctx.drawImage(img.worms,(75%20)*16,Math.floor(75/20)*16,16,16,e.x-8,e.y-18,16,16); } // 地雷觸發星芒75閃爍（v17）
      if (e.type==="dynamite") { // 紅炸藥16x13 ecx相位（0x27231，A1-14）
        const ft=Math.max(0,Math.floor(e.fuse*50));
        let ecx=8-2*Math.trunc(ft/50)+((ft>>2)&1); if (ecx<0) ecx+=2; ecx=clamp(ecx,0,9);
        ctx.save(); ctx.translate(e.vx>=0?e.x:e.x-14, e.y-11);
        if (e.vx<0) { ctx.translate(16,0); ctx.scale(-1,1); }
        ctx.drawImage(img.worms,64+ecx*16,194,16,13,0,0,16,13); ctx.restore(); if (ecx%2===0) ctx.drawImage(img.worms,(77%20)*16,Math.floor(77/20)*16,16,16,e.x-2,e.y-22,10,10); } // 炸藥引信火花星芒77（v18）
      if ((e.type==="ninja"||e.type==="bungee") && e.worm) { // 繩線（蟲幀880-892由wormFrame繪，避免重疊，v22）
        ctx.strokeStyle=e.type==="ninja"?"#eee":"#ffd75e"; ctx.lineWidth=1;
        ctx.beginPath(); ctx.moveTo(e.worm.x,e.worm.y-8); ctx.lineTo(e.x,e.y); ctx.stroke();
        ctx.fillStyle="#fff"; ctx.fillRect(e.x-1,e.y-1,2,2); }
      if (e.type==="flame") { const fc=Math.floor((32-e.t*50)/2); ctx.drawImage(img.worms,208+clamp(fc>>4,0,3)*16,(e.dir>0?441:432),16,5,e.x,e.y,16,5); } // 地面火焰方向/幀（A1-19）
    }
    // 蟲
    for (const w of worms) {
      if (!w.alive) continue;
      { // anchor套用（0x5b38e/0x1dfb3，A1-01/04）：依狀態dx/dy，左向鏡像dx
        let adx=0, ady=w._slopeDy||0;
        if (w.stateAnim) { const ae=animEntry(w.stateAnim.kind); if(ae){adx=ae[3];ady=ae[4];} else if (w.stateAnim.kind===13){adx=-4;ady=-2;} else if (w.stateAnim.kind===14){adx=-1;ady=-2;} else if (w.stateAnim.kind===12){adx=-3;} } // anchor由anim表驅動（0x5b38e v11）
        else if (entities.some(e=>e.type==="kamikaze"&&e.worm===w&&e.windup<=0)) adx=-8;
        else if (entities.some(e=>e.type==="teleport"&&e.worm===w)) adx=-1;
        else if (w===active && charging && ["grenade","cluster","banana"].includes(weapon)) ady=-3; // state5/37/55 anchor_y=-3（v17）
        else if (w===active && w.fireAnim>0 && ["bazooka","homing","blowtorch"].includes(weapon)) adx=-7; // state1-3/17-19/44-46 anchor_x=-7（0x5b38e，v12）
        else if (w===active && weapon==="uzi") adx=-4; // state40-42 anchor_x=-4（v12）
        else if (w===active && weapon==="minigun") adx=-1; // state48-50 anchor_x=-1（v12）
        else if (w.hurtT>0 && w!==active) { adx=-1; ady=-2; } // state14 anchor(-1,-2)（v12）
        else if (w===active && w.idleT>10) ady=0; // state15 anchor_y=0（v12）
        else if (w!==active && w.grounded && !w.tumble) ady=-2; // 待機鏈state26-30 anchor_y=-2（0x5b38e，v17）
        drawSprite(wormFrame(w), w.x+(w.facing>0?adx:-adx), w.y+1+ady, w.facing<=0, 2.05); }
      const hideName = nameMode === 2 || (nameMode === 1 && w.team !== nameModeTeam) || zoom>1; // DEL固定隊+2x不繪名血
      if (!hideName) {
      // FONT2 5x6 名稱y-20/血量y-14 置中無底框，中文名用正黑體
      ctx.font = `bold 10px ${FONT_STACK}`; ctx.textAlign = "center";
      ctx.fillStyle = teams[w.team].color;
      const dispHp = Math.round(w.dispHp!==undefined?w.dispHp:Math.max(0,w.hp-(w.pending||0)));
      if (img.font2 && /^[ -~]+$/.test(w.name)) { // 英文名FONT2
        const nm=w.name.toUpperCase().slice(0,16); let nx=w.x-nm.length*5;
        for (const ch of nm) { const idx=ch.charCodeAt(0)-0x20;
          if (idx>=0&&idx<(((img._data||{}).fontSpec||{}).FONT2||{count:59}).count&&!((((img._data||{}).fontSpec||{}).FONT2||{empty:[]}).empty||[]).includes(idx)) ctx.drawImage(img.font2,idx*5,((w.team*2+w.roster)%4)*6,5,6,nx+nm.length*2.5,w.y-20,5,6);
          nx+=5; } // FONT2原尺寸5x6、名字y-20
      } else ctx.fillText(w.name, w.x, w.y-20); // 中文名y對齊-20（A1-31）
      if (img.font2) { const hpStr=String(dispHp); let hx=w.x-hpStr.length*2.5;
        for (const ch of hpStr) { const idx=ch.charCodeAt(0)-0x20;
          if (idx>=0&&idx<(((img._data||{}).fontSpec||{}).FONT2||{count:59}).count&&!((((img._data||{}).fontSpec||{}).FONT2||{empty:[]}).empty||[]).includes(idx)) ctx.drawImage(img.font2,idx*5,((w.team*2+w.roster)%4)*6,5,6,hx,w.y-14,5,6);
          hx+=5; } } // FONT2原尺寸、血量y-14
      else { ctx.fillText(String(dispHp), w.x, w.y-12); }
      if ((w.pending||0)>0 && img.font2) { const ps=String(Math.round(w.pending)); let px=w.x-ps.length*2.5;
        for (const ch of ps) { const idx=ch.charCodeAt(0)-0x20;
          if (idx>=0&&idx<(((img._data||{}).fontSpec||{}).FONT2||{count:59}).count&&!((((img._data||{}).fontSpec||{}).FONT2||{empty:[]}).empty||[]).includes(idx)) ctx.drawImage(img.font2,idx*5,((w.team*2+w.roster)%4)*6,5,6,px,w.y-Math.min(40,75-Math.trunc(w.pending))-14,5,6);
          px+=5; } } } // pending浮字列（0x1ddab，A1-31）
      if (w === active && (phase === "aim"||phase === "retreat")) { // 箭頭/準星不在DEL隱藏段（0x1ddab）；撤退亦顯示箭頭（v17）
        const arrowF=w.team===0?699:698; if(Math.floor(gameTime*2)%2===0) ctx.drawImage(img.worms,(arrowF%20)*16,Math.floor(arrowF/20)*16,16,16,w.x-8,w.y-48,16,16); // 箭頭698/699依隊色閃爍（v14）
        if (AIMABLE.includes(weapon) && !charging) { // 準星跟隨aimable（A3-28）
          const d30=dir30Of(aimVector());
          const cx=w.x+w.facing*4+d30.x, cy=w.y-6+d30.y; // 準星30px量化，y不減3（0x26042）
          ctx.drawImage(img.worms,256,310,6,6,cx-3,cy,6,6); // 準星src(256,310)（A1-13）
        }
      }
    }
    // 投射物
    for (const p of projectiles) { if(!img.worms) break;
      if (["grenade","cluster","banana"].includes(p.type)) { // src(240,310)+反彈星芒（A1-16）
        let sx2=240, ox2=0, oy2=0;
        if (p.type==="grenade" && p._bounceFx>0) { sx2=272; oy2=-1; }
        else if (p.type==="grenade" && p._bounceFx<0) { sx2=280; ox2=-1; oy2=1; }
        ctx.drawImage(img.worms,sx2,310,6,6,p.x+ox2,p.y-3+oy2,6,6);
      } else if (p.type==="banana") { // 香蕉投射幀736-743旋轉（彈藥閘門，v20）
        ctx.drawImage(img.worms,128+(Math.floor((p.spin||0)/16)%8)*16,576,16,16,p.x-8,p.y-8,16,16);
      } else if (p.type==="clusterlet"||p.type==="airbomb") {
        ctx.drawImage(img.worms,128+(Math.floor((p.spin||0)/16)%8)*16,354,3,3,p.x-5,p.y-4,3,3); // src(128,354)（A1-12）
      } else if (p.type==="dragonball") {
        ctx.drawImage(img.worms,192,(p.vx>=0?441:432),16,7,p.x-2,p.y-2,16,7); // 龍焰16x7依方向（A1-18）
      } else if (p.type==="shotgun"||p.type==="uzi"||p.type==="minigun") {
        // 子彈本體不繪（0x28b65，A1-20）
      } else {
        const ratio = clamp(Math.trunc(2*p.vy/Math.max(1,Math.abs(p.vx))),-4,4);
        const dir = (p.vx>0 ? ratio+8 : -ratio) & 15;
        ctx.drawImage(img.worms,dir*16,325,16,7,p.x-2,p.y-2,16,7); // src y325（A1-17）
      }
    }
    for (const p of particles) {
      if (p.fx && img.worms) { const pr=1-p.life/(p.maxLife||0.4); // v15素材粒子繪製
        if (p.fx==="star") { const c=[75,77,78,79][Math.min(3,Math.floor(pr*4))];
          ctx.drawImage(img.worms,(c%20)*16,Math.floor(c/20)*16,16,16,p.x-p.size/2,p.y-p.size/2,p.size,p.size); } // 星芒75/77-79
        else if (p.fx==="splash") { const c=404+Math.min(11,Math.floor(pr*12));
          ctx.drawImage(img.worms,(c%20)*16,Math.floor(c/20)*16,16,16,p.x-16,p.y-24,32,32); } // 水花404-415
        else if (p.fx==="flameFx"||p.fx==="lavaFx") { const c=946+Math.min(5,Math.floor(pr*6));
          ctx.save(); ctx.translate(p.x,p.y); if(p.dir<0)ctx.scale(-1,1);
          ctx.drawImage(img.worms,(c%20)*16,Math.floor(c/20)*16,16,16,-8,-8,16,16); ctx.restore(); } // 火焰946-951
        else if (p.fx==="sparkle") { const c=330+Math.min(9,Math.floor(pr*10));
          ctx.drawImage(img.worms,(c%20)*16,Math.floor(c/20)*16,16,16,p.x-12,p.y-12,24,24); } // 瞬移藍星330-339
        else if (p.fx==="stampFlash") { ctx.save(); ctx.globalAlpha=0.55*(1-pr);
          const ST={9:[128,545],21:[144,545],25:[168,545],41:[200,545],61:[256,573]}; // stamp_masks座標（0x29a94，v17分級）
          const sr=[9,21,25,41,61].reduce((a,b)=>Math.abs(b-p.size)<Math.abs(a-p.size)?b:a,21);
          ctx.drawImage(img.worms,ST[sr][0],ST[sr][1],sr,sr,p.x-sr/2,p.y-sr/2,sr,sr); ctx.restore(); } // 白圓stamp閃光依半徑分級
      }
      else if (p.boom) { if((p.frame||0)===0 && img.worms) ctx.drawImage(img.worms,192,544,64,64,(p.ex??p.x)-8,(p.ey??p.y)-8,64,64); // 白圓閃光stamp（v14接）
        // 爆炸幀表0x5b9d6固定尺寸，半徑<45用+10組
        const fr=(p.frame||0)+(p.r<45?10:0);
        const fx=[0,0,32,32,80,80,80,80,80,32,0,0,0,32,32,32,32,32,0,0][fr]||0;
        const fw=[32,32,48,48,48,48,48,48,48,48,32,32,32,48,48,48,48,48,32,32][fr]||48;
        ctx.drawImage(img.worms,fx,545,fw,52,(p.ex??p.x)+(p.r<32?-12:0),p.ey??p.y,fw,52);
        { const sc=681+Math.min(13,(p.frame||0)); ctx.drawImage(img.worms,(sc%20)*16,Math.floor(sc/20)*16,16,16,(p.ex??p.x)-8,(p.ey??p.y)-8,32,32); // 爆炸星芒681-694逐幀（v15）
          const rr=(p.r||24)*0.7, ph=(p.frame||0)*0.6; // 星芒環繞四點（v17素材粒子）
          for(let k=0;k<4;k++){ const a=ph+k*Math.PI/2;
            ctx.drawImage(img.worms,(sc%20)*16,Math.floor(sc/20)*16,16,16,(p.ex??p.x)+Math.cos(a)*rr-6,(p.ey??p.y)+Math.sin(a)*rr-6,12,12); } }
      }
      else if (p.typeB) { // 8x8冒煙sprite（0x29e37，A1-22）
        const ageF=clamp(Math.floor((p.ageTicks||0)/16),0,7);
        ctx.save(); ctx.translate(p.x-4,p.y-4);
        if (p.vx<=0) { ctx.translate(8,0); ctx.scale(-1,1); }
        ctx.drawImage(img.worms,160+ageF*8,753,8,8,0,0,8,8); ctx.restore();
      }
      else { ctx.fillStyle = p.color;
        if (p.debris) ctx.fillRect(p.x-1,p.y-1,2,2); else if (p.pixel) ctx.fillRect(p.x,p.y,1,1); // 碎片圖2px採樣色/typeA 1px（v18）
        else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2); ctx.fill(); } }
    }
    ctx.font = `bold 13px ${FONT_STACK}`; ctx.textAlign = "center";
    for (const f of floaters)
      if (!drawFont1(f.text, f.x, f.y-12, 1.5)) { ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y); }
    if (weapon === "girder" && phase === "aim" && mouse.wx) { // 鋼樑bitmap預覽（sheet底部）
      ctx.save(); ctx.translate(mouse.wx, mouse.wy); ctx.rotate(girderStep*45*Math.PI/180);
      ctx.globalAlpha=girderOverlap(mouse.wx,mouse.wy,girderStep*45)>0?0.45:0.75+Math.sin(gameTime*6)*0.15; // 鋼樑預覽剪影脈動/不可放淡化（v18）
      // 鋼樑bitmap：水平920-926/斜向940-947依角度選（sheet底部）
      const gsrc = (girderStep%2===0) ? [48,736,128,32] : [0,752,128,32]; // 鋼樑bitmap水平/斜向（sheet底部920-958，v12）
      ctx.drawImage(img.worms,gsrc[0],gsrc[1],gsrc[2],gsrc[3],-16,-4,32,8);
      ctx.strokeStyle = girderOverlap(mouse.wx,mouse.wy,girderStep*45)>0?"#ff5a4e":"#ffd75e";
      ctx.strokeRect(-16,-4.5,32,9);
      if (girderOverlap(mouse.wx,mouse.wy,girderStep*45)===0 && Math.floor(gameTime*4)%2===0)
        for (const ex2 of [-16,16]) ctx.drawImage(img.worms,(77%20)*16,Math.floor(77/20)*16,16,16,ex2-8,-8,16,16); // 鋼樑可放端點星芒77（v17）
      ctx.restore();
    }
    if (replayPlay) { // 重播閃爍標示（0x132d0）＋幀投射物
      if (Math.floor(replayFlash*4)%2===0) {
        ctx.font=`bold 14px ${FONT_STACK}`; ctx.textAlign="left"; ctx.fillStyle="#ffd75e";
        ctx.fillText("重播", camX+10, camY+22); }
      for (const pt of (replayPlay.proj||[])) { // 依本體sprite分型（A1-29）
        if (["grenade","cluster"].includes(pt.type))
          ctx.drawImage(img.worms,240,310,6,6,pt.x,pt.y-3,6,6);
        else if (["clusterlet","airbomb"].includes(pt.type))
          ctx.drawImage(img.worms,128+(Math.floor((pt.spin||0)/16)%8)*16,354,3,3,pt.x-5,pt.y-4,3,3); // 重播小彈旋轉幀（v17）
        else if (pt.type==="banana")
          ctx.drawImage(img.worms,128+(Math.floor((pt.spin||0)/16)%8)*16,576,16,16,pt.x-8,pt.y-8,16,16); // 重播香蕉736-743（v17）
        else if (pt.type==="mine")
          ctx.drawImage(img.worms,(Math.floor(gameTime*3)%8)*16,357,16,7,pt.x-4,pt.y-4,16,7); // 重播地雷閃爍幀（v17）
        else if (pt.type==="dynamite")
          ctx.drawImage(img.worms,64,194,16,13,pt.x-8,pt.y-11,16,13); // 重播炸藥圖（v17）
        else if (["shotgun","uzi","minigun"].includes(pt.type)) { /*子彈不繪*/ }
        else if (pt.type==="dragonball")
          ctx.drawImage(img.worms,192,(pt.vx>=0?441:432),16,7,pt.x-2,pt.y-2,16,7);
        else { const ratio=clamp(Math.trunc(2*(pt.vy||0)/Math.max(1,Math.abs(pt.vx||1))),-4,4);
          const dir=((pt.vx||1)>0?ratio+8:-ratio)&15;
          ctx.drawImage(img.worms,dir*16,325,16,7,pt.x-2,pt.y-2,16,7); } }
    }
    if (mode==="battle" && phase==="aim" && isFinite(turnTime) && turnTime<=10 && img.worms) { // 大數字圖0-9（sheet x240起8px寬，v14接）
      const ds=String(Math.max(0,Math.ceil(turnTime))); let dx=camX+VIEW_W/2-ds.length*8;
      for(const ch of ds){ ctx.drawImage(img.worms,240+Number(ch)*8,0,8,16,dx,camY+8,16,32); dx+=16; } }
    if (mode==="over" && lastWinner>=0 && img.worms) for (const w of worms) if (w.alive&&w.team===lastWinner)
      ctx.drawImage(img.worms,(877%20)*16,Math.floor(877/20)*16,16,16,w.x-8,w.y-52+Math.sin(gameTime*4)*2,16,16); // 勝隊獎牌877（v15接）
    if (mode==="over" && bestShot.team>=0 && img.worms) { const bw=worms.find(w=>w.alive&&w.team===bestShot.team);
      if (bw) ctx.drawImage(img.worms,(878%20)*16,Math.floor(878/20)*16,16,16,bw.x+10,bw.y-52,12,12); } // 最佳一擊小獎牌878（v15接）
    if (pPaused) { // v21清理：暫停只顯示中文標示，不疊WLOGO大圖
      ctx.font=`bold 20px ${FONT_STACK}`; ctx.textAlign="center"; ctx.fillStyle="#ffd75e";
      ctx.fillText("暫停中",camX+VIEW_W/2,camY+VIEW_H/2); } // 英文PAUSED圖不接、全中文（v14定案）
    if (attract) { ctx.font=`bold 14px ${FONT_STACK}`; ctx.textAlign="right"; ctx.fillStyle="#ffd75e";
      ctx.fillText("展示模式",camX+VIEW_W-10,camY+22); } // 英文DEMO圖不接、全中文（v14定案）
    // v21清理：產生地形提示由載入畫面負責，戰鬥畫面不殘留文字
    if ((needTarget || weapon==="homing") && mouse.wx) { // 目標標記依武器選變體696/697（0x1182b8）
      const mk = weapon==="homing"?716:weapon==="airstrike"?696:697; // 標記分色：追蹤橘716/空襲藍696/鋼樑瞬移綠697（v15）
      const dg = weapon==="homing"?898:weapon==="airstrike"?897:899; // 斜箭頭898紅/897藍/899橘（v15接）
      { const ms=16+Math.sin(gameTime*6)*3; ctx.drawImage(img.worms,(mk%20)*16,Math.floor(mk/20)*16,16,16,mouse.wx-ms/2,mouse.wy-ms/2+Math.sin(gameTime*6)*2,ms,ms); } // 目標標記脈動縮放（v17）
      ctx.drawImage(img.worms,(dg%20)*16,Math.floor(dg/20)*16,16,16,mouse.wx+6,mouse.wy-22,16,16); }
    // v11: 目前武器ICONS圖示（24x24，剪影列+2閃爍）+ KODATA隊伍能量條（0x11910）
    { const wp=WEAPONS.find(w=>w.impl===weapon)||WEAPONS.find(w=>w.en===(weapon==="ninja"?"NINJA ROPE":weapon==="bungee"?"BUNGEE":"")); // 忍者繩/蹦極ICONS col1/2 row1（v22）
      if (wp&&img.icons&&mode==="battle") { // ICONS載入0x1091b、剪影列+2（v18逐狀態）
        const lowAmmo = ammo[turnTeam] && ammo[turnTeam][weapon]===1; // 剩1發剪影閃爍
        const sil = lowAmmo ? (Math.floor(gameTime*4)%2===0?2:0) : (Math.floor(gameTime*2)%2===0)?0:2;
        const pulse = charging ? 24+Math.sin(gameTime*10)*3 : 24; // 蓄力圖示脈動
        ctx.save(); if (phase==="retreat") ctx.globalAlpha=0.55; // 撤退圖示淡化
        if (isAI(turnTeam)) ctx.globalAlpha=0.8; // AI回合圖示微淡
        const imap=(img._data&&img._data.iconMap)||{}; const ic=imap[(wp.en||"").toUpperCase()]||wp; // icons_weapons col/row驅動（v19）
        const ispec=(img._data&&img._data.iconSpec)||{cols:13,rows:4,empty:[]};
        if(ic.col<ispec.cols&&ic.row+sil<ispec.rows&&!ispec.empty.some(e=>e[0]===ic.row+sil&&e[1]===ic.col))
        ctx.drawImage(img.icons,ic.col*24,(ic.row+sil)*24,24,24,camX+6-(pulse-24)/2,camY+6-(pulse-24)/2,pulse,pulse);
        ctx.restore();
        ctx.font=`bold 11px ${FONT_STACK}`; ctx.textAlign="left"; ctx.fillStyle="#fff";
        ctx.fillText(wp.zh+(ammo[turnTeam]&&isFinite(ammo[turnTeam][weapon])?` ×${ammo[turnTeam][weapon]}`:""),camX+34,camY+22); // 武器中文名+彈藥（v18）
        if (needTarget) { ctx.fillStyle="#ffd75e"; ctx.fillText("請選擇目標",camX+34,camY+36); } // 選目標提示（v18）
        if (["grenade","cluster"].includes(weapon)) drawFrontFnt(String(fuse),camX+20,camY+34,1); // FRONTFNT引信數字（v19接未呼叫繪字）
      }
      if (mode==="battle" && Math.abs(windDisp)>=8) for(let i=0;i<3;i++){ const wx=camX+((gameTime*60*(windDisp>0?1:-1)+i*220)%(VIEW_W+40)+VIEW_W+40)%(VIEW_W+40)-20; ctx.fillStyle="rgba(255,255,255,0.35)"; ctx.fillRect(wx,camY+40+i*26,14,1); } // 強風風線裝飾（v18）
      // v21清理：KODATA/SCORBDAT不疊戰鬥畫面（能量/風力/蓄力由HUD顯示；KODATA保留選隊與結算）
    }
    ctx.restore();
  }
  function loop(ts) {
    requestAnimationFrame(loop); // 先排下一幀：update/render例外不凍結整個流程（v10卡住）
    const rawDt = lastTs ? (ts - lastTs) / 1000 : 0.016;
    const dt = clamp(Number.isFinite(rawDt) ? rawDt : 0.016, 0, 0.033); // 負dt/NaN不倒轉計時器
    lastTs = ts;
    update(dt); render();
  }

  function pushHud() {
    if (!hooks.onHud || mode !== "battle" || !teams.length || !ammo[turnTeam]) return;
    try { hooks.onHud({
      turnText: active ? STR.turnOf(teams[active.team].name, active.name) : "",
      teams: teams.map((t,i) => ({name:t.name, color:t.color,
        hp: aliveWorms(i).reduce((s,w)=>s+Math.round(w.dispHp!==undefined?w.dispHp:Math.max(0,w.hp-(w.pending||0))),0), max: (teams[i].energy||100)*4,
        alive: aliveWorms(i).length})),
      wind: Math.round(windDisp), windTarget: wind, weapon, weaponZh: (WEAPONS.find(w=>w.impl===weapon)||{}).zh || ({ninja:"忍者繩",bungee:"高空彈跳繩"}[weapon]) || weapon,
      ammo: ammo[turnTeam][weapon], fuse, shotsLeft, needTarget,
      turnTime: Math.ceil(turnTime), matchTime: Math.ceil(matchTime),
      charging, power, phase, retreatTimer, bounceHigh, aiEnabled, roundWins, roundNum, options, tick:Math.floor(elapsedTicks),
      aimDeg: active ? Math.round((active.aimStep||0)*360/256) : 0, aimable: AIMABLE.includes(weapon),
    }); } catch(e) {} // HUD hook例外不凍結引擎（v10）
  }

  function toWorld(e) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width/viewW(), rect.height/viewH());
    const ox = (rect.width - viewW()*scale)/2, oy = (rect.height - viewH()*scale)/2;
    mouse.x = (e.clientX-rect.left-ox)/scale; mouse.y = (e.clientY-rect.top-oy)/scale;
    mouse.wx = mouse.x + camX; mouse.wy = mouse.y + camY;
  }
  /* 共用輸入動作：鍵盤與手機觸控按鈕走同一邏輯 */
  function doJump() { if (active && ropeOf(active) && !isAI(turnTeam)) { detachRope(true); return; } // 繩上跳躍脫離（v22）
    // 蹲伏0.4秒後起跳
    if (mode!=="battle" || attract || replayPlay || (isAI(turnTeam)&&!aiMoving) || (phase!=="aim"&&phase!=="retreat") || !active || !active.grounded || charging
        || active.tumble || active.stateAnim || needTarget || turnTime<=0 || active.vy!==0 || !solid(active.x,active.y+1)) return; // 跳躍閘門（0x1a7f2，v16）
    if (active.crouch>0) return;
    active.crouch = 0.4;
  }
  function pressFire() {
    if (mode !== "battle" || paused || pPaused || replayPlay || attract || isAI(turnTeam) || !active) return;
    if (!introMusicDone) { introTimer=0; } // 點按跳過intro
    if (phase === "drilling") { if (!drillEntity || drillEntity.dead) { phase="busy"; busyTimer=0; } else fire(1); return; } // 鑽頭再按停止，實體已失必離開drilling（v10）
    if (phase !== "aim") return;
    if (ropeOf(active)) { detachRope(false); return; } // 繩上按發射脫離（v22）
    if (turnTime<=2/50) return; // 開火前置計時>2tick（0x1a500，v16）
    if (active && (active.tumble || active.stateAnim)) return; // 輸入閘門state（0x1a3ef，v16）
    if (active && Math.abs(active.vy)>=unitToPx(256)) return; // 開火|vy|<256單位（0x1a48c，A2-22）
    const rule = ruleOf(weapon);
    if (!rule || !active.alive) return;
    if (needTarget && !mouseTarget) { banner(STR.pickTarget); return; }
    if (rule.charge) { charging = true; power = 0; chargeTicks=0; chargeVoiceDone=false; pushHud(); }
    else fire(1);
  }
  function releaseFire() { // power==16放開不發射（0x1a6b8，A3-13）
    if (!charging) return;
    charging = false;
    if (mode === "battle" && !paused && !pPaused && !replayPlay && !attract && !isAI(turnTeam)
        && active && active.alive && chargeTicks>=1) fire(power); // 暫停/重播/AI放開不誤射（v10）
    power = 0; pushHud();
  }
  function pickAt(clientX, clientY) {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return false;
    toWorld({clientX, clientY});
    if (!Number.isFinite(mouse.wx) || !Number.isFinite(mouse.wy)) return false; // NaN目標不入mouseTarget（v10）
    if (mode !== "battle" || phase !== "aim" || isAI(turnTeam) || replayPlay || charging) return false; // AI/重播/蓄力鎖輸入（A3-12）
    if (needTarget || ["airstrike","teleport","homing","girder"].includes(weapon)) {
      mouseTarget = {x: clamp(Math.trunc(mouse.wx*4)/4,0,949), y: clamp(Math.trunc(mouse.wy*4)/4, weapon==="girder"?42:8,384)}; // /4量化clamp（A2-16）
      needTarget = false;
      if (["airstrike","teleport","girder"].includes(weapon)) fire(1);
      else banner("已指定目標，按住發射鈕或空白鍵蓄力射擊");
      pushHud();
      return true;
    }
    return false;
  }

  function setZoom(z, clientX, clientY) {
    if (!Number.isFinite(z)) return;
    const nz = clamp(z, 1, 2); zoomTarget=nz; // 縮放上限2x（原版1x/2x，捏合標追加）
    if (nz === zoom) return;
    // 以指定螢幕點為中心縮放：保持該點世界座標不動
    let anchor = null;
    if (clientX !== undefined) { toWorld({clientX, clientY});
      anchor = {wx:mouse.wx, wy:mouse.wy, fx:mouse.x/viewW(), fy:mouse.y/viewH()}; }
    zoom = nz;
    if (anchor) {
      camTargetX = clampCamX(anchor.wx - anchor.fx * viewW());
      camTargetY = clampCamY(anchor.wy - anchor.fy * viewH());
      camX = camTargetX; camY = camTargetY;
    } else {
      camTargetX = clampCamX(camTargetX); camTargetY = clampCamY(camTargetY);
    }
  }

  let initDone=false;
  function init(canvasEl, hk) {
    canvas = canvasEl; ctx = canvas.getContext("2d"); hooks = hk || {};
    if (initDone) { canvas.width=innerWidth; canvas.height=innerHeight; return; } // 重複init不疊listener（v10）
    initDone=true;
    const resize = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
    addEventListener("resize", resize); resize();
    addEventListener("keydown", e => {
      // 文字輸入框才忽略；range/checkbox 焦點時方向鍵仍要能瞄準（v9使用者回報）
      const t=e.target;
      if (t && t.tagName === "INPUT" && ["text","search","password","email","number","tel","url"].includes(t.type)) return;
      if (mode==="battle" && t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "BUTTON")
          && ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space","Enter"].includes(e.code)) t.blur(); // C51滑桿blur只限battle、C07
      if (mode==="battle" && (e.code==="Enter"||e.code==="Space")) e.preventDefault(); // C07雙重觸發
      if (/^F([1-9]|1[01])$/.test(e.code)) e.preventDefault(); // C08 F鍵一律擋（AI回合亦然）
      keys[e.code] = true;
      if (e.code==="ArrowUp") keys.ArrowUpPhys=true;
      if (e.code==="ArrowDown") keys.ArrowDownPhys=true;
      keys.ArrowUp = !!(keys.ArrowUpPhys || keys.Numpad8); // C06互不清除
      keys.ArrowDown = !!(keys.ArrowDownPhys || keys.Numpad2);
      if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"].includes(e.code)) e.preventDefault();
      AudioSys.ensure();
      if (e.code === "Escape" && mode === "battle" && !attract && !replayPlay && hooks.onPause) { hooks.onPause(); return; }
      if (mode !== "battle" || !active) return;
      if (introTimer>0 && /^(Arrow|Space|Enter|F\d)/.test(e.code)) introTimer=0; // 按鍵跳過intro，不凍結瞄準11秒（v9）
      if (e.code === "KeyP" && !e.repeat && pCooldown<=0 && !attract && !replayPlay) { // P暫停（0x131fe）
        if (paused) return; // 與Esc互斥
        pPaused=!pPaused; pCooldown=12/50;
        banner(pPaused ? "暫停中…" : `蟲蟲：${active.name}　地形：${theme==="hell"?"地獄":"雪地"}`); return; }
      if (paused || pPaused) return;
      if (e.code === "KeyM" && !e.repeat) { zoomTarget = zoomTarget>1 ? 1 : 2; return; } // M縮放1x/2x
      if (e.code === "Delete" && !e.repeat && delCooldown<=0) { // DEL三段（0x1a1b1）
        nameMode=(nameMode+1)%3; nameModeTeam=turnTeam; delCooldown=12/50; return; } // 無banner、己隊固定
      if (phase !== "aim" && phase !== "drilling") return;
      if (e.code === "Enter" && !e.repeat) doJump();
      if (e.code === "Space" && !e.repeat && !replayPlay && !isAI(turnTeam)) pressFire();
      const fuseBanner=()=>banner(`${weapon==="cluster"?"集束炸彈":weapon==="banana"?"香蕉炸彈":"手榴彈"}引信 ${fuse} 秒，彈跳${bounceHigh?"高":"低"}`);
      if (/^Digit[1-5]$/.test(e.code) && ["grenade","cluster","banana"].includes(weapon) && !isAI(turnTeam)) { fuse = +e.code.slice(5); fuseBanner(); pushHud(); }
      if ((e.code === "Equal" || e.code === "NumpadAdd") && ["grenade","cluster","banana"].includes(weapon) && !isAI(turnTeam)) { bounceHigh=true;
        banner("彈跳：高"); pushHud(); }
      if ((e.code === "Minus" || e.code === "NumpadSubtract") && ["grenade","cluster","banana"].includes(weapon) && !isAI(turnTeam)) { bounceHigh=false;
        banner("彈跳：低"); pushHud(); }
      // F1-F11 武器快捷鍵（README，連按切換同組）
      const FKEYS = {F1:["bazooka","homing"],F2:["grenade","cluster","banana"],F3:["shotgun","uzi","minigun"],
        F4:["firepunch","dragonball"],F5:["dynamite","mine","sheep"],F6:["airstrike","teleport"],
        F7:["blowtorch","drill"],F8:["ninja","bungee"],F9:["girder","skip"],F10:["kamikaze","surrender"],F11:["prod"]}; // F8原stub（0x193bd），v22追加忍者繩/蹦極入口
      if (FKEYS[e.code] && !isAI(turnTeam) && !e.repeat) { e.preventDefault();
        if (lastFKey===e.code) fToggle++; else { lastFKey=e.code; fToggle=0; } // 連按循環同組（含v21替代武器，彈藥0跳過）
        const grp=FKEYS[e.code].filter(id=>ammo[turnTeam][id]>0);
        if (grp.length) Game_setWeapon(grp[fToggle%grp.length]); }
      if (e.code === "KeyC") centerCamOn(active.x, active.y);
    });
    addEventListener("blur", () => { keys={}; if (charging) { charging=false; power=0; } }); // 防卡鍵（A3-15）
    document.addEventListener("visibilitychange", () => { if (document.hidden) { keys={}; if (charging) { charging=false; power=0; } } });
    addEventListener("keyup", e => {
      keys[e.code] = false;
      if (e.code==="ArrowUp") keys.ArrowUpPhys=false;
      if (e.code==="ArrowDown") keys.ArrowDownPhys=false;
      keys.ArrowUp = !!(keys.ArrowUpPhys || keys.Numpad8); // C06
      keys.ArrowDown = !!(keys.ArrowDownPhys || keys.Numpad2);
      if (e.code === "Space") releaseFire();
    });
    canvas.addEventListener("mousemove", e => {
      const dx=e.clientX-lastMouseX, dy=e.clientY-lastMouseY;
      lastMouseX=e.clientX; lastMouseY=e.clientY;
      if (Math.abs(dx)>8||Math.abs(dy)>8) mousePauseCam=2; // 逐軸>8px暫停跟隨（0x14894，v16）
      toWorld(e);
      edgeScroll={x:0,y:0}; // 原版無一般邊緣捲動（0x147b5，v16）
    });
    canvas.addEventListener("mouseleave", () => { edgeScroll={x:0,y:0}; }); // 滑鼠離開不殘留邊緣捲動（v10）
    let suppressClickUntil = 0;
    canvas.addEventListener("click", e => {
      AudioSys.ensure();
      if (performance.now() < suppressClickUntil) return; // 剛拖曳鏡頭，不當點選
      pickAt(e.clientX, e.clientY);
    });
    /* 鏡頭：單指/滑鼠拖曳平移、雙指捏合縮放（Pointer Events，觸控與滑鼠共用） */
    const pointers = new Map();
    let dragMoved = 0, pinchDist = 0;
    const screenScale = () => {
      const r = canvas.getBoundingClientRect();
      return Math.min(r.width/viewW(), r.height/viewH());
    };
    canvas.addEventListener("pointerdown", e => {
      AudioSys.ensure();
      pointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
      dragMoved = 0;
      if (pointers.size === 2) {
        const [a,b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x-b.x, a.y-b.y);
      }
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });
    canvas.addEventListener("pointermove", e => {
      toWorld(e); // 目標十字跟隨手指/滑鼠
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
      if (mode !== "battle") return;
      if (pointers.size === 2) {
        const [a,b] = [...pointers.values()];
        const d = Math.hypot(a.x-b.x, a.y-b.y);
        if (pinchDist > 0 && d > 0) setZoom(zoom * d / pinchDist, (a.x+b.x)/2, (a.y+b.y)/2);
        pinchDist = d; dragMoved = 99;
      } else if (pointers.size === 1) {
        dragMoved += Math.abs(dx) + Math.abs(dy);
        if (dragMoved > 9) { // 超過門檻才平移，輕點保留給指定目標
          const sc = screenScale();
          camTargetX = clampCamX(camTargetX - dx/sc);
          camTargetY = clampCamY(camTargetY - dy/sc);
          camX = camTargetX; camY = camTargetY;
        }
      }
    });
    const endPointer = e => {
      if (dragMoved > 9) suppressClickUntil = performance.now() + 350;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchDist = 0;
    };
    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", endPointer);
    canvas.addEventListener("wheel", e => {
      if (mode !== "battle") return;
      e.preventDefault();
      setZoom(zoom * (e.deltaY < 0 ? 1.12 : 1/1.12), e.clientX, e.clientY);
    }, {passive:false});
    canvas.addEventListener("contextmenu", e => {
      e.preventDefault();
      if (mode === "battle" && hooks.onWeaponPanel) hooks.onWeaponPanel();
    });
    if (!started) { started = true; requestAnimationFrame(loop); }
  }

  function Game_setWeapon(id) {
    if (uziFiring||miniFiring || attract || replayPlay || isAI(turnTeam)) return false;
    if (shotsLeft > 0 && id !== "shotgun") { banner("霰彈槍還有一槍！"); return false; }
    if (phase === "aim" && ammo[turnTeam][id] > 0) {
      weapon = id; currentMaxDmg=MAXDMG[id]||50; selectTimer = 0; if (active) active.aimTick=0; // C04 // 原版無選武器延遲（0x19a00整數冷卻，v9 A3-01）
      if (id==="girder") girderStep = 4;
      if (id==="blowtorch" && active) active.aimStep=0;
      needTarget = false;
      if (["airstrike","teleport","girder","homing"].includes(id) && !mouseTarget && active)
        mouseTarget={x:clamp(Math.trunc(active.x*4)/4,0,949),y:clamp(Math.trunc((active.y-32)*4)/4,id==="girder"?42:8,384)}; // 預設target（A2-17推定）
      pushHud(); return true; }
    return false;
  }
  return {
    init, loadAssets, start, pushHud,
    setPaused(v) { paused = !!v; },
    get paused() { return paused; },
    setAI(v) { aiEnabled = !!v; },
    setAttract(v) { attract = !!v; },
    get attract() { return attract; },
    setOptions(o) { if (!o || typeof o!=="object") return; Object.assign(options,o);
      if (!Number.isFinite(options.moveTime) || options.moveTime<=0) options.moveTime=60;
      if (!Number.isFinite(options.roundsToWin) || options.roundsToWin<1) options.roundsToWin=2;
      options.roundsToWin=Math.min(9,Math.round(options.roundsToWin));
      if (!Number.isFinite(options.maxMines) || options.maxMines<0) options.maxMines=8;
      options.maxMines=Math.min(24,Math.round(options.maxMines)); }, // 選項值域防NaN卡流程（v10）
    setLeagueMode(v) { leagueMode=!!v; }, get leagueMode() { return leagueMode; },
    setLeague(l) { if (Array.isArray(l)&&l.length===2) league=l; },
    get options() { return options; },
    confirmSuddenDeath() { if (suddenDeathUsed) { paused=false; pPaused=false; return; } // 重複確認不重複加倍（v10）
      suddenDeathUsed=true; suddenActive=true; elapsedTicks*=2; matchTime=305;
      turnTime=options.moveTime>=70?Infinity:options.moveTime; paused=false; pPaused=false;
      banner("突然死亡模式！"); },
    declineSuddenDeath() { paused=false; pPaused=false; matchEnding=true; phase="busy"; busyTimer=0; },
    manualSuddenDeath() { if (!suddenDeathUsed && !attract) { suddenDeathUsed=true; suddenActive=true;
      elapsedTicks*=2; matchTime=305; turnTime=options.moveTime>=70?Infinity:options.moveTime;
      paused=false; pPaused=false; banner("突然死亡模式！"); } }, // 手動SD加倍elapsed+重置計時（0x2125c）
    drawRound() { drawForced=true; matchTime=0; matchEnding=true; phase="busy"; busyTimer=0; },
    get league() { return league.map(l=>({...l, pts:l.W*65536+l.A-l.D})); },
    clearLeagueStats() { league=[{P:0,W:0,F:0,A:0,D:0},{P:0,W:0,F:0,A:0,D:0}]; wormStats=[[],[]]; },
    get wormStats() { return wormStats; },
    setWormStats(v) { if (Array.isArray(v)&&v.length===2) wormStats=v; },
    get replaying() { return !!replayPlay; },
    get elapsedSec() { return Math.round(elapsedTicks/50); },
    get dataInfo() { return img._data||{}; },
    nextRound() { roundNum++; endGuard=false; drawForced=false;
      if (roundWins[0]>=options.roundsToWin||roundWins[1]>=options.roundsToWin) { roundWins=[0,0]; matchAgg=null; elapsedTicks=0; } // 比賽勝後重置（C13/C14）
      return roundNum; },
    resetMatch() { roundWins=[0,0]; roundNum=1; endGuard=false; matchAgg=null; elapsedTicks=0; }, // C13/C14
    clearLeague() { roundWins=[0,0]; roundNum=1; },
    get roundWins() { return [...roundWins]; },
    get aiEnabled() { return aiEnabled; },
    img: () => img,
    rotateGirder(d) { girderStep = (girderStep + Math.sign(d) + 8) % 8; },
    setMode(m) { mode = m; if (m === "menu") { zoom = 1; camY = camTargetY = 0;
      paused=false; pPaused=false; charging=false; power=0; keys={}; edgeScroll={x:0,y:0};
      replayPlay=null; pendingShots=[]; airStrikeTimer=-1; AudioSys.playMusic("worms"); } }, // 回選單清卡住狀態（v10）
    /* 手機觸控按鈕用（與鍵盤同一邏輯） */
    input: {
      setKey(code, on) { if (attract||replayPlay||isAI(turnTeam)||paused||pPaused||mode!=="battle") { keys[code]=false; return; } keys[code] = !!on; }, // C42
      jump: doJump, pressFire, releaseFire, pickAt,
      centerCamera() { if (active) centerCamOn(active.x, active.y); },
      cycleFuse() { if (!attract&&!replayPlay&&!isAI(turnTeam)&&phase==="aim"&&["grenade","cluster"].includes(weapon)) {
          fuse = fuse % 5 + 1;
          banner(`${weapon==="cluster"?"集束炸彈":weapon==="banana"?"香蕉炸彈":"手榴彈"}引信 ${fuse} 秒，彈跳${bounceHigh?"高":"低"}`); }
        pushHud(); return fuse; },
      cycleBounce() { if (!attract&&!replayPlay&&!isAI(turnTeam)&&phase==="aim"&&["grenade","cluster"].includes(weapon)) {
          bounceHigh=!bounceHigh; banner(bounceHigh?"彈跳：高":"彈跳：低"); }
        pushHud(); return bounceHigh; },
      get fuse() { return fuse; },
      get zoom() { return zoom; },
    },
    get mode() { return mode; },
    get theme() { return theme; },
    setWeapon: Game_setWeapon,
    get weapon() { return weapon; },
    ammoOf(id) { return ammo[turnTeam][id]; },
    iconsImage: () => img.icons,
    /* 測試用（自動化驗證投擲/傷害/回合切換） */
    debug: {
      state: () => ({mode, phase, turnTeam, wind, weapon,
        active: active && {name:active.name, x:active.x, y:active.y, hp:active.hp, team:active.team},
        worms: worms.map(w => ({name:w.name, team:w.team, x:Math.round(w.x), y:Math.round(w.y), hp:w.hp, alive:w.alive, grounded:w.grounded, vx:Math.round(w.vx), vy:Math.round(w.vy)})),
        entities: entities.map(e=>e.type),
        projectiles: projectiles.length, camX: Math.round(camX), camY: Math.round(camY),
        zoom, charging, power, aimStep: active && active.aimStep, roundWins, attract, introMusicDone, nameMode, pPaused, paused, leagueMode, busyTimer, busyDelay, explosions: explosions.map(e=>Math.round(e.age)), turnTime, matchTime, replay: !!replayPlay, pending: worms.reduce((s,w)=>s+(w.pending||0),0)}),
      aim(deg, facing) { if (active) { active.aimStep = clamp(Math.round(-deg*256/360),-64,64); if (facing) active.facing = facing; } },
      fire(p=0.7) { selectTimer=0; introTimer=0; fire(p); },
      skipIntro() { introTimer=0; },
      setWeapon(id) { weapon = id; },
      teleportActive(x, y) { if (active) { active.x = x; if (y) active.y = y; else { const gy = groundY(x, 0); if (gy) active.y = gy; } } },
    },
  };
})();
