'use strict';
/* Desktop Games 破壞螢幕 Step 13（手機觸控版＋閃屏減弱護眼）。
   Step 12（鐵鎚撞擊閃屏＋程式關閉移除全部破壞效果）。
   Step 11（程式生命週期模擬：執行後工作列出現 Desktop Games
   按鈕，左鍵最小化/還原、右鍵選單還原/最小化/關閉、Alt+F4 關閉；見 README Step 11 節）。
   Step 10（移動卡頓優化，見 README Step 10 節：
   工具跟隨改指數趨近不再以 1 單位/tick 落後滑鼠數百 px、精靈預縮放快取整數貼圖、
   pointermove 合併到 rAF、沖洗改單筆劃、移除 getImageData 讀回、閒置跳幀）。
   Step 9（XP 桌面先行、點「螢幕破壞」原版圖示啟動遊戲；Phaser 卡頓修復見 README。
   Step 8 修正 Peter y 軸方向：槍身右下、槍口左上，投射物往左上飛向滑鼠；
   55ms 邏輯 tick、精靈滑行跟隨、電鋸 tick 直線段、Phaser 點擊 discharge、重開還原新桌面）
   原版圖片 image/、原版音效 sound/（相對路徑，file:// 可直接開啟）
   音效用 Audio 物件載入（不用 fetch/XHR，避免 file:// CORS）
   Step5: 音效映射與殺白蟻依 upload.exe .petprg 靜態解碼證據修正
   (sound obj0-31 名稱/引用、白蟻 death of termites 7 處呼叫者)
   對照見 README_對照表.md */
const $=id=>document.getElementById(id);
const desk=$('desk'),dm=$('dmg'),fx=$('fx'),d=dm.getContext('2d'),
      f=fx.getContext('2d',{desynchronized:true}); /* Step10: fx 低延遲呈現, 工具游標跟手 */
const overlay=$('overlay'),ovImg=$('ovImg'),ovFrame=$('ovFrame'),quitEl=$('quit'),hint=$('hint'),lab=$('lab'),colorsEl=$('colors');
const R=(a,b)=>a+Math.random()*(b-a),RI=(a,b)=>Math.floor(R(a,b+1)),pick=a=>a[Math.floor(Math.random()*a.length)];
const pad=(n,w)=>String(n).padStart(w,'0');

/* ---------- 素材清單（與原包一致） ---------- */
const SPRITE_FRAMES={0:20,1:20,2:1,3:1,4:1,5:1,6:1,7:1,8:1,9:1,10:1,11:1,12:2,13:16,14:1,15:1,16:1,17:1,18:1,19:1,20:2,21:14,22:8,23:2,24:20,25:8,26:4,27:20,28:20,29:20,30:20,31:20,32:20,33:20,34:20,35:1,36:3,37:1,38:1,39:3,40:1,41:16,42:1,43:3,44:1,45:1,46:1,47:1};
const BG={0:'bg00_480x352',1:'bg01_480x352',2:'bg02_32x32',3:'bg03_32x32',4:'bg04_384x320',5:'bg05_384x320',6:'bg06_64x64',7:'bg07_64x64',8:'bg08_64x64',9:'bg09_64x64',10:'bg10_64x64',11:'bg11_64x64',12:'bg12_64x64',13:'bg13_64x64',14:'bg14_16x16',15:'bg15_16x16',16:'bg16_16x16',17:'bg17_16x16',18:'bg18_48x48',19:'bg19_48x48',20:'bg20_48x48',21:'bg21_48x48',22:'bg22_128x128',23:'bg23_128x128',24:'bg24_128x128',25:'bg25_128x128',26:'bg26_128x128',27:'bg27_128x128',28:'bg28_128x128',29:'bg29_128x128',30:'bg30_128x128',31:'bg31_128x128',32:'bg32_128x128',33:'bg33_128x128',34:'bg34_128x128',35:'bg35_128x128',36:'bg36_128x128',37:'bg37_96x96',38:'bg38_96x96',39:'bg39_96x96',40:'bg40_96x96',41:'bg41_96x96',42:'bg42_96x96',43:'bg43_96x96',44:'bg44_96x96',45:'bg45_96x96',46:'bg46_96x96',47:'bg47_96x96',48:'bg48_96x96',49:'bg49_32x32',50:'bg50_32x32',51:'bg51_32x32',52:'bg52_32x32',53:'bg53_384x320',54:'bg54_32x32',55:'bg55_32x32',56:'bg56_32x32',57:'bg57_32x32'};
const IMG={sprite:{},bg:{},pic:{}};
let imgTotal=0,imgLoaded=0;
function loadImg(src){const im=new Image();im.decoding='async';imgTotal++;
  im.onload=im.onerror=()=>{imgLoaded++};im.src=src;return im} /* Step10: async 解碼不阻塞主執行緒 (不全量 decode, 免啟動尖峰) */
for(const g in SPRITE_FRAMES){IMG.sprite[g]=[];for(let i=0;i<SPRITE_FRAMES[g];i++)IMG.sprite[g].push(loadImg(`image/s${pad(g,2)}_${pad(i,2)}.png`))}
for(const k in BG)IMG.bg[k]=loadImg(`image/${BG[k]}.png`);
for(let i=0;i<16;i++)IMG.pic[i]=loadImg(`image/pic${pad(i,2)}.png`);
const S=(g,i)=>IMG.sprite[g][i%IMG.sprite[g].length];

/* ---------- 音效（原版 wav，Audio 物件） ---------- */
const SND={};
for(let i=0;i<32;i++) /* s000-s029 原提取 + s030=obj20 Drop of shell 9 + s031=obj29 Termite sound (exe 靜態提取補回) */{const a=new Audio(`sound/s${pad(i,3)}.wav`);a.preload='auto';SND[i]=a}
const loops={};
/* Step9 效能: 音效物件池。原 play() 每次 cloneNode 會讓瀏覽器重新載入/解碼 wav
   (Phaser s026 67KB 連點時主執行緒抖動); 改為每音效最多預建 4 個 clone 輪替重用。 */
const sndPool={};
function play(n,vol){try{
  const pool=sndPool[n]||(sndPool[n]=[]);
  let a=pool.find(o=>o.paused||o.ended);
  if(!a){if(pool.length>=4)a=pool[0];else{a=SND[n].cloneNode();a.preload='auto';pool.push(a)}}
  a.volume=vol==null?1:vol;try{a.currentTime=0}catch(e){}
  a.play().catch(()=>{});
}catch(e){}}
function playAny(list,vol){play(pick(list),vol)}
function loopStart(n,vol){if(loops[n])return;try{const a=SND[n].cloneNode();a.loop=true;a.volume=vol==null?1:vol;loops[n]=a;a.play().catch(()=>{})}catch(e){}}
function loopStop(n){const a=loops[n];if(a){a.pause();delete loops[n]}}
function loopStopAll(){Object.keys(loops).forEach(loopStop);gunLoopStop()}
/* 機槍聲 (exe 證據 LOCAL587-597): sound_play loop=0, stop=false 按住期間連續 loop,
   不是每發重播。s010 完整長 1960 frames/88.9ms (含 ADPCM 尾段 block, Step6 重新提取),
   loop 週期即射速約 11.2 發/秒。HTMLAudio loop 在 89ms 樣本會有接縫, 故以 Web Audio
   buffer 無縫 loop; 資料為 sound/s010.wav 的 base64 播放快取 (file:// 無法 fetch),
   原檔仍保留在 sound/。 */
