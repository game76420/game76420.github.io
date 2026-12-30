/* v179 手機豎版適配層（HTML適配，非原版規則；原版規則/數值/流程不改）
   隔離原則：所有 CSS 包在 @media (orientation:portrait) and (max-width:600px)；
   JS 以 matchMedia 同條件啟停，旋轉/放大離開豎版時還原（移除 class、關閉營運紀錄展開、停 interval）。
   桌機與橫版不套用任何樣式、不新增每幀工作（僅 700ms 同步分頁/階段狀態）。 */
(function(){
"use strict";
var MQ="(orientation:portrait) and (max-width:600px)";
var css=[
"@media "+MQ+"{",
/* ---- 基礎 ---- */
"html,body{overflow-x:hidden!important}",
"body{-webkit-tap-highlight-color:transparent}",
/* ---- 選單列：不裁切、橫捲、熱區>=44px（舊版 data-v158-open flex:1 撐寬至 92/164px、scrollWidth 1050） ---- */
"#menubar{height:46px!important;min-height:46px!important;width:100%!important;overflow-x:auto!important;overflow-y:hidden!important;flex-wrap:nowrap!important;gap:4px!important;padding:0 6px!important;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}",
"#menubar::-webkit-scrollbar{display:none}",
"#menubar>button{display:block!important;flex:0 0 auto!important;width:auto!important;min-width:48px!important;min-height:44px!important;height:44px!important;line-height:42px!important;padding:0 12px!important;font-size:15px!important;white-space:nowrap}",
"#menubar .menuSpacer{flex:0 0 4px!important}",
/* ---- 主工具列 SpeedPanel：928 座標不縮小（舊版 scale .42、圖示 17px、金額字 7px），改 1:1 橫捲；
        暫停/金額移到首屏右欄，金額可見（適配排版，原版座標僅豎版覆寫） ---- */
"#d90MdiBar{height:49px!important;width:100%!important;overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}",
"#d90MdiBar::-webkit-scrollbar{display:none}",
"#d90MdiInner{transform:scale(1)!important}",
"#d90MdiBar [data-d91-pause]{left:282px!important;top:3px!important;width:102px!important;height:20px!important}",/*v180豎版適配:金額欄加寬86->102px(右緣384不變)修「元」字右側裁切,暫停鈕同寬對齊*/
"#d90MdiInner>span[aria-label='總金額']{display:none!important}",
"#d90TotalMoney{left:282px!important;top:26px!important;width:102px!important;height:20px!important;line-height:20px!important;font-size:12.5px!important;white-space:nowrap!important;overflow:hidden!important}",
/* ---- 狀態列貼底保留 v176，字級還原可讀（舊版 scale .42 高 9px） ---- */
"#d90MdiStatus{height:24px!important;width:100%!important;overflow:hidden!important}",
"#d90MdiStatusInner{transform:scale(1)!important;width:100%!important;height:24px!important}",
"#d90MdiStatusInner>span{flex:1 1 auto!important;width:auto!important;font-size:13px!important;line-height:24px!important;white-space:nowrap}",
"#d90MdiStatusInner>span:first-child{flex:0 1 34%!important}",
/* ---- 商店/城市作用窗：滿寬貼頂（選單46+工具49=95）、盡量放大；非作用窗隱藏不擠壓（切換用下方分頁鈕） ---- */
"#layout{padding:0!important}",
"#stageWrap{width:100%!important;min-width:0!important;min-height:calc(100dvh - 95px)!important}",
"body.v135-setup-mode #stageWrap{min-height:0!important}",
"body:not(.v135-setup-mode) #mdiFloat{left:0!important;top:95px!important;width:100vw!important;height:calc(40px + 75vw)!important;margin:0!important}",
"#mdiFloatInactive{display:none!important}",
".mdi-float-title{height:40px!important;min-height:40px!important;font-size:16px!important}",
".mdi-float-title .mdi-float-min{min-width:44px!important;min-height:40px!important;height:40px!important;font-size:16px!important}",
".mdi-float-title .mdi-float-sys{min-width:40px!important;min-height:40px!important}",
"body:not(.v135-setup-mode) .mdi-float-body{height:75vw!important}",
".mdi-float-resize{display:none!important}",
/* ---- 營運紀錄（既有 logCard，桌機隱藏）：豎版填下半灰空，進貨/結帳紀錄可見（適配） ---- */
"body.v179-on.v179-play .logCard{display:block!important;position:fixed!important;left:0;right:0;top:calc(139px + 75vw);bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:30;margin:0!important;padding:6px 10px!important;overflow:hidden}",/*v180豎版適配:底部列safe-area留白,快速測試鈕/分頁/紀錄/提示整組上移(inset=0同v179)*/
".logCard summary{font-size:15px;font-weight:700;min-height:32px;line-height:32px;cursor:pointer}",
"body.v179-on.v179-play #log{max-height:none!important;height:calc(100% - 36px);overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;font-size:14px;line-height:1.55}",
/* ---- 商店/城市大分頁鈕（適配追加，非原版；拇指區、>=48px） ---- */
".v179-tabs{display:none}",
"body.v179-on.v179-play .v179-tabs{display:flex!important;position:fixed;left:0;bottom:calc(24px + env(safe-area-inset-bottom,0px));width:calc(100vw - 132px);height:56px;z-index:45;background:#d4d0c8;border-top:2px outset #fff}",
".v179-tabs button{flex:1 1 0;min-height:56px;height:56px;font-size:17px;font-weight:700;border-radius:0;border:1px outset #fff;background:#d4d0c8;color:#222;touch-action:manipulation}",
".v179-tabs button[aria-pressed='true']{background:#0080c0;color:#fff;border-style:inset}",
/* ---- 快速測試鈕（張書維指定追加保留）：適中 124x56、拇指區、不擋畫面 ---- */
"#btnQuickTest{right:8px!important;bottom:calc(24px + env(safe-area-inset-bottom,0px))!important;width:124px!important;min-width:124px!important;height:56px!important;min-height:56px!important;padding:0!important;font-size:16px!important;z-index:46!important}",
/* ---- msgBar/提示貼底保留 v176 位置概念，上移至分頁列上方 ---- */
"#msgBar{left:8px!important;right:8px!important;width:auto!important;transform:none!important;bottom:calc(88px + env(safe-area-inset-bottom,0px))!important;font-size:14.5px!important;max-height:3.4em!important}",
"#msgToast{bottom:calc(88px + env(safe-area-inset-bottom,0px))!important;max-width:calc(100vw - 16px)!important;font-size:14px!important}",
/* ---- 背景載入條不擋：移到紀錄區右上、pointer-events none ---- */
"#v140bg{left:auto!important;right:8px!important;bottom:auto!important;top:calc(143px + 75vw)!important;pointer-events:none!important;font-size:11px!important}",
"body.v135-setup-mode #v140bg{top:auto!important;bottom:calc(88px + env(safe-area-inset-bottom,0px))!important}",
/* ---- 功能窗 cs-win/v158-win：全寬、dvh 高、捲動順暢 ---- */
".cs-win{left:0!important;right:0!important;width:100vw!important;max-width:100vw!important;top:95px!important;max-height:calc(100dvh - 175px)!important;overflow:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}",
".cs-win.cs-win-min{top:auto!important;bottom:84px!important;width:auto!important;max-height:48px!important}",
".v158-win{width:100%!important;max-width:100%!important;min-width:0!important;max-height:calc(100dvh - 175px)!important;overflow:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}",
".v158-body{max-height:calc(100dvh - 240px)!important;overflow:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;font-size:15px}",
".cs-win button,.v158-win button,#layoutBar button{min-height:48px}",
".v158-head{min-height:48px!important}",
".v158-head .dfm94-title{height:48px!important;line-height:48px!important;font-size:17px!important}",
".dfm-box-close,.v158-head .dfm-box-close{width:48px!important;height:48px!important;min-width:48px!important;min-height:48px!important;top:0!important;right:0!important;font-size:20px!important;z-index:5}",
".v158-min,[data-win-btn='min'],[data-win-btn='close'],[data-win-btn='max']{min-width:44px!important;min-height:44px!important}",
".v158-body table{font-size:14.5px}",
".v158-body td,.v158-body th{height:42px;padding:4px 6px}",
".v158-body li{min-height:40px}",
".v158-body input,.v158-body select,.v158-body textarea{font-size:16px!important;min-height:44px}",
".v158-body input[type=checkbox],.v158-body input[type=radio]{width:26px!important;height:26px!important;min-height:26px}",
"#stockGrid{max-height:52dvh!important;overflow:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}",
"[data-order],[data-markup]{width:100%!important;min-width:0!important;padding:2px!important}","#stockGrid{width:100%!important}","#stockGrid table{max-width:100%!important}","#stockGrid table{table-layout:fixed!important;width:100%!important;min-width:0!important}","#stockGrid td,#stockGrid th{overflow:hidden}","#stockGrid table{font-size:13.5px}","#stockGrid td,#stockGrid th{padding:2px 3px}","#stockGrid td:nth-child(1),#stockGrid th:nth-child(1){width:26%}","#stockGrid td:nth-child(2),#stockGrid th:nth-child(2){width:18%}","#stockGrid td:nth-child(3),#stockGrid th:nth-child(3){width:16%}","#stockGrid td:nth-child(4),#stockGrid th:nth-child(4){width:14%}","#stockGrid td:nth-child(5),#stockGrid th:nth-child(5){width:14%}","#stockGrid td:nth-child(6),#stockGrid th:nth-child(6){width:12%}","#stockGrid [data-buy]{width:100%;padding:0 2px}",
/* ---- overlay（專家/開店流程/選擇卡）：全寬、dvh、大按鈕 ---- */
"#overlay{padding:0!important;align-items:flex-start!important;overscroll-behavior:contain}",
"#overlay .box,#overlayBox{width:100vw!important;max-width:100vw!important;max-height:100dvh!important;margin:0!important;overflow:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}",
"#overlayBox button{min-height:48px}",
"#overlayBox input,#overlayBox select,#overlayBox textarea{font-size:16px!important;min-height:44px}",
"#overlayBox input[type=checkbox],#overlayBox input[type=radio]{width:26px!important;height:26px!important;min-height:26px}",
".choiceRow{flex-direction:column!important}",
".choice{flex:1 1 auto!important;width:100%!important;min-height:56px;font-size:16px}",
"[data-diff],[data-chain],[data-cfmap]{min-height:56px!important}",
".setup-actions button{min-height:52px;width:100%;font-size:16px}",
".v132-menu-panel{max-width:calc(100vw - 16px)!important;max-height:calc(100dvh - 110px)!important;overflow:auto;-webkit-overflow-scrolling:touch}",
".v132-menu-item{min-height:48px!important;font-size:16px!important}",
/* ---- dfm88 原版表單窗（倉庫/定價/人事等，zoom 等比縮放內）：
        列高/按鈕以原版座標放大，顯示尺寸 >=40/44px（zoom 約 .61-.66） ---- */
"[data-dfm88] .dfm88-list{-webkit-overflow-scrolling:touch;overscroll-behavior:contain}",
"[data-dfm88] .dfm88-listrow,[data-dfm88] .dfm88-listrowbtn{height:66px!important;min-height:66px!important;font-size:24px!important;line-height:1.25!important}",
"[data-dfm88] .dfm88-listrow input[type=checkbox]{width:34px!important;height:34px!important}",
"[data-dfm88] .dfm88-imgbtn,[data-d88-wh],[data-d88-cargo]{width:72px!important;height:72px!important;min-height:72px!important;background:#d4d0c8!important;border:2px outset #fff!important;font-size:22px!important}",
"[data-dfm88] .dfm88-imgbtn img{width:100%!important;height:100%!important}",
"[data-dfm88] input[type=text],[data-dfm88] input[type=number],[data-dfm88] select{min-height:56px!important;font-size:24px!important}",
"#d88WhQty{height:64px!important;width:76px!important;font-size:24px!important}",
/* 倉庫窗六鈕放大後重排間距（原版座標，適配） */
"[data-dfm88='warehouse']{height:470px!important}",
"[data-d88-wh]{left:202px!important}",
"[data-d88-wh='apply']{top:14px!important}",
"[data-d88-wh='clear']{top:88px!important}",
"[data-d88-wh='sort']{top:162px!important}",
"[data-d88-wh='all']{top:236px!important}",
"[data-d88-wh='ok']{top:310px!important}",
"[data-d88-wh='cancel']{top:384px!important}",
/* 定價窗確定/取消放大後重排 */
"[data-dfm88='setcargo']{height:350px!important}",
"[data-d88-cargo='ok']{top:192px!important}",
"[data-d88-cargo='cancel']{top:266px!important}",
/* ---- 編輯器 layoutBar ---- */
"#layoutBar{max-height:62dvh!important;overflow:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}",
"#layoutBar input,#layoutBar select{font-size:16px!important;min-height:44px}",
"}"
].join("\n");
var style=document.createElement("style");
style.id="v179-portrait-style";
style.textContent=css;
document.head.appendChild(style);

/* 商店/城市分頁鈕（適配追加）：用既有 __mdi166.switchTo，不改原版切換規則 */
var tabs=document.createElement("nav");
tabs.className="v179-tabs";
tabs.style.display="none"; /* 非豎版預設隱藏，豎版 CSS 以 !important 顯示 */
tabs.setAttribute("aria-label","商店與城市切換（豎版適配）");
tabs.innerHTML='<button type="button" data-v179-tab="store" aria-pressed="true">商店</button>'+
               '<button type="button" data-v179-tab="city" aria-pressed="false">城市</button>';
tabs.addEventListener("click",function(e){
  var b=e.target&&e.target.closest?e.target.closest("[data-v179-tab]"):null;
  if(!b)return;
  try{if(window.__mdi166&&window.__mdi166.switchTo)window.__mdi166.switchTo(b.dataset.v179Tab);}catch(err){}
  sync();
});
document.body.appendChild(tabs);

var mq=window.matchMedia(MQ);
var timer=null,logOpenedByUs=false;
var _tabBtns182=null,_logCard182=null;
function sync(){
  if(document.visibilityState==="hidden")return;/*v182輪詢閘門*/
  var play=false,mode=null;
  try{play=!!(typeof G!=="undefined"&&G&&G.phase==="play"&&Array.isArray(G.stores)&&G.stores.length);}catch(e){}
  try{mode=(typeof viewMode!=="undefined")?viewMode:null;}catch(e){}
  if(document.body.classList.contains("v179-play")!==play)document.body.classList.toggle("v179-play",play);
  if(!_tabBtns182)_tabBtns182=Array.prototype.slice.call(tabs.querySelectorAll("[data-v179-tab]"));
  _tabBtns182.forEach(function(b){
    var _v=String(b.dataset.v179Tab===mode);
    if(b.getAttribute("aria-pressed")!==_v)b.setAttribute("aria-pressed",_v);
  });
  if(play){
    if(!_logCard182||!_logCard182.isConnected)_logCard182=document.querySelector(".logCard");
    var log=_logCard182;
    if(log&&!log.open){log.open=true;logOpenedByUs=true;}
  }
}
function enable(){
  document.body.classList.add("v179-on");
  sync();
  if(!timer)timer=setInterval(sync,700); /* 節流同步，非每幀 */
}
function disable(){
  document.body.classList.remove("v179-on","v179-play");
  if(timer){clearInterval(timer);timer=null;}
  if(logOpenedByUs){
    var log=document.querySelector(".logCard");
    if(log)log.open=false;
    logOpenedByUs=false;
  }
}
function apply(){if(mq.matches)enable();else disable();}
if(mq.addEventListener)mq.addEventListener("change",apply);
else if(mq.addListener)mq.addListener(apply);
window.addEventListener("orientationchange",function(){setTimeout(apply,60);});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",apply);
else apply();
window.__v179Portrait={mq:MQ,isOn:function(){return document.body.classList.contains("v179-on");}};
})();
