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
/* 第二十三輪單機追加（張書維指示「地圖延伸出去，底下控制不動」）：戰鬥且寬螢幕時
   邏輯視野寬 VW>640，地圖左右延伸填滿可用寬度、看得到更多地圖；底下 HUD 維持原版
   640x131 尺寸置中（HUDX 偏移），位置/大小/操作不動。原版 640 視野規則、地圖邊界/
   碰撞/出生/射程不改，只擴視野。豎版與非戰鬥畫面 VW=640 維持原版置中不拉伸。 */
let VW=640,HUDX=0;
function layoutStage(){
  const stage=document.getElementById('stage');
  const iw=window.innerWidth,ih=window.innerHeight;
  let vw=640,ext=false;
  let inBattle=false;try{inBattle=(screen==='battle');}catch(e){}
  if(inBattle&&iw>ih){
    /* 第二十四輪修邊界瑕疵1：不再預留桌機底部提示列 24px（舊版 HUD 縮小約2.7%且底緣上移），
       舞台滿高、HUD 維持原尺寸貼底，提示列改 CSS 浮層疊在底部背景上（pointer-events:none）。
       修邊界瑕疵2：超寬螢幕（32:9，邏輯寬>1600）VW 封頂 1600 時舞台寬依比例封頂置中，
       不再全寬拉伸 canvas（含 HUD）；兩側留深海底色。 */
    const availH=Math.max(200,ih);
    const logical=iw/(availH/480);
    if(logical>648){vw=Math.min(1600,Math.round(logical));ext=true;
      stage.style.width=(logical>1600?Math.round(1600*(availH/480)):iw)+'px';stage.style.height=availH+'px';}
  }
  if(!ext){stage.style.width='';stage.style.height='';}
  if(vw!==VW||cv.width!==vw*RSCALE){
    VW=vw;HUDX=(VW-640)/2;
    cv.width=VW*RSCALE;cv.height=H*RSCALE;
    ctx.setTransform(RSCALE,0,0,RSCALE,0,0);ctx.imageSmoothingEnabled=false;
    try{if(battle&&battle.current)centerCam(battle.current);}catch(e){}
  }else{HUDX=(VW-640)/2;}
  document.body.classList.toggle('wide-battle',ext);
  return VW;
}
const $=id=>document.getElementById(id);
/* 第七輪修真機 bug「Muse 點進去豎版手機沒出現大按鈕」：
   根因：逐頁/橫版大按鈕 CSS 綁 (pointer:coarse)，且 (pointer:fine) 直接 display:none!important；
   Muse app WebView（及部分 Android WebView/iframe）主指標回報 pointer:fine，豎版也全被殺。
   修法：JS 綜合判定（觸控點/ontouchstart/coarse/窄寬度/豎版比例）加 body.touch-ui，
   CSS 改以 .touch-ui 為準；寬螢幕滑鼠（>900 橫版且非 coarse）不顯示，桌機行為不退步。 */
function detectTouchUI(){
  const w=window.innerWidth,h=window.innerHeight;
  const coarse=matchMedia('(pointer:coarse)').matches;
  const touch=(navigator.maxTouchPoints||0)>0||'ontouchstart' in window;
  const show=((coarse||touch)&&w<=1400)||(w<=900&&h>w&&touch); // 第十二輪：滑鼠窄視窗不誤顯、平板/折疊觸控放寬1400
  document.body.classList.toggle('touch-ui',show);
  return show;
}
detectTouchUI();
window.addEventListener('resize',()=>{detectTouchUI();layoutStage();}); // 第二十三輪縮放重算延伸視野
window.addEventListener('orientationchange',()=>setTimeout(()=>{detectTouchUI();layoutStage();},60));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rnd=(a,b)=>a+Math.random()*(b-a);
const irnd=(a,b)=>Math.floor(rnd(a,b+1));
const TEAM_COLOR=['#ff4040','#35a7ff','#ffd23e'];
const TEAM_NAME=['A隊','B隊','C隊'];
const SUB_NAMES=['紅鯊魚艇','白粉大眼艇','藍白艇','紫黃大眼艇','青色燈籠魚艇','紅灰艇','橘色龜甲艇','粉紫艇','藍鯊艇','深藍鰩魚艇','綠黃艇','棕罐頭艇','紅金艇','綠蛙艇']; // 外觀描述名（台版無艇名證據）

/* ---------- 素材 ---------- */
const IMG={};
const IMG_LIST=['title','server','login','lobby','create_room','shop','room','result','hud','hud_top','help','loading','bubble1','bubble2','bubble3','bubble4','hud_digits','hud_compass','hud_crown','hud_dot','hud_micro1','hud_micro2','hud_delay_digits','hud_reset','hud_skip','hud_exit','hud_sound','hud_bar_e','hud_bar_m','hud_greenbar','hud_power','hud_ctrl_v','hud_ctrl_m','vert_torp','vert_bubble','mine_torp','mine_bubble']; // 第十三輪：bms06 原版 HUD 精靈（台版素材證據）
for(let i=0;i<10;i++)IMG_LIST.push('mapthumb'+i);
for(let t=0;t<14;t++){const p='sub'+String(t).padStart(2,'0');IMG_LIST.push(p+'_idle',p+'_torp',p+'_boom',p+'_face',p+'_gray','head'+String(t).padStart(2,'0'));}
for(let i=0;i<13;i++)IMG_LIST.push('portrait'+String(i).padStart(2,'0'));
for(let m=1;m<10;m++)IMG_LIST.push('map'+m+'_bg','map'+m+'_terrain');
for(let i=0;i<18;i++){const p='item'+String(i).padStart(2,'0');IMG_LIST.push(p+'_card',p+'_icon');}
/* 第二輪載入重構：分級優先（P0 首屏→P1 介面→P2 戰鬥素材）、並發上限 6（避空間路由限流）、
   每張逾時 8 秒＋失敗重試 1 次、onerror 真計數不掩蓋 404、請求懸掛不永久卡載入。
   P0 完成（或逾時保底）即進標題，其餘背景續載；進戰鬥前 ensureImages 等該場必需圖。 */
const IMG_P0=['loading','progressbar','title','server','login'];
const IMG_P1=['lobby','create_room','shop','room','result','hud','help','hud_digits','hud_compass','hud_crown','hud_dot','hud_micro1','hud_micro2','hud_delay_digits','hud_reset','hud_skip','hud_exit','hud_sound','hud_bar_e','hud_bar_m','hud_greenbar','hud_power','hud_ctrl_v','hud_ctrl_m'];
for(let i=0;i<10;i++)IMG_P1.push('mapthumb'+i);
for(let t=0;t<14;t++)IMG_P1.push('head'+String(t).padStart(2,'0'));
for(let i=0;i<13;i++)IMG_P1.push('portrait'+String(i).padStart(2,'0'));
for(let i=0;i<18;i++){const p='item'+String(i).padStart(2,'0');IMG_P1.push(p+'_card',p+'_icon');}
IMG_LIST.push('progressbar');
/* 第四輪素材壓縮：大圖/精靈調色盤 PNG（像素完全相同）、介面小圖 WebP 無損（像素完全相同）、背景 JPG 原檔；
   BGM/SFX 改 Opus（原 BGM 為單聲道 11025Hz 48kbps mp3、SFX 為單聲道 22050Hz WAV）。 */
const WEBP_SET=new Set(['create_room','help','hud','hud_top','loading','login','progressbar']);
const imgSrc=n=>'image/'+n+((n==='title'||n==='server'||n==='lobby'||n==='shop'||n==='room'||n==='result'||n.endsWith('_bg'))?'.jpg':(WEBP_SET.has(n)||/^(head\d+|portrait\d+|item\d+_(card|icon)|sub\d+_gray|mapthumb\d+)$/.test(n))?'.webp':'.png');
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
  // 第八輪修：原版對 pending 圖直接跳過立即 resolve，快速按 READY 時地形圖未載完，
  // makeTerrain 快照到空白 canvas 整場地形看不見。改為等待 pending 完成（逾時保底不卡死）。
  const need=names.filter(n=>imgState[n]!=='ok');
  if(!need.length)return Promise.resolve(true);
  const fresh=need.filter(n=>imgState[n]!=='pending');fresh.forEach(n=>delete imgState[n]); // 第八輪：failed 圖可重試
  const waitPending=new Promise(res=>{
    const t0=performance.now();
    const iv=setInterval(()=>{
      if(need.every(n=>imgState[n]==='ok'||imgState[n]==='failed')||performance.now()-t0>9000){clearInterval(iv);res();}
    },80);
  });
  return Promise.all([loadQueue(fresh,6),waitPending]).then(()=>need.every(n=>imgState[n]==='ok'));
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

/* ---------- 音效（逐號查證：證實62/部分7/推定2；未解11第七輪分級：1/3/4/35/54證實未使用、39/45已載入無播放路徑、62/65/66/67機制證實賦值未解，皆不使用） ----------
   BGM：登入/伺服器58、大廳/商店59、準備室60、戰鬥依地圖；結算無專屬曲（未解，延續戰鬥曲推定）。
   發射/爆炸依艇型三音組；點擊63、道具確認2、擊沉61、命中38、傷害42、蓄力36、移動37、軌跡0、倒數19/18。 */
const MAP_BGM=[55,56,57,68,79,79,80,57,81];
const SUB_SFX={launch:[14,16,7,9,6,13,11,15,10,5,12,8,73,76],boom:[51,53,43,46,41,50,48,52,47,40,49,44,75,78],flight:[32,34,25,27,24,31,29,33,28,23,30,26,74,77]}; // 第九輪補飛行迴圈音（台版逐號證實）
let audioOn=false,bgm=null,loopSfx={},sfxSet=new Set(),audioHidden=false;
/* 第二十四輪修真機回報「只有自己的音效、AI 電腦都沒聲音」：發射/爆炸/道具音效觸發
   本來就走 fire()/explode()/useItem() 共用路徑不分玩家/AI，差別在播放時機——玩家發射
   在手勢事件（放開發射鈕/空白鍵）內 new Audio().play() 可播；AI 發射由遊戲迴圈
   rAF/timer 非手勢時機觸發，手機 WebView/Safari/iframe autoplay 政策拒播，舊版
   play().catch(()=>{}) 靜默吞掉。改 WebAudio：context 於首次手勢解鎖後，非手勢時機
   亦可播；短音效內嵌 base64（js/sfxdata.js）解碼為 buffer，file:// 雙擊版不需 fetch。
   WebAudio 不可用/緩衝未就緒時 fallback 舊 Audio 元素路徑。BGM 維持 Audio 元素。 */
let actx=null;const sfxBuffers={};const sfxLog=[];
function ensureActx(){
  try{
    if(!actx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      actx=new AC();
      const data=window.SFX_DATA||{};
      for(const k in data){const bin=atob(data[k]),buf=new Uint8Array(bin.length);
        for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);
        actx.decodeAudioData(buf.buffer).then(b=>{sfxBuffers[k]=b;}).catch(()=>{});}}
    if(actx.state==='suspended')actx.resume().catch(()=>{});
  }catch(e){}
}
function logSfx(n,kind,via){sfxLog.push({n,kind,via});if(sfxLog.length>500)sfxLog.shift();}
function sfx(n){if(!audioOn||audioHidden)return;
  if(actx&&sfxBuffers[n]){try{
    const src=actx.createBufferSource();src.buffer=sfxBuffers[n];
    const g=actx.createGain();g.gain.value=.7;src.connect(g);g.connect(actx.destination);
    sfxSet.add(src);src.onended=()=>sfxSet.delete(src);src.start();
    logSfx(n,'sfx','webaudio');return;}catch(e){}}
  try{const a=new Audio('sound/sfx'+n+'.opus');a.volume=.7;
  sfxSet.add(a);a.addEventListener('ended',()=>sfxSet.delete(a));
  a.play().then(()=>logSfx(n,'sfx','element')).catch(()=>sfxSet.delete(a));}catch(e){}}
/* 第五輪修 bug「在 Muse 點關閉音樂還沒停」：關閉/隱藏/離開頁面時停並釋放全部音訊。
   根因：先前無 pagehide/visibilitychange 處理，空間 iframe 被隱藏保留時 BGM 繼續播。 */
function releaseAudioEl(a){try{a.pause();a.removeAttribute('src');a.load();}catch(e){}}
function stopSfxEntry(e){if(!e)return;
  if(e.pause)releaseAudioEl(e); // Audio 元素 fallback
  else{try{e.stop();}catch(err){}try{e.disconnect();}catch(err){}}} // WebAudio BufferSource
function stopAllAudio(){
  if(bgm){releaseAudioEl(bgm);bgm=null;}
  for(const k in loopSfx){stopSfxEntry(loopSfx[k]);delete loopSfx[k];}
  sfxSet.forEach(stopSfxEntry);sfxSet.clear();
}
function stopLoopSfx(){for(const k in loopSfx){stopSfxEntry(loopSfx[k]);delete loopSfx[k];}}
function audioState(){let playing=0;
  if(bgm&&!bgm.paused)playing++;
  playing+=Object.keys(loopSfx).length;
  sfxSet.forEach(a=>{if(!a.pause||!a.paused)playing++;});
  return {bgmName:bgm?bgm.dataset.n:null,bgmPlaying:!!(bgm&&!bgm.paused),
    loopCount:Object.keys(loopSfx).length,sfxCount:sfxSet.size,playingTotal:playing,audioOn,audioHidden,
    actxState:actx?actx.state:null,sfxReady:Object.keys(sfxBuffers).length};}
window.addEventListener('pagehide',()=>{audioHidden=true;stopAllAudio();});
window.addEventListener('beforeunload',()=>{audioHidden=true;stopAllAudio();});
document.addEventListener('freeze',()=>{audioHidden=true;stopAllAudio();});
let hiddenSince=0;
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){audioHidden=true;stopAllAudio();hiddenSince=performance.now();}
  else{audioHidden=false;if(battle&&battle.turnStart&&hiddenSince)battle.turnStart+=performance.now()-hiddenSince;hiddenSince=0; // B40 切背景不計 delay
    if(audioOn){ensureActx();const n=bgmForScreen(screen);if(n)playBgm(n);}}
});
function sfxLoop(n,on){
  if(!on){if(loopSfx[n]){stopSfxEntry(loopSfx[n]);delete loopSfx[n];}return;}
  if(!audioOn||audioHidden||loopSfx[n])return; // 第十一輪：隱藏期間迴圈音不得重啟（關閉停音樂保底）
  if(actx&&sfxBuffers[n]){try{
    const src=actx.createBufferSource();src.buffer=sfxBuffers[n];src.loop=true;
    const g=actx.createGain();g.gain.value=.35;src.connect(g);g.connect(actx.destination);
    src.start();loopSfx[n]=src;logSfx(n,'loop-on','webaudio');return;}catch(e){}}
  try{const a=new Audio('sound/sfx'+n+'.opus');a.loop=true;a.volume=.35;
    a.play().then(()=>logSfx(n,'loop-on','element')).catch(()=>{});loopSfx[n]=a;}catch(e){}
}
function playBgm(num){
  if(!audioOn||audioHidden)return;
  const name='bgm'+num;
  if(bgm&&bgm.dataset.n===name&&!bgm.paused)return;
  if(bgm)releaseAudioEl(bgm);
  bgm=new Audio('sound/'+name+'.opus');bgm.loop=true;bgm.volume=.45;bgm.dataset.n=name;
  bgm.play().catch(()=>{});
}
function bgmForScreen(s){
  if(s==='battle'&&battle)return MAP_BGM[battle.mapId-1];
  if(s==='result')return null; // 無結算專屬曲，延續
  if(s==='lobby'||s==='shop')return 59;
  if(s==='room')return 60;
  return 58;
}
function unlockAudio(){ensureActx();if(!audioOn){audioOn=true;const n=bgmForScreen(screen);if(n)playBgm(n);}}

/* ---------- 全域狀態 ---------- */
let screen='loading',prevScreen='title',showHelp=false,paused=false;
let money=60000,carry=[];
try{money=parseInt(localStorage.getItem('bm_money')||'60000',10);if(!isFinite(money)||money<0)money=60000;money=Math.min(money,999999);}catch(e){money=60000;}
try{carry=JSON.parse(localStorage.getItem('bm_carry')||'[]');
  if(!Array.isArray(carry))carry=[];
  carry=carry.filter(id=>Number.isInteger(id)&&id>=1&&id<=18).slice(0,4); // 第二十一輪台版證實：同種可重複攜帶（攜帶欄byte[4]無去重，VA 0x428755），載入不去重
}catch(e){carry=[];} // 第十二輪：carry損壞不連帶重置金錢；金錢上限防金額框溢出（模擬）
let shopScroll=[0,0],shopMsg='';
let loginDone=false,serverName='菜鳥練習場';
let roomMsg='',screenMsg='',roomName='單機房（AI）';
const slots=[];
for(let i=0;i<8;i++)slots.push({on:i<4,team:i<2?0:1,type:(i*3)%12,ai:i!==0,name:i===0?'玩家':'電腦'+i+'（AI）'}); // 原版可選12型+隨機，type12/13隱藏艇不可選（證實）
let selSlot=0,mapSel=1,itemMode=true,startingBattle=false; // mapSel 0=隨機；第十六輪B-13開戰鎖
let battle=null,result=null;
let frame=0,mouseX=-99,mouseY=-99; // 第十三輪：RESET/SKIP/EXIT 標籤懸停高亮（原版兩態精靈）
let aimDrag=null,aimHover=-1; // 第二十二輪單機追加：彈道三點滑鼠/觸控拖動（原版鍵盤/按鈕調整保留）
const keys={};

