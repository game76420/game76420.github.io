/* v153 城市/專家/開店 — 原版 cs.exe 只靜態分析未執行。
   證據位址見 audit_v153/audit_c.md。待裁決(TON/FK/地圖難度收斂/HTML✕/遮罩半透明)未碰。 */
(function(){
"use strict";
function safe(fn){try{return fn();}catch(e){return undefined;}}
function isObj(o){return o&&typeof o==="object"&&!Array.isArray(o);}

/* ---------- C01-C06 TSellCheck 逐店銷售榜單 ----------
   FormShow 0x4bc084:StoreBox 逐一加入玩家店、ItemIndex=0;
   左清單 store+0xeb8c(上月)、右清單 store+0xed8a(本月);
   StoreBoxChange 0x4bc864 依索引選店重建兩榜;
   建榜 0x4bc298:複製 0x1fe bytes、前10、跳0、"%-14s%2d" 0x64c980,
   掃描 cmp bx,cx;jg skip → 同值後來 index 勝;
   本月寫入 0x42bca6 store+0xed8a[商品]+=數量;
   月底輪替 0x471cf3:+0xed8a 複製到 +0xeb8c 後清零。 */
safe(function(){
 if(typeof _STORE_KEYS!=="undefined"&&Array.isArray(_STORE_KEYS)){
  ["_v153SellThis","_v153SellLast"].forEach(function(k){
   if(_STORE_KEYS.indexOf(k)<0)_STORE_KEYS.push(k);
  });
 }
 if(typeof _RIVAL_KEYS!=="undefined"&&Array.isArray(_RIVAL_KEYS)){
  if(_RIVAL_KEYS.indexOf("_specialStoreKey")<0)_RIVAL_KEYS.push("_specialStoreKey");
 }
});
function sellMap(st,key){
 if(!isObj(st))return {};
 if(!isObj(st[key]))st[key]={};
 return st[key];
}
function sellAdd(st,pid,qty){
 qty=Math.trunc(+qty);
 if(!isObj(st)||!pid||!(qty>0))return;
 var m=sellMap(st,"_v153SellThis");
 m[pid]=(((Math.trunc(+m[pid])||0)+qty)%65536+65536)%65536;/*v159 F13 per-store word 0x42bca6*/
}
/* C01 目前店結帳逐店記錄:以 G.monthSales 差額歸屬結帳店(HTML 實作手段) */
if(typeof checkoutOne==="function"){
 var _origCheckout=checkoutOne;
 checkoutOne=function(dtMin,s,c,staff){
  var before=safe(function(){return Object.assign({},G.monthSales||{});})||{};
  var r=_origCheckout.apply(this,arguments);
  safe(function(){
   var after=(typeof G!=="undefined"&&G&&isObj(G.monthSales))?G.monthSales:{};
   Object.keys(after).forEach(function(pid){
    var _delta=(+after[pid]||0)-(+before[pid]||0);if(_delta>0)sellAdd(s,pid,_delta);/*v170 D monthSales重置/減少非word wrap,改前負差取模成幻影銷量;逐店word wrap在sellAdd內*/
   });
  });
  return r;
 };
}
/* C02 分店整點逐店記錄:以 shelfStock 減少量歸屬該店 */
if(typeof branchHourly==="function"){
 var _origBranch=branchHourly;
 branchHourly=function(){
  var snap=[];
  safe(function(){
   (G.stores||[]).forEach(function(st){
    snap.push([st,Object.assign({},isObj(st.shelfStock)?st.shelfStock:{})]);
   });
  });
  var r=_origBranch.apply(this,arguments);
  safe(function(){
   snap.forEach(function(pair){
    var st=pair[0],before=pair[1];
    Object.keys(before).forEach(function(pid){
     var now=isObj(st.shelfStock)?(+st.shelfStock[pid]||0):0;
     sellAdd(st,pid,(+before[pid]||0)-now);
    });
   });
  });
  return r;
 };
}
/* C03 月底逐店輪替:上月=本月、本月清零(取代第4週快照);同年月只輪替一次 */
var _rotatedKey=null;var _rotatedOwner=null;/*v166 E06 月底輪替0x471cf3無條件;以G物件身分重置,同session讀回月結前存檔再月結仍輪替*/
if(typeof endMonth==="function"){
 var _origEndMonth=endMonth;
 endMonth=function(){
  safe(function(){
   var key=(G.year||0)+"-"+(G.month||0);
   if(_rotatedOwner!==G){_rotatedOwner=G;_rotatedKey=null;}
   if(_rotatedKey===key)return;
   _rotatedKey=key;
   (G.stores||[]).forEach(function(st){
    st._v153SellLast=Object.assign({},sellMap(st,"_v153SellThis"));
    st._v153SellThis={};
   });
  });
  return _origEndMonth.apply(this,arguments);
 };
}
/* C06 原版排名:前10、跳0、同值較大商品 index 勝 */
function rankOrig(map){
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
function rankListHTML(rows){
 if(!rows.length)return '<li style="height:18px;line-height:18px">尚無資料</li>';
 return rows.map(function(row,ri){
  var nm=String((typeof P!=="undefined"&&P[row[0]])?P[row[0]].name:row[0]);
  var w=[...nm].reduce(function(a,c){return a+(c.codePointAt(0)>255?2:1);},0);
  var esc=(typeof escUI==="function")?escUI:function(x){return String(x);};
  return '<li role="listitem" class="v158-rankrow" title="'+
   esc(nm+"　"+row[1]+" 件")+'"><span class="sr-only">第 '+(ri+1)+'名，</span>'+
   '<span class="v158-rankname">'+esc(nm)+'</span><span class="v158-rankqty">'+row[1]+"</span></li>";/*v158C同型:grid欄86+39*/
 }).join("");
}
var _sellSelIdx=0;
function fixSellCheck(initial){
 var box=document.querySelector("#sellStoreBox");
 if(!box||typeof G==="undefined"||!G||!Array.isArray(G.stores)||!G.stores.length)return;
 /* C05 初始選取第一家店(ItemIndex=0),非目前營運店 */
 if(initial){_sellSelIdx=0;box.value="0";}
 else{
  var v=parseInt(box.value,10);
  _sellSelIdx=(Number.isInteger(v)&&v>=0&&v<G.stores.length)?v:0;
 }
 var st=G.stores[_sellSelIdx];
 /* C04 切店重建所選店左右榜 */
 var lists=document.querySelectorAll(".sellcheck-list");
 if(lists[0])lists[0].innerHTML=rankListHTML(rankOrig(sellMap(st,"_v153SellLast")));
 if(lists[1])lists[1].innerHTML=rankListHTML(rankOrig(sellMap(st,"_v153SellThis")));
 box.setAttribute("aria-label","分店");
 box.removeAttribute("title");
 /* C10 累積人次整數無千分位(FormShow 0x4bc084 +「 人」0x64c97c)主入口路徑 */
 document.querySelectorAll("#overlayBox span").forEach(function(el){
  if(el.children.length)return;
  var t=el.textContent||"";
  if(/^[\d,]+ 人$/.test(t.trim()))el.textContent=t.replace(/,/g,"");
 });
 /* C11 肖像底圖隨機 tile rand%5+64(0x4bc0a0-0x4bc0c3) */
 var portrait=document.querySelector("#overlayBox .v152-portrait");
 if(portrait&&portrait.getAttribute("data-v153-tile")!=="1"){
  portrait.setAttribute("data-v153-tile","1");
  safe(function(){
   if(typeof _csbtnTileBg==="function")_csbtnTileBg(portrait,64+(typeof csRand==="function"?csRand():Math.floor(Math.random()*32768))%5/*v154 B21 壁紙64+rand()%5殘留入口*/);
  });
 }
}
if(typeof showSellCheck==="function"){
 var _origSellCheck=showSellCheck;
 showSellCheck=function(keepSel){
  var r=_origSellCheck.apply(this,arguments);
  safe(function(){fixSellCheck(keepSel!==true);});
  return r;
 };
}
/* C19 dfm90 TSellCheck 路徑同步逐店榜(同機制另一入口) */
function fixDfmSellCheck(){
 document.querySelectorAll('[data-dfm89-form="TSellCheck"]').forEach(function(form){
  if(form.getAttribute("data-v153-sell")==="1")return;
  if(typeof G==="undefined"||!G||!Array.isArray(G.stores)||!G.stores.length)return;
  form.setAttribute("data-v153-sell","1");
  var st=G.stores[0];
  var setList=function(name,map){
   var el=form.querySelector('[data-dfm89="'+name+'"]');
   if(!el)return;
   var rows=rankOrig(map);
   var _esc=(typeof escUI==="function")?escUI:function(x){return String(x);};
   el.innerHTML=rows.length?rows.map(function(row){
    var nm=String((typeof P!=="undefined"&&P[row[0]])?P[row[0]].name:row[0]);
    return '<div class="v158-rankrow" role="option" aria-disabled="true"><span class="v158-rankname">'+_esc(nm)+'</span><span class="v158-rankqty">'+row[1]+"</span></div>";/*v158C同型:grid欄86+39*/
   }).join(""):"尚無資料";
  };
  setList("LastMonthList",sellMap(st,"_v153SellLast"));
  setList("ThisMonthList",sellMap(st,"_v153SellThis"));
 });
}

/* ---------- C07-C09 TSellCheck 建議鈕 ----------
   Image2Click 0x4bc578:form+0x36c=所選店本月第一名 index;
   有第一名 rand%3+676,無銷售固定 678;Csd.TYF group7=(676,5) 三段。 */
var SELL_SUGGEST=[
 ["以我專業的素養來說，多進點兒%s","吧！",""],
 ["好消息！%s榮登銷售排行榜第一名","！",""],
 ["什麼東西賣得好，就多擺一點貨架","，多進一點貨呀！這種道理也不懂","啊！"]
];
var _suggestAt=0;
document.addEventListener("pointerdown",function(e){
 if(e.target&&e.target.closest&&e.target.closest("#sellSuggest"))_suggestAt=Date.now();
},true);
if(typeof showExpertSpeech==="function"){
 var _origExpert153=showExpertSpeech;
 showExpertSpeech=function(kind,tips,opts){
  if(kind==="market"&&Date.now()-_suggestAt<1500&&
     typeof G!=="undefined"&&G&&Array.isArray(G.stores)&&G.stores.length){
   _suggestAt=0;
   var st=G.stores[Math.min(_sellSelIdx,G.stores.length-1)];
   var top=rankOrig(sellMap(st,"_v153SellThis"))[0];
   var lines;
   if(top){
    var seg=SELL_SUGGEST[(typeof csRand==="function"?csRand():Math.floor(Math.random()*32768))%3]/*v154 B23 賣店建議rand()%3*/;
    var nm=String((typeof P!=="undefined"&&P[top[0]])?P[top[0]].name:top[0]);
    lines=seg.map(function(s){return s.split("%s").join(nm);});
   }else{
    lines=SELL_SUGGEST[2].slice();
   }
   return _origExpert153.call(this,kind,lines,opts);
  }
  return _origExpert153.apply(this,arguments);
 };
}

/* ---------- C12 缺貨專家主動觸發 ----------
   0x446774 抽 group9 三段填 SellProTalk 後 post 0x8008;
   handler 0x42e7bc:+0x2ea=1 倒數、播 CSSD\OH.TYF、Show 非模態。 */
if(typeof _missingExpert==="function"){
 var _origMissing=_missingExpert;
 _missingExpert=function(s,p){
  var captured=null;
  var origLog=(typeof logMsg==="function")?logMsg:null;
  if(origLog){
   logMsg=function(m){
    var t=String(m==null?"":m);
    if(t.indexOf("💡 ")===0)captured=t.slice(3);
    return origLog.apply(this,arguments);
   };
  }
  /*v165 D04 sim內層模態抑制:原版0x42e7bc只開一非模態倒數窗,OH照播*/
  var origExpert=(typeof showExpertSpeech==="function")?showExpertSpeech:null;
  if(origExpert)showExpertSpeech=function(){return false;};
  var r;
  try{r=_origMissing.apply(this,arguments);}
  finally{if(origLog)logMsg=origLog;if(origExpert)showExpertSpeech=origExpert;}
  if(captured&&typeof showExpertSpeech==="function"){
   var lines=null;
   if(typeof CSD_TALK_LINES!=="undefined"&&Array.isArray(CSD_TALK_LINES)){
    for(var gi=686;gi<=690&&!lines;gi++){
     var e=CSD_TALK_LINES[gi];if(!Array.isArray(e))continue;
     var pat=e.join("").split("%s").map(function(x){return x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}).join(".+");
     if(new RegExp("^"+pat+"$").test(captured)){
      var m=captured.match(new RegExp("^"+e.join("").split("%s").map(function(x){return x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}).join("(.+)")+"$"));
      var prod=m?m[1]:"";
      lines=[e[0]||"",e[1]||"",e[2]||""].map(function(x){return x.split("%s").join(prod);});
     }
    }
   }
   if(!lines){lines=captured.split("\n").map(function(x){return x.trim();});while(lines.length<3)lines.push("");}
   safe(function(){if(typeof playSound==="function")playSound("OH");});
   _suggestAt=0;
   safe(function(){
    showExpertSpeech("market",lines.slice(0,3),{mode:1,nonModal:true});
   });
  }
  return r;
 };
}

/* ---------- C13/C17 對手事件模態 ----------
   C13 對手蓋新分店:0x485b03-0x485bd4 填 CityGuide 三行後 post 0x8002,
       handler 0x42d9d4:+0x2ea=0 不倒數、ShowModal。
   C17 對手賣分店:0x44bc23-0x44bd29 TCCS 三行 ShowModal
       "%s把他的分店," / "%s 給賣掉了," / "加油加油~"。 */
var _pendingForm=null;
function openForm153(cls,labels){
 if(_pendingForm&&_pendingForm.cls===cls&&Date.now()-_pendingForm.at<8000)return;/*v170 D同事件窗待開不重複排隊*/
 var open=function(){
  safe(function(){if(typeof openDfm89==="function")openDfm89(cls);});
  _pendingForm={cls:cls,labels:labels,at:Date.now()};
  fixPendingForm();
 };
 var ov=document.querySelector("#overlay");
 if(!(ov&&ov.style.display==="flex"&&typeof delayedOverlay==="function"&&delayedOverlay(open,0)))open();
 retryOpen153(function(){return !!document.querySelector('[data-dfm89-form="'+cls+'"]');},open,6);
}
function retryOpen153(check,open,tries){
 if(check()||tries<=0)return;
 setTimeout(function(){
  if(check())return;
  var ov=document.querySelector("#overlay");
  if(!ov||ov.style.display!=="flex")open();
  retryOpen153(check,open,tries-1);
 },700);
}
/* TCCS 在 JS dfm90 已被賣店估價占用,事件窗以 DFM 座標自建:
   300x260、Label1(21,179) Label2(21,203) Label3(21,227)、Image1(240,80)確定 */
function openCCS153(l1,l2,l3){
 var open=function(){
  var esc=(typeof escUI==="function")?escUI:function(x){return String(x);};
  var lab=function(y,t){
   return '<span style="position:absolute;left:21px;top:'+y+'px;font-size:13px;line-height:13px;white-space:nowrap">'+esc(t)+"</span>";
  };
  var btn=(typeof csbtnImg==="function")?csbtnImg(0,"確定","width:40px;height:40px;display:block"):"確定";
  var html='<div data-v153-ccs="1" style="position:relative;width:300px;height:260px;overflow:hidden">'+
   lab(179,l1)+lab(203,l2)+lab(227,l3)+
   '<button type="button" id="v153CcsOk" aria-label="確定"/*v165 D16 TCCS Image1 Hint無ShowHint不顯示tooltip*/ style="position:absolute;left:240px;top:80px;width:40px;height:40px;padding:0;background:transparent;border:0">'+btn+"</button></div>";
  safe(function(){
   if(typeof showOverlay==="function"&&typeof dfmBox==="function"){
    showOverlay(dfmBox(300,260,"忍痛割~       愛!",html,"v152-nopad"));
   }
  });
  var b=document.querySelector("#v153CcsOk");
  if(b)b.onclick=function(){
   safe(function(){if(typeof playSound==="function")playSound("Sure");});
   safe(function(){hideOverlay();});
  };
 };
 var ov=document.querySelector("#overlay");
 if(!(ov&&ov.style.display==="flex"&&typeof delayedOverlay==="function"&&delayedOverlay(open,0)))open();
 retryOpen153(function(){return !!document.querySelector("[data-v153-ccs]");},open,6);
}
function setLabels(form,labels){
 ["Label1","Label2","Label3"].forEach(function(name,i){
  var el=form.querySelector('[data-dfm89="'+name+'"]');
  if(el)el.textContent=labels[i]||"";
 });
}
function fixPendingForm(){
 if(!_pendingForm)return;
 var form=document.querySelector('[data-dfm89-form="'+_pendingForm.cls+'"]');
 if(!form){
  if(Date.now()-_pendingForm.at>8000)_pendingForm=null;
  return;
 }
 setLabels(form,_pendingForm.labels);
 _pendingForm=null;
}
/* C14 TEnemyDead 台詞:FormShow 0x4dfff8 隨機抽 Csd group28(794-798)三段 */
var ENEMY_DEAD=[
 ["唉！真是天妒英才！竟會讓我失敗","！",""],
 ["我不相信我會輸！天啊！","",""],/*v165 D01 group28 794-798逐筆三段,不借下一筆*/
 ["看啥！我只是運氣不好罷了！","",""],
 ["給我記住！下次讓你好看！","",""],
 ["我…我……我…失…敗……了！","",""]
];
var _deadRivalName=null;
function fixEnemyDead(){
 document.querySelectorAll('[data-dfm89-form="TEnemyDead"]').forEach(function(form){
  if(form.getAttribute("data-v153-dead")==="1")return;
  form.setAttribute("data-v153-dead","1");
  setLabels(form,ENEMY_DEAD[(typeof csRand==="function"?csRand():Math.floor(Math.random()*32768))%ENEMY_DEAD.length]/*v154 B23 倒閉台詞rand()%len*/);
  /* C20 連鎖 logo:FormShow 0x4e0289-0x4e02a0 圖 index=連鎖欄位+75 */
  safe(function(){
   var img=form.querySelector('[data-dfm89="Image2"]');
   if(!img)return;
   var rival=null;
   if(typeof G!=="undefined"&&G&&Array.isArray(G.competitors)){
    rival=G.competitors.find(function(c){return c&&c.name===_deadRivalName;});
   }
   var orig=(rival&&Number.isInteger(rival.orig))?rival.orig:null;
   if(orig!=null&&typeof csbtnImg==="function"){
    var html=csbtnImg(75+orig,_deadRivalName,"width:100%;height:100%;display:block");
    if(html)img.innerHTML=html;
   }else{
    img.textContent="";
   }
  });
 });
}
/* C15 對手攻擊 AttackMessage 三行:
   成功 0x4856ab/0x642d63、L2 剪刀石頭布 0x642d1e 區、L3 %s不幸輸在第三把出%s 0x642d40;
   失敗 0x485723/0x642d72、L2 男生女生配 0x642d81、L3 %s沒有佔到任何便宜! 0x642d9f。 */
var _atkLines=[];
function fixAttackMessage(){
 if(_atkLines.length<3)return;
 document.querySelectorAll('[data-dfm89-form="TAttackMessage"]').forEach(function(form){
  var key=_atkLines.join("|");
  if(form.getAttribute("data-v153-atk")===key)return;
  var text=form.textContent||"";
  if(text.indexOf("被對手")<0&&text.indexOf("擋下了對手")<0&&
     text.indexOf(_atkLines[0])<0)return;
  form.setAttribute("data-v153-atk",key);
  setLabels(form,_atkLines);
 });
}
if(typeof logMsg==="function"){
 var _origLog153=logMsg;
 logMsg=function(m){
  var t=String(m==null?"":m);
  var r=_origLog153.apply(this,arguments);
  safe(function(){
   var dm=t.match(/^💀 對手「(.+)」倒閉了！$/);
   if(dm)_deadRivalName=dm[1];
   var mm=t.match(/^注意囉!\n(.+)蓋了新分店!$/);
   if(mm){openForm153("TCityGuide",["注意囉!",mm[1]+"蓋了新分店!",""]);return;}
   mm=t.match(/^🏚️ (.+)把他的分店,(.+) 給賣掉了,加油加油~$/);
   if(mm){openCCS153(mm[1]+"把他的分店,",mm[2]+" 給賣掉了,","加油加油~");return;}
   if(/使用.+攻擊/.test(t))_atkLines=[t];
   else if(_atkLines.length===1&&t.indexOf("雙方店長在一陣")===0)_atkLines.push(t);
   else if(_atkLines.length===2&&/不幸輸在第三把出/.test(t)){
    var atk=_atkLines[0].split("使用")[0];
    var loser=t.split("不幸輸在第三把出")[0];
    if(loser===atk){
     /* 失敗:攻擊方沒佔到便宜,L2 改男生女生配 */
     _atkLines[1]="雙方店長在一陣男生女生配之後!";
     _atkLines.push(atk+"沒有佔到任何便宜!");
    }else{
     _atkLines.push(t);
    }
   }
  });
  return r;
 };
}

/* ---------- C16 賣店後地塊變草地 ----------
   TSellStore Image2Click 0x4fc1a0:cell type=0x36(54 草地)、
   sprite=CSCon[54]+0x22、anchor=自身座標、rebuildable=1(0x4fc25b-0x4fc377)。 */
if(typeof city49Release==="function"){
 var _origRelease=city49Release;
 city49Release=function(cell){
  var wasPlayer=isObj(cell)&&cell.owner==="player"&&!(typeof window!=="undefined"&&window._city49Restoring);/*v170 D還原釋放不變草地*/
  var r=_origRelease.apply(this,arguments);
  if(wasPlayer&&isObj(cell)){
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

/* ---------- C18 對手特殊標記逐店粒度 ----------
   cap 函式 0x472d51:僅標記店(df7a==1)套特殊 cap/商譽;
   點選對手店啟動時記錄該店 key,_rivalStoreCap 對非標記店隱藏連鎖特殊。 */
if(typeof applySpecial==="function"){
 var _origApplySpecial=applySpecial;
 applySpecial=function(type,sub,target,isRival){
  var r=_origApplySpecial.apply(this,arguments);
  safe(function(){
   if(isRival&&isObj(target)&&typeof city49View!=="undefined"&&city49View&&city49View.sel){
    var cell=city49View.sel;
    if(cell.owner===target.name&&Number.isInteger(cell.row)&&Number.isInteger(cell.col)){
     target._specialStoreKey=cell.row+","+cell.col;
    }
   }
  });
  return r;
 };
}
if(typeof _rivalStoreCap==="function"){
 var _origRivalCap=_rivalStoreCap;
 _rivalStoreCap=function(c,e,compute){
  if(isObj(c)&&c._specialStoreKey&&e&&e.key!==c._specialStoreKey){
   var sp=c._special,ct=c.cheatType,cd=c.cheatDuration;
   c._special=null;c.cheatType=255;c.cheatDuration=0;
   try{return _origRivalCap.apply(this,arguments);}
   finally{c._special=sp;c.cheatType=ct;c.cheatDuration=cd;}
  }
  return _origRivalCap.apply(this,arguments);
 };
}

/* v148 H2 直接呼叫 closure 內 showExpertSpeechV148,全域包裝攔不到;
   以 pointerdown 旗標+observer 後處理專家窗三行(同 C07-C09 機制)。 */
function fixSuggestBox(){
 if(!_suggestAt||Date.now()-_suggestAt>3000)return;
 var box=document.querySelector('[data-v148-expert="market"]');
 if(!box||box.getAttribute("data-v153-suggest")==="1")return;
 if(typeof G==="undefined"||!G||!Array.isArray(G.stores)||!G.stores.length)return;
 box.setAttribute("data-v153-suggest","1");
 _suggestAt=0;
 var st=G.stores[Math.min(_sellSelIdx,G.stores.length-1)];
 var top=rankOrig(sellMap(st,"_v153SellThis"))[0];
 var lines;
 if(top){
  var seg=SELL_SUGGEST[(typeof csRand==="function"?csRand():Math.floor(Math.random()*32768))%3]/*v154 B23 賣店建議rand()%3*/;
  var nm=String((typeof P!=="undefined"&&P[top[0]])?P[top[0]].name:top[0]);
  lines=seg.map(function(s){return s.split("%s").join(nm);});
 }else lines=SELL_SUGGEST[2].slice();
 var ps=box.querySelectorAll('[role="region"] p');
 lines.forEach(function(t,i){
  var p=ps[i];
  if(!p&&ps[0]){
   p=ps[0].cloneNode(false);
   p.style.top=(parseInt(ps[0].style.top,10)+i*24)+"px";
   ps[0].parentElement.appendChild(p);
  }
  if(p){p.textContent=t;p.title=t;}
 });
}
function scan153(){
 safe(fixSuggestBox);
 safe(fixPendingForm);
 safe(fixEnemyDead);
 safe(fixAttackMessage);
 safe(fixDfmSellCheck);
}
safe(function(){
 new MutationObserver(scan153).observe(document.body,{childList:true,subtree:true});
});
setInterval(function(){if(window.__v177Gate('scan153',1400,700))scan153();},700);/*v177效能節流*/
window._v153City={rankOrig:rankOrig,fixSellCheck:fixSellCheck,scan:scan153};
})();
