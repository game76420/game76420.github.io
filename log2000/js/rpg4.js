'use strict';
/* ---------- 第四輪 RPG 推進（證據見 work_game4/rpg/evidence.md） ----------
   覆寫式模組：game.js 不動，index.html 於 game.js 後載入本檔與 data/rpg4.js。
   場所型別分派 0x427e78：0/5賭場0x428840、1旅館0x42f010、2商店0x464980、
   3酒吧0x463400、6畢拾居/天九閣0x4291d0（未細讀，沿用賭場版面推定）。
   室內熱區 B4 packed 矩形 A/B/C/D（x f266..、y f282..、w f298..、h f314..）。 */
const R4=window.RPG4||{places:[],tool:{},xtool:{},toni:{},wine:{},events:{},talks:{}};
if(window.RPG12){ /* game12：全22 EVENT檔＋全TALK（原版101人，舊版僅4檔斷鏈） */
  R4.events=window.RPG12.events;R4.talks=window.RPG12.talks;}
const rand=n=>Math.floor(Math.random()*n);
function place4(id){return R4.places.find(p=>p.id===id)||placeById(id);}
function itemName4(id){
  const t=id>=1001?R4.xtool[id]:R4.tool[id];
  return (t&&t.name)||R3.items[id]||('道具'+id);
}
function itemPrice4(id){const t=id>=1001?R4.xtool[id]:R4.tool[id];return t?t.price:0;}

/* ---------- 玩家欄位與庫存初始化（0x463c90/0x4655d0，開局/讀檔/換日） ---------- */
function rpg4Defaults(){
  if(!rpg.toniBag){rpg.toniBag=Array(15).fill(0);rpg.toniCnt=Array(15).fill(0);}
  /* state+0x2ec藥欄15（計數+0x328） */
  if(!rpg.toolBag)rpg.toolBag=Array(5).fill(0);        /* +0x274 道具欄5格（0x41f070） */
  else rpg.toolBag=rpg.toolBag.slice(0,5).concat(Array(5).fill(0)).slice(0,5);
  /* game18 B2 state+0x288商店格mode1共15格（格表0x47d1a0=[5,15,25,5,10]、
     指標表0x47d1b8於0x4655d0設定）：買賣窗/道具欄窗第二格，hasItem不搜此欄 */
  if(!rpg.storeBag)rpg.storeBag=Array(15).fill(0);
  else rpg.storeBag=rpg.storeBag.slice(0,15).concat(Array(15).fill(0)).slice(0,15);
  if(!rpg.xtoolBag&&rpg.trainBag)rpg.xtoolBag=rpg.trainBag;
  if(!rpg.xtoolBag)rpg.xtoolBag=Array(10).fill(0);     /* +0x2c4 秘笈欄10格 */
  rpg.trainBag=rpg.xtoolBag; /* 修鍊檢查同為+0x2c4（0x428e4c），非另一欄 */
  if(rpg.toniUse==null)rpg.toniUse=0;                  /* state+0x388 */
  if(rpg.noSee==null)rpg.noSee=0;                      /* state 0x4883ec bit2 */
  if(rpg.certLevel==null)rpg.certLevel=0;              /* +0x364 考照資格 */
  if(rpg.licenseMask==null)rpg.licenseMask=0;          /* +0x368 已取得執照位元 */
  if(rpg.examCount==null)rpg.examCount=0;              /* +0x36c 及格次數（進場-13比此） */
  if(rpg.examLevel==null)rpg.examLevel=0;              /* +0x370 目前考試項目 */
  if(rpg.prevCategory==null)rpg.prevCategory=rpg.category||0;
  if(rpg.trainedMask==null)rpg.trainedMask=0;          /* +0x384 已修鍊位元 */
  if(!rpg.growth)rpg.growth=Array.from({length:17},()=>[0,0,0,0,0]);
  /* game19 B：舊/損壞存檔陣列長度正規化，避免 undefined 格位被當物品、NaN 成長污染屬性 */
  if(!Array.isArray(rpg.toniBag)||rpg.toniBag.length!==15)rpg.toniBag=Array.from({length:15},(_,i)=>(rpg.toniBag&&rpg.toniBag[i])||0);
  if(!Array.isArray(rpg.toniCnt)||rpg.toniCnt.length!==15)rpg.toniCnt=Array.from({length:15},(_,i)=>(rpg.toniCnt&&rpg.toniCnt[i])||0);
  if(!Array.isArray(rpg.xtoolBag)||rpg.xtoolBag.length!==10)rpg.xtoolBag=Array.from({length:10},(_,i)=>(rpg.xtoolBag&&rpg.xtoolBag[i])||0);
  rpg.trainBag=rpg.xtoolBag;
  if(!Array.isArray(rpg.growth)||rpg.growth.length!==17||rpg.growth.some(a=>!Array.isArray(a)||a.length<5))
    rpg.growth=Array.from({length:17},(_,i)=>Array.isArray(rpg.growth&&rpg.growth[i])?rpg.growth[i].slice(0,5).concat([0,0,0,0,0]).slice(0,5):[0,0,0,0,0]);
  if(!rpg.housesClosedDays||typeof rpg.housesClosedDays!=='object')rpg.housesClosedDays={};
  if(!rpg.flags||typeof rpg.flags!=='object')rpg.flags={};
  if(!rpg.items||typeof rpg.items!=='object')rpg.items={};
  /* 每賭局 [贏額,輸額,贏次,輸次,平次] state+0x54/98/dc/120/164 */
  if(!rpg.housesClosedDays)rpg.housesClosedDays={};   /* 0x48836c 關閉天數 */
  recomputeSceneVal();
  if(!rpg.stock)regenStock();
}
function regenStock(){ /* 0x4655d0 商店＋0x463c90 酒吧（原版行為照錄） */
  const shop=Array.from({length:25},()=>rand(183)+1);shop[4]=0;
  const rare=[];
  for(let i=0;i<5;i++){
    const id=rand(150)+1,t=R4.xtool[1000+id];
    if(id<=50&&t&&t.price>0&&!(t.cat&0x20)&&!rare.includes(1000+id))rare.push(1000+id);
    else rare.push(0);
  }
  const toni=Array.from({length:25},()=>rand(4)+1);    /* 僅 DHA 四級（原版） */
  const wine=Array.from({length:5},()=>rand(6)+1001);  /* 含無效1005/1006（原版） */
  /* 0x463c90：minWine（0x490050）取5格價格最小值，空記錄1005/1006價0
     計入（抽到即最低消費0，原版行為照錄）；改前濾掉0只取有效酒最低價 */
  const prices=wine.map(id=>(R4.wine[id]||{}).price||0);
  rpg.stock={shop,rare:rare.filter(Boolean).concat(Array(5).fill(0)).slice(0,5),
    discount:rand(3)+6,toni,wine,minWine:Math.min(...prices)};
}

/* ---------- 日期推進（0x42f870：換日重抽庫存、房屋關閉計數+1） ---------- */
function isLeap4(y){return y%4===0&&(y%100!==0||y%400===0);} /* game18 B2 0x42f870用CRT日期換算（Gregorian）；改前只%4，2100誤閏 */
function advanceDate(days){
  rpg4Defaults();
  for(let i=0;i<(days||1);i++){
    const dim=[31,(isLeap4(rpg.date.y)?29:28),31,30,31,30,31,31,30,31,30,31][rpg.date.m-1];
    rpg.date.d++;
    if(rpg.date.d>dim){rpg.date.d=1;rpg.date.m++;
      if(rpg.date.m>12){rpg.date.m=1;rpg.date.y++;}}
    regenStock();
    /* game18 B2 0x42f870：0x48836c全32格非零者+1，不看關閉清單；
       改前只遞增housesClosed內id（type21清天數後殘留/擁有未關閉者漏計） */
    Object.keys(rpg.housesClosedDays).forEach(id=>{
      if(rpg.housesClosedDays[id])rpg.housesClosedDays[id]++;});
  }
}
/* ---------- 屬性成長/回復（0x42f730/0x42f540/0x42f5e0 靜態還原） ---------- */
const GROWTH_W=[[2,0,1,2,0],[1,0,2,2,0],[0,0,3,1,1],[0,5,0,0,0],[0,4,0,0,1],
 [0,3,0,0,2],[0,2,1,0,2],[2,0,2,1,0],[1,0,0,1,3],[1,0,1,3,0],[1,0,2,0,2],
 [2,0,1,2,0],[3,0,1,1,0],[0,3,0,0,2],[0,0,0,0,0],[2,0,1,2,0],[1,1,1,1,1]];
/* gbdata 賭局紀錄 f20/f24/f28/f32/f36 權重 */
function recomputeSceneVal(){ /* state+0x18 = 前五屬性平均/100 */
  const avg=Math.trunc(rpg.attrib.slice(0,5).reduce((a,b)=>a+b,0)/5);
  rpg.sceneVal=Math.trunc(avg/100);return avg;} /* game19 B：原版 idiv 向零截斷，負屬性時 floor 多扣一級 */
function growthAttrib(){ /* 0x42f730 */
  if(rpg.cur[5]<=0||rpg.attrib[5]<=0)return;
  const denom=Math.pow(rpg.attrib[5]*0.001,3);if(!denom)return;
  const gain=[0,0,0,0,0];
  for(let g=0;g<17;g++){const c=(rpg.growth||[])[g]||[0,0];
    /* game18 B2 0x42f7d3：輸額項常數0x476020=-10.0，edi=trunc(輸額*0.0002/denom*-10)，
       diff=贏額項-edi=贏額項+輸額項（輸錢亦成長、權重1/5）；改前誤讀sub為相減 */
    const diff=Math.trunc(c[0]*0.001/denom*10)-Math.trunc(c[1]*0.0002/denom*-10);
    for(let i=0;i<5;i++)gain[i]+=Math.trunc(diff*GROWTH_W[g][i]/5);}
  for(let i=0;i<5;i++){const gi=Math.min(500,gain[i]); /* 0x42f730僅上限500/9990，無下限夾擠 */
    rpg.attrib[i]=Math.min(9990,rpg.attrib[i]+gi);}
}
function recoverAttrib(amount){ /* 0x42f5e0：體力上限=平均、cur+=amount 封頂 */
  const avg=recomputeSceneVal();rpg.attrib[5]=avg;
  if(amount)for(let i=0;i<6;i++)rpg.cur[i]=Math.min(rpg.attrib[i],rpg.cur[i]+amount); /* game19 B：原版 amount=0 跳過回復/截頂，訓練逐日 recover(0) 不得壓回 cur */
  rpg.growth=Array.from({length:17},()=>[0,0,0,0,0]);rpg.toniUse=0;}
function fullRestore(){ /* 0x42f540 */
  const avg=recomputeSceneVal();rpg.attrib[5]=avg;
  rpg.cur=rpg.attrib.slice();
  rpg.growth=Array.from({length:17},()=>[0,0,0,0,0]);rpg.toniUse=0;}
/* 結算追蹤（0x448150）：計數＋體力消耗＋事件比賽計分 */

/* CHAT 結算觸發（CHATxx.ENC 標題即觸發條件，0x4487b0 section；句庫原版文字。
   說話者變體原版=人物紀錄值-1，JS 對手為通用名單，以座位%6 推定明標。
   延遲80ms待結算畫面重繪後顯示，泡泡不擋操作。擲雙骰13已於 game.js 接線不重複。 */
