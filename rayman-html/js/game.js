// Rayman (1995 DOS demo) HTML remake — round 9 (Game Boy style mobile controls, no explanatory text on mobile, user-requested presentation; hamburger settings retained; resource viewer is a separate package).
// Evidence: original files statically parsed (never executed). Object commands,
// ObjTypeFlags, ZDC tables and ETA states drive behaviour; see ROUND2_REPORT.md.
(function(){
"use strict";
const{D,drawAnim,drawAnimBox,drawBray,drawText,textWidth,tileAtlas,blockAt,vigCanvas,stateOf,getDES,drawSpriteRaw,spriteOfRef,bumpPaletteVersion}=window.RAY;
const cv=document.getElementById('game'),ctx=cv.getContext('2d');
ctx.imageSmoothingEnabled=false;
const VW=320,VH=200; // original logic viewport; wide screens extend scene horizontally (round15 user presentation)
let viewW=VW,viewExtra=0,viewHalf=0;
function resizeView(){
  const w=innerWidth||VW,h=innerHeight||VH;
  let target=VW;
  if(w/h>VW/VH)target=Math.round(VH*w/h);
  target=Math.max(VW,Math.min(960,target));
  if(target!==viewW){viewW=target;viewExtra=viewW-VW;viewHalf=Math.floor(viewExtra/2);cv.width=viewW;cv.height=VH;ctx.imageSmoothingEnabled=false;} // r25 resize resets smoothing
  const scale=Math.min(w/viewW,h/VH);
  cv.style.width=(viewW*scale)+'px';cv.style.height=(VH*scale)+'px';
}
addEventListener('resize',resizeView);
addEventListener('orientationchange',()=>setTimeout(resizeView,50));
if(window.visualViewport)visualViewport.addEventListener('resize',resizeView);
const menuPal=D.levels[0].palettes[0];
let screen='title',menuSel=0,levelSel=0,creditY=0,tick=0;
// moteur.c horloges(1): horloge[i]=(horloge[i]+1)%i, map_time++ per logic
// frame (gele2 advances, gele1 does not); INIT_HORLOGES at level init.
let mapTime=0,horlogePhase=0;const horloge=new Array(25).fill(0);
function initHorloges(){mapTime=0;horlogePhase=0;horloge.fill(0);}
function horloges(){mapTime++;for(let i=0;i<25;i++)horloge[i]=i?(horloge[i]+1)%i:0;} // r27F D31 horloge[] independent counters (moteur.c:8-16); mapTime parity hack must not shift phases
const settings={sound:true,music:true,stereo:true,background:true,scrollDiff:true,fixon:true}; // options_jeu + BackgroundOn/ScrollDiffOn/fixon (data.c fixon=1)
const optionsJeu={jump:1,fist:0,action:2,volume:18}; // options_jeu defaults; extra keys are non-original
// ---- r13 flow state (menu.c/pcmain.c/display.c) ----
let menuTick=0,tempsDemo=0,mapTimePause=0,menuCompteur=0,buttonReleasedMenu=1;
let confirmState=null,optionsInGame=false,pendingOpt=null,pendingGfx=null,keyCapture=null;
let saveSel=0,saveAction=2,saveCopyFrom=-1,creditVig=0,creditT=0,continueState=null;
let unlockedLevel=0,currentSaveSlot=-1,departLevel=1,finContinue=0,bonusMap=false;
let exitMenu=false,finDuJeu=false,sizeScreen=0,frequence=0,msgBox=null,msgBoxT=0;
const KEY_BINDINGS={left:'ArrowLeft',up:'ArrowUp',right:'ArrowRight',down:'ArrowDown',jump:'ControlLeft',fist:'AltLeft',face:'KeyX'}; // tab_key_sav defaults L/U/R/D/Ctrl/Alt/X
const CFG_KEY='rayman_cfg_v1',SAVE_KEY='rayman_saves_v1'; // RAYMAN.CFG / save slots (localStorage adaptation)
function persistConfig(){try{localStorage.removeItem(CFG_KEY);}catch(e){}} // r27F D09 user addition: settings (incl. key bindings) are NOT saved; reopen = original defaults. Save slots below still persist.
(function loadConfig(){try{localStorage.removeItem(CFG_KEY);}catch(e){}})(); // r27F D09 clear any pre-r27 saved config once
function loadSaveSlots(){try{const a=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');
  return Array.isArray(a)?[a[0]||null,a[1]||null,a[2]||null]:[null,null,null];}catch(e){return[null,null,null];}}
function storeSaveSlots(a){try{localStorage.setItem(SAVE_KEY,JSON.stringify(a));}catch(e){}}
function writeCurrentSlot(nextLevel){if(currentSaveSlot<0)return;const a=loadSaveSlots();
  const cagesSum=Object.values(worldCages).reduce((x,y)=>x+Math.min(6,y),0);
  a[currentSaveSlot]={name:(a[currentSaveSlot]&&a[currentSaveSlot].name)||'ray',level:nextLevel,
    lives,continues,tings,worldCages:Object.assign({},worldCages),cages:cagesSum,
    bonusTaken:[...bonusTaken],unlocked:unlockedLevel};
  storeSaveSlots(a);}
const keys={};
// ---------- round 7: hamburger settings (user-requested extra, NOT an original menu) ----------
// Defaults are exactly the round-6 calibrated values; untouched = round-6 behaviour.
// r13: nominal defaults ARE the original constants: gravityUp=1/3 (mode1,
// +1 vy per 3 frames), gravityDown=0.25 (mode2, +1 per 4 frames; mode6 is
// period2 => 0.50, mode3 converges to helico target), accel=30/256 (slippery
// walk net inertia step; normal ground/air nb_cmd=0 is instant, see
// rayInertia). Sliders scale those original steps proportionally.
const PHYS_DEFS=[
 ['gravityUp','上升重力',1/3,0.05,0.80,0.01],
 ['gravityDown','下落重力',0.25,0.05,1.00,0.01],
 ['jump','跳躍力道',5,3.0,12.0,0.1],
 ['walk','走路速度',2.0,0.5,5.0,0.1],
 ['run','跑步速度',3.0,0.5,7.0,0.1],
 ['crawl','爬行速度',1.0,0.2,3.0,0.1],
 ['climb','攀藤速度',1.0,0.2,3.0,0.1],
 ['accel','滑溜加速度',30/256,0.02,0.40,0.01],
 ['maxFall','最大下落速度',4,2.0,14.0,0.1],
 ['helico','直升機緩降',1,0.1,3.0,0.05],
 ['superHelico','超級直升機緩降',1.0,0.1,3.0,0.05],
 ['fistSpeed','拳速倍率',1.0,0.3,3.0,0.05],
 ['chargeRate','蓄力速度（每幀）',1,0.25,4,0.25],
 ['chargeMax','蓄力上限',63,10,120,1],
 ['spring','彈簧力道',8,4.0,16.0,0.1],
];
const PHYS={};PHYS_DEFS.forEach(d=>PHYS[d[0]]=d[2]);
const cheat={infLives:false,noDamage:false}; // r18 user-requested extra: hurt does not deduct hp
// r26 user addition: hamburger skill checkboxes. Only skills proven in the
// demo exe powers formula (r25: poing/hang/grap/helico/run) plus face
// (BUTTON3, ray.c:1490-1516; standing face only while !run in original).
// Unchecked = original progression (LEVEL_EVTS); checked = enable early
// (addition, labelled in panel). Unchecking restores original progression.
// In-memory only: reopening the game restores defaults (r18 rule).
const SKILL_DEFS=[
 ['poing','拳頭','原版第1關起（開局已有）'],
 ['hang','扒牆緣','原版第2關起'],
 ['grap','抓環','原版第3關起'],
 ['helico','螺旋槳滑行','原版第5關起'],
 ['run','跑步','原版第6關起（走路中按鬼臉鍵）'],
 ['face','鬼臉','原版第1–5關站立按鬼臉鍵；第6關起學跑步後站立不做臉'],
];
const skillOverride={poing:false,hang:false,grap:false,helico:false,run:false,face:false};
function applySkills(){ // effective evts = original progression OR checked-early
  const base=(typeof LEVEL_EVTS!=='undefined'&&LEVEL_EVTS[levelIdx])||{};
  for(const k of['poing','hang','grap','helico','run'])
    evts[k]=(base[k]||skillOverride[k])?1:0;
}
let panelOpen=false;
const SETTINGS_KEY='rayman_settings_v3'; // r18 user requirement: hamburger settings are NOT remembered.
// Adjusted physics/cheats apply only to this session; reopening the game
// restores original defaults. Also clear residuals saved by older rounds
// (a leftover jump slider value made Rayman jump far too high untouched).
function clampPhys(k,v){const d=PHYS_DEFS.find(q=>q[0]===k);if(!d||!isFinite(v))return PHYS[k];
  return Math.min(d[4],Math.max(d[3],v));}
function saveSettings(){/* r18: intentionally no localStorage persistence */}
(function clearOldSettings(){try{localStorage.removeItem(SETTINGS_KEY);}catch(e){}})();
const LEVEL_NAMES_ZH=['夢幻森林','夢幻森林','音樂世界','音樂世界','藍山','圖像城','史考普斯洞窟','史考普斯洞窟'];
function levelLabel(i){const lv=D.levels[i];
  return (i+1)+'. '+(LEVEL_NAMES_ZH[i]||lv.world_name)+' '+lv.folder+'/'+lv.file.replace('.LEV','');}
let panelEls=null;
function buildSettingsPanel(){
  const stage=document.getElementById('stage');if(!stage||panelEls)return;
  const btn=document.createElement('button');btn.id='hamburger';btn.type='button';
  btn.textContent='\u2630';btn.title='設定';btn.setAttribute('aria-label','設定');
  const panel=document.createElement('div');panel.id='settingsPanel';panel.style.display='none';
  let h='<div class="sp-head"><span>設定</span><button type="button" id="sp-close" aria-label="關閉">\u2715</button></div>'
    +'<div class="sp-note">額外功能（非原版選單）。跳關攜帶目前命數/ting/籠子/已收集狀態，不重置。預設值為原版校準值。設定不保存，重開遊戲回復預設，須重新設定。</div>'
    +'<div class="sp-sec">作弊</div>'
    +'<label class="sp-toggle"><input type="checkbox" id="sp-inf"> 無限命（死亡不扣命）</label>'
    +'<label class="sp-toggle"><input type="checkbox" id="sp-nohurt"> 受傷不扣血（敵人/傷害地形不扣金點；掉坑、溺水等即死照原版）</label>'
    +'<div class="sp-sec">技能（勾選提前啟用，追加）</div>'
    +'<div class="sp-note">未勾選照原版進程；勾選＝提前啟用，取消勾選回復原版進程。目前關卡原版已有的技能不需勾選。</div>';
  for(const d of SKILL_DEFS){
    h+='<label class="sp-toggle"><input type="checkbox" id="sp-skill-'+d[0]+'"> '+d[1]
      +' <span class="sp-skill-note" id="sp-skill-note-'+d[0]+'">'+d[2]+'</span></label>';
  }
  h+='<div class="sp-sec">物理參數</div>';
  for(const d of PHYS_DEFS){
    h+='<div class="sp-row"><label for="sp-'+d[0]+'">'+d[1]+'</label>'
      +'<input type="range" id="sp-'+d[0]+'" min="'+d[3]+'" max="'+d[4]+'" step="'+d[5]+'">'
      +'<span class="sp-val" id="spv-'+d[0]+'"></span></div>';
  }
  h+='<button type="button" id="sp-reset" class="sp-wide">回復預設（原版校準值）</button>'
    +'<div class="sp-sec">跳關</div><div class="sp-levels">';
  for(let i=0;i<D.levels.length;i++)
    h+='<button type="button" class="sp-lv" data-lv="'+i+'">'+levelLabel(i)+'</button>';
  h+='</div><div class="sp-nav"><button type="button" id="sp-prev">\u25c0 上一關</button>'
    +'<button type="button" id="sp-next">下一關 \u25b6</button></div>'
    +'<button type="button" id="sp-done" class="sp-wide">完成</button>';
  panel.innerHTML=h;
  stage.appendChild(btn);document.body.appendChild(panel);
  panelEls={btn,panel};
  const fmt=(d,v)=>d[5]<0.1?v.toFixed(2):(d[5]<1?v.toFixed(1):String(Math.round(v)));
  const sync=()=>{
    document.getElementById('sp-inf').checked=cheat.infLives;
    document.getElementById('sp-nohurt').checked=cheat.noDamage;
    for(const d of SKILL_DEFS){
      document.getElementById('sp-skill-'+d[0]).checked=skillOverride[d[0]];
      const base=(typeof LEVEL_EVTS!=='undefined'&&LEVEL_EVTS[levelIdx])||{};
      const orig=d[0]==='face'?!base.run:!!base[d[0]];
      document.getElementById('sp-skill-note-'+d[0]).textContent=
        d[2]+(orig?'（目前關卡原版已有）':(skillOverride[d[0]]?'（勾選提前啟用中）':''));}
    for(const d of PHYS_DEFS){const el=document.getElementById('sp-'+d[0]);
      el.value=PHYS[d[0]];document.getElementById('spv-'+d[0]).textContent=fmt(d,PHYS[d[0]]);}
    panel.querySelectorAll('.sp-lv').forEach(el=>
      el.classList.toggle('cur',+el.dataset.lv===levelIdx&&!!level));
  };
  panelEls.sync=sync;
  const stop=e=>e.stopPropagation();
  panel.addEventListener('pointerdown',stop);panel.addEventListener('touchstart',stop,{passive:true});
  btn.addEventListener('click',e=>{e.stopPropagation();togglePanel();});
  btn.addEventListener('pointerdown',stop);
  const close=()=>togglePanel(false);
  document.getElementById('sp-close').addEventListener('click',close);
  document.getElementById('sp-done').addEventListener('click',close);
  document.getElementById('sp-inf').addEventListener('change',e=>{
    cheat.infLives=e.target.checked;fixonT=300;saveSettings();});
  document.getElementById('sp-nohurt').addEventListener('change',e=>{
    cheat.noDamage=e.target.checked;fixonT=300;saveSettings();});
  for(const d of SKILL_DEFS){
    document.getElementById('sp-skill-'+d[0]).addEventListener('change',e=>{
      skillOverride[d[0]]=e.target.checked;applySkills();fixonT=300;saveSettings();sync();});
  }
  for(const d of PHYS_DEFS){
    document.getElementById('sp-'+d[0]).addEventListener('input',e=>{
      PHYS[d[0]]=clampPhys(d[0],+e.target.value);
      document.getElementById('spv-'+d[0]).textContent=fmt(d,PHYS[d[0]]);
      saveSettings();});
  }
  document.getElementById('sp-reset').addEventListener('click',()=>{
    PHYS_DEFS.forEach(d=>PHYS[d[0]]=d[2]);
    cheat.infLives=false;cheat.noDamage=false;
    for(const d of SKILL_DEFS)skillOverride[d[0]]=false;
    applySkills();saveSettings();sync();});
  const jumpTo=i=>{ // R17: clamp, no wrap (prev at level 1 must not jump to last)
    i=Math.max(0,Math.min(D.levels.length-1,i));
    if(player.hp<0){player.hp=2;player.maxHp=Math.max(2,player.maxHp);}
    startLevel(i,false);fixonT=300;togglePanel(false);};
  panel.querySelectorAll('.sp-lv').forEach(el=>
    el.addEventListener('click',()=>jumpTo(+el.dataset.lv)));
  document.getElementById('sp-prev').addEventListener('click',()=>jumpTo((level?levelIdx:0)-1));
  document.getElementById('sp-next').addEventListener('click',()=>jumpTo(level?levelIdx+1:0));
  sync();
}
function togglePanel(force){
  if(!panelEls)buildSettingsPanel();if(!panelEls)return;
  panelOpen=force!==undefined?force:!panelOpen;
  panelEls.panel.style.display=panelOpen?'block':'none';
  panelEls.btn.classList.toggle('on',panelOpen);
  clearAllKeys(); // r13 F06: release semantics + cancel charge, no auto-throw
  if(panelOpen)panelEls.sync();
}

let touchMode=false;

// ObjTypeFlags bits (public format docs, R1PC table; cross-checked vs demo placement)
const F={Always:1,Balle:2,NoCollision:4,HitRay:8,KeepActive:16,DetectZone:32,Boss:128,
  KeepLinked:256,Bonus:512,BigKnock:1024,InstantX:4096,InstantY:8192,SpecialPlat:16384,
  ReadCmds:32768,MoveOnBlock:65536,FallInWater:131072,BlocksRay:262144,JumpOnBlock:524288,
  NoRayCollision:1048576,KillOutside:2097152,Uturn:4194304,IncreaseSpeedX:8388608,
  PoingSound:16777216,DieInWater:33554432,StopUp:67108864,SwitchOff:134217728,
  LinkGendoor:536870912,NoLink:1073741824};
function typeFlags(t){return D.type_flags[t]||0;}

// ---------- sound: original PlaySnd semantics ----------
// Evidence: PC disassembly sound table (hard_sound_table[256] {note,prog,volume},
// sound_table flags, frame_snd delay, snd_bis chain). A sound ID is NOT a WAV
// file number: prog selects the sample in the SND bank, note pitches it
// (note 60 = unpitched, else 54.5 base derived in hifi.c), volume scales it. Demo bank holds 48 progs; a prog missing from
// the demo bank stays silent (no substitute), as in the original demo.
const HARD_SND=[[0,255,127],[53,15,80],[53,0,90],[53,255,90],[60,255,127],[53,5,115],[55,3,50],[53,255,80],[53,8,55],[53,12,50],[53,255,80],[72,6,90],[53,8,60],[65,1,60],[53,7,80],[58,13,80],[54,4,80],[53,31,80],[55,30,80],[62,16,80],[55,21,65],[53,22,80],[49,23,80],[60,25,60],[55,24,75],[53,76,80],[53,255,80],[56,255,80],[53,71,60],[53,72,65],[53,73,80],[53,74,80],[60,75,80],[60,255,127],[53,104,45],[55,79,60],[54,80,60],[57,81,60],[53,255,80],[53,255,80],[53,26,80],[53,85,60],[53,93,40],[53,87,80],[53,88,80],[53,89,100],[53,90,80],[53,91,60],[53,92,80],[53,70,70],[56,27,80],[51,5,80],[57,96,80],[53,1,90],[56,86,80],[60,39,80],[65,39,80],[70,39,80],[53,21,50],[53,22,60],[53,32,30],[53,33,60],[53,106,80],[53,99,80],[53,107,80],[53,107,80],[53,73,80],[53,84,70],[53,12,40],[53,11,70],[58,94,80],[51,95,127],[53,96,80],[60,255,127],[53,255,80],[53,105,45],[53,97,80],[53,95,95],[53,21,80],[53,22,80],[53,82,80],[53,255,80],[53,84,80],[53,51,95],[54,52,70],[53,70,80],[53,71,40],[53,72,60],[56,73,127],[53,74,80],[53,75,80],[53,61,80],[53,62,60],[53,54,80],[53,55,50],[48,56,127],[53,77,80],[53,78,115],[53,79,100],[53,50,45],[53,80,115],[53,255,80],[53,255,80],[53,255,80],[53,97,127],[53,98,80],[53,99,80],[55,100,80],[53,101,80],[53,102,80],[53,71,70],[55,70,70],[49,71,70],[53,103,80],[53,75,115],[50,94,127],[51,72,80],[53,73,80],[57,255,80],[53,75,120],[55,76,127],[53,77,110],[53,78,80],[53,80,80],[56,79,55],[55,81,80],[63,82,55],[53,255,80],[62,84,45],[57,85,80],[60,86,80],[53,87,90],[53,88,127],[53,255,80],[53,19,37],[53,15,65],[53,36,90],[53,34,80],[53,35,80],[53,98,45],[55,98,45],[53,255,80],[53,73,80],[50,74,80],[65,75,80],[53,103,100],[55,76,30],[59,77,40],[53,255,80],[53,79,80],[53,255,80],[53,81,80],[53,255,80],[61,83,120],[53,84,45],[53,85,80],[53,86,80],[53,51,95],[53,87,80],[53,88,80],[53,89,85],[53,90,55],[60,72,70],[60,72,70],[53,73,80],[60,51,70],[53,255,80],[53,63,110],[53,76,80],[53,77,55],[53,78,80],[53,79,80],[53,80,80],[50,255,80],[53,82,80],[55,83,80],[48,84,90],[46,85,80],[50,255,80],[53,86,80],[53,70,40],[53,71,40],[53,72,80],[53,73,80],[53,74,55],[53,75,80],[53,76,80],[53,77,80],[53,78,100],[53,79,127],[53,80,80],[53,81,80],[50,37,65],[53,38,60],[53,11,80],[37,104,30],[60,255,127],[53,8,80],[53,100,80],[56,1,80],[53,53,50],[53,60,45],[53,76,80],[53,98,100],[53,41,40],[53,57,80],[53,40,100],[60,39,105],[53,98,80],[53,255,80],[53,255,80],[53,255,80],[53,76,127],[60,96,80],[53,42,80],[53,255,80],[53,43,80],[53,255,80],[46,90,90],[53,92,80],[53,95,40],[53,94,50],[53,94,80],[53,82,80],[53,83,80],[50,84,70],[52,77,80],[56,74,80],[50,74,80],[53,90,80],[53,89,80],[53,85,80],[48,86,80],[53,87,80],[57,88,80],[50,76,80],[60,255,127],[60,255,127],[53,51,127],[60,25,60],[65,21,50],[65,22,60],[53,93,55],[53,94,127],[53,94,127],[53,92,40],[55,95,127],[53,55,80],[70,97,55],[60,97,50],[60,103,80],[58,101,80],[53,102,80],[53,19,80],[60,255,127],[60,255,127]];
const SND_FLAGS=[7,3,27,7,7,3,27,3,3,7,7,7,7,7,7,7,7,3,3,7,3,3,3,15,7,7,7,3,3,3,3,15,11,7,3,7,7,7,7,7,7,7,7,3,7,3,7,7,27,7,7,3,7,7,7,7,7,7,7,3,3,3,3,3,3,3,3,3,7,7,11,11,3,7,3,3,11,7,3,3,7,7,7,7,0,7,7,7,15,7,31,7,7,3,3,3,3,3,3,27,3,7,3,7,7,7,7,7,7,7,7,7,7,3,27,3,3,3,7,15,7,7,7,7,7,27,3,7,27,7,7,7,7,7,7,11,3,11,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,3,3,3,3,3,3,3,3,3,7,7,7,7,7,15,7,27,7,7,3,3,3,3,7,3,3,3,3,3,3,7,3,7,3,7,3,3,3,3,4,4,7,3,7,7,3,7,7,27,7,3,0,31,7,7,3,7,7,7,3,7,7,3,7,7,7,3,7,27,31,3,3,3,3,3,3,3,3,3,7,3,3,3,7,7,7,15,3,3,7,7,4,27,4,7,7,7,3,3,3,3,7,7];
const FRAME_SND=[0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,20,28,0,1,2,0,0,0,34,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,2,0,0,0,0,0,30,15,0,2,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,10,0,0,0,0,0,30,54,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,30,60,0,60,40,0,0,0,0,0,0,0,20,0,60,1,0,0,0,0,9,0,0,0,0,0,0,0,0,0,10,0,11,0,0,0,0,31,25,30,0,0,0,0,0,0,40,0,75,0,0,0,50,0,0,0,0,0,0,0,0,0,80,0,0,0,0,0,0,60,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,12,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,30,0,0,0,0,0,0,0,45,0,0,0,0,0,0,0,0,0,0,0,15,70,0,0,0,0,0,0,0,0,0,0,7,20,0,0,0,0];
const FRAME_SND_BIS=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,65,0,0,0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,35,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,21,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,29,15,0,0,0,0,0,0,0,0,0,0,0,20,0,0,0,0];
const SND_BIS=(()=>{const a=new Array(256).fill(0);a[42]=42;a[56]=56;a[120]=120;a[137]=137;a[199]=199;a[238]=238;a[239]=23;a[251]=70;return a;})(); // data.c snd_bis: only 8 non-zero
const soundFiles={};D.sounds.forEach(s=>soundFiles[s.i]='sound/'+s.file);
const soundLoop={};D.sounds.forEach(s=>{if(s.loop_len)soundLoop[s.i]={start:s.loop_start,len:s.loop_len};}); // sound.c loop_start/loop_len
let audioUnlocked=false;
const sndLog=[]; // {id,prog,note,vol,pan,played,why} for verification
// sound.c state: stk_obj/stk_snd 20-slot history, pile_snd (pt<9 ++, so
// 10 slots, last overwritten when full), voice_table 32 slots.
const stkObj=new Array(20).fill(-2),stkSnd=new Array(20).fill(0);
const sndQueue=[]; // pile_snd entries {owner,id,prog,note,volSnd,pan,endTime,bis}
const sndVoices=[]; // voice_table entries (32 slots, counted for KeyOn cap)
const detachedVoices=[]; // erased from table, sound node plays out (not counted)
let indiceRayWait=0,indiceTrzWait=-2; // InitSnd
let sndVolume18=optionsJeu.volume; // options_jeu.sound_volume 0..20, InitSnd default 18
let sndFrozen=false; // start_freeze_snd/stop_freeze_snd (mute, not stop)
const SND_SQRT=[40,46,51,55,60,64,67,70,72,74,77,80,83,86,89,91,93,95,96,98,101,104,107,109,111,113,115,117,120,122,124,125,127,129,131,133,135,137,138,140,142,144,145,147,149,150,152,153,155,156,158,160,161,163,164,166,167,168,170,171,173,174,176,177,178,180,181,182,184,185,186,187,189,190,191,193,194,195,196,198,199,200,201,202,203,205,206,207,208,210,211,212,213,214,215,217,218,219,220,222,223,224,225,226,227,229,230,231,232,233,234,235,236,237,238,239,240,241,242,243,244,245,246,247,248,249,250,251]; // sound.c snd_sqrt_table
function rajEnvSound(volume){ // r27R-28 sound.c:402 raj_env_sound: only SetVolumeSound(volume*127/20);
  // existing voices keep their KeyOn volume until manage_snd working branch KeyVols them.
  sndVolume18=Math.max(0,Math.min(20,volume|0)); // r27F D10 preview must not pollute committed optionsJeu.volume (menu.c:939-943)
}
function volumeSnd(){return Math.floor(sndVolume18*127/20);} // Volume_Snd
function lastSnd(owner){ // sound.c last_snd
  for(let i=0;i<20;i++)if(stkObj[i]===owner)return stkSnd[i];
  for(let i=19;i>0;i--)if(stkSnd[i]===0)return stkSnd[i];
  return stkSnd[0];
}
function writeHistory(owner,id){ // PlaySnd tail: runs even when skipped / id 0
  for(let i=0;i<20;i++)if(stkObj[i]===owner||stkObj[i]===-2){stkObj[i]=owner;stkSnd[i]=id;return;}
  if(id===0)return; // a stop must not evict another object's history
  let idx=19;
  while(idx>=0){const o=stkObj[idx];
    if(o!==-1&&(o<0||!level||o>=objects.length||!objects[o].active))break;idx--;}
  if(idx<0)idx=0;
  stkObj[idx]=owner;stkSnd[idx]=id;
}
function erasePile(owner){const i=sndQueue.findIndex(q=>q.owner===owner);
  if(i>=0)sndQueue.splice(i,1);} // erase_pile_snd: that owner only
function nettoiePile(){ // nettoie_pile_snd: drop expired unplayed
  for(let i=sndQueue.length-1;i>=0;i--)
    if(sndQueue[i].endTime<mapTime&&sndQueue[i].endTime!==0)sndQueue.splice(i,1); // nettoie vs map_time
}
function voiceOf(owner){return sndVoices.find(v=>v.owner===owner&&!v.ended)||null;}
function stopVoice(owner){const v=voiceOf(owner);if(v)keyOff(v);}
function stopAllSnd(){for(const v of[...sndVoices,...detachedVoices])keyOff(v);sndQueue.length=0;} // stop_all_snd: all slots incl. detached
function keyOff(v){v.ended=true;
  try{if(v.src)v.src.stop();}catch(e){}
  try{if(v.audio)v.audio.pause();}catch(e){}
  let i=sndVoices.indexOf(v);if(i>=0)sndVoices.splice(i,1);
  i=detachedVoices.indexOf(v);if(i>=0)detachedVoices.splice(i,1);
}
function detachVoice(v){ // erase_voice_table: table slot freed, sound continues
  const i=sndVoices.indexOf(v);if(i<0)return;
  sndVoices.splice(i,1);v.owner=-2;detachedVoices.push(v);
}
function applyVoiceGain(v){
  if(!v||v.ended)return;
  const muted=!!v.mutedOnce; // one-shot KeyVol(0); manage working branch restores (R25)
  const vol=muted?0:Math.max(0,Math.min(1,v.effVol/127));
  if(v.gainL&&v.gainR){
    const pan=Math.max(0,Math.min(127,v.pan|0));
    const gl=settings.stereo?SND_SQRT[127-pan]/256:SND_SQRT[64]/256;
    const gr=settings.stereo?SND_SQRT[pan]/256:SND_SQRT[64]/256;
    v.gainL.gain.value=vol*gl;v.gainR.gain.value=vol*gr;
  }else if(v.audio){v.audio.volume=vol;}
}
function muteSndBouclant(){ // mute_snd_bouclant: one-shot KeyVol(i,0,0)
  for(const v of[...sndVoices,...detachedVoices])
    if(v.id===6||v.id===245||v.id===2||(v.id>=0&&(SND_FLAGS[v.id]&0x10))){v.mutedOnce=true;applyVoiceGain(v);}
}
function startFreezeSnd(){sndFrozen=true; // mute_snd: all voices KeyVol(0) once
  for(const v of[...sndVoices,...detachedVoices]){v.mutedOnce=true;applyVoiceGain(v);}}
function stopFreezeSnd(){sndFrozen=false;} // only clears was_in_freeze; gain restored by manage_snd working voices
// WebAudio playback: exact loopStart/loopEnd, per-voice gain/pan nodes
// (manage_snd KeyVol). Falls back to HTMLAudio when decode/fetch is
// unavailable (e.g. some file:// setups); pan then only via https
// MediaElementSource, as before. R11-43/44.
let sndAC=null;const sndBufCache={};
function ensureAC(){
  if(sndAC)return sndAC;
  try{sndAC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){sndAC=null;}
  return sndAC;
}
function loadBuffer(prog){
  if(sndBufCache[prog])return sndBufCache[prog];
  const ac=ensureAC();if(!ac)return Promise.reject(new Error('no-audio-context'));
  sndBufCache[prog]=fetch(soundFiles[prog]).then(r=>{if(!r.ok)throw new Error('fetch');return r.arrayBuffer();})
    .then(ab=>ac.decodeAudioData(ab))
    .catch(e=>{delete sndBufCache[prog];throw e;}); // failed decode not cached forever
  return sndBufCache[prog];
}
const audioPool={};
function preloadSounds(){ // decode/preload demo bank so first KeyOn is not late
  if(/^https?:$/.test(location.protocol)&&ensureAC()){
    for(const prog in soundFiles)loadBuffer(+prog).catch(()=>{});
  }else{ // file:// HTMLAudio pool (clone on KeyOn)
    for(const prog in soundFiles)if(!audioPool[prog]){
      try{const a=new Audio(soundFiles[prog]);a.preload='auto';a.load();audioPool[prog]=a;}catch(e){}
    }
  }
}
function keyOn(owner,id,prog,note,effVol,pan){
  if(sndVoices.length+detachedVoices.filter(v=>!v.ended).length>=32){ // r25 PlaySnd_old counts digi voices
    sndLog.push({id,prog,note,played:false,why:'voice-table-full'});return null;}
  // erase_voice_table(owner): old entry detached, its sound keeps playing
  const old=owner>=-1?voiceOf(owner):null;if(old)detachVoice(old);
  const v={owner,id,prog,note,pan,effVol,volSnd:127,working:!!(SND_FLAGS[id]&0x10),
    ended:false,mutedOnce:false,src:null,audio:null,gainL:null,gainR:null};
  if(owner===-2)detachedVoices.push(v);else sndVoices.push(v); // PlaySnd_old: obj=-2, cleared from table next manage
  const rate=note===60?1:Math.pow(2,(note-54.5)/12); // hifi.c KeyOn (54.5 derived)
  const lp=soundLoop[prog];
  const startFallback=()=>{
    if(v.ended)return;
    try{
      const a=audioPool[prog]?audioPool[prog].cloneNode():new Audio(soundFiles[prog]);v.audio=a;
      a.playbackRate=rate;
      if(lp)a.addEventListener('timeupdate',()=>{
        const end=(lp.start+lp.len)/11025;if(a.currentTime>=end)a.currentTime=lp.start/11025;});
      a.addEventListener('ended',()=>{v.ended=true;});
      if(settings.stereo&&pan!==64&&/^https?:$/.test(location.protocol)){
        try{const ac=ensureAC();const src=ac.createMediaElementSource(a);
          v.gainL=ac.createGain();v.gainR=ac.createGain();
          const merger=ac.createChannelMerger(2);
          src.connect(v.gainL);src.connect(v.gainR);
          v.gainL.connect(merger,0,0);v.gainR.connect(merger,0,1);
          merger.connect(ac.destination);}catch(e){v.gainL=v.gainR=null;}
      }
      applyVoiceGain(v);
      const pr=a.play();if(pr)pr.catch(()=>{});
    }catch(e){v.ended=true;}
  };
  if(ensureAC()&&/^https?:$/.test(location.protocol)){ // file:// fetch is blocked; HTMLAudio fallback
    if(sndAC.state==='suspended')sndAC.resume().catch(()=>{});
    loadBuffer(prog).then(buf=>{
      if(v.ended)return;
      const src=sndAC.createBufferSource();src.buffer=buf;src.playbackRate.value=rate;
      if(lp){src.loop=true;src.loopStart=lp.start/11025;src.loopEnd=(lp.start+lp.len)/11025;}
      v.gainL=sndAC.createGain();v.gainR=sndAC.createGain();
      const merger=sndAC.createChannelMerger(2);
      src.connect(v.gainL);src.connect(v.gainR);
      v.gainL.connect(merger,0,0);v.gainR.connect(merger,0,1);
      merger.connect(sndAC.destination);
      src.onended=()=>{v.ended=true;};
      v.src=src;applyVoiceGain(v);src.start();
    }).catch(startFallback);
  }else startFallback();
  sndLog.push({id,prog,note,vol:Math.round(effVol/127*100)/100,pan,played:true});
  return v;
}
function ownerIdOf(opt){
  if(opt.obj)return opt.obj.idx;
  if(opt.owner===undefined||opt.owner==='ray')return -1;
  if(typeof opt.owner==='number')return opt.owner;
  const m=/^obj(\d+)$/.exec(opt.owner);return m?+m[1]:-1;
}
function objOf(owner,opt){
  if(opt&&opt.obj)return opt.obj;
  return owner>=0&&level?objects[owner]:null;
}
function panOf(owner,opt){ // sound.c get_pan_snd: x=offset_bx+screen_x
  let x;
  if(owner===-1)x=(player.x+10)-cam.x+8; // ray centre screen_x+offset_bx
  else{
    const o=objOf(owner,opt);
    if(o)x=o.x+o.offsetBX-cam.x+8;
    else if(opt&&opt.x!==undefined)x=opt.x-cam.x+8;
    else x=160;
  }
  if(x>416)return 127;
  if(x>=-96)return Math.max(0,Math.min(127,(x+96)>>2));
  return 0;
}
function volOf(owner,opt){ // sound.c get_vol_snd: anim-pos centre vs ray centre
  const o=objOf(owner,opt);let cx,cy;
  if(o){const fr=objFrameRect(o)||[0,0,32,32];
    // GET_ANIM_POS flip: x=obj.x+2*offset_bx-frame.x-w
    cx=(o.flip?o.x+2*o.offsetBX-fr[0]-fr[2]:o.x+fr[0])+(fr[2]>>1);cy=o.y+fr[1]+(fr[3]>>1);}
  else if(opt&&opt.x!==undefined){cx=opt.x;cy=opt.y;}
  else return 127;
  const vol=127-((Math.abs(cy-(player.y+48)+40)+Math.abs(cx-(player.x+10)))>>2);
  return Math.max(0,vol);
}
function effVolOf(id,volSnd){return (volumeSnd()*volSnd*HARD_SND[id][2])>>14;}
function playSound(id,opt){
  opt=opt||{};
  if(!settings.sound||id===undefined||id===null||id<0||id>255)return;
  const owner=ownerIdOf(opt);
  if(owner===-1&&id!==15)indiceRayWait=0;
  const prevId=lastSnd(owner);
  const prevFlags=prevId>=0?SND_FLAGS[prevId]:0;
  if(prevId!==id&&(prevFlags&8)){ // flag8: erase that owner's pile+voice only
    erasePile(owner);
    const v=sndVoices.find(q=>q.owner===owner&&q.id===prevId&&!q.ended);
    if(v)keyOff(v);
  }
  let played=false,why=null,prog=null,note=null,pan=64,volSnd=127;
  if(id!==0&&!(id===prevId&&!(SND_FLAGS[id]&4))){ // duplicate suppression
    if(owner===-1){pan=panOf(-1,opt);volSnd=127;}
    else{pan=panOf(owner,opt);
      volSnd=(SND_FLAGS[id]&1)?volOf(owner,opt):127;}
    const entry=HARD_SND[id];prog=entry[1];note=entry[0];
    const o=objOf(owner,opt);
    if(id===53&&((o&&o.type===238)||opt.type===238))note=HARD_SND[0][0];
    else if(id===47){ // both branches vol=127; world5 uses hard[170]
      volSnd=127;
      const src=(level&&level.world===5)?HARD_SND[170]:HARD_SND[47];
      prog=src[1];note=src[0];
    }else if(id===15){
      indiceRayWait++;
      if(indiceRayWait>2)indiceRayWait=0;else{prog=255;why='idle-gate';}
      erasePile(-1); // unconditional (only ray pile)
    }else if(id===80){
      indiceTrzWait++;
      if(indiceTrzWait>1)indiceTrzWait=0;else{prog=255;why='trz-gate';}
    }else if(id===14){
      const sub=opt.subEtat!==undefined?opt.subEtat:(o?o.sub:undefined);
      const notSndWiz=[0,2,4,5,7,9,11,12];const k=sub-24;
      if(k>=0&&k<8)note=HARD_SND[14][0]+notSndWiz[k];
    }else if(id===55||id===57||id===103){prog=-1;why='dos-no-sample';}
    if(prog===-1||prog===255){why=why||'prog-none';}
    else if(!soundFiles[prog]){why='prog-not-in-demo-bank';}
    else if((FRAME_SND[id]||0)===0){
      erasePile(owner);
      const v=keyOn(owner,id,prog,note,effVolOf(id,volSnd),pan);
      if(v){v.volSnd=volSnd;played=true;}
    }else{ // pile path
      nettoiePile();erasePile(owner);
      const entry2={owner,id,prog,note,volSnd,pan,
        endTime:mapTime+FRAME_SND[id],bis:!!SND_BIS[id],opt}; // pile end_time=map_time+frame_snd
      if(sndQueue.length<10)sndQueue.push(entry2);
      else sndQueue[9]=entry2; // pt_pile_snd<9 ++: full overwrites last slot
      played=true;why='pile';
      sndLog.push({id,prog,note,pan,played:false,why:'pile-queued'});
    }
  }else why=id===0?'clear-history':'duplicate';
  if(!played&&why!=='pile')sndLog.push({id,prog:prog===255?null:prog,note,played:false,why});
  writeHistory(owner,id); // every call, incl. suppressed/gated/prog255/id0
}
function playSoundOld(id){ // sound.c PlaySnd_old: pan64, vol>>7, owner -2
  if(!settings.sound||id<0||id>255)return;
  const prog=HARD_SND[id][1];
  if(prog===255||!soundFiles[prog]){
    sndLog.push({id,prog:prog===255?null:prog,played:false,why:'old-no-prog'});return;}
  const eff=(volumeSnd()*HARD_SND[id][2])>>7;
  const v=keyOn(-2,id,prog,HARD_SND[id][0],eff,64);
  if(v)v.volSnd=64;
}
function managedVol(owner,id){ // get_managed_sound_volume: flags&1 && flags&2
  if(owner===-1)return 127;
  return ((SND_FLAGS[id]&1)&&(SND_FLAGS[id]&2))?volOf(owner,null):127;
}
function setVol(owner){ // sound.c setvol: pile first (KeyOn uses stored pile pan), then voice
  const pi=sndQueue.findIndex(q=>q.owner===owner);
  if(pi>=0){
    const q=sndQueue[pi];
    q.volSnd=managedVol(owner,q.id);
    if(q.endTime===mapTime){ // exact frame only; expired piles are nettoie'd
      const v=keyOn(owner,q.id,q.prog,q.note,effVolOf(q.id,q.volSnd),q.pan);
      if(v)v.volSnd=q.volSnd;
      if(q.bis&&SND_BIS[q.id]){ // bis rewrites the pile entry in place
        const orig=q.id,next=SND_BIS[orig];
        q.id=next;q.prog=HARD_SND[next][1];q.note=HARD_SND[next][0];
        q.endTime=mapTime+(FRAME_SND_BIS[orig]||0);q.bis=false;
      }else sndQueue.splice(pi,1);
    }
  }
  const v=voiceOf(owner);
  if(v){
    v.volSnd=managedVol(owner,v.id);
    if(v.working){v.effVol=effVolOf(v.id,v.volSnd);v.mutedOnce=false;applyVoiceGain(v);}
  }
}
function setPan(owner){ // sound.c setpan: voice found -> update voice pan and RETURN (pile pan kept)
  const pan=owner===-1?64:panOf(owner,null);
  const v=voiceOf(owner);
  if(v){
    v.pan=pan;
    if(v.working){v.effVol=effVolOf(v.id,v.volSnd);v.mutedOnce=false;applyVoiceGain(v);}
    return;
  }
  const q=sndQueue.find(q=>q.owner===owner);
  if(q)q.pan=pan;
}
function manageSnd(){ // sound.c manage_snd, before DO_MOTEUR, skipped when gele==1
  for(let i=detachedVoices.length-1;i>=0;i--)
    if(detachedVoices[i].ended)detachedVoices.splice(i,1);
  for(const v of[...sndVoices]){
    const inactive=v.owner>=0&&(!level||v.owner>=objects.length||!objects[v.owner].active);
    if(v.ended||inactive||v.owner===-2){
      if(v.id>=0&&(SND_FLAGS[v.id]&0x10)){ // working: KeyOff + history -1
        for(let j=0;j<20;j++)if(stkObj[j]===v.owner){stkSnd[j]=-1;break;}
        keyOff(v);
      }else if(v.ended){const i=sndVoices.indexOf(v);if(i>=0)sndVoices.splice(i,1);}
      else detachVoice(v); // table cleared, sound plays out, slot reusable
      continue;
    }
    if(v.owner>=0&&level&&objects[v.owner]&&objects[v.owner].active){setVol(v.owner);setPan(v.owner);}
  }
  for(const q of[...sndQueue]){
    if(q.owner===-1){setVol(-1);setPan(-1);}
    else if(level&&objects[q.owner]&&objects[q.owner].active){setVol(q.owner);setPan(q.owner);}
  }
}
function updateSoundQueue(){manageSnd();} // kept name for step()
addEventListener('pointerdown',()=>{audioUnlocked=true;if(ensureAC()&&sndAC.state==='suspended')sndAC.resume().catch(()=>{});},{once:true});
addEventListener('keydown',()=>{audioUnlocked=true;if(ensureAC()&&sndAC.state==='suspended')sndAC.resume().catch(()=>{});},{once:true});

// ---------- input ----------
let KEYMAP={};
function buildKeymap(){KEYMAP={ControlRight:'jump',Space:'jump',KeyZ:'jump',AltRight:'fist',KeyC:'fist',
  Enter:'enter',Escape:'esc',KeyP:'esc'}; // extra aliases: non-original adaptation, game layer only (r27F D14)
  for(const k in KEY_BINDINGS)KEYMAP[KEY_BINDINGS[k]]=k;}
buildKeymap();
// r27F D14 default_key(): menus always use original defaults (arrows/Ctrl/Alt/X,
// Valid=Enter/Space, Select=Esc hard-coded); custom bindings apply in game only.
const KEYMAP_MENU={ArrowLeft:'left',ArrowUp:'up',ArrowRight:'right',ArrowDown:'down',
  ControlLeft:'jump',ControlRight:'jump',AltLeft:'fist',AltRight:'fist',KeyX:'face',
  Enter:'enter',Space:'enter',Escape:'esc'};
const pressedCodes={};let lastPressSrc='',escLatch=false,escPending=false,inPause=false,pendingBindings=null;
// r13 F05: each logical key tracks its physical sources (keyboard code /
// touch pointer aggregate); the key is down while any source holds it, so
// releasing Ctrl while Space is held (or touch while keyboard held) no
// longer fakes a release. onPress/onRelease fire only on transitions.
const keySources={};
function setKeySource(key,src,down){
  let set=keySources[key];if(!set)set=keySources[key]=new Set();
  const was=set.size>0;
  if(down)set.add(src);else set.delete(src);
  const now=set.size>0;keys[key]=now;
  const el=document.getElementById(KEY_EL[key]);
  if(el)el.classList.toggle('on',now);
  if(now&&!was){lastPressSrc=src;onPress(key);} // r27F D12 touch Valid exemption source
  if(!now&&was)onRelease(key);
}
// r13 F06: blur / panel open must run release semantics and cancel a
// charge (otherwise the next step auto-throws) and drop stale presses.
function clearAllKeys(){
  for(const k in keySources){
    const was=keySources[k].size>0;keySources[k].clear();keys[k]=false;
    const el=document.getElementById(KEY_EL[k]);if(el)el.classList.remove('on');
    if(was)onRelease(k);
  }
  for(const k in keys)keys[k]=false;
  if(typeof player!=='undefined'&&player){
    if(player.charge>0){player.charge=0;player.chargeAge=0;}
    player.jumpPressed=false;player.fistPressed=false;player.facePressed=false;
  }
}
addEventListener('keydown',e=>{
  if(keyCapture){e.preventDefault();
    if(e.repeat)return; // r27F D15 held Valid repeat must not self-bind (RESET_ALL_TOUCHE)
    if(e.code==='Escape'){keyCapture=null;buttonReleasedMenu=0;return;} // cancel (adaptation, marked)
    // r27F D15 only keys with an original description are bindable; others keep waiting
    if(!/^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down)|Control(Left|Right)|Alt(Left|Right)|Shift(Left|Right)|Space|Enter|Tab|Backspace|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Backslash|Backquote)$/.test(e.code))return;
    (pendingBindings||KEY_BINDINGS)[keyCapture]=e.code; // r27F D16 edit copy only, applied on exit
    keyCapture=null;buttonReleasedMenu=0;return;} // DO_COMMANDE_KEY key_select
  if(panelOpen){if(e.code==='Escape'){e.preventDefault();togglePanel(false);}return;}
  const k=(screen==='game'?KEYMAP:KEYMAP_MENU)[e.code];if(!k)return; // r27F D14
  e.preventDefault();
  if(e.repeat)return;
  pressedCodes[e.code]=k;
  setKeySource(k,'kbd:'+e.code,true);
});
addEventListener('keyup',e=>{const k=pressedCodes[e.code]||KEYMAP[e.code]||KEYMAP_MENU[e.code];
  delete pressedCodes[e.code];
  if(k==='esc')escLatch=false; // r27F D23 release clears latch
  if(k){e.preventDefault();setKeySource(k,'kbd:'+e.code,false);}});
addEventListener('blur',()=>clearAllKeys());
document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='game'&&!panelOpen&&canOpenOptions())openOptions(true);}); // non-original auto-pause, same gates as Esc (S09)
cv.addEventListener('contextmenu',e=>e.preventDefault());
// round 13: circular virtual joystick (user-requested presentation) +
// action buttons track pointers
// individually so direction+jump+fist can be held at the same time.
const KEY_EL={left:'t-left',right:'t-right',up:'t-up',down:'t-down',
  jump:'t-jump',fist:'t-fist',face:'t-face',esc:'t-pause'};
function setKey(key,down,src){if(key==='esc'&&!down)escLatch=false;setKeySource(key,src||'touch',!!down);} // r13 F05; r27F D23
function markTouch(){touchMode=true;document.body.classList.add('touch');}
function bindButton(id,key){
  const el=document.getElementById(id);if(!el)return;
  const pointers=new Set();
  const sync=()=>setKey(key,pointers.size>0,'btn:'+key);
  el.addEventListener('pointerdown',e=>{e.preventDefault();markTouch();
    try{el.setPointerCapture(e.pointerId);}catch(_){}
    pointers.add(e.pointerId);sync();});
  const off=e=>{e.preventDefault();pointers.delete(e.pointerId);sync();};
  el.addEventListener('pointerup',off);
  el.addEventListener('pointercancel',off);
  el.addEventListener('lostpointercapture',off);
  el.addEventListener('contextmenu',e=>e.preventDefault());
}
['t-jump','t-fist','t-face','t-pause'].forEach(id=>
  bindButton(id,{'t-jump':'jump','t-fist':'fist','t-face':'face','t-pause':'esc'}[id]));
(function bindJoystick(){ // round13 user request: circular virtual joystick (presentation, not original)
  const pad=document.getElementById('dpad');if(!pad)return;
  const stick=document.getElementById('stick');
  let activeId=null;
  window.__joy={dx:0,dy:0,dirs:{left:false,right:false,up:false,down:false},active:false};
  function apply(e){
    const r=pad.getBoundingClientRect(),rad=r.width/2;
    let dx=(e.clientX-(r.left+rad))/rad, dy=(e.clientY-(r.top+rad))/rad;
    const len=Math.hypot(dx,dy);
    if(len>1){dx/=len;dy/=len;}
    const dead=0.30, th=0.38;
    const dirs={left:dx<-th,right:dx>th,up:dy<-th,down:dy>th};
    if(len<dead){dirs.left=dirs.right=dirs.up=dirs.down=false;}
    for(const k in dirs)setKey(k,dirs[k],'joystick');
    const maxOff=rad*0.34;
    if(stick)stick.style.transform='translate(calc(-50% + '+(dx*maxOff).toFixed(1)+'px), calc(-50% + '+(dy*maxOff).toFixed(1)+'px))';
    window.__joy={dx:+dx.toFixed(3),dy:+dy.toFixed(3),dirs,active:true};
  }
  function reset(){
    activeId=null;pad.classList.remove('active');
    for(const k of['left','right','up','down'])setKey(k,false,'joystick');
    if(stick)stick.style.transform='translate(-50%,-50%)';
    window.__joy={dx:0,dy:0,dirs:{left:false,right:false,up:false,down:false},active:false};
  }
  pad.addEventListener('pointerdown',e=>{e.preventDefault();markTouch();
    if(activeId!==null)return;
    activeId=e.pointerId;pad.classList.add('active');
    try{pad.setPointerCapture(e.pointerId);}catch(_){}
    apply(e);});
  pad.addEventListener('pointermove',e=>{
    if(e.pointerId!==activeId)return;
    e.preventDefault();apply(e);});
  const off=e=>{if(e.pointerId!==activeId)return;e.preventDefault();reset();};
  pad.addEventListener('pointerup',off);
  pad.addEventListener('pointercancel',off);
  pad.addEventListener('lostpointercapture',off);
  pad.addEventListener('contextmenu',e=>e.preventDefault());
})();
if(matchMedia('(pointer:coarse)').matches)document.body.classList.add('touch');
cv.addEventListener('pointerdown',e=>{
  const r=cv.getBoundingClientRect();
  tapAt((e.clientX-r.left)/r.width*viewW-viewHalf,(e.clientY-r.top)/r.height*VH);
});
function onRelease(k){
  if(k==='jump'&&screen==='game'){player.jumpHeld=false; // r11-48 button_released: helico 2->3 on release (RAY_IN_THE_AIR increments), else 1
    if(player.buttonReleased===2)player.buttonReleased=3;else if(player.buttonReleased===0)player.buttonReleased=1;}
}

const TITLE_MENU=['/start/','/options/','/credits/','/exit/']; // INIT_GENERAL_CHOICE nbre=4 exit=3
const TITLE_Y=[30,60,155,185];
function canOpenOptions(){ // DO_MAIN_LOOP_PC_NORMAL Esc gates (S09)
  return screen==='game'&&nbFade===0&&gele===0&&player.deadT===0&&player.winT===0&&!continueState;}
function openOptions(inGame){optionsInGame=!!inGame;
  pendingOpt={music:settings.music,volume:optionsJeu.volume}; // r27F D10 pending starts from committed // options (pending) vs options_jeu (committed)
  menuSel=inGame?6:5;screen='options';buttonReleasedMenu=0;menuCompteur=0; // cursor starts on exit
  if(inGame){startFreezeSnd();mapTimePause=0;}}
function closeOptions(commit){ // END_OPTIONS_SCREEN: commit only via exit (or fin_du_jeu), Esc cancels
  if(commit&&pendingOpt){settings.music=pendingOpt.music;optionsJeu.volume=pendingOpt.volume;rajEnvSound(pendingOpt.volume); // r27F D10 commit point
    settings.sound=true;persistConfig();} // r25 volume0 flow
  else if(pendingOpt){rajEnvSound(optionsJeu.volume);settings.sound=true;} // r25 volume0 flow restore
  pendingOpt=null;
  if(optionsInGame){screen='game';stopFreezeSnd();buttonReleasedMenu=1;escLatch=!!keys.esc;keys.esc=false;} // r27F D23 held Esc must not reopen (RESET_ALL_TOUCHE)
  else{screen='title';menuSel=0;} // r25 title cursor 0
  optionsInGame=false;}
function optionRows(){const r=[['music',pendingOpt&&pendingOpt.music?'on':'off'],['sound',''],
  ['/setup keys/',''],['/setup pad/',''],['/graphics details/','']];
  if(optionsInGame)r.push(['/quit game/','']);
  r.push(['/exit/','']);return r;} // language_txt[190..195]+exit; non-game quit row replaced by exit
const GFX_ROWS=['/video mode/','/screen size/','/frequency/','/status bar/','/with background/','/differential scrolling/','/exit/'];
function gfxRowIdx(){return optionsInGame?[1,2,3,6]:[0,1,2,3,4,5,6];} // r27F D17 InitParamGraphicScreen first/exit by in-game
function gfxValue(i){if(!pendingGfx)return'';
  return['pci1',''+(3-pendingGfx.sizeScreen),['max','60','50'][pendingGfx.frequence],
    pendingGfx.fixon?'on':'off',pendingGfx.background?'on':'off',pendingGfx.scrollDiff?'on':'off',''][i];}
function blocLimInset(){const v=(pendingGfx&&(screen==='graphics'||screen==='videomode'))?pendingGfx.sizeScreen:sizeScreen;
  return v*8;} // r27F D19 partial/derived: SizeScreen -> Bloc_lim inset (8px/step, exact TabW values unresolved); preview via pendingGfx, cancel restores. Wide-screen extension unaffected.
function effectiveFrequence(){return(pendingGfx&&(screen==='graphics'||screen==='videomode'))?pendingGfx.frequence:frequence;} // r27F D20 preview/cancel
function openGraphics(){pendingGfx={sizeScreen,frequence,fixon:settings.fixon,
  background:settings.background,scrollDiff:settings.scrollDiff};
  screen='graphics';menuSel=6;buttonReleasedMenu=0;menuCompteur=0;} // cursor on exit (adapted row set)
function closeGraphics(commit){if(commit&&pendingGfx){sizeScreen=pendingGfx.sizeScreen;frequence=pendingGfx.frequence;
    settings.background=pendingGfx.background;settings.scrollDiff=pendingGfx.scrollDiff;resetBande();
    settings.fixon=true; // HUD resident user requirement overrides fixon commit (partial S06)
    persistConfig();}
  pendingGfx=null;screen='options';menuSel=optionRows().length-1;buttonReleasedMenu=0;} // r25 return cursor exit
const KEY_ROWS=[['left','left'],['up','up'],['right','right'],['down','down'],['jump','jump'],['fist','fist'],['action','face']];
function askConfirm(text,action){confirmState={text,action,sel:1};} // confirmation_msg pos_YN=1 default No
function doConfirmYes(){const a=confirmState.action;confirmState=null;
  if(a==='exitTitle'){finDuJeu=true;screen='exited';} // fin_du_jeu=fin_de_rayman=1; browser adaptation screen
  else if(a==='quitGame'){writeCurrentSlot(levelIdx); // r27F D02 quit -> title (pcmain.c:329-333), not continue screen
    if(pendingOpt){settings.music=pendingOpt.music;optionsJeu.volume=pendingOpt.volume;rajEnvSound(pendingOpt.volume);} // r25 quit commits pending; r27F D10
    stopFreezeSnd();optionsInGame=false;pendingOpt=null;exitMenu=false;finDuJeu=false;screen='title';menuSel=0;}
  else if(a==='eraseSave'){const s=loadSaveSlots();s[saveSel]=null;storeSaveSlots(s);}
  else if(a==='copySave'){const s=loadSaveSlots();if(saveCopyFrom>=0&&s[saveCopyFrom]){
    s[saveSel]=JSON.parse(JSON.stringify(s[saveCopyFrom]));storeSaveSlots(s);}saveCopyFrom=-1;}}
function enterContinueOrTitle(){ // r27F D02 continue screen only when lives==0 (display.c DO_CONTINUE)
  if(lives<=0)startContinue();else{screen='title';menuSel=0;}}
function startContinue(){ // r27R-27 INIT_CONTINUE (worldmap.c:1239)
  continueState={t:continues>0?10:255,frames:0,phase:continues>0?'wait':'over',cheatStep:0,
    raySub:continues>0?24:(horloge[20]>10?52:51),rayFrame:0,
    rayX:continues>0?225-80:80-80,rayFlip:false,clockSub:0,clockFrame:0,
    mapAlive:false,mapFrame:0,mapTimer:0,loopNb:0,accepted:false,deducted:false};
  screen='continue';}
function continueAcceptAnim(){ // MAIN_CONTINUE_PRG Valid only sub25..27
  const cs=continueState;
  if(!cs||cs.phase!=='wait'||cs.accepted||cs.raySub<25||cs.raySub>27)return false;
  cs.accepted=true;
  if(cs.mapTimer!==128)cs.mapAlive=true;
  cs.mapFrame=0;playSoundOld(216);
  if(cs.raySub===27){cs.raySub=29;cs.rayFlip=true;}else cs.raySub=31;
  cs.rayFrame=0;cs.clockSub=1;cs.clockFrame=0;
  return true;}
function updateContinue(){ // MAIN_CONTINUE_PRG / MAIN_NO_MORE_CONTINUE_PRG per logic frame
  const cs=continueState;if(!cs)return;
  horloges(); // horloges(1)
  const rst=stateOf(1,0,3,cs.raySub);
  if(rst){
    let vx=instantSpeed(cs.rayFlip?rst.right:rst.left);
    if(cs.raySub===25&&cs.rayX+80<70){cs.raySub=26;cs.rayFrame=0;}
    else if(cs.raySub===26&&cs.rayFrame>6)vx=0;
    else if(cs.raySub===27){if(++cs.loopNb===60){cs.loopNb=0;cs.t--;
      if(cs.t<0){endContinueToTitle();return;}}}
    else if(cs.raySub===28){if(cs.rayFrame>40){acceptContinue();return;}
      if(cs.rayFrame>16)vx=0;}
    else if(cs.raySub===29){cs.rayFlip=true;
      if(cs.rayFrame<64)vx=0;}
    else if(cs.raySub===30&&cs.rayFrame>0&&cs.rayX+80>175&&cs.rayFrame>=0){/* EOA below */}
    const moveGate=horloge[2]!==0||cs.raySub!==25; // if(horloge[2]!=0||sub!=25){x+=speed;DO_ANIM}
    if(moveGate)cs.rayX+=vx;
    // DO_ANIM ray
    const g=getDES(1,1),a=g.des.anims[rst.anim],spd=rst.animSpeed&15;
    if(moveGate&&spd!==0&&horloge[spd]===0)cs.rayFrame++;
    if(a&&cs.rayFrame>=a.frames){
      if(cs.phase==='over'){endContinueToTitle();return;} // EOA -> fin_continue
      if(cs.raySub===29&&cs.rayX+80>180){cs.raySub=28;cs.rayFrame=0;}
      else if(cs.raySub===30&&cs.rayX+80>175){cs.raySub=28;cs.rayFrame=0;}
      else{cs.raySub=rst.nextSub;cs.rayFrame=0;
        if(cs.raySub===29)cs.rayFlip=true;}
    }
  }
  const cst=stateOf(1,3,0,cs.clockSub);
  if(cst){const g=getDES(1,7),a=g.des.anims[cst.anim],spd=cst.animSpeed&15;
    if(spd!==0&&horloge[spd]===0)cs.clockFrame++;
    if(a&&cs.clockFrame>=a.frames){cs.clockSub=cst.nextSub;cs.clockFrame=0;}}
  if(cs.mapAlive){ // mapobj DO_ANIM 5/20 spd2; EOA deducts continue (unless cheat timer128)
    if(horloge[2]===0)cs.mapFrame++;
    const g=getDES(1,4),a=g.des.anims[21];
    if(a&&cs.mapFrame>=a.frames){cs.mapAlive=false;
      if(cs.mapTimer!==128&&!cs.deducted){continues=Math.max(0,continues-1);cs.deducted=true;}}}
}
function acceptContinue(){if(!continueState||continueState.phase!=='wait')return;
  if(!continueState.deducted&&!continueState.cheatFree)continues=Math.max(0,continues-1); // r27R-27 deducted at mapobj EOA
  lives=3;player.hp=2;player.maxHp=2;finDuJeu=false;exitMenu=false;
  finContinue=1;continueState=null;if(save1)save1.saveObjIdx=-1;departLevel=1;startLevel(levelIdx,false);finContinue=0; // r27F D03 continue clears only save_obj_id; is_just_saved/snapshot kept, startLevel restores save1 (worldmap.c:1395, moteur.c:2466)
  writeCurrentSlot(levelIdx);}
function endContinueToTitle(){continueState=null;finDuJeu=false;exitMenu=false;screen='title';menuSel=0;}
function startFromSlot(){currentSaveSlot=saveSel;
  // R17 user requirement: START always begins at level 1 (index 0).
  // Root cause of "level order changed": a residual save slot (written on
  // advance/quit/continue) resumed at its stored level (e.g. JUNGLE/RAY9,
  // the 2nd demo excerpt), so a fresh START appeared to skip level 1.
  // Stored slot progress no longer decides the starting level; the slot is
  // (Deviation from original save-resume, user-directed; r27F D26 slot write deferred.)
  unlockedLevel=0;levelSel=0;departLevel=1;startLevel(0,true);} // r27F D26 START must not overwrite slot before play; write happens on advance/quit/continue
function onPress(k,repeat){
  if(screen!=='game'&&nbFade>0&&(k==='enter'||k==='jump'||k==='fist'))return; // r25 Valid nb_fade==0
  const validOk=buttonReleasedMenu===1||/^(btn:|joystick|tap)/.test(lastPressSrc); // r27F D12 button_released gate (touch Valid exempt, adaptation)
  if(screen==='title'&&(k==='up'||k==='down'))tempsDemo=0; // r27F D24 reset points only (menu.c DO_COMMANDE_GENERAL)
  if(screen==='saves'&&['up','down','left','right'].includes(k))tempsDemo=0;
  if(confirmState){if(k==='left'||k==='right'){confirmState.sel^=1;playSoundOld(68);}
    else if((k==='enter'||k==='jump'||k==='fist')&&validOk){playSoundOld(69); // r27F D12 confirm button_released
      if(confirmState.sel===0)doConfirmYes();else{confirmState=null;saveCopyFrom=-1;}}
    else if(k==='esc'||k==='face'){confirmState=null;saveCopyFrom=-1;playSoundOld(77);}return;}
  if(msgBox){if(k==='enter'||k==='jump'||k==='fist'||k==='esc'||k==='face')msgBox=null;return;}
  if(screen==='title'){
    if(k==='up'){menuSel=(menuSel+TITLE_MENU.length-1)%TITLE_MENU.length;playSoundOld(68);}
    if(k==='down'){menuSel=(menuSel+1)%TITLE_MENU.length;playSoundOld(68);}
    if(k==='esc')askConfirm('/return to dos !/are you sure ?/','exitTitle'); // Select key
    if((k==='enter'||k==='jump'||k==='fist')&&!repeat&&validOk){playSoundOld(69);activateTitle();} // r27F D12
  }else if(screen==='saves'){
    if(k==='up'){saveSel=(saveSel+2)%3;playSoundOld(68);}
    if(k==='down'){saveSel=(saveSel+1)%3;playSoundOld(68);}
    if(k==='left'&&saveCopyFrom<0){saveAction=(saveAction+2)%3;playSoundOld(68);} // r25 copy locks action
    if(k==='right'&&saveCopyFrom<0){saveAction=(saveAction+1)%3;playSoundOld(68);}
    if(k==='esc'||k==='face'){screen='title';menuSel=0;playSoundOld(77);}
    if((k==='enter'||k==='jump'||k==='fist')&&!repeat&&validOk){playSoundOld(69);tempsDemo=0; // r27F D12/D24
      if(saveAction===2)startFromSlot();
      else if(saveAction===1){if(loadSaveSlots()[saveSel])askConfirm('/do you really want to erase/this game ?/','eraseSave');}
      else{ // copy: first press picks source, second picks destination (confirm overwrite)
        if(saveCopyFrom<0){if(loadSaveSlots()[saveSel])saveCopyFrom=saveSel;}
        else if(saveCopyFrom===saveSel){saveCopyFrom=-1;playSoundOld(77);} // r25 same-slot copy cancels
        else if(saveCopyFrom!==saveSel){
          if(loadSaveSlots()[saveSel])askConfirm('/do you really want to erase/the previously saved game ?/','copySave');
          else doConfirmYesCopy();}}}
  }else if(screen==='options'){
    const rows=optionRows(),exitI=rows.length-1;
    if(k==='up'&&!keys.left&&!keys.right){menuSel=(menuSel+rows.length-1)%rows.length;playSoundOld(68);}
    if(k==='down'&&!keys.left&&!keys.right){menuSel=(menuSel+1)%rows.length;playSoundOld(68);}
    if(menuSel===0&&validOk&&((k==='left'||k==='right')&&!repeat||((k==='enter'||k==='jump'||k==='fist')&&!repeat))){ // r27F D11/D12 music button_released, no long-press toggle
      pendingOpt.music=!pendingOpt.music;playSoundOld(68);}
    else if(menuSel===1&&(k==='left'||k==='right')){
      const nv=pendingOpt.volume+(k==='left'?-1:1);
      if(nv>=0&&nv<=20){playSoundOld(68);pendingOpt.volume=nv;rajEnvSound(pendingOpt.volume);}} // r25 preview old volume, boundary silent
    else if((k==='enter'||k==='jump'||k==='fist')&&!repeat&&validOk){ // r27F D12
      if(menuSel===2){screen='keys';menuSel=8;buttonReleasedMenu=0;pendingBindings=Object.assign({},KEY_BINDINGS);playSoundOld(69);} // r27F D16 copy
      else if(menuSel===3){msgBox='/no joystick detected !/check if cable is connected/';playSoundOld(77);}
      else if(menuSel===4){openGraphics();playSoundOld(69);}
      else if(optionsInGame&&menuSel===5)askConfirm('/do you really want/to quit the game ?/','quitGame');
      else if(menuSel===exitI){playSoundOld(69);closeOptions(true);}}
    if(k==='esc'||k==='face'){playSoundOld(77);closeOptions(false);} // Select: cancel, no commit
  }else if(screen==='graphics'){
    const rows=gfxRowIdx(); // r27F D17 in-game row set excludes video/background/scrollDiff
    if(k==='up'||k==='down'){const i=Math.max(0,rows.indexOf(menuSel));
      menuSel=rows[(i+(k==='up'?rows.length-1:1))%rows.length];playSoundOld(68);}
    if(validOk&&!repeat&&(k==='left'||k==='right'||k==='enter'||k==='jump'||k==='fist')){ // r27F D11/D12 button_released, no repeat toggle
      const d=k==='left'?-1:1,valid=(k==='enter'||k==='jump'||k==='fist');
      if(menuSel===0){if(valid){screen='videomode';menuSel=0;buttonReleasedMenu=0;playSoundOld(69);}} // r27F D18 Valid only, left/right silent
      else if(menuSel===1)pendingGfx.sizeScreen=(pendingGfx.sizeScreen-d+4)%4; // r25 SizeScreen left inc
      else if(menuSel===2)pendingGfx.frequence=(pendingGfx.frequence+d+3)%3;
      else if(menuSel===3)pendingGfx.fixon=!pendingGfx.fixon;
      else if(menuSel===4)pendingGfx.background=!pendingGfx.background;
      else if(menuSel===5)pendingGfx.scrollDiff=!pendingGfx.scrollDiff;
      else if(menuSel===6&&valid){playSoundOld(69);closeGraphics(true);return;}
      if(menuSel>=1&&menuSel<6)playSoundOld(68);}
    if(k==='esc'||k==='face'){playSoundOld(77);closeGraphics(false);}
  }else if(screen==='videomode'){ // r27F D18 menuEtape=10 pci1/pci2/vesa; Mode X not rendered (marked)
    if(k==='up'){menuSel=(menuSel+2)%3;playSoundOld(68);}
    if(k==='down'){menuSel=(menuSel+1)%3;playSoundOld(68);}
    if((k==='enter'||k==='jump'||k==='fist')&&!repeat&&validOk){
      if(menuSel===0){screen='graphics';menuSel=0;buttonReleasedMenu=0;playSoundOld(69);}
      else{msgBox='/not supported/in browser/';playSoundOld(77);}} // stays pci1, disclosed
    if(k==='esc'||k==='face'){screen='graphics';menuSel=0;buttonReleasedMenu=0;playSoundOld(77);}
  }else if(screen==='keys'){
    if(k==='up'){menuSel=(menuSel+8)%9;playSoundOld(68);}
    if(k==='down'){menuSel=(menuSel+1)%9;playSoundOld(68);}
    if((k==='enter'||k==='jump'||k==='fist')&&!repeat&&validOk){ // r27F D12
      if(!pendingBindings)pendingBindings=Object.assign({},KEY_BINDINGS);
      if(menuSel<7){keyCapture=KEY_ROWS[menuSel][1];playSoundOld(69);}
      else if(menuSel===7){Object.assign(pendingBindings,{left:'ArrowLeft',up:'ArrowUp',right:'ArrowRight',
        down:'ArrowDown',jump:'ControlLeft',fist:'AltLeft',face:'KeyX'});playSoundOld(69);} // r27F D16 copy only
      else{ // exit: duplicate check (DO_COMMANDE_KEY), then apply copy (END_KEY_SCREEN)
        const vals=KEY_ROWS.map(r=>pendingBindings[r[1]]);
        if(new Set(vals).size!==vals.length){msgBox='/same key used twice !/';playSoundOld(77);}
        else{Object.assign(KEY_BINDINGS,pendingBindings);pendingBindings=null;buildKeymap();
          screen='options';menuSel=optionRows().length-1;buttonReleasedMenu=0;playSoundOld(69);}}} // r25 keys return exit; r27F D09 no persist
    if(k==='esc'||k==='face'){pendingBindings=null;screen='options';menuSel=optionRows().length-1;playSoundOld(77);} // r27F D16 Esc discards copy
  }else if(screen==='credits'){
    if(k==='esc'||k==='enter'||k==='jump'||k==='fist'||k==='face'){screen='title';menuSel=2;creditVig=0;creditT=0;} // r27F D25 Valid/Select ends credits immediately (display.c:617-624)
  }else if(screen==='levels'){ // non-original level select (user-requested, hamburger/title retained)
    if(k==='up'){levelSel=(levelSel+D.levels.length)%(D.levels.length+1);playSoundOld(68);}
    if(k==='down'){levelSel=(levelSel+1)%(D.levels.length+1);playSoundOld(68);}
    if((k==='enter'||k==='jump'||k==='fist')&&!repeat){
      if(levelSel>=D.levels.length){screen='title';menuSel=0;}
      else{playSoundOld(69);departLevel=1;startLevel(levelSel,false);}} // r25 level select keeps progress like pancarte re-entry
    if(k==='esc'||k==='face'){screen='title';menuSel=0;playSoundOld(77);}
  }else if(screen==='game'){ // r27F D22 Esc recorded on edge, opened at step end (quick tap not lost)
    if(k==='esc'&&canOpenOptions())escPending=true;
    if(nbFade===0){ // r27F D21 but0-3pressed require nb_fade==0; no latch through fade
      if(k==='jump')player.jumpPressed=true;
      if(k==='fist')player.fistPressed=true;
      if(k==='face')player.facePressed=true;}
  }else if(screen==='pause'){openOptions(true); // legacy screen name -> in-game options
  }else if(screen==='continue'){
    const seq=['up','down','right','left']; // CHEAT_MODE_CONTINUE up/down/right/left -> 10
    if(continueState&&seq.includes(k)){ // r27F D06 mutually-exclusive joy dirs (input.c): opposite held = not pressed, must release previous
      const excl=(k==='up'&&!keys.down)||(k==='down'&&!keys.up)||(k==='right'&&!keys.left)||(k==='left'&&!keys.right);
      if(excl&&continueState.phase==='wait'&&continues<=3&&k===seq[continueState.cheatStep]){
        if(++continueState.cheatStep===4){continues=10;continueState.cheatStep=0;continueState.cheatFree=true;
          continueState.mapAlive=true;continueState.mapTimer=128;continueState.mapFrame=0;}} // CHEAT_MODE_CONTINUE
      else if(excl)continueState.cheatStep=k==='up'?1:0;}
    if(k==='enter'||k==='jump'||k==='fist'||k==='esc'||k==='face'){
      if(continueState&&continueState.phase==='wait')continueAcceptAnim(); // r27R-27 only sub25..27
      else if(k==='esc')endContinueToTitle();} // r27F D05 game over: Select/EOA only (worldmap.c:1482-1490); touch pause=esc
  }else if(screen==='complete'){ // R16 demo end screen -> level select
    if(k==='enter'||k==='jump'||k==='fist'||k==='esc'||k==='face'){screen='levels';levelSel=0;} // R17: back to level 1 default
  }else if(screen==='gameover'){endContinueToTitle();
  }else if(screen==='exited'){finDuJeu=false;screen='title';menuSel=0;}
}
function doConfirmYesCopy(){const s=loadSaveSlots();
  if(saveCopyFrom>=0&&s[saveCopyFrom]){s[saveSel]=JSON.parse(JSON.stringify(s[saveCopyFrom]));storeSaveSlots(s);}
  saveCopyFrom=-1;}
function advanceAfterLevel(){ // fix_numlevel demo adaptation: next demo level, else back to select (map absent)
  unlockedLevel=Math.max(unlockedLevel,Math.min(D.levels.length-1,levelIdx+1));
  if(levelIdx+1<D.levels.length){departLevel=1;startLevel(levelIdx+1,false);writeCurrentSlot(levelIdx+1);}
  else{writeCurrentSlot(levelIdx);screen='complete';startFadeIn();}} // R16 demo last level: no next level/map in demo data, show end screen instead of sudden menu
function activateTitle(){
  if(menuSel===0){screen='saves';saveSel=0;saveAction=2;saveCopyFrom=-1;tempsDemo=0;} // r27F D24 enter saves TempsDemo=0 (display.c:148)
  else if(menuSel===1){tempsDemo=0;openOptions(false);} // r27F D24 start/options reset; credits/exit do not
  else if(menuSel===2){screen='credits';creditVig=0;creditT=0;}
  else askConfirm('/return to dos !/are you sure ?/','exitTitle');
}
function tapAt(x,y){lastPressSrc='tap'; // touch adaptation (non-original): tap = select+valid; r27F D12
  if(confirmState){confirmState.sel=x<160?0:1;onPress('enter');return;}
  if(msgBox){msgBox=null;return;}
  if(screen==='title'){
    TITLE_MENU.forEach((m,i)=>{const my=TITLE_Y[i];
      if(y>my-24&&y<my+6&&Math.abs(x-160)<110){menuSel=i;playSoundOld(69);activateTitle();}});
  }else if(screen==='saves'){
    if(y>165){saveAction=x<110?0:x<215?1:2;onPress('enter');}
    else{const i=Math.round((y-69)/37);if(i>=0&&i<3){saveSel=i;saveAction=2;onPress('enter');}}
  }else if(screen==='options'){
    const rows=optionRows(),L=optionLayout();
    const i=y>L.sortie-10?rows.length-1:Math.round((y-L.debut)/(L.ecart+15));
    if(i>=0&&i<rows.length){menuSel=i;onPress(i===1?(x<160?'left':'right'):'enter');}
  }else if(screen==='graphics'){ // r27F D17 tap rows follow in-game row set
    const L=optionsInGame?generalInitScreen(20,60,5,6):generalInitScreen(15,70,5,7);
    const rows=gfxRowIdx();
    const pos=y>L.sortie-10?rows.length-1:Math.round((y-L.debut)/(L.ecart+15))-(optionsInGame?0:1);
    if(pos>=0&&pos<rows.length){menuSel=rows[pos];onPress(menuSel===6||menuSel===0?'enter':(x<160?'left':'right'));}
  }else if(screen==='videomode'){
    const i=Math.round((y-80)/24);if(i>=0&&i<3){menuSel=i;onPress('enter');}
  }else if(screen==='keys'){
    const i=y>172?8:Math.round((y-46)/16);
    if(i>=0&&i<9){menuSel=i;onPress('enter');}
  }else if(screen==='levels'){
    const i=Math.floor((y-32)/18);
    if(i>=0&&i<=D.levels.length){levelSel=i;onPress('enter');}
  }else if(screen==='credits'||screen==='continue'||screen==='exited'||screen==='complete'){onPress('enter');}
}

// ---------- palette: fade / swap / special / cyclage (frame.c) ----------
// current palette is derived each frame from level.palettes[palIdx]
// (rvb[current_pal_id]) through fade interpolation and, on special
// levels, rvb_special. paletteVersion bumps whenever contents change
// under the same palId so engine caches refresh (R11-07).
let fadeState=65,nbFade=0,fadeSpeed=2; // fade: 1 in, 2 out, 65/66 done (0x40|1/2)
let rvbFade=new Int32Array(256*3); // r27R-16 frame.c rvb_fade accumulative (source change keeps old sum)
let fadeFromBlack=true;
let specialPals=null,specialIdx=0,specialShown=0,compteurEclair=0,prochainEclair=0;
let cyclageState=null;
const BLACK_PAL=Array.from({length:256},()=>[0,0,0]);
function startFadeIn(){nbFade=16;fadeState=1;fadeSpeed=2;fadeFromBlack=true;
  rvbFade.fill(0); // start_fade_in clear_palette(&current_rvb) zeroes rvb_fade
  palette=BLACK_PAL;paletteSig='fade-black';bumpPaletteVersion();} // start_fade_in(2): SetPalette black immediately
function startFadeOut(){nbFade=16;fadeState=2;fadeSpeed=2;
  // r27R-16 start_fade_out does NOT clear rvb_fade; seed from current palette
  // (set_fade_palette state) only if accumulator is empty (first fade-out).
  if(!rvbFade.some(v=>v!==0)&&palette)for(let i=0;i<256;i++)for(let k=0;k<3;k++)rvbFade[i*3+k]=(palette[i]?palette[i][k]:0)<<6;} // start_fade_out(2)
function clampDac(v){return Math.max(0,Math.min(252,v));} // DAC 63 scaled to 252
function scalePal(src,fn){
  return src.map(c=>[clampDac(fn(c[0],0)),clampDac(fn(c[1],1)),clampDac(fn(c[2],2))]);
}
function fadePalBetween(a,b,w0,w1,denom){
  return a.map((c,i)=>[0,1,2].map(k=>clampDac(Math.floor((c[k]*w0+b[i][k]*w1)/denom))));
}
function doFadePaletteSpecial(pals,start,end){ // DoFadePaletteSpecialPC
  for(let pIdx=start+1;pIdx<end;pIdx++)
    pals[pIdx]=fadePalBetween(pals[start],pals[end],end-pIdx,pIdx-start,end-start);
}
function initPaletteSpecial(){ // InitPaletteSpecialPC
  specialPals=null;specialShown=0;compteurEclair=0; // cave branch does not reset numero_palette_special
  if(!level)return;
  const src=level.palettes[0];
  const lightning=(level.world===1&&level.file==='RAY9.LEV');
  const cave=(level.world===5&&level.file==='RAY4.LEV');
  if(!lightning&&!cave)return;
  const pals=new Array(16);
  pals[15]=src.map(c=>[...c]);
  if(lightning){
    const f0=(v,k)=>Math.floor(4*v/(k===2?5:8));
    pals[0]=scalePal(src,f0);pals[14]=scalePal(src,f0);
    pals[5]=scalePal(src,v=>Math.floor(4*v/3));
    pals[7]=scalePal(src,(v,k)=>Math.floor(4*v/(k===2?4:6)));
    pals[10]=scalePal(src,v=>2*v);
    doFadePaletteSpecial(pals,0,5);doFadePaletteSpecial(pals,5,7);
    doFadePaletteSpecial(pals,7,10);doFadePaletteSpecial(pals,10,14);
    specialIdx=0;prochainEclair=myRand(200)+1;
  }else{
    const f0=(v,k)=>k===0?v:k===1?Math.floor(77*v/100):Math.floor(12*v/100);
    pals[0]=scalePal(src,f0);pals[14]=scalePal(src,f0);
    doFadePaletteSpecial(pals,0,14);
    pals[9]=pals[9].map((c,i)=>i>=128&&i<=174?
      [clampDac(Math.floor(84*pals[0][i][0]/100)),
       clampDac(Math.floor(62*pals[0][i][1]/100)),
       clampDac(Math.floor(12*pals[0][i][2]/100))]:c);
    doFadePaletteSpecial(pals,0,9);doFadePaletteSpecial(pals,9,14);
    for(const pal of pals)if(pal)pal[255]=[...src[255]]; // cave first loop i<255
  }
  for(const pal of pals)if(pal)pal[0]=[...src[0]]; // SetPalette(...,1,255)
  specialPals=pals;
}
function doPaletteSpecial(){ // DoPaletteSpecialPC: SetPalette BEFORE increment
  if(!specialPals||!(fadeState&0x40))return;
  if(level.world===5&&level.file==='RAY4.LEV'){
    if(horloge[5]!==0){if(specialIdx===0)specialIdx=1;}
    else{specialShown=specialIdx;specialIdx++;} // displays 1..14, never 0/15
    if(specialIdx===15)specialIdx=0;
  }else{ // lightning
    compteurEclair++;
    if(compteurEclair>=prochainEclair||specialIdx!==0){
      specialShown=specialIdx;
      if(specialIdx===0){playSoundOld(195);specialIdx++;}
      else if(compteurEclair%2===0)specialIdx++;
      if(specialIdx===15){compteurEclair=0;specialIdx=0;prochainEclair=myRand(400)+1;}
    }
  }
}
function cyclagePalette(first,last){ // cyclage_palette(0,first,last) on rvb[0] copy
  if(!level)return;
  if(!cyclageState||cyclageState.levelIdx!==levelIdx)
    cyclageState={levelIdx,pal:level.palettes[0].map(c=>[...c])};
  const pal=cyclageState.pal,wrapped=pal[first];
  for(let i=first;i<last;i++)pal[i]=pal[i+1];
  pal[last]=wrapped;paletteSig=null;bumpPaletteVersion();
  if(nbFade===0)nbFade=1; // cyclage_palette; refreshPalette fade=65 branch keeps palette
}
function basePalette(){
  if(specialPals&&palIdx===0)return specialPals[specialShown]||specialPals[0];
  if(cyclageState&&cyclageState.levelIdx===levelIdx&&palIdx===0)return cyclageState.pal;
  return level?level.palettes[palIdx]:menuPal;
}
let paletteSig=null;
function refreshPalette(){ // DO_FADE (do_fade) once per logic frame, all screens except pause
  const base=basePalette();if(!base)return;
  let sig=null;
  if(nbFade>0){
    nbFade--;
    if(fadeState===1||fadeState===2){ // r27R-16 do_fade: rvb_fade[i] +=/-= source<<fade_speed, out >>6
      for(let i=0;i<256;i++){const c=base[i]||[0,0,0];
        for(let k=0;k<3;k++){const j=i*3+k;
          if(fadeState===1)rvbFade[j]+=c[k]<<fadeSpeed;
          else if(rvbFade[j]>0)rvbFade[j]-=c[k]<<fadeSpeed;}} // fade-out per-channel >0 guard
      palette=Array.from({length:256},(_,i)=>[0,1,2].map(k=>Math.max(0,Math.min(255,rvbFade[i*3+k]>>6))));
    }else palette=base; // cyclage nb_fade=1 with fade=65: rvb_fade unchanged, no black frame
    if(nbFade===0&&(fadeState===1||fadeState===2))fadeState|=0x40;
    sig='fade'+nbFade+'/'+fadeState+'/'+(specialPals?specialShown:'')+'/'+(cyclageState?paletteSig:'');
    if(cyclageState)sig='cyclage'+Math.random(); // contents rotated in place
  }else if(fadeState===66){palette=BLACK_PAL;sig='fade-black';} // fade-out done: stays black
  else{palette=base;sig=base;
    for(let i=0;i<256;i++)for(let k=0;k<3;k++)rvbFade[i*3+k]=(base[i]?base[i][k]:0)<<6;} // r27R-16 set_fade_palette sync outside fade
  if(sig!==paletteSig){paletteSig=sig;bumpPaletteVersion();}
}
function actualizePalette(newPal){ // actualize_palette: instant, no fade
  if(newPal===palIdx||!level.palettes[newPal])return;
  palIdx=newPal;
  if(fadeState===65)refreshPalette();
}

// ---------- level / object state ----------
let level=null,levelIdx=0,palette=null,palIdx=0,objects=[],cam={x:0,y:0};
let lives=3,tings=0,cages=0,cagesTotal=0,boss=null;
let continues=9,gele=0,worldCages={},bonusTaken=new Set(),save1=null,save2=null,fixonT=0;let helpedMusician=false;
let eauState=null,sko=null,windForce=0,pendingLidol=null;
const evts={poing:1,hang:0,helico:0,grap:0,run:0,super_helico:0,magicseed:0,tiny:0,squashed:0};
// r25 PROVEN by demo exe static unpack (never executed): playable demo
// JUNGLE/RAY4 (1/4) clears RayEvts then updateRaymanPowers(1,4)
// (obj1:0x834b/0x256f8) => poing only; hang/grap/helico/run=0.
// Powers formula: poing !(1,<=3), hang !(1,<=8), grap !(1,<=17),
// helico world>=2&&!(2,<=11), run world>=3&&!(3,<=11). Table below is
// that formula per level (idx0 proven, idx1-7 derived: 8 playable levels
// are a remake entry; demo attract recordings used all-1 InitDemoJeu
// values obj1:0x2524c, which dead-locked face and gave early helico).
const LEVEL_EVTS=[ // idx: folder/file world/level
 {poing:1,hang:0,grap:0,helico:0,run:0}, // 0 JUNGLE/RAY4 1/4
 {poing:1,hang:1,grap:0,helico:0,run:0}, // 1 JUNGLE/RAY9 1/9
 {poing:1,hang:1,grap:1,helico:0,run:0}, // 2 MUSIC/RAY7 2/7
 {poing:1,hang:1,grap:1,helico:0,run:0}, // 3 MUSIC/RAY8 2/8
 {poing:1,hang:1,grap:1,helico:1,run:0}, // 4 MOUNTAIN/RAY7 3/7
 {poing:1,hang:1,grap:1,helico:1,run:1}, // 5 IMAGE/RAY1 4/1
 {poing:1,hang:1,grap:1,helico:1,run:1}, // 6 CAVE/RAY4 5/4
 {poing:1,hang:1,grap:1,helico:1,run:1}];// 7 CAVE/RAY10 5/10
const player={x:0,y:0,vx:0,vy:0,w:20,h:48,dir:1,onGround:false,state:'idle',
  animFrame:0,animTick:0,hp:2,maxHp:2,invuln:0,charge:0,helico:false,superHelico:0,climb:false,
  jumpPressed:false,fistPressed:false,facePressed:false,faceT:0,deadT:0,spawnX:0,spawnY:0,
  punchT:0,landT:0,slippery:false,inWater:false,checkpoint:null};
let fist=null,particles=[],floaters=[],cling=null,fixontemp=0,fadeT=0,lifeBecozWiz=0;
let randArray=null,randIndex=0;
function myRand(max){ // rand.c: RandArray[RandomIndex++]%(max+1), 256-entry table
  if(!randArray){randArray=[];let seed=(Date.now()&0x7fffffff)||123456789; // r25 rand.c srand(time)
  for(let i=0;i<256;i++){seed=(seed*1103515245+12345)&0x7fffffff;randArray.push(seed&0x7fff);}}
  randIndex=(randIndex+1)%256;return randArray[randIndex]%((max||0)+1);}
function calcObjDir(o){o.flip=(player.x+10)>o.x+o.offsetBX;o.dir=o.flip?1:-1;return o.flip;} // basic.c ray.x+80 vs obj centre (player.x=ray.x+70)
function sinus512(i){return Math.round(Math.sin(((i%512)+512)%512/512*Math.PI*2)*512);} // sinus table approx amplitude 512
function sinYspeed(o,a2,a3,key){const phase=((o[key]||0)+a2)&0xfff;o[key]=phase;
  return ((sinus512(phase>>3)*a3)>>9)-(o.y-o.homeY);} // basic.c sinYspeed
function objHurt(o,dmg){o.hp=Math.max(0,o.hp-dmg);return o.hp;} // basic.c obj_hurt clamp
function animPos(o){ // basic.c GET_ANIM_POS (flip-mirrored frame rect)
  const fr=objFrameRect(o);if(!fr)return null;
  return{x:o.flip?o.x+2*o.offsetBX-fr[0]-fr[2]:o.x+fr[0],y:o.y+fr[1],w:fr[2],h:fr[3]};}
function allocateNova(src){ // special.c DO_NOVA: nova anim centre aligned to src anim centre (r27-23)
  const o=objects.find(q=>q.type===143&&!q.active);if(!o)return null;
  o.alive=true;o.spawned=true;o.active=true;o.param=0;o.timer=0;o.displayPrio=1;o.frame=0;o.t=0; // r27R-1 allocateNova prio
  setObjState(o,5,20);o.frame=0;o.x=src.x;o.y=src.y;
  const np=animPos(o),sp=src.state?animPos(src):null;
  if(np&&sp){o.x+=(sp.x+(sp.w>>1))-(np.x+(np.w>>1));o.y+=(sp.y+(sp.h>>1))-(np.y+(np.h>>1));}
  else if(np){o.x+=src.x-(np.x+(np.w>>1));o.y+=src.y-(np.y+(np.h>>1));} // point source (fist fake)
  else{o.x=src.x-o.offsetBX;o.y=src.y-o.offsetBY;}
  return o;}
function novaStatusBar(){ // NOVA_STATUS_BAR: param255,timer10,prio0 at xmap/ymap+offset
  const o=objects.find(q=>q.type===143&&!q.active);if(!o)return null;
  o.alive=true;o.spawned=true;o.active=true;o.param=255;o.timer=10;o.displayPrio=0;o.frame=0;o.t=0; // r27R-1 NOVA_STATUS_BAR prio0
  o.x=cam.x+o.offsetBX;o.y=cam.y+o.offsetBY;setObjState(o,5,20);return o;}
let clings={}; // id_Cling_1up / id_Cling_Pow can coexist (DISPLAY_CLING)
function startCling(kind,src,overwrite){ // cling id overwrite vs settle (r13 O32)
  if(clings[kind]&&overwrite){const old=clings[kind];delete clings[kind];
    if(cling===old)cling=null;} // r23 overwrite: old nova not released (objupdate.c:858)
  else if(clings[kind])finishCling(kind);
  const nova=novaStatusBar();
  // Source object animation is what DISPLAY_CLING draws; when the caller
  // has no object (tings>=100), fall back to the nova object itself.
  const srcObj=nova; // r23 DISPLAY_CLING draws nova 5/20 (affiche.c:160)
  if(!nova){finishClingImmediate(kind);return;} // r23 pool full: settle now (objupdate.c:737)
  const st=srcObj.state;const g=level&&getDES(level.world,srcObj.des);
  const a=g&&st&&g.des.anims[st.anim];const frames=a?a.frames:20,spd=st?(st.animSpeed&15):2;
  cling={kind,timer:10,t:10+frames*Math.max(1,spd),frames,spd,nova,src:srcObj,frame:0,ftick:0}; // r27R-14 timer field
  clings[kind]=cling;
} // timer10 frame0, then DO_ANIM to EOA (DO_CLING_ANIMS)
function finishClingImmediate(kind){if(kind==='1up'){ // r25 test_fin_cling no death gate (special.c:1411)
lives=Math.min(99,lives+1);player.hp=player.maxHp===4?4:2;}if(kind==='pow'){player.maxHp=4;player.hp=4;}fixontemp=300;}
function finishClingsAll(){for(const k of Object.keys(clings))finishCling(k,true);} // test_fin_cling: both clings
function finishCling(kind,fromTest){
  const c=kind?clings[kind]:cling;if(!c)return;
  if(c.nova){c.nova.alive=false;c.nova.spawned=false;}
  delete clings[c.kind];
  if(cling===c)cling=clings['1up']||clings['pow']||null;
  if(c.kind==='1up'){ // r25 cling settles even when dead
lives=Math.min(99,lives+1);player.hp=player.maxHp===4?4:2;} // Add_One_RAY_lives direct assign (r13 O31)
  if(c.kind==='pow'&&fromTest){player.maxHp=4;player.hp=4;} // r23 EOA no heal, test_fin_cling only (moteur.c:1610)
  fixontemp=300;}
function updateClings(){ // r27R-14 DO_CLING_ANIMS (moteur.c:1586): timer -> DO_ANIM -> EOA, same frame
  for(const kind of Object.keys(clings)){
    const c=clings[kind];
    if(c.timer>0){c.timer--;c.frame=0;} // --timer; anim_frame=0, then DO_ANIM still runs below
    const st=c.src&&c.src.state;const spd=st?(st.animSpeed&15):2;
    if(spd!==0&&horloge[spd]===0)c.frame=(st&&st.flags&16)?c.frame-1:c.frame+1; // DO_ANIM
    if(c.nova)c.nova.frame=c.frame;
    // EOA(obj): on last frame && horloge[anim_speed]==0 (spd0: horloge[0]==0)
    const last=(st&&st.flags&16)?c.frame<=0:c.frame===(c.frames||20)-1;
    if(last&&horloge[spd]===0)finishCling(kind);
  }
}
const POOL_TYPES=new Set([11,19,75,83,94,143,170,197,206,208,221]); // effects/fist/feet pools
const PLATFORM_TYPES=new Set([1,17,22,26,27,115]);
const PLUM_TYPES=new Set([8,134,167]); // TYPE_FALLING_OBJ/2/3 (purple plum)
const YING_TYPES=new Set([6,177]); // TYPE_FALLING_YING_OUYE / FALLING_YING
const FRUIT_TYPES=new Set([8,134,167,6,177]);
const KEEP_VX_TYPES=new Set([8,134,167,6,177,13,47,90,91,92,93,102,151,170,79]);
const PICKUP_TYPES=new Set([2,31,82,95,133,142,161]);

function cmdByteLen(c){
  if(c[0]===10||c[0]===14)return 1;
  if(c[0]===17)return c.length;      // TEST: 2 or 3 bytes total in file (cmd+args)
  if(c[0]===20)return 4;
  if(c[0]===21||c[0]===22)return 3;
  return 2;
}
function makeObject(o,i){
  const flags=typeFlags(o[0]);
  const cmds=o[17]||[],labels=o[18]||[];
  // label byte offsets -> command index
  const offToIdx={};let off=0;
  cmds.forEach((c,ci)=>{offToIdx[off]=ci;off+=cmdByteLen(c);});
  const labelIdx=labels.map(l=>offToIdx[l+1]!==undefined?offToIdx[l+1]:(offToIdx[l]!==undefined?offToIdx[l]:0)); // r21 cmd_labels=target-1 (objupdate.c GET_OBJ_CMD pre-increments)
  const pool=(!!(flags&F.Always)&&![219,222,221].includes(o[0]))||o[1]<=-64||o[2]<=-64||(o[0]===157&&o[7]===0);
  const DZ={5:60,12:180,57:250,70:-96,150:160}; // first_obj_init detect_zone
  let detectZone=DZ[o[0]]!==undefined?DZ[o[0]]:40;
  // objinit.c TYPE_123: follow_sprite -> config/detect_zone (r11o-2)
  const BLK={1:[2,0],2:[8,60],3:[24,170],4:[10,100],5:[1,0],6:[4,60],7:[36,120]};
  let config=0;if(o[0]===123&&BLK[o[11]]){config=BLK[o[11]][0];detectZone=BLK[o[11]][1];}
  // objinit.c INIT_OBJECTS initial alive (r11o-4)
  const INIT_DEAD=new Set([3,11,31,38,39,64,115]);
  const INIT_DEAD7=new Set([13,44,59,79,83,90,91,92,93,102,121,130,139,143,197,206]);
  let aliveInit=true,initFlag=0;
  if(pool||INIT_DEAD.has(o[0]))aliveInit=false;
  if(INIT_DEAD7.has(o[0])){aliveInit=false;initFlag=7;}
  if(o[0]===31||o[0]===115)initFlag=7;
  if(o[0]===37)aliveInit=!player.magicSeed;
  if(o[0]===133)aliveInit=(player.superHelico>0)?false:helpedMusician;
  if(o[0]===179||o[0]===242||o[0]===221||o[0]===222)aliveInit=false; // r27L-12 cordebas Always dead until DO_CORDE_CASSE allocate (objinit.c:572)
  if([139,170,197].includes(o[0])){aliveInit=false;initFlag=7;}
  if(o[0]===75)aliveInit=false;
  if(o[0]===82||o[0]===142)initFlag=7;
  const flipInit=[175,229,230,250].includes(o[0])?(o[7]&1)===1:(o[0]===184||o[0]===226); // r11o-3
  return{idx:i,type:o[0],x:o[1],y:o[2],homeX:o[1],homeY:o[2],initX:o[1],initY:o[2],des:o[3],eta:o[4],detectZone, // r27-20 init_x/init_y
    main:o[5],sub:o[6],initMain:o[5],initSub:o[6],
    hp:o[7],initHp:o[7],offsetBX:o[8],offsetBY:o[9],offsetHY:o[10],follow:o[11],
    link:0,linkInit:o[12],initCmd:o[14]||0,hitSprite:o[15],flags1:o[16],flags,cmds,labelIdx,config,
    state:stateOf(level.world,o[4],o[5],o[6]),frame:0,ftick:0,animDone:false,
    alive:aliveInit,spawned:aliveInit&&!pool,_wasSpawned:aliveInit&&!pool,pool,dir:flipInit?1:-1,vx:0,vy:0,t:0,hitT:0,active:false,
    cmdPc:0,cmdTimer:0,cmdWaitAnim:0,testFlag:false,flip:flipInit,stateSoundPlayed:false,
    crumbleT:0,dead:false,respawnT:0,detect:false,readCommands:cmds.length>0,
    readCmdFlag:!!(flags&F.ReadCmds),currentCmd:30,initFlag,activeFlag:1,activeTimer:0,field1C:0, // obj_init active_flag=1
    param:0,iframes:-1,timer:0,followId:-1,gravity1:0,gravity2:0,hurtByFist:false, // obj_init (r13 O39)
    flipInit,detectZoneInit:detectZone,followEnabledInit:o[0]===0?false:o[0]===26?true:!!(o[16]&32),followEnabled:o[0]===0?false:o[0]===26?true:!!(o[16]&32)};
}
function applyObjInitExtras(o){ // r27L-5/6/7/8/15 obj_init type extras (objinit.c:234-520), shared reinit/gendoor/init
  o.config=0;o.detectZone=o.detectZoneInit!==undefined?o.detectZoneInit:40;
  o.flip=!!o.flipInit;o.dir=o.flip?1:-1; // 175/229/230/250 flip=hp&1, 184/226 flip=1, else 0
  o.followEnabled=o.followEnabledInit!==undefined?o.followEnabledInit:!!(o.flags1&32);
  if(o.type===0){o.offsetHY=30;o.followEnabled=false;}
  else if(o.type===123){const BLK={1:[2,0],2:[8,60],3:[24,170],4:[10,100],5:[1,0],6:[4,60],7:[36,120]};
    if(BLK[o.follow]){o.config=BLK[o.follow][0];o.detectZone=BLK[o.follow][1];}
    o.followId=o.follow===5?0:-1;}
  else if(o.type===26){o.link=20;o.followEnabled=true;o.alive=true;
    if(level.world===1){o.param=40;o.iframes=20;}
    else{const fr=objFrameSize(o).frames||1,spd=o.state?Math.max(1,o.state.animSpeed&15):1;
      o.param=o.iframes=Math.max(1,fr*spd-2);}} // vblToEOA-2
  else if(o.type===178||o.type===241){o.link=0;}
  else if(o.type===150){o.detectZone=160;}
  return o;}
function saveGameState(saveObj){ // save.c saveGameState (r11o-51)
  return{tings,levelIdx,xmap:cam.x,ymap:cam.y,x:player.x,y:player.y,flip:player.dir>0,
    evts:Object.assign({},evts),poingInitSub:player.poingInitSub||1,
    poingGold:!!player.fistGold,poingSpeed:player.fistSpeed||0,palIdx,
    saveObjIdx:saveObj?saveObj.idx:-1,isJustSaved:saveObj?1:0,deadTime:64,saveObjState:saveObj?{x:saveObj.x,y:saveObj.y,detectFlag:saveObj.detectFlag||0,hurtByFist:!!saveObj.hurtByFist}:null, // r25 save_obj fields
    triggered:objects.filter(o=>[141,164,179,242].includes(o.type)&&o.alive).map(o=>o.idx),
    linkInit:objects.map(o=>o.linkInit)};} // save.c: no general object snapshot (r13 O36)
function restoreGameState(sv,isSave1){ // save.c restoreGameState (r13 O36)
  if(!sv)return;
  tings=sv.tings;palIdx=sv.palIdx;paletteSig=null;if(fadeState===65)refreshPalette();
  // evts: super_helico always restored; poing/reverse only world6 level3 (not demo)
  if(sv.evts)evts.super_helico=sv.evts.super_helico||0;
  player.superHelico=evts.super_helico?1:0;
  const downgrade={1:1,3:1,8:1,10:1,5:3,12:3};
  player.poingInitSub=isSave1?(downgrade[sv.poingInitSub]||sv.poingInitSub||1):(sv.poingInitSub||1);if(isSave1)sv.poingInitSub=player.poingInitSub; // r25 downgrade cumulative writeback
  player.fistGold=player.poingInitSub>=8;
  player.fistSpeed={1:0,3:1,5:2,8:0,10:1,12:2}[player.poingInitSub]||0;
  player.x=sv.x;player.y=sv.y;player.dir=sv.flip?1:-1;player.vx=0;player.vy=0;player.decalage=0;
  player.invuln=-1; // ray iframes=-1 on restore (our invuln<=0 = hittable)
  cam.x=sv.xmap;cam.y=sv.ymap;camOld.x=cam.x;camOld.y=cam.y;
  for(const o of objects){
    if([3,13,15,36,59,62,66,99].includes(o.type)){o.alive=false;o.spawned=false;o.active=false;}
    if([141,164,179,242].includes(o.type)){
      const on=(sv.triggered||[]).includes(o.idx);
      if(!on){o.alive=false;o.spawned=false;o.active=false;}
      else if(o.type!==179&&o.type!==242){o.alive=true;o.spawned=true;o.dormant=false;} // r25 triggered on restored
      o.field1C=on?1:0;}
    if(isSave1&&sv.linkInit)o.linkInit=sv.linkInit[o.idx];
    if(sv.saveObjState&&o.idx===sv.saveObjIdx){o.x=sv.saveObjState.x;o.y=sv.saveObjState.y;o.detectFlag=sv.saveObjState.detectFlag;o.hurtByFist=sv.saveObjState.hurtByFist;} // r25 restore save_obj
  }
  if(!isSave1){ // r27L-16 pancarte new_world=1: INIT_OBJECTS rebuild (eau/tarzan/dormant/group/extras), bonusTaken kept by initLevelObjects
    initLevelObjects();
    for(const o of objects){
      if([141,164,179,242].includes(o.type)){
        const on=(sv.triggered||[]).includes(o.idx);
        if(!on){o.alive=false;o.spawned=false;o.active=false;}
        else if(o.type!==179&&o.type!==242){o.alive=true;o.spawned=true;o.dormant=false;}
        o.field1C=on?1:0;}
      if(sv.saveObjState&&o.idx===sv.saveObjIdx){o.x=sv.saveObjState.x;o.y=sv.saveObjState.y;o.detectFlag=sv.saveObjState.detectFlag;o.hurtByFist=sv.saveObjState.hurtByFist;}
    }
  }
  gele=0;}
function initLevelObjects(){ // INIT_OBJECTS (start + respawn full reset, R16)
objects=level.objects.map((o,i)=>makeObject(o,i));
for(const o of objects)o.displayPrio=computeDisplayPrio(o); // r27R-1 obj_init display_prio=Prio(obj), fixed thereafter
for(const o of objects){if(bonusTaken.has(levelIdx+':'+o.idx)&&(o.flags&F.Bonus)){o.alive=false;o.spawned=false;}} // r23 ting161 no collectible flag (objinit.c:497)
// INIT_OBJECTS extras (r11o-4): duplicate fish at same x, 99 timer, eau segments, 219 hp
{let prevFish=null;for(const o of objects){if(o.type===10){if(prevFish&&prevFish.homeX===o.homeX){o.alive=false;o.spawned=false;o._wasSpawned=false;}prevFish=o;} // r21 INIT_OBJECTS duplicate fish init-dead, never far-reinit
  if(o.type===99){if(o.main===0){o.timer=0;o.spawned=false;}else if(o.main===5)o.timer=30;}
  if(o.type===219)o.hp=o.initHp>>2;
  if(o.type===26)applyObjInitExtras(o); // r27L-6 obj_init crumble
  if(o.type===157){ // r27L-13 INIT_OBJECTS TYPE_157_EAU (objinit.c:785-849) sequential main->segments
    const ymapmax=level.h*16-VH;
    const spawn99=level.objects.find(q=>q[0]===99);
    const xmap=clamp(Math.round(spawn99?spawn99[1]+spawn99[8]-160:player.x-VW/2),-4,Math.max(-4,level.w*16-VW)); // INIT_RAY xmap approx
    if(o.initHp!==0){ // main eau
      o.x=xmap-o.offsetBX;
      if(level.world===1){if(player.magicSeed)o.hp=1;o.y=ymapmax+200;}
      else{o.param=o.x;o.hp=0;
        if(level.world===3&&level.file==='RAY7.LEV'){o.y=o.initY;o._subSpd=0;}
        else{o.y=ymapmax+120;if(level.world===4)o.y=ymapmax+130;o.initY=o.y;}}
      o.active=true;o.alive=true;o.spawned=true;o.iframes=0;
      o.homeX=o.x;o.homeY=o.y;
    }else{ // segment
      const main=objects.find(q=>q.type===157&&q.initHp!==0);
      if(!main||level.world===1){o.alive=false;o.spawned=false;o.active=false;} // world1 segments dead until ACTIVE_L_EAU
      else{o.vx=0;o.vy=0;o.flip=false;o.dir=-1;
        main.param+=101;o.x=main.param;o.y=main.y;
        if(level.world===3&&level.file==='RAY7.LEV'){o.initY=o.y;o._subSpd=0;}
        else{o.initY=ymapmax+120;if(level.world===4)o.initY=ymapmax+130;}
        o.alive=true;o.spawned=true;o.active=true;o.activeFlag=0;
        main.hp++;let sub=main.hp;if(sub>3)sub-=4;setObjState(o,0,sub);
        o.iframes=0;o.homeX=o.x;o.homeY=o.y;o.initX=o.x;}
    }
  }}}
// correct_link / correct_gendoor_link (r11o-5): runtime link starts 0;
// no_link types and link_requires_gendoor groups without a door are suppressed.
for(const o of objects){
  o.group=[];let cur=o,guard=0;const seen=new Set();
  while(cur&&guard++<objects.length&&!seen.has(cur.idx)){seen.add(cur.idx);o.group.push(cur);
    if(cur.linkInit===cur.idx)break;cur=objects[cur.linkInit];}
  o.hasGendoor=o.group.some(g=>g.type===164);
  o.linkHasGendoor=o.hasGendoor;
  if((o.flags&F.NoLink)||((o.flags&F.LinkGendoor)&&!o.hasGendoor))o.suppressLink=true;
}
for(const o of objects){
  if(o.hasGendoor&&o.type!==164&&!o.pool&&!o.suppressLink){o.spawned=false;o.dormant=true;o.alive=false;}
}
}
function prerunObjects(){for(let i=objects.length-1;i>=0;i--)updateObject(objects[i]);
  for(const o of objects)flushPendingSnd(o);} // r27F D08 command/detect/switchOff first pass, no player
function startLevel(idx,reset){
  stopAllSnd(); // InitSnd is menu-init only; indice_* are not reset per level
  stopFreezeSnd();
  levelIdx=idx;level=D.levels[idx];palIdx=0; // moteur.c: actualize_palette(0) at level start
  cyclageState=null;paletteSig=null;initPaletteSpecial();initWeather();
  resetBande();resetCameraScroll();initHorloges();startFadeIn(); // map_time0 INIT_HORLOGES+INIT_FADE_IN, first frame black
  clings={};cling=null;gerbes=[];grpStars=null;preloadSounds();
  bonusMap=false;leftTime=-2;mapTimePause=0; // INIT_MOTEUR map_time=0 (initHorloges) left_time=-2, bonus absent in demo
  if(reset){lives=3;tings=0;cages=0;continues=9;worldCages={};bonusTaken=new Set();save1=null;save2=null;
    player.fistGold=false;player.fistSpeed=0;player.fistPower=1;player.magicSeed=false;player.poingInitSub=1;
    player.hp=2;player.maxHp=2;helpedMusician=false;lifeBecozWiz=0;fixontemp=0; // r25 rand index not reset per game (rand.c)
    // INIT_MOTEUR_BEGIN/INIT_RAY_BEGIN
    Object.assign(evts,{super_helico:0,magicseed:0,tiny:0,squashed:0});}
  // r24: apply progression abilities on EVERY level entry (advance/continue
  // use reset=false); respawn does not re-apply (in-level super/seed kept).
  Object.assign(evts,LEVEL_EVTS[idx]||LEVEL_EVTS[0]);applySkills(); // r26 checked skills stay enabled across levels (session only)
  cagesTotal=level.objects.filter(o=>o[0]===58).length;
  cages=worldCages[level.world]||0;
  // INIT_RAY: hp/maxHp and tings carry across levels; super-helico cleared;
  // magic seed cleared except when entering JUNGLE/RAY9 (tarayzan level)
  player.superHelico=0;evts.super_helico=0;player.jumpTime=0;player.buttonReleased=1;player.onGround=false;player.climb=false;player.animFrame=0;player.noLandingSmoke=false;setAnim('fall'); // INIT_RAY main2/sub2; r27-16 no_ray_landing_smoke=0 (moteur.c:2146)
  if(!(level.world===1&&level.file==='RAY9.LEV')){player.magicSeed=false;evts.magicseed=0;} // r25 moteur.c:2162 magicseed cleared except 1/9
  player.vx=player.vy=0;player.invuln=-1;player.deadT=0;player.snifDone=false;player.winFadeT=0; // iframes=-1 sentinel
  player.checkpoint=null;fist=null;particles=[];floaters=[];boss=null;gele=0;windForce=0;
  eauState=null;sko=null;fixonT=300;
  player.faceT=0;player.charge=0;player.punchT=0;player.standingOn=null;player.climbing=false;
  player.scale=256;nbTramesEcrase=200; // r27R-4 INIT_RAY scale
  player.crouchState='';player.crouchT=0;player.crawling=false;player.crawlStopT=0;
  player.yeahT=0;player.turnT=0;player.plantAnimT=0;player.airPhase='fall';player.topT=0;
  player.gv1=0;player.gv2=0;resetAirBoth(player);player.posStack=[]; // r27-18
  player.lookUp=false;player._hurtVx=0;player.helicoEndT=0;player.landKind='land';
  player.grapin=null;player.hang=false;player.helicoOn=false;player.winT=0;player.plantT=0;player.cliffFreeze=false;player.runState=false;player.link=-1;player.decalage=0;player.chargeAge=0;player.nbCmd=0;player.walkOffT=0;player.landT=0;player.hurtT=0;player.rolling=false;player.jumpHeld=false;player.clic=0;player.betweenClic=0;player.inAirBecauseHit=false;
  const spawn=level.objects.find(o=>o[0]===99);
  if(spawn){player.spawnX=spawn[1]+spawn[8]-10;player.spawnY=spawn[2]+spawn[9]-48;} // r11-1 INIT_RAY offset formula
  else{player.spawnX=104;player.spawnY=8;} // MUSIC/RAY7: no RAY_POS; CLE_SOL/PANCARTE at top-left (derived)
  player.x=player.spawnX;player.y=player.spawnY;player.dir=1;
  player.spawnWait=(spawn&&spawn[5]===5&&!finContinue)?30:0; // r27F D07 surf RAY_POS main5 timer30 alive=false wait; demo spawns are main0/timer0, continue skips
  initLevelObjects();
  // INIT_RAY xmap/ymap then set_xymap clamp: x[-Bloc_lim_W1,xmapmax], y[0,ymapmax]
  cam.x=clamp(Math.round(spawn?spawn[1]+spawn[8]-160:player.x-VW/2),-4,Math.max(-4,level.w*16-VW));
  cam.y=clamp(Math.round(spawn?spawn[2]-10:player.y-VH/2),0,Math.max(0,level.h*16-VH));
  camOld.x=cam.x;camOld.y=cam.y;
  if(finContinue&&save1&&save1.isJustSaved&&save1.levelIdx===levelIdx){restoreGameState(save1,true);tings=0;} // r27F D03 continue restores save1 snapshot, tings=saved(0)
  prerunObjects(); // r27F D08 INIT_MOTEUR DO_OBJECTS once before save snapshots (moteur.c:2486-2506)
  if(!bonusMap&&departLevel&&!finContinue)save1=saveGameState(null); // INIT_MOTEUR_LEVEL (is_just_saved=0)
  if(!bonusMap&&departLevel){save2=saveGameState(null);lifeBecozWiz=0;} // INIT_MOTEUR_DEAD save2 entry snapshot
  initLuciole();
  if(departLevel)doFirstFlocons(); // r27R-17 main-loop entry preroll (rain level only, fin_continue gated inside)
  screen='game';
}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function blockTypeAt(px,py){return blockAt(level,Math.floor(px/16),Math.floor(py/16)).type;}
// BlockType enum (public format docs): 1 change-dir,2-7 slopes,8 damage,9 bounce,
// 10 water,11 exit,12 climb,13 water-no-splash,14 passthrough,15 solid,16 seed,
// 18-23 slippery slopes,24 spikes,25 cliff,30 slippery
const SOLID=new Set([15,30]); // 23 block_flags[25]=0 cliff not solid
// r11-3 data.c block_flags[64] verbatim (1=0x20,2/4/5=0x42,3/6/7=0xC2,8=4,
// 9=0x0B,14=3,15=0x13,18/20/21=0x4A,19/22/23=0xCA,30=0x0B,32..63=0x20)
const BLOCK_FLAGS=(()=>{const a=new Array(64).fill(0);
  a[1]=0x20;[2,4,5].forEach(t=>a[t]=0x42);[3,6,7].forEach(t=>a[t]=0xC2);
  a[8]=0x04;a[9]=0x0B;a[14]=0x03;a[15]=0x13;
  [18,20,21].forEach(t=>a[t]=0x4A);[19,22,23].forEach(t=>a[t]=0xCA);a[30]=0x0B;
  for(let t=32;t<64;t++)a[t]=0x20;return a;})();
function blockFlags(t){return BLOCK_FLAGS[t]||0;}
const SLOPE={2:[0,16],3:[16,0],4:[0,8],5:[8,16],6:[16,8],7:[8,0],
  18:[0,16],19:[16,0],20:[0,8],21:[8,16],22:[16,8],23:[8,0]};
const SLIPPERY=new Set([18,19,20,21,22,23,30]);
// r11-5 blocs.c calcbloc integer surface depth inside tile (col 0..15)
function slopeDepth(type,col){
  switch(type){
    case 2:case 18:return 15-col;
    case 3:case 19:return col;
    case 4:case 20:return 15-(col>>1);
    case 5:case 21:return 7-(col>>1);
    case 6:case 22:return col>>1;
    case 7:case 23:return (col>>1)+8;
    default:return null;
  }
}
function slopeSurfaceY(bx,by,px){
  const b=blockAt(level,bx,by);if(!SLOPE[b.type])return null;
  const col=clamp(Math.floor(px-bx*16),0,15);
  return by*16+slopeDepth(b.type,col);
}
// r11-2 GET_RAY_ZDC (basic.c) in player coords (ray.x=p.x-70, ray.y=p.y-30)
function rayZDC(){
  const p=player,st=(typeof curAnimName!=='undefined')?rayState(curAnimName):null;
  if(p.grapin){const f=p.animFrame||0;return (f>=10&&f<=22)||(f>=42&&f<=54)?{x:p.x-6,y:p.y+24,w:36,h:20}:{x:p.x,y:p.y+10,w:20,h:40};} // r25 basic.c:502 main7 ZDC two frame groups
  if(p.hang)return{x:p.x+2,y:p.y+10,w:16,h:46}; // main5
  if(st&&(st.flags&0x40))return{x:p.x+2,y:p.y+34,w:16,h:14}; // crouch/crawl
  return{x:p.x+2,y:p.y-6,w:16,h:54};
}
function zdcOverlap(b){const z=rayZDC();return overlapBox(z.x,z.y,z.w,z.h,b);}
function groundHeightAt(px,py,oneWay){
  const bx=Math.floor(px/16);
  for(let by=Math.floor((py-10)/16);by<Math.floor((py+26)/16)+1;by++){
    const b=blockAt(level,bx,by);
    if(SOLID.has(b.type))return{y:by*16,type:b.type};
    const sy=slopeSurfaceY(bx,by,px);
    if(sy!==null)return{y:sy,type:b.type};
    if(b.type===14&&oneWay&&by*16>=py-6)return{y:by*16,type:14}; // r23 passthrough only from above
    if(b.type===9&&oneWay)return{y:by*16,type:9}; // r11-4 ressort floor
  }
  return null;
}
function isSolidPx(px,py){
  const bx=Math.floor(px/16),by=Math.floor(py/16);
  const b=blockAt(level,bx,by);
  if(SOLID.has(b.type))return true;
  const sy=slopeSurfaceY(bx,by,px);
  if(sy!==null)return py>=sy;
  return false;
}
function objFrameSize(o){
  const g=getDES(level.world,o.des);if(!g||!o.state)return{w:32,h:32};
  const a=g.des.anims[o.state.anim];if(!a)return{w:32,h:32};
  const fr=a.fr[Math.min(o.frame,a.fr.length-1)]||[0,0,32,32];
  return{w:fr[2],h:fr[3],frames:a.frames};
}
function spritePos(o,index){ // basic.c GET_SPRITE_POS: index is LAYER index (r13 O07)
  const g=getDES(level.world,o.des);if(!g||!o.state)return null;
  const a=g.des.anims[o.state.anim];if(!a||index<0||index>=a.layers)return null;
  if(!a._lays)a._lays=window.RAY.b64bytes(a.lays);
  const oo=(Math.min(o.frame,a.frames-1)*a.layers+index)*4;
  const lflip=a._lays[oo],lx=a._lays[oo+1],ly=a._lays[oo+2],si=a._lays[oo+3];
  if(si===0)return null; // sprite_index==0 -> failure
  const sp=g.des.sprites[si];if(!sp||sp[1]===0)return null;
  // sp=[off,id,outerW,outerH,innerW,innerH,sx,sy,depth,subpal,flags]
  const iw=sp[4]||sp[2],ih=sp[5]||sp[3],sx=sp[6]||0,sy=sp[7]||0;
  const mirrored=(sp[10]!==undefined)?!!(sp[10]&4):!!lflip;
  let x;
  if(!!o.flip!==mirrored)x=o.x+(o.offsetBX*2-(lx+sx)-sp[2]);
  else x=o.x+lx+sx;
  return{x,y:o.y+ly+sy,w:iw,h:ih,layer:index};
}
function objBox(o,forFist){
  // collision.c CHECK_BOX_COLLISION: hit<253 COLL_BOX_SPRITE (layer index);
  // 254/255 BOX_IN_COLL_ZONES (zdc priority) (r13 O07/O08)
  if(o.type===59)return[]; // cage2 zero box
  if(o.type===5)return[{x:o.x,y:o.y,w:50,h:110,flags:3,layer:255}]; // GET_OBJ_ZDC wizard
  if(o.type===83&&o.sub!==0)return[]; // explosion only sub0
  if(o.hitSprite!==undefined&&o.hitSprite<253){
    const b=spritePos(o,o.hitSprite);
    return b?[{x:b.x,y:b.y,w:b.w,h:b.h,flags:3,layer:o.hitSprite}]:[];
  }
  const ref=D.type_zdc[o.type];
  if(ref&&ref[1]>0){
    const boxes=[];
    let n=ref[1];
    if(o.type===165&&level.world===1&&o.state&&(o.state.flags&0x40))n=Math.max(0,n-1);
    for(let i=0;i<n;i++){
      const z=D.zdc_boxes[ref[0]+i];if(!z)continue;
      if((z[4]&4)&&!forFist)continue; // flags&4 fist-only (TYPE_POING)
      let bx,by=o.y+z[1];
      if(z[4]&2){ // sprite-relative: layer z[5], sprite_index==0 -> box void
        const sp=spritePos(o,z[5]);if(!sp)continue;
        bx=o.flip?sp.x+sp.w-z[2]-z[0]:sp.x+z[0];by=sp.y+z[1];
      }else{
        bx=o.x+z[0];
        if(o.flip)bx=o.x+2*o.offsetBX-z[0]-z[2];
      }
      boxes.push({x:bx,y:by,w:z[2],h:z[3],flags:z[4],layer:z[5]});
    }
    return boxes; // zdc present: no fallback (BOX_IN_COLL_ZONES)
  }
  if(o.hitSprite===255){ // in_coll_sprite_list + GET_SPRITE_ZDC
    let layers=[0];
    if(o.type===165)layers=[(o.main===0&&[15,16,17].includes(o.sub))?4:2];
    const boxes=[];
    for(const li of layers){
      const sp=spritePos(o,li);if(!sp)continue;
      let{x,y,w,h}=sp;
      if(o.type===165&&li===2){x+=1;y-=4;w-=2;h+=6;} // GET_SPRITE_ZDC BADGUY3
      if(o.type===165&&li===4){x-=3;w=21;h=10;}
      boxes.push({x,y,w,h,flags:3,layer:li});
    }
    return boxes;
  }
  // hit 254, no zdc: GET_OBJ_ZDC insets over anim pos (GET_ANIM_POS flip)
  const s=objFrameSize(o);
  const fr=objFrameRect(o)||[0,0,s.w,s.h];
  const ax=o.flip?o.x+2*o.offsetBX-fr[0]-fr[2]:o.x+fr[0],ay=o.y+fr[1],aw=fr[2],ah=fr[3];
  let b=null;
  if(o.type===79)b={x:ax+13,y:ay+13,w:4,h:4};
  else if([2,8,134,167].includes(o.type))b={x:ax+10,y:ay+10,w:aw-20,h:ah-20};
  else if(o.type===121)b={x:ax+10,y:ay+4,w:aw-30,h:ah-8};
  else if([44,90,91,92,93].includes(o.type))b={x:ax+2,y:ay-4,w:aw-4,h:ah+3}; // r27-25 TYPE_CLASH/TYPE_NOTE (collision.c:176, uncounted)
  else if(o.type===58)b={x:ax+8,y:ay+8,w:aw-16,h:ah-16};
  else if(o.type===70)b={x:ax+24,y:ay+14,w:aw-48,h:ah-27};
  else if(o.type===83)b=o.sub===0?{x:o.x+68,y:o.y+65,w:22,h:22}:{x:o.x,y:o.y,w:0,h:0};
  else if(o.type===57)b=aw>ah?{x:ax+4,y:ay+8,w:aw-8,h:ah-12}:{x:ax-3+(aw>>1),y:ay+16,w:6,h:ah-32};
  if(b)return[{x:b.x,y:b.y,w:Math.max(0,b.w),h:Math.max(0,b.h),flags:3,layer:254}];
  return[{x:ax,y:ay,w:Math.max(8,aw),h:Math.max(8,ah),flags:3,layer:254}];
}
function overlapBox(px,py,pw,ph,b){ // collision.c inter_box: inclusive edges (r13 O08)
  return px+pw>=b.x&&px<=b.x+b.w&&py+ph>=b.y&&py<=b.y+b.h;}
function setObjState(o,main,sub){
  const st=stateOf(level.world,o.eta,main,sub);
  if(!st||st.anim===255)return false;
  const prevAnim=o.state?o.state.anim:-1;
  o.main=main;o.sub=sub;o.state=st;
  if(st.anim!==prevAnim){ // ANIMMODE_RESET_IF_NEW
    const g=getDES(level.world,o.des);const a=g&&g.des.anims[st.anim];
    o.frame=(st.flags&16)&&a?a.frames-1:0;o.ftick=0;
  }
  o.animDone=false;
  o._pendingSnd=st.sound; // r25 sound0 pending kept (DO_ANIM PlaySnd incl 0): PlaySnd unconditional in DO_ANIM, coalesced per frame
  return true;
}
function spawnPool(type,x,y,main,sub){ // allocate*: find !is_active, keep init/home (r11o-11)
  const o=objects.find(q=>q.type===type&&!q.active); // r23 allocate* search !is_active (special.c:506)
  if(!o)return null;
  o.alive=true;o.spawned=true;o.active=true;o.activeFlag=0;o.x=x;o.y=y;o.t=0;o.cmdPc=0;o.cmdTimer=0;o.cmdWaitAnim=0;
  o.displayPrio=computeDisplayPrio(o); // r27R-1 pool reuse resets prio to Prio(type)
  if(type===208)o.displayPrio=(sub===1||main===0&&sub===1)?2:7; // allocateLandingSmoke: sub0 prio7, sub1 prio2
  o.frame=0;o.animDone=false;o.dyingT=0;o.vx=0;o.vy=0;
  if(main!==undefined)setObjState(o,main,sub);
  else setObjState(o,o.initMain,o.initSub);
  return o;
}
function allocateToons(src,count,gerbe){ // r25 gerbe flag only death (cage.c:191) // cage.c allocate_toons (r13 O24)
  const SX=[-3,-2,-1,0,1,1,3],SY=[-3,-5,-4,-6,-5,-3,-3];
  const first=objects.findIndex(q=>q.type===3);
  if(first<0)return 0;
  let n=0;
  for(let i=first;i<Math.min(objects.length,first+14)&&n<Math.min(count,7);i++){
    const o=objects[i];if(o.type!==3||o.spawned)continue;
    o.alive=true;o.spawned=true;o.active=true;o.activeFlag=0;
    o.iframes=20;o.gravity1=0;o.gravity2=5;o.t=0;o._gerbe=!!gerbe;
    o.vx=SX[n];o.vy=SY[n];o.flip=SX[n]>=1;o.dir=o.flip?1:-1;
    o._etaSpeedX=Math.abs(SX[n]); // eta[2][0]/[2][1] speed overwrite
    setObjState(o,2,0);skipToLabel(o,2);
    if(src===player){const sp=spritePos({x:player.x-70,y:player.y-30,des:1,eta:0,state:rayState(curAnimName),frame:player.animFrame,flip:player.dir>0,offsetBX:80},n%8);
      if(sp){o.x=sp.x+(sp.w>>1)-o.offsetBX;o.y=sp.y+(sp.h>>1)-o.offsetBY;}
      else{o.x=player.x+10-o.offsetBX;o.y=player.y+24-o.offsetBY;}}
    else{const sp=spritePos(src,0);
      if(sp){o.x=sp.x+(sp.w>>1)-o.offsetBX;o.y=sp.y+(sp.h>>1)-o.offsetBY;}
      else{const c=objCenter(src);o.x=c.x-o.offsetBX;o.y=c.y-o.offsetBY;}}
    o.frame=0;n++;}
  return n;}
function skipToLabel(o,label){ // objupdate.c skipToLabel(...,true) (r13 O12)
  const li=findLabel(o,label);if(li<0)return false; // r23 label at cmdPc valid (objupdate.c:369)
  o.cmdPc=li;o.cmdTimer=0;o.cmdWaitAnim=0;
  const saved=o.readCommands;o.readCommands=true;o._forceCmd=true;
  o.cmdPc++; // consume LABEL, read next instruction now
  if(o.cmdPc<o.cmds.length&&o.cmdTimer<=0)runCommands(o);
  o.readCommands=saved;o._forceCmd=false;return true;}
function despawn(o){o.spawned=false;o.x=-32000;o.y=-32000;o.vx=o.vy=0;}

// ---------- object command interpreter (ObjCommands) ----------
// Command types from public format docs: 0 LEFT,1 RIGHT,2 WAIT,3 UP,4 DOWN,
// 5 SUBSTATE,6 SKIP,8 STATE,9 PREPARELOOP,10 DOLOOP,11 LABEL,12 GOTO,13 GOSUB,
// 14 RETURN,15/16 BRANCH,17 TEST,18 SETTEST,19 WAITSTATE,20 SPEED,21 X,22 Y,
// 23-29 reserved label-offset jumps,30 NOP,31/32 SKIPTRUE/FALSE,33 INVALID(loop)
function speedScale(v,o){ // r21 SET_X_SPEED (moteur.c:200) + MOVE_OBJECT instantSpeed (moteur.c:1430):
  // horloge_index=(layers_per_frame>>14)+1 (DES speedx); speed=eta*index only when
  // horloge[index]==0, else 0. MOVE_OBJECT: InstantX (move_x) types move
  // instantSpeed(speed)=speed/16 avg; other types move speed px/frame.
  // Badguy eta walk=1, no move_x -> 1px/frame (was 1/16, looked stuck).
  let idx=1;
  if(o&&o.state){const g=getDES(level.world,o.des);const a=g&&g.des.anims[o.state.anim];
    if(a&&a.speedx!==undefined)idx=(a.speedx&3)+1;}
  if(idx>1&&horloge[idx]!==0)return 0;
  const sp=v*idx;
  return (o&&!(o.flags&F.InstantX))?sp:sp/16;}
function doOneCmdWait(o){ // collision.c DO_ONE_CMD_WAIT (r11o-14)
  if(o.type===3)return; // r27L-22 DO_ONE_PINK_CMD never calls DO_ONE_CMD_WAIT (cage.c:191, data.c:1453)
  if(o.main===1){o.vx=0;o.vy=0;setObjState(o,0,0);}
  if(o.type===10&&o.main===0&&o.sub===0)o.vy=0;}
function runCommands(o){
  if(!o.readCmdFlag&&!o._forceCmd){o.currentCmd=30;return;} // GET_OBJ_CMD gate (r11o-13); proc still runs in updateObject
  if(o.type===0&&o.main===1&&o.sub===11)o.readCommands=false; // r23 special_pour_liv (collision.c:1974)
  if(!o.cmds.length)return;
  if(!o.readCommands){applyCmdMove(o);return;} // r23 DO_ONE_CMD continues (collision.c:1981)
  if(o.cmdTimer>0){o.cmdTimer--;if(o.currentCmd===2||o.currentCmd===30)doOneCmdWait(o);applyCmdMove(o);return;} // r23 DO_ONE_CMD_WAIT each frame
  if(o.cmdWaitAnim>0){ // WAITSTATE -> GO_WAIT, vblToEOA phase (r11o-14)
    o.cmdWaitAnim--;doOneCmdWait(o);
    if(o.cmdWaitAnim<=0)o.cmdPc++;
    applyCmdMove(o);return;
  }
  let guard=0;
  while(guard++<40){
    if(o.cmdPc>=o.cmds.length){o.cmdPc=0;break;}
    const c=o.cmds[o.cmdPc],type=c[0],arg=c[1]||0;o.currentCmd=type;
    if(type!==20){o.speedX=undefined;o.speedY=undefined;} // GO_SPEED only its own frames (r11o-16)
    if(type===0||type===1||type===3||type===4){ // LEFT/RIGHT/UP/DOWN for arg frames
      o.cmdDir=type===0?-1:type===1?1:0;
      o.cmdDirY=type===3?-1:type===4?1:0;
      if(o.cmdDir)o.dir=o.cmdDir;
      o.flip=o.dir>0;
      o.cmdTimer=arg;o.cmdPc++;break;
    }else if(type===2){o.cmdDir=0;o.cmdDirY=0;doOneCmdWait(o);o.cmdTimer=arg;o.cmdPc++;break;} // WAIT
    else if(type===30){o.cmdDir=0;o.cmdDirY=0;o.cmdTimer=arg;o.cmdPc++;break;} // NOP
    else if(type===5){setObjState(o,o.main,arg);o.vx=0;o.vy=0;o.cmdPc++;} // 35
    else if(type===8){setObjState(o,arg,o.sub);o.vx=0;o.vy=0;o.cmdPc++;} // 35
    else if(type===19){const g=getDES(level.world,o.des);const a=g&&o.state&&g.des.anims[o.state.anim];
      const spd=o.state?(o.state.animSpeed&15):1;
      const vbl=spd===0?1:Math.max(1,(a?a.frames:1)*spd*Math.max(1,arg)-horloge[spd]+1);
      o.cmdWaitAnim=vbl-1; // r23 nb_cmd=vblToEOA-1 horloge phase (basic.c:212)
      o.cmdDir=0;o.cmdDirY=0;doOneCmdWait(o);if(o.cmdWaitAnim<=0){o.cmdPc++;continue;}break;}
    else if(type===11){o.cmdPc++;} // LABEL
    else if(type===17){ // TEST
      const kind=arg,val=c[2]||0;if(kind<=4)o.param=val; // readTestArgs overwrites param (r13 O12)
      if(kind===0)o.testFlag=(o.flip===(val===1));
      else if(kind===1)o.testFlag=myRand(val)===0; // handle_GO_TEST kind1 (r11o-17)
      else if(kind===2){const savedFlip=o.flip,savedDir=o.dir;calcObjDir(o);o.testFlag=((o.flip?1:0)===val);o.flip=savedFlip;o.dir=savedDir;} // r23 TEST2 restore dir
      else if(kind===3)o.testFlag=(o.main===val);
      else if(kind===4)o.testFlag=(o.sub===val);
      else if(kind===70)o.testFlag=([9,165,3,144].includes(o.type)?(o.detectFlag===1):((o.detectFlag||0)!==0)); // OBJ_IN_ZONE (r11o-8)
      else if(kind===71)o.testFlag=!!o.hurtByFist; // hurtbyfist flag
      else if(kind===72)o.testFlag=!!o.readCommands; // TEST72 reads read_commands itself (r11o-13)
      else o.testFlag=false;
      o.cmdPc++;
    }
    else if(type===18){o.testFlag=(arg&1)===1;o.cmdPc++;} // 36 SETTEST
    else if(type===24||type===23){o.cmdPc=o.labelIdx[arg]||0;} // R_GOTO/R_SKIP
    else if(type===26||type===28){o.cmdPc=o.testFlag?(o.labelIdx[arg]||0):o.cmdPc+1;}
    else if(type===27||type===29){o.cmdPc=!o.testFlag?(o.labelIdx[arg]||0):o.cmdPc+1;}
    else if(type===12){const i=findLabel(o,arg);o.cmdPc=i>=0?i:o.cmdPc+1;}
    else if(type===15){const i=findLabel(o,arg);o.cmdPc=o.testFlag&&i>=0?i:o.cmdPc+1;}
    else if(type===16){const i=findLabel(o,arg);o.cmdPc=!o.testFlag&&i>=0?i:o.cmdPc+1;}
    else if(type===25||type===13){o.cmdStack=o.cmdStack||[];o.cmdStack.push(o.cmdPc+1);
      o.cmdPc=type===25?(o.labelIdx[arg]||0):Math.max(0,findLabel(o,arg));}
    else if(type===14){o.cmdPc=(o.cmdStack&&o.cmdStack.length)?o.cmdStack.pop():o.cmdPc+1;}
    else if(type===9){o.loopPc=o.cmdPc+1;o.loopCount=arg;o.cmdPc++;}
    else if(type===10){if(o.loopCount>1){o.loopCount--;o.cmdPc=o.loopPc;}else o.cmdPc++;}
    else if(type===20){ // SPEED arg0=frames, arg1=speedX, arg2=speedY (signed)
      o.cmdDir=0;o.cmdDirY=0;
      o.speedX=(c[2]>127?c[2]-256:c[2]);o.speedY=(c[3]>127?c[3]-256:c[3]);o.iframes=o.speedX;o.followId=o.speedY; // readSpeedArgs (r13 O12)
      o.vx=o.speedX;o.vy=o.speedY; // r27L-17 GO_SPEED sets speed only, no flip (collision.c:1978); 22/140 flip=0 per-frame, 123 cfg&4 in proc
      o.cmdTimer=arg;o.cmdPc++;break;
    }
    else if(type===21){const a1=arg>127?arg-256:arg,a2=(c[2]||0)>127?c[2]-256:(c[2]||0);o.link=a2;o.x=a1*100+a2;o.cmdPc++;} // readGoXYArgs signed
    else if(type===22){const a1=arg>127?arg-256:arg,a2=(c[2]||0)>127?c[2]-256:(c[2]||0);o.link=a2;o.y=a1*100+a2;o.cmdPc++;}
    else if(type===6){o.cmdPc+=1+arg;}
    else if(type===31){o.cmdPc+=o.testFlag?1+arg:1;}
    else if(type===32){o.cmdPc+=!o.testFlag?1+arg:1;}
    else if(type===33){o.cmdPc=0;continue;} // r23 INVALID wrap+read same frame (objupdate.c:246)
    else{o.cmdPc++;}
  }
  applyCmdMove(o);
}
function findLabel(o,id){ // skipToLabel: advance first, wraps; label at start = not found (r13 O12)
  for(let n=1;n<=o.cmds.length;n++){const i=(o.cmdPc+n)%o.cmds.length;
    if(o.cmds[i][0]===11&&o.cmds[i][1]===id)return i;}
  return -1;
}
function applyCmdMove(o){
  if(o.type===79){ // r27L-2 DO_ONE_STONECHIP_COMMAND (stoneman.c:304)
    if(o.currentCmd===0||o.currentCmd===1){o.flip=false;
      o.vx=o.state?speedScale(o.currentCmd===1?o.state.right:o.state.left,o):0;
      if(o.sub===9||o.sub===14)o.vy=o.vx;
      else if(o.sub===11||o.sub===12)o.vy=0;
      else if(o.sub===10||o.sub===13)o.vy=-o.vx;}
    else{o.vx=0;o.vy=0;}
    return;}
  if(o.cmdTimer<0&&o.cmdWaitAnim<=0)return;
  if(o.cmdDir){o.flip=o.cmdDir>0;o.dir=o.cmdDir;} // r23 DO_ONE_CMD flip each frame
  const st=o.state;
  if(o.currentCmd===20&&o.speedX!==undefined&&o.cmdTimer>=0){o.vx=o.speedX;o.vy=o.speedY;return;} // GO_SPEED frame only
  if(o.cmdDir){
    if(o.type===70&&!((o.main===0&&o.sub===0)||(o.main===1&&o.sub===0))){o.vx=0;return;} // DO_TRP_COMMAND LR gate
    if(o.type===70)setObjState(o,1,0);
    if(o.main===0){ // DO_ONE_CMD_LR_ATTENTE (r11o-15)
      if(o.sub===3||o.sub===6){o.vy=-8;o.readCommands=false;return;} // r23 attente keeps vx (collision.c:1902)
      if([11,2,22].includes(o.sub)){if(o.type===12)o._tir=true;return;}
      if(![1,2,11,22,3,9,4,5,6,15,16,17].includes(o.sub)){
        if(o.type!==12&&o.type!==14)setObjState(o,1,0);
        o.vx=o.state?speedScale(o.cmdDir>0?o.state.right:o.state.left,o):0; // r23 SET_X_SPEED sign from eta
        return;
      }
      return; // exception subs: no attente move
    }
    o.vx=st?speedScale(o.cmdDir>0?st.right:st.left,o):0; // r23 main1/2 SET_X_SPEED sign from eta
  }else if(o.cmdDirY){
    if(o.type===1)o.vy=o.cmdDirY*2;
    else if(o.type===10&&o.main===0&&o.sub===0)o.vy=o.cmdDirY*2;
    else if(o.type===24)o.vy=o.cmdDirY*1;
    else o.vy=0; // 39
  }
}
// ---------- object update ----------
function flushPendingSnd(o){ // DO_ANIM PlaySnd(eta.sound) if is_active
  if(o._pendingSnd!==null&&o._pendingSnd!==undefined&&o.active&&o.spawned)
    playSound(o._pendingSnd,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY,subEtat:o.sub,type:o.type}); // r25 sound0 clears history
  o._pendingSnd=null;
}
function isEOA(o){if(!o.state)return false;const g=getDES(level.world,o.des);const a=g&&g.des.anims[o.state.anim];if(!a)return false;const spd=o.state.animSpeed&15;return horloge[spd]===0&&((o.state.flags&16)?o.frame<=0:o.frame>=a.frames-1);} // r27R-11 basic.c:3 EOA (spd0: horloge[0]==0)
function advanceAnim(o){ // DO_ANIM (moteur.c:545)
  if(!o.state)return;
  const g=getDES(level.world,o.des);const a=g&&g.des.anims[o.state.anim];
  if(!a){flushPendingSnd(o);return;}
  const spd=o.state.animSpeed&15; // anim_speed 0 holds frame
  if(spd!==0&&horloge[spd]===0)o.frame+=(o.state.flags&16)?-1:1;
  flushPendingSnd(o); // r27R-13 partial: eta sound after frame step (frame reset still immediate in setObjState)
  // r27R-11 EOA transition unconditional: anim_frame>=frames_count || ==255
  // (reverse underflow -1 is the u8 255 case), even when horloge/spd blocked the step.
  if(o.frame>=a.frames||o.frame===255||o.frame<0){
    o.animDone=true;
    if(o.state.nextMain===o.main&&o.state.nextSub===o.sub){
      o.frame=(o.state.flags&16)?a.frames-1:0;o._pendingSnd=o.state.sound;flushPendingSnd(o);
    }else{
      const nm=o.state.nextMain,ns=o.state.nextSub;
      if(setObjState(o,nm,ns)){const g2=getDES(level.world,o.des);const a2=g2&&g2.des.anims[o.state.anim];
        o.frame=(o.state.flags&16)&&a2?a2.frames-1:0;o.ftick=0;} // r25 DO_ANIM EOA frame reset even same anim
      else o.frame=(o.state.flags&16)?a.frames-1:0;
      flushPendingSnd(o);
    }
  }
}
function objCenter(o){return{x:o.x+o.offsetBX,y:o.y+o.offsetBY};}
function reinitObject(o){ // REINIT_OBJECT (r11o-6)
  o.x=o.homeX;o.y=o.homeY;o.hp=o.initHp;o.vx=0;o.vy=0;o.cmdPc=0;o.cmdTimer=0;o.cmdWaitAnim=0;
  o.readCommands=o.cmds.length>0;o.dyingT=0;o.detectFlag=0;o.timer=0;o.iframes=-1;o.followId=-1;o.gravity1=0;o.gravity2=0;o.cmdDir=0;o.cmdDirY=0;o.currentCmd=30;o._splashFlag=false;o.displayPrio=computeDisplayPrio(o);applyObjInitExtras(o); // r27L-5/6/7/8 REINIT_OBJECT obj_init extras, hurtByFist kept
  o.alive=true;o.activeFlag=2;o.activeTimer=o.linkHasGendoor?0:120;o.spawned=!o.pool&&!o.dormant;o.active=false;o._reinitWait=true; // REINIT: is_active=0 (r13 O11)
  if(o.type===179||o.type===242){o.alive=false;o.spawned=false;o.param=0;} // r27L-7 herse next posts wait allocateOtherPosts
  setObjState(o,o.initMain,o.initSub);o.frame=(o.state&&(o.state.flags&16))?Math.max(0,objFrameSize(o).frames-1):0;o._pendingSnd=null;} // r25 obj_init no sound (null sentinel)
function stonebombRebond(o,gh){ // r25 DO_STONEBOMB_REBOND table (moteur.c:689)
  const bt=gh?gh.type:15;o.gravity1=0;o.gravity2=2;
  if(bt===9){o.vy=-7;} // ressort
  else if(SLOPE[bt]){const steep=Math.abs(SLOPE[bt][1]-SLOPE[bt][0])>=16;
    const dirS=SLOPE[bt][1]>SLOPE[bt][0]?-1:1;
    if(steep){o.vy=-2;o.vx=dirS*3;}else{o.vy=-4;o.vx=dirS*2;}} // 45deg vx48/16, 30deg vx32/16
  else{o.vy=-4;} // flat/passthrough: vx unchanged, no friction
  o.flip=o.vx>0;o.dir=o.flip?1:-1;}
function stoneExplosion(o){ // r27L-2 DO_STONE_EXPLOSION/allocateStoneChips/setStoneChipPos (stoneman.c:346-457)
  const c=objCenter(o);playSound(84,{owner:'obj'+o.idx,x:c.x,y:c.y});
  const alloc=(srcX,subs)=>{for(const sub of subs){
    const q=objects.find(q=>q.type===79&&!q.active&&q.initSub===sub)||objects.find(q=>q.type===79&&!q.active);
    if(!q)continue;q.alive=true;q.spawned=true;q.active=true;q.activeFlag=0;q.t=0;q.frame=0;
    setObjState(q,0,sub);q.cmdPc=0;q.cmdTimer=0;q.cmdWaitAnim=0;q.readCommands=true;q.flip=false;
    q.x=(srcX+o.offsetBX)-q.offsetBX;q.y=(o.y+o.offsetBY)-q.offsetBY;
    const dx=(q.offsetBX>>1)-q.offsetBX,dy3=Math.trunc(q.offsetBY/3);
    if(sub===9||sub===11||sub===13)q.x-=dx;else q.x+=dx;
    if(sub===9||sub===10)q.y-=q.offsetBY+dy3;
    else if(sub===11||sub===12)q.y-=q.offsetBY;
    else q.y+=dy3-q.offsetBY;
    q.vx=q.state?speedScale(sub>=10&&sub%2===0?q.state.right:q.state.left,q):0;
    if(sub===9||sub===14)q.vy=q.vx;else if(sub===11||sub===12)q.vy=0;else q.vy=-q.vx;
    q.homeX=q.x;q.homeY=q.y;}};
  if(o.main===2&&o.sub===1){alloc(o.x+20,[10,12,14]);alloc(o.x,[9,11,13]);} // x+=20 spd-1, x-=20 spd+1 (src x net orig)
  else alloc(o.x,o.vx>0?[9,11,13]:[10,12,14]);
  o.active=false;if(o.type===47){o.alive=false;o.spawned=false;}else{o.y=cam.y+484;o.spawned=false;}
  spawnPool(83,c.x-80,c.y-86);} // allocateExplosion +10 (r27-21)
function explodeNote1(o){ // saxo.c DO_EXPLOSE_NOTE1: snd244+explosion+8x102 flip=index%2 (r13 O21)
  const c=objCenter(o);playSound(244,{owner:'obj'+o.idx,x:c.x,y:c.y});
  spawnPool(83,c.x-80,c.y-86); // r27-21 allocateExplosion +10
  const V=[[-1,-1],[1,-1],[-1,1],[1,1],[-2,0],[2,0],[0,-2],[0,2]];let made=0;
  for(const q of objects){if(made>=8)break;if(q.type!==102||q.spawned)continue;
    q.alive=true;q.spawned=true;q.active=true;q.activeFlag=0;q.x=o.x;q.y=o.y;q.t=0;
    q.vx=V[made][0];q.vy=V[made][1];q.flip=(made%2)===1;q.dir=q.flip?1:-1;
    setObjState(q,2,5);skipToLabel(q,1);made++;}
  o.alive=false;o.spawned=false;}
function allocatePaillette(src){ // special.c allocatePaillette (r13 O25)
  let o=objects.find(q=>q.type===75&&!q.spawned)||objects.find(q=>q.type===75);
  if(!o)return null;
  o.alive=true;o.spawned=true;o.active=true;o.activeFlag=0;o.activeTimer=0;
  o.x=src.x-40;o.y=src.y-20;o.frame=1;o.initMain=0;o.initSub=0;
  setObjState(o,0,0);o.frame=1;return o;}
function allocateNote2(src,a2){ // saxo.c allocateNote2: spawns another 92 (r13 O21)
  if(!(src.iframes>0))return;
  const q=objects.find(q=>q.type===92&&!q.spawned);if(!q)return;
  q.flip=false;q.dir=-1;q.vx=0;q.vy=0;
  const half=(src.offsetBX/2)|0;
  q.x=src.x+(a2?-half:half);q.y=src.y;q.homeX=q.x;q.homeY=q.y;
  q.alive=true;q.spawned=true;q.active=true;q.activeFlag=0;q.t=0;
  setObjState(q,0,a2+2);skipToLabel(q,1);
  q.gravity1=0;q.iframes=src.iframes-1;q.param=10;
  spawnPool(83,q.x+q.offsetBX-80,q.y+q.offsetBY-86); // r27-21 allocateExplosion +10
}
function rayInZone(o){ // DO_RAY_IN_ZONE after command (r11o-8/24/25)
  if(!(o.flags&F.DetectZone))return;
  const inZone=[9,165,3,144].includes(o.type)?o.detectFlag===1:o.detectFlag!==0;
  if(!inZone)return; // r23 OBJ_IN_ZONE predicate (basic.c:573)
  const t=o.type;
  if(t===0){ // DoBadGuy1RaymanZDD: flip differs, 1/0|0/0, ray face 0/18
    if(o.flip!==(player.dir>0)&&((o.main===1&&o.sub===0)||(o.main===0&&o.sub===0))&&player.faceT>0){
      o.vx=0;o.vy=0;setObjState(o,0,2);skipToLabel(o,o.flip?8:7);}} // r23 ZDD clear vy
  else if(t===9||t===165){ // DoBadGuy23RaymanZDD
    if(o.main===1&&o.sub===11)setObjState(o,1,14);
    else if((o.main===0&&o.sub===0)||(o.main===1&&o.sub===0)){
      setObjState(o,1,11);o.readCommands=false;skipToLabel(o,o.flip?3:2);}}
  else if(t===12){ // DoChasseurRaymanZDD
    if(o.main===0&&(o.sub===0||o.sub===2)){o.vx=0;o.vy=0;setObjState(o,0,2);o.readCommands=false;
      calcObjDir(o);o.cmdDir=o.flip?1:-1;o.currentCmd=o.flip?1:0;}}
  else if(t===3){if(o.state&&(o.state.flags&1))skipToLabel(o,0);} // lidolpink ZDD
  else if(t===55){if(o.sub===1)setObjState(o,0,5);} // DoMusicienRaymanInZDD
  else if(t===57){if(o.main===0&&o.sub===4)skipToLabel(o,99);} // stalag: label only, no spawn (r11o-28)
  else if(t===150){ // SKO_ray_in_zone (r13 O04)
    if(!sko||!sko.rubis)skoInit(o);
    if(sko.phase===0&&o.main===0){
      if(o.sub===0){setObjState(o,0,1);skipToLabel(o,2);sko.frap=0;}
      else if(o.sub===2||o.sub===3){setObjState(o,0,4);skipToLabel(o,3);}}}
  else if(t===123){ // DoBlackToonRaymanZDD by follow_sprite (r13 O19)
    const rayMain2=(RAY_STATES2[curAnimName]||[0])[0]===2; // r27-8 ray.main_etat==2 (grapin7/win3/climb4/hang5 excluded, hurt2/8 included)
    if(o.follow===7){if(o.main===1&&o.sub===1&&!rayMain2)skipToLabel(o,5);}
    else if(o.follow===4){if(!rayMain2&&o.main===1&&o.sub===0){
      calcObjDir(o);o.param=(player.y-6)-o.offsetHY;
      if(o.param<o.y-16){skipToLabel(o,4);o.gravity1=0;o.gravity2=6;o.y--;}}}
    else if(o.follow===3){if(o.main===0&&o.sub===0&&!rayMain2){
      calcObjDir(o);o.param=(player.y-10)-o.offsetHY; // r27-7 ray.y+offset_hy20, player.y=ray.y+30 (blacktoon.c:227)
      if(o.param<o.y-16){skipToLabel(o,4);o.gravity2=6;o.gravity1=0;o.timer=255;o.y--;}}}
    else if(o.follow===2){if(o.main===0&&o.sub===0&&!rayMain2){
      calcObjDir(o);skipToLabel(o,4);o.gravity1=0;o.gravity2=6;o.y--;}}
  }
}
function restoreGendoorNote(o){/* restore_gendoor_link/correct_gendoor_link(1): link groups already rebuilt at level init; partial S29 */}
function wizardDo(o){ // DO_WIZARD; sub5 EOA: bonus level not in demo -> stop, mark unresolved
  if(o.sub===1){
    if(tings>=10){o.link=tings;setObjState(o,0,2);player._wizFreeze=1;setAnim('idle');}
    else{setObjState(o,0,10);o.flip=false;o.dir=-1;}
  }else if(o.sub===3){
    player._wizFreeze=1;
    if(horloge[2]===0&&(o.link-tings<10)){tings--;} // r25 wizard sub3 no fixontemp
  }else if(o.sub===5){
    player._wizFreeze=1;
    if(o.frame>=(objFrameSize(o).frames||1)-1){
      setObjState(o,0,0);player._wizLatch=true;player._wizFreeze=0;o._bonusUnresolved=true;
      startFadeIn();o._bonusUnresolved=true; // r25 bonus absent: fade back, no black soft-lock (bonus.c unresolved)
    }}}
const ZONEDIFFX={5: -50, 8: -80, 12: 250, 14: 250, 16: -60, 17: -60, 20: 60, 26: -60, 31: -50, 38: -50, 42: -50, 48: -50, 58: -50, 73: 60, 75: 150, 82: -50, 89: -50, 94: 450, 95: -50, 97: 100, 99: -50, 100: 200, 108: 100, 123: 150, 124: -50, 134: -80, 141: -50, 142: -50, 147: 200, 162: -50, 163: -50, 164: -50, 167: -80, 172: 200, 173: 40, 174: 200, 178: -50, 179: -50, 184: 200, 192: 100, 200: 40, 206: 450, 212: 40, 225: 200, 226: 200, 228: -50, 240: -50, 241: -50, 242: -50, 244: 100},ZONEDIFFY={38: -50, 42: -50, 52: 300, 58: -50, 81: 120, 82: -50, 84: 150, 87: 200, 88: 200, 94: 350, 95: -50, 97: 300, 100: 200, 101: 140, 122: 50, 124: -50, 140: 120, 141: -50, 142: -50, 146: 100, 147: 300, 149: 200, 152: 120, 159: 150, 160: 150, 162: -50, 163: -50, 168: 120, 169: 120, 172: 120, 173: 200, 174: 200, 178: 20, 179: 20, 184: 200, 198: 150, 200: 50, 206: 350, 212: 150, 218: 50, 219: 100, 220: 150, 225: 200, 226: 200, 241: 20, 242: 20, 249: 50}; // data.c zonediffx/y (r13 O10)
function inActionZone(o){ // moteur.c in_action_zone: origin screen coords
  if(!(o.flags&F.KeepActive)&&(Math.abs(o.x-(cam.x+160))>=660+viewHalf||Math.abs(o.y-(cam.y+100))>=600))return false; // r23 build_active_table gate (moteur.c:1532)
  const sx=o.x-cam.x+8,sy=o.y-cam.y;let zdx=ZONEDIFFX[o.type]||0,zdy=ZONEDIFFY[o.type]||0;
  if(o.flags&F.KeepActive){
    if(o.type===150&&sko&&sko.there)return true;
    if([94,143].includes(o.type))return true;
    if(o.type===10)return ((sx+283+viewHalf)&0xffff)<727+viewExtra;
    if(o.type===157)return ((sx+283+viewHalf)&0xffff)<783+viewExtra;
    if(o.type===220||o.type===219){const stn=objects.find(q=>q.type===220);
      if(o.type===220&&sy+zdy>-50&&((sx+283+viewHalf)&0xffff)<783+viewExtra&&stn&&stn.hp===0){stn.hp=10;setObjState(stn,2,4);}
      return !!(stn&&stn.hp!==0);}
  }
  if(o.active){zdx+=60;zdy+=60;}
  if(sx<-284-zdx-viewHalf||sx>zdx+444+viewHalf||sy<-144-zdy||sy>zdy+304)return false;
  if(o.y+o.offsetBY<-30||o.y>level.h*16+30)return false;
  if(o.x+o.offsetBX*2<0||o.x>level.w*16)return false;
  if(o.type===150&&sko)sko.there=true; // IsBossThere set on zone entry
  return true;}
function updateObject(o){
  if(!o.alive||!o.spawned)return; // r23 no far-reinit: SET_ACTIVE_FLAG alive only (moteur.c:348), dead fish stay dead
  if(o._justSpawned===tick)return; // r23 allocated this frame not in actobj yet
  if(o.type===164||o.type===158){o.active=inActionZone(o);return;} // r23 door/swapper actobj判定 (frame.c:838)
  const c=objCenter(o);
  let near=inActionZone(o); // r13 O10
  const wasActive=o.active;
  o.active=near;
  o.detectFlag=o.detectFlag||0;
  const willActive=near&&!(o.activeTimer>0||(!(o.flags&F.KeepLinked)&&o.activeFlag>=2&&(o.activeFlag===2||o.type!==10)));
  if(willActive&&(o.flags&F.DetectZone)){ // r23 detect only active (collision.c:1292) // collision.c SET_DETECT_ZONE_FLAG (r13 O09)
    const dz=o.detectZone!==undefined?o.detectZone:40;
    const fr=objFrameRect(o)||[0,0,32,32];
    let zx=o.flip?o.x+2*o.offsetBX-fr[0]-fr[2]:o.x+fr[0],zy=o.y+fr[1],zw=fr[2],zh=fr[3];
    const front=()=>{if(!o.flip)zx-=dz;else zx+=(zw>>1);zw=dz+(zw>>1);}; // standard_frontZone
    if(o.type===5||o.type===12){zw+=dz*2;zx-=dz;} // wizard/hunter both sides
    else if(o.type===21){/* photographe: anim box unchanged */}
    else if(o.type===123){ // blacktoon by follow_sprite
      if(o.follow===3){if(o.main===0&&o.sub===0){zh+=dz;zy-=dz;zw+=dz;zx-=(dz>>1);}}
      else if(o.follow===7){if(o.main===1&&o.sub===1){zx=zx-1+(zw>>1);zy+=(zh>>1);zw=20;zh+=dz;if(!o.flip)zx-=zw;}}
      else if(o.follow===4){zy-=dz+zh;zx-=(zw>>1);zw+=zw;zh+=dz;}
      else if(o.follow===2){zy-=dz+zh;zh=dz+zh;zw+=dz*2;zx-=dz;}
    }
    else front(); // incl. dz=-96 (70/150): negative width, inter_box semantics
    const inZone=zdcOverlap({x:zx,y:zy,w:zw,h:zh});
    if(inZone){if(o.detectFlag===0)o.detectFlag=1;else if(o.detectFlag===1)o.detectFlag=2;
      else{o.detectFlag++;if(o.detectFlag===20)o.detectFlag=2;}}
    else{o.detectFlag=0;if(o.type===21){o.hurtByFist=false;o._photoLatch=false;}} // r27-1 SET_DETECT_ZONE_FLAG out-of-zone clears photographe hurtbyfist (collision.c:1487)
    o.detect=o.detectFlag>0;
  }else if(willActive){o.detectFlag=0;o.detect=false;}
  if(o.hitT>0)o.hitT--;
  // switchOff at EOA (r11o-10)
  if(((o.flags&F.SwitchOff)||(o.type===161&&o.sub===23)||(o.type===83&&o.sub===1))&&isEOA(o)){ // r23 switchOff EOA predicate
    o.alive=false;o.spawned=false;if([75,170].includes(o.type)){o.x=-32000;o.y=-32000;}return;}
  if(!o.active){
    // SET_ACTIVE_FLAG out of zone (moteur.c:348): flag2->1; flag0/4 -> flag4 and
    // REINIT whole link group once all are flag4. No was_active requirement:
    // water-dead objects (is_active=0,y=ymap+484) reinit through here (r22).
    if(o.activeFlag!==1){o.activeTimer=0; // r23 SET_ACTIVE_FLAG order (moteur.c:348)
      if(o.flags&F.KillOutside){o.x=-32000;o.y=-32000;o.alive=false;o.spawned=false;o.activeFlag=1;return;}
      else if(o.activeFlag===2)o.activeFlag=1;
      else if(!o.pool&&!o.dormant&&(o.activeFlag===0||o.activeFlag===4)){
        if(o.flags&F.Always)reinitObject(o);
        else{o.activeFlag=4;
          const grp=o.group&&o.group.length?o.group:[o];
          if(o.type===10||grp.every(g=>g.activeFlag===4))grp.forEach(g=>{if(!g.dormant)reinitObject(g);});} // r23 fish group special
      }
    }
    return;
  }
  if(o.activeTimer>0||(!(o.flags&F.KeepLinked)&&o.activeFlag>=2&&(o.activeFlag===2||o.type!==10))){
    // SET_ACTIVE_FLAG: in zone but timer/flag gate -> not active yet (r13 O11)
    if(o.activeTimer>0)o.activeTimer--;
    o.active=false;return;}
  if(!wasActive&&(o.flags&F.KeepLinked))allocateNova(o); // r23 make_active nova (moteur.c:348)
  o.activeFlag=0; // make_active (moteur.c:230)
  o.t++;o._wasSpawned=true;
  if(o.type===161){advanceAnim(o);if(o.sub===23&&o.animDone){o.alive=false;o.spawned=false;}return;} // DO_OBJECTS: 161 switchOff only
  const prevVx=o.vx,prevVy=o.vy;
  o.vx=(KEEP_VX_TYPES.has(o.type)||o.readCommands||o.cmdDir||(o.flags&F.InstantX))?prevVx:0; // r23 chase keeps vx
  o.vy=prevVy;
  runCommands(o);
  if(o.type!==150&&o.hp===0&&o.state&&(o.state.flags&8))o.hp++; // DO_OBJECTS hp correction (r11o-10)
  rayInZone(o);
  // type-specific behaviour (evidence: type flags + ETA + commands; see report)
  const t=o.type;
  if(t===12){ // DO_TIR (r11o-21/25)
    if((o.currentCmd===0||o.currentCmd===1)&&o.main===0&&o.sub===2)o.link=0; // r23 DO_TIR gate, no sub21 reset (data.c:1462)
    if((o.currentCmd===0||o.currentCmd===1)&&o.main===0&&o.sub===11&&!o.link){o.link=1;
      const b=spawnPool(13,0,0,2,2);
      if(b){b.x=o.x+o.offsetBX-b.offsetBX+(o.flip?64:-64);b.y=o.y;b.frame=0;
        b.homeX=b.x;b.homeY=b.y;b.vy=0;b._etaGravClear=true; // DO_TIR init overwrite
        b.dir=o.flip?1:-1;b.flip=o.flip;b.vx=b.dir*2; // DO_BALLE eta speed +-2
        skipToLabel(b,o.flip?3:1);
        playSound(24,{owner:'obj'+b.idx,x:b.x+b.offsetBX,y:b.y+b.offsetBY});}
    }
  }else if(t===10){ // DO_PYRANHA (r13 O17)
    let canFree=false;
    if(o.main===0){
      if(o.y+o.offsetBY+20<cam.y+VH)o.timer=(o.timer||0)+1;
      if(o.sub===3)o.vy=0;
      else if(o.sub===9){o.vy=6;
        if(cam.y+VH<o.y+o.offsetHY||o.y+o.offsetBY+14>level.h*16){
          if(o.y+o.offsetBY+14>level.h*16)spawnPool(19,c.x-40,(level.h-1)*16-((blockFlags(blockTypeAt(c.x,o.y+o.offsetBY))&2)?32:42)); // r27-22 allocate_splash non-water (special.c:506)
          o.timer=0;o.active=false;o.y=cam.y+VH;o.alive=false;o.spawned=false;
          canFree=!objects.some(q=>q.type===10&&q.homeX===o.homeX&&q.active&&(q.timer||0)<100);}}
      else if(o.y+o.offsetBY<cam.y){o.active=false;o.y=cam.y+VH;o.alive=false;o.spawned=false;
        canFree=!objects.some(q=>q.type===10&&q.homeX===o.homeX&&q.active&&(q.timer||0)<100);}
    }
    if(o.timer===100)canFree=!objects.some(q=>q.type===10&&q.homeX===o.homeX&&q.active&&(q.timer||0)<100);
    if(canFree){const q=objects.find(q=>q.type===10&&q.homeX===o.homeX&&!q.active); // r23 fish alloc !is_active
      if(q){q.alive=true;q.spawned=true;q.active=true;q._justSpawned=tick;
        q.y=cam.y+VH;q.x=o.homeX;
        if(q.y+q.offsetBY>(level.h-1)*16){q.y=(level.h-1)*16-q.offsetBY;
          spawnPool(19,q.x+q.offsetBX-40,q.y+q.offsetBY-42);}
        q.hp=o.initHp;q.timer=0;q.readCommands=true; // r23 direct etat, keep frame/speed (poisson.c:168)
        q.main=o.initMain;q.sub=o.initSub;q.state=stateOf(level.world,q.eta,q.main,q.sub);skipToLabel(q,1);}}
  }else if(t===70){ // DO_TRP_ATTAK (r11o-27)
    o.timer=Math.max(0,(o.timer||0)-1);if(o.windTimer>0)o.windTimer--;
    const a2=(o.sub===6&&o.frame>=10)||o.sub===7;
    const blowing=o.main===0&&(((o.sub===2&&o.frame>=10)||o.sub===4)||a2);
    if(blowing){
      o.timer=100;o.windTimer=100; // trompetteWind timer=100 each blowing frame
      const fr=objFrameRect(o)||[0,0,40,60];
      let wx=o.flip?o.x+2*o.offsetBX-fr[0]-fr[2]:o.x+fr[0],wy=o.y+fr[1]; // r25 GET_ANIM_POS flip mirror (trumpet.c:74)
      const ww=fr[2]+92,wh=(fr[3]>>1)+2;
      wx+=o.flip?-(16-fr[2]):-(76+fr[2]); wy+=(wh>>2);
      if(zdcOverlap({x:wx,y:wy,w:ww,h:wh})){
        let f=7; if((!o.flip&&!a2)||(o.flip&&a2))f=-7;
        windForce+=f;
        if(!player.hang)player.decalage=windForce<<8; // r25 wind no decalage while hang main5 // assign total wind (r11o-27)
      }
    }
    // DoTrompetteRaymanZDD: in zone, cooldown 0, idle/walk -> label 5 (blow)
    if(o.detectFlag!==0&&o.timer===0&&((o.main===0&&o.sub===0)||(o.main===1&&o.sub===0)))skipToLabel(o,5); // r25 trumpet cooldown expires in zone (trumpet.c:149)
    if(o.main===0&&o.sub===1){o.vy=-8;o.cmdDir=0;o.readCommands=false;o.currentCmd=2;} // death GO_WAIT
  }else if(t===26){ // DO_SPECIAL_PLATFORM CRUMBLE (r13 O25)
    const release=()=>{if(player.standingOn===o){player.standingOn=null;player.onGround=false;
      setAnim('jumpTop');player.vy=0;player.jumpTime=0;player.link=0;player.decalage=0; // r25 CRUMBLE release 2/1+Reset_air_speed
      storeAir(player,player.rolling?'roll':'norm',player.rolling?48:32,player.rolling?-48:-32);}}; // r27-18
    if(o.link!==0){
      if((player.standingOn===o||o.link!==20)&&--o.link===0)setObjState(o,0,11);
    }else if(o.param!==0){
      o.param--;
      if(level.world===1)o.displayPrio=(horloge[2]!==0)?0:4; // r27L-20 horloge[2] flicker 0/4
      if(o.param<=o.iframes){release();o.followEnabled=false;}
    }else if(level.world!==1){
      release();
      if(o.sub===6&&o.animDone){reinitObject(o);o.link=20;o.followEnabled=true;
        o.param=o.iframes=Math.max(1,(objFrameSize(o).frames||1)*Math.max(1,o.state?o.state.animSpeed&15:1)-2);}
      if(o.sub===20)o.followEnabled=true;
    }else{
      o.active=false;o.activeFlag=4;o.displayPrio=4;o.followEnabled=true;release();
    }
  }else if(t===150){ updateSkops(o,c); }else if(t===37){ // DO_TARZAN (r13 O06)
    if(o.main===0&&o.sub===4){
      player.vignette=1;
      const g=objects.find(q=>q.type===38&&!q.active); // r27-14 !is_active (objupdate.c:595)
      if(g){g.alive=true;g.spawned=true;g.active=true;g.activeFlag=0;
        setObjState(g,2,2);
        g.x=o.x+o.offsetBX+g.offsetBX;g.y=o.y+50;g.vy=-2;g.vx=1;
        setObjState(o,0,3);o.vy=-8;}
      // no free graine: stay sub4 and retry next frame
    }
  }else if(t===165){ // DO_PTI_ESQUIVE/calc_esquive_poing (r13 O18)
    const unkX=fist?fist.x:player.x+10; // poing centre / ray centre
    const unkY=fist?fist.y+8:player.y+9; // r23 calc_esquive_poing
    const diffX=unkX-(o.x+o.offsetBX),diffY=Math.abs(o.y+o.offsetHY-unkY);
    const unk=(o.detectZone||40)*4;
    const charging=player.charge>0;
    const poingFlip=fist?fist.flip:(player.dir>0);
    if((fist||charging)&&diffY<15&&Math.abs(diffX)<=unk){
      if(poingFlip!==o.flip&&((o.main===0&&(o.sub===0||o.sub===2))||o.main===1)){
        o.vx=0;o.vy=0;setObjState(o,0,15);o.readCommands=false;skipToLabel(o,o.flip?3:2);} // r23 early-return, no sub16->17
    }else if(o.main===0&&o.sub===16)setObjState(o,0,17);
  }else if(t===130){ // DO_BLKTOON_EYES_CMD: keep x speed, flip on sign change
    const sp=o.state?speedScale(o.flip?o.state.right:o.state.left,o):0;
    if(sp&&o._prevSpdX&&Math.sign(sp)!==Math.sign(o._prevSpdX)){o.vx=o._prevSpdX;o.flip=!o.flip;} // 62
    else if(sp)o.vx=sp;
    o._prevSpdX=o.vx;
  }else if(t===157){ updateEau(o,c); }else if(t===197){ // DO_MEDAILLON_TOON frame sounds
    if(o.sub>=32&&o.sub<=37){
      if(o.frame===41&&o._medF!==41)playSound(192,{owner:'obj'+o.idx,x:c.x,y:c.y});
      if(o.frame===64&&o._medF!==64)playSound(193,{owner:'obj'+o.idx,x:c.x,y:c.y});
      o._medF=o.frame;
    }else if(o.sub===38){o.alive=false;o.spawned=false;}
  }else if(t===219){ // DO_CORDE_COMMAND (r13 O30)
    const stone=objects.find(q=>q.type===220);
    if(stone){
      if(o.main===0)o.y=stone.y+(o.x<stone.x?112:120);
      let hit=false;
      if(player.superHelico>0&&curAnimName==='superHelico2'){ // ray 2/15
        const offs={16:[48,24],17:[48,32],18:[56,40],19:[56,40],20:[56,64]}[o.sub];
        if(offs)hit=overlapBox((player.x-70)+57,(player.y-30)+26,46,4,
          {x:o.x+126,y:o.y+offs[0],w:4,h:offs[1]});
      }
      if(hit){
        if(--o.hp===0){o.hp=o.initHp;
          if(o.sub<19)setObjState(o,0,o.sub+1);
          else{setObjState(o,0,21); // DO_CORDE_CASSE
            if(stone.hp===10)stone.hp=5;else{stone.hp=1;setObjState(stone,0,23);}
            const bas=objects.find(q=>q.type===222&&!q.active); // r27-14 !is_active (special.c:1298)
            if(bas){bas.alive=true;bas.spawned=true;bas.active=true;bas.activeFlag=0;bas.x=o.x;bas.y=o.y;bas.vy=1;bas.gravity2=4;setObjState(bas,2,3);}}}
        if(stone.iframes===0){ // DO_FUMEE_CORDE(obj.x+128, ray.y+30); 221 x=value-142
          const fum=objects.find(q=>q.type===221&&!q.active); // r27-14 !is_active (special.c:1325)
          if(fum){fum.alive=true;fum.spawned=true;fum.active=true;fum.activeFlag=0;
            fum.x=(o.x+128)-142;fum.y=(player.y-30)+30-98;fum.t=0;}}
        stone.param=0;
      }else stone.param=(stone.param||0)+1;
    }
  }else if(t===222){ /* cordebas: DO_ONE_CMD only */
  }else if(t===221){ // DO_CFUMEE_COMMAND
    o.y=(player.y-30)-98;
    const stone=objects.find(q=>q.type===220);
    if(o.frame>=(objFrameSize(o).frames||1)-1&&
       horloge[o.state?o.state.animSpeed&15:0]===0&&stone&&stone.iframes===0){ // r27L-20 DO_CFUMEE horloge[anim_speed]
      o.alive=false;o.spawned=false;o.active=false;}
  }else if(t===220){ // DO_PAC_COMMAND (speed_y move_y fixed, integrate /16)
    if(o.hp===0&&o.x<(player.x-70)+47&&o.x+186>(player.x-70)){o.hp=10;setObjState(o,2,4);}
    if(o.hp>=2){
      if(o.vy<16){if(horloge[8]===0)o.vy++;} // r27L-20 DO_PAC horloge[8]/[3]
      else if(horloge[8]===0&&horloge[3]===0)o.y++;
    }else o.vy=0;
    o.iframes=(o.param||0)>=2?0:1;o.param=0;
  }else if(t===64){ /* DO_AUTO_SCROLL */ }else if(t===57){ /* stalag via ZDD label99 (r11o-28) */
  }else if(t===44){ // CLASH moving hazard (commands)
  }else if(t===121){ // DO_ECLAIR_COMMAND (r11o-1)
    if(o.currentCmd===0||o.currentCmd===1){ // GO_LEFT/RIGHT
      if(o.state)o.vx=(o.currentCmd===1?1:-1)*Math.abs(speedScale(o.currentCmd===1?o.state.right:o.state.left,o));
      o.vy=0;}
    if(blockTypeAt(o.x+o.offsetBX,o.y+o.offsetBY)===1){ // r25 DO_ECLAIR offset_by sample (bbmont.c:1612)
      const b=objects.find(q=>q.type===115&&!q.active);
      if(b){b.alive=true;b.spawned=true;b.active=true;b.x=o.x-32;b.y=o.y-48;b.homeX=b.x;b.homeY=b.y; // r25 BB1 home updated
        b.iframes=255;b.param=30;b.link=30;
        b.frame=0;b.cmdPc=-1;b.cmdTimer=0;b.readCommands=false;setObjState(b,0,4);}
      o.alive=false;o.spawned=false;}
  }else if(t===115){ // BB1_PLAT special platform (r11o-35)
    if(o.cmdDirY<0)o.vy=-1;else if(o.cmdTimer>0&&!o.cmdDirY)o.vy=0;
    if(o.sub===20){if(player.standingOn===o||o.link!==o.param)o.link--;
      if(o.iframes===0||o.link===0)setObjState(o,0,7);else o.iframes--;}
    if(o.sub===7){ // BB1_PLAT: release follow every frame (r13 O25)
      if(player.standingOn===o){player.standingOn=null;player.onGround=false;setAnim('fall');player.vy=0;player.jumpTime=0;player.link=0;player.decalage=0;storeAir(player,player.rolling?'roll':'norm',player.rolling?48:32,player.rolling?-48:-32);} // r25 BB1 release Reset_air_speed; r27-18 group
      if(o.frame>=(objFrameSize(o).frames||1)-1&&horloge[o.state?o.state.animSpeed&15:0]===0){ // r27L-20 EOA horloge
        o.alive=false;o.spawned=false;o.active=false;}}
  }else if([178,179,241,242].includes(t)){ // doHerseCommand/allocateOtherPosts (r13 O27)
    if((t===178||t===241)&&!o.link){o.link=1;o.param=0x1000;o.field1C=1;
      o.frame=myRand(Math.max(0,(objFrameSize(o).frames||1)-1));
      let i=1,cur=objects[o.linkInit],guard=0;
      while(cur&&cur!==o&&(cur.type===179||cur.type===242)&&guard++<objects.length){
        cur.alive=true;cur.spawned=true;cur.active=true;cur.activeFlag=0;cur.field1C=1;
        cur.frame=(o.frame+i)%(objFrameSize(o).frames||1); // r27-20 allocateOtherPosts: main-post frames_count (collision.c:2605)
        cur.initX=(o.initX!==undefined?o.initX:o.homeX)+i*((o.initHp-2)<<5); // r27-20 init_x from main init_x
        cur.initY=o.initY!==undefined?o.initY:o.homeY;
        cur.homeX=cur.initX;cur.x=cur.initX;cur.homeY=cur.initY;cur.y=cur.initY;
        cur.param=o.param-(i<<8);
        i++;cur=objects[cur.linkInit];}
    }else if(o.spawned){o.vx=0;o.vy=sinYspeed(o,24,40,'param');}
  }else if(t===123){ // blacktoon.c by cmd/config (r13 O19)
    const cfg=o.config||0;
    // r27-9 get_center_x/y for TYPE_BLACKTOON1 (basic.c:286,386) + test_allowed latch (collision.c:1784)
    const blkCenX=[5,6,7].includes(o.follow)?80:40;
    const blkCenY=o.follow===5?72:(o.follow===6||o.follow===7)?(o.vy>0?64:78):40;
    const blkChdir=()=>{if(blockTypeAt(o.x+blkCenX,o.y+blkCenY)!==1)return false;
      const idx=Math.floor((o.x+blkCenX)/16)+Math.floor((o.y+blkCenY)/16)*level.w;
      if(idx===o._testBlockIndex)return false;o._testBlockIndex=idx;return true;};
    if(o.currentCmd===20){ // DO_BLK_SPEED_COMMAND: speed=iframes/followId
      if(cfg&4){if(blkChdir())skipToLabel(o,99); // r27-9 centre+test_allowed
        o.vx=o.iframes||0;o.vy=o.followId||0;
        if(o.vx>0){o.flip=true;o.dir=1;}else if(o.vx<0){o.flip=false;o.dir=-1;}}
      if(cfg&8){o.vx=o.iframes||0;o.vy=o.followId||0;}
    }else if(o.currentCmd===0||o.currentCmd===1){ // DO_BLK_LR_COMMAND
      if(o.main===0&&o.sub===4){if(o.state)o.vx=-o.cmdDir*Math.abs(speedScale(o.cmdDir>0?o.state.right:o.state.left,o));}
      else{
        o.flip=o.currentCmd===1;o.dir=o.flip?1:-1;
        if(cfg&2){if(o.state)o.vx=o.cmdDir*Math.abs(speedScale(o.cmdDir>0?o.state.right:o.state.left,o));
          if(isSolidPx(c.x+o.dir*18,c.y))skipToLabel(o,o.currentCmd===0?3:2);}
        if(cfg&1){o.vy=sinYspeed(o,48,40,'followId');
          if(blkChdir()){o.x-=o.vx; // r27-9 centre (follow5 y+72) + test_allowed latch
            skipToLabel(o,o.currentCmd===0?3:2);o.flip=o.currentCmd===0;o.dir=o.flip?1:-1;}
          if(o.state)o.vx=o.cmdDir*Math.abs(speedScale(o.cmdDir>0?o.state.right:o.state.left,o));}
        if(cfg&0x10){if(o.state)o.vx=o.cmdDir*Math.abs(speedScale(o.cmdDir>0?o.state.right:o.state.left,o));o.vy=0;}
      }
    }else if(o.currentCmd===30){ // DO_BLK_NOP_COMMAND
      if((cfg&0x10)&&((o.main===0&&o.sub===2)||(o.main===2&&o.sub===3))){
        if(o.timer===255){if(((o.y+o.vy<=o.param)&&o.y>=o.param)||o.vy===0)o.timer=60;}
        else if(o.timer===0){setObjState(o,2,0);skipToLabel(o,o.flip?3:2);o.vy=0;}
        else{o.vy=0;o.timer--;}}
      if(o.follow===4&&((o.main===0&&o.sub===2)||(o.main===2&&o.sub===3))){
        if(o.detectFlag!==0){if(o.y+o.vy<=o.param&&o.y>=o.param){setObjState(o,0,3);o.vy=0;}}
        else setObjState(o,2,1);}
      if((cfg&2)&&o.vx!==0&&isSolidPx(c.x+o.dir*18,c.y))skipToLabel(o,o.vx<0?3:2); // r25 BLK_NOP label by cmd dir (blacktoon.c:111)
    }
  }else if(t===5){ // TEST_WIZARD/DO_WIZARD (r13 O05; bonus level absent in demo)
    const rayMain=(curAnimName==='idle'||curAnimName==='idle1'||curAnimName==='idle2')?0:
      (['walk','run','crawl','crawlRev','crawlStop'].includes(curAnimName)?1:
       (['duck','crouch','face','plant','plant2','win','win2'].includes(curAnimName)?3:2)); // r25 TEST_WIZARD ray main incl crawl/main3
    if(evts.tiny||!(player._wizLatch||((rayMain===0||rayMain===3)&&(player._wizCollected||0)===0)))
      o.detectFlag=0;
    if(o.sub===0){
      if(player._wizLatch){
        if(tings+(player._wizCollected||0)>=10){fixontemp=300;setObjState(o,0,11);o.timer=200;}
        else player._wizLatch=false;
      }else if(o.detectFlag!==0){
        if(o.frame<20){
          if(tings>=10)o.frame=20;
          else{fixontemp=150;setObjState(o,0,10);o.flip=false;o.dir=-1;}}
      }else if(o.frame===19){o.frame=0;player._wizLatch=false;}
    }else if(o.detectFlag!==0){
      if(player._wizLatch&&o.sub===11){
        if(--o.timer===0){player._wizLatch=false;setObjState(o,0,1);}
      }else if(o.sub===1){
        if(rayMain===0||rayMain===1){
          const fr=objFrameRect(o)||[0,0,50,110];
          const ow=fr[2],oh=fr[3],oy=o.y+fr[1];
          const xd1=o.x+o.offsetBX-(player.x+10);
          const xd2=xd1-(ow>>1),xd3=xd1+(ow>>1);
          const yd=(player.y+48)-oy;
          if(Math.abs(yd-oh)<9){
            if(Math.abs(xd2)<=16&&player.dir>0){
              o.flip=false;o.dir=-1;player.x=o.x+o.offsetBX-10-(ow>>1)-12;
              player.y=(Math.floor((player.y+48)/16)*16)-48;
              player.vx=0;player.decalage=0;player.vy=0;player.link=0;
              wizardDo(o);
            }else if(Math.abs(xd3)<=16&&player.dir<0){
              o.flip=true;o.dir=1;player.x=o.x+o.offsetBX-10+(ow>>1)+12;
              player.y=(Math.floor((player.y+48)/16)*16)-48;
              player.vx=0;player.decalage=0;player.vy=0;player.link=0;
              wizardDo(o);}}
        }
      }else wizardDo(o);
    }else{if(!(o.sub===10||o.sub===1||rayMain===3))setObjState(o,0,1);player._wizFreeze=0;} // r25 wizard else main3 gate
  }else if(t===55){ // DO_MUSICIEN (r11o-4/45)
    if(o.main===0&&o.sub===4&&o.animDone&&!helpedMusician){helpedMusician=true;
      const sup=objects.find(q=>q.type===133&&!q.active); // r25 allocateSupHelico !is_active
      if(sup){sup.alive=true;sup.spawned=true;sup.x=o.x;sup.y=o.y;sup.vy=-2;sup.vx=1;setObjState(sup,2,18);}} // r25 speed_x=1
  }else if(t===3){ // DO_ONE_PINK_CMD (r11o-32)
    if(o.iframes>0)o.iframes--;
    if((o._gerbe&&(o.state&&(o.state.flags&2)))||(o.main===2&&o.sub===1&&o.vy>2)){ // r27-10 DO_ONE_PINK_CMD gerbe gate, no outer main2 (cage.c:196)
      setObjState(o,0,5);o.vx=0;o.vy=-10;}
    if(o.main===0&&o.sub===2&&o.animDone)o.flip=!o.flip;
    if(o.main===1&&o.sub===0){const pd=o.flip?1:-1;if(o.state)o.vx=speedScale(o.flip?o.state.right:o.state.left,o); // r23 DO_ONE_PINK_CMD
      if(isSolidPx(c.x+pd*18,c.y)){o.flip=!o.flip;o.dir=o.flip?1:-1;o.cmdDir=o.dir;}}
    if(o.main===0&&o.sub===2)o.vx=0; // r25 pink sub2 speed_x=0 (cage.c:191)
    if(o.main===2&&[0,1,2].includes(o.sub)&&o.vy<0&&isSolidPx(c.x,c.y-18)){o.vy=0;if(!o._gerbe)setObjState(o,2,2);} // r25 ceiling set sub2 only !gerbe
  }else if(t===47){ // r25 DO_STONEBOMB_COMMAND (stoneman.c:151)
    if(blockFlags(blockTypeAt(c.x,c.y))&1){stoneExplosion(o);}
    else if(o.main===2&&o.sub===1){ const dx=(player.x+10)-c.x,dy=(player.y+24)-c.y;
      if(Math.abs(dx)>=Math.abs(dy)){o.vx=(dx>=0?30:-30)/16;o.vy=dx?Math.trunc(30*dy/Math.abs(dx))/16:0;}
      else{o.vy=dy>=0?3:-3;o.vx=dy?Math.trunc(3*dx/Math.abs(dy)):0;}}
  }else if([90,91,92,93,102].includes(t)){ // saxo.c DO_NOTE_CMD/REBOND (r11o-29)
    if(t===92&&o.main===0){o.param=(o.param||0)-1;
      if(o.param===0){ // DO_NOTE_CMD sub switch
        if(o.sub===1){allocateNote2(o,1);allocateNote2(o,0);}
        else if(o.sub===2)allocateNote2(o,0);
        else if(o.sub===3)allocateNote2(o,1);
        o.alive=false;o.spawned=false;o.active=false;}}
    const gh=groundHeightAt(c.x,c.y+20,false);
    if(gh&&o.vy>0&&c.y+10>gh.y){
      if(t===92){o.vx=0;o.vy=0;setObjState(o,0,1);playSound(246,{owner:'obj'+o.idx,x:c.x,y:c.y});
        spawnPool(83,c.x-80,c.y-86);o.param=10;o.iframes=3;} // r25 note92 landing param/iframes continue (saxo.c:98); r27-21 +10
      else{o.vy=-Math.abs(o.vy);if(o.vy>-3)o.vy-=1;o.gravity1=10-(o.gravity1||0);o.y=gh.y-o.offsetBY-10;}}
    if(t===93){for(const q of objects)if(q.type===183&&
      overlapBox(o.x+o.offsetBX-8,o.y+o.offsetBY-8,16,16,{x:q.x,y:q.y,w:20,h:140})){ // BonneNote box (demo: no Sax)
        playSound(243,{owner:'obj'+o.idx,x:c.x,y:c.y});spawnPool(83,c.x-80,c.y-86); // r27-21 +10
        o.y+=30;o.alive=false;o.spawned=false;}}
  }else if(t===58){ // DO_CAGE grille (r11o-46)
    if(o.main===0&&o.sub===7&&o.frame===0&&horloge[(o.state?o.state.animSpeed:2)&15]===0){ // r23 DO_CAGE horloge (cage.c:9)
      const g=objects.find(q=>q.type===59&&!q.active);
      if(g){g.alive=true;g.spawned=true;g.active=true;g.x=o.x;g.y=o.y;g.vy=-4;o.displayPrio=5;}} // r25 DO_CAGE cage prio5
  }else if(t===59){o.vx=0;o.vy=-8; // DO_CAGE2
  }else if(t===21){ // DO_PHOTOGRAPHE_CMD (r13 O35)
    if(o.state&&o.state.anim===4&&o.frame===10&&horloge[o.state.animSpeed&15]===0) // r27L-20 photographe horloge[anim_spd]
      playSound(40,{owner:'obj'+o.idx,x:c.x,y:c.y});
    if(o.sub===1){o.timer=(o.timer||0)+1;if(o.timer===255)o.timer=1;}
    else if(o.timer!==0){o._photoLatch=false;o.timer=0; // r25 photographe hurtbyfist kept, once only (objupdate.c:1422)
      player._photoFreeze=false;player.checkpoint=null;
      save1=saveGameState(o);restoreGendoorNote(o);initPaletteSpecial();} // r23 palette special reset (objupdate.c:1436) // save1 is_just_saved=1; no extra snd40
    else if(!evts.tiny&&!o.hurtByFist&&o.detectFlag!==0&&!player.standingOn&&gele===0&&player.deadT===0&&
            !player.decalage&&curAnimName==='idle'&&
            zdcOverlap({x:o.x+42,y:o.y+48,w:5,h:15})){
      o.hurtByFist=true;o._photoLatch=true;player.vx=0;player._photoFreeze=true;
      skipToLabel(o,0);}
  }else if(t===99){ // DO_RAY_POS_CMD (r11o-52)
    if(o.timer===255){}
    else if(o.timer===0){if(o.main===5)setAnim('surf');
      o.alive=false;o.spawned=false;player.x=o.x+o.offsetBX-80+70;player.y=o.y+o.offsetBY-78+30;}
    else o.timer--;
  }else if(t===206){ if(!o.pool)o.spawned=false; // 63 nullsub
  }else if(t===27){ // TYPE_BOING_PLAT (r13 O25)
    let unk2=false;
    if(player.standingOn===o){
      if(o.main!==2&&o.followId){unk2=true;setObjState(o,2,3); // r27-2 follow_id (not follow_sprite) drives compression (objupdate.c:1925)
        o.link=0;o.gravity1=0;o.gravity2=0;
        o.vy=o.iframes=o.followId+1;o._boingFollow=o.followId;o.followId=0;} // follow_sprite untouched
      else if(o.iframes===(o.followId||0)+1)unk2=true; // objupdate.c:1937 literal
    }
    if(o.main===2){ // r27L-18 vy decrement only DO_PESANTEUR gravity5 (every 3f), no per-frame vy-=1
      if(o.vy<-o.iframes){
        setObjState(o,0,24);o.iframes=0;
        if(player.standingOn===o){player.y+=o.homeY-o.y; // ray.y compensation
          player.standingOn=null;player.onGround=false;player.buttonReleased=1;
          player.vy=-5;player.jumpTime=12;player.decalage=0;setAnim('jump');} // r27-3 auto-boing ray_jump speed_y=-5 (ray.c:396); manual -7 cap kept below
        o.y=o.homeY;o.vy=0;
      }else if(!unk2&&player.standingOn===o&&keys.jump&&player.buttonReleased===1){
        player.buttonReleased=0;player.jumpTime=12;player.vy=-PHYS.jump; // r25 manual boing ray_jump base first
        if(((o.vy+2)&0xffff)<5)player.vy-=2;
        else if(o.vy<-2)player.vy=Math.max(-7,player.vy+o.vy);
        player.standingOn=null;player.onGround=false;setAnim('jump');
      }
    }
  }else if(PLATFORM_TYPES.has(t)){
    // TYPE_PLATFORM moves only via its commands (DO_ONE_CMD)
  }
  if(PLUM_TYPES.has(t)){ // r25 only plum DO_FALLING_OBJ_CMD, ying 6/177 DO_ONE_CMD (data.c)
    // DO_FALLING_OBJ_CMD / move_fruit_in_water (collision.c)
    if(o.sub===9){o.active=false;reinitObject(o); // crushed: inactive then REINIT
    }else if(o.main===0&&(o.sub===13||o.sub===15)){
      // floating in water; riding (follow) switches 13->15.
      // move_fruit_in_water (collision.c:3107): riding speed comes from
      // Rayman's FACING (ray.flags.flip_x borrowed for SET_X_SPEED,
      // moteur.c:200), not from held keys and not from stand position:
      // flip_x -> eta speed_x_right, else speed_x_left. Plum eta 0/15 is
      // right=16/left=-16 (demo ETA), /16 fixed point = +-1 px/frame.
      // Walking to the left edge faces left so the plum sails left (and
      // vice versa); turning around reverses it; no centre dead zone.
      const riding=player.standingOn===o;
      if(o.sub===13&&riding)setObjState(o,0,15);
      if(o.sub===15){
        if(t===134&&!riding){setObjState(o,0,13);o.vx=0;}
        else if(riding){const sf=o.flip;o.flip=player.dir>0; // borrow ray flip for SET_X_SPEED
          o.vx=speedScale(player.dir>0?o.state.right:o.state.left,o);o.flip=sf;}
        else if(!riding)o.vx=0; // r23 unridden plum speed cleared in water (moteur.c:1409)
        if(o.vx!==0){ // GET_ANIM_POS edge x (flip-mirrored), anim y+16 tile,
          // wall iff block_flags[btyp]&2 (collision.c:3136-3144)
          const fr3=objFrameRect(o)||[0,0,40,40];
          const animX=o.flip?o.x+2*o.offsetBX-fr3[0]-fr3[2]:o.x+fr3[0];
          const edgeX=animX+(o.vx>-1?fr3[2]:0);
          if(blockFlags(blockTypeAt(edgeX,o.y+fr3[1]+16))&2){setObjState(o,0,13);o.vx=0;}
        }
      }
      o.vy=0;
    }else if(o.main===2){
      // falling: crush TYPE_BADGUY1 below (DO_OBJ_COLLISIONS)
      for(const g of objects){if(!PLUM_TYPES.has(t))break; // 70
        if(g.type!==0||!g.alive||!g.spawned||!g.active)continue; // r23 crush actobj only
        if(g.main===2||(g.main===0&&g.sub===3)||(g.state&&(g.state.flags&0x40)))continue;
        const gb=spritePos(g,g.follow)||objBox(g)[0];if(!gb)continue;const fb2=objFrameRect(o)||[0,0,40,40];const fruitX=o.flip?o.x+2*o.offsetBX-fb2[0]-fb2[2]:o.x+fb2[0]; // r23 crush flip box
        const fr2=objFrameRect(o)||[0,0,40,40];
        if(overlapBox(fruitX+10,o.y+fr2[1]+20,Math.max(4,fr2[2]-20),Math.max(4,fr2[3]-25),gb)){
          setObjState(g,0,4);g.follow=4;g.followY=0;g.vx=0;g.vy=0;g.offsetHY=11;g.followEnabled=true;
          g.readCommands=false;if(g.currentCmd===2)skipToLabel(g,g.flip?3:2);
          if(player.standingOn===o){player.standingOn=null;setAnim('fall');}
          setObjState(o,o.main,9);o.vx=0;o.vy=0;o.active=false;reinitObject(o); // r23 crush same-frame REINIT
          break;
        }
      }
    }
  }
  advanceAnim(o); // r23 DO_OBJECTS_ANIMS after proc (moteur.c:2746)
  // OBJ_IN_THE_AIR/DO_PESANTEUR (r13 O14/O15)
  const gravMode=o.state?o.state.gravity:0;
  if(o.main===2){
    if(gravMode!==10&&gravMode!==11){
      o.gravity1=(o.gravity1||0)+1;if(o.gravity1>2)o.gravity1=0;
      o.gravity2=(o.gravity2||0)+1;if(o.gravity2>3)o.gravity2=0;
    }
    let yAccel=0;if(o._etaGravClear)yAccel=0;
    if(gravMode===1){if(o.gravity1===0)yAccel=1;}
    else if(gravMode===2){if(o.gravity2===0)yAccel=1;}
    else if(gravMode===3)yAccel=o.vy>1?-1:o.vy<=0?1:0;
    else if(gravMode===4)yAccel=o.vy<-2?1:o.vy>=-1?-1:0;
    else if(gravMode===5){if(o.gravity1===0)yAccel=-1;}
    else if(gravMode===6){if(horloge[2]===0)yAccel=1;} // r25 horloge[2]==0
    else if(gravMode===10||gravMode===11){o.gravity1=(o.gravity1||0)+1;
      if(o.gravity1>=(o.gravity2||0)){o.gravity1=0;yAccel=gravMode===10?1:-1;}}
    if(o._etaGravClear)yAccel=0;
    if(o.flags&F.InstantY)yAccel*=16; // move_y: y_accel<<4
    o.vy+=yAccel;
    if(t===3){ // lidolpink air transitions
      if(o.vy>=0&&o.sub===0)setObjState(o,2,1);
      else if(!o._gerbe&&o.vy>2&&o.sub===1){setObjState(o,2,2);o.vx=0;}
    }
    if(t===91&&o.spawned){o.iframes=(o.iframes===undefined?-1:o.iframes)-1;
      if(o.iframes===0)explodeNote1(o);} // DO_EXPLOSE_NOTE1 timed
    // vy clamp (OBJ_IN_THE_AIR tail)
    if(o.flags&F.InstantY)o.vy=clamp(o.vy,-128,96);
    else o.vy=clamp(o.vy,-8,6);
  }
  // integrate (MOVE_OBJECT: move_y speed is /16 fixed, r13 O13/O30)
  if((o.flags&F.IncreaseSpeedX)&&o.config===1&&horloge[20]===0&&(o.vx||o.vy)){ // r27-26 uncounted (moteur.c:1432)
    o.vx=o.vx>0?Math.max(0,o.vx-1/16):o.vx<0?Math.min(0,o.vx+1/16):1/16;
    if(o.vx===0)o.config=0;}
  let dx=o.vx;
  if((o.flags&F.Uturn)&&(o.vx||o.vy)){ // r27-6 MOVE_OBJECT uturn pre-move two-point sample (moteur.c:1455)
    const x1=o.x+o.offsetBX,x2=x1+dx,uy=o.y+o.offsetBY-8;
    if((!(blockFlags(blockTypeAt(x1,uy))&0x10)&&(blockFlags(blockTypeAt(x2,uy))&0x10))||
       x2<0||x2>level.w*16-16){ // xmapmax+SCREEN_WIDTH-16
      dx=-dx;o.vx=-o.vx;
      if(dx!==0){if(o.type===123)skipToLabel(o,o.cmdDir<0?3:2); // blkUTurn (kept; 123 has no Uturn flag in demo data)
        else if(o.type===3)skipToLabel(o,0);}}}
  o.x+=dx;o.y+=(o.flags&F.InstantY)?o.vy/16:o.vy;
  if(o.flags&F.MoveOnBlock){
    const feetY=o.y+o.offsetBY, cx=o.x+o.offsetBX;
    const gh=groundHeightAt(cx,feetY-4,true); // r21 OBJ_IN_THE_AIR gate block_flags[btypes0]&2 incl. type14 passthrough/type9 ressort (moteur.c:1137, data.c block_flags); fruit fell through grass platform
    const floatingFruit=FRUIT_TYPES.has(t)&&o.main===0&&(o.sub===13||o.sub===14||o.sub===15);
    if(!floatingFruit&&o.main===2&&gh&&feetY>gh.y&&feetY-gh.y<20&&(o.vy>=0||[0,9,165].includes(t))){ // r23 BadGuyAtter no vy gate // r22 DO_ONE_OBJECT (moteur.c:1516): OBJ_IN_THE_AIR landing dispatch only main_etat==2. Old code fired BadGuyAtter at spawn (main0, feet 2px into island top), skipToLabel(2) bypassed WAITSTATE so island mushrooms walked off into water ~20f after activation, before player arrived ("矮蘑菇怪不見了")
      if(FRUIT_TYPES.has(t)&&o.main===2){
        // DO_FRUIT_REBOND: bounce speed_y=-5 (riding -3), x friction, slope push
        playSound(YING_TYPES.has(t)?140:45,{owner:'obj'+o.idx,x:cx,y:feetY}); // r23 fruit land sound unconditional
        o.y=gh.y-o.offsetBY;
        o.vy=(player.standingOn===o?(evts.tiny?-4:-3):-5)+(t===6?1:0); // r27-17 tiny riding -4 (moteur.c:943)
        o.vx-=Math.sign(o.vx)*Math.min(Math.abs(o.vx),5/16); // friction accel 5
        if(Math.abs(o.vx)<=4/16)o.vx=0;
        if(SLOPE[gh.type]){const mul=Math.abs(SLOPE[gh.type][1]-SLOPE[gh.type][0])>=16?5:3;
          const dirS=SLOPE[gh.type][1]>SLOPE[gh.type][0]?-1:1;
          o.vx+=dirS*mul*Math.max(1,Math.abs(prevVy))/16;}
      }else{
        o.y=gh.y-o.offsetBY;
        // OBJ_IN_THE_AIR landing dispatch (r13 O15)
        if(t===47){if(prevVy!==0)playSound(200,{owner:'obj'+o.idx,x:cx,y:feetY});stonebombRebond(o,gh);}
        else if(t===58){setObjState(o,0,11);o.vy=0;} // cage
        else if(t===130){ // r27L-19 eyes DO_FRUIT_REBOND a3=0 (moteur.c:1266): snd0, vy=-3, keep vx
          playSound(0,{owner:'obj'+o.idx,x:cx,y:feetY});
          o.vx-=Math.sign(o.vx)*Math.min(Math.abs(o.vx),5/16);if(Math.abs(o.vx)<=4/16)o.vx=0;
          if(SLOPE[gh.type]){const mul=Math.abs(SLOPE[gh.type][1]-SLOPE[gh.type][0])>=16?5:3;
            o.vx+=(SLOPE[gh.type][1]>SLOPE[gh.type][0]?-1:1)*mul*Math.max(1,Math.abs(prevVy))/16;}
          o.vy=-3;}
        else if(t===123&&gh.type===9&&prevVy>=0&&(o.config&2)){ // r27L-3 obj_jump ressort (blocs.c:421, collision.c:1799)
          const keepVx=o.vx;skipToLabel(o,1);setObjState(o,2,5);o.vx=keepVx;o.vy=-3;o.y-=12;o.gravity1=0;o.gravity2=0;}
        else if(t===123){ // blacktoon by follow_sprite
          if([3,5,6].includes(o.follow)){/* no landing handling */}
          else if(o.follow===7||o.follow===1||o.follow===4){
            if(o.follow===7)o.config=2;calcObjDir(o);setObjState(o,1,0);
            skipToLabel(o,o.flip?3:2);o.vy=0;}
          else if(o.follow===2){setObjState(o,0,0);o.vy=0;}
          else o.vy=0;}
        else if(t===133){o.vx=0;o.vy=0;} // super helico
        else if(t===3){if(o._gerbe&&o.sub===1){ // r27-11 do_boing(obj,1,0) (moteur.c:626,1010)
            if(o.vy<2){o.vy=0;setObjState(o,1,0);}
            else if(horloge[2]===0){const bt2=gh.type;
              if(bt2===2||bt2===18){o.vy=1-(o.vy>>1);o.vx-=2;}
              else if(bt2===3||bt2===19){o.vy=1-(o.vy>>1);o.vx+=2;}
              else if([4,5,20,21].includes(bt2)){o.vy=1-((o.vy+1)>>1);o.vx--;}
              else if([6,7,22,23].includes(bt2)){o.vy=1-((o.vy+1)>>1);o.vx++;}
              else if([14,15,30].includes(bt2)){o.vy=-((o.vy+1)>>1);}
              else if(bt2===9){o.vy=-((o.vy+3)>>1);}
              if(o.vy<0)setObjState(o,2,0);}}
          else{skipToLabel(o,1);o.vy=0;}} // LidolPinkAtter
        else if(t===70){o.vy=0;skipToLabel(o,8);} // trompetteAtter label8 (r13 O20)
        else if([0,9,165].includes(t)){ // BadGuyAtter
          if(o.hp===o.initHp){setObjState(o,1,0);o.readCommands=true;}
          else setObjState(o,1,(o.state&&(o.state.flags&0x40))?2:11);
          calcObjDir(o);skipToLabel(o,o.flip?3:2);} // r23 BadGuyAtter keeps vy
        else if(t===38){ // TYPE_GRAINE landing: DO_FRUIT_REBOND (moteur.c:860)
          // graine accel_x=1 speed_x_bnd=1: horizontal speed decays to 0,
          // a3=0 branch speed_y=-3 bounce; stays main2/sub2, collect by touch
          if(o.vx>0)o.vx=Math.max(0,o.vx-1);else if(o.vx<0)o.vx=Math.min(0,o.vx+1);
          if(Math.abs(o.vx)<=1)o.vx=0;
          o.vy=-3;setObjState(o,2,2);}
        else if(o.main===2&&![1,13,17,22,26,27,115,140,151,188].includes(t)){ // r23 balle/bullet no NormalAtter
          setObjState(o,o.initMain,o.initSub);o.vy=0;} // NormalAtter
        else o.vy=0;
      }
    }
    if(o.cmdDir&&o.main!==2&&!floatingFruit&&[0,9,165,70,100,217,60,123].includes(t)){ // r27L-23 blacktoon edge makeUturn (basic.c:858)
      const centreT=blockTypeAt(cx,feetY),leftT=blockTypeAt(cx-16,feetY),rightT=blockTypeAt(cx+16,feetY);
      let solidSide=(blockFlags(leftT)&2)?0:null;
      if(blockFlags(rightT)&2)solidSide=solidSide===0?(((cx%16)+16)%16<8?0:1):1;
      if(!(blockFlags(centreT)&2)&&solidSide!==null&&(o.flip?1:0)!==solidSide&&(t!==0||o.readCommands)){
        // r23 calc_btyp edge makeUturn (basic.c:593): flip set, x-=speed, label
        let utLabel=null;const utDir=o.cmdDir;
        if(t===0){if(!(o.main===0&&[3,1,4,5,6].includes(o.sub)))utLabel=utDir<0?1:0;}
        else if(t===9||t===165){if(!(o.main===0&&[3,1].includes(o.sub)))utLabel=o.readCommands?(utDir<0?1:0):(utDir<0?6:5);}
        else if(t===70){if(o.readCommands&&!(o.main===0&&o.sub===1))utLabel=utDir<0?1:0;}
        else if(t===100){if(!(o.main===0&&o.sub===3))utLabel=3;}
        else if(t===217){o.flip=!o.flip;if(!(o.main===0&&o.sub===3))utLabel=3;}
        else if(t===60){if(o.readCommands)utLabel=utDir<0?1:0;}
        else if(t===123){if((o.follow===1||o.follow===4||(o.follow===7&&o.config===2))&&!(o.main===0&&o.sub===4))utLabel=utDir<0?3:2;} // GO_LEFT label3 flip1 / GO_RIGHT label2 flip0
        if(utLabel!==null){if(t!==217&&t!==100)o.flip=utDir<0;o.dir=o.flip?1:-1;o.x-=o.vx;o.vx=0;skipToLabel(o,utLabel);}
      }
    }
    if(t===123&&o.main===1&&(o.config&2)&&o.vy>=0&&blockTypeAt(cx,feetY)===9){ // r27L-3 walking ressort obj_jump
      const keepVx=o.vx;skipToLabel(o,1);setObjState(o,2,5);o.vx=keepVx;o.vy=-3;o.y-=12;o.gravity1=0;o.gravity2=0;}
    else if(o.cmdDir&&o.main===1&&!floatingFruit&&!gh&&[0,9,165].includes(t)){
      // r21 TEST_FIN_BLOC (blocs.c:305): no bloc under feet -> fall
      o.link=0;o.gravity1=0;o.gravity2=0; // r23 TEST_FIN_BLOC resets
      if(t===0){setObjState(o,2,o.sub===2?10:2);}else setObjState(o,2,2);}
    else if(o.cmdDir&&o.main!==2&&t!==79&&!floatingFruit&&gh&&Math.abs(feetY-gh.y)<=16&&o.vy>=0){ // r27L-2 stonechip no CALC_MOV snap
      // r21 CALC_MOV_ON_BLOC (blocs.c:442): walking objects follow bloc surface
      // (slope/passthrough) instead of floating at spawn height.
      o.y=gh.y-o.offsetBY;o.vy=0;}
    // die/fall in water; plum floats instead (DO_FALLING_OBJ_CMD main2+water -> 0/14)
    const bt=blockTypeAt(cx,feetY); // r23 btypes[0] feet tile
    if(bt===10&&PLUM_TYPES.has(t)&&o.main===2){
      setObjState(o,0,14); // anim14, state sound 47 splash, then EOA -> 0/13 float
      o.y=(Math.floor((o.y+o.offsetBY)/16)*16)-o.offsetBY+7;
      if(!o._splashFlag){o.vx=0;o.vy=0;o._splashFlag=true;spawnPool(19,cx-40,feetY-42);} // r23 splash latch
    }else if(bt===10&&!floatingFruit&&(o.vx||o.vy)&&(o.flags&F.FallInWater)){ // r23 moving only, Always included // floating plum sub13/14/15 handled by DO_FALLING_OBJ_CMD, not water death
      // r22 test_fall_in_water (moteur.c:1409): splash, speed=0; die_in_water
      // only is_active=0,y=ymap+484 (alive stays 1) -> out-of-zone REINIT respawns
      // at home. Old defeatObject set alive=false, so island badguys (idx54/55)
      // that patrol off the edge into water never came back ("矮蘑菇怪不見了").
      if(!o._splashFlag){spawnPool(19,cx-40,feetY-42);o.vx=0;o.vy=0;o._splashFlag=true;}
      if(o.flags&F.DieInWater){o.active=false;o.y=cam.y+484;}
    }
  }
  // r21: no bullet wall despawn in rayverse (DO_BALLE/DO_TIR special.c); KillOutside only. Old wall check killed hunter bullet at spawn.
  // r23 no invented distance despawn (SET_ACTIVE_FLAG/kill_obj only)
  // effect pools auto-despawn after animation
  if(t===79&&o.spawned&&isSolidPx(c.x,c.y+6)){despawn(o);} // 57
  if(POOL_TYPES.has(t)&&o.animDone&&o.t>8)despawn(o);
  if([11,19,75,143,170,208].includes(t)&&o.animDone&&o.t>8)despawn(o); // 48/72
  if(t===143){ // DO_NOVA2_COMMAND (r11o-43)
    if(o.param===255){o.x=cam.x+o.offsetBX;o.y=cam.y+o.offsetBY;
      if(o.timer>0){o.timer--;o.frame=0;}}
    else if(o.param===-1){if(o.animDone){o.alive=false;o.spawned=false;}}
    else if(o.param>0){o.param--;}
    else if(o.param===0){o.frame=0;o.param=-1;o.displayPrio=2;}}
  if((t===6||t===177)&&o.vy<0&&isSolidPx(c.x,c.y-10))o.vy=0; // stop_up
  if(t===22||t===140){o.flip=false; // r27L-10/17 DO_MOVING_PLATFORM_COMMAND flip_x=0 every frame (collision.c:1852)
    const ct=blockTypeAt(c.x,c.y)===1?Math.floor(c.x/16)+':'+Math.floor(c.y/16):null; // r27-4 chdir only DO_MOVING_PLATFORM_COMMAND types (data.c/collision.c:1836)
    if(ct&&o._chdirTile!==ct){ // r25 test_allowed: re-trigger after leaving tile (collision.c:1783)
      if(t!==140||o.readCommands){skipToLabel(o,99);o.flip=false;}
      if(o.currentCmd===20){o.vx=o.speedX||0;o.vy=o.speedY||0;}}
    o._chdirTile=ct;}
}
function updateEau(o,c){ // DO_EAU_QUI_MONTE/ACTIVE_L_EAU per segment (r13 O29)
  const main=o.initHp===255,ymax=level.h*16;
  if(player.deadT>0||curAnimName==='deathDrown'){o.vx=0;o.vy=0;return;}
  if(level.world===1){o.vy=o.vy||0;
    if(o.hp!==0){
      if(o.hp===1){o.hp=0; // ACTIVE_L_EAU
        o.param=130;o.y=(ymax-VH)+(VH-10);o.x=cam.x-o.offsetBX;
        o.alive=true;o.spawned=true;o.active=true;
        let n=1;for(const q of objects){if(q.type===157&&q!==o&&!q.active){ // r27-14 !is_active (collision.c:2454)
          q.alive=true;q.spawned=true;q.active=true;q.activeFlag=0;q.flip=false;
          q.vx=0;q.vy=0;q.x=o.x+101*n;q.y=o.y;q.param=130;setObjState(q,0,n);n++;
          if(n>3)break;}}
        eauState={active:true};}
      else o.hp--;
    }else{
      const mainEau=objects.find(q=>q.type===157&&q.initHp===255);
      if(o.param>40||(mainEau&&mainEau.iframes===1)){
        o.vy=(horloge[2]!==0&&o.y>=120)?-1:0; // r25 DO_EAU only sets speed_y, MOVE_OBJECT integrates once (collision.c:2517)
        if(o.param>0)o.param--;
      }else o.vy=0;
      // x fixed in world coords after ACTIVE (no cam follow, no wrap world1)
    }
  }else if(level.world===3){o.vx=0;o.vy=0; // r25 direct y move, no vy residue
    const stone=objects.find(q=>q.type===220);
    if(!stone){
      o.homeY=cam.y+120;
      if(o.y-100>o.homeY)o.y-=3;
      o.y--;
      if(o.y>o.homeY&&horloge[2]!==0)o.y-=1; // r27L-20 eau world3 horloge[2]!=0
      o.iframes=1;
    }else if(stone.hp!==0&&o.y<ymax-VH+120){
      o._subSpd=(o._subSpd||0)+14;
      if(o._subSpd>16){o._subSpd-=16;o.y++;}
    }
    eauWrap(o);
  }else{ // world4/5 wrap
    eauWrap(o);
  }
  if(o.y<cam.y+120)o.y=cam.y+120; // all worlds clamp
}
function eauWrap(o){const sx=o.x-cam.x+8;
  if(sx<-166-viewHalf){o.x+=505+viewExtra;setObjState(o,0,(o.sub+1)%4);
    if(level.world===5){o.y=o.homeY=o.homeY-5;}}
  else if(sx>366+viewHalf){o.x-=505+viewExtra;setObjState(o,0,(o.sub+3)%4);
    if(level.world===5){o.y=o.homeY=o.homeY+5;}}}
let scrollSpeedX=0,scrollSpeedY=0,autoAxisX=false,autoAxisY=false;
function updateAutoScroll(){ // DO_AUTO_SCROLL (r11o-52); r27F D27 only sets speeds+sentinel axes, DO_SCROLL in updateCamera applies once
  let scrollX=0,scrollY=-1;autoAxisX=false;autoAxisY=false;
  for(const o of objects){
    if(o.type!==64)continue;
    if(o.hp===0){if(o.x<=player.x-70) /* r25 scr vs ray.x */{scrollX++;o.x=o.homeX-200;autoAxisX=true;}}
    else if(o.hp===1){if(o.x<=player.x-70) /* r25 scr vs ray.x */{scrollX--;o.x=o.homeX-200;autoAxisX=true;}}
    else if(o.hp===2){if(o.y<=player.y-30)scrollY=-scrollY;else o.y=10000;}
    else if(o.hp===3){const eau=objects.find(q=>q.type===157&&q.initHp===255);
      if(!eau||(eau.hp===0&&(eau.param||0)===0)){ // r27L-1 DO_AUTO_SCROLL hp3 literal (moteur.c:2347-2361)
        if(o.y<=player.y-30)scrollY=Math.abs(scrollY)===1?2:-scrollY;
        else o.y=10000; // passed obj must not overwrite
        if(eau&&scrollY!==2)eau.iframes=2;}}
  }
  if(!objects.some(o=>o.type===64)){scrollSpeedX=0;scrollSpeedY=0;return;} // r23 scroll_x=-1 sentinel: no auto-scroll (moteur.c:2777)
  if(scrollX<=0)scrollX--;
  scrollSpeedX=scrollX>0?scrollX:(scrollX<-1?scrollX+1:0); // DO_AUTO_SCROLL scr_x (moteur.c:2366)
  scrollSpeedY=scrollY===1?-1:(scrollY===2?(horloge[2]!==0?-1:0):0);
  autoAxisY=(scrollY===1||scrollY===2); // scroll_y!=-1 sentinel (moteur.c:2784)
  if(!autoAxisX)scrollSpeedX=0;if(!autoAxisY)scrollSpeedY=0;
}
const ECROULE_ORDER=[2,1,3,0,4,7,6,5,1,3,2,0,4,7,6,5,4,1,3,2,0,7,6,5]; // data.c
function skoInit(o){ // skops.c set_rubis_list (r13 O01)
  const rubis=objects.filter(q=>q.type===188).sort((a,b)=>a.x-b.x);
  const lave=objects.filter(q=>q.type===234);
  for(const q of lave){q.homeY=32*16-60;q.y=q.homeY;}
  sko={phase:0,frap:0,hit:0,lastAction:0,trembling:0,rayonOn:0,there:false,
    rubis,lave,platIndex:(myRand(177)%3)<<3,enfonce:0,pixelsEnfonce:0,skoTremble:0,
    ymapmax:32*16-VH,scrollEndY:32*16-VH,rayonX:0,rayonY:0,beamDx:-4,beamDy:4,finalX:0,finalY:0};
  sko.ecroulePlat=rubis[ECROULE_ORDER[sko.platIndex]]||null;
}
function skoAllocateRayon(x,y){ // allocate_rayon: 170 speed0 main3/sub0 residual
  const r=spawnPool(170,x,y,3,0);if(r){r.vx=0;r.vy=0;r._rayon=true;}return r;}
function skoStartRayon(o){ // start_sko_rayon
  sko.platIndex++;
  sko.ecroulePlat=sko.rubis[ECROULE_ORDER[Math.min(23,sko.platIndex)] /* r25 no wrap, clamp disclosed */]||null;
  if(sko.rayonOn!==255)sko.rayonOn=60;
  sko.rayonX=o.x-80;sko.beamDx=-4;sko.rayonY=o.y-10;sko.beamDy=4;
  const pf=sko.ecroulePlat;
  if(pf){sko.finalX=pf.x+pf.offsetBX-120;sko.finalY=pf.y+pf.offsetHY-120;}
  skoAllocateRayon(sko.rayonX,sko.rayonY);}
function skoDoRayon(){ // do_sko_rayon beam steering (r13 O03)
  if(!sko.rayonOn)return;
  sko.rayonOn--;
  let dx=sko.finalX-sko.rayonX,dy=sko.finalY-sko.rayonY;
  const dist=Math.abs(dx)+Math.abs(dy);
  if(dist<8&&sko.ecroulePlat)setObjState(sko.ecroulePlat,2,2);
  if(dist>0){dx=Math.trunc(dx*8/dist);dy=Math.trunc(dy*8/dist);}
  if(horloge[4]===0&&sko.rayonOn<50){sko.beamDx+=Math.sign(dx-sko.beamDx);sko.beamDy+=Math.sign(dy-sko.beamDy);}
  sko.rayonX+=sko.beamDx;sko.rayonY+=sko.beamDy;
  if(horloge[3]===0&&dist!==0)skoAllocateRayon(sko.rayonX,sko.rayonY);}
function skoEnfonce(){ // DO_SOL_ENFONCE (cam x tremble only; ymapmax tracked, r13 O03)
  if(player.deadT>0||['deathFall','win','win2'].includes(curAnimName)){sko.enfonce=0;sko.pixelsEnfonce=0;}
  if(sko.skoTremble!==0){sko.skoTremble--;cam.x+=(horloge[4]>=2)?2:-2;}
  const sink=(sko.pixelsEnfonce<96&&sko.enfonce===1&&horloge[2]===0)||
             (sko.pixelsEnfonce<196&&sko.enfonce===2&&horloge[4]===0); // r27L-20 sko sink horloge[2]/[4]
  if(sink){
    cam.x+=(horloge[4]>=2)?3:-3;
    sko.ymapmax--;if(sko.scrollEndY>0)sko.scrollEndY--;
    sko.pixelsEnfonce++;
    for(const q of sko.lave){q.y--;q.homeY--;
      if(sko.enfonce===1&&horloge[10]===0){q.y--;q.homeY--;}
      if(q.y<sko.ymapmax+120)q.y=sko.ymapmax+120;}
  }
  if((sko.pixelsEnfonce===96&&sko.enfonce===1)||(sko.pixelsEnfonce===196&&sko.enfonce===2)){
    sko.pixelsEnfonce=0;sko.enfonce=0;sko.skoTremble=60;}}
function updateSkops(o,c){ // skops.c DO_SKO level10 (r13 O01-O04)
  boss=o;
  if(!sko||!sko.rubis)skoInit(o);
  if(sko.trembling>0){const EXPSIN=[6,6,5,5,4,4,3,3,3,2,2,2,1,1,1,1,0,-1,-1,-1,-1,-2,-2,-2,-3,-3,-3,-4,-4,-5,-5,-6,-6,-5,-5,-4,-4,-3,-3,-3,-2,-2,-2,-1,-1,-1,-1,0,1,1,1,1,2,2,2,3,3,3,4,4,5,5];
    cam.y+=EXPSIN[62-sko.trembling]||0;sko.trembling--;} // r25 DO_SCREEN_TREMBLE expsin 62f ymap (moteur.c:62)
  if(o.main===0&&o.sub===1){
    if(o.frame===0&&o._skoF!==0)playSound(172,{owner:'obj'+o.idx,x:c.x,y:c.y});
    if(o.frame===50&&o._skoF!==50)playSound(173,{owner:'obj'+o.idx,x:c.x,y:c.y});
    if(o.frame===100&&o._skoF!==100)playSound(177,{owner:'obj'+o.idx,x:c.x,y:c.y});
    o._skoF=o.frame;
  }
  // DO_SKO_PINCE
  const claw=objects.find(q=>q.type===248);
  if(o.main===0&&o.sub===8&&o.frame===65&&claw){ // r27-19 lance_pince unconditional (skops.c:466)
    claw.alive=true;claw.spawned=true;claw.active=true;claw.activeFlag=0;
    claw.x=o.x;claw.y=o.y;claw._clawSpeed=-128;claw.vx=-8;claw.vy=0;claw._claw=true;
    setObjState(o,0,9);skipToLabel(o,9);
  }else if(o.main===0&&o.sub===9&&claw&&claw.spawned){
    claw._clawSpeed=(claw._clawSpeed===undefined?-128:claw._clawSpeed)+2;
    claw.vx=claw._clawSpeed/16;
    if(claw._clawSpeed===110)setObjState(o,0,10);
  }else if(o.main===0&&o.sub===10&&o.frame===7&&claw){
    claw.alive=false;claw.spawned=false;claw.x=-32000;claw.y=-32000;}
  skoEnfonce();
  if(o.x+o.offsetBX<player.x-70&&player.deadT===0)hurtPlayer(1,undefined,true,o.vx,true);
  const knock=o.main===0&&o.sub===4&&o.frame===27&&sko.trembling===0;
  if(sko.phase===0){ // DO_SKO_PHASE_0
    if(o.main===0&&o.sub>=2){
      if(o.sub===2||o.sub===3){
        if(sko.lastAction===4){setObjState(o,0,8);sko.lastAction=8;}
        else{setObjState(o,0,4);skipToLabel(o,3);sko.lastAction=4;}
      }else if(knock){
        sko.trembling=62; // r25 expsin length
        sko.frap++;
        const pf=sko.ecroulePlat;
        if(pf&&pf.sub===7){setObjState(pf,2,2);sko.platIndex++;
          sko.ecroulePlat=sko.rubis[ECROULE_ORDER[Math.min(23,sko.platIndex)] /* r25 no wrap, clamp disclosed */]||null;}
        if(sko.frap===4)skipToLabel(o,4);
        if(sko.frap===5){sko.frap=0;sko.hit=0;sko.phase=1;skipToLabel(o,5);sko.platIndex--;}
      }
    }
  }else if(sko.phase===1){ // DO_SKO_PHASE_1
    if(knock){sko.trembling=62; // r25 expsin length
        sko.frap++;
      if(player.hang){player.hang=false;setAnim('fall');player.vy=0;} // ray main5 -> 2/2
      if(sko.frap===3){sko.rayonOn=0;sko.phase=2;skipToLabel(o,6);sko.frap=0;o.frame=0;}}
  }else if(sko.phase===2){ // DO_SKO_PHASE_2
    skoDoRayon();
    if(o.main===0){
      if(o.sub===4&&o.frame===27){
        if(sko.frap===0){sko.frap++;sko.enfonce=1;}
        else if(sko.frap===1){sko.frap++;sko.trembling=62; // r25 expsin length
        }
      }else if(o.sub===2||o.sub===3)setObjState(o,0,5);
      else if(o.sub===7&&o.frame===9&&sko.rayonOn===0){
        skoStartRayon(o);
        if(++sko.frap===5){skipToLabel(o,7);sko.frap=0;sko.phase=3;}}
    }else if(o.main===1&&o.sub===15&&o.cmdTimer===sko.hit)o.cmdTimer=0;
  }else if(sko.phase===3){ // DO_SKO_PHASE_3
    skoDoRayon();
    if(o.main===0){
      if(o.sub===4&&o.frame===27&&sko.frap===1){sko.frap++;sko.enfonce=2;}
      else if(o.sub===2){
        if(sko.frap===0){sko.frap++;skipToLabel(o,11);}
        else if(sko.frap===2){setObjState(o,1,15);o.vx=3;}}
    }
  }
}
function hurtPlayer(dmg,kx,fast,objVx,isSko,objType){
  if(player.invuln>=0||player.deadT>0)return; // r23 iframes==-1 hittable
  if(['hurt','deathFall','deathDrown','deathSpikes','deathCliff','win','win2','win3'].includes(curAnimName))return;
  finishClingsAll();for(const o of objects)if(o._grabbed&&o.alive){o._grabbed=false;o.x=o.homeX;o.y=o.homeY;} // r23 hurt drops grabbed 1up home
  if(!cheat.noDamage)player.hp-=dmg; // r18 extra: hurt animation/knockback/iframes remain, hp unchanged
  fixontemp=300;
  while(blockTypeAt(player.x+10,player.y+48)===10)player.y--; // r23 RAY_HIT lift out of water
  const st=rayState(curAnimName);
  const lowCeil=(st&&(st.flags&0x40))&&(blockFlags(blockTypeAt(player.x+10,player.y+16))&0x10); // r23 calc_typ_trav height
  player.invuln=isSko?40:(lowCeil?60:120); player.squash=!!lowCeil; evts.squashed=lowCeil?1:0; // r11-40 sko iframes=40
  const bump=fast?5:objType===180?4:2; // r13 F33 fast_bump5 / saxo4 / else2
  if(lowCeil)player.vx=0; // squash 0/61: no eject speed at all
  else if(isSko)player.vx=-bump; // r11-40 sko_get_eject_sens=-1 (always left), bump=5
  else if(objVx!==undefined){const d=objVx-player.vx;player.vx=(d===0?(player.dir>0?bump:-bump):Math.sign(d)*bump);} // r23 eject_sens d0
  else if(kx!==undefined)player.vx=Math.sign(kx)*bump;
  else player.vx=player.dir>0?-2:2; // no obj: flip?-2:2
  player.vy=lowCeil?0:-(bump+1); // speed_y=~bump (-3/-5/-6)
  player._hurtVx=0; // r23 inertia clears eject before move, no horizontal displacement
  // r11-39 RAY_HIT side effects: clear hang/grapin/follow/helico/face/plant,
  // jump_time=0, helico_time=-1, charge cancel, decalage/nb_cmd=0, air inertia reset
  player.hurtT=lowCeil?22:28;player.climb=false;player.charge=0;player.decalage=0;player.inAirBecauseHit=true;
  player.hang=false;player.grapin=null;player.standingOn=null;player.helicoOn=false;player.helicoT=-1;
  player.faceT=0;player.plantT=0;player.plantAnimT=0;player.jumpTime=0;player.nbCmd=0;
  player.gv1=0;player.gv2=0;player.gravCount=0;player.crawling=false;player.crouchState='';
  player.yeahT=0;player.airPhase='fall';storeAir(player,'norm',32,-32);storeAir(player,'heli',32,-32);
  player.runState=false;player.landT=0;player.turnT=0; // r27-35 RAY_HIT leaves run sub, no yeah after landing
  if(player.superHelico>0)player.buttonReleased=1;
  if(!lowCeil)player.onGround=false;
  if(player.hp<0)killPlayer('hurt');
}
function killPlayer(cause,spikeFeet){ // r27-33 spikeFeet: btypes[0] vs btypes[3]
  if(player.deadT>0)return;
  player.deathCause=cause;
  player.deathAnim=cause==='drown'?'deathDrown':cause==='spikes'?'deathSpikes':
    cause==='cliff'?'deathCliff':cause==='fall'?'deathFall':'hurt';
  // r11-42/43/45: drown/spikes/cliff dead_time starts 1, EOA then 64;
  // hurt/fall death keeps air physics, then 128 wait (DO_MORT_DE_RAY).
  player.deadPhase=(cause==='drown'||cause==='spikes')?'anim':'air'; // r25 cliff 2/31 falling
  player.deadT=cause==='drown'?102+64:cause==='spikes'?118+64:cause==='cliff'?128:128;player.snifDone=false;finishClingsAll(); // r25 death anim EOA+64 (drown102 spikes118)
  if(fist)allocateNova({x:fist.x,y:fist.y,offsetBX:0,offsetBY:0}); // terminateFistWhenRayDies
  fist=null;player.charge=0;player.punchT=0;playSound(0);fixonT=300;
  player.climb=false;player.hang=false;player.grapin=null;player.helicoOn=false;
  if(cause==='drown'||cause==='spikes'){player.vx=0;player.vy=0;}if(cause==='spikes'&&spikeFeet!==false)player.y+=5; // r27-33 y+=5 only feet-tile spikes (collision.c:1158)
  if(cause==='fall'&&player.vy<0)player.vy=0;
  // gerbe only at snif time for hurt/fall; drown (ray_se_noie) & spikes (3/32) never
}
function snifRayIsDead(){if(player.snifDone)return;player.snifDone=true;
  if(!cheat.infLives)lives--;tings=0;lifeBecozWiz=0; // snif: lives--, num_wiz=0
  if(['hurt','fall','cliff'].includes(player.deathCause))allocateToons(player,7,true); // r27L-14 death gerbe 7 (moteur.c:1633 allocate_toons(...,7); ray.c lidol_to_allocate=5 is flag only), cliff gerbe, drown/spikes none
  player.superHelico=0;evts.super_helico=0;
  if(lives<0){lives=0;player.hp=0;finDuJeu=true;}else{player.hp=2;player.maxHp=2;}}
function respawn(){ // INIT_MOTEUR_DEAD: restore save1 checkpoint or full level re-init (R16)
  snifRayIsDead();
  stopAllSnd();
  if(finDuJeu){startContinue();return;} // DO_CONTINUE / game over (S26), never a dead end
  // R16: checkpoint only valid for the level it was saved in; a stale
  // save1 from another level restored foreign x/y/cam (terrain gone, floating)
  const sv=(save1&&save1.isJustSaved&&save1.levelIdx===levelIdx)?save1:null;
  tings=0;
  // full object re-init: partial reset left mutated homeY (eau wrap), dormant,
  // link, crumble and pool state behind, so terrain-like objects vanished
  initLevelObjects();
  clings={};cling=null;gerbes=[];grpStars=null;particles=[];floaters=[];boss=null;
  resetBande();resetCameraScroll();initWeather();initLuciole();initHorloges(); // r25 respawn map_time/horloge reset (moteur.c:2392)
  cyclageState=null;initPaletteSpecial();
  if(sv){restoreGameState(sv,true);tings=0;palIdx=sv.palIdx;}
  else{palIdx=0;player.x=player.spawnX;player.y=player.spawnY;player.dir=1;
    const spawn=level.objects.find(o=>o[0]===99);
    cam.x=clamp(Math.round(spawn?spawn[1]+spawn[8]-160:player.x-VW/2),-4,Math.max(-4,level.w*16-VW));
    cam.y=clamp(Math.round(spawn?spawn[2]-10:player.y-VH/2),0,Math.max(0,level.h*16-VH));}
  camOld.x=cam.x;camOld.y=cam.y;paletteSig=null;startFadeIn();
  player.superHelico=0;evts.super_helico=0; // r11-46 snifRayIsDead clears super_helico
  if(!(level.world===1&&level.file==='RAY9.LEV')){player.magicSeed=false;evts.magicseed=0;}
  player.hp=2;player.maxHp=2;
  player.deadPhase=null;player.inAirBecauseHit=false;player.buttonReleased=1;player.jumpTime=0;player.noLandingSmoke=false; // r27-16 INIT_RAY on respawn
  player.charge=0;player.chargeAge=0;player.decalage=0;player.runState=false;player.climb=false;player.helicoOn=false;player.helicoT=-1;player.cliffFreeze=false;player.walkOffT=0;player.landT=0;player.hurtT=0;player.rolling=false;player.jumpHeld=false;player.link=-1;
  player.crouchState='';player.crawling=false;player.crawlStopT=0;player.yeahT=0;player.turnT=0;
  player.plantAnimT=0;player.airPhase='fall';player.gv1=0;player.gv2=0;player.lookUp=false;player._hurtVx=0;
  player.checkpoint=null;player.standingOn=null;player.faceT=0;player.punchT=0;
  player.vx=player.vy=0;player.deadT=0;player.invuln=-1; // r25 restore iframes=-1 (save.c)
  fist=null;gele=0;sko=null;eauState=null;player.grapin=null;player.hang=false;
  fixonT=300;setAnim('fall');player.animFrame=0;player.onGround=false;player.climb=false;
  player.spawnWait=0;prerunObjects(); // r27F D08 respawn same order before save2
  save2=saveGameState(null);lifeBecozWiz=0; // INIT_MOTEUR_DEAD: save2 = this attempt entry
}
function defeatObject(o,silent){ // common finish only; effects per-type (r11o-12)
  if(o.pool){despawn(o);return;}
  const c=objCenter(o);
  if(o.type===58){ // DoCagePoingCollision (r11o-46): no explosion/boum
    bonusTaken.add(levelIdx+':'+o.idx);
    o.initMain=0;o.initSub=8;o.homeX=o.x;o.homeY=o.y;setObjState(o,0,12);o.initFlag=7;
    o.alive=true;o.spawned=true;
    playSound(17,{owner:'obj'+o.idx,x:c.x,y:c.y});
    // ALLOCATE_MEDAILLON: sub=nb_cages+32, nb==6 ->5 then ++, gele, scroll restore
    const nbBefore=cages;
    const m=objects.find(q=>q.type===197&&!q.active); // r27-14 !is_active (cage.c:93)
    if(m){m.alive=true;m.spawned=true;m.active=true;m.activeFlag=0;m.x=cam.x-(m.offsetBX-160);m.y=cam.y-m.offsetBY;
      m.homeX=m.x;m.homeY=m.y;m.readCommands=false;
      setObjState(m,m.main,nbBefore+32); // r23 sub=nb+32 before cap (cage.c:92)
      m._medF=undefined;gele=1;cam.x=camOld.x;cam.y=camOld.y;}
    if(m){worldCages[level.world]=Math.min(6,(worldCages[level.world]||0)+1);cages=worldCages[level.world];muteSndBouclant();} // r23 count/gele only if medaillon, mute looping
    pendingLidol={src:o,count:7,at:tick+1}; // lidol_to_allocate: next frame DO_OBJECTS
    fixontemp=300;return; // r23 grille only via DO_CAGE
  }
  o.alive=false;
  if(o.type===150)boss=null;
}
// ---------- player ----------
// Rayman (main,sub) in ALLFIX ETA 0, re-verified round 4 against the PC
// disassembly state transitions (ray.c/poing.c/collision.c) + demo ETA table.
// Round 2/3 mapping was wrong for walk/run/duck/face/punch/hurt/death/climb:
// walk=1/0 anim29 (not 1/1), run=1/3 anim57, duck=3/6->0/15 anim27 (not 0/4),
// tongue/face=0/18 anim5 (not 0/36 "yeah"), charge/throw=0/11,0/12,0/13
// anim0/1/2 (not 3/0,3/1,3/2), hurt=2/8 anim25 (not 0/50 crouch-turn),
// death is not 7/0 (that is grapin balance anim58), liane=4/1,4/2,4/3
// anim33/30/31 (not 2/26), hang=5/0 anim43 (not 0/43 roll-land).
const RAY_STATES2={idle:[0,0],idle1:[0,1],idle2:[0,2],
  idleVar59:[0,59],idleVar64:[0,64],idleVar62:[0,62],idleVar63:[0,63],idleVar65:[0,65],
  walk:[1,0],run:[1,3],turn:[1,4],turn2:[1,5],
  crawl:[1,8],crawl2:[1,10],crawlRev:[1,9],crawlRev2:[1,11],
  crawlStop:[0,47],crawlStopRev:[0,48],crouchTurn:[0,50],crouchTurn2:[0,51],
  duck:[3,6],crouch:[0,15],crouchUp:[0,60],
  jump:[2,0],jumpTop:[2,1],fall:[2,2],rollJump:[2,17],rollTop:[2,18],rollFall:[2,19],
  walkOff:[2,24],runOff:[2,32],
  helico:[2,3],helico2:[2,4],helicoEnd:[2,5],
  superHelico:[2,14],superHelico2:[2,15],superHelicoEnd:[2,16],
  charge:[0,11],chargeHold:[0,12],throwFist:[0,13],
  airCharge:[2,11],airChargeHold:[2,12],airThrow:[2,13],
  face:[0,18],climbIdle:[4,1],climbUp:[4,2],climbDown:[4,3],
  hang:[5,0],hangSwing:[5,1],climbCharge:[4,11],climbChargeHold:[4,12],climbThrow:[4,13],
  hangCharge:[5,11],hangChargeHold:[5,12],hangThrow:[5,13],balance:[7,0],balanceGo:[7,1],
  hurt:[2,8],squash:[0,61],deathFall:[2,9],deathDrown:[3,22],
  deathSpikes:[3,32],deathCliff:[2,31],
  land:[0,8],rollLand:[0,43],win:[3,23],win2:[0,37],win3:[0,38], // r23 signpost 3/23
  surfStart:[0,41],surf:[0,40],surfStop:[0,42],plant:[3,16],plant2:[0,17],
  yeah:[0,36],yeah2:[0,37],yeah3:[0,38],runLand:[1,7]};
const RAY_STATE_BY_MS={};
for(const n in RAY_STATES2)RAY_STATE_BY_MS[RAY_STATES2[n][0]+'/'+RAY_STATES2[n][1]]=n;
let curAnimName='idle',idleWait=0,idleVarIdx=0;
const IDLE_VARS=['idleVar59','idleVar64','idleVar62','idleVar63','idleVar65'];
function rayState(name){const[main,sub]=RAY_STATES2[name]||RAY_STATES2.idle;return stateOf(1,0,main,sub);}
// r13 F13/F07/F10/F11: decalage (/256 px/frame) is the sole horizontal
// state; vx is derived. rayInertia is ray_inertia_speed (ray.c:487)
// transcribed: a1=0 => decalage=prev (instant ETA speed); a1>0 => move
// toward the unk_6 cap by unk_4, then decay a1>>3 (min 1) AFTER the speed
// for this frame is taken. r27-3: vx=instantSpeed(decalage>>4), the
// original integer px/frame sequence (map_time phase).
// PHYS.accel scales a1 (default 30/256 => scale 1 => a1 16 slippery /
// 8-12 air nb_cmd); PHYS.walk/run/crawl scale the ETA prev speeds.
function accelScale(){return PHYS.accel/(30/256);}
// r27-3 instantSpeed (moteur.c:190): integer px/frame sequence from
// decalage>>4 with map_time phase; ashr is trunc-toward-zero (mathutil.c).
function instantSpeed(speed){
  const shr=Math.trunc(speed/16),rem=Math.abs(speed)&15;
  if(!rem)return shr;
  return shr+Math.sign(speed)*(Math.floor(mapTime*rem/16)-Math.floor((mapTime*rem-rem)/16));
}
// r27-18 Reset_air_speed writes two tables: rolling subs 17/18/19/32
// (base48) and normal subs 0/1/2/24/11/12/13 (base32); helico subs 3/5/4
// are written by both, so they track the last reset. airRight/airLeft
// remain as the current-group alias for other readers/tests.
function airGroupOf(p){
  if(['rollJump','rollTop','rollFall','runOff'].includes(p.airPhase))return'roll';
  if(p.helicoOn||p.airPhase==='helicoEnd')return'heli';
  return'norm';
}
function storeAir(p,group,r,l){p['air_'+group+'_r']=r;p['air_'+group+'_l']=l;
  if(group===airGroupOf(p)||group==='heli'){p.airRight=r;p.airLeft=l;}}
function setAirSpeedMag(p,rolling){ // set_air_speed(decalage, base)
  const base=rolling?48:32,mag=Math.min(112,Math.abs(p.decalage||0)>>4);
  let r,l;
  if(p.vx>0){r=Math.max(base,mag);l=-16;}
  else if(p.vx<0){l=-Math.max(base,mag);r=16;}
  else{r=base;l=-base;}
  storeAir(p,rolling?'roll':'norm',r,l);storeAir(p,'heli',r,l);
}
function resetAirBoth(p){ // r27-19 STOPPE: Reset(true) then Reset(false)
  storeAir(p,'roll',48,-48);storeAir(p,'norm',32,-32);storeAir(p,'heli',32,-32);
  const g=airGroupOf(p);p.airRight=p['air_'+g+'_r'];p.airLeft=p['air_'+g+'_l'];
}
// r27-25 RayEstIlBloque (ray.c:2148): pre-move leading-edge test against
// the anim box insets, five zdc-height samples; no positional push-out.
function platLandSnd(o){ // r27L-11 rayMayLandOnAnObject sound switch (ray.c:134-165)
  const w=level.world;
  if(o.type===1)return (w===1||w===4)?19:242;
  if(o.type===16||o.type===17)return (w===4||w===5)?19:242;
  if([22,26,27,28].includes(o.type))return w===4?19:242;
  if([178,179].includes(o.type))return null; // HERSE_BAS/NEXT silent
  return 19;} // default incl. rubis188, herse haut241
function rayEstIlBloque(){
  const p=player;if(!p.vx)return false;
  const z=rayZDC(),unkX=z.x+(p.vx>0?z.w:0),unkH=z.h>>2;
  for(const o of objects){
    if(!o.alive||!o.spawned||!o.active||!(o.flags&F.BlocksRay))continue;
    const fr=objFrameRect(o);if(!fr)continue;
    let aniX=o.flip?o.x+2*o.offsetBX-fr[0]-fr[2]:o.x+fr[0],aniW=fr[2];
    aniX+=aniW>>3;aniW-=aniW>>2;
    let aniY;
    if(o.followEnabled){const sp=spritePos(o,o.follow);
      aniY=(sp?sp.y:o.y+fr[1])+o.offsetHY+(p.standingOn===o?1:0);}
    else aniY=o.y+o.offsetHY;
    let aniH=o.y+o.offsetBY-aniY;
    if(o.flags&268435456){aniX+=6;aniW-=12;aniY+=2;} // flags3_0x10
    if(o.type===109){aniX+=4;aniW-=8;} // TYPE_PI
    const aniXw=aniX+aniW;
    if((p.vx<=0||unkX<aniX-p.vx||unkX>aniX)&&(unkX<aniXw+p.vx||unkX>aniXw))continue;
    const aniYh=aniY+aniH;let hitY=false;
    for(let k=0;k<5;k++){const uy=z.y+k*unkH;if(uy>=aniY&&uy<=aniYh){hitY=true;break;}}
    if(hitY)return true;
  }
  return false;
}
function rayInertia(p,a1,xAccel,prev,a4){
  a4=a4||0;let unk1=0;
  if(a1===0){p.decalage=prev;}
  else{
    const unk2=Math.floor(prev*a1/256);
    unk1=Math.floor(a1/8);if(unk1===0)unk1=1;
    const unk3=xAccel*4;
    const unk4=a4*8+(unk2+unk3);
    const unk5=level&&level.world===3?3:6;
    let unk6;
    if(unk4>0){unk6=(unk2>0?prev:0)+(unk3>0?Math.trunc((xAccel+unk5)*256/unk1):0)+a4*256;
      if(p.decalage>unk6)unk6=p.decalage;}
    else if(unk4<0){unk6=(unk2<0?prev:0)+(unk3<0?Math.trunc((xAccel-unk5)*256/unk1):0)+a4*256;
      if(p.decalage<unk6)unk6=p.decalage;}
    else unk6=p.decalage;
    if(unk4!==0){
      if(unk6>0){if(p.decalage<unk6)p.decalage+=unk4;if(p.decalage>unk6)p.decalage=unk6;}
      else{if(p.decalage>unk6)p.decalage+=unk4;if(p.decalage<unk6)p.decalage=unk6;}
    }
  }
  p.vx=p.decalage?instantSpeed(Math.trunc(p.decalage/16)):0; // r27-3 speed_x=instantSpeed(decalage>>4)
  if(curAnimName==='superHelico2')unk1+=2; // sub15 decay bonus (ray.c:487 tail)
  if(p.decalage>=unk1)p.decalage-=unk1;
  else if(p.decalage<=-unk1)p.decalage+=unk1;
  else if(unk1!==0)p.decalage=0;
  return p.vx;
}
// determineRayAirInertia (ray.c:380): wind => nb_cmd 1; follow => 0;
// slippery last ground with |decalage|>256 => 1; normal ground => 0.
function determineAirInertia(p){
  if(windForce)p.nbCmd=1;
  else if(p.standingOn)p.nbCmd=0;
  else if(p.lastGroundSlippery)p.nbCmd=Math.abs(p.decalage||0)>256?1:0;
  else p.nbCmd=0;
}
function resetGravity(p){p.gv1=0;p.gv2=0;p.gravCount=0;} // r13 F16
// r11-25/22 RAY_TOMBE side effects
function rayTombe(p){p.hang=false;p.climb=false;p.jumpTime=0;p.helicoTime=-1;p.helicoT=-1;p.helicoOn=false;
  p.buttonReleased=0;p.charge=0;p.onGround=false;p.rolling=false;resetGravity(p);determineAirInertia(p);}
// r13 F15-F17/F19: DO_PESANTEUR (moteur.c:426) all modes. gv1/gv2 are
// advanced once per air frame by the caller (RAY_IN_THE_AIR), including
// held-jump frames where pesanteur itself is skipped; gravityStep only
// tests the counters. Mode6 uses horloge[2] (period 2). Modes 10/11 use
// gv1 as a counter against gvPeriod (super helico 20). Slider scaling:
// mode1 step = gravityUp/(1/3), other modes = gravityDown/0.25, so the
// defaults reproduce the original integer steps exactly. vy clamp is
// NOT here any more (F19: applied once before air integration).
function gravityStep(p,mode,target){
  const up=PHYS.gravityUp/(1/3),down=PHYS.gravityDown/0.25;
  if(mode===1){if((p.gv1||0)===0)p.vy+=up;}
  else if(mode===2){if((p.gv2||0)===0)p.vy+=down;}
  else if(mode===6){if(horloge[2]===0)p.vy+=down;} // r25 horloge[2] phase
  else if(mode===3){const step=target===undefined?down:target; // r27-1 DO_PESANTEUR case3: vy>1 -> -1, vy<=0 -> +1, vy==1 -> 0 (slider scales step, default 1)
    if(p.vy>1)p.vy=Math.max(1,p.vy-step);else if(p.vy<1)p.vy=Math.min(1,p.vy+step);}
  else if(mode===4){if(p.vy<-2)p.vy+=down;else if(p.vy>=-1)p.vy-=down;}
  else if(mode===5){if((p.gv1||0)===0)p.vy-=down;}
  else if(mode===10||mode===11){
    p.gv1=(p.gv1||0)+1;
    if(p.gv1>=(p.gvPeriod||20)){p.gv1=0;p.vy+=(mode===10?down:-down);}
  }else if((p.gv2||0)===0)p.vy+=down;
}
// r27-24 allocatePoingBoum (poing.c:301): x=poing_sprite_x-boum.offset_bx+(speed_x>0?poing_w:0),
// y=poing_sprite_y+(poing_h>>1)-((boum.offset_by+boum.offset_hy)>>1); direction by fist vx sign, not throw dir
function spawnBoum(f){
  const cand=objects.find(q=>q.type===11&&!q.active);if(!cand)return null;
  const fb=fistBox();
  const bx=fb.x-cand.offsetBX+(f.vx>0?fb.w:0);
  const by=fb.y+(fb.h>>1)-((cand.offsetBY+cand.offsetHY)>>1);
  return spawnPool(11,bx,by);
}
// r11-37 fin_poing_follow: boum -> grabbed teleports to ray; normal return
// without touching ray -> grabbed returns to init position
function finPoingFollow(boum){
  for(const o of objects)if(o._grabbed&&o.alive){
    o._grabbed=false;
    if(boum){o.x=player.x+10-o.offsetBX;o.y=player.y+24-o.offsetBY;}
    else{o.x=o.homeX;o.y=o.homeY;}
  }
}
function setAnim(name){
  if(curAnimName!==name){
    const prev=rayState(curAnimName),st=rayState(name);
    curAnimName=name;
    // DO_ANIM ANIMMODE_RESET_IF_NEW: reset frame only when anim index changes
    if(!prev||!st||prev.anim!==st.anim){
      const g=getDES(1,1);const a=st&&g.des.anims[st.anim];
      player.animFrame=(st&&(st.flags&16)&&a)?a.frames-1:0;
      // r13 F36: animTick NOT reset; DO_ANIM phase is the global horloge
    }
    player._pendingSnd=st?st.sound:null; // r25 player sound0 pending
  }
}
function advancePlayerAnim(){ // DO_ANIM for ray (moteur.c:545)
  if(player._pendingSnd!==null&&player._pendingSnd!==undefined){playSound(player._pendingSnd);player._pendingSnd=null;}
  const st=rayState(curAnimName);if(!st)return;
  const g=getDES(1,1);const a=g.des.anims[st.anim];if(!a)return;
  const spd=st.animSpeed&15; // DO_ANIM: horloge[anim_speed & 15]; spd0 holds frame (crouch)
  if(spd!==0&&horloge[spd]===0)player.animFrame+=(st.flags&16)?-1:1;
  // r27R-12 EOA unconditional (frame>=frames || ==255 / reverse underflow), no clamp,
  // even when horloge/spd blocked the step this frame.
  if(player.animFrame>=a.frames||player.animFrame===255||player.animFrame<0){
    const nxt=RAY_STATE_BY_MS[st.nextMain+'/'+st.nextSub];
    if(IDLE_VARS.includes(curAnimName)){idleWait=0;setAnim('idle');player.animFrame=0;} // r25 idle EOA frame reset
    else if(nxt&&nxt!==curAnimName){const pa=st.anim;setAnim(nxt);const ns=rayState(nxt);
      if(ns&&ns.anim===pa)player.animFrame=(ns.flags&16)?a.frames-1:0;} // r25 same-anim EOA reset
    else{player.animFrame=(st.flags&16)?a.frames-1:0;player._pendingSnd=st.sound;} // r25 EOA self-loop frame+sound0
  }
  if(player._pendingSnd!==null&&player._pendingSnd!==undefined){playSound(player._pendingSnd);player._pendingSnd=null;} // r25 EOA sound0
}
function applyBorderClamp(p){ // r27F D28 RAY_TO_THE_LEFT/RIGHT (moteur.c:1927-1965,2720-2726) player coords cam+14..cam+274, Bloc_lim inset D19
  const inset=blocLimInset(),lo=cam.x+14+inset,hi=cam.x+274-inset;let clamped=false;
  if(p.x<lo&&!autoAxisX){p.x=lo;clamped=true;} // left clamp only scroll_x==-1
  if(p.x>hi){p.x=hi;clamped=true;}
  if(clamped){p.vx=0;p.decalage=0;if(p.onGround)p.vy=0;}
  p.x=clamp(p.x,0,Math.max(0,level.w*16-p.w));}
function updatePlayer(){ // r27F D21 jump/fist/face/run poll gated nbFade===0 (input.c but0-3pressed); directions ungated
  const p=player;
  if(p.deadT>0){setAnim(player.deathAnim||'hurt');advancePlayerAnim();
    if(p.deadPhase==='air'&&p.deadT>64){ // r11-45 DO_MORT_DE_RAY: gravity mode2 + horizontal knockback, land stops
      const cliff=p.deathCause==='cliff'; // r27-34 sub31 gravity1, landing gate excludes sub31
      p.gv1=((p.gv1||0)+1)%3;p.gv2=((p.gv2||0)+1)%4;gravityStep(p,cliff?1:2);p.vy=clamp(p.vy,-10,cliff?4:PHYS.maxFall);p.x+=p.vx;p.y+=p.vy;
      const gh=cliff?null:groundHeightAt(p.x+10,p.y+p.h,false);
      if(gh&&p.vy>=0&&p.y+p.h>=gh.y&&p.y+p.h<=gh.y+20){p.y=gh.y-p.h;p.vy=0;p.vx=Math.trunc(p.vx*0.6);} // r27-3 integer vx
      p.x=clamp(p.x,0,level.w*16-p.w);
    }
    scrollSpeedX=0;scrollSpeedY=0;autoAxisX=false;autoAxisY=false; // DO_MORT_DE_RAY clears scroll speeds
    if(!p.snifDone&&!p.cliffFreeze)updateCamera(); // r27F D30 recale+DO_SCROLL until snif (alive=0), then frozen; cliffFreeze honoured
    if(!p.snifDone&&p.deadT<=64)snifRayIsDead(); // r25 snif after anim EOA / air 64
    if(p.deadT===33)startFadeOut(); // fades() dead_time 32..33
    p.deadT--;if(p.deadT===0)respawn();return;}
  if(p.spawnWait>0){p.spawnWait--;advancePlayerAnim();return;} // r27F D07 alive=false: no input/collision/recal; objects still update in step
  if(p._photoFreeze||p._wizFreeze){advancePlayerAnim();updateCamera();return;} // ray is_active=0 / main3
  if(p.invuln>-1)p.invuln--;if(p.onGround&&!(nbFade===0&&keys.jump)&&player.buttonReleased===0)player.buttonReleased=1; // r25 ground button_released=1
  if(p.faceT>0)p.faceT--;
  if(p.plantT>0){p.plantT--;if(p.plantT===0&&!p._plantLatch){ // DO_GROWING_PLATFORM last frame+latch
    p._plantLatch=true;
    const nens=objects.filter(q=>q.type===39).slice(0,2); // oldest_planted: first 2 only
    for(const q of nens)q.iframes=q.spawned?(q.iframes||0)+1:10;
    let n=nens[0];
    for(const q of nens)if((q.iframes||0)>(n.iframes||0))n=q;
    if(n){if(n.spawned)allocateNova(n);n.iframes=1;
      n.spawned=true;n.alive=true;n.active=true;n.activeFlag=0;
      n.x=(p.x+10)-n.offsetBX;n.y=(p.y+48)-n.offsetBY;n.vx=0;n.vy=0;
      n.followEnabled=true;setObjState(n,0,38);n.frame=0;}
  }}
  if(p.hurtT>0)p.hurtT--;
  if(p.landT>0)p.landT--;
  if(p.yeahT>0&&!(p.yeahT===21&&Math.abs(p.decalage||0)>128))p.yeahT--; // r25 yeah 0/37 until |decalage|<=128
  if(p.turnT>0)p.turnT--;
  if(p.crawlStopT>0)p.crawlStopT--;
  if(p.crouchT>0)p.crouchT--;
  if(p.helicoEndT>0)p.helicoEndT--;
  if(p.winT>0){p.winT--;advancePlayerAnim();return;} // r25 win handled gele2
  p.jumpTime=(p.jumpTime||0)+1;
  if(p.jumpPressed&&!(nbFade===0&&keys.jump))p.jumpPressed=false; // r25 no jump buffer, poll level
  const feetType=blockTypeAt(p.x+10,p.y+p.h);
  const bodyType=blockTypeAt(p.x+p.w/2,p.y+p.h/2);
  p.inWater=feetType===10&&!p.standingOn; // r23 climb/hang not exempt (ray.c:2057)
  const onClimb=bodyType===12||feetType===12;
  const bothDirs=!!(keys.left&&keys.right);
  const move=bothDirs?0:(keys.left?-1:(keys.right?1:0)); // r25 input.c opposite dirs cancel; bothDirs inertia order kept
  const preVx=p.vx,preDec=p.decalage||0;
  const wasGround=p.onGround,prevVy=p.vy;
  if(!p.onGround&&!p.climb&&!p.hang&&!p.grapin){
    p.posStack=p.posStack||[];p.posStack.unshift(Math.round(p.x));
    if(p.posStack.length>10)p.posStack.length=10;
  }
  // r13 F01 (partial): DO_RAYMAN order jump>fist>button3>dirs. Full state
  // machine reorder is too invasive; instead fist/face starts are decided
  // BEFORE horizontal movement and lock it this frame (RAY_STOP / sub18
  // excluded from DIR), and jump uses pre-direction decalage/vx.
  const stPre=rayState(curAnimName);
  const fistStart=evts.poing&&(nbFade===0&&keys.fist)&&!fist&&p.faceT<=0&&p.hurtT<=0&&!p.grapin&&
    p.onGround&&!p.climb&&!p.hang&&(p.charge>0||(stPre&&(stPre.flags&2)));
  const standing=Math.abs(preVx)<0.3&&!p.runState&&!p.crawling;
  p._faceStart=!!(p.facePressed&&p.onGround&&!p.climb&&!p.hang&&standing&&
    !p.crouchState&&p.crawlStopT<=0&&!IDLE_VARS.includes(curAnimName)&&
    p.hurtT<=0&&!p.charge&&p.yeahT<=0&&p.punchT<=0&&(!evts.run||p.magicSeed||skillOverride.face)); // r25 BUTTON3 subs; r26 face checkbox = addition enabling standing face after run learned
  // r24 BUTTON3 (ray.c:1490-1516): main0 subs {0,1,2,63,59,62,3,8} enter,
  // magicseed plants first, face sub18 only if !run and sub!=8; crouch
  // sub15 / crawl are not in the list, so no face while crouching.
  // run entry: button3 while walking (1/0 -> 1/3); first frame walks 2px,
  // second frame runs 3px (F07). Reverse direction exits run (DIR 1/0).
  if(evts.run&&(nbFade===0&&keys.face)&&move&&p.onGround&&!p.crawling&&!p.crouchState&&Math.abs(preVx)>0.3&&Math.sign(preVx)===move&&!p._faceStart&&p.turnT<=0&&!['surf','surfStart','surfStop'].includes(curAnimName)){ // r23 run only walk sub0; r27-11 turn 1/4-5, surf 0/40-42 excluded
    p.runState=true;p._runDir=move;}
  if(p.runState&&move&&p._runDir&&move!==p._runDir){p._runDir=move;if(p.lastGroundSlippery)p.runState=false;} // r25 slippery reverse exits run (ray.c:1226)
  if(bothDirs&&p.runState)p._runDir=-1; // r27-10 ALL_DIRS right-then-left, flip ends left
  if(p.runState&&!move&&!bothDirs&&!keys.down&&!keys.up&&p.onGround&&p.yeahT<=0&&!p.charge&&p.faceT<=0){ // r23 yeah only NOTHING; r27-10 both-dirs is DIR, not NOTHING
    // r13 F08 run release -> yeah chain 0/36(4f)->0/37(1f)->0/38(20f)
    p.runState=false;p.yeahT=25;p.yeahDir=p._runDir||p.dir;
  }
  p.running=!!p.runState;
  // r13 F09 slippery turn 1/4(7f)->1/5(8f)=15f, ETA speed 16 (1px/f)
  // r27-12 DIR compares flip_x (not speed sign) and re-sets 1/4 on reverse
  if(move&&p.onGround&&p.lastGroundSlippery&&p.dir!==move&&
     !keys.down&&!p.crawling&&(p.turnT<=0||p.turnDir!==move)){p.turnT=15;p.turnDir=move;}
  const preDir=p.dir;let inertiaDir=preDir; // r27-17 SWIP a1 uses old flip
  const crouchLockPre=p.onGround&&(p.crawlStopT>0||!!p.crouchState); // r27-15
  if(move&&!p.climb&&!p.hang&&!p.charge&&!fistStart&&!p._faceStart&&p.faceT<=0&&!p.crawling&&!crouchLockPre&&!(p.punchT>0&&p.onGround))p.dir=move; // r25 hang facing; r27-15 crouch flip locked; r27-16 ground throw flip locked
  if(p.climb){
    p.vx=0;p.vy=0;p.decalage=0;
    if(move&&!p.charge){if(p.punchT>0&&move!==p.dir)p.punchT=0;p.dir=move;} // r27-16 DIR main4 sub13 reverse cancels throw
    const handType=blockTypeAt(p.x+10,p.y+12+(keys.up?-1:keys.down?1:0)); // r23 hand y+vy
    // r13 F30 vine jump is in DIR case4: needs a direction held too;
    // decalage=256 constant (not dir*256), flip not updated by the jump.
    if(move&&(nbFade===0&&keys.jump)&&(p.buttonReleased&1)&&!p.charge){ // r23 vine jump held
      p.climb=false;p.vy=-3;p.decalage=256;p.jumpPressed=false;p.jumpTime=1;
      p.buttonReleased=0;p.jumpHeld=!!(nbFade===0&&keys.jump);p.link=0;p.gv1=1;p.gv2=1;
      p.rolling=false;p.airPhase='jump';determineAirInertia(p);
      storeAir(p,'norm',32,-32);storeAir(p,'heli',32,-32);} // r27-18
    else if(p.charge){p.vy=0;} // r11-23 charging on vine (4/11-12)
    else if(p.onGround&&keys.down){p.climb=false;p.vy=0;}
    else if(keys.up&&!move){ // r23 dir eats up/down
      if(handType===0){rayTombe(p);p.climbTopT=10;p.vy=1;p.airPhase='walkOff';p.jumpTime=0;} // r25 RAY_TOMBE main4 2/24 mode6
      else if(handType!==12)p.vy=0;
      else p.vy=-PHYS.climb;
    }else if(keys.down&&!move){
      p.vy=PHYS.climb;
      if(handType!==12){rayTombe(p);p.airPhase='walkOff';p.jumpTime=0;} // r25 vine bottom 2/24 mode6
    }
    p.lookUp=false;
  }else{
    // ---- crouch / crawl state (r13 F03/F04/F29) ----
    // down only crouches with no direction (ALL_DIRS joy_done gate);
    // down+direction while moving keeps walking. Crawl entry needs the
    // crouch state (duck 3/6 9f -> 0/15) + down+jump+direction.
    if(p.onGround&&!p.hang){
      if(p.crawling){
        if(move&&move!==p.dir){p.crawling=false;p.crouchState='crouchTurn';p.crouchT=28;p.crawlRev=true;p.dir=move;} // r25 crawl reverse 0/50 turn
        else if(!keys.down||!(nbFade===0&&keys.jump)){p.crawling=false;p.crawlStopT=9;p.crouchState='crouch';}
      }else if(p.crouchState==='duck'&&p.crouchT<=0)p.crouchState='crouch';
      else if(p.crouchState==='crouchTurn'&&p.crouchT<=0){ // r27-14 ETA 0/50 next=1/8, 0/51 next=0/15
        if(p.crawlRev){p.crawling=true;p.crouchState='';p.crawlRev=false;}
        else p.crouchState='crouch';}
      else if(p.crouchState==='crouchUp'&&p.crouchT<=0)p.crouchState='';
      if(!p.crawling&&p.crawlStopT<=0){
        if(keys.down&&!move&&(nbFade===0&&keys.jump)&&(!p.crouchState||p.crouchState==='crouch')&&!p.charge&&p.faceT<=0&&p.punchT<=0){
          p.crawling=true;p.crawlRev=false;p.crouchState=''; // r27-13 DOWN main0 fire1 -> 1/8 (sub15 after duck, or same-frame), flip kept
        }else if(keys.down&&move&&(nbFade===0&&keys.jump)&&p.crouchState==='crouch'&&!p.charge){
          if(move===p.dir){p.crawling=true;p.crawlRev=false;p.crouchState='';}
          else{p.crouchState='crouchTurn';p.crouchT=28;p.crawlRev=false;p.dir=move;} // 0/51 28f
        }else if(keys.down&&!move&&!p.charge&&p.faceT<=0&&
                 !p.crouchState){p.yeahT=0;p.landT=0;p.punchT=0; // r25 DOWN interrupts land/yeah/throw
          p.crouchState='duck';p.crouchT=9; // 3/6 anim27 9f -> 0/15
        }else if(!keys.down&&p.crouchState==='crouch'&&!move&&
                 !(blockFlags(blockTypeAt(p.x+10,p.y+16))&0x10)){ // r23 headroom calc_typ
          p.crouchState='crouchUp';p.crouchT=9; // 0/60 9f, headroom gate flags0x40
        }else if(!keys.down&&move&&(p.crouchState==='crouch'||p.crouchState==='duck')&&
                 !(blockFlags(blockTypeAt(p.x+10,p.y+16))&0x10)){
          p.crouchState='';p.crouchT=0; // r25 DIR sub15 headroom gate
        }
      }
    }else if(!p.onGround){p.crawling=false;}
    const crouchLock=p.onGround&&(p.crawlStopT>0||p.crouchState==='duck'||
      p.crouchState==='crouch'||p.crouchState==='crouchUp'||p.crouchState==='crouchTurn');
    // ---- horizontal: decalage state machine (F07-F14) ----
    const slipperyGround=p.onGround&&p.slippery;
    let xAccel=0;
    if(slipperyGround){ // RAY_SWIP x_accel by btypes[0]/btypes[3]
      const xaOf=t=>t===18?-6:t===19?6:(t===20||t===21)?-4:(t===22||t===23)?4:0;
      xAccel=xaOf(feetType);
      if(feetType===15)xAccel=xaOf(blockTypeAt(p.x+10,p.y+p.h-20));
    }
    const groundA1=slipperyGround?(level&&level.world===3?32:16)*accelScale():0;
    const airPrev=m=>{const g=airGroupOf(p); // r27-18 per-sub table
      const eta=m>0?(p['air_'+g+'_r']??p.airRight??32):(p['air_'+g+'_l']??p.airLeft??-32);
      return eta*16*(Math.abs(eta)>=48?PHYS.run/3:PHYS.walk/2);};
    const doInertia=(m)=>{
      if(windForce)p.nbCmd=1; // r25 wind via inertia a4, no fixed vx
      if(p._hurtVx>0){return;} // F33 one-frame knockback, vx preset
      if(!p.onGround){ // air (F11)
        if(p.hurtT>0){rayInertia(p,0,0,0);return;}
        if(m){
          const sub15=p.superHelico>0&&curAnimName==='superHelico2';
          if(p.nbCmd||sub15){
            let a1=(inertiaDir>0?(p.decalage>0?12:8):(p.decalage<0?12:8))*accelScale(); // r27-17 old flip
            rayInertia(p,a1,0,airPrev(m),windForce);
          }else{p.decalage=0;rayInertia(p,0,0,airPrev(m),windForce);}
        }else if(p.nbCmd||(p.superHelico>0&&curAnimName==='superHelico2')){
          rayInertia(p,8*accelScale(),0,0,windForce);
        }else rayInertia(p,0,0,0);
        return;
      }
      // ground
      if(p.charge>0||fistStart||p.faceT>0||p._faceStart||crouchLock||(p.punchT>0&&!p.throwAir)){ // r25 throw sub13 no walk
        rayInertia(p,groundA1,xAccel,0);return; // RAY_STOP / ETA speed 0
      }
      if(p.crawling&&m){rayInertia(p,slipperyGround?groundA1:255,xAccel,m*256*PHYS.crawl);return;} // r25 crawl a1=255
      if(m){
        if(p.yeahT>0)p.yeahT=0; // direction interrupts yeah (DIR case0)
        if(p.landT>0&&p.landKind!=='runLand')p.landT=0; // land interruptible
        const prev=p.turnT>0?m*256*(PHYS.walk/2)
          :p.runState?m*768*(PHYS.run/3):m*512*(PHYS.walk/2);
        rayInertia(p,groundA1,xAccel,prev,windForce);return; // r25 wind a4
      }
      if(p.turnT>0&&!m){rayInertia(p,groundA1,xAccel,(p.turnDir||p.dir)*256*(PHYS.walk/2));return;} // r27-12 NOTHING excludes sub4/5, turn finishes
      if(p.yeahT>0){ // F08 skid: ETA +-1 read as 1px/f, symmetric (see fixes)
        rayInertia(p,slipperyGround?groundA1:255,xAccel,p.yeahDir*16);return; // r27-4 yeah a1=255 normal ground, decalage decays 31/frame
      }
      rayInertia(p,groundA1,xAccel,0); // walk release: instant stop / slippery decay
    };
    if(bothDirs&&(slipperyGround||!p.onGround)){doInertia(1);inertiaDir=1;} // r25 ALL_DIRS right first; r27-17 flip=right for left DIR
    doInertia(move);
    if(bothDirs&&(slipperyGround||!p.onGround&&(p.nbCmd||p.hurtT<=0))){
      // F02: ALL_DIRS calls DIR right then left; inertia steps twice.
      doInertia(-1);
    }
    if(p._hurtVx>0)p._hurtVx--;
    // ---- gravity / helico (F15-F22) ----
    p.helico=false;
    if(p.climbTopT>0)p.climbTopT--;
    if(!p.onGround&&p.link!==-1&&p.link!==undefined)p.link+=Math.round(p.vy);
    if(prevVy<0&&p.vy>=0&&!p.onGround)p.link=0; // apex reset
    // helico second press / super clic (F20, ray.c RAY_HELICO)
    if(p.jumpPressed&&!p.onGround&&p.helicoOn&&p.buttonReleased===3){
      if(p.superHelico>0){
        if(curAnimName==='superHelico2'){ // clic only in sub15
          p.vy=-1;p.buttonReleased=2;p.gv1=0;p.gvPeriod=20;
          if((p.clic||0)>=1&&p.betweenClic>=0){ // r25 clic window includes 0
            if(p.dir>0&&preVx>1&&keys.right)rayInertia(p,255,0,768);
            else if(p.dir<0&&preVx<-1&&keys.left)rayInertia(p,255,0,-768);
            else if(preVx===0){p.vy=-2;rayInertia(p,255,0,0);}
            else rayInertia(p,255,0,Math.round(preVx*256)); // r25 clic inertia always speed_x<<4
            p.helicoT=70;p.clic=0;
          }else{p.clic=1;p.betweenClic=20;}
        }
      }else{ // normal helico: press again ends it -> 2/5 mode3
        p.helicoOn=false;p.helicoT=-1;p.buttonReleased=4;p.link=0;
        p.airPhase='helicoEnd';p.helicoEndT=18;setAnim('helicoEnd');
      }
      p.jumpPressed=false;
    }
    if(p.betweenClic>-1)p.betweenClic--; // r25 between_clic to -1
    if(!p.onGround&&!p.hang&&!p.grapin){
      const super2=p.superHelico>0&&curAnimName==='superHelico2';
      const mode=p.helicoOn?(super2?10:3)
        :(curAnimName==='helicoEnd'||curAnimName==='superHelicoEnd'||(p.airPhase==='helicoEnd'&&p.helicoEndT>0))?3 // r27-30 ETA gravity by anim
        :(p.airPhase==='walkOff'||p.airPhase==='runOff')&&p.jumpTime<6?6
        :['rollTop','rollFall'].includes(curAnimName)?1
        :curAnimName==='airThrow'?(p._airThrowMode||2)
        :p.hurtT>0?2 // r23 eta gravity
        :(p.airPhase==='jump'||p.airPhase==='rollJump')&&p.vy<0?1:2;
      if(mode!==10&&mode!==11){ // RAY_IN_THE_AIR counters, every air frame
        p.gv1=((p.gv1||0)+1)%3;p.gv2=((p.gv2||0)+1)%4;
      }
      if(p.jumpTime===6&&(p.airPhase==='walkOff'||p.airPhase==='runOff')){
        p.airPhase=p.airPhase==='runOff'?'rollFall':'fall'; // F22 jt==6
      }
      if((p.airPhase==='jump'||p.airPhase==='rollJump')&&p.vy>=0&&p.jumpTime>1){
        p.topT=p.airPhase==='rollJump'?2:30; // r27-31 2/18 anim73 2f spd1 / 2/1 10f spd3
        p.airPhase=p.airPhase==='rollJump'?'rollTop':'top';
      }else if((p.airPhase==='top'||p.airPhase==='rollTop')){
        if(p.topT>0)p.topT--;
        if(p.topT<=0)p.airPhase=p.airPhase==='rollTop'?'rollFall':'fall';
      }
      if(p.jumpTime===23)p.vy+=1; // jump_time==23 speed_y++
      if(p.helicoOn){
        p.helico=true;
        if(p.helicoT>0){p.helicoT--;
          if(p.helicoT===0&&p.superHelico>0){p.helicoT=-1;} // r25 super 70f window expiry does not end (ray.c:874)
          else if(p.helicoT===0){gravityStep(p,3,PHYS.helico);p.helicoOn=false;p.helicoT=-1;p.buttonReleased=4;p.link=0;
            p.airPhase='helicoEnd';p.helicoEndT=18;setAnim('helicoEnd');}}
        if(p.helicoOn)gravityStep(p,mode,p.superHelico>0?PHYS.superHelico:PHYS.helico);
      }else if((nbFade===0&&keys.jump)&&p.jumpHeld&&p.jumpTime<=12&&!p.inAirBecauseHit&&
               !(p.climbTopT>0)&&curAnimName!=='fall'){ // r27-7 RAY_IN_THE_AIR excludes only sub2
        // held fire1 window: no pesanteur (counters already advanced)
      }else{
        gravityStep(p,mode,mode===3?PHYS.helico:undefined); // r27-1 helico slider = mode3 step
      }
      p.vy=clamp(p.vy,-10,PHYS.maxFall); // F19 RAY_IN_THE_AIR tail clamp
      p.walkOffT=(p.airPhase==='walkOff'||p.airPhase==='runOff')?Math.max(0,6-p.jumpTime):0;
    }
    // jump (F04/F05/F15): down alone does not block (FIRE1 before DOWN);
    // crouch/crawl/face/plant states do (eta flags&1).
    const stNow=rayState(curAnimName);
    if(p.onGround&&keys.down&&(nbFade===0&&keys.jump)&&Math.abs(preVx)<=0.3&&!p.crawling)p.buttonReleased=0; // r27-9 FIRE1 main0 down -> button_released=0 latch
    if(p.onGround&&((nbFade===0&&keys.jump)||p.jumpPressed)&&(p.buttonReleased&1)&&stNow&&(stNow.flags&1)&&
       !p.charge&&!p.crawling&&!crouchLock&&(p.faceT<=0||(p.plantAnimT>0&&p.plantAnimT<=20))&&!p._faceStart&&!(keys.down&&Math.abs(preVx)<=0.3)){ // r25 down+jump suppress main0
      const followVy=p.standingOn?p.standingOn.vy:0;
      p.vy=-PHYS.jump;p.onGround=false;p.helicoOn=false;p.jumpHeld=!!(nbFade===0&&keys.jump);
      p.jumpTime=1;p.buttonReleased=0;p.gv1=1;p.gv2=1;
      p.link=0;p.inAirBecauseHit=false;p.jumpPressed=false;p.yeahT=0;p.landT=0;
      const gh=groundHeightAt(p.x+10,p.y+p.h+4,true);
      if(gh){ // slope jump thresholds on pre-direction speed_x (F13)
        if((gh.type===2||gh.type===18)&&preVx>=6)p.vy=-preVx-1;
        else if((gh.type===3||gh.type===19)&&preVx<-5)p.vy=preVx-1;
        else if([4,5,6,7,20,21,22,23].includes(gh.type)&&Math.abs(preVx)>10)
          p.vy=-Math.floor(Math.abs(preVx)/2)-1;
      }
      if(followVy)p.vy=Math.min(p.vy,Math.round(followVy)); // r27-2 integer speed_y at defaults
      p.vy=Math.max(p.vy,-10);
      p.rolling=Math.abs(preDec)>512; // ray_jump is_rolling_speed
      p.airPhase=p.rolling?'rollJump':'jump';
      determineAirInertia(p);
      setAirSpeedMag(p,p.rolling); // r27-18
      p.posStack=[Math.round(p.x)];
    }
    if(((nbFade===0&&keys.jump)||p.jumpPressed)&&!p.hang&&!p.grapin){ // r23 helico held
      if(!p.onGround&&(evts.helico||p.superHelico>0)&&p.buttonReleased===1&&stNow&&(stNow.flags&4)&&!p.charge&&p.hurtT<=0){ // r25 super independent gate; r26 helico checkbox folds into evts via applySkills
        p.helicoOn=true;p.helicoT=p.superHelico>0?-1:50;p.buttonReleased=2;p.clic=0;p.gv1=0;p.gvPeriod=20;p.link=-1; // r25 super gv reset; r27-29 RAY_HELICO link=-1
        if(p.superHelico>0)setAnim('superHelico');
      }
      p.jumpPressed=false;
    }
    // r11-21 auto-grab liane by hand point, align x, clear link/decalage
    if(!p.onGround&&!p.climb&&!p.hang&&!p.grapin&&p.jumpTime>10&&!(p.climbTopT>0)){ // r27-36 IS_RAY_ON_LIANE has no charge gate
      const hy=p.y+12+p.vy;let grabTile=null; // r23 hand y+vy
      for(const hx of[p.x+10,p.x+2,p.x+18])if(blockTypeAt(hx,hy)===12){grabTile=Math.floor(hx/16)*16;break;}
      if(grabTile!==null){
        p.climb=true;p.x=grabTile-2;p.vx=0;p.vy=0;p.link=0;p.decalage=0;p.helicoOn=false;p.helicoT=-1;
        playSound(9);if(p.hurtT>0)p.invuln=90; // r23 iframes=90 assign
      }
    }
    // r13 F30 look-up: ground/hang up with no direction (v_scroll_speed=255)
    p.lookUp=!!(keys.up&&!move&&!p.crawling&&p.faceT<=0&&
      (p.hang||(p.onGround&&!p.standingOn))); // r23 look-up main0 follow-1 / hang
  }
  // poing.c: ground charge 5..63, damage=charge>>4+1 (gold +2, cap 6);
  // fist speed tiers 5/8/11 by poing level; air fist charge fixed 32
  const stFist=rayState(curAnimName);
  const canFist=evts.poing&&!fist&&p.faceT<=0&&p.hurtT<=0&&!p.grapin&&
    !p.crawling&&!p.crouchState&&p.crawlStopT<=0&&
    (p.charge>0||(stFist&&(stFist.flags&2))); // r11-29 eta flags&2 gate to start
  // r13 F23 sub11 length by main state: ground13 / vine10 / hang15 frames,
  // then sub12 grows +1/frame (charge 5 -> 6 on frame thr+1).
  const chargeThr=p.climb?10:p.hang?15:13;
  if(canFist&&(nbFade===0&&keys.fist)&&(p.onGround||p.climb||p.hang)){
    if(!p.charge){p.charge=5;p.chargeAge=0;}
    else{p.chargeAge=(p.chargeAge||0)+1;
      if(p.chargeAge>=chargeThr)p.charge=Math.min(PHYS.chargeMax,p.charge+PHYS.chargeRate);}
  }
  // r13 F25 air fist: held state (not edge), charge fixed 32, throws at
  // once; holding fist re-prepares automatically after it returns.
  if(canFist&&(nbFade===0&&keys.fist)&&!p.onGround&&!p.climb&&!p.hang&&!p.charge){
    p.charge=32;p._airThrowNow=true;p.helicoT=-1;p.helicoOn=false;
    if(p.superHelico>0)p.buttonReleased=0;}
  p.fistPressed=false;
  if(keys.down&&(nbFade===0&&keys.jump)&&p.onGround&&p.charge>0&&!fist){p.charge=0;p.crouchState='duck';p.crouchT=9;} // r23 down+jump cancels
  if((!(nbFade===0&&keys.fist)||p._airThrowNow)&&p.charge>0&&!fist){
    p._airThrowNow=false;
    const charge=Math.max(5,p.charge);
    const initSub=p.poingInitSub||[1,3,5,8,10,12][(p.fistGold?3:0)+Math.min(2,p.fistSpeed||0)];
    const tierSpeed={1:5,3:8,5:11,8:5,10:8,12:11}[initSub]||5;
    // r11-31 bonus only when decalage direction matches facing, total cap 16
    const moveBonus=(Math.sign(p.decalage||0)===p.dir)?Math.max(Math.abs(p.vx)-5,0):0;
    const fistSpeed=Math.min(16,tierSpeed+moveBonus)*PHYS.fistSpeed;
    const poingObj=objects.find(o=>o.type===94);
    if(poingObj){poingObj.spawned=true;setObjState(poingObj,5,initSub);}
    // r11-33 charge_decrement fixed at throw time
    const decRaw=(charge*130/64)-(fistSpeed*3-40);
    const dec=decRaw>0?(charge*256)*fistSpeed/decRaw:charge*256;
    fist={x:p.x+p.w/2+p.dir*11-5*p.dir,y:p.y+(p.hang?33:21), // r23 hang fist y+33
      vx:p.dir*fistSpeed,initSpeed:fistSpeed,dec,t:0,power:charge/PHYS.chargeMax,charge,
      chargeQ8:charge*256,initSub,poingObj,frame:0,ftick:0,
      damage:Math.min(6,(charge>>4)+1+(initSub>=8?2:0)),
      dir:p.dir,flip:p.dir>0,returning:false,boum:false,hit:new Set()};
    // r13 F26 recoil charge*16 is wiped by SWIP on normal ground
    // (a1=0, ETA speed 0); only slippery ground keeps it as inertia.
    if(p.onGround&&p.slippery)p.decalage=(p.decalage||0)-p.dir*charge*16;
    else if(p.onGround)p.decalage=0;
    playSound(53);p.charge=0;p.chargeAge=0;
    p.throwAir=!p.onGround&&!p.climb&&!p.hang;p._airThrowMode=p.vy>0?2:1;if(p.throwAir){p.rolling=false;p.airPhase='fall';} // r25 air fist gravity/rolling
    p.punchT=p.climb?22:p.hang?29:p.throwAir?23:22; // r13 F24 ETA throw lengths
    setAnim(p.climb?'climbThrow':p.hang?'hangThrow':p.throwAir?'airThrow':'throwFist');
  }
  if(p.punchT>0)p.punchT--;
  if(p.facePressed){p.facePressed=false;
    // r13 F28/F01: button3 before dirs; standing+direction+face = face.
    // plant 3/16 28f (spawn) -> 0/17 20f = 48f total; face 80f.
    if(p._faceStart&&p.magicSeed&&!p.standingOn){
      p.faceT=48;p.plantT=28;p._plantLatch=false;p.plantAnimT=48;setAnim('plant');playSound(10);
    }else if(p._faceStart&&!fist){p.faceT=80;setAnim('face');}} // r23 face eta sound only
  if(p.plantAnimT>0)p.plantAnimT--;
  if(p.grapin){const g=p.grapin;if(g.obj&&g.obj.alive){const gc=objCenter(g.obj);g.x=gc.x;g.y=gc.y;} // r23 anchor follows ring
    // r11-26/27 RAY_BALANCE fixed-point swing
    if(g.going){ // RAY_GOING_BALANCE: dist2<=4512, fall until far enough
      p.vx=0;g.grav=(g.grav||0)+1;if(g.grav>2){p.vy+=1;g.grav=0;}
      p.y+=p.vy;
      const dx=p.x+10-g.x,dy=p.y+48-g.y;
      if(dx*dx+dy*dy>4512){g.going=false;
        // r13 F32 ANGLE_RAYMAN integer 0..511 + follow_y formula
        // (abs_sinus_cosinus(angle+128), table scale 512)
        g.angle=((256+Math.round(Math.atan2(dx,dy)/(Math.PI*2)*512))%512+512)%512;
        {const rad=(g.angle-256)/512*Math.PI*2;
         const sine=Math.round(Math.abs(Math.cos(rad))*512);
         const cosine=Math.round(Math.abs(Math.sin(rad))*512);
         const adx=Math.abs(dx),ady=Math.abs(dy);
         g.len=sine>2?(cosine>2?(((adx<<9)/cosine)+((ady<<9)/sine))>>1:ady):adx;}
        g.link=(g.angle>256||(g.angle===256&&p.dir<0))?-1:1;g.pause=0;}
    }else if(g.pause>0){g.pause--;p.vx=0;p.vy=0;}
    else{
      if(g.len>100)g.len-=2;else if(g.len<95)g.len+=1; // follow_y toward 95..100
      if(g.angle>=384){if(g.link>0)g.pause=5;g.link=-1;}
      else if(g.angle<=128){if(g.link<0)g.pause=5;g.link=1;}
      const rad=(g.angle-256)/512*Math.PI*2;
      const step=((Math.floor(Math.abs(Math.cos(rad))*512)>>7)+1)*g.link; // r13 F32 (abs_cos>>7)+1, cos table max 512
      g._animAngle=g.angle; // r27-26 target/anim use pre-increment angle (ray.c:1654)
      const tx=Math.round(g.x+Math.sin(rad)*g.len-10),ty=Math.round(g.y+Math.cos(rad)*g.len-48); // r27-2 integer pos/speed
      g.angle=((g.angle+step)%512+512)%512;
      p.vx=tx-p.x;p.vy=ty-p.y;p.x=tx;p.y=ty; // speed = delta to target (+obj speed 0)
    }
    setAnim(g.going?'balance':'balanceGo');
    {const a=Math.max(0,((Math.round(g._animAngle!==undefined?g._animAngle:g.angle)||1)-1)>>3); // RAY_BALANCE_ANIM r27-26 pre-increment
     p.animFrame=a<32?(p.dir>0?Math.abs(32-a):a+31):(p.dir>0?Math.abs(95-a):a-31);
     p.animFrame=clamp(p.animFrame,0,63);}
    if((nbFade===0&&keys.jump)&&(p.buttonReleased&1)){ // r25 grapin held FIRE1 ray_jump main7
      p.grapin=null;p.helicoOn=false;p.helicoT=-1;p.decalage=Math.round(p.vx*128); // r25 grapin jump helico_time=-1
      p.vy=Math.max(-10,p.vy-2);
      p.jumpPressed=false;p.jumpTime=1;p.buttonReleased=0;p.jumpHeld=!!(nbFade===0&&keys.jump);
      p.gv1=1;p.gv2=1;p.rolling=Math.abs(p.decalage)>512;
      p.airPhase=p.rolling?'rollJump':'jump';determineAirInertia(p);
      setAirSpeedMag(p,p.rolling);} // r25 grapin set_air_speed mag; r27-18
    else if(rayEstIlBloque()){ // r27-27 DO_RAYMAN: main7 blocked -> RAY_FIN_BALANCE
      p.dir=g.angle<256?1:-1;p.x-=p.vx;p.vy=0;p.link=-1;p.grapin=null;p.helicoOn=false;p.helicoT=-1;p.jumpTime=0;
      p.vx=0;p.decalage=0;p.nbCmd=0;resetAirBoth(p);
    }else{
      const feetT=blockTypeAt(p.x+10,p.y+48);
      const sideT=blockTypeAt(p.x+10+(p.dir>0?8:-8),p.y+48);
      const wallT1=blockTypeAt(p.x+2,p.y+48),wallT2=blockTypeAt(p.x+18,p.y+48); // r23 fin balance feet row
      if((blockFlags(feetT)&2)&&(blockFlags(sideT)&2)&&p.vy>0){ // landing
        p.grapin=null;p.helicoOn=false;p.helicoT=-1;p.onGround=true;p.vy=0;p.landT=60; // r25 grapin land helico clear
        p.landKind='land';p.link=-1;playSound(19);
        const gh=groundHeightAt(p.x+10,p.y+48,true);if(gh)p.y=gh.y-p.h;
      }else if((blockFlags(wallT1)&0x10)||(blockFlags(wallT2)&0x10)){ // RAY_FIN_BALANCE
        p.dir=g.angle<256?1:-1;p.x-=p.vx;p.vy=0;p.link=-1;p.grapin=null;p.helicoOn=false;p.helicoT=-1;p.jumpTime=0; // r25 fin balance helico clear
      }
    }
    applyBorderClamp(p); // r27F D28 grapin path too
    updateFist();updateParticles();updateInteractions();
    updateCamera(); // recale_ray_pos also while grapin (round 12)
    return;
  }
  // r11-7 STOPPE_RAY_EN_XY: centre+speed_x*2, four heights, flags&0x10, icy exception
  { // r27-19 only main7 excluded (grapin returned above); vx=0/hang/climb also run
    const wx=p.x+10+p.vx*2;
    let wy=p.y+48;if(blockFlags(blockTypeAt(p.x+10,p.y+48))&0x40)wy-=8; // r23 current feet tile
    const b1=blockTypeAt(wx,wy-8),b2=blockTypeAt(wx,wy-24),b3=blockTypeAt(wx,wy-40),b4=blockTypeAt(wx,wy-56);
    const icy=t=>(blockFlags(t)&0x40)&&(blockFlags(t)&8);
    const stW=rayState(curAnimName);
    let stop=(blockFlags(b1)&0x10)&&!icy(b2);
    if(!stop&&!(stW&&(stW.flags&0x40))&&!evts.tiny)
      stop=((blockFlags(b2)&0x10)&&!icy(b3))||((blockFlags(b3)&0x10)&&!icy(b4));
    if(stop){p.vx=0;p.decalage=0;p.nbCmd=0;resetAirBoth(p);} // r27-19 Reset(true)+Reset(false)
  }
  if(rayEstIlBloque()){p.vx=0;p.decalage=0;p.nbCmd=0;resetAirBoth(p);} // r27-25 pre-move, clear speed only, no push-out
  p.x+=p.vx;
  applyBorderClamp(p); // r27F D28
  // integrate Y
  const prevBottom=p.y+p.h;
  const prevStanding=p.standingOn; // ray.follow_id from previous frame
  p.y+=p.vy;p.onGround=false;p.slippery=false;p.standingOn=null;
  // r27-32 rising landing: sub not 17/18/13, jump_time>=3, feet already
  // inside the surface tile (btypes[0] solid) -> land instead of ceiling
  const risingLand=p.vy<0&&p.jumpTime>=3&&!wasGround&&
    !['rollJump','rollTop'].includes(p.airPhase)&&curAnimName!=='airThrow';
  if(p.vy>=0||risingLand){
    // r11-6 centre point only; side substitution when centre misses while grounded
    let best=groundHeightAt(p.x+10,p.y+p.h,true);
    if(best&&best.y<prevBottom-6)best=null;
    if(!best&&wasGround&&!(blockFlags(blockTypeAt(p.x+10,p.y+p.h-16))&2)){
      for(const sx of[p.x+2,p.x+18]){const gh=groundHeightAt(sx,p.y+p.h,true);
        if(gh&&gh.y>=prevBottom-6&&(!best||gh.y<best.y))best=gh;}
    }
    // r11-8 passthrough only from above; landing jump_time>=3 gate
    // r24 ground follow (blocs.c CALC_MOV_ON_BLOC:442-589): original sets
    // speed_y BEFORE moving so feet track the surface (slope exit drop1
    // speed_y=+1, slope top onto type14 feet 1px below top speed_y=-1).
    // Post-move snap must mirror that while grounded: drop<=6 onto ANY
    // ground type stays grounded (was slope-only -> dip/walkOff at slope
    // bottoms), and walking onto type14 with feet <=6px below its top
    // lands (was prevBottom<=best.y strict -> ran through the platform
    // and fell). Airborne (!wasGround) gates unchanged: jump up through
    // type14 and fall onto it exactly as before.
    const landOk=best&&(p.y+p.h>=best.y||(wasGround&&best.y-prevBottom<=6))&&
      (best.type===14?(wasGround?prevBottom<=best.y+6:prevBottom<=best.y):prevBottom<=best.y+16)&&
      (wasGround||p.jumpTime>=3||best.type===9)&&
      !['rollJump','rollTop'].includes(p.airPhase)&&!(p.vy<0&&best.type===9); // r27-32 sub17/18 excluded
    if(wasGround&&best&&(blockFlags(best.type)&0x40))p._slopeVy=best.y-prevBottom; // r27-5 CALC_MOV speed_y while following slope
    else if(wasGround)p._slopeVy=0;
    if(landOk&&best.type===9){ // ressort: button_released=1 then ray_jump sets 0 (F18)
      p.y=best.y-p.h;p.vy=-PHYS.spring;p.onGround=false;p.jumpTime=12;p.buttonReleased=0;
      p.jumpHeld=false;p.landT=0;p.link=0;p.gv1=0;p.gv2=0; // r27-37 ray_jump gv=0 phase
      p.helicoOn=false;p.helicoT=-1;p.charge=0;p.inAirBecauseHit=false;p.faceT=0;p.yeahT=0; // r27-37 ray_jump clears
      p.rolling=Math.abs(p.decalage||0)>512;p.airPhase=p.rolling?'rollJump':'jump';
      determineAirInertia(p);
      setAirSpeedMag(p,p.rolling); // r27-18
      allocatePaillette({x:p.x-70,y:p.y-30});playSound(249); // ray origin -40/-20
    }else if(landOk){
      const wasAir=!wasGround;
      p.y=best.y-p.h;p.vy=0;p.onGround=true;p.slippery=SLIPPERY.has(best.type);
      p.lastGroundSlippery=p.slippery;p.lastGroundType=best.type;p.jumpHeld=false;
      if(blockFlags(best.type)&0x40) // slope landing decalage +-16*speed_y
        p.decalage=(p.decalage||0)+((blockFlags(best.type)&0x80)?16:-16)*prevVy; // r27-32 signed speed_y (ray.c:1904)
      if(wasAir){
        // r13 F12 pos_stack: nb_cmd=0 landing keeps >=256 decalage if the
        // last 10 frames moved, else clears it (no residual slide).
        if(!p.nbCmd&&p.posStack){
          let moved=false,dirS=0;
          for(let i=1;i<p.posStack.length;i++)if(p.posStack[i-1]!==p.posStack[i]){
            moved=true;dirS=p.posStack[i-1]<p.posStack[i]?-1:1;break;}
          if(moved)p.decalage=dirS>0?Math.max(p.decalage||0,256):Math.min(p.decalage||0,-256);
          else p.decalage=0;
        }
        // landing state: rolling+run+|vx|>=3 -> 1/7 runLand 21f, rolling
        // -> 0/43 42f, else 0/8 60f; all interruptible by direction.
        if(p.rolling&&evts.run&&Math.abs(p.vx)>=3){p.landT=21;p.landKind='runLand';}
        else if(p.rolling){p.landT=42;p.landKind='rollLand';p.runState=false;}
        else{p.landT=60;p.landKind='land';}
        p.justLanded=true;
        if(p.link>=200&&!p.noLandingSmoke){const sm=spawnPool(83,p.x+p.w/2-80,best.y-86,0,1);if(sm)setObjState(sm,0,1);} // r25 allocateRayLandingSmoke link>=200; r27-16 smoke gate, r27-21 +10
        playSound(19);
        if(p.hurtT>0){p.invuln=Math.min(p.invuln,90);p.hurtT=0;} // F34
      }
      p.link=-1;p.helicoOn=false;p.helicoT=-1;p.inAirBecauseHit=false;p.climbTopT=0;
      if(p.buttonReleased>=4)p.buttonReleased=1;
    }
    // object platforms (follow_enabled)
    for(const o of objects){ if(p.vy<0)break; // r27-32 rising landing is tile-only here
      if(!o.alive||!o.spawned||!o.active||!o.followEnabled)continue; // follow_enabled only (r13 O26); r23 actobj only, no invisible platform
      const fr=objFrameRect(o);if(!fr)continue;
      const sp=spritePos(o,o.follow); // follow_sprite pos + offset_hy = top
      let left=sp?sp.x:o.x+fr[0],right=left+(sp?sp.w:fr[2]);
      const top=sp?sp.y+o.offsetHY:o.y+fr[1];
      if(FRUIT_TYPES.has(o.type)){left-=2;right+=2;} // fruit w+4/x-2
      if(level.world===2&&o.type===1)right-=8; // r27-5 SET_RAY_DIST w-=8 only TYPE_PLATFORM world2 (collision.c:1025)
      const tol=evts.tiny?4:8,rayCx=p.x+10;
      {const feet=p.y+p.h; // r27L-21 setToleranceDist (collision.c:843): inside Abs, edge-tol -Abs-1, outside 10000
       o.rayDist=(rayCx<left-tol||rayCx>right-1+tol)?10000:
         (rayCx>=left&&rayCx<=right-1)?Math.abs(feet-top):-Math.abs(feet-top)-1;}
      // r27-23 follow_x/follow_y: follow-sprite frame offset delta
      const offX=sp?sp.x-o.x:fr[0],offY=sp?sp.y-o.y:fr[1];
      let followX=o._prevFollowOffX===undefined?0:offX-o._prevFollowOffX;
      let followY=o._prevFollowOffY===undefined?0:offY-o._prevFollowOffY;
      if(Math.abs(followX)>16)followX=0;if(Math.abs(followY)>16)followY=0;
      o._prevFollowOffX=offX;o._prevFollowOffY=offY;
      // r27-21 unk_y=|obj_speed_y+follow_y-ray_speed_y|+2, min tiny?8:4, PI/HERSE +8
      let unkY=Math.max(evts.tiny?8:4,Math.abs((o.vy||0)+followY-prevVy)+2);
      if([109,241,179].includes(o.type))unkY+=8;
      const headBlocked=!!(blockFlags(blockTypeAt(rayCx,top-p.h-6))&0x10); // r27-22 calc_typ_trav headroom
      // RAY_SWIP (ray.c:605): follow persists while |ray_dist|<9; a bobbing
      // plum top (anim15 fr y 4..7) must not drop the rider when top moves
      // a few px below the feet. Fresh landing keeps the stricter gate.
      const keepFollow=prevStanding===o&&o.rayDist>=0&&o.rayDist<9&&!headBlocked; // r27L-21 RAY_SWIP drop if ray_dist<0 or >=9 (ray.c:605)
      if(keepFollow||(o.rayDist!==10000&&!headBlocked&&Math.abs(o.rayDist)<unkY&&(wasGround||p.jumpTime>=3))){ // r27L-21 |ray_dist|<unk_y, prevBottom extra gate removed
        if(o.type===26){/* link/param countdown in updateObject (r11o-33) */}
        if(o.type===27){ // BOING_PLAT: compress then rise to init_y (r11o-34)
          if(prevStanding!==o){const mag=Math.max(prevVy,2);o._boingFollow=mag; // r27-2 follow_id=MAX(speed_y,2) (ray.c:283)
            if(o.main!==2){setObjState(o,2,3);o.vy=o.iframes=mag+1;o.followId=0; // initiation merged here; follow_sprite untouched
              playSound(platLandSnd(o));} // r27L-11 boing world4?19:242
            else o.followId=mag;} // re-land mid-compression: record only, compression continues
          p.y=top-p.h;p.onGround=true;p.standingOn=o;p.vy=0;continue;}
        if((o.type===17||o.type===16)&&prevStanding!==o)skipToLabel(o,0); // r27L-9 FALLPLAT/LIFTPLAT follow skipToLabel0 (ray.c:243)
        if(!wasGround){ // platform landing (F12 kinds + pos_stack)
          if(!p.nbCmd&&p.posStack){
            let moved=false,dirS=0;
            for(let i=1;i<p.posStack.length;i++)if(p.posStack[i-1]!==p.posStack[i]){
              moved=true;dirS=p.posStack[i-1]<p.posStack[i]?-1:1;break;}
            if(moved)p.decalage=dirS>0?Math.max(p.decalage||0,256):Math.min(p.decalage||0,-256);
            else p.decalage=0;
          }
          if(p.rolling&&evts.run&&Math.abs(p.vx)>=3){p.landT=21;p.landKind='runLand';}
          else if(p.rolling){p.landT=42;p.landKind='rollLand';}
          else{p.landT=60;p.landKind='land';}
          if(p.hurtT>0){p.invuln=Math.min(p.invuln,90);p.hurtT=0;}
          if(p.link>200&&p.landKind!=='runLand'&&!p.noLandingSmoke){const sm=spawnPool(83,p.x+p.w/2-80,top-86,0,1);if(sm)setObjState(sm,0,1);} // r25 platform smoke; r27-16 gate, r27-21 +10
          {const ls=platLandSnd(o);if(ls!==null)playSound(ls);} // r27L-11 landing sound by type/world (ray.c:134)
        }
        if(!wasGround&&mapTime%2)mapTime++; // r23 rayMayLandOnAnObject parity
        p.y=top-p.h;p.vy=0;p.onGround=true;p.standingOn=o;p.lastGroundSlippery=false;p.slippery=false;
        p.link=-1;p.helicoOn=false;p.helicoT=-1;p.inAirBecauseHit=false;p.jumpHeld=false;
        if(p.buttonReleased>=4)p.buttonReleased=1;
        p.x+=(o.vx||0)+followX; // r27-23 RAY_FOLLOW speed_x+=other_spd_x+follow_x; y follows top
      }
    }
  }
  if(p.vy<=0&&!p.onGround){ // r27-20 STOPPE_RAY_CONTRE_PAROIS speed_y<=0 incl. apex vy==0
    const headT=blockTypeAt(p.x+10,p.y-6);
    if(blockFlags(headT)&0x10){p.vy=0;p.link=0;if(p.hurtT<=0)p.buttonReleased=0;} // r23 ceiling no snap, hurt stops
  }
  if(p.y>level.h*16-32&&p.deadT===0)killPlayer('fall'); // ray.y+offset_by>(h+1)*16 with p.y=ray.y+30
  else if(p.deadT===0&&p.winT===0&&(p.x<cam.x+4||p.x>cam.x+284||(!autoAxisY&&p.y<cam.y-68)||p.y>cam.y+210)){ // r27F D29 RAY_DEAD (ray.c:2044-2052) converted: LEFT-10/RIGHT+10, screen_y+offset_by<-20, screen_y>180
    p.hp=0;killPlayer('hurt');}
  // r11-24 CAN_RAY_HANG_BLOC six-tile MUR/AIR checks + alignment
  if(!p.onGround&&!p.climb&&!p.hang&&evts.hang&&p.jumpTime>8&&p.deadT===0){ // r27-36 CAN_RAY_HANG_BLOC has no charge gate
    const bx=Math.floor((p.x+10)/16),by=Math.floor((p.y+22)/16),dir=p.dir;
    const MUR=(x,y)=>(blockFlags(blockAt(level,x,y).type)&2)!==0;
    const AIR=(x,y)=>(blockFlags(blockAt(level,x,y).type)&2)===0;
    const tryHang=ox=>AIR(ox,by)&&AIR(ox,by+1)&&AIR(ox,by+2)&&AIR(ox,by+3)&&AIR(ox+dir,by-1)&&MUR(ox+dir,by);
    let hangBx=null;
    if((MUR(bx+dir,by)||MUR(bx+dir,by+1)||MUR(bx+dir,by+2))&&tryHang(bx))hangBx=bx;
    else if(bx-dir>0&&bx-dir<level.w-1&&tryHang(bx-dir))hangBx=bx-dir; // r23 hang boundary
    if(hangBx!==null){
      p.hang=true;p.vx=0;p.vy=0;p.link=0;p.decalage=0;p.jumpTime=0;p.helicoOn=false;p.helicoT=-1;
      resetGravity(p);
      p.x=hangBx*16-(dir>0?2:4);p.y=by*16-2; // Make_Ray_Hang alignment
      if(p.hurtT>0)p.invuln=90; // r23 hang iframes assign
    }
  }
  if(p.hang){ // r11-25 tombe side effects on leave
    p.vx=0;p.vy=0;
    if(move&&move!==p.dir)rayTombe(p);
    else if(keys.down&&!p.charge){p.y+=14;rayTombe(p);}
    else if((nbFade===0&&keys.jump)&&!p.charge&&(p.buttonReleased&1)){p.hang=false;p.vy=-PHYS.jump;p.jumpPressed=false; // r25 hang jump vy; r27-8 ray_jump button_released gate
      p.jumpTime=1;p.buttonReleased=0;p.jumpHeld=!!(nbFade===0&&keys.jump);p.link=0;p.gv1=1;p.gv2=1;
      p.rolling=false;p.airPhase='jump';storeAir(p,'norm',32,-32);storeAir(p,'heli',32,-32);determineAirInertia(p);} // r27-18
    else if(keys.up&&!move)p.lookUp=true; else p.lookUp=false;
  }
  // r13 F22 walkOff: |speed_x|>=3 -> 2/32 runOff else 2/24, mode6 gravity,
  // jump_time==6 -> fall/rollFall (in gravity section), nb_cmd by inertia.
  if(wasGround&&!p.onGround&&p.vy>=0&&!p.climb&&!p.hang&&p.deadT===0&&!p.grapin){
    const slopeVy=p._slopeVy||0;
    if(prevStanding){ // r27-24 follow detach by old main: run 2/32, walk/crawl 2/24, stand/crouch 2/1; no y+=16, no air-speed reset
      p.jumpTime=0;p.jumpHeld=false;p.link=0;
      p.rolling=curAnimName==='run';
      p.airPhase=p.rolling?'runOff':(['walk','crawl','crawl2','turn','turn2'].includes(curAnimName)?'walkOff':'top');
      if(p.airPhase==='top')p.topT=30;
      p.walkOffT=p.airPhase==='top'?0:6;resetGravity(p);
      p.nbCmd=windForce?1:0;
    }else if(Math.abs(slopeVy)>2&&Math.abs(slopeVy)<16&&
             !(blockFlags(blockTypeAt(p.x+10+p.dir*16,p.y+p.h+8))&2)&&
             !p.crawling&&!p.crouchState){
      // r27-5 CALC_MOV_ON_BLOC slope exit: ray_jump with saved speed_y
      p.vy=slopeVy;p.jumpTime=0;p.jumpHeld=false;p.buttonReleased=0;
      p.helicoOn=false;p.helicoT=-1;p.charge=0;p.inAirBecauseHit=false;
      p.gv1=1;p.gv2=1;p.rolling=Math.abs(p.decalage||0)>512;
      p.airPhase=p.rolling?'rollJump':'jump';p.walkOffT=0;
      determineAirInertia(p);setAirSpeedMag(p,p.rolling);
      if(p.link===-1)p.link=0;
    }else{
      p.walkOffT=6;p.jumpTime=0;p.jumpHeld=false;p.rolling=Math.abs(p.vx)>=3;
      p.airPhase=p.rolling?'runOff':'walkOff';resetGravity(p);
      p.nbCmd=(p.lastGroundSlippery||windForce)?1:0; // r27-6 TEST_FIN_BLOC no decalage threshold
      setAirSpeedMag(p,p.rolling); // r27-18
      if(p.crawling||p.crouchState||p.crawlStopT>0){p.y+=16;p.airPhase='walkOff';p.jumpTime=0;if(p.crawlRev)p.dir=-p.dir;} // r25 TEST_FIN_BLOC y+16 2/33 mode6 flip only reverse crawl
      if(p.link===-1)p.link=0;
    }
    p._slopeVy=0;
  }
  // r11-41/42/43 tile effects by grid coordinates
  const gbx=Math.floor((p.x+10)/16),gby=Math.floor((p.y+48)/16);
  const bt=blockAt(level,gbx,gby).type,btAbove=blockAt(level,gbx,gby-1).type;
  if(bt===24||btAbove===24){if(p.deadT===0)killPlayer('spikes',bt===24);} // r27-33
  else if(bt===25){p.cliffFreeze=true;if(p.deadT===0)killPlayer('cliff');} // cliff 2/31, scroll freeze
  else{
    const st=rayState(curAnimName);
    if(p.invuln<0&&st&&(st.flags&8)&&p.deadT===0){
      const tiles=[[gbx,gby],[gbx,gby-1]];
      if(p.onGround||p.vx!==0)tiles.push([gbx-1,gby-1],[gbx+1,gby-1]);
      if(!evts.tiny&&!(st.flags&0x40))tiles.push([gbx,gby-2],[gbx,gby-3]);
      const check=p.standingOn?tiles.slice(1):tiles;
      if(check.some(([hx,hy])=>blockAt(level,hx,hy).type===8))hurtPlayer(1,-p.dir*2);
    }
  }
  p.inWater=blockTypeAt(p.x+10,p.y+p.h)===10&&!p.standingOn; // r23 drown after move
  if(p.inWater&&!p._wasWater)spawnPool(19,p.x+p.w/2-40,p.y+p.h-42);
  if(p.inWater&&p.deadT===0){p.invuln=120;killPlayer('drown');} // r11-42 no gerbe, no hp=-1
  p._wasWater=p.inWater;
  for(const o of objects){ // TEST_SIGNPOST (r11o-48)
    if(o.type===42&&o.alive&&o.spawned&&o.active&&objBox(o).some(b=>zdcOverlap(b))){ // r23 signpost via DO_COLLISIONS actobj
      const rayMS=RAY_STATES2[curAnimName]||[0,0];
      if(rayMS[0]===2&&rayMS[1]!==8){p.noLandingSmoke=true; // r27-16 TEST_SIGNPOST main2/sub!=8 (objupdate.c:932)
        if(p.vx!==0&&!p.decalage)p.x-=p.vx;p.vx=0;p.decalage=0;if(p.vy<=-1)p.vy=0;}
      else if(rayMS[0]<2&&p.invuln<0&&gele===0){lifeBecozWiz=0;levelComplete();} // r23 signpost branches
    }
  }
  for(const o of objects){ // generating door: ray_zdc vs obj ZDC (r11o-47)
    if(o.type!==164||!o.alive||!o.active||!o.state||!(o.state.flags&0x20))continue; // r23 gendoor actobj+eta gate
    if(objBox(o).some(b=>zdcOverlap(b))){
      o.alive=false;o.spawned=false;
      let cur=objects[o.linkInit],guard=0;const seen=new Set();
      while(cur&&cur!==o&&!seen.has(cur.idx)&&guard++<objects.length){seen.add(cur.idx);
        if(!((cur.flags&F.Bonus)&&bonusTaken.has(levelIdx+':'+cur.idx))){ // collectible+bonus_taken skip
          cur.dormant=false;cur.alive=true;cur.spawned=true;cur.active=true;cur.activeFlag=0;cur.field1C=1; // r27-18 make_active field_1C=1 (moteur.c:230)
          cur.x=cur.homeX;cur.y=cur.homeY;cur.hp=cur.initHp;cur.cmdPc=0;cur.cmdTimer=0;
          cur.param=0;cur.timer=0;cur.iframes=-1;cur.followId=-1;cur.detectFlag=0;cur.gravity1=0;cur.gravity2=0;cur.cmdDir=0;cur.cmdDirY=0;cur.currentCmd=30;cur.hitT=0;cur._splashFlag=false;cur._gerbe=false;cur.displayPrio=computeDisplayPrio(cur);cur.activeTimer=0;cur.testFlag=false;applyObjInitExtras(cur); // r27L-15 unleashMonsterHost obj_init (collision.c:1568): crumble26 param/link/follow restored
          cur.vx=0;cur.vy=0;cur.frame=0;cur.readCommands=cur.cmds.length>0;cur.suppressLink=true;
          cur.group=[cur];cur.linkHasGendoor=false; // suppressFromLinkList (moteur.c:2066): unleashed obj link=self, link_has_gendoor=0, so water-death/out-of-zone REINIT is not blocked by dead door (r22)
          setObjState(cur,cur.initMain,cur.initSub);allocateNova(cur); // make_active(nova)
          playSound(204,{owner:'obj'+cur.idx,x:cur.x+cur.offsetBX,y:cur.y+cur.offsetBY});
          if(cur.type===57){if(cur.sub===4)calcObjDir(cur);else{cur.flip=false;cur.dir=-1;}}
          else if([1,16,17,22,25,26,27,28,29,41,42,45,47,58,63,68,69,82,101,105,106,107,109,142,145,188,243].includes(cur.type)){cur.flip=false;cur.dir=-1;} // r23 goToRay flip0 list
          else if([0,9,165].includes(cur.type)){calcObjDir(cur);skipToLabel(cur,cur.flip?3:2);}
          else if(cur.type===123){const f=cur.follow;
            if(f<2||(f>=4&&(f>=8||f<6))){calcObjDir(cur);skipToLabel(cur,cur.flip?3:2);}}
          else if(cur.type===60){calcObjDir(cur);skipToLabel(cur,7);} // r23 big clown label7 (collision.c:1555)
          else calcObjDir(cur);
        }
        cur.suppressLink=true;cur.group=[cur];cur.linkHasGendoor=false; // r23 suppress even collectible-taken (collision.c:1583)
        cur=objects[cur.linkInit];}
    }
  }
  // DO_SWAP_PALETTE: only when last_plan1_palette!=0 and fade done
  // (fade&0x40); instant actualize, last active swapper wins. R11-22.
  if(level.last_pal!==0&&(fadeState&0x40)){
    const SWAP=[[1,0],[2,0],[2,1],[0,1],[0,2],[1,2]];
    for(const o of objects){
      if(o.type!==158||!o.active)continue;
      const pair=SWAP[o.sub%6];if(!pair)continue;
      const vertical=o.sub>=6;
      const rayPos=vertical?(player.y-30)+78:player.x+10; // ray.y+offset_by / ray.x+offset_bx
      const objPos=vertical?o.y+o.offsetBY:o.x+o.offsetBX;
      if(rayPos===objPos)continue;
      actualizePalette(rayPos>objPos?pair[0]:pair[1]);
    }
  }
  // animation state selection (round 4: original main/sub transitions)
  const transient=['land','rollLand','duck','crawlStop','crawlStopRev','crouchUp','surfStop', // r27-38
    'turn','turn2','throwFist','airThrow','helicoEnd','superHelicoEnd','win','win2',
    'yeah','yeah2','yeah3','plant','plant2','runLand',
    ...IDLE_VARS].includes(curAnimName);
  const chargeThrA=p.climb?10:p.hang?15:13;
  if(p.hurtT>0)setAnim(p.squash?'squash':'hurt');
  else if(p.climb)setAnim(p.charge>0?(p.chargeAge>=chargeThrA?'climbChargeHold':'climbCharge'):
    p.punchT>0?'climbThrow':keys.up?'climbUp':keys.down?'climbDown':'climbIdle');
  else if(p.hang)setAnim(p.charge>0?(p.chargeAge>=chargeThrA?'hangChargeHold':'hangCharge'):
    p.punchT>0?'hangThrow':'hang');
  else if(p.plantAnimT>0)setAnim(p.plantAnimT>20?'plant':'plant2'); // F28 28+20
  else if(p.faceT>0)setAnim('face');
  else if(p.charge>0)setAnim(p.onGround?(p.chargeAge>=chargeThrA?'chargeHold':'charge'):'airChargeHold');
  else if(p.punchT>0)setAnim(p.throwAir?'airThrow':'throwFist');
  else if(!p.onGround){ // F21 air sub from airPhase, not vy thresholds
    idleWait=0;
    if(p.superHelico>0&&p.helico)setAnim(curAnimName==='superHelico2'?'superHelico2':'superHelico');
    else if(p.helico)setAnim(curAnimName==='helico2'?'helico2':'helico');
    else if(p.airPhase==='helicoEnd'&&(p.helicoEndT>0||curAnimName==='helicoEnd'||curAnimName==='superHelicoEnd'))
      setAnim(p.superHelico>0?'superHelicoEnd':'helicoEnd'); // r27-30 EOA ends it, not the timer
    else if(p.airPhase==='walkOff')setAnim('walkOff');
    else if(p.airPhase==='runOff')setAnim('runOff');
    else if(p.airPhase==='rollJump')setAnim('rollJump');
    else if(p.airPhase==='rollTop')setAnim('rollTop');
    else if(p.airPhase==='rollFall')setAnim('rollFall');
    else if(p.airPhase==='top')setAnim('jumpTop');
    else if(p.airPhase==='jump')setAnim('jump');
    else setAnim(p.rolling?'rollFall':'fall');
  }
  else if(p.crawling)setAnim('crawl');
  else if(p.crawlStopT>0)setAnim('crawlStop'); // 0/47 9f -> crouch
  else if(p.crouchState==='duck')setAnim('duck');
  else if(p.crouchState==='crouchTurn')setAnim(p.crawlRev?'crouchTurn':'crouchTurn2'); // r27-14 0/50 vs 0/51
  else if(p.crouchState==='crouchUp')setAnim('crouchUp');
  else if(p.crouchState==='crouch')setAnim('crouch');
  else if(p.yeahT>0)setAnim(p.yeahT>21?'yeah':p.yeahT>20?'yeah2':'yeah3');
  else if(p.landT>0&&(!move||p.landKind==='runLand'))
    setAnim(p.landKind==='runLand'?'runLand':p.landKind==='rollLand'?'rollLand':'land');
  else if(p.turnT>0)setAnim(p.turnT>8?'turn':'turn2'); // F09 7+8f; r27-12 finishes even with no direction
  else if(curAnimName==='surfStop'&&!move)setAnim('surfStop'); // r27-38 0/42 plays to EOA -> 0/1
  else if(p.slippery&&Math.abs(p.vx)>3){p._surfRev=Math.sign(p.vx)!==p.dir;setAnim(curAnimName==='surf'?'surf':'surfStart');} // r25 DO_SURF_CHANGE_HAIRS anim79/80 override
  else if(p.slippery&&curAnimName==='surf'&&Math.abs(p.vx)<3){p._surfRev=false;setAnim('surfStop');} // r27-38 RAY_SURF |speed_x|<3
  else if(p.slippery&&curAnimName==='surf'&&Math.abs(p.vx)===3)setAnim('surf'); // r27-38 |speed_x|==3 keeps sub40
  else if(p.runState&&Math.abs(p.vx)>0.3){idleWait=0;setAnim('run');}
  else if(Math.abs(p.vx)>0.3){idleWait=0;setAnim('walk');}
  else{
    if(transient&&curAnimName!=='idle'){/* let EOA chain finish to idle */}
    else{
      idleWait++;
      if(idleWait>=500){idleWait-=100;setAnim(IDLE_VARS[idleVarIdx++%IDLE_VARS.length]);} // r23 no extra sound15
      else if(!IDLE_VARS.includes(curAnimName))setAnim('idle');
    }
  }
  if(p.onGround&&p.landT===0)p.rolling=false;
  advancePlayerAnim();
  updateFist();
  updateParticles();
  updateInteractions();
  updateCamera(); // recale_ray_pos + DO_SCROLL (R11-14)
}
function objFrameRect(o){
  const g=getDES(level.world,o.des);if(!g||!o.state)return null;
  const a=g.des.anims[o.state.anim];if(!a)return null;
  return a.fr[Math.min(o.frame,a.fr.length-1)]||[0,0,32,32];
}
function angleRayman(dx,dy){ // special.c ANGLE_RAYMAN: 0-511 via scaled atan table approx
  // angletab quantises ratio to 1/64 steps; reproduce quantisation, not raw atan2
  const ax=Math.abs(dx),ay=Math.abs(dy);
  let a;
  if(ax===0&&ay===0)a=0;
  else if(ay>=ax){const r=Math.round(ax/Math.max(1,ay)*64)/64;a=Math.atan(r)/(Math.PI*2)*512;}
  else{const r=Math.round(ay/Math.max(1,ax)*64)/64;a=128-Math.atan(r)/(Math.PI*2)*512;}
  if(dx>=0&&dy>=0)a=256+a;else if(dx<0&&dy>=0)a=256-a;
  else if(dx<0&&dy<0)a=a;else a=512-a; // r25 ANGLE_RAYMAN quadrants RD320 LD192 LU64 RU448 (special.c:815)
  return ((Math.round(a)%512)+512)%512;}
function fistBox(){ // GET_SPRITE_POS(poing,0) approx from fist state/frame
  const fst=stateOf(1,2,5,fist.initSub||1);
  const fake={x:fist.x-40,y:fist.y-40,des:4,eta:2,state:fst,frame:fist.frame||0,flip:fist.flip,offsetBX:40};
  const sp=spritePos(fake,0);
  return sp||{x:fist.x-12,y:fist.y-9,w:24,h:18};}
function updateFist(){
  const p=player;
  if(!fist)return;
  fist.t++;
  {const subMap={1:2,3:4,5:6,8:9,10:11,12:13};
   const fst=stateOf(1,2,5,fist.returning?(subMap[fist.initSub]||2):(fist.initSub||1));
   const spd=fst?Math.max(1,fst.animSpeed&15):1;
   if(spd===1||horloge[spd]===0)fist.frame=(fist.frame||0)+1;} // DO_ANIM horloge phase (spd max(1,..) above)
  if(fist.boumPause>0){ // r11-34 boum one-frame stop, then return
    fist.boumPause--;fist.vx=0;
    if(fist.boumPause===0){fist.returning=true;fist.rspd=1;}
    return;
  }
  if(!fist.returning){
    fist.x+=fist.vx;
    fist.chargeQ8=Math.max(0,fist.chargeQ8-fist.dec); // r11-33 fixed decrement
    fist.charge=fist.chargeQ8/256;
    const centreSolid=blockFlags(blockTypeAt(fist.x,fist.y))&2; // poing centre tile (offset approx)
    if(centreSolid){
      fist.boum=true;fist.boumPause=1;fist.vx=0;fist.frame=7;spawnBoum(fist);finPoingFollow(true);return; // r27R-15 fist_U_turn(1) anim_frame=7
    }
    const wasDecel=fist.decel; // r27-28 charge hitting 0 only U-turns; alter starts next frame (poing.c:210)
    if(fist.chargeQ8<=0)fist.decel=true;
    if(wasDecel){ // r13 F27 alter_fist_speed integer steps, horloge[2] phase
      const mag=Math.abs(fist.vx);
      const dec=mag>10?2:mag>7?1:(horloge[2]!==0?1:0); // r25 poing horloge[2]
      fist.vx=fist.dir*Math.max(0,mag-dec);
      if(fist.vx===0){fist.returning=true;fist.rspd=1;fist.frame=0;} // r27R-15 fist_U_turn(0) RESET_IF_NEW frame0
    }
  }else{
    const rayDiffX=p.x+p.w/2+p.dir*11+(p.climb?p.dir*11:0);
    const ty=p.y+21; // r11-30
    if((fist.x-rayDiffX)*fist.dir<=0){ // r11-34 crossing arrival
      for(const o of objects)if(o._grabbed&&o.alive){o._grabbed=false;o.alive=false;o.spawned=false;finishCling('1up',true);allocateNova(o);bonusTaken.add(levelIdx+':'+o.idx);fixontemp=300;startCling('1up',o);playSound(194);} // r23 fist 1up full collect flow
      fist=null;return;
    }
    // r25 return boum skips wall collision (collision.c:1034)
    let rspd=fist.rspd||1;
    if(rspd<(fist.initSpeed||5))rspd=Math.min(fist.initSpeed||5,rspd+(rspd>10?2:rspd>7?1:(horloge[2]!==0?1:0))) // r25 poing return horloge; // F27 horloge[2]!=0
    fist.rspd=rspd;
    const dx=rayDiffX-fist.x,step=Math.min(rspd,Math.abs(dx));
    fist.x+=-fist.dir*step; // r23 return direction fixed
    const dy=ty-fist.y;
    fist.y+=clamp(dx!==0?dy/Math.abs(dx)*step:dy,-Math.abs(dy),Math.abs(dy)); // y slope formula
    for(const o of objects)if(o._grabbed&&o.alive){o.x=fist.x-o.offsetBX;o.y=fist.y-o.offsetBY;}
  }
  if(fist.boum)return; // r11-35 no collision after boum; decel/return still collide
  for(let oi=objects.length-1;oi>=0;oi--){const o=objects[oi]; // active table reversed (r13 O38)
    if(!o.alive||!o.spawned||!o.active||fist.hit.has(o.idx))continue; // r21 actobj only (collision.c DO_POING_COLLISION)
    // DO_POING_COLLISION does NOT check no_collision (cage/platform are punchable);
    // gate is display_prio!=0, hit_points!=0, eta flags & 8.
    if(!o.state||!(o.state.flags&8)||o.hp===0||displayPrio(o)===0)continue; // r11-35 display_prio gate
    // CHECK_BOX_COLLISION: fist sprite box (~24x18) vs object ZDC box, not a point
    const fb=fistBox();const hitBox=objBox(o,true).find(b=>overlapBox(fb.x,fb.y,fb.w,fb.h,b));
    if(!hitBox)continue;const hitSprite=hitBox.layer;
    fist.hit.add(o.idx);o.hurtByFist=true;fist.boum=true;fist.boumPause=1;fist.vx=0;fist.frame=7;spawnBoum(fist); // r27R-15 boum frame7 // r11-34/36 do_boum
    if(o.type!==142&&o.type!==31)finPoingFollow(true);
    const hpBefore=o.hp;fist._lastHit=o;fist._hpBefore=hpBefore;o.gravity1=0;if(![10,11].includes(o.state?o.state.gravity:0))o.gravity2=0;
    const oc={owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY};
    if(FRUIT_TYPES.has(o.type)){
      // DoFallingObjPoingCollision + make_my_fruit_go_down: sound 44 plum / 139 ying,
      // horizontal accel from fist charge, then main2 falling (plum 2/2, ying-ouye 2/0)
      playSound(YING_TYPES.has(o.type)?139:44,oc);
      // make_my_fruit_go_down: hanging fruit drops straight (no horizontal);
      // already falling & |speed_x|<32: x_accel=(damage[-2 gold])*5+10 fixed-point
      if(o.main===2&&Math.abs(o.vx*16)<32){
        const dmg=[8,10,12].includes(fist.initSub)?fist.damage-2:fist.damage; // poing sub table
        o.vx+=(fist.vx<0?-1:1)*((dmg*5+10)/16);}
      else if(o.main!==2)o.vx=0;
      const wasMain=o.main;setObjState(o,2,YING_TYPES.has(o.type)?0:2);
      if(wasMain!==2){o.vy=0;o.cmdDir=0;o.cmdDirY=0;} // init_obj_in_the_air only on change
      fist.returning=true;
    }
    else if(o.type===58){objHurt(o,fist.damage);o.hitT=10;fist.returning=true;
      if(o.hp>0)setObjState(o,0,10);else defeatObject(o);}
    else if(o.type===1){ // DoPlatformPoingCollision: hit_sprite==sprite (r11o-36)
      if(o.hitSprite===hitSprite&&fist.vx!==0)setObjState(o,o.main,fist.vx>0?25:26);
      fist.returning=true;
    }
    else if(o.type===37){ // DoTarzanPoingCollision (objupdate.c:621): set 0/1 + cmd=GO_LEFT only
      setObjState(o,0,1);o.currentCmd=0;o.cmdDir=-1;o.cmdDirY=0;fist.returning=true; // r27-12 no invented cmdTimer/flip/dir
    }
    else if(o.type===10){ // DoFishPoingCollision + DESACTIVE_FISH_COLLIS (r11o-22)
      objHurt(o,fist.damage);o.hitT=12;fist.returning=true;
      if(o.hp>0){o.vx=0;o.vy=0;setObjState(o,0,1);}
      else setObjState(o,0,3);
      o.cmdDir=o.flip?1:-1;o.currentCmd=o.flip?1:0;
      let cur=objects[o.linkInit];
      for(let n=0;n<2&&cur;n++){if(cur!==o&&cur.y===o.y){cur.y=cam.y+VH;cur.alive=false;cur.spawned=false;cur.active=false;}cur=objects[cur.linkInit];} // r21 DESACTIVE_FISH_COLLIS fixed 2 link steps (poisson.c:107); old while wrapped to self and killed death anim same frame
    }
    else if(o.type===70){ // DoTrumpetPoingCollision: flip toward fist, hurt, label4 / die 0/1
      objHurt(o,fist.damage);o.hitT=12;fist.returning=true;
      if(fist.vx>0){o.flip=false;o.dir=-1;}else if(fist.vx<0){o.flip=true;o.dir=1;} // r27-13 flip by poing speed_x sign (trumpet.c:131), vx=0 unchanged
      if(o.hp===0){setObjState(o,0,1);o.cmdDir=0;o.readCommands=false;o.currentCmd=2;}
      else{o.y-=2;skipToLabel(o,4);}
    }
    else if(o.type===47){fist.returning=true;stoneExplosion(o);}
    else if(o.type===90||o.type===93){ // BonneNote / 93 touchee (r11o-29)
      fist.returning=true;
      if(o.type===90){const b=objects.find(q=>q.type===93&&!q.spawned);
        if(b){b.alive=true;b.spawned=true;b.x=o.x;b.y=o.y;b.t=0;b.iframes=200;
          if(o.vx===0){b.vx=-1;b.vy=-4;b.param=2;b.gravity2=10;}
          else{b.vx=fist.vx<0?-4:4;b.flip=b.vx>0;b.dir=b.flip?1:-1;b.vy=-1;b.param=1;b.gravity2=255;} // BonneNote poing sign
          b.homeX=b.x;b.gravity1=0;b.iframes=200;setObjState(b,2,3);skipToLabel(b,1);}
        o.alive=false;o.spawned=false;
      }else{o.vx+=fist.vx;o.vy=-1;o.gravity2=255;o.param=1;}
    }
    else if(o.type===91){fist.returning=true;explodeNote1(o);}
    else if(o.type===92){fist.returning=true;} // no poing branch for 92 (r11o-29)
    else if(o.type===142&&evts.grap&&player.deadT===0){fist.returning=true;o._grabbed=true;playSound(194,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});} // poing follow_id; collect via ray collision
    else if(o.type===150){ // DO_SKO_HIT by phase/sub (r13 O04)
      fist.returning=true;
      if(!sko||!sko.rubis)skoInit(o);
      if(sko.phase===0&&o.main===0){
        if(o.sub===0){setObjState(o,0,1);skipToLabel(o,2);o.frame=81;sko.frap=0;}
        else if(o.sub===1)o.frame=Math.max(o.frame,81);
        else if(o.sub===2||o.sub===3){setObjState(o,0,4);skipToLabel(o,3);}}
      else if(sko.phase===1&&o.main===0){o.x+=2;sko.hit++;
        if(o.sub===2||o.sub===3)o.cmdTimer=0;}
      // phase2/3: no branch in original
    }
    else if([4,41,44,75,139,149,151,175,230,188,234,248].includes(o.type)){
      fist.returning=true; // DoPoingCollisionDefault: boum only, no hp loss (r13 O40)
    }
    else if(o.hp>0&&o.hp<100&&(o.flags&F.HitRay)){
      fist.returning=true;o.hitT=12;
      if(o.type===12){ // DoChasseurPoingCollision (r11o-25)
        if(o.state&&(o.state.flags&1)){objHurt(o,fist.damage);o.vx=0;if(o.hp>0)o.vy=0; // r25 hunter speed_y=0
          setObjState(o,0,o.hp>0?1:3);o.cmdDir=o.flip?1:-1;o.currentCmd=o.flip?1:0;} // r21 cmd=flip?GO_RIGHT:GO_LEFT (objupdate.c DoChasseurPoingCollision)
      }else if(o.type===0){ // DoBadGuy1PoingCollision (r11o-23)
        objHurt(o,fist.damage);if(fist.vx>0)skipToLabel(o,3);else if(fist.vx<0)skipToLabel(o,2);o.vx=0;o.y-=2; // r21 speed_x==0 no skip (objupdate.c DoBadGuy1PoingCollision)
        const big=o.state&&(o.state.flags&0x40);
        if(o.hp>0){o.vy=-4;setObjState(o,2,big?10:2);playSound(28,oc);}
        else{o.vy=-8;setObjState(o,0,big?6:3);o.dyingT=0;}
      }else if(o.type===9||o.type===165){ // DoBadGuy23PoingCollision
        if(hitSprite===255||(o.state&&(o.state.flags&1))){
          objHurt(o,fist.damage);
          if(o.hp===0){setObjState(o,0,3);skipToLabel(o,2);o.y-=2;o.readCommands=false;o.dyingT=0;}
          else{const pf=fist.flip; // r21 DoBadGuy23PoingCollision (objupdate.c): poing flip/speed thresholds
            if(pf){if(fist.vx>-1)skipToLabel(o,3);else if(fist.vx<-1)skipToLabel(o,2);}
            else{if(fist.vx>1)skipToLabel(o,3);else if(fist.vx<1)skipToLabel(o,2);}
            o.vx=0;o.y-=2;o.vy=-4;setObjState(o,2,2);playSound(28,oc);}}
      }else if(o.type===123){ // blacktoon poing (r11o-26)
        objHurt(o,fist.damage);
        if(o.hp===0){setObjState(o,0,4);o.vy=0;o.flip=!(fist.vx>=0&&(fist.vx!==0||fist.flip));o.dir=o.flip?1:-1;
          const e=objects.find(q=>q.type===130&&!q.active); // r25 eyes !is_active
          if(e){e.alive=true;e.spawned=true;e.active=true;e.frame=0;e._prevSpdX=0;e.x=o.x;e.y=o.y;e.vx=0;e.vy=0;e.cmdPc=-1;e.cmdTimer=0; // r25 eyes frame/cmd reset
            setObjState(e,e.initMain,e.initSub);calcObjDir(e);}
          skipToLabel(o,o.flip?2:3);o.dyingT=0;}
      }else{
        objHurt(o,fist.damage);
        if(o.flags&F.PoingSound)playSound(214,oc);
        if(o.hp===0){const big=o.state&&(o.state.flags&64);
          if(setObjState(o,0,big?6:3)){o.dyingT=0;o.vy=-8;}else defeatObject(o);}
        else{const big=o.state&&(o.state.flags&64);setObjState(o,2,big?10:2);o.vy=-4;playSound(28,oc);}
      }
    }else if(o.type===140){ // DoPTGRAPPINPoingCollision (r11o-38)
      const c=objCenter(o);
      if(evts.grap&&player.deadT===0&&Math.abs((player.y+48)-(o.y+o.offsetBY))<250){
        const dx=player.x+10-c.x,dy=player.y+48-c.y;
        const angle=angleRayman(dx,dy); // ANGLE_RAYMAN angletab (r13 O28)
        const len=Math.hypot(dx,dy);
        player.grapin={x:c.x,y:c.y,obj:o,angle,len:Math.round(len),going:len*len<=4512,pause:0, // r23 anchor follows ring
          link:(angle>256||(angle===256&&player.dir<0))?-1:1};
        player.buttonReleased=1;player.vy=0;player.link=0;player.decalage=0;player.charge=0;player.helicoOn=false;player.helicoT=-1;player.gv1=0; // r25 grapin clears helicoplayer.gv2=0;if(o.main===0&&o.sub===0)skipToLabel(o,0); // SET_RAY_BALANCE gv clear
        if(player.hurtT>0)player.invuln=Math.min(player.invuln,90); // F34 SET_RAY_BALANCE cap
        finPoingFollow(false);fist=null;playSound(0);return; // fin_poing_follow(false)
      }
      fist.returning=true;
    }
    break; // DO_POING_COLLISION stops at first punched object (do_boum)
  }
  if(fist&&fist._lastHit){const o=fist._lastHit;
    if(o.hp===fist._hpBefore&&(o.flags&F.PoingSound)&&![90,92,93].includes(o.type))
      playSound(214,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY}); // r11-35
    fist._lastHit=null;}
  for(const o of objects){ // grabbed follows fist, collected via cling only (r11-37)
    if(o._grabbed&&o.alive&&fist){
      o.x=fist.x-o.offsetBX;o.y=fist.y-o.offsetBY;
    }
  }
}
let gerbes=[]; // pix_gerbe[8] x items[64], screen coords <<6 (special.c)
function updateParticles(){ // do_pix_gerbes (called from updatePlayer, DO_MOTEUR2 approx)
  const hs=hScrollSpeed*64,vs=vScrollSpeed*64;
  for(const g of gerbes){
    let any=false;
    for(const it of g){
      if(it.unk1<128)continue;
      it.x+=it.spdX-hs;it.y+=it.spdY-vs;
      if(it.x>((320+viewExtra)<<6)||it.x<((-viewHalf+4)<<6)||it.y>(200<<6)||it.y<0)it.unk1=0;else any=true; // r25 Bloc_lim bounds + wide view
      it.spdY+=it.yAccel;
    }
    g.active=any;
  }
  gerbes=gerbes.filter(g=>g.active);
  floaters=floaters.filter(f=>--f.t>0);
}
function moveKeys(){return keys.left||keys.right||keys.up||keys.down;}
function spawnPixGerbe(sx,sy){ // start_pix_gerbe(screen_x,screen_y): 64 items
  if(gerbes.length>=8)return; // allocate_gerbe full
  const g=[];
  for(let i=0;i<64;i++){
    let spdY=myRand((i<<2)+128)-256;spdY-=i<<1;
    let spdX=myRand((i<<2)+64)-32;spdX-=i<<1;
    g.push({x:sx<<6,y:sy<<6,spdX,spdY,yAccel:myRand(8)+8,unk1:128});
  }
  g.active=true;gerbes.push(g);
}
function updateInteractions(){
  const p=player;
  for(let oi=objects.length-1;oi>=0;oi--){const o=objects[oi]; // active table reversed
    if(!o.alive||!o.spawned||!o.active||o.type===99||o.type===164||o.dormant)continue; // r23 DO_COLLISIONS iterates actobj only (collision.c:1601): reinit-waiting (active_timer/flag2) objects are invisible and must not hurt/collect
    const doNotCheck=[42,82,124,142,161,164].includes(o.type); // DO_COLLISIONS do_not_check
    if(!o.state||!(o.state.flags&0x20))continue; // r23 eta flags&0x20 all branches (collision.c:1611)
    const raySt=rayState(curAnimName);
    if(raySt&&raySt.main===3&&raySt.sub===32)continue; // r23 dead 3/32 no collision
    if(!doNotCheck){
      if(!(raySt&&(raySt.flags&8)))continue; // r23 ray eta flags&8 (collision.c:1628)
      if(o.flags&F.NoCollision&&![5,21,2,31,95,133,38].includes(o.type))continue;
      if(p.invuln>=0)continue; // r23 iframes==-1 gate (general types)
      if(o.type===170&&(o.frame===0||o.frame>3))continue; // rayon frame gate
      if(o.type===147&&o.hp!==0)continue; // r23 MST_SCROLL hp gate
    }
    const boxes=objBox(o);
    const overlap=boxes.some(b=>zdcOverlap(b)); // r11-2 ray ZDC
    if(!overlap)continue;
    const t=o.type;
    if(t===161&&!o._collected){ // DoWizRaymanCollision (r11o-45)
      o._collected=true;bonusTaken.add(levelIdx+':'+o.idx);fixontemp=300; // take_bonus: no re-farm
      playSound(14,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY,subEtat:o.sub});
      setObjState(o,5,23);tings++;
      if(tings>99){allocateNova(o);lifeBecozWiz=1;tings-=100;startCling('1up',null,true);} // DoWiz: no settle old
      spawnPixGerbe(o.x-cam.x+18,o.y-cam.y+10);} // r25 screen_x+10 with +8 origin
    else if(t===142){finishCling('1up',true); // r23 only own cling settles
      // DoOneUpRaymanCollision (r11o-44); 31 is pool, not pickup
      allocateNova(o);playSound(194,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});
      fixontemp=300;startCling('1up',o);o.alive=false;o.spawned=false;bonusTaken.add(levelIdx+':'+o.idx);}
    else if(t===82){finishCling('pow',true); // r23 only own cling settles
      allocateNova(o);fixontemp=300;startCling('pow',o);
      o.alive=false;playSound(12,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});
      if(p.deadT===0){p.maxHp=4;p.hp=4;}}
    else if(t===95){ // DoPoingPowerupRaymanCollision: current sub 7/14 (r11o-45)
      o.alive=false;const cur=p.poingInitSub||1;
      if(o.sub===7)p.poingInitSub=evts.poing?({1:8,3:10,5:12}[cur]||cur):8;
      else if(o.sub===14)p.poingInitSub=evts.poing?({1:3,3:5,5:5,8:10,10:12,12:12}[cur]||cur):1;
      evts.poing=1;p.fistGold=p.poingInitSub>=8;p.fistSpeed={1:0,3:1,5:2,8:0,10:1,12:2}[p.poingInitSub]||0;
      if(save1)save1.poingInitSub=p.poingInitSub;
      const po=objects.find(q=>q.type===94);if(po)setObjState(po,5,p.poingInitSub);
      allocateNova(o);playSound(11,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});}
    else if(t===2){ // DoPowerupRaymanCollision: heal, NOVA, no cling
      allocateNova(o);p.hp=Math.min(p.maxHp,p.hp+(o.hp||o.initHp||1));o.alive=false;
      playSound(8,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});}
    else if(t===133){playSound(213,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});
      allocateNova(o);o.alive=false;o.spawned=false;p.superHelico=1;evts.super_helico=1;}
    else if(t===42){if(p.onGround&&p.invuln<0&&gele===0&&p.deadT===0){lifeBecozWiz=0;levelComplete();}}
    else if(t===164){/* handled below (door has no collision box use) */}
    else if(t===21){/* trigger in DO_PHOTOGRAPHE_CMD dispatch */}
    else if(t===5){player._wizLatch=true;} // contact latch; TEST_WIZARD in updateObject
    else if(t===124){if(gele===0&&p.hp>=0&&p.deadT===0&&curAnimName!=='rollFall'){ // DoPancarte: !(2/8), hp!=-1, gele0
      stopAllSnd();restoreGameState(save2,false);
      if(lifeBecozWiz){lives=Math.max(0,lives-1);lifeBecozWiz=0;}
      screen='levels';levelSel=levelIdx;startFadeIn();}} // new_world=1; map absent, select is substitute (S30)
    else if(t===38){o.spawned=false;o.alive=false;o.active=false;p.magicSeed=true;evts.magicseed=1;
      playSound(10,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});}
    if(!doNotCheck&&(o.flags&F.HitRay)&&p.invuln<0&&p.deadT===0){
      // default RAY_HIT (incl. 234 lave: hurt, not instant death) (r13 O37/O40)
      hurtPlayer(1,undefined,(o.flags&F.BigKnock)!==0,o.vx,false,o.type);
    }
  }
}
function levelComplete(){ // TEST_SIGNPOST gele=2
  if(screen!=='game'||player.winT>0||gele===2||gele!==0||player.invuln>=0)return;
  finishClingsAll();lifeBecozWiz=0;
  if(fist){allocateNova({x:fist.x,y:fist.y,offsetBX:0,offsetBY:0});finPoingFollow(false);} // DO_NOVA+fin_poing_follow
  fist=null;gele=2;player.vx=0;player.decalage=0;player.invuln=-1;
  setAnim('win');player.animFrame=0;
  stopAllSnd();
  const st=rayState('win');const g=getDES(1,1);const a=st&&g.des.anims[st.anim];
  player.winT=a?a.frames*Math.max(1,st.animSpeed&15):110;player.winFadeT=0; // fade only at EOA (S13)
}

// ---------- camera: recale_ray_pos + DO_SCROLL (moteur.c) ----------
// cam is xmap/ymap; screen_x = x - xmap + 8 (basic.c calc_obj_pos).
let camOld={x:0,y:0},dhspeed=0,dvspeed=0,hScrollSpeed=0,vScrollSpeed=0;
let scrollLocked=false,bossScrollStartX=0,bossScrollEndX=0,bossScrollStartY=0,bossScrollEndY=0;
function resetCameraScroll(){dhspeed=0;dvspeed=0;hScrollSpeed=0;vScrollSpeed=0;scrollLocked=false;}
function updateCamera(){
  if(!level)return;
  camOld.x=cam.x;camOld.y=cam.y;
  const rayX=Math.round(player.x)-70,rayY=Math.round(player.y)-30;
  const screenX=rayX-cam.x+8,screenY=rayY-cam.y;
  const speedX=Math.round(player.vx),speedY=Math.round(player.vy+(player.standingOn?(player.standingOn.vy||0)+(player.standingOn.followY||0):0)); // r23 follow scroll add
  const decalage=player.decalage||0;
  // recale_ray_pos vertical (moteur.c): air branch follows speed_y at
  // screen edges; ground branch eases toward unk_y_1 clamped by
  // max(|speed_y|,3); v_scroll_speed==255 is the look-up state.
  // r13 F31 GET_RAY_ZDC heights: crouch/squash 14, hang 46, else 54
  const zdcH=(player.squash||player.crouchState||player.crawling)?14:player.hang?46:54;
  const unkY1=((zdcH>>1)-78)+114;
  const ymapmax0=Math.max(0,level.h*16-200);
  const camSt=rayState(curAnimName);const inAir=camSt&&camSt.main===2&&!(camSt.sub===15&&player.superHelico>0); // r23 main2 branch
  if(inAir){ // r25 recale air except sub15 super (inAir already)
    // air: edge follow only, no easing (v_scroll_speed cleared per frame)
    vScrollSpeed=0;
    if((cam.y<ymapmax0&&unkY1<screenY-speedY&&speedY>0)||
       (cam.y>0&&-20-16>=screenY&&speedY<0)) // r23 -offset_hy-16, offset_hy=20
      vScrollSpeed=speedY<=16?speedY:0;
  }else if(player.lookUp&&!player.decalage){ // r25 look-up decalage==0
    vScrollSpeed=screenY<unkY1+48?-4:0; // v_scroll_speed=255 look-up
  }else{
    const unkY2=screenY-unkY1;
    vScrollSpeed=unkY2>>2;
    if(Math.abs(vScrollSpeed)>=Math.abs(speedY)){
      const lim=Math.max(Math.abs(speedY),3);
      if(vScrollSpeed>lim)vScrollSpeed=lim;
      else if(vScrollSpeed<-lim)vScrollSpeed=-lim;
      else if(vScrollSpeed===0&&unkY2!==0)vScrollSpeed=unkY2>0?1:-1;
    }
  }
  // recale_ray_pos horizontal (moteur.c, round 12 root-cause fix):
  // branch is chosen by movement direction, not by dead-zone position.
  // Moving right targets (screen_x-unk_x_1)>>2, moving left targets
  // (screen_x-unk_x_2)>>2, idle targets by facing (flip_x = facing
  // right => unk_x_1; r13 F31 idle branch was reversed). dhspeed steps
  // +-1 toward the target and is NOT clamped to
  // +-4 in levels (that clamp is world-map only, dans_la_map_monde);
  // the old clamp capped camera speed at 1px/frame so Rayman outran
  // it and the camera stayed at spawn. h_scroll_speed accumulates
  // dhspeed>>2 plus ray.speed_x while inside the window edge.
  const unkX1=(112-80)-0,unkX2=0-(80-208); // special_ray_mov_win=0
  let target;
  if(decalage>0||speedX>0)target=(screenX-unkX1)>>2;
  else if(decalage<0||speedX<0)target=(screenX-unkX2)>>2;
  else if(player.dir>0)target=(screenX-unkX1)>>2;
  else target=(screenX-unkX2)>>2;
  if(target>dhspeed)dhspeed++;else if(target<dhspeed)dhspeed--;
  hScrollSpeed=dhspeed>>2;
  if((unkX2>screenX&&speedX<0)||(unkX1<screenX&&speedX>0))
    hScrollSpeed+=speedX;
  if(autoAxisX)hScrollSpeed=0; // r27F D27 recale axis skipped when scroll_x!=-1
  if(autoAxisY)vScrollSpeed=0;
  // DO_SCROLL clamps (single application of recale + auto-scroll speeds)
  const xmapmax=level.w*16-320,ymapmax=level.h*16-200,inset=blocLimInset(); // r27F D19
  const totX=hScrollSpeed+scrollSpeedX,totY=vScrollSpeed+scrollSpeedY;
  if(scrollLocked){ // r27F D32 demo has no saxo/pmama boss object and skops is level10 (lock is level11 only): no lock trigger in demo, marked unresolved
    cam.x=clamp(cam.x+totX,bossScrollStartX,bossScrollEndX);
    cam.y=clamp(cam.y+totY,bossScrollStartY,bossScrollEndY);
  }else{
    const nx=clamp(cam.x+totX,4+inset,Math.max(4+inset,xmapmax+8-inset)),ny=clamp(cam.y+totY,0,Math.max(0,ymapmax));
    if(nx!==cam.x+totX)dhspeed=0; // r23 DO_SCROLL clamp clears dhspeed (moteur.c:133)
    if(ny!==cam.y+totY)dvspeed=0;
    cam.x=nx;cam.y=ny;
  }
}
// ---------- bande parallax (screen.c / load.c) ----------
// Def_Bande index 3000*(world-1)+300*fond+i, Tab_NbBande/Type_Scroll,
// Def_Sprite index 200*(world-1)+20*fond+i (data.c/screen.c verbatim).
// bands: [length,camera_divisor,drift_step_16,scroll_mode]
const BANDE={ // R16 1_6 band0 length0 = front-sprite band; strips 64+192+64=320
 '1_0':{type:0,bands:[[288,2,0,0]],sprites:[]},
 '1_6':{type:1,bands:[[0,2,0,0],[64,2,0,0],[192,4,0,0],[64,2,0,0]],sprites:[[64,0,1],[64,120,1],[192,0,3],[192,120,3],[0,0,0],[0,153,0],[296,0,0],[296,53,0],[296,141,0]]},
 '1_2':{type:1,bands:[[320,2,0,0]],sprites:[]},
 '2_1':{type:0,bands:[[288,2,0,0]],sprites:[]},
 '3_5':{type:1,bands:[[12,6,0,0],[20,4,0,0],[64,2,0,0],[20,4,0,0],[56,6,0,0],[20,4,0,0],[64,2,0,0],[20,4,0,0],[28,6,0,0],[16,8,0,0]],sprites:[]},
 '3_2':{type:1,bands:[[320,2,0,0]],sprites:[]},
 '4_1':{type:0,bands:[[288,2,0,0]],sprites:[]},
 '4_7':{type:0,bands:[[183,4,4,4],[5,8,0,0],[21,6,0,0],[78,4,0,0],[1,2,0,0]],sprites:[[0,147,1],[64,173,1],[128,132,1],[192,112,1],[256,114,1],[320,127,1],[0,222,4],[64,236,4],[128,219,4],[192,227,4],[256,233,4],[320,231,4]]},
 '5_1':{type:0,bands:[[288,2,0,0]],sprites:[]},
};
let driftPhase16=[],heatPhase=0;
function resetBande(){driftPhase16=[];heatPhase=0;}
function bandeDef(){
  if(!level)return null;
  // load.c: ScrollDiffOn ? background_image_scrolling : background_image_static,
  // both go through Init_Bande parallax (fond table complete for demo levels)
  if(settings.scrollDiff)return BANDE[level.world+'_'+level.scroll_fond]||null;
  return BANDE[level.world+'_'+level.fond]||null;
}
function driftStep(def){ // CalCul_Deplacement_Bande drift advance (draw stage, once/frame)
  if(!def)return;
  const vig=D.vignettes[level.vig];if(!vig)return;
  const extent=def.type===1?vig.h:vig.w;
  def.bands.forEach((band,i)=>{
    const step=band[2],mode=band[3];
    if(driftPhase16[i]===undefined)driftPhase16[i]=0;
    if(band[0]===0)return;
    if(mode===1||mode===4)driftPhase16[i]=(driftPhase16[i]+step)%(16*extent);
    else if(mode===2||mode===5){
      if(driftPhase16[i]<step)driftPhase16[i]+=16*extent;
      driftPhase16[i]-=step;
    }
  });
}
function bandeOffsets(def){
  const heat=level&&level.world===5&&level.file==='RAY10.LEV';
  const vig=D.vignettes[level.vig];if(!vig)return null;
  if(heat){ // Init_Effet_Chaleur: NbBande=height rows, divisor2 mode0; Do_Effet_Chaleur adds heat
    const table=[0,0,0,1,3,5,7,9,10,10,10,9,7,5,3,1]; // heat_wave_offsets
    const height=vig.h,extent=vig.w;
    const camOff=((Math.floor((cam.x+extent*2)/2)%extent)+extent)%extent;
    const rows=new Array(height).fill(camOff);
    const parallaxY=Math.min(cam.y>>2,height-201);
    const lava=objects.find(o=>o.type===234);
    const lavaY=lava?lava.y:level.h*16; // Get_PosLave_Y=PosLave_Y (lava y, skoInit 452, sinks)
    const first=lavaY-cam.y+parallaxY-20;
    let phase=heatPhase,falloff=90;
    const end=Math.min(height,first+90);
    for(let i=first;i<end;i++){
      falloff=Math.max(falloff-1,16); // decreases first: downward amplitude grows
      if(i>0){
        const off=Math.floor((table[phase]<<4)/falloff);
        rows[i]=((camOff+extent+off)%extent+extent)%extent;
      }
      phase=(phase+1)&15; // phase/falloff advance even for i<=0
    }
    return{type:0,rows,heat:true,extent};
  }
  if(!def)return null;
  const extent=def.type===1?vig.h:vig.w; // type0 extent=plan_width/2=vig.w (plan0 duplicated)
  const camera=def.type===1?cam.y:cam.x;
  const offsets=def.bands.map((band,i)=>{
    const[len,div,step,mode]=band;
    if(len===0)return ((2*camera)%extent+extent)%extent;
    const camOff=((Math.floor((camera+extent*div)/div)%extent)+extent)%extent;
    const drift=Math.floor((driftPhase16[i]||0)/16);
    if(mode===4||mode===5)return ((camOff+drift)%extent+extent)%extent; // combined, separately rounded
    if(mode===1||mode===2)return ((drift%extent)+extent)%extent;
    return camOff; // mode0 pure camera
  });
  return{type:def.type,bands:def.bands,offsets,extent};
}
function v68For(def){
  const vig=D.vignettes[level.vig];if(!vig)return 0;
  const height=vig.h,mapPx=level.h*16;
  let div;
  if(height<=200)div=2;
  else{
    div=Math.floor((mapPx-200)/(height-200));
    div=div!==0?div+1:2;
  }
  const add=height-200-Math.floor((mapPx-200)/div)-1;
  let v68;
  if(def&&def.type===2)v68=height-200;
  else v68=Math.floor(cam.y/div)+add;
  const upper=200-200+(height-200);
  if(v68>upper)v68=height-200;
  return Math.max(0,v68);
}
// ---------- rain / snow (neige.c) ----------
// Unprojected coordinates, projection centre (160,170), depth=(band<<5)-64.
let flocons=null,weatherWind=0,weatherWindY=0;
const FLOC_TOT=[20,30,50,60,70,80,96,106];
const FLOC_NB=[10,15,25,30,35,40,43,53]; // add_256_flocs (251)
function projOf(depth){return Math.floor(0x10000/(depth+0x100));}
function getProj(depth,v,center){return center+Math.trunc(projOf(depth)*(v-center)/256);}
function invProj(depth,v,center){return center+Math.trunc(((v-center)<<8)/projOf(depth));}
function initWeather(){ // init_flocons + SNSEQ11 (VENT_X=-8,VENT_Y=8,add_256_flocs)
  flocons=null;weatherWind=0;weatherWindY=0;
  if(!level||!(level.world===1&&level.file==='RAY9.LEV'))return;
  weatherWind=-8;weatherWindY=8;
  flocons=[];
  FLOC_TOT.forEach((tot,band)=>{
    const depth=(band<<5)-64;
    for(let i=0;i<tot;i++){
      let x,y,guard=0;
      do{ // rejection sample to screen interior 1..319 / 1..199
        x=myRand(700);y=myRand(400)-150;
      }while((getProj(depth,x,160)<1||getProj(depth,x,160)>319||
              getProj(depth,y,170)<1||getProj(depth,y,170)>199)&&++guard<10000);
      flocons.push({band,depth,x,y,active:i<FLOC_NB[band]});
    }
  });
}
function doFirstFlocons(){ // r27R-17 neige.c:3 DoFirstFlocons 100x preroll
  if(!flocons||finContinue)return; // MapAvecPluieOuNeige && save1 entry (save_obj_id=-1) && !fin_continue
  for(let i=0;i<100;i++){
    const r1=myRand(i),r2=myRand(r1);
    updateWeather({x:camOld.x-r1,y:camOld.y-r2}); // do_flocons(xmap+r1,ymap+r2,xmap_old,ymap_old)
    // DO_SNOW_SEQUENCE SNSEQ11: first step case10 VENT(-8,8)+add_256_flocs (already set), then case0
    horlogePhase++;for(let j=0;j<25;j++)horloge[j]=j?(horloge[j]+1)%j:0; // horloges(0) r27F D31
    camOld.x=cam.x;camOld.y=cam.y;
  }
}
function updateWeather(oldCam){ // do_flocons(xmap,ymap,xmap_old,ymap_old)
  if(!flocons)return;
  const oc=oldCam||camOld;
  const ventY=weatherWindY+4;
  let dx=(oc.x-cam.x)+Math.trunc(weatherWind/4);
  let dy=(oc.y-cam.y)+Math.trunc(ventY/4);
  const remX=weatherWind-Math.trunc(weatherWind/4)*4;
  const remY=ventY-Math.trunc(ventY/4)*4;
  const comp=(rem,vent)=>{
    if(Math.abs(rem)===1&&horloge[4]===0)return Math.sign(vent);
    if(Math.abs(rem)===2&&horloge[2]===0)return Math.sign(vent);
    if(Math.abs(rem)===3&&horloge[4]<3)return Math.sign(vent);
    return 0;};
  dx+=comp(remX,weatherWind);dy+=comp(remY,ventY);
  for(const f of flocons){
    if(!f.active)continue;
    f.x+=dx;f.y+=dy;
    const x0=invProj(f.depth,-viewHalf,160),x320=invProj(f.depth,320+viewHalf,160);
    const y0=invProj(f.depth,0,170),y200=invProj(f.depth,200,170);
    if(f.x>x320)f.x=x0;else if(f.x<x0)f.x=x320;
    if(f.y>y200)f.y=y0;else if(f.y<y0)f.y=y200;
  }
}
function drawFlocons(behind){
  if(!flocons)return;
  const stamps={ // lowlevel.c draw_pluie*_Normal verbatim
    4:[[0,0,3]],
    5:[[1,0,4],[0,1,5]],
    6:[[1,0,4],[2,0,2],[0,1,5],[1,1,3],[2,1,2],[0,2,3],[1,2,6]],
    7:[[2,0,3],[3,0,2],[1,1,3],[2,1,2],[3,1,4],[0,2,5],[1,2,4],[2,2,3],[0,3,4],[1,3,6]],
  };
  const stampSize={4:1,5:2,6:3,7:4};
  const bandStamp=[7,7,7,6,5,5,4,4]; // before 0..2 pluie7; behind 3..7 pluie6,5,5,4,4
  for(const f of flocons){
    if(!f.active)continue;
    if(behind?f.band<3:f.band>=3)continue;
    const proj=projOf(f.depth);
    const sx=viewHalf+(160-((proj*160)>>8))+((f.x*proj)>>8);
    const sy=(170-((proj*170)>>8))+((f.y*proj)>>8);
    const sz=stampSize[bandStamp[f.band]];
    // flocon_clipping(0,194,4,316), stamp upper-left test + fits screen
    if(sx<4||sx>viewW-4||sy<0||sy>194||sx+sz>viewW||sy+sz>200)continue;
    for(const[ox,oy,ci]of stamps[bandStamp[f.band]]){
      const c=palette[ci];if(!c)continue;
      ctx.fillStyle='rgb('+c[0]+','+c[1]+','+c[2]+')';
      ctx.fillRect(sx+ox,sy+oy,1,1);
    }
  }
}
// ---------- luciole / firefly (luciole.c, CAVE RAY4) ----------
let luc=null;
function isFireflyLevel(){return level&&level.world===5&&level.file==='RAY4.LEV';}
function initLuciole(){ // INIT_LUCIOLE
  luc=null;if(!isFireflyLevel())return;
  const wx=player.x+10,wy=player.y+32; // ray.x+offset_bx, ray.y+offset_hy-16 (approx offset_hy)
  luc={mainX:wx,mainY:wy,x:wx-cam.x+8,y:wy-cam.y,oldX:wx-cam.x+8,oldY:wy-cam.y,
    vx:0,vy:0,rayX:[wx,wx,wx,wx],rayY:[wy,wy,wy,wy],n:0,radius:0,rotation:0,coeff:5};
}
function updateLuciole(){ // DO_LUCIOLE (DO_MOTEUR, gele0)
  if(!luc)return;
  const follow=player.deadT===0;
  if(follow){
    if(luc.radius<54&&nbFade===0){
      luc.radius=Math.floor(54*(512-Math.round(512*Math.cos(luc.rotation/512*Math.PI*2)))/512);
      if(luc.rotation<128)luc.rotation+=2;
    }else if(horloge[2]!==0)luc.radius--;else luc.radius++;
    const tx=luc.rayX[luc.n],ty=luc.rayY[luc.n]; // 4-frame delayed target
    if(fist){luc.rayX[luc.n]=fist.x;luc.rayY[luc.n]=fist.y;}
    else{
      const st=rayState(curAnimName);
      const sp=st?spritePos({x:player.x-70,y:player.y-30,des:1,eta:0,state:st,
        frame:player.animFrame,flip:player.dir>0,offsetBX:80},2):null;
      if(sp){luc.rayX[luc.n]=sp.x+(sp.w>1?1:0);luc.rayY[luc.n]=sp.y+(sp.h>1?1:0);}
      else{luc.rayX[luc.n]=player.x+10;luc.rayY[luc.n]=player.y+44;}
    }
    luc.n=(luc.n+1)&3;
    luc.vx=clamp(luc.vx+Math.sign(tx-luc.mainX-luc.vx),-8,8);
    luc.vy=clamp(luc.vy+Math.sign(ty-luc.mainY-luc.vy),-8,8);
  }else{
    if(luc.radius>=54){luc.rotation=myRand(512);luc.radius-=2;}
    luc.vx=Math.floor(luc.coeff*Math.round(512*Math.cos(luc.rotation/512*Math.PI*2))/512);
    luc.vy=Math.floor(luc.coeff*Math.round(512*Math.sin(luc.rotation/512*Math.PI*2))/512);
    if(horloge[2]!==0)luc.radius=Math.max(0,luc.radius-1);
    luc.rotation+=myRand(54);
    if(luc.rotation>512){luc.rotation=0;luc.coeff=Math.min(10,luc.coeff+1);}
  }
  luc.mainX+=luc.vx;luc.mainY+=luc.vy;
  luc.x=luc.mainX-cam.x+8;luc.y=luc.mainY-cam.y;
}
function drawLuciole(){ // r27R-8 Display_and_free_luciole + aff_luciole/plot2line annulus (luciole.c:63)
  if(!luc)return;
  const cx=Math.round(luc.x)+viewHalf,cy=Math.round(luc.y);
  const addLuClip=Math.max(Math.abs(luc.oldX-luc.x),Math.abs(luc.oldY-luc.y))+6; // ADDLUCLIP
  luc.oldX=luc.x;luc.oldY=luc.y;
  let radius=Math.max(0,luc.radius-4);
  ctx.fillStyle='#000';
  const plot2line=(innerX,yOff)=>{ // plot2line: black between inner circle and outer radius+ADDLUCLIP
    const outer=luc.radius+addLuClip; // outer_radius=rayon_luciole+ADDLUCLIP (global, not radius-4)
    const leftOuter=Math.max(cx-outer,0),leftInner=Math.min(cx-innerX,viewW);
    const rightInner=Math.max(cx+innerX,0),rightOuter=Math.min(cx+outer,viewW);
    for(const y of[cy-yOff,cy+yOff]){
      if(y<0||y>=VH)continue;
      if(leftInner>leftOuter)ctx.fillRect(leftOuter,y,leftInner-leftOuter,1);
      if(rightOuter>rightInner)ctx.fillRect(rightInner,y,rightOuter-rightInner,1);
    }};
  let yOff=radius;
  for(let i=0;i<=addLuClip;i++){plot2line(0,yOff);yOff++;}
  if(radius>=0){ // integer circle (aff_luciole)
    let xOff=0,error=0,errorStep=1,errorCorrection=radius*2-1,r=radius;
    while(xOff<=r){
      plot2line(xOff,r);plot2line(r,xOff);
      xOff++;error+=errorStep;errorStep+=2;
      if(r<=error){r--;error-=errorCorrection;errorCorrection-=2;}
    }
  }
}
// ---------- rendering ----------
let nbTramesEcrase=200; // NbTramesEcrase
function updateRayScale(){ // r27R-4 moteur.c:2860 tiny/squashed scale (zoom_mode=0)
  if(!evts.tiny)return;
  if(evts.squashed&&(player.invuln===-1||(player.scale&~0x100))){
    const main=(RAY_STATES2[curAnimName]||[0])[0];
    if(main!==5){
      if(nbTramesEcrase!==0)nbTramesEcrase--;
      else player.scale=Math.max(0,(player.scale===undefined?256:player.scale)-5);
    }
  }else{player.scale=256;nbTramesEcrase=200;}
}
function drawPlayer(){
  const p=player;
  if(p._photoFreeze)return; // r27R-10 DO_PHOTOGRAPHE_CMD ray.is_active=0: no Ray, no fist (affiche.c prio3 gate)
  if(p.invuln>0&&gele===0&&!(p.squash&&p.invuln>90)&&(p.invuln%2===1)&&p.deadT===0)return; // r23 iframes odd frame hidden
  const[main,sub]=RAY_STATES2[curAnimName]||RAY_STATES2.idle;
  const st=stateOf(1,0,main,sub);if(!st)return;
  // object box origin: anchor (80,78) = feet centre of the collision box
  const objX=Math.round(p.x+p.w/2-80)-cam.x+8+viewHalf,objY=Math.round(p.y+p.h-78)-cam.y; // screen_x +8
  drawAnimBox(ctx,1,1,(curAnimName==='surf'&&p._surfRev)?80:st.anim,p.animFrame,objX,objY,80, // r25 surf anim80
    palette,'lv'+levelIdx+'p'+palIdx,p.dir>0,evts.tiny?{scale:p.scale===undefined?256:p.scale,projCenter:[objX+80+(p.dir>0?-8:0),objY+78]}:{scale:0}); // r27R-4 proj center flip -8
  if(fist){
    const subMap={1:2,3:4,5:6,8:9,10:11,12:13};
    const fst=stateOf(1,2,5,fist.returning?(subMap[fist.initSub]||2):(fist.initSub||1)); // 31 fist_U_turn
    const fdes=getDES(1,4);const fframes=fdes.des.anims[fst.anim].frames;
    drawAnimBox(ctx,level.world,4,fst.anim,(fist.frame||0)%fframes,
      Math.round(fist.x-60)-cam.x+8+viewHalf,Math.round(fist.y-40)-cam.y,60,palette,'lv'+levelIdx+'p'+palIdx,fist.dir>0); // r11-30/38
  }
  // no charge bar in original; charge shown by fist animation
}
function drawWrappedBgRow(vig,srcY,destY,h,off){
  let srcX=((off-viewHalf)%vig.w+vig.w)%vig.w,destX=0;
  while(destX<viewW){
    const w=Math.min(viewW-destX,vig.w-srcX);
    ctx.drawImage(vig.cv,srcX,srcY,w,h,destX,destY,w,h);
    destX+=w;srcX=0;
  }
}
function drawVigExtended(vig){
  if(!vig)return;
  // mirror alternate copies so menu vignettes extend seamlessly
  const n0=-Math.ceil(viewHalf/vig.w),n1=Math.ceil((viewW-viewHalf)/vig.w);
  for(let n=n0;n<n1;n++){
    const x=viewHalf+n*vig.w;
    if(n%2===0)ctx.drawImage(vig.cv,x,0);
    else{ctx.save();ctx.translate(x+vig.w,0);ctx.scale(-1,1);
      ctx.drawImage(vig.cv,0,0);ctx.restore();}
  }
}
function drawBackground(){
  ctx.fillStyle='#000';ctx.fillRect(0,0,viewW,VH);
  if(!settings.background)return; // BackgroundOn off: black (pcmain.c)
  const vig=vigCanvas(level.vig,palette,'lv'+levelIdx+'p'+palIdx);
  if(!vig)return;
  const def=bandeDef();
  const info=bandeOffsets(def);
  if(!info){drawVigExtended(vig);return;}
  const v68=v68For(def);
  if(info.heat){ // per-row bande, screen row r = source row r+v68, x wrap extent
    for(let y=0;y<VH;y++){
      const srcY=y+v68;if(srcY>=vig.h)continue;
      drawWrappedBgRow(vig,srcY,y,1,info.rows[srcY]||0);
    }
    return;
  }
  if(info.type===1){ // vertical bands (columns)
    // R20 (reference comparison): the 320-wide bande composition
    // (strips 64/192/64 + scroll-sprite patches at x64/192 back,
    // x0/296 front; screen.c Display_Back_Screen/
    // Display_Sprite_On_Front, Def_Sprite index120) is a fixed screen
    // composition. Mirroring it into the widescreen extension
    // duplicated framing rings/leaves; anchoring/scaling sprites
    // alone detached their rectangular patches from the background.
    // Map the whole composition (background + patches, see
    // drawScrollSprites) proportionally across viewW; foreground
    // tiles/objects still show the extended scene. At viewW=320
    // this is exactly the original composition.
    const offsets=[];let acc0=0;
    def.bands.forEach(b=>{offsets.push(acc0);acc0+=b[0];});
    for(let destX=0;destX<viewW;destX++){
      const m=Math.min(VW-1,Math.floor(destX*VW/viewW));
      let bi=0;
      while(bi<def.bands.length-1&&m>=offsets[bi]+def.bands[bi][0])bi++;
      const off=info.offsets[bi];
      for(let y=-off;y<VH;y+=vig.h)
        ctx.drawImage(vig.cv,m,0,1,vig.h,destX,y,1,vig.h);
    }
  }else{ // type0: dest row = bande offset-v68 (Display_Back_Screen), clip h1..h2
    let offset=0;
    def.bands.forEach((band,bi)=>{
      const len=band[0],off=info.offsets[bi];
      const v34=offset-v68,v36=len+v34;
      const copyY1=Math.max(0,v34),copyY2=Math.min(VH,v36);
      if(copyY1<copyY2&&len!==0){
        const srcY=copyY1-v34+offset; // = copyY1+v68
        drawWrappedBgRow(vig,srcY,copyY1,copyY2-copyY1,off);
      }
      offset+=len;
    });
  }
}
function drawScrollSprites(front){
  if(!settings.background&&!front)return; // r23 BackgroundOn off keeps front sprites
  const def=bandeDef();
  if(!def||!def.sprites||level.scroll_sprites<0)return;
  const vig=D.vignettes[level.vig];if(!vig)return;
  const info=bandeOffsets(def);if(!info||info.heat)return;
  const v68=v68For(def);
  def.sprites.forEach(([sx,sy,band],i)=>{
    const b=def.bands[band];
    const isFront=!b||b[0]===0; // Display_Sprite_On_Front: length0 bands only
    if(front!==isFront)return;
    const off=b?info.offsets[band]:0;
    const palId='lv'+levelIdx+'p'+palIdx;
    if(def.type===1){
      // R20: patches scale with the widened bande composition so
      // their rectangular boxes stay aligned with the background.
      let y=sy-off;
      if(y>200)y-=vig.h;
      const copies=[y];if(y+vig.h<200)copies.push(y+vig.h);
      const scaleX=viewW/VW;
      for(const yy of copies)
        drawSpriteRaw(ctx,level.world,level.scroll_sprites,i+1,sx*scaleX,yy,palette,palId,{mode:'diff',scaleX});
    }else{
      let x=sx-off;
      if(x>320)x-=vig.w;
      const y=isFront?2*(level.h*16-200-cam.y)+200-64:sy-v68;
      for(let xx=x+viewHalf-vig.w;xx<viewW;xx+=vig.w)
        if(xx>-vig.w)drawSpriteRaw(ctx,level.world,level.scroll_sprites,i+1,xx,y,palette,palId,{mode:'diff'});
    }
  });
}
// display_prio by type (objinit.c Prio); drawn 7..1, Rayman after prio 3
const PRIO0=new Set([30,98,204,213,236,238,245,141,158,164,181,199]);
const PRIO1=new Set([149,157,197]);
const PRIO2=new Set([11,19,21,41,45,48,57,78,79,83,90,91,92,93,94,102,110,121,135,143,146,150,161,168,170,220,221,224,234,248,123]);
const PRIO3=new Set([28,44,46,58,59,66,72,73,74,77,86,97,119,133,138,154,155,180,183,187,190,198,200,201,203,211,239,249]);
const PRIO5=new Set([7,20,96,109,111,112,246,251]);
const PRIO6=new Set([2,31,55,82,95,137,142,148,173]);
const PRIO7=new Set([4,42,88,252]);
function computeDisplayPrio(o){ // r27R-1 objinit.c:3 Prio(obj), evaluated at obj_init/reinit only
  const t=o.type;
  if(PRIO0.has(t))return 0; if(PRIO1.has(t))return 1; if(PRIO2.has(t))return 2;
  if(PRIO3.has(t))return 3; if(PRIO5.has(t))return 5; if(PRIO6.has(t))return 6;
  if(PRIO7.has(t))return 7;
  if(t===147)return (o.initHp!==undefined?o.initHp:o.hp)===0?2:0; // init hit_points, not current hp
  if(t===123)return (level&&level.world===1&&level.file==='RAY14.LEV')?2:2; // PC: world1 level14 ->3 (not in demo)
  return 4; // incl type99 RAY_POS default prio4 (main0 not spawned, not a prio rule)
}
function displayPrio(o){ // stored display_prio; never recomputed from hp/main per frame
  return o.displayPrio!==undefined?o.displayPrio:computeDisplayPrio(o);
}
let grpStars=null; // grp_stars[30] {timer,length,dist,sprite_table_index}
function bresenham(func,originX,originY,destX,destY,param6,percent){ // r27R-6 basic.c:1371 Bresenham verbatim structure
  let sp10=originX,sp14=originY,sp12=destX,sp16=destY;
  let varS01=0,varS5=destX-originX,varS4=destY-originY;
  const sp20=param6;let tempS61=percent;
  let varS3=varS5===0?0:(Math.abs(Math.trunc(varS4/varS5))<1?1:0);
  const swapX=()=>{const t=sp10;sp10=sp12;sp12=t;},swapY=()=>{const t=sp14;sp14=sp16;sp16=t;};
  if(varS3===1){
    if(varS5<0){varS01=1;swapX();swapY();varS5=-varS5;varS4=-varS4;}
    else if(varS5===0&&varS4<0){varS01=1;swapY();varS4=-varS4;}
    let varS71=varS4<=0?-1:1; // var_s4>>31 sign (0 -> 0 in C; varS4==0 gives -1 here, unused when flat? kept approx)
    if(varS4===0)varS71=0;
    varS4=Math.abs(varS4);
    let varS21=varS4*2-varS5;const tempA3=varS4-varS5;
    if(varS01!==0){
      let varS02=sp12;tempS61=varS02+(((sp10-varS02)*tempS61)>>7);varS02++;
      let varS11=sp16;varS71=-varS71;
      while(varS02>=tempS61){varS3++;
        if(varS21>0){varS11+=varS71;varS21+=tempA3*2;}else varS21+=varS4*2;
        if(sp20<varS3){func(varS02,varS11);varS3=0;}
        varS02--;}
    }else{
      let varS02=sp10;tempS61=varS02+(((sp12-varS02)*tempS61)>>7);varS02++;
      let varS11=sp14;
      while(varS02<=tempS61){varS3++;
        if(varS21>0){varS11+=varS71;varS21+=tempA3*2;}else varS21+=varS4*2;
        if(sp20<varS3){func(varS02,varS11);varS3=0;}
        varS02++;}
    }
  }else{
    if(varS4<0){varS01=1;swapX();swapY();varS5=-varS5;varS4=-varS4;}
    else if(varS4===0&&varS5<0){varS01=1;swapX();varS5=-varS5;}
    let varS71=varS5<=0?-1:1;if(varS5===0)varS71=0;
    varS5=Math.abs(varS5);
    let varS21=varS5*2-varS4;const tempA0=varS5-varS4;
    if(varS01!==0){
      let varS02=sp16;tempS61=varS02+(((sp14-varS02)*tempS61)>>7);varS02++;
      let varS11=sp12;varS71=-varS71;
      while(varS02>=tempS61){varS3++;
        if(varS21>0){varS11+=varS71;varS21+=tempA0*2;}else varS21+=varS5*2;
        if(sp20<varS3){func(varS11,varS02);varS3=0;}
        varS02--;}
    }else{
      let varS02=sp14;tempS61=varS02+(((sp16-varS02)*tempS61)>>7);varS02++;
      let varS11=sp10;
      while(varS02<=tempS61){varS3++;
        if(varS21>0){varS11+=varS71;varS21+=tempA0*2;}else varS21+=varS5*2;
        if(sp20<varS3){func(varS11,varS02);varS3=0;}
        varS02++;}
    }
  }
}
function drawGrpStars(){ // display_grp_stars (affiche.c:1002)
  if(!player.grapin||player.deadT>0)return;
  const mutate=drawGrpStars._tick!==tick;drawGrpStars._tick=tick; // r25 grp-star mutate once per logic frame
  if(!grpStars)grpStars=Array.from({length:30},()=>({timer:0,length:0,dist:0,idx:0}));
  const st=rayState(curAnimName);
  const sp=st?spritePos({x:player.x-70,y:player.y-30,des:1,eta:0,state:st,
    frame:player.animFrame,flip:player.dir>0,offsetBX:80},1):null;
  const ox=sp?sp.x+(sp.w>>1):player.x+10, oy=sp?sp.y+(sp.h>>1)-6:player.y+18;
  const go=player.grapin.obj; // r27R-7 target grapped offset_bx / offset_hy (display only, physics anchor unchanged)
  const dx=go?go.x+go.offsetBX:player.grapin.x, dy=go?go.y+go.offsetHY:player.grapin.y;
  const sprTab=[21,22,23,24,21,25,22,21];
  let currentStar=0;
  bresenham((inX,inY)=>{ // display_etoile
    const star=grpStars[Math.min(currentStar,29)];
    if(mutate){star.timer++;if(star.timer>star.length){const r=myRand(7);
      star.timer=0;star.length=myRand(5);star.dist=r;star.idx=r;}}
    const drawX=star.dist+(inX-cam.x)-8+viewHalf,drawY=star.dist+(inY-cam.y);
    if(drawX>0&&drawX<viewW&&drawY>0&&drawY<200)
      drawSpriteRaw(ctx,level.world,4,sprTab[star.idx],drawX,drawY,palette,'lv'+levelIdx+'p'+palIdx,{});
    if(currentStar<30)currentStar++;
  },Math.round(ox),Math.round(oy),Math.round(dx),Math.round(dy),5,128);
}
function drawPixGerbes(){ // display_pix_gerbes: after objects, 1px, colour by speed_y
  for(const g of gerbes)for(const it of g){
    if(it.unk1<=127||it.y<=0)continue;
    const spdY=it.spdY&0xff;
    const ci=spdY>127?88:(it.unk1&127)+((spdY>>5)+4);
    const c=palette[ci];if(!c)continue;
    ctx.fillStyle='rgb('+c[0]+','+c[1]+','+c[2]+')';
    ctx.fillRect((it.x>>6)+viewHalf,it.y>>6,1,1);
  }
}
function drawBossBar(bossObj){ // r27R-2/3 affiche.c:199 display_bar_boss, called at prio1 stage per boss-flag actobj
  const b=bossObj||boss;
  // only scrollLocked && hp!=0; DOS 29-cell bar sprites are under
  // FIX_BOSS_HEALTH_BAR_DRAWING_BUG macro (no evidence demo enables it): portrait only.
  // Demo skops is level10: scrollLocked set only level11 (skops.c), so no portrait in demo.
  if(!b||!b.alive||b.hp===0||!scrollLocked)return;
  const portraitId={50:44,227:44,46:108,198:108,98:110,213:110,187:113,150:109,
    218:112,223:112,212:112,74:111,180:111}[b.type]; // Moskito/BB1/SpaceMama/MamaPirate/Skops/hybrid-dark/Saxo
  if(portraitId===undefined)return; // sprite=0 in original switch: nothing drawn
  const idx=spriteOfRef(1,4,portraitId);
  if(idx>0)drawSpriteRaw(ctx,1,4,idx,4,170,palette,'lv'+levelIdx+'p'+palIdx,{flipped:true});
}
function drawLevel(){
  const _inset=blocLimInset(); // r27F D19 SizeScreen clipping (derived inset)
  if(_inset>0){ctx.save();ctx.beginPath();ctx.rect(_inset,_inset/2,viewW-2*_inset,VH-_inset);ctx.clip();
    drawLevelInner();ctx.restore();return;}
  drawLevelInner();}
function drawLevelInner(){
  // pcmain.c order: bande+back sprites, flocons behind, tiles, grp_stars,
  // objects (boss portrait at prio1 stage, Rayman after prio3), pix_gerbes,
  // front sprites, flocons before, luciole, borders, HUD.
  // Bloc_lim left 4px black border NOT applied: full-width adaptation (R14, user no-frame).
  if(luc){ // r27R-9 CLEAR_FIXE_LUCIOLE before background (pcmain.c:98); HUD sprites still last
    ctx.fillStyle='#000';ctx.fillRect(13,0,77,35);ctx.fillRect(241+viewExtra,4,68,23);}
  drawBackground(); // bande remains visible outside luciole square (partial: original clips bande too)
  drawScrollSprites(false);
  drawFlocons(true);
  if(luc){ctx.save();ctx.beginPath(); // r27R-8 Bloc_lim square sprite/tile clipping (set_luciole)
    ctx.rect(Math.round(luc.x)+viewHalf-luc.radius,Math.round(luc.y)-luc.radius,luc.radius*2,luc.radius*2);ctx.clip();}
  const atlas=tileAtlas(level,palIdx,palette);
  const bx0=Math.floor((cam.x-8-viewHalf)/16),bx1=Math.floor((cam.x-8+VW+viewHalf)/16);
  const by0=Math.max(0,Math.floor(cam.y/16)),by1=Math.min(level.h-1,Math.floor((cam.y+VH)/16));
  for(let by=by0;by<=by1;by++)for(let bx=bx0;bx<=bx1;bx++){
    // Scene extension outside the map (presentation only): mirror the
    // edge tile columns (image flipped) so ground/flowers continue
    // across the boundary. R15 repeated the edge column, which left
    // vertical strips/seams in the extension (R20 reference check).
    let mx=bx,flip=false;
    if(bx<0){mx=-bx-1;flip=true;}
    else if(bx>=level.w){mx=2*level.w-bx-1;flip=true;}
    mx=Math.max(0,Math.min(level.w-1,mx));
    const b=blockAt(level,mx,by);
    const bi=level.tilemap[b.tile];if(bi<0)continue;
    const dx=Math.round(bx*16-cam.x+8)+viewHalf,dy=Math.round(by*16-cam.y);
    if(flip){ctx.save();ctx.translate(dx+16,0);ctx.scale(-1,1);
      ctx.drawImage(atlas,(bi%32)*16,Math.floor(bi/32)*16,16,16,0,dy,16,16);ctx.restore();}
    else ctx.drawImage(atlas,(bi%32)*16,Math.floor(bi/32)*16,16,16,dx,dy,16,16);
  }
  drawGrpStars();
  const visible=objects.filter(o=>o.alive&&o.spawned&&displayPrio(o)>0&&o.active);
  // r27R-3 DISPLAY_ALL_OBJECTS prio 7..1 stages; boss bar inside prio1 stage
  // (per boss-flag actobj, before prio match), Rayman after prio3 stage.
  for(let prio=7;prio>=1;prio--){
    if(prio===1)for(let i=objects.length-1;i>=0;i--){const o=objects[i];
      if(o.alive&&o.spawned&&o.active&&(o.flags&F.Boss))drawBossBar(o);}
    const stage=visible.filter(o=>displayPrio(o)===prio).sort((a,b)=>b.idx-a.idx); // r25 actobj reverse same prio
    for(const o of stage){
      if(!o.state)continue;
      drawAnimBox(ctx,level.world,o.des,o.state.anim,o.frame,
        Math.round(o.x)-cam.x+8+viewHalf,Math.round(o.y)-cam.y,o.offsetBX,palette,'lv'+levelIdx+'p'+palIdx,o.flip,
        o.scale?{scale:o.scale,projCenter:[Math.round(o.x)-cam.x+8+viewHalf+o.offsetBX,Math.round(o.y)-cam.y+o.offsetBY]}:undefined); // r27R-5 object scale
    }
    if(prio===3)drawPlayer();
  }
  drawPixGerbes();
  if(luc)ctx.restore();
  drawScrollSprites(true);
  drawFlocons(false);
  drawLuciole();
  drawHUD();drawDisplayTime();
}
function drawDisplayTime(){if(!bonusMap||leftTime===-2)return; // display_time, bonus only (absent in demo)
  const palId='lv'+levelIdx+'p'+palIdx;
  drawText(ctx,'/time/',250+viewExtra,178,palette,palId,2,5);
  drawText(ctx,''+Math.max(0,Math.ceil(leftTime/60)),300+viewExtra,178,palette,palId,2,5);
  if(mapTime<=100&&horloge[8]<4)drawText(ctx,'/'+Math.max(0,10-tings)+' tings to get/',160+viewHalf,60,palette,palId,2,1);
  else if(mapTime>120&&mapTime<=160)drawText(ctx,'/go !/',160+viewHalf,60,palette,palId,2,1);}
function drawClings(palId){
  // DISPLAY_CLING: source object animation, clipped 0..100
  for(const kind of Object.keys(clings)){
    const c=clings[kind],src=c.src;
    if(!src||!src.state)continue;
    if(c.timer>0)continue; // r27R-14 DISPLAY_CLING only timer==0
    const ox=kind==='1up'?61-src.offsetBX:66-src.offsetBX;
    const oy=kind==='1up'?5-src.offsetHY:14-src.offsetHY;
    ctx.save();ctx.beginPath();ctx.rect(0,0,100,100);ctx.clip();
    drawAnimBox(ctx,level.world,src.des,src.state.anim,c.frame,
      ox,oy,src.offsetBX,palette,palId,src.flip);
    ctx.restore();
  }
}
let leftTime=-2; // bonus.c left_time; -2 = no time limit (demo), else wiz bottom-left
function drawHUD(){
  // DISPLAY_FIXE (affiche.c): gate fixon||fixontemp||time==0; fixontemp
  // auto-reset 300 when dead_time!=64. fixon default 1 (data.c) => HUD
  // resident, no black backing except luciole CLEAR_FIXE_LUCIOLE boxes.
  const showFixe=settings.fixon||fixontemp!==0||leftTime===0; // r25 fixontemp logic-step, draw readonly
  if(!showFixe)return;
  const palId='lv'+levelIdx+'p'+palIdx;
  // r27R-9 luciole black boxes cleared before background in drawLevel, not here
  const spr=(i,x,y)=>drawSpriteRaw(ctx,1,2,i,x,y,palette,palId,{flipped:true});
  if(leftTime===-2){
    spr(27,16,5);
    const lv=cheat.infLives?99:(lives<0?0:Math.min(99,lives));
    spr(28+Math.floor(lv/10),55,5);spr(28+(lv%10),70,5);
    if(player.hp>=0&&player.hp!==-1&&screen!=='gameover'){ // hit_points!=-1 && !fin_du_jeu
      let hp1,hp0;
      if(player.maxHp===4&&player.hp>2){hp1=2;hp0=player.hp-2;}
      else{hp1=Math.max(0,player.hp);hp0=0;}
      spr(17+hp1,35,27);
      if(player.maxHp===4)spr(20+hp0,59,27);
    }
    spr(56,244+viewExtra,5);
    const tg=Math.max(0,Math.min(99,tings));
    spr(28+Math.floor(tg/10),276+viewExtra,5);spr(28+(tg%10),290+viewExtra,5);
  }else{ // timed bonus: wiz only, bottom-left (Bloc_lim_W1+14, Bloc_lim_H2-32)
    spr(56,18,168);
    const tg=Math.max(0,Math.min(99,tings));
    spr(28+Math.floor(tg/10),50,168);spr(28+(tg%10),64,168);
  }
  drawClings(palId); // DISPLAY_CLING last, above sbar
}
// ---------- screens ----------
function brayFrame(anim,speed,frames){return Math.floor(menuTick/Math.max(1,speed))%frames;}
// ---------- r27R-19..27 menu boxes / layouts (box.c, menu.c, basic.c INIT_TXT_BOX) ----------
function generalInitScreen(a1,a2,a3,nbre){ // menu.c:1815 general_init_screen
  const ecart=Math.trunc((2*a2-15*nbre)/(nbre+1));
  return{titre:a1+11,ecart,debut:2*a1+ecart+15,sortie:a3+2*a2+11+2*a1};}
function txtBox(text,x,y,size){ // basic.c:1254 INIT_TXT_BOX
  const line=size===2?15:size===1?23:36;
  const segs=text.split('/');
  const maxW=Math.max(0,...segs.map(seg=>textWidth(seg,size)));
  let numLines=(text.match(/\//g)||[]).length;
  numLines=numLines!==0?numLines-1:1; if(numLines<1)numLines=1;
  return{width:maxW+2,height:numLines*line-2,
    cx:text.includes('/')?x-(maxW>>1):x,cy:y-line+2};}
function drawBorderBox(x,y,w,h,pal,lightIdx,darkIdx){ // lowlevel.c DrawBorderBoxNormal
  const lc=pal[lightIdx]||[0,0,0],dc=pal[darkIdx]||[0,0,0];
  ctx.fillStyle='rgb('+lc[0]+','+lc[1]+','+lc[2]+')';
  ctx.fillRect(x,y,w,1);ctx.fillRect(x,y,1,h); // top + left light
  ctx.fillStyle='rgb('+dc[0]+','+dc[1]+','+dc[2]+')';
  ctx.fillRect(x+w-1,y,2,h); // right two dark columns (width-1,width)
  ctx.fillRect(x,y+h-2,w,1);ctx.fillRect(x,y+h-1,w,1); // bottom two dark rows
}
const PAL_PLASMA=[[32,7,63],[31,7,61],[32,7,58],[33,7,56],[36,10,53],[37,12,51],[45,15,48],[52,17,46],
 [45,15,48],[40,15,51],[35,12,53],[35,10,56],[32,7,58],[30,5,61],[27,5,61],[32,7,63]]
 .map(c=>[(c[2]&63)<<2,(c[1]&63)<<2,(c[0]&63)<<2]); // InitPlasma BGR dac
const PAL_FIRE=[[0,0,9],[15,5,19],[20,10,21],[25,10,34],[30,10,36],[35,10,39],[40,10,41],[45,10,41],
 [50,10,46],[55,10,49],[60,10,51],[60,10,54],[60,10,56],[60,10,59],[60,10,61],[60,10,63]]
 .map(c=>[c[0]&~3,c[2]&~3,c[1]&~3]); // InitFire offsets 0,2,1 approx after DAC
let plasmaLut=null;
function getPlasmaLut(){ // box.c CalcTab radial LUT 128x128
  if(plasmaLut)return plasmaLut;
  plasmaLut=new Uint8Array(128*128);
  for(let j=64,row=0;j>-64;j--,row++)for(let i=64,col=0;i>-64;i--,col++){
    const radius=Math.floor(Math.sqrt(j*j+i*i));
    plasmaLut[row*128+col]=Math.floor((Math.sin(radius/9.5)+1)*40)&255;}
  return plasmaLut;}
const plasmaState={tick:-1,p1x:0,p1y:0,p2x:0,p2y:0,p3x:0,p3y:0,p4x:0,p4y:0,color:0,o1x:0,o1y:0,o2x:0,o2y:0,o3x:0,o3y:0,o4x:0,o4y:0};
function plasmaBox(x,y,w,h,advance){ // box.c PlasmaBox/Plasma four layers
  const st=plasmaState;
  if(advance&&st.tick!==menuTick){st.tick=menuTick; // phase per logic frame (render-rate independent)
    st.p2x+=1;st.p2y-=2;st.p1x+=1;st.p1y-=2;st.p3x+=3;st.p3y-=2;st.p4x+=1;st.p4y-=3;st.color=(st.color+5)&255;
    const off=v=>((v+32)>>4)&127;
    st.o2x=off(sinus512(st.p2x));st.o2y=off(sinus512(st.p2y+128));
    st.o1x=off(sinus512(st.p1x+128));st.o1y=off(sinus512(st.p1y));
    st.o3x=off(sinus512(st.p3x+128));st.o3y=off(sinus512(st.p3y));
    st.o4x=off(sinus512(st.p4x+128));st.o4y=off(sinus512(st.p4y));}
  x-=3;y-=3;w+=6;h+=6;
  if(x<0){w+=x;x=0;}else if(x+w>320)w=320-x;
  if(y<0){h+=y;y=0;}else if(y+h>200)h=200-y;
  if(w<=0||h<=0)return;
  const lut=getPlasmaLut();
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const c2=cv.getContext('2d');const im=c2.createImageData(w,h);
  let v17=(st.o1y|(st.o2y<<8)|(st.o3y<<16)|(st.o4y<<24))>>>0;
  for(let j=0;j<h;j++){
    v17=(v17+0x01010101)&0x7f7f7f7f;
    let v18=(st.o1x|(st.o2x<<8)|(st.o3x<<16)|(st.o4x<<24))>>>0;
    for(let i=0;i<w;i++){
      v18=(v18+0x01010101)&0x7f7f7f7f;
      let v=st.color+lut[128*(v17&255)+(v18&255)];
      v+=lut[128*((v17>>8)&255)+((v18>>8)&255)];
      v+=lut[128*((v17>>16)&255)+((v18>>16)&255)];
      v+=lut[128*((v17>>24)&255)+((v18>>24)&255)];
      v=(v>>4)&15;
      const c=PAL_PLASMA[v],q=(j*w+i)*4;
      im.data[q]=c[0];im.data[q+1]=c[1];im.data[q+2]=c[2];im.data[q+3]=255;
    }
  }
  c2.putImageData(im,0,0);ctx.drawImage(cv,x,y);
}
const fireState={tick:-1,buf:null,w:0,h:0,seed:1234567};
function fireRand(max){fireState.seed=(fireState.seed*1103515245+12345)&0x7fffffff;
  return (fireState.seed&0x7fff)%(max+1);} // isolated RNG (MakeMyRand regenerates table; game sequence untouched)
function fireBox(x,y,w,h){ // r27R-20 box.c FireBox/Fire neighbour-average evolution
  x-=3;y-=3;w+=6;h+=6;
  if(x<0){w+=x;x=0;}if(y<0){h+=y;y=0;}
  if(x+w>320)w=320-x;if(y+h>200)h=200-y;
  if(w<=0||h<=0)return;
  const W=300;
  if(!fireState.buf||fireState.w!==w||fireState.h!==h){
    fireState.buf=new Uint8Array(W*(h+2));fireState.w=w;fireState.h=h;fireState.tick=-1;}
  if(fireState.tick!==menuTick){fireState.tick=menuTick;
    const p1=fireState.buf;let c=0;
    for(let i=0;i<w;i++){const r=fireRand(10);
      if(r<5)c=15*fireRand(1);
      p1[W*h+i]=c;p1[W*h+W+i]=c;}
    for(let i=1;i<=h;i++)for(let j=0;j<w;j++){
      if(j!==0){
        if(j===w-1)p1[W*i-W+j]=(p1[W*i+W]+p1[W*i+j]+p1[W*i+j-1]+p1[W*i+j+W])>>2;
        else p1[W*i-W+j]=(p1[W*i+j+1]+p1[W*i+j]+p1[W*i+j-1]+p1[W*i+j+W])>>2;
      }else p1[W*i-W+j]=(p1[W*i-W-1+w]+p1[W*i]+p1[W*i-1]+p1[W*i+W])>>2;
    }
  }
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const c2=cv.getContext('2d');const im=c2.createImageData(w,h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const c=PAL_FIRE[fireState.buf[W*j+i]&15],q=(j*w+i)*4;
    im.data[q]=c[0];im.data[q+1]=c[1];im.data[q+2]=c[2];im.data[q+3]=255;}
  c2.putImageData(im,0,0);ctx.drawImage(cv,x,y);
}
function cadreTrans(x,y,w,h,pal,palId){ // r27R-23 box.c CadreTrans palette-index transform (approx via nearest index)
  const dx=x+viewHalf;
  if(dx<0||y<0||dx+w>viewW||y+h>VH){ctx.fillStyle='rgba(0,0,30,.62)';ctx.fillRect(x,y,w,h);
    drawBorderBox(x,y,w,h,pal,0x26,0x20);return;}
  try{
    const im=ctx.getImageData(dx,y,w,h),d=im.data;
    if(!cadreTrans.cache||cadreTrans.key!==palId+'v'+RAY.palVersion){
      cadreTrans.cache=new Map();cadreTrans.key=palId+'v'+RAY.palVersion;}
    const cache=cadreTrans.cache;
    for(let i=0;i<d.length;i+=4){
      const key=(d[i]<<16)|(d[i+1]<<8)|d[i+2];
      let out=cache.get(key);
      if(!out){let best=0,bd=1e12;
        for(let idx=0;idx<256;idx++){const c=pal[idx];if(!c)continue;
          const dd=(c[0]-d[i])**2+(c[1]-d[i+1])**2+(c[2]-d[i+2])**2;
          if(dd<bd){bd=dd;best=idx;}}
        out=pal[best===0?0xc8:(best+0x40)&255]||[0,0,0];cache.set(key,out);}
      d[i]=out[0];d[i+1]=out[1];d[i+2]=out[2];d[i+3]=255;
    }
    ctx.putImageData(im,dx,y);
  }catch(e){ctx.fillStyle='rgba(0,0,30,.62)';ctx.fillRect(x,y,w,h);}
  drawBorderBox(x,y,w,h,pal,0x26,0x20); // DrawBorderBoxNormal 0x2026
}
function plasmaText(text,x,y,pal,palId,size,selected,color,advance){ // display_box_text_plasma
  if(selected){const b=txtBox(text,x,y,size);
    plasmaBox(b.cx,b.cy,b.width,b.height,advance!==false);
    drawBorderBox(b.cx-3,b.cy-3,b.width+6,b.height+6,pal,0x26,0x20);} // is_fond1 border
  drawText(ctx,text,x,y,pal,palId,size,selected?1:(color===undefined?5:color));}
function fireText(text,x,y,pal,palId,size,color){ // display_box_text_fire, is_fond2
  const b=txtBox(text,x,y,size);
  fireBox(b.cx,b.cy,b.width,b.height);
  drawBorderBox(b.cx-3,b.cy-3,b.width+6,b.height+6,pal,0x20,0x20);
  drawText(ctx,text,x,y,pal,palId,size,color===undefined?5:color);}
function drawConfirm(pal,palId){if(!confirmState)return; // confirmation_msg y=100 + AfficheYesNo
  fireText(confirmState.text,160,100,pal,palId,2,5);
  const b=txtBox(confirmState.text,160,100,2);
  const yy=b.cy+b.height+15; // centered_y+height is text baseline area; yes/no below box
  drawText(ctx,'/yes/',160-25,yy,pal,palId,2,confirmState.sel===0?1:0);
  drawText(ctx,'/no/',160+35,yy,pal,palId,2,confirmState.sel===1?1:0);}
function drawMsgBox(pal,palId){if(!msgBox)return; // display_box_msg fire box at 160,100
  fireText(msgBox,160,100,pal,palId,2,1);}
function drawTitle(){
  // General menu background resource 13 not in export; vig1 stand-in (unresolved asset).
  const vig=vigCanvas(1,D.vignettes[1].pal,'vig1own');
  drawVigExtended(vig);
  ctx.save();ctx.translate(viewHalf,0);
  TITLE_MENU.forEach((m,i)=>plasmaText(m,160,TITLE_Y[i],menuPal,'menu',1,i===menuSel,0));
  drawConfirm(menuPal,'menu');ctx.restore();
}
function drawSaves(){ // r27R-24 AFFICHE_ECRAN_SAVE + DISPLAY_SAVE_SPRITES/POING
  const vig=vigCanvas(1,D.vignettes[1].pal,'vig1own');drawVigExtended(vig);
  ctx.save();ctx.translate(viewHalf,0);
  const L=generalInitScreen(20,65,5,4); // titre31 ecart14 debut69 sortie186
  drawText(ctx,'/choose a game/',160,L.titre,menuPal,'menu',1,0);
  const slots=loadSaveSlots(),basex=50,ecartx=21,ecarty=L.ecart;
  const divW=i=>D.allfix.des[1].sprites[i]?D.allfix.des[1].sprites[i][2]:16;
  const mapW=i=>D.allfix.des[2].sprites[i]?D.allfix.des[2].sprites[i][2]:8;
  slots.forEach((s,i)=>{const y=L.debut+(ecarty+23)*i;
    if(!s)drawText(ctx,'/empty/',basex,y,menuPal,'menu',1,2);
    else{
      const name=(s.name||'ray').slice(0,3);
      [...name].forEach((ch,ci)=>{const cx=basex+ecartx*ci;
        if(i===saveSel){ // deform approx for selected row (original: cursor char only, name entry)
          ctx.save();ctx.translate(cx,y);ctx.rotate(Math.sin(menuTick/9+ci)*0.06);
          drawText(ctx,ch,0,0,menuPal,'menu',1,2);ctx.restore();
        }else drawText(ctx,ch,cx,y,menuPal,'menu',1,2);});
      // DISPLAY_SAVE_SPRITES x=116 y=row-23: div27 lives, map57 continues, cages% 
      let x=basex+3*(ecartx+11)-30;const sy=y-23;
      const spr=(des,idx,xx)=>drawSpriteRaw(ctx,1,des,idx,xx,sy,menuPal,'menu',{flipped:true});
      spr(2,27,x);x+=divW(27);
      const lv=Math.max(0,Math.min(99,s.lives||0));
      spr(2,28+Math.floor(lv/10)%10,x);x+=divW(28+Math.floor(lv/10)%10);
      spr(2,28+lv%10,x);x+=divW(28)+10;
      spr(3,57,x);x+=mapW(57); // mapobj DES3 sprite57 (asset correspondence inferred, see report)
      spr(2,28+(s.continues||0)%10,x);x+=divW(37)+10;
      const pct=Math.floor((s.cages||0)*100/102);
      spr(2,28+Math.floor(pct/100),x);x+=divW(28+Math.floor(pct/100));
      spr(2,28+Math.floor(pct/10)%10,x);x+=divW(28+Math.floor(pct/10)%10);
      spr(2,28+pct%10,x);x+=divW(28+pct%10);
      drawText(ctx,'%',x,y,menuPal,'menu',1,2);
    }});
  // DISPLAY_SAVE_POING mapobj sprite2 at x10, copy source sprite1
  drawSpriteRaw(ctx,1,3,2,10,L.debut+(ecarty+23)*saveSel-23,menuPal,'menu',{flipped:false});
  if(saveCopyFrom>=0)drawSpriteRaw(ctx,1,3,1,10,L.debut+(ecarty+23)*saveCopyFrom-23,menuPal,'menu',{flipped:false});
  [['/copy/',53],['/erase/',159],['/start/',265]].forEach((a,i)=>{
    if(i===saveAction)plasmaText(a[0],a[1],L.sortie,menuPal,'menu',1,true,5);
    else drawText(ctx,a[0],a[1],L.sortie,menuPal,'menu',1,5);});
  drawText(ctx,'/start resets progress/',160,197,menuPal,'menu',2,5); // r27F D26 addition-layer note: slot written only on advance/quit/continue
  drawConfirm(menuPal,'menu');ctx.restore();
}
function optionLayout(){const nbre=optionsInGame?6:5;
  return{...generalInitScreen(20,60,5,nbre),half:75,basex:85,nbre};}
function drawOptions(){ // r27R-21/22/23 AFFICHE_ECRAN_OPTIONS
  if(optionsInGame&&level)drawLevel();
  else{const vig=vigCanvas(12,D.vignettes[12].pal,'vig12own');drawVigExtended(vig);}
  const pal=optionsInGame?palette:D.vignettes[12].pal;
  const palId=optionsInGame?'lv'+levelIdx+'p'+palIdx:'vig12';
  const L=optionLayout(),rows=optionRows(),exitI=rows.length-1;
  ctx.save();ctx.translate(viewHalf,0);
  if(optionsInGame)cadreTrans(L.basex,L.titre-25,2*L.half,L.sortie-L.titre+35,pal,palId);
  drawText(ctx,'/options/',160,L.titre,pal,palId,1,1);
  rows.forEach((r,i)=>{
    const y=i===exitI?L.sortie:L.debut+i*(L.ecart+15),sel=i===menuSel;
    if(i===0){ // music: label + on/off, x by text widths
      const tw=textWidth('music',2)+16+textWidth('on',2)+textWidth('off',2);
      const x=160-(tw>>1),v6=x+textWidth('music',2);
      const on=pendingOpt&&pendingOpt.music;
      const other=on?'on':'off',non=on?'off':'on';
      const otherX=on?v6+16:v6+textWidth('on',2)+32;
      const nonX=on?v6+textWidth('on',2)+32:v6+16;
      plasmaText('music',x,y,pal,palId,2,sel,5);
      drawText(ctx,non,nonX,y,pal,palId,2,5);
      if(sel)plasmaText(other,otherX,y,pal,palId,2,true,5,false);
      else drawText(ctx,other,otherX,y,pal,palId,2,5);
    }else if(i===1){ // sound + volume bar black border box
      const tw=textWidth('sound',2)+16+20*textWidth('|',2);
      const x=160-(tw>>1),drawX=x+textWidth('sound',2)+16;
      plasmaText('sound',x,y,pal,palId,2,sel,5);
      ctx.fillStyle='#000';ctx.fillRect(drawX,y-14,81,15); // DrawBlackBorderBox(draw_x,y-14,15,81,1)
      drawBorderBox(drawX,y-14,81,15,pal,0x26,0x20);
      const vol=pendingOpt?pendingOpt.volume:sndVolume18;
      for(let v=0;v<vol;v++)drawText(ctx,'|',drawX+4*v,y,pal,palId,2,v>=13?1:v>=6?3:5); // max20 thirds 6/13
    }else plasmaText(r[0],160,y,pal,palId,2,sel,i===exitI?3:5);
  });
  drawConfirm(pal,palId);drawMsgBox(pal,palId);ctx.restore();
}
function drawGauge(x,y,w,h,min,max,value,pal){ // box.c gauge red-green gradient + thumb
  const thumbW=Math.max(w>>3,8);
  const amount=Math.max(min,Math.min(value,max))-min;
  const thumbX=x+1+Math.trunc(amount*(w-thumbW-3)/(max-min));
  for(let col=0;col<w-2;col++){
    let color=70,run=0;
    for(let c=0;c<=col;c++){if(run>((w-2)>>5)){run=0;color++;}run++;}
    const i=Math.min(31,color-70);
    ctx.fillStyle='rgb('+(((63-2*i)&63)<<2)+','+(((2*i)&63)<<2)+',0)';
    ctx.fillRect(x+1+col,y+1,1,h-2);}
  ctx.fillStyle='#000';ctx.fillRect(thumbX,y+1,thumbW,h-3);
  drawBorderBox(thumbX,y+1,thumbW,h-3,pal,0x08,0x03); // 0x0308
  drawBorderBox(x,y,w,h,pal,0x26,0x20);
}
function drawGraphics(){ // r27R-25 AFFICHE_GRAPHIC_SCREEN (row set adaptation retained)
  if(optionsInGame&&level)drawLevel();
  else{const vig=vigCanvas(12,D.vignettes[12].pal,'vig12own');drawVigExtended(vig);}
  const pal=optionsInGame?palette:D.vignettes[12].pal;
  const palId=optionsInGame?'lv'+levelIdx+'p'+palIdx:'vig12';
  const half=optionsInGame?110:120,basex=160-half;
  const L=optionsInGame?generalInitScreen(20,60,5,6):generalInitScreen(15,70,5,7);
  ctx.save();ctx.translate(viewHalf,0);
  if(optionsInGame)cadreTrans(basex,L.titre-25,2*half,L.sortie-L.titre+35,pal,palId);
  drawText(ctx,'/graphics details/',160,L.titre,pal,palId,1,1);
  if(!optionsInGame)drawText(ctx,'--',half+102,L.debut,pal,palId,2,5); // performance row value
  gfxRowIdx().forEach((i,pos)=>{const r=GFX_ROWS[i]; // r27F D17 in-game rows only size/frequency/status/exit
    const y=i===6?L.sortie:L.debut+(optionsInGame?pos:pos+1)*(L.ecart+15),sel=i===menuSel;
    if(i===6){plasmaText(r,160,y,pal,palId,2,sel,3);return;}
    plasmaText(r.replace(/\//g,''),basex+10,y,pal,palId,2,sel,5); // label left-aligned at basex+10 (INIT_TXT_BOX non-slash)
    if(!pendingGfx)return;
    if(i===0)drawText(ctx,'pci1',half+118,y,pal,palId,2,sel?1:5);
    else if(i===1)drawGauge(half+70,y-12,80,12,0,3,3-pendingGfx.sizeScreen,pal);
    else if(i===2){const vals=[['max',half+54,pendingGfx.frequence===0],['60',half+102,pendingGfx.frequence===1],['50',half+134,pendingGfx.frequence===2]];
      for(const[t,vx,on]of vals){if(sel&&on)plasmaText(t,vx,y,pal,palId,2,true,5,false);
        else drawText(ctx,t,vx,y,pal,palId,2,on?1:5);}}
    else{const on=[pendingGfx.fixon,pendingGfx.background,pendingGfx.scrollDiff][i-3];
      for(const[t,vx,isOn]of[['on',half+102,on],['off',half+134,!on]]){
        if(sel&&isOn)plasmaText(t,vx,y,pal,palId,2,true,5,false);
        else drawText(ctx,t,vx,y,pal,palId,2,isOn?1:5);}}
  });
  ctx.restore();
}
function drawVideomode(){ // r27F D18 videomode screen; pci2/vesa Mode X not rendered (marked)
  const vig=vigCanvas(12,D.vignettes[12].pal,'vig12own');drawVigExtended(vig);
  ctx.save();ctx.translate(viewHalf,0);
  drawText(ctx,'/video mode/',160,50,menuPal,'menu',1,1);
  ['pci1','pci2','vesa'].forEach((t,i)=>plasmaText(t,160,80+i*24,menuPal,'menu',2,i===menuSel,5));
  drawMsgBox(menuPal,'menu');ctx.restore();}
function drawKeys(){ // r27R-26 INIT/AFFICHE_KEY_SCREEN language0
  if(optionsInGame&&level)drawLevel();
  else{const vig=vigCanvas(12,D.vignettes[12].pal,'vig12own');drawVigExtended(vig);}
  const pal=optionsInGame?palette:D.vignettes[12].pal;
  const palId=optionsInGame?'lv'+levelIdx+'p'+palIdx:'vig12';
  const L=generalInitScreen(15,68,5,8); // titre26 ecart1 debut46 sortie182
  ctx.save();ctx.translate(viewHalf,0);
  if(optionsInGame)cadreTrans(68,L.titre-25,180,L.sortie-L.titre+35,pal,palId);
  drawText(ctx,'/setup keys/',160,L.titre,pal,palId,1,1);
  KEY_ROWS.forEach((r,i)=>{const y=L.debut+i*(L.ecart+15),sel=i===menuSel;
    plasmaText(r[0],90,y,pal,palId,2,sel,5);
    const bind=(pendingBindings||KEY_BINDINGS)[r[1]]; // r27F D16 display copy
    if(keyCapture===r[1])plasmaText(bind,152,y,pal,palId,2,true,5,false); // capture plasma, no '?'
    else drawText(ctx,bind,152,y,pal,palId,2,sel?1:5);});
  plasmaText('/default keys/',160,L.debut+7*(L.ecart+15),pal,palId,2,menuSel===7,5);
  plasmaText('/exit/',160,L.sortie,pal,palId,2,menuSel===8,3);
  drawMsgBox(pal,palId);ctx.restore();
}
function drawCredits(){ // DISPLAY_CREDITS_MENU 8 vignette groups; text/vignettes not exported (unresolved)
  ctx.fillStyle='#0a0a2e';ctx.fillRect(0,0,viewW,VH);
  const vig=vigCanvas(5,D.vignettes[5].pal,'ubi');drawVigExtended(vig);
  ctx.save();ctx.translate(viewHalf,0);
  drawText(ctx,'/credits/',160,60,menuPal,'menu',1,1);
  // r25 credits vignette/text not in demo export: no invented text
  ctx.restore();
}
function drawLevels(){ // non-original select (world map assets absent); user-requested entry retained
  const vig=vigCanvas(1,D.vignettes[1].pal,'vig1own');drawVigExtended(vig);
  ctx.save();ctx.translate(viewHalf,0);
  drawText(ctx,'/start/',160,24,menuPal,'menu',1,1);
  D.levels.forEach((lv,i)=>{const y=48+i*16;
    if(i===levelSel)drawText(ctx,'?',14,y,menuPal,'menu',2,1);
    drawText(ctx,((i+1)+'. '+lv.world_name+' '+lv.folder+' '+lv.file.replace('.LEV','')).toLowerCase(),
      30,y,menuPal,'menu',2,i===levelSel?1:5);});
  const y=48+D.levels.length*16;
  if(levelSel===D.levels.length)drawText(ctx,'?',14,y,menuPal,'menu',2,1);
  drawText(ctx,'back',30,y,menuPal,'menu',2,3);
  ctx.restore();
}
function drawPause(){drawOptions();} // legacy alias: pause is in-game options
function drawComplete(){ // R16: demo has no next level/world map/easter-egg scene in data;
  // original strings only: 'great' (157) + 'see you soon' (128), press key to menu
  ctx.fillStyle='#000';ctx.fillRect(0,0,viewW,VH);
  drawText(ctx,'/great/',160+viewHalf,80,menuPal,'menu',2,1);
  drawText(ctx,'/see you soon/',160+viewHalf,120,menuPal,'menu',1,5);}
function drawContinue(){ // r27R-27 DISPLAY_CONTINUE_SPR + ray/clock/mapobj
  ctx.fillStyle='#000';ctx.fillRect(0,0,viewW,VH);
  try{const vig=vigCanvas(11,D.vignettes[11].pal,'vig11');drawVigExtended(vig);}catch(e){} // DISPLAY_FOND_CONTINUE vig11
  const cs=continueState;
  ctx.save();ctx.translate(viewHalf,0);
  if(cs&&cs.phase==='over'){
    drawText(ctx,'game over',181,182,menuPal,'menu',2,2);
  }else if(cs){
    ctx.fillStyle='#000';ctx.fillRect(146,162,34,22); // DISPLAY_BLACKBOX (drawn before head so head stays visible; partial)
    const spr=(idx,x,y)=>drawSpriteRaw(ctx,1,2,idx,x,y,menuPal,'menu',{flipped:true});
    spr(27,146,162);
    spr(28+Math.floor(continues/10)%10,188,162);spr(28+continues%10,203,162);
    const t=Math.max(0,cs.t);
    spr(28+Math.floor(t/10)%10,52,162);spr(28+t%10,67,162);
    drawText(ctx,':',88,184,menuPal,'menu',2,2);
  }
  if(cs){ // ray main3, clockobj DES7/eta3, mapobj nova (DES4 anim21 asset approx)
    const rst=stateOf(1,0,3,cs.raySub);
    if(rst)drawAnimBox(ctx,1,1,rst.anim,cs.rayFrame,cs.rayX+8,135-78,80,menuPal,'menu',cs.rayFlip);
    const cst=stateOf(1,3,0,cs.clockSub);
    if(cst)drawAnimBox(ctx,1,7,cst.anim,cs.clockFrame,88,130,52,menuPal,'menu',false);
    if(cs.mapAlive)drawAnimBox(ctx,1,4,21,cs.mapFrame,120,110,80,menuPal,'menu',false);
  }
  ctx.restore();
}
function drawGameOver(){drawContinue();}
function drawExited(){ctx.fillStyle='#000';ctx.fillRect(0,0,viewW,VH);
  drawText(ctx,'/the end/',160+viewHalf,100,menuPal,'menu',1,5);} // browser adaptation of exit to DOS

// ---------- fixed-timestep loop (60 Hz logic, display-rate independent) ----------
let lastTs=0,acc=0;
function menuRepeatStep(){ // r25 TestCompteur; r27F D12 TestButtonReleased (dirs+Valid), D13 saves 100/50
  const held=keys.up||keys.down||keys.left||keys.right;
  const anyHeld=held||keys.enter||keys.jump||keys.fist;
  const delay=screen==='saves'?100:12,repN=screen==='saves'?50:6; // INIT_SAVE_CHOICE delai100/repetition50
  if(anyHeld)buttonReleasedMenu=0;else{buttonReleasedMenu=1;menuCompteur=0;}
  if(held){menuCompteur++;if(menuCompteur>100)menuCompteur=delay+1;}
  if(held&&menuCompteur>delay&&menuCompteur%repN===0&&!keyCapture){lastPressSrc='repeat';
    if(keys.up&&!keys.down)onPress('up',true);else if(keys.down&&!keys.up)onPress('down',true);
    else if(keys.left&&!keys.right)onPress('left',true);
    else if(keys.right&&!keys.left)onPress('right',true);}} // r25 repeat incl confirm/graphics/saves/options
function step(){
  if(panelOpen)return; // hamburger open: paused (non-original)
  if(screen!=='game'){ // menus: game tick/horloge/weather/palette-special frozen (S10)
    menuTick++;menuRepeatStep();refreshPalette();
    if((screen==='title'&&!confirmState)||screen==='saves'){tempsDemo++; // r27F D24 confirm blocks; saves also counts (display.c:132-135)
      if(tempsDemo>=1800){tempsDemo=0;screen='credits';creditVig=0;creditT=0;}} // RunTimeDemo; recording absent, credits placeholder (S04 partial)
    else if(screen==='credits'){horloges();if(horloge[2]===0)creditT++; // r25 credits horloge rhythm
      if(creditVig>=7){screen='title';menuSel=2;creditVig=0;creditT=0;} // r27F D25 no extra group wait
      else if(creditT>=120){creditVig++;creditT=0;}} // r27F D25 derived line_delay approx: 240 logic frames/group (was 480), text/vignette unresolved
    else if(screen==='continue'&&continueState){continueState.frames++;
      updateContinue();} // r27R-27 MAIN_CONTINUE_PRG (countdown in sub27)
    return;}
  const anyInput=keys.left||keys.right||keys.up||keys.down||keys.jump||keys.fist||keys.face||keys.esc;
  if(inPause){if(anyInput){inPause=false;mapTimePause=0;}return;} // r27F D22 in_pause freeze, any input resumes (not options)
  tick++; // r27F D22 Esc/idle checked at frame end below (pcmain.c loop order)
  if(gele!==1)updateSoundQueue(); // manage_snd before DO_MOTEUR, skipped gele1
  if(gele===0&&(player.deadT===0||player.deadT>=32))doPaletteSpecial(); // r25 palette !gele
  refreshPalette();
  horloges();if(fixonT>0){fixontemp=Math.max(fixontemp,fixonT);fixonT=0;}if(player.deadT>0&&fixontemp===0)fixontemp=300;if(fixontemp>0)fixontemp--; // r25 DISPLAY_FIXE timer in logic, dead only
  if(player.deadT>0)updateParticles(); // r25 pix-gerbe during death
  if(settings.background)driftStep(bandeDef()); // r25 bande drift during gele
  if(gele===0&&level&&level.world===5&&level.file==='RAY10.LEV')heatPhase=(heatPhase+1)&15;
  if(gele===1){ // DO_MEDAILLON_TOON_GELE
    if(!objects.some(o=>o.type===197&&o.spawned))gele=0;
    for(const o of objects){
      if(o.type===197&&o.spawned){advanceAnim(o);
        if(o.sub>=32&&o.sub<=37&&o.frame===41&&o._medF!==41)playSound(192,{owner:'obj'+o.idx});
        if(o.sub>=32&&o.sub<=37&&o.frame===64&&o._medF!==64)playSound(193,{owner:'obj'+o.idx});
        o._medF=o.frame;
        if(o.sub===38){o.alive=false;o.spawned=false;o.active=false;gele=0;playSound(61);}} // r27-15 mute only at gele start (cage.c:58)
      else if(o.spawned&&((o.type===5&&o.sub===23)||(o.type===83&&o.sub===1)||o.type===123))advanceAnim(o);} // r25 gele switchOff can_jump 123
    updateWeather(); // r25 gele1 weather old-cam displacement
  }else if(gele===2){ // DO_MOTEUR_GELE gele2: horloges+TEST_SIGNPOST+DO_ANIM(ray) only
    if(player.winT>0){player.winT--;advancePlayerAnim();
      if(player.winT===0){startFadeOut();gele=0;advanceAfterLevel();}} // r25 signpost EOA fade+change same frame
    for(const o of objects)if(o.spawned&&((o.type===5&&o.sub===23)||(o.type===83&&o.sub===1)||o.type===123))advanceAnim(o); // r25 gele2 switchOff 123
    updateWeather();
  }else{
    updateLuciole();
    if(pendingLidol&&tick>=pendingLidol.at){allocateToons(pendingLidol.src,pendingLidol.count);pendingLidol=null;}
    updateClings(); // r25 DO_CLING_ANIMS before objects
    for(let i=objects.length-1;i>=0;i--)updateObject(objects[i]);
    for(const o of objects)flushPendingSnd(o);
    updateAutoScroll(); // r27F D27 auto -> objects already done -> ray -> recale/DO_SCROLL in updateCamera
    updatePlayer();
    updateWeather();
    updateRayScale(); // r27R-4 DO_MOTEUR tail
    if(windForce!==0)windForce=0;
  }
  if((keys.esc||escPending)&&!escLatch&&canOpenOptions()){escPending=false;openOptions(true);playSoundOld(68);return;} // r27F D22/D23 frame-end Esc poll with latch
  escPending=false;
  if(anyInput)mapTimePause=0;else if(++mapTimePause>=21600&&canOpenOptions())inPause=true; // r27F D22 6min idle = in_pause effect freeze
}
function frame(ts){
  requestAnimationFrame(frame);
  if(!lastTs)lastTs=ts;
  let dt=ts-lastTs;lastTs=ts;
  if(dt>250)dt=250;
  acc+=dt;
  const STEP=effectiveFrequence()===2?1000/50:1000/60; // r27F D20 frequence 50 slows logic; max approximated by rAF cap (marked)
  let n=0;
  while(acc>=STEP&&n<8){step();acc-=STEP;n++;} // catch-up cap 8; dropped steps = adaptation (S31)
  if(n===8)acc=0;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,viewW,VH);
  if(screen==='title')drawTitle();
  else if(screen==='saves')drawSaves();
  else if(screen==='options')drawOptions();
  else if(screen==='graphics')drawGraphics();
  else if(screen==='videomode')drawVideomode();
  else if(screen==='keys')drawKeys();
  else if(screen==='credits')drawCredits();
  else if(screen==='levels')drawLevels();
  else if(screen==='game')drawLevel();
  else if(screen==='pause')drawPause();
  else if(screen==='complete')drawComplete();
  else if(screen==='continue'||screen==='gameover')drawContinue();
  else if(screen==='exited')drawExited();
  if(screen!=='game'&&nbFade>0){ctx.fillStyle='rgba(0,0,0,'+(fadeState===1?nbFade/16:1-nbFade/16)+')';ctx.fillRect(0,0,viewW,VH);} // r25 menu fade visible
}
resizeView();
requestAnimationFrame(frame);
buildSettingsPanel();
window.__ray={get screen(){return screen;},startLevel,onPress,PHYS,PHYS_DEFS,cheat,skillOverride,SKILL_DEFS,applySkills,togglePanel,
  get panelOpen(){return panelOpen;},
  get player(){return player;},get level(){return level;},keys,
  get objects(){return objects;},get cam(){return cam;},get view(){return{viewW,viewExtra,viewHalf,canvasW:cv.width,canvasH:cv.height};},resizeView,get fist(){return fist;},
  get sndLog(){return sndLog;},playSound,evts,get cling(){return cling;},get gele(){return gele;},hurtPlayer,finishCling,startCling,
  get stats(){const st=rayState(curAnimName);return{lives,tings,cages,cagesTotal,palIdx,levelIdx,anim:curAnimName,animIdx:st?st.anim:-1,frame:player.animFrame};},setAnim,
  setScreen(s){screen=s;},get menuSel(){return menuSel;},get continues(){return continues;},
  get confirm(){return confirmState;},get continueState(){return continueState;},startContinue,get creditVig(){return creditVig;},get mapTime(){return mapTime;},
  get horloge(){return horloge;},advanceAfterLevel,acceptContinue,startFromSlot,loadSaveSlots,
  get levelSel(){return levelSel;},get levelsOrder(){return D.levels.map(l=>l.folder+'/'+l.file);},
  get buttonReleasedMenu(){return buttonReleasedMenu;},get tempsDemo(){return tempsDemo;},
  get escLatch(){return escLatch;},get inPause(){return inPause;},
  get autoAxis(){return{x:autoAxisX,y:autoAxisY,sx:scrollSpeedX,sy:scrollSpeedY};},
  get sizeScreen(){return sizeScreen;},get frequence(){return frequence;},
  get pendingBindings(){return pendingBindings;},KEY_BINDINGS,optionsJeu,
  get sndVolume18(){return sndVolume18;},get save1(){return save1;}}; // r27F probes
})();
