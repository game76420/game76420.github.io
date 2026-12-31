'use strict';
/* 神奇機器 HTML 版第二輪碰撞幾何
   證據：87 關零件/座標/音樂/密碼、零件密度/質量/restitution(表B+4)/friction(表B+6)、
   重力/浮力公式（512 subpixel）、tick 約 29.587fps（PIT divisor 5041、每 frame 8 ticks）、
   零件箱順序、goal 函式字面條件。polygon 逐點座標已由 slot2 靜態模擬提取
   （資料/polygons.json），碰撞改 polygon 邊/SAT MTV；凹多邊形 MTV、slide 摩擦細節、
   rope 精確迭代仍為近似/推導，報告明標，不冒充原版逐幀結果。 */
const D = window.TIM_DATA;
const W = 576, H = 368; // 遊戲區邏輯尺寸；畫面本體640x480見UI段
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const PART = {}; D.parts.forEach(p => PART[p.type] = p);
const BALLS = new Set([0,9,28,43,44]);
const DYNAMIC = new Set([0,4,9,11,12,13,15,17,19,22,28,29,31,36,42,43,44,45]);
const ROTATORS = new Set([3,5,6,14,31,38,40,50]);
const STRETCH = new Set([1,2,5,46,48]); // 47彎角牆不可拉伸
/* 第二輪碰撞幾何：POLY 為 slot2 靜態模擬提取的原版 polygon byte offset
   （資料/polygons.json；45/58 型別有座標，13/58 證實無 polygon/點數0）。
   p=state0未翻轉，f=state0翻轉，s=state變體（鍵尾 f 為翻轉）。
   牆1/46/48與輸送帶5/鼠輪6為公式矩形，不入表。超出有效 state 的鄰表垃圾值不採用。 */
const POLY={"0":{"p":[[8,0],[23,0],[31,8],[31,23],[23,31],[8,31],[0,23],[0,8]]},"2":{"p":[[0,0],[15,15],[15,31],[0,16]],"f":[[0,15],[15,0],[15,16],[0,31]],"s":{"1":[[0,0],[31,15],[31,31],[0,16]],"1f":[[0,15],[31,0],[31,16],[0,31]],"2":[[0,0],[47,15],[47,31],[0,16]],"2f":[[0,15],[47,0],[47,16],[0,31]],"3":[[0,0],[63,15],[63,31],[0,16]],"3f":[[0,15],[63,0],[63,16],[0,31]]}},"3":{"p":[[0,32],[79,3],[79,8],[44,21],[44,34],[36,34],[36,24],[0,36]],"s":{"1":[[0,17],[79,17],[79,21],[44,21],[44,34],[36,34],[36,21],[0,21]],"1f":[[0,17],[79,17],[79,21],[44,21],[44,34],[36,34],[36,21],[0,21]],"2":[[0,3],[79,32],[79,36],[44,24],[44,34],[36,34],[36,21],[0,8]],"2f":[[0,3],[79,32],[79,36],[44,24],[44,34],[36,34],[36,21],[0,8]]}},"4":{"p":[[0,10],[12,0],[22,0],[31,10],[31,28],[19,43],[11,43],[0,29]]},"9":{"p":[[8,0],[23,0],[31,8],[31,23],[23,31],[8,31],[0,23],[0,8]]},"11":{"p":[[0,24],[19,0],[25,0],[45,24],[45,63],[43,63],[43,26],[34,16],[11,16],[2,26],[2,63],[0,63]]},"12":{"p":[[0,7],[10,0],[36,26],[36,37],[10,40]],"f":[[3,26],[29,0],[39,10],[29,40],[3,37]]},"13":{"p":[[0,0],[31,0],[31,31],[0,31]]},"14":{"p":[[8,0],[23,0],[31,8],[31,23],[23,31],[8,31],[0,23],[0,8]]},"15":{"p":[[0,18],[11,0],[37,0],[47,18],[47,35],[39,47],[8,47],[0,34]]},"16":{"p":[[0,0],[44,18],[63,20],[63,27],[44,29],[0,47]],"f":[[0,20],[19,18],[63,0],[63,47],[19,29],[0,27]],"s":{"1":[[0,10],[44,18],[63,20],[63,27],[44,29],[0,37]],"1f":[[0,20],[19,18],[71,10],[71,37],[19,29],[0,27]],"2":[[0,15],[44,18],[63,20],[63,27],[44,29],[0,32]],"2f":[[0,20],[19,18],[71,15],[71,32],[19,29],[0,27]]}},"17":{"p":[[0,19],[10,40],[25,40],[36,20],[27,47],[8,47]]},"18":{"p":[[9,37],[18,6],[60,0],[63,20],[47,30],[47,39],[34,51],[22,51]],"f":[[0,20],[3,0],[45,6],[54,37],[41,51],[29,51],[16,39],[16,30]]},"19":{"p":[[0,14],[5,0],[37,18],[27,27],[20,27]],"f":[[10,18],[42,0],[47,14],[27,27],[20,27]]},"20":{"p":[[28,0],[39,1],[39,5],[28,6]],"f":[[0,0],[11,1],[11,5],[0,6]]},"21":{"p":[[8,8],[15,8],[15,9],[8,9]],"s":{"4":[[15,24],[8,24],[8,23],[15,23]],"4f":[[15,24],[8,24],[8,23],[15,23]]}},"22":{"p":[[103,0],[134,0],[127,47],[111,47]],"f":[[0,0],[31,0],[24,47],[8,47]],"s":{"1":[[103,5],[134,5],[127,47],[111,47]],"1f":[[0,5],[31,5],[24,47],[8,47]],"2":[[103,10],[134,10],[127,47],[111,47]],"2f":[[0,10],[31,10],[24,47],[8,47]]}},"24":{"p":[[0,11],[22,0],[31,14],[23,31],[3,31]],"f":[[0,14],[9,0],[31,11],[28,31],[8,31]]},"25":{"p":[[0,4],[23,4],[31,0],[31,16],[23,12],[0,12]],"f":[[8,4],[31,4],[31,12],[8,12],[0,16],[0,0]]},"26":{"p":[[21,0],[71,0],[71,31],[21,31]]},"27":{"p":[[0,30],[7,10],[18,1],[63,3],[63,9],[27,16],[12,30]],"f":[[0,3],[45,1],[56,10],[63,30],[51,30],[36,16],[0,9]]},"28":{"p":[[3,0],[11,0],[14,4],[14,10],[11,14],[3,14],[0,10],[0,4]]},"31":{"p":[[17,42],[33,12],[40,13],[42,37],[66,60],[66,68],[56,78],[23,67],[0,76]],"f":[[49,37],[51,13],[58,12],[74,42],[91,76],[68,67],[35,78],[25,68],[25,60]]},"32":{"p":[[0,15],[9,9],[29,9],[38,18],[38,22],[27,32],[11,32],[0,22]]},"33":{"p":[[0,8],[6,0],[30,0],[36,7],[36,16],[17,35],[0,16]]},"34":{"p":[[0,53],[20,0],[39,55],[25,61],[25,72],[16,72],[16,61]]},"35":{"p":[[0,12],[16,0],[47,5],[47,20],[26,21],[9,27]],"f":[[38,27],[21,21],[0,20],[0,5],[31,0],[47,12]],"s":{"1":[[5,21],[17,10],[47,5],[47,20],[26,21],[9,27]],"1f":[[38,27],[21,21],[0,20],[0,5],[30,10],[43,21]]}},"36":{"p":[[4,0],[10,0],[14,51],[0,51]]},"37":{"p":[[0,4],[10,0],[17,11],[39,7],[39,26],[17,20],[11,33],[0,31]],"f":[[0,7],[22,11],[29,0],[39,4],[39,31],[28,33],[22,20],[0,26]],"s":{"1":[[0,8],[9,4],[16,14],[39,16],[39,18],[16,20],[9,27],[0,24]],"1f":[[0,16],[23,14],[30,4],[39,8],[39,24],[30,27],[23,30],[0,18]]}},"39":{"p":[[0,11],[47,11],[47,27],[0,27]]},"40":{"p":[[8,47],[18,17],[28,47]]},"42":{"p":[[0,6],[12,0],[23,6],[23,10],[0,10]]},"43":{"p":[[7,0],[15,0],[22,8],[22,15],[14,22],[8,22],[0,15],[0,8]]},"44":{"p":[[3,0],[11,0],[14,4],[14,10],[11,14],[3,14],[0,10],[0,4]]},"45":{"p":[[8,31],[14,22],[21,31]]},"47":{"p":[[0,0],[19,1],[30,12],[31,31],[16,31],[16,20],[11,15],[0,15]],"s":{"1":[[0,31],[1,12],[12,1],[31,0],[31,15],[20,15],[15,20],[15,31]],"1f":[[0,31],[1,12],[12,1],[31,0],[31,15],[20,15],[15,20],[15,31]],"2":[[0,16],[11,16],[16,11],[16,0],[31,0],[30,19],[19,30],[0,31]],"2f":[[0,16],[11,16],[16,11],[16,0],[31,0],[30,19],[19,30],[0,31]],"3":[[0,0],[15,0],[15,11],[20,16],[31,16],[31,31],[12,30],[1,19]],"3f":[[0,0],[15,0],[15,11],[20,16],[31,16],[31,31],[12,30],[1,19]]}},"50":{"p":[[0,19],[26,0],[53,24],[48,46],[6,46]],"f":[[0,24],[27,0],[53,19],[47,46],[5,46]]},"55":{"p":[[0,0],[84,0],[84,15],[0,15]]},"56":{"p":[[25,0],[25,60],[114,60],[114,0],[248,0],[248,182],[0,182]],"s":{"1":[[240,0],[248,0],[248,16],[246,20],[244,20],[242,16],[240,16]],"1f":[[240,0],[248,0],[248,16],[246,20],[244,20],[242,16],[240,16]]}},"57":{"p":[[0,0],[31,0],[31,1],[0,1]],"s":{"1":[[0,0],[31,0],[31,15],[0,15]],"1f":[[0,0],[31,0],[31,15],[0,15]]}}};
const NO_POLY=new Set([7,8,10,23,29,30,38,41,49,51,52,53,54]);
const CONNECT_PT={4:[16,47],11:[21,2],17:[18,0],33:[18,35],36:[11,60],45:[15,2],55:[48,0],57:[16,0]};
const FPS = 1193182/5041/8; // 約29.587，PIT divisor證實、fps推導
const SFX = {bounce:'0003_BOUNCE1',bounce2:'0004_BOUNCE2',pop:'0014_POP',explo:'0008_EXPLO',
 gun:'0011_GUNSHOT',cannon:'0006_CANNON',cat:'0007_CAT',mouse:'0013_MOUSE',glass:'0010_GLASS',
 rocket:'0015_ROCKET',switch:'0017_SWITCH',fan:'0009_FAN',belt:'0001_BELT',bike:'0002_BIKE',
 hum:'0012_HUM',shears:'0016_SHEARS',teeter:'0018_TEETER',whew:'0019_WHEW',step:'0020_FOOTSTEP'};
const MUSIC_FILE = {1001:'1001_TIM',1002:'1002_TIM_EURO',1003:'1003_TIM_FUNK',1004:'1004_TIM_REGG',
 1005:'1005_TIM_ZYDI',1006:'1006_TIM_ROCK',1007:'1007_TIM_WEST',1008:'1008_TIM_BLUZ',
 1009:'1009_TIM_CLAS',1010:'1010_TIM_SLSA',1011:'1011_TIM_PLKA',1012:'1012_TIM_CRUZ',
 1013:'1013_TIM_ROK2',1014:'1014_TIM_RMNT',1015:'1015_TIM_FUSN',1016:'1016_TIM_METL'};

/* goal 規則：依關卡目標文字 + goal 函式比較型別推導（逐關證據等級見報告）。
   kind: gone=全部消失/破掉, goneN=消失至少N, alive=全部存活, below/above=全部掉出/飛出,
   on=全部開啟, lit=全部點燃, fired=全部發射, broken=全部打破, notBroken=全部未打破,
   inType=全部進入指定型別區域, nearType=全部靠近指定型別, state=全部進入狀態,
   custom=特殊（見 evalGoal） */
const GOAL_RULES = {
 1:['inType',9,47],2:['inType',0,47],3:['gone',4],4:['below',0],5:['nearType',28,48],
 6:['state',6,'spin'],7:['broken',15],8:['gone',4],9:['state',17,'lowered'],10:['fired',27],
 11:['on',24],12:['inType',44,47],13:['state',14,'spin'],14:['fired',18],15:['fired',18],
 16:['lit',45],17:['gone',19],18:['custom','mortHome'],19:['state',31,'ride'],20:['custom','cross'],
 21:['below',12],22:['goneN',4,3],23:['custom','sort23'],24:['alive',4],25:['custom','rightBalloons'],
 26:['custom','cave'],27:['gone',4],28:['inType',28,47],29:['below',28],30:['gone',4],
 31:['inType',9,46],32:['fired',27],33:['gone',4],34:['state',13,'sprung'],35:['inType',0,47],
 36:['custom','shootout'],37:['custom','mortHomeL'],38:['inType',0,1],39:['custom','trapCatBucket'],
 40:['inType',9,1],41:['custom','catHome'],42:['gone',19],43:['state',17,'lowered'],
 44:['custom','overNet'],45:['gone',4],46:['custom','saveBob'],47:['state',17,'lowered'],
 48:['state',31,'ride'],49:['custom','sort49'],50:['gone',4],51:['broken',15],
 52:['state',11,'trapped'],53:['above',36],54:['above',36],55:['state',17,'punched'],
 56:['lit',45],57:['below',42],58:['state',6,'spin'],59:['custom','bucketHole'],60:['below',12],
 61:['state',11,'trapped'],62:['gone',4],63:['above',36],64:['fired',18],65:['broken',15],
 66:['custom','knockOff'],67:['above',36],68:['state',11,'trapped'],69:['on',29],
 70:['notBroken',15],71:['custom','shaft'],72:['inType',28,17],73:['fired',18],74:['below',42],
 75:['gone',19],76:['alive',4],77:['custom','together'],78:['custom','freePokey'],
 79:['inType',0,47],80:['inType',9,47],81:['inType',43,17],82:['inType',9,47],
 83:['lit',45],84:['custom','pattern'],85:['inType',11,1],86:['custom','mortHome'],
 87:['above',36]};

let sprites = {}, spritesReady = false;
function loadSprites(){
  const jobs = [];
  for (const name in D.sprites){
    sprites[name] = D.sprites[name].map((sz,i)=>{
      const im = new Image();
      im.src = 'image/'+name+'/'+String(i).padStart(3,'0')+'.png';
      jobs.push(new Promise(r=>{im.onload=r;im.onerror=r;}));
      return im;
    });
  }
  window._sierraImg=new Image();window._sierraImg.src='image/SIERRA_SCR.png';
  jobs.push(new Promise(r=>{window._sierraImg.onload=r;window._sierraImg.onerror=r;}));
  return Promise.all(jobs).then(()=>{spritesReady=true;});
}

let G = null; // game state
let audioOn = true, musicOn = true, musicEl = null, audioUnlocked = false;
let solved=new Set(),score=0;
try{solved=new Set(JSON.parse(localStorage.getItem('tim_solved')||'[]'));
    score=+localStorage.getItem('tim_score')||0;}catch(e){}

function scaleGravity(g){ return g<140 ? (g>>2)+1 : (g>278 ? g<<1 : g); }
function scalePressure(p){ return p<70 ? (p>>1) : (p<<4); }

function makeEntity(rec, id){
  const [type,x,y,w,h,flags,app,c1,c2,plug,bx,by,rx,ry,seg,sec] = rec;
  const def = PART[type] || {density:3776,name:'零件'+type};
  const e = {id,type,x,y,w:Math.abs(w)||def.w||32,h:Math.abs(h)||def.h||32,
    flags,app,conn:[c1,c2],plug,locked:sec!==2,placed:false,sec,
    dyn: sec===1 || (sec===2 && DYNAMIC.has(type)),
    vx:0,vy:0,dead:false,on:false,spin:0,angle:0,frame:0,state:{},
    beltPt:[bx,by],ropePt:[rx,ry],ropePt2:[rec[22]||0,rec[23]||0],beltLineDist:rec[24]||0,segLen:seg||0,restY:y,homeX:x,homeY:y};
  if (type===21) e.on = false; // 插座開關；type26發電機靠旋轉供電
  if (type===25) e.on = false; // 手電筒原版app0=關，碰撞開關
  return e;
}

