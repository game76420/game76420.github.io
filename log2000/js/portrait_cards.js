'use strict';
/* 《賭神2000》手機豎版大撲克牌（使用者追加適配，非原版畫面／非原版規則）
   使用者 2026-12-27 附豎版大老二截圖追加：「豎版底下增加 大撲克牌」。
   本模組只在手機豎版（orientation:portrait，與既有 #touchBar 同條件）
   於原畫面＋按鈕列下方的空白區，以原版提取牌圖（POKERC/D/H/S 71x1248
   直條、POKERBK 71x960）等比放大顯示玩家手牌；桌機與橫版完全不顯示、
   不改變原畫面。點大牌的行為由各賭局 provider 決定，必須與原畫面手牌
   點擊完全相同（選牌同步／出牌／蓋牌），本模組不自創任何規則。

   通用註冊介面（新賭局接法，詳見 work_game4/portrait/items.md）：
     PortraitCards.setScreenGetter(()=>screenName);   // game.js 尾端掛鉤已設
     PortraitCards.register('畫面名', providerFn);    // clearScreen('畫面名')
   providerFn() 回傳 null 表示本畫面不顯示大牌；否則回傳：
     { title:'標題', hint:'提示',
       cards:[{s:0..3,r:1..13,back?:bool,dim?:bool}],   // 花色序同 game.js
       selected:Set|Array,        // 已選索引（可省略）
       enabled:bool|function(i),  // 可否點（可省略，預設可點）
       onTap:function(i,card){} } // 省略＝只顯示不可點（如黑傑克／梭哈）
   或多手牌（黑傑克分牌）改用 groups:
     { title, hint, groups:[{label,cards,selected,enabled,onTap,active}] }
   狀態同步：監聽 #canvas 子節點變化（各賭局 render 皆 clearScreen 重繪），
   以狀態簽章去重後重繪大牌區；provider 每次都讀即時狀態，故原畫面選取、
   AI 出牌、整理、結算等變化會自動同步，不需各賭局另行通知。 */