const GUN_WAV_B64='UklGRnQPAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YVAPAAD4F8QLOBk4GTgZYCSoCbIdsh2yHfUkbx5vHvUo9Sg0LZQllCVuH3oqeipiMwo+dzTvPy8yq0LnLtQ0ykQgKAQVLibjLTMSgBqAGhoNGg22IrYi5RzlHOUcdxRTBfESkv4M62wCbgnY/Nj8AAc8GcUTZSexSrFKjTUKUgpSYEpgSugY6BjoGOgY6BjAAOf1pf+l/4EHVPKwC7ALjOlc/1z/wu3C7XTYdNgb9fTr9OsdAqUcyQRa75sCi+uL688QzxAhJxsdF/njA+MD4wOJE7pE4DPgMxJPEk8ST1w76lXqVcZOxk5xJnEm2jK0J7QntCe0J2oDAg8CD0z8swSzBLMEswQGIAYgBiDuEZoL+BZkKwcZCwN0/In22vtEHdIR+vK+6XPhzPffC98LeQZ5BsX9rQEvBQkCaetx2jPLW8TpsVehYZxhnGGcibVjz2PPCACyELIQshCK+LHtb/dv92/3YPBb3dX51fnV+dX5PfNR7WXNZc301rbwtvC28Cb9OOE44Tjha+g1DzUPNQ81Dxjzreod4/HHzL8dx4nu0QjRCDb+Nv6n9Vf9DxJDGLESrwi/5EXXlvuW+5b70PJM077cMvYy9jL2MvY+ATQGCBgIGAcABwAHAKnzqfOp8zjmOOY45rbsoO/yAfIBausr8m8KbwoHHqEvoS/mKmYRZgAJCMEVEyKrMtMZE/oT+rcTCgwlBWHs2b/Zv4Xadv45CeQS5BIYMvz54MFH9HcS6AToBELDfpd+l36Xfpd+l36X/tDZLNks2SyIRGzvZLx4pdj3oFqgWmolUT1RPXMDI76VlJWUlZS1ssXNFeaCMuBm4GbgZuhAsPzK08rTS+RL5D4MKiSkZKRkpGSkZKRko3IQZuA4DNoM2jz3PPdaJtzm062ri6uLq4vOsGnoPUE9QT1BVCqV7KGioaKhoqGij5L/oMf7x/v0p/Sn9Kd40N+ZnOtgt2C3nPZ6HIBP8jDWZx4FZqJmomaiZqJmomrvwktxZ3FncWdxZ2hVMPRgs2CzOJk4mTiZOJlu/27/Ch4KHlUF8djx2JUglSD/+VM/q30AawBrAGt4XXhdeF0AD0yZTJlMmUyZTJlMmUyZ2KvYq8bJ3SdXaGsucEgQMRAc7i7HYQFxAXEBcQFxAXEZaBloGWgZaBhLTC/yP5Aavfa99gMKC/Dz0OnsiuT7zfOX85f38iEtIS0x/oVShVJjDmMOs1ezVzcwr1PBQ8FDT2quRxz/HP90WKs9e/UDnwOfA58XiheKF4pCmQLrgiGCIXxjfGN8Y25zbnNuc25zbnNuc+pRigFm42bjwLLAssCywLJF4rv+qD4VUxVTFVNHRK0p1AX0r8CPwI/Aj8CPwI/KAMoAFr1/29H2XA+MZ4xnjGeMZ4xnHEUcRQFTfF+yarJqpmGmIKYg2vSCzYLNgs1L+Ev4S/hL+CYU2T2HMKsAqwBxGnEacRrII8gjyCNmTHpnrSpAF80Fv6e/pxPgE+AT4BPgE+CO8Fz/9hnPPSMI1+XX5VK8BZfai9qL2ovai9qLYZIbnm+45eotLlhCdlR2VDo3OjekH6QfnAyE+4sSzkJFMmojaiNwC6sA//ZP7uXW38iTwkumMIswizCLvJECtUCpIJSXsJewP7hf6OLXsuZOAWbpcr6SsSO9h8cw9tAx0DHuUVtgW2ATSZ4+1CvE8IjcAaYBpgGmAaatvZPd7MDswLzfRM2P1ejrmfKuHO9H+zqG6YbpqhswMmxGXtkEtQS1rpeul66Xrpeul66Xrpeul+PVYyUNVXZqdmp2anZqZ3hneGd4Z3hneBloJzyPAf7vxv/G/9bMwo/Cj8KPwo/Cj8KPwo/Cj2WYZZg9uysJRFlMKRzTniAKTwpPTzx7K3srDznXaddp12nXaQxK5P1V4a3Hrcetx3uiMLMwsybOQtoE8Mr5A/ED8QPxA/G/zr/Ov85n6hccFxw2DTYNOiUDMHNgc2Babukv9hsy5hjWWTsKXgpeCl4KXgpeCl5HcEdwj2FWVFZUVlSUN+wDfOF84XzhAdXznPOc85x/jnubzdXN1c3VzdXN1Ym9vae9p/KepLZM6FgsvkBkZe5UJEbbOP0gbTaSZpJm7kqwJWIPZxlnIjsS7O3qs+qz6rP+lf6V/pX+lf6V/pX+lSurjNeQI5AjGuK09XzSqsKC+27Z0rrSutK6egh6CHoI8x3zHUv7Kdwp3Hm2MKsNofKXxI92nqXMG/zl7SHhqdWp1Svoawk+OylLKUsCWAJYMSQxJBAzbEBsNGw0vSoKIupQimCTbr9IwyaWHE4KrPHs4uzi3+iXA6kUqiuqKx0ZHRkOMhYq7iLpT+lP6U/JaMloyWjJaMloyWhBYkFihmeGZ8ZrxmvGa9luU2l7VQpOrECoKNwLVOmg1AjCCMKIusuzsaexp9jJ2MnYySjmBBkQCNX4MxSd+4fl272/yb/Jj7bLx8vHvs781Jfau+6p4u3yBhUQOI5C+0tyVHJURlvgSGJOOF10S4IrNhaD+YvOXaVdpV2lhIeEh4SHuo40leu9xOfUAJoityyhI08TTxO6DBb11N8DwAPAf5uNkI2QjZCNkI2QjZCNkKy0zNnM2bAfsB8zNYZI4ll6aXIx2g8ILgguCC7YTqtY2E83KDJOkVkjRckyyTL7I/sj+yPNAxP5E/kb3+ug66DroOug07HTsYmWiZaGizKp9rrY6q49OhvXFAsm2/xp7Wnte9Tf6tHgsbyxvGvGrr1KnkqeMq/6xfrF2r/a1Trwqh96L3ovPDzGMOIRYiQTHBMc4zbjNhs+Gz5WFV4HXgdeBwHpAemD0NjX8gXyBcL3A+vpAekBb+/X3r/t99LpwunCAanFsMWwkcPTzhno89cspSylDNQn/l8XsyKzImsQyffJ98n3yffRBzgWeCd4J+gUWA9aBdcJ5xGGFQYPbwAOIUlvSW81V/MrPWbJVMlU32LfYj1uB2QzbUsruK801636aToKVwpXJW4lbiVuo0yjTK1nrWfEXPdS91JTM98Wy/Tvy/Oa85rzmhmPGY+JhYmFiYULtm2lk4eTh5OHBqi9sTHDEvoTWBx2IFso+ij6ZC7aRQJwAnACcAJwAnACcAJwD2YvVEt0q2oXSBdIeTX1+sWqu5K7kiGmrw6JMToSOhI6EiHO6fbp9un2YV57F6L3zqHOoRPnCzpNCKUey0an/ucpDQMNA1nE8enx6UcI5xXnFecVxx+mKKYopiimKPU5UUS1MS1TLVMeNR41ND2DYYNhg2GDYexptEvhZuFm4WbhZoNDF1sXWxFIuQO5A7kD/bD9sP2w+Zz+iv6K/or+iv6K/or+ivib+Jtth9+ZA7vfmVPfU9+RtJG0lfmlNw8lc0ZxZPhWkCaQJpAmAuwC7GwehS2FLScVe9N70yXnJeeLt4u39d313fa+htEwycWUxZTFlMWUxZTFlMWUxZTFlMWUxZTFlMWUxZTFlMWUxZTFlMWULJKBlFGQMpIykjKSopfHn/2x/bEz2V4cXhxeHF4cuHl8O3w7mVSZVJlUmVSZVEpjSmMDKNNg02CLUUVf8S1fEH9FRnX4Zh5ak041RNVWpySnJMNgvk7uXu5e7l52R4pcilwKQ1BSBDAEMAQwpAyrQZxSvBW8FetGdymL9Iv0Sx8YLJjyOeA54AzvatR+vLcHtwe3B+ta61pLAUsBbhkQ7gYVhib4RfhFSDniLSsP+QW/Hms8/18BQEUj3QB9FQMopzh9ZX1lEFi2D7YPDPog0yDTINMg0xmtGa3foq+ZMarZx9nH2ccN+g36murYzlDbHdAd0B3QlfCV8JXwSQDhx+HH4+3j7ePt4+1D+kP6R/BP50/n19jR/88MzwzPDM8MzwwB9iUYJRglGL79vv1AIYjoiOiI6Cf3J/db640Ag+2D7dXlu+y77JvhmuYd4j3yaO0Hz2/ZevVL3CO+I7591n3W2cJ81KTEpMRy4tDDKNYc9/0A/QAE+dvxtdG10WDt8v2B9t8D4Q/hDwDuZeL41/jX+NeG30/mN+Ab9ovvcPUGAAYA1QxUGFQY4Qi/EnckdyR3JActzxmHDYcNw/Tx5F0BzufZ0LnXfqzr2NIA0gBKFgIDDM+6vbq9ur2epJ6kIs22/bb9tv122nba8eMBBjcQ3/2i9aL1NhA2EA8JyPXI9a4POiA6ID40Mlg2TDZM4lUyTcg1xS4tIi0iVSyoHgACAAIv+S/5TADo+ej5D/9RCFEIghP4Ku8ifxR3IZY+lj4mHRT/EeQn7Pwe/B78HuACQPbuDO4MxwOO+1QKVApUCrwf+jKxIbEhSTQjKSMpITIDJsMeghuWGFYTsRUIHNQfDCoMKhst1jrWOqZGU1iuUvZmCm0KbQptCm0uYW1PGVUBUGkrsB2wHbAdsB3w+V3EXcRdxI22xdsxrzGvMruipa/Clqg2uFLpJfol+iX6Jfol+k7wJfnpGN0F3QXqHIY4zUCrT7Jjtku2SytSkmOESTFBwyrDKsswiiASDZQelB7AC2URC/gkAGoHagcmE/7o/uj+6P7oc/Qo6mMYngmeCZ4JYMlgyWDJYMlgyW67brvw0fDR8NEoqTbDUubbBdsFauym+ysQdRzcAPbL9sv2y/bLv9i/2B3EHcRwzAK2ubzZ1E/jT+Ml6VsDWwNnEusf2RlNH/8tmxObE4IbaRSJJ4knZCLgNEIkUBrrDPEYKfzI2xbS97dtz3/kf+Qp6mv52vSM6IzoyPWJEYkRdQDK+OfxK9lp77v8wPbA9jkFjgn++VID8vov9/H93/dr8izmiNbIwwbPWvJ0/vjS+NL40vjSn7YonSidT5ZPlk+WY4zYkNmU2ZSHntGync6dzhHlEeUR5QULByWrDS0DmgyaDMz1zPUyCDIIMgj98bXcc+lXADMHMwcj/EPoQ+hfCF8Iwv4f9lXPVc922nbadtqH4ofiCekJ6QnUCdQJ1Lm/U+rr+LPes97b81vX0s4o3gvlx/3H/SPjI+P322jiaOKa50AIQAhACEAIQAiIDxIWMxCP8Bv7G/uV4SUATglOCU4JqwKhCKEIoQihCAH97QqdG50HngFkDOYajhbyBqALbAeEFoQWVArK8MrwggBz+cr/GPpvCf8k/yT/JP8kBBEi7SLt4ffh940A6xfpJVcZDQ4xGDEY1QfVBz8iDSuX+5f7l/tbCEsfsQov+H8A9gcSHBIceiGfHIsPdRPhAaf2nPEx/2QLLO434zfjX9p7ysHYk+VV6w==';
let gunCtx=null,gunBuf=null,gunSrc=null,gunGain=null;
function gunLoopStart(){
  try{
    gunCtx=gunCtx||new (window.AudioContext||window.webkitAudioContext)();
    if(gunCtx.state==='suspended')gunCtx.resume();
    const start=buf=>{
      if(gunSrc||state!=='play'||tool!==2||!down)return;
      gunSrc=gunCtx.createBufferSource();gunSrc.buffer=buf;gunSrc.loop=true;
      gunGain=gunCtx.createGain();gunGain.gain.value=.9;
      gunSrc.connect(gunGain).connect(gunCtx.destination);gunSrc.start();
    };
    if(gunBuf)start(gunBuf);
    else{
      const bin=atob(GUN_WAV_B64),bytes=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
      gunCtx.decodeAudioData(bytes.buffer.slice(0),buf=>{gunBuf=buf;start(buf)},()=>loopStart(10,.9));
    }
  }catch(e){loopStart(10,.9)}
}
function gunLoopStop(){
  if(gunSrc){try{gunSrc.stop()}catch(e){} gunSrc.disconnect();gunSrc=null}
  loopStop(10);
}

/* ---------- 狀態 ---------- */
const TOOLS=['Hammer 錘子','Chain-saw 電鋸','Machine gun 機關槍','Flame-thrower 火焰噴射器','Color-thrower 顏料噴射器','Phaser 相位槍','Stamp 印章','Termites 白蟻','Washing 沖洗'];
const COLOR_NAMES=['紅','綠','藍','黃','紫','青','橙','粉紅'];
const COLOR_HEX=['#ff0000','#00d700','#0000ff','#ffff00','#ae00ff','#00ffff','#ffb600','#ff008a'];
let state='title',lang='en',tool=-1,down=false,menuPop=false,gameMinimized=false,minimizedAt=0,mx=innerWidth/2,my=innerHeight/2,last=null,lastAngle=0;
let frame=0,toolAnimUntil=0,fireTimer=0,colorTimer=0,flameTimer=0,sawTimer=0,lastShot=0,lastSpray=0,lastNibble=0,hoverCell=-1;
let parts=[],flames=[],blobs=[],terms=[],shells=[],hitsFx=[],lcdFx=[]; /* Step11: 液晶破裂條紋閃爍 */
let toolPos={x:mx,y:my},lastFrameT=0,sawOld=null,phaserTimer=0,phaserUntil=0; /* Step8: 工具精靈滑行位置/電鋸直線舊點/Phaser discharge */
const TICK=55; /* Peter 邏輯 tick 推定 55ms (精靈 delay 全為 55 倍數) */
const rabbits=[{g:0,x:120,y:0,vx:.7,ph:0},{g:1,x:300,y:0,vx:-.55,ph:9}];
let deskW=innerWidth,deskH=innerHeight,deskLeft=0,deskTop=0; /* Step9/10: 快取尺寸與位置, scale()/pos() 不讀 layout */
let pendingMove=null,forceDraw=true; /* Step10: pointermove 合併到下一幀處理; 狀態切換強制重繪一幀 */
const scale=()=>Math.max(.42,Math.min(.8,Math.min(deskW,deskH)/760));
/* Step13 手機觸控: 粗指標或小螢幕視為觸控 UI (提示文字/觸控工具列) */
const isTouchUI=()=>matchMedia('(pointer:coarse)').matches||innerWidth<=640;
let lastPointerTouch=false,activePointerId=null;
function syncTouchBar(){
  const bar=$('touchBar');if(!bar)return;
  bar.hidden=!(isTouchUI()&&isRunning()&&!gameMinimized);
}