function loadLevel(n, freeform){
  const lv = freeform ? {n:0,title:'自由模式',goal:'自由創造你想要的機器。可以調整重力與氣壓。',
      bonus:[0,0],pressure:67,gravity:272,music:1001,parts:[],bin:freeformBin()}
    : D.levels[n-1];
  G = {level:lv, n:freeform?0:n, freeform:!!freeform, mode:'edit', tick:0,
    entities: lv.parts.map((r,i)=>makeEntity(r,i)),
    bin: lv.bin.map(([t,c,tpl])=>({type:t,count:c,tpl:tpl[0],tpls:tpl})), // tpl逐顆清單（異規格）
    selBin:null, sel:null, connectMode:null, connectFirst:null,
    bonus: lv.bonus[0]+lv.bonus[1], bonus1:lv.bonus[0], bonus2:lv.bonus[1], won:false, msg:'', msgT:0,
    gravity:lv.gravity, pressure:lv.pressure, bullets:[], fx:[]};
  // 皮帶/繩索實體不畫本體、保留連接；其餘照常
  UI.screen='game'; UI.binScroll=0;
  UI.dialog=freeform?null:{kind:'cp'}; // 進關卡原版控制面板覆蓋（截圖證據）
  updateHUD();
  playMusic(lv.music);
  draw();
}
function freeformBin(){
  return D.parts.filter(p=>p.bin_order>=0&&p.bin_order<=44)
    .sort((a,b)=>a.bin_order-b.bin_order)
    .map(p=>[p.type,5,[[p.type,-1,-1,p.w,p.h,0,0,-1,-1,-1,0,0,0,0,0,2]]]);
}
function nextTpl(it){ // 依剩餘數量取下一顆逐顆模板（同型別異規格證據）
  if(it.tpls&&it.tpls.length) return it.tpls[Math.min(it.tpls.length-it.count,it.tpls.length-1)];
  return it.tpl;
}
/* ---------- 原版 UI（第三輪：640x480 原圖+原座標，座標由原版截圖模板比對量測，
   圖組/子圖編號見報告07；繁中只換文字內容，圖內英文牌匾保留原圖） ---------- */
const VIEW_W=640, VIEW_H=480, OX=8, OY=8; // 遊戲區原點（金邊框內）
const UI={screen:'sierra',dialog:null,binScroll:0,pointer:[-99,-99],pressed:null,
  volume:3,selectN:1,input:'',inputMode:null,hoverBtn:null,titleT:0,credits:false};
function updateHUD(){
  const b=$('btnRun'),s=$('btnStop');
  if(b)b.classList.toggle('hidden',!!G&&G.mode==='run');
  if(s)s.classList.toggle('hidden',!G||G.mode!=='run');
}
function setInfo(t){ if(G)G.info=t; }
function showOverlay(){}
function hideOverlay(){ UI.dialog=null; }
function img(group,idx){ const s=sprites[group]; return s&&s[idx]&&s[idx].complete&&s[idx].naturalWidth?s[idx]:null; }
function drawImg(group,idx,x,y,w,h){
  const im=img(group,idx); if(!im)return false;
  ctx.drawImage(im,x,y,w==null?im.naturalWidth:w,h==null?im.naturalHeight:h); return true;
}
function tileImg(group,idx,x,y,w,h){
  const im=img(group,idx); if(!im){ctx.fillStyle='#7a4a21';ctx.fillRect(x,y,w,h);return;}
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  for(let ty=y;ty<y+h;ty+=im.naturalHeight)for(let tx=x;tx<x+w;tx+=im.naturalWidth)
    ctx.drawImage(im,tx,ty);
  ctx.restore();
}
function uiText(t,x,y,size,color,align,bold){
  ctx.save();ctx.fillStyle=color||'#000';ctx.textAlign=align||'left';ctx.textBaseline='top';
  ctx.font=(bold?'bold ':'')+(size||14)+'px "Noto Sans TC","Microsoft JhengHei",sans-serif';
  ctx.fillText(t,x,y);ctx.restore();
}
function wrapText(t,x,y,maxW,size,color,lineH,align){
  ctx.save();ctx.font=(size||14)+'px "Noto Sans TC","Microsoft JhengHei",sans-serif';
  const lines=[];let cur='';
  for(const ch of String(t)){
    if(ch==='\n'){lines.push(cur);cur='';continue;}
    if(ctx.measureText(cur+ch).width>maxW&&cur){lines.push(cur);cur=ch;}else cur+=ch;
  }
  if(cur)lines.push(cur);ctx.restore();
  lines.forEach((ln,i)=>uiText(ln,align==='center'?x+maxW/2:x,y+i*(lineH||20),size,color,align||'left'));
  return lines.length*(lineH||20);
}
/* 木紋金框對話框（GP_BORD 拼件：42木紋、12-15金角、32-35木邊） */
function woodFrame(x,y,w,h){
  tileImg('GP_BORD',42,x,y,w,h);
  ctx.strokeStyle='#8a6d2f';ctx.lineWidth=3;ctx.strokeRect(x+1,y+1,w-2,h-2);
  drawImg('GP_BORD',12,x,y);drawImg('GP_BORD',13,x+w-24,y);
  drawImg('GP_BORD',14,x,y+h-24);drawImg('GP_BORD',15,x+w-24,y+h-24);
}
function yellowPanel(x,y,w,h){
  tileImg('CP',58,x,y,w,h);
  ctx.strokeStyle='#c9a227';ctx.lineWidth=2;ctx.strokeRect(x+1,y+1,w-2,h-2);
  drawImg('CP',10,x,y);drawImg('CP',11,x+w-24,y);
  drawImg('CP',12,x,y+h-25);drawImg('CP',13,x+w-24,y+h-21);
}
function banner(x,y,w,text){
  drawImg('CP',0,x,y);drawImg('CP',2,x+w-24,y);
  const im=img('CP',1);
  if(im){ctx.save();ctx.beginPath();ctx.rect(x+24,y,w-48,20);ctx.clip();
    for(let tx=x+24;tx<x+w-24;tx+=8)ctx.drawImage(im,tx,y);ctx.restore();}
  else{ctx.fillStyle='#f3d27a';ctx.fillRect(x+24,y,w-48,20);}
  uiText(text,x+w/2,y+2,14,'#000','center',true);
}
function plaqueBtn(x,y,w,label,id){
  const pressed=UI.pressed===id;
  drawImg('GP_BORD',29,x,y+(pressed?1:0));
  tileImg('GP_BORD',30,x+8,y+(pressed?1:0),w-16,21);
  drawImg('GP_BORD',31,x+w-8,y+(pressed?1:0));
  uiText(label,x+w/2,y+3+(pressed?1:0),13,'#000','center',true);
  UI.hotspots.push({id,x,y,w,h:22});
}
function binItems(){ return G?[...G.bin].sort((a,b)=>PART[a.type].bin_order-PART[b.type].bin_order):[]; }
function renderBin(){ draw(); }
function updateEditBtns(){}
function drawGameFrame(){
  ctx.fillStyle='#00a2a2';ctx.fillRect(0,0,576,360);
  // 金邊框（GP_BORD 角+邊磚）
  drawImg('GP_BORD',0,0,0);drawImg('GP_BORD',1,560,0);
  drawImg('GP_BORD',2,0,344);drawImg('GP_BORD',3,560,344);
  for(let x=16;x<560;x+=8){drawImg('GP_BORD',6,x,0);drawImg('GP_BORD',6,x,352);}
  for(let y=16;y<344;y+=8){drawImg('GP_BORD',4,0,y);drawImg('GP_BORD',4,568,y);}
  ctx.strokeStyle='#f3b200';ctx.lineWidth=2;ctx.strokeRect(1,1,574,358);
  // 零件箱
  ctx.fillStyle='#00f3f3';ctx.fillRect(576,0,64,360);
  ctx.strokeStyle='#f3b200';ctx.lineWidth=2;ctx.strokeRect(575,1,64,358);
  // GP_MENU 小動畫（函式0x15faa公式；計數器循環長未解，24幀循環推導）
  const si=((UI.animT||0)>>2)%24;
  ctx.save();ctx.beginPath();ctx.rect(576,10,56,50);ctx.clip();
  ctx.fillStyle='#7ec8f7';ctx.fillRect(576,10,56,50);
  drawImg('GP_MENU',0,576,10);
  const di=si<4?0:((si-4)*2)%56, bp=si<4?0:((si-4)*4)%56;
  drawImg('GP_MENU',1,520+di,26);drawImg('GP_MENU',1,520+di-56,26);
  drawImg('GP_MENU',2,520+bp-2,32);drawImg('GP_MENU',2,520+bp-58,32);
  if(si<6)drawImg('GP_MENU',[3,4,5,6,3,3][si],[600,596,596,596,608,613][si],[19,16,15,19,19,19][si]);
  if(si<4)drawImg('GP_MENU',7,586,42);
  else drawImg('GP_MENU',8+(si&3),[592,594,592,593][si&3],[26,24,27,25][si&3]);
  ctx.restore();
  UI.hotspots.push({id:'startMachine',x:576,y:0,w:64,h:64});
  // 雙箭頭捲動鈕
  if(!drawImg('GP_BORD',11,575,66)){ctx.fillStyle='#f3d27a';ctx.fillRect(576,64,64,26);}
  if(UI.pressed==='binUp')drawImg('GP_BORD',40,584,69);
  if(UI.pressed==='binDown')drawImg('GP_BORD',41,605,69);
  UI.hotspots.push({id:'binUp',x:576,y:67,w:28,h:24});
  UI.hotspots.push({id:'binDown',x:608,y:67,w:32,h:24});
  // 零件箱圖示直列（ICONS 原圖+數量）
  const items=binItems(),slotH=52,top=100,visible=5;
  if(UI.binScroll>=items.length)UI.binScroll=0;
  for(let i=0;i<visible;i++){
    const it=items[UI.binScroll+i];if(!it)break;
    const y=top+i*slotH,im=img('ICONS',it.type);
    if(G.selBin===it.type){ctx.strokeStyle='#1d6b1d';ctx.lineWidth=2;ctx.strokeRect(577,y+1,54,50);}
    if(im)ctx.drawImage(im,576+(56-im.naturalWidth)/2,y+(42-im.naturalHeight)/2);
    if(it.count>0)uiText(String(it.count),604,Math.min(353,y+(im?im.naturalHeight:24)+(42-(im?im.naturalHeight:24))/2+1),11,'#000','center',true);
    UI.hotspots.push({id:'bin:'+it.type,x:576,y,w:56,h:slotH});
  }
}
function drawDigits(value,x,y,digits,strip){
  const s=String(Math.max(0,Math.round(value))).padStart(digits,'0').slice(-digits);
  const im=img('SCORE2',strip||0);
  for(let i=0;i<digits;i++){
    const dx=x+i*32,d=+s[i];
    ctx.fillStyle='#000';ctx.fillRect(dx,y,24,43);
    const stripIm=img('SCORE2',d<5?0:1);
    if(stripIm){
      // 證實公式0x15a7e：pitch21、裁切窗高43、strip_y=6-21*(d%5)
      ctx.save();ctx.beginPath();ctx.rect(dx,y,24,43);ctx.clip();
      ctx.drawImage(stripIm,dx,y-21-21*(d%5)); // 窗口中心校準（pitch21證實）
      ctx.restore();
    }else uiText(s[i],dx+12,y+16,20,'#fff','center',true);
  }
}
function drawScore(){
  ctx.fillStyle='#000';ctx.fillRect(0,360,640,120);
  drawImg('SCORE1',0,3,367);drawImg('SCORE1',1,263,367);drawImg('SCORE1',2,437,367);
  drawDigits(score,48,394,6,0);
  drawDigits(G?G.bonus1:0,292,394,4,0);
  drawDigits(G?G.bonus2:0,472,394,4,0);
}
function drawPreview(x,y,w,h){
  ctx.save();ctx.fillStyle='#00a2a2';ctx.fillRect(x,y,w,h);
  ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  ctx.translate(x,y);ctx.scale(w/576,h/360);
  drawConnections();
  const sorted=[...G.entities].sort((a,b)=>(a.sec-b.sec)||(a.y-b.y));
  for(const e of sorted)drawEntity(e);
  ctx.restore();
  ctx.strokeStyle='#c9a227';ctx.lineWidth=3;ctx.strokeRect(x,y,w,h);
}
function slider(x,y,value,min,max,id){
  drawImg('CP',9,61,y+29);
  const px=61+Math.round(value*160/max);
  drawImg('CP',6,px,y+24);
  UI.hotspots.push({id,x:65,y:y,w:161,h:49});
}
function drawCP(){
  ctx.fillStyle='#00a2a2';ctx.fillRect(8,8,560,352);
  woodFrame(32,32,512,312);
  banner(60,39,444,G.freeform?'自由模式':'第 '+G.n+' 關：'+G.level.title);
  yellowPanel(44,66,208,265);
  drawImg('CP',3,83,66); // Control Panel 牌匾原圖
  const btn=(id,idx,x,y,idxPressed)=>{
    drawImg('CP',UI.pressed===id&&idxPressed!=null?idxPressed:idx,x,y);
    const im=img('CP',idx);UI.hotspots.push({id,x,y,w:im?im.naturalWidth:24,h:im?im.naturalHeight:24});
  };
  btn('cpPlay',G.mode==='run'?17:16,58,91,17);
  btn('cpVolUp',37,88,93,38);btn('cpVolDown',39,88,111,40);
  btn('cpVolume',20,110,96);
  for(let i=1;i<=UI.volume;i++)drawImg('CP',20+i,[133,136,142,148,155,163][i-1],105-2*(i-1));
  btn('cpRestart',31,188,92,32);
  btn('cpQuit',18,216,96,19);
  if(G.freeform){
    btn('cpSave',29,166,139,30);drawImg('CP',33,150,140);
    btn('cpLoad',29,216,139,30);drawImg('CP',35,200,140);
  }else btn('cpFree',27,57,134,28);
  btn('cpSelect',41,109,133,42);
  drawImg('CP',5,100,178); // Gravity 牌匾
  drawImg('CP',7,65,200);
  slider(65,200,G.gravity,0,512,'cpGravity');
  drawImg('CP',4,91,254); // Air Pressure 牌匾
  drawImg('CP',8,65,276);
  slider(65,276,G.pressure,0,128,'cpPressure');
  drawPreview(272,72,256,160);
  yellowPanel(272,255,256,76);
  wrapText(G.freeform?'在自由模式中，你可以創造任何你想要的機器。':G.level.goal,276,260,248,14,'#000',20);
  UI.hotspots.push({id:'cpClose',x:272,y:72,w:256,h:160});
}
function drawDialog(){
  const d=UI.dialog;if(!d)return;
  if(d.kind==='cp'){drawCP();return;}
  if(d.kind==='select'){
    woodFrame(32,32,512,312);
    banner(168,39,192,'選擇關卡');
    ctx.fillStyle='#000';ctx.fillRect(48,72,400,216);
    const page=UI.selectPage||0;
    for(let i=0;i<21;i++){
      const n=page*21+i+1;if(n>87)break;
      const lv=D.levels[n-1],unlocked=n===1||solved.has(n-1)||solved.has(n);
      uiText('第 '+n+' 關：'+lv.title,52,76+i*10,9,
        n===UI.selectN?'#fff':(unlocked?'#0f0':'#f66'));
      UI.hotspots.push({id:'selRow:'+n,x:48,y:76+i*10,w:400,h:10});
    }
    yellowPanel(460,66,32,32);drawImg('CP',UI.pressed==='selPageUp'?38:37,464,74);
    yellowPanel(460,264,32,32);drawImg('CP',UI.pressed==='selPageDown'?40:39,464,272);
    yellowPanel(496,300,40,40);drawImg('CP',UI.pressed==='selGo'?17:16,504,303);
    UI.hotspots.push({id:'selPageUp',x:460,y:66,w:32,h:32});
    UI.hotspots.push({id:'selPageDown',x:460,y:264,w:32,h:32});
    UI.hotspots.push({id:'selGo',x:496,y:300,w:40,h:40});
    banner(32,316,96,'密碼');
    ctx.fillStyle='#000';ctx.fillRect(144,316,304,16);
    uiText(UI.input+(UI.inputMode==='password'?'▌':''),148,318,12,'#fff');
    UI.hotspots.push({id:'pwField',x:144,y:316,w:304,h:16});
    if(d.msg)uiText(d.msg,288,296,12,'#a00','center');
    return;
  }
  if(d.kind==='save'||d.kind==='load'){
    woodFrame(48,49,224,280);
    banner(80,52,160,d.title);
    ctx.fillStyle='#000';ctx.fillRect(64,86,184,16);
    uiText('localStorage',68,88,11,'#fff');
    ctx.fillStyle='#000';ctx.fillRect(64,112,128,128);
    (d.names||[]).slice(0,12).forEach((nm,i)=>{
      uiText(nm+'.TIM',68,124+i*10,9,'#0f0');
      UI.hotspots.push({id:'file:'+nm,x:64,y:124+i*10,w:128,h:10});
    });
    drawImg('CP',37,196,120);drawImg('CP',39,196,232);
    banner(48,268,84,'檔名：');
    ctx.fillStyle='#000';ctx.fillRect(144,268,112,16);
    uiText(UI.input+(UI.inputMode==='file'?'▌':''),148,270,11,'#fff');
    UI.hotspots.push({id:'fileField',x:144,y:268,w:112,h:16});
    if(d.msg)uiText(d.msg,160,288,11,'#a00','center');
    plaqueBtn(64,304,80,d.kind==='save'?'儲存':'讀取',d.kind==='save'?'fileSave':'fileLoad');
    plaqueBtn(192,304,80,'取消','dlgClose');
    return;
  }
  // 通用框證實幾何：木框(176,112)-(400,248)、橫幅(184,116,w208)、黃面板(184,144,208,90)
  woodFrame(176,112,224,136);
  banner(184,116,208,d.title||'');
  if(d.kind==='completed'){
    banner(184,128,208,d.title||'');
    const lines=String(d.text||'').split('\n');
    lines.forEach((ln,i)=>banner(184,156+i*28,208,ln));
    uiText('（點按鈕繼續）',288,232,11,'#fff','center');
    UI.hotspots.push({id:'winChoice',x:176,y:112,w:224,h:136});
    return;
  }else{
    yellowPanel(184,144,208,90);
    wrapText(d.text||'',188,148,200,13,'#000',18);
  }
  const btns=d.buttons||[{id:'dlgClose',label:'繼續'}];
  if(btns.length===1)plaqueBtn(200,212,80,btns[0].label,btns[0].id);
  else{plaqueBtn(200,212,70,btns[0].label,btns[0].id);
       plaqueBtn(306,212,70,btns[1].label,btns[1].id);}
}
function drawCursor(){
  const [x,y]=UI.pointer;if(x<-50)return;
  let idx=0;
  const labelCursor={cpPlay:16,cpClose:16,cpVolUp:17,cpVolDown:17,cpVolume:17,cpRestart:18,
    cpSelect:19,cpFree:20,cpQuit:21,cpSave:22,cpLoad:23,cpGravity:24,cpPressure:25,startMachine:26};
  if(UI.hoverBtn&&labelCursor[UI.hoverBtn]!=null)idx=labelCursor[UI.hoverBtn];
  else if(drag)idx=2;
  else if(G&&G.selBin===8)idx=8;
  else if(G&&G.selBin===10)idx=9;
  else if(UI.hoverBtn)idx=2;
  const im=img('MOUSE',idx);
  if(im)ctx.drawImage(im,x,y);else{ctx.fillStyle='#fff';ctx.fillRect(x,y,3,3);}
}

