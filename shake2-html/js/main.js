'use strict';
/* 《雪克星球2 / Shake2》HTML 單機版（第二階段）
   原版規則以韓版 shake.exe 靜態反編譯證據為準（見 docs/stage2_rules_evidence.md）；
   單機 AI、自由分配隊伍/顏色、繁中翻譯為使用者指定追加，與原版分開揭露。 */
const cv=document.getElementById('game'),ctx=cv.getContext('2d');
const W=800,H=600,CELL_W=40,CELL_H=32,GRID=15;
/* 手機豎版戰鬥專用版面（使用者指定，比照其爆爆王豎版）：舞台等比放大滿寬、
   畫布內右側玩家直欄不畫，改舞台下方 DOM 人物橫排。桌機/橫版完全不套用。 */
function isPortraitBattle(){
 return document.body.classList.contains('touch')&&
  window.matchMedia('(orientation: portrait)').matches&&
  typeof G!=='undefined'&&G.screen==='battle';}
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v, rnd=(a,b)=>a+Math.random()*(b-a), irnd=(a,b)=>Math.floor(rnd(a,b+1));
const DIRS={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
const DIRLIST=['up','down','left','right'];

/* ---------- 角色 / 顏色 / 地圖（繁中名：韓中對照表） ---------- */
const CHARS=[ // 順序依 exe 角色表 0x4608a8
 ['rookie','新手'],['tofi','托菲'],['imp','伊姆普'],['bogle','波格'],
 ['doona','杜娜'],['doon','杜恩'],['domshell','杜姆殼'],['bobo','波波'],
 ['spider','史派德'],['rooster','魯斯特'],['slack','史拉克'],['shark','鯊克'],
 ['red','雷德'],['orange','橘子'],['milky','米奇'],['shaky','雪奇'],
 ['doomsy','杜姆西'],['doomy','杜米'],['doonae','韓服杜娜'],['rookiee','韓服新手']];
const COLORS=[ // 炸彈六色（bomb_red/pink/yellow/green/blue/beige.spr 證據）
 ['red','紅','#e33'],['pink','粉紅','#f7a'],['yellow','黃','#fd2'],
 ['green','綠','#3c4'],['blue','藍','#36f'],['beige','米','#dcb']];
const TEAMS=[['紅隊','#e33'],['藍隊','#36f'],['綠隊','#3c4'],['黃隊','#fd2']];
const MAP_ORDER=['mizar01','mizar02','space01','space02','snowearth01','snowearth02','desert02','desert01','practice'];
const MAP_ZH={mizar01:'01 米扎爾科貝普',mizar02:'02 美麗的米扎爾',space01:'03 太空科貝普',
 space02:'04 太空獵人',snowearth01:'05 白色地球科貝普',snowearth02:'06 地球戰爭的開始',
 desert02:'07 黃色線',desert01:'08 跳躍黃色',practice:'練習場'};
const BGM_LIST=["Doona's thema.mid","For best shaker.mid","I like rookie.mid","I love shake.mid",
 "Memories earth.mid","Orange's thema.mid","Over the top.mid","Red's thema.mid","Return friend.mid",
 "Shaky's thema.mid","Slack's thema.mid","The same mind.mid","Under the attack.mid","mission to mizar.mid"]
 .filter(f=>(window.SHAKE_BGM||{})[f]);
const ITEM_ZH=['炸彈增加','火力增加','速度增加','手（丟彈）','腳（踢彈）','跳躍','核子炸彈','威力炸彈',
 '直擊彈','定時炸彈','特殊炸彈','問號','炸彈開關','問號','瞬間移動','雙重炸彈','活動道具','鑽地','護盾',
 '雪克','X彈','地雷彈','南瓜彈','TNT彈','瞄準鏡','探測器','水炸彈','阿斯匹靈','便便炸彈','蘋果彈','熊貓彈',
 '透明衣','溜冰板','召喚膠囊','擲柶・도','擲柶・개','擲柶・걸','擲柶・윷','擲柶・모'];

/* ---------- 圖片載入 ---------- */
const IMG={};let imgTotal=0,imgDone=0;
function loadImg(key,path){imgTotal++;const im=new Image();
 im.onload=()=>{imgDone++;};im.onerror=()=>{imgDone++;console.warn('img fail',path);};
 im.src=path;IMG[key]=im;return im;}
const UI=['new_login','new_server','new_readyroom','new_load','new_channel','new_listwindow',
 'new_roombutton','new_button','new_button2','shake_help','load','new_game_e','new_round_e',
 'new_option','new_shopwindow','new_teambar','new_createwindow','images','mapimage','s_map'];
UI.forEach(n=>loadImg('ui_'+n,'image/image/'+n+'.webp'));
['desert','desert_b','mizar','snow','space'].forEach(n=>loadImg('bg_'+n,'image/map_data/'+n+'.webp'));
CHARS.forEach(([id])=>{loadImg('char_'+id,'image/spr_data/character/'+id+'.webp');
 loadImg('wchar_'+id,'image/spr_data/w_character/'+id+'_w.webp');});
COLORS.forEach(([id])=>loadImg('bomb_'+id,'image/spr_data/bomb/bomb_'+id+'.webp'));
loadImg('fire','image/spr_data/bomb/fire.webp');
for(let i=1;i<=7;i++)loadImg('brick_b'+i,'image/spr_data/brick/b'+i+'.webp');
loadImg('item','image/spr_data/item/item.webp');
loadImg('obj_a','image/spr_data/object/object_a.webp');
loadImg('obj_b','image/spr_data/object/object_b.webp');
loadImg('obj_c','image/spr_data/object/object_c.webp');
loadImg('hurry','image/spr_data/object/hurry.webp');
loadImg('count','image/spr_data/object/count.webp');
loadImg('clock','image/spr_data/object/clock.webp');
loadImg('egg','image/spr_data/object/egg.webp');
loadImg('banner','image/spr_data/banner1.webp');
loadImg('shadow','image/image/shadow.webp');

/* ---------- 音效 / BGM（WAV 原檔；MIDI 以 WebAudio 合成，音色為近似） ---------- */
let AC=null,master=null,bgmTimer=null,bgmState=null,soundOn=true,musicOn=true;
function audioInit(){if(AC)return;try{AC=new(window.AudioContext||window.webkitAudioContext)();
 master=AC.createGain();master.gain.value=.8;master.connect(AC.destination);}catch(e){}}
function sfx(name,vol){if(!soundOn)return;audioInit();if(!AC)return;
 const a=new Audio('sound/'+name+'.mp3');a.volume=vol==null?.7:vol;a.play().catch(()=>{});}
function bgmStop(){if(bgmTimer){clearInterval(bgmTimer);bgmTimer=null;}bgmState=null;}
function bgmPlay(file){bgmStop();if(!musicOn||!file)return;audioInit();if(!AC)return;
 const song=(window.SHAKE_BGM||{})[file];if(!song)return;
 bgmState={song,idx:0,start:AC.currentTime+.1,prog:{}};
 const wave=p=>p<8?'triangle':p<16?'square':p<24?'sawtooth':p<32?'triangle':
   p<40?'sine':p<48?'sawtooth':p<56?'square':'triangle';
 bgmTimer=setInterval(()=>{if(!bgmState)return;const st=bgmState,now=AC.currentTime;
  if(now-st.start>st.song.dur+.5){st.start=now+.1;st.idx=0;}
  while(st.idx<st.song.events.length){
   const e=st.song.events[st.idx],t=st.start+e[0];
   if(t>now+.35)break;st.idx++;
   if(e[1]===2){st.prog[e[2]]=e[3];continue;}
   if(e[1]!==1||t<now-.05)continue;
   const[ch,note,vel,dur]=[e[2],e[3],e[4],e[5]];
   if(ch===9){ // 打擊樂：噪聲
     const len=Math.max(1,AC.sampleRate*Math.min(dur,.15));
     const buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);
     for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
     const src=AC.createBufferSource();src.buffer=buf;
     const f=AC.createBiquadFilter();f.type=note<40?'lowpass':'highpass';f.frequency.value=note<40?300:5000;
     const g=AC.createGain();g.gain.value=vel/127*.25;
     src.connect(f);f.connect(g);g.connect(master);src.start(Math.max(t,now));
   }else{
     const o=AC.createOscillator();o.type=wave(st.prog[ch]||0);
     o.frequency.value=440*Math.pow(2,(note-69)/12);
     const g=AC.createGain(),v=vel/127*.12,t0=Math.max(t,now);
     g.gain.setValueAtTime(v,t0);g.gain.exponentialRampToValueAtTime(.001,t0+Math.max(dur,.08));
     o.connect(g);g.connect(master);o.start(t0);o.stop(t0+Math.max(dur,.08)+.05);
   }
  }},90);}

/* ---------- 全域狀態 ---------- */
const G={screen:'login',prevScreen:null,clicks:[],mouse:{x:0,y:0},time:0,
 playerName:'玩家',channel:1,mapIdx:0,bgmIdx:0,mode:'ffa', // ffa 個人戰 / team 團隊戰
 slots:[],battle:null,result:null,help:false,shop:false,pause:false,msg:'',msgT:0,
 stats:{matches:0,playerWins:0,aiDeaths:0,aiSuicides:0},roundWins:[0,0,0,0,0,0]};
function defaultSlots(){
 const chars=[15,14,12,13,11,10]; // shaky milky red orange shark slack
 G.slots=chars.map((c,i)=>({on:i<4,isPlayer:i===0,char:c,team:i%2,color:i%6,
   name:i===0?'玩家':'電腦'+i,ready:i!==0}));
}
defaultSlots();
function say(m){G.msg=m;G.msgT=3;}

/* ---------- 繪圖工具 ---------- */
function txt(s,x,y,size,color,align,bold){ctx.font=(bold?'700 ':'')+size+'px "Microsoft JhengHei","PingFang TC",sans-serif';
 ctx.textAlign=align||'left';ctx.textBaseline='middle';
 ctx.lineWidth=Math.max(3,size/6);ctx.strokeStyle=/^#[0-4]/.test(color||'')?'rgba(255,255,255,.65)':'rgba(0,0,20,.85)';
 ctx.strokeText(s,x,y);ctx.fillStyle=color||'#fff';ctx.fillText(s,x,y);}
function panel(x,y,w,h,fill){ctx.fillStyle=fill||'rgba(8,12,60,.88)';
 ctx.strokeStyle='#8fd0ff';ctx.lineWidth=2;
 ctx.beginPath();ctx.roundRect(x,y,w,h,10);ctx.fill();ctx.stroke();}
