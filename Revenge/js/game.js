'use strict';
/* 《老鼠復仇記》Rodent's Revenge HTML 版
 * 依獨立反編譯規格 rules_spec.md 實作（程序名/offset 證據見合併包「證據報告.md」）。
 * 原版 exe/dll 只做靜態分析，未執行。無音效：原版程式碼未見音效呼叫，不自行加入。
 * 標「適配」者為瀏覽器/手機適配，非原版規則：方向鍵與觸控、localStorage 設定與高分、
 * Esc 暫停（原版最小化）、結束回展示畫面、無框等比放大、融化特效等效動畫。 */

// ---- 常數（Form1 初始化 @26df–@28c3、AppInit @2c15–@2f9b）----
const PI2 = 6.2831852;
const RAD50MIN = PI2 * 25 / 30;
const CFIELD = 23, CFIELD_M1 = 22, CD2 = 11;
const TYPE_KAT = 0, TYPE_YARN = 1, CBAD_MAX = 20;
const MODE = { DEMO1:1, BEGINGAME:2, BEGINLEVEL:3, RESTART:4, BEGINN:5, PLAY:6,
  PLAY_FAST:7, YARN:8, DYING:9, ENDN:10, ENDLEVEL:11, ENDGAME:12, LAST:13 };
const CH = { OPEN:0, BLOCK:1, WALL:2, VERT:3, HORZ:4, HOLE:5, TRAP:6, CHEESE:7,
  HOLEGUY:8, KAT:16, YARN:17, YARN_LAST:20, GUYGREY:21, GREY:22, KATSLEEP:23,
  GUY:32, DEAD:37 };
const MP_KEYDIR  = [5,4,3,6,-1,2,7,0,1,0,0];        // 數字鍵盤 vk97..105
const MP_KEYDIR2 = [1,3,5,7,6,0,2,4,0,0];           // vk33..40
const MP_DX = [0,1,1,1,0,-1,-1,-1,0];
const MP_DY = [-1,-1,0,1,1,1,0,-1,0];
const MP_ITIME = [2000,1000,500,275,180];            // 蝸牛/慢/中/快/飛快
const MP_LVLMIN = [5,4,5,2,3,4];
const MP_LVLCK  = [3,3,6,2,4,4];
const MP_LVLDK  = [3,3,4,2,3,3];
const MP_LVLPERY= [100,90,87,100,50,50];
const MP_TYPECH = [16,17];
const MP_MODETIME = [0,500,100,100,0,100,0,50,50,100,0,100,100,0];

// ---- 全域狀態（對應原版全域變數）----
let modeG=MODE.DEMO1, lvlG=0, lvl6G=0, lvlStartG=0;
let cMinG=0, cSecG=0, cguyG=3, timeBaseG=1000, timeG=500, stunG=0;
let scoreG=0, modYarn=1, skillG=1, sizeG=0;
let ibadYarnG=0, dirYarnG=0, ibadLastG=0, fDoMelt=false;
let rgdirYarnG=new Array(9).fill(0), mpdirokYarnG=new Array(9).fill(0);
let guyG=[]; for(let i=0;i<=CBAD_MAX;i++) guyG.push({x:0,y:0,ch:0,type:0,wp:0});
let board=new Array(CFIELD*CFIELD).fill(CH.OPEN);
// Static 跨遊戲保留（規格 §13）
let badNewCtype=[0,0], subScore=0, cmove=0;
let katDxL=null, katDyL=null;                        // BadFMoveKat 洗牌表
let yarnSt={dx:0,dy:0,chOld:0,i:0,fInited:0,ch:0,r:0}; // YarnMove Static
let timerId=null, timerEnabled=false, timerInterval=500, paused=false;
let dialogPause=false, meltBusy=false; // 對話框開啟時暫停 timer（原版 modal 行為）

// ---- 隨機（MyRand @2fb6：CInt 最近偶數捨入，分布不均勻，照原式）----
function cint(v){ const f=Math.floor(v), d=v-f;
  if(d>0.5) return f+1; if(d<0.5) return f; return (f%2===0)?f:f+1; }
function clng(v){ return cint(v); }
function rnd(){ return Math.random(); }              // 每次呼叫新抽（Rnd(1)）
function myRand(n){ let r=cint(n*rnd()); if(r>=n) r=n-1; return r; }
function sgn(v){ return v>0?1:(v<0?-1:0); }

// ---- 棋盤（field100 FldGet/FldDraw/FldErase，seg2）----
function fldGet(x,y){ if(x<0||y<0||x>=CFIELD||y>=CFIELD) return CH.OPEN;
  return board[y*CFIELD+x]; }
function fldDraw(x,y,ch){ if(x<0||y<0||x>=CFIELD||y>=CFIELD) return;
  board[y*CFIELD+x]=ch; drawCell(x,y); }
function fldErase(ch){ board.fill(ch); drawBoard(); }

// ---- 繪圖（圖集 src 公式：srcX=(ch&15)*cell、srcY=(ch>>4)*cell，SRCCOPY 無遮罩）----
const boardCv=document.getElementById('board'), bctx=boardCv.getContext('2d');
const atlasSmall=new Image(), atlasLarge=new Image(), clockImg=new Image();
atlasSmall.src='image/atlas_small.png'; atlasLarge.src='image/atlas_large.png';
clockImg.src='image/clock_32.png';
let atlasReady=0;
[atlasSmall,atlasLarge,clockImg].forEach(im=>im.addEventListener('load',()=>{
  if(++atlasReady>=2){ drawBoard(); guyPaint(); clockPaint(); } }));
function cellPx(){ return sizeG===1?16:12; }
function atlas(){ return sizeG===1?atlasLarge:atlasSmall; }
function drawCell(x,y){ const c=cellPx(), ch=board[y*CFIELD+x], im=atlas();
  if(im.complete&&im.naturalWidth)
    bctx.drawImage(im,(ch&15)*c,(ch>>4)*c,c,c,x*c,y*c,c,c);
  else { bctx.fillStyle='#808000'; bctx.fillRect(x*c,y*c,c,c); } }
function drawBoard(){ const c=cellPx();
  if(boardCv.width!==CFIELD*c){ boardCv.width=CFIELD*c; boardCv.height=CFIELD*c; }
  for(let y=0;y<CFIELD;y++) for(let x=0;x<CFIELD;x++) drawCell(x,y);
  fitBoard(); }
