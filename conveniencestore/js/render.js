/* v144 M3狀態列第四欄/M4金額框動態寬/M6城市圖示可見性/M7商譽指標公式/M8日期格式/M9舞台800x600:皆HTML適配或待證據,原版DFM0x313cf4欄寬250/300/131,不得宣稱還原 */
const cv=$("#stage"),VW=800,VH=600;let floaters=[],viewMode='store',soundOn=true,lastDing=0,_chromeKey="",_chromeDom="";function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function num(v,d){const _d=(typeof d==="number"||typeof d==="string")&&Number.isFinite(+d)?+d:0;if((typeof v!=="number"&&typeof v!=="string")||(typeof v==="string"&&!v.trim()))return _d;const n=+v;return Number.isFinite(n)?n:_d;}
function strictCoord(v){return typeof v==="number"&&Number.isFinite(v)?v:(typeof v==="string"&&v.trim()!==""&&Number.isFinite(+v)?+v:null);}
function strictInt(v){if(Number.isInteger(v))return Math.abs(v)<=1000000000?v:null;if(typeof v==="string"&&/^-?\d{1,10}$/.test(v.trim())){const n=parseInt(v.trim(),10);return Math.abs(n)<=1000000000?n:null;}
return null;}
const ORIG_SRC_MAX={menu:28,wall:25,floor:6,btn:257,npc:71,cscs:586,cscon:151,csconNight:151};function validAssetSrc(v){return(typeof v==="string"&&v.length>0&&v.length<=16777216&&v.trim()===v&&!/[\s"'<>`\\\u0000-\u001f\u007f]/.test(v)&&(/^(blob:|data:image\/)/i.test(v)||!/^[a-z][a-z0-9+.-]*:/i.test(v)))?v:null;}
function origSrc(group,idx){const _o=(typeof ORIG!=="undefined"&&ORIG&&typeof ORIG==="object")?ORIG:null;if(!_o)return null;if(group==="bg")return validAssetSrc(_o.bg);if(!Object.hasOwn(ORIG_SRC_MAX,group))return null;const _i=strictInt(idx);if(_i==null||_i<0||_i>ORIG_SRC_MAX[group]||!Array.isArray(_o[group]))return null;return validAssetSrc(_o[group][_i]);}
const _assetSigCache182=new WeakMap();
function assetSig(arr){
 /*v182:陣列身分+長度+首尾元素memoize;素材種子變動另有assetGen入靜態鍵,不漏更新*/
 if(Array.isArray(arr)&&arr.length>8){const _c=_assetSigCache182.get(arr);
  if(_c&&_c.len===arr.length&&_c.first===arr[0]&&_c.last===arr[arr.length-1])return _c.sig;
  const _sig=_assetSigRaw182(arr);
  _assetSigCache182.set(arr,{len:arr.length,first:arr[0],last:arr[arr.length-1],sig:_sig});
  return _sig;}
 return _assetSigRaw182(arr);}
function _assetSigRaw182(arr){let h=Array.isArray(arr)?arr.length:0;const a=Array.isArray(arr)?arr:[],_step=a.length>4096?Math.ceil(a.length/4096):1;for(let i=0;i<a.length;i+=_step){const v=a[i];if(!v)continue;let str;try{str=String(v);}catch(e){str="\u0000bad";}let sh=str.length+(typeof v==="string"?7:13);const step=Math.max(1,Math.floor(str.length/256));for(let k=0;k<str.length;k+=step)sh=(sh*33+str.charCodeAt(k))%1000003;sh=(sh*33+str.charCodeAt(str.length-1))%1000003;h=(h*31+i+1+sh)%1000000007;}
return h;}
function dirNorm(v,d){const n=strictInt(v);return n==null?(d??2):((n%4)+4)%4;}
function clockNorm(h,m){const hh=((typeof h!=="number"&&typeof h!=="string")||h===""||!Number.isFinite(+h))?12:((Math.trunc(+h)%24)+24)%24;const mm=((typeof m!=="number"&&typeof m!=="string")||m===""||!Number.isFinite(+m))?0:((Math.floor(+m)%1440)+1440)%1440;const total=((hh*60+mm)%1440+1440)%1440;return{hour:Math.floor(total/60),minute:Math.floor((total%60)/3)*3};/*v148 C23顯示分鐘量化3的倍數*/}
function assetGen(){if(typeof _origAssetGen==="undefined"||!_origAssetGen||typeof _origAssetGen!=="object")return"0";return[...arguments].map(g=>{const v=Object.hasOwn(_origAssetGen,g)?_origAssetGen[g]:0;return Number.isInteger(v)&&v>=0?String(v):"0";}).join(",");}
function _svgImgFallback(fb){return` onerror="this.onerror=null;if(this.parentNode)this.outerHTML=decodeURIComponent('${encodeURIComponent(fb).replace(/'/g,"%27")}')"`;}
/* v178 效能架構(HTML適配):人物/貨架/收銀台圖片失敗fallback改共用handler+短參數。
   量測根因:舊版每人每幀生成約3.5KB合成人物SVG並encodeURIComponent塞入onerror屬性,
   dyn字串50KB中onerror佔43KB(87%),每幀建字串/解析/morph/雜湊/快照序列化全付此成本。
   fallback畫面與舊版相同(personSVG/貨架符號同參數),僅改為失敗當下才生成。 */
function _npcImgError178(el){try{
 var idx=el.getAttribute("data-npc"),frame=+el.getAttribute("data-npc-frame"),stand=+el.getAttribute("data-npc-stand");
 if(frame!==stand&&!el.hasAttribute("data-npc-noretry")&&!el.dataset.npcRetried){
  el.dataset.npcRetried="1";try{_npcMissing.add(idx+"_"+frame);}catch(e){}
  el.setAttribute("data-npc-frame",String(stand));
  el.setAttribute("href","image/npc/f"+idx+"_"+stand+".webp");return;}
 el.onerror=null;try{_npcMissing.add(idx+"_"+frame);}catch(e){}
 var p=String(el.getAttribute("data-fb")||"").split(",").map(Number);
 if(el.parentNode&&p.length>=6)el.outerHTML=personSVG(p[0],p[1],0.9,{phase:p[2],moving:!!p[3],back:!!p[4]},p[5]);
 else if(el.parentNode)el.remove();
}catch(e){try{el.remove();}catch(_){}}}
function _shelfImgError178(el){try{
 el.onerror=null;
 var idx=el.getAttribute("data-cscs"),fb=String(el.getAttribute("data-fb")||"").split(",");
 try{_cscsMissing.add((fb[3]||"f")+idx);}catch(e){}
 var cell=String(el.getAttribute("data-cell")||"0,0").split(","),p=iso(null,+cell[0]||0,+cell[1]||0);
 var op=fb[2]?` opacity="${fb[2]}"`:"";
 if(el.parentNode)el.parentNode.outerHTML=`<g${op}><ellipse cx="${p.x}" cy="${p.y+30}" rx="30" ry="8" fill="rgba(0,0,0,.18)"/><use data-adapt="HTML適配:貨架合成代替符號,非原版素材(cscs原圖優先)" href="#shelf-${fb[0]||"dry"}" transform="translate(${p.x},${p.y+32}) scale(${fb[1]||".62"},.62)"/></g>`;
}catch(e){try{el.remove();}catch(_){}}}
function _checkoutImgError178(el){try{
 el.onerror=null;try{_cscsMissing.add((el.getAttribute("data-fb")||"f")+"0");}catch(e){}
 var cell=String(el.getAttribute("data-cell")||"0,0").split(","),p=iso(null,+cell[0]||0,+cell[1]||0);
 if(el.parentNode)el.outerHTML=`<use data-adapt="HTML適配:收銀台合成代替符號,非原版素材(cscs#0原圖優先)" href="#checkout" transform="translate(${p.x},${p.y+32}) scale(.62)"/>`;
}catch(e){try{el.remove();}catch(_){}}}
/* v178 canvas圖片層:作用中舞台與非作用中鏡像的HTML img疊層(112+144個img節點,
   每幀cssText/zIndex更新與paint)改單一canvas drawImage;座標/裁切/透明度/z序
   與舊鏡像層同items計算,像素化(imageSmoothing關)同舊image-rendering:pixelated。
   圖片未載入完成前SVG原圖保持可見,載入後才隱藏SVG圖改canvas繪製,畫面不變。 */
var _imgCache178=new Map(),_imgDirtyT178=0;
function _imgDirty178(){if(_imgDirtyT178)return;_imgDirtyT178=setTimeout(function(){_imgDirtyT178=0;
 try{_htmlLayerGuard="";_htmlLayerSig="";if(typeof _syncHtmlImgLayer==="function")_syncHtmlImgLayer();}catch(e){}
 try{if(window.__mdi167&&window.__mdi167.mirrorPending&&window.__mdi167.mirrorPending())window.__mdi167.mirror(true);}catch(e){}
},150);}/*v182:圖片onload失效合併窗30->150ms,載入期不反覆全幅重畫靜態層*/
function _img178(href){var e=_imgCache178.get(href);if(e)return e;
 e={img:new Image(),loaded:false,failed:false};e.img.decoding="async";
 e.img.onload=function(){e.loaded=e.img.naturalWidth>0;e.failed=!e.loaded;_imgDirty178();};
 e.img.onerror=function(){e.failed=true;_imgDirty178();};
 e.img.src=href;_imgCache178.set(href,e);
 if(_imgCache178.size>900){for(var k of _imgCache178.keys()){if(k!==href){_imgCache178.delete(k);break;}}}
 return e;}
function _drawItems178(canvas,items,geom){
 var dpr=Math.min(2,window.devicePixelRatio||1);
 var W=Math.max(1,Math.round(geom.w*dpr)),H=Math.max(1,Math.round(geom.h*dpr));
 if(canvas.width!==W)canvas.width=W;
 if(canvas.height!==H)canvas.height=H;
 var ctx=canvas._ctx182||(canvas._ctx182=canvas.getContext&&canvas.getContext("2d"));
 if(!ctx)return 0;
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.clearRect(0,0,geom.w,geom.h);
 ctx.imageSmoothingEnabled=false;
 var drawn=0,pending=0;
 /*v182:相同clip/alpha連續圖只save/clip一次(dyn全共用storeClip),無clip無alpha免save/restore;
   繪製順序與裁切範圍不變*/
 var saved=false,curClipKey=null,curAlpha=1;
 function setVis(si,v){if(si&&si.style&&si.style.visibility!==v)si.style.visibility=v;}
 for(var n=0;n<items.length;n++){var it=items[n],e=_img178(it.href);
  if(!e.loaded){pending++;setVis(it.si,"");continue;}
  var dx=(it.x-geom.vx)*geom.scale+geom.ox,dy=(it.y-geom.vy)*geom.scale+geom.oy;
  var dw=it.w*geom.scale,dh=it.h*geom.scale;
  if(dx+dw<0||dy+dh<0||dx>geom.w||dy>geom.h){setVis(it.si,"hidden");continue;}
  var alpha=it.op?Math.max(0,Math.min(1,+it.op)):1;
  var clipKey=null,cx0,cy0,cx1,cy1;
  if(it.clip){
   /*v182:clip用完整clip矩形+排除區(evenodd),與逐圖intersect裁切結果等價,同clip連續圖可合併一次*/
   cx0=it.clip.x;cy0=it.clip.y;cx1=it.clip.x+it.clip.w;cy1=it.clip.y+it.clip.h;
   clipKey=(it.clip.id||"")+"|"+cx0+","+cy0+","+cx1+","+cy1+"|"+(it.excl?it.excl.map(function(r){return r.join(",");}).join(";"):"");
  }
  if(clipKey!==curClipKey||alpha!==curAlpha){
   if(saved){ctx.restore();saved=false;}
   if(clipKey||alpha!==1){
    ctx.save();saved=true;
    if(alpha!==1)ctx.globalAlpha=alpha;
    if(clipKey){
     ctx.beginPath();
     ctx.rect((cx0-geom.vx)*geom.scale+geom.ox,(cy0-geom.vy)*geom.scale+geom.oy,
              (cx1-cx0)*geom.scale,(cy1-cy0)*geom.scale);
     var excl=it.excl||[];
     for(var q=0;q<excl.length;q++){var rr=excl[q];
      var ex0=Math.max(cx0,rr[0]),ey0=Math.max(cy0,rr[1]);
      var ex1=Math.min(cx1,rr[0]+rr[2]),ey1=Math.min(cy1,rr[1]+rr[3]);
      if(ex1>ex0&&ey1>ey0)ctx.rect((ex0-geom.vx)*geom.scale+geom.ox,
        (ey0-geom.vy)*geom.scale+geom.oy,(ex1-ex0)*geom.scale,(ey1-ey0)*geom.scale);
     }
     ctx.clip("evenodd");
    }
   }
   curClipKey=clipKey;curAlpha=alpha;
  }
  var iw=e.img.naturalWidth,ih=e.img.naturalHeight;
  if(it.fit==="contain"||it.fit==="cover"){
   var sc=it.fit==="contain"?Math.min(dw/iw,dh/ih):Math.max(dw/iw,dh/ih);
   if(it.fit==="contain")ctx.drawImage(e.img,dx+(dw-iw*sc)/2,dy+(dh-ih*sc)/2,iw*sc,ih*sc);
   else{var sw2=dw/sc,sh2=dh/sc;
    ctx.drawImage(e.img,(iw-sw2)/2,(ih-sh2)/2,sw2,sh2,dx,dy,dw,dh);}
  }else ctx.drawImage(e.img,dx,dy,dw,dh);
  drawn++;
  if(it.si&&it.si.style&&!(it.si.hasAttribute&&it.si.hasAttribute("data-tool-id")))
   setVis(it.si,"hidden");
 }
 if(saved)ctx.restore();
 canvas._pending178=pending;
 return drawn;
}
let _stretchMissingSince=0;function _syncStretchOpen(){try{if(typeof window==="undefined"||!window._stretchOpen){_stretchMissingSince=0;return;}
if(typeof document!=="undefined"&&document.querySelector('#overlayBox [data-dfm89-form="TStretchForm"],#winLayer [data-dfm89-form="TStretchForm"],#stretchImg')/*v146多視窗偵測擴及winLayer*/){_stretchMissingSince=0;return;}
if(typeof _overlayStack!=="undefined"&&Array.isArray(_overlayStack)&&_overlayStack.length){_stretchMissingSince=0;return;}
const _now=Date.now();if(!_stretchMissingSince){_stretchMissingSince=_now;return;}
if(_now-_stretchMissingSince>350){window._stretchOpen=false;_stretchMissingSince=0;}}catch(e){}}
if(typeof window!=="undefined")window._clearStretchOpenIfGone=_syncStretchOpen;/*v142P3補:emoji心情衍生泡泡層移除,泡泡僅thought149-153*/
const _btnMissing=(typeof _missingTTL==="function")?_missingTTL(60000):null;const _expertMissing=(typeof _missingTTL==="function")?_missingTTL(60000):null;function _srcKey(src){let h=src.length;const _st=Math.max(1,Math.floor(src.length/64));for(let k=0;k<src.length;k+=_st)h=(h*33+src.charCodeAt(k))%1000003;return h+"_"+src.length;}
function _btnSrc(idx){const _src=origSrc("btn",idx);return(_src&&!(_btnMissing&&_btnMissing.has(idx+"_"+_srcKey(_src))))?_src:null;}
function _origChromeImgError(el){try{el.onerror=null;const _idx=el.dataset&&/^\d+$/.test(el.dataset.csbtn||"")?+el.dataset.csbtn:null;if(_idx!=null&&_btnMissing)_btnMissing.add(_idx+"_"+_srcKey(el.getAttribute("href")||""));const x=+el.getAttribute("x")||0,y=+el.getAttribute("y")||0,w=Math.max(1,+el.getAttribute("width")||40),h=Math.max(1,+el.getAttribute("height")||40);const _t=el.querySelector?el.querySelector("title"):null,label=el.getAttribute("aria-label")||(_t?_t.textContent:"")||"";const _wasFocus=typeof document!=="undefined"&&document.activeElement===el;const g=document.createElementNS("http://www.w3.org/2000/svg","g");["data-tool-id","data-csbtn","data-media","data-attack","data-rep","data-mdi-element","data-mdi-x","tabindex","role","aria-label","aria-hidden"].forEach(a=>{const v=el.getAttribute(a);if(v!=null)g.setAttribute(a,v);});if(el.dataset&&el.dataset.toolId)g.setAttribute("style","cursor:pointer");g.innerHTML=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="rgba(255,255,255,.25)" stroke="#fff"/><text x="${x+w/2}" y="${y+h/2+3}" font-size="9" text-anchor="middle" fill="#fff"${label.length*9>w-4?`textLength="${Math.max(1,w-4)}"lengthAdjust="spacingAndGlyphs"`:""}>${esc(label)}</text><title>${esc(label)}</title>`;el.replaceWith(g);if(_wasFocus&&g.focus)g.focus({preventScroll:true});}catch(e){try{el.style.display="none";}catch(_){}}}
if(typeof window!=="undefined")window._origChromeImgError=_origChromeImgError;const _baseMissing=(typeof _missingTTL==="function")?_missingTTL(60000):null;let _imgFailGen=0;function _baseSrc(group,idx){const _src=origSrc(group,idx);return(_src&&!(_baseMissing&&_baseMissing.has(group+idx+"_"+_srcKey(_src))))?_src:null;}
function _baseImgError(el){try{el.onerror=null;const _k=el.dataset&&el.dataset.baseKey;if(_k&&_baseMissing)_baseMissing.add(_k);if(_k&&_k.startsWith("btn166_")&&_btnMissing)_btnMissing.add("166_"+_k.slice(7));_imgFailGen++;el.remove();}catch(e){try{el.style.display="none";}catch(_){}}}
if(typeof window!=="undefined")window._baseImgError=_baseImgError;function _storeClosedNow(){try{return typeof G!=="undefined"&&!!G&&num(G.closedUntil)>(typeof absDay==="function"?absDay():0)*24+num(G.hour)+num(G.minute)/60;}catch(e){return false;}}
function _sub0Hint(closed){return closed?"開店囉!呵呵呵~":"不賣了啦!";}
function strHash(s){let _s;try{_s=(typeof s==="string"?"s:":typeof s==="number"?"n:":typeof s==="boolean"?"b:":s==null?"z:":"o:")+String(s??"");}catch(e){_s="o:bad";}let h=_s.length%1000003;const _step=Math.max(1,Math.floor(_s.length/512));for(let i=0;i<_s.length;i+=_step)h=(h*33+_s.charCodeAt(i))%1000003;if(_s.length)h=(h*33+_s.charCodeAt(_s.length-1))%1000003;return h;}
function safeKey(v){try{return JSON.stringify(v);}catch(e){const seen=new WeakSet();try{return JSON.stringify(v,(k,val)=>{if(val&&typeof val==="object"){if(seen.has(val))return"[circular]";seen.add(val);}return typeof val==="bigint"?String(val):val;});}catch(_){return"bad-key";}}}
const _strHashNull=strHash(null);const _cfSi=v=>{const n=Number.isInteger(v)&&Math.abs(v)<=1000000000?v:(typeof v==="string"&&/^-?\d{1,10}$/.test(v.trim())?parseInt(v.trim(),10):null);return n==null||Math.abs(n)>1000000000?0:n+2000000000;};const _cfSh=v=>v==null?_strHashNull:strHash(v);function cfCellSig(cells){let a=Array.isArray(cells)?cells.length:0;const _cs=Array.isArray(cells)?cells:[],_cstep=_cs.length>5000?Math.ceil(_cs.length/5000):1,si=_cfSi,sh=_cfSh;for(let _ci=0;_ci<_cs.length;_ci+=_cstep){const c=_cs[_ci];if(!c||typeof c!=="object"){a=(a*31+17+_ci)%1000000007;continue;}
a=(a*31+si(c.row)*49+si(c.col)+si(c.typeId)*7+si(c.spriteId)+si(c.anchorRow)*49+si(c.anchorCol)
+si(c.origTypeId)*13+si(c.origSpriteId)+(strictInt(c.drawFlag)===0?3:0)+(c.rebuildable?19:0)
+sh(c.owner)+sh(c.bld)*3+sh(c.type)*5+sh(c.rival)*11+sh(c.icon)*29
+sh(c.price)+sh(c.pop)*23+sh(c.consumer)*37+sh(c.landWeight)*41+sh(c.sumW)*43+sh(c.sentinel)*47+sh(c.name)*53+si(c.x)*17+si(c.y)*19)%1000000007;}
return a;}
function sunkenRect(x,y,w,h,fill){x=strictCoord(x)??0;y=strictCoord(y)??0;w=Math.max(0,strictCoord(w)??0);h=Math.max(0,strictCoord(h)??0);fill=(typeof fill==="string"&&/^(#[0-9a-fA-F]{3,8}|rgba?\([0-9., %]+\))$/.test(fill))?fill:"#f0e8d8";return`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/><path d="M${x} ${y+h} V${y} H${x+w}" fill="none" stroke="#808080"/><path d="M${x} ${y+h-1} V${y+1} H${x+w-1}" fill="none" stroke="#404040" opacity=".55"/><path d="M${x} ${y+h} H${x+w} V${y}" fill="none" stroke="#fff"/>`;}
const CSCON_W=[128,128,128,128,128,128,128,128,128,64,64,65,128,128,128,128,128,128,128,64,128,64,128,65,128,65,128,128,64,128,128,128,128,128,64,128,64,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,128,64,128,64,65,128,65,128,128,64,65,128,65,128,65,128,128,128,128,128,128,128,128,128,128,128,130,128,128,128,128,128,128,128,128,128,128,128,128,65,128,128,128,64,65,128,64,64,65,128,64,64,65,128,64,64,65,128,64,65,128,64,65,65,128,64,65,128,64,65,65,128,64,64,65,128,64,128,128,65,65,128,64,64,128,124,126,124,125,128,124,126,128,128,128,128,128,128,128];const CSCON_H=[154,135,161,125,121,50,64,60,64,64,57,69,101,100,128,123,123,99,105,80,101,70,125,70,101,68,100,100,68,68,64,68,68,100,68,100,68,64,64,68,68,68,64,64,68,64,64,67,65,67,68,64,64,101,80,101,70,69,101,80,101,101,113,115,101,68,100,68,100,88,65,82,109,114,103,127,104,193,108,107,106,82,123,126,130,97,106,84,82,155,137,210,116,151,240,136,93,133,193,161,192,94,215,183,214,102,184,153,184,100,162,100,101,159,107,73,183,184,74,104,167,108,156,265,286,197,284,74,145,76,320,124,72,189,210,172,208,82,159,106,147,139,154,161,152,175,168,127,131,128,115,133];const PICON={noodle:"p-noodle",cookie:"p-gift",candy:"p-gift",choco:"p-gift",chips:"p-gift",can:"p-cola",bread:"p-bread",cola:"p-cola",juice:"p-cola",milk:"p-milk",coffee:"p-coffee",tea:"p-cola",water:"p-cola",beer:"p-beer",icecream:"p-icecream",dumpling:"p-bento",pizza:"p-bento",popsicle:"p-icecream",bento:"p-bento",onigiri:"p-bento",sandwich:"p-bread",teaegg:"p-teaegg",hotdog:"p-bread",oden:"p-bento",bun:"p-bread",news:"p-mag",magazine:"p-mag",comic:"p-mag",tissue:"p-tissue",battery:"p-battery",umbrella:"p-umbrella",stationery:"p-card",toy:"p-gift",phonecard:"p-card",topup:"p-card",flower:"p-flower",condom:"p-gift",mooncake:"p-gift",pomelo:"p-gift",xmascard:"p-card",xmastree:"p-flower",candygift:"p-gift",redenv:"p-card",newyeargift:"p-gift",zongzi:"p-bento",sachet:"p-gift",copy:"p-card",fax:"p-card",microwave:"p-bento"};const PICON_ID={p1:"p-beer",p5:"p-tissue",p6:"p-tissue",p12:"p-cola",p14:"p-cola",p15:"p-milk",p16:"p-bento",p18:"p-icecream",p19:"p-gift",p20:"p-cola",p21:"p-cola",p23:"p-gift",p26:"p-mag",p27:"p-card",p30:"p-mag",p31:"p-mag",p32:"p-mag",p33:"p-mag",p34:"p-mag",p35:"p-gift",p37:"p-card",p38:"p-gift",p39:"p-gift",p41:"p-flower",p42:"p-gift",p43:"p-gift"};function picon(pid,size){const s=clamp(Math.round(num(size,22))||22,1,128);const _pn=(typeof PRODUCTS!=="undefined"&&Array.isArray(PRODUCTS))?(PRODUCTS.find(p=>p&&p.id===pid)||{}).name:"";const _pk=Object.keys(PICON).find(k=>_pn&&_pn.toLowerCase().includes(k))||({包子:"bun",茶葉蛋:"teaegg",關東煮:"oden",便當:"bento",飯糰:"onigiri",三明治:"sandwich",熱狗:"hotdog",咖啡:"coffee",茶類:"tea",果汁:"juice",礦泉水:"water",台啤:"beer",啤酒:"beer",牛奶:"milk",麵包:"bread",餅乾:"cookie",糖果:"candy",巧克力:"choco",洋芋片:"chips",泡麵:"noodle",水餃:"dumpling",披薩:"pizza",冰棒:"popsicle",冰淇淋:"icecream",報紙:"news",雜誌:"magazine",漫畫:"comic",衛生紙:"tissue",電池:"battery",雨傘:"umbrella",文具:"stationery",玩具:"toy",電話卡:"phonecard",儲值卡:"topup",花束:"flower",保險套:"condom",月餅:"mooncake",柚子:"pomelo",耶誕卡:"xmascard",耶誕樹:"xmastree",粽子:"zongzi",香包:"sachet",影印:"copy",傳真:"fax",微波:"microwave"}[_pn]);return`<svg data-adapt="HTML適配:商品合成代替圖示,非原版素材(cscd原圖優先)" width="${s}" height="${s}" viewBox="-14 -14 28 28" style="vertical-align:-5px" aria-hidden="true" focusable="false"><use href="#${Object.hasOwn(PICON_ID,pid)?PICON_ID[pid]:(Object.hasOwn(PICON,pid)?PICON[pid]:(Object.hasOwn(PICON,_pk)?PICON[_pk]:"p-box"))}"/></svg>`;}
const EXPERT_CSNP={"exp-hr":0,"exp-train":1,"exp-research":2,"exp-city":4,"exp-design":3,"exp-media":5,"exp-account":6,"exp-detect":7};/*v147 C29 最小改render:移除exp-market重複鍵(exp-research即市場調查專家肖像2),與data EXPERT_PORTRAIT_ORDER_V147一致*/const EXPERT_GENERIC={"exp-design":["室內設計專家","#7a5af8"],"exp-media":["傳播媒體專家","#e85da8"],"exp-detect":["市場調查專家","#34506e"]};function expertIcon(id,size){const s=clamp(Math.round(num(size,54))||54,1,160);id=(typeof id==="string"&&/^[a-z0-9-]+$/i.test(id))?id:"exp-research";const idx=Object.hasOwn(EXPERT_CSNP,id)?EXPERT_CSNP[id]:null,gen=Object.hasOwn(EXPERT_GENERIC,id)?EXPERT_GENERIC[id]:null,label=gen?gen[0]:"專家";const fb=gen?`<svg data-adapt="HTML適配:專家合成代替人物,非原版素材(csnp肖像優先)" width="${s}" height="${Math.round(s*124/84)}" viewBox="-42 -72 84 124" style="vertical-align:middle" aria-hidden="true" focusable="false">${personSVG /* v117 C4 專家fallback已有可見文字標籤,SVG裝飾不三重播報 */(0,34,0.92,{shirt:gen[1],phase:idx??3},2)}<text x="0" y="52" font-size="13" font-weight="bold" text-anchor="middle" fill="#1a3a2a" textLength="76" lengthAdjust="spacingAndGlyphs">${label}</text></svg>`:`<svg data-adapt="HTML適配:專家合成代替圖示,非原版素材(csnp肖像優先)" width="${s}" height="${Math.round(s*124/84)}" viewBox="-42 -72 84 124" style="vertical-align:middle" aria-hidden="true" focusable="false"><use href="#${esc(id)}"/></svg>`;const _npcSrcRaw=idx!=null?(origSrc("npc",idx)||(typeof window!=="undefined"&&window.__csImg?window.__csImg("csnp",idx):"image/csnp/"+idx+".jpg")):null,_npcKey=_npcSrcRaw?idx+"_"+_srcKey(_npcSrcRaw):null,_npcSrc=(_npcSrcRaw&&!(_expertMissing&&_expertMissing.has(_npcKey)))?_npcSrcRaw:null;if(_npcSrc)return`<img decoding="async" draggable="false" loading="eager" alt="" aria-hidden="true" src= "${esc(_npcSrc)}" onerror="this.onerror=null;if(typeof _expertMissing!=='undefined'&&_expertMissing)_expertMissing.add('${_npcKey}');if(this.parentNode)this.outerHTML=decodeURIComponent('${encodeURIComponent(fb).replace(/'/g,"%27")}')" style="width:${s}px;height:${Math.round(s*120/105)}px;object-fit:contain;vertical-align:middle" data-csnp="${idx}">`;return fb;}
const STORE_X=47,STORE_Y=93;function stagePoint(e,rect){/*v174-a 依 #stage 實際 viewBox 映射（作用中子窗裁切 47 49 705 477／0 93 800 485，preserveAspectRatio meet letterbox），舊版恆 800x600 使裁切後點擊偏移*/const _lay=typeof layoutMode!=="undefined"&&layoutMode&&typeof viewMode!=="undefined"&&viewMode==="store";if(_lay)return{mx:STORE_X+(e.clientX-rect.left)*705/rect.width,my:STORE_Y+(e.clientY-rect.top)*433/rect.height};const _st=typeof document!=="undefined"?document.getElementById("stage"):null;const _vb=(_st&&_st.getAttribute("viewBox")||"0 0 800 600").split(/\s+/).map(Number);const _vx=_vb[0]||0,_vy=_vb[1]||0,_vw=_vb[2]||800,_vh=_vb[3]||600;const _sc=Math.min(rect.width/_vw,rect.height/_vh);const _ox=(rect.width-_vw*_sc)/2,_oy=(rect.height-_vh*_sc)/2;return{mx:_vx+(e.clientX-rect.left-_ox)/_sc,my:_vy+(e.clientY-rect.top-_oy)/_sc};}
function cellCoord(v){const n=strictCoord(v);return n==null||n<-4||n>24?null:n;}
function iso(s,x,y){x=cellCoord(x)??0;y=cellCoord(y)??0;const dx=STORE_X+320+32*x-32*y,dy=STORE_Y+107+16*x+16*y;return{x:dx+32,y:dy,dx,dy,tw:64,th:32};}
function shelfDest(x,y,meta){const cx=cellCoord(x),cy=cellCoord(y);if(cx==null||cy==null||!Array.isArray(meta)||meta.length<4)return null;return{x:Math.round(STORE_X+320+32*cx-32*cy+meta[2]),y:Math.round(STORE_Y+139+16*cx+16*cy-meta[1]-meta[3]),w:meta[0],h:meta[1]};}
function npcDest(x,y,fwOff,metaH,metaOff){const cx=cellCoord(x),cy=cellCoord(y);if(cx==null||cy==null||strictCoord(fwOff)==null||strictCoord(metaH)==null||strictCoord(metaOff)==null)return null;return{x:Math.round(STORE_X+320+32*cx-32*cy+fwOff),y:Math.round(STORE_Y+139+16*cx+16*cy-metaOff-metaH)/*v163 人物destY基底139:原版0x451b40 destY=123+4qx+4qy-h-yoff,格中心q=4格+2代入=139+16x+16y-h-yoff,腳底=菱形底頂點-yoff(與貨架shelfDest同基底);舊123使人物上移16px*/,cx:Math.round(STORE_X+352+32*cx-32*cy)};}
function seeded(seed){let x=Math.sin((Number.isFinite(+seed)?+seed:0)*127.1+311.7)*43758.5453;return x-Math.floor(x);}
const SKIN=["#ffd9b3","#f2c894","#e0aa72","#c98a54"],HAIR=["#2b2118","#4a3220","#7a5230","#b08968","#222222","#8a8a8a"],PANTS=["#34506e","#4a4a55","#6e4a34","#2e5e4e","#7a3b4f"];function personSVG(x,y,scale,opt,now){if(typeof G!=="undefined"&&G&&!(num(G.speed)>0))now=0;/*v159 D21 時間停止合成人物不擺動*/opt={shirt:"#2a7ae8",pants:"#34506e",skin:"#ffd9b3",hair:"#2b2118",...(opt&&typeof opt==="object"?opt:{})};const _col=(v,d)=>(typeof v==="string"&&/^(#[0-9a-fA-F]{3,8}|rgba?\([0-9., %]+\))$/.test(v))?v:d;opt.shirt=_col(opt.shirt,"#2a7ae8");opt.pants=_col(opt.pants,"#34506e");opt.skin=_col(opt.skin,"#ffd9b3");opt.hair=_col(opt.hair,"#2b2118");if(opt.apron)opt.apron=_col(opt.apron,"#fff");if(opt.cap)opt.cap=_col(opt.cap,"#2a7ae8");const px=Number.isFinite(+x)?+x:0,py=Number.isFinite(+y)?+y:0,sc=Number.isFinite(+scale)&&+scale>0?Math.min(4,Math.max(.05,+scale)):1,t=Number.isFinite(+now)?+now:0;const _ph=strictCoord(opt.phase)??0,bob=opt.moving?Math.abs(Math.sin(t*7+_ph))*3:0,swing=opt.moving?Math.sin(t*7+_ph)*20:0;const hy=-70-bob,seed=_ph;const hairStyle=Math.floor(seeded(seed+41)*3);return`<g data-adapt="HTML適配:合成代替人物,非原版素材(csnp原圖優先)" transform="translate(${px.toFixed(1)},${py.toFixed(1)}) scale(${sc})">
<!-- v144 移除合成人物影子,原版無獨立影子0x451554 -->
 <g transform="rotate(${swing} -3 -20)"><rect x="-7.5" y="-20" width="8" height="17" rx="3.6" fill="${opt.pants}" stroke="rgba(40,30,20,.35)"/>
 <path d="M-9 -4 L4 -4 L5.5 1.5 L-9 1.5Z" fill="#2b2b3a"/><rect x="-9" y="-1.4" width="14.5" height="2.8" fill="#fff"/></g>
 <g transform="rotate(${-swing} 3 -20)"><rect x="-0.5" y="-20" width="8" height="17" rx="3.6" fill="${opt.pants}" stroke="rgba(40,30,20,.35)"/>
 <path d="M-2 -4 L11 -4 L12.5 1.5 L-2 1.5Z" fill="#2b2b3a"/><rect x="-2" y="-1.4" width="14.5" height="2.8" fill="#fff"/></g>
 <g transform="translate(0,${-bob})">
 <rect x="-13" y="-44" width="26" height="26" rx="10" fill="${opt.shirt}" stroke="rgba(60,40,30,.45)" stroke-width="1.4"/>
 <path d="M4 -44 L13 -44 L13 -27 Q13 -18 4 -18Z" fill="rgba(0,0,0,.14)"/>
 ${opt.apron?`<rect x="-10"y="-36"width="20"height="18"rx="4"fill="${opt.apron}"/><rect x="-10"y="-36"width="20"height="5"fill="rgba(255,255,255,.55)"/><rect x="-4"y="-26"width="8"height="6"rx="1.5"fill="rgba(255,255,255,.4)"/>`:""}
 <g transform="rotate(${-swing*.85} -12 -40)"><rect x="-16" y="-40" width="7" height="19" rx="3.5" fill="${opt.skin}" stroke="rgba(120,80,50,.3)"/><rect x="-16" y="-40" width="7" height="10" rx="3.5" fill="${opt.shirt}"/></g>
 <g transform="rotate(${swing*.85} 12 -40)"><rect x="9" y="-40" width="7" height="19" rx="3.5" fill="${opt.skin}" stroke="rgba(120,80,50,.3)"/><rect x="9" y="-40" width="7" height="10" rx="3.5" fill="${opt.shirt}"/></g>
 ${opt.longHair?`<rect x="-19"y="${hy+6}"width="7"height="34"rx="3.5"fill="${opt.hair}"/><rect x="12"y="${hy+6}"width="7"height="34"rx="3.5"fill="${opt.hair}"/>`:""}
 <circle cx="0" cy="${hy+12}" r="18" fill="${opt.skin}" stroke="rgba(120,80,50,.45)" stroke-width="1.4"/>
 ${hairStyle===0?`<path d="M-18 ${hy+10} A18 18 0 0 1 18 ${hy+10} L18 ${hy+2} Q9 ${hy+11} 0 ${hy+5} Q-9 ${hy+11} -18 ${hy+2}Z"fill="${opt.hair}"/>`:
   hairStyle===1?`<path d="M-18 ${hy+12} A18 18 0 0 1 18 ${hy+12} L18 ${hy} Q0 ${hy-8} -18 ${hy}Z"fill="${opt.hair}"/><circle cx="-14"cy="${hy+2}"r="6"fill="${opt.hair}"/><circle cx="14"cy="${hy+2}"r="6"fill="${opt.hair}"/>`:
   `<path d="M-18 ${hy+9} A18 18 0 0 1 18 ${hy+9} L15 ${hy-2} Q0 ${hy+8} -15 ${hy-2}Z"fill="${opt.hair}"/><path d="M-4 ${hy-6} Q2 ${hy-13} 9 ${hy-7}"stroke="${opt.hair}"stroke-width="4"fill="none"stroke-linecap="round"/>`}
 <path d="M-12 ${hy} Q0 ${hy-6} 11 ${hy-1}" stroke="rgba(255,255,255,.4)" stroke-width="3.6" fill="none" stroke-linecap="round"/>
 ${opt.cap?`<path d="M-18 ${hy+7} A18 18 0 0 1 18 ${hy+7}Z"fill="${opt.cap}"/><rect x="-4"y="${hy+5}"width="27"height="5.5"rx="2.7"fill="${opt.cap}"/>`:""}
 ${opt.back?`<path d="M-18 ${hy+12} A18 18 0 0 1 18 ${hy+12} L16 ${hy+30} Q0 ${hy+36} -16 ${hy+30}Z"fill="${opt.hair}"/>`:`<path d="M-10.5 ${hy+15} Q-7 ${hy+12} -3.5 ${hy+15}"stroke="#33261c"stroke-width="2.1"fill="none"stroke-linecap="round"/><path d="M3.5 ${hy+15} Q7 ${hy+12} 10.5 ${hy+15}"stroke="#33261c"stroke-width="2.1"fill="none"stroke-linecap="round"/><circle cx="-12"cy="${hy+20}"r="3.6"fill="rgba(242,120,120,.65)"/><circle cx="12"cy="${hy+20}"r="3.6"fill="rgba(242,120,120,.65)"/><path d="M-4.2 ${hy+20.5} Q0 ${hy+24.5} 4.2 ${hy+20.5}"stroke="#a35b3f"stroke-width="1.9"fill="none"stroke-linecap="round"/>`}
 </g></g>`;}
/*v142P3 C7 emoji替代泡泡層移除,缺圖不畫*/
function storeBaseSVG(s,chain){s=s&&typeof s==="object"?s:{};chain=chain&&typeof chain==="object"?chain:{};const _swI=strictInt(s.w),_shI=strictInt(s.h),_sw=_swI!=null&&_swI>=1&&_swI<=20?_swI:10,_sh=_shI!=null&&_shI>=1&&_shI<=20?_shI:6;const p00=iso(s,0,0),pw0=iso(s,_sw,0),p0h=iso(s,0,_sh),pwh=iso(s,_sw,_sh);let out=`<clipPath id="storeClip"><rect x="${STORE_X}" y="${STORE_Y}" width="705" height="433"/></clipPath><g clip-path="url(#storeClip)" data-mdi="TInStore" data-orig-size="705x433" data-adapt="舞台800x600適配,非原版TMainForm936x574"><rect x="${STORE_X}" y="${STORE_Y}" width="705" height="433" fill="#808080" data-mdi-workspace="clAppWorkSpace"/>${_btnSrc(166)?`<image href="${esc(_btnSrc(166))}"x="${STORE_X}"y="${STORE_Y}"width="705"height="433"data-base-key="btn166_${_srcKey(_btnSrc(166))}"onerror="_baseImgError(this)"/>`:""} /* v130 E04 店內底圖166失敗退灰底+166cover層同鍵,舊版破圖 */`;const _hI=strictInt(s.h),hNorm=[6,8,10].includes(_hI)?_hI:clamp(Math.round((_hI||6)/2)*2,6,10);const _origI=strictInt(chain.orig),wallIdx=Math.max(0,Math.min(14,((10-hNorm)/2)*5+(_origI!=null&&_origI>=0&&_origI<=4?_origI:0)));if(_baseSrc("wall",wallIdx))out+=`<image href="${esc(_baseSrc("wall",wallIdx))}" x="${STORE_X}" y="${STORE_Y}" width="705" height="270" data-base-key="wall${wallIdx}_${_srcKey(_baseSrc("wall",wallIdx))}" onerror="_baseImgError(this)" /*v146黑背景(資料組轉交)牆圖純黑色鍵:0x43485c SetColorKey(0)@0x434a5b-64經0x5ac8bc+BltFast 0x11,純黑透明露出166底圖;啟動重建GDI不透明路徑0x451044為衝突證據,依裁決採色鍵,不加混色*/ data-csw-wall="${wallIdx}" data-adapt="原版牆圖色鍵0x43485c SetColorKey(0)+BltFast 0x11純黑透明;0x451044不透明路徑為衝突證據依裁決採色鍵" data-dest="0,0,705x270"/>`;else out+=`<rect x="${STORE_X}" y="${STORE_Y}" width="705" height="270" fill="#f6ecd8"/><polygon points="${p00.x},${p00.y} ${pw0.x},${pw0.y} ${pw0.x},${STORE_Y} ${p00.x},${STORE_Y}" fill="#efe0c6"/>`;const _fsI=strictInt(s.floorStyle),_floorStyle=_fsI!=null?_fsI:0,_floorRaw=(_floorStyle>=0&&_floorStyle<=6)?_baseSrc("floor",_floorStyle):null,floorImg=_floorRaw?esc(_floorRaw):null;/*v149 C2地板>6來源矩形top=floor*64超出圖集0x464bf8,不繪地板(非退0)*/const _v149NoFloor=!(_floorStyle>=0&&_floorStyle<=6);const cells=[];for(let y=0;y<hNorm;y++)for(let x=0;x<10;x++)cells.push([x,y]);/*v169E 地板列數與牆圖同用hNorm(6/8/10):舊版異常h(如7)地板7列但牆圖按8,牆腳與地板列數不一致;原版h僅6/8/10(0x464c77 movsbl store+0x26e)*//*v165C 地板欄數原版固定x=0..9(0x464bf8/0x4b3f58),不隨s.w增減*/cells.push([10,3],[11,3],[12,3],[11,2],[12,2],[11,4],[12,4]);/*v154 A01 推翻v142.1:原版地板0x464c88以表0x63fad0逐格繪入口7格地板,移除造成顧客站黑區*//*v161 移除v160前景走廊地板(13,3)(14,3):牆面大門在(6,0),前景PORCH只保留原版7格店員/更衣地板*/const _seen=new Set();for(let i=cells.length-1;i>=0;i--){const k=cells[i].join(",");if(_seen.has(k))cells.splice(i,1);else _seen.add(k);}
if(_v149NoFloor){}else if(floorImg)out+=cells.map(([x,y])=>{const p=iso(s,x,y);return`<image href="${floorImg}" x="${p.dx}" y="${p.dy}" width="64" height="32" data-csw-floor="${_floorStyle}" data-cell="${x},${y}" data-base-key="floor${_floorStyle}_${_srcKey(_floorRaw)}" onerror="_baseImgError(this)"/>`;}).join("");else out+=`<polygon points="${p00.x},${p00.y} ${pw0.x},${pw0.y} ${pwh.x},${pwh.y} ${p0h.x},${p0h.y}" fill="${typeof floorColor==="string"&&/^(#[0-9a-fA-F]{3,8})$/.test(floorColor)?floorColor:"#f2ead9"}"/>`+cells.map(([x,y])=>{const p=iso(s,x,y);return`<polygon points="${p.x},${p.y} ${p.x+32},${p.y+16} ${p.x},${p.y+32} ${p.x-32},${p.y+16}" fill="${typeof floorColor==="string"&&/^(#[0-9a-fA-F]{3,8})$/.test(floorColor)?floorColor:"#f2ead9"}" stroke="rgba(170,150,115,.5)"/>`;}).join("");out+=`</g>`;return out;}
function doorSVG(s,chain,_staffListOpt182){s=s&&typeof s==="object"?s:{};/*v160 門扇選圖修正:JS wall[i]=csw#i(orig-assets seed ORIG.wall[i]=__csImg(csw,i)、TYF merge wall),原版依連鎖c選左#(15+2c)/右#(16+2c)(來源界0x4515fc-0x451673、載入0x43e516 csw#15-24),舊版以人物遠近f選15+2f/16+2f且左右編號相反,會隨接近換成別家連鎖門;chain未傳時由G.chain/CHAINS.orig推導*/const _chain160=(chain&&typeof chain==="object")?chain:((typeof CHAINS!=="undefined"&&Array.isArray(CHAINS)&&typeof G!=="undefined"&&G)?CHAINS[clamp(Math.trunc(num(G.chain)),0,Math.max(0,CHAINS.length-1))]:null),_c160I=strictInt(_chain160&&_chain160.orig),_chainC=(_c160I!=null&&_c160I>=0&&_c160I<=4)?_c160I:0;const _dhI=strictInt(s.h),_dhNorm=[6,8,10].includes(_dhI)?_dhI:clamp(Math.round((_dhI||6)/2)*2,6,10),b=_dhNorm>=10?3:_dhNorm>=8?2:1,_dpRaw=(typeof doorPos==="function")?doorPos(s):null,dp=(_dpRaw&&cellCoord(_dpRaw.x)!=null&&cellCoord(_dpRaw.y)!=null)?{x:+_dpRaw.x,y:+_dpRaw.y}:{x:5,y:0};let _doorZone=false;{const _inZone=(x,y)=>{const qx=Math.round(4*x+2),qy=Math.round(4*y+2);return qx>=20&&qx<=28&&qy>=0&&qy<=4;};/*v165C 門區原版佔位掃描qx=20..28,qy=0..4(0x472f9f-0x473016),不分人物狀態/身分*/((typeof customers!=="undefined"&&Array.isArray(customers))?customers:[]).forEach(c=>{if(c&&!c.done&&strictCoord(c.x)!=null&&strictCoord(c.y)!=null&&_inZone(+c.x,+c.y))_doorZone=true;});try{(_staffListOpt182||_staffDrawList(s)).forEach(v=>{const xy=_staffXY(v);if(xy&&_inZone(xy.x,xy.y))_doorZone=true;});}catch(e){}/*v182重用draw店員清單*/}
const f=(()=>{const _nowD=Date.now();if(!doorSVG._st||doorSVG._st.s!==s)doorSVG._st={s,v:1,t:_nowD};const _st=doorSVG._st;const _steps=Math.min(2,Math.floor((_nowD-_st.t)/120));if(_steps>0){_st.t+=_steps*120;for(let _i=0;_i<_steps;_i++){if(_doorZone){if(_st.v<3)_st.v++;}else if(_st.v>1)_st.v--;}}return _st.v;})()/*v170E 適配:掉幀/分頁切回時依經過時間補步(上限2步=全開/全關),舊版每render至多1步且t重置使門扇落後人物*/,/*v165C 門扇v原版store+0x10範圍1..3:遞增僅v<3(0x473a55),遞減v=1時跳過(0x473a67),dest0x45167c;逐步開合原版每tick+-1,JS以120ms節流為HTML適配*/_leftIdx=15+_chainC*2,_rightIdx=16+_chainC*2,dL=_baseSrc("wall",_leftIdx),dR=_baseSrc("wall",_rightIdx);/*v160 HTML適配開合動畫:原版門扇dest只隨v(店型欄store+0x10,JS以b代入)分開、無遠近開合;此處保留遠近f僅作滑開位移(左-f*4,-f*2;右+f*4,+f*2,方向同原版v分開方向,最大一階16/8),選圖固定連鎖,明標適配不冒充原版*/let out="";if(dL)out+=`<image href="${esc(dL)}" x="${Math.round(STORE_X+530-16*f)}" y="${Math.round(STORE_Y+137-8*f)}" width="35" height="78" data-csw-door="${_leftIdx}" data-door-side="left" data-door-chain="${_chainC}" data-door-frame="${f}" data-adapt="v161 選圖依連鎖左#(15+2c)0x45163e,dest左530-16v/137-8v原版0x4516fc;v由人物遠近驅動為HTML適配" data-base-key="wall${_leftIdx}_${_srcKey(dL)}" onerror="_baseImgError(this)"/>`;if(dR)out+=`<image href="${esc(dR)}" x="${Math.round(STORE_X+531+16*f)}" y="${Math.round(STORE_Y+138+8*f)}" width="35" height="77" data-csw-door="${_rightIdx}" data-door-side="right" data-door-chain="${_chainC}" data-door-frame="${f}" data-adapt="v161 選圖依連鎖右#(16+2c)0x4515fc,dest右531+16v/138+8v原版0x4516c7;v由人物遠近驅動為HTML適配" data-base-key="wall${_rightIdx}_${_srcKey(dR)}" onerror="_baseImgError(this)"/>`;return out;}
function shelfRunInfo(cell,dirN,maxRun,same){const alongX=(dirN===0||dirN===2);let before=0,after=0;while(same(alongX?cell.x-before-1:cell.x,alongX?cell.y:cell.y-before-1))before++;while(same(alongX?cell.x+after+1:cell.x,alongX?cell.y:cell.y+after+1))after++;const run=before+after+1,M=Math.max(1,maxRun|0);if(alongX){const chunkStart=Math.floor(before/M)*M;return{pos:before-chunkStart,chunkLen:Math.min(M,run-chunkStart),run};}
const chunkFromEnd=Math.floor(after/M)*M;return{pos:after-chunkFromEnd,chunkLen:Math.min(M,run-chunkFromEnd),run};}
const _shelfStateCache=new WeakMap();function _stateSpHyst(s,key,stock,cap){const _base=(stock<=5||cap<=0)?2:(stock<=cap/2)?1:0;if(!s||typeof s!=="object")return _base;let _m=_shelfStateCache.get(s);if(!_m){_m=new Map();_shelfStateCache.set(s,_m);}
const _prev=_m.get(key);if(stock<=5||cap<=0){_m.set(key,{sp:2,cap});return 2;}
if(stock>=cap){_m.set(key,{sp:0,cap});return 0;}
_m.set(key,{sp:_base,cap});return _base;/*v154 A03 移除hysteresis:原版購買0x42b75b/補貨0x42d212即時以<=5/<=cap/2/>cap/2重算狀態*/}
function shelfSpriteIdx(s,cell){cell=cell&&typeof cell==="object"?cell:{};s=s&&typeof s==="object"?s:{};const _validSp=a=>Array.isArray(a)?a.filter(v=>Number.isInteger(v)&&v>=0&&v<587):[];const _own=(typeof SHELF_SPRITES!=="undefined"&&SHELF_SPRITES&&Object.hasOwn(SHELF_SPRITES,cell.cat))?_validSp(SHELF_SPRITES[cell.cat]):[],_dry=(typeof SHELF_SPRITES!=="undefined"&&SHELF_SPRITES)?_validSp(SHELF_SPRITES.dry):[],list=_own.length?_own:(_dry.length?_dry:[0]);if(list.length===1)return list[0];const dirRaw=dirNorm(cell.dir),dir=dirRaw;const same=(x,y)=>x>=0&&y>=0&&x<s.w&&y<s.h&&(s.grid||[])[y*s.w+x]===cell.cat&&(dirNorm((s.gridDir||[])[y*s.w+x])===dirRaw);if(list.length>=12){const _prods=(typeof PRODUCTS!=="undefined"&&Array.isArray(PRODUCTS))?PRODUCTS:[],catStock=_prods.filter(p=>p&&p.cat===cell.cat).reduce((t,p)=>t+Math.max(0,num((s.shelfStock||{})[p.id])),0);const catCap=_prods.filter(p=>p&&p.cat===cell.cat).reduce((t,p)=>t+Math.max(0,num(typeof shelfCap==="function"?shelfCap(s,p.id):0)),0);const sp=_stateSpHyst(s,"c:"+cell.cat,catStock,catCap);groups=list.length/12,f35=groups-1;const _ri=(Number.isInteger(cell.x)&&Number.isInteger(cell.y))?shelfRunInfo(cell,dir,f35+1,same):{pos:0,chunkLen:1};const seg=Math.max(0,f35-(_ri.chunkLen-1));const _anchor=list[Math.min(list.length-1,sp+3*dir+12*seg)];return Number.isInteger(_anchor)?_anchor+_ri.pos:list[0];}
return list[0];}
const _kindPidsCache182=new Map();
function _kindPids182(kind){
 let p=_kindPidsCache182.get(kind);
 if(!p){p=(Array.isArray(SHELVES27[kind][3])?SHELVES27[kind][3]:[]).map(id=>"p"+id);_kindPidsCache182.set(kind,p);}
 return p;
}
const _npcMetaCache182=new Map();
function _npcMeta182(idx,meta){
 const c=_npcMetaCache182.get(idx);
 if(c&&c.src===meta)return c.norm;
 const norm=[strictCoord(meta[0])!=null&&+meta[0]>0?Math.min(256,+meta[0]):62,
  strictCoord(meta[1])!=null?Math.max(-64,Math.min(64,+meta[1])):10,
  meta[2].map(fr=>Array.isArray(fr)&&strictCoord(fr[0])!=null&&+fr[0]>0&&strictCoord(fr[1])!=null?[Math.min(256,+fr[0]),Math.max(-128,Math.min(128,+fr[1]))]:[36,10])];
 _npcMetaCache182.set(idx,{src:meta,norm:norm});
 return norm;
}
let _chromeBtnSigCache182=null;
function _chromeBtnSig182(){
 const now=Date.now(),gen=typeof _imgFailGen!=="undefined"?_imgFailGen:0;
 if(_chromeBtnSigCache182&&_chromeBtnSigCache182.gen===gen&&now-_chromeBtnSigCache182.t<5000)return _chromeBtnSigCache182.sig;
 const sig=[42,104,111,113,14,107,117,119,120,136,138,140,142,144,146,155,157,159,161,163,165,174,184,185].map(i=>_btnSrc(i)?1:0).join("");
 _chromeBtnSigCache182={sig:sig,gen:gen,t:now};
 return sig;
}
const BRUSH_KINDS=[2,3,6,7,8,9,11,12,13,14,17,18,20,21,22,23,25,26];const KIND_F=Object.fromEntries(CSCS_KIND_F.map((f,i)=>[i,f]));const KIND_SPRITES={1:[3,6,9],2:[12,13,14,15],3:[16,17,18,19],6:[44,47,50],7:[53,54,55,56,57,58,59,60,61,62,63,64],8:[65,66,67],9:[68,69,70],11:[143,146,77,149,152,86,155,158,95,161,164,104,167,169,111,171,173,117,175,177,123,179,181,129,183,184,133,185,186,136,187,188,139,189,190,142],12:[191,194,77,197,200,86,203,206,95,209,212,104,215,217,111,219,221,117,223,225,123,227,229,129,231,232,133,233,234,136,235,236,139,237,238,142],13:[239,242,77,245,248,86,251,254,95,257,260,104,263,265,111,267,269,117,271,273,123,275,277,129,279,280,133,281,282,136,283,284,139,285,286,142],14:[287,290,77,293,296,86,299,302,95,305,308,104,311,313,111,315,317,117,319,321,123,323,325,129,327,328,133,329,330,136,331,332,139,333,334,142],17:[335,335,335,337,337,337,371,373,343,375,377,349,351,351,351,352,352,352,379,380,355,381,382,358],18:[335,335,335,337,337,337,383,385,343,387,389,349,351,351,351,352,352,352,391,392,355,393,394,358],20:[407,408,409,410,411,412,413,414,415,416,417,418],21:[419,422,77,425,428,86,431,434,95,437,440,104,443,445,111,447,449,117,451,453,123,455,457,129,459,460,133,461,462,136,463,464,139,465,466,142],22:[467,470,77,473,476,86,479,482,95,485,488,104,491,493,111,495,497,117,499,501,123,503,505,129,507,508,133,509,510,136,511,512,139,513,514,142],23:[515,518,77,521,524,86,527,530,95,533,536,104,539,541,111,543,545,117,547,549,123,551,553,129,555,556,133,557,558,136,559,560,139,561,562,142],25:[571,572,133,573,574,136,575,576,139,577,578,142],26:[579,580,133,581,582,136,583,584,139,585,586,142]};function kindStateSp(s,kind,cell){if(cell&&cell._layoutFull)return 0;/*v165C 配置模式家具一律滿狀態繪製:原版0x464cf8以-f(cell+6)+f(state=2)轉換(0x464d91-0x464e4d),state2經0<->2交換=sp0滿*/if(s&&cell&&Number.isInteger(cell.x)&&Number.isInteger(cell.y)&&s._furnState&&typeof s._furnState==="object"&&[0,1,2].includes(s._furnState[cell.x+","+cell.y]))return 2-s._furnState[cell.x+","+cell.y];/*v159 G11 逐家具狀態原版0空1半2滿,繪製反向映射*/if(!s||typeof validShelfKind!=="function"||!validShelfKind(kind)||typeof SHELVES27==="undefined"||!Array.isArray(SHELVES27[kind]))return 0;const pids=_kindPids182(kind);/*v182快取*/const stock=pids.reduce((a,pid)=>a+Math.max(0,num((s.shelfStock||{})[pid])),0);const cap=pids.reduce((a,pid)=>a+Math.max(0,num(typeof shelfCap==="function"?shelfCap(s,pid):0)),0);return _stateSpHyst(s,"k:"+kind,stock,cap);}
function kindTable(kind){if(Object.hasOwn(KIND_SPRITES,kind)&&Array.isArray(KIND_SPRITES[kind]))return KIND_SPRITES[kind];const m={0:null,4:"mag",5:"daily",10:"dry",15:"frozen",16:"drink",19:"fresh",24:"gift"};if(kind===0)return[0];const cat=Object.hasOwn(m,kind)?m[kind]:null;const t=(cat&&typeof SHELF_SPRITES!=="undefined"&&SHELF_SPRITES&&Array.isArray(SHELF_SPRITES[cat]))?SHELF_SPRITES[cat]:null;return t&&t.every(v=>Number.isInteger(v)&&v>=0&&v<587)?t:null;}
function kindSprite(kind,dir,s,cell){const list=kindTable(kind);if(!list)return null;const f=KIND_F[kind]||[0,1,1],dirN=dirNorm(dir);let _a=0,_pos=0;const _maxRun=(kind===0||kind===1)?3:f[0]+1;if(_maxRun>1&&cell&&Number.isInteger(cell.x)&&Number.isInteger(cell.y)&&s&&Array.isArray(s.gridKind)){const _same=(x,y)=>x>=0&&y>=0&&x<s.w&&y<s.h&&s.gridKind[y*s.w+x]===kind&&dirNorm((s.gridDir||[])[y*s.w+x])===dirN;const _ri=shelfRunInfo(cell,dirN,_maxRun,_same);_pos=_ri.pos;_a=_ri.chunkLen-1;}
const _seg=(kind===0||kind===1)?0:Math.max(0,f[0]-_a);const idx=(f[2]?kindStateSp(s,kind,cell):0)+(f[1]?(f[2]?3:1)*dirN:0)+12*_seg;const _kv=list[Math.min(list.length-1,Math.max(0,idx))];const _sp=Number.isInteger(_kv)?_kv+_pos:null;return Number.isInteger(_sp)&&_sp>=0&&_sp<587?_sp:null;}
function shelfCellSprite(s,cell){if(!cell||typeof cell!=="object")return null;if(Number.isInteger(cell.sprite)&&((cell.sprite>=0&&cell.sprite<=586)||cell.sprite===3000)){if(cell.sprite===3000)return 3000;const kind=cell.kind;if(kind===6&&cell.sprite>=44&&cell.sprite<=52&&s)return 44+3*kindStateSp(s,6,cell)+((cell.sprite-44)%3);if(s&&typeof validShelfKind==="function"&&validShelfKind(kind)&&KIND_F[kind]&&KIND_F[kind][2]===1){const f=KIND_F[kind],dirN=dirNorm(cell.dir),maxRun=kind===1?3:f[0]+1;let pos=0,chunkLen=1;if(maxRun>1&&Number.isInteger(cell.x)&&Number.isInteger(cell.y)&&Array.isArray(s.gridKind)){const same=(x,y)=>x>=0&&y>=0&&x<s.w&&y<s.h&&s.gridKind[y*s.w+x]===kind&&dirNorm((s.gridDir||[])[y*s.w+x])===dirN;const ri=shelfRunInfo(cell,dirN,maxRun,same);pos=ri.pos;chunkLen=ri.chunkLen;}
const segInf=kind===1?0:Math.max(0,f[0]-(chunkLen-1)),spNow=kindStateSp(s,kind,cell),_dirTerm=f[1]?3*dirN:0;const tables=[kindTable(kind)];if(kind===22||kind===23)tables.push(kindTable(21));const _cands=[];tables.forEach((t,ti)=>{if(!t)return;for(let seg=0;seg<=f[0];seg++)for(let posC=0;posC<=2;posC++)for(let sp=0;sp<3;sp++){if(t[sp+_dirTerm+12*seg]+posC===cell.sprite)_cands.push({ti,seg,posC,score:Math.abs(seg-segInf)+Math.abs(posC-pos)+(ti?10:0)});}});_cands.sort((a,b)=>a.score-b.score);if(_cands.length){const _c=_cands[0],now=tables[_c.ti][spNow+_dirTerm+12*_c.seg]+_c.posC;if(Number.isInteger(now)&&now>=0&&now<587)return now;}
const _re=kindSprite(kind,cell.dir,s,cell);if(_re!=null)return _re;}
return cell.sprite;}
const k=(typeof validShelfKind==="function"&&validShelfKind(cell.kind))?kindSprite(cell.kind,cell.dir,s,cell):null;return k!=null?k:shelfSpriteIdx(s,cell);}
function existingShelfName(s,x,y){if(!s||typeof s!=="object"||!Number.isInteger(x)||!Number.isInteger(y)||!Number.isInteger(s.w)||s.w<=0||x<0||y<0||x>=s.w||(Number.isInteger(s.h)&&y>=s.h))return"貨架";const k=(Array.isArray(s.gridKind)?s.gridKind:[])[y*s.w+x];if(typeof validShelfKind==="function"&&validShelfKind(k)&&Array.isArray(SHELVES27[k])&&typeof SHELVES27[k][0]==="string")return SHELVES27[k][0];const c=(Array.isArray(s.grid)?s.grid:[])[y*s.w+x];return(typeof CATS!=="undefined"&&CATS&&Object.hasOwn(CATS,c)&&CATS[c]&&typeof CATS[c].name==="string"&&CATS[c].name)||"貨架";}
function _missingTTL(ms){ms=Number.isFinite(+ms)&&+ms>0?Math.min(3600000,+ms):60000;const m=new Map();return{has(k){const t=m.get(k);if(t==null)return false;const _now=Date.now();if(_now-t>=ms||t-_now>ms){m.delete(k);return false;}return true;},add(k){const _now=Date.now(),_t=m.get(k);if(_t!=null&&_now-_t<ms&&_t-_now<=ms)return;if(_t!=null)m.delete(k);if(m.size>=4096)m.delete(m.keys().next().value);m.set(k,_now);},delete(k){m.delete(k);},clear(){m.clear();}};}
const _cscsMissing=_missingTTL(60000);globalThis._cscsMissing=_cscsMissing;function shelfMeta(idx){const m=(typeof CSCS_META!=="undefined"&&CSCS_META&&Number.isInteger(idx)&&CSCS_META[idx])||[54,72,10,7];return Array.isArray(m)&&m.length>=4&&m.every(v=>strictCoord(v)!=null)&&+m[0]>0&&+m[1]>0?[Math.min(512,+m[0]),Math.min(512,+m[1]),Math.max(-256,Math.min(256,+m[2])),Math.max(-256,Math.min(256,+m[3]))]:[54,72,10,7];}
function shelfSVG(s,cell,opacity){/*v172 P2修復:圖片onerror時父節點可能已被重繪移除,outerHTML前守衛parentNode(長測pageErr296次tools_v172_a P2-1);呈現層修復不涉規則*/if(!cell||typeof cell!=="object"||cellCoord(cell.x)==null||cellCoord(cell.y)==null||strictInt(cell.sprite)===3000)return"";const idx=shelfCellSprite(s,cell),meta=shelfMeta(idx);const _spSrc=(Number.isInteger(idx)&&idx>=0&&idx<587)?origSrc("cscs",idx):null,sprite=_spSrc?esc(_spSrc):null,op=opacity!=null&&opacity!==""&&typeof opacity!=="boolean"&&Number.isFinite(+opacity)?` opacity="${clamp(+opacity,0,1)}"`:"";const _dest=shelfDest(cell.x,cell.y,meta);if(!_dest)return"";const _dx=_dest.x,_dy=_dest.y;if(sprite&&!(Number.isInteger(idx)&&_cscsMissing.has("o"+idx))){const _dir1=dirNorm(cell.dir),_flip1=(_dir1===0||_dir1===1)?-.62:.62,_cat1=(typeof SHELF_SPRITES!=="undefined"&&SHELF_SPRITES&&Object.hasOwn(SHELF_SPRITES,cell.cat))?cell.cat:"dry";return`<g${op}><image href="${sprite}" x="${_dx}" y="${_dy}" width="${meta[0]}" height="${meta[1]}" data-cscs="${idx}" data-cell="${cell.x},${cell.y}" data-fb="${_cat1},${_flip1},${opacity!=null&&opacity!==""&&typeof opacity!=="boolean"&&Number.isFinite(+opacity)?clamp(+opacity,0,1):""},o" onerror="_shelfImgError178(this)"/></g>`;}
if(Number.isInteger(idx)&&idx>=0&&idx<587&&!_cscsMissing.has("f"+idx)){const _dir0=dirNorm(cell.dir),_flip0=(_dir0===0||_dir0===1)?-.62:.62,_cat0=(typeof SHELF_SPRITES!=="undefined"&&SHELF_SPRITES&&Object.hasOwn(SHELF_SPRITES,cell.cat))?cell.cat:"dry";return`<g${op}><image href="image/cscs/${idx}.webp" x="${_dx}" y="${_dy}" width="${meta[0]}" height="${meta[1]}" data-cscs="${idx}" data-cell="${cell.x},${cell.y}" data-fb="${_cat0},${_flip0},${opacity!=null&&opacity!==""&&typeof opacity!=="boolean"&&Number.isFinite(+opacity)?clamp(+opacity,0,1):""},f" onerror="_shelfImgError178(this)"/></g>`;}
const p=iso(s,cell.x,cell.y),dirN=dirNorm(cell.dir),flip=(dirN===0||dirN===1)?-.62:.62,cat=(typeof SHELF_SPRITES!=="undefined"&&SHELF_SPRITES&&Object.hasOwn(SHELF_SPRITES,cell.cat))?cell.cat:"dry";return`<g${op}><ellipse cx="${p.x}" cy="${p.y+30}" rx="30" ry="8" fill="rgba(0,0,0,.18)"/><use data-adapt="HTML適配:貨架合成代替符號,非原版素材(cscs原圖優先)" href="#shelf-${cat}" transform="translate(${p.x},${p.y+32}) scale(${flip},.62)"/></g>`;}
function drawableOrder(a,b,layout){a=a&&typeof a==="object"?a:{x:0,y:0};b=b&&typeof b==="object"?b:{x:0,y:0};const _fx=v=>strictCoord(v)??0;a={...a,x:_fx(a.x),y:_fx(a.y)};b={...b,x:_fx(b.x),y:_fx(b.y)};const rank={shelf:0,checkout:1,staff:2,customer:3},_rank=k=>Object.hasOwn(rank,k)?rank[k]:0;if(layout){const sa=(a.kind==="shelf"||a.kind==="checkout")?0:1,sb=(b.kind==="shelf"||b.kind==="checkout")?0:1;return(sa-sb)||(sa===0?(a.y-b.y)||(a.x-b.x):(a.x+a.y)-(b.x+b.y))||(_rank(a.kind)-_rank(b.kind));}/*v165C 配置繪序原版y外層x內層逐格家具(0x464cf8),收銀台fallback同為格家具不得排到所有貨架後*/
const _key=o=>{const shelf=o.kind==="shelf"||o.kind==="checkout";const qx=Math.round(4*o.x+2),qy=Math.round(4*o.y+2);return[Math.floor(qx/4),qy,((qx%4)+4)%4,shelf?0:1];};/*v164 人物切一半根因修:原版交錯迴圈0x45171e W=floor(qx/4)外層/qy中層/esi=qx%4內層,qx=4x+2 qy=4y+2(格中心q=4格+2,0x45192b佔位索引960qx+24qy);舊鍵[floor(x),floor(4y),frac(x)*4]等效qx'=4x,frac(x)>=.5人物錯歸左鄰欄被該欄南邊家具蓋(結帳員7.5,1被櫃台7,2片切下半身);只量化排序鍵不量化繪製位置(HTML適配:原版人物只在quarter節點)*/ const ka=_key(a),kb=_key(b);return(ka[0]-kb[0])||(ka[1]-kb[1])||(ka[2]-kb[2])||(ka[3]-kb[3])||(((Number.isInteger(b.slot)?b.slot:-1)-(Number.isInteger(a.slot)?a.slot:-1)));}/*v165C 同q節點多人原版依槽位3,2,1,0逆序繪製(0x451d03-0x45209e),泡泡隨人即時繪故後繪者蓋前者泡泡*/
function rectHitAlpha(mx,my,x,y,w,h){if(![mx,my,x,y,w,h].every(v=>typeof v==="number"&&Number.isFinite(v))||w<=0||h<=0||w>2048||h>2048)return false;if(mx<x||mx>=x+w||my<y||my>=y+h)return false;const prog=h>0?(my-y)/h:1,half=w/2*(0.55+0.45*Math.min(1,Math.max(0,prog)));return Math.abs(mx-(x+w/2))<=half;}
function shelfHit(s,mx,my){if(!s||typeof s!=="object")return null;const _rawCells=(typeof shelfCells==="function"?shelfCells(s):[]),cells=(Array.isArray(_rawCells)?_rawCells:[]).filter(c=>c&&typeof c==="object"&&cellCoord(c.x)!=null&&cellCoord(c.y)!=null).slice(0,1000),_cpRaw=(typeof counterPos==="function")?counterPos(s):null,cp=(_cpRaw&&cellCoord(_cpRaw.x)!=null&&cellCoord(_cpRaw.y)!=null)?{x:+_cpRaw.x,y:+_cpRaw.y}:null;if(cp&&!(Array.isArray(s.grid)&&s.grid[cp.y*s.w+cp.x]))cells.push({cat:"service",x:cp.x,y:cp.y,dir:2});cells.sort((a,b)=>drawableOrder({x:b.x,y:b.y,kind:"shelf"},{x:a.x,y:a.y,kind:"shelf"},typeof layoutMode!=="undefined"&&layoutMode));for(const cell of cells){if(strictInt(cell.sprite)===3000)continue;const idx=shelfCellSprite(s,cell),meta=shelfMeta(idx);let x,y,w,h;if((origSrc("cscs",idx)&&!_cscsMissing.has("o"+idx))||(!origSrc("cscs",idx)&&Number.isInteger(idx)&&idx>=0&&idx<587&&!_cscsMissing.has("f"+idx))){const _hd=shelfDest(cell.x,cell.y,meta);if(!_hd)continue;x=_hd.x;y=_hd.y;w=_hd.w;h=_hd.h;}
else{const p=iso(s,cell.x,cell.y);x=p.x-32;y=p.y-30;w=64;h=62;}
if(rectHitAlpha(mx,my,x,y,w,h))return cell;}
return null;}
function dirArrowSVG(s,x,y,dir){const p=iso(s,x,y),v=[[20,-10],[-20,-10],[-20,10],[20,10]][dirNorm(dir)],cx=p.x,cy=p.y+16;return`<g data-adapt="HTML適配:配置方向箭頭,非原版素材" stroke="#fff" stroke-width="2.5" fill="#e33"><line x1="${cx}" y1="${cy}" x2="${cx+v[0]}" y2="${cy+v[1]}"/><circle cx="${cx+v[0]}" cy="${cy+v[1]}" r="4"/></g>`;}
const NPC_DIR_GROUP=[0,3,2,1];const _npcAnim=new WeakMap();const _npcMissing=_missingTTL(60000);globalThis._npcMissing=_npcMissing;function npcDirFromDelta(dx,dy,fallback){if(typeof dx!=="number"||typeof dy!=="number"||!Number.isFinite(dx)||!Number.isFinite(dy))return dirNorm(fallback);return Math.abs(dx)<.01&&Math.abs(dy)<.01?dirNorm(fallback):Math.abs(dx)>Math.abs(dy)?(dx>0?1:3):(dy>0?2:0);}
function npcFrameSVG(npcIdx,dir,now,x,y,opt){opt=opt&&typeof opt==="object"?opt:{};now=strictCoord(now)??0;if(cellCoord(x)==null||cellCoord(y)==null)return{svg:"",dx:0,dy:0,cx:0,w:0,h:0};x=+x;y=+y;const _npcInt=strictInt(npcIdx),idx=_npcInt!=null?((_npcInt%87)+87)%87:(Number.isFinite(npcIdx)?((Math.trunc(npcIdx)%87)+87)%87:0);let meta=(typeof NPC_META!=="undefined"&&NPC_META&&NPC_META[idx])||[62,10,[[36,10]]];if(!Array.isArray(meta)||!Array.isArray(meta[2])||!meta[2].length)meta=[62,10,[[36,10]]];meta=_npcMeta182(idx,meta);/*v182:正規化meta快取,不每人每draw重建幀表*/const dirN=dirNorm(dir),group=NPC_DIR_GROUP[dirN];let frame;if(opt.action){frame=12+group;}else if(opt.moving&&opt.entity&&(typeof opt.entity==="object"||typeof opt.entity==="function")){let st=_npcAnim.get(opt.entity);if(!st){const ph=Number.isFinite(+opt.phase)?+opt.phase:0;st={x,y,dist:((ph%1)+1)%1};_npcAnim.set(opt.entity,st);}
const step=Math.hypot(x-st.x,y-st.y);st.dist+=step>0.51?0:step;/*v159 D23 步態距離備援:位移>0.51格視為瞬移/重建不累計(舊1.5,配置吸附0.5~1.5格使幀序跳變)*/st.x=x;st.y=y;/*v146 顧客18 步態依路徑節點phase0-3 0x411ea0,無phase才用距離備援*/frame=group*3+[0,1,0,2][Number.isInteger(opt.entity._nodePhase)?((opt.entity._nodePhase%4)+4)%4:Math.floor(st.dist/.25)%4];}else frame=group*3;frame=Math.min(frame,meta[2].length-1);const standFrame=Math.min(group*3,meta[2].length-1),_missKey=idx+"_"+frame,_standKey=idx+"_"+standFrame;const _frameMiss=_npcMissing.has(_missKey),_standMiss=_npcMissing.has(_standKey);const _useFrame=_frameMiss&&!_standMiss?standFrame:frame;const fw=meta[2][_useFrame]||meta[2][frame];const _nd=npcDest(x,y,fw[1],meta[0],meta[1]);if(!_nd)return{svg:"",dx:0,dy:0,cx:0,w:0,h:0};const dx=_nd.x,dy=_nd.y;const cx=_nd.cx;if(_frameMiss&&_standMiss)return{svg:personSVG(cx,dy+meta[0],0.9,{phase:idx,moving:!!opt.moving,back:dirN===0||dirN===3},now),dx,dy,cx,w:fw[0],h:meta[0]};
return{svg:`<image href="image/npc/f${idx}_${_useFrame}.webp" x="${dx}" y="${dy}" width="${fw[0]}" height="${meta[0]}" data-npc="${idx}" data-npc-frame="${_useFrame}" data-npc-stand="${standFrame}"${(_useFrame===standFrame||_standMiss)?' data-npc-noretry="1"':""} data-fb="${cx},${dy+meta[0]},${idx},${opt.moving?1:0},${(dirN===0||dirN===3)?1:0},${now}" onerror="_npcImgError178(this)"/>`,dx,dy,cx,w:fw[0],h:meta[0]};}
const _DRAW_OFFS163=[[0.25,0],[0,-0.25],[-0.25,0],[0,0.25]];/*v163 同節點多人像素偏移表[(+8,+4),(+8,-4),(-8,-4),(-8,+4)](0x451d03-0x451dbb)換算格單位:像素=(32(ox-oy),16(ox+oy)),故四槽=(.25,0)/(0,-.25)/(-.25,0)/(0,.25);單人(count=1,0x451b40)不偏移,多人人人偏移,第5人起clamp疊第4槽(HTML適配,原版第5人行為待證據)*/
function _personOffsets163(s,_staffListOpt182){const entries=[];const _sid=s&&s.id!=null?s.id:null;for(const c of((typeof customers!=="undefined"&&Array.isArray(customers))?customers:[])){if(entries.length>=500)break;if(!c||typeof c!=="object"||c.done)continue;if(_sid!=null&&c.storeId!=null&&c.storeId!==_sid)continue;const _x=cellCoord(c.x),_y=cellCoord(c.y);if(_x==null||_y==null)continue;entries.push({ent:c,x:_x,y:_y,cust:true,grp:(()=>{try{return NPC_DIR_GROUP[customerDirInfo(s,c,0,0).dir];}catch(e){return null;}})()});/*v170E 原版同節點4 entry即方向組(frame=3*entry+[0,1,0,2][phase] 0x451a46/0x451e05,人物+4=entry 0x4747b0),偏移槽優先取方向組*/}if(!(typeof layoutMode!=="undefined"&&layoutMode)){try{(_staffListOpt182||_staffDrawList(s).slice(0,500)).forEach(v=>{const xy=_staffXY(v);if(xy)entries.push({ent:v,x:xy.x,y:xy.y,cust:false,grp:(()=>{const d=strictInt(v.dir)??strictInt(v._face);return d!=null?NPC_DIR_GROUP[dirNorm(d)]:(v.task==="checkout"||v.task==="idle"||v.task==="rest"||!v.task)?NPC_DIR_GROUP[3]:null;})()});});/*v170E 店員同理:槽優先方向組,結帳/待命面西dir3->組1*/}catch(e){}}/*v163 顧客/店員共用同一偏移分配(原版佔位表不分顧客店員);繪製與點擊命中共用本函式結果口徑*/
const groups=new Map();entries.forEach(e=>{e.qk=Math.round(e.x*4+2)+","+Math.round(e.y*4+2);/*v165C 同節點分組以q=4格+2佔位節點為準(0x45192b),舊round(4x)邊界偏半個quarter格*/if(!groups.has(e.qk))groups.set(e.qk,[]);groups.get(e.qk).push(e);});const out=new Map();groups.forEach(g=>{if(g.length===1){const e=g[0];e.ent._drawSlot=-1;e.ent._drawSlotKey=e.qk;if(e.cust)e.ent._subSlot=-1;out.set(e.ent,{ox:0,oy:0,slot:-1,qk:e.qk});return;}const used=new Set();const assign=(e,slot)=>{used.add(slot);e.ent._drawSlot=slot;e.ent._drawSlotKey=e.qk;if(e.cust)e.ent._subSlot=slot;const o=_DRAW_OFFS163[slot];out.set(e.ent,{ox:o[0],oy:o[1],slot,qk:e.qk});};g.forEach(e=>{if(Number.isInteger(e.grp)&&e.grp>=0&&e.grp<4&&!used.has(e.grp))assign(e,e.grp);});/*v170E 方向組槽優先(原版entry=方向組);同組衝突者落入下行備援序*/g.forEach(e=>{if(out.has(e.ent))return;const prev=e.ent._drawSlot;if(e.ent._drawSlotKey===e.qk&&Number.isInteger(prev)&&prev>=0&&prev<4&&!used.has(prev))assign(e,prev);});g.forEach(e=>{if(out.has(e.ent))return;let slot=[0,2,1,3].find(i=>!used.has(i));if(slot==null)slot=3;/*v163 槽位分配序0,2,1,3使2人同格間距(16,8)對角分離(v170E證實entry=方向組(frame=3*entry+phase映射),槽優先方向組;同組衝突備援序屬HTML適配);第5人起clamp疊槽3,HTML適配明標*/assign(e,slot);});});return out;}
function customerDrawList(_offsMap){const out=[];const _s=(typeof store==="function")?store():null;const _sid=_s&&_s.id!=null?_s.id:null;const _map=_offsMap||_personOffsets163(_s);let qi=0;for(const c of((typeof customers!=="undefined"&&Array.isArray(customers))?customers:[])){if(out.length>=500)break;if(!c||typeof c!=="object"||c.done)continue;if(_sid!=null&&c.storeId!=null&&c.storeId!==_sid)continue;/*v159 D24 他店顧客不繪製*/const _x=cellCoord(c.x),_y=cellCoord(c.y);if(_x==null||_y==null)continue;const _o=_map.get(c)||{ox:0,oy:0};if(c.state==="queue")qi++;out.push({c,x:_x,y:_y,ox:_o.ox,oy:_o.oy,slot:Number.isInteger(_o.slot)?_o.slot:-1,kind:"customer"});}return out;}/*v159 A06/v163 drawable x/y不含繪製偏移,只移貼圖dest不移z-order(0x451d84),顧客店員一致*/
function customerDirInfo(s,c,ox,oy){c=c&&typeof c==="object"?c:{};ox=strictCoord(ox)??0;oy=strictCoord(oy)??0;let dir=[0,3,2,1][dirNorm(c.dir)],moving=false,action=null;/*v145 sim方向上0左1下2右3轉render上0右1下2左3，pick左右修正*/const cx=strictCoord(c.x)??0,cy=strictCoord(c.y)??0;/*v155 B22 朝向以sim座標判定,不含繪製偏移,避免偏移使dominant-axis翻轉邊走邊轉*/if(c.state==="queue"&&!(Array.isArray(c.path)&&c.path.length)){const _cp=(typeof checkoutPos==="function")?checkoutPos(s):null;dir=(_cp&&cellCoord(_cp.x)!=null&&cellCoord(_cp.y)!=null)?npcDirFromDelta(+_cp.x-cx,+_cp.y-cy,1):1;}/*v154 A15 排隊前進中依路徑節點朝向,站定才面結帳台(dir3 0x4796ca),修倒退走邊走邊轉*/else if(c.state==="queue"&&Array.isArray(c.path)&&c.path.length){const _wp=c.path.find(pt=>Array.isArray(pt)&&strictCoord(pt[0])!=null&&strictCoord(pt[1])!=null&&Math.hypot(+pt[0]-cx,+pt[1]-cy)>.01);if(_wp){dir=npcDirFromDelta(+_wp[0]-cx,+_wp[1]-cy,dir);moving=!c._blocked&&!(c.wait>0);/*v155 B22 受阻/等待時停步態,不原地踏步*/}}
else if(c.state==="pick")action="pick";/*v145 pickWait等待無action幀0x451a0d*/else if(Array.isArray(c.path)&&c.path.length){const _wp=c.path.find(pt=>Array.isArray(pt)&&strictCoord(pt[0])!=null&&strictCoord(pt[1])!=null&&Math.hypot(+pt[0]-cx,+pt[1]-cy)>.01);if(_wp){dir=npcDirFromDelta(+_wp[0]-cx,+_wp[1]-cy,dir);moving=!c._blocked&&!(c.wait>0);/*v155 B22 受阻/等待時停步態,不原地踏步*/}}
return{dir:dirNorm(dir),moving,action};}
function _customerBubbleIdx(c){const _th=strictInt(c&&c.thought);if(typeof G!=="undefined"&&G&&G.showMood===false)return 0;if(_th==null||_th<149||_th>153)return 0;/*v142P3 C9 thought148視為無泡泡,僅149-153(148存續0)*/ const _ticks=strictCoord(c.thoughtTicks);return _ticks!=null&&_ticks>0?_th:0;}/*v159 D25 泡泡顯示只看thoughtTicks:舊thoughtUntil Date.now fallback使暫停/倍速變更時泡泡依真實時間消失,與sim狀態不同步*/
function _customerBubbleBox(c,f,x,y){if(!c||!f||!Number.isFinite(f.cx)||!Number.isFinite(x)||!Number.isFinite(y))return null;const _idx=_customerBubbleIdx(c);if(!_idx||!_btnSrc(_idx))return null;return{x:f.cx-12,y:Math.round(STORE_Y+27+16*(x+y))/*v169E 泡泡dest取整:原版0x451cc8整數dest,連續座標小數y使40x40圖次像素模糊,與npcDest取整口徑一致*/,w:40,h:40};/*v163 顧客泡泡絕對式dest=(340+32x-32y,27+16x+16y)(0x451cb5-0x451ce8),x/y為偏移後座標隨同節點偏移;舊f.dy-40僅height+yoff=72(56/87種)等效且人物改139後不可再疊加;與店員泡泡同式*/}/*v142P3 C6 dirty-box clamp移除與繪圖同座標(0x451c0f);C7缺圖不畫*/
function customerRect(s,c,ox,oy){if(!c||typeof c!=="object"||cellCoord(c.x)==null||cellCoord(c.y)==null)return{x:0,y:0,w:0,h:0};ox=strictCoord(ox)??0;oy=strictCoord(oy)??0;const npcIdx=c.npcIdx!=null?c.npcIdx:Math.floor(seeded((c.seed||1)+11)*87);const _npcInt=strictInt(npcIdx),idx=_npcInt!=null?((_npcInt%87)+87)%87:(Number.isFinite(npcIdx)?((Math.trunc(npcIdx)%87)+87)%87:0);let meta=(typeof NPC_META!=="undefined"&&NPC_META&&NPC_META[idx])||[62,10,[[36,10]]];if(!Array.isArray(meta)||!Array.isArray(meta[2])||!meta[2].length)meta=[62,10,[[36,10]]];meta=[strictCoord(meta[0])!=null&&+meta[0]>0?Math.min(256,+meta[0]):62,strictCoord(meta[1])!=null?Math.max(-64,Math.min(64,+meta[1])):10,meta[2]];const info=customerDirInfo(s,c,ox,oy),group=NPC_DIR_GROUP[info.dir];const frames=info.action?[12+group,group*3]:[group*3,group*3+1,group*3+2];let minOff=Infinity,maxEnd=-Infinity;for(const fr of frames){const fw=meta[2][Math.min(fr,meta[2].length-1)]||meta[2][0];if(Array.isArray(fw)&&strictCoord(fw[0])!=null&&+fw[0]>0&&strictCoord(fw[1])!=null){minOff=Math.min(minOff,+fw[1]);maxEnd=Math.max(maxEnd,+fw[1]+Math.min(256,+fw[0]));}}
if(!Number.isFinite(minOff)){minOff=10;maxEnd=46;}
const x=+c.x+ox,y=+c.y+oy,_rd=npcDest(x,y,minOff,meta[0],meta[1]);if(!_rd)return{x:0,y:0,w:0,h:0};let _rx=_rd.x,_ry=_rd.y,_rw=maxEnd-minOff,_rh=meta[0];const _bub=_customerBubbleBox(c,{cx:_rd.cx,dy:_rd.y},x,y);/*v163 命中盒泡泡隨偏移後座標,與繪製同式*/if(_bub){const _rgt=Math.max(_rx+_rw,_bub.x+_bub.w),_bot=Math.max(_ry+_rh,_bub.y+_bub.h);_rx=Math.min(_rx,_bub.x);_ry=Math.min(_ry,_bub.y);_rw=_rgt-_rx;_rh=_bot-_ry;}
if(Array.isArray(c.basket)&&c.basket.length){const _bx=_rd.cx+((info.dir===2||info.dir===3)?-23:13),_rgt2=Math.max(_rx+_rw,_bx+10);_rx=Math.min(_rx,_bx);_rw=_rgt2-_rx;}
const _grp=NPC_DIR_GROUP[info.dir],_standF=Math.min(_grp*3,meta[2].length-1),_actF=info.action?Math.min(12+_grp,meta[2].length-1):_standF;if(typeof _npcMissing!=="undefined"&&_npcMissing.has(idx+"_"+_actF)&&_npcMissing.has(idx+"_"+_standF)){_ry-=12;_rh+=12;}
return{x:_rx,y:_ry,w:_rw,h:_rh,bubble:_bub};}
function customerSVG(s,c,ox,oy,now){if(!c||cellCoord(c.x)==null||cellCoord(c.y)==null)return"";ox=strictCoord(ox)??0;oy=strictCoord(oy)??0;const npcIdx=c.npcIdx!=null?c.npcIdx:Math.floor(seeded((c.seed||1)+11)*87);const info=customerDirInfo(s,c,ox,oy),dir=info.dir,moving=info.moving,action=info.action;/*v154 A02 render不寫回sim dir:render dir(上0右1下2左3)寫回sim(上0左1下2右3)造成左右逐幀翻轉,原版方向欄+0x34只由移動節點寫入0x479746*/const f=npcFrameSVG(npcIdx,dir,now,+c.x+ox,+c.y+oy,{entity:c,moving,action,phase:c.seed||0});if(!f.svg)return"";let out=f.svg;if(Array.isArray(c.basket)&&c.basket.length)out+=``;const statusIdx=_customerBubbleIdx(c);const _bubSrc=statusIdx?_btnSrc(statusIdx):null;const _bubBox=statusIdx?_customerBubbleBox(c,f,+c.x+ox,+c.y+oy):null;if(statusIdx&&_bubSrc&&_bubBox)out+=`<image href="${esc(_bubSrc)}" x="${_bubBox.x}" y="${_bubBox.y}" width="40" height="40" onerror="this.onerror=null;if(typeof _btnMissing!=='undefined'&&_btnMissing)_btnMissing.add('${statusIdx}_'+_srcKey(this.getAttribute('href')||''));this.remove()"/>`;/*v142P3 C7缺圖不畫,去emoji替代與title*//*v145 閃爍根因修復(HTML適配):泡泡image未自閉合,後續dyn貨架/人物全被解析為其子節點不渲染,且_reuseImages以舊節點replaceWith時整批子樹被丟棄,造成整層交替消失;補/> */return out;}
const _shiftCloneCache=new WeakMap();function _shiftNormStr(v){return typeof v==="string"?v.toLowerCase().replace(/[\s_-]+/g,""):"";}
function _shiftKind(v){if(!v||typeof v!=="object")return null;const hint=_shiftNormStr(v._shiftHint||v.shiftHint||v.handoverHint);const words=[v.shiftPhase,v.task,v.state,v.phase,v.status,v.mode,v.kind].map(_shiftNormStr).filter(Boolean);const has=(...ks)=>words.some(w=>ks.includes(w))||ks.includes(hint);const waitWord=words.some(w=>w.includes("wait"))||v.waiting===true||v.isWaiting===true;if(has("shiftinwait","handoverinwait","incomingwait","waitin","arrivewait","上班等待","進店等待")||(hint==="in"&&waitWord))return"inWait";if(has("shiftoutwait","handoveroutwait","outgoingwait","waitout","leavewait","下班等待","離店等待")||(hint==="out"&&waitWord))return"outWait";if(has("shiftin","handoverin","incoming","arrive","arriving","enter","entering","todoor","return","returnidle","上班","進店","到店","回待命")||hint==="in")return waitWord?"inWait":"inMove";if(has("shiftout","handoverout","outgoing","leave","leaving","leavedoor","leaveout","exit","exiting","toexit","gohome","下班","離店")||hint==="out")return waitWord?"outWait":"outMove";if(v.incoming===true||v.arriving===true)return waitWord?"inWait":"inMove";if(v.outgoing===true||v.leaving===true)return waitWord?"outWait":"outMove";if(has("handover","shiftchange","shift","交班","換班")||v.handover===true){const tx=strictCoord(v.tx),ty=strictCoord(v.ty);if(tx===6&&ty===0)return"outMove";if(waitWord)return"inWait";return"inMove";}
if(waitWord&&(words.some(w=>w.includes("door"))||hint==="door"))return"inWait";return null;}
function _staffPerson(v){if(!v||typeof v!=="object")return null;for(const k of["staff","p","person","employee","member"]){const o=v[k];if(o&&typeof o==="object"&&!Array.isArray(o))return o;}
return null;}
function _staffSlotRole(v,person){const slot=strictInt(v.slot)??strictInt(v.shiftSlot)??strictInt(v.staffSlot)??(person?strictInt(person.slot)??strictInt(person.shiftSlot):null);return["店長","早班","午班","晚班"][slot]||"";}
function _staffNameRole(v){const person=_staffPerson(v);const name=(typeof v.name==="string"||typeof v.name==="number")?v.name:(person&&(typeof person.name==="string"||typeof person.name==="number")?person.name:"");const role=(typeof v.role==="string"||typeof v.role==="number")?v.role:(person&&(typeof person.role==="string"||typeof person.role==="number")?person.role:_staffSlotRole(v,person));return{name,role,person};}
function _staffXY(v){if(!v||typeof v!=="object")return null;let x=cellCoord(v.x),y=cellCoord(v.y);if(x==null)x=cellCoord(v.tx);if(y==null)y=cellCoord(v.ty);if(x==null||y==null){const k=_shiftKind(v);if(k){x=12;y=3;}}
return x==null||y==null?null:{x:+x,y:+y};}
function _staffHidden(v){if(!v||typeof v!=="object")return true;if(v.hidden===true||v.visible===false||v.done===true||v.left===true||v.gone===true||v.removed===true)return true;const w=[v.task,v.state,v.phase,v.status].map(_shiftNormStr);return w.some(x=>["done","left","gone","removed","finished"].includes(x));}
function _shiftEntryClone(entry,hint){if(!entry||typeof entry!=="object"||Array.isArray(entry))return null;let c=_shiftCloneCache.get(entry);if(!c){c={...entry};_shiftCloneCache.set(entry,c);}
if(hint&&!c._shiftHint)c._shiftHint=hint;if(!_staffPerson(c)&&(entry.name!=null||entry.npcIdx!=null||entry.hireSeq!=null))c.p=entry;return c;}
function _collectShiftContainer(out,box){if(!box)return;if(Array.isArray(box)){box.slice(0,500).forEach(e=>{const c=_shiftEntryClone(e,null);if(c)out.push(c);});return;}
if(typeof box!=="object")return;const map={in:"in",incoming:"in",arrive:"in",arriving:"in",enter:"in",newStaff:"in",next:"in",new:"in",out:"out",outgoing:"out",leave:"out",leaving:"out",exit:"out",oldStaff:"out",prev:"out",old:"out",previous:"out"};let any=false;for(const k of Object.keys(map)){if(!(k in box))continue;any=true;const val=box[k];(Array.isArray(val)?val:[val]).slice(0,500).forEach(e=>{const c=_shiftEntryClone(e,map[k]);if(c)out.push(c);});}
if(!any){const c=_shiftEntryClone(box,null);if(c&&(_shiftKind(c)||_staffPerson(c)))out.push(c);}}
function _staffDrawList(s){const raw=[];((typeof staffVis!=="undefined"&&Array.isArray(staffVis))?staffVis.slice(0,500):[]).forEach(v=>{if(v&&typeof v==="object"&&(v._storeId==null||!s||s.id==null||v._storeId===s.id))raw.push(v);});/*v159 D24 他店店員不繪製*/const boxes=[];for(const name of["handoverVis","shiftVis","staffShiftVis","shiftStaffVis"]){const v=(typeof globalThis!=="undefined"&&typeof globalThis[name]!=="undefined")?globalThis[name]:null;boxes.push(v);}
if(s&&typeof s==="object")for(const k of["handoverVis","shiftVis","staffShiftVis","handover","shiftChange","shift"])boxes.push(s[k]);if(typeof G!=="undefined"&&G&&typeof G==="object")for(const k of["handoverVis","shiftVis","staffShiftVis","handover","shiftChange"])boxes.push(G[k]);boxes.forEach(b=>_collectShiftContainer(raw,b));const pri=v=>v.task==="checkout"?0:_shiftKind(v)?3:(v.task==="restock"||v.task==="idle")?1:2;const kept=new Map(),order=[];raw.forEach((v,i)=>{if(_staffHidden(v)||!_staffXY(v))return;const person=_staffPerson(v),{name,role}=_staffNameRole(v);const keys=[];if(person)keys.push(person);const hs=strictInt(v.hireSeq)??(person?strictInt(person.hireSeq):null);if(hs!=null&&hs>0)keys.push("hs"+hs);const sp=strictInt(v.specialIdx)??(person?strictInt(person.specialIdx):null);if(sp!=null&&sp>=0)keys.push("sp"+sp);if(name!==""&&role!=="")keys.push("nr|"+name+"|"+role);if(!keys.length)keys.push(v);const hitKey=keys.find(k=>kept.has(k));if(hitKey===undefined){const rec={v,pri:pri(v),i};keys.forEach(k=>kept.set(k,rec));order.push(rec);}
else{const rec=kept.get(hitKey);if(pri(v)<rec.pri){rec.v=v;rec.pri=pri(v);keys.forEach(k=>kept.set(k,rec));}}});return order.sort((a,b)=>a.i-b.i).map(r=>r.v);}
function _staffPlatesHTML(plates){const objs=plates.map(p=>typeof p==="string"?{svg:p,x:0,y:0,w:0,pri:2}:p).filter(p=>p&&p.svg);const placed=[];[...objs].sort((a,b)=>a.pri-b.pri).forEach(p=>{let y=p.y,guard=0;while(guard++<4&&placed.some(q=>Math.abs(q.x-p.x)<(q.w+p.w)/2&&Math.abs(q.y-y)<20))y-=20;p._y=Math.max(STORE_Y+13,y);placed.push({...p,y:p._y});});return[...objs].sort((a,b)=>b.pri-a.pri).map(p=>p.svg.replace(/translate\(([-\d.]+),([-\d.]+)\)/,`translate($1,${p._y})`)).join("");}
function staffSVG(s,v,chain,now,plateOut,ox,oy){const _xy0=_staffXY(v);const _xy=_xy0?{x:_xy0.x+(strictCoord(ox)??0),y:_xy0.y+(strictCoord(oy)??0)}:null;/*v159 D27 店員exact重疊繪製偏移(泡泡/名牌隨偏移)*/if(!_xy||_staffHidden(v))return"";const _shift=_shiftKind(v),_wait=_shift==="inWait"||_shift==="outWait";const _wp=Array.isArray(v.path)?v.path.find(pt=>Array.isArray(pt)&&strictCoord(pt[0])!=null&&strictCoord(pt[1])!=null&&Math.hypot(+pt[0]-_xy.x,+pt[1]-_xy.y)>.05):null;const dxT=(strictCoord(v.tx)??_xy.x)-_xy.x,dyT=(strictCoord(v.ty)??_xy.y)-_xy.y;const moving=!_wait&&!(strictCoord(v._yieldB)!=null&&+v._yieldB>0)&&(_wp?true:Math.hypot(dxT,dyT)>.05);/*v159 D11 _yieldB改遊戲時間float,render判定同步*//*v155 A24 讓行等待中不播走路幀,站定幀*/const _faceIn=strictInt(v.dir)??strictInt(v._face);let dir;if(moving)dir=npcDirFromDelta(_wp?+_wp[0]-_xy.x:dxT,_wp?+_wp[1]-_xy.y:dyT,_faceIn??3);else if(_wait)dir=_faceIn!=null?dirNorm(_faceIn):(_shift==="outWait"?1:3);else if(v.task==="restock")dir=(v.cellX!=null&&v.cellY!=null)?npcDirFromDelta(v.cellX-_xy.x,v.cellY-_xy.y,_faceIn??3):dirNorm(_faceIn??3);else if(strictCoord(v._yieldB)!=null&&+v._yieldB>0)dir=_faceIn!=null?dirNorm(_faceIn):3;/*v159 D12 讓行等待保持行進朝向:舊idle/checkout一律dir=3面左,向右讓行時瞬間轉身(實測frame3左向)*/else if(v.task==="checkout"||v.task==="checkoutWait"||v.task==="rest"||v.task==="idle"||!v.task)dir=3;/*v162 G7 結帳(7.5,1)/待命/待機崗休息面西:原版dir1=JS dir3(0x477e62/0x477ce2),編碼映射同義*/else dir=_faceIn!=null?dirNorm(_faceIn):3;if(_shift==="outMove"&&[v.shiftPhase,v.task].some(w=>_shiftNormStr(w)==="leaveout")&&_xy.y<=0.5&&_xy.x>=5.5&&_xy.x<=6.5)dir=0;if(moving)v._face=dir;const _nr=_staffNameRole(v),_person=_nr.person;const _npcIdx=strictInt(v.npcIdx)??(_person?strictInt(_person.npcIdx):null)??0;const f=npcFrameSVG(_npcIdx,dir,now,_xy.x,_xy.y,{entity:v,moving,action:!moving&&v.task==="restock"?"crouch":null,phase:String(_nr.name||"").length});let out=f.svg;if(_shift)out=`<g data-shift="${_shift}" data-staff-x="${_xy.x}" data-staff-y="${_xy.y}" data-staff-dir="${dir}">${out}</g>`;if(v.task==="restock")out+=``;/*v146 顧客23/24 店員持續泡泡149/153,自閉合image勿退化閃爍修復*/const _stTh=strictInt(v.thought);if((_stTh===149||_stTh===153)/*v164 店員離崗thought=1->圖149(0x475fa5/0x4845c3,148+thought);推翻v159 C11誤用150*/&&_btnSrc(_stTh)&&!(typeof G!=="undefined"&&G&&G.showMood===false)&&(v.thoughtPersistent===true||(strictCoord(v.thoughtTicks)!=null&&+v.thoughtTicks>0)))/*v159 D03 店員泡泡依ticks/persistent顯示:舊ticks=0仍畫(實測)*/out+=`<image href="${esc(_btnSrc(_stTh))}" x="${f.cx-12}" y="${Math.round(STORE_Y+27+16*(_xy.x+_xy.y))}" width="40" height="40" data-staff-thought="${_stTh}" onerror="this.onerror=null;this.remove()"/>`;const plateTxt=((typeof _nr.role==="string"||typeof _nr.role==="number"?_nr.role:"")+" "+(typeof _nr.name==="string"||typeof _nr.name==="number"?_nr.name:"")).trim(),plateW=Math.min(697,[...plateTxt].reduce((a,ch)=>a+(ch.charCodeAt(0)>255?11:6.5),0)+16);const plateX=Math.round(clamp(f.cx,STORE_X+plateW/2+2,STORE_X+705-plateW/2-2)),plateY=Math.round(Math.max(STORE_Y+13,f.dy-8));if(false&&plateTxt){const _plate=`<g data-adapt="HTML適配:店員名牌,非原版素材" transform="translate(${plateX},${plateY})" data-staff-plate="${esc(plateTxt)}"${_shift?`data-shift-plate="${_shift}"`:""}><rect x="${-plateW/2}" y="-11" width="${plateW}" height="19" rx="9" fill="rgba(6,40,26,.88)"/>
 <text y="3" font-size="11" font-weight="bold" text-anchor="middle" fill="#fff" textLength="${Math.max(1,plateW-16)}" lengthAdjust="spacingAndGlyphs">${esc(plateTxt)}</text></g>`;if(Array.isArray(plateOut))plateOut.push({svg:_plate,x:plateX,y:plateY,w:plateW,pri:v.task==="checkout"?0:_shift?3:2});else out+=_plate;}
return out;}
const CITY_TW=114,CITY_TH=57,CITY_OX=343,CITY_OY=96;const CITY_CF_HW=1.92,CITY_CF_HH=.96,CITY_CF_OX=100,CITY_CF_OY=1.5;function cityTid(t){const n=t?strictInt(t.typeId):null;return n==null?-1:n;}
function cityLabelWidth(txt){return[...(typeof txt==="string"||typeof txt==="number"?String(txt):"")].reduce((a,ch)=>a+(ch===" "?4:ch.charCodeAt(0)>255?11.5:6.5),0);}
const CSCON_NIGHT_SIZE=(()=>{const o={},d=typeof CSCON_META_NIGHT_DIFF!=="undefined"?CSCON_META_NIGHT_DIFF:null;if(d)for(const k in d)if(Array.isArray(d[k]))o[k]=[d[k][0],d[k][1]];return o;})();function citySpriteSize(sp,tw){if(!sp||typeof sp!=="object"||!Number.isInteger(sp.idx)||sp.idx<0||sp.idx>=152)return{bw:0,bh:0};tw=strictCoord(tw)!=null&&+tw>0?Math.min(1024,+tw):114;const nightImg=!!sp.night!==!!sp.fallback,ns=nightImg&&CSCON_NIGHT_SIZE[sp.idx],_W=(ns&&ns[0])||CSCON_W[sp.idx]||128,_H=(ns&&ns[1])||CSCON_H[sp.idx]||100,W=strictCoord(_W)!=null&&+_W>0?Math.min(512,+_W):128,H=strictCoord(_H)!=null&&+_H>0?Math.min(512,+_H):100,bw=Math.max(1,Math.round(W*tw/128));return{bw,bh:Math.max(1,Math.round(bw*H/W))};}
function cityTilePos(t,i){const x=t?strictInt(t.x):null,y=t?strictInt(t.y):null;if(x!=null&&y!=null&&x>=0&&x<8&&y>=0&&y<6)return{x,y};const _i=Number.isInteger(i)?Math.max(0,Math.min(47,i)):0;return{x:_i%8,y:Math.floor(_i/8)};}
function cityExpectedSprite(t,row,col){const info=cityTypeInfo(t&&t.typeId);if(!info||!info.known)return null;const a=cityAnchor(t,col,row,49,49);if(!a.valid)return null;return(a.di>0&&a.dj>0)?3000:info.base+(a.dj===0?(info.h-1-a.di):(info.h-1+a.dj));}
function cityNight(){if(typeof G==="undefined"||!G||G.dayNight===false)return false;const h=clockNorm(G.hour,G.minute).hour;return h<5||h>=19;}
function cityHidden(t){return!!t&&!t.owner&&(strictInt(t.spriteId)===3000||strictInt(t.drawFlag)===0);}
function cityTypeInfo(tid){tid=strictInt(tid)??-1;if(tid<0)return null;const _cfRaw=(typeof CF_TYPE_INFO!=="undefined"&&CF_TYPE_INFO&&CF_TYPE_INFO[tid])||null,cf=(Array.isArray(_cfRaw)&&Number.isInteger(_cfRaw[0])&&_cfRaw[0]>=0&&_cfRaw[0]<152&&Number.isInteger(_cfRaw[1])&&_cfRaw[1]>=1&&_cfRaw[1]<=49&&Number.isInteger(_cfRaw[2])&&_cfRaw[2]>=1&&_cfRaw[2]<=49)?_cfRaw:null;const _baseRaw=cf?cf[0]:(typeof cityStreetImgV61==="function"?cityStreetImgV61(tid):null),base=Number.isInteger(_baseRaw)&&_baseRaw>=0&&_baseRaw<152?_baseRaw:null;if(base==null&&!cf)return null;const h=cf?cf[1]:1,w=cf?cf[2]:1;const _spanRaw=typeof cityStreetSpanV61==="function"?cityStreetSpanV61(tid):null,span=Number.isInteger(_spanRaw)&&_spanRaw>=1&&_spanRaw<=152?_spanRaw:null;return{base,h,w,frames:cf?h+w-1:(span||1),cells:h*w,known:!!cf};}
function cityAnchor(t,x,y,maxRow,maxCol){x=strictInt(x);y=strictInt(y);if(x==null||y==null)return{row:0,col:0,valid:false,di:0,dj:0};const hasR=!!t&&t.anchorRow!=null,hasC=!!t&&t.anchorCol!=null;const r=hasR?strictInt(t.anchorRow):y,c=hasC?strictInt(t.anchorCol):x;let valid=hasR===hasC&&r!=null&&c!=null&&r>=0&&c>=0&&(maxRow==null||r<=maxRow)&&(maxCol==null||c<=maxCol)&&r>=y&&c>=x;if(valid){const info=cityTypeInfo(t&&t.typeId);if(info&&info.known&&(r-y>=info.h||c-x>=info.w))valid=false;}
return{row:valid?r:y,col:valid?c:x,valid,di:(valid?r:y)-y,dj:(valid?c:x)-x};}
function cityRebuildableCls(t,cls){if(t&&t.owner)return false;const tid=cityTid(t);if(tid>=0)return(tid>=54&&tid<=74)||tid===91||tid===97||tid===98||tid===104||tid===105;return!!(t&&t.rebuildable)&&!(cls&&cls.noRebuild);}
function csconSprite(t){t=t||{};if(cityHidden(t))return{hidden:true};let idx;if(typeof t.owner==="string"&&t.owner.trim()==="player"){const _chains=(typeof CHAINS!=="undefined"&&Array.isArray(CHAINS))?CHAINS:[],o=(_chains[clamp(Math.trunc(num(typeof G!=="undefined"&&G?G.chain:0)),0,Math.max(0,_chains.length-1))]||{}).orig;idx=Number.isInteger(o)&&o>=0&&o<=4?o:-1;}
else if(t.owner){const _own=typeof t.owner==="string"?t.owner.trim():t.owner,rival=(typeof CHAINS!=="undefined"&&Array.isArray(CHAINS)?CHAINS:[]).find(c=>c&&c.name===_own);idx=rival&&Number.isInteger(rival.orig)&&rival.orig>=0&&rival.orig<=4?rival.orig:-1;}
else idx=strictInt(t.spriteId)??-1;const info=cityTypeInfo(t.typeId);let invalidSprite=false,frame=null;if(!t.owner&&info&&idx>=0){frame=idx-info.base;if(frame<0||frame>=info.frames)invalidSprite=true;const _r=strictInt(t.row),_c=strictInt(t.col);if(_r!=null&&_c!=null){const _exp=cityExpectedSprite(t,_r,_c);if(_exp==null||idx!==_exp)invalidSprite=true;}}
if(!(idx>=0&&idx<152)||invalidSprite)return{idx,img:null,invalidSprite,frame,frames:info?info.frames:null,info};const night=cityNight();const dayImg=origSrc("cscon",idx),nightImg=origSrc("csconNight",idx);const img=(night?(nightImg||dayImg):(dayImg||nightImg))||null;const fallback=!!img&&((night&&!nightImg)||(!night&&!dayImg));return{idx,img,night,fallback,dayNightOff:typeof G!=="undefined"&&!!G&&G.dayNight===false,invalidSprite,frame,frames:info?info.frames:null,info};}
function citySpriteTitle(t,sp,cls,x,y,maxRow,maxCol){t=t&&typeof t==="object"?t:{};sp=sp&&typeof sp==="object"?sp:{};cls=cls&&typeof cls==="object"?cls:{label:"建築"};const a=cityAnchor(t,x,y,maxRow,maxCol),info=sp.info||cityTypeInfo(t.typeId),_spIdx=strictInt(sp.idx),_fr=strictInt(sp.frame),_frs=strictInt(sp.frames);return`${esc(t.bld||cls.label)}（${esc(cls.label)}）${sp.dayNightOff?" 日圖(日夜關閉)":sp.night?" 夜圖":" 日圖"}${sp.fallback?"(代替圖)":""}`;}
function cityClass(t){t=t||{};const tid=cityTid(t);if(tid>=0&&tid<=4)return{key:"chain",label:"連鎖店",fill:"#0a9a58",glyph:"店"};if(tid===97||tid===98||tid===104||tid===105)return{key:"shop",label:"商店/餐飲",fill:"#e85da8",glyph:"商"};if(tid>=92&&tid<=105)return{key:"tail",label:"其他店型",fill:"#b8c4ce",glyph:"店"};if(tid>105)return{key:"unknown",label:"其他建築",fill:"#b8c4ce",glyph:"建"};if(tid>=11&&tid<=52)return{key:"road",label:"道路",fill:"#888888",flat:1,noRebuild:1,glyph:"路"};if(tid>=5&&tid<=10)return{key:"sand",label:"沙地",fill:"#e8d28a",flat:1,glyph:"沙"};if(tid===53)return{key:"site",label:"工地",fill:"#d8c090",flat:1,hitBody:1,noRebuild:1,glyph:"工"};if(tid===54)return{key:"grass",label:"草地",fill:"#9ed89a",flat:1,hitBody:1,glyph:"草"};if(tid===55||tid===82||tid===83||tid===84||tid===85)return{key:"park",label:"公園/遊憩",fill:"#4a9a4a"};if(tid>=79&&tid<=81)return{key:"school",label:"學校",fill:"#f2c94c"};if(tid===86||tid===87)return{key:"station",label:"車站",fill:"#5a3df0"};if(tid===91)return{key:"forest",label:"樹林",fill:"#2e7d32",flat:1,hitBody:1,glyph:"林"};if([56,57,58,59,76].includes(tid))return{key:"home",label:"住宅",fill:"#f2c48d",glyph:"宅"};if([61,62,63,64,65,69,70,71,72,78,88].includes(tid))return{key:"shop",label:"商店/餐飲",fill:"#e85da8",glyph:"商"};if([60,66,73,74,75,77].includes(tid))return{key:"work",label:"工廠/辦公/電台",fill:"#8a97a5",glyph:"辦"};if([67,68,89,90].includes(tid))return{key:"public",label:"公共/醫療/警軍",fill:"#7a5af8",glyph:"公"};if(t.type==="馬路")return{key:"roadside",label:"馬路地段",fill:"#888888",glyph:"路"};if(t.type==="公園")return{key:"park",label:"公園/遊憩",fill:"#4a9a4a"};if(t.type==="學校")return{key:"school",label:"學校",fill:"#f2c94c"};if(t.type==="車站")return{key:"station",label:"車站",fill:"#5a3df0"};if(t.type==="辦公")return{key:"work",label:"工廠/辦公/電台",fill:"#8a97a5"};if(t.type==="住宅")return{key:"home",label:"住宅",fill:"#f2c48d"};return{key:"building",label:"建築",fill:"#8a97a5"};}
function citySVG8x6Legacy(now){const night=cityNight();const hourTxt=String(clockNorm(G&&G.hour,G&&G.minute).hour).padStart(2,"0");let out=`<rect width="${VW}" height="${VH}" fill="${night?"#0a1226":"#141e30"}"><title>城市鳥瞰圖（${night?"夜間圖 19–05":"日間圖 05–19"}，目前 ${hourTxt} 時）綠框可改建／紅框不可改建。</title></rect>`+`
 <clipPath id="cityClip"><rect y="93" width="${VW}" height="${VH-93-22}"/></clipPath><g clip-path="url(#cityClip)">`;const tw=CITY_TW,th=CITY_TH,ox=CITY_OX,oy=CITY_OY;const bld={station:"bld-station",school:"bld-school",home:"bld-house",work:"bld-office",public:"bld-office",park:"bld-park",shop:"bld-shop",chain:"bld-shop"};const tileMap=new Map();(Array.isArray(cityTiles)?cityTiles:[]).slice(0,48).forEach((t,i)=>{const pos=cityTilePos(t||{},i);tileMap.set(pos.x+","+pos.y,{t:t||{},x:pos.x,y:pos.y});});const tiles=[...tileMap.values()].sort((a,b)=>((a.x+a.y)-(b.x+b.y))||(a.x-b.x));const byPos=new Map(tiles.map(o=>[o.x+","+o.y,o])),hiddenGroups=new Map();tiles.forEach(o=>{if(cityHidden(o.t)){const a=cityAnchor(o.t,o.x,o.y,5,7),k=a.col+","+a.row+","+cityTid(o.t);if(!hiddenGroups.has(k))hiddenGroups.set(k,[]);hiddenGroups.get(k).push(o);}});hiddenGroups.forEach((arr,k)=>{const anchorTile=byPos.get(k.split(",").slice(0,2).join(","));if(!anchorTile||cityHidden(anchorTile.t)||cityTid(anchorTile.t)!==cityTid(arr[0].t)){arr.sort((a,b)=>((b.x+b.y)-(a.x+a.y))||(b.x-a.x))[0].fallbackDraw=true;}});const spriteSize=sp=>citySpriteSize(sp,tw);tiles.forEach(o=>{const{t,x,y}=o,cx=ox+(x-y)*tw/2,cy=oy+(x+y)*th/2,cls=cityClass(t),info=cityTypeInfo(t.typeId);const drawT=o.fallbackDraw?{...t,spriteId:info?info.base:t.spriteId,drawFlag:1,_fallbackDraw:true}:t,sp=csconSprite(drawT);o.cx=cx;o.cy=cy;o.cls=cls;o.info=info;o.drawT=drawT;o.sp=sp;const hidden=cityHidden(t)&&!o.fallbackDraw,a=cityAnchor(t,x,y,5,7);out+=`<polygon points="${cx},${cy} ${cx+tw/2},${cy+th/2} ${cx},${cy+th} ${cx-tw/2},${cy+th/2}"
   fill="${(typeof t.owner==="string"&&t.owner.trim()==="player")?"#a8e8b8":t.owner?"#f3a8a8":hidden?"#7a9a7a":cls.fill}"${hidden?' style="cursor:pointer"':""}>${hidden?`<title>${esc(t.bld||cls.label)}建築延伸格（${cls.label}）</title>`:""}</polygon>`;if(night)out+=`<polygon points="${cx},${cy} ${cx+tw/2},${cy+th/2} ${cx},${cy+th} ${cx-tw/2},${cy+th/2}" fill="rgba(8,16,44,.32)" pointer-events="none"/>`;if(!hidden&&cls.key==="road"&&!t.owner){[[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{const nb=byPos.get((x+dx)+","+(y+dy));if(nb&&cityTid(nb.t)>=11&&cityTid(nb.t)<=52)out+=`<line x1="${cx}" y1="${cy+th/2}" x2="${cx+(dx-dy)*tw/4}" y2="${cy+th/2+(dx+dy)*th/4}" stroke="rgba(255,255,255,.5)" stroke-width="3" stroke-linecap="round" pointer-events="none"/>`;});}
const flatTall=!hidden&&cls.flat&&!t.owner&&sp.img&&spriteSize(sp).bh>th;if(!hidden&&cls.flat&&!t.owner&&!flatTall){if(sp.img){const{bw,bh}=spriteSize(sp),fy=cy+(th-bh)/2;out+=`<image href="${esc(sp.img)}" x="${Math.round(cx-bw/2)}" y="${Math.round(fy)}" width="${bw}" height="${bh}" onerror="this.onerror=null;this.remove()" style="cursor:pointer${sp.fallback?(night?";filter:brightness(.72)":";filter:brightness(1.12)"):""}"><title>${citySpriteTitle(drawT,sp,cls,x,y,5,7)}</title></image>`;}
else{if(cls.key==="road"){const dirs=[[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy])=>{const nb=byPos.get((x+dx)+","+(y+dy));return nb&&cityTid(nb.t)>=11&&cityTid(nb.t)<=52;});if(dirs.length)dirs.forEach(([dx,dy])=>{out+=`<line x1="${cx}" y1="${cy+th/2}" x2="${cx+(dx-dy)*tw/4}" y2="${cy+th/2+(dx+dy)*th/4}" stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-linecap="round" pointer-events="none"/>`;});else if(info&&info.known&&info.h!==info.w){const vx=info.h>info.w?tw/4:-tw/4,vy=th/4;out+=`<line x1="${cx-vx}" y1="${cy+th/2-vy}" x2="${cx+vx}" y2="${cy+th/2+vy}" stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-linecap="round" pointer-events="none"/>`;}}
out+=`<text x="${cx}" y="${cy+th/2+7}" font-size="20" font-weight="bold" text-anchor="middle" pointer-events="none" fill="${cls.key==="road"||cls.key==="forest"?"rgba(255,255,255,.85)":"rgba(90,60,20,.75)"}">${cls.glyph}</text>`;}}
if(!hidden&&!cls.flat){const bw=Math.min(tw,sp.img?spriteSize(sp).bw:Math.round(tw*.72));out+=`<polygon points="${cx},${cy+th/2-bw/4} ${cx+bw/2},${cy+th/2} ${cx},${cy+th/2+bw/4} ${cx-bw/2},${cy+th/2}" fill="rgba(0,0,0,.20)" stroke="rgba(255,255,255,.35)" pointer-events="none"${info&&info.known&&info.cells>1?' stroke-dasharray="5 3"':""}/>`;}});tiles.forEach(o=>{const{t,x,y,cx,cy,cls,sp,drawT}=o;if(cityHidden(t)&&!o.fallbackDraw)return;const flatTall=cls.flat&&!t.owner&&sp.img&&spriteSize(sp).bh>th;if(cls.flat&&!t.owner&&!flatTall)return;if(sp.img){const{bw,bh}=spriteSize(sp),bottom=cls.flat?cy+th:cy+th/2+bw/4;out+=`<image href="${esc(sp.img)}" x="${Math.round(cx-bw/2)}" y="${Math.round(bottom-bh)}" width="${bw}" height="${bh}" onerror="this.onerror=null;this.remove()" style="cursor:pointer${sp.fallback?(night?";filter:brightness(.72)":";filter:brightness(1.12)"):""}"><title>${citySpriteTitle(drawT,sp,cls,x,y,5,7)}</title></image>`;}
else if(t.owner)out+=`<g style="cursor:pointer"><title>${citySpriteTitle(drawT,sp,cls,x,y,5,7)}</title><use data-adapt="HTML適配:城市備援合成建築符號,非原版素材(cscon原圖優先)" href="#bld-shop" color="${(typeof t.owner==="string"&&t.owner.trim()==="player")?"#0a9a58":"#c0392b"}" transform="translate(${cx},${cy+th/2+4}) scale(.78)"/></g>`;else if(cls.glyph&&(cls.key==="tail"||cls.key==="unknown"||cls.key==="chain"))out+=`<g style="cursor:pointer"><title>${citySpriteTitle(drawT,sp,cls,x,y,5,7)}</title><text x="${cx}" y="${cy+th/2+10}" font-size="26" font-weight="bold" text-anchor="middle" fill="rgba(40,50,60,.8)">${cls.glyph}</text></g>`;else out+=`<g style="cursor:pointer"><title>${citySpriteTitle(drawT,sp,cls,x,y,5,7)}</title><use data-adapt="HTML適配:城市備援合成建築符號,非原版素材(cscon原圖優先)" href="#${bld[cls.key]||"bld-office"}" transform="translate(${cx},${cy+th/2+6}) scale(.62)"/></g>`;});tiles.forEach(o=>{const{t,x,y,cx,cy,cls}=o;if(cityHidden(t)&&!o.fallbackDraw)return;const tid=cityTid(t),rebuildable=cityRebuildableCls(t,cls);const label=(typeof t.owner==="string"&&t.owner.trim()==="player")?"你的店":(typeof t.owner==="string"&&t.owner.trim()?t.owner.trim():null)||(cls.flat?cls.label:(t.bld||t.type||cls.label));const fullLabel=label+(t.rival?" ⚠"+t.rival:""),est=cityLabelWidth(fullLabel),labelW=Math.min(118,Math.max(44,est));out+=`<polygon points="${cx},${cy} ${cx+tw/2},${cy+th/2} ${cx},${cy+th} ${cx-tw/2},${cy+th/2}" fill="rgba(0,0,0,0)" style="cursor:pointer"><title>${esc(label)}（${cls.label}）${t.owner?"已佔據":rebuildable?"可改建":"不可改建"} 地價${fmt(num(t.price))}元 消費人口${fmt(Math.round(num(t.pop)))}</title></polygon>
  <polygon points="${cx},${cy} ${cx+tw/2},${cy+th/2} ${cx},${cy+th} ${cx-tw/2},${cy+th/2}" fill="none" pointer-events="none" stroke="${rebuildable?"#00ff00":"#f00f00"}" stroke-width="${(typeof t.owner==="string"&&t.owner.trim()==="player")?2.5:1.5}" data-frame="successor"/>
  <rect x="${clamp(cx,labelW/2+2,VW-labelW/2-2)-labelW/2}" y="${cy+th+1}" width="${labelW}" height="15" fill="${(typeof t.owner==="string"&&t.owner.trim()==="player")?"rgba(6,95,54,.82)":t.owner?"rgba(160,30,30,.82)":"rgba(0,0,0,.55)"}" pointer-events="none"/>${/* v84#4 註解移入template運算式:標籤底襯說明原在raw文字漏畫面(v64#7) */""}
  <text x="${clamp(cx,labelW/2+2,VW-labelW/2-2)}" y="${cy+th+13}" font-size="11.5" font-weight="bold" text-anchor="middle" pointer-events="none" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke"${est>118?' textLength="118" lengthAdjust="spacingAndGlyphs"':""}>${esc(label)}${t.rival?" ⚠"+esc(t.rival):""}</text>`;});out+=`<g transform="translate(8,${VH-142})"><title>城市縮小圖</title><rect width="200" height="100" fill="rgba(0,0,0,.55)" stroke="#fff"/>`;const cfMapCells=new Map();(Array.isArray(cf49Cells)?cf49Cells:[]).forEach(c=>{if(!c)return;const r=strictInt(c.row),col=strictInt(c.col);if(r!=null&&col!=null&&r>=0&&r<=49&&col>=0&&col<=49)cfMapCells.set(r+","+col,{...c,row:r,col,sentinel:c.sentinel||r===49||col===49});});for(let k=0;k<=49;k++){if(!cfMapCells.has("49,"+k))cfMapCells.set("49,"+k,{row:49,col:k,anchorRow:49,anchorCol:k,spriteId:k===0?10:k===49?8:7,typeId:k===0?10:k===49?8:7,drawFlag:1,sentinel:true,bld:"城市邊緣"});if(k<49&&!cfMapCells.has(k+",49"))cfMapCells.set(k+",49",{row:k,col:49,anchorRow:k,anchorCol:49,spriteId:k===0?9:6,typeId:k===0?9:6,drawFlag:1,sentinel:true,bld:"城市邊緣"});}
const cfCells=[...cfMapCells.values()].sort((a,b)=>((a.row+a.col)-(b.row+b.col))||(a.row-b.row));let ownerMarks="",roadAxis="";const cfP=(r,col)=>[CITY_CF_OX+(r-col)*CITY_CF_HW,CITY_CF_OY+(r+col)*CITY_CF_HH];cfCells.forEach(c=>{const[cx,cy]=cfP(c.row,c.col);const cls=cityClass(c),sub=cityHidden(c),info=cityTypeInfo(c.typeId),a=cityAnchor(c,c.row,c.col,49,49);const _spI=strictInt(c.spriteId),frame=info&&_spI!=null&&_spI!==3000?_spI-info.base:null;const exp=cityExpectedSprite(c,c.row,c.col),spriteBad=exp!=null&&strictInt(c.spriteId)!==exp;out+=`<polygon points="${cx.toFixed(1)},${cy.toFixed(1)} ${(cx+CITY_CF_HW).toFixed(1)},${(cy+CITY_CF_HH).toFixed(1)} ${cx.toFixed(1)},${(cy+2*CITY_CF_HH).toFixed(1)} ${(cx-CITY_CF_HW).toFixed(1)},${(cy+CITY_CF_HH).toFixed(1)}" fill="${sub?"#7a9a7a":cls.fill}"${c.sentinel?' opacity=".5"':""} style="cursor:pointer">${/* v84#5 註解移入template運算式:CF縮小圖格pointer說明原在raw文字漏畫面(v63#39b) */""}<title>${esc(c.bld||cls.label)}（${cls.label}）${sub?"，建築延伸格":c.sentinel?"，城市邊緣":""}${cityRebuildableCls(c,cls)&&!sub&&!c.sentinel?"，可改建":"，不可改建"}</title></polygon>`;if(c.owner&&!c.sentinel)ownerMarks+=`<rect x="${(cx-1.15).toFixed(1)}" y="${(cy+CITY_CF_HH-1.15).toFixed(1)}" width="2.3" height="2.3" fill="${c.owner==="player"?"#ff0000":"#ffffff"}" pointer-events="none" data-shop-mark="${c.owner==="player"?"player":"rival"}"><title>${esc(c.owner==="player"?"你的店":c.owner)}</title></rect>`;if(!sub&&!c.sentinel&&cityTid(c)>=11&&cityTid(c)<=52){const isRoad=(r,col)=>{const n=cfMapCells.get(r+","+col);return!!n&&!cityHidden(n)&&!n.sentinel&&cityTid(n)>=11&&cityTid(n)<=52;};const run=(r,col,dr,dc)=>{let n=0;while(isRoad(r+dr*(n+1),col+dc*(n+1)))n++;return n;};const axisOff=(r,col,dr)=>dr?(run(r,col,0,1)-run(r,col,0,-1))/2:(run(r,col,1,0)-run(r,col,-1,0))/2;[[1,0],[0,1]].forEach(([dr,dc])=>{const nb=cfMapCells.get((c.row+dr)+","+(c.col+dc));if(!nb||!isRoad(nb.row,nb.col))return;const offA=axisOff(c.row,c.col,dr),offB=axisOff(nb.row,nb.col,dr);if(offA>=0&&offA<=.5&&offA===offB){const[ax,ay]=dr?cfP(c.row,c.col+offA):cfP(c.row+offA,c.col),[nx,ny]=dr?cfP(nb.row,nb.col+offB):cfP(nb.row+offB,nb.col);roadAxis+=`M${ax.toFixed(1)} ${(ay+CITY_CF_HH).toFixed(1)}L${nx.toFixed(1)} ${(ny+CITY_CF_HH).toFixed(1)}`;}});}});out+=(roadAxis?`<path d="${roadAxis}" stroke="rgba(255,255,255,.45)" stroke-width=".6" fill="none" pointer-events="none"/>`:"")+ownerMarks;const fpGroups=new Map();cfCells.forEach(c=>{if(c.sentinel)return;const a=cityAnchor(c,c.row,c.col,49,49),k=a.row+","+a.col+","+cityTid(c);let g=fpGroups.get(k);if(!g){g={minR:c.row,maxR:c.row,minC:c.col,maxC:c.col,n:0,aR:a.row,aC:a.col,tid:c.typeId,members:new Set()};fpGroups.set(k,g);}g.minR=Math.min(g.minR,c.row);g.maxR=Math.max(g.maxR,c.row);g.minC=Math.min(g.minC,c.col);g.maxC=Math.max(g.maxC,c.col);g.n++;g.members.add(c.row+","+c.col);});fpGroups.forEach(g=>{if(g.n<2||cityClass({typeId:g.tid}).flat)return;const top=cfP(g.minR,g.minC),right=cfP(g.maxR,g.minC),bot=cfP(g.maxR,g.maxC),left=cfP(g.minR,g.maxC);const info=cityTypeInfo(g.tid),rect=(g.maxR-g.minR+1)*(g.maxC-g.minC+1);const complete=g.n===rect&&(!info||!info.known||(g.n===info.cells&&rect===info.cells));out+=`<polygon points="${top[0].toFixed(1)},${top[1].toFixed(1)} ${(right[0]+CITY_CF_HW).toFixed(1)},${(right[1]+CITY_CF_HH).toFixed(1)} ${bot[0].toFixed(1)},${(bot[1]+2*CITY_CF_HH).toFixed(1)} ${(left[0]-CITY_CF_HW).toFixed(1)},${(left[1]+CITY_CF_HH).toFixed(1)}" fill="none" stroke="rgba(255,255,255,.45)" stroke-width=".7"${complete?"":' stroke-dasharray="2 1.5"'} pointer-events="none"/>
  <polyline points="${(right[0]+CITY_CF_HW).toFixed(1)},${(right[1]+CITY_CF_HH).toFixed(1)} ${bot[0].toFixed(1)},${(bot[1]+2*CITY_CF_HH).toFixed(1)} ${(left[0]-CITY_CF_HW).toFixed(1)},${(left[1]+CITY_CF_HH).toFixed(1)}" fill="none" stroke="rgba(255,255,255,.9)" stroke-width=".8" pointer-events="none"/>`;if(g.members.has(g.aR+","+g.aC)){const a=cfP(g.aR,g.aC);out+=`<circle cx="${a[0].toFixed(1)}" cy="${(a[1]+CITY_CF_HH).toFixed(1)}" r="1.3" fill="#fff" stroke="#000" stroke-width=".4" pointer-events="none"/>`;}});if(night)out+=`<rect width="200" height="100" fill="rgba(8,16,44,.22)" pointer-events="none"/>`;out+=`<text x="100" y="114" font-size="12" text-anchor="middle" fill="#fff">城市縮小圖</text></g>`;const legendCnt={};(Array.isArray(cf49Cells)?cf49Cells:[]).forEach(c=>{const k=typeof cityCfClassV61==="function"?cityCfClassV61(c):(!c||cityHidden(c)?"hidden-cell":cityClass(c).key);legendCnt[k]=(legendCnt[k]||0)+1;});legendCnt.own=tiles.filter(o=>typeof o.t.owner==="string"&&o.t.owner.trim()==="player").length;legendCnt.rival=tiles.filter(o=>typeof o.t.owner==="string"&&o.t.owner.trim()&&o.t.owner.trim()!=="player").length;const legend=typeof cityLegendItems==="function"?cityLegendItems():[["road","道路","#888888"],["sand","沙地","#e8d28a"],["chain","連鎖店","#0a9a58"],["site","工地","#d8c090"],["grass","草地","#9ed89a"],["forest","樹林","#2e7d32"],["park","公園/遊憩","#4a9a4a"],["school","學校","#f2c94c"],["station","車站","#5a3df0"],["home","住宅","#f2c48d"],["shop","商店/餐飲","#e85da8"],["work","工廠/辦公/電台","#8a97a5"],["public","公共/醫療/警軍","#7a5af8"],["tail","其他店型","#b8c4ce"],["own","你的店","#a8e8b8"],["rival","對手店","#f3a8a8"],["hidden-cell","建築延伸格","#7a9a7a"]].map(([cls,label,color])=>({cls,label,color,count:legendCnt[cls]||0}));const legendItems=(Array.isArray(legend)?legend:[]).map(it=>{const o=Array.isArray(it)?{cls:it[0],label:it[1],color:it[2],count:legendCnt[it[0]]||0}:(it&&typeof it==="object"?it:{});return{cls:o.cls,label:typeof o.label==="string"?o.label:"圖例",count:num(o.count),color:o.cls==="own"?"#a8e8b8":o.cls==="rival"?"#f3a8a8":(typeof o.color==="string"&&/^#[0-9a-fA-F]{3,8}$/.test(o.color)?o.color:"#8a97a5")};});out+=`<g font-size="9.5" fill="#fff"><title>城市圖例；綠框可改建／紅框不可改建</title><rect x="216" y="512" width="578" height="60" fill="rgba(0,0,0,.72)" stroke="rgba(255,255,255,.6)"/>`+legendItems.map((it,i)=>{const lx=222+(i%6)*96,ly=518+Math.floor(i/6)*18,txt=`${it.label} ${fmt(it.count||0)}`;return`<rect x="${lx}" y="${ly}" width="10" height="10" fill="${it.color}" stroke="rgba(255,255,255,.5)"/><text x="${lx+13}" y="${ly+9}"${cityLabelWidth(txt)>80?' textLength="80" lengthAdjust="spacingAndGlyphs"':""}>${esc(txt)}</text>`;}).join("")+`<rect x="606" y="554" width="10" height="10" fill="none" stroke="#00ff00"/><text x="619" y="563">綠框可改建</text><rect x="690" y="554" width="10" height="10" fill="none" stroke="#f00f00"/><text x="703" y="563">紅框不可改建</text></g></g>`;return out;}
function _morph177(oldP,newP){/*v177效能:就地morph同步屬性/文字,節點身分不變(圖片不重解碼、監聽/焦點保留),取代innerHTML整批重建+replaceWith*/
var oc=Array.prototype.slice.call(oldP.childNodes),nc=Array.prototype.slice.call(newP.childNodes);
for(var i=0;i<nc.length;i++){
 var nn=nc[i],on=oc[i];
 if(!on){oldP.appendChild(nn);continue;}
 if(on.nodeType!==nn.nodeType||(on.nodeType===1&&on.tagName!==nn.tagName)){oldP.replaceChild(nn,on);continue;}
 if(nn.nodeType===3||nn.nodeType===8){if(on.nodeValue!==nn.nodeValue)on.nodeValue=nn.nodeValue;continue;}
 if(nn.nodeType!==1)continue;
 if(nn.childElementCount<=1&&on.isEqualNode&&on.isEqualNode(nn))continue;/*v178效能:未變葉節點原生比對跳過逐屬性walk(大子樹比對反而O(n^2)不用)*/
 window.__perf177.morphNodes++;
 var na=nn.attributes,oa=on.attributes,keepVis=(on.style&&on.style.visibility==="hidden");
 for(var a=oa.length-1;a>=0;a--){var an=oa[a].name;if(!nn.hasAttribute(an)){if(an==="style"&&keepVis)continue;on.removeAttribute(an);}}
 for(var b=0;b<na.length;b++){var bn=na[b].name,bv=na[b].value;
  if(bn==="style"&&keepVis&&bv.indexOf("visibility")<0)bv=bv+";visibility:hidden";
  if(on.getAttribute(bn)!==bv)on.setAttribute(bn,bv);}
 if(keepVis&&on.style&&on.style.visibility!=="hidden")on.style.visibility="hidden";
 _morph177(on,nn);
}
for(var r=nc.length;r<oc.length;r++)if(oc[r].parentNode===oldP)oldP.removeChild(oc[r]);
}
function _reuseImages(el,html){/*v177效能:解析至離線<g>後就地morph;失敗退回v176整批重建*/
try{var holder=document.createElementNS("http://www.w3.org/2000/svg","g");holder.innerHTML=html;
 window.__perf177.morphCalls++;_morph177(el,holder);return;}catch(e){}
const old=new Map();el.querySelectorAll("image").forEach(im=>{const h=im.getAttribute("href");if(h){if(!old.has(h))old.set(h,[]);old.get(h).push(im);}});el.innerHTML=html;el.querySelectorAll("image").forEach(im=>{const h=im.getAttribute("href"),pool=h&&old.get(h);if(pool&&pool.length){const o=pool.shift();["x","y","width","height","opacity","style","transform","data-cell","data-cscs","data-csw-door","data-door-side","data-door-chain","data-door-frame","data-dressing","data-v161-layer","data-screen-fade","data-adapt","data-csbtn","data-arson-flame","data-staff-thought","onerror"].forEach(a=>{const v=im.getAttribute(a);if(v==null)o.removeAttribute(a);else o.setAttribute(a,v);});if(o.style)o.style.visibility="";while(im.firstElementChild&&im.firstElementChild.tagName.toLowerCase()!=="title")im.after(im.firstElementChild);im.replaceWith(o);}});}
/*v182效能:dyn分段節點池。舊版每draw整層字串->innerHTML解析->morph全走訪(量測約draw四成);
新版以實體為鍵分段(門/每顧客/每店員/每貨架格/收銀台/名牌/屏風/浮字),未變段(貨架多數)零解析零morph,
變動段只morph該段節點,順序以insertBefore校正。DOM結構與舊版相同(dyn>g[clip]>原節點),畫面/命中不變;
失敗退回_reuseImages全量路徑。*/
const _segId182=new WeakMap();let _segIdSeq182=0;
function _segKey182(o){
 if(o.kind==="customer")return "c"+(_segId182.get(o.c)||(_segId182.set(o.c,++_segIdSeq182),_segIdSeq182));
 if(o.kind==="staff")return "v"+(_segId182.get(o.v)||(_segId182.set(o.v,++_segIdSeq182),_segIdSeq182));
 if(o.kind==="shelf")return "s"+o.cell.x+","+o.cell.y+","+o.cell.kind;
 return "checkout";
}
function _morphNode182(oldN,newN){
 if(oldN.nodeType!==newN.nodeType)return false;
 if(oldN.nodeType===3||oldN.nodeType===8){if(oldN.nodeValue!==newN.nodeValue)oldN.nodeValue=newN.nodeValue;return true;}
 if(oldN.nodeType!==1||oldN.tagName!==newN.tagName)return false;
 if(newN.childElementCount<=1&&oldN.isEqualNode&&oldN.isEqualNode(newN))return true;
 var na=newN.attributes,oa=oldN.attributes,keepVis=(oldN.style&&oldN.style.visibility==="hidden");
 for(var a=oa.length-1;a>=0;a--){var an=oa[a].name;
  if(!newN.hasAttribute(an)){if(an==="style"&&keepVis)continue;oldN.removeAttribute(an);}}
 for(var b=0;b<na.length;b++){var bn=na[b].name,bv=na[b].value;
  if(bn==="style"&&keepVis&&bv.indexOf("visibility")<0)bv=bv+";visibility:hidden";
  if(oldN.getAttribute(bn)!==bv)oldN.setAttribute(bn,bv);}
 if(keepVis&&oldN.style&&oldN.style.visibility!=="hidden")oldN.style.visibility="hidden";
 _morph177(oldN,newN);
 return true;
}
function _dynSeg182(dyn,segs){
 try{
  var wrap=dyn._wrap182;
  if(!wrap||wrap.parentNode!==dyn){
   dyn.innerHTML="";
   wrap=document.createElementNS("http://www.w3.org/2000/svg","g");
   wrap.setAttribute("clip-path","url(#storeClip)");
   dyn.appendChild(wrap);dyn._wrap182=wrap;dyn._segMap182=new Map();
  }
  var oldMap=dyn._segMap182||new Map(),newMap=new Map(),keep=new Set(),seen=new Map(),prev=null;
  for(var si=0;si<segs.length;si++){
   var seg=segs[si],key=seg.k;
   var dup=seen.get(key)||0;seen.set(key,dup+1);if(dup)key=key+"#"+dup;
   var ent=oldMap.get(key);
   if(ent&&ent.html===seg.html&&ent.nodes.every(function(n){return n.parentNode===wrap;})){
    if(window.__perf182)window.__perf182.segHit++;
   }else{
    var holder=document.createElementNS("http://www.w3.org/2000/svg","g");
    holder.innerHTML=seg.html;
    var newNodes=Array.prototype.slice.call(holder.childNodes).filter(function(n){
     return n.nodeType===1||(n.nodeType===3&&n.nodeValue.trim());});
    if(ent&&ent.nodes.length===newNodes.length&&ent.nodes.every(function(n,i){
        return n.parentNode===wrap&&n.nodeType===newNodes[i].nodeType&&(n.nodeType!==1||n.tagName===newNodes[i].tagName);})){
     ent.nodes.forEach(function(n,i){_morphNode182(n,newNodes[i]);});
     if(window.__perf182)window.__perf182.segMorph++;
    }else{
     if(ent)ent.nodes.forEach(function(n){if(n.parentNode===wrap)wrap.removeChild(n);});
     ent={nodes:newNodes};
     if(window.__perf182)window.__perf182.segParse++;
    }
    ent.html=seg.html;
   }
   for(var ni=0;ni<ent.nodes.length;ni++){
    var node=ent.nodes[ni];
    var expected=prev?prev.nextSibling:wrap.firstChild;
    if(node!==expected){wrap.insertBefore(node,expected);if(window.__perf182)window.__perf182.segOrder++;}
    prev=node;keep.add(node);
   }
   newMap.set(key,ent);
  }
  Array.prototype.slice.call(wrap.childNodes).forEach(function(n){
   if(!keep.has(n))wrap.removeChild(n);/*清除onerror fallback孤兒節點*/});
  dyn._segMap182=newMap;
  return true;
 }catch(e){return false;}
}
function _arrHash182(a,cap){
 if(!Array.isArray(a))return 0;
 const lim=Math.min(a.length,cap||a.length);let h=a.length;
 for(let i=0;i<lim;i++){const v=a[i];
  h=(Math.imul(h,31)+(v==null?0:typeof v==="string"?(v.length*7+v.charCodeAt(0)*3+(v.charCodeAt(v.length-1)||0)):typeof v==="number"?(v*97|0):String(v).length))|0;}
 return h;
}
const _objHashCache182=new WeakMap();
function _objHash182(o){
 if(!o||typeof o!=="object")return 0;
 let h=_objHashCache182.get(o);if(h!=null)return h;
 try{h=assetSig(Object.entries(o).flat(2));}catch(e){h=1;}
 _objHashCache182.set(o,h);return h;
}
function _cityTilesHash182(tiles){
 if(!Array.isArray(tiles))return 0;
 let h=tiles.length;
 for(const x of tiles){
  if(!x){h=(Math.imul(h,31)+7)|0;continue;}
  const f=[x.owner,x.spriteId,x.typeId,x.rival,x.rebuildable,x.drawFlag,x.type,x.bld,x.price,x.pop,x.anchorRow,x.anchorCol,x.row,x.col,x.x,x.y,x.icon,x.consumer,x.landWeight,x.sumW,x.origTypeId,x.origSpriteId,x.sentinel,x.name];
  for(const v of f)h=(Math.imul(h,31)+(v==null?0:typeof v==="string"?(v.length*7+v.charCodeAt(0)*3+(v.charCodeAt(v.length-1)||0)):typeof v==="number"?(v*97|0):1))|0;
 }
 return h;
}
function _sortDrawables182(list,layout){
 /*v182:預算排序鍵(decorate-sort),判定與drawableOrder等價,不每比較spread複製+建rank物件*/
 const rank={shelf:0,checkout:1,staff:2,customer:3};
 const deco=list.map((o,i)=>{
  const x=strictCoord(o&&o.x)??0,y=strictCoord(o&&o.y)??0;
  let key;
  if(layout){const sa=(o.kind==="shelf"||o.kind==="checkout")?0:1;
   key=[sa,sa===0?y:x+y,sa===0?x:0,Object.hasOwn(rank,o.kind)?rank[o.kind]:0,i];}
  else{const shelf=o.kind==="shelf"||o.kind==="checkout";
   const qx=Math.round(4*x+2),qy=Math.round(4*y+2);
   key=[Math.floor(qx/4),qy,((qx%4)+4)%4,shelf?0:1,-(Number.isInteger(o.slot)?o.slot:-1),i];}
  return{o:o,key:key};
 });
 deco.sort((a,b)=>{for(let i=0;i<a.key.length;i++){const d=a.key[i]-b.key[i];if(d)return d;}return 0;});
 return deco.map(d=>d.o);
}
let _mqRM182=null;
function _reducedMotion182(){
 if(!_mqRM182){try{_mqRM182=matchMedia("(prefers-reduced-motion: reduce)");}catch(e){_mqRM182={matches:false};}}
 return _mqRM182.matches;
}
let _minimapCache182=null,_minimapAt182=0;
function _hasMinimap182(){
 const now=Date.now();
 if(_minimapCache182&&_minimapCache182.isConnected)return true;
 if(now-_minimapAt182<1000)return false;
 _minimapAt182=now;
 _minimapCache182=document.querySelector("canvas[data-minimap]");
 return !!_minimapCache182;
}
let _staticKey="",_dynKey="";function citySVG(now){return typeof city49MainSVG==="function"?city49MainSVG():citySVG8x6Legacy(now);}
function stageToolbarHit(mx,my){/*v154 D MDI浮動窗:假標題列/最小化命中移除,真標題列在winmgr #mdiFloat頂部*/const hints=["城市縮小圖","城市鳥瞰圖","商店清單","市場調查專家","人事專家","會計專家","傳播媒體專家"];if(my>=5&&my<45&&mx>=5&&mx<297){const i=Math.floor((mx-5)/42);if(mx>=5+i*42+40)return null;/*v152 D-14命中收斂圖面40x40,間隙不誤觸*/if(i===1&&viewMode==="city")return null;if(i===0&&typeof window!=="undefined"&&window._stretchOpen)return null;return{id:"main"+i,label:hints[i],action:true,i};}
if(my>=5&&my<45&&mx>=736&&mx<776)return{id:"leave",label:"離開遊戲",action:true};if(my>=4&&my<24&&mx>=382&&mx<425)return{id:"pause",label:"暫停"/* v144 M5 Hint恆暫停DFM Image10 */,action:true};if(my>=51&&my<91&&mx>=STORE_X+4&&mx<STORE_X+4+4*44+40){const i=Math.floor((mx-STORE_X-4)/44);if(mx>=STORE_X+4+i*44+40)return null;return{id:"sub"+i,label:[_sub0Hint(_storeClosedNow()),"重新配置","設定價格","進貨","店面出售!"][i],action:true,i};}
const media=[[515,4,"特價"],[515,26,"廣播"],[587,4,"E-Mail"],[587,26,"報章雜誌"],[659,4,"傳單"],[659,26,"電視廣告"]];for(const[x,y,label]of media)if(mx>=x&&mx<x+64&&my>=y&&my<y+20)return{id:"media",label};const atkHints=["謊報","鬧場","黑函","搶劫","下毒","放火"];for(let i=0;i<6;i++){const x=STORE_X+418+Math.floor(i/2)*24,y=51+(i%2)*21;if(mx>=x&&mx<x+20&&my>=y&&my<y+20){const s=typeof store==="function"?store():null,hrs=s&&Array.isArray(s.attackFlags)?Math.max(0,Math.trunc(+s.attackFlags[i])||0):0;return{id:"atk"+i,label:atkHints[i]+(hrs>0?`（受攻擊中，剩${hrs}小時）`:"（未受攻擊）")};}}
if(mx>=STORE_X+495&&mx<STORE_X+699&&my>=57&&my<85){const s=typeof store==="function"?store():null;return{id:"rep",label:"商譽 "+Math.round(typeof storeRep==="function"&&s?storeRep(s):60)};}
if(mx>=327&&mx<379&&my>=28&&my<48)return{id:"cash",label:"總金額 "+fmt(num(G&&G.cash))+"元"};return null;}
let _toolbarSuppressUntil=0;let _toolRoving="main0";function chromeSVG(s){s=s&&typeof s==="object"?s:{};if(typeof G==="undefined"||!G)return"";_syncStretchOpen();const SX=STORE_X,closed=(num(G.closedUntil)>0&&num(G.closedUntil)>(typeof absDay==="function"?absDay():0)*24+num(G.hour)+num(G.minute)/60)||num(s.closedUntil)>(typeof absDay==="function"?absDay():0)*24+num(G.hour)+num(G.minute)/60,rep=clamp(storeRep(s),0,100);let out=`<g font-family="細明體,PMingLiU,serif" data-mdi="TMainForm" data-orig-size="936x574" data-adapt="舞台800x600適配,元件座標依DFM原值未縮放">`;const toolIcons=TOOL_ICONS_V116.slice(0,7).map(x=>x[0]);out+=`<g class="d152-mainchrome" style="display:none" data-v166="main-chrome-out-of-child:SpeedPanel@0x3142ba/StatusBar@0x314200屬TMainForm,DOM版為唯一實作,SVG版不繪製"><rect width="${VW}" height="49" fill="#0080c0" data-mdi-element="TMainForm.SpeedPanel" data-orig-size="928x49" data-adapt="HTML適配:舞台800寬截斷原928(SpeedPanel DFM off0x3142ba),元件座標依DFM原值未縮放,800後僅隱藏控件"/></g><rect y="49" width="${VW}" height="44" fill="${_btnSrc(166)?"none":"#808080"}" data-mdi-workspace="clAppWorkSpace"/><rect x="${SX}" y="49" width="705" height="44" fill="#0080c0" data-mdi-element="TInStore.SpeedPanel" data-orig-size="705x44"/>`;const toolHints=TOOL_ICONS_V116.slice(0,7).map(x=>x[1]);/*v153 D Hint:TMainForm SpeedPanel ShowHint=False/ParentShowHint=False,子圖示Hint不顯示tooltip,僅保留aria-label*/{const _vis=[...toolIcons.map((_,i)=>"main"+i).filter((_,i)=>!(i===1&&viewMode==="city")&&!(i===0&&typeof window!=="undefined"&&window._stretchOpen)),"leave","pause",...[0,1,2,3,4].map(i=>"sub"+i)];if(!_vis.includes(_toolRoving))_toolRoving=_vis[0];}
out+='<g class="d152-mainchrome" style="display:none" data-v166="main-chrome-out-of-child:SpeedPanel@0x3142ba/StatusBar@0x314200屬TMainForm,DOM版為唯一實作,SVG版不繪製">';out+=toolIcons.map((ic,i)=>((i===1&&viewMode==="city")||(i===0&&typeof window!=="undefined"&&window._stretchOpen))?`<g data-tool-hidden="${i===0?"stretch":"city-bird"}" aria-hidden="true"><rect x="${5+i*42}" y="5" width="40" height="40" fill="none"/></g>`:_btnSrc(ic)?`<image onerror="_origChromeImgError(this)" href="${esc(_btnSrc(ic))}" x="${5+i*42}" y="5" width="40" height="40" preserveAspectRatio="xMidYMid meet" style="cursor:pointer" tabindex="${_toolRoving==="main"+i?"0":"-1"}" role="button" aria-label="${toolHints[i]}" data-tool-id="main${i}" data-csbtn="${ic}" data-mdi-x="${5+i*42}"></image>`:`<g style="cursor:pointer" tabindex="${_toolRoving==="main"+i?"0":"-1"}" role="button" aria-label="${toolHints[i]}" data-tool-id="main${i}" data-csbtn="${ic}" data-mdi-x="${5+i*42}"><rect x="${5+i*42}" y="5" width="40" height="40" fill="rgba(255,255,255,.25)" stroke="#fff"/><text x="${25+i*42}" y="29" font-size="9" text-anchor="middle" fill="#fff"${[...toolHints[i]].reduce((a,ch)=>a+(ch.charCodeAt(0)>255?9:5),0)>36?' textLength="36" lengthAdjust="spacingAndGlyphs"':""}>${toolHints[i]}</text></g>`).join("");out+=_btnSrc(42)?`<image onerror="_origChromeImgError(this)" href="${esc(_btnSrc(42))}" x="736" y="5" width="40" height="40" style="cursor:pointer" tabindex="${_toolRoving==="leave"?"0":"-1"}" role="button" aria-label="離開遊戲" data-tool-id="leave" data-csbtn="42" data-mdi-x="736"></image>`:`<g style="cursor:pointer" tabindex="${_toolRoving==="leave"?"0":"-1"}" role="button" aria-label="離開遊戲" data-tool-id="leave" data-csbtn="42" data-mdi-x="736"><rect x="736" y="5" width="40" height="40" fill="rgba(255,255,255,.25)" stroke="#fff"/><text x="756" y="29" font-size="9" text-anchor="middle" fill="#fff">離開遊戲</text></g>`;if(_btnSrc(104))out+=`<image onerror="_origChromeImgError(this)" href="${esc(_btnSrc(104))}" x="327" y="28" width="20" height="20" aria-hidden="true" data-csbtn="104" data-mdi-element="TotalMoney"></image>`;const cashTxt=fmt(num(G.cash))+"元",cashW=28;/*v152 D-05 TotalMoneyText DFM351,28,28x20固定框,不再動態擴寬與暫停圖382重疊;長金額textLength壓入框內,title保留全額*/out+=`<g data-d152-cash="351,28,28x20">`+sunkenRect(351,28,cashW,20)+`<text x="${351+cashW/2}" y="44" font-size="16" text-anchor="middle" fill="#000"${[...cashTxt].length*9>24?' textLength="24" lengthAdjust="spacingAndGlyphs"':""}><title>總金額 ${cashTxt}</title>${cashTxt}</text></g>`;const pauseIdx=num(G.speed)>0?184:185;out+=_btnSrc(pauseIdx)?`<image onerror="_origChromeImgError(this)" href="${esc(_btnSrc(pauseIdx))}" x="382" y="4" width="43" height="20" style="cursor:pointer" tabindex="${_toolRoving==="pause"?"0":"-1"}" role="button" aria-label="${num(G.speed)>0?"暫停":"時間已停止（按上方速度鈕恢復）"}" data-tool-id="pause" /* v120 C25 暫停名稱與title一致,舊名稱未說如何恢復 */ data-csbtn="${pauseIdx}" data-mdi-element="Pause"></image>`:`<g style="cursor:pointer" tabindex="${_toolRoving==="pause"?"0":"-1"}" role="button" aria-label="${num(G.speed)>0?"暫停":"時間已停止（按上方速度鈕恢復）"}" data-tool-id="pause" data-csbtn="${pauseIdx}" data-mdi-element="Pause"><rect x="382" y="4" width="40" height="20" fill="rgba(255,255,255,.25)" stroke="#fff"/><text x="402" y="18" font-size="9" text-anchor="middle" fill="#fff">${num(G.speed)>0?"暫停":"停止"}</text></g>`;const media=[[155,515,4,"sale","特價"],[157,515,26,"radio","廣播"],[159,587,4,"email","E-Mail"],[161,587,26,"newsad","報章雜誌"],[163,659,4,"flyer","傳單"],[165,659,26,"tv","電視廣告"]];out+=media.map(([ic,x,y,id,hint])=>{const _ai=(typeof ADS!=="undefined"&&Array.isArray(ADS)?ADS:[]).findIndex(a=>a&&a.id===id),on=!!(G.promo&&Array.isArray(G.promo.adsRemain)&&(num(G.promo.adsRemain[_ai])>0));/*v148 C03 圖示155-165依remain還原0x471a39*/const idx=on?ic-1:ic;return _btnSrc(idx)?`<image onerror="_origChromeImgError(this)" href="${esc(_btnSrc(idx))}" x="${x}" y="${y}" width="64" height="20" role="img" aria-label="${hint}${on?"（進行中）":"（未進行）"}" data-csbtn="${idx}" data-media="${id}"></image>`:`<g role="img" aria-label="${hint}${on?"（進行中）":"（未進行）"}" data-csbtn="${idx}" data-media="${id}"><rect x="${x}" y="${y}" width="64" height="20" fill="${on?"rgba(255,220,0,.85)":"rgba(255,255,255,.25)"}" stroke="#fff"/><text x="${x+32}" y="${y+14}" font-size="9" text-anchor="middle" fill="#222"${[...hint].reduce((a,ch)=>a+(ch.charCodeAt(0)>255?9:5),0)>60?' textLength="60" lengthAdjust="spacingAndGlyphs"':""}>${hint}</text></g>`;}).join("");out+="</g>";const subIcons=[closed?117:111,113,14,107,174],subHints=[_sub0Hint(closed),"重新配置","設定價格","進貨","店面出售!"];out+=subIcons.map((ic,i)=>_btnSrc(ic)?`<image onerror="_origChromeImgError(this)" href="${esc(_btnSrc(ic))}" x="${SX+4+i*44}" y="51" width="40" height="40" preserveAspectRatio="xMidYMid meet" style="cursor:pointer" tabindex="${_toolRoving==="sub"+i?"0":"-1"}" role="button" aria-label="${subHints[i]}" data-tool-id="sub${i}" data-csbtn="${ic}" data-d131-pressed="${[closed?118:112,114,15,108,175][i]}"/*v149 P4 Image2@0x3128a8 MouseDown0x4b4cfc closed118/open112,MouseUp0x4b4d64還原117/111*/ data-mdi-x="${4+i*44}"><title>${subHints[i]}</title></image>`:`<g style="cursor:pointer" tabindex="${_toolRoving==="sub"+i?"0":"-1"}" role="button" aria-label="${subHints[i]}" data-tool-id="sub${i}" data-csbtn="${ic}" data-d131-pressed="${[closed?118:112,114,15,108,175][i]}"/*v149 P4 Image2@0x3128a8 MouseDown0x4b4cfc closed118/open112,MouseUp0x4b4d64還原117/111*/ data-mdi-x="${4+i*44}"><rect x="${SX+4+i*44}" y="51" width="40" height="40" fill="rgba(255,255,255,.25)" stroke="#fff"/><text x="${SX+24+i*44}" y="75" font-size="9" text-anchor="middle" fill="#fff"${[...subHints[i]].reduce((a,ch)=>a+(ch.charCodeAt(0)>255?9:5),0)>36?' textLength="36" lengthAdjust="spacingAndGlyphs"':""}>${subHints[i]}</text><title>${subHints[i]}</title></g>`).join("");const incTxt=fmt(num(s.dayIncome))+" 元";out+=`<text x="${SX+227}" y="88" font-size="13" fill="#000">今日進帳</text>`+sunkenRect(SX+287,74,114,17)+`<text data-v177-income="1" x="${SX+344}" y="87" font-size="13" text-anchor="middle" fill="#000"${[...incTxt].length>13?`textLength="106"lengthAdjust="spacingAndGlyphs"`:""}>${incTxt}</text>`;const atkIcons=[136,138,140,142,144,146],atkHints=["謊報","鬧場","黑函","搶劫","下毒","放火"];const atkFlags=Array.isArray(s.attackFlags)?s.attackFlags:[];out+=atkIcons.map((ic,i)=>{const x=SX+418+Math.floor(i/2)*24,y=51+(i%2)*21,hrs=Number.isFinite(+atkFlags[i])?Math.max(0,Math.trunc(+atkFlags[i])):0,on=hrs>0,idx=on?ic:ic+1,title=`${atkHints[i]}${on?`（受攻擊中，剩${hrs}小時）`:""}`;return _btnSrc(idx)?`<image onerror="_origChromeImgError(this)" href="${esc(_btnSrc(idx))}" x="${x}" y="${y}" width="20" height="20" role="img" aria-label="${title}" data-csbtn="${idx}" data-attack="${atkHints[i]}"><title>${title}</title></image>`:`<g role="img" aria-label="${title}" data-csbtn="${idx}" data-attack="${atkHints[i]}"><rect x="${x}" y="${y}" width="20" height="20" fill="${on?"#c0392b":"rgba(255,255,255,.25)"}" stroke="#fff"/><text x="${x+10}" y="${y+14}" font-size="9" text-anchor="middle" fill="#fff">${atkHints[i].slice(0,1)}</text><title>${title}</title></g>`;}).join("");out+=`<rect x="${SX+495}" y="57" width="204" height="28" fill="#c0c0c0" stroke="#888" data-mdi-element="TInStore.Panel1" data-orig-size="204x28" data-mdi-x="495" data-mdi-y="8"/>`;if(_btnSrc(120))out+=`<image onerror="_origChromeImgError(this)" href="${esc(_btnSrc(120))}" x="${SX+496}" y="58" width="202" height="26" preserveAspectRatio="xMidYMid meet" aria-hidden="true" data-csbtn="120"/>`;const repX=Math.round(SX+496+184*rep/100);out+=_btnSrc(119)?`<image onerror="_origChromeImgError(this)" href="${esc(_btnSrc(119))}" x="${repX}" y="61" width="18" height="20" aria-hidden="true" data-csbtn="119" data-v177-rep="1" data-rep="${Math.round(rep)}"><title>商譽 ${Math.round(rep)}</title></image>`:`<rect x="${repX}" y="61" width="18" height="20" fill="rgba(255,255,255,.85)" stroke="#666" aria-hidden="true" data-csbtn="119" data-v177-rep="1" data-rep="${Math.round(rep)}"/>`;const _clk2=clockNorm(G.hour,G.minute),_dateTxt=`${clamp(Math.trunc(num(G.month,1)),1,12)} 月   第 ${clamp(Math.trunc(num(G.day,1)),1,4)} 週   ${_clk2.hour} 時   ${_clk2.minute} 分`;/*v152 D-02狀態列依DFM欄寬250/300/131(off0x314200)+runtime第二欄日期第三欄空白(0x471f10),移除x554重複日期與店名商譽欄;D-04舞台800截斷原928明標適配*/
out+=`<g class="d152-mainchrome" style="display:none" data-v166="main-chrome-out-of-child:SpeedPanel@0x3142ba/StatusBar@0x314200屬TMainForm,DOM版為唯一實作,SVG版不繪製"><rect y="${VH-22}" width="${VW}" height="22" fill="#d4d0c8" data-mdi-element="TMainForm.StatusBar" data-orig-size="928x22" data-status-cols="250,300,131,247" data-adapt="HTML適配:舞台800寬截斷原928,欄寬250/300/131依DFM,餘247截斷"/>`+sunkenRect(1,VH-21,248,20,"#d4d0c8")+sunkenRect(251,VH-21,298,20,"#d4d0c8")+sunkenRect(551,VH-21,129,20,"#d4d0c8")+`<text x="125" y="${VH-6}" font-size="13" text-anchor="middle" fill="#000">速食店 v1.00版</text><text data-v177-date="1" x="400" y="${VH-6}" font-size="13" text-anchor="middle" fill="#000">${_dateTxt}</text></g>`;
/*v154 D MDI浮動窗:原v152假標題列(店內置底部526空帶/城市覆頂19px)移除;TInStore@0x3122b4/TMDIChild@0x321c28皆fsMDIChild,標題列在頂部,由winmgr浮動框承載*/
return out+"</g>";}
function setChrome(s){const el=document.getElementById("chrome");if(!el)return;
try{/*v177效能:圖示狀態簽章未變時只就地更新現金/進帳/日期/商譽指標,不重建chrome DOM(畫面相同)*/
const _closed=(num(G.closedUntil)>0&&num(G.closedUntil)>(typeof absDay==="function"?absDay():0)*24+num(G.hour)+num(G.minute)/60)||num(s&&s.closedUntil)>(typeof absDay==="function"?absDay():0)*24+num(G.hour)+num(G.minute)/60;
const _rep=clamp(storeRep(s),0,100);
const _sig=[typeof viewMode!=="undefined"?viewMode:"",_closed?1:0,num(G.speed)>0?1:0,_toolRoving,(typeof window!=="undefined"&&window._stretchOpen)?1:0,
 (Array.isArray(s&&s.attackFlags)?s.attackFlags.map(v=>Math.trunc(+v)||0).join(","):""),
 (G.promo&&Array.isArray(G.promo.adsRemain)?G.promo.adsRemain.map(v=>num(v)>0?1:0).join(""):""),
 _chromeBtnSig182(),/*v182:按鈕素材可用性簽章快取5s+imgFailGen,不每draw查24次*/
 typeof _imgFailGen!=="undefined"?_imgFailGen:0].join("|");
if(el._v177sig===_sig&&el.firstChild){
 let _cn=el._chromeNodes182;
 if(!_cn||!_cn.cashEl||!_cn.cashEl.isConnected||!_cn.incEl||!_cn.incEl.isConnected||!_cn.repEl||!_cn.repEl.isConnected){
  _cn={cashEl:el.querySelector("[data-d152-cash] text"),incEl:el.querySelector("[data-v177-income]"),
       dateEl:el.querySelector("[data-v177-date]"),repEl:el.querySelector("[data-v177-rep]")};
  el._chromeNodes182=_cn;}
 const cashEl=_cn.cashEl,incEl=_cn.incEl,dateEl=_cn.dateEl,repEl=_cn.repEl;/*v182:chrome文字節點快取*/
 if(cashEl&&incEl&&repEl){
  const cashTxt=fmt(num(G.cash))+"元";
  const setTxt=(node,txt,tl)=>{const title=node._title182!==undefined?node._title182:(node._title182=node.querySelector("title"));/*v182 title節點快取*/
    if(title){if(title.textContent!=="總金額 "+txt)title.textContent="總金額 "+txt;
      let tn=null;for(const n of node.childNodes)if(n.nodeType===3)tn=n;
      if(tn){if(tn.nodeValue!==txt)tn.nodeValue=txt;}else node.appendChild(document.createTextNode(txt));}
    else if(node.textContent!==txt)node.textContent=txt;
    if(tl){if(node.getAttribute("textLength")!==String(tl))node.setAttribute("textLength",tl);
      if(node.getAttribute("lengthAdjust")!=="spacingAndGlyphs")node.setAttribute("lengthAdjust","spacingAndGlyphs");}
    else if(node.hasAttribute("textLength")){node.removeAttribute("textLength");node.removeAttribute("lengthAdjust");}};
  setTxt(cashEl,cashTxt,[...cashTxt].length*9>24?24:0);
  const incTxt=fmt(num(s&&s.dayIncome))+" 元";
  setTxt(incEl,incTxt,[...incTxt].length>13?106:0);
  if(dateEl){const c=clockNorm(G.hour,G.minute);
    const dt=`${clamp(Math.trunc(num(G.month,1)),1,12)} 月   第 ${clamp(Math.trunc(num(G.day,1)),1,4)} 週   ${c.hour} 時   ${c.minute} 分`;
    if(dateEl.textContent!==dt)dateEl.textContent=dt;}
  const repX=String(Math.round(STORE_X+496+184*_rep/100));
  if(repEl.getAttribute("x")!==repX)repEl.setAttribute("x",repX);
  if(repEl.getAttribute("data-rep")!==String(Math.round(_rep)))repEl.setAttribute("data-rep",Math.round(_rep));
  const rt=repEl._title182!==undefined?repEl._title182:(repEl._title182=repEl.querySelector&&repEl.querySelector("title"));
  if(rt&&rt.textContent!=="商譽 "+Math.round(_rep))rt.textContent="商譽 "+Math.round(_rep);
  window.__perf177.chromeFast++;return;
 }
}
el._v177sig=_sig;
}catch(e){}
const html=chromeSVG(s);
if(html!==_chromeKey||(html===""?el.innerHTML!=="":el.innerHTML!==_chromeDom)){window.__perf177.chromeFull++;const _act=document.activeElement,_tid=_act&&el.contains(_act)&&_act.dataset?_act.dataset.toolId:null;_reuseImages(el,html);_chromeKey=html;_chromeDom=el.innerHTML;if(_tid){const _n=el.querySelector(`[data-tool-id="${_tid}"]`);if(_n)_n.focus({preventScroll:true});else if(window._toolFocused){const _n3=el.querySelector(`[data-tool-id="${_toolRoving}"]`);if(_n3)_n3.focus({preventScroll:true});}}else if(window._toolFocused&&(!document.activeElement||document.activeElement===document.body)){const _n2=el.querySelector(`[data-tool-id="${_toolRoving}"]`);if(_n2)_n2.focus({preventScroll:true});}}}
/*v161 牆面大門:顧客/店員經(6,-1)->(6,0)進出;移除v160屏風半透明適配,屏風恢復原版不透明最上層(0x4521bc)。_wallDoorLane161僅供DOM標記/驗證,不改繪製順序*/function _wallDoorLane161(o){if(!o||(o.kind!=="customer"&&o.kind!=="staff"))return false;const x=strictCoord(o.x),y=strictCoord(o.y);if(x==null||y==null)return false;return x>=3.99&&x<=7.01&&y>=-2.01&&y<=0.51;}if(typeof globalThis!=="undefined")globalThis._wallDoorLane161=_wallDoorLane161;function draw(){const _paused=typeof G!=="undefined"&&G&&(!(num(G.speed)>0)||(typeof layoutMode!=="undefined"&&layoutMode));const now=_paused?(draw._animNow||0):(draw._animNow=performance.now()/1000);/*v159 D21 暫停/配置時合成人物fallback動畫凍結:舊personSVG以performance.now擺動,時間停止仍走路擺動與sim不同步*/try{const _se=typeof document!=="undefined"?document.getElementById("stretchImg"):null;if(_se&&typeof city49AttachMinimapDrag==="function")city49AttachMinimapDrag(_se);}catch(e){}/*v146 city18 縮小圖拖曳掛載*/{/*v174-a 作用中子窗裁至 client 區（商店 47 49 705 477=子工具列44+場景433；城市 0 93 800 485），配置模式維持 47 93 705 433，setup 全舞台*/const _play174=typeof G!=="undefined"&&G&&G.phase==="play"&&Array.isArray(G.stores)&&G.stores.length;const _vb=(typeof layoutMode!=="undefined"&&layoutMode&&typeof viewMode!=="undefined"&&viewMode==="store"&&_play174)?"47 93 705 433":(_play174&&!(typeof layoutMode!=="undefined"&&layoutMode))?((typeof viewMode!=="undefined"&&viewMode==="city")?"0 93 800 485":"47 49 705 477"):"0 0 800 600";if(cv.getAttribute("viewBox")!==_vb)cv.setAttribute("viewBox",_vb);}
let staticOut=`<rect width="${VW}" height="${VH}" fill="#ababab" data-mdi-workspace="clAppWorkSpace"/>`/*v174-a 工作區色依原版截圖實測 #ababab（clAppWorkSpace 系統色）*/,dynOut="";if(typeof G==="undefined"||!G||!Array.isArray(G.stores)||!G.stores.length){const _menuArr=(typeof ORIG!=="undefined"&&ORIG&&Array.isArray(ORIG.menu))?ORIG.menu:[],_csmajLoaded=_menuArr.slice(0,29).filter(v=>validAssetSrc(v)).length;const _pg=(typeof csmajPage!=="undefined"&&Number.isInteger(csmajPage)&&csmajPage>=0&&csmajPage<=3)?csmajPage:1;const _hv=(typeof csmajHover!=="undefined"&&Number.isInteger(csmajHover))?csmajHover:0;const _dn=(typeof csmajDown!=="undefined"&&Number.isInteger(csmajDown))?csmajDown:-1;const _panelIdx=(typeof csmajImgIdx==="function")?csmajImgIdx(_pg,_dn>=0?_dn:_hv,_dn>=0):7;const _panelSrc=_panelIdx>=0?origSrc("menu",_panelIdx):null;const _pgName=(typeof CSMAJ_PAGES!=="undefined"&&CSMAJ_PAGES[_pg])?CSMAJ_PAGES[_pg].name:"難度";const _itemLabel=(typeof CSMAJ_PAGES!=="undefined"&&CSMAJ_PAGES[_pg]&&CSMAJ_PAGES[_pg].labels[_dn>=0?_dn:_hv])||"猴子玩的";const titleKey=safeKey(["csmaj-first",assetGen('bg','menu'),origSrc("bg")?assetSig([origSrc("bg")]):0,_csmajLoaded,assetSig(_menuArr.slice(0,29)),_pg,_hv,_dn,_panelIdx]);if(_staticKey!==titleKey||!document.getElementById("dyn")){_chromeKey="";const _bands=(typeof CSMAJ_PAGES!=="undefined"&&CSMAJ_PAGES[_pg]&&typeof CSMAJ_BANDS!=="undefined")?CSMAJ_PAGES[_pg].bands.map((b,i)=>`<rect x="390" y="${CSMAJ_BANDS[b][0]}" width="149" height="${CSMAJ_BANDS[b][1]-CSMAJ_BANDS[b][0]+1}" fill="rgba(0,0,0,0)" data-csmaj-hot="${i}" data-csmaj-band="${b+1}" role="button" tabindex="${i===_hv?0:-1}" aria-label="${esc(CSMAJ_PAGES[_pg].labels[i])}" style="cursor:pointer"><title>${esc(CSMAJ_PAGES[_pg].labels[i])}</title></rect>`).join(""):"";cv.innerHTML=staticOut+(origSrc("bg")?`<image href="${esc(origSrc("bg"))}" width="800" height="600" aria-hidden="true" data-csmaj="0" data-csmaj-loaded="${_csmajLoaded}/29" data-mdi="TMajorForm" data-orig-size="800x600" onerror="this.onerror=null;this.remove()"/>`:`<text data-adapt="HTML適配:csmaj#0缺失時文字代替,非原版素材" x="400" y="300" font-size="40" text-anchor="middle" fill="#44566b">便利商店精裝版</text>`)
+(_panelSrc?`<image href="${esc(_panelSrc)}" x="170" y="161" width="413" height="411" aria-hidden="true" data-csmaj-panel="${_panelIdx}" data-csmaj-page="${_pg}" data-csmaj-hover="${_hv}" data-csmaj-down="${_dn}" data-csmaj-blit="170,161,413,411" onerror="this.onerror=null;this.remove()"/>`:`<text data-adapt="HTML適配:csmaj面板缺失時文字代替,非原版素材" x="464" y="380" font-size="24" text-anchor="middle" fill="#8a1414">${esc(_pgName)}：${esc(_itemLabel)}</text>`)
+'<g id="dyn" data-mdi-layer="csmaj-hot">'+_bands+'</g>';_staticKey=titleKey;if(cv.dataset.view!=="csmaj")cv.dataset.view="csmaj";const _al=_pgName+"："+_itemLabel+"（點紅箱選擇，方向鍵選擇，Enter確定，Esc回主選單）";if(cv.getAttribute("aria-label")!==_al)cv.setAttribute("aria-label",_al);}
return;}
const s=(typeof store==="function"?store():null)||{},_chains=(typeof CHAINS!=="undefined"&&Array.isArray(CHAINS))?CHAINS:[],chain=_chains[clamp(Math.trunc(num(G.chain)),0,Math.max(0,_chains.length-1))]||{orig:0};if(viewMode==="city"){const _sp=G._specialSelect;const key=safeKey(["city49-v102d-meta",typeof city49View!=="undefined"?[city49View.scrollX,city49View.scrollY,city49View._minimapVer||0]:null,G.stores.length,G.active,(Array.isArray(G.stores)?G.stores:[]).map(st=>st?[st.cf,st.name]:null),typeof city49Diffs==="function"?city49Diffs():[],G.chain,G.cfMap||1,cityNight(),clockNorm(G.hour,0).hour,G.dayNight===false?0:1,assetGen('cscon','csconNight'),assetSig(ORIG.cscon),assetSig(ORIG.csconNight),assetSig(typeof CSCON_W!=="undefined"?CSCON_W:[]),assetSig(typeof CSCON_H!=="undefined"?CSCON_H:[]),_objHash182(typeof CSCON_NIGHT_SIZE!=="undefined"?CSCON_NIGHT_SIZE:null),assetSig(typeof CSCON_META_DAY!=="undefined"&&Array.isArray(CSCON_META_DAY)?CSCON_META_DAY:[]),_objHash182(typeof CSCON_META_NIGHT_DIFF!=="undefined"?CSCON_META_NIGHT_DIFF:null),/*v182靜態鍵雜湊*/_sp?[_sp.type,_sp.sub,_sp.name]:null,_cityTilesHash182(cityTiles),/*v182:城市鍵逐格雜湊取代23欄位map+JSON*/_chains.map(c=>c?[c.name,c.orig]:null),_objHash182(typeof CF_TYPE_INFO!=="undefined"?CF_TYPE_INFO:null),cfCellSig(cf49Cells)]);if(key!==_staticKey||!document.getElementById("dyn")||!document.getElementById("chrome")||!document.getElementById("cityHoverFrame")){const _html=staticOut+citySVG(now)+'<g id="dyn"></g><g id="chrome"></g>';cv.innerHTML=_html;_chromeKey="";_dynKey="";_staticKey=key;}
{const _hf=document.getElementById("cityHoverFrame");if(_hf&&typeof city49View!=="undefined"&&typeof city49FrameSVG==="function"&&typeof city49ClampScroll==="function"){const _sc=city49ClampScroll(VW,VH-93-22,false);let _fr="";if(city49View.hover)_fr+=city49FrameSVG(city49View.hover,_sc.x,_sc.y,1,false);if(city49View.sel)_fr+=city49FrameSVG(city49View.sel,_sc.x,_sc.y,1,true);if(_hf.innerHTML!==_fr)_hf.innerHTML=_fr;}}{const _ib=document.getElementById("cityInfoBand");if(_ib&&typeof city49InfoBandSVG==="function"){const _ih=city49InfoBandSVG();if(_ib.innerHTML!==_ih)_ib.innerHTML=_ih;}}if(typeof city49PaintMinimaps==="function"&&_hasMinimap182())city49PaintMinimaps(document);if(cv.dataset.view!==viewMode)cv.dataset.view=viewMode;if(cv.dataset.layout)cv.dataset.layout="";if(cv.getAttribute("aria-label")!=="城市鳥瞰圖，拖曳捲動，Alt+方向鍵移格查地物，[ ] 選店、Enter 切換，點自己的店回店內")cv.setAttribute("aria-label","城市鳥瞰圖，拖曳捲動，Alt+方向鍵移格查地物，[ ] 選店、Enter 切換，點自己的店回店內");if(typeof city49AttachStage==="function")city49AttachStage();setChrome(s);return;}
const _dw=Number.isInteger(s.w)&&s.w>=1&&s.w<=20?s.w:10,_dh=Number.isInteger(s.h)&&s.h>=1&&s.h<=20?s.h:6;const _gcap=_dw*_dh,_gslice=a=>Array.isArray(a)?[a.length,_arrHash182(a,_gcap)]:[0,0]/*v182:grid雜湊取代切片JSON*/,_fsKey=strictInt(s.floorStyle),_origKey=strictInt(chain.orig);const key=safeKey([s.size,_dw,_dh,_fsKey,_origKey!=null&&_origKey>=0&&_origKey<=4?_origKey:0,_gslice(s.grid),_gslice(s.gridDir),_gslice(s.gridKind),_gslice(s.gridSprite),assetGen('wall','floor','btn'),assetSig(ORIG.wall),assetSig(ORIG.floor),origSrc("btn",166)?_srcKey(origSrc("btn",166)):0,_imgFailGen,layoutMode,layoutBrush,typeof layoutFurnIdx!=="undefined"?layoutFurnIdx:0,typeof layoutDeleteMode!=="undefined"&&layoutDeleteMode?1:0,typeof floorColor!=="undefined"?floorColor:""]);if(key!==_staticKey||!document.getElementById("dyn")||!document.getElementById("chrome")){staticOut+=((!layoutMode&&_btnSrc(166))?`<image href="${esc(_btnSrc(166))}" width="${VW}" height="${VH}" preserveAspectRatio="xMidYMid slice" pointer-events="none" aria-hidden="true" data-csbtn-cover="166" data-base-key="btn166_${_srcKey(_btnSrc(166))}" onerror="_baseImgError(this)" data-adapt="HTML適配:166以cover等比裁切填滿800x600舞台黑邊,非原版拉伸;原版166以705x433 1:1填滿TInStore client(0x446c20 StretchBlt src=dest),前景705x433與命中座標不動"/>`:"")+storeBaseSVG(s,chain);cv.innerHTML=staticOut+'<g id="dyn"></g><g id="chrome"></g>';_chromeKey="";_dynKey="";_staticKey=key;}
if(cv.dataset.view!==viewMode)cv.dataset.view=viewMode;const _sl="商店內部舞台。城市鳥瞰時為城市街道圖；配置模式方向鍵移格、Enter擺放或刪除、R旋轉。狀態摘要見舞台說明";if(cv.getAttribute("aria-label")!==_sl)cv.setAttribute("aria-label",_sl);const _lay=layoutMode?"1":"";if(cv.dataset.layout!==_lay)cv.dataset.layout=_lay;const _arson165=!layoutMode&&Array.isArray(s.attackFlags)&&strictInt(s.attackFlags[5])!=null&&Math.trunc(s.attackFlags[5])>=1;/*v165C 縱火旗標store+0x21f:門扇0x451699/人物0x451912跳過,前景火焰0x4520d8,屏風空0x4521bc*/const _segs182=[];let _segMark182=dynOut.length;
const _staffList182=!_arson165?_staffDrawList(s).slice(0,500):[];
if(!layoutMode&&!_arson165){dynOut+=doorSVG(s,chain,_staffList182);_segs182.push({k:"door",html:dynOut.slice(_segMark182)});}
const drawables=[];
const _offs163=layoutMode?null:_personOffsets163(s,_staffList182);
if(!layoutMode&&!_arson165)customerDrawList(_offs163).forEach(o=>drawables.push(o));
if(!layoutMode&&!_arson165)_staffList182.forEach(v=>{const xy=_staffXY(v);if(!xy)return;const _o=(_offs163&&_offs163.get(v))||{ox:0,oy:0};drawables.push({x:xy.x,y:xy.y,kind:"staff",v,ox:_o.ox,oy:_o.oy,slot:Number.isInteger(_o.slot)?_o.slot:-1});});/*v163 店員drawable x/y不含繪製偏移(比照顧客,0x451d84偏移只移貼圖不移z-order);偏移由_personOffsets163與顧客共用分配*/
const _rawShelves=(typeof shelfCells==="function"?shelfCells(s):null),_drawShelves=Array.isArray(_rawShelves)?_rawShelves:[];_drawShelves.slice(0,1000).forEach(cell=>{if(cell&&cellCoord(cell.x)!=null&&cellCoord(cell.y)!=null)drawables.push({x:+cell.x,y:+cell.y,kind:"shelf",cell});});const _cp0R=(typeof counterPos==="function")?counterPos(s):null,cp0=(_cp0R&&cellCoord(_cp0R.x)!=null&&cellCoord(_cp0R.y)!=null)?{x:+_cp0R.x,y:+_cp0R.y}:null;if(cp0&&!(Array.isArray(s.grid)&&s.grid[cp0.y*s.w+cp0.x]))drawables.push({x:cp0.x,y:cp0.y,kind:"checkout"});const _plates=[];const _sorted160=_sortDrawables182(drawables,layoutMode);/*v182預算排序鍵*/const _drawOne161=o=>{const _ent161=_wallDoorLane161(o);if(_ent161)dynOut+=`<g data-v161-wall-door="${o.kind}" data-cell="${Math.round(o.x)},${Math.round(o.y)}">`;if(o.kind==="customer")dynOut+=customerSVG(s,o.c,o.ox,o.oy,now);else if(o.kind==="staff")dynOut+=staffSVG(s,o.v,chain,now,_plates,o.ox||0,o.oy||0);else if(o.kind==="shelf")dynOut+=shelfSVG(s,layoutMode?{...o.cell,_layoutFull:true}:o.cell);else{const _cpR=(typeof counterPos==="function")?counterPos(s):null,cp=(_cpR&&cellCoord(_cpR.x)!=null&&cellCoord(_cpR.y)!=null)?{x:+_cpR.x,y:+_cpR.y}:null,meta=shelfMeta(0),_cd=cp?shelfDest(cp.x,cp.y,meta):null;if(cp&&_cd){dynOut+=((origSrc("cscs",0)&&!_cscsMissing.has("o0"))?`<image href="${esc(origSrc("cscs",0))}" x="${_cd.x}" y="${_cd.y}" width="${meta[0]}" height="${meta[1]}" data-cscs="0" data-cell="${cp.x},${cp.y}" data-fb="o" onerror="_checkoutImgError178(this)"/>`:(!_cscsMissing.has("f0")?`<image href="image/cscs/0.webp" x="${_cd.x}" y="${_cd.y}" width="${meta[0]}" height="${meta[1]}" data-cscs="0" data-cell="${cp.x},${cp.y}" data-fb="f" onerror="_checkoutImgError178(this)"/>`:`<use data-adapt="HTML適配:收銀台合成代替符號,非原版素材(cscs#0原圖優先)" href="#checkout" transform="translate(${iso(s,cp.x,cp.y).x},${iso(s,cp.x,cp.y).y+32}) scale(.62)"/>`));}}if(_ent161)dynOut+="</g>";};_sorted160.forEach(o=>{const _st182=dynOut.length;_drawOne161(o);_segs182.push({k:_segKey182(o),html:dynOut.slice(_st182)});});
_segMark182=dynOut.length;dynOut+=_staffPlatesHTML(_plates);_segs182.push({k:"plates",html:dynOut.slice(_segMark182)});_segMark182=dynOut.length;if(_arson165){if(!draw._flame165||draw._flame165.s!==s||draw._flame165.h!==_dh){const _seenF=new Set(),_posF=[];let _guardF=0;while(_posF.length<10&&_guardF++<500){const _a=Math.floor(Math.random()*10),_b=Math.floor(Math.random()*Math.max(1,_dh)),_k=_a+","+_b;if(_seenF.has(_k))continue;_seenF.add(_k);_posF.push([_a,_b]);}draw._flame165={s,h:_dh,pos:_posF};}/*v165C 火焰10處不重複a=rand%10,b=rand%h(0x4481c0),dest(338+32a-32b,95+16a+16b)28x28,幀csbtn167/168隨機(0x4520e8-0x4521b3,表面0x438479/0x4384b4);JS位置快取與120ms換幀節流為HTML適配*/const _fb165=Math.floor(Date.now()/120);draw._flame165.pos.forEach(([a,b],i)=>{const _fi=167+(((_fb165+i*7)%2+2)%2),_fs=_btnSrc(_fi)||("image/csbtn/"+_fi+".webp");dynOut+=`<image href="${esc(_fs)}" x="${STORE_X+338+32*a-32*b}" y="${STORE_Y+95+16*a+16*b}" width="28" height="28" data-csbtn="${_fi}" data-arson-flame="${a},${b}" onerror="this.onerror=null;this.remove()"/>`;});}_segs182.push({k:"arson",html:dynOut.slice(_segMark182)});_segMark182=dynOut.length;/*v160 屏風半透明修正:所有人物(含入口車道)先繪、屏風後繪,還原原版0x4521bc最上層順序*/{const _drWait=_arson165?false:(()=>{try{return _staffList182.some(v=>{const k=_shiftKind(v);return k==="inWait"||k==="outWait";});}catch(e){return false;}})(),_dr=_drWait?95:94,_drSrc=_btnSrc(_dr)||("image/csbtn/"+_dr+".webp");/*v155 C06/C07/C08 更衣屏風lpDressing0x635464:csbtn94空 rect(0,0,50,75)0x6320cc/95掛衣 rect(50,0,100,75)0x6320dc,100x75 surface載入0x43e287/0x43e331/0x43e365,dest(584,320)0x4521f9/0x483a2a/0x50423a,切換store+0x2ff!=0&&+0x21f==0→95(0x4521bc,語意partial以交班wait對映);移除無證據火災守衛(s.fire等全域無寫入點);ORIG未載時直接路徑fallback同cscs*/dynOut+=`<image onerror="this.onerror=null;this.remove()" href="${esc(_drSrc)}" x="${STORE_X+584}" y="${STORE_Y+320}" width="50" height="75" opacity="1" data-csbtn="${_dr}" data-dressing="${_dr===95?"wait":"empty"}" data-v161-layer="screen-top-original-order" data-screen-fade="0" data-adapt="v161 屏風原版不透明最上層0x4521bc(人物在屏風之後);移除v160半透明適配,顧客改經牆面大門不再經屏風" role="img" aria-label="員工更衣屏風${_dr===95?"（店員更衣中）":""}" ><title>員工更衣屏風${_dr===95?"（店員更衣中）":""}</title></image>`;}/*v160 HTML適配屏風半透明:重疊時opacity0.35+180ms transition避免閃爍,無重疊恢復1(見_screenFade160註解)*/
_segs182.push({k:"screen",html:dynOut.slice(_segMark182)});_segMark182=dynOut.length;if(layoutMode&&typeof hoverCell!=="undefined"&&hoverCell&&Number.isInteger(hoverCell.x)&&Number.isInteger(hoverCell.y)&&hoverCell.x>=0&&hoverCell.y>=0&&hoverCell.x<_dw&&hoverCell.y<_dh){const hp=iso(s,hoverCell.x,hoverCell.y),brush=(typeof CATS!=="undefined"&&CATS&&Object.hasOwn(CATS,layoutBrush))?layoutBrush:"dry";const dirN=dirNorm(typeof layoutDir!=="undefined"?layoutDir:2);const _bk=typeof BRUSH_KIND!=="undefined"?BRUSH_KIND[brush]:null,_hk=typeof layoutFurnIdx!=="undefined"&&validShelfKind(layoutFurnIdx)?layoutFurnIdx:(validShelfKind(_bk)?_bk:null);const _hcat=(_hk!=null&&typeof KIND_CAT!=="undefined"&&KIND_CAT[_hk])||brush;const _run165=_hk===6?1:Math.max(1,(typeof layoutSizeFor==="function"?layoutSizeFor(_hk):0)+1),_vec165=[[1,0],[0,-1],[1,0],[0,-1]][dirN];const _cells=_hk===6?[[0,0],[0,1],[1,0],[1,1]]:Array.from({length:_run165},(_,i)=>[_vec165[0]*i,_vec165[1]*i]);/*v165C 連排軸垂直朝向:dir0/2沿+x,dir1/3沿-y(預設配置sprite遞增方向與shelfRunInfo一致;原版footprint0x445990),舊擺放沿朝向延伸錯誤*/const _cellState=_cells.map(([ox,oy])=>{const gx=hoverCell.x+ox,gy=hoverCell.y+oy;const inB=gx>=0&&gy>=0&&gx<_dw&&gy<_dh;const occ=inB&&Array.isArray(s.grid)&&!!s.grid[gy*(Number.isInteger(s.w)&&s.w>0?s.w:_dw)+gx];const blk=(gy===1&&(gx===7||gx===8))||(gy===0&&(gx===5||gx===6));return{gx,gy,inB,occ,blk,ok:inB&&!occ&&!blk};});const _cellsOk=_cellState.every(c=>c.ok),_cost=_hk!=null&&SHELVES27[_hk]?num(SHELVES27[_hk][1])*_cells.length:0,_afford=num(G.cash)>=_cost,_allOk=_cellsOk&&_afford;const occupied=_cellState[0].occ,blocked=_cellState[0].blk;for(const c of _cellState){if(!c.inB)continue;const pp=iso(s,c.gx,c.gy);dynOut+=`<polygon points="${pp.x},${pp.y} ${pp.x+32},${pp.y+16} ${pp.x},${pp.y+32} ${pp.x-32},${pp.y+16}" fill="${_allOk?"rgba(255,220,0,.45)":"rgba(255,0,0,.35)"}" stroke="#fff" stroke-width="2"/>`;}
if(_allOk){if(_hk===6){dynOut+=[[1,0,46],[0,1,44],[1,1,45]].map(([ox,oy,sp])=>shelfSVG(s,{cat:_hcat,kind:6,x:hoverCell.x+ox,y:hoverCell.y+oy,dir:dirN,sprite:sp,_layoutFull:true},.55)).join("")+dirArrowSVG(s,hoverCell.x,hoverCell.y,dirN);/*v165C 冷藏櫃預覽滿狀態44-46(原版預覽state=2,0x465fb2),舊cell未定義致draw拋錯*/}
else{const _lt165=kindTable(_hk),_lf165=KIND_F[_hk]||[0,1,1],_lseg165=Math.max(0,_lf165[0]-(_run165-1)),_lidx165=(_lf165[1]?(_lf165[2]?3:1)*dirN:0)+12*_lseg165,_lsp165=_lt165?_lt165[Math.min(_lt165.length-1,Math.max(0,_lidx165))]:null;dynOut+=_cells.map(([ox,oy],i)=>shelfSVG(s,{cat:_hcat,kind:_hk,x:hoverCell.x+ox,y:hoverCell.y+oy,dir:dirN,sprite:Number.isInteger(_lsp165)?_lsp165+i:null,_layoutFull:true},.55)).join("")+(_hk!==0?dirArrowSVG(s,hoverCell.x,hoverCell.y,dirN):"");}}/*v165C 配置預覽逐格繪連排每片(anchor+pos)且滿狀態,舊版只繪錨格一片*/
const _label=_cellsOk&&!_afford?`資金不足（需 ${fmt(_cost)} 元）`:_hk===6&&!_cellsOk?"平台式冷藏櫃 2×2 放不下/被佔據":blocked?"門口/收銀台":occupied?existingShelfName(s,hoverCell.x,hoverCell.y):(typeof layoutFurnIdx!=="undefined"&&validShelfKind(layoutFurnIdx)?(Array.isArray(SHELVES27[layoutFurnIdx])&&typeof SHELVES27[layoutFurnIdx][0]==="string"?SHELVES27[layoutFurnIdx][0]:"貨架")+(layoutFurnIdx===6?" 2×2":(layoutFurnIdx===2||layoutFurnIdx===3)?" 方向整組":""):(CATS[brush]&&typeof CATS[brush].name==="string"?CATS[brush].name:"貨架"))+" "+((typeof LAYOUT_DIRS!=="undefined"&&Array.isArray(LAYOUT_DIRS)&&typeof LAYOUT_DIRS[dirN]==="string")?LAYOUT_DIRS[dirN]:"");const _lw=Math.min(200,Math.max(52,cityLabelWidth(_label)*1.15));let _ly=clamp(hp.y-8,STORE_Y+16,STORE_Y+433-8);try{const _lb=document.getElementById("layoutBar"),_sr=cv.getBoundingClientRect();if(_lb&&_sr.width>0){const _lr=_lb.getBoundingClientRect();if(_lr.width>0&&_lr.left<_sr.right&&_lr.right>_sr.left&&_lr.top>_sr.top&&_lr.top<_sr.bottom){const _topStage=(_lr.top-_sr.top)*600/_sr.height;if(_topStage>170)_ly=Math.min(_ly,_topStage-10);}}}catch(_){}
dynOut+=`<text x="${clamp(hp.x,STORE_X+_lw/2+2,STORE_X+705-_lw/2-2)}" y="${_ly}" font-size="13" font-weight="bold" text-anchor="middle" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke"${cityLabelWidth(_label)*1.15>200?' textLength="196" lengthAdjust="spacingAndGlyphs"':""}>${esc(_label)}</text>`;}
_segs182.push({k:"layout",html:dynOut.slice(_segMark182)});_segMark182=dynOut.length;const _nowMs=performance.now(),_rmLife=_reducedMotion182()?4000:1600;/*v182 mq快取*/floaters=layoutMode?[]:(Array.isArray(floaters)?floaters:[]).filter(f=>f&&Number.isFinite(+f.x)&&Number.isFinite(+f.y)&&Number.isFinite(+f.t)&&_nowMs-f.t<_rmLife&&_nowMs-f.t>=-1600);floaters.forEach(f=>{const _rm=_reducedMotion182(),age=_rm?0:clamp((performance.now()-f.t)/1600,0,1);const _ft=String(f.text??""),_fwRaw=[..._ft].length*11+8,fw2=Math.min(697,_fwRaw);dynOut+=`<text aria-hidden="true" x="${clamp(f.x,STORE_X+fw2/2+2,STORE_X+705-fw2/2-2)}" y="${clamp(f.y-age*48,STORE_Y+18,STORE_Y+433-6)}" font-size="18" font-weight="900" text-anchor="middle" fill="#0a7a42" stroke="#fff" stroke-width="3" paint-order="stroke" opacity="${1-age}"${_fwRaw>697?' textLength="689" lengthAdjust="spacingAndGlyphs"':""}>${esc(_ft)}</text>`;});_segs182.push({k:"floaters",html:dynOut.slice(_segMark182)});
const dyn=document.getElementById("dyn");
if(dyn&&(dynOut!==_dynKey||!dyn.firstChild)){
 /*v182:分段節點池優先,失敗退回全量morph*/
 if(!_dynSeg182(dyn,_segs182)){dyn._wrap182=null;dyn._segMap182=null;_reuseImages(dyn,`<g clip-path="url(#storeClip)">${dynOut}</g>`);}
 _dynKey=dynOut;}
if(typeof city49PaintMinimaps==="function"&&_hasMinimap182())city49PaintMinimaps(document);if(layoutMode){const _ch=document.getElementById("chrome");if(_ch&&_ch.innerHTML)_ch.innerHTML="";_chromeKey="";}else setChrome(s);}
function canvasGridPos(e){const s=typeof store==="function"?store():null;if(!s||!e||!Number.isInteger(s.w)||!Number.isInteger(s.h)||s.w<=0||s.h<=0||s.w>20||s.h>20)return null;const rect=cv.getBoundingClientRect();if(!(rect.width>0)||!(rect.height>0)||!Number.isFinite(rect.left)||!Number.isFinite(rect.top)||typeof e.clientX!=="number"||typeof e.clientY!=="number"||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return null;const{mx,my}=stagePoint(e,rect);const dx=(mx-(STORE_X+352))/32,dy=(my-(STORE_Y+107))/16;const gx=Math.floor((dx+dy)/2),gy=Math.floor((dy-dx)/2);if(gx<0||gy<0||gx>=s.w||gy>=s.h)return null;return{x:gx,y:gy};}
let _kbCell=null,_kbHover=false;cv.addEventListener("click",e=>{if(typeof G==="undefined"||!G||!Array.isArray(G.stores)||!G.stores.length)return;{const _r0=cv.getBoundingClientRect();if(_r0.width>0&&_r0.height>0&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){const{mx:_mx,my:_my}=stagePoint(e,_r0);const _open89=c=>{if(typeof openDfm89==="function")openDfm89(c);};if(Date.now()<_toolbarSuppressUntil){_toolbarSuppressUntil=0;return;}/*v154 D 最小化改由浮動框標題列鈕,不再切換另一子窗*/
if(_my>=5&&_my<45&&_mx>=5&&_mx<297&&(_mx-5)%42<40){const _i=Math.floor((_mx-5)/42);if(_mx<297){/*v152 D-14*/if((_i===1&&viewMode==="city")||(_i===0&&typeof window!=="undefined"&&window._stretchOpen))return;if(layoutMode&&_i>=2){msg("🧱 配置中不能開啟此表單，請先完成或取消配置。");return;}
if(_i===0){if(typeof showStretchForm==="function")showStretchForm();else _open89("TStretchForm");}
else if(_i===1){if(layoutMode)msg("🧱 配置中不能切換店面，請先完成或取消配置。");else{if(viewMode==="city"&&G._specialSelect)G._specialSelect=null;try{if(window.__mdi166&&window.__mdi166.snapshotActive)window.__mdi166.snapshotActive();}catch(e){}/*v182:切換當下快照*/viewMode=viewMode==="city"?"store":"city";msg(viewMode==="city"?"城市鳥瞰圖":"回到店內畫面。");renderAll();}}
else if(_i===4&&typeof openTabWindow==="function")openTabWindow("staff");else if(_i===5&&typeof openTabWindow==="function")openTabWindow("fin");else if(_i===6&&typeof openTabWindow==="function")openTabWindow("ads");/*v158 主工具列專家圖開功能浮動窗(原版表單由窗內openBar開啟)*/else _open89(["","","TStoreList","TSellCheck"][_i]);return;/*v147 C15人事/會計/傳播開功能表單*/}}
if(_my>=5&&_my<45&&_mx>=736&&_mx<776){if(layoutMode){msg("🧱 配置中不能離開，請先完成或取消配置。");return;}_open89("TFClose");return;}
if(_my>=4&&_my<24&&_mx>=382&&_mx<425){if(num(G.speed)>0){G._prevSpeed=G.speed;G.speed=0;msg("時間停止");}else{G.speed=[0.5,1,2,5].includes(num(G._prevSpeed))?num(G._prevSpeed):2;msg("時間恢復");}/*v145暫停切換0x450a98*/if(typeof renderTop==="function")renderTop();if(typeof syncSpeedAria==="function")syncSpeedAria();return;}
if(_my>=51&&_my<91&&_mx>=STORE_X+4&&_mx<STORE_X+4+4*44+40&&(_mx-STORE_X-4)%44<40){const _i=Math.floor((_mx-STORE_X-4)/44);if(_mx<STORE_X+4+_i*44+40){if(_i===0){if(layoutMode){msg("🧱 配置中不能切換停業，請先完成或取消配置。");return;}if(G.gameOver){msg("遊戲已結束。");return;}const _cs=store(),_now=(typeof absDay==="function"?absDay():0)*24+num(G.hour)+num(G.minute)/60;if(_cs&&num(_cs.closedUntil)>_now){_cs.closedUntil=0;msg("開店囉!呵呵呵~");}else if(_cs){_cs.closedUntil=_now+24*366;msg("不賣了啦!");}if(typeof renderAll==="function")renderAll();}
else if(_i===1){if(viewMode==="city"){msg("🗺️ 城市鳥瞰中不能重新配置，請先點自己的店回店內。");return;}let _b=document.querySelector("#btnLayout");if(!_b&&typeof openTabWindow==="function"){openTabWindow("ops");_b=document.querySelector("#btnLayout");}if(_b)_b.click();else msg("請至營運窗按「開始佈置／重新配置」。");/*v158 配置入口:營運窗未開先開窗再觸發*/}
else if(_i===2||_i===3){if(layoutMode){msg("🧱 配置中不能切換進貨，請先完成或取消配置。");return;}tab="stock";renderTab();}
else{if(layoutMode){msg("🧱 配置中不能出售店面，請先完成或取消配置。");return;}tab="branch";renderTab();const _b=document.querySelector("#btnSellStore");if(_b)_b.click();else showExpertSpeech("account",["您只剩這最後一間店了!","好好的撐下去吧!",""],{mode:0,force:true});}
return;}}}}
if(viewMode==="city"){if(layoutMode){msg("🧱 配置中不能切換店面，請先完成或取消配置。");return;}
if(typeof city49StageClick==="function"){city49StageClick(e);return;}
const rect=cv.getBoundingClientRect();if(!(rect.width>0)||!(rect.height>0)||!Number.isFinite(rect.left)||!Number.isFinite(rect.top)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;const{mx,my}=stagePoint(e,rect);if(mx<0||mx>VW||my<93||my>=VH-22)return;if(mx>=8&&mx<=208&&my>=VH-142&&my<=VH-42){const u=(mx-(8+CITY_CF_OX))/CITY_CF_HW,v=(my-(VH-142)-CITY_CF_OY-CITY_CF_HH)/CITY_CF_HH,r0=Math.round((u+v)/2),c0=Math.round((v-u)/2);const cfClickMap=new Map();(Array.isArray(cf49Cells)?cf49Cells:[]).forEach(c=>{if(!c)return;const r=strictInt(c.row),col=strictInt(c.col);if(r!=null&&col!=null&&r>=0&&r<=49&&col>=0&&col<=49)cfClickMap.set(r+","+col,{...c,row:r,col,sentinel:c.sentinel||r===49||col===49});});let cell=null,bestMetric=Infinity;for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const rr=r0+dr,cc=c0+dc;if(rr<0||rr>49||cc<0||cc>49)continue;const cand=cfClickMap.get(rr+","+cc)||(rr===49||cc===49?{row:rr,col:cc,typeId:rr===49&&cc===49?8:rr===49?(cc===0?10:7):(rr===0?9:6),spriteId:rr===49&&cc===49?8:rr===49?(cc===0?10:7):(rr===0?9:6),drawFlag:1,sentinel:true,bld:"城市邊緣",anchorRow:rr,anchorCol:cc}:null);if(!cand)continue;const metric=Math.abs(mx-(8+CITY_CF_OX+(rr-cc)*CITY_CF_HW))/CITY_CF_HW+Math.abs(my-(VH-142+CITY_CF_OY+(rr+cc)*CITY_CF_HH+CITY_CF_HH))/CITY_CF_HH;if(metric<bestMetric){bestMetric=metric;cell=cand;}}
if(cell&&bestMetric<=1){const cls=cityClass(cell),info=cityTypeInfo(cell.typeId),a=cityAnchor(cell,cell.row,cell.col,49,49);const _spI=strictInt(cell.spriteId),frame=info&&_spI!=null&&_spI!==3000?_spI-info.base:null;const exp=cityExpectedSprite(cell,cell.row,cell.col),spriteBad=exp!=null&&strictInt(cell.spriteId)!==exp;msg(cell.sentinel?"城市邊緣（沙地）：不可改建":`${cell.bld||cls.label}（${cls.label}）${cityHidden(cell)?"，建築延伸格":""}${cityRebuildableCls(cell,cls)&&!cityHidden(cell)?"，可改建":"，不可改建"}`);}
else msg("城市街道圖：點格可看地物，選地請點上方地塊。");return;}
if((mx>=216&&mx<=794&&my>=512&&my<=572)||(mx<216&&my>=VH-46))return;const tw=CITY_TW,th=CITY_TH,ox=CITY_OX,oy=CITY_OY;let gx=-1,gy=-1,bestScore=-Infinity,bestTile=null;const clickMap=new Map();(Array.isArray(cityTiles)?cityTiles:[]).slice(0,48).forEach((t,i)=>{const pos=cityTilePos(t||{},i);clickMap.set(pos.x+","+pos.y,{t:t||{},x:pos.x,y:pos.y});});[...clickMap.values()].forEach(o=>{const t=o.t,x=o.x,y=o.y,cx=ox+(x-y)*tw/2,cy=oy+(x+y)*th/2;const cls=cityClass(t),hidden=cityHidden(t);const anchorO=hidden?(()=>{const a=cityAnchor(t,x,y,5,7);return a.valid?clickMap.get(a.col+","+a.row):null;})():null;const fallbackDraw=hidden&&(!anchorO||cityHidden(anchorO.t)||cityTid(anchorO.t)!==cityTid(t));const info=cityTypeInfo(t.typeId),drawT=fallbackDraw?{...t,spriteId:info?info.base:t.spriteId,drawFlag:1,_fallbackDraw:true}:t,spc=csconSprite(drawT);const inDiamond=Math.abs(mx-cx)/(tw/2)+Math.abs(my-(cy+th/2))/(th/2)<=1;const{bw,bh}=spc.img?citySpriteSize(spc,tw):{bw:72,bh:76};const bottom=spc.img?(cls.flat?cy+th:cy+th/2+bw/4):cy+th,top=bottom-bh,progress=bh>0?clamp((my-top)/bh,0,1):0;const inBld=(!hidden||fallbackDraw)&&(!cls.flat||cls.hitBody||t.owner||(spc.img&&bh>th))&&my>=top&&my<=bottom&&Math.abs(mx-cx)<=bw/2*(0.55+0.45*progress);const label=(typeof t.owner==="string"&&t.owner.trim()==="player")?"你的店":(typeof t.owner==="string"&&t.owner.trim()?t.owner.trim():null)||(cls.flat?cls.label:(t.bld||t.type||cls.label));const labelW=Math.min(118,Math.max(44,cityLabelWidth(label+(t.rival?" ⚠"+t.rival:""))));const inLabel=(!hidden||fallbackDraw)&&my>=cy+th+1&&my<=cy+th+17&&Math.abs(mx-clamp(cx,labelW/2+2,VW-labelW/2-2))<=labelW/2;let tx=x,ty=y,target=t;if(hidden&&!fallbackDraw&&anchorO){tx=anchorO.x;ty=anchorO.y;target=anchorO.t;}
const layer=inLabel?2:inBld?1:0;const score=layer*10000+(tx+ty)*16+tx;if((inDiamond||inBld||inLabel)&&score>bestScore){bestScore=score;gx=tx;gy=ty;bestTile=target;}});if(gx>=0&&gy>=0){const t=bestTile||{};const idx=G.stores.findIndex(st=>st&&Array.isArray(st.tile)&&strictInt(st.tile[0])===gx&&strictInt(st.tile[1])===gy);if(idx>=0){if(G._specialSelect)G._specialSelect=null;if(typeof returnBaskets==="function")returnBaskets();layoutUndo=[];G.active=idx;customers=[];staffVis=[];try{if(window.__mdi166&&window.__mdi166.snapshotActive)window.__mdi166.snapshotActive();}catch(e){}viewMode="store";msg(`切換到 ${G.stores[idx].name||"分店"}`);renderAll();}
else{const cls=cityClass(t),tid=cityTid(t),rebuildable=cityRebuildableCls(t,cls)&&!cityHidden(t),info=cityTypeInfo(t.typeId),spc=csconSprite(cityHidden(t)?{...t,spriteId:info?info.base:t.spriteId,drawFlag:1}:t),a=cityAnchor(t,gx,gy,5,7);msg(`${t.icon||"🏪"} ${t.bld||t.type||cls.label}（${cls.label}）：${(typeof t.owner==="string"&&t.owner.trim())?"已佔據":rebuildable?"可改建":"不可改建"}${cls.key==="road"?"，道路不計地價/消費人口":`，地價 ${fmt(num(t.price))}元，消費人口 ${fmt(Math.round(num(t.pop)))}`}${(typeof t.owner==="string"&&t.owner.trim()&&t.owner.trim()!=="player")?`，是對手「${t.owner.trim()}」的店`:""}${t.rival?`，附近有${t.rival}`:""}`);}}
return;}
if(!layoutMode){const rect=cv.getBoundingClientRect();let best=null;if(rect.width>0&&rect.height>0&&Number.isFinite(rect.left)&&Number.isFinite(rect.top)&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){const{mx,my}=stagePoint(e,rect);const s0=store();let bestOrder=null;for(const o of customerDrawList()){const r=customerRect(s0,o.c,o.ox,o.oy);if(!rectHitAlpha(mx,my,r.x,r.y,r.w,r.h)&&!(r.bubble&&mx>=r.bubble.x&&mx<r.bubble.x+r.bubble.w&&my>=r.bubble.y&&my<r.bubble.y+r.bubble.h))continue;if(!bestOrder||drawableOrder(o,bestOrder,false)>=0){best=o.c;bestOrder=o;}}
if(best&&bestOrder){const sh=shelfHit(s0,mx,my);if(sh&&drawableOrder({x:sh.x,y:sh.y,kind:"shelf"},bestOrder,false)>0)best=null;if(best)for(const v of _staffDrawList(s0)){const xy=_staffXY(v);if(!xy||drawableOrder({x:xy.x,y:xy.y,kind:"staff"},bestOrder,false)<=0)continue;const _p=_staffPerson(v),_idx=strictInt(v.npcIdx)??(_p?strictInt(_p.npcIdx):null)??0;const _f=npcFrameSVG(_idx,strictInt(v.dir)??strictInt(v._face)??3,0,xy.x,xy.y,{});if(_f.w&&mx>=_f.dx&&mx<_f.dx+_f.w&&my>=_f.dy&&my<_f.dy+_f.h){best=null;break;}}}}
if(best&&!layoutMode){const origLines=["叉燒包，我最愛吃的叉燒包...。","有點餓了！","嘴巴有點兒饞…。","零食是我的生命！","還是喝茶好了，聽說咖啡喝多了，老得快呦！","我在減肥中，只能吃包子配果汁！","偶爾換換口味也不錯！","我還是喜歡純淨的感覺。"];const _csd=(g,fb)=>typeof csdText==="function"?csdText(g,fb,(best.seed||1)+53):fb;const _talk=(typeof csdTalk==="function"&&Number.isInteger(best.talkIdx))?csdTalk(best.talkIdx)/*v146 顧客13 talkIdx已於事件時重算,不再加seed偏移*/:null;const lines=_talk;/*v158 B 點顧客只顯示該顧客當下talkIdx台詞(原版人物窗0x4bacd8),移除心情隨機抽組句/隨機商品句;toast本身HTML適配,頭上不自創文字泡泡(原版頭上僅圖示149-153 0x451be3)*/showDemandList(best);/*v164 移除toast:原版無toast,台詞在人物窗泡泡框;舊先msg後開模態窗toast被蓋等於沒顯示*/return;}}
const s=store();let pos=canvasGridPos(e),hitCell=null;if(_kbCell&&layoutMode){pos={x:_kbCell.x,y:_kbCell.y};hitCell=null;_kbCell=null;}
else{const rect=cv.getBoundingClientRect();if(rect.width>0&&rect.height>0&&Number.isFinite(rect.left)&&Number.isFinite(rect.top)&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){const{mx,my}=stagePoint(e,rect);hitCell=shelfHit(s,mx,my);if(hitCell&&!layoutMode)pos={x:hitCell.x,y:hitCell.y};}}
if(layoutMode&&typeof layoutDeleteMode!=="undefined"&&layoutDeleteMode){const _dp=hitCell?{x:hitCell.x,y:hitCell.y}:pos;if(_dp){_kbCell={x:_dp.x,y:_dp.y};try{cv.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,clientX:e.clientX,clientY:e.clientY}));}finally{_kbCell=null;}}else msg("🗑️ 刪除模式：點店內貨架即可移除。");return;}
if(layoutMode&&hitCell&&Array.isArray(s.grid)&&s.grid[hitCell.y*s.w+hitCell.x]){msg(`這格已經有${existingShelfName(s,hitCell.x,hitCell.y)}了（第${hitCell.x+1}欄第${hitCell.y+1}列），可用刪除鈕或右鍵移除。`);return;}
if(!pos)return;const idx=pos.y*s.w+pos.x;if(layoutMode){if(!Array.isArray(s.grid)||s.grid.length!==s.w*s.h){const _old=Array.isArray(s.grid)?s.grid:[];s.grid=Array.from({length:s.w*s.h},(_,i)=>_old[i]&&CATS[_old[i]]?_old[i]:null);}
if(pos.y===1&&(pos.x===7||pos.x===8)){msg("這個地方不能放東西喲!\n要注意哦!\n喔~呵~呵~呵~!");return;}
if(s.grid[idx]){msg(`重疊到別的貨架了喲,\n您也真是的!\n喔~呵~呵~呵~!（第${pos.x+1}欄第${pos.y+1}列已有${existingShelfName(s,pos.x,pos.y)}，可用刪除鈕或右鍵移除）`);return;}
const _bk2=typeof BRUSH_KIND!=="undefined"?BRUSH_KIND[layoutBrush]:null,kind=typeof layoutFurnIdx!=="undefined"&&validShelfKind(layoutFurnIdx)?layoutFurnIdx:(validShelfKind(_bk2)?_bk2:10);if(kind===0||kind===1){msg("收銀台/煙酒櫃為固定配置，不可選購擺放。");return;}
const _fc=(typeof FURNITURE!=="undefined"&&Array.isArray(FURNITURE[kind]))?FURNITURE[kind][1]:null,brushCat=(typeof _fc==="string"&&Object.hasOwn(CATS,_fc))?_fc:(Object.hasOwn(CATS,layoutBrush)?layoutBrush:"dry");const dirN=dirNorm(typeof layoutDir!=="undefined"?layoutDir:2);if(kind===6){const _a6=44,cells6=/*v165C 平台冷藏櫃擺放滿狀態44起,舊cell TDZ未定義致點擊拋錯無法擺放*/[[0,0,3000],[0,1,_a6],[1,0,_a6+2],[1,1,_a6+1]],cost6=Math.max(0,num(Array.isArray(SHELVES27[6])?SHELVES27[6][1]:0))*4;if(pos.x+1>=s.w||pos.y+1>=s.h){msg("平台式冷藏櫃是 2×2，這裡放不下（需要右邊與下面各一格）。");return;}
const bad6=cells6.find(([ox,oy])=>{const gx=pos.x+ox,gy=pos.y+oy;return((gy===1&&(gx===7||gx===8))||(gy===0&&(gx===5||gx===6)))||s.grid[gy*s.w+gx];});if(bad6){msg(`平台式冷藏櫃 2×2 佔到的格子（第${pos.x+bad6[0]+1}欄第${pos.y+bad6[1]+1}列）已有貨架或為門口/收銀台，不能放。`);return;}
/* v144 L2 放下不查現金0x46bee0 */
layoutPushUndo(s,-cost6);layoutCashApply(s,-cost6);if(!Array.isArray(s.gridDir)||s.gridDir.length!==s.w*s.h)s.gridDir=Array.from({length:s.w*s.h},(_,i)=>[0,1,2,3].includes((s.gridDir||[])[i])?s.gridDir[i]:2);if(!Array.isArray(s.gridKind)||s.gridKind.length!==s.w*s.h)s.gridKind=Array.from({length:s.w*s.h},(_,i)=>validShelfKind((s.gridKind||[])[i])?s.gridKind[i]:-1);if(!Array.isArray(s.gridSprite)||s.gridSprite.length!==s.w*s.h)s.gridSprite=Array.from({length:s.w*s.h},(_,i)=>Number.isInteger((s.gridSprite||[])[i])&&((s.gridSprite[i]>=0&&s.gridSprite[i]<=586)||s.gridSprite[i]===3000)?s.gridSprite[i]:null);cells6.forEach(([ox,oy,sp])=>{const i=(pos.y+oy)*s.w+(pos.x+ox);s.grid[i]=brushCat;s.gridDir[i]=dirN;s.gridKind[i]=6;s.gridSprite[i]=sp;});s.layoutCost=layoutCostOf(s);restockAll(s);msg(`擺好了 平台式冷藏櫃 2×2（第${pos.x+1}欄第${pos.y+1}列起四格），花費 ${fmt(cost6)} 元。可用刪除鈕或右鍵點任一格整組移除。`);renderAll();return;}
const _run=(typeof layoutSizeFor==="function")?layoutSizeFor(kind)+1:1,_vec=[[1,0],[0,-1],[1,0],[0,-1]][dirN]/*v165C 連排延伸軸同hover預覽*/,_cells=Array.from({length:_run},(_,i)=>({x:pos.x+_vec[0]*i,y:pos.y+_vec[1]*i}));const _bad=_cells.find(c=>c.x<0||c.y<0||c.x>=s.w||c.y>=s.h||(c.y===1&&(c.x===7||c.x===8))||s.grid[c.y*s.w+c.x]);if(_bad){msg(_run>1?`連排${_run}格放不下（第${_bad.x+1}欄第${_bad.y+1}列已有貨架、為門口/收銀台或超出店面），可改選較小尺寸或換方向。`:"這裡不能放貨架。");return;}
const cost=Math.max(0,num(Array.isArray(SHELVES27[kind])?SHELVES27[kind][1]:0))*_run;/* v144 L2 同上 */
layoutPushUndo(s,-cost);layoutCashApply(s,-cost);_cells.forEach(c=>{s.grid[c.y*s.w+c.x]=brushCat;});if(!Array.isArray(s.gridDir)||s.gridDir.length!==s.w*s.h){const _od=Array.isArray(s.gridDir)?s.gridDir:[];s.gridDir=Array.from({length:s.w*s.h},(_,i)=>[0,1,2,3].includes(_od[i])?_od[i]:2);}_cells.forEach(c=>{s.gridDir[c.y*s.w+c.x]=dirN;});if(!Array.isArray(s.gridKind)||s.gridKind.length!==s.w*s.h){const _ok=Array.isArray(s.gridKind)?s.gridKind:[];s.gridKind=Array.from({length:s.w*s.h},(_,i)=>validShelfKind(_ok[i])?_ok[i]:-1);}
if(!Array.isArray(s.gridSprite)||s.gridSprite.length!==s.w*s.h){const _os=Array.isArray(s.gridSprite)?s.gridSprite:[];s.gridSprite=Array.from({length:s.w*s.h},(_,i)=>Number.isInteger(_os[i])&&((_os[i]>=0&&_os[i]<=586)||_os[i]===3000)?_os[i]:null);}
_cells.forEach(c=>{const _i=c.y*s.w+c.x;s.gridKind[_i]=kind;s.gridSprite[_i]=(KIND_F[kind]&&KIND_F[kind][2]===0)?kindSprite(kind,dirN,s):null;});s.layoutCost=layoutCostOf(s);restockAll(s);msg(`擺好了 ${SHELVES27[kind][0]}${_run>1?" 連排"+_run+"格":""}（方向${LAYOUT_DIRS[dirN]}，第${pos.x+1}欄第${pos.y+1}列），花費 ${fmt(cost)} 元（完成配置時結算）。`);renderAll();return;}
const cell=hitCell?hitCell.cat:(Array.isArray(s.grid)?s.grid[idx]:null);if(cell&&CATS[cell]){const _kindPids=(hitCell&&typeof validShelfKind==="function"&&validShelfKind(hitCell.kind)&&Array.isArray(SHELVES27[hitCell.kind])&&Array.isArray(SHELVES27[hitCell.kind][3]))?new Set(SHELVES27[hitCell.kind][3].map(id=>"p"+id)):null;const prods=PRODUCTS.filter(p=>_kindPids?_kindPids.has(p.id):p.cat===cell);msg(`${CATS[cell].icon} ${hitCell?existingShelfName(s,hitCell.x,hitCell.y):CATS[cell].name}（${CATS[cell].name}）：`+(prods.length?prods.map(p=>`${p.name} 架上${fmt(num((s.shelfStock||{})[p.id]))}/倉庫${fmt(num((G.warehouse||{})[p.id]))} 售價${fmt(num(priceOf(s,p)))}元`).join("、"):"服務櫃台（無上架商品）"));}});cv.addEventListener("contextmenu",e=>{e.preventDefault();if(!layoutMode||viewMode!=="store"||typeof G==="undefined"||!G||!Array.isArray(G.stores)||!G.stores.length)return;const s=store(),rect=cv.getBoundingClientRect();if(!s||!(rect.width>0)||!(rect.height>0)||!Number.isFinite(rect.left)||!Number.isFinite(rect.top)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;const{mx,my}=stagePoint(e,rect);const hitCell=_kbCell?null:shelfHit(s,mx,my),pos=_kbCell?{x:_kbCell.x,y:_kbCell.y}:(hitCell?{x:hitCell.x,y:hitCell.y}:canvasGridPos(e));if(_kbCell)_kbCell=null;if(!pos||!Number.isInteger(pos.x)||!Number.isInteger(pos.y)||pos.x<0||pos.y<0||pos.x>=s.w||pos.y>=s.h)return;const idx=pos.y*s.w+pos.x;if(Array.isArray(s.gridKind)&&(s.gridKind[idx]===0||s.gridKind[idx]===1)){msg("收銀台/煙酒櫃不可刪除。");return;}
if(Array.isArray(s.grid)&&s.grid[idx]){const kindAt=(x,y)=>(Array.isArray(s.gridKind)?s.gridKind:[])[y*s.w+x];let group=[idx];if(kindAt(pos.x,pos.y)===6){let bestGroup=null;for(const[ax,ay]of[[pos.x,pos.y],[pos.x-1,pos.y],[pos.x,pos.y-1],[pos.x-1,pos.y-1]]){if(ax<0||ay<0||ax+1>=s.w||ay+1>=s.h)continue;const g=[ay*s.w+ax,ay*s.w+ax+1,(ay+1)*s.w+ax,(ay+1)*s.w+ax+1].filter(i=>s.grid[i]&&kindAt(i%s.w,Math.floor(i/s.w))===6);const _anchored=g.length===4&&Array.isArray(s.gridSprite)&&s.gridSprite[g[0]]===3000;if(g.includes(idx)&&(_anchored||!bestGroup||(bestGroup.length<4&&g.length>bestGroup.length))){bestGroup=g;if(_anchored)break;}}
if(bestGroup&&bestGroup.length)group=bestGroup;}
const rmCost=group.reduce((a,i)=>a+Math.max(0,num(typeof shelfKindCost==="function"?shelfKindCost(kindAt(i%s.w,Math.floor(i/s.w)),s.grid[i]):0)),0),refund=Math.round(rmCost);layoutPushUndo(s,refund);layoutCashApply(s,refund);group.forEach(i=>{s.grid[i]=null;if(Array.isArray(s.gridDir)&&i<s.gridDir.length)s.gridDir[i]=2;if(Array.isArray(s.gridKind)&&i<s.gridKind.length)s.gridKind[i]=-1;if(Array.isArray(s.gridSprite)&&i<s.gridSprite.length)s.gridSprite[i]=null;});s.layoutCost=layoutCostOf(s);let _returned=0,_kept=0;if(G&&Array.isArray(PRODUCTS)){if(!s.shelfStock||typeof s.shelfStock!=="object"||Array.isArray(s.shelfStock))s.shelfStock={};if(!G.warehouse||typeof G.warehouse!=="object"||Array.isArray(G.warehouse))G.warehouse={};try{G.warehouseCap=warehouseCapCalc();}catch(e){}const _cap=Number.isFinite(+G.warehouseCap)&&+G.warehouseCap>0?Math.floor(+G.warehouseCap):0;let _free=Math.max(0,_cap-(typeof warehouseUsed==="function"?warehouseUsed():0));PRODUCTS.forEach(p=>{if(typeof isServiceProduct==="function"&&isServiceProduct(p))return;const cur=typeof stockQty==="function"?stockQty(s.shelfStock[p.id]):Math.max(0,Math.floor(+s.shelfStock[p.id])||0),cap=typeof shelfCap==="function"?shelfCap(s,p.id):0,excess=Math.max(0,cur-cap);if(!excess)return;const move=Math.min(excess,_free);if(move>0){s.shelfStock[p.id]=cur-move;G.warehouse[p.id]=(typeof stockQty==="function"?stockQty(G.warehouse[p.id]):Math.max(0,Math.floor(+G.warehouse[p.id])||0))+move;_free-=move;_returned+=move;}_kept+=excess-move;});}
msg((group.length>1?`移除平台式冷藏櫃 2×2 整組，回收 ${fmt(refund)} 元（可復原）。`:`移除貨架，回收 ${fmt(refund)} 元（可復原）。`)+(_returned?` 超額庫存 ${fmt(_returned)} 件已退回倉庫。`:"")+(_kept?` 倉庫已滿，${fmt(_kept)} 件暫留架上。`:""));renderAll();}});(function(){let _lpTimer=null,_lpStart=null,_lpId=null,_lpFired=false;const _stagePos=e=>{const r=cv.getBoundingClientRect();if(!(r.width>0)||!(r.height>0))return null;return{mx:(e.clientX-r.left)*800/r.width,my:(e.clientY-r.top)*600/r.height};};const _cancel=e=>{if(e&&_lpId!=null&&e.pointerId!==_lpId)return;if(_lpTimer){clearTimeout(_lpTimer);_lpTimer=null;}if(_lpFired){_toolbarSuppressUntil=Date.now()+600;_lpFired=false;}_lpStart=null;_lpId=null;};cv.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch"&&e.pointerType!=="pen")return;if(e.button!==0||_lpTimer)return;_lpFired=false;_lpId=e.pointerId;const p=_stagePos(e);if(!p)return;const hit=stageToolbarHit(p.mx,p.my);if(!hit){if(typeof layoutMode!=="undefined"&&layoutMode&&viewMode==="store"&&p.my>=93){_lpStart={...p,cx:e.clientX,cy:e.clientY};const _cx=e.clientX,_cy=e.clientY;_lpTimer=setTimeout(()=>{_lpTimer=null;_lpFired=true;_toolbarSuppressUntil=Date.now()+600;cv.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,clientX:_cx,clientY:_cy}));},550);}
return;}
_lpStart={...p,cx:e.clientX,cy:e.clientY};_lpTimer=setTimeout(()=>{msg(hit.label);_toolbarSuppressUntil=Date.now()+600;_lpTimer=null;_lpFired=true;},450);});cv.addEventListener("pointermove",e=>{if(!_lpStart||(_lpId!=null&&e.pointerId!==_lpId))return;const p=_stagePos(e);if(!p)return;if(Math.hypot(e.clientX-(_lpStart.cx??e.clientX),e.clientY-(_lpStart.cy??e.clientY))>10)_cancel();});["pointerup","pointercancel","pointerleave"].forEach(ev=>cv.addEventListener(ev,_cancel));cv.addEventListener("focusin",e=>{const t=e.target&&e.target.closest?e.target.closest("[data-tool-id]"):null;window._toolFocused=!!t;if(t)_toolRoving=t.dataset.toolId;});cv.addEventListener("focusout",e=>{if(!e.relatedTarget||!cv.contains(e.relatedTarget))window._toolFocused=false;});cv.addEventListener("keydown",e=>{if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;const t=e.target&&e.target.closest?e.target.closest("[data-tool-id]"):null;if(t&&["ArrowRight","ArrowLeft","ArrowUp","ArrowDown","Home","End"].includes(e.key)){const all=[...cv.querySelectorAll("[data-tool-id]")].filter(x=>x.getAttribute("data-tool-hidden")==null);let i=all.indexOf(t);if(e.key==="Home")i=0;else if(e.key==="End")i=all.length-1;else if(e.key==="ArrowRight"||e.key==="ArrowLeft")i=(i+(e.key==="ArrowRight"?1:-1)+all.length)%all.length;else{const id=t.dataset.toolId;let dest=null;if(e.key==="ArrowDown"&&id.startsWith("main"))dest="sub"+Math.min(4,+id.slice(4));else if(e.key==="ArrowDown"&&id==="pause")dest="sub2";else if(e.key==="ArrowDown"&&id==="leave")dest="sub4";else if(e.key==="ArrowUp"&&id==="pause")dest="main6";else if(e.key==="ArrowUp"&&id.startsWith("sub")){const _want=Math.min(6,+id.slice(3));dest=[0,1,2,3,4,5,6].filter(n=>all.some(x=>x.dataset.toolId==="main"+n)).sort((a,b)=>(Math.abs(a-_want)-Math.abs(b-_want))||(b-a))[0];dest=dest==null?null:"main"+dest;}
const di=dest?all.findIndex(x=>x.dataset.toolId===dest):-1;if(di<0)return;i=di;}
e.preventDefault();all.forEach(x=>x.setAttribute("tabindex",x===all[i]?"0":"-1"));if(all[i]){_toolRoving=all[i].dataset.toolId;all[i].focus({preventScroll:true});}return;}
if(!t||!["Enter"," "].includes(e.key))return;e.preventDefault();if(e.repeat)return;const id=t.dataset.toolId;let mx,my;if(id.startsWith("main")){const i=+id.slice(4);mx=5+i*42+20;my=25;}
else if(id==="leave"){mx=756;my=25;}
else if(id==="pause"){mx=403;my=17;}
else{const i=+id.slice(3);mx=STORE_X+4+i*44+20;my=71;}
const r=cv.getBoundingClientRect();cv.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,clientX:r.left+mx/800*r.width,clientY:r.top+my/600*r.height}));});})();cv.addEventListener("pointermove",e=>{if(e.pointerType==="mouse"||e.pointerType==="pen")_kbHover=false;if(!(layoutMode&&viewMode==="store")){hoverCell=null;return;}
const _s=typeof store==="function"?store():null,_r=cv.getBoundingClientRect();if(_s&&_r.width>0&&_r.height>0&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){const _sp165=stagePoint(e,_r),_hit=shelfHit(_s,_sp165.mx,_sp165.my);/*v165C 配置viewBox裁切47,93,705x433,hover命中須用stagePoint換算,舊800x600換算使貨架hover格偏移*/if(_hit&&Array.isArray(_s.grid)&&_s.grid[_hit.y*_s.w+_hit.x]){hoverCell={x:_hit.x,y:_hit.y};return;}}
hoverCell=canvasGridPos(e);});cv.addEventListener("pointerup",e=>{if((e.pointerType==="touch"||e.pointerType==="pen")&&!_kbHover)hoverCell=null;});cv.addEventListener("pointerleave",e=>{if(!_kbHover)hoverCell=null;});cv.addEventListener("pointercancel",e=>{if(!_kbHover)hoverCell=null;});document.addEventListener("keydown",e=>{if(!layoutMode||viewMode!=="store"||typeof G==="undefined"||!G||!Array.isArray(G.stores)||!G.stores.length)return;if(typeof document!=="undefined"&&document.querySelector&&document.querySelector("#overlay")&&document.querySelector("#overlay").style.display==="flex")return;if(/INPUT|SELECT|TEXTAREA/.test((e.target&&e.target.tagName)||"")||(e.target&&e.target.isContentEditable))return;const _key=typeof e.key==="string"?e.key:"";if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&!e.isComposing&&_key.toLowerCase()==="z"){e.preventDefault();layoutDoUndo(store());}
else if(_key.toLowerCase()==="r"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing&&!e.repeat){layoutDir=(dirNorm(layoutDir)+1)%4;msg("方向旋轉："+LAYOUT_DIRS[layoutDir]);renderAll();}
else if(["ArrowRight","ArrowLeft","ArrowDown","ArrowUp","Enter","Backspace","Delete"].includes(_key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing&&!(_key!=="ArrowRight"&&_key!=="ArrowLeft"&&_key!=="ArrowDown"&&_key!=="ArrowUp"&&e.repeat)){if(e.target&&e.target.closest&&e.target.closest("button,a,input,select,textarea,summary,[contenteditable],[role=button],[role=radio],[role=option],[role=tab]"))return;const _s=store();if(!_s||!Number.isInteger(_s.w)||!Number.isInteger(_s.h))return;const _hadHover=!!(hoverCell&&Number.isInteger(hoverCell.x)&&Number.isInteger(hoverCell.y));if(!_hadHover)hoverCell={x:0,y:0};e.preventDefault();_kbHover=true;if(!_hadHover&&!_key.startsWith("Arrow")){msg(`配置格：第1欄第1列（Enter${typeof layoutDeleteMode!=="undefined"&&layoutDeleteMode?"移除":"擺放"}、Backspace移除、R旋轉）`);renderAll();return;}
if(_key.startsWith("Arrow")){const _ox=hoverCell.x,_oy=hoverCell.y;hoverCell={x:clamp(hoverCell.x+(_key==="ArrowRight"?1:_key==="ArrowLeft"?-1:0),0,_s.w-1),y:clamp(hoverCell.y+(_key==="ArrowDown"?1:_key==="ArrowUp"?-1:0),0,_s.h-1)};if(!e.repeat&&(hoverCell.x!==_ox||hoverCell.y!==_oy||!_hadHover))msg(`配置格：第${hoverCell.x+1}欄第${hoverCell.y+1}列（Enter${typeof layoutDeleteMode!=="undefined"&&layoutDeleteMode?"移除":"擺放"}、Backspace移除、R旋轉）`);renderAll();return;}
const _p=iso(_s,hoverCell.x,hoverCell.y),_r=cv.getBoundingClientRect();if(!(_r.width>0)||!(_r.height>0))return;const _ev=new MouseEvent(_key==="Enter"&&!(typeof layoutDeleteMode!=="undefined"&&layoutDeleteMode)?"click":"contextmenu",{bubbles:true,cancelable:true,clientX:_r.left+_p.x/800*_r.width,clientY:_r.top+(_p.y+16)/600*_r.height});_kbCell={x:hoverCell.x,y:hoverCell.y};try{cv.dispatchEvent(_ev);}finally{_kbCell=null;}}});
/* v144.8 HTML適配:SVG image/blob在部分瀏覽器不渲染(公開版主畫面灰屏),將#stage內SVG image鏡像為HTML img絕對定位疊層;座標照原SVG x/y/w/h與viewBox換算,不改原版座標/素材 */
/* v144.9 HTML適配防閃爍:差分同步,不整批replaceChildren;鍵不含座標(移動人物重用節點只改left/top),未變不碰DOM,700ms定時器只在簽章變化時作用;SVG原圖與HTML層同圖疊加造成殘影,HTML層就緒後隱藏SVG image(保留DOM供點擊/資料) */
let _htmlLayerSig="";
let _htmlLayerGuard="",_htmlLayerGuardT=0;function _syncHtmlImgLayer(){try{if(window.__mdi167Busy)return;/*v178:非作用中暫切繪製期間不重繪作用中canvas*/const stage=document.getElementById("stage"),wrap=document.getElementById("stageWrap");if(!stage||!wrap)return;
 {/*v178:守衛改世代計數(字串相等原生比對),不再逐字FNV掃dyn字串*/
 const _dk=typeof _dynKey==="string"?_dynKey:"",_sk=typeof _staticKey==="string"?_staticKey:"";
 const _same178=_dk===_syncHtmlImgLayer._lastDk178&&_sk===_syncHtmlImgLayer._lastSk178;
 if(!_same178){_syncHtmlImgLayer._gen178=(_syncHtmlImgLayer._gen178||0)+1;
  _syncHtmlImgLayer._lastDk178=_dk;_syncHtmlImgLayer._lastSk178=_sk;}
 const _gr=(_syncHtmlImgLayer._rc177&&Date.now()-_syncHtmlImgLayer._rc177.t<500)?_syncHtmlImgLayer._rc177.sr:stage.getBoundingClientRect();
 const _gk=(_syncHtmlImgLayer._gen178||0)+":"+(stage.getAttribute("viewBox")||"")+":"+Math.round(_gr.left*2)+","+Math.round(_gr.top*2)+","+Math.round(_gr.width*2)+","+Math.round(_gr.height*2)+":"+(document.getElementById("htmlImgLayer")?1:0);
 const _gt=Date.now();if(_gk===_htmlLayerGuard&&_gt-_htmlLayerGuardT<650){window.__perf177.htmlSyncSkip++;return;}
 _htmlLayerGuard=_gk;_htmlLayerGuardT=_gt;window.__perf177.htmlSync++;}
let layer=document.getElementById("htmlImgLayer");
if(layer&&layer.tagName!=="CANVAS"){layer.remove();layer=null;}
if(!layer){layer=document.createElement("canvas");layer.id="htmlImgLayer";layer.setAttribute("aria-hidden","true");layer.style.cssText="position:absolute;display:block;pointer-events:none;overflow:hidden;z-index:5;contain:layout paint";wrap.style.position=wrap.style.position||"relative";wrap.appendChild(layer);}
/*v177效能:舞台矩形快取500ms(resize/pointerup失效),避免每幀getBoundingClientRect強制layout*/
let sr,wr;const _rc=_syncHtmlImgLayer._rc177;
if(_rc&&Date.now()-_rc.t<500&&_rc.iw===innerWidth&&_rc.ih===innerHeight&&_rc.par===layer.parentNode){sr=_rc.sr;wr=_rc.wr;}/*v178:canvas被搬入作用中窗body後以實際父層為定位基準*/
else{sr=stage.getBoundingClientRect();wr=(layer.parentNode||wrap).getBoundingClientRect();
 _syncHtmlImgLayer._rc177={t:Date.now(),iw:innerWidth,ih:innerHeight,par:layer.parentNode,sr:{left:sr.left,top:sr.top,width:sr.width,height:sr.height},wr:{left:wr.left,top:wr.top,width:wr.width,height:wr.height}};
 if(!_syncHtmlImgLayer._rcBound){_syncHtmlImgLayer._rcBound=true;
  const _inv=()=>{_syncHtmlImgLayer._rc177=null;};
  addEventListener("resize",_inv);addEventListener("pointerup",_inv,true);
  if(window.visualViewport)visualViewport.addEventListener("resize",_inv);}}
if(!sr.width||!sr.height)return;
const vb=(stage.getAttribute("viewBox")||"0 0 800 600").split(/\s+/).map(Number);
const vx=vb[0]||0,vy=vb[1]||0,vw=vb[2]||800,vh=vb[3]||600;
const scale=Math.min(sr.width/vw,sr.height/vh),ox=(sr.width-vw*scale)/2,oy=(sr.height-vh*scale)/2;
/*v177效能:stage CTM只取一次(舊版每圖取stage+image各一次getCTM強制layout);無transform祖先的圖免getCTM;祖先只走一趟同時取clip/opacity/chrome*/
let _sm=null,_smInv=null,_smTried=false;
const items=[];
const _ic=_syncHtmlImgLayer._ic177||(_syncHtmlImgLayer._ic177=new WeakMap());
/* v178:靜態層items快取(牆/地板/城市),靜態鍵未變時只掃dyn人物貨架圖 */
const _scKey178=(typeof _staticKey==="string"?_staticKey:"")+"|"+(stage.getAttribute("viewBox")||"");
const _sc178=_syncHtmlImgLayer._sc178;
const _useSc178=!!(_sc178&&_sc178.key===_scKey178);
stage.querySelectorAll(_useSc178?"#dyn image":"image").forEach(si=>{
 const href=si.getAttribute("href")||si.getAttribute("xlink:href");
 if(!href||href.startsWith("data:image/gif"))return;
 /*v177效能:靜態圖幾何快取(節點身分+href/座標驗證),命中免祖先走訪/clip查詢/getCTM*/
 const _ca=_ic.get(si);
 if(_ca&&_ca.href===href&&_ca.parent===si.parentNode&&
    _ca.ax===si.getAttribute("x")&&_ca.ay===si.getAttribute("y")&&
    _ca.aw===si.getAttribute("width")&&_ca.ah===si.getAttribute("height")){
   if(_ca.skip){if(si.style&&si.style.visibility!==_ca.vis)si.style.visibility=_ca.vis;return;}
   items.push({href,x:_ca.x,y:_ca.y,w:_ca.w,h:_ca.h,op:_ca.op,si,clip:_ca.clip,excl:_ca.excl,fit:_ca.fit,hh:_ca.hh,dyn:_ca.dyn});
   return;
 }
 let clip=null,op=1,inChrome=false,inDyn=false,hasT=si.hasAttribute("transform");
 for(let a=si.parentElement;a&&a!==stage;a=a.parentElement){
  if(a.id==="chrome")inChrome=true;
  if(a.id==="dyn")inDyn=true;
  if(a.hasAttribute&&a.hasAttribute("transform"))hasT=true;
  const ov=a.getAttribute&&a.getAttribute("opacity");
  if(ov!=null&&Number.isFinite(+ov))op*=Math.max(0,Math.min(1,+ov));
  if(!clip){const cp=a.getAttribute&&a.getAttribute("clip-path");
   const mm=cp&&cp.match(/url\(#([^)]+)\)/);
   if(mm){const ce=document.getElementById(mm[1]);const cr=ce&&ce.querySelector("rect");
    if(cr)clip={id:mm[1],x:parseFloat(cr.getAttribute("x"))||0,y:parseFloat(cr.getAttribute("y"))||0,w:parseFloat(cr.getAttribute("width"))||0,h:parseFloat(cr.getAttribute("height"))||0};}}
 }
 if(si.hasAttribute("data-csbtn-cover")||inChrome){if(si.style)si.style.visibility="";_ic.set(si,{href,parent:si.parentNode,ax:si.getAttribute("x"),ay:si.getAttribute("y"),aw:si.getAttribute("width"),ah:si.getAttribute("height"),skip:true,vis:""});return;}
 let x=parseFloat(si.getAttribute("x"))||0,y=parseFloat(si.getAttribute("y"))||0,
     w=parseFloat(si.getAttribute("width"))||0,h=parseFloat(si.getAttribute("height"))||0;
 if(w<=0||h<=0)return;
 if(hasT){try{
   if(!_smTried){_smTried=true;_sm=stage.getCTM&&stage.getCTM();_smInv=_sm?_sm.inverse():null;}
   const m=(si.getCTM&&si.getCTM())?(_smInv?_smInv.multiply(si.getCTM()):si.getCTM()):null;
   if(m){const pts=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([px,py])=>[m.a*px+m.c*py+m.e,m.b*px+m.d*py+m.f]);
    const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);
    x=Math.min(...xs);y=Math.min(...ys);w=Math.max(...xs)-x;h=Math.max(...ys)-y;}
 }catch(e){}}
 if(!(w>0&&h>0))return;
 let excl=[];if(clip&&clip.id==="cityClip")excl=[[0,561,800,17],[783,93,17,485]];
 if(clip&&(x+w<=clip.x||y+h<=clip.y||x>=clip.x+clip.w||y>=clip.y+clip.h)){if(si.style)si.style.visibility="";_ic.set(si,{href,parent:si.parentNode,ax:si.getAttribute("x"),ay:si.getAttribute("y"),aw:si.getAttribute("width"),ah:si.getAttribute("height"),skip:true,vis:""});return;}
 const par=si.getAttribute("preserveAspectRatio")||"";
 const fit=/slice/.test(par)?"cover":/meet/.test(par)?"contain":"fill";
 const _opS=op<1?String(op):"";let _hh=0;for(let k=0;k<href.length;k++)_hh=(Math.imul(_hh,31)+href.charCodeAt(k))|0;
 _ic.set(si,{href,parent:si.parentNode,ax:si.getAttribute("x"),ay:si.getAttribute("y"),aw:si.getAttribute("width"),ah:si.getAttribute("height"),x,y,w,h,op:_opS,clip,excl,fit,hh:_hh,dyn:inDyn});
 items.push({href,x,y,w,h,op:_opS,si,clip,excl,fit,hh:_hh,dyn:inDyn});
});
/*v178:靜態canvas只在靜態鍵/幾何/待載入變化時重繪,動態canvas每幀只畫dyn圖*/
let staticItems,dynItems;
if(_useSc178){staticItems=_sc178.items;dynItems=items;}
else{staticItems=items.filter(i=>!i.dyn);dynItems=items.filter(i=>i.dyn);
 _syncHtmlImgLayer._sc178={key:_scKey178,items:staticItems};}
let _sh=2166136261;const _mix=v=>{_sh^=(v|0);_sh=Math.imul(_sh,16777619);};
_mix(sr.left-wr.left);_mix(sr.top-wr.top);_mix(sr.width);_mix(sr.height);_mix(vx);_mix(vy);_mix(vw);_mix(vh);
_mix(staticItems.length);_mix(dynItems.length);
for(const i of dynItems){_mix(i.hh||0);
 _mix(i.x*4);_mix(i.y*4);_mix(i.w*4);_mix(i.h*4);_mix(i.op?+i.op*100:0);_mix(i.fit.length);_mix(i.clip?i.clip.id.length:0);}
const sig=(_sh>>>0)+":"+staticItems.length+":"+dynItems.length+":"+_scKey178.length;
if(sig===_htmlLayerSig&&layer._items178===staticItems.length+dynItems.length&&!layer._pending178)return;
_htmlLayerSig=sig;
const _lgeo=(sr.left-wr.left)+"px|"+(sr.top-wr.top)+"px|"+sr.width+"px|"+sr.height+"px";
let layerDyn=document.getElementById("htmlImgDyn");
if(layerDyn&&layerDyn.tagName!=="CANVAS"){layerDyn.remove();layerDyn=null;}
if(!layerDyn){layerDyn=document.createElement("canvas");layerDyn.id="htmlImgDyn";
 layerDyn.setAttribute("aria-hidden","true");
 layerDyn.style.cssText="position:absolute;display:block;pointer-events:none;overflow:hidden;z-index:5;contain:layout paint";}
if(layer.parentNode&&layerDyn.parentNode!==layer.parentNode)layer.parentNode.appendChild(layerDyn);
else if(!layerDyn.parentNode)wrap.appendChild(layerDyn);
for(const _cv178 of [layer,layerDyn]){
 if(_cv178.dataset.geo!==_lgeo){_cv178.dataset.geo=_lgeo;
  _cv178.style.left=(sr.left-wr.left)+"px";_cv178.style.top=(sr.top-wr.top)+"px";
  _cv178.style.width=sr.width+"px";_cv178.style.height=sr.height+"px";}}
const _geom178={w:sr.width,h:sr.height,vx:vx,vy:vy,scale:scale,ox:ox,oy:oy};
const _staticDrawKey=_scKey178+"|"+_lgeo;
if(layer._staticKey178!==_staticDrawKey||layer._pending178){
 window.__perf178.canvasDraws++;window.__perf178.canvasItems=staticItems.length;
 _drawItems178(layer,staticItems,_geom178);layer._staticKey178=_staticDrawKey;}
window.__perf178.canvasDraws++;
_drawItems178(layerDyn,dynItems,_geom178);
layer._items178=staticItems.length+dynItems.length;
}catch(e){_htmlLayerGuard="";}}
try{const _draw1448=draw;draw=function(){_draw1448.apply(this,arguments);_syncHtmlImgLayer();};setInterval(function(){if(window.__v177Gate('htmlLayer',1500,900))_syncHtmlImgLayer();},700);window.addEventListener("resize",_syncHtmlImgLayer);}catch(e){}

/* ===== v167 E：MDI 商店/城市雙框即時渲染與 z 序（audit_v167_e.md）=====
   證據（原版只靜態分析，未執行；沿用 audit_v166_c 逐址查證，不重計 v166）：
   TInStore fsMDIChild 713x460 Caption「商店內部」DFM 0x3122b0、BorderIcons
   [biSystemMenu,biMinimize] 0x31235d、Color clBtnFace 0x31238f、自有 SpeedPanel
   705x44；TMDIChild fsMDIChild 426x395 Caption「城市鳥瞰」DFM 0x321c24、
   BorderIcons 同上 0x321ccc、Color clBtnFace 0x321cfe；TMainForm fsMDIForm
   Color clAppWorkSpace 0x313d86（工作區底 #808080）。兩子窗建立互不關閉
   （0x40a494 / 0x410584 SetFocus 置前 0x4105cc），原版兩窗皆即時繪製、
   點選切換作用窗、各自最小化；無 biMaximize 故無最大化鈕、雙擊標題不最大化。
   v166 partial：非作用中窗為最後畫面快照、800x600 複合座標 letterbox。
   本層只改 render.js：以「節點保全暫切渲染」即時重繪非作用中窗（HTML 適配
   節流 300ms 明標，非原版 timer 證據），不動 winmgr/index 的雙框幾何與
   FormClose 否決邏輯；setup/layout/模態時不暫切，避免干擾既有語意。 */
(function(){
"use strict";
var LIVE_MS=(typeof matchMedia==="function"&&matchMedia("(pointer:coarse)").matches)?1800:700,POLL_MS=(typeof matchMedia==="function"&&matchMedia("(pointer:coarse)").matches)?500:250;/*v177效能:非作用中窗即時渲染手機600->1800ms/桌機300->700ms,輪詢180->500/250ms(HTML適配節流,作用中窗不節流)*//*手機粗指標節流600ms適配明標*/
var CROP={store:"47 49 705 477",city:"0 93 800 485"};/*子窗 client 區：店內=子工具列44+場景433(705寬)；城市=93..578 街道圖區，皆排除主工具列/狀態列(屬 TMainForm)*/
var CAP={store:"商店內部",city:"城市鳥瞰"};
/*v174-a 商店標題動態：原版截圖「我的便利商店 總店 -> 暫停營業中」（image-9424b9d8）；
  營業中字為推定（截圖僅證暫停）。DFM Caption 商店內部為設計期值。*/
function cap174(mode){if(mode!=="store")return CAP.city;try{var st=(typeof store==="function")?store():(typeof G!=="undefined"&&G&&G.stores?G.stores[G.active]:null);var nm=st&&st.name?st.name:"我的便利商店 總店";var paused=!(typeof G!=="undefined"&&G&&+G.speed>0);return nm+" -> "+(paused?"暫停營業中":"營業中");}catch(e){return CAP.store;}}
var CLS2MODE={TInStore:"store",TMDIChild:"city"};
var busy=false,lastLive=0,lastLiveMode="",lastLiveHash="",dragging=false,rafPend=false;
var stats={live:0,attempts:0,skipOccluded:0,skipState:0,mirror:0,restores:0};var lastMirrorKey="";
var observed=new WeakSet(),lastPeekKey="";
function $(s,r){return (r||document).querySelector(s);}
function frames(){return{act:document.getElementById("mdiFloat"),ina:document.getElementById("mdiFloatInactive")};}
function modeOf(el){return el?CLS2MODE[el.dataset.mdiChild]||null:null;}
function other(m){return m==="city"?"store":"city";}
function isPlay(){try{return !!(typeof G!=="undefined"&&G&&G.phase==="play"&&Array.isArray(G.stores)&&G.stores.length);}catch(e){return false;}}
function isLayout(){try{return (typeof layoutMode!=="undefined"&&layoutMode)||document.body.classList.contains("v131-layout-mode");}catch(e){return false;}}
function modalOpen(){var ov=document.getElementById("overlay");return !!(ov&&ov.style&&ov.style.display==="flex");}
function chState(m){try{var c=window.__mdi166&&window.__mdi166.CH;return c&&c[m]?c[m]:null;}catch(e){return null;}}
var _visCache178=new WeakMap();
function visible(el){if(!el)return false;var now=Date.now(),c=_visCache178.get(el);
 if(c&&now-c.t<200)return c.v;/*v178:200ms內重用,避免syncAll/liveRender反覆強制layout*/
 var r=el.getBoundingClientRect();
 var v=getComputedStyle(el).display!=="none"&&r.width>0&&r.height>0;
 _visCache178.set(el,{t:now,v:v});return v;}
function isMin(el,m){var c=m&&chState(m);return !!(el&&el.classList.contains("mdi-min"))||!!(c&&c.min);}
function rectOf(el){var r=el.getBoundingClientRect();return{l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height};}
function fullyCovered(inner,outer){
  if(!inner||!outer||!visible(inner)||!visible(outer))return false;
  var a=rectOf(inner),b=rectOf(outer);
  return b.l<=a.l+1&&b.t<=a.t+1&&b.r>=a.r-1&&b.b>=a.b-1;
}
/* ---- E03/E04 快照淨化：去 id/tabindex/互動屬性/on* 處理器/title 提示，
   還原被 HTML 鏡像層隱藏的 SVG image 可見性（保留 opacity 屬性） ---- */
function sanitizeClone(clone){
  var stack=[clone];
  while(stack.length){var n=stack.pop();
    Array.prototype.slice.call(n.childNodes||[]).forEach(function(c){
      if(c.nodeType===8)c.remove();else stack.push(c);});}
  clone.querySelectorAll("[id]").forEach(function(n){n.removeAttribute("id");});
  clone.querySelectorAll("title").forEach(function(n){n.remove();});
  clone.querySelectorAll("*").forEach(function(n){
    ["tabindex","role","focusable","data-tool-id","aria-label"].forEach(function(a){n.removeAttribute(a);});
    for(var i=n.attributes.length-1;i>=0;i--){
      var name=n.attributes[i].name;
      if(/^on/i.test(name))n.removeAttribute(name);
    }
    if(n.tagName&&n.tagName.toLowerCase()==="image"){
      n.removeAttribute("style");/*visibility:hidden 為鏡像層副作用，非場景語意*/
    }else if(n.getAttribute&&/cursor\s*:\s*pointer/.test(n.getAttribute("style")||"")){
      n.removeAttribute("style");
    }
  });
  clone.querySelectorAll(".d152-mainchrome").forEach(function(n){n.remove();});
  return clone;
}
/* ---- E01/E02 非作用中窗即時渲染：暫切 viewMode 繪製另一子窗，
   作用中舞台子節點整批移出保全（不重建、不重載圖、焦點可還原），
   繪畢克隆淨化後寫入非作用中框，節點與快取鍵原樣還原 ---- */
function liveRender(force){
  if(busy)return false;
  var f=frames();
  if(!f.act||!f.ina||!visible(f.ina))return false;
  var actMode=(typeof viewMode!=="undefined"&&viewMode==="city")?"city":"store";
  var inaMode=other(actMode),c=chState(inaMode);
  /* v178架構:非作用中窗完全暫停渲染,已有快照且未切換模式時直接跳過
     (舊版手機每1.8s整窗draw+clone+序列化+鏡像);切換模式/force才更新一幀 */
  if(!force&&inaMode===lastLiveMode){var _svg0=$("svg",f.ina);
    if(_svg0&&_svg0.firstChild){window.__perf178.frozenSkip++;return false;}}
  if(!isPlay()||isLayout()||modalOpen()||document.visibilityState==="hidden"){stats.skipState++;return false;}
  if(c&&(!c.exists||c.closed||c.min)){stats.skipState++;return false;}
  if(isMin(f.ina,inaMode)){stats.skipState++;return false;}
  var now=Date.now();
  if(!force&&inaMode===lastLiveMode&&now-lastLive<LIVE_MS)return false;
  /* E07 遮擋略過：非作用中框被作用中框完全覆蓋時不重繪內容（標題同步照常） */
  if(fullyCovered(f.ina,f.act)&&!isMin(f.act,actMode)){stats.skipOccluded++;lastLive=now;return false;}
  var svg=$("svg",f.ina);if(!svg)return false;
  busy=true;window.__mdi167Busy=true;stats.attempts++;
  var stage=document.getElementById("stage");
  var saved={
    mode:actMode,vb:stage.getAttribute("viewBox"),aria:stage.getAttribute("aria-label"),
    dview:stage.dataset.view,dlayout:stage.dataset.layout,
    sk:_staticKey,dk:_dynKey,ck:_chromeKey,cd:_chromeDom,hs:_htmlLayerSig,
    floaters:floaters,ae:document.activeElement,
    frameCls:f.act.dataset.mdiChild,frameAria:f.act.getAttribute("aria-label"),
    capText:($(".mdi-float-caption",f.act)||{}).textContent,
    noChrome:f.act.classList.contains("mdi-no-chrome")
  };
  var frag=document.createDocumentFragment();
  while(stage.firstChild)frag.appendChild(stage.firstChild);
  var html="";
  try{
    viewMode=inaMode;
    draw();
    /*v177效能:非作用中靜態+動態簽章與上次相同(城市多數時間)時略過clone/序列化/鏡像重建*/
    var _k177=inaMode+"|"+_staticKey+"|"+_dynKey;
    if(_k177===liveRender._k177&&svg.getAttribute("viewBox")===CROP[inaMode]&&svg.firstChild){
      window.__perf177.liveSkip++;html=null;
    }else{
      liveRender._k177=_k177;
      var clone=sanitizeClone(stage.cloneNode(true));
    html=clone.innerHTML;
    }
  }catch(e){html="";}
  /* 還原作用中舞台（節點保全）與全部快取/標題狀態 */
  try{
    viewMode=saved.mode;
    stage.textContent="";stage.appendChild(frag);
    if(saved.vb)stage.setAttribute("viewBox",saved.vb);
    if(saved.aria)stage.setAttribute("aria-label",saved.aria);
    stage.dataset.view=saved.dview||"";stage.dataset.layout=saved.dlayout||"";
    _staticKey=saved.sk;_dynKey=saved.dk;_chromeKey=saved.ck;_chromeDom=saved.cd;
    _htmlLayerSig=saved.hs;floaters=saved.floaters;
    if(saved.frameCls)f.act.dataset.mdiChild=saved.frameCls;
    if(saved.frameAria)f.act.setAttribute("aria-label",saved.frameAria);
    var capEl=$(".mdi-float-caption",f.act);
    if(capEl&&saved.capText!=null&&capEl.textContent!==saved.capText)capEl.textContent=saved.capText;
    f.act.classList.toggle("mdi-no-chrome",saved.noChrome);
    if(saved.ae&&saved.ae.isConnected&&document.activeElement!==saved.ae&&saved.ae.focus){
      try{saved.ae.focus({preventScroll:true});}catch(e){}
    }
    busy=false;window.__mdi167Busy=false;
    if(typeof _syncHtmlImgLayer==="function")_syncHtmlImgLayer();
  }catch(e){}
  busy=false;window.__mdi167Busy=false;
  if(html===null){lastLive=now;lastLiveMode=inaMode;return true;}
  if(!html)return false;
  lastLive=now;lastLiveMode=inaMode;
  var hash=html.length+":"+strHash(html);
  if(hash!==lastLiveHash||svg.getAttribute("viewBox")!==CROP[inaMode]){
    lastLiveHash=hash;
    svg.setAttribute("viewBox",CROP[inaMode]);/*E05 letterbox 裁至子窗 client 區*/
    svg.setAttribute("preserveAspectRatio","xMidYMid meet");
    svg.innerHTML=html;
    stats.live++;
  }
  /* 同步回 v166 註冊表，避免其 250ms renderInactive 以舊快照覆寫即時畫面 */
  if(c){try{c.snap=svg.innerHTML;c.snapVB=CROP[inaMode];}catch(e){}}
  syncMirrorInactive();
  return true;
}
/* ---- E08 非作用中窗 HTML 鏡像層：SVG image 在部分瀏覽器不渲染
   （v144.8 同因），以 HTML img 疊層補齊，z 序依文件序、裁切依 clipPath ---- */
function syncMirrorInactive(force178){
  var f=frames();if(!f.ina)return;
  var body=$(".mdi-float-body",f.ina),svg=body&&$("svg",body);
  if(!body||!svg)return;
  var layer=$(".mdi167-mirror",body);
  if(layer&&layer.tagName!=="CANVAS"){layer.remove();layer=null;}
  if(!layer){
    layer=document.createElement("canvas");layer.className="mdi167-mirror";
    layer.setAttribute("aria-hidden","true");
    layer.style.cssText="position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none;overflow:hidden;z-index:2;contain:layout paint";
    if(getComputedStyle(body).position==="static")body.style.position="relative";
    body.appendChild(layer);
  }
  var inaMode=other((typeof viewMode!=="undefined"&&viewMode==="city")?"city":"store");
  if(!visible(f.ina)||isMin(f.ina,inaMode)){layer.style.display="none";return;}
  layer.style.display="";
  var br=body.getBoundingClientRect();if(!(br.width>0&&br.height>0))return;
  var mirrorKey=lastLiveHash+"|"+Math.round(br.width)+"x"+Math.round(br.height)+"|"+inaMode;
  if(!force178&&mirrorKey===lastMirrorKey&&layer._drawn178)return;/*內容與幾何未變不重算getCTM(效能適配)*/
  lastMirrorKey=mirrorKey;syncMirrorInactive._smTried=false;syncMirrorInactive._smInv=null;window.__perf177.mirrorSync++;
  var vb=(svg.getAttribute("viewBox")||CROP[inaMode]).split(/\s+/).map(Number);
  var vx=vb[0]||0,vy=vb[1]||0,vw=vb[2]||800,vh=vb[3]||600;
  var scale=Math.min(br.width/vw,br.height/vh);
  var ox=(br.width-vw*scale)/2,oy=(br.height-vh*scale)/2;
  var items=[];
  svg.querySelectorAll("image").forEach(function(si){
    var href=si.getAttribute("href")||si.getAttribute("xlink:href");
    if(!href||href.startsWith("data:image/gif"))return;
    if(si.hasAttribute("data-csbtn-cover")||si.closest("#chrome"))return;
    var x=parseFloat(si.getAttribute("x"))||0,y=parseFloat(si.getAttribute("y"))||0;
    var w=parseFloat(si.getAttribute("width"))||0,h=parseFloat(si.getAttribute("height"))||0;
    if(!(w>0&&h>0))return;
    var _hasT=si.hasAttribute("transform");
    if(!_hasT)for(var _a2=si.parentElement;_a2&&_a2!==svg;_a2=_a2.parentElement)if(_a2.hasAttribute&&_a2.hasAttribute("transform")){_hasT=true;break;}
    try{
      if(_hasT&&!syncMirrorInactive._smTried){syncMirrorInactive._smTried=true;
        syncMirrorInactive._smInv=(svg.getCTM&&svg.getCTM())?svg.getCTM().inverse():null;}
      var m=_hasT&&si.getCTM&&si.getCTM()?(syncMirrorInactive._smInv?syncMirrorInactive._smInv.multiply(si.getCTM()):si.getCTM()):null;
      if(m){
        var pts=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(function(p){
          return[m.a*p[0]+m.c*p[1]+m.e,m.b*p[0]+m.d*p[1]+m.f];});
        var xs=pts.map(function(p){return p[0];}),ys=pts.map(function(p){return p[1];});
        x=Math.min.apply(null,xs);y=Math.min.apply(null,ys);
        w=Math.max.apply(null,xs)-x;h=Math.max.apply(null,ys)-y;
      }
    }catch(e){}
    if(!(w>0&&h>0))return;
    var clip=null;
    for(var a=si.parentElement;a&&a!==svg;a=a.parentElement){
      var cp=a.getAttribute&&a.getAttribute("clip-path");
      var mm=cp&&cp.match(/url\(#([^)]+)\)/);
      if(mm){
        /* 克隆已去 id，clipPath 以 data-mdi 場景常數對映（storeClip/cityClip） */
        clip=mm[1]==="storeClip"?{id:mm[1],x:47,y:93,w:705,h:433}
            :mm[1]==="cityClip"?{id:mm[1],x:0,y:93,w:800,h:485}:null;
        break;
      }
    }
    if(clip&&(x+w<=clip.x||y+h<=clip.y||x>=clip.x+clip.w||y>=clip.y+clip.h))return;
    var op=1;
    for(var b=si;b&&b!==svg;b=b.parentElement){
      var ov=b.getAttribute&&b.getAttribute("opacity");
      if(ov!=null&&isFinite(+ov))op*=Math.max(0,Math.min(1,+ov));
    }
    var par=si.getAttribute("preserveAspectRatio")||"";
    items.push({href:href,x:x,y:y,w:w,h:h,op:op<1?String(op):"",si:si,clip:clip,
      excl:clip&&clip.id==="cityClip"?[[0,561,800,17],[783,93,17,485]]:[]/*v181桌機修回:舊內嵌縮小圖/資訊帶排除區(v174-a已移除該二者)造成城市窗灰塊灰條,改與作用中舞台相同只排除捲軸*/,
      fit:/slice/.test(par)?"cover":/meet/.test(par)?"contain":"fill"});
  });
  window.__perf178.mirrorDraws++;
  _drawItems178(layer,items,{w:br.width,h:br.height,vx:vx,vy:vy,scale:scale,ox:ox,oy:oy});
  layer._drawn178=true;syncMirrorInactive._pending178=layer._pending178||0;
  stats.mirror=items.length;
}
/* ---- E09~E15 標題列細節與 z 序同步（兩框一致） ---- */
function syncTitle(frame,mode,isActive){
  if(!frame||!mode)return;
  var title=$(".mdi-float-title",frame);if(!title)return;
  var min=isMin(frame,mode),modal=modalOpen();
  var _sig178=mode+"|"+(isActive?1:0)+"|"+(min?1:0)+"|"+(modal?1:0)+"|"+cap174(mode);
  if(frame._v178TitleSig===_sig178&&title.querySelector(".mdi-float-max"))return;
  frame._v178TitleSig=_sig178;/*v178:標題狀態未變不逐屬性重寫*/
  /* E09 作用/非作用標題色：非作用中恆灰；作用中僅模態開啟時轉灰 */
  frame.classList.toggle("mdi-inactive",!isActive||modal);
  frame.dataset.v167Active=isActive?"1":"0";
  frame.dataset.v167Min=min?"1":"0";
  frame.setAttribute("aria-label",cap174(mode)+(min?"（已最小化）":isActive?"（作用中子視窗）":"（非作用中子視窗，點選切換）"));
  /* E10 標題列置於縮放把手之上（把手 z7 不再遮系統圖示/關閉鈕角落） */
  if(title.style.position!=="relative")title.style.position="relative";
  if(title.style.zIndex!=="8")title.style.zIndex="8";
  var cap=$(".mdi-float-caption",title);
  if(cap){
    var _cap174=cap174(mode);if(cap.textContent!==_cap174)cap.textContent=_cap174;/*v174-a 動態店名+營業狀態*/
    cap.title=_cap174;
    if(cap.style.minWidth!=="0")cap.style.minWidth="0";/*E11 長標題省略號不擠按鈕*/
  }
  var sys=$(".mdi-float-sys",title);
  if(sys){
    sys.dataset.winBtn="sys";
    sys.setAttribute("aria-label","系統選單");sys.title="系統選單";
    var img=$("img",sys);
    if(img){img.draggable=false;img.alt="";
      if(img.style.pointerEvents!=="none")img.style.pointerEvents="none";/*E12 圖示不攔截/不拖出殘影*/
      img.width=16;img.height=16;}
  }
  /* E13 按鈕序 sys|Caption|min|max|close；v174-a 最大化鈕依原版截圖呈現但停用
     （BorderIcons 無 biMaximize，DFM 0x31235d/0x321ccc），不再移除 */
  var maxBtn=title.querySelector(".mdi-float-max");
  if(!maxBtn){maxBtn=document.createElement("button");maxBtn.type="button";
    maxBtn.className="mdi-float-max";maxBtn.textContent="□";maxBtn.disabled=true;
    maxBtn.dataset.winBtn="max";
    maxBtn.setAttribute("aria-label","最大化（原版無此功能）");
    maxBtn.title="最大化（原版無此功能）";title.appendChild(maxBtn);}
  var btns=Array.prototype.slice.call(title.querySelectorAll("button"));
  var minBtn=null,closeBtn=null;
  btns.forEach(function(b){
    var t=(b.textContent||"").trim();
    if(t==="✕")closeBtn=b;else if(t==="—"||t==="▢")minBtn=b;
  });
  if(minBtn){
    minBtn.dataset.winBtn="min";
    var glyph=min?"▢":"—";
    if(minBtn.textContent!==glyph)minBtn.textContent=glyph;
    minBtn.setAttribute("aria-label",min?"還原":"最小化");
    minBtn.title=min?"還原":"最小化";
  }
  if(closeBtn){
    closeBtn.dataset.winBtn="close";
    closeBtn.setAttribute("aria-label","關閉");closeBtn.title="關閉";
  }
  /*v172 修復:appendChild無條件重排會在pointerup capture同步時搬動按鈕節點,
    瀏覽器抑制隨後click,桌機商店框最小化實點無效(tools_v172_b問題8);序已正確不搬*/
  var _btnOrderOk=minBtn&&closeBtn&&minBtn.nextElementSibling===maxBtn&&maxBtn.nextElementSibling===closeBtn&&closeBtn===title.lastElementChild;/*v174-a min|max|close*/
  [minBtn,maxBtn,closeBtn].forEach(function(b){
    if(!b)return;
    if(b.style.position!=="relative")b.style.position="relative";
    if(b.style.zIndex!=="9")b.style.zIndex="9";
    if(!_btnOrderOk)title.appendChild(b);/*維持 min 在 close 左側（Win32 序） */
  });
  /* E14 最小化時隱藏縮放把手（停靠圖示不露 resize 邊/游標） */
  frame.querySelectorAll("[data-v166-resize],.mdi-float-resize").forEach(function(h){
    var want=min?"none":"";
    if(h.style.display!==want)h.style.display=want;
  });
  /* E15 letterbox 底色：工作區 clAppWorkSpace #808080，內容等比置中不裁切 */
  var body=$(".mdi-float-body",frame);
  if(body&&body.style.background!=="rgb(0, 0, 0)")body.style.background="#ababab"/*v175黑塊*/;/*v174-a 子窗 client 底黑（商店浮水印/城市圖底）*/
}
function syncZ(){
  var f=frames();if(!f.act)return;
  var actMode=(typeof viewMode!=="undefined"&&viewMode==="city")?"city":"store";
  var inaMode=other(actMode);
  var actMin=isMin(f.act,actMode),inaMin=f.ina?isMin(f.ina,inaMode):false;
  /* E16 z 序帶：非作用中 37 < 作用中 38/49(winmgr raised) < 停靠 47/48
     < 模態 #overlay 50 < 系統選單 80；雙最小化時作用中停靠在上 */
  if(f.ina&&visible(f.ina)){
    var iz=inaMin?(actMin?47:48):37;
    if(f.ina.style.zIndex!==String(iz))f.ina.style.zIndex=String(iz);
  }
  if(actMin&&f.act.style.zIndex!=="48")f.act.style.zIndex="48";
  else if(!actMin&&visible(f.act)){
    var az=parseInt(f.act.style.zIndex)||0;
    if(az<38||az>49)f.act.style.zIndex="38";
    if(f.ina&&visible(f.ina)&&!inaMin&&az<=37)f.act.style.zIndex="38";/*作用中恆在非作用中之上*/
  }
}

/* E20 Cascade 標題露出：非作用中標題被作用中框完全遮蓋時，將其幾何上移
   一個標題高（WM_MDICASCADE 階梯語意，audit_v166_c §1.4），使標題列可點選
   切換；同一幾何只調整一次，使用者自行拖曳遮蓋後不反覆搶位。 */
function cascadePeek(){
  var f=frames();if(!f.act||!f.ina||!visible(f.act)||!visible(f.ina))return;
  if(!isPlay()||isLayout()||modalOpen()||dragging)return;
  var actMode=(typeof viewMode!=="undefined"&&viewMode==="city")?"city":"store";
  var inaMode=other(actMode),c=chState(inaMode);
  if(!c||!c.exists||c.min||isMin(f.ina,inaMode)||isMin(f.act,actMode))return;
  var title=$(".mdi-float-title",f.ina);if(!title)return;
  var tr=rectOf(title),ar=rectOf(f.act);
  var overlapW=Math.max(0,Math.min(tr.r,ar.r)-Math.max(tr.l,ar.l));
  var overlapH=Math.max(0,Math.min(tr.b,ar.b)-Math.max(tr.t,ar.t));
  var exposed=overlapH>0?tr.w-overlapW:tr.w;
  if(exposed>=96)return;/*標題露出不足96px(Caption不可點)才階梯上移*/
  var g=c.geom||{left:Math.round(rectOf(f.ina).l),top:Math.round(rectOf(f.ina).t),
    width:Math.round(rectOf(f.ina).w),height:Math.round(rectOf(f.ina).h)};
  var key=inaMode+":"+g.left+","+g.top+","+g.width;
  if(key===lastPeekKey)return;
  g.left=Math.round(ar.l+26);
  var bar=document.getElementById("d90MdiBar");
  var wsTop=bar?Math.round(bar.getBoundingClientRect().bottom):94;
  g.top=Math.round(ar.t-26);
  if(g.top<wsTop){
    /* 不侵入主工具列：作用中框下移讓出標題列高，兩標題皆在工作區內 */
    var ac=chState(actMode),shift=wsTop-g.top;
    if(ac&&ac.geom){ac.geom.top+=shift;f.act.style.top=ac.geom.top+"px";}
    else f.act.style.top=Math.round(ar.t+shift)+"px";
    g.top=wsTop;
  }
  c.geom=g;
  lastPeekKey=inaMode+":"+g.left+","+g.top+","+g.width;
  f.ina.style.left=g.left+"px";f.ina.style.top=g.top+"px";
  stats.peeks=(stats.peeks||0)+1;
}
function syncAll(){
  /*v177效能:標題/z序同步節流(手機300ms/桌機150ms),拖曳中不節流*/
  var _now177=Date.now();
  if(!dragging&&syncAll._t177&&_now177-syncAll._t177<(window.__v177Coarse()?600:150))/*v178:手機標題/z序同步300->600ms,拖曳不節流*/{window.__perf177.syncAllSkip++;return;}
  syncAll._t177=_now177;
  var f=frames();if(!f.act)return;
  var actMode=(typeof viewMode!=="undefined"&&viewMode==="city")?"city":"store";
  syncTitle(f.act,actMode,true);
  if(f.ina)syncTitle(f.ina,other(actMode),false);
  syncZ();cascadePeek();
  observeFrames(f);
  var stage=document.getElementById("stage");
  if(stage&&stage.getAttribute("preserveAspectRatio")!=="xMidYMid meet"){
    stage.setAttribute("preserveAspectRatio","xMidYMid meet");/*E06 作用中 letterbox 置中*/
  }
}
function observeFrames(f){
  [f.act,f.ina].forEach(function(el){
    if(!el||observed.has(el))return;
    observed.add(el);
    var wasMin=el.classList.contains("mdi-min");
    new MutationObserver(function(){
      _visCache178.delete(el);
      var nowMin=el.classList.contains("mdi-min");
      syncAll();
      if(nowMin!==wasMin){
        wasMin=nowMin;
        /* E17 最小化/還原即時重繪：還原後作用中舞台與鏡像立即同步，
           非作用中還原（切換為作用中）後另一窗立即即時渲染 */
        stats.restores++;
        try{if(typeof draw==="function")draw();}catch(e){}
        if(typeof _syncHtmlImgLayer==="function")_syncHtmlImgLayer();
        liveRender(true);syncMirrorInactive();
      }
    }).observe(el,{attributes:true,attributeFilter:["class","style","data-mdi-child"]});
  });
}
/* E18 非作用中標題鍵盤啟用（Enter/Space 切換作用窗，比照點選置前） */
document.addEventListener("keydown",function(e){
  if(e.key!=="Enter"&&e.key!==" ")return;
  var t=e.target&&e.target.closest?e.target.closest("#mdiFloatInactive .mdi-float-title"):null;
  if(!t||e.target.closest("button"))return;
  var ina=document.getElementById("mdiFloatInactive");
  var m=modeOf(ina);if(!m)return;
  e.preventDefault();
  if(window.__mdi166&&window.__mdi166.switchTo){
    var c=chState(m);
    window.__mdi166.switchTo(m,{restore:!!(c&&c.min)});
    liveRender(true);
  }
},true);
/* E19 拖曳/縮放時重繪：pointermove 以 rAF 節流同步鏡像與 z/標題，
   pointerup 強制即時渲染（拖曳中內容不凍結、放開即最新畫面） */
function inMdi(e){return !!(e.target&&e.target.closest&&e.target.closest("#mdiFloat,#mdiFloatInactive"));}
document.addEventListener("pointerdown",function(e){if(inMdi(e))dragging=true;},true);
document.addEventListener("pointermove",function(){
  if(!dragging||rafPend)return;
  rafPend=true;
  requestAnimationFrame(function(){
    rafPend=false;
    syncAll();syncMirrorInactive();
    if(typeof _syncHtmlImgLayer==="function")_syncHtmlImgLayer();
  });
},true);
["pointerup","pointercancel"].forEach(function(ev){
  document.addEventListener(ev,function(){
    if(!dragging)return;dragging=false;
    syncAll();syncMirrorInactive();
    if(typeof _syncHtmlImgLayer==="function")_syncHtmlImgLayer();
  },true);
});
window.addEventListener("resize",function(){_visCache178=new WeakMap();syncAll();syncMirrorInactive(true);});
if(window.visualViewport)window.visualViewport.addEventListener("resize",function(){
  syncMirrorInactive();
});
document.addEventListener("visibilitychange",function(){
  if(document.visibilityState==="visible"){syncAll();syncMirrorInactive(true);}
});
/* draw 後即時渲染非作用中窗（節流於 liveRender 內） */
try{
  var _draw167=draw;
  draw=function(){
    var r=_draw167.apply(this,arguments);
    if(!busy){syncAll();/*v178:非作用中窗凍結,draw後不再觸發其重繪*/}
    return r;
  };
}catch(e){}
setInterval(function(){syncAll();liveRender(false);if(!stats.mirror||syncMirrorInactive._pending178)syncMirrorInactive();},POLL_MS);/*v178:liveRender僅首次/切換模式渲染一幀,其餘凍結跳過*/
window.__mdi167={liveNow:function(){return liveRender(true);},sync:syncAll,
  mirror:syncMirrorInactive,mirrorPending:function(){return !!syncMirrorInactive._pending178;},
  stats:stats,crop:CROP};
})();
