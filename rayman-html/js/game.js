// Rayman (1995 DOS demo) HTML remake — round 9 (Game Boy style mobile controls, no explanatory text on mobile, user-requested presentation; hamburger settings retained; resource viewer is a separate package).
// Evidence: original files statically parsed (never executed). Object commands,
// ObjTypeFlags, ZDC tables and ETA states drive behaviour; see ROUND2_REPORT.md.
(function(){
"use strict";
const{D,drawAnim,drawAnimBox,drawBray,drawText,textWidth,tileAtlas,blockAt,vigCanvas,stateOf,getDES,drawSpriteRaw}=window.RAY;
const cv=document.getElementById('game'),ctx=cv.getContext('2d');
ctx.imageSmoothingEnabled=false;
const VW=320,VH=200;
const menuPal=D.levels[0].palettes[0];
let screen='title',menuSel=0,levelSel=0,creditY=0,tick=0;
const settings={sound:true,music:true,stereo:true};
const keys={};
// ---------- round 7: hamburger settings (user-requested extra, NOT an original menu) ----------
// Defaults are exactly the round-6 calibrated values; untouched = round-6 behaviour.
const PHYS_DEFS=[
 ['gravityUp','上升重力',0.30,0.05,0.80,0.01],
 ['gravityDown','下落重力',0.42,0.05,1.00,0.01],
 ['jump','跳躍力道',6.9,3.0,12.0,0.1],
 ['walk','走路速度',2.0,0.5,5.0,0.1],
 ['run','跑步速度',3.0,0.5,7.0,0.1],
 ['crawl','爬行速度',1.0,0.2,3.0,0.1],
 ['climb','攀藤速度',1.0,0.2,3.0,0.1],
 ['accel','水平加速度',0.10,0.02,0.40,0.01],
 ['maxFall','最大下落速度',8.2,2.0,14.0,0.1],
 ['helico','直升機緩降',0.9,0.1,3.0,0.05],
 ['superHelico','超級直升機緩降',1.0,0.1,3.0,0.05],
 ['fistSpeed','拳速倍率',1.0,0.3,3.0,0.05],
 ['chargeRate','蓄力速度（每幀）',1,0.25,4,0.25],
 ['chargeMax','蓄力上限',63,10,120,1],
 ['spring','彈簧力道',9.2,4.0,16.0,0.1],
];
const PHYS={};PHYS_DEFS.forEach(d=>PHYS[d[0]]=d[2]);
const cheat={infLives:false};
let panelOpen=false;
const SETTINGS_KEY='rayman_settings_v1';
function clampPhys(k,v){const d=PHYS_DEFS.find(q=>q[0]===k);if(!d||!isFinite(v))return PHYS[k];
  return Math.min(d[4],Math.max(d[3],v));}
function saveSettings(){try{localStorage.setItem(SETTINGS_KEY,
  JSON.stringify({phys:PHYS,infLives:cheat.infLives}));}catch(e){/* file:// or iframe may deny; ignore */}}
function loadSettings(){try{const raw=localStorage.getItem(SETTINGS_KEY);if(!raw)return;
  const o=JSON.parse(raw);if(o&&o.phys)for(const k in PHYS)if(k in o.phys)PHYS[k]=clampPhys(k,+o.phys[k]);
  if(o)cheat.infLives=!!o.infLives;}catch(e){}}
loadSettings();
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
    +'<div class="sp-note">額外功能（非原版選單）。預設值為原版校準值，未調整時與原版行為一致。</div>'
    +'<div class="sp-sec">作弊</div>'
    +'<label class="sp-toggle"><input type="checkbox" id="sp-inf"> 無限命（死亡不扣命）</label>'
    +'<div class="sp-sec">物理參數</div>';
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
  for(const d of PHYS_DEFS){
    document.getElementById('sp-'+d[0]).addEventListener('input',e=>{
      PHYS[d[0]]=clampPhys(d[0],+e.target.value);
      document.getElementById('spv-'+d[0]).textContent=fmt(d,PHYS[d[0]]);
      saveSettings();});
  }
  document.getElementById('sp-reset').addEventListener('click',()=>{
    PHYS_DEFS.forEach(d=>PHYS[d[0]]=d[2]);saveSettings();sync();});
  const jumpTo=i=>{
    i=((i%D.levels.length)+D.levels.length)%D.levels.length;
    if(player.hp<0){player.hp=2;player.maxHp=Math.max(2,player.maxHp);}
    startLevel(i,false);fixonT=300;togglePanel(false);};
  panel.querySelectorAll('.sp-lv').forEach(el=>
    el.addEventListener('click',()=>jumpTo(+el.dataset.lv)));
  document.getElementById('sp-prev').addEventListener('click',()=>jumpTo((level?levelIdx:0)-1));
  document.getElementById('sp-next').addEventListener('click',()=>jumpTo((level?levelIdx:-1)+1));
  sync();
}
function togglePanel(force){
  if(!panelEls)buildSettingsPanel();if(!panelEls)return;
  panelOpen=force!==undefined?force:!panelOpen;
  panelEls.panel.style.display=panelOpen?'block':'none';
  panelEls.btn.classList.toggle('on',panelOpen);
  for(const k in keys)keys[k]=false;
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
// (53 = base), volume scales it. Demo bank holds 48 progs; a prog missing from
// the demo bank stays silent (no substitute), as in the original demo.
const HARD_SND=[[0,255,127],[53,15,80],[53,0,90],[53,255,90],[60,255,127],[53,5,115],[55,3,50],[53,255,80],[53,8,55],[53,12,50],[53,255,80],[72,6,90],[53,8,60],[65,1,60],[53,7,80],[58,13,80],[54,4,80],[53,31,80],[55,30,80],[62,16,80],[55,21,65],[53,22,80],[49,23,80],[60,25,60],[55,24,75],[53,76,80],[53,255,80],[56,255,80],[53,71,60],[53,72,65],[53,73,80],[53,74,80],[60,75,80],[60,255,127],[53,104,45],[55,79,60],[54,80,60],[57,81,60],[53,255,80],[53,255,80],[53,26,80],[53,85,60],[53,93,40],[53,87,80],[53,88,80],[53,89,100],[53,90,80],[53,91,60],[53,92,80],[53,70,70],[56,27,80],[51,5,80],[57,96,80],[53,1,90],[56,86,80],[60,39,80],[65,39,80],[70,39,80],[53,21,50],[53,22,60],[53,32,30],[53,33,60],[53,106,80],[53,99,80],[53,107,80],[53,107,80],[53,73,80],[53,84,70],[53,12,40],[53,11,70],[58,94,80],[51,95,127],[53,96,80],[60,255,127],[53,255,80],[53,105,45],[53,97,80],[53,95,95],[53,21,80],[53,22,80],[53,82,80],[53,255,80],[53,84,80],[53,51,95],[54,52,70],[53,70,80],[53,71,40],[53,72,60],[56,73,127],[53,74,80],[53,75,80],[53,61,80],[53,62,60],[53,54,80],[53,55,50],[48,56,127],[53,77,80],[53,78,115],[53,79,100],[53,50,45],[53,80,115],[53,255,80],[53,255,80],[53,255,80],[53,97,127],[53,98,80],[53,99,80],[55,100,80],[53,101,80],[53,102,80],[53,71,70],[55,70,70],[49,71,70],[53,103,80],[53,75,115],[50,94,127],[51,72,80],[53,73,80],[57,255,80],[53,75,120],[55,76,127],[53,77,110],[53,78,80],[53,80,80],[56,79,55],[55,81,80],[63,82,55],[53,255,80],[62,84,45],[57,85,80],[60,86,80],[53,87,90],[53,88,127],[53,255,80],[53,19,37],[53,15,65],[53,36,90],[53,34,80],[53,35,80],[53,98,45],[55,98,45],[53,255,80],[53,73,80],[50,74,80],[65,75,80],[53,103,100],[55,76,30],[59,77,40],[53,255,80],[53,79,80],[53,255,80],[53,81,80],[53,255,80],[61,83,120],[53,84,45],[53,85,80],[53,86,80],[53,51,95],[53,87,80],[53,88,80],[53,89,85],[53,90,55],[60,72,70],[60,72,70],[53,73,80],[60,51,70],[53,255,80],[53,63,110],[53,76,80],[53,77,55],[53,78,80],[53,79,80],[53,80,80],[50,255,80],[53,82,80],[55,83,80],[48,84,90],[46,85,80],[50,255,80],[53,86,80],[53,70,40],[53,71,40],[53,72,80],[53,73,80],[53,74,55],[53,75,80],[53,76,80],[53,77,80],[53,78,100],[53,79,127],[53,80,80],[53,81,80],[50,37,65],[53,38,60],[53,11,80],[37,104,30],[60,255,127],[53,8,80],[53,100,80],[56,1,80],[53,53,50],[53,60,45],[53,76,80],[53,98,100],[53,41,40],[53,57,80],[53,40,100],[60,39,105],[53,98,80],[53,255,80],[53,255,80],[53,255,80],[53,76,127],[60,96,80],[53,42,80],[53,255,80],[53,43,80],[53,255,80],[46,90,90],[53,92,80],[53,95,40],[53,94,50],[53,94,80],[53,82,80],[53,83,80],[50,84,70],[52,77,80],[56,74,80],[50,74,80],[53,90,80],[53,89,80],[53,85,80],[48,86,80],[53,87,80],[57,88,80],[50,76,80],[60,255,127],[60,255,127],[53,51,127],[60,25,60],[65,21,50],[65,22,60],[53,93,55],[53,94,127],[53,94,127],[53,92,40],[55,95,127],[53,55,80],[70,97,55],[60,97,50],[60,103,80],[58,101,80],[53,102,80],[53,19,80],[60,255,127],[60,255,127]];
const SND_FLAGS=[7,3,27,7,7,3,27,3,3,7,7,7,7,7,7,7,7,3,3,7,3,3,3,15,7,7,7,3,3,3,3,15,11,7,3,7,7,7,7,7,7,7,7,3,7,3,7,7,27,7,7,3,7,7,7,7,7,7,7,3,3,3,3,3,3,3,3,3,7,7,11,11,3,7,3,3,11,7,3,3,7,7,7,7,0,7,7,7,15,7,31,7,7,3,3,3,3,3,3,27,3,7,3,7,7,7,7,7,7,7,7,7,7,3,27,3,3,3,7,15,7,7,7,7,7,27,3,7,27,7,7,7,7,7,7,11,3,11,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,3,3,3,3,3,3,3,3,3,7,7,7,7,7,15,7,27,7,7,3,3,3,3,7,3,3,3,3,3,3,7,3,7,3,7,3,3,3,3,4,4,7,3,7,7,3,7,7,27,7,3,0,31,7,7,3,7,7,7,3,7,7,3,7,7,7,3,7,27,31,3,3,3,3,3,3,3,3,3,7,3,3,3,7,7,7,15,3,3,7,7,4,27,4,7,7,7,3,3,3,3,7,7];
const FRAME_SND=[0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,20,28,0,1,2,0,0,0,34,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,2,0,0,0,0,0,30,15,0,2,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,10,0,0,0,0,0,30,54,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,30,60,0,60,40,0,0,0,0,0,0,0,20,0,60,1,0,0,0,0,9,0,0,0,0,0,0,0,0,0,10,0,11,0,0,0,0,31,25,30,0,0,0,0,0,0,40,0,75,0,0,0,50,0,0,0,0,0,0,0,0,0,80,0,0,0,0,0,0,60,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,12,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,30,0,0,0,0,0,0,0,45,0,0,0,0,0,0,0,0,0,0,0,15,70,0,0,0,0,0,0,0,0,0,0,7,20,0,0,0,0];
const FRAME_SND_BIS=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,65,0,0,0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,35,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,21,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,29,15,0,0,0,0,0,0,0,0,0,0,0,20,0,0,0,0];
const SND_BIS=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,65,0,0,0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,35,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,21,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,29,15,0,0,0,0,0,0,0,0,0,0,0,20,0,0,0,0];
const soundFiles={};D.sounds.forEach(s=>soundFiles[s.i]='sound/'+s.file);
const soundLoop={};D.sounds.forEach(s=>{if(s.loop_len)soundLoop[s.i]=true;});
let audioUnlocked=false;
const sndLog=[]; // {id,prog,note,vol,played} for verification
const sndQueue=[]; // delayed (frame_snd) sounds
const sndVoices={}; // owner -> {id,audio}
let indiceRayWait=0,indiceTrzWait=0;
function stopVoice(owner){
  const v=sndVoices[owner];
  if(v){try{v.audio.pause();}catch(e){} delete sndVoices[owner];}
}
function playSound(id,opt){
  opt=opt||{};
  const owner=opt.owner!==undefined?opt.owner:'ray';
  if(id===0){stopVoice(owner);sndLog.push({id:0,prog:null,played:false,why:'stop'});return;}
  if(!settings.sound||id===undefined||id===null||id<0||id>255)return;
  // original special cases (PlaySnd switch)
  let noteOverride=null,progOverride=null;
  if(id===55||id===57||id===103){sndLog.push({id,prog:null,played:false,why:'dos-no-sample'});return;}
  if(id===15){ // idle voice: only every 3rd trigger actually plays
    indiceRayWait++;
    if(indiceRayWait>2)indiceRayWait=0;
    else{sndLog.push({id,prog:13,played:false,why:'idle-gate'});return;}
  }
  if(owner==='ray'&&id!==15)indiceRayWait=0;
  if(id===80){indiceTrzWait++;if(indiceTrzWait>1)indiceTrzWait=0;
    else{sndLog.push({id,prog:82,played:false,why:'trz-gate'});return;}}
  if(id===14&&opt.subEtat!==undefined){ // wiz/ting note by sub_etat
    const notSndWiz=[0,2,4,5,7,9,11,12];
    const k=opt.subEtat-24;
    if(k>=0&&k<8)noteOverride=HARD_SND[14][0]+notSndWiz[k];
  }
  if(id===47&&level&&level.world===5)progOverride=HARD_SND[170][1];
  if(id===53&&opt.type===238)noteOverride=HARD_SND[0][0];
  const entry=HARD_SND[id];
  const prog=progOverride!==null?progOverride:entry[1];
  const note=noteOverride!==null?noteOverride:entry[0];
  // duplicate suppression: same sound for same owner unless flag 4 (retrigger)
  const prev=sndVoices[owner];
  if(prev&&prev.id===id&&!(SND_FLAGS[id]&4)&&!prev.audio.paused&&!prev.audio.ended){
    sndLog.push({id,prog,played:false,why:'duplicate'});return;
  }
  // interrupt previous voice of this owner when it carries flag 8
  if(prev&&prev.id!==id&&(SND_FLAGS[prev.id]&8))stopVoice(owner);
  if(prog===255||!soundFiles[prog]){
    sndLog.push({id,prog:prog===255?null:prog,note,played:false,why:prog===255?'prog-none':'prog-not-in-demo-bank'});
    return;
  }
  // distance volume (get_vol_snd) when flag 1 and a position is given
  let volSnd=127;
  if((SND_FLAGS[id]&1)&&opt.x!==undefined&&level){
    volSnd=127-Math.floor((Math.abs(opt.y-(player.y+40))+Math.abs(opt.x-(player.x+10)))>>2);
    volSnd=Math.max(0,Math.min(127,volSnd));
  }
  const volume=Math.max(0,Math.min(1,(volSnd/127)*(entry[2]/127)));
  // get_pan_snd: pan 0..127 from screen x of the sound source
  let pan=64;
  if(opt.x!==undefined&&level){const sx=opt.x-cam.x;pan=sx>416?127:sx>=-96?Math.floor((sx+96)/4):0;
    pan=Math.max(0,Math.min(127,pan));}
  const delay=opt.now?0:(FRAME_SND[id]||0);
  const fire=()=>{
    try{
      const a=new Audio(soundFiles[prog]);
      a.volume=volume;
      a.playbackRate=Math.pow(2,(note-53)/12);
      if(soundLoop[prog])a.loop=true;
      if(settings.stereo&&pan!==64&&/^https?:$/.test(location.protocol)){
        try{window._rayAC=window._rayAC||new (window.AudioContext||window.webkitAudioContext)();
          const src=window._rayAC.createMediaElementSource(a);
          const pn=window._rayAC.createStereoPanner();pn.pan.value=(pan-64)/64;
          src.connect(pn);pn.connect(window._rayAC.destination);}catch(e){}
      }
      const pr=a.play();if(pr)pr.catch(()=>{});
      sndVoices[owner]={id,audio:a};
      sndLog.push({id,prog,note,vol:Math.round(volume*100)/100,pan,played:true});
      if(SND_BIS[id]){ // chained second sound after frame_snd_bis frames
        sndQueue.push({at:tick+(FRAME_SND_BIS[id]||0),id:SND_BIS[id],opt:Object.assign({},opt,{now:true})});
      }
    }catch(e){sndLog.push({id,prog,played:false,why:'audio-error'});}
  };
  if(delay>0)sndQueue.push({at:tick+delay,fire});
  else fire();
}
function updateSoundQueue(){
  for(let i=sndQueue.length-1;i>=0;i--){
    if(tick>=sndQueue[i].at){
      const q=sndQueue.splice(i,1)[0];
      if(q.fire)q.fire();else playSound(q.id,q.opt);
    }
  }
}
addEventListener('pointerdown',()=>{audioUnlocked=true;},{once:true});
addEventListener('keydown',()=>{audioUnlocked=true;},{once:true});

