'use strict';
/* 歡樂潛水艇 Battle Marine 單機 HTML 版 第一輪
   原版證據：台版2001畫面/參數/出生點/道具（見報告）；AI 與伺服器替代邏輯為追加設計（模擬）。 */
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
const W=640,H=480;
/* 第二輪：canvas backing 2x（1280x960）繪製，邏輯座標維持 640x480。
   根因修復：第一輪 640x480 canvas 被 CSS 放大，繁中文字跟著馬賽克模糊；
   現在文字以 2x 向量繪製保持銳利，像素圖用 nearest 保原版點陣感。 */
const RSCALE=2;
ctx.setTransform(RSCALE,0,0,RSCALE,0,0);
ctx.imageSmoothingEnabled=false;
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rnd=(a,b)=>a+Math.random()*(b-a);
const irnd=(a,b)=>Math.floor(rnd(a,b+1));
const TEAM_COLOR=['#ff4040','#35a7ff','#ffd23e'];
const TEAM_NAME=['A隊','B隊','C隊'];
const SUB_NAMES=['紅鯊魚艇','白粉大眼艇','藍白艇','紫黃大眼艇','青色燈籠魚艇','紅灰艇','橘色龜甲艇','粉紫艇','藍鯊艇','深藍鰩魚艇','綠黃艇','棕罐頭艇','紅金艇','綠蛙艇']; // 外觀描述名（台版無艇名證據）

/* ---------- 素材 ---------- */
const IMG={};
const IMG_LIST=['title','server','login','lobby','create_room','shop','room','result','hud','hud_top','help','loading','penguin'];
for(let i=0;i<10;i++)IMG_LIST.push('mapthumb'+i);
for(let t=0;t<14;t++){const p='sub'+String(t).padStart(2,'0');IMG_LIST.push(p+'_idle',p+'_torp',p+'_boom',p+'_face',p+'_gray','head'+String(t).padStart(2,'0'));}
for(let i=0;i<13;i++)IMG_LIST.push('portrait'+String(i).padStart(2,'0'));
for(let m=1;m<10;m++)IMG_LIST.push('map'+m+'_bg','map'+m+'_terrain');
for(let i=0;i<18;i++){const p='item'+String(i).padStart(2,'0');IMG_LIST.push(p+'_card',p+'_icon');}
/* 第二輪載入重構：分級優先（P0 首屏→P1 介面→P2 戰鬥素材）、並發上限 6（避空間路由限流）、
   每張逾時 8 秒＋失敗重試 1 次、onerror 真計數不掩蓋 404、請求懸掛不永久卡載入。
   P0 完成（或逾時保底）即進標題，其餘背景續載；進戰鬥前 ensureImages 等該場必需圖。 */
const IMG_P0=['loading','progressbar','title','server','login'];
const IMG_P1=['lobby','create_room','shop','room','result','hud','help'];
for(let i=0;i<10;i++)IMG_P1.push('mapthumb'+i);
for(let t=0;t<14;t++)IMG_P1.push('head'+String(t).padStart(2,'0'));
for(let i=0;i<13;i++)IMG_P1.push('portrait'+String(i).padStart(2,'0'));
for(let i=0;i<18;i++){const p='item'+String(i).padStart(2,'0');IMG_P1.push(p+'_card',p+'_icon');}
IMG_LIST.push('progressbar');
const imgSrc=n=>'image/'+n+((n==='title'||n==='server'||n==='lobby'||n==='shop'||n==='room'||n==='result'||n.endsWith('_bg'))?'.jpg':'.png');
const loadStats={total:IMG_LIST.length,ok:0,failed:0,pending:IMG_LIST.length,failedNames:[],firstScreenMs:null,t0:performance.now()};
let loaded=0,loadDone=false,firstScreenDone=false;
const imgState={}; // name -> 'ok'|'failed'|'pending'
function loadOne(n,retries){
  return new Promise(resolve=>{
    const im=new Image();IMG[n]=im;
    let settled=false;
    const timer=setTimeout(()=>{if(!settled){settled=true;im.src='';fail();}},8000);
    function fail(){
      clearTimeout(timer);
      if(retries>0){loadOne(n,retries-1).then(resolve);return;}
      imgState[n]='failed';loadStats.failed++;loadStats.failedNames.push(n);
      loadStats.pending--;loaded++;resolve(false);
    }
    im.onload=()=>{if(settled)return;settled=true;clearTimeout(timer);
      imgState[n]='ok';loadStats.ok++;loadStats.pending--;loaded++;resolve(true);};
    im.onerror=()=>{if(settled)return;settled=true;fail();};
    im.src=imgSrc(n);
  });
}
async function loadQueue(names,conc){
  const q=names.slice();let idx=0;
  async function worker(){while(idx<q.length){const n=q[idx++];if(!imgState[n]){imgState[n]='pending';await loadOne(n,1);}}}
  await Promise.all(Array.from({length:Math.min(conc,q.length)},worker));
}
function ensureImages(names){
  const need=names.filter(n=>imgState[n]!=='ok');
  if(!need.length)return Promise.resolve(true);
  return loadQueue(need,6).then(()=>need.every(n=>imgState[n]==='ok'));
}
async function loadImages(cb){
  IMG_P0.forEach(n=>{if(!IMG_LIST.includes(n))IMG_LIST.push(n);});
  loadStats.total=IMG_LIST.length;loadStats.pending=IMG_LIST.length;
  const p0=loadQueue(IMG_P0,6);
  const guard=new Promise(r=>setTimeout(r,6000)); // 保底：P0 懸掛也不永久卡載入畫面
  await Promise.race([p0,guard]);
  firstScreenDone=true;loadStats.firstScreenMs=Math.round(performance.now()-loadStats.t0);
  cb&&cb();
  const rest=IMG_LIST.filter(n=>!IMG_P0.includes(n));
  const p1=rest.filter(n=>IMG_P1.includes(n)),p2=rest.filter(n=>!IMG_P1.includes(n));
  await loadQueue(p1,6);
  await loadQueue(p2,6);
  loadDone=true;
}
function img(n,x,y,w,h,smooth){
  const im=IMG[n];if(!im||!im.complete||!im.naturalWidth)return;
  if(smooth){ctx.imageSmoothingEnabled=true;ctx.drawImage(im,x,y,w===undefined?im.naturalWidth:w,h===undefined?im.naturalHeight:h);ctx.imageSmoothingEnabled=false;}
  else ctx.drawImage(im,x,y,w===undefined?im.naturalWidth:w,h===undefined?im.naturalHeight:h);
}
function sheet(n,frame,fw,fh,x,y,w,h,flip){
  const im=IMG[n];if(!im||!im.naturalWidth)return;
  const frames=Math.max(1,Math.floor(im.naturalWidth/fw));frame=((frame%frames)+frames)%frames;
  ctx.save();
  if(flip){ctx.translate(x+(w||fw),y);ctx.scale(-1,1);ctx.drawImage(im,frame*fw,0,fw,fh,0,0,w||fw,h||fh);}
  else ctx.drawImage(im,frame*fw,0,fw,fh,x,y,w||fw,h||fh);
  ctx.restore();
}

/* ---------- 音效（第二輪逐號查證：work/round2_sound_map.md，證實62/部分7/推定2/未解11） ----------
   BGM：登入/伺服器58、大廳/商店59、準備室60、戰鬥依地圖；結算無專屬曲（未解，延續戰鬥曲推定）。
   發射/爆炸依艇型三音組；點擊63、道具確認2、擊沉61、命中38、傷害42、蓄力36、移動37、軌跡0、倒數19/18。 */
const MAP_BGM=[55,56,57,68,79,79,80,57,81];
const SUB_SFX={launch:[14,16,7,9,6,13,11,15,10,5,12,8,73,76],boom:[51,53,43,46,41,50,48,52,47,40,49,44,75,78]};
let audioOn=false,bgm=null,loopSfx={};
function sfx(n){if(!audioOn)return;try{const a=new Audio('sound/sfx'+n+'.wav');a.volume=.7;a.play().catch(()=>{});}catch(e){}}
function sfxLoop(n,on){
  if(!audioOn)return;
  if(on&&!loopSfx[n]){try{const a=new Audio('sound/sfx'+n+'.wav');a.loop=true;a.volume=.35;a.play().catch(()=>{});loopSfx[n]=a;}catch(e){}}
  if(!on&&loopSfx[n]){loopSfx[n].pause();delete loopSfx[n];}
}
function playBgm(num){
  if(!audioOn)return;
  const name='bgm'+num;
  if(bgm&&bgm.dataset.n===name)return;
  if(bgm)bgm.pause();
  bgm=new Audio('sound/'+name+'.mp3');bgm.loop=true;bgm.volume=.45;bgm.dataset.n=name;
  bgm.play().catch(()=>{});
}
function bgmForScreen(s){
  if(s==='battle'&&battle)return MAP_BGM[battle.mapId-1];
  if(s==='result')return null; // 無結算專屬曲，延續
  if(s==='lobby'||s==='shop')return 59;
  if(s==='room')return 60;
  return 58;
}
function unlockAudio(){if(!audioOn){audioOn=true;const n=bgmForScreen(screen);if(n)playBgm(n);}}