function chatSettle(game,net){
  if(!settings.tableTalk||game===13)return;
  let sec=null,who=1;
  try{
    if(game===0&&typeof red0!=='undefined'&&red0&&red0.scores){
      const i=red0.scores.findIndex(v=>v>80);const j=red0.scores.findIndex(v=>v>60);
      const k=red0.scores.findIndex(v=>v<35);
      if(i>=0){sec=5;who=i;}else if(j>=0){sec=4;who=j;}else if(k>=0){sec=6;who=k;}
    }else if((game===1&&typeof genban!=='undefined'&&genban)||
             (game===11&&typeof show11!=='undefined'&&show11)){
      const st=game===1?genban:show11,base=st.base||st.minBet||0;
      if(st.winner!=null&&base>0&&Math.abs(net)>30*base){sec=4;who=st.winner;}
      else if(st.winner!=null&&base>0&&Math.abs(net)>20*base){sec=3;who=st.winner;}
    }else if(game===2&&typeof yabao!=='undefined'&&yabao&&yabao.dice){
      const d=yabao.dice,triple=d[0]===d[1]&&d[1]===d[2];
      if(triple&&net>0)sec=1;else if(triple)sec=2;else if(net>0)sec=0;
    }else if((game===6&&typeof tuitong!=='undefined'&&tuitong)||
             (game===10&&typeof tianjiu!=='undefined'&&tianjiu)){
      const st=game===6?tuitong:tianjiu;
      if(st.results){
        const others=st.results.filter((v,i)=>i!==st.dealer);
        if(others.every(v=>v<0)){sec=0;who=st.dealer;}
        else if(others.every(v=>v>0)){sec=1;who=st.dealer;}
        else if(game===6&&st.duns&&st.duns[0]&&typeof ttEval==='function'){
          const back=ttEval(st.duns[0][1]);
          if(st.results[0]<0&&back.pair)sec=2;
          else if(st.results[0]>0&&!back.pair&&back.score<=7.5)sec=3;
        }
      }
    }else if(game===7&&typeof luosong!=='undefined'&&luosong&&luosong.scores){
      const i=luosong.scores.findIndex(v=>v>12),j=luosong.scores.findIndex(v=>v>7);
      const k=luosong.scores.findIndex(v=>v<-12);
      if(i>=0){sec=1;who=i;}else if(j>=0){sec=0;who=j;}else if(k>=0){sec=2;who=k;}
    }else if(game===8&&typeof roul!=='undefined'&&roul){
      if(roul.result===0||roul.result===37)sec=2;
      else if(net>0&&(roul.bets||[]).some(b=>b.amt>0&&net>=b.amt*35))sec=0;
      else if(net<0)sec=1;
    }else if(game===9&&typeof bj!=='undefined'&&bj&&bj.dealer){
      const dv=bjVal(bj.dealer.cards),dt=bjType(bj.dealer.cards);
      const h=bj.seats[2].hands[0],v=bjVal(h.cards);
      if(dt)sec=3;
      else if(h.cards.length>=6&&v<=21)sec=4;
      else if(v>21)sec=2;
      else if(dv>21)sec=5;
      else if((bj.mode==='rpg'?rpg.cash:leisure.cash)<=0)sec=6;
    }else if(game===12&&typeof soli!=='undefined'&&soli){
      if(soli.scores&&soli.scores.some(v=>v>=50)){sec=4;
        who=soli.scores.findIndex(v=>v>=50);}
      else if(soli.winner!=null&&soli.covered&&
        soli.covered[soli.winner].length===0){sec=3;who=soli.winner;}
      else if(soli.winner!=null){sec=2;who=soli.winner;}
    }else if(game===15&&typeof big2!=='undefined'&&big2&&big2.hands){
      const rest=big2.hands.reduce((a,h,i)=>a+(i===0?0:h.length),0);
      if(net>0&&rest>25)sec=4;else if(net>0&&rest>15)sec=3;
    }
  }catch(e){sec=null;}
  if(sec==null)return;
  /* game19 D：泡泡延至結算音效/語音後700ms（改前80ms，bubble音效
     單通道切掉剛播的win/lose/語音；時機適配推定，未查原版CHAT
     0x4487b0是否呼叫bubble索引9）。畫面守衛：快速離桌/讀檔/換
     畫面後泡泡不出現在新畫面（同賭局重繪screenName不變不誤清） */
  const scr=screenName;
  setTimeout(()=>{if(screenName===scr&&window.chatBubble)
    chatBubble(game,sec,who%6,120+(who%4)*110,60);},700);
}
window.rpgSettle=function(game,net,mode){
  chatSettle(game,net);
  if(window.couponSettle)couponSettle(game,net,mode); /* 賭倍卷結算面板（C區） */
  if(!mode||!String(mode).startsWith('rpg')||mode==='rpg-exam')return;
  rpg4Defaults();
  const c=rpg.growth[game];if(c){if(net>0){c[0]+=net;c[2]++;}
    else if(net<0){c[1]+=-net;c[3]++;}else c[4]++;}
  /* game18 B2 0x448345：cur5>=0才扣sceneVal；扣後<=3*sceneVal且扣前>3*sceneVal
     才警告STR1023（改前<=0才警告且once旗，太晚） */
  const prevCur5=rpg.cur[5];
  if(rpg.cur[5]>=0)rpg.cur[5]-=(rpg.sceneVal||0);
  if(prevCur5>3*(rpg.sceneVal||0)&&rpg.cur[5]<=3*(rpg.sceneVal||0)){
    /* game19 D：畫面守衛——改前raw setTimeout跨畫面觸發，快速離桌/
       讀檔後警告框出現在新畫面 */
    const scr=screenName;
    setTimeout(()=>{if(screenName===scr)msgBox(STR(1023));},600);}
  const m=window._evMatch;
  if(m&&m.game===game){m.rounds++;m.net+=net;
    if(net>0){m.wins++;m.winAmt+=net;}else if(net<0){m.losses++;m.lossAmt+=-net;}
    else m.draws++;}
};

/* ---------- 場所室內（原圖 HOUSE＋B4 矩形熱區） ---------- */
function placeBase(id){
  window._enteringGame=false;rpg4Defaults();rpg.place=id;
  clearScreen('place'+id);
  const house='house'+String(id).padStart(2,'0');
  if(id!==15&&A(house))img(house,0,0,640,400); /* house15原版缺檔，勿用複製圖 */
  else img(townSceneName(rpg.category),0,0,640,400);
  drawRpgHud();sceneMusic(1);
}
function rectHot(p,idx,label,fn,snd,opt){
  const r=p.rects[idx];if(!r||!r[2]||!r[3])return;
  hot(r[0],r[1],r[2],r[3],label,fn,Object.assign(
    {tip:label,hover:on=>{if(on&&snd)sfx(snd);}},opt||{}));
}
function canEnterPlace(p){ /* 覆寫game.js版（0x42a0b0）：場所22現金1億門檻
   原版只擋賭局圖示/清單選定（0x428d04/0x428dfe字串2033），不擋進場所
   本身（考試/修鍊可進）；改前進不了賭神之塔。賭局端enterPlaceGame4已擋 */
  if(p.threshold>=0){if(p.type===1)return{ok:true};
    return rpg.cash>=p.threshold?{ok:true}:{ok:false,msg:STR(1014)};}
  const need=-p.threshold;
  const have=need<10?(rpg.certLevel||0):(rpg.examCount||0);
  const needLv=need<10?need:need-10;
  if(have<needLv)return{ok:false,msg:STR(1010)};
  return{ok:true};
}
function showPlace(id){
  const p=place4(id);if(!p)return showTown();
  /* game18 B2 0x427e13自城鎮進入關閉場所：擁有者0x42a910收租
     (天數-1)*fee、天數歸1（天數=1顯「對不起，您今天已經收過錢了！」
     0x4796a0，否則「謝謝光臨！」0x479694+0x41f710得到金額），不進場所；
     非擁有顯STR1067不進。改前關閉場所照常進入、無收租。
     場所內刷新（rpg.place===id）不觸發 */
  rpg4Defaults();
  if(rpg.place!==id&&(rpg.housesClosed||[]).includes(id)){
    if((rpg.housesOwned||[]).includes(id)){
      const days=rpg.housesClosedDays[id]||0;
      if(days===1)return msgBox('對不起，您今天已經收過錢了！',()=>showTown());
      const amt=(days-1)*(p.fee||0);rpg.housesClosedDays[id]=1;
      return msgBox('謝謝光臨！',()=>{addCash4(amt);
        msgBox((amt>0?'得到 '+fmt(amt)+' 元':'付出 '+fmt(-amt)+' 元'),
          ()=>showTown());});
    }
    return msgBox(STR(1067),()=>showTown());
  }
  placeBase(id);
  if(p.type===6)return secretPlace(p); /* 畢拾居15/天九閣23 0x4291d0 */
  if(p.type===1)return hotelPlace(p);
  if(p.type===2)return shopPlace(p);
  if(p.type===3)return barPlace(p);
  return casinoPlace(p); /* type0/5/6 */
}
function casinoPlace(p){ /* 0x428840 */
  const hasRect=p.rects&&p.rects.some(r=>r&&r[2]&&r[3]);
  if(!hasRect){ /* B4矩形全零場所：補基本操作避免卡死（適配明標） */
    const visBtn=(x,label,fn,opt)=>{rect(x,330,120,40,'rgba(0,0,0,.55)');
      txt(x,340,label,{size:16,w:120,align:'center',color:COL_YEL});
      hot(x,330,120,40,label,fn,opt);};
    if(p.type===5){
      visBtn(16,'鑑定考試',()=>examPlace(p));
      visBtn(146,'修鍊',()=>trainPlace(p));
    }
    (p.hiddenGames||[]).forEach((g,i)=>visBtn(276+i*120,
      (D.games&&D.games[g])||('賭局'+g),
      ()=>enterPlaceGame4(p,g,p.games.length+i),{touchOrder:10+i}));
    visBtn(500,'離開',leavePlace);
    hot(6,405,50,70,'系統',showSysMenu,{touchOrder:60,touchLabel:'系統選單'});
    buildTouch();return;
  }
  /* 賭局圖示底列（0x4288bc：建立鈕 arg4=x=70+i*54、arg5=y=405、
     w54 h68；繪製 0x428ad3 srcY=id*136、空位 srcY=2312 補至7格，
     空位 x 亦逐格+54）。改前 x/y 顛倒成右側直列壓住場景與 HUD、
     步距54<高68 使圖示下文字被下一格切掉（使用者截圖）。 */
  for(let i=0;i<7;i++){
    const g=p.games[i],x=70+i*54;
    if(g!=null){
      sprite('gbicons',x,405,54,68,g*136,2448); /* 直條54x2448，每格136 */
      const gname=(D.games&&D.games[g]&&(D.games[g].name||D.games[g]))||('賭局'+g);
      hot(x,405,54,68,gname,
        ()=>enterPlaceGame4(p,g,i),
        {hover:on=>{if(on)gameInfo4(p,g,i,x);else hideGameInfo4();},
         onRight:()=>gameInfo4(p,g,i,x),
         touchOrder:i,touchRightLabel:gname+'・說明'});
    }else sprite('gbicons',x,405,54,68,2312,2448);
  }
  rectHot(p,1,'離開',leavePlace,'menu');            /* 0x526=RectB */
  rectHot(p,0,'賭局清單',e=>gameList4(p,e),'menu',{touchOrder:60}); /* 0x527=RectA */
  if(p.type===5){
    rectHot(p,2,'修鍊',()=>trainPlace(p),'menu',{touchOrder:62});    /* game19 B：0x428840 訓練0x52b=RectC(index2) */
    rectHot(p,3,'鑑定考試',()=>examPlace(p),'menu',{touchOrder:61}); /* game19 B：考試0x52a=RectD(index3)，舊版互換 */
  }else{
    rectHot(p,2,'系統',showSysMenu,'menu',{touchOrder:61,touchLabel:'系統選單'});          /* 0x528=RectC→0x42a1f0推定 */
    if(p.id===0)rectHot(p,3,'撿錢',()=>{               /* 0x52c：現金<1000給1000 */
      if(rpg.cash<1000){rpg.cash+=1000;msgBox(STR(1061),()=>showPlace(p.id));}
      else showPlace(p.id);},'menu');
    if(p.id===3)rectHot(p,3,'撿賭倍券',()=>{           /* 0x4290ff：僅券=0 */
      if(!(rpg.coupons>0)){rpg.coupons=1;
        msgBox(STR(1062),()=>showPlace(p.id));}
      else showPlace(p.id);},'menu');
  }
  buildTouch();
}
function hideGameInfo4(){document.querySelectorAll('.ginfo').forEach(e=>e.remove());}
function gameInfo4(p,g,i,iconX){ /* 0x42a4d0 資訊窗：寬150、高80
   （min=max 時60、場所22賭局17時100），三列文字控制 (10,10/30/50,
   130x20)；字串 0x479658最大注:/479664最小注:/479670每 台 :/
   47967c基 底 :/479688基本數:。改前底部一列黃字壓場景且不消失。 */
  hideGameInfo4();
  if(i==null)i=p.games.indexOf(g);
  const name=(D.games&&D.games[g]&&(D.games[g].name||D.games[g]))||('賭局'+g);
  const mn=p.minBet[i],mx=p.maxBet[i];
  let lines=[name];
  if(p.id===22&&rpg.cash<100000000)lines=[STR(2033)];
  else if(mn!=null&&mx!=null){
    if(mn===mx)lines.push('基本數: '+fmt(mn));
    else if(mn>mx)lines.push('基 底 : '+fmt(mn),'每 台 : '+fmt(mx));
    else lines.push('最小注: '+fmt(mn),'最大注: '+fmt(mx));
  }
  const w=150,h=lines.length>2?80:60;
  const x=Math.max(4,Math.min((iconX!=null?iconX:70)-48,640-w-4));
  const y=405-h-6; /* 圖示上方（原版隨游標，位置適配明標） */
  const box=rect(x,y,w,h,'rgba(0,0,0,.78)');box.classList.add('ginfo');
  box.style.border='1px solid #8a6d2f';box.style.pointerEvents='none';
  lines.forEach((s,k)=>{const t=txt(x+10,y+10+k*20,s,
    {size:15,w:130,color:k?COL_YEL:COL_NAME,nowrap:true});
    t.classList.add('ginfo');});
}
function gameList4(p,e){ /* 0x429e30 清單寬120；場所22現金<1億原版清單照開，
   選定賭局時才擋（0x428dfe，enterPlaceGame4已擋；改前清單打不開） */
  /* 隱藏賭局 hiddenGames：現金達門檻後清單併列（入口條件推定明標，金額沿場所表外推定） */
  const allGames=p.games.concat((p.hiddenGames||[]).filter(g=>!p.games.includes(g)));
  const names=allGames.map(g=>(D.games&&D.games[g]&&(D.games[g].name||D.games[g]))||('賭局'+g));
  const cp=e&&window.canvasPoint?canvasPoint(e):null;
  listBox('',names,cp?cp.x:200,cp?cp.y:120,120,i=>enterPlaceGame4(p,allGames[i],i),
    ()=>showPlace(p.id));
}
function enterPlaceGame4(p,g,i){
  if(window._enteringGame)return;window._enteringGame=true; /* game19 B：連點/觸控+滑鼠不得重複啟動同一局疊畫面 */
  if(i!=null&&i>=p.games.length)i=null; /* 隱藏賭局無場所注額表，不借用其他賭局金額 */
  if(p.id===22&&rpg.cash<100000000)return msgBox(STR(2033),()=>showPlace(p.id));
  if(g===2||g===8||g===12){ /* 押寶/輪盤/接龍（整合修正：原id7羅宋/14挑一張）：休閒錢包與 RPG 現金同步（追加適配） */
    leisure.cash=rpg.cash;leisure.name=rpg.name;
    const back=()=>{rpg.cash=leisure.cash;window._rpgExit=null;showPlace(p.id);};
    const amt={minBet:p.minBet&&p.minBet[i],maxBet:p.maxBet&&p.maxBet[i],back};
    if(g===2){window._rpgExit={label:'回場所',fn:back};startYabao('rpg-place',amt);}
    else if(g===8)startRoulette('rpg-place',amt);
    else startSoli('rpg-place',{base:p.minBet&&p.minBet[i],back});
    buildTouch();return;
  }
  enterPlaceGame(p,g,i);
}
const EXAM=[ /* 0x428ec0/0x429ef0 表（基址+1150*4）：名稱/賭局/起始萬/目標萬 */
  {name:'押寶王',game:2,start:300,target:1500},
  {name:'滿貫王',game:5,start:100,target:300},
  {name:'輪盤王',game:8,start:500,target:3000},
  {name:'傑克王',game:9,start:400,target:2000},
  {name:'天九王',game:10,start:200,target:800}];
