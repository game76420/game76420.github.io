"use strict";
/* v155 F組 主選單/財務/音效/文案/小遊戲/手機。證據見 audit_v155/audit_f.md。
   原版 cs.exe 只靜態分析,未執行。 */
(function(){
if(window._v155F)return;window._v155F=true;
window._v155FStats={postProcessed:0};

/* F155-11 TSellCheck LastMonthList/ThisMonthList DFM Enabled=False
   (0x356785/0x3568a7):dfm89 版 listbox 仍可聚焦/點選,補 aria-disabled
   並移出 Tab 序、停用指標選取(繪製保留)。 */
function postProcess(){
  var changed=0;
  document.querySelectorAll('[data-dfm89-form="TSellCheck"] [data-dfm89="LastMonthList"],[data-dfm89-form="TSellCheck"] [data-dfm89="ThisMonthList"]').forEach(function(el){
    if(el.getAttribute("aria-disabled")!=="true"){el.setAttribute("aria-disabled","true");changed++;}
    if(el.tabIndex!==-1){el.tabIndex=-1;changed++;}
    if(el.style.pointerEvents!=="none"){el.style.pointerEvents="none";changed++;}
  });
  if(changed)window._v155FStats.postProcessed+=changed;
}
var _queued=false;
function queueProcess(){
  if(_queued)return;_queued=true;
  requestAnimationFrame(function(){_queued=false;postProcess();});
}
function startObserver(){
  if(!document.body)return;
  new MutationObserver(queueProcess).observe(document.body,{childList:true,subtree:true});
  postProcess();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startObserver);
else startObserver();

/* HTML適配(分開計):手機橫版(844x390)打地鼠取消鈕在捲動區外,
   緊縮標題/間距使九宮格+取消入鏡;財務分店下拉粗指標觸控區 44px。 */
var st=document.createElement("style");
st.textContent=
"@media (max-height:480px) and (orientation:landscape){"+
"#gGrid{gap:6px!important;grid-template-columns:repeat(3,62px)!important}"+
"#gGrid button{height:62px!important}"+
"#overlayBox h2{font-size:17px!important}"+
"#gCancel{min-height:40px;padding:4px 18px}"+
"}"+
"@media (pointer:coarse){#finStoreBox,#sellStoreBox{min-height:44px}}";
(document.head||document.documentElement).appendChild(st);
})();