/* ---------- 全域狀態 ---------- */
let screen='loading',prevScreen='title',showHelp=false,paused=false;
let money=parseInt(localStorage.getItem('bm_money')||'60000',10);
let carry=JSON.parse(localStorage.getItem('bm_carry')||'[]'); // item ids
let shopScroll=[0,0],shopMsg='';
let loginDone=false,serverName='菜鳥練習場';
let roomMsg='';
const slots=[];
for(let i=0;i<8;i++)slots.push({on:i<4,team:i<2?0:1,type:(i*3)%12,ai:i!==0,name:i===0?'玩家':'電腦'+i}); // 原版可選12型+隨機，type12/13隱藏艇不可選（證實）
let selSlot=0,mapSel=1,itemMode=true; // mapSel 0=隨機
let battle=null,result=null;
let frame=0;
const keys={};

function saveMeta(){localStorage.setItem('bm_money',money);localStorage.setItem('bm_carry',JSON.stringify(carry));}
let touchGuardUntil=0;
function go(s){screen=s;if(s==='battle')touchGuardUntil=performance.now()+450; // 防模式切換幽靈觸控落到新畫面按鈕（比照爆爆王）
  document.body.classList.toggle('battle',s==='battle');
  const lv=(s==='server'&&!loginDone)?'block':'none';$('loginId').style.display=$('loginPw').style.display=$('loginOkBtn').style.display=lv;
  if(audioOn){const n=bgmForScreen(s);if(n)playBgm(n);}
}
function text(t,x,y,size,color,align,bold){
  ctx.font=(bold?'bold ':'')+size+'px "Microsoft JhengHei","Noto Sans TC",sans-serif';
  ctx.textAlign=align||'left';ctx.textBaseline='middle';
  ctx.fillStyle='rgba(0,20,40,.75)';ctx.fillText(t,x+1,y+1);
  ctx.fillStyle=color||'#eaf8ff';ctx.fillText(t,x,y);
}
function box(x,y,w,h,fill,stroke){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);if(stroke){ctx.strokeStyle=stroke;ctx.strokeRect(x+.5,y+.5,w-1,h-1);}}
function btn(x,y,w,h,label,active){
  box(x,y,w,h,active?'rgba(255,190,40,.92)':'rgba(0,70,120,.88)','#9fe3ff');
  text(label,x+w/2,y+h/2,13,active?'#331f00':'#eaf8ff','center',true);
}

/* ---------- 畫面繪製 ---------- */
function drawLoading(){
  /* 原版 whole.kwe 面板 300x500 等比縮至高 480（寬 288）置中，不裁切、不拉伸變形；
     面板有兩處透明孔（Now Loading 右側百分比區 x200-224/y304-320、右下 x198-283/y448-491），
     先鋪面板藍底避免黑塊；進度用原版 progressbar.kwe 14 段圖（每段 284x34）。 */
  ctx.fillStyle='#02121f';ctx.fillRect(0,0,W,H);
  const pw=288,px=(W-pw)/2,sc=pw/300;
  const grad=ctx.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'#4a90c4');grad.addColorStop(1,'#2a6ea8');
  ctx.fillStyle=grad;ctx.fillRect(px,0,pw,H);
  img('loading',px,0,pw,H,true);
  const p=loadStats.total?(loadStats.ok+loadStats.failed)/loadStats.total:0;
  const seg=clamp(Math.round(p*13),0,13);
  const bar=IMG.progressbar;
  if(bar&&bar.naturalWidth){
    ctx.imageSmoothingEnabled=true;
    ctx.drawImage(bar,0,seg*34,284,34,px+8*sc,338,284*sc,34*sc);
    ctx.imageSmoothingEnabled=false;
  }
  // 百分比填入原版透明孔位置（量測座標換算）
  text(Math.round(p*100)+'%',px+212*sc,312*sc,13,'#ffffff','center',true);
  if(loadStats.failed)text('載入失敗 '+loadStats.failed+' 張（已跳過）',320,392,12,'#ffb59a','center');
}
function drawTitle(){
  img('title',0,0,640,480,true);
  if(Math.floor(frame/30)%2===0)text('按任意鍵 / 點畫面開始',320,413,18,'#ffe95e','center',true);
}
const SERVERS=[['菜鳥練習場','順暢'],['歡樂一號海','順暢'],['歡樂二號海','普通'],['深海競技場','普通'],['鯊魚海域','擁擠']];
function drawServer(){
  img('server',0,0,640,480,true);
  SERVERS.forEach((s,i)=>{
    const y=145+i*20; // 列高20量測
    text(String(i+1),34,y,14,'#234','center',true);
    text(s[0],82,y,15,'#123','left',true);
    text(s[1],331,y,14,'#175','center');
  });
  text('單機版模擬伺服器',517,150,13,'#dff8ff','center');
  text('帳密空白即可登入，AI 為追加',517,175,12,'#dff8ff','center');
  if(!loginDone){
    ctx.fillStyle='rgba(0,10,30,.45)';ctx.fillRect(0,0,W,H);
    img('login',129,150,382,167,true);
  }
}
const ROOMS=[['單機練習房（AI 對戰）','4/8'],['歡樂潛水艇同樂會','2/8'],['新手歡迎房','6/8']];
function drawLobby(){
  img('lobby',0,0,640,480,true);
  text(serverName,550,67,13,'#ffe95e','left',true);
  ROOMS.forEach((r,i)=>{
    const y=145+i*20;
    text(String(i+1),25,y,14,'#333','center',true);
    text(r[0],62,y,15,'#123','left',true);
    text(r[1],288,y,14,'#333','center');
  });
  text('玩家',446,150,14,'#dff8ff','left',true);
  text('金錢 $'+money,446,172,14,'#ffe95e','left',true);
  text('點房間或 CREATE ROOM 進入準備室',210,354,14,'#dff8ff','center');
  if(createOpen)img('create_room',129,150,382,170,true);
}
let createOpen=false;
function drawShop(){
  img('shop',0,0,640,480,true);
  text('$'+money,625,67,16,'#ffe95e','right',true);
  // 上排攻擊(0-8) 下排防禦/輔助(9-17)，各顯示4張
  for(let row=0;row<2;row++){
    const ids=ITEMS.slice(row*9,row*9+9);
    for(let c=0;c<4;c++){
      const it=ids[(shopScroll[row]+c)%9],x=42+c*140,y=row===0?121:247; // 卡底貼白條頂（推定）
      img('item'+String(it.id-1).padStart(2,'0')+'_card',x,y,120,67);
      if(carry.includes(it.id))box(x,y,120,67,'rgba(255,220,0,.28)','#ffe95e');
    }
  }
  carry.forEach((id,i)=>{img('item'+String(id-1).padStart(2,'0')+'_icon',12+i*61,402,50,46);});
  text('攜帶道具 '+carry.length+'/4（點卡購買，點已購格退回）',320,385,13,'#dff8ff','center');
  if(shopMsg)text(shopMsg,320,462,14,'#ffe95e','center',true);
}
function abilityBars(type,x,y){
  const s=SUBS[type];
  const vals=[s.boomW/255,s.move/400,s.aimYlim/39,s.aimCount/247,s.energy/2000];
  vals.forEach((v,i)=>{box(x,y+i*12,74,6,'rgba(0,30,60,.8)');box(x,y+i*12,74*clamp(v,0,1),6,'#37d67a');});
}
function drawRoom(){
  img('room',0,0,640,480,true);
  text('單機房',532,67,13,'#ffe95e','left',true);
  // A/B/C 隊伍列：slot chips
  const rowY=[110,164,218];
  slots.forEach((sl,i)=>{
    if(!sl.on)return;
    const inTeam=slots.slice(0,i).filter(s=>s.on&&s.team===sl.team).length;
    const x=30+inTeam*74,y=rowY[sl.team];
    box(x,y,70,34,i===selSlot?'rgba(255,220,0,.85)':'rgba(0,40,80,.75)',TEAM_COLOR[sl.team]);
    if(sl.type>=0)img('head'+String(sl.type).padStart(2,'0'),x+2,y+1,32,32);else img('portrait12',x+2,y+1,32,32);
    text(sl.ai?'AI':'玩家',x+52,y+11,11,i===selSlot?'#331f00':'#fff','center',true);
    text(sl.type<0?'隨機':'NO.'+(sl.type+1),x+52,y+25,10,i===selSlot?'#331f00':'#bfe9ff','center');
  });
  // 右側 13 格選艇
  for(let i=0;i<13;i++){
    const gx=431+(i%3)*67,gy=117+Math.floor(i/3)*66; // 原版白格量測
    img('portrait'+String(i).padStart(2,'0'),gx+3,gy+2,51,45);
    if(slots[selSlot].type===i||(i===12&&slots[selSlot].type<0))box(gx,gy,57,49,'rgba(255,220,0,.25)','#ffe95e');
  }
  if(slots[selSlot].type>=0)abilityBars(slots[selSlot].type,548,387);
  text(slots[selSlot].type<0?'隨機（開戰抽，含隱藏艇低機率）':SUB_NAMES[slots[selSlot].type]+'（NO.'+(slots[selSlot].type+1)+'）',150,432,13,'#ffe95e','center',true);
  // 地圖縮圖
  img('mapthumb'+mapSel,286,368,100,92);
  if(!itemMode)box(338,304,46,24,'rgba(255,220,0,.35)','#ffe95e');else box(288,304,47,24,'rgba(255,220,0,.35)','#ffe95e');
  // 左下單機設定（追加設計，置於原聊天區）
  const sl=slots[selSlot];
  text('單機設定（追加）：點隊伍列選人，點右格換艇',129,272,11,'#bfe9ff','center');
  btn(8,276,78,30,'人數 '+slots.filter(s=>s.on).length+'（增減）');
  btn(90,276,78,30,'隊伍 '+TEAM_NAME[sl.team]);
  btn(172,276,78,30,sl.ai?'AI：開':'AI：關（玩家）');
  btn(8,314,78,30,'AI 難度：'+['簡單','普通','困難'][aiLevel]);
  btn(90,314,78,30,'換地圖');
  btn(172,314,78,30,itemMode?'道具戰':'無道具戰');
  text(roomMsg||'READY 開始對戰',150,356,13,'#ffe95e','center',true);
  text('金錢 $'+money+'　攜帶道具 '+carry.length+'/4',150,378,12,'#dff8ff','center');
  if(sl.type>=0)sheet('sub'+String(sl.type).padStart(2,'0')+'_idle',Math.floor(frame/6),72,55,114,388,72,55,false);
  else img('portrait12',118,388,64,54);
}
let aiLevel=1;
function drawResult(){
  img('result',0,0,640,480,true);
  if(!result)return;
  result.winners.forEach((p,i)=>{
    img('head'+String(p.type).padStart(2,'0'),70+i*76,178,67,67);
    text(p.name,103+i*76,258,12,'#fff','center',true);
  });
  result.losers.forEach((p,i)=>{
    img('head'+String(p.type).padStart(2,'0'),70+i*76,306,67,67);
    text(p.name,103+i*76,390,12,'#cfe','center',true);
  });
  text(String(result.money),562,219,22,'#ffe95e','left',true);
  text(result.win?'勝利！':'敗北',520,255,22,result.win?'#7dff8a':'#ff9a9a','center',true);
  btn(352,436,150,32,'再來一場（回準備室）');
}

