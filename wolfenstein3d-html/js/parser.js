const $=id=>document.getElementById(id);
function b64ToBytes(b64){const bin=atob(b64);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u;}
const u16=(d,o)=>d[o]|(d[o+1]<<8);
const i16=(d,o)=>{const v=u16(d,o);return v>=32768?v-65536:v;};
const u32=(d,o)=>(d[o]|(d[o+1]<<8)|(d[o+2]<<16)|(d[o+3]<<24))>>>0;
const i32=(d,o)=>d[o]|(d[o+1]<<8)|(d[o+2]<<16)|(d[o+3]<<24);

const S={files:{},palette:null,walls:[],sprites:[],maps:[],pics:[],digi:[],demos:[],audio:{pc:[],adlib:[],music:[],other:[]},
  vgaChunks:[],counts:{},sel:{wall:0,sprite:138,ui:84,map:0},source:"內嵌資料"};

function parsePalette(raw){ // raw: 768 bytes, VGA 6-bit
  const pal=[];for(let i=0;i<256;i++){pal.push([Math.min(255,raw[i*3]*255/63|0),Math.min(255,raw[i*3+1]*255/63|0),Math.min(255,raw[i*3+2]*255/63|0)]);}
  return pal;
}
function findPaletteInExe(d){ // 靜態掃描：標準前16色開頭 + 768 bytes 全 <=63
  const head=[0,0,0,0,0,42,0,42,0,0,42,42,42,0,0,42,0,42,42,21,0,42,42,42];
  outer:for(let i=0;i+768<=d.length;i++){
    for(let j=0;j<head.length;j++)if(d[i+j]!==head[j])continue outer;
    let ok=true;for(let j=0;j<768;j++)if(d[i+j]>63){ok=false;break;}
    if(ok)return {offset:i,raw:d.slice(i,i+768)};
  }
  return null;
}

// ---- VSWAP ----
function parseVswap(d){ // B57 邊界驗證：損壞資料拋可讀錯誤，不靜默產生垃圾
  if(!d||d.length<6)throw new Error("VSWAP 資料過短");
  const chunks=u16(d,0),sprStart=u16(d,2),sndStart=u16(d,4);
  if(chunks<1||sprStart>chunks||sndStart>chunks||6+6*chunks>d.length)
    throw new Error("VSWAP chunk 表超出檔案範圍");
  const offs=[],lens=[];
  for(let i=0;i<chunks;i++)offs.push(u32(d,6+4*i));
  for(let i=0;i<chunks;i++)lens.push(u16(d,6+4*chunks+2*i));
  for(let i=0;i<chunks;i++)
    if(lens[i]>0&&(offs[i]>=d.length||offs[i]+lens[i]>d.length))
      throw new Error("VSWAP chunk "+i+" 超出檔案範圍");
  const walls=[];
  for(let i=0;i<sprStart;i++)walls.push(d.slice(offs[i],offs[i]+lens[i])); // 64x64 column-major
  const sprites=[];
  for(let si=sprStart;si<sndStart;si++){
    const c=d.slice(offs[si],offs[si]+lens[si]);
    if(c.length<4)throw new Error("VSWAP 精靈 chunk 過短");
    const left=u16(c,0),right=u16(c,2),n=right-left+1;
    if(left>63||right>63||right<left||4+2*n>c.length)
      throw new Error("VSWAP 精靈欄範圍錯誤");
    const idx=new Int16Array(64*64).fill(-1);let pixCount=0;
    for(let ci=0;ci<n;ci++){
      let q=u16(c,4+2*ci);
      while(true){
        if(q+2>c.length)throw new Error("VSWAP 精靈欄資料截斷");
        const endRaw=u16(c,q);if(endRaw===0)break;
        if(q+6>c.length)throw new Error("VSWAP 精靈欄資料截斷");
        const w1=i16(c,q+2),start=u16(c,q+4)>>1,end=endRaw>>1;
        const pix=w1+start;
        for(let y=start;y<end;y++){idx[y*64+(left+ci)]=c[pix+(y-start)];pixCount++;}
        q+=6;
      }
    }
    sprites.push({left,right,idx,pixCount,chunkLen:lens[si]});
  }
  // 數位音效：最後一個 chunk 是資訊表 (startPage,length) 對；page 以 soundStart 為基準
  const digi=[];const infoOff=offs[chunks-1],infoLen=lens[chunks-1];
  for(let i=0;i+4<=infoLen;i+=4){
    const page=u16(d,infoOff+i),len=u16(d,infoOff+i+2);
    const startChunk=sndStart+page;let data=new Uint8Array(len);let got=0;
    for(let k=startChunk;got<len&&k<chunks-1;k++){
      const take=Math.min(lens[k],len-got);
      data.set(d.slice(offs[k],offs[k]+take),got);got+=take;
    }
    digi.push({page,len,data:data.slice(0,got)});
  }
  return {chunks,sprStart,sndStart,walls,sprites,digi,soundPages:chunks-sndStart};
}