// 無框等比放到最大（適配）；HUD 高度依原版 fld.Top=36（pixel）等比計入
function fitBoard(){ const main=document.getElementById('main');
  const touch=document.getElementById('touch');
  const touchShown=getComputedStyle(touch).display!=='none';
  const portrait=window.innerHeight>=window.innerWidth;
  const native=CFIELD*cellPx();           // fld.Width=23*cxChar（AppSize）
  let availW=main.clientWidth-4;
  // 可用總高 = 目前 main 高 + 目前 HUD 高（HUD 隨棋盤縮放，聯立求解）
  let availH=main.clientHeight-4+document.getElementById('hud').offsetHeight;
  if(touchShown){ if(portrait) availH-=touch.offsetHeight+10;
    else availW-=touch.offsetWidth+10; }
  const s=Math.max(120,Math.floor(Math.min(availW,
    availH/(1+36/native))));
  boardCv.style.width=s+'px'; boardCv.style.height=s+'px';
  layoutHud(s);
  // HUD 左緣對齊棋盤左緣（原版 ScaleWidth=fld.Width，HUD 與棋盤同寬同左緣；
  // 橫版觸控方向鍵在右使棋盤左移，HUD 不可再以視窗寬置中，否則時鐘偏離棋盤中心）
  const hud=document.getElementById('hud');
  hud.style.marginLeft=Math.max(0,boardCv.getBoundingClientRect().left
    -document.getElementById('app').getBoundingClientRect().left)+'px';
  hud.style.marginRight='0'; }
// HUD 絕對座標（AppSize @29d8 / Form_Paint @3423，ScaleMode=3 pixel）：
// ht=max(TextHeight("0"),fld.cxChar,pixTime.Height)=32；fld.Top=ht+4=36
// pixGuy.Left=2+cxChar、Top=(fld.Top-cxChar)/2、Width=5*cxChar、Height=cxChar
// pixTime.Left=(ScaleWidth-pixTime.Width)/2、Top=2（32x32，置中）
// 分數 CurrentX=ScaleWidth-TextWidth(s)-2、CurrentY=(fld.Top-TextHeight(s))/2
// 邊框 Line (1,1)-(ScaleWidth-2,fld.Top-2)
function layoutHud(boardDisp){ const native=CFIELD*cellPx(), k=boardDisp/native;
  const cell=cellPx(), hud=document.getElementById('hud');
  hud.style.width=boardDisp+'px'; hud.style.height=(36*k)+'px';
  const bd=document.getElementById('hudBorder');
  bd.style.left=(1*k)+'px'; bd.style.top=(1*k)+'px';
  bd.style.width=((native-3)*k)+'px'; bd.style.height=(33*k)+'px';
  const lv=document.getElementById('lives');
  lv.style.left=((2+cell)*k)+'px'; lv.style.top=(((36-cell)/2)*k)+'px';
  lv.style.width=(5*cell*k)+'px'; lv.style.height=(cell*k)+'px';
  const ck=document.getElementById('clock');
  ck.style.left=(((native-32)/2)*k)+'px'; ck.style.top=(2*k)+'px';
  ck.style.width=(32*k)+'px'; ck.style.height=(32*k)+'px';
  const sc=document.getElementById('score');
  sc.style.right=(2*k)+'px'; sc.style.top=(10*k)+'px';
  sc.style.fontSize=Math.max(10,15*k)+'px'; }
window.addEventListener('resize',fitBoard);

// ---- HUD：生命（GuyPaint）、分數（Form_Paint 格式 ##,##0 右靠齊）、碼錶（pixTime_Paint）----
function guyPaint(){ const cv=document.getElementById('lives'), ctx=cv.getContext('2d');
  const c=cellPx(), im=atlas(); let max=cguyG-1; if(max>5)max=5;
  if(cv.width!==5*c||cv.height!==c){ cv.width=5*c; cv.height=c; }
  ctx.fillStyle='#808080'; ctx.fillRect(0,0,cv.width,cv.height);
  for(let i=0;i<5;i++){ const ch=i<max?CH.GUYGREY:CH.GREY;
    if(im.complete&&im.naturalWidth)
      ctx.drawImage(im,(ch&15)*c,(ch>>4)*c,c,c,i*c,0,c,c); } }
function scorePaint(){ document.getElementById('score').textContent=
  scoreG.toLocaleString('en-US'); }
function clockPaint(){ const cv=document.getElementById('clock'), ctx=cv.getContext('2d');
  if(clockImg.complete&&clockImg.naturalWidth) ctx.drawImage(clockImg,0,0);
  else { ctx.fillStyle='#c0c0c0'; ctx.fillRect(0,0,32,32); }
  // pixTime_Paint @6eaa 逐式：s=cSecG/30；m=(cMinG+s/4)/30，m>1 則 m=1
  let s=cSecG/30, m=(cMinG+s/4)/30; if(m>1)m=1;
  const l0=PI2*((lvlG+1)+m/2)/12;         // 關卡針角度參數 l
  s=s*PI2; m=m*PI2;
  // Line (15,17)-Step(-10*Sin(pi2-angle),-10*Cos(pi2-angle)),color
  const hand=(ang,len,color)=>{ ctx.strokeStyle=color; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(15,17);
    ctx.lineTo(15-len*Math.sin(PI2-ang),17-len*Math.cos(PI2-ang));
    ctx.stroke(); };
  hand(s,10,'#ff0000');                    // 秒針 255（紅）@6f94
  hand(m,10,'#000080');                    // 分針 8388608（VB BGR 深藍）@6ff4
  hand(l0,6,'#000000');                    // 關卡針 0（黑）@7054
  // 下一波標記 @70b2：m=pi2*((cMinG-MinMod())+mplvlmin(lvl6G))/30；
  // m>rad50MinC 則 m=pi2；l=Sin(pi2-m)、s=Cos(pi2-m)；
  // Line (15-8.5*l,17-8.5*s)-Step(-4*l,-4*s),16711680（藍，半徑 8.5→12.5）
  let wm=PI2*((cMinG-minMod())+MP_LVLMIN[lvl6G])/30;
  if(wm>RAD50MIN) wm=PI2;
  const wl=Math.sin(PI2-wm), ws=Math.cos(PI2-wm);
  ctx.strokeStyle='#0000ff'; ctx.lineWidth=1; ctx.beginPath();
  ctx.moveTo(15-8.5*wl,17-8.5*ws);
  ctx.lineTo(15-8.5*wl-4*wl,17-8.5*ws-4*ws); ctx.stroke();
}
function captionPaint(){ document.getElementById('titleInfo').textContent=
  '老鼠復仇記 — 第 '+(lvlG+1)+' 關';
  document.title='老鼠復仇記（第 '+(lvlG+1)+' 關）'; }
function overlay(text){ const el=document.getElementById('overlay');
  if(text){ el.textContent=text; el.hidden=false; } else el.hidden=true; }

// ---- 時間/計分（§9）----
function minMod(){ return cMinG%MP_LVLMIN[lvl6G]; }
function timeReset(){ cMinG=0; cSecG=0; clockPaint(); }
function timeAdd(d){ cSecG+=d;
  if(cSecG>=30){ cMinG+=Math.floor(cSecG/30); if(cMinG>=30)cMinG=30;
    cSecG=cSecG%30; }
  clockPaint(); }
function scoreAdd(d){ subScore+=d; const whole=clng(subScore);
  scoreG+=whole; if(scoreG<0)scoreG=0; subScore-=whole; scorePaint(); }
function scoreReset(){ scoreG=0; scorePaint(); } // 不清 subScore（原版）