function saveMeta(){try{localStorage.setItem('bm_money',money);localStorage.setItem('bm_carry',JSON.stringify(carry));}catch(e){}}
let touchGuardUntil=0;
function go(s){const prev=screen;screen=s;for(const k in keys)keys[k]=false;showHelp=false;aimDrag=null;aimHover=-1;cv.style.cursor='';if(typeof joyResetFn==='function'&&joyResetFn)joyResetFn();if(typeof moveLatch!=='undefined'){moveLatch.x=0;moveLatch.y=0;} // 第九輪換頁清搖桿/latch殘留
  if(s==='lobby')createOpen=false;if(battle){battle.charging=false;battle.power=0;battle.rawPower=0;}touchGuardUntil=performance.now()+450; // 第二十輪修：原三句被註解吞掉從未執行（稽核R20-01）；第八輪防幽靈觸控
  if(prev==='battle'&&s!=='battle')stopLoopSfx(); // 離開戰鬥：蓄力/移動循環音效立即停，不殘留
  document.body.classList.toggle('battle',s==='battle');
  document.body.classList.toggle('page',s!=='battle'&&s!=='loading');
  layoutStage(); // 第二十三輪：進/出戰鬥切換地圖延伸視野（非戰鬥回 640 置中）
  if(typeof syncTouchPages==='function')syncTouchPages(true);
  const lv=(s==='server'&&!loginDone)?'block':'none';$('loginId').style.display=$('loginPw').style.display=$('loginOkBtn').style.display=lv;
  if(audioOn){const n=bgmForScreen(s);if(n)playBgm(n);}
}
function text(t,x,y,size,color,align,bold){
  /* 第二十四輪修真機回報「文字加陰影會變得很模糊」：舊版所有 canvas 文字都先畫一層
     +1,+1 偏移深色影再畫本體，縮放後看起來糊成雙影。全面移除文字陰影（登入/大廳/
     商店/準備室/戰鬥名牌與提示/結算/說明皆走此函式）；戰鬥名牌原版 12px 黑影證據
     亦依張書維指示移除保清晰，隊伍色字體本身可辨。 */
  ctx.font=(bold?'bold ':'')+size+'px "Microsoft JhengHei","Noto Sans TC",sans-serif';
  ctx.textAlign=align||'left';ctx.textBaseline='middle';
  ctx.fillStyle=color||'#eaf8ff';ctx.fillText(t,x,y);
}
function box(x,y,w,h,fill,stroke){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);if(stroke){ctx.strokeStyle=stroke;ctx.strokeRect(x+.5,y+.5,w-1,h-1);}}
function btn(x,y,w,h,label,active,size){
  box(x,y,w,h,active?'rgba(255,190,40,.92)':'rgba(0,70,120,.88)','#9fe3ff');
  text(label,x+w/2,y+h/2,size||13,active?'#331f00':'#eaf8ff','center',true);
}

/* ---------- 畫面繪製 ---------- */
function drawLoading(){
  /* 原版 whole.kwe 面板 300x500 等比縮至高 480（寬 288）置中，不裁切、不拉伸變形；
     面板有兩處透明孔（Now Loading 右側百分比區 x200-224/y304-320、右下 x198-283/y448-491），
     先鋪面板藍底避免黑塊；進度用原版 progressbar.kwe 14 段圖（每段 284x34）。 */
  ctx.fillStyle='#02121f';ctx.fillRect(0,0,VW,H); // 第二十三輪延伸寬鋪底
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
  text(Math.round(p*100)+'%',px+212*sc,312*sc,10,'#ffffff','center',true); // UI-C15入透明孔
  if(loadStats.failed)text('載入失敗 '+loadStats.failed+' 張（已跳過）',320,392,12,'#ffb59a','center');
}
function drawTitle(){
  img('title',0,0,640,480,true);
  if(Math.floor(frame/30)%2===0)text('按任意鍵 / 點畫面開始',320,412,15,'#ffe95e','center',true); // UI-C14避標誌/版權字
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
  if(screenMsg)text(screenMsg,517,205,13,'#ffe95e','center',true);
  text('帳密空白即可登入，AI 為追加',517,175,12,'#dff8ff','center');
  if(!loginDone){
    ctx.fillStyle='rgba(0,10,30,.45)';ctx.fillRect(0,0,W,H);
    img('login',129,150,382,167,true);
  }
}
/* 第十四輪（張書維指示）：房間名稱直接標 AI 難易度，進哪個房間就決定難易度，不另外選。
   房間/難易度皆單機追加（原版為真人連線房間），明標 AI 不誤導真人。第三欄=aiLevel。 */