// ---- MAPHEAD + GAMEMAPS (Carmack -> RLEW) ----
function carmack(data){ // B57 越界檢查
  if(!data||data.length<2)throw new Error("Carmack 資料過短");
  const exp=u16(data,0);let src=2;const out=[];
  while(out.length<exp){
    if(src+2>data.length)throw new Error("Carmack 資料截斷");
    const ch=data[src],chh=data[src+1];src+=2;
    if(chh===0xA7){
      if(src>=data.length)throw new Error("Carmack 資料截斷");
      if(ch===0){out.push(chh,data[src]);src++;}
      else{const off=data[src];src++;const st=out.length-off*2;
        if(st<0)throw new Error("Carmack 回溯超出範圍");
        for(let i=0;i<ch*2;i++)out.push(out[st+i]);}
    }else if(chh===0xA8){
      if(ch===0){out.push(chh,data[src]);src++;}
      else{if(src+2>data.length)throw new Error("Carmack 資料截斷");
        const off=u16(data,src);src+=2;const st=off*2;
        if(st+ch*2>out.length)throw new Error("Carmack 回溯超出範圍");
        for(let i=0;i<ch*2;i++)out.push(out[st+i]);}
    }else out.push(ch,chh);
  }
  return new Uint8Array(out.slice(0,exp));
}
function rlew(data,tag){ // B57 越界檢查
  if(!data||data.length<2)throw new Error("RLEW 資料過短");
  const exp=u16(data,0);let src=2;const out=[];
  while(out.length*2<exp){
    if(src+2>data.length)throw new Error("RLEW 資料截斷");
    const w=u16(data,src);src+=2;
    if(w===tag){if(src+4>data.length)throw new Error("RLEW 資料截斷");
      const cnt=u16(data,src),val=u16(data,src+2);src+=4;for(let i=0;i<cnt;i++)out.push(val);}
    else out.push(w);
  }
  return out;
}
function parseMaps(mh,gm){ // B57 邊界驗證
  if(!mh||mh.length<402||!gm||gm.length<38)throw new Error("地圖資料過短");
  const tag=u16(mh,0);const maps=[];
  for(let mi=0;mi<100;mi++){
    const o=i32(mh,2+4*mi);if(o<=0)continue;
    const po=[i32(gm,o),i32(gm,o+4),i32(gm,o+8)];
    const pl=[u16(gm,o+12),u16(gm,o+14),u16(gm,o+16)];
    const w=u16(gm,o+18),h=u16(gm,o+20);
    let name="";for(let i=0;i<16;i++){const c=gm[o+22+i];if(!c)break;name+=String.fromCharCode(c);}
    if(o+38>gm.length||po.some((p,i)=>p<0||p+pl[i]>gm.length))
      throw new Error("地圖 "+mi+" plane 超出檔案範圍");
    const planes=po.map((p,i)=>rlew(carmack(gm.slice(p,p+pl[i])),tag));
    if(planes.some(pl2=>pl2.length!==w*h))
      throw new Error("地圖 "+mi+" plane 長度不是 "+(w*h));
    maps.push({index:mi,name,w,h,planes,headerOffset:o,planeLens:pl});
  }
  return {tag,maps};
}

