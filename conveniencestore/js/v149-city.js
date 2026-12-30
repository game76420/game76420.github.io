/* v149 城市/專家/宣傳/開店編輯器 — 靜態反編譯 cs.exe 證據實作,原版未執行。
   待裁決(TON/FK/地圖難度/HTML✕/遮罩半透明)未碰;編輯器預設小未改。 */
(function(){
"use strict";
function safe(fn){try{return fn();}catch(e){return undefined;}}
function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}

/* ===== 1. D2 會計刻度階梯逐式轉寫 (0x4f0674) + 2. P1 月份/歷史對齊 =====
   原版:cx=累計月數(game+0x4c),n=min(12,cx),歷史陣列零初始化(store+0x27c,48B),
   月標籤 start=(cx>12?(cx-6)%12:6),label=(start+i)%12+1(7月開局)。
   JS曆法1月開局:endMonth已push結束月,completed=(year-1)*12+(month-1),
   n=min(12,completed),店歷史短於n左補0,標籤最後一筆=上月往回推(等價換算)。 */
function ladder(k){return k<=1?1:k===2?2:k===3?2:k===4?4:k<=7?5:k<=9?8:10;} /*0x4f0aa8/0x4f0c0c*/
function chartSVG149(vals,labels){
  var textH=13; /*量測「便利商店」0x65eaee字高,DFM預設字體約13*/
  var n=vals.length;
  var mx=n?Math.max.apply(null,vals):0, mn=n?Math.min.apply(null,vals):0;
  var hi=(Math.trunc(mx/1000)+(mx%1000?1:0))*1000;
  var lo=(Math.trunc(mn/1000)-(mn%1000?1:0))*1000;
  var baseY,range,ticks=[]; /*{y,label}*/
  var tickCount=Math.min(10,Math.trunc(250/textH));
  if(mx<0){ /*全負*/
    baseY=30;range=-lo;
    var stepY=Math.trunc(250/tickCount),vStep=Math.trunc(lo/tickCount);
    for(var i=0;i<tickCount;i++)ticks.push({y:280-i*stepY,label:lo-i*vStep});
  }else if(mn>=0&&mx>0){ /*全正*/
    baseY=280;range=hi;
    var stepY2=Math.trunc(250/tickCount),vStep2=Math.trunc(hi/tickCount);
    for(var i2=0;i2<tickCount;i2++)ticks.push({y:30+i2*stepY2,label:hi-i2*vStep2});
  }else if(mn<0&&mx>0){ /*跨正負*/
    range=hi-lo;
    var upperH=Math.trunc(hi*250/range);baseY=30+upperH;
    var lowerH=280-baseY;
    var upT=ladder(Math.trunc(upperH/textH)),loT=ladder(Math.trunc(lowerH/textH));
    for(var i3=0;i3<upT;i3++)ticks.push({y:30+Math.trunc(i3*upperH/upT),label:hi-i3*Math.trunc(hi/upT)});
    for(var i4=0;i4<loT;i4++)ticks.push({y:280-Math.trunc(i4*lowerH/loT),label:lo-i4*Math.trunc(lo/loT)});
  }else{baseY=280;range=1;} /*全零:原版range未初始化,HTML guard(適配)*/
  range=Math.max(1,range);
  var out="";
  [79,80,81].forEach(function(x){out+='<line x1="'+x+'" y1="10" x2="'+x+'" y2="300" stroke="#000" stroke-width="1"/>';});
  ticks.forEach(function(t){
    out+='<line x1="80" y1="'+t.y+'" x2="590" y2="'+t.y+'" stroke="#000" stroke-width="0.5"/>';
    if(t.label!==0)out+='<text x="75" y="'+(t.y-Math.trunc(textH/2)+11)+'" font-size="12" text-anchor="end" data-v149-tick="'+t.label+'">'+t.label+"</text>";
  });
  [-1,0,1].forEach(function(d){out+='<line x1="80" y1="'+(baseY+d)+'" x2="590" y2="'+(baseY+d)+'" stroke="#000" stroke-width="1"/>';});
  out+='<text x="75" y="'+(baseY-Math.trunc(textH/2)+11)+'" font-size="12" text-anchor="end">0</text>';
  vals.forEach(function(val,i){
    var h=Math.trunc(val*250/range),x=100+i*40;
    var y=h>=0?baseY-h:baseY,hh=Math.abs(h);
    out+='<rect x="'+x+'" y="'+y+'" width="30" height="'+hh+'" fill="#008000" data-v149-bar="'+val+'"/>';
    if(labels&&labels[i]!=null){
      var ly=h>=0?(baseY-h-textH-2+11):(baseY-h+2+11); /*0x4f10be:正值top=baseY-h-textH-2,負值top=baseY-h+2*/
      out+='<text x="'+(x+15)+'" y="'+ly+'" font-size="12" text-anchor="middle" data-v149-mlabel="'+labels[i]+'">'+labels[i]+"月</text>";
    }
  });
  return out;
}
window._v149MoneyChart=chartSVG149;
if(typeof openMoneyControl88==="function"){
  var _origMoney=openMoneyControl88;
  openMoneyControl88=function(){
    var r=_origMoney.apply(this,arguments);
    safe(function(){
      var sel=(typeof window!=="undefined"&&Number.isInteger(window._v147MoneySel))?window._v147MoneySel:G.active;
      var entries=(typeof _uniqStoreEntries==="function")?_uniqStoreEntries(G.stores):G.stores.map(function(st,i){return{st:st,i:i};});
      var ent=entries.find(function(e){return e.i===sel;})||entries[0];if(!ent)return;
      var s=ent.st;
      var completed=Math.max(0,((+G.year||1)-1)*12+((+G.month||1)-1));
      var n=Math.min(12,completed);
      var hist=(Array.isArray(s.income12)?s.income12.slice(-12):[]).map(function(v){return Number.isFinite(+v)?Math.trunc(+v):0;});
      while(hist.length<n)hist.unshift(0); /*P1:原版零初始化歷史左補0*/
      hist=n>0?hist.slice(-n):[];/*v169 D:slice(-0)等於全取,完成月數0時誤顯*/
      var curMonth=Math.min(12,Math.max(1,+G.month||1));
      var labels=hist.map(function(_,i){var back=hist.length-i;return ((curMonth-1-back)%12+12)%12+1;});
      var box=document.querySelector("[data-v148-money-chart] svg");
      if(box){box.innerHTML=chartSVG149(hist,labels);box.setAttribute("data-v149-chart","1");}
      var wrap=document.querySelector("[data-v148-money-chart]");
      if(wrap)wrap.setAttribute("aria-label",s.name+"近"+hist.length+"個月收入長條圖："+hist.map(function(v){return v+"元";}).join("、"));
    });
    return r;
  };
}

/* ===== 3. G3 fillLevel=精靈變體索引非上架比例 (0x445a34:0->2,1->1,2->0) =====
   三鈕永遠隱藏(P5,見下),fillLevel恆為FormShow預設2(0x46893d)->編輯器預覽恆滿狀態0。 */
if(typeof kindStateSp==="function"){
  var _origKindState=kindStateSp;
  kindStateSp=function(s,kind){
    if(typeof layoutMode!=="undefined"&&layoutMode){
      var fl=safe(function(){return window._v148?window._v148.fillLevel:2;});
      return fl===0?2:fl===1?1:0;
    }
    return _origKindState.apply(this,arguments);
  };
}

/* ===== 4. G2 編輯器Timer:僅預覽區hover啟動,200ms兩幀位移27px =====
   0x463938:滑鼠x<=130&&y<=130啟用Timer1否則停用;0x46cd64:+0x1e94在0/27交替;
   0x464465:預覽來源left=kind*54+offset。JS預覽非sprite sheet,以水平位移呈現(適配)。 */
var _pvHover=false,_pvFrame=0;
var _lbPv182=null;
document.addEventListener("pointermove",function(e){
  /*v182:節點快取+只在配置模式判定,舊版每pointermove全文件querySelector*/
  if(typeof layoutMode==="undefined"||!layoutMode){_pvHover=false;return;}
  if(!_lbPv182||!_lbPv182.isConnected)_lbPv182=document.querySelector("#lbPreview");
  var pv=_lbPv182;
  _pvHover=!!(pv&&e.target&&pv.contains(e.target));
},true);
setInterval(function(){
  if(document.visibilityState==="hidden")return;/*v182輪詢閘門*/
  if(!_lbPv182||!_lbPv182.isConnected)_lbPv182=document.querySelector("#lbPreview");
  var pv=_lbPv182;
  if(!pv)return;
  if(pv.style.outline!=="none")pv.style.setProperty("outline","none","important");
  if(_pvHover&&typeof layoutMode!=="undefined"&&layoutMode){
    _pvFrame=_pvFrame?0:27;
    pv.setAttribute("data-v149-blink",String(_pvFrame));
    pv.style.transform=_pvFrame?"translateX(-27px)":"";
  }else if(_pvFrame||pv.getAttribute("data-v149-blink")!=="0"){
    _pvFrame=0;pv.setAttribute("data-v149-blink","0");pv.style.transform="";
  }
},200);

/* ===== 5. P5 滿/中/空三鈕原版永遠隱藏 =====
   DFM Visible=False(440,76/91/106);TSEdit方法範圍0x463938-0x46e000無[reg+0x2ec/2f0/2f4]參照。 */
setInterval(function(){
  /*v182:只在配置模式掃描+同值守衛+隱藏不跑*/
  if(document.visibilityState==="hidden")return;
  if(typeof layoutMode==="undefined"||!layoutMode)return;
  document.querySelectorAll('[data-dfm89="SpeedButton1"],[data-dfm89="SpeedButton2"],[data-dfm89="SpeedButton3"]').forEach(function(el){
    if(el.style.display!=="none"&&el.closest('[data-win="TSEdit"],[data-dfm88="sedit"]'))el.style.display="none";
  });
},800);

/* ===== 專家模態攔截共用 ===== */
function expert(kind,lines,opts){
  if(typeof showExpertSpeech!=="function")return false;
  opts=opts||{};opts.mode=0;if(opts.rawLines==null)opts.rawLines=true/*v165 D08 TSEditProSpeech三Label全覆寫0x469c40,不前置設計介紹*/;opts.force=true;
  return showExpertSpeech(kind,lines,opts);
}
/* 6. P6 破產:首月警告模態(0x450437,三行0x6346e0/6346f0/63470a,ShowModal 0x45057c);
      連續第二月破產模態(0x44ffa4,三行0x63465c/634675/63468b,ShowModal 0x450131)後進既有結局。 */
var _bankruptShown=false;var _bankruptOwner=null;/*v165 A2 新局/讀檔重置工作階段旗標*/
if(typeof showOverlay==="function"){
  var _origShowOverlay=showOverlay;
  showOverlay=function(html,nested,keepStack){
    if(typeof G!=="undefined"&&_bankruptOwner!==G){_bankruptOwner=G;_bankruptShown=false;}
    if(typeof html==="string"&&html.indexOf("GAME OVER")>=0&&html.indexOf("週轉時間已經到了")>=0&&!_bankruptShown){
      _bankruptShown=true;
      var self=this,args=arguments;
      if(expert("account",["很抱歉!週轉時間已經到了,","您的行李可以收一收了,","到別的地方東山再起吧!"],
        {nested:true,onOk:function(){_origShowOverlay.apply(self,args);},
         onCancel:function(){_origShowOverlay.apply(self,args);}}))return;
    }
    return _origShowOverlay.apply(this,arguments);
  };
}
/* msg/notifyInfo 精確攔截表:原版皆ShowModal專家窗,JS原為訊息列/通知 */
var MODAL_MAP=[
  /*P6首月警告*/
  {re:/^您的金錢不夠了!\n您還有一個月的時間來挽救!\n只剩一個月了哦!$/,kind:"account",
   lines:["您的金錢不夠了!","您還有一個月的時間來挽救!","只剩一個月了哦!"]},
  /*7. P7 訓練金額不足:TraningCheck三點0x4daaa9/0x4db3d7/0x4db51c皆ShowModal,台詞0x656f5b*/
  {re:/^您的金額不夠哦!$/,kind:"training",lines:["您的金額不夠哦!","",""]},
  /*8. P8 Employ確定未徵人:0x4d4220三行,ShowModal 0x4d42e0*/
  {re:/^您還沒有徵人!\n這樣是不行的喔!\n要乖喔!/,kind:"hr",
   lines:["您還沒有徵人!","這樣是不行的喔!","要乖喔!"]},
  /*9. Employ雇用未選班別:0x4d40b7三行ShowModal*/
  {re:/^不行哦!\n你還沒決定要讓他上什麼班!\n店長\?早班、午班還是晚班\?$/,kind:"hr",
   lines:["不行哦!","你還沒決定要讓他上什麼班!","店長?早班、午班還是晚班?"]},
  /*10-13. 編輯器放置錯誤:SEditProSpeech ShowModal 0x469c86/0x469d57/0x469e28/0x469ef9*/
  {re:/^重疊到別的貨架了喲,/,kind:"design",lines:["重疊到別的貨架了喲,","您也真是的!","喔~呵~呵~呵~!"]},
  {re:/^擋到別的貨架了喲,/,kind:"design",lines:["擋到別的貨架了喲,","您也太不小心了!","喔~呵~呵~呵~!"]},
  {re:/^被別的貨架擋到了喲,/,kind:"design",lines:["被別的貨架擋到了喲,","要專心一點喔!","喔~呵~呵~呵~!"]},
  {re:/^還有一些貨架沒有擺進來喲,/,kind:"design",lines:["還有一些貨架沒有擺進來喲,","最右邊的列表要全部都打勾才行喔!","喔~呵~呵~呵~!"]}
];
function interceptModal(text){
  if(typeof text!=="string")return false;
  for(var i=0;i<MODAL_MAP.length;i++){
    if(MODAL_MAP[i].re.test(text)){
      return expert(MODAL_MAP[i].kind,MODAL_MAP[i].lines.slice(),{nested:true});
    }
  }
  return false;
}
if(typeof msg==="function"){
  var _origMsg=msg;
  msg=function(m){if(interceptModal(m))return;return _origMsg.apply(this,arguments);};
}
if(typeof notifyInfo==="function"){
  var _origNotify=notifyInfo;
  notifyInfo=function(m){if(interceptModal(m))return;return _origNotify.apply(this,arguments);};
}

/* ===== 14. P2 SpecialStoreMan節日店長談話 =====
   觸發0x42e508:hour==12;type:12月4週19/1月4週20/4月3週22/7月4週21/8月4週18/12月2週23;
   FormShow 0x4f2d3c:TYF群組type隨機句;ShowModal mode0不倒數。JS CSD群組18-23對應。 */
var FEST={ "12-4":19,"1-4":20,"4-3":22,"7-4":21,"8-4":18,"12-2":23 };
var _festShown={};var _festOwner=null;
if(typeof hourly==="function"){
  var _origHourly=hourly;
  hourly=function(){
    var r=_origHourly.apply(this,arguments);
    safe(function(){
      if(!G||G.phase!=="play"||G.gameOver||+G.hour!==12)return;
      if(typeof layoutMode!=="undefined"&&layoutMode)return;
      var week=Math.max(1,Math.min(4,Math.trunc(+G.day)||1));/*v165 D05 G.day即月內週1-4,觸發0x42e508*/
      var type=FEST[(+G.month)+"-"+week];
      if(type==null)return;
      if(_festOwner!==G){_festOwner=G;_festShown={};}
      var key=G.year+"-"+G.month+"-"+week;
      if(_festShown[key])return;
      /*v170 D:專家窗真顯示後才標記,台詞缺席/開窗失敗下個整點可重試*/
      /*v165 D06/D07 FormShow 0x4f2d3c:group18-23起點742+（type-18)*5,rand%5三段;表單TSpecialStoreMan=special*/
      var starts={18:742,19:747,20:752,21:757,22:762,23:767};
      var seg=null;
      if(typeof CSD_TALK_LINES!=="undefined"&&Array.isArray(CSD_TALK_LINES)){
        var e=CSD_TALK_LINES[starts[type]+((typeof csRand==="function"?csRand():Math.floor(Math.random()*32768))%5)];
        if(Array.isArray(e))seg=[e[0]||"",e[1]||"",e[2]||""];
      }
      if(!seg){var line=safe(function(){return typeof csdText==="function"?csdText(type,"",null):"";})||"";seg=[line,"",""];}
      if(seg[0]&&expert("special",seg,{}))_festShown[key]=1;
    });
    return r;
  };
}
window._v149={chart:chartSVG149,ladder:ladder,fest:FEST};
})();
