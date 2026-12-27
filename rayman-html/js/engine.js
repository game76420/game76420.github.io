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
// DrawSpriteNormal (lowlevel.c) ignores the color argument entirely: pixel
// index is written as-is. Only DrawSpriteColorNormal (text) recolours with
// color*8 OR. Sprite export fields: s=[off,id,outer_w,outer_h,inner_w,
// inner_h,sprite_pos&15,sprite_pos>>4,color&15,color>>4,flags] (rayparse.py);
// s[7] is sprite_pos high nibble, NOT color (round 11 R11-01).
// c=0 treated transparent (R34): export process_img zeroed transparent runs,
// so original c=0 black pixels (DrawSpriteNormal c<160) cannot be told apart
// from transparency without re-export of raw img bytes. Known limitation.
// RLE (R11-05): verified against source img_raw for every animated DES:
// exported img is already RLE-expanded by process_img (0 pixel diff vs
// lowlevel.c c>=160 run-skip decoding, with c=0 treated transparent), and
// no exported animated pixel is >=160. The row decoder below still applies
// the original run rule so any >=160 byte behaves as in lowlevel.c.
// Palette version (R11-07): bump when palette contents change under the
// same palId (fade / special palette / cyclage); all caches key on it.
let palVersion=0;
function bumpPaletteVersion(){palVersion++;}
function frameCanvas(desId,des,animIdx,frame,palette,palId,flip,opts){
  opts=opts||{};
  const mode=opts.mode||'normal'; // 'normal' RLE | '256' c!=0 (loader bray)
  const anim=des.anims[animIdx];if(!anim)return null;
  frame=Math.max(0,Math.min(frame,anim.frames-1));
  const fr=anim.fr[Math.min(frame,anim.fr.length-1)]||[0,0,32,32];
  const offsetBX=opts.offsetBX!==undefined?opts.offsetBX:fr[0]+(fr[2]>>1);
  const key=desId+'|'+animIdx+'|'+frame+'|'+palId+'|v'+palVersion+'|'+(flip?1:0)+'|'+offsetBX+'|'+mode+'|s'+(opts.scale||0);
  if(imgCache.has(key))return imgCache.get(key);
  if(!anim._lays)anim._lays=b64bytes(anim.lays);
  const img=desImg(des);
  // affiche.c display2: layers in table order; sprite_index==0 skipped
  // (R11-02); flip: left=2*offset_bx-layer.x-outer_w, pixel order reversed
  // iff flip_x ^ mirrored (R11-03). Canvas bbox covers every layer plus
  // the frame rect, so layers outside the fr box are not clipped (R11-04);
  // only the final screen draw clips, as in clip_sprite_on_screen.
  const layers=[];
  let minX=fr[0],minY=fr[1],maxX=fr[0]+fr[2],maxY=fr[1]+fr[3];
  for(let li=0;li<anim.layers;li++){
    const o=(frame*anim.layers+li)*4;
    const lflip=anim._lays[o],lx=anim._lays[o+1],ly=anim._lays[o+2],si=anim._lays[o+3];
    if(si===0)continue;
    const sp=des.sprites[si];if(!sp||sp[1]===0||sp[2]===0||sp[3]===0)continue;
    let left=flip?2*offsetBX-lx-sp[2]:lx;
    if(flip&&opts.scale===256&&li===5&&animIdx>=14&&animIdx<=16)left-=16; // display2 special
    layers.push({sp,si,left,top:ly,rev:!!flip!==!!lflip}); // r27R-5 per-layer proj needs sprite index
    if(left<minX)minX=left; if(ly<minY)minY=ly;
    if(left+sp[2]>maxX)maxX=left+sp[2]; if(ly+sp[3]>maxY)maxY=ly+sp[3];
  }
  const W=Math.max(1,maxX-minX),H=Math.max(1,maxY-minY);
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const ctx=cv.getContext('2d');const im=ctx.createImageData(W,H);const px=im.data;
  for(const L of layers){
    const[off,id,sw,sh]=L.sp;
    for(let y=0;y<sh;y++){
      let x=0;
      while(x<sw){
        const v=img[off+y*sw+x];
        if(mode!=='256'&&v>=160){x+=Math.max(1,v-160);continue;} // RLE run skip
        if(v!==0){
          const X=L.left-minX+(L.rev?sw-1-x:x),Y=L.top-minY+y;
          const c=palette[v]||[255,0,255];const q=(Y*W+X)*4;
          px[q]=c[0];px[q+1]=c[1];px[q+2]=c[2];px[q+3]=255;
        }
        x++;
      }
    }
  }
  ctx.putImageData(im,0,0);
  const out={cv,ox:minX,oy:minY,w:fr[2],h:fr[3],fr,cropX:fr[0]-minX,cropY:fr[1]-minY,layers};
  while(imgCache.size>4000){ // evict oldest entries (vig has own cache)
    const k0=imgCache.keys().next().value;if(k0===undefined)break;imgCache.delete(k0);}
  imgCache.set(key,out);return out;
}
const layerSprCache=new Map();
function layerSpriteCanvas(desId,des,si,palette,palId,rev,mode){
  const key=desId+'|lspr'+si+'|'+palId+'|v'+palVersion+'|'+(rev?1:0)+'|'+mode;
  let cv=layerSprCache.get(key);if(cv)return cv;
  const sp=des.sprites[si];if(!sp||!sp[2]||!sp[3])return null;
  cv=document.createElement('canvas');cv.width=sp[2];cv.height=sp[3];
  const c2=cv.getContext('2d');const im=c2.createImageData(sp[2],sp[3]);const img=desImg(des);
  for(let yy=0;yy<sp[3];yy++){let xx=0;
    while(xx<sp[2]){const v=img[sp[0]+yy*sp[2]+xx];
      if(mode!=='256'&&v>=160){xx+=Math.max(1,v-160);continue;}
      if(v!==0){const c=palette[v]||[255,0,255];
        const q=(yy*sp[2]+(rev?sp[2]-1-xx:xx))*4;
        im.data[q]=c[0];im.data[q+1]=c[1];im.data[q+2]=c[2];im.data[q+3]=255;}
      xx++;}}
  c2.putImageData(im,0,0);
  while(layerSprCache.size>2000)layerSprCache.delete(layerSprCache.keys().next().value);
  layerSprCache.set(key,cv);return cv;
}
function drawAnim(ctx,world,desIdx,animIdx,frame,x,y,palette,palId,flip,opts){
  const g=getDES(world,desIdx);if(!g)return null;
  const f=frameCanvas(g.id,g.des,animIdx,frame,palette,palId,flip,opts);
  if(f){
    const scale=opts&&opts.scale?opts.scale:0;
    if(!scale)ctx.drawImage(f.cv,Math.round(x+f.ox),Math.round(y+f.oy));
    else{ // r27R-5 display2: per-layer get_proj_x/y (basic.c:161, integer trunc);
      // get_proj_dist returns outer_dim when zoom_mode==0 (all tiny/continue paths set zoom 0).
      const c=(opts&&opts.projCenter)||[160,100];
      const projK=Math.trunc(65536/(scale+256)); // (256*256)/(scale+256) integer first
      const proj=(v,center)=>center+Math.trunc(projK*(v-center)/256);
      const zoom=opts&&opts.zoomMode;
      for(const L of f.layers){
        const cv=layerSpriteCanvas(g.id,g.des,L.si,palette,palId,L.rev,(opts&&opts.mode)||'normal');
        if(!cv)continue;
        const px=proj(x+L.left,c[0]),py=proj(y+L.top,c[1]);
        if(zoom)ctx.drawImage(cv,px,py,Math.max(1,Math.trunc(projK*L.sp[2]/256)),Math.max(1,Math.trunc(projK*L.sp[3]/256)));
        else ctx.drawImage(cv,px,py);
      }
    }
  }
  return f;
}
function drawBray(ctx,animIdx,frame,x,y,palette,flip){
  // START_LOADER_ANIM swaps in DrawSpriteNormal256/Flip256 (c!=0, full
  // palette); x/y is the bigray object origin (screen_x/screen_y),
  // offset_bx=200 (INIT_LOADER_ANIM). R11-34.
  const des=D.bray.des[0];
  const f=frameCanvas('bray',des,animIdx,frame,palette,'menu',flip,{offsetBX:200,mode:'256'});
  if(f)ctx.drawImage(f.cv,Math.round(x+f.ox),Math.round(y+f.oy));
  return f;
}
// Fonts (affiche.c display_text): font_size 2=alpha (ALLFIX DES5,
// line15/spacing1/space8), 1=alpha2+41 (DES6, line23/spacing3/space10),
// 0=alpha2 (DES6, line36/spacing3/space12). y is the baseline
// (glyph drawn at y-outer_height). Text recolours c|(color*8)
// (DrawSpriteColorNormal, R11-25) with the same RLE run rule.
const FONT=[{des:5,add:0,line:36,spacing:3,space:12},
            {des:5,add:41,line:23,spacing:3,space:10},
            {des:4,add:0,line:15,spacing:1,space:8}];
