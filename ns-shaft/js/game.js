"use strict";
/* NS-SHAFT 1.3J HTML 重製
   規則常數皆來自 NSSHAFT.exe 靜態反組譯（見證據台帳），原版程式未執行。
   計時器名義 40ms/tick（SetTimer 0x28 @0x4026c9），Win95 實機投遞 54.925ms（見主迴圈註解）。 */
const $=s=>document.querySelector(s);
const canvas=$("#game"),ctx=canvas.getContext("2d");
ctx.imageSmoothingEnabled=false;
/* 繪製超取樣（平台適配）：canvas 內部以邏輯座標的 RS 倍繪製再由瀏覽器平滑縮放，
   避免非整數縮放+pixelated 造成捲動時像素忽寬忽窄的閃爍（張書維回報「畫面不自然」根因之一） */
const RS=Math.min(3,Math.max(2,Math.round(window.devicePixelRatio||1)));
/* 手機豎版版面（平台適配，張書維指定比照爆爆王：右側資訊欄改畫面底下一排，
   主畫面拉到豎版寬度最大；桌機與手機橫版維持原版 634x436 版面不動） */
const portraitMQ=window.matchMedia("(orientation: portrait) and (pointer: coarse)");
let portraitLayout=false;
const PORTRAIT_W=464,PORTRAIT_H=500,INFO_Y=436; // 主畫面 464x436 + 底下資訊排 64px
const titleCanvas=$("#title-canvas"),tctx=titleCanvas.getContext("2d");
tctx.imageSmoothingEnabled=false;

const IMG={};
for(const n of ["sprite","sprite_alpha","background","frame","title","about"]){
  const im=new Image();im.src="image/"+n+".png";IMG[n]=im;
}
const SND_NAMES={107:"107_land_normal",108:"108_land_conveyor",109:"109_land_spring",110:"110_spike",111:"111_land_flip",112:"112_death_fall",113:"113_death_life",114:"114_rank_in",115:"115_pause"};
const SND={};
for(const id in SND_NAMES){const a=new Audio("sound/"+SND_NAMES[id]+".wav");a.preload="auto";SND[id]=a;}

/* ---------- 設定與紀錄（原版 NSSHAFT.INI，HTML 版用 localStorage） ---------- */
const SAVE_KEY="ns-shaft-13j";
function defaultRecords(){return [0,1,2].map(()=>[5,4,3,2,1].map(f=>({floor:f,name:"NAGI-P SOFT"})));}
let save={difficulty:2,floorFlag:7,music:1,sound:1,fast:0,records:defaultRecords(),lastName:"NAGI-P SOFT",regName:"",regId:""};
try{const s=JSON.parse(localStorage.getItem(SAVE_KEY));if(s&&s.records)save=Object.assign(save,s);}catch(e){}
function persist(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(save));}catch(e){}}
window.addEventListener("beforeunload",persist);

/* ---------- 原版亂數 LCG（0x401000，種子 GetTickCount @0x402620） ---------- */
let rngSeed=(Date.now()&0xffffffff)|0;
function rand(){rngSeed=(Math.imul(rngSeed,0x41c64e6d)+0x3039)|0;return (rngSeed>>>16)&0x7fff;}

/* ---------- 遊戲狀態 ---------- */
// mode: 0 遊玩, 1 標題, 3 暫停（原版 +0x1154）
// alive: 0=1人, 3=2人皆存活, 1=只剩1P, 2=只剩2P（原版 +0x1310）
const G={
  mode:1,alive:0,anim:0,bgOff:0,bgCount:0,
  floor:1,floorFrac:0,dispFloor:1,digitAnim:0,
  keys:0, // bit0 左 bit1 右 bit2 Z bit3 X（原版 +0x12ec）
  players:[],platforms:[],lastDeathSound:0,titleTick:0,
};
function newPlayer(){return{x:0,y:352,dir:0,vy:0,hurt:0,plat:7,life:0,air:0};}
G.players=[newPlayer(),newPlayer()];
/* 繪製插值（平台適配，不改邏輯）：邏輯 tick 維持原版節奏，繪製時在前一 tick 與
   目前 tick 的位置之間依時間比例插值，讓 60Hz 螢幕上每幀位移均勻（舊版離散繪製
   每幀位移為 0 或 8px 交替跳動，是「畫面不自然」的根因）。碰撞/計分仍以邏輯 tick 為準。 */
let prevSnap=null;
function snapshot(){
  return {players:G.players.map(p=>({x:p.x,y:p.y})),
          platforms:G.platforms.map(p=>({x:p.x,y:p.y,type:p.type})),
          bgOff:G.bgOff};
}
function snapRender(){prevSnap=snapshot();}
function lerpPos(prev,cur,alpha,maxDelta){
  if(!prev||alpha>=1)return cur;
  const d=cur-prev;
  if(Math.abs(d)>maxDelta)return cur; // 瞬移（重生/開始/死亡）不插值
  return prev+d*alpha;
}
function renderPositions(alpha){
  const snap=(alpha<1&&prevSnap)?prevSnap:null;
  const players=G.players.map((p,i)=>snap?{
    x:lerpPos(snap.players[i].x,p.x,alpha,24),
    y:lerpPos(snap.players[i].y,p.y,alpha,64)}:{x:p.x,y:p.y});
  const platforms=G.platforms.map((p,i)=>{
    const q=snap&&snap.platforms[i];
    if(!q||q.type!==p.type)return{x:p.x,y:p.y};
    return{x:lerpPos(q.x,p.x,alpha,16),y:lerpPos(q.y,p.y,alpha,16)};
  });
  let bgOff=G.bgOff;
  if(snap){
    let d=G.bgOff-snap.bgOff;
    if(d<-64)d+=128; // bgOff 128 循環
    if(Math.abs(d)<=16)bgOff=snap.bgOff+d*alpha;
  }
  return{players,platforms,bgOff};
}