function fit(){
  const w=desk.clientWidth,h=desk.clientHeight,r=desk.getBoundingClientRect();
  deskW=w;deskH=h;deskLeft=r.left;deskTop=r.top;
  scorchCache={};sprCache.clear();fxPrev=null;forceDraw=true;ovRectCache=null;
  const o=document.createElement('canvas');o.width=dm.width;o.height=dm.height;
  if(o.width)o.getContext('2d').drawImage(dm,0,0);
  dm.width=fx.width=w;dm.height=fx.height=h;
  if(o.width)d.drawImage(o,0,0);
  layoutOverlay();
}
let ovRectCache=null; /* Step10: 選單圖位置快取, pointermove 不再 getBoundingClientRect */
function layoutOverlay(){
  const src=(state==='title'&&!menuPop)
    ?(lang==='en'?'image/bg01_480x352.png':'image/bg00_480x352.png')
    :(lang==='en'?'image/bg05_384x320.png':'image/bg04_384x320.png'); /* 原版選單圖: 英文 bg05 / 捷克文 bg04 */
  if(!ovImg.src.endsWith(src))ovImg.src=src; /* 同圖不重設 src, 避免重解碼 */
  const iw=(state==='title'&&!menuPop)?480:384,ih=(state==='title'&&!menuPop)?352:320;
  /* Step7 小視窗: 約畫面 80% 寬 (手機 92%), 高度不超過 90%, 桌面在外圍可見 */
  const s=menuPop?Math.min(deskW*(deskW<640?.97:.80)/iw,deskH*.92/ih)
                 :Math.min(deskW*.96/iw,deskH*.96/ih,1.9);
  ovImg.style.width=(iw*s)+'px';ovImg.style.height=(ih*s)+'px';
  ovImg.classList.toggle('menuimg',state==='menu'||menuPop); /* bg04/bg05 底色透明, 原版選單底為深紫 #270057 (使用者截圖取樣) */
  ovRectCache=null;positionFrame();
}
function ovRect(){return ovRectCache||(ovRectCache=ovImg.getBoundingClientRect())}
function menuCellAt(x,y){
  const r=ovRect();
  const px=x-(r.left-deskLeft),py=y-(r.top-deskTop);
  if(px<0||py<0||px>r.width||py>r.height)return -1;
  const col=Math.floor(px/(r.width/3)),row=Math.floor(py/(r.height*0.9/3));
  if(row>2)return -1;
  return row*3+col;
}
function positionFrame(){
  if((state!=='menu'&&!menuPop)||hoverCell<0){ovFrame.hidden=true;return}
  const r=ovRect();
  const cw=r.width/3,ch=r.height*0.9/3;
  if(!ovFrame.src.endsWith('image/s02_00.png'))ovFrame.src='image/s02_00.png';
  ovFrame.style.left=(r.left-deskLeft+(hoverCell%3)*cw)+'px';
  ovFrame.style.top=(r.top-deskTop+Math.floor(hoverCell/3)*ch)+'px';
  ovFrame.style.width=cw+'px';ovFrame.style.height=ch+'px';
  ovFrame.hidden=false;
}
const isRunning=()=>state==='title'||state==='menu'||state==='play'; /* Step11: 程式執行中 (工作列按鈕顯示) */
let destructionClears=0;
function clearDestruction(){ /* Step12: 程式關閉/離開後移除全部破壞效果 (損傷畫布+暫態實體) */
  d.clearRect(0,0,dm.width,dm.height);f.clearRect(0,0,fx.width,fx.height);fxPrev=null;
  parts=[];flames=[];blobs=[];terms=[];shells=[];hitsFx=[];lcdFx=[];
  gunShotCount=0;window.__shotLog.length=0;destructionClears++;forceDraw=true;
}
function syncGameTask(){if(window.__xpSyncGameTask)window.__xpSyncGameTask()} /* 通知 xp.js 更新工作列按鈕 */
function setState(st){
  const wasRunning=isRunning();
  state=st;activePointerId=null;
  if(st==='desktop'&&wasRunning)clearDestruction(); /* Step12: 關閉/Esc 離開程式 -> 桌面恢復原狀 */menuPop=false;overlay.classList.remove('pop');down=false;pendingMove=null;forceDraw=true;clearInterval(fireTimer);clearInterval(colorTimer);clearInterval(flameTimer);clearInterval(sawTimer);clearInterval(phaserTimer);phaserUntil=0;loopStopAll();
  if(st==='desktop'||st==='quit')gameMinimized=false;
  overlay.hidden=gameMinimized||!(st==='title'||st==='menu');
  quitEl.hidden=st!=='quit';
  if(st==='desktop')fxPrev=null; /* 回桌面首幀清掉工具游標殘影 */
  colorsEl.hidden=true; /* 原版無選色 UI: 每發 random color (LOCAL2091-2135), pic06-13 為色定義非色票 */
  desk.style.cursor=(st==='play'&&!gameMinimized)?'none':'default';
  if(st==='desktop'){lab.textContent='Windows XP 桌面';hint.textContent=isTouchUI()?'點「螢幕破壞」圖示開始遊戲':'雙擊「螢幕破壞」圖示開始遊戲　·　右鍵＝桌面選單'}
  else if(st==='title'){lab.textContent='Desktop Games';hint.textContent=isTouchUI()?'點一下畫面開始':'按任意鍵或點擊開始　·　L 切換 English / Česky'}
  else if(st==='menu'){lab.textContent='選擇工具（1–9 / F1–F9）';hint.textContent=isTouchUI()?'點選工具':'點選工具　·　右鍵返回　·　Esc 離開'}
  else if(st==='play'){if(tool===1)loopStart(8,.55);if(terms.length)loopStart(31,.2); /* obj29 Termite sound 環境 loop, 原版 volume=0.2 */lab.textContent=(tool+1)+': '+TOOLS[tool]+'　（右鍵＝原版選單，Esc＝選單）';hint.textContent=isTouchUI()?'按住拖曳使用工具　·　右上「工具」換工具':(tool===4?'按住連發，每發隨機顏色':'')}
  else{lab.textContent='遊戲結束';hint.textContent=''}
  layoutOverlay();syncGameTask();syncTouchBar(); /* Step11/13: 工作列按鈕+觸控工具列同步 */
}
function chooseTool(i){tool=i;toolPos.x=mx;toolPos.y=my;setState('play')} /* Step10: 選工具即對齊滑鼠, 不從舊位置滑過來 */
function launchGame(){ /* Step9: 桌面圖示/開始功能表啟動 -> 原版標題 -> 原版選單 */
  if(gameMinimized){restoreGame();return} /* Step11: 已執行但最小化 -> 還原, 不重開 */
  if(state==='play'){openMenuPop();return}
  if(state==='desktop'||state==='quit')setState('title');
} /* 原版 sound_play 共18處皆在工具內, 選單無聲 */
/* Step11 程式生命週期 (模擬 XP 工作列按鈕行為):
   最小化: 隱藏工具/選單、停計時與 loop 音、實體凍結, 桌面可正常操作;
   還原: 回到最小化前狀態 (標題/選單/遊戲+工具), 實體時間軸平移不跳變;
   關閉: 結束程式回桌面, 工作列按鈕消失, 破壞效果全部移除 (Step12:
   損傷畫布+暫態實體清除, 桌面恢復原狀; Esc 離開亦同)。 */
function minimizeGame(){
  if(!isRunning()||gameMinimized)return false;
  if(down){down=false;pressEnd()}
  clearInterval(fireTimer);clearInterval(colorTimer);clearInterval(flameTimer);clearInterval(sawTimer);clearInterval(phaserTimer);phaserUntil=0;
  loopStopAll();menuPop=false;overlay.classList.remove('pop');overlay.hidden=true;ovFrame.hidden=true;
  gameMinimized=true;minimizedAt=performance.now();
  desk.style.cursor='default';fxPrev=null;forceDraw=true;
  hint.textContent=isTouchUI()?'Desktop Games 已最小化　·　點工作列按鈕還原':'Desktop Games 已最小化　·　點工作列「Desktop Games」按鈕還原，右鍵可關閉';
  syncGameTask();syncTouchBar();return true;
}
function restoreGame(){
  if(!gameMinimized)return false;
  const shift=performance.now()-minimizedAt; /* 凍結期間不計入火焰/顏料飛行時間 */
  flames.forEach(fl=>fl.born+=shift);blobs.forEach(b=>b.born+=shift);lcdFx.forEach(o=>o.born+=shift);
  if(toolAnimUntil)toolAnimUntil+=shift;
  gameMinimized=false;setState(state); /* 重套 overlay/游標/hint/環境音並同步工作列 */
  return true;
}
function closeGame(){
  if(!isRunning())return false;
  if(down){down=false;pressEnd()}
  parts=[];flames=[];blobs=[];terms=[];shells=[];hitsFx=[];lcdFx=[]; /* 程式結束: 暫態實體隨程式消失 */
  gameMinimized=false;tool=-1;
  setState('desktop'); /* 停計時/loop 音、同步工作列按鈕消失、移除全部破壞效果 */
  hint.textContent=isTouchUI()?'Desktop Games 已關閉，破壞效果已移除　·　點「螢幕破壞」圖示重新啟動':'Desktop Games 已關閉，破壞效果已移除　·　雙擊「螢幕破壞」圖示重新啟動';
  return true;
}
/* Step7: 遊戲中右鍵跳原版選單小視窗 (bg05/bg04 深紫底 3x3 + 底部黃字),
   中央顯示、桌面外圍可見、不全螢幕黑屏。取代 Step 6 的 XP 右鍵小視窗。 */
function openMenuPop(){
  if(state!=='play')return false;
  if(down)pressEnd();down=false;menuPop=true;hoverCell=-1;forceDraw=true;
  overlay.hidden=false;overlay.classList.add('pop');
  desk.style.cursor='default';
  layoutOverlay();
  return true;
}
function closeMenuPop(){
  if(!menuPop)return;
  menuPop=false;hoverCell=-1;ovFrame.hidden=true;forceDraw=true;
  overlay.hidden=true;overlay.classList.remove('pop');
  if(state==='play')desk.style.cursor='none';
}