// ---- 關卡生成（LevelNew/LevelDraw §3）----
function levelNew(lvl){ fldErase(CH.OPEN);
  if(lvl>=0) lvlG=lvl; else lvlG=lvlG+1;
  lvl6G=((lvlG%6)+6)%6; captionPaint(); levelDraw(); drawBoard(); }
function levelDraw(){
  let perY=MP_LVLPERY[lvl6G], perB=100-perY, perH=0, perT=0;
  if(lvlG>=3){ perH=2*(lvlG+lvl6G-4); if(perH>15)perH=15;
    perY-=perH; if(perY<0)perY=0; }
  if(lvlG>=6){ perT=lvlG+lvl6G-5; if(perT>10)perT=10;
    perB-=perT; if(perB<0)perB=0; }
  if(perY<perB-15){ const i=perB+perY; perY=Math.floor(i/2)-7; perB=perY+15; }
  for(let i=0;i<=22;i++){ fldDraw(i,0,CH.WALL); fldDraw(i,22,CH.WALL);
    fldDraw(0,i,CH.WALL); fldDraw(22,i,CH.WALL); }
  let cBlock=200-5*lvlG-5*lvl6G;
  if(cBlock*perY<7000) cBlock=Math.floor(7000/perY); // 7000 為下限
  const center=(n,ch,checker)=>{ const h=Math.floor(clng(Math.sqrt(n))/2);
    for(let x=CD2-h;x<=CD2+h;x++) for(let y=CD2-h;y<=CD2+h;y++){
      if(checker){ if(((x+y)&1)===1) fldDraw(x,y,ch); }
      else fldDraw(x,y,ch); } };
  const scatter=(count,ch,fromZero)=>{ const start=fromZero?0:1;
    for(let i=start;i<=count;i++)
      fldDraw(1+myRand(20),1+myRand(20),ch); }; // 座標 1..20，不含21
  if(lvl6G===0||lvl6G===1) center(cBlock,CH.BLOCK,false);
  else if(lvl6G===3) center(2*cBlock,CH.BLOCK,true);
  else if(lvl6G===5) center(Math.floor(2*perB*cBlock/100),CH.WALL,true);
  if(lvl6G!==5) scatter(Math.floor(cBlock*perB/100),CH.WALL,false);
  scatter(Math.floor(cBlock*perH/100),CH.HOLE,false);
  scatter(Math.floor(cBlock*perT/100),CH.TRAP,false);
  if(lvl6G===2||lvl6G===4||lvl6G===5)
    scatter(Math.floor(cBlock*perY/100),CH.BLOCK,true); // 從0開始，多一次
}

// ---- 老鼠（GuyNew/GuyMove/FPushBlock/GuyKill §4、§10）----
function guyNew(fRand){ let d=50,x=11,y=11; guyG[0].ch=CH.GUY;
  if(fRand){ let again=true, guard=0;
    while(again&&guard++<100000){ again=false;
      for(let i=1;i<=ibadLastG;i++){
        if((guyG[i].x-x)**2+(guyG[i].y-y)**2<d){
          x=myRand(21)+1; y=myRand(21)+1; d-=1; again=true; break; }
        fldDraw(guyG[i].x,guyG[i].y,guyG[i].ch); } } }
  fldDraw(x,y,CH.GUY); guyG[0].x=x; guyG[0].y=y; }
function badIFindBad(x,y){ for(let i=1;i<=ibadLastG;i++)
  if(guyG[i].x===x&&guyG[i].y===y) return i; return 0; }
function guyMove(dir){ if(dir===-1||stunG) return;
  const dx=MP_DX[dir], dy=MP_DY[dir];
  const x=guyG[0].x+dx, y=guyG[0].y+dy, ch=fldGet(x,y);
  const moveOpen=()=>{ fldDraw(guyG[0].x,guyG[0].y,CH.OPEN);
    guyG[0].x=x; guyG[0].y=y; fldDraw(x,y,CH.GUY); };
  if(ch===CH.OPEN) moveOpen();
  else if(ch===CH.BLOCK){ if(fPushBlock(CH.BLOCK,x,y,dx,dy)) moveOpen(); }
  else if(ch===CH.TRAP){ fldDraw(guyG[0].x,guyG[0].y,CH.OPEN);
    guyG[0].x=x; guyG[0].y=y; fldDraw(x,y,CH.GUY); modeSet(MODE.DYING); }
  else if(ch===CH.HOLE){ stunG=10; fldDraw(guyG[0].x,guyG[0].y,CH.OPEN);
    guyG[0].x=x; guyG[0].y=y; fldDraw(x,y,CH.HOLEGUY); }
  else if(ch===CH.CHEESE){ scoreAdd(100+25*lvlG); moveOpen(); }
  // 其他 ch 不動、無效果
}
function fPushBlock(chDraw,x,y,dx,dy){ let guard=0;
  while(guard++<10000){ x+=dx; y+=dy; const ch=fldGet(x,y);
    if(ch===CH.OPEN){ fldDraw(x,y,chDraw); return true; }
    if(ch===CH.HOLE){ if(chDraw!==CH.BLOCK) fldDraw(x,y,chDraw); return true; }
    if(ch===CH.CHEESE){ fldDraw(x,y,chDraw); return true; }
    if(ch===CH.KAT){ const i=badIFindBad(x,y); if(i===0) return false;
      if(!badFMoveKat(i)) continue; // 貓自行移開，重查同一格
      const f=fPushBlock(CH.KAT,x,y,dx,dy);
      if(f){ fldDraw(x,y,chDraw); guyG[i].x+=dx; guyG[i].y+=dy; }
      return f; }
    if(ch===CH.BLOCK){ if(chDraw!==CH.BLOCK){
        const f=fPushBlock(CH.BLOCK,x,y,dx,dy);
        if(f) fldDraw(x,y,chDraw); return f; }
      continue; } // 整排方塊跳過（@4f44 假跳 Wend）
    // 其他 ch（WALL/VERT/HORZ/TRAP/KATSLEEP/YARN/GUY…）：原版 Else 分支
    // Exit Do（ElseIf chBLOCK @4f34 假跳 @4faa LOOP_EXIT），回傳 False，
    // 推不動、老鼠不前進、磚塊不消失。舊版誤讀偽 Basic（解碼器漏 Else
    // 行）而越過牆並把界外 OPEN 當成功，稽核後修正。
    return false;
  }
  return false; }
function guyKill(){ cguyG-=1; guyPaint();
  if(cguyG<=0) modeSet(MODE.ENDGAME); else modeSet(MODE.RESTART); }

