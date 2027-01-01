/* v197 張書維指定追加（與原版規則分開揭露，非原版行為）：
   倉庫窗（這裡是倉庫啦~）與定價窗（商品價格設定）清單標題可點擊排序＋數量即時更新。
   - 標題點一下升冪、再點同欄降冪，標題顯示 ▲/▼；商品名稱依繁中注音定序
     （Intl.Collator 'zh-Hant-u-co-zhuyin'），數值欄依數值，同值以原商品順序穩定排序。
   - 排序狀態保留當次開啟期間（重開窗保留、重新整理頁面重置）；原版「排序」鈕保留不動，
     按原版排序鈕會清除本追加的標題排序，回到原版存貨升冪＋清除勾選行為。
   - 勾選/進貨量/滑桿/全選/進貨暫存→確定流程不變：勾選與暫存以商品 id 綁定（原 _d88WhSel/_d91WhStage），
     本模組只重排 DOM 列序、不動資料。
   - 即時更新：窗開著時每 250ms 檢查、rAF 合併，只改有變動的文字節點（不整表重建）；
     排序中數量變化不自動重排（列不跳），只更新數字；再點標題才依新數值重排。
   - 定價窗同類清單（商品名稱/售價/成本/百分比/數量/容量/倉庫存貨）一併做標題排序＋即時更新。
*/
(function(){
"use strict";
var WH_LABELS=["商品名稱","存貨量","進貨量","單價"];
var CG_LABELS=["商品名稱","售價 / 成本","百分比","數量 / 容量","倉庫存貨"];
var whSort={col:-1,dir:1}, cgSort={col:-1,dir:1};
var collator;
try{collator=new Intl.Collator("zh-Hant-u-co-zhuyin");}
catch(e){collator=new Intl.Collator("zh-Hant");}
function $(s,r){return (r||document).querySelector(s);}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));}
function setText(el,txt){if(el&&el.textContent!==String(txt))el.textContent=String(txt);}
function prodIndex(id){for(var i=0;i<PRODUCTS.length;i++)if(PRODUCTS[i].id===id)return i;return 9999;}

/* ---------- 樣式（只加游標/箭頭/豎版欄寬微調，不改原版版面） ---------- */
var st=document.createElement("style");
st.textContent=
"[data-v197-head]{cursor:pointer;pointer-events:auto!important;user-select:none;-webkit-user-select:none;touch-action:manipulation}"+
"[data-v197-head]:hover{text-decoration:underline}"+
"[data-v197-head] .v197-arrow{font-size:8px;vertical-align:2px}"+
"@media (orientation:portrait) and (max-width:600px){"+
" html.v184-p body [data-dfm88='setcargo'] .v158-cargocols{grid-template-columns:1fr 76px 46px 68px 56px!important}"+
" [data-v197-head]{min-height:20px}}";
(document.head||document.documentElement).appendChild(st);

/* ---------- 排序鍵 ---------- */
function whQtyInput(){var q=$("#d88WhQty");var v=q?Math.round(+q.value||0):0;return Math.max(0,Math.min(500,v));}
function whKey(p,col){
  if(col===0)return p.name;
  if(col===1)return Math.trunc(+(G.warehouse||{})[p.id]||0);
  if(col===2)return Math.trunc(+((typeof _d91WhStage!=="undefined"?_d91WhStage:{})[p.id])||0);
  return priceBaseOf(p);
}
function cgKey(s,q,col){
  if(col===0)return q.name;
  if(col===1)return priceOf(s,q);
  if(col===2)return markupOf(s,q);
  if(col===3)return Math.trunc(+((s.shelfStock||{})[q.id])||0);
  return Math.trunc(+((G.warehouse||{})[q.id])||0);
}
function compareKeys(a,b,col,dir,ia,ib){
  var c=(col===0)?collator.compare(String(a),String(b)):(a-b);
  if(c!==0)return c*dir;
  return ia-ib; /* 同值穩定：原商品順序 */
}
function applyWhSort(root){
  if(whSort.col<0)return;
  var list=$(".dfm88-list",root);if(!list)return;
  var rows=$$("[data-d88-whrow]",list).map(function(el){return el.closest(".dfm88-listrow");}).filter(Boolean);
  var decorated=rows.map(function(row){
    var id=$("[data-d88-whrow]",row).dataset.d88Whrow;
    return {row:row,id:id,idx:prodIndex(id),key:whKey(P[id],whSort.col)};
  });
  decorated.sort(function(a,b){return compareKeys(a.key,b.key,whSort.col,whSort.dir,a.idx,b.idx);});
  var top=list.scrollTop;
  decorated.forEach(function(d){list.appendChild(d.row);});
  list.scrollTop=top;
}
function applyCgSort(root){
  if(cgSort.col<0)return;
  var s=(typeof store==="function")?store():null;if(!s)return;
  var list=$(".dfm88-list",root);if(!list)return;
  var rows=$$("[data-d88-cargorow]",list);
  var decorated=rows.map(function(row){
    var i=+row.dataset.d88Cargorow;
    return {row:row,idx:i,key:cgKey(s,PRODUCTS[i],cgSort.col)};
  });
  decorated.sort(function(a,b){return compareKeys(a.key,b.key,cgSort.col,cgSort.dir,a.idx,b.idx);});
  var top=list.scrollTop;
  decorated.forEach(function(d){list.appendChild(d.row);});
  list.scrollTop=top;
}