// ---------- input ----------
const KEYMAP={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',
  ControlLeft:'jump',ControlRight:'jump',Space:'jump',KeyZ:'jump',
  AltLeft:'fist',AltRight:'fist',KeyC:'fist',KeyX:'face',Enter:'enter',Escape:'esc',KeyP:'esc'};
addEventListener('keydown',e=>{
  if(panelOpen){if(e.code==='Escape'){e.preventDefault();togglePanel(false);}return;}
  const k=KEYMAP[e.code];if(!k)return;
  e.preventDefault();
  if(e.repeat)return;
  if(!keys[k])onPress(k);
  keys[k]=true;
});
addEventListener('keyup',e=>{const k=KEYMAP[e.code];if(k){e.preventDefault();keys[k]=false;onRelease(k);}});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='game'&&!panelOpen){screen='pause';menuSel=0;}});
cv.addEventListener('contextmenu',e=>e.preventDefault());
// round 9: Game Boy style touch controls. D-pad is one sliding surface
// (diagonals allowed for climb/crawl), action buttons track pointers
// individually so direction+jump+fist can be held at the same time.
const KEY_EL={left:'t-left',right:'t-right',up:'t-up',down:'t-down',
  jump:'t-jump',fist:'t-fist',face:'t-face',esc:'t-pause'};
function setKey(key,down){
  const el=document.getElementById(KEY_EL[key]);
  if(el)el.classList.toggle('on',!!down);
  if(down&&!keys[key])onPress(key);
  if(!down&&keys[key])onRelease(key);
  keys[key]=!!down;
}
function markTouch(){touchMode=true;document.body.classList.add('touch');}
function bindButton(id,key){
  const el=document.getElementById(id);if(!el)return;
  const pointers=new Set();
  const sync=()=>setKey(key,pointers.size>0);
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
(function bindDpad(){
  const pad=document.getElementById('dpad');if(!pad)return;
  const pointers=new Map(); // pointerId -> {left,right,up,down}
  function dirsFor(e){
    const r=pad.getBoundingClientRect();
    const dx=(e.clientX-(r.left+r.width/2))/(r.width/2);
    const dy=(e.clientY-(r.top+r.height/2))/(r.height/2);
    const dead=0.28;
    return{left:dx<-dead,right:dx>dead,up:dy<-dead,down:dy>dead};
  }
  function sync(){
    const u={left:false,right:false,up:false,down:false};
    pointers.forEach(d=>{for(const k in u)u[k]=u[k]||d[k];});
    for(const k in u)setKey(k,u[k]);
  }
  pad.addEventListener('pointerdown',e=>{e.preventDefault();markTouch();
    try{pad.setPointerCapture(e.pointerId);}catch(_){}
    pointers.set(e.pointerId,dirsFor(e));sync();});
  pad.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    e.preventDefault();pointers.set(e.pointerId,dirsFor(e));sync();});
  const off=e=>{e.preventDefault();pointers.delete(e.pointerId);sync();};
  pad.addEventListener('pointerup',off);
  pad.addEventListener('pointercancel',off);
  pad.addEventListener('lostpointercapture',off);
  pad.addEventListener('contextmenu',e=>e.preventDefault());
})();
if(matchMedia('(pointer:coarse)').matches)document.body.classList.add('touch');
cv.addEventListener('pointerdown',e=>{
  const r=cv.getBoundingClientRect();
  tapAt((e.clientX-r.left)/r.width*VW,(e.clientY-r.top)/r.height*VH);
});
function onRelease(k){
  if(k==='jump'&&screen==='game'){if(player.vy<-3*PHYS.jump/6.9&&!player.helico)player.vy*=0.55;player.helicoOn=false;player.jumpHeld=false;}
}

const TITLE_MENU=['start','options','credits'];
function optionRows(){return[
  ['music',settings.music?'on':'off'],['sound',settings.sound?'on':'off'],
  [settings.stereo?'stereo':'mono',''],['back','']];}
function onPress(k){
  if(screen==='title'){
    if(k==='up'){menuSel=(menuSel+TITLE_MENU.length-1)%TITLE_MENU.length;playSound(68);}
    if(k==='down'){menuSel=(menuSel+1)%TITLE_MENU.length;playSound(68);}
    if(k==='enter'||k==='jump'||k==='fist'){playSound(69);activateTitle();}
  }else if(screen==='options'){
    const rows=optionRows();
    if(k==='up'){menuSel=(menuSel+rows.length-1)%rows.length;playSound(68);}
    if(k==='down'){menuSel=(menuSel+1)%rows.length;playSound(68);}
    if(k==='left'||k==='right'||k==='enter'||k==='jump'||k==='fist'){
      if(menuSel===0)settings.music=!settings.music;
      else if(menuSel===1){settings.sound=!settings.sound;if(settings.sound)playSound(69);else for(const k2 in sndVoices)stopVoice(k2);}
      else if(menuSel===2)settings.stereo=!settings.stereo;
      else{screen='title';menuSel=1;}
      if(menuSel<3)playSound(68);
    }
    if(k==='esc'||k==='face'){screen='title';menuSel=1;playSound(77);}
  }else if(screen==='credits'){
    if(k==='esc'||k==='enter'||k==='jump'||k==='fist'||k==='face'){screen='title';menuSel=2;}
    if(k==='down')creditY-=24; if(k==='up')creditY+=24;
  }else if(screen==='levels'){
    if(k==='up'){levelSel=(levelSel+D.levels.length)%(D.levels.length+1);playSound(68);}
    if(k==='down'){levelSel=(levelSel+1)%(D.levels.length+1);playSound(68);}
    if(k==='enter'||k==='jump'||k==='fist'){
      if(levelSel>=D.levels.length){screen='title';menuSel=0;}
      else{playSound(69);startLevel(levelSel,true);}
    }
    if(k==='esc'||k==='face'){screen='title';menuSel=0;playSound(77);}
  }else if(screen==='game'){
    if(k==='esc'){screen='pause';menuSel=0;for(const k2 in sndVoices)stopVoice(k2);sndQueue.length=0;playSound(68);}
    if(k==='jump')player.jumpPressed=true;
    if(k==='fist')player.fistPressed=true;
    if(k==='face')player.facePressed=true;
  }else if(screen==='pause'){
    if(k==='up'){menuSel=(menuSel+2)%3;playSound(68);}
    if(k==='down'){menuSel=(menuSel+1)%3;playSound(68);}
    if(k==='esc'||k==='face'){screen='game';playSound(69);}
    if(k==='enter'||k==='jump'||k==='fist'){
      if(menuSel===0){screen='game';playSound(69);}
      else if(menuSel===1){screen='levels';levelSel=levelIdx;playSound(69);}
      else{screen='title';menuSel=0;playSound(77);}
    }
  }else if(screen==='complete'){
    if(k==='enter'||k==='jump'||k==='fist'){
      if(levelIdx+1<D.levels.length)startLevel(levelIdx+1,false);
      else screen='levels';
    }
    if(k==='esc'||k==='face')screen='levels';
  }else if(screen==='gameover'){
    if(k==='enter'||k==='jump'||k==='fist'||k==='esc'||k==='face')screen='levels';
  }
}
function activateTitle(){
  if(menuSel===0){screen='levels';levelSel=0;}
  else if(menuSel===1){screen='options';menuSel=0;}
  else{screen='credits';creditY=VH;}
}
function tapAt(x,y){
  if(screen==='title'){
    TITLE_MENU.forEach((m,i)=>{const my=112+i*22;
      if(y>my-8&&y<my+18&&Math.abs(x-160)<90){menuSel=i;playSound(69);activateTitle();}});
  }else if(screen==='levels'){
    const i=Math.floor((y-32)/18);
    if(i>=0&&i<=D.levels.length){levelSel=i;onPress('enter');}
  }else if(screen==='options'){
    const i=Math.floor((y-62)/24);
    if(i>=0&&i<4){menuSel=i;onPress('enter');}
  }else if(screen==='pause'){
    const i=Math.floor((y-84)/22);
    if(i>=0&&i<3){menuSel=i;onPress('enter');}
  }else if(screen==='credits'||screen==='complete'||screen==='gameover'){onPress('enter');}
}

// ---------- level / object state ----------
let level=null,levelIdx=0,palette=null,palIdx=0,objects=[],cam={x:0,y:0};
let lives=3,tings=0,cages=0,cagesTotal=0,boss=null;
let continues=9,gele=0,worldCages={},bonusTaken=new Set(),save1=null,fixonT=0;
let eauState=null,sko=null,windForce=0;
const player={x:0,y:0,vx:0,vy:0,w:20,h:48,dir:1,onGround:false,state:'idle',
  animFrame:0,animTick:0,hp:2,maxHp:2,invuln:0,charge:0,helico:false,superHelico:0,climb:false,
  jumpPressed:false,fistPressed:false,facePressed:false,faceT:0,deadT:0,spawnX:0,spawnY:0,
  punchT:0,landT:0,slippery:false,inWater:false,checkpoint:null};
let fist=null,particles=[],floaters=[];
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
  const labelIdx=labels.map(l=>offToIdx[l]!==undefined?offToIdx[l]:0);
  const pool=(!!(flags&F.Always)&&![219,222,221].includes(o[0]))||o[1]<=-64||o[2]<=-64||(o[0]===157&&o[7]===0);
  return{idx:i,type:o[0],x:o[1],y:o[2],homeX:o[1],homeY:o[2],des:o[3],eta:o[4],
    main:o[5],sub:o[6],initMain:o[5],initSub:o[6],
    hp:o[7],initHp:o[7],offsetBX:o[8],offsetBY:o[9],offsetHY:o[10],follow:o[11],
    link:o[12],initCmd:o[14]||0,hitSprite:o[15],flags1:o[16],flags,cmds,labelIdx,
    state:stateOf(level.world,o[4],o[5],o[6]),frame:0,ftick:0,animDone:false,
    alive:true,spawned:!pool,pool,dir:-1,vx:0,vy:0,t:0,hitT:0,active:false,
    cmdPc:0,cmdTimer:0,cmdWaitAnim:0,testFlag:false,flip:false,stateSoundPlayed:false,
    crumbleT:0,dead:false,respawnT:0,detect:false,followEnabled:!!(o[16]&32)};
}
function startLevel(idx,reset){
  for(const k in sndVoices)stopVoice(k);sndQueue.length=0;indiceRayWait=0;indiceTrzWait=0;
  levelIdx=idx;level=D.levels[idx];palIdx=0;palette=level.palettes[0]; // moteur.c: actualize_palette(0) at level start
  if(reset){lives=3;tings=0;cages=0;continues=9;worldCages={};bonusTaken=new Set();save1=null;
    player.fistGold=false;player.fistSpeed=0;player.fistPower=1;player.magicSeed=false;
    player.hp=2;player.maxHp=2;}
  cagesTotal=level.objects.filter(o=>o[0]===58).length;
  cages=worldCages[level.world]||0;
  // INIT_RAY: hp/maxHp and tings carry across levels; super-helico cleared;
  // magic seed cleared except when entering JUNGLE/RAY9 (tarayzan level)
  player.superHelico=0;if(!(level.world===1&&level.file==='RAY9.LEV'))player.magicSeed=false;
  player.vx=player.vy=0;player.invuln=0;player.deadT=0;
  player.checkpoint=null;fist=null;particles=[];floaters=[];boss=null;gele=0;windForce=0;
  eauState=null;sko=null;fixonT=300;
  player.faceT=0;player.charge=0;player.punchT=0;player.standingOn=null;player.climbing=false;
  player.grapin=null;player.hang=false;player.helicoOn=false;player.winT=0;player.plantT=0;
  const spawn=level.objects.find(o=>o[0]===99);
  if(spawn){player.spawnX=spawn[1]+14;player.spawnY=spawn[2]+16;}
  else{player.spawnX=104;player.spawnY=8;} // MUSIC/RAY7: no RAY_POS; CLE_SOL/PANCARTE at top-left (derived)
  player.x=player.spawnX;player.y=player.spawnY;player.dir=1;
  objects=level.objects.map((o,i)=>makeObject(o,i));
  for(const o of objects){if(bonusTaken.has(levelIdx+':'+o.idx)){o.alive=false;o.spawned=false;}}
  save1={tings,poingGold:!!player.fistGold,poingSpeed:player.fistSpeed||0,palIdx,
    x:player.spawnX,y:player.spawnY};
  // link groups (chain via link index)
  for(const o of objects){
    o.group=[];let cur=o,guard=0;
    while(cur&&guard++<objects.length){o.group.push(cur);if(cur.link===cur.idx)break;cur=objects[cur.link];}
    o.hasGendoor=o.group.some(g=>g.type===164);
  }
  // Objects linked to a generating door stay dormant until the door is
  // touched (collision.c unleashMonsterHost); the door itself is invisible.
  for(const o of objects){
    if(o.hasGendoor&&o.type!==164&&!o.pool){o.spawned=false;o.dormant=true;}
  }
  cam.x=clamp(player.x-VW/2,0,Math.max(0,level.w*16-VW));
  cam.y=clamp(player.y-VH/2,0,Math.max(0,level.h*16-VH));
  screen='game';
}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function blockTypeAt(px,py){return blockAt(level,Math.floor(px/16),Math.floor(py/16)).type;}
// BlockType enum (public format docs): 1 change-dir,2-7 slopes,8 damage,9 bounce,
// 10 water,11 exit,12 climb,13 water-no-splash,14 passthrough,15 solid,16 seed,
// 18-23 slippery slopes,24 spikes,25 cliff,30 slippery
const SOLID=new Set([15,25,30]);
const SLOPE={2:[0,16],3:[16,0],4:[0,8],5:[8,16],6:[16,8],7:[8,0],
  18:[0,16],19:[16,0],20:[0,8],21:[8,16],22:[16,8],23:[8,0]};
