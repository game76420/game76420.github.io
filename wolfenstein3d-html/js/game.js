
// ===== Wolfenstein 3D HTML 真3D版（第二階段：遊戲本體）=====
// 規格（使用者指定）：真3D原版地圖長空間、多角度像素堆疊人物、CS操作、
// 選單原版版面改繁體中文、遊戲內容不變、命中以真3D幾何重寫。
// 內容證據：第一階段解析（牆106/精靈436/地圖60/UI132/數位音效46）+ exe 靜態狀態表。
// 推測/derived 之處在報告 ROUND2_REPORT.md ledger 標明。

// ---------- 基本工具 ----------
const clamp=(v,a,b)=>v<a?a:(v>b?b:v);
const lerp=(a,b,t)=>a+(b-a)*t;
const dist2=(x1,z1,x2,z2)=>{const dx=x2-x1,dz=z2-z1;return dx*dx+dz*dz;};
function angNorm(a){while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;}
function angLerp(a,b,t){return a+angNorm(b-a)*clamp(t,0,1);}
let rngState=(Date.now()^0x5f3759df)&0x7fffffff; // 每局不同種子
function rnd(){rngState=(rngState*1103515245+12345)&0x7fffffff;return rngState/0x7fffffff;}
function rndRange(a,b){return a+rnd()*(b-a);}

// ---------- 遊戲狀態 ----------
const G={
  screen:"boot",           // boot/title/menu/episode/difficulty/game/pause/intermission/dead/episodeEnd/help/sound/control/view/save/load/demo
  menuIndex:0, episode:0, difficulty:1, // difficulty 0..3（原版4級，預設第二級）
  levelIndex:0, level:null,
  time:0, levelTime:0, fps:0, fpsCount:0, fpsTimer:0,
  soundOn:true, musicOn:true, viewScale:1, sensitivity:1,
  mouseSensitivity:1, touchSensitivity:1, pitchRatio:0.75, invertY:false,
  leftHand:false, btnScale:1, btnAlpha:1, musicVol:1, sfxVol:1, msgQueue:[],
  minimap:true, // round16仿CS小地圖/round17預設開啟（原版無，操作層追加；已保存選擇優先）
  message:"", messageT:0, redFlash:0, goldFlash:0,
  menuReturn:"menu", menuMessage:"", menuMessageT:0,
  demo:false, levelSettled:false, // B05 結算後禁止存檔刷分
  cheatReturn:"menu", cheatMode:"main", debugMode:false, // round21 密技子選單/除錯模式
  slowMotion:false, borderColor:null, extraVbl:0,
  inGame:false, quickSlot:0, // C08 是否在遊戲中 / C03 快速存檔槽
  stats:{kills:0,killTotal:0,treasure:0,treasureTotal:0,secrets:0,secretTotal:0},
  lastIntermission:null,
};
const P={ // 玩家
  x:29.5,z:57.5,yaw:0,pitch:0,eye:0.55,vy:0,jumpY:0,
  health:100,ammo:8,score:0,lives:3,nextLifeAt:40000,
  weapon:1,bestWeapon:1,chosenWeapon:1,prevWeapon:0,keys:0,crouch:false,crouchT:0,crouchTouch:false, // keys bit0 金 bit1 銀；chosenWeapon B10
  attackT:0,attackFrame:0,attackElapsed:null,attackPending:0,attackShots:0,
  bobT:0,dead:false,god:false,
};
const PAR_TIMES=[ // proven par表 DG 0xae2 (秒, 第1-8關)
 [90,120,120,210,180,180,150,150],[90,210,180,120,240,360,60,180],
 [90,90,150,150,210,150,120,360],[120,120,90,60,270,210,120,270],
 [150,90,150,150,240,180,270,210],[390,240,270,360,300,330,330,510]];
const WEAPONS=[
  {name:"刀",      spriteBase:416,rate:24/70,auto:false,ammo:false,range:1.5},
  {name:"手槍",    spriteBase:421,rate:24/70,auto:false,ammo:true, range:64},
  {name:"機槍",    spriteBase:426,rate:12/70,auto:true, ammo:true, range:64},
  {name:"鏈炮",    spriteBase:431,rate:6/70,auto:true,ammo:true, range:64},
];
// CS化操作追加（原版無蹲/跳，round11 使用者規格，報告揭露）：蹲下視角/命中高度
const EYE_STAND=0.55,EYE_CROUCH=0.34,HEIGHT_STAND=0.9,HEIGHT_CROUCH=0.58;
function playerHeight(){return HEIGHT_STAND+(HEIGHT_CROUCH-HEIGHT_STAND)*(P.crouchT||0);}
function playerCenterY(){return P.jumpY+playerHeight()*0.55;}
// 敵人定義：幀編號 proven（exe 狀態表，見報告）；血量/分數 derived（原版數值）
const ENEMY_TYPES={
  guard:  {name:"守衛", stand:50, walk:[58,66,74,82],   hp:25,  score:100, speed:1.641,patrolSpeed:0.547, drop:"clip"},
  dog:    {name:"軍犬", stand:99, walk:[99,107,115,123],hp:1,   score:200, speed:3.204,patrolSpeed:1.602, drop:null, melee:true},
  ss:     {name:"SS",   stand:138,walk:[146,154,162,170],hp:100, score:500, speed:2.188,patrolSpeed:0.547, drop:"mg"},
  mutant: {name:"變種人",stand:187,walk:[195,203,211,219],hp:45,  score:700, speed:1.641,patrolSpeed:0.547, drop:"clip"},
  officer:{name:"軍官", stand:238,walk:[246,254,262,270],hp:50,  score:400, speed:2.734,patrolSpeed:0.547, drop:"clip"},
};
// Boss：單方向精靈（rotate=0），以正面+鏡像背面+側面輪廓堆疊（derived，見報告）
const BOSS_TYPES={};
let ENEMY_CODE_MAP={};   // plane1 code -> {type,mode:'stand'|'patrol',dir,diff}（查證後填入）
let STATIC_DEFS={};      // plane1 code -> {sprite,block,pickup,...}
let DIGI_MAP={};         // 用途 -> digi index（查證後填入）

// ---------- 載入內嵌資料 ----------
function loadEmbedded(){ // B59 完整性/版本對照（雜湊格式與長度驗證，內容雜湊需 async 不在此宣稱）
  if(typeof EMBEDDED==="undefined"||!EMBEDDED.files)
    throw new Error("內嵌資料 EMBEDDED 缺失");
  G.versionMismatch=!!(window.GAME_VERSION&&EMBEDDED.version&&
    window.GAME_VERSION!==EMBEDDED.version);
  if(G.versionMismatch)console.warn("GAME_VERSION 與 EMBEDDED.version 不一致",
    window.GAME_VERSION,EMBEDDED.version);
  for(const base of ["VSWAP","MAPHEAD","GAMEMAPS","VGAHEAD","VGAGRAPH","VGADICT","AUDIOHED","AUDIOT"]){
    const f=EMBEDDED.files[base];
    if(!f||!f.b64)throw new Error("內嵌檔案缺失："+base);
    if(f.sha256&&!/^[0-9a-f]{64}$/i.test(f.sha256))
      throw new Error("內嵌檔案雜湊格式錯誤："+base);
    const data=b64ToBytes(f.b64);
    if(!data.length)throw new Error("內嵌檔案為空："+base);
    S.files[base]={name:f.name,data,sha256:f.sha256};
  }
  const palRaw=b64ToBytes(EMBEDDED.paletteB64||"");
  if(palRaw.length!==768)throw new Error("調色盤長度錯誤："+palRaw.length);
  S.palette=parsePalette(palRaw);
  parseAll();
  if(S.maps.length!==60||!S.walls.length||!S.sprites.length)
    throw new Error("解析結果不完整（地圖/牆/精靈）");
}

// ---------- 音效（46 數位音效，7000Hz）----------
let AC=null;const digiBuffers={};
let masterGain=null,masterComp=null; // C3 主限幅鏈：所有音源經 compressor
const digiActive=new Set(),digiByIdx={}; // C3 聲道上限 / C4 同類長音單聲道
function audioDest(){
  if(!AC)return null;
  if(!masterGain){
    masterGain=AC.createGain();masterGain.gain.value=0.9;
    if(AC.createDynamicsCompressor){
      masterComp=AC.createDynamicsCompressor();
      masterComp.threshold.value=-12;masterComp.knee.value=18;
      masterComp.ratio.value=12;masterComp.attack.value=0.003;
      masterComp.release.value=0.18;
      masterGain.connect(masterComp);masterComp.connect(AC.destination);
    }else masterGain.connect(AC.destination);
  }
  return masterGain;
}
function ensureAudio(){
  if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}
  if(AC&&!AC._wolfStateHook){AC._wolfStateHook=true; // C14 中斷後自動恢復
    AC.onstatechange=()=>{
      if(!AC)return;
      if(AC.state==="running")updateMusic();
      else if((AC.state==="interrupted"||AC.state==="suspended")&&
              !document.hidden&&!G.audioSuspendedByUs){
        const now=Date.now();
        if(now-(G.audioResumeAt||0)>1500){G.audioResumeAt=now;
          AC.resume().catch(()=>{});}
      }
    };}
  if(AC&&(AC.state==="suspended"||AC.state==="interrupted")&&
     !G.audioSuspendedByUs)AC.resume().catch(()=>{});
  if(AC)updateMusic();
}
const SFX_LOG=[]; // 測試稽核用：記錄實際播放的音效（名稱/digi/音量）
function logSfx(name,i,vol,silent){SFX_LOG.push({name,i,vol:+vol.toFixed(3),t:G.time,
  muted:!G.soundOn||!AC,silent:silent||null});
  if(SFX_LOG.length>400)SFX_LOG.splice(0,SFX_LOG.length-400);}
// C32 GetBonus push 立即數 proven：急救34/鑰匙12/寶物35,36,37,45/鏈炮38；
    // C24 Died push 9 proven。tables.js 後載入覆寫 window.SOUND_NUM，故在此查表。
const SOUND_NUM_EXTRA={pickupKey:12,pickupFirstAid:34,pickupHealth:33,
  pickupTreasure100:35,pickupTreasure500:36,pickupTreasure1000:37,
  pickupTreasure5000:45,pickupTreasure:35,pickupWeapon:30,pickupWeapon3:38,
  pickupAmmo:31,extraLife:44,playerDeath:9};
function soundPriority(name,digiIdx){ // D3：AUDIOT header priority（proven值）
  const num=digiIdx!=null&&window.DIGI_SOUND_NUM?window.DIGI_SOUND_NUM[digiIdx]
    :(SOUND_NUM_EXTRA[name]!=null?SOUND_NUM_EXTRA[name]
      :(window.SOUND_NUM?window.SOUND_NUM[name]:null));
  if(num!=null&&S.audio&&S.audio.adlib&&S.audio.adlib[num]&&
     S.audio.adlib[num].priority!=null)return S.audio.adlib[num].priority;
  return 30; // 無對照編號者 derived 預設
}
const digiPri=new Map(); // src -> {priority,until}
let synthActive=null;    // AdLib channel0 單聲道（D2/D3 derived 仲裁）
function playDigiIdx(i,vol=1,pan=0,name){
  if(!G.soundOn||i==null||i<0||!S.digi[i]||vol<=0.01)return false;
  ensureAudio();if(!AC)return false;
  // D3 priority 仲裁（derived）：低於播放中最高 priority 者丟棄，
  // 高於者停掉較低者。round20 守衛狗叫新成因：警覺音效 priority 皆 50
  // （AUDIOT header proven），舊版同級互停使後到的狗吠（digi1）停掉
  // 守衛喊叫（digi0），畫面只見守衛卻只聽到狗叫；同級改並存
  // （WebAudio 多聲道呈現層，映射/衰減仍依原版證據）。
  const pri=soundPriority(name,i),nowA=AC.currentTime;
  for(const [src,info] of digiPri){
    if(info.until<=nowA){digiPri.delete(src);continue;}
    if(info.priority>pri)return false;
  }
  for(const [src,info] of [...digiPri]){
    if(info.priority<pri){try{src.stop();}catch(e){}digiPri.delete(src);}
  }
  if(!digiBuffers[i]){
    const d=S.digi[i],buf=AC.createBuffer(1,d.data.length,7000),ch=buf.getChannelData(0);
    for(let k=0;k<d.data.length;k++)ch[k]=(d.data[k]-128)/128;
    digiBuffers[i]=buf;
  }
  if(digiActive.size>=12&&vol<0.35)return false; // C3 聲道上限，低優先丟棄
  const dur=digiBuffers[i].duration;
  if(dur>1.2&&digiByIdx[i]){try{digiByIdx[i].stop();}catch(e){}} // C4 長音同類單聲道
  const src=AC.createBufferSource();src.buffer=digiBuffers[i];
  const g=AC.createGain();g.gain.value=clamp(vol,0,1)*(G.sfxVol!=null?G.sfxVol:1);
  let node=g;
  if(AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=clamp(pan,-1,1);g.connect(p);node=p;}
  src.connect(g);node.connect(audioDest());
  digiActive.add(src);if(dur>1.2)digiByIdx[i]=src;
  digiPri.set(src,{priority:pri,until:AC.currentTime+dur});
  src.onended=()=>{digiActive.delete(src);digiPri.delete(src); // C15 節點清理
    if(digiByIdx[i]===src)delete digiByIdx[i];
    try{src.disconnect();g.disconnect();if(node!==g)node.disconnect();}catch(e){}};
  src.start();
  return true;
}
// 原版無 digi 的音效（選單/拾取等，PC/AdLib 合成）：WebAudio 合成短音（derived），
// 不誤用用途 unresolved 的 digi14
const SYNTH_SFX={pickupAmmo:[660,.07],pickupHealth:[520,.09],pickupKey:[880,.12],
  pickupWeapon:[440,.1],playerPain:[160,.12],playerDeath:[110,.4],locked:[140,.1],
  noAmmo:[200,.05],menuMove:[500,.04],menuSelect:[750,.06],weaponSwitch:[380,.05],
  levelStart:[600,.08],jump:[300,.06],shoot_0:[900,.05],pickupTreasure:[990,.1],
  enemyShoot_schabbs:[700,.08],enemyShoot_giftmacher:[300,.15],
  enemyShoot_fettgesicht:[300,.15],  enemyShoot_fakeHitler:[500,.12],rocketBoom:[90,.3],extraLife:[880,.25],
  pickupFirstAid:[580,.1],pickupTreasure100:[990,.1],pickupTreasure500:[1100,.1],
  pickupTreasure1000:[1320,.12],pickupTreasure5000:[1560,.16],pickupWeapon3:[330,.14]}; // C32 音色 derived，編號 proven // 1UP sound44無digi（靜態查證） // B64 bjCheer 改 digi32
function playSynthSfx(name,vol,pan){ // C5 音量 0.06->0.18（受擊0.32）；C6 聲像
  if(!G.soundOn||vol<=0.01)return false;ensureAudio();if(!AC)return false;
  // D3：AdLib SFX 單聲道 priority 仲裁（channel0 保留給音效 proven）
  const pri=soundPriority(name,null);
  if(synthActive&&synthActive.until>AC.currentTime){
    if(synthActive.priority>pri)return false;
    try{synthActive.osc.stop();}catch(e){}
  }
  const [f,dur]=SYNTH_SFX[name]||[440,.06];
  const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime;
  o.type="square";o.frequency.setValueAtTime(f,t);
  o.frequency.exponentialRampToValueAtTime(Math.max(60,f*0.7),t+dur);
  const peak=(name==="playerPain"?0.32:0.18)*vol*(G.sfxVol!=null?G.sfxVol:1);
  g.gain.setValueAtTime(peak,t);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  let node=g;
  if(AC.createStereoPanner&&pan){const p=AC.createStereoPanner();
    p.pan.value=clamp(pan,-1,1);g.connect(p);node=p;}
  o.connect(g);node.connect(audioDest());
  synthActive={osc:o,priority:pri,until:t+dur};
  o.onended=()=>{if(synthActive&&synthActive.osc===o)synthActive=null;
    try{o.disconnect();g.disconnect();
    if(node!==g)node.disconnect();}catch(e){}}; // C15
  o.start(t);o.stop(t+dur+0.02);
  return true;
}
// 原版左右聲道衰減表（proven）：SetSoundLoc file 0xe5f4 以玩家朝向旋轉
// 相對座標，前後距離 si=|forward| 上限14、左右 bx 上限[-15,14]，
// index=si*30+bx 查 DS:0x104f（右）/0xe8d（左）衰減表（值0最響..8無聲，
// si>=8 全8）。舊版自創16格衰減+隔牆0.22，遠處狗吠（6-12格）仍清楚可聞，
// 玩家只看到面前士兵，誤以為士兵發出狗叫（round7 根因）。
// 表值轉音量 (8-att)/8 為 derived；可聽範圍與衰減形狀 proven。
const SFX_ATT_R=[
[8,8,8,8,8,8,8,8,5,3,1,0,0,0,0,0,6,7,7,7,7,7,7,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,8,6,4,2,0,0,0,0,0,4,6,7,7,7,7,7,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,8,6,4,2,1,0,0,0,1,4,6,6,7,7,7,7,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,8,7,5,3,2,1,0,1,2,4,5,6,7,7,7,7,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,8,8,6,5,3,3,2,2,3,4,5,6,7,7,7,8,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,8,8,7,6,5,4,4,4,4,5,6,6,7,7,7,8,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,8,8,8,7,6,6,5,5,5,6,6,7,7,7,8,8,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,8,8,8,8,8,7,7,6,6,7,7,7,8,8,8,8,8,8,8,8,8,8,8]];
const SFX_ATT_L=[
[8,8,8,8,8,8,8,7,7,7,7,7,7,6,0,0,0,0,0,1,3,5,8,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,7,7,7,7,7,6,4,0,0,0,0,0,2,4,6,8,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,7,7,7,7,6,6,4,1,0,0,0,1,2,4,6,8,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,7,7,7,7,6,5,4,2,1,0,1,2,3,5,7,8,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,8,7,7,7,6,5,4,3,2,2,3,3,5,6,8,8,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,8,7,7,7,6,6,5,4,4,4,4,5,6,7,8,8,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,8,8,7,7,7,6,6,5,5,5,6,6,7,8,8,8,8,8,8,8,8,8,8],
[8,8,8,8,8,8,8,8,8,8,8,7,7,7,6,6,7,7,8,8,8,8,8,8,8,8,8,8,8,8]];
function sfxVolume(x,z){ // 回傳 {vol,pan}，原版衰減表查表
  const dx=x-P.x,dz=z-P.z;
  const fx=Math.sin(P.yaw),fz=-Math.cos(P.yaw);       // 玩家前方
  const forward=dx*fx+dz*fz;
  const lateral=dx*(-fz)+dz*fx;                        // 右正
  const si=Math.min(14,Math.round(Math.abs(forward)));
  if(si>=8)return{vol:0,pan:0};
  const bx=clamp(Math.round(-lateral),-15,14);         // 原版 bx 左正
  const volR=(8-SFX_ATT_R[si][bx+15])/8;
  const volL=(8-SFX_ATT_L[si][bx+15])/8;
  const vol=Math.max(volL,volR);
  const pan=(volL+volR)>0?clamp((volR-volL)/(volL+volR),-1,1):0;
  return{vol,pan};
}
function stopAllSfx(){ // C33 關音效/音量0 時停已播放聲音並清 priority 仲裁
  for(const src of [...digiActive]){try{src.stop();}catch(e){}}
  digiActive.clear();digiPri.clear();
  for(const k of Object.keys(digiByIdx))delete digiByIdx[k];
  if(synthActive){try{synthActive.osc.stop();}catch(e){}synthActive=null;}
}
function sfx(name,x,z,digiOverride){
  const i=digiOverride!=null?digiOverride:DIGI_MAP[name];
  if(G.sfxVol<=0){logSfx(name,i!=null?i:-1,0,"vol0");return;} // C33 無聲不擋聲
  let vol=1,pan=0;
  if(x!=null){
    const v=sfxVolume(x,z);vol=v.vol;pan=v.pan;
    if(vol<=0.01){logSfx(name,i!=null?i:-1,vol,"too-far");return;} // C7
  }
  if(i!=null){const ok=playDigiIdx(i,vol,pan,name);
    logSfx(name,i,vol,!G.soundOn?"muted":(ok?null:"priority-drop"));}
  else if(SYNTH_SFX[name]){const ok=playSynthSfx(name,vol,pan);
    logSfx(name,-1,vol,!G.soundOn?"muted":(ok?null:"priority-drop"));}
  else logSfx(name,-1,vol,"no-mapping"); // C7 無映射亦可稽核（不造假播放）
}

// ---------- 背景音樂：IMF 解碼 + WebAudio OPL(FM) 合成（round5）----------
// 證據（proven）：AUDIOT chunk 261-287 共27首，chunk 首 word 為 IMF 資料長度，
// 其後 4-byte 事件 (OPL reg, value, delay u16 @700Hz)，尾 88 bytes 含曲名
// （CORNER/DUNGEON/.../PACMAN）。關卡音樂表 exe file 0x3c016（DGROUP 0x1296）
// 60 首，StartMusic（file 0x10451）以 episode*10+mapon 索引、+261 取 chunk：
// E1M1=GETTHEM、E3M10=PACMAN。選單音樂 push 7 NAZI_NOR（file 0x8745）、
// 結算 push 16 ENDLEVEL（0xd6f6）、分數 push 23 ROSTER（0xe4b3）、
// 集數結束 push 24 URAHERO（0xd11b），皆呼叫 0669:3afb StartCPMusic。
// 合成方式（derived 近似）：OPL2 9聲道2運算子 FM，暫存器即時解讀
// （MULT/TL/AR/DR/SL/RR/FNUM/BLOCK/回饋/連接/波形/節奏），包絡與波形
// 以 WebAudio Oscillator+Gain 近似，與原版 AdLib 晶片聽感有差異，不宣稱相同。
const MUSIC_NAMES=["CORNER","DUNGEON","WARMARCH","GETTHEM","HEADACHE","HITLWLTZ",
  "INTROCW3","NAZI_NOR","NAZI_OMI","POW","SALUTE","SEARCHN","SUSPENSE","VICTORS",
  "WONDERIN","FUNKYOU","ENDLEVEL","GOINGAFT","PREGNANT","ULTIMATE","NAZI_RAP",
  "ZEROHOUR","TWELFTH","ROSTER","URAHERO","VICMARCH","PACMAN"];
const LEVEL_SONGS=[ // exe 0x3c016 表，60關（proven）
  3,11,9,12,3,11,9,12,2,0, 8,18,17,4,8,18,4,17,2,1,
  6,20,22,21,6,20,22,21,19,26, 3,11,9,12,3,11,9,12,2,0,
  8,18,17,4,8,18,4,17,2,1, 6,20,22,21,6,20,22,21,19,15];
const MUSIC_MENU=7,MUSIC_INTERMISSION=16,MUSIC_SCORES=23,MUSIC_EPISODE_END=24;
// E1 proven：五首保留曲目無可達播放路徑（關卡表/Jukebox/StartCPMusic 聯集排除）
const MUSIC_UNUSED=[5,10,13,14,25];
// E2 Robert's Jukebox 18 首（名稱表 file0x23be0 / 對照表 DG0x1cc proven，
// ULTIMATE 重複兩次為原版 bug 照錄）
const JUKEBOX=[["Get Them!",3],["Searching",11],["P.O.W.",9],["Suspense",12],
  ["War March",2],["Around The Corner!",0],["Nazi Anthem",8],["Lurking...",18],
  ["Going After Hitler",17],["Pounding Headache",4],["Into the Dungeons",1],
  ["Ultimate Conquest",19],["Kill the S.O.B.",6],["The Nazi Rap",20],
  ["Twelfth Hour",22],["Zero Hour",21],["Ultimate Conquest",19],["Wolfpack",26]];
const IMF_RATE=700;
function parseIMF(chunk){
  if(!chunk||!chunk.data||chunk.data.length<6)return null;
  const d=chunk.data,len=d[0]|(d[1]<<8);
  if(len<4||len>d.length-2||len%4!==0)return null;
  const events=[];let ticks=0,noteOns=0;
  for(let j=2;j<2+len;j+=4){
    const reg=d[j],val=d[j+1],delay=d[j+2]|(d[j+3]<<8);
    events.push([reg,val,delay]);ticks+=delay;
    if(reg>=0xb0&&reg<=0xb8&&(val&0x20))noteOns++;
  }
  // 尾段曲名（proven：chunk 尾 88 bytes 內含 ASCII 曲名）
  let name="";
  const tail=d.slice(2+len);
  for(let j=0;j<tail.length;j++){
    if(tail[j]>=65&&tail[j]<=90||tail[j]===95){
      let s="";while(j<tail.length&&tail[j]>=32&&tail[j]<127){s+=String.fromCharCode(tail[j]);j++;}
      if(s.length>=3){name=s;break;}
    }
  }
  return {events,ticks,duration:ticks/IMF_RATE,noteOns,name};
}
let MUSIC_DECODED=null;
function decodeAllMusic(){
  if(MUSIC_DECODED)return MUSIC_DECODED;
  MUSIC.parsedCache=MUSIC.parsedCache||{};
  MUSIC_DECODED=(S.audio.music||[]).map((c,i)=>{
    const p=parseIMF(c);MUSIC.parsedCache[i]=p; // B65 快取供 startMusic 重用
    return p?{index:i,chunk:261+i,name:MUSIC_NAMES[i]||p.name,tailName:p.name,
      used:!MUSIC_UNUSED.includes(i), // E1 未使用曲目標示
      events:p.events.length,ticks:p.ticks,duration:p.duration,noteOns:p.noteOns,ok:true}
      :{index:i,chunk:261+i,name:MUSIC_NAMES[i]||"",ok:false};
  });
  return MUSIC_DECODED;
}
const MUSIC={current:-1,desired:-1,playing:false,eventsScheduled:0,notesStarted:0,
  gain:null,analyser:null,timer:null,idx:0,nextTime:0,regs:new Uint8Array(256),
  channels:[],loopCount:0,startedAt:0,manual:false};
const OPL_OP_OFF=[0,1,2,8,9,10,16,17,18];
const OPL_MULT=[0.5,1,2,3,4,5,6,7,8,9,10,10,12,12,15,15];
const OPL_ENV_T=[9,2.8,1.9,1.4,1.0,0.7,0.5,0.35,0.25,0.17,0.12,0.08,0.05,0.03,0.015,0.002];
// round12：暫存器級 OPL2 核心（audit A）。舊 Oscillator 近似包絡慢4-47倍、
// FM深度小5倍、feedback機制錯誤，改晶片暫存器級模擬（derived 實作，
// IMF事件/曲目/速率700Hz proven）。AudioWorklet 即時播放，失敗時同核心預渲染。
// OPL2 (YM3812) register-level core, derived implementation for Wolf3D IMF.
const OPL_KSL_ROM=[0,32,40,45,48,51,53,55,56,58,59,60,61,62,63,64];
const OPL_SIN=new Float32Array(2048);
for(let i=0;i<2048;i++)OPL_SIN[i]=Math.sin(2*Math.PI*i/2048);
const OPL_AMP=new Float32Array(768);
for(let i=0;i<768;i++)OPL_AMP[i]=Math.pow(10,-i*0.1875/20);
function oplKslAttUnits(ksl,fnum,block){
  if(!ksl)return 0;
  const base=Math.max(0,(OPL_KSL_ROM[(fnum>>6)&15]<<2)-((8-block)<<5));
  return base*[0,0.5,0.25,1][ksl];
}
function oplDec96(effRate){return effRate<=0?Infinity:78.56/Math.pow(2,effRate);}
class Opl2{
  constructor(sampleRate){
    this.sr=sampleRate;this.regs=new Uint8Array(256);this.ops={};
    for(const off of OPL_OP_OFF){this.ops[off]=this.newOp();this.ops[off+3]=this.newOp();}
    this.ch=[];for(let i=0;i<9;i++)this.ch.push({fnum:0,block:0,key:false,fb:0,conn:0,baseFreq:0});
    this.lfoPhase=0;this.noteOns=0;this.outScale=0.6;
  }
  newOp(){return{phase:0,att:511,state:0,prev1:0,prev2:0,am:false,vib:false,eg:true,
    ksr:false,mult:1,ksl:0,tl:63,ar:0,dr:0,sl:0,rr:0,wave:0,kslAtt:0,phaseInc:0,attMul:1,decInc:0,relInc:0,attInstant:false};}
  reset(){this.regs.fill(0);for(const k in this.ops)Object.assign(this.ops[k],this.newOp());
    for(const c of this.ch){c.fnum=0;c.block=0;c.key=false;c.fb=0;c.conn=0;c.baseFreq=0;}}
  refreshCh(ch){const c=this.ch[ch];
    c.baseFreq=c.fnum*49716/Math.pow(2,20-c.block);
    for(const off of[OPL_OP_OFF[ch],OPL_OP_OFF[ch]+3]){const o=this.ops[off];
      o.kslAtt=oplKslAttUnits(o.ksl,c.fnum,c.block);
      o.phaseInc=c.baseFreq*o.mult/this.sr;
      const ea=this.effRate(o.ar,o,c),ed=this.effRate(o.dr,o,c),er=this.effRate(o.rr,o,c);
      o.attInstant=ea>=15;
      o.attMul=ea>0&&ea<15?Math.exp(-6.2383/(this.sr*Math.pow(2,18-ea)/49716)):1;
      o.decInc=ed>0?511/(this.sr*oplDec96(ed)):0;
      o.relInc=er>0?511/(this.sr*oplDec96(er)):0;}}
  write(reg,val){
    this.regs[reg]=val;
    if(reg>=0x20&&reg<=0x35&&this.ops[reg-0x20]){const o=this.ops[reg-0x20];
      o.am=!!(val&0x80);o.vib=!!(val&0x40);o.eg=!!(val&0x20);o.ksr=!!(val&0x10);
      o.mult=OPL_MULT[val&15];
      const ch=OPL_OP_OFF.findIndex(off=>off===reg-0x20||off+3===reg-0x20);
      if(ch>=0)this.refreshCh(ch);}
    else if(reg>=0x40&&reg<=0x55&&this.ops[reg-0x40]){const o=this.ops[reg-0x40];
      o.ksl=(val>>6)&3;o.tl=val&63;
      const ch=OPL_OP_OFF.findIndex(off=>off===reg-0x40||off+3===reg-0x40);
      if(ch>=0)this.refreshCh(ch);}
    else if(reg>=0x60&&reg<=0x75&&this.ops[reg-0x60]){const o=this.ops[reg-0x60];
      o.ar=(val>>4)&15;o.dr=val&15;
      const ch=OPL_OP_OFF.findIndex(off=>off===reg-0x60||off+3===reg-0x60);
      if(ch>=0)this.refreshCh(ch);}
    else if(reg>=0x80&&reg<=0x95&&this.ops[reg-0x80]){const o=this.ops[reg-0x80];
      o.sl=(val>>4)&15;o.rr=val&15;
      const ch=OPL_OP_OFF.findIndex(off=>off===reg-0x80||off+3===reg-0x80);
      if(ch>=0)this.refreshCh(ch);}
    else if(reg>=0xe0&&reg<=0xf5&&this.ops[reg-0xe0]){this.ops[reg-0xe0].wave=val&3;}
    else if(reg>=0xa0&&reg<=0xa8){const ch=reg-0xa0,c=this.ch[ch];
      c.fnum=(c.fnum&0x300)|val;this.refreshCh(ch);}
    else if(reg>=0xb0&&reg<=0xb8){const ch=reg-0xb0,c=this.ch[ch];
      c.fnum=(c.fnum&0xff)|((val&3)<<8);c.block=(val>>2)&7;this.refreshCh(ch);
      const key=!!(val&0x20);
      if(key&&!c.key)this.keyOn(ch);else if(!key&&c.key)this.keyOff(ch);
      c.key=key;}
    else if(reg>=0xc0&&reg<=0xc8){const c=this.ch[reg-0xc0];c.fb=(val>>1)&7;c.conn=val&1;}
  }
  keyOn(ch){
    if(ch>=6&&(this.regs[0xbd]&0x20))return;
    this.noteOns++;
    for(const off of[OPL_OP_OFF[ch],OPL_OP_OFF[ch]+3]){const o=this.ops[off];
      o.phase=0;o.prev1=0;o.prev2=0;o.state=1;}
  }
  keyOff(ch){for(const off of[OPL_OP_OFF[ch],OPL_OP_OFF[ch]+3])this.ops[off].state=0;}
  stopMusicRegs(){this.write(0xbd,0);for(let ch=1;ch<9;ch++)this.write(0xb0+ch,0);}
  effRate(rate,o,c){
    if(rate<=0)return 0;
    const ksv=(this.regs[0x08]&0x40)?((c.block<<1)|((c.fnum>>8)&1))
                                     :((c.block<<1)|((c.fnum>>9)&1));
    return rate+(o.ksr?ksv:(ksv>>2))/4;
  }
  envStep(o,c){
    if(o.state===3)return;
    if(o.state===1){
      if(o.ar<=0)return;
      if(o.attInstant){o.att=0;o.state=2;return;}
      o.att*=o.attMul;
      if(o.att<0.5){o.att=0;o.state=2;}
    }else if(o.state===2){
      const slAtt=o.sl===15?511:o.sl*16;
      o.att+=o.decInc; // DR0: decInc=0, frozen at peak
      if(o.att>=slAtt){o.att=slAtt;o.state=o.eg?3:0;}
    }else if(o.att<511)o.att=Math.min(511,o.att+o.relInc);
  }
  opOut(o,c,modCycles,tremAtt,vibMul){
    this.envStep(o,c);
    o.phase+=o.phaseInc*vibMul;
    if(o.phase>=1)o.phase-=Math.floor(o.phase);
    const att=o.att+o.tl*4+o.kslAtt+(o.am?tremAtt:0);
    if(att>=430)return 0;
    const ph=o.phase+modCycles,s=OPL_SIN[((ph-Math.floor(ph))*2048)|0];
    let w=s;
    if(o.wave&&(this.regs[0x01]&0x20)){
      const frac=ph-Math.floor(ph);
      if(o.wave===1)w=frac<0.5?s:0;
      else if(o.wave===2)w=Math.abs(s);
      else if(o.wave===3)w=frac<0.25?s:0;
    }
    return OPL_AMP[Math.min(767,att|0)]*w;
  }
  renderSample(){
    this.lfoPhase+=1/this.sr;
    const bd=this.regs[0xbd];
    const tremAtt=((bd&0x80)?2.4:0.5)*(1+Math.sin(23.2479*this.lfoPhase))/0.1875;
    const vibBase=Math.pow(2,((bd&0x40)?14:7)/1200*Math.sin(40.0243*this.lfoPhase));
    let sum=0;
    for(let ch=0;ch<9;ch++){
      const c=this.ch[ch],mo=this.ops[OPL_OP_OFF[ch]],co=this.ops[OPL_OP_OFF[ch]+3];
      if(mo.att>=511&&co.att>=511&&mo.state!==1&&co.state!==1)continue;
      const fbCycles=c.fb?((mo.prev1+mo.prev2)/2)*2*Math.pow(2,c.fb-7):0;
      const mOut=this.opOut(mo,c,fbCycles,tremAtt,mo.vib?vibBase:1);
      mo.prev2=mo.prev1;mo.prev1=mOut;
      sum+=c.conn?mOut+this.opOut(co,c,0,tremAtt,co.vib?vibBase:1)
                 :this.opOut(co,c,mOut*4,tremAtt,co.vib?vibBase:1);
    }
    return sum*this.outScale;
  }
}
class ImfPlayer{
  constructor(opl){this.opl=opl;this.events=null;this.idx=0;this.nextSample=0;this.sample=0;this.loops=0;}
  load(events){this.events=events;this.idx=0;this.nextSample=this.sample;this.loops=0;}
  render(out){
    const tickSamples=this.opl.sr/700;
    for(let i=0;i<out.length;i++){
      if(this.events)while(this.nextSample<=this.sample){
        const ev=this.events[this.idx];
        this.opl.write(ev[0],ev[1]);
        this.nextSample+=ev[2]*tickSamples;
        if(++this.idx>=this.events.length){this.idx=0;this.loops++;}
      }
      out[i]=this.opl.renderSample();this.sample++;
    }
  }
}

const OPL_CORE_SRC=
 "const OPL_MULT="+JSON.stringify(OPL_MULT)+";"+
 "const OPL_OP_OFF="+JSON.stringify(OPL_OP_OFF)+";"+
 "const OPL_KSL_ROM="+JSON.stringify(OPL_KSL_ROM)+";"+
 "const OPL_SIN=new Float32Array(2048);"+
 "for(let i=0;i<2048;i++)OPL_SIN[i]=Math.sin(2*Math.PI*i/2048);"+
 "const OPL_AMP=new Float32Array(768);"+
 "for(let i=0;i<768;i++)OPL_AMP[i]=Math.pow(10,-i*0.1875/20);"+
 oplKslAttUnits.toString()+oplDec96.toString()+
 Opl2.toString()+ImfPlayer.toString();
let oplNode=null,oplReady=null,renderedSrc=null,scriptNode=null,scriptPlayer=null;
const renderedCache={};
function stopRenderedMusic(){if(renderedSrc){try{renderedSrc.stop();}catch(e){}
  try{renderedSrc.disconnect();}catch(e){}renderedSrc=null;}}
function startMusicRendered(index,parsed){
  const play=buf=>{if(!MUSIC.playing||MUSIC.current!==index)return;
    stopRenderedMusic();
    renderedSrc=AC.createBufferSource();renderedSrc.buffer=buf;
    renderedSrc.loop=true;renderedSrc.connect(MUSIC.gain);renderedSrc.start();};
  if(renderedCache[index]){play(renderedCache[index]);return;}
  const sr=AC.sampleRate,dur=parsed.duration,tail=2;
  const opl=new Opl2(sr),player=new ImfPlayer(opl);player.load(parsed.events);
  const total=Math.ceil((dur+tail)*sr),raw=new Float32Array(total);
  let pos=0;
  const step=()=>{if(!MUSIC.playing||MUSIC.current!==index)return;
    const n=Math.min(total-pos,Math.floor(sr*0.25));
    player.render(raw.subarray(pos,pos+n));pos+=n;
    if(pos<total){setTimeout(step,0);return;}
    const loopLen=Math.floor(dur*sr),out=new Float32Array(loopLen);
    out.set(raw.subarray(0,loopLen));
    for(let i=0;i<Math.floor(tail*sr)&&loopLen+i<total;i++)out[i]+=raw[loopLen+i];
    const buf=AC.createBuffer(1,loopLen,sr);buf.copyToChannel(out,0);
    renderedCache[index]=buf;play(buf);};
  step();
}
function musicEnsureNodes(){
  if(!AC)return false;
  if(!MUSIC.gain){
    MUSIC.gain=AC.createGain();
    MUSIC.gain.gain.value=0.9*(G.musicVol!=null?G.musicVol:1); // round12 增益校準
    MUSIC.analyser=AC.createAnalyser();MUSIC.analyser.fftSize=2048;
    MUSIC.gain.connect(MUSIC.analyser);MUSIC.analyser.connect(audioDest());
  }
  if(!oplReady){
    if(AC.audioWorklet&&window.AudioWorkletNode){
      const src=OPL_CORE_SRC+
        "class OplProcessor extends AudioWorkletProcessor{"+
        "constructor(){super();this.opl=new Opl2(sampleRate);"+
        "this.player=new ImfPlayer(this.opl);"+
        "this.port.onmessage=e=>{const m=e.data;"+
        "if(m.type==='song'){this.opl.reset();this.player.load(m.events);}"+
        "else if(m.type==='stop'){this.player.events=null;this.opl.stopMusicRegs();}"+
        "else if(m.type==='stats')this.port.postMessage({noteOns:this.opl.noteOns,loops:this.player.loops});};}"+
        "process(inputs,outputs){this.player.render(outputs[0][0]);"+
        "if(outputs[0][1])outputs[0][1].set(outputs[0][0]);return true;}}"+
        "registerProcessor('wolf-opl',OplProcessor);";
      oplReady=AC.audioWorklet.addModule(
        URL.createObjectURL(new Blob([src],{type:"text/javascript"})))
        .then(()=>{oplNode=new AudioWorkletNode(AC,"wolf-opl",
          {numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]});
          oplNode.connect(MUSIC.gain);MUSIC.worklet=true;return true;})
        .catch(()=>{MUSIC.worklet=false;return false;});
    }else oplReady=Promise.resolve(false);
  }
  return true;
}
function stopMusic(){
  if(MUSIC.timer){clearInterval(MUSIC.timer);MUSIC.timer=null;}
  if(oplNode)try{oplNode.port.postMessage({type:"stop"});}catch(e){}
  stopRenderedMusic();
  if(scriptPlayer){scriptPlayer.events=null;scriptPlayer.opl.stopMusicRegs();}
  if(AC&&MUSIC.gain){
    const t=AC.currentTime;
    try{MUSIC.gain.gain.cancelScheduledValues(t);
      MUSIC.gain.gain.setValueAtTime(MUSIC.gain.gain.value,t);
      MUSIC.gain.gain.linearRampToValueAtTime(0.0001,t+0.12);}catch(e){}
  }
  MUSIC.playing=false;MUSIC.current=-1;MUSIC.manual=false;
}
function startMusic(index,fromUpdate){
  if(!G.musicOn||index==null||index<0){stopMusic();return;}
  if(!AC||!musicEnsureNodes())return;
  if(MUSIC.playing&&MUSIC.current===index)return;
  stopMusic();
  if(MUSIC.failedIndex===index)return;
  MUSIC.parsedCache=MUSIC.parsedCache||{};
  if(!(index in MUSIC.parsedCache))
    MUSIC.parsedCache[index]=parseIMF((S.audio.music||[])[index]);
  const parsed=MUSIC.parsedCache[index];
  if(!parsed){MUSIC.failedIndex=index;return;}
  MUSIC.current=index;MUSIC.playing=true;MUSIC.manual=!fromUpdate;
  MUSIC.idx=0;MUSIC.loopCount=0;MUSIC.eventsScheduled=parsed.events.length;
  MUSIC.notesStarted=parsed.noteOns;MUSIC.startedAt=AC.currentTime;
  try{const t0=AC.currentTime;
    MUSIC.gain.gain.cancelScheduledValues(t0);
    MUSIC.gain.gain.setValueAtTime(0.0001,t0);
    MUSIC.gain.gain.linearRampToValueAtTime(
      0.9*(G.musicVol!=null?G.musicVol:1),t0+0.15);}catch(e){}
  const send=()=>{if(MUSIC.playing&&MUSIC.current===index&&oplNode)
    oplNode.port.postMessage({type:"song",events:parsed.events});};
  if(oplNode)send();
  else oplReady.then(ok=>{if(ok)send();
    else if(MUSIC.playing&&MUSIC.current===index){
      // file:// 等環境 AudioWorklet 不可用：同核心 ScriptProcessor 即時播放
      try{
        if(!scriptNode){
          const opl=new Opl2(AC.sampleRate);
          scriptPlayer=new ImfPlayer(opl);
          scriptNode=AC.createScriptProcessor(4096,0,1);
          scriptNode.onaudioprocess=e=>{
            scriptPlayer.render(e.outputBuffer.getChannelData(0));};
          scriptNode.connect(MUSIC.gain);
        }
        scriptPlayer.opl.reset();scriptPlayer.load(parsed.events);
        MUSIC.scriptFallback=true;
      }catch(e){startMusicRendered(index,parsed);}
    }});
}
function desiredMusic(){
  const scr=G.screen;
  if(scr==="game"||scr==="pause"||
     (["sound","save","load","control","view","help","scores"].includes(scr)&&
      G.menuReturn==="pause"&&G.level))
    return LEVEL_SONGS[clamp(G.levelIndex,0,59)]; // B56+C1 暫停子畫面不切歌重播
  if(scr==="intermission")return MUSIC_INTERMISSION;
  if(scr==="episodeEnd")return MUSIC_EPISODE_END;
  if(scr==="scoreName") // C36 集數結束全程 URAHERO，不先切 ROSTER
    return (G.textEntry&&G.textEntry.after==="episodeEnd")?
      MUSIC_EPISODE_END:MUSIC_SCORES;
  if(scr==="gameOver"||scr==="scores")return MUSIC_SCORES;
  if(scr==="jukebox")return MUSIC.current>=0?MUSIC.current:MUSIC_MENU;
  if(scr==="boot")return -1;
  return MUSIC_MENU; // title/menu/episode/difficulty/save/load/sound/control/view/help/scores
}
function updateMusic(){
  MUSIC.desired=desiredMusic();
  if(!AC||AC.state!=="running")return;
  if(!G.musicOn||MUSIC.desired<0){if(MUSIC.playing)stopMusic();return;}
  if(MUSIC.manual&&MUSIC.playing)return; // 手動切歌（測試/點唱）不被畫面邏輯切回
  if(!MUSIC.playing||MUSIC.current!==MUSIC.desired)startMusic(MUSIC.desired,true);
}
function musicRMS(){
  if(!MUSIC.analyser)return 0;
  const a=new Float32Array(MUSIC.analyser.fftSize);
  MUSIC.analyser.getFloatTimeDomainData(a);
  let s=0;for(let i=0;i<a.length;i++)s+=a[i]*a[i];
  return Math.sqrt(s/a.length);
}

// ---------- WebGL ----------
const glCanvas=$("gl"), uiCanvas=$("ui"), uictx=uiCanvas.getContext("2d");
let gl=null, progTex=null, progCol=null, wallTex=null, sprTex=null, flatTex=null;
let flatCanvas=null;
// 地板/天花板原色 proven：清屏函數 exe 0x11f7e，天花板色表 file 0x3c416
// （episode*10+mapon 索引 palette index），地板固定 palette 0x19=#717171。
// hex 依調色盤 raw*255/63 換算（derived）。
const CEIL_COLORS=[
 "#383838","#383838","#383838","#383838","#383838","#383838","#383838","#383838","#383838","#400040",
 "#595500","#595500","#595500","#383838","#4040ff","#595500","#383838","#590000","#383838","#4040ff",
 "#383838","#383838","#383838","#383838","#383838","#590000","#403018","#383838","#383838","#000099",
 "#383838","#000059","#590000","#403018","#403018","#000059","#590000","#716d00","#383838","#403018",
 "#007171","#383838","#590000","#590000","#403018","#81502c","#383838","#383838","#383838","#590000",
 "#383838","#383838","#383838","#383838","#403018","#403018","#007171","#403018","#403018","#403018"];
function paintFlat(levelIndex){
  if(!flatCanvas)return;
  const fx=flatCanvas.getContext("2d");
  fx.fillStyle="#717171";fx.fillRect(0,0,32,64);
  fx.fillStyle=CEIL_COLORS[clamp(levelIndex,0,59)];fx.fillRect(32,0,32,64);
  if(gl&&flatTex){gl.bindTexture(gl.TEXTURE_2D,flatTex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,flatCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);}
}
const WALL_COLS=16, SPR_COLS=22;
const ATLAS_ROWS={};
function makeAtlas(canvases,cols,size){
  const rows=Math.ceil(canvases.length/cols);
  // 補齊2的冪次尺寸才能用mipmap（WebGL1 NPOT限制）；UV以補齊後欄/列數計算。
  // round10 假人假狗根因：精靈圖集寬 pot(22*64)=2048（32欄），舊版 UV 仍以
  // 22 欄計算，靜態物取到錯誤精靈（E1M1 死守衛 sprite95 變站立守衛、
  // 吊燈 sprite16 變狗）。欄列皆須以補齊後尺寸為準。
  const pot=n=>{let v=64;while(v<n)v*=2;return v;};
  const c=document.createElement("canvas");
  c.width=pot(cols*size);c.height=pot(rows*size);
  ATLAS_ROWS[cols]={cols:c.width/size,rows:c.height/size,cell:size}; // D09 記錄 cell
  ATLAS_ROWS[cols+":"+size]=ATLAS_ROWS[cols];
  const ctx=c.getContext("2d");
  ctx.imageSmoothingEnabled=false; // D09 cell<64 縮放繪入不模糊/不滲透明色
  // B24：size<64 時縮放繪入（舊裝置 MAX_TEXTURE_SIZE 較小時圖集仍完整）
  canvases.forEach((src,i)=>ctx.drawImage(src,(i%cols)*size,(i/cols|0)*size,size,size));
  // D08 edge dilation：透明 texel 填入相鄰不透明邊緣色（alpha 不變），
  // 消除 mip/線性取樣黑暈；結果存 ImageData 供 tex() 精確上傳
  try{
    const img=ctx.getImageData(0,0,c.width,c.height),d=img.data;
    const src=new Uint8ClampedArray(d);
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
      const o=(y*c.width+x)*4;
      if(src[o+3]>=128)continue;
      for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=x+dx,ny=y+dy;
        if(nx<0||ny<0||nx>=c.width||ny>=c.height)continue;
        const q=(ny*c.width+nx)*4;
        if(src[q+3]>=128){d[o]=src[q];d[o+1]=src[q+1];d[o+2]=src[q+2];break;}
      }
    }
    c._dilated=img;
  }catch(e){/* 擴散失敗不影響原圖集 */}
  return c;
}
function uvRect(index,cols,total){
  const dim=ATLAS_ROWS[cols]||{cols,rows:Math.ceil(total/cols)};
  const u0=(index%cols)/dim.cols,v0=(index/cols|0)/dim.rows,
        u1=u0+1/dim.cols,v1=v0+1/dim.rows;
  const cell=dim.cell||64; // D09 內縮量隨實際 cell 縮放（低階機 cell32/16 不失效）
  const e=1.5/(dim.cols*cell),ev=1.5/(dim.rows*cell); // B12 內縮1.5 texel 減 mip 滲色（derived）
  return [u0+e,v1-ev,u1-e,v1-ev,u1-e,v0+ev,u0+e,v0+ev];
}
// 牆面四邊形頂點序使貼圖左右鏡像（肖像/旗幟/告示反字），牆/暗門面用翻轉 UV 校正
function uvRectFlip(index,cols,total){
  const uv=uvRect(index,cols,total);
  return [uv[2],uv[3],uv[0],uv[1],uv[6],uv[7],uv[4],uv[5]];
}
// 門框/門邊窄條：取貼圖左緣色帶拉伸成素色框邊，避免雙開門圖案出現在門框側面
function uvRectStrip(index,cols,total){
  const uv=uvRect(index,cols,total),w=(uv[2]-uv[0])*0.125;
  return [uv[0],uv[1],uv[0]+w,uv[3],uv[0]+w,uv[5],uv[0],uv[7]];
}
function showFatal(msg){ // B68 錯誤層附重新載入按鈕
  const el=$("err");if(!el)return;
  el.style.display="block";el.textContent="";
  const span=document.createElement("span");span.textContent=msg;el.appendChild(span);
  const btn=document.createElement("button");btn.textContent="重新載入";
  btn.style.cssText="margin-left:12px;padding:6px 14px;font-size:16px;cursor:pointer";
  btn.onclick=()=>location.reload();el.appendChild(btn);
}
function initGL(){
  // B25：MSAA 以畫面尺寸決定，不以觸控有無（觸控筆電不再被關）
  gl=glCanvas.getContext("webgl",{antialias:Math.max(window.innerWidth,window.innerHeight)>900&&
      !(window.matchMedia&&window.matchMedia("(pointer:coarse)").matches), // round18 手機關MSAA
    alpha:false, // D31 部分 Android desynchronized 造成 tearing，粗指標裝置關閉
    desynchronized:!(window.matchMedia&&window.matchMedia("(pointer:coarse)").matches),
    powerPreference:"high-performance"});
  if(!gl){showFatal("此瀏覽器不支援 WebGL，無法顯示真3D畫面。");return false;}
  // B24：context 遺失防護
  if(!G.glCtxHook){G.glCtxHook=true; // B14 lost 提示 + restored 重建資源
    glCanvas.addEventListener("webglcontextlost",e=>{e.preventDefault();
      G.glLost=true;showFatal("3D 畫面脈絡遺失（GPU 重置），恢復中…");});
    glCanvas.addEventListener("webglcontextrestored",()=>{
      G.glLost=false;
      for(const k of Object.keys(modelCache))delete modelCache[k];
      dynBuf=null;sprBuf=null;staticVoxBuf=null;staticVoxKey="";
      if(initGL()){
        const el=$("err");if(el)el.style.display="none";
        if(G.level){buildLevelGeometry();paintFlat(G.levelIndex);}
        uiSigCache="";G.pauseDirty=true;
      }
    });
  }
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
      console.error(gl.getShaderInfoLog(s));showFatal("著色器編譯失敗，請重新載入。");return null;}
    return s;}
  function program(vs,fs){
    const p=gl.createProgram();
    const vsh=shader(gl.VERTEX_SHADER,vs),fsh=shader(gl.FRAGMENT_SHADER,fs);
    if(!vsh||!fsh)return null; // B24
    gl.attachShader(p,vsh);gl.attachShader(p,fsh);
    // D01 明確綁定 attribute location（aUv/aCol 共用1、aShade=2），
    // 不靠連結器巧合；程式中不存在的名稱由 GL 忽略
    gl.bindAttribLocation(p,0,"aPos");
    gl.bindAttribLocation(p,1,"aUv");
    gl.bindAttribLocation(p,1,"aCol");
    gl.bindAttribLocation(p,2,"aShade");
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
      console.error(gl.getProgramInfoLog(p));showFatal("著色器連結失敗，請重新載入。");return null;}
    const loc={};const n=gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);
    for(let i=0;i<n;i++){const a=gl.getActiveAttrib(p,i);loc[a.name]=gl.getAttribLocation(p,a.name);}
    const m=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<m;i++){const u=gl.getActiveUniform(p,i);loc[u.name]=gl.getUniformLocation(p,u.name);}
    return {p,loc};
  }
  // D02 fragment 精度：支援 highp 時用 highp，避免 mediump UV 量化爬行
  const FRAG_PREC=((gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,
      gl.HIGH_FLOAT)||{}).precision>0)
    ?"precision highp float;":"precision mediump float;";
  progTex=program(
    `attribute vec3 aPos;attribute vec2 aUv;attribute float aShade;
     uniform mat4 uMvp;varying vec2 vUv;varying float vShade;
     void main(){gl_Position=uMvp*vec4(aPos,1.0);vUv=aUv;vShade=aShade;}`,
    FRAG_PREC+`uniform sampler2D uTex;uniform vec3 uTint;
     varying vec2 vUv;varying float vShade;
     void main(){vec4 c=texture2D(uTex,vUv);if(c.a<0.35)discard; // D08 補償 mip alpha 衰減
       gl_FragColor=vec4(c.rgb*vShade*uTint,1.0);}`);
  progCol=program(
    `attribute vec3 aPos;attribute vec3 aCol;
     uniform mat4 uMvp;uniform vec3 uTint;varying vec3 vCol;
     void main(){gl_Position=uMvp*vec4(aPos,1.0);vCol=aCol*uTint;}`,
    FRAG_PREC+`varying vec3 vCol;
     void main(){gl_FragColor=vec4(vCol,1.0);}`);
  function tex(canvas,linearMin){
    const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,
      canvas._dilated||canvas); // D08 優先上傳擴散後 ImageData
    // mipmap縮小過濾：消除旋轉時遠處貼圖像素閃爍爬行（round5閃爍修復）
    gl.generateMipmap(gl.TEXTURE_2D);
    // B12：MIPMAP_NEAREST 減少跨 mip 層級相鄰 tile 滲色（derived）
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,
      linearMin?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST_MIPMAP_LINEAR); // round18 mip層級平滑過渡，轉向不閃爍跳層
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    const aniso=gl.getExtension("EXT_texture_filter_anisotropic");
    if(aniso)gl.texParameterf(gl.TEXTURE_2D,
      aniso.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return t;
  }
  if(!progTex||!progCol)return false; // B24
  // B24：依 MAX_TEXTURE_SIZE 選精靈圖集 cell 尺寸（2048/1024/512）
  const maxTex=gl.getParameter(gl.MAX_TEXTURE_SIZE)||2048;
  const sprCell=maxTex>=2048?64:(maxTex>=1024?32:16);
  wallTex=tex(makeAtlas(S.walls.map((_,i)=>wallCanvas(i)),WALL_COLS,64),true);
  sprTex=tex(makeAtlas(S.sprites.map((_,i)=>spriteCanvas(i)),SPR_COLS,sprCell),true); // round18
  flatCanvas=document.createElement("canvas");
  flatCanvas.width=flatCanvas.height=64;
  paintFlat(0);
  flatTex=tex(flatCanvas,true);
  gl.enable(gl.DEPTH_TEST);
  return true;
}
function makeBuffer(arr){
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);return b;
}
function drawTex(buf,count,texObj,mvp,tint){
  if(!count)return;
  gl.useProgram(progTex.p);
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.enableVertexAttribArray(progTex.loc.aPos);
  gl.vertexAttribPointer(progTex.loc.aPos,3,gl.FLOAT,false,24,0);
  gl.enableVertexAttribArray(progTex.loc.aUv);
  gl.vertexAttribPointer(progTex.loc.aUv,2,gl.FLOAT,false,24,12);
  gl.enableVertexAttribArray(progTex.loc.aShade);
  gl.vertexAttribPointer(progTex.loc.aShade,1,gl.FLOAT,false,24,20);
  gl.uniformMatrix4fv(progTex.loc.uMvp,false,mvp);
  gl.uniform3fv(progTex.loc.uTint,tint||[1,1,1]);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texObj);
  gl.uniform1i(progTex.loc.uTex,0);
  gl.drawArrays(gl.TRIANGLES,0,count);
}
function drawCol(buf,count,mvp,tint){
  if(!count)return;
  gl.useProgram(progCol.p);
  // D01 關閉貼圖程式獨有屬性 aShade(=2)，否則舊 buffer 長度不足整批不畫
  gl.disableVertexAttribArray(2);
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.enableVertexAttribArray(progCol.loc.aPos);
  gl.vertexAttribPointer(progCol.loc.aPos,3,gl.FLOAT,false,24,0);
  gl.enableVertexAttribArray(progCol.loc.aCol);
  gl.vertexAttribPointer(progCol.loc.aCol,3,gl.FLOAT,false,24,12);
  gl.uniformMatrix4fv(progCol.loc.uMvp,false,mvp);
  gl.uniform3fv(progCol.loc.uTint,tint||[1,1,1]);
  gl.drawArrays(gl.TRIANGLES,0,count);
}
// ---------- 矩陣 ----------
function mat4Mul(a,b){const o=new Float32Array(16);
  for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;}
function perspective(fov,asp,n,f){const t=1/Math.tan(fov/2);const o=new Float32Array(16);
  o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o;}
function lookAt(eye,center,up){
  let zx=eye[0]-center[0],zy=eye[1]-center[1],zz=eye[2]-center[2];
  let l=Math.hypot(zx,zy,zz)||1;zx/=l;zy/=l;zz/=l;
  let xx=up[1]*zz-up[2]*zy,xy=up[2]*zx-up[0]*zz,xz=up[0]*zy-up[1]*zx;
  l=Math.hypot(xx,xy,xz)||1;xx/=l;xy/=l;xz/=l;
  const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
  const o=new Float32Array(16);
  o[0]=xx;o[4]=xy;o[8]=xz;o[1]=yx;o[5]=yy;o[9]=yz;o[2]=zx;o[6]=zy;o[10]=zz;o[15]=1;
  o[12]=-(xx*eye[0]+xy*eye[1]+xz*eye[2]);
  o[13]=-(yx*eye[0]+yy*eye[1]+yz*eye[2]);
  o[14]=-(zx*eye[0]+zy*eye[1]+zz*eye[2]);
  return o;
}
// 模型矩陣：local X=人物左、Y=上(像素)、Z=人物前；scale=1/64（1格=64像素）
function modelMatrix(x,z,facing,scaleY,yOff,scaleXZ){ // round11 scaleXZ
  const s=(scaleXZ||1)/64, sy=(scaleY||1)/64;
  const fx=Math.sin(facing),fz=-Math.cos(facing);       // 前
  const lx=-Math.cos(facing),lz=-Math.sin(facing);      // 左
  const o=new Float32Array(16);
  o[0]=lx*s;  o[1]=0;      o[2]=lz*s;  o[3]=0;
  o[4]=0;     o[5]=sy;     o[6]=0;     o[7]=0;
  o[8]=fx*s;  o[9]=0;      o[10]=fz*s; o[11]=0;
  o[12]=x;    o[13]=0.001+(yOff||0); o[14]=z;    o[15]=1;
  return o;
}

// ---------- 多角度像素堆疊（visual hull，round11 正面/背面/側面）----------
// 偽3D原則（使用者規格）：人物/物件不是單張精靈擠出厚板，而是用
// 正面+背面+側面（原版有對角方向時含對角，共8方向）精靈做像素堆疊：
//  - 8方向（站立/走路，exe狀態表 rotate=1 proven）：8張精靈剪影交集，
//    每面顏色取最接近該面朝向的方向精靈（正面取正面、背面取背面、
//    左側取左側、右側取右側、對角面取對角精靈）。
//  - 4方向（受傷，rotate=2 proven）：正/左/背/右4張交集，同上取色。
//  - 單方向（射擊/死亡/Boss/幽靈/靜態物件/道具/投射物，rotate=0 或
//    不在狀態表）：原版只有正面一張。背面=正面鏡像（derived）、
//    側面=由正面逐列寬度推導的側面剪影（derived，見 sideMask），
//    側面顏色取正面精靈該列邊緣像素。不得宣稱原版有背面/側面角度。
// masks: [{sprite, phi:觀看者方位角(自人物前+Z向左+X), flip, mask?, colorMap?, derived?}]
const modelCache={};
function spriteMask(si,flip){
  const s=S.sprites[si],m=new Uint8Array(64*64);
  if(!s)return m; // 無效精靈編號不得中斷更新迴圈（round7 幽靈假人根因）
  for(let y=0;y<64;y++)for(let x=0;x<64;x++)
    m[y*64+x]=s.idx[y*64+(flip?63-x:x)]>=0?1:0;
  return m;
}
// 單方向精靈的推導側面（derived）：側面剪影逐列深度與正面逐列寬度成比例
// （頭/肢細、軀幹/桌面厚），最寬列深度=maxDepth；側面顏色取正面該列
// 對應側邊緣像素（左側面取正面圖右緣=人物左側，右側面取圖左緣）。
function sideMask(si,side,maxDepth,minFrac){
  const spr=S.sprites[si],mask=new Uint8Array(64*64),
        colorMap=new Int16Array(64*64).fill(-1);
  if(!spr)return{phi:side*Math.PI/2,sprite:si,mask,colorMap,derived:true};
  const bb=spriteBBoxCached(si),bw=Math.max(1,bb.maxX-bb.minX+1); // D33
  const depth=new Float32Array(64);
  for(let y=0;y<64;y++){
    let x0=64,x1=-1;
    for(let x=0;x<64;x++)if(spr.idx[y*64+x]>=0){if(x<x0)x0=x;if(x>x1)x1=x;}
    if(x1<0)continue;
    depth[y]=clamp(Math.round((x1-x0+1)*maxDepth/bw),Math.max(3,Math.round(maxDepth*(minFrac||0))),maxDepth);
  }
  const smooth=new Float32Array(64);
  for(let y=0;y<64;y++){
    if(!depth[y])continue;
    const a=depth[y-1]||depth[y],b=depth[y+1]||depth[y];
    smooth[y]=Math.max(3,Math.round((a+2*depth[y]+b)/4));
  }
  for(let y=0;y<64;y++){
    if(!smooth[y])continue;
    let x0=64,x1=-1;
    for(let x=0;x<64;x++)if(spr.idx[y*64+x]>=0){if(x<x0)x0=x;if(x>x1)x1=x;}
    const d=smooth[y],u0=32-Math.ceil(d/2);
    // 側面顏色（derived）：正面紋理沿深度壓縮映射，避免單色厚板；
    // 左側面由圖右緣向左緣、右側面反之，前緣對齊人物前方
    for(let u=u0;u<u0+d;u++){
      const t=d>1?(u-u0)/(d-1):0.5;
      let x=Math.round(side>0?x1-t*(x1-x0):x0+t*(x1-x0));
      x=clamp(x,x0,x1);
      let idx=spr.idx[y*64+x];
      if(idx<0){ // 透明處取同列最近不透明
        for(let r=1;r<64&&idx<0;r++){
          if(x-r>=x0)idx=spr.idx[y*64+x-r];
          if(idx<0&&x+r<=x1)idx=spr.idx[y*64+x+r];
        }
      }
      mask[y*64+u]=1;colorMap[y*64+u]=idx;
    }
  }
  return{phi:side*Math.PI/2,sprite:si,mask,colorMap,derived:true};
}
function buildVoxelModel(key,masks,maxDepth,opts){
  if(modelCache[key]){ // B19 LRU
    const m=modelCache[key];delete modelCache[key];modelCache[key]=m;
    m._usedFrame=G.frameId||0;return m;} // B13
  const ms=masks.map(m=>({phi:m.phi,sprite:m.sprite,flip:!!m.flip,
    derived:!!m.derived,colorMap:m.colorMap||null,
    mask:m.mask||spriteMask(m.sprite,m.flip)}));
  for(const m of ms){
    m.uMap=new Int16Array(64*64);
    const c=Math.cos(m.phi),s=Math.sin(m.phi);
    for(let iz=0;iz<64;iz++)for(let ix=0;ix<64;ix++)
      m.uMap[iz*64+ix]=Math.floor(32+(ix-31.5)*c-(iz-31.5)*s);
  }
  const occ=new Uint8Array(64*64*64);
  let minX=64,maxX=-1,minY=64,maxY=-1,minZ=64,maxZ=-1,voxels=0;
  // round14：靜態物件底部地面陰影列不堆體素（陰影被堆成實心黑/灰板根因）
  const trimBot=(opts&&opts.trimBottomRows)||0;
  for(let y=0;y<64-trimBot;y++)for(let iz=0;iz<64;iz++)for(let ix=0;ix<64;ix++){
    if(maxDepth&&Math.abs(iz-31.5)>maxDepth/2)continue;
    let ok=true;
    for(const m of ms){const u=m.uMap[iz*64+ix];
      if(u<0||u>63||!m.mask[y*64+u]){ok=false;break;}}
    if(!ok)continue;
    occ[(y*64+iz)*64+ix]=1;voxels++;
    if(ix<minX)minX=ix;if(ix>maxX)maxX=ix;if(y<minY)minY=y;if(y>maxY)maxY=y;
    if(iz<minZ)minZ=iz;if(iz>maxZ)maxZ=iz;
  }
  function sampleColor(dir,ix,y,iz){
    const phi=dir.phi;
    let best=null,bd=1e9;
    for(const m of ms){const d=Math.abs(angNorm(phi-m.phi));if(d<bd){bd=d;best=m;}}
    const u=clamp(best.uMap[iz*64+ix],0,63);
    const spr=S.sprites[best.sprite];
    const px=(uu,yy)=>spr?spr.idx[yy*64+(best.flip?63-uu:uu)]:-1;
    let idx=-1;
    // round14 頂/底面：取該欄最上/最下不透明像素色（表面色），
    // 舊版取頂列輪廓/空白列，fallback 同列最近把黑輪廓塗滿整個頂面成黑板
    if(dir.axis===1&&spr){
      if(dir.sign>0){for(let yy=0;yy<64&&idx<0;yy++)idx=px(u,yy);}
      else{for(let yy=63;yy>=0&&idx<0;yy--)idx=px(u,yy);}
    }
    if(idx<0&&best.colorMap)idx=best.colorMap[y*64+u];
    if(idx<0)idx=px(u,y);
    if(idx<0&&spr){ // 交集外取樣 fallback：2D 最近不透明（舊版只找同列，
      // 整列空白時 idx=-1 落到 palette[0] 純黑，地面黑板根因之一）
      outer:for(let r=1;r<64;r++){
        for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
          if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
          const uu=u+dx,yy=y+dy;
          if(uu<0||uu>63||yy<0||yy>63)continue;
          idx=px(uu,yy);if(idx>=0)break outer;
        }
      }
    }
    if(idx<0)idx=0; // 精靈全透明才可能走到，保留防呆
    return S.palette[idx];
  }
  // Greedy 合併面（round11 效能）：同平面同色相鄰體素面合併為矩形，
  // 靜態物件改體素後面數仍受控，手機旋轉不退步。座標：ix/iy/iz 體素格，
  // iy=63-精靈列（0=腳底），local 像素座標 X=ix-32..ix-31 等。
  const STEP=(opts&&opts.step)||1,N=64/STEP;
  const occS=new Uint8Array(N*N*N);
  for(let iy=0;iy<N;iy++)for(let iz=0;iz<N;iz++)for(let ix=0;ix<N;ix++){
    let any=0;
    for(let dy=0;dy<STEP&&!any;dy++)for(let dz=0;dz<STEP&&!any;dz++)
      for(let dx=0;dx<STEP&&!any;dx++){
        const X=ix*STEP+dx,Y=iy*STEP+dy,Z=iz*STEP+dz;
        if(occ[((63-Y)*64+Z)*64+X])any=1;
      }
    occS[(iy*N+iz)*N+ix]=any;
  }
  const isOcc=(ix,iy,iz)=>ix>=0&&ix<N&&iy>=0&&iy<N&&iz>=0&&iz<N&&
    occS[(iy*N+iz)*N+ix];
  // D07 頂面 shade 1.08->1.0 不夾白；opts.shadeSet 供靜態物件降低方向差，
  // 與遠距 billboard 平均亮度接近，LOD 切換不跳亮度（derived 呈現）
  const shSet=(opts&&opts.shadeSet)||[1.0,0.82,0.88,0.78,1.0,0.55];
  const DIRS=[
    {axis:2,sign:1, phi:0,          sh:shSet[0]},  // 正面 +Z
    {axis:2,sign:-1,phi:Math.PI,    sh:shSet[1]},  // 背面 -Z
    {axis:0,sign:1, phi:Math.PI/2,  sh:shSet[2]},  // 左側 +X
    {axis:0,sign:-1,phi:-Math.PI/2, sh:shSet[3]},  // 右側 -X
    {axis:1,sign:1, phi:0,          sh:shSet[4]},  // 上 +Y
    {axis:1,sign:-1,phi:0,          sh:shSet[5]},  // 下 -Y
  ];
  function quadCorners(dir,s,a,b,c,d){
    const A=a*STEP-32,B=(b+1)*STEP-32,C=c*STEP,D=(d+1)*STEP,Z0=c*STEP-32,Z1=(d+1)*STEP-32,
          S0=s*STEP-32,S1=(s+1)*STEP-32,Y0=s*STEP,Y1=(s+1)*STEP;
    if(dir.axis===2&&dir.sign>0)return[[A,C,S1],[B,C,S1],[B,D,S1],[A,D,S1]];
    if(dir.axis===2)return[[B,C,S0],[A,C,S0],[A,D,S0],[B,D,S0]];
    if(dir.axis===0&&dir.sign>0)return[[S1,C,B],[S1,C,A],[S1,D,A],[S1,D,B]];
    if(dir.axis===0)return[[S0,C,A],[S0,C,B],[S0,D,B],[S0,D,A]];
    if(dir.sign>0)return[[A,Y1,Z1],[B,Y1,Z1],[B,Y1,Z0],[A,Y1,Z0]];
    return[[A,Y0,Z0],[B,Y0,Z0],[B,Y0,Z1],[A,Y0,Z1]];
  }
  const verts=[];let faceCount=0;
  const gridKey=new Int32Array(N*N),gridRGB=new Float32Array(N*N*3);
  const used=new Uint8Array(N*N);
  for(const dir of DIRS){
    for(let s=0;s<N;s++){
      gridKey.fill(-1);
      for(let v=0;v<N;v++)for(let u=0;u<N;u++){
        let ix,iy,iz;
        if(dir.axis===2){ix=u;iy=v;iz=s;}
        else if(dir.axis===0){ix=s;iy=v;iz=u;}
        else{ix=u;iy=s;iz=v;}
        if(!isOcc(ix,iy,iz))continue;
        const nx=ix+(dir.axis===0?dir.sign:0),
              ny=iy+(dir.axis===1?dir.sign:0),
              nz=iz+(dir.axis===2?dir.sign:0);
        if(isOcc(nx,ny,nz))continue;
        const p=sampleColor(dir,ix*STEP+(STEP>>1),63-(iy*STEP+(STEP>>1)),iz*STEP+(STEP>>1));
        const r=Math.min(1,p[0]/255*dir.sh),g=Math.min(1,p[1]/255*dir.sh),
              b=Math.min(1,p[2]/255*dir.sh);
        const gi=v*N+u;
        gridRGB[gi*3]=r;gridRGB[gi*3+1]=g;gridRGB[gi*3+2]=b;
        gridKey[gi]=((r*255|0)<<16)|((g*255|0)<<8)|(b*255|0);
      }
      used.fill(0);
      for(let v=0;v<N;v++)for(let u=0;u<N;u++){
        const gi=v*N+u,k=gridKey[gi];
        if(k<0||used[gi])continue;
        let u2=u;
        while(u2+1<N&&gridKey[v*N+u2+1]===k&&!used[v*N+u2+1])u2++;
        let v2=v;
        outer:while(v2+1<N){
          for(let uu=u;uu<=u2;uu++)
            if(gridKey[(v2+1)*N+uu]!==k||used[(v2+1)*N+uu])break outer;
          v2++;
        }
        for(let vv=v;vv<=v2;vv++)for(let uu=u;uu<=u2;uu++)used[vv*N+uu]=1;
        const q=quadCorners(dir,s,u,u2,v,v2);
        const r=gridRGB[gi*3],g=gridRGB[gi*3+1],b=gridRGB[gi*3+2];
        for(const i of[0,1,2,0,2,3])verts.push(q[i][0],q[i][1],q[i][2],r,g,b);
        faceCount++;
      }
    }
  }
  const model={key,occ,voxels,faceCount,
    maskCount:ms.length,derivedSide:ms.some(m=>m.derived),
    extents:{w:maxX-minX+1,d:maxZ-minZ+1,h:maxY-minY+1},
    bbox:{minX:minX-31.5,maxX:maxX-31.5,minZ:minZ-31.5,maxZ:maxZ-31.5,
          minY:63-maxY,maxY:64-minY},
    verts:(opts&&opts.keepVerts)?new Float32Array(verts):null,
    buf:null,count:verts.length/6};
  if(gl)model.buf=makeBuffer(verts);
  const cacheKeys=Object.keys(modelCache);
  if(cacheKeys.length>=160){ // 靜態物件模型加入後上限提高，LRU 不淘汰本幀
    const victim=cacheKeys.find(k=>modelCache[k]._usedFrame!==(G.frameId||0));
    if(victim){const old=modelCache[victim];
      if(gl&&old&&old.buf)gl.deleteBuffer(old.buf);delete modelCache[victim];}
  }
  modelCache[key]=model;
  return model;
}
function model8(base){ // 8方向組：正面/左前/左側/左後/背面/右後/右側/右前
  const masks=[];for(let k=0;k<8;k++)masks.push({sprite:base+k,phi:k*Math.PI/4});
  return buildVoxelModel("m8_"+base,masks);
}
function model4(sprites){ // 4方向組（受傷 rotate=2）：[正面,左側,背面,右側]
  const phis=[0,Math.PI/2,Math.PI,-Math.PI/2];
  return buildVoxelModel("m4_"+sprites.join("_"),
    sprites.map((s,i)=>({sprite:s,phi:phis[i]})));
}
function modelSingle(si,depth){ // 單方向：正面+鏡像背面+推導左右側面（derived）
  // round9 深度約束保留：屍體高度不退步（死亡幀高度由正面剪影決定）。
  const bb=spriteBBoxCached(si),w=bb.maxX-bb.minX+1,h=bb.maxY-bb.minY+1;
  const d=depth||clamp(Math.min(Math.round(w*0.4),Math.max(8,Math.round(h*0.9))),8,30);
  const key="m1s_"+si+"_"+d;
  // D33 快取命中先回傳，不先算 sideMask 引數（每幀熱點根因）
  if(modelCache[key])return buildVoxelModel(key,[]);
  return buildVoxelModel(key,[
    {sprite:si,phi:0},
    {sprite:si,phi:Math.PI,flip:true,derived:true},
    sideMask(si,1,d),sideMask(si,-1,d)],d);
}
// 靜態物件/道具/掉落物（原版單方向精靈）：正面+鏡像背面+推導側面。
// 深度依物件型態推導（derived 呈現層）：扁平物（血窪/骨頭/鑰匙/食物）
// 薄、家具/桶/燈柱厚、旗/柵欄/藤蔓薄板。keepVerts 供合併幾何。
// round15 全面稽核（逐精靈量測 sprite2-49 底部列/寬深高，derived 呈現層）：
// 多數精靈底部有淺灰地面陰影橢圓列（灰125-170），round14 只裁深色陰影，
// 淺灰陰影被堆成灰色長板（使用者截圖：武器/道具前灰綠長板根因）。
// 改逐精靈陰影裁切列數表（依底部列寬度突增/中性灰比例量測）+
// 逐精靈深度表（小型道具/武器薄、家具厚、牆面物薄板），不再用寬度公式
// 把扁平寬物堆成滿格厚板。地板扁平物（血窪/骨頭/碎屑）改貼地 decal，
// 不堆體素（原版即地面圖案，堆高必變奇怪厚板）。
const STATIC_FLOOR_FLAT=new Set([2,11,21,36,40,43,44,45]);
const STATIC_TRIM={3:6,4:5,5:6,6:5,7:3,8:3,10:5,12:4,13:3,14:4,15:5,16:5,
  18:4,19:4,20:4,22:3,23:3,24:4,25:2,26:3,27:4,28:2,29:5,30:5,31:3,32:4,
  33:2,34:3,35:3,37:3,38:3,39:3,41:3,46:3,47:2,48:2};
const STATIC_DEPTH={3:20,4:18,5:10,6:16,7:10,8:6,9:20,10:16,12:14,13:14,
  14:14,15:18,16:14,17:8,18:14,19:16,20:16,22:4,23:4,24:20,25:12,26:8,
  27:10,28:5,29:6,30:7,31:5,32:6,33:9,34:7,35:5,37:20,38:24,39:24,41:6,
  42:6,46:10,47:16,48:8,49:6};
function modelStatic(si){
  const bb=spriteBBoxCached(si),w=bb.maxX-bb.minX+1,h=bb.maxY-bb.minY+1;
  let d=STATIC_DEPTH[si];
  if(d==null)d=h<=15?clamp(Math.round(w*0.35),5,18)
                     :clamp(Math.round(w*0.45),8,24);
  const trim=STATIC_TRIM[si]||0;
  const key="mst15_"+si+"_"+d+"_"+trim;
  if(modelCache[key])return buildVoxelModel(key,[]); // D33 快取先行
  return buildVoxelModel(key,[
    {sprite:si,phi:0},
    {sprite:si,phi:Math.PI,flip:true,derived:true},
    sideMask(si,1,d,0.55),sideMask(si,-1,d,0.55)],d,
    {keepVerts:true,step:2,shadeSet:[1,.9,.94,.94,1,.6],
     trimBottomRows:trim}); // D07 flatShade
}
// 模型剪影 IoU（量化用）：投影模型佔據與各方向精靈剪影比對
function modelIoU(model,si,phi){
  const spr=S.sprites[si];if(!spr||!model)return 0;
  const proj=new Uint8Array(64*64);
  const c=Math.cos(phi),s=Math.sin(phi);
  for(let y=0;y<64;y++)for(let iz=0;iz<64;iz++)for(let ix=0;ix<64;ix++){
    if(!model.occ[(y*64+iz)*64+ix])continue;
    const u=Math.floor(32+(ix-31.5)*c-(iz-31.5)*s);
    if(u>=0&&u<64)proj[y*64+u]=1;
  }
  let inter=0,union=0;
  for(let i=0;i<4096;i++){
    const a=proj[i]===1,b=spr.idx[i]>=0;
    if(a&&b)inter++;if(a||b)union++;
  }
  return union?inter/union:0;
}

// ---------- 真3D命中幾何（使用者規格：命中重新寫）----------
// 玩家/敵人射擊皆以3D射線與牆/門/暗門/物件/敵人體素/玩家盒相交，取最近命中。
// 不沿用原版2D格子機率判定；傷害數值維持原版，無頭部倍率（分段僅回報部位）。
function rayAABB(o,d,min,max){
  let tmin=0,tmax=Infinity;
  for(let i=0;i<3;i++){
    if(Math.abs(d[i])<1e-9){if(o[i]<min[i]||o[i]>max[i])return null;}
    else{
      let t1=(min[i]-o[i])/d[i],t2=(max[i]-o[i])/d[i];
      if(t1>t2){const t=t1;t1=t2;t2=t;}
      tmin=Math.max(tmin,t1);tmax=Math.min(tmax,t2);
      if(tmin>tmax)return null;
    }
  }
  return tmin;
}
function tileAt(L,x,y){
  if(x<0||y<0||x>=L.w||y>=L.h)return 1;
  return L.p0[y*L.w+x];
}
function isWallTile(L,x,y){const v=tileAt(L,x,y);return v>=1&&v<=89;}
// 射線 vs 牆格（DDA）：回傳最近牆面距離
function pushwallOccupies(L,x,y){ // R12-36 暗門 actorat：未移動佔 pw.x/y，移動中佔起點格與目前格
  return L.pushwalls.some(pw=>(pw.x===x&&pw.y===y)||
    (pw.moving&&Math.floor(pw.bx)===x&&Math.floor(pw.bz)===y));
}
function pushwallMovedOrigin(L,x,y){ // R12-35/36 暗門已離開的原格可通行
  return L.pushwalls.some(pw=>(pw.ox??pw.x)===x&&(pw.oy??pw.y)===y&&
    (pw.done||pw.dist>0.6));
}
function rayWalls(L,o,d,maxDist){
  let x=Math.floor(o[0]),y=Math.floor(o[2]);
  const stepX=d[0]>0?1:-1,stepY=d[2]>0?1:-1;
  const tdx=Math.abs(1/(d[0]||1e-9)),tdy=Math.abs(1/(d[2]||1e-9));
  let tmx=d[0]!==0?((d[0]>0?(x+1-o[0]):(o[0]-x))*tdx):Infinity;
  let tmy=d[2]!==0?((d[2]>0?(y+1-o[2]):(o[2]-y))*tdy):Infinity;
  let t=0;
  for(let i=0;i<256;i++){
    if(isWallTile(L,x,y)&&t>0.0001){
      // 暗門已移走的原格不是隱形牆（round9 F1）
      const pwMoved=pushwallMovedOrigin(L,x,y); // R12-36 原格以 ox/oy 判定，目的地由暗門 AABB 擋
      if(pwMoved){/* 穿過 */}
      else{
      const py=o[1]+d[1]*t;
      if(py>=-0.001&&py<=1.001)return {dist:t,kind:"wall",tx:x,ty:y};
      // 射線在牆格上方/下方通過（跳躍/俯仰）：地板天花板另行判定，繼續
      if(py>1&&d[1]>=0)return null;
      if(py<0&&d[1]<=0)return null;
      }
    }
    if(tmx<tmy){t=tmx;tmx+=tdx;x+=stepX;}else{t=tmy;tmy+=tdy;y+=stepY;}
    if(t>maxDist)return null;
  }
  return null;
}
function doorAABB(door){
  // 門板：格中心面薄板（與兩側牆面齊平對齊門框），開啟時沿牆面滑滿一格入牆
  // （原版 position 0..0xffff 全程一格，proven；舊版滑 0.92 格全開仍凸出 0.08 格）
  const slide=door.open*1.0, th=0.045;
  if(door.vertical){ // 門板面朝東西，沿 z 滑
    return {min:[door.x+0.5-th,0,door.y-slide],max:[door.x+0.5+th,1,door.y+1-slide]};
  }else{
    return {min:[door.x-slide,0,door.y+0.5-th],max:[door.x+1-slide,1,door.y+0.5+th]};
  }
}
function raycastWorld(o,d,maxDist,opts){
  opts=opts||{};
  const L=G.level;if(!L)return null;
  let best=null;
  const consider=(hit)=>{if(hit&&hit.dist<=maxDist&&(!best||hit.dist<best.dist))best=hit;};
  consider(rayWalls(L,o,d,maxDist));
  // 地板/天花板
  if(d[1]<-1e-9){const t=-o[1]/d[1];if(t>0)consider({dist:t,kind:"floor"});}
  if(d[1]>1e-9){const t=(1-o[1])/d[1];if(t>0)consider({dist:t,kind:"ceiling"});}
  // 門板
  for(const door of L.doors.values()){
    if(door.open>=0.99)continue; // B38 統一門檻0.99
    // D36 距離預篩（同暗門/靜態物件），不全表掃門做 AABB
    if(Math.abs(door.x+0.5-o[0])>maxDist+1||
       Math.abs(door.y+0.5-o[2])>maxDist+1)continue;
    const bb=doorAABB(door),t=rayAABB(o,d,bb.min,bb.max);
    if(t!=null&&t>0.0001)consider({dist:t,kind:"door",door});
  }
  // 暗門方塊
  for(const pw of L.pushwalls){
    if(Math.abs(pw.bx+0.5-o[0])>maxDist+1||Math.abs(pw.bz+0.5-o[2])>maxDist+1)continue; // B43 距離預篩
    const t=rayAABB(o,d,[pw.bx,0,pw.bz],[pw.bx+1,1,pw.bz+1]);
    if(t!=null&&t>0.0001)consider({dist:t,kind:"pushwall",pw});
  }
  // 阻擋物件（桌/柱/盔甲等）：AABB 依精靈內容寬度
  if(!opts.ignoreStatics)for(const st of L.statics){
    if(st.taken||!st.block)continue;
    if(Math.abs(st.x-o[0])>maxDist+1||Math.abs(st.z-o[2])>maxDist+1)continue; // B61 距離預篩
    // D20 子彈/LOS 射線貼合視覺寬度 st.hw（下限0.2防過窄）；
    // 移動碰撞維持整格 actorat proven 規則不動
    const hw=Math.max(0.2,st.hw||0.45);
    const t=rayAABB(o,d,[st.x-hw,0,st.z-hw],[st.x+hw,st.top||1,st.z+hw]);
    if(t!=null&&t>0.0001)consider({dist:t,kind:"static",st});
  }
  // 敵人體素
  if(!opts.ignoreEnemies)for(const e of L.enemies){
    if(e.state==="dead"||e.hp<=0||e.type==="ghost")continue; // 幽靈不可射擊 proven
    const hit=rayEnemyVoxel(e,o,d,maxDist);
    if(hit)consider(hit);
  }
  if(best)best.point=[o[0]+d[0]*best.dist,o[1]+d[1]*best.dist,o[2]+d[2]*best.dist];
  return best;
}
// 射線 vs 敵人多角度堆疊體素模型（逐體素 DDA，透明像素旁不命中）
function rayEnemyVoxel(e,o,d,maxDist){
  const m=e.model;if(!m)return null;
  const fx=Math.sin(e.facing),fz=-Math.cos(e.facing);
  const lx=-Math.cos(e.facing),lz=-Math.sin(e.facing);
  const rx=o[0]-e.x,rz=o[2]-e.z;
  // local 像素座標：gx=X+32（左正）, gy=高, gz=Z+32（前正）
  const lo=[(rx*lx+rz*lz)*64+32, o[1]*64, (rx*fx+rz*fz)*64+32];
  const ld=[(d[0]*lx+d[2]*lz)*64, d[1]*64, (d[0]*fx+d[2]*fz)*64];
  const bbMin=[m.bbox.minX+32,m.bbox.minY,m.bbox.minZ+32];
  const bbMax=[m.bbox.maxX+33,m.bbox.maxY,m.bbox.maxZ+33];
  const tBox=rayAABB(lo,ld,bbMin,bbMax);
  if(tBox==null)return null;
  // Amanatides & Woo voxel traversal（t 以世界距離計：local 放大64倍，t相同）
  let gx=Math.floor(lo[0]+ld[0]*Math.max(tBox,0.0001));
  let gy=Math.floor(lo[1]+ld[1]*Math.max(tBox,0.0001));
  let gz=Math.floor(lo[2]+ld[2]*Math.max(tBox,0.0001));
  const step=[ld[0]>0?1:-1,ld[1]>0?1:-1,ld[2]>0?1:-1];
  const tDelta=[Math.abs(1/(ld[0]||1e-9)),Math.abs(1/(ld[1]||1e-9)),Math.abs(1/(ld[2]||1e-9))];
  const start=[lo[0]+ld[0]*Math.max(tBox,0),lo[1]+ld[1]*Math.max(tBox,0),lo[2]+ld[2]*Math.max(tBox,0)];
  const cell=[gx,gy,gz];
  let tMax=[0,1,2].map(i=>{
    if(Math.abs(ld[i])<1e-9)return Infinity;
    const boundary=step[i]>0?cell[i]+1:cell[i];
    return Math.max(tBox,0)+(boundary-start[i])/ld[i];
  });
  let t=Math.max(tBox,0);
  for(let i=0;i<220;i++){
    if(t>maxDist)return null;
    const ix=cell[0],iz=cell[2],row=63-cell[1];
    if(ix>=0&&ix<64&&iz>=0&&iz<64&&row>=0&&row<64&&m.occ[(row*64+iz)*64+ix]){
      const hgt=cell[1]; // 像素高
      const segment=hgt>=47?"head":(hgt>=26?"torso":"legs");
      return {dist:t,kind:"enemy",enemy:e,segment,voxel:[ix,row,iz]};
    }
    let axis=0;
    if(tMax[1]<tMax[axis])axis=1;
    if(tMax[2]<tMax[axis])axis=2;
    t=tMax[axis];cell[axis]+=step[axis];tMax[axis]+=tDelta[axis];
    if(cell[0]<-2||cell[0]>66||cell[1]<-2||cell[1]>66||cell[2]<-2||cell[2]>66)return null;
  }
  return null;
}
// 3D 視線：a->b 是否被牆/門/物件擋住
// 原版 CheckLine（exe 0x14205）8.8 fixed 步進：牆擋、門以絕對 intercept
// 門檻判定（doorposition>=intercept 才通，proven 公式）。AI 視線用此，
// 真3D子彈命中保留使用者規格 raycastWorld。
function checkLineOriginal(ax,az,bx,bz){
  const L=G.level;if(!L)return false;
  let x1=Math.round(ax*256),y1=Math.round(az*256);
  const x2=Math.round(bx*256),y2=Math.round(bz*256);
  const xt1=x1>>8,yt1=y1>>8,xt2=x2>>8,yt2=y2>>8;
  const xdist=Math.abs(xt2-xt1),ydist=Math.abs(yt2-yt1);
  let xstep,ystep;
  if(xt2>xt1){xstep=256;}else if(xt2<xt1){xstep=-256;}else xstep=0;
  if(yt2>yt1){ystep=256;}else if(yt2<yt1){ystep=-256;}else ystep=0;
  let partial;
  if(xstep>0)partial=256-(x1&255);else if(xstep<0)partial=(x1&255);else partial=256;
  let xpartial=partial;
  if(ystep>0)partial=256-(y1&255);else if(ystep<0)partial=(y1&255);else partial=256;
  let ypartial=partial;
  const xdelta=xdist?Math.floor(((y2-y1)<<8)/Math.abs(x2-x1))*(xstep>0?1:-1):0;
  const ydelta=ydist?Math.floor(((x2-x1)<<8)/Math.abs(y2-y1))*(ystep>0?1:-1):0;
  // 簡化等效步進：逐格 DDA，門格以 intercept 門檻判定
  let cx=xt1,cy=yt1;
  const dx=bx-ax,dz=bz-az,dist=Math.hypot(dx,dz);
  if(dist<0.001)return true;
  const stepX=dx>0?1:-1,stepY=dz>0?1:-1;
  const tdx=Math.abs(1/(dx/dist||1e-9)),tdy=Math.abs(1/(dz/dist||1e-9));
  let tmx=dx!==0?((dx>0?(cx+1-ax):(ax-cx))/(Math.abs(dx)/dist)):Infinity;
  let tmy=dz!==0?((dz>0?(cy+1-az):(az-cy))/(Math.abs(dz)/dist)):Infinity;
  let t=0;
  for(let i=0;i<256;i++){
    if(cx===xt2&&cy===yt2)return true;
    if(!(cx===xt1&&cy===yt1)){
      const v=tileAt(L,cx,cy);
      const door=L.doors.get(cx+","+cy);
      if(door){
        // intercept 約為沿門平面絕對座標/256（derived 詮釋，最大約25%）
        const along=door.vertical?Math.abs((az+dz/dist*t)%1):Math.abs((ax+dx/dist*t)%1);
        const intercept=along*0.25;
        if(door.open<intercept)return false;
      }else if(pushwallOccupies(L,cx,cy))return false; // R12-36 暗門目的地擋 CheckLine
      else if(v>=1&&v<=89){
        if(!pushwallMovedOrigin(L,cx,cy))return false;
      }
    }
    if(tmx<tmy){t=tmx;tmx+=tdx;cx+=stepX;}else{t=tmy;tmy+=tdy;cy+=stepY;}
    if(t>dist)return true;
  }
  return true;
}
function losClear(ax,ay,az,bx,by,bz){
  const dx=bx-ax,dy=by-ay,dz=bz-az;
  const dist=Math.hypot(dx,dy,dz);
  if(dist<0.001)return true;
  // 原版 CheckLine 只查牆/門，裝飾物件不擋視線（round7：桌椅/植物擋住
  // 中心射線時敵人永遠不警覺，看起來像假人）；子彈命中仍查物件
  const hit=raycastWorld([ax,ay,az],[dx/dist,dy/dist,dz/dist],dist,
    {ignoreEnemies:true,ignoreStatics:true});
  return !hit||hit.dist>=dist-0.12;
}
// 玩家盒（敵人射擊判定）
function rayPlayer(o,d,maxDist){
  const t=rayAABB(o,d,[P.x-0.22,P.jumpY,P.z-0.22],[P.x+0.22,P.jumpY+playerHeight(),P.z+0.22]);
  return (t!=null&&t<=maxDist)?t:null;
}

// ---------- 關卡載入 ----------
const _bboxCache={}; // D33 精靈資料不變，bbox memoize
function spriteBBoxCached(si){
  return _bboxCache[si]||(_bboxCache[si]=spriteBBox(si));
}
function spriteBBox(si){
  const s=S.sprites[si];let minX=64,maxX=-1,minY=64,maxY=-1;
  for(let y=0;y<64;y++)for(let x=0;x<64;x++)if(s.idx[y*64+x]>=0){
    if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}
  if(maxX<0)return {minX:0,maxX:63,minY:0,maxY:63};
  return {minX,maxX,minY,maxY};
}
function loadLevel(index,keepPlayer){
  const m=S.maps[index];if(!m)return false;
  G.levelIndex=index;G.levelTime=0;
  const L={map:m,w:m.w,h:m.h,p0:m.planes[0].slice(),p1:m.planes[1].slice(),
    p2:m.planes[2].slice(),doors:new Map(),pushwalls:[],statics:[],
    enemies:[],spawn:{x:29.5,z:57.5,yaw:0},exitDoors:[],
    wallBuf:null,wallCount:0,floorCount:0,ceilCount:0};
  G.level=L;L.instance=(G.levelInstance=(G.levelInstance||0)+1);L.projectiles=[];L.drops=[];L.effects=[]; // B20 血花
  paintFlat(index);
  // 門與暗門（plane0 門值 / plane1=98 暗門，derived 對應見報告）
  for(let y=0;y<L.h;y++)for(let x=0;x<L.w;x++){
    const v=L.p0[y*L.w+x],p1=L.p1[y*L.w+x];
    if(v>=90&&v<=101){
      const type=v<=91?"normal":(v<=93?"gold":(v<=95?"silver":"elevator"));
      const vertical=(v%2===0);
      const door={x,y,code:v,type,vertical,open:0,state:"closed",timer:0,
        // 門板貼圖 proven（HitHorizDoor lock switch exe 0x11c68）：
        // 一般 wall98/99、電梯 wall102/103、鎖門 wall104/105、門框 jamb 100/101。
        tex:(type==="elevator"?102:(type==="normal"?98:104))+(vertical?1:0)};
      L.doors.set(x+","+y,door);
      if(type==="elevator")L.exitDoors.push(door);
    }
    if(p1===98)L.pushwalls.push({x,y,ox:x,oy:y,bx:x,bz:y,dir:null,dist:0,moving:false,done:false,
      tex:Math.max(0,(tileAt(L,x,y)-1)*2)}); // B39 ox/oy 原格
    if(p1>=19&&p1<=22){
      L.spawn={x:x+0.5,z:y+0.5,yaw:[0,Math.PI/2,Math.PI,-Math.PI/2][p1-19]};
    }
  }
  // 靜態物件/道具
  G.stats={kills:0,killTotal:0,treasure:0,treasureTotal:0,secrets:0,
    secretTotal:L.pushwalls.length,ghostTotal:0}; // B42 幽靈計入killTotal揭露
  for(let y=0;y<L.h;y++)for(let x=0;x<L.w;x++){
    const p1=L.p1[y*L.w+x];
    const def=STATIC_DEFS[p1];
    // D17 牆格內物件跳過計數（60關僅E4M2 (52,52)一例），供回歸斷言
    if(def&&(L.p0[y*L.w+x]>=1&&L.p0[y*L.w+x]<=89))
      L.skippedStatics=(L.skippedStatics||0)+1;
    if(def&&!(L.p0[y*L.w+x]>=1&&L.p0[y*L.w+x]<=89)){ // 牆格內物件不生成(E4M2唯一)
      const bb=spriteBBox(def.sprite);
      L.statics.push({x:x+0.5,z:y+0.5,tx:x,ty:y,code:p1,sprite:def.sprite,
        block:!!def.block,pickup:def.pickup||null,taken:false,
        hw:clamp((bb.maxX-bb.minX+1)/64/2,0.12,0.45),
        top:clamp((64-bb.minY)/64,0.2,1)});
      if(def.pickup&&(def.pickup.kind==="treasure"||def.pickup.kind==="life"))G.stats.treasureTotal++; // 1UP計入寶物 proven GetBonus type18
    }
    const ed=ENEMY_CODE_MAP[p1];
    if(ed&&ed.diff<=G.difficulty){
      const en=makeEnemy(ed.type,x+0.5,y+0.5,ed.dir,ed.mode);
      if(ed.type==="ghost"){ // C1 proven 顏色順序 [288紅,292橙,290粉紅,294藍]
        const base=[288,292,290,294][p1-224]||288; // SpawnGhost jump table 0x171d9
        // R12-28 SpawnGhost proven：立即 chase、speed 1500=1.602格/秒、初始向東，不等警覺
        en.def=Object.assign({},en.def,{stand:base,walk:[base,base+1],
          shootFrames:[base],deathFrames:[base],speed:1.602,patrolSpeed:1.602});
        en.state="chase";en.alert=true;en.ambush=true;en.dir8=0;en.facing=Math.PI/2;}
      en.ambush=(L.p0[y*L.w+x]===106)||!!en.def.boss; // Boss/幽靈spawn固定ambush flag0x40(exe 0x16d90等)
      L.enemies.push(en);
      G.stats.killTotal++;
      if(ed.type==="ghost")G.stats.ghostTotal++; // B42
    }
  }
  if(!keepPlayer){
    P.x=L.spawn.x;P.z=L.spawn.z;P.yaw=L.spawn.yaw;P.pitch=0;P.jumpY=0;P.vy=0;P.dead=false;
  }
  // B61：statics 格座標索引（碰撞/tryWalk/拾取只查鄰格）
  L.staticGrid=new Map();
  for(const st of L.statics){
    const k=st.tx+","+st.ty;
    if(!L.staticGrid.has(k))L.staticGrid.set(k,[]);
    L.staticGrid.get(k).push(st);
  }
  buildLevelGeometry();
  // B19：預建全部狀態模型含一般敵人 walk 四幀與希特勒二階段，避免首次追擊/變身卡頓
  for(const e of L.enemies){
    enemyModel(e);
    const d=e.def;
    const prebuild=dd=>{
      for(const f of dd.deathFrames||[])modelSingle(f);
      for(const f of dd.shootFrames||[])if(!Array.isArray(f))modelSingle(f);
      if(dd.painFrames)for(const fr of dd.painFrames)model4(fr);
      for(const w of dd.walk||[]){if(dd.boss||e.type==="ghost")modelSingle(w);else model8(w);}
      if(dd.stand!=null){if(dd.boss||e.type==="ghost")modelSingle(dd.stand);else model8(dd.stand);}
    };
    prebuild(d);
    if(d.phase2)prebuild(Object.assign({},d,d.phase2));
  }
  // D22 預建投射物（針筒/火球/火箭/煙）、血花、掉落物模型，
  // 避免首次命中/Boss首次射擊在 draw 路徑同步建模卡頓（快取跨關保留）
  for(const si of[317,318,319,320,326,327,378,379,380,381,382,383,384])
    modelSingle(si);
  model8(370);
  for(const si of[STATIC_SPRITE.clip,STATIC_SPRITE.mgDrop,22])modelStatic(si);
  return true;
}
function makeEnemy(type,x,z,dir,mode){
  const def=ENEMY_TYPES[type]||BOSS_TYPES[type];
  const facing=dir*Math.PI/2;
  return {type,def,x,z,facing,homeDir:facing,
    hp:def.hpTable?def.hpTable[G.difficulty]:def.hp,state:mode==="patrol"?"patrol":"stand",mode,
    alert:false,animT:rnd()*0.4,frame:0,stateT:0,
    painT:0,fallT:0,model:null,modelKey:"",dead:false,
    // 原版AI欄位（round5）：8方向dir、格座標、反應倒數temp1、閃避旗標、等門
    dir8:dir8FromAngle(facing),homeDir8:dir8FromAngle(facing),tx:Math.floor(x),ty:Math.floor(z),
    atCenter:true,temp1:0,reacting:false,dodge:false,waitDoor:null,
    ambush:!!def.boss,shootFired:0};
}
function enemyModel(e){
  let key,model;
  const def=e.def;
  if(e.state==="die"||e.state==="dead"){
    const frames=def.deathFrames||[def.stand];
    // B14/B15：逐幀 tictime（deathTics 優先，否則 deathTic）
    let fi=frames.length-1;
    if(e.state!=="dead"){
      let acc=0;fi=frames.length-1;
      for(let i=0;i<frames.length;i++){
        acc+=(def.deathTics?def.deathTics[i]:(def.deathTic||10));
        if(e.stateT*70<acc){fi=i;break;}
      }
    }
    key="die"+frames[fi];model=modelSingle(frames[fi]);
  }else if(e.state==="pain"&&def.painFrames){
    const fr=def.painFrames[e.painVariant||0];
    // round11：受傷rotate=2四張為方向變體，交集堆疊會縮成小模型；
    // 改以正面受傷幀做正面+鏡像背面+推導側面（derived），尺寸正確
    key="pain1_"+fr[0];model=modelSingle(fr[0]);
  }else if(e.state==="shoot"&&def.shootFrames){
    // 射擊幀依原版 tictime 均分（守衛20/20/20tic）；舊版0.14秒/幀使
    // 槍口火光幀定格40tic，看起來像假人（round7）
    // 射擊幀依狀態 tictime 逐幀（非等分）：守衛20/20/20、軍官6/20/10等
    const ftics=def.shootTics||def.shootFrames.map(()=>20);
    let acc=0,fi=def.shootFrames.length-1;
    for(let i=0;i<ftics.length;i++){acc+=ftics[i];
      if(e.stateT*70<acc){fi=i;break;}}
    const fr=def.shootFrames[fi];
    if(Array.isArray(fr)){key="shoot4_"+fr.join("_");model=model4(fr);}
    else{key="shoot1_"+fr;model=modelSingle(fr);}
  }else if(e.state==="bite"){ // B17 狗咬 135,136,137,135 各10tic
    const fr=def.shootFrames||[def.stand];
    const fi=clamp(Math.floor(e.stateT*70/10),0,fr.length-1);
    key="bite"+fr[fi];model=modelSingle(fr[fi]);
  }else if(e.state==="chase"||e.state==="patrol"){
    // 走路幀 tictime proven：巡邏20/5/15/20/5/15、追擊10/3/8/10/3/8（6狀態）
    // R12-33 二階段 walk tictimes proven [6,4,2,6,4,2]（stand345 辨識）
    const seq=def.stand===345?[6,4,2,6,4,2]
      :(e.state==="patrol"?[20,5,15,20,5,15]:[10,3,8,10,3,8]);
    const cyc=seq.reduce((a,b)=>a+b,0);
    let tt=(e.animT*70)%cyc,wi=0;
    for(let i=0;i<seq.length;i++){if(tt<seq[i]){wi=i;break;}tt-=seq[i];}
    // B13：狀態表 shapenum 序 [0,0,1,2,2,3]；B17 幽靈 10tic 雙幀自迴圈
    const base=e.type==="ghost"
      ?def.walk[Math.floor(e.animT*70/10)%def.walk.length]
      :def.walk[[0,0,1,2,2,3][wi]%def.walk.length];
    key="walk"+base;model=(def.boss||e.type==="ghost")?modelSingle(base):model8(base);
  }else{
    key="stand"+def.stand;model=(def.boss||e.type==="ghost")?modelSingle(def.stand):model8(def.stand);
  }
  e.model=model;e.modelKey=key;
  return model;
}
// ---------- 關卡幾何（原版地圖格長出3D空間）----------
function buildLevelGeometry(){
  const L=G.level;if(!L||!gl)return;
  const floorV=[],ceilV=[],wallV=[];
  function quad(arr,p,uv,shade){const idx=[0,1,2,0,2,3];
    for(const i of idx)arr.push(p[i][0],p[i][1],p[i][2],uv[i*2],uv[i*2+1],shade);}
  for(let y=0;y<L.h;y++)for(let x=0;x<L.w;x++){
    if(isWallTile(L,x,y)&&!L.pushwalls.some(pw=>pw.x===x&&pw.y===y))continue;
    // D10 UV 取兩半中心帶，掠射 mip 不在 u=0.5 邊界混色（純色不需滿幅）
    quad(floorV,[[x,0,y+1],[x+1,0,y+1],[x+1,0,y],[x,0,y]],[.24,1,.26,1,.26,0,.24,0],1);
    quad(ceilV,[[x,1,y],[x+1,1,y],[x+1,1,y+1],[x,1,y+1]],[.74,1,.76,1,.76,0,.74,0],1);
  }
  for(let y=0;y<L.h;y++)for(let x=0;x<L.w;x++){
    const v=L.p0[y*L.w+x];
    if(v<1||v>89)continue;
    // B39：暗門原格永不繪牆面（移動中/完成後入口不被牆面封住）
    if(L.pushwalls.some(pw=>(pw.ox??pw.x)===x&&(pw.oy??pw.y)===y))continue;
    const light=(v-1)*2,dark=light+1;
    const dirs=[
      [0,-1,[[x,0,y],[x+1,0,y],[x+1,1,y],[x,1,y]],light,1],
      // D06 明暗只由 light/dark 貼圖決定（proven），不再乘方向 shade 雙重變暗
      [0, 1,[[x+1,0,y+1],[x,0,y+1],[x,1,y+1],[x+1,1,y+1]],light,1],
      [-1,0,[[x,0,y+1],[x,0,y],[x,1,y],[x,1,y+1]],dark,1],
      [1, 0,[[x+1,0,y],[x+1,0,y+1],[x+1,1,y+1],[x+1,1,y]],dark,1]];
    for(const [dx,dy,p,texI,sh] of dirs){
      const nv=tileAt(L,x+dx,y+dy);
      if(nv>=1&&nv<=89){
        // B39：鄰格是已移動暗門原格時補牆面，推動期間不露破洞
        const npw=L.pushwalls.find(pw=>(pw.ox??pw.x)===x+dx&&(pw.oy??pw.y)===y+dy);
        if(!(npw&&(npw.moving||npw.done||npw.dist>0)))continue;
      }
      // 門框側牆（通道側面）：改門框色帶，與門板同色系對齊，不再用牆紋造成錯位感
      const door=L.doors.get((x+dx)+","+(y+dy));
      const isJamb=door&&((door.vertical&&dy!==0)||(!door.vertical&&dx!==0));
      if(isJamb){
        const frameTex=100+(dy!==0?0:1); // jamb wall100/101 proven 0x11a64
        quad(wallV,p,uvRectStrip(frameTex,WALL_COLS,S.walls.length),sh*0.92);
      }else{
        quad(wallV,p,uvRectFlip(texI,WALL_COLS,S.walls.length),sh);
      }
    }
  }
  // D12 邊界非牆格（60關僅E1M3 (7,63)區域碼地板）朝圖外補牆面，
  // 不露出地圖外虛空；不改地圖資料與碰撞（tileAt 越界回1 proven 行為不動）
  for(let y=0;y<L.h;y++)for(let x=0;x<L.w;x++){
    if(x!==0&&y!==0&&x!==L.w-1&&y!==L.h-1)continue;
    const v=L.p0[y*L.w+x];
    if(v>=1&&v<=101)continue; // 牆/門邊界正常
    const uvB=uvRectFlip(14,WALL_COLS,S.walls.length); // 牆8 light 貼圖
    if(x===0)quad(wallV,[[0,0,y+1],[0,0,y],[0,1,y],[0,1,y+1]],uvB,1);
    if(x===L.w-1)quad(wallV,[[L.w,0,y],[L.w,0,y+1],[L.w,1,y+1],[L.w,1,y]],uvB,1);
    if(y===0)quad(wallV,[[x,0,0],[x+1,0,0],[x+1,1,0],[x,1,0]],uvB,1);
    if(y===L.h-1)quad(wallV,[[x+1,0,L.h],[x,0,L.h],[x,1,L.h],[x+1,1,L.h]],uvB,1);
  }
  // B43：靜止暗門方塊併入靜態幾何（E2M8 179面不再每幀重建），移動中者走動態
  for(const pw of L.pushwalls){
    if(pw.moving)continue;
    const x=pw.bx,z=pw.bz,uvL=uvRectFlip(pw.tex,WALL_COLS,S.walls.length),
          uvD=uvRectFlip(Math.min(105,pw.tex+1),WALL_COLS,S.walls.length);
    quad(wallV,[[x,0,z],[x+1,0,z],[x+1,1,z],[x,1,z]],uvL,1);
    quad(wallV,[[x+1,0,z+1],[x,0,z+1],[x,1,z+1],[x+1,1,z+1]],uvL,1); // D06
    quad(wallV,[[x,0,z+1],[x,0,z],[x,1,z],[x,1,z+1]],uvD,1);
    quad(wallV,[[x+1,0,z],[x+1,0,z+1],[x+1,1,z+1],[x+1,1,z]],uvD,1);
  }
  const all=[...floorV,...ceilV,...wallV];
  if(L.wallBuf)gl.deleteBuffer(L.wallBuf);
  L.wallBuf=makeBuffer(all);
  L.floorCount=floorV.length/6;L.ceilCount=ceilV.length/6;
  L.wallCount=wallV.length/6;L.totalCount=all.length/6;
}
// 動態幾何：門板、暗門、物件 billboard（每幀重建小緩衝）
let dynBuf=null,sprBuf=null;const dynVerts=[],sprVerts=[];
const dynCap=new WeakMap();
const dynScratch=new WeakMap();
function uploadDynamic(buf,arr){
  if(!buf){buf=gl.createBuffer();}
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  let data=dynScratch.get(buf);
  if(!data||data.length<arr.length){data=new Float32Array(Math.max(4096,arr.length*2));
    dynScratch.set(buf,data);}
  data.set(arr);data=data.subarray(0,arr.length);
  if((dynCap.get(buf)||0)<data.byteLength){
    gl.bufferData(gl.ARRAY_BUFFER,data.byteLength*2,gl.DYNAMIC_DRAW);
    dynCap.set(buf,data.byteLength*2);
  }
  gl.bufferSubData(gl.ARRAY_BUFFER,0,data);
  return buf;
}
function buildDynamicVerts(){
  const L=G.level,texV=dynVerts;texV.length=0;
  function quad(arr,p,uv,shade){const idx=[0,1,2,0,2,3];
    for(const i of idx)arr.push(p[i][0],p[i][1],p[i][2],uv[i*2],uv[i*2+1],shade);}
  // 門板（滑動）：格中心面、滿格寬高、兩側門邊+上緣齊全，斜看不露縫不浮空
  for(const door of L.doors.values()){
    if(door.open>=0.999)continue; // B38 與碰撞/子彈門檻一致化（0.99前仍繪殘片）
    const bb=doorAABB(door),uv=uvRect(door.tex,WALL_COLS,S.walls.length);
    const uvE=uvRectStrip(door.tex,WALL_COLS,S.walls.length);
    const [x0,y0,z0]=bb.min,[x1,y1,z1]=bb.max;
    if(door.vertical){
      quad(texV,[[x0,0,z0],[x0,0,z1],[x0,1,z1],[x0,1,z0]],uv,.95);
      quad(texV,[[x1,0,z1],[x1,0,z0],[x1,1,z0],[x1,1,z1]],uv,.85);
      quad(texV,[[x0,0,z0],[x1,0,z0],[x1,1,z0],[x0,1,z0]],uvE,.62); // 北門邊
      quad(texV,[[x1,0,z1],[x0,0,z1],[x0,1,z1],[x1,1,z1]],uvE,.62); // 南門邊
      quad(texV,[[x0,1,z0],[x0,1,z1],[x1,1,z1],[x1,1,z0]],uvE,.7);  // 上緣
    }else{
      quad(texV,[[x1,0,z0],[x0,0,z0],[x0,1,z0],[x1,1,z0]],uv,.95);
      quad(texV,[[x0,0,z1],[x1,0,z1],[x1,1,z1],[x0,1,z1]],uv,.85);
      quad(texV,[[x0,0,z0],[x0,0,z1],[x0,1,z1],[x0,1,z0]],uvE,.62); // 西門邊
      quad(texV,[[x1,0,z1],[x1,0,z0],[x1,1,z0],[x1,1,z1]],uvE,.62); // 東門邊
      quad(texV,[[x0,1,z1],[x1,1,z1],[x1,1,z0],[x0,1,z0]],uvE,.7);  // 上緣
    }
  }
  // B43：動態只繪移動中暗門（靜止者已在靜態幾何）
  for(const pw of L.pushwalls){
    if(!pw.moving)continue;
    const x=pw.bx,z=pw.bz,uvL=uvRectFlip(pw.tex,WALL_COLS,S.walls.length),
          uvD=uvRectFlip(Math.min(105,pw.tex+1),WALL_COLS,S.walls.length);
    quad(texV,[[x,0,z],[x+1,0,z],[x+1,1,z],[x,1,z]],uvL,1);
    quad(texV,[[x+1,0,z+1],[x,0,z+1],[x,1,z+1],[x+1,1,z+1]],uvL,1); // D06
    quad(texV,[[x,0,z+1],[x,0,z],[x,1,z],[x,1,z+1]],uvD,1);
    quad(texV,[[x+1,0,z],[x+1,0,z+1],[x+1,1,z+1],[x+1,1,z]],uvD,1);
  }
  return texV;
}
const STATIC_VOXEL_R=11; // 近距離靜態物件體素堆疊，遠距離 billboard（效能，derived LOD）
function staticFacing(L,st){ // 物件正面朝向（derived 呈現）：朝最開闊方向
  if(st.facing!=null)return st.facing;
  const dirs=[[0,-1,0],[1,0,Math.PI/2],[0,1,Math.PI],[-1,0,-Math.PI/2]];
  let best=dirs[2],bestScore=-1;
  for(const d of dirs){
    let score=0;
    for(let i=1;i<=4;i++){
      const v=tileAt(L,st.tx+d[0]*i,st.ty+d[1]*i);
      if(v>=1&&v<=89)break;score++;
    }
    if(score>bestScore){bestScore=score;best=d;}
  }
  st.facing=best[2];return st.facing;
}
let staticVoxBuf=null,staticVoxKey="",staticVoxCount=0;
function buildStaticVoxelVerts(){
  const L=G.level;
  // D35 鍵改「體素範圍內物件集合雜湊+taken」，集合未變不重建；
  // D15 LOD 遲滯（進10.5格、退11.5格）在此與 buildSpriteVerts 共用 st._vox
  let taken=0,hash=0,voxCount=0;
  for(const st of L.statics){
    if(st.taken){taken++;continue;}
    const d2=dist2(P.x,P.z,st.x,st.z);
    st._vox=st._vox?d2<11.5*11.5:d2<10.5*10.5;
    if(st._vox){hash=(hash*31+st.tx*64+st.ty)|0;voxCount++;}
  }
  const key=(L.instance||0)+":"+hash+":"+voxCount+":"+taken;
  if(key===staticVoxKey&&staticVoxBuf)return staticVoxCount;
  staticVoxKey=key;
  const verts=[];
  for(const st of L.statics){
    if(st.taken)continue;
    if(!st._vox)continue; // D15 遲滯判定（見上方鍵計算）
    if(STATIC_FLOOR_FLAT.has(st.sprite))continue; // round15 地板扁平物走 decal
    const m=modelStatic(st.sprite);
    if(!m.verts)continue;
    m._usedFrame=G.frameId||0;
    const f=staticFacing(L,st);
    const fx=Math.sin(f),fz=-Math.cos(f),lx=-Math.cos(f),lz=-Math.sin(f);
    const mv=m.verts;
    const yBase=(m.bbox.minY<=6?m.bbox.minY:0); // round14 貼地不浮空
    for(let i=0;i<mv.length;i+=6){
      const X=mv[i],Y=mv[i+1],Z=mv[i+2];
      verts.push(st.x+(lx*X+fx*Z)/64,(Y-yBase)/64,st.z+(lz*X+fz*Z)/64,
                 mv[i+3],mv[i+4],mv[i+5]);
    }
  }
  staticVoxCount=verts.length/6;
  staticVoxBuf=uploadDynamic(staticVoxBuf,verts); // D35 buffer 重用不 delete/create
  return staticVoxCount;
}
const sprListScratch=[]; // D37 每幀 list 重用不配置
function buildSpriteVerts(){
  const L=G.level,verts=sprVerts;verts.length=0;
  // 遠距離靜態物件 billboard（近距離改體素堆疊，見 buildStaticVoxelVerts）
  const rx=Math.cos(P.yaw),rz=Math.sin(P.yaw);
  const list=sprListScratch;list.length=0; // D37
  for(const s of L.statics){if(s.taken)continue;
    s._d2=dist2(P.x,P.z,s.x,s.z);
    s._vox=s._vox?s._d2<11.5*11.5:s._d2<10.5*10.5; // D15 LOD 遲滯
    if(s._vox&&!STATIC_FLOOR_FLAT.has(s.sprite))continue; // round15 扁平物近距也 decal
    const cr=s._cullVis?36:34;
    if(s._d2<cr*cr){s._cullVis=true;list.push(s);}else s._cullVis=false;}
  list.sort((a,b)=>b._d2-a._d2);
  for(const st of list){
    // D15 billboard 半寬依精靈 bbox 夾限，貼牆物件角落不穿牆
    const hw=clamp(st.hw||0.4,0.3,0.46),uv=uvRect(st.sprite,SPR_COLS,S.sprites.length);
    if(STATIC_FLOOR_FLAT.has(st.sprite)){
      // round15 地板扁平物貼地 decal：原版地面圖案平鋪，不堆成厚板
      const bb=spriteBBoxCached(st.sprite);
      const hd=clamp((bb.maxY-bb.minY+1)/64*0.95,0.12,0.42);
      const f=staticFacing(L,st);
      const fx=Math.sin(f),fz=-Math.cos(f),lx=-Math.cos(f),lz=-Math.sin(f);
      const corner=(a,b)=>[st.x+lx*a+fx*b,0.012,st.z+lz*a+fz*b];
      const p=[corner(-hw,-hd),corner(hw,-hd),corner(hw,hd),corner(-hw,hd)];
      // UV 裁到精靈內容 bbox（扁平物內容只佔底部列，全圖映射會縮成細線）
      const cu0=uv[0]+bb.minX/64*(uv[2]-uv[0]),cu1=uv[0]+(bb.maxX+1)/64*(uv[2]-uv[0]);
      const cvT=uv[5]+bb.minY/64*(uv[1]-uv[5]),cvB=uv[5]+(bb.maxY+1)/64*(uv[1]-uv[5]);
      const cuv=[cu0,cvB,cu1,cvB,cu1,cvT,cu0,cvT];
      const idx=[0,1,2,0,2,3];
      for(const i of idx)verts.push(p[i][0],p[i][1],p[i][2],cuv[i*2],cuv[i*2+1],0.97);
      continue;
    }
    const p=[[st.x-rx*hw,0,st.z-rz*hw],[st.x+rx*hw,0,st.z+rz*hw],
             [st.x+rx*hw,1,st.z+rz*hw],[st.x-rx*hw,1,st.z-rz*hw]];
    const idx=[0,1,2,0,2,3];
    // D07 billboard shade 0.97 與體素平均亮度接近，LOD 切換不跳亮度
    for(const i of idx)verts.push(p[i][0],p[i][1],p[i][2],uv[i*2],uv[i*2+1],0.97);
  }
  return verts;
}
function projectileSprite(pr){
  return pr.kind==="syringe"?317+(Math.floor(pr.animT*70/6)%4):
    (pr.kind==="fireball"?326+(Math.floor(pr.animT*70/6)%2):
    (pr.kind==="smoke"?378+(Math.floor(pr.animT*70/10)%4):370));
}
// 投射物/掉落物/血花體素堆疊（round11）：火箭原版8方向（rotate=1 proven），
// 針筒/火球/煙/血花/掉落單方向正面+鏡像背面+推導側面（derived）
function drawVoxelProps(mvp){
  const L=G.level;
  const draw=(m,x,z,facing,scaleY,yOff,scaleXZ)=>{
    if(!m||!m.buf)return;
    m._usedFrame=G.frameId||0;
    drawCol(m.buf,m.count,mat4Mul(mvp,modelMatrix(x,z,facing,scaleY,yOff,scaleXZ)),[1,1,1]);
  };
  for(const dr of L.drops||[]){
    if(dr.taken)continue;
    const dm=modelStatic(dr.sprite);
    draw(dm,dr.x,dr.z,dr.facing??Math.PI,1,
      -(dm.bbox.minY<=6?dm.bbox.minY:0)/64,1); // D21+round14貼地
  }
  for(const pr of L.projectiles||[]){
    const facing=Math.atan2(pr.dx||0,-(pr.dz||0));
    if(pr.kind==="rocket"){
      const m=model8(370);
      const yOff=pr.y-(m.bbox.minY+m.bbox.maxY)/128;
      draw(m,pr.x,pr.z,facing,1,yOff,1);
    }else{
      const m=modelSingle(projectileSprite(pr));
      const yOff=pr.y-(m.bbox.minY+m.bbox.maxY)/128;
      draw(m,pr.x,pr.z,pr.kind==="smoke"?P.yaw+Math.PI:facing,1,yOff,1);
    }
  }
  for(const ef of L.effects||[]){
    const m=modelSingle(ef.sprite);
    const yOff=ef.y-(m.bbox.minY+m.bbox.maxY)/128*0.64;
    draw(m,ef.x,ef.z,P.yaw+Math.PI,0.64,yOff,0.64);
  }
}

// ---------- 碰撞與移動 ----------
function cellSolid(L,x,y,opts){
  opts=opts||{};
  if(pushwallOccupies(L,x,y))return true; // R12-36 暗門目的地為固體
  const v=tileAt(L,x,y);
  if(v>=1&&v<=89){
    // 暗門已移走的原格可通行
    if(pushwallMovedOrigin(L,x,y))return false;
    return true;
  }
  const door=L.doors.get(x+","+y);
  if(door)return door.open<0.99; // 全開前 actorat 不清除 proven 0x16337
  return false;
}
function circleCollides(L,x,z,r,opts){
  const x0=Math.floor(x-r),x1=Math.floor(x+r),y0=Math.floor(z-r),y1=Math.floor(z+r);
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){
    if(cellSolid(L,cx,cy,opts)){
      const nx=clamp(x,cx,cx+1),nz=clamp(z,cy,cy+1);
      if(dist2(x,z,nx,nz)<r*r)return true;
    }
  }
  // 阻擋物件（B61 只查鄰格索引）
  const pcx=Math.floor(x),pcy=Math.floor(z);
  for(let cy=pcy-1;cy<=pcy+1;cy++)for(let cx=pcx-1;cx<=pcx+1;cx++){
    const cell=L.staticGrid?L.staticGrid.get(cx+","+cy):null;
    if(!cell)continue;
    for(const st of cell){
      if(st.taken||!st.block)continue;
      // R12-44 block static 佔整格 actorat：玩家 AABB 半寬 MINDIST 0.34375 對 tile 判定
      const snx=clamp(x,st.tx,st.tx+1),snz=clamp(z,st.ty,st.ty+1);
      if(dist2(x,z,snx,snz)<0.34375*0.34375)return true;
    }
  }
  // B26：玩家不可穿過存活敵人（幽靈/屍體除外，MINDIST 近似 derived）
  if(opts.player)for(const e of L.enemies){
    if(e.hp<=0||e.type==="ghost"||e.state==="die"||e.state==="dead")continue;
    // R12-44 shootable actor 佔 actorat 格：以敵人所在 tile AABB+MINDIST 判定（可後退脫離）
    const enx=clamp(x,Math.floor(e.x),Math.floor(e.x)+1);
    const enz=clamp(z,Math.floor(e.z),Math.floor(e.z)+1);
    if(dist2(x,z,enx,enz)<0.34375*0.34375)return true;
  }
  // 暗門方塊
  for(const pw of L.pushwalls){
    const nx=clamp(x,pw.bx,pw.bx+1),nz=clamp(z,pw.bz,pw.bz+1);
    if(dist2(x,z,nx,nz)<r*r)return true;
  }
  return false;
}
function moveEntity(ent,dx,dz,r){
  // ClipMove proven（exe 0x152d5）：全位移→x-only→y-only→退回
  const L=G.level,opts={player:ent===P}; // B26
  if(!circleCollides(L,ent.x+dx,ent.z+dz,r,opts)){ent.x+=dx;ent.z+=dz;return;}
  if(!circleCollides(L,ent.x+dx,ent.z,r,opts)){ent.x+=dx;return;}
  if(!circleCollides(L,ent.x,ent.z+dz,r,opts)){ent.z+=dz;return;}
  if(circleCollides(L,ent.x,ent.z,r,opts)){
    // R12-45 沿小步推出脫困，不再雙倍位移穿牆/穿敵人；找不到安全點取消本次移動
    for(const[px,pz]of[[0.02,0],[-0.02,0],[0,0.02],[0,-0.02],
                        [0.05,0],[-0.05,0],[0,0.05],[0,-0.05]]){
      if(!circleCollides(L,ent.x+px,ent.z+pz,r,opts)){
        ent.x+=px;ent.z+=pz;return;
      }
    }
  }
}
// BFS 路徑（格子中心），敵人追擊/巡邏用
function findPath(sx,sy,tx,ty,allowElevator){ // B04 示範可經電梯門
  const L=G.level;
  if(sx===tx&&sy===ty)return [];
  const key=(x,y)=>y*L.w+x;
  const prev=new Map();const q=[[sx,sy]];prev.set(key(sx,sy),null);
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
  let found=false;
  for(let qi=0;qi<q.length&&qi<6000;qi++){
    const [x,y]=q[qi];
    if(x===tx&&y===ty){found=true;break;}
    for(const [dx,dy] of dirs){
      const nx=x+dx,ny=y+dy;
      if(nx<0||ny<0||nx>=L.w||ny>=L.h||prev.has(key(nx,ny)))continue;
      const door=L.doors.get(nx+","+ny);
      if(cellSolid(L,nx,ny)&&!door)continue; // 門可開（敵人會開一般門）
      if(door&&(door.type==="gold"||door.type==="silver"||(door.type==="elevator"&&!allowElevator)))continue;
      prev.set(key(nx,ny),[x,y]);q.push([nx,ny]);
    }
  }
  if(!prev.has(key(tx,ty)))return null;
  const path=[];let cur=[tx,ty];
  while(cur&&!(cur[0]===sx&&cur[1]===sy)){path.push(cur);cur=prev.get(key(cur[0],cur[1]));}
  path.reverse();
  return path;
}
// ---------- 門 / 暗門 / 電梯 ----------
function doorInFront(){ // I1 Cmd_Use proven 象限判定：只查朝向象限前方單格
  if(Math.abs(P.pitch)>1.0)return null; // D8 呈現層俯仰限制保留
  const L=G.level;if(!L)return null;
  // 玩家 yaw 0=北(-z) 90=東(+x)：象限邊界 45/135/225/315 度（proven）
  const deg=((P.yaw*180/Math.PI)%360+360)%360; // 0北 90東 180南 270西
  let dx=0,dz=0;
  if(deg>=45&&deg<135)dx=1;        // 東格
  else if(deg>=135&&deg<225)dz=1;  // 南格
  else if(deg>=225&&deg<315)dx=-1; // 西格
  else dz=-1;                      // 北格
  const tx=Math.floor(P.x)+dx,ty=Math.floor(P.z)+dz;
  const door=L.doors.get(tx+","+ty);
  if(door)return door;
  const pw=L.pushwalls.find(p2=>!p2.moving&& // R12-35 推完的暗門可再推
    Math.floor(p2.bx)===tx&&Math.floor(p2.bz)===ty);
  if(pw)return {pushwall:pw,dx,dz}; // R12-38 帶象限方向，推動不再重算
  if(isWallTile(L,tx,ty))return {wall:true,tx,ty};
  return null;
}
function inTransition(){ // C25 死亡/BJ勝利/Boss過場統一守衛
  return P.dead||!!G.bjVictory||G.bossDeathT>0;}
function canSaveNow(){ // C08/C02/C03 可存檔條件單一來源
  return !!G.inGame&&!!G.level&&!P.dead&&!G.demo&&!G.levelSettled&&
    !G.bjVictory&&!(G.bossDeathT>0);}
function useAction(){
  if(G.screen!=="game"||inTransition())return; // C25 過場不可開門/電梯過關
  const target=doorInFront();
  if(!target)return;
  if(target.pushwall){pushWall(target.pushwall,target.dx,target.dz);return;}
  if(target.wall){
    // 電梯開關 proven（Cmd_Use 0x1553f）：面對牆 tile21 按Use，牆變22；
    // 秘密電梯須站在 plane0=107 格上面對牆21。開關牆與電梯門不相鄰，
    // 舊版鄰接電梯門任一牆/門本身即可過關為錯誤。
    const L=G.level;
    if(tileAt(L,target.tx,target.ty)===21){
      const onSecret=tileAt(L,Math.floor(P.x),Math.floor(P.z))===107;
      L.p0[target.ty*L.w+target.tx]=22;
      buildLevelGeometry();
      sfx("elevator");
      exitLevel(onSecret);return;
    }
    return;
  }
  const door=target;
  // B01：電梯門比照一般門 toggle（OperateDoor lock5 不查鑰匙 proven）；
  // 過關仍只由電梯間內開關牆21觸發
  if(door.type==="gold"&&!(P.keys&1)){sfx("locked",door.x+0.5,door.y+0.5);return;} // I2 proven：只播 sound6 無文字
  if(door.type==="silver"&&!(P.keys&2)){sfx("locked",door.x+0.5,door.y+0.5);return;} // I2
  // OperateDoor toggle proven（0x16163）：全開→關、開門中→改關、關門中→改開
  if(door.state==="closed"||door.state==="closing"){
    door.state="opening";sfx("doorOpen",door.x+0.5,door.y+0.5);
  }else if(door.state==="open"||door.state==="opening"){
    door.state="closing";sfx("doorClose",door.x+0.5,door.y+0.5);
  }
}
function pushWall(pw,dx,dz){
  const L=G.level;
  if(L.pushwalls.some(p=>p.moving))return; // 同時只能推一面 proven
  if(dx==null||dz==null){ // R12-38 正常路徑用 doorInFront 象限方向，不重算（45度邊界一致）
    dx=0;dz=0;
    if(Math.abs(Math.sin(P.yaw))>=Math.abs(Math.cos(P.yaw)))dx=Math.sign(Math.sin(P.yaw))||1;
    else dz=-Math.sign(Math.cos(P.yaw));
  }
  // PushWall proven（0x164e5）：只查下一格 actorat 空；第二格被擋仍推1格
  // R12-37 只有 block static 佔 actorat；裝飾/道具/掉落物不擋，推入後物件留原座標
  const tx=pw.x+dx,ty=pw.y+dz;
  const v=tileAt(L,tx,ty);
  const blockedNext=((v>=1&&v<=89)&&!pushwallMovedOrigin(L,tx,ty))||
    pushwallOccupies(L,tx,ty)||L.doors.has(tx+","+ty)||
    L.statics.some(st=>!st.taken&&st.block&&st.tx===tx&&st.ty===ty)||
    L.enemies.some(e=>enemyOccupies(e,tx,ty))||
    (Math.floor(P.x)===tx&&Math.floor(P.z)===ty);
  if(blockedNext){sfx("locked",pw.bx+0.5,pw.bz+0.5);return;} // I2 proven sound6
  const tx2=pw.x+dx*2,ty2=pw.y+dz*2,v2=tileAt(L,tx2,ty2);
  // I4：第二格靜態阻擋（牆/門/block物件）預判1格；動態佔據（玩家/敵人）
  // 改移動中逐 tic 檢查（updateDoors），不在開始時預判
  pw.maxDist=(((v2>=1&&v2<=89)&&!pushwallMovedOrigin(L,tx2,ty2))||
    pushwallOccupies(L,tx2,ty2)||L.doors.has(tx2+","+ty2)||
    L.statics.some(st=>!st.taken&&st.block&&st.tx===tx2&&st.ty===ty2))?1:2;
  pw.dir=[dx,dz];pw.moving=true;pw.dist=0;
  buildLevelGeometry(); // B39 推動開始即重建（原格補牆面、方塊轉動態）
  G.stats.secrets++;showMessage("發現暗門！");
  sfx("pushwall",pw.bx+0.5,pw.bz+0.5);
}
function doorOccupied(door){ // R12-39/40 CloseDoor/DoorClosing 共用：門格 actorat + 軸向 MINDIST
  const L=G.level;
  const inTile=(x,z)=>Math.floor(x)===door.x&&Math.floor(z)===door.y;
  const axisNear=door.vertical
    ?(Math.floor(P.z)===door.y&&Math.abs(P.x-(door.x+0.5))<0.5+0.34375)
    :(Math.floor(P.x)===door.x&&Math.abs(P.z-(door.y+0.5))<0.5+0.34375);
  return inTile(P.x,P.z)||axisNear||
    L.enemies.some(e=>enemyOccupies(e,door.x,door.y));
}
function updateDoors(dt){
  const L=G.level;
  for(const door of L.doors.values()){
    const wasOpen=door.open>0;
    if(door.state==="opening"){
      door.open=Math.min(1,door.open+dt*70/64); // proven 64tic
      if(door.open>=1){door.state="open";door.timer=300/70;} // proven 300tic
    }else if(door.state==="open"){
      // R12-39 timer 持續遞減，佔據只阻止關閉、不凍結 timer（proven）
      door.timer-=dt;
      if(door.timer<=0&&!doorOccupied(door)){door.state="closing";sfx("doorClose",door.x+0.5,door.y+0.5);}
    }else if(door.state==="closing"){
      // R12-40 DoorClosing 被擋重開與 CloseDoor 共用 doorOccupied
      if(doorOccupied(door)){door.state="opening";continue;}
      door.open=Math.max(0,door.open-dt*70/64);
      if(door.open<=0){door.state="closed";door.open=0;}
    }
    if((door.open>0)!==wasOpen)G.areaVersion=(G.areaVersion||0)+1; // B61
  }
  for(const pw of L.pushwalls){
    if(pw.moving){
      // I4 逐 tic 檢查第二格動態佔據：跨入第二格前被佔則停在1格
      if(pw.maxDist===2&&pw.dist>=0.98&&pw.dir){
        const tx2=pw.x+pw.dir[0]*2,ty2=pw.y+pw.dir[1]*2;
        if((Math.floor(P.x)===tx2&&Math.floor(P.z)===ty2)||
           L.enemies.some(e=>enemyOccupies(e,tx2,ty2))) // R12-37 掉落物不佔 actorat，不擋第二格
          pw.maxDist=1;
      }
      const maxD=pw.maxDist||2;
      const wasFar=pw.dist>0.6;
      pw.dist=Math.min(maxD,pw.dist+dt*70/128); // proven 1格/128tic
      if((pw.dist>0.6)!==wasFar)G.areaVersion=(G.areaVersion||0)+1; // B61
      pw.bx=pw.x+pw.dir[0]*pw.dist;pw.bz=pw.y+pw.dir[1]*pw.dist;
      if(pw.dist>=maxD){pw.moving=false;pw.done=true;
        pw.x+=pw.dir[0]*maxD;pw.y+=pw.dir[1]*maxD;buildLevelGeometry();}
    }
  }
}
function showMessage(t){ // D12 佇列依序顯示，重要訊息不互相蓋掉
  if(G.messageT>0&&G.message&&G.message!==t){
    G.msgQueue=G.msgQueue||[];
    if(G.msgQueue.length<3&&!G.msgQueue.includes(t))G.msgQueue.push(t);
    return;
  }
  G.message=t;G.messageT=2.2;
}
// ---------- 拾取 ----------
function addScore(n){
  P.score+=n;
  if(G.demo)return; // C30 Demo 分數只供 HUD，不觸發獎勵命/訊息/音效
  // C17 移除 wolf3d_best 死儲存（從不顯示，與高分表重疊）
  while(P.score>=P.nextLifeAt){if(P.lives<9)P.lives++;P.nextLifeAt+=40000; // proven
    showMessage("獎勵一條命！");sfx("extraLife");}
}
function applyPickup(pk,st){
  // 回傳 true 表示已拾取（消耗）
  switch(pk.kind){
    case "ammo": if(P.ammo>=99)return false;
      {const wasZero=P.ammo===0;
       P.ammo=Math.min(99,P.ammo+(pk.amount||8));sfx("pickupAmmo");
       // B10 GiveAmmo 切回 chosenweapon（proven），非最佳武器
       if(wasZero&&P.attackElapsed==null)
         P.weapon=(P.chosenWeapon<=P.bestWeapon)?P.chosenWeapon:P.bestWeapon;
       return true;}
    case "health": if(P.health>=100)return false;
      if(pk.amount===1&&P.health>10)return false; // proven gibs
      P.health=Math.min(100,P.health+(pk.amount||10));
      // C32 急救(+25)sound34、食物/狗食 sound33、gibs sound61（proven）
      sfx(pk.amount===1?"pickupGibs":(pk.amount===25?"pickupFirstAid":"pickupHealth"));
      return true;
    case "treasure": addScore(pk.score||100);G.stats.treasure++;
      G.goldFlash=0.25;
      sfx("pickupTreasure"+([100,500,1000,5000].includes(pk.score)?pk.score:100));
      return true; // C32 寶物四級 sound35/36/37/45 proven
    case "key": // R12-41 GetBonus proven：已有鑰匙仍消耗重複鑰匙
      P.keys|=pk.keyBit;showMessage(pk.keyBit===1?"取得金鑰匙":"取得銀鑰匙");
      sfx("pickupKey");return true;
    case "weapon": { // R12-42 GiveWeapon proven：滿彈/已有武器仍消耗，只在升級時裝備不降級
      if(P.bestWeapon<pk.weapon){P.bestWeapon=pk.weapon;P.prevWeapon=P.weapon;P.weapon=pk.weapon;P.chosenWeapon=pk.weapon; // B10
        showMessage("取得"+WEAPONS[pk.weapon].name);} // GiveWeapon proven 只在升級時裝備
      P.ammo=Math.min(99,P.ammo+(pk.ammo||6));
      sfx(pk.weapon>=3?"pickupWeapon3":"pickupWeapon");return true;} // C32 鏈炮sound38/機槍sound30
    case "life": // J2 靜態查證 proven：type18 無前置條件，滿命/滿血/滿彈仍消耗
      if(P.lives<9)P.lives++;P.health=Math.min(100,P.health+99);P.ammo=Math.min(99,P.ammo+25);G.stats.treasure++; // proven 1UP
      showMessage("獎勵一條命！");sfx("extraLife");return true;
  }
  return false;
}
function pickupInReach(x,z){
  // B35：跳躍高度差判定（jumpY<=0.6 仍可撿地上道具，derived）；
  // 隔阻擋物件/牆不可拾取（LOS 檢查）
  if(P.jumpY>0.6)return false;
  const dx=x-P.x,dz=z-P.z,dist=Math.hypot(dx,dz);
  const fx=Math.sin(P.yaw),fz=-Math.cos(P.yaw);
  const fwd=dx*fx+dz*fz,lat=Math.abs(dx*(-fz)+dz*fx);
  // R12-43 TransformTile 語意：前方約1格內、橫向約±0.5；身後不可撿（刪除全方向例外）
  if(!(fwd>0.2&&fwd<1.0&&lat<0.5))return false;
  if(!checkLineOriginal(P.x,P.z,x,z))return false;
  const hit=raycastWorld([P.x,0.3,P.z],[dx/dist,0,dz/dist],dist,
    {ignoreEnemies:true});
  if(hit&&hit.kind==="static"&&hit.dist<dist-0.15)return false;
  return true;
}
function updatePickups(){ // B61 只掃玩家鄰格 statics
  const L=G.level,pcx=Math.floor(P.x),pcy=Math.floor(P.z);
  for(let cy=pcy-1;cy<=pcy+1;cy++)for(let cx=pcx-1;cx<=pcx+1;cx++){
    const cell=L.staticGrid?L.staticGrid.get(cx+","+cy):null;
    if(!cell)continue;
    for(const st of cell){
      if(st.taken||!st.pickup)continue;
      if(pickupInReach(st.x,st.z)){
        if(applyPickup(st.pickup,st))st.taken=true;
      }
    }
  }
  if(L.drops)for(const dr of L.drops){
    if(dr.taken)continue;
    if(pickupInReach(dr.x,dr.z)){
      if(applyPickup(dr.pickup,dr))dr.taken=true;
    }
  }
  if(L.drops)L.drops=L.drops.filter(d=>!d.taken);
}

// ---------- 戰鬥（真3D射線命中，傷害數值原版 derived）----------
function playerEye(){return [P.x,P.eye+P.jumpY,P.z];}
function playerAimDir(spread){
  const cp=Math.cos(P.pitch);
  let d=[Math.sin(P.yaw)*cp,Math.sin(P.pitch),-Math.cos(P.yaw)*cp];
  if(spread){
    d=[d[0]+rndRange(-spread,spread),d[1]+rndRange(-spread,spread),
       d[2]+rndRange(-spread,spread)];
    const l=Math.hypot(d[0],d[1],d[2]);d=d.map(v=>v/l);
  }
  return d;
}
function weaponDamage(w,dist){
  // 原版公式 proven（exe GunAttack/KnifeAttack）：rand 0-255
  const r=Math.floor(rnd()*256);
  if(w===0)return r>>4;                    // 刀 0-15
  if(dist<2)return Math.floor(r/4);
  return Math.floor(r/6);                  // dist>=4 原版另有機率 miss，
}                                          // 本版以真3D射線幾何取代（報告揭露）
// 原版 madenoise：開槍/打中敵人設旗標（B66 移除死碼 alertEnemies）
function damageEnemy(e,dmg,hit){
  if(e.hp<=0||e.type==="ghost")return; // 幽靈無shootable（proven）
  if(!e.alert)dmg*=2; // proven 未警覺受擊x2
  e.hp-=dmg;
  // B20：血花 382-384 命中回饋（狀態表 proven，幀速 derived）
  if(dmg>0&&G.level){G.level.effects=G.level.effects||[];
    const hp2=hit&&hit.point?hit.point:[e.x,0.5,e.z];
    G.level.effects.push({x:hp2[0],y:clamp(hp2[1],0.1,0.95),z:hp2[2],t:0,sprite:382});}
  G.madeNoise=true; // proven 打中敵人設madenoise
  e.lastHit={segment:hit?hit.segment:null,dist:hit?hit.dist:null,dmg};
  if(e.hp<=0&&e.def.phase2&&!e.morphed){
    // R12-32 A_MechaDeath proven（0x17ab6）：機甲死亡三狀態各10tic後才 spawn
    // 二階段（speed0xa00），且不增加 killTotal；先播殘骸動畫，updateEnemy 到時生成
    e.morphed=true;e.pendingMorphT=30/70;
    sfx("enemyDeath_mecha",e.x,e.z);
    e.state="die";e.stateT=0;G.stats.kills++;addScore(e.def.score);
    enemyModel(e);return;
  }
  if(e.hp>0&&!e.alert)firstSighting(e); // 擊殺不播警覺喊（避免與慘叫重疊）
  if(e.hp<=0){
    e.state="die";e.stateT=0;e.fallT=0;
    G.stats.kills++;addScore(e.def.score);
    if(e.type==="guard"&&window.GUARD_DEATH_SCREAMS)
      {const gi=window.GUARD_DEATH_SCREAMS[Math.floor(rnd()*8)];
       sfx("enemyDeath_guard",e.x,e.z,gi);}
    else sfx("enemyDeath_"+e.type,e.x,e.z);
    if(e.def.drop){
      const L=G.level;L.drops=L.drops||[];
      // R12-19 PlaceItemType 以 actor 目標格為準：移動中用 tx/ty+dir8，靜止用 tx/ty
      const ddx=(!e.atCenter&&e.dir8<8)?DIR8[e.dir8][0]:0;
      const ddz=(!e.atCenter&&e.dir8<8)?DIR8[e.dir8][1]:0;
      const dropX=(e.occTx??(e.tx+ddx))+0.5,dropZ=(e.occTy??(e.ty+ddz))+0.5;
      if(e.def.drop==="goldkey")
        L.drops.push({x:dropX,z:dropZ,sprite:22,pickup:{kind:"key",keyBit:1},taken:false,
          facing:staticFacing(L,{tx:Math.floor(dropX),ty:Math.floor(dropZ)})}); // D21
      else
        L.drops.push({x:dropX,z:dropZ,sprite:(e.def.drop==="mg"&&P.bestWeapon<2)?STATIC_SPRITE.mgDrop:STATIC_SPRITE.clip,
          pickup:(e.def.drop==="mg"&&P.bestWeapon<2)?{kind:"weapon",weapon:2,ammo:6}:{kind:"ammo",amount:4}, // proven
          facing:staticFacing(L,{tx:Math.floor(dropX),ty:Math.floor(dropZ)}), // D21
          taken:false});
    }
    if(e.def.boss){G.bossKilled=e.type;
      // A_BossDeath proven：Schabbs/Otto/Fett/Hitler 死亡結束集數；
      // Hans/Gretel 掉金鑰匙走電梯。延遲至死亡動畫播完（updateEnemy 處理）
      if(["schabbs","giftmacher","fettgesicht","hitler"].includes(e.type)){
        // B15：集數結束時點由死亡狀態表總 tic 推導，不固定1.6秒
        const fr=e.def.deathFrames||[e.def.stand];
        const totalTic=e.def.deathTics?e.def.deathTics.reduce((a,b)=>a+b,0)
          :fr.length*(e.def.deathTic||10);
        G.bossDeathT=totalTic/70;G.victoryFreeze=true;}} // R12-5 Boss死亡後凍結一般追擊傷害
  }else{
    // R12-31 DamageActor proven：零傷害命中仍進 pain 硬直（血花仍只在 dmg>0）
    // pain：守衛/軍官/SS/變種人必定進pain 10tic；狗/Boss無pain，不播音效
    if(e.def.painFrames){e.state="pain";e.stateT=0;
      e.painVariant=(e.hp%2!==0)?0:1;} // R12-30 剩餘HP奇數 variant0、偶數 variant1
    else if(e.state==="stand"||e.state==="patrol")e.state="chase";
  }
}
let STATIC_SPRITE={clip:26,mgDrop:27}; // 查證後由 tables.js 校正
// B02/B03 攻擊狀態機（attackinfo exe 0x3c6aa proven）：
// 每武器4幀×6tic（frame1-4），第一擊12tic；刀/手槍單發週期24tic，
// 機槍連射12tic/發、鏈炮6tic/發。pending 與 attackT 不互相阻擋。
function clearAttack(){P.attackElapsed=null;P.attackPending=0;P.attackT=0;
  P.attackFrame=0;P.attackShots=0;}
function fireWeapon(){ // 實際發射（狀態機排程呼叫）
  const w=WEAPONS[P.weapon];
  if(w.ammo&&P.ammo<=0){sfx("noAmmo");clearAttack();
    if(P.weapon>0)P.weapon=0;return false;}
  if(w.ammo)P.ammo--;
  sfx("shoot_"+P.weapon);
  // G3 proven：原版槍械無散布，射線精確沿準星（移除自創 0.004 spread）
  let hit=null;
  if(P.weapon===0){
    // G4 KnifeAttack proven：前方 transy<=1.5 格、橫向偏移最小者優先
    const fx=Math.sin(P.yaw),fz=-Math.cos(P.yaw);
    let best=null;
    for(const e of G.level.enemies){
      if(e.hp<=0||e.type==="ghost"||e.state==="die"||e.state==="dead")continue;
      const dx=e.x-P.x,dz=e.z-P.z;
      const fwd=dx*fx+dz*fz,lat=Math.abs(dx*(-fz)+dz*fx);
      // R12-21 KnifeAttack transy<=1.5；橫向容忍隨距離縮放、pitch 限制為真3D derived
      const maxLat=Math.min(0.5,Math.max(0.18,fwd*0.65));
      if(fwd<=0||fwd>1.5||lat>maxLat||Math.abs(P.pitch)>0.85)continue;
      if(!checkLineOriginal(P.x,P.z,e.x,e.z))continue;
      if(!best||lat<best.lat||(lat===best.lat&&fwd<best.fwd))
        best={enemy:e,lat,fwd};
    }
    if(best)hit={kind:"enemy",enemy:best.enemy,dist:best.fwd,segment:null,
      point:[best.enemy.x,0.5,best.enemy.z]};
    else hit=raycastWorld(playerEye(),playerAimDir(0),w.range,
      {ignoreEnemies:true});
  }else{
    // R12-22 GunAttack/CheckLine proven：阻擋靜態物不擋玩家 hitscan
    hit=raycastWorld(playerEye(),playerAimDir(0),w.range,{ignoreStatics:true});
  }
  G.lastShot={weapon:P.weapon,hit:hit?{kind:hit.kind,dist:hit.dist,
    segment:hit.segment||null,enemy:hit.enemy?hit.enemy.type:null}:null};
  if(hit&&hit.kind==="enemy"){
    const cheb=Math.max(Math.abs(Math.floor(hit.enemy.x)-Math.floor(P.x)),
                        Math.abs(Math.floor(hit.enemy.z)-Math.floor(P.z)));
    // G3 GunAttack proven：dist>=4 先擲 rand/12<dist 則 miss（dist>=22 必 miss）
    if(P.weapon>0&&cheb>=4&&Math.floor(rnd()*256)/12<cheb){
      G.lastShot.miss=true;G.lastShot.cheb=cheb;
    }else damageEnemy(hit.enemy,weaponDamage(P.weapon,cheb),hit);
  }
  if(P.weapon>0)G.madeNoise=true;
  return true;
}
function playerShoot(){ // 按下扳機：啟動攻擊狀態機（不立即發射）
  const w=WEAPONS[P.weapon];
  if(P.dead||P.attackElapsed!=null)return false;
  if(w.ammo&&P.ammo<=0){sfx("noAmmo");P.attackT=0.25;
    if(P.weapon>0)P.weapon=0;return false;}
  P.attackElapsed=0;P.attackShots=0;P.attackFrame=1;
  P.attackPending=12/70;P.attackT=w.rate;
  return true;
}
function updateAttack(dt,wantFire){
  if(P.attackElapsed==null){P.attackT=Math.max(0,P.attackT-dt);
    if(P.queuedWeapon!=null){const w=P.queuedWeapon;P.queuedWeapon=null;switchWeapon(w);}
    return;}
  P.attackElapsed+=dt;
  const w=WEAPONS[P.weapon];
  let nextShot=(12+P.attackShots*(P.weapon===2?12:6))/70;
  while((w.auto?wantFire||P.attackShots===0:P.attackShots===0)&&
        P.attackElapsed+1e-9>=nextShot){ // 浮點 epsilon，tic 對齊
    if(!fireWeapon())return;
    P.attackShots++;
    if(!w.auto)break;
    nextShot=(12+P.attackShots*(P.weapon===2?12:6))/70;
    if(P.attackElapsed<nextShot)break;
  }
  P.attackFrame=1+Math.floor((P.attackElapsed*70%24)/6); // B03 frame1-4
  const cycleEnd=w.auto?(wantFire?Infinity:Math.ceil(P.attackElapsed*70/24)*24/70)
                       :24/70;
  P.attackPending=(w.auto&&wantFire)?Math.max(0,nextShot-P.attackElapsed)
    :(P.attackShots===0?Math.max(0,12/70-P.attackElapsed):0);
  P.attackT=w.auto?P.attackPending:Math.max(0,24/70-P.attackElapsed);
  if(P.attackElapsed+1e-9>=cycleEnd){clearAttack();
    if(P.queuedWeapon!=null){const w=P.queuedWeapon;P.queuedWeapon=null;switchWeapon(w);}}
}
function damagePlayer(dmg,src,srcObj){
  if(P.dead||P.god)return; // A7 demo 播放取消無敵（錄製重現真實受傷）
  if(G.bjVictory||G.bossDeathT>0)return; // C25 victoryflag 玩家無敵（proven）
  if(srcObj&&Number.isFinite(srcObj.x)&&Number.isFinite(srcObj.z))
    G.killer={x:srcObj.x,z:srcObj.z}; // C24 killerobj 等效（TakeDamage 存兇手）
  if(G.difficulty===0)dmg>>=2; // proven 最易難度傷害/4
  G.lastPlayerHit={dmg,src:src||null,health:P.health};
  if(dmg<=0)return; // C24 零傷害不閃紅不播聲（TakeDamage 無音效呼叫 proven）
  P.health-=dmg;G.redFlash=Math.min(0.65,G.redFlash+0.35);
  sfx("playerPain"); // derived 合成回饋，非原版音效（揭露）
  G.lastPlayerHit.health=P.health;
  if(P.health<=0){P.health=0;P.dead=true;G.deathT=0;sfx("playerDeath");} // sound9 proven
}
// 敵人射擊：3D視線+散布射線，牆/門/物件擋彈
function enemyShoot(e){
  // G7 proven：A_Shoot 無面向檢查（移除自創 1.2rad 門檻/defer）
  // A_Shoot前提（proven）：area連通且CheckLine通，否則不射不出聲
  if(!enemyAreaConnected(e)||
     !checkLineOriginal(e.x,e.z,P.x,P.z))return false;
  const dist=Math.hypot(P.x-e.x,P.z-e.z);
  // G5 proven：傷害/命中距離為 Chebyshev tile 距離
  const cheb=Math.max(Math.abs(Math.floor(P.x)-Math.floor(e.x)),
                      Math.abs(Math.floor(P.z)-Math.floor(e.z)));
  if(e.def.projectile){
    const L=G.level;L.projectiles=L.projectiles||[];
    const ang=Math.atan2(P.x-e.x,-(P.z-e.z));
    const kind=e.def.projectile;
    L.projectiles.push({x:e.x,z:e.z,y:0.5,ox:e.x,oz:e.z, // C24 發射者座標
      dx:Math.sin(ang),dz:-Math.cos(ang),
      // 針筒0x2000=8.75、火球0x1200=4.92、火箭0x2000 proven（舊版針/火互換）
      speed:kind==="fireball"?4.92:8.75,kind,
      sprite:kind==="syringe"?317:(kind==="fireball"?326:374),animT:0});
    sfx("enemyShoot_"+e.type,e.x,e.z);
    G.lastEnemyShot={type:e.type,dist,cheb,projectile:kind};
    return false;
  }
  const o=[e.x,0.55,e.z];
  const target=[P.x,playerCenterY(),P.z];
  let d=[target[0]-o[0],target[1]-o[1],target[2]-o[2]];
  const l=Math.hypot(d[0],d[1],d[2])||1;d=d.map(v=>v/l);
  // 真3D幾何只決定遮擋（牆/門/阻擋物件），不決定命中機率
  // R12-23 A_Shoot/CheckLine proven：阻擋靜態物不擋敵人 hitscan
  const block=raycastWorld(o,d,dist+2,{ignoreEnemies:true,ignoreStatics:true});
  const blockedNow=!!(block&&block.dist<dist-0.22);
  if(blockedNow){ // D9 彈道被擋：悶聲（音量×0.35，derived 呈現層）
    const v=sfxVolume(e.x,e.z);
    if(v.vol>0.01){const nm="enemyShoot_"+e.type;
      logSfx(nm,DIGI_MAP[nm]!=null?DIGI_MAP[nm]:-1,v.vol*0.35,"blocked");
      if(DIGI_MAP[nm]!=null)playDigiIdx(DIGI_MAP[nm],v.vol*0.35,v.pan,nm);
      else if(SYNTH_SFX[nm])playSynthSfx(nm,v.vol*0.35,v.pan);}
  }else sfx("enemyShoot_"+e.type,e.x,e.z);
  // G6 proven hitchance：thrustspeed>=6000（約跑步）base160 否則256；
  // visible 時 base-dist*16，否則 base-dist*8；rand<hitchance 命中。
  // R12-24 SS/Hans 先做 dist*2/3 修正，同一 ed 用於 hitchance 與傷害（Gretel 不修正）
  const ed=(e.type==="ss"||e.type==="hans")?Math.floor(cheb*2/3):cheb;
  // R12-25 visible 以玩家前方半平面+CheckLine 近似（真3D derived；CheckLine 前提已成立）
  const vdx=e.x-P.x,vdz=e.z-P.z;
  const visible=(vdx*Math.sin(P.yaw)+vdz*(-Math.cos(P.yaw)))>0;
  const base=(P.thrustSpeed||0)>=6000?160:256;
  const hitchance=base-ed*(visible?16:8);
  const hitRoll=Math.floor(rnd()*256);
  const hitPlayer=!blockedNow&&hitRoll<hitchance;
  G.lastEnemyShot={type:e.type,dist,cheb,blocked:blockedNow,
    hitchance,hitRoll,hitPlayer};
  if(hitPlayer){
    const rr=Math.floor(rnd()*256); // R12-24 沿用上方已修正的 ed
    const dmg=ed<2?(rr>>2):(ed<4?(rr>>3):(rr>>4)); // proven A_Shoot 級距
    damagePlayer(dmg,e.type,e); // C24 傳兇手座標供死亡轉向
    return true;
  }
  return false;
}
// ---------- 敵人 AI（原版行為，round5 重寫；證據 research_rules.md §4/§7）----------
// dir 編號 proven：0東 1東北 2北 3西北 4西 5西南 6南 7東南 8 nodir
const DIR8=[[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1],[0,1],[1,1]];
function dir8FromAngle(a){return ((2-Math.round(a/(Math.PI/4)))%8+8)%8;}
function dir8Angle(d){const[dx,dz]=DIR8[d];return Math.atan2(dx,-dz);}
const revDir=d=>(d+4)%8;
// area連通（areabyplayer等效）：自玩家格 flood fill，牆擋、門開（open>0）才通。
// 快取：玩家換格或任一門開關狀態改變時重算
let areaCache={key:"",set:null};
function areaConnectedTiles(){ // B61 快取鍵改門/暗門版本號，不每呼叫重建簽名字串
  const L=G.level;if(!L)return null;
  const key=Math.floor(P.x)+","+Math.floor(P.z)+"|"+(G.areaVersion||0)+"|"+(L.instance||0);
  if(areaCache.key===key)return areaCache.set;
  const seen=new Uint8Array(L.w*L.h),q=[[Math.floor(P.x),Math.floor(P.z)]];
  seen[q[0][1]*L.w+q[0][0]]=1;
  for(let qi=0;qi<q.length;qi++){
    const[x,y]=q[qi];
    for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;
      if(nx<0||ny<0||nx>=L.w||ny>=L.h||seen[ny*L.w+nx])continue;
      if(pushwallOccupies(L,nx,ny))continue; // R12-36 暗門目的地不連通 area
      if(isWallTile(L,nx,ny)&&!pushwallMovedOrigin(L,nx,ny))continue;
      const door=L.doors.get(nx+","+ny);
      if(door&&door.open<=0)continue; // 關著的門不連通area（proven）
      seen[ny*L.w+nx]=1;q.push([nx,ny]);
    }
  }
  areaCache={key,set:seen};
  return seen;
}
function enemyAreaConnected(e){
  const set=areaConnectedTiles();if(!set)return false;
  const tx=clamp(Math.floor(e.x),0,G.level.w-1),ty=clamp(Math.floor(e.z),0,G.level.h-1);
  return !!set[ty*G.level.w+tx];
}
// CheckSight（proven）：area連通前提；|dx|,|dz|<1.5直接看見；
// 背後半平面看不見（斜向/nodir跳過）；其餘查LOS。無最大視距
function enemyCanSeePlayer(e){
  if(P.dead||!enemyAreaConnected(e))return false;
  const dx=P.x-e.x,dz=P.z-e.z;
  if(Math.abs(dx)<1.5&&Math.abs(dz)<1.5)return true;
  if(e.dir8<8&&e.dir8%2===0){
    const[fx,fz]=DIR8[e.dir8];
    if(dx*fx+dz*fz<0)return false;
  }
  return checkLineOriginal(e.x,e.z,P.x,P.z);
}
function reactionTics(e){ // SightPlayer temp1（proven）
  const r=Math.floor(rnd()*256);
  switch(e.type){
    case "guard":return (r>>2)+1;
    case "officer":return 2;
    case "ss":case "mutant":return Math.floor(r/6)+1;
    case "dog":return (r>>3)+1;
    default:return 1; // Boss/幽靈
  }
}
function firstSighting(e){ // proven：切追擊、清ambush、取消等門、警覺喊叫
  if(e.alert)return;
  e.alert=true;e.ambush=false;e.reacting=false;e.temp1=0;e.waitDoor=null;
  e.firstAttack=true; // R12-9 firstattack flag：第一次閃避可選反方向
  if(e.state==="stand"||e.state==="patrol"){e.state="chase";e.stateT=0;}
  // B64：變種人/幽靈警覺原版無 digi，明確靜音不合成
  if(e.type!=="mutant"&&e.type!=="ghost")sfx("enemyAlert_"+e.type,e.x,e.z);
}
function sightPlayer(e,dt){ // SightPlayer（proven流程）
  if(e.alert||P.dead)return;
  if(e.reacting){
    // R12-8 SightPlayer proven：temp1 倒數在 area/視線檢查之前，開始後不取消
    e.temp1-=dt*70;
    if(e.temp1<=0)firstSighting(e);
    return;
  }
  if(!enemyAreaConnected(e))return;
  if((G.madeNoise&&!e.ambush)||enemyCanSeePlayer(e)){
    e.reacting=true;e.temp1=reactionTics(e);
  }
}
// TryWalk（proven）：牆擋；門：狗/假希特勒不能開，其餘可開（含鎖門，不查鑰匙）；
// 阻擋物件/其他敵人/玩家所在格擋；斜向查兩正交鄰格
function enemyOccupies(o,nx,ny){ // 存活敵人佔據格（tx/ty 或目前位置；occTx 若有優先）
  return o.hp>0&&o.state!=="die"&&o.state!=="dead"&&
    (((o.occTx??o.tx)===nx&&(o.occTy??o.ty)===ny)||
     (Math.floor(o.x)===nx&&Math.floor(o.z)===ny));
}
function tryWalk(e,dir){
  const L=G.level,[dx,dz]=DIR8[dir];
  const nx=e.tx+dx,ny=e.ty+dz;
  if(nx<0||ny<0||nx>=L.w||ny>=L.h)return false;
  if(dx&&dz){ // R12-17 斜向：正交鄰格牆/門/阻擋物/敵人/暗門皆擋（不只狗/假希特勒）
    for(const[ox,oy]of[[e.tx+dx,e.ty],[e.tx,e.ty+dz]]){
      if(isWallTile(L,ox,oy)&&!pushwallMovedOrigin(L,ox,oy))return false;
      if(pushwallOccupies(L,ox,oy))return false;
      if(L.doors.has(ox+","+oy))return false;
      const ocell=L.staticGrid?L.staticGrid.get(ox+","+oy):null;
      if(ocell&&ocell.some(st=>!st.taken&&st.block))return false;
      if(L.enemies.some(o=>o!==e&&enemyOccupies(o,ox,oy)))return false;
    }
  }
  if(pushwallOccupies(L,nx,ny))return false; // R12-36 暗門目的地擋敵人
  if(isWallTile(L,nx,ny)&&!pushwallMovedOrigin(L,nx,ny))return false;
  const door=L.doors.get(nx+","+ny);
  if(door){
    // R12-16 TryWalk proven：只依 class 排除狗/假希特勒，電梯門/鎖門皆可開不查鑰匙
    if(e.type==="dog"||e.type==="fakeHitler")return false;
    // B27：門格比照一般格佔用檢查（玩家/物件/其他敵人）
    if(Math.floor(P.x)===nx&&Math.floor(P.z)===ny)return false;
    const dcell=L.staticGrid?L.staticGrid.get(nx+","+ny):null;
    if(dcell&&dcell.some(st=>!st.taken&&st.block))return false;
    for(const o of L.enemies){
      if(o!==e&&enemyOccupies(o,nx,ny))return false;
    }
    if(door.open<0.99&&e.type!=="ghost")e.waitDoor=door; // B30 幽靈不等門
    return true;
  }
  if(Math.floor(P.x)===nx&&Math.floor(P.z)===ny)return false;
  const cell=L.staticGrid?L.staticGrid.get(nx+","+ny):null; // B61
  if(cell&&cell.some(st=>!st.taken&&st.block))return false;
  for(const o of L.enemies){
    if(o!==e&&enemyOccupies(o,nx,ny))return false;
  }
  return true;
}
function playerTileDist(e){
  return Math.max(Math.abs(Math.floor(P.x)-e.tx),Math.abs(Math.floor(P.z)-e.ty));
}
// SelectChaseDir（proven順序）：主軸→次軸→原方向→隨機掃描→反方向→nodir
function selectChaseDir(e){ // B32 零軸不列候選
  const dtx=Math.floor(P.x)-e.tx,dtz=Math.floor(P.z)-e.ty;
  const cands=[];
  const ax=dtx!==0?(dtx>0?0:4):-1,az=dtz!==0?(dtz>0?6:2):-1;
  if(Math.abs(dtz)>Math.abs(dtx)){if(az>=0)cands.push(az);if(ax>=0)cands.push(ax);}
  else{if(ax>=0)cands.push(ax);if(az>=0)cands.push(az);}
  const rev=e.dir8<8?revDir(e.dir8):-1;
  for(const d of[...cands,e.dir8])
    if(d<8&&d!==rev&&tryWalk(e,d)){e.dir8=d;return;}
  // R12-11 SelectChaseDir proven：fallback 只掃四個正交方向，之後反方向/nodir
  const cardinals=rnd()*256>128?[0,2,4,6]:[0,6,4,2];
  for(const d of cardinals)
    if(d!==rev&&tryWalk(e,d)){e.dir8=d;return;}
  if(rev>=0&&tryWalk(e,rev)){e.dir8=rev;return;}
  e.dir8=8;
}
// SelectDodgeDir（proven機制）：斜向優先、50%交換主次軸、排除反方向、最後反方向
function selectDodgeDir(e){
  // R12-10 SelectDodgeDir proven：固定五候選、零軸仍取西/北（<=分支），之後反方向/nodir
  const dtx=Math.floor(P.x)-e.tx,dtz=Math.floor(P.z)-e.ty;
  const dirX=dtx>0?0:4;          // dtx==0 仍取西
  const dirZ=dtz>0?6:2;          // dtz==0 仍取北
  let dir1=dirX,dir2=dirZ;
  if(Math.abs(dtz)>Math.abs(dtx))[dir1,dir2]=[dir2,dir1];
  if(rnd()<0.5)[dir1,dir2]=[dir2,dir1];
  const sx=dirX===0?1:-1,sz=dirZ===6?1:-1;
  const diag=DIR8.findIndex(([x,z])=>x===sx&&z===sz);
  const cands=[diag,dir1,dir2,
    DIR8.findIndex(([x,z])=>x===sx&&z===-sz),
    DIR8.findIndex(([x,z])=>x===-sx&&z===sz)];
  // R12-9 firstattack：第一次閃避不排除反方向，之後才排除
  const rev=e.firstAttack?-1:(e.dir8<8?revDir(e.dir8):-1);
  e.firstAttack=false;
  for(const d of cands)
    if(d>=0&&d!==rev&&tryWalk(e,d)){e.dir8=d;return;}
  if(rev>=0&&tryWalk(e,rev)){e.dir8=rev;return;}
  e.dir8=8;
}
// SelectPathDir（proven）：讀當前格plane1轉向點90-97，否則保持方向；失敗nodir停住
function selectPathDir(e){
  const L=G.level,p1=L.p1[e.ty*L.w+e.tx];
  if(p1>=90&&p1<=97)e.dir8=[0,1,2,3,4,5,6,7][p1-90];
  // round7：被敵人/玩家/門暫時擋住時保留方向、下一幀重試，不得永久
  // nodir 變假人假狗（舊版 dir8=8 後 selectPathDir 永遠救不回來）
  if(e.dir8>=8)e.dir8=e.homeDir8;
}
// 格中心移動（proven）：朝下一格中心移動，到達吸附中心才選下一方向；
// 等門全開才進門格；斜向兩軸各全速（原版MoveObj）
function moveGrid(e,dt,speed){ // B28 偏軸校正：兩軸皆朝目標格中心推進
  if(e.waitDoor){
    const door=e.waitDoor;
    if(e.type==="ghost"){ // B30 幽靈開門但不等全開
      if(door.state==="closed"||door.state==="closing"){
        door.state="opening";sfx("doorOpen",door.x+0.5,door.y+0.5);}
      e.waitDoor=null;
    }else if(door.open>=0.99)e.waitDoor=null;
    else{
      if(door.state==="closed"||door.state==="closing"){
        door.state="opening";sfx("doorOpen",door.x+0.5,door.y+0.5);}
      return false;
    }
  }
  const step=speed*dt;
  if(e.returnCenter){ // B33 pain 後退回格中心重選方向
    const cx=e.tx+0.5,cz=e.ty+0.5;
    e.x+=clamp(cx-e.x,-step,step);e.z+=clamp(cz-e.z,-step,step);
    if(Math.abs(e.x-cx)<0.001&&Math.abs(e.z-cz)<0.001){
      e.x=cx;e.z=cz;e.returnCenter=false;e.atCenter=true;e.dir8=8;return true;}
    e.atCenter=false;return false;
  }
  if(e.dir8>=8)return false;
  const[dx,dz]=DIR8[e.dir8];
  const cx=e.tx+dx+0.5,cz=e.ty+dz+0.5;
  // 移動軸全速、非移動軸朝中心校正（斜向兩軸皆全速，原版 MoveObj）
  e.x+=clamp(cx-e.x,-step,step);
  e.z+=clamp(cz-e.z,-step,step);
  let arrived=false;
  if(Math.abs(e.x-cx)<0.001&&Math.abs(e.z-cz)<0.001){
    e.x=cx;e.z=cz;e.tx+=dx;e.ty+=dz;e.atCenter=true;arrived=true;
  }else e.atCenter=false;
  e.facing=angLerp(e.facing,dir8Angle(e.dir8),Math.min(1,dt*16));
  return arrived;
}
// 射擊狀態節奏（proven tictime；Boss發射時點derived）
// DoActor 語意 proven（0x1077b）：action 在狀態結束時執行，發射 tic 依此重算
const SHOOT_TIMING={
  guard:{fires:[40],total:60},officer:{fires:[26],total:36},
  mutant:{fires:[26,46],total:56},ss:{fires:[40,60,80,100],total:110},
  hans:{fires:[40,50,60,70,80,90],total:100},gretel:{fires:[40,50,60,70,80,90],total:100},
  hitler:{fires:[40,50,60,70,80],total:80},
  fakeHitler:{fires:[8,16,24,32,40,48,56,64],total:72}, // R12-27 九狀態各8tic，前八狀態發火球
  schabbs:{fires:[40],total:40},giftmacher:{fires:[40],total:40},
  fettgesicht:{fires:[40,50,60,70,80],total:80},ghost:{fires:[],total:10},
};
function updateEnemy(e,dt){
  if(e.frozen){enemyModel(e);return;}
  e.stateT+=dt;
  if(e.state==="die"){
    if(e.pendingMorphT!=null){ // R12-32 機甲死後30tic才出現二階段，不加 killTotal
      e.pendingMorphT-=dt;
      if(e.pendingMorphT<=0){e.pendingMorphT=null;
        const nh=makeEnemy(e.type,e.x,e.z,Math.round(e.facing/(Math.PI/2)),"stand");
        nh.def=Object.assign({},e.def,e.def.phase2,{speed:2.734,phase2:null});
        nh.hp=nh.def.hpTable[G.difficulty];nh.alert=true;nh.state="chase";
        nh.facing=e.facing;nh.dir8=e.dir8;nh.tx=e.tx;nh.ty=e.ty;nh.morphed=true;
        G.level.enemies.push(nh);
        sfx("hitlerMorph",e.x,e.z);showMessage("希特勒脫離機甲！");}
    }
    // 死亡幀本身已是倒下動畫，不再旋轉（round9 屍體高度根因）；
    // 時長依幀數×tictime，之後屍體常駐（原版最後幀 tictime0 自迴圈）
    e.fallT=0;
    const frames=e.def.deathFrames||[e.def.stand];
    const totalTic=e.def.deathTics?e.def.deathTics.reduce((a,b)=>a+b,0)
      :frames.length*(e.def.deathTic||10); // B15
    if(e.stateT>=totalTic/70){
      e.state="dead";e.dead=true;}
    enemyModel(e);return;
  }
  if(e.state==="dead"){enemyModel(e);return;}
  if(e.state==="pain"){ // B33 pain 結束清等門、重查目標格
    if(e.stateT>=10/70){e.state="chase";e.stateT=0;e.waitDoor=null;
      e.atCenter=Math.abs(e.x-(e.tx+0.5))<0.01&&Math.abs(e.z-(e.ty+0.5))<0.01;
      if(e.atCenter)e.dir8=8;
      else if(e.dir8<8&&!tryWalk(e,e.dir8))e.returnCenter=true;}
    enemyModel(e);return;
  }
  const distP=Math.hypot(P.x-e.x,P.z-e.z);
  if(e.state==="stand"){
    sightPlayer(e,dt);
    e.facing=angLerp(e.facing,e.homeDir,dt*2);
  }else if(e.state==="patrol"){
    sightPlayer(e,dt);
    if(e.state==="patrol"){
      if(e.atCenter)selectPathDir(e);
      if(e.dir8<8&&(!e.atCenter||tryWalk(e,e.dir8))){
        e.blockedT=0;
        const ox=e.x,oz=e.z;
        moveGrid(e,dt,e.def.patrolSpeed);
        if(e.x!==ox||e.z!==oz)e.animT+=dt; // 實際位移才播走路幀
      }else if(e.atCenter){
        // 巡邏迎面死鎖保底（derived，round7）：兩名巡邏敵人相鄰對向
        // 互擋（E5M4 守衛+狗）原版 nodir 永久停住像假人；擋超過2秒
        // 改試垂直/反方向脫困，到下一格中心再依轉向點續巡邏
        e.blockedT=(e.blockedT||0)+dt;
        if(e.blockedT>2){
          e.blockedT=0;
          const cands=[(e.dir8+2)%8,(e.dir8+6)%8,(e.dir8+4)%8,
            (e.dir8+1)%8,(e.dir8+7)%8,(e.dir8+3)%8,(e.dir8+5)%8];
          for(const d of cands)if(tryWalk(e,d)){e.dir8=d;break;}
        }
      }
    }
  }else if(e.state==="chase"){
    e._ox=e.x;e._oz=e.z;
    e._animPending=dt;
    const toP=Math.atan2(P.x-e.x,-(P.z-e.z));
    if(e.type==="dog"){ // T_DogChase（proven）
      // R12-34 T_DogChase proven：只看兩軸距離觸發跳咬，不查 LOS；跳躍躲咬為 CS derived
      if(!P.dead&&Math.abs(P.x-e.x)<=1.05&&Math.abs(P.z-e.z)<=1.05&&P.jumpY<0.45){
        e.state="bite";e.stateT=0;e.shootFired=0;e.facing=toP;
        enemyModel(e);return;
      }
      if(e.atCenter)selectDodgeDir(e);
      if(e.dir8<8)moveGrid(e,dt,e.def.speed);
    }else if(e.type==="ghost"){ // T_Ghost：SelectChaseDir；MoveObj接觸 tics*2 proven
      const gx0=e.x,gz0=e.z;
      if(e.atCenter)selectChaseDir(e);
      if(e.dir8<8)moveGrid(e,dt,e.def.speed);
      if(!P.dead&&Math.abs(P.x-e.x)<=1&&Math.abs(P.z-e.z)<=1){
        e.ghostAcc=(e.ghostAcc||0)+dt*70*2;
        const dmg=Math.floor(e.ghostAcc);
        if(dmg>0){e.ghostAcc-=dmg;damagePlayer(dmg,"ghost",e);}
        // B30：只退移動軸，不穿過玩家
        const[ddx,ddz]=e.dir8<8?DIR8[e.dir8]:[0,0];
        if(ddx)e.x=gx0;if(ddz)e.z=gz0;
        if(!ddx&&!ddz){e.x=gx0;e.z=gz0;}
      }
    }else{ // T_Chase（proven射擊決策）
      const seeP=!P.dead&&enemyAreaConnected(e)&&
        checkLineOriginal(e.x,e.z,P.x,P.z);
      if(seeP){
        const dist=playerTileDist(e),tics=Math.max(1,Math.round(dt*70)); // H3 整數 tic
        // Boss專用think proven：Schabbs/Otto/Fett rand<8*tics、Fake rand<2*tics
        let chance;
        if(["schabbs","giftmacher","fettgesicht"].includes(e.type))chance=8*tics;
        else if(e.type==="fakeHitler")chance=2*tics;
        else{
          // R12-12 T_Chase proven：dist==1 且距目標格中心剩餘<0.25（distance<0x4000）才必射
          let remain=1;
          if(e.dir8<8&&!e.atCenter){const[mdx,mdz]=DIR8[e.dir8];
            remain=Math.max(Math.abs(e.tx+mdx+0.5-e.x),Math.abs(e.ty+mdz+0.5-e.z));}
          chance=(dist===0||(dist===1&&remain<0.25))?300:16*tics/dist;
        }
        if(Math.floor(rnd()*256)<chance){
          e.state="shoot";e.stateT=0;e.shootFired=0;e.facing=toP;
          enemyModel(e);return;
        }
        e.dodge=true;
      }else e.dodge=false;
      if(e.atCenter){if(e.dodge)selectDodgeDir(e);else selectChaseDir(e);}
      if(e.dir8<8)moveGrid(e,dt,e.def.speed);
      else e.facing=angLerp(e.facing,toP,dt*6);
    }
  }else if(e.state==="bite"){ // 狗跳咬40tic，A_Bite於20tic（proven）
    if(e.shootFired===0&&e.stateT>=20/70){
      e.shootFired=1; // B64 狗咬原版無聲，移除假呼叫
      // R12-34 A_Bite proven：兩軸距離+機率判定，不呼叫 CheckLine；跳躍躲咬 CS derived
      if(!P.dead&&Math.abs(P.x-e.x)<=2&&Math.abs(P.z-e.z)<=2&&P.jumpY<0.45&&
         Math.floor(rnd()*256)<180)
        damagePlayer(Math.floor(rnd()*256)>>4,"dog",e);
    }
    if(e.stateT>=40/70){e.state="chase";e.stateT=0;}
  }else if(e.state==="shoot"){
    const toP=Math.atan2(P.x-e.x,-(P.z-e.z));
    e.facing=angLerp(e.facing,toP,dt*10);
    const timing=SHOOT_TIMING[e.type]||SHOOT_TIMING.guard;
    while(e.shootFired<timing.fires.length&&
          e.stateT>=timing.fires[e.shootFired]/70){
      const shotIdx=e.shootFired;e.shootFired++;
      if(!P.dead){
        let res;
        if(e.type==="fettgesicht"&&shotIdx>0){
          const saved=e.def.projectile;e.def=Object.assign({},e.def,{projectile:null});
          res=enemyShoot(e);e.def=Object.assign({},e.def,{projectile:saved});
        }else res=enemyShoot(e);
        if(res==="defer"){e.shootFired--;break;} // B32 延後重試不吞發
      }
    }
    if(e.stateT>=timing.total/70&&e.shootFired>=timing.fires.length){
      e.state="chase";e.stateT=0;
      // R12-13 移動 dir 與面向分離：射擊結束不改寫 dir8，續向原目標格中心
      e.atCenter=Math.abs(e.x-(e.tx+0.5))<0.01&&Math.abs(e.z-(e.ty+0.5))<0.01;
      if(e.atCenter)e.dir8=8;
    }
  }
  if(e._animPending!=null){
    if(e.x!==e._ox||e.z!==e._oz)e.animT+=e._animPending;
    e._animPending=null;
  }
  enemyModel(e);
}

// ---------- 版面（桌機/手機橫版/手機豎版）----------
const UI={W:0,H:0,dpr:1,portrait:false,view:{x:0,y:0,w:0,h:0},hud:{x:0,y:0,w:0,h:0},
  touch:false,menuRects:[],touchBtns:[],backRect:null,actionRect:null,
  safe:{t:0,r:0,b:0,l:0},glScale:1};
function readSafeInsets(){ // A12/B4 env(safe-area-inset-*)（CSS 變數，derived）
  try{
    const cs=getComputedStyle(document.documentElement);
    const v=n=>parseFloat(cs.getPropertyValue(n))||0;
    UI.safe={t:v("--sat"),r:v("--sar"),b:v("--sab"),l:v("--sal")};
  }catch(e){UI.safe={t:0,r:0,b:0,l:0};}
  return UI.safe;
}
function computeLayout(){
  const prevViewW=UI.view?UI.view.w:0,prevViewH=UI.view?UI.view.h:0; // D44
  const vv=window.visualViewport; // B4 以 visualViewport 為準
  const W=Math.round(vv?vv.width:window.innerWidth);
  const H=Math.round(vv?vv.height:window.innerHeight);
  // round18：visualViewport 1-2px 捨入抖動不重設 canvas（重設=整層清空閃一幀）
  if(UI.W&&Math.abs(W-UI.W)<=2&&Math.abs(H-UI.H)<=2&&
     Math.abs((window.devicePixelRatio||1)-UI.dpr)<0.01)return;
  UI.vvOffset={x:vv?vv.offsetLeft||0:0,y:vv?vv.offsetTop||0:0};
  const sizeChanged=(UI.W&&Math.abs(W-UI.W)>2)||(UI.H&&Math.abs(H-UI.H)>2);
  readSafeInsets();
  UI.W=W;UI.H=H;UI.dpr=Math.min(2,window.devicePixelRatio||1);
  // B15 動態解析度係數 UI.glScale（fps 治理，見 loop）
  // D31 像素預算制：粗指標（觸控）0.9MP、細指標2.1MP，手機 fill-rate 不過載
  const glBudget=UI.touch?900000:2100000;
  UI.glDpr=Math.min(UI.dpr,Math.sqrt(glBudget/Math.max(1,W*H)))*(UI.glScale||1);
  if(sizeChanged&&typeof TOUCH!=="undefined"){ // B2 尺寸變重置拖曳座標系
    TOUCH.lookLast=null;TOUCH.joyBase=null;
    if(TOUCH.joyId!=null)TOUCH.joyVec=[0,0];
  }
  UI.portrait=H>W;
  const gw=Math.round(W*UI.glDpr),gh=Math.round(H*UI.glDpr);
  if(glCanvas.width!==gw||glCanvas.height!==gh){
    glCanvas.width=gw;glCanvas.height=gh;}
  glCanvas.style.width=W+"px";glCanvas.style.height=H+"px";
  const uw=Math.round(W*UI.dpr),uh=Math.round(H*UI.dpr);
  if(uiCanvas.width!==uw||uiCanvas.height!==uh){
    uiCanvas.width=uw;uiCanvas.height=uh;uiSigCache="";G.pauseDirty=true;} // B23 版面變暫停重繪一次
  uiCanvas.style.width=W+"px";uiCanvas.style.height=H+"px";
  if(UI.portrait){
    const viewH=Math.round(Math.min(H*0.56,W*1.28));
    UI.view={x:0,y:0,w:W,h:viewH};
    const hudH=Math.round(W*40/320);
    UI.hud={x:0,y:viewH,w:W,h:hudH};
    UI.touchZone={x:0,y:viewH+hudH,w:W,h:H-viewH-hudH};
  }else{
    const hudH=Math.round(Math.min(H*0.17,W*40/320));
    UI.view={x:0,y:0,w:W,h:H-hudH};
    UI.hud={x:Math.round((W-hudH*8)/2),y:H-hudH,w:hudH*8,h:hudH};
    if(UI.hud.w>W){UI.hud.w=W;UI.hud.x=0;UI.hud.h=Math.round(W/8);UI.hud.y=H-UI.hud.h;
      UI.view.h=UI.hud.y;}
    UI.touchZone={x:0,y:0,w:W,h:H};
  }
  // D44 view 尺寸小變化（工具列伸縮）也重繪暫停背景，不拉伸
  if(UI.view.w!==prevViewW||UI.view.h!==prevViewH)G.pauseDirty=true;
}
let layoutTimer=null;
function scheduleLayout(){
  // B1/B3：大尺寸變化（旋轉）立即強制套用並重置觸控，不再無限延後拉伸；
  // 小變化（工具列伸縮）才防抖 120ms
  const vv=window.visualViewport;
  const W=vv?vv.width:window.innerWidth,H=vv?vv.height:window.innerHeight;
  const big=Math.abs(W-UI.W)>80||Math.abs(H-UI.H)>80||
    (UI.W&&UI.H&&(W>H)!==(UI.W>UI.H));
  if(big){
    if(layoutTimer){clearTimeout(layoutTimer);layoutTimer=null;}
    if(typeof TOUCH!=="undefined"){ // 旋轉中斷進行中拖曳，避免舊座標跳轉
      TOUCH.lookId=null;TOUCH.lookLast=null;
      TOUCH.joyId=null;TOUCH.joyVec=[0,0];TOUCH.fire=false;
      TOUCH.btnState={};if(TOUCH.btnIds)TOUCH.btnIds={};
    }
    computeLayout();uiSigCache="";G.pauseDirty=true;return;
  }
  if(layoutTimer)clearTimeout(layoutTimer);
  layoutTimer=setTimeout(()=>{
    if(TOUCH.lookId!=null||TOUCH.joyId!=null){scheduleLayout();return;}
    computeLayout();
  },120);
}
window.addEventListener("resize",scheduleLayout);
window.addEventListener("orientationchange",()=>{ // B3 立即套用
  if(layoutTimer){clearTimeout(layoutTimer);layoutTimer=null;}
  computeLayout();uiSigCache="";G.pauseDirty=true;
  setTimeout(scheduleLayout,60); // 部分瀏覽器 orientation 後尺寸才更新
});
if(window.visualViewport){
  window.visualViewport.addEventListener("resize",scheduleLayout);
  window.visualViewport.addEventListener("scroll",()=>{ // round18 純offset捲動不觸發版面
    const vv=window.visualViewport;
    if(Math.abs(vv.width-UI.W)>2||Math.abs(vv.height-UI.H)>2)scheduleLayout();});
}

// ---------- 圖片快取 ----------
const picCache={},sprCache={};
function cachePut(cache,i,make,cap){ // B16 LRU 上限，避免低階機記憶體回收
  if(cache[i]){const v=cache[i];delete cache[i];cache[i]=v;return v;}
  const v=make(i);cache[i]=v;
  const keys=Object.keys(cache);
  if(keys.length>cap)delete cache[keys[0]];
  return v;
}
function getPic(i){return cachePut(picCache,i,picCanvas,160);}
function getSpr(i){return cachePut(sprCache,i,spriteCanvas,220);}
function drawPic(i,x,y,w,h){
  const p=S.pics[i];if(!p||!p.idx)return;
  uictx.imageSmoothingEnabled=false;
  // D43 座標吸附裝置像素格，HUD 數字/臉圖不糊不爬行
  const snap=v=>Math.round(v*(UI.dpr||1))/(UI.dpr||1);
  uictx.drawImage(getPic(i),snap(x),snap(y),w||p.w,h||p.h);
}
const foeScratch=[];
// ---------- 3D 渲染 ----------
function render3D(){
  if(!gl||!G.level)return;
  const L=G.level,v=UI.view;
  const gd=UI.glDpr||UI.dpr;
  gl.viewport(Math.round(v.x*gd),Math.round((UI.H-v.y-v.h)*gd),
              Math.round(v.w*gd),Math.round(v.h*gd));
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(Math.round(v.x*gd),Math.round((UI.H-v.y-v.h)*gd),
             Math.round(v.w*gd),Math.round(v.h*gd));
  // D10 clearColor 改該關天花板原色（CEIL_COLORS proven），幾何縫隙不露灰
  const ccHex=CEIL_COLORS[clamp(G.levelIndex||0,0,59)];
  gl.clearColor(parseInt(ccHex.slice(1,3),16)/255,
    parseInt(ccHex.slice(3,5),16)/255,parseInt(ccHex.slice(5,7),16)/255,1);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  // B5 渲染插值：70Hz 步進間以累積器比例內插玩家位置（yaw 即時套用不插）
  let ex=P.x,ez=P.z;
  if(G.prevPX!=null&&Math.hypot(P.x-G.prevPX,P.z-G.prevPZ)<0.5){
    const a=clamp((G.acc||0)*70,0,1);
    ex=lerp(G.prevPX,P.x,a);ez=lerp(G.prevPZ,P.z,a);
  }
  const eye=[ex,P.eye+P.jumpY,ez];
  const cp=Math.cos(P.pitch);
  const center=[ex+Math.sin(P.yaw)*cp,eye[1]+Math.sin(P.pitch),
                ez-Math.cos(P.yaw)*cp];
  const aspect=v.w/v.h;
  // D05 以目標 hfov 95 度為主（tan 域乘 viewScale），vfov 由 aspect 反推
  // 夾 [55,100] 度：橫豎旋轉視野不跳變、寬螢幕邊緣不魚眼（derived 呈現）
  const hfov=2*Math.atan(Math.tan(95*Math.PI/360)*G.viewScale);
  const vfov=clamp(2*Math.atan(Math.tan(hfov/2)/aspect),
    55*Math.PI/180,100*Math.PI/180);
  // D04 near 0.16（蹲看腳邊屍體距離下限約0.121+餘裕）、far 48（剔除36格+對角）
  const mvp=mat4Mul(perspective(vfov,aspect,0.16,48), // B11 深度精度
                    lookAt(eye,center,[0,1,0]));
  // 地板/天花板/牆
  drawTex(L.wallBuf,L.floorCount,flatTex,mvp);
  // ceil/floor/wall 同一 buffer 分段：用 drawArrays offset 需自訂
  drawTexRange(L.wallBuf,L.floorCount,L.ceilCount,flatTex,mvp);
  drawTexRange(L.wallBuf,L.floorCount+L.ceilCount,L.wallCount,wallTex,mvp);
  // 門/暗門動態（重用buffer，DYNAMIC_DRAW，不每幀create/delete）
  const dyn=buildDynamicVerts();
  dynBuf=uploadDynamic(dynBuf,dyn);
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-1); // B11 門/暗門防 z-fight
  drawTex(dynBuf,dyn.length/6,wallTex,mvp);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  // 物件 billboard
  const spr=buildSpriteVerts();
  sprBuf=uploadDynamic(sprBuf,spr);
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-1);
  drawTex(sprBuf,spr.length/6,sprTex,mvp);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  // round11 靜態物件近距離體素堆疊（合併幾何一 draw call）+ 投射物/掉落/血花體素
  const svCount=buildStaticVoxelVerts();
  if(staticVoxBuf&&svCount)drawCol(staticVoxBuf,svCount,mvp,[1,1,1]);
  drawVoxelProps(mvp);
  // 敵人體素模型（由遠而近，距離剔除）
  const nowMs=performance.now();
  const foes=foeScratch;foes.length=0;
  for(const e of L.enemies){
      const d2=dist2(P.x,P.z,e.x,e.z);e._d2=d2; // B62 預算
      const cullR=e._cullVis?36:34; // B12 剔除遲滯帶防 pop
      if(d2>cullR*cullR){e._cullVis=false;continue;}
      e._cullVis=true;
      if(d2>2*2){
        const toE=Math.atan2(e.x-P.x,-(e.z-P.z));
        // round18 角度剔除遲滯（進1.9/出2.1 rad），邊緣敵人不因微轉向閃現閃消
        if(Math.abs(angNorm(toE-P.yaw))>(e._angleVis?2.1:1.9)){e._angleVis=false;continue;}
        e._angleVis=true;
        if(!e._losNext||nowMs>=e._losNext){
          // D36 到期時間依位置錯開，同批敵人不同幀集中 LOS
          e._losNext=nowMs+90+(Math.abs(Math.floor(e.x*7+e.z*13))%9)*10;
          // B22：LOS 取樣高依狀態（屍體0.12、站立0.42）
          const losY=(e.state==="die"||e.state==="dead")?0.12:0.42;
          // D14 三取樣點（中心+左右0.28格），牆角探頭不整隻 pop-in
          const edx=e.x-P.x,edz=e.z-P.z,ed=Math.hypot(edx,edz)||1;
          const epx=-edz/ed,epz=edx/ed;
          const vis=[0,-0.28,0.28].some(off=>
            losClear(P.x,P.eye+P.jumpY,P.z,
              e.x+epx*off,losY,e.z+epz*off));
          if(vis)e._visUntil=nowMs+700;
        }
        if(!e._visUntil||nowMs>e._visUntil)continue;
      }
      foes.push(e);}
  foes.sort((a,b)=>b._d2-a._d2);
  gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-1); // B11 屍體底面
  for(const e of foes){
    const m=enemyModel(e);
    if(!m.buf)continue;
    // B18：死亡幀底部留白對齊地面，中間幀不浮空
    const yOff=(e.state==="die"||e.state==="dead")?-(m.bbox.minY)/64:0;
    const mm=modelMatrix(e.x,e.z,e.facing,e.def.scaleY||1,yOff);
    const tint=[1,1,1]; // pain紅色tint為自創，移除（原版只有pain幀）
    m._usedFrame=G.frameId||0; // B13 淘汰避開本幀使用中
    drawCol(m.buf,m.count,mat4Mul(mvp,mm),tint);
  }
  gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.disable(gl.SCISSOR_TEST);
}
function drawTexRange(buf,start,count,texObj,mvp){
  if(!count)return;
  gl.useProgram(progTex.p);
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.enableVertexAttribArray(progTex.loc.aPos);
  gl.vertexAttribPointer(progTex.loc.aPos,3,gl.FLOAT,false,24,0);
  gl.enableVertexAttribArray(progTex.loc.aUv);
  gl.vertexAttribPointer(progTex.loc.aUv,2,gl.FLOAT,false,24,12);
  gl.enableVertexAttribArray(progTex.loc.aShade);
  gl.vertexAttribPointer(progTex.loc.aShade,1,gl.FLOAT,false,24,20);
  gl.uniformMatrix4fv(progTex.loc.uMvp,false,mvp);
  gl.uniform3fv(progTex.loc.uTint,[1,1,1]);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texObj);
  gl.uniform1i(progTex.loc.uTex,0);
  gl.drawArrays(gl.TRIANGLES,start,count);
}

// ---------- 繁中選單（原版版面/背景/流程，文字繁體中文）----------
// 中英對照（原版文字證據見報告）：New Game=新遊戲 Load Game=讀取遊戲
// Save Game=儲存遊戲 Sound=音效 Control=操作 Change View=畫面
// Read This!=說明 End Game=結束遊戲 Back to Demo=返回示範
const EPISODES=[
  {en:"Escape from Wolfenstein",zh:"逃出德軍總部",pic:27},
  {en:"Operation: Eisenfaust",zh:"鐵拳行動",pic:28},
  {en:"Die, Fuhrer, Die!",zh:"元首去死吧！",pic:29},
  {en:"A Dark Secret",zh:"黑暗的秘密",pic:30},
  {en:"Trail of the Madman",zh:"瘋子的足跡",pic:31},
  {en:"Confrontation",zh:"最終對決",pic:32},
];
const DIFFICULTIES=[
  {en:"Can I play, Daddy?",zh:"爸爸，我可以玩嗎？",pic:16},
  {en:"Don't hurt me.",zh:"不要傷害我",pic:17},
  {en:"Bring 'em on!",zh:"放馬過來！",pic:18},
  {en:"I am Death incarnate!",zh:"我是死亡化身！",pic:19},
];
const MAIN_MENU=[ // 原版順序（exe 0x241b2 起字串表 proven），文字繁中
  {id:"new",zh:"新遊戲"},{id:"sound",zh:"音效"},{id:"control",zh:"操作"},
  {id:"load",zh:"讀取遊戲"},{id:"save",zh:"儲存遊戲"},{id:"view",zh:"畫面"},
  {id:"scores",zh:"查看分數"},{id:"help",zh:"說明"},
  {id:"demo",zh:"返回示範"},
  {id:"cheat",zh:"密技"}, // round21 密技子選單入口（MLI 移入子選單）
  {id:"quit",zh:"離開"},
];
function menuBg(titlePic){
  const {W,H}=UI,c=uictx;
  c.fillStyle="#4a0000";c.fillRect(0,0,W,H);
  c.fillStyle="#300000";c.fillRect(0,0,W,H*0.16);
  // 原版選單框：黑底紅邊（手機橫版矮螢幕用滿高度，避免項目被壓扁）
  const bw=Math.min(W*(UI.portrait?0.96:0.94),760);
  const bh=H<520?H*0.96:Math.min(H*0.86,760);
  const bx=(W-bw)/2,by=(H-bh)/2;
  c.fillStyle="#000";c.fillRect(bx,by,bw,bh);
  c.strokeStyle="#a80000";c.lineWidth=Math.max(3,H*0.006);
  c.strokeRect(bx,by,bw,bh);
  c.strokeStyle="#580000";c.lineWidth=2;
  c.strokeRect(bx+8,by+8,bw-16,bh-16);
  if(titlePic!=null&&S.pics[titlePic]){
    const p=S.pics[titlePic];
    let tw=Math.min(bw*0.62,p.w*2.2),th=tw*p.h/p.w;
    const maxTh=bh*0.16;
    if(th>maxTh){th=maxTh;tw=th*p.w/p.h;}
    drawPic(titlePic,(W-tw)/2,by+10,tw,th);
    return {bx,by,bw,bh,contentY:by+10+th+14};
  }
  return {bx,by,bw,bh,contentY:by+30};
}
function menuText(text,x,y,size,color,align,bold){
  const c=uictx;
  c.font=(bold?"bold ":"")+size+"px 'Microsoft JhengHei','PingFang TC','Noto Sans TC',sans-serif";
  c.textAlign=align||"left";c.textBaseline="middle";
  c.fillStyle="#000";c.fillText(text,x+2,y+2);
  c.fillStyle=color||"#d8d8d8";c.fillText(text,x,y);
}
function fitSize(text,maxW,base){
  const c=uictx;let s=base;
  c.font="bold "+s+"px 'Microsoft JhengHei','PingFang TC','Noto Sans TC',sans-serif";
  const w=c.measureText(text).width;
  if(w>maxW&&w>0)s=Math.max(12,Math.floor(s*maxW/w));
  return s;
}
// 一致位置的觸控返回鈕：選單框左下角，48px 高，手機點得到（round3 修死路）
function drawBackButton(box,label){
  const w=124,h=48,x=box.bx+14,y=box.by+box.bh-h-12;
  const c=uictx;
  c.fillStyle="#5a0000";c.fillRect(x,y,w,h);
  c.strokeStyle="#ff5454";c.lineWidth=2;c.strokeRect(x,y,w,h);
  menuText(label||"← 返回",x+w/2,y+h/2,20,"#ffffff","center",true);
  UI.backRect={x,y,w,h};
  return UI.backRect;
}
function drawActionButton(box,label){
  const w=190,h=48,x=box.bx+box.bw-w-14,y=box.by+box.bh-h-12;
  const c=uictx;
  c.fillStyle="#003a00";c.fillRect(x,y,w,h);
  c.strokeStyle="#54fc54";c.lineWidth=2;c.strokeRect(x,y,w,h);
  menuText(label,x+w/2,y+h/2,fitSize(label,w-16,20),"#ffffff","center",true);
  UI.actionRect={x,y,w,h};
  return UI.actionRect;
}
function drawMenuMessage(box){
  if(G.menuMessageT<=0||!G.menuMessage)return;
  const y=box.by+box.bh-78;
  const w=Math.min(box.bw-28,560),x=(UI.W-w)/2;
  const c=uictx;
  c.fillStyle="rgba(60,0,0,0.92)";c.fillRect(x,y-22,w,44);
  c.strokeStyle="#ffcf54";c.lineWidth=2;c.strokeRect(x,y-22,w,44);
  menuText(G.menuMessage,UI.W/2,y,fitSize(G.menuMessage,w-20,19),
    "#ffff54","center",true);
}
function setMenuMessage(t){G.menuMessage=t;G.menuMessageT=3.2;}
// opts: {cols, colW} 手機橫版矮螢幕改雙欄，觸控區維持 >=44px
function cursorPic(){return Math.floor(G.time*2)%2?9:8;} // B46 原版游標 pic8/9 交替
function drawMenuItems(items,sel,x,y,lineH,size,opts){
  opts=opts||{};
  const cols=opts.cols||1,colW=opts.colW||Math.min(UI.W*0.8,560);
  const rows=Math.ceil(items.length/cols);
  UI.menuRects=[];
  items.forEach((it,i)=>{
    const col=cols>1?Math.floor(i/rows):0,row=cols>1?i%rows:i;
    const ix=x+col*colW,iy=y+row*lineH;
    UI.menuRects.push({x:ix-58,y:iy-lineH/2,w:colW-8,h:lineH,index:i,id:it.id});
    const fs=fitSize(it.zh,colW-76,size);
    const pressed=TOUCH.menuPending&& // A15 按下即高亮
      TOUCH.menuPending.x>=ix-58&&TOUCH.menuPending.x<=ix-58+colW-8&&
      Math.abs(TOUCH.menuPending.y-iy)<=lineH/2;
    if(pressed){
      uictx.fillStyle="rgba(255,207,84,0.45)";
      uictx.fillRect(ix-56,iy-lineH/2+2,colW-12,lineH-4);
    }
    if(i===sel){
      uictx.fillStyle="rgba(168,0,0,0.30)";
      uictx.fillRect(ix-56,iy-lineH/2+2,colW-12,lineH-4);
      // 原版游標：手槍圖（pic8/9 選單游標，derived）
      drawPic(cursorPic(),ix-54,iy-13,46,26); // B46
      menuText(it.zh,ix,iy,fs,"#ffff54","left",true);
    }else{
      menuText(it.zh,ix,iy,fs,it.disabled?"#666":"#c8c8c8","left",true);
    }
  });
}
function drawTitle(){
  const {W,H}=UI,c=uictx;
  c.fillStyle="#000";c.fillRect(0,0,W,H);
  const p=S.pics[84]; // 標題畫面 320x200（proven）
  const scale=Math.min(W/p.w,H/p.h);
  const w=p.w*scale,h=p.h*scale;
  drawPic(84,(W-w)/2,(H-h)/2,w,h);
  const blink=Math.floor(G.time*1.6)%2===0;
  if(blink)menuText("按任意鍵或點觸畫面開始",W/2,H*0.93,Math.max(16,H*0.032),
    "#ffff54","center",true);
}
function drawMainMenu(){
  const box=menuBg(null);
  const {W,H}=UI;
  // 標題字樣：取標題圖上方 logo 區（原版素材）；矮螢幕縮小 logo 保項目高度
  let lw=Math.min(box.bw*0.82,540),lh=lw*92/284;
  const maxLh=130;
  if(lh>maxLh){lh=maxLh;lw=lh*284/92;}
  if(H<520&&!UI.portrait)lh=0; // 矮螢幕省 logo，保項目觸控高度
  else{
    uictx.imageSmoothingEnabled=false;
    uictx.drawImage(getPic(84),18,0,284,92,(W-lw)/2,box.by+8,lw,lh);
  }
  const titleY=box.by+lh+(lh?24:30);
  menuText("主選單",W/2,titleY,clamp(H*0.04,19,32),"#ffcf54","center",true);
  const items=MAIN_MENU.map(m=>({...m,
    disabled:(m.id==="save"&&!canSaveNow())})); // round21 密技子選單未開局可進、需遊戲項停用
  const top=titleY+24,bottom=box.by+box.bh-112; // 預留返回鈕+訊息列（round20 11項）
  if(H<520&&!UI.portrait){
    // 手機橫版：雙欄（5+4），每項觸控高 >=44
    const lineH=Math.min(48,(bottom-top)/5);
    const colW=(box.bw-70)/2;
    drawMenuItems(items,G.menuIndex,box.bx+78,top+lineH/2,lineH,21,
      {cols:2,colW});
  }else{
    const lineH=Math.min(54,(bottom-top)/11); // round20 主選單11項
    drawMenuItems(items,G.menuIndex,W/2-Math.min(130,W*0.3),
      top+lineH/2,lineH,Math.min(30,lineH*0.62),
      {colW:Math.min(box.bw-40,430)});
  }
  drawBackButton(box,"← 返回");
  menuText(UI.touch?"點選項目":"↑↓ 選擇　Enter 確定　H 說明　Esc 返回",
    box.bx+box.bw-16,box.by+box.bh-36,14,"#9a9a9a","right");
  if(G.confirmQuit){ // C06 原版離開嘲諷確認 Y/N + 觸控二鈕
    const c2=uictx,bw2=Math.min(box.bw-60,520),bh2=170;
    const bx2=(W-bw2)/2,by2=(H-bh2)/2;
    c2.fillStyle="rgba(0,0,0,0.95)";c2.fillRect(bx2,by2,bw2,bh2);
    c2.strokeStyle="#ffcf54";c2.lineWidth=3;c2.strokeRect(bx2,by2,bw2,bh2);
    menuText(G.confirmQuit[0],W/2,by2+42,fitSize(G.confirmQuit[0],bw2-32,24),
      "#ffff54","center",true);
    menuText(G.confirmQuit[1],W/2,by2+78,fitSize(G.confirmQuit[1],bw2-32,24),
      "#d8d8d8","center",true);
    UI.quitRects=[];
    for(const [i,lab,yes] of [[0,"Y 離開",true],[1,"N 留下",false]]){
      const w2=150,h2=48,x2=W/2+(i?14:-164),y2=by2+bh2-h2-16;
      c2.fillStyle=yes?"#5a0000":"#003a00";c2.fillRect(x2,y2,w2,h2);
      c2.strokeStyle="#ffcf54";c2.lineWidth=2;c2.strokeRect(x2,y2,w2,h2);
      menuText(lab,x2+w2/2,y2+h2/2,20,"#ffffff","center",true);
      UI.quitRects.push({x:x2,y:y2,w:w2,h:h2,yes});
    }
  }else UI.quitRects=null;
  drawMenuMessage(box);
}
function drawEpisodeMenu(){
  const box=menuBg(null);const {W,H}=UI;
  menuText("要玩哪一集？",W/2,box.by+34,clamp(H*0.05,22,36),"#ffcf54","center",true);
  UI.menuRects=[];
  const top=box.by+58,bottom=box.by+box.bh-70;
  const cols=(H<520&&!UI.portrait)?2:1;
  const rows=Math.ceil(6/cols);
  const rowH=Math.min(86,(bottom-top)/rows);
  const colW=(box.bw-36)/cols;
  EPISODES.forEach((ep,i)=>{
    const col=cols>1?Math.floor(i/rows):0,row=cols>1?i%rows:i;
    const cx=box.bx+18+col*colW,y=top+rowH/2+row*rowH;
    UI.menuRects.push({x:cx,y:y-rowH/2,w:colW-8,h:rowH,index:i});
    if(i===G.menuIndex){
      uictx.fillStyle="rgba(168,0,0,0.35)";
      uictx.fillRect(cx,y-rowH/2+3,colW-12,rowH-6);
      drawPic(cursorPic(),cx+6,y-13,46,26); // B46
    }
    // 豎版縮小集數圖，集名依可用寬度縮放不裁切
    const ph=Math.min(rowH-14,UI.portrait?44:64);
    const pw=Math.min(ph*2,colW*0.34);
    const picX=cx+58;
    drawPic(ep.pic,picX,y-ph/2,pw,ph);
    const tx=picX+pw+10;
    const label="第"+["一","二","三","四","五","六"][i]+"集　"+ep.zh;
    menuText(label,tx,y,
      fitSize(label,cx+colW-16-tx,clamp(rowH*0.42,17,28)),
      i===G.menuIndex?"#ffff54":"#d8d8d8","left",true);
  });
  drawBackButton(box,"← 返回");
  drawMenuMessage(box);
}
function drawDifficultyMenu(){
  const box=menuBg(null);const {W,H}=UI;
  menuText("你有多厲害？",W/2,box.by+34,clamp(H*0.05,22,36),"#ffcf54","center",true);
  UI.menuRects=[];
  const top=box.by+58,bottom=box.by+box.bh-70;
  const rowH=Math.min(96,(bottom-top)/4);
  DIFFICULTIES.forEach((d,i)=>{
    const y=top+rowH/2+i*rowH;
    UI.menuRects.push({x:box.bx+18,y:y-rowH/2,w:box.bw-36,h:rowH,index:i});
    if(i===G.menuIndex){
      uictx.fillStyle="rgba(168,0,0,0.35)";
      uictx.fillRect(box.bx+16,y-rowH/2+3,box.bw-32,rowH-6);
      drawPic(cursorPic(),box.bx+24,y-13,46,26); // B46
    }
    const ph=Math.min(rowH-14,72),pw=ph*24/32;
    drawPic(d.pic,box.bx+80,y-ph/2,pw,ph);
    const tx=box.bx+92+pw;
    menuText(d.zh,tx,y,
      fitSize(d.zh,box.bx+box.bw-16-tx,clamp(rowH*0.4,18,30)),
      i===G.menuIndex?"#ffff54":"#d8d8d8","left",true);
  });
  drawBackButton(box,"← 返回");
  drawMenuMessage(box);
}
function drawSimpleScreen(title,lines,footer,actionLabel){
  const box=menuBg(null);const {W,H}=UI;
  menuText(title,W/2,box.by+36,clamp(H*0.05,22,36),"#ffcf54","center",true);
  const top=box.by+72,bottom=box.by+box.bh-128; // 預留訊息+返回/確定鈕列
  const cols=(H<520&&!UI.portrait&&lines.length>6)?2:1;
  const rows=Math.ceil(lines.length/cols);
  const lineH=Math.min(42,(bottom-top)/Math.max(1,rows));
  const baseSize=clamp(Math.min(H*0.034,lineH*0.68),14,27);
  lines.forEach((ln,i)=>{
    const text=typeof ln==="string"?ln:ln.text;
    if(!text)return;
    const col=cols>1?Math.floor(i/rows):0,row=cols>1?i%rows:i;
    const cx=cols>1?box.bx+box.bw*(col?0.75:0.25):W/2;
    const size=fitSize(text,(box.bw-44)/cols,baseSize);
    menuText(text,cx,top+lineH/2+row*lineH,size,
      typeof ln==="string"?"#d8d8d8":(ln.color||"#d8d8d8"),"center",
      typeof ln!=="string"&&ln.bold);
  });
  if(footer)menuText(footer,box.bx+box.bw-16,box.by+box.bh-84,14,
    "#9a9a9a","right");
  UI.menuRects=[];
  drawBackButton(box,"← 返回");
  if(actionLabel)drawActionButton(box,actionLabel);
  drawMenuMessage(box);
}
function adjustSetting(action,delta){ // A7/A8/A17/C16 觸控調整並存檔
  ensureAudio();
  if(action==="keybind"){G.screen="keybind";G.menuIndex=0;sfx("menuSelect");uiSigCache="";return;}
  if(action==="controls"){G.screen="controls";sfx("menuSelect");uiSigCache="";return;}
  if(action==="resetKeys"){resetKeybinds();setMenuMessage("已回復 CS 預設按鍵");
    sfx("menuSelect");return;}
  const step=delta||1;
  if(action==="touchSens"){G.touchSensitivity=clamp(G.touchSensitivity+0.1*step,0.4,2.5);
    G.sensitivity=G.touchSensitivity;}
  else if(action==="mouseSens")G.mouseSensitivity=clamp(G.mouseSensitivity+0.1*step,0.4,2.5);
  else if(action==="pitchRatio")G.pitchRatio=clamp(G.pitchRatio+0.05*step,0.3,1.5);
  else if(action==="invertY")G.invertY=delta>0; // C10 −必關/＋必開
  else if(action==="leftHand")G.leftHand=delta>0;
  else if(action==="minimap")G.minimap=delta>0; // round16 −必關/＋必開
  else if(action==="btnScale")G.btnScale=clamp(G.btnScale+0.1*step,0.8,1.3);
  else if(action==="btnAlpha")G.btnAlpha=clamp(G.btnAlpha+0.1*step,0.4,1);
  else if(action==="musicVol"){G.musicVol=clamp(G.musicVol+0.1*step,0,1.5);
    if(MUSIC.gain&&AC)MUSIC.gain.gain.setTargetAtTime(0.9*G.musicVol,AC.currentTime,0.03);}
  else if(action==="sfxVol"){G.sfxVol=clamp(G.sfxVol+0.1*step,0,1.5);
    if(G.sfxVol<=0)stopAllSfx();} // C33 音量0停已播聲音
  saveSettings();sfx("menuMove");uiSigCache="";
}
function drawAdjustRow(box,y,label,value,action,lineH,x0,colW,sel){
  const c=uictx,bw2=colW?44:54,bh=Math.min(44,lineH-6);
  const left=x0!=null?x0:box.bx,wid=colW||box.bw;
  if(sel){c.fillStyle="rgba(168,0,0,0.35)"; // C10 鍵盤選中列高亮
    c.fillRect(left+8,y-lineH/2+2,wid-16,lineH-4);}
  const lx=left+wid-12-bw2*2-10,rx=left+wid-12-bw2;
  menuText(label,left+20,y,fitSize(label,wid-210,20),"#d8d8d8","left",true);
  menuText(value,lx-14,y,20,"#ffff54","right",true);
  for(const [bx2,lab,d] of [[lx,"−",-1],[rx,"＋",1]]){
    c.fillStyle="#5a0000";c.fillRect(bx2,y-bh/2,bw2,bh);
    c.strokeStyle="#ffcf54";c.lineWidth=2;c.strokeRect(bx2,y-bh/2,bw2,bh);
    menuText(lab,bx2+bw2/2,y,24,"#ffffff","center",true);
    UI.menuRects.push({x:bx2,y:y-bh/2,w:bw2,h:bh,index:-1,action,delta:d});
  }
}
const CONTROL_ACTIONS=["touchSens","mouseSens","pitchRatio","invertY",
  "leftHand","btnScale","btnAlpha","minimap"]; // C10 與 drawControlScreen rows 同序
function drawControlScreen(){ // A7 手機可調靈敏度等（觸控 −／＋）
  const box=menuBg(null);const {W,H}=UI;
  menuText("操作",W/2,box.by+34,clamp(H*0.05,22,36),"#ffcf54","center",true);
  UI.menuRects=[];
  const rows=[
    ["觸控靈敏度",Math.round(G.touchSensitivity*100)+"%","touchSens"],
    ["滑鼠靈敏度",Math.round(G.mouseSensitivity*100)+"%","mouseSens"],
    ["俯仰比例",Math.round(G.pitchRatio*100)+"%","pitchRatio"],
    ["反轉 Y",G.invertY?"開":"關","invertY"],
    ["左手模式",G.leftHand?"開":"關","leftHand"],
    ["按鈕大小",Math.round(G.btnScale*100)+"%","btnScale"],
    ["按鈕透明度",Math.round(G.btnAlpha*100)+"%","btnAlpha"],
    ["小地圖雷達（仿CS）",G.minimap?"開":"關","minimap"], // round16
  ];
  const top=box.by+64,bottom=box.by+box.bh-150;
  if(H<520&&!UI.portrait){ // 橫版矮螢幕雙欄，觸控高>=44
    const cols=2,per=Math.ceil(rows.length/cols),colW=box.bw/cols;
    const lineH=Math.min(54,(bottom-top+40)/per);
    rows.forEach((r,i)=>{
      const col=Math.floor(i/per),row=i%per;
      drawAdjustRow(box,top+lineH/2+row*lineH,r[0],r[1],r[2],lineH,
        box.bx+col*colW,colW,i===G.menuIndex);
    });
  }else{
    const lineH=Math.min(52,(bottom-top)/rows.length);
    rows.forEach((r,i)=>drawAdjustRow(box,top+lineH/2+i*lineH,r[0],r[1],r[2],lineH,
      null,null,i===G.menuIndex));
  }
  const hintY=box.by+box.bh-110;
  const csLines=[
    "CS 式操作（本版追加）："+keyLabel(KEYBINDS.forward)+keyLabel(KEYBINDS.strafeLeft)+
      keyLabel(KEYBINDS.back)+keyLabel(KEYBINDS.strafeRight)+"移動　滑鼠轉向　"+
      keyLabel(KEYBINDS.fire)+"射擊　"+keyLabel(KEYBINDS.jump)+"跳躍　"+
      keyLabel(KEYBINDS.crouch)+"蹲下",
    keyLabel(KEYBINDS.run)+"加速　"+keyLabel(KEYBINDS.use)+"開門　1-4切武器　"+
      keyLabel(KEYBINDS.prevWeapon)+"上一把　滾輪切換　"+keyLabel(KEYBINDS.minimap)+"小地圖　"+keyLabel(KEYBINDS.pause)+"暫停",
    "蹲下/跳躍為CS化追加（原版無）；手機：搖桿+拖曳+射擊/開門/武器/跳躍/蹲下鈕"];
  csLines.forEach((line,i)=>menuText(line,W/2,hintY+i*22,
    fitSize(line,box.bw-44,16),"#9a9a9a","center"));
  // round12 入口：按鍵設定 / 操作說明（觸控可點，返回鈕一致位置）
  const bw2=150,bh2=48,by2=box.by+box.bh-bh2-12;
  const bx2=box.bx+14+124+12,bx3=bx2+bw2+12;
  for(const [x,lab,act] of [[bx2,"按鍵設定","keybind"],[bx3,"操作說明","controls"]]){
    uictx.fillStyle="#003a5a";uictx.fillRect(x,by2,bw2,bh2);
    uictx.strokeStyle="#54c8fc";uictx.lineWidth=2;uictx.strokeRect(x,by2,bw2,bh2);
    menuText(lab,x+bw2/2,by2+bh2/2,20,"#ffffff","center",true);
    UI.menuRects.push({x,y:by2,w:bw2,h:bh2,index:-1,action:act,delta:0});
  }
  drawBackButton(box,"← 返回");
  drawMenuMessage(box);
}
// round12 按鍵設定畫面：點選項目後按任意鍵/滑鼠鍵綁定，衝突交換
function drawKeybindScreen(){
  const box=menuBg(null);const {W,H}=UI;
  menuText("操作按鍵設定",W/2,box.by+32,clamp(H*0.05,22,36),"#ffcf54","center",true);
  UI.menuRects=[];
  const top=box.by+58,bottom=box.by+box.bh-118;
  const cols=(UI.portrait&&H>620)?1:2;
  const rows=Math.ceil(KEY_ACTIONS.length/cols);
  const lineH=Math.min(46,(bottom-top)/rows);
  const colW=(box.bw-36)/cols;
  KEY_ACTIONS.forEach(([id,zh],i)=>{
    const col=cols>1?Math.floor(i/rows):0,row=cols>1?i%rows:i;
    const x=box.bx+18+col*colW,y=top+lineH/2+row*lineH;
    const sel=G.menuIndex===i,binding=G.bindingAction===id;
    if(sel||binding){uictx.fillStyle=binding?"rgba(255,207,84,0.5)":"rgba(168,0,0,0.35)";
      uictx.fillRect(x,y-lineH/2+2,colW-10,lineH-4);}
    const fs=fitSize(zh,colW*0.52,19);
    menuText(zh,x+12,y,fs,sel?"#ffff54":"#d8d8d8","left",true);
    const lab=binding?"請按任意鍵…":keyLabel(KEYBINDS[id]);
    menuText(lab,x+colW-24,y,fitSize(lab,colW*0.4,19),
      binding?"#ffffff":"#54fc54","right",true);
    UI.menuRects.push({x,y:y-lineH/2,w:colW-8,h:lineH,index:i,bind:id});
  });
  menuText(UI.touch?"點選項目改鍵（需外接鍵盤/滑鼠）":"點選或↑↓+Enter改鍵，衝突自動交換，Esc取消",
    W/2,box.by+box.bh-84,fitSize("點選或↑↓+Enter改鍵，衝突自動交換，Esc取消",box.bw-44,15),
    "#9a9a9a","center");
  const bw2=170,bh2=48,by2=box.by+box.bh-bh2-12,bx2=box.bx+box.bw-bw2-14;
  uictx.fillStyle="#5a3a00";uictx.fillRect(bx2,by2,bw2,bh2);
  uictx.strokeStyle="#ffcf54";uictx.lineWidth=2;uictx.strokeRect(bx2,by2,bw2,bh2);
  menuText("回復預設（CS）",bx2+bw2/2,by2+bh2/2,19,"#ffffff","center",true);
  UI.menuRects.push({x:bx2,y:by2,w:bw2,h:bh2,index:KEY_ACTIONS.length,action:"resetKeys"});
  drawBackButton(box,"← 返回");
  drawMenuMessage(box);
}
// round12 操作說明：與目前綁定同步（改鍵後跟著變）
function controlLines(){
  const L=id=>keyLabel(KEYBINDS[id]);
  return [
   ["桌機鍵盤／滑鼠",""],
   ["前進／後退",L("forward")+" / "+L("back")],
   ["左移／右移",L("strafeLeft")+" / "+L("strafeRight")],
   ["左轉／右轉",L("turnLeft")+" / "+L("turnRight")],
   ["轉視角","滑鼠在畫面滑動即轉（點畫面鎖定）"],
   ["射擊",L("fire")],["開門／使用",L("use")],
   ["跳躍",L("jump")],["蹲下",L("crouch")+"（按住）"],
   ["加速",L("run")+"（按住）"],
   ["切武器",L("weapon1")+"刀 "+L("weapon2")+"手槍 "+L("weapon3")+"機槍 "+L("weapon4")+"鏈炮"],
   ["上一把武器",L("prevWeapon")+"／滾輪切換"],
   ["暫停",L("pause")],
   ["小地圖雷達",L("minimap")+" 開／關（操作設定亦可）"],
   ["密技","選單「密技」子選單點選；MLI 或除錯 Tab 組合鍵"],
   ["選單","↑↓選擇 Enter確定 Esc返回"],
   ["手機觸控",""],
   ["移動","左虛擬搖桿（推到底加速）"],
   ["轉視角","右側拖曳"],
   ["射擊／開門","射擊鈕／開門鈕"],
   ["跳躍／蹲下","跳躍鈕／蹲下鈕"],
   ["切武器","武器鈕（顯示目前武器）"],
   ["暫停","左上 ESC 鈕"],
  ];
}
function drawControlsScreen(){
  const box=menuBg(null);const {W,H}=UI;
  menuText("操作按鍵說明",W/2,box.by+32,clamp(H*0.05,22,36),"#ffcf54","center",true);
  const lines=controlLines();
  const top=box.by+58,bottom=box.by+box.bh-76;
  const cols=(UI.portrait&&H>620)?1:2;
  const rows=Math.ceil(lines.length/cols);
  const lineH=Math.min(38,(bottom-top)/rows);
  const colW=(box.bw-36)/cols;
  lines.forEach(([a,b],i)=>{
    const col=cols>1?Math.floor(i/rows):0,row=cols>1?i%rows:i;
    const x=box.bx+18+col*colW,y=top+lineH/2+row*lineH;
    if(!b){menuText(a,x+12,y,fitSize(a,colW-24,19),"#ffcf54","left",true);return;}
    menuText(a,x+12,y,fitSize(a,colW*0.42,17),"#d8d8d8","left",true);
    menuText(b,x+colW-20,y,fitSize(b,colW*0.54,17),"#54fc54","right",true);
  });
  UI.menuRects=[];
  drawBackButton(box,"← 返回");
  drawMenuMessage(box);
}
function drawSoundScreen(){
  const box=menuBg(null);const {W,H}=UI;
  menuText("音效",W/2,box.by+36,clamp(H*0.05,22,36),"#ffcf54","center",true);
  const items=[
    {id:"sfx",zh:"音效："+(G.soundOn?"開":"關")},
    {id:"music",zh:"背景音樂："+(G.musicOn?"開":"關")},
    {id:"jukebox",zh:"Robert's Jukebox（點唱機）"}]; // C37 專名+繁中副標
  const top=box.by+64,lineH=Math.min(40,(box.bh-250)/3);
  drawMenuItems(items,G.menuIndex,box.bx+78,top+lineH/2,lineH,
    Math.min(27,lineH*0.55),{colW:box.bw-96});
  const desired=desiredMusic();
  const state=!G.musicOn?"已關閉":(MUSIC.playing?"播放中":
    (AC&&AC.state==="running"?"待播放":"點一下畫面開始"));
  // C34 顯示實際播放曲，desired 不同時註明將切換
  const actual=(MUSIC.playing&&MUSIC.current>=0)?MUSIC_NAMES[MUSIC.current]:"無";
  const cur=actual+(desired>=0&&desired!==MUSIC.current?
    "（將切換至 "+MUSIC_NAMES[desired]+"）":"")+"（"+state+"）";
  menuText("目前音樂："+cur,W/2,top+lineH*3+24,
    fitSize("目前音樂："+cur,box.bw-44,19),"#9a9a9a","center",true);
  const vy=top+lineH*3+50;
  drawAdjustRow(box,vy,"音樂音量",Math.round(G.musicVol*100)+"%","musicVol",40);
  drawAdjustRow(box,vy+40,"音效音量",Math.round(G.sfxVol*100)+"%","sfxVol",40);
  // E1/D1 揭露：未使用曲目與保留音效不綁定（單行避免矮螢幕重疊）
  const unused="未使用曲目（原版無播放路徑）："+
    MUSIC_UNUSED.map(i=>MUSIC_NAMES[i]).join("/")+"；保留音效編號 16 不綁定"; // C37
  menuText(unused,W/2,vy+72,fitSize(unused,box.bw-44,14),"#777","center");
  drawBackButton(box,"← 返回");
  drawMenuMessage(box);
}
function drawJukebox(){ // E2 18 首原版順序（含 ULTIMATE 重複）
  const box=menuBg(null);const {W,H}=UI;
  menuText("Robert's Jukebox（點唱機）",W/2,box.by+34,clamp(H*0.045,20,32),"#ffcf54","center",true);
  const items=JUKEBOX.map(([name,idx],i)=>({id:"jk"+i, // C34 播放中標示
    zh:((MUSIC.playing&&MUSIC.current===idx)?"▶ ":"")+(i+1)+". "+name+
      "（"+MUSIC_NAMES[idx]+"）"}));
  const top=box.by+60,bottom=box.by+box.bh-96;
  const lineH=Math.min(42,(bottom-top)/9);
  drawMenuItems(items,G.menuIndex,box.bx+70,top+lineH/2,lineH,18,
    {cols:2,colW:(box.bw-60)/2});
  const unused="未使用曲目（原版無播放路徑）："+MUSIC_UNUSED.map(i=>MUSIC_NAMES[i]).join(" / ");
  menuText(unused,W/2,box.by+box.bh-72,fitSize(unused,box.bw-44,14),"#777","center");
  drawBackButton(box,"← 返回");
  drawMenuMessage(box);
}
function drawTextEntry(box,title){
  const te=G.textEntry;if(!te)return;
  const {W,H}=UI,c=uictx;
  const bw=Math.min(box.bw-40,560),bh=150;
  const bx=(W-bw)/2,by=box.by+box.bh/2-bh/2;
  c.fillStyle="rgba(0,0,0,0.94)";c.fillRect(bx,by,bw,bh);
  c.strokeStyle="#ffcf54";c.lineWidth=3;c.strokeRect(bx,by,bw,bh);
  menuText(title,W/2,by+30,22,"#ffcf54","center",true);
  const ix=bx+24,iy=by+56,iw=bw-48,ih=44;
  c.fillStyle="#222";c.fillRect(ix,iy,iw,ih);
  c.strokeStyle="#888";c.lineWidth=2;c.strokeRect(ix,iy,iw,ih);
  const blink=Math.floor(G.time*2)%2?"_":"";
  // C18 31 全形字不溢出：先縮字，仍太寬只顯示尾段
  let shown=(te.text||"")+blink;
  let tsize=fitSize(shown,iw-24,22);
  if(tsize<15&&shown.length>18){shown="…"+shown.slice(-18);
    tsize=fitSize(shown,iw-24,22);}
  menuText(shown,ix+12,iy+ih/2,tsize,"#ffffff","left",true);
  UI.nameRect={x:ix,y:iy,w:iw,h:ih};
  menuText("輸入名稱（上限31字），Enter 確定，Esc 取消；點輸入框可用鍵盤",
    W/2,by+bh-22,fitSize("輸入名稱（上限31字），Enter 確定，Esc 取消；點輸入框可用鍵盤",bw-24,14),
    "#9a9a9a","center");
  drawBackButton(box,"← 取消");
  drawActionButton(box,"確定");
}
function drawPause(){
  renderGameUI();
  const {W,H}=UI,c=uictx;
  c.fillStyle="rgba(0,0,0,0.55)";c.fillRect(0,0,W,H);
  // Paused 原版圖 pic130，文字改繁中「暫停」
  const bw=Math.min(W*(UI.portrait?0.94:0.9),640);
  const bh=H<520?H*0.96:Math.min(H*0.82,600);
  const bx=(W-bw)/2,by=(H-bh)/2;
  const box={bx,by,bw,bh};
  c.fillStyle="#000";c.fillRect(bx,by,bw,bh);
  c.strokeStyle="#a80000";c.lineWidth=4;c.strokeRect(bx,by,bw,bh);
  menuText("暫停",W/2,by+36,clamp(H*0.055,24,40),"#ffcf54","center",true);
  const items=[{id:"resume",zh:"繼續遊戲"},
    {id:"save",zh:"儲存遊戲",disabled:P.dead||G.levelSettled||G.bossDeathT>0||!!G.bjVictory},
    {id:"load",zh:"讀取遊戲"},{id:"sound",zh:"音效："+(G.soundOn?"開":"關")},
    {id:"music",zh:"背景音樂："+(G.musicOn?"開":"關")},
    {id:"control",zh:"操作設定"},
    {id:"cheat",zh:"密技"}, // round21 密技子選單（手機也能用）
    {id:"menu",zh:"回主選單"},{id:"end",zh:"結束遊戲"}];
  const top=by+64,bottom=by+bh-112; // round20 9項預留訊息列
  if(H<520&&!UI.portrait){
    const lineH=Math.min(54,(bottom-top)/5); // round20 暫停9項雙欄5列
    drawMenuItems(items,G.menuIndex,bx+78,top+lineH/2,lineH,21,
      {cols:2,colW:(bw-70)/2});
  }else{
    const lineH=Math.min(52,(bottom-top)/9);
    drawMenuItems(items,G.menuIndex,W/2-Math.min(120,W*0.28),
      top+lineH/2,lineH,Math.min(29,lineH*0.58),
      {colW:Math.min(bw-40,400)});
  }
  drawBackButton(box,"← 繼續");
  drawMenuMessage(box);
  // 暫停中 ESC 鈕仍常駐左上角，再點一次等同 Esc 回遊戲（round5）
  drawEscButton();
}
function drawIntermission(){
  const {W,H}=UI,c=uictx;
  c.fillStyle="#300000";c.fillRect(0,0,W,H);
  const box=menuBg(null);
  const im=G.lastIntermission||{};
  // B47：結算插圖依集數 pic0/1/2 輪替；C42 窄版隱藏避免與置中文字重疊
  if(box.bw>560)drawPic((G.episode||0)%3,box.bx+14,box.by+52,
    Math.min(120,box.bw*0.22),Math.min(120,box.bw*0.22)*0.75);
  // C21 秘密關專屬文句（exe 0x3bb63/0x3bb7d proven），不顯示 par/比率
  menuText(im.secretFloor?"秘密樓層完成！":
    "第"+(im.episode+1)+"集　第"+(im.floor+1)+"層　完成",
    W/2,box.by+36,clamp(H*0.045,21,34),"#ffcf54","center",true);
  const size=clamp(Math.min(H*0.04,(box.bh-190)/10),16,30);
  const lines=(im.secretFloor||im.bossFloor)?[ // mapon>=8 不算 ratio/par proven
    "獎勵 15000 分！",
    "總分　"+P.score,
  ]:[
    "時間　"+im.timeText+"　（標準 "+(im.parText||"")+"）",
    "擊殺　"+im.kills+" / "+im.killTotal+"　（"+im.killPct+"%）",
    "寶物　"+im.treasure+" / "+im.treasureTotal+"　（"+im.treasurePct+"%）",
    "秘密　"+im.secrets+" / "+im.secretTotal+"　（"+im.secretPct+"%）",
    "獎勵分數　+"+im.bonus,
    "總分　"+P.score,
  ];
  // B42：幽靈不可射殺但計入擊殺總數（原版設計），結算揭露上限
  if(im.ghostTotal)lines.push("（含不可擊殺幽靈 "+im.ghostTotal+"，擊殺上限 "+
    (im.killTotal-im.ghostTotal)+"）");
  lines.forEach((ln,i)=>menuText(ln,W/2,box.by+86+i*size*1.65,
    fitSize(ln,box.bw-44,size),"#d8d8d8","center",true));
  UI.menuRects=[];
  drawActionButton(box,"繼續 →");
  drawMenuMessage(box);
}

// ---------- HUD（原版狀態列 pic83，標籤繁中）----------
const HUD_SLOTS={ // 320x40 狀態列格線量測（pic83 像素分析）
  floor:{x:25,w:30,label:"樓層"},score:{x:70,w:54,label:"分數"},
  lives:{x:116,w:30,label:"生命"},face:{x:148},
  health:{x:184,w:36,label:"血量"},ammo:{x:221,w:33,label:"彈藥"},
  weapon:{x:279},keys:{x:243}
};
const redDigitCache={};
function redDigitPic(d){ // C38 pic96-105 數字染色快取（字形一致僅變色）
  if(redDigitCache[d])return redDigitCache[d];
  const src=getPic(96+d),c=document.createElement("canvas");
  c.width=src.width;c.height=src.height;
  const x=c.getContext("2d");x.drawImage(src,0,0);
  try{const img=x.getImageData(0,0,c.width,c.height),px=img.data;
    for(let i=0;i<px.length;i+=4){
      if(px[i]>170&&px[i+1]>170&&px[i+2]>170){
        px[i]=255;px[i+1]=60;px[i+2]=60;px[i+3]=255;
      }else px[i+3]=0; // 非亮色像素透明，保留藍底
    }
    x.putImageData(img,0,0);
  }catch(e){}
  redDigitCache[d]=c;return c;
}
function facePic(){
  if(P.health<=0)return 129;
  if(P.god)return 127; // B44 pic127 無敵臉（derived）
  if(G.goldFlash>0)return 128; // C39 拾寶物咧嘴笑臉不受血量門檻限制（derived）
  // pic106-126：7級血量×3視線方向（左/中/右週期，derived 分級）
  const tier=clamp(Math.floor((100-P.health)/15),0,6);
  const look=[1,0,2,0][Math.floor(G.time/1.2)%4];
  return 106+tier*3+look;
}
function drawHUD(){
  const hud=UI.hud,c=uictx,s=hud.w/320;
  drawPic(83,hud.x,hud.y,hud.w,hud.h);
  // 標籤繁中：以狀態列藍底覆蓋英文標籤後寫繁中
  const labelY=hud.y+2.5*s,labelH=12*s;
  for(const k of ["floor","score","lives","health","ammo"]){
    const slot=HUD_SLOTS[k];
    c.fillStyle="#0000a5";
    c.fillRect(hud.x+(slot.x-slot.w/2)*s,labelY,slot.w*s,labelH);
    menuText(slot.label,hud.x+slot.x*s,hud.y+8.5*s,
      Math.max(9,10*s),"#54fc54","center",true);
  }
  // 數字區覆蓋原版英文數字/%殘影（血量100%重疊瑕疵 round3 修）
  for(const k of ["floor","score","lives","health","ammo"]){
    const slot=HUD_SLOTS[k];
    c.fillStyle="#0000a5";
    c.fillRect(hud.x+(slot.x-slot.w/2)*s,hud.y+15*s,slot.w*s,22*s);
  }
  const numY=hud.y+26*s,numSize=Math.max(13,16*s);
  const ep=Math.floor(G.levelIndex/10),floor=G.levelIndex%10;
  // B45：數字改原版 pic96-105 逐位繪製（低血/低彈保留紅字警示，derived）
  function hudNum(val,cx,maxW,red){
    const str=String(val);
    const dw=Math.min(8*s,(maxW*s)/Math.max(1,str.length)),dh=dw*2;
    let x=hud.x+cx*s-dw*str.length/2;
    for(const ch of str){ // C38 紅字改 pic 數字染色，不跳字形
      if(red){c.imageSmoothingEnabled=false;
        c.drawImage(redDigitPic(+ch),x,numY-dh/2,dw,dh);}
      else drawPic(96+(+ch),x,numY-dh/2,dw,dh);
      x+=dw;}
  }
  hudNum(floor+1,HUD_SLOTS.floor.x,HUD_SLOTS.floor.w,false);
  hudNum(P.score,HUD_SLOTS.score.x,HUD_SLOTS.score.w,false);
  hudNum(Math.max(0,P.lives),HUD_SLOTS.lives.x,HUD_SLOTS.lives.w,false);
  hudNum(P.health,HUD_SLOTS.health.x,HUD_SLOTS.health.w,P.health<=25);
  hudNum(P.ammo,HUD_SLOTS.ammo.x,HUD_SLOTS.ammo.w,P.weapon>0&&P.ammo<=4); // C38 持刀不紅
  // 臉
  drawPic(facePic(),hud.x+(HUD_SLOTS.face.x-12)*s,hud.y+4*s,24*s,32*s);
  // 武器圖示 pic88-91（刀/手槍/機槍/鏈炮，derived 順序）
  drawPic(88+P.weapon,hud.x+(HUD_SLOTS.weapon.x-24)*s,hud.y+8*s,48*s,24*s);
  // 鑰匙 pic93 金 / pic94 銀；B45 無鑰匙畫空格 pic92
  drawPic((P.keys&1)?93:92,hud.x+(HUD_SLOTS.keys.x-4)*s,hud.y+5*s,8*s,16*s);
  drawPic((P.keys&2)?94:92,hud.x+(HUD_SLOTS.keys.x-4)*s,hud.y+21*s,8*s,16*s);
}
function drawWeapon(){
  const v=UI.view,c=uictx;
  const w=WEAPONS[P.weapon];
  // B03：attackinfo frame1-4 各6tic（含收招 frame4），idle frame0
  let frame=0;
  if(P.attackElapsed!=null)
    frame=1+Math.floor((P.attackElapsed*70%24)/6);
  const si=w.spriteBase+frame;
  const size=Math.min(v.h*1.08,v.w*0.8);
  const bobY=Math.abs(Math.sin(P.bobT))*size*0.02;
  const bobX=Math.sin(P.bobT)*size*0.012;
  c.imageSmoothingEnabled=false;
  // D43 bob 連續座標吸附裝置像素格，武器邊緣不閃爍爬行
  const snap=v=>Math.round(v*(UI.dpr||1))/(UI.dpr||1);
  c.drawImage(getSpr(si),snap(v.x+v.w/2-size/2+bobX),snap(v.y+v.h-size+bobY),size,size);
}
function drawCrosshair(){
  const v=UI.view,c=uictx,cx=v.x+v.w/2,cy=v.y+v.h/2;
  c.strokeStyle="rgba(0,255,0,0.9)";c.lineWidth=2;
  c.beginPath();
  c.moveTo(cx-12,cy);c.lineTo(cx-4,cy);c.moveTo(cx+4,cy);c.lineTo(cx+12,cy);
  c.moveTo(cx,cy-12);c.lineTo(cx,cy-4);c.moveTo(cx,cy+4);c.lineTo(cx,cy+12);
  c.stroke();
  c.fillStyle="rgba(0,255,0,0.9)";c.fillRect(cx-1,cy-1,2,2);
}

// ---------- round16 仿CS小地圖雷達（使用者規格，操作層追加）----------
// 原版無小地圖；round17 起預設開啟，選單「操作」設定或 M 鍵可關閉，已保存選擇優先。
// 綠色圓形雷達：玩家箭頭居中朝上、牆壁/門輪廓、敵人紅點，
// 旋轉跟隨玩家朝向（CS式）；資料依目前關卡地圖與敵人實際位置，不自創。
const MINIMAP_RANGE=12; // 雷達半徑顯示範圍（格）
function toggleMinimap(){
  G.minimap=!G.minimap;saveSettings();uiSigCache="";
  G.minimapToggleT=performance.now(); // round20 M 先按後湊齊 MLI 時還原
  sfx("menuSelect");
  if(G.screen==="game")showMessage("小地圖："+(G.minimap?"開":"關"));
}
// ---------- round20 MLI 密技（原版 proven，exe 靜態反組譯）----------
// CheckKeys file 0xff87：Keyboard word 陣列基底 DG 0x9363，
// cmp [0x93c7](sc_M 0x32)、[0x93af](sc_L 0x26)、[0x9391](sc_I 0x17) 三鍵同時按
// → 0xffc5 health=100、0xffcb ammo=99、0xffd1 keys=3（金+銀）、
//   0xffd7/0xffdd score(long)=0、0xffe3 timecount+=0xa410（42000 tic=600 秒）、
//   0xffee push 3; lcall GiveWeapon(3)（file 0x14e84：best<3 才裝備鏈炮）。
// 原版另彈訊息窗 "You now have 100% Health, 99 Ammo and both Keys!…"（DG 0x1326）；
// 本版以繁中訊息列呈現，不新增面板。手機無鍵盤無法觸發（不新增非原版面板）。
let mliLatch=false;
function applyMliCheat(){
  P.health=100;P.ammo=99;P.keys=3;P.score=0;
  G.levelTime+=42000/70; // timecount+=42000 tic（70Hz）
  if(P.bestWeapon<3){P.prevWeapon=P.weapon;P.bestWeapon=3;
    P.weapon=3;P.chosenWeapon=3;} // GiveWeapon(3) proven 語意
  P.ammo=Math.min(99,P.ammo+6); // GiveWeapon 內 GiveAmmo(6)，上限 99
  showMessage("密技：血量100%、彈藥99、雙鑰匙！分數歸零");
  if(["pause","menu","cheat"].includes(G.screen))
    setMenuMessage("密技已啟動：血量100%、彈藥99、雙鑰匙，分數歸零");
  uiSigCache="";
}
function checkMliCheat(){
  const held=HELD_CODES.has("KeyM")&&HELD_CODES.has("KeyL")&&
    HELD_CODES.has("KeyI");
  if(!held){mliLatch=false;return false;}
  if(mliLatch)return true; // 按住不重複觸發，放開任一鍵後可再觸發
  mliLatch=true;
  // M 先按已切換小地圖、2 秒內湊齊三鍵：還原該次切換（密技不順便關地圖）
  if(G.minimapToggleT&&performance.now()-G.minimapToggleT<2000){
    G.minimap=!G.minimap;saveSettings();G.minimapToggleT=0;
    if(G.message&&G.message.startsWith("小地圖：")){G.message=null;G.messageT=0;}
    if(G.msgQueue)G.msgQueue=G.msgQueue.filter(m=>!m.startsWith("小地圖："));}
  applyMliCheat();
  return true;
}

// ---------- round21 密技子選單（原版除錯密技 proven，exe 靜態反組譯）----------
// 除錯開啟：CheckKeys 0x10074 起 LShift(sc0x2a)+Alt(sc0x38)+Backspace(sc0x0e)
//   同時按且 CheckParm("goobers")（DG 0x13a6）成立 → 訊息 DG 0x13ae、
//   [0x9c08]=1（debugmode）。HTML 無命令列參數，改三鍵直接開啟（操作層等效，揭露）。
// DebugKeys file 0x111f7（CheckKeys 0x102da：Tab sc0x0f 且 debugmode 才呼叫），
// Keyboard 基底 DG 0x9363，逐項 cmp 位址見 ROUND21_REPORT 證據表。
// 此版 WL6 查無 Tab+N 穿牆、Tab+O 俯視地圖、Tab+D、Tab+L，不實作不自創。
const VGA16=["#000000","#0000aa","#00aa00","#00aaaa","#aa0000","#aa00aa",
  "#aa5500","#aaaaaa","#555555","#5555ff","#55ff55","#55ffff","#ff5555",
  "#ff55ff","#ffff55","#ffffff"];
function cheatItems(){
  if(G.cheatMode==="warp")return Array.from({length:10},(_,i)=>(
    {id:"warp"+(i+1),zh:"跳到第 "+(i+1)+" 層",
     desc:"原版 Tab+W：Warp to which level(1-10)，同集數內跳層"}));
  if(G.cheatMode==="border")return VGA16.map((c,i)=>(
    {id:"border"+i,zh:"邊框顏色 "+i+(G.borderColor===i?"（目前）":""),
     desc:"原版 Tab+B：Border color (0-15)"}));
  if(G.cheatMode==="vbl")return Array.from({length:9},(_,i)=>(
    {id:"vbl"+i,zh:"額外延遲 "+i+(G.extraVbl===i?"（目前）":""),
     desc:"原版 Tab+V：Add how many extra VBLs(0-8)，畫面更新變慢"}));
  const inG=G.inGame&&!P.dead&&!G.demo;
  const dis=!inG;
  return [
   {id:"mli",zh:"全滿密技（MLI）",disabled:dis,
    desc:"血量100、彈藥99、雙鑰匙、鏈炮，分數歸零（M+L+I）"},
   {id:"god",zh:"無敵："+(P.god?"開":"關")+"（Tab+G）",disabled:dis,
    desc:"原版 God mode ON/OFF，不受傷害"},
   {id:"items",zh:"補給（Tab+I）",disabled:dis,
    desc:"原版 Free items!：+100000分、血補滿、武器升級、彈藥+50"},
   {id:"hurt",zh:"自傷 16（Tab+H）",disabled:dis,
    desc:"原版 TakeDamage(16)（最易難度除以4）"},
   {id:"end",zh:"直接過關（Tab+E）",disabled:dis,
    desc:"原版 playstate=ex_completed，進結算"},
   {id:"warp",zh:"跳關（Tab+W）",disabled:dis,
    desc:"點進去選第 1–10 層（同集數）"},
   {id:"slow",zh:"慢動作："+(G.slowMotion?"開":"關")+"（Tab+S）",disabled:dis,
    desc:"原版 Slow motion ON/OFF，遊戲速度減半"},
   {id:"pos",zh:"顯示座標（Tab+F）",disabled:dis,
    desc:"原版顯示 X / Y / A（角度）"},
   {id:"count",zh:"物件統計（Tab+C）",disabled:dis,
    desc:"原版統計靜態物、門、角色數量"},
   {id:"memory",zh:"記憶體（Tab+M）",disabled:dis,
    desc:"原版 Memory Usage（HTML 顯示可用資訊）"},
   {id:"border",zh:"邊框顏色（Tab+B）",
    desc:"點進去選 0–15 號顏色"},
   {id:"vbl",zh:"額外延遲（Tab+V）",
    desc:"點進去選 0–8，畫面更新變慢"},
   {id:"cache",zh:"快取清單（Tab+T）",disabled:dis,
    desc:"原版列出快取頁（牆/精靈/音效）"},
   {id:"extra",zh:"額外好康（Tab+X）",
    desc:"原版 Extra stuff!（僅顯示訊息，無實際效果）"},
   {id:"dpause",zh:"除錯暫停（Tab+P）",disabled:dis,
    desc:"原版暫停等待 Enter（HTML 進暫停選單）"},
   {id:"dquit",zh:"快速離開（Tab+Q）",disabled:dis,
    desc:"原版直接結束程式（HTML 回標題畫面）"},
  ];
}
function cheatMsg(t){
  if(G.screen==="cheat"||G.screen==="pause"||G.screen==="menu")
    setMenuMessage(t);
  showMessage(t);uiSigCache="";
}
function applyCheat(id){
  const inG=G.inGame&&!P.dead&&!G.demo;
  const needGame=["mli","god","items","hurt","end","warp","slow","pos",
    "count","memory","cache","dpause","dquit"];
  if(id.startsWith("warp")&&id.length>4){
    if(!inG){cheatMsg("尚未開始遊戲，無法使用密技");return;}
    const floor=+id.slice(4);
    G.cheatMode="main";
    startLevel(G.episode*10+floor-1); // mapon=floor-1、playstate=3 proven
    showMessage("密技：跳到第 "+floor+" 層");return;
  }
  if(id.startsWith("border")&&id.length>6){
    G.borderColor=+id.slice(6);G.cheatMode="main";
    cheatMsg("邊框顏色："+G.borderColor);return;
  }
  if(id.startsWith("vbl")&&id.length>3){
    G.extraVbl=+id.slice(3);G.cheatMode="main";
    cheatMsg("額外延遲："+G.extraVbl);return;
  }
  if(needGame.includes(id)&&!inG){
    cheatMsg("尚未開始遊戲，無法使用密技");return;}
  switch(id){
   case "mli":applyMliCheat();break;
   case "god":P.god=!P.god;
     cheatMsg("無敵："+(P.god?"開":"關"));break;
   case "items": // 0x1137a Tab+I：GivePoints(100000)、HealSelf(99)、
     // bestweapon<3 時 GiveWeapon(best+1)、ammo+=50 上限99
     addScore(100000);P.health=Math.min(100,P.health+99);
     if(P.bestWeapon<3){P.prevWeapon=P.weapon;P.bestWeapon++;
       P.weapon=P.bestWeapon;P.chosenWeapon=P.bestWeapon;}
     P.ammo=Math.min(99,P.ammo+50);
     cheatMsg("補給！+100000分、血補滿、彈藥+50");break;
   case "hurt":damagePlayer(16,"debug"); // 0x1135f Tab+H TakeDamage(16,0)
     cheatMsg("自傷 16，血量 "+P.health);break;
   case "end":G.screen="game";exitLevel(false);break; // playstate=1
   case "warp":G.cheatMode="warp";G.menuIndex=0;uiSigCache="";break;
   case "slow":G.slowMotion=!G.slowMotion;
     cheatMsg("慢動作："+(G.slowMotion?"開":"關"));break;
   case "pos":{const a=Math.round(((P.yaw*180/Math.PI)%360+360)%360);
     cheatMsg("X:"+P.x.toFixed(2)+" Y:"+P.z.toFixed(2)+" A:"+a+"°");break;}
   case "count":{const L=G.level;
     cheatMsg("靜態物 "+(L.statics?L.statics.length:0)+"、門 "+
       (L.doors?L.doors.length:0)+"、敵人 "+L.enemies.length+
       "（存活 "+L.enemies.filter(e=>e.state!=="dead").length+"）");break;}
   case "memory":{const m=performance.memory;
     cheatMsg(m?("JS 記憶體 "+Math.round(m.usedJSHeapSize/1048576)+
       " / "+Math.round(m.jsHeapSizeLimit/1048576)+" MB")
       :"此瀏覽器不提供記憶體資訊");break;}
   case "border":G.cheatMode="border";G.menuIndex=G.borderColor||0;
     uiSigCache="";break;
   case "vbl":G.cheatMode="vbl";G.menuIndex=G.extraVbl||0;
     uiSigCache="";break;
   case "cache":cheatMsg("牆貼圖 "+S.walls.length+"、精靈 "+
     S.sprites.length+"、UI圖 "+S.pics.filter(x=>x.idx).length+
     "、音效 "+S.digi.length);break;
   case "extra":cheatMsg("額外好康！（原版僅訊息）");break;
   case "dpause":G.screen="pause";G.menuIndex=0;clearInputs();break;
   case "dquit":doEndGame();break;
  }
  uiSigCache="";
}
function drawCheatMenu(){
  const box=menuBg(null);const {W,H}=UI;
  const title=G.cheatMode==="warp"?"密技：跳關":
    G.cheatMode==="border"?"密技：邊框顏色":
    G.cheatMode==="vbl"?"密技：額外延遲":"密技";
  menuText(title,W/2,box.by+32,clamp(H*0.045,21,34),"#ffcf54","center",true);
  const items=cheatItems();
  const top=box.by+56,bottom=box.by+box.bh-118;
  const cols=2,rows=Math.ceil(items.length/cols);
  const lineH=Math.min(46,(bottom-top)/rows);
  drawMenuItems(items,G.menuIndex,box.bx+64,top+lineH/2,lineH,
    Math.min(21,lineH*0.55),{cols,colW:(box.bw-56)/2});
  const sel=items[G.menuIndex];
  if(sel&&sel.desc)menuText(sel.desc,W/2,box.by+box.bh-84,
    fitSize(sel.desc,box.bw-40,16),"#9a9a9a","center");
  drawBackButton(box,"← 返回");
  menuText(UI.touch?"點選密技":"↑↓←→ 選擇　Enter 確定　Esc 返回",
    box.bx+box.bw-16,box.by+box.bh-36,14,"#9a9a9a","right");
  drawMenuMessage(box);
}
function minimapGeom(){ // 左上圓形雷達；手機放 ESC 鈕下方同側不擋搖桿/按鈕
  const sf=UI.safe||{t:0,r:0,b:0,l:0};
  const r=UI.touch?clamp(Math.min(UI.W,UI.H)*0.15,46,84)
                 :clamp(Math.min(UI.W,UI.H)*0.16,52,110);
  let cx,cy;
  if(UI.touch){ // ESC 中心 (54,38) 84x52；左手模式鏡像右上，雷達同側下方
    cx=G.leftHand?UI.W-r-10-sf.r:r+10+sf.l;
    cy=38+sf.t+26+8+r;
  }else{cx=r+14+sf.l;cy=r+14+sf.t;}
  return {cx,cy,r};
}
function minimapProject(wx,wz){ // 世界座標->雷達座標（前方朝上、右方朝右）
  const g=minimapGeom(),dx=wx-P.x,dz=wz-P.z;
  const fx=Math.sin(P.yaw),fz=-Math.cos(P.yaw); // 玩家前方
  const rx=Math.cos(P.yaw),rz=Math.sin(P.yaw);  // 玩家右方
  const fwd=dx*fx+dz*fz,right=dx*rx+dz*rz,s=g.r/MINIMAP_RANGE;
  return {x:g.cx+right*s,y:g.cy-fwd*s,fwd,right,dist:Math.hypot(dx,dz)};
}
// round18 雷達獨立小 canvas：轉向只重繪雷達本身（約168px），
// 不再使全螢幕 UI 層每幀 clear+重繪+上傳（手機轉視角閃爍主因，
// 量測：小地圖開轉向150幀UI全層重繪150次/2D操作130650次，
// 關閉時12次/912次）。牆格批次單一路徑 fill，不逐格 fill/stroke。
let minimapCanvas=null,minimapCtx=null,minimapSig="",minimapLastDraw=0;
function ensureMinimapCanvas(){
  if(minimapCanvas)return minimapCanvas;
  minimapCanvas=document.getElementById("minimap");
  if(!minimapCanvas){
    minimapCanvas=document.createElement("canvas");
    minimapCanvas.id="minimap";
    (document.getElementById("wrap")||document.body).appendChild(minimapCanvas);
  }
  minimapCanvas.style.cssText="position:absolute;z-index:3;pointer-events:none;"+
    "display:none;transform:translateZ(0);"+
    "-webkit-tap-highlight-color:transparent;touch-action:none;outline:none;";
  minimapCtx=minimapCanvas.getContext("2d");
  return minimapCanvas;
}
function drawMinimap(){
  const cv=ensureMinimapCanvas();
  if(!G.minimap||!G.level||G.screen!=="game"){
    if(cv.style.display!=="none")cv.style.display="none";
    minimapSig="";return;
  }
  const L=G.level,g=minimapGeom(),s=g.r/MINIMAP_RANGE,dpr=UI.dpr||1;
  // 簽章：位置/朝向/敵人量化，未變不重繪（靜止時零成本）
  const sig=[Math.round(P.x*8),Math.round(P.z*8),Math.round(P.yaw*80),
    Math.round(g.cx),Math.round(g.cy),Math.round(g.r),dpr,G.levelIndex,
    L.enemies.filter(e=>e.hp>0&&e.state!=="die"&&e.state!=="dead"&&
      Math.abs(e.x-P.x)<=13&&Math.abs(e.z-P.z)<=13)
      .map(e=>Math.round(e.x*8)+","+Math.round(e.z*8)).join(";")].join("|");
  if(sig===minimapSig&&cv.style.display!=="none")return;
  const nowMs=performance.now();
  if(cv.style.display!=="none"&&nowMs-minimapLastDraw<33)return; // round18 雷達30Hz
  minimapLastDraw=nowMs;
  minimapSig=sig;
  const size=Math.ceil(g.r*2),bw=Math.round(size*dpr);
  if(cv.width!==bw||cv.height!==bw){cv.width=bw;cv.height=bw;}
  cv.style.width=size+"px";cv.style.height=size+"px";
  cv.style.left=(g.cx-g.r)+"px";cv.style.top=(g.cy-g.r)+"px";
  cv.style.display="block";
  const c=minimapCtx;
  c.setTransform(dpr,0,0,dpr,-(g.cx-g.r)*dpr,-(g.cy-g.r)*dpr);
  c.clearRect(g.cx-g.r,g.cy-g.r,size,size);
  c.save();
  c.beginPath();c.arc(g.cx,g.cy,g.r,0,7);c.clip();
  c.fillStyle="rgba(0,45,0,0.55)";
  c.fillRect(g.cx-g.r,g.cy-g.r,g.r*2,g.r*2);
  // 牆壁/門：批次路徑（牆一 fill、門一 fill），不逐格 fill/stroke
  const x0=Math.max(0,Math.floor(P.x-MINIMAP_RANGE-1)),
        x1=Math.min(L.w-1,Math.ceil(P.x+MINIMAP_RANGE+1)),
        y0=Math.max(0,Math.floor(P.z-MINIMAP_RANGE-1)),
        y1=Math.min(L.h-1,Math.ceil(P.z+MINIMAP_RANGE+1));
  const wallPath=new Path2D(),doorPath=new Path2D(),doorOpenPath=new Path2D();
  let hasWall=false,hasDoor=false,hasDoorOpen=false;
  // round18 牆/門格清單快取（暗門移動時重建），不每幀掃729格查表
  const pwKey=L.pushwalls.map(pw=>pw.moving?1:0).join("");
  if(!L._radarTiles||L._radarPwKey!==pwKey){
    L._radarPwKey=pwKey;L._radarTiles=[];
    for(let ty=0;ty<L.h;ty++)for(let tx=0;tx<L.w;tx++){
      const v=tileAt(L,tx,ty),door=L.doors.get(tx+","+ty);
      if(door)L._radarTiles.push([tx,ty,door]);
      else if((v>=1&&v<=89)||pushwallOccupies(L,tx,ty))L._radarTiles.push([tx,ty,null]);
    }
  }
  for(const [tx,ty,door] of L._radarTiles){
    if(tx<x0||tx>x1||ty<y0||ty>y1)continue;
    if(Math.hypot(tx+0.5-P.x,ty+0.5-P.z)>MINIMAP_RANGE+1)continue;
    const pts=[[tx,ty],[tx+1,ty],[tx+1,ty+1],[tx,ty+1]]
      .map(([wx,wz])=>minimapProject(wx,wz));
    const path=door?(door.open>0.7?doorOpenPath:doorPath):wallPath;
    if(door){if(door.open>0.7)hasDoorOpen=true;else hasDoor=true;}
    else hasWall=true;
    pts.forEach((pt,i)=>i?path.lineTo(pt.x,pt.y):path.moveTo(pt.x,pt.y));
    path.closePath();
  }
  if(hasWall){c.fillStyle="rgba(0,255,0,0.5)";c.fill(wallPath);} // round18 不逐牆描邊
  if(hasDoor){c.fillStyle="rgba(255,220,0,0.85)";c.fill(doorPath);}
  if(hasDoorOpen){c.fillStyle="rgba(255,220,0,0.25)";c.fill(doorOpenPath);}
  // 同心圈與十字線（CS雷達風格）
  c.strokeStyle="rgba(0,255,0,0.35)";c.lineWidth=1;
  c.beginPath();
  for(const rr of [g.r/3,g.r*2/3]){c.moveTo(g.cx+rr,g.cy);c.arc(g.cx,g.cy,rr,0,7);}
  c.moveTo(g.cx-g.r,g.cy);c.lineTo(g.cx+g.r,g.cy);
  c.moveTo(g.cx,g.cy-g.r);c.lineTo(g.cx,g.cy+g.r);c.stroke();
  // 敵人紅點（存活敵人實際位置，範圍內；Boss 較大）
  let dots=0;
  c.beginPath();
  for(const e of L.enemies){
    if(e.hp<=0||e.state==="die"||e.state==="dead")continue;
    const pt=minimapProject(e.x,e.z);
    if(pt.dist>MINIMAP_RANGE)continue;
    dots++;
    const dr=Math.max(3,s*(e.def&&e.def.boss?0.3:0.2));
    c.moveTo(pt.x+dr,pt.y);c.arc(pt.x,pt.y,dr,0,7);
  }
  if(dots){c.fillStyle="#ff2020";c.fill();
    c.strokeStyle="rgba(255,255,255,0.85)";c.lineWidth=1;c.stroke();}
  UI.minimapDots=dots; // 量化測試對照用
  // 玩家箭頭居中朝上
  const ah=Math.max(9,g.r*0.16),aw=ah*0.62;
  c.beginPath();
  c.moveTo(g.cx,g.cy-ah);
  c.lineTo(g.cx+aw,g.cy+ah*0.8);
  c.lineTo(g.cx,g.cy+ah*0.35);
  c.lineTo(g.cx-aw,g.cy+ah*0.8);
  c.closePath();
  c.fillStyle="#ffffff";c.fill();
  c.strokeStyle="#00c800";c.lineWidth=1.5;c.stroke();
  c.restore();
  // 外圈與朝向刻度
  c.beginPath();c.arc(g.cx,g.cy,g.r,0,7);
  c.strokeStyle="rgba(0,255,0,0.9)";c.lineWidth=2;c.stroke();
  c.beginPath();
  c.moveTo(g.cx,g.cy-g.r);c.lineTo(g.cx,g.cy-g.r+8);
  c.strokeStyle="#ffffff";c.lineWidth=2.5;c.stroke();
  UI.minimapRect={x:g.cx-g.r,y:g.cy-g.r,w:g.r*2,h:g.r*2,cx:g.cx,cy:g.cy,r:g.r};
}
// ---------- 觸控（手機橫豎版）----------
const TOUCH={joyId:null,joyBase:null,joyVec:[0,0],joyMag:0,lookId:null,lookLast:null,
  fire:false,btnState:{},btnIds:{},menuPending:null,fireLookLast:null};
const JOY_DEADZONE=0.15; // A2
function touchLookFactor(){ // A6 固定 °/px，橫豎一致（0.42°/px，derived）
  return 0.42*Math.PI/180;
}
function joyAnalog(vec){ // A1/A2 死區外重映射 0..1 類比量
  const m=Math.hypot(vec[0],vec[1]);
  if(m<=JOY_DEADZONE)return{x:0,y:0,mag:0};
  const mag=clamp((m-JOY_DEADZONE)/(1-JOY_DEADZONE),0,1);
  return{x:vec[0]/m*mag,y:vec[1]/m*mag,mag};
}
// 手機遊戲中常駐 ESC 鈕（round5 使用者要求）：畫面左上角鍵帽式矩形鈕，
// 標示「ESC／暫停」，橫豎版同一位置、大小一致，不擋準心（畫面中央）
// 與射擊/開門/武器/搖桿（右下/左下）。點按等同鍵盤 Esc（menuBack）：
// 遊戲中開暫停選單，暫停中再點回遊戲。選單畫面不顯示（已有返回鈕）。
function escButton(){ // A12 避安全區；A17 左手模式鏡像至右上
  const sf=UI.safe||{t:0,r:0,b:0,l:0};
  const x=G.leftHand?UI.W-54-sf.r:54+sf.l;
  return {id:"pause",label:"ESC",sub:"暫停",shape:"rect",
    x,y:38+sf.t,w:84,h:52,r:42};
}
function inEscButton(x,y){
  const b=escButton();
  return Math.abs(x-b.x)<=b.w/2+6&&Math.abs(y-b.y)<=b.h/2+6;
}
function drawEscButton(){
  if(!UI.touch)return;
  const b=escButton(),c=uictx;
  const x=b.x-b.w/2,y=b.y-b.h/2;
  c.globalAlpha=TOUCH.btnState.pause?0.95:0.78;
  c.fillStyle="#1a1a1a";c.fillRect(x,y,b.w,b.h);
  c.strokeStyle="#ffcf54";c.lineWidth=2.5;c.strokeRect(x,y,b.w,b.h);
  c.globalAlpha=1;
  menuText("ESC",b.x,b.y-9,21,"#ffffff","center",true);
  menuText("暫停",b.x,b.y+14,13,"#ffcf54","center",true);
  UI.escRect={x,y,w:b.w,h:b.h};
}
function touchButtons(){ // A12 安全區 / A16 貼拇指區 / A17 鏡像與大小
  const {W,H}=UI;
  const sf=UI.safe||{t:0,r:0,b:0,l:0};
  const bs=clamp(G.btnScale||1,0.8,1.3);
  const btns=[escButton()];
  const mir=x=>G.leftHand?W-x:x;
  if(UI.portrait){
    const z=UI.touchZone;
    const cy=z.y+z.h*0.62-sf.b; // A16 下移貼近拇指、避 home indicator
    btns.push({id:"fire",label:"射擊",x:mir(W*0.82-sf.r),y:cy,r:Math.max(40,Math.min(W*0.13,64))*bs});
    btns.push({id:"use",label:"開門",x:mir(W*0.60),y:cy+16,r:Math.max(34,Math.min(W*0.095,48))*bs});
    // D24 豎版頂列半徑依間距（0.22W）夾限，大按鈕設定不重疊
    const rTop=Math.min(Math.max(32,Math.min(W*0.085,42))*bs,W*0.105);
    btns.push({id:"weapon",label:"武器",sub:WEAPONS[P.weapon].name,x:mir(W*0.82-sf.r),y:z.y+40,r:rTop});
    btns.push({id:"jump",label:"跳躍",x:mir(W*0.60),y:z.y+40,r:rTop});
    btns.push({id:"crouch",label:P.crouchTouch?"站起":"蹲下",x:mir(W*0.38),y:z.y+40,r:rTop});
    TOUCH.joyCenter={x:mir(W*0.2+sf.l),y:cy,r:Math.min(W*0.16,78)*bs};
  }else{
    const by=H-UI.hud.h-sf.b;
    // D24 橫版矮螢幕偏移依可用高度縮放，蹲下鈕不出界不壓 ESC
    const k=clamp((by-70)/262,0.62,1),rk=Math.min(1,k+0.15);
    btns.push({id:"fire",label:"射擊",x:mir(W-84-sf.r),y:by-96*k,r:58*bs*rk});
    btns.push({id:"use",label:"開門",x:mir(W-200-sf.r),y:by-60*k,r:44*bs*rk});
    btns.push({id:"weapon",label:"武器",sub:WEAPONS[P.weapon].name,x:mir(W-84-sf.r),y:by-214*k,r:40*bs*rk});
    btns.push({id:"jump",label:"跳躍",x:mir(W-200-sf.r),y:by-170*k,r:40*bs*rk});
    btns.push({id:"crouch",label:P.crouchTouch?"站起":"蹲下",x:mir(W-200-sf.r),y:by-262*k,r:40*bs*rk});
    TOUCH.joyCenter={x:mir(104+sf.l),y:by-104*k,r:70*bs*rk};
  }
  UI.touchBtns=btns;
  return btns;
}
function nearestTouchButton(x,y){ // A9 最近中心（正規化距離），命中上限1.15r
  let best=null,bd=1e9;
  for(const b of touchButtons()){
    if(b.shape==="rect"){if(inEscButton(x,y))return b;continue;}
    const d=Math.hypot(x-b.x,y-b.y);
    if(d<=b.r*1.15&&d/b.r<bd){bd=d/b.r;best=b;}
  }
  return best;
}
function drawTouch(){
  if(!UI.touch||G.screen!=="game")return;
  if(inTransition()||G.getPsychedT>0){drawEscButton();return;} // C40 過場只留 ESC
  const c=uictx,btns=touchButtons();
  const jc0=TOUCH.joyCenter;
  const jc=(TOUCH.joyId!=null&&TOUCH.joyBase)? // A3 浮動搖桿顯示起手中心
    {x:TOUCH.joyBase.x,y:TOUCH.joyBase.y,r:jc0.r}:jc0;
  c.globalAlpha=0.4*(G.btnAlpha||1);c.fillStyle="#222";c.strokeStyle="#aaa";c.lineWidth=2;
  c.beginPath();c.arc(jc.x,jc.y,jc.r,0,7);c.fill();c.stroke();
  const kx=jc.x+TOUCH.joyVec[0]*jc.r*0.55,ky=jc.y+TOUCH.joyVec[1]*jc.r*0.55;
  c.globalAlpha=0.65;c.fillStyle="#555";
  c.beginPath();c.arc(kx,ky,jc.r*0.42,0,7);c.fill();c.stroke();
  for(const b of btns){
    if(b.id==="pause"){drawEscButton();continue;}
    const active=TOUCH.btnState[b.id]||(b.id==="crouch"&&P.crouchTouch);
    c.globalAlpha=(active?0.9:0.45)*(G.btnAlpha||1);
    c.fillStyle=b.id==="fire"?"#7a1010":(b.id==="crouch"&&P.crouchTouch?"#6a5200":"#222");
    c.beginPath();c.arc(b.x,b.y,b.r,0,7);c.fill();c.stroke();
    c.globalAlpha=0.95;
    if(b.sub){
      menuText(b.label,b.x,b.y-b.r*0.22,Math.max(13,b.r*0.36),"#fff","center",true);
      menuText(b.sub,b.x,b.y+b.r*0.30,Math.max(12,b.r*0.34),"#ffcf54","center",true);
    }else menuText(b.label,b.x,b.y,Math.max(14,b.r*0.42),"#fff","center",true);
  }
  c.globalAlpha=1;
}
function renderGameUI(){ // C40 移除未實作 dim 參數（暫停由 drawPause 疊暗）
  const c=uictx,v=UI.view;
  // 視窗外底色（豎版下半/橫版狀態列兩側）
  c.fillStyle="#101010";
  if(UI.portrait)c.fillRect(0,v.h,UI.W,UI.H-v.h);
  else{c.fillRect(0,UI.hud.y,UI.hud.x,UI.hud.h);
       c.fillRect(UI.hud.x+UI.hud.w,UI.hud.y,UI.W-UI.hud.x-UI.hud.w,UI.hud.h);}
  drawWeapon();
  if(!inTransition())drawCrosshair(); // C40 死亡/過場隱藏準心
  drawHUD();
  if(G.redFlash>0){c.fillStyle=`rgba(200,0,0,${G.redFlash})`;
    c.fillRect(v.x,v.y,v.w,v.h);}
  if(G.goldFlash>0){c.fillStyle=`rgba(220,180,0,${G.goldFlash})`;
    c.fillRect(v.x,v.y,v.w,v.h);}
  if(G.messageT>0){ // D7 縮放不溢出、避 ESC 區
    const my=UI.touch?v.y+92:v.y+34;
    menuText(G.message,v.x+v.w/2,my,
      fitSize(G.message,v.w*0.92,Math.max(17,UI.H*0.03)),"#ffff54","center",true);
  }
  if(P.dead)
    menuText("你死了",v.x+v.w/2,v.y+v.h/2,Math.max(30,UI.H*0.07),"#ff2020","center",true);
  drawTouch();
  // round18 雷達在獨立 canvas 由 loop 繪製，不進全螢幕 UI 層
  if(G.bjVictory){
    // B54：BJ 狀態表 tictime——跑 408(12)/409(8)/410(12)/411(8) 循環，
    // 跳 412/413/414 各14tic、415 停（呈現位置簡化揭露）
    const t=G.bjVictory.t;
    let si;
    if(t<1.6){const tt=(t*70)%40;
      si=tt<12?408:(tt<20?409:(tt<32?410:411));}
    else{const tt=(t-1.6)*70;
      si=tt<14?412:(tt<28?413:(tt<42?414:415));}
    const size=Math.min(v.h*0.55,v.w*0.4);
    const jump=t>=1.6?Math.sin(Math.min(1,(t-1.6)/0.6)*Math.PI)*size*0.25:0;
    c.imageSmoothingEnabled=false;
    c.drawImage(getSpr(si),v.x+v.w/2-size/2,v.y+v.h-size-jump,size,size);
    menuText("逃出成功！",v.x+v.w/2,v.y+44,Math.max(20,UI.H*0.04),
      "#ffcf54","center",true);
  }
}

// ---------- 流程 ----------
function resetEpisodeTotals(){ // R12-4 集數累計：第1-8關逐關比率（秘密/Boss不計）
  G.episodeTotals={time:0,levels:Array(8).fill(null)};
  G.totalsAccumulated=false;
}
function accumulateEpisodeTotals(){
  const floor=G.levelIndex%10;
  if(G.totalsAccumulated||G.demo||floor>=8)return; // R12-4 mapon>=8 不保存比率/時間
  if(!G.episodeTotals||!Array.isArray(G.episodeTotals.levels))resetEpisodeTotals();
  const st=G.stats,pct=(a,b)=>b?Math.floor(a*100/b):0;
  G.episodeTotals.time+=Math.min(5940,G.levelTime);
  G.episodeTotals.levels[floor]={
    kill:pct(st.kills,st.killTotal),
    treasure:pct(st.treasure,st.treasureTotal),
    secret:pct(st.secrets,st.secretTotal)};
  G.totalsAccumulated=true;
}
function newGame(episode,difficulty){
  G.episode=episode;G.difficulty=difficulty;G.demo=false;
  G.inGame=true;G.confirmNew=false;MUSIC.manual=false; // C08/C36
  resetEpisodeTotals();
  P.health=100;P.ammo=8;P.score=0;P.lives=3;P.nextLifeAt=40000;
  P.weapon=1;P.bestWeapon=1;P.chosenWeapon=1;P.prevWeapon=0;P.god=false;G.slowMotion=false;P.crouch=false;P.crouchT=0;P.crouchTouch=false;P.eye=EYE_STAND;P.keys=0;P.dead=false;clearAttack();
  startLevel(episode*10);G.oldScore=0;
}
function clearInputs(){ // D3 全清（暫停/恢復/橫幅結束不暴衝）
  for(const k of Object.keys(KEYS))KEYS[k]=false;
  HELD_CODES.clear();HELD_MOUSE.clear();
  mouseFire=false;TOUCH.fire=false;TOUCH.joyVec=[0,0];TOUCH.joyMag=0;
  TOUCH.joyId=null;TOUCH.lookId=null;TOUCH.lookLast=null;TOUCH.joyBase=null;
  TOUCH.btnState={};TOUCH.btnIds={};TOUCH.fireLookLast=null;
  G.fireHeld=false;G.dragLook=null;G.jumpBufferT=0;
}
function startLevel(index){
  P.keys=0;clearInputs();clearAttack();G.levelSettled=false;G.bossDeathT=0;G.bjVictory=null;G.victoryFreeze=false; // B05/R12-5
  G.totalsAccumulated=false;G.killer=null;G.deathT=0;
  if(!G.demo)G.inGame=true; // C08 進關即在遊戲中（結束路徑另設 false）
  loadLevel(index,false);
  G.screen="game";G.getPsychedT=0.9;
  // C35 原版開局無 levelStart 音，移除自創合成音（橫幅時長 derived 揭露）
}
function finishSpecialFloor(){ // R12-3 Boss死亡或秘密/Boss電梯共用：15000分+特殊畫面
  const ep=Math.floor(G.levelIndex/10),floor=G.levelIndex%10;
  if(!G.levelSettled){addScore(15000);G.oldScore=P.score;G.levelSettled=true;}
  G.lastIntermission={special:true,episode:ep,floor,bonus:15000,
    title:floor===9?"秘密樓層完成！":"樓層完成！",bonusText:"15000 獎勵！",
    timeText:"",parText:"",kills:0,killTotal:0,killPct:0,treasure:0,
    treasureTotal:0,treasurePct:0,secrets:0,secretTotal:0,secretPct:0,ghostTotal:0};
  G.screen="intermission";clearInputs();
  document.exitPointerLock&&document.exitPointerLock();
}
function exitLevel(secret){
  if(G.screen!=="game")return;
  if(G.demo){finishDemo("exit");return;} // demo 過關結束該支，不進結算
  G.exitSecret=!!secret;
  sfx("elevator");
  const ep=Math.floor(G.levelIndex/10),floor=G.levelIndex%10;
  if(floor>=8){finishSpecialFloor();return;} // R12-3 秘密/Boss關特殊畫面+15000
  const st=G.stats;
  const pct=(a,b)=>b?Math.floor(a*100/b):0; // 整數截斷、total0=0 proven
  let bonus=(pct(st.kills,st.killTotal)===100?10000:0)+
        (pct(st.treasure,st.treasureTotal)===100?10000:0)+
        (pct(st.secrets,st.secretTotal)===100?10000:0);
  const par=PAR_TIMES[ep][floor];
  // R12-1 LevelCompleted proven：par以分鐘計，獎勵每提前1分鐘500分（非每秒）
  if(par&&G.levelTime<par)bonus+=Math.floor((par-G.levelTime)*500/60);
  addScore(bonus);G.oldScore=P.score;G.levelSettled=true; // B05 結算後不可存檔刷分
  accumulateEpisodeTotals(); // J3
  const t=Math.min(5940,Math.floor(G.levelTime)); // 時間顯示cap5940 proven
  G.lastIntermission={episode:ep,floor,
    timeText:String(Math.floor(t/60)).padStart(2,"0")+":"+
             String(t%60).padStart(2,"0"),
    kills:st.kills,killTotal:st.killTotal,killPct:pct(st.kills,st.killTotal),
    treasure:st.treasure,treasureTotal:st.treasureTotal,
    treasurePct:pct(st.treasure,st.treasureTotal),
    secrets:st.secrets,secretTotal:st.secretTotal,ghostTotal:st.ghostTotal||0,
    secretPct:pct(st.secrets,st.secretTotal),bonus,
    secretFloor:floor===9,bossFloor:floor===8, // C21
    parText:floor<8?String(Math.floor(PAR_TIMES[ep][floor]/60)).padStart(2,"0")+":"+
      String(PAR_TIMES[ep][floor]%60).padStart(2,"0"):"??:??"};
  G.screen="intermission";clearInputs();
  document.exitPointerLock&&document.exitPointerLock();
}
const SECRET_RETURN=[1,1,7,3,5,3]; // R12-2 proven 返回表為0-based mapon，不可再-1
function nextLevel(){
  const ep=Math.floor(G.levelIndex/10),floor=G.levelIndex%10;
  if(G.exitSecret&&floor<8){G.exitSecret=false;
    G.returnLevel=ep*10+SECRET_RETURN[ep];startLevel(ep*10+9);return;}
  if(floor===9){startLevel(G.returnLevel!=null?G.returnLevel:
    ep*10+SECRET_RETURN[ep]);return;}
  if(floor>=8){ // 第9層 Boss 後集數結束（第10層為秘密層，derived 流程）
    G.levelSettled=true;setEpisodeEnd();return; // B05
  }
  startLevel(G.levelIndex+1);
}
// B10 高分表 7 筆（CONFIG.WL6 預設名單/10000分 proven；+62/+64 語意 unresolved 不用）
const HIGH_SCORE_DEFAULTS=[
  {name:"id software-'92",score:10000,episode:1},
  {name:"Adrian Carmack",score:10000,episode:1},
  {name:"John Carmack",score:10000,episode:1},
  {name:"Kevin Cloud",score:10000,episode:1},
  {name:"Tom Hall",score:10000,episode:1},
  {name:"John Romero",score:10000,episode:1},
  {name:"Jay Wilbur",score:10000,episode:1}];
let highScoreCache={raw:undefined,list:null}; // C15 以 raw 字串快取
function loadHighScores(){
  let raw=null;
  try{raw=localStorage.getItem("wolf3d_highscores");}catch(e){}
  if(highScoreCache.raw===raw&&highScoreCache.list)
    return highScoreCache.list.map(x=>({...x}));
  let list=null;
  try{
    const d=JSON.parse(raw);
    if(Array.isArray(d)&&d.length){
      list=d.filter(x=>x&&typeof x.name==="string"&&Number.isFinite(x.score))
        .map(x=>({name:x.name.slice(0,31),score:x.score|0,
          episode:clamp(x.episode|0,1,6)||1}))
        .sort((a,b)=>b.score-a.score).slice(0,7);
      while(list.length<7)list.push({...HIGH_SCORE_DEFAULTS[list.length]});
    }
  }catch(e){}
  if(!list)list=HIGH_SCORE_DEFAULTS.map(x=>({...x}));
  highScoreCache={raw,list};
  return list.map(x=>({...x}));
}
function qualifiesHighScore(score){
  const list=loadHighScores();
  return score>0&&score>list[list.length-1].score;
}
function insertHighScore(name,score,episode){
  const list=loadHighScores();
  list.push({name:(name||"BJ").slice(0,31),score:score|0,
    episode:clamp(episode|0,1,6)||1});
  list.sort((a,b)=>b.score-a.score);
  const out=list.slice(0,7);
  try{localStorage.setItem("wolf3d_highscores",JSON.stringify(out));}catch(e){}
  return out;
}
function beginScoreEntry(after){
  G.textEntry={kind:"score",text:"",after,score:P.score,episode:G.episode+1};
  G.screen="scoreName";uiSigCache="";
}
function setEpisodeEnd(){
  G.inGame=false; // C08 集數結束後不可存檔
  accumulateEpisodeTotals(); // Boss/BJ 路徑未經 exitLevel 時在此累計
  if(!G.demo&&qualifiesHighScore(P.score))beginScoreEntry("episodeEnd");
  else G.screen="episodeEnd";
}
function setGameOver(){
  G.inGame=false; // C08 Game Over 後不可存檔
  if(!G.demo&&qualifiesHighScore(P.score))beginScoreEntry("gameOver");
  else G.screen="gameOver";
}
function confirmTextEntry(){
  const te=G.textEntry;if(!te)return false;
  const name=(te.text||"").trim();
  if(te.kind==="score"){
    insertHighScore(name||"BJ",te.score,te.episode);
    G.textEntry=null;G.screen=te.after||"menu";G.menuIndex=0;
  }else if(te.kind==="save"){
    G.textEntry=null;
    if(saveGame(te.slot,name||("存檔 "+(te.slot+1)))){
      G.screen=G.menuReturn||"menu";
      G.menuIndex=G.screen==="pause"?1:4;
    }else G.screen="save";
  }
  uiSigCache="";return true;
}
function cancelTextEntry(){
  const te=G.textEntry;if(!te)return false;
  G.textEntry=null;
  if(te.kind==="score"){G.screen=te.after||"menu";G.menuIndex=0;}
  uiSigCache="";return true;
}
function playerDied(){
  P.lives--;
  if(P.lives<0){setGameOver();} // proven lives--後 lives>-1才重生
  else{
    P.health=100;P.ammo=8;P.weapon=1;P.bestWeapon=1;P.chosenWeapon=1;P.prevWeapon=0;P.crouch=false;P.crouchT=0;P.crouchTouch=false;P.eye=EYE_STAND;P.keys=0;clearAttack();
    P.score=G.oldScore||0; // proven 分數回復進關前
    P.dead=false;startLevel(G.levelIndex);
  }
}
// 存檔/讀檔（localStorage，原版選單功能）
function storageAvailable(){
  try{
    const k="wolf3d_probe";
    localStorage.setItem(k,"1");localStorage.removeItem(k);
    return true;
  }catch(e){return false;}
}
function saveChecksum(str){ // B3 原版 checksum 公式 sum+=buf[i]^buf[i+1]（proven）
  let bytes;
  try{bytes=new TextEncoder().encode(str);}
  catch(e){bytes=[];for(let i=0;i<str.length;i++)bytes.push(str.charCodeAt(i)&255);}
  let sum=0;
  for(let i=0;i+1<bytes.length;i++)sum=(sum+(bytes[i]^bytes[i+1]))>>>0;
  return sum;
}
function saveGame(slot,name){ // B1 10槽 / B2 名稱31字 / B3 checksum / B4 tile差異
  if(!canSaveNow()||!["game","pause","save"].includes(G.screen)){ // C08
    setMenuMessage("目前狀態無法儲存，請按返回");return false;}
  try{
    const L=G.level;
    // B4 tilemap 變更差異（電梯開關牆21->22等，proven 存 tilemap 等效）
    const baseP0=S.maps[G.levelIndex].planes[0],tileDiffs=[];
    for(let i=0;i<L.p0.length;i++)if(L.p0[i]!==baseP0[i])tileDiffs.push([i,L.p0[i]]);
    const data={
      name:String(name||("存檔 "+(slot+1))).slice(0,31),
      episode:G.episode,difficulty:G.difficulty,levelIndex:G.levelIndex,
      tileDiffs,episodeTotals:G.episodeTotals||null,
      totalsAccumulated:false, // C20 存檔當下本關未結算，恆 false（不變量）
      prevWeapon:P.prevWeapon,crouchTouch:!!P.crouchTouch, // C13
      exitSecret:!!G.exitSecret,jumpY:P.jumpY,vy:P.vy,
      health:P.health,ammo:P.ammo,score:P.score,lives:P.lives,
      weapon:P.weapon,bestWeapon:P.bestWeapon,chosenWeapon:P.chosenWeapon,
      nextLifeAt:P.nextLifeAt,keys:P.keys,oldScore:G.oldScore||0,
      returnLevel:G.returnLevel??null,rngState,
      px:P.x,pz:P.z,yaw:P.yaw,pitch:P.pitch,levelTime:G.levelTime,stats:G.stats,
      enemies:L.enemies.map(e=>({type:e.type,x:e.x,z:e.z,hp:e.hp,
        state:e.state,alert:e.alert,dir8:e.dir8,tx:e.tx,ty:e.ty,
        facing:e.facing,homeDir:e.homeDir,homeDir8:e.homeDir8,ambush:e.ambush,
        mode:e.mode,stateT:e.stateT,animT:e.animT,shootFired:e.shootFired,
        painVariant:e.painVariant||0,temp1:e.temp1||0,reacting:!!e.reacting,
        dodge:!!e.dodge,atCenter:!!e.atCenter,morphed:!!e.morphed,firstAttack:!!e.firstAttack,
        isPhase2:!!(e.type==="hitler"&&e.def.stand===345),
        ghostBase:e.type==="ghost"?e.def.stand:null,
        waitDoor:e.waitDoor?{x:e.waitDoor.x,y:e.waitDoor.y}:null})),
      doors:[...L.doors.values()].map(d=>({x:d.x,y:d.y,open:d.open,
        state:d.state,timer:d.timer||0})),
      taken:L.statics.map(s2=>s2.taken?1:0),
      pushwalls:L.pushwalls.map(pw=>({done:pw.done,bx:pw.bx,bz:pw.bz,
        x:pw.x,y:pw.y,ox:pw.ox,oy:pw.oy,moving:pw.moving,dist:pw.dist,
        dir:pw.dir,maxDist:pw.maxDist||2})),
      drops:(L.drops||[]).map(dr=>({x:dr.x,z:dr.z,sprite:dr.sprite,
        pickup:dr.pickup})),
      projectiles:(L.projectiles||[]).map(pr=>({x:pr.x,z:pr.z,y:pr.y,
        dx:pr.dx,dz:pr.dz,speed:pr.speed,kind:pr.kind,sprite:pr.sprite,
        animT:pr.animT,life:pr.life})),
    };
    data.checksum=saveChecksum(JSON.stringify(data));
    localStorage.setItem("wolf3d_save_"+slot,JSON.stringify(data));
    // C27 依情境只顯示一則成功訊息
    if(G.screen==="game")showMessage("已儲存");
    else setMenuMessage("已儲存到存檔 "+(slot+1));
    return true;
  }catch(e){ // C16 依錯誤分流（配額文句對照 exe 0x3afa3）
    if(e&&e.name==="QuotaExceededError")
      setMenuMessage("儲存空間不足，無法儲存遊戲！請刪除舊存檔或釋放瀏覽器空間");
    else if(e&&e.name==="SecurityError")
      setMenuMessage("瀏覽器拒絕存檔存取（隱私模式？），請按返回");
    else setMenuMessage("儲存失敗（"+((e&&e.name)||"未知錯誤")+"），請按返回");
    return false;
  }
}
function loadGame(slot,opts){ // B09 先完整驗證到暫存物件再套用，失敗不改狀態
  opts=opts||{}; // C16 opts.confirmChecksum/force：選單路徑損壞先確認
  let raw;
  try{raw=localStorage.getItem("wolf3d_save_"+slot);}catch(e){raw=null;}
  let d=null;
  try{d=JSON.parse(raw);}catch(e){}
  if(!d||typeof d!=="object"||Array.isArray(d)){
    setMenuMessage(storageAvailable()?"讀取失敗：存檔已損壞，請按返回"
      :"讀取失敗：瀏覽器不允許存檔，請按返回");
    return false;
  }
  // B3 checksum 驗證：不符警告但盡量以 clamp 值繼續（原版行為 proven）
  let checksumWarn=false;
  if(Number.isFinite(d.checksum)){
    const copy={...d};delete copy.checksum;
    checksumWarn=saveChecksum(JSON.stringify(copy))!==(d.checksum>>>0);
  }
  // C19 死亡存檔（health<=0/lives<0）視為損壞，不直接復活成 1 血
  const deadSave=(Number.isFinite(d.health)&&d.health<=0)||
    (Number.isFinite(d.lives)&&d.lives<0);
  if((checksumWarn||deadSave)&&opts.confirmChecksum&&!opts.force){
    G.pendingLoad={slot};
    const msg=checksumWarn?
      "你的存檔檔案，嗯，『損壞』了。不過我還是讓你繼續玩……再按一次確認讀取":
      "存檔狀態異常（血量或生命不合理），再按一次確認讀取並修復";
    setMenuMessage(msg);if(G.screen==="game")showMessage(msg);
    uiSigCache="";return false;
  }
  if(opts.force)G.pendingLoad=null;
  const num=(v,a2,b2,def)=>Number.isFinite(v)?clamp(v,a2,b2):def;
  const arr=v=>Array.isArray(v)?v:[];
  const objArr=v=>arr(v).filter(x=>x&&typeof x==="object");
  // ---- 驗證/清洗（不觸碰 G/P）----
  const levelIndex=num(d.levelIndex,0,59,0)|0;
  const v={
    episode:Math.floor(levelIndex/10), // B09 episode 由 levelIndex 推導
    difficulty:num(d.difficulty,0,3,1)|0,levelIndex,
    health:(Number.isFinite(d.health)&&d.health<=0)?100:num(d.health,1,100,100),
    ammo:num(d.ammo,0,99,8)|0,
    score:num(d.score,0,9999999,0)|0,lives:num(d.lives,0,9,3)|0,
    bestWeapon:num(d.bestWeapon,1,3,1)|0,
    nextLifeAt:num(d.nextLifeAt,40000,9999999,40000),
    oldScore:num(d.oldScore,0,9999999,0),
    returnLevel:Number.isFinite(d.returnLevel)?clamp(d.returnLevel|0,0,59):null,
    keys:num(d.keys,0,3,0)|0,
    px:num(d.px,0.5,63.5,null),pz:num(d.pz,0.5,63.5,null),
    yaw:num(d.yaw,-Math.PI*4,Math.PI*4,0),
    pitch:num(d.pitch,-1.25,1.25,0),
    levelTime:num(d.levelTime,0,86400,0),
    rngState:Number.isFinite(d.rngState)?(d.rngState&0x7fffffff):null,
    stats:(d.stats&&typeof d.stats==="object")?d.stats:{},
    taken:arr(d.taken),doors:objArr(d.doors),pushwalls:objArr(d.pushwalls),
    tileDiffs:arr(d.tileDiffs),episodeTotals:(d.episodeTotals&&typeof d.episodeTotals==="object")?d.episodeTotals:null,
    drops:objArr(d.drops),projectiles:objArr(d.projectiles),
    enemies:objArr(d.enemies).filter(e=>ENEMY_TYPES[e.type]||BOSS_TYPES[e.type])
      .map(e=>({...e,x:num(e.x,0.5,63.5,32.5),z:num(e.z,0.5,63.5,32.5),
        hp:num(e.hp,-100,5000,1)})),
  };
  v.prevWeapon=clamp(num(d.prevWeapon,0,3,0)|0,0,v.bestWeapon); // C13
  v.crouchTouch=!!d.crouchTouch;v.exitSecret=!!d.exitSecret;
  v.jumpY=num(d.jumpY,0,1,0);v.vy=num(d.vy,-5,5,0);
  v.weapon=clamp(num(d.weapon,0,3,1)|0,0,v.bestWeapon);
  v.chosenWeapon=clamp(num(d.chosenWeapon,v.weapon,3,v.weapon)|0,0,v.bestWeapon);
  // ---- 套用 ----
  try{
    G.episode=v.episode;G.difficulty=v.difficulty;
    P.health=v.health;P.ammo=v.ammo;P.score=v.score;P.lives=v.lives;
    P.bestWeapon=v.bestWeapon;P.weapon=v.weapon;P.chosenWeapon=v.chosenWeapon;
    P.nextLifeAt=v.nextLifeAt;G.oldScore=v.oldScore;G.returnLevel=v.returnLevel;
    P.dead=false;G.demo=false;clearAttack(); // B08 讀檔不帶攻擊 pending
    G.inGame=true;MUSIC.manual=false; // C08/C36
    if(v.rngState!=null)rngState=v.rngState; // B63
    startLevel(levelIndex);
    P.keys=v.keys;P.yaw=v.yaw;P.pitch=v.pitch;G.levelTime=v.levelTime;
    // C13 還原補齊欄位並清殘留狀態（舊存檔缺欄位以預設相容）
    P.prevWeapon=v.prevWeapon;P.crouchTouch=v.crouchTouch;
    G.exitSecret=v.exitSecret;P.jumpY=v.jumpY;P.vy=v.vy;
    P.crouch=false;P.crouchT=0;P.eye=EYE_STAND;
    G.msgQueue=[];G.messageT=0;G.deathT=0;G.killer=null;clearInputs();
    const L=G.level;
    if(v.px!=null&&v.pz!=null){
      // B09 座標 clamp 且非牆格，否則回出生點
      if(isWallTile(L,Math.floor(v.px),Math.floor(v.pz))&&
         !L.pushwalls.some(pw=>(pw.ox??pw.x)===Math.floor(v.px)&&(pw.oy??pw.y)===Math.floor(v.pz))){
        P.x=L.spawn.x;P.z=L.spawn.z;
      }else{P.x=v.px;P.z=v.pz;}
    }
    // J7：totals 以重載關卡計算為準，只還原 count（防損壞存檔扭曲比率）
    for(const k of ["kills","treasure","secrets"])
      if(Number.isFinite(v.stats[k]))G.stats[k]=Math.max(0,v.stats[k]|0);
    // B4 tile 差異還原（電梯開關牆狀態等）
    for(const td of v.tileDiffs){
      if(Array.isArray(td)&&td.length>=2){
        const idx=td[0]|0;
        if(idx>=0&&idx<L.p0.length&&Number.isFinite(td[1]))L.p0[idx]=td[1]|0;
      }
    }
    if(v.episodeTotals){ // R12-4 集數累計還原（舊存檔缺 levels 以8個null補齊）
      resetEpisodeTotals();
      if(Number.isFinite(v.episodeTotals.time))
        G.episodeTotals.time=Math.max(0,v.episodeTotals.time);
      if(Array.isArray(v.episodeTotals.levels))
        G.episodeTotals.levels=v.episodeTotals.levels.slice(0,8).map(lv=>
          (lv&&typeof lv==="object")?{kill:clamp(lv.kill|0,0,100),
            treasure:clamp(lv.treasure|0,0,100),secret:clamp(lv.secret|0,0,100)}:null);
      while(G.episodeTotals.levels.length<8)G.episodeTotals.levels.push(null);
    }
    G.totalsAccumulated=false; // C20 明確重置，不靠 startLevel 副作用
    // B09 stats clamp 到 total（ratio 不超過100%）
    G.stats.kills=Math.min(G.stats.kills,Math.max(G.stats.killTotal,v.enemies.length));
    G.stats.treasure=Math.min(G.stats.treasure,G.stats.treasureTotal);
    G.stats.secrets=Math.min(G.stats.secrets,G.stats.secretTotal);
    v.taken.forEach((t,i)=>{if(L.statics[i])L.statics[i].taken=!!t;});
    for(const dd of v.doors){
      const door=L.doors.get(dd.x+","+dd.y);if(!door)continue;
      door.open=clamp(num(dd.open,0,1,0),0,1);
      door.state=["closed","opening","open","closing"].includes(dd.state)?dd.state:"closed";
      // C14 open/state 一致性（open=1+closed 永遠不關等矛盾修復）
      if(door.open>=1)door.state="open";
      else if(door.open<=0)door.state="closed";
      else if(door.state==="closed"||door.state==="open")door.state="opening";
      door.timer=num(dd.timer,0,300/70,door.state==="open"?300/70:0); // B08
    }
    v.pushwalls.forEach((pp,i)=>{
      const pw=L.pushwalls[i];if(!pw)return;
      pw.done=!!pp.done;pw.moving=!!pp.moving; // R12-35 再推中 done 與 moving 可同時成立
      pw.bx=num(pp.bx,0,63,pw.bx);pw.bz=num(pp.bz,0,63,pw.bz);
      pw.x=num(pp.x,0,63,pw.x)|0;pw.y=num(pp.y,0,63,pw.y)|0;
      pw.ox=num(pp.ox,0,63,pw.ox??pw.x)|0;pw.oy=num(pp.oy,0,63,pw.oy??pw.y)|0;
      pw.dist=num(pp.dist,0,2,pw.done?2:0);
      // C14 dir 只接受四主軸單位向量（[2,0] 雙速/[0,0] 原地 done 拒絕）
      pw.dir=(Array.isArray(pp.dir)&&pp.dir.length===2&&
        ((Math.abs(pp.dir[0])===1&&pp.dir[1]===0)||
         (pp.dir[0]===0&&Math.abs(pp.dir[1])===1)))?
        [pp.dir[0]|0,pp.dir[1]|0]:null;
      pw.maxDist=num(pp.maxDist,1,2,2);
      if(pw.moving&&!pw.dir)pw.moving=false;
    });
    // B06 掉落物/投射物還原（Boss 金鑰匙不消失）
    // C14 pickup 白名單清洗（weapon:99 崩潰/任意 score 等竄改拒絕）
    const cleanPickup=pk=>{
      if(!pk||typeof pk!=="object")return null;
      if(!["ammo","health","treasure","key","weapon","life"].includes(pk.kind))
        return null;
      return {kind:pk.kind,amount:num(pk.amount,0,99,0)|0,
        score:num(pk.score,0,5000,0)|0,weapon:num(pk.weapon,0,3,0)|0,
        ammo:num(pk.ammo,0,99,0)|0,
        keyBit:(pk.keyBit===1||pk.keyBit===2)?pk.keyBit:1};
    };
    L.drops=v.drops.map(dr=>({x:num(dr.x,0.5,63.5,32.5),
        z:num(dr.z,0.5,63.5,32.5),sprite:num(dr.sprite,0,435,28)|0,
        pickup:cleanPickup(dr.pickup),taken:false}))
      .filter(dr=>dr.pickup);
    // C14 投射物方向正規化、零向量丟棄（smoke 除外）、壽命上限
    L.projectiles=v.projectiles
      .filter(pr=>["syringe","fireball","rocket","smoke"].includes(pr.kind))
      .map(pr=>{
        let dx=num(pr.dx,-1,1,0),dz=num(pr.dz,-1,1,0);
        const len=Math.hypot(dx,dz);
        if(pr.kind!=="smoke"&&len<1e-6)return null;
        if(len>0){dx/=len;dz/=len;}
        return {x:num(pr.x,0,64,32),z:num(pr.z,0,64,32),y:num(pr.y,0,1,0.5),
          dx,dz,speed:num(pr.speed,0,20,0),kind:pr.kind,
          ox:num(pr.ox,0,64,pr.x),oz:num(pr.oz,0,64,pr.z),
          sprite:num(pr.sprite,0,435,317)|0,animT:num(pr.animT,0,10,0),
          life:num(pr.life,0,10,pr.kind==="smoke"?0.45:10)};
      }).filter(Boolean);
    if(v.enemies.length){
      L.enemies=v.enemies.map(e=>{
        const en=makeEnemy(e.type,e.x,e.z,0,e.mode==="patrol"?"patrol":"stand");
        en.hp=e.hp;en.alert=!!e.alert;
        en.dir8=num(e.dir8,0,8,en.dir8)|0;
        en.tx=clamp(num(e.tx,0,63,Math.floor(e.x))|0,0,63);
        en.ty=clamp(num(e.ty,0,63,Math.floor(e.z))|0,0,63);
        en.facing=num(e.facing,-Math.PI*4,Math.PI*4,en.facing);
        en.homeDir=num(e.homeDir,-Math.PI*4,Math.PI*4,en.homeDir);
        en.homeDir8=num(e.homeDir8,0,7,en.homeDir8)|0;
        en.ambush=!!e.ambush;en.stateT=num(e.stateT,0,100,0);
        en.animT=num(e.animT,0,1000,0);en.shootFired=num(e.shootFired,0,99,0)|0;
        en.painVariant=num(e.painVariant,0,1,0)|0;
        en.temp1=num(e.temp1,0,1000,0);en.reacting=!!e.reacting;
        en.dodge=!!e.dodge;en.atCenter=!!e.atCenter;en.morphed=!!e.morphed;en.firstAttack=!!e.firstAttack;
        if(e.type==="ghost"&&Number.isFinite(e.ghostBase)){ // B07 四色還原
          const base=clamp(e.ghostBase|0,288,294);
          en.def=Object.assign({},en.def,{stand:base,walk:[base,base+1],
            shootFrames:[base],deathFrames:[base],speed:1.602,patrolSpeed:1.602}); // R12-28 讀檔亦維持幽靈速度
        }
        if(e.isPhase2&&en.def.phase2){ // B07 二階段還原不重複變身
          en.def=Object.assign({},en.def,en.def.phase2,{speed:2.734,phase2:null});
          en.morphed=true;
        }
        if(e.waitDoor&&typeof e.waitDoor==="object")
          en.waitDoor=L.doors.get(e.waitDoor.x+","+e.waitDoor.y)||null;
        const states=["stand","patrol","chase","pain","shoot","bite","die","dead"];
        en.state=states.includes(e.state)?e.state:(en.alert?"chase":"stand");
        if(e.hp<=0){en.state="dead";en.dead=true;}
        return en;
      });
    }
    buildLevelGeometry();
    G.areaVersion=(G.areaVersion||0)+1;
    if(checksumWarn||deadSave){ // C16 原文對照（exe 0x3afd8）
      G.message=checksumWarn?
        "你的存檔檔案，嗯，『損壞』了。不過我還是讓你繼續玩……":
        "存檔狀態異常，已修復後繼續";
      G.messageT=3;G.msgQueue=[];}
    return true;
  }catch(e){
    setMenuMessage("讀取失敗：存檔已損壞，請按返回");
    return false;
  }
}
const slotLabelCache=[]; // C15 每槽以 raw 字串快取標籤，避免每幀 parse+checksum
function saveSlotsInfo(){ // B1 10 槽 / B2 顯示自訂名稱
  const out=[];
  for(let i=0;i<10;i++){
    let raw=null;
    try{raw=localStorage.getItem("wolf3d_save_"+i);}catch(e){}
    const hit=slotLabelCache[i];
    if(hit&&hit.raw===raw){out.push(hit.label);continue;}
    let label="（空）";
    try{const d=JSON.parse(raw);
      if(d&&Number.isFinite(d.episode)&&Number.isFinite(d.levelIndex)){
        let warn="";
        if(Number.isFinite(d.checksum)){
          const copy={...d};delete copy.checksum;
          if(saveChecksum(JSON.stringify(copy))!==(d.checksum>>>0))warn="⚠";
        }
        const nm=(typeof d.name==="string"&&d.name)?d.name+"　":"";
        label=warn+nm+"第"+(clamp(d.episode,0,5)+1)+"集 第"+
          ((clamp(d.levelIndex,0,59)%10)+1)+"層 分數"+
          (Number.isFinite(d.score)?d.score:0);
      }
    }catch(e){}
    slotLabelCache[i]={raw,label};
    out.push(label);
  }
  return out;
}
// ---------- 輸入（CS 操作）----------
const KEYS={};
let mouseFire=false,pointerLocked=false;
// round12 按鍵設定（操作層，使用者規格）：動作->鍵盤 code 或 Mouse0/1/2。
// 預設 CS 配置；衝突交換；localStorage wolf3d_settings.keybinds 保存。
const KEY_ACTIONS=[
 ["forward","前進","KeyW"],["back","後退","KeyS"],
 ["strafeLeft","左移","KeyA"],["strafeRight","右移","KeyD"],
 ["turnLeft","左轉","ArrowLeft"],["turnRight","右轉","ArrowRight"],
 ["fire","射擊","Mouse0"],["use","開門／使用","KeyE"],
 ["jump","跳躍","Space"],["crouch","蹲下","ControlLeft"],
 ["run","加速","ShiftLeft"],
 ["weapon1","武器1 刀","Digit1"],["weapon2","武器2 手槍","Digit2"],
 ["weapon3","武器3 機槍","Digit3"],["weapon4","武器4 鏈炮","Digit4"],
 ["prevWeapon","上一把武器","KeyQ"],["minimap","小地圖","KeyM"],
 ["pause","暫停","Escape"]];
const KEY_DEFAULTS=Object.fromEntries(KEY_ACTIONS.map(a=>[a[0],a[2]]));
const KEY_LABELS={Space:"空白鍵",Escape:"Esc",ControlLeft:"Ctrl",ControlRight:"右Ctrl",
 ShiftLeft:"Shift",ShiftRight:"右Shift",AltLeft:"Alt",AltRight:"右Alt",
 ArrowUp:"↑",ArrowDown:"↓",ArrowLeft:"←",ArrowRight:"→",Enter:"Enter",
 Tab:"Tab",Backspace:"Backspace",CapsLock:"CapsLock",
 Mouse0:"滑鼠左鍵",Mouse1:"滑鼠中鍵",Mouse2:"滑鼠右鍵",
 Comma:",",Period:".",Slash:"/",Semicolon:";",Quote:"'",
 BracketLeft:"[",BracketRight:"]",Backslash:"\\",Minus:"-",Equal:"=",
 Backquote:"`"};
function keyLabel(code){
  if(!code)return"未設定";
  if(KEY_LABELS[code])return KEY_LABELS[code];
  if(code.startsWith("Key"))return code.slice(3);
  if(code.startsWith("Digit"))return code.slice(5);
  if(code.startsWith("Numpad"))return"數字鍵盤"+code.slice(6);
  return code;
}
let KEYBINDS={...KEY_DEFAULTS};
const HELD_CODES=new Set(),HELD_MOUSE=new Set();
function actionDown(id){
  const c=KEYBINDS[id];if(!c)return false;
  if(c.startsWith("Mouse"))return HELD_MOUSE.has(+c.slice(5));
  // Ctrl/Shift 左右鍵互通（CS 手感）
  if(c==="ControlLeft"||c==="ControlRight")
    return HELD_CODES.has("ControlLeft")||HELD_CODES.has("ControlRight");
  if(c==="ShiftLeft"||c==="ShiftRight")
    return HELD_CODES.has("ShiftLeft")||HELD_CODES.has("ShiftRight");
  return HELD_CODES.has(c);
}
function bindKey(action,code){ // 衝突交換，回傳被交換的動作名或 null
  let swapped=null;
  for(const [id] of KEY_ACTIONS)
    if(id!==action&&KEYBINDS[id]===code){
      KEYBINDS[id]=KEYBINDS[action];swapped=id;}
  KEYBINDS[action]=code;saveSettings();uiSigCache="";
  return swapped;
}
function resetKeybinds(){KEYBINDS={...KEY_DEFAULTS};saveSettings();uiSigCache="";}
function validKeybinds(d){
  const out={...KEY_DEFAULTS};
  if(d&&typeof d==="object")for(const [id] of KEY_ACTIONS)
    if(typeof d[id]==="string"&&/^(Key[A-Z]|Digit[0-9]|Numpad[0-9A-Za-z]+|Mouse[0-2]|Space|Escape|Enter|Tab|Backspace|CapsLock|Control(Left|Right)|Shift(Left|Right)|Alt(Left|Right)|Arrow(Up|Down|Left|Right)|F[0-9]{1,2}|Comma|Period|Slash|Semicolon|Quote|Bracket(Left|Right)|Backslash|Minus|Equal|Backquote)$/.test(d[id]))
      out[id]=d[id];
  return out;
}
// CS式切武器（round11 使用者規格）：1-4直接切、Q切上一把、滾輪循環、
// 手機武器鈕循環。未取得武器不可切（原版持有規則 bestWeapon proven）。
// 與原版差異揭露：原版 CheckWeaponChange ammo==0 連切刀也擋（proven
// 0x149bd），CS操作層改為已取得武器皆可切（含無彈藥切刀）。
function switchWeapon(w){
  if(inTransition())return false; // C25 過場不可換武器（數字/Q/滾輪/觸控皆經此）
  if(w<0||w>3||w>P.bestWeapon||w===P.weapon)return false;
  P.prevWeapon=P.weapon;P.weapon=w;P.chosenWeapon=w;
  clearAttack();sfx("weaponSwitch");uiSigCache="";return true;
}
function cycleWeapon(dir){
  let w=P.weapon;
  for(let i=0;i<4;i++){
    w=(w+dir+4)%4;
    if(w<=P.bestWeapon)return switchWeapon(w);
  }
  return false;
}
function switchPrevWeapon(){ // Q：切回上一把（CS lastinv）
  if(P.prevWeapon==null||P.prevWeapon===P.weapon)return cycleWeapon(-1);
  return switchWeapon(P.prevWeapon);
}
function saveSettings(){
  try{localStorage.setItem("wolf3d_settings",JSON.stringify(
    {soundOn:G.soundOn,musicOn:G.musicOn,viewScale:G.viewScale,
     sensitivity:G.sensitivity,mouseSensitivity:G.mouseSensitivity,
     touchSensitivity:G.touchSensitivity,pitchRatio:G.pitchRatio,
     invertY:G.invertY,leftHand:G.leftHand,btnScale:G.btnScale,
     btnAlpha:G.btnAlpha,musicVol:G.musicVol,sfxVol:G.sfxVol,minimap:G.minimap,
     keybinds:KEYBINDS,quickSlot:G.quickSlot||0}));}catch(e){} // C03
}
function loadSettings(){
  try{const d=JSON.parse(localStorage.getItem("wolf3d_settings"));
    if(!d)return;
    if(typeof d.soundOn==="boolean")G.soundOn=d.soundOn;
    if(typeof d.musicOn==="boolean")G.musicOn=d.musicOn;
    if(Number.isFinite(d.viewScale))G.viewScale=clamp(d.viewScale,0.9,1.15);
    if(Number.isFinite(d.sensitivity))G.sensitivity=clamp(d.sensitivity,0.4,2.5);
    G.mouseSensitivity=clamp(Number.isFinite(d.mouseSensitivity)?
      d.mouseSensitivity:G.sensitivity,0.4,2.5); // A8
    G.touchSensitivity=clamp(Number.isFinite(d.touchSensitivity)?
      d.touchSensitivity:G.sensitivity,0.4,2.5);
    if(Number.isFinite(d.pitchRatio))G.pitchRatio=clamp(d.pitchRatio,0.3,1.5);
    if(typeof d.invertY==="boolean")G.invertY=d.invertY;
    if(typeof d.leftHand==="boolean")G.leftHand=d.leftHand;
    if(Number.isFinite(d.btnScale))G.btnScale=clamp(d.btnScale,0.8,1.3);
    if(Number.isFinite(d.btnAlpha))G.btnAlpha=clamp(d.btnAlpha,0.4,1);
    if(Number.isFinite(d.musicVol))G.musicVol=clamp(d.musicVol,0,1.5);
    if(Number.isFinite(d.sfxVol))G.sfxVol=clamp(d.sfxVol,0,1.5);
    if(typeof d.minimap==="boolean")G.minimap=d.minimap; // round16
    if(Number.isFinite(d.quickSlot))G.quickSlot=clamp(d.quickSlot|0,0,9); // C03
    KEYBINDS=validKeybinds(d.keybinds); // round12 改鍵重開保留
  }catch(e){}
}
// C06 原版離開嘲諷文句（exe 0x23ee0 起，稽核已證實 2 組，逐組對照翻譯）
const QUIT_MSGS=[
  ["按 N 繼續大開殺戒。","按 Y 當膽小鬼。"],
  ["英雄按 N。","懦夫按 Y。"],
];
function doQuit(){G.confirmQuit=null;G.inGame=false;G.screen="title";
  G.titleT=0;uiSigCache="";}
function doEndGame(){G.confirmEnd=false;G.inGame=false;G.screen="title";
  G.titleT=0;uiSigCache="";}
// C02/C03 F1-F10（Help chunk138 proven：F1說明 F2存檔 F3讀檔 F4音效
// F5畫面 F6操作 F7結束遊戲 F8快速存檔 F9快速讀檔 F10離開）
function handleFunctionKey(code){
  const m=/^F([0-9]{1,2})$/.exec(code);if(!m)return false;
  const n=+m[1];if(n<1||n>10)return false;
  if(G.demo){exitDemo();return true;} // Demo 任意鍵退出，不繞過守衛
  const scr=G.screen;
  if(["intermission","episodeEnd","gameOver","scoreName","boot"].includes(scr))
    return true;
  if(inTransition()&&[2,3,7,8,9].includes(n)){
    showMessage("目前狀態無法使用此功能");return true;}
  if(scr==="game"&&n!==8&&n!==9){ // 開選單先解鎖滑鼠，避免解鎖誤觸暫停
    G.suppressLockPause=true;
    document.exitPointerLock&&document.exitPointerLock();}
  const sub=["save","load","sound","control","view","help","scores","jukebox"];
  const ret=(scr==="game"||scr==="pause")?"pause":
    (sub.includes(scr)&&G.menuReturn==="pause"?"pause":"menu");
  if(n===1){G.menuReturn=ret;G.screen="help";}
  else if(n===2){
    if(canSaveNow()){G.menuReturn=ret;G.screen="save";G.menuIndex=G.quickSlot||0;}
    else if(scr==="game")showMessage("目前狀態無法儲存");
    else setMenuMessage("尚未開始遊戲或目前狀態無法儲存");
  }
  else if(n===3){G.menuReturn=ret;G.screen="load";G.menuIndex=G.quickSlot||0;}
  else if(n===4){G.menuReturn=ret;G.screen="sound";G.menuIndex=0;}
  else if(n===5){G.menuReturn=ret;G.screen="view";}
  else if(n===6){G.menuReturn=ret;G.screen="control";G.menuIndex=0;}
  else if(n===7){
    if(G.inGame&&G.level){G.screen="pause";G.menuIndex=7;G.confirmEnd=true;
      G.confirmAt=G.time;clearInputs();
      setMenuMessage("確定要結束目前的遊戲嗎？（Y 或 N）");}
    else setMenuMessage("尚未開始遊戲");
  }
  else if(n===8){ // C03 快速存檔不切畫面
    const slot=G.quickSlot||0;
    if((scr==="game"||scr==="pause")&&canSaveNow()){
      let nm="快速存檔";
      try{const d=JSON.parse(localStorage.getItem("wolf3d_save_"+slot));
        if(d&&d.name)nm=d.name;}catch(e){}
      if(saveGame(slot,nm)){
        if(scr==="game")showMessage("快速儲存完成");
        else setMenuMessage("快速儲存完成（存檔 "+(slot+1)+"）");
      }
    }else if(scr==="game")showMessage("目前狀態無法快速儲存");
    else setMenuMessage("目前狀態無法快速儲存");
  }
  else if(n===9){ // C03 快速讀檔
    const slot=G.quickSlot||0;let raw=null;
    try{raw=localStorage.getItem("wolf3d_save_"+slot);}catch(e){}
    if(!raw){if(scr==="game")showMessage("快速存檔為空");
      else setMenuMessage("快速存檔為空");}
    else loadGame(slot,{confirmChecksum:true,
      force:!!(G.pendingLoad&&G.pendingLoad.slot===slot)});
  }
  else if(n===10){
    if(scr!=="menu"){G.screen="menu";G.menuIndex=9;}
    if(!G.confirmQuit){G.confirmQuit=
      QUIT_MSGS[Math.floor(Math.random()*QUIT_MSGS.length)];G.confirmAt=G.time;}
  }
  uiSigCache="";return true;
}
function menuActivate(){
  const scr=G.screen;
  ensureAudio();
  if(G.textEntry){confirmTextEntry();return;}
  if(scr==="jukebox"){ // E2 點唱：manual 播放不被畫面邏輯切回
    if(!G.musicOn){setMenuMessage("背景音樂已關閉，請先開啟");return;} // C34
    const idx=JUKEBOX[G.menuIndex][1];
    MUSIC.manual=true;startMusic(idx);MUSIC.manual=true;
    sfx("menuSelect");return;
  }
  if(scr==="title"){G.screen="menu";G.menuIndex=0;sfx("menuSelect");return;}
  if(scr==="intermission"){nextLevel();return;} // C01 繼續鈕/Enter 生效
  if(scr==="episodeEnd"||scr==="gameOver"){G.screen="menu";G.menuIndex=0;return;}
  if(scr==="menu"){
    const id=MAIN_MENU[G.menuIndex].id;sfx("menuSelect");
    if(id==="new"){ // C07 覆蓋進行中遊戲先確認（exe 0x3b5bd 文句）
      if(G.inGame&&!G.confirmNew){G.confirmNew=true;G.confirmAt=G.time;
        setMenuMessage("你正在遊戲中，繼續將抹除舊遊戲。確定嗎？再按一次新遊戲確認");
        return;}
      G.confirmNew=false;G.screen="episode";G.menuIndex=G.episode||0;}
    else if(id==="load"){G.menuReturn="menu";G.screen="load";G.menuIndex=0;}
    else if(id==="save"){ // C08 結束/死亡/結算後不可存
      if(canSaveNow()){G.menuReturn="menu";G.screen="save";G.menuIndex=0;}
      else setMenuMessage(!G.inGame?"尚未開始遊戲，無法儲存":
        (G.levelSettled?"本關已結算，無法儲存":"目前狀態無法儲存"));
    }
    else if(id==="sound"){G.menuReturn="menu";G.screen="sound";G.menuIndex=0;}
    else if(id==="control"){G.menuReturn="menu";G.screen="control";G.menuIndex=0;}
    else if(id==="view"){G.menuReturn="menu";G.screen="view";}
    else if(id==="scores"){G.menuReturn="menu";G.screen="scores";}
    else if(id==="help"){G.menuReturn="menu";G.screen="help";} // D5
    else if(id==="quit"){ // C06 離開確認（再按一次或 Y 確認）
      if(G.confirmQuit)doQuit();
      else{G.confirmQuit=QUIT_MSGS[Math.floor(Math.random()*QUIT_MSGS.length)];
        G.confirmAt=G.time;uiSigCache="";}}
    else if(id==="cheat"){G.cheatReturn="menu";G.cheatMode="main";
      G.screen="cheat";G.menuIndex=0;} // round21 密技子選單
    else if(id==="demo")startDemo(G.demoCounter||0,true); // C29 回 attract 輪播
    return;
  }
  if(scr==="episode"){G.episode=G.menuIndex;G.screen="difficulty";
    G.menuIndex=G.difficulty;sfx("menuSelect");return;}
  if(scr==="difficulty"){sfx("menuSelect");
    newGame(G.episode,G.menuIndex);return;}
  if(scr==="save"){
    let existing=null;
    try{existing=localStorage.getItem("wolf3d_save_"+G.menuIndex);}catch(e){}
    if(existing&&G.confirmSave!==G.menuIndex){
      G.confirmSave=G.menuIndex;G.confirmAt=G.time; // D11
      setMenuMessage("存檔 "+(G.menuIndex+1)+" 已有進度，再按一次覆寫");return;}
    G.confirmSave=null;
    // B2 存檔名稱輸入（預填舊名稱或預設，上限31字 proven）
    let oldName="";
    try{const d=JSON.parse(existing);if(d&&typeof d.name==="string")oldName=d.name;}catch(e){}
    G.textEntry={kind:"save",slot:G.menuIndex,
      text:oldName||("存檔 "+(G.menuIndex+1))};
    uiSigCache="";
    return;
  }
  if(scr==="load"){
    // 先分空存檔與損壞/不可用，訊息在選單畫面顯示（舊版 showMessage 只在遊戲畫面）
    let raw=null;
    try{raw=localStorage.getItem("wolf3d_save_"+G.menuIndex);}catch(e){}
    if(!raw){
      setMenuMessage(storageAvailable()?"此存檔為空，請選其他存檔或按返回"
        :"瀏覽器不允許存檔，請按返回");
      return;
    }
    if(loadGame(G.menuIndex,{confirmChecksum:true, // C16 損壞先確認
      force:!!(G.pendingLoad&&G.pendingLoad.slot===G.menuIndex)}))return;
    return;
  }
  if(scr==="pause"){
    const ids=["resume","save","load","sound","music","control","cheat","menu","end"];
    const id=ids[G.menuIndex];sfx("menuSelect");
    if(id!=="end")G.confirmEnd=false; // D11 切換項目清確認
    if(id==="resume"){clearInputs();G.screen="game";} // D3 恢復不暴衝
    else if(id==="save"){ // D4 死亡/結算禁用
      if(P.dead||G.levelSettled||G.bossDeathT>0||G.bjVictory)
        setMenuMessage("目前狀態無法儲存");
      else{G.menuReturn="pause";G.screen="save";G.menuIndex=0;}}
    else if(id==="load"){G.menuReturn="pause";G.screen="load";G.menuIndex=0;}
    else if(id==="sound"){G.soundOn=!G.soundOn;saveSettings();
      if(!G.soundOn)stopAllSfx();} // C33 關閉停已播聲音
    else if(id==="music"){G.musicOn=!G.musicOn;saveSettings();
      if(!G.musicOn)stopMusic();else updateMusic();}
    else if(id==="control"){G.menuReturn="pause";G.screen="control";G.menuIndex=0;} // A7
    else if(id==="cheat"){G.cheatReturn="pause";G.cheatMode="main";
      G.screen="cheat";G.menuIndex=0;} // round21 密技子選單
    else if(id==="menu"){clearConfirms();G.screen="menu";G.menuIndex=0;}
    else if(id==="end"){ // C06 原版文句（exe 0x3b4ff）Y/N，再按一次亦可
      if(G.confirmEnd)doEndGame();
      else{G.confirmEnd=true;G.confirmAt=G.time;
        setMenuMessage("確定要結束目前的遊戲嗎？（Y 或 N）");}}
    return;
  }
  if(scr==="cheat"){const it=cheatItems()[G.menuIndex];
    if(it){sfx("menuSelect");applyCheat(it.id);}return;}
  if(scr==="keybind"){
    if(G.menuIndex>=KEY_ACTIONS.length){resetKeybinds();
      setMenuMessage("已回復 CS 預設按鍵");}
    else G.bindingAction=KEY_ACTIONS[G.menuIndex][0];
    sfx("menuSelect");uiSigCache="";return;}
  if(scr==="controls"){menuBack();return;}
  if(["sound","control","view","help","scores"].includes(scr)){
    if(scr==="sound"){
      if(G.menuIndex===2){G.screen="jukebox";G.menuIndex=0;sfx("menuSelect");return;}
      if(G.menuIndex===1){G.musicOn=!G.musicOn;
        if(!G.musicOn)stopMusic();else updateMusic();}
      else{G.soundOn=!G.soundOn; // C33 關閉停聲且不播確認音，開啟才播
        if(!G.soundOn)stopAllSfx();}
      saveSettings();
      if(G.soundOn||G.menuIndex===1)sfx("menuSelect");
    }
    else if(scr==="control"){ // C10 Enter 只切開關列，不關閉畫面
      const a=CONTROL_ACTIONS[G.menuIndex];
      if(a==="invertY"||a==="leftHand")adjustSetting(a,G[a]?-1:1);
    }
    else if(scr==="view"){ // B49
      const seq=[0.9,1,1.125,1.15];
      const i=seq.findIndex(v=>Math.abs(v-G.viewScale)<0.01);
      G.viewScale=seq[(i+1)%seq.length];saveSettings();}
    else menuBack(); // control/help/scores 回來源（pause/menu）
    return;
  }
}
function menuBack(){
  const scr=G.screen;
  if(G.textEntry){cancelTextEntry();return;}
  if(scr==="jukebox"){ // 回音效頁，恢復畫面音樂邏輯
    MUSIC.manual=false;G.screen="sound";G.menuIndex=2;updateMusic();return;}
  sfx("menuMove");
  clearConfirms(); // D11 離開畫面清二次確認
  if(G.demo&&(scr==="game"||scr==="pause")){exitDemo();return;}
  if(scr==="game"){
    if(P.dead||G.bossDeathT>0||G.bjVictory)return; // D4 過場不暫停
    G.screen="pause";G.menuIndex=0;G.suppressLockPause=true;G.pauseDirty=true;
    clearInputs(); // D3 進暫停清輸入
    document.exitPointerLock&&document.exitPointerLock();return;}
  if(scr==="cheat"){
    if(G.cheatMode!=="main"){G.cheatMode="main";G.menuIndex=0;
      uiSigCache="";return;}
    G.screen=G.cheatReturn||"menu";
    G.menuIndex=G.screen==="pause"?6:9;return;}
  if(scr==="pause"){clearInputs();G.screen="game";return;} // D3
  if(scr==="menu"){G.screen="title";return;}
  if(scr==="difficulty"){G.screen="episode";G.menuIndex=G.episode||0;return;}
  if(scr==="episode"){G.screen="menu";G.menuIndex=0;return;}
  if(scr==="save"||scr==="load"){
    G.screen=G.menuReturn||"menu";
    G.menuIndex=G.screen==="pause"?(scr==="save"?1:2):(scr==="save"?4:3);
    return;
  }
  if(scr==="keybind"||scr==="controls"){
    G.bindingAction=null;G.screen="control";uiSigCache="";return;}
  if(scr==="sound"||scr==="control"||scr==="view"||
     scr==="help"||scr==="scores"){
    G.screen=G.menuReturn||"menu";
    G.menuIndex=G.screen==="pause"?(scr==="control"?5:3):
      {sound:1,control:2,view:5,scores:6,help:7}[scr]||0;
    return;
  }
  if(scr==="episodeEnd"||scr==="gameOver"){
    G.screen="menu";G.menuIndex=0;return;
  }
  if(scr==="intermission")return; // C01 Esc 不動作，與畫面「繼續」一致
}
function clearConfirms(){G.confirmSave=null;G.confirmEnd=false;G.confirmAt=0;
  G.confirmQuit=null;G.confirmNew=false;G.pendingLoad=null;} // D11/C06/C07/C16
function menuMove(d){
  const counts={menu:MAIN_MENU.length,episode:6,difficulty:4,pause:9,save:10,load:10,sound:3,jukebox:18,control:CONTROL_ACTIONS.length,keybind:KEY_ACTIONS.length+1,cheat:cheatItems().length}; // C10/round21
  const n=counts[G.screen];if(!n)return;
  clearConfirms(); // D11 切換選項即失效
  G.menuIndex=(G.menuIndex+d+n)%n;sfx("menuMove");
}
function startDemo(index,attract){
  // A1-A6 proven：四支原版 demo（VGAGRAPH chunk139-142）錄製輸入播放
  const demos=(S.demos||[]).filter(Boolean);
  if(!demos.length){setMenuMessage("示範資料缺失");return false;}
  const idx=((index!=null?index:(G.demoCounter||0))%4+4)%4;
  const demo=demos[idx]||demos[0];
  if(!G.demo){ // C28 快照完整世界（輪播下一支時不覆寫原快照）
    const hasLevel=!!G.inGame&&!!G.level; // C08 以 inGame 判斷
    const L=hasLevel?G.level:null;
    G.demoSnapshot={difficulty:G.difficulty,health:P.health,ammo:P.ammo,
      weapon:P.weapon,bestWeapon:P.bestWeapon,chosenWeapon:P.chosenWeapon,
      prevWeapon:P.prevWeapon,crouchTouch:P.crouchTouch,jumpY:P.jumpY,vy:P.vy,
      score:P.score,lives:P.lives,nextLifeAt:P.nextLifeAt,
      keys:P.keys,episode:G.episode,levelIndex:G.levelIndex,oldScore:G.oldScore,
      hasLevel,px:P.x,pz:P.z,yaw:P.yaw,pitch:P.pitch,
      levelTime:G.levelTime,stats:{...G.stats},levelSettled:G.levelSettled,
      exitSecret:!!G.exitSecret,returnLevel:G.returnLevel??null, // C30
      episodeTotals:G.episodeTotals?{...G.episodeTotals}:null,
      totalsAccumulated:!!G.totalsAccumulated,rngState,
      world:L?{p0:L.p0.slice(),p1:L.p1.slice(),
        taken:L.statics.map(s2=>s2.taken?1:0),
        doors:[...L.doors.values()].map(d=>({...d})),
        pushwalls:L.pushwalls.map(pw=>({...pw,dir:pw.dir?[...pw.dir]:null})),
        enemies:L.enemies.map(e=>({...e,
          waitDoor:e.waitDoor?{x:e.waitDoor.x,y:e.waitDoor.y}:null})),
        drops:JSON.parse(JSON.stringify(L.drops||[])),
        projectiles:JSON.parse(JSON.stringify(L.projectiles||[])),
        effects:JSON.parse(JSON.stringify(L.effects||[]))}:null};
    // C30 Demo 期間隔離主遊戲狀態
    G.inGame=false;G.exitSecret=false;G.returnLevel=null;G.oldScore=0;
    resetEpisodeTotals();MUSIC.manual=false; // C36
  }
  G.demo=true;G.demoAttract=!!attract;G.demoIndex=idx;G.demoData=demo;
  G.demoCounter=(idx+1)%4; // A6 attract 輪播 0->1->2->3
  G.difficulty=3; // A2 PlayDemo 固定 difficulty=3 proven
  G.episode=Math.floor(demo.level/10);
  G.levelSettled=false;clearAttack();clearInputs();
  // 初始狀態：attract 流程先 NewGame（file 0x86e5 call 0x7493 靜態查證），
  // PlayDemo 未改 gamestate，故手槍/8發/100血/3命（proven 預設）
  P.health=100;P.ammo=8;P.weapon=1;P.bestWeapon=1;P.chosenWeapon=1;P.prevWeapon=0;P.crouch=false;P.crouchT=0;P.crouchTouch=false;P.eye=EYE_STAND;
  P.lives=3;P.nextLifeAt=40000;
  P.score=0;P.keys=0;P.dead=false;P.pitch=0;P.jumpY=0;P.vy=0;P.eye=0.55;
  rngState=0x1234567; // A8 原版 RNG 起始 index unresolved；固定種子使重播可重現（derived）
  loadLevel(demo.level,false); // A2 絕對關卡 [37,43,56,31]
  G.screen="game";G.demoT=0;G.demoTic=0;G.demoPrevButtons=0;G.angleFrac=0;
  G.getPsychedT=0;G.bossDeathT=0;G.bjVictory=null;
  return true;
}
function restoreDemoSnapshot(screen){
  const s=G.demoSnapshot;
  G.demo=false;G.demoData=null;G.screen=screen;G.menuIndex=0;
  G.titleT=0;clearInputs();clearAttack();
  if(s){
    G.difficulty=s.difficulty;G.episode=s.episode;G.oldScore=s.oldScore;
    G.exitSecret=!!s.exitSecret;G.returnLevel=s.returnLevel??null; // C30
    if(s.episodeTotals)G.episodeTotals={...s.episodeTotals};
    G.totalsAccumulated=!!s.totalsAccumulated; // C20/C28
    G.inGame=!!s.hasLevel; // C08
    if(s.hasLevel){loadLevel(s.levelIndex,false);
      const L=G.level,w=s.world;
      if(w){ // C28 還原整個關卡世界，不重置敵人/道具/門
        L.p0=w.p0.slice();L.p1=w.p1.slice();
        w.taken.forEach((t,i)=>{if(L.statics[i])L.statics[i].taken=!!t;});
        for(const dd of w.doors){
          const door=L.doors.get(dd.x+","+dd.y);if(door)Object.assign(door,dd);}
        w.pushwalls.forEach((pp,i)=>{
          if(L.pushwalls[i])Object.assign(L.pushwalls[i],pp);});
        L.enemies=w.enemies.map(e=>{const en={...e};
          en.waitDoor=e.waitDoor?
            (L.doors.get(e.waitDoor.x+","+e.waitDoor.y)||null):null;return en;});
        L.drops=w.drops;L.projectiles=w.projectiles;L.effects=w.effects;
        buildLevelGeometry();G.areaVersion=(G.areaVersion||0)+1;
      }
      P.x=s.px;P.z=s.pz;P.yaw=s.yaw;P.pitch=s.pitch;
      G.levelTime=s.levelTime;G.stats={...s.stats};
      G.levelSettled=s.levelSettled;
    }else{G.level=null;G.levelIndex=s.levelIndex;}
    P.health=s.health;P.ammo=s.ammo;P.weapon=s.weapon;
    P.bestWeapon=s.bestWeapon;P.chosenWeapon=s.chosenWeapon;
    P.prevWeapon=s.prevWeapon??0;P.crouchTouch=!!s.crouchTouch;
    P.jumpY=s.jumpY||0;P.vy=s.vy||0;
    P.score=s.score;P.lives=s.lives;P.nextLifeAt=s.nextLifeAt;
    P.keys=s.keys;P.dead=false;P.eye=0.55;
    G.killer=null;G.deathT=0;G.msgQueue=[];G.messageT=0;
    if(s.rngState!=null)rngState=s.rngState;
  }
  G.demoSnapshot=null;
}
function exitDemo(){G.demoEndReason="user";restoreDemoSnapshot("menu");} // 使用者中斷回選單
function finishDemo(reason){ // A6/A7 自然結束/死亡/過關回 attract 或選單
  G.demoEndReason=reason||"end";
  restoreDemoSnapshot(G.demoAttract?"title":"menu");
}
window.addEventListener("keydown",e=>{
  const k=e.key.toLowerCase();
  ensureAudio();
  if(G.bindingAction){ // round12 改鍵擷取（Esc 取消，其餘綁定）
    e.preventDefault();
    if(e.code!=="Escape"){
      const act=G.bindingAction;
      const swapped=bindKey(act,e.code);
      const zh=KEY_ACTIONS.find(a=>a[0]===act)[1];
      setMenuMessage(swapped?
        zh+" 已改為 "+keyLabel(e.code)+"，與「"+
          KEY_ACTIONS.find(a=>a[0]===swapped)[1]+"」交換":
        zh+" 已改為 "+keyLabel(e.code));
    }
    G.bindingAction=null;uiSigCache="";return;
  }
  HELD_CODES.add(e.code);
  if(G.textEntry){ // B2/B10 名稱輸入：上限31字
    if(e.isComposing||G.composing||k==="process")return; // C18 IME 組字不誤確認
    if(k==="backspace"){
      G.textEntry.text=Array.from(G.textEntry.text).slice(0,-1).join("");
      e.preventDefault();}
    else if(k==="enter")confirmTextEntry();
    else if(k==="escape")cancelTextEntry();
    else if(e.key.length===1&&Array.from(G.textEntry.text).length<31)
      G.textEntry.text+=e.key; // C18 以字元數計，避免代理對截斷
    uiSigCache="";return;
  }
  KEYS[k]=true;
  if(e.repeat)return; // round12 按住不重觸發單次動作
  if(G.confirmQuit&&G.screen==="menu"){ // C06 Y 離開/N 或 Esc 留下
    if(k==="y")doQuit();
    else if(k==="n"||k==="escape"){G.confirmQuit=null;uiSigCache="";}
    return;}
  if(G.confirmEnd&&G.screen==="pause"){ // C06 Y 結束/N 取消
    if(k==="y"){doEndGame();return;}
    if(k==="n"){G.confirmEnd=false;uiSigCache="";return;}}
  if(/^F[0-9]{1,2}$/.test(e.code)){ // C02/C03 F1-F10 攔截瀏覽器預設
    if(handleFunctionKey(e.code))e.preventDefault();
    return;}
  if(G.screen==="save"&&k==="q"){ // C03 Q 設快速存檔槽
    G.quickSlot=G.menuIndex;saveSettings();
    setMenuMessage("已設存檔 "+(G.menuIndex+1)+" 為快速存檔槽（F8/F9）");
    uiSigCache="";return;}
  if([" ","arrowup","arrowdown","arrowleft","arrowright","tab"].includes(k))e.preventDefault();
  if(G.screen==="game"){
    if(G.demo){ // D10 純修飾鍵不退出示範
      if(["shift","control","alt","meta"].includes(k))return;
      exitDemo();return;}
    if(e.code===KEYBINDS.pause||k==="escape"){menuBack();return;}
    if(G.getPsychedT>0)return; // D2 橫幅期間遊戲輸入不洩漏
    // round21 除錯開啟 LShift+Alt+Backspace（原版另需 -goobers 參數，HTML 等效）
    if(HELD_CODES.has("ShiftLeft")&&HELD_CODES.has("AltLeft")&&
       e.code==="Backspace"){e.preventDefault();
      if(!G.debugMode){G.debugMode=true;
        showMessage("除錯密技已開啟（Tab+字母）");}return;}
    if(G.debugMode&&HELD_CODES.has("Tab")&&e.code.startsWith("Key")){
      const map={KeyB:"border",KeyC:"count",KeyE:"end",KeyF:"pos",
        KeyG:"god",KeyH:"hurt",KeyI:"items",KeyM:"memory",KeyP:"dpause",
        KeyQ:"dquit",KeyS:"slow",KeyT:"cache",KeyV:"vbl",KeyW:"warp",
        KeyX:"extra"};
      const id=map[e.code];
      if(id){e.preventDefault();
        if(id==="warp"||id==="border"||id==="vbl"){
          G.cheatReturn="pause";G.screen="cheat";applyCheat(id);}
        else applyCheat(id);
        return;}}
    if(checkMliCheat())return; // round20 M+L+I 密技（選單/暫停不在此分支不觸發）
    if(e.code===KEYBINDS.use)useAction();
    for(let w=0;w<4;w++)if(e.code===KEYBINDS["weapon"+(w+1)])switchWeapon(w);
    if(e.code===KEYBINDS.prevWeapon)switchPrevWeapon();
    if(e.code===KEYBINDS.minimap)toggleMinimap(); // round16
    if(e.code===KEYBINDS.jump&&!inTransition()){ // A20/C25
      if(P.jumpY===0){P.vy=2.6;sfx("jump");}else G.jumpBufferT=0.15;}
    return;
  }
  if(G.screen==="title"&&
     !["shift","control","alt","meta"].includes(k)){menuActivate();return;}
  if(["episodeEnd","gameOver"].includes(G.screen)){ // C26 只接受確認鍵
    if(k==="enter"||k===" "||k==="escape")menuActivate();
    return;}
  if(G.screen==="control"&&(k==="arrowleft"||k==="arrowright")){
    // C10 左右調整選中列（上下由 menuMove 選列）
    adjustSetting(CONTROL_ACTIONS[G.menuIndex],k==="arrowright"?1:-1);
    return;}
  if(G.screen==="menu"&&k==="h"){G.menuReturn="menu";G.screen="help";return;} // B47 help 入口
  if(G.screen==="menu"&&"nclvrbq".includes(k)){ // C04 首字母跳選（英文原名）
    // New/Control/Load/View scores/Read This/Back to Demo/Quit；
    // s 與 WASD 下移衝突故不映射（音效/儲存以方向鍵選）
    const map={n:[0],c:[2],l:[3],v:[5,6],r:[7],b:[8],q:[10]}; // round20 cheat插入後quit=10
    const opts=map[k],cur=opts.indexOf(G.menuIndex);
    G.menuIndex=opts[(cur+1)%opts.length];clearConfirms();sfx("menuMove");
    uiSigCache="";return;}
  if(k==="arrowup"||k==="w")menuMove(-1);
  else if(k==="arrowdown"||k==="s")menuMove(1);
  else if(k==="arrowleft"||k==="a")menuMove(-1);
  else if(k==="arrowright"||k==="d")menuMove(1);
  else if(k==="enter"||k===" ")menuActivate();
  else if(k==="escape")menuBack();
  else if(G.screen==="title")menuActivate();
});
window.addEventListener("keyup",e=>{KEYS[e.key.toLowerCase()]=false;HELD_CODES.delete(e.code);
  if(e.code==="KeyM")G.minimapToggleT=0; // round20 單按 M 切換小地圖後放開即定案
  if(!HELD_CODES.has("KeyM")||!HELD_CODES.has("KeyL")||
     !HELD_CODES.has("KeyI"))mliLatch=false;});
window.addEventListener("compositionstart",()=>{G.composing=true;}); // C18
window.addEventListener("compositionend",()=>{G.composing=false;});
function autoPauseOnHide(){ // D1 切背景/失焦自動暫停（示範則退出）
  if(G.screen!=="game")return;
  if(G.demo){exitDemo();return;}
  if(P.dead||G.bossDeathT>0||G.bjVictory)return;
  G.screen="pause";G.menuIndex=0;G.suppressLockPause=true;G.pauseDirty=true;
  clearInputs();clearConfirms();
  document.exitPointerLock&&document.exitPointerLock();
}
window.addEventListener("blur",()=>{clearInputs();autoPauseOnHide();});
document.addEventListener("visibilitychange",()=>{
  uiSigCache="";
  if(document.hidden){ // C13 隱藏 suspend 音訊，避免排程斷續/爆發
    autoPauseOnHide();clearInputs();
    if(AC&&AC.state==="running"){G.audioSuspendedByUs=true;
      AC.suspend().catch(()=>{});}
  }else{
    G.audioSuspendedByUs=false;
    if(AC)AC.resume().then(()=>updateMusic()).catch(()=>{});
  }
});
window.addEventListener("contextmenu",e=>e.preventDefault()); // A18 長按選單
try{history.pushState({wolf:1},"");}catch(e){} // A18 Android 返回映射
window.addEventListener("popstate",()=>{
  try{history.pushState({wolf:1},"");}catch(e){}
  if(G.screen==="game"||G.screen==="pause")menuBack();
  else if(G.screen!=="title")menuBack();
});
let wakeLockObj=null;
function requestWakeLock(){ // A18 遊戲中防休眠（失敗忽略）
  try{
    if(navigator.wakeLock&&!wakeLockObj)
      navigator.wakeLock.request("screen").then(w=>{
        wakeLockObj=w;w.addEventListener("release",()=>wakeLockObj=null);
      }).catch(()=>{});
  }catch(e){}
}
function requestMouseLock(){ // CS：點遊戲畫面鎖定滑鼠，移動直接轉視角
  if(pointerLocked||!uiCanvas.requestPointerLock)return;
  // D40 Esc 解鎖後 Chrome 約1.25秒冷卻期拒絕重鎖：不重試、不設永久失敗，
  // 提示稍等（訊息節流避免佇列洗版）
  if(Date.now()-(G.lockExitAt||0)<1300){
    if(Date.now()-(G.lockMsgAt||0)>1500){
      G.lockMsgAt=Date.now();showMessage("稍等一下再點畫面鎖定滑鼠");}
    return;
  }
  G.lockAttemptAt=Date.now(); // round13 鎖定無聲失敗偵測
  try{
    const pr=uiCanvas.requestPointerLock({unadjustedMovement:true});
    if(pr&&pr.catch)pr.catch(()=>{
      try{const p2=uiCanvas.requestPointerLock();
        if(p2&&p2.catch)p2.catch(()=>{G.lockFailed=true;});}
      catch(err){G.lockFailed=true;}});
  }catch(err){
    try{const p2=uiCanvas.requestPointerLock();
      if(p2&&p2.catch)p2.catch(()=>{G.lockFailed=true;});}
    catch(e2){G.lockFailed=true;}
  }
}
uiCanvas.addEventListener("mousedown",e=>{
  // 觸控後瀏覽器會合成 mousedown，忽略避免選單點擊穿透兩層（round3）
  if(Date.now()-(UI.lastTouchAt||0)<800)return;
  ensureAudio();requestWakeLock();
  if(G.bindingAction){ // round12 滑鼠鍵綁定（左/中/右）
    const act=G.bindingAction,code="Mouse"+e.button;
    const swapped=bindKey(act,code);
    const zh=KEY_ACTIONS.find(a=>a[0]===act)[1];
    setMenuMessage(swapped?zh+" 已改為 "+keyLabel(code)+"，與「"+
      KEY_ACTIONS.find(a=>a[0]===swapped)[1]+"」交換":
      zh+" 已改為 "+keyLabel(code));
    G.bindingAction=null;uiSigCache="";e.preventDefault();return;
  }
  if(G.screen==="game"&&G.demo){exitDemo();return;} // 點擊退出示範
  if(G.screen==="game"){
    if(G.getPsychedT>0&&!G.demo)return; // D2
    if("Mouse"+e.button===KEYBINDS.minimap)toggleMinimap(); // round16
    G.dragLook={x:e.clientX,y:e.clientY}; // round13 按住拖曳也轉（任一鍵）
    G.hoverLook={x:e.clientX,y:e.clientY};
    if(pointerLocked){
      HELD_MOUSE.add(e.button); // 鎖定中：按鍵照常（射擊/使用等綁定）
    }else if(!G.lockFailed&&Date.now()-(G.lockAttemptAt||0)>1200){
      // 首擊只鎖定不射擊；但鎖定在 iframe 內可能無聲失敗（無 error 事件），
      // 嘗試後 1.2 秒仍未鎖定就不再攔截點擊，滑動/拖曳轉向照常（round13）
      requestMouseLock();
    }else{
      HELD_MOUSE.add(e.button); // 鎖定不可用：左鍵照常射擊，滑動即轉視角
    }
    return;
  }
  handleMenuClick(e.clientX,e.clientY);
  if(G.screen==="game"&&!G.demo)requestMouseLock(); // 暫停點繼續重新鎖定
});
window.addEventListener("mouseup",e=>{
  HELD_MOUSE.delete(e.button);
  if(e.buttons===0)G.dragLook=null; // round13 放開全部按鍵清拖曳座標
  if(HELD_MOUSE.size===0){mouseFire=false;G.dragLook=null;}});
document.addEventListener("pointerlockerror",()=>{G.lockFailed=true;}); // B52
document.addEventListener("pointerlockchange",()=>{
  const was=pointerLocked;
  pointerLocked=document.pointerLockElement===uiCanvas;
  if(pointerLocked){G.lockFailed=false;G.dragLook=null;} // D40 成功清失敗/殘留拖曳
  if(!pointerLocked){
    if(was)G.lockExitAt=Date.now(); // D40 冷卻期起算
    mouseFire=false;HELD_MOUSE.clear();
    // Esc 解鎖 pointer lock 時瀏覽器攔截 keydown，自動開暫停
    if(was&&G.screen==="game"&&!G.demo&&!G.suppressLockPause)menuBack();
    G.suppressLockPause=false;
  }
});
window.addEventListener("mousemove",e=>{
  if(G.screen!=="game"){G.hoverLook=null;G.dragLook=null;} // round13 選單/暫停不轉、清座標防跳轉
  if(G.screen!=="game"&&!G.textEntry&&!UI.touch){ // C04 hover 游標跟隨
    for(const r of UI.menuRects)
      if(r.index>=0&&e.clientX>=r.x&&e.clientX<=r.x+r.w&&
         e.clientY>=r.y&&e.clientY<=r.y+r.h){
        if(G.menuIndex!==r.index){G.menuIndex=r.index;uiSigCache="";}
        break;}
    return;}
  if(G.screen!=="game"||G.demo||G.textEntry||G.bindingAction)return;
  if(G.getPsychedT>0){G.hoverLook=null;return;} // 橫幅期間不轉
  const ms=G.mouseSensitivity!=null?G.mouseSensitivity:G.sensitivity; // A8
  const inv=G.invertY?-1:1;
  // CS方向：滑鼠右移視角右轉、上移抬頭（invertY 可反轉俯仰）
  const applyLook=(dx,dy)=>{ // 三層共用：尖峰夾限防甩轉
    P.yaw+=clamp(dx,-120,120)*0.0021*ms;
    P.pitch=clamp(P.pitch-inv*clamp(dy,-120,120)*0.0021*ms*
      ((G.pitchRatio!=null?G.pitchRatio:0.75)/0.75),-1.25,1.25);};
  if(pointerLocked){
    applyLook(e.movementX||0,e.movementY||0); // 1) CS 鎖定滑鼠移動轉
  }else{
    // 2) 鎖定不可用/未鎖定：滑鼠在畫面上滑動（不按鍵）即轉視角；
    //    3) 按住拖曳同路徑。movementX 優先，無值時用座標差。
    let dx=e.movementX||0,dy=e.movementY||0;
    if(!dx&&!dy&&G.hoverLook){
      dx=e.clientX-G.hoverLook.x;dy=e.clientY-G.hoverLook.y;}
    G.hoverLook={x:e.clientX,y:e.clientY};
    if(G.dragLook)G.dragLook={x:e.clientX,y:e.clientY};
    applyLook(dx,dy);
  }
});
window.addEventListener("wheel",e=>{
  if(G.screen==="game"&&G.demo){exitDemo();return;} // C31 滾輪亦退出示範
  if(G.screen==="game"&&!G.demo)cycleWeapon(e.deltaY>0?1:-1);
},{passive:true});
function handleMenuClick(x,y){
  // 返回/確定鈕優先於項目區，任何選單畫面都不會是死路
  const inRect=r=>r&&x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;
  if(G.confirmQuit){ // C06 確認框 modal，觸控 Y/N 二鈕
    for(const r of UI.quitRects||[])if(inRect(r)){
      if(r.yes)doQuit();else{G.confirmQuit=null;uiSigCache="";}
      return;}
    return;}
  if(G.textEntry&&inRect(UI.nameRect)){
    try{const v=window.prompt("輸入名稱（上限31字）",G.textEntry.text);
      if(v!=null)G.textEntry.text=Array.from(String(v)).slice(0,31).join("");}
    catch(e){} // C18 字元數上限
    uiSigCache="";return;
  }
  if(inRect(UI.backRect)){menuBack();return;}
  if(inRect(UI.actionRect)){menuActivate();return;}
  if(G.textEntry)return; // 輸入中不穿透到底層選單項目
  for(const r of UI.menuRects){
    if(x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h){
      if(r.bind){G.menuIndex=r.index;G.bindingAction=r.bind;
        sfx("menuSelect");uiSigCache="";return;} // round12 點選改鍵
      if(r.action){adjustSetting(r.action,r.delta||0);return;} // A7/C16
      if(r.index>=0)G.menuIndex=r.index;
      menuActivate();return;
    }
  }
  if(G.screen==="title")menuActivate();
}
// 觸控指標（round10 C：A3浮動搖桿/A5雙指/A9最近中心/A10射擊兼轉向/
// A11放開觸發可取消/A14 pen視為滑鼠/A15選單按下回饋/A19熱區/B6 coalesced）
function applyTouchLook(dx,dy){
  const f=touchLookFactor();
  const ts=G.touchSensitivity!=null?G.touchSensitivity:G.sensitivity; // A8
  P.yaw+=dx*f*ts;
  // D29 觸控俯仰乘 pitchRatio/0.75 與滑鼠對齊（預設時 yaw/pitch 比=1）
  P.pitch=clamp(P.pitch-(G.invertY?-1:1)*dy*f*
    ((G.pitchRatio!=null?G.pitchRatio:0.75)/0.75)*ts,-1.25,1.25);
}
uiCanvas.addEventListener("pointerdown",e=>{
  if(e.pointerType==="pen"){ // A14 pen 視為滑鼠：選單即點、遊戲拖曳轉向+射擊
    ensureAudio();UI.lastTouchAt=Date.now();
    if(G.screen==="game"&&!G.demo){
      if(G.getPsychedT>0)return;
      mouseFire=true;G.dragLook={x:e.clientX,y:e.clientY};
    }else if(G.screen!=="game")handleMenuClick(e.clientX,e.clientY);
    return;
  }
  if(e.pointerType!=="touch")return;
  UI.touch=true;UI.lastTouchAt=Date.now();ensureAudio();requestWakeLock();
  const x=e.clientX,y=e.clientY;
  if(G.screen==="pause"&&inEscButton(x,y)){
    TOUCH.btnState.pause=true;TOUCH.btn_pause=e.pointerId;
    menuBack();return;
  }
  if(G.screen!=="game"){
    if(TOUCH.menuPending)return; // A15 只接受第一指，不互相覆寫
    TOUCH.menuPending={x,y,id:e.pointerId};uiSigCache="";return;
  }
  if(G.demo){exitDemo();return;}
  if(G.getPsychedT>0){ // D2 橫幅期間只允許 ESC
    if(inEscButton(x,y))menuBack();
    return;
  }
  if(inTransition())return; // C25 過場觸控鈕不觸發（ESC 已隱藏外）
  const b=nearestTouchButton(x,y); // A9
  if(b){
    TOUCH.btnState[b.id]=true;
    TOUCH.btnIds[b.id]=TOUCH.btnIds[b.id]||new Set();
    // D25 第二指壓同一鈕不重複觸發 toggle 類動作
    const alreadyBtn=TOUCH.btnIds[b.id].size>0;
    TOUCH.btnIds[b.id].add(e.pointerId);
    TOUCH["btn_"+b.id]=e.pointerId;
    if(b.id==="fire"){TOUCH.fire=true;TOUCH.fireLookLast={x,y,id:e.pointerId};}
    else if(b.id==="jump"&&!inTransition()){ // A20/C25
      if(P.jumpY===0){P.vy=2.6;sfx("jump");}else G.jumpBufferT=0.15;}
    else if(b.id==="crouch"&&!alreadyBtn){P.crouchTouch=!P.crouchTouch;} // 手機蹲下切換 + D25
    else if(b.id==="pause"&&!alreadyBtn)menuBack();
    // use/weapon：放開且仍在鈕內才觸發（A11 可滑開取消），見 touchEnd
    uiSigCache="";
    return;
  }
  const jc=TOUCH.joyCenter;
  // A19 熱區限搖桿圈1.6倍或同側下象限（不含 HUD）；A17 左手鏡像
  const joySide=G.leftHand?(x>UI.W*0.58):(x<UI.W*0.42);
  // D23 豎版熱區=觸控區同側半區（搖桿繪製在觸控區），左下按下移動不轉向
  const inJoyZone=Math.hypot(x-jc.x,y-jc.y)<=jc.r*1.6||
    (UI.portrait?(joySide&&y>=UI.touchZone.y)
                :(joySide&&y>UI.view.y+UI.view.h*0.55&&y<UI.hud.y));
  if(inJoyZone&&TOUCH.joyId==null){
    TOUCH.joyId=e.pointerId;
    TOUCH.joyBase={x,y}; // A3 浮動中心=起手點
    TOUCH.joyVec=[0,0];TOUCH.joyMag=0;
  }else if(TOUCH.lookId==null){ // A5 已有轉向指時新指忽略，不串擾
    TOUCH.lookId=e.pointerId;TOUCH.lookLast={x,y};
  }
});
uiCanvas.addEventListener("pointermove",e=>{
  if(e.pointerType==="pen"){
    if(G.dragLook&&(e.buttons&1)&&G.screen==="game"){
      const ms=G.mouseSensitivity!=null?G.mouseSensitivity:G.sensitivity;
      P.yaw+=(e.clientX-G.dragLook.x)*0.004*ms;
      P.pitch=clamp(P.pitch-(G.invertY?-1:1)*(e.clientY-G.dragLook.y)*0.004*ms*
        ((G.pitchRatio!=null?G.pitchRatio:0.75)/0.75),-1.25,1.25);
      G.dragLook={x:e.clientX,y:e.clientY};
    }
    return;
  }
  if(e.pointerType!=="touch")return;
  // B6 coalesced events 累加，快速滑動不丟軌跡
  const evs=(e.getCoalescedEvents&&e.getCoalescedEvents().length)?
    e.getCoalescedEvents():[e];
  for(const ev of evs){
    const x=ev.clientX,y=ev.clientY;
    if(ev.pointerId===TOUCH.joyId&&TOUCH.joyBase){
      const jc=TOUCH.joyCenter;
      let dx=(x-TOUCH.joyBase.x)/jc.r,dy=(y-TOUCH.joyBase.y)/jc.r; // A3
      const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l;}
      TOUCH.joyVec=[dx,dy];
      TOUCH.joyMag=joyAnalog(TOUCH.joyVec).mag; // A1/A2
    }else if(ev.pointerId===TOUCH.lookId&&TOUCH.lookLast){
      applyTouchLook(x-TOUCH.lookLast.x,y-TOUCH.lookLast.y);
      TOUCH.lookLast={x,y};
    }else if(TOUCH.fireLookLast&&ev.pointerId===TOUCH.fireLookLast.id){
      // A10 射擊指滑動兼轉向（小位移死區避免點射抖動）
      const dx=x-TOUCH.fireLookLast.x,dy=y-TOUCH.fireLookLast.y;
      if(Math.hypot(dx,dy)>2){applyTouchLook(dx,dy);
        TOUCH.fireLookLast={x,y,id:ev.pointerId};}
    }
  }
  if(TOUCH.menuPending&&TOUCH.menuPending.id===e.pointerId)uiSigCache=""; // A15
});
function touchEnd(e){
  if(e.pointerType==="pen"){mouseFire=false;G.dragLook=null;return;}
  if(TOUCH.menuPending&&TOUCH.menuPending.id===e.pointerId){
    const p=TOUCH.menuPending;TOUCH.menuPending=null;uiSigCache="";
    // D25 pointercancel（來電/手勢接管）不誤觸選單
    if(e.type==="pointerup"&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<24)
      handleMenuClick(e.clientX,e.clientY);
  }
  if(e.pointerId===TOUCH.joyId){
    TOUCH.joyId=null;TOUCH.joyVec=[0,0];TOUCH.joyMag=0;TOUCH.joyBase=null;}
  if(e.pointerId===TOUCH.lookId){TOUCH.lookId=null;TOUCH.lookLast=null;}
  if(TOUCH.fireLookLast&&TOUCH.fireLookLast.id===e.pointerId)
    TOUCH.fireLookLast=null;
  for(const id of ["fire","use","weapon","pause","jump","crouch"]){
    const set=TOUCH.btnIds&&TOUCH.btnIds[id];
    const wasIn=set&&set.has(e.pointerId);
    if(set)set.delete(e.pointerId);
    if(TOUCH["btn_"+id]===e.pointerId)TOUCH["btn_"+id]=null;
    if(!set||set.size===0){
      TOUCH.btnState[id]=false;
      if(id==="fire")TOUCH.fire=false;
    }
    // A11 use/weapon 放開觸發：仍在該鈕命中區（最近中心）才執行，滑開取消
    if(wasIn&&(id==="use"||id==="weapon")&&G.screen==="game"&&
       G.getPsychedT<=0&&e.type==="pointerup"){
      const b=nearestTouchButton(e.clientX,e.clientY);
      if(b&&b.id===id){
        // 長按已由 updatePlayer 重試觸發者，放開不再重複（A20）
        if(id==="use"&&!G.useLongFired)useAction();
        else if(id==="weapon"&&!G.weaponLongFired)cycleWeapon(1);
        G.useLongFired=false;G.weaponLongFired=false;
      }
    }
  }
  uiSigCache="";
}
// round19 手機藍綠閃爍根治：touchstart 預設行為會觸發 Android Chrome
// tap highlight（藍色半透明層罩住全螢幕 canvas）與選取/長按。
// 以 passive:false 明確 preventDefault 阻斷；Pointer Events 不受影響，
// 觸控操作（按鈕/搖桿/滑動轉視角）照常由 pointerdown/move/up 處理。
for(const _tt of ["touchstart","touchmove","touchend","touchcancel"])
  uiCanvas.addEventListener(_tt,e=>{e.preventDefault();},{passive:false});
document.addEventListener("gesturestart",e=>e.preventDefault()); // iOS 捏合縮放
document.addEventListener("selectstart",e=>e.preventDefault()); // 選取反白
uiCanvas.addEventListener("pointerup",touchEnd);
uiCanvas.addEventListener("pointercancel",touchEnd);
// D28 以主要指標為準：觸控筆電桌機不常駐手機按鈕；
 // 首次實際觸控 pointerdown 會即時開啟 UI.touch
if(window.matchMedia&&window.matchMedia("(pointer:coarse)").matches)UI.touch=true;

// ---------- 更新 ----------
function updatePlayer(dt){
  if(P.dead){
    G.deathT=(G.deathT||0)+dt;
    if(G.killer) // C24 Died 轉向兇手（角度插值 derived）
      P.yaw=angLerp(P.yaw,Math.atan2(G.killer.x-P.x,-(G.killer.z-P.z)),
        Math.min(1,dt*3));
    P.eye=Math.max(0.12,P.eye-dt*0.5);
    if(G.deathT>2.2){P.eye=EYE_STAND;P.crouch=false;P.crouchT=0;P.crouchTouch=false;playerDied();}
    return;
  }
  let mx=0,mz=0;
  const fx=Math.sin(P.yaw),fz=-Math.cos(P.yaw);
  const rx=Math.cos(P.yaw),rz=Math.sin(P.yaw);
  let fwd=0,str=0;
  if(actionDown("forward")||HELD_CODES.has("ArrowUp"))fwd+=1;
  if(actionDown("back")||HELD_CODES.has("ArrowDown"))fwd-=1;
  if(actionDown("strafeRight"))str+=1;
  if(actionDown("strafeLeft"))str-=1;
  const turnRate=(actionDown("run")?245:122.5)*Math.PI/180; // proven ControlMovement
  if(actionDown("turnLeft"))P.yaw-=turnRate*dt;
  if(actionDown("turnRight"))P.yaw+=turnRate*dt;
  const joy=joyAnalog(TOUCH.joyVec); // A1 類比 / A2 死區
  const keyFwd=fwd,keyStr=str;
  if(joy.mag>0){str+=joy.x;fwd+=-joy.y;}
  // A4 跑步遲滯（進0.95/出0.85）+速度平滑，取代二值翻倍
  if(joy.mag>0.95)G.joyRun=true;
  else if(joy.mag<0.85)G.joyRun=false;
  // CS蹲下（round11）：Ctrl/C按住或手機鈕切換；空中放開不站起（頭頂淨空才站）
  const wantCrouch=!!(actionDown("crouch")||HELD_CODES.has("KeyC")||P.crouchTouch);
  P.crouch=wantCrouch||(P.crouch&&P.jumpY>0.25);
  P.crouchT=clamp((P.crouchT||0)+((P.crouch?1:-1)*dt*5),0,1);
  P.eye=EYE_STAND+(EYE_CROUCH-EYE_STAND)*P.crouchT;
  const run=(actionDown("run")||G.joyRun)&&!P.crouch;
  // proven：前進走5.608/跑11.216，後退走3.738/跑7.477
  const fwdSpeed=fwd<0?(run?7.477:3.738):(run?11.216:5.608);
  const strSpeed=run?11.216:5.608;
  if(fwd||str){ // G8 proven：兩軸分開 Thrust，不正規化（對角合速度√2倍）
    // 類比量：純搖桿時速度乘 mag（微推慢走）；鍵盤數位全速不受影響
    const analog=(keyFwd||keyStr)?1:clamp(joy.mag*(run?1:1.15),0,1);
    const target=analog;
    G.speedSmooth=G.speedSmooth==null?target:
      G.speedSmooth+clamp(target-G.speedSmooth,-dt*6,dt*6); // A4 平滑
    const sp=G.speedSmooth;
    const crouchMul=1-0.55*P.crouchT; // 蹲下移動變慢（CS操作層 derived 0.45倍）
    mx=(fx*fwd*fwdSpeed+rx*str*strSpeed)*dt*sp*crouchMul;
    mz=(fz*fwd*fwdSpeed+rz*str*strSpeed)*dt*sp*crouchMul;
    // G6 thrustspeed 等效值：格/秒換算 fixed/tic（走5250/跑10500，門檻6000）
    P.thrustSpeed=Math.hypot(mx,mz)/dt*65536/70;
    P.bobT+=dt*(run?11:8)*Math.max(0.3,sp);
  }else{G.speedSmooth=0;P.thrustSpeed=0;}
  // A20 use 按住重試 / weapon 長按連換
  if(TOUCH.btnState.use){
    G.useHoldT=(G.useHoldT||0)+dt;
    if(G.useHoldT>0.4){G.useHoldT=0.15;G.useLongFired=true;useAction();}
  }else G.useHoldT=0;
  if(TOUCH.btnState.weapon){
    G.weaponHoldT=(G.weaponHoldT||0)+dt;
    if(G.weaponHoldT>0.55){G.weaponHoldT=0.25;G.weaponLongFired=true;cycleWeapon(1);}
  }else G.weaponHoldT=0;
  moveEntity(P,mx,mz,0.30); // MINDIST 0.34375 AABB 近似（操作層圓形）
  // plane1=99 BJ victory proven（Thrust 0x154e0）
  if(G.level&&G.level.p1[Math.floor(P.z)*G.level.w+Math.floor(P.x)]===99&&!G.bjVictory){
    G.bjVictory={t:0,x:P.x,z:P.z,yaw:P.yaw};
    sfx("bjCheer",P.x,P.z);
  }
  // 跳躍（CS化追加）+ A20 輸入緩衝：空中預按落地即跳
  if(G.jumpBufferT>0)G.jumpBufferT-=dt;
  if(P.jumpY>0||P.vy>0){
    P.jumpY+=P.vy*dt;P.vy-=7.5*dt;
    if(P.jumpY<=0){P.jumpY=0;P.vy=0;
      if(G.jumpBufferT>0&&!P.dead){G.jumpBufferT=0;P.vy=2.6;sfx("jump");}}
  }
  // B02 攻擊狀態機推進（第一擊12tic、連射間隔依武器）
  const wantFire=actionDown("fire")||TOUCH.fire; // round12 射擊綁定（預設滑鼠左鍵）
  if(wantFire){
    if(WEAPONS[P.weapon].auto||!G.fireHeld)playerShoot();
    G.fireHeld=true;
  }else G.fireHeld=false;
  updateAttack(dt,wantFire);
  updatePickups();
}
function updateDemo(dt){
  // A3 proven：每 tic 消費 3 bytes（buttons, controlx, controly）錄製輸入
  const demo=G.demoData;
  if(!demo||!G.level){exitDemo();return;}
  if(P.dead){finishDemo("dead");return;} // A7 死亡結束該支 demo
  if(G.demoTic>=demo.tics){finishDemo("tics");return;}
  const o=G.demoTic*3,body=demo.body;
  const buttons=body[o];
  const cx=body[o+1]>127?body[o+1]-256:body[o+1];
  const cy=body[o+2]>127?body[o+2]-256:body[o+2];
  G.demoTic++;G.demoT+=dt;
  const prev=G.demoPrevButtons||0;
  const pressed=buttons&~prev; // buttonheld 邊緣語意
  G.demoPrevButtons=buttons;
  // A4 buttons bitmask：0 fire 1 strafe 2 run 3 use 4-7 weapon0-3
  if(pressed&8){useAction();if(!G.demo)return;} // 過關結束 demo
  for(let w=0;w<4;w++)if(pressed&(16<<w)){
    if(P.ammo>0&&w<=P.bestWeapon){
      if(w!==P.weapon)P.prevWeapon=P.weapon; // C31 同步 prevWeapon
      P.weapon=w;P.chosenWeapon=w;clearAttack();}
  }
  // A5 兩軸原值進 ControlMovement 等效：前進Thrust|cy|*150、後退cy*100、
  // 橫移cx*150（fixed point /65536 格/tic）、轉向 anglefrac/20 餘數保留
  const fx=Math.sin(P.yaw),fz=-Math.cos(P.yaw);
  const rx=Math.cos(P.yaw),rz=Math.sin(P.yaw);
  let mx=0,mz=0;
  if(cy<0){const m=-cy*150/65536;mx+=fx*m;mz+=fz*m;}
  else if(cy>0){const m=cy*100/65536;mx-=fx*m;mz-=fz*m;}
  if(buttons&2){const m=cx*150/65536;mx+=rx*m;mz+=rz*m;}
  else if(cx){
    G.angleFrac=(G.angleFrac||0)+cx;
    const turnDeg=Math.trunc(G.angleFrac/20);
    G.angleFrac-=turnDeg*20;
    P.yaw+=turnDeg*Math.PI/180;
  }
  if(mx||mz){moveEntity(P,mx,mz,0.30);P.bobT+=dt*8;
    P.thrustSpeed=Math.hypot(mx,mz)/dt*65536/70;
  }else P.thrustSpeed=0;
  const wantFire=!!(buttons&1);
  if(wantFire&&(WEAPONS[P.weapon].auto||!(prev&1)))playerShoot();
  updateAttack(dt,wantFire);
  updatePickups();
  // BJ 出口/Boss 集數結束在 demo 中結束該支（不進結算流程）
  if(G.level&&G.level.p1[Math.floor(P.z)*G.level.w+Math.floor(P.x)]===99){
    finishDemo("bj");return;}
}
function update(dt){
  if(G.slowMotion&&G.screen==="game")dt*=0.5; // round21 Tab+S
  if(G.extraVbl>0&&G.screen==="game")dt/=1+G.extraVbl; // round21 Tab+V 等效
  G.prevPX=P.x;G.prevPZ=P.z; // B5 插值前狀態
  G.time+=dt;
  // A6 attract：標題畫面 timeout 0x41a/70≈15秒後輪播下一支 demo
  // （credits 畫面未實作，10秒 timeout 段揭露未做）
  if(G.screen==="title"){
    G.titleT=(G.titleT||0)+dt;
    if(G.titleT>=0x41a/70){G.titleT=0;startDemo(G.demoCounter||0,true);}
  }else G.titleT=0;
  updateMusic();
  if((G.confirmSave!=null||G.confirmEnd||G.confirmQuit||G.confirmNew)&&
     G.confirmAt&&G.time-G.confirmAt>3)clearConfirms(); // D11/C06 確認逾時3秒
  if(G.screen==="game"){ // C27 結算獎勵命訊息不提前過期
    const wasMsgT=G.messageT;
    G.messageT=Math.max(0,G.messageT-dt);
    if(wasMsgT>0&&G.messageT<=0&&G.msgQueue&&G.msgQueue.length){ // D12
      G.message=G.msgQueue.shift();G.messageT=2.2;
    }
  }
  G.menuMessageT=Math.max(0,G.menuMessageT-dt);
  G.redFlash=Math.max(0,G.redFlash-dt*1.6);
  G.goldFlash=Math.max(0,G.goldFlash-dt*1.8);
  if(G.screen==="game"&&G.level){
    if(G.getPsychedT>0){G.getPsychedT-=dt;
      if(G.getPsychedT<=0)clearInputs(); // D2 結束清殘留輸入
      return;}
    // R12-6 死亡/Boss/BJ/已結算過場不累計關卡時間（par與集數總時間不受污染）
    if(!(P.dead||G.bjVictory||G.bossDeathT>0||G.levelSettled))G.levelTime+=dt;
    if(G.bjVictory){
      G.bjVictory.t+=dt;
      if(G.bjVictory.t>2.4){G.bjVictory=null;if(G.demo){finishDemo("victory");return;}G.levelSettled=true;setEpisodeEnd();}
      return;
    }
    if(G.bossDeathT>0){
      G.bossDeathT-=dt;
      // R12-5 演出期間只更新死亡動畫，一般敵人不追擊/射擊
      for(const e of G.level.enemies)
        if(e.state==="die"||e.state==="dead")updateEnemy(e,dt);
      // R12-3 Boss死亡路徑補15000分與特殊完成畫面，不直接集數結束
      if(G.bossDeathT<=0){G.bossDeathT=0;if(G.demo){finishDemo("victory");return;}finishSpecialFloor();}
      return;
    }
    if(G.demo){updateDemo(dt);
      if(G.screen!=="game")return; // demo 結束已還原快照，不再更新舊關卡
    }else updatePlayer(dt);
    if(P.dead){ // R12-7 死亡後凍結門/投射物，只播敵人死亡動畫
      for(const e of G.level.enemies)
        if(e.state==="die"||e.state==="dead")updateEnemy(e,dt);
      G.madeNoise=false;return;
    }
    updateDoors(dt);
    for(const e of G.level.enemies)updateEnemy(e,dt);
    G.madeNoise=false;
    updateProjectiles(dt);
    // B20 血花動畫 382->383->384（10tic/幀 derived）後消失
    if(G.level.effects&&G.level.effects.length){
      for(const ef of G.level.effects){ef.t+=dt;
        ef.sprite=382+Math.min(2,Math.floor(ef.t*70/10));}
      G.level.effects=G.level.effects.filter(ef=>ef.t<30/70);
    }
  }
}
function updateProjectiles(dt){
  const L=G.level;if(!L.projectiles)return;
  for(const pr of L.projectiles){
    pr.animT+=dt;
    if(pr.kind==="smoke"){pr.life-=dt;if(pr.life<=0)pr.dead=true;continue;}
    pr.life=(pr.life!=null?pr.life:10)-dt; // C14 所有投射物壽命上限，不死彈
    if(pr.life<=0){pr.dead=true;continue;}
    const step=pr.speed*dt;
    // R12-26 投射物以 actorat tile 判定：block static 佔格即擋，不看呈現高度
    let hit=raycastWorld([pr.x,pr.y,pr.z],[pr.dx,0,pr.dz],step,
      {ignoreEnemies:true,ignoreStatics:true});
    if(!hit){
      const ptx=Math.floor(pr.x+pr.dx*step),ptz=Math.floor(pr.z+pr.dz*step);
      const pcell=L.staticGrid?L.staticGrid.get(ptx+","+ptz):null;
      if(pcell&&pcell.some(st=>!st.taken&&st.block))
        hit={dist:step,kind:"static",point:[pr.x+pr.dx*step,pr.y,pr.z+pr.dz*step]};
    }
    if(hit){pr.dead=true;
      // B34：停在命中點，煙霧生在牆面而非牆內
      pr.x=hit.point[0];pr.z=hit.point[2];
      if(pr.kind==="rocket"){
        L.projectiles.push({x:pr.x,z:pr.z,y:0.5,dx:0,dz:0,speed:0,
          kind:"smoke",sprite:378,animT:0,life:40/70}); // B21 煙4幀×10tic derived
        sfx("rocketBoom",pr.x,pr.z);}
      continue;}
    pr.x+=pr.dx*step;pr.z+=pr.dz*step;
    // 命中兩軸皆<0.75格 proven；傷害針+20/火球+0/火箭+30 proven
    if(Math.abs(pr.x-P.x)<0.75&&Math.abs(pr.z-P.z)<0.75&&
       Math.abs(pr.y-playerCenterY())<0.6){
      pr.dead=true;
      damagePlayer((Math.floor(rnd()*256)>>3)+
        (pr.kind==="rocket"?30:(pr.kind==="syringe"?20:0)),pr.kind,
        {x:pr.ox!=null?pr.ox:pr.x,z:pr.oz!=null?pr.oz:pr.z});
    }
  }
  L.projectiles=L.projectiles.filter(p=>!p.dead);
}
// ---------- 畫面繪製 ----------
let uiSigCache="";
function uiSignature(){
  const parts=[G.screen,UI.W,UI.H,UI.dpr,UI.touch?1:0,G.menuIndex,
    G.soundOn?1:0,G.musicOn?1:0,G.viewScale,G.sensitivity,
    G.touchSensitivity,G.mouseSensitivity,G.pitchRatio,G.invertY?1:0,
    G.leftHand?1:0,G.btnScale,G.btnAlpha,G.musicVol,G.sfxVol,G.minimap?1:0,
    MUSIC.current,MUSIC.desired,MUSIC.playing?1:0,P.score,G.episode,G.menuReturn,
    TOUCH.menuPending?TOUCH.menuPending.x+","+TOUCH.menuPending.y:"",
    G.bjVictory?Math.floor(G.bjVictory.t*10):0,G.confirmEnd?1:0,G.confirmSave,
    G.inGame?1:0,G.quickSlot||0,G.confirmQuit?1:0,G.confirmNew?1:0,
    G.pendingLoad?G.pendingLoad.slot:-1]; // B8/C03/C06/C08
  if(G.screen==="title")parts.push(Math.floor(G.time*1.6)%2);
  if(G.screen==="game"||G.screen==="pause"){
    parts.push(G.levelIndex,P.health,P.ammo,P.lives,P.keys,P.weapon,facePic(),
      P.dead?1:0,G.demo?1:0,G.getPsychedT>0?1:0,
      P.attackT>0?Math.ceil(P.attackT*70):0,
      P.attackPending>0?1:0,Math.round(P.jumpY*20), // B8
      Math.round(Math.sin(P.bobT)*12), // B9 量化放寬減少全畫布重繪
      G.messageT>0?G.message:"",
      Math.round(G.redFlash*10),Math.round(G.goldFlash*10),
      Math.round(TOUCH.joyVec[0]*10),Math.round(TOUCH.joyVec[1]*10),
      Object.keys(TOUCH.btnState).filter(k=>TOUCH.btnState[k]).join(","),
      // D26 蹲下鈕標籤/浮動搖桿底座即時重繪
      P.crouchTouch?1:0,
      TOUCH.joyBase?TOUCH.joyBase.x+","+TOUCH.joyBase.y:"");
    // round18 雷達改獨立小 canvas，轉向不再使全螢幕 UI 簽章每幀改變
  }
  if(G.menuMessageT>0)parts.push(G.menuMessage);
  // B53：簽名補齊存檔槽/結算欄位/level存在/游標交替相位
  if(G.screen==="save"||G.screen==="load")parts.push(saveSlotsInfo().join(","));
  if(G.textEntry)parts.push("te",G.textEntry.kind,G.textEntry.text,Math.floor(G.time*2)%2);
  if(G.screen==="scores")parts.push(loadHighScores().map(x=>x.name+x.score).join(","));
  if(["control","keybind","controls"].includes(G.screen))
    parts.push(JSON.stringify(KEYBINDS),G.bindingAction||"");
  if(G.screen==="jukebox")parts.push(MUSIC.current);
  if(G.screen==="cheat")parts.push(G.cheatMode,P.god?1:0,G.slowMotion?1:0,
    G.borderColor,G.extraVbl,P.health,P.ammo,P.score);
  parts.push(G.level?1:0,G.levelSettled?1:0);
  if(G.screen!=="game")parts.push(cursorPic()); // D26 游標相位不致遊戲中每0.5秒重繪
  if(G.lastIntermission)parts.push(G.lastIntermission.timeText,
    G.lastIntermission.bonus,G.lastIntermission.kills,
    G.lastIntermission.treasure,G.lastIntermission.secrets,
    G.lastIntermission.killTotal,G.lastIntermission.treasureTotal,
    G.lastIntermission.secretTotal);
  return parts.join("|");
}
function drawScreen(){
  // round8: UI 內容未變時跳過重繪，合成器重用既有圖層；
  // 觸控區矩形保留上一幀（內容未變故仍有效）
  const sig=uiSignature();
  if(sig===uiSigCache)return;
  uiSigCache=sig;
  const c=uictx;
  c.setTransform(UI.dpr,0,0,UI.dpr,0,0);
  c.clearRect(0,0,UI.W,UI.H);
  UI.backRect=null;UI.actionRect=null;UI.menuRects=[];UI.escRect=null;
  const scr=G.screen;
  if(scr==="title")drawTitle();
  else if(scr==="menu")drawMainMenu();
  else if(scr==="episode")drawEpisodeMenu();
  else if(scr==="difficulty")drawDifficultyMenu();
  else if(scr==="pause")drawPause();
  else if(scr==="cheat")drawCheatMenu();
  else if(scr==="intermission")drawIntermission();
  else if(scr==="episodeEnd"){
    const t=G.episodeTotals||{time:0,levels:Array(8).fill(null)};
    const lvls=Array.isArray(t.levels)?t.levels:Array(8).fill(null);
    // R12-4 逐關比率平均（除以8截斷），非加權總量
    const avg=k=>Math.floor(lvls.reduce((s,v)=>s+(v?v[k]:0),0)/8);
    const tt=Math.floor(t.time||0);
    drawSimpleScreen("本集完成！",[ // 總時間與逐關平均比率
      EPISODES[G.episode].zh,"總分　"+P.score,
      "總時間　"+String(Math.floor(tt/60)).padStart(2,"0")+":"+
        String(tt%60).padStart(2,"0"),
      "平均擊殺　"+avg("kill")+"%",
      "平均寶物　"+avg("treasure")+"%",
      "平均秘密　"+avg("secret")+"%",
      {text:"恭喜你逃出生天！",color:"#ffff54",bold:true}],
      "點「回主選單」或按 Enter","回主選單");
  }else if(scr==="gameOver"){
    drawSimpleScreen("遊戲結束",["總分　"+P.score,"",
      {text:"德軍抓住了你……",color:"#ff5454",bold:true}],
      "點「回主選單」或按 Enter","回主選單");
  }else if(scr==="sound"){
    drawSoundScreen();
  }else if(scr==="control"){
    drawControlScreen(); // A7
  }else if(scr==="keybind"){
    drawKeybindScreen();
  }else if(scr==="controls"){
    drawControlsScreen();
  }else if(scr==="view"){
    drawSimpleScreen("畫面",[
      {text:"視野大小："+Math.round(G.viewScale*100)+"%",color:"#ffff54",bold:true},
      "","點「切換視野」或按 Enter"],null,"切換視野");
  }else if(scr==="help"){
    drawSimpleScreen("說明",[
      "你是 B.J. Blazkowicz，被囚禁在德軍總部。",
      "拿起武器，殺出重圍，找到電梯逃離每一層。",
      "鑰匙可開鎖門，推牆面可發現秘密房間。",
      "寶物與擊殺敵人得分，每 40000 分獎勵一條命。",
      "","遊戲內容維持原版；選單文字改繁體中文。"]);
  }else if(scr==="jukebox"){
    drawJukebox();
  }else if(scr==="scoreName"){
    const box=menuBg(null);
    menuText("最高分數",UI.W/2,box.by+36,clamp(UI.H*0.045,21,34),"#ffcf54","center",true);
    menuText("分數　"+P.score+"　第"+(G.episode+1)+"集",UI.W/2,box.by+78,20,"#d8d8d8","center",true);
    drawTextEntry(box,"輸入你的名字");
  }else if(scr==="scores"){ // B10 7 筆高分表
    const list=loadHighScores();
    drawSimpleScreen("最高分數",
      list.map((x,i)=>({text:(i+1)+". "+x.name+"　"+x.score+"　第"+x.episode+"集",
        color:i===0?"#ffff54":"#d8d8d8",bold:i===0}))
      .concat(["","目前分數　"+P.score]));
  }else if(scr==="save"||scr==="load"){
    const box=menuBg(null); // 原版英文橫幅圖與繁中標題重疊，改純繁中標題
    menuText(scr==="save"?"儲存遊戲":"讀取遊戲",UI.W/2,box.by+36,
      clamp(UI.H*0.045,21,34),"#ffcf54","center",true);
    const slots=saveSlotsInfo().map((s,i)=>({id:"slot"+i, // C03 快速槽標示
      zh:(i===(G.quickSlot||0)?"⚡":"")+"存檔 "+(i+1)+"　"+s}));
    const top=box.by+66,bottom=box.by+box.bh-70;
    if(UI.H<520&&!UI.portrait){ // B1 10槽雙欄5列
      const lineH=Math.min(54,(bottom-top)/5);
      drawMenuItems(slots,G.menuIndex,box.bx+70,top+lineH/2,lineH,17,
        {cols:2,colW:(box.bw-60)/2});
    }else{
      const lineH=Math.min(52,(bottom-top)/10);
      drawMenuItems(slots,G.menuIndex,box.bx+78,top+lineH/2,lineH,
        Math.min(22,lineH*0.5),{colW:box.bw-96});
    }
    if(G.textEntry&&G.textEntry.kind==="save")
      drawTextEntry(box,"存檔名稱");
    menuText(scr==="save"?"點選存檔格儲存":"點選存檔格讀取",
      box.bx+box.bw-16,box.by+box.bh-36,14,"#9a9a9a","right");
    drawBackButton(box,"← 返回");
    drawMenuMessage(box);
  }else if(scr==="game"){
    renderGameUI(false);
    if(G.getPsychedT>0){
      // Get Psyched! 原版圖 pic131 -> 繁中「準備戰鬥！」
      const bw=Math.min(UI.W*0.7,460),bh=bw*0.22;
      const bx=(UI.W-bw)/2,by=UI.view.y+UI.view.h*0.36;
      c.fillStyle="rgba(0,0,0,0.75)";c.fillRect(bx,by,bw,bh);
      c.strokeStyle="#a80000";c.lineWidth=3;c.strokeRect(bx,by,bw,bh);
      menuText("準備戰鬥！",UI.W/2,by+bh/2,bh*0.52,"#ffcf54","center",true);
    }
    if(G.borderColor!=null){c.strokeStyle=VGA16[G.borderColor];
      c.lineWidth=8;c.strokeRect(4,4,UI.W-8,UI.H-8);} // round21 Tab+B
    if(G.demo){ // C31 標籤避觸控 ESC 區並註明退出方式
      const lab="示範模式（按任意鍵返回）";
      menuText(lab,UI.touch?UI.W/2+70:UI.W/2,26,
        fitSize(lab,UI.W*0.8,18),"#ffff54","center",true);}
  }
}
// ---------- 資產預載（資料夾版 image/sound；空間版內嵌等效）----------
const ASSETS={mode:(window.ASSET_MODE||"embedded"),imagesLoaded:0,imagesTotal:0,
  soundsLoaded:0,soundsTotal:0,errors:[],source:"embedded-generated",
  manifestImages:0,manifestSounds:0};
function preloadAssets(){ // B60 誠實回報：引擎由內嵌原版資料生成，未載入 image/sound 檔案
  ASSETS.source="embedded-generated";
  ASSETS.imagesTotal=S.walls.length+S.sprites.length+S.pics.length;
  ASSETS.imagesLoaded=ASSETS.imagesTotal; // 實際生成數
  ASSETS.soundsTotal=S.digi.length;ASSETS.soundsLoaded=S.digi.length;
  if(window.ASSET_MANIFEST){
    ASSETS.manifestImages=(window.ASSET_MANIFEST.images||[]).length;
    ASSETS.manifestSounds=(window.ASSET_MANIFEST.sounds||[]).length;
  }
}
// ---------- 主迴圈 ----------
let lastT=0;
function loop(t){
  requestAnimationFrame(loop);
  const rawDt=Math.min(0.25,(t-lastT)/1000||0.016);lastT=t;
  G.fpsCount++;G.fpsTimer+=rawDt;
  if(G.fpsTimer>=0.5){G.fps=Math.round(G.fpsCount/G.fpsTimer);
    G.fpsCount=0;G.fpsTimer=0;}
  // 固定步進70Hz（原版tic率）：累積器消化，落後超過5步丟棄防螺旋；
  // 旋轉/移動節奏與顯示幀率解耦，減少頓挫閃爍感（round5）
  G.acc=(G.acc||0)+rawDt;
  let steps=0;
  while(G.acc>=1/70&&steps<10){update(1/70);G.acc-=1/70;steps++;}
  if(steps===10)G.acc=0;
  G.frameId=(G.frameId||0)+1; // B13
  // B15 動態解析度：fps 持續低降 glScale、穩定緩升（每2秒評估）
  G.dynResT=(G.dynResT||0)+rawDt;
  if(G.dynResT>2&&G.screen==="game"){
    G.dynResT=0;
    // round18 動態解析度遲滯：連續2次低fps才降、連續4次高fps才升，
    // 觸控轉向/搖桿進行中不 resize（canvas重設=閃一幀），防升降震盪閃爍
    const fps=G.fps||60;let ns=UI.glScale||1;
    G.dynLow=fps<28?(G.dynLow||0)+1:0;
    G.dynHigh=fps>55?(G.dynHigh||0)+1:0;
    if(G.dynLow>=2){ns=Math.max(0.55,ns-0.15);G.dynLow=0;}
    else if(G.dynHigh>=4){ns=Math.min(1,ns+0.1);G.dynHigh=0;}
    const touching=typeof TOUCH!=="undefined"&&(TOUCH.lookId!=null||TOUCH.joyId!=null);
    if(Math.abs(ns-(UI.glScale||1))>0.01&&!touching){UI.glScale=ns;computeLayout();}
  }
  if(G.screen==="game"&&!G.glLost){render3D();G.glClearedKey=null;}
  else if(G.screen==="pause"&&G.pauseDirty&&!G.glLost){
    render3D();G.pauseDirty=false;G.glClearedKey=null;}
  else if(gl&&!G.glLost){ // B7 選單只在尺寸/畫面變化時 clear 一次
    const key=G.screen+"|"+glCanvas.width+"x"+glCanvas.height;
    if(G.glClearedKey!==key){G.glClearedKey=key;
      gl.viewport(0,0,glCanvas.width,glCanvas.height);
      gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);}
  }
  drawScreen();
  drawMinimap(); // round18 獨立小 canvas 雷達（自帶簽章，未變不重繪）
}
function init(){
  try{
    loadSettings();
    // B67：必要全域表檢查（tables.js 載入失敗即報錯，不進標題才發現全空）
    if(!Object.keys(STATIC_DEFS).length||!Object.keys(ENEMY_CODE_MAP).length||
       !Object.keys(DIGI_MAP).length||!Object.keys(BOSS_TYPES).length)
      throw new Error("遊戲資料表載入失敗（tables.js）");
    loadEmbedded();
    computeLayout();
    if(!initGL())return;
    preloadAssets();
    G.screen="title";
    requestAnimationFrame(loop);
  }catch(err){
    showFatal("遊戲載入失敗，請重新整理頁面。"+(err&&err.message||err)); // B68
    console.error(err);
  }
}
window.addEventListener("error",e=>{
  if(G.screen==="boot")showFatal("遊戲載入失敗，請重新整理頁面。"); // B68
});
// 測試 hook（自動化試玩用，遊戲畫面無作弊面板）
window.__WOLF_GAME__={G,P,S,UI,ASSETS,loadLevel,newGame,startLevel,exitLevel,
  nextLevel,playerShoot,useAction,raycastWorld,playerEye,playerAimDir,
  damagePlayer,damageEnemy,enemyCanSeePlayer,losClear,model8,model4,modelSingle,
  enemyShoot,updateEnemy,updateProjectiles,sightPlayer,firstSighting,tryWalk,
  selectChaseDir,selectDodgeDir,selectPathDir,enemyAreaConnected,SFX_LOG,sfx,updateDoors,menuActivate,menuBack,menuMove,handleMenuClick,
  handleFunctionKey,canSaveNow,inTransition,stopAllSfx,QUIT_MSGS,CONTROL_ACTIONS,
  storageAvailable,saveSlotsInfo,startDemo,finishDemo,loadHighScores,insertHighScore,qualifiesHighScore,saveChecksum,soundPriority,JUKEBOX,MUSIC_UNUSED,setEpisodeEnd,setGameOver,confirmTextEntry,cancelTextEntry,doorInFront,applyPickup,accumulateEpisodeTotals,update,updateDemo,
  computeLayout,saveGame,loadGame,touchLookFactor,doorAABB,updateAttack,clearAttack,fireWeapon,findPath,exitDemo,
  touchButtons,escButton,inEscButton,nearestTouchButton,joyAnalog,toggleMinimap,applyMliCheat,checkMliCheat,cheatItems,applyCheat,drawCheatMenu,minimapGeom,minimapProject,drawMinimap,MINIMAP_RANGE,switchWeapon,cycleWeapon,switchPrevWeapon,modelStatic,modelIoU,playerHeight,adjustSetting,clearInputs,clearConfirms,autoPauseOnHide,TOUCH,
  KEY_ACTIONS,KEY_DEFAULTS,get KEYBINDS(){return KEYBINDS;},bindKey,resetKeybinds,actionDown,keyLabel,controlLines,requestMouseLock,HELD_CODES,HELD_MOUSE,
  MUSIC,MUSIC_NAMES,LEVEL_SONGS,parseIMF,decodeAllMusic,startMusic,stopMusic,Opl2,ImfPlayer,
  updateMusic,desiredMusic,musicRMS,
  warp:(x,z,yaw,pitch)=>{P.x=x;P.z=z;if(yaw!=null)P.yaw=yaw;
    if(pitch!=null)P.pitch=pitch;},
  aimAt:(x,y,z)=>{const dx=x-P.x,dz=z-P.z;
    P.yaw=Math.atan2(dx,-dz);
    P.pitch=Math.atan2(y-(P.eye+P.jumpY),Math.hypot(dx,dz));},
  counts:()=>({walls:S.walls.length,sprites:S.sprites.length,
    maps:S.maps.length,pics:S.pics.filter(p=>p.idx).length,digi:S.digi.length}),
};
// init() 由 index.html 在 tables.js 載入後呼叫