const EXAM_BONUS=[ /* 0x42a710 及格屬性獎勵表0x479298（每項前五屬性） */
  [0,0,40,80,30],[0,60,0,0,40],[50,0,0,50,50],[70,40,0,40,0],[20,0,40,0,40]];
function examPlace(p){ /* 0x428ec0：+0x364<1字串1012；清單5項寬200、標題1013 */
  if((rpg.certLevel||0)<1)return msgBox(STR(1012),()=>showPlace(p.id));
  txt(200,90,STR(1013),{size:20,w:240,color:COL_YEL});listBox('', /* game19 B：0x428ec0 STR1013 為清單窗標題，非先跳訊息框 */
    EXAM.map(e=>STR(2024).replace('%s',e.name).replace('%d',e.target)), /* 原版字串2024 */
    200,120,200,i=>{
    const e=EXAM[i];
    /* game18 B2 0x428ec0無已取得執照檢查，可重考；0x42a710及格獎勵照給，
       examCount僅首次+1（改前靜默擋重考） */
    if(rpg.cash<e.start*10000)return msgBox(STR(1014),()=>showPlace(p.id));
    rpg.examLevel=i+1; /* +0x370 */
    msgBox(STR(2024).replace('%s',e.name).replace('%d',e.target)+'\n'+
      STR(2016).replace('%d',e.target),()=>{
      /* 原版以獨立考試資金池（state+0x1c）進行；HTML以現金池近似並揭露：
         進場先扣起始額、離桌結算，達目標發執照（0x42a710） */
      rpg.cash-=e.start*10000; /* 起始額移入考試資金池，離桌返還餘額（推定） */
      leisure.cash=e.start*10000;leisure.name=rpg.name;
      let backDone=false;
      const back=()=>{if(backDone)return;backDone=true;
        window._rpgExit=null;
        rpg.cash=Math.min(2000000000,rpg.cash+Math.max(0,leisure.cash));
        if(leisure.cash>=e.target*10000){
          if(!((rpg.licenseMask>>i)&1))rpg.examCount=(rpg.examCount||0)+1;
          rpg.licenseMask|=(1<<i);rpg.examLevel=0;
          /* 0x42a710：及格屬性獎勵 gain=(rand(esi/5)+(esi-esi/4))*10，
             attrib上限9990（改前完全缺此獎勵） */
          EXAM_BONUS[i].forEach((esi,k)=>{
            const gain=(rand(Math.trunc(esi/5))+(esi-Math.trunc(esi/4)))*10;
            rpg.attrib[k]=Math.min(9990,rpg.attrib[k]+gain);});
          recomputeSceneVal();
          msgBox(STR(1015).replace('%s',e.name),()=>showPlace(p.id));
        }else{rpg.examLevel=0;showPlace(p.id);}};
      window._rpgExit={label:'結束考試',fn:back};
      if(e.game===2)startYabao('rpg-exam',{minBet:1000,maxBet:100000});
      else if(e.game===8)startRoulette('rpg-exam',{minBet:1000,maxBet:100000});
      else if(e.game===9)startBj('leisure',{minBet:1000,maxBet:100000,back});
      else if(e.game===5)startDice2p(5,'leisure',
        {minBet:1000,maxBet:100000,back}); /* 滿貫王考試 game13 A區 */
      else if(e.game===10)startTianjiu('leisure',
        {minBet:1000,maxBet:100000,back}); /* 天九王考試 game14 A區 */
      else{window._rpgExit=null;rpg.examLevel=0;rpg.cash+=e.start*10000;
        return showPlace(p.id);} /* 未實作不加原版沒有的文字，清單揭露 */
      buildTouch();
    });
  },()=>showPlace(p.id));
}
function canTrain(id){ /* 0x4662d0：1可修/0資格不足/-1已修鍊 */
  const t=R4.xtool[id];if(!id||!t||t.price<=0||!(t.cat&0x10))return 0;
  if(t.sub>(rpg.certLevel||0))return 0;
  const bit=5*(t.sub-1)+(t.cat&0x0f);
  const key=bit<0?30+(t.cat&0x0f)-3:bit; /* level0 特殊寶典位元（x86 移位遮罩） */
  return (((rpg.trainedMask||0)>>>key)&1)?-1:1; /* key可達31（換月寶典），須無號移位 */
}
function trainPlace(p){ /* game18 B2 0x428e4c進場檢查canTrain>0有無；修鍊窗0x4652f0
   mode4十格全顯示，點擊已修鍊者走1065原價回收（0x465a7d）。改前清單去重且
   只列>0，已修鍊/重複本回收路徑不可達 */
  rpg4Defaults();
  if(!rpg.trainBag.some(id=>id&&canTrain(id)>0))
    return msgBox(STR(1011),()=>showPlace(p.id));
  const ids=rpg.trainBag.filter(id=>id&&canTrain(id)!==0);
  txt(200,90,STR(1029),{size:20,w:240,color:COL_YEL});listBox('',ids.map(id=>itemName4(id)),200,120,200,
    i=>trainItem4(ids[i],p),()=>showPlace(p.id)); /* game19 B：0x4652f0 STR1029 為清單窗標題 */
}
function trainItem4(id,p){ /* 0x465a7d 點擊分派＋0x466340 修鍊公式 */
  const t=R4.xtool[id],slot=rpg.trainBag.indexOf(id);
  if(!t||!(t.cat&0x10))return msgBox(STR(1040),()=>showPlace(p.id));
  const can=canTrain(id);
  if(can===0)return msgBox(STR(1060),()=>showPlace(p.id));
  if(can===-1){rpg.cash=Math.min(2000000000,rpg.cash+t.price);
    if(slot>=0)rpg.trainBag[slot]=0;
    return msgBox(STR(1065),()=>showPlace(p.id));}
  if(rpg.cash<t.price)return msgBox(STR(1014),()=>showPlace(p.id));
  const idx=t.cat&0x0f,bit=5*(t.sub-1)+idx;
  const key=bit<0?30+idx-3:bit;
  rpg.trainedMask=((rpg.trainedMask||0)|(1<<key))>>>0;
  rpg.cash-=t.price;if(slot>=0)rpg.trainBag[slot]=0;
  msgBox(STR(1032),()=>{ /* 修鍊開始：成長→全回復→屬性增益→3天 */
    growthAttrib();fullRestore();
    let gain=(80+rand(40))*10;
    for(let k=t.sub;k<(rpg.certLevel||0);k++)gain=(gain-t.sub)>>1;
    if(idx>=0&&idx<5)rpg.attrib[idx]=Math.min(9990,rpg.attrib[idx]+gain);
    for(let d=0;d<3;d++){recoverAttrib(0);advanceDate(1);}
    recomputeSceneVal();
    msgBox(STR(1033),()=>showPlace(p.id));
  });
}

/* ---------- 旅館（0x42f010：526離開/527休息/528詢價/529包宿） ---------- */
function hotelPlace(p){
  rectHot(p,1,'離開',leavePlace,'menu');       /* 0x526=RectB */
  rectHot(p,0,'休息',()=>restAtHotel(p,10,1),'menu',{touchRole:'primary'}); /* 0x527=RectA */
  rectHot(p,2,'詢價',()=>msgBox(                 /* 0x528=RectC 字串2003 */
    STR(2003).replace('%ld',fmt(p.threshold)).replace('%d',p.recover),
    ()=>showPlace(p.id)),'menu');
  rectHot(p,3,'包宿',()=>{                        /* 0x529=RectD */
    const opts=[['半個月',15],['兩個月',60],['半年',180]];
    msgBox(STR(1016),()=>listBox('',opts.map(o=>o[0]),200,120,160,i=>{
      const disc=9-(i+1)-rand(3);                 /* 折數 9-選項-rand(3) */
      msgBox(STR(2004).replace('%s',opts[i][0]).replace('%d',disc),
        ()=>restAtHotel(p,disc,opts[i][1])); /* 0x42f378 訊息框，無取消 */
    },()=>showPlace(p.id)));
  },'menu');
  buildTouch();
}
function restAtHotel(p,discount,days){ /* 0x42f010/0x42f910 場景序列還原
   改前：進場先預檢現金擋下（跳過首晚arg=-1事件）、包宿中途現金不足
   仍走晨檢、單晚1018在事件檢查前顯示。原版逐晚arg=-1後才於0x42f910
   查現金，不足顯1017並結束（不做當晚arg=1/晨檢）；1018僅單晚且
   現金足夠、休息當下顯示 */
  if(window._resting)return;window._resting=true;const restDone=()=>{window._resting=false;}; /* game19 B：連點不得跑兩條逐夜迴圈重複扣款/跳日 */
  discount=discount||10;days=days||1;
  const cost=Math.floor(p.threshold*discount/10);
  let done=0;
  const hotel={cat:2,val:p.id},rest={cat:3,val:99};
  const doRest=()=>{ /* 0x42f910：成長→扣費→回復 recover*10→換日 */
    growthAttrib();rpg.cash-=cost;done++;
    recoverAttrib(p.recover*10);advanceDate(1);};
  const noCash=()=>{restDone();rpg._evScene=null;
    msgBox(STR(1017),()=>showPlace(p.id));};
  /* game18 B2 0x42f010：任一arg事件觸發即return1中斷（單晚不休息、
     包宿剩餘夜取消）；改前事件結束後續行休息/包宿。事件以onEnd=null
     觸發，結束回旅館場所 */
  const morning=next=>{ /* 回旅館場景 arg=-1 後 arg=1（閘門 prev=3:99） */
    rpg._evPrev=rest;rpg._evScene=hotel;
    if(tryEventChain(-1)){restDone();return;}
    rpg._evPrev=rest;rpg._evScene=hotel;
    if(tryEventChain(1)){restDone();return;}next();};
  const night=()=>{
    if(done>=days){restDone();rpg._evScene=null;return showPlace(p.id);}
    rpg._evPrev=hotel;rpg._evScene=rest;
    const afterRestCheck=()=>morning(night);
    if(days===1){ /* 單晚：arg=-1→arg=1（休息場景）→查現金/1018→休息→晨檢 */
      if(tryEventChain(-1)){restDone();return;}
      rpg._evPrev=hotel;rpg._evScene=rest;
      if(tryEventChain(1)){restDone();return;}
      if(rpg.cash<cost)return noCash();
      msgBox(STR(1018),()=>{doRest();afterRestCheck();});
    }else{ /* 包宿：arg=-1→查現金→休息→arg=1（休息場景）→晨檢，逐晚 */
      if(tryEventChain(-1)){restDone();return;}
      if(rpg.cash<cost)return noCash();
      doRest();rpg._evPrev=hotel;rpg._evScene=rest;
      if(tryEventChain(1)){restDone();return;}afterRestCheck();
    }};
  night();
}

