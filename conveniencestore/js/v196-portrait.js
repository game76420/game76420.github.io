/* v196 手機豎版全窗合理化第二輪（張書維指示：所有豎版視窗改到合理、走完開店流程、不合理直接修）。
   只在豎版手機生效（media portrait + max-width600），桌機/橫版不套用、不改玩法/數值/視窗分類/操作順序/按鈕數量。
   v195 後實玩仍見：功能窗入口列第四顆被切（v186 flex 84px 橫捲蓋過 v195 grid）、無 icon 鈕留空白、
   倉庫六鈕 icon 重複與文字重疊、專家/配置存取 overlay 表單縮到 0.59 字不可讀（v195 只處理 cs-win 路徑）、
   開店步驟窗置中蓋住內容、日期小標籤疊窗標題、欄位標籤 pill 切字、主畫面/編輯器大片空白、選單列右邊被切。
   本層逐項修正；入口列 icon 沿用既有專家對映（v183 OPEN_ICON 同族延伸），無對映者文字置中不留白，不自創規則。 */
(function(){
"use strict";
var MQ="(orientation:portrait) and (max-width:600px)";
var P="html.v184-p body ";
var B=P+"#winLayer .v158-body";
var css=[
"@media "+MQ+"{",
/* ===== 頂部選單列：四選單＋快速完整露出、不被切 ===== */
"html.v184-p.v184-game body #menubar{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;scrollbar-width:none!important}",
P+"#menubar::-webkit-scrollbar{display:none!important}",
P+"#menubar>button{flex:0 0 auto!important;height:38px!important;min-height:38px!important;padding:0 7px!important;font-size:13.5px!important;white-space:nowrap!important}",
/* 日期小標籤不疊視窗標題：有功能窗/彈窗時隱藏 */
"html.v184-p:has(#winLayer>.cs-win) #d90MdiStatus,html.v184-p:has(#overlay[style*='flex']) #d90MdiStatus{display:none!important}",
/* ===== 主畫面/標題/城市：舞台放大減少大片空白（等比、左右微裁） ===== */
P+"#stageWrap{width:116vw!important;margin-left:-8vw!important;max-width:none!important}",
P+"#layout #stageWrap #stage{width:100%!important;height:auto!important;max-width:none!important}",
"html.v184-p:not(.v184-game) body #stageWrap{margin-top:7dvh!important}",
"html.v186-edit.v184-p body #stageWrap{width:126vw!important;margin-left:-13vw!important;margin-top:0!important}",
/* ===== 開店步驟窗：靠右停靠縮小，不再置中蓋住倉庫/編輯器 ===== */
P+"#winLayer>.cs-win[data-win='TStep']{pointer-events:none!important}",
P+"#winLayer>.cs-win[data-win='TStep']>.dfm94-box{pointer-events:auto!important;margin-left:auto!important;margin-right:4px!important;zoom:.68!important}",
P+"#winLayer>.cs-win[data-win='TStep'] [role=list] :is(button,[role=listitem]){min-height:30px!important;height:30px!important;line-height:30px!important;font-size:14px!important}",
/* ===== 功能窗入口列：格狀完整露出（蓋過 v186 flex 橫捲）、無 icon 不留白 ===== */
B+" .dfm88-openbar{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:6px!important;padding:6px!important;overflow:visible!important;max-height:none!important}",
B+" .dfm88-openbar>button{flex:none!important;width:100%!important;min-width:0!important;height:60px!important;min-height:60px!important;padding:31px 2px 3px!important;font-size:12px!important;line-height:14px!important;white-space:normal!important;word-break:break-all!important;overflow:hidden!important;text-align:center!important;background-size:25px 25px!important;background-position:center 4px!important;background-repeat:no-repeat!important}",
B+" .dfm88-openbar>button[data-v183icon=none]{padding:6px 3px!important;background-image:none!important;display:flex!important;align-items:center!important;justify-content:center!important}",
B+" .dfm88-openbar:has([data-dfm88-open$='TChoiceStoreType']){grid-template-columns:repeat(5,minmax(0,1fr))!important}",
B+" .dfm88-openbar:has([data-dfm88-open$='TChoiceStoreType'])>button{height:56px!important;min-height:56px!important;padding-top:28px!important;font-size:11px!important;background-size:21px 21px!important}",
B+" .dfm88-openbar:has([data-dfm88-open$='TChoiceStoreType'])>button[data-v183icon=none]{padding:5px 2px!important}",
/* ===== 欄位標籤 pill 不切字、數值不拆行 ===== */
B+" .fld{width:auto!important;min-width:0!important;height:auto!important;min-height:26px!important;padding:3px 9px!important;white-space:nowrap!important;line-height:1.35!important;font-size:13.5px!important;overflow:visible!important}",
B+" .card{min-height:0!important}",
B+" table td{word-break:break-word!important}",
B+" .kpi .v{white-space:nowrap!important}",
/* 連鎖排名卡：logo 不巨大、文字滿寬 */
B+" table.form-branch td img{max-width:112px!important;max-height:96px!important;width:auto!important;height:auto!important;object-fit:contain!important}",
B+" table.form-branch tr:not(:first-child){display:block!important}",
B+" table.form-branch tr:not(:first-child)>td{display:block!important;width:100%!important;height:auto!important;text-align:left!important}",
B+" table.form-branch td:nth-child(3){grid-column:1/-1!important}",
/* 進貨定價商品卡：% 不孤行、商品名不疊、輸入框合理 */
B+" table.form-stock tr:not(:first-child)>td:nth-child(4) input,"+B+" table.form-stock tr:not(:first-child)>td:nth-child(5) input{width:calc(100% - 26px)!important;display:inline-block!important;vertical-align:middle!important}",
B+" table.form-stock td:nth-child(1) button{position:static!important;min-height:40px!important}",
B+" .stock-jump button{white-space:normal!important;line-height:1.3!important;height:auto!important;padding:8px 4px!important}",
/* ===== 倉庫/定價按鈕：單一原版 icon＋文字並排不重疊 ===== */
P+"[data-dfm88='warehouse'] [data-d88-wh],"+P+"[data-dfm88='setcargo'] .dfm88-imgbtn{background-image:none!important;background-size:0 0!important}",
P+"[data-dfm88='warehouse'] [data-d88-wh] img,"+P+"[data-dfm88='setcargo'] .dfm88-imgbtn img{position:static!important;transform:none!important;width:28px!important;height:28px!important;flex:none!important}",
P+"[data-dfm88='warehouse'] [data-d88-wh]::after,"+P+"[data-dfm88='setcargo'] .dfm88-imgbtn::after{position:static!important;transform:none!important;white-space:nowrap!important}",
/* 定價清單標題列不切右欄 */
P+"[data-dfm88='setcargo'] .v158-colhead,"+P+"[data-dfm88='warehouse'] .v158-colhead{font-size:12px!important;overflow:hidden!important}",
/* ===== overlay 表單（專家/配置存取/確定要蓋嗎/專家建議）：貼齊上方、寬表單放大可捲 ===== */
P+"#overlay{align-items:flex-start!important;padding-top:52px!important}",
P+"#overlay.v196-center{padding-top:15dvh!important}",
P+"#overlayBox{width:96vw!important;max-width:96vw!important;max-height:calc(100dvh - 176px)!important;overflow:auto!important;margin-left:auto!important;margin-right:auto!important}",
P+"#overlayBox>.dfm94-wrap,"+P+"#overlayBox>.dfm94-box,"+P+"#overlayBox>[data-dfm-client]{max-width:none!important}",
P+"#overlayBox>.v196-wide{zoom:.8!important}",
P+"#overlayBox>.v196-narrow{zoom:var(--v196z,1)!important}",
P+"#overlayBox>.v196-whcg{zoom:1!important}",
P+".dfm-zoom-bar{position:fixed!important;left:8px!important;right:auto!important;bottom:calc(112px + env(safe-area-inset-bottom,0px))!important;top:auto!important;z-index:60!important}",
P+".dfm-zoom-btn{min-height:40px!important;min-width:64px!important;font-size:14px!important;padding:6px 10px!important}",
P+"#overlayBox button{min-height:44px!important}",
P+"#overlayBox .dfm88-imgbtn{min-width:44px!important}",
/* 確定要蓋嗎/專家建議泡泡文字放大可讀 */
P+"#overlayBox .checkset-stage{width:100%!important}",
P+".v152-speech{font-size:15px!important;line-height:1.55!important}",
P+".v152-speech p{line-height:1.5!important;max-height:none!important}",
/* ===== 開局：選商店底部鈕、選地、比大小 ===== */
P+".choice-store-actions button,"+P+"#btnBuyLand,"+P+"#btnBackStep0{min-height:50px!important;font-size:16px!important}",
P+"#winLayer>.cs-win:has([data-size]){max-height:calc(100dvh - 140px)!important;overflow-y:auto!important}",
P+"#winLayer>.cs-win:has([data-size]) .dfm94-box{height:auto!important;min-height:0!important}",
P+"#choiceStoreTypeBox .cst-stage{height:auto!important;aspect-ratio:545/253!important;height:181px!important;min-height:0!important}",
P+"#choiceStoreTypeBox{height:auto!important}",
P+".city-guide-opening{width:94vw!important;left:3vw!important;right:auto!important}",
P+"#winLayer>.cs-win[data-win='TStretchForm']>.dfm94-box{zoom:.72!important;margin-left:auto!important;margin-right:4px!important}",
/* 編輯器設備清單列高合理 */
P+"#layoutBar .sedit-stage>[data-r='10'] *{line-height:36px!important}",
P+"#layoutBar button{min-height:44px!important}",
/* 快速測試鈕不被底部導覽遮（標題畫面） */
P+"#btnQuickTest{bottom:calc(18px + env(safe-area-inset-bottom,0px))!important}",
"html.v184-p.v184-game body #btnQuickTest{bottom:calc(116px + env(safe-area-inset-bottom,0px))!important}",
"}"
].join("\n");
var st=document.createElement("style");st.id="v196-portrait-style";st.textContent=css;document.head.appendChild(st);

/* 入口列 icon 補齊：沿用 v183 既有專家對映同族延伸；無對映標 none（文字置中） */
var OPEN_ICON={mancontrol:20,mediapro:34,moneycontrol:36,warehouse:107,setcargo:14,
 "89:TEmploy_StoreMan":16,"89:TManTraning":12,"89:TSellCheck":22,"89:TCityGuide":26,
 "89:TStretchForm":24,"89:TStoreList":30,"89:TSEditProSpeech":111,"89:TSAccess":113,
 "89:TShowCargoState":30,"89:TMediaProSpeech":34,"89:TMoneyProSpeech":36,
 "89:TSellProTalk":22,"89:TManControlSpeech":20,"89:TSpecialStoreMan":20,
 "89:TMealProSpeech":20,"89:TTraningCheck":12,"89:TDetectProSpeech":22,"89:TShowStoreManData":20,"89:TShowManData":20,
 "89:TMoneyUp":36,"89:TTranMan":20,"89:TSEdit":113,"attack":22,"89:TAttackActive":22,
 "89:TEnemyDead":22,"89:TCCS":22,"89:TComplainForm":22,"89:TAttackMessage":34};
function fixIcons(){
  document.querySelectorAll("[data-dfm88-open]:not([data-v183icon])").forEach(function(b){
    var idx=OPEN_ICON[b.getAttribute("data-dfm88-open")];
    if(idx===undefined)return; /* 交給 v183 標 none 或下次 */
    var src=null;
    try{if(typeof origSrc==="function")src=origSrc("btn",idx);}catch(e){}
    if(!src)return;
    b.style.setProperty("background-image",'url("'+String(src).replace(/"/g,'%22')+'")',"important");
    b.dataset.v183icon=String(idx);
  });
}
/* 倉庫/定價按鈕 icon 去重（v195 插入與原渲染各一張時只留第一張） */
function dedupeBtnImgs(){
  document.querySelectorAll("[data-dfm88='warehouse'] [data-d88-wh],[data-dfm88='setcargo'] .dfm88-imgbtn").forEach(function(b){
    var imgs=b.querySelectorAll("img");
    for(var i=1;i<imgs.length;i++)imgs[i].remove();
    if(b.style.getPropertyValue("background-image")!=="none")
      b.style.setProperty("background-image","none","important");
  });
}
/* overlay 寬表單放大可捲（專家 DFM/配置存取），窄表單放大填滿；離開豎版還原原 zoom */
function fitOverlay(){
  var portrait=matchMedia(MQ).matches;
  var box=document.getElementById("overlayBox");
  if(!box)return;
  box.querySelectorAll(":scope > .dfm94-wrap, :scope > .dfm94-box, :scope > [data-dfm-client]").forEach(function(root){
    if(root.querySelector("[data-dfm88='warehouse'],[data-dfm88='setcargo']")){
      if(portrait)root.classList.add("v196-whcg");else root.classList.remove("v196-whcg");
      return;
    }
    if(!portrait){root.classList.remove("v196-wide","v196-narrow");return;}
    var cur=parseFloat(root.style.zoom);
    if(root.dataset.v196orig===undefined){
      if(!isFinite(cur)||cur<=0)return;
      root.dataset.v196orig=String(cur);
    }
    var orig=parseFloat(root.dataset.v196orig);
    if(isFinite(cur)&&cur>0&&cur<orig){orig=cur;root.dataset.v196orig=String(cur);}
    var formW=root.scrollWidth>0&&orig>0?root.scrollWidth:0;
    /* scrollWidth 為未縮放寬；以 client 屬性優先 */
    var dc=root.getAttribute("data-dfm-client");
    if(dc&&/^\d+x\d+$/.test(dc))formW=parseInt(dc,10);
    if(!formW)return;
    var target=formW>430?0.92:Math.min(1.18,(innerWidth*0.96)/formW);
    var ov=document.getElementById("overlay");
    if(ov)ov.classList.toggle("v196-center",formW<=430);
    if(formW>430){root.classList.add("v196-wide");root.classList.remove("v196-narrow");}
    else{root.classList.add("v196-narrow");root.classList.remove("v196-wide");
      root.style.setProperty("--v196z",target.toFixed(3));}
  });
}
function capWinZoom(){
  if(!matchMedia(MQ).matches)return;
  document.querySelectorAll("#winLayer>.cs-win>[data-d94-outer]").forEach(function(e){
    var z=parseFloat(e.style.zoom);
    if(e.querySelector("[data-dfm88='warehouse'],[data-dfm88='setcargo']")){
      if(z!==1)e.style.setProperty("zoom","1","important");
    }else if(isFinite(z)&&z>1.5)e.style.setProperty("zoom","1.5","important");
  });
}
function fixSizePanel(){
  if(!matchMedia(MQ).matches||!document.querySelector("[data-size]"))return;
  var b=document.getElementById("btnBuyLand");if(!b)return;
  var e=b;
  for(var i=0;i<4&&e.parentElement;i++){e=e.parentElement;
    if(e.getBoundingClientRect().width>=innerWidth-24){
      if(e.style.paddingTop!=="20px")e.style.setProperty("padding-top","20px","important");
      break;
    }}
}
function sync(){
  if(document.visibilityState==="hidden")return;
  try{fixIcons();}catch(e){}
  try{dedupeBtnImgs();}catch(e){}
  try{fitOverlay();}catch(e){}
  try{capWinZoom();}catch(e){}
  try{fixSizePanel();}catch(e){}
}
setInterval(sync,250);
sync();
})();