const ROOMS=[['【簡單】新手練習房（AI）','4/8',0],['【普通】同樂會（AI）','2/8',1],['【困難】深海高手房（AI）','6/8',2]];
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
  text('點房間或「建立房間」進入準備室',210,354,14,'#06324f','center',true); // UI-C23深字對亮青底
  text('單機版無伺服器：房名即 AI 難易度，進哪間決定難度；對手皆 AI 機器人',210,332,13,'#a33','center',true); // 第十四輪房間難易度揭露
  if(screenMsg)text(screenMsg,210,380,13,'#06324f','center',true);
  if(createOpen){ctx.fillStyle='rgba(0,10,30,.45)';ctx.fillRect(0,0,W,H);img('create_room',129,150,382,170,true);text('單機版：點 2/4/6/8 設定人數（自建房＝普通難度 AI）',320,336,12,'#ffe95e','center',true);} // UI-C17遮罩+人數鈕
}
let createOpen=false;let shopFrom='room'; // 第八輪：商店 EXIT 回來源頁（大廳/準備室）
function drawShop(){
  img('shop',0,0,640,480,true);
  // 第十八輪商店繁中：覆蓋背景圖內英文（ITEM SHOP/MONEY/EXIT），原版版面座標不動
  {const g=ctx.createLinearGradient(0,80,180,80);g.addColorStop(0,'#e8b7c4');g.addColorStop(1,'#f2a97e');ctx.fillStyle=g;ctx.fillRect(6,80,150,24);}
  text('道具商店',20,92,16,'#123a5e','left',true);
  box(494,60,64,16,'#d84a4a');text('金錢',498,68,12,'#ffe95e','left',true); // MONEY 圖字實測 x498-557 y64-71
  {const g=ctx.createLinearGradient(0,450,0,474);g.addColorStop(0,'#9aa4ac');g.addColorStop(1,'#c9d1d6');ctx.fillStyle=g;ctx.fillRect(556,450,76,24);}
  text('離開',594,462,15,'#123a5e','center',true);
  box(560,54,68,26,'rgba(0,20,40,.55)');text('$'+money,625,67,money>=100000?14:16,'#ffe95e','right',true); // UI-C12深底+6位縮字
  // 上排攻擊(0-8) 下排防禦/輔助(9-17)，各顯示4張
  for(let row=0;row<2;row++){
    const ids=ITEMS.slice(row*9,row*9+9);
    for(let c=0;c<4;c++){
      const it=ids[(shopScroll[row]+c)%9],x=42+c*140,y=row===0?121:247; // 卡底貼白條頂（推定）
      img('item'+String(it.id-1).padStart(2,'0')+'_card',x,y,120,67);
      // 第十八輪：卡片白條英文名覆蓋繁中名（圖示/價格不動）
      {const g=ctx.createLinearGradient(0,y+54,0,y+67);g.addColorStop(0,'#ffffff');g.addColorStop(1,'#d5dade');ctx.fillStyle=g;ctx.fillRect(x,y+54,120,13);}
      text(it.zh,x+60,y+60.5,11,'#1c3d5a','center',true);
      if(carry.includes(it.id))box(x,y,120,67,'rgba(255,220,0,.28)','#ffe95e');
    }
  }
  carry.forEach((id,i)=>{img('item'+String(id-1).padStart(2,'0')+'_icon',13+i*61,403,48,44);}); // UI-C26入粉格
  text('攜帶道具 '+carry.length+'/4（同種可帶多個，點卡購買，點已購格退回）',320,385,13,'#dff8ff','center');
  if(shopMsg){box(90,448,460,24,'rgba(0,20,40,.72)');text(shopMsg,320,460,13,'#ffe95e','center',true);} // UI-C13深底框
}
function abilityBars(type,x,y){
  const s=SUBS[type];
  const vals=[s.boomW/255,s.move/400,s.aimYlim/39,s.aimCount/247,s.energy/2000];
  vals.forEach((v,i)=>{box(x,y+i*12,74,6,'rgba(0,30,60,.8)');box(x,y+i*12,74*clamp(v,0,1),6,'#37d67a');});
}
function drawRoom(){
  img('room',0,0,640,480,true);
  text(roomName,532,67,13,'#ffe95e','left',true); // 第九輪：顯示所進房名
  // A/B/C 隊伍列：slot chips
  const rowY=[110,164,218];
  const maxTeam=Math.max(...[0,1,2].map(t=>slots.filter(s=>s.on&&s.team===t).length));
  const chipW=maxTeam>5?44:70,chipPitch=maxTeam>5?46:74; // UI-C03同隊>5縮chip不溢面板/壓選艇格
  slots.forEach((sl,i)=>{
    if(!sl.on)return;
    const inTeam=slots.slice(0,i).filter(s=>s.on&&s.team===sl.team).length;
    const x=30+inTeam*chipPitch,y=rowY[sl.team];
    box(x,y,chipW,34,i===selSlot?'rgba(255,220,0,.85)':'rgba(0,40,80,.75)',TEAM_COLOR[sl.team]);
    const hs=chipW>50?32:24;
    if(sl.type>=0)img('head'+String(sl.type).padStart(2,'0'),x+2,y+1,hs,hs);else img('portrait12',x+2,y+1,hs,hs);
    text(sl.ai?'AI':'玩家',x+chipW-9,y+11,10,i===selSlot?'#331f00':'#fff','center',true);
    text(sl.type<0?'隨機':'編號'+(sl.type+1),x+chipW/2,y+27,9,i===selSlot?'#331f00':'#bfe9ff','center');
  });
  // 右側 13 格選艇
  for(let i=0;i<13;i++){
    const gx=431+(i%3)*67,gy=117+Math.floor(i/3)*66; // 原版白格量測
    img('portrait'+String(i).padStart(2,'0'),gx+3,gy+2,51,45);
    if(slots[selSlot].type===i||(i===12&&slots[selSlot].type<0))box(gx,gy,57,49,'rgba(255,220,0,.25)','#ffe95e');
  }
  if(slots[selSlot].type>=0)abilityBars(slots[selSlot].type,548,387);
  box(20,444,260,20,'rgba(0,20,40,.8)');text(slots[selSlot].type<0?'隨機（開戰抽，含隱藏艇低機率）':SUB_NAMES[slots[selSlot].type]+'（編號'+(slots[selSlot].type+1)+'）',150,454,12,'#ffe95e','center',true); // UI-C04艇名移黑條不壓艇身
  // 地圖縮圖
  img('mapthumb'+mapSel,286,368,100,92);
  if(!itemMode)box(338,304,46,24,'rgba(255,220,0,.35)','#ffe95e');else box(288,304,47,24,'rgba(255,220,0,.35)','#ffe95e');
  // 左下單機設定（追加設計，置於原聊天區）
  const sl=slots[selSlot];
  text('單機設定（追加）：AI 難易度【'+['簡單','普通','困難'][clamp(aiLevel|0,0,2)]+'】由大廳房間決定',129,272,11,'#ffe95e','center'); // 第十四輪：準備室顯示目前難易度（房間決定）
  btn(8,276,78,30,'人數 '+slots.filter(s=>s.on).length+'（增減）',false,11); // UI-C05字入鈕
  btn(90,276,78,30,'隊伍 '+TEAM_NAME[sl.team],false,11); // UI-C05字入鈕
  btn(172,276,78,30,selSlot===0?'玩家（你）':'對手：AI 機器人',false,10); // 第九輪：永遠只有 AI，移除 AI 開關（比照 BnB 座位開=電腦）
  btn(8,314,78,30,'AI難度：'+['簡單','普通','困難'][clamp(aiLevel|0,0,2)],false,11); // 第十四輪：只顯示不切換（房間決定）
  btn(90,314,78,30,'換地圖',false,11); // UI-C05字入鈕
  btn(172,314,78,30,itemMode?'道具戰':'無道具戰',false,11); // UI-C05字入鈕
  btn(70,342,160,28,roomMsg||'▶ 開始對戰',!roomMsg,13); // 第八輪：畫面內開始文字改按鈕框＋熱區（原只有文字、點了沒反應，真機回報）
  text('金錢 $'+money+'　攜帶道具 '+carry.length+'/4',150,378,12,'#dff8ff','center');
  if(sl.type>=0)sheet('sub'+String(sl.type).padStart(2,'0')+'_idle',Math.floor(frame/6),72,55,114,388,72,55,false);
  else img('portrait12',118,388,64,54);
}
let aiLevel=1;
function drawResult(){
  img('result',0,0,640,480,true);
  if(!result)return;
  const drawRow=(list,y,ny,color)=>{ // UI-C02人數多時縮頭像不溢框
    const n=list.length,sz=n>6?56:67,pitch=n>6?62:76;
    list.forEach((p,i)=>{img('head'+String(p.type).padStart(2,'0'),70+i*pitch,y,sz,sz);
      text(p.name,70+i*pitch+sz/2,ny,12,color,'center',true);});};
  drawRow(result.winners,178,258,'#fff');
  drawRow(result.losers,306,390,'#cfe');
  box(528,204,46,30,'rgba(0,20,40,.35)');
  text(String(result.money),566,219,result.money>=100000?17:20,'#ffe95e','right',true); // UI-C01右對齊入白框
  box(468,238,104,34,'rgba(0,20,40,.72)');
  text(result.draw?'平手':result.win?'勝利！':'敗北',520,255,22,result.draw?'#ffe95e':result.win?'#7dff8a':'#ff9a9a','center',true); // UI-C24深底框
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
  const g=c.getContext('2d');const tim=IMG['map'+mapId+'_terrain'];if(tim&&tim.complete&&tim.naturalWidth)g.drawImage(tim,0,0); // 第八輪：broken 圖不丟例外
  const bin=atob(TERRAIN_GRID[mapId]);const grid=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)grid[i]=bin.charCodeAt(i);
  return {canvas:c,ctx:g,grid};
}
function terrainAt(b,x,y){ // C03中心點+4px格近似，碰撞遮罩未解明標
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
  const mapId=(forceMap>=1&&forceMap<=9)?forceMap:(mapSel===0?irnd(1,9):mapSel); // 第十二輪無效地圖守衛
  const map=MAPS[mapId-1];
  const on=slots.filter(s=>s.on);
  const spawns=map.spawns.slice();
  // 出生點：依隊伍分左右半場挑選（單機模擬；出生表本身為證實）
  const players=on.map((sl,i)=>{
    const pool=spawns.filter(p=>sl.team===0?p[0]<WORLD.w/2:(sl.team===1?p[0]>=WORLD.w/2:true));
    const src=pool.length?pool:spawns; // 第十二輪：半場池耗盡跨半場補位（模擬明標），不再落固定座標
    const sp=src.splice(irnd(0,src.length-1),1)[0]||[200+i*300,250];
    const idx=spawns.indexOf(sp);if(idx>=0)spawns.splice(idx,1);
    const rtype=sl.type<0?(()=>{const r=irnd(0,100);return r===50?12:r===51?13:r%12;})():sl.type; // 台版隨機證實：含隱藏type12/13各1/101
    const spec=SUBS[rtype];
    return {slot:i,team:sl.team,type:rtype,ai:auto?true:(sl!==slots[0]), // 第九輪：永遠只有 AI 機器人（玩家槽除外）
      name:sl.name,
      x:sp[0],y:sp[1],hp:spec.energy,maxHp:spec.energy,moveLeft:spec.move,
      facing:sl.team===1?-1:(sl.team===2?(sp[0]>=WORLD.w/2?-1:1):1),aim:[0,0,0],delay:irnd(0,500),turnExtra:0,simElapsed:0,alive:true, // 第八輪：首回合順序隨機（伺服器決定，單機模擬，初始偏移保留整場）；C隊依出生半場朝向
      items:itemMode?((sl===slots[0]&&!auto)?carry.slice():[1,3,7,5]):[], // 第十二輪：AI固定配裝（追加模擬明標），不再複製玩家carry免費得道具
      powerUp:false,shots:1,pending:{},moveMax:spec.move,ultra:false,obstacle:false,teleport:false,vert:0,
      shield:false,noMove:0,noAim:0,flipAim:0,quick:0,closeBase:({1:50,9:60,12:60}[rtype]||0),closeDmg:({1:50,9:60,12:60}[rtype]||0),closeTurn:-1,closeWith:null,damageDealt:0}; // 第八輪 B02 開局即有天生衝撞值
  });
  battle={mapId,map,players,terrain:makeTerrain(mapId),turn:0,current:null,timer:24,
    phase:'idle',torp:null,boom:null,camX:0,camY:0,currentVec:[0,0],power:0,rawPower:0,charging:false,bubbles:[],bubbleTick:0,compassFrame:undefined,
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
  const disp=(dir===0||dir===2)?3*str:str; // 第二十一輪更正：台版顯示強度恆=3×|向量分量|，垂直含r35-37皆0/3/6（VA 0x49c86a imul3）；第二十輪r35-37誤作0/1/2
  return {r,dir,str,disp,vec};
}
/* 第二十一輪洋流漂移（台版證實，work/round21_decompile.md §1.3）：串列tick先加完整向量再update，
   累積=向量×(取樣數+1)，step=0已偏移一個向量（VA 0x45894e/0x4a2a7b）；垂直上射step+=3/tick（VA 0x4a6b65）
   故向量×(step/3+1)；地雷update不讀漂移欄、不漂移（VA 0x4a80dc）；潛艇/預覽不讀洋流 */
function driftAt(b,vert,step,inc){
  if(vert>0)return[0,0];
  const n=vert<0?(step/3+1):(step/inc+1);
  return[b.currentVec[0]*n,b.currentVec[1]*n];
}
const ITEM_DELAY_TW=[2000,1000,1500,1500,2000,1000,1000,1000,1000,1500,1500,1000,1000,1000,1000,1000,1000,1000]; // 台版道具罰時 cs（證實）
function aliveTeams(b){return [...new Set(b.players.filter(p=>p.alive).map(p=>p.team))];}
function checkOver(){
  const b=battle;if(!b)return false;if(b.over)return true; // 第十二輪：二次呼叫不復活已結束對局
  const teams=aliveTeams(b);
  if(teams.length<=1&&!b.over){
    b.over=true;b.phase='over';
    const winTeam=teams[0];
    const me=b.players[0];
    const draw=teams.length===0; // 第八輪：同歸於盡平手（原判敗北且勝者列空白）
    const earned=(draw?10000:me.team===winTeam?20000:5000)+me.damageDealt*2; // 結算公式未解，單機模擬
    if(!b.auto){money=Math.min(999999,money+earned);saveMeta();} // 第二十輪：入帳鉗上限與讀取一致（稽核R20-07）
    result={win:!draw&&me.team===winTeam,draw,money:earned,
      winners:draw?[]:b.players.filter(p=>p.team===winTeam),losers:draw?b.players.slice():b.players.filter(p=>p.team!==winTeam)};
    const bb=b;setTimeout(()=>{if(screen==='battle'&&battle===bb)go('result');},1600); // 第十二輪：舊結算timeout不踢新戰鬥
    return true;
  }
  return false;
}
function nextTurn(){
  const b=battle;if(!b||checkOver())return;
  // delay：本回合耗時 elapsed(cs)+道具罰時累積，取累積最小者（耗時/罰時證實；伺服器累積排序推定明標）
  // 第十七輪公平修正（單機追加明標）：舊版 AI 模擬耗時僅250-450cs(2.5-4.5秒)、玩家真實耗時常1500cs以上，
  // 累積最小者先行使 AI 連續多回合多發（真機「AI連續發射四發」重現：玩家射後AI連3回合共4發）。
  // 修法：AI模擬耗時比照真人1100-1600cs、玩家耗時封頂1400cs(想再久不更吃虧)、同一艘不連續輪兩次。
  let prevTurn=null;
  if(b.current&&b.turnStart){
    const prev=b.current;prevTurn=prev;
    const real=Math.round((performance.now()-b.turnStart)/10);
    const elapsed=(prev.ai?Math.max(real,prev.simElapsed||0):Math.min(real,1400))+(prev.turnExtra||0);
    prev.delay+=elapsed;prev.lastElapsed=elapsed;prev.turnExtra=0;prev.simElapsed=0;
  }
  b.closePairs=new Set(); // 第八輪 B28 同回合同對只觸發一次（全對記錄，防第三人繞過）
  const cand=b.players.filter(p=>p.alive).sort((a,c)=>a.delay-c.delay||a.slot-c.slot);
  if(!cand.length)return; // 第十二輪空候選守衛
  // 第十七輪：同一艘不連續輪兩次（還有其他存活者時跳過上一位，單機公平調整明標）
  const p=(prevTurn&&cand.length>1&&cand[0]===prevTurn)?cand[1]:cand[0];
  b.current=p;b.turnCount++;b.turnStart=performance.now();p.turnExtra=0;p.turnShots=0;
  p.moveMax=SUBS[p.type].move;
  p.moveLeft=(p.noMove>0)?0:p.moveMax;
  p.closeDmg=p.closeBase; // CLOSE FIGHTING +50 持續一回合（證實重置）
  // C16：妨礙計數設5（韓版），本回合生效後遞減，共生效5個自己回合（單位推定明標）
  p.noAimEff=p.noAim>0;p.flipEff=p.flipAim>0;p.quickEff=p.quick>0;
  if(p.noMove>0)p.noMove--;
  if(p.noAim>0)p.noAim--; if(p.flipAim>0)p.flipAim--; if(p.quick>0)p.quick--;
  // C19：回合開始清待發旗標（台版證實 id8/10/11/14/15/16/18），不跨回合囤積
  p.powerUp=false;p.ultra=false;p.obstacle=false;p.teleport=false;p.vert=0;p.pending={};p.itemUsed=false; // 第十六輪台版證實：道具一回合一個（0x4cd1a0，回合開始清0）
  p.shots=Math.max(1,p.shots||0); // 第十六輪台版證實：發射次數下限保證1（0x48945a），DOUBLE未用完保留到下回合
  b.timer=25; // 台版計數25證實（韓版24不可套）；QUICK TIME計數不變、間隔1000->500ms
  const cur=currentFromR(irnd(0,87)); // 每回合重抽（證實分佈）
  b.currentInfo=cur;b.currentVec=cur.vec;
  b.phase='aim';b.power=0;b.charging=false;b.aiPlan=null;b.aiAnim=null;b.skipQueued=false;b.autoEndT=0; // 第十輪
  // 第九輪：換回合清輸入殘留——AI 回合誤觸搖桿/軌跡鈕的 latch 不得帶進玩家回合造成亂動
  if(typeof moveLatch!=='undefined'){moveLatch.x=0;moveLatch.y=0;}
  if(typeof aimLatch!=='undefined')aimLatch.length=0;
  if(typeof touchAim!=='undefined')for(const k in touchAim)touchAim[k]=false;
  keys._hold=0;sfxLoop(0,false); // 第九輪
  b.msg='第'+b.turnCount+'回合・'+(p.ai?p.name+'回合':'你的回合'); // 第十七輪：回合數提示，一眼看懂輪了幾次（名已含（AI））
  centerCam(p);
  if(p.ai)b.waitT=0.83; // B20 AI 等待改秒計，不隨幀率
}
function centerCam(p){
  const b=battle;
  b.camX=clamp(p.x-VW/2,0,Math.max(0,WORLD.w-VW)); // 第二十三輪：延伸視野置中/夾限（VW=640 時同原版）
  b.camY=clamp(p.y-160,0,WORLD.h-WORLD.viewH);
}
function firePoints(p,aim){
  const s=SUBS[p.type],f=p.facing;
  const p0=[p.x+f*55,p.y+6.5]; // 第二十輪：原版魚雷圖左上偏移proven（VA 0x47cc1b）、中心換算derived（舊+40/-6偏差約15/12.5px）
  const p1=[p0[0]+f*s.p1x*6,p0[1]+aim[0]*5];
  const p2=[p0[0]+f*s.p2x*6,p0[1]+aim[1]*5];
  const p3=[p0[0]+f*(s.fireCount-1),p0[1]+aim[2]*5];
  return bezier(p0,p1,p2,p3,s.fireCount);
}
function simulateShot(b,p,aim,power){
  const s=SUBS[p.type],f=p.facing;
  const p0=[p.x+f*55,p.y+6.5],p1=[p0[0]+f*s.p1x*6,p0[1]+aim[0]*5],
        p2=[p0[0]+f*s.p2x*6,p0[1]+aim[1]*5],p3=[p0[0]+f*(s.fireCount-1),p0[1]+aim[2]*5];
  const rawPower=clamp(Math.round(power/100*(s.aimCount-1)),0,s.aimCount-1);const endStep=6*rawPower; // 第二十輪：整數rawPower模型（VA 0x49bc72），與實際發射同量化
  let dx=0,dy=0;
  const inc=TORP_STEP_INC[p.type];for(let i=0;i<s.fireCount;i+=inc){ // 第二十輪：原版取樣step（每inc一次判定，VA 0x4a2e35），起始step=0
    [dx,dy]=driftAt(b,p.vert,i,inc); // 第二十一輪：第一步即偏移一個向量，與實際飛行同公式
    const t=i/(s.fireCount-1),u=1-t;
    const x=u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0]+dx;
    const y=u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]+dy;
    {let hitQ=null,hd=1e9;for(const q of b.players){if(q.alive&&q.team!==p.team&&Math.abs(x-q.x)<36&&Math.abs(y-q.y)<27.5&&Math.abs(x-q.x)<hd){hd=Math.abs(x-q.x);hitQ=q;}}
     if(hitQ)return{x,y,step:i,hit:hitQ};} // C09韓版直擊非同隊、艇高55；B19 命中優先於 endStep、多敵取最近
    if(!p.ultra&&terrainAt(b,x,y))return{x,y,step:i,hit:'terrain'};
    if(i>=endStep)return{x,y,step:i,hit:null};
    if(x<0||x>WORLD.w||y<0||y>WORLD.h)return{x,y,step:i,hit:'out'};
  }
  return{x:p3[0]+dx,y:p3[1]+dy,step:s.fireCount-1,hit:null};
}
function fire(p,power){
  const b=battle;if(!b||b.over||b.phase!=='aim'||!p.alive||b.current!==p)return; // 第十二輪fire本體守衛（over/current）
  if(p.shots<=0){b.msg='本回合已發射完（F3 結束回合）';return;} // 第十一輪：原 (shots||1) 在 shots=0 時變1，倒數內可多射一發（真機回報查證為漏洞）
  if(p.vert||p.teleport)p.shots=Math.min(p.shots,1); // B06 垂直/瞬移封頂1，DOUBLE 順序不可繞過
  p.shots--;
  const aim=p.flipEff?p.aim.map(v=>-v):p.aim.slice();
  if(p.flipEff)p.aim=aim.slice(); // B15 發射後還原 aim，不永久翻轉
  let pts,vertical=p.vert;
  if(vertical){
    pts=[];for(let i=0;i<600;i++)pts.push([p.x,p.y+vertical*i*1.4]); // C23垂直彈參數未解模擬明標
  }else pts=firePoints(p,aim);
  b.autoEndT=0;const rawMax=SUBS[p.type].aimCount-1;const rawPower=clamp(Math.round(power/100*rawMax),0,rawMax);b.torp={p,pts,step:0,nextSample:0,anim:0,endStep:vertical?2*rawPower:6*rawPower,dx:0,dy:0,power,rawPower,noBoomWait:(vertical>0||p.teleport)}; // 第二十輪：step起始0（VA 0x4888b7）、整數rawPower、endStep=6*rawPower // 第十六輪台版證實：地雷0x4887e4/傳送0x4a2fa6射後回狀態0，不經爆炸等待 // 第十二輪力道證實模型；水雷終點2*rawPower（VA 0x49bb57）
  b.phase='firing';b.shots++;p.turnShots=(p.turnShots||0)+1;
  b.msg='第'+b.turnCount+'回合・'+p.name+' 發射！（本回合第'+p.turnShots+'發'+(p.shots>0?'，還可再射一發':'')+'）'; // 第十七輪：一眼看懂誰的回合第幾發，DOUBLE才有第2發
  sfx(SUB_SFX.launch[p.type]);sfxLoop(36,false);sfxLoop(vertical?(vertical>0?69:70):SUB_SFX.flight[p.type],true); // 第十二輪水雷69/深水炸彈70飛行迴圈音（證實）
}
function explode(b,x,y,step,hitTarget,hitKind){
  const p=b.torp.p,s=SUBS[p.type];
  sfxLoop(SUB_SFX.flight[p.type],false);sfxLoop(69,false);sfxLoop(70,false);
  b.boom={x,y,frame:0,type:p.type};sfx(SUB_SFX.boom[p.type]);sfx(72); // 第二十輪台版證實72=魚雷結束音（VA 0x4a2fba）
  const r=clamp(Math.sqrt(s.boomW*s.boomH)/4,26,64); // C12 stamp尺寸未解，幾何平均近似明標
  if(p.obstacle&&hitKind==='terrain')addTerrain(b,x,y,r*0.8);else if(!p.obstacle)crater(b,x,y,r); // 台版說明:碰地形才增加地形
  let anyHit=false;
  for(const q of b.players){
    if(!q.alive)continue;
    let dmg=0;
    if(hitTarget===q)dmg=Math.floor(step/7)+(p.powerUp?175:100); // 第二十輪台版證實：sequence非0(POWER UP)直擊+175、否則+100（VA 0x4547e7）
    else{ // AABB 重疊路徑證實：(overlap_w*overlap_h*field>>12)+80；field語意未解，取128推定
      const ow=Math.min(x+s.boomW/2,q.x+36)-Math.max(x-s.boomW/2,q.x-36);
      const oh=Math.min(y+s.boomH/2,q.y+28)-Math.max(y-s.boomH/2,q.y-28);
      if(ow>0&&oh>0)dmg=((ow*oh*128)>>12)+80;
    }
    if(dmg>0){
      if(q!==p&&q.facing!==p.facing)dmg-=dmg>>3;
      if(p.powerUp&&q.team!==p.team)dmg*=2; // 台版文字：威力加倍（不加倍自己/隊友）
      if(q.shield&&q!==p){dmg=0;q.shield=false;sfx(17);b.msg=q.name+' 護盾抵擋傷害！';b.msgHold=2.5;} // 第二十輪：護盾只擋傷害不擋妨礙（組合未解），訊息與行為一致 // 第十六輪M-04 // 第十二輪台版證實：護盾全擋1次傷害事件+播17（VA 0x49b091），非減半；立即消耗為簡化明標
      q.hp-=dmg;if(q!==p&&q.team!==p.team)p.damageDealt+=dmg; // 第十二輪友傷不計結算傷害
      if(q!==p)anyHit=true;
      if(q.hp<=0){q.hp=0;q.alive=false;b.msg=q.name+' 被擊沉！';b.msgHold=2.5;sfx(61);} // 第十六輪M-04
      // 妨礙道具命中效果（C15四個獨立待發旗標可並存；C16命中計數設5，韓版證據，單位回合推定）
      if(q.team!==p.team&&p.pending){
        if(p.pending[8])q.noMove=5;
        if(p.pending[14])q.noAim=5;
        if(p.pending[15])q.flipAim=5;
        if(p.pending[16])q.quick=5;
      }
    }
  }
  if(anyHit){b.hits++;sfx(38);sfx(42);} // 第九輪命中/傷害事件音（部分證實）
  if(p.teleport){const tx=clamp(x,40,WORLD.w-40);let ty=clamp(y,30,WORLD.h-30);while(terrainAt(b,tx,ty)&&ty>30)ty-=4; // B27 先 clamp 再查地形
    if(!terrainAt(b,tx,ty)){p.x=tx;p.y=ty;checkCloseFight(p);}} // C24落點修正未解模擬明標，落地查close
  p.pending={};p.powerUp=false;p.ultra=false;p.obstacle=false;p.teleport=false;p.vert=0; // B07 待發旗標第一發後全清（雙發共用與否未解，模擬明標）
  const noWait=b.torp&&b.torp.noBoomWait;b.torp=null;
  if(!b.over){b.phase='boom';b.waitT=noWait?0:0.6;} // 第十二輪不覆寫over；第十六輪地雷/傳送waitT=0立即回操作（倒數恢復）
}
function useItem(p,idx){
  const b=battle;if(!b||b.over||!itemMode||!p.alive||b.current!==p||b.phase!=='aim'||idx<0||idx>=p.items.length)return false; // 第十二輪useItem本體守衛 phase/over
  const peekId=p.items[idx];if(!Number.isInteger(peekId)||peekId<1||peekId>18)return false; // 無效id不消耗不擲錯
  if(p.itemUsed){b.msg='本回合已用過道具（原版一回合一個）';b.msgHold=2.5;return false;} // 第十六輪台版證實0x4cd1a0
  if(p.shots<=0&&[1,6,8,9,10,11,14,15,16,18].includes(peekId)){b.msg='已發射，待發類道具本回合無效，未消耗';b.msgHold=2.5;return false;} // 第十二輪不浪費；第十六輪M-04訊息保留
  if(peekId===5&&(p.shots>=2||p.vert||p.teleport)){b.msg='連續發射已達上限或與垂直/傳送衝突，未消耗';b.msgHold=2.5;return false;} // 第十六輪B-12浪費組合擋下
  if([6,9,18].includes(peekId)&&(p.vert||p.teleport)){b.msg='已設定垂直/傳送發射，未消耗';b.msgHold=2.5;return false;} // 第十六輪B-12重複設定擋下
  const id=p.items.splice(idx,1)[0];p.itemUsed=true;sfx(2);sfx(21); // 第九輪道具音；第十六輪一回合一個
  if(!p.ai&&!b.auto){const ci=carry.indexOf(id);if(ci>=0){carry.splice(ci,1);saveMeta();}} // 第八輪：玩家道具用掉即消耗（單機模擬明標）
  const spec=SUBS[p.type];
  switch(id){
    case 1:p.powerUp=true;break;
    case 2:p.moveLeft+=Math.floor(p.moveLeft/2);p.moveMax=(p.moveMax||spec.move)+Math.floor((p.moveMax||spec.move)/2);break; // C14韓版最大/目前各x1.5
    case 3:p.hp=Math.min(p.maxHp,p.hp+Math.floor(p.maxHp*0.3));break; // 程式實際×0.3（文字25%）
    case 4:b.players.filter(q=>q.alive&&q.team===p.team).forEach(q=>q.hp=Math.min(q.maxHp,q.hp+Math.floor(q.maxHp*0.15)));break;
    case 5:p.shots=Math.min(2,(p.shots||0)+1);break; // 第十二輪DOUBLE上限2發 // C18發射次數+=1（韓版 word+0x578+=1證實）；第十一輪修 shots=0 時誤加成2
    case 6:p.vert=-1;p.shots=Math.min(p.shots||0,1);break; // C18封頂1
    case 7:p.shield=true;break;
    case 8:case 14:case 15:case 16:(p.pending=p.pending||{})[id]=true;break;
    case 9:p.vert=1;p.shots=Math.min(p.shots||0,1);break;
    case 10:p.ultra=true;break;
    case 11:p.obstacle=true;break;
    case 12:p.electric=0;p.noAim=0;p.noAimEff=false;break; // ANTIDOTE解電擊（台版證實不解QUICK）；電擊以noAim計數呈現為模擬明標
    case 13:p.noMove=0;p.noAim=0;p.flipAim=0;p.quick=0;p.noAimEff=p.flipEff=p.quickEff=false;p.moveLeft=Math.max(p.moveLeft,p.moveMax||spec.move);break; // C17 REMOVAL清四計數含quick、恢復移動量（第八輪修 break 被註解吞掉 fallthrough 附贈 CLOSE）
    case 17:p.closeDmg+=50;break; // CLOSE FIGHTING inst+0x1f8+=50（韓/日證實）
    case 18:p.teleport=true;p.shots=Math.min(p.shots||0,1);break; // TELEPORT發射次數封頂1（證實）
  }
  if(!p.ai&&p.shots<=0)b.autoEndT=4; // 第十六輪B-02：射後用道具視為操作，閒置重計4秒（非永久取消）
  b.msg=p.name+' 使用 '+ITEMS[id-1].zh;
  p.turnExtra=(p.turnExtra||0)+ITEM_DELAY_TW[id-1]; // 台版罰時 cs（證實）
  return true;
}
function checkCloseFight(p){
  // CLOSE FIGHTING 證實（台版）：72x55 AABB重疊、雙方互扣對方close值、護盾可擋、擊退分離。
  // 同隊互扣證實（台版三份碰撞迴圈皆無隊伍比較）；同回合同對只觸發一次為單機防連扣模擬明標。
  const b=battle;if(!b)return;
  for(const q of b.players){
    if(!q.alive||q===p)continue;
    if(Math.abs(q.x-p.x)<=72&&Math.abs(q.y-p.y)<=55){
      if(p.closeDmg<=0&&q.closeDmg<=0)continue;
      const pairKey=Math.min(p.slot,q.slot)+'-'+Math.max(p.slot,q.slot);
      if(b.closePairs&&b.closePairs.has(pairKey))continue;
      if(b.closePairs)b.closePairs.add(pairKey);
      p.closeTurn=b.turnCount;p.closeWith=q;
      const hitQ=q.shield?0:p.closeDmg,hitP=p.shield?0:q.closeDmg;
      if(q.shield&&p.closeDmg>0)q.shield=false; // 第八輪 B11 護盾擋近身也消耗（推定明標）
      if(p.shield&&q.closeDmg>0)p.shield=false;
      q.hp-=hitQ;p.damageDealt+=hitQ;
      p.hp-=hitP;q.damageDealt+=hitP;
      b.msg=p.name+' 與 '+q.name+' 近身衝撞'+(hitQ?' -'+hitQ:'（護盾擋下）')+(hitP?'／反噬 -'+hitP:'');
      // 擊退（證實速度±5/±6，此處以位移近似分離）
      const sx=q.x>=p.x?1:-1,sy=q.y>=p.y?1:-1; // C13雙方擊退（台版雙方收方向事件）
      if(!terrainAt(b,q.x+sx*5,q.y))q.x=clamp(q.x+sx*5,8,WORLD.w-8);
      if(!terrainAt(b,q.x,q.y+sy*6))q.y=clamp(q.y+sy*6,4,WORLD.h-4);
      if(!terrainAt(b,p.x-sx*5,p.y))p.x=clamp(p.x-sx*5,8,WORLD.w-8);
      if(!terrainAt(b,p.x,p.y-sy*6))p.y=clamp(p.y-sy*6,4,WORLD.h-4);
      for(const r of [p,q])if(r.hp<=0&&r.alive){r.hp=0;r.alive=false;b.msg=r.name+' 被撞沉！';sfx(61);}
      checkOver(); // 第八輪 B03 近身擊殺立即判勝負
      break;
    }
  }
}
function endTurn(force){
  const b=battle;if(!b||b.over)return;
  // 第九輪根因修復：boom 結束交棒時呼叫 endTurn，原守衛在 boom 期間一律拒絕，
  // AI 單發後 phase 永遠停在 boom、waitT 一路負下去（真機「AI 卡住不動」）。
  // 內部交棒（boom 完成/AI 例外/看門狗）傳 force；玩家 SKIP/F3 仍受守衛。
  if(!force&&(b.phase==='firing'||b.phase==='boom'))return;
  b.charging=false;b.power=0;b.rawPower=0;sfxLoop(36,false);sfxLoop(37,false);sfxLoop(0,false); // 第二十輪：移動/軌跡迴圈音跨回合不停（稽核R20-02）
  if(force){b.torp=null;b.boom=null;for(const id of new Set([...SUB_SFX.flight,69,70]))sfxLoop(id,false);} // 第十二輪清殘留；第十六輪B-09停飛行迴圈音
  b.phase='idle';b.aiAnim=null;b.skipQueued=false;b.autoEndT=0;
  nextTurn();
}
/* 第十輪根因修復（真機「輪到 AI 完全不動」）：AI 本身沒卡，是回合沒交到 AI。
   玩家發射後 phase 回 aim 等手動結束（最長等計時25秒），且飛行/爆炸中按
   結束回合被 endTurn 守衛吞掉無回饋。修法（單機追加明標）：
   飛行/爆炸中按結束回合改排隊，爆炸後自動交棒；射完無操作4秒自動交棒，
   期間移動/調瞄準/用道具取消自動交棒，保留原版射後移動（網路參照）。 */
