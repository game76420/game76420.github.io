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
function downloadJSON(name,obj){download(name,new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));}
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
  <label><input type="checkbox" id="showBlock"> 碰撞類型</label>
  <label>調色盤 <select id="palSel"><option value="0">0</option><option value="1">1</option><option value="2">2</option></select></label>
  <label>縮放 <select id="zoom"><option value="fit">符合寬度（等比）</option><option value="fitH">符合高度（等比）</option><option>0.125</option><option>0.25</option><option selected>0.5</option><option>1</option><option>2</option></select></label>
  <button class="vbtn" id="expPng">匯出地圖 PNG</button><button class="vbtn" id="expJson">匯出關卡 JSON</button></div>
  <div class="scroll vscroll" id="mapScroll"><canvas id="vcanvas"></canvas></div><div id="info" class="small"></div>
  <p class="small">地圖保持原始長寬比等比縮放；超出範圍可捲動或拖曳平移查看。匯出 PNG 為原始尺寸。</p>`);
  const render=()=>{
    const lv=D.levels[+document.getElementById('lv').value];
    const zv=document.getElementById('zoom').value;
    const sc=document.getElementById('mapScroll');
    const zoom=zv==='fit'?Math.min(1,(sc.clientWidth-4)/(lv.w*16)):
      zv==='fitH'?Math.min(1,(sc.clientHeight-4)/(lv.h*16)):+zv;
    const cv=document.getElementById('vcanvas');
    cv.width=lv.w*16;cv.height=lv.h*16;
    cv.style.width=(lv.w*16*zoom)+'px';cv.style.height=(lv.h*16*zoom)+'px';
    const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;
    const palI=Math.min(+document.getElementById('palSel').value,lv.palettes.length-1);
    const vig=vigCanvas(lv.vig,lv.palettes[palI],'lv'+lv.name+'p'+palI);
    if(vig)for(let y=0;y<cv.height;y+=vig.h)for(let x=0;x<cv.width;x+=vig.w)ctx.drawImage(vig.cv,x,y);
    const atlas=tileAtlas(lv,palI);
    for(let by=0;by<lv.h;by++)for(let bx=0;bx<lv.w;bx++){
      const b=blockAt(lv,bx,by);const bi=lv.tilemap[b.tile];if(bi<0)continue;
      ctx.drawImage(atlas,(bi%32)*16,Math.floor(bi/32)*16,16,16,bx*16,by*16,16,16);
      if(document.getElementById('showBlock').checked&&b.type){
        ctx.fillStyle=b.type===15?'rgba(255,0,0,.45)':b.type===14?'rgba(0,255,255,.45)':'rgba(255,255,0,.5)';
        ctx.fillRect(bx*16,by*16,16,16);
        ctx.fillStyle='#000';ctx.font='9px monospace';ctx.fillText(b.type,bx*16+2,by*16+11);
      }
    }
    if(document.getElementById('showObj').checked){
      for(const o of lv.objects){
        if(o[1]<-1000||o[2]<-1000)continue;
        const st=stateOf(lv.world,o[4],o[5],o[6]);if(!st)continue;
        drawAnimBox(ctx,lv.world,o[3],st.anim,0,o[1],o[2],o[8],lv.palettes[palI],'lv'+lv.name+'p'+palI,false);
      }
    }
    const typeCount={};
    lv.objects.forEach(o=>{const n=D.obj_types[o[0]]||o[0];typeCount[n]=(typeCount[n]||0)+1;});
    const statsHtml=
      `${lv.name}：${lv.w}×${lv.h} 格（${lv.w*16}×${lv.h*16}px）、tile ${lv.tile_count}（不透明 ${lv.opaque}）、物件 ${lv.objects.length}、背景 VIGNET #${lv.vig}、捲動背景 #${lv.scroll_vig}、捲動精靈 DES ${lv.scroll_sprites}<br>`+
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
        const CMD=['GO_LEFT','GO_RIGHT','GO_WAIT','GO_UP','GO_DOWN','GO_SUBSTATE','GO_SKIP','GO_ADD','GO_STATE','GO_PREPARELOOP','GO_DOLOOP','GO_LABEL','GO_GOTO','GO_GOSUB','GO_RETURN','GO_BRANCHTRUE','GO_BRANCHFALSE','GO_TEST','GO_SETTEST','GO_WAITSTATE','GO_SPEED','GO_X','GO_Y','GO_SKIPTRUE_L','GO_SKIPFALSE_L','GO_GOTOTRUE_L','GO_GOTOFALSE_L','GO_GOSUBTRUE_L','GO_GOSUBFALSE_L','GO_GOTO_L','GO_NOP','GO_SKIPTRUE','GO_SKIPFALSE','INVALID'];
        const FLAGN=['Always','Balle','NoCollision','HitRay','KeepActive','DetectZone','','Boss','KeepLinked','Bonus','FastBump','','InstantX','InstantY','SpecialPlat','ReadCmds','CheckTile','FallInWater','BlocksRay','CanJump','NoRayCollision','KillOutside','Uturn','IncreaseSpeedX','PoingSound','DieInWater','StopUp','SwitchOff','','LinkGendoor','NoLink'];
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
  ['lv','showObj','showBlock','zoom','palSel'].forEach(id=>document.getElementById(id).addEventListener('change',render));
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
      `<table><tr><th>#</th><th>id</th><th>offset</th><th>w×h</th><th>內框</th><th>sx/sy</th><th>depth</th><th>subpal</th></tr>`+
      d.des.sprites.map((s,i)=>`<tr><td>${i}</td><td>${s[1]}</td><td>${s[0]}</td><td>${s[2]}×${s[3]}</td><td>${s[4]}×${s[5]}</td><td>${s[6]}/${s[7]}</td><td>${s[8]}</td><td>${s[9]}</td></tr>`).join('')+'</table>';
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
        ctx.drawImage(f.cv,0,0,f.cv.width*zoom,f.cv.height*zoom);}
      document.getElementById('info').textContent=`${d.label} 動畫 ${ai}：${a.frames} 幀、${a.layers} 圖層、speedX ${a.speedx}`;
    }else{
      // font sprites sheet
      const cols=10,cell=Math.max(36,...d.des.sprites.map(s=>Math.max(s[2],s[3]))+2);
      cv.width=cols*cell*zoom/2;cv.height=Math.ceil(d.des.sprites.length/cols)*cell*zoom/2;
      cv.style.width=cv.width+'px';cv.style.height=cv.height+'px';
      const img=desImg(d.des);
      d.des.sprites.forEach((s,i)=>{
        const ox=(i%cols)*cell,oy=Math.floor(i/cols)*cell;
        for(let y=0;y<s[3];y++)for(let x=0;x<s[2];x++){
          const v=img[s[0]+y*s[2]+x];if(!v||v>0x9F)continue;
          const c=pal()[v];ctx.fillStyle=`rgb(${c[0]},${c[1]},${c[2]})`;
          ctx.fillRect((ox+x)*zoom/2,(oy+y)*zoom/2,zoom/2,zoom/2);
        }
      });
      document.getElementById('info').textContent=`${d.label}：無動畫，共 ${d.des.sprites.length} 個精靈（字體）`;
    }
  }
  clearInterval(animTimer);
  animTimer=setInterval(()=>{if(tab!=='des'||!playing)return;
    const d=cur();const ai=+document.getElementById('animSel').value;
    if(ai>=0&&d.des.anims[ai]){frame=(frame+1)%d.des.anims[ai].frames;draw();}},100); // ~60Hz/6 preview; per-anim ETA speed shown in info
  document.getElementById('desSel').onchange=fillAnims;
  document.getElementById('palLv').onchange=draw;
  document.getElementById('palVar').onchange=draw;
  document.getElementById('animSel').onchange=()=>{frame=0;draw();};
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
      if(f){canvasPNG(f.cv,'rayman-frame.png');return;}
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
      for(let y=0;y<s[3]&&y<cell;y++)for(let x=0;x<s[2]&&x<cell;x++){
        const v=img[s[0]+y*s[2]+x];if(!v||v>0x9F)continue;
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
  <div class="scroll vscroll" id="vigScroll"><img id="vigImg" style="image-rendering:pixelated;border:1px solid #456"></div>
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
function showSnd(){
  el(`<div class="row"><input type="search" id="sndQ" placeholder="搜尋 prog 編號／檔名"></div><p class="small">SNDH8B.DAT（128 槽表頭）＋ SNDD8B.DAT：共 ${D.sounds.length} 個非空音效，8-bit unsigned mono，取樣率 11025 Hz。
  注意：下表「編號」是音效庫 prog 槽位；遊戲事件的音效 ID 經 hard_sound_table（note/prog/volume）映射到 prog，ID≠檔名編號（第三輪修正，映射表見 ROUND3_REPORT.md）。點播放試聽，或下載 WAV。</p>
  <div class="scroll"><table><tr><th>prog 編號</th><th>offset</th><th>大小</th><th>loop</th><th>試聽</th><th>下載</th></tr>
  ${D.sounds.map(s=>`<tr data-snd="${s.i} ${s.file}"><td>${s.i}</td><td>${s.off}</td><td>${s.size}</td><td>${s.loop_len?('start '+s.loop_start+' len '+s.loop_len):'—'}</td>
  <td><audio controls preload="none" src="sound/${s.file}"></audio></td>
  <td><a href="sound/${s.file}" download>${s.file}</a></td></tr>`).join('')}</table></div>`);
  document.querySelectorAll('audio').forEach(a=>{
    const tr=a.closest('tr');const s=D.sounds.find(q=>String(q.i)===tr.dataset.snd.split(' ')[0]);
    if(s&&s.loop_len)a.loop=true;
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
  ${D.strings.map((s,i)=>`<tr><td>${i}</td><td>${s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}</td></tr>`).join('')}</table></div>`);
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