const SLIPPERY=new Set([18,19,20,21,22,23,30]);
function slopeSurfaceY(bx,by,px){
  const b=blockAt(level,bx,by);const s=SLOPE[b.type];if(!s)return null;
  const f=clamp((px-bx*16)/16,0,1);
  return by*16+16-(s[0]+(s[1]-s[0])*f);
}
function groundHeightAt(px,py,oneWay){
  const bx=Math.floor(px/16);
  for(let by=Math.floor((py-10)/16);by<Math.floor((py+26)/16)+1;by++){
    const b=blockAt(level,bx,by);
    if(SOLID.has(b.type))return{y:by*16,type:b.type};
    const sy=slopeSurfaceY(bx,by,px);
    if(sy!==null)return{y:sy,type:b.type};
    if(b.type===14&&oneWay)return{y:by*16,type:14};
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
function objBox(o){
  // ZDC boxes when the type has them, else frame box inset by offsets
  const s=objFrameSize(o);
  const ref=D.type_zdc[o.type];
  if(ref&&ref[1]>0){
    const boxes=[];
    for(let i=0;i<ref[1];i++){
      const z=D.zdc_boxes[ref[0]+i];if(!z)continue;
      boxes.push({x:o.x+z[0],y:o.y+z[1],w:z[2],h:z[3],flags:z[4],layer:z[5]});
    }
    if(boxes.length)return boxes;
  }
  const fr=objFrameRect(o)||[0,0,s.w,s.h];
  return[{x:o.x+fr[0]+4,y:o.y+fr[1]+4,w:Math.max(8,s.w-8),h:Math.max(8,s.h-6),flags:3,layer:255}];
}
function overlapBox(px,py,pw,ph,b){return px+pw>b.x&&px<b.x+b.w&&py+ph>b.y&&py<b.y+b.h;}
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
  if(st.sound)playSound(st.sound,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY,subEtat:sub,type:o.type});
  return true;
}
function spawnPool(type,x,y,main,sub){
  const o=objects.find(q=>q.type===type&&!q.spawned&&q.alive);
  if(!o)return null;
  o.spawned=true;o.x=x;o.y=y;o.homeX=x;o.homeY=y;o.t=0;o.cmdPc=0;o.cmdTimer=0;
  if(main!==undefined)setObjState(o,main,sub);
  else setObjState(o,o.initMain,o.initSub);
  return o;
}
function despawn(o){o.spawned=false;o.x=-32000;o.y=-32000;o.vx=o.vy=0;}

// ---------- object command interpreter (ObjCommands) ----------
// Command types from public format docs: 0 LEFT,1 RIGHT,2 WAIT,3 UP,4 DOWN,
// 5 SUBSTATE,6 SKIP,8 STATE,9 PREPARELOOP,10 DOLOOP,11 LABEL,12 GOTO,13 GOSUB,
// 14 RETURN,15/16 BRANCH,17 TEST,18 SETTEST,19 WAITSTATE,20 SPEED,21 X,22 Y,
// 23-29 reserved label-offset jumps,30 NOP,31/32 SKIPTRUE/FALSE,33 INVALID(loop)
function speedScale(v){return v/16;} // SET_X_SPEED: ETA speed is fixed-point /16 (proven)
function runCommands(o){
  if(!(o.flags&F.ReadCmds)||!o.cmds.length)return;
  if(o.cmdTimer>0){o.cmdTimer--;applyCmdMove(o);return;}
  if(o.cmdWaitAnim>0){
    if(o.animDone){o.cmdWaitAnim--;if(o.cmdWaitAnim>0){o.frame=0;o.animDone=false;}else o.cmdPc++;}
    applyCmdMove(o);return;
  }
  let guard=0;
  while(guard++<40){
    if(o.cmdPc>=o.cmds.length){o.cmdPc=0;break;}
    const c=o.cmds[o.cmdPc],type=c[0],arg=c[1]||0;
    if(type===0||type===1||type===3||type===4){ // LEFT/RIGHT/UP/DOWN for arg frames
      o.cmdDir=type===0?-1:type===1?1:0;
      o.cmdDirY=type===3?-1:type===4?1:0;
      if(o.cmdDir)o.dir=o.cmdDir;
      o.flip=o.dir>0;
      o.cmdTimer=Math.max(1,arg);o.cmdPc++;break;
    }else if(type===2){o.cmdDir=0;o.cmdDirY=0;o.cmdTimer=Math.max(1,arg);o.cmdPc++;break;} // WAIT
    else if(type===30){o.cmdDir=0;o.cmdDirY=0;o.cmdTimer=Math.max(1,arg);o.cmdPc++;break;} // NOP wait
    else if(type===5){setObjState(o,o.main,arg);o.cmdPc++;}
    else if(type===8){setObjState(o,arg,o.sub);o.cmdPc++;}
    else if(type===19){o.cmdWaitAnim=Math.max(1,arg);o.frame=0;o.animDone=false;o.cmdPc++;break;} // WAITSTATE
    else if(type===11){o.cmdPc++;} // LABEL
    else if(type===17){ // TEST
      const kind=arg,val=c[2]||0;
      if(kind===0)o.testFlag=(o.flip===(val===1));
      else if(kind===1)o.testFlag=(Math.random()*(val+1))<1;
      else if(kind===2)o.testFlag=val===1?(player.x>o.x+o.offsetBX):(player.x<=o.x+o.offsetBX);
      else if(kind===3)o.testFlag=(o.main===val);
      else if(kind===4)o.testFlag=(o.sub===val);
      else if(kind===70)o.testFlag=(o.detectFlag||0)>0; // detect_zone_flag
      else if(kind===71)o.testFlag=!!o.hurtByFist; // hurtbyfist flag
      else if(kind===72)o.testFlag=!!(o.flags&F.ReadCmds); // read_commands flag
      else o.testFlag=false;
      o.cmdPc++;
    }
    else if(type===18){o.testFlag=arg===1;o.cmdPc++;}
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
      o.vx=(c[2]>127?c[2]-256:c[2]); // GO_SPEED: raw px/frame (DO_ONE_CMD)
      o.vy=(c[3]>127?c[3]-256:c[3]);
      if(o.vx)o.dir=o.vx>0?1:-1,o.flip=o.dir>0;
      o.cmdTimer=Math.max(1,arg);o.cmdPc++;break;
    }
    else if(type===21){o.x=arg*100+(c[2]||0);o.cmdPc++;}
    else if(type===22){o.y=arg*100+(c[2]||0);o.cmdPc++;}
    else if(type===6){o.cmdPc+=1+arg;}
    else if(type===31){o.cmdPc+=o.testFlag?1+arg:1;}
    else if(type===32){o.cmdPc+=!o.testFlag?1+arg:1;}
    else if(type===33){o.cmdPc=0;break;} // INVALID = loop back
    else{o.cmdPc++;}
  }
  applyCmdMove(o);
}
function findLabel(o,id){
  for(let i=0;i<o.cmds.length;i++)if(o.cmds[i][0]===11&&o.cmds[i][1]===id)return i;
  return -1;
}
function applyCmdMove(o){
  if(o.cmdTimer<=0&&o.cmdWaitAnim<=0)return;
  const st=o.state;
  if(o.cmdDir){
    const sp=st?speedScale(o.cmdDir>0?st.right:st.left):0;
    o.vx=o.cmdDir*Math.max(0.35,Math.abs(sp));
  }else if(o.cmdDirY){
    o.vy=o.cmdDirY*((o.type===1||o.type===10)?2:1); // DO_ONE_CMD_UPDOWN platform/fish +-2
  }
  // SPEED command velocity persists during its timer (o.vx/o.vy already set)
}

