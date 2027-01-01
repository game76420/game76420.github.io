/* v198 張書維指定追加（與原版規則分開揭露，非原版行為）：
   倉庫清單（這裡是倉庫啦~）與定價清單（商品價格設定）改 Excel 式選取：
   - 單擊（觸控單點）＝單選，清掉其他選取；點已單選的那列仍保持單選（不取消）。
   - Shift+點＝以錨點（上次單擊/Ctrl 點的那列）到點擊列、依目前顯示順序
     （含 v197 標題排序後順序）連續範圍選取，取代原選取；Shift 不移動錨點，
     可再 Shift+點縮小/放大範圍。Ctrl+Shift+點＝把範圍加進原選取。
   - Ctrl+點（Mac Cmd 一併）＝加選/取消單項，並把錨點移到該列。
   - 全選鈕保留原行為；原版排序鈕保留（存貨升冪＋清除勾選，錨點一併清除）。
   - 觸控多選：長按一列（約 0.5 秒不移動）＝加選/取消該列並進入多選模式，
     之後單點都是加選/取消；畫面出現「多選中（N）・點此結束」小鈕，點它結束
     多選模式（選取保留），之後單點回到單選。滑鼠單擊也會結束多選模式。
   - 鍵盤空白鍵勾選維持既有加選/取消（detail=0 的合成 click 視為 Ctrl 點）。
   - 錨點列加橘色內框（Excel 作用儲存格概念，指定追加）；藍底勾選與選取集合
     永遠同步（倉庫 _d88WhSel＋checkbox checked、定價 _d88CargoSel＋.sel）。
   - 定價窗雙擊開倉庫、批次改價（以選取集合為準）、倉庫進貨暫存→確定、
     v197 標題排序/數量即時更新/重開保留選取，全部不變。
*/
(function(){
"use strict";
var whAnchor=null;      /* 倉庫錨點商品 id */
var cgAnchor=null;      /* 定價錨點商品 index */
var whMulti=false,cgMulti=false;   /* 觸控長按多選模式 */
var suppressClick=null; /* 長按後吞掉隨後 click {kind,key,until} */
var cgLastTap={i:-1,t:0}; /* 定價雙擊開倉庫（鏡射原 onclick 450ms 判定） */
function $(s,r){return (r||document).querySelector(s);}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));}
function visibleRoot(kind){
  var roots=$$('[data-dfm88="'+kind+'"]');
  for(var i=0;i<roots.length;i++)if(roots[i].getClientRects().length)return roots[i];
  return roots[0]||null;
}

var st=document.createElement("style");
st.textContent=
"[data-dfm88='warehouse'] .dfm88-listrow,[data-dfm88='setcargo'] .dfm88-listrowbtn{"+
"user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}"+
".v198-anchor{box-shadow:inset 0 0 0 2px #ff8c00!important}"+
".v198-multipill{position:absolute;right:8px;bottom:34px;z-index:60;"+
"background:#0b5cad;color:#fff;border:1px solid #084a8a;border-radius:999px;"+
"padding:8px 14px;font-size:14px;font-weight:700;cursor:pointer;"+
"box-shadow:0 3px 10px rgba(0,0,0,.35);touch-action:manipulation}"+
"@media (orientation:portrait) and (max-width:600px){.v198-multipill{bottom:196px}}";
(document.head||document.documentElement).appendChild(st);

