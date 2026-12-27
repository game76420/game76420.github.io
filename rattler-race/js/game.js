'use strict';
/* ============================================================
   RattlerRace HTML 重製
   規則依 work/rules_spec.md（VB1 解碼逐式還原，附程序+offset 證據）實作。
   原版只靜態分析、絕不執行；不參照現成重製。
   HTML 適配（觸控、localStorage、高分對話框等）與原版規則分開標明，見證據報告。
   ============================================================ */

// ---------- 常數（GLOBAL.BAS / MAIN.FRM init，rules_spec §1） ----------
const DIR_NONE=-1, DIR_N=0, DIR_NE=1, DIR_E=2, DIR_SE=3, DIR_S=4, DIR_SW=5, DIR_W=6, DIR_NW=7;
const DIR_FORWARD=8, DIR_RIGHT45=9, DIR_RIGHT=10, DIR_BACKWARD=12, DIR_LEFT=14, DIR_LEFT45=15;
const DX=[0,1,1,1,0,-1,-1,-1], DY=[-1,-1,0,1,1,1,0,-1];
const DIR_CW={0:2,2:4,4:6,6:0}, DIR_CCW={0:6,6:4,4:2,2:0};
const MPIDIR=[DIR_FORWARD,DIR_LEFT,DIR_RIGHT]; // Recurse 嘗試順序
const CHR_OPEN=0, CHR_GRAY=1, CHR_APPLE=2, CHR_TIME=5, CHR_BALL=7;
const CHR_HEADGRAY=11, CHR_BODYGRAY=12, CHR_TAILGRAY=13;
const CHR_BLOCK=16, CHR_WORM2=32, CHR_WORM1=48;
const FIELD=33, C_APPLE_MAX=20, C_LEVEL=30, TRAIL_MAX=200;
const MODE={DEMO1:0,START:2,ROOM:3,PLAY:4,PLAYWITHEXIT:5,EXITING:6,GAMEOVER:7,GAMEOVER2:8};
const SKILL_MS=[200,120,90,20]; // Beginner/Intermediate/Advanced/Expert
// mpmodetimer（InitWorm @6be9）
const MODE_TIMER={0:90,2:0,3:90,4:90,5:0,6:10,7:90,8:5000};
// 身體圖偏移（Worm_ChDoMove）：前進 / 順時針轉 / 逆時針轉，依 dirLast N/E/S/W
const BODY_FWD={0:8,2:9,4:8,6:9}, BODY_CW={0:10,2:11,4:12,6:13}, BODY_CCW={0:11,2:12,4:13,6:10};
// mpchch：AI 把金蘋果(3)/時鐘(5)都當蘋果(2)
function mpchch(ch){ return (ch===3||ch===5)?2:ch; }
function transform(dirAbs,dirRel){ let d=dirAbs+dirRel-8; if(d>=8)d-=8; return d; }

// ---------- 狀態 ----------
const G={
  field:new Int16Array(FIELD*FIELD),
  mode:MODE.DEMO1, level:0, levelStart:0,
  score:0, scoreNextGuy:50, lives:3,
  cApple:0, cTickerResets:0, ticker:0, clockWidth:0, widthRed:0, timeBonus:0,
  skill:1, cSnakes:1, cBalls:1, size:1, relative:false,
  cell:16, dirLastG:DIR_N, perRand:20, timeSum:0, fred:0,
  timerEnabled:false, timerId:null, interval:90,
  fNoInc:false, fRed:false, lvlRec:0,
  worms:[], balls:[], alg:[0,0,0,0],
  meltDone:true, instantMelt:false, modalOpen:false, wasEnabledBeforeModal:false,
  rng:Math.random,
};
for(let i=0;i<4;i++)G.worms.push({x:0,y:0,dir:DIR_N,dirLast:DIR_N,lenCur:3,lenTarg:5,ch:CHR_WORM2,
  trailX:new Int16Array(TRAIL_MAX),trailY:new Int16Array(TRAIL_MAX),trailDir:new Int16Array(TRAIL_MAX),iH:3,iT:0});
for(let i=0;i<3;i++)G.balls.push({x:0,y:1,ch:CHR_BALL,ich:0,dir:DIR_SE});

function fldGet(x,y){ if(x<0||x>=FIELD||y<0||y>=FIELD)return CHR_OPEN; return G.field[y*FIELD+x]; }
function fldSet(x,y,ch){ if(x<0||x>=FIELD||y<0||y>=FIELD)return; G.field[y*FIELD+x]=ch; }
function fldDirGet(x,y,dirAbs,dirRel){ const d=transform(dirAbs,dirRel); return fldGet(x+DX[d],y+DY[d]); }
function rndCoord(){ return Math.round(G.rng()*31+1); } // CInt(Rnd*31+1) 四捨五入，1..32

// ---------- 牆面（FldDrawWalls + FldSmoothWalls，§2） ----------
function drawWalls(iMap){
  const rows=window.RR_ROOMS[iMap];
  const wall=[];
  for(let y=0;y<FIELD;y++){ wall.push([]); for(let x=0;x<FIELD;x++){
    wall[y].push(rows[y][x]==='#'||x===0||y===0||x===FIELD-1||y===FIELD-1);
  }}
  if(iMap===31){ // Level 數字貼到 (10,18) 與 (18,18)，5x8（§2）
    const n=G.level+1, tens=Math.floor(n/10), ones=n%10;
    [[tens,10],[ones,18]].forEach(([d,ox])=>{
      const g=window.RR_DIGITS[d];
      for(let y=0;y<8;y++)for(let x=0;x<5;x++)wall[18+y][ox+x]=(g[y][x]==='#');
    });
  }
  for(let y=0;y<FIELD;y++)for(let x=0;x<FIELD;x++){
    if(!wall[y][x]){ fldSet(x,y,CHR_OPEN); continue; }
    let mask=0; // bit0=上鄰空 bit1=右鄰空 bit2=下鄰空 bit3=左鄰空
    if(y>0&&!wall[y-1][x])mask|=1;
    if(x<FIELD-1&&!wall[y][x+1])mask|=2;
    if(y<FIELD-1&&!wall[y+1][x])mask|=4;
    if(x>0&&!wall[y][x-1])mask|=8;
    fldSet(x,y,CHR_BLOCK+mask);
  }
}
function fldErase(){ G.field.fill(CHR_OPEN); }

// ---------- 蛇（WORM.BAS，§3） ----------
function wormNew(iw,x,y,dir,lenT,ch){
  const w=G.worms[iw];
  w.x=x; w.y=y; w.dir=dir; w.dirLast=dir; w.lenCur=3; w.lenTarg=lenT; w.ch=ch; w.iH=3; w.iT=0;
  const bx=DX[(dir+4)%8], by=DY[(dir+4)%8];
  w.trailX[2]=x;    w.trailY[2]=y;    w.trailDir[2]=dir;
  w.trailX[1]=x+bx; w.trailY[1]=y+by; w.trailDir[1]=dir;
  w.trailX[0]=x+2*bx; w.trailY[0]=y+2*by; w.trailDir[0]=dir;
}
function wormSetLen(iw,lenT,fDelta){
  const w=G.worms[iw];
  w.lenTarg=fDelta?w.lenTarg+lenT:lenT;
  if(w.lenTarg>=200)w.lenTarg=199;
}
function wormChFacing(iw,dirT){
  const w=G.worms[iw];
  if(dirT===DIR_S&&w.y===-1)return CHR_OPEN;
  if(dirT<8&&dirT!==DIR_NONE)return fldGet(w.x+DX[dirT],w.y+DY[dirT]);
  return fldDirGet(w.x,w.y,w.dir,dirT);
}
function wormChDoMove(iw,fMoveHead){
  const w=G.worms[iw];
  if(w.lenCur===w.lenTarg){
    if(!fMoveHead&&w.lenCur<3)return -1; // 電腦蛇縮死訊號
    const tailX=w.trailX[w.iT], tailY=w.trailY[w.iT];
    const ch=((tailY===0&&G.cApple!==0)||tailY===32)?CHR_BLOCK+5:CHR_OPEN;
    fldSet(tailX,tailY,ch);
    w.iT=(w.iT+1)%TRAIL_MAX;
    fldSet(w.trailX[w.iT],w.trailY[w.iT],w.ch+4+Math.round(w.trailDir[w.iT]/2)); // 新尾圖
    if(!fMoveHead){ w.lenTarg--; w.lenCur=w.lenTarg; return wormChFacing(iw,w.dir); }
  }else{
    if(!fMoveHead){ w.lenTarg--; return 0; }
    w.lenCur++; // 成長中不擦尾
  }
  const dir=w.dir, dirLast=w.dirLast;
  let bodyOff;
  if(dir===dirLast)bodyOff=BODY_FWD[dir];
  else if(dir===DIR_CW[dirLast])bodyOff=BODY_CW[dirLast];
  else bodyOff=BODY_CCW[dirLast];
  fldSet(w.x,w.y,w.ch+bodyOff); // 舊頭改身體
  w.x+=DX[dir]; w.y+=DY[dir];
  const ret=fldGet(w.x,w.y);    // 新頭格原內容，死活由呼叫端判定
  fldSet(w.x,w.y,w.ch+Math.round(dir/2)); // 頭圖
  w.trailX[w.iH]=w.x; w.trailY[w.iH]=w.y; w.trailDir[w.iH]=dir;
  w.dirLast=dir; w.iH=(w.iH+1)%TRAIL_MAX;
  return ret;
}
function wormChMove(iw,dirT){
  const w=G.worms[iw];
  if(dirT===DIR_NONE)return wormChDoMove(iw,false);
  w.dir=(dirT>=8)?transform(w.dir,dirT):dirT;
  return wormChDoMove(iw,true);
}
function wormErase(iw){
  const w=G.worms[iw];
  for(let i=w.iT;i!==w.iH;i=(i+1)%TRAIL_MAX)fldSet(w.trailX[i],w.trailY[i],CHR_OPEN);
}
function wormYTail(iw){ const w=G.worms[iw]; return w.trailY[w.iT]; }