/* 平台種類生成（0x40377f）：k=min(難易度+樓層/40-1,4)，r=rand%(30-6k) */
function genType(){
  let k=save.difficulty+Math.floor(G.floor/40)-1;if(k>4)k=4;
  const r=rand()%(30-6*k),flag=save.floorFlag;
  if(r===0&&(flag&1))return 2;
  if(r===1&&(flag&1))return 1;
  if(r>=2&&r<=5)return 4;
  if(r>=6&&r<=7&&(flag&2))return 3;
  if(r>=8&&r<=9&&(flag&4))return 5;
  return 0;
}
function genX(){return 16+(rand()%19)*16;} // 0x40375a
/* 平台初始化（0x4035e1）：7 個隨機平台間隔 48px + 起始平台 + 左右牆 */
function initPlatforms(){
  G.platforms=[];
  for(let i=0;i<7;i++)G.platforms.push({type:genType(),x:genX(),y:16+i*48,state:0,aux:0});
  G.platforms.push({type:0,x:160,y:352,state:0,aux:0});
  G.platforms.push({type:6,x:0,y:0,state:0,aux:0});
  G.platforms.push({type:6,x:400,y:0,state:0,aux:0});
}
function startGame(twoPlayer){
  G.alive=twoPlayer?3:0;
  initPlatforms();
  const p1=G.players[0],p2=G.players[1];
  p1.x=200;p2.x=152;
  if(!twoPlayer)p1.x-=24;
  p1.y=p2.y=320;p1.dir=p2.dir=0;p1.plat=p2.plat=7;
  p1.life=p2.life=12;p1.air=p2.air=0;p1.hurt=p2.hurt=0;p1.vy=p2.vy=0;
  G.anim=0;G.keys=0;G.bgOff=0;G.bgCount=0;G.floor=1;G.floorFrac=0;G.dispFloor=1;G.digitAnim=0;
  G.mode=0;
  snapRender();
  $("#title-dialog").style.display="none";
  $("#touch2").classList.toggle("playing2",twoPlayer);
  updateMenu();
  if(save.music)bgmPlay();
  draw();
}
function toTitle(){
  bgmStop();
  G.mode=1;snapRender();G.players[0].y=G.players[1].y=352;
  $("#title-dialog").style.display="";
  $("#touch2").classList.remove("playing2");
  updateMenu();drawTitle();draw();
}

/* ---------- 音效（0x406cfd：107-111 受死亡音效後 1 秒節流） ---------- */
function playSound(id,markDeath){
  if(!save.sound)return;
  const now=performance.now();
  if(id<=111&&now<=G.lastDeathSound+1000)return;
  const a=SND[id];if(!a)return;
  try{a.currentTime=0;const p=a.play();if(p)p.catch(()=>{});}catch(e){}
  if((id===112||id===113)&&markDeath)G.lastDeathSound=now;
}

/* ---------- BGM：BGM.MID 音符以 WebAudio 合成（音高/節奏照原檔，音色近似） ----------
   原版時機（MCI）：開始/暫停恢復/音樂開關開啟時播放（0x408358/0x4084db/0x4088cb），
   暫停/中止/死亡/關閉音樂時停止，播完由 MM_MCINOTIFY 重播（0x402fcf）；標題無 BGM。 */
let audioCtx=null,bgmTimer=null,bgmNodes=[],bgmStartAt=0,bgmPlaying=false,bgmMaster=null,bgmAnalyser=null;
function ensureAudio(){
  if(!audioCtx){
    try{
      audioCtx=new (window.AudioContext||window.webkitAudioContext)();
      // 主鏈：增益→壓縮→分析器→輸出（避免多聲道疊加破音，音量拉到可聽水準）
      bgmMaster=audioCtx.createGain();bgmMaster.gain.value=0.9;
      const comp=audioCtx.createDynamicsCompressor();
      comp.threshold.value=-18;comp.ratio.value=8;
      bgmAnalyser=audioCtx.createAnalyser();bgmAnalyser.fftSize=2048;
      bgmMaster.connect(comp);comp.connect(bgmAnalyser);bgmAnalyser.connect(audioCtx.destination);
    }catch(e){audioCtx=null;}
  }
  if(audioCtx&&audioCtx.state==="suspended")return audioCtx.resume().catch(()=>{});
  return Promise.resolve();
}
function bgmStop(){
  bgmPlaying=false;
  if(bgmTimer){clearTimeout(bgmTimer);bgmTimer=null;}
  for(const n of bgmNodes){try{n.stop();}catch(e){}}
  bgmNodes=[];
}
function bgmPlay(){
  if(bgmPlaying||!window.NS_BGM)return;
  bgmPlaying=true;
  ensureAudio().then(()=>{
    if(!bgmPlaying||!audioCtx){bgmPlaying=false;return;}
    startBgmLoop();
  });
}
function startBgmLoop(){
  const secPerTick=(window.NS_BGM.tempo/1e6)/window.NS_BGM.division;
  const totalSec=window.NS_BGM.endTick*secPerTick;
  const scheduleLoop=(startAt)=>{
    if(!bgmPlaying)return;
    let tick=0;
    for(const [dt,dur,ch,pitch,vel] of window.NS_BGM.notes){
      tick+=dt;
      const t=startAt+tick*secPerTick,d=Math.max(0.05,dur*secPerTick);
      if(ch===9){ // 鼓組：噪聲
        const len=Math.min(0.2,d);
        const buf=audioCtx.createBuffer(1,audioCtx.sampleRate*len,audioCtx.sampleRate);
        const data=buf.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);
        const src=audioCtx.createBufferSource();src.buffer=buf;
        const f=audioCtx.createBiquadFilter();f.type=pitch<40?"lowpass":"highpass";f.frequency.value=pitch<40?300:6000;
        const g=audioCtx.createGain();g.gain.value=vel/127*0.4;
        src.connect(f).connect(g).connect(bgmMaster);
        src.start(t);bgmNodes.push(src);
      }else{
        const o=audioCtx.createOscillator();
        o.type=ch===3?"triangle":(ch===1?"sine":"square");
        o.frequency.value=440*Math.pow(2,(pitch-69)/12);
        const g=audioCtx.createGain();
        const v=vel/127*(ch===0?0.14:0.24);
        g.gain.setValueAtTime(v,t);
        g.gain.exponentialRampToValueAtTime(0.0001,t+d);
        o.connect(g).connect(bgmMaster);
        o.start(t);o.stop(t+d+0.02);bgmNodes.push(o);
      }
    }
    bgmTimer=setTimeout(()=>{bgmNodes=[];scheduleLoop(startAt+totalSec);},Math.max(0,(startAt+totalSec-audioCtx.currentTime-1)*1000));
  };
  scheduleLoop(audioCtx.currentTime+0.05);
}