/* Step6: 移除 Step5 自創色票 UI。原版 create color 每發 integer(random(8)) 隨機選色
   (LOCAL2091-2135), pic06-pic13 是 8 色定義圖 (f5=6..13), 不是選色介面。 */

/* ---------- 繪圖輔助 ---------- */
/* Step9 效能: fx 髒區追蹤。每幀只清除上一幀實際畫過的範圍, 不再全畫面 clearRect
   (全畫面清除+合成是軟體渲染卡頓主因之一, profile 見 README)。 */
let fxPrev=null,fxCur=null;
function fxMark(x,y,w,h){
  if(!fxCur)fxCur={x1:x,y1:y,x2:x+w,y2:y+h};
  else{fxCur.x1=Math.min(fxCur.x1,x);fxCur.y1=Math.min(fxCur.y1,y);
       fxCur.x2=Math.max(fxCur.x2,x+w);fxCur.y2=Math.max(fxCur.y2,y+h)}
}
/* Step10 效能: 精靈預縮放快取。工具/火焰/白蟻等每幀以非整數倍率縮放貼大圖
   (槍 384x320、電鋸 192x192) 是軟體渲染與低階 GPU 的主要成本; 改為每個
   (圖,顯示尺寸) 只縮放一次存 canvas, 之後整數座標 1:1 貼圖。resize 時 fit() 清除。 */
const sprCache=new Map();
function scaledSpr(img,dw,dh){
  if(dw===img.naturalWidth&&dh===img.naturalHeight)return img;
  const key=img.src+'|'+dw+'x'+dh;
  let cv=sprCache.get(key);
  if(!cv){
    if(sprCache.size>512)sprCache.clear();
    cv=document.createElement('canvas');cv.width=dw;cv.height=dh;
    cv.getContext('2d').drawImage(img,0,0,dw,dh);
    sprCache.set(key,cv);
  }
  return cv;
}
function drawSpr(ctx,img,x,y,ax,ay,s){
  if(!img||!img.complete||!img.naturalWidth)return;
  const dw=Math.max(1,Math.round(img.naturalWidth*s)),dh=Math.max(1,Math.round(img.naturalHeight*s));
  const dx=Math.round(x-ax*s),dy=Math.round(y-ay*s);
  if(ctx===f){fxMark(dx,dy,dw,dh);ctx.drawImage(scaledSpr(img,dw,dh),dx,dy)}
  else ctx.drawImage(img,dx,dy,dw,dh);
}
function drawSprFlipY(ctx,img,x,y,ax,ay,s){ /* 電鋸 N/NE 方向幀上下鏡射 (推定原版 runtime 鏡射) */
  if(!img||!img.complete||!img.naturalWidth)return;
  const dw=Math.max(1,Math.round(img.naturalWidth*s)),dh=Math.max(1,Math.round(img.naturalHeight*s));
  if(ctx===f)fxMark(Math.round(x-ax*s),Math.round(y-ay*s),dw,dh);
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(1,-1);
  ctx.drawImage(scaledSpr(img,dw,dh),-Math.round(ax*s),-Math.round((img.naturalHeight-ay)*s));
  ctx.restore();
}
function drawBgCenter(ctx,idx,x,y,size,alpha,rot){
  const im=IMG.bg[idx];if(!im.complete||!im.naturalWidth)return;
  ctx.save();ctx.globalAlpha=alpha==null?1:alpha;ctx.translate(x,y);if(rot)ctx.rotate(rot);
  ctx.drawImage(im,-size/2,-size/2,size,size*im.naturalHeight/im.naturalWidth);ctx.restore();
}
/* 顏料塊染色 (exe 證據 LOCAL958-1027): 先 draw blot 圖 bg22-26 (紅色潑濺+黑邊+高光),
   再以 graph_color=該發顏色 fill 於 bullet+1,+1 (flood fill 紅色內部)。
   等效實作: hue-rotate 把紅色轉到目標色相, 黑邊/白高光/陰影不受影響。
   (不可用 getImageData 逐像素換色: file:// 下 canvas 被圖片污染會拋 SecurityError。
   Step5 的 multiply 染色會把綠/藍/紫/青潑濺乘成黑色, 是泡泡槍效果錯誤主因之一。) */
const COLOR_HUE=[0,120,240,60,275,180,43,327]; /* 紅綠藍黃紫青橙粉紅, 對 pic06-13 色定義 */
const tintCache={};
function tintedSplat(idx,c,size){ /* Step10: 直接以顯示尺寸染色快取, 落地 1:1 貼圖 */
  size=Math.max(1,Math.round(size||128));
  const key=idx+'_'+c+'_'+size;if(tintCache[key])return tintCache[key];
  const im=IMG.bg[idx];if(!im.complete||!im.naturalWidth)return im;
  const cv=document.createElement('canvas');cv.width=cv.height=size;
  const x=cv.getContext('2d');
  x.filter=`hue-rotate(${COLOR_HUE[c]}deg)`;
  x.drawImage(im,0,0,size,size);
  tintCache[key]=cv;return cv;
}
function shake(){document.body.classList.remove('shake');void document.body.offsetWidth;document.body.classList.add('shake')}
/* Step14: 子彈打到畫面震動一下 (使用者要求, 非原版)。
   機關槍射速 89ms/發, 震幅刻意小 (2-3px) + 90ms 衰減, 連發時是連續輕顫而非大晃, 護眼。 */
let gunShakeCount=0,lastGunVibe=0;
function gunShake(){
  const b=document.body;
  const a=Math.random()*Math.PI*2,m=2+Math.random()*1.4;
  b.style.setProperty('--gsx',(Math.cos(a)*m).toFixed(1)+'px');
  b.style.setProperty('--gsy',(Math.sin(a)*m*.7).toFixed(1)+'px');
  b.classList.remove('gunshake');void b.offsetWidth;b.classList.add('gunshake');
  gunShakeCount++;
  if(lastPointerTouch&&navigator.vibrate&&performance.now()-lastGunVibe>180){
    lastGunVibe=performance.now();try{navigator.vibrate(6)}catch(e){}}
}
/* Step12 液晶撞擊閃屏: 全螢幕 (含工作列) 白/黑閃爍 + RGB 條紋 + 水平撕裂帶,
   Step13 依回報大幅減弱: 柔和亮度微顫+淡掃描線約 280ms, 無白閃黑閃。CSS 見 lcdFlash/lcdGlitch。 */
let flashTimer=0;
function flashScreen(){
  const b=document.body;b.classList.remove('lcdhit');void b.offsetWidth;b.classList.add('lcdhit');
  clearTimeout(flashTimer);flashTimer=setTimeout(()=>b.classList.remove('lcdhit'),300); /* Step13: 閃屏減弱護眼 */
}
function debris(x,y,groups,n,spd){
  for(let i=0;i<n;i++)parts.push({img:S(pick(groups),0),x,y,vx:R(-spd,spd),vy:R(-spd,spd*.4),l:0,m:RI(18,38)});
  if(parts.length>320)parts.splice(0,parts.length-320); /* Step10: 粒子上限, 防快速操作累積拖慢幀率 */
}

/* ---------- 工具行為 ---------- */
/* 白蟻死亡 (exe 證據): death of termites 掃描全部子彈, type=7 且
   |Xhit-(x+0.5)|<1.5 且 |Yhit-(y+0.5)|<1.5 (Peter 單位=32px, 即 96x96 正方形)
   -> 畫 bg49 dead termite、設不可見、播 obj30 squishy termite (s029, volume=2)
   呼叫者共7處: 錘/電鋸/機槍/phaser/印章 (滑鼠座標) + 站立火焰 + 顏料落地。
   清洗/白蟻工具/碎屑/彈殼/飛行火焰不殺。 */
function killTermites(x,y){
  if(!terms.length)return 0; /* Step10: 無白蟻時直接返回 (站立火焰每 tick 都呼叫) */
  let killed=0,w=0;
  for(let i=0;i<terms.length;i++){
    const t=terms[i];
    if(Math.abs(x-t.x)<48&&Math.abs(y-t.y)<48){
      drawBgCenter(d,49,t.x,t.y,32,1,0); /* bg49 dead termite, 原版不旋轉 */
      play(29,1); /* obj30 squishy termite, 原版 volume=2 (瀏覽器上限1) */
      killed++;
    }else terms[w++]=t;
  }
  terms.length=w;
  if(killed&&!terms.length)loopStop(31);
  return killed;
}
/* 錘選聲 (exe 證據): 落點 11x11 亮度平均 -> integer(brightness/121*8) 選 Smash 1-8 (s000-s007), 非隨機。
   網頁桌面為 CSS 仿桌面無法取真實像素, 以桌面漸層+損傷層近似亮度 (推定近似)。 */
function smashIndex(p){
  /* Step10: 移除 getImageData 讀回損傷畫布 (GPU 讀回停頓; file:// 下畫布被污染
     每敲還拋 SecurityError)。仿桌面亮度本就是近似: 天空較亮/草地較暗,
     以落點高度連續映射選 Smash 1-8, 聲音仍隨位置變化。 */
  const base=Math.max(0,Math.min(1,0.92-(p.y/Math.max(1,deskH))*0.75));
  return Math.max(0,Math.min(7,Math.floor(base*8)));
}
/* Step11 液晶螢幕破裂條紋 (使用者要求, 非原版效果): 鐵鎚敲擊點產生
   垂直/水平彩色條紋 (欄/列驅動失效, 部分直達螢幕邊緣)、黑色液晶滲漏墨斑、
   放射狀鋸齒裂線與 RGB 子像素色塊。條紋畫在損傷畫布上 (持久, 可被沖洗清除),
   敲擊瞬間另在 fx 層閃爍約 320ms 模擬液晶閃爍後定格。 */