// ---- 生成（BadNew §5：折半/餘數/上限）----
function badNew(cbad,typeT){ badNewCtype[typeT]+=cbad;
  if(badNewCtype[typeT]<2) return;
  cbad=Math.floor(badNewCtype[typeT]/2);
  badNewCtype[typeT]-=2*cbad;
  if(cbad+ibadLastG>CBAD_MAX) return;
  if(typeT===TYPE_YARN&&ibadLastG+cbad>CBAD_MAX-3) return;
  for(let i=ibadLastG+1;i<=ibadLastG+cbad;i++){
    if(typeT===TYPE_KAT){ let x,y,guard=0;
      do{ x=myRand(23); if(x>=23)x=22; y=myRand(23); if(y>=23)y=22; }
      while(guard++<100000&&(fldGet(x,y)!==CH.OPEN||
        (x-guyG[0].x)**2+(y-guyG[0].y)**2<100));
      guyG[i]={x,y,ch:CH.KAT,type:TYPE_KAT,wp:0}; fldDraw(x,y,CH.KAT);
    } else { let t=lvlG-2; if(t>5)t=5;
      const wp=t>0?myRand(t):0;              // wp 永不為5
      let x=myRand(23), y=x;
      if(rnd()<0.25) x=0;
      else if(rnd()<0.333333) x=22;
      else if(rnd()<0.5) y=0;
      else y=22;
      guyG[i]={x,y,ch:CH.WALL,type:TYPE_YARN,wp}; // 藏在牆內，不畫圖
    } }
  ibadLastG+=cbad; }
function badKill(i){ const last=guyG[ibadLastG];
  guyG[i]={x:last.x,y:last.y,ch:last.ch,type:last.type,wp:last.wp};
  ibadLastG-=1; }

// ---- 貓 AI（BadFMoveKat §7）----
function badFOpen(x,y){ const ch=fldGet(x,y);
  return ch===CH.GUY||ch===CH.HOLEGUY||ch===CH.OPEN||ch===CH.CHEESE; }
function badOpenMove(i,x,y){ fldDraw(guyG[i].x,guyG[i].y,CH.OPEN);
  guyG[i].x=x; guyG[i].y=y;
  if(x===guyG[0].x&&y===guyG[0].y){ modeSet(MODE.DYING); return; }
  fldDraw(x,y,CH.KAT); }
function badFMoveKat(i){ const x=guyG[i].x, y=guyG[i].y;
  if(rnd()<0.1) return moveRand(i,x,y);
  const dx=sgn(guyG[0].x-x), dy=sgn(guyG[0].y-y);
  if(badFOpen(x+dx,y+dy)){ badOpenMove(i,x+dx,y+dy); return false; }
  if(rnd()<0.5&&badFOpen(x,y+dy)){ badOpenMove(i,x,y+dy); return false; }
  if(badFOpen(x+dx,y)){ badOpenMove(i,x+dx,y); return false; }
  if(badFOpen(x,y+dy)){ badOpenMove(i,x,y+dy); return false; }
  return moveRand(i,x,y); }
function moveRand(i,x,y){ const r1=yarnFillDir(i,true);
  if(r1){ for(let j=1;j<=8;j++){ const dir=rgdirYarnG[myRand(r1)];
      const dx=MP_DX[dir], dy=MP_DY[dir];
      if(badFOpen(x+dx,y+dy)&&
        ((dx!==0&&dx===sgn(guyG[0].x-x))||(dy!==0&&dy===sgn(guyG[0].y-y)))){
        badOpenMove(i,x+dx,y+dy); return false; } } }
  if(!katDxL){ katDxL=[-1,-1,-1,0,0,1,1,1,0]; katDyL=[-1,0,1,-1,1,-1,0,1,0]; }
  const a=myRand(8), b=myRand(8);
  [katDxL[a],katDxL[b]]=[katDxL[b],katDxL[a]];
  [katDyL[a],katDyL[b]]=[katDyL[b],katDyL[a]];
  for(let j=0;j<=8;j++){ const dx=katDxL[j], dy=katDyL[j];
    if(badFOpen(x+dx,y+dy)){ badOpenMove(i,x+dx,y+dy); return false; } }
  fldDraw(x,y,CH.KATSLEEP); return true; } // 完全不能移動→睡貓

// ---- 毛線（§8）----
function yarnFillDir(i,fDiag){ mpdirokYarnG.fill(0); let j=0;
  const step=fDiag?1:2;
  for(let dir=0;dir<=7;dir+=step){
    const xT=guyG[i].x+MP_DX[dir], yT=guyG[i].y+MP_DY[dir];
    if(xT>0&&xT<22&&yT>0&&yT<22){ const ch=fldGet(xT,yT);
      if(ch!==CH.BLOCK&&ch!==CH.WALL){
        rgdirYarnG[j++]=dir; mpdirokYarnG[dir]=-1; } } }
  rgdirYarnG[j]=-1; return j; }
function badMoveYarn(i){ let ch=guyG[i].ch;
  if(ch===CH.WALL){ if(rnd()<0.1)
    ch=(guyG[i].x===0||guyG[i].x===22)?CH.HORZ:CH.VERT; }
  else if(ch===CH.HORZ||ch===CH.VERT) ch=CH.YARN;
  else if(ch===CH.YARN){ const dirT=yarnDirFFire(i);
    if(dirT!==-1){ dirYarnG=dirT; modeSet(MODE.YARN); } }
  guyG[i].ch=ch; fldDraw(guyG[i].x,guyG[i].y,ch); }
function yarnDirFFire(i){ if(ibadYarnG!==0) return -1;
  const x=guyG[i].x, y=guyG[i].y, gx=guyG[0].x, gy=guyG[0].y;
  const fire=dir=>{ ibadYarnG=i; dirYarnG=dir; modeSet(MODE.YARN); return dir; };
  const doRest=()=>{ const k=yarnFillDir(i,lvlG>3);
    return k?fire(rgdirYarnG[myRand(k)]):-1; };
  const nearChk=()=> (Math.abs(y-gy)<=1||Math.abs(x-gx)<=1)?doRest():-1; // OR
  const axisNearChk=()=>{ if(x===0||x===22)
      return Math.abs(y-gy)<=1?doRest():-1;
    return Math.abs(x-gx)<=1?doRest():-1; };
  const onAxis=()=>{ yarnFillDir(i,true);
    if(y===gy){ if(x<gx&&mpdirokYarnG[2]) return fire(2);
      if(x>=gx&&mpdirokYarnG[6]) return fire(6); }
    if(x===gx){ if(y<gy&&mpdirokYarnG[4]) return fire(4);
      if(y>=gy&&mpdirokYarnG[0]) return fire(0); }
    if((x-gx)===(y-gy)){ if(y<gy&&mpdirokYarnG[3]) return fire(3);
      if(y>=gy&&mpdirokYarnG[7]) return fire(7); }
    if((x-gx)===(gy-y)){ if(x>gx&&mpdirokYarnG[5]) return fire(5);
      if(x<=gx&&mpdirokYarnG[1]) return fire(1); }
    return -1; };
  if(rnd()<0.075) return doRest();           // 7.5% 繞過 wp
  const wp=guyG[i].wp;
  if(wp===1) return nearChk();
  if(wp===2) return rnd()<0.1?nearChk():axisNearChk();
  if(wp===3) return rnd()<0.1?axisNearChk():onAxis();
  // wp Else（0、4）
  if(rnd()<0.05) return axisNearChk();
  if(rnd()<0.9) return onAxis();
  const k=yarnFillDir(i,true);
  if(k) for(let j=1;j<=8;j++){ const l=rgdirYarnG[myRand(k)];
    if(MP_DX[l]===sgn(gx-x)||MP_DY[l]===sgn(gy-y)) return fire(l); } // OR
  return -1; }
