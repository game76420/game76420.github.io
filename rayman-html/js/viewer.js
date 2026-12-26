(function(){
"use strict";
const{D,getDES,stateOf,frameCanvas,drawAnimBox,tileAtlas,blockAt,vigCanvas,b64bytes,desImg}=window.RAY;
const panel=document.getElementById('panel');
let tab='map',animTimer=null;
function el(html){panel.innerHTML=html;}
function download(name,blob){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
function canvasPNG(cv,name){cv.toBlob(b=>{if(b)download(name,b);else alert('匯出失敗：圖片太大');},'image/png');}
function stripPrivate(v){ // R11-55: drop engine cache keys (_img etc.)
  if(Array.isArray(v))return v.map(stripPrivate);
  if(v&&typeof v==='object'){
    if(ArrayBuffer.isView(v))return undefined;
    const o={};for(const k of Object.keys(v))if(!k.startsWith('_'))o[k]=stripPrivate(v[k]);
    return o;
  }
  return v;
}
function downloadJSON(name,obj){download(name,new Blob([JSON.stringify(stripPrivate(obj),null,2)],{type:'application/json'}));}
// display_prio by type (objinit.c), mirrors game.js
const PRIO0=new Set([30,98,204,213,236,238,245,141,158,164,181,199]);
const PRIO1=new Set([149,157,197]);
const PRIO2=new Set([11,19,21,41,45,48,57,78,79,83,90,91,92,93,94,102,110,121,135,143,146,150,161,168,170,220,221,224,234,248,123]);
const PRIO3=new Set([28,44,46,58,59,66,72,73,74,77,86,97,119,133,138,154,155,180,183,187,190,198,200,201,203,211,239,249]);
const PRIO5=new Set([7,20,96,109,111,112,246,251]);
const PRIO6=new Set([2,31,55,82,95,137,142,148,173]);
const PRIO7=new Set([4,42,88,252]);
function prioOf(o){
  const t=o[0];
  if(t===208)return o[6]===1?2:7; // allocateLandingSmoke sub0 prio7/sub1 prio2
  if(PRIO0.has(t))return 0;if(PRIO1.has(t))return 1;if(PRIO2.has(t))return 2;
  if(PRIO3.has(t))return 3;if(PRIO5.has(t))return 5;if(PRIO6.has(t))return 6;
  if(PRIO7.has(t))return 7;if(t===147)return o[7]===0?2:0;
  if(t===99)return o[5]===0?0:4;
  return 4;
}
const BLOCK_FLAGS=(()=>{const a=new Array(64).fill(0);
  a[1]=0x20;[2,4,5].forEach(t=>a[t]=0x42);[3,6,7].forEach(t=>a[t]=0xC2);
  a[8]=0x04;a[9]=0x0B;a[14]=0x03;a[15]=0x13;
  [18,20,21].forEach(t=>a[t]=0x4A);[19,22,23].forEach(t=>a[t]=0xCA);a[30]=0x0B;
  for(let t=32;t<64;t++)a[t]=0x20;return a;})(); // data.c block_flags
const BTYP={0:'empty',1:'change-dir',2:'slope',3:'slope',4:'slope',5:'slope',6:'slope',7:'slope',
  8:'damage',9:'bounce/spring',10:'water',11:'exit',12:'climb',13:'water-no-splash',
  14:'passthrough',15:'solid',16:'seed',18:'slippery slope',19:'slippery slope',
  20:'slippery slope',21:'slippery slope',22:'slippery slope',23:'slippery slope',
  24:'spikes',25:'cliff',30:'slippery'};
function blockColor(t){
  const f=BLOCK_FLAGS[t]||0;
  if(t===30)return'rgba(0,220,255,.6)'; // slippery, block_flags 0x0B
  if(f===0x4A||f===0xCA)return'rgba(120,255,120,.55)'; // slippery slope 18-23
  if(t===9)return'rgba(255,200,0,.55)';
  if(t===11)return'rgba(0,255,128,.55)';
  if(t===24||t===8)return'rgba(255,0,255,.55)';
  if(t===10||t===13)return'rgba(0,0,255,.5)';
  if(f&0x10)return'rgba(255,0,0,.45)'; // fully solid
  if(f&0x40)return'rgba(0,200,0,.45)'; // slope
  if(f&0x20)return'rgba(255,140,0,.5)';
  if(f&0x02)return'rgba(0,255,255,.45)';
  return'rgba(255,255,0,.5)';
}
// Def_Bande/Def_Sprite verbatim (screen.c init_def_bande + data.c tables):
// bands [length/divisor/drift/mode], sprites [x,y,bande]
const BANDE_INFO={
 '1_0':'type0 NbBande1 [288/2] NbSprite0',
 '1_6':'type1 NbBande4 [0/2 front,64/2,192/4,64/2] NbSprite9',
 '1_2':'type1 NbBande1 [320/2] NbSprite0 (static fond)',
 '2_1':'type0 NbBande1 [288/2] NbSprite0',
 '3_5':'type1 NbBande10 [12/6,20/4,64/2,20/4,56/6,20/4,64/2,20/4,28/6,16/8] NbSprite0',
 '3_2':'type1 NbBande1 [320/2] NbSprite0 (static fond)',
 '4_1':'type0 NbBande1 [288/2] NbSprite0 (static fond)',
 '4_7':'type0 NbBande5 [183/4 drift4 mode4,5/8,21/6,78/4,1/2] NbSprite12',
 '5_1':'type0 NbBande1 [288/2] NbSprite0'};
document.getElementById('tabs').addEventListener('click',e=>{
  if(e.target.tagName!=='BUTTON')return;
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('active',b===e.target));
  tab=e.target.dataset.tab;clearInterval(animTimer);
  ({map:showMap,des:showDES,vig:showVig,snd:showSnd,lng:showLng,files:showFiles})[tab]();
});

// ---------- map ----------
function showMap(){
  el(`<div class="row"><label>關卡 <select id="lv">${D.levels.map((l,i)=>`<option value="${i}">${l.name}（${l.world_name}）${l.w}×${l.h} 格</option>`).join('')}</select></label>
  <label><input type="checkbox" id="showObj" checked> 物件</label>
  <label><input type="checkbox" id="onlyVisible"> 僅遊戲內可見</label>
  <label><input type="checkbox" id="objPlay"> 物件動畫播放</label>
  <label><input type="checkbox" id="showBlock"> 碰撞類型</label>
  <label>調色盤 <select id="palSel"><option value="0">0</option><option value="1">1</option><option value="2">2</option></select></label>
  <label>縮放 <select id="zoom"><option value="fit" selected>符合寬度（等比）</option><option value="fitH">符合高度（等比）</option><option>0.125</option><option>0.25</option><option>0.5</option><option>1</option><option>2</option></select></label>
  <button class="vbtn" id="expPng">匯出地圖 PNG</button><button class="vbtn" id="expJson">匯出關卡 JSON</button></div>
  <div class="scroll vscroll" id="mapScroll"><canvas id="vcanvas"></canvas></div><div id="info" class="small"></div>
  <p class="small">地圖保持原始長寬比等比縮放；超出範圍可捲動或拖曳平移查看。匯出 PNG 為原始尺寸。</p>`);
  const render=()=>{
    const lv=D.levels[+document.getElementById('lv').value];
    const zv=document.getElementById('zoom').value;
    const sc=document.getElementById('mapScroll');
    const zoom=zv==='fit'?(sc.clientWidth-4)/(lv.w*16):
      zv==='fitH'?(sc.clientHeight-4)/(lv.h*16):+zv;
    const cv=document.getElementById('vcanvas');
    cv.width=lv.w*16;cv.height=lv.h*16;
    cv.style.width=(lv.w*16*zoom)+'px';cv.style.height=(lv.h*16*zoom)+'px';
    const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;
    const palI=Math.min(+document.getElementById('palSel').value,lv.palettes.length-1);
    const vig=vigCanvas(lv.vig,lv.palettes[palI],'lv'+lv.name+'p'+palI);
    if(vig)ctx.drawImage(vig.cv,0,0); // single vignette; parallax bande is not a tile repeat (R11-54)
    const atlas=tileAtlas(lv,palI);
    for(let by=0;by<lv.h;by++)for(let bx=0;bx<lv.w;bx++){
      const b=blockAt(lv,bx,by);const bi=lv.tilemap[b.tile];if(bi<0)continue;
      ctx.drawImage(atlas,(bi%32)*16,Math.floor(bi/32)*16,16,16,bx*16,by*16,16,16);
      if(document.getElementById('showBlock').checked&&b.type){
        ctx.fillStyle=blockColor(b.type); // block_flags semantics (R11-53)
        ctx.fillRect(bx*16,by*16,16,16);
        ctx.fillStyle='#000';ctx.font='9px monospace';ctx.fillText(b.type,bx*16+2,by*16+11);
      }
    }
    if(document.getElementById('showObj').checked){
      const onlyVis=document.getElementById('onlyVisible').checked;
      const playing=document.getElementById('objPlay').checked;
      const frameTick=playing?Math.floor(performance.now()/(1000/60)):0; // horloge 60Hz phase
      const ordered=lv.objects.map((o,idx)=>({o,idx})).sort((a,b)=>prioOf(b.o)-prioOf(a.o)||a.idx-b.idx);
      for(const{o}of ordered){
        if(o[1]<-1000||o[2]<-1000)continue;
        const prio=prioOf(o);
        const tf=(D.type_flags||[])[o[0]]||0;
        const pool=((tf&1)&&![219,222,221].includes(o[0]))||o[1]<=-64||o[2]<=-64||(o[0]===157&&o[7]===0); // game makeObject pool
        if(onlyVis&&(prio===0||pool))continue;
        const st=stateOf(lv.world,o[4],o[5],o[6]);if(!st)continue;
        const flip=[175,229,230,250].includes(o[0])?(o[7]&1)===1:(o[0]===184||o[0]===226);
        const g=getDES(lv.world,o[3]);
        const frames=g&&g.des.anims[st.anim]?g.des.anims[st.anim].frames:1;
        const spd=st.animSpeed&15;
        let fr=0;
        if(playing&&spd!==0){fr=Math.floor(frameTick/spd)%frames;
          if(st.flags&16)fr=frames-1-fr;} // reverse; speed0 frozen
        ctx.save();
        if(prio===0||pool)ctx.globalAlpha=0.35; // not drawn in game
        drawAnimBox(ctx,lv.world,o[3],st.anim,fr,o[1],o[2],o[8],lv.palettes[palI],'lv'+lv.name+'p'+palI,flip);
        ctx.restore();
        if(document.getElementById('showBlock').checked){
          ctx.strokeStyle='rgba(255,255,0,.8)';ctx.fillStyle='#ff0';ctx.font='8px monospace';
          if(o[15]<253){ // GET_OBJ_ZDC: COLL_BOX_SPRITE layer o[15] (frame rect approx)
            const a=g&&g.des.anims[st.anim];const frr=a&&a.fr[Math.min(fr,a.fr.length-1)];
            if(frr)ctx.strokeRect(flip?o[1]+2*o[8]-frr[0]-frr[2]:o[1]+frr[0],o[2]+frr[1],frr[2],frr[3]);
            ctx.fillText('ZDC sprite-layer'+o[15],o[1],o[2]-2);
          }else{const zd=(D.type_zdc||[])[o[0]];
            if(zd&&zd[1]>0){for(let zi=0;zi<zd[1];zi++){const z=D.zdc_boxes[zd[0]+zi];if(!z)continue;
              const bx=flip?o[1]+2*o[8]-z[0]-z[2]:o[1]+z[0]; // flip mirror; sprite-relative (flags&2) approx
              ctx.strokeRect(bx,o[2]+z[1],z[2],z[3]);}
              ctx.fillText('ZDC t'+o[0]+' hit'+o[15],o[1],o[2]-2);}}}
      }
    }
    const typeCount={};
    lv.objects.forEach(o=>{const n=D.obj_types[o[0]]||o[0];typeCount[n]=(typeCount[n]||0)+1;});
    const statsHtml=
      `${lv.name}：${lv.w}×${lv.h} 格（${lv.w*16}×${lv.h*16}px）、tile ${lv.tile_count}（不透明 ${lv.opaque}）、物件 ${lv.objects.length}、背景 VIGNET #${lv.vig}、fond ${lv.fond}（${BANDE_INFO[lv.world+'_'+lv.fond]||'未知'}）、scroll_fond ${lv.scroll_fond}（${BANDE_INFO[lv.world+'_'+lv.scroll_fond]||'未知'}）、scroll_sprites DES ${lv.scroll_sprites}（diff 模式繪製）、last_pal ${lv.last_pal}<br>碰撞圖例：紅=fully-solid 綠=slope 淺綠=slippery-slope 青藍=slippery(30) 橘=change-dir 青=passthrough 黃=bounce/spring 綠亮=exit 洋紅=damage/spikes 藍=water（block_flags 見 BTYP）<br>`+
      Object.entries(typeCount).map(([k,v])=>`${k}×${v}`).join('、');
    const infoEl=document.getElementById('info');infoEl.dataset.stats=statsHtml;infoEl.innerHTML=statsHtml;
    if(window._selObj!==undefined&&lv.objects[window._selObj]){const so=lv.objects[window._selObj];
      ctx.strokeStyle='#ffd24d';ctx.lineWidth=2;ctx.strokeRect(so[1]+so[8]-24,so[2]+so[9]-24,48,48);}
    cv.onclick=e=>{
      const r=cv.getBoundingClientRect();
      const x=(e.clientX-r.left)/r.width*cv.width,y=(e.clientY-r.top)/r.height*cv.height;
      const near=lv.objects.map((o,i)=>({o,i,d:o[1]<-1000?1e9:Math.hypot(o[1]+o[8]-x,o[2]+o[9]-y)})).sort((a,b)=>a.d-b.d)[0];
      if(near&&near.d<Math.max(24,80*zoom)){window._selObj=near.i;
        const o=near.o;
        const CMD=['GO_LEFT','GO_RIGHT','GO_WAIT','GO_UP','GO_DOWN','GO_SUBSTATE','GO_SKIP','GO_ADD','GO_STATE','GO_PREPARELOOP','GO_DOLOOP','GO_LABEL','GO_GOTO','GO_GOSUB','GO_RETURN','GO_BRANCHTRUE','GO_BRANCHFALSE','GO_TEST','GO_SETTEST','GO_WAITSTATE','GO_SPEED','GO_X','GO_Y','RESERVED_SKIP','RESERVED_GOTO','RESERVED_GOSUB','RESERVED_GOTOT','RESERVED_GOTOF','RESERVED_SKIPT','RESERVED_SKIPF','GO_NOP','GO_SKIPTRUE','GO_SKIPFALSE','INVALID']; // 111 types.h
        const FLAGN=['always','balle','no_collision','hurts_rayman','keep_active','has_detect_zone','boss','boss2','keep_linked','collectible','fast_bump','ray_dist_multispr','move_x','move_y','special_platform','read_cmd','check_tile','fall_in_water','blocks_ray','can_jump','do_not_check_ray_collision','kill_if_outside','uturn_on_block','increase_speed_x','poing_collision_snd','die_in_water','stop_moving_up','switch_off','link_requires_gendoor','no_link']; // 112 types.h (bit6/11 approx)
        const tf=(D.type_flags||[])[o[0]]||0;
        const flags=FLAGN.map((n,i)=>n&&((tf>>>i)&1)?n:null).filter(Boolean).join(' ');
        const zdc=(D.type_zdc||[])[o[0]]||[0,0];
        const cmds=(o[17]||[]).map(c=>CMD[c[0]]+(c.length>1?'('+c.slice(1).join(',')+')':'')).join(' ');
        document.getElementById('info').innerHTML=document.getElementById('info').dataset.stats+'<br>'+`物件 #${near.i} ${D.obj_types[o[0]]||o[0]} 位置 (${o[1]},${o[2]}) DES ${o[3]} ETA ${o[4]} etat ${o[5]}/${o[6]} HP ${o[7]} offsetBX/BY/HY ${o[8]}/${o[9]}/${o[10]} follow ${o[11]} link ${o[12]} 指令長度 ${o[13]} 初始command ${o[14]} hitSprite ${o[15]} flags1 ${o[16]}<br>`+
        `typeFlags(0x${tf.toString(16)}): ${flags||'(none)'} · ZDC index ${zdc[0]} count ${zdc[1]}<br>`+
        `指令碼: ${cmds||'(none)'}`;
      }
    };
  };
  ['lv','showObj','showBlock','zoom','palSel','onlyVisible','objPlay'].forEach(id=>document.getElementById(id).addEventListener('change',render));
  clearInterval(animTimer);
  animTimer=setInterval(()=>{if(tab==='map'&&document.getElementById('objPlay')&&document.getElementById('objPlay').checked)render();},100);
  document.getElementById('expPng').onclick=()=>{const lv=D.levels[+document.getElementById('lv').value];canvasPNG(document.getElementById('vcanvas'),'rayman-'+lv.folder+'-'+lv.file.replace('.LEV','')+'-map.png');};
  document.getElementById('expJson').onclick=()=>{
    const lv=D.levels[+document.getElementById('lv').value];
    downloadJSON(lv.folder+'-'+lv.file+'.json',lv); // full level incl blocks/tiles
  };
  render();
  enableDragPan(document.getElementById('mapScroll'));
}

// ---------- DES ----------
function desList(){
  const out=[];
  D.allfix.des.forEach((d,i)=>out.push({label:`ALLFIX DES ${i+1}`,world:1,idx:i+1,des:d}));
  D.worlds.forEach((w,wi)=>w.des.forEach((d,i)=>out.push({label:`${w.wld} DES ${i+8}（world #${i}）${d.animated?'':' 非動畫/捲動'}`,world:wi+1,idx:i+8,des:d})));
  out.push({label:'BRAY.DAT 大雷曼',world:1,idx:-1,des:D.bray.des[0]});
  return out;
}
function showDES(){
  const list=desList();
  el(`<div class="row"><input type="search" id="q" placeholder="搜尋 DES（例 ALLFIX、RAY1）">
  <select id="desSel">${list.map((d,i)=>`<option value="${i}">${d.label} · 精靈 ${d.des.sprites.length} · 動畫 ${d.des.anims.length}</option>`).join('')}</select>
  <label>調色盤關卡 <select id="palLv">${D.levels.map((l,i)=>`<option value="${i}">${l.name}</option>`).join('')}</select></label></div>
  <div class="row"><label>動畫 <select id="animSel"></select></label>
  <button class="vbtn" id="playBtn">暫停</button>
  <label>幀 <input type="range" id="frameRange" min="0" max="0" value="0"> <span id="frameNum">0</span></label>
  <label>ETA anim_speed <select id="speedSel"></select></label>
  <label>放大 <select id="zoom"><option>1</option><option>2</option><option selected>3</option><option>4</option><option>5</option><option>8</option></select></label>
  <label>調色盤 <select id="palVar"><option value="0">0</option><option value="1">1</option><option value="2">2</option></select></label>
  <button class="vbtn" id="expPng">匯出幀 PNG</button><button class="vbtn" id="expSheet">匯出精靈表 PNG</button>
  <button class="vbtn" id="expJson">匯出 DES JSON</button></div>
  <div class="scroll vscroll" id="desScroll"><canvas id="vcanvas" width="240" height="240"></canvas></div><div id="info" class="small"></div>
  <div class="scroll" id="spriteTable"></div>`);
  let playing=true,frame=0;
  const cur=()=>list[+document.getElementById('desSel').value];
  const pal=()=>D.levels[+document.getElementById('palLv').value].palettes[+document.getElementById('palVar').value];
  function fillAnims(){
    const d=cur();
    document.getElementById('animSel').innerHTML=d.des.anims.length?
      d.des.anims.map((a,i)=>`<option value="${i}">動畫 ${i} · ${a.frames} 幀 · ${a.layers} 圖層</option>`).join(''):
      '<option value="-1">（無動畫，字體精靈）</option>';
    frame=0;draw();
    document.getElementById('spriteTable').innerHTML=
      `<table><tr><th>#</th><th>id</th><th>offset_in_atlas</th><th>outer w×h</th><th>inner w×h</th><th>sprite_pos (low/high)</th><th>color (low/high)</th><th>flags</th></tr>`+
      d.des.sprites.map((s,i)=>`<tr><td>${i}</td><td>${s[1]}</td><td>${s[0]}</td><td>${s[2]}×${s[3]}</td><td>${s[4]}×${s[5]}</td><td>${s[6]|(s[7]<<4)} (${s[6]}/${s[7]})</td><td>${s[8]|(s[9]<<4)} (${s[8]}/${s[9]})</td><td>${s[10]}</td></tr>`).join('')+'</table>';
    fillSpeeds();
  }
  function draw(){
    const d=cur();const cv=document.getElementById('vcanvas');const ctx=cv.getContext('2d');
    ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,cv.width,cv.height);
    const ai=+document.getElementById('animSel').value;
    const zoom=+document.getElementById('zoom').value;
    if(ai>=0&&d.des.anims[ai]){
      const a=d.des.anims[ai];
      document.getElementById('frameRange').max=a.frames-1;
      frame=Math.min(frame,a.frames-1);
      document.getElementById('frameRange').value=frame;
      document.getElementById('frameNum').textContent=frame+' / '+(a.frames-1);
      const g=d.idx===-1?{id:'bray',des:d.des}:getDES(d.world,d.idx);
      const f=frameCanvas(g.id,g.des,ai,frame,pal(),'viewer'+document.getElementById('palLv').value+'-'+document.getElementById('palVar').value,false);
      if(f){cv.width=f.cv.width*zoom;cv.height=f.cv.height*zoom;
        cv.style.width=cv.width+'px';cv.style.height=cv.height+'px';
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(f.cv,0,0,f.cv.width*zoom,f.cv.height*zoom);
        ctx.strokeStyle='rgba(255,210,77,.9)';ctx.lineWidth=1;
        ctx.strokeRect(f.cropX*zoom+.5,f.cropY*zoom+.5,f.w*zoom-1,f.h*zoom-1); // fr 框
        ctx.strokeStyle='rgba(0,255,255,.9)';
        ctx.beginPath();ctx.moveTo(-f.ox*zoom-4,-f.oy*zoom+.5);ctx.lineTo(-f.ox*zoom+4,-f.oy*zoom+.5);
        ctx.moveTo(-f.ox*zoom+.5,-f.oy*zoom-4);ctx.lineTo(-f.ox*zoom+.5,-f.oy*zoom+4);ctx.stroke();} // 原點
      const frr=a.fr[Math.min(frame,a.fr.length-1)]||[0,0,0,0];
      document.getElementById('info').textContent=`${d.label} 動畫 ${ai}：${a.frames} 幀、${a.layers} 圖層、layers_per_frame高位(speedx欄) ${a.speedx}（horloge_index-1，非幀速）、fr [${frr.join(',')}] offset ${f?f.ox+','+f.oy:'-'}`;
    }else{
      // font sprites sheet
      const cols=10,cell=Math.max(36,...d.des.sprites.map(s=>Math.max(s[2],s[3]))+2);
      cv.width=cols*cell*zoom;cv.height=Math.ceil(d.des.sprites.length/cols)*cell*zoom; // 整數 zoom
      cv.style.width=cv.width+'px';cv.style.height=cv.height+'px';
      const img=desImg(d.des);
      d.des.sprites.forEach((s,i)=>{
        const ox=(i%cols)*cell,oy=Math.floor(i/cols)*cell;
        for(let y=0;y<s[3];y++)for(let x=0;x<s[2];x++){
          const v=img[s[0]+y*s[2]+x];if(!v||(d.des.animated&&v>=160))continue; // RLE run vs diff
          const c=pal()[v];ctx.fillStyle=`rgb(${c[0]},${c[1]},${c[2]})`;
          ctx.fillRect((ox+x)*zoom,(oy+y)*zoom,zoom,zoom);
        }
      });
      document.getElementById('info').textContent=`${d.label}：無動畫，共 ${d.des.sprites.length} 個精靈（字體）`;
    }
  }
  function fillSpeeds(){ // reverse-lookup ETA anim_speed, deduped by ETA state
    const d=cur();const ai=+document.getElementById('animSel').value;
    const counts={},seen=new Set();
    const add=(key,st)=>{
      if(!st||st.anim!==ai||seen.has(key))return;seen.add(key);
      const spd=st.animSpeed&15,rev=(st.flags&16)?1:0;
      const k=spd+'|'+rev;
      counts[k]=counts[k]||{spd,rev,n:0,raw:new Set()};
      counts[k].n++;counts[k].raw.add(st.animSpeed);
    };
    if(d.idx===-1){ // BRAY eta
      (D.bray.eta||[]).forEach((eta,ei)=>eta.forEach((main,mi)=>main.forEach((st,si)=>
        add('bray'+ei+'/'+mi+'/'+si,st&&{anim:st[2],animSpeed:st[5],flags:st[8]}))));
    }else{
      for(const lv of D.levels)for(const o of lv.objects){
        if(o[3]!==d.idx)continue;
        if(d.idx>7&&lv.world!==d.world)continue; // ALLFIX DES cross-world
        for(let main=0;main<8;main++)for(let sub=0;sub<64;sub++)
          add(lv.world+'/'+o[4]+'/'+main+'/'+sub,stateOf(lv.world,o[4],main,sub));
      }
    }
    const list=Object.values(counts).sort((a,b)=>b.n-a.n);
    const sel=document.getElementById('speedSel');
    sel.innerHTML=list.length?list.map(c=>
      `<option value="${c.spd}" data-rev="${c.rev}">${c.spd===0?'0（凍結）':c.spd}${c.rev?' rev':''}（${c.n} 個 ETA 狀態，anim_speed byte ${[...c.raw].join('/')}）</option>`).join(''):
      '<option value="4">無 ETA 引用（預設 4）</option>';
  }
  clearInterval(animTimer);
  const tickDes=()=>{
    if(tab!=='des')return;
    const sel=document.getElementById('speedSel');
    const spd=sel?+sel.value:4;
    animTimer=setTimeout(tickDes,Math.max(1,spd)*1000/60);
    if(!playing||spd===0)return; // speed0 = DO_ANIM 不進幀
    const d=cur();const ai=+document.getElementById('animSel').value;
    const rev=sel&&sel.selectedOptions[0]&&sel.selectedOptions[0].dataset.rev==='1';
    if(ai>=0&&d.des.anims[ai]){const n=d.des.anims[ai].frames;
      frame=rev?(frame-1+n)%n:(frame+1)%n;draw();}
  };
  animTimer=setTimeout(tickDes,67);
  document.getElementById('desSel').onchange=fillAnims;
  document.getElementById('palLv').onchange=draw;
  document.getElementById('palVar').onchange=draw;
  document.getElementById('animSel').onchange=()=>{frame=0;fillSpeeds();draw();};
  document.getElementById('zoom').onchange=draw;
  document.getElementById('frameRange').oninput=e=>{frame=+e.target.value;playing=false;draw();};
  document.getElementById('playBtn').onclick=e=>{playing=!playing;e.target.textContent=playing?'暫停':'播放';};
  document.getElementById('q').oninput=e=>{
    const q=e.target.value.toLowerCase();
    const sel=document.getElementById('desSel');
    let n=0;[...sel.options].forEach(o=>{o.hidden=q&&!o.textContent.toLowerCase().includes(q);if(!o.hidden)n++;});
    document.getElementById('info').textContent=q?(n?`符合 ${n} 個 DES，請從下拉選單選擇`:'無符合的 DES'):'';
  };
  document.getElementById('expPng').onclick=()=>{
    const d=cur();const ai=+document.getElementById('animSel').value;
    if(ai>=0&&d.des.anims[ai]){
      const g=d.idx===-1?{id:'bray',des:d.des}:getDES(d.world,d.idx);
      const f=frameCanvas(g.id,g.des,ai,frame,pal(),'viewer'+document.getElementById('palLv').value+'-'+document.getElementById('palVar').value,false);
      if(f){const crop=document.createElement('canvas');crop.width=f.w;crop.height=f.h; // 115 crop to fr box, no 16px margin
        crop.getContext('2d').drawImage(f.cv,f.cropX,f.cropY,f.w,f.h,0,0,f.w,f.h);canvasPNG(crop,'rayman-frame.png');return;}
    }
    canvasPNG(document.getElementById('vcanvas'),'rayman-frame.png');
  };
  document.getElementById('expSheet').onclick=()=>{
    const d=cur();const cols=16;
    const cell=Math.max(16,...d.des.sprites.map(s=>Math.max(s[2],s[3])));
    const cv=document.createElement('canvas');cv.width=cols*cell;
    cv.height=Math.ceil(d.des.sprites.length/cols)*cell;
    const ctx=cv.getContext('2d');const img=desImg(d.des);
    ctx.strokeStyle='#456';ctx.fillStyle='#ffd24d';ctx.font='9px monospace';
    d.des.sprites.forEach((s,i)=>{
      const ox=(i%cols)*cell,oy=Math.floor(i/cols)*cell;
      ctx.strokeRect(ox,oy,cell,cell);ctx.fillText(i,ox+2,oy+9);
      ctx.strokeStyle='#0cc';ctx.strokeRect(ox+.5,oy+.5,Math.max(1,s[4]-1),Math.max(1,s[5]-1));ctx.strokeStyle='#456'; // inner 框
      for(let y=0;y<s[3]&&y<cell;y++)for(let x=0;x<s[2]&&x<cell;x++){
        const v=img[s[0]+y*s[2]+x];if(!v||(d.des.animated&&v>=160))continue; // RLE run vs diff
        const c=pal()[v];ctx.fillStyle=`rgb(${c[0]},${c[1]},${c[2]})`;ctx.fillRect(ox+x,oy+y,1,1);
      }
    });
    canvasPNG(cv,'rayman-'+d.label.replace(/[^A-Za-z0-9]+/g,'-')+'-sprites.png');
  };
  document.getElementById('expJson').onclick=()=>{
    const d=cur();const{img,...rest}=d.des;
    const pad=img.endsWith('==')?2:img.endsWith('=')?1:0;
    downloadJSON('des-'+d.label.replace(/[^A-Za-z0-9]+/g,'-')+'.json',
      {label:d.label,imgBytes:img.length*3/4-pad,...rest}); // anims keep lays
  };
  fillAnims();
  enableDragPan(document.getElementById('desScroll'));
}

// ---------- vignette ----------
function showVig(){
  el(`<div class="row"><select id="vigSel">${D.vignettes.map(v=>`<option value="${v.i}">VIGNET #${v.i} · ${v.w}×${v.h} · offset ${v.off} · ${v.size} bytes</option>`).join('')}</select>
  <button class="vbtn" id="expPng">匯出 PNG</button></div>
  <label>縮放 <select id="vigZoom"><option value="0">符合寬度（等比）</option><option value="1">1× 原尺寸</option><option value="2">2×</option></select></label>
  <div class="scroll vscroll" id="vigScroll"><img id="vigImg" style="image-rendering:pixelated"></div>
  <p class="small">PCX 8-bit，XOR 解碼後以 PCX 自帶調色盤顯示；遊戲內背景改用各關 LEV 調色盤（索引 ≥160 區）。</p>`);
  const upd=()=>{const img=document.getElementById('vigImg');
    const v=D.vignettes.find(q=>q.i===+document.getElementById('vigSel').value)||D.vignettes[0];
    img.onerror=()=>{img.alt='圖片載入失敗 vig'+v.i;};img.src='image/vig'+v.i+'.png';
    const z=+document.getElementById('vigZoom').value;
    if(z===0){img.style.width='100%';img.style.height='auto';}
    else{img.style.width=(v.w*z)+'px';img.style.height=(v.h*z)+'px';}};
  document.getElementById('vigSel').onchange=upd;
  document.getElementById('vigZoom').onchange=upd;upd();
  enableDragPan(document.getElementById('vigScroll'));
  document.getElementById('expPng').onclick=()=>{
    const a=document.createElement('a');
    a.href='image/vig'+document.getElementById('vigSel').value+'.png';
    a.download='vig'+document.getElementById('vigSel').value+'.png';a.click();
  };
}

// ---------- sound ----------
const HARD_SND=[[0,255,127],[53,15,80],[53,0,90],[53,255,90],[60,255,127],[53,5,115],[55,3,50],[53,255,80],[53,8,55],[53,12,50],[53,255,80],[72,6,90],[53,8,60],[65,1,60],[53,7,80],[58,13,80],[54,4,80],[53,31,80],[55,30,80],[62,16,80],[55,21,65],[53,22,80],[49,23,80],[60,25,60],[55,24,75],[53,76,80],[53,255,80],[56,255,80],[53,71,60],[53,72,65],[53,73,80],[53,74,80],[60,75,80],[60,255,127],[53,104,45],[55,79,60],[54,80,60],[57,81,60],[53,255,80],[53,255,80],[53,26,80],[53,85,60],[53,93,40],[53,87,80],[53,88,80],[53,89,100],[53,90,80],[53,91,60],[53,92,80],[53,70,70],[56,27,80],[51,5,80],[57,96,80],[53,1,90],[56,86,80],[60,39,80],[65,39,80],[70,39,80],[53,21,50],[53,22,60],[53,32,30],[53,33,60],[53,106,80],[53,99,80],[53,107,80],[53,107,80],[53,73,80],[53,84,70],[53,12,40],[53,11,70],[58,94,80],[51,95,127],[53,96,80],[60,255,127],[53,255,80],[53,105,45],[53,97,80],[53,95,95],[53,21,80],[53,22,80],[53,82,80],[53,255,80],[53,84,80],[53,51,95],[54,52,70],[53,70,80],[53,71,40],[53,72,60],[56,73,127],[53,74,80],[53,75,80],[53,61,80],[53,62,60],[53,54,80],[53,55,50],[48,56,127],[53,77,80],[53,78,115],[53,79,100],[53,50,45],[53,80,115],[53,255,80],[53,255,80],[53,255,80],[53,97,127],[53,98,80],[53,99,80],[55,100,80],[53,101,80],[53,102,80],[53,71,70],[55,70,70],[49,71,70],[53,103,80],[53,75,115],[50,94,127],[51,72,80],[53,73,80],[57,255,80],[53,75,120],[55,76,127],[53,77,110],[53,78,80],[53,80,80],[56,79,55],[55,81,80],[63,82,55],[53,255,80],[62,84,45],[57,85,80],[60,86,80],[53,87,90],[53,88,127],[53,255,80],[53,19,37],[53,15,65],[53,36,90],[53,34,80],[53,35,80],[53,98,45],[55,98,45],[53,255,80],[53,73,80],[50,74,80],[65,75,80],[53,103,100],[55,76,30],[59,77,40],[53,255,80],[53,79,80],[53,255,80],[53,81,80],[53,255,80],[61,83,120],[53,84,45],[53,85,80],[53,86,80],[53,51,95],[53,87,80],[53,88,80],[53,89,85],[53,90,55],[60,72,70],[60,72,70],[53,73,80],[60,51,70],[53,255,80],[53,63,110],[53,76,80],[53,77,55],[53,78,80],[53,79,80],[53,80,80],[50,255,80],[53,82,80],[55,83,80],[48,84,90],[46,85,80],[50,255,80],[53,86,80],[53,70,40],[53,71,40],[53,72,80],[53,73,80],[53,74,55],[53,75,80],[53,76,80],[53,77,80],[53,78,100],[53,79,127],[53,80,80],[53,81,80],[50,37,65],[53,38,60],[53,11,80],[37,104,30],[60,255,127],[53,8,80],[53,100,80],[56,1,80],[53,53,50],[53,60,45],[53,76,80],[53,98,100],[53,41,40],[53,57,80],[53,40,100],[60,39,105],[53,98,80],[53,255,80],[53,255,80],[53,255,80],[53,76,127],[60,96,80],[53,42,80],[53,255,80],[53,43,80],[53,255,80],[46,90,90],[53,92,80],[53,95,40],[53,94,50],[53,94,80],[53,82,80],[53,83,80],[50,84,70],[52,77,80],[56,74,80],[50,74,80],[53,90,80],[53,89,80],[53,85,80],[48,86,80],[53,87,80],[57,88,80],[50,76,80],[60,255,127],[60,255,127],[53,51,127],[60,25,60],[65,21,50],[65,22,60],[53,93,55],[53,94,127],[53,94,127],[53,92,40],[55,95,127],[53,55,80],[70,97,55],[60,97,50],[60,103,80],[58,101,80],[53,102,80],[53,19,80],[60,255,127],[60,255,127]];
const SND_FLAGS=[7,3,27,7,7,3,27,3,3,7,7,7,7,7,7,7,7,3,3,7,3,3,3,15,7,7,7,3,3,3,3,15,11,7,3,7,7,7,7,7,7,7,7,3,7,3,7,7,27,7,7,3,7,7,7,7,7,7,7,3,3,3,3,3,3,3,3,3,7,7,11,11,3,7,3,3,11,7,3,3,7,7,7,7,0,7,7,7,15,7,31,7,7,3,3,3,3,3,3,27,3,7,3,7,7,7,7,7,7,7,7,7,7,3,27,3,3,3,7,15,7,7,7,7,7,27,3,7,27,7,7,7,7,7,7,11,3,11,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,3,3,3,3,3,3,3,3,3,7,7,7,7,7,15,7,27,7,7,3,3,3,3,7,3,3,3,3,3,3,7,3,7,3,7,3,3,3,3,4,4,7,3,7,7,3,7,7,27,7,3,0,31,7,7,3,7,7,7,3,7,7,3,7,7,7,3,7,27,31,3,3,3,3,3,3,3,3,3,7,3,3,3,7,7,7,15,3,3,7,7,4,27,4,7,7,7,3,3,3,3,7,7];
const FRAME_SND=[0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,20,28,0,1,2,0,0,0,34,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,2,0,0,0,0,0,30,15,0,2,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,10,0,0,0,0,0,30,54,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,30,60,0,60,40,0,0,0,0,0,0,0,20,0,60,1,0,0,0,0,9,0,0,0,0,0,0,0,0,0,10,0,11,0,0,0,0,31,25,30,0,0,0,0,0,0,40,0,75,0,0,0,50,0,0,0,0,0,0,0,0,0,80,0,0,0,0,0,0,60,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,12,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,30,0,0,0,0,0,0,0,45,0,0,0,0,0,0,0,0,0,0,0,15,70,0,0,0,0,0,0,0,0,0,0,7,20,0,0,0,0];
const FRAME_SND_BIS=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,65,0,0,0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,35,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,21,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,29,15,0,0,0,0,0,0,0,0,0,0,0,20,0,0,0,0];
const BANK_TO_USE=[0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,1,1,0,0,1,0,1,0,0,0,0,0,0,0,1,1,1,1,1,1,0,0,1,1,1,1,1,1,1,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,1,1,1,1,1,1,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,0,0,0,1,0,1,0,1,1,1,1,0,1,0,0,1,1,1,1,1,0,0,1,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,0,0,0,1,1,0,1,1,1,1,1,1,1,0,1,1]; // data.c bank_to_use[256] (0=fixe,1=world)
const SND_BIS_V=(()=>{const a=new Array(256).fill(0);a[42]=42;a[56]=56;a[120]=120;a[137]=137;a[199]=199;a[238]=238;a[239]=23;a[251]=70;return a;})();
function showSnd(){
  el(`<div class="row"><input type="search" id="sndQ" placeholder="搜尋 prog 編號／檔名"></div><p class="small">SNDH8B.DAT（128 槽表頭）＋ SNDD8B.DAT：共 ${D.sounds.length} 個非空音效，8-bit unsigned mono，取樣率 11025 Hz。
  注意：下表「編號」是音效庫 prog 槽位；遊戲事件的音效 ID 經 hard_sound_table（note/prog/volume）映射到 prog，ID≠檔名編號（第三輪修正，映射表見 ROUND3_REPORT.md）。點播放試聽，或下載 WAV。</p>
  <p class="small">prog=255（無聲）ID：${HARD_SND.map((h,id)=>h[1]===255?id:null).filter(x=>x!==null).join('、')}。tone 欄位未匯出（hard_sound_table 只匯 note/prog/volume）。試聽音量套 PlaySnd_old 公式 (Volume_Snd=114 × hard.volume &gt;&gt;7)/127，並依 frame_snd 延遲、bis 串接試播。</p>
  <div class="scroll"><table><tr><th>prog 編號</th><th>offset</th><th>大小</th><th>loop</th><th>試聽</th><th>下載</th></tr>
  ${D.sounds.map(s=>{
    const refs=HARD_SND.map((h,id)=>({h,id})).filter(q=>q.h[1]===s.i);
    const refHtml=refs.length?refs.map(q=>`<button class="vbtn" data-audition="${q.id}" data-prog="${s.i}">ID ${q.id} note${q.h[0]} vol${q.h[2]} bank${BANK_TO_USE[q.id]} flags${SND_FLAGS[q.id]} frame${FRAME_SND[q.id]} bis${SND_BIS_V[q.id]}/${FRAME_SND_BIS[q.id]}</button>`).join(' '):'（無 hard 表引用）';
    return `<tr data-snd="${s.i} ${s.file}"><td>${s.i}</td><td>${s.off}</td><td>${s.size}</td><td>${s.loop_len?('start '+s.loop_start+' len '+s.loop_len):'—'}</td>
  <td><audio controls preload="none" src="sound/${s.file}"></audio><br>${refHtml}</td>
  <td><a href="sound/${s.file}" download>${s.file}</a></td></tr>`;}).join('')}</table></div>`);
  const audition=(id)=>{
    const prog=HARD_SND[id][1];if(prog===255)return;
    const snd=D.sounds.find(q=>q.i===prog);if(!snd)return;
    const note=HARD_SND[id][0];
    const rate=note===60?1:Math.pow(2,(note-54.5)/12); // hifi.c pitch base
    const a=new Audio('sound/'+snd.file);a.playbackRate=rate;
    a.volume=Math.min(1,((114*HARD_SND[id][2])>>7)/127); // PlaySnd_old volume
    if(snd.loop_len)a.addEventListener('timeupdate',()=>{
      const end=(snd.loop_start+snd.loop_len)/11025;
      if(a.currentTime>=end)a.currentTime=snd.loop_start/11025;});
    a.play();
    if(SND_BIS_V[id])setTimeout(()=>audition(SND_BIS_V[id]),(FRAME_SND_BIS[id]||0)*1000/60);
  };
  panel.querySelectorAll('[data-audition]').forEach(b=>b.onclick=()=>{
    const id=+b.dataset.audition;
    setTimeout(()=>audition(id),(FRAME_SND[id]||0)*1000/60); // pile frame_snd delay
  });
  document.querySelectorAll('audio').forEach(a=>{
    const tr=a.closest('tr');const s=D.sounds.find(q=>String(q.i)===tr.dataset.snd.split(' ')[0]);
    if(s&&s.loop_len)a.addEventListener('timeupdate',()=>{const end=(s.loop_start+s.loop_len)/11025;if(a.currentTime>=end)a.currentTime=s.loop_start/11025;}); // 116 loop region
    a.addEventListener('play',()=>document.querySelectorAll('audio').forEach(b=>{if(b!==a)b.pause();}));
  });
  document.getElementById('sndQ').oninput=e=>{
    const q=e.target.value.toLowerCase();let n=0;
    document.querySelectorAll('[data-snd]').forEach(tr=>{
      const show=tr.dataset.snd.toLowerCase().includes(q);tr.style.display=show?'':'none';if(show)n++;});
    e.target.title='符合 '+n+' 個';
  };
}

// ---------- lng ----------
function showLng(){
  el(`<div class="row"><input type="search" id="q" placeholder="搜尋文字"></div>
  <div class="scroll"><table id="lngTable"><tr><th>#</th><th>字串（XOR 0xE4 解碼）</th></tr>
  ${D.strings.map((s,i)=>`<tr><td>${i}</td><td>${s.replace(/[\x00-\x1f]/g,c=>'['+c.charCodeAt(0)+']').replace(/&/g,'&amp;').replace(/</g,'&lt;')}</td></tr>`).join('')}</table></div>`);
  document.getElementById('q').oninput=e=>{
    const q=e.target.value.toLowerCase();
    document.querySelectorAll('#lngTable tr').forEach((tr,i)=>{
      if(i===0)return;tr.style.display=tr.cells[1].textContent.toLowerCase().includes(q)?'':'none';});
  };
}

// ---------- files ----------
function showFiles(){
  if(!window.VIEWERDATA){el('<p class="small">檔案清單資料載入失敗（viewer_data.js）</p>');return;}
  const inv=window.VIEWERDATA.inventory,raw=window.VIEWERDATA.raw;
  const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  el(`<div class="row"><input type="search" id="fileQ" placeholder="搜尋檔案路徑"></div><p class="small">Drive 下載的 RAR 內全部 ${inv.length} 個檔案（SHA-256）。已解析：WLD／LEV／ALLFIX／BRAY／VIGNET／SND／LNG。
  未解析（只靜態盤點、不執行）：RAYMAN.EXE（PMODE/W 壓縮）、DOSBox-Daum.exe、HMIDET.386、HMIDRV.386。
  小型原始檔可直接下載 raw。</p>
  <div class="scroll"><table><tr><th>路徑</th><th>大小</th><th>SHA-256</th><th>raw</th></tr>
  ${inv.map(f=>`<tr data-file="${esc(f.path.toLowerCase())}"><td>${esc(f.path)}</td><td>${f.size}</td><td style="font-size:11px">${f.sha256}</td>
  <td>${raw[f.path]?`<button class="vbtn" data-raw="${f.path}">下載</button>`:'—'}</td></tr>`).join('')}</table></div>`);
  document.getElementById('fileQ').oninput=e=>{
    const q=e.target.value.toLowerCase();
    document.querySelectorAll('[data-file]').forEach(tr=>{
      tr.style.display=tr.dataset.file.includes(q)?'':'none';});
  };
  panel.querySelectorAll('[data-raw]').forEach(b=>b.onclick=()=>{
    try{download(b.dataset.raw.replace(/\//g,'-'),new Blob([b64bytes(raw[b.dataset.raw])]));}catch(e){alert('raw 解碼失敗');}
  });
}
function enableDragPan(scroller){
  if(!scroller||scroller._drag)return;scroller._drag=true;
  let down=false,sx=0,sy=0,sl=0,st=0,moved=false;
  scroller.addEventListener('pointerdown',e=>{down=true;moved=false;sx=e.clientX;sy=e.clientY;sl=scroller.scrollLeft;st=scroller.scrollTop;try{scroller.setPointerCapture(e.pointerId);}catch(_){}});
  scroller.addEventListener('pointermove',e=>{if(!down)return;
    const dx=e.clientX-sx,dy=e.clientY-sy;
    if(Math.abs(dx)+Math.abs(dy)>4)moved=true;
    if(moved){scroller.scrollLeft=sl-dx;scroller.scrollTop=st-dy;}});
  const up=()=>{down=false;};
  scroller.addEventListener('pointerup',up);scroller.addEventListener('pointercancel',up);
  scroller.addEventListener('click',e=>{if(moved){e.stopPropagation();e.preventDefault();moved=false;}},true);
}
showMap();
window.__viewer={showDES,showMap};
})();