/* ---------- 戰鬥引擎 ---------- */
const WORLD={w:2348,h:530,viewH:349};
function bezier(p0,p1,p2,p3,count){
  const pts=[];
  for(let i=0;i<count;i++){const t=i/(count-1),u=1-t;
    pts.push([u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],
              u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]]);}
  return pts;
}
const GRID_W=587,GRID_H=133;
function makeTerrain(mapId){
  const c=document.createElement('canvas');c.width=WORLD.w;c.height=WORLD.h;
  const g=c.getContext('2d');g.drawImage(IMG['map'+mapId+'_terrain'],0,0);
  const bin=atob(TERRAIN_GRID[mapId]);const grid=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)grid[i]=bin.charCodeAt(i);
  return {canvas:c,ctx:g,grid};
}
function terrainAt(b,x,y){
  if(x<0||y<0||x>=WORLD.w||y>=WORLD.h)return false;
  const gx=Math.floor(x/4),gy=Math.floor(y/4),i=gy*GRID_W+gx;
  return (b.terrain.grid[i>>3]>>(i&7))&1;
}
function gridCircle(b,x,y,r,val){
  for(let gy=Math.max(0,Math.floor((y-r)/4));gy<Math.min(GRID_H,(y+r)/4);gy++)
   for(let gx=Math.max(0,Math.floor((x-r)/4));gx<Math.min(GRID_W,(x+r)/4);gx++){
     const dx=gx*4+2-x,dy=gy*4+2-y;if(dx*dx+dy*dy>r*r)continue;
     const i=gy*GRID_W+gx;
     if(val)b.terrain.grid[i>>3]|=1<<(i&7);else b.terrain.grid[i>>3]&=~(1<<(i&7));
   }
}
function crater(b,x,y,r){
  const g=b.terrain.ctx;g.save();g.globalCompositeOperation='destination-out';
  g.beginPath();g.arc(x,y,r,0,7);g.fill();g.restore();gridCircle(b,x,y,r,0);
}
function addTerrain(b,x,y,r){
  const g=b.terrain.ctx;g.save();g.fillStyle='#7a6a55';
  g.beginPath();g.arc(x,y,r,0,7);g.fill();g.restore();gridCircle(b,x,y,r,1);
}
function startBattle(auto,forceMap){
  const mapId=forceMap||(mapSel===0?irnd(1,9):mapSel);
  const map=MAPS[mapId-1];
  const on=slots.filter(s=>s.on);
  const spawns=map.spawns.slice();
  // 出生點：依隊伍分左右半場挑選（單機模擬；出生表本身為證實）
  const players=on.map((sl,i)=>{
    const pool=spawns.filter(p=>sl.team===0?p[0]<WORLD.w/2:(sl.team===1?p[0]>=WORLD.w/2:true));
    const src=pool.length?pool:spawns;
    const sp=src.splice(irnd(0,src.length-1),1)[0]||[200+i*300,250];
    const idx=spawns.indexOf(sp);if(idx>=0)spawns.splice(idx,1);
    const rtype=sl.type<0?(()=>{const r=irnd(0,100);return r===50?12:r===51?13:r%12;})():sl.type; // 台版隨機證實：含隱藏type12/13各1/101
    const spec=SUBS[rtype];
    return {slot:i,team:sl.team,type:rtype,ai:auto?true:sl.ai,name:sl.name,
      x:sp[0],y:sp[1],hp:spec.energy,maxHp:spec.energy,moveLeft:spec.move,
      facing:sl.team===1?-1:1,aim:[0,0,0],delay:0,turnExtra:0,simElapsed:0,alive:true,
      items:(itemMode&&!auto)?carry.slice():(itemMode?[1,3,7,5].slice(0,4):[]),
      powerUp:false,double:false,ultra:false,obstacle:false,teleport:false,vert:0,
      shield:false,noMove:0,noAim:0,flipAim:0,quick:0,closeBase:({1:50,9:60,12:60}[rtype]||0),closeDmg:0,closeTurn:-1,closeWith:null,damageDealt:0};
  });
  battle={mapId,map,players,terrain:makeTerrain(mapId),turn:0,current:null,timer:24,
    phase:'idle',torp:null,boom:null,camX:0,camY:0,currentVec:[0,0],power:0,charging:false,
    msg:'戰鬥開始！',turnCount:0,auto:!!auto,over:false,wait:0,aiPlan:null,shots:0,hits:0};
  go('battle');
  nextTurn();
}
const TORP_STEP_INC=[9,10,9,10,12,12,9,11,11,10,12,9,10,7]; // 台版艇型魚雷步增量 spec+0xa8（證實）
/* 洋流映射（台/韓/日 setter 證實）：r 0-87 → 方向/強度/向量；每回合重抽（離線 RNG 同分佈） */
function currentFromR(r){
  r=((r%88)+88)%88;let dir,str;
  if(r<=2){dir=0;str=r;}
  else if(r<=19){dir=3;str=r-3;}
  else if(r<=34){dir=3;str=35-r;}
  else if(r<=37){dir=2;str=r-35;}
  else if(r<=54){dir=1;str=r-38;}
  else if(r<=69){dir=1;str=70-r;}
  else{str=(r-70)%3;dir=(((r-70)/3|0)&1)*2;}
  const vec=dir===0?[0,str]:dir===2?[0,-str]:dir===1?[str/3,0]:[-str/3,0];
  return {r,dir,str,vec};
}
const ITEM_DELAY_TW=[2000,1000,1500,1500,2000,1000,1000,1000,1000,1500,1500,1000,1000,1000,1000,1000,1000,1000]; // 台版道具罰時 cs（證實）
function aliveTeams(b){return [...new Set(b.players.filter(p=>p.alive).map(p=>p.team))];}
function checkOver(){
  const b=battle,teams=aliveTeams(b);
  if(teams.length<=1&&!b.over){
    b.over=true;b.phase='over';
    const winTeam=teams[0];
    const me=b.players[0];
    const earned=(me.team===winTeam?20000:5000)+me.damageDealt*2; // 結算公式未解，單機模擬
    if(!b.auto){money+=earned;saveMeta();}
    result={win:me.team===winTeam,money:earned,
      winners:b.players.filter(p=>p.team===winTeam),losers:b.players.filter(p=>p.team!==winTeam)};
    setTimeout(()=>{if(screen==='battle')go('result');},1600);
    return true;
  }
  return false;
}
function nextTurn(){
  const b=battle;if(!b||checkOver())return;
  // delay：本回合耗時 elapsed(cs)+道具罰時累積，取累積最小者（耗時/罰時證實；伺服器累積排序推定明標）
  if(b.current&&b.turnStart){
    const prev=b.current;
    const real=Math.round((performance.now()-b.turnStart)/10);
    const elapsed=(prev.ai?Math.max(real,prev.simElapsed||0):real)+(prev.turnExtra||0);
    prev.delay+=elapsed;prev.lastElapsed=elapsed;prev.turnExtra=0;prev.simElapsed=0;
  }
  const cand=b.players.filter(p=>p.alive).sort((a,c)=>a.delay-c.delay||a.slot-c.slot);
  const p=cand[0];b.current=p;b.turnCount++;b.turnStart=performance.now();p.turnExtra=0;
  p.moveLeft=(p.noMove>0)?0:SUBS[p.type].move;
  p.closeDmg=p.closeBase; // CLOSE FIGHTING +50 持續一回合（證實重置）
  if(p.noMove>0)p.noMove--;
  if(p.noAim>0)p.noAim--; if(p.flipAim>0)p.flipAim--; if(p.quick>0)p.quick--;
  b.timer=p.quick>0?12:24; // 計數24證實；QUICK TIME 時間加速一倍
  const cur=currentFromR(irnd(0,87)); // 每回合重抽（證實分佈）
  b.currentInfo=cur;b.currentVec=cur.vec;
  b.phase='aim';b.power=0;b.charging=false;b.aiPlan=null;
  b.msg=(p.ai?p.name+'（AI）':'你的')+'回合';
  centerCam(p);
  if(p.ai)b.wait=50;
}
function centerCam(p){
  const b=battle;
  b.camX=clamp(p.x-320,0,WORLD.w-640);
  b.camY=clamp(p.y-160,0,WORLD.h-WORLD.viewH);
}
function firePoints(p,aim){
  const s=SUBS[p.type],f=p.facing;
  const p0=[p.x+f*40,p.y-6];
  const p1=[p0[0]+f*s.p1x*6,p0[1]+aim[0]*5];
  const p2=[p0[0]+f*s.p2x*6,p0[1]+aim[1]*5];
  const p3=[p0[0]+f*(s.fireCount-1),p0[1]+aim[2]*5];
  return bezier(p0,p1,p2,p3,s.fireCount);
}
function simulateShot(b,p,aim,power){
  const s=SUBS[p.type],f=p.facing;
  const p0=[p.x+f*40,p.y-6],p1=[p0[0]+f*s.p1x*6,p0[1]+aim[0]*5],
        p2=[p0[0]+f*s.p2x*6,p0[1]+aim[1]*5],p3=[p0[0]+f*(s.fireCount-1),p0[1]+aim[2]*5];
  const endStep=Math.floor(60+power/100*(s.fireCount-60));
  let dx=0,dy=0;
  for(let i=10;i<s.fireCount;i+=10){
    dx+=b.currentVec[0]*10/TORP_STEP_INC[p.type];dy+=b.currentVec[1]*10/TORP_STEP_INC[p.type]; // 每10步漂移（證實：每tick完整向量/step增量）
    const t=i/(s.fireCount-1),u=1-t;
    const x=u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0]+dx;
    const y=u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]+dy;
    if(i>=endStep)return{x,y,step:i,hit:null};
    if(!p.ultra&&terrainAt(b,x,y))return{x,y,step:i,hit:'terrain'};
    for(const q of b.players){if(q.alive&&q!==p&&Math.abs(x-q.x)<36&&Math.abs(y-q.y)<28)return{x,y,step:i,hit:q};}
    if(x<0||x>WORLD.w||y<0||y>WORLD.h)return{x,y,step:i,hit:'out'};
  }
  return{x:p3[0]+dx,y:p3[1]+dy,step:s.fireCount-1,hit:null};
}
function fire(p,power){
  const b=battle;if(b.phase!=='aim')return;
  const aim=p.flipAim>0?p.aim.map(v=>-v):p.aim.slice();
  let pts,vertical=p.vert;
  if(vertical){
    pts=[];for(let i=0;i<600;i++)pts.push([p.x,p.y+vertical*i*1.4]);
  }else pts=firePoints(p,aim);
  b.torp={p,pts,step:10,endStep:Math.floor(60+power/100*(pts.length-60)),dx:0,dy:0,power};
  b.phase='firing';b.shots++;sfx(SUB_SFX.launch[p.type]);sfxLoop(36,false);
}
function explode(b,x,y,step,hitTarget){
  const p=b.torp.p,s=SUBS[p.type];
  b.boom={x,y,frame:0,type:p.type};sfx(SUB_SFX.boom[p.type]);
  const r=clamp(s.boomW/4,26,64);
  if(p.obstacle)addTerrain(b,x,y,r*0.8);else crater(b,x,y,r);
  let anyHit=false;
  for(const q of b.players){
    if(!q.alive)continue;
    let dmg=0;
    if(hitTarget===q)dmg=Math.floor(step/7)+(step>400?175:100); // 直擊公式證實（+34狀態語意推定以step門檻替代）
    else{ // AABB 重疊路徑證實：(overlap_w*overlap_h*field>>12)+80；field語意未解，取128推定
      const ow=Math.min(x+s.boomW/2,q.x+36)-Math.max(x-s.boomW/2,q.x-36);
      const oh=Math.min(y+s.boomH/2,q.y+28)-Math.max(y-s.boomH/2,q.y-28);
      if(ow>0&&oh>0)dmg=((ow*oh*128)>>12)+80;
    }
    if(dmg>0){
      if(q!==p&&q.facing!==p.facing)dmg-=dmg>>3;
      if(p.powerUp)dmg*=2; // 台版文字：威力加倍
      if(q.shield&&q!==p){dmg=Math.floor(dmg/2);q.shield=false;b.msg=q.name+' 護盾抵擋！';}
      q.hp-=dmg;if(q!==p)p.damageDealt+=dmg;
      if(q!==p)anyHit=true;
      if(q.hp<=0){q.hp=0;q.alive=false;b.msg=q.name+' 被擊沉！';sfx(61);}
      // 妨礙道具命中效果
      if(q!==p&&p.pendingItem){
        if(p.pendingItem===8)q.noMove=1;
        if(p.pendingItem===14)q.noAim=2;
        if(p.pendingItem===15)q.flipAim=2;
        if(p.pendingItem===16)q.quick=2;
      }
    }
  }
  if(anyHit)b.hits++;
  if(p.teleport&&!terrainAt(b,x,y)){p.x=clamp(x,40,WORLD.w-40);p.y=clamp(y,30,WORLD.h-30);}
  p.pendingItem=0;p.powerUp=false;p.ultra=false;p.obstacle=false;p.teleport=false;p.vert=0;
  b.torp=null;b.phase='boom';b.wait=36;
}
function useItem(p,idx){
  const b=battle;if(!itemMode||idx>=p.items.length)return false;
  const id=p.items.splice(idx,1)[0];sfx(2);
  const spec=SUBS[p.type];
  switch(id){
    case 1:p.powerUp=true;break;
    case 2:p.moveLeft+=Math.floor(spec.move/2);break;
    case 3:p.hp=Math.min(p.maxHp,p.hp+Math.floor(p.maxHp*0.3));break; // 程式實際×0.3（文字25%）
    case 4:b.players.filter(q=>q.alive&&q.team===p.team).forEach(q=>q.hp=Math.min(q.maxHp,q.hp+Math.floor(q.maxHp*0.15)));break;
    case 5:p.double=true;break;
    case 6:p.vert=-1;break;
    case 7:p.shield=true;break;
    case 8:case 14:case 15:case 16:p.pendingItem=id;break;
    case 9:p.vert=1;break;
    case 10:p.ultra=true;break;
    case 11:p.obstacle=true;break;
    case 12:p.quick=0;break; // ANTIDOTE 只解電擊（QUICK TIME），與13不同（證實）
    case 13:p.noMove=0;p.noAim=0;p.flipAim=0;p.moveLeft=Math.max(p.moveLeft,spec.move);break; // REMOVAL 清妨礙
    case 17:p.closeDmg+=50;break; // CLOSE FIGHTING inst+0x1f8+=50（韓/日證實）
    case 18:p.teleport=true;p.double=false;break; // TELEPORT byte+0x589=1，發射次數封頂1（證實）
  }
  b.msg=p.name+' 使用 '+ITEMS[id-1].name;
  p.turnExtra=(p.turnExtra||0)+ITEM_DELAY_TW[id-1]; // 台版罰時 cs（證實）
  return true;
}
function checkCloseFight(p){
  // CLOSE FIGHTING 證實（台版）：72x55 AABB重疊、雙方互扣對方close值、護盾可擋、擊退分離。
  // 同隊是否互扣/重複觸發間隔未解：不分隊伍（迴圈無隊伍比較），同回合同對只觸發一次為單機防連扣模擬明標。
  const b=battle;if(!b)return;
  for(const q of b.players){
    if(!q.alive||q===p)continue;
    if(Math.abs(q.x-p.x)<=72&&Math.abs(q.y-p.y)<=55){
      if(p.closeDmg<=0&&q.closeDmg<=0)continue;
      if(p.closeTurn===b.turnCount&&p.closeWith===q)continue;
      p.closeTurn=b.turnCount;p.closeWith=q;
      const hitQ=q.shield?0:p.closeDmg,hitP=p.shield?0:q.closeDmg;
      q.hp-=hitQ;p.damageDealt+=hitQ;
      p.hp-=hitP;q.damageDealt+=hitP;
      b.msg=p.name+' 與 '+q.name+' 近身衝撞'+(hitQ?' -'+hitQ:'（護盾擋下）')+(hitP?'／反噬 -'+hitP:'');
      // 擊退（證實速度±5/±6，此處以位移近似分離）
      const sx=q.x>=p.x?1:-1,sy=q.y>=p.y?1:-1;
      if(!terrainAt(b,q.x+sx*5,q.y))q.x+=sx*5;
      if(!terrainAt(b,q.x,q.y+sy*6))q.y=clamp(q.y+sy*6,28,WORLD.h-28);
      for(const r of [p,q])if(r.hp<=0&&r.alive){r.hp=0;r.alive=false;b.msg=r.name+' 被撞沉！';sfx(61);}
      break;
    }
  }
}
function endTurn(){
  const b=battle;if(!b||b.over)return;
  if(b.phase==='firing'||b.phase==='boom')return;
  nextTurn();
}
/* ---------- AI（追加設計） ---------- */
function aiThink(p){
  const b=battle;p.simElapsed=irnd(400,1400); // AI 回合耗時模擬（追加）
  const enemies=b.players.filter(q=>q.alive&&q.team!==p.team);
  if(!enemies.length)return null;
  const target=enemies.sort((a,c)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(c.x-p.x,c.y-p.y))[0];
  p.facing=target.x>=p.x?1:-1;
  // 道具決策
  if(itemMode){
    const heal=p.items.indexOf(3);
    if(p.hp<p.maxHp*0.35&&heal>=0)useItem(p,heal);
    else if(Math.random()<0.25&&p.items.length)useItem(p,irnd(0,p.items.length-1));
  }
  // 移動：距離太遠靠近，太近拉開（避地形）
  const dist=Math.hypot(target.x-p.x,target.y-p.y);
  let budget=p.moveLeft;
  const want=dist>750?1:(dist<220?-1:0);
  while(want!==0&&budget>40){
    const nx=p.x+want*p.facing*4,ny=p.y+(target.y>p.y?1:-1)*1;
    if(terrainAt(b,nx,ny)||nx<40||nx>WORLD.w-40)break;
    p.x=nx;p.y=clamp(ny,30,WORLD.h-30);budget-=8;checkCloseFight(p);
  }
  p.moveLeft=budget;
  // 搜尋彈道
  const s=SUBS[p.type],lim=s.aimYlim;
  let best=null;
  const err=[26,13,5][aiLevel];
  for(let y1=-lim;y1<=lim;y1+=Math.max(6,lim/2.5))
   for(let y2=-lim;y2<=lim;y2+=Math.max(6,lim/2.5))
    for(let y3=-40;y3<=40;y3+=20)
     for(let power=20;power<=100;power+=10){
       const r=simulateShot(b,p,[y1,y2,y3],power);
       const miss=Math.hypot(r.x-target.x,r.y-target.y)+(r.hit==='terrain'?60:0);
       if(!best||miss<best.miss)best={aim:[y1,y2,y3],power,miss};
     }
  if(best){
    p.aim=best.aim.map((v,i)=>clamp(v+rnd(-err,err)/3,-(i<2?lim:40),i<2?lim:40));
    best.power=clamp(best.power+rnd(-err,err)/4,8,100);
  }
  return best;
}