/* ---------- 倉庫 ---------- */
function whDisplayIds(root){
  return $$("[data-d88-whrow]",root).map(function(el){return el.dataset.d88Whrow;});
}
function paintWh(root){
  if(!root)return;
  $$("[data-d88-whrow]",root).forEach(function(el){
    var id=el.dataset.d88Whrow,row=el.closest(".dfm88-listrow");
    if(!row)return;
    var cb=row.querySelector("input[type=checkbox]");
    if(cb)cb.checked=(typeof _d88WhSel!=="undefined")&&_d88WhSel.has(id);
    row.classList.toggle("v198-anchor",id===whAnchor);
  });
  paintPill("warehouse",root);
}
function applyWh(root,ids){
  if(typeof _d88WhSel==="undefined")return;
  _d88WhSel.clear();
  ids.forEach(function(id){_d88WhSel.add(id);});
  paintWh(root);
  /* 立刻刷新預估進貨量/金額/按鈕可用狀態：借既有數量欄 input 處理（updLight），
     v197 即時更新也會在 200ms 內再校正一次，兩邊公式一致。 */
  var q=$("#d88WhQty",root),tr=$("#d88WhTrack",root),ap=$('[data-d88-wh="apply"]',root);
  if(q)q.disabled=false;
  if(q)q.dispatchEvent(new Event("input",{bubbles:true}));
  if(q)q.disabled=!_d88WhSel.size;
  if(tr)tr.disabled=!_d88WhSel.size;
  if(ap)ap.disabled=!_d88WhSel.size;
  var list=$(".dfm88-list",root);
  if(list)list.setAttribute("aria-label","商品清單，已勾選 "+_d88WhSel.size+" 種，單擊單選，Shift 連續多選，Ctrl 加選，長按進入多選");
}
function whClick(root,id,e){
  var ids=whDisplayIds(root);
  var isTouch=e.pointerType==="touch"||e.pointerType==="pen";
  var toggle=(e.ctrlKey||e.metaKey)||e.detail===0||(whMulti&&isTouch);
  if(e.shiftKey&&whAnchor&&ids.indexOf(whAnchor)>=0&&_d88WhSel.size>0){
    var a=ids.indexOf(whAnchor),b=ids.indexOf(id);
    var range=ids.slice(Math.min(a,b),Math.max(a,b)+1);
    if(e.ctrlKey||e.metaKey){
      var merged=new Set(_d88WhSel);range.forEach(function(x){merged.add(x);});
      applyWh(root,Array.from(merged));
    }else applyWh(root,range);
    return; /* Shift 不移動錨點 */
  }
  if(toggle){
    var next=new Set(_d88WhSel);
    if(next.has(id))next.delete(id);else next.add(id);
    whAnchor=id;
    applyWh(root,Array.from(next));
  }else{
    if(!isTouch)whMulti=false;
    whAnchor=id;
    applyWh(root,[id]);
  }
}

/* ---------- 定價 ---------- */
function cgDisplayIdx(root){
  return $$("[data-d88-cargorow]",root).map(function(el){return +el.dataset.d88Cargorow;});
}
function paintCg(root){
  if(!root)return;
  $$("[data-d88-cargorow]",root).forEach(function(el){
    var i=+el.dataset.d88Cargorow;
    var sel=(typeof _d88CargoSel!=="undefined")&&_d88CargoSel.has(i);
    el.classList.toggle("sel",!!sel);
    el.setAttribute("aria-selected",String(!!sel));
    el.classList.toggle("v198-anchor",i===cgAnchor);
  });
  paintPill("setcargo",root);
}
/* 明細欄刷新：鏡射 dfm-forms openSetCargo88 的 _updDetail（欄位與公式不變） */
function cgDetail(root,idx){
  if(typeof store!=="function"||typeof PRODUCTS==="undefined")return;
  var s=store();if(!s)return;
  var q=PRODUCTS[idx];if(!q)return;
  var img=$("#d88CargoImg",root);if(img)img.src="image/cscd/"+idx+".jpg";
  var nm=$("#d88CargoName",root);
  if(nm){nm.textContent=q.name;nm.title=q.name;
    nm.style.background=((s.shelfStock||{})[q.id]||0)>0?"#ffff00":"#f0e8d8";}
  var co=$("#d88CargoCost",root);if(co)co.textContent=priceBaseOf(q)+"元";
  var me=$("#d88MoneyEdit",root);if(me)me.value=priceOf(s,q);
  var pe=$("#d88PercentEdit",root);if(pe)pe.value=markupOf(s,q);
  var qt=$("#d88CargoQty",root);if(qt)qt.textContent=String(Math.trunc(+((s.shelfStock||{})[q.id])||0));
  var wh=$("#d88CargoWh",root);if(wh)wh.textContent=String(Math.trunc(+((G.warehouse||{})[q.id])||0));
  var sc=$("#d88CargoScroll",root);
  if(sc){sc.value=idx;sc.setAttribute("aria-valuetext",q.name);}
  var lb=$(".dfm88-list",root);
  if(lb)lb.setAttribute("aria-activedescendant","d88CargoRow"+idx);
}
function applyCg(root,idxs,focusIdx){
  if(typeof _d88CargoSel==="undefined")return;
  _d88CargoSel.clear();
  idxs.forEach(function(i){_d88CargoSel.add(i);});
  if(typeof _d88CargoIdx!=="undefined")_d88CargoIdx=focusIdx;
  paintCg(root);
  cgDetail(root,focusIdx);
}
function cgClick(root,i,e){
  var disp=cgDisplayIdx(root);
  var isTouch=e.pointerType==="touch"||e.pointerType==="pen";
  var toggle=(e.ctrlKey||e.metaKey)||e.detail===0||(cgMulti&&isTouch);
  if(e.shiftKey&&cgAnchor!==null&&disp.indexOf(cgAnchor)>=0&&_d88CargoSel.size>0){
    var a=disp.indexOf(cgAnchor),b=disp.indexOf(i);
    var range=disp.slice(Math.min(a,b),Math.max(a,b)+1);
    if(e.ctrlKey||e.metaKey){
      var merged=new Set(_d88CargoSel);range.forEach(function(x){merged.add(x);});
      applyCg(root,Array.from(merged),i);
    }else applyCg(root,range,i);
    cgLastTap={i:-1,t:0};
    return; /* Shift 不移動錨點，明細跟點擊列 */
  }
  if(toggle){
    var next=new Set(_d88CargoSel);
    if(next.has(i))next.delete(i);else next.add(i);
    cgAnchor=i;cgLastTap={i:-1,t:0};
    applyCg(root,Array.from(next),i);
    return;
  }
  /* 單擊單選；450ms 內同列再點＝雙擊開倉庫（原行為保留） */
  var now=Date.now();
  if(cgLastTap.i===i&&now-cgLastTap.t<450&&typeof openWarehouse88==="function"){
    cgLastTap={i:-1,t:0};
    cgAnchor=i;applyCg(root,[i],i);
    whAnchor=PRODUCTS[i].id;
    _d88WhSel.clear();_d88WhSel.add(PRODUCTS[i].id);
    openWarehouse88(true);
    return;
  }
  cgLastTap={i:i,t:now};
  if(!isTouch)cgMulti=false;
  cgAnchor=i;
  applyCg(root,[i],i);
}