// basic.c deter_num_let: lowercase c-93, digits c-18, punctuation table;
// uppercase returns 0 (not drawn). ']NNN' alpha_numbers is not in the
// export, so it is skipped (3 chars consumed) rather than faked.
function glyphIndex(ch){
  if(ch>='a'&&ch<='z')return ch.charCodeAt(0)-93;
  if(ch>='0'&&ch<='9')return ch.charCodeAt(0)-18;
  return{'?':1,'!':2,'.':3,':':40,"'":41,'|':49,'~':46,'#':47,'%':45,'*':48}[ch]||0;
}
function glyphSprite(fontSize,numLet){ // r27R-18 sprite exists (even outer_w=0) => advance applies
  const f=FONT[fontSize]||FONT[2];
  const des=D.allfix.des[f.des];const s=des.sprites[numLet+f.add];
  return s?{des,s}:null; // null only when sprite data absent (unexported, e.g. alpha_numbers)
}
const glyphCache=new Map();
function glyphCanvas(fontSize,numLet,palette,palId,color){
  const key=fontSize+'|'+numLet+'|'+palId+'|v'+palVersion+'|c'+(color||0);
  if(glyphCache.has(key))return glyphCache.get(key);
  const g=glyphSprite(fontSize,numLet);if(!g)return null;
  const{des,s}=g;if(!s[2]||!s[3])return null; // zero-size glyph: no pixels, advance handled by caller
  const cv=document.createElement('canvas');cv.width=s[2];cv.height=s[3];
  const ctx=cv.getContext('2d');const im=ctx.createImageData(s[2],s[3]);const img=desImg(des);
  const orv=((color||0)*8)&0xFF;
  for(let y=0;y<s[3];y++){
    let x=0;
    while(x<s[2]){
      const v=img[s[0]+y*s[2]+x];
      if(v>=160){x+=Math.max(1,v-160);continue;}
      if(v!==0){const c=palette[(v|orv)&0xFF]||[255,0,255];const q=(y*s[2]+x)*4;
        im.data[q]=c[0];im.data[q+1]=c[1];im.data[q+2]=c[2];im.data[q+3]=255;}
      x++;
    }
  }
  ctx.putImageData(im,0,0);
  while(glyphCache.size>2000)glyphCache.delete(glyphCache.keys().next().value);
  glyphCache.set(key,cv);return cv;
}
// basic.c calc_largmax_text: width of the segment after char_index,
// advance=(sprite_pos&15)+inner_width-char_spacing (R11-10).
function largmaxText(text,charIndex,fontSize){
  const f=FONT[fontSize]||FONT[2];let width=0;
  for(let i=charIndex+1;i<text.length;i++){
    const c=text[i];
    if(c==='/')break;
    if(c===' '){width+=f.space;continue;}
    if(c===']'){i+=3;continue;}
    const n=glyphIndex(c);if(!n)continue;
    const g=glyphSprite(fontSize,n);if(!g)continue;
    width+=(g.s[6]&15)+g.s[4]-f.spacing;
  }
  return width;
}
function textWidth(text,fontSize){
  return largmaxText(text,-1,fontSize===undefined?2:fontSize);
}
// affiche.c display_text verbatim semantics (R11-26/27): '/' centres the
// following segment on x and advances one line_height only when i>1;
// no align parameter in the original.
function drawText(ctx,text,x,y,palette,palId,fontSize,color){
  const fs=fontSize===undefined?2:fontSize;
  const f=FONT[fs]||FONT[2];
  let cx=x,cy=y;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='/'){
      cx=x-Math.floor(largmaxText(text,i,fs)/2);
      if(i>1)cy+=f.line;
      continue;
    }
    if(c===' '){cx+=f.space;continue;}
    if(c===']'){i+=3;continue;} // alpha_numbers not exported
    const n=glyphIndex(c);if(!n)continue;
    const g=glyphCanvas(fs,n,palette,palId,color||0);
    const gs=glyphSprite(fs,n);if(!gs)continue;
    if(g)ctx.drawImage(g,Math.round(cx),Math.round(cy-gs.s[3]));
    cx+=(gs.s[6]&15)+gs.s[4]-f.spacing;
  }
  return cx-x;
}
// Tile atlas pal[255-v], v=255 transparent: DERIVED (R22). Original DRAW_MAP
// uses tile transparency 0/1/2 + alpha plane, not exported; semi-transparent
// tile edge pixels may be misjudged until re-export with transp/alpha.
function tileAtlas(level,palIdx,paletteOverride){
  const key=level.name+'|'+palIdx+'|v'+palVersion;
  level._atlases=level._atlases||{};
  if(level._atlases[key])return level._atlases[key];
  const pal=paletteOverride||level.palettes[palIdx||0];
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
  const keys=Object.keys(level._atlases);
  while(keys.length>8)delete level._atlases[keys.shift()];
  level._atlases[key]=cv;return cv;
}
function blockAt(level,bx,by){
  if(bx<0||by<0||bx>=level.w||by>=level.h)return{tile:0,type:0,rm:0,oob:true};
  if(!level._blocks)level._blocks=b64bytes(level.blocks);
  const o=(by*level.w+bx)*4;
  return{tile:level._blocks[o]|(level._blocks[o+1]<<8),type:level._blocks[o+2],rm:level._blocks[o+3]};
}
// Background vignette rendered with a level palette
const vigCache=new Map(); // R11-08: separate from frame cache eviction
function vigCanvas(vigIdx,palette,palId){
  const key='vig'+vigIdx+'|'+palId+'|v'+palVersion;
  if(vigCache.has(key))return vigCache.get(key);
  const v=D.vignettes[vigIdx];if(!v)return null;
  if(!v._idx)v._idx=b64bytes(v.idx);
  const cv=document.createElement('canvas');cv.width=v.w;cv.height=v.h;
  const ctx=cv.getContext('2d');const im=ctx.createImageData(v.w,v.h);
  for(let i=0;i<v.w*v.h;i++){
    const c=palette[v._idx[i]]||[0,0,0];const p=i*4;
    im.data[p]=c[0];im.data[p+1]=c[1];im.data[p+2]=c[2];im.data[p+3]=255;
  }
  ctx.putImageData(im,0,0);
  while(vigCache.size>64)vigCache.delete(vigCache.keys().next().value);
  vigCache.set(key,{cv,ox:0,oy:0,w:v.w,h:v.h});
  return vigCache.get(key);
}
function drawAnimBox(ctx,world,desIdx,animIdx,frame,objX,objY,offsetBX,palette,palId,flip,opts){
  // objX/objY is the object origin on screen (screen_x/screen_y in
  // display2); frame rect and layers sit at their table offsets from it.
  return drawAnim(ctx,world,desIdx,animIdx,frame,objX,objY,palette,palId,flip,
    Object.assign({offsetBX},opts||{}));
}
const spriteCache=new Map();
// affiche.c display_sprite/display_sprite_NoClip: mirrored iff
// ((sprite->flags&4)!=0)==flipped (flags=s[10]); DISPLAY_FIXE passes
// flipped=1. mode 'diff' is DrawSpriteDiffNormal=Normal256 (only v==0
// transparent, full palette) for scroll sprites (R11-06); default
// 'normal' applies the RLE run rule. R11-09.
function drawSpriteRaw(ctx,world,desIdx,spriteIdx,x,y,palette,palId,opts){
  opts=opts||{};
  const g=getDES(world,desIdx);if(!g)return null;
  const sp=g.des.sprites[spriteIdx];if(!sp||!sp[2]||!sp[3])return null;
  const mode=opts.mode||'normal';
  let mirrored=opts.flipped!==undefined?(((sp[10]&4)!==0)===(!!opts.flipped)):false;
  if(opts.mirrorX)mirrored=!mirrored; // R16 widescreen extension mirror copy
  const key=g.id+'|spr'+spriteIdx+'|'+palId+'|v'+palVersion+'|'+mode+'|'+(mirrored?1:0);
  let cv=spriteCache.get(key);
  if(!cv){
    cv=document.createElement('canvas');cv.width=sp[2];cv.height=sp[3];
    const c2=cv.getContext('2d');const im=c2.createImageData(sp[2],sp[3]);const img=desImg(g.des);
    for(let yy=0;yy<sp[3];yy++){
      let xx=0;
      while(xx<sp[2]){
        const v=img[sp[0]+yy*sp[2]+xx];
        if(mode!=='diff'&&v>=160){xx+=Math.max(1,v-160);continue;}
        if(v!==0){const c=palette[v]||[255,0,255];
          const q=(yy*sp[2]+(mirrored?sp[2]-1-xx:xx))*4;
          im.data[q]=c[0];im.data[q+1]=c[1];im.data[q+2]=c[2];im.data[q+3]=255;}
        xx++;
      }
    }
    c2.putImageData(im,0,0);
    while(spriteCache.size>2000)spriteCache.delete(spriteCache.keys().next().value);
    spriteCache.set(key,cv);
  }
  if(opts.scaleX&&opts.scaleX!==1)ctx.drawImage(cv,Math.round(x),Math.round(y),Math.ceil(cv.width*opts.scaleX),cv.height);
  else ctx.drawImage(cv,Math.round(x),Math.round(y));return cv;
}
function spriteOfRef(world,desIdx,ref){ // basic.c sprite_of_ref: id -> index
  const g=getDES(world,desIdx);if(!g)return 0;
  const i=g.des.sprites.findIndex(sp=>sp[1]===ref);
  return i<0?0:i;
}
window.RAY={D,b64bytes,getDES,getETA,stateOf,frameCanvas,drawAnim,drawAnimBox,drawBray,drawText,textWidth,tileAtlas,blockAt,vigCanvas,desImg,drawSpriteRaw,spriteOfRef,bumpPaletteVersion,get palVersion(){return palVersion;}};
})();