function drawBattle(){
  const b=battle;if(!b)return;
  // 背景視差
  const bg=IMG['map'+b.mapId+'_bg'];
  if(bg&&bg.naturalWidth){
    const sx=(b.camX*0.3)%1067;
    ctx.imageSmoothingEnabled=true;ctx.drawImage(bg,-sx,0,1067,410);ctx.drawImage(bg,1067-sx,0,1067,410);ctx.imageSmoothingEnabled=false;
  }
  ctx.fillStyle='rgba(0,60,110,.18)';ctx.fillRect(0,0,640,WORLD.viewH);
  ctx.imageSmoothingEnabled=true;ctx.drawImage(b.terrain.canvas,b.camX,b.camY,640,WORLD.viewH,0,0,640,WORLD.viewH);ctx.imageSmoothingEnabled=false;
  // 潛艇
  for(const p of b.players){
    const x=p.x-b.camX,y=p.y-b.camY;
    if(x<-90||x>730||y<-80||y>430)continue;
    const pn='sub'+String(p.type).padStart(2,'0');
    if(p.alive)sheet(pn+'_idle',Math.floor(frame/6)+p.slot*3,72,55,x-36,y-28,72,55,p.facing>0);
    else img(pn+'_gray',x-36,y-28,72,55);
    // 名稱+能量條+隊伍色
    text(p.name+(p.ai?'':'（你）'),x,y-42,11,TEAM_COLOR[p.team],'center',true);
    box(x-30,y-36,60,6,'rgba(0,0,0,.6)');
    box(x-30,y-36,60*clamp(p.hp/p.maxHp,0,1),6,p.hp>p.maxHp*0.3?'#37d67a':'#ff5040');
    if(b.current===p&&b.phase==='aim'){
      ctx.strokeStyle='#ffe95e';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(x,y,44+Math.sin(frame/8)*3,0,7);ctx.stroke();ctx.lineWidth=1;
    }
    if(p.shield){ctx.strokeStyle='rgba(120,220,255,.8)';ctx.beginPath();ctx.arc(x,y,40,0,7);ctx.stroke();}
  }
  // 魚雷
  if(b.torp){
    const t=b.torp,i=Math.min(Math.floor(t.step),t.pts.length-1);
    const x=t.pts[i][0]+t.dx-b.camX,y=t.pts[i][1]+t.dy-b.camY;
    const pn='sub'+String(t.p.type).padStart(2,'0');
    const torpImg=IMG[pn+'_torp'];
    const fw=48,frames=torpImg?Math.max(1,Math.floor(torpImg.naturalWidth/fw)):12;
    const fr=t.p.facing>0?Math.floor(frames/2)+Math.floor(frame/4)%Math.floor(frames/2):Math.floor(frame/4)%Math.floor(frames/2);
    sheet(pn+'_torp',fr,48,48,x-24,y-24,48,48,false);
    // 軌跡點
    ctx.fillStyle='rgba(255,255,255,.65)';
    for(let j=10;j<i;j+=22)ctx.fillRect(t.pts[j][0]+t.dx-b.camX-1,t.pts[j][1]+t.dy-b.camY-1,3,3);
  }
  if(b.boom){
    const pn='sub'+String(b.boom.type).padStart(2,'0');
    const im=IMG[pn+'_boom'];
    if(im&&im.naturalWidth){
      const frames=Math.max(1,Math.round(im.naturalWidth/im.naturalHeight))||18;
      const fw=Math.floor(im.naturalWidth/18)||im.naturalHeight;
      sheet(pn+'_boom',Math.floor(b.boom.frame/2),fw,im.naturalHeight,b.boom.x-b.camX-fw/2,b.boom.y-b.camY-im.naturalHeight/2,fw,im.naturalHeight,false);
    }
  }
  text(b.msg,320,42,15,'#ffe95e','center',true);
  drawHud();
}
function drawHud(){
  const b=battle,p=b.current;
  img('hud',0,WORLD.viewH,640,131,true);
  const y0=WORLD.viewH;
  // 計時器
  box(28,y0+25,66,56,'#02140a','#2a5');
  text(String(Math.max(0,Math.ceil(b.timer))),61,y0+53,30,'#39ff6a','center',true);
  text(p?(p.ai?'AI TURN':'YOUR TURN'):'',61,y0+90,9,'#bfe9ff','center',true);
  // 道具格（玩家）
  const me=b.players[0];
  const slotXY=[[25,102],[64,100],[103,98],[142,96]]; // hud.png 透明格量測
  for(let i=0;i<4;i++){
    const x=slotXY[i][0],y=y0+slotXY[i][1];
    box(x,y,25,25,'rgba(0,20,40,.75)','#8fd8ff');
    if(me.items[i])img('item'+String(me.items[i]-1).padStart(2,'0')+'_icon',x+1,y+2,23,21);
    text(String(i+1),x+5,y+6,8,'#ffe95e','center',true);
  }
  // 軌跡面板
  const px=230,py=y0+22,pw=234,ph=74; // 軌跡映射區（原版黑格 220-474,18-101，保留原版格線不填黑）
  if(p){
    const s=SUBS[p.type];
    const aim=p.flipAim>0?p.aim.map(v=>-v):p.aim;
    const pts=bezier([0,0],[s.p1x,aim[0]],[s.p2x,aim[1]],[s.aimCount-1,aim[2]],s.aimCount);
    ctx.strokeStyle='#ffe95e';ctx.lineWidth=2;ctx.beginPath();
    pts.forEach((pt,i)=>{
      const X=px+10+(p.facing>0?pt[0]/(s.aimCount)* (pw-20):(1-pt[0]/s.aimCount)*(pw-20));
      const Y=py+ph/2+pt[1]*(ph/2-6)/42;
      i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);
    });ctx.stroke();ctx.lineWidth=1;
    // 控制點
    ctx.fillStyle='#4df3ff';
    [[s.p1x,aim[0]],[s.p2x,aim[1]],[s.aimCount-1,aim[2]]].forEach(pt=>{
      const X=px+10+(p.facing>0?pt[0]/s.aimCount*(pw-20):(1-pt[0]/s.aimCount)*(pw-20));
      ctx.beginPath();ctx.arc(X,py+ph/2+pt[1]*(ph/2-6)/42,4,0,7);ctx.fill();
    });
    const liveDelay=Math.round((performance.now()-(b.turnStart||performance.now()))/10)+(p.turnExtra||0);
    text(String(liveDelay),249,y0+37,14,'#9fd8ff','center',true); // DELAY 數字窗：本回合耗時 cs
    box(289,y0+64,55,10,'rgba(0,0,0,.6)');box(289,y0+64,55*clamp(liveDelay/2400,0,1),10,'#37d67a');
  }
  // 力道條
  box(221,y0+110,252,10,'rgba(0,0,0,.7)','#557');
  const pwv=b.charging?b.power:(b.torp?b.torp.power:0);
  const grad=ctx.createLinearGradient(221,0,473,0);grad.addColorStop(0,'#37d67a');grad.addColorStop(.6,'#ffe95e');grad.addColorStop(1,'#ff5040');
  ctx.fillStyle=grad;ctx.fillRect(222,y0+111,250*pwv/100,8);
  // 洋流羅盤
  const cx=143,cy=y0+38; // 洋流羅盤置入 hud 左窗 121-165,16-60（推定）
  ctx.strokeStyle='#9fe3ff';ctx.beginPath();ctx.arc(cx,cy,20,0,7);ctx.stroke();
  const cvx=b.currentVec[0],cvy=b.currentVec[1],str=Math.hypot(cvx,cvy);
  if(str>0){ctx.strokeStyle='#ffe95e';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+cvx*6,cy+cvy*6);ctx.stroke();ctx.lineWidth=1;}
  text('洋流'+(b.currentInfo?['↓','→','↑','←'][b.currentInfo.dir]+b.currentInfo.str:''),cx,y0+76,10,'#bfe9ff','center');
  // M/E 條
  if(p){
    const mv=clamp(p.moveLeft/SUBS[p.type].move,0,1),ev=clamp(p.hp/p.maxHp,0,1);
    box(188,y0+18,13,82,'rgba(0,0,0,.7)');
    box(188,y0+18+82*(1-mv),13,82*mv,'#35a7ff');
    box(492,y0+18,13,82,'rgba(0,0,0,.7)');
    box(492,y0+18+82*(1-ev),13,82*ev,'#37d67a');
  }
  // 船員臉
  if(p)sheet('sub'+String(p.type).padStart(2,'0')+'_face',Math.floor(frame/8),84,80,530,y0+25,84,80,false);
  text(b.map.name,602,y0+116,10,'#bfe9ff','center',true);
}
function updateBattle(dt){
  const b=battle;if(!b||paused||showHelp)return;
  if(b.boom){b.boom.frame++;if(b.boom.frame>40)b.boom=null;}
  if(b.phase==='firing'&&b.torp){
    const t=b.torp;
    const steps=14;
    for(let k=0;k<steps;k++){
      t.step+=1;t.dx+=b.currentVec[0]/TORP_STEP_INC[t.p.type];t.dy+=b.currentVec[1]/TORP_STEP_INC[t.p.type]; // 洋流每step漂移=向量/艇型步增量（證實）
      const i=Math.min(Math.floor(t.step),t.pts.length-1);
      const x=t.pts[i][0]+t.dx,y=t.pts[i][1]+t.dy;
      let hit=null;
      for(const q of b.players){if(q.alive&&q!==t.p&&Math.abs(x-q.x)<36&&Math.abs(y-q.y)<28)hit=q;}
      if(hit||t.step>=t.endStep||(!t.p.ultra&&terrainAt(b,x,y))||x<0||x>WORLD.w||y<0||y>WORLD.h){
        explode(b,x,y,t.step,hit);return;
      }
    }
    const i=Math.min(Math.floor(t.step),t.pts.length-1);
    b.camX=clamp(t.pts[i][0]+t.dx-320,0,WORLD.w-640);
    b.camY=clamp(t.pts[i][1]+t.dy-160,0,WORLD.h-WORLD.viewH);
    return;
  }
  if(b.phase==='boom'){
    if(--b.wait<=0){
      if(checkOver())return;
      const p=b.current;
      if(p&&p.double){p.double=false;b.phase='aim';b.msg=p.name+' 連續發射！';
        if(p.ai){const plan=aiThink(p);if(plan)fire(p,plan.power);else endTurn();}
      }else if(p&&p.ai)endTurn();
      else b.phase='aim'; // 玩家射完仍可移動，F3 結束
    }
    return;
  }
  if(b.phase!=='aim'||!b.current)return;
  const p=b.current;
  b.timer-=dt;
  if(b.timer<=0){b.msg='時間到';endTurn();return;}
  if(p.ai){
    if(--b.wait>0)return;
    const plan=aiThink(p);
    centerCam(p);
    if(plan)fire(p,plan.power);else endTurn();
    return;
  }
  // 玩家移動（每步扣2，證實）
  let mx=0,my=0;
  if(keys.ArrowLeft)mx-=1;if(keys.ArrowRight)mx+=1;
  if(keys.ArrowUp)my-=1;if(keys.ArrowDown)my+=1;
  if(!mx&&moveLatch.x){mx=moveLatch.x;} if(!my&&moveLatch.y){my=moveLatch.y;}
  moveLatch.x=0;moveLatch.y=0;
  if((mx||my)&&p.moveLeft>=2){
    const step=(mx&&my)?1:2;
    const nx=p.x+mx*step,ny=p.y+my*step;
    if(nx>36&&nx<WORLD.w-36&&ny>28&&ny<WORLD.h-28&&!terrainAt(b,nx,ny)){
      p.x=nx;p.y=ny;p.moveLeft-=2;checkCloseFight(p);
      if(mx)p.facing=mx;
      centerCam(p);
    }
  }
  // 軌跡調整（步進±2/±5、hold上限，韓版證實；台版按鍵未解採此映射）
  if(p.noAim<=0){
    const s=SUBS[p.type];
    const adj=(idx,d)=>{p.aim[idx]=clamp(p.aim[idx]+d,-(idx<2?s.aimYlim:40),idx<2?s.aimYlim:40);};
    const st=keys._hold>15?5:2;
    let any=false;
    if(keys.Insert){adj(0,-st);any=true;} if(keys.Delete){adj(0,st);any=true;}
    if(keys.Home){adj(1,-st);any=true;} if(keys.End){adj(1,st);any=true;}
    if(keys.PageUp){adj(2,-st);any=true;} if(keys.PageDown){adj(2,st);any=true;}
    if(touchAim.p1u){adj(0,-st);any=true;} if(touchAim.p1d){adj(0,st);any=true;}
    if(touchAim.p2u){adj(1,-st);any=true;} if(touchAim.p2d){adj(1,st);any=true;}
    if(touchAim.p3u){adj(2,-st);any=true;} if(touchAim.p3d){adj(2,st);any=true;}
    for(const q of aimLatch.splice(0))adj(q[0],q[1]*2); // 短按佇列：幀間輕點不遺失
    keys._hold=any?(keys._hold||0)+1:0;
  }
  sfxLoop(36,b.charging);
  sfxLoop(37,!!(mx||my));
  if(b.charging){b.power=Math.min(100,b.power+dt*85);if(b.power>=100)releaseFire();}
}
function releaseFire(){
  const b=battle;if(!b||!b.charging)return;
  b.charging=false;
  fire(b.current,Math.max(6,b.power));
  b.power=0;
}
const touchAim={};const aimLatch=[];const moveLatch={x:0,y:0};

