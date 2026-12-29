/* ===== v174-a 視窗對齊層（領域 A：MDI 主視窗＋商店子視窗＋城市鳥瞰＋縮小圖＋停靠）=====
   證據：原版截圖 image-4d6db492（主窗最大化/選單/工具列/灰工作區/縮小圖/停靠）、
   image-9424b9d8（商店標題「我的便利商店 總店 -> 暫停營業中」/子工具列/今日進帳/
   6 圓鈕/商譽條）、image-3acf7d98（雙框並列）、image-ef6d9009（城市捲軸）；
   DFM：TMainForm fsMDIForm/wsMaximized/SpeedPanel 928x49 #0080c0（0x3142ba）、
   Image7 城市縮小圖/Image1 城市鳥瞰圖 Visible=False（0x314409/0x3144bd）、
   Image2-6 x=89 起、TotalMoneyText 351,28、媒體圖 515-723、EXIT 736,5、
   TInStore 713x460/TMDIChild 426x395 BorderIcons [biSystemMenu,biMinimize]
   （0x31235d/0x321ccc，無 biMaximize→最大化鈕停用呈現）、
   TStretchForm bsToolWindow Client 200x100（0x38dbf4）。
   推定明標：營業中標題字（截圖僅證暫停營業中）；Image7/Image1 執行期
   Visible 切換條件依截圖狀態推定（對應窗開啟時隱藏、關閉時重現供重開）。
   本層只同步 chrome，不改玩法/規則；快速測試鈕不動。 */
