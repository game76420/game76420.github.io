(function(){"use strict";var _wasPlaying=false,_suspended=false,_pendingLoop=null,_origPlay=null;function _bgm(){try{return(typeof bgmAudio!=="undefined")?bgmAudio:null;}catch(e){return null;}}
function _soundAllowed(){try{if(typeof soundOn!=="undefined"&&soundOn===false)return false;if(typeof savedSetup==="function"){var s=savedSetup();if(s&&s.bgm===false)return false;/*v165 適配A2 只關音效(sfxOn)不應擋BGM恢復*/}}catch(e){}
return true;}
function suspendAudio(){var a=_bgm();if(a&&!a.paused){_wasPlaying=true;try{a.pause();}catch(e){}}
try{if(typeof stopAllSfx==="function")stopAllSfx();}catch(e){}
try{document.querySelectorAll("audio").forEach(function(el){if(!el.paused)el.pause();});}catch(e){}
_suspended=true;}
function resumeAudio(){if(!_suspended)return;_suspended=false;if(!_wasPlaying)return;_wasPlaying=false;if(document.visibilityState==="hidden")return;if(!_soundAllowed())return;if(_pendingLoop&&typeof _origPlay==="function"){var _n=_pendingLoop;_pendingLoop=null;try{_origPlay(_n,true);}catch(e){}return;}var a=_bgm();if(a&&a.paused){try{var p=a.play();if(p&&p.catch)p.catch(function(){});}catch(e){}}}
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")suspendAudio();else resumeAudio();});window.addEventListener("pagehide",suspendAudio);window.addEventListener("blur",suspendAudio);window.addEventListener("pageshow",resumeAudio);window.addEventListener("focus",resumeAudio);try{if(typeof playSound==="function"&&!playSound.__v137){_origPlay=playSound;playSound=function(name,loop){if(document.visibilityState==="hidden"||_suspended){if(loop){_wasPlaying=true;_pendingLoop=name;}return null;}/*v165 適配A3 記住背景期間要播的loop曲名,恢復時播新曲不播舊曲*/
return _origPlay(name,loop);};playSound.__v137=true;}}catch(e){}
/*v148 C27取消勾選音效/BGM不即時停播,確定才套用*/window.__v137Audio={suspend:suspendAudio,resume:resumeAudio,state:function(){var a=_bgm();return{paused:a?a.paused:null,wasPlaying:_wasPlaying,suspended:_suspended};}};})();
/*v167 F 手機視窗適配(HTML適配,非原版規則;只在coarse/小視窗生效,桌機fine-pointer不套用):
 M01直式safe寬 M02橫式矮屏高fit M03 dvh fallback M04旋轉後重夾 M05鍵盤遮擋捲入
 M06 iOS輸入16px防自動縮放 M07標題鈕/縮放把手命中區 M08 overscroll鏈
 M09數字鍵盤inputmode M10長按callout/點按高亮 M11手刻窗寬表圖不溢出 M12橫式瀏海safe padding*/