const LCD_COLORS=['#000000','#111118','#ffffff','#00e5ff','#ff00c8','#00ff66','#2456ff','#ff2222','#ffe600','#7a00ff'];
function lcdCrack(p){
  const s=scale(),o={x:p.x,y:p.y,born:performance.now(),v:[],h:[],rays:[],blot:R(17,30)*s,seed:[]};
  const spread=(max)=>{const t=R(-1,1);return Math.sign(t)*Math.pow(Math.abs(t),1.55)*max}; /* 集中敲擊點附近 */
  for(let i=0,n=RI(13,19);i<n;i++){ /* 垂直條紋 */
    const up=Math.random()<.42?p.y:R(.2,.95)*p.y, dn=Math.random()<.42?deskH-p.y:R(.2,.95)*(deskH-p.y);
    o.v.push({dx:spread(105*s),w:pick([1,1,1.6,2.4,3.4,5])*Math.max(.7,s),
      up:Math.random()<.18?0:up,dn:Math.random()<.18?0:dn,
      c:pick(LCD_COLORS),a:R(.32,.82)});
  }
  for(let i=0,n=RI(5,9);i<n;i++){ /* 水平條紋 */
    const lf=Math.random()<.3?p.x:R(.15,.8)*p.x, rt=Math.random()<.3?deskW-p.x:R(.15,.8)*(deskW-p.x);
    o.h.push({dy:spread(62*s),w:pick([1,1,1.6,2.2])*Math.max(.7,s),
      lf:Math.random()<.2?0:lf,rt:Math.random()<.2?0:rt,
      c:pick(LCD_COLORS),a:R(.24,.62)});
  }
  for(let i=0,n=RI(7,10);i<n;i++){ /* 放射裂線 (鋸齒折線) */
    let ang=(i/n)*6.283+R(-.3,.3),x=p.x,y=p.y;const pts=[[x,y]],len=R(65,195)*s,seg=RI(4,7);
    for(let j=0;j<seg;j++){ang+=R(-.34,.34);const step=len/seg*R(.65,1.25);
      x+=Math.cos(ang)*step;y+=Math.sin(ang)*step;pts.push([x,y])}
    o.rays.push(pts);
  }
  for(let i=0;i<16;i++)o.seed.push(R(0,6.283)); /* 墨斑不規則半徑 */
  drawLcdCrack(d,o,1); /* 持久損傷層 */
  lcdFx.push(o);if(lcdFx.length>6)lcdFx.shift(); /* 閃爍層封頂 */
  return o;
}
function drawLcdCrack(ctx,o,alpha){
  const {x,y}=o;ctx.save();
  for(const st of o.v){ /* 垂直條紋: 敲擊點最濃, 向兩端漸淡 */
    if(st.up>2){const g=ctx.createLinearGradient(0,y-st.up,0,y);
      g.addColorStop(0,st.c+'00');g.addColorStop(.25,st.c);g.addColorStop(1,st.c);
      ctx.globalAlpha=st.a*alpha;ctx.fillStyle=g;ctx.fillRect(x+st.dx-st.w/2,y-st.up,st.w,st.up)}
    if(st.dn>2){const g=ctx.createLinearGradient(0,y,0,y+st.dn);
      g.addColorStop(0,st.c);g.addColorStop(.75,st.c);g.addColorStop(1,st.c+'00');
      ctx.globalAlpha=st.a*alpha;ctx.fillStyle=g;ctx.fillRect(x+st.dx-st.w/2,y,st.w,st.dn)}
  }
  for(const st of o.h){ /* 水平條紋 */
    if(st.lf>2){const g=ctx.createLinearGradient(x-st.lf,0,x,0);
      g.addColorStop(0,st.c+'00');g.addColorStop(.25,st.c);g.addColorStop(1,st.c);
      ctx.globalAlpha=st.a*alpha;ctx.fillStyle=g;ctx.fillRect(x-st.lf,y+st.dy-st.w/2,st.lf,st.w)}
    if(st.rt>2){const g=ctx.createLinearGradient(x,0,x+st.rt,0);
      g.addColorStop(0,st.c);g.addColorStop(.75,st.c);g.addColorStop(1,st.c+'00');
      ctx.globalAlpha=st.a*alpha;ctx.fillStyle=g;ctx.fillRect(x,y+st.dy-st.w/2,st.rt,st.w)}
  }
  /* 液晶滲漏墨斑: 不規則黑斑 + 觸鬚 */
  ctx.globalAlpha=.9*alpha;ctx.fillStyle='#05050d';ctx.beginPath();
  o.seed.forEach((sd,i)=>{const ang=i/o.seed.length*6.283,rr=o.blot*(.55+.45*Math.abs(Math.sin(sd*3)));
    const px=x+Math.cos(ang)*rr,py=y+Math.sin(ang)*rr*.82;
    i?ctx.lineTo(px,py):ctx.moveTo(px,py)});
  ctx.closePath();ctx.fill();
  ctx.strokeStyle='#05050d';ctx.lineCap='round';
  for(let i=0;i<6;i++){const ang=o.seed[i*2],rr=o.blot*R(1.5,2.6);
    ctx.globalAlpha=.55*alpha;ctx.lineWidth=R(1.4,3);
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+Math.cos(ang)*rr*.55,y+Math.sin(ang)*rr*.55+R(-8,8),
      x+Math.cos(ang)*rr,y+Math.sin(ang)*rr);ctx.stroke()}
  /* RGB 子像素色塊 (墨斑邊緣) */
  for(let i=0;i<14;i++){const ang=o.seed[i%o.seed.length]+i,rr=o.blot*R(.8,1.7);
    ctx.globalAlpha=R(.5,.95)*alpha;ctx.fillStyle=pick(LCD_COLORS.slice(3));
    ctx.fillRect(x+Math.cos(ang)*rr,y+Math.sin(ang)*rr*.8,R(2,7),R(1.5,4))}
  /* 放射裂線: 深色主線 + 白色高光偏移 */
  for(const pts of o.rays){
    for(const [off,col,w,a] of [[1,'#ffffff',1,.5],[0,'#101018',1.7,.78]]){
      ctx.globalAlpha=a*alpha;ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineJoin='round';
      ctx.beginPath();pts.forEach(([px,py],i)=>i?ctx.lineTo(px+off,py+off):ctx.moveTo(px+off,py+off));ctx.stroke();
    }
  }
  ctx.restore();
}
function hammerHit(p){
  toolAnimUntil=performance.now()+150;shake();flashScreen(); /* Step12: 撞擊閃屏 */
  try{if(lastPointerTouch&&navigator.vibrate)navigator.vibrate(28)}catch(err){} /* Step13: 手機敲擊震動 */
  drawBgCenter(d,RI(6,13),p.x,p.y,R(105,150),1,R(-.4,.4)); /* 裂痕 bg06~13 */
  lcdCrack(p); /* Step11: 液晶破裂條紋 */
  debris(p.x,p.y,[7,8,9,10,11],9,4.5);                        /* 碎屑 s07~11 */
  play(smashIndex(p),1); /* Smash 1-8 = s000-s007, 依落點亮度選 (exe 證據), volume=2 */
  killTermites(p.x,p.y); /* 錘殺白蟻 (exe: hammer service 呼叫 death of termites) */
}
/* 電鋸路徑+直線段 (exe 證據 LOCAL1694-1918, Step8 修正):
   原版每邏輯 tick (55ms) 取樣一次滑鼠座標, line old->new 畫直線段
   (graph_color=15 黑, graph_width=2, LOCAL1764-1776): 快速拖曳時切口是
   tick 間的直線弦、切過彎道, 這就是「一段直線」邏輯。Step7 在每個
   pointermove 畫小段, 路徑貼滑鼠曲線, 直線特性消失。
   剛按下 tick 只 old=new 不畫線 (LOCAL1751-1760), 放開後下次按下不連舊點。
   火花數 integer(7*移動距離單位), 全部生在 new 點, 偏移 Peter
   (random(-0.5),random(-0.5)) -> 螢幕左下象限; 初速 +-1 單位/tick,
   重力 vy-=0.2/tick (Peter y 上), 落到畫面底部才消失 (LOCAL788-811)。
   鋸身以 1 單位/tick 滑行落後滑鼠 (sprite 自動滑行), 直線終點領先鋸身。
   音效 s009 鋸切 loop / s008 quiet 常駐; 殺白蟻每 tick 滑鼠座標。 */
function sawTick(){
  if(!down||tool!==1)return;
  const p={x:mx,y:my};
  if(sawOld){
    d.lineCap='round';d.lineJoin='round';
    d.beginPath();d.moveTo(sawOld.x,sawOld.y);d.lineTo(p.x,p.y);
    d.lineWidth=2;d.strokeStyle='#000';d.stroke();
    const u=32*scale(),dist=Math.hypot(p.x-sawOld.x,p.y-sawOld.y);
    const n=Math.min(36,Math.floor(7*dist/u)); /* Step10: 火花數封頂 (快速拖曳原可單 tick 生數百顆) */
    for(let i=0;i<n;i++)parts.push({spark:1,img:S(RI(14,18),0),
      x:p.x+R(-16,0)*scale(),y:p.y+R(0,16)*scale(),
      vx:R(-1,1)*u,vy:R(-1,1)*u,u,l:0,m:9999});
    if(parts.length>320)parts.splice(0,parts.length-320);
  }
  sawOld=p;
  killTermites(p.x,p.y);
}
/* 機槍落點 (exe 證據): creation of hit LOCAL1197-1247:
   Xhit=mouse_x+random(dispersion)-dispersion/2-picture_width/2,
   dispersion=0.5單位 (LOCAL633), 彈孔圖 bg14-17 16px=0.5單位,
   故彈孔中心=mouse+-0.25單位=+-8px 均勻散佈, 每發皆然 (原版無第一發特例)。
   紅點: s19/s20 精靈圖中紅點像素位於 (90,85) (192x192 圖實測)。
   Step5 錨點 (36,16) 使紅點偏離滑鼠約 (+35,+45)px, 且散佈 +-15px 過大,
   故第一發看起來不打紅點。Step6: 錨點改 (90,85) 紅點對齊滑鼠,
   第一發零散佈精確打紅點 (使用者要求), 後續依原版 +-8px。 */
let gunShotCount=0;window.__shotLog=[];
function gunShot(){
  const first=gunShotCount===0;gunShotCount++;
  const p=first?{x:mx,y:my}:{x:mx+R(-8,8),y:my+R(-8,8)};
  window.__shotLog.push({x:p.x,y:p.y,first});if(window.__shotLog.length>300)window.__shotLog.shift();
  drawBgCenter(d,RI(14,17),p.x,p.y,16,1,0);                    /* 彈孔 bg14~17 原尺寸16px, 中心對齊 */
  hitsFx.push({x:p.x,y:p.y,l:0});                             /* 命中火光 s21 同落點 */
  const s=scale();
  shells.push({x:mx+(3+Math.random())*32*s,y:my+(3-Math.random())*32*s,vx:R(.6,2.6),vy:R(-3.2,-1.2),l:0}); /* Peter (3+rand,-3+rand) y上 -> 螢幕右下槍身處拋殼 */
  /* 彈殼 s22 拋出點 mouse+(3+random,-3+random) 單位 (LOCAL1254-1263) */
  if(window.__xpToolHit)__xpToolHit(mx,my,tool,'shot');
  gunShake(); /* Step14: 每發子彈打到畫面震動一下 */
  /* 槍聲由 gunLoopStart 連續 loop s010 (88.9ms), 不在此每發重播 (exe 證據) */
  killTermites(mx,my); /* 機槍以滑鼠座標殺白蟻, 在建立 hit 之前 (exe 證據) */
}
/* 火焰/泡泡槍路徑 (exe 證據 LOCAL1919-2165 + Step8 y軸修正):
   Peter 座標 y 向上、原點左下、sprite_x/y 為圖左下角。槍身在滑鼠右下、
   槍口朝左上 (s23/s26 圖面), 滑鼠是左上瞄準點。Step7 把 +y 當螢幕向下,
   槍畫到滑鼠上方、投射物往左下飛, 全反。
   生成點 Peter mouse+(3+rand(0.2), -3.4-rand(0.2)) -> 螢幕子彈圖左上角
   (mx+3.0~3.2u, my+1.4~1.6u), 早期幀內容在圖左下角正落槍口 (101,105) 附近。
   目的地: 火焰 +(-3-rand, +2+rand) Peter / 泡泡 +(-4-rand, +2.4+rand) Peter
   -> 螢幕往左上飛, 落點中心約在滑鼠附近。滑行 0.5u/tick 直線,
   phase 20 tick (1100ms) 到達事件才落地/轉站立 (幀0/19 空幀, 球長大後 splat)。
   火焰按住每 tick 生成無 recharge; 泡泡 recharge=9 tick=495ms。 */