function yarnMove(){ const st=yarnSt; st.i=ibadYarnG; const i=st.i;
  if(i<1||i>ibadLastG){ modeG=MODE.PLAY; setTimer(); ibadYarnG=0; return; }
  if(!st.fInited){ st.dx=MP_DX[dirYarnG]; st.dy=MP_DY[dirYarnG];
    st.chOld=(guyG[i].x===0||guyG[i].y===0||guyG[i].x===22||guyG[i].y===22)
      ?CH.WALL:CH.OPEN; st.fInited=-1; st.ch=guyG[i].ch; }
  if(st.ch>CH.YARN&&st.ch<=CH.YARN_LAST){     // 融化幀 18→19→20→清除
    if(st.ch===CH.YARN_LAST){ st.chOld=CH.OPEN;
      if(guyG[i].x===0||guyG[i].y===0||guyG[i].x===22||guyG[i].y===22)
        st.chOld=CH.WALL;
      fldDraw(guyG[i].x,guyG[i].y,st.chOld); badKill(i);
      modeG=MODE.PLAY; setTimer(); st.fInited=0; ibadYarnG=0;
      for(let j=1;j<=ibadLastG;j++) fldDraw(guyG[j].x,guyG[j].y,guyG[j].ch);
      return; }
    st.ch+=1; guyG[i].ch=st.ch; fldDraw(guyG[i].x,guyG[i].y,st.ch); return; }
  fldDraw(guyG[i].x,guyG[i].y,st.chOld);
  guyG[i].x+=st.dx; guyG[i].y+=st.dy;
  st.chOld=fldGet(guyG[i].x,guyG[i].y);
  if(guyG[i].x<=0||guyG[i].y<=0||guyG[i].x>=22||guyG[i].y>=22)
    st.chOld=CH.WALL;                          // OR
  if(st.chOld===CH.BLOCK||st.chOld===CH.WALL){
    guyG[i].x-=st.dx; guyG[i].y-=st.dy;
    st.ch=fldGet(guyG[i].x,guyG[i].y);
    fldDraw(guyG[i].x,guyG[i].y,CH.YARN); guyG[i].ch=CH.YARN;
    st.r=0.05*lvlG+0.05*lvl6G; if(st.r>0.9)st.r=0.9;
    if(rnd()<st.r&&(st.ch===CH.OPEN||st.ch===CH.HOLE||st.ch===CH.TRAP)){
      modeG=MODE.PLAY; setTimer(); st.fInited=0; ibadYarnG=0; return; } // AND/OR
    st.ch=CH.YARN+1; guyG[i].ch=st.ch;
    fldDraw(guyG[i].x,guyG[i].y,st.ch); return; }
  if(st.chOld===CH.GUY||st.chOld===CH.HOLEGUY){
    st.fInited=0; st.chOld=CH.OPEN; guyG[i].ch=CH.OPEN;
    modeSet(MODE.DYING); badKill(i); return; }
  fldDraw(guyG[i].x,guyG[i].y,guyG[i].ch); }   // 穿過其他格，底格下 tick 還原

// ---- BadMove（§6）----
function badMove(){
  if(stunG!==0){ stunG-=1;
    if(stunG===0) fldDraw(guyG[0].x,guyG[0].y,CH.GUY); }
  if(cSecG===0&&cMinG!==0&&minMod()===0&&cMinG<=25)
    badNew(MP_LVLDK[lvl6G],TYPE_KAT);
  if(lvlG>2&&rnd()<1-Math.pow(0.99,lvlG)) badNew(1,TYPE_YARN);
  let cCantMove=0;
  for(let i=1;i<=ibadLastG;i++){
    if(guyG[i].type===TYPE_YARN){ cCantMove+=1; badMoveYarn(i); }
    else { if(modeG===MODE.YARN){ const ch=fldGet(guyG[i].x,guyG[i].y);
        if(ch>=CH.YARN&&ch<=CH.YARN_LAST) continue; }
      if(badFMoveKat(i)) cCantMove+=1; } }
  if(cCantMove===ibadLastG){                   // 全困→變起司、PLAY_FAST 快轉
    if(modeG!==MODE.PLAY_FAST) modeSet(MODE.PLAY_FAST);
    for(let i=1;i<=ibadLastG;i++)
      if(guyG[i].type===TYPE_KAT){
        fldDraw(guyG[i].x,guyG[i].y,CH.CHEESE); badKill(i); } }
}

// ---- 模式機與計時（§2）----
function setTimer(){ timeG=cint(timeBaseG*Math.pow(0.98,lvlG)*
    Math.pow(0.945,Math.floor(cMinG/MP_LVLMIN[lvl6G])));
  if(timeG<1)timeG=1; // 原版無保護的邊界，HTML 適配下限避免卡死
  timerInterval=timeG;
  modYarn=Math.floor(2*timeG/MP_MODETIME[MODE.YARN]);
  if(modYarn<1)modYarn=1; }
function schedule(){ clearTimeout(timerId);
  if(timerEnabled&&!paused&&!dialogPause&&!meltBusy)
    timerId=setTimeout(tick,timerInterval); }
function modeSet(modeNew){ timerEnabled=false; clearTimeout(timerId);
  if(modeNew===MODE.DEMO1){ overlay(null); timeReset(); cguyG=3; guyPaint();
    levelNew(lvlStartG); ibadYarnG=0; updatePauseMenu(); }
  else if(modeNew===MODE.BEGINGAME){ overlay(null); cguyG=3; guyPaint();
    scoreReset(); lvlG=lvlStartG-1; updatePauseMenu(); }
  else if(modeNew===MODE.BEGINLEVEL){ levelNew(-1); timeReset();
    ibadLastG=0; guyNew(false); ibadYarnG=0; }
  else if(modeNew===MODE.RESTART){ cSecG=0; cMinG-=minMod(); clockPaint();
    guyNew(true); ibadYarnG=0; stunG=0; }
  else if(modeNew===MODE.PLAY){ setTimer(); }
  else if(modeNew===MODE.ENDGAME){ fDoMelt=false; overlay('遊戲結束');
    meltEffect(); endGameScore(); }
  modeG=modeNew;
  if(MP_MODETIME[modeNew]!==0){ timeG=MP_MODETIME[modeNew];
    timerInterval=timeG; }
  timerEnabled=true; updatePauseMenu(); schedule(); }
