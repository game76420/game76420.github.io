/* v148 城市/專家/宣傳/開店編輯器 — 依 audit_v148/audit_city_setup.md 36 項完整候選實作。
   原版 cs.exe 只靜態分析未執行；待裁決(TON/FK/地圖難度/HTML✕/遮罩半透明)未碰。
   本檔以包裝/攔截既有函式為主，少數直接 patch 在 setup.js/ui.js/dfm-forms.js/render.js。 */
(function(){
"use strict";
var $v=function(s,r){return (r||document).querySelector(s);};
var $$v=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
function escV(s){return typeof escUI==="function"?escUI(s):String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function safe(fn){try{return fn();}catch(e){return undefined;}}

/* ---------- B1/B2 旗標狀態 ---------- */
var _setupFlow=false;           /* Main+0x6a79 開店/選地流程進行中 */
var _attackTargetMode=false;    /* Main+0xd1241 攻擊選目標 */
var _pendingAttack=null;        /* {atkIdx,role} AttackActive 已選種類待選目標 */
var _pendingLayout=null;        /* A11 待今日營業結束生效的配置 */
var _fillLevel=2;              /* G3 TSEdit+0x848 預設2=滿 */
window._v148={get setupFlow(){return setupFlowActive();},get attackTargetMode(){return _attackTargetMode;},
  get pendingAttack(){return _pendingAttack;},get pendingLayout(){return _pendingLayout;},
  get fillLevel(){return _fillLevel;},setFillLevel:function(n){_fillLevel=[0,1,2].includes(n)?n:2;return _fillLevel;}};
function setupFlowActive(){
  safe(function(){if(typeof G!=="undefined"&&G&&+G._openFlow>0)_setupFlow=true;});
  if(_setupFlow&&typeof G!=="undefined"&&G&&!+G._openFlow&&G.phase==="play"&&!window._buyReportActive
     &&!document.querySelector('#winLayer .cs-win[data-win="TChoiceStoreType"],#winLayer .cs-win[data-win="TChoiceStore"],#winLayer .cs-win[data-win="TStep"],#cityMapSvg,.city-guide-opening')
     &&!(typeof layoutMode!=="undefined"&&layoutMode)){
    /* 開店完成後 _openFlow 清0且無選地窗:旗標同步清0(F3時點由buyReportOk攔截另行保證順序) */
    var st=safe(function(){return store();});
    if(st&&st.notOpen!==true)_setupFlow=false;
  }
  return _setupFlow;
}
window.setupFlowActive=setupFlowActive;
window.attackTargetMode=function(){return _attackTargetMode;};

/* ---------- A1/H3 專家窗本體:mode0主動確認不倒數 / mode1事件倒數6 ---------- */
var EXPERT_CLS={market:"TSellProTalk",hr:"TManControlSpeech",media:"TMediaProSpeech",account:"TMoneyProSpeech",
  detect:"TDetectProSpeech",design:"TSEditProSpeech",training:"TTraningCheck",manager:"TSpecialStoreMan",special:"TSpecialStoreMan"};
function expertHTML(kind,lines,mode){
  var f=(typeof EXPERT_SPEECH!=="undefined"&&EXPERT_SPEECH[kind])||EXPERT_SPEECH.market;
  var ex=({hr:[3,6,107,4,132,105,24,169],media:[5,5,102,4,131,100,19,166],account:[4,5,107,3,132,105,21,168],
    market:[4,5,102,3,132,100,21,168],detect:[4,5,107,3,132,105,21,168],design:[0,0,107,3,123,105,23,160],
    training:[3,4,102,3,126,100,19,161],manager:[0,0,107,3,123,105,23,160],special:[4,1,107,3,123,105,23,160]})[kind]||[3,6,107,4,132,105,24,169];
  var btns=f[6].map(function(h,i){
    var left=(kind==="market"?240:kind==="account"?232:(kind==="design"||kind==="manager")?248:kind==="special"?200:192)+i*48;
    var top=(kind==="design"||kind==="manager"||kind==="special")?72:80;
    return '<button type="button" data-v148-expert-btn="'+i+'" '+(h?'title="'+escV(h)+'" ':"")+
      'aria-label="'+escV(h||"確定")+'" style="position:absolute;left:'+left+'px;top:'+top+'px;width:40px;height:40px;padding:0;background:transparent;border:0">'+
      ((typeof csbtnImg==="function"&&csbtnImg(i===0?0:2,h||"確定","width:40px;height:40px"))||escV(h||"確定"))+"</button>";
  }).join("");
  var title=f[2]+(mode===1?((kind==="market"||kind==="hr")?"  ~6":" ~6"):"");
  var body='<div class="v136-expert" data-v148-expert="'+kind+'" data-v148-mode="'+mode+'" style="position:relative;width:'+f[0]+'px;height:'+f[1]+'px;max-width:100%">'+
    '<div style="position:absolute;left:'+ex[0]+'px;top:'+ex[1]+'px;width:'+ex[2]+'px;height:122px;border:1px inset #d4d0c8;box-sizing:border-box;overflow:hidden">'+
    '<span class="v152-portrait" style="width:'+ex[5]+'px;height:120px">'+(typeof expertIcon==="function"?expertIcon((typeof EXPERT_ICON!=="undefined"&&EXPERT_ICON[kind])||"exp-research",ex[5]):"")+"</span></div>"+btns+/*v152肖像margin移除:bevel邊框1px即原版+1偏移,寬不再縮1;100寬肖像高強制120裁切(TImage非Stretch)*/
    '<div role="region" aria-label="專家建議內容" style="position:absolute;left:'+ex[3]+'px;top:'+ex[4]+'px;width:'+f[4]+'px;height:'+f[5]+'px;box-sizing:border-box">'/*v152底圖寬回原版f[4],移除max-width縮小*/+
    ((typeof csbtnImg==="function"&&csbtnImg(183,"","position:absolute;left:0;top:0;width:100%;height:100%"))||"")+
    lines.map(function(t,i){return '<p style="position:absolute;left:'+(ex[6]-ex[3])+'px;top:'+(ex[7]-ex[4]+i*24)+'px;margin:0;font-size:13px;line-height:13px;max-height:24px;overflow:hidden;max-width:'+(f[4]-(ex[6]-ex[3])-10)+'px;white-space:normal;word-break:break-all" title="'+escV(t)+'">'+escV(t)+"</p>";}).join("")/*v152 A-51長行限寬換行不溢出窗外(HTML適配),行高13同原版Label高*/+
    "</div></div>";
  return {title:title,body:body,w:f[0],h:f[1],baseTitle:f[2]};
}
function showExpertSpeechV148(kind,tips,opts){
  opts=opts||{};
  var mode=opts.mode===1?1:0; /* A1:主動ShowModal mode=0不倒數;事件Show mode=1倒數6(0x4eaf24/0x4df6a4) */
  if(typeof layoutMode!=="undefined"&&layoutMode&&!opts.force){
    safe(function(){_pendingExpertSpeech={kind:kind,tips:tips,owner:typeof G!=="undefined"?G:null};});
    safe(function(){msg("配置中，專家建議將在離開配置後顯示。");});
    return false;
  }
  if(!(typeof EXPERT_SPEECH!=="undefined"&&EXPERT_SPEECH[kind]))kind="market";
  var raw=Array.isArray(tips)?tips:(tips==null?[]:[tips]);
  var withHead=(kind==="design"&&!opts.rawLines)?["我是做室內設計的啦,","我是男的喔"].concat(raw):raw;
  var lines=typeof speechLines==="function"?speechLines(withHead):withHead.map(String);
  if(!lines.length&&!raw.length)return false;
  if(!lines.length)lines=[""];
  var built=expertHTML(kind,lines,mode);
  var settled=false;
  function done(ok){
    if(settled)return;settled=true;
    document.removeEventListener("keydown",escKey,true);
    if(opts.nonModal){safe(function(){hideWindow(EXPERT_CLS[kind]||"TSellProTalk");});}
    else safe(function(){hideOverlay();});
    var cb=ok?opts.onOk:opts.onCancel;
    if(typeof cb==="function")safe(cb);
  }
  function escKey(e){
    if(e.key!=="Escape"||e.repeat||e.isComposing)return;
    if(!document.querySelector('[data-v148-expert="'+kind+'"]')){document.removeEventListener("keydown",escKey,true);return;}
    e.preventDefault();e.stopPropagation();done(false);
  }
  var html=(typeof dfmBox==="function")?dfmBox(built.w,built.h,built.title,built.body,"v136-tile v152-speech"):built.body;/*v152說話窗專屬類client padding0,不改全域dfmBox(E組)*/
  if(opts.nonModal&&typeof showWindow==="function"){
    var cls=EXPERT_CLS[kind]||"TSellProTalk";
    if(typeof isWindowOpen==="function"&&isWindowOpen(cls))return false; /* 已開跳過不置前 */
    showWindow(cls,html);
  }else{
    showOverlay(html,!!opts.nested);
  }
  var box=document.querySelector('[data-v148-expert="'+kind+'"]');
  var wrap=box?box.closest(".dfm94-box")||box.parentElement:null;
  safe(function(){var bx=wrap;if(bx&&typeof _csbtnTileBg==="function")/*v165 D13 壁紙套本專家窗FormShow rand%5+64*/_csbtnTileBg(bx,64+(typeof csRand==="function"?csRand():Math.floor(Math.random()*32768))%5/*v154 B21 壁紙64+rand()%5殘留入口*/);});
  $$v("[data-v148-expert-btn]",box||document).forEach(function(b){
    b.onclick=function(){safe(function(){playSound("Sure");});done(+b.getAttribute("data-v148-expert-btn")===0);};
  });
  document.addEventListener("keydown",escKey,true);
  if(mode===1&&wrap&&typeof _v146CountdownTitle==="function"){
    /* 倒數歸零自動關:攔截hideOverlay結果分流為取消 */
    _v146CountdownTitle(built.baseTitle,wrap,(kind==="market"||kind==="hr")?"  ~":" ~");
    var iv=setInterval(function(){
      if(settled){clearInterval(iv);return;}
      if(!document.querySelector('[data-v148-expert="'+kind+'"]')){clearInterval(iv);done(false);}
    },250);
  }
  var first=box&&box.querySelector("[data-v148-expert-btn]");
  if(first&&mode===0)safe(function(){first.focus({preventScroll:true});});
  return true;
}
if(typeof showExpertSpeech==="function")showExpertSpeech=showExpertSpeechV148;

/* A2 CityGuide:開場mode1不倒數(setup.js已刪逐字);手動/事件mode0倒數6,已開跳過 */
if(typeof showCityGuide==="function"){
  var _origCityGuide=showCityGuide;
  showCityGuide=function(){
    if(document.querySelector(".city-guide-opening,[data-dfm-form='TCityGuide']"))return false;
    return _origCityGuide.apply(this,arguments);
  };
}

/* ---------- A7/A8/A9/A12 generic confirm -> 專家模態 ---------- */
function parseMoney(s){var m=String(s).replace(/,/g,"").match(/\d+/);return m?+m[0]:0;}
if(typeof confirmOverlay==="function"){
  var _origConfirm=confirmOverlay;
  confirmOverlay=function(text,onOk,onCancel){
    var t=String(text||""),lines=t.split("\n");
    if(t.indexOf("登廣告徵人囉!")===0){ /* A7 0x4c2584 */
      return showExpertSpeechV148("hr",["登廣告徵人囉!","確定嗎?","收費只要10000元!"],{mode:0,onOk:onOk,onCancel:onCancel});
    }
    if(t.indexOf("您現在正在進行")===0&&t.indexOf("宣傳")>0){ /* A8 六取消點;首行逗號照原版字串區(見登錄註記) */
      return showExpertSpeechV148("media",[lines[0],"要結束它嗎?","要結束的話本週的花費也不會還你。"],{mode:0,onOk:onOk,onCancel:onCancel});
    }
    if(t.indexOf("要進行")===0&&t.indexOf("宣傳?")>0){ /* A9 六雇用點;八折版在第二行(字串區核對) */
      var monthly=parseMoney(lines[1]||""),weekly=parseMoney(lines[2]||"");
      var disc=(lines[1]||"").indexOf("打八")>=0;
      return showExpertSpeechV148("media",[lines[0],
        "一個月要"+monthly+"元,"+(disc?"打八打給你":""),
        "先付本週的"+weekly+"元,嘿嘿~貪財啦"],{mode:0,onOk:onOk,onCancel:onCancel});
    }
    if(t.indexOf("想要我去偵查一下嗎?")===0){ /* A12 0x407828 ModalResult=1才扣10000 */
      return showExpertSpeechV148("detect",["想要我去偵查一下嗎?","只要10000元而已啦!","貪財貪財!"],{mode:0,
        onOk:function(){if(typeof onOk==="function")onOk();
          safe(function(){if(typeof openDfm89==="function")openDfm89("TShowStaticForm");});
          /*v165 D19 FormShow 0x502f19:總金額=對手連鎖現金0x502f72,本店日/月收入=被偵查店+0x14/+0x18,店面總數=該連鎖店數0x503088;改前dfm90填玩家自己*/
          safe(function(){
            var tg=window._v165DetectTarget;if(!tg)return;
            var root=document.querySelector('[data-dfm89-form="TShowStaticForm"]');if(!root)return;
            var money=function(v){return (Math.trunc(+v)||0)+"元";};
            var set=function(n,v){var el=root.querySelector('[data-dfm89="'+n+'"]');if(el)el.textContent=v;};
            set("TotalMoneyText",money(tg.cash));
            set("DayInComeText",money(tg.dayIncome));
            set("MonthInComeText",money(tg.monthIncome));
            var cnt=(typeof rivalOwnedStoreCount==="function")?rivalOwnedStoreCount(tg):(tg.stores||0);
            set("StoreCountText",cnt+"間");
          });},
        onCancel:onCancel});
    }
    return _origConfirm.apply(this,arguments);
  };
}

/*v165 D19 記錄偵查目標供TShowStaticForm填對手數據(Main+0x1755c店指標0x407b6c)*/
if(typeof showDetectPro==="function"){
  var _origDetect=showDetectPro;
  showDetectPro=function(target){window._v165DetectTarget=target||null;return _origDetect.apply(this,arguments);};
}
/* ---------- A5/A6/E1/E2/B3 人事窗接線(攔截既有按鈕) ---------- */
function missingStaff(s){
  if(!s||!s.staff)return true;
  return ["manager","late","early","mid"].some(function(r){return !s.staff[r];});
}
function inManControl(el){
  return !!(el&&el.closest&&el.closest('[data-dfm88="mancontrol"],.cs-win[data-win="TManControl"]'));
}
document.addEventListener("click",function(e){
  var b=e.target&&e.target.closest?e.target.closest("button"):null;
  if(!b)return;
  /* B3 開店流程中薪資UpDown無效(0x4c219c等開頭cmp Main+0x6a79) */
  if((b.hasAttribute("data-d88-wage")||b.hasAttribute("data-wage"))&&setupFlowActive()){
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();return;
  }
  /* A5 ManControl確定缺員攔截(0x4bedf8/0x4bef4d),人事窗不關 */
  if(b.getAttribute("data-d88")==="close"&&inManControl(b)){
    var s=safe(function(){return store();});
    if(s&&missingStaff(s)){
      e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
      showExpertSpeechV148("hr",["您還缺少一些店員!","這樣是不行的喔!","要乖喔!"],{mode:0,nested:true,force:true});
      return;
    }
    /* E3 人事窗關閉時若已選攻擊種類,進選目標(pending由AttackForm確認設定) */
    if(_pendingAttack&&!_attackTargetMode){
      setTimeout(function(){enterAttackTargetMode();},60);
    }
    return;
  }
  /* A6 誠徵無人可面試(0x4bf5b8/0x4bf754);後兩行字串區無台詞=空行 */
  if(b.id==="btnRecruit"||b.getAttribute("data-d88")==="recruit"){
    var n=safe(function(){return Array.isArray(candidates)?candidates.length:0;})||0;
    if(!n){
      e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
      showExpertSpeechV148("hr",["已經沒有人可以面試了!","",""],{mode:0,nested:inManControl(b),force:true});
      return;
    }
  }
  /* E1 三名店員攻擊鈕接AttackForm(0x4c133c/0x4c1694/0x4c19ec),Hint想捶人嗎? */
  if(b.hasAttribute("data-d88-attr")&&inManControl(b)){
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    var role=b.getAttribute("data-d88-attr");
    safe(function(){G._atkRole=role;});
    if(typeof openAttack88==="function")openAttack88();
    return;
  }
  /* E2 換人鈕直接開TTranMan非模態並存(0x4c1d44) */
  if(b.getAttribute("data-d88")==="swap"&&inManControl(b)){
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    safe(function(){playSound("Sure");});
    if(typeof openDfm89==="function")openDfm89("TTranMan",{mode:"window"});
    return;
  }
  /* A10 只剩最後一間店(0x4598c2/0x459975);第三行字串區空 */
  if(b.id==="btnSellStore"){
    var cnt=safe(function(){return typeof _ownedStoreCount==="function"?_ownedStoreCount():G.stores.length;});
    if(cnt!=null&&cnt<=1){
      e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
      showExpertSpeechV148("account",["您只剩這最後一間店了!","好好的撐下去吧!",""],{mode:0,force:true});
      return;
    }
  }
},true);
document.addEventListener("keydown",function(e){
  /* B3 薪資spin鍵盤調整同守衛 */
  if(setupFlowActive()&&e.target&&e.target.closest&&e.target.closest("[data-d88-wage-spin]")
     &&["ArrowUp","ArrowDown","PageUp","PageDown"].includes(e.key)){
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  }
  if(e.key==="Escape"&&_attackTargetMode&&!document.querySelector('[data-v148-expert]')){
    _attackTargetMode=false;_pendingAttack=null;
    safe(function(){msg("已取消攻擊選目標");draw();});
  }
},true);
/* A6/A10:無應徵者時誠徵鈕啟用以便彈專家窗;單店時賣店鈕恆顯示 */
var _v148Obs=new MutationObserver(function(){
  var rb=$v("#btnRecruit");
  if(rb&&rb.disabled){
    var n=safe(function(){return Array.isArray(candidates)?candidates.length:0;})||0;
    if(!n){rb.disabled=false;rb.title="誠徵工作伙伴!";}
  }
  var bb=$v("#btnBranch");
  if(bb&&!document.querySelector("#btnSellStore")){
    var cnt=safe(function(){return typeof _ownedStoreCount==="function"?_ownedStoreCount():G.stores.length;});
    if(cnt!=null&&cnt<=1){
      var btn=document.createElement("button");
      btn.id="btnSellStore";btn.type="button";btn.title="店面出售!";
      btn.setAttribute("aria-label","店面出售");
      btn.textContent="店面出售（目前這家）";
      bb.parentElement.insertBefore(btn,bb.nextSibling);
    }
  }
});
safe(function(){_v148Obs.observe(document.body,{childList:true,subtree:true});});

/* ---------- B2/E3 攻擊選目標狀態機 ---------- */
function enterAttackTargetMode(){
  if(!_pendingAttack)return false;
  showExpertSpeechV148("hr",["選擇一個倒楣鬼吧!","綠色的框就是可以攻擊啦!","粉刺激喲,嘿嘿~"],{mode:0,force:true,
    onOk:function(){
      _attackTargetMode=true; /* Main+0xd1241=1,城市重繪0x40a424 */
      safe(function(){viewMode="city";});
      safe(function(){if(typeof hideWindow==="function"){hideWindow("TManControl",{silent:true});hideWindow("TAttackForm",{silent:true});}});
      safe(function(){renderAll();draw();msg("選擇一個倒楣鬼吧!綠色的框就是可以攻擊啦!");});
    },
    onCancel:function(){_pendingAttack=null;_attackTargetMode=false;}});
  return true;
}
window.enterAttackTargetMode=enterAttackTargetMode;
/* AttackForm「動手!」確認後不直接結算:關人事窗進選目標(E1返回AttackActive!=0則Close ManControl) */
document.addEventListener("click",function(e){
  var b=e.target&&e.target.closest?e.target.closest('[data-d88="go"]'):null;
  if(!b||b.disabled)return;
  var inAttack=!!b.closest('[data-dfm88="attack"],.cs-win[data-win="TAttackForm"]');
  if(!inAttack)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  var idx=safe(function(){return Number.isInteger(_atkSelIdx)?_atkSelIdx:0;});
  _pendingAttack={atkIdx:idx==null?0:idx,role:safe(function(){return G._atkRole;})};
  safe(function(){hideOverlay();});
  safe(function(){if(typeof hideWindow==="function"){hideWindow("TAttackForm",{silent:true});hideWindow("TManControl",{silent:true});}});
  enterAttackTargetMode();
},true);
function executePendingAttack(rival){
  var p=_pendingAttack;_pendingAttack=null;_attackTargetMode=false;
  if(!p||!rival)return false;
  /* 沿用既有攻擊結算(btnAttackGo閉包,公式v146已計):同步選目標後確認,不經塗裝重寫公式 */
  safe(function(){tab="branch";G._atkRole=p.role||G._atkRole;renderTab();});
  var sel=$v("#atkTarget"),radio=document.querySelector('input[name="atkSel"][value="'+p.atkIdx+'"]');
  var _rIdx=safe(function(){return G.competitors.indexOf(rival);});
  if(_rIdx==null||_rIdx<0||!sel){safe(function(){msg("攻擊目標已變更，請重新選擇。");renderAll();});return false;}/*v170 D目標不在名單不得以-1誤打預設*/
  sel.value=String(_rIdx);
  if(radio)radio.checked=true;
  safe(function(){_atkSelIdx=p.atkIdx;});
  var go=$v("#btnAttackGo");
  if(!go||go.disabled){safe(function(){msg("攻擊目標已變更，請重新選擇。");renderAll();});return false;}
  go.click();
  var ok=$v("#atkActiveOk");
  if(ok)ok.click(); /* 同tick確認,結算畫面取代確認窗 */
  return true;
}
/* 城市單擊分流最優先:B2選目標 / 一般交回原handler(main.js偵查包裝在內層) */
if(typeof city49StageClick==="function"){
  var _origCityClick=city49StageClick;
  city49StageClick=function(e){
    if(_attackTargetMode){
      var p=safe(function(){return city49StagePos(e);});
      if(!p)return;
      var sc=safe(function(){return city49ClampScroll(VW,VH-93-22,false);});
      if(p.my<93||p.my>=VH-22)return;
      var lh=safe(function(){return typeof city49OwnerLabelHit==="function"?city49OwnerLabelHit(p.mx,p.my,sc.x,sc.y):null;});
      var hit=lh?{anchor:lh}:safe(function(){return city49WorldToCell(p.mx+sc.x,p.my-93+sc.y);});
      var anchor=hit&&(hit.anchor||hit.cell);
      if(anchor)safe(function(){city49View.sel=anchor;});
      var tid=anchor?safe(function(){return city49StrictInt(anchor.typeId);}):null;
      if(anchor&&tid!=null&&tid>=0&&tid<=4&&anchor.owner&&anchor.owner!=="player"){
        var rival=safe(function(){
          return (typeof _uniqRivals==="function"?_uniqRivals(G.competitors):G.competitors)
            .find(function(c){return c&&c.name===anchor.owner&&c.alive!==false&&!c.bankrupt;});
        });
        if(rival){executePendingAttack(rival);return;}
      }
      /* 單擊空地/自店/紅框格:取消並清旗標(B2/C2) */
      _attackTargetMode=false;_pendingAttack=null;
      safe(function(){msg("已取消攻擊選目標");draw();});
      return;
    }
    return _origCityClick.apply(this,arguments);
  };
}

/* ---------- B1 旗標設/清與關閉守衛 ---------- */
["setupStep1","setupStep2"].forEach(function(name){
  if(typeof window[name]==="function"||typeof eval(name)==="function"){
    var orig=eval(name);
    var wrapped=function(){_setupFlow=true;return orig.apply(this,arguments);};
    eval(name+"=wrapped");
  }
});
if(typeof hideWindow==="function"){
  var _origHideWindow=hideWindow;
  hideWindow=function(cls,opts){
    opts=opts||{};
    /* TMDIChild FormClose0x40261c / TStretchForm0x4bbca8:+0x6a79或+0xd1241非0 -> caNone */
    if(!opts.silent&&!opts.force&&(cls==="TMDIChild"||cls==="TStretchForm")
       &&(setupFlowActive()||_attackTargetMode))return false;
    var r=_origHideWindow.apply(this,arguments);
    if(r&&cls==="TStretchForm")restoreStretchIcon();
    return r;
  };
}
/* F3/A4 順序:BuyStoreReport確定 -> 清+0x6a79(0x43cad9) -> SellProTalk開新店(0x43cc33,既有handler) */
document.addEventListener("click",function(e){
  if(e.target&&e.target.closest&&e.target.closest("#buyReportOk")){
    _setupFlow=false;
    safe(function(){if(G)G._openFlow=0;});
  }
},true);

/* ---------- C1 縮小圖拖曳捲動不關窗(0x4bb8ec/0x4bba30/0x4bbb6c) ---------- */
function stretchIconEl(){
  return $$v("#menubar button,#toolbar button,button").find(function(b){
    var t=(b.title||"")+" "+(b.getAttribute("aria-label")||"");
    return t.indexOf("縮小圖")>=0&&!b.closest(".cs-win,#overlayBox");
  })||null;
}
function restoreStretchIcon(){var b=stretchIconEl();if(b)b.style.visibility="";}
if(typeof showStretchForm==="function"){
  var _origStretch=showStretchForm;
  showStretchForm=function(){
    var r=_origStretch.apply(this,arguments);
    var el=$v("#stretchImg");
    var icon=stretchIconEl();if(icon)icon.style.visibility="hidden"; /* FormShow0x4bbb9c隱藏Main+0x364 */
    if(el){
      var dragging=false;
      var jump=function(e){
        var rect=el.getBoundingClientRect();
        if(!(rect.width>0)||!(rect.height>0))return;
        var X=(e.clientX-rect.left)*200/rect.width, Y=(e.clientY-rect.top)*100/rect.height;
        var halfX=100*800/6400, halfY=50*485/3200; /* 視框半寬/半高夾限 */
        X=Math.max(halfX,Math.min(200-halfX,X));Y=Math.max(halfY,Math.min(100-halfY,Y));
        safe(function(){
          city49View.scrollX=(X-100)*6400/200;   /* (X-視框半寬)*6400/200 */
          city49View.scrollY=(Y-50)*3200/100;    /* (Y-視框半高)*3200/100 */
          city49ClampScroll(800,485,false);
          el.innerHTML=city49MinimapSVG(200,100,800,485,city49View.scrollX,city49View.scrollY);
          if(typeof viewMode!=="undefined"&&viewMode==="city")draw();
        });
      };
      el.onpointerdown=function(e){
        if(e.button!==0)return;dragging=true;
        safe(function(){el.setPointerCapture(e.pointerId);});
        jump(e); /* 跳轉並開始拖曳,不關窗 */
      };
      el.onpointermove=function(e){if(dragging)jump(e);};
      var end=function(){dragging=false;};
      el.onpointerup=end;el.onpointercancel=end;
    }
    return r;
  };
}

/* ---------- C2 hover框三模式顏色(0x406954) ---------- */
if(typeof city49FrameSVG==="function"){
  var _origFrame=city49FrameSVG;
  city49FrameSVG=function(cell,scrollX,scrollY,scale,selected){
    var svg=_origFrame.apply(this,arguments);
    if(!svg||!cell)return svg;
    var anchor=safe(function(){return city49AnchorCell(cell)||cell;})||cell;
    var color,mode;
    if(_attackTargetMode||(typeof G!=="undefined"&&G&&G._specialSelect)){
      var tid=safe(function(){return city49StrictInt(anchor.typeId);});
      var own=typeof anchor.owner==="string"?anchor.owner.trim():"";
      var _atkOk=tid!=null&&tid>=0&&tid<=4&&own&&own!=="player"&&(typeof _uniqRivals==="function"?_uniqRivals(G.competitors):(Array.isArray(G.competitors)?G.competitors:[])).some(function(c){return c&&typeof c.name==="string"&&c.name.trim()===own&&c.alive!==false&&!c.bankrupt;});
      color=_atkOk?"#00ff00":"#f00f00";mode="attack";/*v170 D綠框僅存活對手店,同city49 _canAtk;改前無主/倒閉對手亦綠*/
    }else if(setupFlowActive()){
      color=safe(function(){return city49Rebuildable(anchor);})?"#00ff00":"#f00f00";mode="setup";
    }else{color="#00ff00";mode="general";}
    return svg.replace(/stroke="#[0-9a-fA-F]{6}"/,'stroke="'+color+'"')
              .replace(/data-frame="[^"]*"/,'data-frame="v148-'+mode+'"');
  };
}

/* ---------- C3/C4 城市雙擊分流(0x407828) ---------- */
function showConstructV148(anchor){
  safe(function(){city49View.sel=anchor;});
  var tid=safe(function(){return city49StrictInt(anchor.typeId);});
  var rec=(typeof CSCON106_V89!=="undefined"&&tid!=null)?CSCON106_V89[tid]:null;
  var name=rec?rec[1]:(safe(function(){return city49CellLabel(anchor);})||"建築");
  var npcSum=0;
  var npcW=(typeof BUILDING_NPC_W!=="undefined"&&tid!=null)?BUILDING_NPC_W[tid]:null;
  if(Array.isArray(npcW))npcW.forEach(function(x){if(Array.isArray(x)&&Number.isFinite(+x[1]))npcSum+=+x[1];});
  else if(rec&&Number.isFinite(+rec[8]))npcSum=+rec[8];
  var bw=rec&&Number.isFinite(+rec[5])?+rec[5]:1, bh=rec&&Number.isFinite(+rec[6])?+rec[6]:1;
  var consumer=npcSum*bw*bh; /* NPC子項總和*寬byte+0x20*高byte+0x21 (0x4b9b88) */
  var rebuild=safe(function(){return city49IsRebuildType(tid);});
  if(typeof openDfm89==="function")openDfm89("TShowConstruct");
  setTimeout(function(){
    var root=document.querySelector('[data-dfm89-form="TShowConstruct"],.cs-win[data-win="TShowConstruct"]')||document;
    var npc=root.querySelector('[data-dfm89="NPCTotal"]');
    if(npc)npc.textContent=consumer===0?"沒有人":consumer+"人";
    var st2=root.querySelector('[data-dfm89="StaticText2"]');
    if(st2)st2.textContent=rebuild?"可改建":"不可改建";
    var wrap=root.closest?root.closest(".dfm94-wrap,.cs-win"):null;
    var title=wrap?wrap.querySelector(".dfm94-title,.dfm88-title,[role='heading']"):null;
    if(title){title.textContent=name;title.title=name;}
    var img=root.querySelector('[data-dfm89="Image1"]');
    if(img&&rec&&Number.isInteger(rec[7])){
      img.innerHTML='<img alt="" draggable="false" src="image/cscon/0_'+rec[7]+'.webp" style="max-width:107px;max-height:107px;display:block" onerror="this.remove()">';
    }
    if(root.setAttribute)root.setAttribute("data-v148-construct",name+"|"+(consumer===0?"沒有人":consumer+"人")+"|"+(rebuild?"可改建":"不可改建"));
  },30);
}
window.showConstructV148=showConstructV148;
document.addEventListener("dblclick",function(e){
  var stage=$v("#stage");
  if(!stage||!stage.contains(e.target))return;
  if(typeof viewMode==="undefined"||viewMode!=="city")return;
  if(setupFlowActive()||_attackTargetMode||(typeof G!=="undefined"&&G&&G._specialSelect))return; /* 三旗標任一啟動雙擊無效 */
  var p=safe(function(){return city49StagePos(e);});
  if(!p||p.my<93||p.my>=VH-22)return;
  var sc=safe(function(){return city49ClampScroll(VW,VH-93-22,false);});
  var lh=safe(function(){return typeof city49OwnerLabelHit==="function"?city49OwnerLabelHit(p.mx,p.my,sc.x,sc.y):null;});
  var hit=lh?{anchor:lh}:safe(function(){return city49WorldToCell(p.mx+sc.x,p.my-93+sc.y);});
  var anchor=hit&&(hit.anchor||hit.cell);
  if(!anchor)return;
  var tid=safe(function(){return city49StrictInt(anchor.typeId);});
  if(anchor.owner==="player"){
    /* 自店進店:交回單擊handler切換 */
    safe(function(){city49StageClick(e);});
  }else if(tid!=null&&tid>=0&&tid<=4&&anchor.owner){
    var rival=safe(function(){
      return (typeof _uniqRivals==="function"?_uniqRivals(G.competitors):G.competitors)
        .find(function(c){return c&&c.name===anchor.owner&&c.alive!==false&&!c.bankrupt;});
    });
    if(rival&&typeof showDetectPro==="function"){safe(function(){city49View.sel=anchor;});showDetectPro(rival);}
  }else{
    showConstructV148(anchor);
  }
},true);

/* ---------- D1/D2/D3/P1 會計長條圖(0x4f0674) ---------- */
function moneyChartSVG(vals,labels){
  var n=vals.length;
  var mx=n?Math.max.apply(null,vals):0, mn=n?Math.min.apply(null,vals):0;
  var hi,lo,baseY;
  if(mx<=0&&mn<0){hi=0;lo=Math.floor(mn/1000)*1000;baseY=30;}                 /* 全非正 */
  else if(mn<0&&mx>0){hi=Math.ceil(mx/1000)*1000;lo=Math.floor(mn/1000)*1000;
    baseY=30+Math.trunc(hi*250/(hi-lo));}                                     /* 跨正負 */
  else{lo=0;hi=Math.max(1000,Math.ceil(mx/1000)*1000);baseY=280;}            /* 全非負 */
  var range=Math.max(1,hi-lo);
  var out="";
  [79,80,81].forEach(function(x){out+='<line x1="'+x+'" y1="10" x2="'+x+'" y2="300" stroke="#000" stroke-width="1"/>';});
  /* 刻度:1000起階梯,刻度數上限10(文字高約13,250/13夾限10) */
  var steps=[1000,2000,5000,10000,20000,50000,100000,200000,500000,1000000];
  var step=steps[steps.length-1];
  for(var i=0;i<steps.length;i++){if(range/steps[i]<=10){step=steps[i];break;}}
  for(var v=Math.ceil(lo/step)*step;v<=hi;v+=step){
    var y=baseY-Math.trunc(v*250/range);
    if(y<0||y>313)continue;
    out+='<line x1="80" y1="'+y+'" x2="590" y2="'+y+'" stroke="#000" stroke-width="0.5"/>';
    if(v!==0)out+='<text x="75" y="'+(y+4)+'" font-size="12" text-anchor="end">'+v+"</text>";
  }
  [-1,0,1].forEach(function(d){
    out+='<line x1="80" y1="'+(baseY+d)+'" x2="590" y2="'+(baseY+d)+'" stroke="#000" stroke-width="1"/>';
  });
  out+='<text x="75" y="'+(baseY+4)+'" font-size="12" text-anchor="end">0</text>';
  vals.forEach(function(val,i){
    var h=Math.trunc(val*250/range), x=100+i*40;
    var y=h>=0?baseY-h:baseY, hh=Math.abs(h);
    out+='<rect x="'+x+'" y="'+y+'" width="30" height="'+hh+'" fill="#008000" data-v148-bar="'+val+'"/>';
    if(labels&&labels[i]!=null){
      var ly=h>=0?y-4:y+hh+14;
      out+='<text x="'+(x+15)+'" y="'+ly+'" font-size="12" text-anchor="middle">'+labels[i]+"月</text>";
    }
  });
  return {svg:out,baseY:baseY,hi:hi,lo:lo};
}
window._v148MoneyChart=moneyChartSVG;
if(typeof openMoneyControl88==="function"){
  openMoneyControl88=function(){
    var entries=(typeof _uniqStoreEntries==="function")?_uniqStoreEntries(G.stores):G.stores.map(function(st,i){return{st:st,i:i};});
    if(!entries.length)return;
    var sel=(typeof window!=="undefined"&&Number.isInteger(window._v147MoneySel))?window._v147MoneySel:G.active;
    if(!entries.some(function(e){return e.i===sel;}))sel=G.active;
    var ent=entries.find(function(e){return e.i===sel;})||entries[0];sel=ent.i;
    var s=ent.st;
    var fin=function(v){return typeof v==="boolean"?0:(Number.isFinite(+v)?Math.trunc(+v):0);};
    /* P1 partial:n=income12筆數(上限12),月標籤以最後一筆=上月往回推;原版cx/start公式陣列對齊未證實 */
    var hist=Array.isArray(s.income12)?s.income12.slice(-12):[];
    var vals=hist.map(fin);
    var curMonth=safe(function(){return v83Int(G.month,1,1,12);})||1;
    var labels=vals.map(function(_,i){
      var back=vals.length-i; /* 最後一筆為上月 */
      return ((curMonth-1-back)%12+12)%12+1;
    });
    var chart=moneyChartSVG(vals,labels);
    var wallIdx=64+(typeof csRand==="function"?csRand():Math.floor(Math.random()*32768))%5/*v154 B21 壁紙64+rand()%5殘留入口*/;
    var wall=(typeof origSrc==="function")?origSrc("btn",wallIdx):null;
    var h="";
    h+=d88bevel(9,10,102,122)+d88expert(10,11,100,120,"exp-account");
    h+=d88bevel(121,8,257,129);
    h+=d88lab(131,21,74,17,"分      店");
    h+='<select id="d88FinStoreBox" style="'+d88pos(207,19,162,21)+';font-size:13px;line-height:13px" aria-label="分店">'+
      entries.map(function(e){return '<option value="'+e.i+'"'+(e.i===sel?" selected":"")+">"+escV(e.st.name)+"</option>";}).join("")+"</select>";
    /* D3 欄位格式:值+元 / 金額: %d元;切店統一refresh重繪欄位與圖表 */
    h+=d88lab(131,60,88,17,"當月累積收入")+d88fld(222,60,145,17,fin(s.monthIncome)+"元");
    h+=d88lab(131,80,88,17,"當 日  收 入")+d88fld(222,80,145,17,fin(s.dayIncome)+"元");
    h+=d88lab(392,20,74,17,"總  收  入")+d88fld(469,20,145,17,"金額: "+fin(G.cash)+"元");
    h+='<div class="dfm88-chart" data-v148-money-chart="1" style="'+d88pos(16,160,593,313)+
      (wall?";background-image:url("+escV(wall)+");background-repeat:repeat;background-size:80px 80px":"")+
      '" role="img" aria-label="'+escV(s.name)+'近'+vals.length+'個月收入長條圖：'+vals.map(function(v){return v+"元";}).join("、")+'">'+
      '<svg viewBox="0 0 593 313" style="width:100%;height:100%;display:block" aria-hidden="true">'+chart.svg+"</svg></div>";
    h+=d88imgBtn(576,464,40,40,"確定",'data-d88="close"',"確定");
    d88show("moneycontrol",h);
    var box=$v("#d88FinStoreBox");
    if(box)box.onchange=function(e){
      var i=safe(function(){return v84StoreIdx(e.target.value);});
      if(i==null||i<0){e.target.value=String(sel);return;}
      window._v147MoneySel=i;openMoneyControl88();
    };
    $$v("[data-d88]").forEach(function(b){b.onclick=function(){hideOverlay();};});
  };
}

/* ---------- H1 MediaPro確定後逐種套用(0x4c6910) ---------- */
if(typeof openMediaPro88==="function"){
  var _origMedia=openMediaPro88;
  openMediaPro88=function(){
    var r=_origMedia.apply(this,arguments);
    var pp=safe(function(){return ensurePromo(G,(CHAINS[G.chain]||{}).orig);});
    if(!pp)return r;
    var pending=pp.adsOn.slice();
    var hireBtns=$$v("[data-d88-adhire]");
    hireBtns.forEach(function(b,i){
      b.setAttribute("aria-pressed",pending[i]?"true":"false");
      b.onclick=function(){
        if(b.disabled)return;
        pending[i]=pending[i]?0:1; /* 暫存選擇,不即時生效 */
        b.setAttribute("aria-pressed",pending[i]?"true":"false");
        b.style.outline=pending[i]!==pp.adsOn[i]?"3px solid #c0392b":"";
        safe(function(){msg(ADS[i].name+(pending[i]?"已暫存雇用":"已暫存結束")+"，按確定後逐種確認套用。");});
      };
    });
    var closeBtn=$$v('[data-d88="close"]').find(function(b){
      return b.closest('[data-dfm88="mediapro"],.cs-win[data-win="TMediaPro"]')||hireBtns.length;
    });
    if(closeBtn)closeBtn.onclick=function(){
      var months=safe(function(){return clamp(Math.trunc(+($v("#d88EmployMonth")||{}).value)||1,1,12);})||1;
      var queue=[];
      for(var i=0;i<6;i++)if(pending[i]!==pp.adsOn[i])queue.push(i);
      var next=function(){
        if(!queue.length){
          safe(function(){hideOverlay();renderAll();});
          return;
        }
        var idx=queue.shift(),a=ADS[idx];
        if(pending[idx]){ /* A9 雇用確認 */
          var disc=[3,4].includes(safe(function(){return (CHAINS[G.chain]||{}).orig;}));
          showExpertSpeechV148("media",["要進行"+a.name+"?",
            "一個月要"+adMonthly(a)+"元,"+(disc?"打八打給你":""),
            "先付本週的"+adWeekly(a)+"元,嘿嘿~貪財啦"],{mode:0,nested:true,force:true,
            onOk:function(){
              safe(function(){promoHire(pp,idx,months,{storeCount:typeof _ownedStoreCount==="function"?_ownedStoreCount():G.stores.length});});
              safe(function(){logMsg("開始"+a.name+"。");});
              next();
            },onCancel:next});
        }else{ /* A8 取消確認,本週費用不退 */
          showExpertSpeechV148("media",["您現在正在進行"+a.name+",","要結束它嗎?","要結束的話本週的花費也不會還你。"],
            {mode:0,nested:true,force:true,
             onOk:function(){safe(function(){promoCancel(pp,idx);logMsg("結束"+a.name+"。");});next();},
             onCancel:next});
        }
      };
      next();
    };
    return r;
  };
}

/* ---------- H2 SellCheck建議鈕 TYF group7 ---------- */
document.addEventListener("click",function(e){
  var b=e.target&&e.target.closest?e.target.closest("#sellSuggest"):null;
  if(!b)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  /*v165 D10 Image2Click 0x4bc578:所選店本月第一名,有則rand%3+676三段,無則678;鍵盤啟動同路徑,不經observer二次rand*/
  var lines=safe(function(){
    var sel=document.querySelector("#sellStoreBox");
    var idx=sel?Math.trunc(+sel.value)||0:0;
    var st=(typeof G!=="undefined"&&G&&Array.isArray(G.stores))?G.stores[Math.max(0,Math.min(idx,G.stores.length-1))]:null;
    var top=null;
    if(st&&window._v153City&&typeof window._v153City.rankOrig==="function")
      top=window._v153City.rankOrig(st._v153SellThis||{})[0];
    var SEG=[["以我專業的素養來說，多進點兒%s","吧！",""],
             ["好消息！%s榮登銷售排行榜第一名","！",""],
             ["什麼東西賣得好，就多擺一點貨架","，多進一點貨呀！這種道理也不懂","啊！"]];
    if(!top)return SEG[2].slice();
    var nm=String((typeof P!=="undefined"&&P[top[0]])?P[top[0]].name:top[0]);
    return SEG[(typeof csRand==="function"?csRand():Math.floor(Math.random()*32768))%3]
      .map(function(x){return x.split("%s").join(nm);});
  })||["什麼東西賣得好，就多擺一點貨架","，多進一點貨呀！這種道理也不懂","啊！"];
  showExpertSpeechV148("market",lines,{mode:0,nested:true,force:true});
  safe(function(){var bx=document.querySelector('[data-v148-expert="market"]');
    if(bx)bx.setAttribute("data-v153-suggest","1");});
},true);

/* ---------- H3 事件專家窗本體:各表單幾何/肖像/泡泡+mode1倒數 ---------- */
if(typeof expertTrigger==="function"){
  var _origExpertTrigger=expertTrigger;
  expertTrigger=function(kind){
    var map={market:"market",hr:"hr",account:"account",media:"media",training:"training"};
    if(!map[kind])return _origExpertTrigger.apply(this,arguments); /* city走CityGuide原路徑 */
    if(!G||G.phase!=="play"||G.gameOver)return;
    var lines={market:["已經過了一週了喲!","您新開的店還沒有營業喔!",""],
      hr:["有人來應徵了喔,","可以去面試了,","要在一週內決定喔!"],
      account:["起碼要要有70萬的資金喔!","",""],
      media:(()=>{var _o=(CHAINS[Math.max(0,Math.min(G.chain||0,CHAINS.length-1))]||{}).orig,_d=_o===3||_o===4,_m=Math.trunc((ADS[0]?ADS[0].cost:6000)*(_d?0.8:1));return ["要進行特價宣傳?","一個月要"+_m+"元,"+(_d?"打八打給你":""),"先付本週的"+Math.trunc(_m/4)+"元,嘿嘿~貪財啦"];})(),/*v166 E11 wrapper同步sim:實際成本+八折(file off0x24ee2e),舊寫死6000/1500*/
      training:["人員訓練專家說...","",""]}[kind];
    safe(function(){
      delete G.expertSeen;/*v166 E10 wrapper同步:expertSeen欄位移除(讀檔本即刪除),不再寫入*/
      logMsg("💡 "+expertTip(kind)+"："+lines.filter(Boolean).join("\n"));
    });
    showExpertSpeechV148(map[kind],lines,{mode:1,nonModal:true,force:true});
  };
}

/* ---------- F1 ChoiceStoreType hover/down狀態 ---------- */
if(typeof setupStep2==="function"){
  var _origStep2=setupStep2;
  setupStep2=function(){
    _setupFlow=true;
    var r=_origStep2.apply(this,arguments);
    $$v('#winLayer [data-win="TChoiceStoreType"] [data-size]').forEach(function(el){
      var sz=safe(function(){return SIZES[el.dataset.size];});
      var img=el.querySelector("img");
      if(!sz||!img)return;
      el.setAttribute("data-v148-store-state","normal");
      el.addEventListener("pointerenter",function(){
        el.setAttribute("data-v148-store-state","hover");
        safe(function(){var p=ORIG.btn&&ORIG.btn[sz.pressedImg];if(p)img.src=p;});
      });
      el.addEventListener("pointerleave",function(){
        el.setAttribute("data-v148-store-state","normal");
        safe(function(){var n=ORIG.btn&&ORIG.btn[sz.img];if(n)img.src=n;});
      });
      el.addEventListener("pointerdown",function(){el.setAttribute("data-v148-store-state","down");});
      el.addEventListener("pointerup",function(){el.setAttribute("data-v148-store-state","hover");});
    });
    return r;
  };
}
/* ---------- F2 Step步驟雙擊跳轉,旗標全程維持 ---------- */
document.addEventListener("dblclick",function(e){
  var span=e.target&&e.target.closest?e.target.closest(".setup-steps > span.done"):null;
  if(!span)return;
  var label=(span.textContent||"").trim();
  var branch=!!(span.closest(".setup-steps")&&/分店/.test(span.closest(".setup-steps").getAttribute("aria-label")||""));
  _setupFlow=true; /* 跳轉暫清/重設淨效果:流程旗標維持1 */
  if(label==="選地點"&&typeof setupStep1==="function")setupStep1(branch);
  else if(label==="選大小"&&typeof setupStep2==="function"&&Number.isInteger(safe(function(){return G._setupTile;})))
    setupStep2(G._setupTile,branch);
  else if(label==="配置商店"&&typeof enterLayoutMode==="function")enterLayoutMode();
  else if(label==="進貨"&&typeof openWarehouse88==="function")openWarehouse88(false,false,{mode:"window"});
  else if(label==="設定價格"&&typeof openSetCargo88==="function")openSetCargo88();
  else if(label==="人事"&&typeof openManControl88==="function")openManControl88();
  else return;
  _setupFlow=true;
},true);

/* ---------- G1 家具大小鈕依型別byte顯示3/2/0 ---------- */
function syncSizeButtons(){
  var b=safe(function(){
    return (typeof CSCS_KIND_F!=="undefined"&&CSCS_KIND_F[layoutFurnIdx])?CSCS_KIND_F[layoutFurnIdx][0]:0;
  });
  if(b==null)b=0;
  $$v("#layoutBar [data-size-idx]").forEach(function(btn){
    var si=+btn.getAttribute("data-size-idx");
    var show=b===2||(b===1&&si!==1); /* v174B:DFM Big/Middle/Small Visible=True Enabled=False,原版截圖影印機(type0)大中小灰字可見;type byte只控Enabled(0x46cb28),舊版誤藏 */
    btn.style.display="";btn.disabled=!show;
    btn.setAttribute("data-v148-size-visible",show?"1":"0");
  });
  /* TSEdit dfm窗 Big/Middle/Small 同規則 */
  var b2=safe(function(){
    return (typeof CSCS_KIND_F!=="undefined"&&typeof D90!=="undefined"&&CSCS_KIND_F[D90.seditIdx])?CSCS_KIND_F[D90.seditIdx][0]:null;
  });
  if(b2!=null){
    [["Big",2],["Middle",1],["Small",0]].forEach(function(pair){
      var el=document.querySelector('[data-dfm89="'+pair[0]+'"]');
      if(el){el.style.display="";el.disabled=!(b2===2||(b2===1&&pair[1]!==1));}/*v174B同上:Visible恆真,Enabled依type*/
    });
  }
}
setInterval(function(){
  if(typeof layoutMode!=="undefined"&&layoutMode)syncSizeButtons();
},400);
if(typeof renderLayoutBar==="function"){
  var _origRenderLayoutBar=renderLayoutBar;
  renderLayoutBar=function(){var r=_origRenderLayoutBar.apply(this,arguments);syncSizeButtons();return r;};
}

/* ---------- G2 編輯器Timer200ms閃爍(0x46cd64:0/27交替) ---------- */
var _blinkOn=false;
setInterval(function(){
  if(!(typeof layoutMode!=="undefined"&&layoutMode))return;
  _blinkOn=!_blinkOn;
  var pv=$v("#lbPreview");
  if(pv){
    pv.setAttribute("data-v148-blink",_blinkOn?"27":"0");
    pv.style.outline=_blinkOn?"3px solid #f00":"3px solid transparent";
  }
},200);

/* ---------- G3 填滿等級狀態(預設滿2;三鈕顯示條件未解維持隱藏=P5) ---------- */
safe(function(){window._v148FillLevel=function(){return _fillLevel;};});

/* ---------- G4 編輯器工具鈕按下圖切換 ---------- */
document.addEventListener("pointerdown",function(e){
  var b=e.target&&e.target.closest?e.target.closest("#lbDone,#lbCancel,#lbClear,#lbLoad,#lbSave,#lbImport,#lbExport"):null;
  if(!b||e.button!==0)return;
  var img=b.querySelector("img[data-csbtn]");
  if(!img)return;
  var idx=+img.getAttribute("data-csbtn");
  if(!Number.isInteger(idx))return;
  b.setAttribute("data-v148-pressed","1");
  safe(function(){var p=ORIG.btn&&ORIG.btn[idx+1];if(p)img.src=p;});
  var restore=function(){
    b.removeAttribute("data-v148-pressed");
    safe(function(){var n=ORIG.btn&&ORIG.btn[idx];if(n)img.src=n;});
    document.removeEventListener("pointerup",restore);
    document.removeEventListener("pointercancel",restore);
  };
  document.addEventListener("pointerup",restore);
  document.addEventListener("pointercancel",restore);
},true);

/* ---------- G5 TSAccess:清單選取預覽/名稱同步,刪除需選取 ---------- */
if(typeof showLayoutAccess==="function"){
  var _origLayoutAccess=showLayoutAccess;
  showLayoutAccess=function(){
    var r=_origLayoutAccess.apply(this,arguments);
    var list=$v("#laList"),name=$v("#laName"),del=$v("#laDel");
    /*v152 B-06 laList改div清單:選取列以aria-selected標記*/
    var selRow=function(){return list?list.querySelector('[data-la-idx][aria-selected="true"]'):null;};
    var sync=function(){
      var row=selRow(),has=!!row;
      if(del)del.disabled=!has;
      if(row&&name&&document.activeElement!==name)
        name.value=row.textContent;
    };
    if(list)list.addEventListener("click",function(){setTimeout(sync,0);});
    sync();
    return r;
  };
}

/* ---------- A11 營運中配置更動今日營業結束後生效(0x50a424) ---------- */
document.addEventListener("click",function(e){
  var b=e.target&&e.target.closest?e.target.closest("#lbDone"):null;
  if(!b)return;
  if(setupFlowActive())return; /* 開店流程不彈,走原確定路徑 */
  var s=safe(function(){return store();});
  if(!s||s.notOpen===true)return;
  if(!(typeof layoutSnap!=="undefined"&&layoutSnap&&layoutSnap.store===s))return;
  var changed=JSON.stringify(s.grid)!==JSON.stringify(layoutSnap.grid)
    ||JSON.stringify(s.gridKind||[])!==JSON.stringify(layoutSnap.gridKind||[])
    ||JSON.stringify(s.gridDir||[])!==JSON.stringify(layoutSnap.gridDir||[])
    ||JSON.stringify(s.gridVariant||[])!==JSON.stringify(layoutSnap.gridVariant||[])
    ||JSON.stringify(s.gridAnchor||[])!==JSON.stringify(layoutSnap.gridAnchor||[])/*v170 D變體/錨點變更亦屬配置更動*/
    ||(s.floorStyle||0)!==(layoutSnap.floorStyle||0)
    ||!!(layoutSnap.cashDelta);
  if(!changed)return; /* 無更動走原路徑 */
  var reach=safe(function(){return layoutReachable(s);});
  if(reach&&!reach.checkoutOk)return; /* 路徑驗證失敗交原handler報錯留編輯器 */
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  _pendingLayout={store:s,grid:s.grid.slice(),gridDir:(s.gridDir||[]).slice(),
    gridKind:(s.gridKind||[]).slice(),gridSprite:(s.gridSprite||[]).slice(),
    gridVariant:(s.gridVariant||[]).slice(),gridAnchor:(s.gridAnchor||[]).map(function(a){return Array.isArray(a)?a.slice():a;}),
    layoutCost:layoutCostOf(s),floorStyle:s.floorStyle||0,name:s.name,
    cashDelta:layoutSnap.cashDelta||0,fillLevel:_fillLevel};
  /* 當日不立即套用:還原快照 */
  s.grid=layoutSnap.grid.slice();s.gridDir=(layoutSnap.gridDir||[]).slice();
  s.gridKind=(layoutSnap.gridKind||[]).slice();s.gridSprite=(layoutSnap.gridSprite||[]).slice();
  s.gridVariant=(layoutSnap.gridVariant||[]).slice();s.gridAnchor=(layoutSnap.gridAnchor||[]).map(function(a){return Array.isArray(a)?a.slice():a;});
  s.layoutCost=layoutSnap.layoutCost;s.floorStyle=layoutSnap.floorStyle;
  if(typeof layoutSnap.name==="string"&&layoutSnap.name)s.name=layoutSnap.name;
  safe(function(){layoutUndo=[];layoutSnap=null;layoutMode=false;layoutDeleteMode=false;hoverCell=null;});
  safe(function(){G.speed=finishLayoutSpeed();_layoutPrevSpeed=null;});
  safe(function(){restockAll(s);renderAll();});
  showExpertSpeechV148("design",["您做的配置將在今天營","業結束後執行更動!",""],
    {mode:0,force:true,rawLines:true});
},true);
if(typeof endDay==="function"){
  var _origEndDay=endDay;
  endDay=function(){
    var r=_origEndDay.apply(this,arguments);
    if(_pendingLayout){
      var p=_pendingLayout;_pendingLayout=null;
      var s=p.store;
      if(s&&safe(function(){return G.stores.includes(s);})){
        s.grid=p.grid;s.gridDir=p.gridDir;s.gridKind=p.gridKind;s.gridSprite=p.gridSprite;
        if(p.gridVariant)s.gridVariant=p.gridVariant;if(p.gridAnchor)s.gridAnchor=p.gridAnchor;
        s.layoutCost=p.layoutCost;s.floorStyle=p.floorStyle;s.name=p.name;
        if(p.cashDelta)safe(function(){layoutCashApply(s,p.cashDelta);});
        safe(function(){restockAll(s);logMsg("配置更動已於今日營業結束後執行。");renderAll();});
      }
    }
    return r;
  };
}
})();

/*v153 D MoneyControl Image1旗標綁定(v148版openMoneyControl88取代dfm-forms版,故在此包裝):
  Image1Click 0x4f14a0 Main+0x6a8c(IHaveNoMoney)計數form+0x30d,第6下開TTestForm1,見dfm-forms.js _d153OpenTestForm1*/
if(typeof openMoneyControl88==="function"&&typeof _d153OpenTestForm1==="function"){
  var _d153Money148=openMoneyControl88;
  openMoneyControl88=function(){
    var r=_d153Money148.apply(this,arguments);
    try{
      var can=document.querySelector('[data-dfm88="moneycontrol"]');
      var el=can?can.querySelector(".dfm88-portrait"):null;
      if(el){
        el.setAttribute("data-d153-money-img","Image1");
        el.onclick=function(){
          if(!(typeof G!=="undefined"&&G&&G.cheatFlags&&G.cheatFlags.noMoney))return;
          _d153MoneyCnt++;
          if(_d153MoneyCnt>=6){_d153MoneyCnt=0;_d153OpenTestForm1();}
        };
      }
      var cashFld=can?[].filter.call(can.querySelectorAll(".dfm88-fld"),function(f){return f.style.left==="469px"&&f.style.top==="20px";})[0]:null;
      if(cashFld)cashFld.setAttribute("data-d153-cash","1");
    }catch(e){}
    return r;
  };
}