(function(){
"use strict";
var CROP={store:"47 49 705 477",city:"0 93 800 485"};
var geomDone=false,stretchEl=null;
function $(s,r){return (r||document).querySelector(s);}
function isPlay(){try{return typeof G!=="undefined"&&G&&G.phase==="play"&&Array.isArray(G.stores)&&G.stores.length;}catch(e){return false;}}
function isLayout(){try{return (typeof layoutMode!=="undefined"&&layoutMode)||document.body.classList.contains("v131-layout-mode");}catch(e){return false;}}
function storeName(){
  try{var s=(typeof store==="function")?store():(G.stores[G.active]||null);
      return s&&s.name?s.name:"我的便利商店 總店";}catch(e){return "我的便利商店 總店";}
}
function captionFor(mode){
  if(mode==="city")return "城市鳥瞰";
  var paused=true;try{paused=!(+G.speed>0);}catch(e){}
  return storeName()+" -> "+(paused?"暫停營業中":"營業中");
}
function ensureTitleButtons(frame){
  var title=$(".mdi-float-title",frame);if(!title)return;
  var btns=[].slice.call(title.querySelectorAll("button"));
  /* 作用中框左端 winmgr 舊關閉鈕（×）與右端關閉鈕重複：改為系統選單圖示 */
  var closes=btns.filter(function(b){return (b.getAttribute("aria-label")==="關閉");});
  if(closes.length>1&&closes[0]!==closes[closes.length-1]){
    if(title.querySelector("img")){closes[0].remove();}/*已有系統圖示，只移除重複關閉鈕*/
    else{
      var sys=document.createElement("span");sys.className="mdi-float-sys";
      sys.setAttribute("aria-hidden","true");
      sys.innerHTML='<img src="image/form-icon-main.webp" alt="" width="16" height="16" style="display:block">';
      closes[0].replaceWith(sys);title.insertBefore(sys,title.firstChild);
    }
    btns=[].slice.call(title.querySelectorAll("button"));
  }
  var close=null,min=null;
  btns.forEach(function(b){
    var lab=b.getAttribute("aria-label")||"";
    if(lab==="關閉"||b.textContent==="✕")close=b;
    else if(lab==="最小化"||lab==="還原"||b.textContent==="—"||b.textContent==="▢")min=b;
  });
  if(close&&!close.classList.contains("v174-close"))close.classList.add("v174-close");
  var max=$(".mdi-float-max",title);
  if(!max){
    max=document.createElement("button");max.type="button";
    max.className="mdi-float-max";max.textContent="□";max.disabled=true;
    max.setAttribute("aria-label","最大化（原版無此功能）");max.title="最大化（原版無此功能）";
  }
  /* 順序：最小化/還原 → 最大化(停用) → 關閉，比照原版截圖 */
  if(min&&max.previousElementSibling!==min)title.insertBefore(max,min.nextSibling);
  if(close&&title.lastElementChild!==close)title.appendChild(close);
}
function syncCaptions(){
  var ch=window.__mdi166&&window.__mdi166.CH;
  if(ch&&ch.store)ch.store.caption=captionFor("store");
  if(ch&&ch.city)ch.city.caption="城市鳥瞰";
  document.querySelectorAll(".mdi-float").forEach(function(frame){
    ensureTitleButtons(frame);
    var mode=frame.dataset.mdiChild==="TMDIChild"?"city":
             frame.dataset.mdiChild==="TInStore"?"store":null;
    if(!mode)return;
    var cap=$(".mdi-float-caption",frame);
    var txt=captionFor(mode);
    if(cap&&cap.textContent!==txt)cap.textContent=txt;
  });
}
function syncToolbarIcons(){
  var ch=window.__mdi166&&window.__mdi166.CH;
  var cityOpen=!!(ch&&ch.city&&ch.city.exists&&!ch.city.closed);
  var stretchOpen=!!(window._stretchOpen||document.getElementById("stretchImg"));
  document.querySelectorAll("#d90MdiBar [data-d90-icon]").forEach(function(b){
    var hint=b.getAttribute("data-d90-icon"),hide=null;
    if(hint==="城市鳥瞰圖")hide=cityOpen;
    else if(hint==="城市縮小圖")hide=stretchOpen;
    if(hide===null)return;
    var vis=hide?"hidden":"visible";
    if(b.style.visibility!==vis)b.style.visibility=vis;
    if(hide){b.tabIndex=-1;b.setAttribute("aria-hidden","true");}
    else{b.removeAttribute("aria-hidden");if(b.tabIndex<0)b.tabIndex=0;}
  });
}
function syncStageCrop(){
  var stage=document.getElementById("stage");if(!stage)return;
  var frame=document.getElementById("mdiFloat");
  var dual=isPlay()&&!isLayout()&&frame&&!frame.classList.contains("mdi-no-chrome");
  if(dual){
    var mode=(typeof viewMode!=="undefined"&&viewMode==="city")?"city":"store";
    if(stage.getAttribute("viewBox")!==CROP[mode])stage.setAttribute("viewBox",CROP[mode]);
    stage.dataset.v174crop=mode;
  }else if(stage.dataset.v174crop){
    stage.setAttribute("viewBox","0 0 800 600");
    delete stage.dataset.v174crop;
  }
}
function setGeom(mode,g){
  var ch=window.__mdi166&&window.__mdi166.CH;
  if(ch&&ch[mode])ch[mode].geom=g;
  var frame=mode===((typeof viewMode!=="undefined"&&viewMode==="city")?"city":"store")
    ?document.getElementById("mdiFloat"):document.getElementById("mdiFloatInactive");
  if(frame&&!frame.classList.contains("mdi-min")){
    frame.style.position="fixed";frame.style.margin="0";
    frame.style.left=g.left+"px";frame.style.top=g.top+"px";
    frame.style.width=g.width+"px";frame.style.height=g.height+"px";
  }
}
function syncDefaultGeom(){
  if(geomDone||!isPlay()||isLayout())return;
  var act=document.getElementById("mdiFloat"),ina=document.getElementById("mdiFloatInactive");
  if(!act||!ina||ina.style.display==="none")return;
  geomDone=true;
  var bar=document.getElementById("d90MdiBar");
  var top=(bar?bar.getBoundingClientRect().bottom:80)+10;
  var vw=window.innerWidth,vh=window.innerHeight;
  var actMode=(typeof viewMode!=="undefined"&&viewMode==="city")?"city":"store";
  var inaMode=actMode==="city"?"store":"city";
  var storeG,cityG;
  if(vw>=1100){
    /* 雙框並列（image-3acf7d98）：商店左、城市右，寬各約工作區一半 */
    var w=Math.min(860,Math.floor((vw-72)/2));
    storeG={left:24,top:top+16,width:w,height:Math.round(w*477/705)+28};
    cityG={left:vw-w-24,top:top,width:w,height:Math.min(vh-top-40,Math.round(w*485/800)+28)};
  }else{
    /* 手機等比：作用中框滿寬，另一框在其後上方露出標題列供切換 */
    var mw=vw-16;
    var mh=Math.min(Math.round(mw*477/705)+38,Math.max(220,vh-top-90));
    if(vw>vh&&vh<540){/*橫式矮屏：框高填滿工作區、寬依子窗比例，避免內容 letterbox 過小*/
      mh=Math.max(200,vh-top-30);mw=Math.round((mh-38)*705/477)+16;
      if(mw>vw-16){mw=vw-16;mh=Math.round(mw*477/705)+38;}}
    storeG={left:8,top:top+30,width:mw,height:mh};
    cityG={left:26,top:top,width:mw-36,height:mh};
    if(actMode==="city"){var t=storeG;storeG=cityG;cityG=t;
      cityG={left:8,top:top+30,width:mw,height:mh};
      storeG={left:26,top:top,width:mw-36,height:mh};}
  }
  setGeom("store",storeG);setGeom("city",cityG);
}
function syncStretch(){
  var img=document.getElementById("stretchImg");
  if(!img){stretchEl=null;return;}
  var win=img.closest(".cs-win");
  if(!win||win===stretchEl)return;
  stretchEl=win;
  if(win.dataset.v174pos)return;
  win.dataset.v174pos="1";
  /* 原版浮動於工作區右下（image-4d6db492）；之後可拖曳，本層不再干預 */
  var r=win.getBoundingClientRect();
  var w=r.width||220,h=r.height||130;
  win.style.left=Math.max(4,window.innerWidth-w-24)+"px";
  win.style.top=Math.max(4,window.innerHeight-h-64)+"px";
}
function tick(){
  try{
    syncCaptions();syncToolbarIcons();syncStageCrop();
    syncDefaultGeom();syncStretch();
  }catch(e){if(window.console)console.warn("[v174-a]",e);}
}
setInterval(function(){if(window.__v177Gate('tick174',450,200))tick();},200);/*v177效能節流*/
if(document.readyState!=="loading")tick();
else document.addEventListener("DOMContentLoaded",tick);
window.__v174a={captionFor:captionFor,CROP:CROP};
})();
