/* v146 多視窗還原（第一優先，audit_v146/audit_multiwindow.md 規格）：
   原版純非模態窗 Show（TStep 0x42d58e/TStretchForm 0x40a4ac/TStoreList 0x434edb/
   TEmploy_StoreMan 0x43c8b2/TChoiceStore 0x4394eb/TChoiceStoreType 0x439f36 等）與
   雙模式窗開店 Show（TManControl 0x43c85f/TSEdit 0x43acab/TSetCargo 0x43c27b/
   TWareHouseSet 0x43b9ca 等）改走非模態層多例並存；純模態 44 張維持 #overlay
   單例遮罩＋佇列/inert/Esc/noPause 語意不變。Show 含 BringToFront（0x5da1c4→0x5e83d0）、
   已開 Visible 檢查不重建（0x439554 等）＋InStore SetFocus 置前（0x4105cc）。
   不自創工作列/分頁；✕ 維持現況不增刪。手機 cascade/夾限/縮放為 HTML 適配（明標）。 */
var CS_WIN_PURE_NONMODAL={TStep:1,TStretchForm:1,TStoreList:1,TEmploy_StoreMan:1,TChoiceStore:1,TChoiceStoreType:1,TProgressForm:1,TLevelCheck:1};
var CS_WIN_STAY_ON_TOP={TStep:1,TStretchForm:1,TStoreList:1,TEmploy_StoreMan:1,TChoiceStore:1,TChoiceStoreType:1,TProgressForm:1,TManControl:1,TManControlSpeech:1,TSellProTalk:1,TSEdit:1,TSpecialDay:1,TLevelCheck:1};
/*v148 D4 最小化資格依DFM BorderIcons含biMinimize:TStretchForm@0x38dbf8/TStoreList@0x38d540預設三圖示,
  TMDIChild@0x321c28/TInStore@0x3122b4[biSystemMenu,biMinimize];其餘[]/[biSystemMenu]不可最小化(只限資格,不碰✕外觀待裁決)*/