/* ---------- 藥品/酒格（0x463ad0 繪製、0x463d20 點擊、0x464020 說明） ---------- */
function gridCells(mode){ /* mode0玩家藥欄15/mode1買藥25/mode2買酒5 */
  rpg4Defaults();
  const conf=[{ox:95,n:15,step:42},{ox:253,n:25,step:30},{ox:234,n:5,step:30}][mode];
  const ids=mode===0?rpg.toniBag:mode===1?rpg.stock.toni:rpg.stock.wine;
  const cells=[];let x=conf.ox+9,y=228;
  for(let i=0;i<conf.n;i++){
    cells.push({i,id:ids[i]||0,x,y});
    if(i%5!==4)y+=30;else{x+=conf.step;y=228;}
  }
  return cells;
}
function drawGrid(mode,onPick){
  gridCells(mode).forEach(c=>{
    if(c.id){
      if(mode===2){if(c.id>=1001&&c.id<=1004)
        sprite('wines1',c.x,c.y,24,24,(c.id-1001)*24,96);}
      /* 1005/1006原版無效id不繪圖（改前落入藥品圖集越界格） */
      else if(c.id>=1&&c.id<=30)sprite('tonics1',c.x,c.y,24,24,(c.id-1)*24,720);
      if(mode===0)txt(c.x+14,c.y+12,String(rpg.toniCnt[c.i]||0),{size:12,color:'#fff'});
    }
    const label=c.id?(mode===2?(R4.wine[c.id]||{}).name||'' /* 無效酒空名（原版） */
      :(R4.toni[c.id]||{}).name||('藥品'+c.id)):'空格';
    const price=c.id?((mode===2?R4.wine[c.id]:R4.toni[c.id])||{}).price:0;
    hot(c.x,c.y,24,24,label,()=>onPick(c),
      {hover:on=>{if(on&&c.id)gridInfo(mode,c);},
       noTouch:!c.id,touchRole:'normal',touchOrder:(mode===0?0:100)+c.i,
       touchLabel:c.id?(mode===0?'使用或賣出 '+label
         :'買 '+label+(price?' '+fmt(price):'')):undefined});
  });
}
function gridInfo(mode,c){ /* 0x464120 說明框120x60 名稱+價格（位置推定） */
  document.querySelectorAll('.ginfo').forEach(e=>e.remove());
  const t=mode===2?R4.wine[c.id]:R4.toni[c.id];
  if(!t)return;
  rect(c.x,c.y-62,120,60,'rgba(0,0,0,.7)').classList.add('ginfo');
  const a=txt(c.x+6,c.y-56,t.name,{size:15,w:110,color:COL_YEL});a.classList.add('ginfo');
  const b=txt(c.x+6,c.y-34,'價格: '+fmt(t.price),{size:15,w:110,color:'#fff'});
  b.classList.add('ginfo');
}
function addToni(id){ /* 0x464350 同id堆疊上限3，15格滿失敗 */
  rpg4Defaults();
  let i=rpg.toniBag.findIndex((v,k)=>v===id&&rpg.toniCnt[k]<3);
  if(i<0)i=rpg.toniBag.findIndex(v=>!v);
  if(i<0)return false;
  rpg.toniBag[i]=id;rpg.toniCnt[i]=(rpg.toniCnt[i]||0)+1;return true;
}
function useToni(slot){ /* game18 B2 0x464400：無已滿檢查，cur封頂但照常消耗且toniUse+1；
   改前已滿不消耗（自創防誤用） */
  const id=rpg.toniBag[slot],t=R4.toni[id];if(!t)return false;
  rpg.toniUse=(rpg.toniUse||0)+1;
  let amount=Math.trunc(t.effect/rpg.toniUse);
  let digits=0,cash10=Math.trunc(rpg.cash/10);
  while(cash10>0){digits++;cash10=Math.trunc(cash10/10);}
  if(digits>4)amount=Math.trunc(amount*4/digits); /* 0x464400 lea(%ebx,%ebx,4)後idiv，改前少乘4 */
  const idx=t.sub%6;
  const gain=t.cat!==0?Math.trunc(amount*rpg.attrib[idx]/100):amount*10;
  rpg.cur[idx]=Math.min(rpg.attrib[idx],rpg.cur[idx]+gain);
  rpg.toniCnt[slot]--;if(rpg.toniCnt[slot]<=0){rpg.toniBag[slot]=0;rpg.toniCnt[slot]=0;}
  return true;
}
function sellToni(slot){ /* mode0賣出原價 0x4415f0 */
  const id=rpg.toniBag[slot],t=R4.toni[id];if(!t)return;
  rpg.cash=Math.min(2000000000,rpg.cash+t.price);
  rpg.toniCnt[slot]--;if(rpg.toniCnt[slot]<=0){rpg.toniBag[slot]=0;rpg.toniCnt[slot]=0;}
  return t;
}

/* ---------- 酒吧（0x463400） ---------- */
function barPlace(p){
  rectHot(p,0,'離開',leavePlace,'menu');          /* 0x526=RectA */
  (p.hiddenGames||[]).forEach((g,i)=>{const lb=(D.games&&D.games[g])||('賭局'+g);
    rect(120+i*120,330,110,40,'rgba(0,0,0,.55)');
    txt(120+i*120,340,lb,{size:16,w:110,align:'center',color:COL_YEL});
    hot(120+i*120,330,110,40,lb,
    ()=>enterPlaceGame4(p,g,p.games.length+i),{touchOrder:10+i});});
  rectHot(p,1,'買藥品',()=>toniWindow(p),'menu'); /* 0x7d1=RectB */
  rectHot(p,2,'買酒',()=>wineWindow(p),'menu');   /* 0x7d2=RectC */
  rectHot(p,3,'特殊',()=>{ /* game18 B2 0x463629：藥品計數總和=0且現金<=5000，
     直接寫藥欄[0]=26、計數[0]=1（改前看id全空+addToni找格） */
    rpg4Defaults();
    if(rpg.toniCnt.reduce((a,b)=>a+(b||0),0)===0&&rpg.cash<=5000){
      rpg.toniBag[0]=26;rpg.toniCnt[0]=1;
      msgBox(STR(1063),()=>showPlace(p.id));
    }else showPlace(p.id);},'menu');
  buildTouch();
}
function toniWindow(p){ /* 0x463730：mode0+mode1 兩格，訊息1034 */
  placeBase(p.id);
  txt(95,180,STR(1034),{size:15,w:480,color:COL_YEL});
  drawGrid(0,c=>{ if(!c.id)return;
    listBox('',['使用','賣出'],c.x,c.y+26,90,i=>{
      if(i===0){if(!useToni(c.i))return toniWindow(p); /* 原版無此文字，不添加 */
        toniWindow(p);}
      else{const t=sellToni(c.i);
        msgBox(STR(2014).replace('%s',t.name).replace('%ld',fmt(t.price)),
          ()=>toniWindow(p));}
    },()=>toniWindow(p));});
  drawGrid(1,c=>{ if(!c.id)return;const t=R4.toni[c.id];
    if(!t)return;
    if(rpg.cash<t.price)return msgBox(STR(1030),()=>toniWindow(p));
    if(!addToni(c.id))return toniWindow(p); /* 0x463d20 mode1：addToni失敗直接return0無訊息，改前誤顯1030 */
    rpg.cash-=t.price;
    msgBox(STR(2012).replace('%s',t.name).replace('%ld',fmt(t.price)),
      ()=>toniWindow(p));});
  hot(435,220,110,158,'離開',()=>showPlace(p.id));
  buildTouch();
}
function wineWindow(p){ /* 0x4638f0：最低消費2015僅資訊訊息，不擋入場
   （改前現金<minWine直接擋下，原版無此檢查）；買酒1035/1036，效果0x464540 */
  rpg4Defaults();
  placeBase(p.id);
  txt(95,180,STR(2015).replace('%ld',fmt(rpg.stock.minWine)),
    {size:15,w:480,color:COL_YEL});
  drawGrid(2,c=>{ if(!c.id)return;
    /* 無效1005/1006空記錄：價0、空名，0x463d20 mode2照常確認2012+
       1035、0x464540空效果（改前誤顯1036拒絕） */
    const t=R4.wine[c.id]||{name:'',price:0,sub:0,effect:0};
    if(rpg.cash<t.price)return msgBox(STR(1036),()=>wineWindow(p));
    rpg.cash-=t.price;
    const wi=(t.sub||5)%6;
    rpg.cur[wi]=Math.min(rpg.attrib[wi],rpg.cur[wi]+t.effect*10);
    msgBox(STR(2012).replace('%s',t.name).replace('%ld',fmt(t.price))+'\n'+STR(1035),
      ()=>wineWindow(p));}); /* 買酒後留酒窗可續點（呈現適配） */
  hot(296,220,110,158,'離開',()=>showPlace(p.id));
  buildTouch();
}

/* ---------- 商店（0x464980 固定熱區） ---------- */
function shopPlace(p){
  hot(0,100,100,250,'離開',leavePlace);
  (p.hiddenGames||[]).forEach((g,i)=>{const lb=(D.games&&D.games[g])||('賭局'+g);
    rect(120+i*120,330,110,40,'rgba(0,0,0,.55)');
    txt(120+i*120,340,lb,{size:16,w:110,align:'center',color:COL_YEL});
    hot(120+i*120,330,110,40,lb,
    ()=>enterPlaceGame4(p,g,p.games.length+i),{touchOrder:10+i});});
  hot(280,250,150,90,'買賣道具',()=>shopWindow(p,'shop'),{touchRole:'primary'});
  hot(330,140,60,90,'稀有道具',()=>{
    if(rpg.stock.rare.every(v=>!v))msgBox(STR(1027),()=>showPlace(p.id));
    else shopWindow(p,'rare');});
  hot(580,100,50,230,'道具欄',()=>shopWindow(p,'bag'));
  buildTouch();
}
function shopCells(ids,ox){ /* 格版面沿藥品格推定（0x465470 未全讀） */
  const cells=[];let x=ox+9,y=228;
  ids.forEach((id,i)=>{cells.push({i,id:id||0,x,y});
    if(i%5!==4)y+=30;else{x+=30;y=228;}});
  return cells;
}
function drawShopGrid(ids,ox,kind,onPick){
  shopCells(ids,ox).forEach(c=>{
    if(c.id){
      const icon=(c.id>=1001?'xtool':'tool')+c.id;
      if(A(icon))img(icon,c.x,c.y,24,24);
    }
    hot(c.x,c.y,24,24,c.id?itemName4(c.id):'空格',()=>onPick(c),
      {hover:on=>{if(on&&c.id){
        document.querySelectorAll('.ginfo').forEach(e=>e.remove());
        const t=txt(c.x,c.y-24,itemName4(c.id)+' 價格: '+fmt(itemPrice4(c.id)),
          {size:15,w:220,color:COL_YEL});t.classList.add('ginfo');}},
       noTouch:!c.id,touchRole:'normal',touchOrder:(kind==='bag'?100:0)+c.i,
       touchLabel:c.id?((kind==='bag'?'賣出 ':'買入 ')+itemName4(c.id)+
         ' '+fmt(itemPrice4(c.id))):undefined});
  });
}
function bagFor(id){return id>=1001?rpg.xtoolBag:rpg.toolBag;}
function addTool(id){
  const bag=bagFor(id),i=bag.findIndex(v=>!v);
  if(i<0)return false;bag[i]=id;return true;
}
function shopWindow(p,kind){ /* game18 B2 0x464c10買賣窗三格mode0/1/2 x=[82,144,266]（表0x47d178）；
   0x464e30稀有窗僅mode3 x=234；0x464fb0道具欄窗mode0/1 x=[173,235]（表0x47d170）。
   改前缺mode1十五格、x偏移、稀有窗誤加秘笈欄可賣、道具欄窗誤作秘笈欄 */
  rpg4Defaults();placeBase(p.id);
  txt(95,180,kind==='shop'
    ?STR(2010).replace('%d',rpg.stock.discount):STR(1028),
    {size:15,w:500,color:COL_YEL});
  if(kind==='shop'){
    drawShopGrid(rpg.toolBag,82,'bag',c=>sellTool(p,c,kind,rpg.toolBag));
    drawShopGrid(rpg.storeBag,144,'bag',c=>sellTool(p,c,kind,rpg.storeBag));
    drawShopGrid(rpg.stock.shop,266,'shop',c=>buyTool(p,c,'shop'));
  }else if(kind==='rare'){
    drawShopGrid(rpg.stock.rare,234,'rare',c=>buyTool(p,c,'rare'));
  }else{ /* 道具欄窗：原版拖放移動/交換（0x465d81）；點擊移至另一欄首空格近似明標 */
    const move=(from,to)=>c=>{if(!c.id)return;
      const i=to.indexOf(0);if(i<0)return shopWindow(p,kind);
      to[i]=c.id;from[c.i]=0;shopWindow(p,kind);};
    drawShopGrid(rpg.toolBag,173,'bag',move(rpg.toolBag,rpg.storeBag));
    drawShopGrid(rpg.storeBag,235,'bag',move(rpg.storeBag,rpg.toolBag));
  }
  hot(448,220,110,158,'離開',()=>showPlace(p.id));
  buildTouch();
}
function buyTool(p,c,kind){ /* game18 B2 0x4656f0拖放：一般商店mode2拿起查現金1031、
   放下即成交2012無確認（改前誤加2011確認）；稀有mode3才確認2011、現金不足1030。
   欄滿放不下：原版持有物回原格無訊息（0x464da8），改前誤顯1031 */
  if(!c.id)return;
  if(rpg.stock&&(kind==='shop'||kind==='rare')&&rpg.stock[kind][c.i]!==c.id)return shopWindow(p,kind); /* game19 B：貨架已售出後舊 closure 不得再扣款給貨 */
  const price=itemPrice4(c.id);
  if(!(price>0))return shopWindow(p,kind); /* 價格0/缺資料不免費取得 */
  if(rpg.cash<price)return msgBox(STR(kind==='rare'?1030:1031),
    ()=>shopWindow(p,kind));
  const deal=()=>{
    if(kind==='rare'){ /* 0x465a52：先扣款清格再addXtool，秘笈欄滿物品遺失（原版照錄） */
      rpg.cash-=price;rpg.stock.rare[c.i]=0;addTool(c.id);
    }else{
      /* 放至道具欄/存放欄首空格（原版手動指定格，點擊近似明標） */
      const bag=rpg.toolBag.includes(0)?rpg.toolBag:
        (rpg.storeBag.includes(0)?rpg.storeBag:null);
      if(!bag)return shopWindow(p,kind); /* 欄滿靜默 */
      bag[bag.indexOf(0)]=c.id;rpg.cash-=price;rpg.stock.shop[c.i]=0;
    }
    msgBox(STR(2012).replace('%s',itemName4(c.id)).replace('%ld',fmt(price)),
      ()=>shopWindow(p,kind));};
  if(kind==='rare')confirmBox(STR(2011).replace('%s',itemName4(c.id))
    .replace('%ld',fmt(price)),deal,()=>shopWindow(p,kind));
  else deal();
}
function sellTool(p,c,kind,bag){ /* 賣出折數計價 price*折/10，訊息2014（0x465cdf） */
  if(!c.id)return;
  bag=bag||bagFor(c.id);
  const slot=(bag[c.i]===c.id?c.i:bag.indexOf(c.id));
  const price=Math.floor(itemPrice4(c.id)*rpg.stock.discount/10);
  if(slot<0)return shopWindow(p,kind||'shop'); /* game19 B：物品已不在包內不得憑空賣錢 */
  rpg.cash=Math.min(2000000000,rpg.cash+price);bag[slot]=0;
  msgBox(STR(2014).replace('%s',itemName4(c.id)).replace('%ld',fmt(price)),
    ()=>shopWindow(p,kind||'shop'));
}


