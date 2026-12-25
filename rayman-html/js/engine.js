// Shared rendering helpers for Rayman (1995 DOS demo) HTML remake.
// Data decoded statically from original files; see ROUND1_REPORT.md.
(function(){
"use strict";
const D=window.RAYDATA;
function b64bytes(s){const bin=atob(s);const a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a;}
const imgCache=new Map();
function desImg(des){if(!des._img)des._img=b64bytes(des.img);return des._img;}
function getDES(world,idx){ // combined index: 1-7 ALLFIX, 8+ world
  if(idx>=1&&idx<=7)return{des:D.allfix.des[idx-1],id:'af'+idx};
  const w=D.worlds[world-1];const i=idx-8;
  if(w&&w.des[i])return{des:w.des[i],id:'w'+world+'_'+idx};
  return null;
}
function getETA(world,idx){
  if(idx>=0&&idx<=3)return D.allfix.eta[idx];
  const w=D.worlds[world-1];return w?w.eta[idx-4]:null;
}
function stateOf(world,etaIdx,main,sub){
  const eta=getETA(world,etaIdx);if(!eta||!eta[main]||!eta[main][sub])return null;
  const s=eta[main][sub];
  return{right:s[0],left:s[1],anim:s[2],nextMain:s[3],nextSub:s[4],animSpeed:s[5],gravity:s[6],sound:s[7],flags:s[8]};
}
// Render one animation frame to an offscreen canvas (cached).
// palette: array of [r,g,b] x256. Sprite pixel 0 or >0x9F = transparent (normal draw mode).
function frameCanvas(desId,des,animIdx,frame,palette,palId,flip){
  const key=desId+'|'+animIdx+'|'+frame+'|'+palId+'|'+(flip?1:0);
  if(imgCache.has(key))return imgCache.get(key);
  const anim=des.anims[animIdx];if(!anim)return null;
  frame=Math.max(0,Math.min(frame,anim.frames-1)); // clamp lays offset too
  const fr=anim.fr[Math.min(frame,anim.fr.length-1)]||[0,0,32,32];
  const W=Math.max(1,fr[2]+32),H=Math.max(1,fr[3]+32);
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const ctx=cv.getContext('2d');const im=ctx.createImageData(W,H);const px=im.data;
  if(!anim._lays)anim._lays=b64bytes(anim.lays);
  const img=desImg(des);
  // affiche.c display2: layers drawn in table order (no depth sort)
  for(let li=0;li<anim.layers;li++){
    const o=(frame*anim.layers+li)*4;
    const lflip=anim._lays[o],lx=anim._lays[o+1],ly=anim._lays[o+2],si=anim._lays[o+3];
    const s=des.sprites[si];if(!s||s[1]===0||s[2]===0)continue;
    const[off,id,sw,sh]=s;
    for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
      const v=img[off+y*sw+x];if(v===0||v>0x9F)continue;
      let X=lx-fr[0]+(lflip?sw-1-x:x)+16, Y=ly-fr[1]+y+16;
      if(flip)X=W-1-X;
      if(X<0||Y<0||X>=W||Y>=H)continue;
      const c=palette[v]||[255,0,255];const p=(Y*W+X)*4;
      px[p]=c[0];px[p+1]=c[1];px[p+2]=c[2];px[p+3]=255;
    }
  }
  ctx.putImageData(im,0,0);
  const out={cv,ox:-16,oy:-16,w:fr[2],h:fr[3]};
  if(imgCache.size>4000){const k0=imgCache.keys().next().value;imgCache.delete(k0);} // evict oldest, keep vig cache
  imgCache.set(key,out);return out;
}
function drawAnim(ctx,world,desIdx,animIdx,frame,x,y,palette,palId,flip){
  const g=getDES(world,desIdx);if(!g)return null;
  const f=frameCanvas(g.id,g.des,animIdx,frame,palette,palId,flip);
  if(f)ctx.drawImage(f.cv,Math.round(x+f.ox),Math.round(y+f.oy));
  return f;
}
function drawBray(ctx,animIdx,frame,x,y,palette,flip){
  const des=D.bray.des[0];
  const f=frameCanvas('bray',des,animIdx,frame,palette,'menu',flip);
  if(f)ctx.drawImage(f.cv,Math.round(x+f.ox),Math.round(y+f.oy));
  return f;
}
// Fonts: ALLFIX Alpha (combined DES 5, small) and Alpha2 (DES 6, big).
// Glyph order proven by rendering: 1='?' 2='!' 3='.' 4-29='A'-'Z' 30-39='0'-'9' 40=':' 41="'"
function glyphIndex(ch){
  if(ch>='A'&&ch<='Z')return 4+(ch.charCodeAt(0)-65);
  if(ch>='a'&&ch<='z')return 4+(ch.charCodeAt(0)-97);
  if(ch>='0'&&ch<='9')return 30+(ch.charCodeAt(0)-48);
  return{'?':1,'!':2,'.':3,':':40,"'":41}[ch]||0; // unknown glyphs skipped, not faked as punctuation
}
const glyphCache=new Map();
function glyphCanvas(big,idx,palette,palId){
  const key=(big?'B':'S')+idx+'|'+palId;
  if(glyphCache.has(key))return glyphCache.get(key);
  const des=D.allfix.des[big?5:4];const s=des.sprites[idx];
  if(!s||!s[2])return null;
  const cv=document.createElement('canvas');cv.width=s[2];cv.height=s[3];
  const ctx=cv.getContext('2d');const im=ctx.createImageData(s[2],s[3]);const img=desImg(des);
  for(let y=0;y<s[3];y++)for(let x=0;x<s[2];x++){
    const v=img[s[0]+y*s[2]+x];if(v===0||v>0x9F)continue;
    const c=palette[v];const p=(y*s[2]+x)*4;
    im.data[p]=c[0];im.data[p+1]=c[1];im.data[p+2]=c[2];im.data[p+3]=255;
  }
  ctx.putImageData(im,0,0);glyphCache.set(key,cv);return cv;
}
function textWidth(text,big,scale){
  scale=scale||1;let w=0;
  for(const ch of text){if(ch===' '){w+=(big?14:8)*scale;continue;}
    const des=D.allfix.des[big?5:4];const s=des.sprites[glyphIndex(ch)];
    w+=Math.max(2,(s?s[2]:8)-2)*scale;}
  return w;
}
function drawText(ctx,text,x,y,palette,palId,big,scale,align){
  scale=scale||1;
  if(align==='center')x-=textWidth(text,big,scale)/2;
  if(align==='right')x-=textWidth(text,big,scale);
  let cx=x;
  for(const ch of text){
    if(ch===' '){cx+=(big?14:8)*scale;continue;}
    const g=glyphCanvas(big,glyphIndex(ch),palette,palId);
    if(g){ctx.drawImage(g,Math.round(cx),Math.round(y),g.width*scale,g.height*scale);cx+=(g.width-2)*scale;}
    else cx+=8*scale;
  }
  return cx-x;
}
// Level tile atlas (16x16 tiles, index 255 transparent)
function tileAtlas(level,palIdx){
  const key=level.name+'|'+palIdx;
  level._atlases=level._atlases||{};
  if(level._atlases[key])return level._atlases[key];
  const pal=level.palettes[palIdx||0];
  if(!level._tiles)level._tiles=b64bytes(level.tiles);
  if(!level._blocks)level._blocks=b64bytes(level.blocks);
  const cols=32,rows=Math.ceil(level.tile_count/cols);
  const cv=document.createElement('canvas');cv.width=cols*16;cv.height=rows*16;
  const ctx=cv.getContext('2d');const im=ctx.createImageData(cv.width,cv.height);
  for(let t=0;t<level.tile_count;t++){
    const ox=(t%cols)*16,oy=Math.floor(t/cols)*16;
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      const v=level._tiles[t*256+y*16+x];if(v===255)continue;
      const c=pal[255-v];const p=((oy+y)*cv.width+ox+x)*4;
      im.data[p]=c[0];im.data[p+1]=c[1];im.data[p+2]=c[2];im.data[p+3]=255;
    }
  }
  ctx.putImageData(im,0,0);
  level._atlases[key]=cv;return cv;
}
function blockAt(level,bx,by){
  if(bx<0||by<0||bx>=level.w||by>=level.h)return{tile:0,type:0,rm:0,oob:true};
  if(!level._blocks)level._blocks=b64bytes(level.blocks);
  const o=(by*level.w+bx)*4;
  return{tile:level._blocks[o]|(level._blocks[o+1]<<8),type:level._blocks[o+2],rm:level._blocks[o+3]};
}
// Background vignette rendered with a level palette
function vigCanvas(vigIdx,palette,palId){
  const key='vig'+vigIdx+'|'+palId;
  if(imgCache.has(key))return imgCache.get(key);
  const v=D.vignettes[vigIdx];if(!v)return null;
  if(!v._idx)v._idx=b64bytes(v.idx);
  const cv=document.createElement('canvas');cv.width=v.w;cv.height=v.h;
  const ctx=cv.getContext('2d');const im=ctx.createImageData(v.w,v.h);
  for(let i=0;i<v.w*v.h;i++){
    const c=palette[v._idx[i]]||[0,0,0];const p=i*4;
    im.data[p]=c[0];im.data[p+1]=c[1];im.data[p+2]=c[2];im.data[p+3]=255;
  }
  ctx.putImageData(im,0,0);imgCache.set(key,{cv,ox:0,oy:0,w:v.w,h:v.h});
  return imgCache.get(key);
}
function drawAnimBox(ctx,world,desIdx,animIdx,frame,objX,objY,offsetBX,palette,palId,flip){
  const g=getDES(world,desIdx);if(!g)return null;
  const a=g.des.anims[animIdx];if(!a)return null;
  const fr=a.fr[Math.min(frame,a.fr.length-1)]||[0,0,32,32];
  // object x/y is the animation box origin; frame rect sits at (fr[0],fr[1]) inside it.
  // Flip mirrors the frame rect around the offsetBX anchor column.
  const dx=flip? objX+2*offsetBX-fr[0]-fr[2] : objX+fr[0];
  return drawAnim(ctx,world,desIdx,animIdx,frame,dx,objY+fr[1],palette,palId,flip);
}
const spriteCache=new Map();
function drawSpriteRaw(ctx,world,desIdx,spriteIdx,x,y,palette,palId){
  const g=getDES(world,desIdx);if(!g)return null;
  const sp=g.des.sprites[spriteIdx];if(!sp||!sp[2]||!sp[3])return null;
  const key=g.id+'|spr'+spriteIdx+'|'+palId;
  let cv=spriteCache.get(key);
  if(!cv){
    cv=document.createElement('canvas');cv.width=sp[2];cv.height=sp[3];
    const c2=cv.getContext('2d');const im=c2.createImageData(sp[2],sp[3]);const img=desImg(g.des);
    for(let yy=0;yy<sp[3];yy++)for(let xx=0;xx<sp[2];xx++){
      const v=img[sp[0]+yy*sp[2]+xx];if(v===0||v>0x9F)continue;
      const c=palette[v]||[255,0,255];const q=(yy*sp[2]+xx)*4;
      im.data[q]=c[0];im.data[q+1]=c[1];im.data[q+2]=c[2];im.data[q+3]=255;
    }
    c2.putImageData(im,0,0);spriteCache.set(key,cv);
  }
  ctx.drawImage(cv,Math.round(x),Math.round(y));return cv;
}
window.RAY={D,b64bytes,getDES,getETA,stateOf,frameCanvas,drawAnim,drawAnimBox,drawBray,drawText,textWidth,tileAtlas,blockAt,vigCanvas,desImg,drawSpriteRaw};
})();