function button(x,y,w,h,label,fn,opts){opts=opts||{};
 ctx.fillStyle=opts.fill||'rgba(20,50,160,.92)';ctx.strokeStyle=opts.stroke||'#bfe6ff';ctx.lineWidth=2;
 ctx.beginPath();ctx.roundRect(x,y,w,h,8);ctx.fill();ctx.stroke();
 txt(label,x+w/2,y+h/2,opts.size||17,opts.color||'#fff','center',true);
 G.clicks.push({x,y,w,h,fn});}
function coverText(s,x,y,w,h,size,color){ctx.fillStyle='rgba(10,16,80,.94)';
 ctx.fillRect(x,y,w,h);txt(s,x+w/2,y+h/2,size||16,color||'#ffe97a','center',true);}
function patOf(key){const p=(window.SHAKE_PATTERNS||{})[key];return p?p.patterns:null;}
function drawPat(imgKey,patKey,patIdx,frameIdx,cx,cy,scale){
 const im=IMG[imgKey],pats=patOf(patKey);if(!im||!im.complete||!pats)return;
 const pat=pats[patIdx];if(!pat||!pat.frames.length)return;
 const f=pat.frames[frameIdx%pat.frames.length];
 const[,ox,oy,l,t,r,b]=f,sc=scale||1;
 ctx.drawImage(im,l,t,r-l,b-t,cx-ox*sc,cy-oy*sc,(r-l)*sc,(b-t)*sc);}
function animFrame(patKey,patIdx,t){const pats=patOf(patKey);if(!pats)return 0;
 const pat=pats[patIdx];if(!pat||!pat.frames.length)return 0;
 const fps=Math.max(1,pat.speed||5);return Math.floor(t*fps)%pat.frames.length;}
function charPortrait(charId,x,y,w,h){
 const id=CHARS[charId][0],im=IMG['wchar_'+id];
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
 ctx.fillStyle='#16206e';ctx.fillRect(x,y,w,h);
 if(im&&im.complete&&im.naturalWidth){
   // w_character 圖集：取第一個 pattern 第一幀
   const pats=patOf('spr_data/w_character/'+id+'_w.spr');
   if(pats&&pats[0]&&pats[0].frames.length){const f=pats[0].frames[0];
     ctx.drawImage(im,f[3],f[4],f[5]-f[3],f[6]-f[4],x,y,w,h);}
   else ctx.drawImage(im,0,0,Math.min(92,im.naturalWidth),Math.min(80,im.naturalHeight),x,y,w,h);
 }
 ctx.restore();}

/* ---------- 畫面：登入 / 伺服器 / 大廳 ---------- */
function drawLogin(){
 ctx.drawImage(IMG.ui_new_server,0,0,W,H);
 ctx.fillStyle='rgba(0,0,30,.55)';ctx.fillRect(0,0,W,H);ctx.fillRect(30,18,180,58);ctx.fillRect(535,535,235,55);
 txt('雪克星球2',400,120,54,'#ffe97a','center',true);
 txt('單機版（全部與 AI 對戰）',400,168,22,'#bfe6ff','center',true);
 const px=237,py=230;ctx.drawImage(IMG.ui_new_login,px,py);
 coverText('帳號',px+34,py+58,118,34,18);
 coverText('密碼',px+34,py+96,118,36,18);
 txt('（空白直接登入）',px+218,py+77,15,'#9fd8ff','center');
 txt('••••',px+218,py+117,16,'#9fd8ff','center');
 coverText('新帳號',px+118,py+152,92,28,16);
 txt('登入',px+52,py+166,15,'#fff','center',true);
 txt('離開',px+286,py+166,15,'#fff','center',true);
 G.clicks.push({x:px+20,y:py+140,w:64,h:52,fn:()=>{sfx('menu1');G.screen='server';}});
 G.clicks.push({x:px+110,y:py+145,w:110,h:42,fn:()=>{sfx('menu2');say('單機版免註冊，空白直接登入');}});
 G.clicks.push({x:px+254,y:py+140,w:64,h:52,fn:()=>{sfx('menu2');say('這是單機版，關閉分頁即可離開');}});
 button(330,470,140,42,'登入',()=>{sfx('menu1');G.screen='server';},{size:20});
 txt('方向鍵移動・空白鍵放炸彈・Z 道具・F1 說明',400,545,16,'#cfe8ff','center');
}
function drawServer(){
 ctx.drawImage(IMG.ui_new_server,0,0,W,H);
 coverText('選擇伺服器',42,28,150,42,20);
 const gates=[['第一之門・戰爭',400,175],['第二之門・星球',400,345],['第三之門・傷害',400,505]];
 gates.forEach(([label,x,y],i)=>{
   txt(label,x,y+92,20,'#ffe97a','center',true);
   G.clicks.push({x:x-85,y:y-85,w:170,h:170,fn:()=>{sfx('menu1');G.channel=i+1;G.screen='lobby';}});
 });
 coverText('自動',548,548,92,38,18);coverText('離開',668,548,92,38,18);
 G.clicks.push({x:548,y:548,w:92,h:38,fn:()=>{sfx('menu1');G.screen='lobby';}});
 G.clicks.push({x:668,y:548,w:92,h:38,fn:()=>{sfx('menu2');G.screen='login';}});
}
const LOBBY_ROOMS=[
 ['一起玩雪克星球！','個人戰',3,6],['新手練習房','個人戰',1,6],
 ['團隊對抗','自由團隊賽',4,6],['沙漠跳躍大賽','個人戰',2,6],
 ['太空獵人','自由團隊賽',5,6],['雪地大戰','個人戰',2,6]];
function drawLobby(){
 ctx.drawImage(IMG.ui_new_server,0,0,W,H);
 ctx.fillStyle='rgba(0,0,40,.45)';ctx.fillRect(0,0,W,H);
 coverText('遊戲大廳',42,28,150,42,20);
 txt('頻道 '+G.channel+'（單機：其餘玩家皆為 AI）',400,50,18,'#bfe6ff','center',true);
 panel(40,95,520,400);
 txt('房間列表',300,122,20,'#ffe97a','center',true);
 LOBBY_ROOMS.forEach((r,i)=>{const y=150+i*56;
   ctx.fillStyle=i%2?'rgba(40,60,160,.55)':'rgba(20,35,120,.55)';
   ctx.fillRect(58,y,484,48);
   txt((i+1)+'. '+r[0],72,y+24,18,'#fff','left',true);
   txt(r[1],380,y+24,15,'#9fd8ff','center');
   txt('等待中 ['+r[2]+'/'+r[3]+']',500,y+24,15,'#ffe97a','right');
   G.clicks.push({x:58,y,w:484,h:48,fn:()=>{sfx('menu1');G.screen='room';}});
 });
 panel(585,95,175,400);
 txt('頻道',672,122,20,'#ffe97a','center',true);
 for(let i=0;i<6;i++){const y=150+i*44;
   button(605,y,135,36,'頻道 '+(i+1),()=>{G.channel=i+1;sfx('menu3');},
     {fill:G.channel===i+1?'rgba(180,120,10,.95)':'rgba(20,50,160,.9)',size:16});}
 button(40,520,150,46,'建立房間',()=>{sfx('menu1');G.screen='room';});
 button(205,520,150,46,'快速開始',()=>{sfx('menu1');G.screen='room';startBattle();});
 button(370,520,120,46,'說明',()=>{sfx('menu3');G.help=true;});
 button(505,520,120,46,'選項',()=>{sfx('menu3');G.screen='option';});
 button(640,520,120,46,'離開',()=>{sfx('menu2');G.screen='server';});
}
function drawOption(){
 ctx.drawImage(IMG.ui_new_server,0,0,W,H);
 ctx.fillStyle='rgba(0,0,40,.55)';ctx.fillRect(0,0,W,H);
 panel(200,110,400,380);
 txt('選項',400,155,28,'#ffe97a','center',true);
 txt('音效',280,225,20,'#fff','left',true);
 button(430,202,120,44,soundOn?'開':'關',()=>{soundOn=!soundOn;sfx('menu3');});
 txt('音樂',280,295,20,'#fff','left',true);
 button(430,272,120,44,musicOn?'開':'關',()=>{musicOn=!musicOn;
   if(musicOn)bgmPlay(BGM_LIST[G.bgmIdx]);else bgmStop();});
 txt('操作：方向鍵移動、空白鍵炸彈',400,365,17,'#cfe8ff','center');
 txt('Z 回避道具、Ctrl 特殊道具、D 姿勢',400,398,17,'#cfe8ff','center');
 button(320,435,160,44,'確定',()=>{sfx('menu1');G.screen='lobby';});
}