/* ---------- 步數謎題 game50（0x409010，puzzle3.bmp） ----------
   7格一列：初值 [5,4,3,2,1,0,-1]（0x409330(1)），點格與距離1或2的空格(-1)
   交換（0x4091d8 鄰格檢查），步數 0x480298 每交換+1；完成判定 0x409300：
   空格在首或尾且其餘 0..5 依序。點空格=結束，未完成先確認「確定要結束？」
   （0x477514），確定步數設 0x7d64。事件 0x420c40：步數>參數(30)旗標=1否則0。
   格座標：按鈕 x=5+i*34? 原 init 迴圈 x=5步距0x22至0xf3、y=5、34x34、id 0xbb8+i；
   背景 puzzle3 (512x320) 於 (110,60)（0x409040 4195b0 參數推定）。 */
function startPuzzle50(onDone){
  const board=[5,4,3,2,1,0,-1];let steps=0,done=false;
  const solved=()=>{const a=board[0]<0?board.slice(1):board.slice(0,6);
    return a.every((v,i)=>v===i);};
  const finish=v=>{if(done)return;done=true;onDone&&onDone(v);};
  const render=()=>{
    clearScreen('puzzle50');rect(0,0,640,480,'#000');
    if(A('puzzle3'))img('puzzle3',0,0,640,400);
    drawRpgHud();
    txt(64,372,String(steps),{size:17,w:400,color:COL_YEL,bold:true});
    /* game15整合：B原版無「步數」字串只顯示數字 + D移除說明字（豎版大文字框保留） */
    board.forEach((v,i)=>{
      const x=224+i*27,y=112; /* 對齊puzzle3七槽 */
      rect(x,y,25,34,v<0?'rgba(0,0,0,.25)':'rgba(60,44,16,.92)');
      if(v>=0)txt(x,y+6,String(v+1),{size:20,w:28,align:'center',color:COL_YEL,bold:true});
      hot(x,y,25,34,v<0?'空格（結束）':'格 '+(v+1),()=>{
        if(v<0){ /* 點空格結束 */
          if(solved())return finish(steps);
          return confirmBox('確定要結束？',()=>finish(0x7d64),render);
        }
        const e=board.indexOf(-1);
        if(Math.abs(e-i)===1||Math.abs(e-i)===2){
          [board[i],board[e]]=[board[e],board[i]];steps++;sfx('menu');
          if(solved()){render();return finish(steps);} /* 原版無完成訊息文字 */
        }
        render();
      },{touchOrder:i,touchLabel:v<0?'結束謎題':'移動 '+(v+1)});
    });
    buildTouch();
    if(window.PortraitText)PortraitText.show({kind:'text',title:'步數謎題',
      text:board.map(v=>v<0?'　':v+1).join(' ')+'　'+steps,
      hint:'三十步內解決',compact:true}); /* 只用事件原文字，不加說明文字 */
  };
  render();
}
/* ---------- 挑一張 game14（0x449f70） ----------
   52張牌背兩列（x=20步距20、y=50/300、20x96熱區、末張71寬）；雙方隱藏牌
   rand(51)+1 各一（0x44a250），先手旗標 0x48bc74：能力相等=0、差0x36或
   rand(2)=1 時交換兩牌且旗標=1（能力欄位對應未全解，以透視屬性差推定明標）；
   牌值解碼 0x44a960：((c%4)*13+floor(c/4)+1) 對13取餘(0→13)。
   點任一牌背翻開兩牌結算 0x44a9a0：無現金，僅勝/負計數與音效16/18，
   之後繼續/離開詢問（0x446ed0）。事件勝負以旗標計（mode1/3）。 */
function pickCardVal(c){const v=((c%4)*13+Math.floor(c/4)+1)%13;return v===0?13:v;}
function startPick14(onDone){
  let a=rand(51)+1,b=rand(51)+1,first=0;
  const diff=(rpg.attrib[2]||0)-(rpg.attrib[3]||0); /* 能力差推定 */
  if(diff===0x36||(diff!==0&&rand(2)===1)){[a,b]=[b,a];first=1;}
  let revealed=false;
  const render=()=>{
    clearScreen('pick14');rect(0,0,640,400,'#123524');drawRpgHud();sceneMusic(6);
    /* game15 D：「挑一張：點任一張牌比大」自加標題移除，
       改牌背游標停留提示；畫面回原版乾淨 */
    for(let row=0;row<2;row++)for(let i=0;i<26;i++){
      const x=20+i*20,y=row?300:50;
      cardEl(null,x,y,true);
      if(!revealed)hot(x,y,i===25?71:20,96,'牌背 '+(row*26+i+1),()=>{
        revealed=true;sfx(first?'win':'lose');
        if(window.rpgSettle)rpgSettle(14,0,'rpg-event');
        render(); /* B：原版無勝負訊息，翻牌後點繼續1079；D：牌背停留提示保留，不用msgBox自加勝負字 */
      },{noTouch:i>0,tip:'點任一張牌比大'});
    }
    if(revealed){
      const ca={s:a%4,r:pickCardVal(a)},cb={s:b%4,r:pickCardVal(b)};
      cardEl(ca,60,150,false);cardEl(cb,510,150,false);
      /* game15 D：「你的牌/對手的牌」自加標籤移除（同挑一張賭局）；B繼續鈕保留 */
      hot(270,404,100,60,STR(1079),()=>onDone&&onDone(first),{touchRole:'primary'});
    }
    hot(500,404,120,60,'離開',()=>onDone&&onDone(first),{touchRole:'back'});
    buildTouch();
  };
  render();
}
/* ---------- CHAT 狀況泡泡（0x4487b0） ----------
   資料 data/chat.js：12賭局檔 section×6人物變體組×隨機句（ENC解碼照錄）；
   變體=人物紀錄值-1 夾0..5，該組句數0時退回第0組（0x448813）；
   settings.tableTalk 關閉不顯示。泡泡不擋操作、2.6秒消失（呈現適配）。 */
function chatLine(game,section,variant){
  const secs=(window.CHATDATA||{})[game];if(!secs||!secs[section])return null;
  let g=secs[section].groups[Math.max(0,Math.min(5,variant||0))];
  if(!g||!g.length)g=secs[section].groups[0];
  return g&&g.length?g[rand(g.length)]:null;
}
window.chatBubble=function(game,section,variant,x,y){
  if(!settings.tableTalk)return null;
  const line=chatLine(game,section,variant);if(!line)return null;
  const w=Math.min(300,Math.max(140,byteLen(line)*8+24));
  const bx=Math.max(4,Math.min(x==null?170:x,640-w-4)),by=y==null?90:y;
  /* game19 D：泡泡不擋操作，改用專屬chat-bubble類別——改前掛.dlg
     使鍵盤守衛querySelector('.dlg')誤判modal，泡泡2.6秒內選單
     方向鍵/Enter推進失效 */
  const parts=bubbleBox(bx,by,w,64,'chat-bubble');
  const t=txt(bx+12,by+10,line,{size:15,w:w-24,color:COL_YEL});
  t.classList.add('chat-bubble');t.style.pointerEvents='none';
  sfx('bubble');
  /* game19 D：移除計時器只動仍在畫面上的泡泡元素，換畫面後不誤刪
     新畫面元素（元素已被clearScreen移除時isConnected為false） */
  setTimeout(()=>{parts.forEach(e=>{if(e.isConnected)e.remove();});
    if(t.isConnected)t.remove();},2600);
  return line;
};
/* 畢拾居/天九閣（type6，0x4291d0）：離開(0,100,100,250)、
   左鈕(270,190,20,30) id527、右鈕(470,190,20,30) id529=步數謎題；
   左鈕天九閣=天九(0x460000)/畢拾居=0x40f410+0x4293c0，未實作揭露不自創 */
function secretPlace(p){
  hot(0,100,100,250,'離開',leavePlace);
  hot(270,190,20,30,p.id===23?'天九牌':'機關',()=>
    p.id===23?startNewGame(10,'rpg',{minBet:1000,maxBet:100000,
      back:()=>showPlace(p.id)}):showPlace(p.id),
    {touchOrder:0}); /* 天九閣左鈕=天九 0x460000（game14已實作）；畢拾居機關未解不加文字 */
  hot(470,190,20,30,'步數謎題',()=>
    startPuzzle50(()=>showPlace(p.id)),
    {touchOrder:1,touchRole:'primary'}); /* 不加原版沒有的步數訊息 */
  hot(6,405,50,70,'系統',showSysMenu,{touchOrder:60,touchLabel:'系統選單'});
  buildTouch();
}

/* ---------- EVENT 引擎（0x421bc0 觸發、0x4206d0 日期碼、0x4221b0 分派） ----------
   game12：全22檔101人＋全TALK載入；資格逐欄複核（現金min_cash／屬性/10／
   道具0x41d990／cond_arg／前後場景特殊碼30,99,1000）。場景映射：
   類別1=城鎮(值=category)、2=場所(值=place id)、3/99=旅館休息場景（推定明標）。 */
function eventHeader(id){
  for(const f of Object.keys(R4.events)){
    const h=R4.events[f].headers.find(x=>x.person_id===id);
    if(h)return Object.assign({_file:f},h);
  }
  return null;
}
function dateCondOk(code){ /* 0x4206d0 跳表實讀：byte表0x420864
   code0→成立、1→日%10==1且≠31、2→日==15、3→月%3==1且日1、
   4→月%6==3且日1、5-100→成立、101→次日%10==1且次日≠31、
   102→日>15、103→1<日%10<9、>103成立。
   改前100/101/102/103整組錯位一格（101誤作日>15等） */
  const{y,m,d}=rpg.date;
  switch(code){
    case 1:return d%10===1&&d!==31;
    case 2:return d===15;
    case 3:return m%3===1&&d===1;
    case 4:return m%6===3&&d===1;
    case 101:{const nd=new Date(y,m-1,d+1);
      return nd.getDate()%10===1&&nd.getDate()!==31;}
    case 102:return d>15;
    case 103:return d%10>1&&d%10<9;
    default:return true;
  }
}
function hasItem4(id){ /* game18 B2 0x41d990：id<0成立；id=0照常搜道具欄，
   空格0命中即成立（改前誤判未持有） */
  rpg4Defaults();
  if(id==null||id<0)return true;
  if(id<1001)return rpg.toolBag.includes(id);
  if(id<2001)return rpg.xtoolBag.includes(id);
  return (rpg.certLevel||0)>id-2001;
}
function evScene(){if(rpg._evScene)return rpg._evScene;
  return rpg.place>=0?{cat:2,val:rpg.place}:{cat:1,val:rpg.category};}
function evPrevScene(){
  if(rpg._evPrev)return rpg._evPrev;
  if(rpg.prevPlace>=0)return{cat:2,val:rpg.prevPlace};
  return{cat:1,val:(rpg.prevCategory!=null?rpg.prevCategory:rpg.category)};
}
function sceneMatch(cat,val,sc){
  /* game19 B：原版 0x4220f8/0x422150 分別比對類別與值，-1 只萬用該維度；
     舊版任一 -1 即全場景命中，(1,-1) 城鎮事件在場所誤觸、(2,-1) 反之 */
  if(!sc)return cat===-1&&val===-1;
  if(cat!==-1&&cat!==sc.cat)return false;
  if(val===-1)return true;
  if(cat===2&&val===30)return sc.cat===2&&[4,10,16].includes(sc.val);
  if(cat===2&&val===1000){const p=sc.cat===2?place4(sc.val):null;
    return !!(p&&p.type===0);}
  if(cat===3&&val===99)return sc.cat===3&&sc.val===99; /* 99 為字面值，非萬用 */
  return sc.cat===cat&&sc.val===val;
}
function eventEligible(h,arg){
  if(!h)return false;
  if(arg!=null&&h.cond_arg!==arg)return false;
  if(!sceneMatch(h.cond_place_cat_a,h.cond_place_a,evPrevScene()))return false;
  if(!sceneMatch(h.cond_place_cat_b,h.cond_place_b,evScene()))return false;
  for(let i=0;i<6;i++) /* game18 B2 0x421e2d idiv向零截斷，負屬性不用floor */
    if(Math.trunc(rpg.attrib[i]/10)<(h['min_attrib'+i+'_div10']||0))return false;
  if(rpg.cash<(h.min_cash||0))return false;
  for(let i=0;i<3;i++)if(!hasItem4(h['require_item'+i]))return false;
  if(!dateCondOk(h.date_cond||0))return false;
  return true;
}
function tryEventChain(arg,onEnd){
  if(evCtx)return false;
  let h=eventHeader(rpg.nextPerson),guard=0;const seenGate=new Set();
  /* game19 B：空區間(part_start>part_end，如 person119/120)同閘門續查，舊版當空事件跑 runEvent 中斷呼叫端；
     person140 next=140 自環以 visited 停下（防護適配明標） */
  while(h&&(h.part_end<0||h.part_start>h.part_end)&&guard++<16){
    if(seenGate.has(h.person_id))return false;seenGate.add(h.person_id);
    if(!eventEligible(h,arg))return false;
    rpg.nextPerson=h.next_person_id;h=eventHeader(rpg.nextPerson);
  }
  if(!h||h.part_end<0||h.part_start>h.part_end||!eventEligible(h,arg))return false;
  runEvent(h,onEnd);return true;
}
function runEvent(h,onEnd){ /* 覆寫 game.js 版：支援 onEnd 續行 */
  if(evCtx){(window._evQueue=window._evQueue||[]).push({h,onEnd:onEnd||null});return;} /* game19 B：事件進行中不得覆寫 evCtx 吞當前對話，排隊續跑 */
  evCtx={h,pc:h.part_start,savedCash:null,onEnd:onEnd||null};
  sceneMusic(8);evStep();
}
function evEnd(chain){ /* 事件結束回目前場景（場所/城鎮），非一律城鎮 */
  if(!evCtx)return; /* game19 B：無進行中事件的誤觸/第二次 evEnd 不得導回場所打斷當前畫面 */
  if(evCtx.ending){evCtx=null;window._evMatch=null;window._evQueue=[];return showMenu();}
  const next=evCtx.h.next_person_id;
  const onEnd=evCtx.onEnd;
  evCtx=null;rpg.eventPart=null;window._evMatch=null;
  if(chain&&next)rpg.nextPerson=next;
  if(onEnd)onEnd();
  else{rpg._evScene=null;if(rpg.place>=0)showPlace(rpg.place);else showTown();}
  const q=window._evQueue;if(q&&q.length&&!evCtx){const nx=q.shift();runEvent(nx.h,nx.onEnd);} /* game19 B：排隊事件續跑 */
}
function evBackground(){
  if(evCtx)evCtx._fxBg=false;
  clearScreen('event');
  if(rpg.place>=0&&rpg.place!==15&&A('house'+String(rpg.place).padStart(2,'0')))
    img('house'+String(rpg.place).padStart(2,'0'),0,0,640,400);
  else img(townSceneName(rpg.category),0,0,640,400);
  drawRpgHud();
}
function evTalk(file,sec,done){
  const lines=((R4.talks[file]||{})[String(sec)])||[];
  let i=0,finished=false;const step=()=>{ /* game19 B：每行推進與完成各只一次，重複 callback 不跳行/不提前結束 */
    if(finished)return;
    evBackground();
    if(i>=lines.length){finished=true;return done();}
    const line=lines[i++];let advanced=false;
    dialogBox(line.who,line.text,()=>{if(advanced)return;advanced=true;step();},{rawPid:true});
  };step();
}
function evParts(h){return (R4.events[h._file]||{parts:[]}).parts;}
function addCash4(v){ /* 0x4415f0：上限20億、下限0 */
  rpg.cash=Math.max(0,Math.min(2000000000,rpg.cash+v));}
