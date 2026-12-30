/* v184 手機直版/橫版版面。只在觸控裝置且手機尺寸啟用(html.v184-p / .v184-l)，電腦版不套用。
   導覽鈕一律轉點原有按鈕，不改遊戲邏輯。 */
(function(){
"use strict";
var P=matchMedia("(pointer:coarse) and (orientation:portrait) and (max-width:600px)"),
    L=matchMedia("(pointer:coarse) and (orientation:landscape) and (max-height:540px)"),
    R=document.documentElement,$=function(s){return document.querySelector(s);};
var NAV=[["store","商店"],["city","城市"],["ops","營運"],["stock","進貨定價"],["staff","人事"],["ads","宣傳"],["branch","分店對手"],["fin","財務"],["menu","選單"]];
var css=[
"#v184nav{display:none}",
"html.v184-game #v184nav{display:grid;position:fixed;z-index:45;gap:4px;padding:4px;box-sizing:border-box;background:#0080c0}",
"#v184nav button{font:600 15px/1.2 inherit;color:#222;background:#fdf6e3;border:1px solid #8a7648;border-radius:8px;min-width:0;min-height:0;padding:0;touch-action:manipulation}",
"#v184nav button[aria-pressed=true]{background:#ffd46b;box-shadow:inset 0 2px 4px rgba(0,0,0,.3)}",
/* 直版：底部 4x2 */
"html.v184-p{--navh:calc(104px + env(safe-area-inset-bottom,0px))}",
"html.v184-p #v184nav{left:0;right:0;bottom:0;height:var(--navh);padding-bottom:calc(4px + env(safe-area-inset-bottom,0px));grid-template:repeat(2,1fr)/repeat(4,1fr)}",
"html.v184-p #v184nav [data-k=menu]{display:none}",
/* 橫版：右側兩欄 */
"html.v184-l{--navw:calc(132px + env(safe-area-inset-right,0px))}",
"html.v184-l #v184nav{right:0;top:0;bottom:0;width:var(--navw);padding-right:calc(4px + env(safe-area-inset-right,0px));grid-template:repeat(5,1fr)/repeat(2,1fr)}",
"html.v184-l #v184nav [data-k=menu]{grid-column:span 2}",
"html.v184-l.v184-game #menubar{display:none!important}",
"html.v184-l.v184-game.v184-menu #menubar{display:flex!important;position:fixed;top:0;left:0;right:auto;width:calc(100vw - var(--navw))!important;box-sizing:border-box;z-index:60;overflow-x:auto}",
"html.v184-l.v184-game #d90MdiBar,html.v184-l.v184-game #layout{margin-right:var(--navw)!important}",
/* 分頁已在導覽列，選單列只留系統類 */
"html.v184-game #menubar>[data-v158-open],html.v184-game #menubar>#btnMdi90{display:none!important}",
/* 遊戲中：單一視窗填滿，狀態列讓位 */
"html.v184-game #btnQuickTest{display:none!important}",
/* 遊戲日期：狀態列只留中間一格，浮在主畫面左上角 */
"html.v184-game #d90MdiStatus{top:var(--top)!important;bottom:auto!important;left:0!important;right:auto!important;width:max-content!important;min-width:0!important;height:20px!important;pointer-events:none}",
"html.v184-l.v184-game #d90MdiStatus{top:auto!important;bottom:0!important}",
"html.v184-game #d90MdiStatus,html.v184-game #d90MdiStatusInner{transform:none!important;zoom:1!important;text-size-adjust:none}",
"html.v184-game #d90MdiStatusInner{width:max-content!important;min-width:0!important;display:flex!important}",
"html.v184-game #d90MdiStatusInner>span{display:none!important}",
"html.v184-game #d90MdiStatusInner>span:nth-child(2){display:block!important;position:static!important;flex:none!important;width:max-content!important;font:12px/20px sans-serif!important;color:#111!important;padding:0 8px!important;overflow:visible!important}",
/* 橫版標題：整張難度圖要完整露出 */
"html.v184-l:not(.v184-game) body.v135-setup-mode #stageWrap{width:min(100%,calc((100dvh - 72px)*4/3))!important;margin-left:auto!important;margin-right:auto!important}",
"html.v184-game body{overflow:hidden}",
"html.v184-p.v184-game #layout,html.v184-p.v184-game #stageWrap{background:#1f2a36!important}",
"html.v184-game .v179-tabs,html.v184-game .logCard{display:none!important}",
"html.v184-game #mdiFloatInactive{visibility:hidden!important}",
"html.v184-game #mdiFloat{position:fixed!important;left:0!important;top:var(--mt)!important;width:var(--w)!important;height:var(--h)!important;max-width:none!important;max-height:none!important;transform:none!important}",
"html.v184-game #mdiFloat>.mdi-float-title{display:none!important}",
"html.v184-game #mdiFloat>.mdi-float-body{width:100%!important;height:100%!important}",
"html.v184-game #mdiFloat>:not(.mdi-float-body):not(.v181-storebar){display:none!important}",
"html.v184-game #winLayer{bottom:var(--navh,0px)!important;right:var(--navw,0px)!important}",
"html.v184-game #msgBar{left:8px!important;right:calc(var(--navw,0px) + 8px)!important;bottom:calc(var(--navh,0px) + 8px)!important;width:auto!important;max-width:none!important;pointer-events:none}",
"html.v184-game #winLayer>.cs-win:has(>.v158-win){left:0!important;top:var(--top)!important;width:var(--w)!important;max-width:var(--w)!important;height:var(--full)!important;max-height:var(--full)!important}",
"html.v184-game #winLayer>.cs-win>.v158-win{width:100%!important;max-width:100%!important;height:100%!important;max-height:100%!important;display:flex;flex-direction:column;box-sizing:border-box}",
"html.v184-game #winLayer>.cs-win>.v158-win>.v158-body{flex:1;min-height:0;max-height:none!important;overflow:auto!important}"
].join("\n");

/* ===== 手機版外觀：圓角與配色 ===== */
var M=":is(html.v184-p,html.v184-l)";
var look=[
/* 底部/側邊導覽 */
"M #v184nav{gap:6px;padding:6px;background:linear-gradient(180deg,#0b8ed0,#006aa6);box-shadow:0 0 14px rgba(0,0,0,.25)}",
"html.v184-p #v184nav{border-radius:20px 20px 0 0;padding-bottom:calc(6px + env(safe-area-inset-bottom,0px))}",
"html.v184-l #v184nav{border-radius:20px 0 0 20px}",
"M #v184nav button{border-radius:14px;border:0;background:linear-gradient(180deg,#fffdf7,#f3e8cc);box-shadow:0 2px 0 #b59f6c,inset 0 1px 0 #fff}",
"M #v184nav button[aria-pressed=true]{background:linear-gradient(180deg,#ffe08a,#ffc23d);box-shadow:inset 0 2px 5px rgba(120,70,0,.35)}",
/* 頂部工具列與選單 */
"M #d90MdiBar{border-radius:0 0 16px 16px!important}",
"M #d90MdiBar :is(button,img,#d90TotalMoney){border-radius:10px!important}",
"M #menubar>button{border-radius:12px!important}",
"M #menubar>button[aria-expanded=true]{background:#ffd46b!important;color:#222!important}",
"M .v132-menu-panel{border-radius:14px!important;overflow:hidden;padding:6px!important;box-shadow:0 8px 24px rgba(0,0,0,.3)!important}",
"M .v132-menu-item{border-radius:10px!important}",
/* 功能面板 */
"M #winLayer>.cs-win:has(>.v158-win){border:0!important;background:transparent!important;box-shadow:none!important;padding:4px!important;box-sizing:border-box}",
"M .v158-win{border-radius:18px!important;overflow:hidden;border:2px solid #0b7ab5!important;background:#fbf6ea!important;box-shadow:0 6px 20px rgba(0,0,0,.28)!important}",
"M .v158-head{background:linear-gradient(180deg,#0b8ed0,#006aa6)!important;padding:4px 8px!important;border-radius:0!important}",
"M .v158-head .dfm94-title{background:transparent!important;color:#fff!important}",
"M .v158-head button{border-radius:12px!important}",
"M .v158-body{background:#fbf6ea!important}",
"M .v158-body button{border-radius:12px!important}",
"M .v158-body :is(input,select,textarea,.fld){border-radius:8px!important}",
"M .v158-body :is(.card,fieldset){border-radius:14px!important}",
"M .v158-body table{border-collapse:separate!important;border-spacing:0;border-radius:10px;overflow:hidden}",
"M .v158-body .bar{border-radius:6px;overflow:hidden}",
/* 專家對話、開店步驟、彈窗 */
"M #winLayer>.cs-win:not(:has(>.v158-win))>*{border-radius:16px!important;overflow:hidden}",
"M #winLayer>.cs-win:not(:has(>.v158-win)){border-radius:16px!important}",
"M :is(.choice,.choice-bevel){border-radius:14px!important}",
"M :is(#overlayBox,#overlay .box,.hand-win,.confirm-box){border-radius:18px!important}",
"M :is(#overlay,#winLayer) button{border-radius:12px!important}",
/* 主畫面卡片、提示、日期 */
"html.v184-game:is(.v184-p,.v184-l) #mdiFloat{border:0!important;background:transparent!important;box-shadow:none!important;padding:0!important}",
"html.v184-game:is(.v184-p,.v184-l) #mdiFloat>.mdi-float-body{border:0!important;border-radius:16px;clip-path:inset(var(--cut,0px) 6px 0 6px round 0 0 16px 16px)}",
"html.v184-l.v184-game :is(#layout,#stageWrap){background:#1f2a36!important}",
"html.v184-p.v184-game body .v181-storebar{top:var(--sb)!important;left:6px!important;right:6px!important;z-index:39!important;border:0!important;border-radius:16px 16px 0 0!important}",
"html.v184-p.v184-game .v181-storebar :is(button,[data-v181-income],[data-v181-mood]){border-radius:10px!important}",
"html.v184-panel.v184-game .v181-storebar,html.v184-panel.v184-game #d90MdiStatus{display:none!important}",
"M #msgBar{border-radius:14px!important;overflow:hidden}",
"html.v184-game:is(.v184-p,.v184-l) #d90MdiStatus{margin:6px 0 0 8px;background:rgba(253,246,227,.94)!important;border:0!important;border-radius:999px;overflow:hidden}",
"html.v184-l.v184-game #d90MdiStatus{margin:0 0 6px 8px}",
"html.v184-game:is(.v184-p,.v184-l) #d90MdiStatus *{border:0!important;background:transparent!important}",
"M:not(.v184-game) #stage{border-radius:18px}",
/* 標題/開店畫面同色底，狀態列收掉 */
"M:not(.v184-game) :is(#layout,#stageWrap){background:#1f2a36!important}",
"M:not(.v184-game) #d90MdiStatus{display:none!important}",
"html.v184-menu #d90MdiStatus{display:none!important}",
"M .quick-test-btn{border-radius:16px!important}",
"M:not(.v184-game) body{background:#1f2a36!important}",
"M :is(.form-choice-store,.city-guide-opening,.city-guide-opening>*){border-radius:16px!important;overflow:hidden}",
"M .choice-store-title{border-radius:16px 16px 0 0!important}"
].map(function(r){return r.replace(/^M/,M).replace(/,M /g,","+M+" ");}).join("\n");
css+="\n"+look;
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
var nav=document.createElement("nav");nav.id="v184nav";nav.setAttribute("aria-label","遊戲分頁");
NAV.forEach(function(n){var b=document.createElement("button");b.type="button";b.dataset.k=n[0];b.textContent=n[1];nav.appendChild(b);});
document.body.appendChild(nav);
function caption(w){var c=w&&w.querySelector(".mdi-float-caption,.mdi-float-title");return c?c.textContent:"";}
function isCity(){return caption($("#mdiFloat")).indexOf("城市")>=0;}
function tap(el){if(!el)return;["pointerdown","mousedown","pointerup","mouseup","click"].forEach(function(t){el.dispatchEvent(new (t[0]==="p"?PointerEvent:MouseEvent)(t,{bubbles:true,cancelable:true}));});}
nav.addEventListener("click",function(e){
  var b=e.target.closest("button");if(!b)return;var k=b.dataset.k;
  if(k==="menu"){R.classList.toggle("v184-menu");return;}
  R.classList.remove("v184-menu");
  document.querySelectorAll("#winLayer>.cs-win>.v158-win").forEach(function(v){var x=v.parentNode.querySelector('[data-win-btn="close"]');if(x)x.click();});
  panel=k;
  if(k==="store"||k==="city"){
    if(isCity()!==(k==="city"))tap($("#mdiFloatInactive .mdi-float-caption"));
  }else{var t=$('#menubar>[data-v158-open="'+k+'"]');if(t)t.click();}
  setTimeout(sync,60);
});
var last="",panel="";
function sync(){
  var p=P.matches,l=!p&&L.matches;R.classList.toggle("v184-p",p);R.classList.toggle("v184-l",l);
  var m=$("#mdiFloat"),game=(p||l)&&!!m&&typeof G!=="undefined"&&!!G&&G.phase==="play";
  R.classList.toggle("v184-game",game);
  if(!game){R.classList.remove("v184-menu");}
  else{
    var bar=$("#d90MdiBar"),top=Math.round(bar?bar.getBoundingClientRect().bottom:0),
        nr=nav.getBoundingClientRect(),w=l?innerWidth-nr.width:innerWidth,h=(p?nr.top:innerHeight)-top,full=h;
    var mt=top,cut=0,sv=p&&$("#mdiFloat #stage"),open=!!$("#winLayer>.cs-win>.v158-win");
    R.classList.toggle("v184-panel",open);
    if(sv){
      var sr=sv.getBoundingClientRect(),ch=Math.ceil(sr.bottom-m.getBoundingClientRect().top),
          sb=!isCity()&&document.body.classList.contains("v181-storebar-on")?$(".v181-storebar"):null,
          bh=sb?94:0;
      var vb=sv.viewBox.baseVal;
      if(sb&&vb&&vb.width)cut=Math.max(0,Math.ceil((121-vb.y)*sr.width/vb.width));/* 店面內建小工具列底緣在舞台 y=121，與大工具列重複，裁掉 */
      var total=bh+ch-cut;
      if(ch>100&&total<h){var g=top+Math.floor((h-total)/2);mt=g+bh-cut;h=ch;R.style.setProperty("--sb",g+"px");}
    }
    R.style.setProperty("--cut",cut+"px");
    R.style.setProperty("--mt",mt+"px");R.style.setProperty("--top",top+"px");R.style.setProperty("--w",w+"px");R.style.setProperty("--h",h+"px");R.style.setProperty("--full",full+"px");
    var city=isCity();
    /* 有功能面板開著就亮該分頁，否則亮商店/城市 */
    var on=$("#winLayer>.cs-win>.v158-win")?panel:(city?"city":"store");
    nav.querySelectorAll("button:not([data-k=menu])").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.k===on);});
  }
  var key=[p,l,game,innerWidth,innerHeight].join();
  if(key!==last){last=key;setTimeout(function(){dispatchEvent(new Event("resize"));},80);}
}
setInterval(sync,500);addEventListener("resize",sync);sync();
})();