/* ---------- 畫面：準備室 ---------- */
function slotRect(i){return{x:64+(i%2)*238,y:108+Math.floor(i/2)*88,w:228,h:80};}
function drawRoom(){
 ctx.drawImage(IMG.ui_new_readyroom,0,0,W,H);
 coverText('遊戲房間',42,28,150,42,20);
 txt('單機房間：玩家＋AI（可自由改隊伍與顏色）',345,50,17,'#fff','center',true);
 G.slots.forEach((s,i)=>{const r=slotRect(i);
   ctx.fillStyle='rgba(235,240,255,.92)';ctx.fillRect(r.x,r.y,r.w,r.h);
   ctx.strokeStyle=COLORS[s.color][2];ctx.lineWidth=4;ctx.strokeRect(r.x+2,r.y+2,r.w-4,r.h-4);
   if(!s.on){txt('開放（點此加入 AI）',r.x+r.w/2,r.y+40,17,'#335','center',true);
     G.clicks.push({x:r.x,y:r.y,w:r.w,h:r.h,fn:()=>{s.on=true;sfx('menu1');}});return;}
   charPortrait(s.char,r.x+6,r.y+6,62,68);
   txt((s.isPlayer?'玩家':'電腦'+i)+'・'+CHARS[s.char][1],r.x+76,r.y+18,16,'#123','left',true);
   txt(G.mode==='team'?TEAMS[s.team][0]:'個人戰',r.x+76,r.y+42,14,
       G.mode==='team'?TEAMS[s.team][1]:'#456','left',true);
   txt('顏色：'+COLORS[s.color][1],r.x+150,r.y+42,14,'#456','left');
   txt(s.isPlayer?'房主':'準備完成',r.x+76,r.y+64,13,'#282','left');
   // 小按鈕：角色/隊伍/顏色/開關
   const btns=[['角色',()=>{s.char=(s.char+1)%CHARS.length;sfx('menu3');}],
     ['隊伍',()=>{s.team=(s.team+1)%TEAMS.length;sfx('menu3');}],
     ['顏色',()=>{s.color=(s.color+1)%COLORS.length;sfx('menu3');}]];
   if(!s.isPlayer)btns.push(['移除',()=>{s.on=false;sfx('menu2');}]);
   btns.forEach(([label,fn],bi)=>{
     const bx=r.x+140+ (bi%2)*44, by=r.y+50+Math.floor(bi/2)*0;
     if(bi<2){ctx.fillStyle='rgba(20,50,160,.9)';ctx.fillRect(bx,r.y+52,42,22);
       txt(label,bx+21,r.y+63,12,'#fff','center',true);
       G.clicks.push({x:bx,y:r.y+52,w:42,h:22,fn});}
     else if(bi===2){ctx.fillStyle='rgba(20,50,160,.9)';ctx.fillRect(r.x+184,r.y+28,42,22);
       txt(label,r.x+205,r.y+39,12,'#fff','center',true);
       G.clicks.push({x:r.x+184,y:r.y+28,w:42,h:22,fn});}
     else{ctx.fillStyle='rgba(160,40,40,.9)';ctx.fillRect(r.x+184,r.y+4,42,22);
       txt(label,r.x+205,r.y+15,12,'#fff','center',true);
       G.clicks.push({x:r.x+184,y:r.y+4,w:42,h:22,fn});}
   });
   G.clicks.push({x:r.x+6,y:r.y+6,w:62,h:68,fn:()=>{s.char=(s.char+1)%CHARS.length;sfx('menu3');}});
 });
 // 右側：地圖/音樂/模式/開始
 coverText('選擇地圖',600,140,150,26,16);
 const mapKey=MAP_ORDER[G.mapIdx],map=window.SHAKE_MAPS[mapKey+'.map'];
 const bgName=map.bg.replace('.bmp','');
 ctx.fillStyle='#0a1030';ctx.fillRect(602,170,146,104);
 if(IMG['bg_'+bgName])ctx.drawImage(IMG['bg_'+bgName],50,50,600,480,602,170,146,104);
 // 地圖磚塊縮略
 const sx=146/600,sy=104/480;
 ctx.fillStyle='rgba(60,40,20,.9)';
 map.cells_a.forEach(c=>ctx.fillRect(602+(c%15)*40*sx,170+Math.floor(c/15)*32*sy,40*sx,32*sy));
 ctx.fillStyle='rgba(200,140,60,.85)';
 map.bricks_b.forEach(([,c])=>ctx.fillRect(602+(c%15)*40*sx,170+Math.floor(c/15)*32*sy,40*sx,32*sy));
 ctx.fillStyle='rgba(10,16,80,.94)';ctx.fillRect(600,278,150,24);txt(MAP_ZH[mapKey],675,290,15,'#ffe97a','center',true);
 button(596,306,34,30,'◀',()=>{G.mapIdx=(G.mapIdx+MAP_ORDER.length-1)%MAP_ORDER.length;sfx('menu3');},{size:15});
 button(720,306,34,30,'▶',()=>{G.mapIdx=(G.mapIdx+1)%MAP_ORDER.length;sfx('menu3');},{size:15});
 coverText('選擇音樂',596,340,158,28,15);
 txt((BGM_LIST[G.bgmIdx]||'').replace('.mid',''),675,382,13,'#fff','center');
 button(596,394,34,28,'◀',()=>{G.bgmIdx=(G.bgmIdx+BGM_LIST.length-1)%BGM_LIST.length;
   bgmPlay(BGM_LIST[G.bgmIdx]);},{size:14});
 button(720,394,34,28,'▶',()=>{G.bgmIdx=(G.bgmIdx+1)%BGM_LIST.length;
   bgmPlay(BGM_LIST[G.bgmIdx]);},{size:14});
 coverText('遊戲模式',596,424,158,28,15);
 button(602,456,146,32,G.mode==='ffa'?'個人戰':'自由團隊賽',
   ()=>{G.mode=G.mode==='ffa'?'team':'ffa';sfx('menu3');},{size:16});
 button(602,496,146,40,'開始遊戲',()=>{sfx('gamestart');startBattle();},
   {fill:'rgba(190,40,40,.95)',size:19});
 button(602,542,70,34,'商店',()=>{sfx('menu3');G.shop=true;},{size:15});
 button(678,542,70,34,'離開',()=>{sfx('menu2');G.screen='lobby';},{size:15});
 // 下方聊天/提示區
 txt('點角色圖換角色；每個 AI 都可改隊伍與顏色。AI 人數：點「開放」加入、點「移除」減少。',
     285,520,14,'#cfe8ff','center');
 txt('操作：方向鍵移動、空白鍵放炸彈、Z 道具、Ctrl 特殊道具、D 姿勢、F1 說明',
     285,548,14,'#9fd8ff','center');
}
function drawShop(){
 ctx.fillStyle='rgba(0,0,30,.72)';ctx.fillRect(0,0,W,H);
 panel(130,70,540,460);
 txt('商店（道具說明）',400,108,26,'#ffe97a','center',true);
 const lines=['炸彈增加：同時可放的炸彈 +1','火力增加：爆炸範圍 +1 格',
  '速度增加：移動速度提升一級','手：按兩次空白鍵把炸彈丟過牆','腳：走進炸彈可踢動它',
  '跳躍：按 Z 跳起躲避火焰','瞬間移動：按 Z 隨機傳送到對手附近',
  '護盾：抵擋一次火焰','鑽地：按 Z 鑽入地下躲避','炸彈開關：按 Ctrl 遙控引爆',
  '核子/威力/直擊/定時等特殊炸彈：拾取後下一顆炸彈變更種類',
  '傳送區：相同顏色的傳送區彼此相連','跳躍磚：踩上往箭頭方向跳躍'];
 lines.forEach((s,i)=>txt(s,165,150+i*27,16,'#fff','left'));
 button(330,478,140,40,'關閉',()=>{G.shop=false;sfx('menu2');});
}
function drawHelp(){
 ctx.drawImage(IMG.ui_shake_help,0,0,W,H);
 ctx.fillStyle='rgba(4,6,40,.88)';ctx.fillRect(60,60,680,480);
 panel(60,60,680,480,'rgba(10,16,70,.96)');
 txt('說明（F1）',400,95,28,'#ffe97a','center',true);
 const lines=['方向鍵：移動角色','空白鍵：放炸彈（有「手」時連按兩次丟彈）',
  'Z：使用回避道具（跳躍/瞬移/護盾/鑽地）','Ctrl：使用特殊道具（炸彈開關等）',
  'D：姿勢動作','Enter：聊天列（單機版顯示系統訊息）','Esc：離開/取消（O＝Enter、X＝Esc）',
  '每局 2 分 30 秒；剩 1 分鐘時周圍會被磚塊填滿，碰到也會受傷。',
  '相同顏色的傳送區彼此相連；冰地板會打滑。',
  '個人戰：最後存活者勝利。自由團隊賽：消滅其他隊伍。'];
 lines.forEach((s,i)=>txt(s,105,140+i*36,18,'#fff','left'));
 button(330,492,140,38,'關閉',()=>{G.help=false;sfx('menu2');});
}

/* ---------- 戰鬥 ---------- */
const RULE={ // 證據：docs/stage2_rules_evidence.md（速度stat5≈90px/s、每級+20；引信2秒推導）
 timeLimit:150,hurryAt:60,fuse:2.0,fireTime:.533,baseSpeed:90,speedStep:20,
 baseBombs:1,baseFire:2,maxBombs:9,maxFire:9,maxSpeedLv:5,invuln:1.2};
function hiddenItem(){ // 掉率表證據：host rand()%300（0x445f73）
 const r=irnd(0,299);
 if(r<40)return[0,1,2][irnd(0,2)];
 if(r<70)return[3,5,14,9,17][irnd(0,4)];
 if(r<95)return[4,7,10,6,15,8,20,23,100][irnd(0,8)];
 if(r<100)return 11;
 if(r<106)return Math.random()<.5?12:19;
 if(r<116)return[34,35,36][irnd(0,2)];
 if(r<121)return[37,38][irnd(0,1)];
 return 100;}