function requestEndTurn(){
  const b=battle;if(!b||b.over||!b.current||b.current.ai)return;
  if(b.phase==='firing'||b.phase==='boom'){ // 第十六輪B-01：排隊可再按一次取消，不吃DOUBLE第二發
    b.skipQueued=!b.skipQueued;
    b.msg=b.skipQueued?(b.current.shots>0?'已排隊：連續發射完後結束回合（再按一次取消）':'爆炸後結束回合，交給 AI（再按一次取消）'):'已取消排隊結束回合';
    return;}
  endTurn();
}
/* ---------- AI（追加設計） ----------
   第十四輪 AI 誤差調整（張書維指示「Ai算的太精準…不然人類根本打不過」）：
   原版無電腦 AI（伺服器真人對戰），以下全為單機追加、與原版規則分開揭露，原版規則不動。
   真人化誤差：(1)不全知——目標位置、距離、洋流皆用估計值搜尋，非真值；
   (2)瞄準/力道高斯偏差，距離越遠越大；(3)偶爾判斷失誤——打偏/力道過頭不足/
   忘記調整彈道/選錯目標/遲疑不移動；(4)搜尋網格粗細與評估噪聲依難度，
   簡單常選到次佳彈道，困難接近精準但非必中。難易度由大廳房間決定（見 ROOMS）。 */
const AI_DIFF=[
  {name:'簡單',tNoise:340,curErr:0.55,curNoise:0.34,aimErr:75,powErr:38,blunder:0.45,wrongTarget:0.32,hesitate:0.28,evalNoise:220,gridMul:2.4,powStep:22,hitBonus:4,reposition:0.55,switchTarget:0.3,itemUse:0.5,healAt:0.30},
  {name:'普通',tNoise:58,curErr:0.17,curNoise:0.10,aimErr:14,powErr:8.5,blunder:0.12,wrongTarget:0.10,hesitate:0.07,evalNoise:26,gridMul:1.2,powStep:14,hitBonus:55,reposition:0.82,switchTarget:0.6,itemUse:0.3,healAt:0.35},
  {name:'困難',tNoise:9,curErr:0.03,curNoise:0.02,aimErr:2,powErr:1.6,blunder:0.015,wrongTarget:0.015,hesitate:0.01,evalNoise:2,gridMul:0.7,powStep:6,hitBonus:190,reposition:0.98,switchTarget:0.92,itemUse:0.22,healAt:0.45}];
const gauss=()=>(Math.random()+Math.random()+Math.random()-1.5)/1.5; // [-1,1] 鐘形分佈，多數小偏差、偶爾大偏差（像真人手感）
function aiThink(p){
  const b=battle;if(!p.alive)return null; // A06 close後死亡不再發射
  if(!p.simElapsed)p.simElapsed=irnd(1100,1600); // 第十七輪：AI回合耗時比照真人11-16秒（舊2.5-4.5秒造成AI連續多回合）；DOUBLE第二發同回合不重複累加
  const lv=clamp(aiLevel|0,0,2),D=AI_DIFF[lv]; // aiLevel 由大廳房間決定（第十四輪）
  const st=b.aiStats=b.aiStats||{thinks:0,blunders:0,wrongTargets:0,hesitates:0};st.thinks++;
  const enemies=b.players.filter(q=>q.alive&&q.team!==p.team);
  if(!enemies.length)return null;
  enemies.sort((a,c)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(c.x-p.x,c.y-p.y));
  let target=enemies[0];
  // 判斷失誤：選錯目標（改打較遠的敵人；只有一個敵人時不發生）
  if(enemies.length>1&&Math.random()<D.wrongTarget){target=enemies[irnd(1,enemies.length-1)];st.wrongTargets++;}
  p.facing=target.x>=p.x?1:-1;
  // 道具決策
  if(itemMode){
    // AI 道具決策（追加設計）——不亂用垂直/瞬移/造地等需精確落點的道具；簡單較亂用、困難較會留補血
    const heal=p.items.indexOf(3);
    if(p.hp<p.maxHp*D.healAt&&heal>=0)useItem(p,heal);
    else{
      const usable=p.items.map((id,i)=>[id,i]).filter(([id])=>[1,2,4,5,7,8,14,15,16,17].includes(id)
        &&!(id===7&&p.shield)&&!(id===5&&p.shots>1)&&!(id===1&&p.powerUp)); // B17 不重複用護盾/加倍
      if(usable.length&&Math.random()<D.itemUse)useItem(p,usable[irnd(0,usable.length-1)][1]);
    }
  }
  // 移動：以估計距離判斷太遠靠近/太近拉開（不全知）；偶爾遲疑不移動（判斷失誤）
  const dist=Math.hypot(target.x-p.x,target.y-p.y);
  const distP=dist+gauss()*D.tNoise*0.8; // 距離估計誤差
  let budget=p.moveLeft;
  let want=distP>750?1:(distP<220?-1:0);
  if(want!==0&&Math.random()<D.hesitate){want=0;st.hesitates++;}
  const aiPath=[[p.x,p.y]]; // 記錄移動路徑供動畫播放
  // 移動成本與玩家一致（每步扣2）；被地形擋住時嘗試垂直/水平繞行（像真人找路，不站著打牆）
  const moveToward=(signX,reserve)=>{
    let guard=0,moved=0;
    while(budget>reserve&&guard++<400&&p.alive&&target.alive){
      const my=Math.abs(target.y-p.y)>8?(target.y>p.y?1:-1):0;
      const mx=signX;
      if(!mx&&!my)break;
      const nx=p.x+mx*((mx&&my)?1:2),ny=p.y+my*((mx&&my)?1:2);
      const blocked=(x,y)=>terrainAt(b,x,y)||x<40||x>WORLD.w-40||y<4||y>WORLD.h-4;
      if(!blocked(nx,ny)){p.x=nx;p.y=ny;}
      else if(my&&!blocked(p.x,p.y+my*2))p.y+=my*2; // 繞行：先垂直
      else if(mx&&!blocked(p.x+mx*2,p.y))p.x+=mx*2; // 再水平
      else break;
      budget-=2;moved++;checkCloseFight(p);
      if(moved%4===0)aiPath.push([p.x,p.y]);
    }
    return moved;
  };
  if(want!==0)moveToward(want*p.facing,60); // 保留移動量下限60
  if(!p.alive){p._aiPath=aiPath;p.moveLeft=budget;return null;} // 自己近身死亡不再發射
  if(!target.alive){const alt=enemies.find(q=>q.alive); // 第十六輪B-08：目標被撞沉改選其他敵人，不整回合放棄
    if(!alt){p._aiPath=aiPath;p.moveLeft=budget;return null;} target=alt;p.facing=target.x>=p.x?1:-1;}
  // 搜尋彈道：只用估計值（目標位置/洋流皆帶誤差，不全知）；網格粗細與評估噪聲依難度
  const s=SUBS[p.type],lim=s.aimYlim;
  const trueVec=b.currentVec,cf=1+gauss()*D.curErr;
  const estVec=[trueVec[0]*cf+gauss()*D.curNoise,trueVec[1]*cf+gauss()*D.curNoise]; // 洋流估計誤差（搜尋用，發射仍用真洋流）
  const yStep=Math.max(6,lim/2.5)*D.gridMul,y3Step=20*D.gridMul;
  const doSearch=tgt=>{
    const tx=tgt.x+gauss()*D.tNoise,ty=tgt.y+gauss()*D.tNoise/2; // 目標位置估計誤差
    const saveFacing=p.facing;p.facing=tgt.x>=p.x?1:-1;
    b.currentVec=estVec;
    let best=null;
    for(let y1=-lim;y1<=lim;y1+=yStep)
     for(let y2=-lim;y2<=lim;y2+=yStep)
      for(let y3=-40;y3<=40;y3+=y3Step)
       for(let power=20;power<=100;power+=D.powStep){
         const r=simulateShot(b,p,[y1,y2,y3],power);
         let miss=Math.hypot(r.x-tx,r.y-ty)+(r.hit==='terrain'?60:0)-(r.hit===tgt?D.hitBonus:0)+Math.random()*D.evalNoise;
         for(const q of b.players){if(q.alive&&q.team===p.team&&Math.abs(r.x-q.x)<72&&Math.abs(r.y-q.y)<56)miss+=150;} // 自傷/友傷罰分
         if(!best||miss<best.miss)best={aim:[y1,y2,y3],power,miss,target:tgt};
       }
    b.currentVec=trueVec; // 還原真洋流，實際發射/飛行不受估計誤差影響（誤差只影響 AI 決策）
    p.facing=saveFacing;
    return best;
  };
  let best=doSearch(target);
  // 找不到好彈道（被地形隔開/角度太差）時像真人重新走位或換目標再搜一次，避免站著打牆拖成僵局；
  // 簡單較少這樣做（常硬打），困難幾乎都會換位。
  const poorAt=150+D.evalNoise*0.5;
  if(best&&best.miss>poorAt&&p.alive&&target.alive){
    if(enemies.length>1&&Math.random()<D.switchTarget){
      const alt=enemies.find(q=>q!==target&&q.alive);
      if(alt){const b2=doSearch(alt);st.switches=(st.switches||0)+1;
        if(b2&&b2.miss<best.miss){best=b2;target=alt;}}
    }
    if(best.miss>poorAt&&budget>80&&Math.random()<D.reposition){
      st.repositions=(st.repositions||0)+1;
      const signX=Math.abs(target.x-p.x)<80?0:(target.x>p.x?1:-1);
      moveToward(signX,20);
      aiPath.push([p.x,p.y]);
      if(p.alive&&target.alive){const b2=doSearch(target);if(b2&&b2.miss<best.miss)best=b2;}
    }
  }
  aiPath.push([p.x,p.y]);p._aiPath=aiPath;
  p.moveLeft=budget;
  if(!p.alive)return null;
  if(!target.alive){const alt=enemies.find(q=>q.alive);if(!alt)return null;target=alt;best=doSearch(target);if(!best)return null;} // 第十六輪B-08換位時目標死亡同法改選重搜
  p.facing=target.x>=p.x?1:-1;
  if(best){
    const distF=clamp(0.65+dist/1100,0.65,1.6); // 距離越遠偏差越大（像真人）
    if(p.noAimEff){best.aim=p.aim.slice();best.power=irnd(40,80);} // noAim時AI也不能改瞄準、力道不偷搜尋值
    else p.aim=best.aim.map((v,i)=>clamp(v+gauss()*D.aimErr*distF,-(i<2?lim:40),i<2?lim:40)); // 瞄準偏差
    best.power=clamp(best.power+gauss()*D.powErr*distF,8,100); // 力道偏差（過頭/不足）
    // 偶爾判斷失誤（簡單常發生、困難很少）：打偏／力道大幅過頭不足／忘記調整彈道
    if(Math.random()<D.blunder){
      st.blunders++;
      const kind=irnd(0,2),mag=lv===0?1.25:(lv===1?1:0.8);
      if(kind===0&&!p.noAimEff){const off=rnd(18,38)*mag*(Math.random()<0.5?-1:1); // 打偏：整體瞄準偏移
        p.aim=p.aim.map((v,i)=>clamp(v+off*(i===1?0.7:1),-(i<2?lim:40),i<2?lim:40));}
      else if(kind===1)best.power=clamp(best.power+rnd(14,30)*mag*(Math.random()<0.5?-1:1),8,100); // 力道過頭/不足
      else if(!p.noAimEff)p.aim=p.aim.map(v=>v*rnd(0.2,0.5)); // 忘記調整彈道：瞄準大幅縮回近直線
      else best.power=clamp(best.power*rnd(0.55,0.8),8,100); // noAim 時改為蓄力放太早
    }
    if(p.flipEff)p.aim=p.aim.map(v=>-v); // flipAim:fire()會取負，先反置使落點合搜尋（發射後還原）
  }
  return best;
}