/* ---------- 多選模式小鈕（長按進入才出現） ---------- */
function paintPill(kind,root){
  var multi=(kind==="warehouse")?whMulti:cgMulti;
  var pill=root?$(".v198-multipill",root):null;
  if(!multi){if(pill)pill.remove();return;}
  if(!root||!root.getClientRects().length)return;
  if(!pill){
    pill=document.createElement("button");
    pill.type="button";pill.className="v198-multipill";
    pill.addEventListener("click",function(ev){
      ev.preventDefault();ev.stopPropagation();
      if(kind==="warehouse"){whMulti=false;paintWh(visibleRoot("warehouse"));}
      else{cgMulti=false;paintCg(visibleRoot("setcargo"));}
    });
    root.appendChild(pill);
  }
  var n=(kind==="warehouse")?_d88WhSel.size:_d88CargoSel.size;
  var txt="多選中（"+n+"）・點此結束";
  if(pill.textContent!==txt)pill.textContent=txt;
}

/* ---------- 事件攔截（capture，先於 label 勾選/原 onclick） ---------- */
document.addEventListener("click",function(e){
  if(!e.target||!e.target.closest)return;
  /* 全選/排序/定價→倉庫：保留原行為，只同步錨點與多選模式 */
  var whBtn=e.target.closest("[data-d88-wh]");
  if(whBtn){
    var k=whBtn.dataset.d88Wh;
    if(k==="all"){var r0=visibleRoot("warehouse");var d0=r0?whDisplayIds(r0):[];
      whAnchor=d0.length?d0[0]:null;whMulti=false;}
    if(k==="sort"||k==="cancel"){whAnchor=null;whMulti=false;}
    return;
  }
  var cgBtn=e.target.closest("[data-d88-cargo]");
  if(cgBtn){
    var ck=cgBtn.dataset.d88Cargo;
    if(ck==="all"){var r1=visibleRoot("setcargo");var d1=r1?cgDisplayIdx(r1):[];
      cgAnchor=d1.length?d1[0]:null;cgMulti=false;}
    if(ck==="warehouse"){ /* 原行為複製定價選取到倉庫；錨點取顯示序第一個已選 */
      var r2=visibleRoot("setcargo");
      var first=r2?cgDisplayIdx(r2).filter(function(i){return _d88CargoSel.has(i);})[0]:null;
      whAnchor=(first!==undefined&&first!==null&&PRODUCTS[first])?PRODUCTS[first].id:null;
      whMulti=false;
    }
    return;
  }
  var whRow=e.target.closest("[data-dfm88='warehouse'] .dfm88-listrow");
  if(whRow){
    var span=$("[data-d88-whrow]",whRow);if(!span)return;
    e.preventDefault();e.stopPropagation();
    var id=span.dataset.d88Whrow;
    if(suppressClick&&suppressClick.kind==="warehouse"&&suppressClick.key===id&&Date.now()<suppressClick.until){
      suppressClick=null;return;
    }
    whClick(visibleRoot("warehouse"),id,e);
    return;
  }
  var cgRow=e.target.closest("[data-dfm88='setcargo'] [data-d88-cargorow]");
  if(cgRow){
    e.preventDefault();e.stopPropagation();
    var i=+cgRow.dataset.d88Cargorow;
    if(suppressClick&&suppressClick.kind==="setcargo"&&suppressClick.key===i&&Date.now()<suppressClick.until){
      suppressClick=null;return;
    }
    cgClick(visibleRoot("setcargo"),i,e);
  }
},true);