/* ---------- 音訊 ---------- */
function unlockAudio(){ audioUnlocked=true; if(musicEl && musicOn) musicEl.play().catch(()=>{}); }
function playMusic(id){
  if (musicEl){ musicEl.pause(); musicEl=null; }
  const f = MUSIC_FILE[id]; if(!f) return;
  musicEl = new Audio('sound/'+f+'.ogg'); musicEl.loop=true; musicEl.volume=.08*UI.volume;
  if (musicOn && audioUnlocked) musicEl.play().catch(()=>{});
}
let lastSfx={};
function sfx(name){
  if(!audioOn || !audioUnlocked || UI.volume<=0) return;
  const now=performance.now(); if(lastSfx[name] && now-lastSfx[name]<120) return;
  lastSfx[name]=now;
  const a=new Audio('sound/'+SFX[name]+'.ogg'); a.volume=.12*UI.volume; a.play().catch(()=>{});
}

/* ---------- 繪圖 ---------- */
function spriteFor(e){
  const set = sprites['PART'+e.type]; if(!set||!set.length) return null;
  let idx = e.app||0;
  if (e.type===5) idx = Math.min(set.length-1, (e.app||0) + (e.spin? (G.tick>>2)%7:0));
  else if (e.type===21) idx = 0; // appearance4為狀態非子圖（稽核修正）
  else if (e.type===26||e.type===38) idx = Math.min(set.length-1,(e.app||0)+(e.spin||e.state.powered?(G.tick>>2)%4:0));
  else if (e.type===45) idx = 0; // 火焰幀疊加不取代本體
  else if (e.type===15) idx = e.state.broken?Math.min(set.length-1,13+((G.tick>>3)%13)):0;
  else if (e.type===29) idx = (e.app||0)+(e.on?1:0);
  else if (e.type===13) idx = e.state.sprung?Math.min(set.length-1,10+Math.min(10,(e.state.sprungT||0)>>1)):((e.state.wind||0)%8);
  else if (e.type===31) idx = e.state.ride?(G.tick>>2)%4:0;
  else if (e.type===40) idx = e.spin?(G.tick>>2)%4:0;
  else if (e.type===12) idx = e.state.catState>=2?2+((G.tick>>2)%8):(e.state.catState===1?1:0);
  else if (e.type===42) idx = e.state.fleeT>0?(e.state.fleeFrame||0):0;
  else if (e.type===14) idx = e.spin?(G.tick>>2)%4:0;
  else if (e.state.frame!=null) idx = e.state.frame;
  else if (e.type===4 && e.state.popped) return null;
  idx = Math.max(0,Math.min(set.length-1,idx));
  return set[idx];
}
function drawEntity(e){
  if (e.dead) return;
  if (e.type===8||e.type===10) return; // 線條另畫
  const im = spriteFor(e);
  ctx.save();
  const flipX = !!(e.flags&0x10), flipY = !!(e.flags&0x20);
  ctx.translate(e.x+e.w/2, e.y+e.h/2);
  if (e.angle) ctx.rotate(e.angle);
  ctx.scale(flipX?-1:1, flipY?-1:1);
  if (im && im.complete && im.naturalWidth){
    if ([1,46,48].includes(e.type)){
      // 牆磚平鋪 16px
      for(let ty=-e.h/2; ty<e.h/2; ty+=16)
        for(let tx=-e.w/2; tx<e.w/2; tx+=16)
          ctx.drawImage(im,tx,ty,Math.min(16,e.w/2-tx),Math.min(16,e.h/2-ty));
    } else if (e.type===2){
      ctx.drawImage(im,-e.w/2,-e.h/2,e.w,e.h);
    } else {
      // 動畫幀尺寸不同時以底部中心對齊
      const dw=Math.max(e.w,im.naturalWidth), dh=Math.max(e.h,im.naturalHeight);
      ctx.drawImage(im,-dw/2,e.h/2-dh,dw,dh);
    }
  } else {
    ctx.fillStyle='#888'; ctx.fillRect(-e.w/2,-e.h/2,e.w,e.h);
  }
  ctx.restore();
  if (e.type===25 && e.on && G.mode==='run'){ // 手電筒光束（推定呈現）
    ctx.save(); ctx.fillStyle='rgba(255,240,150,.35)';
    const dir = (e.flags&0x10)?-1:1;
    ctx.beginPath(); ctx.moveTo(e.x+e.w/2,e.y+e.h/2);
    ctx.lineTo(e.x+e.w/2+dir*180,e.y-30); ctx.lineTo(e.x+e.w/2+dir*180,e.y+e.h+30);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  if(e.type===45&&e.state.lit){const f=img('PART45',1+((G.tick>>2)%5));if(f)ctx.drawImage(f,e.x+16,e.y-6);}
  if(e.type===29&&e.on){const f=img('PART29',(e.app||0)+1);if(f)ctx.drawImage(f,e.x-8,e.y-8);}
  if (G.sel===e && G.mode==='edit'){
    ctx.save();ctx.strokeStyle='#0a0';ctx.lineWidth=1;ctx.setLineDash([4,3]);
    ctx.strokeRect(e.x-2,e.y-2,e.w+4,e.h+4);ctx.restore();
  }
}
function center(e){ return [e.x+e.w/2, e.y+e.h/2]; }
function connPoint(e,kind,other){
  // 連接點優先序：關卡紀錄 belt/rope connect pos > slot2/init 證實連接點 > 中心（推導）
  if(kind==='belt'&&e.beltPt&&(e.beltPt[0]||e.beltPt[1]))return [e.x+e.beltPt[0],e.y+e.beltPt[1]];
  if(kind==='rope'&&e.ropePt&&(e.ropePt[0]||e.ropePt[1]))return [e.x+e.ropePt[0],e.y+e.ropePt[1]];
  if(e.type===7){ // 滑輪 init 連接點 (0,8)/(15,8)，依對端左右選（推導）
    const right=other&&center(other)[0]>=e.x+8; return [e.x+(right?15:0),e.y+8]; }
  if(e.type===23)return [e.x+7,e.y+((e.flags&0x20)?14:1)]; // slot2 172c:19db
  if(e.type===3){ const st=teeterState(e); const pts=[[5,27],[73,3]]; const pts1=[[4,2],[75,2]]; const pts2=[[6,3],[74,27]];
    const pair=st===0?pts:st===1?pts1:pts2; const right=other&&center(other)[0]>=e.x+40; const p=pair[right?1:0]; return [e.x+p[0],e.y+p[1]]; }
  if(e.type===18){ const p=(e.flags&0x10)?[1,3]:[62,3]; return [e.x+p[0],e.y+p[1]]; }
  if(e.type===19){ const p=(e.flags&0x10)?[1,15]:[45,15]; return [e.x+p[0],e.y+p[1]]; }
  if(e.type===22){ const p=(e.flags&0x10)?[11,0]:[114,0]; return [e.x+p[0],e.y+p[1]+5*Math.min(2,e.state.plungerState||0)]; }
  if(e.type===27){ const p=(e.flags&0x10)?[42,18]:[18,18]; return [e.x+p[0],e.y+p[1]]; }
  if(e.type===31){ const p=(e.flags&0x10)?[75,45]:[16,45]; return [e.x+p[0],e.y+p[1]]; }
  const cp=CONNECT_PT[e.type]; if(cp)return [e.x+cp[0],e.y+cp[1]];
  return center(e);
}
function drawConnections(){
  for (const e of G.entities){
    if (e.dead || (e.type!==8 && e.type!==10)) continue;
    const a=G.entities[e.conn[0]], b=G.entities[e.conn[1]];
    if(!a||!b||a.dead||b.dead) continue;
    ctx.save();
    if (e.type===8){ // 皮帶：原版標題圖視覺證據為黑色細雙線；線寬1、間距推導
      const [ax,ay]=connPoint(a,'belt',b),[bx,by]=connPoint(b,'belt',a);
      ctx.strokeStyle='#000'; ctx.lineWidth=1;
      const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy)||1;
      const off=Math.max(3,Math.min(8,(e.beltLineDist||a.beltLineDist||b.beltLineDist||14)/2));
      const nx=-dy/len*off,ny=dx/len*off;
      ctx.beginPath();ctx.moveTo(ax+nx,ay+ny);ctx.lineTo(bx+nx,by+ny);
      ctx.moveTo(ax-nx,ay-ny);ctx.lineTo(bx-nx,by-ny);ctx.stroke();
    } else { // 繩：標題圖取樣 palette index6 約 #f3b200，細單線（視覺證據+推導）
      const [ax,ay]=connPoint(a,'rope',b),[bx,by]=connPoint(b,'rope',a);
      ctx.strokeStyle='#f3b200'; ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
    }
    ctx.restore();
  }
  // 滑輪繩：零件-滑輪連線（同繩色/線寬）
  for (const e of G.entities){
    if (e.dead||e.type!==7) continue;
    for (const ci of e.conn){
      const o=G.entities[ci]; if(!o||o.dead||o.type===7&&ci<e.id) continue;
      const [ax,ay]=connPoint(e,'rope',o),[bx,by]=connPoint(o,'rope',e);
      ctx.save();ctx.strokeStyle='#f3b200';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();ctx.restore();
    }
  }
}
function draw(){
  UI.animT=(UI.animT||0)+1; UI.hotspots=[];
  ctx.imageSmoothingEnabled=false;
  if(UI.screen==='sierra'){
    ctx.fillStyle='#000';ctx.fillRect(0,0,640,480);
    const im=img('SIERRA_SCR',0)||sprites.SIERRA_SCR;
    const scr=new Image(); // 由loadSprites另載
    if(window._sierraImg&&window._sierraImg.complete)ctx.drawImage(window._sierraImg,0,0,640,480);
    drawCursor();return;
  }
  if(UI.screen==='title'||UI.screen==='credits'){
    ctx.fillStyle='#00a2a2';ctx.fillRect(0,0,640,480);
    if(G){
      drawConnections();
      const sorted=[...G.entities].sort((a,b)=>(a.sec-b.sec)||(a.y-b.y));
      for(const e of sorted)drawEntity(e);
    }
    drawCursor();return;
  }
  drawGameFrame();
  ctx.save();ctx.beginPath();ctx.rect(OX,OY,560,344);ctx.clip();ctx.translate(OX,OY);
  if(G){
    drawConnections();
    const sorted=[...G.entities].sort((a,b)=>(a.sec-b.sec)||(a.y-b.y));
    for(const e of sorted)drawEntity(e);
    for (const b of G.bullets){
      const im=img('PART20',0);
      if(im){ctx.save();if(b.vx<0){ctx.translate(b.x+20,b.y);ctx.scale(-1,1);ctx.drawImage(im,-20,-3);}else ctx.drawImage(im,b.x-20,b.y-3);ctx.restore();}
      else{ctx.fillStyle='#222';ctx.beginPath();ctx.arc(b.x,b.y,3,0,7);ctx.fill();}
    }
    for (const f of G.fx){
      ctx.save();ctx.globalAlpha=Math.max(0,1-f.t/30);
      ctx.fillStyle=f.color;ctx.beginPath();ctx.arc(f.x,f.y,f.r+f.t*1.6,0,7);ctx.fill();ctx.restore();
    }
    if(drag&&drag.ghost){
      const e=drag.ghost;ctx.save();ctx.globalAlpha=.75;drawEntity(e);ctx.restore();
    }
  }
  ctx.restore();
  drawScore();
  drawDialog();
  drawCursor();
}
function msg(t){ if(G){G.msg=t;G.msgT=180;} } // 原版無toast，不自創提示框