// ---- VGAHEAD/VGAGRAPH/VGADICT (Huffman + Mode X planar) ----
function parseVga(vh,vg,vd){
  const offs=[];for(let i=0;i+2<vh.length;i+=3)offs.push(vh[i]|(vh[i+1]<<8)|(vh[i+2]<<16));
  const nodes=[];for(let i=0;i<256;i++)nodes.push([u16(vd,i*4),u16(vd,i*4+2)]);
  function huff(chunk){
    const exp=u32(chunk,0);if(exp>2000000)throw new Error("expanded size implausible: "+exp);
    const out=new Uint8Array(exp);let got=0,node=254,bitpos=0;const data=chunk.subarray(4);
    while(got<exp){
      if((bitpos>>3)>=data.length)throw new Error("huffman ran out");
      const bit=(data[bitpos>>3]>>(bitpos&7))&1;bitpos++;
      const nxt=nodes[node][bit];
      if(nxt<256){out[got++]=nxt;node=254;}else node=nxt-256;
    }
    return out;
  }
  // B58：chunkInfo 只讀 header 展開長度，不再全 149 chunk Huffman 解壓
  const chunkInfo=[];
  for(let i=0;i<offs.length-1;i++){
    const comp=offs[i+1]-offs[i];
    let exp=null,err=null;
    if(comp<4||offs[i]+4>vg.length)err="chunk 超出範圍";
    else{exp=u32(vg,offs[i]);if(exp>2000000){err="expanded size implausible: "+exp;exp=null;}}
    chunkInfo.push({index:i,compLen:comp,expLen:exp,err});
  }
  // B48：保留 chunk135-148（文字結束畫面/help/demo/結算文字）解壓資料，
  // 格式未解前僅保存供後續靜態分析，不宣稱已實作原版示範
  const extraChunks=[];
  for(let i=135;i<Math.min(149,offs.length-1);i++){
    let data=null,err=null;
    try{data=huff(vg.slice(offs[i],offs[i+1]));}catch(e){err=e.message;}
    extraChunks.push({index:i,data,err});
  }
  const picTable=huff(vg.slice(offs[0],offs[1]));
  const pics=[];
  for(let i=0;i+4<=picTable.length;i+=4){
    const w=u16(picTable,i),h=u16(picTable,i+2);
    const chunkIdx=i/4+3; // derived: chunk3 起與 w*h 全吻合驗證
    let idx=null;
    try{
      if(chunkIdx<0||chunkIdx+1>=offs.length)throw new Error("pic chunk 超出範圍");
      const d=huff(vg.slice(offs[chunkIdx],offs[chunkIdx+1]));
      if(d.length===w*h){idx=new Uint8Array(w*h);const pw=w>>2;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++)idx[y*w+x]=d[(x&3)*(pw*h)+y*pw+(x>>2)];}
    }catch(e){}
    pics.push({w,h,idx,chunk:chunkIdx});
  }
  // A1（round10 proven）：四支原版 demo 在 VGAGRAPH chunk139-142，
  // header byte0=絕對關卡、bytes1-2=總長 word、byte3 保留；body 每 tic 3 bytes
  const demos=[];
  for(let i=139;i<=142;i++){
    const ex=extraChunks.find(c=>c.index===i);
    const d=ex&&ex.data;
    if(!d||d.length<7||(d.length-4)%3!==0){demos.push(null);continue;}
    const total=d[1]|(d[2]<<8);
    demos.push({chunk:i,level:d[0],totalLen:total,reserved:d[3],
      tics:(d.length-4)/3,data:d,body:d.subarray(4),
      valid:total===d.length});
  }
  return {pics,chunkInfo,extraChunks,demos,totalChunks:offs.length-1};
}