function spawnFlame(p){if(flames.length+blobs.length+parts.length>200)return;
  const s=scale(),u=32*s;
  const sx=p.x+(3+Math.random()*.2)*u, sy=p.y+(1.4+Math.random()*.2)*u;
  flames.push({sx,sy,dx:sx-(3+Math.random())*u,dy:sy-(2+Math.random())*u,born:performance.now(),stage:0,s,tx:0,ty:0,scorchTick:-1});
}
function spawnBlob(p){if(flames.length+blobs.length+parts.length>200)return;
  const s=scale(),u=32*s;
  const sx=p.x+(3+Math.random()*.2)*u, sy=p.y+(1.4+Math.random()*.2)*u;
  blobs.push({sx,sy,dx:sx-(4+Math.random())*u,dy:sy-(2.4+Math.random())*u,born:performance.now(),c:RI(0,7),s});
}
function shootColor(){
  play(24,.9); /* obj25 Color-thrower shooting=s024 每發播一次 */
  spawnBlob({x:mx,y:my});
}
/* Phaser (exe 證據 LOCAL2166-2309, Step8 修正): 原版無 line 指令, 光束/光球
   在 s36 圖內, 紅點圖座標 (62,63), tool=(mouse-2,mouse-8) -> 錨點 (64,64)
   光球中心=滑鼠。點擊觸發 discharge=6 tick (非按住拖曳): 每 tick 隨機
   焦痕 bg27-36 以 128px 原尺寸不旋轉畫在左上角 mouse+(-1.85u,-2.05u)
   (中心約滑鼠), 殺白蟻以滑鼠座標; 發射期再點忽略, 按住不重觸發。 */
/* Step9 效能: 焦痕 bg27-36 依目前 scale 預縮放快取 (resize 時 fit() 清除),
   discharge 每 tick 直接貼整數座標, 不再即時縮放解碼。 */
let scorchCache={};
function bgScaled(idx,size){ /* Step10: 焦痕等 bg 圖依顯示尺寸預縮放快取, 1:1 貼圖 */
  size=Math.max(1,Math.round(size));
  const key=idx+'_'+size;
  if(scorchCache[key])return scorchCache[key];
  const im=IMG.bg[idx];if(!im.complete||!im.naturalWidth)return null;
  const cv=document.createElement('canvas');cv.width=cv.height=size;
  cv.getContext('2d').drawImage(im,0,0,size,size);
  scorchCache[key]=cv;return cv;
}
function scorchImg(idx){return bgScaled(idx,128*scale())}
function phaserStart(){
  const now=performance.now();
  if(now<phaserUntil)return;
  play(26,.95); /* obj27 Phaser=s026 放電開始播一次 */
  phaserUntil=now+6*TICK;
  const tickFn=()=>{
    const u=32*scale();
    const im=scorchImg(RI(27,36));
    if(im)d.drawImage(im,Math.round(mx-1.85*u),Math.round(my-2.05*u));
    killTermites(mx,my);
    if(window.__xpToolHit)__xpToolHit(mx,my,5,'move');
    if(performance.now()>=phaserUntil)clearInterval(phaserTimer);
  };
  tickFn();clearInterval(phaserTimer);phaserTimer=setInterval(tickFn,TICK);
}
function stampHit(p){
  toolAnimUntil=performance.now()+180;
  drawBgCenter(d,RI(37,48),p.x,p.y,96,1,0);                   /* 印章圖案 bg37~48 隨機 */
  play(27); /* obj28 Stamp = s027 立體聲 (exe 證據) */
  killTermites(p.x,p.y); /* 蓋章後殺白蟻 (exe 證據) */
}
function releaseTermite(p){
  if(terms.length>=120)terms.shift();
  terms.push({x:p.x,y:p.y,a:R(0,6.283),l:0,ph:RI(0,3)});
  toolAnimUntil=performance.now()+260;                         /* 手空 s40 */
  loopStart(31,.2); /* obj29 Termite sound 環境 loop (exe 證據, volume=0.2, 補回音效 s031) */
}
function washAt(q,p){
  /* Step10: 單筆圓頭粗線 (膠囊) 取代沿路徑每 10px 一個 arc fill;
     快速拖曳時原作法單次 pointermove 可做數十次全半徑填色。視覺等效 (r=46)。 */
  d.save();d.globalCompositeOperation='destination-out';
  if(Math.hypot(p.x-q.x,p.y-q.y)<1){d.beginPath();d.arc(p.x,p.y,46,0,6.283);d.fill()}
  else{d.lineCap='round';d.lineJoin='round';d.lineWidth=92;
    d.beginPath();d.moveTo(q.x,q.y);d.lineTo(p.x,p.y);d.stroke()}
  d.restore();
}
function along(q,p,step,fn){
  const n=Math.max(1,Math.ceil(Math.hypot(p.x-q.x,p.y-q.y)/step));
  for(let i=1;i<=n;i++)fn({x:q.x+(p.x-q.x)*i/n,y:q.y+(p.y-q.y)*i/n});
}
function pressStart(p){
  toolPos.x=p.x;toolPos.y=p.y; /* Step10: 按下即對齊, 槍身/鋸身不落後於效果落點 */
  if(window.__xpToolHit)__xpToolHit(p.x,p.y,tool,'start'); /* Step6: 視窗破壞/損傷累積觸發錯誤 */
  switch(tool){
    case 0:hammerHit(p);break;
    case 1:loopStop(8);loopStart(9,1);sawOld=null;clearInterval(sawTimer);sawTimer=setInterval(sawTick,TICK);break; /* 首 tick 只 old=new 不畫線 */ /* s009 loop volume=2; 靜止按住每迴圈殺蟻 */
    case 2:gunShotCount=0;window.__shotLog.length=0;gunLoopStart();gunShot();clearInterval(fireTimer);fireTimer=setInterval(gunShot,89);break; /* 射速=s010 loop 週期 88.9ms */
    case 3:play(21,.9);loopStart(22,.9);spawnFlame(p);clearInterval(flameTimer);flameTimer=setInterval(()=>spawnFlame({x:mx,y:my}),TICK);break; /* begin s021 + loop s022 loop=0; 每迴圈生成=連續火流 */
    case 4:shootColor();clearInterval(colorTimer);colorTimer=setInterval(shootColor,9*TICK);break; /* recharge=9 tick */ /* 按住連發: 原版 recharge=9 迴圈 (LOCAL2060-2084), 140ms 為迴圈率推定 */
    case 5:phaserStart();break; /* 點擊 discharge 6 tick */ /* obj27 Phaser=s026, 放電開始播一次 (exe 證據) */
    case 6:stampHit(p);break;
    case 7:releaseTermite(p);break;
    case 8:loopStart(28,.9);washAt(p,p);break; /* obj31 Sound of washing=s028 loop (exe 證據); 清洗不殺白蟻 */
  }
}
function pressMove(q,p){
  if(window.__xpToolHit)__xpToolHit(p.x,p.y,tool,'move');
  const now=performance.now();
  switch(tool){
    case 1:break; /* 電鋸直線段由 55ms tick 取樣, 不跟 pointermove */
    case 3:break; /* 火流由計時生成跟隨滑鼠, 不沿拖曳路徑補點 */
    case 4:break; /* 拖曳不沿路徑噴: 原版只依 recharge 計時連發, 方向跟隨滑鼠 */
    case 5:break; /* Phaser 無拖曳畫線, 焦痕在 discharge tick 以滑鼠座標疊加 */
    case 8:washAt(q,p);break;
  }
}
function pressEnd(){
  pendingMove=null;
  clearInterval(fireTimer);clearInterval(colorTimer);clearInterval(flameTimer);clearInterval(sawTimer);sawOld=null;
  if(tool===1){loopStop(9);loopStart(8,.55)} /* 停鋸回 quiet s008 loop 常駐 (LOCAL1825-1841) */
  if(tool===2){gunLoopStop();play(11,.9)} /* 放開: sound_stop 截斷 s010 後播餘響 s011 (LOCAL646-654) */
  if(tool===3){loopStop(22);play(23,.9)} /* obj24 Flame end=s023 (exe 證據) */
  if(tool===8)loopStop(28);
}

/* ---------- 輸入 ---------- */
const pos=e=>({x:e.clientX-deskLeft,y:e.clientY-deskTop}); /* Step10: 用 fit() 快取位置, 不每事件讀 layout */
desk.addEventListener('pointermove',e=>{
  if(activePointerId!==null&&e.pointerId!==activePointerId)return; /* Step13: 多指時只認第一指 */
  const p=pos(e);
  if(Math.hypot(p.x-mx,p.y-my)>2)lastAngle=Math.atan2(p.y-my,p.x-mx);
  mx=p.x;my=p.y;
  if(!gameMinimized&&(state==='menu'||menuPop)){const c=menuCellAt(mx,my);if(c!==hoverCell){hoverCell=c;positionFrame()}}
  /* Step10: 按住拖曳的效果處理合併到主迴圈下一幀 (一幀一次, 以直線段連接),
     高回報率滑鼠 (125-1000Hz) 不再每事件做沖洗填色/視窗命中檢查。 */
  if(!gameMinimized&&state==='play'&&down&&last)pendingMove=p;
});
desk.addEventListener('pointerdown',e=>{
  if(activePointerId!==null&&e.pointerId!==activePointerId)return; /* Step13: 忽略第二指, 防誤觸/跳點 */
  lastPointerTouch=e.pointerType==='touch';
  const p=pos(e);mx=p.x;my=p.y;
  if(gameMinimized)return; /* Step11: 最小化時桌面照常操作, 工具不作用 */
  if(menuPop){ /* 原版選單小視窗: 點工具格選工具; 再右鍵/點小視窗外關閉回遊戲 */
    if(e.button===2){closeMenuPop();return}
    const c=menuCellAt(p.x,p.y);
    if(c>=0){chooseTool(c);return}
    const r=ovRect();
    const inside=p.x>=r.left-deskLeft&&p.x<=r.right-deskLeft&&p.y>=r.top-deskTop&&p.y<=r.bottom-deskTop;
    if(!inside)closeMenuPop(); /* 點底部黃字區 (圖內非工具格) 不關閉 */
    return;
  }
  if(state==='title'){setState('menu');return}
  if(state==='desktop')return; /* 未啟動遊戲: 圖示/開始功能表/XP 右鍵選單由 xp.js 處理, 工具不作用 */
  if(state==='quit'){setState('desktop');return}
  if(state==='menu'){
    if(e.button===2){setState(tool>=0?'play':'desktop');return}
    const c=menuCellAt(p.x,p.y);if(c>=0)chooseTool(c);return;
  }
  if(state==='play'){
    if(e.button===2){openMenuPop();return} /* Step7: 右鍵跳原版選單小視窗 (bg05), 不黑屏 */
    if(e.button!==0&&e.pointerType==='mouse')return;
    try{desk.setPointerCapture(e.pointerId)}catch(err){}
    activePointerId=e.pointerId;
    down=true;last=p;pressStart(p);
  }
});
const up=e=>{if(activePointerId!==null&&e.pointerId!==activePointerId)return;
  activePointerId=null;
  if(down){
  if(pendingMove&&last){pressMove(last,pendingMove);last=pendingMove;pendingMove=null} /* 放開前補完最後一段 */
  down=false;pressEnd()}};
