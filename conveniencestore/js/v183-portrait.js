/* v183 手機豎版逐窗修正（HTML 適配，非原版規則）
   回應張書維真機截圖：豎版「選擇要經營的商店」預覽圖嚴重拉伸、視窗裁切、
   底部露出標題畫面、下半灰空；要求豎版每一個視窗檢查、有問題直接修正。
   隔離原則：所有 CSS 包在 @media (orientation:portrait) and (max-width:600px)；
   JS 以 matchMedia 同條件啟停。桌機與橫版不套用、不新增每幀工作。
   只改排版：視窗內容/分類/操作順序/按鈕全照原版，不融合、不刪按鈕。 */
(function(){
"use strict";
var MQ="(orientation:portrait) and (max-width:600px)";
var css=[
"@media "+MQ+"{",
/* ===== 開局：選擇要經營的商店 =====
   根因：v179 豎版 .choice{width:100%!important} 誤套絕對定位的 .choice-desc，
   每欄說明圖被撐成整窗寬（390px）橫向拉伸。豎版改 2x2 排版（原四欄順序不變，
   左上→右上→左下→右下），logo 在上、說明圖在下，圖片 object-fit:contain 等比不拉伸。 */
"body.v135-setup-mode .cs-win{top:96px!important;max-height:calc(100dvh - 120px)!important}",
"body.v135-setup-mode:has(.cs-win) #stageWrap,body.v135-setup-mode:has(.cs-win) #mdiFloat,body.v135-setup-mode:has(.cs-win) #mdiFloatInactive{visibility:hidden!important}",
".form-choice-store{width:100vw!important;max-width:100vw!important;zoom:1!important}",
".choice-store-stage{aspect-ratio:auto!important;height:calc(100dvh - 348px)!important;min-height:430px!important}",
".choice-store-stage .choice-desc{width:42%!important;height:calc(50% - 118px)!important;min-height:0!important}",
".choice-store-stage .choice-desc[data-col='0']{left:4%!important;top:112px!important}",
".choice-store-stage .choice-desc[data-col='1']{left:54%!important;top:112px!important}",
".choice-store-stage .choice-desc[data-col='2']{left:4%!important;top:calc(50% + 112px)!important}",
".choice-store-stage .choice-desc[data-col='3']{left:54%!important;top:calc(50% + 112px)!important}",
".choice-store-stage .choice-desc[data-col='4']{display:none!important}",
".choice-store-stage .choice-desc-img{left:0!important;top:0!important;width:100%!important;height:100%!important;object-fit:contain!important}",
".choice-store-stage .choice-chain-img{width:88px!important;height:88px!important}",
".choice-store-stage .choice-chain-img[data-dfm-pos^='Image1 ']{left:calc(25% - 44px)!important;top:14px!important}",
".choice-store-stage .choice-chain-img[data-dfm-pos^='Image2 ']{left:calc(75% - 44px)!important;top:14px!important}",
".choice-store-stage .choice-chain-img[data-dfm-pos^='Image3 ']{left:calc(25% - 44px)!important;top:calc(50% + 14px)!important}",
".choice-store-stage .choice-chain-img[data-dfm-pos^='Image4 ']{left:calc(75% - 44px)!important;top:calc(50% + 14px)!important}",
".choice-store-stage .choice-bevel{width:44%!important;height:calc(50% - 114px)!important}",
".choice-store-stage .choice-bevel[data-dfm-pos^='Bevel1 ']{left:3%!important;top:110px!important}",
".choice-store-stage .choice-bevel[data-dfm-pos^='Bevel2 ']{left:53%!important;top:110px!important}",
".choice-store-stage .choice-bevel[data-dfm-pos^='Bevel3 ']{left:3%!important;top:calc(50% + 110px)!important}",
".choice-store-stage .choice-bevel[data-dfm-pos^='Bevel4 ']{left:53%!important;top:calc(50% + 110px)!important}",
".choice-store-stage .choice-bevel[data-dfm-pos^='Bevel5 ']{display:none!important}",
/* 底圖磚改由 JS 以原圖平鋪（等比），磚元素隱藏避免縱向拉伸 */
".choice-store-stage.v183-bg .choice-store-bg-tile{display:none!important}",
/* 開局適配控制列（難度/地圖/返回/快速開店/載入素材）：豎版顯示大按鈕，填滿下半不灰空 */
".form-choice-store>.small{display:flex!important;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 8px 4px;font-size:15px}",
".form-choice-store>.small button{min-height:48px!important;font-size:16px!important;padding:0 14px!important}",
".form-choice-store>.small select{min-height:48px!important;font-size:16px!important}",
".setup-steps{font-size:15px!important;padding:8px!important;line-height:1.7!important}",
/* ===== 共通：選單列/工具列（盤點 B C1/C2） ===== */
"#menubar>button{height:44px!important;min-height:44px!important;line-height:42px!important;padding:0 7px!important;font-size:14.5px!important}",
"#menubar>button.dead-menu{padding:0 5px!important}",
"#d90MdiBar [data-d91-promo]{background-size:contain!important}",
"#d90MdiBar [data-d91-pause] img{object-fit:contain!important}",
/* ===== 主畫面雙窗（盤點 B 01/02） ===== */
".v181-sb-btn{width:42px!important;height:42px!important}",
".v181-sb-row{gap:3px!important}",
".v181-sb-income{font-size:14px!important;gap:4px!important}",
".v181-sb-income b{min-width:74px!important;padding:5px 6px!important;font-size:15px!important}",
".v181-sb-atk{width:36px!important;height:36px!important;background-color:rgba(255,248,230,.92)!important;border-radius:50%!important}",
".mdi-float-title .mdi-float-min,.mdi-float-title .mdi-float-max,.mdi-float-title .v174-close{width:38px!important;min-width:38px!important;height:44px!important;min-height:44px!important}",
"body.v181-city:not(.v135-setup-mode) #mdiFloat{height:calc((100dvh - 164px)*0.46)!important}",
"body.v181-city:not(.v135-setup-mode) #mdiFloatInactive{top:calc(140px + (100dvh - 164px)*0.46)!important;height:calc((100dvh - 164px)*0.54)!important}",
"#mdiFloatInactive svg [data-tool-id],#mdiFloatInactive svg [data-attack],#mdiFloatInactive svg [data-v177-income],#mdiFloatInactive svg [data-v177-rep]{display:none!important}",
/* ===== 功能窗共通（盤點 B C3/C4/C5） ===== */
"body:has(.cs-win) #btnQuickTest,body:has(#overlay[style*='flex']) #btnQuickTest{width:104px!important;min-width:104px!important;height:44px!important;min-height:44px!important;font-size:14px!important;opacity:.92}",
".dfm88-openbar{display:flex!important;flex-wrap:wrap;gap:6px;padding:6px 2px}",
".dfm88-openbar button{min-height:48px!important;padding:4px 10px 4px 42px!important;background-repeat:no-repeat!important;background-position:6px center!important;background-size:30px 30px!important;text-align:left}",
/* ===== 進貨定價：解除巢狀捲動，單一捲動區（盤點 B 04） ===== */
".v158-body .form-warehouse,.v158-body .form-setcargo{max-height:none!important;overflow:visible!important}",
"#stockGrid{max-height:none!important;overflow:visible!important}",
/* ===== 倉庫窗（盤點 B 05） ===== */
"#overlay{background:#ababab!important}",
".dfm88-canvas [data-d88-wh='ok']::after,.dfm88-canvas [data-d88-wh='cancel']::after{content:none!important}",
".dfm88-canvas [data-d88-wh='ok'],.dfm88-canvas [data-d88-wh='cancel']{background-size:74px 74px!important;background-position:center center!important}",
"#d88WhQty{height:44px!important;top:34px!important}",
"#d88WhTrack{top:38px!important;height:36px!important}",
"[data-dfm88='warehouse'] .dfm88-fld{font-size:16px!important}",
"[data-dfm88='warehouse'] .dfm88-translab{white-space:nowrap!important}",
/* ===== 窄鈕文字裁切（盤點 B 07/08） ===== */
"#adConfirm,#btnAttackGo{min-width:68px!important;width:auto!important;padding:0 12px!important;white-space:nowrap!important}",
/* ===== 財務表格/圖表不橫捲（盤點 B 09） ===== */
".v158-body table{width:100%!important;max-width:100%!important;table-layout:fixed!important}",
".v158-body td,.v158-body th{overflow-wrap:anywhere!important}",
".v158-body [data-v167-scroll]{overflow-x:hidden!important;max-width:100%!important}",
".v158-body svg{max-width:100%!important}",
/* ===== 營運統計卡 2x2、按鈕不蓋文字（盤點 B 03） ===== */
".v158-body .statCards,.v158-body .stats-grid{display:grid!important;grid-template-columns:1fr 1fr!important;gap:8px!important}",
/* ===== 開局：比大小囉（同 .choice 寬度誤套根因） ===== */
"#choiceStoreTypeBox{width:100vw!important;max-width:100vw!important;zoom:1!important}",
".cst-img{width:29.5%!important;min-height:0!important}",
".cst-img img{width:100%!important;height:100%!important;object-fit:contain!important}",
/* ===== 專家/事件 overlay 窗：滿寬貼頂不縮小靠左 ===== */
"#overlayBox{left:0!important;right:0!important;width:100vw!important;max-width:100vw!important}",
"#overlayBox .dfm89-wrap,#overlayBox .dfm94-wrap{margin:0 auto!important}",
/* ===== 開店步驟/商店編輯器（開局配置） ===== */
".cs-win[data-win='TStep']{width:100vw!important;max-width:100vw!important}",
".cs-win[data-win='TStep'] button{min-height:44px!important;white-space:nowrap!important}",
"#layoutBar{width:100vw!important;max-width:100vw!important;max-height:calc(100dvh - 164px)!important;overflow:auto!important}",
"#layoutBar button{min-height:44px!important}",
/* ===== DFM 圖鈕不重疊（盤點 C 根因1：v181 放大 76px 套絕對座標） ===== */
".dfm88-canvas .dfm88-imgbtn{width:46px!important;height:46px!important;transform:translate(-3px,-3px)!important}",
"[data-dfm88] .dfm88-imgbtn{width:46px!important;height:46px!important;background-size:40px 40px!important}",
".dfm88-canvas [data-d88-wh]{width:88px!important;height:96px!important;transform:none!important}",
/* 原始大小 zoom 鈕不遮狀態列 */
".dfm-zoom-bar{position:fixed!important;left:8px!important;bottom:calc(28px + env(safe-area-inset-bottom,0px))!important;z-index:66!important}",
".dfm-zoom-btn{min-height:44px!important;padding:0 14px!important;font-size:15px!important}",
/* 都市計劃專家浮窗縮小不蓋買地鈕（盤點 A3） */
".city-guide-opening{width:min(258px,92vw)!important;bottom:calc(88px + env(safe-area-inset-bottom,0px))!important}",
/* 對話/橫幅圖等比不拉伸（盤點 A5/C-F/G） */
".checkset-stage img,#overlayBox img{object-fit:contain!important}",
/* 系統選單列高（盤點 C-A） */
"[role='menu']{min-width:180px!important;font-size:16px!important}",
"[role='menu'] button{min-height:44px!important}",
/* 應徵者換人鈕/radio（盤點 C-H） */
".cs-win button[aria-label*='上一'],.cs-win button[aria-label*='下一']{min-width:44px!important;min-height:44px!important}",
".cs-win input[type=radio]{width:26px!important;height:26px!important}",
/* 編輯器配置模式：控制列底欄可見可捲（盤點 C-E/A6） */
"body.v131-layout-mode #layoutBar{display:block!important;visibility:visible!important;position:fixed!important;left:0!important;right:0!important;bottom:24px!important;width:100vw!important;max-width:100vw!important;max-height:48dvh!important;overflow:auto!important;z-index:55!important;background:#d4d0c8!important}",
"body.v131-layout-mode #layoutBar .sedit-stage{min-height:280px!important}",
"#layoutBar .se-size{min-height:44px!important;min-width:44px!important}",
/* 開店步驟窗不整片蓋編輯器（盤點 A6/A7） */
".cs-win[data-win='TStep']{top:96px!important;max-height:42dvh!important;overflow:auto!important}",
/* 倉庫數量欄不被欄位列壓住 */
"#d88WhQty{height:40px!important;top:30px!important;width:74px!important;font-size:20px!important;padding:0 6px!important;box-sizing:border-box!important}",
"#d88WhTrack{top:32px!important;height:36px!important;left:90px!important;width:86px!important}",
"}"

].join("\n");
var style=document.createElement("style");
style.id="v183-portrait-style";
style.textContent=css;
document.head.appendChild(style);

/* 選商店底圖：原圖為 13x8 圖格 sprite（每格 80px），豎版 stage 變高後
   原磚元素會縱向拉伸；改以同一原圖 background 平鋪等比呈現。 */
function fixChoiceBg(){
  var stage=document.querySelector(".choice-store-stage");
  if(!stage||stage.classList.contains("v183-bg"))return;
  var img=stage.querySelector(".choice-store-bg-tile>img");
  var idx=parseInt(stage.getAttribute("data-choice-bg"),10);
  if(!img||isNaN(idx))return;
  var src=img.getAttribute("src");if(!src)return;
  var cell=Math.max(24,Math.round(stage.clientWidth/8));
  stage.style.backgroundImage='url("'+src.replace(/"/g,'%22')+'")';
  stage.style.backgroundSize=(cell*13)+"px "+(cell*8)+"px";
  stage.style.backgroundPosition=(-(idx-64)*cell)+"px 0";
  stage.style.backgroundRepeat="repeat";
  stage.classList.add("v183-bg");
}
/* 子視窗開啟列補原版 icon（張書維：按鈕要有原版 icon）：表單→csbtn 素材對映，
   取自既有工具列/店內工具列/專家窗已用編號（v181 設計說明），無對映者不硬加。 */
var OPEN_ICON={mancontrol:20,mediapro:34,moneycontrol:36,warehouse:107,setcargo:14,
 "89:TEmploy_StoreMan":16,"89:TManTraning":12,"89:TSellCheck":22,"89:TCityGuide":26,
 "89:TStretchForm":24,"89:TStoreList":30,"89:TSEditProSpeech":111,"89:TSAccess":113,
 "89:TShowCargoState":30,"89:TMediaProSpeech":34,"89:TMoneyProSpeech":36,
 "89:TSellProTalk":22,"89:TManControlSpeech":20,"89:TSpecialStoreMan":20,
 "89:TMealProSpeech":20,"89:TTraningCheck":12};
function fixOpenbarIcons(){
  document.querySelectorAll("[data-dfm88-open]:not([data-v183icon])").forEach(function(b){
    var idx=OPEN_ICON[b.getAttribute("data-dfm88-open")];
    if(idx===undefined){b.dataset.v183icon="none";b.style.paddingLeft="10px";return;}
    var src=null;
    try{if(typeof origSrc==="function")src=origSrc("btn",idx);}catch(e){}
    if(!src)return; /* 素材未載入下次再試 */
    b.style.setProperty("background-image",'url("'+String(src).replace(/"/g,'%22')+'")',"important");
    b.dataset.v183icon=String(idx);
  });
}
var mq=window.matchMedia(MQ);
var timer=null;
/* DFM 表單 zoom 上下限（盤點 A/C 系統性）：寬表單不縮到字不可讀（下限 0.75，
   超出寬度在 overlay 內橫捲），窄表單不放大到比例怪（上限 1.3）。
   倉庫窗有專屬排版不套下限；選商店/比大小已 CSS zoom:1。 */
function clampFormZoom(){
  var box=document.getElementById("overlayBox");
  if(!box)return;
  box.querySelectorAll(":scope > .dfm94-wrap, :scope > .dfm94-box, :scope > [data-dfm-client]").forEach(function(root){
    if(root.querySelector("[data-dfm88='warehouse']"))return;
    var z=parseFloat(root.style.zoom);
    if(!isFinite(z)||z<=0)return;
    if(z<0.75)root.style.zoom="0.75";
    else if(z>1.3)root.style.zoom="1.3";
  });
}
function sync(){
  if(document.visibilityState==="hidden")return;
  try{fixChoiceBg();}catch(e){}
  try{fixOpenbarIcons();}catch(e){}
  try{clampFormZoom();}catch(e){}
}
function enable(){
  document.body.classList.add("v183-on");
  sync();
  if(!timer)timer=setInterval(sync,700);
}
function disable(){
  document.body.classList.remove("v183-on");
  if(timer){clearInterval(timer);timer=null;}
}
function apply(){if(mq.matches)enable();else disable();}
if(mq.addEventListener)mq.addEventListener("change",apply);
else if(mq.addListener)mq.addListener(apply);
window.addEventListener("orientationchange",function(){setTimeout(apply,60);});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",apply);
else apply();
window.__v183Portrait={mq:MQ,isOn:function(){return document.body.classList.contains("v183-on");}};
})();