/* ---------- 觸控長按進入多選 ---------- */
var lp=null;
function lpCancel(){if(lp&&lp.timer)clearTimeout(lp.timer);lp=null;}
function fireLongPress(){
  var cur=lp;lp=null;
  if(!cur)return;
  if(cur.timer)clearTimeout(cur.timer);
  suppressClick={kind:cur.kind,key:cur.key,until:Date.now()+30000}; /* 吞掉放開後那次click,不論主執行緒多忙;下次pointerdown清除 */
  if(navigator.vibrate)try{navigator.vibrate(30);}catch(err){}
  if(cur.kind==="warehouse"){
    whMulti=true;whAnchor=cur.key;
    var next=new Set(_d88WhSel);
    if(next.has(cur.key))next.delete(cur.key);else next.add(cur.key);
    applyWh(visibleRoot("warehouse"),Array.from(next));
  }else{
    cgMulti=true;cgAnchor=cur.key;cgLastTap={i:-1,t:0};
    var nx=new Set(_d88CargoSel);
    if(nx.has(cur.key))nx.delete(cur.key);else nx.add(cur.key);
    applyCg(visibleRoot("setcargo"),Array.from(nx),cur.key);
  }
}
document.addEventListener("pointerdown",function(e){
  suppressClick=null;
  if(e.pointerType!=="touch"&&e.pointerType!=="pen")return;
  if(!e.target||!e.target.closest)return;
  var kind=null,key=null,root=null;
  var whRow=e.target.closest("[data-dfm88='warehouse'] .dfm88-listrow");
  var cgRow=e.target.closest("[data-dfm88='setcargo'] [data-d88-cargorow]");
  if(whRow){var span=$("[data-d88-whrow]",whRow);if(!span)return;
    kind="warehouse";key=span.dataset.d88Whrow;}
  else if(cgRow){kind="setcargo";key=+cgRow.dataset.d88Cargorow;}
  else return;
  lpCancel();
  lp={kind:kind,key:key,x:e.clientX,y:e.clientY,t0:Date.now(),timer:setTimeout(fireLongPress,500)};
},true);
document.addEventListener("pointermove",function(e){
  if(lp&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>10)lpCancel();
},true);
document.addEventListener("pointerup",function(){
  /* 主執行緒忙時 500ms timer 可能遲到:放開時若已按住夠久,直接觸發長按 */
  if(lp&&Date.now()-lp.t0>=450)fireLongPress();else lpCancel();
},true);
document.addEventListener("pointercancel",function(){
  if(lp&&Date.now()-lp.t0>=350)fireLongPress();else lpCancel();
},true);
document.addEventListener("contextmenu",function(e){
  if(e.target&&e.target.closest&&
     e.target.closest("[data-dfm88='warehouse'] .dfm88-listrow,[data-dfm88='setcargo'] [data-d88-cargorow]"))
    e.preventDefault();
    if(lp&&e.pointerType!=="mouse")fireLongPress();
},true);

/* 窗重建（全選/清除/重開）後補錨點框與多選小鈕；選取集合與藍底由原碼重建時已一致 */
setInterval(function(){
  try{
    var wh=visibleRoot("warehouse");if(wh&&wh.getClientRects().length)paintWh(wh);
    var cg=visibleRoot("setcargo");if(cg&&cg.getClientRects().length)paintCg(cg);
  }catch(err){}
},350);

window.__v198={
  get whAnchor(){return whAnchor;},get cgAnchor(){return cgAnchor;},
  get whMulti(){return whMulti;},get cgMulti(){return cgMulti;}
};
})();