/* ---------- 物理（公式證實；碰撞/反彈/摩擦推定） ---------- */
function accelOf(e){
  const g=scaleGravity(G.gravity), p=scalePressure(G.pressure);
  if(e.type===20||e.type===41)return 0; // accel強制0證實
  const dens=(PART[e.type]||{}).density||3776;
  return (dens>p ? g-g*p/dens : (dens===p?0:g*dens/p-g))/512; // px/tick^2（公式證實）
}
function isStatic(e){ return !e.dyn || e.dead; }
function overlap(a,b){ return a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y; }
function clampNum(v,a,b){return Math.max(a,Math.min(b,v));}
function teeterState(e){
  if(e.state.teeterState==null)e.state.teeterState=(e.app===2?2:e.app===1?1:0);
  return e.state.teeterState;
}
function polyState(e){
  if(e.state.polyState!=null)return e.state.polyState;
  switch(e.type){
    case 2: return clampNum(Math.round(e.w/16)-1,0,3); // slot4 state=w/16-1（證實）
    case 3: return teeterState(e);
    case 16: return clampNum(e.state.bellowsState||0,0,2);
    case 21: return e.state.outletState!=null?e.state.outletState:(e.app>=4?4:0);
    case 22: return clampNum(e.state.plungerState||0,0,2);
    case 35: return e.state.punched?1:0;
    case 37: return e.state.cut?1:0;
    case 47: return clampNum(e.app||0,0,3);
    case 56: case 57: return e.app?1:0;
    default: return 0;
  }
}
function polyLocal(e){
  if(NO_POLY.has(e.type))return null;
  if(e.type===1||e.type===46||e.type===48) // 公式矩形 w-1/h-1（slot2 172c:48ab）
    return [[0,0],[Math.max(1,e.w-1),0],[Math.max(1,e.w-1),Math.max(1,e.h-1)],[0,Math.max(1,e.h-1)]];
  if(e.type===5||e.type===6) // 公式矩形 w/h 原值（slot2 172c:24d0/2ee1）
    return [[0,0],[e.w,0],[e.w,e.h],[0,e.h]];
  if(e.type===15&&e.state.broken) // 破裂後 obj+0x80=3，點 (8,47)(24,44)(39,47)（helper 172c:1c9e）
    return [[8,47],[24,44],[39,47]];
  const ent=POLY[e.type]; if(!ent)return null;
  const flip=!!(e.flags&0x10), st=polyState(e);
  if(st&&ent.s){
    if(ent.s[st+(flip?'f':'')])return ent.s[st+(flip?'f':'')];
    if(ent.s[st])return ent.s[st];
  }
  if(flip&&ent.f)return ent.f;
  return ent.p;
}
function worldPoly(e){const p=polyLocal(e);return p?p.map(q=>[e.x+q[0],e.y+q[1]]):null;}
function polyCentroid(p){let x=0,y=0;for(const q of p){x+=q[0];y+=q[1];}return [x/p.length,y/p.length];}
function signedArea2(p){let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1];}return a;}
function edgeOutward(p,i){
  const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
  // 螢幕座標多數點序 signedArea>0，外法線=(dy,-dx)；反序則取反
  return signedArea2(p)>=0?[dy/len,-dx/len]:[-dy/len,dx/len];
}
function pointInPoly(pt,p){
  let inside=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const xi=p[i][0],yi=p[i][1],xj=p[j][0],yj=p[j][1];
    if(((yi>pt[1])!==(yj>pt[1]))&&(pt[0]<(xj-xi)*(pt[1]-yi)/((yj-yi)||1e-9)+xi))inside=!inside;
  }
  return inside;
}
function segInt(a,b,c,d){
  const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  const o1=o(a,b,c),o2=o(a,b,d),o3=o(c,d,a),o4=o(c,d,b);
  if(((o1>0)!==(o2>0))&&((o3>0)!==(o4>0)))return true;
  const on=(p,q,r)=>Math.min(p[0],r[0])-0.01<=q[0]&&q[0]<=Math.max(p[0],r[0])+0.01&&
                     Math.min(p[1],r[1])-0.01<=q[1]&&q[1]<=Math.max(p[1],r[1])+0.01;
  return (Math.abs(o1)<0.01&&on(a,c,b))||(Math.abs(o2)<0.01&&on(a,d,b))||
         (Math.abs(o3)<0.01&&on(c,a,d))||(Math.abs(o4)<0.01&&on(c,b,d));
}
function polysTouch(p,q){
  for(let i=0;i<p.length;i++)for(let j=0;j<q.length;j++)
    if(segInt(p[i],p[(i+1)%p.length],q[j],q[(j+1)%q.length]))return true;
  return pointInPoly(p[0],q)||pointInPoly(q[0],p);
}
function satMTV(p,q){ // p=moving, q=partner；法線由 q 指向 p。凹多邊形為近似（明標）
  let best=null;
  const axes=[];
  for(const poly of [p,q])for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    if(len>0.01)axes.push([dy/len,-dx/len]);
  }
  const pc=polyCentroid(p),qc=polyCentroid(q);
  for(const ax of axes){
    let pmin=1e18,pmax=-1e18,qmin=1e18,qmax=-1e18;
    for(const v of p){const d=v[0]*ax[0]+v[1]*ax[1];pmin=Math.min(pmin,d);pmax=Math.max(pmax,d);}
    for(const v of q){const d=v[0]*ax[0]+v[1]*ax[1];qmin=Math.min(qmin,d);qmax=Math.max(qmax,d);}
    const overlap=Math.min(pmax,qmax)-Math.max(pmin,qmin);
    if(overlap<=0)return null;
    if(!best||overlap<best.depth){
      let nx=ax[0],ny=ax[1];
      if((pc[0]-qc[0])*nx+(pc[1]-qc[1])*ny<0){nx=-nx;ny=-ny;}
      best={nx,ny,depth:overlap};
    }
  }
  return best;
}
function contactInfo(e,s,ep,sp){
  if(!ep||!sp||!polysTouch(ep,sp))return null;
  const sat=satMTV(ep,sp), ec=polyCentroid(ep);
  if(sat&&sat.depth<=10){
    let edge=0,bs=-1e18;
    for(let i=0;i<sp.length;i++){const n=edgeOutward(sp,i),sc=n[0]*sat.nx+n[1]*sat.ny;
      if(sc>bs){bs=sc;edge=i;}}
    return {nx:sat.nx,ny:sat.ny,depth:sat.depth,edge};
  }
  // 深穿透/凹形 fallback：取離 moving 中心最近且中心在其外側的 partner 邊（近似，明標）
  let best=null;
  for(let i=0;i<sp.length;i++){
    const a=sp[i],b=sp[(i+1)%sp.length],n=edgeOutward(sp,i);
    const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
    if((ec[0]-mx)*n[0]+(ec[1]-my)*n[1]<-4)continue;
    const dx=b[0]-a[0],dy=b[1]-a[1],len2=dx*dx+dy*dy||1;
    let t=((ec[0]-a[0])*dx+(ec[1]-a[1])*dy)/len2;t=clampNum(t,0,1);
    const px=a[0]+dx*t,py=a[1]+dy*t,dist=Math.hypot(ec[0]-px,ec[1]-py);
    if(!best||dist<best.dist)best={dist,edge:i,nx:n[0],ny:n[1],ax:a[0],ay:a[1]};
  }
  if(!best)return sat?{nx:sat.nx,ny:sat.ny,depth:Math.min(sat.depth,6),edge:0}:null;
  let depth=0.1;
  for(const v of ep)depth=Math.max(depth,-((v[0]-best.ax)*best.nx+(v[1]-best.ay)*best.ny));
  return {nx:best.nx,ny:best.ny,depth:clampNum(depth,0.1,6),edge:best.edge};
}
function massOf(e){return Math.max(1,(PART[e.type]||{}).mass||1);}
function teeterImpulse(m){ // 172c:46df 質量分級 0x1c00..0x1000 subpixel（證實）
  return m<2?14:m<6?13:m<10?12:m<21?11:m<121?10:m<151?9:8;
}
function bucketContains(bucket,o){
  const cx=center(o)[0],cy=center(o)[1];
  return cx>bucket.x+4&&cx<bucket.x+32&&cy>bucket.y&&cy<bucket.y+bucket.h&&o.y+o.h>bucket.y+12;
}
/* slot0：partner 是否允許物理回應。回傳 true=veto（不做一般回應）。
   證據：work_collision/slot0.txt 逐型別反組譯。 */