function cellCenter(cx,cy,b){return{x:b.x0+cx*CELL_W+CELL_W/2,y:b.y0+cy*CELL_H+CELL_H/2};}
function startBattle(){
 const mapKey=MAP_ORDER[G.mapIdx],map=window.SHAKE_MAPS[mapKey+'.map'];
 const[,,x0,y0,x1,y1]=map.geometry;
 const b={mapKey,map,x0,y0,x1,y1,t:0,timeLeft:RULE.timeLimit,over:false,overT:0,
   grid:[],bricks:new Map(),objects:new Map(),bombs:[],fires:[],items:[],players:[],
   hurryRing:0,hurryT:0,countdown:2.2,shake:0};
 for(let i=0;i<GRID*GRID;i++)b.grid.push(0);
 map.cells_a.forEach(c=>b.grid[c]=1);
 map.bricks_b.forEach(([v,c])=>{b.grid[c]=2;
   b.bricks.set(c,{variant:v,hp:1,anim:0,hidden:hiddenItem()});});
 map.objects_c.forEach(o=>b.objects.set(o.cell,o));
 const spawns=[[0,0],[14,14],[14,0],[0,14],[7,0],[7,14],[0,7],[14,7]]; // 出生格表 0x460a44
 const active=G.slots.filter(s=>s.on);
 if(active.length<2){G.slots[1].on=true;active.push(G.slots[1]);}
 active.forEach((s,i)=>{
   let[scx,scy]=spawns[i%spawns.length];
   // 出生點避開固定磚/特殊物件，清除周圍可破壞磚（單機適配）
   if(b.grid[scy*GRID+scx]===1||b.objects.has(scy*GRID+scx)){scx=7;scy=7;}
   [[0,0],[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{
     const cx=scx+dx,cy=scy+dy;if(cx<0||cy<0||cx>=GRID||cy>=GRID)return;
     const c=cy*GRID+cx;if(b.grid[c]===2){b.grid[c]=0;b.bricks.delete(c);}});
   const p=cellCenter(scx,scy,b);
   b.players.push({slot:s,idx:i,x:p.x,y:p.y,dir:i%2?'left':'down',moving:false,animT:0,
     alive:true,deadT:0,bombs:RULE.baseBombs,fire:RULE.baseFire,speedLv:0,
     hand:false,foot:false,inventory:[],specialBomb:null,jumpT:0,burrowT:0,
     shield:false,invuln:2,kills:0,deaths:0,ai:{path:[],replan:0,think:rnd(0,.3),commit:0},warpCd:0,
     gestureT:0,lastBombCell:-1});
 });
 G.battle=b;G.screen='battle';G.pause=false;
 bgmPlay(BGM_LIST[G.bgmIdx]);sfx('startsig');updateRoster();
 say(MAP_ZH[mapKey]+'・'+(G.mode==='ffa'?'個人戰':'自由團隊賽'));
}
function cellOf(b,x,y){return{cx:clamp(Math.floor((x-b.x0)/CELL_W),0,GRID-1),
 cy:clamp(Math.floor((y-b.y0)/CELL_H),0,GRID-1)};}
function solidAt(b,cx,cy,forPlayer){
 if(cx<0||cy<0||cx>=GRID||cy>=GRID)return true;
 const c=cy*GRID+cx;
 if(b.grid[c]===1||b.grid[c]===2)return true;
 const bomb=b.bombs.find(bb=>bb.cx===cx&&bb.cy===cy);
 if(bomb){if(forPlayer&&bomb.pass&&bomb.pass.has(forPlayer))return false;return true;}
 return false;}
function canStand(b,x,y,p){
 const hw=10,hh=7;
 const corners=[[x-hw,y-hh],[x+hw,y-hh],[x-hw,y+hh],[x+hw,y+hh]];
 return corners.every(([px,py])=>{const{cx,cy}=cellOf(b,px,py);
   if(px<b.x0||px>=b.x1||py<b.y0||py>=b.y1)return false;
   return !solidAt(b,cx,cy,p);});}
function movePlayer(b,p,dir,dt){
 if(!dir){p.moving=false;return;}
 p.dir=dir;p.moving=true;
 const sp=RULE.baseSpeed+p.speedLv*RULE.speedStep;
 const[dx,dy]=DIRS[dir];
 // 轉角輔助：往垂直方向移動時，先對齊格中心
 const{cx,cy}=cellOf(b,p.x,p.y),cen=cellCenter(cx,cy,b);
 if(dx!==0&&Math.abs(p.y-cen.y)>1&&Math.abs(p.y-cen.y)<14){
   const ny=p.y+Math.sign(cen.y-p.y)*Math.min(Math.abs(cen.y-p.y),sp*dt);
   if(canStand(b,p.x,ny,p))p.y=ny;}
 if(dy!==0&&Math.abs(p.x-cen.x)>1&&Math.abs(p.x-cen.x)<16){
   const nx=p.x+Math.sign(cen.x-p.x)*Math.min(Math.abs(cen.x-p.x),sp*dt);
   if(canStand(b,nx,p.y,p))p.x=nx;}
 let nx=p.x+dx*sp*dt,ny=p.y+dy*sp*dt;
 if(canStand(b,nx,ny,p)){p.x=nx;p.y=ny;}
 else{
   // 踢炸彈
   const tx=cx+dx,ty=cy+dy,bomb=b.bombs.find(bb=>bb.cx===tx&&bb.cy===ty);
   if(bomb&&p.foot&&!bomb.slide){bomb.slide={dir,t:0};sfx('bomb3',.6);}
   // 沿牆滑動
   if(dx!==0&&canStand(b,nx,p.y+(p.y<cen.y?-1:1),p))p.x=nx;
   if(dy!==0&&canStand(b,p.x+(p.x<cen.x?-1:1),ny,p))p.y=ny;
 }
 // 離開炸彈格後炸彈變實心
 b.bombs.forEach(bb=>{if(bb.pass&&bb.pass.has(p)){
   const bcx=b.x0+bb.cx*CELL_W+CELL_W/2,bcy=b.y0+bb.cy*CELL_H+CELL_H/2;
   if(Math.abs(p.x-bcx)>CELL_W/2+14||Math.abs(p.y-bcy)>CELL_H/2+10)bb.pass.delete(p);}});
}
function placeBomb(b,p){
 if(!p.alive||p.jumpT>0||p.burrowT>0)return false;
 const{cx,cy}=cellOf(b,p.x,p.y);
 if(b.bombs.some(bb=>bb.cx===cx&&bb.cy===cy))return false;
 const mine=b.bombs.filter(bb=>bb.owner===p).length;
 if(mine>=p.bombs)return false;
 const type=p.specialBomb||'normal';p.specialBomb=null;
 const fuse=type==='timed'?5:RULE.fuse;
 const obj=b.objects.get(cy*GRID+cx);
 const power=obj&&obj.type===6?15:(type==='nuke'||type==='x')?2:type==='mine'?1:p.fire;
 const bomb={cx,cy,owner:p,fuse,power,
   type,pass:new Set([p]),slide:null,animT:0};
 b.bombs.push(bomb);p.lastBombCell=cy*GRID+cx;
 sfx('bomb1',.5);return true;}
function explode(b,bomb){
 const idx=b.bombs.indexOf(bomb);if(idx<0)return;b.bombs.splice(idx,1);
 sfx('bomb6',.8);b.shake=Math.min(6,b.shake+3);
 const cells=[[bomb.cx,bomb.cy]];
 if(bomb.type==='nuke'){for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
   const cx=bomb.cx+dx,cy=bomb.cy+dy;
   if(cx<0||cy<0||cx>=GRID||cy>=GRID||(!dx&&!dy))continue;
   const c=cy*GRID+cx;if(b.grid[c]===1)continue;cells.push([cx,cy]);
   if(b.grid[c]===2)destroyBrick(b,c,bomb.owner);}}
 if(bomb.type==='x'){for(const[dx,dy]of[[1,1],[1,-1],[-1,1],[-1,-1]])
   for(let i=1;i<=3;i++){const cx=bomb.cx+dx*i,cy=bomb.cy+dy*i;
     if(cx<0||cy<0||cx>=GRID||cy>=GRID)break;const c=cy*GRID+cx;
     if(b.grid[c]===1)break;cells.push([cx,cy]);
     if(b.grid[c]===2){destroyBrick(b,c,bomb.owner);break;}}}
 for(const dir of DIRLIST){const[dx,dy]=DIRS[dir];
   for(let i=1;i<=bomb.power;i++){const cx=bomb.cx+dx*i,cy=bomb.cy+dy*i;
     if(cx<0||cy<0||cx>=GRID||cy>=GRID)break;
     const c=cy*GRID+cx;
     if(b.grid[c]===1)break;
     cells.push([cx,cy]);
     if(b.grid[c]===2){destroyBrick(b,c,bomb.owner);break;}
     const other=b.bombs.find(bb=>bb.cx===cx&&bb.cy===cy);
     if(other)other.fuse=Math.min(other.fuse,.08);
   }}
 cells.forEach(([cx,cy])=>b.fires.push({cx,cy,t:RULE.fireTime,owner:bomb.owner,type:bomb.type}));
}
function destroyBrick(b,c,owner){
 b.grid[c]=0;const br=b.bricks.get(c);b.bricks.delete(c);
 if(br&&br.hidden!=null&&br.hidden!==100)
   b.items.push({cx:c%GRID,cy:Math.floor(c/GRID),type:br.hidden,t:0});
}
function pickup(b,p,it){
 sfx('item1',.8);
 const t=it.type;let msg='';
 if(t===0){p.bombs=Math.min(RULE.maxBombs,p.bombs+1);msg='炸彈增加';}
 else if(t===1){p.fire=Math.min(RULE.maxFire,p.fire+1);msg='火力增加';}
 else if(t===2){p.speedLv=Math.min(RULE.maxSpeedLv,p.speedLv+1);msg='速度增加';}
 else if(t===3){p.hand=true;msg='手（丟彈）';}
 else if(t===4){p.foot=true;msg='腳（踢彈）';}
 else if(t===5||t===14||t===17||t===18){p.inventory.push(t);msg=ITEM_ZH[t]+'（按 Z 使用）';}
 else if(t===12){msg='炸彈開關：全場引爆';b.bombs.forEach(bb=>bb.fuse=Math.min(bb.fuse,.05));}
 else if(t===11){msg='黃色問號';const bad=irnd(0,2);
   if(bad===0){p.speedLv=0;msg+='：速度變慢';}
   else if(bad===1){p.inventory=[];p.specialBomb=null;msg+='：道具消失';}
   else{p.invuln=3;msg+='：無敵';}}
 else if(t===13||t===19){p.shield=true;p.invuln=3;msg=ITEM_ZH[t]+'：護盾/無敵';}
 else if(t>=34){msg='新年擲柶道具（活動）';}
 else{const map={6:'nuke',7:'power',8:'direct',9:'timed',15:'double',20:'x',21:'mine',23:'tnt',26:'water',28:'poop',29:'apple',30:'panda'};
   p.specialBomb=map[t]||'power';msg=(ITEM_ZH[t]||'特殊炸彈')+'（下一顆炸彈）';}
 if(p.slot.isPlayer)say('取得道具：'+msg);
}
function useItem(b,p){
 const t=p.inventory.shift();if(t==null)return;
 if(t===5){p.jumpT=.65;sfx('jump1');}
 else if(t===14){ // 瞬間移動：隨機到對手附近（教學證據）
   const foes=b.players.filter(q=>q.alive&&q!==p);
   if(foes.length){const q=foes[irnd(0,foes.length-1)];
     for(let tries=0;tries<20;tries++){const cx=clamp(cellOf(b,q.x,q.y).cx+irnd(-2,2),0,14),
       cy=clamp(cellOf(b,q.x,q.y).cy+irnd(-2,2),0,14);
       if(!solidAt(b,cx,cy,p)){const c=cellCenter(cx,cy,b);p.x=c.x;p.y=c.y;break;}}}
   sfx('warp');}
 else if(t===17){p.burrowT=1.6;sfx('water',.6);}
 else if(t===18){p.shield=true;sfx('dingdong',.6);}
}
function useSpecial(b,p){
 const i=p.inventory.indexOf(12);
 if(i>=0){p.inventory.splice(i,1);
   b.bombs.filter(bb=>bb.owner===p).forEach(bb=>bb.fuse=Math.min(bb.fuse,.05));
   sfx('switch');return;}
 useItem(b,p);
}
function killPlayer(b,p,killer){
 if(!p.alive)return;
 if(p.shield){p.shield=false;p.invuln=RULE.invuln;sfx('dingdong');return;}
 p.alive=false;p.deadT=0;p.deaths++;sfx('die'+(p.idx+1),.8);
 const sameTeam=killer&&(G.mode==='team'?killer.slot.team===p.slot.team:killer===p);
 if(killer&&killer!==p&&!sameTeam)killer.kills++;
 if(!p.slot.isPlayer){G.stats.aiDeaths++;if(!killer||killer===p)G.stats.aiSuicides++;}
 if(p.slot.isPlayer)say('你被擊倒了！觀戰 AI 對戰中…');
 updateRoster();
}
function aliveTeams(b){
 const teams=new Map();
 b.players.filter(p=>p.alive).forEach(p=>{
   const key=G.mode==='team'?'t'+p.slot.team:'p'+p.idx;
   if(!teams.has(key))teams.set(key,[]);teams.get(key).push(p);});
 return teams;}
