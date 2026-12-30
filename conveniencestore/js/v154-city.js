/* v154 城市/專家/開店流程 — 原版 cs.exe 只靜態分析未執行。
   證據位址見 audit_v154/audit_c.md。待裁決(TON/FK/地圖難度收斂/HTML✕/遮罩半透明)未碰。
   整合註記:本檔集中 C 域關閉/開店銜接邏輯,載入序在 v153-city.js 之後、v137-mobile.js 之前;
   另 sim.js 一處 onclick 跳脫修正、index.html 一行 script 標籤。 */
(function(){
"use strict";
function safe(fn){try{return fn();}catch(e){return undefined;}}
function isObj(o){return o&&typeof o==="object"&&!Array.isArray(o);}
function staffFull(s){return !!(s&&s.staff&&["manager","early","mid","late"].every(function(r){return !!s.staff[r];}));}
function staffAny(s){return !!(s&&s.staff&&["manager","early","mid","late"].some(function(r){return !!s.staff[r];}));}
function overlayBusy(){var ov=document.querySelector("#overlay");return !!(ov&&ov.style.display==="flex");}
function winOpen(name){return typeof isWindowOpen==="function"&&isWindowOpen(name);}

/* ---------- C02 TSpecialDay 事件窗倒數自動關 ----------
   8005 handler 0x42e4e0 寫 form+0x337=1、0x42e4fd Show(非模態);
   FormShow 0x4cff64 計數=6、Timer.Enabled=+0x337;
   Timer1Timer 0x4d04c4 計數-1、歸0 Close、標題 "%s  %d";
   Image2Click 0x4d05dc 還原 csbtn0 後 Close(打勾路徑,sim.js onclick 已修)。
   JS 事件路徑窗無倒數、無自動關,改 observer 補 6 秒倒數。 */
var _festTimer=null,_festEl=null;
function fixFestival(){
 var el=document.querySelector("#winLayer .cs-win[data-win=\"TSpecialDay\"] .form-festival,#overlayBox .form-festival");
 /*v165 A1 手動節日曆法(HTML適配)非SpecialDay事件窗,不套6秒自動關*/
 if(el&&el.querySelector("h2"))el=null;
 if(!el){_festEl=null;if(_festTimer){clearInterval(_festTimer);_festTimer=null;}return;}
 /* C03 事件窗捲軸:DFM Client 300x200 全窗圖,HTML 捲軸為適配瑕疵,鎖 overflow */
 safe(function(){
  var p=el.parentElement;
  while(p&&p.id!=="winLayer"&&p.id!=="overlayBox"){p.style.overflow="hidden";p=p.parentElement;}
  el.style.overflow="hidden";
 });
 if(_festEl===el)return;
 _festEl=el;
 var btn=el.querySelector("button");
 var n=6;
 if(btn){btn.setAttribute("aria-label","確定（"+n+"秒後自動關閉）");btn.title="確定";}
 if(_festTimer)clearInterval(_festTimer);
 _festTimer=setInterval(function(){
  if(!el.isConnected){clearInterval(_festTimer);_festTimer=null;_festEl=null;return;}
  n--;
  if(n<=0){
   clearInterval(_festTimer);_festTimer=null;_festEl=null;
   safe(function(){if(typeof hideWindow==="function")hideWindow("TSpecialDay");else if(typeof hideOverlay==="function")hideOverlay();});
   return;
  }
  if(btn)btn.setAttribute("aria-label","確定（"+n+"秒後自動關閉）");
 },1000);
}

/* ---------- C04/C05/C06 開店流程順序與人事自動跳出 ----------
   原版大函式 0x43b880:TWareHouseSet Show 0x43b9ca -> TSetCargo Show 0x43c27b
   -> TManControl Show 0x43c85f + TEmploy_StoreMan Show 0x43c8b2(兩窗並存)
   -> TBuyStoreReport ShowModal 0x43cad3 -> 清 Main+0x6a79 0x43cad9
   -> TSellProTalk「開新店囉!」ShowModal 0x43cc33。
   JS 改前:資金報告在配置完成當下跳出疊進貨窗;點報告確定後 v148 清 G._openFlow=0,
   進貨(需=5)/定價(需=6)確定不再推進,人事永不自動跳出。 */
if(typeof showBuyStoreReportIfPending==="function"){
 var _origBuyReport=showBuyStoreReportIfPending;
 showBuyStoreReportIfPending=function(s){
  /* C04 報告延後:未開業且員工未滿且流程進行中(5進貨/6定價/7人事)時保留 pending */
  if(s&&s._buyReportPending===true&&s.notOpen===true&&!staffFull(s)){
   return false;
  }
  return _origBuyReport.apply(this,arguments);
 };
 /* C04b 雇滿/流程結束後補跳報告(原版人事後 ShowModal) */
 setInterval(function(){
  if(document.visibilityState==="hidden")return;/*v182輪詢閘門*/
  if(window.__v177Gate&&!window.__v177Gate("buyReport182",1000,500))return;
  safe(function(){
   if(typeof G==="undefined"||!G||!Array.isArray(G.stores)||G.phase!=="play")return;
   if(overlayBusy()||window._buyReportActive)return;
   var s=G.stores.find(function(st){return st&&st._buyReportPending===true;});
   if(!s)return;
   if(!staffFull(s)&&document.querySelector("#candHire,[data-d90-act=\"employHire\"]"))return;
   if(s.notOpen===true&&!staffFull(s))return;
   _origBuyReport(s);
  });
 },500);
}
/* C05 資金報告確定不得清步驟狀態機:原版只清 Main+0x6a79 旗標 0x43cad9,
   JS _openFlow 是步驟狀態機;pointerdown 記錄、click 後員工未滿則還原。 */
var _flowBeforeReport=null;
document.addEventListener("pointerdown",function(e){
 var b=e.target&&e.target.closest?e.target.closest("#buyReportOk"):null;
 _flowBeforeReport=b&&typeof G!=="undefined"&&G?G._openFlow:null;
},true);
document.addEventListener("click",function(e){
 var b=e.target&&e.target.closest?e.target.closest("#buyReportOk"):null;
 if(!b||_flowBeforeReport==null)return;
 var keep=_flowBeforeReport;_flowBeforeReport=null;
 setTimeout(function(){
  safe(function(){
   if(typeof G==="undefined"||!G||!Array.isArray(G.stores))return;
   var s=typeof store==="function"?store():null;
   if(keep>=5&&keep<=7&&(!G._openFlow||G._openFlow===0)&&s&&s.notOpen===true&&!staffFull(s)){
    G._openFlow=keep;
   }
  });
 },0);
},false);
/* C06 卡住救援:舊存檔/中斷流程(notOpen、無員工、_openFlow=0、無相關窗)重啟該步,
   人事步主動跳 TManControl+TEmploy 兩窗(0x43c85f/0x43c8b2)。每店只救援一次,
   避免使用者主動關窗後反覆重開。 */
var _rescuedStores=new WeakSet();
function rescueOpenFlow(){
 safe(function(){
  if(typeof G==="undefined"||!G||G.phase!=="play"||G.gameOver===true)return;
  if(typeof layoutMode!=="undefined"&&layoutMode)return;
  if(G._openFlow&&G._openFlow!==0)return;
  if(overlayBusy())return;
  if(winOpen("TWareHouseSet")||winOpen("TSetCargo")||winOpen("TManControl")||winOpen("TEmploy_StoreMan"))return;
  if(document.querySelector("#candHire,[data-d90-act=\"employHire\"]"))return;
  var s=typeof store==="function"?store():null;
  if(!s||s.notOpen!==true||staffFull(s))return;/*v170 D已聘部分員工但流程旗標遺失亦救援,改前staffAny即放棄卡死*/
  if(_rescuedStores.has(s))return;
  /* 只救援已完成配置的店(有貨架),避免新局選地前誤觸 */
  var hasShelf=safe(function(){return Object.keys(CATS).filter(function(k){return k!=="service";})
   .some(function(k){return catShelfCount(s,k)>0;});});
  if(!hasShelf)return;
  _rescuedStores.add(s);
  /* v158 開店順序照原版:進貨(5)->定價(6)->人事(7),有應徵者也不得跳過進貨定價 */
  G._openFlow=5;
  if(typeof showStepForm==="function")safe(showStepForm);
  if(typeof openWarehouse88==="function")openWarehouse88(false,false,{mode:"window"});
 });
}

/* ---------- C07 都市計劃專家開局浮窗離開選地後關閉(HTML適配) ----------
   原版 TCityGuide 開局 ShowModal 0x439d32,選地後不常駐;
   JS 浮窗 .city-guide-opening 殘留到配置/進貨畫面。 */
function fixCityGuideFloat(){
 safe(function(){
  var el=document.querySelector(".city-guide-opening");
  if(!el)return;
  var leave=(typeof layoutMode!=="undefined"&&layoutMode)||
   (typeof G!=="undefined"&&G&&G._openFlow>=5)||
   winOpen("TWareHouseSet")||winOpen("TSetCargo")||winOpen("TManControl");
  if(leave)el.remove();
 });
}

/* ---------- C08/C09 抱怨/嗆聲三段 Label ----------
   TComplainForm FormShow 0x4fdb68:依 form+0x2e4 group 隨機抽 Csd.TYF 一筆,
   三段填 Label1(17,193)/Label2(17,213)/Label3(17,233);
   800a CS 分支 0x42e91b 圖179/group24;800b 0x42ec78 圖181/group26、Nice.TYF。
   JS 改前只顯示串接後單行於 193,第二/三段遺失或擠同一行。 */
var CSD24=[
 ["拜託喔！要什麼沒什麼！搞屁啊！","",""],
 ["喔！什麼都沒有還跟人家開什麼便","利商店啊？",""],
 ["沒什麼嘛？你確定你開的是便利商","店？東西還沒雜貨店的多哩！",""],
 ["搞個屁啊！東西賣這麼貴！搶劫啊","？",""],
 ["別以為我們消費者都是白痴好嗎？","這種貨色也敢開店！",""]
];
var CSD26=[
 ["你X的！敢來搶你祖母的生意！","",""],/*v165 D02 group26 782-787逐筆三段*/
 ["喂！少年的！別欺負歐八桑啦！","",""],
 ["別以為你們的店裝潢得比較好，就","可以搶走我的生意！",""],
 ["夭壽喔！怎麼人客都跑到你們那裡","去了？",""],
 ["你再搶我的生意試試看，給你祖母","記住！",""],
 ["敢搶我的生意，當心我給你好看！","",""]
];
function segMatch(text,table){
 var t=String(text||"").replace(/\s+/g,"");
 for(var i=0;i<table.length;i++){
  var joined=(table[i][0]+table[i][1]).replace(/\s+/g,"");
  if(t&&joined&&t.indexOf(joined)===0)return table[i];
  if(t&&table[i][0]&&t.indexOf(table[i][0].replace(/\s+/g,""))===0)return table[i];
 }
 return null;
}
function fixComplainLines(){
 var box=document.querySelector("#overlayBox .dfm94-box");
 if(!box||box.getAttribute("data-v154-complain")==="1")return;
 var title=box.querySelector(".dfm94-title");
 var ps=[].slice.call(box.querySelectorAll("p")).filter(function(p){
  return p.style&&p.style.top==="193px";
 });
 if(!ps.length)return;
 var text=ps[0].textContent||"";
 var seg=segMatch(text,CSD24)||segMatch(text,CSD26);
 if(!seg)return;
 box.setAttribute("data-v154-complain","1");
 [193,213,233].forEach(function(top,i){
  var p=document.createElement("p");
  p.textContent=seg[i]||"";
  p.style.cssText="position:absolute;left:17px;top:"+top+"px;margin:0;font-size:13px;line-height:13px;height:13px;white-space:nowrap";
  ps[0].parentElement.appendChild(p);
 });
 ps[0].remove();
}
/* C10 倒數標題兩空格:Timer 0x4fdfbe 字串 0x663737="  -"、0x66373b="秒" */
function fixComplainTitle(){
 document.querySelectorAll("#overlayBox .dfm94-title").forEach(function(t){
  var m=/^ -(\d+)秒$/.exec(t.textContent||"");
  if(m)t.textContent="  -"+m[1]+"秒";
 });
}
/* C11 手動抱怨窗內容:改前自創統計文字;原版 FormShow 只填 group 三段+圖179。
   包裝 showComplainForm 後以 group24 隨機一筆三段取代統計行。 */
if(typeof showComplainForm==="function"){
 var _origComplainForm=showComplainForm;
 showComplainForm=function(){
  var r=_origComplainForm.apply(this,arguments);
  safe(function(){
   var box=document.querySelector("#overlayBox .dfm94-box");
   if(!box)return;
   var seg=CSD24[(typeof csRand==="function"?csRand():Math.floor(Math.random()*32768))%CSD24.length];/*v165 D03 FormShow 0x4fdb68 rand 0x627580*/
   var ps=[].slice.call(box.querySelectorAll("p")).filter(function(p){
    return p.style&&/^(193|213|233)px$/.test(p.style.top);
   });
   ps.forEach(function(p){p.remove();});
   var host=box.querySelector('div[style*="position:relative"]')||box;/*v175台詞偏移*/
   [193,213,233].forEach(function(top,i){
    var p=document.createElement("p");
    p.textContent=seg[i]||"";
    p.style.cssText="position:absolute;left:17px;top:"+top+"px;margin:0;font-size:13px;line-height:13px;height:13px;white-space:nowrap";
    (host||box).appendChild(p);
   });
   box.setAttribute("data-v154-complain","1");
  });
  return r;
 };
}

/* ---------- C12 對手攻擊失敗 log 三行同步 ----------
   成功 L2 剪刀石頭布/L3 %s不幸輸在第三把出%s(0x642d1e/0x642d40);
   失敗 L2 雙方店長在一陣男生女生配之後!(0x642d81)、L3 %s沒有佔到任何便宜!(0x642d9f)。
   v153 已修 AttackMessage 窗內三行,log 本身仍是剪刀石頭布版。 */
if(typeof logMsg==="function"){
 var _origLog154=logMsg;
 var _atk154=[];
 logMsg=function(m){
  var t=String(m==null?"":m);
  var r=_origLog154.apply(this,arguments);
  safe(function(){
   if(/使用.+攻擊/.test(t)){_atk154=[t];return;}
   if(_atk154.length===1&&t.indexOf("雙方店長在一陣")===0){_atk154.push(t);return;}
   if(_atk154.length===2&&/不幸輸在第三把出/.test(t)){
    var atk=_atk154[0].split("使用")[0];
    var loser=t.split("不幸輸在第三把出")[0];
    if(loser===atk&&typeof G!=="undefined"&&G&&Array.isArray(G.log)){
     /* G.log 最新在前:[L3,L2,L1,...],各帶時間前綴 */
     for(var i=0;i<Math.min(4,G.log.length);i++){
      if(typeof G.log[i]!=="string")continue;
      if(G.log[i].indexOf("雙方店長在一陣剪刀石頭布之後!")>=0)
       G.log[i]=G.log[i].replace("雙方店長在一陣剪刀石頭布之後!","雙方店長在一陣男生女生配之後!");
      if(G.log[i].indexOf(t)>=0)
       G.log[i]=G.log[i].replace(t,atk+"沒有佔到任何便宜!");
     }
     if(typeof renderLog==="function")renderLog();
    }
    _atk154=[];
   }
  });
  return r;
 };
}

/* ---------- C13 dfm90 TSellCheck 切店重建逐店榜 ----------
   FormShow 0x4bc084 StoreBox ItemIndex=0;StoreBoxChange 0x4bc864 依索引重建左右榜。
   v153 只修 dfm89 初始店;dfm90 路徑切店不重建。 */
function rank154(map){
 var rows=[];
 if(!isObj(map)||typeof PRODUCTS==="undefined")return rows;
 var used={};
 for(var n=0;n<10;n++){
  var best=-1,bestQty=0;
  PRODUCTS.forEach(function(p,idx){
   if(used[p.id])return;
   var q=Math.trunc(+map[p.id])||0;
   if(q>0&&q>=bestQty){bestQty=q;best=idx;}
  });
  if(best<0)break;
  used[PRODUCTS[best].id]=1;
  rows.push([PRODUCTS[best].id,bestQty]);
 }
 return rows;
}
function rankText154(map){/*v158C同型:回傳grid列HTML(欄86+39對齊欄名),取代%-14s%2d補空白文字*/
 var rows=rank154(map);
 if(!rows.length)return "尚無資料";
 var esc=(typeof escUI==="function")?escUI:function(x){return String(x);};
 return rows.map(function(row){
  var nm=String((typeof P!=="undefined"&&P[row[0]])?P[row[0]].name:row[0]);
  return '<div class="v158-rankrow" role="option" aria-disabled="true"><span class="v158-rankname">'+esc(nm)+'</span><span class="v158-rankqty">'+row[1]+"</span></div>";
 }).join("");
}
function setRank154(el,map){
 if(!el)return;
 var html=rankText154(map);
 if(el._v158RankHtml!==html){el._v158RankHtml=html;el.innerHTML=html;}
}
document.addEventListener("change",function(e){
 var sel=e.target;
 if(!sel||sel.tagName!=="SELECT")return;
 var form=sel.closest?sel.closest('[data-dfm89-form="TSellCheck"]'):null;
 if(!form)return;
 safe(function(){
  if(typeof G==="undefined"||!G||!Array.isArray(G.stores))return;
  var idx=parseInt(sel.value,10);
  if(!Number.isInteger(idx)||idx<0||idx>=G.stores.length){
   idx=G.stores.findIndex(function(st){return st&&st.name===sel.value;});
  }
  if(idx<0)return;
  var st=G.stores[idx];
  var last=form.querySelector('[data-dfm89="LastMonthList"]');
  var thisM=form.querySelector('[data-dfm89="ThisMonthList"]');
  setRank154(last,isObj(st._v153SellLast)?st._v153SellLast:{});
  setRank154(thisM,isObj(st._v153SellThis)?st._v153SellThis:{});
 });
},true);


function fixSellCheckSync(){
 document.querySelectorAll('[data-dfm89-form="TSellCheck"]').forEach(function(form){
  safe(function(){
   if(typeof G==="undefined"||!G||!Array.isArray(G.stores))return;
   var sel=form.querySelector('select[data-dfm89="StoreBox"],select');
   if(!sel)return;
   var idx=parseInt(sel.value,10);
   if(!Number.isInteger(idx)||idx<0||idx>=G.stores.length){
    idx=G.stores.findIndex(function(st){return st&&st.name===sel.value;});/*v170 D同步路徑同change路徑支援店名值*/
   }
   if(idx<0)return;
   var st=G.stores[idx];
   var last=form.querySelector('[data-dfm89="LastMonthList"]');
   var thisM=form.querySelector('[data-dfm89="ThisMonthList"]');
   setRank154(last,isObj(st._v153SellLast)?st._v153SellLast:{});
   setRank154(thisM,isObj(st._v153SellThis)?st._v153SellThis:{});
  });
 });
}

/* ---------- C14 TEnemyDead logo 名稱對照 fallback ----------
   FormShow 0x4e0289-0x4e02a0 圖 index=連鎖欄位+75;
   對手倒閉後可能已自 competitors 移除,v153 查不到 orig 時 logo 空白;
   改以倒閉 log 名稱對照 CHAINS 名稱前綴補 logo。 */
var _deadName154=null;
if(typeof logMsg==="function"){
 var _origLogDead=logMsg;
 logMsg=function(m){
  var t=String(m==null?"":m);
  var dm=t.match(/對手「(.+)」倒閉了/);
  if(dm)_deadName154=dm[1];
  return _origLogDead.apply(this,arguments);
 };
}
function fixEnemyDeadLogo(){
 document.querySelectorAll('[data-dfm89-form="TEnemyDead"]').forEach(function(form){
  if(form.getAttribute("data-v154-deadlogo")==="1")return;
  var img=form.querySelector('[data-dfm89="Image2"]');
  if(!img)return;
  if(img.querySelector("img")){form.setAttribute("data-v154-deadlogo","1");return;}
  safe(function(){
   var name=_deadName154;
   if(!name||typeof CHAINS==="undefined")return;
   var chain=CHAINS.find(function(c){return c&&name.indexOf(c.name)===0;});
   if(!chain||!Number.isInteger(chain.orig)||typeof csbtnImg!=="function")return;
   var html=csbtnImg(75+chain.orig,name,"width:100%;height:100%;display:block");
   if(html){img.innerHTML=html;form.setAttribute("data-v154-deadlogo","1");}
  });
 });
}

/* ---------- C15 TCCS 打勾關閉 ----------
   Image1Click 0x4fd5e8:還原 csbtn0、播音、Close 0x4fd626。
   dfm89 路徑確定鈕未綁關閉,點了關不掉(同型掃描實測)。 */
document.addEventListener("click",function(e){
 var b=e.target&&e.target.closest?e.target.closest("button"):null;
 if(!b)return;
 var form=b.closest?b.closest('[data-dfm89-form="TCCS"]'):null;
 if(!form)return;
 var t=(b.title||b.getAttribute("aria-label")||"").trim();
 if(t!=="確定"&&b.getAttribute("data-dfm89")!=="Image1")return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 safe(function(){if(typeof playSound==="function")playSound("Sure");});
 safe(function(){if(typeof hideOverlay==="function")hideOverlay();});
},true);
function fixCcsClose(){
 document.querySelectorAll('[data-dfm89-form="TCCS"]').forEach(function(form){
  if(form.getAttribute("data-v154-ccs")==="1")return;
  form.setAttribute("data-v154-ccs","1");
  var btns=form.querySelectorAll("button");
  btns.forEach(function(b){
   var t=(b.title||b.getAttribute("aria-label")||b.textContent||"").trim();
   if(t==="確定"||b.getAttribute("data-dfm89")==="Image1"){
    b.addEventListener("click",function(){
     safe(function(){if(typeof playSound==="function")playSound("Sure");});
     safe(function(){if(typeof hideOverlay==="function")hideOverlay();});
    });
   }
  });
 });
}

/* ---------- C16 TMoneyControl 初始選第一家店 ----------
   FormShow 0x4f032c:StoreBox 加入玩家店後 ItemIndex=0(0x4f0457),
   欄位以第一家店填;JS 改前記住上次選店/目前營運店。 */
if(typeof openMoneyControl88==="function"){
 var _origMoney=openMoneyControl88;
 var _moneyReopen=false;
 document.addEventListener("change",function(e){
  if(e.target&&e.target.id==="d88FinStoreBox")_moneyReopen=true;
 },true);
 openMoneyControl88=function(){
  safe(function(){
   if(_moneyReopen){_moneyReopen=false;return;}
   if(typeof G!=="undefined"&&G&&Array.isArray(G.stores)&&G.stores.length){
    window._v147MoneySel=0;
   }
  });
  return _origMoney.apply(this,arguments);
 };
}

/* ---------- C17 TChoiceStoreType TotalMoney 格式 ----------
   FormShow 0x4e48c0:"金額: "(0x65aa41)+值+"元"(0x65aa48);
   JS dfm89 路徑只顯示「值元」。 */
function fixChoiceTypeTotal(){
 document.querySelectorAll('[data-dfm89-form="TChoiceStoreType"] [data-dfm89="TotalMoneyText"]').forEach(function(el){
  var t=(el.textContent||"").trim();
  if(/^-?\d+元$/.test(t))el.textContent="金額: "+t;/*v165 D18 FormShow 0x4e48c0 金額:%d元含負值*/
 });
}

/* ---------- C18 對手賣分店/倒閉地塊變草地 ----------
   對手賣分店 0x44ba68 cell type=0x36(54 草地);
   v153 city49Release 包裝只處理 player owner。 */
if(typeof city49Release==="function"){
 var _origRelease154=city49Release;
 city49Release=function(cell){
  var wasOwned=isObj(cell)&&typeof cell.owner==="string"&&cell.owner&&cell.owner!=="player"&&!(typeof window!=="undefined"&&window._city49Restoring);/*v170 D還原釋放不變草地*/
  var r=_origRelease154.apply(this,arguments);
  if(wasOwned&&isObj(cell)){
   safe(function(){
    cell.typeId=54;
    var b=(typeof BUILDINGS!=="undefined"&&Array.isArray(BUILDINGS))?
     BUILDINGS.find(function(x){return x[0]===54;}):null;
    if(b)cell.spriteId=b[6];
    cell.anchorRow=cell.row;cell.anchorCol=cell.col;
    delete cell._orig;delete cell.origTypeId;delete cell.origSpriteId;
   });
  }
  return r;
 };
}

/* ---------- C19 TStep 設定價格打勾時機 ----------
   TStep 清單打勾由流程旗標決定(FormShow 0x4f55e4);
   JS done 設定價格以 markup 預設值>0 判定,進貨步即已打勾(提前)。
   未開業且流程未到人事步(7)前,設定價格不打勾。 */
function fixStepPriceCheck(){
 safe(function(){
  if(typeof G==="undefined"||!G)return;
  var s=typeof store==="function"?store():null;
  if(!s||s.notOpen!==true)return;
  if(G._openFlow>=7)return;
  document.querySelectorAll('#winLayer .cs-win[data-win="TStep"] input[type="checkbox"]').forEach(function(cb){
   var row=cb.closest("div,label,li");
   var t=row?row.textContent||"":"";
   if(t.indexOf("設定價格")>=0){cb.checked=false;cb.indeterminate=false;}
  });
 });
}

/* ---------- C20 開店每步主動跳出補強:進貨/定價窗被關後流程步重開 ----------
   原版每步 Show 主動跳出(0x43b9ca/0x43c27b/0x43c85f);
   JS 流程中使用者誤關進貨/定價窗後無路徑重開該步(只能手動找按鈕)。
   流程步進行中且對應窗不存在、overlay 空閒時,每店每步只補跳一次。 */
var _stepReopened={};var _stepOwner=null;/*v165 A2 新局/讀檔重置*/
function fixStepAutoShow(){
 safe(function(){
  if(typeof G==="undefined"||!G||G.phase!=="play")return;
  if(typeof layoutMode!=="undefined"&&layoutMode)return;
  if(overlayBusy())return;
  var s=typeof store==="function"?store():null;
  if(!s||s.notOpen!==true)return;
  if(_stepOwner!==G){_stepOwner=G;_stepReopened={};}
  var key=((s.id!=null?s.id:(Array.isArray(s.cf)?s.cf.join(","):(s.name||""))))+"|"+G._openFlow;/*v170 D同名分店不互相抑制補跳*/
  if(_stepReopened[key])return;
  if(G._openFlow===5&&!winOpen("TWareHouseSet")){
   _stepReopened[key]=1;
   if(typeof openWarehouse88==="function")openWarehouse88(false,false,{mode:"window"});
  }else if(G._openFlow===6&&!winOpen("TSetCargo")){
   _stepReopened[key]=1;
   if(typeof openSetCargo88==="function")openSetCargo88();
  }else if(G._openFlow===7&&!staffFull(s)&&
           !document.querySelector("#candHire,[data-d90-act=\"employHire\"]")&&
           !(Array.isArray(typeof candidates!=="undefined"?candidates:null)&&candidates.length)){
   _stepReopened[key]=1;
   if(typeof maybeInitialRecruit==="function")maybeInitialRecruit(s);
  }
 });
}

/* ---------- C21 專家/事件窗打勾後不卡後續:節日窗關閉後時間推進 ----------
   原版節日窗非模態 Show,關閉不影響時間;JS 若速度被窗凍結且無其他窗,恢復推進。
   僅在節日窗剛關閉且 G.speed===0 且非配置/非流程時,不自創速度:只清除殘留凍結旗標。 */
var _festWasOpen=false;
function fixFestivalResume(){
 safe(function(){
  var open=!!document.querySelector(".form-festival");
  if(_festWasOpen&&!open){
   if(typeof window!=="undefined"&&window._buyReportActive&&!overlayBusy()){
    window._buyReportActive=false;
   }
  }
  _festWasOpen=open;
 });
}

/* ---------- C22 TAttackMessage/TCM/專家窗同型關閉補綁 ----------
   同型掃描:TCM/AttackMessage/EnemyDead dfm89 確定可關;
   TShowToyPic 點圖關閉;此處補 dfm89 表單確定鈕通用保險:
   表單內 title=確定 的按鈕若點擊後 overlay 仍開且無新窗,強制 hideOverlay。
   (原版各 Image Click 皆 Close:TCM/AttackMessage Image2Click、EnemyDead Image9Click) */
document.addEventListener("click",function(e){
 var b=e.target&&e.target.closest?e.target.closest("button"):null;
 if(!b)return;
 var form=b.closest?b.closest("[data-dfm89-form]"):null;
 if(!form)return;
 var t=(b.title||b.getAttribute("aria-label")||"").trim();
 if(t!=="確定")return;
 var cls=form.getAttribute("data-dfm89-form");
 if(["TCCS","TCM","TAttackMessage","TEnemyDead","TSpecialDay"].indexOf(cls)<0)return;
 setTimeout(function(){
  safe(function(){
   var still=document.querySelector('[data-dfm89-form="'+cls+'"]');
   if(still&&overlayBusy()&&typeof hideOverlay==="function")hideOverlay();
  });
 },350);
},false);


/* ---------- C23 TStep 窗不遮配置確定鈕(HTML適配) ----------
   原版 TStep 非模態 Show 可移動;手機直版 JS 浮窗預設位置遮住 TSEdit
   Image9 確定鈕(663,3,40x40),開店流程卡在配置步。重疊時移至左上。 */
function fixStepOverlap(){
 safe(function(){
  if(typeof layoutMode==="undefined"||!layoutMode)return;
  var win=document.querySelector('#winLayer .cs-win[data-win="TStep"]');
  var done=document.querySelector("#lbDone");
  if(!win||!done)return;
  var wr=win.getBoundingClientRect(),dr=done.getBoundingClientRect();
  if(!wr.width||!dr.width)return;
  var overlap=wr.left<dr.right&&wr.right>dr.left&&wr.top<dr.bottom&&wr.bottom>dr.top;
  if(overlap&&win.getAttribute("data-v154-moved")!=="1"){
   win.setAttribute("data-v154-moved","1");
   win.style.left="4px";win.style.top="4px";win.style.right="auto";
  }
 });
}


/* ---------- C24 TStep 清單隨流程步刷新 ----------
   FormShow 0x4f55e4 重建 CheckListBox 打勾狀態;
   JS TStep 窗開啟後流程推進(進貨->定價->人事)不清單刷新,打勾停留在配置步。 */
var _lastFlow154=null;
function fixStepRefresh(){
 safe(function(){
  if(typeof G==="undefined"||!G)return;
  var flow=G._openFlow||0;
  if(_lastFlow154===null){_lastFlow154=flow;return;}
  if(flow===_lastFlow154)return;
  _lastFlow154=flow;
  if(winOpen("TStep")&&typeof showStepForm==="function")showStepForm();
 });
}

/* ---------- observer 主迴圈(集中) ---------- */
var _tick=0;
function tick154(){
 safe(fixFestival);
 safe(fixCityGuideFloat);
 safe(fixComplainLines);
 safe(fixComplainTitle);
 safe(fixEnemyDeadLogo);
 safe(fixCcsClose);
 safe(fixChoiceTypeTotal);
 safe(fixStepPriceCheck);
 safe(fixFestivalResume);
 safe(fixStepOverlap);
 safe(fixSellCheckSync);
 safe(fixStepRefresh);
 if(++_tick%2===0){safe(rescueOpenFlow);safe(fixStepAutoShow);}
}
if(typeof MutationObserver!=="undefined"){
 var _mo=new MutationObserver(function(){safe(tick154);});
 safe(function(){_mo.observe(document.body,{childList:true,subtree:true});});
}
setInterval(function(){if(window.__v177Gate('tick154',1200,600))tick154();},600);/*v177效能節流*/
safe(tick154);
})();