// ---------- object update ----------
function advanceAnim(o){
  if(!o.state)return;
  const g=getDES(level.world,o.des);const a=g&&g.des.anims[o.state.anim];
  if(!a)return;
  const spd=o.state.animSpeed&15; // DO_ANIM horloge[anim_speed & 15]
  if(spd===0)return;
  o.ftick++;
  if(o.ftick>=spd){
    o.ftick=0;
    const rev=o.state.flags&16; // ReverseAnimation flag bit4
    if(rev){o.frame--;if(o.frame<0){o.animDone=true;
      // DO_ANIM: EOA always follows next_main/next_sub, commands or not
      if(!setObjState(o,o.state.nextMain,o.state.nextSub))o.frame=a.frames-1;
    }}
    else{o.frame++;if(o.frame>=a.frames){o.animDone=true;
      if(o.state.nextMain===o.main&&o.state.nextSub===o.sub)o.frame=0;
      else if(!setObjState(o,o.state.nextMain,o.state.nextSub))o.frame=0;
    }}
  }
}
function objCenter(o){return{x:o.x+o.offsetBX,y:o.y+o.offsetBY};}
function updateObject(o){
  if(!o.alive||!o.spawned)return;
  if(o.type===99||o.type===164||o.type===158)return; // spawn/door/swapper handled elsewhere
  const c=objCenter(o);
  const near=Math.abs(c.x-(cam.x+VW/2))<VW/2+190&&Math.abs(c.y-(cam.y+VH/2))<VH/2+170;
  o.active=near||!!(o.flags&F.KeepActive);
  o.detectFlag=o.detectFlag||0;
  { // SET_DETECT_ZONE_FLAG: front zone by facing; flag 0->1->2..20 cycle
    const dz=o.detectZone||160;
    const front=o.flip?(player.x+10>=c.x&&player.x+10<c.x+dz):(player.x+10<=c.x&&player.x+10>c.x-dz);
    const inZone=front&&Math.abs(player.y+24-c.y)<110;
    if(inZone){o.detectFlag=o.detectFlag===0?1:o.detectFlag===1?2:(o.detectFlag+1>=20?2:o.detectFlag+1);}
    else o.detectFlag=0;
    o.detect=o.detectFlag>0;
  }
  if(o.hitT>0)o.hitT--;
  if(!o.active){
    if((o.flags&F.KillOutside)&&o.pool)despawn(o);
    return;
  }
  o.t++;
  if(o.dyingT>0){o.dyingT--;advanceAnim(o);o.y+=o.vy;o.vy+=0.3;
    if(o.dyingT===0)defeatObject(o);return;}
  advanceAnim(o);
  const prevVx=o.vx,prevVy=o.vy;
  o.vx=KEEP_VX_TYPES.has(o.type)?prevVx:0; // projectiles/fruit/notes keep velocity
  if(!(o.flags&F.InstantY))o.vy=prevVy; else o.vy=0;
  runCommands(o);
  // type-specific behaviour (evidence: type flags + ETA + commands; see report)
  const t=o.type;
  if(t===12){ // CHASSEUR1 hunter: shoot balle pool when player in detect zone
    o.dir=player.x<c.x?-1:1;o.flip=o.dir>0;
    if((o.sub===11||o.sub===2||o.sub===22)&&o.frame===2&&o._tirF!==tick&&Math.sign(player.x-c.x)===o.dir){o._tirF=tick; // DO_TIR in shoot states
      const b=spawnPool(13,c.x+(o.dir>0?6:-86),c.y-58,2,2);
      if(b){b.dir=o.dir;b.flip=o.dir>0;b.cmdPc=0;b.cmdTimer=0;
        // balle commands choose direction by TEST ray x; force initial velocity
        b.vx=o.dir*2.2;}
      playSound(24,{owner:'obj'+o.idx,x:c.x,y:c.y});
    }
  }else if(t===10){ // DO_PYRANHA: GO_UP/DOWN speed_y=+-2 via commands; splash on surface crossing
    if(o.main===0&&o.sub===0&&o.vy===0)o.vy=o.cmdDirY?o.cmdDirY*2:-2;
    if(o.y<o.homeY-56)o.vy=2; if(o.y>o.homeY+8)o.vy=-2;
    if(Math.abs(o.y-o.homeY)<3&&o._spl!==Math.floor(o.t/90)){o._spl=Math.floor(o.t/90);spawnPool(19,c.x-40,c.y-42);}
  }else if(t===70){ // trompetteWind (trumpet.c): box in FRONT, w+92, h/2+2, force +-7
    if(o.windTimer>0)o.windTimer--;
    const a2=(o.sub===6&&o.frame>=10)||o.sub===7;
    const blowing=o.main===0&&(((o.sub===2&&o.frame>=10)||o.sub===4)||a2);
    if(blowing){
      o.windTimer=100;
      const fr=objFrameRect(o)||[0,0,40,60];
      let wx=o.x+fr[0],wy=o.y+fr[1];const ww=fr[2]+92,wh=(fr[3]>>1)+2;
      wx+=o.flip?-(16-fr[2]):-(76+fr[2]); wy+=(wh>>2);
      if(overlapBox(player.x,player.y,player.w,player.h,{x:wx,y:wy,w:ww,h:wh})){
        let f=7; if((!o.flip&&!a2)||(o.flip&&a2))f=-7;
        windForce+=f;
        if(player.mainEtat!==5)player.vx+=f*0.03; // decalage_en_cours=wind<<8, scaled
      }
    }
    // DoTrompetteRaymanZDD: in zone, cooldown 0, idle/walk -> label 5 (blow)
    if(o.detectFlag===1&&!(o.windTimer>0)&&o.main===0&&o.sub===0){
      const li=findLabel(o,5);if(li>=0){o.cmdPc=li;o.cmdTimer=0;o.cmdWaitAnim=0;}
    }
    if(o.main===0&&o.sub===1){o.vy=-8;o.cmdDir=0;o.cmdTimer=9999;} // death fall
  }else if(t===26){ // CRUMBLE_PLAT handled in platform collision; respawn timer
    if(o.crumbleT>0){o.crumbleT--;if(o.crumbleT===0){o.x=o.homeX;o.y=o.homeY;o.spawned=true;}}
  }else if(t===150){ updateSkops(o,c); }else if(t===37){ // DO_TARZAN: at sub4 throws magic seed (graine pool)
    if(o.main===0&&o.sub===4&&!o._threw&&!player.magicSeed){
      o._threw=true;
      const g=spawnPool(38,c.x,c.y+50,2,2);
      if(g){g.vy=-2;g.vx=1;} // seed flight speed_x=1 speed_y=-2
      setObjState(o,0,3);o.vy=-4;
    }
  }else if(t===165){ // DO_PTI_ESQUIVE: duck fist when it approaches facing him
    if(fist&&!fist.returning&&Math.abs(fist.x-c.x)<70&&Math.abs(fist.y-c.y)<40
       &&((o.main===0&&(o.sub===0||o.sub===2))||o.main===1)&&fist.dir!==o.dir){
      o.vx=0;o.vy=0;setObjState(o,0,15);o.cmdTimer=30;
    }else if(o.main===0&&o.sub===16)setObjState(o,0,17);
  }else if(t===130){ // DO_BLKTOON_EYES_CMD: keep x speed, flip on sign change
    const sp=o.state?speedScale(o.dir>0?o.state.right:o.state.left):0;
    if(sp&&o.vx&&Math.sign(sp)!==Math.sign(o.vx))o.flip=!o.flip;
    else if(sp)o.vx=o.dir*Math.abs(sp);
  }else if(t===157){ updateEau(o,c); }else if(t===197){ // DO_MEDAILLON_TOON frame sounds
    if(o.sub>=32&&o.sub<=37){
      if(o.frame===41&&o._medF!==41)playSound(192,{owner:'obj'+o.idx,x:c.x,y:c.y});
      if(o.frame===64&&o._medF!==64)playSound(193,{owner:'obj'+o.idx,x:c.x,y:c.y});
      o._medF=o.frame;
    }else if(o.sub===38){o.alive=false;o.spawned=false;}
  }else if(t===219||t===222){ // corde/cordebas follow pierre-a-corde stone
    const stone=objects.find(q=>q.type===220&&q.alive);
    if(stone){o.spawned=true;o.y=stone.y+(t===222?150:(o.x<stone.x?112:120));o.x=stone.x+(t===222?0:(o.x<stone.x?-30:30));}
  }else if(t===221){ // cfumee rope dust follows Rayman head while stone falls
    const stone=objects.find(q=>q.type===220&&q.alive);
    if(stone&&stone.hp!==0){o.spawned=true;o.x=player.x-30;o.y=player.y-98;}
  }else if(t===220){ // DO_PAC_COMMAND: starts falling when Rayman under it
    if(o.hp===0&&player.x>o.x-47&&player.x<o.x+186){o.hp=10;setObjState(o,2,4);}
  }else if(t===64){ /* DO_AUTO_SCROLL handled in updateAutoScroll */ }else if(t===57){ // STALAG: drop stonechips
    if(o.detectFlag===1&&Math.abs(player.y-c.y)<170&&!(o._stalCd>tick)){o._stalCd=tick+150;spawnPool(79,c.x-16,c.y);}
  }else if(t===44||t===121){ // CLASH/ECLAIR moving hazard (commands)
  }else if(PLATFORM_TYPES.has(t)){
    // TYPE_PLATFORM moves only via its commands (DO_ONE_CMD); no invented bob
    // MOVE_PLAT/LIFTPLAT/BB1_PLAT move via commands/SPEED/UP
  }
  if(FRUIT_TYPES.has(t)){
    // DO_FALLING_OBJ_CMD / move_fruit_in_water (collision.c)
    if(o.sub===9){ // crushed a badguy -> REINIT_OBJECT (back to hanging spot)
      o.x=o.homeX;o.y=o.homeY;o.vx=0;o.vy=0;o.cmdPc=0;o.cmdTimer=0;
      setObjState(o,o.initMain,o.initSub);
    }else if(o.main===0&&(o.sub===13||o.sub===15)){
      // floating in water; riding (follow) switches 13->15, speed from Rayman dir
      const riding=player.standingOn===o;
      if(o.sub===13&&riding)setObjState(o,0,15);
      if(o.sub===15){
        if(t===134&&!riding){setObjState(o,0,13);o.vx=0;}
        else if(riding)o.vx=((keys.right?1:0)-(keys.left?1:0))*(Math.abs(o.state.right||16)/16);
        // unridden non-134 fruit keeps drifting (move_fruit_in_water)
        if(o.vx!==0){
          const aheadX=o.x+o.offsetBX+(o.vx>0?22:-22);
          if(isSolidPx(aheadX,o.y+16)){setObjState(o,0,13);o.vx=0;}
        }
      }
      o.vy=0;
    }else if(o.main===2){
      // falling: crush TYPE_BADGUY1 below (DO_OBJ_COLLISIONS)
      for(const g of objects){
        if(g.type!==0||!g.alive||!g.spawned||g.dyingT>0)continue;
        if(g.main===2||(g.main===0&&g.sub===3))continue;
        const gb=objBox(g)[0];
        if(o.vy>0.5&&overlapBox(o.x+10,o.y+20,20,14,gb)){
          setObjState(g,0,4);g.dyingT=40;g.vx=0;g.vy=0;g.followEnabled=true;
          if(player.standingOn===o)player.standingOn=null;
          setObjState(o,o.main,9);o.vx=0;o.vy=0;
          break;
        }
      }
    }
  }
  // gravity for MoveOnBlock objects not command-floating
  const gravMode=o.state?o.state.gravity:0;
  if((o.flags&F.MoveOnBlock)&&gravMode>0&&!o.cmdDirY){
    // DO_PESANTEUR modes: 1 every3f, 2 every4f, 3 approach+1, 4 approach-2, 6 every2f
    o._gravT=(o._gravT||0)+1;
    if(gravMode===3)o.vy+=(o.vy>1?-0.5:o.vy<=0?0.5:0);
    else if(gravMode===4)o.vy+=(o.vy<-2?0.5:o.vy>=-1?-0.5:0);
    else{const period=gravMode===1?3:gravMode===2?4:gravMode===6?2:3;
      if(o._gravT%period===0)o.vy=Math.min(o.vy+1,8);}
    o.vy=clamp(o.vy,-8,8);
  }
  // integrate
  o.x+=o.vx;o.y+=o.vy;
  if(o.flags&F.MoveOnBlock){
    const feetY=o.y+o.offsetBY, cx=o.x+o.offsetBX;
    const gh=groundHeightAt(cx,feetY-4,false);
    const floatingFruit=FRUIT_TYPES.has(t)&&o.main===0&&(o.sub===13||o.sub===14||o.sub===15);
    if(!floatingFruit&&gh&&feetY>gh.y&&feetY-gh.y<20&&o.vy>=0){
      if(FRUIT_TYPES.has(t)&&o.main===2){
        // DO_FRUIT_REBOND: bounce speed_y=-5 (riding -3), x friction, slope push
        if(prevVy>0.8)playSound(YING_TYPES.has(t)?140:45,{owner:'obj'+o.idx,x:cx,y:feetY});
        o.y=gh.y-o.offsetBY;
        o.vy=player.standingOn===o?-2.7:-4.5;
        if(o.vx>0)o.vx=Math.max(0,o.vx-0.5);else if(o.vx<0)o.vx=Math.min(0,o.vx+0.5);
        if(Math.abs(o.vx)<0.45)o.vx=0;
        if(SLOPE[gh.type])o.vx+=(SLOPE[gh.type][1]>SLOPE[gh.type][0]?-0.8:0.8);
      }else{
        if(prevVy>2.2&&t===47)playSound(200,{owner:'obj'+o.idx,x:cx,y:feetY});
        o.y=gh.y-o.offsetBY;o.vy=0;
      }
    }
    if((o.flags&F.Uturn)&&o.cmdDir){
      const ahead=o.dir>0?cx+18:cx-18;
      if(isSolidPx(ahead,c.y)||!groundHeightAt(ahead,feetY-4,false)){
        o.dir*=-1;o.flip=o.dir>0;o.cmdDir=o.dir;
      }
    }
    // die/fall in water; plum floats instead (DO_FALLING_OBJ_CMD main2+water -> 0/14)
    const bt=blockTypeAt(cx,feetY-2);
    if((bt===10||bt===13)&&PLUM_TYPES.has(t)&&o.main===2){
      setObjState(o,0,14); // anim14, state sound 47 splash, then EOA -> 0/13 float
      o.y=(Math.floor((o.y+o.offsetBY)/16)*16)-o.offsetBY+7;
      o.vy=0;o.vx*=0.4;
      spawnPool(19,cx-40,feetY-42);
    }else if((bt===10||bt===13)&&(o.flags&F.DieInWater)&&!(o.flags&F.Always))defeatObject(o,true);
  }
  if((t===13||t===151)&&o.spawned&&(isSolidPx(c.x,c.y)||isSolidPx(c.x,c.y+10)))despawn(o); // balle hits wall/floor
  if((o.flags&F.KillOutside)&&o.pool&&Math.abs(c.x-player.x)>560)despawn(o);
  if(o.y>level.h*16+160&&o.pool)despawn(o);
  // effect pools auto-despawn after animation
  if(t===79&&o.spawned&&isSolidPx(c.x,c.y+6)){spawnPool(83,c.x-80,c.y-96);despawn(o);}
  if(POOL_TYPES.has(t)&&o.animDone&&o.t>8)despawn(o);
}
function updateEau(o,c){
  // DO_EAU_QUI_MONTE / ACTIVE_L_EAU (collision.c)
  const main=o.initHp===255;
  if(level.world===1){
    if(main){
      if(o.hp>0){o.hp--;if(o.hp===1||player.magicSeed){o.hp=0;
        o.param=130;o.y=(level.h*16)+(200-10)-o.offsetBY;o.x=cam.x-o.offsetBX;o.spawned=true;
        let n=1;for(const q of objects){if(q.type===157&&q!==o&&n<=3){
          q.spawned=true;q.alive=true;q.x=o.x+101*n;q.y=o.y;q.param=130;setObjState(q,0,n);n++;}}
        eauState={active:true};
      }}
      else if(o.param>40||o.iframes===1){
        if(tick%2===0&&o.y+o.offsetBY>=cam.y+120)o.y-=1;
        if(o.param>0)o.param--;
        for(const q of objects)if(q.type===157&&q!==o&&q.spawned)q.y=o.y;
        o.x=cam.x-o.offsetBX;
        let n=1;for(const q of objects){if(q.type===157&&q!==o&&q.spawned){q.x=o.x+101*n;n++;}}
      }
      // rising water kills on contact with surface
      if(eauState&&eauState.active&&player.y+player.h>o.y+o.offsetBY+6&&player.deadT===0){
        player.hp=-1;killPlayer('drown');}
    }
  }else if(level.world===3){
    // world3: water follows pierre-a-corde; sinks slowly while stone hp!=0
    const stone=objects.find(q=>q.type===220);
    if(main){o.spawned=true;
      if(stone&&stone.hp!==0&&o.y<level.h*16+120){o._subSpd=(o._subSpd||0)+14;
        if(o._subSpd>16){o._subSpd-=16;o.y+=1;}}
      o.x=cam.x-o.offsetBX;
      let n=1;for(const q of objects){if(q.type===157&&q!==o){q.spawned=true;q.alive=true;
        q.x=o.x+101*n;q.y=o.y;if(q.sub===0)setObjState(q,0,n);n++;}}
      if(player.y+player.h>o.y+o.offsetBY+10&&o.y<level.h*16&&player.deadT===0&&player.y>o.y){
        player.hp=-1;killPlayer('drown');}
    }
  }else{ // world 4/5: fixed at screen bottom, segments cycle x+-505, sub 0..3
    o.spawned=true;o.alive=true;
    const targetY=cam.y+200-80-o.offsetBY;
    if(o.y<targetY)o.y=targetY;
    const sx=o.x-cam.x;
    if(sx<-166){o.x+=505;setObjState(o,0,(o.sub+1)%4);}
    else if(sx>366){o.x-=505;setObjState(o,0,(o.sub+3)%4);}
  }
}
function updateAutoScroll(){
  // DO_AUTO_SCROLL (moteur.c): hp0 right, hp1 left, hp2 vertical toggle, hp3 eau-linked
  for(const o of objects){
    if(o.type!==64)continue;
    if(o.hp===0&&o.x<=player.x){cam.x=Math.min(cam.x+1,Math.max(0,level.w*16-VW));}
    else if(o.hp===1&&o.x<=player.x){cam.x=Math.max(cam.x-1,0);}
    else if(o.hp===2&&o.y<=player.y){cam.y=Math.max(cam.y-1,0);}
    else if(o.hp===3){
      const eau=objects.find(q=>q.type===157&&q.initHp===255);
      if(!eau||(eau.hp===0&&!(eau.param>0))){
        if(o.y<=player.y&&tick%2===0)cam.y=Math.max(cam.y-1,0);
        if(eau)eau.iframes=2;
      }
    }
  }
}
function updateSkops(o,c){
  // DO_SKO level 10 phases 0-3 (skops.c). Fist does NOT damage hp here;
  // kill flow is level 11 only (not in demo). Phases advance by knock counts.
  boss=o;
  if(!sko)sko={phase:0,frap:0,hit:0,lastAction:0,tremble:0,rayonOn:false,platIdx:0};
  if(o.main===0&&o.sub===1){
    if(o.frame===0&&o._skoF!==0)playSound(172,{owner:'obj'+o.idx,x:c.x,y:c.y});
    if(o.frame===50&&o._skoF!==50)playSound(173,{owner:'obj'+o.idx,x:c.x,y:c.y});
    if(o.frame===100&&o._skoF!==100)playSound(177,{owner:'obj'+o.idx,x:c.x,y:c.y});
    o._skoF=o.frame;
  }
  // player left of boss -> RAY_HIT (skops.c DO_SKO)
  if(o.x+o.offsetBX<player.x+10&&player.deadT===0&&Math.abs(player.y-c.y)<120)hurtPlayer(1,-2.4);
  const knock=o.main===0&&o.sub===4&&o.frame===27&&o._knockF!==tick;
  if(knock){o._knockF=tick;sko.tremble=8;sko.frap++;
    // phase0: knock breaks a rubis platform in order; phase2/3: floor sinks, lave rises
    if(sko.phase===0){const rubis=objects.filter(q=>q.type===188&&q.alive);
      if(rubis.length){const r=rubis[sko.platIdx%rubis.length];sko.platIdx++;
        if(r.sub===7||true)setObjState(r,2,2);}}
    if(sko.phase>=2){for(const q of objects)if(q.type===234)q.y-=6;}
    if(sko.phase===0&&sko.frap>=5){sko.frap=0;sko.hit=0;sko.phase=1;}
    else if(sko.phase===1&&sko.frap>=3){sko.frap=0;sko.phase=2;}
    else if(sko.phase===2&&sko.frap>=5){sko.frap=0;sko.phase=3;}
  }
  // claw (pince type248): sub8 frame65 lance, speed accelerates
  if(o.main===0&&o.sub===8&&o.frame>=60&&!o._pince){
    o._pince=true;const claw=spawnPool(248,c.x-40,c.y-60,3,1);
    if(claw){claw.vx=-3;claw._claw=true;}
    setObjState(o,0,9);
  }
  if(o.sub!==8)o._pince=false;
  // rayon beam in phase>=2 sub7 frame9
  if(sko.phase>=2&&o.main===0&&o.sub===7&&o.frame===9&&!sko.rayonOn){
    sko.rayonOn=true;const r=spawnPool(170,c.x-80,c.y-120);
    if(r){r.vx=player.x<c.x?-1.6:1.6;r._rayon=true;}
    setTimeout(()=>{if(sko)sko.rayonOn=false;},900);
  }
  if(sko.tremble>0)sko.tremble--;
}
function hurtPlayer(dmg,kx,fast){
  if(player.invuln>0||player.deadT>0)return;
  // eta flags &8 gate: hurt/death/win states take no contact damage
  if(['hurt','deathFall','deathDrown','deathSpikes','deathCliff','win','win2','win3'].includes(curAnimName))return;
  player.hp-=dmg;fixonT=300;
  const lowCeil=isSolidPx(player.x+10,player.y-14);
  player.invuln=lowCeil?60:120; // RAY_HIT iframes; squash 60
  const bump=fast?5:2; // bump_speed / fast_bump
  player.vx=(kx!==undefined?Math.sign(kx)*bump:-player.dir*bump);
  player.vy=lowCeil?0:-(bump+1); // speed_y=~bump
  player.hurtT=30;player.climb=false;player.squash=lowCeil;
  if(player.hp<0)killPlayer('hurt');
}
function killPlayer(cause){
  if(player.deadT>0)return;
  player.deathAnim=cause==='drown'?'deathDrown':cause==='spikes'?'deathSpikes':
    cause==='cliff'?'deathCliff':cause==='fall'?'deathFall':'hurt';
  player.deadT=cause==='drown'||cause==='spikes'?70:130;fist=null;player.charge=0;player.punchT=0;playSound(0);fixonT=300;
  spawnPool(143,player.x+player.w/2-80,player.y-40); // NOVA2 burst
}
function respawn(){
  for(const k in sndVoices)stopVoice(k);sndQueue.length=0;
  if(!cheat.infLives)lives--; // round7 infinite-lives extra: death/respawn flow unchanged
  if(lives<0){
    if(continues>0){continues--;lives=3;} // nb_continue=9 (INIT_MOTEUR_BEGIN)
    else{screen='gameover';return;}
  }
  // snifRayIsDead: restore save1 (tings/poing), gold fist downgrades, super cleared,
  // magic seed cleared except JUNGLE/RAY9, iframes 90
  if(save1){tings=save1.tings;
    if(player.fistGold)player.fistGold=false; // poing gold -> normal, speed tier kept
    palIdx=save1.palIdx;palette=level.palettes[palIdx];}
  player.superHelico=0;
  if(!(level.world===1&&level.file==='RAY9.LEV'))player.magicSeed=false;
  player.hp=2;player.maxHp=2;
  const cp=player.checkpoint;
  player.x=cp?cp.x:player.spawnX;player.y=cp?cp.y:player.spawnY;
  player.vx=player.vy=0;player.deadT=0;player.invuln=90;fist=null;gele=0;sko=null;eauState=null;player.grapin=null;player.hang=false;
  for(const o of objects){
    if(bonusTaken.has(levelIdx+':'+o.idx)){o.alive=false;o.spawned=false;continue;}
    if(o.flags&F.Bonus)continue;
    o.alive=true;o.x=o.homeX;o.y=o.homeY;o.hp=o.initHp;o.cmdPc=0;o.cmdTimer=0;o.t=0;
    o.spawned=!o.pool&&!o.dormant;o._grabbed=false;o._threw=false;o._collected=false;
    o._met=false;o._spl=undefined;o._skoF=undefined;o._medF=undefined;o.dyingT=0;o.detectFlag=0;
    o.vx=0;o.vy=0;setObjState(o,o.initMain,o.initSub);
  }
  fixonT=300;
  cam.x=clamp(player.x-VW/2,0,Math.max(0,level.w*16-VW));
  cam.y=clamp(player.y-VH/2,0,Math.max(0,level.h*16-VH));
}
function defeatObject(o,silent){
  if(o.pool){despawn(o);return;}
  if(o.type!==58)o.alive=false;
  if(!silent)playSound(28,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});
  const c=objCenter(o);
  spawnPool(83,c.x-80,c.y-96); // EXPLOSION
  spawnPool(11,c.x-24,c.y-32); // BOUM
  if(o.type===58){ // DoCagePoingCollision: sub12, take_bonus, medaillon gele, 5 lidolpink
    bonusTaken.add(levelIdx+':'+o.idx);
    worldCages[level.world]=(worldCages[level.world]||0)+1;cages=worldCages[level.world];
    setObjState(o,0,12);o.alive=true;o.spawned=true; // broken cage stays visible
    playSound(17,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});
    const m=spawnPool(197,cam.x+160-80,cam.y,0,32+Math.min(5,cages-1));
    if(m){gele=260;m._medF=undefined;} // ALLOCATE_MEDAILLON_TOON freezes field
    for(let i=0;i<5;i++){const l=spawnPool(3,c.x-16+(i-2)*18,c.y-62);if(l){l.vy=-0.8-Math.abs(i-2)*0.2;l.vx=(i-2)*0.7;}}
    const e=spawnPool(59,o.x,o.y);if(e)e.vy=-1.2;
    fixonT=300;
  }
  if(o.type===150){boss=null;} // level10 boss is not killed by fist (skops.c)
  // chance of 1UP / health from ONEUP_ALWAYS pool is not evidenced; skip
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
  hang:[5,0],hangSwing:[5,1],
  hurt:[2,8],squash:[0,61],deathFall:[2,9],deathDrown:[3,22],
  deathSpikes:[3,32],deathCliff:[2,31],
  land:[0,8],rollLand:[0,43],win:[0,36],win2:[0,37],win3:[0,38],
  surfStart:[0,41],surf:[0,40],surfStop:[0,42],plant:[3,16]};
