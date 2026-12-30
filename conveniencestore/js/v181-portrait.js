/* v181 手機豎版排版（照張書維拍板設計圖 v4 修訂版；HTML 適配，非原版規則）
   隔離原則：所有 CSS 包在 @media (orientation:portrait) and (max-width:600px)；
   JS 以 matchMedia 同條件啟停，離開豎版還原（移除 class、清除 icon 背景、還原店內工具列座標、停 interval）。
   桌機與橫版不套用任何樣式、不新增每幀工作（僅 700ms 同步 icon/工具列排版）。
   只改排版：視窗分類/開啟方式/操作順序/按鈕全照原版，不融合、不刪按鈕、icon 用原版 csbtn 素材。 */
(function(){
"use strict";
var MQ="(orientation:portrait) and (max-width:600px)";
var TOP=140; /* 選單列44 + 主工具列96 */
var css=[
".v181-storebar{display:none}", /* 桌機/橫版不顯示豎版店內工具列（原 display:none 只在豎版 media 內，桌機漏出） */
"@media "+MQ+"{",
/* ---- 選單列：原順序橫捲（系統/店面買賣/視窗/說明/營運/進貨定價/人事/宣傳/分店對手/財務/經典主畫面），
        速度/儲存/載入/新的地圖/顯示心情泡泡等既有鈕排在經典主畫面之後捲動可達，不刪鈕 ---- */
"#menubar{height:44px!important;min-height:44px!important;background:linear-gradient(180deg,#fdf6e3,#f0e2c4)!important;border-bottom:1px solid #c9b98f!important;gap:6px!important;padding:0 4px!important;align-items:center!important}",
"#menubar>button{height:38px!important;min-height:38px!important;line-height:36px!important;font-size:15.5px!important;padding:0 10px!important;color:#333!important}",
"#menubar>button.dead-menu{background:transparent!important;border:0!important;box-shadow:none!important;border-radius:8px!important}",
"#menubar>button:not(.dead-menu){background:linear-gradient(180deg,#fffaf0,#e9dcbc)!important;border:1px solid #b8a888!important;border-radius:10px!important;box-shadow:inset 0 1px 0 #fff,inset 0 -2px 3px rgba(120,90,40,.35),0 1px 2px rgba(0,0,0,.22)!important}",
"#menubar>button[data-v158-open='ops']{order:5}#menubar>button[data-v158-open='stock']{order:6}",
"#menubar>button[data-v158-open='staff']{order:7}#menubar>button[data-v158-open='ads']{order:8}",
"#menubar>button[data-v158-open='branch']{order:9}#menubar>button[data-v158-open='fin']{order:10}",
"#menubar>button#btnMdi90{order:11}",
"#menubar>button[data-speed],#menubar>button#btnSave,#menubar>button#btnLoad,#menubar>button#btnNew,#menubar>button#btnMood{order:12}",
"#menubar::after{content:'›';position:sticky;right:0;flex:0 0 auto;order:99;font-size:22px;line-height:44px;padding:0 2px 0 10px;color:#8a7648;background:linear-gradient(90deg,rgba(240,226,196,0),#f0e2c4 45%)}",
/* ---- 主工具列：兩列。第一列原版 8 顆 icon 放大 44px；第二列暫停＋金額 icon＋總金額欄＋宣傳狀態 6 格 ---- */
"#d90MdiBar{height:96px!important;overflow:hidden!important;background:#0080c0!important}",
"#d90MdiInner{width:100%!important;height:96px!important}",
"#d90MdiBar [data-d90-icon]{width:44px!important;height:44px!important;top:4px!important;background-repeat:no-repeat!important;background-position:center!important;background-size:contain!important;border-radius:8px!important}",
"#d90MdiBar [data-d90-icon='城市縮小圖']{left:2px!important}",
"#d90MdiBar [data-d90-icon='城市鳥瞰圖']{left:50px!important}",
"#d90MdiBar [data-d90-icon='商店清單']{left:98px!important}",
"#d90MdiBar [data-d90-icon='市場調查專家']{left:146px!important}",
"#d90MdiBar [data-d90-icon='人事專家']{left:194px!important}",
"#d90MdiBar [data-d90-icon='會計專家']{left:242px!important}",
"#d90MdiBar [data-d90-icon='傳播媒體專家']{left:290px!important}",
"#d90MdiBar [data-d90-icon='離開遊戲']{left:338px!important}",
"#d90MdiBar [data-d91-pause]{left:4px!important;top:54px!important;width:62px!important;height:36px!important}",
"#d90MdiBar [data-d91-pause] img{width:100%!important;height:100%!important;object-fit:contain!important}",
"#d90MdiBar [data-d90-icon] img{width:100%!important;height:100%!important;object-fit:contain!important;display:block!important}",
"#d90MdiBar [data-d91-promo] img{width:100%!important;height:100%!important;object-fit:contain!important;display:block!important}",
"#d90MdiInner>span[aria-label='總金額'] img{width:100%!important;height:100%!important;object-fit:contain!important;display:block!important}",
"#d90MdiInner>span[aria-label='總金額']{display:block!important;left:70px!important;top:56px!important;width:30px!important;height:32px!important;font-size:0!important;color:transparent!important;background-repeat:no-repeat!important;background-position:center!important;background-size:contain!important}",
"#d90TotalMoney{left:104px!important;top:56px!important;width:136px!important;height:34px!important;line-height:32px!important;font-size:15.5px!important;background:linear-gradient(180deg,#fffdf4,#f7ecd2)!important;border:1px solid #a08c5f!important;border-radius:6px!important;box-shadow:inset 0 2px 3px rgba(120,90,40,.35)!important;text-align:center!important}",
"#d90MdiBar [data-d91-promo]{width:44px!important;height:19px!important;background-repeat:no-repeat!important;background-position:center!important;background-size:contain!important}",
"#d90MdiBar [data-d91-promo='sale']{left:246px!important;top:53px!important}",
"#d90MdiBar [data-d91-promo='email']{left:294px!important;top:53px!important}",
"#d90MdiBar [data-d91-promo='flyer']{left:342px!important;top:53px!important}",
"#d90MdiBar [data-d91-promo='radio']{left:246px!important;top:74px!important}",
"#d90MdiBar [data-d91-promo='newsad']{left:294px!important;top:74px!important}",
"#d90MdiBar [data-d91-promo='tv']{left:342px!important;top:74px!important}",
/* ---- 商店/城市雙窗上下排列（原版 MDI 雙窗，點標題列切換前後）；作用窗在上較大 ---- */
"body:not(.v135-setup-mode) #mdiFloat{top:"+TOP+"px!important;height:calc((100dvh - "+(TOP+24)+"px)*0.54)!important}",
"body:not(.v135-setup-mode) #mdiFloatInactive{display:block!important;left:0!important;top:calc("+TOP+"px + (100dvh - "+(TOP+24)+"px)*0.54)!important;width:100vw!important;height:calc((100dvh - "+(TOP+24)+"px)*0.46)!important;margin:0!important}",
"#mdiFloatInactive .mdi-float-body{height:calc(100% - 40px)!important}",
"#mdiFloatInactive .mdi-float-body svg{width:100%!important;height:100%!important}",
"body:not(.v135-setup-mode) .mdi-float-body{height:calc(100% - 40px)!important}",
".mdi-float-title{background:linear-gradient(180deg,#eef3f8,#b9c6d4)!important;border-bottom:1px solid #7d8fa3!important}",
".mdi-float-title .mdi-float-min,.mdi-float-title .mdi-float-max{background:linear-gradient(180deg,#fffaf0,#e9dcbc)!important;border:1px solid #b8a888!important;border-radius:8px!important;box-shadow:inset 0 1px 0 #fff,inset 0 -2px 3px rgba(120,90,40,.35)!important;color:#333!important}",
".mdi-float-title .v174-close{background:linear-gradient(180deg,#fbe3df,#f0b8b0)!important}",
"[data-v166-resize]{display:none!important}",
/* v179 的商店/城市分頁鈕與營運紀錄下半區由雙窗取代（設計圖 v4 無此二者） */
"body.v181-on.v179-on.v179-play .v179-tabs{display:none!important}",
"body.v181-city #chrome{display:none!important}",
"#d90MdiBar [data-d90-icon='城市鳥瞰圖']{visibility:visible!important}",
"#d90MdiBar [data-d91-promo]{background-size:100% 100%!important}",
".v181-storebar{display:none}",
"body.v181-on.v181-storebar-on .v181-storebar{display:block;position:fixed;left:0;right:0;top:180px;height:94px;z-index:41;background:#0080c0;border-bottom:1px solid #005a86;padding:3px 4px}",
".v181-sb-row{display:flex;align-items:center;gap:4px;height:45px}",
".v181-sb-btn{flex:0 0 auto;width:44px;height:44px;border:0;border-radius:8px;background-color:transparent;background-repeat:no-repeat;background-position:center;background-size:contain;padding:0}",
".v181-sb-income{flex:1 1 auto;display:flex;align-items:center;gap:6px;justify-content:flex-end;color:#000;font-size:15px;white-space:nowrap}",
".v181-sb-income b{background:linear-gradient(180deg,#fffdf4,#f7ecd2);border:1px solid #a08c5f;border-radius:6px;box-shadow:inset 0 2px 3px rgba(120,90,40,.35);padding:5px 10px;font-size:16px;min-width:86px;text-align:center}",
".v181-sb-atk{flex:0 0 auto;width:34px;height:34px;background-repeat:no-repeat;background-position:center;background-size:contain}",
".v181-sb-mood{flex:1 1 auto;height:36px;position:relative;background-repeat:no-repeat;background-position:center;background-size:100% 100%;border:1px solid #888;border-radius:4px;overflow:hidden}",
".v181-sb-rep{position:absolute;top:6px;width:20px;height:24px;background-repeat:no-repeat;background-position:center;background-size:contain}",
"body.v179-on.v179-play .logCard{display:none!important}",
/* ---- 功能窗：滿寬貼頂（選單+工具列下方）、原版立體圓角鈕、鈕高>=44px、窗內捲動 ---- */
".cs-win{top:"+TOP+"px!important;max-height:calc(100dvh - "+(TOP+24)+"px)!important;background:linear-gradient(180deg,#fdf8ea,#f3ead8)!important}",
".v158-win{max-height:calc(100dvh - "+(TOP+24)+"px)!important}",
".v158-body{max-height:calc(100dvh - "+(TOP+110)+"px)!important}",
".v158-head{display:flex!important;align-items:center!important;gap:6px!important;background:linear-gradient(180deg,#2a3fa0,#101c6e)!important;border-radius:8px 8px 0 0!important;padding:2px 4px 2px 10px!important}",
".v158-head .dfm94-title{flex:1 1 auto!important;min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}",
".v158-head .v158-min,.v158-head .dfm-box-close{position:static!important;flex:0 0 auto!important;width:46px!important;height:44px!important;min-width:46px!important;min-height:44px!important}",
".v158-head .dfm94-title{color:#fff!important}",
".cs-win button,.v158-win button,#overlayBox button:not(.dfm88-imgbtn){background:linear-gradient(180deg,#fffaf0,#e9dcbc)!important;border:1px solid #b8a888!important;border-radius:10px!important;box-shadow:inset 0 1px 0 #fff,inset 0 -2px 3px rgba(120,90,40,.35),0 1px 2px rgba(0,0,0,.22)!important;color:#333!important;min-height:44px!important}",
".cs-win button:active,.v158-win button:active,#overlayBox button:not(.dfm88-imgbtn):active{box-shadow:inset 0 2px 4px rgba(120,90,40,.45)!important}",
".dfm-box-close,.v158-head .dfm-box-close{background:linear-gradient(180deg,#fbe3df,#f0b8b0)!important;border-radius:8px!important}",
".v158-head .v158-min,[data-win-btn='min']{background:linear-gradient(180deg,#fffaf0,#e9dcbc)!important;border-radius:8px!important}",
/* ---- overlay 表單窗（倉庫進貨/專家等）：貼頂滿寬，標題列深藍漸層，icon 鈕放大 ---- */
"#overlay{padding:"+TOP+"px 0 0 0!important}",
"body:not(.v135-setup-mode) #overlayBox{position:relative!important;top:auto!important;left:auto!important;margin:0!important;transform:none!important}",
".dfm88-title{height:44px!important;line-height:44px!important;font-size:17px!important;background:linear-gradient(180deg,#2a3fa0,#101c6e)!important;color:#fff!important;padding:0 12px!important;border-radius:8px 8px 0 0!important;overflow:hidden!important;white-space:nowrap!important}",
".dfm88-canvas .dfm88-imgbtn{width:76px!important;height:76px!important;transform:translate(-13px,-13px)}",
"#overlay .box,#overlayBox{max-height:calc(100dvh - "+(TOP+24)+"px)!important}",
".dfm94-wrap .dfm94-title,.dfm88-wrap .dfm94-title{background:linear-gradient(180deg,#2a3fa0,#101c6e)!important;color:#fff!important}",
"[data-dfm88] .dfm88-imgbtn{width:72px!important;height:72px!important;background-repeat:no-repeat!important;background-position:center 2px!important;background-size:52px 52px!important;border-radius:10px!important}",
/* 倉庫窗 6 顆：原位置原順序（進貨/清除進貨/排序/全選/確定/取消），icon＋中文標註，放大好按 */
"[data-dfm88='warehouse']{height:660px!important}",
".dfm88-canvas [data-d88-wh]{width:88px!important;height:96px!important;min-height:96px!important;left:188px!important;transform:none!important;background-size:56px 56px!important;background-position:center 6px!important;background-color:#f7ecd2!important;border:2px outset #fff!important;border-radius:12px!important;color:#333!important}",
".dfm88-canvas [data-d88-wh] img{display:none!important}",
".dfm88-canvas [data-d88-wh]::after{position:absolute!important;left:0!important;right:0!important;top:auto!important;bottom:5px!important;font-size:20px!important;line-height:1.2!important;text-align:center!important;color:#333!important}",
".dfm88-canvas [data-d88-wh='apply']::after{content:'進貨'!important}",".dfm88-canvas [data-d88-wh='clear']::after{content:'清除進貨'!important}",
".dfm88-canvas [data-d88-wh='sort']::after{content:'排序'!important}",".dfm88-canvas [data-d88-wh='all']::after{content:'全選'!important}",
".dfm88-canvas [data-d88-wh='ok']::after{content:'確定'!important}",".dfm88-canvas [data-d88-wh='cancel']::after{content:'取消'!important}",
"[data-d88-wh='apply']{top:10px!important}",
"[data-d88-wh='clear']{top:114px!important}",
"[data-d88-wh='sort']{top:218px!important}",
"[data-d88-wh='all']{top:322px!important}",
"[data-d88-wh='ok']{top:426px!important}",
"[data-d88-wh='cancel']{top:530px!important}",
"[data-dfm88='warehouse'] .dfm88-list{left:282px!important;width:300px!important;height:600px!important}",
"#d88WhTitle{left:286px!important;width:296px!important}",
"[data-dfm88='warehouse'] .dfm88-translab{font-size:15px!important}",
"[data-dfm88='warehouse'] .dfm88-fld{font-size:18px!important;height:26px!important;left:92px!important;width:92px!important}",
"#d88WhCash{left:92px!important}",
"#d88WhQty{left:9px!important;top:36px!important;width:62px!important;height:58px!important;font-size:24px!important}",
"#d88WhTrack{left:78px!important;top:42px!important;width:100px!important;height:44px!important}",
/* ---- 系統選單下拉：奶油底立體邊框、列高加大 ---- */
".v132-menu-panel{width:252px!important;max-width:calc(100vw - 16px)!important;background:linear-gradient(180deg,#fdf8ea,#f3ead8)!important;border:1px solid #b8a888!important;border-radius:12px!important;box-shadow:0 8px 24px rgba(0,0,0,.35),inset 0 1px 0 #fff!important;padding:6px!important}",
".v132-menu-item{min-height:50px!important;font-size:17px!important;border-radius:8px!important;padding:0 14px!important}",
/* ---- 快速測試鈕（指定追加保留）右下、提示不被遮 ---- */
"#btnQuickTest{bottom:calc(30px + env(safe-area-inset-bottom,0px))!important;height:52px!important;min-height:52px!important;border-radius:14px!important}",
"#msgBar{bottom:calc(90px + env(safe-area-inset-bottom,0px))!important;right:140px!important}",
"#msgToast{bottom:calc(90px + env(safe-area-inset-bottom,0px))!important}",
"#v140bg{top:auto!important;bottom:calc(28px + env(safe-area-inset-bottom,0px))!important;left:8px!important;right:auto!important}",
"body.v135-setup-mode #v140bg{top:auto!important}",
"}"
].join("\n");
var style=document.createElement("style");
style.id="v181-portrait-style";
style.textContent=css;
document.head.appendChild(style);

/* ---- 原版 icon 背景（工具列/宣傳格/金額/倉庫6鈕）：素材檔 image/csbtn/*，與原版同一批 ---- */
var WH_ICON={apply:108,clear:115,sort:171,all:109,ok:0,cancel:2};
function iconSrc(idx){
  try{if(typeof origSrc==="function"){var s=origSrc("btn",idx);if(s)return s;}}catch(e){}
  return null; /* 素材未載入時不猜路徑，下次同步再試，避免 404 破圖 */
}
function setBg(el,idx){
  if(!el)return;
  var src=iconSrc(idx);if(!src)return;
  var url="url(\""+src+"\")";
  if(el.style.backgroundImage!==url){el.style.setProperty("background-image",url,"important");el.dataset.v181bg="1";}
}
var _barIcons182=null,_promoIcons182=null,_moneyIcon182=null;
function applyIcons(){
  /*v182:工具列節點快取(失效重查),倉庫鈕動態出現故仍查詢但只一趟*/
  if(!_barIcons182||(_barIcons182.length&&!_barIcons182[0].isConnected))
    _barIcons182=Array.prototype.slice.call(document.querySelectorAll("#d90MdiBar [data-d90-icon]"));
  _barIcons182.forEach(function(b){
    var idx=parseInt(b.getAttribute("data-csbtn"),10);
    if(!isNaN(idx)&&!b.querySelector("img"))setBg(b,idx);
  });
  if(!_promoIcons182||(_promoIcons182.length&&!_promoIcons182[0].isConnected))
    _promoIcons182=Array.prototype.slice.call(document.querySelectorAll("#d90MdiBar [data-d91-promo]"));
  _promoIcons182.forEach(function(s){
    var idx=parseInt(s.getAttribute("data-csbtn"),10);
    if(!isNaN(idx))setBg(s,idx);
  });
  if(!_moneyIcon182||!_moneyIcon182.isConnected)
    _moneyIcon182=document.querySelector("#d90MdiInner>span[aria-label='總金額']");
  setBg(_moneyIcon182,104);
  document.querySelectorAll("[data-d88-wh]").forEach(function(b){
    var idx=WH_ICON[b.getAttribute("data-d88-wh")];
    if(idx!==undefined)setBg(b,idx);
  });
}
function clearIcons(){
  document.querySelectorAll("[data-v181bg]").forEach(function(el){
    el.style.removeProperty("background-image");delete el.dataset.v181bg;
  });
}

/* ---- 店內工具列豎版兩列（設計圖 v4）：原 SVG 工具列在舞台內縮小至 22px，
        豎版以同位置覆蓋列呈現原版 icon 放大（第一列 5 icon＋今日進帳、第二列攻擊圖示 6＋心情條），
        點擊轉發原 SVG 按鈕，操作方式與原版相同；城市窗在前時隱藏覆蓋列與原 chrome 列。 ---- */
var storebar=document.createElement("div");
storebar.className="v181-storebar";
storebar.setAttribute("aria-label","店內工具列（豎版適配）");
storebar.innerHTML=
 '<div class="v181-sb-row">'+[0,1,2,3,4].map(function(i){
   return '<button type="button" class="v181-sb-btn" data-v181-sub="'+i+'" aria-label=""></button>';}).join("")+
 '<span class="v181-sb-income">今日進帳<b data-v181-income>0 元</b></span></div>'+
 '<div class="v181-sb-row">'+[0,1,2,3,4,5].map(function(i){
   return '<span class="v181-sb-atk" data-v181-atk="'+i+'" role="img"></span>';}).join("")+
 '<span class="v181-sb-mood" data-v181-mood><span class="v181-sb-rep" data-v181-rep></span></span></div>';
storebar.addEventListener("click",function(e){
  var b=e.target&&e.target.closest?e.target.closest("[data-v181-sub]"):null;
  if(!b)return;
  /* 原舞台以座標命中工具列（同鍵盤 Enter 路徑）：對舞台派發同座標 click */
  var cv=document.getElementById("stage");if(!cv)return;
  var orig=document.querySelector("#chrome [data-tool-id='sub"+b.dataset.v181Sub+"']");
  var cx=0,cy=0;
  try{var bb=orig.getBBox(),m=orig.getScreenCTM();
    cx=m.a*(bb.x+bb.width/2)+m.c*(bb.y+bb.height/2)+m.e;
    cy=m.b*(bb.x+bb.width/2)+m.d*(bb.y+bb.height/2)+m.f;}catch(e){return;}
  cv.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,clientX:cx,clientY:cy}));
});
document.body.appendChild(storebar);
function syncStorebar(){
  /* 倉庫合計列移到清單下方（清單豎版加高後原位置會落在清單中間） */
  var total=document.getElementById("d88WhUnitTotal");
  if(total){if(total.style.top!=="632px")total.style.top="632px";
    var bev=total.previousElementSibling;
    if(bev&&bev.classList.contains("dfm88-bevel")&&bev.style.top!=="628px")bev.style.top="628px";}
  var play=false,mode=null,layout=false;
  try{play=!!(typeof G!=="undefined"&&G&&G.phase==="play"&&Array.isArray(G.stores)&&G.stores.length);}catch(e){}
  try{mode=(typeof viewMode!=="undefined")?viewMode:null;}catch(e){}
  try{layout=!!(typeof layoutMode!=="undefined"&&layoutMode);}catch(e){}
  var _city182=!!(play&&mode==="city");
  if(document.body.classList.contains("v181-city")!==_city182)document.body.classList.toggle("v181-city",_city182);
  var winOpen=!!document.querySelector(".cs-win:not(.cs-win-min)");
  var ov=document.getElementById("overlay");
  var ovOpen=!!(ov&&ov.style&&ov.style.display==="flex");/*v182:style.display取代getComputedStyle強制layout*/
  var on=play&&mode==="store"&&!layout&&!winOpen&&!ovOpen;
  if(document.body.classList.contains("v181-storebar-on")!==!!on)document.body.classList.toggle("v181-storebar-on",on);
  if(!on)return;
  var ch=document.getElementById("chrome");if(!ch)return;
  if(!storebar._btns182)storebar._btns182=Array.prototype.slice.call(storebar.querySelectorAll("[data-v181-sub]"));
  [0,1,2,3,4].forEach(function(i){
    var orig=ch.querySelector("[data-tool-id='sub"+i+"']");
    var btn=storebar._btns182[i];
    if(!orig||!btn)return;
    var idx=parseInt(orig.getAttribute("data-csbtn"),10);
    if(!isNaN(idx))setBg(btn,idx);
    var _al=orig.getAttribute("aria-label")||"";
    if(btn.getAttribute("aria-label")!==_al)btn.setAttribute("aria-label",_al);
  });
  var inc=ch.querySelector("[data-v177-income]");
  if(!storebar._incEl182)storebar._incEl182=storebar.querySelector("[data-v181-income]");
  var incEl=storebar._incEl182;
  if(inc&&incEl&&incEl.textContent!==inc.textContent)incEl.textContent=inc.textContent;
  var atks=ch.querySelectorAll("[data-attack]");
  if(!storebar._atks182)storebar._atks182=Array.prototype.slice.call(storebar.querySelectorAll("[data-v181-atk]"));
  atks.forEach(function(el,i){
    var span=storebar._atks182[i];
    if(!span)return;
    var idx=parseInt(el.getAttribute("data-csbtn"),10);
    if(!isNaN(idx))setBg(span,idx);
    var _al2=el.getAttribute("aria-label")||"";
    if(span.getAttribute("aria-label")!==_al2)span.setAttribute("aria-label",_al2);
  });
  if(!storebar._mood182)storebar._mood182=storebar.querySelector("[data-v181-mood]");
  setBg(storebar._mood182,120);
  var repEl=ch.querySelector("[data-v177-rep]");
  if(!storebar._repSpan182)storebar._repSpan182=storebar.querySelector("[data-v181-rep]");
  var repSpan=storebar._repSpan182;
  if(repSpan){
    setBg(repSpan,119);
    var rep=repEl?parseFloat(repEl.getAttribute("data-rep"))||0:0;
    var _left182="calc("+(rep*0.92)+"% )";
    if(repSpan.style.left!==_left182)repSpan.style.left=_left182;
  }
}

var mq=window.matchMedia(MQ);
var timer=null;
function sync(){
  if(document.visibilityState==="hidden")return;/*v182輪詢閘門*/
  try{applyIcons();}catch(e){}
  try{syncStorebar();}catch(e){}
}
function enable(){
  document.body.classList.add("v181-on");
  sync();
  if(!timer)timer=setInterval(sync,700); /* 節流同步，非每幀 */
}
function disable(){
  document.body.classList.remove("v181-on","v181-city","v181-storebar-on");
  if(timer){clearInterval(timer);timer=null;}
  try{clearIcons();}catch(e){}

}
function apply(){if(mq.matches)enable();else disable();}
if(mq.addEventListener)mq.addEventListener("change",apply);
else if(mq.addListener)mq.addListener(apply);
window.addEventListener("orientationchange",function(){setTimeout(apply,60);});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",apply);
else apply();
window.__v181Portrait={mq:MQ,isOn:function(){return document.body.classList.contains("v181-on");}};
})();
