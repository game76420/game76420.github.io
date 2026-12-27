'use strict';
/* 《賭神2000》LOG2000 HTML 第三輪稽核副本（基底 game2）
   原則：原版提取圖原圖＋原座標熱區；文字依證據程式繪字（細明體）。
   證據：work_game2/evidence_rpg_opening.md（A）、assets_rpg_opening.md（B）、
         data_rpg_opening.md（C）、audit_existing_screens.md（D）；
         第三輪 work_game3/audit/evidence.md（E，g2k 反組譯文字檔逐函式追蹤）。
   推定處皆註明。原版文字色（E：0x415f20/0x416010 調色盤 RGB555）：
   白 #fff、黃 [0x48fc9c]=#ffff00、姓名/HUD 黃綠 [0x487df8]=0x6300≈#c6c600、
   版本字 [0x48fca4]=0x4200≈#848400。 */
const COL_NAME='#c6c600',COL_YEL='#ffff00',COL_VER='#848400';
const $=s=>document.querySelector(s);
const A=(name,ext)=>{const m=window.ASSETS||{};return m[String(name).toLowerCase()+'|'+(ext||'webp')]||m[String(name).toLowerCase()]||'';};
const D=window.GAMEDATA, STR=id=>(D.strings[String(id)]||'');
const canvas=$('#canvas');
let timers=[],screenName='';
function every(ms,fn){const t=setInterval(fn,ms);timers.push(t);return t;}
function after(ms,fn){const t=setTimeout(fn,ms);timers.push(t);return t;}
function clearScreen(name){
  timers.forEach(t=>{clearInterval(t);clearTimeout(t);});timers=[];
  canvas.innerHTML='';screenName=name||'';
  document.onkeydown=null;
  if(window.PortraitText)PortraitText.clear(); /* 豎版大文字框換畫面全清（追加） */
  if(window.__gameCursor)requestAnimationFrame(()=>window.__gameCursor.refresh());
}
function fit(){
  const portrait=innerHeight>innerWidth;
  /* 豎版大牌同屏（game10 使用者回報大牌被切）：高度預算先保按鈕列+
     大撲克牌完整，原畫面等比縮小讓位（上限約34dvh），不切牌不捲軸 */
  const pc=portrait&&document.body.classList.contains('pc-active');
  const availH=portrait?innerHeight*(pc?0.34:innerHeight<700?0.38:0.62):innerHeight;
  /* 橫版觸控：右側留大按鈕列寬度，原畫面等比縮小讓位不重疊（追加） */
  const tbWide=document.querySelector('#touchBar.tb-wide');
  const availW=(!portrait&&matchMedia('(pointer:coarse)').matches)
    ?innerWidth*(tbWide?0.64:0.82):innerWidth;
  const s=Math.min(availW/640,availH/480);
  const st=$('#stage');st.style.width=(640*s)+'px';st.style.height=(480*s)+'px';
  canvas.style.transform='scale('+s+')';
}
addEventListener('resize',fit);fit();
window.__fitStage=fit; /* portrait_cards 切換 pc-active 時重算高度預算 */

/* ---------- 基本元件（座標皆 640x480 邏輯座標） ---------- */
function el(tag,x,y,w,h,parent){
  const e=document.createElement(tag);e.className='el';
  e.style.left=x+'px';e.style.top=y+'px';
  if(w!=null)e.style.width=w+'px';if(h!=null)e.style.height=h+'px';
  (parent||canvas).appendChild(e);return e;
}
function img(name,x,y,w,h,parent){ /* 原圖原尺寸貼上 */
  const e=el('img',x,y,w,h,parent);e.src=A(name);e.alt='';e.draggable=false;return e;
}
function sprite(name,x,y,w,h,srcY,totalH,parent){ /* 直條圖切格 */
  const e=el('div',x,y,w,h,parent);
  e.style.backgroundImage='url('+A(name)+')';
  e.style.backgroundSize=w+'px '+totalH+'px';
  e.style.backgroundPosition='0 '+(-srcY)+'px';return e;
}
function spriteXY(name,x,y,w,h,sx,sy,totalW,totalH,parent){
  const e=el('div',x,y,w,h,parent);
  e.style.backgroundImage='url('+A(name)+')';
  e.style.backgroundSize=totalW+'px '+totalH+'px';
  e.style.backgroundPosition=(-sx)+'px '+(-sy)+'px';return e;
}
function rect(x,y,w,h,bg,parent){
  const e=el('div',x,y,w,h,parent);e.style.background=bg;return e;
}
/* 洋紅色鍵圖預去背為透明 PNG（bubble2key/sr-pickkey），file:// 不用 canvas 讀像素 */
function txt(x,y,str,opt){
  opt=opt||{};const e=el('div',x,y,opt.w||null,null,opt.parent);
  e.className='txt';e.textContent=str;
  e.style.fontSize=(opt.size||15)+'px';e.style.color=opt.color||'#fff';
  if(opt.align)e.style.textAlign=opt.align;
  if(opt.lh)e.style.lineHeight=opt.lh;
  if(opt.bold)e.style.fontWeight='bold';
  if(opt.nowrap||opt.clip){e.style.whiteSpace='nowrap';e.style.overflow='hidden';}
  if(opt.clip){e.style.whiteSpace='nowrap';e.style.overflow='hidden';}
  if(opt.fit&&opt.w){ /* HUD 長姓名/金額縮字塞入原框，不溢出壓到相鄰圖示 */
    e.style.whiteSpace='nowrap';e.style.overflow='hidden';
    const fs=opt.size||15;
    requestAnimationFrame(()=>{if(e.scrollWidth>opt.w)
      e.style.fontSize=Math.max(9,Math.floor(fs*opt.w/e.scrollWidth))+'px';});
  }
  return e;
}
function hot(x,y,w,h,label,fn,opt){
  opt=opt||{};
  const b=document.createElement('button');b.className='hot';
  b.style.left=x+'px';b.style.top=y+'px';b.style.width=w+'px';b.style.height=h+'px';
  b.textContent=label;b.dataset.label=label;b.setAttribute('aria-label',label);
  if(opt.disabled)b.disabled=true;
  if(opt.noTouch)b.dataset.noTouch='1';
  if(opt.touchOnly)b.style.display='none'; /* 只進畫面外觸控列 */
  /* 豎版大按鈕排列（使用者追加適配）：touchLabel 直白標籤、
     touchRole primary/back/danger/normal、touchOrder 組內順序、
     touchRightLabel 右鍵功能的大按鈕標籤、touchActive 已選狀態 */
  if(opt.touchLabel)b.dataset.touchLabel=opt.touchLabel;
  if(opt.touchRole)b.dataset.touchRole=opt.touchRole;
  if(opt.touchOrder!=null)b.dataset.touchOrder=opt.touchOrder;
  if(opt.touchGroup!=null)b.dataset.touchGroup=opt.touchGroup;
  if(opt.touchRightLabel)b.dataset.touchRightLabel=opt.touchRightLabel;
  if(opt.touchActive)b.dataset.touchActive='1';
  if(opt.touchClass)b.dataset.touchClass=opt.touchClass;
  if(opt.onRight)b._onRight=opt.onRight;
  b.onclick=e=>{e.stopPropagation();if(fn)fn(e);};
  if(opt.onRight){
    b.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();opt.onRight(e);};
    let lt=null; /* 手機長按代右鍵（追加適配） */
    b.addEventListener('touchstart',()=>{lt=setTimeout(()=>opt.onRight(),550);},{passive:true});
    b.addEventListener('touchend',()=>clearTimeout(lt));
    b.addEventListener('touchmove',()=>clearTimeout(lt));
  }
  if(opt.hover) { /* hover 換原圖格 */
    b.onmouseenter=()=>opt.hover(true);b.onmouseleave=()=>opt.hover(false);
  }
  (opt.parent||canvas).appendChild(b);buildTouch();return b;
}
/* 按鈕排列邏輯（使用者追加適配，非原版畫面）——全頁面統一規則：
   底列三區位置永遠固定：左下=返回/離開/取消/否（危險的放棄/離開遊戲
   在最左、紅色，與確定拉開最大距離防誤觸）；中下=次要操作（清除下注/
   過牌/整理/關閉/快轉等）；右下=主要操作（確定/是/繼續/下一句/
   出牌/發牌/開球等，最大最亮、右手拇指區），每頁最多一顆主要操作。
   上方捲動區由上而下分組：①選擇類（模式/賭局/場所/人物/選項/清單，
   照原流程順序、同類等大）②下注區（成對排列：小大/單雙/紅黑/前中後）
   ③牌型提示（單張→同花順由小到大）④資訊（玩法說明/賭局資訊/CD清單）
   ⑤工具（銀行/系統/屬性/道具欄/登錄姓名等）。看（大文字框）→操作
   （大按鈕）→選牌（大撲克牌）由上而下，位置不隨頁面跳動。
   標籤統一：確定=確認訊息、是/否=回答問題、下一句=對話推進、
   繼續=流程推進、登錄=姓名送出、過牌（Pass）不用英文縮寫單獨出現。 */
function touchRoleOf(label,explicit){
  if(explicit)return explicit;
  if(/^(放棄|離開遊戲)$/.test(label))return 'danger';
  if(/^(離開|退出|取消|返回|回主選單|回大廳|回場所|否|上一頁|不跟)/.test(label))
    return 'back';
  if(/^(確定|是|開始|繼續|下一句|下一局|下一頁|登錄$|參加|出牌|要牌|發牌$|開球|開盅|擲骰|跟注|再來一局|休息)/.test(label))
    return 'primary';
  if(/^(清除下注|Pass|過牌|停牌|整理|關閉|快轉|鍵盤輸入|詢價|包宿|上一區|下一區|加注)/.test(label))
    return 'secondary';
  return 'normal';
}
/* 捲動區分組與組內邏輯順序（回傳 [組, 組內序]） */
function touchGroupOf(label){
  const bet={'籌碼':0,'押小':1,'押大':2,'押單':3,'押雙':4,'押紅':5,'押黑':6,
    '押前12':7,'押中12':8,'押後12':9,'押0':10,'押00':11};
  for(const k in bet)if(label.startsWith(k))return[1,bet[k]];
  if(/^押/.test(label))return[1,20]; /* 押寶各區照原座標表順序 */
  if(/^下注\d/.test(label))return[1,30]; /* 籌碼面額由小到大（原順序） */
  const hint={'提示單張':1,'提示對子':2,'提示順子':3,'提示葫蘆':4,
    '提示四條':5,'提示同花順':6};
  if(hint[label]!=null)return[2,hint[label]];
  if(/玩法說明|資訊$|說明$|^CD清單$/.test(label))return[3,0];
  if(/^(銀行|賭局清單|登錄姓名|系統|屬性|道具欄|賭倍卷|職業錦標名人堂|稀有道具|選項|鑑定考試|修鍊|撿錢|撿賭倍券|特殊)$/.test(label))
    return[4,0];
  return[0,0]; /* 選擇類：照原流程順序 */
}
function buildTouch(){
  const bar=$('#touchBar');if(!bar)return;bar.innerHTML='';
  bar.dataset.screen=screenName||'';
  const all=[...canvas.querySelectorAll('button.hot')];
  const dlg=all.filter(b=>b.classList.contains('dlg'));
  const src=(dlg.length?dlg:all).filter(b=>!b.dataset.noTouch);
  const entries=[];
  src.forEach((b,i)=>{
    const label=b.dataset.touchLabel||b.dataset.label;
    if(label==='提示')return; /* 提示只要六個牌型按鈕，通用提示徹底移除（使用者指示） */
    const[g0,gr]=touchGroupOf(label);
    const g=b.dataset.touchGroup!=null?+b.dataset.touchGroup:g0;
    entries.push({label,role:touchRoleOf(label,b.dataset.touchRole),
      group:g,grank:gr,
      order:b.dataset.touchOrder!=null?+b.dataset.touchOrder:0,idx:i,
      disabled:b.disabled,active:!!b.dataset.touchActive,
      cls:b.dataset.touchClass||'',fn:()=>b.click()});
    if(b._onRight&&b.dataset.touchRightLabel) /* 右鍵專屬功能補大按鈕，歸資訊組 */
      entries.push({label:b.dataset.touchRightLabel,role:'normal',
        group:3,grank:0,order:0,idx:i+0.5,disabled:b.disabled,cls:'tb-sub',
        fn:()=>b._onRight()});
  });
  /* 每頁最多一顆主要操作：多顆時保留流程最末端者（確定/繼續類優先），
     其餘降為中下次要操作，避免兩顆大亮鈕搶右下 */
  const prim=entries.filter(e=>e.role==='primary');
  if(prim.some(e=>!e.disabled))
    prim.forEach(e=>{if(e.disabled)e.role='secondary';});
  if(entries.filter(e=>e.role==='primary').length>1){
    const keep=entries.filter(e=>e.role==='primary').reduce((a,b)=>
      (/^(確定|是|繼續|下一句|再來一局)/.test(b.label)?b:a),prim[0]);
    entries.filter(e=>e.role==='primary').forEach(e=>{if(e!==keep)e.role='secondary';});
  }
  entries.sort((a,b)=>a.group-b.group||a.grank-b.grank||
    a.order-b.order||a.idx-b.idx);
  /* 豎版一屏排完不用捲軸（使用者指示）：依捲動區按鈕數分密度，
     多欄成對+縮高，全部按鈕與底列同一屏可見 */
  const scrollN=entries.length; /* 以全部按鈕數計密度，橫版直列才不會藏鈕 */
  bar.dataset.density=scrollN<=8?'1':scrollN<=14?'2':scrollN<=22?'3':'4';
  const scroll=document.createElement('div');scroll.className='tb-scroll';
  const bottom=document.createElement('div');bottom.className='tb-bottom';
  const left=document.createElement('div');left.className='tb-left';
  const center=document.createElement('div');center.className='tb-center';
  const right=document.createElement('div');right.className='tb-right';
  bottom.append(left,center,right);
  let hasBottom=false;
  const zone={primary:right,secondary:center,back:left,danger:left};
  /* 左下順序：危險最左、返回其次（與右下主要操作距離最大） */
  const bottomEntries=entries.filter(e=>zone[e.role])
    .sort((a,b)=>({danger:0,back:1,secondary:2,primary:3}[a.role]-
                  {danger:0,back:1,secondary:2,primary:3}[b.role])||
                 a.order-b.order||a.idx-b.idx);
  const mk=e=>{
    const c=document.createElement('button');c.type='button';
    c.textContent=e.label;c.disabled=e.disabled;
    c.className='tb-'+e.role+(e.cls?' '+e.cls:'')+(e.active?' tb-active':'');
    c.dataset.role=e.role;c.dataset.group=e.group;c.onclick=e.fn;return c;};
  const scrollEntries=entries.filter(e=>!zone[e.role]);
  scrollEntries.forEach(e=>scroll.appendChild(mk(e)));
  bottomEntries.forEach(e=>{zone[e.role].appendChild(mk(e));hasBottom=true;});
  if(bottomEntries.length>3)bottom.classList.add('tb-many'); /* 底列多時次要操作獨立一列不擠壓 */
  /* game12 D：捲動區按鈕多時改多欄（選單型頁面不再直列溢出畫面外；
     橫版改雙欄寬列），底列位置邏輯不變 */
  bar.dataset.scrollcount=scrollEntries.length;
  bar.dataset.bottomcount=bottomEntries.length;
  bar.classList.toggle('tb-many-scroll',scrollEntries.length>=7);
  const wasWide=bar.classList.contains('tb-wide');
  bar.classList.toggle('tb-wide',scrollEntries.length>=9);
  bar.classList.toggle('tb-wide3',scrollEntries.length>=19);
  bar.appendChild(scroll);
  if(hasBottom)bar.appendChild(bottom);
  if(wasWide!==bar.classList.contains('tb-wide'))fit(); /* 橫版寬列時原畫面讓位 */
  scheduleFitTouch();
}
/* game12 D：大按鈕一屏自適應——量測捲動區實際可用高，溢出時等比縮
   按鈕高/字級/上下 padding（下限字級11px）使全部按鈕與底列同屏完整
   露出、不重疊、不被切；豎版有餘裕時反向長高（上限64px）填滿空白，
   不再小按鈕＋大片黑空。文字比按鈕寬時縮字不截斷。底列永遠保留。 */
let fitTouchQueued=false,fitTouchBusy=false;
function scheduleFitTouch(){
  if(fitTouchQueued)return;fitTouchQueued=true;
  requestAnimationFrame(()=>{fitTouchQueued=false;fitTouchBar();});
}
function fitTouchBar(){
  const bar=$('#touchBar');if(!bar||fitTouchBusy)return;
  if(getComputedStyle(bar).display==='none')return;
  const scroll=bar.querySelector('.tb-scroll');if(!scroll)return;
  fitTouchBusy=true;
  try{
    const btns=[...scroll.querySelectorAll('button')];
    const all=[...bar.querySelectorAll('button')];
    all.forEach(b=>{b.style.minHeight='';b.style.fontSize='';
      b.style.paddingTop='';b.style.paddingBottom='';});
    if(!btns.length)return;
    const portrait=innerHeight>innerWidth;
    const avail=scroll.clientHeight;
    if(avail<=0)return;
    const contentH=()=>{
      const sr=scroll.getBoundingClientRect();
      return Math.max(...btns.map(b=>b.getBoundingClientRect().bottom))-sr.top;};
    let guard=0;
    while(contentH()>avail+1&&guard++<6){
      const scale=Math.max(0.55,(avail-2)/contentH());
      btns.forEach(b=>{
        const h=b.getBoundingClientRect().height;
        const fs=parseFloat(getComputedStyle(b).fontSize);
        b.style.minHeight=Math.max(20,Math.floor(h*scale))+'px';
        b.style.fontSize=Math.max(10,Math.floor(fs*Math.max(scale,0.8)))+'px';
        b.style.paddingTop='2px';b.style.paddingBottom='2px';
      });
    }
    if(portrait&&!document.body.classList.contains('pc-active')){
      const slack=avail-contentH();
      const rows=new Set(btns.map(b=>Math.round(b.getBoundingClientRect().top))).size||1;
      if(slack>rows*6){
        const grow=Math.min(20,Math.floor(slack/rows*0.72));
        if(grow>=4)btns.forEach(b=>{
          const h=b.getBoundingClientRect().height;
          b.style.minHeight=Math.min(64,Math.round(h+grow))+'px';});
        if(contentH()>avail+1)btns.forEach(b=>{b.style.minHeight='';});
      }
    }
    /* 長標籤縮字塞入按鈕，不截斷不溢出 */
    all.forEach(b=>{let g=0;
      while(b.scrollWidth>b.clientWidth+1&&g++<4){
        const fs=parseFloat(getComputedStyle(b).fontSize);
        if(fs<=10)break;
        b.style.fontSize=Math.max(10,Math.floor(fs*b.clientWidth/b.scrollWidth))+'px';}});
  }finally{fitTouchBusy=false;}
}
window.__fitTouch=scheduleFitTouch;
addEventListener('resize',scheduleFitTouch);
if(window.ResizeObserver){
  let lastBarH=0;
  const ro=new ResizeObserver(()=>{
    const bar=$('#touchBar');if(!bar)return;
    const h=bar.clientHeight;
    if(Math.abs(h-lastBarH)>2){lastBarH=h;scheduleFitTouch();}
  });
  const barEl=$('#touchBar');if(barEl)ro.observe(barEl);
}


/* 橫版提示：與豎版共用 touchBar 大按鈕列，僅六個牌型按鈕成組，
   不另設提示列、不加第七顆通用「提示」。 */

/* ---------- 設定（gbplay.sav 對應，localStorage 適配，明標） ---------- */
/* 預設：動畫/音效/音樂/語音=1 已證實（0x415834）；fast/tableTalk 預設未解，
   false 為推定。讀回只接受已知布林欄位，損壞值不污染設定（防護）。 */
const settings={anim:true,sfx:true,music:true,voice:true,fast:false,tableTalk:false};
try{const raw=JSON.parse(localStorage.getItem('log2000_gbplay')||'{}');
  if(raw&&typeof raw==='object'&&!Array.isArray(raw))
    Object.keys(settings).forEach(k=>{if(typeof raw[k]==='boolean')settings[k]=raw[k];});
}catch(e){}
function saveSettings(){try{localStorage.setItem('log2000_gbplay',
  JSON.stringify(settings));}catch(e){/* 儲存失敗不中斷切換流程 */}}
function storeSet(key,val){try{localStorage.setItem(key,JSON.stringify(val));
  return true;}catch(e){return false;}}

/* ---------- 音樂：CD 場景群組（A63/D37），手動選曲鎖定 ---------- */
const TRACKS=[5,9,3,2,11,4,7,8,6,10,12],COUNTS=[1,2,2,2,2,1,2,2,2,2,1];
const musicEl=$('#music');let musicLock=false,pendingOffset=null,curTrack=0;
function playTrack(t){
  const src=A(String(t).padStart(2,'0'),'opus');
  if(!src)return; /* 缺檔不把空 src 塞給播放器 */
  curTrack=t;musicEl.src=src;
  musicEl.play().catch(()=>{});
}
function sceneMusic(offset){
  if(!settings.music||musicLock)return;
  if(!(offset>=0&&offset<TRACKS.length))return;
  const t=TRACKS[offset+Math.floor(Math.random()*COUNTS[offset])];
  if(!curTrack||musicEl.paused){playTrack(t);}
  else pendingOffset=offset; /* 切場景曲終才換（D37） */
}
musicEl.onended=()=>{
  if(!settings.music){pendingOffset=null;return;}
  if(musicLock){playTrack(curTrack);return;}
  if(pendingOffset!=null){const o=pendingOffset;pendingOffset=null;
    playTrack(TRACKS[o+Math.floor(Math.random()*COUNTS[o])]);}
  else playTrack(curTrack); /* 單曲循環 */
};
/* 音效模板快取＋clone 播放：首播免等載入、同音效可疊播（瀏覽器適配） */
const sfxCache={};
function playSfxFile(name){
  const src=A(name,'opus');if(!src)return;
  let base=sfxCache[name];
  if(!base){base=new Audio(src);base.preload='auto';sfxCache[name]=base;}
  const a=base.cloneNode();a.play().catch(()=>{});
}
function sfx(name){if(settings.sfx)playSfxFile(name);}
function voice(name){if(settings.voice)playSfxFile(name);}
/* 自動播放被瀏覽器擋下時，下一次使用者手勢補播目前場景曲（追加適配） */
addEventListener('pointerdown',()=>{
  if(settings.music&&curTrack&&musicEl.paused&&!musicEl.ended)
    musicEl.play().catch(()=>{});
});

/* ---------- 確認框／訊息框／清單框（E：0x4175c0/0x42c540/0x42be20） ----------
   框體底圖 bubble2.bmp（102x77）平鋪：左段寬44、中段 src x=44 寬36 重複、
   右段 src x=80 寬22；原版無全屏變暗（備份/還原背景）。
   YESNO 兩顆 32x20：x=(w-69)/2 與 x+37，y=h-28（handler 0x417f60 init）。
   文字行高20、色 [0x48fc9c] 黃（0x42c360）；框寬依最長行推定。 */
function bubbleBox(x,y,w,h){
  const parts=[];
  const midW=Math.max(0,w-44-22);
  parts.push(spriteXY('bubble2key',x,y,44,h,0,0,102,h));
  for(let mx=0;mx<midW;mx+=36)
    parts.push(spriteXY('bubble2key',x+44+mx,y,Math.min(36,midW-mx),h,44,0,102,h));
  parts.push(spriteXY('bubble2key',x+w-22,y,22,h,80,0,102,h));
  parts.forEach(p=>p.classList.add('dlg'));
  return parts;
}
const byteLen=s=>[...s].reduce((n,ch)=>n+(ch.charCodeAt(0)>127?2:1),0);
function dialogBase(w,h,px,py){
  const x=px!=null?px:Math.round((640-w)/2),y=py!=null?py:Math.round((480-h)/2);
  /* modal 遮罩（追加防護）：對話框開啟時擋住底層熱區，避免連點疊框/
     點穿到底層按鈕；框體與按鈕在其後建立，仍可正常操作 */
  const shield=el('div',0,0,640,480);shield.classList.add('dlg');
  shield.style.background='transparent';
  bubbleBox(x,y,w,h);
  const d={x,y,w,h,_keys:null,close:()=>{
    if(d._keys){document.removeEventListener('keydown',d._keys,true);d._keys=null;}
    canvas.querySelectorAll('.dlg').forEach(e=>e.remove());buildTouch();
    if(window.PortraitText)PortraitText.hideOverlay();}};
  return d;
}
function dlgKeys(d,onEnter,onEsc){ /* 桌機鍵盤：Enter=確定/是、Esc=否/取消（呈現適配） */
  d._keys=e=>{
    if(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName))return;
    if(e.key==='Enter'&&onEnter){e.preventDefault();e.stopPropagation();onEnter();}
    else if(e.key==='Escape'&&onEsc){e.preventDefault();e.stopPropagation();onEsc();}
  };
  document.addEventListener('keydown',d._keys,true);
}
function bubbleChars(msg){ /* 0x42cc00：每行字元數約 len/3，偶數、10..50，
   確認框下限12（0x4175c0 參數12）；框寬=字元數*8+22（0x42bf90） */
  const len=byteLen(String(msg).replaceAll('@','').replaceAll('#',''));
  let c=Math.floor((len+1)/3)+1;c=c-c%2+2;
  if(len-c*2>0&&len-c*2<=4)c+=2;
  return Math.max(12,Math.min(50,c));
}
function wrapBubble(msg,chars){
  const out=[];let line='',n=0;
  for(const ch of String(msg)){
    if(ch==='\n'||ch==='@'){out.push(line);line='';n=0;continue;}
    const w=ch.charCodeAt(0)>127?2:1;
    if(n+w>chars&&line){out.push(line);line='';n=0;}
    line+=ch;n+=w;
  }
  if(line||!out.length)out.push(line);return out;
}

/* 對話框固定化（使用者 2026-12-27 追加適配，明標非原版）：
   原版框寬/高依文字長短變動（bubbleChars 公式、選擇題寬公式），
   繼續/確定按鈕跟著跑位。改為固定尺寸：訊息/確認框 360x150 置中
   (140,165)、RPG 對話框 400x150 於 (120,165)（皆在原版證據尺寸範圍內：
   bubble2 平鋪框、選擇題 (120,165) 高150）、清單框固定高 176。
   文字超過容量在框內捲軸（自動捲到最新、可手動捲），不撐大框、
   不推擠按鈕；按鈕座標因此恆定。 */
