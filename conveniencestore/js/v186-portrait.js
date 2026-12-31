/* v186 手機直版修正。速度鈕維持原本位置（頂部選單）。 */
(function(){var s=document.createElement("style");s.textContent="html.v184-p.v184-game #msgBar{font-size:12px!important;line-height:1.35!important}html.v184-p.v184-game #menubar button{padding-left:8px!important;padding-right:8px!important;min-width:0!important;font-size:14px!important}";document.head.appendChild(s);})();
/* v186b 直版各視窗修正 */
(function(){
var s=document.createElement("style"),P="html.v184-p ",W=P+"#winLayer>.cs-win:not(:has(.v158-win,.form-choice-store))";
s.textContent="@media (orientation:portrait) and (max-width:600px){"+
/* 浮動小窗：去掉整寬米色底，置中 */
W+"{background:transparent!important;border:0!important;box-shadow:none!important;pointer-events:none}"+
W+">*{pointer-events:auto;margin-left:auto!important;margin-right:auto!important}"+
/* 專家對話：靠下，不蓋住上方內容 */
P+"#winLayer>.cs-win:has(>.v152-speech){top:auto!important;bottom:8px!important;height:auto!important}"+
/* 開店步驟：清單是清單，不套大按鈕樣式 */
P+".cs-win [role=list] :is(button,[role=listitem]){min-height:32px!important;height:32px!important;line-height:32px!important;padding:0 2px!important;margin:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;font-size:14px!important}"+
/* 商店編輯器：編輯時收起分頁列，不再互相遮擋；清單字放大 */
"html.v186-edit.v184-p #v184nav{display:none!important}"+
P+"#layoutBar{bottom:env(safe-area-inset-bottom,0px)!important}"+
"html.v184-p:has(#winLayer .v152-speech) #msgBar{display:none!important}"+
/* 開局選地點：專家貼底，不蓋住按鈕 */
P+".city-guide-opening{bottom:4px!important}"+
"body:has(.city-guide-opening,.form-choice-store) #btnQuickTest{display:none!important}}";
document.head.appendChild(s);
setInterval(function(){var e=document.getElementById("layoutBar");document.documentElement.classList.toggle("v186-edit",!!e&&e.offsetHeight>0);},300);
})();
/* 選好地後收起都市計劃專家，否則會蓋住「買下這塊地」 */
(function(){var s=document.createElement("style");s.textContent="@media (orientation:portrait) and (max-width:600px){body:has(#btnBuyLand:enabled) .city-guide-opening{display:none!important}}";document.head.appendChild(s);})();
/* 「確定要蓋嗎」對話底圖被等比縮小，文字跑出泡泡：恢復原版填滿比例 */
(function(){var s=document.createElement("style");s.textContent="@media (orientation:portrait) and (max-width:600px){#overlayBox .checkset-stage img{object-fit:fill!important}}";document.head.appendChild(s);})();
/* 徵才等直長小窗：往上貼齊、可捲動，底部按鈕不再被切掉 */
(function(){var s=document.createElement("style"),W="html.v184-p.v184-game #winLayer>.cs-win:not(:has(.v158-win,.v152-speech,.form-choice-store))";
s.textContent="@media (orientation:portrait) and (max-width:600px){"+W+"{top:4px!important;max-height:calc(100% - 8px)!important;overflow-y:auto!important}html.v184-p:has("+W.slice(13)+") #msgBar{display:none!important}}";
document.head.appendChild(s);})();
/* 徵才職務圓鈕縮小，避免互相重疊 */
(function(){var s=document.createElement("style");s.textContent="@media (orientation:portrait) and (max-width:600px){html.v184-p #winLayer>.cs-win:not(:has(.v158-win)) input[type=radio]{width:16px!important;height:16px!important}}";document.head.appendChild(s);})();
/* 進貨清單／定價：表格改成一項商品一張卡片。徵才：放大 1.35 倍。 */
(function(){
var s=document.createElement("style"),T="html.v184-p #winLayer table.form-stock",R=T+" tr:not(:first-child)",C=R+">td:nth-child";
s.textContent="@media (orientation:portrait) and (max-width:600px){"+
T+","+T+">tbody{display:block!important;width:100%!important;min-width:0!important;border:0!important}"+
T+" tr:first-child{display:none!important}"+
R+"{height:auto!important;grid-auto-rows:max-content;display:grid!important;grid-template-columns:1fr 1fr;gap:6px;margin:0 0 8px;padding:8px;border:1px solid #b9a97f;border-radius:10px;background:#fffaf0}"+
R+">td{display:block!important;height:auto!important;max-height:none!important;overflow:visible!important;width:auto!important;min-width:0!important;border:0!important;padding:0!important;text-align:left!important;font-size:14px}"+
C+"(1){grid-column:1/-1}"+C+"(1)>br{display:none}"+C+"(1)>.small{margin-left:8px}"+
C+"(2)::before{content:'成本／售價　'}"+C+"(3)::before{content:'架上／倉庫　'}"+
C+"(4)::before{content:'售價%';display:block}"+C+"(5)::before{content:'進貨量';display:block}"+
R+" input{width:100%!important;box-sizing:border-box;min-height:40px;font-size:16px}"+
C+"(6){grid-column:1/-1;display:flex!important;flex-wrap:wrap;gap:6px}"+
C+"(6) button{flex:1;min-height:40px;white-space:nowrap}"+
"}";
document.head.appendChild(s);
})();
/* 各功能面板的手機版面（只在直版手機生效） */
(function(){
var s=document.createElement("style"),B="html.v184-p #winLayer .v158-body",O=B+" .dfm88-openbar",btn=O+">button",
ops=O+":has([data-dfm88-open$='TChoiceStoreType'])",R=B+" table.form-branch tr:not(:first-child)";
s.textContent="@media (orientation:portrait) and (max-width:600px){"+
/* 功能鈕：圖上字下；一般面板排成可左右滑的一列，營運面板排三欄 */
O+"{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;gap:6px!important;padding:6px!important;flex:none!important;max-height:none!important}"+
btn+"{flex:0 0 84px!important;height:68px!important;min-height:68px!important;padding:36px 2px 2px!important;font-size:12px!important;line-height:14px!important;white-space:normal!important;text-align:center!important;background-position:center 4px!important;background-repeat:no-repeat!important;background-size:30px 30px!important;overflow:hidden}"+
btn+"[data-v183icon=none]{padding:2px!important}"+btn+"[data-v183icon=none]::before{display:none!important}"+
ops+"{display:grid!important;grid-template-columns:repeat(3,1fr);overflow:visible!important}"+
/* 段落切換：等寬、固定在上方 */
B+" .stock-jump{display:flex!important;gap:4px;position:sticky;top:0;z-index:5;background:#f0e8d8;padding:4px 0}"+B+" .stock-jump button{flex:1;min-height:44px}"+
B+" table{max-width:100%!important;width:100%!important;font-size:13px}"+
B+" select{min-height:40px;font-size:15px;max-width:100%}"+
/* 連鎖排名：一家一張卡片 */
B+" table.form-branch,"+B+" table.form-branch>tbody{display:block!important}"+B+" table.form-branch tr:first-child{display:none!important}"+
R+"{display:grid!important;grid-template-columns:28px 1fr auto;gap:4px 8px;margin-bottom:8px;padding:8px;border:1px solid #b9a97f;border-radius:10px;background:#fffaf0}"+
R+">td{display:block!important;width:auto!important;height:auto!important;border:0!important;padding:0!important;text-align:left!important}"+
R+">td:nth-child(3){grid-column:1/-1;grid-row:2}"+R+">td:nth-child(4)::before{content:'店數 '}"+R+">td:nth-child(5){grid-column:1/-1}"+R+">td:nth-child(5)::before{content:'資金 '}}";
document.head.appendChild(s);
})();
/* 面板細修：拿掉空白方塊圖示、排名卡片文字用滿寬度 */
(function(){var s=document.createElement("style"),B="html.v184-p #winLayer .v158-body";
s.textContent="@media (orientation:portrait) and (max-width:600px){"+B+" .dfm88-openbar>button[data-v183icon=none]{background-image:none!important}"+B+" .dfm88-openbar>button[data-v183icon=none]::after,"+B+" .dfm88-openbar>button[data-v183icon=none]>:is(img,span){display:none!important}"+B+" table.form-branch tr>td:nth-child(3) *{width:auto!important;max-width:none!important}}";
document.head.appendChild(s);})();
/* 子視窗依手機可用空間等比放大（最多 2 倍），只在直版手機 */
(function(){
var mq=matchMedia("(orientation:portrait) and (max-width:600px)");
function fit(){
  var L=document.getElementById("winLayer");if(!L)return;
  [].forEach.call(L.querySelectorAll(":scope>.cs-win>[data-d94-outer]"),function(e){
    if(!mq.matches){if(e.dataset.v186z){e.style.removeProperty("zoom");delete e.dataset.v186z;}return;}
    var d=e.dataset.d94Outer.split("x"),H=L.clientHeight||innerHeight;
    var z=Math.min(2,(innerWidth-12)/+d[0],(H-16)/Math.max(+d[1],e.scrollHeight));
    if(z>0&&e.dataset.v186z!==z.toFixed(2)){e.dataset.v186z=z.toFixed(2);e.style.setProperty("zoom",z.toFixed(2),"important");}
  });
}
setInterval(fit,300);
})();
/* 商店編輯器直版：上方名稱與金額，左貨品清單、右資訊，底部工具鈕 */
(function(){
var mq=matchMedia("(orientation:portrait) and (max-width:600px)");
setInterval(function(){var st=document.querySelector("#layoutBar .sedit-stage");if(!st)return;var i=0;
[].forEach.call(st.children,function(c){if(!/bg-tile/.test(c.className)){if(mq.matches)c.setAttribute("data-r",i);else c.removeAttribute("data-r");i++;}});},300);
var s=document.createElement("style"),S="html.v184-p #layoutBar .sedit-stage",q=function(n){return S+">[data-r='"+n+"']";},
css="@media (orientation:portrait) and (max-width:600px){"+
S+"{display:grid!important;grid-template-columns:repeat(10,1fr);grid-template-rows:40px repeat(4,38px) 44px 52px;gap:4px;padding:4px!important;height:auto!important;width:100%!important;zoom:1!important;transform:none!important;background:#eee8b0}"+
S+">[data-r]{position:static!important;width:auto!important;height:auto!important;min-width:0!important;margin:0!important;transform:none!important;font-size:14px!important;line-height:1.3!important}"+
S+">.sedit-bg-tile,"+S+">.se-lab,"+S+">.se-ico{display:none!important}"+
S+">.se-fld{display:flex!important;align-items:center;justify-content:space-between;padding:0 6px!important;overflow:hidden;white-space:nowrap}"+
q(1)+"{grid-area:1/1/2/7}"+q(9)+"{grid-area:1/7/2/11}"+
q(10)+"{grid-area:2/1/6/6;overflow:auto!important;background:#f0e8d8}"+
q(10)+" *{font-size:16px!important;line-height:34px!important;height:auto!important}"+
q(3)+"{grid-area:2/6/3/11}"+q(5)+"{grid-area:3/6/4/11}"+q(7)+"{grid-area:4/6/5/11}"+
q(5)+"::before{content:'價格'}"+q(7)+"::before{content:'花費'}"+
q(17)+"{grid-area:5/6/6/11}"+
q(13)+"{grid-area:6/1/7/3}"+q(14)+"{grid-area:6/3/7/5}"+q(15)+"{grid-area:6/5/7/7}"+
q(11)+"{grid-area:6/7/7/9}"+q(12)+"{grid-area:6/9/7/11}"+
q(18)+"{grid-area:7/1/8/3}"+q(19)+"{grid-area:7/3/8/5}"+q(20)+"{grid-area:7/5/8/7}"+q(22)+"{grid-area:7/7/8/9}"+q(21)+"{grid-area:7/9/8/11}"+
S+">button{padding:2px!important;overflow:hidden}"+S+">button img{width:100%!important;height:40px!important;object-fit:contain!important}}";
s.textContent=css;document.head.appendChild(s);
})();
(function(){var s=document.createElement("style");s.textContent="@media (orientation:portrait) and (max-width:600px){html.v184-p body #layoutBar#layoutBar.form-sedit.sedit-frame{height:340px!important;min-height:340px!important;max-height:calc(100dvh - 100px)!important;overflow:auto!important}html.v184-p body #layoutBar#layoutBar>.sedit-stage{height:324px!important;min-height:324px!important;max-height:none!important;aspect-ratio:auto!important}html.v186-edit.v184-p #winLayer>.cs-win:has(>.v152-speech){display:none!important}}";document.head.appendChild(s);})();
