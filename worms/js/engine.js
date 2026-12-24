/* 遊戲引擎（v30）（可玩核心 + 手機觸控：拖曳平移、雙指縮放、觸控輸入 API）。
   證據常數（README.TXT / EVIDENCE.md）：2 隊×4 蟲、血量 100、回合 60 秒、
   比賽 10 分鐘（使用者明定；EXE 預設 15 分鐘 0x5e5a8 不採用）、武器傷害與彈藥（js/i18n.js WEAPON_RULES）、地形 960×400、
   出生抽樣 x∈[32,927] 且 TAB 高度 32–334、掉水/熔岩/出左右界即死、
   血量歸零自爆、sprite 16×16（朝左翻轉）、透明索引 128。
   待證據常數（README/EXE 未查得，用合理值先行，見 EVIDENCE.md §13）：
   重力、投射速度、風力範圍與影響、爆炸半徑、擊退、墜落傷害、
   移動/跳躍速度、自爆傷害、空襲單顆傷害、神風傷害。 */
"use strict";
const Game = (() => {
  const WORLD_W = 960, TERRAIN_H = 400, WORLD_H = 432;
  const VIEW_W = 640, VIEW_H = 432;
  const TICK_HZ = 50.078; // v17原版tick率：PIT除數0x40a2@0x151c3，IRQ1193182/16546≈72.113Hz×45511/65536≈TICK_HZHz（0x15091/0x15153）
  const DT = 1/TICK_HZ; // v17固定步長（舊1/50使所有tick量快0.156%）
  const GRAV = 61/512*TICK_HZ*TICK_HZ; // v15重力61單位/tick²（0x246c8）≈298.78px/s²
  const TURN_SEC = 60, MATCH_SEC = 600, WORM_HP = 100; // v31比賽10分鐘使用者明定
  // SFX 段號：證實 14/45/TICK_HZ/55/64/65，其餘依呼叫點推測（sfx_palette.md §2）
  // v4 逐段核對（research_v4_audio_sprite 附錄A）：未用段僅 56/59/62
  const SFX = {splash:14, timeUp:45, surrender:50, explosion:55, lava:64, snot:65,
    launch:43, gun:12, firePunch:52, bounce:13, land:[3,4,5], tumble:[6,7,8],
    chargeVoice:[51,22,58], fuseVoice:[16,23,31], place:38,
    teleport:49, teleportFx:18, dynamiteFuse:29, torchNoise:44, menuStart:26, confirm:30,
    kamikaze:37, outFall:42, state13:20, state14:25, impact:40, drillNoise:53, girderPlace:53,
    knockFly:11, headPlant:10, ambient:17, ninjaAttach:46, ninjaSwing:63}; // 段46附著0x1c17c(type0x41)/段63擺盪0x2c23d（v22追查接上） // v6 語意定案（research_v6 C02-C13）
  const SFX_ALL = Array.from({length:67},(_,i)=>i)
    .filter(i=>![32,33,56,59,61,62].includes(i)); // v24：46/63忍者繩、65火星落水皆可達載入；其餘排除無呼叫點段
  const sfx = (v,vol=1,x)=>AudioSys.playSfx(Array.isArray(v)?AudioSys.pick(v):v,vol,x);
  const MAXDMG={bazooka:50,homing:50,grenade:50,cluster:30,shotgun:25,uzi:5,minigun:5,
    firepunch:30,dragonball:30,dynamite:75,mine:75 /*選武器欄位ccf2，實際爆炸45/50見地雷段，雙口徑原版即如此*/,airstrike:30,blowtorch:15,drill:15,kamikaze:50,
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
  // v25素材追查：刪除過時死常數REMAINING_SPRITE（bananaProj幀號錯誤、851/868口徑撤下，見更新紀錄_v25）
  const FALLBACK_RULES={}; // v27單一真相：香蕉/綿羊/忍者繩/蹦極規則只在i18n WEAPON_RULES維護（原兩表重複易漂移）
  const ruleOf=id=>WEAPON_RULES[id]||FALLBACK_RULES[id];
  const dir30Of=(v)=>({x:Math.trunc(v.x*30),y:Math.trunc(v.y*30)}); // dir30量化 0x25fa1
  const unitToPx=u=>u/512*TICK_HZ;
  let canvas, ctx, hooks = {};
  let img = {}, waterFrames = [], lavaFrames = [];
  let mode = "setup"; // setup | menu | battle | over
  let theme = "snow";
  const THEME_INDEX={snow:1,mars:2,hell:3}; // 主題索引（0x10660跳表，v20/v22）
  const themeIndex=()=>THEME_INDEX[theme]??1;
  const splashSeg=()=>theme==="mars"?65:theme==="hell"?64:14; // 落水分派theme2->65/3->64/其他14（0x16fe8-0x1702f，v23）
  const playSplash=x=>{ if(AudioSys.playSplashForTheme) AudioSys.playSplashForTheme(themeIndex(),1,x); else AudioSys.playSfx(splashSeg(),1,x); }; // 段65火星落水engine呼叫（v23）
  const THEME_SONG_MAP={snow:"wo-ice","snow-variant":"wo-ice",l1s:"wo-ice",hell:"wo-hell",mars:"wo-mars",forrest:"wo-forst",desert:"wo-ariz",beach:"wo-ice",candy:"wo-mars",nam:"wo-forst",junk:"wo-mars",geiger:"wo-hell"}; // v20十主題曲目槽+2（0x5ec8c表）
  const themeSong=()=>{ const song=THEME_SONG_MAP[theme]||null; if(!song) return null;
    if(["wo-mars","wo-forst","wo-ariz"].includes(song)) return (Assets.optionalStatus&&Assets.optionalStatus().songs.includes(song))?song:null; // v20 CD音軌有檔才播，缺檔不冒充
    return song; };
  let terrainCanvas, remapCanvas, mask; // mask Uint8Array 960x400
  let teams = [], worms = [], projectiles = [], entities = [], particles = [], floaters = [];
  let turnTeam = 0, turnIndex = [0, 0], active = null;
  let phase = "aim"; // aim | busy | retreat
  let turnTime = TURN_SEC, matchTime = MATCH_SEC, wind = 0, windDisp = 0;
  let options = {moveTime:60, roundsToWin:2, placing:'random', maxMines:8, roundTimeDisp:false, suddenDeath:true, tracking:true, banzai:false, replay:true, cheat:false}; // v27作弊模式（HTML5追加，demo stub 0x1e1d7永遠回0無法開啟）
  let roundWins=[0,0], roundNum=1, surrendered=[false,false], matchStartTs=0, shake=0, explosions=[], voiceFlags={}, deathTimer=0, introTimer=0;
  let weapon = "bazooka", fuse = 3, shotsLeft = 0;
  let charging = false, power = 0, mouseTarget = null, needTarget = false;
  let burstCounter=0; // v11-41 連射有效性改計數器>0（0x2890c，烏茲84/迷你72起遞減）：中斷清0使在途子彈無效，原burstSeq整串有效模型廢除
  let camX = 160, camTargetX = 160, camY = 0, camTargetY = 0, zoom = 1;
  let keys = {}, keysTouch = {}, mouse = {x:0, y:0, wx:undefined, wy:undefined}; // v31滑鼠初始無世界座標，鋼樑預覽不被(0,0)拉走
  let baseViewW = VIEW_W, baseViewH = VIEW_H; // v31動態視野寬；v14直式動態視野高（適配：舞台填滿直式畫面，不留上下藍帶）
  const viewW = () => baseViewW / zoom, viewH = () => baseViewH / zoom;
  const clampCamX = v => clamp(v, 0, Math.max(0, WORLD_W - viewW()));
  const clampCamY = v => clamp(v, 0, Math.max(0, WORLD_H - viewH()));
  function centerCamOn(x, y) {
    camTargetX = clampCamX(x - viewW()/2);
    if (y !== undefined) { // v13手機直式控制甲板在下方：作用點置於畫面38%高不被搖桿/發射鈕遮（適配明標，橫式/桌機維持置中）
      const _portraitTouch = typeof document!=="undefined" && document.body && document.body.classList.contains("touch") && innerHeight>innerWidth;
      camTargetY = clampCamY(y - viewH()*(_portraitTouch?0.38:0.5)); }
  }
  let busyTimer = 0, bannerTimer = 0, lastTs = 0, started = false;
  let turnGrace = 0; // v31每回合100tick寬限（0x136fc e1ac=100）
  let retreatTimer = 0, bounceHigh = true, nameMode = 0, paused = false; // 彈跳 MAX/MIN 二段
  let aiEnabled = false, suddenDeathOn = true, suddenDeathUsed = false, aiTimer = 0, aiPlan = null, remapTimer = 0, idleVoiceTimer = 8;
  let teamTypes=['human','human'], attract=false, gameTime=0, selectTimer=0, endGuard=false, _nextRoundDone=false; // v12-13 nextRound冪等守衛
  let pendingSfx=[], replayRec=null, replayPlay=null, replayKeyLock=false, introMusicDone=false, chargeVoiceDone=false; // v13 replayKeyLock：原版重播狀態4鍵盤仍丟棄至回合重置（0x15250/0x17b93）
  let killCount=0, shotDeaths=0, lastHurt=null, lastAttacker=null, attackPose=null, elapsedTicks=0, drawForced=false, league=[{P:0,W:0,F:0,A:0,D:0},{P:0,W:0,F:0,A:0,D:0}], busyDelay=0, chargeTicks=0, camTickAcc=0, replayFlash=0;
  let uziCapTotal=0, aiMoving=false, aiElapsed=0; // AI整回合看門狗（v10）
  let nameModeTeam=0, delCooldown=0, pCooldown=0, pPaused=false, fKeyCooldown=0;
  let bannerQueue=[], turnElapsed=0, lockedReplay=true, leagueMode=true;
  let pendingShots=[], airStrikeTimer=-1, airStrikeData=null, currentMaxDmg=50;
  let dmgDealt=[0,0], bestShot={dmg:0,team:-1,roster:-1}, shotDmg=0, enemyVoiceSaid=false; // v12-22 bestShot存射手roster
  let suddenActive=false, wormStats=[[],[]], matchStats=[], shotKills=0, lastFKey=null, fToggle=0, edgeScroll={x:0,y:0};
  let shakePhase=0, shakeAmp=0, airstrikeTurn=false, mineArmTimer=0, pendingKillFlag=false, prevActive=null;
  let lastWinner=-1, deathWorm=null, deathFlag=false, lastMainVictim=null, voiceDmgSelf=0, voiceDmgOther=0, matchAgg=null, _aggMerged=false; // v9 C1語音/統計；v10 _aggMerged防checkEnd重複併入
  let zoomTarget=1, maskCache=null, maskSheet=null, sheetW=320, girderMaskCache={};
  let uziFiring = false, uziTimer = 0, uziShots = 0, drillEntity = null, matchEnding = false;
  let miniFiring=false, miniTimer=0, miniShots=0;
  let ammo = [{}, {}];
  let crates = [], turnCount = 0, cheatBackup = null; // v27武器箱獨立陣列；v28 cheatBackup開作弊前彈藥備份（比照選項層備份0x1fcc8語意）
  const CRATE_POOL=["teleport","airstrike","minigun","dynamite","homing","cluster","sheep","banana","banana","airstrike","teleport","homing","homing","minigun","sheep","dynamite"]; // 原版16槽獎勵表0x5eaf8/0x5eb38（零引用，v27依表接線）

  const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
  const uiBlocked = () => typeof window!=="undefined" && !!(window.__wormsWeaponPanelOpen || window.__wormsModalOpen); // v12-7 面板/modal統一攔截戰鬥輸入
  const rand = (a,b) => a + Math.random() * (b - a);

  let _loadAssetsPromise=null; // v11-34 loadAssets並行去重：並行呼叫共用同一Promise，失敗清快取可重試（原並行重複載入/解碼）
  function loadAssets() { if (_loadAssetsPromise) return _loadAssetsPromise;
    _loadAssetsPromise=loadAssetsOnce().catch(e=>{ _loadAssetsPromise=null; throw e; }); return _loadAssetsPromise; }
  async function loadAssetsOnce() {
    const need = { // v8只預載engine實際繪製圖，前端logo/kodata/scorb/展示圖由ui按需載，不重複解碼
      layer2:"image/mars/layer2.png", layer3:"image/mars/layer3.png",
      layer2Snow:"image/snow/layer2.png", layer3Snow:"image/snow/layer3.png", // v12-43 雪地色盤背景層（0x10705），缺圖fallback layer2/3
      back1:"image/hell/back1.png", back2:"image/hell/back2.png",
      mlayer2:"image/mars/mlayer2.png", mlayer3:"image/mars/mlayer3.png", // v18完整版火星背景（0x10714），缺檔fallback layer2/3替代
      snotSheet:"image/mars/snot_sheet.png", land1:"image/mars/land1.png", // v18 snot水/land1地形，缺檔fallback水面/l2h
      l1h:"image/pics/l1h.png", l2h:"image/pics/l2h.png", l1s:"image/pics/l1s.png", // 雪地變體追加（v22/v23，缺檔不擋）
      worms:"image/mars/worms.png", icons:"image/mars/icons.png",
      font1:"image/mars/font1.png",
      font2:"image/mars/font2.png", frontfnt:"image/mars/frontfnt.png",
      waterSheet:"image/water_sheet.png", lavaSheet:"image/hell/lava_sheet.png",
    };
    for (const _t of ["forrest","desert","beach","candy","nam","junk","geiger"]) { // v38完整版主題（缺檔fallback）
      need[_t+"Land"]=`image/${_t}/land1.png`; need[_t+"Layer2"]=`image/${_t}/layer2.png`; need[_t+"Layer3"]=`image/${_t}/layer3.png`; need[_t+"Water"]=`image/${_t}/water_sheet.png`; } // v23水面主題色盤版 // v8水/熔岩只載整表裁切，不再雙載80張逐幀
    await Promise.all(Object.entries(need).map(async ([k,p]) => {
      try { img[k] = await Assets.image(p); }
      catch (e) { if (["l1h","l2h","worms","icons"].includes(k)) throw e; }
    }));
    waterFrames = []; lavaFrames = []; // v8逐幀圖不再載入，render以整表waveFrameRect裁切（內容重複雙載浪費手機記憶體）
    // v6 接上提取 data 對照檔（manifest/色盤/圖示表/SFX表/KODATA規則/sprite幀表）
    img._data = {};
    for (const [k,p] of Object.entries({manifest:"data/manifest.json",iconsWeapons:"data/icons_weapons.json",
      sfxSegments:"data/sfx_segments.json",referenceTables:"data/reference_tables.json",
      spriteFrames:"data/worms_sprite_frames.json",kodata:"data/kodata.json",
      waterFrames:"data/water_frames.json",lavaFrames:"data/lava_frames.json",
      snowRemap:"data/snow_coltab1_remap.palette.json",hellRemap:"data/hell_coltab1_remap.palette.json",marsRemap:"data/mars_coltab1_remap.palette.json"}))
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
    img._data.missingKey=[]; // v24 B62：blob URL無檔名，舊includes判斷恆誤報，改不宣稱缺檔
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
    img._data.spriteGeom={cols:sf2.cols||20,rows:sf2.rows||48,cell:(parseInt(sf2.cell)||16),nonempty:sf2.nonempty_count||868,animCovered:sf2.anim_covered||0};
    img._data.kodataSeg=(img._data.kodata&&img._data.kodata.segments)||{left_bar:[0,133],ko_badge:[133,22],right_bar:[155,133]};
    img._data.kodataStripH=(img._data.kodata&&img._data.kodata.strip_h)||14;
    for(const k of ["snowRemap","hellRemap","marsRemap"]) if(img._data[k]) img._data[k+"Info"]={changed:img._data[k].changed_colors,tail:img._data[k].tail_unchanged,distinct:img._data[k].distinct_colors,tint:(img._data[k].colors||[])[1]};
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
  // v11-46 逐像素蟲遮罩（0x247e9）：以當前wormFrame的sheet alpha判定取代盒判定，
  // 座標+2px量化（查2x2區塊任一像素）防逐px取樣漏縫；canvas污染/無sheet退回原盒判定。
  // v12-33 錨點朝右x-3、朝左x-13（0x247e9/0x24b14）；狀態別偏移無表處明標待證據，oy沿用y-13不自創。
  // v13蟲錨點單一來源：原版動畫表0x5b38e寫入蟲欄位adx[0x1ccd1e]/ady[0x1ccd22]（0x1d18f），
  // 繪製與碰撞遮罩共用（遮罩0x24b14讀同欄位）；HTML5依狀態近似表值，render/mask不再各算一份。
  function wormAnchor(w) {
    let adx=0, ady=w._slopeDy||0;
    if (w.stateAnim) { const ae=(typeof animEntry==="function")?animEntry(w.stateAnim.kind):null;
      if(ae){adx=ae[3];ady=ae[4];} else if (w.stateAnim.kind===13){adx=-4;ady=-2;} else if (w.stateAnim.kind===14){adx=-1;ady=-2;} else if (w.stateAnim.kind===12){adx=-3;} }
    else if (entities.some(e=>e.type==="kamikaze"&&e.worm===w&&e.windup<=0)) adx=-8;
    else if (entities.some(e=>e.type==="teleport"&&e.worm===w)) adx=-1;
    else if (w===active && charging && ["grenade","cluster","banana"].includes(weapon)) ady=-3;
    else if (w===active && w.fireAnim>0 && ["bazooka","homing","blowtorch"].includes(weapon)) adx=-7;
    else if (w===active && weapon==="uzi") adx=-4;
    else if (w===active && weapon==="minigun") adx=-1;
    else if (w.hurtT>0 && w!==active) { adx=-1; ady=-2; }
    else if (w===active && w.idleT>10) ady=0;
    else if (w!==active && w.grounded && !w.tumble) ady=-2;
    return {adx, ady};
  }
  function wormMaskHit(w, px, py) {
    const boxHit = py>=w.y-9 && py<=w.y+1 && (w.facing>0 ? (px>=w.x-4&&px<=w.x+6) : (px>=w.x-7&&px<=w.x+3));
    const data = (typeof sheetAlpha==="function") ? sheetAlpha() : null;
    if (!data || !img.worms) return boxHit; // 污染退盒
    const frame = wormFrame(w);
    if (!Number.isFinite(frame)) return boxHit;
    if (img._data && img._data.spriteNonempty && !img._data.spriteNonempty.has(Math.round(frame))) return boxHit;
    const cols=(img._data&&img._data.spriteGeom&&img._data.spriteGeom.cols)||20;
    const sx=(Math.round(frame)%cols)*16, sy=Math.floor(Math.round(frame)/cols)*16;
    const _an=wormAnchor(w); // v13遮罩原點（0x24b14）：朝右x-3+adx、朝左x-13-adx、y-12+ady（舊y-13且無狀態偏移，差1px起）
    const ox = w.facing>0 ? w.x-3+_an.adx : w.x-13-_an.adx, oy = w.y-12+_an.ady;
    const qpx=Math.floor(px/2)*2, qpy=Math.floor(py/2)*2; // v12-33 世界座標2x2量化（0x24b14），非蟲局部座標
    for (let dy2=0; dy2<2; dy2++) for (let dx2=0; dx2<2; dx2++) {
      let lx=Math.floor(qpx+dx2-ox), ly=Math.floor(qpy+dy2-oy);
      if (w.facing<=0) lx=15-lx; // 左向鏡像（drawSprite flip）
      if (lx<0||lx>15||ly<0||ly>15) continue;
      const idx=((sy+ly)*sheetW+(sx+lx))*4+3;
      if (idx>=0 && idx<data.length && data[idx]>0) return true;
    }
    return false;
  }
  // v11-47 線段碰撞（0x257bc）：新→舊逐1px含兩端點取樣，命中蟲遮罩回傳最近新端者；
  // 原僅查substep終點，起點（生成點/上一位置）與線段中段蟲可能漏判。
  function segmentHit(x0, y0, x1, y1, pred) {
    const dist=Math.hypot(x1-x0,y1-y0), n=Math.max(1,Math.ceil(dist));
    for (let i=n; i>=0; i--) { const px=x0+(x1-x0)*i/n, py=y0+(y1-y0)*i/n;
      const w=worms.find(o=>pred(o) && wormMaskHit(o,px,py));
      if (w) return {worm:w,x:px,y:py};
    }
    return null;
  }

  async function start(themeName, teamDefs) {
    const _seq=++_startSeq; // v30並發開局只讓最後一次生效
    // v11-1 先驗地形圖才寫theme：原先寫theme再await/throw，失敗或舊請求會污染現行主題（音樂/落水/摩擦跟著錯）
    const wantTheme = themeName;
    let tab = null;
    const snowVariant = wantTheme==="snow-variant" || wantTheme==="l1s"; // 雪地變體地形選項（HTML5追加，v23）
    try { tab = await Assets.json(snowVariant ? "data/l1s.tab.json" : wantTheme === "snow" ? "data/l1h.tab.json" : "data/l2h.tab.json"); } // v18火星land1有檔用其TAB
    catch (e) { tab = null; } // tab缺失時由地形mask推表面，不擋開局（v9直接進入）
    const terrainImg = snowVariant ? (img.l1s||img.l1h) : wantTheme === "snow" ? img.l1h : img.l2h; // v19地形形狀l2h（火星/完整版主題形狀替代明標，紋理land1真檔覆蓋）
    const landTex = wantTheme === "mars" ? img.land1 : img[wantTheme+"Land"]; // v19 LAND1地形紋理320x200/224真檔
    if (snowVariant && !img.l1s && tab) { try { tab = await Assets.json("data/l1h.tab.json"); } catch(e) { tab=null; } } // v30變體地形圖回退l1h時tab一併回退，出生/地雷表面與地形圖一致
    if (tab) { // v12-26 TAB surface_y長度960/有限數驗證：長度錯整表作廢，單欄非有限數正規化999（無地表）
      if (!Array.isArray(tab.surface_y) || tab.surface_y.length!==WORLD_W) tab=null;
      else tab={...tab,surface_y:tab.surface_y.map(v=>Number.isFinite(v)?v:999)}; } // v14 Assets快取JSON深凍結，正規化改建新物件不回寫快取（v13開局失敗根因）
    if (_seq!==_startSeq) return; // v30舊開局請求在await後放棄，不覆寫新局
    if (!terrainImg) throw new Error("地形圖未載入"); // 驗證通過才寫入theme
    theme = snowVariant ? "snow" : wantTheme; // 變體沿用雪地音樂/落水/摩擦（v23）
    terrainCanvas = document.createElement("canvas");
    terrainCanvas.width = WORLD_W; terrainCanvas.height = TERRAIN_H;
    const tctx = terrainCanvas.getContext("2d", {willReadFrequently:true});
    if (landTex) { // v23地圖映射修正：LAND1為圖集，左上128x128才是地形紋理、其餘為裝飾物
      // （整張平鋪會把松樹/火箭等裝飾重複貼進地形並留矩形色塊，v19-v22錯誤）。
      // 原版完整版地形隨機生成（主題只載coltab1+land1，0x106cc switch）；生成演算法
      // 無反編譯證據，以下程序生成為適配替代明標，不再借用l2h地獄形狀/惡魔像。
      tab = null; // 形狀與l2h.tab不符，出生表面由mask推導
      const surf=[]; let base=210+Math.random()*50, ph1=Math.random()*9, ph2=Math.random()*9;
      for (let x=0;x<WORLD_W;x++) {
        let y=base+Math.sin(x/170+ph1)*46+Math.sin(x/63+ph2)*22+Math.sin(x/23+ph1*2)*7;
        const edge=Math.min(x,WORLD_W-1-x);
        if (edge<70) y+=(70-edge)*2.4; // 兩側斜入水面
        surf[x]=Math.max(120,Math.min(386,y)); }
      // 平滑
      for (let pass=0;pass<2;pass++) for (let x=1;x<WORLD_W-1;x++) surf[x]=(surf[x-1]+surf[x]*2+surf[x+1])/4;
      tctx.beginPath(); tctx.moveTo(0,TERRAIN_H);
      for (let x=0;x<WORLD_W;x++) tctx.lineTo(x,surf[x]);
      tctx.lineTo(WORLD_W,TERRAIN_H); tctx.closePath();
      const tile=document.createElement("canvas"); tile.width=128; tile.height=128;
      tile.getContext("2d").drawImage(landTex,0,0,128,128,0,0,128,128); // 紋理區128x128（實檔量測）
      const pat=tctx.createPattern(tile,"repeat");
      tctx.fillStyle=pat||"#654321"; tctx.fill();
      // 洞穴（適配）：地表下挖橢圓洞
      tctx.save(); tctx.globalCompositeOperation="destination-out";
      const nCave=2+Math.floor(Math.random()*3);
      for (let i=0;i<nCave;i++) { const cx=140+Math.random()*680, cy=surf[Math.floor(cx)]+55+Math.random()*45;
        if (cy<340) { tctx.beginPath(); tctx.ellipse(cx,cy,26+Math.random()*34,13+Math.random()*12,0,0,Math.PI*2); tctx.fill(); } }
      tctx.restore();
      // 裝飾物：圖集128x128以外連通元件，隨機置於地表（原版裝飾來源，放置規則適配明標）
      try { const ac=document.createElement("canvas"); ac.width=landTex.naturalWidth; ac.height=landTex.naturalHeight;
        const actx=ac.getContext("2d",{willReadFrequently:true}); actx.drawImage(landTex,0,0);
        const ad=actx.getImageData(0,0,ac.width,ac.height).data, seen=new Uint8Array(ac.width*ac.height), comps=[];
        for (let y=0;y<ac.height;y++) for (let x=0;x<ac.width;x++) {
          if (x<128&&y<128) continue;
          const i0=y*ac.width+x; if (seen[i0]||ad[i0*4+3]<=40) continue;
          let minx=x,maxx=x,miny=y,maxy=y; const stack=[i0]; seen[i0]=1;
          while (stack.length) { const i=stack.pop(), px=i%ac.width, py=(i/ac.width)|0;
            if(px<minx)minx=px; if(px>maxx)maxx=px; if(py<miny)miny=py; if(py>maxy)maxy=py;
            for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx=px+dx,ny=py+dy;
              if(nx<0||ny<0||nx>=ac.width||ny>=ac.height||(nx<128&&ny<128)) continue;
              const ni=ny*ac.width+nx; if(!seen[ni]&&ad[ni*4+3]>40){seen[ni]=1;stack.push(ni);} } }
          const w=maxx-minx+1,h=maxy-miny+1;
          if (w>=10&&h>=12&&w<=110&&h<=140&&!(w>56&&h<22)&&!(miny>160&&minx>180)&&!(w>70&&h<30)) comps.push({x:minx,y:miny,w,h}); } // 排除鋼樑圖（圖集右下寬扁拱形）
        const big=comps.filter(c=>c.h>=26); const pool=big.length>=3?big:comps; const nDeco=Math.min(pool.length,5+Math.floor(Math.random()*3));
        const usedX=[];
        for (let i=0;i<nDeco;i++) { let _tw=pool.reduce((a,c)=>a+c.h,0),_r=Math.random()*_tw,c=pool[0]; for(const _c of pool){_r-=_c.h; if(_r<=0){c=_c;break;}} // 大型裝飾（松樹等）加權
          let x=70+Math.random()*820, tries=0;
          while (usedX.some(u=>Math.abs(u-x)<110)&&tries++<8) x=70+Math.random()*820;
          usedX.push(x);
          const gy=surf[Math.floor(x)]; if (gy>345) continue;
          tctx.drawImage(landTex,c.x,c.y,c.w,c.h,Math.round(x-c.w/2),Math.round(gy-c.h+3),c.w,c.h); }
      } catch(e) { /* 裝飾失敗不擋開局 */ }
    } else {
      tctx.drawImage(terrainImg, 0, 0); // 雪地l1h/地獄l2h原版地形圖（主題id1/3）
    }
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

    // v25：attract原版多隊2-4隊（0x22b51 rand(2,4)）；正常對戰UI傳2隊，引擎支援2-4隊
    const defs = (Array.isArray(teamDefs)?teamDefs:[]).slice(0,4);
    while (defs.length<2) defs.push({name:"隊伍"+(defs.length+1),worms:["蟲一","蟲二","蟲三","蟲四"],energy:100,type:"human"});
    const TEAM_COLORS=["#ff5a4e","#4ea8ff","#5fd35f","#ffd75e"];
    teams = defs.map((t,i) => ({name:t.name||("隊伍"+(i+1)), color: TEAM_COLORS[i], energy:[75,100,125,150,175,200,225,250,275,300,325,350,375,400,425,450,475,500].includes(+t.energy)?+t.energy:100})); // v27 energy值域正規化
    teamTypes = defs.map(t=>["human","cpu_good","cpu_ok","cpu_poor"].includes(t.type)?t.type:'human'); // v11-33 teamTypes正規化：未知type回human，原任意字串使isAI誤判電腦且難度分支落空
    worms = []; projectiles = []; entities = []; particles = []; floaters = [];
    ammo = defs.map(()=>({}));
    for (const id of Object.keys(WEAPON_RULES))
      for (let t=0;t<defs.length;t++) ammo[t][id] = WEAPON_RULES[id].ammo;
    for (const id of Object.keys(FALLBACK_RULES))
      for (let t=0;t<defs.length;t++) if (ammo[t][id]===undefined) ammo[t][id]=FALLBACK_RULES[id].ammo; // v21開放彈藥1（HTML5追加）
    crates=[]; turnCount=0; // v27武器箱跨局重置
    cheatBackup=null; if (attract) for (let t=0;t<defs.length;t++) { ammo[t].banana=0; ammo[t].sheep=0; ammo[t].minigun=0; ammo[t].ninja=0; ammo[t].bungee=0; } // v30 attract追加武器彈藥0比照原版（0x5e5d0），AI展示不用香蕉/綿羊/迷你槍
    if (options.cheat && !attract) { cheatBackup=ammo.map(a=>({banana:a.banana,sheep:a.sheep})); for (let t=0;t<defs.length;t++) { ammo[t].banana=Infinity; ammo[t].sheep=Infinity; } } // v30作弊開局先備份初始彈藥，關閉還原不吃武器箱所得 // 作弊開啟0x13889：四隊香蕉/綿羊彈藥設-1（無限）；v28 attract不吃作弊彈藥（原版attract彈藥0）
    const placed = [];
    /* 出生抽樣 0x23f6e（v7 發射自爆修復）：x=32+rand(896)，TAB 接受 32..334；
       之後依 branch 掃描地形求 ret，蟲 y=ret-2。branch 由呼叫端逐次嘗試交替
       （0x24393 ecx xor 1）：0=由上往下每3列查（3,6,9…）找首個實心列，
       1=由 y=366 往上找最低地形塊頂面，頭頂 6px 內有實心（查 ret-8）則改走
       由上掃描。舊版一律 groundY(x,TAB-2) 取主地表且無頭頂淨空檢查，蟲常生在
       浮島下/凹口內，槍口前方即坡面，發射第一 tick 撞地形自爆。 */
    const scanDownRet = (x) => { let ebx=0;
      while (ebx<450) { const eax=ebx; ebx++; if (eax<=0) continue;
        ebx++; const row=ebx; ebx++; if (solid(x,row)) return ebx; }
      return ebx; };
    const spawnRet = (x,branch) => {
      if (!branch) return scanDownRet(x);
      let ebx=366;
      if (!solid(x,366)) { while (ebx>0) { const eax=ebx; ebx--; if (eax<=0) continue;
        ebx--; const row=ebx; ebx--; if (solid(x,row)) break; } }
      while (ebx>0) { const eax=ebx; ebx--; if (eax<=0) break;
        ebx--; const row=ebx; ebx--; if (!solid(x,row)) break; }
      const eax=ebx-5; ebx+=3;
      if (eax<=0 || !solid(x,ebx-8)) return ebx;
      return scanDownRet(x); };
    let spawnBranch=0;
    const spawnOk = (x,y) => Number.isFinite(y) && y>=16 && y<=376 && !solid(x,y) && (solid(x,y+1)||solid(x,y+2)) && !solid(x,y-8) && !solid(x,y-4); // v12-3 出生點驗y範圍/腳下支撐/頭頂淨空（0x23f6e）
    const sampleSpawn = (forMine=false) => { // v12-3 地雷抽樣允許y列實心（預置雷條件），蟲出生不允許嵌地
      for (let k=0;k<4096;k++) { const x=32+Math.floor(Math.random()*896);
        const h=tab.surface_y[x];
        if (h>=32 && h<=334) { const branch=spawnBranch; spawnBranch^=1;
          const ret=spawnRet(x,branch), y=ret-2;
          if (forMine ? (y>=16&&y<=376&&(solid(x,y+1)||solid(x,y+2))&&!solid(x,y-8)) : spawnOk(x,y)) return {x,h,ret,y}; } }
      return null; };
    const boxFree = (x,y) => !placed.some(p=>Math.abs(p.x-x)<24 && Math.abs(p.y-y)<24); // 24x24 方框排斥 0x24241
    let teamsX=32; // TEAMS連續掃描游標（0x24433，v16）
    for (let t=0;t<defs.length;t++) { for (let i=0;i<4;i++) {
      let x=100, y=100, ok=false;
      if (options.placing === 'teams') { // TEAMS放置0x2441c/0x242cb：x連續掃描、y=首個實心列(8..333)、蟲x=命中x+1、下一蟲+24
        for (let sx=teamsX; sx<928 && !ok; sx+=1) { const gy=groundY(sx,8);
          if (gy!==null && gy<334 && spawnOk(sx+1,gy-1)) { x=sx+1; y=gy-1; ok=true; teamsX=x+24; } } // v12-3 TEAMS出生同驗y/支撐/頭頂淨空；v7 y=地表-1（0x1b520）
      } else {
        for (let tries=0; tries<512 && !ok; tries++) {
          const smp = sampleSpawn(); if (!smp) continue;
          if (!boxFree(smp.x, smp.ret)) continue; // 排斥查 ret（0x2439a）
          x=smp.x; y=smp.y; ok=true;
        }
      }
      if (!ok) continue; // 512次失敗不放置（0x24365）
      placed.push({x,y:y+2}); // 排斥基準 ret=y+2（0x24241）
      const hp0 = teams[t].energy;
      worms.push({team:t, name:(defs[t].worms&&defs[t].worms[i])||("蟲"+(i+1)), x, y, vx:0, vy:0, pending:0, walkCounter:0, savedBounce:true,
                  hp:hp0, alive:true, facing:-1, aimStep:0,
                  savedWeapon:'bazooka', savedFuse:3, turnDelay:0, crouch:0, idleT:0, deadT:0, stateAnim:null, tumble:false, dispHp:hp0,
                  grounded:true, anim:Math.random()*10, hurtT:0, roster:i, stats:{kills:0,taken:0,dealt:0,bestKills:0,turnsTaken:0,acted:false}});
    } teamsX+=104; } // 隊末間距（0x244aa，v16）
    // v26: 出生保底，每隊至少一蟲，防零蟲隊卡局
    for (let t=0;t<defs.length;t++) if (!worms.some(w=>w.team===t)) {
      let bx=120+t*160, by=100, _fb=null;
      // v11-2 出生保底加boxFree並入placed：原取首個合法x不查24px排斥、且不入placed，保底蟲可與他蟲/預置地雷重疊
      for (let x=32;x<928;x+=8) { const h=tab.surface_y[x]; if (h>=32&&h<=334) { const ret=spawnRet(x,0); if (!spawnOk(x,ret-2)) continue; // v12-3 保底出生同驗
        if (!_fb) _fb={x,y:ret-2,ret};
        if (boxFree(x,ret)) { bx=x; by=ret-2; _fb={x,y:by,ret}; break; } } } // v7 保底亦走原版掃描
      if (_fb) { bx=_fb.x; by=_fb.y; placed.push({x:bx,y:_fb.ret}); }
      worms.push({team:t,name:(defs[t].worms&&defs[t].worms[0])||"蟲1",x:bx,y:by,vx:0,vy:0,pending:0,walkCounter:0,savedBounce:true,
        hp:teams[t].energy,alive:true,facing:-1,aimStep:0,savedWeapon:'bazooka',savedFuse:3,turnDelay:0,crouch:0,idleT:0,deadT:0,stateAnim:null,tumble:false,dispHp:teams[t].energy,grounded:true,anim:0,hurtT:0,roster:0,stats:{kills:0,taken:0,dealt:0,bestKills:0,turnsTaken:0,acted:false}});
    }
    // 開局預置地雷（預設8，0x244d6）：同抽樣器、branch 自 0 交替，y=ret-2 且該列須實心（0x2453c）
    spawnBranch=0;
    for (let m=0;m<(options.maxMines||0);m++) {
      for (let tries=0;tries<512;tries++) { const smp=sampleSpawn(true); if(!smp) continue;
        if (!boxFree(smp.x,smp.ret) || !solid(smp.x,smp.y)) continue;
        if (entities.some(e=>e.type==='mine'&&Math.abs(e.x-smp.x)<24&&Math.abs(e.y-smp.y)<24)) continue; // 地雷24px互斥（0x2bbcf |dx|<0x18且|dy|<0x18，v10註解明標不計項）
        placed.push({x:smp.x,y:smp.ret});
        entities.push({type:'mine',x:smp.x,y:smp.y,vx:0,vy:0,fuse:Infinity,preset:true,armT:0,counter:0}); // v8預置地雷武裝延遲0（EVIDENCE v8定案）；出生24px排斥使intro期間不誤觸
        break; }
    }
    zoom = 1; zoomTarget=1; camY = camTargetY = 0; dmgDealt=defs.map(()=>0); bestShot={dmg:0,team:-1,roster:-1}; lockedReplay=options.replay; pendingShots=[]; airStrikeTimer=-1; drawForced=false; killCount=0;
    turnTeam = Math.floor(Math.random()*defs.length); turnIndex = defs.map(()=>0); // 先手隨機rand(0,隊數-1)（0x12c93，A2-27）
    matchTime = attract ? ((window.__attract280?280:120)+250/TICK_HZ) : MATCH_SEC+250/TICK_HZ; // v17寬限250tick（舊+5秒） // attract120/280+250tick寬限（0x20d43，v25） // 本體10分使用者明定+250tick寬限
    matchEnding=false; _nextRoundDone=false; suddenDeathUsed=false; suddenActive=false; suddenPending=false; suddenAskPending=false; fuseVoiceSched=null; voicePoseWeapon=null; endGuard=false; active=null; prevActive=null; lastWinner=-1; burstCounter=0; chargeVoiceDone=false; paused=false; pPaused=false; // v32跨局殘留狀態全清，不帶入新局
    drillEntity=null; uziFiring=false; miniFiring=false; endGuard=false; introMusicDone=false;
    replayRec=null; replayPlay=null; replayKeyLock=false; nameMode=0; nameModeTeam=0; delCooldown=0; pCooldown=0; fKeyCooldown=0;
    bannerQueue=[]; bannerTimer=0; keys={}; keysTouch={}; mouse={x:0,y:0,wx:undefined,wy:undefined}; voiceFlags={}; enemyVoiceSaid=false; pendingSfx=[]; explosionOverflow=[]; // v27跨局清觸控鍵/滑鼠世界座標/爆炸溢出
    shake=0; windDisp=0; aiMoving=false; aiPlan=null; aiTimer=0; charging=false; power=0;
    shotsLeft=0; needTarget=false; mouseTarget=null; fuse=3; bounceHigh=true; lastFKey=null; fToggle=0; edgeScroll={x:0,y:0}; _hudKey=""; // v29新局HUD快取重置
    matchStats=worms.map(w=>w.stats); shotKills=0; deathTimer=0; deathWorm=null; deathFlag=false; lastMainVictim=null; voiceDmgSelf=0; voiceDmgOther=0; idleVoiceTimer=8; ambientTimer=8;
    shakeAmp=0; shakePhase=0; airstrikeTurn=false; mineArmTimer=0; pendingKillFlag=false; prevActive=null; // v8全域地雷武裝計時開局歸零
    girderStep=4; busyDelay=0; busyTimer=0; retreatTimer=0; camX=camTargetX=0; attackPose=null; lastAttacker=null; lastHurt=null; elapsedTicks=0; _aggMerged=false; // v10每局已用時間歸零（原跨局殘留灌水突然死亡詢問/結算）、本局統計未併入
    mousePauseCam=0; chargeTicks=0; update._burstAcc=0; selectTimer=0; // 開局重置補齊（A3-16）
    if (attract) matchAgg=null; // v33展示局統計不累積帶入正式比賽獎項
    explosions=[]; surrendered=defs.map(()=>false); if (roundWins.length!==defs.length) roundWins=defs.map((_,i)=>roundWins[i]||0); matchStartTs=performance.now(); introTimer=(attract?99:549)/TICK_HZ; // attract intro99tick（0x13592）
    mode = "battle";
    if (attract) { const ts=themeSong(); if(ts) AudioSys.playMusic(ts); else AudioSys.stopMusic&&AudioSys.stopMusic(); introMusicDone=true; } // v11-16 attract音樂不重播：原intro結束update再playMusic同曲重播；火星無音樂不冒充（v23）
    else { AudioSys.playMusic("wo-drums"); banner("地形產生完成"); } // 開局intro鼓聲（0x134dd），attract抑制訊息
    beginTurn(true);
  }

  function aliveWorms(t) { return worms.filter(w => w.alive && (t===undefined || w.team===t)); }
  const foeWorms = t => worms.filter(w=>w.alive && w.team!==t && !surrendered[w.team]); // v26: 投降隊不作敵方目標
  const isAI = t => attract || teamTypes[t]!=='human' || (aiEnabled && t===1);
  function beginTurn(first=false) {
    if (prevActive) { prevActive.savedAim=prevActive.aimStep; prevActive.savedWeapon=weapon; prevActive.savedFuse=fuse; prevActive.savedBounce=bounceHigh; } // v8引信/彈跳每蟲保存（0x17742存cd0a/cd0e、0x17775還原）
    pendingKillFlag=false; airstrikeTurn=false;
    settlePending(); pendingKillFlag=true; // 結算後即時死亡旗標（0x1d924）
    if (entities.some(e=>e.type==="deathanim")) { phase="busy"; busyTimer=0; return; } // v32死亡自爆結算前不換回合/判勝負，自爆可能波及新作用蟲
    if (checkEnd()) { replayKeyLock=false; return; } // v13比賽結束解除重播鍵盤鎖（原版狀態重置0x246f5）
    if (!first) { // v25多隊輪替：跳過全滅/投降隊（attract原版2-4隊0x22b51）
      for (let k=0;k<teams.length;k++) { turnTeam=(turnTeam+1)%teams.length;
        if (!surrendered[turnTeam] && aliveWorms(turnTeam).length) break; } }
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
    phase = "aim"; charging = false; power = 0; turnGrace = first ? 0 : 100/TICK_HZ; keys={}; keysTouch={}; replayKeyLock=false; // v13回合重置解除重播鍵盤鎖（0x1732d->0x246f5狀態歸0） // v12-6 beginTurn清keys/keysTouch，上一玩家按住不帶入；v31回合寬限
    active._aiMoveCount=0; active.stats.turnsTaken++; active.stats.acted=true; shotKills=0;
    { const pairs=[["uzi","minigun"],["cluster","banana"],["mine","sheep"]]; // v12-4 替代槽雙向映射（0x13775）：槽位有替代彈藥顯示替代、耗盡回同組基礎
      let sw=active.savedWeapon, _fromAlt=false;
      for (const [base,alt] of pairs) {
        if (sw===alt && !(ammo[turnTeam][alt]>0)) { sw=base; _fromAlt=true; }
        else if (sw===base && ammo[turnTeam][alt]>0) sw=alt; }
      if (!_fromAlt && ["homing","dynamite","mine","airstrike","teleport","kamikaze","prod","ninja","bungee","skip","surrender","girder"].includes(sw)) sw="bazooka"; // v12-4 綿羊耗盡回地雷不被排除表吞成火箭；v27其餘排除
      weapon = (sw && ammo[turnTeam][sw]>0) ? sw : "bazooka"; } // 保存武器remap/排除（0x175f1）
    prevActive=active;
    if (active.savedAim!==undefined) active.aimStep=active.savedAim; // 每蟲保存瞄準（0x17742）
    if (active.savedFuse!==undefined) fuse=active.savedFuse; if (active.savedBounce!==undefined) bounceHigh=active.savedBounce; // v8還原每蟲引信/彈跳
    currentMaxDmg=MAXDMG[weapon]||50; turnElapsed=0; shotDmg=0;
    selectTimer=0; lastFKey=null; fToggle=0; // v34F鍵循環不跨回合/玩家殘留 // v31 fuse/bounceHigh全域保留
    shotsLeft = 0; needTarget = false; mouseTarget = null;
    wind = attract ? 0 : Math.floor(Math.random()*33)-16;
    if (wind>0 && windDisp<=0) windDisp=-1; else if (wind<0 && windDisp>=0) windDisp=0; // 符號snap，顯示值跨回合保留（0x11dd6）
    remapTimer = first ? introTimer : 0; // 重映射只在比賽開始 intro（v4 C65）
    if (!first && remapCanvas) { /* v30非首回合不重建remapCanvas，長局每回合省960x400分配 */ }
    else {
    remapCanvas = document.createElement("canvas");
    remapCanvas.width = WORLD_W; remapCanvas.height = TERRAIN_H;
    const rctx = remapCanvas.getContext("2d");
    { const pal=img._data&&(theme==="hell"?img._data.hellRemap:theme==="mars"?img._data.marsRemap:img._data.snowRemap); // v31火星用mars係數(256,224,192)非雪地
      const c=pal&&pal.coefficients; // COLTAB1 remap係數 gray=(2R+5G+B)/8, c/256（0x10528，v11接data）
      rctx.filter = c&&c.length===3
        ? `grayscale(0.9) sepia(0.6) saturate(${Math.max(.2,c[0]/160)}) brightness(${Math.max(.5,c[2]/256)})`
        : (theme==="hell" ? "grayscale(0.85) sepia(0.7) hue-rotate(-25deg) saturate(1.6)"
                          : "grayscale(0.85) sepia(0.5) hue-rotate(150deg) saturate(1.3)"); }
    rctx.drawImage(terrainCanvas, 0, 0); }
    for (const w of worms) { w._hurtBy=null; w._turnKills=0; w._delayedShotDmg=0; w.crouch=0; } // v34蹲伏不跨回合在對手回合起跳 // v29擊殺歸屬/單回合擊殺不跨回合殘留
    aiTimer = 0; aiPlan = null; active.idleT = 0; shotDeaths=0; enemyVoiceSaid=false; lastMainVictim=null; active.aimTick=0; active._gCool=0; active.turnDelay=0; active.crouch=0; active.fireAnim=0; busyDelay=0; // 回合重置補齊（A3-16/A3-14）
    if (isAI(turnTeam)) keys = {}; // AI接手清鍵（0x2da39）
    centerCamOn(active.x, active.y); // v33回合置中依動態視野/縮放；v13直式觸控上移避控制甲板
    maybeDropCrate(first); // v27作弊武器箱掉落（追加設計：首回合必掉、之後每回合50%、同時上限3、attract不掉）
    if (first && !attract) banner(STR.getEm); // 段61非回合開始（v4 C23）
    if (isAI(turnTeam) && !attract) banner(STR.aiTurn);
    if (active) fx("star",active.x,active.y-18,{life:0.4,size:20}); // 回合開始作用蟲星芒裝飾（v18）
    pushHud();
  }
  const isTeleporting = w => entities.some(e=>e.type==="teleport"&&e.worm===w&&e.stage<3); // v30瞬移全程判定集中（物理跳過0x1b4b6）
  const isTeleportStage2 = w => entities.some(e=>e.type==="teleport"&&e.worm===w&&e.stage===2); // v11-42 瞬移免疫僅出現段stage2直擊/地雷（0x24b78），stage0/1不免疫
  let suddenPending=false, suddenAskPending=false; // v11-36 suddenAskPending旗標：詢問顯示中防重複詢問/手動觸發競態
  let fuseVoiceSched=null, voicePoseWeapon=null; // v11-40 引信語音全域單一排程（0x27325）；v11-21 語音pose依爆炸來源武器
  function applySuddenDeath() { suddenDeathUsed=true; suddenActive=true; matchTime=305;
    for (const w of worms) if (w.alive && !surrendered[w.team] && w.hp-(w.pending||0)>0) w.pending=w.hp-1;
    settlePending(); banner("突然死亡模式！全蟲血量變 1"); }
  function requestSuddenDeath(manual=false) { // v31延遲旗標：retreat/busy2/實體結算後才變1血（0x14ee4）
    // v11-9 近蟲已武裝地雷亦延遲：原不查地雷，變1血後近雷立即觸發直接殺
    const _nearMine=entities.some(e=>e.type==="mine"&&!e.dead&&worms.some(w=>w.alive&&!surrendered[w.team]&&Math.abs(w.x-e.x)<20&&Math.abs(w.y-e.y)<22)); // v12-10 未武裝近雷亦延遲（武裝後即在1血旁引爆）
    const _busy=entities.some(e=>["dynamite","sheep","deathanim","hook","ninja","bungee"].includes(e.type)) || projectiles.length || explosions.length || explosionOverflow.length || pendingShots.length || airStrikeTimer>0 || _nearMine; // v12-10 繩索上亦延遲
    if (manual) { // v11-38 手動突然死亡不中斷shotsLeft/蓄力（建議a）：原interruptLongActions清第二槍/蓄力/連射；改僅延遲變1血至結算
      if (_busy || shotsLeft>0 || charging || uziFiring || miniFiring || phase==="busy" || phase==="busy2" || phase==="firing" || phase==="drilling") { suddenPending=true; return; }
      applySuddenDeath(); return; }
    interruptLongActions();
    if (_busy || shotsLeft>0) { // v33不分phase：aim中爆炸佇列/投射物未結算前不變1血，免餘波直接殺
      suddenPending=true; shotsLeft=0; phase="busy"; busyTimer=0; return; }
    applySuddenDeath(); }
  function interruptLongActions() { // v30時間到/突然死亡中斷長動作
    uziFiring=false; miniFiring=false; shotsLeft=0; burstCounter=0; charging=false; power=0; if (active) active.crouch=0; // v11-41 中斷連射計數器清0 // v34中斷長動作一併取消蹲伏起跳 // v32中斷連射整串無效
    pendingShots=[]; airStrikeTimer=-1; airStrikeData=null;
    for (const e of entities) if (["ninja","bungee","hook"].includes(e.type) && e.worm && e.worm.alive) { const _w=e.worm; // v10站立/低速繩上蟲中斷不誤翻滾，空中或高速才墜落翻滾
      if (solid(_w.x,_w.y+1) && Math.hypot(_w.vx,_w.vy)<25) { _w.grounded=true; _w.tumble=false; _w.vy=0; } else { _w.grounded=false; _w.tumble=true; } }
    for (const e of entities) if (e.type==="teleport" && e.worm && e.worm.alive) { const _w=e.worm; // v10中斷瞬移須同步蟲狀態：未移動留原地站穩、已移動至目標給出現下墜速，不留凍結/懸空不一致
      if (e.stage>=2) { _w.x=e.tx; _w.y=e.ty; _w.vy=unitToPx(0x300); _w.grounded=false; }
      else { _w.grounded=solid(_w.x,_w.y+1); if (_w.grounded) _w.vy=0; } }
    entities=entities.filter(e=>!["drill","blowtorch","kamikaze","teleport","ninja","bungee","hook"].includes(e.type));
    drillEntity=null; if (["firing","drilling"].includes(phase)) { phase="busy"; busyTimer=0; } }
  function grantAmmo(team,id,n,reason) { // v27集中給彈：驗證/Infinity不加/上限99/提示刷新
    if (!ammo[team] || !ruleOf(id) || !Number.isFinite(n) || n<=0) return false;
    if (Number.isFinite(ammo[team][id]) && ammo[team][id]>=99) return false; // v12-17 彈藥滿99不給彈（追加明標），呼叫端不消耗武器箱
    if (ammo[team][id]===Infinity) { if (cheatBackup&&cheatBackup[team]&&(id==="banana"||id==="sheep")) cheatBackup[team][id]=Math.min(99,(cheatBackup[team][id]||0)+Math.floor(n)); banner(`武器箱：${weaponZh(id)}（作弊無限）`); _hudKey=""; if (hooks.onAmmoGrant) { try { hooks.onAmmoGrant(team,id); } catch(e) {} } pushHud(); return true; } // v30作弊無限給彈記入備份帳並通知面板刷新
    ammo[team][id]=Math.min(99,(ammo[team][id]||0)+Math.floor(n));
    banner(`武器箱：獲得${weaponZh(id)}×${Math.floor(n)}`); _hudKey=""; // v30給彈強制HUD刷新（非當前武器彈藥不在快取鍵內）
    if (hooks.onAmmoGrant) { try { hooks.onAmmoGrant(team,id); } catch(e) {} }
    pushHud(); return true; }
  const weaponZh = id => (WEAPONS.find(w=>w.impl===id)||{}).zh || id;
  function spawnCrate(x) { // v27武器箱生成（掉落規則HTML5追加，獎勵池依原版16槽表）
    if (mode!=="battle" || attract || matchEnding) return null; // v30選單/展示/結算中不生成武器箱
    if (crates.length>=3) return null;
    const cx = Number.isFinite(x) ? clamp(x,24,936) : 32+Math.floor(Math.random()*896); // v8掉落x與出生抽樣同域32..927（0x23f88）
    const c={x:cx,y:-20,vy:0,state:"falling",weaponId:CRATE_POOL[Math.floor(Math.random()*16)],amount:1,sway:Math.random()*6.28,landedT:0};
    crates.push(c); banner("武器箱掉落！"); return c; }
  function maybeDropCrate(first=false) {
    turnCount++;
    if (!options.cheat || attract || mode!=="battle" || matchEnding) return;
    if (first || Math.random()<0.5) spawnCrate(); }
  function updateCrates(dt) { // v27武器箱物理/拾取（追加設計：降落傘緩降、落地等待、任一活蟲接觸拾取給所屬隊）
    crates=crates.filter(c=>Number.isFinite(c.x)&&Number.isFinite(c.y)); // v29座標NaN箱子清除不永久佔上限
    if (!crates.length) return;
    for (const c of crates) {
      if (c.state==="falling") {
        const cratePrevX=c.x; c.vy=Math.min(c.vy+GRAV*0.35*dt,55); c.y+=c.vy*dt; c.sway+=dt*2; c.x=clamp(c.x+Math.sin(c.sway)*12*dt,16,944);
        if (solid(c.x,c.y-6)) { let up=0; while (c.y>0 && solid(c.x,c.y-6) && up<8) { c.y-=1; up++; } // v32嵌崖只推8px，深嵌回復水平位置不傳送上崖頂
          if (solid(c.x,c.y-6)) { c.y+=up; c.x=cratePrevX; } }
        if (solid(c.x,c.y)) c.x=cratePrevX; // v34武器箱搖擺撞崖面退回原x沿崖滑落，不嵌崖落地
        const gy=groundY(c.x,Math.max(0,c.y));
        if (gy!==null && c.y>=gy-2 && !solid(c.x,c.y-6) && !solid(c.x,c.y)) { c.y=gy-2; c.state="landed"; c.vy=0; fx("star",c.x,c.y-10,{life:0.3,size:14}); } // v34箱體嵌崖面不判定落地埋山 // v29箱體嵌崖不判定落地埋山
        else if (c.y>382) { c.dead=true; fx(theme==="hell"?"lavaFx":"splash",c.x,382,{life:0.5,size:24}); banner("武器箱掉進水裡了"); } // v30先判落地再判落水、門檻y>382與蟲一致，低地形/低鋼樑接得到箱
      } else if (c.state==="landed") {
        c.landedT+=dt;
        if (c.landedT>180) { c.dead=true; banner("武器箱消失了"); } // v28落地逾時180秒消失，不佔3箱上限（追加設計明標）
        else if (!solid(c.x,c.y+2) && !solid(c.x-4,c.y+2) && !solid(c.x+4,c.y+2)) { c.state="falling"; c.vy=0; c.landedT=0; } // v30落地支撐查y+2（箱底gy），原y+1恆空使落地/逾時/拾取狀態每幀跳動
        else { const w=(introTimer<=0 && turnGrace<=0 && !matchEnding && !charging && !entities.some(e=>e.type==="deathanim") && (phase==="aim"||phase==="retreat"||phase==="busy2")) ? worms.find(o=>o.alive && !surrendered[o.team] && o.grounded && !o.tumble && !o.stateAnim && o.crouch<=0 && Math.abs(o.x-c.x)<14 && Math.abs(o.y-c.y)<16) : null; // v8任一活蟲接觸拾取給所屬隊（與註解一致，原只active）；蓄力/死亡自爆/蹲伏中不拾
          if (w && grantAmmo(w.team,c.weaponId,c.amount,"crate")) { c.dead=true; fx("star",c.x,c.y-12,{life:0.45,size:22}); // v12-17 滿99 grant失敗不消耗箱（追加明標）
            floaters.push({text:weaponZh(c.weaponId),x:c.x,y:c.y-24,life:1.4,color:"#ffd75e"}); } }
      }
    }
    crates=crates.filter(c=>!c.dead);
  }
  function applyCheat(on,announce=true) { // v28作弊開關：開=備份後香蕉/綿羊無限（0x13889）；關=還原備份（選項層備份0x1fcc8語意）、清除武器箱；值未變不重套用防刷彈藥
    const next=!!on; if (next===options.cheat) { pushHud(); return; } // v30作弊同狀態重套用直接返回，不清武器箱/不重備份/不重複提示 // v29同值不重套用（原空分支未成立）
    if (next && !options.cheat) cheatBackup=ammo.map(a=>a?{banana:a.banana,sheep:a.sheep}:null);
    options.cheat=next;
    for (let t=0;t<ammo.length;t++) { if (!ammo[t]) continue;
      if (options.cheat) { if (!attract) { ammo[t].banana=Infinity; ammo[t].sheep=Infinity; } }
      else if (cheatBackup && cheatBackup[t]) { ammo[t].banana=cheatBackup[t].banana; ammo[t].sheep=cheatBackup[t].sheep; }
      else { if (ammo[t].banana===Infinity) ammo[t].banana=1; if (ammo[t].sheep===Infinity) ammo[t].sheep=1; } }
    if (!options.cheat) { crates=[]; cheatBackup=null; }
    if (announce && mode==="battle" && !attract) banner(options.cheat?"作弊模式已啟動（HTML5追加）":"作弊模式已關閉");
    pushHud(); }
  function banner(text) { // 訊息佇列4槽（0x1131d）；attract抑制（GENERATED LANDSCAPE例外0x188ec）
    if (attract && text && !text.startsWith("地形")) return;
    if (!text) { bannerQueue=[]; if (hooks.onBanner) { try { hooks.onBanner(""); } catch(e) {} } bannerTimer=0; return; } // v30 banner清除hook例外不中斷呼叫端
    if (bannerQueue.length>=4) bannerQueue.shift(); bannerQueue.push(text); // v10防禦性：佇列滿丟最舊未顯示訊息保最新（原滿4槽靜默丟新訊息，突然死亡/投降等重要訊息會遺失；原版佇列滿行為待證據）
    if (bannerTimer<=0) { if (hooks.onBanner) { const _bt=bannerQueue.shift(); try { hooks.onBanner(_bt); } catch(e) {} } bannerTimer=1.6; } } // v11-3 banner hook例外不二次shift：原catch再shift吞掉下一則訊息
  function teamScore(t) { // 評分 0x23122：SD開覆寫0x10000+team，關dealt初始分+存活(hp+2000)<<8
    if (surrendered[t]) return -1;
    const alive = aliveWorms(t);
    if (suddenActive) return alive.length ? 0x10000 + t : t; // v8計分看突然死亡實際狀態，拒絕後比血量、手動觸發亦同（0x23122）
    let sc = (((dmgDealt[t]||0) << 4) | t) & 0xff; // v31 dealt tiebreak低nibble
    for (const w of alive) sc += (Math.max(0, w.hp - (w.pending||0)) + 2000) << 8;
    return sc;
  }
  function checkEnd() {
    if (endGuard) return true;
    if (mode!=="battle") return mode==="over"; // v11-31 checkEnd mode守衛：選單/setup呼叫不誤判勝負改mode（原只查teams/worms非空）
    if (!teams.length || !worms.length) return false; // 開局前呼叫不炸流程（v10）
    const aliveTeams = teams.map((_,t)=>t).filter(t=>!surrendered[t] && aliveWorms(t).length);
    if (aliveTeams.length>1 && matchTime > 0) return false;
    endGuard = true; _nextRoundDone=false; mode = "over"; // v12-13 結算後允許nextRound一次
    const scores = teams.map((_,t)=>teamScore(t));
    const bestKey = Math.max(...scores.map(s=>s & ~0xf)); // v31清低nibble建winner mask（0x23208）
    const winners = drawForced ? [] : scores.map((s,t)=>(s & ~0xf)===bestKey && s>=0 && aliveWorms(t).length && !surrendered[t] ? t : -1).filter(t=>t>=0); // v32雙方全滅不雙勝，判和
    let winner = winners.length===1 ? winners[0] : -1; lastWinner=winner;
    const _firstMerge=!_aggMerged; _aggMerged=true; // v10同一局checkEnd重入（nextRound後未start等）不重複加勝場/併統計/聯賽
    if (_firstMerge) for (const t of winners) roundWins[t]++; // v31 mask內每隊各加勝場，雙勝成立
    const matchWin = winners.some(t=>roundWins[t]>=options.roundsToWin);
    if (!matchAgg || matchAgg.length!==teams.length) matchAgg=teams.map(()=>[0,1,2,3].map(()=>({kills:0,taken:0,dealt:0,bestKills:0,turnsTaken:0,acted:false,deaths:0,name:""}))); // v11-5 matchAgg存name供獎項遍歷roster
    if (_firstMerge) for (const w of worms) { const a=matchAgg[w.team][w.roster]; a.name=w.name; // v11-5 存name：出生失敗缺蟲時獎項仍可依roster顯示
      // 每局併入match累計器（C13）
      a.kills+=w.stats.kills; a.taken+=w.stats.taken; a.dealt+=w.stats.dealt;
      a.bestKills=Math.max(a.bestKills,w.stats.bestKills); a.turnsTaken+=w.stats.turnsTaken;
      a.acted=a.acted||w.stats.acted; if (!w.alive) a.deaths++; }
    if (_firstMerge && matchWin && !attract && leagueMode) { // 聯賽統計（0x232b5）：A=對敵傷害、D=承受傷害
      for (let t=0;t<Math.min(2,teams.length);t++) { league[t].P++; if (winners.includes(t)) league[t].W++; else league[t].F++; // v31聯賽雙勝雙方W
        league[t].A += matchAgg[t].reduce((s,a)=>s+a.dealt,0);
        league[t].D += matchAgg[t].reduce((s,a)=>s+a.taken,0); } } // 整場累計（C13）
    if (_firstMerge && matchWin && !attract && leagueMode) { // 每蟲長期統計，非FRIENDLY/attract才累計（0x217dd）
      for (let t=0;t<Math.min(2,teams.length);t++) for (let r=0;r<4;r++) { const a=matchAgg[t][r];
        if (!wormStats[t]) wormStats[t]=[];
        const st=wormStats[t][r]||(wormStats[t][r]={kills:0,deaths:0,turns:0});
        st.kills+=a.kills; st.turns+=a.turnsTaken; st.deaths+=a.deaths;
      } } // 整場累計（C13）
    const elapsed = Math.round(elapsedTicks/TICK_HZ); // tick累計（0x5e8d4）
    let title, text;
    if (!winners.length) { title = STR.draw; text = `${drawForced?"雙方同意判和。":STR.matchEnd} 勝場 ${roundWins.join("：")}・已用時間 ${Math.floor(elapsed/60)}:${String(elapsed%60).padStart(2,'0')}`; }
    else { const wnames=winners.map(t=>teams[t].name).join("、");
      title = (matchWin?STR.win(wnames):wnames+" 贏得本回合！");
      text = `勝場 ${roundWins.join("：")}（先贏 ${options.roundsToWin} 局）・已用時間 ${Math.floor(elapsed/60)}:${String(elapsed%60).padStart(2,'0')}`; }
    { // MATCH STATISTICS四獎項（0x21718-0x21857），同分後者勝、未行動不納入
      // v11-5 獎項候選遍歷roster（隊x0..3）存name：原只遍歷現存worms，缺蟲/名冊不全時候選遺漏
      const cand=[]; for (let t=0;t<teams.length;t++) for (let r=0;r<4;r++) { const st=matchAgg[t]&&matchAgg[t][r];
        if (st&&st.acted) { const w=worms.find(o=>o.team===t&&o.roster===r);
          cand.push({name:st.name||(w&&w.name)||("蟲"+(r+1)),alive:!!(w&&w.alive),surrendered:!!surrendered[t],stats:st}); } } // 獎項整場統計（C13）
      const pick=(keyFn,better,init)=>{ let best=null,bk=init;
        for (const w of cand) { const k=keyFn(w.stats,w); if (better(k,bk)) { bk=k; best=w; } }
        return {w:best,k:bk}; };
      const wotm=pick(st=>((st.dealt-st.taken)<<16)+st.dealt,(k,b)=>k>=b,0);
      const useless=pick((st,w)=>(st.dealt<<8)|(w.surrendered?1:0),(k,b)=>k<=b,0x7fffffff); // v11-4 最沒用獎項低位為surrendered旗標（0x21755），原誤用alive旗標
      const best=pick(st=>(st.bestKills<<16)+st.dealt,(k,b)=>k>=b,0);
      const violent=pick(st=>(st.kills<<16)+st.dealt,(k,b)=>k>=b,0);
      const line=(label,r,val,allowZero=false)=>r.w&&(allowZero||r.k!==0)&&r.k!==0x7fffffff?`・${label} ${r.w.name}（${val(r.w.stats)}）`:""; // v32最沒用key=0為合法結果照顯示
      text += `・比賽統計：` + teams.map((tm,t)=>`${tm.name}傷害 ${matchAgg[t].reduce((s,a)=>s+a.dealt,0)}`).join("／") +
        line("全場最佳蟲蟲（淨傷害）",wotm,st=>st.dealt-st.taken) +
        line("最佳一擊",best,st=>st.bestKills) +
        line("最暴力",violent,st=>st.kills) +
        line("最沒用（造成傷害）",useless,st=>st.dealt,true); // v32顯示kills且key0不漏獎
    }
    AudioSys.stopMusic(); if (AudioSys.cancelAmbient17) AudioSys.cancelAmbient17(); // v8結算取消環境聲計時不串到選單
    if (hooks.onOver) { try { hooks.onOver(title, text, {winner, winners:[...winners], matchWin, roundWins:[...roundWins]}); } catch(e) {} } // 結算hook例外不凍結（v10）
    return true;
  }

  // 圖章遮罩逐像素（0x29a94）：遮罩byte!=0x80才挖；sheet座標（v7 D44定案）
  const STAMPS={61:[256,573],41:[200,545],25:[168,545],21:[144,545],9:[128,545]};
  function sheetAlpha() { if (!img.worms) return null;
    if (maskCache && maskSheet===img.worms) return maskCache;
    maskSheet=img.worms; girderMaskCache={}; // v25 B16：換資源清快取，不沿用舊sheet
    try { sheetW=img.worms.naturalWidth||320; const sh=img.worms.naturalHeight||768;
      const c=document.createElement("canvas"); c.width=sheetW; c.height=sh;
      const g=c.getContext("2d",{willReadFrequently:true}); g.drawImage(img.worms,0,0);
      maskCache=g.getImageData(0,0,sheetW,sh).data; } catch(e) { maskCache=null; } // 畫布污染退回幾何圖章（v10）
    return maskCache; }
  function carveMaskAt(left, top, size) { // 左上角定位，逐像素挖除
    const data=sheetAlpha(); let src=(img._data&&img._data.referenceTables&&img._data.referenceTables.stamp_masks&&img._data.referenceTables.stamp_masks.stamps[size])||STAMPS[size];
    // v11-22 carveMaskAt驗src y/型別：原只驗x，src y越界/非數值/型別錯會讀錯列或NaN靜默不挖
    const _sheetH=data?Math.floor(data.length/4/Math.max(1,sheetW)):768;
    if (!Array.isArray(src) || src.length<2 || !Number.isFinite(src[0]) || !Number.isFinite(src[1]) || !Number.isFinite(size) || size<=0
        || src[0]<0 || src[1]<0 || src[0]+size>sheetW || src[1]+size>_sheetH) src=STAMPS[size]; // v30圖章座標越界回退內建表，不靜默不挖洞
    const x0=Math.max(0,Math.floor(left)), y0=Math.max(0,Math.floor(top));
    const x1=Math.min(WORLD_W,Math.floor(left)+size), y1=Math.min(TERRAIN_H,Math.floor(top)+size);
    if (x1<=x0||y1<=y0) return;
    const tctx=terrainCanvas.getContext("2d");
    let imgd=null; try { imgd=tctx.getImageData(x0,y0,x1-x0,y1-y0); } catch(e) {} // 污染時只挖mask（v10）
    for (let yy=y0;yy<y1;yy++) for (let xx=x0;xx<x1;xx++) {
      const mx=xx-Math.floor(left), my=yy-Math.floor(top);
      const dig = (data&&src) ? data[((src[1]+my)*sheetW+(src[0]+mx))*4+3]>0
        : Math.pow(Math.abs((mx-size/2)/(size/2)),3)+Math.pow(Math.abs((my-size/2)/(size/2)),3)<=1;
      if (dig) { mask[yy*WORLD_W+xx]=0; if (imgd) imgd.data[((yy-y0)*(x1-x0)+(xx-x0))*4+3]=0; } }
    if (imgd) tctx.putImageData(imgd,x0,y0); }
  let torchMaskStep=0;
  function carveStamp(x, y, w, h, frame, torchDiry=0) { // v28挖洞遮罩逐像素（stamp 0x29a94）：鑽875/火拳879/神風876/噴火860-874方向條帶/翻滾當前幀
    const MASKS={"16x8":[240,688],"16x14":[304,688],"14x10":[256,690]};
    let src=MASKS[w+"x"+h];
    if (w===16&&h===13) { const base=torchDiry<0?160:torchDiry>0?80:0; // v28噴火斜向遮罩：aim>=16上斜ebp+=160(0x1c9c5)、aim<=-16下斜+=80(0x1c981)，窗5步frame-start6..10
      src=[base+(torchMaskStep++%5)*16,690]; }
    if (w===16&&h===16&&Number.isFinite(frame)) src=[(frame%20)*16,Math.floor(frame/20)*16]; // 翻滾用當前蟲幀（0x1aedd）
    recordReplayTerrain({kind:"stamp",x,y,w,h,src:src?src.slice():null}); // v29重播重演鑽/噴火/神風挖洞（含噴火條帶src）
    const data=sheetAlpha();
    const x0=Math.max(0,Math.floor(x-w/2)), y0=Math.max(0,Math.floor(y-h/2));
    const x1=Math.min(WORLD_W,Math.ceil(x+w/2)), y1=Math.min(TERRAIN_H,Math.ceil(y+h/2));
    if (x1<=x0||y1<=y0) return;
    const tctx=terrainCanvas.getContext("2d");
    let imgd=null; try { imgd=tctx.getImageData(x0,y0,x1-x0,y1-y0); } catch(e) {}
    for (let yy=y0;yy<y1;yy++) for (let xx=x0;xx<x1;xx++) {
      const mx=xx-Math.floor(x-w/2), my=yy-Math.floor(y-h/2);
      const dig=(data&&src&&mx>=0&&mx<w&&my>=0&&my<h) ? data[((src[1]+my)*sheetW+(src[0]+mx))*4+3]>0
        : (()=>{ const ex=(xx-x)/(w/2), ey=(yy-y)/(h/2); return ex*ex+ey*ey<=1; })(); // 無sheet退橢圓近似
      if (!dig) continue;
      mask[yy*WORLD_W+xx]=0; if (imgd) imgd.data[((yy-y0)*(x1-x0)+(xx-x0))*4+3]=0; }
    if (imgd) tctx.putImageData(imgd,x0,y0); }
  function carveStampReplay(ev) { // v29重播專用：以錄製src逐像素挖洞
    const {x,y,w,h,src}=ev; const data=sheetAlpha();
    const x0=Math.max(0,Math.floor(x-w/2)), y0=Math.max(0,Math.floor(y-h/2));
    const x1=Math.min(WORLD_W,Math.ceil(x+w/2)), y1=Math.min(TERRAIN_H,Math.ceil(y+h/2));
    if (x1<=x0||y1<=y0) return;
    const tctx=terrainCanvas.getContext("2d");
    let imgd=null; try { imgd=tctx.getImageData(x0,y0,x1-x0,y1-y0); } catch(e) {}
    for (let yy=y0;yy<y1;yy++) for (let xx=x0;xx<x1;xx++) {
      const mx=xx-Math.floor(x-w/2), my=yy-Math.floor(y-h/2);
      const dig=(data&&src&&mx>=0&&mx<w&&my>=0&&my<h) ? data[((src[1]+my)*sheetW+(src[0]+mx))*4+3]>0
        : (()=>{ const ex=(xx-x)/(w/2), ey=(yy-y)/(h/2); return ex*ex+ey*ey<=1; })();
      if (!dig) continue;
      mask[yy*WORLD_W+xx]=0; if (imgd) imgd.data[((yy-y0)*(x1-x0)+(xx-x0))*4+3]=0; }
    if (imgd) tctx.putImageData(imgd,x0,y0); }
  function sampleTerrainColor(x,y,fallback="#c8b088") { // 地形採樣色（0x29b99，v18碎片共用）
    try { const px=terrainCanvas.getContext("2d").getImageData(clamp(Math.floor(x),0,959),clamp(Math.floor(y),0,399),1,1).data;
      if (px[3]>40) return `rgb(${px[0]},${px[1]},${px[2]})`; } catch(e) {}
    return fallback; }
  function spawnDebris(x,y,n=8) { // 碎片實體（0x298ad）顏色採樣地形（0x29b99，v18）
    const dc=sampleTerrainColor(x,Math.min(399,y+4));
    for (let i=0;i<n && particles.length<600;i++) particles.push({debris:true,x:x+rand(-6,6),y:y-4, // v27粒子上限
      vx:rand(-120,120),vy:rand(-220,-60),life:rand(.6,1.2),color:i%3?dc:"#fff3a0",r:1.6,bounces:0,phys:true,big:i%2===0,spin:0}); // v28小碎片spin欄位（原版a2旋轉量0x2b269）
  }
  function fx(kind,x,y,opts={}) { if (particles.length>=600) return; // v30粒子上限含fx路徑不超600 // v27粒子總量上限防手機掉幀
    // v15戰鬥素材粒子：星芒/水花/火焰/瞬移星/圖章閃光（sheet原圖裁切）
    particles.push({fx:kind,x,y,vx:opts.vx||0,vy:opts.vy||0,life:opts.life||0.4,
      maxLife:opts.life||0.4,age:0,size:opts.size||16,dir:opts.dir||1}); }
  let explosionOverflow=[]; // v27爆炸佇列溢出延後佇列（原滿24靜默丟棄與註解不符）
  function explode(x, y, radius, maxDmg, opts={}) {
    if (![x,y,radius,maxDmg].every(Number.isFinite) || radius<=0 || maxDmg<0) return; // NaN爆炸不污染pending/hp（v10）
    if (!("owner" in opts)) opts={...opts,owner:null}; // v28爆炸歸屬預設null無歸屬，呼叫點須明示owner（原預設active記錯隊）
    if (options.banzai) radius = Math.min(90, Math.trunc(radius*3/2)); // BANZAI 0x25b40
    const ey0=y+(opts.oy||0), ex0=x+(opts.ox||0); // 實體座標判定（0x25ac7）
    if (ey0 >= 382 || ey0 <= -32) { // 出界特殊路徑（0x25ad0）
      if (ey0 > 0 && ex0 <= 960) return; // 下方出界x<=960靜默、不查x>=0（0x25c17，v16更正A3-23）
      shakeAmp += 0x200; if (!opts.quiet) sfx(SFX.explosion, 0x40/255, ex0); return; } // v10界外震屏/音效聲像用實體座標ex0（0x25c17 edi），原用呼叫點x偏移-24聲像偏位
    // 延遲結算：傷害+2tick、挖洞+5tick、上限8滿槽丟棄新爆炸（0x25b17）
    if (explosions.length >= 24) { if (explosionOverflow.length<256) explosionOverflow.push({x,y,radius,maxDmg,opts}); return; } // v30溢出佇列真上限256，超過丟棄明標（原兩分支相同為死碼無上限） // v29溢出不靜默丟棄結算（原版上限8滿槽丟棄為原版行為，本版延後結算明標差異）
    explosions.push({x,y,radius,maxDmg,age:0,opts});
    shakeAmp += radius>40?0xe00:radius>=32?0xa00:0x400; // 震幅單位累加無cap（0x25bd8）
    if (!opts.quiet) { // 爆炸段55：半徑>40雙播、<=40音量3r+32（v4 C25）
      if (radius>40) { sfx(SFX.explosion,1,x-160); sfx(SFX.explosion,1,x+160); }
      else sfx(SFX.explosion,(radius*3+32)/255,x); // ebx=3r+32（0x25bbb）
    }
    if (particles.length<600) particles.push({boom:true,ex:x+(opts.ox||0),ey:y+(opts.oy||0),x,y,r:radius,life:0.2,maxLife:0.2,frame:0,age:0}); // v30爆炸視覺粒子受600上限
  }
  function settleExplosion(ex) {
    const {x,y,radius,maxDmg,opts}=ex;
    const exX=x+(opts.ox||0), exY=y+(opts.oy||0); // 實體座標
    // 結算順序：碎片→地雷→炸藥→蟲傷害（0x2a4c1）
    const exempt = options.banzai ? [34,84] : [23,56];
    if (!exempt.includes(radius) && !airstrikeTurn) { // 碎片擊飛集束/空襲彈（0x298ad），空襲回合抑制
      for (const q of projectiles) if (!q.dead && ["clusterlet","bananalet","airbomb"].includes(q.type)) { // v11-8 爆炸迴圈略過dead實體/投射物，原dead碎片仍被擊飛復活速度
        const dx=q.x-(exX+Math.trunc(radius/2)), dy=q.y-(exY+Math.trunc(radius/2));
        if (dx*dx+dy*dy<radius*radius) {
          q.vx=Math.sign(dx||1)*1.565*(radius-Math.abs(dx));
          q.vy=-0.782*(radius-Math.abs(dy)); if (!solid(q.x,q.y-1)) q.y-=1; } } } // v12-28 碎片擊飛y-=1前查淨空
    for (const e of entities) { if (e.dead) continue; // v11-8 dead地雷/炸藥不再被爆炸迴圈擊飛/連鎖
      const d=Math.hypot(e.x-exX,e.y-exY);
      { const mdx=e.x-(exX+Math.trunc(radius/2)), mdy=e.y-(exY+Math.trunc(radius/2));
        if (e.type==="mine" && mdx*mdx+mdy*mdy<radius*radius) { // 地雷擊飛中心+係數3.13（0x29790）
          const dist=Math.max(Math.abs(mdx),Math.abs(mdy));
          const scale=Math.trunc((radius*radius-(mdx*mdx+mdy*mdy))*50/(radius*radius));
          if (dist===0) { e.vx=0; e.vy=-scale*3.13; }
          else { e.vx=mdx*scale/dist*3.13; e.vy=mdy*scale/dist*3.13; }
          if (!solid(e.x,e.y-1)) e.y-=1; } } // v10地雷擊飛上移查天花板，不嵌山
      { const Rp=Math.trunc(12*radius/10), ccx=exX+Math.trunc(Rp/2), ccy=exY+Math.trunc(Rp/2);
        const cdx=Math.trunc(e.x-ccx), cdy=Math.trunc(e.y-ccy);
        if (e.type==="dynamite" && cdx*cdx+cdy*cdy<Rp*Rp && !e.dead) { // 連鎖R'=12R/10中心+R'/2整數d2（0x299a5，v16）
          e.dead=true; explode(e.x,e.y,45,50,{push:0,ox:-24,oy:-24,owner:e.owner||null,weapon:"dynamite"}); if (AudioSys.scheduleAmbient17) AudioSys.scheduleAmbient17(e.x); } } // 連鎖45/50（0x29a68）；v31段17連鎖當下直接排程帶座標
    }
    // 傷害中心（0x28cd8）：cx=實體x+(r>50?(r/2)*7/10:r/2)，cy=實體y+r/2+6+push
    const cx=exX+(radius>50?7*Math.trunc(radius/2)/10:Math.trunc(radius/2)), cy=exY+Math.trunc(radius/2)+6+(opts.push||0); // cx保留subpx（0x28cff，v16）
    for (const c of crates) if (!c.dead && Math.hypot(c.x-cx,c.y-cy)<radius) { c.dead=true; banner("武器箱被炸毀了"); } // v30箱子連鎖以傷害中心量測與蟲一致（原角點量測邊緣誤判）
    crates=crates.filter(c=>!c.dead);
    // v31綿羊不被爆炸連鎖（結算0x2a4c1不查綿羊）
    let nearSame=false, nearEnemy=false; const victims=[];
    for (const w of worms) {
      if (surrendered[w.team]) continue; // v11-42 爆炸濺射不享瞬移免疫（僅stage2直擊/地雷免疫0x24b78）；投降隊不吃爆炸傷害與擊退
      if (!w.alive && !(replayPlay && w._replayAlive)) continue; // v27重播依frame.alive顯示死蟲
      // v26: 繩索蟲不再免疫爆炸（原continue整段跳過傷害）
      const dx=Math.trunc(w.x-cx), dy=Math.trunc(w.y-cy), d2=dx*dx+dy*dy; // 整數px（0x28db2，v16）
      if (d2 < radius*radius) {
        let dmgF = Math.trunc(maxDmg*Math.trunc((radius*radius-d2)*235/256)/(radius*radius));
        if (dmgF >= Math.trunc(maxDmg*3/4)) dmgF += Math.trunc(maxDmg/10);
        const dmg = clamp(dmgF||1, 1, maxDmg);
        const remainBefore=Math.max(0,w.hp-(w.pending||0)); // v32主受害/語音封頂以剩餘血量計，不重複計已pending傷害
        damage(w, dmg, opts.owner); // v27歸屬owner
        if (w.alive) { // v12-20 爆炸致死後不再擊退死蟲（死亡動畫原地）
        let dist = Math.max(Math.abs(dx),Math.abs(dy)); // 切比雪夫 0x28150
        let ddx=dx, ddy=dy;
        if (dist===0) { dist=1; ddy=-1; } // dist0特例（0x28eda）
        w.vx += dmg*ddx*3.1299/dist; // 擊退係數32單位（0x28cd8，v16）
        { const inc=dmg*ddy*3.1299/dist;
          const incU=(Math.trunc(inc/TICK_HZ*512)|1); // trunc非round（v16）
          w.vy = Math.trunc(w.vy/TICK_HZ*512/2)/512*TICK_HZ + incU/512*TICK_HZ; }
        if (w.vx!==0) w.facing = w.vx>0?1:-1; // v34垂直爆炸vx=0不把蟲轉向左
        if (!w.tumble) sfx(SFX.tumble[Math.floor(Math.random()*3)],1,w.x); // 擊飛開始翻滾段6/7/8（0x29003，C1-11）
        w.tumble = true;
        if (!solid(w.x,w.y-4) && !solid(w.x,w.y-1)) w.y -= 1; // v8上移同時確認新位置y-1淨空，不推入天花板（0x28f6b）
        w.grounded=false; }
        victims.push({w, capped:Math.min(dmg,remainBefore)}); // v32封頂傷害主受害蟲模型（0x28eaf）
      } else if (d2 >= radius*radius && d2 < (radius+16)*(radius+16)) { // 近鄰彙總含等號圈（A3-23）
        const _vt=(opts.owner&&opts.owner.team!==undefined)?opts.owner.team:turnTeam; // v8近鄰語音以爆炸歸屬隊判同/敵，延遲爆炸不反
        if (w.team===_vt) nearSame=true; else nearEnemy=true; }
    }
    if (victims.length) { voicePoseWeapon=opts.weapon||attackPose||weapon; // v11-21 語音pose依爆炸來源武器，原dispatch用當下weapon（延遲地雷/炸藥時已換武器誤刪pose旗標）
      // 只看主受害蟲（封頂傷害最大，0x1d503，C1-04）
      let main=victims[0]; for (const v of victims) if (v.capped>main.capped) main=v;
      for (const v of victims) { if (v.w===active) voiceDmgSelf+=v.capped; else voiceDmgOther+=v.capped; } // 段15門檻（0x1d5e4，C1-03）
      const mw=main.w;
      if (mw===active) voiceFlags.self=true;
      else if (mw.team===turnTeam) voiceFlags.same=true;
      else { if (!enemyVoiceSaid) voiceFlags.firstEnemy=true; // 段60（0x1d503）
        if (Math.random()<0.5) voiceFlags.enemy=true; // enemy 50%（0x1d56c）
        if (main.capped===maxDmg) voiceFlags.samePose=true; } // v28段9門檻用本次爆炸maxDmg非全域currentMaxDmg
      if (main.capped>Math.trunc(maxDmg*3/4)) voiceFlags.big=true; // v28段54門檻用本次爆炸maxDmg
      if (lastMainVictim===mw && Math.random()<0.5) voiceFlags.again=true; // 段39主受害蟲相同50%（0x1d5a8）
      lastMainVictim=mw;
      if (active && active._hurtBy===mw) { voiceFlags.revenge=true; active._hurtBy=null; } // 段0消耗（0x2917a）
    } else if ((nearSame||nearEnemy) && Math.floor(Math.random()*4)===0) { voicePoseWeapon=opts.weapon||attackPose||weapon; // v11-21 近鄰語音pose亦依爆炸來源
      // 無人受傷才近鄰、兩旗標並存（0x29156，C1-06）
      if (nearSame) voiceFlags.nearSame=true;
      if (nearEnemy) voiceFlags.nearEnemy=true; }
  }
  function recordReplayTerrain(ev) { if (replayRec && !replayPlay) replayRec.terrain.push({frame:replayRec.frames.length,...ev}); } // v11-15 重播地形事件frame=frames.length（下一幀）：原length-1使挖洞提早一幀重演、首幀前事件全擠frame0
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
    carveMaskAt(exX+off[0], exY+off[1], stamp); recordReplayTerrain({kind:"mask",x:exX+off[0],y:exY+off[1],stamp}); fx("stampFlash",exX,exY,{life:0.15,size:stamp}); fx("star",exX+stamp/2,exY+stamp/2,{life:0.3,size:stamp}); // v30修v29註解吞碼：爆炸挖洞stamp閃光+星芒恢復執行（0x29a94）
    const gx=exX+(stamp===61?32:stamp===41?24:12), gy=exY+32; // 粒子生成點entity偏移
    const n = stamp===25?32:64;
    const irand=(a,b)=>Math.floor(rand(a,b+1));
    for (let i=0;i<n && particles.length<600;i++) particles.push({x:gx,y:gy,vx:unitToPx(irand(-1024,1024)),vy:unitToPx(irand(-1536,-512)), // v28粒子上限600全路徑
      life:999,color:cols[irand(0,3)],r:1,bounces:0,phys:true,pixel:true}); // 整數單位rand+rand選色（A1-23/25）
    spawnDebris(gx,gy,stamp===61?10:6); // 爆炸碎片圖採樣色（0x298ad/0x29b99，v18）
    const nb = stamp===61?16:stamp===41?12:8;
    for (let i=0;i<nb && particles.length<600;i++) particles.push({x:gx,y:gy,vx:unitToPx(irand(-1024,1024)),vy:unitToPx(irand(-1536,-512)),
      life:32/TICK_HZ,ageTicks:0,color:cols[irand(0,3)],r:1,bounces:0,phys:true,typeB:true}); // typeB壽命32tick（A1-22）
  }
  function damage(w, dmg, src) { // v30定案：pending累加、致死即時kill（pendingKillFlag恆true為本版模型，結算時點待證據0x1d924）；v27 src歸屬
    if (!w || !w.alive || !Number.isFinite(dmg) || dmg <= 0) return;
    if (surrendered[w.team]) return; // v11-42 damage移除瞬移免疫（0x24b78）：免疫僅stage2直擊/地雷由呼叫端閘門，stage0/1與爆炸/濺射照吃傷害；投降隊不吃傷害
    dmg = Math.min(999, Math.round(dmg));
    if (dmg<=0) return; // v11-7 damage round後0不中斷：原0.4傷round成0仍清蓄力/連射/轉busy
    const attacker=(src===undefined?active:src); lastHurt=w; // v28 src=null為無歸屬（預置地雷），未傳才用active
    const cappedDmg=Math.min(dmg, Math.max(0,w.hp-(w.pending||0))); // v26統計封頂餘血
    if (attacker && w!==attacker && (w.pending||0)<w.hp && (w.pending||0)+dmg>=w.hp) w._hurtBy=attacker; // v28擊殺歸屬記致命一擊來源，補刀不搶
    else if (attacker && w!==attacker && !w._hurtBy) w._hurtBy=attacker;
    w.pending = (w.pending||0) + dmg; w.hurtT = 92/TICK_HZ; w.dispHp=w.hp; // v33傷害當下同步顯示血量，HUD/名牌不滯留舊值
    w.stats.taken+=cappedDmg;
    if (attacker && w.team!==attacker.team) attacker.stats.dealt+=cappedDmg; // 自傷/同隊不計dealt（0x229de）
    if (attacker && w.team!==attacker.team) { dmgDealt[attacker.team]+=cappedDmg;
      if (attacker===active && attacker._shotTurn===turnCount) { shotDmg+=cappedDmg; if (shotDmg>bestShot.dmg) bestShot={dmg:shotDmg,team:attacker.team,roster:attacker.roster}; } // v12-22 存射手roster；v8延遲傷害不併入下一回合
      else { attacker._delayedShotDmg=(attacker._delayedShotDmg||0)+cappedDmg; if (attacker._delayedShotDmg>bestShot.dmg) bestShot={dmg:attacker._delayedShotDmg,team:attacker.team,roster:attacker.roster}; } } // v33延遲地雷/死亡自爆傷害亦計最佳一擊（佇列清空時重置累計）
    if (w===active) { // 自傷中斷鑽/連射/霰彈第二槍（0x29063）
      charging=false; power=0; // v29蓄力受傷取消，不在翻滾中放開射擊
      if (drillEntity) { drillEntity.dead=true; drillEntity=null; }
      if (uziFiring||miniFiring) burstCounter=0; // v11-41 受傷中斷連射計數器清0，在途子彈無效（0x2890c）
      uziFiring=false; miniFiring=false; shotsLeft=0;
      if (["firing","drilling","aim","busy2","retreat"].includes(phase)) { phase="busy"; busyTimer=0; } // v11-39 作用蟲受傷retreat亦轉busy（0x2903b）：原retreat保留可繼續撤退移動
      entities=entities.filter(e=>!(e.type==='kamikaze'&&e.worm===w)); } // 自傷取消神風（0x29063）
    if (w.crouch>0) w.crouch=0; // v28受傷清蹲伏，擊退不被吞、不到期照跳
    if (cappedDmg>0 && floaters.length<120) floaters.push({x:w.x, y:w.y-24, text:"-"+cappedDmg, life:1.2, color:"#ffd75e"}); pushHud(); // v32傷害浮字以剩餘血量封頂，不顯示過量傷害
    if (pendingKillFlag && w.pending>=w.hp) { w.hp=0; w.pending=0; kill(w,"hp"); }
  }
  function settlePending() {
    for (const w of worms) {
      if (!w.alive || !w.pending) continue;
      if (!Number.isFinite(w.pending)) w.pending=0;
      if (!Number.isFinite(w.hp)) w.hp=0;
      const shown=Math.min(w.pending,w.hp); w.hp -= shown; w.pending = 0; w.dispHp=w.hp; // v33結算當下同步顯示血量
      if (w.hp <= 0) { w.hp = 0; kill(w, "hp"); }
    }
    pushHud();
  }
  function kill(w, cause) {
    if (!w || !w.alive) return;
    w.alive = false; w.dispHp=0; killCount++; shotDeaths++; // v33死亡當下顯示血量歸零
    if (w===active) { charging=false; power=0; uziFiring=false; miniFiring=false; shotsLeft=0;
      if (["aim","retreat","firing","drilling","busy2"].includes(phase)) { phase="busy"; busyTimer=0; } } // active死亡必進busy結算（v10卡住）
    { const killer=w._hurtBy; if (replayRec && (cause==="water"||cause==="out")) replayRec.kills=(replayRec.kills||0)+1; // v12-32 雙殺重播計出界類死亡（落水/出界），不分隊伍/攻擊者（0x1790c/0x1b766）
    if (killer && killer!==w && w.team!==killer.team) { killer.stats.kills++;
      killer._turnKills=(killer._turnKills||0)+1; if (killer._turnKills>killer.stats.bestKills) killer.stats.bestKills=killer._turnKills;
      if (killer===active) shotKills++; } } // v29延遲擊殺（地雷/綿羊對手回合）也計bestKills
    { const aliveT=teams.map((_,t)=>t).filter(t=>!surrendered[t]&&aliveWorms(t).length);
      if (mode==="battle" && aliveT.length<=1 && ["aim","retreat"].includes(phase)) { matchEnding=true; phase="busy"; busyTimer=0; } } // v30延遲擊殺滅隊立即收尾，aim階段不再開火翻盤（事件打完才結算）
    if (cause === "water" || cause === "out") deathFlag=true; // 死亡旗標連動清除（0x16fab，C1-03/18）
    if (cause === "water") { playSplash(w.x); // 火星段65/地獄64/雪地14（0x16ffb，v23）
      voiceFlags.water=true; if (w.roster===0) voiceFlags.drown=true; // v12-21 落水語音依roster===0（0x1703e），非陣列序 // 兩旗標並存（0x17034/0x1703e，C1-18）
      banner(theme==="hell" ? STR.burned(w.name) : STR.drowned(w.name)); fx(theme==="hell"?"lavaFx":"splash",w.x,382,{life:0.64,size:32}); spawnDebris(w.x,380,4); } // 落水水花+碎片（v15/v18）
    else if (cause === "out") { sfx(SFX.outFall,1,w.x); voiceFlags.water=true;
      if (w.roster===0) voiceFlags.drown=true; banner(STR.blownOut(w.name)); } // v12-21 落水語音依roster===0（0x1703e）；段42帶座標（C1-18）
    else if (cause === "kamikaze") { banner(STR.died(w.name)); } // 神風已爆炸，不再自爆
    else { banner(STR.died(w.name)); deathTimer=48/TICK_HZ; deathWorm=w; deathFlag=true; // 48tick自死亡動畫開始（0x1dbee，C1-01）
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
    if (matchEnding || paused || pPaused || replayPlay || uiBlocked()) return false; // v12-7 fire()面板/modal攔截；v30 P暫停/重播不可射擊
    if (!["aim","drilling"].includes(phase)) return false; // v8 fire()本身phase閘門，busy/retreat/firing內部呼叫不開火（鑽頭停止走drilling）
    if (phase==="drilling" && !["blowtorch","drill"].includes(weapon)) return false; // v11-30 drilling僅鑽類可fire：原drilling中任何weapon都能fire誤觸第二武器
    if (phase==="aim" && (active.tumble || active.stateAnim || active.crouch>0 || Math.abs(active.vy)>=unitToPx(256))) return false; // v33蹲伏/擊飛/墜落放開不射擊
    if (!Number.isFinite(power01)) power01=0;
    power01=clamp(power01,0,1);
    if (!(ammo[turnTeam][weapon] > 0)) return false; // undefined/NaN彈藥視為無彈（v10）
    if (pendingShots.length) return false; // trigger未生成前不疊第二發（單槽0x276ac，v10）
    if (weapon==="mine" && !solid(active.x,active.y+1)) return false; // v10防禦性：空中不可放地雷（原跳躍頂點vy小可半空放雷，待證據明標）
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
    if (weapon==="girder" && !isAI(turnTeam) && mouse.wx!==undefined && Number.isFinite(mouse.wx) && Number.isFinite(mouse.wy)) mouseTarget={x:clamp(mouse.wx,16,944),y:clamp(mouse.wy,42,376)}; // v34鋼樑無效點選後空白放置仍依滑鼠預覽，不被needTarget擋下
    if (["girder","airstrike","teleport"].includes(weapon) && (!mouseTarget || !Number.isFinite(mouseTarget.x) || !Number.isFinite(mouseTarget.y))) { needTarget=true; mouseTarget=null; banner(STR.pickTarget); pushHud(); return false; } // v27無效選點不污染攻擊/重播狀態
    const _preSaved=active.savedWeapon, _prePose=attackPose, _preAttacker=lastAttacker, _preShotDeaths=shotDeaths, _preMaxDmg=currentMaxDmg; // v8放置失敗還原，不污染狀態
    active.savedWeapon = weapon; active._shotTurn=turnCount;
    attackPose = weapon; lastAttacker = active; if (!replayRec) shotDeaths = 0;
    if (lockedReplay && options.replay && !attract && !replayRec && // v11-13 霰彈第一槍replayRec不覆寫：原第二槍新建rec吞第一槍雙殺/幀，改續用同一rec累計
         ["bazooka","homing","grenade","cluster","banana","shotgun","uzi","minigun","dynamite","mine","airstrike","kamikaze","firepunch","dragonball","blowtorch","drill","prod","teleport","sheep"] /*v29原版錄製19種：14呼叫點0x16e21含共用尾段0x1885b（手榴彈/集束/香蕉/烏茲/迷你槍/綿羊）+瞬移0x19f2a+空襲0x1a107；鋼樑/跳過/投降/繩索不錄*/.includes(weapon))
      replayRec = {weapon, frames:[], terrain:[], t:0, deaths0:killCount, kills:0, owner:active, ownerTurn:turnCount, recAcc:0, // v29錄地形破壞事件；v10雙殺只計本發歸屬擊殺，延遲地雷/舊死亡不誤觸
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
    const spend = () => { const a=ammo[turnTeam][weapon]; if (a!==Infinity && a>0) ammo[turnTeam][weapon]=a-1; }; // v27扣彈下限保護不負數
    active.fireAnim = weapon==="uzi"?64/TICK_HZ:weapon==="minigun"?112/TICK_HZ:weapon==="teleport"?0:({grenade:15,cluster:15,banana:15,ninja:16,shotgun:15,kamikaze:31,firepunch:7,dragonball:12,prod:11,blowtorch:11,drill:15}[weapon]||7)*4/TICK_HZ; // v31香蕉15幀/忍者繩16幀 // 連射計數84/72、瞬移幀由實體驅動（0x1831d/0x19dd6，v16） // 段長=end-start（0x5b38e，v12） // step=4每幀4tick（0x5b38e）
    active.fireAnimTotal = active.fireAnim;
    switch (weapon) {
      case "bazooka": case "grenade": case "cluster": case "banana": case "homing": { // 香蕉開火分派state54->type55（0x17ffc/0x1818e，v20）
        spend(); if (weapon==="banana" && !(ammo[turnTeam].banana>0)) fuse=3; // v31香蕉耗盡引信重置3秒（0x1818e）
        const w0=weapon, fuse0=fuse, target0=mouseTarget, owner0=active;
        const trig = (isGren||w0==="banana") ? 48 : w0==="homing" ? 12 : 4; // 香蕉trigger48定案（動畫表0x5b38e段長，v10註解明標不計項） // trigger tick：baz4/homing12/gren48（0x1bc1b，A2-05/06）
        const powerVal0=powerVal;
        pendingShots.push({t:trig/TICK_HZ, type:w0, fn:()=>{ if (!owner0.alive) return; // v31生成座標trigger時讀蟲位置（0x276ac）
          const v2=aimVector(owner0), d302=dir30Of(v2); // v33trigger時以當下facing/aimStep重算速度，生成側與飛行方向一致（原混用新facing生成點+舊速度）
          const vel2={x:unitToPx(Math.trunc(((powerVal0-15)*d302.x*349)/256)), y:unitToPx(Math.trunc(((powerVal0-15)*d302.y*349)/256))};
          const sx2 = isGren ? owner0.x+owner0.facing*6 : owner0.x+(owner0.facing>0?3:-5)+d302.x*0.2;
          const sy2 = isGren ? owner0.y-12 : owner0.y-5+d302.y*0.2;
          if (w0==="bazooka"||w0==="homing") { sfx(SFX.launch,1,sx2); fx("star",sx2,sy2,{life:0.24}); particles.push({typeB:true,x:sx2,y:sy2,vx:0,vy:-20,life:32/TICK_HZ,ageTicks:0,color:"#aaa",r:1,bounces:0,phys:true}); } // 發射星芒+冒煙（v15）
          const rb=w0==="homing"?0.5:2/3; // 生成速度回退偏移（0x27814/0x278de）
          projectiles.push({type:w0, x:sx2-(["grenade","cluster","banana"].includes(w0)?0:vel2.x*rb/TICK_HZ), y:sy2-(w0==="homing"?2:0)-(["grenade","cluster","banana"].includes(w0)?0:vel2.y*rb/TICK_HZ), vx:vel2.x, vy:vel2.y, age:w0==="homing"?1:0,
            fuse: (["grenade","cluster","banana"].includes(w0)) ? fuse0 : null, target: target0, spin:0, owner:owner0, // 移除重複age覆蓋（A2-11）
            fuseVoiceDone:false});
        }});
        endAction(); break; }
      case "sheep": { // 綿羊開火state62->0x1879b：段38、生成實體0x2c706（v20）
        { let sf=active.facing; // v25依EXE 0x2c706：x偏移facing*1px、碰撞反向、兩側碰撞不生成
          const sheepFree=d=>!solid(active.x+d,active.y-6)&&!solid(active.x+d,active.y-1); // v7蟲y=地表-1，查頭(y-6)/身(y-1)淨空
          if (!sheepFree(sf) && sheepFree(-sf)) sf=-sf; // v33朝向側頭/身任一碰撞先試反側，不因頭碰就誤判放不出
          if (!sheepFree(sf)) { spend(); banner("綿羊放不出來"); pushHud(); endAction(); return true; } // v31生成失敗照扣彈藥結束回合（0x2c706）
          spend(); sfx(38,1,active.x); if (AudioSys.scheduleAmbient17Spawn) AudioSys.scheduleAmbient17Spawn(active.x);
          entities.push({type:"sheep",x:active.x+sf,y:active.y,dir:sf,
            vx:0,vy:0,fuse:5,owner:active,jumpCd:0,turnCd:0,age:0}); } // v31生成y=蟲y、初速0（0x2c706）；原版引信欄位寫500tick（0x2c7f1 mov $0x1f4）零讀取為死寫，本版5秒引信為追加設計明標（v10註解不計項）
        endAction(); break; } // v13綿羊不設撤退旗標[0x1ce1bc]（0x1879b只設busy[0x1ce234]=1/[0x1ce0f8]=1；炸藥0x183b9/地雷0x18434才設撤退），蟲不可撤退移動，busy等綿羊結算
      case "shotgun": { // dir30x400速度（0x2791d），生成y+1
        spend(); sfx(SFX.gun,1,sx); fx("star",sx,sy,{life:0.2}); // 段12立即播（0x18227，A2-07）霰彈槍口星芒（v15）
        { const _o=active,_step=active.aimStep,_f=active.facing; pendingShots.push({t:24/TICK_HZ,type:"shotgun",fn:()=>{ if(!_o.alive) return; const _a=-_step*2*Math.PI/256, d302=dir30Of({x:Math.cos(_a)*_f,y:Math.sin(_a)}); sfx(13,1,_o.x); projectiles.push({type:"shotgun",x:_o.x+(_f>0?3:-5)+d302.x*0.2,y:_o.y-5+d302.y*0.2+1, vx:unitToPx(d302.x*400),vy:unitToPx(d302.y*400),spin:0,age:0,owner:_o}); }}); } // v34霰彈第一發方向開火時鎖定，busy2調整第二槍瞄準不改第一發
        if (shotsLeft === 0) { shotsLeft = 1; phase = "busy2"; busyTimer=0; active._shotgunAim={aimStep:active.aimStep,facing:active.facing}; } // v12-35 霰彈第一槍存瞄準，第二槍恢復（0x18783）
        else { shotsLeft = 0; endAction(); } // 第二槍結束回合（W11）
        pushHud(); break; }
      case "uzi": { // 固定打完14發，放開不停，期間鎖操作
        if (!uziFiring) { spend(); burstCounter=84; uziFiring = true; uziTimer = 0; uziShots = 0; for (const w of worms) w._burstDmg=0; phase="firing"; update._burstAcc=1; } // v11-41 烏茲計數器84起（0x2890c）；開火當tick先遞減（0x27d28，v16）
        break; }
      case "minigun": { // 迷你機槍24發（0x18371）；彈藥表-1、每蟲旗標閘門（0x18d7f，v24更正）
        if (!miniFiring) { spend(); burstCounter=72; miniFiring = true; miniTimer = 0; miniShots = 0; for (const w of worms) w._burstDmg=0; phase="firing"; update._burstAcc=1; } // v11-41 迷你計數器72起（0x2890c）
        break; }
      case "dragonball": { // 水平直射vx=+-0x600單位、vy=0、壽命20tick、不可瞄準（0x27a72）
        spend(); // 龍焰發射原版無音效（段22僅蓄力語音0x1a608）
        { const _o=active,_f=active.facing;
          pendingShots.push({t:24/TICK_HZ,type:"dragonball",fn:()=>{ if(!_o.alive) return; projectiles.push({type:"dragonball",x:_o.x+(_f>0?1:-3),y:_o.y-3,
            vx:_f*unitToPx(0x600),vy:0,spin:0,age:0,life:20/TICK_HZ,owner:_o}); }}); } // 延遲24tick（A2-08）v26 owner存活檢查
        endAction(); break; }
      case "firepunch": case "prod": {
        spend();
        const isProd=weapon==="prod", _o=active, _f=active.facing;
        // 延遲判定：firepunch24tick/prod28tick（A2-09/10）；命中盒0x1d223（A2-19）
        pendingShots.push({t:(isProd?28:24)/TICK_HZ,type:weapon,fn:()=>{ if(!_o.alive) return; // v26 owner已死不出招
          const _f2=_o.facing, cxp=_o.x+(_f2>0?(isProd?5:4):(isProd?-6:-9)), cyp=_o.y-4; // v31 trigger時讀facing
          const w = worms.filter(w=>w.alive && w!==_o && !w.tumble && !w.stateAnim && !isTeleportStage2(w) && !surrendered[w.team] && !solid((_o.x+w.x)/2,(_o.y+w.y)/2-4) /*v11-42火焰拳直擊僅stage2免疫；v10防禦性不隔牆命中*/
            && Math.abs(w.x-cxp)<12 && (isProd?Math.abs(w.y-_o.y)<14:(w.y>cyp-17&&w.y<cyp+25)))
            .sort((a,b)=>Math.hypot(a.x-cxp,a.y-cyp)-Math.hypot(b.x-cxp,b.y-cyp))[0]; // v34近身命中盒內取最近蟲，不依名冊順序打較遠者
          if (w) { if (rule.dmg) damage(w, currentMaxDmg, _o); // v28近身傷害帶攻擊者
            w.vx = _f2*(isProd?unitToPx(512):unitToPx(768));
            if (!isProd) { w.vy = -unitToPx(1024); if (!solid(w.x,w.y-2)) w.y-=2; } // v15推vy不變（0x1c10c只寫vx=512單位）
            w.grounded=false; w.tumble=true; w.facing=_f2;
            sfx(isProd?[3,4,5][Math.floor(Math.random()*3)]:SFX.knockFly, isProd?0x40/255:0x80/255, isProd?_o.x:w.x); } // 推音量0x40、active聲像（0x1c060，C1-15）
          if (!isProd) { _o._punchCarve=0;
            if (!solid(_o.x,_o.y-4)) _o.y-=4;
            _o.vy=-150; _o.grounded=false; sfx(SFX.firePunch,1,_o.x); }
        }});
        phase="busy"; busyTimer=-0.8; charging=false; power=0; break; } // 50tick delay
      case "dynamite": { // 拋出受重力（v4 F3）
        spend(); sfx(SFX.place,1,active.x); // 炸藥放置段38（0x26293）
        if (AudioSys.scheduleAmbient17Spawn) AudioSys.scheduleAmbient17Spawn(active.x); entities.push({type:"dynamite",owner:active,x:solid(active.x+active.facing*3,active.y-4)?active.x:active.x+active.facing*3,y:active.y-4, // v34炸藥不生成在牆內爬牆/沉地
          vx:0,vy:-unitToPx(61),fuse:5,counter:0}); // v8炸藥x不移動，vx設0免邊緣放置被出界判定誤刪
        banner(STR.retreat); startRetreat(250/TICK_HZ) /*撤退上限250tick A2-15*/; break; } // 撤退=剩餘回合時間
      case "mine": { // 放置點蟲x、物理地雷（v4 F4）
        spend(); sfx(38,1,active.x); // Mine放置段38
        const mines=entities.filter(e=>e.type==="mine");
        if (mines.length>=24) mines[0].dead=true; // 24槽滿覆寫（0x2a956）
        if (AudioSys.scheduleAmbient17Spawn) AudioSys.scheduleAmbient17Spawn(active.x); mineArmTimer=250/TICK_HZ; entities.push({type:"mine",owner:active,x:active.x,y:active.y-1,vx:0,vy:0,fuse:Infinity,armT:0,counter:0}); // v8全域武裝計時250tick（0x18403設[0x1ce1b0]=250、0x17b24遞減；放新雷重置所有地雷武裝）
        banner(STR.retreat); startRetreat(250/TICK_HZ) /*撤退上限250tick A2-15*/; break; }
      case "girder": {
        if (!mouseTarget || !Number.isFinite(mouseTarget.x) || !Number.isFinite(mouseTarget.y)) { needTarget = true; mouseTarget=null; banner(STR.pickTarget); pushHud(); return false; }
        if (mouseTarget.x<16||mouseTarget.x>944||mouseTarget.y<8||mouseTarget.y>376||girderOverlap(mouseTarget.x,mouseTarget.y,girderStep*45)>0 || worms.some(w=>w.alive&&Math.abs(w.x-mouseTarget.x)<16&&Math.abs(w.y-mouseTarget.y)<12) || crates.some(c=>Math.abs(c.x-mouseTarget.x)<14&&Math.abs(c.y-mouseTarget.y)<14) || entities.some(e=>["mine","sheep","dynamite","hook","ninja","bungee","flame","deathanim"].includes(e.type)&&Math.abs(e.x-mouseTarget.x)<16&&Math.abs(e.y-mouseTarget.y)<12) || projectiles.some(p=>!p.dead&&Math.abs(p.x-mouseTarget.x)<16&&Math.abs(p.y-mouseTarget.y)<12) || [...explosions,...explosionOverflow].some(ex=>Math.hypot((ex.x+(ex.opts?.ox||0))-mouseTarget.x,(ex.y+(ex.opts?.oy||0))-mouseTarget.y)<ex.radius)) { sfx(SFX.confirm,1,mouseTarget.x); banner(STR.invalidSpot); mouseTarget=null; needTarget=true; pushHud(); replayRec=null; active.fireAnim=0; attackPose=_prePose; active.savedWeapon=_preSaved; lastAttacker=_preAttacker; shotDeaths=_preShotDeaths; currentMaxDmg=_preMaxDmg; return false; } // v8失敗還原保存武器/歸屬/統計 // v33鋼樑不壓飛行鉤/繩錨/火焰/死亡自爆；v32鋼樑放置失敗不播開火動畫/不留攻擊姿勢 // v12-11 鋼樑查投射物/爆炸佇列重疊
        spend(); sfx(SFX.girderPlace,1,mouseTarget.x); placeGirder(mouseTarget.x, mouseTarget.y, girderStep*45); fx("star",mouseTarget.x,mouseTarget.y,{life:0.3}); // 鋼樑放置段53+星芒（v15）
        mouseTarget = null; phase="busy"; busyTimer=-0.8; charging=false; power=0; break; }
      case "airstrike": { // 依半場方向、間距16跨度112（v4 F5），段18兩次
        if (!mouseTarget || !Number.isFinite(mouseTarget.x) || !Number.isFinite(mouseTarget.y)) { needTarget = true; mouseTarget=null; banner(STR.pickTarget); pushHud(); return false; }
        spend(); airstrikeTurn=true; sfx(66,1,active.x);
        const dir = mouseTarget.x<480 ? -1 : 1;
        airStrikeData={x:mouseTarget.x,dir,owner:active}; airStrikeTimer=1/TICK_HZ; // 延遲1tick生成（0x1a0b4）
        mouseTarget = null; endAction(); break; }
      case "teleport": {
        if (!mouseTarget || !Number.isFinite(mouseTarget.x) || !Number.isFinite(mouseTarget.y)) { needTarget = true; mouseTarget=null; banner(STR.pickTarget); pushHud(); return false; }
        const tx = Math.trunc(mouseTarget.x)+4, ty = Math.trunc(mouseTarget.y)+2;
        let invalid = tx<4||tx>956||ty<10||ty>376; // v26瞬移界內/水位上
        for (let i=0;i<8;i++) if (solid(tx-2+i,ty-2+i)) invalid=true; // 對角8點合法性（0x19d16）
        for (let yy=ty-9;yy<ty;yy++) for (let xx=tx-3;xx<=tx+3;xx++) if (solid(xx,yy)) invalid=true; // v10腳下列ty不入蟲身盒（蟲休息y=地表-1、腳下即地表，原含ty使貼地目標誤判非法）；對角8點原版檢查保留
        if (invalid || worms.some(w=>w.alive&&w!==active&&Math.abs(w.x-tx)<10&&Math.abs(w.y-ty)<12) || entities.some(e=>e.type==="mine"&&Math.abs(e.x-tx)<12&&Math.abs(e.y-ty)<12) || entities.some(e=>["sheep","dynamite","hook","ninja","bungee","flame","deathanim"].includes(e.type)&&Math.abs(e.x-tx)<12&&Math.abs(e.y-ty)<12) || crates.some(c=>Math.abs(c.x-tx)<14&&Math.abs(c.y-ty)<14) || projectiles.some(p=>!p.dead&&Math.abs(p.x-tx)<12&&Math.abs(p.y-ty)<12) || [...explosions,...explosionOverflow].some(ex=>Math.hypot((ex.x+(ex.opts?.ox||0))-tx,(ex.y+(ex.opts?.oy||0))-ty)<ex.radius)) { banner(STR.invalidSpot); mouseTarget=null; needTarget=true; pushHud(); replayRec=null; active.fireAnim=0; attackPose=_prePose; active.savedWeapon=_preSaved; lastAttacker=_preAttacker; shotDeaths=_preShotDeaths; currentMaxDmg=_preMaxDmg; return false; } // v8失敗還原保存武器/歸屬/統計 // v33瞬移不疊武器箱/飛行鉤/繩錨/火焰/死亡自爆；v32瞬移不疊蟲/雷/綿羊/炸藥 // v12-11 查投射物/爆炸佇列重疊
        spend(); sfx(SFX.teleport,1,active.x); // 瞬移確認段49
        entities.push({type:"teleport",worm:active,tx,ty,tick:0,stage:0}); // 總長約226tick（C1-12）；全域計時器[0x1ce044]=75tick（物理跳過閘門，v10註解明標不計項）
        mouseTarget = null; phase="busy"; busyTimer=0; break; }
      case "blowtorch": case "drill": { // 21幀固定行程（v4 G2/G3）
        if (drillEntity && !drillEntity.dead && drillEntity.worm===active && phase==="drilling") { drillEntity.stopReq=true; break; } // e184=1 cycle-end才停（0x19b8f，v16）
        if (drillEntity && (drillEntity.dead || drillEntity.worm!==active)) { drillEntity.dead=true; drillEntity=null; } // 殘留鑽頭不吃掉本回合開火（v10）
        spend();
        const bv = aimVector();
        drillEntity = {type:weapon, worm:active, t:weapon==='blowtorch'?468/TICK_HZ:745/TICK_HZ, total:weapon==='blowtorch'?468/TICK_HZ:745/TICK_HZ, hitDone:new Set(), tick:0, _stepIdx:0, _noiseIdx:0, _carveTick:25, // 鑽744+1收尾/噴火424+44反向（0x1c223/0x1c8a1，v16）
          dirx: weapon==="drill" ? 0 : bv.x, diry: weapon==="drill" ? 1 : bv.y};
        entities.push(drillEntity); phase = "drilling"; pushHud(); break; }
      case "kamikaze": {
        spend(); // trigger後才衝刺並播37（0x1bfee）
        entities.push({type:"kamikaze", worm:active, t:0, count:0, windup:120/TICK_HZ, hitDone:new Set()}); // v12-12 神風hitDone同蟲只命中一次；state32 trigger（0x1c510）
        endAction(); break; }
      case "ninja": case "bungee": { // v31飛行鉤type56（生成0x2799f速150dir30、無重力、>150消失、命中附著0x2bed1）；bungee追加共用
        if (entities.some(e=>(e.type==="ninja"||e.type==="bungee")&&e.worm===active&&!e.dead)) { detachRope(true); break; }
        spend();
        const rv=aimVector(), hd=dir30Of(rv);
        entities.push({type:"hook", ropeType:weapon, worm:active, x:active.x, y:active.y-8,
          vx:unitToPx(hd.x*150), vy:unitToPx(hd.y*150), t:0}); // v32鉤速dir30x150定點單位（0x2799f），非150px/tick瞬間射線
        phase="busy"; busyTimer=0; charging=false; power=0;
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
  function startRetreat(sec) { // v8撤退=剩餘回合時間（0x1829a/0x183b9/0x18434只設旗標[0x1ce1bc]，回合結束0x14012；無獨立5秒計時）
    phase = "retreat"; retreatTimer = isFinite(turnTime) ? Math.max(0,turnTime) : sec; charging = false; power = 0; pushHud();
  }
  const ropeOf = w => entities.find(e=>(e.type==="ninja"||e.type==="bungee")&&e.worm===w&&!e.dead);
  function detachRope(boost=false) { const e=active&&ropeOf(active); if (!e) return false;
    e.dead=true; active.grounded=false;
    if (boost && (active.vy<0 || Math.abs(active.vx)>=25)) active.vy=Math.min(active.vy,0)-unitToPx(512); // v10脫離上彈只在擺盪中（原靜止懸掛/站立脫離一律上彈512單位）；HTML5追加操作明標
    banner("已脫離繩索"); pushHud(); return true; }
  let girderStep = 4; let _startSeq=0; // v30開局序號防並發start交錯 // 8向步進，初始4
  function girderBitmap(angleDeg) { // 鋼樑bitmap逐像素（0x2b477）：水平/斜向圖縮至32x9 alpha
    const key=Math.round(angleDeg)%180;
    if (girderMaskCache[key]) return girderMaskCache[key];
    const data=sheetAlpha(); const cells=[];
    const ang=((Math.round(angleDeg)%180)+180)%180;
    const src=ang===90?[0,736,9,32]:(ang===45||ang===135)?[16,744,32,24]:[16,736,96,32]; // v27鋼樑表0x5ea2c entry0垂直920/entry1斜向921-922，水平維持收斂矩形不掃英文
    for (let ly=-4;ly<=4;ly++) for (let lx=-16;lx<16;lx++) {
      let on=true;
      if (data) { const px=src[0]+Math.floor((lx+16)/32*src[2]), py=src[1]+Math.floor((ly+4)/9*src[3]);
        on=data[(py*sheetW+px)*4+3]>0; }
      if (on) cells.push([lx,ly]); }
    girderMaskCache[key]=cells; return cells; }
  function girderCells(cx,cy,angleDeg) {
    const a=angleDeg*Math.PI/180, ca=Math.cos(a), sa=Math.sin(a);
    const out=[], seen=new Set();
    for (const [lx,ly] of girderBitmap(angleDeg)) { // v10鋼樑mask逐像素單格（0x2b477逐像素判定），原round+floor+ceil三組格使斜樑過厚約+2px
      const fx=cx+lx*ca-ly*sa, fy=cy+lx*sa+ly*ca;
      const px=Math.round(fx), py=Math.round(fy), k=px+","+py;
      if (!seen.has(k)) { seen.add(k); out.push([px,py]); } }
    // 補相鄰格間隙（斜向取整跳格）只沿線補點，不整體加厚
    const extra=[]; for (let i=1;i<out.length;i++) { const [ax,ay]=out[i-1],[bx,by]=out[i];
      if (Math.abs(bx-ax)+Math.abs(by-ay)>1 && Math.abs(bx-ax)<=2 && Math.abs(by-ay)<=2) {
        const mx=Math.round((ax+bx)/2), my=Math.round((ay+by)/2), k=mx+","+my;
        if (!seen.has(k)) { seen.add(k); extra.push([mx,my]); } } }
    return out.concat(extra); }
  function girderOverlap(cx, cy, angleDeg) { // bitmap逐像素重疊計數，零重疊才放置（0x2b666）
    let n=0; for (const [xx,yy] of girderCells(cx,cy,angleDeg)) if (solid(xx,yy)) n++;
    return n; }
  function placeGirder(cx, cy, angleDeg) {
    const len = 32, thick = 9, a = // 長32厚9
       angleDeg * Math.PI/180;
    const tctx = terrainCanvas.getContext("2d");
    tctx.save(); tctx.translate(cx, cy); tctx.rotate(a);
    if (img.worms) { const ang=((Math.round(angleDeg)%180)+180)%180;
      const gs=ang===90?[0,736,9,32]:(ang===45||ang===135)?[16,744,32,24]:[16,736,96,32];
      tctx.drawImage(img.worms,gs[0],gs[1],gs[2],gs[3],-len/2,-thick/2,len,thick); } // v27鋼樑依角度取原版表矩形
    else { tctx.fillStyle="#7d8a99"; tctx.fillRect(-len/2,-thick/2,len,thick); }
    tctx.restore();
    for (const [xx,yy] of girderCells(cx,cy,angleDeg)) // bitmap遮罩寫入地形
      if (xx>=0&&xx<WORLD_W&&yy>=0&&yy<TERRAIN_H) mask[yy*WORLD_W+xx]=1;
  }

  function updateProjectiles(dt) {
    for (const p of [...projectiles]) { // 快照迭代，新碎片下幀才更新（A3-24）
      const rule = ruleOf(p.type) || {dmg:30, radius:24, wind:false};
      p.age = (p.age||0) + dt*TICK_HZ; // tick
      if (Math.floor(p.age)%4===0 && p._fxAge!==Math.floor(p.age)) { p._fxAge=Math.floor(p.age); // v15投射物尾跡素材
        if (p.type==="dragonball") fx("flameFx",p.x,p.y,{life:0.3,dir:p.vx>0?1:-1});
        else if (["bazooka","homing"].includes(p.type)) particles.push({typeB:true,x:p.x,y:p.y,vx:0,vy:-15,life:32/TICK_HZ,ageTicks:0,color:"#aaa",r:1,bounces:0,phys:true});
        else if (["clusterlet","bananalet","airbomb"].includes(p.type) && Math.floor(p.age)%8===0) fx("star",p.x,p.y,{life:0.18,size:10});
        else if (["grenade","cluster","banana"].includes(p.type) && Math.floor(p.age)%8===0)
          particles.push({typeB:true,x:p.x,y:p.y,vx:0,vy:-10,life:24/TICK_HZ,ageTicks:0,color:"#aaa",r:1,bounces:0,phys:true}); } // 手榴彈/集束/香蕉冒煙尾跡typeB（v17）
      if (![p.x,p.y,p.vx,p.vy,p.age].every(Number.isFinite) || p.age>1500) { p.dead=true; continue; } // 投射物30秒/NaN看門狗（v10）
      const steering = p.type === "homing" && p.target && p.age>25 && p.age<250; // 轉向窗25<timer<250（0x28178）
      const applyVel = () => { // 先以舊速度移動、再更新速度（0x284cd）
        if (steering) { // 追蹤增量px/tick，不乘dt（0x28178，v7更正弱50倍）
          const dx=Math.trunc(p.target.x)-Math.trunc(p.x), dy=Math.trunc(p.target.y-2)-Math.trunc(p.y); // 整數px（0x28178，v16）
          const L=Math.round(Math.hypot(dx,dy)); if (L===0) return;
          const denom=clamp(1024-L,256,1024), k=denom/(1024*L)*TICK_HZ*dt*TICK_HZ;
          p.vx += dx*k; p.vy += dy*k; // 轉向期不加重力
          { const q=TICK_HZ/512; p.vx=Math.round(p.vx/q)*q; p.vy=Math.round(p.vy/q)*q; } // 量化回整數單位（0x2822c，v16）
          const cap=unitToPx(8*512); // 單分量上限8px/tick，另一分量等比例
          if (Math.abs(p.vx)>cap) { const f=cap/Math.abs(p.vx); p.vx*=f; p.vy*=f; }
          if (Math.abs(p.vy)>cap) { const f=cap/Math.abs(p.vy); p.vx*=f; p.vy*=f; } // v34追蹤雙分量皆超上限時逐一夾制，不只夾第一分量
        } else if (!["dragonball","shotgun","uzi","minigun"].includes(p.type)) {
          if (['clusterlet','bananalet','airbomb'].includes(p.type)) { if (p.vy<801) p.vy+=GRAV*dt; }
          else if ((["grenade","cluster","banana"].includes(p.type)) && p.vx===0 && p.vy===0 && (solid(p.x,p.y+1)||solid(p.x,p.y+2))) {} // v12-5 靜止手榴彈類無支撐恢復重力（0x270af），有支撐才靜止
          else p.vy = Math.min(p.vy + GRAV*dt, 1602);
          if (p.type==="bazooka") { const step = Math.trunc(Math.abs(wind)*10/16);
            p.vx += Math.sign(wind)*unitToPx(Math.trunc(step*512/75))*dt*TICK_HZ; } } };
      if (p.life !== undefined) { p.life -= dt; if (p.life<=-dt/2) { if (p.type==="dragonball") { entities=entities.filter(e=>e.type!=="flame"); entities.push({type:"flame",x:p.x+4,y:p.y+1,t:32/TICK_HZ,dir:p.vx>0?1:-1}); } p.dead=true; continue; } } // v8龍焰壽命20tick完整飛行後才結束（原移動前遞減少飛一tick）；火焰0x28888
      if (["uzi","minigun","shotgun"].includes(p.type) && Math.trunc(p.y)<=16) { p.dead=true; continue; } // v10子彈類上界統一y<=16清除（0x285f0 cmp $0x10、0x28637類型1/0x27/0x2f清狀態）；原霰彈y<-64與連射不一致、向上霰彈多飛80px；火箭/追蹤y<=16只略過碰撞續飛

      if (p.fuse !== null && p.fuse !== undefined) {
        if (!Number.isFinite(p.fuse)) p.fuse=0;
        p.fuse -= dt;
        // v11-40 引信語音全域單一排程、整數d2<10000（0x27325）：原每顆手榴彈各自排程且hypot<100，多顆重疊播/邊界不一致
        if (fuseVoiceSched && (fuseVoiceSched.p.dead || !projectiles.includes(fuseVoiceSched.p))) fuseVoiceSched=null;
        if (!p.fuseVoiceDone && p.type==="grenade" && p.vx===0 && p.vy===0 && p.fuse>37/TICK_HZ &&
            worms.some(w=>{ if(!w.alive) return false; const _dx=Math.trunc(w.x-p.x), _dy=Math.trunc(w.y-p.y); return _dx*_dx+_dy*_dy<10000; })) {
          // 首次接近100px後33tick播；接近時引信剩餘<33tick則永不播（0x27082）；全域僅一排程
          if (!fuseVoiceSched) fuseVoiceSched={p,at:p.fuse-33/TICK_HZ};
          if (fuseVoiceSched.p===p && p.fuse<=fuseVoiceSched.at) {
            if (fuseVoiceSched.at>0) sfx(SFX.fuseVoice,1,p.x);
            p.fuseVoiceDone=true; fuseVoiceSched=null; } }
        if (p.fuse <= 0) p._fuseExpired=true; // 先移動/反彈後引爆（0x271a0，v16）
      }
      // 線段步進碰撞（每px，防穿隧 0x284cd）
      const steps = Math.max(1, Math.ceil(Math.hypot(p.vx,p.vy)*dt));
      let hit=false;
      for (let i=0;i<steps && !hit;i++) {
        const _px=p.x, _py=p.y;
        p.x += p.vx*dt/steps; p.y += p.vy*dt/steps;
        p.spin = ((p.spin||0) + (p.vx>0?8:-8)*dt*TICK_HZ/steps) % 128; if (p.spin<0) p.spin+=128; // float累積不trunc（A3-18）
        if (p._bounceFx) p._bounceFx += p._bounceFx>0?-dt*TICK_HZ:dt*TICK_HZ, Math.abs(p._bounceFx)<0.5 && (p._bounceFx=0);
        // 蟲遮罩近似盒：右向dx[-3,5]左向[-6,2]、dy[-8,0]，翻滾不入遮罩（0xb8808，A1-05/06）
        // 原版碰撞遮罩排除發射者：0x24d07 以 ~(1<<activeIdx) 寫入遮罩字[0x1cdf86]再呼叫
        // 線段碰撞0x257bc，主投射物0x2862e/手榴彈0x272e6/碎片0x2ab18皆然。
        // 火箭生成點經速度回退偏移（0x27814，-2*vx/3）會落回發射者蟲身盒內，
        // 不排除owner即蓄力一高就發射自爆（舊版僅霰彈/連射/龍焰排除）。
        // v11-45 owner排除改作用蟲active（0x28620）：原排除p.owner，延遲投射物跨回合誤免owner/誤撞新active
        // v11-46/47 segmentHit新→舊逐1px含端點+wormMaskHit逐像素遮罩取代盒判定（污染退盒）；v11-42 僅stage2直擊免疫
        const _segHit = segmentHit(_px,_py,p.x,p.y, w=>w.alive && w!==active && !w.tumble && !isTeleportStage2(w) && !surrendered[w.team]);
        const hitWorm = _segHit ? _segHit.worm : null;
        if (p.type==="grenade" || p.type==="cluster" || p.type==="banana") { // 香蕉同手榴彈彈跳、引信到才引爆（0x270af/0x274ca，v24）
          const wormHit = hitWorm && hitWorm!==active; // v11-45 排除active非owner
          if ((p.y>8 && solid(p.x,p.y)) || wormHit) {
            const below=solid(p.x,p.y+1), above=solid(p.x,p.y-4);
            const side=[1,2,3].some(d=>solid(p.x+Math.sign(p.vx||1)*d,p.y-3));
            const ovx=p.vx, ovy=p.vy;
            const bnc=(v,c)=>unitToPx(Math.trunc(c*v/TICK_HZ*512)); // 探針分類只改對應分量（0x266c2，v16）
            let revertX=true, revertY=true; // v32回退軸向：落地不回退x使滾動可前進，撞牆不回退y
            if (side && (below||wormHit)) { p.vx=bnc(p.vx,-0.6); p.vy=bnc(p.vy,-0.6); if(!bounceHigh)p.vy/=3; } // 角落
            else if (side && !above) { p.vx=bnc(p.vx,-0.6); revertY=false; }
            else if (above && p.vy<0 && !below && !wormHit) { p.vy=bnc(p.vy,-0.3); if(!bounceHigh)p.vy/=3; revertX=false; } // 上方-0.3、MIN只除vy
            else if (below || wormHit) { p.vy=bnc(p.vy,-0.6); if(!bounceHigh)p.vy/=3; revertX=false; }
            else { p.vx=bnc(p.vx,-0.6); p.vy=bnc(p.vy,-0.4); if(!bounceHigh)p.vy/=3; } // v32 MIN彈跳所有vy反彈分支皆生效
            if (p.type==="grenade") { if (Math.abs(p.vx-ovx)>25) p._bounceFx=4; // v8反彈星芒看速度變化量（0x27472），修死表達式
              if (Math.abs(p.vy-ovy)>25) p._bounceFx=-4; } // 反彈星芒計數（A1-16）
            if (p.vy>-37.56 && p.vy<0 && below) p.vy=0; // >-384單位歸零（0x26830，v16）
            if (p.vy===0 && below) { const pgy=groundY(p.x,Math.max(0,p.y-2)); if (pgy!==null && p.y>pgy-2) p.y=pgy-2; } // v29滾動手榴彈吸附表面不逐幀沉地
            if (p.vy===0) { p.vx=unitToPx(Math.trunc(p.vx/TICK_HZ*512*230/256)); if (Math.abs(p.vx)<unitToPx(102)) p.vx=0; } // 摩擦單位域（0x26f09，v16）
            if (revertX) p.x=_px; if (revertY) p.y=_py; // v32反彈軸向回退接觸點（0x270af），滾動不被x回退凍結
            if (wormHit && !solid(p.x,p.y)) { const _l=hitWorm.x+(hitWorm.facing>0?-5:-8), _r=hitWorm.x+(hitWorm.facing>0?7:4); // v10手榴彈撞蟲推出蟲身盒近邊，不卡盒內逐tick重複反彈至引信
              p.x = Math.abs(p.x-_l)<Math.abs(p.x-_r) ? _l : _r; }
            /* 手榴彈彈跳原版無音、不設nearEnemy（C1-06/07） */
            hit=true;
          }
        } else if (p.type==="clusterlet" || p.type==="bananalet" || p.type==="airbomb") {
          // 碎片撞蟲遮罩+地形（0x2ad5d）；香蕉子彈丸55/50（0x2af26）、集束24/30，偏移(-8,-28)push10（v24）
          if (p.y>8 && p.x>=0 && p.x<960 && ((p.y<400 && solid(p.x,p.y)) || (p.y<382 && hitWorm))) { // v10碎片跨y=382仍撞水下地形引爆（原y<382整段排除，低地形碎片穿地落水不爆）
            if (p.type==="bananalet") explode(p.x,p.y,55,50,{push:10,ox:-8,oy:-28,owner:p.owner||null,weapon:"banana"});
            else explode(p.x,p.y,24,30,{push:10,ox:-8,oy:-28,owner:p.owner||null,weapon:p.type}); // v28子彈丸/空襲彈帶owner
            p.dead=true; hit=true; }
        } else if (p.type==="shotgun" || p.type==="uzi" || p.type==="minigun") {
          if (hitWorm) { bulletHit(p,hitWorm); p.dead=true; hit=true; }
          else if (solid(p.x,p.y)) { bulletHit(p,null); p.dead=true; hit=true; }
        } else if (p.type==="dragonball") {
          for (const e of entities) if (e.type==="mine" && !(p._mineKnocked&&p._mineKnocked.has(e))) {
            const mdx=e.x-(p.x+6), mdy=e.y-(p.y+6), md2=mdx*mdx+mdy*mdy; // 擊飛中心+6（0x28750，v16）
            if (md2<256) { (p._mineKnocked||(p._mineKnocked=new Set())).add(e); // v32同一龍焰對同一地雷只擊飛一次，不逐substep抬升
              const dist=Math.max(Math.abs(mdx),Math.abs(mdy),1);
              const scale=Math.trunc((256-md2)*50/256);
              e.vx=mdx*scale/dist*3.13; e.vy=mdy*scale/dist*3.13; if (!solid(e.x,e.y-1)) e.y-=1; } } // v10龍焰擊飛地雷同查天花板
          const dw=worms.filter(w=>w.alive&&w!==active&&!w.tumble&&!w.stateAnim&&!isTeleportStage2(w)&&!surrendered[w.team]&& // v11-42/45 龍焰直擊僅stage2免疫、排除active非owner
            Math.abs(w.x-(p.x+2))<12 && w.y>p.y-3 && w.y<p.y+15)
            .sort((a,b)=>Math.hypot(a.x-(p.x+2),a.y-p.y)-Math.hypot(b.x-(p.x+2),b.y-p.y))[0]; // v34龍焰命中盒內取最近蟲 // 判定盒dy(-3,15)（0x28663，v16）
          if (dw) { damage(dw,currentMaxDmg,p.owner||null); // v12-18 龍焰y<=16照查碰撞（0x28663）；v28帶owner
            dw.vx=(p.vx>0?unitToPx(0x533):-unitToPx(0x533)); dw.vy=-unitToPx(0x300); dw.y-=1;
            dw.facing=p.vx>0?1:-1; dw.grounded=false; dw.tumble=true; sfx(SFX.knockFly,1,p.x);
            entities=entities.filter(e=>e.type!=="flame"); entities.push({type:"flame",x:p.x+4,y:p.y+1,t:32/TICK_HZ,dir:p.vx>0?1:-1}); // 命中蟲亦生成火焰（0x28888，v16）
            p.dead=true; hit=true; }
          else if (solid(p.x,p.y)) { // v12-18 y<=16照查地形碰撞
            entities=entities.filter(e=>e.type!=="flame");
            entities.push({type:"flame",x:p.x+4,y:p.y+1,t:32/TICK_HZ,dir:p.vx>0?1:-1}); p.dead=true; hit=true; }
        } else if (p.y>16 && (hitWorm || solid(p.x,p.y-1))) { p._hitReason=hitWorm?("worm:"+hitWorm.name):"terrain"; detonate(p); p.dead=true; hit=true; } // v8線段碰撞終點y-1（0x284cd/0x257bc）；y<=16不碰撞續飛
      }
      applyVel(); // 移動後更新速度（B07）
      if (p._fuseExpired && !p.dead && p.y<=382 && !(p.x<0&&p.vx<0) && !(p.x>960&&p.vx>0)) { detonate(p); p.dead=true; } // v33引信恰在落水/出界同tick到期不水中引爆/分裂，交出界落水清除
      { const isFrag=["clusterlet","bananalet","airbomb"].includes(p.type);
        const isGren=["grenade","cluster","banana"].includes(p.type);
        const yOut=(["bazooka","homing"].includes(p.type)?p.y:p.y-1)>382;
        const xOut=(p.x<-32||p.x>992)||((p.x<0&&p.vx<0)||(p.x>960&&p.vx>0)); // v32邊緣生成向內飛不誤刪，向外飛出界才清除（0x27551）
        const _homingReturn=p.type==="homing" && p.age<250 && p.target && Number.isFinite(p.target.x) && Number.isFinite(p.target.y) && p.target.x>=0 && p.target.x<=960 && p.target.y<=382; // v12-19 追蹤飛彈出界轉向窗內（age<250，0x28178）目標在窗內可回場不清除
        if ((yOut || xOut) && !_homingReturn) {
          if (yOut && p.x>=0 && p.x<=960) { // v31落水音：碎片主題段、香蕉/炸藥類落水段，僅grenade/cluster播41（0x2af3f）
            if (isFrag) sfx(splashSeg(), p.type==="bananalet"?1:0x80/255, p.x);
            else if (p.type==="banana") playSplash(p.x);
            else if (["grenade","cluster"].includes(p.type) && Math.floor(Math.random()*5)===0) sfx(41,0x80/255,p.x);
            else if (p.type==="bazooka" && Math.floor(Math.random()*5)===0) sfx(41,0x80/255,p.x);
          }
          if (yOut && p.x>=0 && p.x<=960) fx(theme==="hell"?"lavaFx":"splash",p.x,382,{life:0.5,size:24}); // 投射物落水水花404-415（WATER 0x108fd，v18）
          if (yOut && (["bazooka","homing"].includes(p.type)||isFrag)) spawnDebris(p.x,380,6);
          p.dead=true;
        } }
    }
    projectiles = projectiles.filter(p => !p.dead);
  }
  function bulletHit(p, w) {
    const isUzi = p.type==="uzi"||p.type==="minigun", R = (ruleOf(p.type)||{}).radius || (isUzi?16:20); // v28半徑讀規則表單一真相
    if (isUzi && !(burstCounter>0)) return; // v11-41 連射計數器>0才有效（0x2890c）：中斷/計數歸零後在途子彈無效，原整串seq模型廢除
    const cap = p.type==="minigun"?80:50;
    const stamp=isUzi?9:21;
    { const _cl=p.x-stamp/2+(isUzi?Math.trunc(p.vx/400.6):0), _ct=p.y-stamp/2+(isUzi?Math.trunc(p.vy/400.6):0);
      carveMaskAt(_cl,_ct,stamp); recordReplayTerrain({kind:"mask",x:_cl,y:_ct,stamp}); } // v33子彈挖洞錄入重播，雙殺重播地形不缺彈孔
    fx("stampFlash",p.x,p.y,{life:0.12,size:stamp}); // 子彈圖章9/21閃光（0x29a94，v15）
    for (const c of crates) if (!c.dead && Math.hypot(c.x-p.x,c.y-p.y)<R) { c.dead=true; banner("武器箱被擊毀了"); } // v33子彈直擊武器箱亦摧毀，不穿箱打後方地形
    crates=crates.filter(c=>!c.dead);
    const nd=isUzi?64:128;
    for (let i=0;i<nd && particles.length<600;i++) particles.push({x:p.x,y:p.y, // v28子彈粒子亦受600上限
      vx:rand(-50,150)*Math.sign(p.vx||1),vy:rand(-100,100),life:.5,
      color:["#fff3a0","#ffb02e",sampleTerrainColor(p.x,p.y+2),"#888"][i%4],r:1,bounces:0,phys:true,pixel:true});
    const minePow=isUzi?16:20;
    for (const e of entities) {
      if (e.type==="mine") { const mdx=Math.trunc(e.x-(isUzi?(p.vx>0?p.x-2:p.x+8):(p.x+(p.vx>0?0:10)))), mdy=Math.trunc(e.y-(p.y-5)), md2=mdx*mdx+mdy*mdy; // 擊飛中心（0x29790，v16）
        if (md2<minePow*minePow) { const dist=Math.max(Math.abs(mdx),Math.abs(mdy),1);
          const scale=Math.trunc((minePow*minePow-md2)*50/(minePow*minePow));
          e.vx=mdx*scale/dist*3.1299; e.vy=mdy*scale/dist*3.1299; if (!solid(e.x,e.y-1)) e.y-=1; } } // v10子彈擊飛地雷同查天花板
      if (e.type==="dynamite" && !e.dead) { const _ccx=(isUzi?Math.trunc(p.x):p.x)+(p.vx>0?9:19), _ccy=isUzi?Math.trunc(p.y)+6:p.y+4; // v16連鎖中心=預偏移輸入點+19（0x299a5/0x2a6dc/0x2a89b）；舊把+19套在p上多偏x+8~10/y+1~11
        const cdx=Math.trunc(e.x-_ccx), cdy=Math.trunc(e.y-_ccy);
        if (cdx*cdx+cdy*cdy<38*38) { e.dead=true; explode(e.x,e.y,45,50,{push:0,ox:-24,oy:-24,owner:e.owner||null,weapon:"dynamite"}); } } // v28子彈連鎖炸藥帶owner
    }
    const cx=isUzi?(p.vx>0?p.x-2:p.x+8):(p.x+(p.vx>0?0:10)), cy=isUzi?Math.trunc(p.y)+4:p.y-2; // v16中心cy：烏茲ey+4（0x2a795/0x2a85e，舊+3差1）、霰彈hy-1約p.y-2（0x2a5da/0x2a6aa，舊-1差1）；cx原已等價（0x29210）
    for (const o of worms) if (o.alive && !surrendered[o.team]) { // v11-42 子彈濺射不享瞬移免疫（直擊已由segmentHit stage2閘門）
      const dx=Math.trunc(o.x-cx), dy=Math.trunc(o.y-cy), d2=dx*dx+dy*dy; // 整數dx/dy無-7偏移（0x291f8，v16）
      if (d2<R*R) { let dmg; // v30子彈傷害依0x291f8：霰彈base>18才+2（0x29309）；烏茲/迷你定額5、pending<50/80才給（0x29313-0x29359），非徑向衰減
        if (isUzi) dmg=(o.pending||0)<cap?5:0;
        else { const base=Math.trunc(25*(400-d2)/400); dmg=Math.min(25,base+(base>18?2:0)); }
        if (dmg>0) damage(o,dmg,p.owner);
        { let kvx=Math.sign(dx||1)*unitToPx(768), kvy=Math.sign(dy||1)*unitToPx(768); // dy=0擊退+768（0x29387，v16）
          if (isUzi) { const bc=burstCounter>0?burstCounter:(miniFiring?72:84); // v11-41 擊退除數依連射計數器
            const divisor=Math.max(1,(themeIndex()===2?bc>>2:bc>>3));
            o.vx=(o.vx+kvx)/divisor; o.vy=(o.vy/2+kvy)/divisor; } // v12-36 連射擊退除數套總速度（0x295ab），非只除增量
          else { o.vx += kvx; o.vy = o.vy/2 + kvy; } }
        if (!o.tumble) sfx(SFX.tumble[Math.floor(Math.random()*3)],1,o.x); // 子彈擊飛翻滾音（0x295f9，C1-11）
        o.tumble=true; o.grounded=false; }
    }
  }
  let lastDetonate=null; // 測試用：最近引爆點（debug.state）
  function detonate(p) { lastDetonate={type:p.type,x:Math.round(p.x),y:Math.round(p.y),age:Math.round(p.age||0),reason:p._hitReason||null,owner:p.owner&&p.owner.name,ox:p.owner&&Math.round(p.owner.x),oy:p.owner&&Math.round(p.owner.y)};
    if (["bazooka","homing"].includes(p.type)) { p.x-=Math.trunc(p.vx/TICK_HZ/2); p.y-=Math.trunc(p.vy/TICK_HZ/2); } // 引爆回退（0x28a4d）
    const rule = ruleOf(p.type) || {dmg:30, radius:24};
    const offMap={bazooka:[-16,-24,0],homing:[-16,-24,0],grenade:[-16,-24,5],cluster:[-12,-24,10],banana:[-12,-24,0],airbomb:[-8,-28,10],clusterlet:[-8,-28,10],bananalet:[-8,-28,10]}; // 香蕉母彈56/50 push0偏移(-12,-24)（0x26f41，v24） // 火箭push=0（0x28a4d）
    const [ox,oy,push]=offMap[p.type]||[-8,-12,0]; // 逐呼叫點實體偏移（v6 A08）
    explode(p.x, p.y, rule.radius, rule.dmg, {push, ox, oy, owner:p.owner||null, weapon:p.type}); // v28投射物爆炸帶owner；v11-21來源武器供語音pose
    if (p.type === "cluster" || p.type === "banana") { // 分裂5顆（集束0x25c81／香蕉0x25cdb，v24）
      const isBanana=p.type==="banana";
      // v8分裂不刪除既有同類小彈（槽位衝突無證據，無條件filter會吞彈）
      for (let i=0;i<5;i++)
        projectiles.push({type:isBanana?"bananalet":"clusterlet", slot:i, x:p.x, y:p.y-8/512, // v31分裂y偏移-8定點單位非-8px（0x25c81）
          vx:unitToPx(Math.floor(isBanana?rand(-512,513):rand(-768,769))),
          vy:unitToPx(Math.floor(isBanana?rand(-3072,-2047):rand(-2048,-1023))), spin:0, age:0, owner:p.owner});
    }
  }
  function updateEntities(dt) {
    for (const e of [...entities]) { // 快照迭代（A3-24）
      if (e.dead) continue; // v32已死實體不再多跑一tick（連鎖炸藥不二次引爆、鑽頭不續挖）
      if (!["dynamite","deathanim","teleport","mine","blowtorch","drill","kamikaze","flame","sheep","ninja","bungee","hook"].includes(e.type)) { e.dead=true; continue; } // 未知實體不卡busy（v10）
      if (e.t!==undefined && !Number.isFinite(e.t)) e.t=0;
      if (e.tick!==undefined && !Number.isFinite(e.tick)) e.tick=999;
      if (e.windup!==undefined && !Number.isFinite(e.windup)) e.windup=0;
      if (e.count!==undefined && !Number.isFinite(e.count)) e.count=999;
      if (["teleport","blowtorch","drill","kamikaze"].includes(e.type) && (!e.worm || !e.worm.alive)) {
        e.dead=true; if (drillEntity===e) drillEntity=null;
        if (phase==="drilling" || phase==="busy") { phase="busy"; busyTimer=Math.min(busyTimer,0); } continue; } // 實體主人死亡立即結束（v10）
      if (e.type === "dynamite") { // v8移除deathbomb死分支（無建立點且38/50與死亡自爆25/30不符0x1b7e9）
        { const dynPrevY=e.y; e.counter=(e.counter||0)+dt*TICK_HZ; e.y+=e.vy*dt; // 先移動後重力、不移動x（0x261ed，v16）
          e.vy=Math.min(unitToPx((Math.trunc(e.vy/TICK_HZ*512)+61)|1),1602); // vy=(vy+61)|1單位（v16）；v30終端速度cap1602防深坑穿薄地形
          { const dgy=groundY(e.x,Math.max(0,dynPrevY-2)); if (dgy!==null && e.y>dgy-2 && dynPrevY<=dgy+6 && dgy>dynPrevY-2 && e.vy>0 && e.y-dgy<40) { e.y=dgy-2; if (e.vy<50) e.vy=0; } } // v34炸藥以移動前位置判表面，高速墜落/牆內不吸附爬牆
          if (solid(e.x,e.y+2) && e.vy>0) { e.vy=unitToPx(Math.trunc(-0.6*(e.vy/TICK_HZ*512))/2); if (e.vy>-37.56) e.vy=0; } // v33炸藥吸附y=表面-2，接觸查y+2；原y+1恆空使落地vy持續累積、地面被挖後瞬間高速墜落
          { const rt=Math.round(e.fuse*TICK_HZ); // 引信剩餘tick相位timer&0xf==0（0x27231，C1-08）
            if (rt!==e._lastFuseTick) { e._lastFuseTick=rt;
              if (rt>0 && (rt&15)===0) { sfx(SFX.dynamiteFuse,0x30/255,e.x); fx("star",e.x+8,e.y-12,{life:0.18,size:10}); } } } } // 引信火花星芒（v15）
        if ((e.y>382||e.x<-32||e.x>992||(e.x<0&&(e.vx||0)<0)||(e.x>960&&(e.vx||0)>0)) && !e.dead) { if (e.y>382) playSplash(e.x); // v34實體邊緣向內飛不誤刪，比照投射物 // v31炸藥落水播主題落水音非段41
          if (e.y>382&&e.x>=0&&e.x<=960) fx(theme==="hell"?"lavaFx":"splash",e.x,382,{life:0.5,size:24}); // 實體落水水花404-415/火焰946-951（v17）
          e.dead=true; continue; } // 實體落水段41（0x28b10）
        if (!Number.isFinite(e.fuse)) e.fuse=0;
        e.fuse -= dt;
        if (e.fuse <= 0) {
          explode(e.x,e.y,75,75,{push:2,ox:-24,oy:-24,owner:e.owner||null,weapon:"dynamite"});
          e.dead=true;
        }
      } else if (e.type === "deathanim") {
        e.t -= dt;
        if (!solid(e.x,e.y+1) && e.y<=382) { e.vy=Math.min((e.vy||0)+GRAV*dt,1602); e.y+=e.vy*dt; // v8空中死亡墜落至地面，不懸空爆炸
          const dgy=groundY(e.x,Math.max(0,e.y-2)); if (dgy!==null && e.y>=dgy-1) { e.y=dgy-1; e.vy=0; } }
        if (e.y>382) { playSplash(e.x); fx(theme==="hell"?"lavaFx":"splash",e.x,382,{life:0.5,size:24}); e.dead=true; } // v10空中死亡墜入水面即沉沒，不懸停水面等計時後水中自爆
        else if (e.t<=0) { explode(e.x,e.y,25,30,{push:10,ox:(e.worm.facing>0?-4:-14),oy:-24,owner:e.worm,weapon:"deathanim"}); // v28死亡自爆歸屬死者
          particles.push({debris:true,x:e.x,y:e.y,vx:rand(-25,25),vy:rand(-75,-50),life:1.2,color:sampleTerrainColor(e.x,e.y+2),r:1.6,bounces:0,phys:true},{debris:true,x:e.x,y:e.y,vx:rand(-25,25),vy:rand(-50,-25),life:1.2,color:sampleTerrainColor(e.x,e.y+2),r:1.6,bounces:0,phys:true});
          e.dead=true; }
      } else if (e.type === "teleport") { // 63tick段18#1、151tick移動、226tick段18#2出現（0x19dd6/0x1be34，C1-12）
        e.tick=(e.tick||0)+dt*TICK_HZ;
        if (e.stage===0 && e.tick>=63) { e.stage=1; sfx(SFX.teleportFx,1,e.worm.x); fx("sparkle",e.worm.x,e.worm.y-8,{life:0.5,size:24}); } // 瞬移消失星芒（v15）
        if (e.stage===1 && e.tick>=151) { e.stage=2; e.worm.x=e.tx; e.worm.y=e.ty; } // v29原版只寫x/y不清vx（0x1be34），出現後保留水平速度
        if (e.stage===2 && e.tick>=226) { e.stage=3; e.worm.vy=unitToPx(0x300);
          sfx(SFX.teleportFx,1,e.tx); fx("sparkle",e.tx,e.ty-8,{life:0.5,size:24}); e.dead=true; phase="busy"; busyTimer=0; } // 瞬移出現星芒（v15）
      } else if (e.type === "mine") { // 物理地雷（0x2a9c0）：vy先加重力、反彈MAX、旋轉計數依vx
        { let inc=Math.trunc(e.vx*0.16); if (inc===0&&e.vx!==0) inc=Math.sign(e.vx);
          e.counter=(((e.counter||0)+inc*dt*TICK_HZ)%128+128)%128; } // 計數trunc(vx單位/64)（A1-21/A3-18）
        if (e.armT>0) e.armT-=dt;
        if (!Number.isFinite(e.armT)) e.armT=0; // v29 NaN armT正規化不永不觸發
        const minePrevX=e.x, minePrevY=e.y; e.vy=Math.min(e.vy+GRAV*dt,1602); e.x += e.vx*dt; e.y += e.vy*dt; // v32地雷墜速上限與其他實體一致
        { const mgy=groundY(e.x,Math.max(0,minePrevY-2)); if (mgy!==null && e.y>=mgy-2 && minePrevY<=mgy+6 && e.vy>=0 && mgy>minePrevY-2) { e.y=mgy-2; if (e.vy<50) e.vy=0; } } // v34地雷撞高牆不吸附爬牆4px/tick
        if (solid(e.x,e.y)) { e.x=minePrevX; e.vx=unitToPx(Math.trunc(-0.6*(e.vx/TICK_HZ*512))); } // v34地雷嵌入牆面退回原x反彈，不沉入地形
        if (e.y>382||e.x<-32||e.x>992||(e.x<0&&e.vx<0)||(e.x>960&&e.vx>0)) { if (e.y>382) playSplash(e.x); // v34地雷邊緣向內飛不誤刪 // v31地雷落水音（0x2aca1）
          if (e.y>382&&e.x>=0&&e.x<=960) fx(theme==="hell"?"lavaFx":"splash",e.x,382,{life:0.5,size:24}); e.dead=true; continue; } // 落水水花（v17）
        if ((solid(e.x-3,e.y-4)&&e.vx<0)||(solid(e.x+4,e.y-4)&&e.vx>0)) e.vx=unitToPx(Math.trunc(-0.6*(e.vx/TICK_HZ*512))); // 地雷側面反彈（0x2a9c0，v16）
        if (solid(e.x,e.y+2) && e.vy>0) { if (Math.abs(e.vx)>50||e.vy>50) sfx(40,1,e.x); // v33地雷吸附y=表面-2，接觸查y+2（原y+1恆空、反彈/摩擦永不觸發）
          e.vy*=-0.6; if (e.vy>-37.56) e.vy=0; }
        if (e.vy===0 && solid(e.x,e.y+2)) { e.vx=unitToPx(Math.trunc(e.vx/TICK_HZ*512*230/256)); if (Math.abs(e.vx)<unitToPx(102)) e.vx=0; } // 地雷摩擦（0x26f09，v16）
        if ((e.armT||0)<=0 && mineArmTimer<=0 && introTimer<=0 && turnGrace<=0) { // v10 intro/回合寬限期間地雷不觸發（防禦性，出生近雷不開局即爆） // v8全域武裝計時未到不觸發（0x2ac07）；觸發盒dx(-17,17)dy(-12,20)嚴格（0x27ed4，A1-27）
          const tw=worms.find(w=>w.alive && !surrendered[w.team] && w.stateAnim?.kind!==24 && !isTeleportStage2(w) && // v11-42 地雷僅stage2出現段免疫不引爆，stage0/1照觸發（0x24b78）
            (w.x-(e.x-1))>-17 && (w.x-(e.x-1))<17 && (w.y-(e.y-2))>-12 && (w.y-(e.y-2))<20);
          if (tw) { tw.x-=tw.vx/TICK_HZ; tw.y-=tw.vy/TICK_HZ; // 回退一tick速度（A1-28）
            fx("star",e.x,e.y-4,{life:0.24}); explode(e.x,e.y,45,50,{push:5,ox:-24,oy:-24,owner:e.owner||null,weapon:"mine"}); e.dead=true; } } // 地雷觸發星芒（v15）；預置地雷無owner不記錯隊
      } else if (e.type === "blowtorch" || e.type === "drill") {
        // cycle模型（v16）：鑽60+36x19=744步移y+3/噪聲25+36k；噴火44+20x19=424步移x+-3y0/+-2/噪聲25+20k/反向44
        const w=e.worm, prevTick=e.tick||0; e.tick=prevTick+dt*TICK_HZ; e.t-=dt;
        const isDrill=e.type==="drill";
        const stepAt=k=>isDrill?60+36*k:44+20*k, noiseAt=k=>25+(isDrill?36:20)*k;
        if (w.alive) {
          while (e._stepIdx<20 && e.tick>=stepAt(e._stepIdx)) { e._stepIdx++;
            if (isDrill) w.y+=3; else { w.x+=Math.sign(e.dirx||w.facing)*3; w.y+=Math.sign(e.diry)*2; }
            if (e.stopReq && e._stepIdx<20) { e._stepIdx=20; e._noiseIdx=20; e._carveTick=425; e.tick=isDrill?744:424; e.t=isDrill?1/TICK_HZ:44/TICK_HZ; } } // v31提前停止同幀不跑完剩餘noise/carve
          while (e._noiseIdx<20 && e.tick>=noiseAt(e._noiseIdx)) { e._noiseIdx++;
            if (isDrill) { const probe=solid(w.x,w.y+4)||worms.some(o=>o.alive&&o!==w&&Math.abs(o.x-w.x)<=6&&w.y+4>=o.y-9&&w.y+4<=o.y+1);
              if (probe) sfx(SFX.drillNoise,1,w.x); // 探針(x,y+4)含蟲遮罩（0x1c366，v16）
              carveStamp(w.x+(w.facing>0?6:-6), w.y-1, 16, 8); fx("stampFlash",w.x+(w.facing>0?6:-6),w.y-1,{life:0.1,size:9}); // 圖章中心prevx+-6,prevy-1（0x1c1af，v16）+閃光v17
              if (!solid(w.x,w.y+4)) { w.vy+=unitToPx(61); w.y+=w.vy/TICK_HZ; } // 重力只在噪聲tick查（0x1c408，v16）
              if (w.y>376) { e.tick=744; e.t=1/TICK_HZ; } // prevy>376提前收尾（0x1c44d，v16）
              particles.push({typeB:true,x:w.x,y:w.y,vx:rand(-30,30),vy:-40,life:32/TICK_HZ,ageTicks:0,color:"#999",r:1,bounces:0,phys:true}); spawnDebris(w.x,w.y+2,2); // 鑽頭碎片採樣色（v18）
            } else { sfx(SFX.torchNoise,0x20/255,w.x); fx("flameFx",w.x+e.dirx*10,w.y-6+e.diry*6,{life:0.32,dir:e.dirx}); } }
          if (!isDrill) while (e._carveTick<=424 && e.tick>=e._carveTick) { e._carveTick+=4;
            carveStamp(w.x+e.dirx*6, w.y-3+e.diry*5, 16, 13, undefined, e.diry); if(Math.floor(e.tick)%16<4) spawnDebris(w.x+e.dirx*8,w.y,1); fx("flameFx",w.x+e.dirx*10,w.y-3+e.diry*5,{life:0.2,dir:e.dirx}); } // 首挖+25後每4tick（0x1cbe4，v16）+火焰圖v17
          w.vy=isDrill?w.vy:0;
          for (const o of worms) if (o.alive&&o!==w&&!o.tumble&&!o.stateAnim&&!isTeleportStage2(o)&&!surrendered[o.team]) { // v11-44 鑽/噴火命中補!stateAnim（0x27dbd）；v11-42僅stage2免疫
            const cx=w.x+(isDrill?(w.facing>0?2:-4):Math.sign(e.dirx||w.facing)*6);
            const cy=w.y+(isDrill?0:(e.diry<-0.5?-8:e.diry>0.5?0:-3));
            const hw=isDrill?18:11; // 判定盒鑽18/噴火11、dy(-6,14)（0x1c223/0x1c8a1，v16）
            if (Math.abs(o.x-cx)<hw && o.y-cy>-6 && o.y-cy<14 && !(e.hitDone&&e.hitDone.has(o))) {
              if(e.hitDone)e.hitDone.add(o); // v26同蟲只傷一次
              damage(o,currentMaxDmg,w); // v28鑽/噴火傷害帶操作蟲
              o.vx=Math.sign(o.x-w.x||1)*unitToPx(768);
              if (!isDrill) { o.vy=-unitToPx(384); o.facing=Math.sign(o.x-w.x||1); sfx(SFX.land,1,w.x); } // 命中音active聲像（0x1cb82，v16）
              o.y-=1; o.tumble=true; o.grounded=false; } }
        }
        if (e.t<=0 || w.y>382) { e.dead=true; if (drillEntity===e) drillEntity=null;
          if (isDrill && w.alive) { w.y-=1; w.x+=w.facing*2; } // 鑽收尾位移（0x19c8f，v16）
          if (!isDrill && w.alive && e.diry>0.5) w.y-=3; // 噴火下斜收尾y-3（0x19d02，v16）
          if (phase==="drilling") { phase="busy"; busyTimer=-1; } } // e230=50tick delay（v16）
      } else if (e.type === "kamikaze") {
        e.t+=dt; e.count+=dt*TICK_HZ; const w=e.worm;
        if (e.windup>0) { e.windup-=dt;
          if (e.windup<=0 && w.vx===0) sfx(SFX.kamikaze,1,w.x); } // 段37僅vx==0（0x1bfd7，C1-17）
        else if (w.alive) { w.x += w.facing*unitToPx(4096)*dt; const probeHit=solid(w.x+(w.facing>0?8:-12),w.y+1); carveStamp(w.x+(w.facing>0?7:-5),w.y-3,14,10); // v10神風探針移動後、挖洞前取樣（原移動前取樣錯位一tick約8px，提前/延後引爆）
          if(Math.floor(e.count)%6===0) particles.push({typeB:true,x:w.x-w.facing*8,y:w.y-4,vx:0,vy:-25,life:32/TICK_HZ,ageTicks:0,color:"#aaa",r:1,bounces:0,phys:true}); // 神風衝刺冒煙（v15）
          const kcx=w.x+(w.facing>0?13:-15);
          const hitW=worms.filter(o=>o.alive&&o!==w&&!o.tumble&&!o.stateAnim&&!isTeleportStage2(o)&&!surrendered[o.team]&&!(e.hitDone&&e.hitDone.has(o))&&Math.abs(o.x-kcx)<18&&(o.y-w.y)>-10&&(o.y-w.y)<10) // v12-12 同蟲只命中一次；v11-44 補!stateAnim（0x27dbd）
            .sort((a,b)=>Math.hypot(a.x-kcx,a.y-w.y)-Math.hypot(b.x-kcx,b.y-w.y))[0]; // v34神風命中盒內取最近蟲 // 命中盒dy(-10,10)（0x1c588，v16）
          if (hitW) { (e.hitDone||(e.hitDone=new Set())).add(hitW); damage(hitW,30,w); hitW.vx=w.facing*unitToPx(1536); hitW.vy=-unitToPx(2560); // v12-12 記hitDone
            hitW.facing=w.facing; hitW.y-=1; hitW.tumble=true; sfx(SFX.knockFly,1,hitW.x); }
          if (probeHit && e.count>145) { // v29原版衝刺count>25撞牆爆（0x1c678-0x1c726）；JS count含windup120故>145，鑿200px隧道為原版行為
            explode(w.x,w.y,38,50,{push:0,ox:-24,oy:-32,owner:w,weapon:"kamikaze"}); kill(w,"kamikaze"); e.dead=true; } // v28神風爆炸歸屬本人
          else if (w.x<=0||w.x>=952) { kill(w,"out"); e.dead=true; } // 出界死亡不爆炸（0x1c510，A2-20）
          else if (w.y>382) { e.dead=true; } }
        else e.dead=true;
      }
    }
    for (const e of entities) if ((e.type==="ninja"||e.type==="bungee") && !e.dead) { // 擺盪物理（0x2c2a7，v22接上）
      const w=e.worm;
      if (!w || !w.alive || ![[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]].some(([dx,dy])=>solid(e.x+dx,e.y+dy))) { e.dead=true; if (w&&w.alive) { w.grounded=false; w.tumble=true; } continue; } // v10錨點查3x3鄰域，單像素被挖不脫離（原單像素不穩）；整塊挖掉才墜落
      e.t=(e.t||0)+dt; e.swingCd=Math.max(0,(e.swingCd||0)-dt);
      if (w===active && !isAI(turnTeam) && phase==="aim" && e.type==="ninja") { // 繩長調整步2px/tick、4..150（0x2c44a/0x2c477）；v28蹦極不可收放繩與文案一致
        if (keys.ArrowUp) e.len=clamp(e.len-100*dt,Math.min(4,e.len),150); // v33近距離附著len<4時上鍵不反向拉長到4
        if (keys.ArrowDown) e.len=clamp(e.len+100*dt,Math.min(4,e.len),150); }
      w.vy+=GRAV*dt;
      if (!options.cheat && e.type==="ninja") { const dx0=w.x-e.x, dy0=(w.y-8)-e.y, dl0=Math.hypot(dx0,dy0)||1; // v32忍者繩阻尼與操作者/phase無關每tick套用
        if (dy0<0) { const ux0=dx0/dl0, uy0=dy0/dl0, vt0=w.vx*(-uy0)+w.vy*ux0;
          if ((dx0<0&&vt0>0)||(dx0>0&&vt0<0)) { const d0=vt0*(232/256-1); w.vx+=d0*(-uy0); w.vy+=d0*ux0; } } }
      if (w===active && !isAI(turnTeam) && phase==="aim") { // 左右鍵切線泵盪：切線取與按鍵同向一側（v28修左側方向反轉）
        const dx=w.x-e.x, dy=(w.y-8)-e.y, dl=Math.hypot(dx,dy)||1;
        const keyDir=(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0);
        if (keyDir) { let tx=-dy/dl, ty=dx/dl; if (tx*keyDir<0) { tx=-tx; ty=-ty; }
          w.vx+=tx*260*dt; w.vy+=ty*260*dt; }
        }
      w.x+=w.vx*dt; w.y+=w.vy*dt;
      { const dx=w.x-e.x, dy=(w.y-8)-e.y, dl=Math.hypot(dx,dy)||1, ux=dx/dl, uy=dy/dl;
        if (e.type==="ninja") { // 剛性繩約束：位置投影至繩長、去除徑向速度
          w.x=e.x+ux*e.len; w.y=e.y+8+uy*e.len;
          const vr=w.vx*ux+w.vy*uy; if (vr>0) { w.vx-=vr*ux; w.vy-=vr*uy; } }
        else { // 蹦極彈性：超過繩長才拉回
          const stretch=dl-e.len;
          if (stretch>0) { w.vx-=ux*stretch*14*dt; w.vy-=uy*stretch*14*dt;
            w.vx*=Math.pow(0.995,dt*TICK_HZ); w.vy*=Math.pow(0.995,dt*TICK_HZ); } }
        const speed=Math.hypot(w.vx,w.vy);
        if (speed>unitToPx(0x2000)/8 && e.swingCd<=0) { sfx(SFX.ninjaSwing,1,w.x); e.swingCd=1.2; } // 擺盪段63速度門檻（0x2c216/0x2c23d）
        if (w.vx!==0) w.facing=w.vx>0?1:-1; w.grounded=false; w.tumble=false; } // v8繩上vx=0保留原朝向不強制朝右
      if (solid(w.x,w.y)) { // v7蟲y=地表-1，身體列 y 嵌山才回退 // v30繩索投影撞山沿繩方向回退到表面，不埋地後上推成穿山登頂
        for (let k=0;k<40 && solid(w.x,w.y);k++) { const dx=w.x-e.x, dy=(w.y-8)-e.y, dl=Math.hypot(dx,dy)||1;
          w.x-=dx/dl*2; w.y-=dy/dl*2; }
        if (solid(w.x,w.y)) { let up=0; while (w.y>8 && solid(w.x,w.y) && up<24) { w.y-=1; up++; } } // 淺埋才上推（上限24）
        w.vx*=0.4; w.vy=Math.min(w.vy,0); }
      if (w.y>382) { e.dead=true; kill(w,"water"); }
      if (w.x<0||w.x>960) { e.dead=true; kill(w,"out"); }
    }
    for (const e of entities) if (e.type==="sheep" && !e.dead) { // 綿羊實體：行走+重力+引信（0x2c706生成，v20）
      e.fuse=(Number.isFinite(e.fuse)?e.fuse:5)-dt;
      e.jumpCd=Math.max(0,(e.jumpCd||0)-dt); e.turnCd=Math.max(0,(e.turnCd||0)-dt);
      const grounded=solid(e.x,e.y+1)&&e.vy>=0;
      if (grounded) { const dir=Math.sign(e.vx||e.dir||1); e.dir=dir;
        if (solid(e.x+dir*6,e.y-4)&&e.turnCd<=0) { e.dir=-dir; e.vx=-dir*unitToPx(512); e.turnCd=4/TICK_HZ; } // v8 vx=0撞牆亦直接反向給速，不失效一tick；冷卻4tick（0x2d248）
        else if (e.jumpCd<=0 && !solid(e.x+dir*10,e.y+1)) { // 前方落差跳躍（vx593/vy-1280/SFX17，0x2cb43，v24）
          e.vx=dir*unitToPx(593); e.vy=-unitToPx(1280); e.jumpCd=10/TICK_HZ; sfx(17,0.5,e.x); }
        else e.vx=dir*unitToPx(512); } // 地面行走512單位/tick（0x2ce32，v24）
      const sheepPrevX=e.x, sheepPrevY=e.y; e.vy=Math.min((e.vy||0)+GRAV*dt,1602); e.x+=(e.vx||0)*dt; e.y+=e.vy*dt;
      { const sgy=groundY(e.x,Math.max(0,sheepPrevY-8)); // v32綿羊落地吸附表面/爬緩坡，不埋入山體後轉向
        if (sgy!==null && e.vy>=0 && e.y>=sgy-1 && sheepPrevY<=sgy+8 && sgy>=sheepPrevY-2) { e.y=sgy-1; // v12-31 綿羊落地e.y=sgy-1（0x2cbc1）
          e.vy=e.vy>unitToPx(512)?-e.vy*2/3:0; } } // v34綿羊空中撞高牆不吸附爬牆8px // 落地反彈>512時x2/3（0x2ccfb，v24）
      if (solid(e.x,e.y-1)) { e.x=sheepPrevX; e.vx=-(e.vx||0); e.dir=-Math.sign(e.dir||1); e.turnCd=4/TICK_HZ; } // v34綿羊嵌入牆面退回原x轉向，不沉入地形
      if (e.y>382||e.x<-32||e.x>992||(e.x<0&&(e.vx||0)<0)||(e.x>960&&(e.vx||0)>0)) { if (e.y>382) playSplash(e.x); e.dead=true; continue; } // v34綿羊邊緣向內不誤刪 // v31綿羊落水音
      e.age=(e.age||0)+dt;
      if (e.fuse<=0) { explode(e.x,e.y,45,75,{push:5,ox:-24,oy:-24,owner:e.owner||null,weapon:"sheep"}); e.dead=true; } } // v31移除接觸引爆（更新0x2c853無explode呼叫），只剩引信
    for (const e of entities) if (e.type==="hook" && !e.dead) { // v31飛行鉤移動/附著
      if (!e.worm || !e.worm.alive || surrendered[e.worm.team] || matchEnding) { e.dead=true; if (phase==="busy") busyTimer=Math.min(busyTimer,0); continue; } // v33主人死亡/投降/結算中飛行鉤直接消失，不鑽地後復活phase
      const steps=Math.max(1,Math.ceil(Math.hypot(e.vx,e.vy)*dt)); let attached=false;
      for (let i=0;i<steps;i++) { e.x+=e.vx*dt/steps; e.y+=e.vy*dt/steps;
        if (Math.hypot(e.x-e.worm.x,e.y-(e.worm.y-8))>150) break; // v33超過150即消失，不在同tick後段附著160px外地形
        if (solid(e.x,e.y)) { attached=true; break; } }
      const dist=e.worm?Math.hypot(e.x-e.worm.x,(e.y)-(e.worm.y-8)):999;
      const hookResumeAim=phase==="busy" && turnTime>0 && !e.worm.tumble && !e.worm.stateAnim && e.worm.crouch<=0; // v34飛行鉤途中受傷結束回合，附著/未勾住不復活aim再開火
      if (attached && dist<=150 && turnTime>0) { e.dead=true; sfx(SFX.ninjaAttach,1,e.worm.x);
        entities.push({type:e.ropeType, worm:e.worm, x:e.x, y:e.y,
          len:clamp(dist,1,150), t:0, swingCd:0}); // v32近距離附著繩長依實際距離，不投影傳送蟲身
        e.worm.grounded=false; if (hookResumeAim) { e.worm.tumble=false; e.worm.stateAnim=null; phase="aim"; } else phase="busy"; busyTimer=0;
        banner(e.ropeType==="ninja"?"忍者繩：方向鍵擺盪、上下收放繩、空白脫離":"高空彈跳繩：方向鍵擺盪、空白脫離"); pushHud(); }
      else if (attached || dist>150 || e.y>382 || e.x<0 || e.x>960) { e.dead=true; banner(attached?"回合時間到，繩索未附著":"繩索沒有勾住地形"); phase=hookResumeAim?"aim":"busy"; busyTimer=0; pushHud(); } } // v33回合時間已到未勾住不復活aim；v32未勾住保留回合
    for (const e of entities) if (e.type==="flame") { if (!Number.isFinite(e.t)) e.t=0; e.t-=dt; if (e.t<=0) e.dead=true; }
    entities = entities.filter(e => !e.dead);
  }
  function updateWorms(dt) {
    for (const w of worms) {
      if (!w.alive) continue;
      if (surrendered[w.team]) { w.vx=0; w.vy=0; continue; } // v30投降隊凍結物理，不落水死亡改結算（追加設計明標）
      if (entities.some(e=>e.type==="teleport"&&e.worm===w&&e.stage<3)) continue; // v29瞬移全程凍結至出現完成（物理跳過0x1b4b6覆蓋等待段）
      if (![w.x,w.y].every(Number.isFinite)) { kill(w,"out"); continue; } // 座標NaN蟲不永生卡局（v10）
      if (!Number.isFinite(w.vx)) w.vx=0;
      if (!Number.isFinite(w.vy)) w.vy=0;
      if (!Number.isFinite(w.hp)) w.hp=0;
      if (w.hp<=0 && !(w.pending>0)) { kill(w,"hp"); continue; } // hp歸零未死看門狗（v10）
      w.anim += dt; w.idleT=(w.idleT||0)+dt; if (w.hurtT>0) w.hurtT-=dt;
      w._px=w.x; w._py=w.y; // prev座標供連射生成（0x27b85，v16）
      if (w.vy>unitToPx(2048)) { w.tumble=true; w.crouch=0; } // 高速墜落翻滾清be（0x1b701，v16）
      if (w._punchCarve!==undefined && w.vy<0) { w._punchCarve+=dt*TICK_HZ;
        if (w._punchCarve>=3) { w._punchCarve=0; carveStamp(w.x+(w.facing>0?4:-4), w.y-8, 16, 14); } }
      else if (w.vy>=0) w._punchCarve=undefined;
      if (w.fireAnim>0) w.fireAnim-=dt;
      if (w.stateAnim) { w.stateAnim.t+=dt*TICK_HZ;
        if (w.stateAnim.kind===13 && !w.stateAnim.sfxDone && w.stateAnim.t>=112) {
          w.stateAnim.sfxDone=true; sfx(SFX.headPlant,1,w.x); } // 幀288段10（step=4）
        const dur={12:40,13:172,14:88}[w.stateAnim.kind]||40; // (end-start)*16/step（0x5b38e）
        if (w.stateAnim.t>=dur) w.stateAnim=null; }
      w.dispHp=w.hp; // hp顯示不漸進（0x10e1d只讀hp）
      if (ropeOf(w) || entities.some(e=>(e.type==="drill"||e.type==="blowtorch")&&e.worm===w&&!e.dead)) continue; // v32繩索/鑽頭/噴火蟲由實體驅動，不再疊加蟲物理雙重重力/埋地推升
      if (w.crouch>0) { if (w.y>382) { kill(w,"water"); continue; } if (w.x<0||w.x>960) { kill(w,"out"); continue; } // v28蹲伏期間仍查邊界/落水
        if (!solid(w.x,w.y+1)) w.crouch=0; // v34蹲伏中地面被挖掉取消起跳改墜落，不懸空跳
        else { w.crouch-=dt;
          if (w.crouch<=0) { // be==66無條件起跳，淨空才y-4（0x1950a，v16）
            if (!solid(w.x,w.y-4) && !solid(w.x,w.y-8)) w.y-=4;
            w.vy=-unitToPx(1023); w.vx=(w.facing||-1)*unitToPx(486); if(!w.facing)w.facing=-1; w.grounded=false; }
          if (w.crouch>0) continue; } }
      { while (w.y>8 && solid(w.x,w.y)) { w.y-=1; w.vy=0; } } // v29埋地脫困無次數上限（0x1b520迴圈，整欄實心推到y=8）
      const supported = solid(w.x,w.y+1); // 支撐只查(x,y+1)
      if ((!supported || w.y<8) || w.vy<0) { // 無地面或y<8才加重力
        w.grounded=false; // 空中grounded必為假，busy結算/跳躍判定一致（v10）
        w.vy = Math.min(w.vy + GRAV*dt, 1602); // v26墜速上限防穿薄地形
        const nx=w.x+w.vx*dt, ny=w.y+w.vy*dt;
        if ((solid(w.x-3,w.y-4)||solid(w.x+4,w.y-4)) && w.vx!==0 &&
            ((w.vx<0&&solid(nx-3,w.y-4))||(w.vx>0&&solid(nx+4,w.y-4)))) {
          w.vx=-0.6*w.vx; if (w.tumble) w.facing=-w.facing; } // 撞牆-0.6vx（0x1ad8f）
        else w.x=nx;
        if (w.vy<0 && solid(w.x,ny-8)) { const ov=w.vy; w.vy=-w.vy;
          if (Math.abs(ov)>6.25) { sfx(SFX.land,1,w.x); fx("star",w.x,w.y-10,{life:0.2,size:12}); } } // 頭撞星芒（0x1abb0，v15）
        else w.y=ny;
        if (w.vy>0) { const gy=groundY(w.x,w.y-2);
          if (gy!==null && w.y>=gy-1 && gy-(w.y-w.vy*dt)<40) { const impact=w.vy; // v26高速墜落路徑落點
            w.y=gy-1; w.vy=0; w.grounded=true; // v7 休息 y=地表-1（0x1b520 埋地推升至 y 空、y+1 實心）
            if (w.tumble) carveStamp(w.x,w.y-8,16,16,wormFrame(w)); // v27翻滾遮罩=當前蟲幀
            if (w.crouch>0 && impact>unitToPx(1536)) { w.stateAnim={kind:14,t:0}; w.vx=0; w.crouch=0; sfx(SFX.state14,1,w.x); } // state14需be!=0（0x1adf9，v16）
            if (w.tumble && Math.abs(w.vx)<25 && impact>unitToPx(1792)) { // state13後覆寫非互斥（0x1aeec，v16）
              w.stateAnim={kind:13,t:0}; w.vx=0; w.tumble=false; sfx(SFX.state13,1,w.x); }
            else if (w.tumble && impact>50) sfx(SFX.land,1,w.x); if(impact>50) particles.push({typeB:true,x:w.x,y:w.y-2,vx:rand(-20,20),vy:-30,life:32/TICK_HZ,ageTicks:0,color:"#bbb",r:1,bounces:0,phys:true}); // 落地塵冒煙（v15）
          } }
      } else { w.grounded=true; w.vy=0;
        if (w.tumble && Math.abs(w.vx)<unitToPx(102) && Math.abs(w.vy)<unitToPx(102)) { w.stateAnim={kind:12,t:0}; w.vx=0; w.tumble=false; } // v15靜止門檻102單位（0x1b0eb） // 站穩|vx|,|vy|<102單位（0x1b001，v16）
        { const nx=w.x+w.vx*dt; // 地面滑行x積分（0x1b56c，v16修凍結）
          if ((w.vx<0&&solid(nx-3,w.y-4))||(w.vx>0&&solid(nx+4,w.y-4))) { w.vx=unitToPx(Math.trunc(-0.6*(w.vx/TICK_HZ*512))); if(w.tumble)w.facing=-w.facing; }
          else w.x=nx; }
        w.vx *= Math.pow(theme==="snow"?248/256:230/256, dt*TICK_HZ); // 每tick摩擦230/256、滑面248/256（0x1b118）
        if (Math.abs(w.vx)<unitToPx(1)) w.vx=0; // 停止門檻1單位（v16）
        const gy=groundY(w.x,w.y-8); if (gy!==null && gy-w.y<=9 && (gy>=w.y-1 || solid(w.x,w.y))) w.y=gy-1; } // v7 吸附至地表-1（原0x1b520）；範圍較舊版+1保持爬階/下坡能力
      if (w.x<0 || w.x>960) kill(w,"out"); // 邊界0x1b74a
      else if (w.y>382) kill(w,"water");
    }
    for (const w of worms) if (w.alive && w.tumble && w.vx!==0) {
      const o=worms.filter(o=>o.alive&&o!==w&&!surrendered[o.team]&&!isTeleporting(o)&&!o.tumble&&o.vx===0&&o.vy===0&&!o.stateAnim&& // v33翻滾蟲不撞投降/瞬移消失蟲
        Math.abs(o.x-w.x)<=9&&(o.y-w.y)>=-1&&(o.y-w.y)<=9).sort((a,b)=>worms.indexOf(a)-worms.indexOf(b))[0]; // 中心列三cell近似（A1-08）
      if (o) { o.vx=w.vx*0.6; w.vx*=0.4; o.tumble=true; o.facing=w.vx>0?1:-1; o.vy=0; } } // v30蟲蟲碰撞動量分配，撞擊蟲減速不複製全速連鎖帶走整排（追加設計明標）
  }
  function moveActive(dt) {
    if (!active || !active.alive || uiBlocked() || replayPlay || replayKeyLock) return; // v13重播鎖定期間不移動/瞄準（0x15250） // v12-7 面板/modal開啟不移動/瞄準（按住鍵開啟亦攔） // 蓄力只擋移動不擋瞄準
    if (!Number.isFinite(active.aimStep)) active.aimStep=0;
    active.aimStep=clamp(Math.round(active.aimStep),-64,64);
    if (active.facing!==1 && active.facing!==-1) active.facing=-1; // facing/aimStep正規化（v10）
    if (isAI(turnTeam) && !aiMoving) return; // AI回合鎖玩家輸入（v6 flow26）
    if (phase!=="aim" && phase!=="retreat" && phase!=="firing" && phase!=="busy2") return; // 連射/霰彈第二槍前可瞄（0x19a00，v16）
    if (ropeOf(active)) return; // 繩上方向鍵改擺盪/收放繩（v22）
    const canMove = (phase==="aim" || phase==="retreat" || weapon==="dynamite" || weapon==="mine") // v26撤退可移動
      && (active.grounded || solid(active.x,active.y+1)) && active.vy>=0 && active.vy<=unitToPx(512) && !active.tumble && !active.stateAnim // v34空中不可行走改向，跳躍/落崖軌跡不被方向鍵操控
      && active.crouch<=0 && !(needTarget&&!mouseTarget) && turnTime>0; // v33已有預設目標時可移動/瞄準，不必先點選才解鎖
    const dir = (canMove&&!charging) ? ((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0)) : 0;
    if (dir) { active.idleT=0; // 移動重置閒置計時，state15不常駐（v12）
      if (dir!==active.facing) { active.facing=dir; active.turnDelay=4; }
      if (active.turnDelay>0) active.turnDelay-=dt*TICK_HZ;
      else {
        const nx = active.x + dir*unitToPx(176)*dt; // v15步行176單位/tick（0x199a7）=17.214px/s（舊17.2捨入）
        const probeX = nx + dir*4;
        let gy=null;
        for (let y=Math.floor(active.y-8); y<active.y+16; y++) if (solid(probeX,y)) { gy=y; break; } // v28探針自蟲身高度起查，頭頂天花板/鋼樑不擋洞穴移動
        if (gy===null) { if (!solid(probeX,active.y-4)) { active.x=nx; active.walkCounter=(active.walkCounter||0)+dt*TICK_HZ; } }
        else if (active.y-gy<9 && !solid(probeX,gy-4) && !solid(probeX,active.y-8)) { active.x=nx; active.walkCounter=(active.walkCounter||0)+dt*TICK_HZ; } // v7 y=地表-1爬坡門檻+1保持原能力；爬坡上限7px/4px（0x1994e，v16）
      }
    } else if (active.turnDelay>0) active.turnDelay-=dt*TICK_HZ; // v34轉向延遲放開方向鍵照倒數，輕點轉向後再按不重等
    if ((phase==="aim"||phase==="firing"||phase==="busy2") && !(needTarget&&!mouseTarget) && AIMABLE.includes(weapon)) { // v11-43 蓄力中可瞄準（0x19a40）：原!charging鎖瞄準；v33預設目標存在時可瞄準調整
      if (weapon==="blowtorch") { // 三方向8tick冷卻一按跳（0x19b13，A3-05）
        active._gCool=(active._gCool||0)-dt*TICK_HZ;
        if (active._gCool<=0 && keys.ArrowUp) { active.aimStep=active.aimStep<0?0:32; active._gCool=8; pushHud(); }
        else if (active._gCool<=0 && keys.ArrowDown) { active.aimStep=active.aimStep>0?0:-32; active._gCool=8; pushHud(); }
      } else {
        active.aimTick=Math.min(5,(Number.isFinite(active.aimTick)?active.aimTick:0)+dt*TICK_HZ);
        while (active.aimTick>=1) { active.aimTick-=1;
          if (keys.ArrowUp) { active.aimStep=clamp(active.aimStep+1,-64,64); pushHud(); } // v8角度逐step更新HUD不跳5.6度
          if (keys.ArrowDown) { active.aimStep=clamp(active.aimStep-1,-64,64); pushHud(); } // v8角度逐step更新HUD不跳5.6度
        }
      }
    }
    if (phase==="aim" && weapon==="girder" && !charging && !entities.some(e=>e.type==="deathanim")) { // v34鍵盤旋轉鋼樑比照rotateGirder死亡自爆鎖定 // 鋼樑只動girderStep不污染aimStep（A3-06）
      active._gCool=(active._gCool||0)-dt*TICK_HZ;
      if (active._gCool<=0 && keys.ArrowUp) { girderStep=(girderStep+1)%8; active._gCool=8; }
      else if (active._gCool<=0 && keys.ArrowDown) { girderStep=(girderStep+7)%8; active._gCool=8; }
    }
  }
  function simulateShot(w, target, weaponId, aimStep, power01, fuseSec, bounce=true, facingOverride=null) {
    const a=-aimStep*2*Math.PI/256, facing=facingOverride||(target.x>=w.x?1:-1); // v29以實際開火facing模擬，擾動跨身不反向
    const d30={x:Math.trunc(Math.cos(a)*facing*30),y:Math.trunc(Math.sin(a)*30)};
    const powerVal=Math.round(16+power01*136); // 整數power（A3-21）
    const isGrenS=weaponId!=="bazooka";
    let x=isGrenS?w.x+facing*6:w.x+(facing>0?3:-5)+d30.x*0.2, y=isGrenS?w.y-12:w.y-5+d30.y*0.2;
    let vx=unitToPx(Math.trunc(((powerVal-15)*d30.x*349)/256)), vy=unitToPx(Math.trunc(((powerVal-15)*d30.y*349)/256));
    if (weaponId==="bazooka") { x-=vx*(2/3)/TICK_HZ; y-=vy*(2/3)/TICK_HZ; } // v31模擬含速度回退偏移（0x27814）
    const dt=DT; let t=0, best=1e9, flightTicks=0, firstGroundTick=-1;
    const coff={bazooka:[6,4],grenade:[6,9],cluster:[-1,3],banana:[7.6,10]}[weaponId]||[6,4]; // v32爆炸中心逐武器（detonate偏移+settle中心公式0x28cd8）
    while (t<6) { t+=dt;
      const px0=x, py0=y;
      x+=vx*dt; y+=vy*dt; // v29模擬先移動後更新速度，與實際投射物積分順序一致
      vy+=GRAV*dt;
      if (weaponId==="bazooka") vx+=Math.sign(wind)*unitToPx(Math.trunc(Math.trunc(Math.abs(wind)*10/16)*512/75))*dt*TICK_HZ;
      flightTicks++;
      // v33線段取樣（每約4px）：高速模擬不穿9px鋼樑/薄牆，與實際投射物逐px碰撞一致
      let hitSolid=false, hitX=x, hitY=y;
      { const segLen=Math.hypot(x-px0,y-py0), segN=Math.max(1,Math.ceil(segLen/4));
        for (let si=1;si<=segN;si++) { const sxp=px0+(x-px0)*si/segN, syp=py0+(y-py0)*si/segN;
          if (solid(sxp,syp)) { hitSolid=true; hitX=sxp; hitY=syp; break; } } }
      if (hitSolid && firstGroundTick<0) firstGroundTick=flightTicks; // v32引信到期同tick撞地亦記錄首次撞地
      { // v8手榴彈類以引信到期引爆點評分，不取飛行全程最近點（路過目標、爆炸很遠不誤選）
        const dNow=Math.hypot((hitSolid?hitX:x)+coff[0]-target.x,(hitSolid?hitY:y)+coff[1]-target.y);
        if (weaponId==="bazooka") { if (!hitSolid && dNow<best) best=dNow; }
        else if (t>=fuseSec-0.02 && dNow<best) best=dNow; }
      if (weaponId==="bazooka" && worms.some(o=>o.alive&&o!==w&&Math.abs(x-o.x)<7&&y>=o.y-9&&y<=o.y+1)) { // v8模擬查蟲碰撞，軌跡先撞蟲即以該點評分停
        const dW=Math.hypot(x+coff[0]-target.x,y+coff[1]-target.y); if (dW<best) best=dW; break; }
      if (hitSolid) {
        if (weaponId==="bazooka") break;
        x=hitX; y=hitY;
        if (Math.abs(vy)>40) {
          const below=solid(x,y+1), above=solid(x,y-4), side=[1,2,3].some(d=>solid(x+Math.sign(vx||1)*d,y-3));
          if (side && below) { vx*=-0.6; vy*=-0.6; if (!bounce) vy/=3; x=px0; y=py0; }
          else if (side && !above) { vx*=-0.6; x=px0; }
          else if (above && vy<0 && !below) { vy*=-0.3; if (!bounce) vy/=3; y=py0; } // v33模擬撞天花板比照實際-0.3且不反vx（原誤判角落雙反）
          else if (below) { vy*=-0.6; if (!bounce) vy/=3; y=py0; }
          else { vx*=-0.6; vy*=-0.4; if (!bounce) vy/=3; x=px0; y=py0; } } // v32模擬彈跳軸向回退接觸點與實際一致
        else { const below2=solid(x,y+1), above2=solid(x,y-4), side2=[1,2,3].some(d=>solid(x+Math.sign(vx||1)*d,y-3));
          if (side2 && !below2) x=px0; else if (above2 && vy<0 && !below2) y=py0; else y=py0; // v34AI模擬低速撞牆回退x，不穿薄牆估算落點
          vy=0; vx*=Math.pow(230/256,1); if (Math.abs(vx)<2 && t>=fuseSec-0.02) break; } } // v32低速滾動保留x前進至引信
      if (weaponId!=="bazooka" && t>=fuseSec) break; // v32先移動/撞地後引爆順序（0x271a0）
      if (y>382) break;
    }
    if ((weaponId==="cluster"||weaponId==="banana") && best<1e8) { // v10 AI集束/香蕉評子彈丸散佈，不只評母彈引爆點
      const fragBest=(()=>{ let fb=best;
        for (const fvx of [-75,-37,0,37,75]) for (const fvy of [-190,-150]) {
          let fx2=x, fy2=y, vx2=fvx, vy2=fvy;
          for (let k=0;k<150;k++) { fx2+=vx2*dt; fy2+=vy2*dt; vy2+=GRAV*dt;
            const d=Math.hypot(fx2+coff[0]-target.x,fy2+coff[1]-target.y); if (d<fb) fb=d;
            if (solid(fx2,fy2) || fy2>382) break; } }
        return fb; })();
      best=Math.min(best,fragBest+8); } // 子彈丸隨機散佈加8px不確定懲罰，不高估
    let score=best*best;
    if (weaponId!=="bazooka" && firstGroundTick>=40) { const mod=firstGroundTick%50; // v31引信窗以首次撞地tick判定（0x2f03d）
      if (mod>10 && mod<40) score+=1e6; }
    return score;
  }
  function dangerScore(aiWorm, target) { // 打包四位元組（0x2e3e8，半徑40px）
    if (target.team===aiWorm.team) return 0;
    let safe=16, near=0, enemies=0, gain=0;
    const dAi=(target.x-aiWorm.x)**2+(target.y-aiWorm.y)**2;
    if (dAi<65536) near++; if (dAi<16384) near++; if (dAi<6400) near++;
    for (const o of worms) if (o.alive && !surrendered[o.team]) { // v26投降隊不計評分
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
    if (phase==="retreat") { aiElapsed+=dt; // v31撤退亦計入AI逾時
      // 射後撤退掃描選向（0x3176f）：避地雷/懸崖/近敵
      let dir=active.facing>0?-1:1;
      const dangerAt=d=>{ const gy=groundY(active.x+d*20,active.y-8);
        return entities.some(e=>["mine","dynamite","sheep","deathanim"].includes(e.type)&&(e.x-active.x)*d>0&&Math.abs(e.x-active.x)<48) || // v28撤退避炸藥/綿羊/死亡自爆
        gy===null || gy-active.y>32 || active.y-gy>32 ||
        worms.some(o=>o.alive&&o.team!==turnTeam&&(o.x-active.x)*d>0&&Math.abs(o.x-active.x)<32); }; // 撤退查落差/上升/近敵（0x302ce，v16）
      if (dangerAt(dir) && !dangerAt(-dir)) dir=-dir;
      aiMoving=true;
      keys.ArrowLeft = dir<0; keys.ArrowRight = dir>0;
      const _rx=active.x; moveActive(dt); keys.ArrowLeft=keys.ArrowRight=false; aiMoving=false;
      if (Math.abs(active.x-_rx)<0.01 && active.turnDelay<=0 && active.grounded && active.crouch<=0 && turnTime>0 && !needTarget) { active.facing=dir; active.crouch=0.4; } // v34轉向延遲不誤判卡住跳躍，AI撤退先走再跳；v33AI撤退跳躍先轉向撤退方向，不朝敵方/爆炸跳回
      return;
    }
    if (phase!=="aim") return;
    if (entities.some(e=>e.type==="deathanim")) return; // v34AI死亡自爆未結算不規劃/蓄力/開火，比照真人鎖定
    const diff = attract || teamTypes[turnTeam]==="human" ? "cpu_good" : teamTypes[turnTeam]; // chkAI藍隊human時明確GOOD
    if (!Number.isFinite(aiTimer)) aiTimer=0;
    if (!Number.isFinite(aiElapsed)) aiElapsed=0;
    aiTimer += dt; aiElapsed += dt;
    if (aiElapsed>60) { aiPlan=null; aiTimer=0; aiElapsed=0; charging=false; power=0;
      banner(STR.turnOf(teams[turnTeam].name,active.name)+" 跳過"); endAction(); return; } // v31單一3000tick計數（0x31b4c），重規劃不重置
    if (!aiPlan) {
      const pert = diff==="cpu_ok"?32:diff==="cpu_poor"?64:0; // 目標擾動（0x2e8b1）
      // 武器：火箭/手榴彈，手榴彈無彈改集束（0x2f701/0x2f768）
      const wids = shotsLeft>0 ? ["shotgun"] : ["bazooka", ammo[turnTeam].grenade>0 ? "grenade" :
        (ammo[turnTeam].cluster>0 ? "cluster" : "bazooka")]; // v28霰彈第二槍AI只規劃霰彈，不換武器
      if (shotsLeft<=0 && ammo[turnTeam].shotgun>0) wids.push("shotgun");
      if (shotsLeft<=0 && ammo[turnTeam].banana>0) wids.push("banana");
      if (shotsLeft<=0 && ammo[turnTeam].minigun>0) wids.push("minigun");
      let best=null, bestShotgun=null; // baz/gren與shotgun分開規劃（A2-23）
      const foeCount=foeWorms(turnTeam).length; // v26投降隊排除
      const coarse=Math.min(foeCount,6)*wids.length>=2; // v30粗網格門檻以總模擬量計，1敵3武器殘局不再細網格4000次模擬卡幀 // v29以目標x武器總量切粗網格（原敵2細網格反而最重）
      for (const target0 of foeWorms(turnTeam).slice().sort((a,b)=>Math.hypot(a.x-active.x,a.y-active.y)-Math.hypot(b.x-active.x,b.y-active.y)).slice(0,6)) { // v26: 投降排除+最近6敵剪枝(A1)
        const pertMag=pert?Math.floor(Math.random()*(pert+1)):0;
        const tx=clamp(target0.x+(Math.random()<0.5?-pertMag:pertMag),4,956); // 符號+整數幅度兩段擲（0x2e8b1）
        let ty=target0.y-2; while (ty>0 && solid(tx,ty)) ty--; const gy=groundY(tx,ty); const target={x:tx, y:gy!==null?gy:target0.y}; // 自目標y-2雙向掃描貼表面（0x2e937，v16）
        const danger=dangerScore(active,target0);
        for (const wid of [...new Set(wids)]) {
          if (wid==="shotgun"||wid==="minigun") { // 霰彈/迷你視線檢查（v21）（0x2e65a）
            let los=true; for (let d=2;d<Math.hypot(target.x-active.x,target.y-active.y);d+=2) { // v32視線2px步進，薄鋼樑不被8px取樣跳過
              const px=active.x+(target.x-active.x)*d/Math.hypot(target.x-active.x,target.y-active.y);
              const py=active.y-8+(target.y-active.y)*d/Math.hypot(target.x-active.x,target.y-active.y);
              if (solid(px,py)) { los=false; break; }
              if (worms.some(o=>o.alive&&o!==active&&o!==target0&&Math.abs(o.x-px)<8&&Math.abs(o.y-4-py)<10)) { los=false; break; } } // v34AI視線查任一蟲遮擋，不隔蟲瞄準目標 // v29 AI視線查隊友遮擋不誤傷
            if (!los) continue;
            const step=clamp(Math.round(-Math.atan2(target.y-active.y,Math.abs(target.x-active.x))*256/(2*Math.PI)),-64,64);
            const dist=Math.hypot(target.x-active.x,target.y-active.y);
            const err2=(dist*Math.sin((step*2*Math.PI/256)-Math.atan2(active.y-target.y,Math.abs(target.x-active.x))))**2;
            const sc=err2; // score=落點誤差平方（0x2d979，v16）
            const hpThresh=diff==="cpu_poor"?500:diff==="cpu_ok"?25:17; // hp上限表[17,25,500]（0x2d96d，v16）
            const errMax=diff==="cpu_poor"?256:diff==="cpu_ok"?64:4;
            if ((wid==="shotgun" && shotsLeft<=0 && target0.hp>hpThresh) || err2>=errMax) continue; // v33迷你機槍同受誤差門檻（僅免hp門檻），不選打不中的視線方案
            const pw2=clamp(dist*12000/100000,50/152,1); // power下限50（0x2f3ef，v16）
            if (!bestShotgun || sc<bestShotgun.sc || (sc===bestShotgun.sc && danger>bestShotgun.danger))
              bestShotgun={sc,danger,target:target0,weapon:wid,step,power:pw2,fuse:3,bounce:true};
            continue; }
          for (let step=-64; step<=64; step+=(coarse?8:4))
            for (let pw=0.15; pw<=1.01; pw+=(coarse?0.17:0.085))
              for (const fs of wid==="bazooka"?[3]:(coarse?[2,3,4]:[1,2,3,4,5]))
                for (const bn of wid==="bazooka"?[true]:[true,false]) {
                  let sc=simulateShot(active,target,wid,step,pw,fs,bn,target0.x>=active.x?1:-1); // v29傳實際facing（未擾動target0）
                  { const _d=Math.hypot(target0.x-active.x,target0.y-active.y); if (_d<48) sc+=(48-_d)*20; } // v31貼臉估自傷加入score照打（0x2ed62僅偏移目標）
                  if (!best || sc<best.sc || (sc<=best._minSc+64 && danger>best.danger))
                    best={sc,_minSc:best?Math.min(best._minSc,sc):sc,danger,target:target0,simTarget:target,weapon:wid,step,power:pw,fuse:fs,bounce:bn}; // v32保存擾動模擬目標，細化不消除難度誤差
                } }
      }
      // 兩方案比較：皆<=64或相等比danger，否則低分勝；shotgun獨立門檻（A2-23/24）
      if (bestShotgun && (!best || best.sc>1024) && bestShotgun.sc<256) best=bestShotgun; // 誤差平方門檻（v16）
      if (best && ["bazooka","grenade","cluster","banana"].includes(best.weapon)) { // v31粗網格後局部細化，GOOD不系統性打偏
        const bt=best.simTarget||best.target, bwid=best.weapon; // v32細化沿用擾動目標
        for (let step=Math.max(-64,best.step-8); step<=Math.min(64,best.step+8); step++)
          for (let pw=Math.max(0.05,best.power-0.17); pw<=Math.min(1,best.power+0.17); pw+=0.02) {
            const sc2=simulateShot(active,bt,bwid,step,pw,best.fuse,best.bounce,best.target.x>=active.x?1:-1);
            if (sc2<best.sc) best={...best,sc:sc2,step,power:pw};
          }
        if (bwid!=="bazooka") for (const fs2 of [1,2,3,4,5]) for (const bn2 of [true,false]) { // v32細化後補查引信1-5/彈跳，粗網格不漏最佳引信
          const sc3=simulateShot(active,bt,bwid,best.step,best.power,fs2,bn2,best.target.x>=active.x?1:-1);
          if (sc3<best.sc) best={...best,sc:sc3,fuse:fs2,bounce:bn2}; } }
      if (best && best.sc>1024 && ammo[turnTeam].sheep>0 && !(ammo[turnTeam].homing>0) && !(ammo[turnTeam].airstrike>0)) { const foe2=foeWorms(turnTeam).slice().sort((a,b)=>Math.hypot(a.x-active.x,a.y-active.y)-Math.hypot(b.x-active.x,b.y-active.y))[0];
        const sheepDir=foe2&&foe2.x>=active.x?1:-1;
        const sheepSpawnOk=[1,-1].some(d=>!solid(active.x+d,active.y-6)&&!solid(active.x+d,active.y-1)); // v34AI綿羊備案先查生成側，兩側皆堵不浪費回合
        const sheepPathOk=foe2 && sheepSpawnOk && !worms.some(o=>o.alive&&o.team===turnTeam&&o!==active&&(o.x-active.x)*sheepDir>0&&Math.abs(o.x-active.x)<160&&Math.abs(o.y-active.y)<24)
          && ![24,48,72,96].some(d=>solid(active.x+sheepDir*d,active.y-6)||!solid(active.x+sheepDir*d,active.y+8)); // v31綿羊路徑查隊友/牆/落差
        if (foe2 && sheepPathOk && Math.hypot(foe2.x-active.x,foe2.y-active.y)<220 && !solid(active.x+sheepDir*12,active.y-6))
          best={sc:512,danger:0,target:foe2,weapon:"sheep",step:0,power:1,fuse:3,bounce:true}; } // v28綿羊備案限近距且前方淨空，不擋追蹤/空襲
      // A2-25：打不到時依序考慮homing/airstrike/teleport（ammo檢查）
      if (best && best.sc>1024) {
        const foe=foeWorms(turnTeam).slice().sort((a,b)=>Math.hypot(a.x-active.x,a.y-active.y)-Math.hypot(b.x-active.x,b.y-active.y))[0]; // v27 AI取最近敵
        if (foe && ammo[turnTeam].homing>0)
          best={sc:512,danger:0,target:foe,weapon:"homing",step:clamp(Math.round(Math.atan2(active.y-foe.y,Math.max(24,Math.abs(foe.x-active.x)))*256/(2*Math.PI))+16,-64,64),power:clamp(Math.hypot(foe.x-active.x,foe.y-active.y)/650,0.35,0.9),fuse:3,bounce:true,mouseTarget:{x:clamp(foe.x,4,949),y:clamp(foe.y,8,376)}}; // v32追蹤依目標仰角/距離選步距力量，不固定32/0.7
        else if (foe && ammo[turnTeam].airstrike>0)
          best={sc:512,danger:0,target:foe,weapon:"airstrike",step:0,power:1,fuse:3,bounce:true,mouseTarget:{x:clamp(foe.x+(foe.x<480?-56:56),4,949),y:clamp(foe.y,8,376)}}; // v32空襲圖案中心對準目標，目標點為圖案末端
        else if (ammo[turnTeam].teleport>0 && active.hp<40) {
          for (const off of [200,-200,160,-160,240,-240,120,-120]) { const cx2=clamp(active.x+off,40,920), gy2=groundY(cx2,0); // v32瞬移備案逐候選驗證蟲身盒/蟲/地雷，不選非法落點
            if (gy2===null) continue; const tx2=Math.trunc(cx2)+4, ty2=gy2-2;
            let bad=ty2<10||ty2>376; for (let yy=ty2-9;yy<ty2&&!bad;yy++) for (let xx=tx2-3;xx<=tx2+3;xx++) if (solid(xx,yy)) bad=true;
            if (bad || worms.some(w=>w.alive&&w!==active&&Math.abs(w.x-tx2)<10&&Math.abs(w.y-ty2)<12) || entities.some(e=>["mine","sheep","dynamite","hook","ninja","bungee","flame","deathanim"].includes(e.type)&&Math.abs(e.x-tx2)<12&&Math.abs(e.y-ty2)<12) || crates.some(c=>Math.abs(c.x-tx2)<14&&Math.abs(c.y-ty2)<14)) continue; // v34AI瞬移候選同步查實體，與fire合法性一致 // v33AI瞬移候選同步查武器箱
            best={sc:512,danger:0,target:active,weapon:"teleport",step:0,power:1,fuse:3,bounce:true,mouseTarget:{x:cx2,y:gy2-4}}; break; } }
      }
      { const _adj=foeWorms(turnTeam).filter(o=>!o.tumble&&!o.stateAnim&&!isTeleportStage2(o)&&Math.abs(o.x-active.x)<16&&Math.abs(o.y-active.y)<14&&!solid((active.x+o.x)/2,(active.y+o.y)/2-4)) /*v11-32 AI火焰拳排除tumble/stateAnim/teleport stage2，原選中必揮空目標；v10查隔牆*/.sort((a,b)=>Math.abs(a.x-active.x)-Math.abs(b.x-active.x))[0];
        if (_adj && shotsLeft<=0 && ammo[turnTeam].firepunch>0 && (!best || best.sc>256)) // v8 AI貼身改用火焰拳，不隔著敵人丟火箭自傷
          best={sc:64,danger:0,target:_adj,weapon:"firepunch",step:0,power:1,fuse:3,bounce:true}; }
      if (!best && shotsLeft>0) { shotsLeft=0; aiPlan=null; endAction(); return; } // v29 AI霰彈第二槍無合法目標直接跳過，不卡滿回合
      aiPlan = best; if (best) aiTimer = Math.min(aiTimer,0.5); // v29無計劃不重置aiTimer，看門狗可生效
      if (aiPlan) {
        // 分數門檻：打不到先移動接近（狀態92，>1024）
        if (aiPlan.sc>1024 && (active._aiMoveCount||0)<2) { // 兩方案門檻移動後重規劃（0x31649）
          aiPlan.moving=true; aiPlan.moveT=0; aiPlan.lastX=active.x; aiPlan.stuckT=0;
        }
        const perr = diff==="cpu_ok"?25:diff==="cpu_poor"?50:0; // 力量誤差（0x2ea40），僅火箭/手榴彈類
        if (perr && ["grenade","cluster","banana"].includes(aiPlan.weapon)) { // v32香蕉同手榴彈類套難度力量誤差，火箭不套（0x2ea51）
          let pv=16+aiPlan.power*136;
          pv += pv>150 ? -Math.floor(Math.random()*(perr+1)) : Math.floor(Math.random()*(perr+1));
          pv = Math.min(149,Math.ceil(pv/perr)*perr); // 向上量化、上限149（0x2dec0，v16）
          aiPlan.power=clamp((pv-16)/136,0.05,(149-16)/136); }
        if (diff==="cpu_poor" && aiPlan.weapon==="shotgun" && Math.random()<0.5)
          aiPlan.power=0; // POOR霰彈1/2力量歸零（0x2f661）改跳過射擊
        active.facing=aiPlan.target.x>=active.x?1:-1;
        aiPlan._ox=active.x; aiPlan._oy=active.y; aiPlan._ofacing=active.facing; // v31計劃原點供重規劃判定
      }
    }
    if (!aiPlan) return;
    if (!aiPlan.moving && aiPlan._ox!==undefined && (Math.hypot(active.x-aiPlan._ox,active.y-aiPlan._oy)>8 || active.facing!==aiPlan._ofacing)) { aiPlan=null; aiTimer=0; charging=false; power=0; return; } // v32套用武器後被擊飛/轉向亦重規劃
    if (aiPlan.target && aiPlan.target!==active && !aiPlan.target.alive) { aiPlan=null; aiTimer=0; charging=false; power=0; return; } // 目標已死重規劃（v10）
    // v11-19 AI目標位移>16重規劃：原只查active位移/目標死亡，目標被擊飛後仍朝舊位置規劃開火
    if (!aiPlan.moving && aiPlan.target && aiPlan.target!==active) {
      if (aiPlan._tx===undefined) { aiPlan._tx=aiPlan.target.x; aiPlan._ty=aiPlan.target.y; }
      else if (Math.hypot(aiPlan.target.x-aiPlan._tx,aiPlan.target.y-aiPlan._ty)>16) { aiPlan=null; aiTimer=0; charging=false; power=0; return; } }
    if (aiPlan.moving) { // 移動掃描（0x2fe5f）：地雷32px停、落差32停、近敵反向
      aiPlan.moveT+=dt;
      let dir = aiPlan.moveDir ?? (aiPlan.target.x>=active.x?1:-1); // v29反向方向存入計劃持續生效
      const mineNear=entities.some(e=>e.type==="mine"&&(e.x-active.x)**2+(e.y-active.y)**2<=1024);
      const dropY=groundY(active.x+dir*16,active.y-8);
      if (mineNear || dropY===null || dropY-active.y>32 || active.y-dropY>32 || solid(active.x+dir*16,active.y-8) || active.y>=378) { aiPlan.moving=false; aiPlan.moved=true; // 移動停止條件（0x30045，v16）
        active._aiMoveCount=(active._aiMoveCount||0)+1; aiPlan=null; aiTimer=0; return; }
      if (Math.abs(active.x-aiPlan.target.x)<64 && !aiPlan._reversed) { dir=-dir; aiPlan._reversed=true; aiPlan.moveDir=dir; } // 近敵反向一次並持續（0x2ff61）
      aiMoving=true;
      keys.ArrowRight = dir>0; keys.ArrowLeft = dir<0;
      const beforeX=active.x;
      moveActive(dt);
      keys.ArrowLeft=keys.ArrowRight=false; aiMoving=false;
      if (Math.abs(active.x-beforeX)<0.01) { aiPlan.stuckT+=dt;
        if (aiPlan.stuckT>8/TICK_HZ) { aiPlan.moving=false; aiPlan=null; aiTimer=0; active._aiMoveCount=(active._aiMoveCount||0)+1; return; } } // AI移動不跳躍、卡住重規劃（0x2fe5f，v16）
      else aiPlan.stuckT=0;
      const adoptDist=64-(diff==="cpu_poor"?32:diff==="cpu_ok"?16:0); // 採用距離>64-難度x16（0x30197）
      if (aiPlan.moveT>3 || (aiPlan.moveT>0.8 && Math.abs(active.x-aiPlan.target.x)<adoptDist)) { // v26反向後至少移動0.8秒
        aiPlan.moving=false; aiPlan.moved=true;
        aiPlan=null; aiTimer=0; active._aiMoveCount=(active._aiMoveCount||0)+1; // 移動後再評估
      }
      return;
    }
    if (aiTimer<1) return; // 等待50tick
    // 切武器/引信/彈跳逐步（每16tick按鍵節奏簡化為延遲後套用）
    if (aiPlan.weapon==="shotgun" && aiPlan.power===0) { aiPlan=null; endAction(); return; }
    if (active.tumble || active.stateAnim || Math.abs(active.vy)>=unitToPx(256)) { aiTimer=0.5; return; } // v28 AI開火比照真人閘門，翻滾/墜落不空中開火
    if (!aiPlan.applied) { aiPlan.applied=true;
      const changes=(weapon!==aiPlan.weapon)+(fuse!==aiPlan.fuse)+(bounceHigh!==aiPlan.bounce);
      weapon=aiPlan.weapon; fuse=aiPlan.fuse; bounceHigh=aiPlan.bounce; selectTimer=changes*16/TICK_HZ; // 每項切換16tick、已正確不延遲（0x2e03a，v16）
      if (aiPlan.mouseTarget) { mouseTarget=aiPlan.mouseTarget; needTarget=false; }
      else { mouseTarget=null; needTarget=false; } // v11-20 AI計劃無mouseTarget清標記：原殘留舊預設目標，homing/airstrike誤用舊點
      pushHud(); return; } // 16tick按鍵節奏（0x2e03a）
    if (selectTimer>0) return;
    if (!(ammo[turnTeam][aiPlan.weapon]>0) || pendingShots.length) { aiPlan=null; aiTimer=0; charging=false; power=0; return; } // v26開火前重驗彈藥
    if (aiPlan.target && aiPlan.target!==active && (!aiPlan.target.alive || surrendered[aiPlan.target.team])) { aiPlan=null; aiTimer=0; return; } // v26目標重驗
    if (["airstrike","teleport"].includes(weapon) && aiPlan.applied) {
      const fb=aiPlan; aiPlan=null; aiTimer=0;
      if (!fire(1)) { const foe3=foeWorms(turnTeam)[0];
        if (!fb._retried && foe3 && ammo[turnTeam].bazooka>0) { active.facing=foe3.x>=active.x?1:-1; aiPlan={sc:512,danger:0,target:foe3,weapon:"bazooka",step:32,power:0.6,fuse:3,bounce:true,_retried:true,_ox:active.x,_oy:active.y,_ofacing:active.facing}; aiTimer=0.5; } // v33AI回退火箭先轉向目標，不朝舊方向開火
        else endAction(); }
      return; } // v30 AI備案落點非法改規劃火箭，不直接跳過回合
    active.aimTick=(active.aimTick||0)+dt*TICK_HZ;
    if (active.aimTick>=4) { active.aimTick=0; // 瞄準每4tick一步（0x2dea0）
      if (active.aimStep<aiPlan.step) active.aimStep++;
      else if (active.aimStep>aiPlan.step) active.aimStep--; }
    if (active.aimStep!==aiPlan.step) return;
    if (["shotgun","sheep","minigun"].includes(aiPlan.weapon)) { const pw=aiPlan.power; aiPlan=null; aiTimer=0; charging=false; power=0; active._aiMoveCount=0; if(!fire(pw))endAction(); return; } // v31非蓄力武器立即發射不假蓄力
    // 蓄力過程可見
    if (!aiPlan.charging) { aiPlan.charging=true; charging=true; power=0; chargeTicks=0; chargeVoiceDone=false;
      if (["bazooka","homing","grenade","cluster","banana"].includes(weapon)) { chargeVoiceDone=true; sfx(SFX.chargeVoice,1,active.x); } } // v31 AI蓄力語音（0x1a5bc）
    power=Math.min(aiPlan.power, power+dt/(68/TICK_HZ)); pushHud(); // 蓄力68tick滿（0x1a632，v16）
    if (!Number.isFinite(aiPlan.power) || !Number.isFinite(aiPlan.step)) { aiPlan=null; aiTimer=0; charging=false; power=0; endAction(); return; } // AI計劃NaN不卡蓄力（v10）
    if (power>=aiPlan.power) { const pw=aiPlan.power; aiPlan=null; aiTimer=0;
      charging=false; power=0; active._aiMoveCount=0; if (!fire(pw)) { const foe3=foeWorms(turnTeam)[0]; if (foe3 && ammo[turnTeam].bazooka>0 && weapon!=="bazooka") { active.facing=foe3.x>=active.x?1:-1; aiPlan={sc:512,danger:0,target:foe3,weapon:"bazooka",step:32,power:0.6,fuse:3,bounce:true,_retried:true,_ox:active.x,_oy:active.y,_ofacing:active.facing}; aiTimer=0.5; } else endAction(); } } // v30 AI開火失敗先回退火箭方案
  }
  let ambientTimer=8, mousePauseCam=0, lastMouseX=null, lastMouseY=null; // v11-17 lastMouse首次null：原0,0使首次mousemove位移暴衝鏡頭
  function dispatchVoice() { // 語音分派優先序（0x1d660）：60>15>2/19>54>38>9>0>57>39>24>41>27/35/36
    const f=voiceFlags; voiceFlags={}; const x=active&&active.x;
    if (["airstrike","cluster","banana","minigun","uzi"].includes(voicePoseWeapon||attackPose||weapon)) { delete f.big; delete f.samePose; delete f.nearEnemy; } voicePoseWeapon=null; // v11-21 pose清除依爆炸來源武器非當下weapon（0x1d682，C1-02）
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
  function updateParticles(dt) {
    for (const p of particles) { p.life-=dt;
      if (p.boom) { p.age=(p.age||0)+dt*TICK_HZ; p.frame=Math.min(13,Math.floor(p.age)); } // v26: 爆炸星芒681-694全段（原上限9只達690）
      else if (p.phys) { p.vy+=GRAV*dt; p.x+=p.vx*dt; p.y+=p.vy*dt;
        if (p.debris && !p.big && Math.abs(p.vx)>25) p.spin=((p.spin||0)+(p.vx>0?4:-4)*dt*TICK_HZ)&0x7f; // v28小碎片a2以+-4/tick步進（0x2b269，門檻換算JS單位）
        if (p.typeB) p.ageTicks=(p.ageTicks||0)+dt*TICK_HZ*4;
        const hitMask=worms.some(w=>w.alive&&!w.tumble&&p.y>=w.y-9&&p.y<=w.y+1&&Math.abs(p.x-w.x)<=6); // 粒子查蟲遮罩（A1-10）
        if (solid(p.x,p.y)||hitMask) { p.bounces++; if (!p.typeB && p.bounces>5) p.life=0;
          else { p.vy=-p.vy/3; p.vx=-p.vx/3; } } }
      else if (p.fx) { p.age=(p.age||0)+dt; p.x+=p.vx*dt; p.y+=p.vy*dt; } // v15素材粒子不加重力
      else { p.vy+=GRAV*0.55*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; } }
    for (const p of particles) if (p.phys && p.y>382 && p.x>=0 && p.x<=960 && !p._splashed) { p._splashed=true; p.life=Math.min(p.life,0.05); if (Math.random()<0.08) fx(theme==="hell"?"lavaFx":"splash",p.x,382,{life:0.4,size:16}); } // 粒子入水小水花（v18）
    particles = particles.filter(p=>p.life>0 && Number.isFinite(p.x) && Number.isFinite(p.y)
      && p.x>-64 && p.x<WORLD_W+64 && p.y>-128 && p.y<WORLD_H+64); // life999粒子出界清除，不拉鏡頭（v10）
    if (particles.length>600) particles.splice(0,particles.length-600); // v29粒子上限600全路徑強制（直推路徑不繞過）
    for (const f of floaters) { f.life-=dt; f.y-=30*dt; } // 傷害數字上升
    floaters = floaters.filter(f=>f.life>0); if (floaters.length>120) floaters.splice(0,floaters.length-120); // v30浮字上限120，極端連鎖不洗版
  }
  function startReplayFromRec(wipe) { // v17抽出共用：busy/busy2/retreat三路徑皆可啟動重播（0x17915）
    replayPlay={frames:replayRec.frames, terrain:replayRec.terrain||[], ti:0, t:0, proj:[],
      endState:worms.map(w=>({x:w.x,y:w.y,vx:w.vx,vy:w.vy,hp:w.hp,pending:w.pending,dispHp:w.dispHp,alive:w.alive,facing:w.facing,grounded:w.grounded,tumble:w.tumble,aimStep:w.aimStep,fireAnim:w.fireAnim,fireAnimTotal:w.fireAnimTotal,stateAnim:w.stateAnim?{...w.stateAnim}:null,crouch:w.crouch})),
      endEntities:entities.map(e=>({...e,hitDone:e.hitDone?new Set(e.hitDone):e.hitDone,wi:e.worm?worms.indexOf(e.worm):-1})), endProjectiles:projectiles.map(p=>({...p})), endCrates:crates.map(c=>({...c})),
      endAmmo:JSON.parse(JSON.stringify(ammo,(k,v)=>v===Infinity?"__inf":v)), endWeapon:weapon, endFuse:fuse, endBounce:bounceHigh, endTurnTeam:turnTeam, endActiveIdx:worms.indexOf(active), endShotsLeft:wipe?0:shotsLeft, endPhase:wipe?"busy":phase, endRetreatTimer:retreatTimer, endWind:wind, endMatchTime:matchTime,
      endCamX:camX, endCamY:camY, endMineArmTimer:mineArmTimer, endMask:mask.slice(), endTerrain:(()=>{const c=document.createElement("canvas");
        c.width=WORLD_W;c.height=TERRAIN_H;c.getContext("2d").drawImage(terrainCanvas,0,0);return c;})(),
      startMask:replayRec.startMask, startTerrain:replayRec.startTerrain};
    particles=[]; floaters=[];
    if (replayPlay.startMask) { mask.set(replayPlay.startMask);
      const tc=terrainCanvas.getContext("2d"); tc.clearRect(0,0,WORLD_W,TERRAIN_H);
      tc.drawImage(replayPlay.startTerrain,0,0); }
    replayRec=null; replayFlash=0;
  }
  function update(dt) {
    if (!Number.isFinite(dt) || dt<=0) return;
    if (pCooldown>0) pCooldown-=dt; // v31暫停中冷卻照遞減，P可解除
    if (paused || pPaused) return; // P暫停（0x131fe）
    // 計時器NaN看門狗：任一NaN都可能凍結phase/AI/intro（v10）
    if (!Number.isFinite(introTimer)) introTimer=0;
    if (!Number.isFinite(busyTimer)) busyTimer=0;
    if (!Number.isFinite(busyDelay)) busyDelay=0;
    if (!Number.isFinite(retreatTimer)) retreatTimer=0;
    if (!Number.isFinite(bannerTimer)) bannerTimer=0;
    if (!Number.isFinite(matchTime)) matchTime=MATCH_SEC;
    if (Number.isNaN(turnTime)) turnTime=TURN_SEC; // v31只正規化NaN，Infinity無限回合保留
    if (!Number.isFinite(airStrikeTimer)) airStrikeTimer=-1; // v29 airStrikeTimer NaN不卡結算
    if (!Number.isFinite(selectTimer) || selectTimer<0) selectTimer=0;
    if (!Number.isFinite(mineArmTimer)) mineArmTimer=0;
    if (!Number.isFinite(chargeTicks)) chargeTicks=0;
    if (!Number.isFinite(camX)) camX=camTargetX=0;
    if (!Number.isFinite(camY)) camY=camTargetY=0;
    if (!Number.isFinite(zoom) || zoom<=0) zoom=zoomTarget=1;
    gameTime += dt; if (mode==="battle" && introTimer<=0 && !replayPlay) { elapsedTicks += dt*TICK_HZ; turnElapsed += dt*TICK_HZ; } // v30已用時間與matchTime同口徑，intro/重播不灌水
    if (mode==="battle" && !attract && !replayPlay && !isAI(turnTeam)) for (const c of ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"]) if (keysTouch[c]) keys[c]=true; // v27暫停/AI期間按住觸控鍵解除後恢復
    if (mineArmTimer>0 && !replayPlay) mineArmTimer-=dt; // v12-9 重播凍結mineArmTimer（0x18403）
    if (delCooldown>0) delCooldown-=dt; if (fKeyCooldown>0) fKeyCooldown-=dt;
    if (mode==="battle") { // trigger只在戰鬥生成，不串到over/menu（v10）
      for (const q of [...pendingShots]) { q.t-=dt; if (q.t<=0) {
        if (active && (active.tumble || active.stateAnim)) continue; // v10延遲trigger前查作用蟲翻滾/狀態動畫，被擊飛不仍生成投射物/出招（防禦性明標）
        try { q.fn(); } catch(e) { charging=false; power=0; shotsLeft=0; if (phase!=="busy2") { phase="busy"; busyTimer=0; } banner("行動中斷"); } } } // v10 trigger例外不吞掉：清蓄力/第二槍並進busy結算，不卡phase
      pendingShots=pendingShots.filter(q=>q.t>0 && Number.isFinite(q.t)); }
    if (mode==="battle" && airStrikeTimer>0) { airStrikeTimer-=dt;
      if (airStrikeTimer<=0 && airStrikeData) { const {x:tx,dir,owner}=airStrikeData; airStrikeData=null;
        projectiles=projectiles.filter(p=>!(p.type==="airbomb"&&(p.slot??0)>=1&&(p.slot??0)<=8)); // v26空襲不吞集束小彈
        for (let i=0;i<8;i++) projectiles.push({type:"airbomb",slot:i+1,x:tx-dir*112+dir*i*16,y:-i*10, // v8空襲生成不夾制（0x25d3c），邊緣彈丸界外生成後依出界清除
          vx:dir*unitToPx(256),vy:unitToPx(1),fuse:null,spin:0,age:0,owner}); fx("star",tx,10,{life:0.3}); } } // 空襲生成星芒（v15）vy=1單位（0x25d3c）
    for (const q of pendingSfx) { q.t-=dt; if (q.t<=0) sfx(q.seg,q.vol,q.x); }
    pendingSfx = pendingSfx.filter(q=>q.t>0);
    if (selectTimer>0) { selectTimer-=dt; if (selectTimer<=0) selectTimer=0; } // clamp浮點殘值（A3-01）
    if (mode==="battle" && !introMusicDone) {
      if (introTimer>0) introTimer-=dt;
      if (introTimer<=0) { introMusicDone=true; const ts=themeSong(); if(ts) AudioSys.playMusic(ts); else if (AudioSys.stopMusic) AudioSys.stopMusic(); } // v28火星intro結束停鼓聲，不冒充缺檔wo-mars整場循環
    }
    if (remapTimer > 0) remapTimer -= dt;
    if (bannerTimer > 0) { bannerTimer -= dt;
      if (bannerTimer <= 0) { if (bannerQueue.length) { if (hooks.onBanner) { const _bt=bannerQueue.shift(); try { hooks.onBanner(_bt); } catch(e) {} } bannerTimer=1.6; } // v11-3 同上，hook例外不二次shift
        else if (hooks.onBanner) { try { hooks.onBanner(""); } catch(e) {} } } } // v30 banner hook例外不每幀洗版
    // 鏡頭移位平滑以tick計（差值>>3，0x1691e）
    camTickAcc = Math.min(5,(Number.isFinite(camTickAcc)?camTickAcc:0) + dt*TICK_HZ);
    while (camTickAcc>=1) { camTickAcc-=1;
      camX += (camTargetX-camX)/8; camY += (camTargetY-camY)/8;
      if (windDisp!==wind) windDisp += Math.sign(wind-windDisp); // 顯示每tick移1（0x12f35）
    }
    if (mode==="battle" && weapon==="girder" && phase==="aim" && mouse.wx!==undefined) { // v31無滑鼠座標不平移 // 僅鋼樑模式margin平移（0x147b5，v16）
      const mx=mouse.wx-camTargetX, my=mouse.wy-camTargetY;
      if (mx<32) camTargetX=clampCamX(mouse.wx-32); else if (mx>viewW()-32) camTargetX=clampCamX(mouse.wx-(viewW()-32));
      if (my<32) camTargetY=clampCamY(mouse.wy-32); else if (my>viewH()-32) camTargetY=clampCamY(mouse.wy-(viewH()-32)); }
    if (mouse.wx!==undefined) { mouse.wx=mouse.x+camX; mouse.wy=mouse.y+camY; } // v33鏡頭移動後滑鼠世界座標同步，鋼樑預覽/目標標記不滯留舊位置
    window.__wormsCamX = camX; window.__wormsViewW = viewW(); // v31聲像以實際視野換算
    if (zoom!==zoomTarget) { const step=0x600/0x10000*dt*TICK_HZ; // M鍵漸變縮放約43tick（0x12f89）
      zoom += clamp(zoomTarget-zoom,-step,step); if (Math.abs(zoomTarget-zoom)<0.01) zoom=zoomTarget;
      camTargetX=clampCamX(camTargetX); camTargetY=clampCamY(camTargetY); camX=clampCamX(camX); camY=clampCamY(camY); } // v29縮放漸變同步夾鏡頭不露世界外
    if (Math.abs(camTargetX-camX)<0.5) camX=camTargetX;
    if (Math.abs(camTargetY-camY)<0.5) camY=camTargetY;
    { const prevPhase=shakePhase; shakePhase=(shakePhase+dt*TICK_HZ*32)%256; if (shakePhase<prevPhase) { shakeAmp=Math.trunc(shakeAmp*160/256); if (shakeAmp<128) shakeAmp=0; } } // 相位回捲衰減（0x16a9b）
    if (mode !== "battle") { if (mode==="over") updateParticles(dt); return; } // v33結算畫面爆炸粒子/浮字續跑完，不凍結在半空
    if (introTimer<=0 && !replayPlay) matchTime -= dt; // 前端/intro/重播不扣（0x14e08）
    if (matchTime <= 0 && !matchEnding) {
      if (!attract && options.suddenDeath && !suddenDeathUsed && teams.filter((_,t)=>!surrendered[t]&&aliveWorms(t).length).length>1 // v25 C Bug-1：attract到期不跳突然死亡詢問（原版結束再入0x236ac）
          && hooks.onSuddenDeathAsk && !suddenAskPending) { // v11-36 suddenAskPending防重複詢問
        matchTime = 0; paused = true; suddenAskPending=true; interruptLongActions(); // v30詢問觸發先中斷連射/鑽頭/神風/空襲，確認後不跨界結算
        try { hooks.onSuddenDeathAsk(); } catch(e) { suddenAskPending=false; paused=false; matchEnding=true; phase="busy"; busyTimer=0; }
        return; // v28詢問觸發幀立即停，不整段update照跑換人/開火
      } else { matchTime = 0; matchEnding = true; interruptLongActions(); // v30時間到中斷長動作，投射物/爆炸打完才結算
        banner(STR.matchEnd); phase = "busy"; busyTimer = 0; }
    }
    // v12-2 繩上蟲有pending/高速時阻擋matchEnding結算（靜止懸掛不阻擋防死鎖，明標）；v12-32 截斷照播、比賽結束發亦播；v12-34 matchEnding等近雷條件移除（0x1d924）
    if (matchEnding && !(replayRec && (replayRec.kills||0)>=2 && options.replay && !attract) && !projectiles.length && !explosions.length && !explosionOverflow.length && !pendingShots.length && !uziFiring && !miniFiring && !charging && airStrikeTimer<=0 && !entities.some(e=>e.type!=="mine"&&e.type!=="ninja"&&e.type!=="bungee"&&e.type!=="flame") && !worms.some(w=>w.alive&&!surrendered[w.team]&&((w.pending||0)>0||Math.hypot(w.vx,w.vy)>=25||(!ropeOf(w)&&!w.grounded&&w.y<382)))) { settlePending(); if (!entities.some(e=>e.type==="deathanim")) { checkEnd(); return; } } // v11-12 settle後deathanim等結算再checkEnd
    // v11-38 手動突然死亡延遲套用出口：蓄力取消/回到aim且無進行中事件時變1血，原suddenPending可永久卡住
    if (suddenPending && !matchEnding && phase==="aim" && !charging && !shotsLeft && !projectiles.length && !explosions.length && !explosionOverflow.length && !pendingShots.length && airStrikeTimer<=0
        && !entities.some(e=>["dynamite","sheep","deathanim","hook","ninja","bungee"].includes(e.type))
        && !entities.some(e=>e.type==="mine"&&!e.dead&&worms.some(w=>w.alive&&Math.abs(w.x-e.x)<20&&Math.abs(w.y-e.y)<22))) { suddenPending=false; applySuddenDeath(); } // v12-10 延遲出口查繩索+未武裝近雷
    // 環境聲段17計數器[0x5e9e0]查無寫入點，原版可能不可達，待證據不自創計時播放（v8 C11）
    // 閒置語音依剩餘時間（v4 C16）
    if (!replayPlay) idleVoiceTimer -= dt; // v33重播中不觸發閒置語音
    if (idleVoiceTimer <= 0) { idleVoiceTimer = 72/TICK_HZ; // 閒置動畫週期72tick（0x1ce22，C1-19）
      if (phase==="aim" && active && active.alive && active.grounded && isFinite(turnTime)) {
        const remainTicks=turnTime*TICK_HZ; // 剩餘時間門檻（0x1ce15，C1-19）
        if (remainTicks>500) sfx(Math.random()<0.5?28:48,1,active.x);
        else if (remainTicks>150) sfx(34,1,active.x);
      } }
    if (deathTimer>0 && !replayPlay) { deathTimer-=dt; // v33重播中不播死亡語音
      if (deathTimer<=0) sfx(Math.random()<0.5?1:47,1,deathWorm?deathWorm.x:(active&&active.x)); } // 死亡語音1/47隨機、死蟲聲像（0x1d9f0，C1-01）
    if ((uziFiring||miniFiring) && active && active.alive) {
      const mini = miniFiring, total = mini?24:14, spread = mini?4:2;
      // v11-41 計數器節奏（0x27d0c/0x2890c）：烏茲84起%6、迷你72起%3，首發第6/3tick，計數器>0子彈才有效
      if (!Number.isFinite(burstCounter) || burstCounter<=0) burstCounter=mini?72:84;
      update._burstAcc=Math.min(10,(Number.isFinite(update._burstAcc)?update._burstAcc:0)+dt*TICK_HZ);
      while (update._burstAcc>=1 && (uziFiring||miniFiring)) { update._burstAcc-=1;
        burstCounter--;
        const c=burstCounter;
        if (mini ? c%2===1 : (c&3)===3) sfx(21,1,active.x); // 連射音相位滿基準
        if (mini ? c%3===0 : c%6===0) {
          if (projectiles.filter(q=>["uzi","minigun"].includes(q.type)).length>=8) { if (mini) miniShots++; else uziShots++;
            if ((mini?miniShots:uziShots)>=total) { uziFiring=false; miniFiring=false; phase="busy"; busyTimer=0; } // v33槽滿丟棄最後一發亦結束連射；v11-41計數器不重置
            continue; } // v31槽滿丟棄該發照計數（生成0x27b5e）
          if (mini) miniShots++; else uziShots++;
          const shots = mini?miniShots:uziShots;
          const v=aimVector(), a=Math.atan2(v.y,v.x)+(Math.floor(Math.random()*(spread*2+1))-spread)*2*Math.PI/256;
          const bv={x:Math.cos(a),y:Math.sin(a)}, bd=dir30Of(bv); // 散佈後dir30x400（0x27b5e）
          if (projectiles.filter(q=>["uzi","minigun"].includes(q.type)).length<8) projectiles.push({type:mini?"minigun":"uzi",
            x:(active._px??active.x)+(active.facing>0?3:-5)+dir30Of(v).x*0.2, y:(active._py??active.y)-5+dir30Of(v).y*0.2+1, // prev座標生成（0x27b85，v16）
            vx:unitToPx(bd.x*400),vy:unitToPx(bd.y*400),spin:0,age:0,owner:active}); fx("star",active.x+active.facing*14,active.y-6+dir30Of(v).y*0.4,{life:0.14,size:12}); // 烏茲/迷你逐發槍口星芒（v15）
          if (shots>=total) { uziFiring=false; miniFiring=false; // v11-41 自然打完計數器歸零，在途子彈依計數器>0判定
            phase="busy"; busyTimer=0; }
        } }
    } else {
      if ((uziFiring||miniFiring) && (!active || !active.alive)) { uziFiring=false; miniFiring=false; burstCounter=0; // v11-41 連射中死亡計數器清0
        if (phase==="firing") { phase="busy"; busyTimer=0; } } } // 連射中死亡必離開firing（v10卡住）
    if (!["aim","busy","busy2","retreat","firing","drilling"].includes(phase)) { phase="busy"; busyTimer=0; } // 未知phase看門狗（v10）
    if (active && !active.alive && ["aim","retreat","firing","drilling","busy2"].includes(phase)) {
      charging=false; power=0; uziFiring=false; miniFiring=false; phase="busy"; busyTimer=0; } // 死active不留在可操作phase（v10）
    if (phase==="drilling" && (!drillEntity || drillEntity.dead)) { phase="busy"; busyTimer=0; } // drilling無實體看門狗（v10）
    if (phase==="firing" && !uziFiring && !miniFiring) { phase="busy"; busyTimer=0; } // firing無連射看門狗（v10）
    if (!replayPlay) { // 重播播放凍結物理/實體/爆炸（B42）
      if (turnGrace>0) turnGrace-=dt; // v31寬限遞減
      if (introTimer<=0 && turnGrace<=0) { updateAI(dt); moveActive(dt); } // intro/寬限凍結AI/移動
      updateWorms(dt); updateProjectiles(dt); updateEntities(dt); updateCrates(dt); // v27武器箱更新（重播凍結）
    }
    if (replayRec && !replayPlay && replayRec.frames.length<16000) { // 固定tick取樣（v17 TICK_HZ）
      replayRec.recAcc=Math.min(10,(Number.isFinite(replayRec.recAcc)?replayRec.recAcc:0)+dt*TICK_HZ);
      while (replayRec.recAcc>=1 && replayRec.frames.length<16000) { replayRec.recAcc-=1; if (replayRec.frames.length>=15999) replayRec.truncated=true;
        replayRec.frames.push({worms:worms.map(w=>({x:w.x,y:w.y,hp:w.hp,pending:w.pending||0,dispHp:w.dispHp,alive:w.alive,facing:w.facing,tumble:w.tumble,aimStep:w.aimStep,hurtT:w.hurtT,fireAnim:w.fireAnim,fireAnimTotal:w.fireAnimTotal,crouch:w.crouch,grounded:w.grounded,stateAnim:w.stateAnim?{...w.stateAnim}:null})),
          proj:projectiles.map(p=>({type:p.type,x:p.x,y:p.y,vx:p.vx,vy:p.vy,spin:p.spin||0})),
          ents:entities.map(e=>({type:e.type,x:e.x,y:e.y,vx:e.vx,vy:e.vy,t:e.t,fuse:e.fuse,counter:e.counter,preset:e.preset,armT:e.armT,dir:e.dir,dirx:e.dirx,diry:e.diry,tick:e.tick,stage:e.stage,tx:e.tx,ty:e.ty,windup:e.windup,count:e.count,wi:e.worm?worms.indexOf(e.worm):-1})), // v29快照補tick/stage/dir鑽頭瞬移幀不凍結
          crates:crates.map(c=>({...c})), camX, camY, mineArmTimer}); } } // v12-29 快照補pending/dispHp/mineArmTimer；v28補實體/箱/動畫
    if (!replayPlay) { // 爆炸延遲結算佇列
      for (const ex of [...explosions]) { const prev=ex.age; ex.age+=dt*TICK_HZ; // 快照迭代（A3-24）
        if (prev<2 && ex.age>=2) settleExplosion(ex);
        if (prev<5 && ex.age>=5) carveExplosion(ex); }
      explosions = explosions.filter(ex=>ex.age<10);
      while (explosions.length<24 && explosionOverflow.length) { const o=explosionOverflow.shift(); explosions.push({x:o.x,y:o.y,radius:o.radius,maxDmg:o.maxDmg,age:0,opts:o.opts});
        shakeAmp += o.radius>40?0xe00:o.radius>=32?0xa00:0x400; // v29溢出補入同步震屏/音效/boom視覺，不再無聲無影結算
        if (!o.opts.quiet) { if (o.radius>40) { sfx(SFX.explosion,1,o.x-160); sfx(SFX.explosion,1,o.x+160); } else sfx(SFX.explosion,(o.radius*3+32)/255,o.x); }
        particles.push({boom:true,ex:o.x+(o.opts.ox||0),ey:o.y+(o.opts.oy||0),x:o.x,y:o.y,r:o.radius,life:0.2,maxLife:0.2,frame:0,age:0}); } } // v27溢出爆炸補入結算
    if (replayPlay && (!replayPlay.frames || !replayPlay.frames.length || !Number.isFinite(replayPlay.t))) replayPlay=null; // 空重播不卡（v10）
    if (replayPlay) { replayPlay.t+=dt; replayFlash+=dt;
      const idx=Math.min(replayPlay.frames.length-1, Math.floor(replayPlay.t*TICK_HZ));
      const fr=replayPlay.frames[idx];
      if (fr) { fr.worms.forEach((fw,i)=>{ if (worms[i]) { Object.assign(worms[i],{x:fw.x,y:fw.y,facing:fw.facing,pending:fw.pending||0,dispHp:(fw.dispHp!==undefined?fw.dispHp:fw.hp),tumble:fw.tumble,aimStep:fw.aimStep,hurtT:fw.hurtT,fireAnim:fw.fireAnim,fireAnimTotal:fw.fireAnimTotal,crouch:fw.crouch,grounded:fw.grounded,stateAnim:fw.stateAnim?{...fw.stateAnim}:null}); worms[i]._replayAlive=fw.alive; } });
        if (fr.ents) entities=fr.ents.map(e=>({...e,dead:false,worm:e.wi>=0?worms[e.wi]:undefined}));
        if (fr.crates) crates=fr.crates.map(c=>({...c}));
        replayPlay.proj=fr.proj; camTargetX=clampCamX(fr.camX); camTargetY=clampCamY(fr.camY); if (Number.isFinite(fr.mineArmTimer)) mineArmTimer=fr.mineArmTimer; } // v12-29 逐幀還原mineArmTimer；v28還原實體/箱/動畫
      while (replayPlay.ti<(replayPlay.terrain||[]).length && replayPlay.terrain[replayPlay.ti].frame<=idx) {
        const ev=replayPlay.terrain[replayPlay.ti++];
        if (ev.kind==="mask") carveMaskAt(ev.x,ev.y,ev.stamp);
        else if (ev.kind==="stamp") { // 以記錄src重演，不重跑torchMaskStep
          const keep=torchMaskStep; carveStampReplay(ev); torchMaskStep=keep; } } // v29重播地形破壞逐幀重演
      if (idx>=replayPlay.frames.length-1 || replayPlay.t>replayPlay.frames.length/TICK_HZ+0.5) {
        // 還原結算後狀態
        if (replayPlay.endState) replayPlay.endState.forEach((fw,i)=>{ if (worms[i]) Object.assign(worms[i],fw); });
        if (replayPlay.endEntities) entities=replayPlay.endEntities.map(e=>({...e,worm:e.wi>=0?worms[e.wi]:e.worm}));
        if (replayPlay.endProjectiles) projectiles=replayPlay.endProjectiles;
        if (replayPlay.endCrates) crates=replayPlay.endCrates;
        if (replayPlay.endAmmo) ammo=JSON.parse(JSON.stringify(replayPlay.endAmmo),(k,v)=>v==="__inf"?Infinity:v);
        if (replayPlay.endWeapon) { weapon=replayPlay.endWeapon; fuse=replayPlay.endFuse; bounceHigh=replayPlay.endBounce; }
        for (const w of worms) delete w._replayAlive; particles=[]; floaters=[]; // v28重播結束清殘留粒子/浮字
        if (replayPlay.endMask) { mask.set(replayPlay.endMask);
          const tc=terrainCanvas.getContext("2d"); tc.clearRect(0,0,WORLD_W,TERRAIN_H);
          tc.drawImage(replayPlay.endTerrain,0,0); }
        camX=camTargetX=clampCamX(Number.isFinite(replayPlay.endCamX)?replayPlay.endCamX:camX); camY=camTargetY=clampCamY(Number.isFinite(replayPlay.endCamY)?replayPlay.endCamY:camY); if (Number.isFinite(replayPlay.endMineArmTimer)) mineArmTimer=replayPlay.endMineArmTimer; // v12-29 重播結束還原cam/mineArmTimer
        const _ep=replayPlay.endPhase; turnTeam=replayPlay.endTurnTeam??turnTeam;
        if (replayPlay.endActiveIdx>=0) active=worms[replayPlay.endActiveIdx];
        shotsLeft=replayPlay.endShotsLeft||0; retreatTimer=replayPlay.endRetreatTimer||0;
        if (Number.isFinite(replayPlay.endWind)) wind=replayPlay.endWind;
        if (Number.isFinite(replayPlay.endMatchTime)) matchTime=replayPlay.endMatchTime;
        replayPlay=null; replayKeyLock=true; keys={}; keysTouch={}; // v13重播播畢狀態3->4（0x17b93），鍵盤IRQ仍丟棄（0x15250狀態>=3）至回合重置；觸控映射同鎖（適配明標），選單鈕仍可用
        if (_ep==="busy2" && shotsLeft>0) { phase="aim"; if (active && active._shotgunAim) { active.aimStep=active._shotgunAim.aimStep; active.facing=active._shotgunAim.facing; } banner("重播結束：原版鍵盤鎖定至回合重置"); pushHud(); } // v12-35 重播後第二槍瞄準恢復；v13第二槍鍵盤/觸控鎖定（原版行為，banner為適配提示）
        else if (_ep==="retreat" && retreatTimer>0) { phase="retreat"; banner("重播結束：原版鍵盤鎖定至回合重置"); pushHud(); }
        else { phase="busy"; busyTimer=0; if(!checkEnd()) beginTurn(); } } } // v31依原phase續行
    if (!replayPlay && mode==="battle" && introTimer<=0 && !explosions.length && !explosionOverflow.length && worms.some(w=>w.alive&&(w.pending||0)>0)) settlePending(); // v12-34 pending結算不限phase，爆炸佇列清空到期即結算（0x1d924）
    if (!explosions.length && !explosionOverflow.length) for (const w of worms) w._delayedShotDmg=0; // v33爆炸佇列清空重置延遲傷害累計，下一顆地雷重新計最佳一擊
    if (!replayPlay && !explosions.length && (Object.keys(voiceFlags).length || voiceDmgSelf || voiceDmgOther || deathFlag)) dispatchVoice(); // v33重播中不分派語音，播完後再處理
    updateParticles(dt); // v33粒子/浮字更新抽出，結算畫面亦續跑
    if (phase==="retreat" && !replayPlay && replayRec && (replayRec.kills||0)>=2 && replayRec.frames.length>0 && !attract && options.replay
        && !projectiles.length && !pendingShots.length && airStrikeTimer<=0 && !uziFiring && !miniFiring
        && !entities.some(e=>e.type!=="mine"&&e.type!=="ninja"&&e.type!=="bungee"&&e.type!=="flame")
        && !explosions.length && !explosionOverflow.length
        && !worms.some(w=>w.alive&&!surrendered[w.team]&&!ropeOf(w)&&((!w.grounded&&w.y<382)||Math.abs(w.vx)>=25||Math.abs(w.vy)>=25))) {
      settlePending(); // v17撤退中雙落水事件結算後即播重播（舊版等撤退到期進busy才播，retreat鎖定分支不可達）
      if (!entities.some(e=>e.type==="deathanim")) { entities=entities.filter(e=>e.type==="mine"); startReplayFromRec(false); } }
    if (phase==="retreat" && !replayPlay) { retreatTimer-=dt; pushHud(); // v17重播中凍結撤退計時
      if (retreatTimer<=0) { phase="busy"; busyTimer=0; } }
    if (charging && (!active || !active.alive)) { charging=false; power=0; } // 蓄力中死亡取消（v10）
    if (charging && !isAI(turnTeam) && !uiBlocked() && !entities.some(e=>e.type==="deathanim")) { chargeTicks+=dt*TICK_HZ; // v34面板開啟/死亡自爆中蓄力凍結，不自動滿蓄開火
      const powerVal=Math.min(152,16+Math.floor(chargeTicks)*2); // power>150才開火，滿152（0x1a632）
      power=(powerVal-16)/136;
      if (!chargeVoiceDone && chargeTicks<=1 && ["bazooka","homing","grenade","cluster","banana"].includes(weapon)) { chargeVoiceDone=true; sfx(SFX.chargeVoice,1,active.x); } // power==16起始tick、5種type（0x1a5bc，C1-20）
      if (powerVal>150) { charging=false; fx("star",active.x,active.y-14,{life:0.25}); fire(1); } pushHud(); } // 蓄力滿星芒（v15）
    if (isFinite(turnTime) && !replayPlay && introTimer<=0 && turnGrace<=0 && phase==="aim") { // v12-35 開火後凍結回合計時（0x14dc2）：僅aim扣，busy/busy2/retreat/firing/drilling凍結，霰彈第二槍回aim續扣
      const prevSec=Math.ceil(turnTime); turnTime-=dt;
      if (Math.ceil(turnTime)!==prevSec && turnTime<=6 && turnTime>0 && phase==="aim" && !matchEnding && active) sfx(SFX.confirm,1,active.x); // 倒數段30閘門（0x1a29d，C1-09/C27推定）
      if (turnTime<=0) { turnTime=0;
        if (phase==="aim") { if (active) AudioSys.playSfx(SFX.timeUp,1,active.x); banner("時間到！"); entities=entities.filter(e=>e.type!=="ninja"&&e.type!=="bungee"); endAction(); } // 時間到收繩（v22）
        else if (phase==="retreat") { retreatTimer=0; phase="busy"; busyTimer=0; } // v31撤退中回合計時到期結束撤退
        else if (["firing","drilling","busy2"].includes(phase)) {
          charging=false; power=0; uziFiring=false; miniFiring=false; shotsLeft=0; burstCounter=0; // v11-41 回合時間中斷連射計數器清0
          if (drillEntity) { drillEntity.dead=true; drillEntity=null; }
          phase="busy"; busyTimer=0; } } // 回合時間到必離開所有可操作phase（v10）
    }
    if (phase==="aim" || phase==="retreat" || phase==="firing" || phase==="drilling") {
      pushHud();
    } else if ((phase==="busy" || phase==="busy2") && !replayPlay) { // 重播中鎖phase
      busyTimer+=dt;
      const activeEvents = projectiles.length || pendingShots.length || airStrikeTimer>0 ||
        uziFiring || miniFiring || entities.some(e=>e.type!=="mine"&&e.type!=="ninja"&&e.type!=="bungee"&&e.type!=="flame") || explosions.length || explosionOverflow.length || // v10修註解吞碼：溢出佇列/蟲運動原被//吞掉，busy可在爆炸未結算/蟲飛行中換回合；flame純視覺不阻擋
        worms.some(w=>w.alive&&!surrendered[w.team]&&!ropeOf(w)&&((!w.grounded&&w.y<382)||Math.abs(w.vx)>=25||Math.abs(w.vy)>=25)); // v34空中蟲落地/落水後才結算；投降凍結蟲/繩上蟲不卡busy
      if (activeEvents) busyDelay=50/TICK_HZ; else busyDelay-=dt; // 事件延遲e230=50tick（0x17950）
      if (busyTimer>30 && !entities.some(e=>e.type==="deathanim")) { explosions=[]; projectiles=[]; pendingShots=[]; airStrikeTimer=-1; airStrikeData=null; // v10修註解吞碼：pendingShots/空襲清除原被//吞掉，看門狗清場後殘留trigger跨回合生成
        entities=entities.filter(e=>e.type==="mine"); uziFiring=false; miniFiring=false; drillEntity=null; explosionOverflow=[]; aiPlan=null; // v27看門狗清溢出/AI計畫
        charging=false; power=0; replayRec=null; shotsLeft=0; voiceFlags={}; deathTimer=0; // v28看門狗清第二槍/語音/死亡計時殘留
        for (const w of worms) if (w.alive && (!Number.isFinite(w.vx)||!Number.isFinite(w.vy))) { w.vx=0; w.vy=0; w.grounded=solid(w.x,w.y+1); }
        busyDelay=0; busyTimer=0; settlePending(); if (suddenPending && !matchEnding) { suddenPending=false; applySuddenDeath(); } // v33看門狗強制結算亦先套用待突然死亡，不遺留到下一擊
        if (entities.some(e=>e.type==="deathanim")) { busyDelay=50/TICK_HZ; return; } // v34看門狗結算產生死亡自爆先等引爆，不提前判勝負/換回合
        if (matchEnding) { checkEnd(); return; } if (!checkEnd()) beginTurn(); return; } // v30看門狗觸發即強制結算換回合，只執行一次不逐幀清場
      if (!activeEvents && busyDelay<=0 && busyTimer>0.2) {
        settlePending();
        if (entities.some(e=>e.type==="deathanim")) { busyDelay=50/TICK_HZ; return; } // v11-12 settle後deathanim等結算再checkEnd/重播：原直接checkEnd且filter吞deathanim，自爆傷害不計勝負
        const deathsThisShot = replayRec ? (replayRec.kills||0) : 0; // v10以本發歸屬擊殺數判雙殺，不用全域killCount差（延遲死亡誤觸）
        const _wipe = teams.filter((_,t)=>!surrendered[t]&&aliveWorms(t).length).length<=1;
        // v11-14 滅隊/結算中雙殺先重播再checkEnd（重播結束分支checkEnd）；busy2未滅隊保留第二槍不先播
        const _replayEligible = !!(replayRec && deathsThisShot>=2 && replayRec.frames.length>0 && !replayPlay && !attract && options.replay); // v17 busy2第一槍雙落水即播（舊版延後至第二槍後使busy2鎖定分支不可達，與v13證據0x17b93不符）；截斷照播（0x178f5）
        if (matchEnding && !_replayEligible) { checkEnd(); return; } // v26同幀結束不先beginTurn
        if (phase==="busy2" && _wipe && !_replayEligible) { replayRec=null; if (!checkEnd()) beginTurn(); return; } // v31第一槍滅隊不打第二槍
        if (suddenPending && !matchEnding) { suddenPending=false; applySuddenDeath(); } // v31進行中行動結算後才變1血
        entities=entities.filter(e=>e.type==="mine"); // v27回合結算收繩（繩索實體不跨回合）
        if (_replayEligible) { startReplayFromRec(_wipe); // v17共用啟動
        } else { const _secondShot = phase==="busy2" && shotsLeft>0 && active && active.alive && ammo[turnTeam].shotgun>0 && !_wipe;
          if (!_secondShot) replayRec=null; // v11-13 第一槍後保留replayRec供第二槍累計雙殺，原busy2結算即清掉
          if (_secondShot) { phase="aim"; if (active._shotgunAim) { active.aimStep=active._shotgunAim.aimStep; active.facing=active._shotgunAim.facing; } if (isAI(turnTeam)) { weapon="shotgun"; aiPlan=null; aiTimer=0; } pushHud(); } // v12-35 第二槍瞄準恢復（0x18783）；v27 AI第二槍強制霰彈
          else if (!checkEnd()) beginTurn(); }
      }
    }
    // 鏡頭包圍盒跟隨（ACTION TRACKING 0x14865）
    if (options.tracking && mousePauseCam<=0 && !replayPlay && !(weapon==="girder"&&phase==="aim"&&mouse.wx!==undefined)) { // v33鋼樑瞄準時tracking不拉回鏡頭覆蓋滑鼠邊緣平移
      const pts=[];
      for (const w of worms) if (w.alive && (Math.hypot(w.vx,w.vy)>=25 || w===active)) pts.push(w);
      for (const p of projectiles) if (Math.hypot(p.vx,p.vy)>=50) pts.push(p); // 高速投射物（0x14865）
      // v10鏡頭不追粒子（原煙霧typeB/爆炸像素粒子入包圍盒拉走鏡頭）；只追蟲/投射物/爆炸
      for (const ex of explosions) pts.push(ex);
      for (const e of entities) if (["sheep","dynamite","deathanim"].includes(e.type) && !e.dead) pts.push(e); // v12-15 鏡頭追蹤納入sheep/dynamite/deathanim
      for (const c of crates) if (c.state==="falling" && !c.dead) pts.push(c); // v12-15 追蹤falling crate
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
    frame=clamp(Math.round(frame),0,959); // v26: 幀號值域防護，JSON缺失亦不越界
    if (img._data&&img._data.spriteNonempty&&!img._data.spriteNonempty.has(frame)) return; // v8空格幀不繪，不閃frame0錯圖
    const cols=(img._data&&img._data.spriteGeom&&img._data.spriteGeom.cols)||20; // sprite_frames cols驅動（v19，原硬編碼20）
    const sx = (frame % cols) * 16, sy = Math.floor(frame / cols) * 16;
    ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img.worms, sx, sy, 16, 16, -8*scale, -16*scale, 16*scale, 16*scale);
    ctx.restore();
  }
  function drawFont1(text, x, y, scale=1) { // 原版 FONT1 8x8 字格 (char-0x20)*8
    if (!img.font1 || /[^ -~]/.test(String(text))) return false; // v28中文走fillText，不被FONT1吞掉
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
  const FRONT_CHARSET=" ABCDEFGHIJKLMNOPQRSTUVWXYZ       1234567890  ()\"%+*\\'-./? =@:!"; // v8補反斜線（0x5e678實讀63字元，*後標點不再位移）
  function drawFrontFnt(text,x,y,variant=0){ if(!img.frontfnt) return false;
    const _dcs=img._data&&img._data.fontSpec&&img._data.fontSpec.FRONTFNT&&img._data.fontSpec.FRONTFNT.charset; const cs=(_dcs&&_dcs.length>=63)?_dcs:FRONT_CHARSET; // v8舊data表62字元缺反斜線時用正確表
    const str=String(text).toUpperCase().replace(/_/g,"-"); let cx=x-str.length*10/2;
    for(const ch of str){ const idx=cs.indexOf(ch);
      if(idx>0) ctx.drawImage(img.frontfnt,(idx%32)*10,Math.floor(idx/32)*10+(variant?20:0),10,10,cx,y,10,10);
      cx+=10; } return true; } // FRONTFNT 10x10雙色變體（v11 engine接）
  function wormFrame(w) {
    const hold = {bazooka:20, homing:20, grenade:0, cluster:0, shotgun:40, uzi:760, minigun:780,
      firepunch:60, dragonball:60, dynamite:0, mine:0, airstrike:0, teleport:0, shotgunSeg:[340,360,380],
      blowtorch:80, drill:100, girder:100, kamikaze:0, prod:0, skip:0, surrender:0, banana:0, sheep:0, ninja:0, bungee:880} // v31 ninja hold=0，880為state64擺盪; // select state start（0x18abf-0x18ef9，v12）
    const seg = w.aimStep>16?2:w.aimStep<-16?1:0; // 瞄準三段中/下更正（0x1bab7）
    if (mode==="over" && w.alive && w.team===lastWinner && !surrendered[w.team]) return animFrame(15,Math.floor(w.anim*100))??420+Math.floor(w.anim*25)%18; // v12-25 勝隊active蟲勝利幀優先於hold/蓄力幀
    if (charging && w===active && (weapon==="grenade"||weapon==="cluster"||weapon==="banana")) return 500+Math.min(14,Math.floor(power*15)); // 蓄力state5/37/55幀500-514（0x5b38e，v12）
    if (charging && w===active && (weapon==="bazooka"||weapon==="homing")) return 20+Math.min(4,Math.floor(power*5)); // 蓄力持姿20-24依power（v14）
    if (w.fireAnim>0 && w===active) {
      const fa={bazooka:[131,151,171][seg],homing:[131,151,171][seg], // state44-46同段trigger134/154/174（0x5b38e，v12）
        grenade:500,cluster:500,banana:500,ninja:900,shotgun:[340,360,380][seg],uzi:[800,820,840][seg], // v31香蕉state55[500,515]、忍者繩fire900
        minigun:[582,610,638][seg],firepunch:180,dragonball:540,prod:667,kamikaze:460,
        blowtorch:[120,140,160][seg],drill:200,teleport:320};
      const len={grenade:15,cluster:15,banana:15,ninja:16,shotgun:15,kamikaze:31,drill:15,firepunch:7,dragonball:12,prod:11,blowtorch:11,bazooka:8,homing:8}[weapon]||7; // v27火箭筒/追蹤完成幀138/158/178 // 段長=end-start（v12）
      if (weapon==="uzi") return [801,821,841][seg]+Math.min(19,Math.floor((w.fireAnimTotal-w.fireAnim)*TICK_HZ*3/16)); // v27烏茲完成幀820/840/860段尾（起幀+1 step3 0x18302）
      if (weapon==="minigun") return [583,611,639][seg]+Math.min(27,Math.floor((w.fireAnimTotal-w.fireAnim)*TICK_HZ/4)); // v27迷你槍完成幀610/638/666（0x1ccc8）
      if (fa[weapon]!==undefined) {
        const total=w.fireAnimTotal||0.35;
        return fa[weapon]+Math.min(len-1,Math.floor((total-w.fireAnim)/total*len)); }
    }
    const ropeEnt = entities.find(e=>(e.type==="ninja"||e.type==="bungee")&&e.worm===w&&!e.dead);
    if (ropeEnt) { const ang=Math.atan2((w.y-8)-ropeEnt.y,w.x-ropeEnt.x); // state64-66幀880-892依擺盪角全可達（v22）
      return 880+((Math.floor((ang+Math.PI)/(2*Math.PI)*12)%12)+12)%12; } // v26: 892空格不繪，擺盪880-891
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
    if (w.hurtT>0 && w.grounded && !charging && !w.stateAnim) return 560+Math.min(22,Math.floor((92/TICK_HZ-w.hurtT)*TICK_HZ/4)); // v27受傷完成幀582繪1tick（0x1ccc8 end幀完成tick繪製）
    if (w.stateAnim) return animSegFrame(w.stateAnim.kind,w.stateAnim.t); // 落地三態表驅動（0x5b38e，v12）
    if (!w.grounded) return w.tumble ? (theme==="snow"?311+Math.floor(w.anim*12.5)%4:303+Math.floor(w.anim*12.5)%8)
      : (w.vy<0?530:535)+Math.min(4,Math.floor(w.anim*12.5)%5); // 空中依vy分上升530/下降535（v14）
    if (w.tumble && Math.abs(w.vx)>=10) return 520+Math.floor(w.anim*12.5)%10; // 地面滑行state12 520-529（v12）
    if (w===active && ["aim","retreat","firing","busy","busy2","drilling"].includes(phase) && hold[weapon]!==undefined) {
      if (w.crouch>0) return 520+Math.min(9,Math.floor((0.4-w.crouch)*12.5)); // 蹲伏跳state12 520-529（v12）
      const moving = (keys.ArrowLeft||keys.ArrowRight) && phase!=="firing";
      const walkF = moving ? Math.floor((w.walkCounter||0)/4)%5 : 0; // 持姿段長5走路循環（0x5b38e，v12）
      let f = (weapon==="shotgun" ? (phase==="aim" ? [340,360,380][seg] : 40) : hold[weapon]) + walkF; // v26: 霰彈非瞄準用state6持姿40-44，瞄準state7-9三段
      const holdCap = (weapon==="ninja"||weapon==="bungee") ? 891 : 959; // v26: 忍者繩段止891，坡度不溢出空格892-894
      w._slopeDy=0;
      { const gl=groundY(w.x-6,w.y-4), gr=groundY(w.x+6,w.y-4); // 坡度幀+5/+10全持姿段適用（0x1d1a3，v12）
        if (gl!==null&&gr!==null) { const sd=(gr-gl)*w.facing; // 坡度相對朝向（0x1da75/0x1da95 欄位正負，v17）
          if (sd>4) { f+=5; w._slopeDy=3; } else if (sd<-4) { f+=10; w._slopeDy=-1; } } f=Math.min(f,holdCap); } // 走路中亦套坡度子段+5/+10含walk幀（0x1d1a9，v17）；霰彈345-354在段內不溢出
      return f;
    }
    if (mode==="over" && w.alive && w.team===lastWinner && !surrendered[w.team]) return animFrame(15,Math.floor(w.anim*100))??420+Math.floor(w.anim*25)%18; // v33勝利動畫只給勝隊，敗隊/投降隊不跟著慶祝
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
    ctx.fillStyle = theme==="mars" ? "#06000c" : "#000093"; // v12-42 刪天空漸層fallback：雪地/地獄#000093、火星#06000c
    ctx.fillRect(0,0,W,H);
    ctx.setTransform(scale,0,0,scale,ox,oy);
    ctx.imageSmoothingEnabled = false;
    if (mode === "setup" || mode === "menu") {
      // v21清理：選單只留乾淨漸層底，SC展示圖/WLOGO/KODATA/SCORB不在正常選單疊圖
      // （素材保留於展示模式與說明總覽；原v11/v14/v19疊圖造成截圖混亂）
      const g = ctx.createLinearGradient(0,0,0,vh);
      g.addColorStop(0,"#274b7a"); g.addColorStop(1,"#101f38");
      ctx.fillStyle = g; ctx.fillRect(0,0,vw,vh);
      return;
    }
    // 背景多層（v12-37..51，原版證據）：震屏併入背景鏡頭（0x1680c）
    const shakeX=Math.sin(shakePhase*Math.PI/128)*shakeAmp/512;
    const shakeY=Math.sin((shakePhase+80)*Math.PI/128)*shakeAmp/1024;
    const bgCamX=camX+shakeX, bgCamY=camY+shakeY; // v12-51 震屏併入背景鏡頭，背景/水偏移與地形同震
    const far = theme==="hell" ? img.back2 : theme==="snow" ? (img.layer3Snow||img.layer3) : (theme==="mars"||theme==="geiger") ? (img.mlayer3||img.layer3) : (img[theme+"Layer3"]||img.layer3); // v23輻射背景=mlayer（0x10828載mlayer2/3入背景緩衝） // v19主題背景色盤版 // v18火星遠層優先mlayer3 // v12-43 雪地優先雪地色盤layer3、缺圖fallback；火星維持mars版明標替代（0x10705）
    const near = theme==="hell" ? img.back1 : theme==="snow" ? (img.layer2Snow||img.layer2) : (theme==="mars"||theme==="geiger") ? (img.mlayer2||img.layer2) : (img[theme+"Layer2"]||img.layer2); // v23輻射近層mlayer2（0x10837） // v18火星近層優先mlayer2 // v12-43 同上layer2；火星mars替代明標
    ctx.fillStyle = theme==="mars" ? "#06000c" : "#000093"; // v12-42 純色fallback，無天空漸層
    ctx.fillRect(0,0,vw,vh); // v14直式延伸視野高一併填底
    const tileLayer=(im,par,y)=>{ if (!im) return;
      const srcW=Math.min(320,im.naturalWidth||320), srcH=Math.min(256,im.naturalHeight||256); // v13背景緩衝324x256全列（載入0x106ae/0x106bd緩衝82944、近層ptr=base+324*(camY/6) 0x15934、遠層ptr=base+30*324 0x1595d、首段高min(168,352-camY) 0x15966）；舊192為v36前規格殘留
      const off=-(((bgCamX*par)%320)+320)%320; // v12-40 平鋪週期320不鏡像（0x37bd5，圖324寬裁320）
      for (let x=off-320;x<vw+320;x+=320) ctx.drawImage(im,0,0,srcW,srcH,x,y,srcW,srcH); };
    tileLayer(far,1/3,-30); // v12-38/41 遠層y=-30固定、無alpha；v12-39 無y視差比例
    const nearY=-Math.floor(bgCamY/6); // v12-38 近層y=-floor(camY/6)（0x15934）
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,vw,Math.max(0,352-bgCamY)); ctx.clip(); // v12-44 近層clip至y<352-camY（0x15a42）
    tileLayer(near,1/2,nearY); // v12-37 近層x視差1/2（0x15987，原2/3）
    ctx.restore();
    ctx.fillStyle = theme==="hell" ? "#670000" : theme==="mars" ? "#231723" : "#000000"; // v12-50 刪y388填色；視口延伸明標：近層底以下填底列色
    if (nearY+256<vh) ctx.fillRect(0,nearY+256,vw,vh-(nearY+256)); // v13近層256列以下才填底列色（index16，視口延伸適配）
    ctx.save(); ctx.beginPath(); ctx.rect(0,Math.max(0,352-bgCamY),vw,vh); ctx.clip(); // v12-44 水帶0以下遠層
    tileLayer(far,1/2,-30); // v12-44 水帶0下層遠層x=camX/2（0x15a42）
    ctx.restore();
    ctx.save(); ctx.translate(-camX+shakeX, -camY+shakeY); // v12-51 地形與背景共用震屏鏡頭
    // 水/熔岩6帶（v12-45..49）：y352起、帶高8、層序[0,1,2,3,3,4]、上層幀列0-7、下層=前層列8-15
    const sheet = theme==="hell" ? img.lavaSheet : theme==="mars" ? (img.snotSheet||img.waterSheet) : (img[theme+"Water"]||img.waterSheet); // v23水面主題色盤版（WATER以主題COLTAB著色：海灘綠/糖果棕/越戰泥/輻射紅棕）
    const spec = img._data&&img._data.waveSpec&&(theme==="hell"?img._data.waveSpec.lava:img._data.waveSpec.water);
    const fw=(spec&&spec.frame_width)||132, fh=(spec&&spec.frame_height)||18; // v12 水sheet新規格132x18，spec驅動
    const fpl=(spec&&spec.frames_per_layer)||16;
    const bandLayer=[0,1,2,3,3,4], bandCoeff=[184,336,360,256,280,304]; // v12-45/47 層序與x偏移係數表
    const tickF=Math.floor(gameTime*TICK_HZ/3)%8;
    const bandPhase=[tickF,tickF+2,tickF+4,tickF+6,tickF,tickF+2].map(v=>v%8); // v12-48 相位[f,f+2,f+4,f+6,f,f+2]，f=tick/3
    const drawWater=(band,upper)=>{ if (!sheet) return;
      const layer=upper?bandLayer[band]:bandLayer[band]-1; if (layer<0) return; // v12-46 下層=前層（layer-1），帶0無前層不畫下層
      const col=(upper?0:8)+bandPhase[band]; // v12-45 上層列0-7；v12-46 下層列8-15
      const rects=spec&&spec.frame_rects&&spec.frame_rects.length>=80?spec.frame_rects:null;
      const fr=rects?rects[layer*fpl+col]:null;
      const sx=fr?fr.sx:0, sy=fr?fr.sy:(layer*fpl+col)*fh;
      const srcW=Math.min(128,fw); // 132寬裁128、平鋪週期128（偏移&127）
      const off=band===3 ? (Math.trunc(bgCamX)&127) : ((bandCoeff[band]*Math.trunc(bgCamX))>>8)&127; // v12-47 x偏移係數表，帶3為camX&127
      const y=352+band*8+(upper?0:8);
      for (let x=Math.floor(camX/128)*128-128-off;x<camX+vw+128;x+=128) // v12-47 世界座標繪製
        ctx.drawImage(sheet,sx,sy,srcW,fh,x,y,srcW,fh); }; // v12-49 無水alpha/高光/水下漸層
    for (let b=0;b<6;b++) drawWater(b,false); // v12-46 下層在地形前
    for (let b=0;b<3;b++) drawWater(b,true); // v12-46 帶0-2水在地形前
    if (terrainCanvas) ctx.drawImage(
      remapTimer > 0 && remapCanvas ? remapCanvas : terrainCanvas, 0, 0);
    for (let b=3;b<6;b++) drawWater(b,true); // v12-46 帶3-5上層在地形後
    // 地面影子（裝飾層，v18）：實體/蟲/投射物橢圓影
    ctx.save(); ctx.fillStyle="rgba(0,0,0,0.28)";
    for (const e of entities) if (["mine","dynamite"].includes(e.type)) { ctx.beginPath(); ctx.ellipse(e.x,e.y+3,8,2,0,0,Math.PI*2); ctx.fill(); }
    for (const w of worms) if (w.alive && w.grounded) { ctx.beginPath(); ctx.ellipse(w.x,w.y+3,9,2.5,0,0,Math.PI*2); ctx.fill(); }
    for (const p of projectiles) { const gy=groundY(p.x,p.y); if (gy!==null && gy-p.y<120) { ctx.globalAlpha=0.28*(1-(gy-p.y)/120); ctx.beginPath(); ctx.ellipse(p.x,gy+1,5,1.5,0,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=1; } }
    ctx.restore();
    // 地雷/炸藥
    for (const e of entities) { if(!img.worms && ["deathanim","sheep","mine","dynamite","flame"].includes(e.type)) continue; // 缺sheet不炸render（v19盤點破圖防護）
      if (e.type==="deathanim") { drawSprite(220+Math.min(23,Math.floor((2.0-e.t)*12.5)), e.x, e.y+1, e.worm.facing<=0, 2.05); // 死亡依facing翻轉（A1-03/26）
        if (e.t<0.4) ctx.drawImage(img.worms,(58%20)*16,Math.floor(58/20)*16,16,16,e.x-8,e.y-36,16,16); // 死亡尾幀星芒58（v25素材追查：真星芒55-58，原79為DEMO文字）
        if (nameMode!==2 && !(nameMode===1 && e.worm.team!==nameModeTeam) && zoom<=1) {
          ctx.font=`bold 10px ${FONT_STACK}`; ctx.textAlign="center";
          ctx.fillStyle=teams[e.worm.team].color; ctx.fillText(e.worm.name, e.x, e.y-40); } }
      if (e.type==="sheep") { ctx.save(); ctx.translate(e.x-8,e.y-5); if ((e.vx||0)<=0) { ctx.translate(16,0); ctx.scale(-1,1); }
        ctx.drawImage(img.worms,112,756,16,6,0,0,16,6); ctx.restore(); // v27綿羊原版圖(112,756)16x6（0x2d2d4）；原860-871為挖洞遮罩組誤用
        if (Math.floor(gameTime*8)%12===0) ctx.drawImage(img.worms,(58%20)*16,Math.floor(58/20)*16,16,16,e.x-8,e.y-20,12,12); } // 羊跳星芒58（v25素材追查：原78為PAUSED文字）
      if (e.type==="mine") { const fr=Math.floor((e.counter||0)/16)%8;
        ctx.save(); if (mineArmTimer>0 || (e.armT||0)>0) ctx.globalAlpha=0.6; ctx.drawImage(img.worms,fr*16,357,16,7,e.x-4,e.y-4,16,7); ctx.restore(); // v12-27 新放地雷查全域mineArmTimer半透明（0x18403），預置雷同受全域武裝
        if (e.triggered && Math.floor(gameTime*8)%2===0) ctx.drawImage(img.worms,(55%20)*16,Math.floor(55/20)*16,16,16,e.x-8,e.y-18,16,16); } // 地雷觸發星芒55閃爍（v25素材追查：原75為R文字）
      if (e.type==="dynamite") { // 紅炸藥16x13 ecx相位（0x27231，A1-14）
        const ft=Math.max(0,Math.floor(e.fuse*TICK_HZ));
        let ecx=8-2*Math.trunc(ft/TICK_HZ)+((ft>>2)&1); if (ecx<0) ecx+=2; ecx=clamp(ecx,0,9);
        ctx.save(); ctx.translate(e.vx>=0?e.x:e.x-14, e.y-11);
        if (e.vx<0) { ctx.translate(16,0); ctx.scale(-1,1); }
        ctx.drawImage(img.worms,64+ecx*16,194,16,13,0,0,16,13); ctx.restore(); if (ecx%2===0) ctx.drawImage(img.worms,(57%20)*16,Math.floor(57/20)*16,16,16,e.x-2,e.y-22,10,10); } // 炸藥引信火花星芒57（v25素材追查：原77為PAUSED文字）
      if ((e.type==="ninja"||e.type==="bungee") && e.worm) { // 繩線（蟲幀880-892由wormFrame繪，避免重疊，v22）
        ctx.strokeStyle=e.type==="ninja"?"#eee":"#ffd75e"; ctx.lineWidth=1;
        ctx.beginPath(); ctx.moveTo(e.worm.x,e.worm.y-8); ctx.lineTo(e.x,e.y); ctx.stroke();
        ctx.fillStyle="#fff"; ctx.fillRect(e.x-1,e.y-1,2,2); }
      if (e.type==="hook" && e.worm) { ctx.strokeStyle="#eee"; ctx.lineWidth=1;
        ctx.beginPath(); ctx.moveTo(e.worm.x,e.worm.y-8); ctx.lineTo(e.x,e.y); ctx.stroke();
        ctx.fillStyle="#fff"; ctx.fillRect(e.x-1,e.y-1,2,2); }
      if (e.type==="flame" && img.worms) { const fc=clamp(Math.floor((32-Math.max(0,e.t)*TICK_HZ)/11),0,2); ctx.drawImage(img.worms,208+fc*16,(e.dir>0?441:432),16,5,e.x,e.y,16,5); } // v12-24 flame render守衛img.worms
    }
    // v27武器箱：降落傘幀39+箱體59上下疊（sheet相鄰列），落地箱體59+標記38閃爍
    for (const c of crates) { if (!img.worms) break;
      ctx.save(); ctx.fillStyle="rgba(0,0,0,0.28)"; const gy2=groundY(c.x,c.y);
      if (gy2!==null && gy2-c.y<160) { ctx.beginPath(); ctx.ellipse(c.x,gy2+1,9,2.5,0,0,Math.PI*2); ctx.fill(); } ctx.restore();
      if (c.state==="falling") { drawSprite(39,c.x,c.y-14,false,1.6); drawSprite(59,c.x,c.y+2,false,1.6); }
      else { drawSprite(59,c.x,c.y+2,false,1.6);
        if (Math.floor(gameTime*3)%2===0) drawSprite(38,c.x,c.y-20,false,1.6); } }
    // 蟲
    for (const w of worms) {
      if (replayPlay ? !w._replayAlive : !w.alive) continue; // v28重播依幀alive顯示死蟲
      { const {adx,ady}=wormAnchor(w); // v13與碰撞遮罩共用錨點（0x5b38e/0x24b14）
        drawSprite(wormFrame(w), w.x+(w.facing>0?adx:-adx), w.y+2+ady, w.facing<=0, 2.05); } // v7 y=地表-1，錨點+1保持腳底位置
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
        const arrowF=w.team===0?699:698; if(img.worms && Math.floor(gameTime*2)%2===0) ctx.drawImage(img.worms,(arrowF%20)*16,Math.floor(arrowF/20)*16,16,16,w.x-8,w.y-48,16,16); // v11-23 箭頭守衛img.worms；箭頭698/699依隊色閃爍（v14）
        if (AIMABLE.includes(weapon) && img.worms) { // v11-43 蓄力中準星顯示（0x19a40）：原!charging隱藏；v11-23守衛img.worms
          const d30=dir30Of(aimVector());
          const cx=w.x+w.facing*4+d30.x, cy=w.y-6+d30.y; // 準星30px量化，y不減3（0x26042）
          ctx.drawImage(img.worms,256,310,6,6,cx-3,cy,6,6); // 準星src(256,310)（A1-13）
        }
      }
    }
    // 投射物
    for (const p of projectiles) { if(!img.worms) break;
      if (["grenade","cluster"].includes(p.type)) { // src(240,310)；香蕉走下方專屬幀（v25素材追查：原被此分支吞掉畫成手榴彈）+反彈星芒（A1-16）
        let sx2=240, ox2=0, oy2=0;
        if (p.type==="grenade" && p._bounceFx>0) { sx2=272; oy2=-1; }
        else if (p.type==="grenade" && p._bounceFx<0) { sx2=280; ox2=-1; oy2=1; }
        ctx.drawImage(img.worms,sx2,310,6,6,p.x+ox2,p.y-3+oy2,6,6);
      } else if (p.type==="banana") { // 香蕉投射幀748-755旋轉（v25素材追查：src y592，原576差一列）
        ctx.drawImage(img.worms,128+(Math.floor((p.spin||0)/16)%8)*16,592,16,16,p.x-8,p.y-8,16,16);
      } else if (p.type==="clusterlet"||p.type==="bananalet"||p.type==="airbomb") {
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
        if (p.fx==="star") { const c=[55,56,57,58][Math.min(3,Math.floor(pr*4))];
          ctx.drawImage(img.worms,(c%20)*16,Math.floor(c/20)*16,16,16,p.x-p.size/2,p.y-p.size/2,p.size,p.size); } // 星芒55-58（v25素材追查）
        else if (p.fx==="splash") { const c=404+Math.min(11,Math.floor(pr*12));
          ctx.drawImage(img.worms,(c%20)*16,Math.floor(c/20)*16,16,16,p.x-16,p.y-24,32,32); } // 水花404-415
        else if (p.fx==="flameFx"||p.fx==="lavaFx") { const c=55+Math.min(3,Math.floor(pr*4)); // v25素材追查：原946-951為文字/動物混排，改真星芒55-58（裝飾）
          ctx.save(); ctx.translate(p.x,p.y); if(p.dir<0)ctx.scale(-1,1);
          ctx.drawImage(img.worms,(c%20)*16,Math.floor(c/20)*16,16,16,-8,-8,16,16); ctx.restore(); } // 火焰星芒55-58
        else if (p.fx==="sparkle") { const c=330+Math.min(8,Math.floor(pr*10)); // v26: 339空格尾幀不繪
          ctx.drawImage(img.worms,(c%20)*16,Math.floor(c/20)*16,16,16,p.x-12,p.y-12,24,24); } // 瞬移藍星330-338（339空格，v26）
        else if (p.fx==="stampFlash") { ctx.save(); ctx.globalAlpha=0.55*(1-pr);
          const ST={9:[128,545],21:[144,545],25:[168,545],41:[200,545],61:[256,573]}; // stamp_masks座標（0x29a94，v17分級）
          const sr=[9,21,25,41,61].reduce((a,b)=>Math.abs(b-p.size)<Math.abs(a-p.size)?b:a,21);
          ctx.drawImage(img.worms,ST[sr][0],ST[sr][1],sr,sr,p.x-sr/2,p.y-sr/2,sr,sr); ctx.restore(); } // 白圓stamp閃光依半徑分級
      }
      else if (p.boom && img.worms) { // v11-23 render boom守衛img.worms：原後段drawImage無守衛缺sheet炸render
        if((p.frame||0)===0) ctx.drawImage(img.worms,200,545,41,41,(p.ex??p.x)-4,(p.ey??p.y)-4,41,41); // v25素材追查：boom只取41圖章矩形，不掃香蕉列
        // 爆炸幀表0x5b9d6固定尺寸，半徑<45用+10組
        const fr=(p.frame||0)+(p.r<45?10:0);
        const fx=[0,0,32,32,80,80,80,80,80,32,0,0,0,32,32,32,32,32,0,0][fr]||0;
        const fw=[32,32,48,48,48,48,48,48,48,48,32,32,32,48,48,48,48,48,32,32][fr]||48;
        ctx.drawImage(img.worms,fx,545,fw,47,(p.ex??p.x)+(p.r<32?-12:0),p.ey??p.y,fw,47); // v26: 高47不掃RIGHT文字列746/747
        { const sc=681+Math.min(13,(p.frame||0)); ctx.drawImage(img.worms,(sc%20)*16,Math.floor(sc/20)*16,16,16,(p.ex??p.x)-8,(p.ey??p.y)-8,32,32); // 爆炸星芒681-694逐幀（v15）
          const rr=(p.r||24)*0.7, ph=(p.frame||0)*0.6; // 星芒環繞四點（v17素材粒子）
          for(let k=0;k<4;k++){ const a=ph+k*Math.PI/2;
            ctx.drawImage(img.worms,(sc%20)*16,Math.floor(sc/20)*16,16,16,(p.ex??p.x)+Math.cos(a)*rr-6,(p.ey??p.y)+Math.sin(a)*rr-6,12,12); } }
      }
      else if (p.typeB && img.worms) { // v11-23 typeB守衛img.worms；8x8冒煙sprite（0x29e37，A1-22）
        const ageF=clamp(Math.floor((p.ageTicks||0)/16),0,7);
        ctx.save(); ctx.globalAlpha=0.7; ctx.translate(p.x-4,p.y-4);
        if (p.vx<=0) { ctx.translate(8,0); ctx.scale(-1,1); }
        { const c=55+Math.min(3,ageF>>1); ctx.drawImage(img.worms,(c%20)*16,Math.floor(c/20)*16,16,16,0,0,8,8); } // v26: 原950-953混排英文/小羊，改星芒55-58
        ctx.restore();
      }
      else { ctx.fillStyle = p.color;
        if (p.debris && p.big && img.worms) ctx.drawImage(img.worms,256,353,7,8,p.x-5,p.y-7,7,8); // v28碎片大塊456 dest(x-5,y-7)（0x2b430/0x2b446），a2恆0不旋轉
        else if (p.debris && img.worms) ctx.drawImage(img.worms,128+(((p.spin||0)>>4)&7)*16,359,2,2,p.x-1,p.y-1,2,2); // v28小碎片2x2旋轉幀sx=128+((a2>>4)&7)*16,sy359（0x2b3f7）
        else if (p.debris) ctx.fillRect(p.x-1,p.y-1,2,2); else if (p.pixel) ctx.fillRect(p.x,p.y,1,1);
        else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2); ctx.fill(); } }
    }
    ctx.font = `bold 13px ${FONT_STACK}`; ctx.textAlign = "center";
    for (const f of floaters)
      if (!drawFont1(f.text, f.x, f.y-12, 1.5)) { ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y); }
    if (weapon === "girder" && phase === "aim" && (mouse.wx!==undefined || mouseTarget)) { const _gx=mouse.wx!==undefined?mouse.wx:mouseTarget.x, _gy=mouse.wy!==undefined?mouse.wy:mouseTarget.y; // v30鋼樑預覽預設目標處也顯示 // v26 x=0預覽 // 鋼樑bitmap預覽（sheet底部）
      ctx.save(); ctx.translate(_gx, _gy); ctx.rotate(girderStep*45*Math.PI/180);
      const _gov=girderOverlap(_gx,_gy,girderStep*45); ctx.globalAlpha=_gov>0?0.45:0.75+Math.sin(gameTime*6)*0.15; // v26 overlap只算一次
      // 鋼樑bitmap：水平920-926/斜向940-947依角度選（sheet底部）
      const _gang=((girderStep*45)%180+180)%180;
      const gsrc = _gang===90?[0,736,9,32]:(_gang===45||_gang===135)?[16,744,32,24]:[16,736,96,32]; // v27預覽依角度取原版表0x5ea2c矩形，與bitmap/放置一致
      if (img.worms) ctx.drawImage(img.worms,gsrc[0],gsrc[1],gsrc[2],gsrc[3],-16,-4,32,8); // v11-23 鋼樑預覽守衛img.worms
      ctx.strokeStyle = _gov>0?"#ff5a4e":"#ffd75e";
      ctx.strokeRect(-16,-4.5,32,9);
      if (_gov===0 && Math.floor(gameTime*4)%2===0)
        if (img.worms) for (const ex2 of [-16,16]) ctx.drawImage(img.worms,(57%20)*16,Math.floor(57/20)*16,16,16,ex2-8,-8,16,16); // v11-23 端點星芒守衛；鋼樑可放端點星芒57
      ctx.restore();
    }
    if (replayPlay) { // 重播閃爍標示（0x132d0）＋幀投射物
      if (Math.floor(replayFlash*4)%2===0) {
        ctx.font=`bold 14px ${FONT_STACK}`; ctx.textAlign="left"; ctx.fillStyle="#ffd75e";
        ctx.fillText("重播", camX+10, camY+22); }
      for (const pt of (img.worms ? (replayPlay.proj||[]) : [])) { // v12-24 重播投射物render守衛img.worms
        if (["grenade","cluster"].includes(pt.type))
          ctx.drawImage(img.worms,240,310,6,6,pt.x,pt.y-3,6,6);
        else if (["clusterlet","bananalet","airbomb"].includes(pt.type))
          ctx.drawImage(img.worms,128+(Math.floor((pt.spin||0)/16)%8)*16,354,3,3,pt.x-5,pt.y-4,3,3); // 重播小彈旋轉幀（v17）
        else if (pt.type==="banana")
          ctx.drawImage(img.worms,128+(Math.floor((pt.spin||0)/16)%8)*16,592,16,16,pt.x-8,pt.y-8,16,16); // 重播香蕉748-755（v25素材追查：src y592）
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
      const ds=String(Math.max(0,Math.ceil(turnTime))); let dx=camX+viewW()/2-ds.length*8; // v30倒數大數字以可視寬定位，zoom2x不偏出畫面
      for(const ch of ds){ ctx.drawImage(img.worms,240+Number(ch)*8,0,8,16,dx,camY+8,16,32); dx+=16; } }
    if (mode==="over" && lastWinner>=0 && img.worms) for (const w of worms) if (w.alive&&w.team===lastWinner)
      ctx.drawImage(img.worms,(877%20)*16,Math.floor(877/20)*16,16,16,w.x-8,w.y-52+Math.sin(gameTime*4)*2,16,16); // 勝隊獎牌877（v15接）
    if (mode==="over" && bestShot.team>=0 && img.worms) { const bw=worms.find(w=>w.alive&&w.team===bestShot.team&&w.roster===bestShot.roster)||worms.find(w=>w.alive&&w.team===bestShot.team); // v12-22 獎牌給射手本人（roster），非同隊首蟲
      if (bw) ctx.drawImage(img.worms,(878%20)*16,Math.floor(878/20)*16,16,16,bw.x+10,bw.y-52,12,12); } // 最佳一擊小獎牌878（v15接）
    if (pPaused) { // v21清理：暫停只顯示中文標示，不疊WLOGO大圖
      ctx.font=`bold 20px ${FONT_STACK}`; ctx.textAlign="center"; ctx.fillStyle="#ffd75e";
      ctx.fillText("暫停中",camX+viewW()/2,camY+viewH()/2); } // v30暫停文字以可視範圍定位 // 英文PAUSED圖不接、全中文（v14定案）
    if (attract) { ctx.font=`bold 14px ${FONT_STACK}`; ctx.textAlign="right"; ctx.fillStyle="#ffd75e";
      ctx.fillText("展示模式",camX+viewW()-10,camY+22); } // v30展示文字以可視寬定位 // 英文DEMO圖不接、全中文（v14定案）
    // v21清理：產生地形提示由載入畫面負責，戰鬥畫面不殘留文字
    if ((needTarget || weapon==="homing") && (mouseTarget || mouse.wx!==undefined) && img.worms) { const _mx=mouseTarget?mouseTarget.x:mouse.wx, _my=mouseTarget?mouseTarget.y:mouse.wy; // v11-23 目標標記守衛img.worms；v30標記畫在預設目標處
      const mk = weapon==="homing"?716:weapon==="airstrike"?696:697; // 標記分色：追蹤橘716/空襲藍696/鋼樑瞬移綠697（v15）
      const dg = weapon==="homing"?898:weapon==="airstrike"?897:899; // 斜箭頭898紅/897藍/899橘（v15接）
      { const ms=16+Math.sin(gameTime*6)*3; ctx.drawImage(img.worms,(mk%20)*16,Math.floor(mk/20)*16,16,16,_mx-ms/2,_my-ms/2+Math.sin(gameTime*6)*2,ms,ms); } // 目標標記脈動縮放（v17）
      ctx.drawImage(img.worms,(dg%20)*16,Math.floor(dg/20)*16,16,16,_mx+6,_my-22,16,16); }
    // v24：武器圖示/名稱只由 HUD 顯示，canvas 不重複疊；只留選目標提示與引信
    { if (mode==="battle") {
        ctx.font=`bold 11px ${FONT_STACK}`; ctx.textAlign="left";
        if (needTarget) { ctx.fillStyle="#ffd75e"; ctx.fillText(mouseTarget?"已預設目標，可直接開火或點選改位置":"請選擇目標",camX+8,camY+20); } // v29原版預設相機中心（0x18bd9等），文案對齊可直接開火
        if (["grenade","cluster","banana"].includes(weapon)) { ctx.fillStyle="#fff"; ctx.fillText("引信 "+fuse+" 秒",camX+8,camY+36); }
      }
      if (mode==="battle" && Math.abs(windDisp)>=8) for(let i=0;i<3;i++){ const wx=camX+((gameTime*60*(windDisp>0?1:-1)+i*220)%(vw+40)+vw+40)%(vw+40)-20; ctx.fillStyle="rgba(255,255,255,0.35)"; ctx.fillRect(wx,camY+40+i*26,14,1); } // 強風風線裝飾（v18）
      // v21清理：KODATA/SCORBDAT不疊戰鬥畫面（能量/風力/蓄力由HUD顯示；KODATA保留選隊與結算）
    }
    if (mode==="battle" && img.worms) ctx.drawImage(img.worms,288,561,20,7,camX+88/zoom,camY+viewH()-14/zoom,40/zoom,14/zoom); // v28格719螢幕固定綠丘圖（0x10b5f視口(44,161)20x7，戰鬥每幀無條件）
    ctx.restore();
  }
  let stepAcc = 0;
  function loop(ts) {
    requestAnimationFrame(loop); // 先排下一幀：update/render例外不凍結整個流程（v10卡住）
    const rawDt = lastTs ? (ts - lastTs) / 1000 : 0.016;
    lastTs = ts;
    // v25 B36固定步進accumulator補幀、上限10步防spiral；v17步長DT=1/TICK_HZ（原版50.078Hz）
    stepAcc += clamp(Number.isFinite(rawDt) ? rawDt : 0.016, 0, 0.25);
    let steps = 0;
    while (stepAcc >= DT && steps < 10) { update(DT); stepAcc -= DT; steps++; }
    if (steps >= 10) stepAcc = 0;
    render();
  }

  let _hudKey="";
  function pushHud() {
    if (!hooks.onHud || mode !== "battle" || !teams.length || !ammo[turnTeam]) return;
    const _k=[phase,weapon,Math.ceil(turnTime),Math.ceil(matchTime),Math.round(windDisp),charging?Math.round(power*50):0,shotsLeft,needTarget,fuse,bounceHigh,turnTeam,active?Math.round(active.hp):0,Object.values(ammo[turnTeam]).map(v=>v===Infinity?"inf":v).join(","),!!mouseTarget,worms.map(w=>w.alive?Math.round(w.dispHp||w.hp):0).join(","),wind,surrendered.join(","),active?active.aimStep:0,Math.ceil(retreatTimer),active?active.name:"",roundWins.join(","),roundNum,Math.floor(elapsedTicks/16)%2,teams.map(t=>t.name+"/"+t.color).join(","),suddenActive,mouseTarget?Math.round(mouseTarget.x)+","+Math.round(mouseTarget.y):""].join("|"); // v12-23 HUD快取鍵補隊名/顏色/suddenActive/mouseTarget // v8閃爍相位入鍵，閒置閃爍照更新 // v33HUD鍵含各蟲血量分佈/風力目標/投降狀態，不滯留
    if (_k===_hudKey) return; _hudKey=_k; // v28 HUD資料未變不重組DOM
    try { hooks.onHud({
      turnText: active ? STR.turnOf(teams[active.team].name, active.name) : "",
      teams: teams.map((t,i) => ({name:t.name, color:t.color,
        hp: surrendered[i]?0:aliveWorms(i).reduce((s,w)=>s+Math.round(w.dispHp!==undefined?w.dispHp:Math.max(0,w.hp-(w.pending||0))),0), max: (teams[i].energy||100)*Math.max(1,worms.filter(w=>w.team===i).length), // v11-6 HUD血量上限=energy*實際蟲數，原固定*4使缺蟲隊能量條永遠不滿
        alive: aliveWorms(i).length})),
      wind: Math.round(windDisp), windTarget: wind, weapon, weaponZh: (WEAPONS.find(w=>w.impl===weapon)||{}).zh || ({ninja:"忍者繩",bungee:"高空彈跳繩"}[weapon]) || weapon,
      ammo: ammo[turnTeam][weapon], fuse, shotsLeft, needTarget, hasTarget: !!mouseTarget, // v30 HUD文案依預設目標分流
      turnTime: Math.ceil(turnTime), matchTime: Math.min(MATCH_SEC, Math.ceil(matchTime)), // v31顯示不超過10分鐘（寬限不外顯）
      charging, power, phase, retreatTimer, bounceHigh, aiEnabled, roundWins:[...roundWins], roundNum, options:{...options}, tick:Math.floor(elapsedTicks), // v12-14 HUD options/roundWins回拷貝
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
  function skipIntroSync() { if (!introMusicDone) { introTimer=0; remapTimer=0; // v29跳intro同步清remap灰階不殘留11秒
      for (const e of entities) if (e.type==="mine"&&e.preset) e.armT=0; } }
  function doJump() { if (mode!=="battle"||attract||replayPlay||replayKeyLock||isAI(turnTeam)||paused||pPaused||turnGrace>0||window.__wormsWeaponPanelOpen||window.__wormsModalOpen) return; // v11-29 doJump面板/modal守衛：原面板開啟觸控跳躍仍生效；v29暫停/intro閘門
    skipIntroSync();
    if (active && ropeOf(active)) { if (phase!=="aim" || turnTime<=0 || active.tumble) return; detachRope(true); return; } // v34死亡自爆中仍可跳躍脫離繩索 // v30繩上脫離比照phase/turnTime閘門
    if (entities.some(e=>e.type==="deathanim")) return; // v31死亡自爆鎖跳躍
    // 蹲伏0.4秒後起跳
    if (mode!=="battle" || attract || replayPlay || (isAI(turnTeam)&&!aiMoving) || (phase!=="aim"&&phase!=="retreat") || !active || !active.grounded || charging
        || active.tumble || active.stateAnim || (needTarget&&!mouseTarget) || turnTime<=0 || active.vy!==0 || !solid(active.x,active.y+1)) return; // v34已有預設目標可跳躍，與移動/瞄準一致 // 跳躍閘門（0x1a7f2，v16）
    if (active.crouch>0) return;
    active.crouch = 0.4;
  }
  function pressFire() {
    if (mode !== "battle" || matchEnding || paused || pPaused || replayPlay || replayKeyLock || attract || isAI(turnTeam) || !active || uiBlocked()) return; // v12-7 pressFire面板/modal統一攔截；v13重播鎖定不開火
    if (phase === "drilling") { if (!drillEntity || drillEntity.dead) { phase="busy"; busyTimer=0; } else fire(1); return; } // v34死亡自爆中仍可停鑽頭 // 鑽頭再按停止，實體已失必離開drilling（v10）
    if (phase === "aim" && ropeOf(active)) { detachRope(false); return; } // v34死亡自爆中仍可脫離繩索逃生 // 繩上按發射脫離（v22）
    if (turnGrace>0 || entities.some(e=>e.type==="deathanim")) return; // v31寬限/deathanim鎖開火
    skipIntroSync(); // v29跳過intro同步武裝地雷+清remap
    if (phase !== "aim") return;
    if (turnTime<=2/TICK_HZ) return; // 開火前置計時>2tick（0x1a500，v16）
    if (active && (active.tumble || active.stateAnim || active.crouch>0)) return; // v33蹲伏跳躍中不開火，避免跳起後放開誤射
    if (active && Math.abs(active.vy)>=unitToPx(256)) return; // 開火|vy|<256單位（0x1a48c，A2-22）
    const rule = ruleOf(weapon);
    if (!rule || !active.alive) return;
    if (needTarget && !mouseTarget && !(weapon==="girder" && mouse.wx!==undefined && Number.isFinite(mouse.wx))) { banner(STR.pickTarget); return; } // v34鋼樑預覽位置可空白放置
    if (rule.charge) { charging = true; power = 0; chargeTicks=0; chargeVoiceDone=false; pushHud(); }
    else fire(1);
  }
  function releaseFire() { // power==16放開不發射（0x1a6b8，A3-13）
    if (!charging || isAI(turnTeam) || attract || replayPlay) return; // v29玩家放鍵/失焦不取消AI蓄力
    charging = false;
    if (mode === "battle" && !paused && !pPaused && !replayPlay && !attract && !isAI(turnTeam) && !uiBlocked() // v12-7 releaseFire面板/modal攔截
        && !entities.some(e=>e.type==="deathanim") // v34蓄力中死亡自爆未結算放開不開火，比照pressFire鎖定
        && active && active.alive && chargeTicks>=1) fire(power); // 暫停/重播/AI放開不誤射（v10）
    power = 0; pushHud();
  }
  function pickAt(clientX, clientY) {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return false;
    toWorld({clientX, clientY});
    if (!Number.isFinite(mouse.wx) || !Number.isFinite(mouse.wy)) return false; // NaN目標不入mouseTarget（v10）
    if (mode !== "battle" || matchEnding || phase !== "aim" || isAI(turnTeam) || replayPlay || replayKeyLock || charging || paused || pPaused || attract || turnGrace>0 || uiBlocked() || entities.some(e=>e.type==="deathanim")) return false; // v12-1 pickAt面板/modal守衛；v33結算中不點選
    if (active && (active.tumble || active.stateAnim || active.crouch>0 || Math.abs(active.vy)>=unitToPx(256) || turnTime<=2/TICK_HZ)) return false; // v33蹲伏跳躍中不點選放置
    skipIntroSync();
    if (needTarget || ["airstrike","teleport","homing","girder"].includes(weapon)) {
      mouseTarget = {x: clamp(Math.trunc(mouse.wx*4)/4,weapon==="girder"?16:0,weapon==="girder"?944:949), y: clamp(Math.trunc(mouse.wy*4)/4, weapon==="girder"?42:8,weapon==="teleport"?374:376)}; // v11-18 teleport pickAt y夾374（ty=y+2<=376）：原376使落點ty378入水判非法；v30鋼樑目標x夾16-944
      needTarget = false;
      if (weapon==="girder") { girderStep=(girderStep+1)%8; banner("鋼樑：左鍵旋轉，右鍵開武器圖示列，空白鍵放置"); } // v11-28 鋼樑說明左鍵旋轉/右鍵開列/空白放置（0x2b884）
      else if (["airstrike","teleport"].includes(weapon)) fire(1);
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
      mouse.x = anchor.fx * viewW(); mouse.y = anchor.fy * viewH(); // v33縮放後滑鼠視野座標同步，世界座標刷新不跳位
    } else {
      camTargetX = clampCamX(camTargetX); camTargetY = clampCamY(camTargetY);
    }
  }

  let initDone=false;
  function init(canvasEl, hk) {
    if (initDone && canvasEl!==canvas) return false; // v11-35 init換canvas拒絕：原換canvas但listener仍綁舊canvas，輸入/繪製分裂
    canvas = canvasEl; ctx = canvas.getContext("2d"); hooks = hk || {};
    if (initDone) { resizeCanvas(); return true; } // 重複init不疊listener（v10）
    initDone=true;
    const resize = () => resizeCanvas(); // v24 B18：DPR上限2，高解析不模糊
    function resizeCanvas() { const dpr=Math.min(2,window.devicePixelRatio||1);
      canvas.width=Math.round(innerWidth*dpr); canvas.height=Math.round(innerHeight*dpr);
      const _asp = innerWidth / Math.max(1,innerHeight);
      if (_asp < 1) { // v14直式適配：視野寬380、視野高依比例上限700，舞台佔滿畫面高，上下延伸為天空/底列色，控制甲板疊延伸區
        baseViewW = 380; baseViewH = clamp(baseViewW / _asp, VIEW_H, 860);
      } else { baseViewH = VIEW_H; baseViewW = clamp(VIEW_H * _asp, 480, WORLD_W); }
      camTargetX=clampCamX(camTargetX); camX=clampCamX(camX);
      camTargetY=clampCamY(camTargetY); camY=clampCamY(camY); }
    addEventListener("resize", resize); resize();
    addEventListener("keydown", e => {
      // 文字輸入框才忽略；range/checkbox 焦點時方向鍵仍要能瞄準（v9使用者回報）
      const t=e.target;
      if (t && t.tagName === "INPUT" && ["text","search","password","email","number","tel","url"].includes(t.type)) return;
      if (mode==="battle" && (replayPlay || replayKeyLock)) { // v13重播中/播畢鍵盤全丟棄（0x15250：狀態>=3不記錄方向/空白/Esc/P等），不帶入下一回合
        if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space","Enter","Escape","KeyP","KeyM","KeyC","Delete","Equal","Minus","NumpadAdd","NumpadSubtract","Numpad2","Numpad8"].includes(e.code) || /^F([1-9]|1[01])$/.test(e.code) || /^Digit[1-5]$/.test(e.code)) e.preventDefault();
        return; }
      if (mode==="battle" && uiBlocked()) return; // v12-7 面板/modal統一攔截戰鬥輸入，含P/M/Delete/C/Escape（關閉/導覽交UI層listener）
      if ((paused||pPaused||window.__wormsWeaponPanelOpen||window.__wormsModalOpen) && t && ["BUTTON","INPUT","SELECT"].includes(t.tagName)) return; // v8結算/統計/暫停modal鍵盤原生操作不被擋
      if (window.__wormsModalOpen && ["Space","Enter","ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.code)) return; // v8 modal開啟方向鍵/確認鍵交ui導覽
      if (mode==="battle" && e.code==="Enter" && t && (t.id==="btnWeapons"||t.id==="btnMenu")) return; // v8 HUD武器/選單鈕Enter原生啟用，空白仍開火
      if (window.__wormsWeaponPanelOpen && ["Space","Enter","ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.code)) return; // v31面板開啟不開火/移動
      if (window.__wormsWeaponPanelOpen && (/^F([1-9]|1[01])$/.test(e.code) || /^Digit[1-5]$/.test(e.code) || ["Equal","Minus","NumpadAdd","NumpadSubtract"].includes(e.code))) return; // v34面板開啟F鍵/引信鍵不繞過面板切武器
      if (mode==="battle" && t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "BUTTON")
          && ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space","Enter"].includes(e.code)) t.blur(); // C51滑桿blur只限battle、C07
      if (mode==="battle" && (e.code==="Enter"||e.code==="Space")) e.preventDefault(); // C07雙重觸發
      if (mode==="battle" && /^F([1-9]|1[01])$/.test(e.code)) e.preventDefault(); // v28選單放行F5重新整理/F1說明，戰鬥才擋
      keys[e.code+"Phys"] = true; keys[e.code] = true; // v24 B34
      if (e.code==="ArrowUp") keys.ArrowUpPhys=true;
      if (e.code==="ArrowDown") keys.ArrowDownPhys=true;
      keys.ArrowUp = !!(keys.ArrowUpPhys || keys.Numpad8 || keysTouch.ArrowUp); // C06/v24 B34
      keys.ArrowDown = !!(keys.ArrowDownPhys || keys.Numpad2 || keysTouch.ArrowDown);
      if (mode==="battle" && ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"].includes(e.code)) e.preventDefault(); // v28選單方向鍵/空白可操作表單控件
      AudioSys.ensure();
      if (attract && mode==="battle" && ["Space","Enter","Escape"].includes(e.code) && !e.repeat) { // v26 attract退出Space/Enter/Esc(0x2375d)
        if (hooks.onAttractExit) hooks.onAttractExit(); else document.dispatchEvent(new CustomEvent("worms-attract-exit")); return; }
      if (e.code === "Escape" && mode === "battle" && !attract && !replayPlay && hooks.onPause) { hooks.onPause(); return; }
      if (mode !== "battle" || !active) return;
      if (introTimer>0 && /^(Arrow|Space|Enter|F\d)/.test(e.code)) skipIntroSync(); // v29按鍵跳intro同步清理
      if (e.code === "KeyP" && !e.repeat && pCooldown<=0 && !attract && !replayPlay) { // P暫停（0x131fe）
        if (paused) return; // 與Esc互斥
        pPaused=!pPaused; pCooldown=12/TICK_HZ; if (AudioSys.setPaused) AudioSys.setPaused(pPaused);
        banner(pPaused ? "暫停中…" : `蟲蟲：${active.name}　地形：${theme==="hell"?"地獄":theme==="mars"?"火星":"雪地"}`); return; }
      if (paused || pPaused) return;
      if (e.code === "KeyM" && !e.repeat && !attract && !replayPlay) { zoomTarget = zoomTarget>1 ? 1 : 2; return; } // v30 attract/重播期間M不縮放 // M縮放1x/2x
      if (e.code === "Delete" && !e.repeat && delCooldown<=0 && !attract && !replayPlay) { // v30 attract/重播期間Delete不切名牌 // DEL三段（0x1a1b1）
        nameMode=(nameMode+1)%3; nameModeTeam=turnTeam; delCooldown=12/TICK_HZ; return; } // 無banner、己隊固定
      if (phase === "retreat" && e.code === "Enter" && !e.repeat) { doJump(); return; } // v24 B20：撤退鍵盤可跳躍（與觸控一致）
      if (e.code === "KeyC" && !attract && !replayPlay) { centerCamOn(active.x, active.y); return; } // v30 C置中busy/retreat也有效
      if (phase !== "aim" && phase !== "drilling") return;
      if (e.code === "Enter" && !e.repeat) doJump();
      if (e.code === "Space" && !e.repeat && !replayPlay && !isAI(turnTeam)) pressFire();
      const fuseBanner=()=>banner(`${weapon==="cluster"?"集束炸彈":weapon==="banana"?"香蕉炸彈":"手榴彈"}引信 ${fuse} 秒，彈跳${bounceHigh?"高":"低"}`);
      const fuseKeyOk=!e.repeat && !charging && !matchEnding && turnGrace<=0 && !uiBlocked() && !(active&&(active.tumble||active.stateAnim)) && !entities.some(e2=>e2.type==="deathanim") && ["grenade","cluster","banana"].includes(weapon) && !isAI(turnTeam); // v12-16 鍵盤引信/彈跳翻滾/stateAnim鎖
      if (/^Digit[1-5]$/.test(e.code) && fuseKeyOk) { fuse = +e.code.slice(5); fuseBanner(); pushHud(); }
      if ((e.code === "Equal" || e.code === "NumpadAdd") && fuseKeyOk) { bounceHigh=true;
        banner("彈跳：高"); pushHud(); }
      if ((e.code === "Minus" || e.code === "NumpadSubtract") && fuseKeyOk) { bounceHigh=false;
        banner("彈跳：低"); pushHud(); }
      // F1-F11 武器快捷鍵（README，連按切換同組）
      const FKEYS = {F1:["bazooka","homing"],F2:["grenade","cluster","banana"],F3:["shotgun","uzi","minigun"],
        F4:["firepunch","dragonball"],F5:["dynamite","mine","sheep"],F6:["airstrike","teleport"],
        F7:["blowtorch","drill"],F8:["ninja","bungee"],F9:["girder","skip"],F10:["kamikaze","surrender"],F11:["prod"]}; // F8原stub（0x193bd），v22追加忍者繩/蹦極入口
      if (FKEYS[e.code] && mode==="battle" && phase==="aim" && !attract && !isAI(turnTeam) && !e.repeat && !matchEnding && turnGrace<=0 && !entities.some(e2=>e2.type==="deathanim")) { e.preventDefault(); // v33F鍵比照開火鎖定，鎖定期間不推進循環
        const grp=FKEYS[e.code].filter(id=>ammo[turnTeam][id]>0)
          .filter(id=>!(id==="cluster"&&ammo[turnTeam].banana>0)&&!(id==="uzi"&&ammo[turnTeam].minigun>0)&&!(id==="mine"&&ammo[turnTeam].sheep>0)); // v25：F鍵與面板替代槽一致
        if (grp.length) { const _nextToggle=lastFKey===e.code?fToggle+1:0; // v34切武器失敗（蓄力/繩上/霰彈第二槍）不推進F鍵循環
          if (Game_setWeapon(grp[_nextToggle%grp.length], true)) { lastFKey=e.code; fToggle=_nextToggle; } } }
    });
    addEventListener("blur", () => { keys={}; keysTouch={}; if (charging && !isAI(turnTeam)) { charging=false; power=0; } }); // v29失焦只清真人蓄力不取消AI
    document.addEventListener("visibilitychange", () => { if (document.hidden) { keys={}; keysTouch={}; if (charging && !isAI(turnTeam)) { charging=false; power=0; } } }); // v29同上
    addEventListener("keyup", e => {
      keys[e.code+"Phys"] = false; keys[e.code] = !!keysTouch[e.code]; // v24 B34：觸控仍按住不清除
      if (e.code==="ArrowUp") keys.ArrowUpPhys=false;
      if (e.code==="ArrowDown") keys.ArrowDownPhys=false;
      keys.ArrowUp = !!(keys.ArrowUpPhys || keys.Numpad8 || keysTouch.ArrowUp); // C06
      keys.ArrowDown = !!(keys.ArrowDownPhys || keys.Numpad2 || keysTouch.ArrowDown);
      if (e.code === "Space" && charging) releaseFire(); // v25：非蓄力放開空白不誤射
    });
    canvas.addEventListener("mousemove", e => {
      const dx=lastMouseX===null?0:e.clientX-lastMouseX, dy=lastMouseY===null?0:e.clientY-lastMouseY; // v11-17 首次/重入不暴衝
      lastMouseX=e.clientX; lastMouseY=e.clientY;
      if ((Math.abs(dx)>8||Math.abs(dy)>8) && !attract && !replayPlay && !uiBlocked()) mousePauseCam=2; // v12-8 mousemove鏡頭排除attract/面板/modal
      toWorld(e);
      edgeScroll={x:0,y:0}; // 原版無一般邊緣捲動（0x147b5，v16）
      if (mode==="battle" && !replayPlay && !attract && !uiBlocked() && (dx||dy)) { // v12-8 mousemove平移排除attract/面板/modal；v10 DOS位移增量平移（0x16970），瀏覽器倍率明標
        const r=canvas.getBoundingClientRect();
        const sc=Math.min(r.width/viewW(), r.height/viewH())||1;
        camTargetX=clampCamX(camTargetX + (dx/sc)*8);
        camTargetY=clampCamY(camTargetY + (dy/sc)*8); }
    });
    canvas.addEventListener("mouseleave", () => { edgeScroll={x:0,y:0}; lastMouseX=null; lastMouseY=null; }); // v11-17 mouseleave清lastMouse，重入不暴衝；滑鼠離開不殘留邊緣捲動（v10）
    let suppressClickUntil = 0;
    canvas.addEventListener("click", e => {
      AudioSys.ensure();
      if (performance.now() < suppressClickUntil) return; // 剛拖曳鏡頭，不當點選
      pickAt(e.clientX, e.clientY);
    });
    /* 鏡頭：單指/滑鼠拖曳平移、雙指捏合縮放（Pointer Events，觸控與滑鼠共用） */
    const pointers = new Map();
    let dragMoved = 0, pinchDist = 0, pinchSession = false; // v25 B35捏合session
    const screenScale = () => {
      const r = canvas.getBoundingClientRect();
      return Math.min(r.width/viewW(), r.height/viewH());
    };
    canvas.addEventListener("pointerdown", e => {
      if (e.pointerType==="mouse" && e.button!==0) return; // v28右/中鍵不拖曳鏡頭（右鍵開面板）
      AudioSys.ensure();
      pointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
      dragMoved = 0; if (pointers.size>2) pinchDist=0; // v26三指重算捏合
      if (pointers.size === 2) {
        const [a,b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x-b.x, a.y-b.y); pinchSession = true;
      }
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });
    canvas.addEventListener("pointermove", e => {
      toWorld(e); // 目標十字跟隨手指/滑鼠
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
      if (mode !== "battle" || attract || replayPlay || uiBlocked()) return; // v12-7/8 觸控拖曳/捏合排除面板/modal
      if (pointers.size === 2) {
        const [a,b] = [...pointers.values()];
        const d = Math.hypot(a.x-b.x, a.y-b.y);
        if (pinchDist > 0 && d > 0) setZoom(zoom * d / pinchDist, (a.x+b.x)/2, (a.y+b.y)/2);
        pinchDist = d; dragMoved = 99;
      } else if (pointers.size === 1 && !pinchSession) { // v25 B35：捏合放開一指不恢復單指拖曳
        dragMoved += Math.abs(dx) + Math.abs(dy);
        if (dragMoved > 9 && e.pointerType==="touch") { mousePauseCam=2; window.__wormsTouchDragUntil=performance.now()+600; // v9桌機照DOS滑鼠移動看地形不拖曳，觸控拖曳為映射保留
          const sc = screenScale();
          camTargetX = clampCamX(camTargetX - dx/sc);
          camTargetY = clampCamY(camTargetY - dy/sc);
          camX = camTargetX; camY = camTargetY;
        }
      }
    });
    const endPointer = e => {
      if (dragMoved > 9) suppressClickUntil = performance.now() + 80; // v26只抑制拖曳同次click
      pointers.delete(e.pointerId);
      if (pointers.size === 2) { const [a,b]=[...pointers.values()]; pinchDist=Math.hypot(a.x-b.x,a.y-b.y); } // v26回兩指重算
      if (pointers.size < 2) pinchDist = 0;
      if (pointers.size === 0) pinchSession = false; // v25 B35：全指放開才結束捏合session
    };
    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", endPointer);
    canvas.addEventListener("lostpointercapture", endPointer); // v25 B35：補清理殘留pointer
    canvas.addEventListener("wheel", e => {
      if (mode !== "battle" || attract || replayPlay || uiBlocked()) return; // v12-7/8 滾輪排除面板/modal
      e.preventDefault();
      const _f=e.deltaMode===1?3:e.deltaMode===2?10:1; setZoom(zoom * Math.pow(e.deltaY<0?1.12:1/1.12,_f), e.clientX, e.clientY); // v28滾輪deltaMode正規化
    }, {passive:false});
    canvas.addEventListener("contextmenu", e => {
      e.preventDefault();
      if (performance.now() < (window.__wormsTouchDragUntil||0)) return; // v8觸控拖鏡頭長按不誤開武器面板
      // v10鋼樑右鍵不反向旋轉、改開武器圖示列：EXE 0x2b884僅左鍵inc旋轉（README稱滑鼠按鈕旋轉與EXE不符，以EXE為準）；右鍵開圖示列（README）
      if (mode === "battle" && !attract && !replayPlay && hooks.onWeaponPanel) hooks.onWeaponPanel(); // v11-26 右鍵排除attract/replay
    });
    if (!started) { started = true; requestAnimationFrame(loop); }
  }

  function Game_setWeapon(id, fromF=false) {
    if (charging || paused || pPaused || mode!=="battle" || matchEnding || turnGrace>0 || (typeof window!=="undefined" && window.__wormsModalOpen) || entities.some(e=>e.type==="deathanim")) return false; // v24.2 武器面板開啟正是選武器時機，不可比照 modal 攔截（舊 uiBlocked 含面板使手機/滑鼠點格永遠切不了）；F鍵面板開啟仍由 keydown 閘門擋；v12-16 見下翻滾鎖
    if (active && (active.tumble || active.stateAnim)) return false; // v12-16 翻滾/stateAnim鎖切武器
    if (active && ropeOf(active)) { banner("繩索上不可切換武器，空白脫離"); return false; } // v28繩上鎖武器切換
    if (uziFiring||miniFiring || attract || replayPlay || isAI(turnTeam)) return false;
    if (!(phase === "aim" && ammo[turnTeam] && ammo[turnTeam][id] > 0)) return false;
    skipIntroSync();
    if (shotsLeft > 0 && id !== "shotgun") { banner("霰彈槍還有一槍！"); return false; }
    if (phase === "aim" && ammo[turnTeam] && ammo[turnTeam][id] > 0 && (WEAPON_RULES[id]||FALLBACK_RULES[id]||id==="skip"||id==="surrender")) { // v25未知武器id防護
      const _sameWeapon=weapon===id, _keepTarget=_sameWeapon && mouseTarget; // v34重選同一武器不重置鋼樑角度/已選目標
      weapon = id; currentMaxDmg=MAXDMG[id]||50; selectTimer = 0; if (!fromF) { lastFKey=null; fToggle=0; } if (active) { active.aimTick=0; active._gCool=0; } // v34切武器清共用冷卻，噴火器/鋼樑不互相延遲 // v27面板選武器重置F鍵toggle // C04 // 原版無選武器延遲（0x19a00整數冷卻，v9 A3-01）
      if (id==="girder" && !_sameWeapon) girderStep = 4;
      if (id==="blowtorch" && active && !_sameWeapon) active.aimStep=0; // v10重選同一噴火器不歸零瞄準（比照鋼樑重選保留）；新選才歸零（0x18b98/0x18bb6）
      if (!_keepTarget) { needTarget = false; mouseTarget = null; } // v24 B33：切武器不沿用舊目標
      if (!_keepTarget && ["airstrike","teleport","girder","homing"].includes(id)) { needTarget=true;
        mouseTarget={x:clamp(camX+viewW()/2,id==="girder"?16:0,id==="girder"?944:949), y:clamp(camY+viewH()/2-(["airstrike","teleport"].includes(id)?4:0),id==="girder"?42:8,id==="teleport"?374:376)}; } // v30預設目標依武器合法範圍夾制，低鏡頭也可直接開火原版預設目標=相機中心可直接開火（0x18bd9/0x18d3a/0x18de8/0x18e35，瞬移空襲y-4）
      pushHud(); return true; }
    return false;
  }
  return {
    init, loadAssets, start, pushHud,
    setPaused(v) { paused = !!v; if (!paused) pPaused=false; if (AudioSys.setPaused) AudioSys.setPaused(paused||pPaused); }, setPPaused(v) { pPaused=!!v; if (pPaused) paused=false; if (AudioSys.setPaused) AudioSys.setPaused(paused||pPaused); }, // v31暫停凍結音樂 // v27單一暫停狀態不雙開
    get paused() { return paused||pPaused; }, // v29 UI查得到P暫停
    setAI(v) { aiEnabled = !!v; },
    setAttract(v) { const _next=!!v;
      if (attract && !_next) { roundWins=roundWins.map(()=>0); roundNum=1; matchAgg=null; elapsedTicks=0; } // v11-37 attract轉正常重置勝場統計：原展示局勝場/統計帶入正式比賽
      attract = _next; },
    get attract() { return attract; },
    setOptions(o) { if (!o || typeof o!=="object") return;
      for (const k of ["moveTime","roundsToWin","placing","maxMines","roundTimeDisp","suddenDeath","tracking","banzai","replay"])
        if (k in o) options[k]=o[k]; // v29 cheat不先覆寫，交applyCheat備份判斷（原順序繞過備份可刷彈藥）
      options.placing=["random","teams"].includes(options.placing)?options.placing:"random";
      for (const k of ["roundTimeDisp","suddenDeath","tracking","banzai","replay"]) options[k]=!!options[k];
      if ("cheat" in o) { if (mode==="battle" && !attract) applyCheat(!!o.cheat,false); else options.cheat=!!o.cheat; } // v27戰鬥中切換即時套用
      if (!Number.isFinite(options.moveTime) || options.moveTime<=0) options.moveTime=60;
      if (!Number.isFinite(options.roundsToWin) || options.roundsToWin<1) options.roundsToWin=2;
      options.roundsToWin=Math.min(9,Math.round(options.roundsToWin));
      if (!Number.isFinite(options.maxMines) || options.maxMines<0) options.maxMines=8;
      options.maxMines=Math.min(24,Math.round(options.maxMines)); }, // 選項值域防NaN卡流程（v10）
    setLeagueMode(v) { leagueMode=!!v; }, get leagueMode() { return leagueMode; },
    setLeague(l) { const n=v=>Number.isFinite(+v)?clamp(Math.trunc(+v),0,999999):0; if (Array.isArray(l)&&l.length===2) league=l.map(x=>({P:n(x?.P),W:n(x?.W),F:n(x?.F),A:n(x?.A),D:n(x?.D)})); }, // v30聯賽值域夾非負有限整數，Infinity/負數不毒化存檔 // v28深消毒壞存檔不毒化
    get options() { return {...options}; }, // v12-14 options getter回拷貝
    confirmSuddenDeath() { suddenAskPending=false; if (mode!=="battle" || matchEnding || attract || suddenDeathUsed || replayPlay) { paused=false; pPaused=false; return; } // v11-36 確認清詢問旗標；v33選單/結算中不套用突然死亡
      paused=false; pPaused=false; requestSuddenDeath(); }, // v31延遲套用
    declineSuddenDeath() { suddenAskPending=false; if (mode!=="battle" || matchEnding || attract || replayPlay) return; paused=false; pPaused=false; interruptLongActions(); shotsLeft=0; matchEnding=true; phase="busy"; busyTimer=0; }, // v11-36 拒絕清詢問旗標
    manualSuddenDeath() { if (mode!=="battle" || matchEnding || suddenDeathUsed || attract || replayPlay || suddenAskPending) return false; // v11-36 詢問中不手動觸發；v33選單/結算中不觸發
      paused=false; pPaused=false; requestSuddenDeath(true); return true; }, // v11-38 手動不中斷shotsLeft/蓄力，僅延遲變1血
    drawRound() { if (mode!=="battle" || matchEnding || attract || replayPlay) return; drawForced=true; matchTime=0; interruptLongActions(); shotsLeft=0; matchEnding=true; phase="busy"; busyTimer=0; },
    get league() { return league.map(l=>({...l, pts:l.W*65536+l.A-l.D})); },
    clearLeagueStats() { league=[{P:0,W:0,F:0,A:0,D:0},{P:0,W:0,F:0,A:0,D:0}]; wormStats=[[],[]]; },
    get wormStats() { return wormStats.map(t=>(t||[]).map(x=>x?{...x}:x)); }, // v12-14 wormStats getter回深拷貝
    setWormStats(v) { const n=x=>Number.isFinite(+x)?clamp(Math.trunc(+x),0,999999):0; if (Array.isArray(v)&&v.length===2) wormStats=v.map(t=>Array.from({length:4},(_,i)=>{const x=Array.isArray(t)?t[i]:null; return {kills:n(x?.kills),deaths:n(x?.deaths),turns:n(x?.turns)};})); }, // v30蟲戰績值域夾制並補齊2x4，deaths不遺失 // v28深消毒
    get replaying() { return !!replayPlay; },
    get replayKeyLock() { return !!replayKeyLock; }, // v13重播播畢鎖定至回合重置（0x17b93），UI禁用武器/觸控但保留選單出口（適配）
    get suddenUsed() { return suddenDeathUsed; }, // v29 UI預先禁用突然死亡按鈕
    get aiTurn() { return mode==="battle" && isAI(turnTeam); }, // v29 UI武器面板AI閘門
    get elapsedSec() { return Math.round(elapsedTicks/TICK_HZ); },
    get dataInfo() { return img._data||{}; },
    nextRound() { if (_nextRoundDone) return roundNum; _nextRoundDone=true; endGuard=false; drawForced=false; // v12-13 nextRound冪等：未開新局重複呼叫不重複遞增
      if (roundWins.some(v=>v>=options.roundsToWin)) { roundWins=roundWins.map(()=>0); matchAgg=null; elapsedTicks=0; roundNum=1; } // v11-27 分勝負後roundNum=1：原先++再重置勝場，新比賽從第2局起算
      else roundNum++;
      return roundNum; },
    resetMatch() { roundWins=(teams.length?teams:[0,0]).map(()=>0); roundNum=1; endGuard=false; _nextRoundDone=false; matchAgg=null; elapsedTicks=0; }, // C13/C14
    clearLeague() { roundWins=(teams.length?teams:[0,0]).map(()=>0); roundNum=1; },
    get roundWins() { return [...roundWins]; },
    get aiEnabled() { return aiEnabled; },
    img: () => img,
    rotateGirder(d) { if (mode!=="battle"||phase!=="aim"||weapon!=="girder"||charging||paused||pPaused||attract||replayPlay||isAI(turnTeam)||matchEnding||turnGrace>0||uiBlocked()||entities.some(e=>e.type==="deathanim")) return; girderStep = (girderStep + Math.sign(d) + 8) % 8; }, // v12-7 鋼樑旋轉面板/modal攔截；v34暫停中不旋轉
    setMode(m) { mode = m; if (m === "menu") { zoom = 1; zoomTarget=1; camY = camTargetY = 0;
      paused=false; pPaused=false; charging=false; power=0; keys={}; keysTouch={}; edgeScroll={x:0,y:0};
      replayPlay=null; replayRec=null; replayKeyLock=false; pendingShots=[]; pendingSfx=[]; airStrikeTimer=-1; airStrikeData=null;
      projectiles=[]; entities=[]; explosions=[]; explosionOverflow=[]; crates=[]; particles=[]; floaters=[]; // v33回選單清戰鬥實體/佇列，不帶回下一局或誤入battle復活
      uziFiring=false; miniFiring=false; drillEntity=null; aiPlan=null; suddenPending=false; suddenAskPending=false; matchEnding=false; needTarget=false; mouseTarget=null;
      // v11-24 setMode menu清殘留狀態：原banner/第二槍/語音/死亡計時/AI計時/滑鼠世界座標殘留帶入下一局
      bannerQueue=[]; bannerTimer=0; if (hooks.onBanner) { try { hooks.onBanner(""); } catch(e) {} }
      shotsLeft=0; voiceFlags={}; voicePoseWeapon=null; fuseVoiceSched=null; deathTimer=0; attackPose=null; lastAttacker=null;
      aiTimer=0; turnGrace=0; introTimer=0; remapTimer=0; mouse={x:0,y:0,wx:undefined,wy:undefined}; lastMouseX=null; lastMouseY=null; burstCounter=0;
      AudioSys.playMusic("worms"); } }, // v30回選單釋放重播錄製幀/地形canvas // 回選單清卡住狀態（v10）
    /* 手機觸控按鈕用（與鍵盤同一邏輯） */
    input: {
      setKey(code, on) { keysTouch[code]=!!on;
        const _reArrow=()=>{ keys.ArrowUp=!!(keys.ArrowUpPhys||keys.Numpad8||keysTouch.ArrowUp); keys.ArrowDown=!!(keys.ArrowDownPhys||keys.Numpad2||keysTouch.ArrowDown); }; // v11-25 setKey Numpad重算Arrow：原setKey("Numpad8")不更新ArrowUp瞄準失效
        if (attract||replayPlay||replayKeyLock||isAI(turnTeam)||paused||pPaused||mode!=="battle"||uiBlocked()) { keys[code]=false; _reArrow(); return; } // v12-7 setKey面板/modal攔截；v13觸控映射同鍵盤鎖定
        keys[code] = !!on || !!keys[code+"Phys"]; _reArrow(); }, // v24 B34
      jump: doJump, pressFire, releaseFire, pickAt, cancelFire() { if (mode!=="battle"||attract||replayPlay||replayKeyLock||isAI(turnTeam)||paused||pPaused||uiBlocked()||!charging) return; charging=false; power=0; pushHud(); }, // v12-30 cancelFire狀態守衛
      centerCamera() { if (mode!=="battle"||attract||replayPlay||uiBlocked()||!active||!active.alive) return; centerCamOn(active.x, active.y); }, // v12-30 centerCamera狀態守衛
      cycleFuse() { if (!charging&&!paused&&!pPaused&&!attract&&!replayPlay&&!replayKeyLock&&!isAI(turnTeam)&&phase==="aim"&&turnGrace<=0&&!uiBlocked()&&!(active&&(active.tumble||active.stateAnim))&&!entities.some(e=>e.type==="deathanim")&&["grenade","cluster","banana"].includes(weapon)) { // v12-7/16 面板/modal+翻滾/stateAnim鎖引信
          fuse = fuse % 5 + 1;
          banner(`${weapon==="cluster"?"集束炸彈":weapon==="banana"?"香蕉炸彈":"手榴彈"}引信 ${fuse} 秒，彈跳${bounceHigh?"高":"低"}`); }
        pushHud(); return fuse; },
      cycleBounce() { if (!charging&&!paused&&!pPaused&&!attract&&!replayPlay&&!replayKeyLock&&!isAI(turnTeam)&&phase==="aim"&&turnGrace<=0&&!uiBlocked()&&!(active&&(active.tumble||active.stateAnim))&&!entities.some(e=>e.type==="deathanim")&&["grenade","cluster","banana"].includes(weapon)) { // v12-7/16 面板/modal+翻滾/stateAnim鎖彈跳
          bounceHigh=!bounceHigh; banner(bounceHigh?"彈跳：高":"彈跳：低"); }
        pushHud(); return bounceHigh; },
      get fuse() { return fuse; },
      get zoom() { return zoom; },
    },
    get mode() { return mode; },
    get theme() { return theme; },
    setWeapon: Game_setWeapon,
    get weapon() { return weapon; },
    ammoOf(id) { return ammo[turnTeam] ? ammo[turnTeam][id] : undefined; }, // v25未知id防護
    iconsImage: () => img.icons,
    /* 測試用（自動化驗證投擲/傷害/回合切換） */
    debug: {
      state: () => ({mode, phase, turnTeam, wind, weapon,
        active: active && {name:active.name, x:active.x, y:active.y, hp:active.hp, team:active.team},
        worms: worms.map(w => ({name:w.name, team:w.team, x:Math.round(w.x), y:Math.round(w.y), hp:w.hp, alive:w.alive, grounded:w.grounded, vx:Math.round(w.vx), vy:Math.round(w.vy)})),
        entities: entities.map(e=>e.type), crates: crates.map(c=>({x:Math.round(c.x),y:Math.round(c.y),state:c.state,weaponId:c.weaponId})), cheat: options.cheat, ammo: ammo.map(a=>({...a})),
        projectiles: projectiles.length, projList: projectiles.map(p=>({type:p.type,x:Math.round(p.x),y:Math.round(p.y),age:Math.round(p.age||0)})), lastDetonate, camX: Math.round(camX), camY: Math.round(camY),
        zoom, charging, power, fuse, bounceHigh, retreatTimer, mineArmTimer, aimStep: active && active.aimStep, roundWins, attract, teamCount:teams.length, teamNames:teams.map(t=>t.name), introMusicDone, nameMode, pPaused, paused, leagueMode, busyTimer, busyDelay, explosions: explosions.map(e=>Math.round(e.age)), turnTime, matchTime, replay: !!replayPlay, replayKeyLock, tickHz: TICK_HZ, pending: worms.reduce((s,w)=>s+(w.pending||0),0)}),
      aim(deg, facing) { if (active) { active.aimStep = clamp(Math.round(-deg*256/360),-64,64); if (facing) active.facing = facing; } },
      fire(p=0.7) { selectTimer=0; introTimer=0; fire(p); },
      skipIntro() { introTimer=0; },
      setWeapon(id) { weapon = id; },
      teleportActive(x, y) { if (active) { active.x = x; if (y) active.y = y; else { const gy = groundY(x, 0); if (gy) active.y = gy-1; } } }, // v7 地表-1
      spawnCrate(x) { return spawnCrate(x); }, // v27測試用武器箱生成
      setCheat(v) { applyCheat(!!v); },
      placeWorm(i,x,y) { const w=worms[i]; if (w) { w.x=x; w.y=y; w.vx=0; w.vy=0; w.grounded=false; } }, // v17測試佈置
      setTurnTime(sec) { turnTime=sec; }, // v17測試佈置
      setHp(i,hp) { const w=worms[i]; if (w) { w.hp=hp; w.dispHp=hp; } }, // v17測試佈置
    },
  };
})();