function tick(){ if(!timerEnabled||paused||dialogPause) return;
  timerEnabled=false;
  switch(modeG){
    case MODE.BEGINGAME: modeSet(MODE.BEGINLEVEL); break;
    case MODE.BEGINLEVEL: modeSet(MODE.BEGINN); break;
    case MODE.RESTART: timeAdd(1); modeSet(MODE.PLAY); break;
    case MODE.BEGINN: badNew(MP_LVLCK[lvl6G],TYPE_KAT);
      if(lvlG>3) badNew(2,TYPE_YARN); modeSet(MODE.PLAY); break;
    case MODE.PLAY: ibadYarnG=0; badMove(); timeAdd(1);
      // cMin=30 時倍率 1-3=-2（VB True=-1），照原式不「修正」
      scoreAdd(66.67/timeG*(1+3*((cMinG===30)?-1:0)));
      if(fDoMelt) modeSet(MODE.ENDGAME); break;
    case MODE.PLAY_FAST: badMove();
      if(cSecG%5!==0) cSecG=Math.floor(cSecG/5)*5;
      timeAdd(5); if(cMinG>=25) scoreAdd(0.67);
      if(cMinG>=30) modeSet(MODE.ENDLEVEL);
      if(cMinG<=25&&cSecG===0&&minMod()===0) modeSet(MODE.ENDN); break;
    case MODE.YARN: yarnMove(); cmove=(cmove+1)%modYarn;
      if(cmove===0){ badMove(); timeAdd(1);
        scoreAdd(200/timeG*(1+2*((cMinG===30)?-1:0))); } break;
    case MODE.DYING: if(guyG[0].ch<CH.DEAD){ guyG[0].ch+=1;
        fldDraw(guyG[0].x,guyG[0].y,guyG[0].ch); }
      else { fldDraw(guyG[0].x,guyG[0].y,CH.OPEN); guyKill(); } break;
    case MODE.ENDN: timeAdd(1); modeSet(MODE.BEGINN); break;
    case MODE.ENDLEVEL: scoreAdd(100*(lvlG+1)); modeSet(MODE.BEGINLEVEL); break;
    case MODE.ENDGAME: if(!nameDialogOpen) modeSet(MODE.DEMO1); break;
    case MODE.DEMO1: break; // 靜態展示
  }
  if(modeG!==MODE.ENDGAME||nameDialogOpen){ /* ENDGAME 由對話框流程接續 */ }
  timerEnabled=true; schedule(); }
// FldMelt 等效逐欄下滴（適配動畫，不改棋盤資料；原版逐像素公式未解）
function meltEffect(){ meltBusy=true; const c=cellPx(), w=boardCv.width, h=boardCv.height;
  const src=document.createElement('canvas'); src.width=w; src.height=h;
  src.getContext('2d').drawImage(boardCv,0,0);
  const offs=Array.from({length:w},()=>Math.floor(Math.random()*c*2));
  let step=0; const iv=setInterval(()=>{ step++;
    for(let x=0;x<w;x++){ const d=Math.min(h,offs[x]*step/6);
      bctx.drawImage(src,x,0,1,h,x,d,1,h-d);
      bctx.fillStyle='#808000'; bctx.fillRect(x,0,1,d); }
    if(step>=6){ clearInterval(iv); meltBusy=false; schedule(); } },90); }

// ---- 高分（WEPUTIL 名人堂/今日高分；localStorage 為適配，原版檔案格式未解）----
let nameDialogOpen=false;
function loadScores(){ try{ return JSON.parse(
  localStorage.getItem('rodentScores')||'{"hall":[],"today":[],"date":""}'); }
  catch(e){ return {hall:[],today:[],date:''}; } }
function saveScores(s){ try{ localStorage.setItem('rodentScores',
  JSON.stringify(s)); }catch(e){} }
function todayStr(){ const d=new Date();
  return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(); }
function endGameScore(){ const s=loadScores();
  if(s.date!==todayStr()){ s.today=[]; s.date=todayStr(); }
  const qualifies=list=>scoreG>0&&(list.length<5||scoreG>list[list.length-1].score);
  if(qualifies(s.hall)||qualifies(s.today)){
    nameDialogOpen=true; dialogPause=true;
    document.getElementById('nameInput').value=
      localStorage.getItem('rodentDefName')||'';
    showDlg('dlgName');
    setTimeout(()=>document.getElementById('nameInput').focus(),50);
  } else saveScores(s); }
function submitName(){ const name=(document.getElementById('nameInput').value
    .trim()||'老鼠').slice(0,20);
  try{ localStorage.setItem('rodentDefName',name); }catch(e){}
  const s=loadScores(); if(s.date!==todayStr()){ s.today=[]; s.date=todayStr(); }
  const entry={name,score:scoreG};
  const ins=list=>{ list.push(entry); list.sort((a,b)=>b.score-a.score);
    return list.slice(0,5); };
  s.hall=ins(s.hall); s.today=ins(s.today); saveScores(s);
  hideDlg('dlgName'); nameDialogOpen=false; dialogPause=false;
  modeSet(MODE.DEMO1); showHigh(); }
function renderScoreList(el,list){ el.innerHTML='';
  for(let i=0;i<5;i++){ const li=document.createElement('li');
    if(list[i]){ const nm=document.createElement('span'); nm.className='nm';
      nm.textContent=list[i].name; const pt=document.createElement('span');
      pt.className='pt'; pt.textContent=list[i].score.toLocaleString('en-US');
      li.append(nm,pt); } else li.textContent='—';
    el.appendChild(li); } }
function showHigh(){ const s=loadScores();
  if(s.date!==todayStr()) s.today=[];
  renderScoreList(document.getElementById('hallList'),s.hall);
  renderScoreList(document.getElementById('todayList'),s.today);
  openDialog('dlgHigh'); }

// ---- 設定（entpack.ini Size/Skill/Room → localStorage 適配；載入夾制照原版）----
function loadSettings(){ let skill=1,size=0,room=0;
  try{ skill=parseInt(localStorage.getItem('rodentSkill')??'1',10);
    size=parseInt(localStorage.getItem('rodentSize')??'0',10);
    room=parseInt(localStorage.getItem('rodentRoom')??'0',10); }catch(e){}
  if(!(skill>=0&&skill<=3)) skill=1;   // 原版 ini 只允許 0..3，飛快不能由 ini 載入
  if(room<0||room>49||isNaN(room)) room=0;
  // 原版彩色模式（backcolor=灰）載入時 Size 一律歸 0（規格 §11.1），照此實作
  size=0;
  lvlStartG=room; lvlG=room; applySpeed(skill); applySize(size,true); }
function saveSettings(){ try{
  localStorage.setItem('rodentSkill',String(skillG));
  localStorage.setItem('rodentSize',String(sizeG));
  localStorage.setItem('rodentRoom',String(lvlStartG)); }catch(e){} }
window.addEventListener('beforeunload',saveSettings);

// ---- 選單動作 ----
function applySpeed(i){ skillG=i; timeBaseG=MP_ITIME[i];
  document.querySelectorAll('.mSpeed .chk').forEach((el,j)=>
    el.textContent=j===i?'✓':'');
  if(modeG===MODE.PLAY) setTimer(); saveSettings(); }