/* 第九輪：AI 行動入口——例外保護＋移動動畫，任一路徑都保證推進回合（追加設計） */
function aiAct(p){
  const b=battle;let plan=null;
  try{plan=aiThink(p);}catch(e){plan=null; // 第十輪：例外不吞錯，記錄可查
    (b.aiErrLog=b.aiErrLog||[]).push('aiThink: '+String(e&&e.stack||e));console.error('[AI aiThink]',e);}
  centerCam(p);
  if(!plan||!p.alive||b.over){if(!b.over)endTurn(true);return;}
  const path=p._aiPath;
  if(path&&path.length>3){
    b.aiAnim={p,path,plan,t:0};
    p.x=path[0][0];p.y=path[0][1];
    b.msg=p.name+'移動中…';
    return;
  }
  try{fire(p,plan.power);}catch(e){(b.aiErrLog=b.aiErrLog||[]).push('fire: '+String(e&&e.stack||e));console.error('[AI fire]',e);}
  if(b.phase==='aim')endTurn(true); // fire 未能發射（次數/狀態異常）也不卡回合
}
function drawBattle(){
  const b=battle;if(!b)return;
  // 背景視差
  const bg=IMG['map'+b.mapId+'_bg'];
  if(bg&&bg.naturalWidth){
    const sx=(b.camX*0.3)%1067;
    ctx.imageSmoothingEnabled=true;
    for(let bx=-sx;bx<VW;bx+=1067){
      ctx.drawImage(bg,bx,0,1067,410); // 第二十三輪：背景視差鋪滿延伸寬度
      /* 第二十四輪（張書維指示「底部也要有背景」）：背景圖高410，底部410-480 以底緣
         鏡像延續，與上方無縫連貫，不再深色空黑。單機追加顯示方式，明標。 */
      ctx.save();ctx.translate(0,410);ctx.scale(1,-1);
      ctx.drawImage(bg,0,340,1067,70,bx,-70,1067,70);ctx.restore();
    }
    ctx.imageSmoothingEnabled=false;
  }
  // 第二十三輪：地形延伸至全寬（來源寬=VW，相機夾限保證不超出地圖右界；VW<=1600<地圖寬2348）
  ctx.imageSmoothingEnabled=true;ctx.drawImage(b.terrain.canvas,b.camX,b.camY,VW,WORLD.viewH,0,0,VW,WORLD.viewH);
  /* 第二十四輪：地形延續至底部（HUD 兩側看得到海底地形、與上方地圖連貫；HUD 本體
     後繪覆蓋中央，位置/大小/操作不動）。來源 y=camY+349 起 131px；camY 大時超出
     地圖底緣530 的部分以地圖底緣鏡像延續，不露空黑、不改地圖邊界/碰撞。 */
  if(HUDX>0){
    const sy=b.camY+WORLD.viewH,bh=H-WORLD.viewH,avail=Math.max(0,WORLD.h-sy);
    if(avail>0)ctx.drawImage(b.terrain.canvas,b.camX,sy,VW,avail,0,WORLD.viewH,VW,avail);
    if(avail<bh){const rem=bh-avail;
      ctx.save();ctx.translate(0,WORLD.viewH+avail);ctx.scale(1,-1);
      ctx.drawImage(b.terrain.canvas,b.camX,WORLD.h-rem,VW,rem,0,-rem,VW,rem);ctx.restore();}
  }
  ctx.imageSmoothingEnabled=false;
  // 環境泡泡（第二十輪台版證實 bms06 r25-r28，VA 0x451eef：每6tick生成2顆、上限295、速度1-4、y=510起升、七欄x）
  for(const bb of (b.bubbles||[])){const sz=[16,12,8,5][bb.k];
    sheet('bubble'+(bb.k+1),bb.fr,sz,sz,bb.x-b.camX,bb.y-b.camY,sz,sz,false);}
  // 潛艇
  for(const p of b.players){
    const x=p.x-b.camX,y=p.y-b.camY;
    if(x<-90||x>VW+90||y<-80||y>430)continue; // 第二十三輪：延伸區名牌/皇冠正常顯示
    const pn='sub'+String(p.type).padStart(2,'0');
    if(p.alive)sheet(pn+'_idle',Math.floor(frame/6)+p.slot*3,72,55,x-36,y-28,72,55,p.facing>0);
    else sheet(pn+'_gray',0,72,55,x-36,y-28,72,55,p.facing>0); // 第二十輪：沉沒灰艇依朝向翻轉
    // 第十三輪原版名牌/血條（台版 Run.exe VA 0x443cc6-0x444911）：血條在艇下 32x7 白框、
    // 黃 (255,202,21) 靠右填充（左黑=未填充）；名牌在血條下左對齊、黑影、12px。
    // 座標換算：原版 player_x/y 為艇圖左上，本作 p.x/y 為中心（艇圖 72x55 繪於 x-36,y-28）。
    if(p.alive){
      const bx=x-15,by=y+18,fill=Math.round(30*clamp(p.hp/p.maxHp,0,1));
      box(bx,by,32,7,'#000');ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.strokeRect(bx+.5,by+.5,31,6);
      if(fill>0)box(bx+1+(30-fill),by+1,fill,5,'rgb(255,202,21)');
      text(p.name+(p.ai?'':'（你）'),Math.max(2,bx-5),by+16,12,TEAM_COLOR[p.team],'left',false); // 第二十輪：名牌左緣鉗制
    }
    // 第十三輪皇冠＝目前回合玩家標記（bms06 r29 50x50x20，VA 0x44619e；取代自繪黃圈）
    if(b.current===p&&p.alive)sheet('hud_crown',Math.floor(frame/4),50,50,x+(p.facing>0?-23:-27),y-63,50,50,false);
    if(p.shield){ctx.strokeStyle='rgba(120,220,255,.8)';ctx.beginPath();ctx.arc(x,y,40,0,7);ctx.stroke();}
  }
  // 魚雷
  if(b.torp){
    const t=b.torp,i=Math.min(Math.floor(t.step),t.pts.length-1);
    const x=t.pts[i][0]+t.dx-b.camX,y=t.pts[i][1]+t.dy-b.camY;
    const pn='sub'+String(t.p.type).padStart(2,'0');
    const torpImg=IMG[pn+'_torp'];
    const fw=48,frames=torpImg?Math.max(1,Math.floor(torpImg.naturalWidth/fw)):12;
    // 第十九輪修魚雷頭向反了（真機回報：向右發射頭朝左）。台版反編譯證實
    // （work/round19_torp_decompile.md）：facing 1=右水平鏡像（VA 0x44b314）、0=左原圖直繪
    // （VA 0x44b127），facing 不參與幀索引；bmc r2 原圖全幀頭朝左。後半藍描邊幀組是
    // 道具1 POWER UP 威力加倍（item1 case VA 0x49b601 setSeq(1)），非 ULTRA 穿透
    // （item10 VA 0x49b8ab 不改序列，外觀與一般魚雷相同）。舊版誤把後半當向右幀且不翻轉。
    // 垂直上射/下射地雷不用 bmc 魚雷圖：原版獨立素材 mic00（20幀）/mic01（30幀）主圖
    // ＋泡泡圖（5/13幀），主圖依 facing 水平鏡像、泡泡不翻、無旋轉（VA 0x44c190）。
    if(t.p.vert){
      const up=t.p.vert<0;
      sheet(up?'vert_torp':'mine_torp',t.anim||0,32,32,x-16,y-16,32,32,t.p.facing>0); // 第二十輪：動畫每魚雷update取樣進一幀（threshold=0，VA 0x4a28c3）
      sheet(up?'vert_bubble':'mine_bubble',t.anim||0,32,60,x-16,y-(up?16:42),32,60,false);
    }else{
      const half=Math.max(1,Math.floor(frames/2));
      const fr=(t.p.powerUp?half:0)+(t.anim||0)%half; // 第二十輪：每取樣進一幀，不綁渲染frame/4
      sheet(pn+'_torp',fr,48,48,x-24,y-24,48,48,t.p.facing>0);
    }
    // 軌跡點（第二十一輪修：每點用該step當時漂移，舊版全用目前t.dx使軌跡整段平移、起點不在發射處）
    ctx.fillStyle='rgba(255,255,255,.65)';
    for(let j=0;j<i;j+=22){const[ddx,ddy]=driftAt(b,t.p.vert,j,TORP_STEP_INC[t.p.type]);
      ctx.fillRect(t.pts[j][0]+ddx-b.camX-1,t.pts[j][1]+ddy-b.camY-1,3,3);}
  }
  if(b.boom){
    const pn='sub'+String(b.boom.type).padStart(2,'0');
    const im=IMG[pn+'_boom'];
    if(im&&im.naturalWidth){
      const fw=SUBS[b.boom.type].boomW; // 第九輪：切幀寬=艇型爆炸寬（原固定/18，type4/11/12/13 錯位）
      sheet(pn+'_boom',Math.floor(b.boom.frame/2),fw,im.naturalHeight,b.boom.x-b.camX-fw/2,b.boom.y-b.camY-im.naturalHeight/2,fw,im.naturalHeight,false);
    }
  }
  img('hud_top',HUDX,0,640,26,true); // UI-C09原版頂欄（bms06 r15）；第二十三輪延伸時置中、尺寸不動
  // 第十三輪頂欄音效圖示 r16（VA 0x43c5f0）：左喇叭右耳朵，綠=啟用灰=停用；依 audioOn 狀態
  sheet('hud_sound',audioOn?1:3,24,18,HUDX+41,4,24,18,false);
  sheet('hud_sound',audioOn?0:2,24,18,HUDX+72,4,24,18,false);
  // 訊息在原版聊天歷史位置（VA 0x43c94c：x=10,y=30）；第十七輪放大14px粗體+底框，手機一眼看懂回合/發射數（追加提示樣式）
  if(b.msg){ctx.font='bold 14px "Microsoft JhengHei","Noto Sans TC",sans-serif';
    const mw=Math.min(VW-20,ctx.measureText(b.msg).width+16);
    box(6,26,mw,20,'rgba(0,20,40,.72)');text(b.msg,14,36,14,'#ffffff','left',true);}
  drawHud();
}
/* 第二十二輪單機追加：彈道面板三個貝茲控制點可滑鼠/手指拖動上下調整。
   橫向位置 p1x/p2x/aimCount-1 為各艇型台版固定參數（data.js SUBS，Run.exe 建構子證實），
   故拖動只改縱向 aim 值，範圍與鍵盤/按鈕完全相同：近/中 ±aimYlim、遠 ±40；
   flipAim（彈道反轉）時面板顯示取負值，拖動寫回時同步取負，與 fire() 一致。
   原版鍵盤（Insert/Delete、Home/End、PageUp/PageDown）與手機近中遠按鈕保留，雙向同步同一 p.aim。 */