(function(){
  const SUIT_IMG=['pokerc','pokerd','pokerh','pokers']; /* 同 game.js SUIT_IMG：梅花/方塊/紅心/黑桃 */
  const SUIT_NAME=['梅花','磚塊','紅桃','黑桃']; /* 原版花色字串0x47c288 */
  const rankName=r=>r===1?'A':r===11?'J':r===12?'Q':r===13?'K':String(r);
  const providers={};
  let screenGetter=null,lastSig=null,lastState=null,rafPending=false;

  function asset(name){
    const m=window.ASSETS||{};
    return m[name+'|webp']||m[name]||'';
  }
  function isPortrait(){
    return window.matchMedia('(orientation: portrait)').matches;
  }
  function normalize(state){
    if(!state)return null;
    const groups=state.groups?state.groups:[state];
    const norm=groups.filter(g=>g&&g.cards&&g.cards.length).map(g=>({
      label:g.label||'',cards:g.cards,active:!!g.active,
      selected:new Set(g.selected||[]),
      enabled:g.enabled,onTap:g.onTap||null}));
    if(!norm.length)return null;
    return {title:state.title||'你的手牌',hint:state.hint||'',groups:norm};
  }
  function signature(state){
    if(!state)return 'none';
    /* game19 C：簽章不含視窗尺寸（網址列伸縮不重建大牌），
       實際大牌區尺寸由 refresh 的 box 尺寸把關 */
    return JSON.stringify([state.title,state.hint,
      state.groups.map(g=>[g.label,g.active,
        g.cards.map(c=>[c.s,c.r,c.back?1:0,c.dim?1:0]),
        [...g.selected].sort((a,b)=>a-b),
        g.cards.map((c,i)=>enabledOf(g,i)?1:0),!!g.onTap])]);
  }
  function enabledOf(g,i){
    if(!g.onTap)return false;
    return typeof g.enabled==='function'?!!g.enabled(i):g.enabled!==false;
  }
  function hide(box){
    const was=document.body.classList.contains('pc-active');
    document.body.classList.remove('pc-active');
    box.innerHTML='';box.style.display='none';
    lastSig='none';lastState=null;
    if(was&&window.__fitStage)window.__fitStage(); /* 還原原畫面高度 */
  }
  function refresh(force){
    const box=document.getElementById('portraitCards');
    if(!box)return;
    if(!isPortrait()||!screenGetter)return hide(box);
    const fn=providers[screenGetter()];
    /* game19 C：provider 例外不冒泡成 JS 錯誤，呈現層降級隱藏大牌 */
    let state=null;
    try{state=fn?normalize(fn()):null;}catch(e){state=null;}
    if(!state)return hide(box);
    lastState=state; /* 簽章相同也更新閉包，點按永遠用最新狀態 */
    const wasActive=document.body.classList.contains('pc-active');
    document.body.classList.add('pc-active');
    box.style.display='flex';
    if(!wasActive&&window.__fitStage)window.__fitStage(); /* 先縮原畫面留高度給大牌 */
    /* 簽章含大牌區實際尺寸：按鈕列/畫面高度變化時必須重排，否則舊大牌被切 */
    const sig=signature(state)+'|'+box.clientWidth+'x'+box.clientHeight;
    if(!force&&sig===lastSig&&box.childElementCount)return;
    lastSig=sig;
    render(box,state);
  }
  function schedule(){
    if(rafPending)return;rafPending=true;
    requestAnimationFrame(()=>{rafPending=false;refresh(false);});
  }
  function render(box,state){
    box.innerHTML='';
    const head=document.createElement('div');head.className='pc-head';
    const title=document.createElement('span');title.className='pc-title';
    title.textContent=state.title;head.appendChild(title);
    if(state.hint){
      const hint=document.createElement('span');hint.className='pc-hint';
      hint.textContent=state.hint;head.appendChild(hint);
    }
    box.appendChild(head);
    /* 排版：單手牌 >7 張分兩列重疊，露出左上角點數花色且好點；
       多手牌（分牌）每手一列。牌面 71:96 等比，不變形。 */
    const rows=[];
    state.groups.forEach((g,gi)=>{
      if(state.groups.length===1&&g.cards.length>7){
        const per=Math.ceil(g.cards.length/2);
        rows.push({g,gi,start:0,end:per});
        rows.push({g,gi,start:per,end:g.cards.length});
      }else rows.push({g,gi,start:0,end:g.cards.length});
    });
    /* game19 C：可用寬高扣實際 padding（含 safe-area），
       改前固定扣16/10在大屏/瀏海屏高估寬度、低估高度 */
    const bcs=getComputedStyle(box);
    const padX=parseFloat(bcs.paddingLeft)+parseFloat(bcs.paddingRight);
    const padY=parseFloat(bcs.paddingTop)+parseFloat(bcs.paddingBottom);
    const availW=Math.max(200,box.clientWidth-padX);
    const availH=Math.max(60,box.clientHeight-head.offsetHeight-padY-4);
    const maxPer=Math.max.apply(null,rows.map(r=>r.end-r.start));
    /* 高度預算優先（game10 修大牌被切）：每列高=牌高+16（選取升起空間），
       牌寬由可用高推導且絕不反撐超過可用高；舊版 min 寬56 會在矮屏撐破 */
    let cardH=Math.floor((availH-(rows.length-1)*6)/rows.length)-16;
    cardH=Math.max(40,cardH);
    let cardW=Math.floor(cardH*71/96);
    const maxWByStep=maxPer>1?availW-24*(maxPer-1):availW; /* 露出至少24px好點 */
    cardW=Math.min(cardW,150,maxWByStep,availW); /* game16 D：少牌/結算大牌190x256過大，上限150寬 */
    cardW=Math.max(30,cardW);
    cardH=Math.floor(cardW*96/71);
    rows.forEach(row=>{
      const g=row.g,n=row.end-row.start;
      const rowEl=document.createElement('div');rowEl.className='pc-row';
      rowEl.style.height=(cardH+16)+'px';
      if(g.label){
        const lab=document.createElement('div');
        lab.className='pc-label'+(g.active?' pc-label-active':'');
        lab.textContent=(g.active?'▶ ':'')+g.label;
        lab.title=g.label;
        rowEl.appendChild(lab);
      }
      const labelW=g.label?64:0;
      const rowAvailW=availW-labelW;
      const step=n>1?Math.min(cardW*0.58,(rowAvailW-cardW)/(n-1)):0;
      const totalW=cardW+step*(n-1);
      const x0=labelW+Math.max(0,(rowAvailW-totalW)/2);
      for(let k=0;k<n;k++){
        const i=row.start+k,c=g.cards[i];
        const b=document.createElement('button');
        b.type='button';b.className='pc-card';
        b.dataset.group=row.gi;b.dataset.index=i;
        const canTap=!!(g.onTap&&enabledOf(g,i));
        b.setAttribute('aria-label',
          (c.back?'牌背':SUIT_NAME[c.s]+rankName(c.r))+
          (g.selected.has(i)?'（已選）':'')+
          (g.onTap&&!canTap?'（不可選）':''));
        /* game19 C：只顯示/不可點的牌不進 Tab 順序、不假裝可操作 */
        b.tabIndex=canTap?0:-1;
        if(!canTap)b.setAttribute('aria-disabled','true');
        if(g.selected.has(i))b.classList.add('pc-selected');
        if(c.dim||(g.onTap&&!enabledOf(g,i)))b.classList.add('pc-dim');
        if(!g.onTap)b.classList.add('pc-static');
        b.style.width=cardW+'px';b.style.height=cardH+'px';
        b.style.left=(x0+k*step)+'px';
        /* game19 C：已選牌升起且層級最高，右緣金框不被下一張蓋住 */
        b.style.zIndex=g.selected.has(i)?100+k:k+1;
        if(c.back){
          b.style.backgroundImage='url('+asset('pokerbk')+')';
          b.style.backgroundSize=cardW+'px '+(cardH*10)+'px';
          b.style.backgroundPosition='0 0';
        }else{
          b.style.backgroundImage='url('+asset(SUIT_IMG[c.s])+')';
          b.style.backgroundSize=cardW+'px '+(cardH*13)+'px';
          b.style.backgroundPosition='0 '+(-(c.r-1)*cardH)+'px';
        }
        b.addEventListener('click',()=>{
          const cur=lastState&&lastState.groups[row.gi];
          if(cur&&cur.onTap&&enabledOf(cur,i))cur.onTap(i,cur.cards[i]);
          schedule();
        });
        rowEl.appendChild(b);
      }
      box.appendChild(rowEl);
    });
  }

  window.PortraitCards={
    register:function(screen,fn){providers[screen]=fn;schedule();},
    setScreenGetter:function(fn){screenGetter=fn;schedule();},
    refresh:function(){refresh(true);}
  };
  const canvas=document.getElementById('canvas');
  if(canvas)new MutationObserver(schedule).observe(canvas,{childList:true});
  /* 大牌區尺寸被按鈕列/原畫面擠壓變化時重排，防舊尺寸大牌被切（game10） */
  const pcBox=document.getElementById('portraitCards');
  if(pcBox&&window.ResizeObserver){
    let lastW=0,lastH=0;
    new ResizeObserver(()=>{
      if(Math.abs(pcBox.clientWidth-lastW)>2||
         Math.abs(pcBox.clientHeight-lastH)>2){
        lastW=pcBox.clientWidth;lastH=pcBox.clientHeight;schedule();}
    }).observe(pcBox);
  }
  /* game19 C：resize 走簽章去重（同尺寸不重建），旋轉才強制重排 */
  addEventListener('resize',schedule);
  addEventListener('orientationchange',()=>setTimeout(()=>refresh(true),60));
})();