const RAY_STATE_BY_MS={};
for(const n in RAY_STATES2)RAY_STATE_BY_MS[RAY_STATES2[n][0]+'/'+RAY_STATES2[n][1]]=n;
let curAnimName='idle',idleWait=0,idleVarIdx=0;
const IDLE_VARS=['idleVar59','idleVar64','idleVar62','idleVar63','idleVar65'];
function rayState(name){const[main,sub]=RAY_STATES2[name]||RAY_STATES2.idle;return stateOf(1,0,main,sub);}
function setAnim(name){
  if(curAnimName!==name){
    const prev=rayState(curAnimName),st=rayState(name);
    curAnimName=name;
    // DO_ANIM ANIMMODE_RESET_IF_NEW: reset frame only when anim index changes
    if(!prev||!st||prev.anim!==st.anim){
      const g=getDES(1,1);const a=st&&g.des.anims[st.anim];
      player.animFrame=(st&&(st.flags&16)&&a)?a.frames-1:0;
      player.animTick=0;
    }
    if(st&&st.sound)playSound(st.sound);
  }
}
function advancePlayerAnim(){
  const st=rayState(curAnimName);if(!st)return;
  const g=getDES(1,1);const a=g.des.anims[st.anim];if(!a)return;
  const spd=st.animSpeed&15; // DO_ANIM: horloge[anim_speed & 15]
  if(player.animFrame>=a.frames)player.animFrame=a.frames-1;
  if(spd===0)return;
  player.animTick++;
  if(player.animTick>=spd){
    player.animTick=0;
    if(st.flags&16){ // reverse animation
      player.animFrame--;
      if(player.animFrame<0){
        const nxt=RAY_STATE_BY_MS[st.nextMain+'/'+st.nextSub];
        if(nxt&&nxt!==curAnimName)setAnim(nxt);else player.animFrame=a.frames-1;
      }
    }else{
      player.animFrame++;
      if(player.animFrame>=a.frames){
        // EOA: follow ETA next_main/next_sub chain (DO_ANIM)
        const nxt=RAY_STATE_BY_MS[st.nextMain+'/'+st.nextSub];
        if(nxt&&nxt!==curAnimName)setAnim(nxt);
        else player.animFrame=0;
      }
    }
  }
}
function updatePlayer(){
  const p=player;
  if(p.deadT>0){p.deadT--;if(p.deadT>70){p.vy+=0.25;p.y+=p.vy;}setAnim(player.deathAnim||'hurt');advancePlayerAnim();
    if(p.deadT===0)respawn();return;}
  if(p.invuln>0)p.invuln--;
  if(p.faceT>0)p.faceT--;
  if(p.plantT>0){p.plantT--;if(p.plantT===0){ // DO_GROWING_PLATFORM at last frame, reuse oldest
    let n=objects.find(q=>q.type===39&&!q.spawned);
    if(!n){const planted=objects.filter(q=>q.type===39&&q.spawned);
      planted.sort((a,b)=>(a._plantTick||0)-(b._plantTick||0));n=planted[0];}
    if(n){n.spawned=true;n.alive=true;n.x=p.x+p.w/2-40;n.y=p.y+p.h-118;n.vx=0;n.vy=0;
      n.followEnabled=true;n._plantTick=tick;setObjState(n,0,38);}
  }}
  if(p.hurtT>0)p.hurtT--;
  if(p.landT>0)p.landT--; if(p.walkOffT>0)p.walkOffT--;
  if(p.winT>0){p.winT--;advancePlayerAnim();if(p.winT===0)screen='complete';return;}
  if(p.superHelico>0)p.superHelico--;
  const feetType=blockTypeAt(p.x+p.w/2,p.y+p.h-2);
  const bodyType=blockTypeAt(p.x+p.w/2,p.y+p.h/2);
  p.inWater=[10,13].includes(feetType); // rayfallsinwater: feet tile only
  const onClimb=bodyType===12||feetType===12;
  const move=(keys.right?1:0)-(keys.left?1:0);
  p.running=!!(keys.face&&move&&p.onGround); // button3: run while moving, face/plant when still
  if(move&&p.onGround&&Math.abs(p.vx)>1.1&&Math.sign(p.vx)!==move&&!keys.down)p.turnT=22;
  if(p.turnT>0)p.turnT--;
  if(move&&!p.climb)p.dir=move;
  const wasGround=p.onGround,prevVy=p.vy;
  if(p.climb){
    p.vx=move*PHYS.climb;p.vy=((keys.down?1:0)-(keys.up?1:0))*PHYS.climb; // liane speed_y=+-1
    if(move)p.dir=move;
    if(p.jumpPressed){p.climb=false;p.vy=-4.6*PHYS.jump/6.9;p.jumpPressed=false;} // vine jump speed_y=-3 scaled
    if(!onClimb&&!keys.up&&!keys.down)p.climb=false;
    if(p.onGround&&keys.down)p.climb=false;
  }else{
    const maxSpeed=keys.down&&p.onGround?PHYS.crawl:(p.running?PHYS.run:PHYS.walk); // ETA walk32/16=2, run48/16=3, crawl16/16=1
    const accel=p.onGround?(p.slippery?PHYS.accel*0.3:PHYS.accel):PHYS.accel*1.2;
    if(p.slippery&&p.onGround){const gh=groundHeightAt(p.x+10,p.y+p.h,true);
      if(gh&&SLOPE[gh.type])p.vx+=(SLOPE[gh.type][1]>SLOPE[gh.type][0]?-0.06:0.06)*((gh.type>=18&&gh.type<=19)?1.5:1);} // x_accel +-4/+-6
    if(move)p.vx=clamp(p.vx+move*accel,-Math.max(maxSpeed,Math.abs(p.vx)),Math.max(maxSpeed,Math.abs(p.vx)));
    else p.vx*=p.onGround?(p.slippery?0.985:0.6):0.94;
    if(Math.abs(p.vx)<0.02&&!move)p.vx=0;
    // gravity by ETA gravity mode: jump mode1, fall mode2, helico mode3, super mode6
    p.helico=false;
    if(!p.onGround&&p.superHelico>0){
      // RAY_HELICO super: flag (no timer); double-tap jump rises, else slow descent
      p.helico=true;
      if(p.superRise>0){p.superRise--;p.vy=Math.max(p.vy-0.2,-2.4);}
      else p.vy=Math.min(p.vy+0.05,PHYS.superHelico);
    }
    else if(!p.onGround&&p.helicoOn&&p.helicoT>0){
      // helico: re-press jump in air, helico_time=50 frames max
      p.helico=true;p.helicoT--;
      p.vy=Math.min(p.vy+0.04,PHYS.helico);
      if(p.helicoT===0)p.helicoOn=false;
    }else{
      p.vy+=p.vy<0?PHYS.gravityUp:PHYS.gravityDown; // DO_PESANTEUR modes, calibrated to speed_y=-5 jump
      p.vy=clamp(p.vy,-(PHYS.jump+2.1),PHYS.maxFall);
    }
    if(p.jumpPressed){
      if(p.onGround){p.vy=-PHYS.jump;p.onGround=false;p.helicoOn=false;p.jumpHeld=true;p.rolling=Math.abs(p.vx)>PHYS.run*2.6/3;spawnPool(208,p.x+p.w/2-64,p.y+p.h-64);}
      else if(p.superHelico>0){ // double-tap within 20f rises (ray_between_clic)
        if(p.lastJumpTap&&tick-p.lastJumpTap<20)p.superRise=26;
        p.lastJumpTap=tick;p.helicoOn=true;}
      else if(!p.onGround&&p.vy>-1){p.helicoOn=true;p.helicoT=50;} // re-press in air
      else if(onClimb){p.climb=true;p.vy=0;p.vx=0;playSound(9);}
      p.jumpPressed=false;
    }
    if(onClimb&&keys.up&&!p.onGround){p.climb=true;p.vy=0;playSound(9);}
  }
  // poing.c: ground charge 5..63, damage=charge>>4+1 (gold +2, cap 6);
  // fist speed tiers 5/8/11 by poing level; air fist charge fixed 32, no charging
  if(keys.fist&&!fist&&p.faceT<=0&&p.onGround)p.charge=Math.min(PHYS.chargeMax,(p.charge||5)+PHYS.chargeRate);
  if(keys.fist&&!fist&&!p.onGround&&p.fistPressed)p.charge=Math.round(PHYS.chargeMax*32/63);
  p.fistPressed=false;
  if(!keys.fist&&p.charge>0&&!fist){
    const charge=Math.max(5,p.charge);
    const tier=p.fistSpeed||0;
    fist={x:p.x+p.w/2+p.dir*14,y:p.y+18,
      vx:p.dir*[5,8,11][Math.min(2,tier)]*PHYS.fistSpeed,t:0,power:charge/PHYS.chargeMax,charge,
      damage:Math.min(6,(charge>>4)+1+(p.fistGold?2:0)),
      dir:p.dir,returning:false,boum:false,hit:new Set()};
    if(p.onGround)p.vx-=p.dir*charge*0.004; // decalage recoil
    playSound(53);p.charge=0;p.punchT=18;p.throwAir=!p.onGround;setAnim(p.throwAir?'airThrow':'throwFist');
  }
  if(p.punchT>0)p.punchT--;
  if(p.facePressed){p.facePressed=false;
    if(p.magicSeed&&p.onGround&&!p.standingOn&&!move){ // plant: still, main0 subs; seed NOT consumed
      p.faceT=40;p.plantT=38;setAnim('plant');playSound(10);
    }else if(p.onGround&&!fist&&!move){p.faceT=80;setAnim('face');
      for(const o of objects)if(o.type===0&&o.detectFlag>0&&o.dir!==p.dir){ // DoBadGuy1RaymanZDD face reaction
        setObjState(o,0,2);const li=findLabel(o,p.dir>0?7:8);if(li>=0){o.cmdPc=li;o.cmdTimer=0;o.cmdWaitAnim=0;}}}}
  if(p.grapin){const g=p.grapin;
    g.av+=Math.sin(g.angle)*0.004;g.av*=0.995;g.angle+=g.av;
    g.len+=(98-g.len)*0.03; // rope length tends to 95-100
    p.x=g.x+Math.sin(g.angle)*g.len-10;p.y=g.y+Math.cos(g.angle)*g.len-24;
    p.vx=Math.cos(g.angle)*g.av*g.len;p.vy=-Math.sin(g.angle)*g.av*g.len;
    setAnim('hangSwing');
    if(p.jumpPressed){p.grapin=null;p.vy-=2;p.jumpPressed=false;}
    else if(keys.down)p.grapin=null;
    advancePlayerAnim();updateFist();updateParticles();updateInteractions();
    cam.x+=(clamp(p.x+p.w/2-VW/2,0,Math.max(0,level.w*16-VW))-cam.x)*0.22;
    cam.y+=(clamp(p.y+p.h/2-VH/2,0,Math.max(0,level.h*16-VH))-cam.y)*0.22;
    return;
  }
  // integrate X with wall collision (head/feet points)
  p.x+=p.vx;
  if(p.vx>0&&(isSolidPx(p.x+p.w,p.y+12)||isSolidPx(p.x+p.w,p.y+p.h-8))){
    p.x=Math.floor((p.x+p.w)/16)*16-p.w-0.01;p.vx=0;}
  if(p.vx<0&&(isSolidPx(p.x,p.y+12)||isSolidPx(p.x,p.y+p.h-8))){
    p.x=(Math.floor(p.x/16)+1)*16+0.01;p.vx=0;}
  // BlocksRay objects act as walls
  for(const o of objects){
    if(!o.alive||!o.spawned||!(o.flags&F.BlocksRay))continue;
    for(const b of objBox(o)){
      if(overlapBox(p.x,p.y+6,p.w,p.h-12,b)){
        if(p.vx>0)p.x=b.x-p.w-0.01;else if(p.vx<0)p.x=b.x+b.w+0.01;
        p.vx=0;
      }
    }
  }
  p.x=clamp(p.x,0,level.w*16-p.w);
  // integrate Y
  const prevBottom=p.y+p.h;
  p.y+=p.vy;p.onGround=false;p.slippery=false;p.standingOn=null;
  if(p.vy>=0){
    let best=null;
    for(const sx of[p.x+3,p.x+p.w/2,p.x+p.w-3]){
      const gh=groundHeightAt(sx,p.y+p.h,true);
      if(gh&&gh.y>=prevBottom-6&&(!best||gh.y<best.y))best=gh;
    }
    if(best&&p.y+p.h>=best.y&&prevBottom<=best.y+16){
      if(!wasGround&&prevVy>2.6){p.landT=14;p.justLanded=true;if(prevVy>5)spawnPool(208,p.x+p.w/2-64,best.y-64);playSound(level.world===5?242:19);}
      p.y=best.y-p.h;p.vy=0;p.onGround=true;p.slippery=SLIPPERY.has(best.type);
      if(best.type===9){p.vy=-PHYS.spring;p.onGround=false;playSound(249);} // ressort: jump -5 then -3, scaled
      // (no seed block type exists in demo levels; planting is via magic seed + face button)
    }
    // object platforms: follow_enabled objects (flags1 bit 0x20) incl. plum,
    // nenuphar, punaise, herse pencils, rubis (load.c follow_enabled)
    for(const o of objects){
      if(!o.alive||!o.spawned||!(PLATFORM_TYPES.has(o.type)||o.followEnabled))continue;
      const fr=objFrameRect(o);if(!fr)continue;
      const widen=FRUIT_TYPES.has(o.type)?2:0; // SET_RAY_DIST: fruit x-=2,w+=4
      const top=FRUIT_TYPES.has(o.type)?o.y+o.offsetHY:o.y+fr[1];
      const left=o.x+fr[0]-widen,right=left+fr[2]+widen*2;
      if(p.x+p.w>left+3&&p.x<right-3&&prevBottom<=top+14&&p.y+p.h>=top&&p.y+p.h<=top+24){
        if(o.type===26){ // CRUMBLE_PLAT: shake then fall, respawn later
          o.crumbleT=o.crumbleT||46;
          if(o.crumbleT<40)o.x=o.homeX+((tick%4<2)?1:-1);
          if(o.crumbleT===1){o.spawned=false;o.crumbleT=300;o.x=o.homeX;continue;}
        }
        if(o.type===27){p.vy=-PHYS.spring*9.6/9.2;p.onGround=false;setObjState(o,2,3);playSound(level.world===4?19:242);continue;}
        if(!wasGround&&prevVy>3.4)playSound(level.world===1||level.world===4?19:242);
        const dy=top-p.h-p.y;
        p.y=top-p.h;p.vy=0;p.onGround=true;p.standingOn=o;
        p.x+=o.vx||0; // carry by moving platform
        p.y+=o.vy||0;
      }
    }
  }else{
    if(isSolidPx(p.x+p.w/2,p.y)||isSolidPx(p.x+3,p.y)||isSolidPx(p.x+p.w-3,p.y)){
      p.y=(Math.floor(p.y/16)+1)*16+0.01;p.vy=0;}
  }
  if(p.y>level.h*16+30){p.hp=-1;killPlayer('fall');p.deadT=Math.min(p.deadT,42);}
  // CAN_RAY_HANG_BLOC: airborne, facing a ledge with clear space above -> hang 5/0
  if(!p.onGround&&!p.climb&&!p.hang&&p.vy>=-1&&p.deadT===0){
    const hx=p.dir>0?p.x+p.w+2:p.x-2;
    if(isSolidPx(hx,p.y+16)&&!isSolidPx(hx,p.y-4)&&!isSolidPx(p.x+10,p.y-4)){
      p.hang=true;p.vx=0;p.vy=0;p.y=Math.floor((p.y+16)/16)*16-16;
    }
  }
  if(p.hang){
    p.vx=0;p.vy=0;
    if(keys.down||(move&&move!==p.dir))p.hang=false;
    else if(p.jumpPressed){p.hang=false;p.vy=-6.4*PHYS.jump/6.9;p.jumpPressed=false;}
    else if(keys.up){p.hang=false;p.y-=18;p.vy=-2;}
  }
  if(wasGround&&!p.onGround&&p.vy>=0&&!p.climb&&p.deadT===0){p.walkOffT=6;p.rolling=Math.abs(p.vx)>2.85;}
  // tile effects
  const bt=blockTypeAt(p.x+p.w/2,p.y+p.h-2),bt2=blockTypeAt(p.x+p.w/2,p.y+p.h/2);
  if(bt===24||bt2===24){p.hp=-1;killPlayer('spikes');}
  else{ // COLL_RAY_PIC: feet, above, sides, two above (unless crouch/tiny)
    const cx=p.x+10,cy=p.y+p.h-2;
    const hurtTiles=[[cx,cy],[cx,cy-16],[cx-14,cy-16],[cx+14,cy-16]];
    if(!keys.down)hurtTiles.push([cx,cy-32],[cx,cy-48]);
    if(hurtTiles.some(([hx,hy])=>blockTypeAt(hx,hy)===8))hurtPlayer(1,-p.dir*2);
  }
  if(bt===11)levelComplete(); // Exit block (feet)
  if(bt===1){/* ChangeDirection block: flip patrol objects nearby (derived) */}
  if(p.inWater&&!p._wasWater){spawnPool(19,p.x+p.w/2-40,p.y+p.h-42);}
  // rayfallsinwater: water is deadly unless riding a follow object (plum)
  if(p.inWater&&!p.standingOn&&p.deadT===0){p.hp=-1;killPlayer('drown');}
  p._wasWater=p.inWater;
  for(const o of objects){
    if(o.type===42&&o.alive&&o.spawned){const c=objCenter(o);
      if(Math.abs(p.x+p.w/2-c.x)<20&&Math.abs(p.y+p.h-c.y)<56){
        if(p.onGround&&p.invuln<=0)levelComplete(); // TEST_SIGNPOST gele -> 3/23 -> change level
        else p.vx=0; // airborne touch only stops horizontal speed
      }}
  }
  // generating door touch -> unleash linked group (goToRay spawn sound 204)
  for(const o of objects){
    if(o.type!==164||!o.alive)continue;
    const c=objCenter(o);
    if(Math.abs(p.x+10-c.x)<34&&Math.abs(p.y+24-c.y)<64){
      o.alive=false;
      for(const g of o.group){
        if(g===o||g.type===164)continue;
        if(g.dormant){g.dormant=false;g.spawned=true;g.alive=true;
          setObjState(g,g.initMain,g.initSub);
          playSound(204,{owner:'obj'+g.idx,x:g.x+g.offsetBX,y:g.y+g.offsetBY});}
      }
    }
  }
  // palette swapper (frame.c DO_SWAP_PALETTE): sub_etat picks pal pair + axis.
  // 0-5 horizontal, 6-11 vertical; ray past object -> pal_a else pal_b.
  const SWAP=[[1,0],[2,0],[2,1],[0,1],[0,2],[1,2]];
  for(const o of objects){
    if(o.type!==158)continue;
    const pair=SWAP[o.sub%6];if(!pair)continue;
    const vertical=o.sub>=6;
    const rayPos=vertical?player.y+player.h:player.x+10;
    const objPos=vertical?o.y+o.offsetBY:o.x+o.offsetBX;
    if(rayPos===objPos)continue;
    const want=rayPos>objPos?pair[0]:pair[1];
    if(want!==palIdx&&level.palettes[want]){palIdx=want;palette=level.palettes[palIdx];}
  }
  // animation state selection (round 4: original main/sub transitions)
  const transient=['land','rollLand','duck','crawlStop','crawlStopRev','crouchUp',
    'turn','turn2','throwFist','airThrow','helicoEnd','superHelicoEnd','win','win2',
    ...IDLE_VARS].includes(curAnimName);
  if(p.hurtT>0)setAnim('hurt');
  else if(p.climb)setAnim(keys.up?'climbUp':keys.down?'climbDown':'climbIdle');
  else if(p.faceT>0)setAnim('face');
  else if(p.charge>0)setAnim(p.onGround?(p.charge<10?'charge':'chargeHold'):'airChargeHold');
  else if(p.punchT>0)setAnim(p.throwAir?'airThrow':'throwFist');
  else if(!p.onGround){
    idleWait=0;
    if(p.superHelico>0&&p.helico)setAnim(curAnimName==='superHelico2'?'superHelico2':'superHelico');
    else if(p.helico)setAnim(curAnimName==='helico2'?'helico2':'helico');
    else if(p.walkOffT>0&&p.vy<2)setAnim(Math.abs(p.vx)>2.85?'runOff':'walkOff');
    else if(p.vy<-0.6)setAnim(p.rolling?'rollJump':'jump');
    else if(p.vy<0.9)setAnim(p.rolling?'rollTop':'jumpTop');
    else setAnim(p.rolling?'rollFall':'fall');
  }
  else if(p.landT>0)setAnim(p.rolling?'rollLand':'land');
  else if(keys.down){
    idleWait=0;
    if(move&&keys.jump)setAnim('crawl'); // PC: down+jump+dir crawls
    else if(move)setAnim('crouch');
    else if(['crouch','duck','crawlStop','crawlStopRev'].includes(curAnimName)){}
    else setAnim('duck');
  }
  else if(p.hang)setAnim('hang');
  else if(p.slippery&&Math.abs(p.vx)>2.2)setAnim('surf'); // RAY_SURF on slippery ground
  else if(p.turnT>0&&move)setAnim(curAnimName==='turn2'?'turn2':'turn');
  else if(Math.abs(p.vx)>2.45){idleWait=0;setAnim('run');}
  else if(Math.abs(p.vx)>0.3){idleWait=0;setAnim('walk');}
  else{
    if(transient&&curAnimName!=='idle'){/* let EOA chain finish to idle */}
    else{
      idleWait++;
      if(idleWait>=500){idleWait-=100;setAnim(IDLE_VARS[idleVarIdx++%IDLE_VARS.length]);}
      else if(!IDLE_VARS.includes(curAnimName))setAnim('idle');
    }
  }
  if(p.onGround&&p.landT===0)p.rolling=false;
  advancePlayerAnim();
  updateFist();
  updateParticles();
  updateInteractions();
  // camera: lookahead + deadzone smoothing (derived)
  const tx=clamp(p.x+p.w/2+p.dir*26-VW/2,0,Math.max(0,level.w*16-VW));
  const ty=clamp(p.y+p.h/2-VH/2,0,Math.max(0,level.h*16-VH));
  cam.x+=(tx-cam.x)*0.22;cam.y+=(ty-cam.y)*0.22;
  if(Math.abs(tx-cam.x)<0.6)cam.x=tx;
  if(Math.abs(ty-cam.y)<0.6)cam.y=ty;
}
function objFrameRect(o){
  const g=getDES(level.world,o.des);if(!g||!o.state)return null;
  const a=g.des.anims[o.state.anim];if(!a)return null;
  return a.fr[Math.min(o.frame,a.fr.length-1)]||[0,0,32,32];
}
function updateFist(){
  const p=player;
  if(!fist)return;
  fist.t++;
  if(!fist.returning){
    fist.x+=fist.vx;
    fist.charge-=Math.abs(fist.vx)*0.18; // charge_decrement range (derived: full charge ~175px)
    if(fist.charge<=0||isSolidPx(fist.x,fist.y)){fist.returning=true;fist.boum=true;fist.vx=0;}
  }else{
    const tx=p.x+p.w/2+p.dir*10,ty=p.y+18,dx=tx-fist.x,dy=ty-fist.y,d=Math.hypot(dx,dy);
    if(d<15){fist=null;return;}
    fist.rspd=Math.min(11,(fist.rspd||1)+0.7); // boum: stop, then accelerate back
    fist.x+=dx/d*fist.rspd;fist.y+=dy/d*fist.rspd;
    return; // returning fist does not hit (is_boum)
  }
  for(const o of objects){
    if(!o.alive||!o.spawned||fist.hit.has(o.idx))continue;
    // DO_POING_COLLISION does NOT check no_collision (cage/platform are punchable);
    // gate is display_prio!=0, hit_points!=0, eta flags & 8.
    if(!o.state||!(o.state.flags&8)||o.hp===0)continue;
    // CHECK_BOX_COLLISION: fist sprite box (~24x18) vs object ZDC box, not a point
    const hit=objBox(o).some(b=>overlapBox(fist.x-12,fist.y-9,24,18,b));
    if(!hit)continue;
    fist.hit.add(o.idx);o.hurtByFist=true;fist.returning=true; // do_boum
    const oc={owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY};
    if(FRUIT_TYPES.has(o.type)){
      // DoFallingObjPoingCollision + make_my_fruit_go_down: sound 44 plum / 139 ying,
      // horizontal accel from fist charge, then main2 falling (plum 2/2, ying-ouye 2/0)
      playSound(YING_TYPES.has(o.type)?139:44,oc);
      // make_my_fruit_go_down: hanging fruit drops straight (no horizontal);
      // already falling & |speed_x|<32: x_accel=(damage[-2 gold])*5+10 fixed-point
      if(o.main===2&&Math.abs(o.vx*16)<32)
        o.vx+=fist.dir*(((fist.damage-(player.fistGold?2:0))*5+10)/16);
      else if(o.main!==2)o.vx=0;
      setObjState(o,2,o.type===6?0:2);
      o.vy=0;o.cmdDir=0;o.cmdDirY=0; // init_obj_in_the_air
      fist.returning=true;
    }
    else if(o.type===58){o.hp-=fist.damage;o.hitT=10;fist.returning=true;
      if(o.hp>0)setObjState(o,0,10); // cage hurt shake
      else defeatObject(o);} // sub12 + medaillon in defeatObject
    else if(o.type===1){ // DoPlatformPoingCollision: only when hit_sprite matches
      if(o.hitSprite===255||o.hitSprite===254)setObjState(o,o.main,fist.dir>0?25:26);
      fist.returning=true;
    }
    else if(o.type===37){ // DoTarzanPoingCollision
      setObjState(o,0,1);o.cmdDir=-1;o.dir=-1;o.flip=false;fist.returning=true;
    }
    else if(o.type===10){ // DoFishPoingCollision
      o.hp-=fist.damage;o.hitT=12;fist.returning=true;
      if(o.hp>0){o.vx=0;o.vy=0;setObjState(o,0,1);}
      else{setObjState(o,0,3);o.dyingT=30;}
      o.cmdDir=o.flip?1:-1;
    }
    else if(o.type===70){ // DoTrumpetPoingCollision: flip toward fist, hurt, label4 / die 0/1
      o.hp-=fist.damage;o.hitT=12;fist.returning=true;
      o.flip=fist.dir<0;o.dir=o.flip?1:-1;
      if(o.hp<=0){setObjState(o,0,1);o.cmdDir=0;o.cmdTimer=9999;}
      else{o.y-=2;const li=findLabel(o,4);if(li>=0){o.cmdPc=li;o.cmdTimer=0;o.cmdWaitAnim=0;}}
    }
    else if(o.type===47){ // DO_STONE_EXPLOSION: punching lava ball explodes it
      playSound(187,oc);fist.returning=true;defeatObject(o,true);
    }
    else if(o.type===90||o.type===93){ // DO_NOTE_TOUCHEE: wrong note -> bonne note flies off
      fist.returning=true;
      if(o.type===90){ // BonneNote: convert to type93 pool behaviour in place
        o.type=93;o.vx=fist.dir*1.6;o.vy=-0.6;o.param=1;setObjState(o,2,3);
      }else{o.vx+=fist.dir*2.2;o.vy=-0.6;o.param=1;}
      playSound(214,oc);
    }
    else if(o.type===91){ // note bomb explodes into bnote fragments
      fist.returning=true;playSound(244,oc);
      for(let i=0;i<8;i++){const b=spawnPool(102,o.x,o.y);
        if(b){b.vx=(i-3.5)*0.7;b.vy=-2.4+Math.abs(i-3.5)*0.4;}}
      o.alive=false;spawnPool(83,o.x+o.offsetBX-80,o.y+o.offsetBY-96);
    }
    else if(o.type===92){fist.returning=true;playSound(214,oc);o.vx+=fist.dir*1.2;}
    else if(o.type===142||o.type===31){ // DoOneUpPoingCollision: fist grabs 1UP (grap)
      playSound(194,oc);fist.returning=true;
      o._grabbed=true; // pulled to Rayman on fist return (see below)
    }
    else if(o.type===150){ // DO_SKO_HIT: fist triggers phase, never damages hp (level 10)
      fist.returning=true;
      if(sko&&sko.phase===0){if(o.sub===0){setObjState(o,0,1);o.frame=81;}
        else if(o.sub===2||o.sub===3)setObjState(o,0,4);}
      else if(sko&&sko.phase===1){o.x+=2;sko.hit++;}
      else if(o.sub===0)setObjState(o,0,1);
    }
    else if(o.hp>0&&o.hp<100&&(o.flags&F.HitRay)){
      if(o.type===12&&!(o.state.flags&1)){fist.returning=true;} // hunter needs eta flags&1
      else{
      o.hp-=fist.damage;o.hitT=12;fist.returning=true;
      if(o.flags&F.PoingSound)playSound(214,oc);
      if([0,9,123,165].includes(o.type)){o.y-=2;
        const li=findLabel(o,fist.dir>0?3:2);if(li>=0){o.cmdPc=li;o.cmdTimer=0;o.cmdWaitAnim=0;}}
      if(o.hp<=0){
        const big=o.state&&(o.state.flags&64);
        if(setObjState(o,0,big?6:3)){o.dyingT=36;o.vy=-8;}
        else defeatObject(o);
        if(o.type===123||o.type===0||o.type===9)spawnPool(130,o.x,o.y); // blacktoon eyes on death (derived for badguy family)
      }
      else if(o.type===12)setObjState(o,0,1); // hunter startle
      else{const big=o.state&&(o.state.flags&64);setObjState(o,2,big?10:2);o.vy=-4;}
      }
    }else if(o.type===140){ // PT_GRAPPIN: grab ring, pendulum balance (main7)
      const c=objCenter(o);
      if(Math.abs(player.y-c.y)<250){
        player.grapin={x:c.x,y:c.y,angle:Math.atan2(player.x+10-c.x,player.y+24-c.y),
          len:Math.min(140,Math.max(60,Math.hypot(player.x+10-c.x,player.y+24-c.y))),
          av:0.02*fist.dir,timer:0};
        fist=null;playSound(194);return;
      }
      fist.returning=true;
    }
    break; // DO_POING_COLLISION stops at first punched object (do_boum)
  }
  // grabbed 1UP follows fist back, collected on arrival
  for(const o of objects){
    if(o._grabbed&&o.alive){
      o.x+=((fist?fist.x:p.x)-o.x-o.offsetBX)*0.35;
      o.y+=((fist?fist.y:p.y)-o.y-o.offsetBY)*0.35;
      if(!fist||Math.abs(o.x+o.offsetBX-(p.x+10))<18&&Math.abs(o.y+o.offsetBY-(p.y+24))<30){
        o._grabbed=false;o.alive=false;lives=Math.min(99,lives+1);fixonT=300;playSound(194);
        floaters.push({x:p.x,y:p.y-14,text:'1up',t:90});
      }
    }
  }
}
function updateParticles(){
  for(const pt of particles){pt.t++;pt.x+=pt.vx;pt.y+=pt.vy||0;}
  particles=particles.filter(pt=>pt.t<200);
  floaters=floaters.filter(f=>--f.t>0);
}
function moveKeys(){return keys.left||keys.right||keys.up||keys.down;}
function updateInteractions(){
  const p=player;
  for(const o of objects){
    if(!o.alive||!o.spawned||o.type===99||o.type===164||o.dormant)continue;
    const boxes=objBox(o);
    const overlap=boxes.some(b=>overlapBox(p.x,p.y,p.w,p.h,b));
    if(!overlap)continue;
    const t=o.type;
    if(t===161&&!o._collected){ // DoWizRaymanCollision: collect anim sub23, >99 -> 1UP
      o._collected=true;setObjState(o,5,23);tings++;fixonT=300;
      playSound(14,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY,subEtat:o.initSub});
      spawnPool(143,o.x+o.offsetBX-80,o.y+o.offsetBY-80);
      if(tings>99){tings-=100;lives=Math.min(99,lives+1);floaters.push({x:p.x,y:p.y-14,text:'1up',t:90});playSound(194);}}
    else if(t===31||t===142){o.alive=false;lives=Math.min(99,lives+1);playSound(194,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});
      spawnPool(143,o.x+o.offsetBX-80,o.y+o.offsetBY-80);
      floaters.push({x:o.x+o.offsetBX,y:o.y+o.offsetBY-30,text:'1up',t:90});}
    else if(t===82){ // DoJaugeUpRaymanCollision: max hp -> 4 and refill, sound 12
      o.alive=false;p.maxHp=4;p.hp=4;playSound(12,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});
      spawnPool(143,o.x+o.offsetBX-80,o.y+o.offsetBY-80);
      floaters.push({x:p.x,y:p.y-14,text:'power',t:80});}
    else if(t===95){ // DoPoingPowerupRaymanCollision: sub7 gold fist, sub14 speed fist
      o.alive=false;
      if(o.initSub===7)p.fistGold=true;
      else if(o.initSub===14)p.fistSpeed=Math.min(2,(p.fistSpeed||0)+1);
      p.fistPower=p.fistGold?2:1;
      playSound(11,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});
      spawnPool(143,o.x+o.offsetBX-80,o.y+o.offsetBY-80);
      floaters.push({x:p.x,y:p.y-14,text:o.initSub===7?'gold fist':'speed fist',t:80});}
    else if(t===2){ // DoPowerupRaymanCollision: energy point heals by its hit_points, sound 8
      o.alive=false;p.hp=Math.min(p.maxHp,p.hp+(o.initHp||1));
      playSound(8,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});
      spawnPool(143,o.x+o.offsetBX-80,o.y+o.offsetBY-80);
      floaters.push({x:p.x,y:p.y-14,text:'power',t:80});}
    else if(t===133){o.alive=false;p.superHelico=1;playSound(213,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});
      floaters.push({x:p.x,y:p.y-14,text:'super helico',t:100});}
    else if(t===42){if(p.onGround)levelComplete();}
    else if(t===164){/* handled below (door has no collision box use) */}
    else if(t===21){ // DO_PHOTOGRAPHE_CMD: only when Rayman stands still
      if(!o._met&&p.onGround&&Math.abs(p.vx)<0.1&&!moveKeys()){
        o._met=true;p.checkpoint={x:p.x,y:p.y};
        save1={tings,poingGold:!!p.fistGold,poingSpeed:p.fistSpeed||0,palIdx,x:p.x,y:p.y};
        playSound(40,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});
        floaters.push({x:p.x,y:p.y-16,text:'hello rayman',t:110});}
    }
    else if(t===5){ // TEST_WIZARD/DO_WIZARD: needs 10 tings, deducted over time.
      // Bonus level data is not in demo, so after payment show bonus text (unresolved).
      if(!o._met){o._met=true;
        if(tings>=10){o._pay=10;floaters.push({x:p.x,y:p.y-16,text:'bonus',t:110});}
        else floaters.push({x:p.x,y:p.y-16,text:'10 tings',t:110});}
      if(o._pay>0&&tick%6===0){o._pay--;tings=Math.max(0,tings-1);fixonT=300;}
    }
    else if(t===124){if(!o._met){o._met=true; // DoPancarte: restore entry save, not checkpoint
      if(save1){tings=save1.tings;}
      p.x=p.spawnX;p.y=p.spawnY;p.vx=0;p.vy=0;floaters.push({x:p.x,y:p.y-16,text:'return',t:90});}}
    else if(t===38){o.alive=false;p.magicSeed=true; // DoGraineRaymanCollision
      playSound(10,{owner:'obj'+o.idx,x:o.x+o.offsetBX,y:o.y+o.offsetBY});
      floaters.push({x:p.x,y:p.y-14,text:'seed',t:80});}
    else if((o.flags&F.HitRay)&&p.standingOn!==o&&!(o.dyingT>0)){
      // DO_COLLISIONS: contact always hurts Rayman; no stomp in original.
      // Rubis/herse platforms: standing handled above, side contact still hurts.
      const c=objCenter(o);
      if(t===234){p.hp=-1;killPlayer('fall');} // lave is deadly
      else{
        hurtPlayer(1,p.x<c.x?-2:2,(o.flags&F.BigKnock)!==0);
        if(t===13||t===151||t===79||t===170)despawn(o);
        if(t===91){o.alive=false;spawnPool(83,c.x-80,c.y-96);}
      }
    }
  }
}
function levelComplete(){
  if(screen!=='game'||player.winT>0)return;
  fist=null;player.winT=110;player.vx=0;setAnim('win'); // gele + yeah chain before complete screen
  spawnPool(143,player.x+player.w/2-80,player.y-40);
}