function slot0(e,s,info){
  const edge=info?info.edge:-1;
  if(e.type===20&&s.type===4){popBalloon(s);return false;}
  switch(s.type){
    case 5: { // 輸送帶 172c:2514：頂邊0同向、底邊2反向，vx 脈衝 0x1000=8px/tick
      if(s.spin&&(edge===0||edge===2)){
        const dir=s.spin*(edge===0?1:-1);
        e.vx=dir>0?Math.min(8,e.vx+8):Math.max(-8,e.vx-8);
      } return false; }
    case 6: { // 鼠輪 172c:2f25->1a2bd：任意碰撞啟動，counter=100，方向依 flip
      if(!s.state.spinT)sfx('mouse');
      s.state.spinT=100; s.state.spinDir=(s.flags&0x10)?-1:1; return false; }
    case 3: { // 蹺蹺板 172c:3fe8 邊0/2/6 + 中心門檻36/44；衝量門檻0x7b6f未解，近似明標
      const st=teeterState(s), rel=center(e)[0]-s.x; let dir=0;
      if(edge===0){ if(rel>=44&&st!==2)dir=1; else if(rel<=36&&st!==0)dir=-1; }
      else if(edge===2){ if(st!==0)dir=-1; }
      else if(edge===6){ if(st!==2)dir=1; }
      if(!dir)return false;
      if(!(Math.abs(e.vy)*massOf(e)>15||e.state.groundedPrev))return false;
      s.state.teeterState=st+dir; s.state.frame=s.state.teeterState; sfx('teeter');
      for(const o of G.entities){ // 板上另一側物件彈射（172c:41af；vx符號推定）
        if(o===e||o.dead||!o.dyn)continue;
        const orel=center(o)[0]-s.x;
        if(orel<0||orel>80||o.y+o.h<s.y-12||o.y+o.h>s.y+44)continue;
        if(dir>0&&orel>=40)continue; if(dir<0&&orel<=40)continue;
        const imp=teeterImpulse(massOf(o)); o.vy=-imp; o.vx+=dir*imp/4; o.state.grounded=false;
      }
      return true; }
    case 15: if(!s.state.broken){breakFishbowl(s);return true;} return false;
    case 17: // 水桶 172c:0763：下落且中心在 x+4..x+32 允許落入
      return e.vy>0&&center(e)[0]>s.x+4&&center(e)[0]<s.x+32;
    case 21: { // 插座 172c:14d3：state ±4 切換、永遠 veto；方向依邊角，近似為切換
      const cur=polyState(s); s.state.outletState=cur>=4?0:4;
      s.on=s.state.outletState!==s.app; sfx('switch');
      if(e.type===20)e.vx-=1/512;
      return true; }
    case 39: { // 彈簧床 172c:3ebf：邊0且中心差<=14；state3額外-0x400
      if(edge===0&&Math.abs(center(e)[0]-center(s)[0])<=14){
        if(Math.abs(e.vx)>=2)e.vx/=2;
        const extra=s.state.trampState===3?2:0;
        e.vy=-Math.abs(e.vy)-extra; e.y=s.y+11-e.h-0.01;
        s.state.trampT=5; s.state.trampState=0; sfx('bounce2'); return true;
      } return false; }
    case 14: { // 齒輪 172c:1f78：轉動中氣球爆；其餘依邊給切向脈衝（helper細節推定）
      if(s.spin){
        if(e.type===4){popBalloon(e);return false;}
        const tx=-info.ny*s.spin,ty=info.nx*s.spin,vt=e.vx*tx+e.vy*ty;
        e.vx+=(tx*6-vt)*0.5; e.vy+=(ty*6-vt)*0.5;
      } return false; }
    case 16: { // 風箱 172c:0332：flip邊1/3、未flip邊0/4 觸發
      const trig=(s.flags&0x10)?(edge===1||edge===3):(edge===0||edge===4);
      if(trig&&!s.state.puffed){s.state.puffed=true;s.state.bellowsState=2;s.state.puffT=20;sfx('whew');
        for(const o of G.entities)if(!o.dead&&(o.type===4||BALLS.has(o.type))){
          const d=Math.hypot(center(o)[0]-center(s)[0],center(o)[1]-center(s)[1]);
          if(d<170){o.vx+=((s.flags&0x10)?-1:1)*3.5;o.vy-=1.5;}}}
      return false; }
    case 25: if(info&&info.ny<-0.7)s.on=true; return false; // 手電筒邊角0近似頂邊
    case 31: // 猴子 172c:2c83：邊<3且timer0 -> timer0x1c、state5/9
      if(edge<3&&!s.state.monkeyTimer){s.state.monkeyTimer=28;s.state.ride=true;s.state.spinT=10;}
      return false;
    case 35: // 拳擊手套 172c:0552：邊2觸發
      if(edge===2&&!s.state.punched){s.state.punched=true;s.state.frame=3;sfx('bounce2');
        e.vx+=((s.flags&0x10)?-1:1)*6;e.vy-=4;
        if(s.state.target)s.state.target.state.punched=true;}
      return false;
    case 37: { // 剪刀 172c:3824：flip邊1/2/4/5、未flip邊0/1/5/6觸發；特定邊戳氣球
      const flip=!!(s.flags&0x10);
      const trig=flip?[1,2,4,5].includes(edge):[0,1,5,6].includes(edge);
      const popEdge=flip?edge===7:edge===3;
      if(popEdge&&e.type===4)popBalloon(e);
      else if(trig&&!s.state.cutDone)s.state.cutPending=true;
      return false; }
    case 22: // 長引線炸藥 172c:323f：邊0或下落壓頂觸發
      if(edge===0||(e.vy>0&&info&&info.ny<-0.9&&e.y+e.h<s.y+12)){
        if(e.type!==20&&s.state.fuse==null)s.state.fuse=20;}
      return false;
    case 19: if(e.type===20&&s.state.fuse==null)s.state.fuse=20; return false;
    case 12: // 貓 172c:0c6c：被撞且state0 -> state1
      if(!s.state.catState){s.state.catState=1;s.state.catTimer=0;sfx('cat');}
      return false;
    default: return false;
  }
}
function collide(e){
  if (e.x<0){e.x=0;if(e.vx<0)e.vx=0;} // 邊界clamp，反彈係數自創移除
  if (e.x+e.w>W){e.x=W-e.w;if(e.vx>0)e.vx=0;}
  if (e.y<-80){e.y=-80;e.vy=Math.max(e.vy,0);}
  if (e.type===4&&e.y<0){e.y=0;e.vy=Math.max(e.vy,0);}
  e.state.grounded=false;
  let ep=worldPoly(e); if(!ep)return; // 無 polygon 移動物不碰撞（原版 0x0556 證實）
  for (const s of G.entities){
    if (s===e||s.dead||NO_POLY.has(s.type)) continue;
    const expand=s.type===56?260:14;
    if(e.x>s.x+s.w+expand||s.x>e.x+e.w+expand||e.y>s.y+s.h+expand||s.y>e.y+e.h+expand)continue;
    if((e.type===12&&s.type===42)||(e.type===42&&s.type===12))continue; // 原版偵測跳過貓鼠配對
    if(s.type===17&&bucketContains(s,e))continue;
    if(e.type===17&&bucketContains(e,s))continue;
    const sp=worldPoly(s); if(!sp)continue;
    const info=contactInfo(e,s,ep,sp); if(!info)continue;
    if(!isStatic(s)){
      // 動態-動態 0x3201：軸向彈性交換後整體減半，restitution dead code 不套用
      if(slot0(e,s,info)){touchDevice(e,s,info);continue;}
      const m1=massOf(e),m2=massOf(s),inv1=1/m1,inv2=1/m2,invSum=inv1+inv2;
      e.x+=info.nx*(info.depth+0.01)*inv1/invSum; e.y+=info.ny*(info.depth+0.01)*inv1/invSum;
      s.x-=info.nx*(info.depth+0.01)*inv2/invSum; s.y-=info.ny*(info.depth+0.01)*inv2/invSum;
      if(!(s.state.lastDynHit===G.tick&&s.state.lastDynPartner===e.id)){
        const u1=e.vx*info.nx+e.vy*info.ny,u2=s.vx*info.nx+s.vy*info.ny;
        if(u1-u2<0){
          const nu1=((m1-m2)*u1+2*m2*u2)/(m1+m2),nu2=((m2-m1)*u2+2*m1*u1)/(m1+m2);
          e.vx=(e.vx+(nu1-u1)*info.nx)/2; e.vy=(e.vy+(nu1-u1)*info.ny)/2;
          s.vx=(s.vx+(nu2-u2)*info.nx)/2; s.vy=(s.vy+(nu2-u2)*info.ny)/2;
          if(Math.abs(e.vx)<0.5&&Math.abs(s.vx)<0.5){ // 分離踢 0x200=1px/tick（近似分配）
            const dir=info.nx>=0?1:-1; e.vx+=dir*0.5; s.vx-=dir*0.5; }
        }
        e.state.lastDynHit=G.tick;e.state.lastDynPartner=s.id;
        s.state.lastDynHit=G.tick;s.state.lastDynPartner=e.id;
      }
      if(info.ny<-0.5)e.state.grounded=true;
      touchDevice(e,s,info); ep=worldPoly(e); continue;
    }
    const veto=slot0(e,s,info);
    touchDevice(e,s,info);
    if(veto){ep=worldPoly(e);continue;}
    e.x+=info.nx*(info.depth+0.01); e.y+=info.ny*(info.depth+0.01);
    const vn=e.vx*info.nx+e.vy*info.ny;
    if(vn<0){
      const rest=Math.min((PART[e.type]||{}).rest??128,(PART[s.type]||{}).rest??128)/256;
      if(Math.abs(vn)>1.0&&rest>0.01){ // bounce；低速/休息接觸走 slide（原版分派近似，明標）
        e.vx-=(1+rest)*vn*info.nx; e.vy-=(1+rest)*vn*info.ny;
        const nvn=e.vx*info.nx+e.vy*info.ny;
        if(Math.abs(nvn)<=0.125){e.vx-=nvn*info.nx;e.vy-=nvn*info.ny;}
        if(Math.abs(vn)>1.5&&BALLS.has(e.type))sfx('bounce');
      }else{ e.vx-=vn*info.nx; e.vy-=vn*info.ny; } // slide：移除法向速度
    }
    if(info.ny<-0.35){
      if(info.ny<-0.35)e.state.grounded=true;
      const tx=-info.ny,ty=info.nx,vt=e.vx*tx+e.vy*ty;
      const fric=(s.type===5&&s.spin)?256:Math.max((PART[e.type]||{}).fric||16,(PART[s.type]||{}).fric||16);
      if(!(s.type===5&&s.spin&&(info.edge===0||info.edge===2))){
        const dec=(fric/256)*Math.abs(accelOf(e))/3; // slide friction 公式近似/子步
        const nvt=Math.sign(vt)*Math.max(0,Math.abs(vt)-dec);
        e.vx+=tx*(nvt-vt); e.vy+=ty*(nvt-vt);
      }
      onLand(e,s,info);
    }
    ep=worldPoly(e);
  }
}
function onLand(e,s,info){
  // 魚缸破裂已由 slot0 處理（任意碰撞破、veto）；此處只保留移動魚缸落地近似
  if (e.type===15 && Math.abs(e.vy)>2.5) breakFishbowl(e);
}
function breakFishbowl(e){
  if(e.state.broken) return; e.state.broken=true; e.state.frame=13; sfx('glass');
  msg('魚缸破了！');
}
function popBalloon(e){
  if(e.dead) return; e.dead=true; e.state.popped=true; sfx('pop');
  G.fx.push({x:center(e)[0],y:center(e)[1],r:8,t:0,color:'#e33'});
}
function explode(e,radius){
  if(e.dead) return; e.dead=true; e.state.exploded=true; sfx('explo');
  const [cx,cy]=center(e);
  G.fx.push({x:cx,y:cy,r:16,t:0,color:'#f80'});
  for(const o of G.entities){
    if(o===e||o.dead) continue;
    const [ox,oy]=center(o), d=Math.hypot(ox-cx,oy-cy);
    if(d<radius){
      if(o.type===4) popBalloon(o);
      else if(o.type===15) breakFishbowl(o);
      else if(o.type===19||o.type===22){ if(!o.state.fuse) o.state.fuse=20; }
      else if(o.dyn){ o.vx+=(ox-cx)/(d||1)*5; o.vy+=(oy-cy)/(d||1)*5-2; }
      if(o.type===18) fireCannon(o);
      if(o.type===36) launchRocket(o);
    }
  }
}
function fireCannon(e){
  if(e.state.fired) return; e.state.fired=true; sfx('cannon');
  const dir=(e.flags&0x10)?-1:1;
  const ball=makeEntity([43,e.x+e.w/2-12,e.y-10,24,23,0,0,-1,-1,-1,0,0,0,0,0,1],G.entities.length);
  ball.dyn=true; ball.vx=dir*(0x3000/512); ball.vy=-8; // 原版初速常數，vx由maxvel clamp ball.placed=true;
  G.entities.push(ball);
  G.fx.push({x:e.x+e.w/2,y:e.y,r:12,t:0,color:'#fc0'});
}
function launchRocket(e){
  if(e.state.launched) return; e.state.launched=true; e.dyn=true; sfx('rocket');
}
function shootGun(e){
  if(e.state.fired) return; e.state.fired=true; sfx('gun');
  const dir=(e.flags&0x10)?-1:1;
  G.bullets.push({x:e.x+(dir>0?36:-32),y:e.y+3,vx:dir*24,vy:0,type:20}); // type20子彈速度0x3000 subpixel證實
}
function touchDevice(e,s,info){
  // e 撞到裝置 s；多數觸發已移至 slot0（邊 index 證實），此處保留未逐邊證實者
  if (s.type===27 && BALLS.has(e.type)) shootGun(s);
  if (s.type===13 && BALLS.has(e.type) && !s.state.sprung){
    // 原版172c:27e2：drive上發條滿6圈才彈出（規格證實），球碰只累積一圈
    s.state.wind=(s.state.wind||0)+1;
    if(s.state.wind>=6){s.state.sprung=true;s.state.sprungT=0;sfx('bounce2');
      for(const o of G.entities) if(o.type===15&&Math.abs(center(o)[0]-center(s)[0])<64&&center(o)[1]<center(s)[1]) breakFishbowl(o);}
  }
  if (e.type===4 && s.type===37 && info && ((s.flags&0x10)?info.edge===7:info.edge===3)) popBalloon(e);
}
function cutRopesNear(sc){
  // 剪刀 slot1 172c:38fc -> 1ac30：刀刃線段與繩段相交才剪，只剪一次
  const flip=!!(sc.flags&0x10);
  const blade=flip?[[sc.x,sc.y+15],[sc.x+16,sc.y+15]]:[[sc.x+22,sc.y+15],[sc.x+39,sc.y+15]];
  let cut=0;
  for(const r of G.entities){
    if(r.type!==10||r.dead) continue;
    const a=G.entities[r.conn[0]],b=G.entities[r.conn[1]];
    if(!a||!b||a.dead||b.dead) continue;
    const pa=connPoint(a,'rope',b),pb=connPoint(b,'rope',a);
    if(segInt(blade[0],blade[1],pa,pb)){
      r.dead=true; r.state.cut=true; cut++; sfx('shears'); msg('繩索被剪斷了！');
    }
  }
  return cut;
}
function powered(e){
  // 電器供電：插到通電插座/太陽能板，或本身開關開啟（推定模型）
  if (e.plug>=0){ const o=G.entities[e.plug]; if(o && (o.on||o.state.powered)) return true; }
  for(const o of G.entities){
    if(o.dead) continue;
    // 發電機/太陽能板槽4/5供電：以plug連接為準（規格證實），不再距離推定
    if((o.type===38&&o.state.powered)||(o.type===26&&o.spin)){
      if(e.plug===o.id)return true;
      // 放置零件plug未指派時距離fallback（推定明標；純plug模型使L12/40/45解法失效）
      if(e.plug<0&&Math.hypot(center(o)[0]-center(e)[0],center(o)[1]-center(e)[1])<190)return true;
    }
    if(o.type===21&&o.on&&Math.hypot(center(o)[0]-center(e)[0],center(o)[1]-center(e)[1])<190) return true; // 插座距離推定明標
  }
  return false;
}
function lightSources(){
  const src=[];
  for(const e of G.entities){
    if(e.dead) continue;
    if(e.type===25&&e.on) src.push(e);
    if(e.type===45&&e.state.lit) src.push(e);
    if(e.type===29&&e.on) src.push(e);
  }
  return src;
}
function focused(light,target){ // 放大鏡須在光源與目標之間（聚焦點判定推導，slot1 172c:3035）
  return G.entities.some(m=>m.type===30&&!m.dead&&inBeam(light,m)&&
    Math.sign(center(target)[0]-center(m)[0])===Math.sign(center(m)[0]-center(light)[0])&&
    Math.abs(center(target)[1]-center(m)[1])<60&&Math.abs(center(target)[0]-center(m)[0])<160);
}
function inBeam(src,e){
  const dir=(src.flags&0x10)?-1:1;
  const dx=center(e)[0]-center(src)[0];
  return Math.sign(dx)===dir && Math.abs(dx)<200 && Math.abs(center(e)[1]-center(src)[1])<46;
}