/* ---------- 平台捲動與回收（0x4053e3） ---------- */
function scrollPlatforms(speed){
  for(const p of G.platforms){
    if(p.type===6){ // 牆：32px 循環
      if(p.y-speed<=-32)p.y+=32-speed;else p.y-=speed;
    }else if(p.y+speed<=-16){
      G.bgCount=(G.bgCount+1)%4;
      p.type=genType();p.x=genX();p.y+=384-speed;p.state=0;
    }else p.y-=speed;
  }
}
function overlap(a,b){return Math.abs(a.y-b.y)<32&&Math.abs(a.x-b.x)<24;}
/* 站立平台效果（0x4056a8）：輸送帶/彈簧/翻轉地板 */
function platformEffects(){
  for(let i=0;i<8;i++){
    const p=G.platforms[i];
    if(p.type===1||p.type===2){ // 輸送帶：1 向左 4px，2 向右 4px
      for(let pi=0;pi<2;pi++){
        const pl=G.players[pi];
        if(!playerActive(pi)||pl.air!==0||pl.plat!==i)continue;
        pl.x+=p.type===2?4:-4;
        if(G.alive===3&&overlap(G.players[0],G.players[1])){
          const other=G.players[1-pi];
          other.x=pl.x+(p.type===2?24:-24);
        }
      }
    }else if(p.type===3){ // 跳躍台（彈簧）
      p.state+=p.aux;
      if(p.state===-8)p.aux=2;
      else if(p.state===0)p.aux=0;
      else if(p.state===4){
        p.aux=-12;
        for(let pi=0;pi<2;pi++){
          const pl=G.players[pi];
          if(playerActive(pi)&&pl.air===0&&pl.plat===i){pl.air=1;pl.vy=6;}
        }
      }
      let standing=false;
      for(let pi=0;pi<2;pi++){
        const pl=G.players[pi];
        if(playerActive(pi)&&pl.air===0&&pl.plat===i){standing=true;pl.y=p.y+p.state-32;}
      }
      if(standing){p.state=4;p.aux=0;
        for(let pi=0;pi<2;pi++){
          const pl=G.players[pi];
          if(playerActive(pi)&&pl.air===0&&pl.plat===i)pl.y=p.y+p.state-32;
        }
      }
    }else if(p.type===5){ // 翻轉地板：踩到後計時翻轉
      if(p.aux!==0){
        if(p.state<17)p.state++;
        else{p.aux=0;p.state=0;}
      }
    }
  }
}
function playerActive(i){
  if(G.alive===0)return i===0;
  if(G.alive===3)return true;
  if(G.alive===1)return i===0;
  return i===1; // alive===2
}
function activeRange(){ // 原版迴圈範圍
  const start=G.alive===2?1:0,end=(G.alive&2)>>1;
  const r=[];for(let i=start;i<=end;i++)r.push(i);return r;
}
/* 碰撞（0x405225）：腳部矩形 x+20..x+44, y+2vy+32..y+33 */
function collision(pi){
  const pl=G.players[pi];
  const l=pl.x+20,r=pl.x+44,t=pl.y+2*pl.vy+32,b=pl.y+33;
  for(let i=0;i<8;i++){
    const p=G.platforms[i];
    let pt=p.y,ph=1;
    if(p.type===3){pt=p.y+p.state;ph=(p.state+8<1)?12:1;}
    else if(p.type===5&&p.state>2)continue;
    if(l<p.x+96&&p.x<r&&t<pt+ph&&pt<b)return i;
  }
  return -1;
}
function ceilingHit(pi,speed){
  const pl=G.players[pi];
  playSound(110,false);
  pl.life-=5;pl.hurt=16;
  pl.y=Math.floor(speed/2)+4;pl.vy=-Math.floor(speed/2);
  if(G.alive===3&&overlap(G.players[0],G.players[1])){
    const other=G.players[1-pi];
    other.y=pl.y+32;other.vy=pl.vy;other.air=1;
  }
}
function gameOver(soundId){
  G.mode=2;
  bgmStop();
  playSound(soundId,false);
  const finish=()=>toTitle();
  if(G.alive===0){ // 1人模式才登錄最佳5（0x405d19/0x407e7f）
    const rec=save.records[save.difficulty-1];
    if(G.floor>rec[4].floor){
      playSound(114,false);
      showNameDialog(name=>{
        save.lastName=name;
        let pos=4;while(pos>0&&G.floor>rec[pos-1].floor)pos--;
        rec.splice(pos,0,{floor:G.floor,name});rec.length=5;
        persist();finish();
      });
      draw();return;
    }
  }
  finish();
}
function playerDeath(pi,soundId){
  if(G.alive===3){
    playSound(soundId,true);
    G.alive&=~(pi+1); // 清除存活位元：1P=1, 2P=2
    updateMenu();
  }else{
    if(soundId===113)G.players[pi].hurt=1;
    gameOver(soundId);
  }
}