function applySize(i,force){ if(i===sizeG&&!force) return; sizeG=i;
  document.getElementById('chkSize0').textContent=i===0?'✓':'';
  document.getElementById('chkSize1').textContent=i===1?'✓':'';
  drawBoard(); guyPaint(); clockPaint(); saveSettings(); }
function updatePauseMenu(){ document.getElementById('mPause').disabled=
  modeG===MODE.DEMO1;
  document.getElementById('pauseBtn').disabled=modeG===MODE.DEMO1; }
function setPaused(p){ if(modeG===MODE.DEMO1) return; paused=p;
  overlay(p?'已暫停。\n按 F3 繼續。':null); schedule(); }
function newGame(){ if(modeG===MODE.DEMO1){ paused=false; overlay(null);
    modeSet(MODE.BEGINGAME); }
  else openDialog('dlgConfirm'); }
function showDlg(id){ document.getElementById(id).hidden=false; }
function hideDlg(id){ document.getElementById(id).hidden=true; }
function openDialog(id){ dialogPause=true; clearTimeout(timerId); showDlg(id); }
function closeDialog(id){ hideDlg(id); dialogPause=false; schedule(); }

// 說明全文（rodent.hlp 繁中，help_text.md）
const HELP={
 '索引':'<h3>索引</h3><p>索引列出《老鼠復仇記》說明的全部主題。要了解如何使用說明，請從「說明」選單選「使用說明」，或按 F1。</p><p>主題：總覽、進行遊戲、遊戲規則、計分、策略與提示、玩法說明、指令、遊戲選單指令、選項選單指令、鍵盤指令、方塊、房間。</p>',
 '總覽':'<h3>總覽</h3><p>《老鼠復仇記》是經典的貓捉老鼠遊戲，但角色互換：你扮演老鼠，要智取貓群，在被抓到之前先困住牠們。想成功，你必須又快又聰明。</p>',
 '進行遊戲':'<h3>進行遊戲</h3><p>目標是把貓困在由方塊圍成的 1×1 小房間裡。困得越快，分數越高！</p><p><b>開始新遊戲：</b>從「遊戲」選單選「新遊戲」，或按 F2。</p><p><b>移動老鼠：</b>用數字鍵盤的按鍵往上、下、左、右與斜向移動。</p><p><b>移動方塊：</b>用老鼠推方塊。若前方沒有固定方塊擋路，方塊會筆直往老鼠前方移動。</p>',
 '遊戲規則':'<h3>遊戲規則</h3><p>遊戲區是一片滿是方塊的場地。你是一隻老鼠，要在邪惡的貓把你當點心之前，把牠們全部困住。</p><p>被貓抓到，你就死了。</p><p>踩到捕鼠夾，你就死了。</p><p>被紫色毛線球打中，你就死了。</p><p>掉進沉洞會好幾秒不能動。小心，貓可以在沉洞裡抓到你！</p><p>要捉貓，必須把牠圍困在方塊組成的 1×1 房間裡。要獲勝，必須在貓抓到你之前捉住所有貓。</p><p>你有三條命，用完遊戲結束。</p>',
 '計分':'<h3>計分</h3><p>越快完成一關，分數越高。</p><p>每吃一塊起司得 100 分，再加關卡編號的獎勵分。</p><p>完成一關得 100 分乘以關卡編號，再加 100 分獎勵。</p>',
 '策略與提示':'<h3>策略與提示</h3><p>本節提供成功遊玩的實用提示。</p><p>動作要快、頭腦要靈光、穿上你的幸運鞋，還有——別踩進沉洞！</p>',
 '玩法說明':'<h3>玩法說明</h3><p>本節說明《老鼠復仇記》的玩法。請點上方主題：總覽、進行遊戲、遊戲規則、計分、策略與提示。</p>',
 '指令':'<h3>指令</h3><p>本節說明遊戲中的指令。請點上方主題：遊戲選單指令、選項選單指令、鍵盤指令。</p>',
 '遊戲選單指令':'<h3>遊戲選單指令</h3><p><b>新遊戲</b> — 開始一場新遊戲。</p><p><b>暫停</b> — 暫停遊戲。按 F3 繼續。</p><p><b>高分榜</b> — 顯示高分榜。</p><p><b>結束</b> — 結束遊戲。任何時候都能結束，包括遊戲進行中。</p>',
 '選項選單指令':'<h3>選項選單指令</h3><p><b>關卡</b> — 選擇起始關卡。</p><p><b>小尺寸、大尺寸</b> — 選擇遊戲場地在螢幕上的大小。某些螢幕不支援此選項。</p><p><b>蝸牛、慢、中、快、飛快</b> — 選擇貓與老鼠的移動速度。</p>',
 '鍵盤指令':'<h3>鍵盤指令</h3><p><b>數字鍵盤</b> — 控制老鼠移動（八方向）。</p><p><b>F2</b> — 開始新遊戲。</p><p><b>F3</b> — 暫停遊戲；暫停時按 F3 繼續。</p><p><b>ESC</b> — 將遊戲最小化（本 HTML 版適配為暫停）。</p><p><b>ALT+F4</b> — 結束遊戲。</p><p>方向鍵與觸控方向鍵為本 HTML 版適配，非原版操作。</p>',
 '方塊':'<h3>方塊</h3><p>遊戲中有兩種方塊：可移動方塊與固定方塊。可移動方塊是綠色與灰色，固定方塊是淺藍色。固定方塊被老鼠推也不會動。</p>',
 '房間':'<h3>房間</h3><p>圖中貓被困在 1×1 的房間裡。</p>',
 '使用說明':'<h3>使用說明</h3><p>索引列出《老鼠復仇記》說明的全部主題。點上方主題按鈕閱讀各主題，按「確定」關閉說明。（原版為 WinHelp 說明視窗，本版以對話框呈現，屬適配。）</p>'
};
function showHelp(topic){ const topics=document.getElementById('helpTopics');
  topics.innerHTML='';
  Object.keys(HELP).forEach(t=>{ const b=document.createElement('button');
    b.type='button'; b.textContent=t; if(t===topic)b.className='cur';
    b.addEventListener('click',()=>showHelp(t)); topics.appendChild(b); });
  document.getElementById('helpTitle').textContent='說明 — '+topic;
  document.getElementById('helpText').innerHTML=HELP[topic];
  if(document.getElementById('dlgHelp').hidden) openDialog('dlgHelp'); }

// ---- 輸入（fld_KeyDown §4.1 優先序）----
function applyLevelCheat(){ if(modeG===MODE.DEMO1){ levelNew(lvlStartG);
    clockPaint(); } else modeSet(MODE.BEGINLEVEL); }