var CS_WIN_MINIMIZABLE={TStretchForm:1,TStoreList:1,TMDIChild:1,TInStore:1};
var _winReg=new Map();
var _winSeq=0;
var _winPrevFocusBeforeModal=null;
function _winLayerEl(){
  var layer=document.querySelector("#winLayer");
  if(!layer){
    layer=document.createElement("div");
    layer.id="winLayer";
    var ov=document.querySelector("#overlay");
    if(ov&&ov.parentNode)ov.parentNode.insertBefore(layer,ov);
    else document.body.appendChild(layer);
  }
  return layer;
}
function _winModalOpen(){
  var ov=document.querySelector("#overlay");
  return !!(ov&&ov.style&&ov.style.display==="flex");
}
function isWindowOpen(cls){return _winReg.has(cls);}
function windowElement(cls){var r=_winReg.get(cls);return r?r.el:null;}
function topWindowCls(){
  var best=null,bestSeq=-1;
  _winReg.forEach(function(r,cls){if(r.seq>bestSeq){bestSeq=r.seq;best=cls;}});
  return best;
}
function _winRenumber(){
  /* fsStayOnTop 恆高於一般表單（DFM FormStyle 逐表，規格 5.4）：
     一般 40-44、stayOnTop 45-49、模態 #overlay z=50 不動。 */
  [false,true].forEach(function(stay){
    var band=[];
    _winReg.forEach(function(r){if(!!r.stayOnTop===stay)band.push(r);});
    band.sort(function(a,b){return a.seq-b.seq;});
    var base=stay?45:40;
    band.forEach(function(r,i){
      r.el.style.zIndex=String(band.length===1?base+4:base+Math.round(i*4/(band.length-1)));
    });
  });
  /*v148 D1 非聚焦視窗標題inactive色:作用窗(seq最大且無模態)navy,其餘灰(Win32 inactive caption);不加遮罩*/
  var _activeCls=_winModalOpen()?null:topWindowCls();
  _winReg.forEach(function(r,cls){r.el.classList.toggle("cs-win-inactive",cls!==_activeCls);});
}
function _winFit(r,availW,availH){
  /* v152 E1/E2/E3/E8/E15/E16 HTML適配:等比縮小塞入avail(預設視口-8,與.cs-win max同源),
     不放大、zoom無0.35下限(tile小格亦完整,標題/✕不出格);dfmBox/dfm94-wrap/自組根(data-dfm-client)皆fit。
     client max-height由CSS解除!important(E1 double shrink根因),此處再以important保險。 */
  try{
    var root=r.el.querySelector(":scope > .dfm94-wrap, :scope > .dfm94-box, :scope > [data-dfm-client]")||r.el.firstElementChild;
    if(!root)return;
    root.style.zoom="";root.style.maxHeight="none";root.style.minHeight="";
    var client=root.querySelector(":scope > .dfm94-client");
    if(client)client.style.setProperty("max-height","none","important");
    var tool=root.classList.contains("dfm94-bsToolWindow");
    var naturalW=0,naturalH=0;
    if(root.dataset&&root.dataset.dfmW){ /* dfmBox:Client+外框(dialog+6/+25,tool+4/+17) */
      naturalW=(+root.dataset.dfmW||0)+(tool?4:6);
      naturalH=(+root.dataset.dfmH||0)+(tool?17:25);
      root.style.width=naturalW+"px";
      /* 流式內容高/寬超過Client時以自然內容為準完整可見(E3),不橫捲不裁底 */
      naturalW=Math.max(naturalW,root.scrollWidth||0,client?client.scrollWidth+6:0);
      naturalH=Math.max(naturalH,root.scrollHeight||0);
      root.style.width=naturalW+"px";root.style.minHeight=naturalH+"px";
      var _laW=root.querySelector("#laScaleWrap"),_laI=root.querySelector("#laScaleInner");
      if(_laW&&_laI){_laI.style.transform="scale(1)";_laW.style.height="274px";naturalH=Math.max(naturalH,root.scrollHeight||0);root.style.minHeight=naturalH+"px";}
    }else if(root.dataset&&root.dataset.dfmClient&&!/dfm94-wrap/.test(root.className)){
      var m=/^(\d+)x(\d+)$/.exec(root.dataset.dfmClient);
      if(m){naturalW=+m[1]+6;naturalH=+m[2]+25;root.style.width=naturalW+"px";root.style.minHeight=naturalH+"px";
        naturalH=Math.max(naturalH,root.scrollHeight||0);root.style.minHeight=naturalH+"px";}
    }
    if(!naturalW){naturalW=Math.max(root.scrollWidth||0,root.offsetWidth||0);naturalH=Math.max(root.scrollHeight||0,root.offsetHeight||0);}
    if(!(naturalW>0)||!(naturalH>0))return;
    r._naturalW=naturalW;r._naturalH=naturalH;
    var avail=Math.max(80,availW||window.innerWidth-8);
    var availH2=Math.max(60,availH||window.innerHeight-8);
    var z=Math.min(1,avail/naturalW,availH2/naturalH);
    r._zoom=z;
    if(z<0.999&&"zoom" in root.style)root.style.zoom=String(Math.max(0.05,Math.round(z*1000)/1000));
  }catch(e){}
}
function _winClamp(r,userDrag){
  var el=r.el,vw=window.innerWidth,vh=window.innerHeight;
  var w=el.offsetWidth||0,h=el.offsetHeight||0;
  var left=parseFloat(el.style.left)||0,top=parseFloat(el.style.top)||0;
  if(userDrag){
    /*v153 D 拖曳邊界:原版top-level對話窗可部分拖出畫面(Win32),僅保留標題列40px可達;
      開窗/resize/cascade仍完整入鏡(HTML適配,手機不溢出)*/
    left=Math.max(-(w-40),Math.min(left,vw-40));
    top=Math.max(0,Math.min(top,vh-24));
  }else{
  /*HTML適配:窄於視口的窗完整入鏡(手機右緣不溢出),寬窗靠窗內捲動*/
  if(w<=vw-8)left=Math.max(4,Math.min(left,vw-w-4));
  else left=Math.max(4,Math.min(left,Math.max(4,vw-80)));
  /*v150 窗高放得下時完整入鏡(底部不切),放不下才保留標題可達*/
  if(h<=vh-8)top=Math.max(4,Math.min(top,vh-h-4));
  else top=Math.max(4,Math.min(top,Math.max(4,vh-40)));
  }
  el.style.left=Math.round(left)+"px";
  el.style.top=Math.round(top)+"px";
}
function _winDefaultPos(cls,el){
  var vw=window.innerWidth,vh=window.innerHeight;
  var w=el.offsetWidth||300,h=el.offsetHeight||200;
  var cascade=(_winReg.size%5)*18;
  var left,top;
  /*v153 D Position:poDesigned依DFM Left/Top對936x574主視窗等比(HTML適配縮放+clamp);
    poDesktopCenter置中於主視窗(stage)矩形,poScreenCenter置中於視口,兩者區分*/
  var _designed={TStep:[837,97],TEmploy_StoreMan:[442,189],TStoreList:[500,376]}[cls];
  var _pos=(typeof d94ChromeOf==="function")?d94ChromeOf(cls).position:null;
  if(_designed){
    left=Math.round(vw*_designed[0]/936);top=Math.round(vh*_designed[1]/574);
  }else if(_pos==="poDesktopCenter"){
    var _stage=document.querySelector("#stage");
    var _r=_stage?_stage.getBoundingClientRect():null;
    var off2=_winReg.size>1?cascade:0;
    if(_r&&_r.width>0){left=_r.left+(_r.width-w)/2+off2;top=_r.top+(_r.height-h)/2+off2;}
    else{left=(vw-w)/2+off2;top=(vh-h)/2+off2;}
  }else{ /* poScreenCenter 置中;v152 E16單窗不偏移,多窗才cascade偏移(HTML適配) */
    var off=_winReg.size>1?cascade:0;
    left=(vw-w)/2+off;top=(vh-h)/2+off;
  }
  return{left:left,top:top};
}
function focusWindow(cls,opts){
  var r=_winReg.get(cls);
  if(!r)return null;
  if(opts&&opts.restoreMin&&r.el.classList.contains("cs-win-min")){r.el.classList.remove("cs-win-min");_winRestoreTileMaxW(r);}/*v149 最小化窗再Show/點選還原(biMinimize:TStretchForm0x38dbf8/TStoreList0x38d540,MDI Show語意)*/
  r.seq=++_winSeq;
  _winRenumber();
  if((!opts||opts.focusContent!==false)&&!_winModalOpen()){
    var target=null;
    if(opts&&opts.focusEl&&r.el.contains(opts.focusEl))target=opts.focusEl;
    if(!target){
      /*v153 D Tab:標題列非DFM控件不在TabOrder,首焦點跳過標題列取首個控件*/
      var cands=r.el.querySelectorAll("input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),button:not([disabled]):not(.dfm94-close):not(.dfm-box-close),[tabindex=\"0\"]:not(.dfm88-title):not(.dfm94-title)");
      for(var i=0;i<cands.length;i++){
        if(cands[i].getClientRects&&cands[i].getClientRects().length){target=cands[i];break;}
      }
    }
    try{(target||r.el).focus({preventScroll:true});}catch(e){}
  }
  return r.el;
}
function _winDefaultOnClose(cls){
  /* 關閉行為對齊（規格計數 9）：d88 清理與模態路徑共用同一函數，避免遺漏/重複；
     Employ FormClose（0x4d4ea4）清應徵者批次；Stretch 同步縮小圖狀態。 */
  if(cls==="TWareHouseSet"&&typeof d88Cleanup==="function")d88Cleanup("warehouse");
  else if(cls==="TSetCargo"&&typeof d88Cleanup==="function")d88Cleanup("setcargo");
  else if(cls==="TEmploy_StoreMan"){
    try{if(document.querySelector("#candHire")&&typeof _unfreezeCandExpiry==="function")_unfreezeCandExpiry();}catch(e){}
    try{
      if(typeof candidates!=="undefined"&&Array.isArray(candidates)&&candidates.length){
        candidates=[];
        if(typeof G!=="undefined"&&G)G._candExpireAt=0;
      }
    }catch(e){}
  }
  if(cls==="TStretchForm"){
    try{window._stretchOpen=false;}catch(e){}
    try{if(typeof d95MdiIcon==="function")d95MdiIcon("城市縮小圖",true);}catch(e){}
    try{if(typeof draw==="function")draw();}catch(e){}
  }
}
function showWindow(cls,html,opts){
  opts=opts||{};
  var layer=_winLayerEl();
  var existing=_winReg.get(cls);
  if(existing){
    if(!opts.refresh){ /* 已開不重建只聚焦（Visible 檢查＋SetFocus 置前證據） */
      return focusWindow(cls,Object.assign({},opts,{restoreMin:true}));
    }
    var active=document.activeElement;
    var activeKey=null;
    if(active&&existing.el.contains(active)){
      if(active.id)activeKey="#"+active.id;
      else if(active.getAttribute&&active.getAttribute("data-dfm89"))activeKey='[data-dfm89="'+active.getAttribute("data-dfm89")+'"]';
      else if(active.getAttribute&&active.getAttribute("data-d90-act"))activeKey='[data-d90-act="'+active.getAttribute("data-d90-act")+'"]';
    }
    existing.el.innerHTML=typeof html==="string"?html:"";
    if(opts.onClose)existing.onClose=opts.onClose;
    if(opts.stayOnTop!=null)existing.stayOnTop=!!opts.stayOnTop;
    if(opts.draggable!=null)existing.draggable=!!opts.draggable;
    _winFit(existing);
    _winClamp(existing);
    var restore=activeKey?existing.el.querySelector(activeKey):null;
    return focusWindow(cls,{focusContent:opts.focusContent,focusEl:restore&&!restore.disabled?restore:null});
  }
  var el=document.createElement("div");
  el.className="cs-win";
  el.setAttribute("data-win",cls);
  el.setAttribute("role","dialog");
  el.setAttribute("aria-modal","false");
  el.tabIndex=-1;
  el.innerHTML=typeof html==="string"?html:"";
  var borderEl=el.querySelector("[data-d94-border]");
  var border=borderEl?borderEl.getAttribute("data-d94-border"):null;
  var label=opts.label||null;
  if(!label){
    var capEl=el.querySelector("[data-dfm-caption]");
    if(capEl)label=capEl.getAttribute("data-dfm-caption");
  }
  if(!label){
    var titleEl=el.querySelector(".dfm88-title,.dfm94-title,.choice-store-title");
    if(titleEl)label=(titleEl.textContent||"").trim();
  }
  el.setAttribute("aria-label",label||cls);
  var r={
    el:el,cls:cls,seq:++_winSeq,
    stayOnTop:opts.stayOnTop!=null?!!opts.stayOnTop:!!CS_WIN_STAY_ON_TOP[cls],
    /* bsNone 無邊框不可拖曳（DFM BorderStyle 證據）；bsDialog/bsToolWindow 標題列可拖 */
    draggable:opts.draggable!=null?!!opts.draggable:border!=="bsNone",
    onClose:opts.onClose||null,
    prevFocus:document.activeElement
  };
  _winReg.set(cls,r);
  layer.appendChild(el);
  _winFit(r);
  var pos=(opts.pos&&typeof opts.pos==="object")?opts.pos:_winDefaultPos(cls,el);
  el.style.left=Math.round(pos.left)+"px";
  el.style.top=Math.round(pos.top)+"px";
  _winClamp(r);
  /*v152 E8 開窗後以最終高重clamp(StoreList提示列等動態插入後底不出視口);使用者已拖曳則不搶位置*/
  (function(rr){var px=rr.el.style.left,py=rr.el.style.top;
    var again=function(){if(_winReg.get(rr.cls)===rr&&rr.el.style.left===px&&rr.el.style.top===py){_winClamp(rr);px=rr.el.style.left;py=rr.el.style.top;}};
    if(window.requestAnimationFrame)requestAnimationFrame(again);
    setTimeout(again,120);setTimeout(again,400);})(r);
  _winRenumber();
  if(cls==="TStretchForm"){try{if(typeof _syncStretchOpen==="function")_syncStretchOpen();}catch(e){}}
  return focusWindow(cls,opts);
}
function hideWindow(cls,opts){
  opts=opts||{};
  var r=_winReg.get(cls);
  if(!r)return false;
  /*v148 D7 silent只抑制焦點還原,仍執行清理;否決(caNone)僅force跳過(首畫面全重置)。
    keepState為既有v146「先離開保留應徵者」明示例外(candExit),不跑清理。*/
  if(!opts.force&&r.onClose&&r.onClose()===false)return false;
  if(!opts.keepState)_winDefaultOnClose(cls);
  _winReg.delete(cls);
  if(r.el.parentNode)r.el.parentNode.removeChild(r.el);
  _winRenumber();
  if(cls==="TStretchForm"&&opts.silent){
    try{window._stretchOpen=false;if(typeof draw==="function")draw();}catch(e){}
  }
  if(!_winModalOpen()&&!opts.keepFocus&&!opts.silent){/*v148 D7 silent不還焦點*/
    var top=topWindowCls();
    if(top)focusWindow(top,{focusContent:false});
    else if(r.prevFocus&&r.prevFocus.isConnected&&r.prevFocus.focus){
      try{r.prevFocus.focus({preventScroll:true});}catch(e){}
    }
  }
  return true;
}
function closeAllWindows(opts){
  opts=opts||{};
  var keys=[];
  _winReg.forEach(function(r,cls){if(!opts.only||opts.only[cls])keys.push(cls);});/*v148 D5 only過濾*/
  keys.forEach(function(cls){hideWindow(cls,{silent:opts.silent!==false,keepFocus:true,force:!!opts.force,keepState:!!opts.keepState});});
}
/* 點選置前（Show/SetFocus BringToFront）＋標題列拖曳（bsNone 除外） */
document.addEventListener("pointerdown",function(e){
  if(e.button!==0)return;
  var t=e.target;
  if(!t||!t.closest)return;
  var win=t.closest(".cs-win");
  if(!win)return;
  var cls=win.getAttribute("data-win");
  var r=_winReg.get(cls);
  if(!r)return;
  focusWindow(cls,{focusContent:false,restoreMin:true});
  if(!r.draggable)return;
  if(t.closest("button,input,select,textarea,a,label"))return;
  var title=t.closest(".dfm88-title,.dfm94-title,.dfm94-box > h2,.choice-store-title,#choiceStoreTypeBox > h2,.setup-steps");
  if(!title&&t!==win)return;
  var sx=e.clientX,sy=e.clientY;
  var ox=parseFloat(win.style.left)||0,oy=parseFloat(win.style.top)||0;
  var pid=e.pointerId;
  var mv=function(ev){
    if(pid!=null&&ev.pointerId!==pid)return;
    win.style.left=Math.round(ox+ev.clientX-sx)+"px";
    win.style.top=Math.round(oy+ev.clientY-sy)+"px";
    _winClamp(r,true);
  };
  var up=function(ev){
    if(ev&&pid!=null&&ev.pointerId!==pid)return;
    document.removeEventListener("pointermove",mv);
    document.removeEventListener("pointerup",up);
    document.removeEventListener("pointercancel",up);
    window.removeEventListener("blur",up);
  };
  try{if(title&&title.setPointerCapture&&pid!=null)title.setPointerCapture(pid);}catch(err){}
  document.addEventListener("pointermove",mv);
  document.addEventListener("pointerup",up);
  document.addEventListener("pointercancel",up);
  window.addEventListener("blur",up);
});
document.addEventListener("focusin",function(e){
  var t=e.target;
  if(!t||!t.closest)return;
  var win=t.closest(".cs-win");
  if(!win)return;
  var cls=win.getAttribute("data-win");
  var r=_winReg.get(cls);
  if(r&&r.seq!==_winSeq){r.seq=++_winSeq;_winRenumber();}
});
document.addEventListener("keydown",function(e){
  if(_winModalOpen())return; /* 模態層 Esc/Tab 語意維持 orig-assets，不干擾 */
  var active=document.activeElement;
  var win=active&&active.closest?active.closest(".cs-win"):null;
  if(e.altKey&&!e.ctrlKey&&!e.metaKey&&win){
    var cls0=win.getAttribute("data-win"),r0=_winReg.get(cls0);
    if(!r0||!r0.draggable)return;
    var step=e.shiftKey?64:16;
    var d={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
    if(d){
      e.preventDefault();
      win.style.left=Math.round((parseFloat(win.style.left)||0)+d[0])+"px";
      win.style.top=Math.round((parseFloat(win.style.top)||0)+d[1])+"px";
      _winClamp(r0,true);
      return;
    }
    if(e.key==="Home"){
      e.preventDefault();
      var p=_winDefaultPos(cls0,win);
      win.style.left=Math.round(p.left)+"px";
      win.style.top=Math.round(p.top)+"px";
      _winClamp(r0);
      return;
    }
  }
  if(e.key!=="Escape"||e.repeat||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey)return;
  if(!_winReg.size)return;
  /* 開店 Esc 守門（與模態路徑同語意）：setup 窗不被 Esc 誤關 */
  if(typeof G!=="undefined"&&G&&G._setupBranch&&G.step===2&&typeof setupStep1==="function"){
    if(isWindowOpen("TChoiceStoreType")||isWindowOpen("TMDIChild")){setupStep1(true);return;}
  }
  if(typeof G!=="undefined"&&G&&G._setupBranch&&typeof cancelBranchSetup==="function"){
    if(isWindowOpen("TMDIChild")||isWindowOpen("TChoiceStoreType")){cancelBranchSetup();return;}
  }
  if(typeof G!=="undefined"&&G&&G.phase==="setup"&&(isWindowOpen("TChoiceStore")||isWindowOpen("TMDIChild")||isWindowOpen("TChoiceStoreType"))){
    try{if(typeof msg==="function")msg("開店流程進行中，請依畫面按鈕往下進行（或按「上一步」返回）。");}catch(err){}
    return;
  }
  if(!win)return; /* 焦點不在非模態窗時 Esc 不關背景窗（HTML 適配） */
  var cls=win.getAttribute("data-win");
  if(cls==="TWareHouseSet"){
    var wh=win.querySelector('[data-d88-wh="cancel"]');
    if(wh){wh.click();return;}
  }
  if(cls==="TSetCargo"){
    var cg=win.querySelector('[data-d88-cargo="cancel"]');
    if(cg){cg.click();return;}
  }
  if(cls==="TStep")return; /* 步驟窗不被 Esc 誤關（規格風險 1） */
  hideWindow(cls);
});
window.addEventListener("resize",function(){
  _winReg.forEach(function(r){_winRestoreTileMaxW(r);_winFit(r);_winClamp(r);});/*v148 D6 resize離開tile排列還原maxWidth*/
});
/* 模態層互動：模態開啟時非模態層保留顯示但不可操作（遮罩攔截＋inert），
   關閉後焦點回原非模態窗。模態內容不取代非模態窗（規格計數 8）。 */
(function(){
  if(typeof showOverlay==="function"&&!showOverlay._winmgr){
    var _showOrig=showOverlay;
    var _showWrapped=function(html,nested,keepStack){
      var wasOpen=_winModalOpen();
      if(!wasOpen){
        var ae=document.activeElement;
        _winPrevFocusBeforeModal=(ae&&ae.closest&&ae.closest(".cs-win"))?ae:null;
      }
      var r=_showOrig(html,nested,keepStack);
      if(_winModalOpen()){
        var layer=_winLayerEl();
        layer.inert=true;
        layer.setAttribute("aria-hidden","true");
      }
      _winRenumber();/*v148 D1 模態開啟時非模態窗標題全inactive*/
      return r;
    };
    _showWrapped._winmgr=true;
    showOverlay=_showWrapped;
  }
  if(typeof hideOverlay==="function"&&!hideOverlay._winmgr){
    var _hideOrig=hideOverlay;
    var _hideWrapped=function(){
      if(!_winModalOpen()&&_winReg.size){
        /* 窗內確定/取消/✕ 沿用既有 hideOverlay() 呼叫：模態未開時改關所在非模態窗，
           獨立關閉不影響其他窗；模態開啟時維持原模態關閉語意。 */
        var target=null;
        var ev=window.event;
        if(ev&&ev.target&&ev.target.closest&&ev.target.isConnected){
          target=ev.target.closest(".cs-win");
        }
        if(!target){
          var ae=document.activeElement;
          if(ae&&ae.closest)target=ae.closest(".cs-win");
        }
        if(target){
          hideWindow(target.getAttribute("data-win"));
          return;
        }
      }
      var r=_hideOrig();
      if(!_winModalOpen()){
        var layer=_winLayerEl();
        layer.inert=false;
        layer.removeAttribute("aria-hidden");
        if(_winPrevFocusBeforeModal&&_winPrevFocusBeforeModal.isConnected){
          try{_winPrevFocusBeforeModal.focus({preventScroll:true});}catch(e){}
        }
        _winPrevFocusBeforeModal=null;
      }
      _winRenumber();/*v148 D1 模態關閉後作用窗標題回復navy*/
      return r;
    };
    _hideWrapped._winmgr=true;
    hideOverlay=_hideWrapped;
  }
})();

/* v147 Windows多視窗還原（audit_v147/audit_multiwindow.md）：
   1) 巢狀模態多窗同框：原版 ManControl->AttackForm(0x4c1603)->AttackActive(0x4dc072)
      三層同框、下層可見不可操作。HTML _overlayStack 原把下層移出DOM只剩一扇；
      此處在 nested 開啟前把下層視窗快照為 inert 克隆留在畫面（去id、防重複操作），
      hide 還原下層時移除克隆。克隆僅視覺承載，狀態仍由 _overlayStack 節點還原。
   2) 視窗選單真功能：Cascade 0x4104f4/Tile 0x4104fc/全部最小化 0x410504/全部關閉 0x4273d0。
   3) TLevelCheck CS 純非模態（Show 0x43a1d5；ShowModal 0x50ffe8 屬SF版）已加入純非模態表。 */
var _modalClones=[];
function _modalStackLayer(){
  var layer=document.querySelector("#modalStackLayer");
  if(!layer){layer=document.createElement("div");layer.id="modalStackLayer";layer.setAttribute("aria-hidden","true");
    var ov=document.querySelector("#overlay");
    if(ov&&ov.parentNode)ov.parentNode.insertBefore(layer,ov);else document.body.appendChild(layer);}
  return layer;
}
function _modalCloneCurrent(){
  var box=document.querySelector("#overlayBox");if(!box||!box.childNodes.length)return;
  var r=box.getBoundingClientRect();if(!r.width)return;
  var clone=document.createElement("div");clone.className="modal-stack-clone cs-win-inactive";clone.inert=true;/*v148 D1 巢狀模態下層clone標題inactive*/
  clone.style.left=Math.max(4,r.left-28)+"px";clone.style.top=Math.max(4,r.top-28)+"px";
  clone.style.width=r.width+"px";clone.style.height=r.height+"px";clone.style.border="0";clone.style.boxSizing="border-box";/*v152 E11 clone不另加邊框擠壓內容裁切*/
  var inner=box.cloneNode(true);inner.removeAttribute("id");
  inner.querySelectorAll("[id]").forEach(function(e){e.removeAttribute("id");});
  inner.querySelectorAll("button,input,select,textarea,a").forEach(function(e){e.disabled=true;e.tabIndex=-1;});
  inner.style.transform="";inner.style.margin="0";inner.style.width="100%";inner.style.height="100%";inner.style.boxSizing="border-box";inner.style.overflow="hidden";inner.style.maxHeight="none";
  clone.appendChild(inner);_modalStackLayer().appendChild(clone);_modalClones.push(clone);
}
function _modalClonePop(){var c=_modalClones.pop();if(c&&c.parentNode)c.parentNode.removeChild(c);}
function _modalCloneClear(){while(_modalClones.length)_modalClonePop();}
(function(){
  if(typeof showOverlay==="function"&&!showOverlay._v147){
    var _s0=showOverlay;
    var _s1=function(html,nested,keepStack){
      var wasOpen=_winModalOpen();
      if(wasOpen&&nested)_modalCloneCurrent();
      else if(wasOpen&&!keepStack)_modalCloneClear();
      else if(!wasOpen)_modalCloneClear();
      return _s0(html,nested,keepStack);
    };
    _s1._v147=true;_s1._winmgr=true;showOverlay=_s1;
  }
  if(typeof hideOverlay==="function"&&!hideOverlay._v147){
    var _h0=hideOverlay;
    var _h1=function(){
      var stackLen=0;try{stackLen=(typeof _overlayStack!=="undefined"&&Array.isArray(_overlayStack))?_overlayStack.length:0;}catch(e){}
      var wasOpen=_winModalOpen();
      var r=_h0();
      if(wasOpen&&stackLen>0)_modalClonePop();
      if(!_winModalOpen())_modalCloneClear();
      return r;
    };
    _h1._v147=true;_h1._winmgr=true;hideOverlay=_h1;
  }
})();
function _winRestoreTileMaxW(r){if(r._tileMaxW!=null){r.el.style.maxWidth=r._tileMaxW;r._tileMaxW=null;}}/*v148 D6*/
function cascadeWindows(){
  var i=0;_winReg.forEach(function(r){r.el.classList.remove("cs-win-min");_winRestoreTileMaxW(r);_winFit(r);/*v152 E2 cascade離開tile還原視口zoom*/
    r.el.style.left=(24+i*28)+"px";r.el.style.top=(48+i*28)+"px";_winClamp(r);r.seq=++_winSeq;i++;});
  _winRenumber();
}
function tileWindows(){
  var wins=[];_winReg.forEach(function(r){wins.push(r);});
  if(!wins.length)return;
  var cols=Math.ceil(Math.sqrt(wins.length)),rows=Math.ceil(wins.length/cols);
  var cw=Math.floor(window.innerWidth/cols),ch=Math.floor((window.innerHeight-40)/rows);
  wins.forEach(function(r,i){r.el.classList.remove("cs-win-min");
    if(r._tileMaxW==null)r._tileMaxW=r.el.style.maxWidth||"";/*v148 D6 tile前保存原maxWidth*/
    /*v152 E2 tile依格子重算zoom,標題尾與✕完整在格內不出視口(HTML適配)*/
    _winFit(r,cw-8,ch-8);
    r.el.style.left=(4+(i%cols)*cw)+"px";r.el.style.top=(44+Math.floor(i/cols)*ch)+"px";
    r.el.style.maxWidth=(cw-8)+"px";});
  _winRenumber();
}
function minimizeAllWindows(){_winReg.forEach(function(r,cls){if(CS_WIN_MINIMIZABLE[cls])r.el.classList.add("cs-win-min");});}/*v148 D4 全部最小化僅biMinimize資格窗*/
function restoreWindow(cls){var r=_winReg.get(cls);if(r){r.el.classList.remove("cs-win-min");_winRestoreTileMaxW(r);focusWindow(cls,{focusContent:false});}}/*v148 D6 restore還原maxWidth*/
document.addEventListener("dblclick",function(e){
  var t=e.target;if(!t||!t.closest)return;
  var title=t.closest(".dfm88-title,.dfm94-title,.choice-store-title,#choiceStoreTypeBox > h2");
  if(!title)return;var win=t.closest(".cs-win");if(!win)return;
  var _cls=win.getAttribute("data-win");if(!CS_WIN_MINIMIZABLE[_cls])return;/*v148 D4 無biMinimize雙擊不最小化*/
  win.classList.toggle("cs-win-min");
  if(!win.classList.contains("cs-win-min")){var _r=_winReg.get(_cls);if(_r)_winRestoreTileMaxW(_r);}/*v148 D6*/
});
document.addEventListener("click",function(e){
  var t=e.target;if(!t||!t.closest)return;
  var item=t.closest(".v132-menu-item");if(!item)return;
  var label=(item.textContent||"").replace("✓","").trim();
  var act=null;
  if(label==="視窗重疊顯示")act=cascadeWindows;
  else if(label==="視窗並排顯示")act=tileWindows;
  else if(label==="全部最小化")act=minimizeAllWindows;
  else if(label==="全部關閉")act=function(){closeAllWindows({silent:false,only:{TStretchForm:1,TMDIChild:1,TInStore:1}});};/*v148 D5 Close All 0x4273d0僅MDI子窗+TStretchForm,不關一般對話窗*/
  if(!act)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  var panel=item.closest(".v132-menu-panel");
  /*v152 視窗選單攔截後清ui選單狀態,否則openBtn殘留使下次點視窗選單誤判toggle關閉打不開*/
  if(typeof window._v132CloseMenu==="function")window._v132CloseMenu(false);else if(panel)panel.remove();
  document.querySelectorAll("#menubar .dead-menu[aria-expanded=\"true\"]").forEach(function(b){b.setAttribute("aria-expanded","false");});
  act();
},true);