function evOnce(fn){let done=false;return()=>{if(done)return;done=true;fn();};}
function evStep(){
  if(!evCtx)return;
  evCtx._depth=(evCtx._depth||0)+1;
  if(evCtx._depth>2000){evCtx._depth--;return;} /* game19 B：只計同步遞迴、超限不結束事件；舊版永不遞減，長事件累計2000步被提前 evEnd 吞對話 */
  try{evStepInner();}finally{if(evCtx)evCtx._depth--;}
}
function evStepInner(){
  if(!evCtx)return;
  const{h}=evCtx;
  if(evCtx.pc>h.part_end)return evEnd(true);
  const part=evParts(h).find(p=>p.part===evCtx.pc);
  rpg.eventPart=evCtx.pc;
  if(!part){evCtx.pc++;return evStep();}
  const r=part.record||{};const ctxAt=evCtx,pcAt=evCtx.pc;let nextUsed=false;const next=()=>{if(nextUsed||evCtx!==ctxAt||evCtx.pc!==pcAt)return;nextUsed=true;evCtx.pc++;evStep();}; /* game19 B：next 只生效一次且同事件/同pc，連點不跳段 */
  switch(part.type){
    case 1:{const m=/talk(\d\d)(\d\d)/.exec(r.name||'');
      const fm=/\d+/.exec(r.talk_file||'');const file=fm?fm[0].padStart(2,'0'):(m?m[1]:'00');
      const sec=r.talk_section!=null?r.talk_section:(m?parseInt(m[2],10):1);
      return evTalk(file,sec,next);} /* game19 B：以解碼欄位 talk_file/talk_section 路由，檔名異常不吞對話 */
    case 2:return msgBox(substName(r.text||''),next);
    case 3:{evBackground();
      const bmp=(r.bmp||'').replace(/\.bmp$/i,'');
      if(A(bmp)){const im=img(bmp,r.x||0,r.y||0,480,260);
        im.style.height='auto';} /* 原圖尺寸，不拉伸 */
      if(r.text&&r.text!=='NONE')txt((r.x||0)+10,(r.y||0)+10,
        substName(r.text),{size:15,w:440,color:'#fff'});
      hot(0,0,640,400,'繼續',next);buildTouch();return;}
    case 4:{ /* FLC 0x41e770：(180,95,280,210) */
      clearScreen('event-flc');rect(0,0,640,480,'#000');drawRpgHud();
      const name=(r.flc||r.name||'').replace(/\.(flc|avi)$/i,'');
      const src=A(name,'mp4');
      const once=evOnce(next);
      if(src){const v=el('video',r.x||180,r.y||95,r.width||280,r.height||210);
        v.src=src;v.autoplay=true;v.muted=true;v.playsInline=true;
        v.onended=once;v.onerror=once;}
      hot(0,0,640,400,'繼續',once);buildTouch();return;}
    case 5:{const f=r.fields||[],g=f[0];
      /* 0x41e880：f3=比賽模式 f4=參數 f5=對手數 f10=旗標 f11/12=注額上下限。
         結束條件 0x448c2b、旗標 0x41eb44 起分模式計算。 */
      const mode=f[3],param=f[4],flagId=f[10]||0;
      /* game15 A：麻將事件分派接通（handler表0x479318[16]=0x433b60，
         事件引擎0x41e880依game id分派）。實查全22 EVENT檔75筆type5
         無一筆g=16（分布0/2/3/4/5/7/8/9/12/14/15/50），原「事件暫停」
         為多餘阻擋；接通後若資料有麻將場次依mode/param/min/max續行。 */
      const m=window._evMatch={game:g,mode,param,rounds:0,wins:0,losses:0,
        draws:0,winAmt:0,lossAmt:0,net:0};
      const target=mode===9?[5,5,10][param]||5 /* 循環賽回合（param0推定5） */
        :mode===10?param:param;
      const ended=()=>{
        switch(mode){
          case 1:case 10:case 15:case 9:return m.rounds>=target;
          case 2:return Math.abs(m.winAmt-m.lossAmt)>=param;
          case 3:case 5:case 13:
            return m.wins>=param||m.losses>=param;
          case 12:return m.wins>param||m.losses>param; /* 0x448f2f 嚴格大於 */
          case 7:return m.wins>=param*2||m.losses>=param*2; /* 先拿十支 */
          case 8:return m.wins>=param||m.losses>=param;
          case 11:return m.net>=param||rpg.cash<=0; /* 大賽目標/淘汰近似 */
          default:return m.rounds>=Math.max(1,param);
        }};
      const finish=()=>{window._evMatch=null;
        /* 旗標跳表 0x41edbc：mode1/2比贏輸額、3比勝敗場、5配對和、7/8比旗數、
           9僅末段(param2)寫勝者、10設定時改寫mode1、11/15寫勝者序、12/13比計分 */
        if(mode===1||mode===2||mode===10)
          /* mode10：0x41e8f9設定時把record mode改寫為1，結束依mode1
             比贏輸額寫旗（改前誤判跳表index9不寫旗） */
          rpg.flags[flagId]=m.winAmt>m.lossAmt?0:m.winAmt<m.lossAmt?1:2;
        else if(mode===9&&param<2){/* 中途不結旗 */}
        else if(mode===11||mode===15)
          rpg.flags[flagId]=m.wins>m.losses?0:1; /* 勝者序近似：玩家勝=0 */
        else rpg.flags[flagId]=m.wins>m.losses?0:m.wins<m.losses?1:2;
        next();};
      const mn=f[11]>0?f[11]:0,mx=f[12]>0?f[12]:0; /* 0=不覆寫注額(0x41e8e1)，不自創100 */
      /* 對手人物 fields[6..8]（0=無）：比賽前顯示原事件文字與對手名 */
      const opps=[f[6],f[7],f[8]].filter(v=>v>0)
        .map(v=>(D.persons&&D.persons[v])||('人物'+v));
      let playing=false;const play=()=>{if(playing)return;playing=true; /* game19 B：同一 type5 不得重複啟動兩局 */
        if(ended()){playing=false;return finish();}
        const roundsBefore=m.rounds;
        const again=()=>{ /* 離桌未結算不無限重入（適配明標） */
          playing=false;
          if(m.rounds===roundsBefore)return finish();
          if(ended())return finish();play();};
        if(g===50)return startPuzzle50(steps=>{ /* 0x420c40 旗標 */
          m.rounds++;if(steps<=param)m.wins++;else m.losses++;
          rpg.flags[flagId]=steps>param?1:0;window._evMatch=null;next();}); /* game19 B：拼圖結束清 _evMatch，殘留會被後續結算誤增 */
        if(g===14)return startPick14(first=>{m.rounds++;
          if(first)m.wins++;else m.losses++;again();});
        if(g===15)return startBig2('rpg-event',1,again,mn);
        if(g===9)return startBj('rpg',{minBet:mn,maxBet:mx,onDone:again});
        if(g===3||g===4||g===5)
          return startDice2p(g,'rpg',{minBet:mn,maxBet:mx,back:again});
        if(g===0)return startRed0('rpg',{base:mn,onSettle:again});
        if([1,6,7,10,14,16].includes(g)){const r=startNewGame(g,'rpg',
            {minBet:mn||undefined,maxBet:mx||undefined,back:again});
          if(mn===0){const st={1:typeof genban!=='undefined'?genban:null,
            6:typeof tuitong!=='undefined'?tuitong:null,
            7:typeof luosong!=='undefined'?luosong:null,
            10:typeof tianjiu!=='undefined'?tianjiu:null}[g];
            if(st){st.base=0;if(st.perTai!=null)st.perTai=0;}}
          return r;} /* 整合：A麻將16分派 + B零注額不自創金額 */
        if(g===13)return startDice13('rpg',{base:mn,maxBet:mx,back:again});
        if(g===11)return startShow11('rpg',{base:mn,maxBet:mx,back:again});
        /* 押寶/輪盤/接龍：休閒錢包同步，離桌後未達結束條件重入 */
        leisure.cash=rpg.cash;leisure.name=rpg.name;
        const leave=()=>{window._rpgExit=null;rpg.cash=leisure.cash;again();};
        window._rpgExit={label:'結算離桌',fn:leave};
        if(g===2)startYabao('rpg-event',{denom:mn,minBet:mn,maxBet:mx});
        else if(g===8)startRoulette('rpg-event',{minBet:mn,maxBet:mx});
        else startSoli('rpg-event',{base:mn,back:leave});
        buildTouch();};
      if(r.text)return msgBox(r.text,play); /* 只顯示事件原文字，不加對手標籤 */
      return play();}
    case 6:{evBackground();
      dialogBox(r.field_0!=null?r.field_0:20,r.question,null,
        {rawPid:true,options:r.options.slice(0,r.option_count),
         onPick:i=>{rpg.flags[r.flag_id]=i;next();}});return;}
    case 7:{const f=r.fields||[]; /* game18 B2 0x422420 [類別,值,等待]：
       值-1保留前場景同類值，類別仍切換（改前-1不動place，後續場景判定錯誤） */
      const prevSc=evScene();rpg._evPrev=prevSc;
      if(f[0]===1&&f[1]===-2){evCtx.ending=true;rpg.place=-1;} /* 結局：回主選單 */
      else if(f[0]===1){rpg.category=(f[1]>=0?f[1]:
        (prevSc.cat===1?prevSc.val:rpg.category))%4;rpg.place=-1;
        rpg._evScene={cat:1,val:rpg.category};}
      else if(f[0]===2){rpg.place=f[1]>=0?f[1]:
        (prevSc.cat===2?prevSc.val:(rpg.place>=0?rpg.place:rpg.prevPlace)); /* game19 B：城鎮中 cat2/-1 保留先前場所，舊版取 -1 遺失 */
        rpg._evScene={cat:2,val:rpg.place};}
      else if(f[0]===3){rpg._evScene={cat:3,val:f[1]>=0?f[1]:99};}
      if(f[2]>0){evBackground();const once=evOnce(next);
        after(Math.min(f[2],500),once);
        hot(0,0,640,400,'繼續',once);buildTouch();return;} /* 計時+點擊只推進一次 */
      return next();}
    case 8:{const kind=r.fields[0],id=r.fields[1],n=r.fields[2]||1;
      /* game18 B2 0x41f070：先顯獲得訊息再入欄；證書1028-1032於0x420c10
         直接寫certLevel可降級（改前Math.max不降）；券1039須秘笈欄有空位；
         藥品0x420940找首個空格或同id格堆疊、計數+=n無上限（改前同id優先+夾99）；
         道具/秘笈欄滿開放棄窗0x4214a0/0x4212a0（改前物品直接遺失） */
      const obtain=()=>{ /* 入欄，done後next */
        if(id>=1028&&id<=1032)rpg.certLevel=id-1027;
        if(kind===2&&id===1042)rpg.noSee=(rpg.noSee||0)|1; /* 0x421b80僅kind2路徑 */
        if(kind===2&&id===1045)rpg.noSee=(rpg.noSee||0)|2;
        let added=false;
        if(kind===3){const slot=rpg.toniBag.findIndex(v=>!v||v===id);
          if(slot>=0){rpg.toniBag[slot]=id;
            rpg.toniCnt[slot]=(rpg.toniCnt[slot]||0)+n;added=true;}
          if(added)rpg.items[id]=(rpg.items[id]||0)+n;return next();}
        if(kind===2){const t=R4.xtool[id];
          if(id===1039){if(rpg.xtoolBag.includes(0)){
            rpg.coupons=(rpg.coupons||0)+n;added=true;}
            if(added)rpg.items[id]=(rpg.items[id]||0)+n;return next();}
          if(t&&(t.cat&0x80)){rpg.items[id]=(rpg.items[id]||0)+n;return next();}}
        const bag=kind===1?rpg.toolBag:rpg.xtoolBag;
        if(addTool(id)){rpg.items[id]=(rpg.items[id]||0)+n;return next();}
        /* 欄滿放棄窗：原文字「請選擇一個物品放棄：」0x478a40、新物品標*0x478a3c；
           秘笈cat&0x40不可丟棄0x478a58；選新物品=放棄新物品 */
        const pick=()=>listBox('請選擇一個物品放棄：',
          bag.map(v=>itemName4(v)).concat([itemName4(id)+'*']),
          200,120,220,i=>{
            if(i>=bag.length)return next();
            const old=R4.xtool[bag[i]];
            if(kind===2&&old&&(old.cat&0x40))
              return msgBox('此物品不可丟棄',pick);
            bag[i]=id;rpg.items[id]=(rpg.items[id]||0)+n;next();
          },pick);
        return pick();};
      return msgBox((n>1?'獲  得 ('+n+'*)':'獲     得')+itemName4(id),obtain);} /* 原版字串0x478850/478860 */
    case 9:{const kind=r.fields[0],id=r.fields[1],n=r.fields[2]||1;
      /* game18 B2 0x41f3b0：道具/秘笈只移除首件（n只影響訊息，改前移除n件）；
         券1039須秘笈欄有1039才扣計數（改前無條件扣）；藥品只扣首個同id格 */
      rpg.items[id]=Math.max(0,(rpg.items[id]||0)-n);
      if(id===1039){if(rpg.xtoolBag.includes(1039))
        rpg.coupons=Math.max(0,(rpg.coupons||0)-n);}
      else if(kind===3){const slot=rpg.toniBag.indexOf(id);
        if(slot>=0){rpg.toniCnt[slot]-=n;
          if(rpg.toniCnt[slot]<=0){rpg.toniBag[slot]=0;rpg.toniCnt[slot]=0;}}}
      else{const bag=bagFor(id),slot=bag.indexOf(id);
        if(slot>=0)bag[slot]=0;}
      return msgBox((n>1?'失  去 ('+n+'*)':'失     去')+itemName4(id),next);} /* 原版字串0x47886c/47887c */
    case 10:{if(!rpg.housesClosed.includes(part.index))
        rpg.housesClosed.push(part.index);
      const p=place4(part.index);
      /* game18 B2 0x41f6b0僅寫關閉旗0x4882ec，不寫天數0x48836c
         （天數僅type29擁有時=1）；改前誤設days=1使關閉場所可收租計日 */
      return msgBox((p?p.name:'')+'關閉',next);} /* "%s關閉" */
    case 11:return evEnd(true);
    case 12:rpg.flags[r.flag_id]=r.value;return next();
    case 13:{const v=rpg.flags[r.flag_id]||0;
      if(v<0||v>=r.count||!r.targets||!Number.isFinite(r.targets[v]))
        return evEnd(true); /* 原版印error並回傳0 */
      evCtx.pc=r.targets[v]+1;return evStep();}
    case 14:{const match=sceneMatch(r.place_cat,r.place_value,evScene());
      const tgt=match?r.then_target:r.else_target;
      if(!Number.isFinite(tgt))return evEnd(true);
      evCtx.pc=tgt+1;return evStep();}
    case 15:if(!Number.isFinite(part.index))return evEnd(true);
      evCtx.pc=part.index+1;return evStep();
    case 16:{const v=r.value||0;addCash4(v);
      /* game18 B2 0x41f710：v>0得到、v<=0付出，v=0顯「付出 0 元」（改前得到） */
      return msgBox(v>0?'得到 '+fmt(v)+' 元':'付出 '+fmt(-v)+' 元',next);} /* 原版0x47889c/478890 */
    case 17:{const idx=(r.attrib_id||0)%6;
      const base=r.target===1?rpg.attrib[idx]:rpg.cur[idx];
      const amt=r.mode===2?Math.trunc(base*r.amount/100):r.amount*10;
      /* game18 B2 0x41f7d0僅上限夾擠（attrib9990/cur<=attrib），無下限0 */
      if(r.target===1)rpg.attrib[idx]=Math.min(9990,rpg.attrib[idx]+amt);
      else rpg.cur[idx]=Math.min(rpg.attrib[idx],rpg.cur[idx]+amt);
      /* 0x41f7d0 訊息顯示原始 amount，mode2 加 % */
      return msgBox(ATTR_NAMES[idx]+'的'+(r.target===1?'最大值':'現有值')+
        (r.amount>0?'上升了 ':'下降了 ')+Math.abs(r.amount)+
        (r.mode===2?' %':''),next);}
    case 18:return next(); /* no-op證實 */
    case 19:{const bmp=(r.bmp||'').replace(/\.bmp$/i,'');
      evBackground();
      if(!bmp||/^null$/i.test(bmp)){
        /* game18 B2 0x41fa00：NULL淡出至黑後立即回傳，packed_timing不等待
           （改前等500/2000ms+點擊） */
        evBackground();rect(0,0,640,480,'#000');drawRpgHud();
        return next();}
      if(A(bmp)){const im=img(bmp,80,70,480,260);im.style.height='auto';}
      hot(0,0,640,400,'繼續',next);buildTouch();return;}
    case 20:return next(); /* handler 0x41fc00 直接回傳，記錄文字原版不使用 */
    case 21:{rpg.housesClosed=rpg.housesClosed.filter(x=>x!==part.index);
      delete rpg.housesClosedDays[part.index];
      const p=place4(part.index);
      return msgBox((p?p.name:'')+'重新開張',next);} /* 0x41fc10 */
    case 22:evCtx.h=Object.assign({},h,{next_person_id:part.index});
      return next();
    case 23:{const v=r.value;window._evSavedCash=rpg.cash;
      /* game18 B2 0x41fc80：備份至全域0x483c4c，v!=-555直接寫現金無夾擠
         （改前多排除-43且夾0..20億、備份僅本事件） */
      if(v!==-555&&Number.isFinite(v))rpg.cash=Math.trunc(v);
      return next();}
    case 24:rpg.cash=window._evSavedCash||0;return next(); /* game18 B2 0x41fce0直接還原全域，未備份=0 */
    case 25:return next(); /* TRAN無資料，未解 */
    case 26:advanceDate(Math.max(0,part.index||0)); /* game19 B：0x420430 恰推進 index 天，無365上限 */
      rpg.cur=rpg.attrib.slice();return next(); /* 0x420430 推進天數+現值=最大值，不清成長 */
    case 27:rpg.flags[r.flag_id]=rpg.cash>r.cash_threshold?0:
      (rpg.cash<r.cash_threshold?1:2);return next();
    case 28:{evBackground();
      /* game18 A 原版查證 0x4204c0：(x,y) 貼 attrib.bmp 後逐屬性
         以 0x446f50 動畫繪條（步數 min(值,20)、每步延遲），
         無數值文字；改前自加「智能 770/770」六行文字溢出圖外。
         標籤真實文字同 HUD 位置（game14 D 追加保留），條以
         drawBars 同公式位移繪製並分段長出，點畫面繼續。 */
      const ax=r.x||200,ay=r.y||200;
      if(A('attrib'))img('attrib',ax,ay,259,68);
      ATTR_NAMES.forEach((n,i)=>goldTxt(i<3?ax+4:ax+134,
        ay+3+(i%3)*23,n,{size:15}));
      const gen=clearGen;
      [0.25,0.5,0.75,1].forEach((f,k)=>after(k*160,()=>{
        if(gen!==clearGen||screenName!=='event')return;
        drawBars(rpg.attrib,rpg.cur.map(v=>Math.floor(v*f)),
          ax-72,ay-406);}));
      hot(0,0,640,400,'繼續',next);buildTouch();return;}
    case 29:{if(!rpg.housesOwned.includes(part.index))
        rpg.housesOwned.push(part.index);
      if(!rpg.housesClosed.includes(part.index))rpg.housesClosed.push(part.index);
      rpg.housesClosedDays[part.index]=1; /* 0x4205c0 擁有後關閉標記 */
      const p=place4(part.index);
      return msgBox('擁有'+(p?p.name:''),next);}
    case 30:return next(); /* 外部程式，瀏覽器不執行，未解 */
    case 31:return evFx(r,next);
    default:return next();
  }
}
function evFx(r,next){ /* FxCall 0x4206b0 */
  const fx=r.fx_index,arg=String(r.param||'');
  if(fx===0){rpg.noSee=(rpg.noSee||0)|4;
    return msgBox('無法使用透視能力',next);}
  if(fx===1){rpg.noSee=0;return msgBox('恢復了透視能力',next);}
  if(fx===4){const ms=Math.min(parseInt(arg,10)||1000,3000);
    evBackground();const once=evOnce(next);after(ms,once);
    hot(0,0,640,400,'繼續',once);buildTouch();return;}
  if(fx===5){clearScreen('event-fxclear');rect(0,0,640,480,'#000');
    drawRpgHud();hot(0,0,640,400,'繼續',next);buildTouch();return;}
  if(fx===2){ /* 性格測驗 0x422700：5題原文字、計分表、總分<16旗0/16-30旗1/>=31旗2 */
    const Q=[
      ['在賭桌上，最重要的事情是什麼？',['能力','運氣','冷靜'],[4,1,8]],
      ['我什麼時後最容易生氣？',['失去不該失去的東西時','被人無故欺負時','做事情沒有目標時'],[1,6,9]],
      ['面對曾經背叛我的人，我會....',['忘記這件事','設法寬恕他','讓他也嚐嚐被背叛的苦果'],[5,9,3]],
      ['我相不相信因果輪迴這件事？',['確定相信','我不信','除非親身經歷，否則不信'],[9,1,5]],
      ['失去什麼會令我最傷心？',['前途','親情','名譽'],[1,9,5]]];
    let qi=0,score=0;
    const ask=()=>{if(qi>=Q.length){
        rpg.flags[0]=score<16?0:score>=31?2:1;evBackground();return next();}
      evBackground();
      dialogBox(20,Q[qi][0],null,{rawPid:true,options:Q[qi][1],
        onPick:i=>{score+=Q[qi][2][i];qi++;ask();}});};
    return ask();}
  if(fx===3){ /* 0x4228b0 dual-b0.4x50y200w155h264s35：檔名dual-b0+格號1..4
       (dual-b01..04)、x50 y200 w155 h264、s=速度；雙圖累積不清除前圖 */
    const m=/^([\w-]+)\.(\d+)x(\d+)y(\d+)w(\d+)h(\d+)s(\d+)/.exec(arg);
    if(!evCtx._fxBg){evBackground();evCtx._fxBg=true;}
    else canvas.querySelectorAll('button.hot').forEach(e=>e.remove());
    if(m){const frames=Math.max(1,Math.min(20,+m[2]||1)),x=+m[3],y=+m[4];
      let fr=1;const im=img(m[1]+fr,x,y,+m[5],+m[6]);
      if(!A(m[1]+fr))im.remove(); /* 缺圖不留破圖框 */
      const gen=clearGen;
      const tick=()=>{if(gen!==clearGen||!im.isConnected)return;
        fr=fr%frames+1;const src=A(m[1]+fr);
        if(src)im.src=src;after(Math.max(80,(+m[7])*10),tick);};
      if(frames>1)after(Math.max(80,(+m[7])*10),tick);}
    hot(0,0,640,400,'繼續',next);buildTouch();return;}
  return next();
}