function finishBattle(b,reason){
 if(b.over)return;b.over=true;b.overT=0;
 const teams=aliveTeams(b);
 let winners=[];
 if(teams.size===1)winners=[...teams.values()][0];
 else if(teams.size>1){ // 時間到：存活人數多者勝，同數平手
   const arr=[...teams.values()].sort((a,c)=>c.length-a.length);
   if(arr[0].length>arr[1].length)winners=arr[0];}
 G.result={winners,reason,draw:winners.length===0,
   rows:b.players.map(p=>({p,win:winners.includes(p)}))};
 G.stats.matches++;
 winners.forEach(p=>{const si=G.slots.indexOf(p.slot);if(si>=0)G.roundWins[si]++;});
 if(winners.some(p=>p.slot.isPlayer))G.stats.playerWins++;
 sfx(winners.some(p=>p.slot.isPlayer)?'endsig':'end');bgmStop();
}
function updateBattle(dt){let remain=dt;while(remain>0){const step=Math.min(remain,1/30);updateBattleStep(step);remain-=step;}}
/* ----- AI（單機追加設計，非原版規則） ----- */
function dangerMap(b){
 const danger=new Set();
 b.bombs.forEach(bomb=>{danger.add(bomb.cy*GRID+bomb.cx);
   for(const dir of DIRLIST){const[dx,dy]=DIRS[dir];
     for(let i=1;i<=bomb.power;i++){const cx=bomb.cx+dx*i,cy=bomb.cy+dy*i;
       if(cx<0||cy<0||cx>=GRID||cy>=GRID)break;const c=cy*GRID+cx;
       if(b.grid[c]===1)break;danger.add(c);if(b.grid[c]===2)break;}}});
 b.fires.forEach(f=>danger.add(f.cy*GRID+f.cx));
 return danger;}
function bfs(b,sx,sy,goalFn,danger,avoidDanger){
 const key=(x,y)=>y*GRID+x,prev=new Map(),q=[[sx,sy]];prev.set(key(sx,sy),null);
 while(q.length){const[x,y]=q.shift();
   if(!(x===sx&&y===sy)&&goalFn(x,y)){
     const path=[];let cur=[x,y];
     while(cur&&!(cur[0]===sx&&cur[1]===sy)){path.unshift(cur);cur=prev.get(key(cur[0],cur[1]));}
     return path;}
   for(const dir of DIRLIST){const[dx,dy]=DIRS[dir],nx=x+dx,ny=y+dy;
     if(nx<0||ny<0||nx>=GRID||ny>=GRID||prev.has(key(nx,ny)))continue;
     if(solidAt(b,nx,ny,null))continue;
     if(avoidDanger&&danger.has(key(nx,ny)))continue;
     prev.set(key(nx,ny),[x,y]);q.push([nx,ny]);}}
 return null;}
function bfsFlee(b,sx,sy,danger){
 // 加權搜尋：進入危險格成本高，優先走安全路線（AI 追加設計）
 const key=(x,y)=>y*GRID+x,dist=new Map(),prev=new Map(),pq=[[0,sx,sy]];
 dist.set(key(sx,sy),0);
 while(pq.length){pq.sort((a,c)=>a[0]-c[0]);const[d,x,y]=pq.shift();
   if(d>dist.get(key(x,y)))continue;
   if(!(x===sx&&y===sy)&&!danger.has(key(x,y))){
     const path=[];let cur=[x,y];
     while(cur&&!(cur[0]===sx&&cur[1]===sy)){path.unshift(cur);cur=prev.get(key(cur[0],cur[1]));}
     return path;}
   for(const dir of DIRLIST){const[dx,dy]=DIRS[dir],nx=x+dx,ny=y+dy;
     if(nx<0||ny<0||nx>=GRID||ny>=GRID)continue;
     if(solidAt(b,nx,ny,null))continue;
     const nd=d+1+(danger.has(key(nx,ny))?8:0);
     if(nd<(dist.get(key(nx,ny))??1e9)){dist.set(key(nx,ny),nd);
       prev.set(key(nx,ny),[x,y]);pq.push([nd,nx,ny]);}}}
 return null;}
function dangerTimes(b){const m=new Map();
 const set=(cx,cy,t)=>{const c=cy*GRID+cx;if(!m.has(c)||t<m.get(c))m.set(c,t);};
 b.fires.forEach(f=>set(f.cx,f.cy,0));
 b.bombs.forEach(bomb=>{set(bomb.cx,bomb.cy,bomb.fuse);
   for(const dir of DIRLIST){const[dx,dy]=DIRS[dir];
     for(let i=1;i<=bomb.power;i++){const cx=bomb.cx+dx*i,cy=bomb.cy+dy*i;
       if(cx<0||cy<0||cx>=GRID||cy>=GRID)break;const c=cy*GRID+cx;
       if(b.grid[c]===1)break;set(cx,cy,bomb.fuse);if(b.grid[c]===2)break;}}});
 return m;}