// ---------- rendering ----------
function drawPlayer(){
  const p=player;
  if(p.invuln>0&&Math.floor(tick/4)%2===0&&p.deadT===0&&p.hurtT<=0)return;
  const[main,sub]=RAY_STATES2[curAnimName]||RAY_STATES2.idle;
  const st=stateOf(1,0,main,sub);if(!st)return;
  // object box origin: anchor (80,78) = feet centre of the collision box
  const objX=p.x+p.w/2-80-cam.x,objY=p.y+p.h-78-cam.y;
  drawAnimBox(ctx,1,1,st.anim,p.animFrame,objX,objY,80,palette,'lv'+levelIdx+'p'+palIdx,p.dir>0);
  if(fist){
    const fst=stateOf(1,2,5,fist.returning?2:1); // poing ETA2 5/1 out, 5/2 return
    const fdes=getDES(1,4);const fframes=fdes.des.anims[fst.anim].frames;
    drawAnimBox(ctx,level.world,4,fst.anim,Math.floor(fist.t/3)%fframes,
      fist.x-60-cam.x,fist.y-48-cam.y,60,palette,'lv'+levelIdx+'p'+palIdx,fist.dir>0);
  }
  // no charge bar in original; charge shown by fist animation
}
// Background bande parallax (screen.c Init_Bande/Display_Back_Screen/
// CalCul_Deplacement_Bande + data.c Type_Scroll/Tab_NbBande, Def_Bande table).
// Keyed by world+scroll_fond (ScrollDiffOn path). Bands: [length,divisor,drift,mode]
const BANDE={
 '1_0':{type:0,bands:[[288,2,0,0]]},
 '1_6':{type:1,bands:[[64,2,0,0],[192,4,0,0],[64,2,0,0]],
   sprites:[[64,0,1],[64,120,1],[192,0,3],[192,120,3],[0,153,0],[296,0,0],[296,53,0],[296,141,0]]},
 '2_1':{type:0,bands:[[288,2,0,0]]},
 '3_5':{type:1,bands:[[12,6,0,0],[20,4,0,0],[64,2,0,0],[20,4,0,0],[56,6,0,0],[20,4,0,0],[64,2,0,0],[20,4,0,0],[28,6,0,0],[16,8,0,0]]},
 '4_7':{type:0,bands:[[183,4,4,4],[5,8,0,0],[21,6,0,0],[78,4,0,0],[1,2,0,0]],
   sprites:[[0,147,1],[64,173,1],[128,132,1],[192,112,1],[256,114,1],[320,127,1],[0,222,4],[64,236,4],[128,219,4],[192,227,4]]},
 '5_1':{type:0,bands:[[288,2,0,0]]},
};
let bandeDrift={};
function drawBackground(){
  ctx.fillStyle='#000';ctx.fillRect(0,0,VW,VH);
  const vig=vigCanvas(level.vig,palette,'lv'+levelIdx+'p'+palIdx);
  if(!vig)return;
  const def=BANDE[level.world+'_'+level.scroll_fond]||{type:0,bands:[[vig.h,2,0,0]]};
  // vertical offset (Init_Bande Val_Div/Val_Add + Display_Back_Screen v68)
  let v68=0;
  if(def.type!==1){
    if(vig.h>200){
      let div=Math.floor((16*level.h-200)/(vig.h-200));div=div?div+1:2;
      const add=vig.h-200-Math.floor((16*level.h-200)/div)-1;
      v68=add+Math.floor(cam.y/div);
    }
    v68=Math.max(0,Math.min(vig.h-VH,v68));
  }
  if(def.type===1){
    // vertical columns, each scrolls vertically at cam.y/divisor (wrap by vig.h)
    let x0=0;
    for(const[len,div]of def.bands){
      const off=((Math.floor(cam.y/div)%vig.h)+vig.h)%vig.h;
      for(let y=-off;y<VH;y+=vig.h)
        ctx.drawImage(vig.cv,x0,0,len,vig.h,x0,y,len,vig.h);
      x0+=len;
    }
    if(x0<VW)ctx.drawImage(vig.cv,x0,0,VW-x0,vig.h,x0,0,VW-x0,vig.h);
  }else{
    // horizontal bands, each scrolls at cam.x/divisor (wrap by vig.w); mode 4/5 drift
    let y0=0;
    def.bands.forEach(([len,div,drift,mode],bi)=>{
      let off=Math.floor(cam.x/div);
      if(mode===4||mode===5){
        const k=levelIdx+'_'+bi;
        bandeDrift[k]=(((bandeDrift[k]||0)+(mode===4?drift:-drift)/16)%vig.w+vig.w)%vig.w;
        off+=Math.floor(bandeDrift[k]);
      }
      off=((off%vig.w)+vig.w)%vig.w;
      const sy=y0+v68,sh=Math.min(len,vig.h-sy,VH-y0);
      if(sh>0)for(let x=-off;x<VW;x+=vig.w)
        ctx.drawImage(vig.cv,0,sy,vig.w,sh,x,y0,vig.w,sh);
      y0+=len;
    });
  }
}
function drawScrollSprites(front){
  const def=BANDE[level.world+'_'+level.scroll_fond];
  if(!def||!def.sprites||level.scroll_sprites<0)return;
  const vig=D.vignettes[level.vig];
  def.sprites.forEach(([sx,sy,band],i)=>{
    const b=def.bands[band-1]; // Def_Sprite bande_index is 1-based in data.c table
    if(front!==(band>=4))return;
    let x,y;
    if(def.type===1){
      const div=b?b[1]:2;
      x=sx; y=sy-(((Math.floor(cam.y/div)%vig.h)+vig.h)%vig.h);
      for(let yy=y-vig.h;yy<VH;yy+=vig.h)if(yy>-80)
        drawSpriteRaw(ctx,level.world,level.scroll_sprites,i+1,x,yy,palette,'lv'+levelIdx+'p'+palIdx);
    }else{
      const div=b?b[1]:2;
      x=sx-(((Math.floor(cam.x/div)%vig.w)+vig.w)%vig.w);
      y=sy-Math.max(0,Math.min(vig.h-VH,cam.y>>2));
      for(let xx=x-vig.w;xx<VW;xx+=vig.w)if(xx>-80)
        drawSpriteRaw(ctx,level.world,level.scroll_sprites,i+1,xx,y,palette,'lv'+levelIdx+'p'+palIdx);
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
function displayPrio(o){
  const t=o.type;
  if(PRIO0.has(t))return 0; if(PRIO1.has(t))return 1; if(PRIO2.has(t))return 2;
  if(PRIO3.has(t))return 3; if(PRIO5.has(t))return 5; if(PRIO6.has(t))return 6;
  if(PRIO7.has(t))return 7; if(t===147)return o.hp===0?2:0;
  if(t===99)return o.main===0?0:4; // RAY_POS main0 is_active=0 (objinit.c), not drawn
  return 4;
}
function drawLevel(){
  drawBackground();
  drawScrollSprites(false);
  const atlas=tileAtlas(level,palIdx);
  const bx0=Math.max(0,Math.floor(cam.x/16)),bx1=Math.min(level.w-1,Math.floor((cam.x+VW)/16));
  const by0=Math.max(0,Math.floor(cam.y/16)),by1=Math.min(level.h-1,Math.floor((cam.y+VH)/16));
  for(let by=by0;by<=by1;by++)for(let bx=bx0;bx<=bx1;bx++){
    const b=blockAt(level,bx,by);
    const bi=level.tilemap[b.tile];if(bi<0)continue;
    ctx.drawImage(atlas,(bi%32)*16,Math.floor(bi/32)*16,16,16,
      Math.round(bx*16-cam.x),Math.round(by*16-cam.y),16,16);
  }
  const visible=objects.filter(o=>o.alive&&o.spawned&&displayPrio(o)>0&&
    o.x+o.offsetBX>cam.x-170&&o.x+o.offsetBX<cam.x+VW+170&&
    o.y+o.offsetBY>cam.y-190&&o.y+o.offsetBY<cam.y+VH+190);
  visible.sort((a,b)=>displayPrio(b)-displayPrio(a)||a.idx-b.idx);
  let playerDrawn=false;
  for(const o of visible){
    if(!playerDrawn&&displayPrio(o)<3){drawPlayer();playerDrawn=true;}
    if(!o.state)continue;
    if(o.hitT>0&&Math.floor(tick/3)%2)continue;
    drawAnimBox(ctx,level.world,o.des,o.state.anim,o.frame,
      o.x-cam.x,o.y-cam.y,o.offsetBX,palette,'lv'+levelIdx+'p'+palIdx,o.flip);
  }
  if(!playerDrawn)drawPlayer();
  drawScrollSprites(true);
  for(const f of floaters)drawText(ctx,f.text,f.x-cam.x,f.y-cam.y-(90-f.t)/3,palette,'lv'+levelIdx+'p'+palIdx,false,1,'center');
  drawHUD();
}
function drawHUD(){
  // DISPLAY_FIXE (affiche.c): sbar DES2 sprites, exact coordinates.
  // 27=head+x (16,5); lives digits 28+d at (55,5),(70,5);
  // hp dots 17+hp[1] at (35,27), extra 20+hp[0] at (59,27) when maxHp==4;
  // 56=ting+x (244,5); ting digits at (276,5),(290,5).
  if(fixonT<=0)return;
  const palId='lv'+levelIdx+'p'+palIdx;
  const spr=(i,x,y)=>drawSpriteRaw(ctx,1,2,i,x,y,palette,palId);
  spr(27,16,5);
  const lv=cheat.infLives?99:Math.max(0,Math.min(99,lives));
  spr(28+Math.floor(lv/10),55,5);spr(28+(lv%10),70,5);
  if(player.hp>=0){
    let hp1,hp0;
    if(player.maxHp===4&&player.hp>2){hp1=2;hp0=player.hp-2;}
    else{hp1=Math.max(0,player.hp);hp0=0;}
    spr(17+hp1,35,27);
    if(player.maxHp===4)spr(20+hp0,59,27);
  }
  spr(56,244,5);
  const tg=Math.max(0,Math.min(99,tings));
  spr(28+Math.floor(tg/10),276,5);spr(28+(tg%10),290,5);
}
// ---------- screens ----------
function drawTitle(){
  const vig=vigCanvas(1,D.vignettes[1].pal,'vig1own');
  if(vig)ctx.drawImage(vig.cv,0,0);
  drawBray(ctx,6,Math.floor(tick/6)%8,108,-4,menuPal,false);
  drawText(ctx,'rayman',160,86,menuPal,'menu',true,0.8,'center');
  TITLE_MENU.forEach((m,i)=>{
    const y=122+i*20;
    if(i===menuSel)drawText(ctx,'?',104,y+3,menuPal,'menu',false,0.9);
    drawText(ctx,m,160,y,menuPal,'menu',false,1.1,'center');
  });
  ctx.fillStyle='rgba(255,255,255,.85)';ctx.font='9px sans-serif';ctx.textAlign='center';
  ctx.fillText('1995 DOS demo · HTML remake round 8',160,196);
}
function drawOptions(){
  const vig=vigCanvas(1,D.vignettes[1].pal,'vig1own');if(vig)ctx.drawImage(vig.cv,0,0);
  drawText(ctx,'options',160,26,menuPal,'menu',true,1,'center');
  optionRows().forEach((r,i)=>{
    const y=70+i*24;
    if(i===menuSel)drawText(ctx,'?',70,y+2,menuPal,'menu',false,1);
    drawText(ctx,r[0],92,y,menuPal,'menu',false,1.2);
    if(r[1])drawText(ctx,r[1],216,y,menuPal,'menu',false,1.2);
  });
  ctx.fillStyle='#fff';ctx.font='11px sans-serif';ctx.textAlign='center';
  ctx.fillText('音樂為原版 CD 音軌，本 demo 檔案未包含（見報告未解事項）',160,188);
}
const CREDITS=['credits','','with','','concept :','characters creation :','computer graphics :','design :','animation :',
 'backgrounds creation :','programming :','sound fx and music :','voices :','tests :','project management :','producer :',
 'development :','publisher :','special thanks to the many others','who worked on the project','','see you soon'];
function drawCredits(){
  ctx.fillStyle='#0a0a2e';ctx.fillRect(0,0,VW,VH);
  const vig=vigCanvas(5,D.vignettes[5].pal,'ubi');
  if(vig)ctx.drawImage(vig.cv,0,0);
  CREDITS.forEach((line,i)=>{
    const y=creditY+i*17;
    if(y>-20&&y<VH+10&&line)drawText(ctx,line,160,y,menuPal,'menu',false,1,'center');
  });
  if(!panelOpen)creditY-=0.45;if(creditY<-CREDITS.length*17)creditY=VH;
}
function drawLevels(){
  const vig=vigCanvas(1,D.vignettes[1].pal,'vig1own');if(vig)ctx.drawImage(vig.cv,0,0);
  drawText(ctx,'start',160,6,menuPal,'menu',true,0.7,'center');
  D.levels.forEach((lv,i)=>{
    const y=36+i*17;
    if(i===levelSel)drawText(ctx,'?',14,y,menuPal,'menu',false,0.8);
    drawText(ctx,(lv.world_name+' '+lv.folder+'/'+lv.file.replace('.LEV','')).toLowerCase(),30,y,menuPal,'menu',false,0.72);
  });
  const y=36+D.levels.length*17;
  if(levelSel===D.levels.length)drawText(ctx,'?',14,y,menuPal,'menu',false,0.8);
  drawText(ctx,'back',30,y,menuPal,'menu',false,0.72);
}
function drawPause(){
  drawLevel();
  ctx.fillStyle='rgba(0,0,30,.62)';ctx.fillRect(0,0,VW,VH);
  drawText(ctx,'pause',160,44,palette,'lv'+levelIdx+'p'+palIdx,true,0.9,'center');
  ['resume','levels','quit game'].forEach((m,i)=>{
    const y=92+i*22;
    if(i===menuSel)drawText(ctx,'?',62,y+2,palette,'lv'+levelIdx+'p'+palIdx,false,1);
    drawText(ctx,m,160,y,palette,'lv'+levelIdx+'p'+palIdx,false,1.2,'center');
  });
  ctx.fillStyle='#fff';ctx.font='10px sans-serif';ctx.textAlign='center';
  ctx.fillText('press pause to resume game',160,186);
}
function drawComplete(){
  drawLevel();
  ctx.fillStyle='rgba(0,0,30,.55)';ctx.fillRect(0,0,VW,VH);
  drawText(ctx,'great',160,52,palette,'lv'+levelIdx+'p'+palIdx,true,1,'center');
  drawText(ctx,'tings '+tings+'  cages '+cages+'/'+cagesTotal,160,104,palette,'lv'+levelIdx+'p'+palIdx,false,1.2,'center');
  ctx.fillStyle='#fff';ctx.font='12px sans-serif';ctx.textAlign='center';
  ctx.fillText(levelIdx+1<D.levels.length?'按 Enter / 點畫面進下一關（Esc 回選單）':'按 Enter / 點畫面回關卡選單',160,140);
}
function drawGameOver(){
  ctx.fillStyle='#100';ctx.fillRect(0,0,VW,VH);
  drawBray(ctx,4,20,96,20,menuPal,false);
  drawText(ctx,'game over',160,112,menuPal,'menu',true,0.9,'center');
  ctx.fillStyle='#fff';ctx.font='12px sans-serif';ctx.textAlign='center';
  ctx.fillText('按 Enter / 點畫面回關卡選單',160,160);
}
// ---------- fixed-timestep loop (60 Hz logic, display-rate independent) ----------
let lastTs=0,acc=0;
function step(){
  if(panelOpen)return; // settings open: game paused, progress kept
  tick++;
  updateSoundQueue();
  if(screen==='game'&&gele>0){gele--; // medaillon freeze: only medaillon animates
    for(const o of objects)if(o.type===197&&o.spawned){advanceAnim(o);
      if(o.frame===41&&o._medF!==41)playSound(192,{owner:'obj'+o.idx});
      if(o.frame===64&&o._medF!==64)playSound(193,{owner:'obj'+o.idx});
      o._medF=o.frame;
      if(o.sub===38){o.alive=false;o.spawned=false;gele=0;playSound(61);}}
    if(gele===0){const m=objects.find(q=>q.type===197&&q.spawned);
      if(m){m.alive=false;m.spawned=false;playSound(61);}}
  }else if(screen==='game'){
    updateAutoScroll();
    for(const o of objects)updateObject(o);
    for(const o of objects)if(o._claw&&o.spawned){o.vx+=0.08;if(o.vx>4)despawn(o);}
    updatePlayer();
    if(fixonT>0)fixonT--;
    if(windForce!==0)windForce=0;
  }
}
function frame(ts){
  requestAnimationFrame(frame);
  if(!lastTs)lastTs=ts;
  let dt=ts-lastTs;lastTs=ts;
  if(dt>250)dt=250;
  acc+=dt;
  const STEP=1000/60;
  let n=0;
  while(acc>=STEP&&n<5){step();acc-=STEP;n++;}
  if(n===5)acc=0;
  ctx.clearRect(0,0,VW,VH);
  if(screen==='title')drawTitle();
  else if(screen==='options')drawOptions();
  else if(screen==='credits')drawCredits();
  else if(screen==='levels')drawLevels();
  else if(screen==='game')drawLevel();
  else if(screen==='pause')drawPause();
  else if(screen==='complete')drawComplete();
  else if(screen==='gameover')drawGameOver();
}
requestAnimationFrame(frame);
buildSettingsPanel();
window.__ray={get screen(){return screen;},startLevel,onPress,PHYS,PHYS_DEFS,cheat,togglePanel,
  get panelOpen(){return panelOpen;},
  get player(){return player;},get level(){return level;},keys,
  get objects(){return objects;},get cam(){return cam;},get fist(){return fist;},
  get sndLog(){return sndLog;},playSound,
  get stats(){const st=rayState(curAnimName);return{lives,tings,cages,cagesTotal,palIdx,levelIdx,anim:curAnimName,animIdx:st?st.anim:-1,frame:player.animFrame};},setAnim,
  setScreen(s){screen=s;}};
})();