// ---------- 球（BALL.BAS，§10） ----------
function ballNew(ib,x,y,ch,dirT){
  const b=G.balls[ib];
  for(let xx=x;xx<=32;xx++){ if(fldGet(xx,y)===CHR_OPEN){ b.x=xx; break; } }
  b.y=y; b.ch=ch; b.ich=0; b.dir=dirT;
}
function ballChMove(ib){
  const b=G.balls[ib];
  let dirT=b.dir, tries=0, ret=0, turn=DIR_FORWARD, chA=0, chC=0;
  for(;;){
    chA=fldDirGet(b.x,b.y,dirT,DIR_LEFT45);
    const chB=fldDirGet(b.x,b.y,dirT,DIR_FORWARD);
    chC=fldDirGet(b.x,b.y,dirT,DIR_RIGHT45);
    for(const c of [chA,chB,chC])if(c>=48&&c<=51)return c; // 碰玩家頭，球不動
    if(chB!==CHR_OPEN){
      if(chA!==CHR_OPEN&&chC!==CHR_OPEN){ turn=DIR_BACKWARD; ret=chB; }
      else if(chA!==CHR_OPEN){ turn=DIR_RIGHT; ret=chA; }
      else{ turn=DIR_LEFT; ret=chC; }
    }else{ turn=DIR_FORWARD; ret=chB; }
    dirT=transform(dirT,turn); b.dir=dirT;
    if(turn===DIR_FORWARD)break;
    tries++;
    if(tries<4)continue;
    // 困住：左前空轉左45，否則右前空轉右45，否則沿用 turn 再轉一次
    if(chA===CHR_OPEN)turn=DIR_LEFT45;
    else if(chC===CHR_OPEN)turn=DIR_RIGHT45;
    dirT=transform(dirT,turn); b.dir=dirT;
    break;
  }
  fldSet(b.x,b.y,CHR_OPEN);
  b.x+=DX[dirT]; b.y+=DY[dirT];
  fldSet(b.x,b.y,b.ch+b.ich);
  b.ich=(b.ich+1)%4;
  return ret;
}
function ballErase(ib){ fldSet(G.balls[ib].x,G.balls[ib].y,CHR_OPEN); }

// ---------- 蘋果 / 計時 / 計分（§5 §6 §7） ----------
function newApples(){
  let max=10;
  if(G.cApple+10>C_APPLE_MAX)max=C_APPLE_MAX-G.cApple;
  else if(G.mode<=MODE.DEMO1)max=4;
  for(let i=0;i<max;i++){
    for(let guard=0;guard<100000;guard++){
      const x=rndCoord(), y=rndCoord();
      if(fldGet(x,y)===CHR_OPEN){ fldSet(x,y,CHR_APPLE); break; }
    }
  }
  G.cApple+=max;
}
function resetClock(){
  G.cTickerResets=0; G.ticker=G.clockWidth; G.timeBonus=0; G.fRed=false;
}
function doTick(){
  if(G.mode<MODE.PLAY||G.mode>MODE.PLAYWITHEXIT)return;
  if(G.mode===MODE.PLAYWITHEXIT){ G.fNoInc=!G.fNoInc; if(G.fNoInc)return; } // 出口開啟計時減半
  if(G.timeBonus>0){ G.timeBonus--; return; } // 時鐘獎勵凍結
  const dtick=G.cell>8?2:1;
  G.ticker-=dtick;
  if(G.ticker<=1){
    newApples(); resetClock(); G.cTickerResets=2;
    if(G.mode===MODE.PLAYWITHEXIT){ G.mode=MODE.PLAY; fldSet(16,0,CHR_BLOCK+5); } // 出口關閉
  }else if(G.ticker<=G.widthRed){
    if(!G.fRed){ G.cTickerResets++; G.fRed=true; }
  }else G.fRed=false;
}
function bonusTime(){ G.timeBonus=Math.round((G.timeBonus+G.ticker+G.clockWidth)/2); }
function doScore(ds){
  G.score+=ds;
  if(G.score<0){ G.score=0; G.scoreNextGuy=50; }
  if(G.score>G.scoreNextGuy){ G.lives++; G.scoreNextGuy+=100; }
}
function killWorm(){
  G.lives--;
  if(G.lives<=0)setMode(MODE.GAMEOVER);
  else setMode(MODE.PLAY); // 同房重生，全場重置
}

// ---------- 電腦蛇 AI（§9） ----------
function recurse(iw,x,y,dirOld){
  G.lvlRec++;
  if(G.lvlRec>4)return DIR_NONE;
  for(let i=0;i<3;i++){
    const dirNew=MPIDIR[i];
    const ch=mpchch(fldDirGet(x,y,dirOld,dirNew));
    if(ch===CHR_APPLE)return transform(dirOld,dirNew);
    if(ch===CHR_OPEN){
      const dirT=transform(dirOld,dirNew);
      const r=recurse(iw,x+DX[dirT],y+DY[dirT],dirT);
      if(r!==DIR_NONE)return r;
    }
  }
  return DIR_NONE;
}
function moveSnakeAtApple(iw){
  const w=G.worms[iw];
  G.lvlRec=0;
  let dirT=recurse(iw,w.x,w.y,w.dir);
  if(dirT===DIR_NONE){
    dirT=DIR_FORWARD;
    if(G.rng()<0.2)dirT=DIR_LEFT;
    if(G.rng()<0.5)dirT=DIR_RIGHT;
  }
  return dirT;
}
function moveSnakeAtWorm(iw){
  const w=G.worms[iw], p=G.worms[0];
  let dx=Math.sign(p.x-w.x), dy=Math.sign(p.y-w.y);
  if(dx===1&&fldGet(w.x+1,w.y)!==CHR_OPEN)dx=0;
  if(dx===-1&&fldGet(w.x-1,w.y)!==CHR_OPEN)dx=0;
  if(dy===1&&fldGet(w.x,w.y+1)!==CHR_OPEN)dy=0;
  if(dy===-1&&fldGet(w.x,w.y-1)!==CHR_OPEN)dy=0;
  if(G.rng()<0.5&&dy!==0)return dy>0?DIR_S:DIR_N;
  if(dx!==0)return dx>0?DIR_E:DIR_W;
  if(dy!==0)return dy>0?DIR_S:DIR_N;
  return DIR_N; // dx=dy=0 回傳未設值 0
}
function moveCompWorm(iw){
  const w=G.worms[iw];
  let dirT;
  if(w.y<0){
    dirT=DIR_FORWARD;
    const exitCh=fldGet(16,0);
    if(G.cApple===0&&exitCh>=32&&exitCh<48){ // 電腦蛇堵出口：重置蘋果/計時
      newApples(); resetClock(); G.cTickerResets=2; G.mode=MODE.PLAY;
    }
  }else{
    if(mpchch(wormChFacing(iw,DIR_FORWARD))===CHR_APPLE)dirT=DIR_FORWARD;
    else if(mpchch(wormChFacing(iw,DIR_LEFT))===CHR_APPLE)dirT=DIR_LEFT;
    else if(mpchch(wormChFacing(iw,DIR_RIGHT))===CHR_APPLE)dirT=DIR_RIGHT;
    else if(G.mode<=MODE.DEMO1){
      dirT=DIR_FORWARD;
      if(G.rng()<0.6)dirT=moveSnakeAtApple(iw);
    }else if(G.alg[iw]===0){
      dirT=DIR_FORWARD;
      if(G.rng()<0.1)dirT=DIR_LEFT;
      if(G.rng()<0.5)dirT=DIR_RIGHT;
    }else if(G.alg[iw]===1)dirT=moveSnakeAtWorm(iw);
    else dirT=moveSnakeAtApple(iw);
    // 策略每 5 秒重抽
    if(G.timeSum>5000){
      G.timeSum=0;
      if(G.rng()<G.perRand/100)G.alg[iw]=0;
      else if(G.cApple===0)G.alg[iw]=1;
      else G.alg[iw]=2;
    }
    // 避障
    const ch=mpchch(wormChFacing(iw,dirT));
    if(ch!==CHR_APPLE&&ch!==CHR_OPEN){
      if(G.rng()<0.5&&wormChFacing(iw,DIR_LEFT)===CHR_OPEN)dirT=DIR_LEFT;
      else if(wormChFacing(iw,DIR_RIGHT)===CHR_OPEN)dirT=DIR_RIGHT;
      else if(wormChFacing(iw,DIR_LEFT)===CHR_OPEN)dirT=DIR_LEFT;
      else if(wormChFacing(iw,DIR_FORWARD)===CHR_OPEN)dirT=DIR_FORWARD;
      else dirT=DIR_NONE;
    }
  }
  const ch=wormChMove(iw,dirT);
  if(ch===2||ch===3){
    wormSetLen(iw,7,true); G.cApple--; // 電腦蛇 +7
    if(G.mode<=MODE.DEMO1){ doScore(ch===2?1:5); if(G.cApple===0)newApples(); }
    else{ doScore(ch===2?-2:-5); if(G.cApple===0)setMode(MODE.PLAYWITHEXIT); }
  }else if(ch===-1){
    doScore(G.level); wormErase(iw);
    wormNew(iw,16,0,DIR_S,5+G.level,CHR_WORM2);
  }
}