function aiControl(b,p,dt){
 const ai=p.ai;ai.think-=dt;
 const{cx,cy}=cellOf(b,p.x,p.y),danger=dangerMap(b),myCell=cy*GRID+cx;
 const foes=b.players.filter(q=>q.alive&&q!==p&&
   (G.mode==='ffa'||q.slot.team!==p.slot.team));
 const inDanger=danger.has(myCell);
 if(ai.commit>0){ai.commit-=dt;if(!inDanger)ai.commit=0;}
 if(ai.think<=0&&ai.commit<=0){ai.think=.12;
   ai.path=null;
   if(inDanger){
     ai.path=bfsFlee(b,cx,cy,danger);
     if(p.inventory.length&&Math.random()<.8)useItem(b,p);
   }else{
     // 找道具
     const it=b.items[0];
     if(it)ai.path=bfs(b,cx,cy,(x,y)=>x===it.cx&&y===it.cy,danger,true);
     if(!ai.path||!ai.path.length){
       // 靠近磚塊或敵人
       ai.path=bfs(b,cx,cy,(x,y)=>{
         const nearBrick=DIRLIST.some(d=>{const nx=x+DIRS[d][0],ny=y+DIRS[d][1];
           return nx>=0&&ny>=0&&nx<GRID&&ny<GRID&&b.grid[ny*GRID+nx]===2;});
         const nearFoe=foes.some(q=>{const qc=cellOf(b,q.x,q.y);
           return Math.abs(qc.cx-x)+Math.abs(qc.cy-y)<=2;});
         return nearBrick||nearFoe;},danger,true);
     }
     // 放炸彈判定：旁邊有磚/敵人且有逃生路
     const nearBrick=DIRLIST.some(d=>{const nx=cx+DIRS[d][0],ny=cy+DIRS[d][1];
       return nx>=0&&ny>=0&&nx<GRID&&ny<GRID&&b.grid[ny*GRID+nx]===2;});
     const nearFoe=foes.some(q=>{const qc=cellOf(b,q.x,q.y);
       return (qc.cx===cx&&Math.abs(qc.cy-cy)<=p.fire)||(qc.cy===cy&&Math.abs(qc.cx-cx)<=p.fire);});
     const bombNear=b.bombs.some(bb=>Math.abs(bb.cx-cx)+Math.abs(bb.cy-cy)<=3);
     if((nearBrick||nearFoe)&&!bombNear&&Math.random()<.85){
       const before=b.bombs.length;
       if(placeBomb(b,p)){
         const d2=dangerMap(b);
         const escape=bfsFlee(b,cx,cy,d2);
         const dtMap=dangerTimes(b);
         const unsafe=escape&&escape.some(([ex,ey],i)=>{
           const t=dtMap.get(ey*GRID+ex);
           return t!=null&&t<(i+1)*0.45+0.25&&!(ex===cx&&ey===cy);});
         if(!escape||escape.length>3||unsafe){ // 逃不掉就撤銷（避免 AI 大量自殺）
           b.bombs.splice(before,1);
         }else{ai.path=escape;ai.commit=2.2;}
       }
     }
   }
 }
 if(ai.path&&ai.path.length){
   const[tx,ty]=ai.path[0],cen=cellCenter(tx,ty,b);
   const dx=cen.x-p.x,dy=cen.y-p.y;
   if(Math.abs(dx)<5&&Math.abs(dy)<5){ai.path.shift();}
   else{
     // 先對齊垂直座標再轉向，避免卡牆角
     let dir;
     if(Math.abs(dx)>Math.abs(dy))dir=Math.abs(dy)>6?(dy>0?'down':'up'):(dx>0?'right':'left');
     else dir=Math.abs(dx)>6?(dx>0?'right':'left'):(dy>0?'down':'up');
     movePlayer(b,p,dir,dt);return;}
 }
 p.moving=false;
}
function updateBattleStep(dt){
 const b=G.battle;if(!b)return;
 if(b.countdown>0){b.countdown-=dt;return;}
 if(b.over){b.overT+=dt;b.fires.forEach(f=>f.t-=dt);b.fires=b.fires.filter(f=>f.t>0);if(b.overT>2.2)G.screen='result';return;}
 b.t+=dt;b.timeLeft-=dt;b.shake=Math.max(0,b.shake-dt*14);
 if(b.timeLeft<=RULE.hurryAt&&b.timeLeft>0){
   if(!b.hurryStarted){b.hurryStarted=true;sfx('hurry1');say('快一點！磚塊開始包圍！');}
   b.hurryT-=dt;
   if(b.hurryT<=0&&b.hurryRing<7){b.hurryT=6;
     const r=b.hurryRing++;
     for(let i=r;i<GRID-r;i++){[[i,r],[i,GRID-1-r],[r,i],[GRID-1-r,i]].forEach(([cx,cy])=>{
       const c=cy*GRID+cx;
       if(b.grid[c]!==1){b.grid[c]=2;b.bricks.set(c,{variant:0,hp:1,anim:0});}
       b.players.forEach(p=>{if(p.alive){const pc=cellOf(b,p.x,p.y);
         if(pc.cx===cx&&pc.cy===cy)killPlayer(b,p,null);}});
     });}
   }
 }
 if(b.timeLeft<=0){finishBattle(b,'時間到');return;}
 // 炸彈
 [...b.bombs].forEach(bomb=>{bomb.animT+=dt;bomb.fuse-=dt;
   if(bomb.slide){bomb.slide.t+=dt*7;
     if(bomb.slide.t>=1){bomb.slide.t=0;const[dx,dy]=DIRS[bomb.slide.dir];
       const nx=bomb.cx+dx,ny=bomb.cy+dy;
       if(!solidAt(b,nx,ny,null)&&!b.players.some(p=>p.alive&&
          cellOf(b,p.x,p.y).cx===nx&&cellOf(b,p.x,p.y).cy===ny)){bomb.cx=nx;bomb.cy=ny;}
       else bomb.slide=null;}}
   if(bomb.fuse<=0)explode(b,bomb);});
 b.fires.forEach(f=>f.t-=dt);b.fires=b.fires.filter(f=>f.t>0);
 b.items.forEach(it=>it.t+=dt);
 // 玩家
 const human=b.players.find(p=>p.slot.isPlayer);
 b.players.forEach(p=>{
   p.animT+=dt;p.invuln=Math.max(0,p.invuln-dt);p.warpCd=Math.max(0,p.warpCd-dt);
   if(p.jumpT>0)p.jumpT-=dt;if(p.burrowT>0)p.burrowT-=dt;if(p.gestureT>0)p.gestureT-=dt;
   if(!p.alive){p.deadT+=dt;return;}
   if(p.slot.isPlayer){
     const dir=keys.dir;movePlayer(b,p,dir,dt);
   }else aiControl(b,p,dt);
   const{cx,cy}=cellOf(b,p.x,p.y),c=cy*GRID+cx;
   // 道具拾取
   const ii=b.items.findIndex(it=>it.cx===cx&&it.cy===cy);
   if(ii>=0){pickup(b,p,b.items[ii]);b.items.splice(ii,1);}
   // 特殊物件
   const obj=b.objects.get(c);
   if(obj&&p.warpCd<=0&&p.jumpT<=0){
     if(obj.type<=2){ // 傳送門：同色相連（教學證據）
       const others=[...b.objects.entries()].filter(([cc,o])=>o.type===obj.type&&cc!==c);
       if(others.length){const[cc]=others[irnd(0,others.length-1)];
         const cen=cellCenter(cc%GRID,Math.floor(cc/GRID),b);
         p.x=cen.x;p.y=cen.y;p.warpCd=1.2;sfx('warpzone',.7);}}
     else if(obj.type>=7&&obj.type<=10){ // 跳躍磚方向
       const dirs=['up','down','left','right'],dir=dirs[obj.type-7];
       const[dx,dy]=DIRS[dir];let tx=cx+dx*2,ty=cy+dy*2;
       tx=clamp(tx,0,14);ty=clamp(ty,0,14);
       if(!solidAt(b,tx,ty,p)){p.jumpT=.5;const cen=cellCenter(tx,ty,b);
         p.x=cen.x;p.y=cen.y;p.warpCd=1;sfx('jump2',.7);}}
     else if(obj.type===13){p.jumpT=.65;p.warpCd=1;sfx('jump1',.7);}
     else if(obj.type===6){p.fire=Math.min(RULE.maxFire,p.fire+1);p.warpCd=3;
       if(p.slot.isPlayer)say('火力磚：火力 +1');sfx('item1',.6);}
     else if(obj.type===14){p.warpCd=4;
       if(Math.random()<.6)b.items.push({cx,cy,type:[0,1,2][irnd(0,2)],t:0});}
   }
   // 火焰傷害
   if(p.jumpT<=0&&p.burrowT<=0&&p.invuln<=0){
     const f=b.fires.find(f=>f.cx===cx&&f.cy===cy);
     if(f)killPlayer(b,p,f.owner);
   }
 });
 const teams=aliveTeams(b);
 if(teams.size<=1)finishBattle(b,'存活判定');
}
function drawBattle(){
 const b=G.battle;if(!b)return;
 const pb=isPortraitBattle();
 ctx.save();
 if(b.shake>0)ctx.translate(rnd(-b.shake,b.shake),rnd(-b.shake,b.shake));
 if(pb){const s=W/660;ctx.scale(s,s);ctx.translate(-20,0);} // 等比放大戰場區 x20–680
 const bgName=b.map.bg.replace('.bmp','');
 ctx.drawImage(IMG['bg_'+bgName],0,0,W,H);
 const brickFiles=b.map.bricks.map(s=>s.replace('.spr',''));
 /* 深度排序（使用者定義：越底下的物品圖層越前面）：
    全部實體依底邊 Y 由上往下畫，Y 越大（越底下）越晚畫、蓋住上方的人物與物品。
    底邊基準：磚/物件/道具/炸彈＝格子底邊（y0+(cy+1)*32，格 40×32）；
    人物＝腳底 anchor（p.y+16）；火焰＝格子底邊+1（蓋同格人物、不蓋南側磚）。
    同底邊時地面物<炸彈<人物<火焰。影子屬地面層，先畫。 */
 const drawables=[];
 const pushDraw=(depth,order,fn)=>drawables.push({depth,order,fn});
 // 影子（地面層）
 b.players.forEach(p=>{if(p.alive||p.deadT<=1.6){
   if(IMG.shadow.complete)ctx.drawImage(IMG.shadow,p.x-14,p.y+8,29,14);}});
 // 特殊物件（地面）
 b.objects.forEach((o,c)=>{const cx=c%GRID,cy=Math.floor(c/GRID);
   const cen=cellCenter(cx,cy,b),bottom=b.y0+(cy+1)*CELL_H;
   pushDraw(bottom,0,()=>drawPat('obj_b','spr_data/object/object_b.spr',o.type,
     animFrame('spr_data/object/object_b.spr',o.type,G.time),cen.x,bottom));});
 // 道具
 b.items.forEach(it=>{const cen=cellCenter(it.cx,it.cy,b);
   const bottom=b.y0+(it.cy+1)*CELL_H;
   pushDraw(bottom,0,()=>drawPat('item','spr_data/item/item.spr',it.type,
     animFrame('spr_data/item/item.spr',it.type,G.time),cen.x,bottom));});
 // 磚塊（固定磚/可破壞磚）：南側磚底邊較大，畫在北側人物之後、蓋住其下半身
 for(let cy=0;cy<GRID;cy++)for(let cx=0;cx<GRID;cx++){
   const c=cy*GRID+cx,g=b.grid[c];if(!g)continue;
   const bottom=b.y0+(cy+1)*CELL_H;
   pushDraw(bottom,1,()=>{
     const file=brickFiles[Math.min(brickFiles.length-1,g===1?0:1)]||'b1';
     const x=b.x0+cx*CELL_W,y=b.y0+cy*CELL_H;
     if(g===1){ // 固定磚 pattern0
       const pats=patOf('spr_data/brick/'+file+'.spr');
       if(pats&&pats[0].frames.length){const f=pats[0].frames[0];
         ctx.drawImage(IMG['brick_'+file],f[3],f[4],f[5]-f[3],f[6]-f[4],x,y,CELL_W,CELL_H);}
     }else{
       const br=b.bricks.get(c),variant=br?br.variant:0;
       const file2=brickFiles[Math.min(brickFiles.length-1,variant)]||file;
       const pats=patOf('spr_data/brick/'+file2+'.spr');
       if(pats&&pats[1]&&pats[1].frames.length){const f=pats[1].frames[0];
         ctx.drawImage(IMG['brick_'+file2],f[3],f[4],f[5]-f[3],f[6]-f[4],x,y,CELL_W,CELL_H);}
     }});
 }
 // 炸彈（滑動中以目前位置底邊計）
 b.bombs.forEach(bomb=>{if(bomb.type==='mine'&&bomb.animT>1)return;
   let x=b.x0+bomb.cx*CELL_W+CELL_W/2,y=b.y0+(bomb.cy+1)*CELL_H;
   if(bomb.slide){const[dx,dy]=DIRS[bomb.slide.dir];
     x+=dx*CELL_W*bomb.slide.t;y+=dy*CELL_H*bomb.slide.t;}
   const color=COLORS[bomb.owner.slot.color][0];
   const patIdx={nuke:4,timed:2,x:6,mine:8,tnt:10,water:12,poop:14,apple:16,panda:18}[bomb.type]||0;
   pushDraw(y,2,()=>drawPat('bomb_'+color,'spr_data/bomb/bomb_'+color+'.spr',patIdx,
     animFrame('spr_data/bomb/bomb_'+color+'.spr',patIdx,G.time*1.6),x,y));
 });
 // 火焰
 b.fires.forEach(f=>{const x=b.x0+f.cx*CELL_W+CELL_W/2,y=b.y0+(f.cy+1)*CELL_H;
   pushDraw(y+1,4,()=>{
     const pats=patOf('spr_data/bomb/fire.spr');
     const pat=pats[0],fr=pat.frames[clamp(Math.floor((1-f.t/RULE.fireTime)*pat.frames.length),0,pat.frames.length-1)];
     ctx.drawImage(IMG.fire,fr[3],fr[4],fr[5]-fr[3],fr[6]-fr[4],
       x-fr[1]*1.6,y-fr[2]*1.15,(fr[5]-fr[3])*1.6,(fr[6]-fr[4])*1.15);});});
 // 角色：底邊＝腳底 anchor，南側人物蓋北側磚/物，北側人物被南側磚/物蓋住下半身
 b.players.forEach(p=>{
   if(!p.alive&&p.deadT>1.6)return;
   pushDraw(p.y+16,3,()=>{
     const id=CHARS[p.slot.char][0];
     let patIdx;
     if(!p.alive)patIdx=20;
     else if(p.burrowT>0)patIdx=21;
     else if(p.gestureT>0)patIdx=23;
     else{
       // pattern 順序：0前走 1左走 2上走 3右走
       const walkMap={down:0,left:1,up:2,right:3};
       if(p.jumpT>0)patIdx=8+walkMap[p.dir];
       else if(p.moving)patIdx=walkMap[p.dir];
       else patIdx=4+walkMap[p.dir];
     }
     const jumpLift=p.jumpT>0?Math.sin((0.65-p.jumpT)/0.65*Math.PI)*26:0;
     if(p.invuln>0&&Math.floor(G.time*12)%2===0)ctx.globalAlpha=.45;
     drawPat('char_'+id,'spr_data/character/'+id+'.spr',patIdx,
       animFrame('spr_data/character/'+id+'.spr',patIdx,p.animT),p.x,p.y+16-jumpLift);
     ctx.globalAlpha=1;
     if(p.shield){ctx.strokeStyle='rgba(120,220,255,.9)';ctx.lineWidth=3;
       ctx.beginPath();ctx.arc(p.x,p.y-12,26,0,Math.PI*2);ctx.stroke();}
     // 名字+隊伍色
     const label=(p.slot.isPlayer?'玩家':'電腦'+p.idx);
     ctx.fillStyle=G.mode==='team'?TEAMS[p.slot.team][1]:COLORS[p.slot.color][2];
     ctx.fillRect(p.x-16,p.y-58,32,5);
     txt(label,p.x,p.y-66,12,'#fff','center',true);
   });
 });
 drawables.sort((a,c)=>a.depth-c.depth||a.order-c.order).forEach(d=>d.fn());
 ctx.restore();
 // HUD：計時（上方小框）、右側玩家欄（豎版改 DOM 橫排，不畫直欄）、底部訊息
 const mm=Math.floor(Math.max(0,b.timeLeft)/60),ss=Math.floor(Math.max(0,b.timeLeft)%60);
 txt(mm+':'+String(ss).padStart(2,'0'),pb?400:350,pb?30:32,22,b.timeLeft<=60?'#ff5544':'#ffe97a','center',true);
 if(!pb)b.players.forEach((p,i)=>{const y=72+i*76;
   ctx.fillStyle='rgba(10,14,50,.72)';ctx.fillRect(664,y,126,68);
   ctx.strokeStyle=COLORS[p.slot.color][2];ctx.lineWidth=3;ctx.strokeRect(664,y,126,68);
   charPortrait(p.slot.char,668,y+6,44,56);
   txt(p.slot.isPlayer?'玩家':'電腦'+p.idx,718,y+16,14,'#fff','left',true);
   txt(G.mode==='team'?TEAMS[p.slot.team][0]:COLORS[p.slot.color][1]+'色',718,y+36,12,
     G.mode==='team'?TEAMS[p.slot.team][1]:'#cfe8ff','left');
   txt(p.alive?'戰鬥中':'擊倒',718,y+54,12,p.alive?'#8f8':'#f66','left',true);
 });
 const human=b.players.find(p=>p.slot.isPlayer);
 if(human)txt('炸彈 '+human.bombs+'・火力 '+human.fire+'・速度 '+(human.speedLv+1)+
   (human.inventory.length?'・道具：'+human.inventory.map(t=>ITEM_ZH[t]).join('、'):''),
   pb?400:350,pb?682:578,15,'#fff','center',true);
 if(b.countdown>0){ctx.fillStyle='rgba(0,0,30,.55)';ctx.fillRect(0,0,W,cv.height);
   if(!pb){ctx.fillRect(30,18,180,58);ctx.fillRect(535,535,235,55);}
   txt('第 1 回合',400,pb?320:250,44,'#ffe97a','center',true);
   txt(Math.ceil(b.countdown),400,pb?405:330,64,'#fff','center',true);}
 if(b.over){txt(G.result&&G.result.draw?'平手！':'勝利！',400,pb?350:280,58,'#ffe97a','center',true);}
 if(G.pause){const cy=cv.height/2;ctx.fillStyle='rgba(0,0,30,.6)';ctx.fillRect(0,0,W,cv.height);
   panel(260,cy-110,280,220);txt('暫停',400,cy-65,32,'#ffe97a','center',true);
   button(320,cy-30,160,42,'繼續遊戲',()=>{G.pause=false;});
   button(320,cy+25,160,42,'回準備室',()=>{G.pause=false;G.screen='room';bgmStop();});}
}
function drawResult(){
 ctx.drawImage(IMG.ui_new_load,0,0,W,H);
 coverText('第 1 回合',42,28,150,42,20);
 ctx.fillStyle='rgba(10,16,80,.96)';ctx.fillRect(168,96,464,30);
 txt('角色',225,112,16,'#ffe97a','center',true);
 txt('帳號・隊伍',400,112,16,'#ffe97a','center',true);
 txt('狀態',545,112,16,'#ffe97a','center',true);
 const r=G.result;if(!r)return;
 r.rows.forEach(({p,win},i)=>{const y=150+i*68;
   charPortrait(p.slot.char,180,y-26,52,52);
   txt(CHARS[p.slot.char][1],245,y,17,'#123','left',true);
   txt((p.slot.isPlayer?'玩家':'電腦'+p.idx)+'・'+
     (G.mode==='team'?TEAMS[p.slot.team][0]:COLORS[p.slot.color][1]+'色'),360,y,16,'#123','left');
   txt(win?'勝利！':(p.alive?'存活':'擊倒'),545,y,18,win?'#c00':'#345','center',true);
   txt('擊倒 '+p.kills+'・勝場 '+G.roundWins[G.slots.indexOf(p.slot)],612,y,13,'#345','left');
 });
 const champ=r.winners.find(p=>G.roundWins[G.slots.indexOf(p.slot)]>=3);
 txt(r.draw?'平手！':champ?(champ.slot.isPlayer?'最終勝利！（先贏 3 回合）':'AI 最終勝利（先贏 3 回合）')
   :(r.winners.some(p=>p.slot.isPlayer)?'你勝利了！':'AI 獲勝'),
   400,575,24,'#ffe97a','center',true);
 button(90,545,150,42,'再來一局',()=>{sfx('gamestart');startBattle();});
 button(560,545,150,42,'回準備室',()=>{sfx('menu1');G.screen='room';});
}