/* ---------- 存讀檔新欄位（v4，舊槽相容） ---------- */
function snapshotRpg(){rpg4Defaults();return JSON.parse(JSON.stringify({
  v:4,name:rpg.name,attrib:rpg.attrib,cur:rpg.cur,cash:rpg.cash,date:rpg.date,
  birth:rpg.birth,category:rpg.category,talkDone:rpg.talkDone,place:rpg.place,
  prevPlace:rpg.prevPlace,flags:rpg.flags,items:rpg.items,
  housesClosed:rpg.housesClosed,housesOwned:rpg.housesOwned,
  nextPerson:rpg.nextPerson,coupons:rpg.coupons,sceneVal:rpg.sceneVal,
  eventPart:rpg.eventPart,toniBag:rpg.toniBag,toniCnt:rpg.toniCnt,
  toolBag:rpg.toolBag,storeBag:rpg.storeBag, /* game18 B2 state+0x288十五格存讀 */
  xtoolBag:rpg.xtoolBag,trainBag:rpg.trainBag,
  toniUse:rpg.toniUse,noSee:rpg.noSee,certLevel:rpg.certLevel,
  licenseMask:rpg.licenseMask,examCount:rpg.examCount,
  prevCategory:rpg.prevCategory,examLevel:rpg.examLevel,stock:rpg.stock,
  trainedMask:rpg.trainedMask,growth:rpg.growth,couponUses:window.couponUses||0,
  housesClosedDays:rpg.housesClosedDays,evPrev:rpg._evPrev||null,evSavedCash:window._evSavedCash||0,evScene:rpg._evScene||null, /* game19 B：type23/24備份與場景隨存檔 */
  couponPreset:window.couponPreset||null}));}
