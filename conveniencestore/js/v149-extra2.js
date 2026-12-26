"use strict";
/* v149 extra2 主選單/存讀檔/月底財務/音效/文案組:包裝層,不刪既有定義。
   證據見 audit_v149/audit_extra2.md X01-X21。 */
(function(){
if(window._v149Extra2)return;window._v149Extra2=true;
var _origPlay=(typeof window.playSound==="function")?window.playSound:null;
var _suppressSureUntil=0,_dedupeSureUntil=0,_dedupeSureSeen=false,_lastMonthAt=0,_lastSureAt=0;
window._v149Extra2Stats={played:[],suppressed:0,deduped:0};
if(_origPlay){
  window.playSound=function(name){
    var now=Date.now();
    if(name==="Sure"&&now<_suppressSureUntil){window._v149Extra2Stats.suppressed++;return;}
    if(name==="Sure"&&now<_dedupeSureUntil){
      if(_dedupeSureSeen){window._v149Extra2Stats.deduped++;return;}
      _dedupeSureSeen=true;
    }
    if(name==="Month")_lastMonthAt=now;
    if(name==="Sure")_lastSureAt=now;
    window._v149Extra2Stats.played.push(String(name));
    return _origPlay.apply(this,arguments);
  };
}
function playSure(){try{if(typeof window.playSound==="function")window.playSound("Sure");}catch(e){}}
function ownedCount(){
  try{if(typeof _ownedStoreCount==="function")return _ownedStoreCount();}catch(e){}
  return (typeof G!=="undefined"&&G&&Array.isArray(G.stores))?G.stores.length:0;
}
/* X13 設定窗 CheckBox2/3 表單狀態保留(FormShow 0x4f72c4 未初始化此二項) */
var _setupRetained=null,_sellSingleAt=0;
function setupCheckboxes(){
  var box=document.querySelector("#overlayBox");
  if(!box||box.textContent.indexOf("日夜交替的效果")<0)return null;
  var cs=box.querySelectorAll('input[type="checkbox"]');
  return cs.length>=7?cs:null;
}
function applySetupRetained(){
  var cs=setupCheckboxes();
  if(!cs||!_setupRetained)return;
  if(cs[1].checked!==_setupRetained.bgm)cs[1].checked=_setupRetained.bgm;
  if(cs[2].checked!==_setupRetained.sfx)cs[2].checked=_setupRetained.sfx;
}
document.addEventListener("change",function(e){
  var cs=setupCheckboxes();
  if(cs&&(e.target===cs[1]||e.target===cs[2])){
    _setupRetained={bgm:!!cs[1].checked,sfx:!!cs[2].checked};
  }
},true);
/* X09 TMonthReport FormShow 播 Month(0x4d8e3e);月底流程已播則不重播 */
if(typeof window.openDfm89==="function"&&!window.openDfm89._v149x2){
  var _origOpen=window.openDfm89;
  var _wrapped=function(cls){
    var r=_origOpen.apply(this,arguments);
    if(cls==="TMonthReport"&&_origPlay&&Date.now()-_lastMonthAt>1500){
      try{window.playSound("Month");}catch(e){}
    }
    if(cls==="TSetupForm")setTimeout(applySetupRetained,0);
    return r;
  };
  _wrapped._v149x2=true;
  window.openDfm89=_wrapped;
}
/* X21 載入成功前 CloseAll(0x412575 call 0x4273d0);空槽不關 */
if(typeof window.loadGame==="function"&&!window.loadGame._v149x2){
  var _origLoad=window.loadGame;
  var _wrappedLoad=function(slot){
    try{
      if(/^[1-5]$/.test(String(slot))&&localStorage.getItem("csGameSave"+slot)&&typeof closeAllWindows==="function")closeAllWindows();
    }catch(e){}
    return _origLoad.apply(this,arguments);
  };
  _wrappedLoad._v149x2=true;
  window.loadGame=_wrappedLoad;
}
var TOOLBAR_SURE={"商店清單":"Image2Click 0x434e9c","市場調查專家":"Image3Click 0x434f44","人事專家":"Image4Click 0x435258","會計專家":"Image5Click 0x435494","傳播媒體專家":"Image6Click 0x43578c","離開遊戲":"Image8Click 0x435aa0"};
document.addEventListener("click",function(e){
  var t=e.target;
  if(!t||!t.closest)return;
  /* X01-X06 經典工具列圖示 Click 播 Sure 槽(Main+0x6a68,旗標 Main+0x6a8f) */
  var icon=t.closest("#d90MdiBar [data-d90-icon]");
  if(icon&&TOOLBAR_SURE[icon.getAttribute("data-d90-icon")])playSure();
  var item=t.closest(".v132-menu-item");
  if(item){
    var label=(item.textContent||"").replace("✓","").trim();
    /* X16 視窗選單無 MDI 子窗時停用(UpdateMenuItems 0x410530) */
    if(item.getAttribute("aria-disabled")==="true"&&(label==="視窗重疊顯示"||label==="視窗並排顯示"||label==="全部最小化")){
      e.preventDefault();e.stopPropagation();return;
    }
    /* X07 店面買賣>商店購買 N4Click 0x42d3a8 無聲 */
    if(label==="商店購買")_suppressSureUntil=Date.now()+900;
    /* X08 新的地圖 MenuItem2Click 0x42bcbc 播 STARTER(0x42bd3c,loop) */
    if(label==="新的地圖"){
      setTimeout(function(){
        try{
          if(typeof soundOn!=="undefined"&&soundOn===false)return;
          if(window._v146SetupForm&&window._v146SetupForm.bgm===false)return;
          if(typeof window.playSound==="function")window.playSound("STARTER",true);
        }catch(err){}
      },60);
    }
  }
  var btn=t.closest("#overlayBox button");
  if(btn){
    var act=btn.getAttribute("data-d90-act")||btn.getAttribute("data-act")||"";
    var box=document.querySelector("#overlayBox");
    var boxText=box?box.textContent:"";
    /* X10/X11 設定確定/取消各播一次 Sure(0x4f756c/0x4f76c8),去除通用層重複 */
    if(act==="setupOk"||act==="setupCancel"){
      _dedupeSureSeen=(Date.now()-_lastSureAt<120);_dedupeSureUntil=Date.now()+400;
      var cs=setupCheckboxes();
      if(cs)_setupRetained={bgm:!!cs[1].checked,sfx:!!cs[2].checked};
    }
    /* X12 關於確定播一次 Sure(Image1Click 0x401748) */
    if(act==="closeSure"&&boxText.indexOf("我是蔡頭")>=0){
      _dedupeSureSeen=(Date.now()-_lastSureAt<120);_dedupeSureUntil=Date.now()+400;
    }
    /* X15 TSellStore 只剩一間:會計專家模態(字串 0x64a481/0x64a497,ShowModal 0x4b51c4) */
    if(act==="sellStoreGo"&&ownedCount()<=1&&Date.now()-_sellSingleAt>600){_sellSingleAt=Date.now();
      e.preventDefault();e.stopPropagation();
      /* 通用 imgbtn 層已播 Sure 一次(Image4Click 0x4fc1a0),不重播 */
      try{if(typeof hideOverlay==="function")hideOverlay();}catch(err){}
      if(typeof showExpertSpeech==="function"){
        showExpertSpeech("account",["您只剩這最後一間店了!","好好的撐下去吧!",""],{mode:0,force:true});
      }
      return;
    }
  }
},true);
function postprocess(){
  var box=document.querySelector("#overlayBox");
  if(box&&box.textContent){
    var bt=box.textContent;
    var leaves=box.querySelectorAll("*");
    for(var i=0;i<leaves.length;i++){
      var el=leaves[i];
      if(el.children.length)continue;
      var tx=el.textContent||"";
      /* X20 DFM Caption 多空格逐字保留(white-space:pre) */
      if(/ {2,}/.test(tx)||/^ /.test(tx)){
        if(el.style.whiteSpace!=="pre")el.style.whiteSpace="pre";
      }
      /* X14 TSellStore 店員資遣正值顯示(FormShow 0x4fbd54 無負號) */
      if(bt.indexOf("店面出售")>=0&&/^-\d+元$/.test(tx.trim())){
        el.textContent=tx.trim().slice(1);
      }
      /* X15 移除非 DFM 提示 div */
      if(tx.trim()==="只剩一間店，不可賣店。")el.style.display="none";
      /* X19 TMoneyControl 總收入現金負值紅底(0x4f05fb->0x4b945c) */
      if(bt.indexOf("會計室專家")>=0&&/^金額: -?\d+元$/.test(tx.trim())){
        var neg=/^金額: -/.test(tx.trim());
        var bg=neg?"rgb(255, 0, 0)":"rgb(240, 232, 216)";
        if(el.style.backgroundColor!==bg)el.style.backgroundColor=bg;
      }
    }
    if(bt.indexOf("店面出售")>=0){
      var sellBtn=box.querySelector('button[data-d90-act="sellStoreGo"],button[data-act="sellStoreGo"]');
      if(sellBtn&&sellBtn.getAttribute("aria-label")!=="確定")sellBtn.setAttribute("aria-label","確定");
    }
  }
  /* X20 主選單存讀檔 Caption 前導空格 */
  var menuItems=document.querySelectorAll(".v132-menu-item");
  for(var m=0;m<menuItems.length;m++){
    if(/^ /.test(menuItems[m].textContent||"")&&menuItems[m].style.whiteSpace!=="pre")menuItems[m].style.whiteSpace="pre";
  }
  /* X16 視窗選單停用狀態 */
  var winCount=0;
  try{if(typeof _winReg!=="undefined"&&_winReg)_winReg.forEach(function(r){if(r&&r.el&&getComputedStyle(r.el).display!=="none")winCount++;});}catch(e){}
  for(var w=0;w<menuItems.length;w++){
    var lab=(menuItems[w].textContent||"").replace("✓","").trim();
    if(lab==="視窗重疊顯示"||lab==="視窗並排顯示"||lab==="全部最小化"){
      var dis=winCount===0;
      if(menuItems[w].disabled!==dis)menuItems[w].disabled=dis;
      var aria=dis?"true":"false";
      if(menuItems[w].getAttribute("aria-disabled")!==aria)menuItems[w].setAttribute("aria-disabled",aria);
      menuItems[w].style.opacity=dis?"0.5":"";
    }
  }
  /* X18 TotalMoneyText「金額: %d元」+AutoSize+負值紅底(DFM 0x314b8e,0x439418,0x4b945c) */
  var money=document.querySelector("#d90TotalMoney");
  if(money&&typeof G!=="undefined"&&G){
    var cash=Math.trunc(+G.cash)||0;
    var want="金額: "+cash+"元";
    if(money.textContent!==want)money.textContent=want;
    money.style.width="auto";money.style.minWidth="28px";
    money.style.overflow="visible";money.style.whiteSpace="nowrap";
    money.style.backgroundColor=cash<0?"rgb(255, 0, 0)":"rgb(240, 232, 216)";
  }
  /* X17 狀態列:第2欄日期、第3欄空白(StatusBar1 DFM 0x314200,更新 0x471e80) */
  var status=document.querySelector("#d90MdiStatus");
  if(status&&status.children.length>=3&&typeof G!=="undefined"&&G){
    var clk=(typeof clockNorm==="function")?clockNorm(G.hour,G.minute):{hour:G.hour||0,minute:G.minute||0};
    var month=Math.min(12,Math.max(1,Math.trunc(+G.month||1)));
    var week=Math.min(4,Math.max(1,Math.trunc(+G.day||1)));
    var date=month+" 月   第 "+week+" 週   "+clk.hour+" 時   "+clk.minute+" 分";
    var p2=status.children[1],p3=status.children[2];
    if(p2.textContent!==date)p2.textContent=date;
    p2.style.whiteSpace="pre";p2.title=date;
    if(p3.textContent!=="")p3.textContent="";
    p3.title="";
  }
  var svgTexts=document.querySelectorAll("svg text");
  var storeText=null,dateText=null;
  for(var s=0;s<svgTexts.length;s++){
    var st=svgTexts[s];
    if(st.getAttribute("x")==="400"&&/商譽/.test(st.textContent||""))storeText=st;
    if(st.getAttribute("x")==="554"&&/週/.test(st.textContent||""))dateText=st;
  }
  if(storeText&&dateText){
    if(storeText.textContent!==dateText.textContent)storeText.textContent=dateText.textContent;
    if(dateText.style.display!=="none")dateText.style.display="none";
  }
  applySetupRetained();
}
var _queued=false;
function queue(){
  if(_queued)return;_queued=true;
  requestAnimationFrame(function(){_queued=false;try{postprocess();}catch(e){}});
}
try{
  new MutationObserver(queue).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
}catch(e){}
queue();
setInterval(queue,700);
})();