desk.addEventListener('pointerup',up);
desk.addEventListener('pointercancel',up);
/* Step13: iOS 手勢縮放/雙擊縮放防護 + 首次觸控解鎖音訊 */
document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('dblclick',e=>{if(isTouchUI())e.preventDefault()},{passive:false});
addEventListener('pointerdown',()=>{
  try{if(gunCtx&&gunCtx.state==='suspended')gunCtx.resume()}catch(err){}
},{once:true});
/* Step13: 原生右鍵全面封鎖改由 xp.js 全域路由處理 (依目標顯示 XP 選單) */
/* Step6: 「開始」改開 XP 開始功能表 (js/xp.js)，工具選單在功能表內/右鍵/Esc */
addEventListener('keydown',e=>{
  if(e.altKey&&e.key==='F4'&&isRunning()){e.preventDefault();closeGame();return} /* Step11: Alt+F4 關閉程式 (瀏覽器/OS 可能攔截) */
  if(gameMinimized||state==='desktop')return; /* 最小化/桌面狀態數字鍵/L 不啟動工具 */
  if(e.key==='l'||e.key==='L'){lang=lang==='en'?'cz':'en';layoutOverlay();return} /* 小視窗開著時 L 亦切 bg05/bg04 */
  if(menuPop&&e.key==='Escape'){closeMenuPop();return} /* 小視窗開著 Esc 只關小視窗, 不離開 */
  if(state==='title'){setState('menu');return}
  if(state==='quit'){setState('desktop');return}
  if(e.key==='Escape'){
    if(state==='play'){pressEnd();setState('menu')}
    else if(state==='menu')setState('desktop'); /* Step9: 離開遊戲回 XP 桌面; Step12: 破壞效果一併移除 */
    return;
  }
  const m=e.key.match(/^[1-9]$/)||e.key.match(/^F([1-9])$/);
  if(m){e.preventDefault();chooseTool(+(m[1]||e.key)-1);return}
});
/* Step8: 重開還原新桌面 — 清全部損傷/實體/計時器/loop 音 (xp.js resetDesktop 呼叫) */
function resetDamage(){
  d.clearRect(0,0,dm.width,dm.height);f.clearRect(0,0,fx.width,fx.height);fxPrev=null;
  parts=[];flames=[];blobs=[];terms=[];shells=[];hitsFx=[];lcdFx=[];
  down=false;last=null;sawOld=null;hoverCell=-1;toolAnimUntil=0;gameMinimized=false;gunShotCount=0;window.__shotLog.length=0;
  clearInterval(fireTimer);clearInterval(colorTimer);clearInterval(flameTimer);clearInterval(sawTimer);clearInterval(phaserTimer);phaserUntil=0;
  loopStopAll();document.body.classList.remove('shake','lcdhit','gunshake');clearTimeout(flashTimer);forceDraw=true;
}
quitEl.addEventListener('click',()=>setState('desktop'));