/* ---------- 主更新（0x405d9f，40ms/tick） ---------- */
function tickPlay(){
  prevSnap=snapshot();
  const p1=G.players[0],p2=G.players[1];
  if(G.alive!==2){
    if(G.keys&1){p1.x-=8;p1.dir=-1;}
    else if(G.keys&2){p1.x+=8;p1.dir=1;}
    else p1.dir=0;
  }
  if(G.alive&2){
    if(G.keys&4){p2.x-=8;p2.dir=-1;}
    else if(G.keys&8){p2.x+=8;p2.dir=1;}
    else p2.dir=0;
  }
  if(G.alive===3&&overlap(p1,p2)){
    p1.x-=(p1.dir-p2.dir)*4;
    p2.x-=(p2.dir-p1.dir)*4;
  }
  G.anim=(G.anim+1)%8;
  platformEffects();
  for(const pi of activeRange()){
    const pl=G.players[pi];
    if(pl.x<0){
      pl.x=0;
      if(G.alive===3&&overlap(p1,p2))G.players[1-pi].x=24;
    }else if(pl.x>352){
      pl.x=352;
      if(G.alive===3&&overlap(p1,p2))G.players[1-pi].x=328;
    }
  }
  // 捲動速度（0x406151）：難易度+2+((樓層/20+餘數)/4)
  const t=Math.floor(G.floor/20)+G.floorFrac;
  const speed=save.difficulty+2+(t>>2);
  G.floorFrac=t%4;
  scrollPlatforms(speed);
  p1.y-=speed;p2.y-=speed;
  G.bgOff+=Math.floor(speed/2);
  if(G.bgOff>=128){G.floor++;G.bgOff-=128;}

  for(const pi of activeRange()){
    if(G.mode!==0)return; // 已結束
    const pl=G.players[pi];
    if(pl.air===0){
      const hit=collision(pi);
      if(hit===-1||pl.y<4){
        pl.air=1;pl.vy=-1;
        if(pl.y<4)ceilingHit(pi,speed);
      }
    }else{
      pl.y-=pl.vy*2;
      if(G.alive===3&&overlap(p1,p2)){
        const other=G.players[1-pi];
        if(pl.vy<0){
          pl.y=other.y-32;
          if(other.air===0)pl.vy=0;
          else{const tmp=pl.vy;pl.vy=other.vy;other.vy=tmp;other.air=1;}
        }else{
          other.y=pl.y-32;
          const tmp=pl.vy;pl.vy=other.vy;other.vy=tmp;other.air=1;
        }
      }
      if(pl.y<4)ceilingHit(pi,speed);
      const hit=collision(pi);
      if(hit!==-1&&pl.vy<0){
        pl.air=0;pl.vy=0;pl.y=G.platforms[hit].y-32;
        if(G.alive===3&&overlap(p1,p2)){
          const other=G.players[1-pi];other.y=pl.y-32;other.vy=0;
        }
        pl.plat=hit;
        const type=G.platforms[hit].type;
        if(type===3)playSound(109,false);
        else if(type===1||type===2)playSound(108,false);
        else if(type===4){playSound(110,false);pl.hurt=16;pl.life-=6;}
        else if(type===5){playSound(111,false);G.platforms[hit].aux=1;}
        else playSound(107,false);
        if(pl.life<12)pl.life++;
      }else pl.vy--;
    }
    if(pl.y+2*pl.vy>=352){playerDeath(pi,112);if(G.mode!==0)return;}
    else if(pl.life<=0){playerDeath(pi,113);if(G.mode!==0)return;}
  }
  if(p1.hurt>0)p1.hurt--;
  if(p2.hurt>0)p2.hurt--;
  // 樓層數字滾動（0x404d68）
  if(G.dispFloor!==G.floor){
    G.digitAnim++;
    if(G.digitAnim===9){G.digitAnim=0;G.dispFloor++;}
  }
}
function tickTitle(){
  prevSnap=snapshot();
  G.anim=(G.anim+1)%8;
  platformEffects();
  scrollPlatforms(2);
  G.bgOff++;if(G.bgOff>=128)G.bgOff-=128;
}

/* ---------- 繪圖（座標照原版 BitBlt 參數） ---------- */
function blit(img,sx,sy,w,h,dx,dy){ctx.drawImage(img,sx,sy,w,h,dx,dy,w,h);}
function drawPlayer(pi,pos){
  const pl=G.players[pi];
  if(G.alive===2&&pi===0&&pl.hurt<=0)return;
  if(G.alive===1&&pi===1&&pl.hurt<=0)return;
  const frame=G.anim%4,hurtOdd=(pl.hurt%2)===1;
  let sx,sy;
  if(pl.air===0){
    if(pl.dir===0){sx=256;sy=(pl.hurt%2)*32+pi*160;}
    else{sx=frame*32+(hurtOdd?128:0);sy=(pl.dir+1)*16+pi*160;}
  }else{
    sx=frame*32+(hurtOdd?128:0);sy=(pl.dir+1)*32+64+pi*160;
  }
  blit(IMG.sprite_alpha,sx,sy,32,32,pos.x+16,pos.y);
}
function drawLife(pi,dx,dy){
  const pl=G.players[pi];
  const dead=(G.alive===2&&pi===0)||(G.alive===1&&pi===1);
  if(dead)blit(IMG.sprite_alpha,128,352,96,16,dx,dy);
  else blit(IMG.sprite,384,Math.max(0,Math.min(12,pl.life))*16,96,16,dx,dy);
}
function drawFloorDigits(x,ndigits){
  let div=Math.pow(10,ndigits-1);
  for(let i=0;i<ndigits;i++){
    const d=Math.floor(G.dispFloor/div)%10;
    const nextD=Math.floor((G.dispFloor+1)/div)%10;
    const roll=(G.dispFloor!==G.floor&&d!==nextD)?G.digitAnim*4:0;
    blit(IMG.sprite,480,d*32+roll,30,32,x+i*30,16);
    div/=10;
  }
}
/* 豎版底下資訊排：內容與原版右側欄完全相同（標誌/難易度/紀錄/PAUSE/ABORT），
   只是把 frame.png 右側欄的圖塊橫向重排到主畫面下方，不增不減資訊 */
