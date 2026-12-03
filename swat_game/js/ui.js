/* 載入畫面、設定面板、手機虛擬搖桿與按鍵 */
(function(){
const Q=s=>document.querySelector(s);
let padMode='auto',sawTouch=false;
function isTouchNow(){if(padMode==='on')return true;if(padMode==='off')return false;return sawTouch||('ontouchstart' in window)||navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches||/[?&]touch=1/.test(location.search)||innerWidth<=900||innerHeight>innerWidth}
function updTouch(){document.body.classList.toggle('touch',isTouchNow())}
addEventListener('resize',updTouch);addEventListener('orientationchange',updTouch);
addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!sawTouch){sawTouch=true;updTouch()}},true);
updTouch();
/* ---- 虛擬鍵 ---- */
const held={};
function kd(c){if(held[c])return;held[c]=1;window.dispatchEvent(new KeyboardEvent('keydown',{code:c,key:c,bubbles:true}))}
function ku(c){if(!held[c])return;held[c]=0;window.dispatchEvent(new KeyboardEvent('keyup',{code:c,key:c,bubbles:true}))}
function releaseAll(){for(const c in held)ku(c)}
window.addEventListener('blur',releaseAll);
/* ---- 搖桿 ---- */
const joy=Q('#joy'),knob=Q('#knob');let jp=null;
function joyMove(e){const r=joy.getBoundingClientRect(),R=r.width/2,cx=r.left+R,cy=r.top+R;let dx=e.clientX-cx,dy=e.clientY-cy;const d=Math.hypot(dx,dy),m=R*.62;if(d>m){dx*=m/d;dy*=m/d}
 knob.style.transform=`translate(${dx}px,${dy}px)`;const t=R*.22;
 (dx<-t?kd:ku)('ArrowLeft');(dx>t?kd:ku)('ArrowRight');(dy<-t*1.4?kd:ku)('ArrowUp');(dy>t*1.4?kd:ku)('ArrowDown')}
function joyEnd(){jp=null;knob.style.transform='';['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].forEach(ku)}
joy.addEventListener('pointerdown',e=>{e.preventDefault();if(jp!==null)return;jp=e.pointerId;try{joy.setPointerCapture(jp)}catch(x){}joyMove(e)});
joy.addEventListener('pointermove',e=>{if(e.pointerId===jp){e.preventDefault();joyMove(e)}});
['pointerup','pointercancel','lostpointercapture'].forEach(n=>joy.addEventListener(n,e=>{if(e.pointerId===jp)joyEnd()}));
/* ---- 按鍵 ---- */
document.querySelectorAll('.vb').forEach(b=>{const c=b.dataset.k;let id=null;
 const ex=b.id==='bOk'?['Space','KeyZ']:[];
 b.addEventListener('pointerdown',e=>{e.preventDefault();id=e.pointerId;try{b.setPointerCapture(id)}catch(x){}b.classList.add('on');kd(c);ex.forEach(kd)});
 const up=e=>{if(e.pointerId!==id)return;id=null;b.classList.remove('on');ku(c);ex.forEach(ku)};
 ['pointerup','pointercancel','lostpointercapture'].forEach(n=>b.addEventListener(n,up))});
/* 劇情／選單畫面：點畫面＝確認 */
Q('#cv').addEventListener('pointerdown',e=>{if(!document.body.classList.contains('touch'))return;if(typeof MODE==='undefined'||MODE!=='flow'||(typeof HS_DLG!=='undefined'&&HS_DLG))return;
 e.preventDefault();kd('Enter');kd('Space');kd('KeyZ');setTimeout(()=>{ku('Enter');ku('Space');ku('KeyZ')},80)});
document.addEventListener('contextmenu',e=>e.preventDefault());
/* ---- 設定 ---- */
const KEY='swat_html_settings_v1',god=Q('#godmode'),ul=Q('#unlockall'),ia=Q('#infammo'),vb=Q('#vBgm'),vs=Q('#vSfx');
const pm=Q('#padMode');pm.addEventListener('change',()=>{padMode=pm.value;updTouch();save()});
function save(){try{localStorage.setItem(KEY,JSON.stringify({god:god.checked,unl:ul.checked,inf:ia.checked,bgm:+vb.value,sfx:+vs.value,pad:padMode}))}catch(e){}}
function applyVol(){Q('#vBgmT').textContent=vb.value;Q('#vSfxT').textContent=vs.value;audSetVol('bgm',vb.value/100);audSetVol('sfx',vs.value/100)}
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s){god.checked=!!s.god;ul.checked=!!s.unl;ia.checked=!!s.inf;if(typeof s.bgm==='number')vb.value=s.bgm;if(typeof s.sfx==='number')vs.value=s.sfx;if(s.pad){padMode=s.pad;pm.value=s.pad;updTouch()}}}catch(e){}
applyVol();
god.addEventListener('change',save);ul.addEventListener('change',save);ia.addEventListener('change',save);
vb.addEventListener('input',()=>{applyVol();save()});
vs.addEventListener('input',()=>{applyVol();save()});vs.addEventListener('change',()=>playSnd('wpn_select'));
const panel=Q('#settings');
function openSet(){releaseAll();window.GAME_PAUSED=true;panel.hidden=false}
function closeSet(){panel.hidden=true;window.GAME_PAUSED=false;for(const k in keys)keys[k]=0}
Q('#gear').addEventListener('click',()=>panel.hidden?openSet():closeSet());
Q('#setClose').addEventListener('click',closeSet);
Q('#toMenu').addEventListener('click',()=>{if(!S||!confirm('回到主選單？目前關卡進度會遺失。'))return;closeSet();releaseAll();try{stopMus()}catch(e){}try{if(HS_DLG){HS_DLG.remove();HS_DLG=null}}catch(e){}boot()});
panel.addEventListener('pointerdown',e=>{if(e.target===panel)closeSet()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!(typeof HS_DLG!=='undefined'&&HS_DLG)){panel.hidden?openSet():closeSet()}});
/* ---- 載入 ---- */
function u8(v){if(Array.isArray(v))return v.map(u8);if(v&&typeof v==='object'){if(v.__u8!==undefined){const b=atob(v.__u8),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}const o={};for(const k in v)o[k]=u8(v[k]);return o}return v}
const btn=Q('#startBtn'),bar=Q('#lbar'),txt=Q('#ltxt');let cs=null;
try{cs=u8(GAMEDATA.cs)}catch(e){txt.textContent='資料載入失敗：'+e.message}
loadSprites((n,t)=>{bar.style.width=(n*100/t)+'%';txt.textContent='載入圖片 '+n+' / '+t}).then(()=>{txt.textContent='完成';btn.disabled=false;btn.textContent='開始遊戲'});
btn.addEventListener('click',()=>{if(!cs)return;audPreload();Q('#loader').hidden=true;
 try{S={cs,pal:palette(cs),lazy:{}};boot()}catch(e){Q('#loader').hidden=false;txt.textContent='啟動失敗：'+e.message}});
})();