const DLG_W=360,DLG_H=150,RPG_DLG_W=400,RPG_DLG_H=150,LIST_H=176;
function scrollText(x,y,w,h,str,opt){
  opt=opt||{};
  h=Math.max(opt.lh||20,Math.floor(h/(opt.lh||20))*(opt.lh||20)); /* 高度對齊行高，半行不切 */
  const e=el('div',x,y,w,h,opt.parent);
  e.className='dlg-scroll'+(opt.cls?' '+opt.cls:'');
  e.textContent=str;
  e.style.fontSize=(opt.size||15)+'px';e.style.color=opt.color||'#fff';
  if(opt.align)e.style.textAlign=opt.align;
  e.style.lineHeight=(opt.lh||20)+'px';
  requestAnimationFrame(()=>{e.scrollTop=opt.bottom?e.scrollHeight:0;}); /* 從頭讀，不藏開頭 */
  return e;
}
function confirmBox(msg,onYes,onNo){
  sfx('query'); /* 索引音效7=query.wav（0x4175c2/0x4609d0） */
  const w=DLG_W,h=DLG_H; /* 固定尺寸（追加適配） */
  const d=dialogBase(w,h);
  const t=scrollText(d.x+12,d.y+8,w-24,h-44,
    String(msg).replaceAll('@','\n').replaceAll('#',''),
    {align:'center',color:COL_YEL});
  t.classList.add('dlg');
  const bx=d.x+Math.round((w-69)/2),by=d.y+h-28; /* 按鈕座標恆定 */
  const yes=sprite('yesno',bx,by,32,20,0,80);yes.classList.add('dlg');
  const no=sprite('yesno',bx+37,by,32,20,40,80);no.classList.add('dlg');
  const hy=hot(bx,by,32,20,'是',()=>{d.close();onYes&&onYes();},
    {hover:on=>yes.style.backgroundPosition='0 '+(on?-20:0)+'px'});
  const hn=hot(bx+37,by,32,20,'否',()=>{d.close();onNo&&onNo();},
    {hover:on=>no.style.backgroundPosition='0 '+(on?-60:-40)+'px'});
  hy.classList.add('dlg');hn.classList.add('dlg');
  dlgKeys(d,()=>hy.click(),()=>hn.click());buildTouch();
  if(window.PortraitText)PortraitText.overlay({kind:'text',title:'請確認',
    text:String(msg).replaceAll('@','\n').replaceAll('#',''),
    hint:'點下方「是」或「否」'}); /* 豎版大文字框對應顯示（追加） */
}
function msgBox(msg,cb){ /* 0x42c6c0 type3 變體：單顆勾置中（推定） */
  sfx('bubble'); /* 索引音效9=bubble.wav */
  const w=DLG_W,h=DLG_H; /* 固定尺寸（追加適配） */
  const d=dialogBase(w,h);
  const t=scrollText(d.x+12,d.y+8,w-24,h-44,
    String(msg).replaceAll('@','\n').replaceAll('#',''),
    {align:'center',color:COL_YEL});
  t.classList.add('dlg');
  const bx=d.x+Math.round((w-32)/2),by=d.y+h-28; /* 按鈕座標恆定 */
  const ok=sprite('yesno',bx,by,32,20,0,80);ok.classList.add('dlg');
  const b=hot(bx,by,32,20,'確定',()=>{d.close();cb&&cb();},
    {hover:on=>ok.style.backgroundPosition='0 '+(on?-20:0)+'px'});
  b.classList.add('dlg');dlgKeys(d,()=>b.click(),()=>b.click());buildTouch();
  if(window.PortraitText)PortraitText.overlay({kind:'text',title:'訊息',
    text:String(msg).replaceAll('@','\n').replaceAll('#',''),
    hint:'點下方「確定」'}); /* 豎版大文字框對應顯示（追加） */
}
function listBox(title,items,x,y,w,onPick,onCancel,touchLabels){
  sfx('menu'); /* 索引音效4=menu.wav（0x417356） */
  /* 通用清單（0x417350）：無標題、無取消鈕；列高20、文字黃綠（0x429e30）；
     點框外取消（推定）。title 參數保留相容但不繪製（原版無標題列）。 */
  const rowH=20,h=LIST_H; /* 固定高（追加適配），項目多時框內捲軸 */
  x=Math.max(0,Math.min(x,640-w));y=Math.max(0,Math.min(y,480-h));
  const d=dialogBase(w,h,x,y);
  const sc=el('div',x+2,y+6,w-4,h-12);sc.className='dlg-scroll dlg';
  sc.style.position='absolute';
  const out=hot(0,0,640,480,'取消',()=>{d.close();onCancel&&onCancel();});
  /* 點框外取消：桌機透明全屏熱區（在清單項目之下）＋豎版「取消」大按鈕 */
  out.classList.add('dlg');out.style.zIndex=0;
  items.forEach((it,i)=>{
    const r=txt(8,2+i*rowH,it,{size:15,w:w-24,color:COL_NAME,parent:sc});
    r.classList.add('dlg');
    const b=hot(2,i*rowH,w-8,rowH,it,()=>{d.close();onPick(i);},
      {parent:sc,touchRole:'normal',hover:on=>r.style.color=on?'#fff':COL_NAME,
       touchLabel:touchLabels?touchLabels[i]:undefined,touchOrder:i});
    b.classList.add('dlg');
  });
  dlgKeys(d,null,()=>out.click());
  buildTouch();
  if(window.PortraitText)PortraitText.overlay({kind:'text',title:'清單',compact:true,
    text:items.map((it,i)=>(i+1)+'. '+it).join('\n'),
    hint:'點下方按鈕選擇'}); /* 豎版大文字框對應顯示（追加） */
}
const fmt=n=>Number(n).toLocaleString('zh-Hant');

/* ---------- 開場影片（D01/D02：無可見按鈕；點擊開始/跳過為瀏覽器追加，推定） ---------- */
function showBoot(){
  clearScreen('boot');rect(0,0,640,480,'#000');
  /* 0x404790：影片以原始尺寸置中（400x300 → 120,90），不拉伸、無 poster */
  const v=el('video',120,90,400,300);v.playsInline=true;
  v.src=A('start','mp4');
  let started=false,done=false;
  const goMenu=()=>{if(done)return;done=true;v.pause();showMenu();};
  v.onended=goMenu;
  v.onerror=goMenu; /* 影片缺檔/解碼失敗直接進主選單，不卡黑畫面 */
  const start=()=>{
    if(started){goMenu();return;} /* 播放中點擊跳過（推定，U01） */
    if(!settings.anim){goMenu();return;}
    started=true;
    /* 已有使用者手勢仍播不了（缺檔/格式）→進主選單，不無限重試 */
    v.play().catch(()=>goMenu());
  };
  hot(0,0,640,480,'開始遊戲',start,{touchLabel:'開始遊戲'});
  if(!settings.anim){goMenu();return;} /* 動畫關閉不播開場（gating 推定） */
  /* 嘗試自動播放；瀏覽器擋下時等點擊（不可見手勢）。
     CD 音樂由主選單 handler 啟動（0x426f59 push 0），開場影片期間不播，
     避免與影片自身音軌重疊。 */
  if(settings.anim)v.play().then(()=>{started=true;}).catch(()=>{});
  buildTouch();
}

/* ---------- 主選單（A66/D03-D08） ---------- */
const MENU_BTNS=[['賭神之旅',277,93],['挑戰模式',254,127],['休閒模式',228,163],
                 ['功能選項',202,197],['離開遊戲',178,233]];
let optionsOpen=false;
function showMenu(){
  clearScreen('menu');optionsOpen=false;
  img('mainmenu',0,0,640,480);
  /* 右側人物條（0x4272be）：x=506 清 134x480，每100 tick 換相位、
     每300 tick 換人（5人洗牌）、phase5 畫 m-backg；相位字元 a-b-c-b-a 推定，
     tick 速率未解以 900ms/相位推定。功能選項展開時停止（[0x487d44]!=0）。 */
  const strip=img('m-backg',506,0,134,480);
  const order=[1,2,3,4,5].sort(()=>Math.random()-0.5);
  const phases=['a','b','c','b','a',null];let tickN=0;
  const drawStrip=()=>{
    if(optionsOpen)return;
    const phase=Math.floor(tickN/100)%6,person=order[Math.floor(tickN/300)%5];
    strip.src=phases[phase]?A('m-g0'+person+phases[phase]):A('m-backg');
  };
  drawStrip();
  if(settings.anim)every(900,()=>{tickN+=100;if(tickN>2999){tickN=0;
    order.sort(()=>Math.random()-0.5);}drawStrip();});
  /* Build 號公式（0x427104）：day+372*(year-1980)+100*month-7596；
     以 PE 時間戳 1998-10-22 計得 122（檔案日期未證實，推定） */
  txt(30,463,STR(1064).replace('%d',122),{size:15,color:COL_VER});
  /* m-dice 五骰（0x4272be）：座標表 x 0x479420=[230,205,180,155,130]、
     y 0x479438=[90,125,160,195,230]，30x31 FLC；hover 中跳過未實作 */
  [230,205,180,155,130].forEach((x,i)=>{
    const v=el('video',x,90+i*35,30,31);v.muted=true;v.loop=true;
    v.playsInline=true;v.src=A('m-dice-alpha','webm');
    if(settings.anim)v.play().catch(()=>{});
  });
  sceneMusic(0);
  if(musicLock&&settings.music&&curTrack&&musicEl.paused)
    musicEl.play().catch(()=>{}); /* 結束畫面返回時恢復鎖定曲 */
  const hovers=MENU_BTNS.map((b,i)=>{
    const s=sprite('mainhots',b[1],b[2],150,30,i*30,150);
    s.style.display='none';return s;
  });
  const acts=[showRpgMenu,showSeries,enterLeisure,
    ()=>{hovers.forEach(h=>h.style.display='none');openOptions(hots);},askExit];
  const hots=MENU_BTNS.map((b,i)=>hot(b[1],b[2],150,30,b[0],()=>{
    if(optionsOpen)return;
    if(i<3)sfx('start'); /* 索引音效1=start（主迴圈0x426e61，選模式後播） */
    acts[i]();
  },{hover:on=>{if(!optionsOpen)hovers[i].style.display=on?'block':'none';},
     touchRole:i===4?'danger':'normal',touchOrder:i}));
  buildTouch();
}
function askExit(){
  confirmBox(STR(1000),()=>{
    musicEl.pause();pendingOffset=null;
    /* 保留 curTrack/musicLock：HTML 結束畫面點回主選單時恢復原曲/鎖定
       （原版結束即關程式，返回為追加適配） */
    clearScreen('exit');rect(0,0,640,480,'#000');
    txt(170,225,STR(1009),{size:18,w:300,align:'center'});
    hot(0,0,640,480,'回主選單',showMenu); /* HTML 結束畫面點擊返回為追加 */
    buildTouch();
  });
}
/* 功能選項：主選單右側展開（A67/D07-D11），subhots 原圖七列 */
const OPT_ROWS=[
  ['動畫控制','anim',1001,1002],['音效控制','sfx',1005,1006],
  ['音樂控制','music',1003,1004],['語音控制','voice',1007,1008],
  ['發牌速度','fast',1052,1053],['狀況對話','tableTalk',1054,1055]];
const OPT_Y=[210,243,277,309,343,376,410];
function openOptions(menuHots){
  if(optionsOpen)return;optionsOpen=true;
  menuHots.forEach(b=>{b.disabled=true;b.dataset.noTouch='1';});
  /* 展開動畫 m-butt.flc 於 (525,210) 113x227（0x42768f） */
  if(settings.anim){
    const v=el('video',525,210,113,227);v.muted=true;v.playsInline=true;
    v.src=A('m-butt-alpha','webm'); /* 洋紅色鍵預轉透明 */v.play().catch(()=>{});
    v.onended=()=>v.remove();after(2500,()=>v.remove());
  }
  const rows=[];
  for(let i=0;i<7;i++){
    const s=sprite('subhots',525,OPT_Y[i],113,27,i*27,189);rows.push(s);
  }
  const close=()=>{showMenu();};
  OPT_ROWS.forEach((o,i)=>{
    const b=hot(525,OPT_Y[i],113,27,o[0],()=>{
      const cur=settings[o[1]];
      /* 發牌速度字串語意：1052 加速/1053 恢復正常，與開關方向相反，照原字串 */
      const msg=o[1]==='fast'?(cur?STR(1053):STR(1052)):(cur?STR(o[2]):STR(o[3]));
      confirmBox(msg,()=>{
        settings[o[1]]=!cur;saveSettings();
        if(o[1]==='music'){if(settings.music){musicLock=false;pendingOffset=null;
            if(curTrack&&musicEl.paused)musicEl.play().catch(()=>{});
            else sceneMusic(0);}
          else{musicEl.pause();curTrack=0;pendingOffset=null;}}
        if(o[1]==='anim'){ /* 立即作用於主選單骰子/展開動畫（gating 推定） */
          canvas.querySelectorAll('video').forEach(v=>{
            if(settings.anim)v.play().catch(()=>{});else v.pause();});}
        b.dataset.touchLabel=o[0]+'：'+(o[1]==='fast'
          ?(settings.fast?'加速':'正常'):(settings[o[1]]?'開':'關'));
        buildTouch(); /* 豎版大按鈕標籤同步最新開/關狀態 */
      });
    },{hover:on=>rows[i].style.backgroundPosition='0 '+(-(i*27))+'px',
       onRight:o[1]==='music'?e=>openCdList(e):null,
       touchRightLabel:o[1]==='music'?'選擇CD曲目':undefined,touchOrder:i,
       touchLabel:o[0]+'：'+(o[1]==='fast'
         ?(settings.fast?'加速':'正常'):(settings[o[1]]?'開':'關'))});
    b.dataset.opt=o[1];
  });
  hot(525,OPT_Y[6],113,27,'回主選單',close,
    {});
  buildTouch();
}
const cdDur={};
function openCdList(e){ /* 右鍵音樂控制開 CD 列表（D10；handler 0x432500，
     文字色 [0x487df8]；清單位置滑鼠座標推定，寬140推定） */
  const cp=canvasPoint(e)||{x:375,y:250};
  if(!settings.music)return;
  const items=[];for(let t=2;t<=12;t++)items.push(t+'');
  listBox('',items.map(t=>t.padStart(2,'0')),cp.x,cp.y,280,i=>{
    musicLock=true;playTrack(i+2); /* 手動選曲鎖定 */
  },null,items.map(t=>'CD曲目'+t.padStart(2,'0')));
  /* 補上曲目時長（格式推定） */
  items.forEach((t,i)=>{
    const a=new Audio(A(String(+t).padStart(2,'0'),'opus'));
    a.onloadedmetadata=()=>{
      const mm=String(Math.floor(a.duration/60)).padStart(2,'0');
      const ss=String(Math.floor(a.duration%60)).padStart(2,'0');
      /* 原版格式 "%2d) %02d:%02d (%02d:%02d)"（曲號/長度/起始）；
         起始以各曲時長累計推定（不含資料軌偏移，推定明標） */
      cdDur[+t]=a.duration;
      let acc=0;const starts={};
      for(let k=2;k<=12;k++){starts[k]=acc;acc+=cdDur[k]||0;}
      canvas.querySelectorAll('.txt').forEach(e=>{
        const m=/^(\d\d)(?:\)|$)/.exec(e.textContent);
        if(!m||!cdDur[+m[1]])return;
        const d=cdDur[+m[1]],st=starts[+m[1]];
        const f=v=>String(Math.floor(v/60)).padStart(2,'0')+':'+
          String(Math.floor(v%60)).padStart(2,'0');
        e.textContent=m[1]+') '+f(d)+' ('+f(st)+')';
      });
      canvas.querySelectorAll('button.hot.dlg').forEach(e=>{
        if(e.dataset.label===t.padStart(2,'0'))
          e.dataset.touchLabel='CD曲目'+t.padStart(2,'0')+'（'+mm+':'+ss+'）';});
      buildTouch();
    };
  });
}

/* ---------- HUD（A48-A56）：panel/photo/attrib/pnltime 原圖＋程式繪條繪字 ---------- */
const ATTR_NAMES=['智能','敏捷','透視','預知','念力','體力'];
function drawBars(attrib,cur){
  const xs=[112,112,112,242,242,242],ys=[414,437,460,414,437,460];
  const spec=new Image();spec.src=A('spectrum');
  const pending=[];
  for(let i=0;i<6;i++){
    const max=Math.max(attrib[i],1),ratio=Math.min(1,cur[i]/max);
    const w=Math.floor(cur[i]*84/max);
    if(w<=0)continue;
    const c=el('canvas',xs[i],ys[i],84,6);c.width=84;c.height=6;
    const draw=()=>{const g=c.getContext('2d');
      /* spectrum 公式（E：0x446f50）：逐欄索引=floor(floor(max*col/84)/100)，
         顏色依屬性最大值絕對值、與剩餘比例無關；cur 只決定長度 */
      for(let col=0;col<w;col++){
        const sx=Math.min(99,Math.floor(Math.floor(max*col/84)/100));
        g.drawImage(spec,sx,i,1,1,col,0,1,6); /* 列=row（E01） */
      }};
    pending.push(draw);
  }
  if(spec.complete&&spec.naturalWidth)pending.forEach(d=>d());
  else spec.onload=()=>pending.forEach(d=>d());
}
function drawHud(o){ /* o:{photo,attrib,cur,dateText,cashText} */
  img('panel',0,400,640,80);
  img(o.photo||'photo',5,405,64,70);
  if(o.attrib){img('attrib',72,406,259,68);drawBars(o.attrib,o.cur||o.attrib);}
  img('pnltime',456,405,174,67);
  const center=(s,y)=>{txt(484,y,s,{size:15,w:108,align:'center',color:COL_NAME,fit:true});};
  if(o.dateText)center(o.dateText,420);
  if(o.cashText)center(o.cashText,443);
}
const rpgDateText=()=>STR(2000).replace('%d',rpg.date.y-1911).replace('%d',rpg.date.m).replace('%d',rpg.date.d);
function fmtCashHud(n){ /* 0x441080：%s%ld元／萬%ld元／萬元／億%ld萬元／億元 */
  const neg=n<0,v=Math.abs(Math.trunc(n));let t;
  if(v>=100000000){const yi=Math.floor(v/100000000),wan=Math.floor(v%100000000/10000);
    t=(v%100000000&&yi<100)?yi+'億'+wan+'萬元':yi+'億元';}
  else if(v>=10000){const wan=Math.floor(v/10000);
    t=(v%10000&&wan<100)?wan+'萬'+(v%10000)+'元':wan+'萬元';}
  else t=v+'元';
  return (neg?'-':'')+t;
}
function drawRpgHud(){
  drawHud({photo:'photo',attrib:rpg.attrib,cur:rpg.cur,
    dateText:rpgDateText(),cashText:STR(2001)+fmtCashHud(rpg.cash)});
}

/* ---------- 休閒大廳（A68/D12-D18） ---------- */
const leisure={cash:null,name:'杜柏紳'};
const ROC_GAMES=[0,9,7,11,16,12,15,8,2]; /* 場所24賭局 id 陣列 */
function enterLeisure(){ /* 入口只設一次金錢（D15） */
  leisure.cash=1000000;showLeisure();
}
function showLeisure(){
  clearScreen('leisure');
  /* 上方場景（E：0x447d40 sprintf house%02d，場所24 f330=24） */
  img('house24',0,0,640,400);
  img('roc',0,400,640,80);
  txt(457,419,leisure.name,{size:15,w:115,color:COL_NAME,fit:true});
  txt(457,447,fmt(leisure.cash),{size:15,w:115,color:COL_NAME,fit:true});  sceneMusic(3);
  ROC_GAMES.forEach((g,i)=>{
    hot(5+i*50,405,39,70,D.games[g],
      ()=>enterGamble(g,'leisure'),
      /* 右鍵原版為賭局資訊框（0x42a4d0），非 HELP 圖；豎版補資訊大按鈕 */
      {onRight:e=>showGambleInfo(g,e),touchOrder:i,
       touchRightLabel:D.games[g]+'・說明'});
  });
  hot(585,405,39,70,'銀行',showBank,{touchOrder:60});
  hot(270,170,100,50,'登錄姓名',()=>showNameInput({
    panel:'roclog',panelY:122,btnY:261,initial:leisure.name,
    onOk:n=>{leisure.name=n;showLeisure();},onCancel:showLeisure}),
    {touchOrder:61,touchLabel:'更改姓名'});
  hot(0,100,100,250,'離開',()=>confirmBox(STR(1000),showMenu));
  hot(520,40,60,260,'賭局清單',e=>{
    /* 清單寬120、位置用滑鼠座標（0x452731→0x429e30）；無滑鼠時推定 */
    const p=canvasPoint(e);
    listBox('',ROC_GAMES.map(g=>D.games[g]),
      p?p.x:460,p?p.y:90,120,i=>enterGamble(ROC_GAMES[i],'leisure'));
  },{touchOrder:62});
  buildTouch();
}
function canvasPoint(e){
  if(!e||e.clientX==null)return null;
  const r=canvas.getBoundingClientRect(),s=r.width/640;
  return{x:Math.round((e.clientX-r.left)/s),y:Math.round((e.clientY-r.top)/s)};
}
function showGambleInfo(g,e,amt){ /* 0x42a4d0/0x42a560：寬150，名稱白字(10,10)；
     B2 +0x28最小/+0x2c最大：相等「基本數:」高60、最小>最大「基底:/每台:」、
     否則「最小注:/最大注:」高80（格式字串0x479658起）；位置滑鼠座標 */
  sfx('info'); /* 索引音效5=info.wav（0x417573） */
  /* 場所24金額 B4 f112/f180（gbdata）：撿紅點100/100、黑傑克100/5000、
     羅宋500/500、梭哈1000/20000、麻將500/500、接龍5000/5000、
     大老二1000/1000、輪盤100/2000、押寶100/5000 */
  const ROC_AMT={0:[100,100],9:[100,5000],7:[500,500],11:[1000,20000],
    16:[500,500],12:[5000,5000],15:[1000,1000],8:[100,2000],2:[100,5000]};
  const [mn,mx]=amt||ROC_AMT[g]||[0,0];
  const p=canvasPoint(e)||{x:245,y:200};
  const w=150,h=mn===mx?60:80;
  const x=Math.max(0,Math.min(p.x,640-w)),y=Math.max(0,Math.min(p.y,480-h));
  const d=dialogBase(w,h,x,y);
  const t1=txt(x+10,y+10,D.games[g],{size:15,color:'#fff'});t1.classList.add('dlg');
  const rows=mn===mx?['基本數: '+mn]:
    mn>mx?['基 底 : '+mn,'每 台 : '+mx]:['最小注: '+mn,'最大注: '+mx];
  rows.forEach((r,i)=>{
    const t=txt(x+10,y+30+i*20,r,{size:15,color:COL_NAME});t.classList.add('dlg');});
  const b=hot(0,0,640,480,'關閉',()=>d.close(),
    {touchRole:'secondary'});b.classList.add('dlg');
  /* 桌機點任意處關閉資訊框（原為 touchOnly，桌機點不掉） */
  buildTouch();
  if(window.PortraitText)PortraitText.overlay({kind:'text',title:'賭局資訊',
    text:D.games[g]+'\n'+rows.join('\n')}); /* 豎版大文字框對應顯示（追加） */
}
function enterGamble(g,mode){
  const minBet={0:100,9:100,7:500,11:1000,16:500,12:5000,15:1000,8:100,2:100}[g];
  if(mode==='leisure'&&minBet&&leisure.cash<minBet)
    return msgBox(STR(1014),showLeisure); /* 左鍵先檢查金錢（D14） */
  sfx('enter'); /* 索引音效2=enter.wav（進賭局/場所） */
  if(g===9)return startBj(mode);
  if(g===15)return startBig2(mode);
  if(g===8)return startRoulette(mode);
  if(g===2)return startYabao(mode);
  if(g===12)return startSoli(mode);
  if(g===13)return startDice13(mode);
  if(g===0)return startRed0(mode);
  if(g===11)return startShow11(mode);
  /* 其餘賭局未實作（U04）：先呈現原版說明圖，不自創假頁面 */
  showHelp(g,mode==='leisure'?showLeisure:()=>rpg.place>=0?showPlace(rpg.place):showTown());
}
const HELP_PAGES={0:3,1:5,2:3,3:2,4:3,5:1,6:3,7:6,8:5,9:8,10:5,11:6,12:3,13:2,14:1,15:4,16:9};
function showHelp(g,back){
  /* E：開窗 (80,60,480,320) 0x445b3c；handler 0x44d490 按鈕相對
     prev(445,215) close(445,245) next(445,275) 各25x25；
     helpbtn.bmp prev src y=0/next src y=50（hover+25 推定）、close=goball；
     PageUp 上一頁、PageDown 下一頁。 */
  clearScreen('help');rect(0,0,640,480,'#000');
  let page=1;
  const im=img('help'+String(g).padStart(2,'0')+'-1',80,60,480,320);
  const render=()=>{im.src=A('help'+String(g).padStart(2,'0')+'-'+page);};
  const prev=sprite('helpbtn',525,275,25,25,0,100);
  img('goball',525,305,25,25);
  const next=sprite('helpbtn',525,335,25,25,50,100);
  hot(525,275,25,25,'上一頁',()=>{if(page>1){page--;render();}},
    {hover:on=>prev.style.backgroundPosition='0 '+(on?-25:0)+'px',
     touchRole:'back',touchOrder:0});
  hot(525,305,25,25,'關閉',back,{touchRole:'secondary'});
  hot(525,335,25,25,'下一頁',()=>{if(page<HELP_PAGES[g]){page++;render();}},
    {hover:on=>next.style.backgroundPosition='0 '+(on?-75:-50)+'px',
     touchRole:'primary'});
  document.onkeydown=e=>{
    if(e.key==='PageUp'&&page>1){page--;render();}
    else if(e.key==='PageDown'&&page<HELP_PAGES[g]){page++;render();}
    else if(e.key==='Escape')back(); /* Esc 為追加適配 */
  };
  buildTouch();
}
function showBank(){ /* rocbank＋rocbankb（B19/D16）；存款/提款對應存讀檔為推定 */
  showLeisureBase();
  img('rocbank',139,118,362,244);
  const labels=['存檔','讀檔','返回'];
  labels.forEach((lb,i)=>{
    const s=sprite('rocbankb',139+49+i*87,118+118,86,47,i*94,282);
    hot(139+49+i*87,118+118,86,47,lb,()=>{
      if(i===2)return showLeisure();
      if(!leisure.name)return msgBox(STR(1043));
      rocSaveLoad(i===0);
    },{hover:on=>s.style.backgroundPosition='0 '+(-(i*94+(on?47:0)))+'px'});
  });
  buildTouch();
}
function showLeisureBase(){ /* 銀行面板疊在大廳上 */
  clearScreen('bank');img('house24',0,0,640,400);
  img('roc',0,400,640,80);
  txt(457,419,leisure.name,{size:15,w:115,color:COL_NAME,fit:true});
  txt(457,447,fmt(leisure.cash),{size:15,w:115,color:COL_NAME,fit:true});
}
function rocSlots(){ /* gbroc.sav 10 槽讀回防護：損壞槽位剔除、不崩潰 */
  let raw=[];try{raw=JSON.parse(localStorage.getItem('log2000_gbroc')||'[]');}
  catch(e){raw=[];}
  if(!Array.isArray(raw))return[];
  return raw.filter(s=>s&&typeof s==='object'&&
    typeof s.name==='string'&&s.name&&Number.isFinite(s.cash))
    .slice(0,10).map(s=>({name:s.name,cash:Math.max(0,Math.trunc(s.cash))}));
}
function rocSaveLoad(isSave){ /* gbroc.sav 10 槽，localStorage 適配（明標） */
  const slots=rocSlots();
  const items=slots.map(s=>s.name+' '+fmt(s.cash));
  if(isSave&&slots.length<10)items.push('>> 新紀錄 <<');
  /* 無紀錄時顯示空清單（點框外/取消返回），不借用「請先開戶」字串 */
  listBox('',items,180,110,280,i=>{
    if(isSave){slots[i]={name:leisure.name,cash:leisure.cash};
      if(!storeSet('log2000_gbroc',slots.slice(0,10)))
        return msgBox(STR(2026).replace('%s','gbroc.sav'),showBank);}
    else{leisure.name=slots[i].name;leisure.cash=slots[i].cash;}
    showLeisure();
  },showBank);
}

/* ---------- 姓名輸入（A10-A18/C30-C34）：注音查字 input.map ----------
   桌機鍵盤照標準注音鍵位；手機以觸控列「鍵盤輸入」追加（明標非原版）。 */
const ZY_KEYS={ /* 鍵 -> [slot,value,符號]（C31/C32） */
 '1':[0,1,'ㄅ'],'q':[0,2,'ㄆ'],'a':[0,3,'ㄇ'],'z':[0,4,'ㄈ'],'2':[0,5,'ㄉ'],
 'w':[0,6,'ㄊ'],'s':[0,7,'ㄋ'],'x':[0,8,'ㄌ'],'e':[0,9,'ㄍ'],'d':[0,10,'ㄎ'],
 'c':[0,11,'ㄏ'],'r':[0,12,'ㄐ'],'f':[0,13,'ㄑ'],'v':[0,14,'ㄒ'],'5':[0,15,'ㄓ'],
 't':[0,16,'ㄔ'],'g':[0,17,'ㄕ'],'b':[0,18,'ㄖ'],'y':[0,19,'ㄗ'],'h':[0,20,'ㄘ'],
 'n':[0,21,'ㄙ'],'u':[1,1,'ㄧ'],'j':[1,2,'ㄨ'],'m':[1,3,'ㄩ'],
 '8':[2,1,'ㄚ'],'i':[2,2,'ㄛ'],'k':[2,3,'ㄜ'],',':[2,4,'ㄝ'],'9':[2,5,'ㄞ'],
 'o':[2,6,'ㄟ'],'l':[2,7,'ㄠ'],'.':[2,8,'ㄡ'],'0':[2,9,'ㄢ'],'p':[2,10,'ㄣ'],
 ';':[2,11,'ㄤ'],'/':[2,12,'ㄥ'],'-':[2,13,'ㄦ'],
 ' ':[3,0,'ˉ'],'7':[3,1,'˙'],'6':[3,2,'ˊ'],'3':[3,3,'ˇ'],'4':[3,4,'ˋ']};