/* ---------- 輸入 ---------- */
const keys={dir:null,held:new Set()};
const KEYDIR={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'};
let lastSpaceT=0;
window.addEventListener('keydown',e=>{
 audioInit();
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
 if(e.code==='F1'){e.preventDefault();G.help=!G.help;return;}
 if(G.help&&e.code==='Escape'){G.help=false;return;}
 if(KEYDIR[e.code]){keys.held.add(KEYDIR[e.code]);keys.dir=KEYDIR[e.code];}
 if(G.screen==='login'&&(e.code==='Enter'||e.code==='NumpadEnter')){G.screen='server';sfx('menu1');return;}
 if(G.screen==='server'&&e.code==='Enter'){G.screen='lobby';return;}
 if(G.screen==='room'&&e.code==='Enter'){startBattle();return;}
 if(G.screen==='result'&&e.code==='Enter'){G.screen='room';return;}
 if(e.code==='Escape'){
   if(G.shop){G.shop=false;return;}
   if(G.screen==='battle'){G.pause=!G.pause;return;}
   if(G.screen==='room')G.screen='lobby';
   else if(G.screen==='lobby')G.screen='server';
   else if(G.screen==='option')G.screen='lobby';
   return;}
 if(G.screen!=='battle'||G.pause)return;
 const b=G.battle,human=b&&b.players.find(p=>p.slot.isPlayer);
 if(!human||!human.alive)return;
 if(e.code==='Space'&&!e.repeat){
   const now=performance.now();
   if(human.hand&&now-lastSpaceT<350){
     // 丟彈：把腳下/前方炸彈丟過牆（教學：SPACE 連按兩次）
     const{cx,cy}=cellOf(b,human.x,human.y);
     const bomb=b.bombs.find(bb=>bb.owner===human&&
       Math.abs(bb.cx-cx)+Math.abs(bb.cy-cy)<=1);
     if(bomb){const[dx,dy]=DIRS[human.dir];
       for(let i=2;i<=4;i++){const nx=bomb.cx+dx*i,ny=bomb.cy+dy*i;
         if(nx>=0&&ny>=0&&nx<GRID&&ny<GRID&&!solidAt(b,nx,ny,null)){
           bomb.cx=nx;bomb.cy=ny;bomb.pass=new Set();sfx('bomb2',.6);break;}}}
   }else placeBomb(b,human);
   lastSpaceT=now;
 }
 if(e.code==='KeyZ'&&!e.repeat)useItem(b,human);
 if((e.code==='ControlLeft'||e.code==='ControlRight')&&!e.repeat)useSpecial(b,human);
 if(e.code==='KeyD'&&!e.repeat)human.gestureT=1;
});
window.addEventListener('keyup',e=>{
 if(KEYDIR[e.code]){keys.held.delete(KEYDIR[e.code]);
   keys.dir=keys.held.size?[...keys.held].pop():null;}});
function canvasPos(e){const r=cv.getBoundingClientRect();
 const cx=(e.touches?e.touches[0].clientX:e.clientX),cy=(e.touches?e.touches[0].clientY:e.clientY);
 return{x:(cx-r.left)/r.width*W,y:(cy-r.top)/r.height*cv.height};}
cv.addEventListener('pointerdown',e=>{audioInit();const p=canvasPos(e);
 for(let i=G.clicks.length-1;i>=0;i--){const c=G.clicks[i];
   if(p.x>=c.x&&p.x<=c.x+c.w&&p.y>=c.y&&p.y<=c.y+c.h){c.fn();break;}}});
/* 觸控：搖桿（死區小、滑動換向靈敏）+ 動作鈕 */
if('ontouchstart'in window||navigator.maxTouchPoints>0)document.body.classList.add('touch');
let stickId=null,stickCenter=null;
const stick=$('stick'),knob=$('stickKnob');
function stickMove(e){const r=stick.getBoundingClientRect();
 const cx=r.left+r.width/2,cy=r.top+r.height/2;
 let dx=e.clientX-cx,dy=e.clientY-cy;
 const dist=Math.hypot(dx,dy),max=r.width/2-14;
 if(dist>max){dx*=max/dist;dy*=max/dist;}
 knob.style.left=(r.width/2-knob.offsetWidth/2+dx)+'px';
 knob.style.top=(r.height/2-knob.offsetHeight/2+dy)+'px';
 if(dist<8){keys.dir=null;return;}
 // 方向遲滯：斜滑時不抖動換軸，滑過對角線明顯才換向（十字路口轉彎靠 movePlayer 轉角輔助對齊）
 const horiz=Math.abs(dx)>Math.abs(dy);
 if(keys.dir==='left'||keys.dir==='right'){
   keys.dir=(!horiz&&Math.abs(dy)>Math.abs(dx)*1.25)?(dy>0?'down':'up'):(dx>0?'right':'left');
 }else if(keys.dir==='up'||keys.dir==='down'){
   keys.dir=(horiz&&Math.abs(dx)>Math.abs(dy)*1.25)?(dx>0?'right':'left'):(dy>0?'down':'up');
 }else keys.dir=horiz?(dx>0?'right':'left'):(dy>0?'down':'up');}
stick.addEventListener('pointerdown',e=>{e.preventDefault();audioInit();
 stickId=e.pointerId;stick.setPointerCapture(e.pointerId);stickMove(e);});
stick.addEventListener('pointermove',e=>{if(e.pointerId===stickId)stickMove(e);});
const stickEnd=e=>{if(e.pointerId!==stickId)return;stickId=null;keys.dir=null;
 knob.style.left='';knob.style.top='';};
stick.addEventListener('pointerup',stickEnd);stick.addEventListener('pointercancel',stickEnd);
function bindBtn(id,fn){const el=$(id);
 el.addEventListener('pointerdown',e=>{e.preventDefault();audioInit();fn();});}
bindBtn('btnBomb',()=>{if(G.screen==='battle'&&!G.pause){const h=G.battle.players.find(p=>p.slot.isPlayer);
 if(h)placeBomb(G.battle,h);}else if(G.screen==='login')G.screen='server';
 else if(G.screen==='server')G.screen='lobby';else if(G.screen==='lobby')G.screen='room';
 else if(G.screen==='room')startBattle();else if(G.screen==='result')G.screen='room';});
bindBtn('btnJump',()=>{if(G.screen==='battle'){const h=G.battle.players.find(p=>p.slot.isPlayer);
 if(h){if(h.inventory.includes(5)){h.inventory.splice(h.inventory.indexOf(5),1);h.jumpT=.65;sfx('jump1');}
 else useItem(G.battle,h);}}});
bindBtn('btnItem',()=>{if(G.screen==='battle'){const h=G.battle.players.find(p=>p.slot.isPlayer);
 if(h)useSpecial(G.battle,h);}});
bindBtn('btnPause',()=>{if(G.screen==='battle')G.pause=!G.pause;});
document.addEventListener('contextmenu',e=>{if(document.body.classList.contains('touch'))e.preventDefault();});
document.addEventListener('touchmove',e=>{if(document.body.classList.contains('touch'))e.preventDefault();},{passive:false});
function updateRoster(){
 const el=$('roster');el.innerHTML='';
 if(!G.battle||G.screen!=='battle')return;
 G.battle.players.forEach(p=>{
   const wrap=document.createElement('div');
   wrap.className='rosterItem'+(p.alive?'':' dead');
   const d=document.createElement('div');d.className='chip'+(p.alive?'':' dead');
   d.style.borderColor=COLORS[p.slot.color][2];
   const im=document.createElement('img');
   im.src='image/spr_data/w_character/'+CHARS[p.slot.char][0]+'_w.webp';
   d.appendChild(im);
   const tm=document.createElement('div');tm.className='tm';
   tm.style.background=G.mode==='team'?TEAMS[p.slot.team][1]:COLORS[p.slot.color][2];
   d.appendChild(tm);wrap.appendChild(d);
   const nm=document.createElement('div');nm.className='rosterName';
   nm.textContent=(p.slot.isPlayer?'玩家':'電腦'+p.idx)+(p.alive?'':'・擊倒');
   wrap.appendChild(nm);el.appendChild(wrap);});
}
setInterval(updateRoster,800);


/* ---------- 手機每頁大按鈕（比照彈水阿給：每頁下方專屬大按鈕、登入即見）----------
   只在觸控裝置的非戰鬥頁顯示（戰鬥維持左方向右按鈕）；暫停彈窗時顯示於底部。
   按鈕動作與畫布內原按鈕相同，不改規則。 */
function aiCount(){return G.slots.filter(s=>s.on&&!s.isPlayer).length;}
function pageButtonDefs(){
 if(G.help)return[['關閉說明',()=>{G.help=false;sfx('menu2');},1]];
 if(G.shop)return[['關閉商店',()=>{G.shop=false;sfx('menu2');},1]];
 if(G.screen==='battle'&&G.pause)return[
   ['繼續遊戲',()=>{G.pause=false;sfx('menu1');},1],
   ['回準備室',()=>{G.pause=false;G.screen='room';bgmStop();sfx('menu2');}]];
 switch(G.screen){
  case 'login':return[
   ['進入遊戲',()=>{sfx('menu1');G.screen='server';},1],
   ['說明',()=>{sfx('menu3');G.help=true;}]];
  case 'server':return[
   ['進入大廳',()=>{sfx('menu1');G.screen='lobby';},1],
   ['第一之門',()=>{sfx('menu1');G.channel=1;G.screen='lobby';}],
   ['第二之門',()=>{sfx('menu1');G.channel=2;G.screen='lobby';}],
   ['第三之門',()=>{sfx('menu1');G.channel=3;G.screen='lobby';}],
   ['返回登入',()=>{sfx('menu2');G.screen='login';}]];
  case 'lobby':return[
   ['建立房間',()=>{sfx('menu1');G.screen='room';},1],
   ['快速開始',()=>{sfx('menu1');G.screen='room';startBattle();}],
   ['說明',()=>{sfx('menu3');G.help=true;}],
   ['選項',()=>{sfx('menu3');G.screen='option';}],
   ['返回伺服器',()=>{sfx('menu2');G.screen='server';}]];
  case 'option':return[
   ['音效：'+(soundOn?'開':'關'),()=>{soundOn=!soundOn;sfx('menu3');}],
   ['音樂：'+(musicOn?'開':'關'),()=>{musicOn=!musicOn;
     if(musicOn)bgmPlay(BGM_LIST[G.bgmIdx]);else bgmStop();}],
   ['確定回大廳',()=>{sfx('menu1');G.screen='lobby';},1]];
  case 'room':return[
   ['開始遊戲',()=>{sfx('gamestart');startBattle();},1],
   ['換地圖 '+(G.mapIdx+1)+'/9',()=>{G.mapIdx=(G.mapIdx+1)%MAP_ORDER.length;
     sfx('menu3');say(MAP_ZH[MAP_ORDER[G.mapIdx]]);}],
   ['角色：'+CHARS[G.slots[0].char][1],()=>{G.slots[0].char=
     (G.slots[0].char+1)%CHARS.length;sfx('menu3');}],
   ['AI＋（'+aiCount()+'）',()=>{const s=G.slots.find(x=>!x.on);
     if(s){s.on=true;sfx('menu1');}else sfx('menu2');}],
   ['AI－（'+aiCount()+'）',()=>{const on=G.slots.filter(x=>x.on&&!x.isPlayer);
     if(on.length>1){on[on.length-1].on=false;sfx('menu2');}else sfx('menu2');}],
   ['模式：'+(G.mode==='ffa'?'個人戰':'自由團隊賽'),
     ()=>{G.mode=G.mode==='ffa'?'team':'ffa';sfx('menu3');}],
   ['換音樂',()=>{G.bgmIdx=(G.bgmIdx+1)%BGM_LIST.length;
     bgmPlay(BGM_LIST[G.bgmIdx]);sfx('menu3');}],
   ['商店',()=>{sfx('menu3');G.shop=true;}],
   ['離開回大廳',()=>{sfx('menu2');G.screen='lobby';}]];
  case 'result':return[
   ['回準備室',()=>{sfx('menu1');G.screen='room';},1],
   ['再來一局',()=>{sfx('gamestart');startBattle();}],
   ['回大廳',()=>{sfx('menu2');G.screen='lobby';}]];
 }
 return[];
}
let pageBarSig='';
function updatePageBar(){
 const touch=document.body.classList.contains('touch');
 const inBattle=G.screen==='battle';
 document.body.classList.toggle('menu-screen',touch&&!inBattle);
 document.body.classList.toggle('paused',touch&&inBattle&&G.pause);
 if(!touch)return;
 const defs=pageButtonDefs();
 const sig=defs.map(d=>d[0]+(d[2]?'*':'')).join('|');
 if(sig===pageBarSig)return;
 pageBarSig=sig;
 const bar=$('pageBar');bar.innerHTML='';
 defs.forEach(([label,fn,primary])=>{
   const btn=document.createElement('button');
   btn.type='button';btn.textContent=label;
   if(primary)btn.className='primary';
   btn.addEventListener('pointerdown',e=>{e.preventDefault();audioInit();fn();});
   bar.appendChild(btn);});
}

/* ---------- 主迴圈 ---------- */
let lastT=performance.now(),started=false;
function frame(now){
 requestAnimationFrame(frame);
 let dt=Math.min(.05,(now-lastT)/1000);lastT=now;
 if(imgDone<imgTotal){$('loading').textContent='載入中… '+imgDone+'/'+imgTotal;return;}
 if(!started){started=true;$('loading').style.display='none';
   const q=new URLSearchParams(location.search);
   if(q.get('screen'))G.screen=q.get('screen');
   if(q.get('map'))G.mapIdx=clamp(+q.get('map')||0,0,MAP_ORDER.length-1);
   if(q.get('mode'))G.mode=q.get('mode');
   if(q.get('ai')){const n=clamp(+q.get('ai'),1,5);
     G.slots.forEach((s,i)=>s.on=i<=n);}
   if(q.get('auto')==='1')startBattle();
   if(q.get('fast')==='1'&&G.battle){G.battle.countdown=0;G.battle.timeLeft=8;}
 }
 G.time+=dt;G.clicks=[];
 if(G.screen==='battle'&&!G.pause)updateBattle(dt);
 const pb=isPortraitBattle();
 document.body.classList.toggle('portrait-battle',pb);
 updatePageBar();
 const targetH=pb?700:600;
 if(cv.height!==targetH)cv.height=targetH;
 ctx.clearRect(0,0,W,cv.height);
 if(G.screen==='login')drawLogin();
 else if(G.screen==='server')drawServer();
 else if(G.screen==='lobby')drawLobby();
 else if(G.screen==='option')drawOption();
 else if(G.screen==='room')drawRoom();
 else if(G.screen==='battle')drawBattle();
 else if(G.screen==='result')drawResult();
 if(G.shop)drawShop();
 if(G.help)drawHelp();
 if(G.msgT>0&&['battle','room','lobby'].includes(G.screen)){G.msgT-=dt;
   const my=pb?648:556;panel(190,my,420,36,'rgba(0,0,40,.85)');
   txt(G.msg,400,my+18,16,'#ffe97a','center',true);}
}
requestAnimationFrame(frame);
window.__shake={G,startBattle,placeBomb,updateBattle,aliveTeams,
 setScreen:s=>{G.screen=s;},version:'stage2'};