/* ---------- 標題增強 ---------- */
function paintHead(cells,labels,state){
  cells.forEach(function(cell,i){
    var arrow=(state.col===i)?'<span class="v197-arrow">'+(state.dir>0?"▲":"▼")+"</span>":"";
    var html=labels[i]+arrow;
    if(cell.innerHTML!==html)cell.innerHTML=html;
    cell.setAttribute("aria-label",labels[i]+(state.col===i?(state.dir>0?"，目前升冪排序，再點改降冪":"，目前降冪排序，再點改升冪"):"，點一下排序"));
  });
}
function visibleRoot(kind){
  var roots=$$('[data-dfm88="'+kind+'"]');
  for(var i=0;i<roots.length;i++)if(roots[i].getClientRects().length)return roots[i];
  return roots[0]||null;
}
/* v197 修多選漏進貨保險：藍底勾選(DOM)與選取集合(_d88WhSel)脫節時以畫面勾選為準同步，
   按進貨/清除前先同步，確保多選幾項進幾項。根因修在 dfm-forms openWarehouse88。 */
function syncWhSelFromDom(root){
  if(!root||typeof _d88WhSel==="undefined")return;
  var checked=$$("input[data-d88-whsel]:checked",root).map(function(c){return c.dataset.d88Whsel;});
  var same=checked.length===_d88WhSel.size&&checked.every(function(id){return _d88WhSel.has(id);});
  if(same)return;
  _d88WhSel.clear();
  checked.forEach(function(id){_d88WhSel.add(id);});
}
function enhance(kind){
  var root=visibleRoot(kind);
  if(!root)return null;
  var head=(kind==="warehouse")?$("#d88WhTitle",root):$(".v158-colhead",root);
  if(!head)return null;
  var cells=$$(".v158-col",head);
  var labels=(kind==="warehouse")?WH_LABELS:CG_LABELS;
  var state=(kind==="warehouse")?whSort:cgSort;
  if(cells.length!==labels.length)return null;
  var fresh=false;
  cells.forEach(function(cell,i){
    if(cell.dataset.v197Head===kind+":"+i)return;
    fresh=true;
    cell.dataset.v197Head=kind+":"+i; /* 標記值即 kind:i，不可再 setAttribute 空值覆蓋，否則每次 tick 重複綁 listener 一點跳多次 */
    cell.setAttribute("role","button");
    cell.setAttribute("tabindex","0");
    cell.title="點一下依「"+labels[i]+"」排序（張書維指定追加）";
    var act=function(){
      if(state.col===i)state.dir=-state.dir;else{state.col=i;state.dir=1;}
      paintHead(cells,labels,state);
      if(kind==="warehouse")applyWhSort(root);else applyCgSort(root);
    };
    cell.addEventListener("click",function(e){e.stopPropagation();act();});
    cell.addEventListener("keydown",function(e){
      if(e.key==="Enter"||e.key===" "){e.preventDefault();e.stopPropagation();act();}
    });
  });
  paintHead(cells,labels,state);
  if(fresh){ /* 窗重建（全選/清除/進貨/重開）後套用保留的排序狀態 */
    if(kind==="warehouse")applyWhSort(root);else applyCgSort(root);
  }
  return root;
}

/* 原版「排序」鈕：保留原行為（存貨升冪＋清除勾選），同時清除本追加標題排序，避免兩套排序打架 */
document.addEventListener("click",function(e){
  if(!e.target||!e.target.closest)return;
  var b=e.target.closest('[data-d88-wh="sort"]');
  if(b){whSort.col=-1;whSort.dir=1;return;}
  if(e.target.closest('[data-d88-wh="apply"],[data-d88-wh="clear"]')){
    syncWhSelFromDom(visibleRoot("warehouse"));
  }
},true);