function showNameInput(o){
  clearScreen('name');rect(0,0,640,480,'#000');
  img(o.panel,160,o.panelY,320,242);
  let name=o.initial||'',slots=[0,0,0,0],glyphs=['','','',''],
      cands='',candPage=0,english=false,blink=true;
  const nameTxt=txt(225,o.panelY+108,'',{size:15,color:COL_NAME,w:195});
  const compBox=rect(160,372,80,24,'#000');
  const candBox=rect(240,372,190,24,'#000');
  const compTxt=txt(166,375,'',{size:15,color:COL_NAME});
  const candTxt=txt(246,375,'',{size:15,color:COL_NAME,w:182});
  function render(){
    nameTxt.textContent=name+(blink?'▌':'');
    compTxt.textContent=glyphs.join('');
    if(cands){
      const page=cands.slice(candPage*7,candPage*7+7);
      candTxt.textContent=[...page].map((c,i)=>(i+1)+c).join(' ');
    }else candTxt.textContent=english?STR(1097):STR(1057);
    /* 豎版大文字框與原面板姓名欄雙向同步（使用者追加，非原版）：
       大框輸入 onInput 回寫 name 再 render；桌機注音組字/候選
       顯示在副行，流程不變。 */
    if(window.PortraitText)PortraitText.show({kind:'name',
      title:'請輸入您的姓名',value:name,maxLength:9,
      sub:(glyphs.join('')?'注音：'+glyphs.join('')+'　':'')+candTxt.textContent,
      hint:'點文字框用手機鍵盤輸入，登錄取前4字',
      onInput:v=>{name=v;render();},onSubmit:()=>submit()});
  }
  every(1000,()=>{blink=!blink;render();}); /* A13：時間/1000 奇偶 */
  function lookup(){
    const key=(slots[0]*5+slots[3])*64+(slots[1]*16+slots[2]);
    cands=(window.ZHUYIN||{})[key]||'';candPage=0;render();
  }
  function clearComp(){slots=[0,0,0,0];glyphs=['','','',''];cands='';candPage=0;render();}
  function pick(i){
    const ch=cands[candPage*7+i];if(!ch)return;
    if([...name].length<9)name+=ch; /* handler 上限；RPG 送出再截 4 字（A06） */
    clearComp();
  }
  const okBtn=sprite('roclogbn',217,o.btnY,86,51,0,204);
  const lvBtn=sprite('roclogbn',338,o.btnY,86,51,102,204);
  hot(217,o.btnY,86,51,'登錄',()=>submit(),
    {hover:on=>okBtn.style.backgroundPosition='0 '+(on?-51:0)+'px'});
  hot(338,o.btnY,86,51,'離開',()=>o.onCancel(),
    {hover:on=>lvBtn.style.backgroundPosition='0 '+(on?-153:-102)+'px'});
  hot(0,430,120,44,'鍵盤輸入',()=>{ /* 手機追加適配 */
    if(window.PortraitText&&PortraitText.focusInput())return; /* 聚焦豎版大文字框 */
    const v=prompt('請輸入姓名',name);if(v!=null){name=v;render();}
  },{touchOnly:true});
  function submit(){
    const trimmed=[...name].slice(0,4).join(''); /* 最多 8 bytes＝4 中文字 */
    if([...trimmed].length<2)return msgBox('請輸入您的姓名');
    o.onOk(trimmed);
  }
  document.onkeydown=e=>{
    if(e.target&&e.target.id==='ptInput')return; /* 豎版大文字框輸入中（追加） */
    const k=e.key.toLowerCase();
    if(e.key==='Insert'){english=!english;clearComp();return;}
    if(e.key==='Enter')return submit();
    if(e.key==='Escape'){if(glyphs.join(''))clearComp();else o.onCancel();return;}
    if(e.key==='Backspace'){
      e.preventDefault();
      for(let i=3;i>=0;i--)if(slots[i]||glyphs[i]){slots[i]=0;glyphs[i]='';cands='';render();return;}
      name=[...name].slice(0,-1).join('');render();return;
    }
    if(cands&&/^[1-9]$/.test(k)){pick(+k-1);return;}
    if(e.key==='PageDown'||(e.key===' '&&cands)){
      e.preventDefault();
      candPage=(candPage+1)%Math.max(1,Math.ceil(cands.length/7));render();return;
    }
    if(e.key==='PageUp'&&cands){
      candPage=(candPage-1+Math.ceil(cands.length/7))%Math.ceil(cands.length/7);
      render();return;
    }
    if(english){if(/^[a-z0-9]$/i.test(e.key)&&[...name].length<9){name+=e.key;render();}return;}
    const zy=ZY_KEYS[k];if(!zy)return;
    e.preventDefault();
    slots[zy[0]]=zy[1];glyphs[zy[0]]=zy[2];
    if(zy[0]===3)lookup();else{cands='';render();}
  };
  render();buildTouch();
}

/* ---------- 賭神之旅開局（A01-A47） ---------- */
const now=new Date();
const rpg={name:'杜柏紳',attrib:[50,50,50,50,50,50],cur:[50,50,50,50,50,50],
  cash:2000,date:{y:now.getFullYear(),m:now.getMonth()+1,d:now.getDate()},
  birth:null,category:0,talkDone:false,place:-1,prevPlace:-1,flags:{},items:{},
  housesClosed:[],housesOwned:[],nextPerson:1,coupons:0,sceneVal:0,eventPart:null};
function showRpgMenu(){
  clearScreen('rpgmenu');rect(0,0,640,480,'#000');
  sceneMusic(1); /* 入口先切 RPG 音樂（A01） */
  img('rpgmenu',160,122,322,243);
  const b1=sprite('rpgbn',258,212,124,45,0,180);
  const b2=sprite('rpgbn',258,268,124,45,90,180);
  hot(258,212,124,45,'開始新遊戲',newGame,
    {touchRole:'normal',hover:on=>b1.style.backgroundPosition='0 '+(on?-45:0)+'px'});
  hot(258,268,124,45,'讀取進度',()=>rpgLoadList(showRpgMenu),
    {touchRole:'normal',hover:on=>b2.style.backgroundPosition='0 '+(on?-135:-90)+'px'});
  document.onkeydown=e=>{if(e.key==='Escape')showMenu();}; /* Esc 追加適配 */
  hot(0,430,120,44,'回主選單',showMenu,{touchOnly:true});
  buildTouch();
}
function newGame(){
  showNameInput({panel:'nameset',panelY:122,btnY:261,initial:'杜柏紳',
    onOk:n=>{rpg.name=n;showBirth();},onCancel:showRpgMenu});
}
function showBirth(){
  clearScreen('birth');rect(0,0,640,480,'#000');
  img('attrset',138,90,363,293);
  let saved=null;try{saved=JSON.parse(localStorage.getItem('log2000_birth')||'null');}
  catch(e){saved=null;}
  const v=saved||[now.getFullYear()-1931,now.getMonth()+1,now.getDate(),
                  1+Math.floor(Math.random()*24)]; /* 預設系統日期＋隨機時1-24（A26：rand(24)+1） */
  const ranges=[[0,99],[1,12],[1,31],[0,23]]; /* wrap 範圍（A27） */
  const xs=[[207,223],[264,280],[319,335],[372,388]];
  const digits=[];
  for(let i=0;i<4;i++)for(let j=0;j<2;j++)
    digits.push(txt(xs[i][j],199,'０',{size:15,color:'#fff'})); /* 0x402dc0 文字繪字，非點陣圖 */
  const render=()=>{v.forEach((n,i)=>{
    const s=String(n).padStart(2,'0');
    digits[i*2].textContent='０１２３４５６７８９'[+s[0]];
    digits[i*2+1].textContent='０１２３４５６７８９'[+s[1]];});
    if(window.PortraitText)PortraitText.show({kind:'text',
      title:'請輸入您的生辰八字',
      text:v[0]+'年'+String(v[1]).padStart(2,'0')+'月'+
           String(v[2]).padStart(2,'0')+'日'+String(v[3]).padStart(2,'0')+'時',
      hint:'點下方按鈕調整年月日時',compact:true});}; /* 豎版大文字框對應顯示（追加） */
  const arrowX=[[201,229],[262,290],[323,351],[384,412]];
  for(let i=0;i<4;i++)for(let dir=0;dir<2;dir++){
    const sp=sprite('roclog2a',arrowX[i][dir],233,28,37,dir*74,148);
    hot(arrowX[i][dir],233,28,37,['年','月','日','時'][i]+(dir?'加':'減'),()=>{
      v[i]+=dir?1:-1;const[lo,hi]=ranges[i];
      if(v[i]>hi)v[i]=lo;if(v[i]<lo)v[i]=hi;render();
    },{touchLabel:['年','月','日','時'][i]+(dir?'＋':'－'),touchOrder:i*2+dir,
      hover:on=>sp.style.backgroundPosition='0 '+(-(dir*74+(on?37:0)))+'px'});
  }
  const ok=sprite('roclog2b',216,278,86,48,0,192);
  const no=sprite('roclog2b',337,278,86,48,96,192);
  hot(216,278,86,48,'確定',()=>{
    const[y,m,d]=v;
    const feb=(y%4===0)?29:28; /* 0x402f20：民國年%4判2月天數（A28） */
    const maxD=m===2?feb:([4,6,9,11].includes(m)?30:31);
    if(d>maxD)return msgBox('錯誤日期，請重新輸入！'); /* A28 */
    localStorage.setItem('log2000_birth',JSON.stringify(v));
    rpg.birth=v.slice();showQuiz();
  },{hover:on=>ok.style.backgroundPosition='0 '+(on?-48:0)+'px'});
  hot(337,278,86,48,'放棄',showRpgMenu,
    {hover:on=>no.style.backgroundPosition='0 '+(on?-144:-96)+'px'});
  render();buildTouch();
}
/* 屬性生成（A29-A38）：基礎50＋問答120/題＋天干240＋地支180，體力取平均 */
const QUIZ_ATTR=[[0,2,3,1,4],[4,2,3,0,1],[2,1,4,0,3],[0,4,3,1,2],[1,0,4,3,2],
                 [1,0,3,4,2],[2,3,4,1,0],[3,0,1,2,4],[4,2,3,1,0],[2,3,0,1,4]];
const STEM_ATTR=[2,1,1,3,3,4,4,0,0,2],BRANCH_ATTR=[2,2,4,1,1,4,3,3,4,0,0,4];
const LICHUN=[[1,31],[2,19],[2,8],[1,29],[2,16],[2,4],[1,25],[2,13],[2,2],[1,22],
 [2,10],[1,30],[2,18],[2,6],[1,26],[2,14],[2,3],[1,23],[2,11],[2,1],
 [2,20],[2,8],[1,28],[2,16],[2,5],[1,24],[2,13],[2,2],[1,23],[2,10],
 [1,30],[2,17],[2,6],[1,27],[2,14],[2,4],[1,24],[2,11],[1,31],[2,19],
 [2,8],[1,27],[2,15],[2,5],[1,25],[2,13],[2,2],[1,22],[2,10],[1,29],
 [2,17],[2,6],[1,27],[2,14],[2,3],[1,24],[2,12],[1,31],[2,18],[2,8]];
const SOLAR=[[11,8,20,47],[12,8,13,8],[1,6,19,11],[2,5,6,10],[3,7,0,39],[4,6,6,5],
 [5,7,0,0],[6,7,4,38],[7,8,15,5],[8,9,0,44],[9,9,3,13],[10,9,18,15]];
function pillars(birth){
  const[year,month,day,hour]=birth,yearAdj=year+11;
  let yearP=(year+48)%60;
  const lc=LICHUN[yearAdj]||[0,0]; /* 完整表未解（U02），超出已還原範圍以(0,0)推定 */
  if(month<lc[0]||(month===lc[0]&&day<lc[1]))yearP=(yearP+59)%60;
  let g=(yearAdj+37)%60%5;g=g===0?4:g-1;
  let cand=(1+month+12*g)%60;
  const term=SOLAR[cand%12]; /* 節氣年偏移修正未解（U03），先以表值比較（推定） */
  const before=month<term[0]||(month===term[0]&&(day<term[1]||
    (day===term[1]&&hour<term[2])));
  if(before&&month===term[0])cand=(cand+59)%60;
  /* 回傳值依 A38 範例向量校正（95/09/26/16 月柱回傳9）；年偏移修正仍未解 U03 */
  const monthP=(cand+11)%12;
  const feb=yearAdj%4===0?29:28;
  const offs=[0,31,31+feb,62+feb,92+feb,123+feb,153+feb,184+feb,215+feb,
              245+feb,276+feb,306+feb];
  const ordinal=offs[month-1]+day;
  const yAdjDay=yearAdj===0?100:yearAdj;
  const dayP=(ordinal+Math.floor((yAdjDay-1)/4)+5*(hour+2))%60;
  let k=dayP%5;k=k===0?4:k-1;
  const hourP=(1+Math.floor((hour+1)/2)+12*k)%60;
  return[yearP,monthP,dayP,hourP];
}
function calcAttrib(birth,answers){
  const a=[50,50,50,50,50,0];
  answers.forEach((opt,q)=>{a[QUIZ_ATTR[q][opt]]+=120;});
  pillars(birth).forEach(p=>{
    a[STEM_ATTR[p%10]]+=240;a[BRANCH_ATTR[p%12]]+=180;});
  a[5]=Math.floor((a[0]+a[1]+a[2]+a[3]+a[4])/5);
  return a;
}
function showQuiz(){
  const answers=[];let q=0;
  const renderQ=()=>{
    clearScreen('quiz');rect(0,0,640,480,'#000');
    img('rpgask'+String(q).padStart(2,'0'),115,93,409,293);
    for(let i=0;i<5;i++){
      const sp=sprite('as_butt',170,160+i*40,53,36,0,72);
      hot(170,160+i*40,53,36,'選項'+(i+1),()=>{
        answers.push(i);q++;
        if(q<10)renderQ();else finishCreate(answers);
      },{hover:on=>sp.style.backgroundPosition='0 '+(on?-36:0)+'px',
         touchLabel:'第'+(i+1)+'個選項',touchOrder:i});
    }
    buildTouch();
    if(window.PortraitText)PortraitText.show({kind:'text',
      title:'問答・第'+(q+1)+'題（共10題）',
      text:'題目與選項在上方原圖，選項由上而下對應下方按鈕',
      hint:'點「第1個選項」至「第5個選項」作答',compact:true});
  };
  renderQ();
}
function finishCreate(answers){
  rpg.attrib=calcAttrib(rpg.birth,answers);
  rpg.cur=rpg.attrib.slice();rpg.cash=2000;rpg.category=0;rpg.talkDone=false;
  rpg.place=-1;rpg.prevPlace=-1;rpg.flags={};rpg.items={};
  rpg.housesClosed=[];rpg.housesOwned=[];rpg.nextPerson=1;
  rpg.coupons=0;rpg.sceneVal=0;rpg.eventPart=null;evCtx=null;
  rpg.toniBag=null;rpg.toniCnt=null;rpg.toolBag=null;rpg.xtoolBag=null;
  rpg.trainBag=null;rpg.toniUse=0;rpg.noSee=0;rpg.certLevel=0;
  rpg.examLevel=0;rpg.examCount=0;rpg.licenseMask=0;rpg.prevCategory=0;rpg.stock=null;
  rpg.date={y:now.getFullYear(),m:now.getMonth()+1,d:now.getDate()};
  showNight();
}
function showNight(){ /* 夜景（A40-A43）：rpgintro＋兩支 FLC 轉檔 mp4＋捲動字串5300-5351 */
  clearScreen('night');
  img('rpgintro',0,0,640,480);
  if(settings.anim){
    /* FLC 幀背景與 rpgintro 連續（量測同色），原版不透明貼上；
       舊 screen 混色+radial mask 造成矩形邊，皆刪除 */
    [[125,185,275,100,'rpgint01'],[60,338,338,99,'rpgint02']].forEach(v=>{
      const e=el('video',v[0],v[1],v[2],v[3]);
      e.src=A(v[4],'mp4');e.loop=true;e.muted=true;e.playsInline=true;
      e.play().catch(()=>{});
    });
  }
  const lines=[];for(let i=5300;i<=5351;i++)lines.push(STR(i));
  const box=rect(410,30,220,420,'transparent');box.style.overflow='hidden';
  const inner=el('div',0,420,220,null,box);inner.style.position='absolute';
  lines.forEach(s=>{const t=document.createElement('div');
    t.textContent=s||'　';t.style.height='20px';t.style.fontSize='15px';t.style.whiteSpace='nowrap';
    t.style.color='#fff';inner.appendChild(t);});
  let y=420,done=false,speed=3; /* 0x42d3e0：2px/tick；tick速率未解，60px/s推定 */
  const contBtn=hot(0,0,640,480,'繼續',()=>{if(done)startOpeningEvent();},
    {disabled:true});
  every(50,()=>{
    y-=speed;inner.style.top=y+'px';
    if(y<=-lines.length*20+420&&!done){done=true;
      contBtn.disabled=false;buildTouch();}
  });
  hot(0,430,140,44,'快轉',()=>{speed=24;},{touchOnly:true}); /* 追加適配，非原版 */
  buildTouch();
  if(window.PortraitText)PortraitText.show({kind:'text',title:'開場',
    text:lines.filter(s=>s&&s.trim()).join('\n'),
    hint:'捲字播完後點「繼續」'}); /* 豎版大文字框對應顯示（追加） */
}

/* TALK00 第12、5-11段原文（C 附錄A；第1-4段在 gamedata.js） */
const TALK_EXTRA={
 '12':[[2,'(歐伯伯傳了我幾手技術，要怎麼用呢？這個城市這麼大....)']],
 '5':[[1,'這兒就是夜市生意最好的賭攤，裡面玩的差不多都是「武賭」，像押寶、喜巴拉、推筒子這些的。'],
      [2,'為什麼只有「武賭」呢？'],
      [1,'你看看他這麼小的一個場子，如果要打麻將的話，開兩桌豈不就滿了？'],
      [1,'所以就放幾張桌子，讓大家一起賭，而且像喜巴拉、押寶這些玩意也沒有什麼回合和時間的限制，這樣撈錢比較快嘛！'],
      [2,'哦，我懂了....啊！牆上掛的這張瑪莉蓮夢露的海報好像已經很久了哦？'],
      [1,'呵呵，那是這場子的「守護神」。據場主阿標告訴俺，自從他貼了這張海報後，生意一直不錯，也不知是真是假...'],
      [2,'哦，原來如此....咱們再到別處看看吧！']],
 '6':[[1,'和夜市差不多的地方，是咱們這廟口的場子，玩的也差不多是「武場」，去看看吧！'],
      [2,'史伯請帶路！']],
 '7':[[2,'看起來和夜市差不多嘛！這門面倒像個監牢一樣！'],
      [1,'呵呵，本來這兒是沒有窗戶的，只是場主阿忠為了要讓路人看到裡面熱鬧的樣子，所以就打了一個窗戶，加了鐵條倒還真像監牢哩！'],
      [2,'裡面都賭些什麼呢？'],
      [1,'大部份和夜市一樣，只是賭注大些就是了。'],
      [1,'這兒也有玩天九牌的，一到晚上，什麼「地槓」，「梅花」聲音不絕於耳，還挺熱鬧的！'],
      [2,'天九牌？我倒不會玩....'],
      [1,'$1$老弟，如果想要靠「賭」字混出一點名堂，那你就得學會全部的賭術，不能只會個一、兩樣....對了，你學過哪些賭技啊？'],
      [2,'我！...我只有學過一些初淺的而已，像是透視術、換牌術，還有念力和預知力等等，不過還學得不太好就是了...'],
      [1,'什麼！你已經學會這麼多東西了？那你只要勤加上場，多下功夫，一定可以學得更好。'],
      [2,'希望如此....對了，是不是還有其它便宜的場子呢？'],
      [1,'咱們現在的賭資，大概還夠進「十方賭坊」的大門，順便去看看好了，走吧！']],
 '8':[[2,'「十方賭坊」，聽起來蠻像職業賭坊的名字？'],
      [1,'沒錯，這兒開得比較像樣的便宜場子就只有「十方賭坊」。'],
      [1,'它和「百樂」、「千秋」、「萬勝」是一脈相傳的職業賭坊，初入賭壇的人不可不去！'],
      [2,'哦，咱們去看看吧！']],
 '9':[[2,'嗯....看起來氣派多了！'],
      [1,'是啊，和俺的休閒中心比起來是順眼多了，而且進場門檻也很低，只要一千塊就可以進來玩幾把了！'],
      [2,'史老伯，這兒都賭些什麼呢？'],
      [1,'哦，這兒最有名的是「二十一點」的檯子。'],
      [1,'這兒好歹也是個比較專業的賭坊，賭資可以下大一點，也不必像到夜市一樣，大熱天還只開電扇....'],
      [2,'(看來這兒比較像個樣兒)...史伯，還有沒有別的地方可以看啊？'],
      [1,'有是有，不過俺今天身上沒有銀子，你要知道，賭坊是認錢不認人的...'],
      [1,'像「賭友聯誼社」就得準備五千塊才能進場，比「十方」高一檔的「百樂賭坊」，身上沒有一萬塊也進不去。'],
      [1,'這些地方都有些新奇的玩意兒，只是俺老史一年也去不了兩三次就是了....'],
      [2,'哦，看來要進這些賭坊還得好好掙點錢才成....'],
      [1,'可不是！....今天看看就好，咱們走吧！']],
 '10':[[2,'對了，史伯，這兒有沒有賣賭具的地方啊？'],
      [1,'有是有，不過價錢可都不低就是，像「賭具反斗城」就有買賣各種出千的道具。'],
      [1,'「賭徒酒店」也有賣一些補充體力的東西，有空你也可以去看看....對了，$1$老弟，你住哪裡啊？'],
      [2,'我....我才來這兒，還沒地方住哩！這兒可有什麼旅店嗎？'],
      [1,'這兒有個便宜的自助旅社，一晚五百塊可以打發，不過睡起來不大舒服就是了。'],
      [2,'五百塊我還付得起，能不能請史伯帶我去自助旅社呢？我身上帶一大堆行李不大方便哩！'],
      [1,'好吧，可惜俺那兒只有一張硬板小床，給俺這種老骨頭自己睡還可以，可也沒法子招待你了....咱們走吧！']],
 '11':[[1,'就是這裡了，雖然有些髒亂，不過還可以湊和著住就是了，像你這種出外打拼，居無定所的賭徒，最重要的就是保持好體力。'],
      [1,'雖然賭博的運動量不是很大，可是體力不濟的時候，什麼賭技都不太容易發揮出來，所以充份的休息也是很重要的。'],
      [2,'說得也是，光是逛場子，壓馬路就已經很累人了，更何況上桌賭博！'],
      [1,'時候也不早了，俺還得回去應付那些三姑八婆哩！改天再聊好了，常來坐坐啊！'],
      [2,'好的，謝謝史伯，再見！'],
      [2,'(身上只有這些錢，可得好好盤算盤算怎麼花了....)']]};
function talkLines(seg){
  if(TALK_EXTRA[seg])return TALK_EXTRA[seg].map(l=>({who:l[0],text:l[1]}));
  return D.talk00[seg]||[];
}
function substName(s){ /* 0x404000/0x4043d0：複姓表4001/4002判姓長，
   $0$全名 $1$暱稱（名剩1字加「阿」4000）$2$姓；2字名一律單姓 */
  const chars=[...rpg.name];
  const compound=chars.length>2&&
    (STR(4001)+STR(4002)).includes(chars.slice(0,2).join(''));
  const surname=chars.slice(0,compound?2:1).join('');
  const given=chars.slice(compound?2:1).join('');
  const nick=[...given].length===1?STR(4000)+given:given;
  return s.replaceAll('$0$',rpg.name).replaceAll('$1$',nick)
          .replaceAll('$2$',surname);
}
const SCENES=['scene11','scene21','scene31','scene41'];
function townBase(category){
  clearScreen('town');
  img(SCENES[category]||'scene11',0,0,640,400); /* 場景640x400不拉伸（A44） */
  drawRpgHud();
}
function dialogBox(who,text,onNext,choice){
  /* 選擇題（E：0x41ee00）：備份/變暗區 (120,165)，寬=120+8*問句bytes、
     高=max(150,(選項數+2)*24)；變暗比例量測約0.4 → rgba(0,0,0,.6)；
     頭像 100x150 於 (120,165)；問句白字 (220,170)；
     選項鈕寬=20+8*bytes、高24，絕對 (225,210)/(292,210)。
     一般對話框體公式未追完，沿用同寬高推定；主角頭像未解，photo 置中推定。 */
  const str=substName(text);
  /* 固定尺寸（使用者追加適配）：原版寬依問句、高依選項數變動，
     改固定 400x150 於 (120,165)，文字/選項超過容量框內捲軸，
     繼續按鈕固定右下角不跑位。 */
  const w=RPG_DLG_W,h=RPG_DLG_H;
  rect(120,165,w,h,'rgba(0,0,0,.6)');
  const pid=who===1?4:who===2?20:who; /* 開局舊編碼1老史/2玩家；EVENT/TALK為人物id */
  sprite('people'+(Math.floor(pid/16)+1),120,165,100,150,(pid%16)*150,2400);
  /* 0x447170：圖集people{pid/16+1}、格(pid%16)*150、100x150 */
  if(choice){
    scrollText(220,170,w-110,36,str,{color:'#fff'});
    const sc=el('div',220,210,w-110,98);sc.className='dlg-scroll';
    let bx=5,by=0;
    choice.options.forEach((op,i)=>{
      const bw=20+8*byteLen(op);
      if(bx+bw>w-115&&bx>5){bx=5;by+=32;} /* 選項多時換列，區內捲軸 */
      rect(bx,by,bw,24,'rgba(0,0,0,.55)',sc);
      const t=txt(bx,by+4,op,{size:15,w:bw,align:'center',color:COL_YEL,parent:sc});
      hot(bx,by,bw,24,op,()=>choice.onPick(i),
        {parent:sc,touchRole:'normal',hover:on=>t.style.color=on?'#fff':COL_YEL});
      bx+=bw+15;
    });
  }else{
    const stx=scrollText(220,170,w-110,h-48,str,{color:'#fff'});
    let downY=null; /* 點文字區繼續；拖曳捲動不觸發 */
    stx.addEventListener('pointerdown',e=>downY=e.clientY);
    stx.addEventListener('pointerup',e=>{
      if(downY!=null&&Math.abs(e.clientY-downY)<6&&onNext)onNext();downY=null;});
    hot(120,165,w,h,'下一句',onNext,{noTouch:true}); /* 點框任意處繼續 */
    /* 繼續按鈕固定右下角（座標恆定，追加適配明標） */
    rect(120+w-88,165+h-36,80,28,'rgba(0,0,0,.55)');
    txt(120+w-88,165+h-30,'下一句 ▶',{size:15,w:80,align:'center',color:COL_YEL});
    hot(120+w-88,165+h-36,80,28,'下一句',onNext);
  }
  buildTouch();
  if(window.PortraitText)PortraitText.show({kind:'text',
    title:choice?'請選擇':'對話',text:str,
    hint:choice?'點下方按鈕選擇':'點「下一句」繼續'});
  /* 豎版大文字框對應顯示對話文字（使用者追加，非原版） */
}
function playTalk(seg,category,done){
  const lines=talkLines(String(seg));let i=0;
  const step=()=>{
    townBase(category);
    if(i>=lines.length)return done();
    const line=lines[i++];
    dialogBox(line.who,line.text,step);
  };
  step();
}
function startOpeningEvent(){ /* EVENT person1（C01-C20） */
  sceneMusic(8); /* RPG 事件音樂群組（A63） */
  townBase(0);
  dialogBox(2,'經過短暫的密集訓練之後，$0$學到了一些基本的賭技。',()=>{
    playTalk(12,0,()=>{
      townBase(0);
      dialogBox(1,'小兄弟，你是初來此地的嗎？',null,{
        options:['是的','不是'],
        onPick:i=>{ if(i===1){rpg.talkDone=true;rpg.nextPerson=2;showTown();}
                     else openingTour(); }});
    });
  });
}
function openingTour(){ /* 是的：TALK00 第1-11段＋大老二五局（C07-C19） */
  const seq=[
    [1,0],[2,1],'big2',[3,1],[4,0],[5,1],[6,0],[7,1],[8,0],[9,1],[10,0],[11,1]];
  let i=0;
  const next=()=>{
    if(i>=seq.length){rpg.talkDone=true;rpg.category=0;rpg.nextPerson=2;return showTown();}
    const s=seq[i++];
    if(s==='big2')return startBig2('rpg-opening',5,next);
    playTalk(s[0],s[1],next);
  };
  next();
}
/* ---------- 第三輪 RPG 推進（證據見 work_game3/rpg/evidence.md） ----------
   場所清單/矩形：gbdata 表頭 4 組×6（0x4284d5）＋B4 +20..+32 矩形；
   進入檢查 0x42a0b0；方向鈕 0x42852c（左0,0,50,200／右590,0,50,200）；
   場景圖命名 0x447e10 scene{類別+1}{等級}，等級依 state+0x1a8 分級。 */