/* ---------- 輸入 ---------- */
function canvasPos(e){
  const r=cv.getBoundingClientRect();
  const cx=(e.touches?e.touches[0].clientX:e.clientX),cy=(e.touches?e.touches[0].clientY:e.clientY);
  return [(cx-r.left)/r.width*640,(cy-r.top)/r.height*480];
}
const inRect=(x,y,rx,ry,rw,rh)=>x>=rx&&x<=rx+rw&&y>=ry&&y<=ry+rh;
/* 手機觸控熱區擴大（第三輪）：不改原版版面座標，只把點選判定往外擴，桌機滑鼠維持原熱區 */
const COARSE=matchMedia('(pointer:coarse)').matches;
function hit(x,y,rx,ry,rw,rh,px,py){if(!COARSE)return inRect(x,y,rx,ry,rw,rh);
  return inRect(x,y,rx-(px||0),ry-(py||0),rw+2*(px||0),rh+2*(py||0));}
/* 列表列：觸控時取最近一列（列高20邏輯px，豎版實際僅約12px） */
function hitRow(x,y,x0,x1,firstY,rowH,count){
  if(x<x0||x>x1)return -1;
  if(!COARSE){const i=Math.floor((y-(firstY-9))/rowH);return i>=0&&i<count?i:-1;}
  let best=-1,bd=1e9;
  for(let i=0;i<count;i++){const d=Math.abs(y-(firstY+i*rowH));if(d<bd){bd=d;best=i;}}
  return bd<=rowH?best:-1;
}
function onClick(x,y){
  unlockAudio();
  if(showHelp){showHelp=false;return;}
  if(paused){paused=false;return;}
  sfx(63);
  if(screen==='title'){go('server');return;}
  if(screen==='server'){
    if(!loginDone){
      if(hit(x,y,286,246,179,19,6,13)){ // OK 量測熱區（帳密空白直接進）
        loginDone=true;$('loginId').style.display=$('loginPw').style.display=$('loginOkBtn').style.display='none';
        roomMsg='';
      }
      return;
    }
    {const i=hitRow(x,y,0,390,145,20,SERVERS.length);if(i>=0){serverName=SERVERS[i][0];go('lobby');return;}}
    if(hit(x,y,520,438,120,42,4,4))go('title');
    return;
  }
  if(screen==='lobby'){
    if(createOpen){
      if(hit(x,y,349,242,137,18,6,12)){createOpen=false;go('room');} // CREATE ROOM 鈕量測
      else if(hit(x,y,449,291,62,29,8,8))createOpen=false; // CANCEL
      return;
    }
    if(hit(x,y,484,84,145,18,0,11)){go('shop');return;}
    if(hit(x,y,0,276,135,15,0,13)){createOpen=true;return;}
    {const i=hitRow(x,y,0,421,145,20,ROOMS.length);if(i>=0){go('room');return;}}
    if(hit(x,y,520,438,120,42,4,4))go('server');
    return;
  }
  if(screen==='shop'){
    if(hit(x,y,520,438,120,42,4,4)){go('room');return;}
    for(let row=0;row<2;row++){
      if(hit(x,y,0,row?266:140,36,48,8,10)){shopScroll[row]=(shopScroll[row]+8)%9;return;}
      if(hit(x,y,604,row?266:140,36,48,8,10)){shopScroll[row]=(shopScroll[row]+1)%9;return;}
      for(let c=0;c<4;c++){
        const it=ITEMS[row*9+(shopScroll[row]+c)%9];
        if(hit(x,y,42+c*140,row?247:121,120,67,8,8)){
          if(carry.includes(it.id))shopMsg='已攜帶 '+it.name;
          else if(carry.length>=4)shopMsg='攜帶已滿 4 個';
          else if(money<it.price)shopMsg='金錢不足';
          else{money-=it.price;carry.push(it.id);shopMsg='購買 '+it.name+'：'+it.desc;saveMeta();sfx(63);}
          return;
        }
      }
    }
    for(let i=0;i<carry.length;i++)if(hit(x,y,10+i*61,403,53,44,4,9)){
      const id=carry.splice(i,1)[0];money+=ITEMS[id-1].price;shopMsg='退回 '+ITEMS[id-1].name;saveMeta();return;
    }
    return;
  }
  if(screen==='room'){
    if(hit(x,y,484,84,145,18,0,11)){go('shop');return;}
    if(hit(x,y,520,438,120,42,4,4)){go('lobby');return;}
    if(hit(x,y,8,84,119,18,0,11)){ // READY
      const on=slots.filter(s=>s.on);
      if(on.length<2){roomMsg='至少需要 2 艘潛艇';return;}
      if(new Set(on.map(s=>s.team)).size<2){roomMsg='至少需要兩個隊伍';return;}
      // 背景續載未完時，先等本場必需圖（地圖＋出賽潛艇＋HUD）再開戰，不卡首屏
      const mapId=mapSel===0?irnd(1,9):mapSel;
      const need=['hud','map'+mapId+'_bg','map'+mapId+'_terrain'];
      on.forEach(sl=>{const p='sub'+String(sl.type).padStart(2,'0');need.push(p+'_idle',p+'_torp',p+'_boom',p+'_face',p+'_gray');});
      roomMsg='載入戰鬥素材中…';
      ensureImages(need).then(()=>startBattle(false,mapId));
      return;
    }
    // 選艇格
    for(let i=0;i<13;i++){
      const gx=431+(i%3)*67,gy=117+Math.floor(i/3)*66;
      if(hit(x,y,gx,gy,57,49,5,8)){slots[selSlot].type=i<12?i:-1;return;} // 第13格=隨機「?」（證實）
    }
    // 隊伍列選人
    const rowY=[110,164,218];
    for(let i=0;i<slots.length;i++){
      const sl=slots[i];if(!sl.on)continue;
      const inTeam=slots.slice(0,i).filter(s=>s.on&&s.team===sl.team).length;
      if(hit(x,y,30+inTeam*74,rowY[sl.team],70,34,2,9)){selSlot=i;return;}
    }
    if(hit(x,y,288,304,47,24,1,10)){itemMode=true;return;}
    if(hit(x,y,338,304,46,24,1,10)){itemMode=false;return;}
    if(hit(x,y,286,368,100,92,6,6)){mapSel=(mapSel+1)%10;return;}
    // 單機設定鈕
    if(hit(x,y,8,276,78,30,2,4)){
      const on=slots.filter(s=>s.on).length;
      if(on<8){const s=slots.find(s=>!s.on);s.on=true;s.team=on%2;s.ai=true;}
      else slots[7].on=false;
      if(!slots[selSlot].on)selSlot=0;
      return;
    }
    if(hit(x,y,90,276,78,30,2,4)){if(selSlot!==0)slots[selSlot].team=(slots[selSlot].team+1)%3;return;}
    if(hit(x,y,172,276,78,30,2,4)){if(selSlot!==0)slots[selSlot].ai=!slots[selSlot].ai;return;}
    if(hit(x,y,8,314,78,30,2,4)){aiLevel=(aiLevel+1)%3;return;}
    if(hit(x,y,90,314,78,30,2,4)){mapSel=(mapSel+1)%10;return;}
    if(hit(x,y,172,314,78,30,2,4)){itemMode=!itemMode;return;}
    return;
  }
  if(screen==='battle'){
    const b=battle;if(!b)return;
    // 道具格
    const slotXY=[[25,102],[64,100],[103,98],[142,96]];
    for(let i=0;i<4;i++)if(hit(x,y,slotXY[i][0]-4,WORLD.viewH+slotXY[i][1]-4,33,33,3,10)){
      if(b.current&&!b.current.ai&&b.phase==='aim')useItem(b.current,i);
      return;
    }
    // 點畫面置中/捲動
    if(y<WORLD.viewH){b.camX=clamp(b.camX+x-320,0,WORLD.w-640);b.camY=clamp(b.camY+y-160,0,WORLD.h-WORLD.viewH);}
    return;
  }
  if(screen==='result'){
    if(hit(x,y,352,436,150,32,6,8)){go('room');return;}
    if(hit(x,y,520,438,120,42,4,4)){go('lobby');return;} // EXIT
    return;
  }
}
cv.addEventListener('pointerdown',e=>{const[x,y]=canvasPos(e);onClick(x,y);});
document.addEventListener('keydown',e=>{
  unlockAudio();
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Insert','Delete','Home','End','PageUp','PageDown','Backspace'].includes(e.code))e.preventDefault();
  keys[e.code]=true;
  if(e.code==='F1'){e.preventDefault();showHelp=!showHelp;return;}
  if(showHelp){showHelp=false;return;}
  if(screen==='title'){go('server');return;}
  if(screen==='server'&&!loginDone&&(e.code==='Enter')){loginDone=true;$('loginId').style.display=$('loginPw').style.display=$('loginOkBtn').style.display='none';return;}
  if(screen==='battle'&&battle){
    const b=battle,p=b.current;
    if(e.code==='F3'){e.preventDefault();if(p&&!p.ai)endTurn();return;}
    if(e.code==='Backspace'&&p&&!p.ai){p.aim=[0,0,0];return;}
    if(p&&!p.ai&&b.phase==='aim'){
      if(e.code==='Space'&&!b.charging){b.charging=true;b.power=0;}
      if(['Digit1','Digit2','Digit3','Digit4'].includes(e.code))useItem(p,+e.code.slice(-1)-1);
    }
    if(e.code==='Numpad5'&&p)centerCam(p);
  }
});
document.addEventListener('keyup',e=>{
  keys[e.code]=false;
  if(e.code==='Space'&&screen==='battle')releaseFire();
});
$('loginOkBtn').addEventListener('click',e=>{e.stopPropagation();unlockAudio();sfx(63);
  loginDone=true;$('loginId').style.display=$('loginPw').style.display=$('loginOkBtn').style.display='none';roomMsg='';});
