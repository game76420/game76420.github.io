/* conveniencestore v142 GitHub Pages online shim:
   image/sound assets are embedded as base64 in assets*.js (window.__CS_ASSETS__);
   every reference (img/audio/SVG image/innerHTML/style background/fetch/CSS var)
   is mapped to a lazily-created blob URL. No network asset requests, no SW/Cache. */
(function(){
"use strict";
var A=window.__CS_ASSETS__||{};
var MIME={webp:"image/webp",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",gif:"image/gif",mp3:"audio/mpeg",wav:"audio/wav",ogg:"audio/ogg"};
var blobCache={};
function norm(u){
  if(typeof u!=="string")return null;
  var s=u.trim();
  if(!s||/^(data:|blob:|https?:|#|javascript:)/i.test(s))return null;
  s=s.split(/[?#]/)[0];
  var m=s.match(/(?:^|\/)((?:image|sound)\/[A-Za-z0-9_\-./]+)$/);
  if(!m)return null;
  try{return decodeURIComponent(m[1]);}catch(e){return m[1];}
}
function blobUrl(path){
  if(blobCache[path])return blobCache[path];
  var b64=A[path]; if(!b64)return null;
  var ext=(path.split(".").pop()||"").toLowerCase();
  var bin=atob(b64),bytes=new Uint8Array(bin.length);
  for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  var url=URL.createObjectURL(new Blob([bytes],{type:MIME[ext]||"application/octet-stream"}));
  blobCache[path]=url; return url;
}
function map(u){
  var p=norm(u); if(!p)return u;
  var b=blobUrl(p);
  if(b)return b;
  /* known asset path but not embedded: fail locally without network 404,
     preserving onerror fallbacks */
  if(/^image\//.test(p))return "data:,";
  return u;
}
window.__CS_MAP_ASSET__=map;
window.__CS_ASSET_BLOB__=function(u){var p=norm(u);return p?blobUrl(p):null;};

/* --- string rewriting for innerHTML / insertAdjacentHTML / outerHTML --- */
var ASSET_RE=/(?:\.\/)?((?:image|sound)\/[A-Za-z0-9_\-./]+?\.(?:webp|jpg|jpeg|png|gif|mp3|wav|ogg))/g;
function rewrite(html){
  if(typeof html!=="string"||html.indexOf("image/")<0&&html.indexOf("sound/")<0)return html;
  return html.replace(ASSET_RE,function(m,p){var b=blobUrl(p);return b||m;});
}
try{
  var ihDesc=Object.getOwnPropertyDescriptor(Element.prototype,"innerHTML");
  if(ihDesc&&ihDesc.set){
    Object.defineProperty(Element.prototype,"innerHTML",{
      configurable:true,enumerable:ihDesc.enumerable,get:ihDesc.get,
      set:function(v){return ihDesc.set.call(this,rewrite(v));}});
  }
  var ohDesc=Object.getOwnPropertyDescriptor(Element.prototype,"outerHTML");
  if(ohDesc&&ohDesc.set){
    Object.defineProperty(Element.prototype,"outerHTML",{
      configurable:true,enumerable:ohDesc.enumerable,get:ohDesc.get,
      set:function(v){return ohDesc.set.call(this,rewrite(v));}});
  }
  var origIAH=Element.prototype.insertAdjacentHTML;
  Element.prototype.insertAdjacentHTML=function(pos,html){return origIAH.call(this,pos,rewrite(html));};
}catch(e){}

/* --- src property setters (img / media / source / track / input / script / link href) --- */
function patchSrc(proto){
  if(!proto)return;
  var d=Object.getOwnPropertyDescriptor(proto,"src");
  if(!d||!d.set)return;
  Object.defineProperty(proto,"src",{configurable:true,enumerable:d.enumerable,get:d.get,
    set:function(v){return d.set.call(this,map(v));}});
}
try{patchSrc(HTMLImageElement.prototype);}catch(e){}
try{patchSrc(HTMLMediaElement.prototype);}catch(e){}
try{patchSrc(HTMLSourceElement.prototype);}catch(e){}
try{patchSrc(HTMLTrackElement&&HTMLTrackElement.prototype);}catch(e){}
try{patchSrc(HTMLInputElement.prototype);}catch(e){}

/* --- setAttribute src/href/style --- */
try{
  var origSetAttr=Element.prototype.setAttribute;
  Element.prototype.setAttribute=function(name,value){
    var n=String(name).toLowerCase();
    if((n==="src"||n==="href"||n==="poster"||n==="data")&&typeof value==="string")value=map(value);
    else if(n==="style"&&typeof value==="string")value=rewrite(value);
    return origSetAttr.call(this,name,value);
  };
  if(window.SVGElement&&SVGElement.prototype.setAttribute!==Element.prototype.setAttribute){
    /* SVG image href goes through Element.setAttribute in modern browsers */
  }
}catch(e){}

/* --- style background assignments via MutationObserver (style attr) + src/href attrs
       for parser/innerHTML-inserted nodes that bypass setters --- */
function fixEl(el){
  if(!el||el.nodeType!==1)return;
  var tag=el.tagName;
  if(tag==="IMG"||tag==="AUDIO"||tag==="VIDEO"||tag==="SOURCE"||tag==="TRACK"||tag==="INPUT"){
    var s=el.getAttribute&&el.getAttribute("src");
    if(s){var m=map(s);if(m!==s)el.setAttribute("src",m);}
  }
  if(tag==="image"||tag==="IMAGE"||(el.namespaceURI&&/svg/.test(el.namespaceURI))){
    var h=el.getAttribute&&el.getAttribute("href");
    if(h){var mh=map(h);if(mh!==h)el.setAttribute("href",mh);}
  }
  if(el.style&&el.style.backgroundImage&&/image\/|sound\//.test(el.style.backgroundImage)){
    el.style.backgroundImage=rewrite(el.style.backgroundImage);
  }
}
function fixTree(root){
  if(!root||root.nodeType!==1)return;
  fixEl(root);
  if(root.querySelectorAll){
    var list=root.querySelectorAll("img,audio,video,source,track,image,[style*='image/']");
    for(var i=0;i<list.length;i++)fixEl(list[i]);
  }
}
try{
  var mo=new MutationObserver(function(muts){
    for(var i=0;i<muts.length;i++){
      var mu=muts[i];
      if(mu.type==="attributes")fixEl(mu.target);
      else for(var j=0;j<mu.addedNodes.length;j++)fixTree(mu.addedNodes[j]);
    }
  });
  mo.observe(document.documentElement,{childList:true,subtree:true,attributes:true,
    attributeFilter:["src","href","style","poster"]});
}catch(e){}

/* --- Audio constructor (sets src attribute internally, bypasses setter) --- */
try{
  var OrigAudio=window.Audio;
  var WrappedAudio=function(src){
    var a=new OrigAudio();
    if(src)a.src=map(src);
    return a;
  };
  WrappedAudio.prototype=OrigAudio.prototype;
  window.Audio=WrappedAudio;
}catch(e){}

/* --- fetch: serve embedded assets, synthetic 404 for missing asset paths --- */
try{
  var origFetch=window.fetch&&window.fetch.bind(window);
  if(origFetch){
    window.fetch=function(input,init){
      var url=typeof input==="string"?input:(input&&input.url);
      if(url&&(/\.tyf($|[?#])/i.test(url)||/csdata\//i.test(url)))
        return Promise.resolve(new Response(null,{status:404,statusText:"Not Found (embedded build)"}));
      var p=url?norm(url):null;
      if(p){
        var b64=A[p];
        if(b64){
          var ext=(p.split(".").pop()||"").toLowerCase();
          var bin=atob(b64),bytes=new Uint8Array(bin.length);
          for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
          return Promise.resolve(new Response(bytes,{
            status:200,headers:{"Content-Type":MIME[ext]||"application/octet-stream"}}));
        }
        return Promise.resolve(new Response(null,{status:404,statusText:"Not Found (embedded build)"}));
      }
      return origFetch(input,init);
    };
  }
}catch(e){}

/* --- CSS tile backgrounds (style.css url(../image/csbtn/64-68.jpg)) are inlined
       as data URIs at build time; nothing needed here. --- */

/* --- opening watchdog: never leave a grey/blank screen.
       If the loading overlay is still up after 20s, force-enter (loader has its
       own enter()); if the difficulty/menu stage produced no visible image,
       retry by re-assigning mapped srcs once. --- */
var watchdogDone=false;
function visibleImgs(){
  var imgs=document.querySelectorAll("img"),n=0;
  for(var i=0;i<imgs.length;i++){
    var im=imgs[i];
    if(im.complete&&im.naturalWidth>0&&im.offsetParent!==null)n++;
  }
  return n;
}
function watchdog(){
  if(watchdogDone)return;
  var overlay=document.getElementById("v140load");
  var overlayUp=overlay&&overlay.parentNode&&getComputedStyle(overlay).display!=="none"
    &&!overlay.classList.contains("v140-done");
  if(overlayUp){
    /* loader stuck: remove overlay so the game underneath is reachable */
    try{overlay.classList.add("v140-done");}catch(e){}
    setTimeout(function(){try{overlay.remove();}catch(e){}},400);
  }
  if(visibleImgs()===0){
    /* retry pass: re-map any asset srcs that slipped through, then reload broken imgs */
    fixTree(document.body);
    var imgs=document.querySelectorAll("img");
    for(var i=0;i<imgs.length;i++){
      var im=imgs[i],s=im.getAttribute("src");
      if(s&&/^blob:/.test(s)&&im.complete&&im.naturalWidth===0){
        var cur=s;im.removeAttribute("src");im.setAttribute("src",cur);
      }
    }
  }
  watchdogDone=true;
}
setTimeout(watchdog,20000);
window.__CS_ONLINE_SHIM__={assets:Object.keys(A).length,map:map,watchdog:watchdog};
})();