const R3=window.RPG3||{places:[],placeGroups:[],event00:{headers:[],parts:[]},talks:{},series:[],items:{}};
function sceneGrade(v){return v<10?1:v<30?2:v<40?3:4;} /* 0x447e1f 分級 */
function townSceneName(cat){return 'scene'+(cat+1)+sceneGrade(rpg.sceneVal||0);}
function placeById(id){return R3.places.find(p=>p.id===id);}
function canEnterPlace(p){ /* 0x42a0b0：f8>=0 且型別!=1 須現金>=f8，否則字串1014；
  f8<0 特殊資格（state+0x364/+0x36c 未解）失敗字串1010，不自創資格來源 */
  if(p.threshold>=0){ if(p.type===1)return{ok:true};
    return rpg.cash>=p.threshold?{ok:true}:{ok:false,msg:STR(1014)}; }
  const need=-p.threshold; /* 0x42a0b0：need<10比state+0x364、否則+0x36c */
  const have=need<10?(rpg.certLevel||0):(rpg.examCount||0); /* +0x364／+0x36c（0x42a0b0） */
  const needLv=need<10?need:need-10;
  if(have<needLv)return{ok:false,msg:STR(1010)};
  if(p.id===22&&rpg.cash<100000000)return{ok:false,msg:STR(2033)};
  return{ok:true};
}
function showTown(){
  clearScreen('town');
  img(townSceneName(rpg.category),0,0,640,400); /* 原圖640x400（A44） */
  drawRpgHud();sceneMusic(1);
  (R3.placeGroups[rpg.category]||[]).forEach(id=>{
    const p=placeById(id);if(!p||!p.w)return;
    hot(p.x,p.y,p.w,p.h,p.name,()=>enterPlace(id),
      {hover:on=>{if(on)sfx('menu');}});
  });
  const turn=dir=>{rpg.prevCategory=rpg.category;rpg._evPrev={cat:1,val:rpg.category};
    rpg.category=(rpg.category+dir)%4;
    if(tryEventChain(-1))return; /* 0x4286f8 arg=-1 */
    showTown();
    if(tryEventChain(1))return; /* 0x428727 arg=1（重繪後） */
  };
  hot(0,0,50,200,'左',()=>turn(3),{touchLabel:'上一區場所',touchOrder:50});
  hot(590,0,50,200,'右',()=>turn(1),{touchLabel:'下一區場所',touchOrder:51});
  hot(6,405,70,70,'系統',showSysMenu,{touchOrder:60,touchLabel:'系統選單'}); /* 0x445c02 w=70 */
  hot(72,406,260,70,'屬性',()=>{
    msgBox(ATTR_NAMES.map((n,i)=>n+' '+rpg.cur[i]+'/'+rpg.attrib[i]).join('　'),showTown);
  },{touchOrder:61,touchLabel:'查看屬性'});
  buildTouch();
}
function enterPlace(id){
  const p=placeById(id);if(!p)return;
  if((rpg.housesClosed||[]).includes(id))return msgBox(STR(1067),showTown);
  const chk=canEnterPlace(p);
  if(!chk.ok)return msgBox(chk.msg,showTown); /* 原字串1010/1014 */
  sfx('enter');rpg.prevPlace=rpg.place;rpg.prevCategory=rpg.category;
  rpg._evPrev={cat:1,val:rpg.category};rpg.place=id;showPlace(id);
  tryEventChain(1);
}
function leavePlace(){ /* 離開場所回城鎮後檢查事件鏈（cond_arg=1，觸發點推定明標） */
  sfx('exit');window._rpgExit=null;
  rpg._evPrev={cat:2,val:rpg.place};
  rpg.prevPlace=rpg.place;rpg.place=-1;
  if(!tryEventChain(1))showTown();
}
function showPlace(id){
  const p=placeById(id);if(!p)return showTown();
  rpg.place=id;
  clearScreen('place'+id);
  const house='house'+String(id).padStart(2,'0');
  if(id!==15&&A(house))img(house,0,0,640,400); /* HOUSE原圖；house15原版缺檔 */
  else{img(townSceneName(rpg.category),0,0,640,400);}
  drawRpgHud();sceneMusic(1);
  txt(16,12,p.name,{size:20,color:'#ffe680',bold:true});
  if(p.type===1){ /* 旅館：字串2003每晚收費/回復，f8收費 f12回復（強推定） */
    txt(16,44,STR(2003).replace('%ld',fmt(p.threshold)).replace('%d',p.recover),
      {size:15,w:560});
    hot(16,330,120,40,'休息',()=>restAtHotel(p));
    hot(146,330,120,40,'存檔',()=>rpgSaveList(()=>showPlace(id)),{touchRole:'secondary'});
  }else if(p.games&&p.games.length){
    p.games.forEach((g,i)=>{
      const label=D.games[g]+(p.minBet[i]?'（下限'+fmt(p.minBet[i])+'）':'');
      hot(16,60+i*36,300,32,label,()=>enterPlaceGame(p,g,i),
        {onRight:e=>showGambleInfo(g,e,[p.minBet[i],p.maxBet[i]]),touchOrder:i,
         touchRightLabel:D.games[g]+'・資訊'});
    });
    txt(16,60+p.games.length*36+6,'右鍵／長按看賭局資訊',{size:13,color:'#ccc'});
  }else{
    txt(16,48,'此場所功能未解（無證據不自創）',{size:15,w:560});
  }
  hot(500,330,120,40,'離開',leavePlace);
  hot(6,405,50,70,'系統',showSysMenu,{touchOrder:60,touchLabel:'系統選單'});
  buildTouch();
}
function enterPlaceGame(p,g,i){
  const mn=p.minBet&&p.minBet[i],mx=p.maxBet&&p.maxBet[i];
  /* 進賭局先查資金（休閒 D14 同理推定至場所）：不足顯示原版字串1014 */
  if(mn&&rpg.cash<mn)return msgBox(STR(1014),()=>showPlace(p.id));
  sfx('enter');
  if(g===15)return startBig2('rpg-place',1,()=>showPlace(p.id),mn||undefined);
  if(g===9)return startBj('rpg',{minBet:mn,maxBet:mx,back:()=>showPlace(p.id)});
  if(g===8)return startRoulette('rpg',{minBet:mn,maxBet:mx,back:()=>showPlace(p.id)});
  if(g===2)return startYabao('rpg',{minBet:mn,maxBet:mx,back:()=>showPlace(p.id)});
  if(g===12)return startSoli('rpg',{base:mn,back:()=>showPlace(p.id)});
  if(g===13||g===0||g===11){ /* 第四輪：場所金額/回場所（gbdata B4） */
    const o={base:mn||undefined,maxBet:mx||undefined,back:()=>showPlace(p.id)};
    if(g===13)return startDice13('rpg',o);
    if(g===0)return startRed0('rpg',o);
    return startShow11('rpg',o);
  }
  showHelp(g,()=>showPlace(p.id)); /* 未實作賭局只呈原版HELP，不自創玩法 */
}
function advanceDate(days){ /* 曆法 0x41da00：月天數/閏年 year%4；42f870 逐日推進 */
  for(let k=0;k<(days||1);k++){
    const dim=[31,(rpg.date.y%4===0?29:28),31,30,31,30,31,31,30,31,30,31][rpg.date.m-1];
    rpg.date.d++;
    if(rpg.date.d>dim){rpg.date.d=1;rpg.date.m++;
      if(rpg.date.m>12){rpg.date.m=1;rpg.date.y++;}}
  }
}
function restAtHotel(p){ /* 收費/回復/日期+1；包宿折扣公式未解不自創 */
  confirmBox(STR(1000),()=>{
    if(rpg.cash<p.threshold)return msgBox(STR(1017),()=>showPlace(p.id));
    rpg.cash-=p.threshold;
    rpg.cur=rpg.cur.map((v,i)=>Math.min(rpg.attrib[i],v+p.recover));
    advanceDate(1);
    msgBox(STR(1018),()=>showPlace(p.id));
  },()=>showPlace(p.id));
}
function showSysMenu(e){ /* 0x429cf0：寬100、3項、位置滑鼠座標 */
  const p=canvasPoint(e)||{x:6,y:325};
  listBox('',['存檔','讀取','回主選單'],p.x,p.y,100,i=>{
    if(i===0){ /* 0x429dc7：僅旅館場所可存，否則字串1066 */
      const p=(window.place4?place4(rpg.place):placeById(rpg.place));
      if(!p||p.type!==1)return msgBox(STR(1066),()=>rpg.place>=0?showPlace(rpg.place):showTown());
      rpgSaveList(()=>showPlace(rpg.place));
    }
    else if(i===1)rpgLoadList(()=>rpg.place>=0?showPlace(rpg.place):showTown());
    else showMenu(); /* 0x429d66：直接送出離開，無確認框 */
  },()=>rpg.place>=0?showPlace(rpg.place):showTown());
}
/* 存檔：gbrpg.sav 10槽×1466B（0x431990 alloc 0x3944），標籤 %s%d/%d/%d
   姓名+賭國年/月/日（0x431aec）；localStorage適配明標，欄位完整保存 */
function rpgSlots(){ /* gbrpg.sav 10 槽讀回防護：結構損壞的槽位剔除 */
  let raw=[];try{raw=JSON.parse(localStorage.getItem('log2000_gbrpg')||'[]');}
  catch(e){raw=[];}
  if(!Array.isArray(raw))return[];
  const numArr=(a,n)=>Array.isArray(a)&&a.length>=n&&
    a.slice(0,n).every(v=>Number.isFinite(v));
  return raw.filter(s=>s&&typeof s==='object'&&
    typeof s.name==='string'&&s.name&&Number.isFinite(s.cash)&&
    s.date&&Number.isFinite(s.date.y)&&Number.isFinite(s.date.m)&&
    Number.isFinite(s.date.d)&&numArr(s.attrib,6)&&numArr(s.cur,6))
    .slice(0,10);
}
function slotLabel(s){return s.name+(s.date.y-1911)+'/'+s.date.m+'/'+s.date.d;}
function snapshotRpg(){return JSON.parse(JSON.stringify({
  v:3,name:rpg.name,attrib:rpg.attrib,cur:rpg.cur,cash:rpg.cash,date:rpg.date,
  birth:rpg.birth,category:rpg.category,talkDone:rpg.talkDone,place:rpg.place,
  prevPlace:rpg.prevPlace,flags:rpg.flags,items:rpg.items,
  housesClosed:rpg.housesClosed,housesOwned:rpg.housesOwned,
  nextPerson:rpg.nextPerson,coupons:rpg.coupons,sceneVal:rpg.sceneVal,
  eventPart:rpg.eventPart}));}
function restoreRpg(s){ /* 舊槽缺欄位以預設補齊，不丟棄 */
  const d={place:-1,prevPlace:-1,flags:{},items:{},housesClosed:[],housesOwned:[],
    nextPerson:2,coupons:0,sceneVal:0,eventPart:null,category:0,talkDone:true};
  Object.assign(rpg,d,JSON.parse(JSON.stringify(s)));
}
function rpgSaveList(back){
  const slots=rpgSlots();const items=slots.map(slotLabel);
  if(slots.length<10)items.push('>> 新紀錄 <<');
  listBox('',items,240,110,160,i=>{
    slots[i]=snapshotRpg();
    if(!storeSet('log2000_gbrpg',slots.slice(0,10)))
      return msgBox(STR(2026).replace('%s','gbrpg.sav'),back);
    back();
  },back);
}
function rpgLoadList(back){
  const slots=rpgSlots();
  /* 無存檔顯示空清單（點框外/取消返回），不自創訊息文字 */
  listBox('',slots.map(slotLabel),240,110,200,i=>{
    evCtx=null;restoreRpg(slots[i]);
    if(rpg.place>=0){
      const gi=R3.placeGroups.findIndex(g=>g.includes(rpg.place));
      if(gi>=0)rpg.category=gi;
      showPlace(rpg.place);
    }else showTown();
  },back);
}
/* ---------- EVENT 引擎子集（31指令表 work_step2/event/FINDINGS） ----------
   已實作 type 1,2,3,5(僅大老二/黑傑克),6,7,8,9,10,11,12,13,14,15,16,17,
   21,22,23,24,26,27,29；其餘(4,18,19,20,25,28,30,31)記錄未解跳過。
   跳轉實際執行=目標+1（執行迴圈證據）。 */
let evCtx=null;
function eventHeader(pid){return R3.event00.headers.find(h=>h.person_id===pid);}
function dateCondOk(code){ /* 0x4206d0 已還原部分；101-103未解視為不觸發 */
  const{m,d}=rpg.date;
  if(code===0)return true;
  if(code===1)return d%10===1&&d!==31;
  if(code===2)return d===15;
  if(code===3)return m%3===1&&d===m;
  return false;
}
function eventEligible(h){
  if(!h||h.part_end<0)return false;
  if(rpg.cash<h.min_cash)return false;
  if(!dateCondOk(h.date_cond))return false;
  for(let i=0;i<3;i++){const it=h['require_item'+i];
    if(it>=0&&!(rpg.items[it]>0))return false;}
  return true; /* 屬性門檻[1,2,3,4,5,60]疑佔位值(U03)不作硬門檻，揭露 */
}
function tryEventChain(){
  const h=eventHeader(rpg.nextPerson);
  if(!eventEligible(h))return false;
  runEvent(h);return true;
}
function runEvent(h){
  evCtx={h,pc:h.part_start,savedCash:null};
  sceneMusic(8);evStep();
}
function evEnd(chain){
  const next=evCtx&&evCtx.h.next_person_id;
  evCtx=null;rpg.eventPart=null;
  if(chain&&next)rpg.nextPerson=next;
  showTown();
}
function evTalk(file,sec,done){
  const lines=((R3.talks[file]||{})[String(sec)])||[];
  let i=0;const step=()=>{
    clearScreen('event-talk');
    img(townSceneName(rpg.category),0,0,640,400);drawRpgHud();
    if(i>=lines.length)return done();
    const line=lines[i++];
    dialogBox(line.who===20?2:1,line.text,step);
  };step();
}
function evStep(){
  if(!evCtx)return;
  const{h}=evCtx;
  if(evCtx.pc>h.part_end)return evEnd(true);
  const part=R3.event00.parts.find(p=>p.part===evCtx.pc);
  rpg.eventPart=evCtx.pc;
  if(!part){evCtx.pc++;return evStep();}
  const r=part.record||{};const next=()=>{evCtx.pc++;evStep();};
  switch(part.type){
    case 1:{const m=/talk(\d\d)(\d\d)/.exec(r.name||'');
      return evTalk(m?m[1]:'00',m?parseInt(m[2],10):1,next);}
    case 2:return msgBox(substName(r.explain_text||r.text||''),next);
    case 3:{clearScreen('event-bmp');
      const bmp=(r.bmp||'').replace(/\.bmp$/i,'');
      if(A(bmp))img(bmp,r.x||0,r.y||0,480,260);
      drawRpgHud();
      hot(0,0,640,400,'繼續',next);buildTouch();return;}
    case 5:{const f=r.fields||[],g=f[0];
      /* fields[11]/[12]為下注下限/上限（EVENT紀錄與text金額對照推定）；
         回合/目標欄位語意未全解，以一場結束後離桌續行事件（明標） */
      const mn=f[11]>0?f[11]:undefined,mx=f[12]>0?f[12]:undefined;
      if(g===15)return startBig2('rpg-event',5,()=>{rpg.flags[0]=0;next();},mn);
      if(g===9)return startBj('rpg',{minBet:mn,maxBet:mx,onDone:next});
      if(g===8)return startRoulette('rpg',{minBet:mn,maxBet:mx,back:next});
      if(g===2)return startYabao('rpg',{minBet:mn,maxBet:mx,back:next});
      if(g===12)return startSoli('rpg',{base:mn,back:next});
      if(g===13)return startDice13('rpg',{base:mn,maxBet:mx,back:next});
      if(g===0)return startRed0('rpg',{base:mn,maxBet:mx,back:next});
      if(g===11)return startShow11('rpg',{base:mn,maxBet:mx,back:next});
      return msgBox((r.text||'')+'（此賭局未實作，事件暫停於此）',
        ()=>{evCtx=null;showTown();});}
    case 6:{clearScreen('event-choice');
      img(townSceneName(rpg.category),0,0,640,400);drawRpgHud();
      dialogBox(1,r.question,null,{options:r.options.slice(0,r.option_count),
        onPick:i=>{rpg.flags[r.flag_id]=i;next();}});return;}
    case 7:{const f=r.fields||[]; /* [類別,值,等待] 類別1城鎮方向/2場所 */
      if(f[0]===1&&f[1]>=0)rpg.category=f[1]%4;
      if(f[0]===2&&f[1]>=0)rpg.place=f[1];
      return next();}
    case 8:{const id=r.fields[1],n=r.fields[2]||1;
      rpg.items[id]=(rpg.items[id]||0)+n;
      return msgBox('獲得 '+(R3.items[id]||('道具'+id))+' x'+n,next);}
    case 9:{const id=r.fields[1],n=r.fields[2]||1;
      rpg.items[id]=Math.max(0,(rpg.items[id]||0)-n);
      return msgBox('失去 '+(R3.items[id]||('道具'+id))+' x'+n,next);}
    case 10:if(!rpg.housesClosed.includes(part.index))rpg.housesClosed.push(part.index);
      return next();
    case 11:return evEnd(true); /* handler回傳0鏈next */
    case 12:rpg.flags[r.flag_id]=r.value;return next();
    case 13:{const v=rpg.flags[r.flag_id]||0;
      if(v>=r.count)return evEnd(true);
      evCtx.pc=r.targets[v]+1;return evStep();}
    case 14:{const match=(r.place_cat===2?rpg.place:rpg.category)===r.place_value;
      evCtx.pc=(match?r.then_target:r.else_target)+1;return evStep();}
    case 15:evCtx.pc=part.index+1;return evStep();
    case 16:{const v=r.amount!=null?r.amount:(r.value||0);rpg.cash+=v;
      return msgBox(v>=0?'得到 '+fmt(v)+' 元':'付出 '+fmt(-v)+' 元',next);}
    case 17:{const idx=(r.attrib_id||0)%6;
      const amt=r.mode===2?Math.round(rpg.attrib[idx]*r.amount/100):r.amount*10;
      if(r.target===1)rpg.attrib[idx]+=amt;else rpg.cur[idx]+=amt;
      return next();}
    case 21:rpg.housesClosed=rpg.housesClosed.filter(x=>x!==part.index);return next();
    case 22:evCtx.h=Object.assign({},h,{next_person_id:part.index});return next();
    case 23:{const v=r.value!=null?r.value:r.amount;
      if(v!==-43){evCtx.savedCash=rpg.cash;rpg.cash=v;}return next();}
    case 24:if(evCtx.savedCash!=null)rpg.cash=evCtx.savedCash;return next();
    case 26:advanceDate(part.index);
      rpg.cur=rpg.attrib.slice();return next();
    case 27:rpg.flags[r.flag_id]=rpg.cash>r.cash_threshold?0:(rpg.cash<r.cash_threshold?1:2);
      return next();
    case 29:if(!rpg.housesOwned.includes(part.index))rpg.housesOwned.push(part.index);
      return next();
    default:return next(); /* 未實作指令跳過並於evidence揭露 */
  }
}

/* ---------- 撲克牌 ---------- */
const SUIT_IMG=['pokerc','pokerd','pokerh','pokers']; /* 花色索引推定：梅花/方塊/紅心/黑桃 */
function cardEl(card,x,y,back,parent){
  if(back)return sprite('pokerbk',x,y,71,96,0,960,parent);
  return sprite(SUIT_IMG[card.s],x,y,71,96,(card.r-1)*96,1248,parent);
}
function shuffledDeck(n){
  const d=[];
  for(let k=0;k<(n||1);k++)for(let s=0;s<4;s++)for(let r=1;r<=13;r++)d.push({s,r});
  for(let i=d.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));
    [d[i],d[j]]=[d[j],d[i]];}
  return d;
}

/* ---------- 黑傑克（A69-A71/D19-D33） ---------- */
let bj=null;
const BJ_NAME_X=[35,180,340,500,260],BJ_NAME_Y=[175,238,238,175,33];
const BJ_CHIP_X=[45,200,375,523,105],BJ_CHIP_Y=[105,175,185,115,92];
const BJ_CARD_X=[15,160,320,480,270],BJ_CARD_Y=[55,120,120,55,15]; /* 手牌起點推定（U12） */
const BJ_AI_NAMES=['老史','韓龍','羅修'];
function bjVal(cards){let v=0,aces=0;
  /* A可計1或11（HELP09計分一；原版0x40add0先算11、爆牌每張A減10） */
  for(const c of cards){v+=c.r===1?11:Math.min(c.r,10);if(c.r===1)aces++;}
  while(v>21&&aces>0){v-=10;aces--;}return v;}
function bjSoft(cards){let v=0,aces=0;
  for(const c of cards){v+=c.r===1?11:Math.min(c.r,10);if(c.r===1)aces++;}
  while(v>21&&aces>0){v-=10;aces--;}
  return aces>0&&v<=21;}
function bjType(cards){ /* 正統/副統：同花色 A+J，花色索引3為正統（A70/D29） */
  if(cards.length!==2||bjVal(cards)!==21)return null;
  const a=cards.find(c=>c.r===1),j=cards.find(c=>c.r===11);
  if(a&&j&&a.s===j.s)
    return a.s===3?{name:'正統',mult:14}:{name:'副統',mult:5};
  return{name:'黑傑克',mult:1.5};
}
const bjWallet={get cash(){return bj&&bj.mode==='rpg'?rpg.cash:(bj&&bj.mode==='series'&&seriesState?seriesState.cash:leisure.cash);},set cash(v){if(bj&&bj.mode==='rpg')rpg.cash=v;else if(bj&&bj.mode==='series'&&seriesState)seriesState.cash=v;else leisure.cash=v;}};
function startBj(mode,opts){
  if(!bj)bj={deck:shuffledDeck(2)}; /* 2副推定，牌堆跨局延續（D25） */
  opts=opts||{};
  bj.minBet=opts.minBet||100;bj.maxBet=opts.maxBet||5000;
  bj.back=opts.back||null;bj.onDone=opts.onDone||null;
  bj.opts={minBet:bj.minBet,maxBet:bj.maxBet,back:bj.back,onDone:bj.onDone};
  bj.lock=false;
  bj.mode=mode;bj.phase='bet';bj.msg='';bj.insured=false;
  bj.seats=[0,1,2,3].map(i=>({ai:i!==2,name:i===2?(mode==='rpg'?rpg.name:leisure.name):BJ_AI_NAMES[i<2?i:i-1],
    hands:[{cards:[],bet:0}],bet:0,insurance:0,done:false}));
  bj.dealer={cards:[]};bj.curSeat=2;bj.curHand=0;
  sceneMusic(6);sfx('bj-bet'); /* 開局下注音效（D31） */
  renderBj();
}
function bjDraw(){if(!bj.deck.length)bj.deck=shuffledDeck(2);return bj.deck.pop();}
function bjCash(){return bjWallet.cash;}
function renderBj(){
  clearScreen('bj');
  img('tab09-24',0,0,640,400); /* 黑傑克桌布（場所24，推定對應） */
  if(bj.mode==='rpg')drawRpgHud();else drawHud({photo:'photoroc',dateText:bj.seats[2].name,cashText:fmt(bjWallet.cash)});
  /* 莊家 */
  bj.dealer.cards.forEach((c,i)=>{
    cardEl(c,BJ_CARD_X[4]+i*20,BJ_CARD_Y[4],bj.phase!=='settle'&&i===0);});
  if(bj.dealer.cards.length&&bj.phase==='settle')
    txt(BJ_NAME_X[4]+90,BJ_NAME_Y[4]+40,bjVal(bj.dealer.cards)+' 點',{size:15});
  /* 四座位 */
  bj.seats.forEach((seat,si)=>{
    if(seat.ai)sprite('people1',BJ_NAME_X[si]+31,BJ_NAME_Y[si]-38,24,36,
      ((si*3)%16)*96,576); /* 100x150格縮至24x36 */
    txt(BJ_NAME_X[si],BJ_NAME_Y[si],seat.name,{size:14,w:86,align:'center',fit:true});
    seat.hands.forEach((h,hi)=>{
      h.cards.forEach((c,ci)=>{
        cardEl(c,BJ_CARD_X[si]+hi*36+ci*24,BJ_CARD_Y[si]-hi*14,false);});
      if(h.cards.length)
        txt(BJ_NAME_X[si],BJ_NAME_Y[si]+18+hi*18,
          bjVal(h.cards)+' 點',{size:14,w:86,align:'center',color:'#ffe680'});
    });
    if(seat.bet>0){
      sprite('chips',BJ_CHIP_X[si],BJ_CHIP_Y[si],30,30,
        chipRow(seat.bet)*30,390);
      txt(BJ_CHIP_X[si]+32,BJ_CHIP_Y[si]+6,fmt(seat.bet),{size:14,color:'#ffe680'});
    }
  });
  if(bj.msg)txt(170,368,bj.msg,{size:16,w:300,align:'center',color:'#ffe680'});
  /* panel 中央控制鈕 bj_btn（分牌/2X/叉/勾，座標推定 U12） */
  const btn=(row,label,fn,dis)=>{
    const s=sprite('bj_btn',300+row*34,428,30,23,row*46,184);
    if(dis)s.classList.add('dim');
    hot(300+row*34,424,32,32,label,fn,{disabled:!!dis,
      touchLabel:label==='賭倍'?'加倍下注':label==='停牌'?'停牌（不要牌）':undefined,
      touchRole:/^(發牌|要牌|再來一局)$/.test(label)?'primary':
        /^(回大廳|離開場所)$/.test(label)?'back':
        /^(清除下注|停牌)$/.test(label)?'secondary':'normal',
      hover:on=>{if(!dis)s.style.backgroundPosition='0 '+(-(row*46+(on?23:0)))+'px';}});
  };
  const human=bj.seats[2];
  if(bj.phase==='bet'){
    hot(BJ_CHIP_X[2]-10,BJ_CHIP_Y[2]-10,90,60,'下注',openChipBox);
    btn(3,'發牌',bjDeal,human.bet<bj.minBet);
    btn(2,'清除下注',()=>{bjWallet.cash+=human.bet;human.bet=0;human.hands[0].bet=0;renderBj();},
      human.bet===0);
  }else if(bj.phase==='play'){
    const h=human.hands[bj.curHand];
    const canSplit=h.cards.length===2&&h.cards[0].r===h.cards[1].r&&
      human.hands.length<4;
    const canDouble=h.cards.length<=2; /* ≤2張（D28）；錢不足點擊顯示訊息 */
    btn(0,'分牌',bjSplit,!canSplit||bj.lock);
    btn(1,'賭倍',bjDouble,!canDouble||bj.lock);
    btn(2,'停牌',()=>{if(bj.lock)return;bj.lock=true;bj.msg='停止要牌';
      renderBj();after(500,bjNextHand);},bj.lock);
    btn(3,'要牌',bjHit,bj.lock);
  }else if(bj.phase==='settle'){
    btn(3,'再來一局',()=>startBj(bj.mode,bj.opts));
    btn(2,bj.mode==='rpg'?'離開場所':'回大廳',()=>bjBack());
  }
  const bjBusy=['dealing','insurance','ai'].includes(bj.phase);
  hot(590,405,45,70,'離開賭桌',()=>{
    if(bjBusy)return; /* 發牌/保險/AI進行中離桌會清計時器卡死且下注遺失 */
    if(bj.phase==='bet')bjWallet.cash+=human.bet; /* 未發牌退注 */
    bjBack();
  },{disabled:bjBusy,
     onRight:()=>{if(!bjBusy)showHelp(9,renderBj);},touchRightLabel:'玩法說明'});
  buildTouch();
}
function bjBack(){
  if(bj.onDone){const f=bj.onDone;bj.onDone=null;return f();}
  if(bj.back)return bj.back();
  if(bj.mode==='rpg')return showPlace(rpg.place);
  return showLeisure(); /* series 由 srRunGame 攔截 showLeisure */
}
function chipRow(v){const vals=[10,50,100,500,1000,5000,10000,50000,100000,500000,1000000,5000000,10000000];
  let r=0;vals.forEach((x,i)=>{if(v>=x)r=i;});return r;}