$('pauseBtn').addEventListener('click',e=>{e.stopPropagation();unlockAudio();showHelp=!showHelp;});
/* 觸控大按鈕（第三輪）：多點觸控各自 pointer capture、按下回饋＋震動、短按佇列 */
function buzz(ms){try{if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}
const AIM_IDX={p1u:[0,-1],p1d:[0,1],p2u:[1,-1],p2d:[1,1],p3u:[2,-1],p3d:[2,1]};
document.querySelectorAll('#touch button[data-k]').forEach(btn=>{
  const k=btn.dataset.k,active=new Set();
  const dn=e=>{e.preventDefault();if(performance.now()<touchGuardUntil)return;unlockAudio();
    try{btn.setPointerCapture(e.pointerId);}catch(err){}
    if(active.size===0){
      btn.classList.add('on');buzz(12);
      if(k==='up'){keys.ArrowUp=true;moveLatch.y=-1;}
      else if(k==='down'){keys.ArrowDown=true;moveLatch.y=1;}
      else if(k==='left'){keys.ArrowLeft=true;moveLatch.x=-1;}
      else if(k==='right'){keys.ArrowRight=true;moveLatch.x=1;}
      else if(k==='item'){const b=battle;if(b&&b.current&&!b.current.ai&&b.phase==='aim')useItem(b.current,0);}
      else if(k==='skip'){const b=battle;if(b&&b.current&&!b.current.ai)endTurn();}
      else{touchAim[k]=true;aimLatch.push(AIM_IDX[k]);}
    }
    active.add(e.pointerId);
  };
  const up=e=>{e.preventDefault();active.delete(e.pointerId);
    if(active.size>0)return;
    btn.classList.remove('on');
    if(k==='up')keys.ArrowUp=false;else if(k==='down')keys.ArrowDown=false;
    else if(k==='left')keys.ArrowLeft=false;else if(k==='right')keys.ArrowRight=false;
    else touchAim[k]=false;
  };
  btn.addEventListener('pointerdown',dn);
  btn.addEventListener('pointerup',up);
  btn.addEventListener('pointercancel',up);
  btn.addEventListener('contextmenu',e=>e.preventDefault());
});
const fireBtn=$('fireBtn'),fireActive=new Set();
fireBtn.addEventListener('pointerdown',e=>{e.preventDefault();if(performance.now()<touchGuardUntil)return;unlockAudio();
  try{fireBtn.setPointerCapture(e.pointerId);}catch(err){}
  if(fireActive.size===0){fireBtn.classList.add('on');buzz(15);
    const b=battle;if(b&&b.current&&!b.current.ai&&b.phase==='aim'){b.charging=true;b.power=0;}}
  fireActive.add(e.pointerId);});
const fireUp=e=>{e.preventDefault();fireActive.delete(e.pointerId);
  if(fireActive.size>0)return;
  fireBtn.classList.remove('on');buzz(25);releaseFire();};
fireBtn.addEventListener('pointerup',fireUp);
fireBtn.addEventListener('pointercancel',fireUp);
fireBtn.addEventListener('contextmenu',e=>e.preventDefault());
/* 暫停鈕：鈕內按下＋鈕內放開才觸發，擦到/滑過不算（比照爆爆王防誤觸） */
const touchPause=$('touchPause');let pauseDown=false;
touchPause.addEventListener('pointerdown',e=>{e.preventDefault();pauseDown=true;touchPause.classList.add('on');});
touchPause.addEventListener('pointerup',e=>{e.preventDefault();touchPause.classList.remove('on');
  const r=touchPause.getBoundingClientRect();
  if(pauseDown&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){unlockAudio();showHelp=!showHelp;}
  pauseDown=false;});
touchPause.addEventListener('pointercancel',()=>{pauseDown=false;touchPause.classList.remove('on');});
/* 失焦/切背景重置觸控狀態，避免按鍵卡住 */
function resetTouch(){for(const k in keys)keys[k]=false;for(const k in touchAim)touchAim[k]=false;
  document.querySelectorAll('#touch button.on').forEach(b=>b.classList.remove('on'));
  if(battle&&battle.charging)releaseFire();}
window.addEventListener('blur',resetTouch);
document.addEventListener('visibilitychange',()=>{if(document.hidden)resetTouch();});
document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('#stage,#touch'))e.preventDefault();});