/* ---------- 即時更新（只改變動文字節點） ---------- */
function liveWarehouse(root){
  if(typeof G==="undefined"||!G||typeof PRODUCTS==="undefined")return;
  syncWhSelFromDom(root);
  if(!G.warehouse||typeof G.warehouse!=="object")G.warehouse={};
  var q=whQtyInput();
  var stage=(typeof _d91WhStage!=="undefined")?_d91WhStage:{};
  var selIds=(typeof _d88WhSel!=="undefined")?Array.from(_d88WhSel).filter(function(id){return P[id];}):[];
  var stageEntries=Object.entries(stage).filter(function(e){return P[e[0]]&&e[1]>0;});
  var stageUnits=stageEntries.reduce(function(a,e){return a+e[1];},0);
  var units=selIds.length*q;
  var raw=(typeof _whMoney==="function")?_whMoney(selIds.map(function(id){return [id,q];})):0;
  /* 累計價格只計已暫存（與 main.js _whFix 最終顯示一致：預估=選取x數量、累計=暫存） */
  var cum=(typeof _whMoney==="function")?_whMoney(stageEntries):0;
  try{G.warehouseCap=warehouseCapCalc();}catch(e){}
  var used=warehouseUsed();
  var last=G.warehouseCap-used-stageUnits;
  var pre=$("#d88WhPreUnit",root);
  setText(pre,units);
  if(pre)pre.style.background=(last-units<0)?"#ff0000":"";
  setText($("#d88WhLast",root),last);
  var capFld=$(".dfm88-fld:not([id])",root);
  if(capFld&&/^-?\d+$/.test(capFld.textContent.trim()))setText(capFld,G.warehouseCap);
  setText($("#d88WhPreMoney",root),raw+"元");
  setText($("#d88WhMoney",root),cum+"元");
  var cashEl=$("#d88WhCash",root);
  if(cashEl){
    var proj=(typeof _cashNorm==="function"?_cashNorm(G.cash):G.cash)+((typeof _d91WhPaid!=="undefined")?_d91WhPaid:0)-cum-raw;
    setText(cashEl,proj+"元");
    cashEl.style.background=proj<0?"#ff0000":"";
  }
  var qtyEl=$("#d88WhQty",root),trackEl=$("#d88WhTrack",root),applyBtn=$('[data-d88-wh="apply"]',root);
  if(qtyEl)qtyEl.disabled=!selIds.length;
  if(trackEl)trackEl.disabled=!selIds.length;
  if(applyBtn){applyBtn.disabled=!selIds.length;
    var wi=selIds.length?107:108;
    if(applyBtn.dataset.whImg!==String(wi)&&typeof csbtnImg==="function"){
      applyBtn.dataset.whImg=String(wi);
      applyBtn.innerHTML=csbtnImg(wi,"進貨","width:40px;height:40px")||"進貨";
    }}
  var total=$("#d88WhUnitTotal",root);
  if(total){
    var tc=$$(".v158-col",total);
    if(tc.length===4){setText(tc[1],used);setText(tc[2],"+ "+stageUnits);setText(tc[3],"= "+(used+stageUnits));}
  }
  $$("[data-d88-whrow]",root).forEach(function(el){
    var id=el.dataset.d88Whrow,p=P[id];if(!p)return;
    var cols=$$(".v158-col",el);if(cols.length!==4)return;
    setText(cols[1],Math.trunc(+(G.warehouse||{})[id]||0));
    setText(cols[2],Math.trunc(+stage[id]||0)); /* 列進貨量只顯示已暫存，同 _whFix */
    setText(cols[3],priceBaseOf(p));
  });
}
function liveSetCargo(root){
  if(typeof G==="undefined"||!G||typeof store!=="function")return;
  var s=store();if(!s)return;
  $$("[data-d88-cargorow]",root).forEach(function(row){
    var i=+row.dataset.d88Cargorow,q=PRODUCTS[i];if(!q)return;
    var cols=$$(".v158-col",row);if(cols.length!==5)return;
    setText(cols[1],priceOf(s,q)+" / "+priceBaseOf(q));
    setText(cols[2],markupOf(s,q)+" %");
    setText(cols[3],Math.trunc(+((s.shelfStock||{})[q.id])||0)+" / "+(typeof shelfCap==="function"?shelfCap(s,q.id):0));
    setText(cols[4],Math.trunc(+((G.warehouse||{})[q.id])||0));
  });
  var idx=(typeof _d88CargoIdx!=="undefined")?_d88CargoIdx:0;
  var p=PRODUCTS[idx];
  if(p){
    setText($("#d88CargoQty",root),Math.trunc(+((s.shelfStock||{})[p.id])||0));
    setText($("#d88CargoWh",root),Math.trunc(+((G.warehouse||{})[p.id])||0));
    var nm=$("#d88CargoName",root);
    if(nm)nm.style.background=((s.shelfStock||{})[p.id]||0)>0?"#ffff00":"#f0e8d8";
  }
}
var rafPending=false,lastLive=0;
function tick(){
  if(rafPending)return;
  rafPending=true;
  requestAnimationFrame(function(){
    rafPending=false;
    try{
      var wh=enhance("warehouse");
      var cg=enhance("setcargo");
      var now=Date.now();
      if(now-lastLive>=200){ /* 數量即時更新節流 200ms，標題增強即時 */
        lastLive=now;
        if(wh)liveWarehouse(wh);
        if(cg)liveSetCargo(cg);
      }
    }catch(e){/* 即時更新失敗不影響遊戲本體 */}
  });
}
setInterval(tick,250);
/* 窗開啟/重建後立刻增強標題，不等下一個 250ms */
var mo=new MutationObserver(function(){tick();});
function startObserve(){if(document.body)mo.observe(document.body,{childList:true,subtree:true});}
if(document.body)startObserve();else document.addEventListener("DOMContentLoaded",startObserve);
window.__v197={whSort:whSort,cgSort:cgSort,enhance:enhance,tick:tick};
})();