function openChipBox(){ /* 籌碼選擇器（D23）：CHIPS 圖＋chipval 面額，限100-5000（D24） */
  const human=bj.seats[2];
  const allVals=[10,50,100,500,1000,5000,10000,50000,100000,500000];
  const vals=allVals.filter(v=>v<=bj.maxBet).slice(-6);
  const d=dialogBase(240,240);
  vals.forEach((v,i)=>{
    const x=d.x+24+(i%3)*72,y=d.y+22+Math.floor(i/3)*86;
    const row=allVals.indexOf(v);
    sprite('chips',x+12,y,30,30,row*30,390).classList.add('dlg');
    sprite('chipval',x+11,y+34,32,15,row*15,195).classList.add('dlg');
    const b=hot(x,y,56,56,'下注'+v,()=>{
      if(human.bet+v>bj.maxBet){d.close();bj.msg=STR(1019);return renderBj();}
      if(bjWallet.cash<v){d.close();bj.msg='哎呀，錢不夠！';return renderBj();}
      bjWallet.cash-=v;human.bet+=v;human.hands[0].bet=human.bet;
      sfx('chipdrop');d.close();renderBj();
    },{touchLabel:'下注 '+fmt(v),touchOrder:i,touchClass:'tb-chip'});b.classList.add('dlg');
  });
  const c=hot(d.x+196,d.y+196,40,32,'關閉',()=>{d.close();renderBj();});
  c.classList.add('dlg');buildTouch();
}
function bjDeal(){
  const human=bj.seats[2];
  if(human.bet<bj.minBet){bj.msg=STR(1020);return renderBj();}
  /* AI 下注公式（D24）：步距 (max-min)/min，(rand(step)+1)*min */
  bj.seats.forEach(seat=>{if(seat.ai){
    const step=Math.max(1,Math.floor((bj.maxBet-bj.minBet)/bj.minBet));
    seat.bet=Math.min(bj.maxBet,(Math.floor(Math.random()*step)+1)*bj.minBet);
    seat.hands[0].bet=seat.bet;}});
  /* 發牌順序：座位0-4各一張，玩家0-3第二張，莊家第二張最後（A70） */
  const order=[0,1,2,3,'d',0,1,2,3,'d'];
  let i=0;bj.phase='dealing';
  const stepDeal=()=>{
    if(i>=order.length)return bjAfterDeal();
    const t=order[i++];
    if(t==='d')bj.dealer.cards.push(bjDraw());
    else bj.seats[t].hands[0].cards.push(bjDraw());
    sfx('pokdraw');renderBj();
    after(settings.fast?60:260,stepDeal);
  };
  stepDeal();
}
function bjAfterDeal(){
  const human=bj.seats[2];
  if(bj.dealer.cards[1].r===1&&!bjType(human.hands[0].cards)){
    voice('bj-ins'); /* 保險詢問前（D31） */
    bj.phase='insurance';renderBj();
    confirmBox('莊家的牌可能是BLACK JACK, 是否要買保險？',()=>{
      const fee=Math.floor(human.bet/2);
      if(bjWallet.cash<fee){bj.msg='哎呀，錢不夠！';bj.insured=false;}
      else{bjWallet.cash-=fee;human.insurance=fee;bj.insured=true;}
      bjStartPlay();
    },()=>{bj.insured=false;bjStartPlay();});
    return;
  }
  bjStartPlay();
}
function bjStartPlay(){
  /* AI 保險（推定機率，欄位語意未解） */
  bj.seats.forEach(s=>{if(s.ai&&bj.dealer.cards[1].r===1&&
      !bjType(s.hands[0].cards)&&Math.random()<0.5) /* 非黑傑克者才買保險 HELP09 */
    s.insurance=Math.floor(s.bet/2);});
  if(bjType(bj.dealer.cards)||bj.seats.every(s=>bjType(s.hands[0].cards)))
    return bjSettle();
  bj.phase='play';bj.curHand=0;
  const h=bj.seats[2].hands[0];
  if(bjType(h.cards)){bj.msg=bjType(h.cards).name;bj.lock=true;renderBj();
    return after(700,bjAiPlay);}
  bj.msg='';renderBj();
}
function bjHit(){
  if(bj.lock||bj.phase!=='play')return;
  const h=bj.seats[2].hands[bj.curHand];
  h.cards.push(bjDraw());sfx('pokdraw');
  const v=bjVal(h.cards);
  bj.msg=v>21?'':v+' 點';
  if(v>21)voice('bj-bst');
  renderBj();
  if(v>=21||h.cards.length>=7){bj.lock=true;renderBj();after(600,bjNextHand);}
}
function bjDouble(){
  if(bj.lock||bj.phase!=='play')return;
  const h=bj.seats[2].hands[bj.curHand];
  if(h.cards.length>2)return; /* 賭倍須尚未開始要牌 HELP09 */
  if(bjWallet.cash<h.bet){bj.msg='哎呀，錢不夠！';return renderBj();}
  bjWallet.cash-=h.bet;bj.seats[2].bet+=h.bet;h.bet*=2;
  h.cards.push(bjDraw());sfx('bj-bet');bj.lock=true;renderBj();
  after(650,bjNextHand);
}
function bjSplit(){
  if(bj.lock||bj.phase!=='play')return;
  const seat=bj.seats[2],h=seat.hands[bj.curHand];
  if(h.cards.length!==2||h.cards[0].r!==h.cards[1].r||seat.hands.length>=4)return;
  if(bjWallet.cash<h.bet){bj.msg='哎呀，錢不夠！';return renderBj();}
  bjWallet.cash-=h.bet;seat.bet+=h.bet;
  const back={cards:[h.cards.pop()],bet:h.bet};
  seat.hands.splice(bj.curHand+1,0,back);
  h.cards.push(bjDraw());back.cards.push(bjDraw()); /* 兩組各補一張 HELP09分牌二 */
  sfx('pokdraw');renderBj();
  if(bjVal(h.cards)>=21){bj.lock=true;renderBj();after(600,bjNextHand);}
}
function bjNextHand(){
  bj.lock=false;
  const seat=bj.seats[2];bj.curHand++;
  if(bj.curHand>=seat.hands.length)return bjAiPlay();
  const h=seat.hands[bj.curHand];
  if(h.cards.length===1)h.cards.push(bjDraw());
  renderBj();
  if(bjVal(h.cards)>=21){bj.lock=true;renderBj();after(600,bjNextHand);}
}
function bjAiPlay(){ /* AI 策略表未轉錄（U12）：以門檻推定，不計還原項 */
  bj.lock=false;bj.phase='ai';
  bj.seats.forEach(seat=>{if(!seat.ai)return;
    const h=seat.hands[0];
    while(bjVal(h.cards)<15&&h.cards.length<7)h.cards.push(bjDraw());});
  renderBj();after(700,bjDealerPlay);
}
function bjDealerPlay(){
  const anyAlive=bj.seats.some(s=>s.hands.some(h=>bjVal(h.cards)<=21));
  if(anyAlive)while(bjVal(bj.dealer.cards)<17)bj.dealer.cards.push(bjDraw());
  /* 莊家<17要牌、17停（含軟17，程式證據 A70） */
  bjSettle();
}
function bjSettle(){
  bj.phase='settle';
  const dv=bjVal(bj.dealer.cards),dType=bjType(bj.dealer.cards);
  const notes=[];
  bj.seats.forEach((seat,si)=>{
    let gain=0;
    seat.hands.forEach(h=>{
      const v=bjVal(h.cards),t=bjType(h.cards);
      if(v>21){}
      else if(h.cards.length>=7)gain+=h.bet*15;
      else if(h.cards.length===6)gain+=h.bet*6;
      else if(h.cards.length===3&&h.cards.every(c=>c.r===7))gain+=h.bet*6;
      else if(t&&(!dType||t.mult>dType.mult))gain+=h.bet*(1+t.mult);
      else if(t&&dType&&t.mult===dType.mult)gain+=h.bet;
      else if(dType){}
      else if(dv>21||v>dv)gain+=h.bet*2;
      else if(v===dv)gain+=h.bet;
    });
    /* 保險結算（HELP09：莊家BJ保本退注只損半注；非BJ勝收回保險費） */
    if(seat.insurance>0){
      if(dType)gain+=seat.bet; /* 莊家BJ：原下注取回、保險費歸莊家 HELP09 */
      else if(gain>seat.hands.reduce((a,h)=>a+h.bet,0))
        gain+=seat.insurance; /* 勝收回保險費、敗歸莊家 HELP09-5六；平手推定不退 */
    }
    seat.gain=gain;
    if(!seat.ai){
      bjWallet.cash+=gain;
      const net=gain-seat.bet-seat.insurance;
      notes.push((net>0?'贏 ':net<0?'輸 ':'平手 ')+fmt(Math.abs(net)));
    }
  });
  /* 音效選擇器（D31）：只播真人與莊家 */
  const h=bj.seats[2].hands[0],t=bjType(h.cards),v=bjVal(h.cards);
  if(dType)voice('bj-bjd');
  else if(t)voice('bj-bj');
  else if(h.cards.length===3&&h.cards.every(c=>c.r===7))voice('bj-777');
  else if(h.cards.length===6&&v<=21)voice('bj-cd6');
  else if(h.cards.length>=7&&v<=21)voice('bj-cd7');
  else if(v>21)voice('bj-bst');
  else if(v>=4&&v<=21)voice('bj-'+String(v).padStart(2,'0'));
  bj.msg=notes.join('　');
  renderBj();
}

/* ---------- 大老二（C35-C40/HELP15） ----------
   規則證據：13張、梅花三先出、逆時針、同型更大、Pass、三家Pass另出、
   點數2最大3最小、同點比花色、六種牌型、剩牌賠率。
   未解（U08）：首出是否須含梅花三、三條存否、五張型大小序、基本數額、AI。
   本實作：不強制首出含梅花三、不許三條、五張序順子<葫蘆<鐵支<同花順（推定）、
   基本數額開局10/休閒100（推定）、AI 選最小可壓牌（推定）。 */
let big2=null;
const B2_RANK=r=>r===2?15:r===1?14:r; /* 2>A>K>...>3 */
function b2Sort(hand){hand.sort((a,b)=>B2_RANK(a.r)-B2_RANK(b.r)||a.s-b.s);}
function b2Combo(cards){ /* 回傳 {type,key,suit} 或 null */
  const n=cards.length;
  const ranks=cards.map(c=>c.r);
  const keyCard=[...cards].sort((a,b)=>B2_RANK(b.r)-B2_RANK(a.r)||b.s-a.s)[0];
  if(n===1)return{type:'single',power:0,key:B2_RANK(cards[0].r),suit:cards[0].s};
  if(n===2&&ranks[0]===ranks[1])
    return{type:'pair',power:0,key:B2_RANK(ranks[0]),suit:keyCard.s};
  if(n!==5)return null;
  const flush=cards.every(c=>c.s===cards[0].s);
  const counts={};ranks.forEach(r=>counts[r]=(counts[r]||0)+1);
  const groups=Object.entries(counts).map(([r,c])=>({r:+r,c}))
    .sort((a,b)=>b.c-a.c||B2_RANK(b.r)-B2_RANK(a.r));
  const uniq=[...new Set(ranks)].sort((a,b)=>a-b);
  let straight=false,sKey=0;
  if(uniq.length===5){
    if(uniq.join()=='1,2,3,4,5'){straight=true;sKey=5;} /* A2345最小，帶頭5 */
    else if(uniq[4]-uniq[0]===4&&uniq[0]!==1){straight=true;sKey=B2_RANK(uniq[4]);}
    else if(uniq.join()=='1,10,11,12,13'){straight=true;sKey=14;} /* 10JQKA最大 */
  }
  /* 同點比花色以帶頭牌為準：順子帶頭牌、葫蘆三條組、鐵支四張組（HELP15） */
  const headSuit=r=>Math.max(...cards.filter(c=>c.r===r).map(c=>c.s));
  const sHeadR=sKey===5?5:sKey===14?1:sKey; /* A2345帶頭5、10JQKA帶頭A */
  if(straight&&flush)return{type:'sf',power:4,key:sKey,suit:headSuit(sHeadR),special:true};
  if(groups[0].c===4)return{type:'four',power:3,key:B2_RANK(groups[0].r),
    suit:headSuit(groups[0].r),special:true};
  if(groups[0].c===3&&groups[1].c===2)
    return{type:'full',power:2,key:B2_RANK(groups[0].r),suit:headSuit(groups[0].r)};
  if(straight)return{type:'straight',power:1,key:sKey,suit:headSuit(sHeadR)};
  return null;
}
function b2Beats(combo,last){
  if(!last)return true;
  if(combo.special&&!last.special)return true; /* 特牌隨時可出 HELP15 */
  if(combo.special&&last.special&&combo.type!==last.type)
    return combo.power>last.power; /* 同花順>鐵支；鐵支不可壓同花順 HELP15-3 */
  if(combo.type!==last.type)return false;
  if(combo.key!==last.key)return combo.key>last.key;
  return combo.suit>last.suit;
}
function startBig2(mode,rounds,onDone,base){
  big2={mode,rounds:rounds||1,round:0,onDone:onDone||null,
    base:base||(mode==='leisure'?1000:10)}; /* 場所24大老二1000/1000（B4） */
  sceneMusic(6);
  b2NewRound();
}
function b2NewRound(){
  const deck=shuffledDeck(1);
  big2.hands=[0,1,2,3].map(()=>deck.splice(0,13));
  big2.hands.forEach(b2Sort);
  big2.turn=big2.hands.findIndex(h=>h.some(c=>c.s===0&&c.r===3)); /* 梅花三先出 */
  big2.last=null;big2.lastPlayer=-1;big2.passes=0;big2.selected=new Set();
  big2.msg='';big2.over=false;
  renderBig2();
  if(big2.turn!==0){big2._aiPending=true;after(900,()=>{big2._aiPending=false;b2AiTurn();});}
}
function renderBig2(){
  clearScreen('big2');
  img('tab15-00',0,0,640,400);
  if(big2.mode==='leisure')
    drawHud({photo:'photoroc',dateText:leisure.name,cashText:fmt(leisure.cash)});
  else if(big2.mode==='series'&&seriesState)
    drawHud({photo:'photoroc',dateText:seriesState.player.name,
      cashText:fmt(seriesState.cash)});
  else drawRpgHud();
  /* pokicon 提示列（證據：g2k 0x404a5b 註冊 6 鈕 id 0x7e9..0x7e4，
     x 表 0x477348=[310,335,360,385,410,435]、y=375、25x25；
     圖示表 0x4772a0=[9,1,4,6,7,8]（格=idx*2，hover 黃格 idx*2+1）；
     點擊 handler 0x404fc3 以 id-0x7e4=0..5 呼叫 0x405bf0，
     在該牌型中選能壓桌面之組合（原版取分數最高者，score 公式
     未追完；本實作取最小可壓，推定明標）。
     左→右牌型對應（圖示形狀+參數序推定）：
     單張/對子/順子/葫蘆/四條/同花順。
     pokicon 僅大老二（0x404b0d）與羅宋（0x40fe68，未實作）引用，
     其他撲克賭局原版無提示鈕，不自創。 */
  const HINTS=[['單張','single',18],['對子','pair',2],['順子','straight',8],
    ['葫蘆','full',12],['四條','four',14],['同花順','sf',16]];
  HINTS.forEach(([label,type,cell],i)=>{
    const ic=sprite('pokicon',310+i*25,375,25,25,cell*25,500);
    hot(310+i*25,375,25,25,'提示'+label,()=>b2Hint(type,label),
      {disabled:big2.turn!==0||big2.over,touchOrder:50+i,
       hover:on=>ic.style.backgroundPosition='0 '+(-(cell+(on?1:0))*25)+'px'});
  });
  /* 提示只要六個牌型按鈕（使用者指示）：不另加通用「提示」主按鈕，
     豎版/橫版大按鈕與桌機原圖示皆為此六顆。 */
  /* 三家牌背：上橫排、左右直排（B43） */
  big2.hands[2].forEach((c,i)=>sprite('pokerbk',215+i*17,0,71,96,0,960));
  big2.hands[3].forEach((c,i)=>{
    const e=sprite('pokerbk',2,60+i*17,71,96,0,960);
    e.style.transform='rotate(90deg)';e.style.transformOrigin='35px 48px';});
  big2.hands[1].forEach((c,i)=>{
    const e=sprite('pokerbk',567,60+i*17,71,96,0,960);
    e.style.transform='rotate(90deg)';e.style.transformOrigin='35px 48px';});
  /* 桌面最後出牌 */
  if(big2.lastCards)big2.lastCards.forEach((c,i)=>
    cardEl(c,250+i*40,120,false));
  /* 玩家手牌（B42：首張約155,270，間距17） */
  const hand=big2.hands[0];
  const x0=Math.max(60,320-(hand.length*17+54)/2);
  hand.forEach((c,i)=>{
    const y=270-(big2.selected.has(i)?14:0);
    cardEl(c,x0+i*17,y,false);
    hot(x0+i*17,y,17,96,'選牌'+(i+1),()=>{
      big2.selected.has(i)?big2.selected.delete(i):big2.selected.add(i);
      renderBig2();
    },{noTouch:true});
  });
  if(big2.msg)txt(170,235,big2.msg,{size:16,w:300,align:'center',color:'#ffe680'});
  /* 控制鈕：big2go 出牌、big2ctrl 叉=Pass、>>=整理（B37-B39） */
  const go=sprite('big2go',363,417,59,22,0,44);
  const cx=sprite('big2ctrl',363,439,30,22,0,88);
  const ff=sprite('big2ctrl',393,439,30,22,44,88);
  const myTurn=big2.turn===0&&!big2.over;
  if(!myTurn){go.classList.add('dim');cx.classList.add('dim');}
  hot(363,417,59,22,'出牌',b2PlayerPlay,{disabled:!myTurn,
    hover:on=>go.style.backgroundPosition='0 '+(on?-22:0)+'px'});
  hot(363,439,30,22,'Pass',()=>b2Pass(0),{disabled:!myTurn||!big2.last,
    touchRole:'secondary',touchLabel:'過牌（Pass）',
    hover:on=>cx.style.backgroundPosition='0 '+(on?-22:0)+'px'});
  /* 排列邏輯（game10）：提示六顆3x2→輔助列（玩法說明/整理手牌同列）
     →決策列（離開左/過牌中/出牌右），緊湊不擠掉大牌 */
  hot(393,439,30,22,'整理',()=>{b2Sort(big2.hands[0]);big2.selected.clear();renderBig2();},
    {hover:on=>ff.style.backgroundPosition='0 '+(on?-66:-44)+'px',
     touchLabel:'整理手牌',touchRole:'normal',touchGroup:3,touchOrder:2});
  if(big2.turn!==0&&!big2.over&&!big2._aiPending){
    big2._aiPending=true;after(850,()=>{big2._aiPending=false;b2AiTurn();});}
  hot(590,405,45,70,'離開',()=>{
    if(big2.mode==='leisure')showLeisure();
    else if(big2.onDone)big2.onDone();else showTown();
  },{onRight:()=>showHelp(15,renderBig2),touchRightLabel:'玩法說明'});
  buildTouch();
}

function b2Hint(type,label){ /* 提示：選出建議牌（大牌同步升起） */
  if(big2.turn!==0||big2.over)return;
  const hand=big2.hands[0];
  let cs=null;
  {
    const combos=[];
    hand.forEach(c=>combos.push([c]));
    for(let i=0;i<hand.length;i++)for(let j=i+1;j<hand.length;j++)
      if(hand[i].r===hand[j].r)combos.push([hand[i],hand[j]]);
    const idx=hand.map((_,i)=>i);
    const pick5=(start,chosen)=>{
      if(chosen.length===5){const c5=chosen.map(i=>hand[i]);
        if(b2Combo(c5))combos.push(c5);return;}
      for(let i=start;i<idx.length;i++){chosen.push(i);pick5(i+1,chosen);chosen.pop();}
    };
    pick5(0,[]);
    const valid=combos.map(c=>({cs:c,combo:b2Combo(c)}))
      .filter(x=>x.combo&&x.combo.type===type&&b2Beats(x.combo,big2.last))
      .sort((a,b)=>(a.combo.key-b.combo.key)||(a.combo.suit-b.combo.suit));
    cs=valid.length?valid[0].cs:null;
  }
  if(!cs){big2.msg='沒有可出的'+label;big2.selected.clear();}
  else{
    big2.selected=new Set(cs.map(c=>hand.indexOf(c)));
    big2.msg='提示：'+label;
  }
  sfx('menu');renderBig2();
}
function b2Play(player,cards){
  const hand=big2.hands[player];
  cards.forEach(c=>hand.splice(hand.indexOf(c),1));
  big2.last=b2Combo(cards);big2.lastCards=cards;big2.lastPlayer=player;
  big2.passes=0;big2.selected.clear();sfx('pokdraw');
  if(hand.length===0)return b2Settle(player);
  big2.turn=(player+1)%4; /* 逆時針：下→右→上→左 */
  renderBig2();
  if(big2.turn!==0&&!big2._aiPending){big2._aiPending=true;after(850,()=>{big2._aiPending=false;b2AiTurn();});}
}
function b2Pass(player){
  if(!big2.last||big2.over)return; /* 領出者不得Pass */
  big2.passes++;
  if(big2.passes>=3){ /* 三家皆Pass，領出者另行出牌 */
    big2.turn=big2.lastPlayer;big2.last=null;big2.lastCards=null;big2.passes=0;
  }else big2.turn=(player+1)%4;
  big2.selected.clear();renderBig2();
  /* AI排程統一由render守衛，避免HELP返回後重複/遺失 */
}
function b2PlayerPlay(){
  const cards=[...big2.selected].sort((a,b)=>a-b).map(i=>big2.hands[0][i]);
  const combo=b2Combo(cards);
  if(!combo){big2.msg=STR(1056);return renderBig2();}
  if(!b2Beats(combo,big2.last)){big2.msg=STR(1056);return renderBig2();}
  big2.msg='';b2Play(0,cards);
}
function b2AiChoose(hand,last){ /* AI 推定：找最小可壓組合 */
  const combos=[];
  hand.forEach(c=>combos.push([c]));
  for(let i=0;i<hand.length;i++)for(let j=i+1;j<hand.length;j++)
    if(hand[i].r===hand[j].r)combos.push([hand[i],hand[j]]);
  const idx=hand.map((_,i)=>i);
  const pick5=(start,chosen)=>{
    if(chosen.length===5){const cs=chosen.map(i=>hand[i]);
      if(b2Combo(cs))combos.push(cs);return;}
    for(let i=start;i<idx.length;i++){chosen.push(i);pick5(i+1,chosen);chosen.pop();}
  };
  pick5(0,[]);
  const valid=combos.map(cs=>({cs,combo:b2Combo(cs)}))
    .filter(x=>x.combo&&b2Beats(x.combo,last))
    .sort((a,b)=>(a.combo.power-b.combo.power)||(a.combo.key-b.combo.key)||
      (a.cs.length-b.cs.length));
  if(!last){ /* 領出優先出最小單張/對子 */
    const lead=valid.filter(x=>!x.combo.special);
    return (lead[0]||valid[0]||{}).cs||null;
  }
  return (valid[0]||{}).cs||null;
}
function b2AiTurn(){
  if(big2.over||big2.turn===0)return;
  const p=big2.turn;
  const cs=b2AiChoose(big2.hands[p],big2.last);
  if(cs)b2Play(p,cs);else b2Pass(p);
}
function b2Settle(winner){ /* 賠率 C37 */
  big2.over=true;
  let totalGain=0;const notes=[];
  big2.hands.forEach((h,i)=>{
    if(i===winner)return;
    const n=h.length;let mult=1;
    if(n>=10&&n<=12)mult*=2;if(n===13)mult*=3;
    h.forEach(c=>{if(c.r===2)mult*=2;});
    const pay=big2.base*n*mult;totalGain+=pay;
    notes.push('剩'+n+'張 輸'+fmt(pay));
  });
  if(winner===0){
    if(big2.mode==='leisure')leisure.cash+=totalGain;else if(big2.mode==='series'&&seriesState)seriesState.cash+=totalGain;else rpg.cash+=totalGain;
    big2.msg='贏 '+fmt(totalGain);
  }else{
    const n=big2.hands[0].length;let mult=1;
    if(n>=10&&n<=12)mult*=2;if(n===13)mult*=3;
    big2.hands[0].forEach(c=>{if(c.r===2)mult*=2;});
    const ownPay=big2.base*n*mult; /* 與贏家收入同一賠率公式（C37） */
    const wallet=big2.mode==='leisure'?leisure:
      big2.mode==='series'&&seriesState?seriesState:rpg;
    const paid=Math.min(wallet.cash,ownPay); /* 現金不足只扣至0，顯示實扣 */
    wallet.cash-=paid;
    big2.msg='剩'+n+'張 輸'+fmt(paid);
  }
  voice(winner===0?'mjwin':'mjlose');
  renderBig2();
  big2.round++;
  const label=big2.round<big2.rounds?'再來一局':'繼續';
  hot(270,180,100,40,label,()=>{
    if(big2.round<big2.rounds)b2NewRound();
    else if(big2.onDone)big2.onDone();
    else if(big2.mode==='leisure')startBig2('leisure');
    else showTown();
  });
  buildTouch();
}

/* ---------- 挑戰模式（第四輪 C：完整一屆；證據 work_game4/challenge/evidence.md）
   主流程 0x455c30：選人 0x4563b0→sr_getin→屆數+1 寫回 0x457110→隨機分組
   0x457340（16 人隨機槽位 0-15，組=槽位 0-3/4-7/8-11/12-15）→賽程
   0x4573e0（sr_menu 對戰表，頭像 x=31+74k、y=37/368）→初賽 4 組
   0x457690→複賽 2 組 0x4576d0→決賽 0x457750。每階段兩場
   （0x4577a0 round=1,2），每場回合數表 0x47c888。
   計分（已證實）：第一場初始資金 100 萬（0x457c46），依最終現金排名
   每回合給 10/6/4/2 分（0x459b80）；第二場初始資金=累積分數x1000
   （0x457c50），最終分數=最終現金/1000（0x459620 魔法除法）；
   黑傑克場兩場皆分數x1000（0x457b38，第一場分數 0 之現金來源未解，
   本實作第一場黑傑克以 100 萬適配並明標）。組內前兩名晉級（字串3027），
   晉級者累積分數+=本組分數（0x458400，同分以屬性平均高者優先）。
   AI 組模擬（0x457948）：每回合以 rand(屬性平均+1) 排序給 10/6/4/2 分；
   屬性平均為 SERIES 載入時寫入 B1+0x14 之五屬性平均（0x456164）。
   賭倍卷：初始 10 張（0x428338 state+0x374），選人畫面點經歷區顯示
   （0x456864）；效果為共通下注 UI 加倍消耗 1 張、上限 6 次（0x4483de），
   本輪五賭局尚無該 UI，只顯示/保存數量不自創效果。
   賽程賭局池原版 [3,4,5,0,12,15,2,7,8,9]（0x4573e0）；本輪僅已完成
   五種 [12,15,2,8,9] 可玩，未實作賭局待 A 路完成後擴充（適配明標）。 */
const SR_ROUNDS=[5,5,10,3,3,3,0,10,5,10,0,0,5,10,0,5]; /* 0x47c888 */
const SR_POOL=[12,15,2,8,9]; /* 已完成五種；原版池見上註 */
const SR_GAME_NAMES=['撿紅點','跟班','押寶','喜巴拉','五條龍','大滿貫','推筒子',
  '羅宋','輪盤','21點','天九牌','梭哈','接龍','七十一','挑一張','大老二'];
  /* 0x458000 公告表（與 D.games 不同：9=21點、13=七十一） */
const SR_ATTR={0:[8500,8500,9350,9350,6800],12:[7200,8800,7200,7200,9600],
  32:[9750,6750,6750,6000,8250],14:[5600,7000,5600,7000,9800],
  21:[5200,9100,7150,5850,5200],9:[4800,4800,4200,7800,8400],
  33:[4400,5500,9350,5500,2750],38:[9000,3500,4500,2500,5500],
  25:[3600,4050,4500,6750,3600],36:[5600,2800,5200,3200,3200],
  34:[3150,2800,2800,3500,5250],2:[5400,2100,2100,2700,2700],
  18:[2500,1750,2000,2250,4000],37:[1800,1200,2200,1200,3600],
  4:[1200,1350,1950,1500,1500],35:[800,500,1500,1500,700]};
  /* B1 f0/f4/f8/f12/f16（gbdata）；平均 8500..1000 */
const srAvg=p=>{const a=SR_ATTR[p.id]||[1000,1000,1000,1000,1000];
  return Math.floor(a.reduce((s,v)=>s+v,0)/5);};
let seriesState=null,seriesPick=null;
/* 全屏「繼續」熱區防連點（追加防誤觸）：畫面剛切換 350ms 內的點擊忽略，
   避免雙擊連跳公告/分數面板（新熱區同步取代舊熱區） */