function drawPortraitInfo(){
  const y=INFO_Y;
  // 資訊排底紋：取原版右側欄空白岩石紋理平鋪
  for(let x=0;x<PORTRAIT_W;x+=170)ctx.drawImage(IMG.frame,464,196,170,64,x,y,170,64);
  ctx.fillStyle="#555";ctx.fillRect(0,y,PORTRAIT_W,2);
  const blitS=(img,sx,sy,w,h,dx,dy,dw,dh)=>ctx.drawImage(img,sx,sy,w,h,dx,dy,dw,dh);
  // NS-SHAFT 標誌 + NAGI-P SOFT（frame 座標 x470-616,y22-74）
  blitS(IMG.frame,470,22,146,52,2,y+13,108,38);
  // DIFFICULTY:（x462-592,y90-112）+ 難易度標籤
  blitS(IMG.frame,462,90,130,22,116,y+7,94,16);
  blitS(IMG.sprite,(save.difficulty-1)*100,384,100,16,116,y+29,94,15);
  // RECORD:（x462-556,y140-162）+ 地下XXXX階
  blitS(IMG.frame,462,140,94,22,216,y+5,90,21);
  blitS(IMG.frame,510,162,34,18,216,y+29,28,15);
  const best=save.records[save.difficulty-1][0].floor;
  let div=1000;
  for(let i=0;i<4;i++){
    const d=Math.floor(best/div)%10;
    blitS(IMG.sprite,272,224+d*14,13,14,246+i*11,y+30,11,14);
    div/=10;
  }
  blitS(IMG.frame,594,162,22,18,292,y+29,20,15);
  // PAUSE / ABORT 圖示（可點，座標見 pointerdown 豎版分支）
  blitS(IMG.frame,510,300,52,50,330,y+9,50,46);
  blitS(IMG.frame,508,364,56,44,392,y+12,52,41);
}
function draw(alpha){
  if(alpha===undefined)alpha=1;
  if(!IMG.frame.complete||!IMG.sprite.complete)return;
  ctx.setTransform(RS,0,0,RS,0,0);
  ctx.imageSmoothingEnabled=false;
  const rp=renderPositions(alpha);
  if(portraitLayout)ctx.drawImage(IMG.frame,0,0,PORTRAIT_W,436,0,0,PORTRAIT_W,436);
  else ctx.drawImage(IMG.frame,0,0);
  // 遊玩區 (24,64) 416x352
  ctx.save();ctx.beginPath();ctx.rect(24,64,416,352);ctx.clip();ctx.translate(24,64);
  if(save.fast){ctx.fillStyle="#000";ctx.fillRect(16,0,384,352);}
  else{
    for(let ty=-128;ty<352;ty+=128)
      for(let tx=16;tx<400;tx+=128)
        ctx.drawImage(IMG.background,tx,ty+(rp.bgOff%128));
  }
  const frame=G.anim%4;
  G.platforms.forEach((p,i)=>{
    const q=rp.platforms[i];
    if(p.type===0)blit(IMG.sprite,288,0,96,16,q.x,q.y);
    else if(p.type===1)blit(IMG.sprite,288,80+frame*16,96,16,q.x,q.y);
    else if(p.type===2)blit(IMG.sprite,288,16+frame*16,96,16,q.x,q.y);
    else if(p.type===3)blit(IMG.sprite,384,304+Math.floor(p.state/2)*24,96,16-p.state,q.x,q.y+p.state);
    else if(p.type===4)blit(IMG.sprite_alpha,384,368,96,32,q.x,q.y-16);
    else if(p.type===5)blit(IMG.sprite_alpha,288,144+Math.floor(p.state/3)*36,96,36,q.x,q.y-10);
    else if(p.type===6)blit(IMG.sprite,512,0,16,384,q.x,q.y);
  });
  blit(IMG.sprite_alpha,0,368,384,16,16,0); // 頂部尖刺
  // HUD（遊玩區座標）
  const two=(G.alive!==0);
  if(!two){
    blit(IMG.sprite_alpha,224,352,45,14,73,16);       // LIFE
    drawLife(0,48,32);
    blit(IMG.sprite_alpha,128,320,68,32,196,16);      // 地下
    drawFloorDigits(264,4);
    blit(IMG.sprite_alpha,200,320,36,32,384,16);      // 階
  }else{
    blit(IMG.sprite_alpha,236,336,26,14,32,16);       // 2P
    blit(IMG.sprite_alpha,224,352,45,14,64,16);
    drawLife(1,24,32);
    blit(IMG.sprite_alpha,236,320,26,14,352,16);      // 1P
    blit(IMG.sprite_alpha,224,352,45,14,384,16);
    drawLife(0,344,32);
    blit(IMG.sprite_alpha,128,320,68,32,135,16);
    drawFloorDigits(203,3);
    blit(IMG.sprite_alpha,200,320,36,32,293,16);
  }
  if(G.mode===0||G.mode===3)for(const pi of activeRange())drawPlayer(pi,rp.players[pi]);
  if(G.mode===3)blit(IMG.sprite,0,320,128,48,144,144); // PAUSE
  ctx.restore();
  if(portraitLayout){drawPortraitInfo();return;}
  // 右側面板：難易度標籤 (512,116)、最佳紀錄數字 (543+i*13,165)
  blit(IMG.sprite,(save.difficulty-1)*100,384,100,16,512,116);
  const best=save.records[save.difficulty-1][0].floor;
  let div=1000;
  for(let i=0;i<4;i++){
    const d=Math.floor(best/div)%10;
    blit(IMG.sprite,272,224+d*14,13,14,543+i*13,165);
    div/=10;
  }
}