function stepPhysics(){
  G.tick++;
  if (G.msgT>0) G.msgT--;
  if (!G.freeform){
    // bonus 遞減（fn 0x2510 證實：bonus2每22frame扣1；bonus1 counter分級6/8/11/22frame扣1）
    G.bonusC1=(G.bonusC1||0)+(G.bonus1>4000?4:G.bonus1>3000?3:G.bonus1>1800?2:1);
    if(G.bonusC1>21){G.bonusC1=0;if(G.bonus1>0)G.bonus1--;}
    if(G.tick%22===0&&G.bonus2>0)G.bonus2--;
    G.bonus=G.bonus1+G.bonus2;
    if(G.tick%22===0)updateHUD();
  }
  // 裝置狀態
  const lights=lightSources();
  for(const e of G.entities){
    if(e.dead) continue;
    e.state.frame = e.state.frame; // 保留
    switch(e.type){
      case 24: e.on = powered(e); if(e.on&&G.tick%90===0)sfx('fan'); break;
      case 29: e.on = powered(e); e.state.frame=e.on?1:0; break;
      case 25: e.on = e.on && (powered(e)||e.state.battery!==false); break;
      case 38: e.state.powered = lights.some(s=>inBeam(s,e)); break;
      case 50: e.state.spinT = powered(e)?10:(e.state.spinT||0); break;
      case 40: { // 風車：風扇風吹
        let wind=false;
        for(const f of G.entities) if(f.type===24&&f.on&&Math.hypot(center(f)[0]-center(e)[0],center(f)[1]-center(e)[1])<210) wind=true;
        if(wind) e.state.spinT=10; break; }
      case 6: if(e.state.spinT>0)e.state.spinT--;
        // 鼠輪 slot1：AABB 查詢到貓 -> drive=1（172c:2ee1 後段）；碰撞啟動見 slot0
        for(const o of G.entities) if(o.type===12&&!o.dead&&
           Math.abs(center(o)[0]-center(e)[0])<40&&Math.abs(center(o)[1]-center(e)[1])<40){
          e.state.spinT=Math.max(e.state.spinT||0,10); e.state.spinDir=1; }
        break;
      case 31: { // 猴子：貓靠近或被球撞
        let go=e.state.ride;
        for(const o of G.entities) if(o.type===12&&!o.dead&&Math.hypot(center(o)[0]-center(e)[0],center(o)[1]-center(e)[1])<150) go=true;
        if(go){e.state.ride=true;e.state.spinT=10;} break; }
      case 13: if(e.state.sprung)e.state.sprungT=(e.state.sprungT||0)+1; break;
      case 3: e.angle=0; e.state.frame=teeterState(e); break; // 三態 polygon，狀態轉換見 slot0
      case 19: case 22:
        if(e.state.fuse!=null){ e.state.fuse--; if(e.state.fuse<=0) explode(e,120); }
        else if(lights.some(s=>focused(s,e)))
          e.state.fuse=45;
        break;
      case 45:
        if(!e.state.lit && lights.some(s=>s!==e&&focused(s,e))){
          e.state.lit=true; e.state.frame=1; msg('蠟燭點燃了！'); }
        break;
      case 18:
        if(!e.state.fired && lights.some(s=>focused(s,e))) fireCannon(e);
        break;
      case 36:
        if(e.state.launched){ e.vy-=0x400/512; e.vx*=0.98; // 推力0x400 subpixel+重力
          if(G.tick%4===0)G.fx.push({x:center(e)[0],y:e.y+e.h,r:5,t:0,color:'#fa0'}); }
        else if(lights.some(s=>focused(s,e)))
          launchRocket(e);
        break;
      case 16: if(e.state.puffT>0){e.state.puffT--; if(e.state.puffT===0){e.state.puffed=false;e.state.bellowsState=0;}} break;
      case 39: if(e.state.trampT>0){e.state.trampState=(e.state.trampState||0)+1; e.state.trampT--;
          if(e.state.trampState>=5){e.state.trampState=0;e.state.trampT=0;}} break; // slot1 state0..5
      case 37: if(e.state.cutPending&&!e.state.cutDone){ // slot1 只剪一次 state0->1
          cutRopesNear(e); e.state.cutDone=true; e.state.cutPending=false;
          e.state.cut=true; e.state.frame=1; } break;
    }
  }
  // 旋轉傳播：皮帶 + 齒輪相鄰鏈
  for(const e of G.entities){ if(e.state.spinT>0&&![6,31,40,50].includes(e.type))e.state.spinT--; }
  for(const e of G.entities) e.spin = (e.state.spinT>0)?(e.state.spinDir||((e.flags&0x10)?-1:1)):0;
  for(let iter=0;iter<4;iter++){
    for(const r of G.entities){
      if(r.type!==8||r.dead) continue;
      const a=G.entities[r.conn[0]],b=G.entities[r.conn[1]];
      if(!a||!b) continue;
      if(a.spin&&!b.spin){b.spin=a.spin;b.state.spinDir=a.spin;b.state.spinT=Math.max(b.state.spinT||0,10);}
      if(b.spin&&!a.spin){a.spin=b.spin;a.state.spinDir=b.spin;a.state.spinT=Math.max(a.state.spinT||0,10);}
    }
    for(const g of G.entities){
      if(g.type!==14||g.dead) continue;
      for(const o of G.entities){
        if(o.type!==14||o===g||o.dead) continue;
        // 齒輪鄰接 slot2 精確 ±32 格（obj+0x8c/8e 差），非中心距離推定
        if((Math.abs(o.x-g.x)===32&&o.y===g.y)||(Math.abs(o.y-g.y)===32&&o.x===g.x)){
          if(g.spin&&!o.spin){o.spin=-g.spin;o.state.spinDir=-g.spin;o.state.spinT=10;}
        }
      }
      // 齒輪戳氣球
      if(g.spin) for(const o of G.entities)
        if(o.type===4&&!o.dead&&overlap(g,o)) popBalloon(o);
    }
  }
  for(const e of G.entities) if(e.spin) e.state.everSpin=true;
  // 風扇風力
  for(const f of G.entities){
    if(f.type!==24||!f.on||f.dead) continue;
    const dir=(f.flags&0x10)?-1:1;
    for(const o of G.entities){
      if(o.dead||!o.dyn) continue;
      const dx=center(o)[0]-center(f)[0], dy=Math.abs(center(o)[1]-center(f)[1]);
      if(Math.sign(dx)===dir&&Math.abs(dx)<256&&dy<24){ o.vx+=dir*(o.type===4?0.16:0.05); } // 風區x0..256證實，強度推定
    }
  }
  // 動物 AI：貓 slot1 172c:0c9f、老鼠 slot1 172c:34d0（常數證實，查詢範圍近似）
  for(const e of G.entities){
    if(e.dead) continue;
    if(e.type===42){ // 老鼠：平時不走；感測到貓才逃 5 tick，每 tick 3/4px 交替
      if(e.state.fleeT>0){
        e.state.fleeT--; e.state.fleeFrame=e.state.fleeFrame?0:1;
        const dir=e.state.fleeDir||1;
        if(dir>0)e.flags|=0x10; else e.flags&=~0x10;
        e.x+=dir*(e.state.fleeFrame?4:3); e.vx=0;
      }else if(e.state.grounded){
        let cat=null,bd=1e9;
        for(const o of G.entities)if(o.type===12&&!o.dead){
          const dx=center(o)[0]-center(e)[0];
          if(Math.abs(center(o)[1]-center(e)[1])<80&&Math.abs(dx)<bd){bd=Math.abs(dx);cat=o;}}
        if(cat&&bd<400){ // 原版最近貓 signed dx 門檻 0x190=400
          e.state.fleeDir=center(cat)[0]>center(e)[0]?-1:1;
          e.state.fleeT=5; e.state.fleeFrame=1;
          if(e.state.fleeDir>0)e.flags|=0x10; else e.flags&=~0x10;
          e.x+=e.state.fleeDir*3; e.vx=0;
        }else e.vx=0;
      }
    }
    if(e.type===12){ // 貓：動畫 state0 查詢前方魚缸/老鼠並撲跳32px；落下後 state1 計時撲跳
      if(e.state.catState==null){e.state.catState=0;e.state.catTimer=0;e.state.catAnim=0;}
      const dir=(e.flags&0x10)?1:-1;
      const pounce=()=>{
        const ox=e.x; e.x+=dir*32;
        const blocked=G.entities.some(o=>o!==e&&!o.dead&&!o.dyn&&!NO_POLY.has(o.type)&&overlap(e,o));
        if(blocked){e.x=ox;e.flags^=0x10;e.state.catState=0;}
        else e.state.catState=2;
        e.state.catTimer=0;
      };
      if(!e.state.grounded&&Math.abs(e.vy)>1.5&&e.state.catState<2){
        e.state.catTimer++;
        if(e.state.catTimer>4){e.state.catState=1;e.state.catTimer=0;}
      }else if(e.state.catState===1){
        e.state.catTimer++;
        if(e.state.catTimer>12&&e.state.grounded)pounce();
      }else if(e.state.grounded||Math.abs(e.vy)<1.2){
        e.vx=0; e.state.catAnim=((e.state.catAnim||0)+1)%10;
        if(e.state.catAnim===0){
          let acted=false;
          for(const o of G.entities){
            if(o.dead||acted)continue;
            const dx=(center(o)[0]-center(e)[0])*dir, dy=center(o)[1]-center(e)[1];
            if(o.type===42&&dx>0&&dx<56&&dy>0&&dy<40){ // 吃鼠範圍近似原版 dx+16/dy 門檻
              o.dead=true; sfx('mouse'); msg('Mort 被貓吃掉了！'); acted=true;
            }else if(o.type===42&&dx>0&&dx<128&&Math.abs(dy)<48){pounce();acted=true;}
            else if(o.type===15&&dx>0&&dx<(o.state.broken?292:96)&&Math.abs(dy)<64){pounce();acted=true;}
          }
        }
      }
    }
  }
  // 動態積分（3 子步進防穿牆，推定）
  for(const e of G.entities){
    if(e.dead||!e.dyn) continue;
    e.vy+=accelOf(e);
    const maxv=((e.type===20||e.type===43)?0x3000:(0x2600-scalePressure(G.pressure)))/512; // type20/43例外證實
    e.vx=Math.max(-maxv,Math.min(maxv,e.vx));
    e.vy=Math.max(-maxv,Math.min(maxv,e.vy));
    e.state.groundedPrev=!!e.state.grounded;
    for(let sub=0;sub<3;sub++){ e.x+=e.vx/3; e.y+=e.vy/3; collide(e); }
    if(e.y>H+60) e.state.below=true;
    if(e.y+e.h<0) e.state.above=true;
  }
  // 繩索約束：距離約束折線，連接點端點，質量加權投影迭代3次
  // 原版 0x72c7 有兩側長度預算/鬆弛轉移與質量門檻，精確迭代未全解，此為推導近似（明標）。
  // 繩長證實（0x7e45）：reset以初始端點八角距離重算兩側預算，檔案segLen被覆寫。
  const ropePath=(a,b)=>{ // 滑輪鏈路徑：rope端點經 pulley conn 圖連通（結構證實，長度模型推導）
    const adj=new Map();
    const addEdge=(x,y)=>{if(!adj.has(x))adj.set(x,[]);if(!adj.has(y))adj.set(y,[]);
      adj.get(x).push(y);adj.get(y).push(x);};
    for(const p of G.entities){ if(p.type!==7||p.dead)continue;
      for(const ci of p.conn)if(ci>=0)addEdge(p.id,ci); }
    const prev=new Map([[a.id,null]]),queue=[a.id];
    while(queue.length){const cur=queue.shift(); if(cur===b.id)break;
      for(const nx of adj.get(cur)||[])if(!prev.has(nx)){prev.set(nx,cur);queue.push(nx);}}
    if(!prev.has(b.id))return null;
    const ids=[];let cur=b.id;while(cur!=null){ids.unshift(cur);cur=prev.get(cur);}
    return ids.length>2?ids.map(id=>G.entities[id]):null;
  };
  for(let iter=0;iter<3;iter++){
    for(const r of G.entities){
      if(r.type!==10||r.dead) continue;
      const a=G.entities[r.conn[0]],b=G.entities[r.conn[1]];
      if(!a||!b||a.dead||b.dead) continue;
      const path=ropePath(a,b);
      if(path){
        const pts=path.map((node,i)=>connPoint(node,'rope',path[i+1]||path[i-1]));
        let total=0; for(let i=1;i<pts.length;i++)total+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
        if(!r.state.pathLen)r.state.pathLen=total;
        if(total>r.state.pathLen){
          const excess=total-r.state.pathLen;
          const u1=[pts[1][0]-pts[0][0],pts[1][1]-pts[0][1]],l1=Math.hypot(u1[0],u1[1])||1;u1[0]/=l1;u1[1]/=l1;
          const u2=[pts[pts.length-1][0]-pts[pts.length-2][0],pts[pts.length-1][1]-pts[pts.length-2][1]],l2=Math.hypot(u2[0],u2[1])||1;u2[0]/=l2;u2[1]/=l2;
          const wa=a.dyn?1/massOf(a):0,wb=b.dyn?1/massOf(b):0,ws=wa+wb;
          if(ws>0){
            a.x+=u1[0]*excess*wa/ws;a.y+=u1[1]*excess*wa/ws;
            b.x-=u2[0]*excess*wb/ws;b.y-=u2[1]*excess*wb/ws;
            const va=a.vx*u1[0]+a.vy*u1[1];if(a.dyn&&va<0){a.vx-=va*u1[0];a.vy-=va*u1[1];}
            const vb=b.vx*u2[0]+b.vy*u2[1];if(b.dyn&&vb>0){b.vx-=vb*u2[0];b.vy-=vb*u2[1];}
          }
        }
        continue;
      }
      const pa=connPoint(a,'rope',b),pb=connPoint(b,'rope',a);
      const dx=pb[0]-pa[0],dy=pb[1]-pa[1],d=Math.hypot(dx,dy);
      if(!r.state.len){const adx=Math.abs(dx),ady=Math.abs(dy);r.state.len=Math.max(adx,ady)+(Math.min(adx,ady)>>2)+(Math.min(adx,ady)>>3);} // 證實0x7e45:reset以八角距離重算，檔案segLen被覆寫
      if(d>r.state.len&&d>0){
        const excess=d-r.state.len,ux=dx/d,uy=dy/d;
        const wa=a.dyn?1/massOf(a):0,wb=b.dyn?1/massOf(b):0,ws=wa+wb;
        if(ws>0){
          a.x+=ux*excess*wa/ws; a.y+=uy*excess*wa/ws;
          b.x-=ux*excess*wb/ws; b.y-=uy*excess*wb/ws;
          // 去除沿繩向外速度分量（推導，避免投影後持續拉伸）
          const va=a.vx*ux+a.vy*uy; if(a.dyn&&va<0){a.vx-=va*ux;a.vy-=va*uy;}
          const vb=b.vx*ux+b.vy*uy; if(b.dyn&&vb>0){b.vx-=vb*ux;b.vy-=vb*uy;}
        }
      }
    }
  }
  // 子彈
  for(const b of G.bullets){
    b.x+=b.vx; b.y+=b.vy;
    for(const e of G.entities){
      if(e.dead||e.type===8||e.type===10) continue;
      if(b.x>e.x&&b.x<e.x+e.w&&b.y>e.y&&b.y<e.y+e.h){
        b.dead=true;
        if(e.type===4)popBalloon(e);
        else if(e.type===15)breakFishbowl(e);
        else if(e.type===19||e.type===22)e.state.fuse=10;
        else if(e.type===36)launchRocket(e);
        else if(e.dyn)e.vx+=Math.sign(b.vx)*3;
        break;
      }
    }
    if(b.x<0||b.x>W)b.dead=true;
  }
  G.bullets=G.bullets.filter(b=>!b.dead);
  for(const f of G.fx)f.t++;
  G.fx=G.fx.filter(f=>f.t<30);
  // 水桶放下判定 / 籠子困住判定
  for(const e of G.entities){
    if(e.type===17&&e.y>e.homeY+24)e.state.lowered=true;
    if(e.type===11){
      for(const o of G.entities) if((o.type===12||o.type===42)&&!o.dead&&overlap(e,o)&&e.y<o.y+10){
        e.state.trapped=true; o.state.trapped=true; }
    }
  }
  if(!G.freeform&&!G.won&&G.tick>30&&evalGoal()) winLevel();
}
function entsOf(type){ return G.entities.filter(e=>e.type===type&&e.sec!==2); }
/* goal 字面條件評估（64 支函式反組譯，資料/goal_rules.json）。
   state 值對映為推導；y_eq/x_eq 以 ±4px 容差（物理推定下字面精確值難命中，明標偏離）。 */