// ---------- 玩家流程（§4） ----------
function moveWorm(dirT){
  if(G.timerEnabled)hidePaused();
  resetTimerPhase();
  for(let i=1;i<=G.cSnakes;i++)moveCompWorm(i);
  for(let i=0;i<G.cBalls;i++){
    const t=ballChMove(i);
    if(t>=48&&t<=51){ killWorm(); draw(); return; }
  }
  if(G.mode===MODE.EXITING){
    if(wormYTail(0)===0){
      G.level++; if(G.level>=C_LEVEL)G.level=0;
      doScore(G.level+2*G.cSnakes+G.cBalls+(G.cTickerResets===0?5:0));
      setMode(MODE.ROOM);
    }else wormChMove(0,DIR_N);
    draw(); return;
  }
  doTick();
  const t=wormChMove(0,dirT);
  if(t===2){
    doScore(G.cTickerResets<=1?1+G.skill:1);
    wormSetLen(0,5,true); G.cApple--;
    if(G.cApple===0)setMode(MODE.PLAYWITHEXIT);
  }else if(t===3){
    doScore(G.cTickerResets<=1?5+2*G.skill+G.cSnakes:2);
    wormSetLen(0,5,true); G.cApple--;
    if(G.cApple===0)setMode(MODE.PLAYWITHEXIT);
  }else if(t===5){
    bonusTime();
  }else if(t===0){
    // 空格，無事
  }else{
    killWorm(); draw(); return;
  }
  if(G.worms[0].y===0&&G.worms[0].x===16)setMode(MODE.EXITING);
  draw();
}

// ---------- 模式流程（§8） ----------
function setMode(modeNew){
  G.timeSum=0;
  G.mode=modeNew;
  if(modeNew===MODE.DEMO1){
    fldErase(); G.lives=3; resetClock(); drawWalls(32);
    for(let t=1;t<=3;t++)wormNew(t,16,(1-t)*5,DIR_S,5+G.level,CHR_WORM2);
    for(let t=0;t<=2;t++)ballNew(t,2+t,1,CHR_BALL,DIR_SE);
    G.cApple=0; newApples(); // DEMO 4 顆
    G.fred=0;
  }else if(modeNew===MODE.START){
    doScore(-10000); fldErase(); G.lives=3; G.level=G.levelStart;
    G.timerEnabled=true; hidePaused();
    setMode(MODE.ROOM); return;
  }else if(modeNew===MODE.ROOM){
    fldErase(); drawWalls(31);
    G.perRand=Math.max(20-G.level,0);
  }else if(modeNew===MODE.PLAY){
    MODE_TIMER[MODE.PLAYWITHEXIT]=MODE_TIMER[MODE.PLAY];
    fldErase(); resetClock(); drawWalls(G.level);
    wormNew(0,16,32,DIR_N,5+G.level,CHR_WORM1);
    G.dirLastG=DIR_N;
    for(let t=1;t<=3;t++)wormNew(t,16,(1-t)*5,DIR_S,5+G.level,CHR_WORM2);
    for(let t=0;t<=2;t++)ballNew(t,2+t,1,CHR_BALL,DIR_SE);
    G.cApple=0; newApples(); // 10 顆
  }else if(modeNew===MODE.PLAYWITHEXIT){
    fldSet(16,0,CHR_OPEN); // 開出口
  }else if(modeNew===MODE.EXITING){
    fldSet(16,0,CHR_WORM1+8);
  }else if(modeNew===MODE.GAMEOVER){
    meltThenGameOver();
  }
  G.interval=MODE_TIMER[modeNew]; // SetMode 尾 timer1.interval=mpmodetimer(modeG)（@9069）
  scheduleTimer();
  draw();
}
function meltThenGameOver(){
  // FldMelt 融化轉場（FIELD100 逐列隨機下移）；HTML 以動畫近似，屬呈現適配
  G.meltDone=false;
  const finish=()=>{ fldErase(); drawWalls(30); G.meltDone=true; draw(); };
  if(G.instantMelt){ finish(); return; }
  let steps=0;
  const iv=setInterval(()=>{
    for(let x=0;x<FIELD;x++){
      const drop=G.rng()<0.6?1:0;
      if(!drop)continue;
      for(let y=FIELD-1;y>0;y--)fldSet(x,y,fldGet(x,y-1));
      fldSet(x,0,CHR_OPEN);
    }
    draw();
    if(++steps>=26){ clearInterval(iv); finish(); }
  },30);
}

// ---------- Timer（§5 閃爍 + §8 分派） ----------
function flickerTick(){
  const x=rndCoord(), y=rndCoord(), t=fldGet(x,y);
  if(t===31){ if(G.mode!==MODE.DEMO1||G.rng()<0.4)fldSet(x,y,CHR_TIME); }
  else if(t===5)fldSet(x,y,31);
  else if(t===16||t===6){ if(G.rng()<0.1)fldSet(x,y,22-t); } // CLF 字樣牆彩蛋
  else if(t===2||t===3)fldSet(x,y,5-t); // 紅/金蘋果閃爍
}
function timerTick(){
  flickerTick();
  G.timeSum+=G.interval;
  const m=G.mode;
  if(m===MODE.DEMO1){
    for(let i=1;i<=3;i++)moveCompWorm(i);
    for(let i=0;i<=2;i++)ballChMove(i);
    G.fred+=G.interval;
    if(G.fred>=15000){ G.fred=0; setMode(MODE.DEMO1); return; }
  }else if(m===MODE.ROOM){
    if(G.timeSum>1000){ setMode(MODE.PLAY); return; }
  }else if(m===MODE.PLAY||m===MODE.PLAYWITHEXIT||m===MODE.EXITING){
    moveWorm(DIR_FORWARD); // moveWorm 內含 draw 與計時相位重置
    return;
  }else if(m===MODE.GAMEOVER){
    if(G.meltDone){ showHighScoreEntry(()=>setMode(MODE.GAMEOVER2)); return; }
  }else if(m===MODE.GAMEOVER2){
    setMode(MODE.DEMO1); doScore(-10000); return;
  }
  draw();
  scheduleTimer();
}
function scheduleTimer(){
  if(G.timerId)clearTimeout(G.timerId);
  G.timerId=null;
  if(G.timerEnabled&&G.interval>0&&!G.modalOpen)
    G.timerId=setTimeout(timerTick,G.interval);
}
function resetTimerPhase(){ scheduleTimer(); }

// ---------- 呈現（SizeField §12：HUD 上方、場地 33x33） ----------
const canvas=document.getElementById('game');
const ctx=canvas.getContext('2d');
const imgLarge=new Image(), imgSmall=new Image();
imgLarge.src='image/charset_large16.png';
imgSmall.src='image/charset_small8.png';
imgLarge.onload=imgSmall.onload=()=>draw();