/* ---------- 標題對話框輪播（0x40788c：每 50ms，4 頁各 140 ticks） ---------- */
const DIFF_NAMES=["簡單","普通","困難"];
const DIFF_COLORS=["#ff7fff","#ffff7f","#7fffff"]; // 原版調色盤索引 fb/fe/fd（推定）
function registered(){return save.regName!==""&&save.regId!=="";}
function drawTitlePage(c,page){
  c.fillStyle="#000";c.fillRect(0,0,288,140);
  if(page===0){
    if(IMG.title.complete)c.drawImage(IMG.title,0,0);
    c.fillStyle="#fff";c.font="11px sans-serif";c.textBaseline="top";
    const s=registered()?("登錄使用者： "+save.regName):"未登錄： 本軟體為共享軟體";
    c.fillText(s,15,118);
  }else{
    const di=page-1;
    c.textBaseline="top";
    c.fillStyle=DIFF_COLORS[di];c.font="bold 13px sans-serif";
    c.fillText("最佳５　（難易度： "+DIFF_NAMES[di]+"）",48,16);
    c.font="13px sans-serif";
    const rec=save.records[di];
    for(let i=0;i<5;i++){
      const y=36+i*20;
      c.fillStyle="#fff";
      c.fillText((i+1)+" 位",16,y);
      const fs=String(rec[i].floor);
      c.fillText(fs,107-c.measureText(fs).width,y);
      c.fillText("階",107,y);
      c.fillText(rec[i].name,129,y);
    }
  }
}
function drawTitle(){
  const t=G.titleTick%560,page=Math.floor(t/140),within=t%140;
  if(within<14&&t>=14){ // 捲動轉場
    const off=within*10;
    drawTitlePage(tctx,page-1<0?3:page-1);
    const tmp=document.createElement("canvas");tmp.width=288;tmp.height=140;
    drawTitlePage(tmp.getContext("2d"),page);
    tctx.drawImage(tmp,0,140-off);
  }else drawTitlePage(tctx,page);
  $("#btn-register").style.display=registered()?"none":"";
}

/* ---------- 暫停/中止（0x408365 / 0x408536） ---------- */
function togglePause(){
  if(G.mode===0){
    G.mode=3;snapRender();bgmStop();playSound(115,false);
    $("#menu-pause").textContent="繼續(R)";
    draw();
  }else if(G.mode===3){
    G.mode=0;snapRender();playSound(115,false);
    $("#menu-pause").textContent="暫停(P)";
    if(save.music)bgmPlay();
    draw();
  }
}
function abortGame(){
  if(G.mode===0||G.mode===3){
    $("#menu-pause").textContent="暫停(P)";
    toTitle();
  }
}

/* ---------- 對話框（原版 Dialog 134/137/138/140/161/162） ---------- */
let modalCallback=null;
function showModal(title,bodyHTML,buttons){
  $("#modal-title").textContent=title;
  $("#modal-body").innerHTML=bodyHTML;
  const box=$("#modal-buttons");box.innerHTML="";
  for(const b of buttons){
    const btn=document.createElement("button");
    btn.textContent=b.label;if(b.def)btn.className="default";
    btn.onclick=()=>{hideModal();if(b.fn)b.fn();};
    box.appendChild(btn);
  }
  $("#modal").classList.remove("hidden");
  const first=$("#modal-body input");if(first){first.focus();first.select();}
}
function hideModal(){$("#modal").classList.add("hidden");}
function showNameDialog(cb){
  showModal("NS-SHAFT",
    "恭喜進入最佳５！\n請輸入名字：\n<input type=\"text\" id=\"name-input\" maxlength=\"20\">",
    [{label:"確定",def:true,fn:()=>cb(($("#name-input")||{}).value||save.lastName)}]);
  const inp=$("#name-input");if(inp)inp.value=save.lastName;
}
/* 共享軟體登錄驗證（0x407c5f / 0x407dc9）：7 字元，三組 mod36 檢查 */
function charVal(c){
  let v=c.charCodeAt(0);
  if(v>=97&&v<=122)v-=32;
  if(v>=65)v-=7;
  return v-48;
}
function verifyRegId(id){
  if(!id||id.length!==7)return false;
  const v=[...id].map(charVal);
  if(v.some(x=>x<0||x>35))return false;
  return (v[2]+v[5]*2+29)%36===v[0]
      && (v[1]+v[4]*2+29)%36===v[6]
      && (v[0]+v[6]*2+29)%36===v[3];
}
function showRegister(){
  showModal("共享軟體登錄",
    "NS-SHAFT 為共享軟體（¥500）。\n請輸入登錄名字與登錄 ID：\n名字<input type=\"text\" id=\"reg-name\">登錄 ID<input type=\"text\" id=\"reg-id\" maxlength=\"7\">",
    [{label:"?",fn:()=>showModal("NS-SHAFT","登錄 ID 由作者在收到共享軟體費用後發給。\n未登錄也可完整遊玩，僅標題畫面顯示共享軟體提示。",[{label:"確定",def:true,fn:showRegister}])},
     {label:"取消"},
     {label:"確定",def:true,fn:()=>{
       const name=$("#reg-name").value.trim(),id=$("#reg-id").value.trim();
       if(verifyRegId(id)){
         save.regName=name;save.regId=id;persist();drawTitle();
         showModal("NS-SHAFT","登錄完成。謝謝您的支持！",[{label:"確定",def:true}]);
       }else{
         showModal("NS-SHAFT 錯誤","登錄 ID 不正確。",[{label:"確定",def:true,fn:showRegister}]);
       }
     }}]);
}
function showClearBest(){
  showModal("清除最佳５",
    "<label><input type=\"radio\" name=\"cb\" value=\"3\" checked> 全部</label>"+
    "<label><input type=\"radio\" name=\"cb\" value=\"0\"> 簡單</label>"+
    "<label><input type=\"radio\" name=\"cb\" value=\"1\"> 普通</label>"+
    "<label><input type=\"radio\" name=\"cb\" value=\"2\"> 困難</label>",
    [{label:"取消"},{label:"確定",def:true,fn:()=>{
      const v=parseInt(document.querySelector("input[name=cb]:checked").value);
      const def=defaultRecords();
      if(v===3)save.records=def;else save.records[v]=def[v];
      persist();draw();drawTitle();
    }}]);
}
function showAbout(){
  showModal("版本資訊",
    "<img src=\"image/about.png\" alt=\"NS-SHAFT\">\n版本：1.3J\nHTML 重製版（原版 © NAGI-P SOFT 1996-1997）",
    [{label:"確定",def:true}]);
}
function showHowto(){
  showModal("玩法說明",
    "【目標】\n站在不斷上升的地板上，盡量往地下深處前進，不要掉出畫面下方，也不要被頂部尖刺刺到。\n\n"+
    "【操作】\n1P：← → 方向鍵移動\n2P：Z（左）／ X（右）\nESC：暫停／繼續\n手機：畫面下方左右觸控區移動\n\n"+
    "【地板種類】\n普通地板：安全站立，落地回復生命 1 格\n輸送帶：站上會被往左或往右帶動\n跳躍台：踩到會被彈起\n尖刺地板：落地扣生命（淨扣 5 格）\n翻轉地板：踩到後會翻轉消失\n頂部尖刺：碰到扣生命 5 格\n\n"+
    "【生命】\n生命共 12 格，落地回復 1 格（上限 12）。生命歸零或掉出下方即結束。\n1 人模式成績會登錄各難易度最佳５。",
    [{label:"確定",def:true}]);
}