function aimCtrlPoints(p){
  const s=SUBS[p.type],aim=p.flipEff?p.aim.map(v=>-v):p.aim;
  const dir=p.facing>0?1:-1,x0=HUDX+(dir>0?220:472); // 與 drawHud 軌跡面板同一座標系（VA 0x44e726/0x44ea19）；第二十三輪 HUD 置中偏移
  return [s.p1x,s.p2x,s.aimCount-1].map((xv,i)=>({idx:i,x:x0+dir*xv,y:WORLD.viewH+61+aim[i],
    lim:i<2?s.aimYlim:40,disp:aim[i]}));
}
function aimDraggable(){
  return screen==='battle'&&battle&&!battle.over&&!showHelp&&battle.phase==='aim'
    &&battle.current&&!battle.current.ai&&battle.current.alive&&!battle.current.noAimEff&&!battle.charging;
}
function aimDragHit(x,y){
  if(!aimDraggable())return null;
  if(y<WORLD.viewH+21||y>WORLD.viewH+104)return null; // 面板區，避開上方 RESET/SKIP 熱區
  const tol=(typeof COARSE!=='undefined'&&COARSE)?26:17; // 手機放大抓取（邏輯px），點好抓
  let best=null,bd=1e9;
  for(const pt of aimCtrlPoints(battle.current)){const d=Math.abs(x-pt.x);if(d<bd){bd=d;best=pt;}}
  return bd<=tol?best:null;
}
function aimDragApply(y){
  if(!aimDrag||!battle||!battle.current)return;
  if(!aimDraggable()||battle.current!==aimDrag.p){aimDrag=null;aimHover=-1;cv.style.cursor='';return;} // 回合/階段切換取消拖動，不改到 AI
  const p=battle.current,pt=aimCtrlPoints(p)[aimDrag.idx];
  const disp=clamp(Math.round(y-(WORLD.viewH+61)+aimDrag.off),-pt.lim,pt.lim);
  p.aim[aimDrag.idx]=p.flipEff?-disp:disp;
  if(battle.autoEndT>0)battle.autoEndT=4; // 拖動屬操作，射後自動交棒重計（單機追加一致）
}
function drawHud(){
  const b=battle,p=b.current;
  ctx.save();ctx.translate(HUDX,0); // 第二十三輪：HUD 原尺寸置中，內部原版座標不動
  img('hud',0,WORLD.viewH,640,131,true);
  const y0=WORLD.viewH; // 349；以下座標皆台版 Run.exe 程式常數（絕對 y 減 349）
  // 第十三輪倒數數字精靈 bms06 r03 31x51（幀序 f0=9..f9=0，VA 0x44d6a3；十位(30,29)個位(62,27)）
  const tsec=String(Math.max(0,Math.ceil(b.timer))).padStart(2,'0');
  sheet('hud_digits',9-(+tsec[0]),31,51,30,y0+29,31,51,false);
  sheet('hud_digits',9-(+tsec[1]),31,51,62,y0+27,31,51,false);
  // RESET/SKIP/EXIT 標籤精靈 r39/r40/r14（VA 0x407229/0x40731a/0x40550a；f1=黃高亮，滑鼠懸停切換）
  const hov=(x,y,w,h)=>mouseX-HUDX>=x&&mouseX-HUDX<x+w&&mouseY>=y0+y&&mouseY<y0+y+h?1:0; // 第二十三輪懸停座標扣 HUD 偏移
  sheet('hud_reset',hov(220,9,63,9),63,9,220,y0+9,63,9,false);
  sheet('hud_skip',hov(423,9,54,9),54,9,423,y0+9,54,9,false);
  sheet('hud_exit',hov(588,111,29,11),29,11,588,y0+111,29,11,false); // 右下是 EXIT 不是地圖名（更正舊推定）
  // 道具格（玩家）：x=25+39i、y 逐格上移 2、空格黑填（VA 0x44e080；原版無藍框/數字標籤）
  const me=b.players[0];
  for(let i=0;i<4;i++){
    const x=25+39*i,y=y0+102-2*i;
    box(x,y,25,25,'#000');
    if(me.items[i])img('item'+String(me.items[i]-1).padStart(2,'0')+'_icon',x+1,y+2,23,21);
  }
  // 軌跡面板（VA 0x44e726）：曲線逐點 x=i+220、y=pt.y+410（HUD 內 y=61+pt.y），
  // 曲線色 palette idx 0x86=(73,157,43) 綠；橘框 idx 0xb7=(193,93,6)；控制點 r08 直條+r11 標記
  if(p){
    const s=SUBS[p.type];
    const aim=p.flipEff?p.aim.map(v=>-v):p.aim;
    const pts=bezier([0,0],[s.p1x,aim[0]],[s.p2x,aim[1]],[s.aimCount-1,aim[2]],s.aimCount);
    const dir=p.facing>0?1:-1, x0=dir>0?220:472; // 左向版 x=471-count 起（VA 0x44ea19）
    const X=i=>x0+dir*i, Y=v=>y0+61+v;
    const ylim=s.aimYlim; // 第二十輪台版證實：橘框上下界=各型aimYlim（spec+0x50），舊固定40誤導距離
    // 第二十輪（資深玩家回報）：台版底圖格線RGB(17,28,30)近黑幾乎看不見、台版無刻度數字；
    // 以下調亮格線＋00..40數字為韓版借用/可用性追加（韓版bbs底圖量測），非台版還原，明標。
    ctx.strokeStyle='rgba(66,66,66,.55)';ctx.lineWidth=1;ctx.beginPath();
    for(let gx=227;gx<=473;gx+=6){ctx.moveTo(gx+.5,y0+19);ctx.lineTo(gx+.5,y0+101);}
    for(let gy=19;gy<=101;gy+=6){ctx.moveTo(219,y0+gy+.5);ctx.lineTo(473,y0+gy+.5);}
    ctx.stroke();
    ctx.strokeStyle='rgba(64,141,37,.8)';ctx.setLineDash([3,3]);ctx.beginPath();
    ctx.moveTo(348.5,y0+19);ctx.lineTo(348.5,y0+101);ctx.stroke();ctx.setLineDash([]);
    for(let k=0;k<=8;k++)text(String(k*5).padStart(2,'0'),228+30*k,y0+24,8,'rgb(64,141,37)','left',true);
    ctx.strokeStyle='rgb(193,93,6)';ctx.lineWidth=1;ctx.beginPath();
    ctx.moveTo(Math.min(X(0),X(s.aimCount-1)),Y(-ylim));ctx.lineTo(Math.max(X(0),X(s.aimCount-1)),Y(-ylim));
    ctx.moveTo(Math.min(X(0),X(s.aimCount-1)),Y(ylim));ctx.lineTo(Math.max(X(0),X(s.aimCount-1)),Y(ylim));
    ctx.moveTo(X(s.aimCount-1),Y(-ylim));ctx.lineTo(X(s.aimCount-1),Y(ylim));ctx.stroke();
    ctx.fillStyle='rgb(73,157,43)';
    pts.forEach((pt,i)=>ctx.fillRect(X(i),Y(pt[1]),1,1));
    // 第二十輪追加：蓄力/飛行時在曲線上標力道落點（i=rawPower），力道條與曲線比例不同也可對照
    if(b.charging||b.torp){const raw=b.torp?b.torp.rawPower:Math.round((b.rawPower||0));
      const mi=clamp(raw,0,pts.length-1);ctx.strokeStyle='rgba(255,210,62,.85)';ctx.beginPath();
      ctx.moveTo(X(mi)+.5,y0+19);ctx.lineTo(X(mi)+.5,y0+101);ctx.stroke();
      ctx.fillStyle='#ffd23e';ctx.fillRect(X(mi)-2,Y(pts[mi][1])-2,5,5);}
    aimCtrlPoints(p).forEach(pt0=>{const pt=Object.assign({},pt0,{x:pt0.x-HUDX}); // 已 translate(HUDX)，扣回避免雙重偏移
      img('hud_ctrl_v',pt.x-3,y0+21,5,80);
      img('hud_ctrl_m',pt.x-7,pt.y-4,13,9);
      // 第二十二輪追加：拖動中/懸停的控制點黃圈高亮＋近中遠數值標籤（即時對照格線數字）
      if((aimDrag&&aimDrag.idx===pt.idx)||(!aimDrag&&aimHover===pt.idx&&aimDraggable())){
        ctx.strokeStyle='#ffd23e';ctx.lineWidth=2;ctx.beginPath();
        ctx.arc(pt.x,pt.y,11,0,Math.PI*2);ctx.stroke();ctx.lineWidth=1;
        const lab=['近','中','遠'][pt.idx]+' '+(pt.disp>0?'+':'')+pt.disp;
        box(pt.x-20,pt.y-28,40,14,'rgba(0,20,40,.85)','#ffd23e');
        text(lab,pt.x,pt.y-21,10,'#ffd23e','center',true);
      }
    });
    // DELAY：上方 r04 點陣動畫 (227,26)（VA 0x44e009）；DELAY 窗 r38 四位灰數字＝回合經過厘秒
    // (289,64) pitch14（VA 0x44e641、數值來源 0x4518d3）。舊版兩窗做反，本輪更正。
    sheet('hud_dot',Math.floor(frame/3),46,23,227,y0+26,46,23,false);
    const liveDelay=Math.max(Math.round((performance.now()-(b.turnStart||performance.now()))/10),p.ai?(p.simElapsed||0):0)+(p.turnExtra||0); // B41 AI 顯示模擬耗時
    const ds=String(clamp(liveDelay,0,9999)).padStart(4,'0');
    for(let i=0;i<4;i++)sheet('hud_delay_digits',+ds[i],14,10,289+14*i,y0+64,14,10,false);
  }
  sheet('hud_micro1',Math.floor(frame/3),28,5,224,y0+92,28,5,false); // r05（VA 0x44e030，語意未解之動畫裝飾）
  sheet('hud_micro2',Math.floor(frame/3),50,5,419,y0+92,50,5,false); // r06
  // 力道條 r07 252x10（VA 0x44e381）：依朝向左右對齊填充，非固定漸層
  box(220,y0+109,252,11,'#000');
  const pwv=b.charging?b.power:(b.torp?b.torp.power:0);
  const pwid=Math.round(252*clamp(pwv,0,100)/100);
  if(pwid>0){const im=IMG['hud_power'];
    if(im&&im.naturalWidth){const fx=p&&p.facing<0?473-pwid:220;
      ctx.drawImage(im,p&&p.facing<0?252-pwid:0,0,pwid,10,fx,y0+110,pwid,10);}}
  // 羅盤 r12 45x45x36 自動旋轉動畫 (121,16)（VA 0x44d7c5、tick 0x451cda；非洋流指示）
  {const target=((b.currentInfo?b.currentInfo.dir:0)*9)%36; // 第二十輪台版證實：羅盤=洋流方向目標幀dir*9（VA 0x4a1c09），每邏輯tick朝目標±1（VA 0x4a1c22）
   if(b.compassFrame===undefined)b.compassFrame=target;
   // 第二十一輪：舊版每3渲染幀±1，低幀率時轉向要3秒以上、玩家讀到舊方向以為水流反了；
   // 改依邏輯tick率32/s牆鐘推進（tick Hz未證實，以本作邏輯tick近似明標），最遠18幀約0.56秒到位
   const nowC=performance.now();if(b.compassT===undefined)b.compassT=nowC;
   let adv=Math.floor((nowC-b.compassT)/31.25);
   if(adv>0){b.compassT+=adv*31.25;adv=Math.min(adv,18);
     for(let k=0;k<adv;k++){let d=((target-b.compassFrame)%36+36)%36;if(d>18)d-=36;
       if(d===0)break;b.compassFrame=(b.compassFrame+Math.sign(d)+36)%36;}}
   sheet('hud_compass',b.compassFrame,45,45,121,y0+16,45,45,false);}
  {const gw=Math.round(47*clamp((b.currentInfo?b.currentInfo.disp:0)/16,0,1)); // 第二十輪：綠條寬=47*洋流強度/16（VA 0x44d7fb）
   if(gw>0&&IMG['hud_greenbar']&&IMG['hud_greenbar'].naturalWidth)ctx.drawImage(IMG['hud_greenbar'],0,0,gw,11,120,y0+71,gw,11);}
  // M/E 直條素材：左藍 r02 x=188、右橘 r01 x=492，由下往上填充（VA 0x44dd1f/0x44dfda；E 非綠色）
  if(p){
    const mv=clamp(p.moveLeft/(p.moveMax||SUBS[p.type].move),0,1),ev=clamp(p.hp/p.maxHp,0,1);
    box(188,y0+18,13,82,'#000');box(492,y0+18,13,82,'#000');
    const mh=Math.round(82*mv),eh=Math.round(82*ev);
    if(mh>0&&IMG['hud_bar_m']&&IMG['hud_bar_m'].naturalWidth)ctx.drawImage(IMG['hud_bar_m'],0,82-mh,13,mh,188,y0+18+82-mh,13,mh);
    if(eh>0&&IMG['hud_bar_e']&&IMG['hud_bar_e'].naturalWidth)ctx.drawImage(IMG['hud_bar_e'],0,82-eh,13,eh,492,y0+18+82-eh,13,eh);
  }
  // 船員臉 (530,25)（VA 0x44d785）
  if(p)sheet('sub'+String(p.type).padStart(2,'0')+'_face',Math.floor(frame/8),84,80,530,y0+25,84,80,false);
  ctx.restore();
}
function updateBattle(dt){
  const b=battle;if(!b||paused||showHelp)return;
  // 第九輪看門狗（追加保護）：任一階段異常停滯超過門檻強制推進，杜絕「AI 卡住不動」
  const phaseKey=b.phase+'/'+b.turnCount+'/'+(b.current?b.current.slot:-1);
  if(b._phaseKey!==phaseKey){b._phaseKey=phaseKey;b._phaseT=0;}else b._phaseT=(b._phaseT||0)+dt;
  const limit=b.phase==='boom'?3:b.phase==='firing'?20:(b.phase==='aim'&&b.current&&b.current.ai)?6:0; // 第十輪：AI aim 看門狗收緊至6秒
  if(limit&&b._phaseT>limit&&!b.over){
    b.torp=null;b.boom=null;b.aiAnim=null;b.msg='（系統推進回合）';
    endTurn(true);return;
  }
  if(b.msgHold>0)b.msgHold-=dt; // 第二十輪：msgHold牆鐘遞減不限玩家aim（稽核R20-14）
  if(b.boom){b.boom.frame++;if(b.boom.frame>40)b.boom=null;}
  {b.bubbleTick=(b.bubbleTick||0)+1; // 泡泡每邏輯幀更新（tick Hz未證實，以渲染幀近似明標）
   if(b.bubbles){for(const bb of b.bubbles){bb.y-=bb.sp;bb.fr++;}
     b.bubbles=b.bubbles.filter(bb=>bb.y>-20);
     if(b.bubbles.length<295&&(b.bubbleTick%6===0||b.bubbleTick%6===3)){
       const cols=[50,330,780,980,1510,1890,2100];
       b.bubbles.push({k:irnd(0,3),sp:irnd(1,4),fr:0,y:510,x:cols[irnd(0,6)]+irnd(-40,40)});}}}
  if(b.phase==='firing'&&b.torp){
    // 第十五輪台版證實：計時遞減只在狀態<3或6（VA 0x451743）；發射後狀態3（封包0x40f，VA 0x4504f3）飛行期間倒數暫停，不扣 timer
    const t=b.torp,inc=TORP_STEP_INC[t.p.type];
    b.torpAcc=Math.min(240,(b.torpAcc||0)+dt*840); // B20 魚雷 840 step/s；第九輪上限隨 dt 放寬，低幀率不慢動作
    const steps=Math.floor(b.torpAcc);b.torpAcc-=steps;
    t.step+=steps; // 第二十輪：位置連續推進供渲染，判定只在原版取樣step（0,inc,2inc…，VA 0x4a2e35）
    while(t.nextSample<=t.step){
      const ss=t.nextSample;t.nextSample+=inc;t.anim=(t.anim||0)+1; // 每取樣動畫進一幀（threshold=0）
      [t.dx,t.dy]=driftAt(b,t.p.vert,ss,inc); // 第二十一輪：累積=向量×(取樣數+1)，地雷不漂移（台版證實）
      const i=Math.min(ss,t.pts.length-1);
      const x=t.pts[i][0]+t.dx,y=t.pts[i][1]+t.dy;
      let hit=null,hd=1e9;
      for(const q of b.players){if(q.alive&&q.team!==t.p.team&&Math.abs(x-q.x)<36&&Math.abs(y-q.y)<27.5&&Math.abs(x-q.x)<hd){hd=Math.abs(x-q.x);hit=q;}} // 第二十輪：多敵取最近，與simulateShot一致
      if(hit||ss>=t.endStep||(!t.p.ultra&&terrainAt(b,x,y))||x<0||x>WORLD.w||y<0||y>WORLD.h){
        t.step=ss;explode(b,x,y,ss,hit,hit?'sub':(ss>=t.endStep?'end':(!t.p.ultra&&terrainAt(b,x,y))?'terrain':'out'));return;
      }
      if(ss>=t.pts.length-1){t.step=ss;explode(b,x,y,ss,null,'end');return;}
    }
    [t.dx,t.dy]=driftAt(b,t.p.vert,t.step,inc);
    const i=Math.min(Math.floor(t.step),t.pts.length-1);
    b.camX=clamp(t.pts[i][0]+t.dx-VW/2,0,Math.max(0,WORLD.w-VW)); // 第二十三輪魚雷跟隨延伸視野
    b.camY=clamp(t.pts[i][1]+t.dy-160,0,WORLD.h-WORLD.viewH);
    return;
  }
  if(b.phase==='boom'){
    // 第十五輪：爆炸狀態5同樣不在遞減門檻內（VA 0x451743），倒數暫停；爆炸結束回狀態0（VA 0x451dad）才恢復倒數
    b.waitT=(b.waitT||0)-dt;
    if(b.waitT<=0){
      if(checkOver())return;
      const p=b.current;
      if(p&&!p.alive){endTurn(true);} // 第十六輪B-10：當前艇已沉直接交棒，不閃一幀死者aim
      else if(p&&p.shots>0&&b.timer>0){b.phase='aim';if(!p.ai)centerCam(p);b.msg='第'+b.turnCount+'回合・'+p.name+' 連續發射第'+((p.turnShots||1)+1)+'發！（連射道具）'; // B21逾時不連射；第十七輪明標同回合第2發來源
        if(p.ai)aiAct(p);
      }else if(p&&!p.ai&&b.skipQueued){b.skipQueued=false;endTurn(true);} // 第十輪排隊交棒（第十六輪改在連續發射之後）
      else if(p&&p.ai)endTurn(true); // 第九輪：boom 交棒須 force，否則被守衛擋下永遠卡住
      else if(b.timer<=0)endTurn(true); // C21計時牆鐘，飛行期間逾時射完即結束
      else{b.phase='aim';if(p)centerCam(p); // 玩家射完仍可移動（原版證實）；無操作4秒自動交給 AI（單機追加）
        if(p&&p.shots<=0){b.autoEndT=4;if(!(b.msgHold>0))b.msg='已發射，仍是你的回合：可移動躲避；停手4秒自動交給 AI';}} // 第十六輪M-02第一幀即併入4秒說明、M-04事件訊息不覆寫
    }
    return;
  }
  if(b.phase!=='aim'||!b.current)return;
  const p=b.current;
  if(!p.alive){if(!checkOver())endTurn();return;} // B04 當前艇死亡立即結束回合
  const prevCeil=Math.ceil(b.timer);
  b.timer-=dt*(p.quickEff?2:1);
  if(Math.ceil(b.timer)!==prevCeil&&b.timer>0)sfx(b.timer<4?18:19); // 台版倒數音：<4播18、>=4播19；第二十四輪 AI 回合亦播（舊版只播玩家回合）
  if(b.timer<=0){b.msg='時間到';endTurn();return;} // 逾時不自動發射（台版證實）
  if(p.ai){
    if(b.aiAnim&&b.aiAnim.p===p){ // 第九輪：AI 移動動畫（約0.55秒走完路徑，不再瞬移）
      sfxLoop(37,true); // 第二十四輪：AI 移動亦播移動迴圈音（舊版只有玩家移動播）
      const an=b.aiAnim;an.t+=dt/0.55;
      const idx=Math.min(an.path.length-1,Math.floor(an.t*(an.path.length-1)));
      p.x=an.path[idx][0];p.y=an.path[idx][1];centerCam(p);
      if(an.t>=1){const plan=an.plan;b.aiAnim=null;sfxLoop(37,false);
        p.x=an.path[an.path.length-1][0];p.y=an.path[an.path.length-1][1];
        if(p.alive&&!b.over){fire(p,plan.power);if(b.phase==='aim')endTurn(true);}
        else if(!b.over)endTurn(true);}
      return;
    }
    if(!isFinite(b.waitT))b.waitT=0; // 第十輪：waitT 異常值保底
    b.waitT-=dt;
    if(b.waitT>0)return;
    aiAct(p);
    return;
  }
  if(b.autoEndT>0){ // 射完自動交棒（單機追加）：第十六輪B-02改閒置重計，操作重設4秒、停手4秒交棒
    const acting=b.charging||aimDrag||keys.ArrowLeft||keys.ArrowRight||keys.ArrowUp||keys.ArrowDown
      ||keys.Insert||keys.Delete||keys.Home||keys.End||keys.PageUp||keys.PageDown
      ||moveLatch.x||moveLatch.y||aimLatch.length||Object.values(touchAim).some(Boolean);
    if(acting){b.autoEndT=4;if(!(b.msgHold>0))b.msg='仍是你的回合（可移動）；停手4秒自動交給 AI，或按結束回合';}
    else{b.autoEndT-=dt;
      if(b.autoEndT<=0){b.msg='交給 AI';endTurn(true);return;}
      const timerReal=b.timer/(p.quickEff?2:1); // 第十六輪M-01/B-07：顯示兩倒數較小者，QUICK TIME綠色2倍速
      if(!(b.msgHold>0))b.msg=timerReal<b.autoEndT
        ?'仍是你的回合（可移動）；綠色倒數 '+Math.ceil(timerReal)+' 秒後歸零交給 AI'
        :'仍是你的回合（可移動）；停手 '+Math.ceil(b.autoEndT)+' 秒後自動交給 AI';}
  }
  // 玩家移動（每步扣2，證實；C02固定邏輯tick 32/s韓版證據、台版tick率推定明標，不隨幀率變速）
  let mx=0,my=0;
  if(keys.ArrowLeft)mx-=1;if(keys.ArrowRight)mx+=1;
  if(keys.ArrowUp)my-=1;if(keys.ArrowDown)my+=1;
  if(!mx&&moveLatch.x){mx=moveLatch.x;} if(!my&&moveLatch.y){my=moveLatch.y;}
  b.tickAcc=Math.min(8,(b.tickAcc||0)+dt*32); // 第九輪：低幀率移動不慢動作（上限8步防跳躍）
  let ticks=Math.floor(b.tickAcc);b.tickAcc-=ticks;
  if(moveLatch.x||moveLatch.y)ticks=Math.max(ticks,1); // 短推至少一步不遺失
  moveLatch.x=0;moveLatch.y=0;
  if(mx)p.facing=mx; // B29 貼牆按方向鍵也轉向
  for(let ti=0;ti<ticks;ti++){
    if(!p.alive||b.over)break; // 第十六輪B-11判勝後同幀不再移動/調瞄準
    if((mx||my)&&p.moveLeft>=2){
      const step=(mx&&my)?1:2;
      const nx=p.x+mx*step,ny=p.y+my*step;
      if(nx>8&&nx<WORLD.w-8&&ny>4&&ny<WORLD.h-4&&!terrainAt(b,nx,ny)){ // C01原邊界ny>28卡死6個出生點
        p.x=nx;p.y=ny;p.moveLeft-=2;checkCloseFight(p);
        if(mx)p.facing=mx;
        centerCam(p);
      }
    }
    // 軌跡調整（步進±2/±5、hold15tick，韓版證實；C04朝左近/遠鍵互換韓版證據，台版按鍵推定）
    if(!p.noAimEff){
      const s=SUBS[p.type];
      const adj=(idx,d)=>{p.aim[idx]=clamp(p.aim[idx]+d,-(idx<2?s.aimYlim:40),idx<2?s.aimYlim:40);};
      const st=keys._hold>=15?5:2;
      const near=p.facing>0?0:2,far=p.facing>0?2:0;
      let any=!!aimDrag; // 第二十二輪拖動中播軌跡調整音，與鍵盤/按鈕一致
      if(keys.Insert){adj(near,-st);any=true;} if(keys.Delete){adj(near,st);any=true;}
      if(keys.Home){adj(1,-st);any=true;} if(keys.End){adj(1,st);any=true;}
      if(keys.PageUp){adj(far,-st);any=true;} if(keys.PageDown){adj(far,st);any=true;}
      if(touchAim.p1u){adj(0,-st);any=true;} if(touchAim.p1d){adj(0,st);any=true;}
      if(touchAim.p2u){adj(1,-st);any=true;} if(touchAim.p2d){adj(1,st);any=true;}
      if(touchAim.p3u){adj(2,-st);any=true;} if(touchAim.p3d){adj(2,st);any=true;}
      if(ti===0)for(const k of aimLatch.splice(0)){if(!touchAim[k])adj(AIM_IDX[k][0],AIM_IDX[k][1]*2);} // C05短按佇列，held時不雙計
      keys._hold=any?(keys._hold||0)+1:0;
      if(ti===ticks-1)sfxLoop(0,any); // 第九輪軌跡調整迴圈音（台版0.wav證實）
    }else if(ti===0)aimLatch.length=0; // 第二十輪：noAim期間丟棄瞄準latch，不釘住自動交棒（稽核R20-12）
  }
  sfxLoop(36,b.charging);
  sfxLoop(37,!!(mx||my));
  if(b.charging){const rawMax=SUBS[p.type].aimCount-1;b.rawPower=Math.min(rawMax,(b.rawPower||0)+dt*128);b.power=b.rawPower/rawMax*100;} // 第二十輪：rawPower+4/tick（32tick/s模擬明標）、整數力道、滿力鉗制不自動發射
}
function releaseFire(){
  const b=battle;if(!b||!b.charging)return;if(showHelp){b.charging=false;b.power=0;return;} // 第十二輪說明下放開清蓄力不殘留自動發射
  b.charging=false;
  fire(b.current,b.power); // 第十二輪放開即發無最小力道門檻（台版證實）
  b.power=0;b.rawPower=0;
}
const touchAim={};const aimLatch=[];const moveLatch={x:0,y:0};

/* ---------- 輸入 ---------- */
function canvasPos(e){
  const r=cv.getBoundingClientRect();
  const cx=(e.touches?e.touches[0].clientX:e.clientX),cy=(e.touches?e.touches[0].clientY:e.clientY);
  return [(cx-r.left)/r.width*VW,(cy-r.top)/r.height*480]; // 第二十三輪：延伸視野邏輯寬 VW（非戰鬥 640）
}
const inRect=(x,y,rx,ry,rw,rh)=>x>=rx&&x<=rx+rw&&y>=ry&&y<=ry+rh;
/* 手機觸控熱區擴大（第三輪）：不改原版版面座標，只把點選判定往外擴，桌機滑鼠維持原熱區 */
let COARSE=false;
function updateCoarse(){COARSE=matchMedia('(pointer:coarse)').matches||(navigator.maxTouchPoints||0)>0||window.innerWidth<=900;}
updateCoarse();window.addEventListener('resize',updateCoarse);window.addEventListener('orientationchange',()=>setTimeout(updateCoarse,60)); // 第八輪：旋轉/縮放後重判（原 const 只算一次）
function hit(x,y,rx,ry,rw,rh,px,py){if(!COARSE)return inRect(x,y,rx,ry,rw,rh);
  return inRect(x,y,rx-(px||0),ry-(py||0),rw+2*(px||0),rh+2*(py||0));}