(function(){"use strict";
try{
var css=[
"@media (pointer:coarse),(max-width:900px){",
/*M01 直式:舞台/MDI/模態寬扣左右safe-area,不被瀏海/圓角裁切*/
"@media (orientation:portrait){.mdi-float,#stageWrap{max-width:calc(100dvw - env(safe-area-inset-left) - env(safe-area-inset-right))}#stageWrap,.v158-win{min-width:0}/*v169E適配:min-width330在<354px寬(320機+layout padding)勝過max-width造成橫向溢出,直式小屏解除下限*/#overlay .box,#overlayBox{max-width:calc(100dvw - env(safe-area-inset-left) - env(safe-area-inset-right) - 12px)}.cs-win{max-width:calc(100dvw - env(safe-area-inset-left) - env(safe-area-inset-right) - 8px)}}",
/*M02 橫式矮屏:舞台高扣上下safe+標題19+外框6,模態/面板高扣safe,不裁底*/
"@media (orientation:landscape) and (max-height:540px){.mdi-float{width:min(806px,100%,calc((100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 25px)*4/3 + 6px))}body:not(.v131-layout-mode) #stageWrap{width:min(800px,100%,calc((100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 6px)*4/3))}#overlay .box,#overlayBox{max-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 12px)}.v158-body{max-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 64px)}.v158-win.panel-float{max-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 12px)}}",
/*M06 iOS Safari輸入字<16px會自動放大頁面;只套手刻/面板流式表單,dfm等比窗與sedit不動以免破版*/
"#overlay .hand-win input,#overlay .hand-win select,#overlay .hand-win textarea,.v158-body input,.v158-body select,.v158-body textarea{font-size:max(16px,1em)}",
/*M07 標題鈕命中區下限(視覺適配):mdi最小化18x15/標題鈕16x14在手機難點;縮放把手16->28*/
".mdi-float-min{min-width:32px;min-height:28px}[data-win-btn]{min-width:28px;min-height:26px}.v158-head .dfm-box-close{min-width:32px;min-height:28px}.mdi-float-resize{width:28px;height:28px}",
/*M08 捲動鏈:窗內捲到底不帶動底頁/下拉重整*/
"body{overscroll-behavior:none}#overlay,.cs-win,.v158-win,#overlayBox{overscroll-behavior:contain}",
/*M10 長按不跳callout/選字,點按無灰色高亮(標題/舞台/選單列)*/
"#stage,#menubar,.dfm88-title,.dfm94-title,.mdi-float-title,.hand-win-title{-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}",
/*M11 手刻窗/面板內寬表與圖不撐破視窗,表格區內橫捲*/
"#overlay .hand-win img,#overlay .hand-win table,.v158-body img{max-width:100%}#overlay .hand-win table{display:block;overflow-x:auto}",
/*M12 橫式瀏海:選單列/版面左右safe padding*/
"@media (orientation:landscape){#menubar{padding-left:max(6px,env(safe-area-inset-left));padding-right:max(6px,env(safe-area-inset-right))}#layout{padding-left:max(4px,env(safe-area-inset-left));padding-right:max(4px,env(safe-area-inset-right));padding-bottom:max(4px,env(safe-area-inset-bottom))}}",
"}",
/*M03 舊FB/內建瀏覽器無dvh時fallback vh,避免max-height失效裁切*/
"@supports not (height:100dvh){@media (pointer:coarse),(max-width:900px){#overlay .box,#overlayBox,.cs-win,.v158-win.panel-float{max-height:calc(100vh - 12px)}.v158-body{max-height:calc(100vh - 76px)}body{min-height:100vh}}}"
].join("\n");
var st=document.createElement("style");st.id="v167-mobile-adapt";st.textContent=css;(document.head||document.documentElement).appendChild(st);
function _small(){try{return window.matchMedia("(pointer:coarse),(max-width:900px)").matches;}catch(e){return window.innerWidth<=900;}}
/*M04 旋轉/visualViewport變化後延遲重夾:orientationchange當下尺寸常未定版,120/400ms各夾一次;
 標題至少留48px寬/32px高可達,頂不超出視口(既有winmgr resize只夾cs-win且即時量測)*/
function _clampWins(){if(!_small())return;var vv=window.visualViewport,vw=vv?vv.width:window.innerWidth,vh=vv?vv.height:window.innerHeight,vx=vv?vv.offsetLeft:0,vy=vv?vv.offsetTop:0;/*v170E 適配:軟鍵盤開啟時innerHeight不縮(iOS),改以visualViewport可視區夾標題,不被鍵盤蓋住*/
document.querySelectorAll(".cs-win:not(.cs-win-min),.v158-win.panel-float").forEach(function(el){
try{var r=el.getBoundingClientRect();if(!(r.width>0)||!(r.height>0))return;
var dx=0,dy=0;
if(r.right<vx+48)dx=(vx+48)-r.right;else if(r.left>vx+vw-48)dx=(vx+vw-48)-r.left;
if(r.top<vy)dy=vy-r.top;else if(r.top>vy+vh-32)dy=(vy+vh-32)-r.top;
if(dx||dy){var cs=getComputedStyle(el);
if(cs.position==="absolute"||cs.position==="fixed"){
/*v170E 適配:style.left未設時舊版以viewport座標r.left直接寫入,offsetParent不在原點時窗跳位;改扣offsetParent矩形,並除以transform縮放比*/
var op=el.offsetParent,opr=op?op.getBoundingClientRect():{left:0,top:0};
var sx=el.offsetWidth>0?r.width/el.offsetWidth:1,sy=el.offsetHeight>0?r.height/el.offsetHeight:1;
if(!(sx>0))sx=1;if(!(sy>0))sy=1;
var curL=parseFloat(el.style.left),curT=parseFloat(el.style.top);
el.style.left=((isFinite(curL)?curL:(r.left-opr.left)/sx)+dx/sx)+"px";
el.style.top=((isFinite(curT)?curT:(r.top-opr.top)/sy)+dy/sy)+"px";}}}catch(e){}});}
var _ct=null;function _clampSoon(){if(_ct)clearTimeout(_ct);_ct=setTimeout(_clampWins,120);setTimeout(_clampWins,400);}
window.addEventListener("orientationchange",_clampSoon);
if(window.visualViewport)window.visualViewport.addEventListener("resize",_clampSoon);
/*M05 軟鍵盤遮擋:focus後等鍵盤升起再把欄位捲入可視區;鍵盤使visualViewport縮小>120px時重捲*/
var _vvH=window.visualViewport?window.visualViewport.height:window.innerHeight;
function _scrollActive(){if(!_small())return;var a=document.activeElement;
if(a&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)){try{a.scrollIntoView({block:"center",behavior:"smooth"});}catch(e){try{a.scrollIntoView();}catch(_){}}}}
document.addEventListener("focusin",function(e){if(e.target&&/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))setTimeout(_scrollActive,320);});
if(window.visualViewport)window.visualViewport.addEventListener("resize",function(){
var h=window.visualViewport.height;if(_vvH-h>120)setTimeout(_scrollActive,80);_vvH=h;});
/*M09 數字欄位叫出數字鍵盤:type=number/pattern數字者補inputmode(不改值/驗證)*/
function _inputModes(root){if(!_small()||!root||!root.querySelectorAll)return;
root.querySelectorAll('input[type="number"]:not([inputmode])').forEach(function(el){el.setAttribute("inputmode","decimal");});
/*v169E適配:M09註解稱pattern數字者亦補,舊版只處理type=number;pattern含0-9/\\d者補numeric(不改值/驗證)*/
root.querySelectorAll('input[pattern]:not([inputmode]):not([type="number"])').forEach(function(el){var p=el.getAttribute("pattern")||"";if(/0-9|\\d/.test(p))el.setAttribute("inputmode","numeric");});}
_inputModes(document);
try{var _moT=null,_moRoots=[];new MutationObserver(function(recs){/*v170E 適配效能:舊版任一DOM變動(含舞台SVG每幀dyn更新)300ms後全文件掃input;改只收集新增節點掃描,舞台內變動忽略*/
for(var i=0;i<recs.length;i++){var t=recs[i].target;if(t&&t.closest&&t.closest("#stage"))continue;
recs[i].addedNodes.forEach(function(n){if(n.nodeType===1&&!(n.closest&&n.closest("#stage")))_moRoots.push(n);});}
if(!_moRoots.length||_moT)return;_moT=setTimeout(function(){_moT=null;var roots=_moRoots;_moRoots=[];
roots.forEach(function(n){if(n.isConnected){if(n.matches&&n.matches("input"))_inputModes(n.parentNode||document);else _inputModes(n);}});},300);}).observe(document.body,{childList:true,subtree:true});}catch(e){}
window.__v167Mobile={clampWins:_clampWins,small:_small};
}catch(e){}})();