/* ---------- 選單（原版 Menu 116，項目 40001-40017） ---------- */
function updateMenu(){
  const playing=(G.mode===0||G.mode===3);
  document.querySelectorAll("#menu-file button").forEach(b=>{
    const a=b.dataset.action;
    if(a==="start1"||a==="start2")b.disabled=playing;
    if(a==="pause"||a==="abort")b.disabled=!playing;
  });
  document.querySelectorAll("#menu-diff button").forEach(b=>b.disabled=playing);
  for(let i=1;i<=3;i++)
    document.querySelector(`[data-action=diff${i}]`).classList.toggle("checked",save.difficulty===i);
  for(const bit of [1,2,4])
    document.querySelector(`[data-action=floor${bit}]`).classList.toggle("checked",!!(save.floorFlag&bit));
  document.querySelector("[data-action=music]").classList.toggle("checked",!!save.music);
  document.querySelector("[data-action=sound]").classList.toggle("checked",!!save.sound);
  document.querySelector("[data-action=fast]").classList.toggle("checked",!!save.fast);
}
function menuAction(a){
  ensureAudio();
  if(a==="start1")startGame(false);
  else if(a==="start2")startGame(true);
  else if(a==="pause")togglePause();
  else if(a==="abort")abortGame();
  else if(a==="exit"){
    persist();
    showModal("NS-SHAFT","HTML 版無法直接關閉視窗，請直接關閉此分頁。\n設定與最佳５已保存。",[{label:"確定",def:true}]);
  }
  else if(a.startsWith("diff")){save.difficulty=parseInt(a[4]);persist();updateMenu();draw();}
  else if(a.startsWith("floor")){save.floorFlag^=parseInt(a[5]);persist();updateMenu();}
  else if(a==="music"){
    save.music^=1;persist();updateMenu();
    if(save.music&&G.mode===0)bgmPlay();else bgmStop();
  }
  else if(a==="sound"){save.sound^=1;persist();updateMenu();}
  else if(a==="fast"){save.fast^=1;persist();updateMenu();draw();}
  else if(a==="clearbest")showClearBest();
  else if(a==="howto")showHowto();
  else if(a==="about")showAbout();
}
document.querySelectorAll(".menu-title").forEach(btn=>{
  btn.addEventListener("click",e=>{
    e.stopPropagation();
    const menu=btn.parentElement,was=menu.classList.contains("open");
    document.querySelectorAll(".menu.open").forEach(m=>m.classList.remove("open"));
    if(!was)menu.classList.add("open");
  });
});
document.addEventListener("click",()=>document.querySelectorAll(".menu.open").forEach(m=>m.classList.remove("open")));
document.querySelectorAll(".menu-items button").forEach(b=>{
  b.addEventListener("click",()=>{if(!b.disabled)menuAction(b.dataset.action);});
});
$("#btn-start1").onclick=()=>{ensureAudio();startGame(false);};
$("#btn-start2").onclick=()=>{ensureAudio();startGame(true);};
$("#btn-exit").onclick=()=>menuAction("exit");
$("#btn-register").onclick=()=>showRegister();

/* ---------- 鍵盤（原版 0x402aa5：方向鍵/Z/X/ESC） ---------- */
const KEYMAP={ArrowLeft:1,ArrowRight:2,KeyZ:4,KeyX:8};
document.addEventListener("keydown",e=>{
  if(e.target.tagName==="INPUT")return;
  if(e.code==="Escape"){if(G.mode===0||G.mode===3)togglePause();return;}
  const bit=KEYMAP[e.code];
  if(bit){G.keys|=bit;e.preventDefault();}
});
document.addEventListener("keyup",e=>{
  const bit=KEYMAP[e.code];
  if(bit){G.keys&=~bit;e.preventDefault();}
});
/* 滑鼠點 PAUSE/ABORT 圖示（原版 0x402bfc 座標；豎版圖示在底下資訊排，座標隨版面） */
canvas.addEventListener("pointerdown",e=>{
  ensureAudio();
  const r=canvas.getBoundingClientRect();
  if(portraitLayout){
    const x=(e.clientX-r.left)*PORTRAIT_W/r.width,y=(e.clientY-r.top)*PORTRAIT_H/r.height;
    if(x>=330&&x<380&&y>=INFO_Y&&y<PORTRAIT_H){
      if(G.mode===0||G.mode===3)togglePause();
      else if(G.mode===1)abortGame();
    }else if(x>=392&&x<444&&y>=INFO_Y&&y<PORTRAIT_H){
      if(G.mode===0||G.mode===3)abortGame();
    }
    return;
  }
  const x=(e.clientX-r.left)*634/r.width,y=(e.clientY-r.top)*436/r.height;
  if(x>=522&&x<550&&y>=304&&y<336){
    if(G.mode===0||G.mode===3)togglePause();
    else if(G.mode===1)abortGame();
  }else if(x>=520&&x<552&&y>=368&&y<395){
    if(G.mode===0||G.mode===3)abortGame();
  }
});
/* ---------- 手機觸控（平台適配，與原版規則分開） ---------- */
function bindTouch(id,bit){
  const el=$(id);if(!el)return;
  const on=e=>{e.preventDefault();ensureAudio();G.keys|=bit;el.classList.add("active");};
  const off=e=>{e.preventDefault();G.keys&=~bit;el.classList.remove("active");};
  el.addEventListener("pointerdown",on);
  el.addEventListener("pointerup",off);
  el.addEventListener("pointercancel",off);
  el.addEventListener("pointerleave",off);
  el.addEventListener("contextmenu",e=>e.preventDefault());
}
bindTouch("#touch-left",1);bindTouch("#touch-right",2);
bindTouch("#touch2-left",4);bindTouch("#touch2-right",8);
$("#touch-pause").addEventListener("click",()=>{ensureAudio();togglePause();});
/* 音訊解鎖（平台適配）：瀏覽器自動播放政策下，任何手勢都嘗試 resume；
   遊玩中若 BGM 因政策未啟動，手勢時補啟動（空間 iframe/手機觸控皆適用） */