function advanceHot(label,fn,opt){
  const t0=Date.now();
  return hot(0,0,640,480,label,()=>{if(Date.now()-t0>=350)fn();},opt);
}
function srRankData(){ /* 名人堂讀回防護：損壞筆剔除、排序、只留五筆 */
  const clean=r=>{
    if(!r||typeof r!=='object'||!Array.isArray(r.rows))return null;
    const rows=r.rows.filter(x=>x&&typeof x==='object'&&
      Number.isInteger(x.id)&&x.id>=0&&x.id<16&&
      typeof x.name==='string'&&x.name&&Number.isFinite(x.score))
      .map(x=>({id:x.id,name:x.name,score:Math.trunc(x.score),
        extra:Number.isFinite(x.extra)?Math.trunc(x.extra):0}))
      .sort((a,b)=>b.score-a.score).slice(0,5);
    return{edition:Number.isFinite(r.edition)?Math.trunc(r.edition):103,rows};
  };
  try{const r=clean(JSON.parse(localStorage.getItem('log2000_sr_rank')||'null'));
    if(r)return r;}catch(e){}
  return clean(JSON.parse(JSON.stringify(R3.rank||{edition:103,rows:[]})))
    ||{edition:103,rows:[]}; /* SR_RANK.ENC 第103屆原值 */
}
function srSaveRank(r){storeSet('log2000_sr_rank',r);}
function srPortrait(idx,x,y){ /* 0x456e30：idx<8 sr-ppla、>=8 sr-pplb，
   srcY=(idx%8)*80，60x80 */
  return sprite(idx<8?'sr-ppla':'sr-pplb',x,y,60,80,(idx%8)*80,640);
}
const SR_PERSON_XY=(()=>{const a=[];
  [146,233,320,407].forEach(x=>a.push([x,0]));
  [34,137,240,343].forEach(y=>a.push([0,y]));
  [34,137,240,343].forEach(y=>a.push([553,y]));
  [144,231,318,405].forEach(x=>a.push([x,377]));return a;})();
  /* 0x4563b0 人物鈕 86x102；順序對應 SERIES 名單序（推定對照） */
function showSeries(){
  seriesState=null; /* 回選人畫面即新一屆未開始，賭倍卷顯示初始10張 */
  clearScreen('series');
  img('sr_start',0,0,640,480);
  sceneMusic(5);
  SR_PERSON_XY.forEach((p,i)=>{
    const frame=img('sr-pickkey',p[0],p[1],86,102);
    frame.style.display=seriesPick===i?'block':'none';
    hot(p[0],p[1],86,102,R3.series[i].name,()=>{
      seriesPick=i;sfx('menu');showSeries();
    },{hover:on=>frame.style.display=(on||seriesPick===i)?'block':'none',
       touchOrder:i,touchActive:seriesPick===i});
  });
  if(seriesPick!=null){
    const p=R3.series[seriesPick];
    srPortrait(seriesPick,110,131); /* 0x456cb0 頭像 (110,131) */
    txt(241,139,p.name,{size:15,color:COL_NAME,nowrap:true});
    txt(241,165,String(p.age),{size:15,color:COL_NAME,nowrap:true});
    txt(241,191,p.region,{size:15,color:COL_NAME,nowrap:true});
    const desc=txt(140,220,p.desc,{size:15,w:220,lh:'20px',color:COL_NAME});
    desc.classList.add('dlg-scroll'); /* 經歷全文框內捲軸，不截斷（適配） */
    if(window.PortraitText)PortraitText.show({kind:'text',
      title:p.name+'・'+p.region+'・'+p.age+'歲',text:p.desc,
      hint:'點下方人名換人，選好按「參加」'});
    desc.style.height='56px';desc.style.overflow='hidden';
    /* 屬性條 (111,280) 0x446f20；第六欄體力來源未解，以平均值推定。
       條位置依 sr_start 標籤列推定，spectrum 公式同 HUD */
    const at=(SR_ATTR[p.id]||[1000,1000,1000,1000,1000]).concat([srAvg(p)]);
    const spec=new Image();spec.src=A('spectrum');
    const pending=[];
    at.forEach((max,i)=>{
      const x=i<3?148:278,y=286+(i%3)*23;
      const c=el('canvas',x,y,84,6);c.width=84;c.height=6;
      const draw=()=>{const g=c.getContext('2d');
        for(let col=0;col<84;col++){
          const sx=Math.min(99,Math.floor(Math.floor(max*col/84)/100));
          g.drawImage(spec,sx,i,1,1,col,0,1,6);}};
      pending.push(draw);
    });
    if(spec.complete&&spec.naturalWidth)pending.forEach(d=>d());
    else spec.onload=()=>pending.forEach(d=>d());
  }
  img('sr_butt1',391,286,132,27);
  sprite('sr_butt2',391,319,63,26,0,52);
  sprite('sr_butt2',460,319,63,26,26,52);
  hot(391,286,132,27,'職業錦標名人堂',showSeriesRank,{touchOrder:90});
  hot(391,319,63,26,'參加',()=>{
    if(seriesPick==null){ /* 0x456b41 字串3002 於 (260,230) */
      msgBox(STR(3002));return;}
    startSeries(R3.series[seriesPick]);
  });
  hot(460,319,63,26,'退出',showMenu);
  /* 屬性鈕 id0x51a (111,280,280,70) 用途未解，不放無作用熱區擋點擊 */
  hot(110,131,60,80,'賭倍卷',()=>{ /* 0x456864：音效索引5=info，
      顯示「賭倍卷: N」；初始10張 0x428338。桌機點頭像區/經歷區皆可，
      豎版另有大按鈕（原 touchOnly 使桌機點不到） */
    sfx('info');
    msgBox(STR(3001)+(seriesState?seriesState.coupons:10));
  },{touchOrder:91});
  buildTouch();
}
function showSeriesRank(){ /* 0x456e80：sr_rank (83,92) 487x296；
   五欄 x=133+80i，頭像 (x+3,179)、姓名 y279、分數 y309、屆數 y339 */
  clearScreen('series-rank');rect(0,0,640,480,'#000');
  img('sr_rank',83,92,487,296);
  const r=srRankData();
  r.rows.forEach((row,i)=>{
    const x=133+i*80; /* 五欄橫排：頭像 (136+80i,179)、姓名 y279、
       分數 y309、屆數 y339（0x456fa8/0x456fd1 參數序） */
    srPortrait(row.id,x+3,179);
    txt(x,279,row.name,{size:15,w:76,color:'#fff',nowrap:true});
    txt(x,309,String(row.score).padStart(3,' '),{size:15,w:76,color:'#fff',nowrap:true});
    txt(x,339,STR(3003).replace('%ld',row.extra),{size:15,w:76,color:'#fff',nowrap:true});
    /* 欄3為該筆屆數（0x457024 字串3003 格式，已證實） */
  });
  advanceHot('返回',showSeries,{touchLabel:'返回選人'});buildTouch();
}
function shuffled(a){const b=a.slice();
  for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));
    [b[i],b[j]]=[b[j],b[i]];}return b;}
function startSeries(player){
  /* sr_getin (220,150) 171x163（0x455cb0）；屆數+1 寫回（0x457110） */
  clearScreen('series-getin');rect(0,0,640,480,'#000');
  img('sr_getin',220,150,171,163);
  const rank=srRankData();rank.edition++;srSaveRank(rank);
  const slots=shuffled(R3.series.map((p,i)=>i)); /* 槽位0-15隨機 0x457340 */
  const games=[];let pool=shuffled(SR_POOL);
  for(let s=0;s<3;s++){const pair=[];
    for(let k=0;k<2;k++){
      if(!pool.length){pool=shuffled(SR_POOL);
        /* 五種池重洗時避免同一階段兩場同賭局（原版十種不放回無此問題） */
        if(pair.length&&pool[pool.length-1]===pair[0])
          [pool[0],pool[pool.length-1]]=[pool[pool.length-1],pool[0]];}
      pair.push(pool.pop());}
    games.push(pair);}
  seriesState={player,playerIdx:R3.series.indexOf(player),slots,games,
    stage:0,coupons:10,cash:1000000,totalScore:0,eliminated:false,
    cum:{},alive:slots.slice(),edition:rank.edition};
  R3.series.forEach((p,i)=>seriesState.cum[i]=0);
  let getinDone=false;
  advanceHot('開始比賽',()=>{
    if(getinDone)return;getinDone=true; /* 防連點重複排程 */
    txt(260,230,STR(3004),{size:15,color:'#fff'}); /* 安排賽程 0x457340 */
    after(600,()=>srStage(0));
  });
  buildTouch();
}
function srBracket(title){
  clearScreen('series-bracket');img('sr_menu',0,0,640,480);
  const st=seriesState;
  st.slots.forEach((idx,slot)=>{
    const x=31+(slot%8)*74,y=slot<8?37:368;
    srPortrait(idx,x,y);
    if(!st.alive.includes(idx))img('sr-out',x,y,60,80);
  });
  if(title)txt(232,235,title,{size:15,color:'#fff'});
}
function srGroups(stage){
  const st=seriesState;
  if(stage===0)return [0,1,2,3].map(g=>st.slots.slice(g*4,g*4+4));
  return st.groups;
}
function srStage(stage){
  const st=seriesState;st.stage=stage;
  const groups=srGroups(stage);
  st.stageGroups=groups;st.groupIdx=0;st.nextGroups=[];
  srGroup();
}
function srGroup(){
  const st=seriesState,groups=st.stageGroups;
  if(st.eliminated)return srFail(); /* 玩家淘汰即結束，不再逐組點 AI 賽程 */
  if(st.groupIdx>=groups.length){
    if(st.eliminated)return srFail();
    if(st.stage>=2)return srFinal();
    /* 複賽分組：初賽四組晉級對依序兩兩成組（0x458620/0x4576d0 推定） */
    st.groups=st.stage===0?
      [st.nextGroups[0].concat(st.nextGroups[1]),
       st.nextGroups[2].concat(st.nextGroups[3])]:
      [st.nextGroups[0].concat(st.nextGroups[1])];
    return srStage(st.stage+1);
  }
  const group=groups[st.groupIdx];
  if(group.includes(st.playerIdx))return srAnnounce(group,1,[0,0,0,0]);
  /* AI 組模擬 0x457948 */
  const scores=srSimGroup(group);
  srFinishGroup(group,scores,()=>{
    srBracket(STR(3005+st.stage)+'：'+group.map(i=>R3.series[i].name).join('、'));
    advanceHot('繼續',()=>{st.groupIdx++;srGroup();});
    buildTouch();
  });
}
function srSimGroup(group){
  const scores=[0,0,0,0],pts=[10,6,4,2];
  for(let round=1;round<=2;round++){
    const g=seriesState.games[seriesState.stage][round-1];
    const rounds=SR_ROUNDS[g];
    for(let r=0;r<rounds;r++){
      const order=group.map((idx,i)=>({i,v:Math.random()*(srAvg(R3.series[idx])+1)}))
        .sort((a,b)=>b.v-a.v);
      order.forEach((o,rank)=>scores[o.i]+=pts[rank]);
    }
    if(round===1){ /* 第二場分數=現金/1000，現金=分數x1000 起始；
       AI 組原版同公式以模擬分數延續（推定） */
      for(let i=0;i<4;i++)scores[i]=Math.floor(scores[i]*1000/1000);
    }
  }
  return scores;
}
function srFinishGroup(group,scores,done){
  const st=seriesState;
  const order=group.map((idx,i)=>({idx,score:scores[i]}))
    .sort((a,b)=>b.score-a.score||
      srAvg(R3.series[b.idx])-srAvg(R3.series[a.idx]));
  const top2=order.slice(0,2).map(o=>o.idx);
  top2.forEach(idx=>{const i=group.indexOf(idx);st.cum[idx]+=scores[i];});
  group.forEach(idx=>{if(!top2.includes(idx))
    st.alive=st.alive.filter(a=>a!==idx);});
  if(group.includes(st.playerIdx)){
    st.totalScore=st.cum[st.playerIdx];
    if(!top2.includes(st.playerIdx))st.eliminated=true;
    else if(st.stage<2)sfx('safe'); /* safe.wav 晉級時機推定 */
  }
  st.nextGroups.push(top2);
  st.lastOrder=order;
  if(done)done(top2,order);
}
function srAnnounce(group,round,scores){
  const st=seriesState,g=st.games[st.stage][round-1];
  const stageName=STR(3005+st.stage);
  srBracket(STR(round===1?3009:3011).replace('%s',stageName)
    .replace('%s',SR_GAME_NAMES[g]));
  advanceHot('繼續',()=>{
    srBracket(STR(3014).replace('%d',SR_ROUNDS[g])+
      (st.stage<2?STR(3027):''));
    advanceHot('開始比賽',()=>srPlayMatch(group,round,scores));
    buildTouch();
  });
  buildTouch();
}
function srPlayMatch(group,round,scores){
  const st=seriesState,g=st.games[st.stage][round-1];
  const pi=group.indexOf(st.playerIdx);
  const initCash=(round===1)?1000000:scores[pi]*1000;
  /* 黑傑克第一場原版分數x1000=0，來源未解；適配100萬明標 */
  st.cash=initCash;st.matchInit=initCash;
  sfx('enter'); /* 索引音效2=enter（0x457d12） */
  const rounds=Math.max(1,SR_ROUNDS[g]);
  const finish=()=>{
    sceneMusic(5);sfx('exit'); /* 對戰結束 0x457f9a 切挑戰音樂＋索引3=exit */
    const cash=[0,0,0,0];
    cash[pi]=st.cash;
    group.forEach((idx,i)=>{if(i===pi)return;
      /* 對手現金原版由賭局 handler 演進；本實作五賭局 AI 現金未追蹤，
         以屬性平均比例模擬增減（推定明標） */
      const avg=srAvg(R3.series[idx]);
      const delta=Math.round((Math.random()-0.5)*0.4*initCash*avg/8500);
      cash[i]=Math.max(0,initCash+delta);
    });
    const prev=scores.slice();
    if(round===1){
      const order=[0,1,2,3].sort((a,b)=>cash[b]-cash[a]);
      const pts=[10,6,4,2];
      order.forEach((i,rank)=>scores[i]+=pts[rank]*rounds);
    }else{
      for(let i=0;i<4;i++)scores[i]=Math.trunc(cash[i]/1000);
    }
    srScorePanel(group,scores,prev,round,()=>{
      if(round===1)return srAnnounce(group,2,scores);
      srFinishGroup(group,scores,()=>{
        srBracket(STR(3008).replace('%s',
          R3.series[st.lastOrder[0].idx].name));
        advanceHot('繼續',()=>{st.groupIdx++;srGroup();});
        buildTouch();
      });
    });
  };
  srRunGame(g,rounds,finish);
}
function srRunGame(g,rounds,finish){
  const st=seriesState;
  if(g===15)return startBig2('series',rounds,finish);
  /* 其餘四種：交換休閒錢包/姓名，攔截回大廳與結算次數（最小侵入） */
  const savedCash=leisure.cash,savedName=leisure.name;
  leisure.cash=st.cash;leisure.name=st.player.name;
  const origShowLeisure=showLeisure;
  let settled=0,wasSettle=false,done=false;
  const cleanup=()=>{
    if(g!==9)st.cash=leisure.cash; /* 黑傑克直接用seriesState.cash錢包 */
    leisure.cash=savedCash;leisure.name=savedName;
    showLeisure=origShowLeisure;clearInterval(poll);
  };
  const exit=()=>{if(done)return;done=true;cleanup();finish();};
  showLeisure=exit;
  if(g===9)startBj('series');else if(g===8)startRoulette('series');
  else if(g===2)startYabao('series');else if(g===12)startSoli('series');
  /* 離開賭桌走showLeisure攔截結束本場（適配明標） */
  const stateOf=()=>g===9?bj:g===8?roul:g===2?yabao:soli;
  const poll=setInterval(()=>{
    if(done)return clearInterval(poll);
    const s=stateOf();if(!s)return;
    const isSettle=s.phase==='settle';
    if(isSettle&&!wasSettle)settled++;
    wasSettle=isSettle;
    if(isSettle&&settled>=rounds){
      canvas.querySelectorAll('button.hot').forEach(b=>{
        if(b.dataset.label==='再來一局'||b.dataset.label==='回大廳'){
          b.dataset.label='繼續比賽';b.textContent='繼續比賽';
          b.onclick=e=>{e.stopPropagation();exit();};
        }});
      buildTouch();
    }
  },250);
}
function srScorePanel(group,scores,prev,round,done){
  /* 0x459620：面板 (160,150,400x80)，欄 x=235+80i 寬80，
     姓名 y153、本場 y173、累積/小計 y193/213，白字置中 */
  srBracket('');
  rect(160,150,400,80,'rgba(0,0,0,.85)');
  const center=(x,y,s)=>txt(x-40,y,s,{size:15,w:80,align:'center',color:'#fff'});
  group.forEach((idx,i)=>{
    const x=235+i*80;
    center(x,153,R3.series[idx].name);
    if(round===2){center(x,173,String(scores[i]));}
    else{
      center(x,173,String(scores[i]-prev[i]));
      center(x,193,String(scores[i]));
      center(x,213,String(seriesState.cum[idx]+scores[i]));
    }
  });
  txt(165,173,round===2?STR(3022):STR(3023),{size:15,color:'#fff'});
  if(round===1){
    txt(165,193,STR(3025).replace('%s',STR(3005+seriesState.stage)),
      {size:15,color:'#fff'});
    txt(165,213,STR(3024),{size:15,color:'#fff'});
  }
  advanceHot('繼續',done);buildTouch();
}
function srFail(){ /* 0x4590e0：sr_fail (200,150) 217x113 + out.wav */
  clearScreen('series-fail');rect(0,0,640,480,'#000');
  img('sr_fail',200,150,217,113);sfx('out');sceneMusic(5);
  advanceHot('回主選單',showMenu);buildTouch();
}
function srFinal(){
  const st=seriesState;
  const champ=st.lastOrder[0].idx;
  if(champ===st.playerIdx)sfx('champion'); /* champion.wav 時機推定 */
  srBracket(STR(3008).replace('%s',R3.series[champ].name));
  advanceHot('繼續',()=>{
    /* 0x457750：玩家槽位<=冠軍槽位才進排名判定，否則 sr_fail */
    const pSlot=st.slots.indexOf(st.playerIdx);
    const cSlot=st.slots.indexOf(champ);
    if(pSlot>cSlot)return srFail();
    srRankCheck();
  });
  buildTouch();
}
function srRankCheck(){ /* 0x459110：累積分數與名人堂五筆比較，
   破紀錄字串3018、未破3017，寫回排名 */
  const st=seriesState,rank=srRankData();
  const score=st.cum[st.playerIdx];
  let pos=rank.rows.findIndex(r=>score>r.score);
  if(pos<0&&rank.rows.length<5)pos=rank.rows.length; /* 未滿五筆直接入榜 */
  if(pos<0){
    msgBox(STR(3017).replace('%d',score),showSeriesRank);return;
  }
  rank.rows.splice(pos,0,{id:st.playerIdx,score,extra:st.edition,
    name:st.player.name});
  rank.rows=rank.rows.slice(0,5);srSaveRank(rank);
  msgBox(STR(3018).replace('%d',score),showSeriesRank);
}

showBoot();

/* ---------- 第三輪新賭局：輪盤(8)／押寶(2)／接龍(12) ----------
   證據：work_game3/games/evidence.md。原版 exe 只靜態反組譯，絕未執行。
   共通：休閒場所24金額陣列（gbdata B4）輪盤 min100 max2000、押寶 min100 max5000（推定欄位語意，
   與黑傑克100-5000交叉吻合）；語音變體 digit=B4 f402=1（handler 0x4533da/0x42e986
   讀 place+0x192 組 ru%1d/yb%d 檔名，已證實），故用 ru1 與 yb1 語音。
   籌碼面額選擇為共同 handler flags0x22 籌碼UI（0x447340）之簡化呈現（推定操作方式）：
   點 panel 籌碼切換面額，再點下注區落注。 */
const CHIP_DENOMS=[100,500,1000,5000]; /* 輪盤上限2000故只用前三面額 */
const CHIP_ROWS={100:2,500:3,1000:4,5000:5}; /* CHIPS/chipval 格序（BJ D23） */
function chipSelector(state,render){
  const row=chipRow(state.denom); /* 面額50/2000/10000等無CHIP_ROWS格序，依chipval列序 */
  sprite('chips',300,418,30,30,row*30,390);
  sprite('chipval',299,450,32,15,row*15,195);
  txt(334,428,fmt(state.denom),{size:14,color:'#ffe680'});
  hot(295,414,80,58,'籌碼'+state.denom,()=>{
    if(state.phase&&state.phase!=='bet')return; /* 開球/開盅/結算中不可換面額 */
    const ds=state.denoms||CHIP_DENOMS;state.denom=ds[(ds.indexOf(state.denom)+1)%ds.length];sfx('chipdrop');render();
  },{disabled:!!state.phase&&state.phase!=='bet',
     touchLabel:'籌碼'+fmt(state.denom)+'（切換）',touchOrder:-10});
}
function betMarker(x,y,amt){
  sprite('chips',x-15,y-15,30,30,chipRow(amt)*30,390);
  txt(x-20,y+16,fmt(amt),{size:12,w:40,align:'center',color:'#ffe680'});
}
function logicalXY(e){
  const r=canvas.getBoundingClientRect(),s=r.width/640;
  return{x:(e.clientX-r.left)/s,y:(e.clientY-r.top)/s};
}

/* ---------- 輪盤（handler 0x453050，HELP08） ----------
   桌布 TAB08-23（場所24無 TAB08-24 檔，-23/-25 為既有變體，選-23推定）。
   下注區按鈕座標已證實：7d0 (36,38,570,164) 號碼區、7d1 (86,202,480,125) 外圍區、
   ro_btn 7d2 (364,419)／7d3 (391,419) 27x41（用途推定：開球／清除）。
   號碼 0,00,1-36 共38格（HELP08-1）；下注次數上限21（0x45364c cmp 0x15，已證實）。
   賠率 HELP08-3/4/5：一賠三十六／十二／六／九／十八等為總返還倍數
   （例：押六個號碼1000贏得6000），故返還=下注x36/涵蓋號碼數；
   一賠三區返還3倍、一賠二區返還2倍。紅號依桌布原圖讀取。 */
function gambleCash(st){return st.mode==='rpg'?rpg.cash:leisure.cash;}
function gambleAdd(st,v){if(st.mode==='rpg')rpg.cash+=v;else leisure.cash+=v;}
function gambleHud(st){
  if(st.mode==='rpg')drawRpgHud();
  else drawHud({photo:'photoroc',dateText:leisure.name,cashText:fmt(leisure.cash)});
}
let roul=null;
const ROUL_RED=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
function startRoulette(mode,opts){
  opts=opts||{};
  const maxBet=opts.maxBet||2000;
  roul={mode,phase:'bet',bets:[],minBet:opts.minBet||100,maxBet,
    back:opts.back||null,opts:{minBet:opts.minBet,maxBet:opts.maxBet,back:opts.back||null},
    denom:opts.minBet||100,
    denoms:[100,500,1000,5000,10000,50000].filter(v=>v<=maxBet),
    result:null,msg:'',net:0};
  if(!roul.denoms.includes(roul.denom))roul.denoms.push(roul.denom);
  roul.denoms.sort((a,b)=>a-b);
  sceneMusic(6);voice('ru1-bet');renderRoulette();
}
function roulNumbersAt(x,y){
  /* 號碼區幾何：0/00欄 x36-86；12欄 x86-566（欄寬40）；2to1欄 x566-606；
     三列 y38-202（列高54.67），列號碼上3c+3/中3c+2/下3c+1（桌布原圖） */
  const rowH=164/3,row=Math.min(2,Math.max(0,Math.floor((y-38)/rowH)));
  const nearRowEdge=Math.abs((y-38)%rowH)<10||Math.abs((y-38)%rowH-rowH)<10;
  const rows=nearRowEdge?[row-1,row,row+1].filter(r=>r>=0&&r<=2):[row];
  if(x>=566)return{kind:'column',rows:[row],label:'2 to 1'};
  if(x<86){
    const nums=new Set();
    rows.forEach(r=>nums.add(r===0?37:0)); /* 37=00（handler 0x453b96 cmp 0x25） */
    if(y>110&&y<130){nums.add(0);nums.add(37);}
    if(x>76)rows.forEach(r=>nums.add(3-r)); /* 貼近1/2/3欄邊界含鄰號（推定） */
    return{kind:'numbers',nums:[...nums]};
  }
  const col=Math.min(11,Math.floor((x-86)/40));
  const frac=(x-86)%40;
  const cols=frac<10?[col-1,col]:frac>30?[col,col+1]:[col];
  const nums=new Set();
  cols.filter(c=>c>=0&&c<=11).forEach(c=>rows.forEach(r=>nums.add(3*c+3-r)));
  if(col===0&&frac<10)rows.forEach(r=>nums.add(r===0?37:0));
  return{kind:'numbers',nums:[...nums].sort((a,b)=>a-b)};
}
function roulOutsideAt(x,y){
  if(y<264){ /* 1st/2nd/3rd 12 */
    const i=Math.min(2,Math.max(0,Math.floor((x-86)/160)));
    return{kind:'dozen',i,label:['1st 12','2nd 12','3rd 12'][i]};
  }
  const labels=['1-18','EVEN','RED','BLACK','ODD','19-36'];
  const i=Math.min(5,Math.max(0,Math.floor((x-86)/80)));
  return{kind:'even',i,label:labels[i]};
}
function roulWin(bet,result){ /* 回傳總返還倍數，0=輸 */
  if(bet.kind==='numbers')return bet.nums.includes(result)?36/bet.nums.length:0;
  if(result===0||result===37)return 0;
  if(bet.kind==='column')return (result%3===(3-bet.rows[0])%3)?3:0;
  if(bet.kind==='dozen')return Math.floor((result-1)/12)===bet.i?3:0;
  if(bet.kind==='even'){
    const ok=[result<=18,result%2===0,ROUL_RED.has(result),
              !ROUL_RED.has(result),result%2===1,result>=19][bet.i];
    return ok?2:0;
  }
  return 0;
}
function roulPlace(bet,x,y){
  if(roul.phase!=='bet')return;
  if(roul.bets.length>=21){roul.msg='下注之次數已達上限 (21 次)';return renderRoulette();}
  if(roul.bets.reduce((s,b)=>s+b.amt,0)+roul.denom>roul.maxBet){
    roul.msg=STR(1019);return renderRoulette();}
  if(gambleCash(roul)<roul.denom){roul.msg='哎喲，錢不夠！';return renderRoulette();}
  gambleAdd(roul,-roul.denom);
  roul.bets.push(Object.assign({},bet,{amt:roul.denom,x,y}));
  roul.msg='押 '+fmt(roul.bets.reduce((s,b)=>s+b.amt,0));
  sfx('chipdrop');renderRoulette();
}
function renderRoulette(){
  clearScreen('roulette');
  img('tab08-23',0,0,640,400);
  gambleHud(roul);
  roul.bets.forEach(b=>betMarker(b.x,b.y,b.amt));
  if(roul.phase==='spin'||roul.phase==='settle'){
    const name=roul.result===37?'rol-00':roul.result===0?'rol-0':
      'rol-'+String(roul.result).padStart(2,'0'); /* rol-0/rol-00分圖（0x47c7cc） */
    img(name,220,235,200,150); /* rol-%02d 原圖200x150；座標推定 */
  }
  if(roul.msg)txt(120,368,roul.msg,{size:16,w:400,align:'center',color:'#ffe680'});
  chipSelector(roul,renderRoulette);
  const spinBtn=sprite('ro_btn',364,419,27,41,0,164);
  const clearBtn=sprite('ro_btn',391,419,27,41,82,164);
  hot(36,38,570,164,'號碼區下注',e=>{const p=logicalXY(e);
    roulPlace(roulNumbersAt(p.x,p.y),p.x,p.y);},{noTouch:true});
  hot(86,202,480,125,'外圍區下注',e=>{const p=logicalXY(e);
    roulPlace(roulOutsideAt(p.x,p.y),p.x,p.y);},{noTouch:true});
  /* 豎版大按鈕押注（使用者追加適配）：對應原外圍區/0/00 下注格，
     單一號碼仍點原畫面號碼區（座標型操作不逐格做按鈕） */
  [['押小 1-18',{kind:'even',i:0,label:'1-18'},126,292],
   ['押雙',{kind:'even',i:1,label:'EVEN'},206,292],
   ['押紅',{kind:'even',i:2,label:'RED'},286,292],
   ['押黑',{kind:'even',i:3,label:'BLACK'},366,292],
   ['押單',{kind:'even',i:4,label:'ODD'},446,292],
   ['押大 19-36',{kind:'even',i:5,label:'19-36'},526,292],
   ['押前12',{kind:'dozen',i:0,label:'1st 12'},166,233],
   ['押中12',{kind:'dozen',i:1,label:'2nd 12'},326,233],
   ['押後12',{kind:'dozen',i:2,label:'3rd 12'},486,233],
   ['押0',{kind:'numbers',nums:[0]},61,160],
   ['押00',{kind:'numbers',nums:[37]},61,80]
  ].forEach((b,i)=>hot(0,430,10,10,b[0],()=>roulPlace(b[1],b[2],b[3]),
    {touchOnly:true,touchOrder:i,disabled:roul.phase!=='bet'}));
  hot(364,419,27,41,roul.phase==='settle'?'再來一局':'開球',()=>{
    if(roul.phase==='settle')return startRoulette(roul.mode,roul.opts);
    if(roul.phase!=='bet')return;
    const stake0=roul.bets.reduce((s,b)=>s+b.amt,0);
    if(stake0<roul.minBet){
      roul.msg=stake0===0?STR(1037):STR(1020);return renderRoulette();}
    roulSpin();
  },{hover:on=>spinBtn.style.backgroundPosition='0 '+(on?-41:0)+'px'});
  hot(391,419,27,41,'清除下注',()=>{
    if(roul.phase!=='bet')return;
    gambleAdd(roul,roul.bets.reduce((s,b)=>s+b.amt,0));
    roul.bets=[];roul.msg='';renderRoulette();
  },{hover:on=>clearBtn.style.backgroundPosition='0 '+(on?-123:-82)+'px',
     touchRole:'back',touchOrder:1});
  hot(590,405,45,70,'離開賭桌',()=>{
    if(roul.phase==='spin')return; /* 開球中離桌清計時器會卡死且下注遺失 */
    if(roul.phase==='bet')gambleAdd(roul,roul.bets.reduce((s,b)=>s+b.amt,0));
    if(roul.back)roul.back();else showLeisure();
  },{disabled:roul.phase==='spin',
     onRight:()=>{if(roul.phase!=='spin')showHelp(8,renderRoulette);},
     touchRightLabel:'玩法說明',touchOrder:0});
  buildTouch();
}
function roulSpin(){
  roul.phase='spin';roul.result=Math.floor(Math.random()*38); /* 0-36,37=00 */
  sfx('ru-draw'); /* ru-draw.wav（0x453829） */
  let n=0;
  const tick=()=>{
    if(n++<10){roul.result=Math.floor(Math.random()*38);renderRoulette();
      return after(110,tick);}
    roul.result=Math.floor(Math.random()*38);
    sfx('ru-drop'); /* ru-drop.wav（0x45389c） */
    const stake=roul.bets.reduce((s,b)=>s+b.amt,0);
    const back=roul.bets.reduce((s,b)=>s+b.amt*roulWin(b,roul.result),0);
    gambleAdd(roul,back);roul.net=back-stake;roul.phase='settle';
    const label=roul.result===37?'00':String(roul.result);
    roul.msg=label+' 號　'+(roul.net>0?'贏 '+fmt(roul.net):
      roul.net<0?'輸 '+fmt(-roul.net):'平手');
    voice(roul.result===37||roul.result===0?'ru1-0':'ru1-'+String(roul.result).padStart(2,'0'));
    if(back>0)after(700,()=>voice('ru1-win'));
    renderRoulette();
  };
  tick();
}