/* 列表列：觸控時取最近一列（列高20邏輯px，豎版實際僅約12px） */
function hitRow(x,y,x0,x1,firstY,rowH,count){
  if(x<x0||x>x1)return -1;
  if(!COARSE){const i=Math.floor((y-(firstY-9))/rowH);return i>=0&&i<count?i:-1;}
  let best=-1,bd=1e9;
  for(let i=0;i<count;i++){const d=Math.abs(y-(firstY+i*rowH));if(d<bd){bd=d;best=i;}}
  return bd<=rowH*0.75?best:-1; // 第八輪：列表空白不誤選
}
function onClick(x,y){
  unlockAudio();
  if(showHelp){
    if(screen==='battle'&&hit(x-HUDX,y,250,340,140,34,8,8)){showHelp=false;go('lobby');return;} // 第二十三輪說明鈕隨 HUD 置中偏移 // 第八輪：說明內離開戰鬥（追加）
    showHelp=false;return;}
  if(paused){paused=false;return;}
  sfx(63);
  if(screen==='title'){go('server');return;}
  if(screen==='server'){
    if(!loginDone){
      if(hit(x,y,520,438,120,42,4,4)){go('title');return;} // 第八輪：登入彈窗 EXIT 可回標題
      if(hit(x,y,286,246,179,19,6,13)){ // OK 量測熱區（帳密空白直接進）
        loginDone=true;$('loginPw').value='';$('loginId').style.display=$('loginPw').style.display=$('loginOkBtn').style.display='none';
        roomMsg='';
      }
      return;
    }
    {const i=hitRow(x,y,0,390,145,20,SERVERS.length);if(i>=0){serverName=SERVERS[i][0];screenMsg='';go('lobby');return;}}
    if(hit(x,y,495,84,130,18,0,8)||hit(x,y,101,393,524,14,0,8)||hit(x,y,0,442,390,20,0,6)){screenMsg='單機版無此功能';return;} // UI-C18死區給回饋
    if(hit(x,y,520,438,120,42,4,4))go('title');
    return;
  }
  if(screen==='lobby'){
    if(createOpen){
      if(hit(x,y,349,242,137,18,6,12)){createOpen=false;aiLevel=1;roomName='自建房【普通】（AI）';go('room');} // 第十四輪：自建房固定普通難度，明標
      else if(hit(x,y,449,291,62,29,8,8))createOpen=false; // CANCEL
      else{ // UI-C17人數鈕2/4/6/8(彈窗內x24-206,y94-107)連動人數，追加明標
        let hitN=false;
        for(let n=0;n<4;n++)if(hit(x,y,153+n*46,244,44,14,2,8)){
          const cnt=[2,4,6,8][n];slots.forEach((sl,i)=>{sl.on=i<cnt;if(i>0)sl.ai=true;sl.team=i%2;});
          if(!slots[selSlot].on)selSlot=0;screenMsg='人數設為 '+cnt;hitN=true;break;}
        if(!hitN&&!inRect(x,y,129,150,382,170)){createOpen=false;screenMsg='已取消建房';} // 第八輪：點彈窗外關閉
      }
      return;
    }
    if(hit(x,y,484,84,145,18,0,11)){shopFrom='lobby';go('shop');return;}
    if(hit(x,y,0,276,135,15,0,13)){createOpen=true;return;}
    {const i=hitRow(x,y,0,421,145,20,ROOMS.length);if(i>=0){screenMsg='';const cnt=[4,2,6][i];slots.forEach((sl,j)=>{sl.on=j<cnt;sl.ai=j!==0;sl.team=j%2;});selSlot=0;roomName=ROOMS[i][0];aiLevel=ROOMS[i][2];go('room');return;}} // 第十四輪：進哪個房間決定 AI 難易度
    if(hit(x,y,9,84,278,18,0,8)||hit(x,y,0,276,421,15,0,8)&&x>140||hit(x,y,430,375,200,55,0,4)){screenMsg='單機版無此功能';return;} // UI-C19死區給回饋
    if(hit(x,y,520,438,120,42,4,4))go('server');
    return;
  }
  if(screen==='shop'){
    if(hit(x,y,520,438,120,42,4,4)){go(shopFrom);return;}
    for(let row=0;row<2;row++){
      if(hit(x,y,0,row?266:140,36,48,4,10)){shopScroll[row]=(shopScroll[row]+8)%9;return;} // UI-C21不侵首卡
      if(hit(x,y,604,row?266:140,36,48,4,10)){shopScroll[row]=(shopScroll[row]+1)%9;return;}
      for(let c=0;c<4;c++){
        const it=ITEMS[row*9+(shopScroll[row]+c)%9];
        if(hit(x,y,42+c*140,row?247:121,120,67,6,8)){ // 左緣不侵箭頭熱區
          // 第二十一輪台版證實：同種可重複買、無每種上限，只查空格(總上限4)與金錢（VA 0x428755）；伺服器裁決未解明標
          if(carry.length>=4)shopMsg='攜帶已滿 4 個';
          else if(money<it.price)shopMsg='金錢不足';
          else{money-=it.price;carry.push(it.id);shopMsg='購買 '+it.zh+'：'+it.desc+(it.id===12?'（單機版無電擊狀態，此道具無效果）':'');saveMeta();sfx(63);} // 第八輪 B08 明標
          return;
        }
      }
    }
    for(let i=0;i<carry.length;i++)if(hit(x,y,10+i*61,403,53,44,4,9)){
      const id=carry.splice(i,1)[0];money+=ITEMS[id-1].price;shopMsg='退回 '+ITEMS[id-1].zh;saveMeta();return;
    }
    return;
  }
  if(screen==='room'){
    if(hit(x,y,484,84,145,18,0,8)){shopFrom='room';go('shop');return;} // 擴大不侵選艇格
    if(hit(x,y,520,438,120,42,4,4)){go('lobby');return;}
    if(hit(x,y,8,84,119,18,6,8)||hit(x,y,70,342,160,28,6,10)){ // READY（左上原版＋畫面內開始鈕，第八輪雙路可點；擴大不侵 A 隊 chip）
      const on=slots.filter(s=>s.on);
      if(on.length<2){roomMsg='至少需要 2 艘潛艇';return;}
      if(new Set(on.map(s=>s.team)).size<2){roomMsg='至少需要兩個隊伍';return;}
      if(startingBattle)return; // 第十六輪B-13獨立開戰鎖，不借roomMsg
      // 背景續載未完時，先等本場必需圖（地圖＋出賽潛艇＋HUD）再開戰，不卡首屏
      const mapId=mapSel===0?irnd(1,9):mapSel;
      const need=['hud','hud_top','map'+mapId+'_bg','map'+mapId+'_terrain','hud_digits','hud_compass','hud_crown','hud_dot','hud_micro1','hud_micro2','hud_delay_digits','hud_reset','hud_skip','hud_exit','hud_sound','hud_bar_e','hud_bar_m','hud_greenbar','hud_power','hud_ctrl_v','hud_ctrl_m','vert_torp','vert_bubble','mine_torp','mine_bubble','bubble1','bubble2','bubble3','bubble4']; // 第二十輪：開戰等待清單補齊HUD精靈/垂直彈/泡泡（稽核R20-03）
      carry.forEach(id=>need.push('item'+String(id-1).padStart(2,'0')+'_icon'));
      if(on.some(sl=>sl.type<0))for(let t=0;t<14;t++){const p='sub'+String(t).padStart(2,'0');need.push(p+'_idle',p+'_torp',p+'_boom',p+'_face',p+'_gray');} // 第八輪：隨機艇全型確保
      on.forEach(sl=>{if(sl.type<0)return;const p='sub'+String(sl.type).padStart(2,'0');need.push(p+'_idle',p+'_torp',p+'_boom',p+'_face',p+'_gray');}); // 隨機艇開戰才抽，圖走背景載入
      roomMsg='載入戰鬥素材中…';startingBattle=true;
      ensureImages(need).then(()=>{startingBattle=false;roomMsg='';const on2=slots.filter(s=>s.on);
        if(screen!=='room')return;
        if(on2.length<2||new Set(on2.map(s=>s.team)).size<2){roomMsg='隊伍設定已變更，無法開戰';return;}
        startBattle(false,mapId);}); // 第八輪：等待期間離開/改設定不強制開戰
      return;
    }
    // 選艇格
    for(let i=0;i<13;i++){
      const gx=431+(i%3)*67,gy=117+Math.floor(i/3)*66;
      if(hit(x,y,gx,gy,57,49,4,8)){slots[selSlot].type=i<12?i:-1;return;} // UI-C22欄間不相接 // 第13格=隨機「?」（證實）
    }
    // 隊伍列選人
    const rowY=[110,164,218];
    for(let i=0;i<slots.length;i++){
      const sl=slots[i];if(!sl.on)continue;
      const inTeam=slots.slice(0,i).filter(s=>s.on&&s.team===sl.team).length;
      const mt=Math.max(...[0,1,2].map(t=>slots.filter(s2=>s2.on&&s2.team===t).length));const cp=mt>5?46:74,cw=mt>5?44:70;
      if(hit(x,y,30+inTeam*cp,rowY[sl.team],cw,34,2,9)){selSlot=i;return;}
    }
    if(hit(x,y,288,304,47,24,1,10)){itemMode=true;return;}
    if(hit(x,y,338,304,46,24,1,10)){itemMode=false;return;}
    if(hit(x,y,286,368,100,92,6,6)){mapSel=(mapSel+1)%10;return;}
    // 單機設定鈕
    if(hit(x,y,8,276,78,30,2,4)){
      // 第八輪：人數 2→8 循環增減（原邏輯只能加到8再退7，無法減少）
      const on=slots.filter(s=>s.on).length;
      if(on<8){const s=slots.find(s=>!s.on);s.on=true;s.team=on%2;s.ai=true;}
      else slots.forEach((s,i)=>{s.on=i<2;if(i>0)s.ai=true;s.team=i%2;});
      if(!slots[selSlot].on)selSlot=0;
      return;
    }
    if(hit(x,y,90,276,78,30,2,4)){if(selSlot!==0)slots[selSlot].team=(slots[selSlot].team+1)%3;else roomMsg='玩家固定 A 隊（先選其他成員）';return;}
    if(hit(x,y,172,276,78,30,2,4)){roomMsg=selSlot===0?'你是唯一玩家':'對手永遠是 AI 機器人（單機無真人）';return;} // 第九輪
    if(hit(x,y,8,314,78,30,2,4)){roomMsg='難易度由大廳房間決定，回大廳換房間';const m=roomMsg;setTimeout(()=>{if(roomMsg===m)roomMsg='';},2600);return;} // 第十四輪：準備室不再切換難度
    if(hit(x,y,90,314,78,30,2,4)){mapSel=(mapSel+1)%10;return;}
    if(hit(x,y,172,314,78,30,2,4)){itemMode=!itemMode;return;}
    return;
  }
  if(screen==='battle'){
    const b=battle;if(!b)return;
    const hx=x-HUDX; // 第二十三輪：HUD 熱區扣置中偏移（HUD 操作不動）
    // 道具格
    const slotXY=[[25,102],[64,100],[103,98],[142,96]];
    for(let i=0;i<4;i++)if(hit(hx,y,slotXY[i][0]-4,WORLD.viewH+slotXY[i][1]-4,33,33,3,10)){
      if(b.current&&!b.current.ai&&b.phase==='aim')useItem(b.current,i);
      return;
    }
    // RESET（第十六輪M-09限aim、B-04重計、M-08熱區對齊標籤；第二十輪noAim鎖彈道不繞過；
    // 第二十三輪順修：舊版註解吞掉函式體，RESET 與其後 SKIP 熱區皆失效）
    if(b.current&&!b.current.ai&&b.phase==='aim'&&!b.current.noAimEff&&hit(hx,y,220,WORLD.viewH+4,62,16,4,4)){b.current.aim=[0,0,0];if(b.current.shots<=0)b.autoEndT=4;return;}
    if(b.current&&!b.current.ai&&hit(hx,y,423,WORLD.viewH+4,53,16,4,4)){requestEndTurn();return;} // SKIP第十六輪M-08熱區不侵軌跡面板
    if(hit(hx,y,584,WORLD.viewH+107,37,19,4,6)){go('lobby');return;} // 第十三輪 EXIT 標籤 (588,460)（VA 0x45073a 離開；單機回大廳）
    // 點畫面置中/捲動
    if(y<WORLD.viewH){b.camX=clamp(b.camX+x-VW/2,0,Math.max(0,WORLD.w-VW));b.camY=clamp(b.camY+y-160,0,WORLD.h-WORLD.viewH);}
    return;
  }
  if(screen==='result'){
    if(hit(x,y,352,436,150,32,6,8)){go('room');return;}
    if(hit(x,y,520,438,120,42,4,4)){go('lobby');return;} // EXIT
    return;
  }
}
let camDrag=null;
cv.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;if(performance.now()<touchGuardUntil)return;const[x,y]=canvasPos(e);
  // 第二十二輪追加：先判彈道三點拖動（面板在 HUD 區，不與相機拖曳/發射/結束回合熱區重疊；
  // 第二指也可拖，與搖桿/發射鈕各自 pointer capture 不互搶）
  const apt=aimDrag?null:aimDragHit(x,y);
  if(apt){e.preventDefault();unlockAudio();
    aimDrag={id:e.pointerId,idx:apt.idx,p:battle.current,off:apt.disp-(y-(WORLD.viewH+61))}; // 保留抓取偏移，點不跳
    aimHover=apt.idx;cv.style.cursor='grabbing';buzz(10);
    try{cv.setPointerCapture(e.pointerId);}catch(err){}
    return;}
  if(!e.isPrimary)return;
  // 第九輪：戰鬥畫面拖曳捲動鏡頭（原只有點按跳置中，拖不動像操作怪）；小位移放開仍算點按置中
  if(screen==='battle'&&battle&&y<WORLD.viewH&&!showHelp){camDrag={id:e.pointerId,sx:e.clientX,sy:e.clientY,camX:battle.camX,camY:battle.camY,moved:false,x,y};try{cv.setPointerCapture(e.pointerId);}catch(err){}return;}
  onClick(x,y);}); // 第八輪：右鍵/第二指/換頁幽靈不觸發
cv.addEventListener('pointermove',e=>{const[mx,my]=canvasPos(e);mouseX=mx;mouseY=my;
  if(aimDrag&&e.pointerId===aimDrag.id){e.preventDefault();aimDragApply(my);return;}
  if(!aimDrag){const apt=aimDragHit(mx,my);aimHover=apt?apt.idx:-1;cv.style.cursor=apt?'grab':'';}
  if(!camDrag||e.pointerId!==camDrag.id||!battle)return;
  const r=cv.getBoundingClientRect(),dx=(e.clientX-camDrag.sx)/r.width*VW,dy=(e.clientY-camDrag.sy)/r.height*480; // 第二十三輪拖曳比例隨延伸寬
  if(Math.hypot(e.clientX-camDrag.sx,e.clientY-camDrag.sy)>8)camDrag.moved=true;
  if(camDrag.moved){battle.camX=clamp(camDrag.camX-dx,0,Math.max(0,WORLD.w-VW));battle.camY=clamp(camDrag.camY-dy,0,WORLD.h-WORLD.viewH);}});
const camDragEnd=e=>{
  if(aimDrag&&e.pointerId===aimDrag.id){aimDrag=null;cv.style.cursor=aimHover>=0?'grab':'';buzz(8);return;} // 放開只結束拖動，不發射/不結束回合
  if(!camDrag||e.pointerId!==camDrag.id)return;const d=camDrag;camDrag=null;
  if(!d.moved)onClick(d.x,d.y);};
cv.addEventListener('pointerup',camDragEnd);
cv.addEventListener('pointercancel',e=>{camDrag=null;
  if(aimDrag&&e.pointerId===aimDrag.id){aimDrag=null;aimHover=-1;cv.style.cursor='';}});
cv.addEventListener('pointerleave',()=>{if(!aimDrag){aimHover=-1;cv.style.cursor='';}});
document.addEventListener('keydown',e=>{
  if(e.target&&e.target.tagName==='INPUT'&&e.code!=='Enter')return; // 第八輪：登入輸入不攔截方向鍵/空白
  unlockAudio();
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Insert','Delete','Home','End','PageUp','PageDown','Backspace'].includes(e.code))e.preventDefault();
  keys[e.code]=true;
  if(e.repeat&&['Digit1','Digit2','Digit3','Digit4','F3','Backspace','Space'].includes(e.code))return; // 第九輪：按住不連續用道具/跳回合
  if(e.code==='F1'){e.preventDefault();showHelp=!showHelp;if(showHelp&&battle){battle.charging=false;battle.power=0;}return;}
  if(e.code==='Escape'){e.preventDefault();
    if(showHelp){showHelp=false;keys[e.code]=false;return;} // 第十六輪M-10：Esc關說明
    if(screen==='battle'){go('lobby');return;} // 第八輪：戰鬥可離開（追加）
    if(screen==='result')go('lobby');else if(screen==='room'||screen==='shop')go(screen==='shop'?shopFrom:'lobby'); // 第十二輪結算Esc可退
    else if(screen==='lobby')go('server');else if(screen==='server')go('title');
    return;}
  if(showHelp){keys[e.code]=false;return;} // 第十六輪M-10：說明下除F1/Esc/點擊外按鍵不關說明、不殘留
  if(screen==='title'){go('server');return;}
  if(screen==='server'&&!loginDone&&(e.code==='Enter')){loginDone=true;$('loginPw').value='';$('loginId').style.display=$('loginPw').style.display=$('loginOkBtn').style.display='none';return;}
  if(screen==='battle'&&battle){
    const b=battle,p=b.current;
    if(e.code==='F3'){e.preventDefault();if(p&&!p.ai)requestEndTurn();return;}
    if(e.code==='Backspace'&&p&&!p.ai&&b.phase==='aim'&&!p.noAimEff){p.aim=[0,0,0];if(p.shots<=0)b.autoEndT=4;return;} // 第十二輪限aim；第十六輪B-04重計
    if(p&&!p.ai&&b.phase==='aim'){
      if(e.code==='Space'&&!b.charging&&p.shots>0){b.charging=true;b.power=0;b.rawPower=0;} // 第十一輪：shots=0 不得再蓄力
      if(['Digit1','Digit2','Digit3','Digit4'].includes(e.code))useItem(p,+e.code.slice(-1)-1);
    }
    if((e.code==='Numpad5'||e.code==='Digit5')&&p)centerCam(p); // 第二十輪：主鍵盤5也可置中
  }
});
document.addEventListener('keyup',e=>{
  keys[e.code]=false;
  if(e.code==='Space'&&screen==='battle')releaseFire();
});
$('loginOkBtn').addEventListener('click',e=>{e.stopPropagation();unlockAudio();sfx(63);
  loginDone=true;$('loginPw').value='';$('loginId').style.display=$('loginPw').style.display=$('loginOkBtn').style.display='none';roomMsg='';});
$('pauseBtn').addEventListener('click',e=>{e.stopPropagation();unlockAudio();showHelp=!showHelp;if(showHelp&&battle){battle.charging=false;battle.power=0;sfxLoop(36,false);}}); // 第九輪開說明取消蓄力
/* 觸控大按鈕（第三輪）：多點觸控各自 pointer capture、按下回饋＋震動、短按佇列 */
function buzz(ms){try{if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return;if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}} // 第二十二輪：無使用者啟用不呼叫 vibrate，避免 console intervention 錯誤
const AIM_IDX={p1u:[0,-1],p1d:[0,1],p2u:[1,-1],p2d:[1,1],p3u:[2,-1],p3d:[2,1]};
document.querySelectorAll('#touch button[data-k]').forEach(btn=>{
  const k=btn.dataset.k,active=new Set();
  const dn=e=>{e.preventDefault();if(showHelp)return;unlockAudio(); // 第十二輪說明覆蓋下戰鬥鈕不可操作
    try{btn.setPointerCapture(e.pointerId);}catch(err){}
    if(active.size===0){
      btn.classList.add('on');buzz(12);
      if(k.startsWith('item')){const b=battle;if(b&&b.current&&!b.current.ai&&b.phase==='aim')useItem(b.current,+k.slice(4));} // 第八輪：道具1-4各自可用
      else if(k==='skip'){requestEndTurn();} // 第十輪：飛行/爆炸中排隊交棒
      else{const b=battle;if(b&&b.current&&!b.current.ai&&b.phase==='aim'){touchAim[k]=true;aimLatch.push(k);}} // 第十六輪B-05瞄準鈕phase守衛，不跨phase殘留
    }
    active.add(e.pointerId);
  };
  const up=e=>{e.preventDefault();active.delete(e.pointerId);
    if(active.size>0)return;
    btn.classList.remove('on');
    touchAim[k]=false;
  };
  btn.addEventListener('pointerdown',dn);
  btn.addEventListener('pointerup',up);
  btn.addEventListener('pointercancel',up);
  btn.addEventListener('contextmenu',e=>e.preventDefault());
});
/* 圓形虛擬搖桿（第六輪追加，比照 PC原人做法）：圓形底座＋搖桿頭跟手、放開回中、
   動態原點、第二指不劫持；四方向對應原版方向鍵移動（左/右/上/下/斜向皆原版證實：
   直線±2px、斜向±1/±1px、每步扣移動量2），不自創規則。
   死區門檻比照 PC原人：行程 0.22 觸發、0.16 釋放（遲滯防抖）；觸發瞬間寫 moveLatch，
   短推一格不遺失（短按佇列不退步）。與軌跡/發射各自 pointer capture，多點同時操作。 */