function restoreRpg(s){
  const d={place:-1,prevPlace:-1,flags:{},items:{},housesClosed:[],housesOwned:[],
    nextPerson:2,coupons:0,sceneVal:0,eventPart:null,category:0,talkDone:true,
    toniBag:null,toniCnt:null,toolBag:null,storeBag:null,xtoolBag:null,trainBag:null,
    toniUse:0,noSee:0,certLevel:0,licenseMask:0,examCount:0,
    prevCategory:0,examLevel:0,stock:null,trainedMask:0,growth:null,
    housesClosedDays:{},evPrev:null,evSavedCash:0,evScene:null};
  const raw=(s&&typeof s==='object')?JSON.parse(JSON.stringify(s)):{};
  /* 欄位清洗（損壞防護）：型別/範圍不合者回預設，不讓壞槽位崩潰或污染狀態 */
  const num=(v,def)=>Number.isFinite(v)?v:def;
  const int=(v,def)=>Number.isFinite(v)?Math.trunc(v):def;
  const arr6=a=>Array.isArray(a)&&a.length>=6&&
    a.slice(0,6).every(v=>Number.isFinite(v))?a.slice(0,6):null;
  const intArr=a=>Array.isArray(a)?a.filter(v=>Number.isInteger(v)):null;
  const bag=(a,n)=>Array.isArray(a)&&a.length>=n&&
    a.slice(0,n).every(v=>Number.isFinite(v))?a.slice(0,n):null;
  const obj=o=>(o&&typeof o==='object'&&!Array.isArray(o))?o:null;
  const clean={
    name:(typeof raw.name==='string'&&raw.name)?raw.name:'杜柏紳',
    attrib:arr6(raw.attrib)||[50,50,50,50,50,50],
    cur:arr6(raw.cur)||[50,50,50,50,50,50],
    cash:Math.min(2000000000,Math.max(0,int(raw.cash,0))), /* 上限20億 */
    date:(raw.date&&Number.isFinite(raw.date.y)&&Number.isFinite(raw.date.m)&&
      Number.isFinite(raw.date.d))?{y:int(raw.date.y,2000),
      m:Math.min(12,Math.max(1,int(raw.date.m,1))),
      d:Math.min(31,Math.max(1,int(raw.date.d,1)))}:rpg.date,
    birth:(Array.isArray(raw.birth)&&raw.birth.length===4&&
      raw.birth.every(v=>Number.isInteger(v))&&raw.birth[0]>=0&&raw.birth[0]<=99&&
      raw.birth[1]>=1&&raw.birth[1]<=12&&raw.birth[2]>=1&&raw.birth[2]<=31&&
      raw.birth[3]>=0&&raw.birth[3]<=24)?raw.birth.slice():null,category:Math.min(3,Math.max(0,int(raw.category,0))),
    talkDone:typeof raw.talkDone==='boolean'?raw.talkDone:true,
    place:int(raw.place,-1),prevPlace:int(raw.prevPlace,-1),
    flags:obj(raw.flags)||{},items:obj(raw.items)||{},
    housesClosed:intArr(raw.housesClosed)||[],
    housesOwned:intArr(raw.housesOwned)||[],
    nextPerson:Math.min(999,Math.max(1,int(raw.nextPerson,2))),
    coupons:Math.min(9999,Math.max(0,int(raw.coupons,0))),
    sceneVal:Math.min(999,Math.max(0,num(raw.sceneVal,0))),
    eventPart:Number.isInteger(raw.eventPart)&&raw.eventPart>=0?raw.eventPart:null,
    toniBag:bag(raw.toniBag,15),toniCnt:bag(raw.toniCnt,15),
    toolBag:bag(raw.toolBag,5),storeBag:bag(raw.storeBag,15),xtoolBag:bag(raw.xtoolBag,10),
    trainBag:bag(raw.trainBag,10),
    toniUse:Math.max(0,int(raw.toniUse,0)),noSee:int(raw.noSee,0),
    certLevel:Math.min(5,Math.max(0,int(raw.certLevel,0))),
    licenseMask:Math.max(0,int(raw.licenseMask,0)),
    examCount:Math.max(0,int(raw.examCount,0)),
    prevCategory:Math.min(3,Math.max(0,int(raw.prevCategory,0))),
    examLevel:Math.min(5,Math.max(0,int(raw.examLevel,0))),
    stock:obj(raw.stock),
    trainedMask:(int(raw.trainedMask,0)>>>0), /* bit31 不可被 Math.max 砍掉 */
    growth:(Array.isArray(raw.growth)&&raw.growth.length>=17&&
      raw.growth.slice(0,17).every(a=>Array.isArray(a)&&a.length>=5&&
      a.slice(0,5).every(v=>Number.isFinite(v))))
      ?raw.growth.slice(0,17).map(a=>a.slice(0,5)
        .map(v=>Math.max(-1e9,Math.min(1e9,Math.trunc(v))))):null,
    housesClosedDays:obj(raw.housesClosedDays)||{},
    evPrev:(raw.evPrev&&Number.isFinite(raw.evPrev.cat)&&
      Number.isFinite(raw.evPrev.val))?raw.evPrev:null,
    evSavedCash:int(raw.evSavedCash,0),
    evScene:(raw.evScene&&Number.isFinite(raw.evScene.cat)&&
      Number.isFinite(raw.evScene.val))?{cat:Math.min(3,Math.max(1,Math.trunc(raw.evScene.cat))),val:Math.min(1000,Math.max(-1,Math.trunc(raw.evScene.val)))}:null};
  /* 損壞槽位進階清洗（game14 B） */
  clean.certLevel=Math.min(5,clean.certLevel);
  clean.licenseMask&=31;clean.examCount=Math.min(5,clean.examCount);
  clean.examLevel=Math.min(5,clean.examLevel);clean.noSee&=7;
  clean.name=[...clean.name].slice(0,9).join('')||'杜柏紳'; /* game19 B：取名上限9字，舊版讀檔截4字 */
  if(!eventHeader(clean.nextPerson))clean.nextPerson=2;
  const dim=[31,(isLeap4(clean.date.y)?29:28),31,30,31,30,31,31,30,31,30,31][clean.date.m-1]; /* game18 B2 Gregorian閏年同advanceDate */
  clean.date.d=Math.min(dim,clean.date.d);
  if(clean.birth&&!(Array.isArray(clean.birth)&&clean.birth.length===4&&
    clean.birth.every(v=>Number.isInteger(v))))clean.birth=null;
  const cleanBag=(a,lo,hi)=>a?a.map(v=>(v>=lo&&v<=hi)?Math.trunc(v):0):a;
  clean.toniBag=cleanBag(clean.toniBag,0,60);
  /* game18 B2 0x41f070藥品計數+=n無上限，讀檔夾99會遺失；改夾9999防損壞 */
  clean.toniCnt=clean.toniCnt?clean.toniCnt.map(v=>Math.max(0,Math.min(9999,Math.trunc(v)))):null;
  clean.toolBag=cleanBag(clean.toolBag,0,183);
  clean.storeBag=clean.storeBag?clean.storeBag.map(v=>v>=1&&v<=183?Math.trunc(v):0):null; /* game19 B：保管包mode1只放一般道具，xtool混入可折價賣出 */
  clean.xtoolBag=cleanBag(clean.xtoolBag,0,1050);
  clean.trainBag=clean.xtoolBag;
  for(const k of Object.keys(clean.flags))
    if(!Number.isFinite(clean.flags[k]))delete clean.flags[k];
  for(const k of Object.keys(clean.items))
    if(!Number.isFinite(clean.items[k])||clean.items[k]<0)delete clean.items[k];
  const hcd={};for(const k of Object.keys(clean.housesClosedDays)){
    const id=+k,v=clean.housesClosedDays[k];
    if(id>=0&&id<=23&&Number.isFinite(v)&&v>0)hcd[id]=Math.trunc(v);}
  clean.housesClosedDays=hcd;
  if(clean.evPrev&&!(clean.evPrev.cat>=-1&&clean.evPrev.cat<=3&&
    clean.evPrev.val>=-1&&clean.evPrev.val<=99))clean.evPrev=null;
  /* flags/items/housesClosedDays 只留原始值，物件污染不進狀態 */
  const prim=o=>{const r={};Object.entries(o).slice(0,500).forEach(([k,v])=>{
    if(['number','string','boolean'].includes(typeof v)&&
      (typeof v!=='number'||Number.isFinite(v)))r[k]=v;});return r;};
  clean.flags=prim(clean.flags);clean.items=prim(clean.items);
  for(const k of Object.keys(clean.flags))
    if(!Number.isFinite(clean.flags[k]))delete clean.flags[k];
    else clean.flags[k]=Math.trunc(clean.flags[k]);
  for(const k of Object.keys(clean.items))
    if(!Number.isFinite(clean.items[k]))delete clean.items[k];
    else clean.items[k]=Math.max(0,Math.trunc(clean.items[k]));
  clean.housesClosed=[...new Set(clean.housesClosed)];
  clean.housesOwned=[...new Set(clean.housesOwned)];
  clean.housesOwned.forEach(id=>{if(!clean.housesClosed.includes(id))
    clean.housesClosed.push(id);}); /* 擁有必關閉（type29語意） */
  for(const k of Object.keys(clean.flags))
    if(!/^\d+$/.test(k)||+k>99)delete clean.flags[k];
  for(const k of Object.keys(clean.items))
    if(!/^\d+$/.test(k)||+k<1||+k>1050)delete clean.items[k];
  if(clean.toniBag&&clean.toniCnt)clean.toniBag.forEach((id,i)=>{
    if(!id)clean.toniCnt[i]=0;else if(!clean.toniCnt[i])clean.toniBag[i]=0;});
  if(clean.toolBag)clean.toolBag=clean.toolBag.map(v=>v>=1&&v<=183?v:0);
  if(clean.xtoolBag){clean.xtoolBag=clean.xtoolBag.map(v=>v>=1001&&v<=1050?v:0);
    clean.trainBag=clean.xtoolBag;}
  clean.housesClosedDays=Object.fromEntries(Object.entries(clean.housesClosedDays)
    .filter(([k,v])=>Number.isInteger(+k)&&+k>=0&&+k<=23&&Number.isFinite(v))
    .map(([k,v])=>[k,Math.min(9999,Math.max(0,Math.trunc(v)))]));
  ['toniBag','toniCnt','toolBag','storeBag','xtoolBag','trainBag'].forEach(k=>{
    if(clean[k])clean[k]=clean[k].map(v=>Math.min(9999,Math.max(0,Math.trunc(v))));});
  if(clean.place<-1||clean.place>23)clean.place=-1;
  if(clean.prevPlace<-1||clean.prevPlace>23)clean.prevPlace=-1;
  clean.housesClosed=clean.housesClosed.filter(x=>x>=0&&x<=23);
  clean.housesOwned=clean.housesOwned.filter(x=>x>=0&&x<=23);
  if(clean.stock){const st=clean.stock,okArr=(a,n)=>Array.isArray(a)&&
      a.length>=n&&a.slice(0,n).every(v=>Number.isFinite(v));
    if(!okArr(st.shop,25)||!okArr(st.rare,5)||!okArr(st.toni,25)||
       !okArr(st.wine,5)||!Number.isFinite(st.discount))clean.stock=null;
    else{st.discount=Math.max(6,Math.min(8,Math.trunc(st.discount)));
      st.shop=st.shop.map(v=>v>=0&&v<=183?Math.trunc(v):0);st.shop[4]=0; /* game19 B：0x4655d0 商店格index4恆空 */
      st.rare=st.rare.map(v=>v>=1001&&v<=1050?Math.trunc(v):0)
        .filter(id=>{const x=R4.xtool[id];return x&&x.price>0&&!(x.cat&0x20);})
        .concat([0,0,0,0,0]).slice(0,5); /* game19 B：稀有貨只收price>0且cat無0x20並壓緊 */
      st.toni=st.toni.map(v=>v>=1&&v<=4?Math.trunc(v):1);
      st.wine=st.wine.map(v=>v>=1001&&v<=1006?Math.trunc(v):1005);
      const pr=st.wine.map(id=>(R4.wine[id]||{}).price||0);
      st.minWine=Math.min(...pr);}} /* 空記錄價0計入，同regenStock（0x463c90） */
  /* game18 B2 屬性上限9990；原版type17/成長無下限夾擠，cur可負、可高於
     後降的attrib，讀檔須保留（改前夾0/cur<=attrib，存讀改變狀態） */
  clean.attrib=clean.attrib.map(v=>Math.min(9990,Math.max(-9999,Math.trunc(v))));
  clean.cur=clean.cur.map(v=>Math.min(9990,Math.max(-9999,Math.trunc(v))));
  if(clean.date)clean.date.y=Math.min(2200,Math.max(1900,clean.date.y));
  Object.assign(rpg,d,clean);
  window.couponUses=Math.min(6,Math.max(0,int(raw.couponUses,0)));
  /* couponPreset 為物件{game,amount,ctx}（snapshot原樣保存）；
     改前以Number.isFinite驗證永遠還原成null，讀檔遺失賭倍preset。
     只接受RPG ctx與可變下注局，金額夾0..20億。 */
  const cp=raw.couponPreset;
  window.couponPreset=(cp&&typeof cp==='object'&&cp.ctx==='rpg'&&
    [2,3,4,5,8,9].includes(cp.game)&&Number.isFinite(cp.amount)&&cp.amount>0)
    ?{game:cp.game,amount:Math.min(2000000000,Math.trunc(cp.amount)),ctx:'rpg'}:null;
  window.couponOffered=false;
  rpg._evPrev=clean.evPrev;rpg._evScene=clean.evScene;window._evSavedCash=clean.evSavedCash; /* game19 B：讀檔還原 type23備份/場景，舊版 type24 還原0 */
  rpg4Defaults();
}
rpg4Defaults();
/* 賭局重繪後重加 RPG 離桌鈕（追加適配，不改賭局模組） */
const _renderYabao=renderYabao;
renderYabao=function(){_renderYabao();
  if(window._rpgExit)hot(500,404,84,70,window._rpgExit.label,
    ()=>{const f=window._rpgExit.fn;window._rpgExit=null;f();});};