/* ---------- 押寶（handler 0x42d570，HELP02） ----------
   桌布 TAB02-24（場所24原圖）。16下注區座標表已證實：
   x表0x479810／y表0x479850／w表0x479890=96／h表0x4798d0，id自0x27d9起。
   區序：0-5下排點數1-6、6單、7雙、8大、9小、10-12左豹子1-3、13-15右豹子4-6
   （依桌布原圖位置對應，推定區序-意義對照）。
   go鈕 (368,422,46,35) 已證實（0x42d67e後）；dicetray/dices2 原圖。
   規則 HELP02：三骰合計11-18大、3-10小（handler cmp 0xa 已證實）、
   三骰相同為豹子；單/雙/大/小賠一倍（淨利），豹子時莊家全吃；
   點數單骰賠一倍、雙骰賠兩倍（三骰同點推定賠三倍）；豹子賠一百倍
   （範例二：押六號豹子100贏10000）。 */
let yabao=null;
const YB_AREAS=[
  {x:32,y:296,w:96,h:96,kind:'num',n:1},{x:128,y:296,w:96,h:96,kind:'num',n:2},
  {x:224,y:296,w:96,h:96,kind:'num',n:3},{x:320,y:296,w:96,h:96,kind:'num',n:4},
  {x:416,y:296,w:96,h:96,kind:'num',n:5},{x:512,y:296,w:96,h:96,kind:'num',n:6},
  {x:128,y:16,w:96,h:128,kind:'odd'},{x:128,y:152,w:96,h:128,kind:'even'},
  {x:416,y:16,w:96,h:128,kind:'big'},{x:416,y:152,w:96,h:128,kind:'small'},
  {x:32,y:16,w:96,h:80,kind:'triple',n:1},{x:32,y:104,w:96,h:80,kind:'triple',n:2},
  {x:32,y:192,w:96,h:80,kind:'triple',n:3},{x:512,y:16,w:96,h:80,kind:'triple',n:4},
  {x:512,y:104,w:96,h:80,kind:'triple',n:5},{x:512,y:192,w:96,h:80,kind:'triple',n:6}];
const YB_LABEL=a=>a.kind==='num'?a.n+'點':a.kind==='triple'?a.n+'號豹子':
  {odd:'單',even:'雙',big:'大',small:'小'}[a.kind];
function startYabao(mode,opts){
  opts=opts||{};
  const maxBet=opts.maxBet||5000;
  yabao={mode,phase:'bet',bets:{},minBet:opts.minBet||100,maxBet,
    back:opts.back||null,opts:{minBet:opts.minBet,maxBet:opts.maxBet,back:opts.back||null},
    denom:opts.denom||opts.minBet||100,
    denoms:[100,500,1000,5000,10000,50000].filter(v=>v<=maxBet),
    dice:null,msg:'',net:0};
  if(!yabao.denoms.includes(yabao.denom))yabao.denoms.push(yabao.denom);
  yabao.denoms.sort((a,b)=>a-b);
  sceneMusic(6);voice('yb1-bet');renderYabao();
}
function yabaoNet(bet,dice){ /* 回傳淨利倍數 */
  const total=dice[0]+dice[1]+dice[2];
  const triple=dice[0]===dice[1]&&dice[1]===dice[2];
  if(bet.kind==='triple')return triple&&dice[0]===bet.n?100:-1;
  if(triple){
    /* 出豹子：押大/小/單/雙莊家通賠，押點數算輸（HELP02-2五、範例二
       六號豹子：押雙/大各贏100、押六號為輸） */
    return bet.kind==='num'?-1:1;
  }
  if(bet.kind==='num'){
    const c=dice.filter(d=>d===bet.n).length;
    return c>0?c:-1; /* 單骰一倍、雙骰兩倍 HELP02-2三 */
  }
  const ok={odd:total%2===1,even:total%2===0,big:total>=11,small:total<=10}[bet.kind];
  return ok?1:-1;
}
function renderYabao(){
  clearScreen('yabao');
  img('tab02-24',0,0,640,400);
  gambleHud(yabao);
  Object.entries(yabao.bets).forEach(([i,amt])=>{
    const a=YB_AREAS[+i];betMarker(a.x+a.w-22,a.y+22,amt);});
  if(yabao.dice){
    /* 骰子置於桌布中央碗位（座標推定）；dicetray 原圖黑角未烘alpha故不疊 */
    yabao.dice.forEach((d,i)=>
      sprite('dices2',270+i*36,92,34,34,(d-1)*34,204));
  }
  if(yabao.msg)txt(120,368,yabao.msg,{size:16,w:400,align:'center',color:'#ffe680'});
  chipSelector(yabao,renderYabao);
  YB_AREAS.forEach((a,i)=>{
    hot(a.x,a.y,a.w,a.h,'押'+YB_LABEL(a),()=>{
      if(yabao.phase!=='bet')return;
      if(gambleCash(yabao)<yabao.denom){yabao.msg='哎呀，錢不夠！';return renderYabao();}
      if((yabao.bets[i]||0)+yabao.denom>yabao.maxBet){yabao.msg=STR(1019);return renderYabao();}
      gambleAdd(yabao,-yabao.denom);yabao.bets[i]=(yabao.bets[i]||0)+yabao.denom;
      yabao.msg='押 '+fmt(Object.values(yabao.bets).reduce((s,v)=>s+v,0));
      sfx('chipdrop');renderYabao();
    },{touchOrder:i,disabled:yabao.phase!=='bet'});
  });
  const go=sprite('go',368,422,46,35,0,70);
  hot(368,422,46,35,yabao.phase==='settle'?'再來一局':'開盅',()=>{
    if(yabao.phase==='settle')return startYabao(yabao.mode,yabao.opts);
    if(yabao.phase!=='bet')return;
    const stake=Object.values(yabao.bets).reduce((s,v)=>s+v,0);
    if(stake<yabao.minBet){
      yabao.msg=stake===0?STR(1037):STR(1020);return renderYabao();}
    yabaoOpen(stake);
  },{hover:on=>go.style.backgroundPosition='0 '+(on?-35:0)+'px'});
  hot(420,422,60,40,'清除下注',()=>{
    if(yabao.phase!=='bet')return;
    gambleAdd(yabao,Object.values(yabao.bets).reduce((s,v)=>s+v,0));
    yabao.bets={};yabao.msg='';renderYabao();
  },{touchRole:'back',touchOrder:1});
  hot(590,405,45,70,'離開賭桌',()=>{
    if(yabao.phase==='open')return; /* 開盅中離桌清計時器會卡死且下注遺失 */
    if(yabao.phase==='bet')
      gambleAdd(yabao,Object.values(yabao.bets).reduce((s,v)=>s+v,0));
    if(yabao.back)yabao.back();else showLeisure();
  },{disabled:yabao.phase==='open',
     onRight:()=>{if(yabao.phase!=='open')showHelp(2,renderYabao);},
     touchRightLabel:'玩法說明',touchOrder:0});
  buildTouch();
}
function yabaoOpen(stake){
  yabao.phase='open';voice('yb1-open');sfx('dicesh');
  let n=0;
  const tick=()=>{
    yabao.dice=[0,0,0].map(()=>1+Math.floor(Math.random()*6));
    renderYabao();
    if(n++<8)return after(110,tick);
    const dice=yabao.dice,total=dice[0]+dice[1]+dice[2];
    const triple=dice[0]===dice[1]&&dice[1]===dice[2];
    let net=0;
    Object.entries(yabao.bets).forEach(([i,amt])=>{
      net+=amt*yabaoNet(YB_AREAS[+i],dice);});
    gambleAdd(yabao,stake+net);yabao.net=net;yabao.phase='settle';
    yabao.msg=(triple?dice[0]+'號豹子':total+' 點 '+(total>=11?'大':'小'))+
      '　'+(net>0?'贏 '+fmt(net):net<0?'輸 '+fmt(-net):'平手');
    /* 語音：逐骰 yb1-%02d 後總點 yb1-t%02d／豹子 yb1-ttt（0x42e73b-0x42e7da） */
    dice.forEach((d,i)=>after(i*450,()=>voice('yb1-'+String(d).padStart(2,'0'))));
    after(1400,()=>voice(triple?'yb1-ttt':'yb1-t'+String(total).padStart(2,'0')));
    renderYabao();
  };
  tick();
}

/* ---------- 接龍（handler 0x44aa00，HELP12） ----------
   桌布 TAB12-24（場所24原圖）。四人各13張、黑桃7先打、逆時針（下→右→上→左，
   與大老二同向推定）、每次一張；7起點向上6..1、向下8..K、同花色一列。
   有牌可打不得蓋牌；無牌可打蓋一張（第一位蓋牌者第一張不得為A）。
   計分：蓋牌點數和A=1..K=13，失分最少優勝；同分比蓋牌張數少、再比先出完。
   賠付：小頭/中頭/大頭輸基本額1/2/3倍；失分50分以上「超級」輸額加倍；
   優勝者未蓋牌「脫手」其餘加倍。基本額5000（B4場所24接龍min=max=5000推定）。
   未解不實作：紅K獨得條款（HELP12-3c語意未明）、AI策略（推定）、牌列座標（推定）。
   花色索引沿game2：0梅花1方塊2紅心3黑桃，故黑桃7={s:3,r:7}。 */
let soli=null;
const SOLI_BASE=5000;
function startSoli(mode,opts){
  opts=opts||{};
  const deck=shuffledDeck(1);
  soli={mode,base:opts.base||SOLI_BASE,back:opts.back||null,
    phase:'play',hands:[0,1,2,3].map(()=>deck.splice(0,13)),
    covered:[[],[],[],[]],rows:[null,null,null,null],turn:0,msg:'',
    firstCoverDone:false,finishOrder:[],net:0,scores:null,
    lastPlayed:[null,null,null,null],fourK:-1};
  soli.hands.forEach(h=>h.sort((a,b)=>a.s-b.s||a.r-b.r));
  soli.turn=soli.hands.findIndex(h=>h.some(c=>c.s===3&&c.r===7));
  soli.first=true;sceneMusic(6);sfx('pokwash');
  /* 發牌後一家獨得四張K即優勝、本局結束（HELP12-3c） */
  soli.fourK=soli.hands.findIndex(h=>h.filter(c=>c.r===13).length===4);
  if(soli.fourK>=0)return soliSettle();
  renderSoli();
  /* AI排程統一由render守衛，避免HELP返回後重複/遺失 */
}
function soliPlayable(card){
  if(soli.first)return card.s===3&&card.r===7;
  if(card.r===7)return true;
  const row=soli.rows[card.s];
  return !!row&&(card.r===row[0]-1||card.r===row[1]+1);
}
function soliPlay(player,card){
  const hand=soli.hands[player];
  hand.splice(hand.indexOf(card),1);
  if(!soli.rows[card.s])soli.rows[card.s]=[7,7];
  else if(card.r<soli.rows[card.s][0])soli.rows[card.s][0]=card.r;
  else soli.rows[card.s][1]=card.r;
  soli.first=false;soli.lastPlayed[player]=card;sfx('pokdraw');
  soliAdvance(player);
}
function soliCover(player,card){
  const hand=soli.hands[player];
  hand.splice(hand.indexOf(card),1);
  soli.covered[player].push(card);soli.firstCoverDone=true;sfx('pokdraw');
  soliAdvance(player);
}
function soliAdvance(player){
  if(soli.hands[player].length===0&&!soli.finishOrder.includes(player))
    soli.finishOrder.push(player);
  if(soli.hands.every(h=>h.length===0))return soliSettle();
  soli.turn=(player+1)%4;renderSoli();
  /* AI排程統一由render守衛，避免HELP返回後重複/遺失 */
}
function soliAiTurn(){ /* AI推定：打最小可打牌；無牌蓋最大點數牌 */
  if(!soli||soli.phase!=='play'||soli.turn===0)return;
  const p=soli.turn,hand=soli.hands[p];
  const playable=hand.filter(soliPlayable).sort((a,b)=>a.r-b.r);
  if(playable.length)return soliPlay(p,playable[0]);
  let cands=hand.slice();
  if(!soli.firstCoverDone)cands=cands.filter(c=>c.r!==1);
  if(!cands.length)cands=hand.slice();
  soliCover(p,cands.sort((a,b)=>b.r-a.r)[0]);
}
function soliHuman(card){
  if(soli.phase!=='play'||soli.turn!==0)return;
  const hand=soli.hands[0];
  const hasPlayable=hand.some(soliPlayable);
  if(hasPlayable){
    if(!soliPlayable(card)){soli.msg='有牌可打，不得蓋牌';return renderSoli();}
    soli.msg='';return soliPlay(0,card);
  }
  if(!soli.firstCoverDone&&card.r===1){
    soli.msg='第一張蓋牌不得為A';return renderSoli();}
  soli.msg='';soliCover(0,card);
}
function soliSettle(){
  soli.notes='';
  soli.phase='settle';
  const names=[soli.mode==='rpg'?rpg.name:leisure.name,'老史','韓龍','羅修'];
  const fourK=soli.fourK>=0;
  /* 四張K：其餘三家計算手中十三張總分（HELP12-3c）；一般：蓋牌點數和 */
  const scores=fourK?soli.hands.map(h=>h.reduce((a,c)=>a+c.r,0)):
    soli.covered.map(cs=>cs.reduce((a,c)=>a+c.r,0));
  soli.scores=scores;
  let rank;
  if(fourK){
    rank=[soli.fourK].concat([0,1,2,3].filter(i=>i!==soli.fourK)
      .sort((a,b)=>scores[a]-scores[b]));
  }else{
    rank=[0,1,2,3].sort((a,b)=>scores[a]-scores[b]||
      soli.covered[a].length-soli.covered[b].length||
      soli.finishOrder.indexOf(a)-soli.finishOrder.indexOf(b));
  }
  const winner=rank[0],heads={};
  rank.slice(1).forEach((pp,i)=>{heads[pp]=i+1;}); /* 1小頭2中頭3大頭 */
  const tuoshou=!fourK&&soli.covered[winner].length===0;
  const tuoshou7=tuoshou&&soli.lastPlayed[winner]&&
    soli.lastPlayed[winner].r===7; /* 脫手七：最後所出之牌為7（HELP12-3b） */
  let net=0;const notes=[];
  rank.slice(1).forEach(pp=>{
    let pay=soli.base*heads[pp];
    if(scores[pp]>=50)pay*=2; /* 超級：失分50分以上（HELP12-3a） */
    if(tuoshou7)pay*=4; /* 脫手加倍外再加倍（即加四倍） */
    else if(tuoshou)pay*=2; /* 脫手加倍 */
    if(fourK)pay*=2; /* 四張K輸額加倍（與超級疊加推定） */
    if(pp===0)net-=pay;else if(winner===0)net+=pay;
    notes.push(names[pp]+'失分'+scores[pp]+'輸'+fmt(pay));
  });
  const before=gambleCash(soli);
  gambleAdd(soli,net);
  if(gambleCash(soli)<0)gambleAdd(soli,-gambleCash(soli)); /* 現金不為負 */
  const actual=gambleCash(soli)-before;
  soli.net=actual;soli.winner=winner;
  soli.msg=(fourK?'獨得四張K　':'')+
    (winner===0?'優勝':'優勝 '+names[winner])+
    '　'+(actual>0?'贏 '+fmt(actual):actual<0?'輸 '+fmt(-actual):'平手');
  soli.notes=notes.join('　');
  sfx(actual>0?'win':actual<0?'lose':'push');
  renderSoli();
}
function soliCardEl(card,x,y){
  return sprite(SUIT_IMG[card.s],x,y,36,48,(card.r-1)*48,624);
}
function renderSoli(){
  clearScreen('soli');
  img('tab12-24',0,0,640,400);
  gambleHud(soli);
  const names=[soli.mode==='rpg'?rpg.name:leisure.name,'老史','韓龍','羅修'];
  /* 三家牌背＋名稱（座標推定，比照大老二版面） */
  soli.hands[2].forEach((c,i)=>sprite('pokerbk',215+i*17,0,71,96,0,960));
  soli.hands[3].forEach((c,i)=>{
    const e=sprite('pokerbk',0,40+i*17,71,96,0,960);e.style.transform='rotate(90deg)';});
  soli.hands[1].forEach((c,i)=>{
    const e=sprite('pokerbk',569,40+i*17,71,96,0,960);e.style.transform='rotate(90deg)';});
  txt(270,100,names[2]+' '+soli.hands[2].length+'張',{size:14,w:100,align:'center'});
  txt(8,250,names[3]+' '+soli.hands[3].length+'張',{size:14});
  txt(560,250,names[1]+' '+soli.hands[1].length+'張',{size:14});
  /* 中央四列花色（座標推定） */
  for(let s=0;s<4;s++){
    const row=soli.rows[s];if(!row)continue;
    for(let r=row[0];r<=row[1];r++)
      soliCardEl({s,r},190+(r-1)*20,118+s*52);
  }
  /* 蓋牌數 */
  soli.covered.forEach((cs,i)=>{
    if(cs.length)txt([520,560,300,8][i],[368,278,128,278][i],
      '蓋'+cs.length+'張',{size:13,color:'#ffe680'});});
  if(soli.msg)txt(70,368,soli.msg,{size:16,w:500,align:'center',color:'#ffe680'});
  if(soli.phase==='settle'&&soli.notes)
    txt(70,340,soli.notes,{size:14,w:500,align:'center'});
  /* 玩家手牌 */
  const hand=soli.hands[0];
  const suitName=['梅花','磚塊','紅桃','黑桃']; /* 0x47c288花色字串 */
  const rankName=r=>r===1?'A':r===11?'J':r===12?'Q':r===13?'K':String(r);
  hand.forEach((c,i)=>{
    const x=320-(hand.length*17)/2+i*17-27;
    cardEl(c,x,270,false);
    hot(x,270,17,96,suitName[c.s]+rankName(c.r),()=>soliHuman(c),
      {disabled:soli.phase!=='play'||soli.turn!==0,noTouch:true});
  });
  if(soli.phase==='settle'){
    hot(270,418,100,44,'再來一局',()=>startSoli(soli.mode,soli));
    hot(380,418,100,44,soli.back?'回場所':'回大廳',
      ()=>soli.back?soli.back():showLeisure());
  }
  if(soli.phase==='play'&&soli.turn!==0&&!soli._aiPending){
    soli._aiPending=true;after(500,()=>{soli._aiPending=false;soliAiTurn();});}
  hot(590,405,45,70,'離開賭桌',()=>soli.back?soli.back():showLeisure(),
    {onRight:()=>showHelp(12,renderSoli),touchRightLabel:'玩法說明'});
  buildTouch();
}


/* ---------- 第四輪新賭局：擲雙骰(13)／撿紅點(0)／梭哈(11) ----------
   證據：work_game4/games/evidence.md。原版 exe 只靜態反組譯，絕未執行。
   選型：擲雙骰第一優先（HELP13 規則齊全＋handler 0x45a0a0 結果判定已證實）；
   撿紅點（HELP00 計分/勝負齊全，場所24清單內）、梭哈（HELP11 牌型/說話/加注齊全，
   場所24清單內）。擲雙骰不在場所24清單（gbdata B4 已證實），不自創大廳圖示，
   入口為有此局之場所（賭友聯誼社5/千秋11/國技館13/豪客18/國際20）與 enterGamble 分派。
   金額：gbdata B4 場所金額陣列 min/max（推定欄位語意，同第三輪）：
   撿紅點場所24 100/100、梭哈場所24 1000/20000、擲雙骰場所5 500/500。
   AI 策略、牌桌座標（除已證實按鈕/名牌表外）皆推定，逐處註明。 */
const G4_NAMES=['你','老史','韓龍','羅修']; /* AI 名推定，比照接龍 */
const G4_SUIT=['梅花','磚塊','紅桃','黑桃']; /* 花色索引沿 game2；名稱序 HELP11-6 */
const g4RankName=r=>r===1?'A':r===11?'J':r===12?'Q':r===13?'K':String(r);
function g4Cash(st){return st.mode==='rpg'?rpg.cash:leisure.cash;}
function g4Add(st,v){if(st.mode==='rpg')rpg.cash+=v;else leisure.cash+=v;}
function g4Hud(st){
  if(st.mode==='rpg')drawRpgHud();
  else drawHud({photo:'photoroc',dateText:leisure.name,cashText:fmt(leisure.cash)});
}
function g4LeaveHot(st,helpId,render,refund){
  hot(590,405,45,70,'離開賭桌',()=>{if(refund)refund();st.back();},
    {onRight:()=>showHelp(helpId,render),touchRightLabel:'玩法說明'});
}
function g4Opts(mode,opts,defBase,defMax){
  opts=opts||{};
  return{mode:mode==='rpg'?'rpg':'leisure',
    base:opts.base||defBase,maxBet:opts.maxBet||defMax,
    back:opts.back||(mode==='rpg'?showTown:showLeisure)};
}

/* ---------- 擲雙骰（handler 0x45a0a0，HELP13） ----------
   已證實：flags0x21；go 鈕 (368,422,46,35) id0x7d1（0x45a109 push 序）；
   四座位名牌按鈕 id0x834+i，x表0x47cb10=[303,553,293,33]、
   y表0x47cb20=[357,192,9,192]、78x16；結果字串十棄權0x47cbe4／九通殺0x47cbdc／
   雙添0x47cbd4／七拿0x47cbcc／11拿倍0x47cbc4／沒事0x47cbbc；
   判定 0x45a58b 起：和=骰0+骰1+2，10棄權（out旗標、存活數-1）、9通殺（餘者out、
   存活數=1、取桌中所有）、偶數雙添 +基本額入桌（B2+0x28）、7拿 -基本額、
   11拿倍 -2基本額、其餘沒事；取額>=桌中額時只取桌中額且存活數=1（0x45a704）；
   結算 0x45a960：存活者得 桌中額-自己淨投入，棄權者 -自己淨投入；
   dice2.flc 動畫 (180,135) 280x210（0x45a8c0 push 推定座標序）。
   HELP13：各人下注基本額籌碼一個、輪流一次擲兩顆；桌中籌碼取盡本局結束。
   推定：先擲者為玩家、逆時針下→右→上→左、骰面座標、音效時機。
   未解不實作：能力/道具重擲（0x45a9f0 條件重擲、0x45aa80 機率判定）。 */
let dice13=null;
const D13_X=[303,553,293,33],D13_Y=[357,192,9,192];
function startDice13(mode,opts){
  const o=g4Opts(mode,opts,200,200);
  dice13=Object.assign(o,{phase:'play',pot:o.base*4,turn:0,dice:null,
    active:[true,true,true,true],putIn:[o.base,o.base,o.base,o.base],
    last:'',msg:'各人下注基本額 '+fmt(o.base)+'，輪流擲雙骰',net:0,results:null});
  if(g4Cash(dice13)<o.base)return msgBox(STR(1017),o.back);
  g4Add(dice13,-o.base); /* 基本額籌碼一個（HELP13-1） */
  sceneMusic(6);sfx('chipdrop');renderDice13();
}
function d13Apply(p,dice){
  const st=dice13,sum=dice[0]+dice[1];
  let edi=0,label;
  if(sum===10){label='十棄權';st.active[p]=false;}
  else if(sum===9){label='九通殺';edi=-st.pot;
    st.active=st.active.map((a,i)=>i===p);}
  else if(sum%2===0){label='雙添';edi=st.base;}
  else if(sum===7){label='七拿';edi=-st.base;}
  else if(sum===11){label='11拿倍';edi=-2*st.base;}
  else label='沒事';
  if(edi<0&&-edi>=st.pot){edi=-st.pot; /* 取盡（0x45a704） */
    if(sum!==9)st.active=st.active.map((a,i)=>i===p);}
  st.pot+=edi;st.putIn[p]+=edi;
  if(p===0&&edi!==0)g4Add(st,-edi); /* 添籌扣款／拿籌入帳（結算公式等價） */
  st.last=G4_NAMES[p]+' 擲出 '+dice[0]+'+'+dice[1]+'='+sum+'　'+label+
    (edi>0?'　添 '+fmt(edi):edi<0?'　拿 '+fmt(-edi):'');
  return label;
}
function d13Settle(){
  const st=dice13;st.phase='settle';
  const alive=st.active.findIndex(a=>a);
  st.results=st.putIn.map((v,i)=>i===alive?st.pot-v:-v); /* 0x45a960 */
  if(alive===0&&st.pot>0)g4Add(st,st.pot); /* 存活者取回桌中餘額 */
  st.net=st.results[0];
  st.msg='本局結束　'+(st.net>0?'贏 '+fmt(st.net):
    st.net<0?'輸 '+fmt(-st.net):'平手');
  sfx(st.net>0?'win':st.net<0?'lose':'push');
  renderDice13();
}
function d13Roll(p){
  const st=dice13;if(!st||st.phase!=='play')return;
  st.phase='rolling';sfx('dicesh');
  let n=0;
  const tick=()=>{
    st.dice=[1+Math.floor(Math.random()*6),1+Math.floor(Math.random()*6)];
    renderDice13();
    if(n++<7)return after(100,tick);
    sfx('dicedrop');
    d13Apply(p,st.dice);
    const aliveCount=st.active.filter(a=>a).length;
    if(aliveCount<=1||st.pot<=0)return d13Settle();
    st.phase='play';
    do{st.turn=(st.turn+1)%4;}while(!st.active[st.turn]);
    renderDice13();
    if(st.turn!==0)after(750,()=>d13Roll(st.turn));
  };
  tick();
}
function renderDice13(){
  const st=dice13;clearScreen('dice13');
  img('tab13-24',0,0,640,400); /* TAB13-24 原圖（場所24變體圖，推定選用） */
  g4Hud(st);
  G4_NAMES.forEach((nm,i)=>{
    const tw=Math.min(110,636-D13_X[i]);
    txt(D13_X[i],D13_Y[i],(i===0?(st.mode==='rpg'?rpg.name:leisure.name):nm)+
      (st.active[i]?'':'（棄權）'),{size:13,w:tw,fit:true,color:st.turn===i&&st.phase!=='settle'?'#ffe680':'#fff'});
    txt(D13_X[i],D13_Y[i]+16,'投入 '+fmt(st.putIn[i]),{size:12,w:tw,fit:true,color:'#ccc'});
  });
  betMarker(320,150,st.pot);
  txt(220,188,'桌中 '+fmt(st.pot),{size:16,w:200,align:'center',color:'#ffe680'});
  if(st.dice)st.dice.forEach((d,i)=>
    sprite('dices2',286+i*40,215,34,34,(d-1)*34,204)); /* 骰面原圖，座標推定 */
  if(st.last)txt(70,306,st.last,{size:16,w:500,align:'center',color:'#fff'});
  txt(70,330,st.msg,{size:15,w:500,align:'center',color:'#ffe680'});
  if(st.phase==='settle'&&st.results)
    txt(70,282,st.results.map((v,i)=>G4_NAMES[i]+' '+(v>=0?'+':'')+fmt(v)).join('　'),
      {size:14,w:500,align:'center'});
  const go=sprite('go',368,422,46,35,0,70);
  hot(368,422,46,35,st.phase==='settle'?'再來一局':'擲骰',()=>{
    if(st.phase==='settle')return startDice13(st.mode,st);
    if(st.phase==='play'&&st.turn===0)d13Roll(0);
  },{disabled:st.phase==='rolling'||(st.phase==='play'&&st.turn!==0),
     hover:on=>go.style.backgroundPosition='0 '+(on?-35:0)+'px'});
  hot(590,405,45,70,'離開賭桌',()=>{
    if(st.phase==='rolling')return; /* 擲骰中離桌清計時器會卡死 */
    if(st.phase!=='settle')g4Add(st,st.putIn[0]); /* 未結算退淨投入 */
    st.back();
  },{disabled:st.phase==='rolling',
     onRight:()=>{if(st.phase!=='rolling')showHelp(13,renderDice13);},
     touchRightLabel:'玩法說明'});
  buildTouch();
}