function sizeField(size){
  G.size=size;
  G.cell=(size===1)?16:8;
  canvas.width=FIELD*G.cell;
  canvas.height=39*G.cell; // field.top=6*cell + 33*cell
  G.clockWidth=31*G.cell+2;
  G.widthRed=0.25*G.clockWidth;
  fitCanvas();
  draw();
}
function fitCanvas(){
  const stage=document.getElementById('stage');
  const aw=stage.clientWidth, ah=stage.clientHeight;
  if(!aw||!ah)return;
  const scale=Math.min(aw/canvas.width,ah/canvas.height);
  canvas.style.width=Math.floor(canvas.width*scale)+'px';
  canvas.style.height=Math.floor(canvas.height*scale)+'px';
}
window.addEventListener('resize',fitCanvas);
window.addEventListener('orientationchange',()=>setTimeout(fitCanvas,60));

function drawTile(ch,px,py){
  const img=G.cell===16?imgLarge:imgSmall;
  if(!img.complete||!img.naturalWidth)return;
  const sx=(ch%16)*G.cell, sy=Math.floor(ch/16)*G.cell;
  ctx.drawImage(img,sx,sy,G.cell,G.cell,px,py,G.cell,G.cell);
}
function draw(){
  const c=G.cell;
  ctx.fillStyle='#c0c0c0';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  // 生命圖示（DrawWorms：備用生命最多 10，x=2,4,…,20 格，頭/身/尾灰圖）
  const maxLives=Math.min(G.lives-1,10);
  for(let i=1;i<=10;i++){
    const x=i*2*c;
    if(i<=maxLives){ drawTile(CHR_HEADGRAY,x,1*c); drawTile(CHR_BODYGRAY,x,2*c); drawTile(CHR_TAILGRAY,x,3*c); }
    else{ drawTile(CHR_GRAY,x,1*c); drawTile(CHR_GRAY,x,2*c); drawTile(CHR_GRAY,x,3*c); }
  }
  // 分數（counter1：六位，右上）
  const scoreText=String(Math.min(G.score,999999)).padStart(6,'0');
  ctx.font='bold '+Math.round(c*1.5)+'px "Courier New",monospace';
  const tw=ctx.measureText(scoreText).width;
  const sx=canvas.width-tw-c, sy=c;
  ctx.strokeStyle='#808080'; ctx.lineWidth=1;
  ctx.strokeRect(sx-4.5,sy-2.5,tw+8,c*1.9);
  ctx.fillStyle='#000'; ctx.textBaseline='top';
  ctx.fillText(scoreText,sx,sy);
  // 計時條（clock：top=4.5c, height=0.75c, width=31c+2；綠 32768，紅區 255）
  const clockX=c, clockY=4.5*c, clockH=0.75*c;
  ctx.fillStyle='#000';
  ctx.fillRect(clockX,clockY,G.clockWidth,clockH);
  const frac=Math.max(0,Math.min(1,G.ticker/G.clockWidth));
  ctx.fillStyle=(G.ticker<=G.widthRed&&G.mode>=MODE.PLAY)?'#ff0000':'#008000';
  ctx.fillRect(clockX,clockY,G.clockWidth*frac,clockH);
  ctx.strokeStyle='#808080';
  ctx.strokeRect(clockX-1.5,clockY-1.5,G.clockWidth+2,clockH+2);
  // 場地
  const fy=6*c;
  ctx.fillStyle='#000';
  ctx.fillRect(0,fy,FIELD*c,FIELD*c);
  for(let y=0;y<FIELD;y++)for(let x=0;x<FIELD;x++){
    const ch=G.field[y*FIELD+x];
    if(ch!==CHR_OPEN)drawTile(ch,x*c,fy+y*c);
  }
}

// ---------- 設定持久化（原版 entpack.ini [Rattler]；HTML 適配改 localStorage） ----------
const LS_SETTINGS='rattlerRaceSettings', LS_SCORES='rattlerRaceHighScores';
function lsGet(k){ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):null; }catch(e){ return null; } }
function lsSet(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }
function saveSettings(){
  lsSet(LS_SETTINGS,{Size:G.size,Skill:G.skill,Snakes:G.cSnakes,Balls:G.cBalls,
    Movement:G.relative?1:0,Room:G.levelStart});
}
function loadSettings(){
  const s=lsGet(LS_SETTINGS)||{};
  const clamp=(v,lo,hi,def)=>(Number.isInteger(v)&&v>=lo&&v<=hi)?v:def;
  G.size=clamp(s.Size,0,1,1);
  G.skill=clamp(s.Skill,0,3,1);
  G.cSnakes=clamp(s.Snakes,0,3,1);
  G.cBalls=clamp(s.Balls,0,3,1);
  G.relative=clamp(s.Movement,0,1,0)===1;
  G.levelStart=clamp(s.Room,0,29,0);
  G.level=G.levelStart;
}

// ---------- 暫停標籤（DoLbl） ----------
const pausedLabel=document.getElementById('paused-label');
function showPaused(){ pausedLabel.hidden=false; }
function hidePaused(){ pausedLabel.hidden=true; }
function togglePause(){
  G.timerEnabled=!G.timerEnabled;
  if(G.timerEnabled)hidePaused(); else showPaused();
  scheduleTimer(); updateMenuChecks();
}