function stateVal(e){
  switch(e.type){
    case 15: return e.state.broken?11:0;
    case 27: return e.state.fired?6:0;
    case 18: return e.state.fired?11:0;
    case 45: return e.state.lit?1:0;
    case 13: return e.state.sprung?18:0;
    case 35: return e.state.punched?9:0;
    case 31: return e.state.ride?1+(G.tick>>3)%4:0;
    case 14: return e.spin?(G.tick>>2)%4:0;
    case 29: return e.on?1:0;
    case 22: return e.dead?2:0;
    case 12: return e.state.hit?1:0;
    case 4: return e.dead?1:0;
    default: return e.state.state||0;
  }
}
function inBucket(e){
  return G.entities.some(b=>b.type===17&&!b.dead&&
    center(e)[0]>b.x&&center(e)[0]<b.x+b.w&&center(e)[1]>b.y&&center(e)[1]<b.y+b.h+8);
}
function scopeEnts(c){
  let list=G.entities.filter(e=>e.type===c.part_type);
  if(c.scope==='fixed')list=list.filter(e=>e.sec===0||e.placed); // 放置進fixed串列0x578c
  else if(c.scope==='moving')list=list.filter(e=>e.sec===1||e.placed);
  else if(c.scope==='fixed+moving')list=list.filter(e=>e.sec!==2||e.placed);
  if(c.filter_flags1_all)list=list.filter(e=>!e.placed); // 初始零件
  if(c.filter_home_x_gt!=null)list=list.filter(e=>e.homeX>c.filter_home_x_gt);
  return list;
}
function condMatch(e,c){
  const TOL=4; // 僅eq類保留±4偏離明標（HTML物理非原版定點，停穩關卡需容差）；原版證實無容差
  if(c.x_gt!=null&&!(e.x>(c.x_gt==='home_x'?e.homeX:c.x_gt)))return false;
  if(c.x_lt!=null&&!(e.x<c.x_lt))return false;
  if(c.x_gte!=null&&!(e.x>=c.x_gte))return false; // 證實原版無容差；不等式字面值
  if(c.x_lte!=null&&!(e.x<=c.x_lte))return false;
  if(c.x_eq!=null&&typeof c.x_eq==='number'&&Math.abs(e.x-c.x_eq)>TOL)return false;
  if(c.y_gt!=null&&!(e.y>c.y_gt))return false;
  if(c.y_lt!=null&&!(e.y<c.y_lt))return false;
  if(c.y_gte!=null&&!(e.y>=c.y_gte))return false;
  if(c.y_lte!=null&&!(e.y<=c.y_lte))return false;
  if(c.y_eq!=null&&typeof c.y_eq==='number'&&Math.abs(e.y-c.y_eq)>TOL)return false;
  if(c.y_eq_in&&!c.y_eq_in.some(v=>Math.abs(e.y-v)<=TOL))return false;
  if(c.prev_y_eq_y&&Math.abs(e.vy)>0.6)return false;
  if(c.home_y_gt!=null&&!(e.homeY>c.home_y_gt))return false;
  if(c.y_minus_home_y_eq!=null&&Math.abs((e.y-e.homeY)-c.y_minus_home_y_eq)>TOL)return false;
  if(c.home_x_eq!=null&&e.homeX!==c.home_x_eq)return false;
  if(c.y_plus_8_lt!=null&&!(e.y+8<e.homeY))return false;
  if(c.flags2_all!=null&&!(e.dead))return false; // 0x2000=停用/已爆/已破
  if(c.flags3_all!=null&&!inBucket(e))return false;
  const st=stateVal(e);
  if(c.state_eq!=null&&st!==c.state_eq)return false;
  if(c.state_ne!=null&&typeof c.state_ne==='number'&&st===c.state_ne)return false;
  if(c.state_ne!=null&&typeof c.state_ne==='string'&&!e.spin)return false; // 齒輪 state 變化
  if(c.state_gte!=null&&!(st>=c.state_gte))return false;
  if(c.state_lte!=null&&!(st<=c.state_lte))return false;
  if(c.state_lt!=null&&!(st<c.state_lt))return false;
  if(c.state_not_in&&c.state_not_in.includes(st))return false;
  if(c.field_0x12_nonzero&&!(e.spin||e.on||e.state.powered))return false; // obj+12 drive：風扇供電on亦非零（L11證據）
  return true;
}
let goalCounter=0, goalLatch={};
function evalGoal(){
  const gr=D.goal_rules[G.n]; if(!gr)return false;
  const conds=gr.conditions;
  let counterCond=null, baseOk=true;
  for(const c of conds){
    if(c.kind==='counter'||c.kind==='frame_counter'){counterCond=c;continue;}
    let ok=true;
    if(c.kind==='all'||c.kind==='exists_and_all'){
      const list=scopeEnts(c);
      ok=list.every(e=>condMatch(e,c)); // 原版字面空真
      if(c.kind==='exists_and_all')ok=list.length>0&&ok;
    } else if(c.kind==='any'||c.kind==='exists'){
      ok=scopeEnts(c).some(e=>condMatch(e,c));
    } else if(c.kind==='exists_each'){
      const list=scopeEnts(c);
      ok=c.y_eq_in.every(v=>list.some(e=>Math.abs(e.y-v)<=4));
    } else if(c.kind==='first_of_type'||c.kind==='first_in_list'){
      const list=c.part_type!=null?scopeEnts(c):G.entities.filter(e=>e.sec===1);
      ok=list.length>0&&condMatch(list[0],c);
    } else if(c.kind==='last_of_type'){
      const list=scopeEnts(c); const e=list[list.length-1];
      ok=!!e&&condMatch(e,c);
      if(c.save_x)goalLatch[c.save_x]=e?e.x:null;
    } else if(c.kind==='compare'){
      ok=goalLatch.cage_x!=null&&goalLatch.mouse_x!=null&&
         goalLatch.cage_x<goalLatch.mouse_x&&goalLatch.mouse_x<goalLatch.cage_x+50;
    } else if(c.kind==='count'){
      const list=scopeEnts(c).filter(e=>condMatch(e,c));
      if(c.count_eq!=null)ok=list.length===c.count_eq;
      if(c.count_lt!=null)ok=list.length<c.count_lt;
    } else if(c.kind==='none'){
      const it=G.bin.find(i=>i.type===c.part_type);
      ok=!it||it.count<=0;
    } else if(c.kind==='never_latched'){
      if(scopeEnts(c).some(e=>stateVal(e)!==0))goalLatch.never=true;
      ok=!goalLatch.never;
    } else if(c.kind==='all_latched_once'){
      const list=scopeEnts(c);
      list.forEach((e,i)=>{if(e.spin)goalLatch['wheel'+i]=true;});
      ok=list.length>0&&list.every((e,i)=>goalLatch['wheel'+i]);
    } else if(c.kind==='geometry_last_of_each'){
      const balls=entsOf(c.ball_type),buckets=entsOf(c.bucket_type);
      const ball=balls[balls.length-1],bucket=buckets[buckets.length-1];
      ok=!!ball&&!!bucket&&inBucket(ball);
    } else ok=false;
    if(!ok)baseOk=false;
  }
  if(!counterCond)return baseOk;
  if(counterCond.kind==='frame_counter')
    return baseOk&&G.tick>=(counterCond.sim_frames_gte||0);
  if(counterCond.anim_counter_gte!=null)
    return baseOk&&G.tick>=counterCond.anim_counter_gte;
  const mode=counterCond.mode||'';
  if(baseOk)goalCounter++;
  else if(mode.includes('else_reset'))goalCounter=0;
  if(mode.includes('win_if_counter_gt_4'))return goalCounter>4;
  if(mode.includes('win_if_counter_gt_12'))return goalCounter>12; // 猴子 bug 分支不照抄，明標
  return baseOk;
}
function winLevel(){
  G.won=true; G.mode='edit';
  const gained=Math.max(0,Math.round(G.bonus));
  score+=gained; solved.add(G.n);
  try{localStorage.setItem('tim_solved',JSON.stringify([...solved]));
      localStorage.setItem('tim_score',String(score));}catch(e){}
  updateHUD(); sfx('whew');
  const pw = G.n<87 ? D.passwords[G.n-1] : null;
  UI.dialog={kind:'completed',x:176,y:112,w:224,h:136,title:'第 '+G.n+' 關完成！',center:true,
    text:'獎勵總分：'+gained+'\n'+
      (pw?'新密碼\n'+pw:'全部解完了！'),
    buttons:[]};
  draw();
}
/* ---------- 操作 ---------- */
function canvasPos(ev){
  const r=canvas.getBoundingClientRect();
  return [(ev.clientX-r.left)/r.width*640,(ev.clientY-r.top)/r.height*480];
}
function entityAt(x,y){
  const list=[...G.entities].reverse();
  for(const e of list){
    if(e.dead||e.type===8||e.type===10) continue;
    if(x>=e.x&&x<=e.x+e.w&&y>=e.y&&y<=e.y+e.h) return e;
  }
  return null;
}
function hotspotAt(x,y){
  const hs=[...(UI.hotspots||[])].reverse();
  return hs.find(h=>x>=h.x&&x<h.x+h.w&&y>=h.y&&y<h.y+h.h)||null;
}
let drag=null;
function placeFromBin(type,gx,gy){
  const it=G.bin.find(i=>i.type===type); if(!it||it.count<=0)return null;
  const rec=[...nextTpl(it)]; const def=PART[type];
  rec[1]=Math.round(gx-(rec[3]||def.w)/2); rec[2]=Math.round(gy-(rec[4]||def.h)/2);
  if(!rec[3])rec[3]=def.w; if(!rec[4])rec[4]=def.h;
  const ne=makeEntity(rec,G.entities.length);
  if(ne.x<-8||ne.y<-8||ne.x+ne.w>568||ne.y+ne.h>360)return null;
  if(G.entities.some(o=>!o.dead&&o.type!==8&&o.type!==10&&overlap(ne,o)))return null;
  ne.placed=true; ne.locked=false; ne.dyn=DYNAMIC.has(ne.type);
  G.entities.push(ne); it.count--; G.sel=ne;
  return ne;
}
function connectParts(type,a,b){
  const it=G.bin.find(i=>i.type===type); if(!it||it.count<=0)return false;
  const ne=makeEntity([type,-1,-1,0,0,0,0,a.id,b.id,-1,0,0,0,0,0,2],G.entities.length);
  ne.placed=true; ne.locked=false; G.entities.push(ne); it.count--;
  return true;
}
function openDialog(d){UI.dialog=d;draw();}
function confirmDialog(title,text,yesId,yesLabel){
  openDialog({kind:'confirm',x:176,y:112,w:224,h:136,title,text,
    buttons:[{id:yesId,label:'是'},{id:'dlgClose',label:'否'}]});
}
function selectScreen(){
  UI.selectN=G&&G.n?G.n:1; UI.selectPage=Math.floor((UI.selectN-1)/21);
  UI.input=''; UI.inputMode='password';
  openDialog({kind:'select',x:32,y:32,w:512,h:312,title:'選擇關卡',buttons:[]});
}
function fileDialog(kind){
  let names=[];
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);
    if(k&&k.startsWith('tim_machine_'))names.push(k.slice(12));}}catch(e){}
  UI.input='';UI.inputMode='file';
  openDialog({kind,x:48,y:49,w:224,h:280,title:kind==='save'?'儲存機器':'讀取機器',names,
    buttons:[{id:kind==='save'?'fileSave':'fileLoad',label:kind==='save'?'儲存':'讀取'},
             {id:'dlgClose',label:'取消'}]});
}
function handleHotspot(id,x,y){
  unlockAudio();
  if(id==='startMachine'){ if(!UI.dialog){G.mode==='run'?stopSim():startSim();} return; }
  if(id==='binUp'){const n=binItems().length;UI.binScroll=n?((UI.binScroll-5)%n+n)%n:0;draw();return;}
  if(id==='binDown'){const n=binItems().length;UI.binScroll=n?(UI.binScroll+5)%n:0;draw();return;}
  if(id.startsWith('bin:')){
    const type=+id.slice(4); if(G.mode!=='edit'||UI.dialog)return;
    const it=G.bin.find(i=>i.type===type); if(!it||it.count<=0)return;
    G.selBin=type;G.sel=null;G.connectFirst=null;
    if(type!==8&&type!==10){
      const rec=[...nextTpl(it)];const def=PART[type];
      const ghost=makeEntity(rec,-1);ghost.w=rec[3]||def.w;ghost.h=rec[4]||def.h;
      ghost.x=x-OX-ghost.w/2;ghost.y=y-OY-ghost.h/2;
      drag={binType:type,ghost,moved:false};
    }
    draw();return;
  }
  switch(id){
    case 'cpClose': UI.dialog=null;break;
    case 'cpPlay': UI.dialog=null;break; // 證實：播放三角=離開CP回編輯，非開始模擬
    case 'cpVolUp': UI.volume=Math.min(6,UI.volume+1);audioOn=musicOn=UI.volume>0;
      if(musicEl)musicEl.volume=.08*UI.volume;break;
    case 'cpVolDown': UI.volume=Math.max(0,UI.volume-1);audioOn=musicOn=UI.volume>0;
      if(musicEl){musicEl.volume=.08*UI.volume;if(UI.volume===0)musicEl.pause();else if(audioUnlocked)musicEl.play().catch(()=>{});}break;
    case 'cpVolume': UI.volume=(UI.volume+1)%7;audioOn=musicOn=UI.volume>0;
      if(musicEl)musicEl.volume=.08*UI.volume;break;
    case 'cpRestart': confirmDialog('重新開始這一關','確定要清除所有放置的零件並重開這一關嗎？','resetYes','確定重開');return;
    case 'cpQuit': confirmDialog('離開遊戲','確定要離開並回到標題畫面嗎？','quitYes','離開');return;
    case 'cpSelect': if(G.freeform){confirmDialog('離開自由模式','確定要離開自由模式嗎？','leaveFreeSelect','離開');return;} selectScreen();return;
    case 'cpFree': confirmDialog('自由模式','確定要進入自由模式嗎？','freeYes','進入自由模式');return;
    case 'cpSave': fileDialog('save');return;
    case 'cpLoad': fileDialog('load');return;
    case 'leaveFreeSelect': selectScreen();return;
    case 'cpGravity': case 'cpPressure': {
      if(!G.freeform){openDialog({kind:'msg',x:176,y:112,w:224,h:136,
        title:id==='cpGravity'?'不能改變重力':'不能改變氣壓',
        text:id==='cpGravity'?'關卡模式不能改變重力，只有自由模式可以。':'關卡模式不能改變氣壓，只有自由模式可以。',
        center:true,buttons:[{id:'dlgBackCP',label:'繼續'}]});return;}
      if(id==='cpGravity')G.gravity=Math.max(0,Math.min(512,Math.round((x-67)*512/160)));
      else G.pressure=Math.max(0,Math.min(128,Math.round((x-67)*128/160)));
      break;}
    case 'dlgClose': UI.dialog=G&&G.n>=0&&UI.screen==='game'?{kind:'cp'}:null;break;
    case 'dlgBackCP': UI.dialog={kind:'cp'};break;
    case 'resetYes': loadLevel(G.n,G.freeform);return;
    case 'quitYes': titleScreen();return;
    case 'freeYes': loadLevel(0,true);UI.dialog={kind:'cp'};draw();return;
    case 'leaveFree': confirmDialog('離開自由模式','確定要離開自由模式嗎？','quitYes','離開');return;
    case 'winChoice': openDialog({kind:'confirm',x:176,y:112,w:224,h:136,
      title:G.n>=87?'全部解完':'重播解法',text:'要前進到下一關，還是重播這一關？',
      buttons:[{id:G.n>=87?'winFree':'winNext',label:'前進'},{id:'winReplay',label:'重播'}]});return;
    case 'winNext': loadLevel(Math.min(87,G.n+1));return;
    case 'winReplay': loadLevel(G.n);return;
    case 'winSelect': selectScreen();return;
    case 'winFree': loadLevel(0,true);return;
    case 'selPageUp': UI.selectPage=Math.max(0,(UI.selectPage||0)-1);break;
    case 'selPageDown': UI.selectPage=Math.min(4,(UI.selectPage||0)+1);break;
    case 'selPrev': UI.selectN=UI.selectN<=1?87:UI.selectN-1;break;
    case 'selNext': UI.selectN=UI.selectN>=87?1:UI.selectN+1;break;
    case 'selGo': loadLevel(UI.selectN);return;
    case 'pwField': UI.inputMode='password';break;
    case 'selPassword': {
      const v=(UI.input||'').trim().toUpperCase().split('-')[0];
      const i=D.passwords.findIndex(p=>p.toUpperCase()===v);
      if(i>=0&&i<86){loadLevel(i+2);return;}
      UI.dialog.msg='那不是有效的密碼。';break;}
    case 'selSave': fileDialog('save');return;
    case 'selLoad': fileDialog('load');return;
    case 'fileField': UI.inputMode='file';break;
    case 'fileSave': TIM.save(UI.input.trim()||('第'+G.n+'關'));return;
    case 'fileLoad': TIM.load(UI.input.trim()||('第'+G.n+'關'));return;
    default:
      if(id.startsWith('selRow:')){
        const n=+id.slice(7);
        if(n===1||solved.has(n-1)||solved.has(n)){UI.selectN=n;}
        else openDialog({kind:'msg',x:176,y:112,w:224,h:136,title:'需要密碼',
          text:'這一關尚未解鎖，請輸入密碼。',buttons:[{id:'selBack',label:'繼續'}]});
        break;}
      if(id==='selBack'){selectScreen();return;}
      if(id.startsWith('file:')){UI.input=id.slice(5);break;}
  }
  draw();
}
canvas.addEventListener('pointerdown',ev=>{
  unlockAudio();
  const [x,y]=canvasPos(ev);UI.pointer=[x,y];
  if(UI.screen==='sierra'){UI.screen='title';titleScreen(true);return;}
  if(UI.screen==='title'||UI.screen==='credits'){loadLevel(1);return;}
  if(!G)return;
  const hs=hotspotAt(x,y);
  if(UI.dialog){
    if(hs){UI.pressed=hs.id;handleHotspot(hs.id,x,y);}
    return;
  }
  if(hs&&(hs.id.startsWith('bin:')||hs.id==='binUp'||hs.id==='binDown'||hs.id==='startMachine')){
    UI.pressed=hs.id;handleHotspot(hs.id,x,y);return;
  }
  if(G.mode!=='edit')return;
  const gx=x-OX,gy=y-OY;
  if(gx<0||gy<0||gx>560||gy>344)return;
  if(G.selBin===8||G.selBin===10){
    const e=entityAt(gx,gy);if(!e)return;
    if(!G.connectFirst){G.connectFirst=e;draw();return;}
    if(e!==G.connectFirst&&connectParts(G.selBin,G.connectFirst,e)){
      const it=G.bin.find(i=>i.type===G.selBin);
      G.connectFirst=null;if(it.count<=0)G.selBin=null;
    }
    draw();return;
  }
  if(G.selBin!=null){
    if(placeFromBin(G.selBin,gx,gy)){const it=G.bin.find(i=>i.type===G.selBin);
      if(it.count<=0)G.selBin=null;}
    draw();return;
  }
  const e=entityAt(gx,gy);
  if(e){
    G.sel=e;
    if(ev.button===2)return;
    if(!e.locked){
      const edgeR=Math.abs(gx-(e.x+e.w))<8,edgeB=Math.abs(gy-(e.y+e.h))<8;
      drag={e,dx:gx-e.x,dy:gy-e.y,moved:false,stretch:STRETCH.has(e.type)&&(edgeR||edgeB)?{edgeR,edgeB}:null};
    }
  }else G.sel=null;
  draw();
});
canvas.addEventListener('pointermove',ev=>{
  const [x,y]=canvasPos(ev);UI.pointer=[x,y];
  const hs=hotspotAt(x,y);UI.hoverBtn=hs?hs.id:null;
  if(drag&&G&&G.mode==='edit'){
    const gx=x-OX,gy=y-OY;
    if(drag.ghost){drag.ghost.x=gx-drag.ghost.w/2;drag.ghost.y=gy-drag.ghost.h/2;drag.moved=true;}
    else if(drag.stretch){
      if(drag.stretch.edgeR)stretch(Math.round(gx-drag.e.x)-drag.e.w,0);
      if(drag.stretch.edgeB)stretch(0,Math.round(gy-drag.e.y)-drag.e.h);
      drag.moved=true;
    }else if(drag.e){
      drag.e.x=Math.max(-20,Math.min(560,Math.round(gx-drag.dx)));
      drag.e.y=Math.max(-20,Math.min(344,Math.round(gy-drag.dy)));
      drag.moved=true;
    }
  }
  draw();
});
canvas.addEventListener('pointerup',ev=>{
  const [x,y]=canvasPos(ev);UI.pointer=[x,y];UI.pressed=null;
  if(drag&&drag.ghost){
    const gx=x-OX,gy=y-OY;
    if(gx>=0&&gy>=0&&gx<=560&&gy<=344&&placeFromBin(drag.binType,gx,gy)){
      const it=G.bin.find(i=>i.type===drag.binType);if(it.count<=0)G.selBin=null;
    }
  }else if(drag&&drag.e){
    if(x>=576){G.sel=drag.e;deleteSel();}
    else if(!drag.moved&&drag.e.type===21){drag.e.on=!drag.e.on;sfx('switch');}
  }
  drag=null;draw();
});
canvas.addEventListener('pointercancel',()=>{drag=null;UI.pressed=null;draw();});
canvas.addEventListener('contextmenu',ev=>{ev.preventDefault();
  if(UI.screen==='game'&&G&&G.mode==='edit'&&!UI.dialog){UI.dialog={kind:'cp'};draw();}}); // 證實：編輯中右鍵開CP