/* ---------- 撿紅點（handler 0x44fff0，HELP00） ----------
   已證實：flags0x21；座位原點 x表0x47c308=[405,405,5,5]、y表0x47c318=[360,70,70,360]，
   名牌按鈕 (x+183,y+5,44,15) id0x7d2+i（0x450217）。
   HELP00：四人各6張、翻開4張於桌面、餘牌背面朝下、發牌者下一家起逆時針；
   打一張後無論吃牌與否均翻餘牌最上一張；吃牌為點數和十（K吃K/Q吃Q/J吃J/10吃10）；
   唯紅牌與黑桃A計分，紅牌數字多少計多少、紅9/10/J/Q/K計10、紅A計20、黑桃A計10；
   總分220、基準55、各人得分-55 與基本額乘積為勝負數目；
   結束後換發牌者下一家發牌（切牌看牌未實作，列未解）。
   推定：首局發牌者為左家使玩家先打、自動選最高分吃牌對象、AI選牌、牌桌座標、音效。
   金額：場所24 基本額100（min=max=100）。未結算離桌不扣款（結算才扣，推定）。 */
let red0=null;
const R0_X=[405,405,5,5],R0_Y=[360,70,70,360];
function r0Score(c){ /* HELP00-2 計分：一副總分220 */
  if(c.s===3&&c.r===1)return 10; /* 黑桃A */
  if(c.s===1||c.s===2){ /* 紅牌：A20、9/10/J/Q/K皆10、其餘照數字 */
    if(c.r===1)return 20;return c.r>=9?10:c.r;}
  return 0;
}
function r0Eats(a,b){ /* HELP00-2 吃牌：和十或 K/Q/J/10 同點 */
  if(a.r>=10&&b.r>=10)return a.r===b.r;
  return a.r+b.r===10;
}
function startRed0(mode,opts){
  const o=g4Opts(mode,opts,100,100);
  const dealer=(opts&&opts.dealer!=null)?opts.dealer:3;
  const deck=shuffledDeck(1);
  red0=Object.assign(o,{phase:'play',dealer,onSettle:(opts&&opts.onSettle)||null,
    hands:[0,1,2,3].map(()=>deck.splice(0,6)),
    table:deck.splice(0,4),stock:deck,
    captured:[[],[],[],[]],turn:(dealer+1)%4,msg:'',net:0,scores:null,last:''});
  red0.hands.forEach(h=>h.sort((a,b)=>a.s-b.s||a.r-b.r));
  sceneMusic(6);sfx('pokwash');renderRed0();
  /* AI排程統一由render守衛，避免HELP返回後重複/遺失 */
}
function r0Resolve(p,card){ /* 打出/翻出一張：可吃則吃最高分對象（推定），否則置桌面 */
  const st=red0;
  let best=-1,bestScore=-1;
  st.table.forEach((t,i)=>{
    if(r0Eats(card,t)){const sc=r0Score(card)+r0Score(t);
      if(sc>bestScore){bestScore=sc;best=i;}}
  });
  if(best>=0){const t=st.table.splice(best,1)[0];
    st.captured[p].push(card,t);return t;}
  st.table.push(card);return null;
}
function r0Play(p,card){
  const st=red0;
  if(st.phase!=='play'||st.turn!==p||!st.hands[p].includes(card))return;
  const hand=st.hands[p];
  hand.splice(hand.indexOf(card),1);sfx('pokdraw');
  const ate1=r0Resolve(p,card);
  let flip=null,ate2=null;
  if(st.stock.length){flip=st.stock.pop();ate2=r0Resolve(p,flip);}
  st.last=G4_NAMES[p]+' 打 '+G4_SUIT[card.s]+g4RankName(card.r)+
    (ate1?' 吃 '+G4_SUIT[ate1.s]+g4RankName(ate1.r):'')+
    (flip?'　翻 '+G4_SUIT[flip.s]+g4RankName(flip.r)+
      (ate2?' 吃 '+G4_SUIT[ate2.s]+g4RankName(ate2.r):''):'');
  if(st.hands.every(h=>h.length===0))return r0Settle();
  st.turn=(p+1)%4;renderRed0();
  /* AI排程統一由render守衛，避免HELP返回後重複/遺失 */
}
function r0AiTurn(){ /* AI 推定：選立即得分最高之牌（吃牌分+翻牌未知不計） */
  const st=red0;
  if(!st||st.phase!=='play'||st.turn===0)return;
  const p=st.turn;let best=st.hands[p][0],bestVal=-1;
  st.hands[p].forEach(c=>{
    let v=0;st.table.forEach(t=>{if(r0Eats(c,t))v=Math.max(v,r0Score(c)+r0Score(t));});
    if(v>bestVal){bestVal=v;best=c;}
  });
  r0Play(p,best);
}
function r0Settle(){
  const st=red0;st.phase='settle';
  st.scores=st.captured.map(cs=>cs.reduce((s,c)=>s+r0Score(c),0));
  const due=(st.scores[0]-55)*st.base; /* HELP00-3 */
  const before=g4Cash(st);
  g4Add(st,due);
  if(g4Cash(st)<0)g4Add(st,-g4Cash(st)); /* 現金不為負，顯示實扣 */
  st.net=g4Cash(st)-before;
  st.msg='結算　'+st.scores.map((v,i)=>G4_NAMES[i]+v+'分').join('　')+
    '　'+(st.net>0?'贏 '+fmt(st.net):st.net<0?'輸 '+fmt(-st.net):'平手');
  sfx(st.net>0?'win':st.net<0?'lose':'push');
  renderRed0();
  if(st.onSettle){const f=st.onSettle;st.onSettle=null;
    hot(270,418,100,44,'繼續',()=>f(st.net));buildTouch();}
}
function renderRed0(){
  const st=red0;clearScreen('red0');
  img('tab00-24',0,0,640,400); /* TAB00-24 場所24原圖 */
  g4Hud(st);
  const names=[st.mode==='rpg'?rpg.name:leisure.name,'老史','韓龍','羅修'];
  names.forEach((nm,i)=>{
    const sc=st.captured[i].reduce((s,c)=>s+r0Score(c),0);
    const rightSeat=R0_X[i]>200;
    txt(rightSeat?516:R0_X[i]+183,R0_Y[i]+2,nm+(st.dealer===i?'（發牌）':''),
      {size:13,w:120,align:rightSeat?'right':undefined,fit:true,
      color:st.turn===i&&st.phase==='play'?'#ffe680':'#fff'});
    txt(rightSeat?496:R0_X[i]+140,R0_Y[i]+18,'得分 '+sc+'　吃'+st.captured[i].length+'張',
      {size:12,w:140,align:rightSeat?'right':undefined,fit:true,color:'#ccc'});
  });
  /* 三家牌背（座標推定，比照接龍） */
  st.hands[2].forEach((c,i)=>sprite('pokerbk',230+i*17,6,71,96,0,960));
  st.hands[1].forEach((c,i)=>{const e=sprite('pokerbk',569,120+i*17,71,96,0,960);
    e.style.transform='rotate(90deg)';});
  st.hands[3].forEach((c,i)=>{const e=sprite('pokerbk',0,120+i*17,71,96,0,960);
    e.style.transform='rotate(90deg)';});
  /* 桌面牌與餘牌（座標推定） */
  if(st.stock.length){sprite('pokerbk',120,150,71,96,0,960);
    txt(120,250,'餘'+st.stock.length+'張',{size:13,w:71,align:'center'});}
  st.table.forEach((c,i)=>{
    cardEl(c,215+(i%6)*36,140+Math.floor(i/6)*52,false);
  });
  if(st.last)txt(70,332,st.last,{size:14,w:500,align:'center'});
  if(st.msg)txt(70,356,st.msg,{size:15,w:500,align:'center',color:'#ffe680'});
  const hand=st.hands[0];
  hand.forEach((c,i)=>{
    const x=320-(hand.length*36)/2+i*36-18;
    cardEl(c,x,272,false);
    hot(x,272,36,96,G4_SUIT[c.s]+g4RankName(c.r),()=>{
      if(st.phase==='play'&&st.turn===0)r0Play(0,c);
    },{disabled:st.phase!=='play'||st.turn!==0,noTouch:true});
  });
  if(st.phase==='settle'&&!st.onSettle)
    hot(270,418,100,44,'再來一局',()=>startRed0(st.mode,
      Object.assign({},st,{dealer:(st.dealer+1)%4}))); /* 換下一家發牌 HELP00-3 */
  if(st.phase==='play'&&st.turn!==0&&!st._aiPending){
    st._aiPending=true;after(650,()=>{st._aiPending=false;r0AiTurn();});}
  g4LeaveHot(st,0,renderRed0,null);
  buildTouch();
}

/* ---------- 梭哈（handler 0x45ac20，HELP11） ----------
   已證實：flags0x22（籌碼下注型）；follow 鈕 (364,419,27,41) id0x7d5 與
   (391,419,27,41) id0x7d4（0x45acc5 push 序，follow.bmp 27x164）；
   中央區按鈕 (150,120,230,160) id0x7d9；字串不跟0x4791c4／PASS0x4773dc／
   說話！0x47ccf7／的底牌是0x47cd00；語音格式 sh%d-%02d.wav 0x47cd38。
   HELP11：8/9/10/J/Q/K/A 共28張、四人、各下基本額、第一張面朝下其餘面朝上；
   每輪發牌後牌面最大者說話（X N說話）、由說話者起逆時針加注；
   說話者可加注/Pass，已有人加注可跟注/加注/不跟（退出本局）；
   牌型烏龍<對子<兩對<三條<順子<同花<葫蘆<鐵支<同花順；
   順子10JQKA最大、A8910J最小且帶頭牌為J；同花比牌同烏龍；
   先比牌型、同型比點數（A最大、8最小）再比花色黑桃>紅心>方塊>梅花；
   兩對比帶頭對、葫蘆比三條組、烏龍/順子比帶頭牌；
   有人加注其餘皆不跟則該家優勝、最後一輪後至少兩家互比、桌面籌碼全歸優勝者。
   金額：場所24 基本額1000、加注上限20000（min/max 推定欄位）。
   推定：加注額以籌碼面額選擇、每輪個人累計上限=maxBet、AI加注策略、
   明牌強弱以對子/三條等加帶頭牌判定（同花可能未計）、牌桌座標、sh語音編碼。
   未結算離桌退回玩家已投入籌碼。 */
let show11=null;
function s11Val(r){return r===1?14:r;}
function s11Eval(cards){ /* 回傳可比較 key 陣列（HELP11-4/5/6） */
  const vals=cards.map(c=>s11Val(c.r)).sort((a,b)=>b-a);
  const flush=cards.every(c=>c.s===cards[0].s);
  const uniq=[...new Set(cards.map(c=>c.r))];
  let straightHead=0;
  if(cards.length===5&&uniq.length===5){
    const set=new Set(cards.map(c=>c.r));
    if([10,11,12,13,1].every(r=>set.has(r)))straightHead=14;
    else if([1,8,9,10,11].every(r=>set.has(r)))straightHead=11; /* 帶頭牌J */
    else if(Math.max(...vals)-Math.min(...vals)===4)straightHead=Math.max(...vals);
  }
  const counts={};cards.forEach(c=>counts[s11Val(c.r)]=(counts[s11Val(c.r)]||0)+1);
  const groups=Object.entries(counts).map(([v,n])=>[n,+v])
    .sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
  const groupVals=groups.map(g=>g[1]);
  /* 花色比序依牌組重要性：組張數多者先、同組點數大者先（HELP11-6） */
  const suitVals=cards.slice().sort((a,b)=>
    (counts[s11Val(b.r)]-counts[s11Val(a.r)])||
    (s11Val(b.r)-s11Val(a.r))||(b.s-a.s)).map(c=>c.s);
  let cat;
  if(straightHead&&flush)cat=8;
  else if(groups[0][0]===4)cat=7;
  else if(groups[0][0]===3&&groups[1]&&groups[1][0]===2)cat=6;
  else if(flush&&cards.length===5)cat=5;
  else if(straightHead)cat=4;
  else if(groups[0][0]===3)cat=3;
  else if(groups[0][0]===2&&groups[1]&&groups[1][0]===2)cat=2;
  else if(groups[0][0]===2)cat=1;
  else cat=0;
  const head=(cat===4||cat===8)?[straightHead]:groupVals;
  const headSuit=(cat===4||cat===8)?
    [Math.max(...cards.filter(c=>s11Val(c.r)===straightHead||
      (straightHead===11&&c.r===11)).map(c=>c.s))]:suitVals;
  return{cat,key:[cat].concat(head,vals,headSuit,suitVals)};
}
function s11Cmp(a,b){
  const ka=s11Eval(a).key,kb=s11Eval(b).key;
  for(let i=0;i<Math.max(ka.length,kb.length);i++){
    const d=(ka[i]||0)-(kb[i]||0);if(d)return d;
  }
  return 0;
}
const S11_CAT=['烏龍','對子','兩對','三條','順子','同花','葫蘆','鐵支','同花順'];
function startShow11(mode,opts){
  const o=g4Opts(mode,opts,1000,20000);
  const deck=[];
  for(let s=0;s<4;s++)[8,9,10,11,12,13,1].forEach(r=>deck.push({s,r}));
  for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));
    [deck[i],deck[j]]=[deck[j],deck[i]];}
  show11=Object.assign(o,{phase:'bet',round:2,pot:o.base*4,
    hands:[0,1,2,3].map(()=>[deck.pop(),deck.pop()]), /* 第1張底牌、第2張明牌 */
    folded:[false,false,false,false],committed:[o.base,o.base,o.base,o.base],
    roundBet:[0,0,0,0],currentBet:0,acted:[false,false,false,false],
    speaker:0,turn:0,denom:o.base,denoms:[o.base,o.base*5,o.base*10]
      .filter(v=>v<=o.maxBet),msg:'',net:0,winner:null,deck});
  if(g4Cash(show11)<o.base)return msgBox(STR(1017),o.back);
  g4Add(show11,-o.base);
  sceneMusic(6);sfx('pokwash');
  s11NewRound(true);renderShow11();
  /* AI排程統一由render守衛，避免HELP返回後重複/遺失 */
}
function s11FaceKey(cards){ /* 明牌牌力：同花可能視同同花類（HELP11-3範例丁） */
  const ev=s11Eval(cards);
  if(cards.length>=3&&cards.every(c=>c.s===cards[0].s)&&ev.cat<5)
    return[5].concat(ev.key.slice(1));
  return ev.key;
}
function s11Speaker(){ /* 明牌最大者說話（HELP11-1/2） */
  const st=show11;let best=-1,bestKey=null;
  for(let i=0;i<4;i++){
    if(st.folded[i])continue;
    const k=s11FaceKey(st.hands[i].slice(1));
    if(best<0){best=i;bestKey=k;continue;}
    for(let j=0;j<Math.max(k.length,bestKey.length);j++){
      const d=(k[j]||0)-(bestKey[j]||0);
      if(d>0){best=i;bestKey=k;} if(d!==0)break;
    }
  }
  return best;
}
function s11NewRound(first){
  const st=show11;
  if(!first){ /* 發下一張明牌 */
    for(let i=0;i<4;i++)if(!st.folded[i])st.hands[i].push(st.deck.pop());
    sfx('pokdraw');
  }
  st.roundBet=[0,0,0,0];st.currentBet=0;
  st.acted=[false,false,false,false];
  st.speaker=s11Speaker();st.turn=st.speaker;
  const face=st.hands[st.speaker].slice(1)
    .slice().sort((a,b)=>s11Val(b.r)-s11Val(a.r))[0];
  st.msg=G4_NAMES[st.speaker]+' '+G4_SUIT[face.s]+g4RankName(face.r)+'說話！'+
    '　第'+st.round+'張　桌中 '+fmt(st.pot);
  /* sh 語音編碼：花色*13+(8..K為7..12、A為13)，黑桃A=52→sh1-00
     （資產表 sh1-00/07-13/20-26/33-39/46-51 共28檔對應28張） */
  const code=(face.s*13+(face.r===1?13:face.r-1))%52;
  voice('sh1-'+String(code).padStart(2,'0'));
}
function s11Active(){return show11.folded.map((f,i)=>f?-1:i).filter(i=>i>=0);}
function s11Act(p,action,raiseTo){
  const st=show11;
  if(st.phase!=='bet'||st.turn!==p||st.folded[p])return;
  if(action==='fold'&&st.currentBet===st.roundBet[p])action='pass';
  if(action==='fold'){st.folded[p]=true;st.msg=G4_NAMES[p]+' 不跟';}
  else{
    const target=action==='raise'?raiseTo:st.currentBet;
    const pay=Math.max(0,target-st.roundBet[p]);
    if(p===0)g4Add(st,-pay);
    st.committed[p]+=pay;st.roundBet[p]+=pay;st.pot+=pay;
    if(action==='raise'){st.currentBet=st.roundBet[p];
      st.msg=G4_NAMES[p]+' 加注到 '+fmt(st.currentBet);}
    else st.msg=G4_NAMES[p]+(pay>0?' 跟注 '+fmt(pay):' Pass');
    if(pay>0)sfx('chipdrop');
  }
  st.acted[p]=true;
  const active=s11Active();
  if(active.length===1)return s11Settle(active[0]); /* 其餘皆不跟（HELP11-6） */
  const done=active.every(i=>st.acted[i]&&st.roundBet[i]===st.currentBet);
  if(done){
    if(st.round>=5)return s11Showdown();
    st.round++;s11NewRound(false);renderShow11();
  }else{
    do{st.turn=(st.turn+1)%4;}while(st.folded[st.turn]);
    renderShow11();
  }
  /* AI排程統一由render守衛，避免HELP返回後重複/遺失 */
}
function s11AiTurn(){ /* AI 推定：以自有牌（底+明）牌型/帶頭牌決定跟/加/不跟 */
  const st=show11;
  if(!st||st.phase!=='bet'||st.turn===0)return;
  const p=st.turn,toCall=st.currentBet-st.roundBet[p];
  const ev=s11Eval(st.hands[p]);
  const strength=ev.cat*3+(ev.key[1]>=13?1:0)+(ev.key[1]===14?1:0);
  const cap=st.maxBet-st.roundBet[p];
  if(strength>=6&&cap>toCall&&st.currentBet+st.base<=st.maxBet&&Math.random()<0.7)
    return s11Act(p,'raise',st.currentBet+st.base);
  if(toCall===0){
    if(strength>=3&&cap>0&&Math.random()<0.5)
      return s11Act(p,'raise',st.base);
    return s11Act(p,'pass');
  }
  if(strength>=2||(strength>=1&&toCall<=st.base)||Math.random()<0.25)
    return s11Act(p,'call');
  return s11Act(p,'fold');
}
function s11Showdown(){
  const st=show11;let best=-1;
  s11Active().forEach(i=>{
    if(best<0||s11Cmp(st.hands[i],st.hands[best])>0)best=i;
  });
  s11Settle(best);
}
function s11Settle(winner){
  const st=show11;st.phase='settle';st.winner=winner;
  if(winner===0)g4Add(st,st.pot);
  st.net=(winner===0?st.pot:0)-st.committed[0];
  st.msg=G4_NAMES[winner]+' 優勝（'+S11_CAT[s11Eval(st.hands[winner]).cat]+'）'+
    '　'+(st.net>0?'贏 '+fmt(st.net):st.net<0?'輸 '+fmt(-st.net):'平手');
  sfx(st.net>0?'win':st.net<0?'lose':'push');
  renderShow11();
}
function renderShow11(){
  const st=show11;clearScreen('show11');
  img('tab11-24',0,0,640,400); /* tab11-24 場所24原圖 */
  g4Hud(st);
  const names=[st.mode==='rpg'?rpg.name:leisure.name,'老史','韓龍','羅修'];
  const pos=[[230,282],[500,120],[230,28],[36,120]]; /* 牌桌座標推定 */
  for(let i=0;i<4;i++){
    const[x,y]=pos[i];
    txt(Math.min(x,636-160),y-18,names[i]+(st.folded[i]?'（不跟）':'')+
      (st.speaker===i&&st.phase==='bet'?' 說話':''),
      {size:13,w:160,fit:true,color:st.turn===i&&st.phase==='bet'?'#ffe680':'#fff'});
    st.hands[i].forEach((c,j)=>{
      const hide=j===0&&i!==0&&st.phase!=='settle';
      const e=cardEl(c,x+j*36,y,hide);
      if(i===1||i===3)e.style.transform='rotate(90deg)';
    });
    txt(Math.min(i===0?x+190:x,636-140),y+(i===0?30:78),'投入 '+fmt(st.committed[i]),{size:12,w:140,fit:true,color:'#ccc'});
  }
  txt(220,196,'桌中 '+fmt(st.pot),{size:16,w:200,align:'center',color:'#ffe680'});
  txt(70,380,st.msg,{size:15,w:500,align:'center',color:'#ffe680'});
  const myTurn=st.phase==='bet'&&st.turn===0;
  const toCall=st.currentBet-st.roundBet[0];
  const f1=sprite('follow',364,419,27,41,0,164);
  const f2=sprite('follow',391,419,27,41,82,164);
  hot(364,419,27,41,toCall>0?'跟注':'Pass',()=>{
    if(!myTurn)return;
    if(toCall>g4Cash(st)){st.msg=STR(1017);return renderShow11();}
    s11Act(0,toCall>0?'call':'pass');
  },{disabled:!myTurn,touchRole:'primary',
     touchLabel:toCall>0?'跟注 '+fmt(toCall):'過牌（Pass）',
     hover:on=>f1.style.backgroundPosition='0 '+(on?-41:0)+'px'});
  hot(391,419,27,41,'不跟',()=>{if(myTurn)s11Act(0,'fold');},
    {disabled:!myTurn||toCall===0,touchRole:'back',touchOrder:1,
     hover:on=>f2.style.backgroundPosition='0 '+(on?-123:-82)+'px'});
  hot(424,422,76,40,'加注'+fmt(st.denom),()=>{
    if(!myTurn)return;
    const target=st.currentBet+st.denom;
    if(target>st.maxBet){st.msg=STR(1019);return renderShow11();}
    if(g4Cash(st)<target-st.roundBet[0]){st.msg=STR(1017);return renderShow11();}
    s11Act(0,'raise',target);
  },{disabled:!myTurn,touchOrder:10});
  sprite('chips',300,418,30,30,chipRow(st.denom)*30,390);
  txt(334,428,fmt(st.denom),{size:14,color:'#ffe680'});
  hot(295,414,64,58,'籌碼'+st.denom,()=>{ /* 面額切換推定操作 */
    const i=st.denoms.indexOf(st.denom);
    st.denom=st.denoms[(i+1)%st.denoms.length];sfx('chipdrop');renderShow11();
  },{touchLabel:'籌碼'+fmt(st.denom)+'（切換）',touchOrder:9});
  if(st.phase==='settle')
    hot(270,418,100,44,'再來一局',()=>startShow11(st.mode,st));
  if(st.phase==='bet'&&st.turn!==0&&!st._aiPending){
    st._aiPending=true;after(800,()=>{st._aiPending=false;s11AiTurn();});}
  g4LeaveHot(st,11,renderShow11,()=>{
    if(st.phase!=='settle')g4Add(st,st.committed[0]); /* 未結算離桌退注 */
  });
  buildTouch();
}


/* ---------- 手機豎版大撲克牌掛鉤（使用者追加適配，js/portrait_cards.js）
   只暴露手牌狀態與原有點擊行為，不改原畫面／規則；桌機與橫版不顯示。
   新賭局（撿紅點 red0／梭哈 show11）比照在各自模組尾端 register，
   接法見 work_game4/portrait/items.md。 ---------- */
if(window.PortraitCards){
  PortraitCards.setScreenGetter(()=>screenName);
  PortraitCards.register('big2',()=>{
    if(!big2||!big2.hands[0].length)return null;
    return {title:'大老二・你的手牌（'+big2.hands[0].length+'張）',
      hint:big2.turn===0&&!big2.over?'點大牌選牌／取消':'等待其他玩家…（可先選牌）',
      cards:big2.hands[0],selected:big2.selected,
      onTap:i=>{big2.selected.has(i)?big2.selected.delete(i):big2.selected.add(i);
        renderBig2();}};
  });
  PortraitCards.register('soli',()=>{
    if(!soli||!soli.hands[0].length)return null;
    const myTurn=soli.phase==='play'&&soli.turn===0;
    return {title:'接龍・你的手牌（'+soli.hands[0].length+'張）',
      hint:myTurn?'點大牌出牌／蓋牌':'等待其他玩家…',
      cards:soli.hands[0],enabled:myTurn,
      onTap:i=>soliHuman(soli.hands[0][i])};
  });
  PortraitCards.register('bj',()=>{
    if(!bj)return null;
    const human=bj.seats[2];
    const groups=human.hands.map((h,hi)=>({
      label:(human.hands.length>1?'第'+(hi+1)+'手 ':'')+bjVal(h.cards)+'點',
      cards:h.cards,active:bj.phase==='play'&&hi===bj.curHand}))
      .filter(g=>g.cards.length);
    if(!groups.length)return null; /* 下注階段尚無手牌，不顯示大牌區 */
    return {title:'黑傑克・你的手牌',hint:'',groups};
  });
}

if(window.PortraitCards){
  PortraitCards.register('red0',()=>{
    if(!red0||!red0.hands[0].length)return null;
    const myTurn=red0.phase==='play'&&red0.turn===0;
    return {title:'撿紅點・你的手牌（'+red0.hands[0].length+'張）',
      hint:myTurn?'點大牌打牌':'等待其他玩家…',
      cards:red0.hands[0],enabled:myTurn,
      onTap:i=>r0Play(0,red0.hands[0][i])};
  });
  PortraitCards.register('show11',()=>{
    if(!show11||!show11.hands[0].length)return null;
    return {title:'梭哈・你的手牌',
      hint:show11.folded[0]?'已不跟':'',
      cards:show11.hands[0].map(c=>({s:c.s,r:c.r,dim:show11.folded[0]}))};
  });
}