// ---- AUDIOHED/AUDIOT ----
function parseAudio(ah,au){
  const n=ah.length/4;const offs=[];for(let i=0;i<n;i++)offs.push(u32(ah,i*4));
  const chunks=[];
  // B58：audio chunk 改 subarray view 不複製；B57 驗證 offset 單調且不越界
  for(let i=0;i<n;i++)if(offs[i]>au.length||(i>0&&offs[i]<offs[i-1]))
    throw new Error("AUDIOT offset 錯誤");
  for(let i=0;i<n-1;i++){
    const data=au.subarray(offs[i],offs[i+1]);
    // D3：PC/AdLib chunk header u32 長度 + u16 priority（offset4，
    // sound16 priority90 與稽核一致 proven）；音樂 chunk 無此 header
    const isSfx=i<174&&data.length>=6;
    chunks.push({index:i,off:offs[i],len:offs[i+1]-offs[i],data,
      priority:isSfx?u16(data,4):null,
      soundLen:isSfx?u32(data,0):null});
  }
  // derived 分段: 0-86 PC, 87-173 AdLib, 174-260 數位佔位(多為空), 261-287 音樂 IMF
  const pc=chunks.slice(0,87),adlib=chunks.slice(87,174),music=chunks.slice(261);
  const other=chunks.slice(174,261).filter(c=>c.len>0);
  return {pc,adlib,music,other,total:chunks.length};
}

function parseAll(){
  const f=S.files;
  if(f.VSWAP){const v=parseVswap(f.VSWAP.data);S.walls=v.walls;S.sprites=v.sprites;S.digi=v.digi;S.vswapMeta=v;}
  if(f.MAPHEAD&&f.GAMEMAPS){const m=parseMaps(f.MAPHEAD.data,f.GAMEMAPS.data);S.maps=m.maps;S.rlewTag=m.tag;}
  if(f.VGAHEAD&&f.VGAGRAPH&&f.VGADICT){const v=parseVga(f.VGAHEAD.data,f.VGAGRAPH.data,f.VGADICT.data);S.pics=v.pics;S.vgaChunks=v.chunkInfo;S.vgaExtraChunks=v.extraChunks;S.demos=v.demos||[];S.vgaTotal=v.totalChunks;}
  if(f.AUDIOHED&&f.AUDIOT)S.audio=parseAudio(f.AUDIOHED.data,f.AUDIOT.data);
  S.counts={walls:S.walls.length,sprites:S.sprites.length,maps:S.maps.length,pics:S.pics.filter(p=>p.idx).length,
    digi:S.digi.length,pc:S.audio.pc.length,adlib:S.audio.adlib.length,music:S.audio.music.length,demos:(S.demos||[]).filter(Boolean).length};
}

// ---- 繪圖 helpers ----
function idxToCanvas(w,h,getIdx){
  const c=document.createElement("canvas");c.width=w;c.height=h;
  const ctx=c.getContext("2d");const img=ctx.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const v=getIdx(x,y),o=(y*w+x)*4;
    if(v<0){img.data[o+3]=0;}
    else{const p=S.palette[v];img.data[o]=p[0];img.data[o+1]=p[1];img.data[o+2]=p[2];img.data[o+3]=255;}
  }
  ctx.putImageData(img,0,0);return c;
}
const wallCanvas=i=>idxToCanvas(64,64,(x,y)=>S.walls[i][x*64+y]);
const spriteCanvas=i=>idxToCanvas(64,64,(x,y)=>S.sprites[i].idx[y*64+x]);
const picCanvas=i=>{const p=S.pics[i];return idxToCanvas(p.w,p.h,(x,y)=>p.idx[y*p.w+x]);};
function drawInto(canvas,src){canvas.width=src.width;canvas.height=src.height;const ctx=canvas.getContext("2d");ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,src.width,src.height);ctx.drawImage(src,0,0);}