const joyState={active:false,dx:0,dy:0,left:false,right:false,up:false,down:false};
let joyResetFn=null;
(function(){
  const joy=$('joy'),knob=$('joyKnob');if(!joy||!knob)return;
  let activeId=null,originX=0,originY=0;
  const setDir=(name,key,v,lx,ly)=>{
    if(joyState[name]===v)return;
    joyState[name]=v;keys[key]=v;
    if(v){buzz(10);if(lx)moveLatch.x=lx;if(ly)moveLatch.y=ly;}
  };
  const apply=(dx,dy)=>{
    joyState.dx=dx;joyState.dy=dy;
    // 第九輪：角度扇區判定（原分量門檻使偏離水平12.7°就斜向、速度減半）
    const mag=Math.hypot(dx,dy),wasOn=joyState.left||joyState.right||joyState.up||joyState.down;
    let L=false,R=false,U=false,D=false;
    if(mag>=(wasOn?0.16:0.22)){
      const ax=Math.abs(dx),ay=Math.abs(dy);
      if(ax>=ay){L=dx<0;R=dx>0;if(ay>ax*0.5){U=dy<0;D=dy>0;}}
      else{U=dy<0;D=dy>0;if(ax>ay*0.5){L=dx<0;R=dx>0;}}
    }
    setDir('left','ArrowLeft',L,-1,0);setDir('right','ArrowRight',R,1,0);
    setDir('up','ArrowUp',U,0,-1);setDir('down','ArrowDown',D,0,1);
    joy.classList.toggle('on',L||R||U||D);
  };
  const move=e=>{
    const r=joy.getBoundingClientRect();
    const cx=r.left+r.width/2+originX,cy=r.top+r.height/2+originY;
    const knobR=knob.getBoundingClientRect().width/2;
    const max=Math.max(10,r.width/2-knobR);
    let dx=e.clientX-cx,dy=e.clientY-cy;
    const len=Math.hypot(dx,dy);
    if(len>max){dx=dx/len*max;dy=dy/len*max;}
    knob.style.transform='translate('+dx+'px,'+dy+'px)';
    apply(dx/max,dy/max);
  };
  const end=e=>{
    if(activeId===null||(e&&e.pointerId!==activeId))return;
    activeId=null;originX=0;originY=0;joyState.active=false;
    knob.style.transform='';apply(0,0);
  };
  joyResetFn=()=>{activeId=null;originX=0;originY=0;joyState.active=false;knob.style.transform='';apply(0,0);};
  joy.addEventListener('pointerdown',e=>{
    e.preventDefault();if(showHelp)return;/*第九輪幽靈鎖；第十六輪B-06說明下搖桿不可操作*/unlockAudio();
    if(activeId!==null)return; // 第二指不劫持
    activeId=e.pointerId;joyState.active=true;
    const r=joy.getBoundingClientRect();
    let ox=e.clientX-(r.left+r.width/2),oy=e.clientY-(r.top+r.height/2);
    const lim=r.width/2*0.25,olen=Math.hypot(ox,oy); // 第九輪：原點偏移上限降至25%（原60%與視覺脫節）
    if(olen>lim){ox=ox/olen*lim;oy=oy/olen*lim;}
    originX=ox;originY=oy;
    try{joy.setPointerCapture(e.pointerId);}catch(err){}
    move(e);
  });
  joy.addEventListener('pointermove',e=>{if(e.pointerId===activeId){e.preventDefault();move(e);}});
  joy.addEventListener('pointerup',end);
  joy.addEventListener('pointercancel',end);
  joy.addEventListener('lostpointercapture',end);
  joy.addEventListener('contextmenu',e=>e.preventDefault());
})();
const fireBtn=$('fireBtn'),fireActive=new Set();
fireBtn.addEventListener('pointerdown',e=>{e.preventDefault();if(showHelp)return;unlockAudio(); // 第十二輪說明下發射鈕不可蓄力
  try{fireBtn.setPointerCapture(e.pointerId);}catch(err){}
  if(fireActive.size===0){const b=battle;
    if(b&&b.current&&!b.current.ai&&b.phase==='aim'&&b.current.shots>0){fireBtn.classList.add('on');buzz(15);b.charging=true;b.power=0;b.rawPower=0;} // 第十一輪鎖定防多射
    else if(b&&b.current&&!b.current.ai&&b.phase==='aim'&&b.current.shots<=0){b.msg='本回合已發射完：可移動，停手4秒自動交給 AI，或按結束回合';b.msgHold=2.5;buzz(8);}} // 第十六輪M-06鎖定給提示不亮燈
  fireActive.add(e.pointerId);});
const fireUp=e=>{e.preventDefault();fireActive.delete(e.pointerId);
  if(fireActive.size>0)return;
  fireBtn.classList.remove('on');
  const r=fireBtn.getBoundingClientRect(),pad=24; // 第九輪：滑出發射鈕放開=取消蓄力（追加手感）
  if(e.clientX<r.left-pad||e.clientX>r.right+pad||e.clientY<r.top-pad||e.clientY>r.bottom+pad){
    if(battle){battle.charging=false;battle.power=0;}sfxLoop(36,false);buzz(10);return;}
  buzz(25);releaseFire();};
const fireCancel=e=>{e.preventDefault();fireActive.delete(e.pointerId);
  if(fireActive.size>0)return;
  fireBtn.classList.remove('on');if(battle){battle.charging=false;battle.power=0;}sfxLoop(36,false);}; // 第八輪：手勢取消不誤發射
fireBtn.addEventListener('pointerup',fireUp);
fireBtn.addEventListener('pointercancel',fireCancel);
fireBtn.addEventListener('contextmenu',e=>e.preventDefault());
/* 暫停鈕：鈕內按下＋鈕內放開才觸發，擦到/滑過不算（比照爆爆王防誤觸） */
const touchPause=$('touchPause');let pauseDown=false;
touchPause.addEventListener('pointerdown',e=>{e.preventDefault();pauseDown=true;touchPause.classList.add('on');});
touchPause.addEventListener('pointerup',e=>{e.preventDefault();touchPause.classList.remove('on');
  const r=touchPause.getBoundingClientRect();
  if(pauseDown&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){unlockAudio();showHelp=!showHelp;if(showHelp&&battle){battle.charging=false;battle.power=0;sfxLoop(36,false);}} // 第九輪
  pauseDown=false;});
touchPause.addEventListener('pointercancel',()=>{pauseDown=false;touchPause.classList.remove('on');});
/* 失焦/切背景重置觸控狀態，避免按鍵卡住 */
function resetTouch(){for(const k in keys)keys[k]=false;for(const k in touchAim)touchAim[k]=false;
  aimDrag=null;aimHover=-1;cv.style.cursor=''; // 第二十二輪失焦取消彈道拖動不殘留
  if(joyResetFn)joyResetFn();
  document.querySelectorAll('#touch button.on').forEach(b=>b.classList.remove('on'));
  if(battle&&battle.charging){battle.charging=false;battle.power=0;sfxLoop(36,false);}} // 失焦取消蓄力不發射
window.addEventListener('blur',resetTouch);
document.addEventListener('visibilitychange',()=>{if(document.hidden)resetTouch();});
document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('input,textarea'))return;if(e.target.closest&&e.target.closest('#stage,#touch,#touchPages'))e.preventDefault();});


/* ---------- 手機逐頁大按鈕（第五輪追加，比照彈水阿給 fixed75 #touch-pages 做法） ----------
   每一頁各自對應主要操作；按鈕呼叫與原版畫面熱區相同的 onClick 座標或同一邏輯，
   不改原版版面座標與規則。桌機 pointer:fine 不顯示。 */
let touchPagesSig='',touchPagesSwapAt=0;
function pageDefs(){
  const D=(label,fn,opt)=>Object.assign({label,fn},opt||{});
  const C=(x,y)=>()=>onClick(x,y);
  if(showHelp&&screen!=='battle')return [D('關閉說明',()=>{showHelp=false;},{wide:1,primary:1})];
  if(screen==='title')return [
    D('開始遊戲',C(320,240),{wide:1,primary:1}),
    D('說明',()=>{showHelp=true;},{wide:1})];
  if(screen==='server'&&!loginDone)return [
    D('登入<small>帳密空白直接進</small>',C(375,255),{wide:1,primary:1}),
    D('輸入帳號/密碼',()=>{const ids=['loginId','loginPw'];
      const cur=ids.indexOf(document.activeElement&&document.activeElement.id);
      $(ids[(cur+1)%2]).focus();}),
    D('說明',()=>{showHelp=true;}),
    D('返回標題',()=>go('title'),{wide:1})];
  if(screen==='server')return SERVERS.map((sv,i)=>
    D(sv[0]+'<small>單機模擬・'+sv[1]+'</small>',C(200,145+i*20),{wide:1,primary:i===0}))
    .concat([D('返回標題',C(580,459),{wide:1})]);
  if(screen==='lobby'&&createOpen)return [
    D('確認建房<small>普通難度 AI・進入準備室</small>',C(417,251),{wide:1,primary:1}),
    D('2 人',C(175,251)),D('4 人',C(221,251)),D('6 人',C(267,251)),D('8 人',C(313,251)),
    D('取消',C(480,305),{wide:1})]; // 第八輪：手機建房人數大按鈕
  if(screen==='lobby')return ROOMS.map((r,i)=>
    D(r[0]+'<small>'+r[1]+'</small>',C(200,145+i*20),{wide:1,primary:i===0}))
    .concat([D('建立房間',C(67,283),{primary:1}),D('道具商店',C(556,93)),
             D('返回伺服器',C(580,459),{wide:1})]);
  if(screen==='shop'){
    const defs=[];
    for(let row=0;row<2;row++)for(let c=0;c<4;c++){
      const it=ITEMS[row*9+(shopScroll[row]+c)%9];
      const nCarry=carry.filter(id=>id===it.id).length; // 第二十一輪同種可帶多個，標示已攜帶數量
      defs.push(D(it.zh+'<small>售價 $'+it.price+(nCarry?'・已攜帶×'+nCarry:'')+'</small>',
        C(42+c*140+60,(row?247:121)+33),{selected:carry.includes(it.id)}));
    }
    defs.push(D('上排 ◀',C(18,164)),D('上排 ▶',C(622,164)),
              D('下排 ◀',C(18,290)),D('下排 ▶',C(622,290)));
    carry.forEach((id,i)=>defs.push(D('退回 '+ITEMS[id-1].zh,C(36+i*61,425))));
    defs.push(D((shopFrom==='lobby'?'回大廳':'回準備室')+'<small>攜帶 '+carry.length+'/4・金錢 $'+money+'</small>',C(580,459),{wide:1,primary:1}));
    return defs;
  }
  if(screen==='room'){
    const sl=slots[selSlot],on=slots.filter(x=>x.on);
    const cycSlot=d=>()=>{const idx=on.map(x=>slots.indexOf(x));
      selSlot=idx[(idx.indexOf(selSlot)+d+idx.length)%idx.length];};
    const cycType=d=>()=>{let t=sl.type+d;if(t>11)t=-1;if(t<-1)t=11;sl.type=t;};
    return [
      D('▶ 開始對戰',C(67,93),{wide:1,primary:1}),
      D('道具商店',C(556,93)),D('返回大廳',C(580,459)),
      D('◀ 選人',cycSlot(-1)),D('選人 ▶<small>'+sl.name+'・'+TEAM_NAME[sl.team]+'</small>',cycSlot(1)),
      D('◀ 換艇',cycType(-1)),D('換艇 ▶<small>'+(sl.type<0?'隨機':'編號'+(sl.type+1))+'</small>',cycType(1)),
      D('隊伍：'+TEAM_NAME[sl.team],C(129,291)),
      D(selSlot===0?'玩家（你）':'對手：AI 機器人',C(211,291)),
      D('人數 '+on.length+'（增減）',C(47,291)),
      D('AI 難度：'+['簡單','普通','困難'][clamp(aiLevel|0,0,2)]+'<small>由大廳房間決定</small>',C(47,329)),
      D('換地圖<small>'+(mapSel===0?'隨機':MAPS[mapSel-1].zh)+'</small>',C(129,329)),
      D(itemMode?'道具戰':'無道具戰',C(211,329))];
  }
  if(screen==='result')return [
    D('再來一場<small>回準備室</small>',C(427,452),{wide:1,primary:1}),
    D('回大廳',C(580,459),{wide:1}),
    D('說明',()=>{showHelp=true;},{wide:1})];
  return [];
}
function syncTouchPages(force){
  const el=$('touchPages');if(!el)return;
  const defs=(screen==='battle'||screen==='loading')?[]:pageDefs();
  const sig=screen+'|'+showHelp+'|'+loginDone+'|'+createOpen+'|'+defs.map(d=>d.label+(d.selected?'*':'')).join(',');
  if(sig===touchPagesSig)return; // 第八輪：簽名未變不重建（force 亦然）
  const pageKey=screen+'|'+showHelp+'|'+loginDone+'|'+createOpen;
  if(pageKey!==syncTouchPages._pageKey){touchPagesSwapAt=performance.now();syncTouchPages._pageKey=pageKey;} // 幽靈鎖只擋換頁，標籤變化連點不吞
  touchPagesSig=sig;
  el.className=defs.length>10?'cols3':'';
  el.innerHTML='';
  defs.forEach(d=>{
    const b=document.createElement('button');
    b.className='touch-page-btn'+(d.wide?' wide':'')+(d.primary?' primary':'')+(d.selected?' selected':'');
    b.innerHTML=d.label;
    b.addEventListener('click',e=>{e.preventDefault();
      if(performance.now()-touchPagesSwapAt<450)return; // 換頁幽靈 click 防護（比照爆爆王）
      unlockAudio();buzz(12);d.fn();b.blur();syncTouchPages(true);});
    b.addEventListener('contextmenu',e=>e.preventDefault());
    el.appendChild(b);
  });
}
/* 鎖定右鍵（張書維指示）：全遊戲不跳瀏覽器選單；登入輸入框維持可輸入/貼上 */
document.addEventListener('contextmenu',e=>{
  if(e.target.closest&&e.target.closest('input,textarea'))return;
  e.preventDefault();});
document.addEventListener('selectstart',e=>{
  if(e.target.closest&&e.target.closest('input,textarea'))return;
  e.preventDefault();});
document.addEventListener('dragstart',e=>e.preventDefault());

/* ---------- 主迴圈 ---------- */
let lastT=performance.now();
function loop(now){
  requestAnimationFrame(loop);
  const dtRaw=(now-lastT)/1000,dt=isFinite(dtRaw)?Math.min(0.25,Math.max(0,dtRaw)):0;lastT=now;frame++; // 第九輪 clamp；第十輪 dt 異常值保底
  ctx.fillStyle='#02121f';ctx.fillRect(0,0,VW,H); // 第二十四輪修邊界瑕疵3：清除寬度隨延伸視野 VW，背景未載入時延伸區不殘留上一幀
  if(screen==='loading')drawLoading();
  else if(screen==='title')drawTitle();
  else if(screen==='server')drawServer();
  else if(screen==='lobby')drawLobby();
  else if(screen==='shop')drawShop();
  else if(screen==='room')drawRoom();
  else if(screen==='battle'){updateBattle(dt);drawBattle();}
  else if(screen==='result')drawResult();
  syncTouchPages(false);
  {const sb=document.querySelector('#touch button[data-k="skip"]'); // 第十輪高亮；第十六輪M-07飛行/爆炸可排隊亦高亮、已排隊另標
   const myTurn=screen==='battle'&&battle&&battle.current&&!battle.current.ai;
   if(sb){sb.classList.toggle('urgent',!!(myTurn&&((battle.phase==='aim'&&(battle.current.shots||0)<=0)||battle.phase==='firing'||battle.phase==='boom')));
     sb.classList.toggle('queued',!!(myTurn&&battle.skipQueued));}
   const fb=document.getElementById('fireBtn'); // 第十六輪M-06發射鈕鎖定視覺
   if(fb)fb.classList.toggle('locked',!(myTurn&&battle.phase==='aim'&&(battle.current.shots||0)>0));}
  if(battle&&screen==='battle'){ // 第八輪 B40：說明期間不計 delay
    if(showHelp&&!battle._helpSince)battle._helpSince=now;
    if(!showHelp&&battle._helpSince){if(battle.turnStart)battle.turnStart+=now-battle._helpSince;battle._helpSince=0;}
  }
  if(showHelp){
    const hx0=screen==='battle'?HUDX:0; // 第二十三輪：戰鬥延伸時說明原尺寸置中
    if(HUDX>0&&screen==='battle'){ctx.fillStyle='rgba(2,18,31,.88)';ctx.fillRect(0,0,VW,H);}
    img('help',hx0,0,640,480,true);
    box(hx0+60,272,520,58,'rgba(0,30,60,.92)','#9fe3ff'); // UI-C20避數字鍵圖
    text('單機版無伺服器：對手皆AI；原版射後仍可移動，停手4秒自動交棒、AI耗時比照真人且不連續輪兩次為單機追加',hx0+320,288,11,'#ffe95e','center',true); // 第九輪揭露；第十七輪公平調整明標
    text('單機追加：滑鼠/手指拖動彈道面板近/中/遠三點上下調整；鍵盤與按鈕調整保留',hx0+320,312,11,'#9fe3ff','center',true); // 第二十二輪拖動教學
    text('單機追加：寬螢幕戰鬥地圖左右延伸看更多地圖，底下控制原尺寸置中、兩側延續地圖背景',hx0+320,326,11,'#9fe3ff','center',true); // 第二十三/二十四輪延伸教學
    if(screen==='battle')btn(hx0+250,340,140,34,'離開戰鬥回大廳',false,13); // 第八輪追加出口
  }
}
loadImages(()=>{go('title');});
requestAnimationFrame(loop);

/* ---------- 自動測試掛鉤 ---------- */
window.__BM={
  get screen(){return screen;},get battle(){return battle;},get result(){return result;},
  get loadStats(){return loadStats;},get loadDone(){return loadDone;},
  go,startBattle,ensureImages,useItem,ITEMS,SUBS,audioState,stopAllAudio,syncTouchPages,pageDefs,joyState,keys,
  ROOMS,AI_DIFF,get roomName(){return roomName;},get slots(){return slots;},
  aiThink,simulateShot,explode,currentFromR,firePoints, // 第十四輪：命中率量化採樣用測試掛鉤
  updateBattle,endTurn,requestEndTurn,nextTurn,checkOver,fire, // 第十六輪：回合交棒500+項步進檢查用測試掛鉤（不影響玩法）
  aimCtrlPoints,aimDragHit,get aimDrag(){return aimDrag;},get aimHover(){return aimHover;}, // 第二十二輪拖動測試掛鉤
  layoutStage,get VW(){return VW;},get HUDX(){return HUDX;},centerCam,get sfxLog(){return sfxLog;}, // 第二十三輪延伸視野/第二十四輪音效測試掛鉤
  setMap(m){mapSel=m;},setAiLevel(n){aiLevel=n;},get aiLevel(){return aiLevel;},setSlots(cfg){cfg.forEach((c,i)=>Object.assign(slots[i],c));},
  login(){loginDone=true;$('loginPw').value='';$('loginId').style.display=$('loginPw').style.display=$('loginOkBtn').style.display='none';},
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
        const aimF=p.flipEff?p.aim.map(v=>-v):p.aim; // 第十四輪：與 fire() 一致處理 flipAim，量測不失真
        const r=simulateShot(b,p,aimF,plan.power);
        stats.shots++;
        b.torp={p,pts:firePoints(p,aimF),step:r.step,endStep:r.step,dx:0,dy:0,power:plan.power};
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
    stats.aiStats=b.aiStats||null; // 第十四輪：失誤/選錯目標/遲疑次數
    stats.stuck=!b.over;
    stats.alive=b.players.filter(p=>p.alive).length;
    return stats;
  }
};