// ---------- 選單 ----------
function updateMenuChecks(){
  const set=(k,on)=>{ const el=document.querySelector('[data-chk="'+k+'"]'); if(el)el.textContent=on?'✓':''; };
  for(let i=0;i<4;i++){ set('skill'+i,G.skill===i); set('balls'+i,G.cBalls===i); set('snakes'+i,G.cSnakes===i); }
  set('size0',G.size===0); set('size1',G.size===1);
  document.getElementById('chk-relative').textContent=G.relative?'✓':'';
  document.getElementById('chk-pause').textContent=G.timerEnabled?'':'✓';
}
function closeMenus(){ document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open')); }
document.querySelectorAll('.menu-title').forEach(btn=>{
  btn.addEventListener('click',e=>{
    e.stopPropagation();
    const menu=btn.parentElement, was=menu.classList.contains('open');
    closeMenus(); if(!was)menu.classList.add('open');
    updateMenuChecks();
  });
});
document.addEventListener('click',closeMenus);

function setSkill(i){
  // uSkill_Click @73d4：mpmodetimer(PLAY)=技能ms；僅 mode=PLAY 時
  // timer1.interval 同步且 mpmodetimer(PLAYWITHEXIT)=mpmodetimer(PLAY)
  // （@74cc If 假跳至 @7506，冒號後賦值 @74f0 在 If 內）。
  // PLAYWITHEXIT 中改技能不即時變速，同房重進出口仍舊速，進 PLAY（@8e6b）才同步。
  G.skill=i;
  MODE_TIMER[MODE.PLAY]=SKILL_MS[i];
  if(G.mode===MODE.PLAY){
    G.interval=MODE_TIMER[MODE.PLAY];
    MODE_TIMER[MODE.PLAYWITHEXIT]=MODE_TIMER[MODE.PLAY];
    scheduleTimer();
  }
  saveSettings(); updateMenuChecks();
}
function setSnakes(n){
  if(n<G.cSnakes)for(let i=n+1;i<=G.cSnakes;i++)wormErase(i);
  else if(n>G.cSnakes)for(let i=G.cSnakes+1;i<=n;i++)wormNew(i,16,(1-i)*5,DIR_S,5+G.level,CHR_WORM2);
  G.cSnakes=n; saveSettings(); updateMenuChecks(); draw();
}
function setBalls(n){
  if(n<G.cBalls)for(let i=n;i<G.cBalls;i++)ballErase(i);
  else if(n>G.cBalls)for(let i=G.cBalls;i<n;i++)ballNew(i,2+i,1,CHR_BALL,DIR_SE);
  G.cBalls=n; saveSettings(); updateMenuChecks(); draw();
}
function newGame(){
  if(G.mode<=MODE.DEMO1||G.mode===MODE.GAMEOVER2){ setMode(MODE.START); return; }
  const was=G.timerEnabled; G.timerEnabled=false; scheduleTimer();
  showModal('RattlerRace','<p>確定要開始新遊戲嗎？</p>',[
    {label:'確定',fn:()=>setMode(MODE.START)},
    {label:'取消',fn:()=>{ G.timerEnabled=was; scheduleTimer(); }},
  ]);
}
document.querySelectorAll('.menu-drop button').forEach(btn=>{
  btn.addEventListener('click',e=>{
    e.stopPropagation(); closeMenus();
    const act=btn.dataset.act, v=parseInt(btn.dataset.v,10);
    if(act==='new')newGame();
    else if(act==='pause')togglePause();
    else if(act==='high')showHighScores();
    else if(act==='exit')showModal('RattlerRace',
      '<p>這是瀏覽器版，無法直接關閉視窗；請關閉此分頁結束遊戲。</p><p class="note">（原版「結束」會關閉程式，屬 HTML 適配說明。）</p>',
      [{label:'確定'}]);
    else if(act==='skill')setSkill(v);
    else if(act==='balls')setBalls(v);
    else if(act==='snakes')setSnakes(v);
    else if(act==='size'){ sizeField(v); saveSettings(); updateMenuChecks(); }
    else if(act==='relative'){ G.relative=!G.relative; saveSettings(); updateMenuChecks(); }
    else if(act==='room')showRoomDialog();
    else if(act==='help')showHelp(btn.dataset.v);
    else if(act==='about')showAbout();
  });
});
document.getElementById('btn-new').addEventListener('click',newGame);
document.getElementById('btn-pause').addEventListener('click',togglePause);

// ---------- 對話框 ----------
const backdrop=document.getElementById('modal-backdrop');
const modalTitle=document.getElementById('modal-title');
const modalBody=document.getElementById('modal-body');
const modalButtons=document.getElementById('modal-buttons');
function showModal(title,html,buttons){
  if(!G.modalOpen){ G.wasEnabledBeforeModal=G.timerEnabled; }
  G.modalOpen=true; scheduleTimer();
  modalTitle.textContent=title;
  modalBody.innerHTML=html;
  modalButtons.innerHTML='';
  (buttons||[{label:'確定'}]).forEach(b=>{
    const btn=document.createElement('button');
    btn.type='button'; btn.textContent=b.label;
    btn.addEventListener('click',()=>{ hideModal(); if(b.fn)b.fn(); });
    modalButtons.appendChild(btn);
  });
  backdrop.hidden=false;
}
function hideModal(){
  backdrop.hidden=true; G.modalOpen=false;
  G.timerEnabled=G.wasEnabledBeforeModal;
  scheduleTimer();
}
function showAbout(){
  showModal('關於 RattlerRace',
    '<p style="text-align:center"><img src="image/icon_color1.png" width="32" height="32" alt="">' +
    '<br><b>RattlerRace</b><br>Christopher Lee Fraley<br>以 Microsoft(R) Visual Basic(TM) 製作</p>' +
    '<p class="note">本頁為 HTML 重製版：規則依原版程式靜態反編譯證據還原；原版無音效，本版亦不加音效。' +
    '觸控控制、高分榜儲存方式為 HTML 適配，與原版規則分開揭露（見證據報告）。</p>',
    [{label:'確定'}]);
}
function getHighScores(){ const s=lsGet(LS_SCORES); return Array.isArray(s)?s:[]; }
function highScoreTableHtml(){
  const s=getHighScores();
  if(!s.length)return '<p>尚無高分紀錄。</p>';
  let h='<table><tr><th>名次</th><th>姓名</th><th>分數</th><th>房間</th><th>日期</th></tr>';
  s.forEach((r,i)=>{ h+='<tr><td>'+(i+1)+'</td><td>'+escapeHtml(r.name)+'</td><td>'+r.score+
    '</td><td>'+(r.level+1)+'</td><td>'+escapeHtml(r.date||'')+'</td></tr>'; });
  return h+'</table>';
}
function escapeHtml(s){ return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function showHighScores(){
  showModal('高分榜',highScoreTableHtml()+
    '<p class="note">原版高分由 WEPUTIL.DLL 管理，其格式未解；本版以瀏覽器 localStorage 自訂儲存，屬 HTML 適配揭露。</p>',
    [{label:'確定'}]);
}
function showHighScoreEntry(done){
  const s=getHighScores();
  const qualifies=G.score>0&&(s.length<10||G.score>s[s.length-1].score);
  if(!qualifies){ done(); return; }
  showModal('高分榜',
    '<p>恭喜！分數 <b>'+G.score+'</b> 進入高分榜。</p>'+
    '<p>姓名：<input type="text" id="hs-name" maxlength="20" value="玩家"></p>'+
    '<p class="note">原版 WEPUTIL 高分格式未解，本版以 localStorage 自訂儲存（HTML 適配）。</p>',
    [{label:'確定',fn:()=>{
       const input=document.getElementById('hs-name');
       const name=(input&&input.value.trim())||'玩家';
       const list=getHighScores();
       list.push({name,score:G.score,level:G.level,date:new Date().toISOString().slice(0,10)});
       list.sort((a,b)=>b.score-a.score);
       lsSet(LS_SCORES,list.slice(0,10));
       done();
     }}]);
  const input=document.getElementById('hs-name');
  if(input){ input.focus(); input.select(); }
}
function showRoomDialog(){
  showModal('RattlerRace',
    '<p>起始房間：<input type="number" id="room-num" min="1" max="30" value="'+(G.levelStart+1)+'" style="width:70px"></p>'+
    '<input type="range" id="room-slider" min="0" max="29" value="'+G.levelStart+'">'+
    '<canvas id="room-preview" width="198" height="198"></canvas>'+
    '<p class="note">編號越高的房間越難、分數越高。設定後於下一局新遊戲生效。</p>',
    [{label:'確定',fn:()=>{
       const slider=document.getElementById('room-slider');
       G.levelStart=parseInt(slider.value,10);
       saveSettings();
     }},{label:'取消'}]);
  const slider=document.getElementById('room-slider');
  const num=document.getElementById('room-num');
  const preview=document.getElementById('room-preview').getContext('2d');
  const paint=()=>{
    const rows=window.RR_ROOMS[parseInt(slider.value,10)];
    preview.fillStyle='#000'; preview.fillRect(0,0,198,198);
    preview.fillStyle='#0000ff';
    for(let y=0;y<33;y++)for(let x=0;x<33;x++)
      if(rows[y][x]==='#')preview.fillRect(x*6,y*6,6,6);
  };
  slider.addEventListener('input',()=>{ num.value=parseInt(slider.value,10)+1; paint(); });
  num.addEventListener('change',()=>{
    let v=parseInt(num.value,10)-1;
    if(!(v>=0&&v<30))v=parseInt(slider.value,10);
    slider.value=v; num.value=v+1; paint();
  });
  paint();
}

// ---------- 說明（依 RATTLER.HLP 全文翻譯，help_text.md） ----------
const HELP_HTML=`
<h3 id="help-index">索引</h3>
<p>索引列出《RattlerRace》說明的全部主題。要了解如何使用說明，請從「說明」選單選「使用說明」，或按 F1。</p>
<h3 id="help-overview">總覽</h3>
<p>《RattlerRace》是速度與敏捷的遊戲。你是一條飢餓的蛇，要在離開房間前吃光房裡所有蘋果。問題是每咬一口你就長長一點，還得小心別吃到自己。有時還要跟電腦蛇競爭，有時要提防會把你擊倒的彈跳球。</p>
<h3 id="help-how">玩法</h3>
<p>目標是吃光房裡所有蘋果，然後從頂牆打開的出口離開。</p>
<p><b>選擇技能等級：</b>從「選項」選單選初級／中級／進階／專家。</p>
<p><b>開始新遊戲：</b>從「遊戲」選單選「新遊戲」，或按 F2。</p>
<p><b>移動蛇：</b>用方向鍵或數字鍵盤移動蛇頭，或點滑鼠左／右鍵（左鍵左轉、右鍵右轉）。</p>
<p><b>吃蘋果：</b>用蛇頭壓過蘋果。</p>
<h3>規則</h3>
<p>要獲勝必須吃光蘋果，並從房間頂部打開的出口離開。每吃一顆蘋果就長長一點。撞牆就死；撞到自己就死；頭被彈跳球打中就死。吃太慢，蘋果會再出現更多。吃越多、越快，分數越高。</p>
<h3>計分</h3>
<p>分數取決於遊玩速度、場上電腦蛇數、彈跳球數、關卡，以及計時器是否已跑完。</p>
<p><b>計時器跑完前：</b>紅蘋果 1 分加技能獎勵；金蘋果 5 分加技能獎勵與電腦蛇獎勵；離開房間得等於關卡編號的分數，加 5 分、每條電腦蛇 2 分、每顆彈跳球 1 分；電腦蛇死亡得等於關卡的分數。</p>
<p><b>計時器跑完後：</b>紅蘋果 1 分；金蘋果 2 分；離開得關卡編號分，加每條電腦蛇 2 分、每顆球 1 分（無 +5）。</p>
<p><b>電腦蛇吃到東西時你扣分：</b>每顆紅蘋果扣 2 分，每顆金蘋果扣 5 分。</p>
<h3>策略與提示</h3>
<p>多數人覺得用鍵盤比滑鼠好控制。試著由下而上依序吃蘋果，這樣出口打開時你已在房間頂部、能快速離開。頭幾次死掉別慌。記住，這遊戲「片刻學會，一生精通」。</p>
<h3 id="help-cmd">指令</h3>
<p><b>遊戲選單：</b>新遊戲（開始新遊戲）；暫停（按 F3 或再選一次繼續）；高分榜（顯示高分榜）；結束（任何時候都能結束，包括遊戲進行中）。</p>
<p><b>選項選單：</b>初級／中級／進階／專家（技能等級）；彈跳球（0–3 顆）；電腦蛇（0–3 條）；相對移動（勾選時左右方向鍵如同滑鼠左右鍵，否則方向鍵直接控制蛇）；起始房間（從 30 個房間選起始房，編號越高越難、分數越高）。</p>
<p><b>鍵盤：</b>方向鍵直接或相對移動控制蛇頭；ESC 最小化遊戲視窗（瀏覽器版改為暫停，屬適配）；F2 開始新遊戲；F3 暫停／繼續；ALT+F4 結束遊戲。</p>
<h3 id="help-using">使用說明</h3>
<p>本說明為原版 RATTLER.HLP 的繁體中文翻譯，於對話框中捲動閱讀；「索引／玩法／指令」選單項目會跳到對應段落。</p>
<p class="note">HTML 適配（原版無）：手機可用畫面下方方向鍵，或在場地上滑動改變方向；暫停鍵位於選單列右端，遠離方向鍵以防誤觸。設定與高分以 localStorage 保存（原版為 entpack.ini 與 WEPUTIL.DLL）。原版無音效，本版亦無音效。</p>`;
function showHelp(topic){
  showModal('RattlerRace 說明',HELP_HTML,[{label:'確定'}]);
  const id={index:'help-index',how:'help-how',cmd:'help-cmd',using:'help-using'}[topic];
  if(id){ const el=document.getElementById(id); if(el)el.scrollIntoView(); }
}

// ---------- 輸入（Field_KeyDown / 滑鼠，§4） ----------
function inputGuard(){
  // Field_KeyDown @7bb4 / Form_MouseDown @79ae+@79f4/@7a2c：
  // mode<PLAY 或 mode>EXITING 或 WormYHead(0)=cxyFieldCM1(32，出生列) → 忽略手動輸入。
  // 出口判定是另一式：WormYHead(0)=0 且 WormXHead(0)=cxyFieldCD2(16)（MoveWorm @8111，無方向條件）。
  return !(G.mode<MODE.PLAY||G.mode>MODE.EXITING||G.worms[0].y===32);
}
function pressDirection(dirAbs){
  if(!inputGuard())return;
  if(G.relative){
    if(dirAbs===DIR_W)moveWorm(DIR_LEFT);
    else if(dirAbs===DIR_E)moveWorm(DIR_RIGHT);
    return;
  }
  // 絕對模式：dirLastG 防回頭設定，但 MoveWorm 仍執行（原版 token 核對行為）
  const opp={0:DIR_S,2:DIR_W,4:DIR_N,6:DIR_E};
  if(G.dirLastG!==opp[dirAbs])G.dirLastG=dirAbs;
  moveWorm(dirAbs);
}
document.addEventListener('keydown',e=>{
  const k=e.key;
  if(k==='F2'){ e.preventDefault(); newGame(); return; }
  if(k==='F3'){ e.preventDefault(); togglePause(); return; }
  if(k==='F1'){ e.preventDefault(); showHelp('index'); return; }
  if(k==='Escape'){ // 原版最小化視窗；瀏覽器適配為暫停
    if(G.mode>=MODE.PLAY&&G.mode<=MODE.EXITING&&G.timerEnabled)togglePause();
    return;
  }
  if(G.modalOpen)return;
  const map={ArrowUp:DIR_N,ArrowRight:DIR_E,ArrowDown:DIR_S,ArrowLeft:DIR_W,
    '8':DIR_N,'6':DIR_E,'5':DIR_S,'2':DIR_S,'4':DIR_W};
  if(k in map&&(k.startsWith('Arrow')||e.location===3)){
    e.preventDefault();
    pressDirection(map[k]);
  }
});
// 滑鼠左/右鍵相對轉向（原版）；觸控滑動為 HTML 適配
let lastMouseDir=DIR_LEFT, swipeStart=null;
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
  swipeStart={x:e.clientX,y:e.clientY,type:e.pointerType};
  if(e.pointerType==='mouse'&&inputGuard()){
    lastMouseDir=(e.button===2)?DIR_RIGHT:DIR_LEFT;
    moveWorm(lastMouseDir);
  }
});
canvas.addEventListener('pointerup',e=>{
  if(!swipeStart||e.pointerType==='mouse'){ swipeStart=null; return; }
  const dx=e.clientX-swipeStart.x, dy=e.clientY-swipeStart.y;
  swipeStart=null;
  if(Math.max(Math.abs(dx),Math.abs(dy))<24)return; // 太短視為誤觸，不轉向
  const dir=Math.abs(dx)>Math.abs(dy)?(dx>0?DIR_E:DIR_W):(dy>0?DIR_S:DIR_N);
  pressDirection(dir);
});
canvas.addEventListener('dblclick',()=>{ if(inputGuard())moveWorm(lastMouseDir); });
// 觸控方向鍵（HTML 適配）：pointerdown 立即轉向，不觸發暫停
document.querySelectorAll('.tp-btn').forEach(btn=>{
  btn.addEventListener('pointerdown',e=>{
    e.preventDefault();
    pressDirection(parseInt(btn.dataset.dir,10));
  });
});