/* ---------- 主迴圈 ---------- */
function drawToolCursor(){
  if(state!=='play'||menuPop||gameMinimized)return;
  const s=scale(),now=performance.now(),anim=Math.floor(now/100); /* Step10: 動畫以時間計, 不隨更新率變速 */
  const off=(lastPointerTouch&&down)?-26:0; /* Step13: 手指遮擋, 工具精靈偏移左上, 效果落點不變 */
  const gx=toolPos.x+off,gy=toolPos.y+off; /* 跟隨位置 (Step10 指數趨近滑鼠) */
  switch(tool){
    case 0:
      if(now<toolAnimUntil)drawSpr(f,S(6,0),mx+off,my+off,34,16,s);
      else drawSpr(f,S(5,0),mx+off,my+off,86,26,s);
      break;
    case 1: /* 電鋸中心=滑鼠目的地, 鋸身滑行落後; 方向幀圖面實測:
       E pair5,SE pair4,S pair1,SW pair0,W pair7,NW pair6,N pair3鏡射,NE pair2鏡射 */
      if(down){
        const sec=((Math.round(lastAngle/(Math.PI/4))%8)+8)%8;
        const pair=[5,4,1,0,7,6,3,2][sec],flip=(sec===6||sec===7);
        const img=S(13,pair*2+(Math.floor(now/TICK)%2));
        if(flip)drawSprFlipY(f,img,gx,gy,96,96,s);else drawSpr(f,img,gx,gy,96,96,s);
      }else drawSpr(f,S(12,Math.floor(now/TICK)%2),gx,gy,96,96,s);
      break;
    case 2:drawSpr(f,down?S(20,anim%2):S(19,0),gx,gy,0,0,s);break; /* 紅點圖座標(0,0)=滑鼠, 第一發打紅點; 槍身在右下 */
    case 3:drawSpr(f,S(23,Math.floor(now/TICK)%2),gx,gy,0,0,s);break; /* 滑鼠在精靈左上角, 槍口左上/槍身右下 */
    case 4:drawSpr(f,S(26,Math.floor(now/(3*TICK))%4),gx,gy,0,0,s);break; /* delay165ms=3 tick */
    case 5:drawSpr(f,now<phaserUntil?S(36,Math.floor(now/(2*TICK))%3):S(35,0),gx,gy,64,64,s);break; /* 紅點(62,63)/光球中心=滑鼠 */
    case 6:
      if(now<toolAnimUntil)drawSpr(f,S(38,0),mx+off,my+off,47,250,s);
      else drawSpr(f,S(37,0),mx+off,my+off,47,188,s);
      break;
    case 7:
      if(now<toolAnimUntil)drawSpr(f,S(40,0),mx+off,my+off,34,38,s);
      else drawSpr(f,S(39,anim%3),mx+off,my+off,26,34,s);
      break;
    case 8:drawSpr(f,down?S(43,anim%3):S(42,0),gx,gy,64,64,s);break; /* 水球中心=滑鼠, 不跳位 */
  }
}
/* Step10: 實體陣列原地壓縮, 取代每幀 .filter 新陣列 (GC 抖動) */
function compact(arr,fn){let w=0;for(let i=0;i<arr.length;i++){const o=arr[i];if(fn(o))arr[w++]=o}arr.length=w}
function loop(ts){
  frame++;
  const nowMs=ts||performance.now();
  /* Step10 修根源 bug: 首幀 rAF timestamp 可早於同步 loop() 的 performance.now(),
     Step9 dt 為負 -> step 為負 -> dist=0 時 0/0=NaN, toolPos 永遠 NaN,
     電鋸/槍/火焰/顏料/相位/沖洗工具精靈畫在 NaN 座標不跟隨滑鼠。dt 必須夾 >=0。 */
  const dtMs=lastFrameT?Math.max(0,Math.min(100,nowMs-lastFrameT)):16.7;
  const dtT=Math.min(4,dtMs/TICK),dtF=Math.min(3,dtMs/16.667); /* dtF: 以 60fps 為基準的時間步, 高/低更新率速度一致 */
  lastFrameT=nowMs;
  /* Step10 移動跟隨 (主修): 原 1 單位/tick 滑行上限約 465px/s (scale .8),
     滑鼠快移時工具落後數百 px、要數秒才追上, 即「移動很卡頓」主因。
     改指數趨近 (時間常數 20ms) 且不低於原滑行速度: 小移保留滑行手感,
     快移約 3 幀內貼近滑鼠; 效果落點本就以滑鼠座標計, 不受影響。 */
  if(!Number.isFinite(toolPos.x)||!Number.isFinite(toolPos.y)){toolPos.x=mx;toolPos.y=my} /* 防 NaN 永久卡死 */
  {const u=32*scale(),dx=mx-toolPos.x,dy=my-toolPos.y,dist=Math.hypot(dx,dy);
   const step=Math.max(u*dtT,dist*(1-Math.exp(-dtMs/20)));
   if(dist<=step||dist<0.6){toolPos.x=mx;toolPos.y=my}else{toolPos.x+=dx/dist*step;toolPos.y+=dy/dist*step}}
  /* Step10: 按住拖曳合併處理 (pointermove 只存最新點, 一幀一次) */
  if(pendingMove&&down&&last){pressMove(last,pendingMove);last=pendingMove;pendingMove=null}
  /* Step11: 最小化時凍結實體與工具繪圖, 只清一次 fx 殘影後跳幀 */
  if(gameMinimized){
    if(forceDraw){f.clearRect(0,0,fx.width,fx.height);fxPrev={x1:0,y1:0,x2:0,y2:0};forceDraw=false;loop._key=null}
    requestAnimationFrame(loop);return;
  }
  /* Step10 閒置跳幀: 無實體且畫面無變化時不清除/重繪 fx (桌面閒置、工具靜止),
     避免每幀合成全畫面畫布層。動畫幀以 55ms 為桶, 靜止時仍會更新工具動畫。 */
  const hasFx=parts.length||flames.length||blobs.length||terms.length||shells.length||hitsFx.length||lcdFx.length;
  if(!forceDraw&&!hasFx&&state!=='title'&&state!=='menu'){
    const key=state+'|'+tool+'|'+down+'|'+menuPop+'|'+(state==='play'?Math.round(mx)+'|'+Math.round(my):'')+'|'
      +Math.round(toolPos.x)+'|'+Math.round(toolPos.y)+'|'+Math.floor(nowMs/TICK)+'|'+(nowMs<toolAnimUntil)+'|'+(nowMs<phaserUntil);
    if(key===loop._key){requestAnimationFrame(loop);return}
    loop._key=key;
  }else loop._key=null;
  forceDraw=false;
  /* Step9: 只清上一幀髒區 (首幀/resize/回桌面 fxPrev=null 時全清一次) */
  if(fxPrev)f.clearRect(fxPrev.x1-2,fxPrev.y1-2,fxPrev.x2-fxPrev.x1+4,fxPrev.y2-fxPrev.y1+4);
  else f.clearRect(0,0,fx.width,fx.height);
  fxCur=null;
  /* 兔子吉祥物 s00/s01（標題/選單散步，推定用途） */
  if(state==='title'||state==='menu'){
    for(const r of rabbits){
      r.x+=r.vx*dtF;r.ph+=dtF;
      if(r.x<40||r.x>deskW-40)r.vx*=-1;
      const hop=Math.abs(Math.sin(r.ph/7))*10;
      drawSpr(f,S(r.g,Math.floor(r.ph/5)%20),r.x,deskH-16-hop,16,32,1.6);
    }
  }
  /* 火焰: type4 往左上滑行 0.5u/tick, phase 20 tick 後轉 type5 站立:
     散開目標 Peter (rand8-4,rand8-4) 以 0.2u/tick 滑行, 到達才消失;
     每 tick 畫焦痕 bg18-21 不旋轉, 殺蟻點 bullet 左下 +(-0.75u,+0.75u) 螢幕 */
  let standingFlame=false;
  compact(flames,fl=>{
    const u=32*fl.s,age=(nowMs-fl.born)/TICK;
    if(fl.stage===0){
      if(age<20){
        const dist=Math.hypot(fl.dx-fl.sx,fl.dy-fl.sy),tr=Math.min(dist,.5*u*age);
        const x=fl.sx+(fl.dx-fl.sx)*(dist?tr/dist:1),y=fl.sy+(fl.dy-fl.sy)*(dist?tr/dist:1);
        drawSpr(f,S(24,Math.min(19,Math.floor(age))),x,y,0,0,fl.s);
        return true;
      }
      fl.stage=1;fl.born=nowMs;fl.px=fl.dx;fl.py=fl.dy;
      fl.tx=fl.dx+(Math.random()*8-4)*u;fl.ty=fl.dy-(Math.random()*8-4)*u;
      return true;
    }
    const dx=fl.tx-fl.px,dy=fl.ty-fl.py,dist=Math.hypot(dx,dy),step=.2*u*dtT;
    if(dist<=step){fl.px=fl.tx;fl.py=fl.ty}else{fl.px+=dx/dist*step;fl.py+=dy/dist*step}
    standingFlame=true;
    drawSpr(f,S(25,Math.floor(age/2)%8),fl.px,fl.py,0,0,fl.s);
    const tickN=Math.floor(age);
    if(tickN!==fl.scorchTick){fl.scorchTick=tickN;
      const im=bgScaled(RI(18,21),48*fl.s);
      if(im)d.drawImage(im,Math.round(fl.px+R(-.5,0)*u),Math.round(fl.py+51*fl.s+R(-1.5,-1)*u));
      killTermites(fl.px-.75*u,fl.py+51*fl.s+.75*u);} /* Step10: 殺蟻改每 tick 一次, 非每幀 */
    return !(dist<=step&&age>6);
  });
  /* 顏料: 往左上滑行 0.5u/tick, 20 tick 落地 blot 左上角=目的地-(1,1)u
     不旋轉 fill 換色, s025, 殺蟻點=blot 中心 */
  compact(blobs,b=>{
    const u=32*b.s,age=(nowMs-b.born)/TICK;
    if(age<20){
      const dist=Math.hypot(b.dx-b.sx,b.dy-b.sy),tr=Math.min(dist,.5*u*age);
      const x=b.sx+(b.dx-b.sx)*(dist?tr/dist:1),y=b.sy+(b.dy-b.sy)*(dist?tr/dist:1);
      drawSpr(f,S(27+b.c,Math.min(19,Math.floor(age))),x,y,0,0,b.s);
      return true;
    }
    const im=tintedSplat(RI(22,26),b.c,128*b.s);
    if(im&&im.width)d.drawImage(im,Math.round(b.dx-u),Math.round(b.dy-u));
    play(25,.85);
    killTermites(b.dx+u,b.dy+u);
    return false;
  });
  /* 命中火光 s21 */
  compact(hitsFx,h=>{h.l+=dtF;if(h.l<14){drawSpr(f,S(21,Math.floor(h.l)),h.x,h.y,8,8,1.15);return true}return false});
  /* Step11: 液晶條紋閃爍 (約 320ms 後定格為損傷層條紋) */
  compact(lcdFx,o=>{
    const age=nowMs-o.born;if(age>320)return false;
    const flick=age<70?.55:age<140?.25:age<215?.45:age<275?.18:.3; /* Step13: 條紋閃爍同步減弱 */
    fxMark(Math.max(0,o.x-130),0,Math.min(deskW,260),deskH); /* 條紋可達上下邊緣 */
    drawLcdCrack(f,o,flick);
    if(age<90){f.save();f.globalAlpha=(1-age/90)*.14;f.fillStyle='#fff';
      f.beginPath();f.arc(o.x,o.y,26+age*.55,0,6.283);f.fill();f.restore()}
    return true;
  });
  /* 彈殼 s22 翻滾落下 */
  compact(shells,sh=>{
    sh.l+=dtF;sh.vy+=.32*dtF;sh.x+=sh.vx*dtF;sh.y+=sh.vy*dtF;
    drawSpr(f,S(22,Math.floor(sh.l/3)%8),sh.x,sh.y,32,32,.8);
    if(sh.y>deskH-14&&!sh.landed){sh.landed=true;playAny([12,13,14,15,16,17,18,19,30],.5)} /* Drop of shell 1-9=s012-s019+s030(補回 obj20), random(9), volume=0.5 (exe 證據) */
    return sh.y<deskH+40&&sh.l<160;
  });
  /* 碎屑/火花 */
  compact(parts,p=>{
    if(p.spark){ /* 電鋸火花: 速度單位/tick, 重力 0.2u/tick^2, 落出底部消失 */
      p.vy+=.2*p.u*dtT;p.x+=p.vx*dtT;p.y+=p.vy*dtT;
      drawSpr(f,p.img,p.x,p.y,3,3,1.6);
      return p.y<deskH+10;
    }
    p.l+=dtF;p.vy+=.28*dtF;p.x+=p.vx*dtF;p.y+=p.vy*dtF;
    f.globalAlpha=Math.max(0,1-p.l/p.m);
    drawSpr(f,p.img,p.x,p.y,3,3,1.6);f.globalAlpha=1;
    return p.l<p.m;
  });
  /* 白蟻速度 (exe 證據 LOCAL1040-1117, type7): 每迴圈僅 random<0.05 時
     才移動到 bullet+(-0.5+random, -0.5+random) 單位 (每軸最多 16px),
     其餘時間原地啃食 (point 圖)。即走走停停, 平均速度遠低於連續爬行。
     換算 (迴圈率推定 20-50Hz): 約 10-28 px/秒。Step5 為 1.35px/幀連續
     =81px/秒, 快約 3-4 倍。改為: 停頓啃食 0.7-1.6 秒 -> 滑行至 +-16px 目標。 */
  compact(terms,t=>{
    t.l+=dtF;
    if(t.tx===undefined){t.tx=t.x;t.ty=t.y;t.pause=RI(20,70);t.moving=false}
    if(t.moving){
      const dx=t.tx-t.x,dy=t.ty-t.y,dist=Math.hypot(dx,dy);
      if(dist<1.2){t.moving=false;t.pause=RI(30,72)}
      else{t.a=Math.atan2(dy,dx);const sp=Math.min(dist,.8*dtF);t.x+=dx/dist*sp;t.y+=dy/dist*sp;t.ph+=dtF}
    }else if((t.pause-=dtF)<=0){
      t.tx=Math.max(8,Math.min(deskW-8,t.x+R(-16,16)));
      t.ty=Math.max(8,Math.min(deskH-8,t.y+R(-16,16)));
      t.moving=true;
    }
    t.dot=(t.dot||0)+dtF;if(t.dot>=7){t.dot-=7;d.fillStyle='rgba(10,10,10,.85)';d.beginPath();d.arc(t.x,t.y,R(2.2,3.8),0,6.283);d.fill()}
    const dir=Math.abs(Math.cos(t.a))>Math.abs(Math.sin(t.a))?(Math.cos(t.a)>0?0:8):(Math.sin(t.a)>0?4:12);
    drawSpr(f,S(41,dir+(Math.floor(t.ph/5))%4),t.x,t.y,16,16,1);
    return t.l<7200;
  });
  /* Step9: 環境 loop 只在狀態變化時呼叫, 不每幀 churn */
  const wantTerm=!!(terms.length&&state==='play'),wantFire=state==='play'&&standingFlame;
  if(wantTerm!==loop._term){loop._term=wantTerm;if(wantTerm)loopStart(31,.2);else loopStop(31)} /* Termite sound 環境 loop (exe 證據) */
  if(wantFire!==loop._fire){loop._fire=wantFire;if(wantFire)loopStart(20,.7);else loopStop(20)} /* obj21 Fire=s020 火災環境 loop (exe 證據) */
  drawToolCursor();
  fxPrev=fxCur||{x1:0,y1:0,x2:0,y2:0}; /* 空幀保留空髒區, 避免下幀全畫面清除 */
  requestAnimationFrame(loop);
}
function tick(){const n=new Date(),h=n.getHours();$('clk').textContent=(h<12?'上午 ':'下午 ')+((h+11)%12+1)+':'+pad(n.getMinutes(),2)} /* 繁中 XP 12 小時制 */
tick();setInterval(tick,15000);
let fitQueued=false; /* Step10: resize 合併到一幀一次, 拖曳視窗大小時不反覆複製損傷畫布 */
addEventListener('resize',()=>{if(fitQueued)return;fitQueued=true;
  requestAnimationFrame(()=>{fitQueued=false;fit()})});
fit();setState('desktop');requestAnimationFrame(loop); /* Step9: 開局先進 XP 桌面; Step10: 以 rAF 啟動迴圈, 避免同步 loop() 與首幀 timestamp 倒退 */

/* Step6: 供 js/xp.js 使用（藍屏停音效、開始功能表開工具選單、狀態查詢） */
/* Step13: 觸控工具列按鈕 (換工具/最小化/關閉/全螢幕) */
(function buildTouchBar(){
  const bar=$('touchBar');if(!bar)return;
  bar.addEventListener('pointerdown',e=>e.stopPropagation());
  bar.querySelectorAll('button').forEach(b=>{
    b.addEventListener('click',e=>{
      e.stopPropagation();
      const act=b.dataset.act;
      if(act==='menu'){if(state==='play')openMenuPop();else if(state==='title')setState('menu')}
      else if(act==='min')minimizeGame();
      else if(act==='close')closeGame();
      else if(act==='full'){
        try{
          if(document.fullscreenElement)document.exitFullscreen();
          else document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{});
        }catch(err){}
      }
    });
  });
  document.addEventListener('fullscreenchange',()=>{fit();syncTouchBar()});
})();
window.__game={setState,chooseTool,launchGame,closeGame,minimizeGame,restoreGame,isRunning,isMinimized:()=>gameMinimized,getLcdFx:()=>lcdFx.length,getDestructionClears:()=>destructionClears,isFlashing:()=>document.body.classList.contains('lcdhit'),isGunShaking:()=>document.body.classList.contains('gunshake'),getGunShakeCount:()=>gunShakeCount,isTouchUI,loopStopAll,pressEnd,resetDamage,getState:()=>state,getTool:()=>tool,getPos:()=>({mx,my,toolPos:{x:toolPos.x,y:toolPos.y}}),cancelPress:()=>{down=false;pressEnd()},openMenuPop,closeMenuPop,isMenuPop:()=>menuPop};