function unlockAudio(){
  ensureAudio();
  if(G.mode===0&&save.music&&!bgmPlaying)bgmPlay();
}
document.addEventListener("pointerdown",unlockAudio,true);
document.addEventListener("keydown",unlockAudio,true);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)unlockAudio();});
document.addEventListener("touchmove",e=>{if(e.target.closest("#touch,#touch2,#game"))e.preventDefault();},{passive:false});

/* ---------- 版面切換（豎版資訊排 / 原版右側欄） ---------- */
function applyLayout(){
  const p=portraitMQ.matches;
  if(p===portraitLayout&&canvas.width===(p?PORTRAIT_W:634)*RS)return;
  portraitLayout=p;
  canvas.width=(p?PORTRAIT_W:634)*RS;
  canvas.height=(p?PORTRAIT_H:436)*RS;
  ctx.imageSmoothingEnabled=false;
  document.body.classList.toggle("portrait-layout",p);
  G.keys=0; // 旋轉時清按鍵狀態，避免卡鍵；遊戲進度不動
  draw();
}
if(portraitMQ.addEventListener)portraitMQ.addEventListener("change",applyLayout);
else if(portraitMQ.addListener)portraitMQ.addListener(applyLayout);
window.addEventListener("orientationchange",()=>setTimeout(applyLayout,60));

/* ---------- 主迴圈 ----------
   原版 SetTimer(hwnd,1,40,NULL)（0x4026c9 push 0x28），WM_TIMER 每訊息只推一 tick、
   無時間補償（0x402f61）；標題對話框 SetTimer(hwnd,2,50,NULL)（0x40784b）。
   原版未匯入 timeBeginPeriod/timeSetEvent/Sleep（匯入表僅 SetTimer/KillTimer/GetTickCount），
   無任何提高計時解析度的手段。readme 動作環境為 Windows95/NT3.51 以後：
   Win95 的 WM_TIMER 解析度為硬體計時器 54.925ms（18.2Hz），40ms 與 50ms 都小於一個
   解析度單位，實際皆以 54.925ms 投遞、訊息合併不補償；NT 解析度約 10ms 則接近名義值。
   第一版精確跑 40ms（25 tick/s）、第二版以現代 Windows 解析度模擬 46.875ms（21.33 tick/s），
   張書維實測仍偏快——與 Win95 實機 18.2 tick/s 相比第二版仍快約 17%。本版採 Win95 節奏
   54.925ms（推導明標，見證據台帳）：捲動約 72.8px/s、橫移約 145.7px/s。
   繪製：邏輯 tick 不變，每個 rAF 以插值位置繪製（見 renderPositions），消除離散跳動。 */
const TICK_MS=54.925,TITLE_TICK_MS=54.925;
initPlatforms();
updateMenu();
snapRender();
let lastTime=performance.now(),acc=0,titleAcc=0;
function loop(now){
  requestAnimationFrame(loop);
  let dt=now-lastTime;lastTime=now;
  if(dt>250)dt=250;
  acc+=dt;titleAcc+=dt;
  if(acc>=TICK_MS){
    acc=Math.min(acc-TICK_MS,TICK_MS-1); // 合併：不補償落後 tick
    if(G.mode===0)tickPlay();
    else if(G.mode===1)tickTitle();
  }
  if(titleAcc>=TITLE_TICK_MS){
    titleAcc=Math.min(titleAcc-TITLE_TICK_MS,TITLE_TICK_MS-1);
    if(G.mode===1){G.titleTick++;drawTitle();}
  }
  if(G.mode===0||G.mode===1)draw(Math.min(acc/TICK_MS,1));
}
for(const n in IMG)IMG[n].onload=()=>{draw();drawTitle();};
applyLayout();
draw();drawTitle();
requestAnimationFrame(loop);
/* 測試掛鉤（不影響遊玩） */
window.__ns={G,save,startGame,tickPlay,verifyRegId,draw,TICK_MS,renderPositions,
  get renderAlpha(){return Math.min(acc/TICK_MS,1);},
  get portraitLayout(){return portraitLayout;},
  get audioState(){return audioCtx?audioCtx.state:null;},
  get bgmPlaying(){return bgmPlaying;},
  get bgmNodeCount(){return bgmNodes.length;},
  bgmLevel(){ // 分析器 RMS（測試用，證明 BGM 真的在輸出）
    if(!bgmAnalyser)return 0;
    const a=new Float32Array(bgmAnalyser.fftSize);
    bgmAnalyser.getFloatTimeDomainData(a);
    let s=0;for(const v of a)s+=v*v;
    return Math.sqrt(s/a.length);
  }};
