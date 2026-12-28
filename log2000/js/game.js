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
let timers=[],screenName='',clearGen=0; /* clearScreen次數：AI排程防重複/防遺失 */
const dlgKeyHandlers=new Set(); /* modal鍵盤handler註冊表，換畫面全清防殘留Esc跨畫面觸發 */
function every(ms,fn){const t=setInterval(fn,ms);timers.push(t);return t;}
function after(ms,fn){const t=setTimeout(fn,ms);timers.push(t);return t;}
/* AI排程守衛：同一畫面世代只排一次；HELP/選牌等重繪清掉計時器後
   下一次render因世代不同自動重排，避免AI回合卡死（game13 A區） */
function aiLater(st,ms,fn){
  if(!st||st._aiClearGen===clearGen)return;
  st._aiClearGen=clearGen;after(ms,fn);
}
function clearScreen(name){
  if(typeof hoverTipHide==='function')hoverTipHide(); /* game16 A：換畫面清殘留停留提示，不重疊新畫面 */
  timers.forEach(t=>{clearInterval(t);clearTimeout(t);});timers=[];clearGen++;
  /* 未關閉就換畫面的對話/清單modal鍵盤handler一併移除：
     改前系統選單清單殘留Esc handler，之後在銀行按Esc被送回城鎮 */
  dlgKeyHandlers.forEach(h=>document.removeEventListener('keydown',h,true));
  dlgKeyHandlers.clear();
  canvas.innerHTML='';screenName=name||'';
  document.onkeydown=null; /* 停留提示已於函式開頭清（A/C同項去重，單層） */
  if(window.PortraitText)PortraitText.clear(); /* 豎版大文字框換畫面全清（追加） */
  if(window.__gameCursor)requestAnimationFrame(()=>window.__gameCursor.refresh());
}
function fit(){
  const portrait=innerHeight>=innerWidth; /* game18 D2：正方形與CSS orientation:portrait一致，改前stage/pt/tb溢出 */
  /* 豎版大牌同屏（game10 使用者回報大牌被切）：高度預算先保按鈕列+
     大撲克牌完整，原畫面等比縮小讓位（上限約34dvh），不切牌不捲軸 */
  const pc=portrait&&document.body.classList.contains('pc-active');
  /* 姓名/生辰/問答原圖需看清（選項文字在原圖），不縮畫面；
     清單/CD/對話等按鈕多時才讓位 */
  const pt=portrait&&document.body.classList.contains('pt-active')&&
    !['name','birth','quiz'].includes(screenName);
  /* game13 D：大文字框同屏時原畫面再讓位（矮屏0.38→0.33、高屏0.62→0.42），
     CD/清單/姓名頁大按鈕不被文字框擠成24px；大牌同屏維持0.34 */
  const dense=portrait&&+(document.querySelector('#touchBar')?.dataset.density||0)>=4;
  const sparse=portrait&&!pc&&!pt&&
    +(document.querySelector('#touchBar')?.dataset.density||0)<=2;
  /* game18 D2：生辰/問答/姓名雖需看原圖，中矮豎版(512x717生辰鈕24px、
     320x480生辰26px/問答30px)原畫面全寬使大文字框+按鈕被擠壓；
     高<760時畫面讓位， tall平板不變 */
  const ptNamed=portrait&&document.body.classList.contains('pt-active')&&
    ['birth','quiz','name'].includes(screenName)&&innerHeight<900; /* game18 D2：800x800姓名底列被切 */
  const availH=portrait?innerHeight*(pc?(innerHeight<460?0.15:(innerHeight<560||(innerWidth>=480&&innerHeight<660))?0.27:0.34) /* game18 D2 大牌矮屏/方形不切牌 */
    :ptNamed?(screenName==='name'?(innerHeight<460?0.30:innerHeight<900?0.36:0.42):innerHeight<460?0.26:innerHeight<560?0.34:0.40) /* game18 D2 鍵盤矮屏 */
    :pt?(innerHeight<560?
      /* game18 D2：320x480 CD清單鈕30px畫面再讓位0.22->0.19；
         少按鈕訊息/確認畫面放大0.22->0.26(改前stage僅141x106) */
      (+(document.querySelector('#touchBar')?.dataset.density||0)>=4?0.17:+(document.querySelector('#touchBar')?.dataset.density||0)>=2?0.19:0.26) /* game18 D2 密度>=4清單再讓位 */
      :innerHeight<700?
      /* game18 D：矮屏大文字框+多按鈕（CD清單320x568鈕31px）畫面再讓位 */
      (+(document.querySelector('#touchBar')?.dataset.density||0)>=4?0.27:+(document.querySelector('#touchBar')?.dataset.density||0)>=2?0.30:0.33)
      :innerHeight<860&&+(document.querySelector('#touchBar')?.dataset.density||0)>=4?0.34:innerHeight<860&&+(document.querySelector('#touchBar')?.dataset.density||0)>=2?0.38:0.42)
    /* game18 D2：密度>=3矮豎版(320x480休閒/麻將鈕31px)畫面讓位 */
    :portrait&&+(document.querySelector('#touchBar')?.dataset.density||0)>=3&&innerHeight<560?0.34
    :dense&&innerHeight<560?0.30
    :sparse&&innerHeight<700?0.44 /* game16 D：360少按鈕頁畫面324->360滿寬，鈕仍>=40px */
    :innerHeight<700?0.38:0.62):innerHeight;
  /* game13 D：矮屏(<560，如鍵盤開啟/小窗)多按鈕或大文字框頁畫面再讓位，
     商店/清單按鈕不被擠到23-31px，一屏完整 */
  /* 橫版觸控：右側留大按鈕列寬度，原畫面等比縮小讓位不重疊（追加） */
  const tbWide=document.querySelector('#touchBar.tb-wide');
  /* game18 D2：橫版可用寬以大按鈕列實際寬計算（css同式：窄欄
     min(17vw,200px)、寬列min(34vw,330px)，超寬比>=2時寬列38vw/
     窄欄20vw——高度受限時右欄加寬不縮畫面，標籤不再擠成9px字）；
     改前固定0.64/0.82使平板寬列畫面偏小、右欄過寬字過大截斷 */
  const tbW=tbWide?Math.min(innerWidth*(innerWidth>=innerHeight*2.2?0.42:(innerWidth>=innerHeight*2||innerWidth<=600)?0.38:0.34),360) /* game18 D2：小橫版寬列38vw */
    :Math.min(innerWidth*(innerWidth>=innerHeight*2?0.20:0.17),200);
  const availW=(!portrait&&matchMedia('(pointer:coarse)').matches)
    ?innerWidth-tbW-Math.max(12,innerWidth*0.02):innerWidth;
  /* game18 D：豎版縮放上限1（原版640寬）——平板768寬時stage放大至
     768x576，剩餘高使大按鈕被壓到22px；上限後stage640x480，
     按鈕/大文字框回到大尺寸一屏完整，手機寬度不受影響 */
  const s=Math.min(availW/640,availH/480,portrait?1:Infinity);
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
  if(opt.real)e.classList.add('real-txt'); /* game14 D 真實文字（正黑體） */
  if(opt.ls!=null)e.style.letterSpacing=opt.ls+'px';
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
/* game14 D：金色真實文字（原圖片字位置/大小/配色對齊，五處一致金色） */
const COL_GOLD='#ffd83d';
function goldTxt(x,y,str,opt){opt=opt||{};
  return txt(x,y,str,Object.assign({color:COL_GOLD,real:true,nowrap:true},opt));}
/* 橢圓金鈕真實文字（原圖片字鈕）；回傳元素供 hover 變亮 */
function ovalBtn(x,y,w,h,label,size){
  const e=el('div',x,y,w,h);e.className='el oval-btn';e.textContent=label;
  e.style.fontSize=(size||20)+'px';return e;}
function hot(x,y,w,h,label,fn,opt){
  opt=opt||{};
  const b=document.createElement('button');b.className='hot';
  b.style.left=x+'px';b.style.top=y+'px';b.style.width=w+'px';b.style.height=h+'px';
  b.textContent=label;b.dataset.label=label;b.setAttribute('aria-label',label);
  if(opt.disabled){b.disabled=true;b.dataset.disabled='1';
    if(opt.tip){b.disabled=false;b.setAttribute('aria-disabled','true');}} /* game16 A：disabled按鈕不發mouseenter，停留提示永不顯示；有tip時改aria-disabled+點擊守衛 */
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
  b.onclick=e=>{e.stopPropagation();if(b.dataset.disabled)return;
    /* game16 D：換畫面後350ms內第二下不誤觸新畫面同位置熱區
       （結算繼續連點誤進場所）；同畫面連按/問答/下一句不受阻。
       與A區disabled守衛並存（停用鈕hover提示可顯示、點擊不送） */
    const now=Date.now(),lc=hot._lastClick||{};
    /* 整合精修：只擋同位置連點（第二下落在新畫面同處按鈕）；不同
       位置的快速真實操作與鍵盤/程式觸發（無座標）不受阻 */
    /* 豎版大按鈕以 b.click() 合成觸發無座標：取 buildTouch 記錄的
       真實點擊座標（100ms內），同位置連點守衛才量得到 */
    const tb=window._tbClick;
    const cx=e.clientX||(tb&&now-tb.t<100?tb.x:0),cy=e.clientY||(tb&&now-tb.t<100?tb.y:0);
    const samePos=cx&&lc.x&&Math.abs(cx-lc.x)<48&&Math.abs(cy-lc.y)<48;
    if(samePos&&lc.gen!==clearGen&&lc.screen!==screenName&&now-(lc.t||0)<350&&
       screenName!=='quiz'&&label!=='下一句')return;
    hot._lastClick={gen:clearGen,screen:screenName,t:now,x:cx,y:cy};
    if(fn)fn({clientX:cx,clientY:cy});};
  if(opt.onRight){
    /* game16 D：長按代右鍵後放開不得再觸發左鍵（改前場所長按看資訊
       放開又進賭局）；行動瀏覽器長按同時發 contextmenu 與計時器，
       800ms 內只執行一次右鍵功能；touchcancel 清計時器不殘留 */
    let lt=null,lastRight=0;
    const fireRight=e=>{
      if(Date.now()-lastRight<800)return;lastRight=Date.now();
      b.dataset.lpSuppress='1';
      setTimeout(()=>delete b.dataset.lpSuppress,900);
      opt.onRight(e);};
    b.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();fireRight(e);};
    b.addEventListener('touchstart',e=>{
      const t=e.touches[0];
      lt=setTimeout(()=>fireRight({clientX:t.clientX,clientY:t.clientY}),550);
    },{passive:true});
    const cancelLt=()=>clearTimeout(lt);
    b.addEventListener('touchend',cancelLt);
    b.addEventListener('touchmove',cancelLt);
    b.addEventListener('touchcancel',cancelLt);
    b.addEventListener('click',e=>{
      if(b.dataset.lpSuppress){delete b.dataset.lpSuppress;
        e.preventDefault();e.stopImmediatePropagation();}},true);
  }
  /* game15整合：A/D皆做tip機制，只留下方D hoverTip（450ms/長按），避免雙層提示與原生title重疊；A各tip呼叫點全保留 */
  if(opt.hover) { /* hover 換原圖格 */
    b.onmouseenter=()=>opt.hover(true);b.onmouseleave=()=>opt.hover(false);
  }
  /* game15 D 使用者指示：原版沒有的說明文字改「游標停留提示」——
     平常不顯示，桌機游標停留 450ms 才浮現；手機長按 550ms 顯示
     1.6 秒且不誤觸點擊；豎版/橫版大按鈕標籤保留不擴增。 */
  if(opt.tip){
    b.dataset.tip=opt.tip;
    let tipTimer=null,tipShown=false;
    const showTip=(x,y)=>{tipShown=true;hoverTipShow(opt.tip,x,y);};
    b.addEventListener('mouseenter',e=>{
      if(!matchMedia('(pointer:fine)').matches)return;
      clearTimeout(tipTimer);
      tipTimer=setTimeout(()=>showTip(e.clientX,e.clientY),opt.tipDelay!=null?opt.tipDelay:450);});
    b.addEventListener('mousemove',e=>{if(tipShown)hoverTipMove(e.clientX,e.clientY);});
    b.addEventListener('mouseleave',()=>{clearTimeout(tipTimer);
      if(tipShown){tipShown=false;hoverTipHide();}});
    b.addEventListener('mousedown',()=>{clearTimeout(tipTimer);
      if(tipShown){tipShown=false;hoverTipHide();}});
    let lt=null;
    /* game16 A+D：有右鍵功能時長按只做右鍵，不再同時彈停留提示
       （單層提示，不雙層）；桌機hover提示不變。tipSuppress逾時清除 */
    if(!opt.onRight)b.addEventListener('touchstart',e=>{
      const t=e.touches[0];
      lt=setTimeout(()=>{b.dataset.tipSuppress='1';
        setTimeout(()=>delete b.dataset.tipSuppress,900);
        showTip(t.clientX,t.clientY);
        setTimeout(()=>{tipShown=false;hoverTipHide();},1600);},550);
    },{passive:true});
    const cancelLt=()=>clearTimeout(lt);
    b.addEventListener('touchend',cancelLt);
    b.addEventListener('touchmove',cancelLt);
    b.addEventListener('touchcancel',cancelLt);
    b.addEventListener('click',e=>{
      if(b.dataset.tipSuppress){delete b.dataset.tipSuppress;
        e.preventDefault();e.stopImmediatePropagation();}},true);
  }
  (opt.parent||canvas).appendChild(b);buildTouch();return b;
}
/* 游標停留提示（game15 D）：單一浮層、平常 display:none，
   位置跟隨游標並夾在視窗內，不擋點擊（pointer-events:none） */
let hoverTipEl=null;
function hoverTipShow(text,x,y){
  if(!hoverTipEl){hoverTipEl=document.createElement('div');
    hoverTipEl.id='hoverTip';document.body.appendChild(hoverTipEl);}
  hoverTipEl.textContent=text;hoverTipEl.style.display='block';
  hoverTipMove(x,y);
}
function hoverTipMove(x,y){
  if(!hoverTipEl||hoverTipEl.style.display==='none')return;
  const w=hoverTipEl.offsetWidth,h=hoverTipEl.offsetHeight;
  hoverTipEl.style.left=Math.max(4,Math.min(x+14,innerWidth-w-4))+'px';
  hoverTipEl.style.top=Math.max(4,Math.min(y+18,innerHeight-h-4))+'px';
}
function hoverTipHide(){if(hoverTipEl)hoverTipEl.style.display='none';}
addEventListener('blur',hoverTipHide);
/* game15 D：游標快速移開/跳離熱區時 mouseleave 可能漏發，
   全域 mousemove 檢查不在提示熱區上即隱藏 */
addEventListener('mousemove',e=>{
  if(hoverTipEl&&hoverTipEl.style.display!=='none'&&
     !(e.target.closest&&e.target.closest('button.hot[data-tip]')))
    hoverTipHide();});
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
  /* game13 D：「押寶」是賭局名（選擇類），不是押注區；原誤分下注組使
     休閒/場所賭局順序被打亂（押寶跑到更改姓名/系統選單之後） */
  if(/^押/.test(label)&&!/^押寶/.test(label))return[1,20]; /* 押寶各區照原座標表順序 */
  if(/^下注\d/.test(label))return[1,30]; /* 籌碼面額由小到大（原順序） */
  const hint={'提示單張':1,'提示對子':2,'提示順子':3,'提示葫蘆':4,
    '提示四條':5,'提示同花順':6};
  if(hint[label]!=null)return[2,hint[label]];
  if(/玩法說明|資訊$|說明$|^CD清單$/.test(label))return[3,0];
  if(/^賭倍/.test(label))return[4,1]; /* 賭倍卷鈕工具組 */
  /* game13 D：系統選單/查看屬性/更改姓名歸工具組（原歸選擇類插在
     場所/賭局中間）；選擇類照原流程、工具類成組在後 */
  if(/^(銀行|賭局清單|登錄姓名|更改姓名|系統|系統選單|屬性|查看屬性|道具欄|賭倍卷|職業錦標名人堂|稀有道具|選項|鑑定考試|修鍊|撿錢|撿賭倍券|特殊)$/.test(label))
    return[4,0];
  return[0,0]; /* 選擇類：照原流程順序 */
}
buildTouch._gen=0;buildTouch._lastGen=-1;buildTouch._lastT=0;
function buildTouch(){
  const bar=$('#touchBar');if(!bar)return;bar.innerHTML='';
  bar.dataset.screen=screenName||'';
  const all=[...canvas.querySelectorAll('button.hot')];
  let dlg=all.filter(b=>b.classList.contains('dlg'));
  /* game13 D：疊框（對話上再開訊息/清單）大按鈕只顯示最上層：
     以最後一個全屏遮罩（dialogBase/dialogBox shield）為界 */
  const shields=[...canvas.querySelectorAll('div.dlg')]
    .filter(e=>e.style.width==='640px'&&e.style.height==='480px');
  if(shields.length){
    const last=shields[shields.length-1];
    const top=dlg.filter(x=>last.compareDocumentPosition(x)&
      Node.DOCUMENT_POSITION_FOLLOWING);
    if(top.length)dlg=top;
  }
  let src=(dlg.length?dlg:all).filter(b=>!b.dataset.noTouch);
  /* game15 D：開場影片播放中「跳過開場」與左邊「忽略」同義，
     大按鈕只留一顆忽略（桌機點畫面跳過不變）；未播放時
     「開始遊戲」與「忽略」功能不同，兩顆都留 */
  if(screenName==='boot'&&src.some(b=>b.dataset.label==='忽略')&&
     src.some(b=>b.dataset.touchLabel==='跳過開場'))
    src=src.filter(b=>b.dataset.touchLabel!=='跳過開場');
  const entries=[];
  src.forEach((b,i)=>{
    const label=b.dataset.touchLabel||b.dataset.label;
    if(label==='提示')return; /* 提示只要六個牌型按鈕，通用提示徹底移除（使用者指示） */
    const[g0,gr]=touchGroupOf(label);
    const g=b.dataset.touchGroup!=null?+b.dataset.touchGroup:g0;
    entries.push({label,role:touchRoleOf(label,b.dataset.touchRole),
      group:g,grank:gr,
      order:b.dataset.touchOrder!=null?+b.dataset.touchOrder:0,idx:i,
      disabled:!!b.dataset.disabled||b.disabled,active:!!b.dataset.touchActive,
      cls:b.dataset.touchClass||'',fn:()=>b.click()});
    if(b._onRight&&b.dataset.touchRightLabel) /* 右鍵專屬功能補大按鈕，歸資訊組 */
      entries.push({label:b.dataset.touchRightLabel,role:'normal',
        group:3,grank:0,order:0,idx:i+0.5,disabled:!!b.dataset.disabled||b.disabled,cls:'tb-sub',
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
  bar.dataset.density=scrollN<=8?'1':scrollN<=14?'2':scrollN<=22?'3':scrollN<=23?'4':'5'; /* game13 D：>=24四欄 */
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
  const barGen=++buildTouch._gen;
  const mk=e=>{
    const c=document.createElement('button');c.type='button';
    c.textContent=e.label;c.disabled=e.disabled;
    /* game13 D：長標籤（存檔槽位等）加 tb-long 兩欄換行，不截斷 */
    c.className='tb-'+e.role+(e.cls?' '+e.cls:'')+(e.active?' tb-active':'')+
      (e.role==='normal'&&[...e.label].length>=11?' tb-long':'');
    c.dataset.role=e.role;c.dataset.group=e.group;
    /* game16 D：換頁後350ms內同位置第二下不誤觸新頁按鈕（結算繼續
       連點誤進城鎮場所）；同頁連按（生辰加減）與問答連續作答、
       對話下一句不受阻 */
    c.onclick=ev=>{
      const now=Date.now();
      const samePos=ev&&ev.clientX&&buildTouch._lastX&&
        Math.abs(ev.clientX-buildTouch._lastX)<48&&Math.abs(ev.clientY-buildTouch._lastY)<48;
      if(samePos&&barGen!==buildTouch._lastGen&&now-(buildTouch._lastT||0)<350&&
         screenName!==buildTouch._lastScreen&&
         screenName!=='quiz'&&e.label!=='下一句')return;
      buildTouch._lastGen=barGen;buildTouch._lastT=now;
      buildTouch._lastX=ev?ev.clientX:0;buildTouch._lastY=ev?ev.clientY:0;
      buildTouch._lastScreen=screenName;
      window._tbClick={x:ev?ev.clientX:0,y:ev?ev.clientY:0,t:now};e.fn();};
    return c;};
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
  /* game18 D2：捲動區8顆(功能選項)橫版改寬列兩欄4列，改前窄欄
     直列8列653x280僅25-28px；大老二提示8顆維持窄欄兩欄成組
     (原畫面不縮小) */
  bar.classList.toggle('tb-wide',scrollEntries.length>=9||
    (scrollEntries.length>=7&&screenName!=='big2') /* game18 D2：功能選項7顆寬列 */||
    (screenName==='town'&&scrollEntries.length>=8)||
    screenName==='birth'); /* game14 D 橫版城鎮寬列；game18 D 生辰年月日時成對兩欄（改前橫版窄欄8列27px） */
  /* game18 D2：捲動區>=13三欄（場所14/輪盤15改前兩欄7-8列31px/字9px；
     三欄5列），>=23四欄（麻將吃牌23顆改前三欄8列30px） */
  bar.classList.toggle('tb-wide3',scrollEntries.length>=13);
  bar.classList.toggle('tb-wide4',scrollEntries.length>=19); /* game18 D2：麻將19/押寶20/休閒21四欄，矮橫版列高27->40px */
  bar.appendChild(scroll);
  if(hasBottom)bar.appendChild(bottom);
  if(wasWide!==bar.classList.contains('tb-wide'))fit(); /* 橫版寬列時原畫面讓位 */
  fit(); /* game13 D：密度/大文字框狀態影響豎版畫面高度預算 */
  scheduleFitTouch();
}
/* game12 D：大按鈕一屏自適應——量測捲動區實際可用高，溢出時等比縮
   按鈕高/字級/上下 padding（下限字級11px）使全部按鈕與底列同屏完整
   露出、不重疊、不被切；豎版有餘裕時反向長高（上限64px）填滿空白，
   不再小按鈕＋大片黑空。文字比按鈕寬時縮字不截斷。底列永遠保留。 */
let fitTouchBusy=false,fitTouchLate=0,fitTouchTimer=0;
function scheduleFitTouch(){
  /* game18 D2：晚到版面(圖片/大文字框/大牌渲染/CD曲長標籤變長)
     再量一次；改前只rAF一次，低幀/背景時標籤截斷停留數百ms。
     timer去抖(同tick多次buildTouch只量一次)+90ms晚到重量，
     fitTouchBar每次先清inline樣式，冪等可重跑 */
  clearTimeout(fitTouchLate);
  fitTouchLate=setTimeout(()=>fitTouchBar(),90);
  clearTimeout(fitTouchTimer);
  fitTouchTimer=setTimeout(()=>fitTouchBar(),16);
}
function fitTouchBar(){
  const bar=$('#touchBar');if(!bar||fitTouchBusy)return;
  if(getComputedStyle(bar).display==='none')return;
  const scroll=bar.querySelector('.tb-scroll');if(!scroll)return;
  fitTouchBusy=true;
  try{
    const btns=[...scroll.querySelectorAll('button')];
    const all=[...bar.querySelectorAll('button')];
    all.forEach(b=>{b.style.minHeight='';b.style.height='';b.style.fontSize='';
      b.style.paddingTop='';b.style.paddingBottom='';
      b.style.whiteSpace='';b.style.overflowWrap='';b.style.lineHeight='';b.style.letterSpacing='';}); /* game18 D2 */
    scroll.style.rowGap='';
    if(!btns.length){ /* game18 D：只有底列的頁（開場忽略/訊息確定）
       原直接return，矮橫版底列鈕僅28px；依列高長高至56px上限 */
      const bb=[...bar.querySelectorAll('.tb-bottom button')];
      if(bb.length&&innerWidth>innerHeight){
        const bh=Math.min(56,Math.floor((bar.clientHeight-16)/bb.length));
        bb.forEach(b=>{if(b.getBoundingClientRect().height<bh){
          b.style.minHeight=bh+'px';b.style.height=bh+'px';}});}
      return;}
    const portrait=innerHeight>=innerWidth; /* game18 D2：正方形與CSS orientation:portrait一致，改前stage/pt/tb溢出 */
    const avail=scroll.clientHeight;
    if(avail<=0)return;
    /* game18 D2：內容高以各列高+列距實算——align-content:space-evenly
       把列距撐滿捲動區時，改前以首尾座標量高誤判零餘裕，按鈕不長高
       (280x653休閒列高31px、列距60px；橫版少按鈕同理) */
    const contentH=()=>{
      const rowsMap=new Map();
      btns.forEach(b=>{const r=b.getBoundingClientRect();
        const k=Math.round(r.top);
        rowsMap.set(k,Math.max(rowsMap.get(k)||0,r.height));});
      const gap=parseFloat(getComputedStyle(scroll).rowGap)||0;
      const pad=parseFloat(getComputedStyle(scroll).paddingTop)+
        parseFloat(getComputedStyle(scroll).paddingBottom);
      return [...rowsMap.values()].reduce((a,b)=>a+b,0)+
        gap*Math.max(0,rowsMap.size-1)+pad;};
    /* game13 D：列數感知縮高——原等比縮放不扣固定 gap，CD清單6列被
       過度縮到24px；改以 (可用高-gap)/列數 直接定高，一次到位不超縮 */
    const rowTops=()=>new Set(btns.map(b=>
      Math.round(b.getBoundingClientRect().top))).size||1;
    if(contentH()>avail+1){
      const rows=rowTops();
      let gap=parseFloat(getComputedStyle(scroll).rowGap)||0;
      /* game18 D：需縮高時先縮列間距再縮按鈕（原gap固定佔高，
         矮屏按鈕被多壓數px） */
      if((avail-gap*(rows-1)-2)/rows<36&&gap>5){
        gap=Math.max(4,Math.floor(gap/2));scroll.style.rowGap=gap+'px';}
      const target=Math.max(24,Math.floor((avail-gap*(rows-1)-2)/rows));
      btns.forEach(b=>{
        const h=b.getBoundingClientRect().height;
        if(h>target){
          const fs=parseFloat(getComputedStyle(b).fontSize);
          b.style.minHeight=target+'px';b.style.height=target+'px';
          b.style.fontSize=Math.max(12,Math.floor(fs*target/h))+'px'; /* game18 D2：縮高字級下限11->12(存檔清單/生辰原11px) */
          b.style.paddingTop='2px';b.style.paddingBottom='2px';
        }});
      let guard=0;
      while(contentH()>avail+1&&guard++<4){
        const scale=Math.max(0.7,(avail-2)/contentH());
        btns.forEach(b=>{
          const h=b.getBoundingClientRect().height;
          const nh=Math.max(22,Math.floor(h*scale));
          b.style.minHeight=nh+'px';b.style.height=nh+'px';});
      }
    }
    /* game13 D：橫版少按鈕頁也長高填滿（原僅豎版；橫版選單/問答/接龍
       按鈕39px+大片空白），上限72px。
       game18 D2：大牌同屏也長高(320x480大老二提示29px)，增高量
       以捲動區實餘裕0.72倍為限，大牌區只少數px不被切 */
    {
      const slack=avail-contentH();
      const rows=rowTops();
      if(slack>rows*4){ /* game18 D2：餘裕門檻降低，320x480休閒鈕31px差3px長高 */
        const grow=Math.min(28,Math.floor(slack/rows*0.8));
        /* game13 D：同時定 height——橫版兩欄 flex stretch 會把按鈕
           撐到72px超出預算、長高被誤判溢出而還原（大老二提示33px） */
        if(grow>=3){ /* game18 D2 */
          /* 先擷取全部高度再套用：逐顆量測時同列按鈕已被 flex
             stretch 撐高，量到的假高度會使長高超出預算被還原 */
          const hs=btns.map(b=>b.getBoundingClientRect().height);
          btns.forEach((b,i)=>{
            const nh=Math.min(72,Math.round(hs[i]+grow));
            b.style.minHeight=nh+'px';b.style.height=nh+'px';});
          /* game14 D：橫版底列鈕同步長高（城鎮上一區/下一區原僅35px，
             與捲動區長高後不一致）；上限56不擠捲動區 */
          if(!portrait){
            const bh=Math.min(56,Math.round(Math.max(...hs)+grow));
            const bb=[...bar.querySelectorAll('.tb-bottom button')];
            /* 橫版底列直列堆疊：增高量是每顆增高總和（大老二3顆），
               只算單顆會擠切捲動區玩法列（實測） */
            /* game18 D：底列部分長高（原全有全無，矮橫版底列鈕
               停在28px而捲動區已長高）；以剩餘高均分每顆 */
            if(bb.length){
              const room=Math.max(0,avail-2-contentH());
              const per=Math.floor(room/bb.length);
              bb.forEach(b=>{
                const cur=b.getBoundingClientRect().height;
                const nh=Math.min(bh,Math.round(cur)+per);
                if(nh>cur){b.style.minHeight=nh+'px';
                  b.style.height=nh+'px';}});}}}
        if(contentH()>avail+1)btns.forEach(b=>{
          b.style.minHeight='';b.style.height='';});
      }
    }
    /* game18 D2：列高均等化——短標籤列28px、長標籤換行列48px並存
       (480x320休閒)，只用捲動區實際餘裕拉齊最矮按鈕，不超可用高 */
    {
      let guard2=0;
      while(guard2++<6){
        const avail2=scroll.clientHeight;
        const slack2=avail2-contentH();
        if(slack2<btns.length*0.5)break;
        const hs=btns.map(b=>b.getBoundingClientRect().height);
        const minH=Math.min(...hs);
        if(minH>=72)break;
        const nextH=Math.min(72,...hs.filter(h=>h>minH+1),minH+12);
        const low=btns.filter((b,i)=>hs[i]<=minH+1);
        const raise=Math.min(nextH-minH,Math.floor(slack2/low.length));
        if(raise<2)break;
        low.forEach(b=>{
          const nh=Math.round(minH+raise);
          b.style.minHeight=nh+'px';b.style.height=nh+'px';});
        if(contentH()>scroll.clientHeight+1)break;
      }
    }
    /* 長標籤縮字塞入按鈕，不截斷不溢出；縮到11px仍溢出改換行
       （game13 D：銀行槽位字原在10px仍被截斷） */
    all.forEach(b=>{let g=0;
      /* game18 D：換行標籤（麻將打牌）高度溢出也縮字，原只查寬度，
         1024x768兩行字高97>鈕高70被切。
         game18 D2：縮字比例取寬/高較小者——改前只用寬比，寬度剛好
         高度溢出時比例=1縮不動(長清單標籤653x280字高35>鈕29)；
         字級到12仍溢出先縮上下padding/行高，再改換行 */
      while((b.scrollWidth>b.clientWidth+1||
        b.scrollHeight>b.clientHeight+1)&&g++<6){
        const fs=parseFloat(getComputedStyle(b).fontSize);
        if(fs<=12){
          if(b.style.paddingTop!=='1px'){
            b.style.paddingTop='1px';b.style.paddingBottom='1px';
            b.style.lineHeight='1.1';continue;}
          if(b.style.whiteSpace!=='normal'){
            b.style.whiteSpace='normal';
            b.style.overflowWrap='anywhere';b.style.lineHeight='1.1';continue;}
          /* game18 D2：換行+縮padding仍溢出(商店買入長價格標籤
             653x280截斷)最後手段字級降至10px完整顯示，不截斷數字 */
          if(fs<=9.5)break;
          b.style.letterSpacing='-0.5px';
          const r2=Math.min(b.clientWidth/Math.max(1,b.scrollWidth),
            b.clientHeight/Math.max(1,b.scrollHeight));
          b.style.fontSize=Math.max(9.5,Math.floor(fs*r2*2)/2)+'px';continue;}
        const ratio=Math.min(b.clientWidth/Math.max(1,b.scrollWidth),
          b.clientHeight/Math.max(1,b.scrollHeight));
        b.style.fontSize=Math.max(12,Math.floor(fs*ratio))+'px';}});
    /* game18 D2：按鈕列長高使大牌區變矮時同步重算大牌尺寸，
       改前牌以舊高度排版底部被切(240x400大老二6/13張) */
    const pcBox=document.getElementById('portraitCards');
    if(pcBox&&document.body.classList.contains('pc-active')&&
       window.PortraitCards&&Math.abs(pcBox.clientHeight-(fitTouchBar._pcH||0))>2){
      fitTouchBar._pcH=pcBox.clientHeight;
      setTimeout(()=>window.PortraitCards.refresh(),30);
    }
  }finally{fitTouchBusy=false;}
}
window.__fitTouch=scheduleFitTouch;
addEventListener('resize',scheduleFitTouch);
if(window.ResizeObserver){
  let lastBarH=0;
  const ro=new ResizeObserver(entries=>{
    const bar=$('#touchBar');if(!bar)return;
    const h=bar.clientHeight+
      entries.reduce((a,e)=>a+Math.round(e.contentRect.height),0);
    if(Math.abs(h-lastBarH)>2){lastBarH=h;scheduleFitTouch();}
  });
  const barEl=$('#touchBar');if(barEl)ro.observe(barEl);
  /* game18 D2：大文字框/大牌區高度改變也觸發重量(改前只看按鈕列) */
  ['portraitText','portraitCards','stage'].forEach(id=>{
    const e=document.getElementById(id);if(e)ro.observe(e);});
}


/* 橫版提示：與豎版共用 touchBar 大按鈕列，僅六個牌型按鈕成組，
   不另設提示列、不加第七顆通用「提示」。 */

/* ---------- 設定（gbplay.sav 對應，localStorage 適配，明標） ---------- */
/* 預設：動畫/音效/音樂/語音=1（0x415834）；tableTalk(Chat)=1（0x42844e）；
   fast(FastDispatch) BSS 預設 0。讀回只接受已知布林欄位（防護）。
   gbplay.sav 為 key=value 文字檔（0x4315f0）：Sound/Music/Speak/Animation/
   FastDispatch/Chat＋RocName/RpgName/Birth*，localStorage 適配明標。 */
const settings={anim:true,sfx:true,music:true,voice:true,fast:false,tableTalk:true};
try{const raw=JSON.parse(localStorage.getItem('log2000_gbplay')||'{}');
  if(raw&&typeof raw==='object'&&!Array.isArray(raw))
    Object.keys(settings).forEach(k=>{if(typeof raw[k]==='boolean')settings[k]=raw[k];
      else if(raw[k]===0||raw[k]===1)settings[k]=!!raw[k];}); /* gbplay 原值為0/1 */
}catch(e){}
function saveSettings(){try{localStorage.setItem('log2000_gbplay',
  JSON.stringify(settings));return true;}catch(e){return false;}} /* 失敗回報呼叫端告知，不默默丟失 */
function storeSet(key,val){try{localStorage.setItem(key,JSON.stringify(val));
  return true;}catch(e){return false;}}
/* gbplay.sav RocName/RpgName 持久化（0x4315f0 寫出、0x430e20 載入；
   預設 B1[20] 杜柏紳）。localStorage 適配，損壞值回預設。 */
function savedName(key){
  try{const v=JSON.parse(localStorage.getItem(key)||'null');
    if(typeof v==='string'&&byteLen(v)>2&&byteLen(v)<=18)return v;}catch(e){}
  return '杜柏紳';
}

/* ---------- 音樂：CD 場景群組（A63/D37），手動選曲鎖定 ---------- */
const TRACKS=[5,9,3,2,11,4,7,8,6,10,12],COUNTS=[1,2,2,2,2,1,2,2,2,2,1];
const musicEl=$('#music');let pendingTrack=0,curTrack=0,musicHold=false,musicLock=false;
let lastSceneOffset=0,musicErrRetry=0; /* game19 D：最近場景群組（CD取消/壞曲恢復用，適配推定）＋壞曲重試上限 */ /* 結束畫面暫停不得被手勢補播喚醒；game18 C2 musicLock=原版手動CD鎖定旗標[0x48fc40] */
/* 原版 0x432710/0x416470：播放中 sceneMusic 只寫 pending 曲號（0x48fc3c），
   曲終播 pending；pending 初值=目前曲故單曲循環。game18 C2：手動
   CD 選曲立即播並設鎖定 [0x48fc40]=1（0x432559），playTrack/
   sceneMusic 在鎖定期間直接返回（0x432710），場景不覆寫 pending、
   手動曲播一次曲終靜默；開啟 CD 清單時清鎖定（0x4323f0）。改前無鎖定，
   切場景即覆寫手動選曲。曲號在呼叫當下決定，曲終不重抽。 */
function playTrack(t,manual){
  /* game19 D：原版播放函式0x432710開頭查鎖定[0x48fc40]直接return；
     手動選曲0x432536先播後設鎖定，故manual路徑放行。改前僅靠呼叫端
     各自guard，onerror壞曲路徑可繞過鎖定播pending */
  if(musicLock&&!manual)return;
  if(!Number.isInteger(t)||t<2||t>12)return; /* CD曲號僅02-12，壞值不污染cur/pending */
  if(!settings.music){pendingTrack=t;return;} /* 音樂關選曲只記pending，不換cur/src、不重置播放位置（0x460ca0閘門） */
  const src=A(String(t).padStart(2,'0'),'opus');
  if(!src)return; /* 缺檔不把空 src 塞給播放器 */
  if(curTrack===t&&musicEl.src){pendingTrack=t;
    try{musicEl.currentTime=0;}catch(e){}
    if(settings.music)musicEl.play().catch(()=>{});return;}
  curTrack=t;pendingTrack=t;musicEl.src=src;
  if(settings.music)musicEl.play().catch(()=>{});
}
function sceneMusic(offset){
  if(!Number.isInteger(offset)||offset<0||offset>=TRACKS.length)return;
  lastSceneOffset=offset; /* game19 D：鎖定期間亦記錄，CD取消清鎖定後恢復最近場景（適配推定） */
  if(musicLock)return; /* game18 C2：手動CD鎖定期間場景音樂不覆寫（0x432710） */
  const t=TRACKS[offset+Math.floor(Math.random()*COUNTS[offset])];
  if(!settings.music){pendingTrack=t;return;} /* 音樂關：只記 pending（0x460ca0 閘門） */
  if(!curTrack||musicEl.paused&&musicEl.ended)playTrack(t);
  else if(musicEl.paused){pendingTrack=t; /* 自動播放被擋：保留目前曲待手勢補播，
    場景曲記 pending，曲終切換（適配） */
    if(curTrack)musicEl.play().catch(()=>{});else playTrack(t);}
  else pendingTrack=t; /* 播放中切場景：曲終才換 */
}
musicEl.onplaying=()=>{musicErrRetry=0;}; /* game19 D：成功播放才重置壞曲重試額度 */
musicEl.onerror=()=>{ /* 壞曲連pending一併清，曲終不重播壞檔 */
  const bad=curTrack;curTrack=0;
  const hadPending=pendingTrack&&pendingTrack!==bad;
  if(pendingTrack===bad)pendingTrack=0;
  /* game18 C：已有下一首 pending（切場景排隊）時直接播它，
     改前 onerror 後 onended 不觸發、音樂永久靜默到下次切場景。
     game19 D：鎖定期間不播pending（playTrack guard亦擋） */
  if(hadPending&&settings.music&&!musicHold&&!musicLock)playTrack(pendingTrack);
  /* game19 D：無其他pending時重抽同場景群組曲恢復（瀏覽器適配推定，
     原版CD無壞曲概念；重試上限一次防壞檔迴圈，改前永久靜默） */
  else if(!hadPending&&settings.music&&!musicHold&&!musicLock&&musicErrRetry<1){
    musicErrRetry++;sceneMusic(lastSceneOffset);}};
musicEl.onended=()=>{
  /* game18 C2：手動CD鎖定期間曲終不重播（原版 poll 0x416470
     清播放旗標後呼叫 0x432710 被鎖定擋下，手動曲播一次即靜默，
     開CD清單清鎖定後場景音樂才恢復） */
  if(musicLock)return;
  if(!settings.music)return; /* pending 保留，開音樂時播 pending（0x42aa9f） */
  playTrack(pendingTrack||curTrack); /* pending 或單曲循環 */
};
/* 音效模板快取＋clone 播放（瀏覽器適配）。game18 C2：原版單通道
   [0x48fc60]——新音效（0x460990）/語音（0x4607d0）先停舊 buffer
   再播，同索引重啟同一 buffer（0x460920）。改前不同音效/語音可
   疊播（籌碼＋發牌＋語音同時響），與原版不符，改為全停舊再播。 */
const sfxCache={};const activeSfx=new Set(),activeVoice=new Set();
function playSfxFile(name,kind){
  const src=A(name,'opus');if(!src)return;
  let base=sfxCache[name];
  if(!base){base=new Audio(src);base.preload='auto';sfxCache[name]=base;
    base.onerror=()=>{if(sfxCache[name]===base)delete sfxCache[name];};} /* 壞檔不毒化快取 */
  const set=kind==='voice'?activeVoice:activeSfx;
  stopSfxKind('sfx');stopSfxKind('voice'); /* game18 C2 單通道：新音停舊音/舊語音 */
  const a=base.cloneNode();a._sfxName=name;
  set.add(a);a.onended=()=>set.delete(a);
  a.onerror=()=>{set.delete(a);if(sfxCache[name]===base)delete sfxCache[name];};
  a.play().catch(()=>set.delete(a)); /* clone壞檔也逐出快取 */
}
function stopSfxKind(kind){const set=kind==='voice'?activeVoice:activeSfx;
  set.forEach(a=>{try{a.pause();}catch(e){}});set.clear();}
/* game19 D：進賭局enter（索引2）與開局音效同tick，單通道下enter被
   立刻切掉幾乎聽不到。開局音效延至enter播出280ms後（毫秒為適配
   推定）；延遲期間離桌回非賭局畫面則不補播。enter本身不延遲 */
let enterSfxUntil=0,enterSfxSeq=0;
const OPENING_SFX=new Set(['bj-bet','ru1-bet','yb1-bet','pokwash','chipdrop']);
function deferOpeningSfx(name,kind){
  const wait=enterSfxUntil-Date.now();
  if(wait<=0||!OPENING_SFX.has(name))return false;
  const seq=++enterSfxSeq;
  setTimeout(()=>{if(seq!==enterSfxSeq)return;
    if(/^(menu|leisure|bank|town|place|series|rpgmenu|help|boot|exit|name|birth|quiz)/.test(screenName))return;
    if(kind==='voice')voice(name);else sfx(name);},wait);
  return true;
}
function sfx(name){if(!settings.sfx)return;
  if(name==='enter'){enterSfxUntil=Date.now()+280;enterSfxSeq++;}
  else if(deferOpeningSfx(name,'sfx'))return;
  playSfxFile(name,'sfx');}
/* game19 D：FastDispatch[0x487e14]原版多處引用（0x405345/0x41077c/
   0x424f77/0x44b403/0x44fe20/0x4509ed/0x450b25）fast時跳過飛牌動畫；
   改前settings.fast僅黑傑克發牌有效。精確毫秒為適配推定 */
function dealDelay(normal){return settings.fast?Math.max(30,Math.round(normal*0.25)):normal;}
/* game18 C：語音原版雙閘門——入口 0x4607d0 查語音旗標 [0x48fc50]，
   實際播放 0x460770 再查音效旗標 [0x48fc48]；改前只查語音，
   關音效後語音仍播，與原版不符。 */
function voice(name){if(settings.voice&&settings.sfx&&!deferOpeningSfx(name,'voice'))playSfxFile(name,'voice');}
let sfxWarmed=false;
/* 自動播放被瀏覽器擋下時，下一次使用者手勢補播目前場景曲（追加適配） */
addEventListener('pointerdown',()=>{
  if(settings.music&&!musicHold&&curTrack&&musicEl.paused&&!musicEl.ended)
    musicEl.play().catch(()=>{});
  /* game18 C：首次手勢預載常用 UI 音效模板，首播不延遲（適配） */
  if(!sfxWarmed&&settings.sfx){sfxWarmed=true;
    ['menu','query','bubble','info','start','enter','exit','chipdrop','pokdraw']
      .forEach(n=>{const src=A(n,'opus');
        if(src&&!sfxCache[n]){const b=new Audio(src);b.preload='auto';
          sfxCache[n]=b;
          b.onerror=()=>{if(sfxCache[n]===b)delete sfxCache[n];};}});}
});

/* ---------- 確認框／訊息框／清單框（E：0x4175c0/0x42c540/0x42be20） ----------
   框體底圖 bubble2.bmp（102x77）平鋪：左段寬44、中段 src x=44 寬36 重複、
   右段 src x=80 寬22；原版無全屏變暗（備份/還原背景）。
   YESNO 兩顆 32x20：x=(w-69)/2 與 x+37，y=h-28（handler 0x417f60 init）。
   文字行高20、色 [0x48fc9c] 黃（0x42c360）；框寬依最長行推定。 */
function bubbleBox(x,y,w,h,cls){ /* game19 D：cls供CHAT泡泡用專屬類別，不掛.dlg誤判modal */
  const parts=[];
  const midW=Math.max(0,w-44-22);
  parts.push(spriteXY('bubble2key',x,y,44,h,0,0,102,h));
  for(let mx=0;mx<midW;mx+=36)
    parts.push(spriteXY('bubble2key',x+44+mx,y,Math.min(36,midW-mx),h,44,0,102,h));
  parts.push(spriteXY('bubble2key',x+w-22,y,22,h,80,0,102,h));
  parts.forEach(p=>{p.classList.add(cls||'dlg');
    if(cls)p.style.pointerEvents='none';});
  return parts;
}
const byteLen=s=>[...s].reduce((n,ch)=>n+(ch.charCodeAt(0)>127?2:1),0);
function dialogBase(w,h,px,py){
  const x=px!=null?px:Math.round((640-w)/2),y=py!=null?py:Math.round((480-h)/2);
  /* modal 遮罩（追加防護）：對話框開啟時擋住底層熱區，避免連點疊框/
     點穿到底層按鈕；框體與按鈕在其後建立，仍可正常操作 */
  const beforeDlg=new Set(canvas.querySelectorAll('.dlg')); /* 疊框時只關自己，不刪下層對話框 */
  const shield=el('div',0,0,640,480);shield.classList.add('dlg');
  shield.style.background='transparent';
  bubbleBox(x,y,w,h);
  const d={x,y,w,h,_keys:null,_closed:false,close:()=>{
    if(d._closed)return;d._closed=true; /* 重複close不得誤刪後開的對話框 */
    if(d._keys){document.removeEventListener('keydown',d._keys,true);
      dlgKeyHandlers.delete(d._keys);d._keys=null;}
    canvas.querySelectorAll('.dlg').forEach(e=>{if(!beforeDlg.has(e))e.remove();});buildTouch();
    if(window.PortraitText)PortraitText.hideOverlay();}};
  return d;
}
function dlgKeys(d,onEnter,onEsc,onKey){ /* 桌機鍵盤：Enter=確定/是、Esc=否/取消（呈現適配） */
  d._keys=e=>{
    if(e.target&&/INPUT|TEXTAREA/.test(e.target.tagName))return;
    if(e.key==='Enter'&&onEnter){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)onEnter();} /* game17 F：長按Enter自動重複不連跳訊息框 */
    else if(e.key==='Escape'&&onEsc){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)onEsc();}
    else if(onKey&&onKey(e)){e.preventDefault();e.stopImmediatePropagation();}
    else if(e.key===' '){e.preventDefault();e.stopImmediatePropagation();} /* modal後方按鈕不得以Space啟動 */
    else if(e.key==='Tab'){e.preventDefault();e.stopImmediatePropagation();
      const bs=[...canvas.querySelectorAll('button.hot.dlg')].filter(b=>!b.disabled&&b.tabIndex>=0);
      if(bs.length){const i=bs.indexOf(document.activeElement);
        bs[(i+(e.shiftKey?-1:1)+bs.length)%bs.length].focus();}} /* Tab只在modal內循環，不落到後方按鈕 */
  };
  document.addEventListener('keydown',d._keys,true);dlgKeyHandlers.add(d._keys);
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
  let done=false;const hy=hot(bx-2,by-6,36,32,'是',()=>{if(done)return;done=true;d.close();onYes&&onYes();},
    {hover:on=>yes.style.backgroundPosition='0 '+(on?-20:0)+'px'});
  const hn=hot(bx+35,by-6,36,32,'否',()=>{if(done)return;done=true;d.close();onNo&&onNo();},
    {hover:on=>no.style.backgroundPosition='0 '+(on?-60:-40)+'px'});
  hy.classList.add('dlg');hn.classList.add('dlg');
  dlgKeys(d,()=>hy.click(),()=>hn.click());buildTouch();
  if(window.PortraitText)PortraitText.overlay({kind:'text',title:'請確認',
    text:String(msg).replaceAll('@','\n').replaceAll('#',''),
    hint:'點下方「是」或「否」'}); /* 豎版大文字框對應顯示（追加） */
}
function msgBox(msg,cb,opt){ /* 0x42c6c0 type3 變體：單顆勾置中（推定） */
  if(!(opt&&opt.silent))sfx('bubble'); /* 索引音效9=bubble.wav；game18 C2 silent供原版僅info/文字繪製處，不以bubble切掉info */
  const w=DLG_W,h=DLG_H; /* 固定尺寸（追加適配） */
  const d=dialogBase(w,h);
  const t=scrollText(d.x+12,d.y+8,w-24,h-44,
    String(msg).replaceAll('@','\n').replaceAll('#',''),
    {align:'center',color:COL_YEL});
  t.classList.add('dlg');
  const bx=d.x+Math.round((w-32)/2),by=d.y+h-28; /* 按鈕座標恆定 */
  const ok=sprite('yesno',bx,by,32,20,0,80);ok.classList.add('dlg');
  const msgT0=Date.now(); /* game19 A 防連點穿透（追加防誤觸）：
     框出現150ms內的點擊是上一畫面的連點殘留，不推進；改前
     訊息文字click繞過hot同位置守衛，連點可穿透說明框。
     150ms小於真人反應，不吞正常點擊（對話下一句守衛120ms） */
  let done=false;const confirm=()=>{if(done||Date.now()-msgT0<150)return;
    done=true;d.close();cb&&cb();};
  t.style.pointerEvents='auto';t.style.cursor='pointer';
  t.addEventListener('click',confirm); /* game16 B：訊息文字點擊=確定 */
  const b=hot(bx-8,by-6,48,32,'確定',confirm, /* game16 D：確定觸控目標放大 */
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
  sc.style.zIndex=2; /* game16 D：清單列在全屏取消熱區之上，點項目不再變取消 */
  let picked=false;const out=hot(0,0,640,480,'取消',()=>{if(picked)return;picked=true;d.close();onCancel&&onCancel();});
  /* 點框外取消：桌機透明全屏熱區（在清單項目之下）＋豎版「取消」大按鈕 */
  out.classList.add('dlg');out.style.zIndex=0;
  out.tabIndex=-1; /* game13 D：鍵盤 Tab 首停第一項目，全屏取消鈕不搶焦點 */
  let dragY=null,dragMoved=false; /* 清單捲動拖曳放開不誤選（觸控/滑鼠） */
  sc.addEventListener('pointerdown',e=>{dragY=e.clientY;dragMoved=false;});
  sc.addEventListener('pointermove',e=>{
    if(dragY!=null&&Math.abs(e.clientY-dragY)>8)dragMoved=true;});
  /* game19 D：拖曳放開後清dragMoved——改前只在下次pointerdown重置，
     拖曳捲動後Enter/豎版大按鈕轉發click被pickRow守衛擋住無反應。
     setTimeout0讓放開瞬間的click先被擋（防誤選），之後恢復選取 */
  const endDrag=()=>{dragY=null;
    if(dragMoved)setTimeout(()=>{dragMoved=false;},0);};
  sc.addEventListener('pointerup',endDrag);
  sc.addEventListener('pointercancel',endDrag);
  const rowBtns=[];let kbIdx=items.length?0:-1; /* game19 D：hover閉包引用，宣告提前 */
  items.forEach((it,i)=>{
    const r=txt(8,2+i*rowH,it,{size:15,w:w-24,color:COL_NAME,parent:sc,nowrap:true,fit:true});
    r.style.textOverflow='ellipsis'; /* game16 D：長項目縮字+省略號，不硬切半字 */
    r.classList.add('dlg');
    const pickRow=()=>{if(picked||dragMoved)return; /* C拖曳守衛+B文字可點+D z-index並存，不雙送 */
      picked=true;d.close();onPick(i);};
    r.style.pointerEvents='auto';r.style.cursor='pointer';
    r.addEventListener('click',e=>{e.stopPropagation();pickRow();});
    const b=hot(2,i*rowH,w-8,rowH,it,pickRow,
      {parent:sc,touchRole:'normal',
       /* game19 D：hover離開不清除鍵盤高亮列（改前共用color互清） */
       hover:on=>r.style.color=(on||i===kbIdx)?'#fff':COL_NAME,
       touchLabel:touchLabels?touchLabels[i]:undefined,touchOrder:i});
    b.classList.add('dlg');rowBtns.push(b);
  });
  const kbMark=()=>rowBtns.forEach((b,i)=>{
    const r=b.previousElementSibling;
    if(r)r.style.color=i===kbIdx?'#fff':COL_NAME;});
  if(items.length)kbMark();
  dlgKeys(d,items.length?()=>rowBtns[kbIdx].click():()=>out.click(),
    ()=>out.click(),e=>{ /* ↑↓移動、Enter選取（呈現適配） */
      if(!items.length)return false;
      if(e.key==='ArrowDown'){kbIdx=(kbIdx+1)%items.length;kbMark();
        rowBtns[kbIdx].scrollIntoView({block:'nearest'});return true;}
      if(e.key==='ArrowUp'){kbIdx=(kbIdx-1+items.length)%items.length;kbMark();
        rowBtns[kbIdx].scrollIntoView({block:'nearest'});return true;}
      return false;}); /* 空清單Enter=取消，不卡住 */
  buildTouch();
  if(window.PortraitText)PortraitText.overlay({kind:'text',title:'清單',compact:true,
    text:items.map((it,i)=>(i+1)+'. '+it).join('\n'),
    hint:'點下方按鈕選擇'}); /* 豎版大文字框對應顯示（追加） */
}
const fmt=n=>(Number.isFinite(+n)?Math.trunc(+n):0).toLocaleString('zh-Hant'); /* game17 F：小數/NaN金額不顯示小數點與NaN */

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
  const bootHot=hot(0,0,640,480,'開始遊戲',()=>{
    start();bootHot.dataset.touchLabel='跳過開場';buildTouch();
  },{touchLabel:'開始遊戲'});
  document.onkeydown=e=>{if(e.target&&e.target.closest&&e.target.closest('button'))return;
    if(e.key==='Enter'||e.key===' '){
    e.preventDefault();bootHot.click();}}; /* 鍵盤開始/跳過（呈現適配）；焦點在忽略鈕時交給該鈕，不雙觸發 */
  /* game14 D：開場影片左側空白「忽略」鈕直接進主選單（過場頁一致） */
  const bSkip=hot(16,400,104,50,'忽略',()=>goMenu(),
    {touchRole:'back',touchOrder:-1});
  bSkip.classList.add('skip-btn');
  if(!settings.anim){goMenu();return;} /* 動畫關閉不播開場（gating 推定） */
  /* 嘗試自動播放；瀏覽器擋下時等點擊（不可見手勢）。
     CD 音樂由主選單 handler 啟動（0x426f59 push 0），開場影片期間不播，
     避免與影片自身音軌重疊。 */
  if(settings.anim)v.play().then(()=>{started=true;
    bootHot.dataset.touchLabel='跳過開場';buildTouch();}).catch(()=>{});
  buildTouch();
}

/* ---------- 主選單（A66/D03-D08） ---------- */
const MENU_BTNS=[['賭神之旅',277,93],['挑戰模式',254,127],['休閒模式',228,163],
                 ['功能選項',202,197],['離開遊戲',178,233]];
let optionsOpen=false;
function showMenu(keepMusic){ /* game19 D：keepMusic=功能選項關閉返回，
     原版0x427c41重建主選單按鈕未呼叫sceneMusic，不重抽pending */
  musicHold=false;clearScreen('menu');optionsOpen=false;
  img('mainmenu',0,0,640,480);
  /* 右側人物條（0x4272be）：x=506 清 134x480，每100 tick 換相位、
     每300 tick 換人（5人洗牌）、phase5 畫 m-backg；相位字元 a-b-c-b-a 推定，
     tick 速率未解以 900ms/相位推定。功能選項展開時停止（[0x487d44]!=0）。 */
  const strip=img('m-backg',506,0,134,480);
  const order=[1,2,3,4,5].sort(()=>Math.random()-0.5);
  const phases=['a','b','c','b','a',null];let tickN=0;
  const drawStrip=()=>{
    if(optionsOpen)return;
    /* game19 D：人物條timer段0x42731c只查選項展開旗標[0x487d44]，
       未查動畫旗標[0x483620]——關動畫人物條照常循環，改前錯誤凍結 */
    const phase=Math.floor(tickN/100)%6,person=order[Math.floor(tickN/300)%5];
    strip.src=phases[phase]?A('m-g0'+person+phases[phase]):A('m-backg');
  };
  drawStrip();
  every(900,()=>{if(optionsOpen)return;
    tickN+=100;if(tickN>2999){tickN=0;
    order.sort(()=>Math.random()-0.5);}drawStrip();});
  /* Build 號公式（0x427104）：day+372*(year-1980)+100*month-7596；
     以 PE 時間戳 1998-10-22 計得 122（檔案日期未證實，推定） */
  txt(30,459,STR(1064).replace('%d',122),{size:15,color:COL_VER,lh:1.2});
  /* game15 D：改前 y463+行高20=483 超出 480 被切 */
  /* m-dice 五骰（0x4272be）：座標表 x 0x479420=[230,205,180,155,130]、
     y 0x479438=[90,125,160,195,230]，30x31 FLC；hover 中跳過未實作 */
  const diceVids=[230,205,180,155,130].map((x,i)=>{
    const v=el('video',x,90+i*35,30,31);v.muted=true;v.loop=true;
    v.classList.add('menu-dice'); /* game19 D：動畫開關只控制骰子，不重播m-butt */
    v.playsInline=true;v.src=A('m-dice-alpha','webm');
    if(settings.anim)v.play().catch(()=>{});
    return v;
  });
  if(!keepMusic)sceneMusic(0); /* 主選單群組 offset0（0x426f59）；播放中僅記 pending */
  /* game14 D：主選單五項真實文字（正黑體、位置大小同原圖 150x30、
     未選一致紫色、hover/選中一致金色；原 mainhots 圖片字不再使用） */
  const hovers=MENU_BTNS.map(b=>{
    const t=txt(b[1]+4,b[2]+1,b[0],{size:27,color:'#b9a7e6',real:true,
      nowrap:true,ls:9});return t;});
  const acts=[showRpgMenu,showSeries,enterLeisure,
    ()=>{hovers.forEach(h=>h.style.color='#b9a7e6');openOptions(hots);},
    ()=>askExit(()=>hovers.forEach(h=>h.style.color='#b9a7e6'))];
  const hots=MENU_BTNS.map((b,i)=>hot(b[1]-10,b[2]-2,170,34,b[0],()=>{ /* C高34涵蓋字面下緣+D觸控放大，列距34不重疊 */
    if(optionsOpen)return;
    if(i<3)sfx('start'); /* 索引音效1=start（主迴圈0x426e61，選模式後播） */
    acts[i]();
  },{hover:on=>{if(!optionsOpen)hovers[i].style.color=on?COL_GOLD:'#b9a7e6';
       /* game19 D：原版timer0x4272ca hover中的骰子跳過不推進，
          改前五骰全loop、hover對應骰仍轉動 */
       const v=diceVids[i];if(v){v.dataset.hover=on?'1':'';
         if(on)v.pause();else if(settings.anim)v.play().catch(()=>{});}},
     touchRole:i===4?'danger':'normal',touchOrder:i}));
  /* game18 C：鍵盤焦點同步金字（改前 Tab 到透明熱區字仍紫色、
     看不出焦點在哪）＋上下鍵循環選項（呈現適配，非原版規則） */
  hots.forEach((b,i)=>{
    b.addEventListener('focus',()=>{if(!optionsOpen){hovers[i].style.color=COL_GOLD;
      diceVids[i].dataset.hover='1';diceVids[i].pause();}}); /* game19 D：鍵盤焦點同hover暫停骰子 */
    b.addEventListener('blur',()=>{if(!optionsOpen){hovers[i].style.color='#b9a7e6';
      diceVids[i].dataset.hover='';
      if(settings.anim)diceVids[i].play().catch(()=>{});}});});
  document.onkeydown=e=>{
    if(optionsOpen||screenName!=='menu'||canvas.querySelector('.dlg'))return;
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    e.preventDefault();
    const cur=hots.indexOf(document.activeElement);
    const nxt=cur<0?(e.key==='ArrowDown'?0:hots.length-1)
      :(cur+(e.key==='ArrowDown'?1:-1)+hots.length)%hots.length;
    hots[nxt].focus();};
  buildTouch();
}
function askExit(onCancel){
  confirmBox(STR(1000),()=>{
    musicHold=true;musicEl.pause();
    stopSfxKind('sfx');stopSfxKind('voice'); /* game18 C2：離開畫面停音效/語音（原版結束程式，改前長語音在結束畫面續播） */
    /* 保留 curTrack/pendingTrack：HTML 結束畫面點回主選單時恢復
       （原版結束即關程式，返回為追加適配） */
    clearScreen('exit');rect(0,0,640,480,'#000');
    txt(170,225,STR(1009),{size:18,w:300,align:'center'});
    hot(0,0,640,480,'回主選單',showMenu); /* HTML 結束畫面點擊返回為追加 */
    buildTouch();
  },onCancel); /* 取消時主選單字色回復未選紫，不殘留hover金 */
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
  const rows=[]; /* game14 D：功能選項七列真實文字（原 subhots 圖片字） */
  const OPT_LABELS=OPT_ROWS.map(o=>o[0]).concat(['回主選單']);
  for(let i=0;i<7;i++){
    const s=el('div',525,OPT_Y[i],113,27);s.className='el opt-row';
    s.textContent=OPT_LABELS[i];s.style.fontSize='17px';
    s.style.letterSpacing='2px';rows.push(s);
  }
  const close=()=>{showMenu(true);}; /* game19 D：選項關閉不重抽主選單音樂pending（0x427c41） */
  const optHots=[]; /* game18 C：選項列鍵盤焦點/上下鍵導覽用 */
  let optBusy=false; /* 確認框開啟期間防連點疊框（畫布鈕+豎版鈕雙觸發） */
  OPT_ROWS.forEach((o,i)=>{
    const b=hot(522,OPT_Y[i]-3,116,33,o[0],()=>{ /* C高涵蓋列文字下緣+D觸控放大（列距33） */
      if(optBusy)return;optBusy=true;
      const cur=settings[o[1]];
      /* 發牌速度字串語意：1052 加速/1053 恢復正常，與開關方向相反，照原字串 */
      const msg=o[1]==='fast'?(cur?STR(1053):STR(1052)):(cur?STR(o[2]):STR(o[3]));
      confirmBox(msg,()=>{
        settings[o[1]]=!cur;
        if(!saveSettings())msgBox(STR(2026).replace('%s','gbplay.sav'));
        if(o[1]==='sfx'&&!settings.sfx){stopSfxKind('sfx');stopSfxKind('voice');}
        /* game18 C：關音效即停音效＋語音（語音播放亦受音效旗標閘門 0x460770） */
        if(o[1]==='voice'&&!settings.voice)stopSfxKind('voice'); /* 關語音即停正在播的語音 */
        if(o[1]==='music'){if(settings.music){
            /* game19 D：原版開音樂handler0x427995 push0呼叫sceneMusic(0)；
               改前playTrack(pending||cur)可能播其他場景pending、同曲
               currentTime歸零重播。sceneMusic paused分支續播目前曲、
               pending設主選單曲；手動CD鎖定期間內部guard返回 */
            sceneMusic(0);}
          else musicEl.pause(); /* 關音樂停播但保留 cur/pending（0x4279ab） */
          /* game19 D：音樂關閉時豎版「選擇CD曲目」大按鈕隱藏（0x4275f4前置檢查） */
          b.dataset.touchRightLabel=settings.music?'選擇CD曲目':'';}
        if(o[1]==='anim'){ /* game19 D：只控制主選單骰子——改前querySelectorAll
             ('video')把已結束/暫停的一次性m-butt展開動畫也重播 */
          canvas.querySelectorAll('video.menu-dice').forEach(v=>{
            if(settings.anim&&!v.dataset.hover)v.play().catch(()=>{});
            else if(!settings.anim)v.pause();});}
        b.dataset.touchLabel=o[0]+'：'+(o[1]==='fast'
          ?(settings.fast?'加速':'正常'):(settings[o[1]]?'開':'關'));
        buildTouch(); /* 豎版大按鈕標籤同步最新開/關狀態 */
        optBusy=false;
      },()=>{optBusy=false;});
    },{hover:on=>rows[i].classList.toggle('hover-on',on), /* subhots 無 hover 格，亮度呈現適配 */
       onRight:o[1]==='music'?e=>openCdList(e):null,
       touchRightLabel:(o[1]==='music'&&settings.music)?'選擇CD曲目':undefined,touchOrder:i, /* game19 D：音樂關不給CD大按鈕 */
       touchLabel:o[0]+'：'+(o[1]==='fast'
         ?(settings.fast?'加速':'正常'):(settings[o[1]]?'開':'關'))});
    b.dataset.opt=o[1];optHots.push(b);
  });
  optHots.push(hot(522,OPT_Y[6]-3,116,33,'回主選單',close,
    {touchOrder:6,touchRole:'back',
     hover:on=>rows[6].classList.toggle('hover-on',on)}));
  /* game18 C：焦點同步 hover 亮度（改前 Tab 焦點不可見）＋上下鍵循環 */
  optHots.forEach((b,i)=>{
    b.addEventListener('focus',()=>rows[i].classList.add('hover-on'));
    b.addEventListener('blur',()=>rows[i].classList.remove('hover-on'));});
  document.onkeydown=e=>{
    if(!optionsOpen||canvas.querySelector('.dlg'))return;
    if(e.key==='Escape')close(); /* Esc關功能選項（確認框開啟時modal接管） */
    else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      const cur=optHots.indexOf(document.activeElement);
      const nxt=cur<0?(e.key==='ArrowDown'?0:optHots.length-1)
        :(cur+(e.key==='ArrowDown'?1:-1)+optHots.length)%optHots.length;
      optHots[nxt].focus();}};
  buildTouch();
}
const cdDur={},cdLoading=new Set();let cdListGen=-1;
function openCdList(e){ /* 右鍵音樂控制開 CD 列表（D10；handler 0x432500，
     文字色 [0x487df8]；清單位置滑鼠座標推定，寬280證據0x43245e） */
  /* game19 D：原版右鍵分派0x4275f4先查音樂旗標[0x48fc4c]，為0直接
     return不開CD清單；舊結論只看handler0x432500漏前置檢查，改前
     音樂關閉仍可右鍵/長按/豎版大按鈕開清單，與原版相反 */
  if(!settings.music)return;
  const cp=canvasPoint(e)||{x:375,y:250};
  if(cdListGen===clearGen&&canvas.querySelector('.txt.dlg'))return; /* 清單已開不疊第二層 */
  musicLock=false; /* game18 C2：開啟CD清單清手動鎖定（0x4323f0），取消後場景音樂恢復 */
  const items=[];for(let t=2;t<=12;t++)items.push(t+'');
  const gen=clearGen;cdListGen=gen;
  let cdOverlayPushed=false,cdOverlayText=''; /* game19 D：豎版大文字框曲長更新用（見applyDur） */
  const cdCloseOverlay=()=>{if(cdOverlayPushed&&window.PortraitText)
    PortraitText.hideOverlay();cdOverlayPushed=false;};
  listBox('',items.map(t=>t.padStart(2,'0')),cp.x,cp.y,280,i=>{
    cdListGen=-1;cdCloseOverlay();
    playTrack(i+2,true);musicLock=true; /* game18 C2手動選曲設鎖定0x432559；game19 D manual先播後鎖（0x432536） */
  },()=>{cdListGen=-1;cdCloseOverlay();
    /* game19 D：開清單已清鎖定（0x4323f0），原版主迴圈poll0x416470
       未播放時恢復場景音樂；改前手動曲播完靜默後開清單取消仍靜默 */
    if(settings.music&&!musicHold&&(!curTrack||musicEl.ended))
      sceneMusic(lastSceneOffset);
  },items.map(t=>'CD曲目'+t.padStart(2,'0')));
  /* 補上曲目時長（格式推定） */
  const applyDur=()=>{ /* 僅全部曲長已知才算起始偏移，缺一首不給錯誤累計 */
      if(gen!==clearGen||cdListGen!==gen)return; /* 清單已關：metadata回呼不重建觸控列/不改其他框 */
      const allKnown=items.every(k=>Number.isFinite(cdDur[+k])&&cdDur[+k]>0);
      let acc=0;const starts={};
      for(let k=2;k<=12;k++){starts[k]=acc;acc+=cdDur[k]||0;}
      canvas.querySelectorAll('.txt.dlg').forEach(e=>{
        const m=/^\s*(\d\d?)(?:\)|$)/.exec(e.textContent); /* game18 C2：%2d空格補位後重套用仍可解析 */
        if(!m||!cdDur[+m[1]])return;
        const d=cdDur[+m[1]],st=starts[+m[1]];
        const f=v=>{const r=Math.round(v);return String(Math.floor(r/60)).padStart(2,'0')+':'+
          String(r%60).padStart(2,'0');}; /* 起始偏移以累計秒四捨五入，不逐曲截斷漂移 */
        /* game18 C2：原版格式 "%2d) %02d:%02d (%02d:%02d)"（0x47a104），
           曲號空格補位；起始偏移為累計推定（原版含資料軌絕對位置） */
        e.textContent=String(+m[1]).padStart(2,' ')+') '+f(d)+(allKnown?' ('+f(st)+')':'');
      });
      /* game19 D：豎版大文字框同步曲長/起始時間（改前只顯示02-12）。
         PortraitText.overlay會疊層，先hide上一層再疊新層維持深度，
         關清單時cdCloseOverlay多pop一層回復底層，不殘留CD文字 */
      if(window.PortraitText){
        const f2=v=>{const r=Math.round(v);
          return String(Math.floor(r/60)).padStart(2,'0')+':'+
            String(r%60).padStart(2,'0');};
        const text=items.map(t=>{const k=+t;
          return cdDur[k]?String(k).padStart(2,' ')+') '+f2(cdDur[k])+
            (allKnown?' ('+f2(starts[k])+')':''):t.padStart(2,'0');}).join('\n');
        if(text!==cdOverlayText){cdOverlayText=text;
          if(cdOverlayPushed)PortraitText.hideOverlay();
          PortraitText.overlay({kind:'text',title:'清單',compact:true,
            text,hint:'點下方按鈕選擇'});
          cdOverlayPushed=true;}}
      canvas.querySelectorAll('button.hot.dlg').forEach(e=>{
        const m=/^(\d\d)$/.exec(e.dataset.label||'');
        if(m&&cdDur[+m[1]]){const d=cdDur[+m[1]];
          const r=Math.round(d);
          e.dataset.touchLabel='CD曲目'+m[1]+'（'+
            String(Math.floor(r/60)).padStart(2,'0')+':'+
            String(r%60).padStart(2,'0')+'）';}});
      buildTouch();};
  applyDur(); /* 已快取曲長立即顯示，不閃爍重載 */
  items.forEach((t,i)=>{
    if(cdDur[+t]||cdLoading.has(+t))return; /* 同曲metadata只載一次，連開清單不重複請求 */
    cdLoading.add(+t);
    const a=new Audio(A(String(+t).padStart(2,'0'),'opus'));
    a.onerror=()=>{cdLoading.delete(+t);}; /* 缺檔保留曲號列，下次開清單可重試 */
    a.onloadedmetadata=()=>{
      cdLoading.delete(+t);
      if(!Number.isFinite(a.duration)||a.duration<=0)return;
      cdDur[+t]=a.duration;applyDur();
    };
  });
}

/* ---------- HUD（A48-A56）：panel/photo/attrib/pnltime 原圖＋程式繪條繪字 ---------- */
const ATTR_NAMES=['智能','敏捷','透視','預知','念力','體力'];
function drawBars(attrib,cur,ox,oy){
  /* ox/oy：屬性條原點偏移（HUD 預設 0；EVENT type28 屬性畫面
     attrib 圖在 (200,200) 時傳入相對 HUD 的位移，條位同公式） */
  const xs=[112,112,112,242,242,242].map(v=>v+(ox||0)),
        ys=[414,437,460,414,437,460].map(v=>v+(oy||0));
  const spec=new Image();spec.src=A('spectrum');
  const pending=[];
  for(let i=0;i<6;i++){
    const max=Math.max(attrib[i],1),ratio=Math.min(1,cur[i]/max);
    const w=Math.floor(cur[i]*84/max);
    if(w<=0)continue;
    const c=el('canvas',xs[i],ys[i],84,6);c.width=84;c.height=6;
    const draw=()=>{const g=c.getContext('2d');
      if(!spec.naturalWidth){ /* spectrum載入失敗/未就緒：純色備援條，不留空白溝（使用者城鎮截圖屬性條全空） */
        g.fillStyle=max>600?'#e33':max>300?'#c33':'#933';g.fillRect(0,0,w,6);return;}
      /* spectrum 公式（E：0x446f50）：逐欄索引=floor(floor(max*col/84)/100)，
         顏色依屬性最大值絕對值、與剩餘比例無關；cur 只決定長度 */
      for(let col=0;col<w;col++){
        const sx=Math.min(99,Math.floor(Math.floor(max*col/84)/100));
        g.drawImage(spec,sx,i,1,1,col,0,1,6); /* 列=row（E01） */
      }};
    pending.push(draw);
  }
  if(spec.complete)pending.forEach(d=>d()); /* complete但naturalWidth=0為載入失敗，走備援條 */
  else{spec.onload=()=>pending.forEach(d=>d());
    spec.onerror=()=>pending.forEach(d=>d());}
}
function drawHud(o){ /* o:{photo,attrib,cur,dateText,cashText} */
  img('panel',0,400,640,80);
  img(o.photo||'photo',5,405,64,70);
  if(o.attrib){img('attrib',72,406,259,68);
    /* game14 D：HUD 六屬性標籤真實文字（金色、原位置大小，紅條不變） */
    ATTR_NAMES.forEach((n,i)=>goldTxt(i<3?76:206,409+(i%3)*23,n,{size:15}));
    drawBars(o.attrib,o.cur||o.attrib);}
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
const leisure={cash:null,name:savedName('log2000_rocname')}; /* RocName */
const ROC_GAMES=[0,9,7,11,16,12,15,8,2]; /* 場所24賭局 id 陣列 */
function enterLeisure(){ /* 入口只設一次金錢（D15） */
  leisure.cash=1000000;showLeisure();
}
function showLeisure(keepMusic){ /* game19 D：keepMusic=銀行離開/改名返回等
     子畫面返回，不重抽休閒音樂pending（sceneMusic每次呼叫重抽） */
  clearScreen('leisure');
  /* 上方場景（E：0x447d40 sprintf house%02d，場所24 f330=24） */
  img('house24',0,0,640,400);
  img('roc',0,400,640,80);
  /* game14 D：休閒底欄賭局名/銀行真實文字（原 roc 圖片字，圖示保留） */
  ['撿紅點','黑傑克','羅宋','梭哈','麻將','接龍','大老二','輪盤','押寶']
    .forEach((n,i)=>goldTxt(3+i*50,453,n,{size:13,w:43,align:'center'}));
  goldTxt(583,453,'銀行',{size:13,w:43,align:'center'});
  txt(457,419,leisure.name,{size:15,w:115,color:COL_NAME,fit:true});
  txt(457,447,fmt(leisure.cash),{size:15,w:115,color:COL_NAME,fit:true});
  if(!keepMusic)sceneMusic(3);
  ROC_GAMES.forEach((g,i)=>{
    hot(2+i*50,402,48,76,D.games[g], /* A/C標籤文字全覆蓋+D圖示觸控放大（間距50不重疊） */
      ()=>enterGamble(g,'leisure'),
      /* 右鍵原版為賭局資訊框（0x42a4d0），非 HELP 圖；豎版補資訊大按鈕 */
      {onRight:e=>showGambleInfo(g,e),touchOrder:i,tip:D.games[g],
       touchRightLabel:D.games[g]+'・說明'});
  });
  hot(582,402,48,76,'銀行',showBank,{touchOrder:60,tip:'銀行'}); /* A/C銀行文字全覆蓋+D放大 */
  const openRocName=()=>showNameInput({ /* C：點底欄姓名/金額文字也可改名 */
    panel:'roclog',panelY:122,btnY:261,initial:leisure.name,
    onOk:n=>{leisure.name=n;storeSet('log2000_rocname',n);showLeisure(true);},onCancel:()=>showLeisure(true)}); /* game19 D：改名返回不重抽音樂 */
  hot(270,170,100,50,'登錄姓名',openRocName,
    {touchOrder:61,touchLabel:'更改姓名'});
  hot(457,412,118,58,'更改姓名',openRocName,
    {noTouch:true,tip:'更改姓名',tipDelay:0}); /* 點底欄姓名/金額文字本身也可改名（大按鈕不重複） */
  hot(0,100,100,250,'離開',()=>confirmBox(STR(1000),showMenu),
    {tip:'離開',tipDelay:0}); /* 左側隱形離開區停留即提示，不再看不出可點 */
  hot(520,40,60,260,'賭局清單',e=>{
    /* 清單寬120、位置用滑鼠座標（0x452731→0x429e30）；無滑鼠時推定 */
    const p=canvasPoint(e);
    listBox('',ROC_GAMES.map(g=>D.games[g]),
      p?p.x:460,p?p.y:90,120,i=>enterGamble(ROC_GAMES[i],'leisure'));
  },{touchOrder:62,tip:'賭局清單',tipDelay:0});
  document.onkeydown=e=>{if(e.key==='Escape'&&screenName==='leisure'&&!canvas.querySelector('.dlg'))
    confirmBox(STR(1000),showMenu);}; /* Esc離開休閒（呈現適配；screenName守衛防清單Esc漏到下層） */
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
  dlgKeys(d,()=>b.click(),()=>b.click()); /* 資訊框modal鍵盤：Enter/Esc關閉、Space/Tab不穿透後方 */
  /* 桌機點任意處關閉資訊框（原為 touchOnly，桌機點不掉） */
  buildTouch();
  if(window.PortraitText)PortraitText.overlay({kind:'text',title:'賭局資訊',
    text:D.games[g]+'\n'+rows.join('\n')}); /* 豎版大文字框對應顯示（追加） */
}
function enterGamble(g,mode){
  if(mode==='leisure'&&!Number.isFinite(leisure.cash))leisure.cash=0;
  const minBet={0:100,1:50,2:100,3:100,4:100,5:100,6:50,7:500,8:100,9:100,
    10:100,11:1000,12:5000,13:200,15:1000,16:30000}[g];
  /* game19 A：休閒最小注表補齊各局預設（改前缺1/3/4/5/6/10/13，
     麻將誤以500檢查、休閒底30000進局才被擋）；14挑一張無現金不列 */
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
  if(g===7)return startLuosong(mode);
  if(g===16)return startMahjong(mode);
  if(g===1||g===6||g===10||g===14)return startNewGame(g,mode,{}); /* game16 A：補齊分派，改前只顯示HELP */
  if(g===3||g===4||g===5)return startDice2p(g,mode,{});
  /* 其餘賭局未實作（U04）：先呈現原版說明圖，不自創假頁面 */
  showHelp(g,mode==='leisure'?showLeisure:()=>rpg.place>=0?showPlace(rpg.place):showTown());
}
const HELP_PAGES={0:3,1:5,2:3,3:2,4:3,5:1,6:3,7:6,8:5,9:8,10:5,11:6,12:3,13:2,14:1,15:4,16:9}; /* game17：HELP16原版9頁（extracted_original BMP4 HELP16-1..9），改前只收4頁 */
function showHelp(g,back){
  /* E：開窗 (80,60,480,320) 0x445b3c；handler 0x44d490 按鈕相對
     prev(445,215) close(445,245) next(445,275) 各25x25；
     helpbtn.bmp prev src y=0/next src y=50（hover+25 推定）、close=goball；
     PageUp 上一頁、PageDown 下一頁。 */
  clearScreen('help');rect(0,0,640,480,'#000');
  let page=1;
  /* game17 使用者指示：HELP圖片字太模糊改真實文字。一樣做法：原框
     背景/圖示保留（helpframe原框＋helpdiag原圖裁切），文字逐字轉錄
     原HELP（data/help_text.js）正黑體原位置大小顏色，不添加原版沒有
     的文字。69頁（17局，HELP16共9頁）。 */
  img('helpframe',80,60,480,320);
  const HELP_COL={g:'#e6d488',r:'#ff2a2a',y:'#ffe600',w:'#ffffff',
    o:'#ff9a1f',b:'#4db2ff',p:'#ff7ab0'};
  let layer=null,prevHot=null,nextHot=null;
  const render=()=>{
    if(layer)layer.remove();
    layer=el('div',80,60,480,320);layer.className='el help-layer';
    const key='HELP'+String(g).padStart(2,'0')+'-'+page;
    const d=(window.HELP_TEXT||{})[key];
    if(d){
      (d.diag||[]).forEach((b,i)=>{
        const di=el('img',b[0],b[1],b[2],b[3],layer);
        di.src=A('helpdiag-'+key.toLowerCase()+'-'+i);di.alt='';di.draggable=false;});
      (d.lines||[]).forEach(L=>{
        const e=el('div',L.x,L.y,null,null,layer);
        e.className='txt real-txt help-line';e.style.fontSize=(L.s||14)+'px';
        (L.seg||[]).forEach(sg=>{
          const sp=document.createElement('span');sp.textContent=sg[0];
          sp.style.color=HELP_COL[sg[1]]||HELP_COL.g;e.appendChild(sp);});
        /* game17：行寬超出原框內緣(443)自動縮字塞入，不溢出壓框/按鈕 */
        requestAnimationFrame(()=>{const avail=443-L.x;
          if(e.scrollWidth>avail)e.style.fontSize=
            Math.max(10,Math.floor((L.s||14)*avail/e.scrollWidth))+'px';});});
      /* game18 D：HELP為畫面層用show（改前overlay每翻一頁疊一層，
         關框回復舊頁文字）；純圖示頁（HELP01-5無文字行）不顯示
         空白大文字框，畫面讓給說明圖 */
      if(window.PortraitText)PortraitText.show((d.lines||[]).length?
        {kind:'text',title:'玩法說明',text:(d.lines||[]).map(L=>
          (L.seg||[]).map(sg=>sg[0]).join('')).join('\n')}:null);
    }
    /* game18 D：首頁上一頁/末頁下一頁大按鈕停用，不再按了沒反應
       誤認卡住（原畫面圖示不變） */
    if(prevHot){prevHot.dataset.disabled=page<=1?'1':'';
      nextHot.dataset.disabled=page>=HELP_PAGES[g]?'1':'';
      buildTouch();}
  };
  /* game19 D：render只在熱區建立後執行一次——改前先render再render，
     help layer/diag圖/PortraitText overlay建立兩次首頁閃爍 */
  const prev=sprite('helpbtn',525,275,25,25,0,100);
  img('goball',525,305,25,25);
  const next=sprite('helpbtn',525,335,25,25,50,100);
  prevHot=hot(508,272,48,30,'上一頁',()=>{if(page>1){page--;render();}}, /* game16 D：15->29x18px(390) */
    {tip:'上一頁',hover:on=>prev.style.backgroundPosition='0 '+(on?-25:0)+'px',
     touchRole:'back',touchOrder:0});
  hot(508,302,48,30,'關閉',back,{touchRole:'secondary',tip:'關閉'});
  nextHot=hot(508,332,48,30,'下一頁',()=>{if(page<HELP_PAGES[g]){page++;render();}},
    {tip:'下一頁',hover:on=>next.style.backgroundPosition='0 '+(on?-75:-50)+'px',
     touchRole:'primary'});
  hot(80,60,240,320,'上一頁',()=>{if(page>1){page--;render();}},
    {noTouch:true,tip:'上一頁',tipDelay:0}); /* 點說明圖左半上一頁（呈現適配，大按鈕不重複） */
  hot(320,60,180,320,'下一頁' /* game19 D：寬180止於500——改前寬200涵蓋x508-520，
     點關閉/上下頁圖示熱區(x508起)左緣12px變下一頁 */,()=>{if(page<HELP_PAGES[g]){page++;render();}},
    {noTouch:true,tip:'下一頁',tipDelay:0}); /* 點說明圖右半下一頁 */
  document.onkeydown=e=>{
    if(e.key==='PageUp'||e.key==='ArrowLeft'){if(page>1){page--;render();}}
    else if(e.key==='PageDown'||e.key==='ArrowRight'){if(page<HELP_PAGES[g]){page++;render();}}
    else if(e.key==='Escape')back(); /* Esc 為追加適配 */
  };
  render(); /* 同步首頁上一頁停用狀態＋大按鈕 */
}
function showBank(){ /* rocbank＋rocbankb（B19/D16）；存款/提款對應存讀檔為推定 */
  showLeisureBase();
  img('rocbank',139,118,362,244);
  goldTxt(139,186,'賭徒共和國銀行',{size:27,w:362,align:'center',ls:6});
  const labels=['存檔','讀檔','返回'];
  const visLabels=['存款','提款','離開']; /* 原 rocbankb 圖字 */
  labels.forEach((lb,i)=>{
    const s=ovalBtn(139+49+i*87,118+118,86,47,visLabels[i],21);
    hot(139+49+i*87,118+118,86,47,lb,()=>{
      if(i===2)return showLeisure(true); /* game19 D：離開銀行不重抽音樂 */
      /* game18 C2：原版僅存款查姓名非空（0x452ff0 strlen==0→1043），
         提款不查（0x452fc4 直接讀檔）；改前兩者皆查 byteLen<=2，
         單字姓名存不了、無姓名也提不了款 */
      if(i===0&&!leisure.name)return msgBox(STR(1043));
      rocSaveLoad(i===0);
    },{hover:on=>s.classList.toggle('hover-on',on),
       touchLabel:visLabels[i]}); /* game16 D：大按鈕與畫面鈕面同字(存款/提款/離開) */
  });
  document.onkeydown=e=>{if(e.key==='Escape'&&screenName==='bank'&&!canvas.querySelector('.dlg'))showLeisure(true);};
  buildTouch();
}
function showLeisureBase(){ /* 銀行面板疊在大廳上 */
  clearScreen('bank');img('house24',0,0,640,400);
  img('roc',0,400,640,80);
  ['撿紅點','黑傑克','羅宋','梭哈','麻將','接龍','大老二','輪盤','押寶']
    .forEach((n,i)=>goldTxt(3+i*50,453,n,{size:13,w:43,align:'center'}));
  goldTxt(583,453,'銀行',{size:13,w:43,align:'center'}); /* 同大廳底欄既有文字，銀行頁不缺字 */
  txt(457,419,leisure.name,{size:15,w:115,color:COL_NAME,fit:true});
  txt(457,447,fmt(leisure.cash),{size:15,w:115,color:COL_NAME,fit:true});
}
function rocSlots(){ /* gbroc.sav 10 槽讀回防護：損壞槽位剔除、不崩潰 */
  let raw=[];try{raw=JSON.parse(localStorage.getItem('log2000_gbroc')||'[]');}
  catch(e){raw=[];}
  if(!Array.isArray(raw))return[];
  /* 10槽固定位置：損壞槽保留空位(null)，後槽不前移錯位覆寫 */
  return raw.slice(0,10).map(s=>(s&&typeof s==='object'&&
    typeof s.name==='string'&&byteLen(s.name)>2&&byteLen(s.name)<=18&&Number.isFinite(s.cash))
    ?{name:[...s.name].slice(0,9).join(''),
      cash:Math.min(2000000000,Math.max(0,Math.trunc(s.cash)))}:null); /* 現金上限20億 0x4415f0 */
}
function rocSaveLoad(isSave){ /* gbroc.sav 10 槽，localStorage 適配（明標） */
  const slots=rocSlots();
  /* game19 D：新紀錄依槽位index插入——改前先列全部既有槽再append，
     槽位[A,null,B]顯示A,B,新紀錄與槽序不一致（原版0x431f30以
     min(count+1,10)依序建清單） */
  const hole=slots.findIndex(x=>!x);
  const newIdx=isSave?(hole>=0?hole:(slots.length<10?slots.length:-1)):-1;
  const entries=[];
  for(let i=0;i<10;i++){
    if(slots[i])entries.push({i,label:slots[i].name+' '+fmt(slots[i].cash)});
    else if(i===newIdx)entries.push({i,label:'>> 新紀錄 <<'});}
  /* game19 D：無紀錄提款不開空清單（原版0x431eb0紀錄數<=0直接
     return），停留銀行、不播menu音效、不自創訊息文字 */
  if(!isSave&&!entries.length)return;
  listBox('',entries.map(e=>e.label),180,110,280,k=>{
    const i=entries[k].i;
    if(isSave){slots[i]={name:[...leisure.name].slice(0,9).join(''),
      cash:Math.min(2000000000,Math.max(0,Math.trunc(leisure.cash)||0))};
      if(!storeSet('log2000_gbroc',slots.slice(0,10)))
        return msgBox(STR(2026).replace('%s','gbroc.sav'),showBank);
      /* game19 D：存款成功停留銀行（原版存款0x452ff0呼叫0x431f30後
         return），改前存讀成功皆回大廳須再進銀行 */
      return showBank();}
    if(!slots[i])return showBank();
    leisure.name=slots[i].name;leisure.cash=slots[i].cash;
    storeSet('log2000_rocname',leisure.name);
    showLeisure(true); /* 提款成功才關銀行回大廳（0x452fc4）；不重抽音樂 */
  },()=>{}); /* game19 D：取消清單底層銀行畫面未清除，不重繪/不重抽音樂 */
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
  /* game14 D：姓名面板標題真實文字（nameset/roclog 原圖片字） */
  goldTxt(160,o.panelY+42,o.panel==='roclog'?'請登錄您的戶名':'請輸入您的姓名',
    {size:27,w:320,align:'center',ls:5});
  let name=[...(o.initial||'')].slice(0,9).join(''),slots=[0,0,0,0],glyphs=['','','',''],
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
      hint:o.maxBytes?'點文字框用手機鍵盤輸入，登錄取前4字':'點文字框用手機鍵盤輸入',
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
    if([...name].length>=9)return; /* 已滿9字：保留組字/候選，不假裝已選入 */
    name+=ch; /* handler 上限；RPG 送出再截 4 字（A06） */
    clearComp();
  }
  /* 候選字文字本身可點選字（改前只能按數字鍵1-7）；熱區隨render重建，
     noTouch不進豎版大按鈕列（豎版用大文字框鍵盤輸入） */
  let candHots=[];
  const renderCands=()=>{
    candHots.forEach(b=>b.remove());candHots=[];
    if(!cands)return;
    const page=cands.slice(candPage*7,candPage*7+7);
    [...page].forEach((c,i)=>{
      const b=hot(246+i*27,372,27,24,'候選'+(i+1)+c,()=>pick(i),
        {noTouch:true,hover:on=>candTxt.style.color=on?'#fff':COL_NAME});
      candHots.push(b);});
  };
  const _render0=render;
  render=function(){_render0();renderCands();};
  const okBtn=ovalBtn(217,o.btnY,86,51,'登錄',22);
  const lvBtn=ovalBtn(338,o.btnY,86,51,'離開',22);
  hot(217,o.btnY,86,51,'登錄',()=>submit(),
    {hover:on=>okBtn.classList.toggle('hover-on',on)});
  hot(338,o.btnY,86,51,'離開',()=>o.onCancel(),
    {hover:on=>lvBtn.classList.toggle('hover-on',on)});
  const kbInput=()=>{ /* 手機追加適配；C姓名欄熱區在下方涵蓋D點姓名欄叫鍵盤，不重複疊熱區 */
    if(window.PortraitText&&PortraitText.focusInput())return; /* 聚焦豎版大文字框 */
    const v=prompt('請輸入姓名',name);if(v!=null){name=[...v].slice(0,9).join('');render();}
  };
  hot(0,430,120,44,'鍵盤輸入',kbInput,{touchOnly:true});
  hot(220,o.panelY+104,205,28,'姓名欄',kbInput,
    {noTouch:true,tip:'點姓名欄輸入',tipDelay:0}); /* 點姓名文字欄本身也可輸入 */
  let submitted=false,invalidShown=false;
  function submit(){
    if(submitted||invalidShown)return; /* 畫布鈕+豎版鈕雙觸發不疊兩層訊息框 */
    if(byteLen(name)<=2){invalidShown=true;
      return msgBox('請輸入您的姓名',()=>{invalidShown=false;});} /* 面板既有標題字，非新創文字 */
    let out='';const lim=o.maxBytes||18;
    for(const ch of name){if(byteLen(out+ch)>lim||[...out].length>=9)break;out+=ch;}
    submitted=true;o.onOk(out);
  }
  document.onkeydown=e=>{
    if(e.target&&e.target.id==='ptInput')return;
    if(e.target&&e.target.closest&&e.target.closest('button')&&
       (e.key==='Enter'||e.key===' '))return; /* 焦點在登錄/離開鈕時交給該鈕，不與全域Enter雙送 */
    if(canvas.querySelector('.dlg'))return; /* 豎版大文字框輸入中（追加） */
    const SHIFT={'!':'1','@':'2','#':'3','$':'4','%':'5','^':'6','&':'7','*':'8','(':'9',')':'0','_':'-',':':';','<':',','>':'.','?':'/'};
    const k=SHIFT[e.key]||e.key.toLowerCase();
    if(e.key==='Insert'){e.preventDefault();english=!english;clearComp();return;}
    if(e.key==='Enter'){e.preventDefault();return submit();}
    if(e.key==='Escape'){e.preventDefault();if(glyphs.join(''))clearComp();else o.onCancel();return;}
    if(e.key==='Backspace'){
      e.preventDefault();
      for(let i=3;i>=0;i--)if(slots[i]||glyphs[i]){slots[i]=0;glyphs[i]='';cands='';render();return;}
      name=[...name].slice(0,-1).join('');render();return;
    }
    if(cands&&/^[1-7]$/.test(k)){pick(+k-1);return;}
    if(e.key==='PageDown'||(e.key===' '&&cands)){
      e.preventDefault();
      candPage=(candPage+1)%Math.max(1,Math.ceil(cands.length/7));render();return;
    }
    if(e.key==='PageUp'&&cands){e.preventDefault();
      candPage=(candPage-1+Math.ceil(cands.length/7))%Math.ceil(cands.length/7);
      render();return;
    }
    if(english){if(e.key===' '){e.preventDefault();return;}if(/^[a-z0-9]$/i.test(e.key)&&[...name].length<9){name+=e.key;render();}return;}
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
function showRpgMenu(keepMusic){ /* game19 D：keepMusic=姓名輸入取消返回，
     不重抽RPG音樂pending */
  clearScreen('rpgmenu');rect(0,0,640,480,'#000');
  if(!keepMusic)sceneMusic(1); /* 入口先切 RPG 音樂（A01） */
  img('rpgmenu',160,122,322,243);
  goldTxt(160,152,'賭神之旅',{size:31,w:322,align:'center',ls:16});
  const b1=ovalBtn(258,212,124,45,'開始新遊戲',20);
  const b2=ovalBtn(258,268,124,45,'讀取進度',20);
  hot(258,212,124,45,'開始新遊戲',newGame,
    {touchRole:'normal',hover:on=>b1.classList.toggle('hover-on',on)});
  hot(258,268,124,45,'讀取進度',()=>rpgLoadList(showRpgMenu),
    {touchRole:'normal',hover:on=>b2.classList.toggle('hover-on',on)});
  document.onkeydown=e=>{if(e.key==='Escape')showMenu();
    else if(e.key==='Enter')newGame();}; /* Esc/Enter 追加適配 */
  hot(0,430,120,44,'回主選單',showMenu,{touchOnly:true});
  buildTouch();
}
function newGame(){
  showNameInput({panel:'nameset',panelY:122,btnY:261,
    initial:savedName('log2000_rpgname'),maxBytes:8, /* RpgName */
    onOk:n=>{rpg.name=n;storeSet('log2000_rpgname',n);showBirth();},
    onCancel:()=>showRpgMenu(true)}); /* game19 D */
}
function showBirth(){
  clearScreen('birth');rect(0,0,640,480,'#000');
  img('attrset',138,90,363,293);
  /* game14 D：生辰標題/年月日時真實文字（原 attrset 圖片字） */
  goldTxt(138,128,'請輸入您的生辰八字',{size:25,w:363,align:'center',ls:4});
  ['年','月','日','時'].forEach((n,i)=>goldTxt(242+i*55,194,n,{size:22}));
  let saved=null;try{saved=JSON.parse(localStorage.getItem('log2000_birth')||'null');}
  catch(e){saved=null;}
  /* gbplay Birth* 讀回防護：損壞/越界值回預設，不畫出 NaN、不崩潰 */
  const birthOk=Array.isArray(saved)&&saved.length===4&&
    saved.every(n=>Number.isInteger(n))&&
    saved[0]>=0&&saved[0]<=99&&saved[1]>=1&&saved[1]<=12&&
    saved[2]>=1&&saved[2]<=31&&saved[3]>=0&&saved[3]<=24;
  const v=birthOk?saved.slice():[now.getFullYear()-1931,now.getMonth()+1,now.getDate(),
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
    hot(arrowX[i][dir]-2,230,32,46,['年','月','日','時'][i]+(dir?'加':'減'),()=>{ /* game16 D：箭頭觸控23->28px高(390) */
      v[i]+=dir?1:-1;const[lo,hi]=ranges[i];
      if(v[i]>hi)v[i]=lo;if(v[i]<lo)v[i]=hi;render();
    },{touchLabel:['年','月','日','時'][i]+(dir?'＋':'－'),touchOrder:i*2+dir,
      hover:on=>sp.style.backgroundPosition='0 '+(-(dir*74+(on?37:0)))+'px'});
  }
  for(let i=0;i<4;i++){ /* 年月日時標籤+數字文字本身可點：左鍵+1、右鍵/長按-1（大按鈕不重複） */
    const step=d=>{v[i]+=d;const[lo,hi]=ranges[i];
      if(v[i]>hi)v[i]=lo;if(v[i]<lo)v[i]=hi;render();};
    hot(200+i*61,188,56,36,['年','月','日','時'][i]+'加',()=>step(1),
      {noTouch:true,onRight:()=>step(-1),
       tip:['年','月','日','時'][i]+'：點+1、右鍵-1',tipDelay:0});
  }
  document.onkeydown=e=>{if(e.key==='Escape'&&screenName==='birth')showRpgMenu(true);}; /* Esc放棄回賭神之旅選單，不重抽音樂 */
  const ok=ovalBtn(216,278,86,48,'確定',22);
  const no=ovalBtn(337,278,86,48,'放棄',22);
  hot(216,278,86,48,'確定',()=>{
    const[y,m,d]=v;
    const feb=(y%4===0)?29:28; /* 0x402f20：民國年%4判2月天數（A28） */
    const maxD=m===2?feb:([4,6,9,11].includes(m)?30:31);
    if(d>maxD)return msgBox('錯誤日期，請重新輸入！'); /* A28 */
    storeSet('log2000_birth',v); /* 儲存失敗不中斷開局 */
    rpg.birth=v.slice();showQuiz();
  },{hover:on=>ok.classList.toggle('hover-on',on)});
  hot(337,278,86,48,'放棄',()=>showRpgMenu(true),
    {hover:on=>no.classList.toggle('hover-on',on)});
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
/* game14 D：問答十題原文（逐圖辨識 rpgask00-09，原圖用「那」照錄；
   第3題首選原圖字形為「蔭豉蚵」）改真實文字渲染，背景/花邊/綠三角鈕保留 */
const QUIZ_TEXT=[
 ['請問你最喜歡那一種運動？',['射箭','游泳','賽車','籃球','棒球']],
 ['請問你最喜歡那一種動物？',['狗','浣熊','馬','猴子','貓']],
 ['請問你最喜歡那一種食物？',['蔭豉蚵','醋溜鯉魚','蜜汁火腿','子薑牛肉片','燒酒雞']],
 ['五隻手指之中，你較喜歡那一指？',['姆指','食指','中指','無名指','小指']],
 ['如果看見你的朋友犯了錯，你會怎麼做？',['先不說，日後有機會再指正他','讓他自己去發現錯誤','替他想辦法解決','直接了當地告訴他','透過第三者指出他的錯誤']],
 ['你最喜歡和下列那一種人打交道？',['喜歡思考的人','有特殊專長的人','遇事不隱瞞的人','敦厚老實的人','待人和藹的人']],
 ['經營企業，你覺得何者最重要？',['口才','健康','品德','腦筋','運氣']],
 ['口袋裡剩下100元，你會？',['買東西吃','賭一把','買書','存起來','捐出去']],
 ['你最喜歡那一種珠寶？',['黃玉','水晶','紅寶石','翡翠','鑽石']],
 ['如果你有幢別墅，你希望位於在那裡？',['加拿大多倫多','澳洲墨爾本','美國加州','日本名古屋','義大利米蘭']]];
function showQuiz(){
  const answers=[];let q=0,lastIdx=-1,lastT=0,lastX=0,lastY=0;
  const renderQ=()=>{
    clearScreen('quiz');rect(0,0,640,480,'#000');
    img('rpgask'+String(q).padStart(2,'0'),115,93,409,293);
    goldTxt(161,130,QUIZ_TEXT[q][0],{size:19,ls:1});
    const optTxts=QUIZ_TEXT[q][1].map((o,i)=>goldTxt(237,168+i*40,o,{size:20}));
    let answered=false;
    /* 整合裁決：C整行熱區+hover三角/文字同步為主，疊D同選項450ms
       防雙送（雙擊/畫布+大按鈕同選項第二下忽略）；不同選項快速
       連答不受阻（故不採C的180ms全域防連點）。answered擋同題雙送 */
    const pickOpt=(i,e)=>{
      if(answered)return;
      /* 同選項450ms防雙送；另擋同位置連點（換題後按鈕列版面位移，
         同一落點可能變成不同選項，雙擊仍只進一題）。不同位置的
         快速連答與鍵盤作答（無座標）不受阻 */
      const samePos=e&&e.clientX&&lastX&&Math.abs(e.clientX-lastX)<48&&
        Math.abs(e.clientY-lastY)<48;
      if((i===lastIdx||samePos)&&Date.now()-lastT<450)return;
      answered=true;lastIdx=i;lastT=Date.now();
      if(e&&e.clientX){lastX=e.clientX;lastY=e.clientY;}
      answers.push(i);q++;
      if(q<10)renderQ();else finishCreate(answers);};
    for(let i=0;i<5;i++){
      const sp=sprite('as_butt',170,160+i*40,53,36,0,72);
      /* 使用者指示「改點文字也可以」：熱區涵蓋綠三角+整行選項文字
         （文字x237起逐字計寬+尾距，夾面板右緣524；長選項全涵蓋），
         hover三角變色與文字金→白同步、游標pointer */
      const textW=[...QUIZ_TEXT[q][1][i]].length*21+12;
      const hw=Math.min(524-170,237-170+textW);
      hot(170,160+i*40,hw,36,'選項'+(i+1),e=>pickOpt(i,e),
      {hover:on=>{sp.style.backgroundPosition='0 '+(on?-36:0)+'px';
          optTxts[i].style.color=on?'#ffffff':COL_GOLD;},
         touchLabel:QUIZ_TEXT[q][1][i],touchOrder:i});
    }
    document.onkeydown=e=>{ /* 數字鍵1-5作答（呈現適配，與點文字同防連點/answered旗標） */
      if(/^[1-5]$/.test(e.key)&&!e.repeat)pickOpt(+e.key-1);}; /* game17 F：長按數字鍵不連答多題 */
    buildTouch();
    if(window.PortraitText)PortraitText.show({kind:'text',
      title:'問答・第'+(q+1)+'題（共10題）',
      text:QUIZ_TEXT[q][0],
      hint:'點下方選項作答',compact:true});
  };
  renderQ();
}
let openingInProgress=false; /* game19 A：開場對話進行中旗標，
   showTown守衛與startOpeningEvent重入共用；新局/完成時清除 */
function finishCreate(answers){
  openingInProgress=false; /* 新局清上一局殘留旗標，不擋本局開場 */
  if(!Array.isArray(rpg.birth))rpg.birth=[80,1,1,1]; /* 無生辰直入問答不崩潰（防護） */
  rpg.attrib=calcAttrib(rpg.birth,answers);
  rpg.cur=rpg.attrib.slice();rpg.cash=2000;rpg.category=0;rpg.talkDone=false;
  rpg.nextPerson=1; /* game18 A：新局事件鏈回到 person1（改前沿用上一局nextPerson，開局守衛失效） */
  rpg.place=-1;rpg.prevPlace=-1;rpg.flags={};rpg.items={};
  rpg.housesClosed=[];rpg.housesOwned=[];rpg.nextPerson=1;
  rpg.coupons=0;rpg.eventPart=null;evCtx=null;
  rpg.sceneVal=Math.floor(rpg.attrib.slice(0,5).reduce((a,b)=>a+b,0)/500);
  rpg.toniBag=null;rpg.toniCnt=null;rpg.toolBag=null;rpg.xtoolBag=null;
  rpg.trainBag=null;rpg.toniUse=0;rpg.noSee=0;rpg.certLevel=0;
  rpg.examLevel=0;rpg.examCount=0;rpg.licenseMask=0;rpg.prevCategory=0;rpg.stock=null;
  rpg.trainedMask=0;rpg.growth=null;rpg.housesClosedDays={};rpg._evPrev=null;rpg._evScene=null;
  couponUses=0;couponPreset=null;couponOffered=false;
  const _now=new Date(); /* 開局日期取當下，不用載入時快取的now（跨午夜開局不差一天） */
  rpg.date={y:_now.getFullYear(),m:_now.getMonth()+1,d:_now.getDate()};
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
    /* 長句在220px框內換行（改前nowrap右緣被切、句尾看不到），行高20不變 */
    t.textContent=s||'　';t.style.minHeight='20px';t.style.lineHeight='20px';
    t.style.fontSize='15px';t.style.whiteSpace='normal';t.style.wordBreak='break-all';
    t.style.color='#fff';inner.appendChild(t);});
  let y=420,done=false,speed=3; /* 0x42d3e0：2px/tick；tick速率未解，60px/s推定 */
  const totalH=()=>inner.scrollHeight||lines.length*20;
  const finishScroll=()=>{if(done)return;done=true;y=-totalH()+420;
    inner.style.top=y+'px';buildTouch();};
  /* game18 A 原版查證：0x404450 夜景 handler 點擊分派 0x404777——
     捲字完成旗標 [0x48000c] 未成立時回傳 0x7f94 停留夜景，
     成立才回傳 1 結束進城鎮事件；原版點畫面不快轉、不跳過。
     改前點一下快轉捲完、再點進對話，問答後連點即穿透夜景與
     對話直達城鎮（使用者截圖）。改回原版：捲完才可點繼續；
     豎版「快轉」大按鈕（追加適配）仍可加速捲字，忽略鈕保留。
     進夜景 600ms 內不接受點擊，擋問答最後一題的連點穿透。 */
  const nightT0=Date.now();
  let nightLeft=false; /* game19 A：離開夜景只發生一次，繼續/忽略/鍵盤
     任一觸發後其餘失效，連點/雙發不得重啟或跳過對話 */
  const leaveNight=()=>{
    if(nightLeft||Date.now()-nightT0<600)return false;
    nightLeft=true;startOpeningEvent();return true;};
  const contBtn=hot(0,0,640,480,'繼續',()=>{
    if(done)leaveNight();},
    {tip:'繼續',tipDelay:0});
  document.onkeydown=e=>{ /* 夜景鍵盤（呈現適配）：捲完前Enter/空白/
       Esc/數字皆不跳過；捲完後Enter/空白=繼續進對話。
       焦點在按鈕(忽略/繼續)時交給該鈕原生click，不preventDefault
       擋啟動（改前擋掉Enter/空白啟動忽略鈕），leaveNight去重 */
    if(e.target&&e.target.closest&&e.target.closest('button'))return;
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      if(!e.repeat&&done)leaveNight();}};
  every(50,()=>{
    if(done)return;
    y-=speed;inner.style.top=y+'px';
    if(y<=-totalH()+420)finishScroll();
  });
  hot(0,430,140,44,'快轉',()=>{speed=24;},{touchOnly:true}); /* 追加適配，非原版 */
  /* 使用者追加（原版無此鈕）：開場捲動文字左邊空白處「忽略」鈕；
     桌機/橫版左側可見、豎版左下大按鈕（back 區），不擋捲動文字
     （x410起）。game19 A 使用者真機回報選擇題後沒看到對話直達
     城鎮：根因即此鈕改前 talkDone=true;nextPerson=2;showTown()
     跳過說明/屬性/獨白/老史選擇（game18宣稱修好但此路徑未改）。
     忽略是追加功能，落點改為跳過捲字進對話流程
     startOpeningEvent，不得直達城鎮（追加落點變更明標）。 */
  const skip=hot(28,392,116,54,'忽略',()=>{leaveNight();},
    {touchRole:'back',touchOrder:-1});
  skip.classList.add('skip-btn');
  buildTouch();
  if(window.PortraitText)PortraitText.show({kind:'text',title:'開場',
    text:lines.filter(s=>s&&s.trim()).join('\n'),
    hint:'點「繼續」或「忽略」進對話'}); /* 豎版大文字框對應顯示（追加）；短句一屏完整不截斷 */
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
  /* game13 D：對話 modal 化——透明遮罩擋底層熱區、對話鈕加 dlg 使
     豎版/橫版大按鈕列只顯示對話操作（原疊在城鎮/場所上時底層
     場所按鈕仍可點、會跳出事件流程）；evBackground 無底層鈕時無變化 */
  const shield=el('div',0,0,640,480);shield.classList.add('dlg');
  shield.style.background='transparent';
  rect(120,165,w,h,'rgba(0,0,0,.6)').classList.add('dlg');
  let dlgDone=false; /* 下一句/選項只推進一次：畫布+豎版大按鈕/鍵盤連點不跳句 */
  /* game17 F 對話下一句間歇無反應根因：跨句 300ms 守衛把真實點擊
     直接吞掉（不排隊、不回饋），以約 250ms 節奏連點時每隔一句
     被吞、看起來間歇卡住；同一次點擊的 pointerup+click 雙發已由
     dlgDone 擋下，跨句只需擋合成雙發的極短窗。改 120ms：真人/
     探針連點穩定推進，雙發仍不跳句。 */
  const dlgGuard=()=>{const t=Date.now();
    if(t-(window._dlgLastAdvance||0)<120)return false;
    window._dlgLastAdvance=t;return true;};
  const onceNext=()=>{if(dlgDone||!dlgGuard())return;dlgDone=true;if(onNext)onNext();};
  const pid=(choice&&choice.rawPid)?who:(who===1?4:who===2?20:who);
  /* 開局舊編碼1老史/2玩家；EVENT/TALK who為人物id本身（20玩家/37老K），須rawPid */
  sprite('people'+(Math.floor(pid/16)+1),120,165,100,150,(pid%16)*150,2400);
  /* 0x447170：圖集people{pid/16+1}、格(pid%16)*150、100x150 */
  if(choice&&choice.options&&choice.options.length){ /* game17 F：空選項不卡死，落入下一句分支 */
    scrollText(220,170,w-110,36,str,{color:'#fff'});
    const sc=el('div',220,210,w-110,98);sc.className='dlg-scroll';
    sc.style.zIndex=2; /* game16 D：選項捲軸區在遮罩之上，拖曳可捲 */
    let bx=5,by=0,dragY=null,dragMoved=false,picked=false;
    sc.addEventListener('pointerdown',e=>{dragY=e.clientY;dragMoved=false;});
    sc.addEventListener('pointermove',e=>{
      if(dragY!=null&&Math.abs(e.clientY-dragY)>8)dragMoved=true;}); /* C：拖曳捲動不誤選 */
    choice.options.forEach((op,i)=>{
      const bw=Math.min(20+8*byteLen(op),w-120); /* game16 D：長選項不超出框被切 */
      if(bx+bw>w-115&&bx>5){bx=5;by+=32;} /* 選項多時換列，區內捲軸 */
      rect(bx,by,bw,24,'rgba(0,0,0,.55)',sc);
      const t=txt(bx,by+4,op,{size:15,w:bw,align:'center',color:COL_YEL,parent:sc,fit:true});
      /* B選項文字可點+C拖曳/dlgGuard跨句守衛+D picked只送一次/高28並存，不雙送 */
      const pick=()=>{if(picked||dlgDone||dragMoved||!dlgGuard())return;
        picked=true;dlgDone=true;choice.onPick(i);};
      t.style.pointerEvents='auto';t.style.cursor='pointer';
      t.addEventListener('click',e=>{e.stopPropagation();pick();});
      const ob=hot(bx,by,bw,28,op,pick,
        {parent:sc,touchRole:'normal',touchOrder:i,
         hover:on=>t.style.color=on?'#fff':COL_YEL});
      ob.classList.add('dlg'); /* game13 D：modal 大按鈕只顯示選項 */
      bx+=bw+15;
    });
  }else{
    const stx=scrollText(220,170,w-110,h-48,str,{color:'#fff'});
    let downY=null; /* game17 F：移除未使用的 advanced 死碼，推進統一走 onceNext */
    stx.style.zIndex=2; /* game16 D：文字捲軸區在全框熱區之上，拖曳可捲 */
    stx.addEventListener('pointerdown',e=>downY=e.clientY);
    stx.addEventListener('pointerup',e=>{
      if(downY!=null&&Math.abs(e.clientY-downY)<6)onceNext();downY=null;});
    const nb=hot(120,165,w,h,'下一句',onceNext,{noTouch:true}); /* C跨句300ms守衛+D單次推進並存 */
    nb.style.zIndex=1; /* D：全框熱區在文字捲軸區之下 */
    nb.classList.add('dlg');
    /* game15 D：原版對話框無「下一句 ▶」字樣（點框推進），自加
       標籤移除改游標停留提示；右下熱區座標恆定、豎版大按鈕保留 */
    const nb2=hot(120+w-88,165+h-36,80,28,'下一句',onceNext,
      {tip:'下一句'});
    nb2.style.zIndex=3;
    nb2.classList.add('dlg'); /* game13 D：modal */
  }
  document.onkeydown=e=>{ /* 對話鍵盤推進（呈現適配）：Enter/空白下一句、數字鍵選選項 */
    if(e.target&&e.target.id==='ptInput')return;
    if(choice&&choice.options&&choice.options.length){
      const i=+e.key-1;
      if(i>=0&&i<choice.options.length&&!e.repeat&&!dlgDone&&dlgGuard()){dlgDone=true;choice.onPick(i);} /* game19 A：長按數字鍵自動重複不誤選 */
    }else if((e.key==='Enter'||e.key===' ')&&!e.repeat){
      e.preventDefault();onceNext();}}; /* game17 F：長按Enter自動重複不連跳多句 */
  buildTouch();
  if(window.PortraitText)PortraitText.show({kind:'text',
    title:(choice&&choice.options)?'請選擇':'對話',text:str,
    hint:(choice&&choice.options)?'點下方按鈕選擇':'點「下一句」繼續'});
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
function startOpeningEvent(){ /* EVENT person1 全段（game18 A 查證修復）
   原版順序（g2k 0x402670 新遊戲）：姓名 handler 0x4528a0 →
   生辰 handler 0x4027a0（確定後 0x402fa0 屬性生成，內含十題
   問答 0x403a90）→ 夜景 handler 0x404450（捲字完成才可點，
   0x404777）→ 城鎮共同 handler 初始化事件檢查觸發 EVENT
   person1（cond_arg=-1、目前場景類別1/值0、next=2）：
   part0 說明「經過短暫的密集訓練之後…」→ part1 type28
   屬性畫面 (200,200) → part2 set_place[1,0,500] 城鎮 →
   part3 TALK00 第12段獨白 → part4 老史選擇「小兄弟，你是
   初來此地的嗎？是的/不是」→ 不是：part6 結束鏈 person2
   進城鎮自由操作；是的：TALK00 第1-11段導覽，段間
   set_place 切換場所背景（社區休閒中心 house00/夜市
   house01/廟會 house02/十方賭坊 house03/自助旅社 house04），
   第2段後 type5 大老二五局（fields[15,1,-1,1,5,…] mode1
   param5），結束鏈 person2。
   改前手寫簡化版漏 part1 屬性畫面、場所段全用 scene21
   城鎮圖代替 house 室內圖、老史頭像編碼與對話背景皆不符。
   改走既有 EVENT 引擎（js/rpg4.js evStep 全指令）逐 part
   執行，與原版資料一致；本函式只負責進場狀態與結束落點。 */
  if(openingInProgress&&evCtx)return; /* 對話進行中重入不重啟/不跳過 */
  openingInProgress=true;
  sceneMusic(8); /* RPG 事件音樂群組（A63） */
  rpg.category=0;rpg.place=-1;rpg.prevPlace=-1;evCtx=null;
  rpg.talkDone=false;rpg.nextPerson=1; /* 開場未完成狀態正規化：
     異常組合(talkDone=true/nextPerson異常)進來也先完整走對話 */
  townBase(0);
  const finishOpening=()=>{
    openingInProgress=false;rpg.talkDone=true;
    if(!Number.isFinite(rpg.nextPerson)||rpg.nextPerson<2)
      rpg.nextPerson=2; /* 事件已完整走完才鏈person2，非跳過 */
    if(rpg.place>=0)showPlace(rpg.place);else showTown();};
  let h=null;
  try{h=(typeof eventHeader==='function')&&eventHeader(1);}catch(e){h=null;}
  if(!h)return openingFallbackDialogue(finishOpening);
  try{runEvent(h,finishOpening);}
  catch(e){evCtx=null;openingFallbackDialogue(finishOpening);}
  /* game19 A：eventHeader缺失/runEvent異常等任何fallback都不得
     無對話城鎮（改前!h直接talkDone=true進城鎮），改走下方
     原文對話鏈：說明→屬性→獨白→老史選擇 */
}
function openingFallbackDialogue(finishOpening){
  /* EVENT資料缺失時的降級對話鏈（明標降級）：文字皆原版原文
     （part0說明/TALK00第12段/第1-11段/老史問句與選項），
     順序同person1 part0-4；是的導覽無場所切換與大老二五局，
     不是/導覽結束才finishOpening進城鎮。 */
  townBase(0);
  msgBox(substName('經過短暫的密集訓練之後，$0$學到了一些基本的賭技。'),()=>{
    townBase(0); /* 屬性畫面：同type28 (200,200) attrib圖+標籤+條 */
    if(A('attrib'))img('attrib',200,200,259,68);
    ATTR_NAMES.forEach((n,i)=>goldTxt(i<3?204:334,203+(i%3)*23,n,{size:15}));
    drawBars(rpg.attrib,rpg.cur,128,-206);
    const nb=hot(0,0,640,400,'繼續',()=>{
      playTalk(12,0,()=>{
        townBase(0);
        dialogBox(1,'小兄弟，你是初來此地的嗎？',null,
          {options:['是的','不是'],onPick:i=>{
            rpg.flags[0]=i;
            if(i===1)return finishOpening();
            let seg=1;const tour=()=>{
              if(seg>11)return finishOpening();
              playTalk(seg++,0,tour);};
            tour();}});
      });});
    nb.classList.add('dlg');buildTouch();
  });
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
  /* game19 A 守衛強化：talkDone/nextPerson任何異常組合皆先走
     開場對話，不得落入無對話城鎮。改前只擋(!talkDone&&next=1)，
     (false,2)/(false,999)/(true,1)/(false,undefined)/(true,NaN)
     等全直達城鎮（逐組合實測）。合法完成態僅talkDone=true且
     nextPerson>=2有限數。對話進行中(evCtx或.dlg在畫面上)被呼叫
     時不重繪城鎮蓋掉對話；旗標殘留但無對話畫面則重啟開場。 */
  const openingNeeded=!rpg.talkDone||
    !Number.isFinite(rpg.nextPerson)||rpg.nextPerson<2;
  if(openingNeeded){
    if(evCtx)return;
    if(openingInProgress&&canvas.querySelector('.dlg'))return;
    return startOpeningEvent();
  }
  openingInProgress=false; /* 合法城鎮清殘留旗標 */
  clearScreen('town');
  img(townSceneName(rpg.category),0,0,640,400); /* 原圖640x400（A44） */
  drawRpgHud();sceneMusic(1);
  let lastHoverSfx=0;
  (R3.placeGroups[rpg.category]||[]).forEach(id=>{
    const p=placeById(id);if(!p||!p.w)return;
    const b=hot(p.x,p.y,p.w,p.h,p.name,()=>enterPlace(id),
      {tip:p.name,tipDelay:0,hover:on=>{
        /* 整合裁決：城鎮採C立即提示+按鈕本身描邊（單層，不疊B的
           hl描邊層）；B城鎮守衛/轉區續查保留。hover音效節流 */
        b.style.boxShadow=on?'inset 0 0 0 3px rgba(255,216,61,.9)':'';
        b.style.background=on?'rgba(255,216,61,.12)':'transparent';
        if(on&&Date.now()-lastHoverSfx>180){lastHoverSfx=Date.now();sfx('menu');}}});
    /* game15 D：場所招牌原圖保留，場所名改游標停留提示 */
  });
  const turn=dir=>{rpg.prevCategory=rpg.category;rpg._evPrev={cat:1,val:rpg.category};
    rpg.category=(rpg.category+dir)%4;
    /* game16 B：arg=-1 事件結束後仍須檢查 arg=1（改前事件結束直接
       回城鎮，arg=1 主鏈事件被吞）。 */
    if(tryEventChain(-1,()=>{showTown();tryEventChain(1);}))return;
    showTown();
    if(tryEventChain(1))return; /* 0x428727 arg=1（重繪後） */
  };
  const edgeHover=b=>on=>{b.style.background=on?'rgba(255,216,61,.18)':'transparent';};
  const lb=hot(0,0,50,200,'左',()=>turn(3),
    {touchLabel:'上一區場所',touchOrder:50,tip:'上一區場所',tipDelay:0,
     hover:on=>edgeHover(lb)(on)}); /* 左右隱形轉區停留即提示+微亮 */
  const rb=hot(590,0,50,200,'右',()=>turn(1),
    {touchLabel:'下一區場所',touchOrder:51,tip:'下一區場所',tipDelay:0,
     hover:on=>edgeHover(rb)(on)});
  hot(6,405,70,70,'系統',showSysMenu,
    {touchOrder:60,touchLabel:'系統選單',tip:'系統選單',tipDelay:0}); /* 0x445c02 w=70 */
  hot(72,406,260,70,'屬性',()=>{
    msgBox(ATTR_NAMES.map((n,i)=>n+' '+rpg.cur[i]+'/'+rpg.attrib[i]).join('　'),showTown);
  },{touchOrder:61,touchLabel:'查看屬性',tip:'查看屬性',tipDelay:0});
  document.onkeydown=e=>{ /* 城鎮鍵盤轉區（呈現適配） */
    if(screenName!=='town'||canvas.querySelector('.dlg'))return;
    if(e.key==='ArrowLeft')turn(3);else if(e.key==='ArrowRight')turn(1);};
  buildTouch();
}
function enterPlace(id){
  const p=placeById(id);if(!p)return;
  if((rpg.housesClosed||[]).includes(id)){
    /* 0x42a910：擁有場所進場領收入 fee*(關閉天數-1)，天數重置1；
       天數=1 顯示「對不起，您今天已經收過錢了！」否則「謝謝光臨！」 */
    if((rpg.housesOwned||[]).includes(id)){
      const days=(rpg.housesClosedDays&&rpg.housesClosedDays[id])||1;
      if(days<=1)return msgBox('對不起，您今天已經收過錢了！',showTown);
      const income=((window.RPG4&&RPG4.places.find(x=>x.id===id)||{}).fee||p.fee||0)*(days-1); /* fee在rpg4場所表 */
      rpg.cash=Math.min(2000000000,rpg.cash+income);
      rpg.housesClosedDays[id]=1;
      return msgBox('謝謝光臨！',showTown); /* 原版字串0x479694，不加收入說明文字 */
    }
    return msgBox(STR(1067),showTown);
  }
  const chk=canEnterPlace(p);
  if(!chk.ok)return msgBox(chk.msg,showTown); /* 原字串1010/1014 */
  sfx('enter');rpg.prevPlace=rpg.place;rpg.prevCategory=rpg.category;
  rpg._evPrev={cat:1,val:rpg.category};rpg.place=id;
  /* 原版 0x445baf：進場所先 arg=-1 檢查，後 arg=1 */
  if(tryEventChain(-1,()=>{showPlace(id);tryEventChain(1);}))return;
  showPlace(id);tryEventChain(1);
}
function leavePlace(){ /* 離開場所回城鎮後檢查事件鏈（cond_arg=1，觸發點推定明標） */
  sfx('exit');window._rpgExit=null;
  rpg._evPrev={cat:2,val:rpg.place};
  rpg.prevPlace=rpg.place;rpg.place=-1;
  if(tryEventChain(-1,()=>{if(!tryEventChain(1))showTown();}))return;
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
         tip:'右鍵／長按看賭局資訊',
         touchRightLabel:D.games[g]+'・資訊'});
    });
    /* game15 D：「右鍵／長按看賭局資訊」自加說明字移除，改停留提示 */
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
  if(g===3||g===4||g===5) /* game13 A區：喜巴拉/五條龍/大滿貫場所分派 */
    return startDice2p(g,'rpg',{minBet:mn,maxBet:mx,place:p.id,
      back:()=>showPlace(p.id)});
  if(g===15)return startBig2('rpg-place',1,()=>showPlace(p.id),mn||undefined);
  if(g===9)return startBj('rpg',{minBet:mn,maxBet:mx,back:()=>showPlace(p.id)});
  if(g===8)return startRoulette('rpg',{minBet:mn,maxBet:mx,back:()=>showPlace(p.id)});
  if(g===2)return startYabao('rpg',{minBet:mn,maxBet:mx,back:()=>showPlace(p.id)});
  if(g===12)return startSoli('rpg',{base:mn,back:()=>showPlace(p.id)});
  if(g===1||g===6||g===7||g===10||g===14||g===16) /* game16 A：補14挑一張(場所5隱藏局)/16麻將，改前點了只開HELP */
    return startNewGame(g,'rpg',{minBet:mn,maxBet:mx,place:p.id,
      back:()=>showPlace(p.id)});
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
  },()=>{}); /* game19 D：取消系統清單底層場所/城鎮未清除，不重繪/不重抽音樂 */
}
/* 存檔：gbrpg.sav 10槽×1466B（0x431990 alloc 0x3944），標籤 %s%d/%d/%d
   姓名+賭國年/月/日（0x431aec）；localStorage適配明標，欄位完整保存 */
function rpgSlots(){ /* gbrpg.sav 10 槽讀回防護：結構損壞的槽位剔除 */
  let raw=[];try{raw=JSON.parse(localStorage.getItem('log2000_gbrpg')||'[]');}
  catch(e){raw=[];}
  if(!Array.isArray(raw))return[];
  const numArr=(a,n)=>Array.isArray(a)&&a.length>=n&&
    a.slice(0,n).every(v=>Number.isFinite(v));
  /* 10槽固定位置：損壞槽保留空位(null)，後槽不前移錯位 */
  return raw.slice(0,10).map(s=>(s&&typeof s==='object'&&
    typeof s.name==='string'&&s.name&&Number.isFinite(s.cash)&&
    s.date&&Number.isFinite(s.date.y)&&Number.isFinite(s.date.m)&&
    Number.isFinite(s.date.d)&&numArr(s.attrib,6)&&numArr(s.cur,6))?s:null);
}
function slotLabel(s){const y=Math.min(2200,Math.max(1900,Math.trunc(s.date.y)||2000));
  const m=Math.min(12,Math.max(1,Math.trunc(s.date.m)||1));
  const dim=[31,(y%4===0?29:28),31,30,31,30,31,31,30,31,30,31][m-1];
  return [...s.name].slice(0,9).join('')+(y-1911)+'/'+m+'/'+
    Math.min(dim,Math.max(1,Math.trunc(s.date.d)||1));} /* 標籤日期依月天數夾值，不顯示2/31 */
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
  /* game17 F：損壞存檔數值夾回合法範圍，不帶負現金/NaN進城鎮 */
  rpg.cash=Math.min(2000000000,Math.max(0,Math.trunc(rpg.cash)||0));
  rpg.attrib=rpg.attrib.map(v=>Math.max(0,Math.trunc(v)||0));
  rpg.cur=rpg.cur.map((v,i)=>Math.min(rpg.attrib[i],Math.max(0,Math.trunc(v)||0)));
  rpg.category=Math.min(3,Math.max(0,Math.trunc(rpg.category)||0));
}
function rpgSaveList(back){
  const slots=rpgSlots();const entries=[];
  /* game19 D：新紀錄依槽位index插入（原版0x431990 min(count+1,10)
     依序建清單），改前損壞槽[A,null,B]顯示A,B,新紀錄順序錯位 */
  const hole=slots.findIndex(x=>!x);
  const newIdx=hole>=0?hole:(slots.length<10?slots.length:-1);
  for(let i=0;i<10;i++){
    if(slots[i])entries.push({i,label:slotLabel(slots[i])});
    else if(i===newIdx)entries.push({i,label:'>> 新紀錄 <<'});}
  listBox('',entries.map(e=>e.label),205,110,230,k=>{const i=entries[k].i; /* 寬230：9字姓名+日期標籤不被截斷（改前160截尾） */
    slots[i]=snapshotRpg();
    if(!storeSet('log2000_gbrpg',slots.slice(0,10)))
      return msgBox(STR(2026).replace('%s','gbrpg.sav'),back);
    back();
  },()=>{}); /* game19 D：取消存檔清單底層未清除，不重繪/不重抽音樂 */
}
function rpgLoadList(back){
  const slots=rpgSlots();const entries=[];
  slots.forEach((s,i)=>{if(s)entries.push({i,label:slotLabel(s)});});
  /* game19 D：無紀錄讀檔不開空清單（原版0x431910紀錄數<=0直接
     return），停留原畫面、不播menu音效、不自創訊息文字 */
  if(!entries.length)return;
  listBox('',entries.map(e=>e.label),205,110,230,k=>{const i=entries[k].i;
    evCtx=null;window._evMatch=null;window._rpgExit=null;
    couponUses=0;couponPreset=null;couponOffered=false; /* 讀檔清事件/賭倍殘留狀態 */
    restoreRpg(slots[i]);
    /* game19 A：開局未完成/異常組合存檔即使place>=0也先走開場
       對話（改前直達場所無對話，繞過showTown守衛） */
    if(!rpg.talkDone||!Number.isFinite(rpg.nextPerson)||rpg.nextPerson<2)
      return startOpeningEvent();
    if(rpg.place>=0){
      const gi=R3.placeGroups.findIndex(g=>g.includes(rpg.place));
      if(gi>=0)rpg.category=gi;
      showPlace(rpg.place);
    }else showTown();
  },()=>{}); /* game19 D：取消讀檔清單底層未清除，不重繪/不重抽音樂 */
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
      if(g===3||g===4||g===5)
        return startDice2p(g,'rpg',{minBet:mn,maxBet:mx,back:next});
      if(g===15)return startBig2('rpg-event',5,()=>{rpg.flags[0]=0;next();},mn);
      if(g===9)return startBj('rpg',{minBet:mn,maxBet:mx,onDone:next});
      if(g===8)return startRoulette('rpg',{minBet:mn,maxBet:mx,back:next});
      if(g===2)return startYabao('rpg',{minBet:mn,maxBet:mx,back:next});
      if(g===12)return startSoli('rpg',{base:mn,back:next});
      if(g===13)return startDice13('rpg',{base:mn,maxBet:mx,back:next});
      if(g===0)return startRed0('rpg',{base:mn,maxBet:mx,back:next});
      if(g===11)return startShow11('rpg',{base:mn,maxBet:mx,back:next});
      if([1,6,7,10,14].includes(g))return startNewGame(g,'rpg',{minBet:mn,maxBet:mx,back:next});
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
    case 8:{const f=r.fields||[],id=f[1],n=f[2]||1; /* game17 F：fields缺失不崩潰 */
      rpg.items[id]=(rpg.items[id]||0)+n;
      return msgBox('獲得 '+(R3.items[id]||('道具'+id))+' x'+n,next);}
    case 9:{const f=r.fields||[],id=f[1],n=f[2]||1;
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
    case 16:{const v=r.amount!=null?r.amount:(r.value||0);
      rpg.cash=Math.min(2000000000,Math.max(0,rpg.cash+v)); /* game17 F：事件金錢夾0..20億 */
      return msgBox(v>=0?'得到 '+fmt(v)+' 元':'付出 '+fmt(-v)+' 元',next);}
    case 17:{const idx=(r.attrib_id||0)%6;
      const amt=r.mode===2?Math.round(rpg.attrib[idx]*r.amount/100):r.amount*10;
      if(r.target===1)rpg.attrib[idx]=Math.max(0,rpg.attrib[idx]+amt);
      else rpg.cur[idx]=Math.min(rpg.attrib[idx],Math.max(0,rpg.cur[idx]+amt)); /* game17 F：屬性不為負、現值不超上限 */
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
  const preset=couponTake(9,mode); /* 賭倍 preset：即時扣款設下注（0x447940） */
  if(preset>0){const amt=Math.min(preset,bj.maxBet,bjWallet.cash);
    if(amt<bj.minBet)couponPreset={game:9,amount:preset,ctx:mode==='series'?'series':'rpg'}; /* game16 A：賭倍額不足最小注時不吞卷，保留preset */
    if(amt>=bj.minBet){bjWallet.cash-=amt;
      bj.seats[2].bet=amt;bj.seats[2].hands[0].bet=amt;
      bj.msg='賭倍下注 '+fmt(amt);}}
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
      txt(BJ_CHIP_X[si]+32,BJ_CHIP_Y[si]+6,fmt(seat.bet),{size:14,w:70,fit:true,color:'#ffe680'}); /* game16 A：大注額文字不溢出壓鄰座 */
    }
  });
  if(bj.msg)txt(170,368,bj.msg,{size:16,w:300,align:'center',color:'#ffe680'});
  /* panel 中央控制鈕 bj_btn（分牌/2X/叉/勾，座標推定 U12） */
  const btn=(row,label,fn,dis)=>{
    const s=sprite('bj_btn',300+row*34,428,30,23,row*46,184);
    /* game15 D：bj_btn 圖示下自加文字移除改停留提示（大按鈕保留） */
    if(dis)s.classList.add('dim');
    hot(300+row*34,424,32,32,label,fn,{disabled:!!dis,tip:label,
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
    btn(3,STR(1079),()=>{const m=window._evMatch;
      if(m&&m.game===9)return bjBack();startBj(bj.mode,bj.opts);});
    btn(2,bj.mode==='rpg'?'離開場所':'回大廳',()=>bjBack());
  }
  const bjBusy=['dealing','insurance','ai'].includes(bj.phase)||bj.lock; /* lock延遲中離桌/HELP清計時器會卡死 */
  hot(590,405,45,70,'離開賭桌',()=>{
    if(bjBusy)return; /* 發牌/保險/AI進行中離桌會清計時器卡死且下注遺失 */
    if(bj.phase==='bet')bjWallet.cash+=human.bet; /* 未發牌退注 */
    bjBack();
  },{disabled:bjBusy,noTouch:bj.phase==='settle',
     onRight:()=>{if(!bjBusy)showHelp(9,renderBj);},
     touchRightLabel:bj.phase==='settle'?undefined:'玩法說明'});
  /* game13 D：結算已有回大廳/離開場所，大按鈕列不再重複離開賭桌+說明 */
  buildTouch();
}
function bjBack(){
  if(bj.onDone){const f=bj.onDone;bj.onDone=null;return f();}
  if(bj.back)return bj.back();
  if(bj.mode==='rpg')return showPlace(rpg.place);
  return showLeisure(); /* series 由 srRunGame 攔截 showLeisure */
}
const CHIP_LABELS=['10元','50元','100元','500元','1仟元','5仟元','1萬元',
 '5萬元','10萬','50萬','100萬','500萬','1仟萬']; /* chipval 原圖字 */
function chipRow(v){const vals=[10,50,100,500,1000,5000,10000,50000,100000,500000,1000000,5000000,10000000];
  let r=0;vals.forEach((x,i)=>{if(v>=x)r=i;});return r;}
function openChipBox(){ /* 籌碼選擇器（D23）：CHIPS 圖＋chipval 面額，限100-5000（D24） */
  const human=bj.seats[2];
  const allVals=[10,50,100,500,1000,5000,10000,50000,100000,500000];
  const _av=allVals.filter(v=>v<=bj.maxBet);
  const vals=_av.length<=6?_av:_av.slice(0,3).concat(_av.slice(-3));
  /* game19 A：上限大時改前只剩大面額（max50萬最小籌碼1000，
     無法下最小注100）；保留小面額三檔+大面額三檔 */
  const d=dialogBase(240,240);
  vals.forEach((v,i)=>{
    const x=d.x+24+(i%3)*72,y=d.y+22+Math.floor(i/3)*86;
    const row=allVals.indexOf(v);
    sprite('chips',x+12,y,30,30,row*30,390).classList.add('dlg');
    goldTxt(x+8,y+34,CHIP_LABELS[row],{size:11,w:38,align:'center'}).classList.add('dlg');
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
  if(bj.deck.length<40)bj.deck=shuffledDeck(2); /* game17 F：五家+莊家最多35張，24張門檻會局中重洗與桌面牌重複 */ /* 牌堆不足開局前重洗，避免局中重洗與桌面牌重複 */
  const human=bj.seats[2];
  if(human.bet<bj.minBet){bj.msg=STR(1020);return renderBj();}
  /* AI 下注公式（D24）：步距 (max-min)/min，(rand(step)+1)*min */
  bj.seats.forEach(seat=>{if(seat.ai){
    const step=Math.max(1,Math.floor(Math.max(0,bj.maxBet-bj.minBet)/bj.minBet));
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
    after(dealDelay(260),stepDeal); /* game19 D：發牌速度helper統一 */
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
  const back={cards:[h.cards.pop()],bet:h.bet,split:true};
  h.split=true; /* game18 A2：分牌後兩張湊21非起手黑傑克（HELP09-6起手），結算不套正統/副統/黑傑克倍率 */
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
  if(bj.phase==='settle')return; /* game16 A：結算重入防重複派彩/rpgSettle */
  bj.phase='settle';
  const dv=bjVal(bj.dealer.cards),dType=bjType(bj.dealer.cards);
  const notes=[];
  bj.seats.forEach((seat,si)=>{
    let gain=0;
    seat.hands.forEach(h=>{
      const v=bjVal(h.cards),t=h.split?null:bjType(h.cards); /* game18 A2：分牌21點只作21點比牌 */
      if(v>21){}
      /* game18 A2 HELP09-8：六張/七張只載「未爆炸可贏得六/十五倍」，
         未載須勝莊家（正統/副統/黑傑克才明載玩家勝）；牌型碼
         0x40d170 亦先判爆牌再判6/7/777。改前莊家點數較大時
         六/七張不賠、777遇莊家21點不賠，改未爆即賠。 */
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
      else if(gain>=seat.hands.reduce((a,h)=>a+h.bet,0))
        gain+=seat.insurance; /* game19 A HELP09-5六：勝收回保險費、敗歸莊家。
        平手非敗，改退保險費（推定明標；改前平手保險費被沒收） */
    }
    seat.gain=Math.floor(gain);gain=seat.gain; /* game17 F：黑傑克1.5倍遇奇數注不產生小數現金 */
    if(!seat.ai){
      bjWallet.cash+=gain;
      const net=gain-seat.bet-seat.insurance;
      notes.push((net>0?'贏 ':net<0?'輸 ':'平手 ')+fmt(Math.abs(net)));
      if(window.rpgSettle)rpgSettle(9,net,bj.mode);
    }
  });
  /* 音效選擇器（D31）：只播真人與莊家 */
  const h=bj.seats[2].hands[0],t=h.split?null:bjType(h.cards),v=bjVal(h.cards); /* game18 A2：分牌21不播黑傑克語音 */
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
    else if(uniq[4]-uniq[0]===4&&uniq[0]!==1&&uniq[0]!==2){straight=true;sKey=B2_RANK(uniq[4]);} /* game19 A HELP15-2：順子A2345最小、10JQKA最大，23456非連續(2最大)改前誤判同花順/順子 */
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
  big2.msg='';big2.over=false;big2._panelCounted=false;big2._paid=0;
  renderBig2();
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
    /* game15 D：原版 pokicon 只有圖示、無牌型文字；自加標籤
       （擠在 HUD 上互相重疊）移除，改游標停留提示，
       豎版/橫版大按鈕「提示單張…提示同花順」六顆保留 */
    hot(310+i*25,375,25,25,'提示'+label,()=>b2Hint(type,label),
      {disabled:big2.turn!==0||big2.over,touchOrder:50+i,noTouch:big2.over,
       tip:'提示：'+label,
       /* game13 D：結算大按鈕只留繼續/離開/說明，提示六顆結算中隱藏 */
       hover:on=>ic.style.backgroundPosition='0 '+(-(cell+(on?1:0))*25)+'px'});
  });
  /* 提示只要六個牌型按鈕（使用者指示）：不另加通用「提示」主按鈕，
     豎版/橫版大按鈕與桌機原圖示皆為此六顆。 */
  /* 三家牌背：上橫排、左右直排（B43）。game15 D：左右牌背
     旋轉後改前 bbox 左 -11、右 650 被畫面邊切，內移至
     左 0–96、右 543–639 完整露出（呈現修正，規則不變） */
  big2.hands[2].forEach((c,i)=>sprite('pokerbk',215+i*17,0,71,96,0,960));
  /* 左右牌背旋轉後寬96：左x13→0..96、右x556→543..639，不被邊切 */
  big2.hands[3].forEach((c,i)=>{
    const e=sprite('pokerbk',13,60+i*17,71,96,0,960);
    e.style.transform='rotate(90deg)';e.style.transformOrigin='35px 48px';});
  big2.hands[1].forEach((c,i)=>{
    const e=sprite('pokerbk',556,60+i*17,71,96,0,960);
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
  /* game15 D 結算文字一層：over 時 msg 由 b2Settle 單層繪製，
     render 不再重複畫（改前「剩1張 輸10」上下兩層重疊） */
  if(big2.msg&&!big2.over)txt(170,235,big2.msg,{size:16,w:300,align:'center',color:'#ffe680'});
  /* 控制鈕：big2go 出牌、big2ctrl 叉=Pass、>>=整理（B37-B39） */
  const go=sprite('big2go',363,417,59,22,0,44);
  /* game15 D：出牌/過牌/整理為自加標籤（原版 big2go/big2ctrl
     圖示），移除改游標停留提示，不再壓 HUD 花邊；大按鈕保留 */
  const cx=sprite('big2ctrl',363,439,30,22,0,88);
  const ff=sprite('big2ctrl',393,439,30,22,44,88);
  const myTurn=big2.turn===0&&!big2.over;
  if(!myTurn){go.classList.add('dim');cx.classList.add('dim');}
  hot(363,417,59,22,'出牌',b2PlayerPlay,{disabled:!myTurn,noTouch:big2.over,
    tip:'出牌',
    hover:on=>go.style.backgroundPosition='0 '+(on?-22:0)+'px'});
  hot(363,439,30,22,'Pass',()=>b2Pass(0),{disabled:!myTurn||!big2.last,noTouch:big2.over,
    tip:'過牌（Pass）',
    touchRole:'secondary',touchLabel:'過牌（Pass）',
    hover:on=>cx.style.backgroundPosition='0 '+(on?-22:0)+'px'});
  /* 排列邏輯（game10）：提示六顆3x2→輔助列（玩法說明/整理手牌同列）
     →決策列（離開左/過牌中/出牌右），緊湊不擠掉大牌 */
  hot(393,439,30,22,'整理',()=>{b2Sort(big2.hands[0]);big2.selected.clear();renderBig2();},
    {tip:'整理手牌',
     hover:on=>ff.style.backgroundPosition='0 '+(on?-66:-44)+'px',
     touchLabel:'整理手牌',touchRole:'normal',touchGroup:3,touchOrder:2,
     noTouch:big2.over});
  if(big2.turn!==0&&!big2.over)aiLater(big2,dealDelay(850),b2AiTurn) /* game19 D：FastDispatch加速AI推進 */;
  hot(590,405,45,70,'離開',()=>{
    if(big2.mode==='leisure')showLeisure();
    else if(big2.onDone)big2.onDone();else showTown();
  },{onRight:()=>showHelp(15,renderBig2),touchRightLabel:'玩法說明',
     noTouch:big2.over}); /* 結算面板已有離開，大按鈕不重複（整合修正） */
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
  if(big2.over||big2.turn!==player)return;
  const hand=big2.hands[player];
  if(!cards.every(c=>hand.includes(c)))return;
  if(!b2Combo(cards))return; /* game16 A：無效牌型不得進last，否則後續b2Beats讀null屬性 */
  cards.forEach(c=>hand.splice(hand.indexOf(c),1));
  big2.last=b2Combo(cards);big2.lastCards=cards;big2.lastPlayer=player;
  big2.passes=0;big2.selected.clear();sfx('pokdraw');
  if(hand.length===0)return b2Settle(player);
  big2.turn=(player+1)%4; /* 逆時針：下→右→上→左 */
  renderBig2();
}
function b2Pass(player){
  if(!big2.last||big2.over||big2.turn!==player)return; /* 領出者不得Pass */
  big2.passes++;
  if(big2.passes>=3){ /* 三家皆Pass，領出者另行出牌 */
    big2.turn=big2.lastPlayer;big2.last=null;big2.lastCards=null;big2.passes=0;
  }else big2.turn=(player+1)%4;
  big2.selected.clear();renderBig2();
  /* AI排程統一由render守衛，避免HELP返回後重複/遺失 */
}
function b2PlayerPlay(){
  if(big2.over||big2.turn!==0)return;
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
  if(big2.over)return; /* game16 A：結算重入防重複扣款 */
  big2.over=true;
  let totalGain=0;const notes=[];
  big2.hands.forEach((h,i)=>{
    if(i===winner)return;
    const n=h.length;let mult=1;
    if(n>10&&n<=12)mult*=2; /* game18 A2 HELP15-4：超過十張至十二張才加倍，剩10張不加倍（改前>=10） */if(n===13)mult*=3;
    h.forEach(c=>{if(c.r===2)mult*=2;});
    const pay=big2.base*n*mult;totalGain+=pay;
    notes.push('剩'+n+'張 輸'+fmt(pay));
  });
  if(winner===0){
    if(big2.mode==='leisure')leisure.cash+=totalGain;else if(big2.mode==='series'&&seriesState)seriesState.cash+=totalGain;else rpg.cash+=totalGain;
    big2.msg='贏 '+fmt(totalGain);
  }else{
    const n=big2.hands[0].length;let mult=1;
    if(n>10&&n<=12)mult*=2; /* game18 A2 HELP15-4：超過十張至十二張才加倍，剩10張不加倍（改前>=10） */if(n===13)mult*=3;
    big2.hands[0].forEach(c=>{if(c.r===2)mult*=2;});
    const ownPay=big2.base*n*mult; /* 與贏家收入同一賠率公式（C37） */
    const wallet=big2.mode==='leisure'?leisure:
      big2.mode==='series'&&seriesState?seriesState:rpg;
    const paid=Math.min(wallet.cash,ownPay); /* 現金不足只扣至0，顯示實扣 */
    wallet.cash-=paid;big2._paid=paid;
    big2.msg='剩'+n+'張 輸'+fmt(paid);
  }
  if(window.rpgSettle)rpgSettle(15,winner===0?totalGain:-(big2._paid||0),big2.mode);
  /* game18 A：事件比賽計局（改前大老二未計 _evMatch.rounds，
     EVENT type5 again 以 rounds 未增判定離桌，開局「玩五局」
     只打一局就結束；比照挑一張計局/勝負額） */
  const _em=window._evMatch;
  if(_em&&_em.game===15&&String(big2.mode).startsWith('rpg')){
    _em.rounds++;
    if(winner===0){_em.wins++;_em.winAmt+=totalGain;}
    else{_em.losses++;_em.lossAmt+=(big2._paid||0);}}
  sfx(winner===0?'mjwin':'mjlose'); /* game19 D：mjwin/mjlose為音效索引42/43屬sfx，改前誤用voice雙閘門，語音關時勝負無聲 */
  big2.round++;
  renderBig2();
  b2SettlePanel(winner===0?totalGain:-(big2._paid||0));
}
function b2SettlePanel(net){
  /* 原版共用結算面板（0x446ed0 建窗 230x145@(128,180)、handler 0x446610）：
     列 x+10 w160：姓名(y+10)/戰績: %d勝%d負%d和(2018,y+30)/
     勝率: %d%%(2019)/勝率: 無(1039)(y+50)/贏了: N|輸了: N(y+70)/
     籌碼: N(y+90)；鈕 繼續1079(x+10,y+110,50x24) 離開1080(x+65)。
     底圖用原版 bubble2 平鋪框，不自創黃框黑底面板；結算文字只此一層。 */
  const label=STR(1079); /* 繼續：事件末局回事件、休閒/場所再開一局皆同 */
  const px=128,py=180;
  bubbleBox(px,py,230,145);
  const name=big2.mode==='leisure'?leisure.name:
    big2.mode==='series'&&seriesState?seriesState.player.name:rpg.name;
  const g=(rpg.growth&&rpg.growth[15])||[0,0,0,0,0];
  const stats=big2.mode==='rpg'||String(big2.mode).startsWith('rpg')?g:
    (window._b2Stats=window._b2Stats||[0,0,0,0,0]);
  if(stats!==g&&!big2._panelCounted){big2._panelCounted=true;if(net>0){stats[0]+=net;stats[2]++;}else if(net<0){stats[1]+=-net;stats[3]++;}else stats[4]++;}
  const cash=big2.mode==='leisure'?leisure.cash:
    big2.mode==='series'&&seriesState?seriesState.cash:rpg.cash;
  const rows=[name,
    STR(2018).replace('%d',stats[2]).replace('%d',stats[3]).replace('%d',stats[4]),
    (stats[2]+stats[3]>0)?STR(2019).replace('%d',Math.floor(stats[2]*100/(stats[2]+stats[3]))).replace('%%','%'):STR(1039),
    (stats[0]-stats[1]>=0?'贏了: ':'輸了: ')+fmt(Math.abs(stats[0]-stats[1])),
    '籌碼: '+fmt(cash)];
  rows.forEach((r,i)=>txt(px+10,py+10+i*20,r,
    {size:15,w:210,color:COL_YEL,fit:true}));
  const next=()=>{if(big2.round<big2.rounds)b2NewRound();
    else if(big2.onDone)big2.onDone();
    else if(big2.mode==='leisure')startBig2('leisure');
    else showTown();};
  const leave=()=>{if(big2.mode==='leisure')showLeisure();
    else if(big2.onDone)big2.onDone();else showTown();};
  visibleHot(px+10,py+110,50,24,label,next,{touchRole:'primary',tip:'繼續'});
  visibleHot(px+65,py+110,50,24,STR(1080),leave,
    {touchRole:'back',touchOrder:1,tip:'離開'});
  hot(0,430,120,44,'玩法說明',()=>showHelp(15,()=>{renderBig2();
    b2SettlePanel(0);}),{touchOnly:true});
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
const SR_POOL=[3,4,5,0,12,15,2,7,8,9]; /* 原版池十種（0x4573e0）game14 羅宋補齊 */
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
/* 全屏「繼續」熱區防連點（追加防誤觸）：畫面剛切換180ms內的點擊忽略
   （雙擊第二下），真實連續點擊>180ms不受阻；done旗標保證只推進一次，
   連點不重複執行fn（如組別+1兩次跳組）。原350ms會吃掉快速真實點擊。 */
function advanceHot(label,fn,opt){
  const t0=Date.now();let done=false;
  const b=hot(0,0,640,480,label,()=>{if(done||Date.now()-t0<60)return;done=true;fn();},opt); /* game17 F：180ms吞真實點擊改60ms，done旗標防重複已足夠 */
  /* game18 C：挑戰公告/賽程/分數/淘汰等全屏推進畫面補 Enter/空白
     （改前只能滑鼠/觸控，鍵盤玩家卡在公告畫面；呈現適配）。
     modal 開啟、焦點在按鈕（原生 Enter）、長按重複皆不雙觸發。 */
  document.onkeydown=e=>{
    if(done||e.repeat||canvas.querySelector('.dlg'))return;
    if(e.target&&e.target.closest&&e.target.closest('button'))return;
    if(e.key==='Enter'||e.key===' '){e.preventDefault();b.click();}};
  return b;
}
function srRankData(){ /* 名人堂讀回防護：損壞筆剔除、排序、只留五筆 */
  const clean=r=>{
    if(!r||typeof r!=='object'||!Array.isArray(r.rows))return null;
    const rows=r.rows.filter(x=>x&&typeof x==='object'&&
      Number.isInteger(x.id)&&x.id>=0&&x.id<16&&
      typeof x.name==='string'&&x.name&&Number.isFinite(x.score))
      .map(x=>({id:x.id,name:[...x.name].slice(0,9).join(''),
        score:Math.min(999999,Math.max(0,Math.trunc(x.score))),
        extra:Number.isFinite(x.extra)?Math.min(9999,Math.max(0,Math.trunc(x.extra))):0}))
      .sort((a,b)=>b.score-a.score).slice(0,5);
    return{edition:Number.isFinite(r.edition)?Math.min(9999,Math.max(0,Math.trunc(r.edition))):103,rows};
  };
  try{const r=clean(JSON.parse(localStorage.getItem('log2000_sr_rank')||'null'));
    if(r){
      /* game19 D：原版名人堂恆五筆（0x459110固定讀五筆、嚴格大於
         才入榜）；localStorage損壞短缺時以種子資料補齊至五筆，
         改前未滿五筆任意低分（含0分）直接入榜 */
      if(r.rows.length<5){
        const seed=clean(JSON.parse(JSON.stringify(R3.rank||{rows:[]})));
        (seed?seed.rows:[]).forEach(row=>{
          if(r.rows.length<5&&!r.rows.some(x=>x.id===row.id&&
             x.name===row.name&&x.score===row.score))r.rows.push(row);});
        r.rows.sort((a,b)=>b.score-a.score);r.rows=r.rows.slice(0,5);}
      return r;}}catch(e){}
  return clean(JSON.parse(JSON.stringify(R3.rank||{edition:103,rows:[]})))
    ||{edition:103,rows:[]}; /* SR_RANK.ENC 第103屆原值 */
}
function srSaveRank(r){return storeSet('log2000_sr_rank',r);}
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
function showSeries(fromMenu){ /* game19 D：僅主選單初次進入切挑戰音樂；
     換人/方向鍵/名人堂返回為內部重繪，不重抽pending（原版選人
     handler0x4563b0僅重繪人物資料，無音樂呼叫證據，流程適配推定） */
  seriesState=null;couponUses=0;couponPreset=null; /* 回選人畫面即新一屆未開始，賭倍卷顯示初始10張 */
  clearScreen('series');
  img('sr_start',0,0,640,480);
  /* game14 D：挑戰選人標籤真實文字（原 sr_start 圖片字，頭像/面板保留） */
  ['姓名：','年齡：','國籍：'].forEach((n,i)=>goldTxt(183,140+i*26,n,{size:16}));
  goldTxt(405,128,'評　語',{size:16});
  goldTxt(114,214,'經',{size:16});goldTxt(114,248,'歷',{size:16});
  ATTR_NAMES.forEach((n,i)=>goldTxt(i<3?112:242,284+(i%3)*23,n,{size:15}));
  if(fromMenu!==false)sceneMusic(5);
  if(seriesPick!=null&&!R3.series[seriesPick])seriesPick=null; /* 先驗證再用，越界不崩潰 */
  SR_PERSON_XY.forEach((p,i)=>{
    const frame=img('sr-pickkey',p[0],p[1],86,102);
    frame.style.display=seriesPick===i?'block':'none';
    hot(p[0],p[1],86,102,R3.series[i].name,()=>{
      if(seriesPick===i)return; /* 同一人重點不重繪/不重抽場景音樂pending */
      seriesPick=i;showSeries(false); /* game18 C2：選人點擊原版無音效（0x4563b0 僅賭倍卷info），改前自創menu音 */
    },{hover:on=>frame.style.display=(on||seriesPick===i)?'block':'none',
       touchOrder:i,touchActive:seriesPick===i});
  });
  if(seriesPick!=null){
    const p=R3.series[seriesPick];
    srPortrait(seriesPick,110,131); /* 0x456cb0 頭像 (110,131) */
    txt(241,139,p.name,{size:15,w:140,color:COL_NAME,fit:true});
    txt(241,165,String(p.age),{size:15,color:COL_NAME,nowrap:true});
    txt(241,191,p.region,{size:15,w:140,color:COL_NAME,fit:true});
    const desc=txt(140,220,p.desc,{size:15,w:220,lh:'20px',color:COL_NAME});
    desc.classList.add('dlg-scroll'); /* 經歷全文框內捲軸，不截斷（適配） */
    if(window.PortraitText)PortraitText.show({kind:'text',
      title:p.name+'・'+p.region+'・'+p.age+'歲',text:p.desc,
      hint:'點下方人名換人，選好按「參加」'});
    desc.style.height='56px'; /* dlg-scroll 框內捲軸全文可讀，不截斷 */
    /* 屬性條 (111,280) 0x446f20；第六欄體力來源未解，以平均值推定。
       條位置依 sr_start 標籤列推定，spectrum 公式同 HUD */
    const at=(SR_ATTR[p.id]||[1000,1000,1000,1000,1000]).concat([srAvg(p)]);
    const spec=new Image();spec.src=A('spectrum');
    const pending=[];
    at.forEach((max,i)=>{
      const x=i<3?148:278,y=286+(i%3)*23;
      const c=el('canvas',x,y,84,6);c.width=84;c.height=6;
      const draw=()=>{const g=c.getContext('2d');
        if(!spec.naturalWidth){g.fillStyle='#c33';g.fillRect(0,0,84,6);return;}
        for(let col=0;col<84;col++){
          const sx=Math.min(99,Math.floor(Math.floor(max*col/84)/100));
          g.drawImage(spec,sx,i,1,1,col,0,1,6);}};
      pending.push(draw);
    });
    if(spec.complete&&spec.naturalWidth)pending.forEach(d=>d());
    else{spec.onload=()=>pending.forEach(d=>d());
      spec.onerror=()=>pending.forEach(d=>d());} /* game17 F：spectrum載入失敗也畫備援條，不留空白 */
  }
  /* game14 D：名人堂/參加/退出真實文字（原 sr_butt 圖片字） */
  [['職業錦標賽名人堂',391,286,132,27,15],['參加',391,319,63,26,16],
   ['退出',460,319,63,26,16]].forEach(v=>{
    const e=el('div',v[1],v[2],v[3],v[4]);e.className='el sr-btn';
    e.textContent=v[0];e.style.fontSize=v[5]+'px';});
  hot(388,283,138,32,'職業錦標名人堂',showSeriesRank,{touchOrder:90}); /* game16 D：觸控高16->20px(390) */
  hot(388,316,66,32,'參加',()=>{
    if(seriesPick==null){ /* 0x456b41 字串3002 於 (260,230) 文字繪製，無bubble音 */
      msgBox(STR(3002),null,{silent:true});return;} /* game18 C2 */
    startSeries(R3.series[seriesPick]);
  });
  hot(458,316,66,32,'退出',showMenu); /* D觸控放大+C鍵盤返回並存 */
  document.onkeydown=e=>{ /* 挑戰選人鍵盤（呈現適配）：Esc退出、Enter參加 */
    if(screenName!=='series'||canvas.querySelector('.dlg'))return;
    if(e.key==='Escape')showMenu();
    else if(e.key==='Enter'&&seriesPick!=null)startSeries(R3.series[seriesPick]);
    /* game18 C：左右/上下鍵循環換人（改前鍵盤只能 Tab 逐個找人） */
    else if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key)){
      e.preventDefault();
      const d=(e.key==='ArrowRight'||e.key==='ArrowDown')?1:-1;
      seriesPick=seriesPick==null?(d>0?0:R3.series.length-1)
        :(seriesPick+d+R3.series.length)%R3.series.length;
      showSeries(false);}}; /* game18 C2 同上，方向鍵換人亦無音效 */
  /* 屬性鈕 id0x51a (111,280,280,70) 用途未解，不放無作用熱區擋點擊 */
  const couponInfo=()=>{sfx('info');
    msgBox(STR(3001)+(seriesState?seriesState.coupons:10),null,{silent:true});}; /* game18 C2：info後不疊bubble切音 */
  if(seriesPick!=null)hot(180,128,200,92,'賭倍卷',couponInfo,
    {noTouch:true,tip:'賭倍卷',tipDelay:0}); /* 點姓名/年齡/國籍文字區也可看賭倍卷（大按鈕不重複） */
  hot(110,131,60,80,'賭倍卷',()=>{ /* 0x456864：音效索引5=info，
      顯示「賭倍卷: N」；初始10張 0x428338。桌機點頭像區/經歷區皆可，
      豎版另有大按鈕（原 touchOnly 使桌機點不到） */
    sfx('info');
    msgBox(STR(3001)+(seriesState?seriesState.coupons:10),null,{silent:true});
  },{touchOrder:91}); /* game18 C2 同上 */
  buildTouch();
}
function showSeriesRank(){ /* 0x456e80：sr_rank (83,92) 487x296；
   五欄 x=133+80i，頭像 (x+3,179)、姓名 y279、分數 y309、屆數 y339 */
  clearScreen('series-rank');rect(0,0,640,480,'#000');
  img('sr_rank',83,92,487,296);
  goldTxt(83,133,'職業錦標賽名人堂',{size:27,w:487,align:'center',ls:5});
  const r=srRankData();
  r.rows.forEach((row,i)=>{
    const x=133+i*80; /* 五欄橫排：頭像 (136+80i,179)、姓名 y279、
       分數 y309、屆數 y339（0x456fa8/0x456fd1 參數序） */
    srPortrait(row.id,x+3,179);
    txt(x,279,row.name,{size:15,w:76,color:'#fff',fit:true});
    txt(x,309,String(row.score).padStart(3,' '),{size:15,w:76,color:'#fff',nowrap:true});
    txt(x,339,STR(3003).replace('%ld',row.extra),{size:15,w:76,color:'#fff',nowrap:true});
    /* 欄3為該筆屆數（0x457024 字串3003 格式，已證實） */
  });
  advanceHot('返回',()=>showSeries(false),{touchLabel:'返回選人'});buildTouch(); /* game19 D：名人堂返回不重抽音樂 */
}
function shuffled(a){const b=a.slice();
  for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));
    [b[i],b[j]]=[b[j],b[i]];}return b;}
function startSeries(player){
  if(screenName==='series-getin'||screenName==='series-getin-wait')return;
  const rank=srRankData();rank.edition++;
  if(!storeSet('log2000_sr_rank',rank)){ /* 屆數寫回失敗：原版字串2026告知後仍參賽，不默默丟失 */
    screenName='series-getin-wait';
    return msgBox(STR(2026).replace('%s','sr_rank.enc'),()=>enterSeriesGetin(player,rank));}
  enterSeriesGetin(player,rank);
}
function enterSeriesGetin(player,rank){
  /* sr_getin (220,150) 171x163（0x455cb0）；屆數+1 寫回（0x457110） */
  clearScreen('series-getin');rect(0,0,640,480,'#000');
  img('sr_getin',220,150,171,163);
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
  if(title)txt(120,235,title,{size:15,w:400,align:'center',color:'#fff',fit:true});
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
    /* 複賽分組：初賽四組晉級對依序兩兩成組（0x458620）；
       game18 C2 決賽組每對依人物序號排序（0x4576d0 兩對各取
       小者在前），改前照名次序，計分面板欄序與同分穩定序不同 */
    st.groups=st.stage===0?
      [st.nextGroups[0].concat(st.nextGroups[1]),
       st.nextGroups[2].concat(st.nextGroups[3])]:
      [[...st.nextGroups[0]].sort((a,b)=>a-b)
        .concat([...st.nextGroups[1]].sort((a,b)=>a-b))];
    /* game18 C2 晉級畫面：sr_raise (200,150)＋safe.wav，整階段
       結束才顯示（0x459ca0），改前玩家組一結束只播 safe 音效 */
    clearScreen('series-raise');rect(0,0,640,480,'#000');
    img('sr_raise',200,150,221,125);sfx('safe'); /* 原圖221x125 */
    advanceHot('繼續',()=>srStage(st.stage+1));buildTouch();return;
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
  /* game18 C2 原版模擬（0x457948）：兩場皆逐回合依 rand(平均屬性+1)
     排名給 10/6/4/2 分累加（平均屬性=五項平均寫入第六欄 0x456164）；
     改前第二場改成現金/1000 比例縮放，與原版 AI 組分數口徑不符 */
  const scores=[0,0,0,0],pts=[10,6,4,2];
  for(let m=0;m<2;m++){
    const rounds=SR_ROUNDS[seriesState.games[seriesState.stage][m]];
    for(let r=0;r<rounds;r++){
      const order=group.map((idx,i)=>({i,
        v:Math.floor(Math.random()*(srAvg(R3.series[idx])+1))}))
        .sort((a,b)=>b.v-a.v);
      order.forEach((o,rank)=>scores[o.i]+=pts[rank]);
    }
  }
  return scores;
}
function srFinishGroup(group,scores,done){
  const st=seriesState;
  /* game18 C2：原版先依分數穩定排序，僅第1/2名與第2/3名同分時
     以平均屬性決勝（0x458400）；改前全名次皆以平均屬性決勝 */
  const order=group.map((idx,i)=>({idx,score:scores[i]}))
    .sort((a,b)=>b.score-a.score);
  [[0,1],[1,2]].forEach(([a,b])=>{
    if(order[a].score===order[b].score&&
       srAvg(R3.series[order[b].idx])>srAvg(R3.series[order[a].idx]))
      [order[a],order[b]]=[order[b],order[a]];});
  const top2=order.slice(0,2).map(o=>o.idx);
  top2.forEach(idx=>{const i=group.indexOf(idx);st.cum[idx]+=scores[i];});
  group.forEach(idx=>{if(!top2.includes(idx))
    st.alive=st.alive.filter(a=>a!==idx);});
  if(group.includes(st.playerIdx)){
    st.totalScore=st.cum[st.playerIdx];
    if(!top2.includes(st.playerIdx))st.eliminated=true;
    /* game18 C2：safe 不在此播，原版整階段結束顯示 sr_raise 畫面
       ＋safe.wav（0x4576b8/0x459ca0），見 srGroup 階段轉換 */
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
    /* game18 C2：公告第二畫面原版字串3026「比賽%d場」（0x458293），
       改前誤用3014「錦標賽, 共 %d 回合」（該字串為賭局內橫幅） */
    srBracket(STR(3026).replace('%d',SR_ROUNDS[g])+
      (st.stage<2?STR(3027):''));
    advanceHot('開始比賽',()=>srPlayMatch(group,round,scores));
    buildTouch();
  });
  buildTouch();
}
function srPlayMatch(group,round,scores){
  const st=seriesState,g=st.games[st.stage][round-1];
  const pi=group.indexOf(st.playerIdx);
  const initCash=(round===1)?1000000:Math.max(0,scores[pi]*1000);
  /* 黑傑克第一場原版分數x1000=0，來源未解；適配100萬明標 */
  st.cash=initCash;st.matchInit=initCash;
  sfx('enter'); /* 索引音效2=enter（0x457d12） */
  const rounds=Math.max(1,SR_ROUNDS[g]);
  st.inMatch=true;couponUses=0;couponPreset=null;
  /* game18 C2：每場（含QUIT重打）賭倍連用/preset歸零，改前重打
     沿用已耗連用次數，可能整場無法再用賭倍卷 */
  const finish=()=>{if(st._cleanupBanner)st._cleanupBanner();
    st.inMatch=false;couponUses=0;couponPreset=null;
    /* game18 C2：本場結束賭倍連用不帶入下一場 */
    clearInterval(quitPoll);if(typeof quitObs!=='undefined')quitObs.disconnect();
    sceneMusic(5);sfx('exit'); /* 對戰結束 0x457f9a 切挑戰音樂＋索引3=exit */
    const cash=[0,0,0,0];
    cash[pi]=Math.max(0,Number.isFinite(st.cash)?st.cash:0);st.cash=cash[pi];
    group.forEach((idx,i)=>{if(i===pi)return;
      /* game18 C2：對手起始現金原版各自計算——第一場100萬、
         第二場各自第一場分數x1000（0x457c50）；改前全員以玩家
         分數x1000為基準，玩家分數高低直接灌水/壓低對手第二場分數。
         現金演進仍以屬性平均比例模擬（推定明標，±2%） */
      const avg=srAvg(R3.series[idx]);
      const base=(round===1)?1000000:Math.max(0,scores[i]*1000);
      const delta=Math.round((Math.random()-0.5)*0.04*base*avg/8500);
      cash[i]=Math.max(0,base+delta);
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
  /* QUIT（0x457863）：比賽中離桌先確認字串3012；是→整屆結束 sr_fail，
     否→重打本場（原版 edi-- 重入本場）。離桌鈕由 poll 改接（適配）。 */
  let quitDone=false;
  /* game18 C2：離桌鈕即時接線——改前每300ms輪詢，賭局重繪後
     300ms內點離桌（畫布或豎版大按鈕轉發）會走原離桌流程直接
     結束本場計分，繞過QUIT確認；改 MutationObserver 重繪後
     microtask 即接線，輪詢保留作備援 */
  const wireQuit=()=>{
    if(quitDone||!st.inMatch)return;
    /* game18 C：只在賭局畫面接離桌鈕；大老二結算「離開」不攔 */
    if(!/^(bj|big2|roulette|yabao|soli|red0|dice2p\d|luosong)$/.test(screenName))return;
    if(g===15&&typeof big2!=='undefined'&&big2&&big2.over)return;
    canvas.querySelectorAll('button.hot').forEach(b=>{
      const lb=b.dataset.label;
      if(!/^(回大廳|離開賭桌|離開場所|離開)$/.test(lb||''))return;
      if(b.dataset.quitWired)return;b.dataset.quitWired='1';
      b.onclick=e=>{e.stopPropagation();askQuit();};
    });
  };
  const askQuit=()=>{
    if(st.quitAsk||quitDone)return;st.quitAsk=true;
    confirmBox(STR(3012),()=>{quitDone=true;st.inMatch=false;st.quitAsk=false;
      if(st._cleanupBanner)st._cleanupBanner();
      clearInterval(quitPoll);quitObs.disconnect();
      if(window._srCleanup)window._srCleanup();
      srFail();},
    ()=>{quitDone=true;st.inMatch=false;st.quitAsk=false;
      if(st._cleanupBanner)st._cleanupBanner();
      clearInterval(quitPoll);quitObs.disconnect();
      if(window._srCleanup)window._srCleanup();
      srPlayMatch(group,round,scores);});
  };
  /* game19 D：比賽開始橫幅——原版0x457d3a push3013「開始比賽」於
     約(260,200)顯示、0x457d88 push3014「錦標賽, 共 %d 回合」存入
     橫幅字串0x48bb78；改前兩字串資料存在但程式未引用。呈現方式/
     停留1.2秒為瀏覽器適配推定，真實文字正黑體、不擋操作；
     賭局重繪clearScreen會清掉橫幅，以observer在重繪後補回 */
  const bannerEls=[];
  let bannerAlive=true,bannerStartAlive=true;
  const mkBanner=(text,x,y,w)=>{
    const e=txt(x,y,text,{size:15,w,align:w?'center':undefined,
      color:'#fff',real:true,nowrap:true});
    e.classList.add('sr-banner');e.style.pointerEvents='none';
    e.style.zIndex=50;e.style.textShadow='0 1px 3px #000,0 0 6px #000';
    bannerEls.push(e);return e;};
  const startBanner=mkBanner(STR(3013),260,200);
  mkBanner(STR(3014).replace('%d',rounds),170,6,300);
  const ensureBanner=()=>{if(!bannerAlive)return;
    bannerEls.forEach(e=>{
      if(e===startBanner&&!bannerStartAlive)return;
      if(!canvas.contains(e))canvas.appendChild(e);});};
  const bannerObs=new MutationObserver(ensureBanner);
  bannerObs.observe(canvas,{childList:true});
  const bannerTimer=setTimeout(()=>{bannerStartAlive=false;
    startBanner.remove();},1200);
  const cleanupBanner=()=>{bannerAlive=false;clearTimeout(bannerTimer);
    bannerObs.disconnect();bannerEls.forEach(e=>e.remove());};
  st._cleanupBanner=cleanupBanner;
  const quitObs=new MutationObserver(wireQuit);
  quitObs.observe(canvas,{childList:true});
  const quitPoll=setInterval(()=>{
    if(quitDone||!st.inMatch){clearInterval(quitPoll);quitObs.disconnect();return;}
    wireQuit();
    /* game18 C2：賭局動畫重繪 clearScreen 會清掉 QUIT 確認框，
       改前 quitAsk 卡 true、之後離桌鈕永遠無反應；框被清掉就重開 */
    if(st.quitAsk&&!canvas.querySelector('button.hot.dlg')){
      st.quitAsk=false;askQuit();}
  },300);
  srRunGame(g,rounds,finish);
}
function srRunGame(g,rounds,finish){
  const st=seriesState;
  if(g===15){window._srCleanup=null;return startBig2('series',rounds,finish);}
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
  window._srCleanup=()=>{if(done)return;done=true;cleanup();};
  const exit=()=>{if(done)return;done=true;cleanup();finish();};
  showLeisure=exit;
  if(g===9)startBj('series');else if(g===8)startRoulette('series');
  else if(g===2)startYabao('series');else if(g===12)startSoli('series');
  else if(g===0)startRed0('series');
  else if(g===3||g===4||g===5)startDice2p(g,'series');
  else if(g===7)startLuosong('series');
  /* 離開賭桌走showLeisure攔截結束本場（適配明標） */
  const stateOf=()=>g===9?bj:g===8?roul:g===2?yabao:g===0?red0:g===7?luosong:
    (g===3||g===4||g===5)?dice2p:soli;
  const poll=setInterval(()=>{
    if(done)return clearInterval(poll);
    const s=stateOf();if(!s)return;
    if(seriesState&&seriesState.quitAsk)return;
    const isSettle=s.phase==='settle';
    if(isSettle&&!wasSettle)settled++;
    wasSettle=isSettle;
    if(isSettle&&settled>=rounds){
      /* game18 C：只留一顆「繼續比賽」（改前結算「繼續」＋「回大廳」
         兩顆都改名，豎版大按鈕出現兩顆同名同功能）；其餘同功能鈕
         不進大按鈕列，畫布點擊仍結束本場。 */
      let relabeled=false;
      canvas.querySelectorAll('button.hot').forEach(b=>{
        if(b.dataset.label===STR(1079)||b.dataset.label==='回大廳'){
          b.onclick=e=>{e.stopPropagation();exit();};
          if(!relabeled){relabeled=true;
            b.dataset.label='繼續比賽';b.textContent='繼續比賽';
            if(b.dataset.touchLabel)b.dataset.touchLabel='繼續比賽';}
          else b.dataset.noTouch='1';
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
    /* game18 C2：第二場面板原版僅「總計分數」一列（0x459841），
       改前多顯示累積列，與原版面板不符 */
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
  } /* game18 C2：第二場無累積列標籤（同上） */
  advanceHot('繼續',done);buildTouch();
}
function srFail(){ /* 0x4590e0：sr_fail (200,150) 217x113 + out.wav */
  clearScreen('series-fail');rect(0,0,640,480,'#000');
  img('sr_fail',200,150,217,113);sfx('out');sceneMusic(5);
  advanceHot('回主選單',showMenu);buildTouch();
}
function srFinal(){
  /* 0x4577a0 回傳碼：3000=玩家未進前二淘汰、3001=晉級；
     決賽 0x457750 回傳 0x42=玩家奪冠，0x455d24 勝利分數=
     700+rand(300) 寫入玩家分數欄並顯示字串3000「設定勝利分數為：%d」，
     其後 0x459110 以該分數判定名人堂；非冠軍走 0x4590e0 sr_fail。
     改前誤以槽位序比較決定排名資格。 */
  const st=seriesState;
  const champ=st.lastOrder[0].idx;
  /* game18 C2：champion.wav 原版在 sr_king 冠軍畫面播（0x459d6e，
     名人堂寫入後），改前在勝利者公告即播且無冠軍畫面 */
  srBracket(STR(3008).replace('%s',R3.series[champ].name));
  advanceHot('繼續',()=>{
    if(champ!==st.playerIdx)return srFail();
    st.cum[st.playerIdx]=700+Math.floor(Math.random()*300);
    st.totalScore=st.cum[st.playerIdx];
    msgBox(STR(3000).replace('%d',st.cum[st.playerIdx]),srRankCheck);
  });
  buildTouch();
}
function srRankCheck(){ /* 0x459110：累積分數與名人堂五筆比較，
   破紀錄字串3018、未破3017，寫回排名 */
  const st=seriesState,rank=srRankData();
  const score=Math.max(0,Math.trunc(st.cum[st.playerIdx])||0);
  let pos=rank.rows.findIndex(r=>score>r.score);
  /* game19 D：srRankData已補齊五筆，pos<0一律未破紀錄走3017（0x459281） */
  if(pos<0){
    /* game18 C2：未破紀錄原版僅訊息3017後返回（0x459281），
       不顯示名人堂；改前訊息後仍進名人堂畫面 */
    msgBox(STR(3017).replace('%d',score),showMenu);return;
  }
  const insert=name=>{
    if(!name||byteLen(name)<=2)name=st.player.name;
    name=[...name].slice(0,9).join('');
    rank.rows.splice(pos,0,{id:st.playerIdx,score,extra:st.edition,name});
    rank.rows=rank.rows.slice(0,5);
    if(!storeSet('log2000_sr_rank',rank))
      return msgBox(STR(2026).replace('%s','sr_rank.enc'),showSeriesRank);
    /* game18 C2 冠軍畫面（0x459d50）：sr_king＋champion.wav＋
       頭像(292,157)/姓名/屆數/分數，之後才顯示名人堂（0x4595e6） */
    clearScreen('series-king');rect(0,0,640,480,'#000');
    img('sr_king',236,112,167,255);sfx('champion'); /* 原圖167x255於(236,112) 0x459d50 */
    srPortrait(st.playerIdx,292,157);
    txt(220,257,name,{size:15,w:200,align:'center',color:'#fff',fit:true});
    txt(220,290,STR(3003).replace('%ld',st.edition),
      {size:15,w:200,align:'center',color:'#fff'});
    txt(220,323,String(score).padStart(3,'0'),
      {size:15,w:200,align:'center',color:'#fff'});
    advanceHot('繼續',showSeriesRank);buildTouch();};
  /* 破紀錄先顯示3018，再問更改登錄姓名3019（0x4592a2），是→姓名輸入 */
  msgBox(STR(3018).replace('%d',score),()=>{
    confirmBox(STR(3019).replace('%s',st.player.name),()=>{
      showNameInput({panel:'roclog',panelY:122,btnY:261,
        initial:st.player.name,
        onOk:n=>insert(n),onCancel:()=>insert(st.player.name)});
    },()=>insert(st.player.name));});
}

/* ---------- 賭倍卷加倍（共通結算 0x448150 後段 0x4483de、面板 0x446610） ----------
   證據：結算後若賭倍卷(state+0x374)>0、連用次數(0x48ba30)<6、
   淨贏 net<=10*bet、模式!=2(休閒)，結算面板顯示「賭倍%d」鈕
   (id0xbc4，>9 顯示「賭倍+」，0x446a27)；點擊耗 1 卷、連用+1、
   下局下注 preset(0x48bb6c)=bet+net（籌碼局即時扣款 0x447940，
   其餘局開局讀 preset）；不點則 preset/連用歸零。
   本實作接可變下注局（黑傑克/押寶/輪盤/喜巴拉/五條龍/大滿貫，
   皆有 0x48bb6c 引用證據）；固定基本額局（撿紅點/接龍/大老二/
   梭哈/擲雙骰）preset 無法套用，不顯示按鈕（列未解）。
   按鈕位置為呈現適配（原面板 180x145 於 y230，鈕在面板右下）。 */
var couponUses=0,couponPreset=null,couponOffered=false,couponToken=0; /* var：rpg4 存檔共用 */ /* 0x48ba30 / 0x48bb6c */
function couponBetOf(game){
  try{
    if(game===9)return bj.seats[2].bet;
    if(game===8)return roul.bets.reduce((a,b)=>a+(b.amt||0),0);
    if(game===2)return Object.values(yabao.bets).reduce((a,b)=>a+b,0);
    if(game===3||game===4||game===5)return dice2p.bet;
  }catch(e){}
  return 0;
}
function couponSettle(game,net,mode){
  const inSeries=mode==='series'||(seriesState&&seriesState.inMatch);
  const inRpg=!inSeries&&mode&&String(mode).startsWith('rpg')&&mode!=='rpg-exam';
  if(!inSeries&&!inRpg){couponUses=0;couponPreset=null;couponOffered=false;return;}
  const bet=couponBetOf(game);
  const coupons=inSeries?(seriesState?seriesState.coupons:0):rpg.coupons;
  const token=++couponToken; /* 本次結算令牌：舊timeout不得在新局/新結算加鈕 */
  if(!(Number.isFinite(net)&&Number.isFinite(bet)&&net>0&&bet>0&&coupons>0&&couponUses<6&&net<=bet*10)){
    couponUses=0;couponPreset=null;couponOffered=false;
    document.querySelectorAll('button.hot[data-coupon],.coupon-face').forEach(b=>b.remove());
    return; /* 不符合：preset/連用歸零，殘留舊鈕一併移除 */
  }
  couponOffered=true;
  const expect={9:'bj',8:'roulette',2:'yabao'}[game]||('dice2p'+game);
  setTimeout(()=>{
    if(token!==couponToken||screenName!==expect)return;
    const gst=game===9?bj:game===8?roul:game===2?yabao:dice2p;
    if(!gst||gst.phase!=='settle')return;
    if(document.querySelector('button.hot[data-coupon]'))return;
    const label=coupons>9?'賭倍+':'賭倍'+coupons;
    /* 可見鈕面（hot 本身透明）：原面板鈕文字「賭倍%d」0x446a73 */
    /* game15整合：A去自創黃框樣式 + C coupon-face/防雙耗卷 + D正黑體 */
    const face=rect(470,330,120,44,'rgba(0,0,0,.55)');face.classList.add('coupon-face');
    face.style.border='1px solid #8a6d2f';face.style.borderRadius='4px';
    const ft=txt(470,341,label,{size:17,w:120,align:'center',color:COL_YEL,real:true,lh:1.2});
    ft.classList.add('coupon-face');
    let couponClicked=false;
    const b=hot(470,330,120,44,label,()=>{
      if(couponClicked)return;couponClicked=true; /* 畫布+豎版雙觸發只耗1卷 */
      if(inSeries)seriesState.coupons=Math.max(0,seriesState.coupons-1);
      else rpg.coupons=Math.max(0,(rpg.coupons||0)-1);
      couponUses++;couponOffered=false;couponPreset={game,amount:bet+net,ctx:inSeries?'series':'rpg'};
      sfx('chipdrop');b.remove();face.remove();ft.remove();buildTouch();
    },{touchOrder:95,touchClass:'tb-coupon',
       touchLabel:label+'（下局下注 '+fmt(bet+net)+'）',
       hover:on=>face.style.background=on?'rgba(0,0,0,.78)':'rgba(0,0,0,.55)'}); /* 整合：hover與A去黃框底色一致 */
    b.dataset.coupon='1';buildTouch();
  },60);
}
function couponTake(game,mode){
  const ctx=mode==='series'?'series':mode&&String(mode).startsWith('rpg')?'rpg':'leisure';
  if(couponOffered&&!couponPreset){couponUses=0;couponOffered=false;}
  if(couponPreset&&couponPreset.game===game&&couponPreset.ctx===ctx){
    const amt=couponPreset.amount;couponPreset=null;return amt;}
  if(couponPreset&&(couponPreset.ctx!==ctx||couponPreset.game!==game)){
    couponPreset=null;couponUses=0;couponOffered=false;} /* preset只供下一局同賭局，換局/換模式即失效不殘留 */
  return 0;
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
function chipSelector(state,render,noTouch){
  const row=chipRow(state.denom); /* 面額50/2000/10000等無CHIP_ROWS格序，依chipval列序 */
  sprite('chips',300,418,30,30,row*30,390);
  goldTxt(296,450,CHIP_LABELS[row],{size:11,w:38,align:'center'});
  txt(334,428,fmt(state.denom),{size:14,w:38,fit:true,color:'#ffe680'}); /* game16 A：大面額文字縮入熱區(295..375)內，全字可點 */
  hot(295,414,80,58,'籌碼'+state.denom,()=>{
    if(state.phase&&state.phase!=='bet')return; /* 開球/開盅/結算中不可換面額 */
    const ds=state.denoms||CHIP_DENOMS;state.denom=ds[(ds.indexOf(state.denom)+1)%ds.length];sfx('chipdrop');render();
  },{disabled:!!state.phase&&state.phase!=='bet',noTouch:!!noTouch,
     touchLabel:'籌碼'+fmt(state.denom)+'（切換）',touchOrder:-10});
}
/* game13 D：豎版大骰（使用者追加大牌同理）——原骰面34邏輯px在豎版
   縮放後僅約15px看不清點數；豎版改52px、間距56置中完整露出，
   桌機/橫版維持原34px原座標間距。 */
function drawDiceRow(dice,cx,y,step0){
  if(!dice)return;
  const portrait=innerHeight>innerWidth;
  const size=portrait?52:34,step=portrait?56:(step0||38);
  const x0=cx-(dice.length*step)/2+(step-size)/2;
  dice.forEach((d,i)=>sprite('dices2',x0+i*step,y,size,size,
    (d-1)*size,size*6));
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
  if(!roul.denoms.length)roul.denoms=[roul.denom]; /* game16 A：maxBet<100時面額表不空 */
  const rPreset=couponTake(8,mode); /* 賭倍 preset 作籌碼面額（適配） */
  if(rPreset>0)roul.denom=Math.min(rPreset,maxBet);
  if(!roul.denoms.includes(roul.denom))roul.denoms.push(roul.denom);
  roul.denoms.sort((a,b)=>a-b);
  sceneMusic(6);voice('ru1-bet');renderRoulette();
}
function roulNumbersAt(x,y){
  /* 號碼區幾何：0/00欄 x36-86；12欄 x86-566（欄寬40）；2to1欄 x566-606；
     三列 y38-202（列高54.67），列號碼上3c+3/中3c+2/下3c+1（桌布原圖） */
  const rowH=164/3,row=Math.min(2,Math.max(0,Math.floor((y-38)/rowH)));
  const rowFrac=(y-38)%rowH; /* game17 F：貼邊只含相鄰一列（改前三列全含，產生8號碼非法組合） */
  const rows=(rowFrac<10?[row-1,row]:rowFrac>rowH-10?[row,row+1]:[row])
    .filter(r=>r>=0&&r<=2);
  if(x>=566)return{kind:'column',rows:[row],label:'2 to 1'};
  if(x<86){
    /* game18 A2：0/00與1/2/3交界只產生合法組合。改前交界產生
       {0,00,2}、{0,00,2,3}等HELP08範例不存在的組合；改交界
       三角注{00,2,3}/{0,1,2}、貼邊分注{00,3}/{0,2}/{0,1}。 */
    if(x>76){
      if(rows.length===2)
        return{kind:'numbers',nums:rows[0]===0?[37,2,3]:[0,1,2]};
      return{kind:'numbers',nums:[row===0?37:0,3-row]};
    }
    const nums=new Set();
    rows.forEach(r=>nums.add(r===0?37:0)); /* 37=00（handler 0x453b96 cmp 0x25） */
    if(y>110&&y<130){nums.add(0);nums.add(37);}
    return{kind:'numbers',nums:[...nums].sort((a,b)=>a-b)};
  }
  const col=Math.min(11,Math.floor((x-86)/40));
  const frac=(x-86)%40;
  const cols=frac<10?[col-1,col]:frac>30?[col,col+1]:[col];
  const nums=new Set();
  /* game18 A2 HELP08-4/5：底邊街注（7,8,9三號一賠十二）與
     底邊欄界六線注（1-6六號一賠六）改前幾何產生不出來；
     號碼區底邊10px作街/六線注區（幾何推定，賠率照HELP）。 */
  const useRows=y>=192?[0,1,2]:rows;
  cols.filter(c=>c>=0&&c<=11).forEach(c=>useRows.forEach(r=>nums.add(3*c+3-r)));
  /* game18 A2：左緣交界三角注{00,2,3}/{0,1,2}，底邊街注
     不混入0/00（改前產生{0,00,2,3}、{0,1,2,3}非法組合） */
  if(col===0&&frac<10&&y<192)
    nums.add(rows.length===2?(rows[0]===0?37:0):(row===0?37:0));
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
  /* game15 D：ro_btn 圖示下自加開球/清除字移除改停留提示 */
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
  hot(364,419,27,41,roul.phase==='settle'?STR(1079):'開球',()=>{
    if(roul.phase==='settle'){const m=window._evMatch; /* game16 A：事件結算繼續回事件，改前繞過again */
      if(m&&m.game===8&&window._rpgExit)return window._rpgExit.fn();
      if(m&&m.game===8&&roul.back)return roul.back();
      return startRoulette(roul.mode,roul.opts);}
    if(roul.phase!=='bet')return;
    const stake0=roul.bets.reduce((s,b)=>s+b.amt,0);
    if(stake0<roul.minBet){
      roul.msg=stake0===0?STR(1037):STR(1020);return renderRoulette();}
    roulSpin();
  },{tip:roul.phase==='settle'?STR(1079):'開球',hover:on=>spinBtn.style.backgroundPosition='0 '+(on?-41:0)+'px'});
  hot(391,419,27,41,'清除下注',()=>{
    if(roul.phase!=='bet')return;
    gambleAdd(roul,roul.bets.reduce((s,b)=>s+b.amt,0));
    roul.bets=[];roul.msg='';renderRoulette();
  },{tip:'清除下注',
     hover:on=>clearBtn.style.backgroundPosition='0 '+(on?-123:-82)+'px',
     touchRole:'secondary',touchOrder:1}); /* game13 D：清除下注中下，離開左下 */
  hot(590,405,45,70,'離開賭桌',()=>{
    if(roul.phase==='spin')return; /* 開球中離桌清計時器會卡死且下注遺失 */
    if(roul.phase==='bet')gambleAdd(roul,roul.bets.reduce((s,b)=>s+b.amt,0));
    if(roul.back)roul.back();else if(window._rpgExit)window._rpgExit.fn();else showLeisure(); /* game16 A：事件離桌同步現金回事件，改前回大廳事件卡死 */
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
    const back=roul.bets.reduce((s,b)=>s+Math.floor(b.amt*roulWin(b,roul.result)),0); /* game17 F：返還取整，現金不小數 */
    gambleAdd(roul,back);roul.net=back-stake;roul.phase='settle';
    if(window.rpgSettle)rpgSettle(8,roul.net,roul.mode);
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
  if(!yabao.denoms.length)yabao.denoms=[yabao.denom]; /* game16 A：同輪盤 */
  const yPreset=couponTake(2,mode); /* 賭倍 preset 作籌碼面額（適配） */
  if(yPreset>0)yabao.denom=Math.min(yPreset,maxBet);
  if(!yabao.denoms.includes(yabao.denom))yabao.denoms.push(yabao.denom);
  yabao.denoms.sort((a,b)=>a-b);
  sceneMusic(6);voice('yb1-bet');renderYabao();
}
function yabaoNet(bet,dice){ /* 回傳淨利倍數 */
  const total=dice[0]+dice[1]+dice[2];
  const triple=dice[0]===dice[1]&&dice[1]===dice[2];
  if(bet.kind==='triple')return triple&&dice[0]===bet.n?100:-1;
  if(triple&&bet.kind==='num')return -1;
  /* game19 A HELP02-2五：出豹子押中大/小/單/雙照賠、押點數輸。
     改前大/小/單/雙不論總點全賠（111押大/雙亦贏），改照總點判定：
     111小/單、666大/雙，範例二結果不變。 */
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
    drawDiceRow(yabao.dice,320,innerHeight>innerWidth?82:92,36);
  }
  if(yabao.msg)txt(120,368,yabao.msg,{size:16,w:400,align:'center',color:'#ffe680'});
  chipSelector(yabao,renderYabao);
  YB_AREAS.forEach((a,i)=>{
    hot(a.x,a.y,a.w,a.h,'押'+YB_LABEL(a),()=>{
      if(yabao.phase!=='bet')return;
      if(gambleCash(yabao)<yabao.denom){yabao.msg='哎呀，錢不夠！';return renderYabao();}
      if(Object.values(yabao.bets).reduce((s,v)=>s+v,0)+yabao.denom>yabao.maxBet){
        yabao.msg=STR(1019);return renderYabao();} /* 總注封頂 */
      gambleAdd(yabao,-yabao.denom);yabao.bets[i]=(yabao.bets[i]||0)+yabao.denom;
      yabao.msg='押 '+fmt(Object.values(yabao.bets).reduce((s,v)=>s+v,0));
      sfx('chipdrop');renderYabao();
    },{touchOrder:i,disabled:yabao.phase!=='bet'});
  });
  const go=sprite('go',368,422,46,35,0,70);
  hot(368,422,46,35,yabao.phase==='settle'?STR(1079):'開盅',()=>{
    if(yabao.phase==='settle'){const m=window._evMatch; /* game16 A：事件結算繼續回事件 */
      if(m&&m.game===2&&window._rpgExit)return window._rpgExit.fn();
      if(m&&m.game===2&&yabao.back)return yabao.back();
      return startYabao(yabao.mode,yabao.opts);}
    if(yabao.phase!=='bet')return;
    const stake=Object.values(yabao.bets).reduce((s,v)=>s+v,0);
    if(stake<yabao.minBet){
      yabao.msg=stake===0?STR(1037):STR(1020);return renderYabao();}
    yabaoOpen(stake);
  },{tip:yabao.phase==='settle'?STR(1079):'開盅',hover:on=>go.style.backgroundPosition='0 '+(on?-35:0)+'px'});
  hot(420,422,60,40,'清除下注',()=>{
    if(yabao.phase!=='bet')return;
    gambleAdd(yabao,Object.values(yabao.bets).reduce((s,v)=>s+v,0));
    yabao.bets={};yabao.msg='';renderYabao();
  },{touchRole:'secondary',touchOrder:1}); /* game13 D：清除下注中下 */
  hot(590,405,45,70,'離開賭桌',()=>{
    if(yabao.phase==='open')return; /* 開盅中離桌清計時器會卡死且下注遺失 */
    if(yabao.phase==='bet')
      gambleAdd(yabao,Object.values(yabao.bets).reduce((s,v)=>s+v,0));
    if(yabao.back)yabao.back();else if(window._rpgExit)window._rpgExit.fn();else showLeisure(); /* game16 A：事件離桌回事件 */
  },{disabled:yabao.phase==='open',
     onRight:()=>{if(yabao.phase!=='open')showHelp(2,renderYabao);},
     touchRightLabel:'玩法說明',touchOrder:0});
  buildTouch();
}
function yabaoOpen(stake){
  yabao.phase='open';sfx('dicesh');
  /* game19 D：改前voice('yb1-open')立刻被同tick sfx('dicesh')單通道
     切掉；先骰聲、450ms後語音（時機適配推定），結算逐骰語音在
     約990ms後不重疊。raw timer+畫面守衛：tick重繪clearScreen會清
     after()計時器，離桌/換畫面則不補播 */
  setTimeout(()=>{if(screenName==='yabao'&&yabao&&yabao.phase==='open')
    voice('yb1-open');},450);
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
    if(window.rpgSettle)rpgSettle(2,net,yabao.mode);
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
  if(gambleCash(soli)<soli.base)
    return msgBox(STR(1017),soli.back||(soli.mode==='rpg'?showTown:showLeisure)); /* game17 F：RPG無back不落入休閒大廳 */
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
  if(soli.phase!=='play'||soli.turn!==player||
     !soli.hands[player].includes(card))return;
  const hand=soli.hands[player];
  hand.splice(hand.indexOf(card),1);
  if(!soli.rows[card.s])soli.rows[card.s]=[7,7];
  else if(card.r<soli.rows[card.s][0])soli.rows[card.s][0]=card.r;
  else soli.rows[card.s][1]=card.r;
  soli.first=false;soli.lastPlayed[player]=card;sfx('pokdraw');
  soliAdvance(player);
}
function soliCover(player,card){
  if(soli.phase!=='play'||soli.turn!==player||
     !soli.hands[player].includes(card))return;
  const hand=soli.hands[player];
  hand.splice(hand.indexOf(card),1);
  soli.covered[player].push(card);soli.firstCoverDone=true;sfx('pokdraw');
  soliAdvance(player);
}
function soliAdvance(player){
  if(soli.hands[player].length===0&&!soli.finishOrder.includes(player))
    soli.finishOrder.push(player);
  if(soli.hands.every(h=>h.length===0))return soliSettle();
  /* 已出完者跳過：改前輪到空手玩家時 AI 蓋 undefined 牌/真人卡死 */
  do{soli.turn=(soli.turn+1)%4;}while(soli.hands[soli.turn].length===0);
  renderSoli();
  /* AI排程統一由render守衛，避免HELP返回後重複/遺失 */
}
function soliAiTurn(){ /* AI推定：打最小可打牌；無牌蓋最大點數牌 */
  if(!soli||soli.phase!=='play'||soli.turn===0)return;
  const p=soli.turn,hand=soli.hands[p];if(!hand.length)return;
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
  if(!soli.firstCoverDone&&card.r===1&&hand.some(c=>c.r!==1)){
    soli.msg='第一張蓋牌不得為A';return renderSoli();} /* game17 F：手牌只剩A時可蓋，不卡死（同AI保底） */
  soli.msg='';soliCover(0,card);
}
function soliSettle(){
  if(soli.phase==='settle')return; /* game16 A：結算重入防重複派彩 */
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
  let net=0;const notes=[];const notePp=[]; /* game18 A2：封底修正玩家列用 */
  const superCount=rank.slice(1).filter(pp=>scores[pp]>=50).length;
  rank.slice(1).forEach(pp=>{
    /* 超級並列大頭：失分50以上者不只一家時皆以大頭計（HELP12-3五a） */
    let pay=soli.base*(scores[pp]>=50&&superCount>1?3:heads[pp]);
    if(scores[pp]>=50)pay*=2; /* 超級輸額加倍 */
    if(tuoshou7)pay*=4; /* 脫手加倍外再加倍（即加四倍） */
    else if(tuoshou)pay*=2; /* 脫手加倍 */
    if(fourK)pay*=2; /* 四張K輸額加倍（與超級疊加推定） */
    if(pp===0)net-=pay;else if(winner===0)net+=pay;
    notes.push(names[pp]+'失分'+scores[pp]+'輸'+fmt(pay));notePp.push(pp);
  });
  const before=gambleCash(soli);
  gambleAdd(soli,net);
  if(gambleCash(soli)<0)gambleAdd(soli,-gambleCash(soli)); /* 現金不為負 */
  const actual=gambleCash(soli)-before;
  soli.net=actual;soli.winner=winner;
  if(window.rpgSettle)rpgSettle(12,actual,soli.mode);
  soli.msg=(fourK?'獨得四張K　':'')+
    (winner===0?'優勝':'優勝 '+names[winner])+
    '　'+(actual>0?'贏 '+fmt(actual):actual<0?'輸 '+fmt(-actual):'平手');
  /* game18 A2：現金封底時玩家失分列顯示實扣，改前顯示理論
     pay與msg實際輸額不一致。 */
  if(actual!==net){const ni=notePp.indexOf(0);
    if(ni>=0)notes[ni]=names[0]+'失分'+scores[0]+'輸'+fmt(-actual);}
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
  /* game15 D：左右牌背旋轉後改前 bbox 左 -12、右 652 被邊切，
     內移完整露出（同大老二） */
  soli.hands[3].forEach((c,i)=>{
    const e=sprite('pokerbk',13,40+i*17,71,96,0,960);e.style.transform='rotate(90deg)';});
  soli.hands[1].forEach((c,i)=>{
    const e=sprite('pokerbk',556,40+i*17,71,96,0,960);e.style.transform='rotate(90deg)';});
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
  /* game15 D：結算 notes/msg 移至按鈕列（y352）上方，不再與
     再來一局/回大廳鈕重疊（改前 msg y368 壓在鈕上） */
  if(soli.phase==='settle'&&soli.notes)
    txt(70,300,soli.notes,{size:14,w:500,align:'center',fit:true,lh:1.2});
  if(soli.msg)ngMsg(soli.msg,soli.phase==='settle'?324:368);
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
    visibleHot(270,352,100,44,STR(1079),()=>ngNext(soli,12,()=>startSoli(soli.mode,soli)),{touchRole:'primary',tip:STR(1079)});
    visibleHot(380,352,100,44,soli.back?'回場所':'回大廳',
      ()=>soli.back?soli.back():showLeisure());
  }
  if(soli.phase==='play'&&soli.turn!==0)aiLater(soli,dealDelay(500),soliAiTurn) /* game19 D：FastDispatch加速AI推進 */;
  hot(590,405,45,70,'離開賭桌',()=>soli.back?soli.back():showLeisure(),
    {noTouch:soli.phase==='settle',
     onRight:()=>showHelp(12,renderSoli),
     touchRightLabel:soli.phase==='settle'?undefined:'玩法說明'});
  /* game13 D：結算已有回場所/回大廳，大按鈕列不重複 */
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
    last:'',msg:'各人下注基本額 '+fmt(o.base)+'，輪流擲雙骰',net:0,results:null,paid0:o.base}); /* game16 A：追蹤實際已付 */
  if(g4Cash(dice13)<o.base)return msgBox(STR(1017),o.back);
  dice13.cash0=g4Cash(dice13); /* game18 A：結算 net 實際變化基準 */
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
  if(p===0&&edi>0)edi=Math.min(edi,Math.max(0,g4Cash(st))); /* game16 A：現金不足添籌只添實付，改前pot/putIn全額入帳造錢 */
  st.pot+=edi;st.putIn[p]+=edi;
  if(p===0&&edi!==0){g4Add(st,-edi);st.paid0+=edi;}
  st.last=G4_NAMES[p]+' 擲出 '+dice[0]+'+'+dice[1]+'='+sum+'　'+label+
    (edi>0?'　添 '+fmt(edi):edi<0?'　拿 '+fmt(-edi):'');
  return label;
}
function d13Settle(){
  const st=dice13;if(st.phase==='settle')return; /* game16 A：結算重入防重複取pot */
  st.phase='settle';
  const alive=st.active.findIndex(a=>a);
  st.results=st.putIn.map((v,i)=>i===alive?st.pot-v:-v); /* 0x45a960 */
  if(alive===0&&st.pot>0)g4Add(st,st.pot); /* 存活者取回桌中餘額 */
  if(g4Cash(st)<0)g4Add(st,-g4Cash(st)); /* 雙添扣款使現金為負時封底 */
  /* game18 A：net 以實際現金變化計（封底時與理論 results 不同，
     rpgSettle 統計/結算訊息須與現金一致）；cash0 於開局記錄 */
  st.net=(st.cash0!=null)?g4Cash(st)-st.cash0:st.results[0];
  if(window.rpgSettle)rpgSettle(13,st.net,st.mode);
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
    /* CHAT13 狀況泡泡：擲出7/9/10/11點（section0-3，0x4487b0） */
    if(window.chatBubble){const sec={7:0,9:1,10:2,11:3}[st.dice[0]+st.dice[1]];
      /* game19 D：泡泡延至700ms不切掉dicedrop/結算音效（改前50ms）；
         畫面守衛防快速離桌後泡泡出現在新畫面 */
      if(sec!=null)setTimeout(()=>{if(screenName==='dice13')
        window.chatBubble(13,sec,p%6,120+p*110,60);},700);}
    const aliveCount=st.active.filter(a=>a).length;
    if(aliveCount<=1||st.pot<=0)return d13Settle();
    st.phase='play';
    do{st.turn=(st.turn+1)%4;}while(!st.active[st.turn]);
    renderDice13(); /* AI排程由render守衛，HELP返回不遺失 */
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
  drawDiceRow(st.dice,320,innerHeight>innerWidth?204:215,40); /* 骰面原圖，座標推定 */
  if(st.last)txt(70,306,st.last,{size:16,w:500,align:'center',color:'#fff'});
  txt(70,330,st.msg,{size:15,w:500,align:'center',color:'#ffe680'});
  if(st.phase==='settle'&&st.results)
    txt(70,282,st.results.map((v,i)=>G4_NAMES[i]+' '+(v>=0?'+':'')+fmt(v)).join('　'),
      {size:14,w:500,align:'center'});
  const go=sprite('go',368,422,46,35,0,70);
  hot(368,422,46,35,st.phase==='settle'?STR(1079):'擲骰',()=>{
    if(st.phase==='settle')return ngNext(st,13,()=>startDice13(st.mode,st)); /* game16 A：事件結算繼續回事件 */
    if(st.phase==='play'&&st.turn===0)d13Roll(0);
  },{disabled:st.phase==='rolling'||(st.phase==='play'&&st.turn!==0),
     tip:st.phase==='settle'?STR(1079):'擲骰',hover:on=>go.style.backgroundPosition='0 '+(on?-35:0)+'px'});
  hot(590,405,45,70,'離開賭桌',()=>{
    if(st.phase==='rolling')return; /* 擲骰中離桌清計時器會卡死 */
    if(st.phase!=='settle')g4Add(st,Math.max(0,st.paid0)); /* game16 A：退實際已付，改前putIn為負時離桌反扣款、添籌不足時多退 */
    st.back();
  },{disabled:st.phase==='rolling',
     onRight:()=>{if(st.phase!=='rolling')showHelp(13,renderDice13);},
     touchRightLabel:'玩法說明'});
  if(st.phase==='play'&&st.turn!==0)
    aiLater(st,750,()=>d13Roll(st.turn));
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
  if(g4Cash(red0)<red0.base)return msgBox(STR(1017),red0.back);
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
  const st=red0;if(st.phase==='settle')return; /* game16 A：結算重入防重複扣款 */
  st.phase='settle';
  st.scores=st.captured.map(cs=>cs.reduce((s,c)=>s+r0Score(c),0));
  const due=(st.scores[0]-55)*st.base; /* HELP00-3 */
  const before=g4Cash(st);
  g4Add(st,due);
  if(g4Cash(st)<0)g4Add(st,-g4Cash(st)); /* 現金不為負，顯示實扣 */
  st.net=g4Cash(st)-before;
  if(window.rpgSettle)rpgSettle(0,st.net,st.mode);
  st.msg='結算　'+st.scores.map((v,i)=>G4_NAMES[i]+v+'分').join('　')+
    '　'+(st.net>0?'贏 '+fmt(st.net):st.net<0?'輸 '+fmt(-st.net):'平手');
  sfx(st.net>0?'win':st.net<0?'lose':'push');
  renderRed0();
  if(st.onSettle){const f=st.onSettle;st.onSettle=null;
    visibleHot(270,352,100,44,'繼續',()=>f(st.net),{touchRole:'primary'});buildTouch();}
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
  /* game15 D：左右牌背內移不被邊切（同大老二/接龍） */
  st.hands[1].forEach((c,i)=>{const e=sprite('pokerbk',556,120+i*17,71,96,0,960);
    e.style.transform='rotate(90deg)';});
  st.hands[3].forEach((c,i)=>{const e=sprite('pokerbk',13,120+i*17,71,96,0,960);
    e.style.transform='rotate(90deg)';});
  /* 桌面牌與餘牌（座標推定） */
  if(st.stock.length){sprite('pokerbk',120,150,71,96,0,960);
    txt(120,250,'餘'+st.stock.length+'張',{size:13,w:71,align:'center'});}
  const perRow=st.table.length>12?9:6; /* game17 F：桌面牌多時改9張一列，不溢出壓訊息列 */
  st.table.forEach((c,i)=>{
    cardEl(c,215+(i%perRow)*(perRow===9?24:36),132+Math.floor(i/perRow)*44,false);
  });
  if(st.last)txt(70,302,st.last,{size:14,w:500,align:'center',fit:true,lh:1.2});
  if(st.msg)ngMsg(st.msg,326); /* game15 D：msg 不再壓結算鈕 */
  const hand=st.hands[0];
  hand.forEach((c,i)=>{
    const x=320-(hand.length*36)/2+i*36-18;
    cardEl(c,x,272,false);
    hot(x,272,36,96,G4_SUIT[c.s]+g4RankName(c.r),()=>{
      if(st.phase==='play'&&st.turn===0)r0Play(0,c);
    },{disabled:st.phase!=='play'||st.turn!==0,noTouch:true});
  });
  if(st.phase==='settle'&&!st.onSettle)
    visibleHot(270,352,100,44,STR(1079),()=>ngNext(st,0,()=>startRed0(st.mode,
      Object.assign({},st,{dealer:(st.dealer+1)%4}))),{touchRole:'primary',tip:STR(1079)}); /* 換下一家發牌 HELP00-3 */
  if(st.phase==='play'&&st.turn!==0)aiLater(st,dealDelay(650),r0AiTurn) /* game19 D：FastDispatch加速AI推進 */;
  g4LeaveHot(st,0,renderRed0,()=>{ /* game16 A：事件結算後離桌走onSettle回事件，改前back回城鎮繞過事件 */
    if(st.phase==='settle'&&st.onSettle){const f=st.onSettle;st.onSettle=null;st.back=()=>f(st.net);}});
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
  if(!show11.denoms.length)show11.denoms=[o.base]; /* base>maxBet時面額表不空 */
  if(g4Cash(show11)<o.base)return msgBox(STR(1017),o.back);
  g4Add(show11,-o.base);
  sceneMusic(6);sfx('pokwash');
  s11NewRound(true);renderShow11();
  /* AI排程統一由render守衛，避免HELP返回後重複/遺失 */
}
function s11FaceKey(cards){ /* 明牌牌力：同花可能視同同花類（HELP11-3範例丁） */
  const ev=s11Eval(cards);
  if(cards.length>=4&&cards.every(c=>c.s===cards[0].s)&&ev.cat<5)
    /* game19 A：範例為第五張發完四張明牌同花順可能才最大，
       改前三張明牌同花即壓過對子說話（推定明標） */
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
  /* game18 A2 HELP11-3範例：8一對最大由「黑桃8說話」，說話牌
     為形成牌面最大之牌（對子/三條取該組最大花色），改前一律
     取最高點牌（持8對+A誤報A說話，語音亦錯）。 */
  const faceCards=st.hands[st.speaker].slice(1);
  const faceCnt={};faceCards.forEach(c=>faceCnt[c.r]=(faceCnt[c.r]||0)+1);
  const face=faceCards.slice().sort((a,b)=>
    (faceCnt[b.r]-faceCnt[a.r])||(s11Val(b.r)-s11Val(a.r))||(b.s-a.s))[0];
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
    if(action==='raise'&&(target>st.maxBet||target<=st.currentBet||
      st.committed[p]+(target-st.roundBet[p])>st.maxBet))return;
    const pay=Math.max(0,target-st.roundBet[p]);
    if(p===0&&pay>g4Cash(st))return; /* 函式層現金守衛 */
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
  if(strength>=6&&cap>toCall&&st.currentBet+st.base<=st.maxBet&&
     st.committed[p]+(st.currentBet+st.base-st.roundBet[p])<=st.maxBet&&Math.random()<0.7)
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
  const st=show11;if(st.phase==='settle')return; /* game16 A：結算重入防重複取pot */
  st.phase='settle';st.winner=winner;
  if(winner===0)g4Add(st,st.pot);
  st.net=(winner===0?st.pot:0)-st.committed[0];
  if(window.rpgSettle)rpgSettle(11,st.net,st.mode);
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
  if(st.msg)ngMsg(st.msg,326); /* game15 D：改前 y380 壓結算鈕/HUD */
  const myTurn=st.phase==='bet'&&st.turn===0;
  const toCall=st.currentBet-st.roundBet[0];
  const f1=sprite('follow',364,419,27,41,0,164);
  const f2=sprite('follow',391,419,27,41,82,164);
  /* game15 D：follow 圖示下自加跟注/不跟字移除改停留提示 */
  hot(364,419,27,41,toCall>0?'跟注':'Pass',()=>{
    if(!myTurn)return;
    if(toCall>g4Cash(st)){st.msg=STR(1017);return renderShow11();}
    s11Act(0,toCall>0?'call':'pass');
  },{disabled:!myTurn,touchRole:'primary',noTouch:st.phase==='settle',
     tip:toCall>0?'跟注':'過牌（Pass）',
     touchLabel:toCall>0?'跟注 '+fmt(toCall):'過牌（Pass）',
     hover:on=>f1.style.backgroundPosition='0 '+(on?-41:0)+'px'});
  hot(391,419,27,41,'不跟',()=>{if(myTurn)s11Act(0,'fold');},
    {disabled:!myTurn||toCall===0,touchRole:'back',touchOrder:1,
     tip:'不跟',noTouch:st.phase==='settle',
     hover:on=>f2.style.backgroundPosition='0 '+(on?-123:-82)+'px'});
  hot(424,422,76,40,'加注'+fmt(st.denom),()=>{
    if(!myTurn)return;
    const target=st.currentBet+st.denom;
    if(target>st.maxBet){st.msg=STR(1019);return renderShow11();}
    if(st.committed[0]+(target-st.roundBet[0])>st.maxBet){st.msg=STR(1019);return renderShow11();} /* game16 A：累計上限點擊有訊息，改前s11Act靜默return死點擊 */
    if(g4Cash(st)<target-st.roundBet[0]){st.msg=STR(1017);return renderShow11();}
    s11Act(0,'raise',target);
  },{disabled:!myTurn,touchOrder:10,noTouch:st.phase==='settle'});
  /* game13 D：梭哈結算大按鈕只留再來一局/離開/籌碼/說明 */
  sprite('chips',300,418,30,30,chipRow(st.denom)*30,390);
  txt(334,428,fmt(st.denom),{size:14,color:'#ffe680'});
  hot(295,414,64,58,'籌碼'+st.denom,()=>{ /* 面額切換推定操作 */
    const i=st.denoms.indexOf(st.denom);
    st.denom=st.denoms[(i+1)%st.denoms.length];sfx('chipdrop');renderShow11();
  },{touchLabel:'籌碼'+fmt(st.denom)+'（切換）',touchOrder:9});
  if(st.phase==='settle')
    visibleHot(270,352,100,44,STR(1079),()=>ngNext(st,11,()=>startShow11(st.mode,st)),{touchRole:'primary',tip:STR(1079)});
  if(st.phase==='bet'&&st.turn!==0)aiLater(st,dealDelay(800),s11AiTurn) /* game19 D：FastDispatch加速AI推進 */;
  g4LeaveHot(st,11,renderShow11,()=>{
    if(st.phase!=='settle'&&!st.folded[0])g4Add(st,st.committed[0]); /* game16 A：已不跟者離桌不退注，改前fold後離桌全額退回漏洞 */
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
      hint:big2.over?big2.msg:(big2.turn===0?'點大牌選牌／取消':'等待其他玩家…（可先選牌）'),
      /* game15 D：結算大牌提示顯示結算文字，不再寫等待玩家 */
      cards:big2.hands[0],selected:big2.selected,
      onTap:i=>{big2.selected.has(i)?big2.selected.delete(i):big2.selected.add(i);
        renderBig2();}};
  });
  PortraitCards.register('soli',()=>{
    if(!soli||!soli.hands[0].length)return null;
    const myTurn=soli.phase==='play'&&soli.turn===0;
    return {title:'接龍・你的手牌（'+soli.hands[0].length+'張）',
      hint:soli.phase==='settle'?soli.msg:(myTurn?'點大牌出牌／蓋牌':'等待其他玩家…'),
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
      hint:red0.phase==='settle'?red0.msg:(myTurn?'點大牌打牌':'等待其他玩家…'),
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

/* ---------- game13 A區新賭局：喜巴拉(3)／五條龍(4)／大滿貫(5) ----------
   證據（g2k.exe 靜態反組譯，原版絕未執行；handler 表 0x479318 起
   17 局：3=0x423b40、4=0x41b3a0、5=0x408880）：
   共通二人對戰、下注後擲骰比大小、贏家淨得下注額、輸家淨失下注額、
   平手 0（共用結算 0x448150(ctx,net,bet)：現金 += net、勝負和統計、
   訊息字串 2005贏了/2007輸了/1021沒輸沒贏；結算音效索引依
   net/minBet：>=15→15、>0→16、0→17、<0→18、<=-15→19，
   本實作對應 winbig/win/push/lose/losebig 推定）。
   下注：bet 預設 0，擲骰時若 bet=0 取前局下注（無則場所最小注
   B2+0x28）並以場所最大注 B2+0x2c 封頂（0x408aac/0x423d74/0x41b685）；
   下注區按鈕開籌碼選擇器增減 bet（0x447710）。場所 min/max 來自
   gbdata 場所賭局表（rpg4.js B4 轉錄），事件 fields[11]/[12] 同理。
   按鈕座標：喜巴拉/五條龍 擲骰(300,150,115,100) id0x7d1、
   下注(420,200,100,130) id0x7d2；大滿貫 擲骰(350,100,70,70)、
   下注(350,180,170,80)。點數/牌型文字：對手(275,43)或(270,46)、
   玩家(365,443)或(360,446)。桌布 TAB03/TAB04/TAB05 場所變體。
   大滿貫 HELP05：各擲六顆、總和大者勝（0x408c50：玩家骰
   0x4802c8、對手骰 0x480280，各六顆 rand6、和比較、net=±bet/0）。
   喜巴拉 HELP03：各擲四顆；判定 0x424120 排序後：四顆同點=一色
   code3；三顆同點或四顆皆異=無效 code0（玩家須手動重擲、對手
   自動重擲至有效 0x423eb2）；其餘一對（兩對取大對）有效點數=
   另兩顆和 code1。結算 0x424200：先比 code（一色>有效）、
   同 code 比有效點數、一色比點數，net=±bet/0。顯示「一色」
   字串 0x4778a8（0x424030）。
   五條龍 HELP04：各擲五顆、每局最多三次、可選擇滿意確定；
   牌型判定 0x41bc20（降序排序後 rearrangement 使帶頭組在前）：
   1烏龍 2一對 3兩對 4三條 5順子 6葫蘆 7鐵支 8五條龍
   （名稱表 0x4781bc；HELP 稱四門、遊戲內顯示鐵支）；
   比較 0x41bdf0 先比牌型再逐顆比（帶頭組優先），net=sign*bet
   （0x41be40），勝者下一局先擲（0x4836c4）。玩家滿意詢問
   「這一擲的結果滿意嗎?」0x478240（0x41b990）；對手已確定且
   玩家領先自動確定、落後自動重擲、同分才詢問（0x41b972）。
   對手 AI 滿意判定（0x41bad1）：牌型>=三條確定；兩對以
   rand(50*擲次)>25 確定；其餘重擲；玩家已確定時領先確定、
   落後重擲（0x41bab8）；第三次強制確定。確定燈 d5lamp：
   玩家 x=355+27i y=437、對手 x=265+27i y=37（0x41b4e2）。
   未實作（列未解）：能力/作弊預置骰（0x408fb0/0x4243d0/0x41bfb0
   等與成功率 62/70/78/86% 判定、字串1038）、對手作弊預置、
   dice4/dice6/dice6sk FLC 動畫以骰面圖+音效適配、對手姓名
   （原版為場所人物，本實作顯示「另一家」HELP 用語推定）。 */
let dice2p=null;
const D2P_CFG={
  3:{n:4,table:'tab03',roll:[300,150,115,100],betBtn:[420,200,100,130],
     oppTxt:[275,43],plyTxt:[365,443]},
  4:{n:5,table:'tab04',roll:[300,150,115,100],betBtn:[420,200,100,130],
     oppTxt:[270,46],plyTxt:[360,446]},
  5:{n:6,table:'tab05',roll:[350,100,70,70],betBtn:[350,180,170,80],
     oppTxt:[275,43],plyTxt:[365,443]}};
const D4_TYPE=['','烏龍','一對','兩對','三條','順子','葫蘆','鐵支','五條龍'];
function d2pRollDice(n){return Array.from({length:n},
  ()=>1+Math.floor(Math.random()*6));}
function xibaEval(dice){ /* 0x424120：回傳 {code,point,dice(排序後)} */
  const d=dice.slice().sort((a,b)=>a-b);
  if(d[0]===d[3])return{code:3,point:d[0],dice:d}; /* 一色 */
  if(d[1]===d[3]||d[0]===d[2])return{code:0,point:0,dice:d}; /* 三同無效 */
  if(d[0]===d[1]&&d[2]===d[3])return{code:1,point:d[0]+d[1],dice:d}; /* game17 F：兩對取大對，點數=小對和（0x424120；改前取大對和灌水） */
  if(d[0]===d[1])return{code:1,point:d[2]+d[3],dice:d};
  if(d[1]===d[2])return{code:1,point:d[0]+d[3],dice:d};
  if(d[2]===d[3])return{code:1,point:d[0]+d[1],dice:d};
  return{code:0,point:0,dice:d}; /* 四異無效 */
}
function drgnEval(dice){ /* 0x41bc20：回傳 {type,key(帶頭優先降序)} */
  const d=dice.slice().sort((a,b)=>b-a);
  const counts={};d.forEach(v=>counts[v]=(counts[v]||0)+1);
  const groups=Object.entries(counts).map(([v,c])=>[c,+v])
    .sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
  const key=groups.flatMap(([c,v])=>Array(c).fill(v));
  let type;
  if(groups[0][0]===5)type=8;
  else if(groups[0][0]===4)type=7;
  else if(groups[0][0]===3&&groups[1][0]===2)type=6;
  else if(groups[0][0]===3)type=4;
  else if(groups[0][0]===2&&groups[1][0]===2)type=3;
  else if(groups[0][0]===2)type=2;
  else if(d[0]-d[4]===4)type=5; /* 順子 65432 或 54321 */
  else type=1;
  if(type===5)key.splice(0,key.length,...d);
  return{type,key};
}
function drgnCmp(a,b){ /* 0x41bdf0：牌型→逐顆 */
  if(a.type!==b.type)return a.type-b.type;
  for(let i=0;i<5;i++){const dd=a.key[i]-b.key[i];if(dd)return dd;}
  return 0;
}
function startDice2p(kind,mode,opts){
  opts=opts||{};
  const minBet=opts.minBet||100,maxBet=opts.maxBet||5000;
  const denoms=[50,100,500,1000,5000,10000,50000,100000,500000]
    .filter(v=>v<=maxBet);
  if(!denoms.includes(minBet))denoms.push(minBet);
  denoms.sort((a,b)=>a-b);
  const table=(opts.place!=null&&
    A(D2P_CFG[kind].table+'-'+String(opts.place).padStart(2,'0')))
    ?D2P_CFG[kind].table+'-'+String(opts.place).padStart(2,'0')
    :D2P_CFG[kind].table+'-23';
  dice2p={kind,mode:mode==='rpg'?'rpg':'leisure',minBet,maxBet,table,
    back:opts.back||null,
    opts:{minBet:opts.minBet,maxBet:opts.maxBet,back:opts.back||null,
      place:opts.place},
    phase:'bet',bet:0,prevBet:couponTake(kind,mode)||opts.prevBet||0,denom:minBet,denoms,
    plyDice:null,oppDice:null,plyEval:null,oppEval:null,
    round:0,plyDone:false,oppDone:false,first:opts.first||0,
    msg:'',net:0};
  sceneMusic(6);renderDice2p();
}
function d2pCash(){return gambleCash(dice2p);}
function d2pAddBet(){
  const st=dice2p;if(st.phase!=='bet')return;
  if(st.bet+st.denom>st.maxBet){st.msg=STR(1019);return renderDice2p();}
  if(st.bet+st.denom>d2pCash()){st.msg=STR(1017);return renderDice2p();}
  st.bet+=st.denom;st.msg='下注 '+fmt(st.bet);sfx('chipdrop');
  renderDice2p();
}
function d2pStartRoll(){
  const st=dice2p;
  if(st.phase==='settle'){ /* 繼續：事件回事件，休閒/場所再開一局保留前局下注與先擲者 */
    const m=window._evMatch;
    if(m&&m.game===st.kind&&st.back)return st.back(); /* game16 A：改前繞過事件again */
    return startDice2p(st.kind,st.mode,
      Object.assign({},st.opts,{prevBet:st.prevBet,first:st.first}));
  }
  if(st.phase!=='bet')return;
  if(st.bet===0)st.bet=Math.min(st.prevBet||st.minBet,st.maxBet,
    Math.max(st.minBet,d2pCash()));
  if(st.bet<st.minBet){st.msg=STR(1020);return renderDice2p();}
  /* game19 A：面額可切至50，改前下注50<最小注100仍可擲骰；
     bet=0自動取前局/最小注原版行為保留，0<bet<min擋下 */
  if(st.bet>d2pCash()){st.msg=STR(1017);return renderDice2p();}
  st.prevBet=st.bet;st.msg='下注 '+fmt(st.bet);
  if(st.kind===4){st.round=1;st.plyDone=false;st.oppDone=false;
    st.plyDice=null;st.oppDice=null;st.plyEval=null;st.oppEval=null;
    return d2pDrgnRound();}
  st.phase='rolling';sfx('dicesh');
  let n=0;
  const tick=()=>{
    st.plyDice=d2pRollDice(D2P_CFG[st.kind].n);
    st.oppDice=d2pRollDice(D2P_CFG[st.kind].n);
    renderDice2p();
    if(n++<7)return after(110,tick);
    sfx('dicedrop');
    if(st.kind===5)return d2pGrandSettle();
    return d2pXibaSettle();
  };
  tick();
}
function d2pSettle(sign){
  const st=dice2p;if(st.phase==='settle')return; /* game16 A：結算重入防重複派彩 */
  st.phase='settle';
  const before=d2pCash();
  gambleAdd(st,sign*st.bet);
  if(d2pCash()<0)gambleAdd(st,-d2pCash()); /* 現金不為負，顯示實扣 */
  st.net=d2pCash()-before;
  if(window.rpgSettle)rpgSettle(st.kind,st.net,st.mode);
  const ratio=st.minBet?st.net/st.minBet:0;
  sfx(ratio>=15?'winbig':st.net>0?'win':ratio<=-15?'losebig':
    st.net<0?'lose':'push');
  const word=st.net>0?STR(2005):st.net<0?STR(2007):STR(1021);
  st.msg=(st.msg?st.msg+'　':'')+word+
    (st.net!==0?' '+fmt(Math.abs(st.net)):'');
  renderDice2p();
}
function d2pGrandSettle(){
  const st=dice2p;
  const ps=st.plyDice.reduce((a,b)=>a+b,0);
  const os=st.oppDice.reduce((a,b)=>a+b,0);
  st.plyEval={point:ps};st.oppEval={point:os};
  st.msg='你 '+ps+' 點　另一家 '+os+' 點';
  d2pSettle(ps>os?1:ps<os?-1:0);
}
function d2pXibaSettle(){
  const st=dice2p;
  st.plyEval=xibaEval(st.plyDice);st.plyDice=st.plyEval.dice;
  if(st.plyEval.code===0){ /* 無效需重新擲骰（HELP03），下注保留 */
    st.phase='bet';st.msg='無效，需重新擲骰';renderDice2p();return;
  }
  /* 對手自動重擲至有效（0x423eb2） */
  do{st.oppDice=d2pRollDice(4);st.oppEval=xibaEval(st.oppDice);}
  while(st.oppEval.code===0);
  st.oppDice=st.oppEval.dice;
  const label=e=>e.code===3?'一色':e.point+' 點';
  st.msg='你 '+label(st.plyEval)+'　另一家 '+label(st.oppEval);
  let sign;
  if(st.plyEval.code!==st.oppEval.code)
    sign=st.plyEval.code>st.oppEval.code?1:-1;
  else sign=st.plyEval.point>st.oppEval.point?1:
    st.plyEval.point<st.oppEval.point?-1:0;
  d2pSettle(sign);
}
function d2pDrgnRound(){
  const st=dice2p;st.phase='rolling';sfx('dicesh');
  let n=0;
  const tick=()=>{
    if(!st.plyDone)st.plyDice=d2pRollDice(5);
    if(!st.oppDone)st.oppDice=d2pRollDice(5);
    renderDice2p();
    if(n++<7)return after(110,tick);
    sfx('dicedrop');
    if(!st.plyDone)st.plyEval=drgnEval(st.plyDice);
    if(!st.oppDone)st.oppEval=drgnEval(st.oppDice);
    /* 對手滿意判定（0x41ba10） */
    if(!st.oppDone){
      if(st.round>=3)st.oppDone=true;
      else if(st.plyDone){
        const c=drgnCmp(st.plyEval,st.oppEval);
        if(c<0)st.oppDone=true; /* 對手領先確定、落後重擲 */
      }else if(st.oppEval.type>=4)st.oppDone=true;
      else if(st.oppEval.type===3&&
        Math.floor(Math.random()*50*st.round)>25)st.oppDone=true;
    }
    /* 玩家確定判定（0x41b8b0） */
    if(!st.plyDone){
      if(st.round>=3)st.plyDone=true;
      else if(st.oppDone){
        const c=drgnCmp(st.plyEval,st.oppEval);
        if(c>0)st.plyDone=true; /* 領先自動確定 */
        else if(c<0){/* 落後自動重擲 */}
        else{st.phase='ask';st.msg='這一擲的結果滿意嗎?';
          return renderDice2p();}
      }else{
        st.phase='ask';st.msg='這一擲的結果滿意嗎?';
        return renderDice2p();
      }
    }
    d2pDrgnNext();
  };
  tick();
}
function d2pDrgnAnswer(satisfied){
  const st=dice2p;if(st.phase!=='ask')return;
  st.plyDone=!!satisfied;st.msg='';
  d2pDrgnNext();
}
function d2pDrgnNext(){
  const st=dice2p;
  if(st.plyDone&&st.oppDone){
    const c=drgnCmp(st.plyEval,st.oppEval);
    if(c>0)st.first=1;else if(c<0)st.first=0; /* 勝者先擲，平手不變 */
    st.msg='你 '+D4_TYPE[st.plyEval.type]+
      '　另一家 '+D4_TYPE[st.oppEval.type];
    return d2pSettle(c>0?1:c<0?-1:0);
  }
  st.round++;st.msg='第 '+st.round+' 次擲骰';
  d2pDrgnRound();
}
function renderDice2p(){
  const st=dice2p,cfg=D2P_CFG[st.kind];
  clearScreen('dice2p'+st.kind);
  img(st.table,0,0,640,400);
  gambleHud(st);
  const plyName=st.mode==='rpg'?rpg.name:leisure.name;
  const portrait=innerHeight>innerWidth;
  /* game13 D：豎版大骰52px時姓名移至骰列左側不被骰面遮住 */
  txt(portrait?54:cfg.oppTxt[0]-90,cfg.oppTxt[1],'另一家',
    {size:14,w:86,align:'right',fit:true});
  /* 玩家名/牌型原座標(365,443)與籌碼選擇器重疊，適配移至骰旁（推定） */
  txt(portrait?54:96,338,plyName,{size:14,w:86,align:'right',fit:true});
  drawDiceRow(st.oppDice,320,portrait?54:64,38);
  drawDiceRow(st.plyDice,320,portrait?316:330,38);
  const evalLabel=e=>!e?'':st.kind===4?D4_TYPE[e.type]:
    st.kind===3?(e.code===3?'一色':e.code===1?e.point+' 點':'無效'):
    e.point+' 點';
  if(st.oppEval)txt(360,cfg.oppTxt[1],evalLabel(st.oppEval),
    {size:15,color:'#ffe680'});
  if(st.plyEval)txt(portrait?496:446,338,evalLabel(st.plyEval),
    {size:15,color:'#ffe680'});
  if(st.kind===4){ /* 確定燈 d5lamp 原座標；亮燈格推定 */
    for(let i=0;i<3;i++){
      sprite('d5lamp',355+i*27,437,24,6,
        ((st.plyDone||i<st.round-1)?2:0)*6,18);
      sprite('d5lamp',265+i*27,37,24,6,
        ((st.oppDone||i<st.round-1)?2:0)*6,18);
    }
  }
  if(st.bet>0)betMarker(cfg.betBtn[0]+cfg.betBtn[2]/2,
    cfg.betBtn[1]+cfg.betBtn[3]/2,st.bet);
  txt(70,300,D.games[st.kind]+'　最小注 '+fmt(st.minBet)+
    '　最大注 '+fmt(st.maxBet)+(st.bet?'　下注 '+fmt(st.bet):''),
    {size:14,w:500,align:'center',color:'#ccc'});
  if(st.msg)txt(70,368,st.msg,
    {size:16,w:500,align:'center',color:'#ffe680'});
  chipSelector(st,renderDice2p,st.phase==='ask');
  hot(cfg.betBtn[0],cfg.betBtn[1],cfg.betBtn[2],cfg.betBtn[3],
    '下注'+fmt(st.denom),d2pAddBet,
    {disabled:st.phase!=='bet',touchLabel:'下注 '+fmt(st.denom),
     touchOrder:0,noTouch:st.phase==='ask'});
  /* game13 D：五條龍滿意詢問時大按鈕只留滿意/不滿意（下注/籌碼/離開
     皆鎖定，顯示只會擠壓決策鈕）；桌機原熱區不變 */
  if(st.phase==='ask'){
    hot(cfg.roll[0],cfg.roll[1],cfg.roll[2],cfg.roll[3],'滿意',
      ()=>d2pDrgnAnswer(true),{touchRole:'primary',touchOrder:1});
    hot(420,422,80,40,'不滿意',()=>d2pDrgnAnswer(false),
      {touchRole:'back',touchOrder:2});
  }else{
    if(st.phase==='settle')realLabel(cfg.roll[0],cfg.roll[1]+cfg.roll[3]/2-12,
      cfg.roll[2],STR(1079),{size:16,h:26});
    hot(cfg.roll[0],cfg.roll[1],cfg.roll[2],cfg.roll[3],
      st.phase==='settle'?STR(1079):'擲骰',d2pStartRoll,
      {disabled:st.phase==='rolling',touchOrder:1});
  }
  if(st.phase!=='ask')hot(420,422,80,40,'清除下注',()=>{
    if(st.phase!=='bet')return;
    st.bet=0;st.msg='';renderDice2p();
  },{disabled:st.phase!=='bet',touchRole:'secondary',touchOrder:2});
  const busy=st.phase==='rolling'||st.phase==='ask';
  hot(590,405,45,70,'離開賭桌',()=>{
    if(busy)return; /* 擲骰/詢問中離桌清計時器會卡死 */
    if(st.back)st.back();else showLeisure();
  },{disabled:busy,noTouch:st.phase==='ask',
     onRight:()=>{if(!busy)showHelp(st.kind,renderDice2p);},
     touchRightLabel:st.phase==='ask'?undefined:'玩法說明',touchOrder:3});
  buildTouch();
}

/* ---------- game14 A區新賭局：跟班(1)／推筒子(6)／羅宋(7)／天九牌(10)／挑一張(14)／麻將(16) ----------
   證據：原版 HELP01/06/07/10/14/16 逐頁實看；handler 表 0x479318
   （1=0x4244b0、6=0x40dad0、7=0x40fb80、10=0x45e930、14=0x449f70、16=0x433b60）；
   共用結算 0x448150／多人結算 0x447f60（羅宋 0x411233 呼叫、跟班 0x425c07 呼叫）；
   推筒子牌力 0x40e930/0x40e960（一對=500+牌值、白板牌值10、點數含白板半點、
   同點比大牌）；天九牌表 0x477f50（32張）／名稱表 0x47cd48／判定 0x45f310
   （對子序、至尊、天猴16/天槓17-18、地槓 HELP10-3、點子牌帶頭比較 HELP10-4）；
   挑一張結算 0x44a9a0 無現金、僅勝負統計（HELP14 點數 A>K>...>2、
   花色黑桃>紅心>方塊>梅花）。場所 min/max 為 gbdata 場所表。
   AI 策略、座位座標、莊家輪替細節無完整證據處皆推定明標。
   文字圖換真實文字：本模組牌面/標籤/結算全以 txt() 真實文字繪製，
   不使用文字烘焙圖；桌布 TAB 圖僅作背景（其烘焙文字清單見 findings）。 */
function visibleHot(x,y,w,h,label,fn,opt){
  /* 結算/下一步可見按鈕：原版結算面板 0x446610 有「繼續1079/離開1080」
     可見鈕；改前多處下一步為透明熱區，桌機無大按鈕列時看不到而卡住
     （使用者截圖：大老二輸10結算後無下一步）。真實文字鈕面＋熱區。 */
  const bg=rect(x,y,w,h,'rgba(0,0,0,.55)');
  bg.style.border='1px solid #8a6d2f';bg.style.borderRadius='4px';
  if(opt&&opt.disabled)bg.style.opacity='.45'; /* game16 A：停用可見鈕變暗，不誤認可點 */
  /* game15整合：A去自創黃框 + D正黑體行高 */
  txt(x,y+Math.max(2,(h-20)/2),label,{size:16,w,align:'center',
    color:COL_YEL,fit:true,real:true,lh:1.2});
  return hot(x,y,w,h,label,fn,opt);
}
function realLabel(x,y,w,str,opt){ /* 真實文字標籤（深底對齊原版黃字） */
  opt=opt||{};const bg=rect(x,y,w,opt.h||22,opt.bg||'rgba(0,0,0,.55)');
  bg.style.borderRadius='4px';
  const t=txt(x,y+2,str,{size:opt.size||14,w,align:'center',
    color:opt.color||COL_YEL,fit:true,real:true,lh:1.2});return t;
}
/* game15 D：賭局訊息單行（深色底襯＋fit 縮字），置於操作鈕列
   上方不與鈕重疊；改前 msg y368 直接壓在 y352 鈕面上 */
function ngMsg(str,y){
  const pill=rect(70,y-3,500,25,'rgba(0,0,0,.55)');
  pill.style.borderRadius='6px';
  return txt(70,y,str,{size:15,w:500,align:'center',color:COL_YEL,
    fit:true,lh:1.2});
}
function ngWallet(st){return st.mode==='rpg'?rpg:leisure;}
function ngCash(st){return ngWallet(st).cash;}
function ngAdd(st,v){ngWallet(st).cash+=v;}
function ngHud(st){
  if(st.mode==='rpg')drawRpgHud();
  else drawHud({photo:'photoroc',dateText:leisure.name,cashText:fmt(leisure.cash)});
}
function ngOpts(mode,opts,defMin,defMax){
  opts=opts||{};
  return{mode:mode==='rpg'?'rpg':mode,
    minBet:opts.minBet||defMin,maxBet:opts.maxBet||defMax,
    place:opts.place,back:opts.back||null,opts};
}
function ngLeave(st,helpId,render,refund,disabled){
  hot(590,405,45,70,'離開賭桌',()=>{
    if(disabled&&disabled())return;
    if(refund)refund();
    if(st.back)st.back();else if(st.mode==='rpg')showTown();else showLeisure();
  },{disabled:!!(disabled&&disabled()),
     onRight:()=>{if(!(disabled&&disabled()))showHelp(helpId,render);},
     touchRightLabel:'玩法說明',touchOrder:90});
}
function ngTable(kind,place){
  const base='tab'+String(kind).padStart(2,'0');
  if(place!=null&&A(base+'-'+String(place).padStart(2,'0')))
    return base+'-'+String(place).padStart(2,'0');
  return A(base+'-24')?base+'-24':A(base+'-23')?base+'-23':null;
}
function ngTitle(st,kind){
  clearScreen({1:'genban',6:'tuitong',7:'luosong',10:'tianjiu',
    14:'tiaoyi',16:'mahjong'}[kind]||('game'+kind));
  const t=ngTable(kind,st.place);
  if(t)img(t,0,0,640,400);else rect(0,0,640,400,'#14532d');
  ngHud(st);
  /* game15 D：左上賭局名深底標籤為自加文字（原版桌布 TAB 已有
     場景字），移除回原版乾淨畫面；賭局名見大按鈕/HELP/資訊框 */
}
function ngSettleCash(st,kind,net){
  const before=ngCash(st);ngAdd(st,net);
  if(ngCash(st)<0)ngAdd(st,-ngCash(st)); /* 現金不為負，顯示實扣 */
  const actual=ngCash(st)-before;st.net=actual;
  if(window.rpgSettle)rpgSettle(kind,actual,st.mode);
  return actual;
}
function ngNext(st,kind,restart){
  /* 結算下一步三情境：RPG事件比賽中「繼續」回事件續行(again檢查結束條件，
     改前直接重開新局繞過事件、回合數永不結算)；休閒/場所「繼續」再開一局；
     挑戰由srRunGame攔截離桌。離開鈕另行回場所/大廳/事件。 */
  const m=window._evMatch;
  if(m&&m.game===kind&&st.back)return st.back();
  return restart();
}
function startNewGame(g,mode,opts){
  if(g===1)return startGenban(mode,opts);
  if(g===6)return startTuitong(mode,opts);
  if(g===7)return startLuosong(mode,opts);
  if(g===10)return startTianjiu(mode,opts);
  if(g===14)return startTiaoyi(mode,opts);
  if(g===16)return startMahjong(mode,opts);
  showHelp(g,()=>showLeisure());
}
const NG_NAMES=['你','老史','韓龍','羅修'];
function ngName(st,i){return i===0?(st.mode==='rpg'?rpg.name:leisure.name):NG_NAMES[i];}

/* ===== 挑一張(14) HELP14：52張面朝下各挑一張比大小，無現金結算 ===== */
let tiaoyi=null;
function tiaoyiCmp(a,b){ /* 點數 A最大、花色黑桃>紅心>方塊>梅花 */
  const va=a.r===1?14:a.r,vb=b.r===1?14:b.r;
  return va!==vb?va-vb:a.s-b.s;
}
function startTiaoyi(mode,opts){
  const o=ngOpts(mode,opts,0,0);
  const deck=shuffledDeck(1);
  tiaoyi=Object.assign(o,{phase:'pick',deck,ply:null,opp:null,msg:'',net:0});
  sceneMusic(6);renderTiaoyi();
}
function tiaoyiPick(i){
  const st=tiaoyi;if(!st||st.phase!=='pick')return;
  st.ply=st.deck[i];
  let j;do{j=Math.floor(Math.random()*52);}while(j===i);
  st.opp=st.deck[j];st.phase='settle';
  const c=tiaoyiCmp(st.ply,st.opp);st.net=c>0?1:c<0?-1:0;
  st.msg=(c>0?STR(2005):c<0?STR(2007):STR(1021));
  sfx(c>0?'win':c<0?'lose':'push');
  /* 事件比賽計分：原版僅勝/負統計+1（0x44a9a0），不經現金結算 */
  const m=window._evMatch;
  if(m&&m.game===14&&st.mode==='rpg'){m.rounds++;
    if(c>0){m.wins++;m.winAmt++;}else if(c<0){m.losses++;m.lossAmt++;}else m.draws++;}
  renderTiaoyi();
}
function renderTiaoyi(){
  const st=tiaoyi;ngTitle(st,14);
  /* 原版兩列面朝下 x20起步距20、y50/y300（0x449fc9/0x44a010） */
  for(let i=0;i<52;i++){
    const x=20+(i%26)*20,y=i<26?50:300;
    if(st.phase==='pick'){
      sprite('pokerbk',x,y,71,96,0,960);
      hot(x,y,20,96,'挑第'+(i+1)+'張',()=>tiaoyiPick(i),{noTouch:true});
    }
  }
  if(st.phase==='settle'){
    /* game15 D：「你的牌/另一家的牌」自加標籤移除（左右位置即
       玩家/對手，結算 msg 說明勝負），畫面回原版乾淨 */
    cardEl(st.ply,195,150,false);
    cardEl(st.opp,375,150,false);
    visibleHot(270,352,100,44,STR(1079),()=>ngNext(st,14,()=>startTiaoyi(st.mode,st.opts)),{touchRole:'primary',tip:STR(1079)});
  }else{
    visibleHot(270,352,100,44,D.games[14],
      ()=>tiaoyiPick(Math.floor(Math.random()*52)),{touchRole:'primary'});
  }
  if(st.msg)ngMsg(st.msg,326); /* game15 D：msg 不壓按鈕 */
  ngLeave(st,14,renderTiaoyi,null,null);
  buildTouch();
}

/* ===== 羅宋(7) HELP07：四人13張分三墩(3/5/5)，逐墩比牌＋加分，基本額結算 ===== */
let luosong=null;
const LS_CAT=['烏龍','對子','兩對','三條','順子','同花','葫蘆','鐵支','同花順'];
function lsEval(cards){ /* HELP07-2..4：牌型序、同型比點數不比花色、A最大2最小 */
  const vals=cards.map(c=>c.r===1?14:c.r).sort((a,b)=>b-a);
  const counts={};vals.forEach(v=>counts[v]=(counts[v]||0)+1);
  const groups=Object.entries(counts).map(([v,n])=>[n,+v])
    .sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
  if(cards.length===3){
    const cat=groups[0][0]===3?3:groups[0][0]===2?1:0;
    return{cat,key:[cat].concat(groups.map(g=>g[1]),vals)};
  }
  const flush=cards.every(c=>c.s===cards[0].s);
  const uniq=[...new Set(vals)].sort((a,b)=>a-b);
  let straight=0;
  if(uniq.length===5){
    if(uniq.join()=='2,3,4,5,14')straight=5; /* A2345最小，帶頭5 */
    else if(uniq[4]-uniq[0]===4)straight=uniq[4]; /* 10JQKA最大 */
  }
  let cat;
  if(straight&&flush)cat=8;
  else if(groups[0][0]===4)cat=7;
  else if(groups[0][0]===3&&groups[1][0]===2)cat=6;
  else if(flush)cat=5;
  else if(straight)cat=4;
  else if(groups[0][0]===3)cat=3;
  else if(groups[0][0]===2&&groups[1][0]===2)cat=2;
  else if(groups[0][0]===2)cat=1;
  else cat=0;
  const head=(cat===4||cat===8)?[straight]:groups.map(g=>g[1]);
  return{cat,key:[cat].concat(head,vals)};
}
function lsCmp(a,b){
  const ka=lsEval(a).key,kb=lsEval(b).key;
  for(let i=0;i<Math.max(ka.length,kb.length);i++){
    const d=(ka[i]||0)-(kb[i]||0);if(d)return d;}
  return 0;
}
function lsValid(duns){ /* 第三墩必大於第二墩、第二墩必大於第一墩（HELP07-1嚴格大於，改前>=） */
  return lsCmp(duns[1],duns[0])>0&&lsCmp(duns[2],duns[1])>0;
}
function lsScore(allDuns){ /* HELP07-5/6 加分疊加，回傳四人分數（零和） */
  const score=[0,0,0,0];
  const pay=(from,to,n)=>{score[from]-=n;score[to]+=n;};
  /* game18 A2 HELP07-6：全壘打各家共輸十二分（範例明載），
     即三墩3+全壘打9，不再疊打槍3（改前共輸15分）。 */
  const grand=allDuns.map((d,i)=>[0,1,2].every(dd=>
    [0,1,2,3].every(j=>j===i||lsCmp(d[dd],allDuns[j][dd])>0)));
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
    let winsI=0,winsJ=0;
    for(let d=0;d<3;d++){
      const c=lsCmp(allDuns[i][d],allDuns[j][d]);
      if(c>0){pay(j,i,1);winsI++;} /* 勝者加一分、負者減一分 */
      else if(c<0){pay(i,j,1);winsJ++;}
    }
    if(winsI===3&&!grand[i])pay(j,i,3); /* 打槍：除三墩三分外再加三分（全壘打不疊，見上） */
    if(winsJ===3&&!grand[j])pay(i,j,3);
  }
  for(let i=0;i<4;i++){
    const d=allDuns[i];
    /* game18 A HELP07-5：衝三/鐵支/同花順加分由「該堵輸者」負擔，
       非其餘三家全付（改前同堵更大/平手者也被收分）；雙葫蘆
       HELP 未限定輸者、全壘打三墩皆最大，維持各家全付。 */
    const bonuses=[]; /* [分數, 付款判定(j)] */
    const losesDun=(j,dds)=>dds.some(dd=>lsCmp(d[dd],allDuns[j][dd])>0);
    if(lsEval(d[0]).cat===3)bonuses.push([3,j=>losesDun(j,[0])]); /* 衝三 */
    /* game18 A2 HELP07-5/6加堵累加：兩墩皆鐵支/同花順時逐墩
       各加（改前合併只加一次）；付款者仍為該墩輸者。 */
    [1,2].filter(dd=>lsEval(d[dd]).cat===7)
      .forEach(dd=>bonuses.push([4,j=>losesDun(j,[dd])])); /* 鐵支逐墩 */
    [1,2].filter(dd=>lsEval(d[dd]).cat===8)
      .forEach(dd=>bonuses.push([5,j=>losesDun(j,[dd])])); /* 同花順逐墩 */
    if(lsEval(d[0]).cat===1&&lsEval(d[1]).cat===6&&lsEval(d[2]).cat===6)
      bonuses.push([3,()=>true]); /* 雙葫蘆 */
    /* 全壘打：三墩皆為四家最大，各家再輸九分（不疊打槍，見上） */
    if(grand[i])bonuses.push([9,()=>true]);
    bonuses.forEach(([n,payer])=>{for(let j=0;j<4;j++)
      if(j!==i&&payer(j))pay(j,i,n);});
  }
  return score;
}
function lsAutoArrange(hand){ /* AI/自動調牌（推定）：隨機分墩取合法最高分 */
  let best=null,bestVal=-1e9;
  const strength=duns=>duns.reduce((s,d,di)=>{
    const e=lsEval(d);return s+(di+1)*(e.cat*100+(e.key[1]||0));},0);
  for(let t=0;t<3000;t++){
    const h=hand.slice();
    for(let i=h.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));
      [h[i],h[j]]=[h[j],h[i]];}
    const duns=[h.slice(0,3),h.slice(3,8),h.slice(8,13)];
    if(!lsValid(duns))continue;
    const v=strength(duns);
    if(v>bestVal){bestVal=v;best=duns;}
  }
  if(!best){ /* game17 F：隨機3000次未中時窮舉分墩找合法調牌，不交非法墩計分 */
    const idx=hand.map((_,i)=>i);let found=null;
    const pick=(arr,n,start,chosen,cb)=>{if(found)return;
      if(chosen.length===n)return cb(chosen.slice());
      for(let i=start;i<arr.length;i++){chosen.push(arr[i]);pick(arr,n,i+1,chosen,cb);chosen.pop();if(found)return;}};
    pick(idx,3,0,[],d1=>{const rest=idx.filter(i=>!d1.includes(i));
      pick(rest,5,0,[],d2=>{const d3=rest.filter(i=>!d2.includes(i));
        const duns=[d1,d2,d3].map(ds=>ds.map(i=>hand[i]));
        if(lsValid(duns))found=duns;});});
    if(found)best=found;
    else{const h=hand.slice().sort((a,b)=>(a.r===1?14:a.r)-(b.r===1?14:b.r));
      best=[h.slice(0,3),h.slice(3,8),h.slice(8,13)];}
  }
  return best;
}
function startLuosong(mode,opts){
  const o=ngOpts(mode,opts,500,500);
  const deck=shuffledDeck(1);
  luosong=Object.assign(o,{phase:'arrange',base:o.minBet,
    hands:[0,1,2,3].map(()=>deck.splice(0,13)),
    duns:[null,null,null,null],sel:new Set(),dunIdx:0,
    msg:'選3張作第一墩（第三墩須大於第二墩，第二墩須大於第一墩）',net:0,scores:null});
  if(ngCash(luosong)<luosong.base)
    return msgBox(STR(1017),luosong.back||(luosong.mode==='rpg'?showTown:showLeisure));
  luosong.hands.forEach(h=>h.sort((a,b)=>a.s-b.s||a.r-b.r));
  sceneMusic(6);sfx('pokwash');renderLuosong();
}
function lsConfirmDun(){
  const st=luosong;if(st.phase!=='arrange')return;
  const need=st.dunIdx===0?3:5;
  if(st.sel.size!==need){st.msg='請選'+need+'張';return renderLuosong();}
  const cards=[...st.sel].map(i=>st.hands[0][i]);
  if(!st.duns[0])st.duns[0]=[];
  st.duns[0][st.dunIdx]=cards;
  st.hands[0]=st.hands[0].filter(c=>!cards.includes(c));
  st.sel.clear();st.dunIdx++;
  if(st.dunIdx===2){ /* 第三墩自動為剩餘5張 */
    st.duns[0][2]=st.hands[0].slice();st.hands[0]=[];
    if(!lsValid(st.duns[0])){
      st.msg='調牌不符規則：第三墩須大於第二墩，第二墩須大於第一墩，請重選';
      const all=st.duns[0].flat();
      st.hands[0]=all.sort((a,b)=>a.s-b.s||a.r-b.r);
      st.duns[0]=null;st.dunIdx=0;return renderLuosong();
    }
    return lsSettle();
  }
  st.msg='選5張作第二墩';renderLuosong();
}
function lsSettle(){
  const st=luosong;if(st.phase==='settle')return; /* game16 A：結算重入防重複扣款/AI重調牌 */
  st.phase='settle';
  for(let i=1;i<4;i++)st.duns[i]=lsAutoArrange(st.hands[i]);
  st.scores=lsScore(st.duns);
  const net=ngSettleCash(st,7,st.scores[0]*st.base);
  st.msg='得分 '+st.scores.map((v,i)=>ngName(st,i)+' '+v+'分').join('　')+
    '　'+(net>0?STR(2005)+' '+fmt(net):net<0?STR(2007)+' '+fmt(-net):STR(1021));
  sfx(net>0?'win':net<0?'lose':'push');
  renderLuosong();
}
function renderLuosong(){
  const st=luosong;ngTitle(st,7);
  txt(120,34,'基本額 '+fmt(st.base),{size:14,w:400,align:'center',color:'#ccc'});
  if(st.phase==='arrange'){
    const hand=st.hands[0];
    hand.forEach((c,i)=>{
      const x=320-(hand.length*36)/2+i*36-18;
      const y=236-(st.sel.has(i)?16:0); /* game15 D：手牌上移讓 msg 列 */
      cardEl(c,x,y,false);
      hot(x,y,36,96,G4_SUIT[c.s]+g4RankName(c.r),()=>{
        st.sel.has(i)?st.sel.delete(i):st.sel.add(i);renderLuosong();
      },{noTouch:true});
    });
    if(st.duns[0])st.duns[0].forEach((d,di)=>{
      if(!d)return;
      txt(60,90+di*44,['第一墩','第二墩'][di]+' '+LS_CAT[lsEval(d).cat],
        {size:14,w:140});
      d.forEach((c,i)=>cardEl(c,200+i*36,76+di*44,false));
    });
    visibleHot(180,352,110,44,st.dunIdx===0?'確定第一墩':'確定第二墩',lsConfirmDun,
      {touchRole:'primary'});
    visibleHot(300,352,100,44,'自動調牌',()=>{
      st.duns[0]=lsAutoArrange(st.hands[0].concat(
        st.duns[0]?st.duns[0].flat():[]));
      st.hands[0]=[];lsSettle();
    },{touchOrder:1});
    visibleHot(410,352,80,44,'重選',()=>{
      if(st.duns[0]){st.hands[0]=st.hands[0].concat(st.duns[0].flat())
        .sort((a,b)=>a.s-b.s||a.r-b.r);st.duns[0]=null;}
      st.sel.clear();st.dunIdx=0;
      st.msg='選3張作第一墩';renderLuosong();
    },{touchRole:'secondary',touchOrder:2});
  }else{
    st.duns.forEach((duns,i)=>{
      const y=44+i*82;
      txt(16,y,ngName(st,i)+' '+st.scores[i]+'分',{size:14,w:110,fit:true,
        color:i===0?COL_YEL:'#fff'});
      duns.forEach((d,di)=>{
        d.forEach((c,ci)=>{
          const e=cardEl(c,130+di*168+ci*30,y,false);
          e.style.transform='scale(.62)';e.style.transformOrigin='0 0';});
        txt(130+di*168,y+62,LS_CAT[lsEval(d).cat],{size:12,w:150});
      });
    });
    visibleHot(270,352,100,44,STR(1079),()=>ngNext(st,7,()=>startLuosong(st.mode,st.opts)),{touchRole:'primary',tip:STR(1079)});
  }
  if(st.msg)ngMsg(st.msg,326); /* game15 D：msg 不壓調牌/結算鈕 */
  ngLeave(st,7,renderLuosong,null,null);
  buildTouch();
  if(window.PortraitCards&&st.phase==='arrange')
    PortraitCards.register('luosong',()=>({
      title:'羅宋・你的手牌（'+st.hands[0].length+'張）',
      hint:st.dunIdx===0?'點大牌選第一墩3張':'點大牌選第二墩5張',
      cards:st.hands[0],selected:st.sel,
      onTap:i=>{st.sel.has(i)?st.sel.delete(i):st.sel.add(i);renderLuosong();}}));
}

/* ===== 跟班(1) HELP01：四人4張分前後組，加注/跟注/不跟，前後皆最大者勝；
   無勝者重發牌，前後皆非最大者再付基本額「跟班」，桌上籌碼累積 ===== */
let genban=null;
function gbEval(cards){ /* 一對>A? HELP01-2：Q對>A對>8點；A對最小K對最大；
   點數和個位，同點比單張最大（A最小K最大） */
  const[a,b]=cards;
  /* game18 A2 HELP01-2：同點只比單張最大，未載比花色。改前
     以花色分勝負（如3+7同點黑桃組勝梅花組）；改同點同最大
     即平手，交由無全勝重發牌判定。 */
  if(a.r===b.r)return{pair:1,key:[1,a.r]};
  const pt=(a.r+b.r)%10;
  return{pair:0,key:[0,pt,Math.max(a.r,b.r)]};
}
function gbCmp(a,b){
  const ka=gbEval(a).key,kb=gbEval(b).key;
  for(let i=0;i<Math.max(ka.length,kb.length);i++){
    const d=(ka[i]||0)-(kb[i]||0);if(d)return d;}
  return 0;
}
function gbAutoArrange(hand){
  let best=null,bestVal=-1e9;
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
    const front=[hand[i],hand[j]];
    const back=hand.filter((c,k)=>k!==i&&k!==j);
    if(gbCmp(back,front)<0)continue;
    const v=gbEval(front).key[0]*100+gbEval(front).key[1]*10+
      gbEval(back).key[0]*100+gbEval(back).key[1];
    if(v>bestVal){bestVal=v;best=[front,back];}
  }
  if(!best)best=[[hand[0],hand[1]],[hand[2],hand[3]]]; /* game16 A：無合法分組時不回null，避免render讀duns[0]崩潰 */
  return best;
}
function startGenban(mode,opts){
  const o=ngOpts(mode,opts,50,500);
  genban=Object.assign(o,{phase:'arrange',base:o.minBet,pot:0,
    active:[true,true,true,true],committed:[0,0,0,0],roundBet:[0,0,0,0],
    currentBet:0,acted:[false,false,false,false],turn:0,starter:0,
    hands:null,duns:[null,null,null,null],sel:new Set(),msg:'',net:0,dealNo:0,paid0:0});
  if(ngCash(genban)<genban.base)
    return msgBox(STR(1017),genban.back||(genban.mode==='rpg'?showTown:showLeisure));
  sceneMusic(6);
  gbDeal(true);
}
function gbDeal(first){
  const st=genban;st.dealNo++;
  const deck=shuffledDeck(1);
  st.hands=[0,1,2,3].map(()=>deck.splice(0,4));
  st.duns=[null,null,null,null];st.sel.clear();
  st.roundBet=[0,0,0,0];st.currentBet=0;
  st.acted=[false,false,false,false];
  if(first){ /* 下注基本額後發牌（HELP01-1） */
    for(let i=0;i<4;i++){st.committed[i]+=st.base;st.pot+=st.base;}
    ngAdd(st,-st.base);st.paid0+=st.base;
  }
  st.phase=st.active[0]?'arrange':'bet';
  st.msg='第'+st.dealNo+'次發牌　桌上 '+fmt(st.pot)+
    (st.active[0]?'　選2張作前組（後組須大於前組）':'　你已不跟，等待比牌');
  if(!st.active[0]){for(let i=1;i<4;i++)if(st.active[i])
    st.duns[i]=gbAutoArrange(st.hands[i]);gbStartBet();}
  sfx('pokwash');renderGenban();
}
function gbConfirmArrange(){
  const st=genban;if(st.phase!=='arrange')return;
  if(st.sel.size!==2){st.msg='請選2張作前組';return renderGenban();}
  const front=[...st.sel].map(i=>st.hands[0][i]);
  const back=st.hands[0].filter(c=>!front.includes(c));
  if(gbCmp(back,front)<0){
    st.msg='調牌不符規則：後組不得小於前組'; /* game17 F：等大可調牌，訊息與判定一致 */return renderGenban();}
  st.duns[0]=[front,back];
  for(let i=1;i<4;i++)if(st.active[i])st.duns[i]=gbAutoArrange(st.hands[i]);
  gbStartBet();renderGenban();
}
function gbStartBet(){
  const st=genban;st.phase='bet';
  st.turn=st.starter;
  while(!st.active[st.turn])st.turn=(st.turn+1)%4;
  st.msg='桌上 '+fmt(st.pot)+'　'+ngName(st,st.turn)+'決定是否加注';
}
function gbAct(p,action,raiseTo){
  const st=genban;
  if(st.phase!=='bet'||st.turn!==p||!st.active[p])return;
  if(action==='fold'&&st.currentBet===st.roundBet[p])action='pass';
  if(action==='fold'){
    st.active[p]=false;st.msg=ngName(st,p)+' 不跟';
  }else{
    const target=action==='raise'?raiseTo:st.currentBet;
    if(action==='raise'&&(target<=st.currentBet||target>st.maxBet))return;
    /* game19 A HELP01加注限額：每局加注額上限maxBet。改前僅第一局
       以累計committed封頂，第二局起可加注1000>上限500（實測） */
    const pay=Math.max(0,target-st.roundBet[p]);
    if(p===0&&pay>ngCash(st))return;
    if(p===0){ngAdd(st,-pay);st.paid0+=pay;}
    st.committed[p]+=pay;st.roundBet[p]+=pay;st.pot+=pay;
    if(action==='raise'){st.currentBet=st.roundBet[p];
      st.msg=ngName(st,p)+' 加注到 '+fmt(st.currentBet);}
    else st.msg=ngName(st,p)+(pay>0?' 跟注 '+fmt(pay):' Pass');
    if(pay>0)sfx('chipdrop');
  }
  st.acted[p]=true;
  const active=[0,1,2,3].filter(i=>st.active[i]);
  if(active.length===1)return gbSettle(active[0]);
  const done=active.every(i=>st.acted[i]&&st.roundBet[i]===st.currentBet);
  if(done)return gbShowdown();
  do{st.turn=(st.turn+1)%4;}while(!st.active[st.turn]);
  renderGenban();
}
function gbAiTurn(){ /* AI推定：依前後組強弱跟/加/不跟 */
  const st=genban;
  if(!st||st.phase!=='bet'||st.turn===0)return;
  const p=st.turn,toCall=st.currentBet-st.roundBet[p];
  const strength=gbEval(st.duns[p][0]).key[0]*2+gbEval(st.duns[p][0]).key[1]/5+
    gbEval(st.duns[p][1]).key[0]*2+gbEval(st.duns[p][1]).key[1]/5;
  if(strength>=5&&Math.random()<0.6&&st.currentBet+st.base<=st.maxBet)
    return gbAct(p,'raise',st.currentBet+st.base);
  if(toCall===0){
    if(strength>=3.5&&Math.random()<0.4&&st.base<=st.maxBet)
      return gbAct(p,'raise',st.base);
    return gbAct(p,'pass');
  }
  if(strength>=2.5||toCall<=st.base&&Math.random()<0.5)
    return gbAct(p,'call');
  return gbAct(p,'fold');
}
function gbShowdown(){
  const st=genban;st.phase='showdown';
  const active=[0,1,2,3].filter(i=>st.active[i]);
  const frontWin=active.filter(i=>active.every(j=>gbCmp(st.duns[i][0],st.duns[j][0])>=0));
  const backWin=active.filter(i=>active.every(j=>gbCmp(st.duns[i][1],st.duns[j][1])>=0));
  const both=frontWin.filter(i=>backWin.includes(i));
  /* 前後皆最大且唯一者勝（HELP01-3）；同大不算全勝，重新發牌（推定） */
  if(both.length===1&&frontWin.length===1&&backWin.length===1)
    return gbSettle(both[0]);
  /* 無勝者：前後皆非最大者付基本額跟班，重新發牌（HELP01-4） */
  const followers=active.filter(i=>!frontWin.includes(i)&&!backWin.includes(i));
  followers.forEach(i=>{
    if(i===0){const pay=Math.min(st.base,Math.max(0,ngCash(st))); /* game16 A：跟班額只入實付，改前pot全額造錢 */
      st.committed[i]+=pay;st.pot+=pay;ngAdd(st,-pay);st.paid0+=pay;}
    else{st.committed[i]+=st.base;st.pot+=st.base;}
  });
  st.msg='無全勝者，重新發牌'+(followers.length?
    '　跟班：'+followers.map(i=>ngName(st,i)).join('、')+' 各付 '+fmt(st.base):'');
  st.starter=(st.starter+1)%4;
  renderGenban();
  after(1600,()=>{if(genban===st&&st.phase==='showdown')gbDeal(false);});
}
function gbSettle(winner){
  const st=genban;if(st.phase==='settle')return; /* game16 A：結算重入防重複取pot */
  st.phase='settle';st.winner=winner;
  if(winner===0)ngAdd(st,st.pot);
  st.net=(winner===0?st.pot:0)-st.paid0; /* game16 A：net以實際已付計，改前committed含未付跟班額 */
  if(window.rpgSettle)rpgSettle(1,st.net,st.mode);
  st.msg=ngName(st,winner)+' 全勝　桌上 '+fmt(st.pot)+'　'+
    (st.net>0?STR(2005)+' '+fmt(st.net):st.net<0?STR(2007)+' '+fmt(-st.net):STR(1021));
  sfx(st.net>0?'win':st.net<0?'lose':'push');
  renderGenban();
}
function renderGenban(){
  const st=genban;ngTitle(st,1);
  txt(120,34,'基本額 '+fmt(st.base)+'　桌上 '+fmt(st.pot),
    {size:14,w:400,align:'center',color:'#ccc'});
  const pos=[[230,282],[500,120],[230,36],[36,120]];
  for(let i=0;i<4;i++){
    const[x,y]=pos[i];
    txt(Math.min(x,496),y-20,ngName(st,i)+(st.active[i]?'':'（不跟）')+
      ' 投入'+fmt(st.committed[i]),{size:13,w:140,fit:true,lh:1.2,
      color:st.turn===i&&st.phase==='bet'?COL_YEL:'#fff'});
    if(i===0&&st.phase==='arrange'){
      st.hands[0].forEach((c,ci)=>{
        const cx=230+ci*44,cy=282-(st.sel.has(ci)?16:0);
        cardEl(c,cx,cy,false);
        hot(cx,cy,44,96,G4_SUIT[c.s]+g4RankName(c.r),()=>{
          st.sel.has(ci)?st.sel.delete(ci):st.sel.add(ci);renderGenban();
        },{noTouch:true});
      });
    }else if(st.duns[i]){
      const show=i===0||st.phase==='showdown'||st.phase==='settle';
      st.duns[i].forEach((d,di)=>d.forEach((c,ci)=>{
        const e=cardEl(c,x+di*86+ci*38,y,!show);
        if(i===1||i===3)e.style.transform='scale(.8)';
      }));
      if(show)txt(Math.min(x,496),y+98,
        '前'+(gbEval(st.duns[i][0]).pair?'一對':gbEval(st.duns[i][0]).key[1]+'點')+
        ' 後'+(gbEval(st.duns[i][1]).pair?'一對':gbEval(st.duns[i][1]).key[1]+'點'),
        {size:12,w:140,fit:true,lh:1.2});
    }
  }
  if(st.msg)ngMsg(st.msg,326); /* game15 D：msg 不壓操作鈕 */
  if(st.phase==='arrange'){
    visibleHot(220,352,110,44,'確定調牌',gbConfirmArrange,{touchRole:'primary'});
    visibleHot(340,352,100,44,'自動調牌',()=>{
      st.duns[0]=gbAutoArrange(st.hands[0]);
      for(let i=1;i<4;i++)if(st.active[i])st.duns[i]=gbAutoArrange(st.hands[i]);
      gbStartBet();renderGenban();
    },{touchOrder:1});
  }else if(st.phase==='bet'){
    const myTurn=st.turn===0&&st.active[0];
    const toCall=st.currentBet-st.roundBet[0];
    visibleHot(180,352,100,44,toCall>0?'跟注':'Pass',()=>{
      if(!myTurn)return;
      if(toCall>ngCash(st)){st.msg=STR(1017);return renderGenban();} /* game16 A：跟注現金不足有訊息 */
      gbAct(0,toCall>0?'call':'pass');
    },{disabled:!myTurn,touchRole:'primary',
       touchLabel:toCall>0?'跟注 '+fmt(toCall):'過牌（Pass）'});
    visibleHot(290,352,100,44,'加注'+fmt(st.base),()=>{
      if(!myTurn)return;
      const target=st.currentBet+st.base; /* game16 A：上限/現金不足點擊有訊息，改前gbAct靜默return死點擊 */
      if(target>st.maxBet){st.msg=STR(1019);return renderGenban();} /* game19 A：同gbAct每局上限 */
      if(target-st.roundBet[0]>ngCash(st)){st.msg=STR(1017);return renderGenban();}
      gbAct(0,'raise',target);
    },{disabled:!myTurn,touchOrder:1});
    visibleHot(400,352,80,44,'不跟',()=>{if(myTurn)gbAct(0,'fold');},
      {disabled:!myTurn||toCall===0,touchRole:'back',touchOrder:2});
    if(st.turn!==0)aiLater(st,dealDelay(800),gbAiTurn) /* game19 D：FastDispatch加速AI推進 */;
  }else if(st.phase==='settle'){
    visibleHot(270,352,100,44,STR(1079),()=>ngNext(st,1,()=>startGenban(st.mode,st.opts)),{touchRole:'primary',tip:STR(1079)});
  }
  ngLeave(st,1,renderGenban,()=>{
    if(st.phase!=='settle'&&st.active[0])ngAdd(st,st.paid0); /* game16 A：已不跟者離桌不退，改前fold後離桌全額退回漏洞 */
  },()=>st.phase==='showdown');
  buildTouch();
}

/* ===== 推筒子(6)／天九牌(10) 共通：莊家對三閒家，逐家比牌等額賠付 ===== */
function ttEval(tiles){ /* 推筒子一道：0=白板,1-9筒子；0x40e960 */
  const[a,b]=tiles;
  if(a===b)return{score:500+(a===0?10:a),label:'一對'};
  const pt=((a+b)%10)*2+((a===0||b===0)?1:0);
  return{score:pt*10+Math.max(a,b),
    label:Math.floor(pt/2)+' 點'+(pt%2?'半':'')};
}
function ttAutoArrange(hand){
  let best=null,bestVal=-1e9;
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
    const front=[hand[i],hand[j]];
    const back=hand.filter((c,k)=>k!==i&&k!==j);
    if(ttEval(back).score<ttEval(front).score)continue;
    const v=ttEval(front).score*2+ttEval(back).score;
    if(v>bestVal){bestVal=v;best=[front,back];}
  }
  if(!best)best=[[hand[0],hand[1]],[hand[2],hand[3]]]; /* game16 A：同跟班，防null崩潰 */
  return best;
}
const TJ_VALUES=[24,12,66,66,11,11,44,44,13,13,55,55,33,33,22,22,
  56,56,46,46,16,16,15,15,36,45,35,26,34,25,14,23]; /* 0x477f50 */
const TJ_NAMES=['至尊','天','地','銀','鵝','梅花','版三','版二','楚','紅十',
  '一陸','老虎','文武九','文武八','文武七','文武五','天猴爺','天槓','天槓',
  '地槓','地槓']; /* 0x47cd48 */
function tjPips(id){const v=TJ_VALUES[id];return Math.floor(v/10)+v%10;}
function tjEval(ids){ /* 回傳 {rank(小者大),point,head(帶頭組序,小者大,99=無)} */
  const[a,b]=ids;
  if(Math.floor(a/2)===Math.floor(b/2))
    return{rank:Math.floor(a/2),point:tjPips(a)+tjPips(b),head:Math.floor(a/2)};
  const has66=ids.some(id=>TJ_VALUES[id]===66);
  const has11=ids.some(id=>TJ_VALUES[id]===11);
  const other=ids.find(id=>TJ_VALUES[id]!==66&&TJ_VALUES[id]!==11);
  if(has66&&other!=null&&tjPips(other)===9)return{rank:16,point:9,head:1};
  if(has66&&other!=null&&tjPips(other)===8)return{rank:17,point:8,head:1};
  if(has11&&other!=null&&tjPips(other)===8)return{rank:19,point:8,head:2};
  const point=(tjPips(a)+tjPips(b))%10;
  const heads=ids.map(id=>Math.floor(id/2)).filter(r=>r>=1&&r<=7);
  return{rank:21,point,head:heads.length?Math.min(...heads):99};
}
function tjCmp(a,b){ /* HELP10-4：牌組>點子牌；同點比帶頭、再比第二張 */
  const ea=tjEval(a),eb=tjEval(b);
  if(ea.rank!==eb.rank)return eb.rank-ea.rank;
  if(ea.rank<21)return 0;
  if(ea.point!==eb.point)return ea.point-eb.point;
  if(ea.head!==eb.head)return eb.head-ea.head;
  if(ea.head===99)return 0;
  const second=ids=>Math.min(...ids.map(id=>Math.floor(id/2))
    .filter(r=>r!==ea.head).concat([99]));
  return second(b)-second(a);
}
function tjLabel(ids){
  const e=tjEval(ids);
  return e.rank<21?TJ_NAMES[e.rank]:e.point+' 點';
}
let tuitong=null,tianjiu=null;
function startTuitong(mode,opts){startDomino(6,mode,opts);}
function startTianjiu(mode,opts){startDomino(10,mode,opts);}
function startDomino(kind,mode,opts){
  const o=ngOpts(mode,opts,kind===6?50:100,kind===6?1000:1000);
  const st=Object.assign(o,{kind,phase:'bet',dealer:(opts&&opts.dealer)||1,
    bet:0,denom:o.minBet,
    denoms:[50,100,500,1000,5000,10000,50000,100000,500000]
      .filter(v=>v<=o.maxBet),
    hands:null,duns:null,sel:new Set(),msg:'',net:0,results:null});
  if(!st.denoms.includes(st.denom))st.denoms.push(st.denom);
  st.denoms.sort((a,b)=>a-b);
  if(kind===6)tuitong=st;else tianjiu=st;
  if(ngCash(st)<st.minBet&&st.dealer!==0)
    return msgBox(STR(1017),st.back||(st.mode==='rpg'?showTown:showLeisure));
  sceneMusic(6);
  dominoDeal(st);
}
function dominoDeal(st){
  let deck;
  if(st.kind===6){deck=[];for(let t=0;t<=9;t++)for(let k=0;k<4;k++)deck.push(t);}
  else deck=Array.from({length:32},(_,i)=>i);
  for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));
    [deck[i],deck[j]]=[deck[j],deck[i]];}
  const n=st.kind===6?4:2;
  st.hands=[0,1,2,3].map(()=>deck.splice(0,n));
  st.duns=[null,null,null,null];st.sel.clear();st.results=null;
  st.phase=st.dealer===0?'arrange':'bet';
  st.msg=ngName(st,st.dealer)+'為莊家'+
    (st.dealer===0?'　調牌後開牌（閒家各下基本額）':
     '　下注後調牌（最小注 '+fmt(st.minBet)+' 最大注 '+fmt(st.maxBet)+'）');
  if(st.dealer===0)dominoAiArrange(st);
  sfx('pokwash');renderDomino(st);
}
function dominoAiArrange(st){
  for(let i=0;i<4;i++){
    if(i===0&&st.kind===6)continue;
    if(st.kind===6)st.duns[i]=ttAutoArrange(st.hands[i]);
    else st.duns[i]=[st.hands[i].slice()];
  }
}
function dominoConfirm(st){
  if(st.kind===6){
    if(st.sel.size!==2){st.msg='請選2張作前道';return renderDomino(st);}
    const front=[...st.sel].map(i=>st.hands[0][i]);
    const back=st.hands[0].filter((c,i)=>![...st.sel].includes(i));
    if(ttEval(back).score<ttEval(front).score){
      st.msg='調牌不符規則：前道牌力不得大於後道';return renderDomino(st);}
    st.duns[0]=[front,back];
  }else st.duns[0]=[st.hands[0].slice()];
  dominoAiArrange(st);
  dominoSettle(st);
}
function dominoSettle(st){
  if(st.phase==='settle')return; /* game16 A：推筒子/天九結算重入防重複扣款 */
  st.phase='settle';
  const dealer=st.dealer;
  st.results=[0,0,0,0];
  let nextDealer=dealer;
  for(let i=0;i<4;i++){
    if(i===dealer)continue;
    let sign=0;
    if(st.kind===6){
      const f=Math.sign(ttEval(st.duns[i][0]).score-ttEval(st.duns[dealer][0]).score);
      const b=Math.sign(ttEval(st.duns[i][1]).score-ttEval(st.duns[dealer][1]).score);
      /* 任一道平手另一道大者勝；一勝一負/兩平為平手（HELP06-3） */
      sign=(f+b)>0?1:(f+b)<0?-1:0;
    }else sign=Math.sign(tjCmp(st.duns[i][0],st.duns[dealer][0]));
    const bet=i===0?st.bet:st.minBet; /* AI閒家下基本額（推定） */
    st.results[i]=sign*bet;st.results[dealer]-=sign*bet;
    if(sign>0&&nextDealer===dealer)nextDealer=i; /* 勝莊者接莊（推定） */
  }
  st.nextDealer=nextDealer;
  const net=ngSettleCash(st,st.kind,st.results[0]);
  /* game18 A2：現金封底時玩家列顯示實扣net，改前顯示理論
     results[0]與實際現金變化不一致。 */
  st.msg=st.results.map((v,i)=>{const vv=i===0?net:v;
    return ngName(st,i)+' '+(vv>0?'+':'')+fmt(vv);}).join('　')+
    '　'+(net>0?STR(2005):net<0?STR(2007):STR(1021));
  sfx(net>0?'win':net<0?'lose':'push');
  renderDomino(st);
}
function tileEl(st,tile,x,y,back){
  /* game17 F 推筒子/天九原版牌面：dominofc/dominobk 黑牌身 30x60
     ＋domino 點子圖（7x16，上白下紅兩格，逐格實看）；
     exe字串 domino.bmp/dominofc.bmp/dominobk.bmp。改前自創白底
     文字牌（白板/筒/數字）。點子排列依點數格位推定明標；
     紅點用於1/4點（傳統紅點，推定）。牌名改停留提示由呼叫端熱區
     標籤承擔，畫面不加原版沒有的文字。 */
  const e=img(back?'dominobk':'dominofc',x,y,40,58);
  if(back)return e;
  const pip=(cx,cy,red)=>sprite('domino',x+cx-4,y+cy-4,8,8,red?8:0,16);
  const layout=n=>{ /* 3欄格位（相對牌面中心區） */
    const P={1:[[20,15]],2:[[13,9],[27,21]],3:[[11,7],[20,15],[29,23]],
      4:[[12,8],[28,8],[12,22],[28,22]],
      5:[[12,7],[28,7],[20,15],[12,23],[28,23]],
      6:[[12,6],[28,6],[12,15],[28,15],[12,24],[28,24]],
      7:[[11,5],[20,5],[29,5],[12,15],[28,15],[12,25],[28,25]],
      8:[[12,5],[28,5],[12,12],[28,12],[12,19],[28,19],[12,26],[28,26]],
      9:[[11,5],[20,5],[29,5],[11,15],[20,15],[29,15],[11,25],[20,25],[29,25]]};
    return P[n]||[];};
  const drawHalf=(n,yOff)=>{
    layout(n).forEach(([cx,cy])=>pip(cx,yOff+cy,n===1||n===4));};
  if(st.kind===6){ /* 推筒子：0白板無點、1-9筒子點數 */
    if(tile>0)drawHalf(tile,14);
  }else{ /* 天九：上下兩半點數（TJ_VALUES兩位數） */
    const v=TJ_VALUES[tile];
    drawHalf(Math.floor(v/10),0);drawHalf(v%10,29);
  }
  return e;
}
function renderDomino(st){
  ngTitle(st,st.kind);
  txt(120,6,ngName(st,st.dealer)+'為莊家　最小注 '+fmt(st.minBet)+ /* game17 F：標題/右家牌/玩家牌不溢出不壓訊息列 */
    '　最大注 '+fmt(st.maxBet)+(st.bet?'　下注 '+fmt(st.bet):''),
    {size:14,w:400,align:'center',color:'#ccc'});
  const pos=[[230,262],[st.kind===6?452:500,110],[230,52],[36,110]];
  for(let i=0;i<4;i++){
    const[x,y]=pos[i];
    txt(Math.min(x,496),y-20,ngName(st,i)+(i===st.dealer?'（莊）':''),
      {size:13,w:140,fit:true,lh:1.2,color:i===st.dealer?COL_YEL:'#fff'});
    /* game18 A2 HELP06-1/HELP10-1：押注後才發牌。下注階段
       玩家牌面朝下，改前先發牌亮牌再選注額，可看牌決定注額。 */
    const show=(i===0&&st.phase!=='bet')||st.phase==='settle';
    if(i===0&&st.phase!=='settle'&&st.phase!=='bet'&&st.kind===6){
      st.hands[0].forEach((t,ci)=>{
        const cx=230+ci*48,cy=262-(st.sel.has(ci)?14:0);
        tileEl(st,t,cx,cy,false);
        hot(cx,cy,40,58,'選牌'+(ci+1),()=>{
          st.sel.has(ci)?st.sel.delete(ci):st.sel.add(ci);renderDomino(st);
        },{noTouch:true,tip:t===0?'白板':t+'筒',tipDelay:0}); /* 牌名停留提示，不上畫面文字 */
      });
    }else{
      let tiles=st.duns[i]?st.duns[i].flat():st.hands[i];
      /* game18 A2 HELP10-1調牌：較大者在左（帶頭牌）。天九
         顯示依牌組序排列，改前照發牌順序左右不定。 */
      if(st.kind===10)tiles=tiles.slice().sort((a,b)=>
        Math.floor(a/2)-Math.floor(b/2));
      tiles.forEach((t,ci)=>tileEl(st,t,x+ci*44,y,!show));
      if(show&&st.duns[i])txt(i===0?x+186:Math.min(x,466),i===0?y+20:y+62,
        st.kind===6?'前'+ttEval(st.duns[i][0]).label+
          ' 後'+ttEval(st.duns[i][1]).label:tjLabel(st.duns[i][0]),
        {size:12,w:170,fit:true,lh:1.2});
    }
  }
  if(st.msg)ngMsg(st.msg,326); /* game15 D：msg 不壓下注/調牌鈕 */
  if(st.phase==='bet'){
    chipSelector(st,()=>renderDomino(st));
    visibleHot(180,352,110,44,'下注'+fmt(st.denom),()=>{
      if(st.bet+st.denom>st.maxBet){st.msg=STR(1019);return renderDomino(st);}
      if(st.bet+st.denom>ngCash(st)){st.msg=STR(1017);return renderDomino(st);}
      st.bet+=st.denom;sfx('chipdrop');
      st.msg='下注 '+fmt(st.bet);renderDomino(st);
    },{touchLabel:'下注 '+fmt(st.denom),touchOrder:0});
    visibleHot(300,352,100,44,'確定調牌',()=>{
      if(st.bet<st.minBet){st.msg=st.bet===0?STR(1037):STR(1020);
        return renderDomino(st);}
      st.phase='arrange';
      st.msg=st.kind===6?'選2張作前道（前道不得大於後道）':'確定後開牌'; /* game18 A2：等大可調牌，訊息與判定一致（game17 F漏改此處） */
      renderDomino(st);
    },{touchRole:'primary'});
    visibleHot(410,352,80,44,'清除下注',()=>{st.bet=0;renderDomino(st);},
      {touchRole:'secondary',touchOrder:2});
  }else if(st.phase==='arrange'){
    visibleHot(220,352,110,44,'開牌',()=>dominoConfirm(st),{touchRole:'primary'});
    if(st.kind===6)visibleHot(340,352,100,44,'自動調牌',()=>{
      st.duns[0]=ttAutoArrange(st.hands[0]);
      dominoAiArrange(st);dominoSettle(st);
    },{touchOrder:1});
  }else{
    visibleHot(270,352,100,44,STR(1079),()=>ngNext(st,st.kind,()=>{
      const opts=Object.assign({},st.opts,{dealer:st.nextDealer});
      startDomino(st.kind,st.mode,opts);
    }),{touchRole:'primary',tip:STR(1079)});
  }
  ngLeave(st,st.kind,()=>renderDomino(st),null,null);
  buildTouch();
}

/* ===== 麻將(16) HELP16 台灣十六張：台數表逐項實作（莊/門清/門風/風圈/
   花牌/槓上開花/三元/平胡/三暗刻/全求/花槓/門清自摸/碰碰胡/小三元/
   混一色/四暗刻/清一色/四槓/五暗刻/大三元/小四喜/天聽/天胡/大四喜）；
   過水字串「尚未完成『過水』動作，現在不能胡牌！」(0x4342d9)、
   流局字串(0x434140)、結算字串台數/戰果(0x43b5d6起)。
   基底/每台：場所24 500/500（資訊框「基底/每台」格式 0x42a5da）；
   放槍者付基底+台數x每台、自摸三家各付（公式推定明標）。
   AI 吃牌/防守策略、圈風（東圈）推定。 ===== */
let mahjong=null;
const MJ_NAMES=[];
['萬','筒','條'].forEach(suit=>{for(let n=1;n<=9;n++)
  MJ_NAMES.push('一二三四五六七八九'[n-1]+suit);});
MJ_NAMES.push('東','南','西','北','中','發','白',
  '春','夏','秋','冬','梅','蘭','菊','竹');
function mjCounts(tiles){
  const c=Array(34).fill(0);
  tiles.forEach(t=>{if(t<34)c[t]++;});
  return c;
}
function mjDecompose(counts,sets){
  /* 回傳 sets 陣列 [{type:'seq'|'trip',tile}] 或 null（不含將） */
  let i=counts.findIndex(n=>n>0);
  if(i<0)return sets;
  if(counts[i]>=3){
    counts[i]-=3;
    const r=mjDecompose(counts,sets.concat([{type:'trip',tile:i}]));
    counts[i]+=3;if(r)return r;
  }
  if(i<27&&i%9<=6&&counts[i+1]>0&&counts[i+2]>0){
    counts[i]--;counts[i+1]--;counts[i+2]--;
    const r=mjDecompose(counts,sets.concat([{type:'seq',tile:i}]));
    counts[i]++;counts[i+1]++;counts[i+2]++;if(r)return r;
  }
  return null;
}
function mjWinInfo(hand,melds){
  /* hand 含胡牌張；melds [{type:'chi'|'pong'|'kong'|'ankong',tile}] */
  const counts=mjCounts(hand);
  const need=5-melds.length;
  for(let pair=0;pair<34;pair++){
    if(counts[pair]<2)continue;
    counts[pair]-=2;
    const sets=mjDecompose(counts.slice(),[]);
    counts[pair]+=2;
    if(sets&&sets.length===need)return{pair,sets};
  }
  return null;
}
function mjTai(st,p,winTile,selfDraw,kongWin,from){
  /* 台數證據：自摸版0x43f3f0/放炮版0x43fe60/天胡版0x440870逐項加台。
     莊家台=1+2*連莊（HELP16-1連一拉一共三台、連二拉二五台）：
     自摸時胡家為莊才計入台數，非莊胡時莊家付款另加（見mjSettle）；
     放炮時胡家或放炮者為莊皆計入。門清1與自摸1分開計（原版無
     「門清自摸三台/不求人」字串，改前合併3台為誤）。平胡2僅放炮版
     有（0x44070a），條件HELP16-3：五組順子+將、無門清/字牌/花牌、
     兩面聽（單吊/中洞不算）。風圈=圈風牌（0x489970，東起進圈），
     非固定東。海底撈月1（0x43f662，摸最後一張自摸）。天胡總台16
     （0x4408cc ebx=0x10，非疊加）。 */
  const info=mjWinInfo(st.hands[p],st.melds[p]);
  if(!info)return null;
  if(st.firstDraw&&p===st.dealer&&selfDraw)
    return{total:16,tai:['天胡 16台'],info};
  if(st.tianTing&&p===st.dealer)
    return{total:16,tai:['天聽 16台'],info};
  /* game19 A HELP16-8天聽十六台：莊家首打後聽牌，之後胡牌計16台
     （總台比照天胡推定明標；改前未實作） */
  const melds=st.melds[p];
  const allSets=info.sets.concat(melds.map(m=>({
    type:m.type==='chi'?'seq':'trip',tile:m.tile,open:m.type!=='ankong'})));
  const tai=[];let total=0;
  const add=(name,n)=>{tai.push(name+' '+n+'台');total+=n;};
  const seatWind=(p-st.dealer+4)%4;
  const dealerTai=1+st.dealerStreak*2;
  const concealed=melds.every(m=>m.type==='ankong');
  if(selfDraw)add('自摸',1);
  if(p===st.dealer||(!selfDraw&&from===st.dealer))
    add(st.dealerStreak>0?'莊家連'+st.dealerStreak+'拉'+st.dealerStreak:'莊家',dealerTai);
  if(concealed)add('門清',1);
  const tripTiles=allSets.filter(x=>x.type==='trip').map(x=>x.tile);
  if(tripTiles.includes(27+seatWind))add('門風',1);
  if(tripTiles.includes(27+(st.roundWind||0)))add('風圈',1);
  if(selfDraw&&st.wall.length===0)add('海底撈月',1);
  st.flowers[p].forEach(f=>{if(f%4===seatWind)add('花牌',1);});
  if(kongWin)add('槓上開花',1);
  [31,32,33].forEach(t=>{if(tripTiles.includes(t))add('三元牌',1);});
  let ankou=info.sets.filter(x=>x.type==='trip').length+
    melds.filter(m=>m.type==='ankong').length;
  /* game17 F：放炮胡的刻子由捨牌湊成不算暗刻（三/四/五暗刻台數） */
  if(!selfDraw&&winTile!=null&&info.sets.some(x=>x.type==='trip'&&x.tile===winTile))ankou--;
  const allSeq=allSets.every(x=>x.type==='seq');
  if(!selfDraw&&allSeq&&info.pair<27&&!st.flowers[p].length&&!concealed&&
     winTile!=null&&winTile<27){
    /* game18 A2 HELP16-3兩面聽：胡牌張在順子兩端且非邊張。
       改前中洞（順子中間張）誤算平胡、邊張123/789誤算、
       兩面789（胡9）與567（胡5）反而不算。r為0起點數-1：
       順子起點=胡牌張須點數<=7，終點=胡牌張須點數>=4。 */
    const r=winTile%9;
    const twoSided=info.sets.some(x=>x.type==='seq'&&
      ((x.tile===winTile&&r>=1&&r<=5)||(x.tile===winTile-2&&r>=3&&r<=7)));
    /* game19 A HELP16-3兩面聽：邊張胡1(23)/胡7(89)/胡9(78)不算平胡，
       改前三種邊張皆誤算（實測）；兩面胡3(45)/胡8(67)照算 */
    if(twoSided)add('平胡',2);
  }
  if(ankou===3)add('三暗刻',2);
  if(melds.length===5&&!selfDraw&&melds.every(m=>m.type!=='ankong'))
    add('全求',2); /* game19 A HELP16-4全求：除單吊外全吃或碰、槓。
    改前含暗槓/自摸亦計全求；改明副露五組且放炮胡才計（推定明標） */
  const fl=st.flowers[p];
  if([0,1].some(g=>[0,1,2,3].every(k=>fl.includes(g*4+k))))add('同組花',2);
  if(allSets.every(x=>x.type==='trip'))add('碰碰胡',4);
  const dragonTrips=[31,32,33].filter(t=>tripTiles.includes(t)).length;
  if(dragonTrips===2&&[31,32,33].includes(info.pair))add('小三元',4);
  if(dragonTrips===3)add('大三元',8);
  const suits=new Set(st.hands[p].concat(melds.flatMap(m=>[m.tile]))
    .filter(t=>t<27).map(t=>Math.floor(t/9)));
  const hasHonor=st.hands[p].some(t=>t>=27)||melds.some(m=>m.tile>=27);
  if(suits.size===1&&hasHonor)add('混一色',4);
  if(suits.size===1&&!hasHonor)add('清一色',8);
  if(ankou===4)add('四暗刻',5);
  if(ankou===5)add('五暗刻',8);
  if(melds.filter(m=>m.type==='kong'||m.type==='ankong').length===4)
    add('四槓牌',8);
  const windTrips=[27,28,29,30].filter(t=>tripTiles.includes(t)).length;
  if(windTrips===3&&[27,28,29,30].includes(info.pair))add('小四喜',8);
  if(windTrips===4)add('大四喜',16);
  return{total,tai,info};
}
function startMahjong(mode,opts){
  const o=ngOpts(mode,opts,500,500);
  /* 底/台：比賽/場所脈絡用注額上下限（0x433d89 state+0x28/0x2c），
     休閒預設底30000/台10000（0x433db0/0x433dba）；改前休閒500/500誤。
     圈風0x489970東起，莊家過北家進圈（0x438ea0），跨局保留。 */
  const inMatch=mode==='rpg'||(opts&&opts.minBet);
  mahjong=Object.assign(o,{phase:'play',dealer:(opts&&opts.dealer)||0,
    dealerStreak:(opts&&opts.dealerStreak)||0,
    roundWind:(opts&&opts.roundWind)||0,
    base:inMatch?o.minBet:30000,perTai:inMatch?o.maxBet:10000,
    wall:[],hands:[[],[],[],[]],
    melds:[[],[],[],[]],flowers:[[],[],[],[]],discards:[[],[],[],[]],
    turn:0,drawn:null,msg:'',net:0,claim:null,lastDiscard:null,
    passHu:[false,false,false,false],firstDraw:true,tianTing:false,results:null,taiInfo:null});
  const st=mahjong;
  if(ngCash(st)<st.base)return msgBox(STR(1017),st.back||(st.mode==='rpg'?showTown:showLeisure));
  const deck=[];
  for(let t=0;t<34;t++)for(let k=0;k<4;k++)deck.push(t);
  for(let f=34;f<42;f++)deck.push(f);
  for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));
    [deck[i],deck[j]]=[deck[j],deck[i]];}
  st.wall=deck;
  for(let i=0;i<4;i++)for(let k=0;k<16;k++)st.hands[i].push(st.wall.pop());
  for(let i=0;i<4;i++)mjReplaceFlowers(st,i);
  st.hands.forEach(h=>h.sort((a,b)=>a-b));
  sceneMusic(6);sfx('pokwash');
  mjDraw(st,st.dealer,false);
}
function mjReplaceFlowers(st,p){
  let changed=true;
  while(changed){
    changed=false;
    const idx=st.hands[p].findIndex(t=>t>=34);
    if(idx>=0&&st.wall.length){
      st.flowers[p].push(st.hands[p][idx]-34);
      st.hands[p][idx]=st.wall.pop();changed=true;
    }
  }
}
function mjDraw(st,p,kongWin){
  if(!st.wall.length)return mjDrawGame(st);
  st.turn=p;st.phase='play';st.claim=null;
  let t=st.wall.pop(),flowerWin=false;
  while(t>=34){ /* 摸花補牌 */
    st.flowers[p].push(t-34);flowerWin=true;
    if(!st.wall.length)return mjDrawGame(st);
    t=st.wall.pop();
  }
  /* game18 A2 HELP16-3槓上開花：因摸到花牌或明槓、暗槓而
     補牌，補牌後胡牌加一台。改前摸花補牌不計（game17 F
     無證據移除），改摸花補牌亦計。 */
  st.hands[p].push(t);st.drawn=t;st.kongWin=!!kongWin||flowerWin;
  st.msg='';
  if(mjWinInfo(st.hands[p],st.melds[p])&&
     (p!==0||(st.autoHu&&!st.passHu[0])))return mjSettle(st,p,true,-1); /* game18 A2：過水未解除不得自摸胡牌 */
  renderMahjong(st);
}
function mjDrawGame(st){
  if(st.phase==='settle')return; /* game16 A：流局重入防rpgSettle重複計 */
  st.phase='settle';st.winner=null;st.net=0;st.results=[0,0,0,0];
  st.msg='流局，重新再來！';
  if(window.rpgSettle)rpgSettle(16,0,st.mode);
  renderMahjong(st);
}
function mjDiscard(st,p,tile){
  if(st.phase!=='play'||st.turn!==p)return;
  const idx=st.hands[p].indexOf(tile);if(idx<0)return;
  st.hands[p].splice(idx,1);
  st.hands[p].sort((a,b)=>a-b);
  st.discards[p].push(tile);st.lastDiscard={p,tile};
  if(st.firstDraw&&p===st.dealer){ /* game19 A 天聽判定：首打後聽牌 */
    const hand=st.hands[p];
    st.tianTing=Array.from({length:34},(_,t)=>t).some(t=>
      hand.filter(x=>x===t).length<4&&mjWinInfo(hand.concat([t]),st.melds[p]));}
  st.drawn=null;st.firstDraw=false;
  st.passHu[p]=false; /* 自己打牌後過水解除 */
  sfx('pokdraw');
  /* 他家胡/碰/槓判定（順序：胡優先） */
  for(let k=1;k<=3;k++){
    const q=(p+k)%4;
    if(!st.passHu[q]&&mjWinInfo(st.hands[q].concat([tile]),st.melds[q])){
      if(q===0){st.phase='claim';st.claim={type:'hu',from:p,tile,k};
        st.msg='';return renderMahjong(st);}
      st.hands[q].push(tile);st.discards[p].pop(); /* game18 A2：AI胡牌捨牌移入胡家手牌，改前捨牌池殘留同一張（玩家胡牌有pop） */
      return mjSettle(st,q,false,p);
    }
  }
  /* game19 A：槓優先於碰（改前依座位序，下家碰搶先對家槓，實測）；
     claim.k記錄已判定順位，過牌後不給已判定AI第二次機率機會 */
  for(const passType of['kong','pong'])for(let k=1;k<=3;k++){
    const q=(p+k)%4;
    const cnt=st.hands[q].filter(t=>t===tile).length;
    if(passType==='kong'&&cnt>=3){
      if(q===0){st.phase='claim';st.claim={type:'kong',from:p,tile,k};
        st.msg='';return renderMahjong(st);}
      return mjClaimMeld(st,q,'kong',tile,p);
    }
    if(passType==='pong'&&cnt===2){
      if(q===0){st.phase='claim';st.claim={type:'pong',from:p,tile,k};
        st.msg='';return renderMahjong(st);}
      if(Math.random()<0.8)return mjClaimMeld(st,q,'pong',tile,p);
    }
  }
  /* 玩家吃牌（上家打出） */
  if(p===3){
    const h=st.hands[0],opts=[];
    if(tile<27){
      const r=tile%9;
      [[-2,-1],[-1,1],[1,2]].forEach(([a,b])=>{
        if(r+a>=0&&r+b<=8&&h.includes(tile+a)&&h.includes(tile+b))
          opts.push([tile+a,tile+b]);});
    }
    if(opts.length){st.phase='claim';
      st.claim={type:'chi',from:p,tile,opts};
      st.msg='';return renderMahjong(st);}
  }
  /* AI吃牌（推定策略）：下家AI有順子可吃且手牌多順子時吃，
     改前AI永不吃牌、副露只靠碰槓 */
  const q=(p+1)%4;
  if(q!==0&&tile<27){
    const h=st.hands[q],r=tile%9;let chiOpt=null;
    [[-2,-1],[-1,1],[1,2]].forEach(([a,b])=>{
      if(r+a>=0&&r+b<=8&&h.includes(tile+a)&&h.includes(tile+b)&&
         !chiOpt)chiOpt=[tile+a,tile+b];});
    if(chiOpt&&Math.random()<0.5){
      chiOpt.forEach(t=>h.splice(h.indexOf(t),1));
      st.melds[q].push({type:'chi',tile:Math.min(tile,...chiOpt)});
      st.discards[p].pop();st.turn=q;st.phase='play';st.drawn=null;
      sfx('chipdrop');return renderMahjong(st);
    }
  }
  mjDraw(st,(p+1)%4,false);
}
function mjAfterKong(st,p){ /* game19 A HELP16-7四槓：單獨完成四槓
   即以胡牌計算本局結束（改前須補牌胡才計四槓台，否則繼續打） */
  const n=st.melds[p].filter(m=>m.type==='kong'||m.type==='ankong').length;
  if(n>=4)return mjSettle(st,p,true,-1,{fourKong:true});
  return mjDraw(st,p,true);
}
function mjClaimMeld(st,q,type,tile,from){
  const need=type==='kong'?3:2;
  for(let k=0;k<need;k++)
    st.hands[q].splice(st.hands[q].indexOf(tile),1);
  st.melds[q].push({type,tile});
  st.hands[q].sort((a,b)=>a-b); /* game17 F：吃碰槓後手牌重排，顯示/選牌不亂序 */
  st.discards[from].pop();
  st.msg=ngName(st,q)+' '+(type==='kong'?'槓':'碰')+' '+MJ_NAMES[tile];
  sfx('chipdrop');
  if(type==='kong')return mjAfterKong(st,q);
  st.turn=q;st.phase='play';st.claim=null;st.drawn=null;
  renderMahjong(st);
}
function mjPlayerClaim(action,chiOpt){
  const st=mahjong;
  if(st.phase!=='claim'||!st.claim)return;
  const{type,from,tile}=st.claim;const claimK=st.claim.k||0;
  if(action==='pass'){
    if(type==='hu')st.passHu[0]=true; /* 過水 */
    st.claim=null;
    if(type==='chi')return mjDraw(st,(from+1)%4,false);
    /* game19 A：吃牌claim前碰/槓已判定完畢，改前過吃後AI碰機率
       重擲第二次機會（實測）；過吃直接下家摸牌 */
    /* game18 A2：玩家過胡後，順序在玩家之後的AI若可胡仍須
       胡牌（改前mjDiscard遇玩家claim即返回，後位AI胡牌被跳過，
       直接進碰/槓判定）。 */
    for(let k=1;k<=3;k++){
      const q=(from+k)%4;if(q===0)continue;
      if(!st.passHu[q]&&mjWinInfo(st.hands[q].concat([tile]),st.melds[q])){
        st.hands[q].push(tile);st.discards[from].pop();
        return mjSettle(st,q,false,from);}
    }
    /* 過牌後後續判定：只判定玩家順位之後未判定者（hu claim時
       碰/槓尚未判定全查；pong/kong claim只查k>claimK），
       槓優先於碰；已判定AI不重擲碰機率（game19 A） */
    const startK=type==='hu'?1:claimK+1;
    for(const passType of['kong','pong'])for(let k=startK;k<=3;k++){
      const q=(from+k)%4;if(q===0)continue;
      const cnt=st.hands[q].filter(t=>t===tile).length;
      if(passType==='kong'&&cnt>=3)return mjClaimMeld(st,q,'kong',tile,from);
      if(passType==='pong'&&cnt===2&&Math.random()<0.8)
        return mjClaimMeld(st,q,'pong',tile,from);
    }
    const q=(from+1)%4; /* game16 A：玩家過牌後下家AI吃牌判定，改前註解有寫但未實作 */
    if(q!==0&&tile<27){
      const h=st.hands[q],r=tile%9;let chiOpt=null;
      [[-2,-1],[-1,1],[1,2]].forEach(([a,b])=>{
        if(r+a>=0&&r+b<=8&&h.includes(tile+a)&&h.includes(tile+b)&&!chiOpt)
          chiOpt=[tile+a,tile+b];});
      if(chiOpt&&Math.random()<0.5){
        chiOpt.forEach(t=>h.splice(h.indexOf(t),1));
        st.melds[q].push({type:'chi',tile:Math.min(tile,...chiOpt)});
        st.discards[from].pop();st.turn=q;st.phase='play';st.drawn=null;
        sfx('chipdrop');return renderMahjong(st);}
    }
    return mjDraw(st,(from+1)%4,false);
  }
  if(action==='pong'&&type==='kong')
    return mjClaimMeld(st,0,'pong',tile,from); /* game18 A2：可槓時亦可選擇只碰，改前被迫槓牌補牌 */
  if(type==='hu'){
    if(st.passHu[0]){st.msg='尚未完成『過水』動作，現在不能胡牌！';
      return renderMahjong(st);}
    st.hands[0].push(tile);st.discards[from].pop();
    return mjSettle(st,0,false,from);
  }
  if(type==='chi'&&chiOpt){
    chiOpt.forEach(t=>st.hands[0].splice(st.hands[0].indexOf(t),1));
    st.hands[0].sort((a,b)=>a-b);
    st.melds[0].push({type:'chi',tile:Math.min(tile,...chiOpt)});
    st.discards[from].pop();st.claim=null;
    st.turn=0;st.phase='play';st.drawn=null;
    st.msg='';
    return renderMahjong(st);
  }
  mjClaimMeld(st,0,type,tile,from);
}
function mjPlayerKong(){
  const st=mahjong;
  if(st.phase!=='play'||st.turn!==0)return;
  const counts=mjCounts(st.hands[0]);
  const an=counts.findIndex(n=>n===4);
  if(an>=0){
    st.hands[0]=st.hands[0].filter(t=>t!==an);
    st.melds[0].push({type:'ankong',tile:an});
    st.msg='暗槓 '+MJ_NAMES[an];
    return mjAfterKong(st,0);
  }
  const pong=st.melds[0].find(m=>m.type==='pong'&&st.hands[0].includes(m.tile));
  if(pong){
    st.hands[0].splice(st.hands[0].indexOf(pong.tile),1);
    pong.type='kong';st.msg='加槓 '+MJ_NAMES[pong.tile];
    return mjAfterKong(st,0);
  }
  renderMahjong(st);
}
function mjAiTurn(){
  const st=mahjong;
  if(!st||st.phase!=='play'||st.turn===0)return;
  const p=st.turn;
  /* 暗槓/加槓（推定）：改前AI永不加槓 */
  const counts=mjCounts(st.hands[p]);
  const an=counts.findIndex(n=>n===4);
  if(an>=0&&Math.random()<0.8){
    st.hands[p]=st.hands[p].filter(t=>t!==an);
    st.melds[p].push({type:'ankong',tile:an});
    return mjAfterKong(st,p);
  }
  const pong=st.melds[p].find(m=>m.type==='pong'&&st.hands[p].includes(m.tile));
  if(pong&&Math.random()<0.8){
    st.hands[p].splice(st.hands[p].indexOf(pong.tile),1);
    pong.type='kong';return mjAfterKong(st,p);
  }
  /* 打孤張字牌/邊張（推定策略） */
  const hand=st.hands[p];
  const score=t=>{
    let s=counts[t]*10;
    if(t<27){const r=t%9;
      if(r>0)s+=counts[t-1]*3;if(r<8)s+=counts[t+1]*3;
      if(r>1)s+=counts[t-2];if(r<7)s+=counts[t+2];}
    return s;
  };
  const tile=hand.slice().sort((a,b)=>score(a)-score(b))[0];
  mjDiscard(st,p,tile);
}
function mjSettle(st,winner,selfDraw,from,opt){
  if(st.phase==='settle')return; /* game16 A：結算重入防重複付款 */
  st.phase='settle';st.winner=winner;
  const winTile=st.hands[winner][st.hands[winner].length-1];
  let info=mjTai(st,winner,selfDraw?st.drawn:winTile,selfDraw,
    opt&&opt.fourKong?false:st.kongWin&&selfDraw,from);
  if(opt&&opt.fourKong&&(!info||info.total<8))
    info={total:8,tai:['四槓牌 8台']}; /* 四槓即胡至少八台，付款比照自摸推定 */
  st.taiInfo=info;
  /* 付款（0x43fc00自摸/0x440746放炮）：每付者 底+台*每台。
     自摸非莊胡：莊家另加莊家台(1+2連莊)付款（0x43fc76/0x43fd79），
     改前三家等額少收莊家台。放炮：莊家台已計入台數（胡/放炮為莊）。 */
  const tai=info?info.total:0;
  const amount=st.base+tai*st.perTai;
  const dealerTai=1+st.dealerStreak*2;
  st.results=[0,0,0,0];
  if(selfDraw){
    for(let i=0;i<4;i++)if(i!==winner){
      const pay=amount+((winner!==st.dealer&&i===st.dealer)?
        dealerTai*st.perTai:0);
      st.results[i]-=pay;st.results[winner]+=pay;}
  }else{
    st.results[from]-=amount;st.results[winner]+=amount;
  }
  const net=ngSettleCash(st,16,st.results[0]);
  /* 戰果字串原版：自摸/下家自摸/對家自摸/上家自摸、
     胡牌，%s放炮(%s)（0x47b2a0起）；台數:%d台；結果:贏了/輸了 */
  const rel=['','下家','對家','上家'][(winner+4)%4]||'';
  const zhan=selfDraw?(winner===0?'自摸':rel+'自摸'):
    (winner===0?'胡牌，'+ngName(st,from)+'放炮':
      rel+'胡牌，'+ngName(st,from)+'放炮');
  st.msg='戰果:'+zhan+'　台數:'+tai+'台 '+(info?info.tai.join('、'):'')+
    '　'+(net>0?'結果:贏了'+fmt(net)+'元':net<0?'結果:輸了'+fmt(-net)+'元':'結果:沒輸贏');
  sfx(net>0?'mjwin':net<0?'mjlose':'push');
  renderMahjong(st);
}
/* game17 F 麻將外觀查證（原版資產，game16 為自創綠底文字牌）：
   牌圖組載入 0x43b950：mjbkop/mjbkup/mjbkdw（牌背）、mjb%d（大牌
   34x48）、mjst%d/mjs%d/mjsop%d（小牌 25x36）、mjsup%d/mjsdw%d
   （橫牌 35x27）、mjflw（大花 34x48）/mjflw_s（小花 15x15）、
   mjalert（放棄胡牌過水 25x108）、mjwind（東南西北 13x13）、
   mjindex（7x7 指示點）、mjbkicon/mjhdark/mjvdark（暗牌）。
   牌碼 suit*10+rank（0x43c2d5 drawTile：code/10-1 選圖組、
   (code%10-1)*格高切格；suit0=條1=筒2=萬3=字牌中白發東南西北，
   逐格實看 MJB0-3/MJFLW 確認；code>40 花牌 mjflw）。
   無 TAB16 桌布（BMP2 只有 TAB00-15，麻將桌面原版自繪）；
   桌面綠取 MJSEA1 底色採樣 #205c01（推定明標，MJSEA1/MJBONUS/
   mjcircle 檔名未見於 g2k.exe 字串表，未採用）。
   座標表 0x47a900 起：對家手牌面 (137,7) 400x72、花 (137,48)
   步15；左家 (10,41)、花 (40,307) 步-15；右家 (579,47)、花
   (594,61) 步15；玩家手牌面 (28,330) 578x59、花 (557,321) 步-15；
   玩家副露組 (28/164/300/436,341)。捨牌池/按鈕列座標無完整
   證據，依座位對稱推定明標。資產皆已在包內 image/BMP/MJ*.webp，
   本輪不新增圖片（image 不增量）。 */
function mjTileSprite(t,kind,x,y){
  /* kind: B大34x48 / S小25x36 / ST立25x36 / OP副露25x36 /
     DW左橫35x27 / UP右橫35x27；t 0-33 牌、34-41 花 */
  if(t>=34){ /* 花牌：大 mjflw 格48、小 mjflw_s 格15（0x43c310） */
    if(kind==='B')return sprite('mjflw',x,y,34,48,(t-34)*48,384);
    return sprite('mjflw_s',x,y,15,15,(t-34)*15,120);
  }
  let suit,cell;
  if(t<9){suit=2;cell=t;}              /* 萬 -> MJB2 */
  else if(t<18){suit=1;cell=t-9;}      /* 筒 -> MJB1 */
  else if(t<27){suit=0;cell=t-18;}     /* 條 -> MJB0 */
  else{suit=3;cell=[3,4,5,6,0,2,1][t-27];} /* 東南西北中發白->中白發東南西北 */
  const dims={B:[34,48,'mjb'],S:[25,36,'mjs'],ST:[25,36,'mjst'],
    OP:[25,36,'mjsop'],DW:[35,27,'mjsdw'],UP:[35,27,'mjsup']}[kind];
  const totalH=(suit<3?9:7)*dims[1];
  return sprite(dims[2]+suit,x,y,dims[0],dims[1],cell*dims[1],totalH);
}
function mjMeldTiles(st,i,x,y,stepX,kind){
  /* 副露牌面依座位方向：玩家 mjs 正向、對家 mjsop 倒置（逐格實看
     MJSOP 萬/字牌皆上下顛倒）、左家 mjsdw/右家 mjsup 橫牌；
     吃=順子三張、碰=三張、槓=四張、暗槓=兩端暗牌＋中間兩張面
     （暗牌 mjvdark/mjhdark，推定明標） */
  kind=kind||'S';
  const dark=(kind==='DW'||kind==='UP')?['mjhdark',35,27]:['mjvdark',25,36];
  let cx=x;
  st.melds[i].forEach(m=>{
    const tiles=m.type==='chi'?[m.tile,m.tile+1,m.tile+2]:
      m.type==='pong'?[m.tile,m.tile,m.tile]:
      [m.tile,m.tile,m.tile,m.tile];
    tiles.forEach((t,k)=>{
      if(m.type==='ankong'&&(k===0||k===3))img(dark[0],cx,y,dark[1],dark[2]);
      else mjTileSprite(t,kind,cx,y);
      cx+=stepX;});
    cx+=6;});
  return cx;
}
function renderMahjong(st){
  ngTitle(st,16);
  rect(0,0,640,400,'#205c01'); /* 桌面綠（MJSEA1 採樣，推定） */
  /* 原版字串：十六張麻將/東風東（圈風+門風，0x47a580表）/賭本:%d元
     （0x47a6b8/0x47a600）；置左上不壓對家手牌面 (137,7) */
  txt(8,4,'十六張麻將',{size:14,w:120,color:'#fff',real:true});
  txt(8,24,'東南西北'[st.roundWind||0]+'風'+
    '東南西北'[(0-st.dealer+4)%4]+'　賭本:'+fmt(st.base)+'元',
    {size:12,w:128,fit:true,color:'#ccc',real:true});
  /* 中央圈風指示：mjwind 格13（0x436c52，圈風 0x489970）＋
     mjindex 指示點（0x436c83）；座標推定置桌面中央 */
  if(st.phase!=='settle'){ /* game17 F：結算列牌時中央圈風/過水圖不壓牌列 */
    sprite('mjwind',313,178,13,13,(st.roundWind||0)*13,52);
    txt(292,196,'東南西北'[st.roundWind||0]+'風',
      {size:13,w:56,align:'center',color:COL_YEL,real:true});
    if(st.passHu[0])img('mjalert',586,150,25,108); /* 放棄胡牌過水（避右家牌背/玩家副露） */
  }
  const nameAt=(i,x,y,w,align)=>{
    txt(x,y,ngName(st,i)+(i===st.dealer?'（莊）':''),
      {size:13,w,align:align||'left',fit:true,
       color:st.turn===i&&st.phase!=='settle'?COL_YEL:'#fff',real:true});
    if(st.turn===i&&st.phase!=='settle')
      sprite('mjindex',align==='right'?x+w-2:x-9,y+3,7,7,0,28);};
  if(st.phase==='settle'){
    for(let i=0;i<4;i++){
      nameAt(i,36,84+i*54,110);
      /* game18 D：結算步距自適應——多槓時手牌+副露總張數達20-22，
         固定步距24右緣溢出被切（3槓646/5槓706）；總寬超492縮步距 */
      const _mt=st.melds[i].reduce((a,m)=>a+
        (m.type==='pong'||m.type==='chi'?3:4),0);
      const _slots=st.hands[i].length+_mt+st.melds[i].length*0.25+0.34;
      const _step=Math.min(24,Math.floor(492/_slots));
      let cx=140;
      st.hands[i].forEach(t=>{mjTileSprite(t,'S',cx,78+i*54);cx+=_step;});
      mjMeldTiles(st,i,cx+8,78+i*54,_step);
      st.flowers[i].forEach((f,k)=>
        mjTileSprite(34+f,'S',140+k*15,64+i*54));
    }
    visibleHot(270,320,100,44,STR(1079),()=>ngNext(st,16,()=>{
      /* 莊家輪替（0x438ea0）：胡家連莊+1；否則莊家+1、連莊歸零，
         莊家由北家(3)過莊時圈風+1。流局「重新再來」莊家不變（推定）。 */
      const draw=st.winner==null;
      const nextDealer=draw||st.winner===st.dealer?st.dealer:(st.dealer+1)%4;
      const opts=Object.assign({},st.opts,{
        dealer:nextDealer,
        dealerStreak:st.winner===st.dealer?st.dealerStreak+1:
          draw?st.dealerStreak:0,
        roundWind:((st.roundWind||0)+
          (!draw&&st.winner!==st.dealer&&st.dealer===3?1:0))%4});
      startMahjong(st.mode,opts);
    }),{touchRole:'primary',tip:STR(1079)});
  }else{
    /* 對家(2)：牌背 mjbkop (137,7) 步25（0x43c418 組座標表）；
       花 mjflw_s (137,48) 步15；副露 mjsop 右端左排 */
    nameAt(2,545,10,88,'right');
    for(let k=0;k<st.hands[2].length;k++)
      img('mjbkop',137+k*25,7,25,36);
    st.flowers[2].forEach((f,k)=>mjTileSprite(34+f,'S',137+k*15,48));
    /* game18 D：對家多副露縮步距，左緣不壓左家牌背/花牌列 */
    const _opT=st.melds[2].reduce((a,m)=>a+
      (m.type==='pong'||m.type==='chi'?3:4),0);
    const _opStep=_opT?Math.min(25,Math.floor(400/(_opT+st.melds[2].length*0.24))):25;
    mjMeldTiles(st,2,562-(_opT*_opStep+st.melds[2].length*6),43,_opStep,'OP');
    /* 左家(3)：牌背 mjbkdw (10,41) 步16 疊放；花 (40,307) 步-15；
       副露 mjsop 於 x=32 直排 */
    nameAt(3,28,48,80);
    for(let k=0;k<st.hands[3].length;k++)
      img('mjbkdw',10,41+k*16,15,41);
    st.flowers[3].forEach((f,k)=>mjTileSprite(34+f,'S',40,307-k*15));
    st.melds[3].forEach((m,mi)=>mjMeldTiles({melds:[[m]]},0,30,86+mi*34,35,'DW'));
    /* 右家(1)：牌背 mjbkup (614,47) 步16；花 (594,61) 步15；
       副露 mjsop 於右側直排 */
    nameAt(1,500,284,88,'right'); /* game18 D：上移避操作鈕列（原被「過」鈕蓋住） */
    for(let k=0;k<st.hands[1].length;k++)
      img('mjbkup',614,47+k*16,15,41);
    st.flowers[1].forEach((f,k)=>mjTileSprite(34+f,'S',594,61+k*15));
    st.melds[1].forEach((m,mi)=>mjMeldTiles({melds:[[m]]},0,478,86+mi*34,35,'UP'));
    /* 捨牌池（mjs 小牌面，座標依座位對稱推定）：對家/玩家橫排
       每列8張、左右家直排每列6張，只顯示最近兩列 */
    const pool=(i,x,y,dx,dy,per,kind)=>{
      const ds=st.discards[i].slice(-per*2);
      ds.forEach((t,k)=>mjTileSprite(t,kind,
        x+(k%per)*dx+Math.floor(k/per)*(dx?0:35),
        y+Math.floor(k/per)*(dy?0:36)+(dy?(k%per)*dy:0)));};
    pool(2,220,92,25,0,8,'OP');
    pool(0,220,230,25,0,8,'S'); /* game18 D：上移8px，操作鈕列不蓋捨牌池底列 */
    pool(3,150,118,0,27,6,'DW');
    pool(1,455,118,0,27,6,'UP');
    /* 玩家花 (557,321) 步-15（座標表 0x47a9a8） */
    nameAt(0,28,284,110); /* game18 D：左移上移避操作鈕列（原被吃牌鈕蓋住） */
    st.flowers[0].forEach((f,k)=>mjTileSprite(34+f,'S',557-k*15,321));
    /* 玩家手牌：大牌 mjb 34x48 (28,341) 步34（手牌面 28,330）；
       摸牌張上移8px 標示（適配）；副露 mjsop 續排右端 */
    const hand=st.hands[0];
    hand.forEach((t,i)=>{
      const x=28+i*34,y=341-(t===st.drawn&&i===hand.length-1?8:0);
      mjTileSprite(t,'B',x,y);
      const dupN=hand.filter(u=>u===t).length;
      const dupIdx=hand.slice(0,i+1).filter(u=>u===t).length;
      hot(x,341,34,48,'打'+MJ_NAMES[t],()=>{
        if(st.phase==='play'&&st.turn===0)mjDiscard(st,0,t);
      },{disabled:st.phase!=='play'||st.turn!==0,touchOrder:i,
         tip:MJ_NAMES[t],
         touchLabel:dupN>1?'打'+MJ_NAMES[t]+'（第'+dupIdx+'張）':undefined});
    });
    const _meldW=st.melds[0].reduce((a,m)=>a+
      (m.type==='pong'||m.type==='chi'?81:106),0);
    const _meldX=34+hand.length*34;
    if(_meldX+_meldW<=636)mjMeldTiles(st,0,_meldX,347,25,'S');
    else mjMeldTiles(st,0,636-_meldW,300,25,'S'); /* 手牌未減時副露不溢出畫面 */
    if(st.phase==='claim'&&st.claim){
      const c=st.claim;
      if(c.type==='chi'){
        c.opts.forEach((opt,i)=>{
          visibleHot(70+i*120,302,110,36,'吃'+opt.map(t=>MJ_NAMES[t]).join(''),
            ()=>mjPlayerClaim('chi',opt),{touchOrder:20+i});});
      }else if(c.type==='kong'){
        /* game18 A2：槓/碰兩鈕並列供選擇（改前只有槓鈕） */
        visibleHot(160,302,90,36,'槓',()=>mjPlayerClaim('claim'),
          {touchRole:'primary'});
        visibleHot(260,302,90,36,'碰',()=>mjPlayerClaim('pong'),
          {touchOrder:21});
      }else{
        visibleHot(220,302,100,36,c.type==='hu'?'胡牌':'碰',
          ()=>mjPlayerClaim('claim'),{touchRole:'primary'});
      }
      visibleHot(c.type==='chi'?440:c.type==='kong'?360:340,302,70,36,'過',()=>mjPlayerClaim('pass'), /* game18 A2：槓/碰雙鈕時過鈕右移不重疊 */ /* game18 D：左移避玩家花牌列(557,321) */
        {touchRole:'secondary',touchOrder:30});
    }else if(st.phase==='play'&&st.turn===0){
      if(st.drawn!=null&&!st.passHu[0]&&mjWinInfo(st.hands[0],st.melds[0])) /* game18 A2：過水中不顯示自摸鈕，改前可繞過過水 */
        visibleHot(180,302,100,36,'自摸',()=>mjSettle(st,0,true,-1),
          {touchRole:'primary'});
      const _cnt=mjCounts(st.hands[0]);
      const _canKong=_cnt.some(n=>n===4)||st.melds[0].some(m=>m.type==='pong'&&st.hands[0].includes(m.tile));
      visibleHot(300,302,80,36,'槓',mjPlayerKong,{touchOrder:20,disabled:!_canKong,tip:'槓'});
    }
    if(st.phase==='play'&&st.turn!==0)aiLater(st,dealDelay(750),mjAiTurn) /* game19 D：FastDispatch加速AI推進 */;
  }
  if(st.msg)ngMsg(st.msg,st.phase==='settle'?40:214);
  ngLeave(st,16,()=>renderMahjong(st),null,()=>st.phase==='claim');
  buildTouch();
}