/* ---------- 主迴圈 ---------- */
let lastT=performance.now();
function loop(now){
  requestAnimationFrame(loop);
  const dt=Math.min(0.05,(now-lastT)/1000);lastT=now;frame++;
  ctx.fillStyle='#02121f';ctx.fillRect(0,0,W,H);
  if(screen==='loading')drawLoading();
  else if(screen==='title')drawTitle();
  else if(screen==='server')drawServer();
  else if(screen==='lobby')drawLobby();
  else if(screen==='shop')drawShop();
  else if(screen==='room')drawRoom();
  else if(screen==='battle'){updateBattle(dt);drawBattle();}
  else if(screen==='result')drawResult();
  if(showHelp){
    img('help',0,0,640,480,true);
    box(120,285,400,34,'rgba(0,30,60,.92)','#9fe3ff');
    text('單機版：AI 與伺服器流程為模擬追加；點畫面關閉說明',320,302,14,'#ffe95e','center',true);
  }
}
loadImages(()=>{go('title');});
requestAnimationFrame(loop);

/* ---------- 自動測試掛鉤 ---------- */
window.__BM={
  get screen(){return screen;},get battle(){return battle;},get result(){return result;},
  get loadStats(){return loadStats;},get loadDone(){return loadDone;},
  go,startBattle,ensureImages,useItem,ITEMS,SUBS,
  setMap(m){mapSel=m;},setSlots(cfg){cfg.forEach((c,i)=>Object.assign(slots[i],c));},
  login(){loginDone=true;$('loginId').style.display=$('loginPw').style.display=$('loginOkBtn').style.display='none';},
  click:onClick,
  async autoBattle(maxTurns){
    // AI vs AI 快速模擬（不經動畫）：回傳統計
    const stats={turns:0,shots:0,hits:0,winner:null,stuck:false};
    startBattle(true);
    const b=battle;
    while(!b.over&&stats.turns<(maxTurns||300)){
      const p=b.current;if(!p)break;
      const plan=aiThink(p);
      if(plan){
        const r=simulateShot(b,p,p.aim,plan.power);
        stats.shots++;
        b.torp={p,pts:firePoints(p,p.aim),step:r.step,endStep:r.step,dx:0,dy:0,power:plan.power};
        const before=b.hits;
        explode(b,r.x,r.y,r.step,typeof r.hit==='object'?r.hit:null);
        if(b.hits>before)stats.hits++;
        b.phase='aim';
      }
      stats.turns++;
      if(checkOver())break;
      nextTurn();
      if(stats.turns%20===0)await new Promise(r=>setTimeout(r,0));
    }
    stats.winner=aliveTeams(b)[0];
    stats.stuck=!b.over;
    stats.alive=b.players.filter(p=>p.alive).length;
    return stats;
  }
};
