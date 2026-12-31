/* v185 桌機外觀對齊層（張書維原版電腦版截圖 + DFM 證據；audit_v185_editor/windows）
   只在桌機寬度啟用（>=1025px）：手機豎/橫（v184 導覽路徑）完全不套用、不攔截。
   原則：功能窗改開 DFM 窗本體（圖案底紋滿版）、標題列淺色無✕/無最小化
   （bsDialog BorderIcons=[]；MDI 子窗與城市縮小圖保留原版按鈕）、
   選單列只留系統/店面買賣/視窗/說明。不刪任何功能：關閉走原版確定/取消圖鈕、
   ESC、點窗外；外殼 openbar 入口改由主工具列專家圖/店內子工具列/城市點選進入。 */
(function(){
"use strict";
var MQ="(min-width:1025px)";
function isDesktop(){try{return window.matchMedia(MQ).matches;}catch(e){return window.innerWidth>=1025;}}
var css=[
"@media "+MQ+"{",
/* P0 選單列：只留四項純文字（image.jpg/3c0c0d70）；速度/存讀/心情/經典與六功能鈕桌機隱藏，手機保留 */
"#menubar>[data-v158-open],#menubar>#btnMdi90,#menubar>[data-speed],#menubar>#btnSave,#menubar>#btnLoad,#menubar>#btnNew,#menubar>#btnMood,#menubar .menuSpacer{display:none!important}",
"#menubar{height:26px!important;min-height:26px!important;background:#fff!important}",
"#menubar button.dead-menu{height:24px!important;font-size:13px!important;padding:2px 8px!important}",
/* P0 三層外殼退場：openbar 文字列桌機不顯示（DFM 窗本體由下方攔截直開） */
".dfm88-openbar{display:none!important}",
/* P1 標題列統一淺色（原版截圖全淺色；Win11 淺色標題，作用中淡藍/非作用近白） */
".dfm88-title,.dfm94-title,.v158-head .dfm94-title,.choice-store-title,#choiceStoreTypeBox>h2,.sedit-title,body.v131-layout-mode .sedit-title{height:28px!important;min-height:28px!important;line-height:28px!important;font-size:14px!important;font-weight:400!important;background:linear-gradient(180deg,#f4f8fc,#dce9f5)!important;color:#000!important;padding:0 10px!important;border-radius:8px 8px 0 0!important}",
".cs-win-inactive .dfm88-title,.cs-win-inactive .dfm94-title,.cs-win-inactive .choice-store-title,.cs-win-inactive #choiceStoreTypeBox>h2{background:linear-gradient(180deg,#f7f7f7,#ececec)!important;color:#444!important}",
/* P1 bsDialog 無✕/無最小化（BorderIcons=[]）：藏標題鈕；MDI 子窗(.mdi-float)與縮小圖(TStretchForm 紅✕)保留 */
".dfm88-title [data-win-btn],.dfm94-title [data-win-btn],.v158-head [data-win-btn],.dfm94-box .dfm-box-close,.dfm94-box .dfm94-close,.cs-win:not([data-win='TStretchForm']) .dfm-box-close,.cs-win:not([data-win='TStretchForm']) .dfm94-close,.form-step .dfm-box-close{display:none!important}",
/* 窗框：細邊框+上圓角+柔影（原版 Win11 截圖），取代 3px outset 硬框 */
".cs-win,#overlayBox .dfm94-box,#overlayBox .dfm94-wrap{border:1px solid #aebfd0!important;border-radius:8px 8px 4px 4px!important;box-shadow:0 8px 28px rgba(0,0,0,.35)!important;overflow:hidden}",
".cs-win .dfm88-canvas,#overlayBox .dfm88-canvas{border:0!important}",
/* 專家/功能窗欄位防截斷：標籤不裁切、金額欄不黏連 */
".dfm88-canvas label,.dfm94-box label{overflow:visible!important;white-space:nowrap}",
".dfm88-canvas input,.dfm94-box input{overflow:visible}",
/* P1 編輯器單窗化對齊：頂欄與舞台同寬 709 置中（TSEdit Client 709x567）、
   主選單/工具列/狀態列在編輯模式隱藏、字級隨 cqw 回 13px（709*1.83%） */
"body.v131-layout-mode #menubar,body.v131-layout-mode #d90MdiBar,body.v131-layout-mode #d90MdiStatus{display:none!important}",
"body.v131-layout-mode #layout{padding-top:18px!important}",
"body.v131-layout-mode #stageWrap{width:709px!important;max-width:709px!important;margin:0 auto!important;background:#000!important;border:1px solid #aebfd0;border-radius:8px 8px 4px 4px;box-shadow:0 8px 28px rgba(0,0,0,.35);overflow:hidden}",
"body.v131-layout-mode #layoutBar.sedit-frame{width:709px!important;margin:0!important}",
"body.v131-layout-mode .sedit-stage{width:709px!important;height:131px!important}",
"body.v131-layout-mode #stage{width:709px!important;height:433px!important;display:block;background:#000!important}",
"body.v131-layout-mode .sedit-title{font-size:14px!important}",
/* 編輯器取消鈕：原版三張截圖 (664,88) 皆空，桌機隱藏外觀（handler 保留，ESC/確定仍可離開） */
"body.v131-layout-mode #lbCancel{display:none!important}",
/* 確定 icon 填滿 40x40（原版圖鈕圖填滿） */
"#lbDone img,#lbCancel img{width:100%!important;height:100%!important;object-fit:contain!important}",
/* 大中小逐鈕 cream 底+邊框（原版白/cream 小鈕逐顆有框） */
".sedit-stage [data-size-idx]{background:#f0e8d8!important;border:1px solid #9a8f78!important;color:#000!important}",
/* 金額欄 cream、地板頻色標籤去底框（錯字保留）、地板下拉 cream */
".sedit-stage .se-fld{background-color:#f0e8d8!important}",
".sedit-stage .se-floor-lab{background:transparent!important;box-shadow:none!important}",
".sedit-stage select#floorSel{background:#f0e8d8!important}",
/* 開店步驟「不要了!」：原版五張圖底部皆空，桌機隱藏外觀（功能保留於其他入口） */
".form-step [data-dfm89='Image2'],.form-step .step-cancel-btn{display:none!important}",
/* 選商店 TChoiceStore Client 775x332 方向：窗寬 775、無藍選框（原版無選取框） */
".choice-store-box,.form-choicestore{width:775px!important;max-width:96vw!important}",
".choice-store-box .choice.sel,.choice-store-box .cst-sel{outline:none!important;box-shadow:none!important}",
/* 配置預覽去屏風（csbtn94 疊圖非原版預覽內容）、預覽黑底置中留邊 */
".form-saccess img[src*='csbtn/94'],.form-saccess image[href*='csbtn/94']{display:none!important}",
/* 城市捲軸可見：classic 捲軸常駐（原版 TMDIChild 右/底捲軸） */
".mdi-float-body{scrollbar-width:auto!important}",
".mdi-float-body::-webkit-scrollbar{width:16px;height:16px}",
".mdi-float-body::-webkit-scrollbar-track{background:#f0e8d8}",
".mdi-float-body::-webkit-scrollbar-thumb{background:#d4d0c8;border:2px outset #f4f1ea}",
/* 商店窗 713x460 方向（TInStore Outer）：由 JS 依作用中子窗調整，CSS 只保比例不壓扁 */
".mdi-float-body svg{max-width:100%}",
".mdi-float.v185-store-frame:not(.mdi-min){width:713px!important;height:511px!important}/*v193 框高依內容705x477比例,消除左右letterbox黑帶(原460使內容縮至640寬)*/",
".mdi-float.v185-city-frame:not(.mdi-min){left:762px!important;width:500px!important;height:332px!important}/*v193 框高依內容800x485比例(28標題+302內容+2邊框),消除下方灰帶*/",
".form-step button[title='不要了!']{display:none!important}",
"body.v131-layout-mode #layout{height:auto!important;min-height:0!important}",
"body.v131-layout-mode #stageWrap{height:598px!important;min-height:598px!important;max-height:598px!important;align-self:flex-start!important}",
"body.v131-layout-mode #winLayer [data-win='TStretchForm']{display:none!important}",
".cs-win[data-win='TStretchForm']{width:208px!important}",
".cs-win[data-win='TStretchForm'] [data-win-btn='close']{display:inline-block!important;background:#c7504d!important;color:#fff!important;border:0!important;width:28px!important;height:28px!important}",
".v185-city-frame .mdi-float-body{overflow:scroll!important}",
".cs-win{min-height:0!important}#overlayBox .dfm94-box{min-height:0!important}",
".form-saccess label{position:relative;z-index:5}",
".city-guide-opening>div:first-child,#citySetupMiniWrap>div:first-child{background:linear-gradient(180deg,#f4f8fc,#dce9f5)!important;color:#000!important;height:28px!important;line-height:28px!important;font-size:14px!important;font-weight:400!important}",
"[data-win='TChoiceStore']{width:781px!important}",
".form-choice-store{width:775px!important}",
".form-choice-store .choice-desc-caption,.form-choice-store .choice-sel-mark{display:none!important}",
".form-choice-store .choice.sel{outline:none!important;box-shadow:none!important;border-color:transparent!important}",
"}"
].join("\n");
var st=document.createElement("style");st.id="v185-desktop-css";st.textContent=css;
(document.head||document.documentElement).appendChild(st);

/* 店面買賣：原版截圖選單列可見（image.jpg），桌機取消 hidden；手機維持原狀 */
function syncMenu(){var b=document.querySelector('#menubar [data-menu-name="店面買賣"]');
  if(b){if(isDesktop())b.removeAttribute("hidden");else b.setAttribute("hidden","");}}

/* P0 外殼退場：openTabWindow/renderTab 桌機改開 DFM 窗本體單窗。
   營運（ops）原版無單一表單：改開城市縮小圖+不開外殼，配置入口在店內子工具列。 */
var TAB_DFM={stock:function(){if(typeof openWarehouse88==="function")openWarehouse88(false,false,{mode:"window"});},
 staff:function(){if(typeof openDfm88==="function")openDfm88("mancontrol");},
 ads:function(){if(typeof openDfm88==="function")openDfm88("mediapro");},
 branch:function(){if(typeof openDfm88==="function")openDfm88("attack");},
 fin:function(){if(typeof openDfm88==="function")openDfm88("moneycontrol");},
 ops:function(){if(typeof showStretchForm==="function")showStretchForm();}};
function wrapOpenTab(){
  if(typeof window.openTabWindow!=="function"||window.openTabWindow._v185)return;
  var orig=window.openTabWindow;
  window.openTabWindow=function(t){
    if(isDesktop()&&TAB_DFM[t]){try{window.tab=t;}catch(e){}
      TAB_DFM[t]();return null;}
    return orig.apply(this,arguments);};
  window.openTabWindow._v185=true;
}
function wrapRenderTab(){
  if(typeof window.renderTab!=="function"||window.renderTab._v185)return;
  var orig=window.renderTab;
  window.renderTab=function(opts){
    if(isDesktop()){
      if(typeof renderLayoutBar==="function")renderLayoutBar();
      try{if(typeof updateStaffBadge==="function")updateStaffBadge();}catch(e){}
      if(!(opts&&opts.refreshOnly)){var t=(typeof tab!=="undefined")?tab:"ops";
        if(TAB_DFM[t])TAB_DFM[t]();}
      return;}
    return orig.apply(this,arguments);};
  window.renderTab._v185=true;
}
/* 選單六鈕桌機已隱藏；若被程式觸發同樣走 DFM 窗（capture 先於原 handler） */
document.addEventListener("click",function(e){
  if(!isDesktop())return;
  var b=e.target&&e.target.closest?e.target.closest("#menubar [data-v158-open]"):null;
  if(b&&TAB_DFM[b.dataset.v158Open]){e.preventDefault();e.stopImmediatePropagation();
    TAB_DFM[b.dataset.v158Open]();}
},true);

/* P1 城市縮小圖主畫面常駐（image.jpg）：營運中自動開啟一次，使用者關閉後不重開 */
var stretchSeen=false,stretchClosed=false;
function ensureStretch(){
  if(!isDesktop()||stretchClosed)return;
  try{
    if(typeof G==="undefined"||!G||G.phase!=="play"||!G.stores||!G.stores.length)return;
    if(typeof layoutMode!=="undefined"&&layoutMode)return;
    var el=document.querySelector('#winLayer [data-win="TStretchForm"]');
    if(el){stretchSeen=true;
      /* 右下但不壓快速測試鈕（追加鈕保留） */
      if(!el.dataset.v185pos){el.dataset.v185pos="1";
        el.style.left="auto";el.style.right="24px";el.style.top="auto";el.style.bottom="96px";}
      return;}
    if(stretchSeen){stretchClosed=true;return;}
    if(typeof showStretchForm==="function")showStretchForm();
  }catch(e){}
}
/* 專家窗標題去 ~N 後綴（DFM Caption 原文，如「我是市場調查的專家」） */
function cleanTitles(){
  if(!isDesktop())return;
  document.querySelectorAll(".dfm94-title,.dfm88-title").forEach(function(el){
    var walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    var nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
    nodes.forEach(function(n){if(/[~～]\d+\s*$/.test(n.nodeValue))
      n.nodeValue=n.nodeValue.replace(/\s*[~～]\d+\s*$/,"");});
    if(el.title&&/~\d+$/.test(el.title))el.title=el.title.replace(/\s*~\d+$/,"");
  });
}
/* 商店 MDI 窗 713x460 方向：作用中商店子窗寬 713（原版 Outer），城市維持較窄。
   只調框寬高、不動渲染；使用者拖曳縮放後不強制拉回（標記一次）。 */
function sizeMdi(){
  if(!isDesktop())return;
  document.querySelectorAll(".mdi-float").forEach(function(el){
    /*v193 切換作用窗後標題互換,類別須跟著換(舊版dataset標記一次,
      切換後城市窗套商店框高/商店窗套城市框高,框線與灰帶復現)*/
    var t=el.querySelector(".mdi-float-title");
    var txt=t?t.textContent:"";
    if(/城市鳥瞰/.test(txt)){el.classList.add("v185-city-frame");el.classList.remove("v185-store-frame");}
    else if(/我的便利商店|商店內部|營業中/.test(txt)){
      el.classList.add("v185-store-frame");el.classList.remove("v185-city-frame");
    }
  });
}
function hideWatermark(){if(!isDesktop())return;
  if(!document.body.classList.contains("v131-layout-mode"))return;
  document.querySelectorAll("#stage image").forEach(function(im){
    var h=im.getAttribute("href")||im.getAttributeNS("http://www.w3.org/1999/xlink","href")||"";
    if(/\/166\./.test(h))im.style.display="none";});}
function tick(){hideWatermark();syncMenu();wrapOpenTab();wrapRenderTab();ensureStretch();cleanTitles();sizeMdi();}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",tick);
tick();
setInterval(tick,1200);
window.__v185Desktop={isDesktop:isDesktop};
})();