document.addEventListener('keydown',e=>{
  const tag=(e.target&&e.target.tagName)||'';
  if(tag==='INPUT'){ if(e.key==='Enter'){
      if(!document.getElementById('dlgLevel').hidden)
        document.getElementById('levelOk').click();
      if(!document.getElementById('dlgName').hidden) submitName(); }
    return; }
  if(e.key==='F1'){ e.preventDefault(); showHelp('索引'); return; }
  if(e.key==='F2'){ e.preventDefault(); closeMenus(); newGame(); return; }
  if(e.key==='F3'){ e.preventDefault(); setPaused(!paused); return; }
  if(e.key==='Escape'){ setPaused(true); return; } // 原版最小化，適配暫停
  if(e.shiftKey&&e.ctrlKey){ if(e.key==='F10'){ e.preventDefault();
      fDoMelt=true; } return; }                    // Shift+Ctrl+F10 作弊
  let fallDir=null;
  if(e.key==='PageDown'){ e.preventDefault(); lvlStartG+=1; // 無上限（原版）
    applyLevelCheat(); fallDir=MP_KEYDIR2[1]; }
  else if(e.key==='PageUp'){ e.preventDefault(); lvlStartG-=1;
    if(lvlStartG<0)lvlStartG=0; applyLevelCheat(); fallDir=MP_KEYDIR2[0]; }
  // 方向閘門：timer 停用/暫停/DYING/DEMO 不可移動
  if(paused||dialogPause||modeG===MODE.DYING||modeG===MODE.DEMO1) return;
  if(fallDir!==null){ guyMove(fallDir); return; }   // PgUp/PgDn 後仍移動（原版）
  const vkMap={End:35,Home:36,ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40};
  if(e.key in vkMap){ e.preventDefault();
    guyMove(MP_KEYDIR2[vkMap[e.key]-33]); return; } // Home/End 原版；方向鍵適配
  const m=/^Numpad([1-9])$/.exec(e.code||'');
  if(m){ e.preventDefault(); guyMove(MP_KEYDIR[parseInt(m[1],10)+96-97]); }
});
// 觸控方向鍵（適配）：按住重複移動；中央死區無任何功能
document.querySelectorAll('.tdir').forEach(btn=>{
  let iv=null,to=null;
  const dir=parseInt(btn.dataset.dir,10);
  const go=()=>{ if(!paused&&!dialogPause&&modeG!==MODE.DYING&&
    modeG!==MODE.DEMO1) guyMove(dir); };
  btn.addEventListener('pointerdown',e=>{ e.preventDefault(); go();
    to=setTimeout(()=>{ iv=setInterval(go,150); },350); });
  const stop=()=>{ clearTimeout(to); clearInterval(iv); };
  btn.addEventListener('pointerup',stop);
  btn.addEventListener('pointerleave',stop);
  btn.addEventListener('pointercancel',stop);
});

// ---- 選單列互動 ----
function closeMenus(){ document.querySelectorAll('.menu.open')
  .forEach(m=>m.classList.remove('open')); }
document.querySelectorAll('.menu-title').forEach(t=>{
  t.addEventListener('click',e=>{ e.stopPropagation();
    const menu=t.parentElement, was=menu.classList.contains('open');
    closeMenus(); if(!was) menu.classList.add('open'); }); });
document.addEventListener('click',closeMenus);
const on=(id,fn)=>document.getElementById(id).addEventListener('click',()=>{
  closeMenus(); fn(); });
on('mNew',newGame);
on('mPause',()=>setPaused(!paused));
on('pauseBtn',()=>setPaused(!paused));
on('mHigh',showHigh);
on('mExit',()=>{ paused=false; overlay(null); modeSet(MODE.DEMO1);
  try{ window.close(); }catch(e){} }); // 適配：回展示畫面
on('mLevel',()=>{ document.getElementById('levelInput').value=
    String(lvlStartG+1); openDialog('dlgLevel');
  setTimeout(()=>{ const el=document.getElementById('levelInput');
    el.focus(); el.select(); },50); });
on('mSize0',()=>applySize(0));
on('mSize1',()=>applySize(1));
document.querySelectorAll('.mSpeed').forEach(b=>b.addEventListener('click',()=>{
  closeMenus(); applySpeed(parseInt(b.dataset.i,10)); }));
on('mIndex',()=>showHelp('索引'));
on('mHow',()=>showHelp('玩法說明'));
on('mCmds',()=>showHelp('指令'));
on('mUsing',()=>showHelp('使用說明'));
on('mAbout',()=>openDialog('dlgAbout'));
on('aboutOk',()=>closeDialog('dlgAbout'));
on('helpOk',()=>closeDialog('dlgHelp'));
on('confirmOk',()=>{ closeDialog('dlgConfirm'); paused=false; overlay(null);
  modeSet(MODE.BEGINGAME); });
on('confirmCancel',()=>closeDialog('dlgConfirm'));
on('levelCancel',()=>closeDialog('dlgLevel'));
on('levelOk',()=>{ const t=cint(parseFloat(
    document.getElementById('levelInput').value)||0);
  if(t>0&&t<=50) lvlStartG=t-1; saveSettings();
  closeDialog('dlgLevel');
  if(modeG===MODE.DEMO1){ levelNew(lvlStartG); clockPaint(); }
  else { paused=false; overlay(null); modeSet(MODE.BEGINGAME); } });
document.getElementById('levelInput').addEventListener('input',e=>{
  e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,2);
  if(parseInt(e.target.value,10)>50) e.target.value='50'; });
on('highOk',()=>closeDialog('dlgHigh'));
on('highClear',()=>{ if(confirm('清除全部高分紀錄？')){
  saveScores({hall:[],today:[],date:todayStr()}); showHigh(); } });
on('nameOk',submitName);

// ---- 啟動（Form_Load：載入設定→DEMO 靜態展示）----
loadSettings(); scoreReset(); modeSet(MODE.DEMO1); fitBoard();

// 測試掛鉤（僅供自動化驗證，不影響遊玩；適配揭露）
window.__game={ get state(){ return {mode:modeG,lvl:lvlG,lvl6:lvl6G,
    lvlStart:lvlStartG,cMin:cMinG,cSec:cSecG,cguy:cguyG,score:scoreG,
    stun:stunG,paused,ibadLast:ibadLastG,ibadYarn:ibadYarnG,skill:skillG,
    size:sizeG,timeG,guy:{...guyG[0]},
    bads:guyG.slice(1,ibadLastG+1).map(b=>({...b})),
    board:Array.from(board)}; },
  CH,MODE,guyMove,badMove,modeSet,levelNew,badNew,
  setCell:(x,y,ch)=>fldDraw(x,y,ch), getCell:fldGet,
  setGuy:(x,y)=>{ guyG[0].x=x; guyG[0].y=y; fldDraw(x,y,CH.GUY); },
  setBad:(i,x,y,ch,type,wp)=>{ guyG[i]={x,y,ch,type,wp};
    if(i>ibadLastG)ibadLastG=i; fldDraw(x,y,ch); },
  clearBads:()=>{ ibadLastG=0; ibadYarnG=0; },
  setTime:(m,s)=>{ cMinG=m; cSecG=s; clockPaint(); },
  setScore:v=>{ scoreG=v; scorePaint(); },
  setLvlStart:v=>{ lvlStartG=v; }, setPaused, setStun:v=>{ stunG=v; },
  counts:()=>{ const c={}; board.forEach(ch=>c[ch]=(c[ch]||0)+1); return c; } };