canvas.addEventListener('wheel',ev=>{
  if(!G||UI.dialog)return;
  const [x]=canvasPos(ev);
  if(x>=576){ev.preventDefault();UI.binScroll+=ev.deltaY>0?1:-1;draw();}
},{passive:false});
document.addEventListener('keydown',ev=>{
  if(UI.inputMode&&UI.dialog&&(UI.dialog.kind==='select'||UI.dialog.kind==='save'||UI.dialog.kind==='load')){
    if(ev.key==='Backspace'){UI.input=UI.input.slice(0,-1);ev.preventDefault();draw();return;}
    if(ev.key==='Enter'){
      if(UI.dialog.kind==='select')handleHotspot('selPassword',0,0);
      else handleHotspot(UI.dialog.kind==='save'?'fileSave':'fileLoad',0,0);
      return;}
    if(ev.key.length===1){UI.input=(UI.input+ev.key.toUpperCase()).slice(0,24);draw();return;}
  }
  if(!G)return;
  if(ev.code==='Space'){ev.preventDefault();UI.dialog=null;G.mode==='run'?stopSim():startSim();draw();}
  if(ev.key==='Escape'){UI.dialog=UI.dialog?null:{kind:'cp'};draw();}
  if(ev.key==='f'||ev.key==='F')flipSel();
  if((ev.key==='Delete'||ev.key==='Backspace')&&G.sel&&!G.sel.locked)deleteSel();
});
function flipSel(){
  const e=G.sel; if(!e||e.locked)return;
  if(e.type===47){e.app=((e.app||0)+1)%4;}
  else if(e.type===21){e.on=!e.on;sfx('switch');}
  else e.flags^=0x10;
  draw();
}
function deleteSel(){
  const e=G.sel; if(!e||e.locked)return;
  const it=G.bin.find(i=>i.type===e.type);
  if(it)it.count++;
  for(const r of G.entities) if((r.type===8||r.type===10)&&r.placed&&r.conn.includes(e.id)){
    r.dead=true; const ri=G.bin.find(i=>i.type===r.type); if(ri)ri.count++; }
  e.dead=true; G.sel=null; draw();
}
function stretch(dw,dh){
  const e=G.sel; if(!e||e.locked)return;
  if(!STRETCH.has(e.type))return;
  const off=(PART[e.type]||{}).offsets||[240,240,16,16];
  const maxW=off[0]>0?Math.min(off[0],240):240, maxH=off[1]>0?Math.min(off[1],240):240;
  const minW=off[2]>0&&off[2]<240?off[2]:16, minH=off[3]>0&&off[3]<240?off[3]:16;
  if(e.type===2||e.type===5)dh=0;
  e.w=Math.max(minW,Math.min(maxW,e.w+dw)); e.h=Math.max(minH,Math.min(maxH,e.h+dh)); draw();
}
let snapshot=null;
function startSim(){
  if(!G||G.mode==='run')return;
  unlockAudio();UI.dialog=null;
  snapshot=JSON.stringify(G.entities.map(e=>({x:e.x,y:e.y,dead:e.dead,flags:e.flags,on:e.on})));
  G.mode='run'; G.tick=0; G.won=false; goalCounter=0; goalLatch={};
  for(const e of G.entities){ e.vx=0;e.vy=0;e.state={}; if(e.type===25)e.on=false; }
  G.bullets=[];G.fx=[];
  updateHUD();draw();
}
function stopSim(){
  if(!G||G.mode!=='run')return;
  G.mode='edit';
  if(snapshot){
    const s=JSON.parse(snapshot);
    G.entities.forEach((e,i)=>{ if(s[i]){e.x=s[i].x;e.y=s[i].y;e.dead=s[i].dead;e.flags=s[i].flags;e.on=s[i].on;}
      e.vx=0;e.vy=0;e.state={};e.angle=0; });
    G.entities=G.entities.filter(e=>!(e.placed&&e.type===43&&e.sec===1));
    G.entities.forEach((e,i)=>e.id=i);
  }
  G.bullets=[];G.fx=[];
  updateHUD();draw();
}
function titleScreen(keep){
  UI.screen='title';UI.dialog=null;UI.credits=false;UI.titleT=0;
  G={level:{title:'',goal:'',bonus:[0,0],music:1001},n:0,freeform:false,mode:'edit',tick:0,
     entities:D.title_parts.map((r,i)=>makeEntity(r,i)),bin:[],selBin:null,sel:null,
     bonus:0,bonus1:0,bonus2:0,won:false,msg:'',msgT:0,gravity:272,pressure:67,bullets:[],fx:[]};
  updateHUD();playMusic(1001);draw();
}
window.TIM={
  go(n){unlockAudio();loadLevel(n);},
  select(){selectScreen();},
  close(){UI.dialog=null;draw();},
  freeYes(){unlockAudio();loadLevel(0,true);},
  resetYes(){loadLevel(G.n,G.freeform);},
  next(){ if(G.n>=87){loadLevel(0,true);} else loadLevel(G.n+1); },
  replay(){loadLevel(G.n);},
  password(){handleHotspot('selPassword',0,0);},
  save(name){
    const placed=G.entities.filter(e=>e.placed&&!e.dead);
    const idx=new Map(G.entities.map((e,i)=>[e.id,i]));
    const data={v:2,level:G.n,freeform:G.freeform,score,
      placed:placed.map(e=>({t:e.type,x:e.x,y:e.y,w:e.w,h:e.h,fl:e.flags,app:e.app,
        conn:e.conn.map(c=>idx.has(c)?idx.get(c):-1),plug:e.plug,on:!!e.on}))};
    try{localStorage.setItem('tim_machine_'+name,JSON.stringify(data));}catch(e){}
    UI.dialog={kind:'cp'};draw();
  },
  load(name){
    let raw=null;try{raw=localStorage.getItem('tim_machine_'+name);}catch(e){}
    if(!raw){UI.dialog.msg='找不到這個檔案。';draw();return;}
    let data;try{data=JSON.parse(raw);}catch(e){UI.dialog.msg='檔案格式錯誤。';draw();return;}
    const list=Array.isArray(data)?data.map(a=>({t:a[0],x:a[1],y:a[2],w:a[3],h:a[4],fl:a[5],app:a[6],conn:a[7]})):(data.placed||[]);
    loadLevel(G.n,G.freeform);UI.dialog=null;
    const base=G.entities.length;
    for(const it of list){
      const bin=G.bin.find(i=>i.type===it.t);
      if(!bin||bin.count<=0)continue;
      bin.count--;
      const conn=(it.conn||[-1,-1]).map(c=>c>=0?(c<base?c:base+(c-base)):-1);
      const e=makeEntity([it.t,it.x,it.y,it.w,it.h,it.fl,it.app,conn[0],conn[1],
        it.plug==null?-1:it.plug,0,0,0,0,0,2],G.entities.length);
      e.placed=true;e.locked=false;e.dyn=DYNAMIC.has(it.t);e.on=!!it.on;
      G.entities.push(e);
    }
    draw();
  }
};
/* 測試介面（自動化驗證用，非遊戲 UI） */
window.TIM_TEST={get G(){return G;},loadLevel,startSim,stopSim,step(n){for(let i=0;i<n;i++)stepPhysics();draw();},
  place(type,x,y){const it=G.bin.find(i=>i.type===type);if(!it||it.count<=0)return false;
    const rec=[...nextTpl(it)];rec[1]=x;rec[2]=y;if(!rec[3])rec[3]=PART[type].w;if(!rec[4])rec[4]=PART[type].h;
    const e=makeEntity(rec,G.entities.length);e.placed=true;e.locked=false;e.dyn=DYNAMIC.has(type);
    G.entities.push(e);it.count--;renderBin();draw();return e;},
  connect(type,a,b){const it=G.bin.find(i=>i.type===type);if(!it||it.count<=0)return false;
    const e=makeEntity([type,-1,-1,0,0,0,0,a.id,b.id,-1,0,0,0,0,0,2],G.entities.length);
    e.placed=true;e.locked=false;G.entities.push(e);it.count--;renderBin();draw();return e;}};

/* ---------- 版面縮放與主迴圈 ---------- */
function resize(){
  const wrap=$('stageWrap'), r=wrap.getBoundingClientRect();
  const s=Math.min(r.width/640,r.height/480);
  canvas.style.width=Math.floor(640*s)+'px';
  canvas.style.height=Math.floor(480*s)+'px';
}
window.addEventListener('resize',resize);
let last=0,acc=0;
function loop(ts){
  requestAnimationFrame(loop);
  if(!G){draw();return;}
  if(UI.screen==='sierra'&&ts>1600){UI.screen='title';titleScreen(true);}
  if(UI.screen==='title'||UI.screen==='credits'){
    UI.titleT++;
    if(UI.titleT>900){ // 標題/製作群輪播時序未解，推導
      UI.titleT=0;
      if(UI.screen==='title'&&D.credits_parts){
        UI.screen='credits';
        G.entities=D.credits_parts.map((r,i)=>makeEntity(r,i));
      }else titleScreen(true);
    }
    draw();last=ts;return;
  }
  if(G.mode==='run'&&!UI.dialog){
    acc+=Math.min(100,ts-last); last=ts;
    let steps=0; while(acc>=1000/FPS&&steps<4){stepPhysics();acc-=1000/FPS;steps++;} if(steps>=4)acc=0;
  } else last=ts;
  draw();
}
/* 手機追加控制（畫面外） */
$('btnRun').onclick=()=>{unlockAudio();UI.dialog=null;startSim();};
$('btnStop').onclick=()=>{unlockAudio();stopSim();};
$('btnPanel').onclick=()=>{unlockAudio();UI.dialog={kind:'cp'};draw();};
$('btnFlip').onclick=()=>{unlockAudio();flipSel();};
$('btnDelete').onclick=()=>{unlockAudio();deleteSel();};
$('btnStretchW').onclick=()=>stretch(16,0);
$('btnShrinkW').onclick=()=>stretch(-16,0);
$('btnStretchH').onclick=()=>stretch(0,16);
$('btnShrinkH').onclick=()=>stretch(0,-16);
loadSprites().then(()=>{resize();requestAnimationFrame(loop);hashRoute();});
resize();

/* 深連結與自動化測試（#level=3、#level=1&run=180、#select、#test=soak） */
function hashRoute(){
  const h=new URLSearchParams(location.hash.slice(1));

  if(h.get('test')==='l1win'||h.get('test')==='l1run'){
    loadLevel(1);
    // 第二輪：鼠輪位置依關卡 bin 座標證據（280,184)/(8,296) 與連鎖落點 (168,232)，
    // 皮帶分別連上/中/下輸送帶；第一輪位置靠推定啟動條件才通關，已更正。
    const wheels=[[280,184],[168,232],[8,296]].map(([x,y])=>window.TIM_TEST.place(6,x,y));
    [[344,88],[376,104],[312,72]].forEach(([x,y])=>window.TIM_TEST.place(2,x,y));
    const convs=G.entities.filter(e=>e.type===5);
    const beltTargets=[convs.find(c=>c.y===72),convs.find(c=>c.y===200),convs.find(c=>c.y===280)];
    wheels.forEach((w,i)=>{ if(w&&beltTargets[i]) window.TIM_TEST.connect(8,w,beltTargets[i]); });
    startSim();
    const steps=h.get('test')==='l1win'?400:60;
    for(let i=0;i<steps&&!G.won;i++)stepPhysics();
    draw(); return;
  }
  if(h.get('test')==='soak'){
    const results=[];
    for(let n=1;n<=87;n++){
      try{
        loadLevel(n); startSim();
        for(let i=0;i<600;i++)stepPhysics();
        const bad=G.entities.filter(e=>!isFinite(e.x)||!isFinite(e.y)).length;
        results.push({n,won:G.won,bad,ents:G.entities.length});
        stopSim();
      }catch(err){ results.push({n,error:String(err)}); }
    }
    document.title='SOAK '+JSON.stringify(results);
    const pre=document.createElement('pre');pre.id='testResult';
    pre.textContent=JSON.stringify(results);document.body.appendChild(pre);
    loadLevel(1); return;
  }

  if(h.get('test')==='solution'){
    const results=[];
    for(let n=1;n<=87;n++){
      try{
        loadLevel(n);
        for(const [t,c,tpl,coords] of D.levels[n-1].bin){
          for(const [x,y,fl,app] of (coords||[])){
            if(t===8||t===10) continue;
            if(x<0||y<0) continue;
            const e=window.TIM_TEST.place(t,x,y);
            if(e){e.flags=fl;e.app=app;}
          }
        }
        // 皮帶/繩：連最近的兩個可連零件
        for(const t of [8,10]){
          let guard=0;
          while(G.bin.find(i=>i.type===t)&&G.bin.find(i=>i.type===t).count>0&&guard++<10){
            const cands=G.entities.filter(e=>!e.dead&&e.type!==8&&e.type!==10&&
              (t===8?ROTATORS.has(e.type)||e.type===5:true));
            if(cands.length<2)break;
            let best=null,bd=1e18;
            for(let i=0;i<cands.length;i++)for(let j=i+1;j<cands.length;j++){
              const d=Math.hypot(center(cands[i])[0]-center(cands[j])[0],center(cands[i])[1]-center(cands[j])[1]);
              if(d<bd&&d>10){bd=d;best=[cands[i],cands[j]];}
            }
            if(!best)break;
            if(!window.TIM_TEST.connect(t,best[0],best[1]))break;
          }
        }
        startSim();
        for(let i=0;i<1200;i++)stepPhysics();
        results.push({n,won:G.won}); stopSim();
      }catch(err){results.push({n,error:String(err)});}
    }
    const pre=document.createElement('pre');pre.id='testResult';
    pre.textContent=JSON.stringify(results);document.body.appendChild(pre);
    loadLevel(1);return;
  }

  if(h.get('test')==='interact'){
    const R={};
    loadLevel(1);UI.dialog=null;draw();
    R.binItems=G.bin.length;
    const r=canvas.getBoundingClientRect();
    const px=(x,y)=>({clientX:r.left+x/640*r.width,clientY:r.top+y/480*r.height,bubbles:true});
    canvas.dispatchEvent(new PointerEvent('pointerdown',px(608,172))); // 零件箱第二格（第一格為皮帶連接模式）
    canvas.dispatchEvent(new PointerEvent('pointermove',px(208,158)));
    canvas.dispatchEvent(new PointerEvent('pointerup',px(208,158)));
    R.selBin=G.selBin;
    R.placed=G.entities.filter(e=>e.placed&&!e.dead).length;
    const placedEnt=G.entities.find(e=>e.placed&&!e.dead);
    if(placedEnt){G.sel=placedEnt;
      canvas.dispatchEvent(new PointerEvent('pointerdown',px(placedEnt.x+OX+8,placedEnt.y+OY+8)));
      canvas.dispatchEvent(new PointerEvent('pointermove',px(placedEnt.x+OX+48,placedEnt.y+OY+38)));
      canvas.dispatchEvent(new PointerEvent('pointerup',px(placedEnt.x+OX+48,placedEnt.y+OY+38)));}
    R.dragged=G.sel?Math.round(G.sel.x):null;
    if(placedEnt)G.sel=placedEnt;
    document.getElementById('btnFlip').click(); R.flipped=G.sel?!!(G.sel.flags&0x10):null;
    document.getElementById('btnDelete').click();
    R.afterDelete=G.entities.filter(e=>e.placed&&!e.dead).length;
    startSim(); for(let i=0;i<120;i++)stepPhysics();
    R.runMode=G.mode; stopSim(); R.stopMode=G.mode;
    // 密碼跳關
    selectScreen();UI.input=D.passwords[0];
    window.TIM.password(); R.passwordLevel=G.n;
    // 自由模式
    loadLevel(0,true); R.freeBin=G.bin.length;
    const pre=document.createElement('pre');pre.id='testResult';
    pre.textContent=JSON.stringify(R);document.body.appendChild(pre);
    loadLevel(1);return;
  }
  if(h.has('select')){loadLevel(1);selectScreen();return;}
  if(h.has('title')){titleScreen();return;}
  if(h.has('sierra')){UI.screen='sierra';draw();return;}
  if(h.has('cp')){loadLevel(parseInt(h.get('cp')||'1',10)||1);return;}
  if(h.has('play')){loadLevel(parseInt(h.get('play')||'1',10)||1);UI.dialog=null;draw();return;}
  if(h.has('free')){loadLevel(0,true);UI.dialog={kind:'cp'};draw();return;}
  if(h.has('completed')){loadLevel(1);winLevel();return;}
  if(h.has('save')){loadLevel(0,true);fileDialog('save');return;}
  const lv=parseInt(h.get('level')||'0',10);
  if(lv>=1&&lv<=87){
    loadLevel(lv);
    const run=parseInt(h.get('run')||'0',10);
    if(run>0){startSim();for(let i=0;i<run;i++)stepPhysics();draw();}
    if(h.get('goal')){UI.dialog={kind:'cp'};draw();}
  }
}
window.addEventListener('hashchange',hashRoute);
