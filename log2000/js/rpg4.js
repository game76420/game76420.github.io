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
  const prices=wine.map(id=>(R4.wine[id]||{}).price||0).filter(v=>v>0);
  rpg.stock={shop,rare:rare.filter(Boolean).concat(Array(5).fill(0)).slice(0,5),
    discount:rand(3)+6,toni,wine,minWine:prices.length?Math.min(...prices):0};
}

/* ---------- 日期推進（0x42f870：換日重抽庫存、房屋關閉計數+1） ---------- */
function advanceDate(days){
  rpg4Defaults();
  for(let i=0;i<(days||1);i++){
    const dim=[31,(rpg.date.y%4===0?29:28),31,30,31,30,31,31,30,31,30,31][rpg.date.m-1];
    rpg.date.d++;
    if(rpg.date.d>dim){rpg.date.d=1;rpg.date.m++;
      if(rpg.date.m>12){rpg.date.m=1;rpg.date.y++;}}
    regenStock();
  }
}

/* ---------- 場所室內（原圖 HOUSE＋B4 矩形熱區） ---------- */
function placeBase(id){
  rpg4Defaults();rpg.place=id;
  clearScreen('place'+id);
  const house='house'+String(id).padStart(2,'0');
  if(id!==15&&A(house))img(house,0,0,640,400); /* house15原版缺檔，勿用複製圖 */
  else img(townSceneName(rpg.category),0,0,640,400);
  drawRpgHud();sceneMusic(1);
}
function rectHot(p,idx,label,fn,snd,opt){
  const r=p.rects[idx];if(!r||!r[2]||!r[3])return;
  hot(r[0],r[1],r[2],r[3],label,fn,Object.assign(
    {hover:on=>{if(on&&snd)sfx(snd);}},opt||{}));
}
function showPlace(id){
  const p=place4(id);if(!p)return showTown();
  placeBase(id);
  if(p.type===1)return hotelPlace(p);
  if(p.type===2)return shopPlace(p);
  if(p.type===3)return barPlace(p);
  return casinoPlace(p); /* type0/5/6 */
}
function casinoPlace(p){ /* 0x428840 */
  const hasRect=p.rects&&p.rects.some(r=>r&&r[2]&&r[3]);
  if(!hasRect){ /* B4矩形全零場所：補基本操作避免卡死（適配明標） */
    if(p.type===5){
      hot(16,330,120,40,'鑑定考試',()=>examPlace(p));
      hot(146,330,120,40,'修鍊',()=>trainPlace(p));
    }
    hot(500,330,120,40,'離開',leavePlace);
    hot(6,405,50,70,'系統',showSysMenu,{touchOrder:60,touchLabel:'系統選單'});
    buildTouch();return;
  }
  /* 賭局直列圖示 x405 y70+i*54 54x68，圖集 gbicons srcX=id*136，不足補空至7 */
  for(let i=0;i<7;i++){
    const g=p.games[i],y=70+i*54;
    if(g!=null){
      sprite('gbicons',405,y,54,68,g*136,2448); /* 直條54x2448，每格136 */
      const gname=(D.games&&D.games[g]&&(D.games[g].name||D.games[g]))||('賭局'+g);
      hot(405,y,54,68,gname,
        ()=>enterPlaceGame4(p,g,i),
        {hover:on=>{if(on)gameInfo4(p,g,i);},onRight:()=>gameInfo4(p,g,i),
         touchOrder:i,touchRightLabel:gname+'・說明'});
    }else sprite('gbicons',405,y,54,68,2312,2448);
  }
  rectHot(p,1,'離開',leavePlace,'menu');            /* 0x526=RectB */
  rectHot(p,0,'賭局清單',e=>gameList4(p,e),'menu',{touchOrder:60}); /* 0x527=RectA */
  if(p.type===5){
    rectHot(p,2,'鑑定考試',()=>examPlace(p),'menu',{touchOrder:61}); /* 0x52a=RectC */
    rectHot(p,3,'修鍊',()=>trainPlace(p),'menu',{touchOrder:62});    /* 0x52b=RectD */
  }else{
    rectHot(p,2,'系統',showSysMenu,'menu',{touchOrder:61,touchLabel:'系統選單'});          /* 0x528=RectC→0x42a1f0推定 */
    if(p.id===0)rectHot(p,3,'撿錢',()=>{               /* 0x52c：現金<1000給1000 */
      if(rpg.cash<1000){rpg.cash+=1000;msgBox(STR(1061),()=>showPlace(p.id));}
      else showPlace(p.id);},'menu');
    if(p.id===3)rectHot(p,3,'撿賭倍券',()=>{           /* 0x52d */
      rpg.coupons=(rpg.coupons||0)+1;
      msgBox(STR(1062),()=>showPlace(p.id));},'menu');
  }
  buildTouch();
}
function gameInfo4(p,g,i){ /* 0x42a130+0x42a4d0 賭局資訊框（座標推定） */
  document.querySelectorAll('.ginfo').forEach(e=>e.remove());
  if(i==null)i=p.games.indexOf(g);
  let s=((D.games&&D.games[g]&&(D.games[g].name||D.games[g]))||('賭局'+g))+
    '　下注 '+fmt(p.minBet[i])+'～'+fmt(p.maxBet[i]);
  if(p.id===22&&rpg.cash<100000000)s=STR(2033);
  const t=txt(60,368,s,{size:15,w:520,color:COL_YEL});t.classList.add('ginfo');
}
function gameList4(p,e){ /* 0x429e30 清單寬120 */
  if(p.id===22&&rpg.cash<100000000)return msgBox(STR(2033),()=>showPlace(p.id));
  const names=p.games.map(g=>(D.games&&D.games[g]&&(D.games[g].name||D.games[g]))||('賭局'+g));
  const cp=e&&window.canvasPoint?canvasPoint(e):null;
  listBox('',names,cp?cp.x:200,cp?cp.y:120,120,i=>enterPlaceGame4(p,p.games[i],i),
    ()=>showPlace(p.id));
}
function enterPlaceGame4(p,g,i){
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
function examPlace(p){ /* 0x428ec0：+0x364<1字串1012；清單5項寬200、標題1013 */
  if((rpg.certLevel||0)<1)return msgBox(STR(1012),()=>showPlace(p.id));
  msgBox(STR(1013),()=>listBox('',
    EXAM.map((e,i)=>e.name+'考試，贏至'+e.target+'萬元'+
      ((rpg.licenseMask>>i)&1?'（已取得）':'')),
    200,120,200,i=>{
    const e=EXAM[i];
    if(rpg.cash<e.start*10000)return msgBox(STR(1014),()=>showPlace(p.id));
    rpg.examLevel=i+1; /* +0x370 */
    msgBox(STR(2024).replace('%s',e.name).replace('%d',e.target)+'\n'+
      STR(2016).replace('%d',e.target),()=>{
      /* 原版以獨立考試資金池（state+0x1c）進行；HTML以現金池近似並揭露：
         進場先扣起始額、離桌結算，達目標發執照（0x42a710） */
      const pool={cash:e.start*10000};
      leisure.cash=pool.cash;leisure.name=rpg.name;
      const back=()=>{window._rpgExit=null;
        if(leisure.cash>=e.target*10000){
          if(!((rpg.licenseMask>>i)&1))rpg.examCount=(rpg.examCount||0)+1;
          rpg.licenseMask|=(1<<i);rpg.examLevel=0;
          msgBox(STR(1015).replace('%s',e.name),()=>showPlace(p.id));
        }else{rpg.examLevel=0;showPlace(p.id);}};
      window._rpgExit={label:'結束考試',fn:back};
      if(e.game===2)startYabao('rpg-exam',{minBet:1000,maxBet:100000});
      else if(e.game===8)startRoulette('rpg-exam',{minBet:1000,maxBet:100000});
      else if(e.game===9)startBj('leisure',{minBet:1000,maxBet:100000,back});
      else{window._rpgExit=null;rpg.examLevel=0;
        return msgBox(e.name+'考試賭局（'+D.games[e.game]+
          '）尚未實作，無法進行鑑定（未解，不自創玩法）',()=>showPlace(p.id));}
      buildTouch();
    });
  },()=>showPlace(p.id)));
}
function trainPlace(p){ /* 0x428e4c：檢查+0x2c4十格，無道具1011；選單1029 */
  const ids=rpg.trainBag.filter(Boolean);
  if(!ids.length)return msgBox(STR(1011),()=>showPlace(p.id));
  msgBox(STR(1029),()=>listBox('',ids.map(id=>itemName4(id)),200,120,200,
    i=>trainItem4(ids[i],p),()=>showPlace(p.id)));
}
function trainItem4(id,p){ /* 0x4662d0/0x466340 公式未解：證據範圍內僅揭露 */
  const t=R4.xtool[id];
  if(!t||!(t.cat&0x10))return msgBox(STR(1040),()=>showPlace(p.id));
  msgBox(STR(1029)+'（修鍊效果公式未解，未實作）',()=>showPlace(p.id));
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
function restAtHotel(p,discount,days){ /* 0x42f910：費用=f8*折/10，回復 f12*10 */
  discount=discount||10;days=days||1;
  const cost=Math.floor(p.threshold*discount/10);
  if(rpg.cash<cost)return msgBox(STR(1017),()=>showPlace(p.id));
  let done=0;
  const step=()=>{
    if(done>=days)return showPlace(p.id);
    if(tryEventChain(-1))return; /* 每晚前 0x42f3b2 arg=-1 */
    if(rpg.cash<cost)return msgBox(STR(1017),()=>showPlace(p.id));
    rpg.cash-=cost;done++;
    rpg.cur=rpg.cur.map((v,i)=>Math.min(rpg.attrib[i],v+p.recover*10));
    rpg.toniUse=0;rpg.sceneVal=0;
    advanceDate(1);
    if(tryEventChain(1))return;  /* 每晚後 arg=1 */
    if(days>1&&tryEventChain(-1))return;
    if(days>1&&tryEventChain(1))return;
    step();
  };
  if(days===1)msgBox(STR(1018),step); /* 包宿不顯示1018（arg=0） */
  else step();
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
      if(mode===2)sprite('wines1',c.x,c.y,24,24,(c.id-1001)*24,96);
      else sprite('tonics1',c.x,c.y,24,24,(c.id-1)*24,720);
      if(mode===0)txt(c.x+14,c.y+12,String(rpg.toniCnt[c.i]||0),{size:12,color:'#fff'});
    }
    const label=c.id?(mode===2?(R4.wine[c.id]||{}).name||('酒'+c.id)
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
function useToni(slot){ /* 0x464400 公式 */
  const id=rpg.toniBag[slot],t=R4.toni[id];if(!t)return false;
  rpg.toniUse=(rpg.toniUse||0)+1;
  let amount=Math.floor(t.effect/rpg.toniUse);
  const digits=String(Math.floor(rpg.cash/10)).length;
  if(digits>4)amount=Math.floor(amount/digits);
  const idx=t.sub%6;
  const gain=t.cat===1?Math.floor(amount*rpg.attrib[idx]/100):amount*10;
  rpg.cur[idx]=Math.min(rpg.attrib[idx],rpg.cur[idx]+gain);
  rpg.toniCnt[slot]--;if(rpg.toniCnt[slot]<=0){rpg.toniBag[slot]=0;rpg.toniCnt[slot]=0;}
  return true;
}
function sellToni(slot){ /* mode0賣出原價 0x4415f0 */
  const id=rpg.toniBag[slot],t=R4.toni[id];if(!t)return;
  rpg.cash+=t.price;
  rpg.toniCnt[slot]--;if(rpg.toniCnt[slot]<=0){rpg.toniBag[slot]=0;rpg.toniCnt[slot]=0;}
  return t;
}

/* ---------- 酒吧（0x463400） ---------- */
function barPlace(p){
  rectHot(p,0,'離開',leavePlace,'menu');          /* 0x526=RectA */
  rectHot(p,1,'買藥品',()=>toniWindow(p),'menu'); /* 0x7d1=RectB */
  rectHot(p,2,'買酒',()=>wineWindow(p),'menu');   /* 0x7d2=RectC */
  rectHot(p,3,'特殊',()=>{                            /* 0x52e=RectD */
    if(rpg.toniBag.every(v=>!v)&&rpg.cash<=5000){
      addToni(26);msgBox(STR(1063),()=>showPlace(p.id));
    }else showPlace(p.id);},'menu');
  buildTouch();
}
function toniWindow(p){ /* 0x463730：mode0+mode1 兩格，訊息1034 */
  placeBase(p.id);
  txt(95,180,STR(1034),{size:15,w:480,color:COL_YEL});
  drawGrid(0,c=>{ if(!c.id)return;
    listBox('',['使用','賣出'],c.x,c.y+26,90,i=>{
      if(i===0){useToni(c.i);toniWindow(p);}
      else{const t=sellToni(c.i);
        msgBox(STR(2014).replace('%s',t.name).replace('%ld',fmt(t.price)),
          ()=>toniWindow(p));}
    },()=>toniWindow(p));});
  drawGrid(1,c=>{ if(!c.id)return;const t=R4.toni[c.id];
    if(!t)return;
    if(rpg.cash<t.price)return msgBox(STR(1030),()=>toniWindow(p));
    if(!addToni(c.id))return msgBox(STR(1030),()=>toniWindow(p)); /* 藥欄滿原版同1030推定 */
    rpg.cash-=t.price;
    msgBox(STR(2012).replace('%s',t.name).replace('%ld',fmt(t.price)),
      ()=>toniWindow(p));});
  hot(435,220,110,158,'離開',()=>showPlace(p.id));
  buildTouch();
}
function wineWindow(p){ /* 0x4638f0：最低消費2015，買酒1035/1036，效果0x464540 */
  rpg4Defaults();
  if(rpg.cash<rpg.stock.minWine)
    return msgBox(STR(2015).replace('%ld',fmt(rpg.stock.minWine)),
      ()=>showPlace(p.id));
  placeBase(p.id);
  txt(95,180,STR(2015).replace('%ld',fmt(rpg.stock.minWine)),
    {size:15,w:480,color:COL_YEL});
  drawGrid(2,c=>{ if(!c.id)return;const t=R4.wine[c.id];
    if(!t)return msgBox(STR(1036),()=>wineWindow(p)); /* 無效id原版照錄 */
    if(rpg.cash<t.price)return msgBox(STR(1036),()=>wineWindow(p));
    rpg.cash-=t.price;
    rpg.cur[5]=Math.min(rpg.attrib[5],rpg.cur[5]+t.effect*10);
    msgBox(STR(2012).replace('%s',t.name).replace('%ld',fmt(t.price))+'\n'+STR(1035),
      ()=>showPlace(p.id));});
  hot(296,220,110,158,'離開',()=>showPlace(p.id));
  buildTouch();
}

/* ---------- 商店（0x464980 固定熱區） ---------- */
function shopPlace(p){
  hot(0,100,100,250,'離開',leavePlace);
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
function shopWindow(p,kind){ /* 0x464c10/0x464e30，訊息2010 */
  placeBase(p.id);
  txt(95,180,kind==='shop'
    ?STR(2010).replace('%d',rpg.stock.discount):STR(1028),
    {size:15,w:500,color:COL_YEL});
  if(kind==='shop'){
    drawShopGrid(rpg.stock.shop,253,'shop',c=>buyTool(p,c,'shop'));
    drawShopGrid(rpg.toolBag,95,'bag',c=>sellTool(p,c,kind));
  }else if(kind==='rare'){
    drawShopGrid(rpg.stock.rare,234,'rare',c=>buyTool(p,c,'rare'));
  }else{
    drawShopGrid(rpg.toolBag,95,'bag',c=>sellTool(p,c,kind));
    drawShopGrid(rpg.xtoolBag,253,'bag',c=>sellTool(p,c,kind));
  }
  hot(448,220,110,158,'離開',()=>showPlace(p.id));
  buildTouch();
}
function buyTool(p,c,kind){ /* mode2/3：現金不足1031/1030，確認2011，成交2012 */
  if(!c.id)return;
  const price=itemPrice4(c.id);
  if(rpg.cash<price)return msgBox(STR(kind==='rare'?1030:1031),
    ()=>shopWindow(p,kind));
  confirmBox(STR(2011).replace('%s',itemName4(c.id)).replace('%ld',fmt(price)),()=>{
    if(!addTool(c.id))return msgBox(STR(1031),()=>shopWindow(p,kind));
    rpg.cash-=price;
    if(kind==='shop')rpg.stock.shop[c.i]=0;else rpg.stock.rare[c.i]=0;
    msgBox(STR(2012).replace('%s',itemName4(c.id)).replace('%ld',fmt(price)),
      ()=>shopWindow(p,kind));
  },()=>shopWindow(p,kind));
}
function sellTool(p,c,kind){ /* 賣出折數計價 price*折/10，訊息2014 */
  if(!c.id)return;
  const bag=bagFor(c.id),slot=(bag[c.i]===c.id?c.i:bag.indexOf(c.id));
  const price=Math.floor(itemPrice4(c.id)*rpg.stock.discount/10);
  rpg.cash+=price;if(slot>=0)bag[slot]=0;
  msgBox(STR(2014).replace('%s',itemName4(c.id)).replace('%ld',fmt(price)),
    ()=>shopWindow(p,kind||'shop'));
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
function dateCondOk(code){ /* 0x4206d0 跳表：0/5-99/103預設成立 */
  const{y,m,d}=rpg.date;
  switch(code){
    case 1:return d%10===1&&d!==31;
    case 2:return d===15;
    case 3:return m%3===1&&d===1;
    case 4:return m%6===3&&d===1;
    case 100:{const nd=new Date(y,m-1,d+1);
      return nd.getDate()%10===1&&nd.getDate()!==31;}
    case 101:return d>15;
    case 102:return d%10>1&&d%10<9;
    default:return true;
  }
}
function hasItem4(id){ /* 0x41d990 */
  rpg4Defaults();
  if(id<0)return true;
  if(id<1001)return rpg.toolBag.includes(id);
  if(id<2001)return rpg.xtoolBag.includes(id);
  return (rpg.certLevel||0)>id-2001;
}
function evScene(){return rpg.place>=0?{cat:2,val:rpg.place}:{cat:1,val:rpg.category};}
function evPrevScene(){
  if(rpg._evPrev)return rpg._evPrev;
  if(rpg.prevPlace>=0)return{cat:2,val:rpg.prevPlace};
  return{cat:1,val:(rpg.prevCategory!=null?rpg.prevCategory:rpg.category)};
}
function sceneMatch(cat,val,sc){
  if(cat===-1||val===-1)return true;
  if(cat===2&&val===30)return sc.cat===2&&[4,10,16].includes(sc.val);
  if(cat===2&&val===1000){const p=sc.cat===2?place4(sc.val):null;
    return !!(p&&p.type===0);}
  if(cat===3&&val===99)return sc.cat===3||(sc.cat===2&&[4,10,16].includes(sc.val));
  return sc.cat===cat&&sc.val===val;
}
function eventEligible(h,arg){
  if(!h)return false;
  if(arg!=null&&h.cond_arg!==arg)return false;
  if(!sceneMatch(h.cond_place_cat_a,h.cond_place_a,evPrevScene()))return false;
  if(!sceneMatch(h.cond_place_cat_b,h.cond_place_b,evScene()))return false;
  for(let i=0;i<6;i++)
    if(Math.floor(rpg.attrib[i]/10)<(h['min_attrib'+i+'_div10']||0))return false;
  if(rpg.cash<(h.min_cash||0))return false;
  for(let i=0;i<3;i++)if(!hasItem4(h['require_item'+i]))return false;
  if(!dateCondOk(h.date_cond||0))return false;
  return true;
}
function tryEventChain(arg){
  if(evCtx)return false;
  let h=eventHeader(rpg.nextPerson),guard=0;
  while(h&&h.part_end<0&&guard++<16){ /* 閘門人物：資格成立才鏈下一人 */
    if(!eventEligible(h,arg))return false;
    rpg.nextPerson=h.next_person_id;h=eventHeader(rpg.nextPerson);
  }
  if(!h||h.part_end<0||!eventEligible(h,arg))return false;
  runEvent(h);return true;
}
function evBackground(){
  clearScreen('event');
  if(rpg.place>=0&&rpg.place!==15&&A('house'+String(rpg.place).padStart(2,'0')))
    img('house'+String(rpg.place).padStart(2,'0'),0,0,640,400);
  else img(townSceneName(rpg.category),0,0,640,400);
  drawRpgHud();
}
function evTalk(file,sec,done){
  const lines=((R4.talks[file]||{})[String(sec)])||[];
  let i=0;const step=()=>{
    evBackground();
    if(i>=lines.length)return done();
    const line=lines[i++];
    dialogBox(line.who,line.text,step); /* who=人物id，頭像0x447170 */
  };step();
}
function evParts(h){return (R4.events[h._file]||{parts:[]}).parts;}
function addCash4(v){ /* 0x4415f0：上限20億、下限0 */
  rpg.cash=Math.max(0,Math.min(2000000000,rpg.cash+v));}
function evStep(){
  if(!evCtx)return;
  const{h}=evCtx;
  if(evCtx.pc>h.part_end)return evEnd(true);
  const part=evParts(h).find(p=>p.part===evCtx.pc);
  rpg.eventPart=evCtx.pc;
  if(!part){evCtx.pc++;return evStep();}
  const r=part.record||{};const next=()=>{evCtx.pc++;evStep();};
  switch(part.type){
    case 1:{const m=/talk(\d\d)(\d\d)/.exec(r.name||'');
      return evTalk(m?m[1]:'00',m?parseInt(m[2],10):1,next);}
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
      if(src){const v=el('video',r.x||180,r.y||95,r.width||280,r.height||210);
        v.src=src;v.autoplay=true;v.muted=true;v.playsInline=true;
        v.onended=next;}
      hot(0,0,640,400,'繼續',next);buildTouch();return;}
    case 5:{const f=r.fields||[],g=f[0];
      const flagId=f[10]||0,rounds=Math.max(1,f[4]||1);
      const finish=net=>{rpg.flags[flagId]=net>0?0:net<0?1:2;next();};
      const before=rpg.cash;
      if(g===15)return startBig2('rpg-event',rounds,()=>finish(rpg.cash-before));
      if(g===9){let left=rounds;
        const play=()=>startBj('rpg',{minBet:f[11]||100,
          maxBet:Math.max(f[12]||0,f[11]||100),
          onDone:()=>{if(--left>0)play();else finish(rpg.cash-before);}});
        return play();}
      if(g===0){let left=rounds;
        const play=()=>startRed0('rpg',{base:f[11]||100,onSettle:()=>{
          if(--left>0)play();else finish(rpg.cash-before);}});
        return play();}
      if(g===2||g===8||g===12){
        leisure.cash=rpg.cash;leisure.name=rpg.name;
        window._rpgExit={label:'結算離桌',fn:()=>{
          window._rpgExit=null;rpg.cash=leisure.cash;
          finish(rpg.cash-before);}};
        if(g===2)startYabao('rpg-event',{denom:f[11]||100,
          minBet:f[11]||100,maxBet:Math.max(5000,f[12]||0)});
        else if(g===8)startRoulette('rpg-event',
          {minBet:f[11]||100,maxBet:Math.max(5000,f[12]||0)});
        else startSoli('rpg-event',{base:f[11]||100,
          back:()=>{rpg.cash=leisure.cash;finish(rpg.cash-before);}});
        buildTouch();return;}
      return msgBox((r.text||'')+'（賭局「'+(D.games[g]||g)+
        '」尚未實作，事件暫停於此；未解不自創玩法）',
        ()=>{evCtx=null;showTown();});}
    case 6:{evBackground();
      dialogBox(r.field_0!=null?r.field_0:20,r.question,null,
        {options:r.options.slice(0,r.option_count),
         onPick:i=>{rpg.flags[r.flag_id]=i;next();}});return;}
    case 7:{const f=r.fields||[]; /* [類別,值,等待500]，值-1保留 */
      rpg._evPrev=evScene();
      if(f[0]===1&&f[1]>=0){rpg.category=f[1]%4;rpg.place=-1;}
      if(f[0]===2&&f[1]>=0)rpg.place=f[1];
      if(f[2]>0){evBackground();after(Math.min(f[2],500),next);
        hot(0,0,640,400,'繼續',next);buildTouch();return;}
      return next();}
    case 8:{const kind=r.fields[0],id=r.fields[1],n=r.fields[2]||1;
      rpg.items[id]=(rpg.items[id]||0)+n;
      if(id===1039)rpg.coupons=(rpg.coupons||0)+n; /* +0x374賭倍券 */
      else if(kind===1)addTool(id);
      else if(kind===2){const t=R4.xtool[id];
        if(!(t&&(t.cat&0x80)))addTool(id);}
      else if(kind===3)for(let k=0;k<n;k++)addToni(id);
      return msgBox('獲得 '+itemName4(id)+(n>1?' x'+n:''),next);}
    case 9:{const kind=r.fields[0],id=r.fields[1],n=r.fields[2]||1;
      rpg.items[id]=Math.max(0,(rpg.items[id]||0)-n);
      if(id===1039)rpg.coupons=Math.max(0,(rpg.coupons||0)-n);
      else if(kind===3){const slot=rpg.toniBag.indexOf(id);
        if(slot>=0){rpg.toniCnt[slot]-=n;
          if(rpg.toniCnt[slot]<=0){rpg.toniBag[slot]=0;rpg.toniCnt[slot]=0;}}}
      else{const bag=bagFor(id),slot=bag.indexOf(id);
        if(slot>=0)bag[slot]=0;}
      return msgBox('失去 '+itemName4(id)+(n>1?' x'+n:''),next);}
    case 10:{if(!rpg.housesClosed.includes(part.index))
        rpg.housesClosed.push(part.index);
      const p=place4(part.index);
      return msgBox((p?p.name:'')+'關閉了',next);} /* 0x41f6b0 */
    case 11:return evEnd(true);
    case 12:rpg.flags[r.flag_id]=r.value;return next();
    case 13:{const v=rpg.flags[r.flag_id]||0;
      if(v<0||v>=r.count)return evEnd(true); /* 原版印error並回傳0 */
      evCtx.pc=r.targets[v]+1;return evStep();}
    case 14:{const sc=r.place_cat===2?evScene():{cat:1,val:rpg.category};
      const match=sc.val===r.place_value;
      evCtx.pc=(match?r.then_target:r.else_target)+1;return evStep();}
    case 15:evCtx.pc=part.index+1;return evStep();
    case 16:{const v=r.value||0;addCash4(v);
      return msgBox(v>=0?'得到 '+fmt(v)+' 元':'付出 '+fmt(-v)+' 元',next);}
    case 17:{const idx=(r.attrib_id||0)%6;
      const base=r.target===1?rpg.attrib[idx]:rpg.cur[idx];
      const amt=r.mode===2?Math.trunc(base*r.amount/100):r.amount*10;
      if(r.target===1)rpg.attrib[idx]=Math.min(9990,rpg.attrib[idx]+amt);
      else rpg.cur[idx]=Math.max(0,Math.min(rpg.attrib[idx],rpg.cur[idx]+amt));
      return msgBox(ATTR_NAMES[idx]+(r.target===1?'的最大值':'的現有值')+
        (amt>=0?'上升了 ':'下降了 ')+Math.abs(amt),next);}
    case 18:return next(); /* no-op證實 */
    case 19:{const bmp=(r.bmp||'').replace(/\.bmp$/i,'');
      evBackground();
      if(!bmp||/^null$/i.test(bmp)){
        const ms=r.packed_timing>0?Math.min(r.packed_timing,3000):800;
        after(ms,next);hot(0,0,640,400,'繼續',next);buildTouch();return;}
      if(A(bmp)){const im=img(bmp,80,70,480,260);im.style.height='auto';}
      hot(0,0,640,400,'繼續',next);buildTouch();return;}
    case 20:return next(); /* no-op證實 */
    case 21:rpg.housesClosed=rpg.housesClosed.filter(x=>x!==part.index);
      return next();
    case 22:evCtx.h=Object.assign({},h,{next_person_id:part.index});
      return next();
    case 23:{const v=r.value;evCtx.savedCash=rpg.cash;
      if(v!==-555)rpg.cash=v; /* 0x41fc80：-555不改只重繪 */
      return next();}
    case 24:if(evCtx.savedCash!=null)rpg.cash=evCtx.savedCash;return next();
    case 25:return next(); /* TRAN無資料，未解 */
    case 26:advanceDate(part.index);rpg.cur=rpg.attrib.slice();return next();
    case 27:rpg.flags[r.flag_id]=rpg.cash>r.cash_threshold?0:
      (rpg.cash<r.cash_threshold?1:2);return next();
    case 28:{evBackground();
      if(A('attrib'))img('attrib',r.x||200,r.y||200,259,68);
      ATTR_NAMES.forEach((n,i)=>txt((r.x||200)+16,(r.y||200)+14+i*26,
        n+' '+rpg.cur[i]+'/'+rpg.attrib[i],
        {size:15,w:220,color:COL_YEL}));
      hot(0,0,640,400,'繼續',next);buildTouch();return;}
    case 29:if(!rpg.housesOwned.includes(part.index))
        rpg.housesOwned.push(part.index);
      return next();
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
    evBackground();after(ms,next);
    hot(0,0,640,400,'繼續',next);buildTouch();return;}
  if(fx===5){clearScreen('event-fxclear');rect(0,0,640,480,'#000');
    drawRpgHud();hot(0,0,640,400,'繼續',next);buildTouch();return;}
  if(fx===3){ /* dual-b0.4x50y200w155h264s35：格4,x50,y200,w155,h264 */
    const m=/^([\w-]+)\.(\d+)x(\d+)y(\d+)w(\d+)h(\d+)s/.exec(arg);
    evBackground();
    if(m&&A(m[1]))img(m[1],+m[3],+m[4],+m[5],+m[6]);
    hot(0,0,640,400,'繼續',next);buildTouch();return;}
  return next(); /* fx2性格測驗題庫未全抄，未解 */
}

/* ---------- 存讀檔新欄位（v4，舊槽相容） ---------- */
function snapshotRpg(){rpg4Defaults();return JSON.parse(JSON.stringify({
  v:4,name:rpg.name,attrib:rpg.attrib,cur:rpg.cur,cash:rpg.cash,date:rpg.date,
  birth:rpg.birth,category:rpg.category,talkDone:rpg.talkDone,place:rpg.place,
  prevPlace:rpg.prevPlace,flags:rpg.flags,items:rpg.items,
  housesClosed:rpg.housesClosed,housesOwned:rpg.housesOwned,
  nextPerson:rpg.nextPerson,coupons:rpg.coupons,sceneVal:rpg.sceneVal,
  eventPart:rpg.eventPart,toniBag:rpg.toniBag,toniCnt:rpg.toniCnt,
  toolBag:rpg.toolBag,xtoolBag:rpg.xtoolBag,trainBag:rpg.trainBag,
  toniUse:rpg.toniUse,noSee:rpg.noSee,certLevel:rpg.certLevel,
  licenseMask:rpg.licenseMask,examCount:rpg.examCount,
  prevCategory:rpg.prevCategory,examLevel:rpg.examLevel,stock:rpg.stock}));}
function restoreRpg(s){
  const d={place:-1,prevPlace:-1,flags:{},items:{},housesClosed:[],housesOwned:[],
    nextPerson:2,coupons:0,sceneVal:0,eventPart:null,category:0,talkDone:true,
    toniBag:null,toniCnt:null,toolBag:null,xtoolBag:null,trainBag:null,
    toniUse:0,noSee:0,certLevel:0,licenseMask:0,examCount:0,
    prevCategory:0,examLevel:0,stock:null};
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
    cash:Math.max(0,int(raw.cash,0)),
    date:(raw.date&&Number.isFinite(raw.date.y)&&Number.isFinite(raw.date.m)&&
      Number.isFinite(raw.date.d))?{y:int(raw.date.y,2000),
      m:Math.min(12,Math.max(1,int(raw.date.m,1))),
      d:Math.min(31,Math.max(1,int(raw.date.d,1)))}:rpg.date,
    birth:obj(raw.birth),category:Math.min(3,Math.max(0,int(raw.category,0))),
    talkDone:typeof raw.talkDone==='boolean'?raw.talkDone:true,
    place:int(raw.place,-1),prevPlace:int(raw.prevPlace,-1),
    flags:obj(raw.flags)||{},items:obj(raw.items)||{},
    housesClosed:intArr(raw.housesClosed)||[],
    housesOwned:intArr(raw.housesOwned)||[],
    nextPerson:Math.max(1,int(raw.nextPerson,2)),
    coupons:Math.max(0,int(raw.coupons,0)),
    sceneVal:num(raw.sceneVal,0),
    eventPart:Number.isInteger(raw.eventPart)?raw.eventPart:null,
    toniBag:bag(raw.toniBag,15),toniCnt:bag(raw.toniCnt,15),
    toolBag:bag(raw.toolBag,10),xtoolBag:bag(raw.xtoolBag,10),
    trainBag:bag(raw.trainBag,10),
    toniUse:Math.max(0,int(raw.toniUse,0)),noSee:int(raw.noSee,0),
    certLevel:Math.max(0,int(raw.certLevel,0)),
    licenseMask:Math.max(0,int(raw.licenseMask,0)),
    examCount:Math.max(0,int(raw.examCount,0)),
    prevCategory:Math.min(3,Math.max(0,int(raw.prevCategory,0))),
    examLevel:Math.max(0,int(raw.examLevel,0)),
    stock:obj(raw.stock)};
  if(clean.place<-1||clean.place>40)clean.place=-1;
  Object.assign(rpg,d,clean);
  rpg4Defaults();
}
rpg4Defaults();
/* 賭局重繪後重加 RPG 離桌鈕（追加適配，不改賭局模組） */
const _renderYabao=renderYabao;
renderYabao=function(){_renderYabao();
  if(window._rpgExit)hot(500,404,84,70,window._rpgExit.label,
    ()=>{const f=window._rpgExit.fn;window._rpgExit=null;f();});};