// ---------- 啟動 ----------
loadSettings();
MODE_TIMER[MODE.PLAY]=SKILL_MS[G.skill];
sizeField(G.size);
updateMenuChecks();
G.timerEnabled=true;
setMode(MODE.DEMO1); // 開機 DEMO 展示（標題牆 + 3 電腦蛇 + 3 球）
fitCanvas();

// 測試/截圖掛鉤（僅供自動化驗證，非遊戲功能）
window.RR={G,setMode,moveWorm,moveCompWorm,ballChMove,doTick,doScore,newApples,resetClock,
  bonusTime,fldGet,fldSet,wormNew,wormSetLen,setSkill,setSnakes,setBalls,sizeField,
  pressDirection,togglePause,newGame,draw,MODE,DIR:{N:0,E:2,S:4,W:6,FORWARD:8,LEFT:14,RIGHT:10}};

// ---------- 自動化測試 / 截圖預設（?autotest=1 / ?shot=play 等，僅驗證用） ----------
(function(){
  const params=new URLSearchParams(location.search);
  function seedRng(seed){ let a=seed>>>0; G.rng=function(){ a|=0; a=a+0x6D2B79F5|0;
    let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296; }; }
  function freeze(){ G.timerEnabled=false; if(G.timerId)clearTimeout(G.timerId); G.timerId=null; }
  function setupPlay(level,snakes,balls,skill){
    G.levelStart=level; G.cSnakes=snakes; G.cBalls=balls; G.skill=skill;
    MODE_TIMER[MODE.PLAY]=SKILL_MS[skill];
    setMode(MODE.START); freeze(); setMode(MODE.PLAY); freeze();
  }
  if(params.has('shot')){
    seedRng(20261227); G.instantMelt=true;
    if(params.has('touch'))document.body.classList.add('force-touch');
    const shot=params.get('shot');
    if(shot==='demo'){ for(let i=0;i<14;i++)timerTick(); freeze(); }
    else if(shot==='room'){ G.levelStart=0; setMode(MODE.START); freeze(); }
    else if(shot==='gameover'){ setupPlay(0,1,1,1); G.score=123; setMode(MODE.GAMEOVER); freeze(); }
    else{
      setupPlay(0,1,1,1);
      for(let i=0;i<7;i++)moveWorm(DIR_FORWARD);
      pressDirection(DIR_E);
      for(let i=0;i<3;i++)moveWorm(DIR_FORWARD);
      freeze();
      if(shot==='menu'){ document.querySelector('[data-menu="options"]').classList.add('open'); updateMenuChecks(); }
      if(shot==='help')showHelp('how');
      if(shot==='pause'){ G.timerEnabled=true; togglePause(); }
    }
    draw(); fitCanvas();
    return;
  }
  if(!params.has('autotest'))return;
  const results=[];
  function assert(name,cond,detail){ results.push({name,pass:!!cond,detail:String(detail??'')}); }
  function run(){
    seedRng(987654321); G.instantMelt=true; freeze();
    // 素材與房間資料
    assert('素材圖載入',imgLarge.naturalWidth===256&&imgSmall.naturalWidth===128,
      'large='+imgLarge.naturalWidth+' small='+imgSmall.naturalWidth);
    assert('30房+字牆資料',window.RR_ROOMS.length===33&&window.RR_ROOMS[29].length===33,'rooms='+window.RR_ROOMS.length);
    // DEMO 展示
    G.level=0; setMode(MODE.DEMO1); freeze();
    assert('DEMO標題牆+4蘋果',G.mode===MODE.DEMO1&&G.cApple===4,'cApple='+G.cApple);
    const demoHeads=G.worms.slice(1).map(w=>w.x+','+w.y).join('|');
    for(let i=0;i<50;i++)timerTick();
    freeze();
    assert('DEMO電腦蛇/球活動50tick',G.worms.slice(1).map(w=>w.x+','+w.y).join('|')!==demoHeads,
      'heads='+G.worms.slice(1).map(w=>w.x+','+w.y).join('|')+' score='+G.score);
    G.fred=14950; timerTick(); freeze();
    assert('DEMO 15秒重演',G.mode===MODE.DEMO1&&G.cApple===4,'cApple='+G.cApple);
    // 開始與移動
    setupPlay(0,0,0,1);
    assert('開始:10蘋果/蛇長5/生命3/分數0',G.cApple===10&&G.worms[0].lenTarg===5&&G.lives===3&&G.score===0,
      'apple='+G.cApple+' len='+G.worms[0].lenTarg);
    assert('玩家出生(16,32)朝北',G.worms[0].x===16&&G.worms[0].y===32&&G.worms[0].dir===DIR_N,'');
    pressDirection(DIR_E); // 出生列 y=32 守衛（cxyFieldCM1）擋手動輸入
    assert('出生列y=32守衛擋手動輸入',G.worms[0].x===16&&G.worms[0].y===32&&G.worms[0].dir===DIR_N,
      'head='+G.worms[0].x+','+G.worms[0].y);
    moveWorm(DIR_FORWARD); // 自動前進離開出生列 y=31
    pressDirection(DIR_E);
    assert('離開出生列後可手動轉向',G.worms[0].x===17&&G.worms[0].dir===DIR_E,
      'head='+G.worms[0].x+','+G.worms[0].y);
    setupPlay(0,0,0,1);
    moveWorm(DIR_FORWARD); moveWorm(DIR_FORWARD); moveWorm(DIR_FORWARD);
    assert('自動前進3步',G.worms[0].y===29,'y='+G.worms[0].y);
    pressDirection(DIR_E);
    assert('絕對方向右轉',G.worms[0].x===17&&G.worms[0].dir===DIR_E,'x='+G.worms[0].x);
    G.relative=true; pressDirection(DIR_W); // 相對模式左鍵=左轉（朝北）
    assert('相對移動左轉',G.worms[0].dir===DIR_N,'dir='+G.worms[0].dir);
    G.relative=false;
    // 吃蘋果→出口→過關（清場後直線北上）
    setupPlay(0,0,0,1);
    for(let y=0;y<33;y++)for(let x=0;x<33;x++){ const c=fldGet(x,y); if(c===2||c===3)fldSet(x,y,0); }
    G.cApple=1; fldSet(16,29,2);
    moveWorm(DIR_FORWARD); moveWorm(DIR_FORWARD);
    const scoreBefore=G.score;
    moveWorm(DIR_FORWARD); // 吃紅蘋果
    assert('吃紅蘋果計分1+skill/長+5/出口開',
      G.score===scoreBefore+2&&G.worms[0].lenTarg===10&&G.cApple===0&&
      G.mode===MODE.PLAYWITHEXIT&&fldGet(16,0)===0,
      'score='+G.score+' len='+G.worms[0].lenTarg+' mode='+G.mode);
    let steps=0;
    while(G.mode===MODE.PLAYWITHEXIT&&steps<60){ moveWorm(DIR_FORWARD); steps++; }
    assert('進入出口EXITING',G.mode===MODE.EXITING&&G.worms[0].x===16&&G.worms[0].y===0,
      'steps='+steps+' head='+G.worms[0].x+','+G.worms[0].y);
    pressDirection(DIR_E); // y=0 非守衛列：EXITING 中手動輸入仍推進一步（方向被強制北上忽略）
    assert('EXITING中y=0手動輸入推進一步',G.mode===MODE.EXITING&&G.worms[0].y===-1,
      'head='+G.worms[0].x+','+G.worms[0].y);
    const scoreExit=G.score; steps=0;
    while(G.mode===MODE.EXITING&&steps<80){ moveWorm(DIR_FORWARD); steps++; }
    freeze();
    assert('全身離場過關到Level2畫面+離房分',
      G.mode===MODE.ROOM&&G.level===1&&G.score===scoreExit+6,
      'level='+G.level+' score='+G.score+' exitSteps='+steps);
    // 金蘋果計分
    setupPlay(0,0,0,2);
    for(let y=0;y<33;y++)for(let x=0;x<33;x++){ const c=fldGet(x,y); if(c===2||c===3)fldSet(x,y,0); }
    G.cApple=2; fldSet(16,31,3);
    moveWorm(DIR_FORWARD);
    assert('吃金蘋果計分5+2skill+snakes',G.score===9&&G.cApple===1,'score='+G.score);
    // 撞牆死亡與重生
    setupPlay(0,0,0,1);
    moveWorm(DIR_FORWARD); pressDirection(DIR_W);
    steps=0; while(G.lives===3&&steps<40){ moveWorm(DIR_FORWARD); steps++; }
    freeze();
    assert('撞牆死亡扣命同房重生',G.lives===2&&G.mode===MODE.PLAY&&G.worms[0].x===16&&G.worms[0].y===32,
      'lives='+G.lives+' steps='+steps);
    // Game Over 流程
    G.lives=1; doScore(-10000);
    moveWorm(DIR_FORWARD); pressDirection(DIR_W);
    steps=0; while(G.mode===MODE.PLAY&&steps<40){ moveWorm(DIR_FORWARD); steps++; }
    freeze();
    assert('生命歸零GameOver字牆',G.mode===MODE.GAMEOVER&&G.meltDone,'mode='+G.mode);
    timerTick(); freeze(); // WepScore（分數0不入榜）→ GAMEOVER2
    assert('GameOver後進GAMEOVER2',G.mode===MODE.GAMEOVER2,'mode='+G.mode);
    timerTick(); freeze();
    assert('GAMEOVER2後回DEMO',G.mode===MODE.DEMO1,'mode='+G.mode);
    // 球：斜向移動、反彈、擊中玩家頭
    setupPlay(0,0,1,1);
    const b=G.balls[0]; b.x=10; b.y=10; b.dir=DIR_SE; b.ich=0; fldSet(10,10,7);
    ballChMove(0);
    assert('球8向斜移+幀循環',b.x===11&&b.y===11&&b.ich===1,'ball='+b.x+','+b.y);
    b.x=1; b.y=10; b.dir=DIR_W; fldSet(1,10,7);
    ballChMove(0);
    assert('球撞牆反彈不穿牆',b.x>=1&&b.x<=32&&b.dir!==DIR_W,'ball='+b.x+','+b.y+' dir='+b.dir);
    setupPlay(0,0,1,1);
    moveWorm(DIR_FORWARD); // 玩家頭 (16,31)
    G.balls[0].x=15; G.balls[0].y=31; G.balls[0].dir=DIR_E;
    const livesBefore=G.lives;
    moveWorm(DIR_FORWARD);
    freeze();
    assert('球擊中玩家頭死亡',G.lives===livesBefore-1,'lives='+G.lives);
    // 電腦蛇 AI 吃蘋果 +7 / 扣分
    setupPlay(0,1,0,1);
    wormNew(1,10,10,DIR_S,5,CHR_WORM2); fldSet(10,10,32); fldSet(10,11,2);
    G.cApple=5; G.score=10;
    moveCompWorm(1);
    assert('AI吃紅蘋果長+7/扣2分',G.worms[1].lenTarg===12&&G.cApple===4&&G.score===8,
      'len='+G.worms[1].lenTarg+' score='+G.score);
    let aiMoves=0, lastPos=G.worms[1].x+','+G.worms[1].y;
    for(let i=0;i<60;i++){ moveCompWorm(1);
      const p=G.worms[1].x+','+G.worms[1].y; if(p!==lastPos)aiMoves++; lastPos=p; }
    assert('AI持續移動60步',aiMoves>=30,'moves='+aiMoves+' head='+lastPos+' alg='+G.alg[1]);
    // 計時條：遞減/紅區/到期補蘋果/時鐘凍結/出口減半
    setupPlay(0,0,0,1);
    const t0=G.ticker;
    for(let i=0;i<10;i++)doTick();
    assert('計時遞減(大尺寸dtick=2)',G.ticker===t0-20,'ticker='+G.ticker+'/'+t0);
    G.ticker=G.widthRed+2; doTick();
    assert('紅區最後25%標記',G.cTickerResets===1,'resets='+G.cTickerResets);
    G.cApple=3; G.ticker=2; doTick();
    assert('計時到期補蘋果至多20/重置',G.cTickerResets===2&&G.cApple===13&&G.ticker===G.clockWidth,
      'cApple='+G.cApple);
    G.ticker=100; G.timeBonus=0; bonusTime();
    const expectBonus=Math.round((100+G.clockWidth)/2);
    const tickerBefore=G.ticker; doTick();
    assert('時鐘獎勵凍結計時',G.timeBonus===expectBonus-1&&G.ticker===tickerBefore,
      'bonus='+G.timeBonus+' expect~'+expectBonus);
    G.mode=MODE.PLAYWITHEXIT; G.timeBonus=0; G.ticker=200; G.fNoInc=false;
    doTick(); const afterFirst=G.ticker; doTick();
    assert('出口開啟計時減半',afterFirst===200&&G.ticker===198,'ticker='+G.ticker);
    G.mode=MODE.PLAY;
    // 獎命門檻
    setupPlay(0,0,0,1); doScore(51);
    assert('分數>50獎一命',G.lives===4&&G.scoreNextGuy===150,'lives='+G.lives);
    // 選項
    setupPlay(0,1,1,1);
    setSkill(3); assert('Expert速度20ms',G.interval===20,'interval='+G.interval);
    setSkill(0); assert('Beginner速度200ms',G.interval===200,'interval='+G.interval);
    setMode(MODE.PLAYWITHEXIT); freeze();
    setSkill(3); // 出口開啟中改技能：原版不即時變速、出口表不同步（uSkill @74cc If 內）
    assert('PLAYWITHEXIT中改技能不即時變速',
      G.interval===200&&MODE_TIMER[MODE.PLAYWITHEXIT]===200&&MODE_TIMER[MODE.PLAY]===20,
      'interval='+G.interval+' exitTimer='+MODE_TIMER[MODE.PLAYWITHEXIT]);
    setMode(MODE.PLAYWITHEXIT); freeze(); // 同房出口關閉後重開仍舊速
    assert('同房重進出口仍舊速度',G.interval===200,'interval='+G.interval);
    setMode(MODE.PLAY); freeze(); // 進 PLAY 同步出口表（@8e6b）
    assert('進PLAY同步出口速度',G.interval===20&&MODE_TIMER[MODE.PLAYWITHEXIT]===20,
      'interval='+G.interval);
    setSkill(0); freeze();
    setSnakes(3); const snakes3=G.cSnakes; setSnakes(0);
    setBalls(3); const balls3=G.cBalls; setBalls(1);
    assert('電腦蛇/球數量0-3切換',snakes3===3&&G.cSnakes===0&&balls3===3&&G.cBalls===1,'');
    sizeField(0); const smallW=canvas.width; sizeField(1);
    assert('SizeField小266/大530(場地寬)',smallW===264&&canvas.width===528,
      'small='+smallW+' large='+canvas.width+'（+2邊框為原版266/530）');
    showRoomDialog();
    const slider=document.getElementById('room-slider');
    slider.value='5'; slider.dispatchEvent(new Event('input'));
    document.querySelectorAll('#modal-buttons button')[0].click();
    assert('起始房間對話框設定',G.levelStart===5&&backdrop.hidden,'levelStart='+G.levelStart);
    const saved=lsGet(LS_SETTINGS);
    assert('設定localStorage保存(ini適配)',!!saved&&saved.Room===5&&saved.Skill===0,
      saved?JSON.stringify(saved):'localStorage不可用');
    G.levelStart=0; saveSettings();
    // 暫停
    setupPlay(0,0,0,1); G.timerEnabled=true;
    togglePause();
    const pausedOk=!G.timerEnabled&&!pausedLabel.hidden;
    togglePause(); freeze();
    assert('暫停標籤顯示/繼續隱藏',pausedOk&&pausedLabel.hidden,'');
    // 觸控方向鍵與滑動（適配）
    setupPlay(0,0,0,1);
    moveWorm(DIR_FORWARD); moveWorm(DIR_FORWARD);
    document.querySelector('.tp-btn[data-dir="2"]')
      .dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}));
    assert('觸控方向鍵右轉',G.worms[0].dir===DIR_E,'head='+G.worms[0].x+','+G.worms[0].y);
    canvas.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',clientX:100,clientY:100}));
    canvas.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch',clientX:100,clientY:190}));
    assert('場地滑動轉向(向下)',G.worms[0].dir===DIR_S,'dir='+G.worms[0].dir);
    assert('觸控不誤觸暫停',pausedLabel.hidden,'');
    // 量化完整試玩：BFS 控制器自動玩（吃蘋果/開出口/過關/死亡重生）
    seedRng(424242);
    setupPlay(0,0,0,0);
    let playSteps=0, applesEaten=0, roomsCleared=0, deaths=0, lastLives=G.lives, lastLevel=G.level;
    const lethal=(x,y)=>{
      if(x<0||x>32||y<0||y>32)return true;
      const c=fldGet(x,y);
      return !(c===0||c===2||c===3||c===5);
    };
    function bfsDir(targets){
      const sx=G.worms[0].x, sy=G.worms[0].y;
      const q=[[sx,sy,null]], seen=new Set([sx+','+sy]);
      while(q.length){
        const [x,y,first]=q.shift();
        if(targets.has(x+','+y)&&first!==null)return first;
        for(const d of [DIR_N,DIR_E,DIR_S,DIR_W]){
          const nx=x+DX[d], ny=y+DY[d], key=nx+','+ny;
          if(seen.has(key))continue;
          const isTarget=targets.has(key);
          if(lethal(nx,ny)&&!isTarget)continue;
          if(nx===16&&ny===0&&G.mode!==MODE.PLAYWITHEXIT&&G.mode!==MODE.EXITING)continue;
          seen.add(key); q.push([nx,ny,first===null?d:first]);
        }
      }
      return null;
    }
    while(playSteps<900&&G.mode!==MODE.GAMEOVER){
      if(G.mode===MODE.ROOM){ setMode(MODE.PLAY); freeze(); continue; }
      if(G.mode===MODE.EXITING){ moveWorm(DIR_FORWARD); playSteps++; continue; }
      let targets=new Set();
      if(G.mode===MODE.PLAYWITHEXIT)targets.add('16,0');
      else for(let y=0;y<33;y++)for(let x=0;x<33;x++){
        const c=fldGet(x,y); if(c===2||c===3)targets.add(x+','+y);
      }
      let d=bfsDir(targets);
      if(d===null){ // 無路：選任一安全方向
        d=[DIR_N,DIR_E,DIR_S,DIR_W].find(dd=>!lethal(G.worms[0].x+DX[dd],G.worms[0].y+DY[dd]));
        if(d===undefined)break;
      }
      const appleBefore=G.cApple, modeBefore=G.mode;
      if(G.worms[0].y===32)moveWorm(DIR_FORWARD); // 出生列手動輸入被守衛擋，靠自動前進
      else pressDirection(d);
      freeze(); playSteps++;
      if(G.cApple<appleBefore)applesEaten++;
      if(G.lives<lastLives){ deaths++; lastLives=G.lives; }
      if(G.level!==lastLevel){ roomsCleared++; lastLevel=G.level; }
      if(modeBefore===MODE.PLAY&&G.mode===MODE.ROOM)roomsCleared++;
    }
    freeze();
    assert('量化試玩900步內持續進行',playSteps>=300,
      'steps='+playSteps+' apples='+applesEaten+' roomsCleared='+roomsCleared+
      ' deaths='+deaths+' score='+G.score+' level='+(G.level+1)+' mode='+G.mode);
    // 錯誤收集
    assert('JS錯誤0',window.__rrErrors.length===0,window.__rrErrors.join(';'));
    const pass=results.filter(r=>r.pass).length;
    const pre=document.getElementById('test-results');
    pre.hidden=false;
    pre.textContent='AUTOTEST '+pass+'/'+results.length+' PASS\n'+
      results.map(r=>(r.pass?'PASS ':'FAIL ')+r.name+(r.detail?' | '+r.detail:'')).join('\n');
    document.title='AUTOTEST '+pass+'/'+results.length;
    window.__rrTest={pass,total:results.length,results,
      play:{steps:playSteps,apples:applesEaten,roomsCleared,deaths}};
  }
  if(document.readyState==='complete')run();
  else window.addEventListener('load',run);
})();
