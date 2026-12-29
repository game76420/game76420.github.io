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
/*v166 推翻v148 D4:TCustomForm.CreateParams@0x5d8378依BorderStyle遮罩BorderIcons——
  bsDialog只留[biSystemMenu,biHelp](&=0x09@0x5d847c)、bsToolWindow只留[biSystemMenu](&=0x01@0x5d84c7)、
  bsNone清空。故TStoreList(bsDialog)/TStretchForm(bsToolWindow)雖DFM未明寫預設三圖示,
  有效圖示只有biSystemMenu,原版無最小化鈕、不可最小化(audit_v166_a G1)。
  有效biMinimize僅TInStore/TMDIChild(明寫[biSystemMenu,biMinimize],bsSizeable預設不遮罩)與TMainForm(瀏覽器窗不入winLayer)。
  TAB_WIN六窗為張書維指定追加外殼,納入最小化屬外殼追加明標(見CS_WIN_TAB)。✕存廢待裁決不碰。*/
var CS_WIN_MINIMIZABLE={TMDIChild:1,TInStore:1};
var CS_WIN_TAB={TOpsWin:1,TWareHouseSetWin:1,TManControlWin:1,TMediaProWin:1,TAttackFormWin:1,TMoneyControlWin:1};/*v166 外殼追加:六分頁浮窗比照原版窗行為(最小化/全部關閉/系統選單)*/
function _winMinimizable(cls){return !!(CS_WIN_MINIMIZABLE[cls]||CS_WIN_TAB[cls]);}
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
  /*v167 A1 #winLayer CSS z-index:40 形成 stacking context,子窗 z45-49 只在層內有效,
    fsNormal模態#overlay z44 實際蓋住全部stayOnTop窗,與audit_v166_a G3(fsStayOnTop=
    WS_EX_TOPMOST,浮於fsNormal模態之上)不符。改inline z-index:auto解除context,
    子窗z40-49與模態44/50、MDI框39/49同域競爭(HTML適配實作,證據G3)。*/
  if(layer.style.zIndex!=="40")layer.style.zIndex="40";/*v172 修復(實測):v167 inline z-index:auto使#winLayer整層繪於MDI框(z39/37)之下,營運窗配置入口hit-test命中商店SVG按不到(tools_v172_b問題2);改z40與CSS同源,子窗40-49在層內排序,MDI退下39/非作用37在層下、點商店置前49在層上,模態#overlay44/50仍在層上。stayOnTop窗在fsNormal模態下被蓋為已知取捨(模態時winLayer本即inert)*/
  return layer;
}
function _winModalOpen(){
  var ov=document.querySelector("#overlay");
  return !!(ov&&ov.style&&ov.style.display==="flex");
}
function isWindowOpen(cls){return _winReg.has(cls);}
function windowElement(cls){var r=_winReg.get(cls);return r?r.el:null;}
function topWindowCls(skipMin){
  var best=null,bestSeq=-1;
  _winReg.forEach(function(r,cls){
    if(skipMin&&r.el.classList.contains("cs-win-min"))return;/*v167 A3 最小化窗非作用窗*/
    if(r.seq>bestSeq){bestSeq=r.seq;best=cls;}});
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
  /*v167 A2 z分帶每帶僅5個整數值(40-44/45-49,模態44/50夾限),同帶>5窗必然碰撞
    (audit_v166_b候選26,v166列partial)。碰撞時以DOM序決勝:同帶超額才依seq重排
    子節點(appendChild會丟焦點,故保存並還原焦點與輸入選取),平時不動DOM(HTML適配)。*/
  if(!_winRenumber._busy){
    var _need=false;
    [false,true].forEach(function(stay){var n=0;_winReg.forEach(function(r){if(!!r.stayOnTop===stay)n++;});if(n>5)_need=true;});
    if(_need){
      var _layer=_winLayerEl(),_sorted=[];
      _winReg.forEach(function(r){_sorted.push(r);});
      _sorted.sort(function(a,b){return a.seq-b.seq;});
      var _cur=Array.prototype.filter.call(_layer.children,function(el){return el.classList&&el.classList.contains("cs-win");});
      var _same=_cur.length===_sorted.length&&_sorted.every(function(r,i){return _cur[i]===r.el;});
      if(!_same){
        _winRenumber._busy=true;
        var _ae=document.activeElement,_ss=null,_se=null;
        try{if(_ae&&typeof _ae.selectionStart==="number"){_ss=_ae.selectionStart;_se=_ae.selectionEnd;}}catch(e){}
        _sorted.forEach(function(r){_layer.appendChild(r.el);});
        if(_ae&&_ae.isConnected&&document.activeElement!==_ae){
          try{_ae.focus({preventScroll:true});
            if(_ss!=null&&_ae.setSelectionRange)_ae.setSelectionRange(_ss,_se);}catch(e){}
        }
        _winRenumber._busy=false;
      }
    }
  }
  /*v148 D1 非聚焦視窗標題inactive色:作用窗(seq最大且無模態)navy,其餘灰(Win32 inactive caption);不加遮罩
    v167 A3 作用窗排除最小化停靠窗(Win32最小化窗不取得作用狀態,標題不應navy)*/
  var _activeCls=_winModalOpen()?null:topWindowCls(true);
  _winReg.forEach(function(r,cls){r.el.classList.toggle("cs-win-inactive",cls!==_activeCls);});
}
var _winSafeAreaCache=null;
function _winSafeArea(){
  if(_winSafeAreaCache)return _winSafeAreaCache;
  var v={t:0,r:0,b:0,l:0};
  try{
    var probe=document.createElement("div");
    probe.style.cssText="position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;"+
      "padding-top:env(safe-area-inset-top);padding-right:env(safe-area-inset-right);"+
      "padding-bottom:env(safe-area-inset-bottom);padding-left:env(safe-area-inset-left)";
    document.body.appendChild(probe);
    var cs=getComputedStyle(probe);
    v={t:parseFloat(cs.paddingTop)||0,r:parseFloat(cs.paddingRight)||0,b:parseFloat(cs.paddingBottom)||0,l:parseFloat(cs.paddingLeft)||0};
    probe.remove();
  }catch(e){}
  _winSafeAreaCache=v;
  return v;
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
    /*v167 A17 bsSizeable窗使用者拉邊尺寸優先:舊版_winFit以DFM Client寬覆寫root.style.width,
      拉邊當下呼叫_winFit即彈回原寬,縮放等同無效(bsSizeable僅TInStore/TMDIChild/TMainForm
      預設,audit_v166_a §2.1;其餘邊框不可縮放不變)。userW/userH由邊緣/鍵盤縮放寫入。*/
    if(r._userW){root.style.width=r._userW+"px";naturalW=r._userW;}
    if(r._userH){root.style.minHeight=r._userH+"px";naturalH=r._userH;}
    if(!(naturalW>0)||!(naturalH>0))return;
    r._naturalW=naturalW;r._naturalH=naturalH;
    /*v166 手機:fit扣safe-area inset(與模態#overlay padding同源)+visualViewport(鍵盤/網址列伸縮與模態fit同源,HTML適配)*/
    var _sa=_winSafeArea();
    var _vvw=(window.visualViewport&&window.visualViewport.width)||window.innerWidth;
    var _vvh=(window.visualViewport&&window.visualViewport.height)||window.innerHeight;
    var avail=Math.max(80,availW||(_vvw-8-_sa.l-_sa.r));
    var availH2=Math.max(60,availH||(_vvh-8-_sa.t-_sa.b));
    var z=Math.min(1,avail/naturalW,availH2/naturalH);
    r._zoom=z;
    if(z<0.999&&"zoom" in root.style)root.style.zoom=String(Math.max(0.05,Math.round(z*1000)/1000));
    /*v166 zoom命中區補償:標題✕::after擴張量除以zoom,視覺尺寸不變、命中不隨zoom縮小(CSS --cs-zoom)*/
    try{r.el.style.setProperty("--cs-zoom",String(Math.max(0.05,Math.min(1,z))));}catch(e2){}
  }catch(e){}
}
function _winClamp(r,userDrag){
  var el=r.el;
  /*v167 A20 clamp與fit同源visualViewport+safe-area(舊版用innerWidth/Height,
    手機鍵盤/網址列伸縮時fit已縮、clamp卻以舊視口夾限,窗可被夾到鍵盤後;HTML適配)*/
  var vw=(window.visualViewport&&window.visualViewport.width)||window.innerWidth;
  var vh=(window.visualViewport&&window.visualViewport.height)||window.innerHeight;
  var _sa=_winSafeArea();
  var w=el.offsetWidth||0,h=el.offsetHeight||0;
  var left=parseFloat(el.style.left)||0,top=parseFloat(el.style.top)||0;
  if(userDrag&&(vw<=900||vh<=500)){
    /*v172 HTML適配:手機直/橫式拖曳完整入鏡,最小化/關閉鈕不出界(tools_v172_b問題5/6:
      直式拖曳後right442>390最小化鈕x397-401按不到、橫式bottom407>390);放不下才貼左/上*/
    left=(w<=vw-8-_sa.l-_sa.r)?Math.max(4+_sa.l,Math.min(left,vw-w-4-_sa.r)):(4+_sa.l);
    top=(h<=vh-8-_sa.t-_sa.b)?Math.max(4+_sa.t,Math.min(top,vh-h-4-_sa.b)):(4+_sa.t);
  }else if(userDrag){
    /*v153 D 拖曳邊界:原版top-level對話窗可部分拖出畫面(Win32),僅保留標題列40px可達;
      開窗/resize/cascade仍完整入鏡(HTML適配,手機不溢出)*/
    left=Math.max(-(w-40)+_sa.l,Math.min(left,vw-40-_sa.r));
    top=Math.max(_sa.t,Math.min(top,vh-24-_sa.b));
  }else{
  /*HTML適配:窄於視口的窗完整入鏡(手機右緣不溢出),寬窗靠窗內捲動*/
  if(w<=vw-8-_sa.l-_sa.r)left=Math.max(4+_sa.l,Math.min(left,vw-w-4-_sa.r));
  else left=4+_sa.l;/*v173(audit_v173_d問題3):放不下貼左,標題/關閉鈕入鏡內容窗內捲動;舊版left可至vw-80關閉鈕出界*/
  /*v150 窗高放得下時完整入鏡(底部不切)*/
  if(h<=vh-8-_sa.t-_sa.b)top=Math.max(4+_sa.t,Math.min(top,vh-h-4-_sa.b));
  else top=4+_sa.t;/*v173(audit_v173_d問題3):放不下貼上,舊版top可至vh-40致bottom溢出55px+*/
  }
  el.style.left=Math.round(left)+"px";
  el.style.top=Math.round(top)+"px";
}
function _winDefaultPos(cls,el){
  var vw=window.innerWidth,vh=window.innerHeight;
  var w=el.offsetWidth||300,h=el.offsetHeight||200;
  /*v166 cascade偏移依視口寬縮放(HTML適配):窄視口多窗標題列至少露一條,不靠clamp疊回*/
  var cascade=(_winReg.size%5)*Math.max(8,Math.min(18,Math.round(vw/48)));
  var left,top;
  /*v153 D Position:poDesigned依DFM Left/Top對936x574主視窗等比(HTML適配縮放+clamp);
    poDesktopCenter置中於主視窗(stage)矩形,poScreenCenter置中於視口,兩者區分*/
  /*v166 poDesigned八張全表(DFM Left/Top,audit_v166_a §2.3):非模態三張+模態五張若走winLayer亦定位*/
  var _designed={TStep:[837,97],TEmploy_StoreMan:[442,189],TStoreList:[500,376],
    TAttackActive:[377,253],TSEditProSpeech:[347,241],TSellStore:[384,351],
    TTestForm1:[332,409],TTestForm2:[344,207]}[cls];
  var _pos=(typeof d94ChromeOf==="function")?d94ChromeOf(cls).position:null;
  /*v169 B TAB_WIN六窗外殼cls查不到chrome表,Position由ui.js _tabWinShell data-v167-pos承接原表單
    (stock/branch/fin poDesktopCenter);舊版Alt+Home回位一律poScreenCenter與開窗定位不一致*/
  var _shellPos=el&&el.querySelector?el.querySelector("[data-v167-pos]"):null;
  if(_shellPos)_pos=_shellPos.getAttribute("data-v167-pos");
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
  if(opts&&opts.restoreMin&&r.el.classList.contains("cs-win-min")){_winDockRestore(cls);}/*v166 最小化窗再Show/點選還原回停靠前原位(Win32還原語意;資格見CS_WIN_MINIMIZABLE)*/
  r.seq=++_winSeq;
  _winRenumber();
  if((!opts||opts.focusContent!==false)&&!_winModalOpen()){
    var target=null;
    if(opts&&opts.focusEl&&r.el.contains(opts.focusEl))target=opts.focusEl;
    if(!target){
      /*v153 D Tab:標題列非DFM控件不在TabOrder,首焦點跳過標題列取首個控件*/
      /*v167 A21 首焦點排除標題列系統/最小化/最大化/關閉鈕(data-win-btn):舊版button選擇器
        只排除close類,開窗焦點可能落在sys/min鈕而非首個DFM控件(HTML適配)*/
      var cands=Array.prototype.slice.call(r.el.querySelectorAll("input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),button:not([disabled]):not([data-win-btn]):not(.dfm94-close):not(.dfm-box-close),[tabindex]:not([data-win-btn]):not(.dfm88-title):not(.dfm94-title)"));
      /*v170 B 首焦點依TabOrder:正tabIndex(DFM WinControl序)先行、tabIndex0圖形鈕適配在後,
        tabIndex<0(非Tab停點)排除;舊版DOM序首個且含tabIndex=-1鈕,與DFM TabOrder首焦點不符*/
      cands=cands.filter(function(e){return e.tabIndex>=0&&e.getClientRects&&e.getClientRects().length;});
      cands.sort(function(a,b){return (a.tabIndex>0?a.tabIndex:1e9)-(b.tabIndex>0?b.tabIndex:1e9);});
      if(cands.length)target=cands[0];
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
    /*v167 A22 已開窗refresh保留焦點控件輸入值/選取與各捲動區位置:原版Show(0x5da1c4)
      不重建表單、控件狀態保留(audit_v166_a §4.1已開只聚焦);舊版innerHTML整段取代,
      輸入中文字與清單捲動歸零。僅保留焦點控件值(其餘以新HTML為準,不擋資料更新)。*/
    var _keepVal=null,_keepScroll=[];
    if(active&&existing.el.contains(active)&&("value" in active)){
      _keepVal={key:activeKey,value:active.value,checked:!!active.checked,
        ss:(typeof active.selectionStart==="number")?active.selectionStart:null,
        se:(typeof active.selectionEnd==="number")?active.selectionEnd:null};
    }
    existing.el.querySelectorAll("*").forEach(function(e){
      if(e.scrollTop>0||e.scrollLeft>0){
        var k=e.id?"#"+e.id:(e.getAttribute&&e.getAttribute("data-dfm89")?'[data-dfm89="'+e.getAttribute("data-dfm89")+'"]':null);
        if(k)_keepScroll.push({key:k,top:e.scrollTop,left:e.scrollLeft});
      }
    });
    existing.el.innerHTML=typeof html==="string"?html:"";
    _keepScroll.forEach(function(k){var e=existing.el.querySelector(k.key);
      if(e){e.scrollTop=k.top;e.scrollLeft=k.left;}});
    if(_keepVal&&_keepVal.key){var _kv=existing.el.querySelector(_keepVal.key);
      if(_kv&&"value" in _kv){_kv.value=_keepVal.value;if("checked" in _kv)_kv.checked=_keepVal.checked;}}
    if(opts.onClose)existing.onClose=opts.onClose;
    if(opts.stayOnTop!=null)existing.stayOnTop=!!opts.stayOnTop;
    if(opts.draggable!=null)existing.draggable=!!opts.draggable;
    _winFit(existing);
    _winClamp(existing);
    var restore=activeKey?existing.el.querySelector(activeKey):null;
    var _fr=focusWindow(cls,{focusContent:opts.focusContent,focusEl:restore&&!restore.disabled?restore:null,restoreMin:true});/*v165 E12已開窗refresh=Show,最小化窗還原*/
    if(_keepVal&&_keepVal.ss!=null&&restore&&restore.setSelectionRange){
      try{restore.setSelectionRange(_keepVal.ss,_keepVal.se);}catch(e){}
    }
    return _fr;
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
  /*v166 bsSizeable窗標記(縮放把手資格):原版僅TInStore/TMDIChild/TMainForm預設bsSizeable(audit_v166_a §2.1);
    data-d94-border由chrome產生器寫入,bsDialog/bsToolWindow/bsNone不可縮放維持原版*/
  if(border==="bsSizeable"||cls==="TMDIChild"||cls==="TInStore")el.classList.add("cs-win-sizeable");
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
    var top=topWindowCls(true);/*v167 A3 下一作用窗排除最小化停靠窗,焦點不落入visibility:hidden內容*/
    if(top)focusWindow(top,{restoreMin:false});/*v165 E16關作用窗後下一窗取得焦點,Esc/Alt方向鍵續用*/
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
  var _interactive=t.closest("button,input,select,textarea,a,label,[tabindex]");
  /*v167 A4 單擊最小化停靠窗只選取不還原:舊版pointerdown restoreMin:true,點停靠標題
    (含其關閉/最小化鈕)先還原,無法在停靠狀態操作按鈕;Win32 MDI最小化圖示單擊選取、
    雙擊還原(audit_v166_c §1.2)。還原路徑:雙擊標題/Enter/系統選單還原/再Show。*/
  focusWindow(cls,{focusContent:!_interactive,focusEl:_interactive?null:win,restoreMin:false});/*v165 E17點非控件區窗體取得焦點,Esc不誤關前窗*/
  if(!r.draggable)return;
  /*v167 A6 最大化/最小化窗不可拖曳(Win32:最大化窗標題拖曳不移動、最小化圖示由停靠列管理)*/
  if(win.classList.contains("cs-win-min")||win.classList.contains("cs-win-max"))return;
  if(t.closest("button,input,select,textarea,a,label"))return;
  var title=t.closest(".dfm88-title,.dfm94-title,.dfm94-box > h2,.choice-store-title,#choiceStoreTypeBox > h2,.setup-steps");
  if(!title&&t!==win)return;
  /*v167 A5 同窗已有指標拖曳中,第二指標(多點觸控)不另起拖曳免兩組ox/oy互搶跳動*/
  if(r._dragPid!=null)return;
  var sx=e.clientX,sy=e.clientY;
  var ox=parseFloat(win.style.left)||0,oy=parseFloat(win.style.top)||0;
  var pid=e.pointerId;r._dragPid=pid;
  var started=false;
  var mv=function(ev){
    if(pid!=null&&ev.pointerId!==pid)return;
    /*v167 A5 拖曳4px門檻:舊版pointerdown即移動,點標題置前/雙擊的1-2px抖動就移窗;
      門檻內視為點擊不移位,越過才開始並鎖文字選取(HTML適配手感)*/
    if(!started){
      if(Math.abs(ev.clientX-sx)<4&&Math.abs(ev.clientY-sy)<4)return;
      started=true;
      try{document.body.style.userSelect="none";}catch(err){}
    }
    ev.preventDefault();
    win.style.left=Math.round(ox+ev.clientX-sx)+"px";
    win.style.top=Math.round(oy+ev.clientY-sy)+"px";
    _winClamp(r,true);
  };
  var up=function(ev){
    if(ev&&pid!=null&&ev.pointerId!==pid)return;
    r._dragPid=null;
    if(started){try{document.body.style.userSelect="";}catch(err){}}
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
    /*v167 A6/A24 最大化/最小化窗Alt+方向鍵不移窗;焦點在文字輸入/選單控件時
      Alt+方向鍵/Home保留給控件(跳字/選取),不搶移窗(HTML適配)*/
    if(win.classList.contains("cs-win-min")||win.classList.contains("cs-win-max"))return;
    var _ae=document.activeElement;
    if(_ae&&(_ae.tagName==="INPUT"||_ae.tagName==="TEXTAREA"||_ae.tagName==="SELECT"||_ae.isContentEditable))return;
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
  /*v167 A4 最小化停靠窗Enter/Space還原(Win32最小化圖示鍵盤還原;焦點在按鈕/輸入時不搶)*/
  if(win&&win.classList.contains("cs-win-min")&&(e.key==="Enter"||e.key===" ")&&
     !e.ctrlKey&&!e.metaKey&&!e.altKey&&
     !(document.activeElement&&document.activeElement.closest&&
       document.activeElement.closest("button,input,select,textarea,a"))){
    e.preventDefault();
    var _mc=win.getAttribute("data-win");
    _winDockRestore(_mc);focusWindow(_mc,{focusContent:false});
    return;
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
  _winSafeAreaCache=null;/*v166 旋轉後safe-area重測*/
  _winReg.forEach(function(r){if(r.el.classList.contains("cs-win-min"))return;_winRestoreTileMaxW(r);_winFit(r);_winClamp(r);});/*v148 D6 resize離開tile排列還原maxWidth;v166最小化停靠窗不fit/clamp*/
  _winDockLayout();/*v166 停靠列依新視口重排*/
});
/*v166 visualViewport resize(手機鍵盤/網址列)與模態fit同源觸發winLayer重fit(HTML適配)*/
if(window.visualViewport)window.visualViewport.addEventListener("resize",function(){
  _winReg.forEach(function(r){if(!r.el.classList.contains("cs-win-min")){_winFit(r);_winClamp(r);}});
  _winDockLayout();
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
        _winModalChromeSync(true);/*v166 模態時MDI/舞台標題inactive+setup浮窗inert(ShowModal獨占)*/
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
        _winModalChromeSync(false);/*v166 模態關閉還原MDI標題色/setup浮窗*/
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
  /*v166 巢狀clone位移依層數遞增(-28x層數),三層以上仍可辨層次(HTML適配)*/
  var depth=_modalClones.length+1,off=28*depth;
  var clone=document.createElement("div");clone.className="modal-stack-clone cs-win-inactive";clone.inert=true;/*v148 D1 巢狀模態下層clone標題inactive*/
  clone.style.left=Math.max(4,r.left-off)+"px";clone.style.top=Math.max(4,r.top-off)+"px";
  clone.style.width=r.width+"px";clone.style.height=r.height+"px";clone.style.border="0";clone.style.boxSizing="border-box";/*v152 E11 clone不另加邊框擠壓內容裁切*/
  /*v166 clone保留下層捲動位置與zoom:快照前記錄捲動元素(依文件序)與root zoom,克隆後套回對應元素*/
  var scrollSrc=[];
  box.querySelectorAll("*").forEach(function(e){if(e.scrollTop>0||e.scrollLeft>0)scrollSrc.push(e);});
  var rootSrc=box.querySelector(":scope > .dfm94-wrap, :scope > .dfm94-box");
  var zoomSrc=rootSrc?rootSrc.style.zoom:"";
  var inner=box.cloneNode(true);inner.removeAttribute("id");
  inner.querySelectorAll("[id]").forEach(function(e){e.removeAttribute("id");});
  inner.querySelectorAll("button,input,select,textarea,a").forEach(function(e){e.disabled=true;e.tabIndex=-1;});
  /*v170 B 巢狀克隆保留控件目前值:cloneNode只複製屬性初值,輸入中文字/勾選/下拉選取
    在下層快照會回復初值與原版下層窗可見狀態不符;依文件序逐一複製現值*/
  try{
    var _srcCtl=box.querySelectorAll("input,textarea,select"),_dstCtl=inner.querySelectorAll("input,textarea,select");
    _srcCtl.forEach(function(srcEl,i){var dstEl=_dstCtl[i];if(!dstEl)return;
      if("value" in srcEl)dstEl.value=srcEl.value;
      if("checked" in srcEl)dstEl.checked=srcEl.checked;
      if(srcEl.tagName==="SELECT")dstEl.selectedIndex=srcEl.selectedIndex;});
  }catch(e){}
  inner.style.transform="";inner.style.margin="0";inner.style.width="100%";inner.style.height="100%";inner.style.boxSizing="border-box";inner.style.overflow="hidden";inner.style.maxHeight="none";
  clone.appendChild(inner);
  var layer=_modalStackLayer();layer.appendChild(clone);_modalClones.push(clone);
  /*v167 A14 clone上限與_overlayStack同為8(orig-assets超過丟棄最早):舊版clone不丟棄,
    第9層起clone與堆疊錯位一層,pop移除的是錯誤層的快照(HTML適配)*/
  while(_modalClones.length>8){var _old=_modalClones.shift();if(_old&&_old.parentNode)_old.parentNode.removeChild(_old);}
  /*v166 clone層z跟隨下層模態z(fsNormal模態z44->clone43;fsStayOnTop模態z50->clone49,audit_v166_a G3)*/
  var ov=document.querySelector("#overlay");
  var oz=ov?parseInt(ov.style.zIndex)||50:50;
  layer.style.zIndex=String(Math.max(39,oz-1));
  try{
    var allDst=inner.querySelectorAll("*"),allSrc=box.querySelectorAll("*");
    scrollSrc.forEach(function(srcEl){
      var idx=Array.prototype.indexOf.call(allSrc,srcEl);
      var dst=allDst[idx];
      if(dst){dst.scrollTop=srcEl.scrollTop;dst.scrollLeft=srcEl.scrollLeft;}
    });
    if(zoomSrc){var rootDst=inner.querySelector(":scope > .dfm94-wrap, :scope > .dfm94-box");if(rootDst)rootDst.style.zoom=zoomSrc;}
    if(box.scrollTop>0)inner.scrollTop=box.scrollTop;
    if(box.scrollLeft>0)inner.scrollLeft=box.scrollLeft;
  }catch(e){}
}
function _modalClonePop(){var c=_modalClones.pop();if(c&&c.parentNode)c.parentNode.removeChild(c);}
function _modalCloneClear(){while(_modalClones.length)_modalClonePop();}
(function(){
  if(typeof showOverlay==="function"&&!showOverlay._v147){
    var _s0=showOverlay;
    var _s1=function(html,nested,keepStack){
      var wasOpen=_winModalOpen();
      var _ov0=document.querySelector("#overlay");
      var _prevOz=_ov0?parseInt(_ov0.style.zIndex)||50:50;
      if(wasOpen&&nested)_modalCloneCurrent();
      else if(wasOpen&&!keepStack)_modalCloneClear();
      else if(!wasOpen)_modalCloneClear();
      var _sr=_s0(html,nested,keepStack);
      /*v174整合修:MDI框點選/拖曳置前z49高於fsNormal模態overlay z44,拖過商店框後
        開倉庫/定價/配置存取/資金報告窗被MDI框蓋住只露右緣(整合驗證實測)。
        模態開啟時把MDI雙框降到overlay之下(點商店框仍可再置前,模態中pointerdown
        本即不置前);不改玩法/層序口徑,僅修整合z衝突。*/
      try{
        var _oz=_ov0?parseInt(_ov0.style.zIndex)||50:50;
        ["mdiFloat","mdiFloatInactive"].forEach(function(id){
          var f=document.getElementById(id);
          if(f&&(parseInt(f.style.zIndex)||0)>=_oz){
            f.style.zIndex=String(Math.max(37,_oz-1));
            f.classList.add("mdi-inactive");
          }
        });
      }catch(e){}
      /*v167 A13 巢狀clone z不蓋新模態:舊版clone層z=下層z-1,下層fsStayOnTop(z50)巢狀開
        fsNormal(z44)時clone z49蓋住新模態窗本體。改min(下層,新層)-1,clone恆在兩者之下
        (fsStayOnTop=TOPMOST證據audit_v166_a G3;owned窗層序HTML近似明標)*/
      if(wasOpen&&nested&&_modalClones.length){
        var _newOz=_ov0?parseInt(_ov0.style.zIndex)||50:50;
        _modalStackLayer().style.zIndex=String(Math.max(39,Math.min(_prevOz,_newOz)-1));
      }
      return _sr;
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
/*v169 B 標示:本函式與tileWindows/minimizeAllWindows作用全部winLayer窗屬HTML適配擴大範圍
  (audit_v166_a G6);原版Cascade/Tile/MinAll handler 0x4104f4/0x4104fc/0x410504只作用MDI子窗,
  現行選單路徑由v155-e.js覆寫為MDI-only,此處為非選單呼叫端之適配行為,不得計原版還原。*/
function cascadeWindows(){
  /*v166 cascade偏移依視口縮放(HTML適配):窄視口步距縮小,多窗標題列露條*/
  var stepX=Math.max(10,Math.min(28,Math.round(window.innerWidth/28)));
  var stepY=Math.max(10,Math.min(28,Math.round(window.innerHeight/28)));
  /*v167 A23 cascade依z序(seq)由舊到新階梯,最新窗在最前右下:舊版依Map插入序,
    點選置前過的窗位置與層序不一致(WM_MDICASCADE依子窗z序,Win32推定/HTML適配)*/
  var _cw=[];_winReg.forEach(function(r){_cw.push(r);});
  _cw.sort(function(a,b){return a.seq-b.seq;});
  var _saC=_winSafeArea();/*v170 B cascade起點扣safe-area(瀏海/圓角不遮標題,HTML適配)*/
  var i=0;_cw.forEach(function(r){if(r.el.classList.contains("cs-win-min"))_winDockRestore(r.cls);_winRestoreTileMaxW(r);_winFit(r);/*v152 E2 cascade離開tile還原視口zoom*/
    r.el.style.left=(24+_saC.l+i*stepX)+"px";r.el.style.top=(48+_saC.t+i*stepY)+"px";_winClamp(r);_winFit(r);_winClamp(r);r.seq=++_winSeq;i++;});/*v173 cascade定位後再fit+clamp(audit_v173_d問題3)*/
  _winRenumber();
}
function tileWindows(){
  var wins=[];_winReg.forEach(function(r){wins.push(r);});
  wins.sort(function(a,b){return a.seq-b.seq;});/*v167 A23 tile同cascade依z序入格*/
  if(!wins.length)return;
  var cols=Math.ceil(Math.sqrt(wins.length)),rows=Math.ceil(wins.length/cols);
  var _saT=_winSafeArea();/*v170 B tile格扣safe-area(HTML適配,同cascade)*/
  var cw=Math.floor((window.innerWidth-_saT.l-_saT.r)/cols),ch=Math.floor((window.innerHeight-40-_saT.t-_saT.b)/rows);
  wins.forEach(function(r,i){if(r.el.classList.contains("cs-win-min"))_winDockRestore(r.cls);
    if(r._tileMaxW==null)r._tileMaxW=r.el.style.maxWidth||"";/*v148 D6 tile前保存原maxWidth*/
    /*v152 E2 tile依格子重算zoom,標題尾與✕完整在格內不出視口(HTML適配)*/
    _winFit(r,cw-8,ch-8);
    r.el.style.left=(4+_saT.l+(i%cols)*cw)+"px";r.el.style.top=(44+_saT.t+Math.floor(i/cols)*ch)+"px";
    r.el.style.maxWidth=(cw-8)+"px";_winClamp(r);});/*v173 tile定位後clamp(audit_v173_d問題3)*/
  _winRenumber();
}
function minimizeAllWindows(){_winReg.forEach(function(r,cls){if(_winMinimizable(cls))_winDockMinimize(cls);});}/*v166 全部最小化僅有效biMinimize資格窗+TAB_WIN外殼追加;視窗選單路徑另由v155-e覆寫為MDI-only(原版0x410504範圍)*/
function restoreWindow(cls){var r=_winReg.get(cls);if(r){_winDockRestore(cls);focusWindow(cls,{focusContent:false});}}/*v166 restore回停靠前原位+還原maxWidth*/
/*v166 雙擊標題語意統一(Win32):有最大化資格切換最大化/還原;最小化中雙擊還原;
  其餘無動作——移除自創雙擊最小化(StoreList/Stretch有效圖示無biMinimize,雙擊最小化與原版不符,audit_v166_a G1)。
  模態雙擊回中央為ui.js既有適配,範圍外維持。*/
document.addEventListener("dblclick",function(e){
  var t=e.target;if(!t||!t.closest)return;
  if(t.closest("[data-win-btn]"))return;
  var title=t.closest(".dfm88-title,.dfm94-title,.choice-store-title,#choiceStoreTypeBox > h2,.v158-head .dfm94-title");
  if(!title)return;var win=t.closest(".cs-win");if(!win)return;
  var _cls=win.getAttribute("data-win");
  if(win.classList.contains("cs-win-min")){_winDockRestore(_cls);focusWindow(_cls,{focusContent:false});return;}
  if(_winMaximizable(_cls,win)){_winToggleMax(_cls);return;}
});
document.addEventListener("click",function(e){
  var t=e.target;if(!t||!t.closest)return;
  var item=t.closest(".v132-menu-item");if(!item)return;
  var label=(item.textContent||"").replace("✓","").trim();
  var act=null;
  if(label==="視窗重疊顯示")act=cascadeWindows;
  else if(label==="視窗並排顯示")act=tileWindows;
  else if(label==="全部最小化")act=minimizeAllWindows;
  else if(label==="全部關閉")act=function(){closeAllWindows({silent:false,only:{TStretchForm:1,TMDIChild:1,TInStore:1,TOpsWin:1,TWareHouseSetWin:1,TManControlWin:1,TMediaProWin:1,TAttackFormWin:1,TMoneyControlWin:1}});if(typeof window._mdiMinimizeForCloseAll==="function")window._mdiMinimizeForCloseAll();};/*v154 D CloseAll MDI子窗以最小化承接(適配,partial)*/ /*v148 D5 Close All 0x4273d0僅MDI子窗+TStretchForm,不關一般對話窗;v166 TAB_WIN六窗納入屬外殼追加明標*/
  if(!act)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  var panel=item.closest(".v132-menu-panel");
  /*v152 視窗選單攔截後清ui選單狀態,否則openBtn殘留使下次點視窗選單誤判toggle關閉打不開*/
  if(typeof window._v132CloseMenu==="function")window._v132CloseMenu(false);else if(panel)panel.remove();
  document.querySelectorAll("#menubar .dead-menu[aria-expanded=\"true\"]").forEach(function(b){b.setAttribute("aria-expanded","false");});
  act();
},true);

/* ===== v154 D MDI 浮動子窗（張書維截圖回報「這個應該是浮動視窗才對」）=====
   證據（靜態 DFM，orig/win11/cs.exe 未執行）：
   - TMainForm@0x313cf8 FormStyle=fsMDIForm,936x574,poDesktopCenter,wsMaximized;
     SpeedPanel@0x3142ba 928x49 藍工具列、StatusBar@0x314200 928x22 皆屬主窗。
   - TInStore@0x3122b4 fsMDIChild,poDefault,220,183,713x460,Caption=商店內部,
     BorderIcons=[biSystemMenu,biMinimize]（無最大化鈕;biSystemMenu含系統選單+關閉鈕,
     v166修正舊註解誤稱無關閉鈕,audit_v166_c G4;關閉走FormClose否決,HTML以最小化承接partial明標）,無 BorderStyle 屬性
     =Delphi 預設 bsSizeable（推定明標）,OnResize,捲軸 Range 688/416。
   - TMDIChild@0x321c28 fsMDIChild,poDefault,267,121,426x395,Caption=城市鳥瞰,
     BorderIcons 同上,OnResize。兩子窗原版可並存於 MDI 工作區、點選置前、各自最小化。
   HTML 適配（明標 partial）：單一 #stage 同時承載主工具列/狀態列/子工具列/場景，
   無法在不重構場景渲染下把主窗 chrome 與子窗 client 真拆分，也無法同時渲染店內+城市；
   故以浮動框包住整個舞台還原「頂部標題列/拖曳/最小化還原/拉邊縮放/點選置前」行為，
   標題依 viewMode 切換商店內部/城市鳥瞰。主工具列與狀態列隨框移動為已知適配落差。
   手機直橫：框寬 min(800px,100%),拖曳/縮放夾限於視口、標題列恆可達、場景等比不裁切。 */
(function(){
  var frame=null,titleEl=null,titleText=null,minBtn=null,bodyEl=null,handleEl=null,placeholder=null;
  var saved=null,minimized=false,raised=false,lastMode=null,lastChrome=null;
  function syncMirror(){
    try{ if(typeof _syncHtmlImgLayer==="function")_syncHtmlImgLayer(); }catch(e){}
    var layer=document.getElementById("htmlImgLayer");
    if(layer&&bodyEl&&layer.parentNode!==bodyEl){
      bodyEl.appendChild(layer);
      layer.style.left="0px";layer.style.top="0px";layer.style.width="100%";layer.style.height="100%";
    }else if(layer&&bodyEl){
      layer.style.left="0px";layer.style.top="0px";layer.style.width="100%";layer.style.height="100%";
    }
    if(layer)layer.style.display=minimized?"none":"";
  }
  function clampFrame(){
    if(!frame||minimized)return;
    var r=frame.getBoundingClientRect();
    if(frame.style.position!=="fixed")return;
    var left=parseFloat(frame.style.left)||r.left,top=parseFloat(frame.style.top)||r.top;
    /*v166 拖曳邊界統一:標題列至少露40px可達(與winLayer userDrag同規,HTML適配)*/
    left=Math.max(-(r.width-40),Math.min(left,window.innerWidth-40));
    top=Math.max(0,Math.min(top,window.innerHeight-24));
    frame.style.left=Math.round(left)+"px";frame.style.top=Math.round(top)+"px";
  }
  function ensureFloating(){
    if(!frame)return;
    if(frame.style.position==="fixed")return;
    var r=frame.getBoundingClientRect();
    if(!placeholder){
      placeholder=document.createElement("div");
      placeholder.id="mdiFloatPlaceholder";placeholder.setAttribute("aria-hidden","true");
    }
    placeholder.style.height=r.height+"px";
    if(frame.parentNode)frame.parentNode.insertBefore(placeholder,frame);
    document.body.appendChild(frame);
    frame.style.position="fixed";
    frame.style.left=Math.round(r.left)+"px";
    frame.style.top=Math.round(r.top)+"px";
    frame.style.width=Math.round(r.width)+"px";
    frame.style.margin="0";
    syncMirror();
  }
  function setRaised(v){
    raised=!!v;
    if(frame){
      frame.style.zIndex=raised?"49":"39";
      frame.classList.toggle("mdi-inactive",!raised&&_winReg.size>0);
    }
    if(raised)_winReg.forEach(function(r){r.el.classList.add("cs-win-inactive");
      var z=parseInt(r.el.style.zIndex)||0;if(z>=49)r.el.style.zIndex="48";});
    else _winRenumber();
  }
  function minimize(){
    if(!frame||minimized)return;
    saved={position:frame.style.position,left:frame.style.left,top:frame.style.top,
           width:frame.style.width,height:frame.style.height,margin:frame.style.margin,
           parent:frame.parentNode,next:frame.nextSibling};
    ensureFloating();
    saved.position=frame.style.position;saved.left=frame.style.left;saved.top=frame.style.top;saved.width=frame.style.width;
    minimized=true;
    frame.classList.add("mdi-min");
    frame.style.height="";/*v166 清Tile殘高(audit_v166_c G11)*/
    frame.style.width="220px";
    frame.style.zIndex="49";
    minBtn.textContent="▢";minBtn.setAttribute("aria-label","還原視窗");minBtn.title="還原";
    /*v167 A16 MDI最小化後焦點移交停靠標題:舊版焦點留在已隱藏的舞台內容,
      鍵盤操作落入不可見區(Win32最小化後作用窗轉移,HTML適配)*/
    if(frame.contains(document.activeElement)&&document.activeElement!==minBtn){
      try{titleEl.focus({preventScroll:true});}catch(e){}
    }
    _winDockLayout();/*v166 MDI最小化停靠工作區底部(狀態列上方)與cs-win停靠列同列排列*/
    syncMirror();
  }
  function restore(){
    if(!frame||!minimized)return;
    minimized=false;
    frame.classList.remove("mdi-min");
    if(saved){
      frame.style.position=saved.position||"";
      frame.style.left=saved.left||"";frame.style.top=saved.top||"";
      frame.style.width=saved.width||"";frame.style.height=saved.height||"";frame.style.margin=saved.margin||"";
      /*v166 還原插回原序位+移除placeholder(audit_v166_c G7:舊版append末端留灰塊)*/
      if(saved.parent&&frame.parentNode!==saved.parent){
        if(saved.next&&saved.next.parentNode===saved.parent)saved.parent.insertBefore(frame,saved.next);
        else saved.parent.appendChild(frame);
      }
      if(frame.style.position!=="fixed"&&placeholder&&placeholder.parentNode)placeholder.parentNode.removeChild(placeholder);
    }
    minBtn.textContent="—";minBtn.setAttribute("aria-label","最小化");minBtn.title="最小化";
    clampFrame();syncMirror();_winDockLayout();
    try{titleEl.focus({preventScroll:true});}catch(e){}
  }
  function syncChrome(){
    if(!frame)return;
    var mode=(typeof viewMode!=="undefined"&&viewMode==="city")?"city":"store";
    var phase=(typeof G!=="undefined"&&G)?G.phase:null;
    var layout=(typeof layoutMode!=="undefined"&&layoutMode)||document.body.classList.contains("v131-layout-mode");
    var hideChrome=layout||phase==="setup"||!phase;
    var key=mode+"|"+(hideChrome?"1":"0");
    if(key!==lastChrome){
      lastChrome=key;lastMode=mode;
      titleText.textContent=mode==="city"?"城市鳥瞰":"商店內部";
      frame.setAttribute("aria-label",titleText.textContent+"（浮動子視窗）");
      frame.dataset.mdiChild=mode==="city"?"TMDIChild":"TInStore";
      frame.classList.toggle("mdi-no-chrome",hideChrome);
      if(hideChrome&&minimized)restore();
    }
  }
  function init(){
    var stage=document.getElementById("stage"),wrap=document.getElementById("stageWrap");
    if(!stage||!wrap||document.getElementById("mdiFloat"))return;
    frame=document.createElement("div");
    frame.id="mdiFloat";frame.className="mdi-float";frame.dataset.mdiChild="TInStore";
    frame.setAttribute("role","group");
    titleEl=document.createElement("div");
    titleEl.className="mdi-float-title";titleEl.tabIndex=0;
    titleEl.setAttribute("aria-label","子視窗標題列，可拖曳移動，Alt 加方向鍵移動");
    var sys=document.createElement("span");sys.className="mdi-float-sys";sys.setAttribute("data-win-btn","sys");sys.setAttribute("role","button");sys.setAttribute("aria-label","系統選單");sys.title="系統選單";sys.innerHTML='<img class="form-icon-main" src="image/form-icon-main.webp" alt="" width="16" height="16" draggable="false" style="display:block;pointer-events:none">';/*v169 B MDI子窗無Icon.Data,有效biSystemMenu顯示Application圖示(form-icon-main,同D94_SYS_ICON TInStore/TMDIChild);舊版▦字元與其他窗圖示不一致*/
    sys.addEventListener("pointerdown",function(e){e.stopPropagation();});
    titleText=document.createElement("span");titleText.className="mdi-float-caption";titleText.textContent="商店內部";
    minBtn=document.createElement("button");
    minBtn.type="button";minBtn.className="mdi-float-min";minBtn.setAttribute("data-win-btn","min");minBtn.textContent="—";
    minBtn.setAttribute("aria-label","最小化");minBtn.title="最小化";
    /*v169 B MDI子窗BorderIcons=[biSystemMenu,biMinimize](TInStore@0x31235d/TMDIChild DFM明寫):
      標題列應有系統圖示+最小化+關閉三件,舊版缺關閉鈕(winmgr委派frame close路徑已存在)。
      關閉走FormClose否決/最小化承接partial(見close委派),✕存廢待裁決不涉此原版資格鈕。*/
    var closeBtn=document.createElement("button");
    closeBtn.type="button";closeBtn.className="mdi-float-close";closeBtn.setAttribute("data-win-btn","close");
    closeBtn.textContent="×";closeBtn.setAttribute("aria-label","關閉");closeBtn.title="關閉";
    titleEl.appendChild(sys);titleEl.appendChild(titleText);titleEl.appendChild(minBtn);titleEl.appendChild(closeBtn);
    bodyEl=document.createElement("div");bodyEl.className="mdi-float-body";
    handleEl=document.createElement("div");
    handleEl.className="mdi-float-resize";handleEl.tabIndex=0;
    handleEl.setAttribute("role","separator");handleEl.setAttribute("aria-label","調整視窗大小，方向鍵縮放");
    frame.appendChild(titleEl);frame.appendChild(bodyEl);frame.appendChild(handleEl);
    wrap.insertBefore(frame,stage);
    bodyEl.appendChild(stage);
    frame.style.zIndex="39";
    /* 拖曳標題列 */
    titleEl.addEventListener("pointerdown",function(e){
      if(e.button!==0||e.target===minBtn||e.target.closest("[data-win-btn]"))return;/*v169 B 關閉鈕不觸發標題拖曳*/
      if(frame.classList.contains("mdi-no-chrome"))return;
      setRaised(true);
      if(minimized)return;
      ensureFloating();
      var sx=e.clientX,sy=e.clientY;
      var ox=parseFloat(frame.style.left)||0,oy=parseFloat(frame.style.top)||0,pid=e.pointerId;
      var started=false;
      var mv=function(ev){
        if(pid!=null&&ev.pointerId!==pid)return;
        /*v167 A26 MDI標題拖曳4px門檻+拖曳中鎖文字選取(與cs-win A5同規,HTML適配):
          點標題置前/雙擊還原不因抖動移框*/
        if(!started){
          if(Math.abs(ev.clientX-sx)<4&&Math.abs(ev.clientY-sy)<4)return;
          started=true;
          try{document.body.style.userSelect="none";}catch(err){}
        }
        frame.style.left=Math.round(ox+ev.clientX-sx)+"px";
        frame.style.top=Math.round(oy+ev.clientY-sy)+"px";
        clampFrame();syncMirror();
      };
      var up=function(ev){
        if(ev&&pid!=null&&ev.pointerId!==pid)return;
        if(started){try{document.body.style.userSelect="";}catch(err){}}
        document.removeEventListener("pointermove",mv);
        document.removeEventListener("pointerup",up);
        document.removeEventListener("pointercancel",up);
        syncMirror();
      };
      try{titleEl.setPointerCapture(pid);}catch(err){}
      document.addEventListener("pointermove",mv);
      document.addEventListener("pointerup",up);
      document.addEventListener("pointercancel",up);
      e.preventDefault();
    });
    titleEl.addEventListener("dblclick",function(e){
      /*v166 MDI子窗無biMaximize:雙擊標題正常狀態無動作,最小化圖示雙擊還原(Win32語意,audit_v166_c G8)*/
      if(e.target===minBtn||e.target.closest("[data-win-btn]"))return;
      if(minimized)restore();
    });
    minBtn.addEventListener("click",function(e){
      e.stopPropagation();
      if(minimized)restore();else minimize();
    });
    /* 拉邊縮放（bsSizeable 推定；無最大化鈕） */
    handleEl.addEventListener("pointerdown",function(e){
      if(e.button!==0||minimized||frame.classList.contains("mdi-no-chrome"))return;
      setRaised(true);ensureFloating();
      var sx=e.clientX,ow=frame.getBoundingClientRect().width,pid=e.pointerId;
      var mv=function(ev){
        if(pid!=null&&ev.pointerId!==pid)return;
        var w=Math.max(280,Math.min(window.innerWidth-8,ow+ev.clientX-sx));
        frame.style.width=Math.round(w)+"px";
        clampFrame();syncMirror();
      };
      var up=function(ev){
        if(ev&&pid!=null&&ev.pointerId!==pid)return;
        document.removeEventListener("pointermove",mv);
        document.removeEventListener("pointerup",up);
        document.removeEventListener("pointercancel",up);
        syncMirror();
      };
      try{handleEl.setPointerCapture(pid);}catch(err){}
      document.addEventListener("pointermove",mv);
      document.addEventListener("pointerup",up);
      document.addEventListener("pointercancel",up);
      e.preventDefault();e.stopPropagation();
    });
    handleEl.addEventListener("keydown",function(e){
      if(minimized)return;
      var d={ArrowRight:24,ArrowLeft:-24,ArrowDown:24,ArrowUp:-24}[e.key];
      if(!d)return;
      e.preventDefault();ensureFloating();
      var w=Math.max(280,Math.min(window.innerWidth-8,frame.getBoundingClientRect().width+d));
      frame.style.width=Math.round(w)+"px";clampFrame();syncMirror();
    });
    titleEl.addEventListener("keydown",function(e){
      if(e.altKey&&!e.ctrlKey&&!e.metaKey&&!minimized){
        var step=e.shiftKey?64:16;
        var d={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
        if(d){
          e.preventDefault();ensureFloating();
          frame.style.left=Math.round((parseFloat(frame.style.left)||0)+d[0])+"px";
          frame.style.top=Math.round((parseFloat(frame.style.top)||0)+d[1])+"px";
          clampFrame();syncMirror();return;
        }
        if(e.key==="Home"){
          e.preventDefault();
          frame.style.position="";frame.style.left="";frame.style.top="";frame.style.width="";frame.style.margin="";
          var w2=document.getElementById("stageWrap");
          if(w2&&frame.parentNode!==w2)w2.insertBefore(frame,w2.querySelector("#layoutBar"));
          if(placeholder&&placeholder.parentNode)placeholder.parentNode.removeChild(placeholder);
          syncMirror();return;
        }
      }
      if((e.key==="Enter"||e.key===" ")&&minimized){e.preventDefault();restore();}
    });
    /* 點選置前：框內點選升至非模態窗之上；點非模態窗則框退回其下（模態 z50 恆在上） */
    frame.addEventListener("pointerdown",function(){ if(!_winModalOpen())setRaised(true); },true);
    document.addEventListener("pointerdown",function(e){
      if(e.target&&e.target.closest&&e.target.closest(".cs-win"))setRaised(false);
    },true);
    window.addEventListener("resize",function(){
      clampFrame();syncMirror();_winDockLayout();/*v166 最小化停靠依新視口重排*/
    });
    syncChrome();syncMirror();
    setInterval(function(){if(window.__v177Gate('winChrome',900,400))syncChrome();},400);/*v177效能節流*/
    /* draw 後同步標題/鏡像層歸屬（不改場景渲染本身） */
    if(typeof draw==="function"&&!draw._v154Mdi){
      var _d0=draw;
      var _d1=function(){var r=_d0.apply(this,arguments);syncChrome();syncMirror();return r;};
      _d1._v154Mdi=true;draw=_d1;
    }
    window._mdiFloat={frame:frame,minimize:minimize,restore:restore,
      isMinimized:function(){return minimized;},setRaised:setRaised,ensureFloating:ensureFloating};
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);
  else init();
  /* 視窗選單整合：Cascade/Tile/全部最小化含 MDI 子窗（biMinimize）；
     全部關閉原版關 MDI 子窗，但 HTML 舞台即遊戲場景，關閉會使玩家無畫面，
     故改為最小化承接（HTML 適配明標，partial）。 */
  var _cascade0=cascadeWindows,_tile0=tileWindows,_minAll0=minimizeAllWindows;
  cascadeWindows=function(){
    _cascade0();
    if(frame&&!frame.classList.contains("mdi-no-chrome")){
      if(minimized)restore();
      ensureFloating();
      frame.style.height="";/*v166 清Tile殘高*/
      frame.style.left="24px";frame.style.top="48px";
      frame.style.width=Math.min(800,window.innerWidth-32)+"px";
      setRaised(false);clampFrame();syncMirror();
    }
  };
  tileWindows=function(){
    _tile0();
    if(frame&&!frame.classList.contains("mdi-no-chrome")){
      if(minimized)restore();
      ensureFloating();
      var n=_winReg.size+1,cols=Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols);
      var cw=Math.floor(window.innerWidth/cols),ch=Math.floor((window.innerHeight-40)/rows);
      frame.style.left="4px";frame.style.top="44px";
      frame.style.width=Math.max(280,Math.min(cw-8,(ch-28)*4/3))+"px";
      setRaised(false);clampFrame();syncMirror();
    }
  };
  minimizeAllWindows=function(){
    _minAll0();
    if(frame&&!frame.classList.contains("mdi-no-chrome"))minimize();
  };
  window._mdiMinimizeForCloseAll=function(){
    if(frame&&!frame.classList.contains("mdi-no-chrome"))minimize();
  };
})();

/* v154 D MDI 子窗鍵盤切換：Ctrl+F6 於商店內部(TInStore@0x3122b4)/城市鳥瞰(TMDIChild@0x321c28)
   兩 fsMDIChild 間切換並置前/還原最小化（Win32 MDI 慣例，HTML 適配明標）。
   模態開啟或配置模式時不作用，避免干擾模態/Esc 語意。 */
document.addEventListener("keydown",function(e){
  if(!e.ctrlKey||e.altKey||e.metaKey||e.key!=="F6")return;
  if(_winModalOpen())return;
  if(typeof G==="undefined"||!G||G.phase!=="play")return;
  if(typeof layoutMode!=="undefined"&&layoutMode)return;
  e.preventDefault();
  if(typeof viewMode!=="undefined"){
    viewMode=viewMode==="city"?"store":"city";
    if(typeof msg==="function")msg(viewMode==="city"?"城市鳥瞰圖":"回到店內畫面。");
    if(typeof renderAll==="function")renderAll();
  }
  if(window._mdiFloat){
    if(window._mdiFloat.isMinimized())window._mdiFloat.restore();
    window._mdiFloat.setRaised(true);
  }
});

/* v154 D 非模態窗開啟/聚焦時 MDI 浮動框退回其下（點選置前雙向） */
(function(){
  var _show0=showWindow,_focus0=focusWindow;
  showWindow=function(cls,html,opts){var r=_show0(cls,html,opts);
    if(window._mdiFloat)window._mdiFloat.setRaised(false);return r;};
  focusWindow=function(cls,opts){var r=_focus0(cls,opts);
    if(window._mdiFloat&&!(opts&&opts._mdiKeepRaised))window._mdiFloat.setRaised(false);return r;};
})();

/* ===== v166 浮動/模態行為(audit_v166_a G1/G3、audit_v166_b 候選、audit_v166_c)=====
   證據:CreateParams@0x5d8378 BorderIcons有效遮罩(見CS_WIN_MINIMIZABLE註解);
   有效biSystemMenu八張(TChangeType/TInStore/TMainForm/TMDIChild/TShowConstruct/
   TShowToyPic/TStoreList/TStretchForm)、有效biMinimize三張(TInStore/TMainForm/TMDIChild)、
   有效biMaximize僅TMainForm(audit_v166_a §2.2)。TAB_WIN六窗為追加外殼,比照原版窗行為明標。
   ✕存廢/遮罩半透明待裁決:本區段不增刪✕、不加遮罩。 */
var CS_WIN_SYS_MENU={TChangeType:1,TInStore:1,TMainForm:1,TMDIChild:1,TShowConstruct:1,TShowToyPic:1,TStoreList:1,TStretchForm:1};
var CS_WIN_MAXIMIZABLE={};/*原版有效biMaximize僅TMainForm(瀏覽器窗);max鈕存在即視為產DOM者給資格(外殼追加)*/
function _winMaximizable(cls,el){
  if(CS_WIN_MAXIMIZABLE[cls])return true;
  return !!(el&&el.querySelector('[data-win-btn="max"]'));
}
/* --- 最小化停靠工作區底部(狀態列上方,左起排列;Win32 MDI最小化圖示列語意,HTML適配)--- */
var _winDockSeq=0;
function _winDockBottomY(){
  var sa=_winSafeArea();
  /*v167 A20 停靠底線用visualViewport高(鍵盤彈出時停靠列不被鍵盤蓋住,HTML適配)*/
  var vh=(window.visualViewport&&window.visualViewport.height)||window.innerHeight;
  var y=vh-sa.b-4;
  var st=document.querySelector("#d90MdiStatus");
  if(st&&st.getClientRects&&st.getClientRects().length){
    var r=st.getBoundingClientRect();
    if(r.top>vh*0.5&&r.top<y)y=r.top-4;/*狀態列上方*/
  }
  return y;
}
function _winDockLayout(){
  var items=[];
  _winReg.forEach(function(r){if(r.el.classList.contains("cs-win-min"))items.push({el:r.el,ord:r._dockOrd||0,w:160});});
  var frame=document.querySelector("#mdiFloat");
  if(frame&&frame.classList.contains("mdi-min"))items.push({el:frame,ord:frame._dockOrd||0,w:220});
  items.sort(function(a,b){return a.ord-b.ord;});
  var sa=_winSafeArea(),x=4+sa.l,bottom=_winDockBottomY(),rowH=0;
  var vw=(window.visualViewport&&window.visualViewport.width)||window.innerWidth;
  items.forEach(function(it){
    var w=Math.min(it.w,Math.max(120,vw-sa.l-sa.r-8));
    /*v167 A15 停靠滿列改向上疊第二列:舊版滿列只把x歸左、y不變,後停靠窗直接
      蓋住第一列同位置窗(手機窄寬160px兩窗即滿)。Win32 MDI最小化圖示列滿列向上排(推定)*/
    if(x+w>vw-sa.r-4&&x>4+sa.l){x=4+sa.l;bottom-=(rowH||25)+4;rowH=0;}
    it.el.style.width=w+"px";
    it.el.style.left=Math.round(x)+"px";
    var h=it.el.offsetHeight||25;
    if(h>rowH)rowH=h;
    it.el.style.top=Math.round(Math.max(4+sa.t,bottom-h))+"px";
    x+=w+4;
  });
}
function _winDockMinimize(cls){
  var r=_winReg.get(cls);if(!r||r.el.classList.contains("cs-win-min"))return false;
  if(r.el.classList.contains("cs-win-max"))_winToggleMax(cls);/*最大化中最小化先還原幾何再停靠*/
  /*v167 A27 停靠保存窗體捲動位置,還原套回(舊版只存幾何,還原後捲動歸零)*/
  r._dockSaved={left:r.el.style.left,top:r.el.style.top,width:r.el.style.width,maxWidth:r.el.style.maxWidth,
    scrollTop:r.el.scrollTop||0,scrollLeft:r.el.scrollLeft||0};
  r._dockOrd=++_winDockSeq;
  var _hadFocus=r.el.contains(document.activeElement);
  r.el.classList.add("cs-win-min");
  _winDockLayout();_winRenumber();
  /*v167 A16 最小化後焦點移交下一作用窗(無則停靠窗本體):舊版焦點留在
    visibility:hidden內容,Esc/Tab落入不可見區(Win32作用窗轉移,HTML適配)*/
  if(_hadFocus&&!_winModalOpen()){
    var _nx=topWindowCls(true);
    if(_nx&&_nx!==cls)focusWindow(_nx,{focusContent:false});
    else try{r.el.focus({preventScroll:true});}catch(e){}
  }
  return true;
}
function _winDockRestore(cls){
  var r=_winReg.get(cls);if(!r||!r.el.classList.contains("cs-win-min"))return false;
  r.el.classList.remove("cs-win-min");
  if(r._dockSaved){
    r.el.style.left=r._dockSaved.left||"";r.el.style.top=r._dockSaved.top||"";
    r.el.style.width=r._dockSaved.width||"";r.el.style.maxWidth=r._dockSaved.maxWidth||"";
    if(r._dockSaved.scrollTop)r.el.scrollTop=r._dockSaved.scrollTop;/*v167 A27*/
    if(r._dockSaved.scrollLeft)r.el.scrollLeft=r._dockSaved.scrollLeft;
    r._dockSaved=null;
  }
  _winRestoreTileMaxW(r);_winFit(r);_winClamp(r);_winDockLayout();_winRenumber();
  return true;
}
/* --- 最大化/還原(僅有資格窗;填滿工作區扣safe-area,HTML適配)--- */
function _winToggleMax(cls){
  var r=_winReg.get(cls);if(!r)return false;
  if(r.el.classList.contains("cs-win-min"))_winDockRestore(cls);
  if(r.el.classList.contains("cs-win-max")){
    r.el.classList.remove("cs-win-max");
    if(r._maxSaved){
      r.el.style.left=r._maxSaved.left;r.el.style.top=r._maxSaved.top;
      r.el.style.width=r._maxSaved.width;r.el.style.maxWidth=r._maxSaved.maxWidth;
      r._maxSaved=null;
    }
    _winFit(r);_winClamp(r);
  }else{
    if(!_winMaximizable(cls,r.el))return false;
    r._maxSaved={left:r.el.style.left,top:r.el.style.top,width:r.el.style.width,maxWidth:r.el.style.maxWidth};
    var sa=_winSafeArea();
    r.el.classList.add("cs-win-max");
    r.el.style.left=(4+sa.l)+"px";r.el.style.top=(4+sa.t)+"px";
    r.el.style.width=(window.innerWidth-sa.l-sa.r-8)+"px";
    r.el.style.maxWidth=(window.innerWidth-sa.l-sa.r-8)+"px";
    _winFit(r,window.innerWidth-sa.l-sa.r-8,window.innerHeight-sa.t-sa.b-8);
  }
  _winRenumber();
  var btn=r.el.querySelector('[data-win-btn="max"]');
  if(btn){var on=r.el.classList.contains("cs-win-max");btn.setAttribute("aria-label",on?"還原":"最大化");btn.title=on?"還原":"最大化";}
  return true;
}
/* --- 模態時MDI/舞台標題inactive + setup浮窗inert(ShowModal獨占,audit_v166_b §1.3)--- */
function _winModalChromeSync(open){
  var frame=document.querySelector("#mdiFloat");
  if(frame)frame.classList.toggle("mdi-inactive",!!open||_winReg.size>0&&frame.style.zIndex!=="49");
  document.body.classList.toggle("cs-modal-open",!!open);/*CSS:舞台標題inactive/setup浮窗降層*/
  document.querySelectorAll("[data-v146-expert-float],.city-guide-opening").forEach(function(el){
    el.inert=!!open;
    if(open)el.setAttribute("aria-hidden","true");else el.removeAttribute("aria-hidden");
  });
}
/* --- 原版系統選單(還原/移動/大小/最小化/最大化/關閉,依BorderIcons有效值啟停)--- */
var _sysMenuEl=null,_sysMenuCtx=null,_kbMoveCtx=null;
function _sysMenuClose(){
  if(_sysMenuEl&&_sysMenuEl.parentNode)_sysMenuEl.parentNode.removeChild(_sysMenuEl);
  _sysMenuEl=null;_sysMenuCtx=null;
  document.removeEventListener("pointerdown",_sysMenuOutside,true);
}
function _sysMenuOutside(e){
  if(_sysMenuEl&&!_sysMenuEl.contains(e.target))_sysMenuClose();
}
/* ctx:{kind:"win"|"mdi"|"modal",cls,el,anchorRect} */
function _sysMenuState(ctx){
  var el=ctx.el;
  var minimized=ctx.kind==="mdi"?el.classList.contains("mdi-min"):el.classList.contains("cs-win-min");
  var maximized=el.classList.contains("cs-win-max");
  var canMin=ctx.kind==="mdi"||_winMinimizable(ctx.cls);
  var canMax=ctx.kind==="win"&&_winMaximizable(ctx.cls,el);
  var canSize=ctx.kind==="mdi"||el.classList.contains("cs-win-sizeable");
  var canClose=ctx.kind==="mdi"||!!CS_WIN_SYS_MENU[ctx.cls]||!!CS_WIN_TAB[ctx.cls];/*v169 B 模態關閉資格同有效biSystemMenu八張,舊版kind==="modal"恆true使無資格模態系統選單關閉項誤啟用(開啟路徑雖已守門,狀態函式本身須一致)*/
  /*v167 A28 bsNone窗系統選單「移動」停用:bsNone無標題列不可拖曳
    (CreateParams@0x5d8430清空BorderIcons,audit_v166_a §1.2;TAB外殼窗非bsNone不受影響)*/
  var _bsNone=false;
  if(ctx.kind==="win")_bsNone=!!el.querySelector('[data-d94-border="bsNone"]');
  else if(ctx.kind==="modal"&&typeof d94ChromeOf==="function"&&ctx.cls){
    try{_bsNone=d94ChromeOf(ctx.cls).border==="bsNone";}catch(e){}
  }
  var canMove=!minimized&&!maximized&&!_bsNone;
  /*v167 A8 系統選單助記鍵(Win32標準:R還原/M移動/S大小/N最小化/X最大化/C關閉)*/
  return[
    {act:"restore",label:"還原",key:"R",enabled:minimized||maximized},
    {act:"move",label:"移動",key:"M",enabled:canMove},
    {act:"size",label:"大小",key:"S",enabled:canSize&&!minimized&&!maximized},
    {act:"min",label:"最小化",key:"N",enabled:canMin&&!minimized},
    {act:"max",label:"最大化",key:"X",enabled:canMax&&!maximized},
    {act:"sep"},
    {act:"close",label:"關閉",key:"C",enabled:canClose}
  ];
}
function _sysMenuOpen(ctx){
  _sysMenuClose();
  _sysMenuCtx=ctx;
  var menu=document.createElement("div");
  menu.className="cs-sysmenu";menu.setAttribute("role","menu");
  menu.setAttribute("aria-label","系統選單");
  _sysMenuState(ctx).forEach(function(it){
    if(it.act==="sep"){var hr=document.createElement("div");hr.className="cs-sysmenu-sep";menu.appendChild(hr);return;}
    var b=document.createElement("button");
    b.type="button";b.className="cs-sysmenu-item";
    b.innerHTML=it.label+"(<u>"+it.key+"</u>)";/*v167 A8 助記鍵底線標示(靜態字串,無注入面)*/
    b.setAttribute("role","menuitem");b.dataset.sysAct=it.act;
    if(!it.enabled){b.disabled=true;b.setAttribute("aria-disabled","true");}
    b.addEventListener("click",function(){_sysMenuClose();_sysMenuExec(ctx,it.act);});
    menu.appendChild(b);
  });
  document.body.appendChild(menu);
  _sysMenuEl=menu;
  var r=ctx.anchorRect||ctx.el.getBoundingClientRect();
  var mw=menu.offsetWidth||150,mh=menu.offsetHeight||170;
  menu.style.left=Math.max(4,Math.min(r.left,window.innerWidth-mw-4))+"px";
  menu.style.top=Math.max(4,Math.min(r.bottom,window.innerHeight-mh-4))+"px";
  document.addEventListener("pointerdown",_sysMenuOutside,true);
  var first=menu.querySelector(".cs-sysmenu-item:not([disabled])");
  if(first)first.focus({preventScroll:true});
}
/*v167 A9 視窗尺寸改變時關閉系統選單(錨點已失效,選單不應懸浮舊位置)*/
window.addEventListener("resize",function(){_sysMenuClose();});
function _sysMenuExec(ctx,act){
  /*v167 A9 ctx窗已被程式關閉/移除時不執行(舊版對detached節點操作或誤關他窗)*/
  if(ctx.el&&!ctx.el.isConnected)return;
  if(ctx.kind==="mdi"){
    var mf=window._mdiFloat;
    if(act==="restore"&&mf)mf.restore();
    else if(act==="min"&&mf){ctx.el._dockOrd=++_winDockSeq;mf.minimize();}
    else if(act==="close"){if(typeof window._mdiMinimizeForCloseAll==="function")window._mdiMinimizeForCloseAll();}/*關閉以最小化承接partial明標*/
    else if(act==="move")_kbMoveStart(ctx);
    else if(act==="size")_kbSizeStart(ctx);
    return;
  }
  if(ctx.kind==="modal"){
    if(act==="close")_modalCloseViaEsc();
    else if(act==="move")_kbMoveStart(ctx);
    return;
  }
  var cls=ctx.cls;
  if(act==="restore"){if(ctx.el.classList.contains("cs-win-max"))_winToggleMax(cls);else{_winDockRestore(cls);focusWindow(cls,{focusContent:false});}}
  else if(act==="min")_winDockMinimize(cls);
  else if(act==="max")_winToggleMax(cls);
  else if(act==="close")hideWindow(cls);
  else if(act==="move")_kbMoveStart(ctx);
  else if(act==="size")_kbSizeStart(ctx);
}
function _modalCloseViaEsc(){
  /*模態關閉走既有Esc路徑守門(setup/GAME OVER/倉庫取消),合成Escape事件觸發orig-assets handler*/
  try{document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));}catch(e){}
}
/* --- 鍵盤移動/大小模式(Win32系統選單Move/Size:方向鍵調整,Enter確認,Esc取消還原)--- */
function _kbMoveStart(ctx){
  _kbMoveEnd(false);
  var el=ctx.el;
  var saved;
  if(ctx.kind==="modal"){
    var box=document.querySelector("#overlayBox");
    saved={transform:box?box.style.transform:""};
    _kbMoveCtx={ctx:ctx,mode:"move",saved:saved,box:box};
  }else{
    if(ctx.kind==="mdi"&&window._mdiFloat)window._mdiFloat.ensureFloating();
    saved={left:el.style.left,top:el.style.top};
    _kbMoveCtx={ctx:ctx,mode:"move",saved:saved};
  }
  el.classList.add("cs-kb-moving");
}
function _kbSizeStart(ctx){
  _kbMoveEnd(false);
  var el=ctx.el;
  if(ctx.kind==="mdi"&&window._mdiFloat)window._mdiFloat.ensureFloating();
  _kbMoveCtx={ctx:ctx,mode:"size",saved:{width:el.style.width,height:el.style.height,left:el.style.left}};
  el.classList.add("cs-kb-moving");
}
function _kbMoveEnd(cancel){
  if(!_kbMoveCtx)return;
  var c=_kbMoveCtx;_kbMoveCtx=null;
  c.ctx.el.classList.remove("cs-kb-moving");
  if(cancel){
    if(c.ctx.kind==="modal"){if(c.box)c.box.style.transform=c.saved.transform;}
    else{
      if(c.saved.left!=null)c.ctx.el.style.left=c.saved.left;
      if(c.saved.top!=null)c.ctx.el.style.top=c.saved.top;
      if(c.saved.width!=null)c.ctx.el.style.width=c.saved.width;
      if(c.saved.height!=null)c.ctx.el.style.height=c.saved.height;
    }
  }
  try{c.ctx.el.focus({preventScroll:true});}catch(e){}
}
document.addEventListener("keydown",function(e){
  if(_sysMenuEl){
    var items=Array.prototype.slice.call(_sysMenuEl.querySelectorAll(".cs-sysmenu-item:not([disabled])"));
    var idx=items.indexOf(document.activeElement);
    if(e.key==="Escape"){e.preventDefault();e.stopPropagation();_sysMenuClose();return;}
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){
      e.preventDefault();
      var n=items.length;if(!n)return;
      var next=e.key==="ArrowDown"?(idx+1)%n:(idx-1+n)%n;
      items[next].focus({preventScroll:true});return;
    }
    if(e.key==="Home"&&items.length){e.preventDefault();items[0].focus({preventScroll:true});return;}
    if(e.key==="End"&&items.length){e.preventDefault();items[items.length-1].focus({preventScroll:true});return;}
    /*v167 A9 Tab關閉系統選單並還焦點給原窗(Win32選單鍵盤語意,不讓Tab穿入底層)*/
    if(e.key==="Tab"){
      e.preventDefault();e.stopPropagation();
      var _ctx=_sysMenuCtx;_sysMenuClose();
      if(_ctx&&_ctx.el&&_ctx.el.isConnected)try{_ctx.el.focus({preventScroll:true});}catch(err){}
      return;
    }
    /*v167 A8 助記鍵單鍵執行(R/M/S/N/X/C,停用項不在items內自動略過)*/
    if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&/^[a-zA-Z]$/.test(e.key)){
      var _want={r:"restore",m:"move",s:"size",n:"min",x:"max",c:"close"}[e.key.toLowerCase()];
      if(_want){
        var _st=_sysMenuState(_sysMenuCtx);
        for(var _i=0;_i<_st.length;_i++){
          if(_st[_i].act===_want&&_st[_i].enabled){
            e.preventDefault();e.stopPropagation();
            var _c2=_sysMenuCtx;_sysMenuClose();_sysMenuExec(_c2,_want);
            return;
          }
        }
      }
    }
    return;
  }
  if(!_kbMoveCtx)return;
  var c=_kbMoveCtx,el=c.ctx.el;
  if(e.key==="Enter"){e.preventDefault();_kbMoveEnd(false);return;}
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();_kbMoveEnd(true);return;}
  var step=e.shiftKey?1:16;
  var d={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
  if(!d)return;
  e.preventDefault();
  if(c.mode==="move"){
    if(c.ctx.kind==="modal"){
      var box=c.box;if(!box)return;
      var m=/translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)/.exec(box.style.transform||"");
      var tx=(m?+m[1]:0)+d[0],ty=(m?+m[2]:0)+d[1];
      var r=box.getBoundingClientRect();
      var baseLeft=r.left-(m?+m[1]:0),baseTop=r.top-(m?+m[2]:0);
      tx=Math.max(-(baseLeft+r.width-40),Math.min(tx,window.innerWidth-40-baseLeft));
      ty=Math.max(-baseTop,Math.min(ty,window.innerHeight-24-baseTop));
      box.style.transform="translate("+Math.round(tx)+"px,"+Math.round(ty)+"px)";
    }else{
      el.style.left=Math.round((parseFloat(el.style.left)||0)+d[0])+"px";
      el.style.top=Math.round((parseFloat(el.style.top)||0)+d[1])+"px";
      if(c.ctx.kind==="win"){var r0=_winReg.get(c.ctx.cls);if(r0)_winClamp(r0,true);}
      else{var w=el.offsetWidth||0;el.style.left=Math.max(-(w-40),Math.min(parseFloat(el.style.left)||0,window.innerWidth-40))+"px";
        el.style.top=Math.max(0,Math.min(parseFloat(el.style.top)||0,window.innerHeight-24))+"px";}
    }
  }else{/*size:右/下放大,左/上縮小(bsSizeable)*/
    var dw=d[0],dh=d[1];
    if(c.ctx.kind==="mdi"){
      var cur=el.getBoundingClientRect().width;
      var nw=Math.max(280,Math.min(window.innerWidth-8,cur+dw+dh*4/3));
      el.style.width=Math.round(nw)+"px";
    }else{
      var root=el.querySelector(":scope > .dfm94-wrap, :scope > .dfm94-box, :scope > [data-dfm-client]")||el.firstElementChild;
      if(root){
        /*v167 A18 鍵盤大小以layout尺寸(offsetWidth)為準並寫入userW/userH:
          舊版用getBoundingClientRect(含zoom縮放後尺寸)寫回style.width,
          zoom<1時尺寸跳變且_winFit又覆寫(A17),大小模式近乎無效*/
        var r1=_winReg.get(c.ctx.cls);
        if(dw){var _nw=Math.max(160,Math.round(root.offsetWidth+dw));
          root.style.width=_nw+"px";if(r1)r1._userW=_nw;}
        if(dh){var _nh=Math.max(80,Math.round(root.offsetHeight+dh));
          root.style.minHeight=_nh+"px";if(r1)r1._userH=_nh;}
        if(r1){_winFit(r1);_winClamp(r1,true);}
      }
    }
  }
},true);
/*v167 A12 鍵盤移動/大小模式中滑鼠點擊=確認結束(Win32 Move/Size modal loop語意):
  舊版點擊穿透到底層控件,模式仍懸掛,之後方向鍵繼續移窗造成混亂。點擊被模式吃掉。*/
document.addEventListener("pointerdown",function(e){
  if(!_kbMoveCtx)return;
  if(_sysMenuEl&&_sysMenuEl.contains(e.target))return;
  e.preventDefault();e.stopPropagation();
  _kbMoveEnd(false);
},true);
/* --- Alt+Space系統選單 / Alt+F4關窗(Win32)--- */
function _winCtxFromFocus(){
  var ae=document.activeElement;
  if(_winModalOpen()){
    var box=document.querySelector("#overlayBox");
    var formEl=box?box.querySelector("[data-dfm89-form]"):null;
    var cls=formEl?formEl.getAttribute("data-dfm89-form"):null;
    /*v167 A25 模態系統選單錨點改標題列左上:舊版anchorRect為整個overlayBox,
      選單開在窗體左下角而非系統圖示下方(Win32選單貼齊標題列左端)*/
    var _t=box?box.querySelector(".dfm88-title,.dfm94-title,.hand-win-title"):null;
    var _ar=_t?_t.getBoundingClientRect():(box?box.getBoundingClientRect():null);
    if(cls&&CS_WIN_SYS_MENU[cls])return{kind:"modal",cls:cls,el:box,anchorRect:_ar};
    return{kind:"modal",cls:cls,el:box,anchorRect:_ar,noSys:!cls||!CS_WIN_SYS_MENU[cls]};
  }
  /*v170 B Alt+Space系統選單錨點貼標題列左下(同模態A25):舊版win/mdi以整窗rect為錨,
    選單開在窗體底部而非系統圖示下方*/
  var _titleRect=function(el){var t=el.querySelector(".dfm88-title,.dfm94-title,.choice-store-title,.hand-win-title,.mdi-float-title");
    return t?t.getBoundingClientRect():el.getBoundingClientRect();};
  var win=ae&&ae.closest?ae.closest(".cs-win"):null;
  if(win){
    var cls2=win.getAttribute("data-win");
    return{kind:"win",cls:cls2,el:win,anchorRect:_titleRect(win),
      noSys:!CS_WIN_SYS_MENU[cls2]&&!CS_WIN_TAB[cls2]};
  }
  var frame=document.querySelector("#mdiFloat");
  if(frame&&ae&&frame.contains(ae)&&!frame.classList.contains("mdi-no-chrome")){
    return{kind:"mdi",cls:frame.dataset.mdiChild||"TInStore",el:frame,anchorRect:_titleRect(frame)};
  }
  /*v167 A11 焦點不在任何窗內(點過舞台/選單列後焦點回body)時Alt+Space/Alt+F4
    fallback至作用窗:最上層非最小化cs-win,無則MDI子窗。舊版直接無反應,
    與Win32作用窗恆接收系統鍵語意不符(HTML適配)。系統選單開啟中以其ctx為準(A9)。*/
  if(_sysMenuEl&&_sysMenuCtx)return _sysMenuCtx;
  var _top=topWindowCls(true);
  if(_top){var _r=_winReg.get(_top);
    return{kind:"win",cls:_top,el:_r.el,anchorRect:_titleRect(_r.el),
      noSys:!CS_WIN_SYS_MENU[_top]&&!CS_WIN_TAB[_top]};}
  if(frame&&!frame.classList.contains("mdi-no-chrome")&&frame.style.display!=="none"){
    return{kind:"mdi",cls:frame.dataset.mdiChild||"TInStore",el:frame,anchorRect:_titleRect(frame)};
  }
  return null;
}
document.addEventListener("keydown",function(e){
  if(!e.altKey||e.ctrlKey||e.metaKey)return;
  /*v167 A12 鍵盤移動/大小模式中Alt+Space/Alt+F4不穿透:舊版模式懸掛下Alt+F4關窗,
    之後Enter/Esc對已移除節點操作。先結束模式才接受系統鍵。*/
  if(_kbMoveCtx&&(e.key===" "||e.code==="Space"||e.key==="F4")){
    e.preventDefault();e.stopPropagation();return;
  }
  if(e.key===" "||e.code==="Space"){
    var ctx=_winCtxFromFocus();
    if(!ctx||ctx.noSys)return;/*無biSystemMenu原版無系統選單*/
    e.preventDefault();e.stopPropagation();
    if(_sysMenuEl)_sysMenuClose();else _sysMenuOpen(ctx);
    return;
  }
  if(e.key==="F4"){
    var ctx2=_winCtxFromFocus();
    if(!ctx2)return;
    /*v167 A10 模態Alt+F4尊重有效BorderIcons:無biSystemMenu(54張有效[],CreateParams
      @0x5d8378遮罩)原版Alt+F4不關窗(v166 B03明載),舊版模態路徑忽略noSys一律關。
      窗內確定/取消/Esc守門路徑不變。*/
    if(ctx2.kind==="modal"){if(ctx2.noSys)return;e.preventDefault();_modalCloseViaEsc();return;}
    if(ctx2.kind==="mdi"){e.preventDefault();if(typeof window._mdiMinimizeForCloseAll==="function")window._mdiMinimizeForCloseAll();return;}
    if(ctx2.noSys)return;/*無biSystemMenu Alt+F4不關(原版語意)*/
    e.preventDefault();
    hideWindow(ctx2.cls);/*走onClose veto*/
  }
},true);
/* --- 標題列按鈕綁定 data-win-btn=min/max/close/sys(實作員1產DOM;委派涵蓋後產節點)--- */
document.addEventListener("click",function(e){
  var t=e.target;if(!t||!t.closest)return;
  var btn=t.closest("[data-win-btn]");
  if(!btn){
    /*既有標題圖示(form-icon*)點擊開系統選單(biSystemMenu八張)*/
    var icon=t.closest(".form-icon,.form-icon-main,.form-icon-sedit");
    if(!icon)return;
    var win0=icon.closest(".cs-win");
    var formEl=icon.closest("[data-dfm89-form]");
    var cls0=win0?win0.getAttribute("data-win"):(formEl?formEl.getAttribute("data-dfm89-form"):null);
    if(!cls0||!CS_WIN_SYS_MENU[cls0])return;
    e.preventDefault();e.stopPropagation();
    if(win0)_sysMenuOpen({kind:"win",cls:cls0,el:win0,anchorRect:icon.getBoundingClientRect()});
    else{var box=document.querySelector("#overlayBox");_sysMenuOpen({kind:"modal",cls:cls0,el:box,anchorRect:icon.getBoundingClientRect()});}
    return;
  }
  var act=btn.getAttribute("data-win-btn");
  var frame=btn.closest("#mdiFloat");
  if(frame){
    if(act==="sys"){e.preventDefault();e.stopPropagation();
      if(_sysMenuEl)_sysMenuClose();
      else _sysMenuOpen({kind:"mdi",cls:frame.dataset.mdiChild||"TInStore",el:frame,anchorRect:btn.getBoundingClientRect()});}
    else if(act==="min"){/*mdi minBtn既有click handler處理,此處只補停靠序*/
      if(!frame.classList.contains("mdi-min"))frame._dockOrd=++_winDockSeq;}
    else if(act==="close"){e.preventDefault();e.stopPropagation();
      if(typeof window._mdiMinimizeForCloseAll==="function")window._mdiMinimizeForCloseAll();}
    return;
  }
  var win=btn.closest(".cs-win");
  if(win){
    var cls=win.getAttribute("data-win");
    if(act==="min"){e.preventDefault();e.stopPropagation();
      if(win.classList.contains("cs-win-min")){_winDockRestore(cls);focusWindow(cls,{focusContent:false});}
      else if(_winMinimizable(cls))_winDockMinimize(cls);}
    else if(act==="max"){e.preventDefault();e.stopPropagation();_winToggleMax(cls);}
    else if(act==="close"){
      if(btn.hasAttribute("onclick"))return;/*既有路徑不雙觸發*/
      e.preventDefault();e.stopPropagation();hideWindow(cls);}
    else if(act==="sys"){e.preventDefault();e.stopPropagation();
      if(_sysMenuEl)_sysMenuClose();
      else _sysMenuOpen({kind:"win",cls:cls,el:win,anchorRect:btn.getBoundingClientRect()});}
    return;
  }
  /*模態標題列按鈕:sys開選單,close無onclick走Esc守門,min/max原版bsDialog遮罩無資格不動作*/
  var box2=btn.closest("#overlayBox");
  if(box2){
    var formEl2=box2.querySelector("[data-dfm89-form]");
    var cls2=formEl2?formEl2.getAttribute("data-dfm89-form"):null;
    if(act==="sys"&&cls2&&CS_WIN_SYS_MENU[cls2]){e.preventDefault();e.stopPropagation();
      if(_sysMenuEl)_sysMenuClose();
      else _sysMenuOpen({kind:"modal",cls:cls2,el:box2,anchorRect:btn.getBoundingClientRect()});}
    else if(act==="close"&&!btn.hasAttribute("onclick")){e.preventDefault();e.stopPropagation();_modalCloseViaEsc();}
  }
});
/*雙擊系統圖示關閉(Win32慣例):僅biSystemMenu窗*/
document.addEventListener("dblclick",function(e){
  var t=e.target;if(!t||!t.closest)return;
  var sys=t.closest('[data-win-btn="sys"],.form-icon,.form-icon-main,.form-icon-sedit');
  if(!sys)return;
  var frame=sys.closest("#mdiFloat");
  if(frame){e.preventDefault();if(typeof window._mdiMinimizeForCloseAll==="function")window._mdiMinimizeForCloseAll();return;}
  var win=sys.closest(".cs-win");
  if(win){var cls=win.getAttribute("data-win");
    if(CS_WIN_SYS_MENU[cls]||CS_WIN_TAB[cls]){e.preventDefault();hideWindow(cls);}return;}
  var box=sys.closest("#overlayBox");
  if(box){var f=box.querySelector("[data-dfm89-form]");var c=f?f.getAttribute("data-dfm89-form"):null;
    if(c&&CS_WIN_SYS_MENU[c]){e.preventDefault();_modalCloseViaEsc();}}
});
/*v167 A7 右鍵標題列/系統圖示開系統選單並置前(Win32 biSystemMenu語意,
  有效八張見CS_WIN_SYS_MENU+TAB外殼+MDI子窗):舊版右鍵只有瀏覽器選單且不置前。
  無資格窗/內容區右鍵不攔截,保留瀏覽器/輸入框選單。*/
document.addEventListener("contextmenu",function(e){
  var t=e.target;if(!t||!t.closest)return;
  if(t.closest("input,textarea,select,[contenteditable]"))return;
  var title=t.closest(".dfm88-title,.dfm94-title,.choice-store-title,#choiceStoreTypeBox > h2,.mdi-float-title,.hand-win-title");
  var sys=t.closest('[data-win-btn="sys"],.form-icon,.form-icon-main,.form-icon-sedit');
  if(!title&&!sys)return;
  var frame=t.closest("#mdiFloat");
  if(frame){
    if(frame.classList.contains("mdi-no-chrome"))return;
    e.preventDefault();
    if(window._mdiFloat)window._mdiFloat.setRaised(true);
    _sysMenuOpen({kind:"mdi",cls:frame.dataset.mdiChild||"TInStore",el:frame,
      anchorRect:(title||frame).getBoundingClientRect()});
    return;
  }
  var win=t.closest(".cs-win");
  if(win){
    var cls=win.getAttribute("data-win");
    if(!CS_WIN_SYS_MENU[cls]&&!CS_WIN_TAB[cls])return;
    e.preventDefault();
    focusWindow(cls,{focusContent:false,restoreMin:false});
    _sysMenuOpen({kind:"win",cls:cls,el:win,anchorRect:(title||win).getBoundingClientRect()});
    return;
  }
  var box=t.closest("#overlayBox");
  if(box){
    var f=box.querySelector("[data-dfm89-form]");
    var c=f?f.getAttribute("data-dfm89-form"):null;
    if(!c||!CS_WIN_SYS_MENU[c])return;
    e.preventDefault();
    _sysMenuOpen({kind:"modal",cls:c,el:box,anchorRect:(title||box).getBoundingClientRect()});
  }
});
/* --- bsSizeable縮放把手:右下角+邊緣(僅bsSizeable窗;bsDialog/bsToolWindow/bsNone不可縮放維持原版)--- */
document.addEventListener("pointerdown",function(e){
  if(e.button!==0)return;
  var t=e.target;if(!t||!t.closest)return;
  var win=t.closest(".cs-win.cs-win-sizeable");
  var frame=t.closest("#mdiFloat");
  var el=win||frame;
  if(!el)return;
  if(el.classList.contains("cs-win-min")||el.classList.contains("mdi-min")||el.classList.contains("mdi-no-chrome"))return;
  if(win&&win.classList.contains("cs-win-max"))return;/*v167 A6 最大化窗不可拉邊縮放*/
  if(t.closest("button,input,select,textarea,a,label,[data-win-btn]"))return;
  /*v167 A19 右/下捲軸區不觸發縮放:舊版EDGE=7落在16px classic捲軸內,
    拖捲軸右緣被誤判拉邊縮放。offset超出client區即捲軸。*/
  if((t===el||t.classList&&/dfm94-wrap|dfm94-box/.test(t.className))&&
     (e.offsetX>el.clientWidth||e.offsetY>el.clientHeight))return;
  var r=el.getBoundingClientRect();
  var EDGE=7;
  var onR=e.clientX>=r.right-EDGE,onB=e.clientY>=r.bottom-EDGE,onL=e.clientX<=r.left+EDGE,onT=e.clientY<=r.top+EDGE;
  if(!(onR||onB||onL||onT))return;
  if(onT&&!onL&&!onR)return;/*上邊留給標題拖曳*/
  e.preventDefault();e.stopPropagation();
  var sx=e.clientX,sy=e.clientY,pid=e.pointerId;
  var root=win?(el.querySelector(":scope > .dfm94-wrap, :scope > .dfm94-box, :scope > [data-dfm-client]")||el.firstElementChild):null;
  /*v167 A18 cs-win縮放基準用layout尺寸(root.offsetWidth,不含zoom):
    舊版ow=rect寬(zoom後)寫回style.width,zoom<1時一拉就跳變;MDI框無zoom維持rect。*/
  var ow=frame?r.width:(root?root.offsetWidth:r.width);
  var oh=frame?r.height:(root?root.offsetHeight:r.height);
  var ol=parseFloat(el.style.left)||r.left;
  if(frame&&window._mdiFloat){window._mdiFloat.ensureFloating();window._mdiFloat.setRaised(true);
    ol=parseFloat(el.style.left)||r.left;}
  /*v167 A19 縮放中游標依方向(ew/ns/nwse/nesw),結束還原*/
  try{document.body.style.cursor=(onR||onL)&&(onB)?(onR?"nwse-resize":"nesw-resize"):(onR||onL)?"ew-resize":"ns-resize";
      document.body.style.userSelect="none";}catch(err){}
  var mv=function(ev){
    if(pid!=null&&ev.pointerId!==pid)return;
    var dx=ev.clientX-sx,dy=ev.clientY-sy;
    if(frame){
      var nw=ow+(onR?dx:0)-(onL?dx:0)+((onB&&!onR&&!onL)?dy*4/3:0);
      nw=Math.max(280,Math.min(window.innerWidth-8,nw));
      if(onL)el.style.left=Math.round(ol+(ow-nw))+"px";
      el.style.width=Math.round(nw)+"px";
    }else if(root){
      var rr=_winReg.get(win.getAttribute("data-win"));
      if(onR||onL){
        var w2=Math.max(160,Math.min(window.innerWidth-8,ow+(onR?dx:-dx)));
        root.style.width=Math.round(w2)+"px";
        if(rr)rr._userW=Math.round(w2);/*v167 A17 使用者尺寸不被fit覆寫*/
        /*v167 A18 左邊縮放夾限後以實際寬差移left:舊版left=ol+dx,寬被160下限夾住後
          窗仍續向左漂移、右緣不固定*/
        if(onL)el.style.left=Math.round(ol+(ow-w2))+"px";
      }
      if(onB){var h2=Math.max(80,Math.round(oh+dy));
        root.style.minHeight=h2+"px";if(rr)rr._userH=h2;}
      if(rr){_winFit(rr);_winClamp(rr,true);}
    }
  };
  var up=function(ev){
    if(ev&&pid!=null&&ev.pointerId!==pid)return;
    try{document.body.style.cursor="";document.body.style.userSelect="";}catch(err){}
    document.removeEventListener("pointermove",mv);
    document.removeEventListener("pointerup",up);
    document.removeEventListener("pointercancel",up);
    window.removeEventListener("blur",up);
  };
  document.addEventListener("pointermove",mv);
  document.addEventListener("pointerup",up);
  document.addEventListener("pointercancel",up);
  window.addEventListener("blur",up);
},true);
/* --- 手刻窗/確認框可拖 + 模態拖曳邊界統一40px(ui.js capture版夾160px,此處後寫放寬至40;
       標題列至少露40px可達,與winLayer/MDI同規,HTML適配)--- */
(function(){
  var drag=null;
  window.addEventListener("pointerdown",function(e){
    if(e.button!==0)return;
    var t=e.target;if(!t||!t.closest)return;
    if(!_winModalOpen())return;
    var box=document.querySelector("#overlayBox");
    if(!box||!box.contains(t))return;
    if(t.closest("button,input,select,textarea,a,label,[data-win-btn]"))return;
    var title=t.closest(".dfm88-title,.dfm94-title,.hand-win-title,.choice-store-title");
    var confirm=t.closest('[role="alertdialog"]');
    if(!title&&!confirm)return;
    var m=/translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)/.exec(box.style.transform||"");
    var r=box.getBoundingClientRect();
    drag={pid:e.pointerId,sx:e.clientX,sy:e.clientY,
      ox:m?+m[1]:0,oy:m?+m[2]:0,
      baseLeft:r.left-(m?+m[1]:0),baseTop:r.top-(m?+m[2]:0),w:r.width,box:box};
    if(!title){/*手刻/確認框ui.js不處理,此處接管拖曳*/
      try{t.setPointerCapture&&e.pointerId!=null&&t.setPointerCapture(e.pointerId);}catch(err){}
    }
  },true);
  window.addEventListener("pointermove",function(e){
    if(!drag||(drag.pid!=null&&e.pointerId!==drag.pid))return;
    if(e.pointerType==="mouse"&&!(e.buttons&1)){drag=null;return;}
    var tx=drag.ox+e.clientX-drag.sx,ty=drag.oy+e.clientY-drag.sy;
    tx=Math.max(-(drag.baseLeft+drag.w-40),Math.min(tx,window.innerWidth-40-drag.baseLeft));
    ty=Math.max(-drag.baseTop,Math.min(ty,window.innerHeight-24-drag.baseTop));
    drag.box.style.transform="translate("+Math.round(tx)+"px,"+Math.round(ty)+"px)";
  });
  var end=function(e){if(drag&&(drag.pid==null||!e||e.pointerId===drag.pid))drag=null;};
  window.addEventListener("pointerup",end);
  window.addEventListener("pointercancel",end);
  window.addEventListener("blur",function(){drag=null;});
})();

/*v167 A19 bsSizeable/MDI邊緣hover游標提示:舊版邊緣7px可拉但游標恆箭頭,
  使用者無從得知可縮放。rAF節流,只在sizeable/mdi框上計算,離開還原(HTML適配)。*/
(function(){
  var raf=0,lastEl=null;
  document.addEventListener("pointermove",function(e){
    if(e.pointerType&&e.pointerType!=="mouse")return;
    if(raf)return;
    var cx=e.clientX,cy=e.clientY,tgt=e.target;
    raf=requestAnimationFrame(function(){
      raf=0;
      var el=tgt&&tgt.closest?tgt.closest(".cs-win.cs-win-sizeable,#mdiFloat"):null;
      if(lastEl&&lastEl!==el){lastEl.style.cursor="";lastEl=null;}
      if(!el||el.classList.contains("cs-win-min")||el.classList.contains("mdi-min")||
         el.classList.contains("cs-win-max")||el.classList.contains("mdi-no-chrome"))return;
      var r=el.getBoundingClientRect(),EDGE=7;
      var onR=cx>=r.right-EDGE,onB=cy>=r.bottom-EDGE,onL=cx<=r.left+EDGE,onT=cy<=r.top+EDGE;
      var cur="";
      if((onR||onL)&&onB)cur=onR?"nwse-resize":"nesw-resize";
      else if(onR||onL)cur="ew-resize";
      else if(onB)cur="ns-resize";
      el.style.cursor=cur;
      lastEl=cur?el:null;
    });
  },{passive:true});
})();
