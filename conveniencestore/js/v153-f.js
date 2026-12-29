"use strict";
/* v153 F組 主選單/財務/音效/文案:包裝層。證據見 audit_v153/audit_f.md。
   原版 cs.exe 只靜態分析,未執行。 */
(function(){
if(window._v153F)return;window._v153F=true;
window._v153FStats={postProcessed:0,suppressedPauseMsg:0};

/* F13 暫停 Image10Click 0x450a98:只切速度+Sure(0x450af5),無訊息文案;
   JS 三處自創「時間停止/恢復/已停止…」msg 抑制(aria 適配保留)。 */
if(typeof window.msg==="function"&&!window.msg._v153f){
  var _origMsg=window.msg;
  var _wrappedMsg=function(t){
    if(t==="時間停止"||t==="時間恢復"||t==="時間已停止，按上方速度鈕恢復。"){
      window._v153FStats.suppressedPauseMsg++;return;
    }
    return _origMsg.apply(this,arguments);
  };
  _wrappedMsg._v153f=true;
  window.msg=_wrappedMsg;
}

/* F12 TFClose Image3確定 DFM 無 OnMouseUp(0x2e54c9 僅 MouseDown/Click),
   按下圖不因 pointerup 還原,Click 0x4eef9c 才還原圖0並 ModalResult=1。
   通用 pressed 綁定 pointerup 還原,此處於其後把圖設回按下圖1。 */
document.addEventListener("pointerup",function(e){
  var b=e.target&&e.target.closest?e.target.closest('[data-dfm89-form="TFClose"] [data-dfm89="Image3"]'):null;
  if(!b)return;
  setTimeout(function(){
    if(!b.isConnected)return;
    var im=b.querySelector("img");
    if(im&&typeof origSrc==="function"){
      var ps=origSrc("btn",1);
      if(ps)im.src=ps;
    }
    b.setAttribute("data-v153f-pressed-kept","1");
  },0);
},true);

/* F22 TSellCheck 建議 Image2Click 0x4bc578:開 TSellProTalk 模態
   (0x4bc83d 起 ShowModal),非 toast。JS dfm90 sellAdvice 只 msg 自創句;
   攔截改走既有 showExpertSpeech("market") 專家窗(台詞內容 partial,見 audit)。 */
document.addEventListener("click",function(e){
  var b=e.target&&e.target.closest?e.target.closest('[data-dfm89-form="TSellCheck"] [data-dfm89="Image2"]'):null;
  if(!b)return;
  if(typeof showExpertSpeech!=="function")return;
  e.preventDefault();e.stopPropagation();
  try{if(typeof playSound==="function")playSound("Sure");}catch(err){}
  /*v165 D09 Image2Click 0x4bc578 dfm89路徑:StoreBox所選店本月第一名rand%3+676/無678三段*/
  var lines=["什麼東西賣得好，就多擺一點貨架","，多進一點貨呀！這種道理也不懂","啊！"];
  try{
    var form=b.closest('[data-dfm89-form="TSellCheck"]');
    var sel=form?form.querySelector('[data-dfm89="StoreBox"] select,[data-dfm89="StoreBox"]'):null;
    var idx=sel?Math.trunc(+sel.value)||0:0;
    var st=(typeof G!=="undefined"&&G&&Array.isArray(G.stores))?G.stores[Math.max(0,Math.min(idx,G.stores.length-1))]:null;
    var top=(st&&window._v153City&&window._v153City.rankOrig)?window._v153City.rankOrig(st._v153SellThis||{})[0]:null;
    if(top){
      var SEG=[["以我專業的素養來說，多進點兒%s","吧！",""],
               ["好消息！%s榮登銷售排行榜第一名","！",""],
               ["什麼東西賣得好，就多擺一點貨架","，多進一點貨呀！這種道理也不懂","啊！"]];
      var nm=String((typeof P!=="undefined"&&P[top[0]])?P[top[0]].name:top[0]);
      lines=SEG[(typeof csRand==="function"?csRand():Math.floor(Math.random()*32768))%3]
        .map(function(x){return x.split("%s").join(nm);});
    }
  }catch(err){}
  showExpertSpeech("market",lines,{force:true});
},true);

/* 後處理:選單/tooltip/文案/title 逐字核對 */
var _TOOLTIPS={
  TMonthReport:{Image7:"確定"},
  TBuyStoreReport:{Image7:"確定"},
  TSellStore:{Image4:"確定",Image3:"取消"},
  TSellCheck:{Image2:"建議",Image9:"確定"},
  TAboutBox:{Image1:"確定"},
  TFClose:{Image4:"放棄",Image3:"確定"}
};
function postProcess(){
  var changed=0;
  /* F01 背景音樂設定 N5(field+0x3c4)CS mode0 隱藏:
     0x434b48 mode分支,0x434bcb xor edx,edx 設 Visible=False。
     推翻 v152 D-06 補選單作法;BGM 功能本身不刪。 */
  document.querySelectorAll(".v132-menu-panel .v132-menu-item").forEach(function(b){
    var lab=b.querySelector(".v132-menu-label");
    if(lab&&lab.textContent==="背景音樂設定"){
      var sub=b.nextElementSibling;
      if(sub&&sub.classList.contains("v132-menu-sub"))sub.remove();
      b.remove();changed++;
    }
  });
  /* F02-F07 ShowHint=True 按鈕 tooltip 恢復,推翻 v150 Y16:
     DFM ShowHint off 見 audit;v150 postProcess 移除 title,此處後載入設回。 */
  Object.keys(_TOOLTIPS).forEach(function(cls){
    var map=_TOOLTIPS[cls];
    Object.keys(map).forEach(function(name){
      document.querySelectorAll('[data-dfm89-form="'+cls+'"] [data-dfm89="'+name+'"]').forEach(function(el){
        if(el.title!==map[name]){el.title=map[name];changed++;}
      });
    });
  });
  /* F08 TShowToyPic Image1 DFM 無 Hint(FormPaint 0x56f710,選圖欄位+0x2cc,
     +0x2c4=Image1元件):移除自創 title「玩具圖/關閉玩具圖」,aria 適配保留。 */
  document.querySelectorAll('[data-dfm89-form="TShowToyPic"] [data-dfm89="Image1"]').forEach(function(el){
    if(el.title){el.removeAttribute("title");changed++;}
  });
  document.querySelectorAll('button[title="關閉玩具圖"]').forEach(function(el){
    el.removeAttribute("title");changed++;
  });
  /* F15-F17 Guess/Gopher/FB/QForm 入口證據文案更正(舊「不開放/入口未明」) */
  document.querySelectorAll("[data-v152-note]").forEach(function(el){
    var cls=el.getAttribute("data-v152-note");
    if(cls==="TGopher"){
      var t="打地鼠（攻擊時由設定旗標觸發 0x428c12；DirectDraw 繪製未接，待證據）";
      if(el.textContent!==t){el.textContent=t;el.setAttribute("data-adapt","HTML適配說明:"+t);changed++;}
    }else if(cls==="TFB"){
      var t2="FB（抓大頭僅 FK 訓練分支 0x4f8b0d；DirectDraw 繪製未接，待證據）";
      if(el.textContent!==t2){el.textContent=t2;el.setAttribute("data-adapt","HTML適配說明:"+t2);changed++;}
    }
  });
  document.querySelectorAll('[data-dfm89-form="TQForm"]').forEach(function(scope){
    scope.querySelectorAll("button[title]").forEach(function(b){
      if(b.title.indexOf("本版僅便利商店")>=0){
        b.title="惡犬狂奔問答（被攻擊且旗標開啟時觸發，題庫待證據）";changed++;
      }
    });
    scope.querySelectorAll("*").forEach(function(el){
      if(el.children.length===0&&el.textContent==="本版僅便利商店，此問答不開放。"){
        el.textContent="惡犬狂奔問答：被攻擊且設定旗標開啟時觸發（0x4a6dfa），題庫內容待證據。";
        changed++;
      }
    });
  });
  /* F18-F21 主選單 HTML 按鈕 title 逐字:
     新的地圖 Hint=Create a new file(DFM 0x314e85);
     顯示心情泡泡/儲存/載入/速度 DFM 無 Hint,不顯示自創 title。 */
  var bn=document.querySelector("#btnNew");
  if(bn&&bn.title!=="Create a new file"){bn.title="Create a new file";changed++;}
  ["#btnMood","#btnSave","#btnLoad"].forEach(function(sel){
    var el=document.querySelector(sel);
    if(el&&el.title){el.removeAttribute("title");changed++;}
  });
  document.querySelectorAll("#menubar [data-speed][title]").forEach(function(el){
    el.removeAttribute("title");changed++;
  });
  /* F23 暫停鈕 aria 逐字:DFM Image10 Hint=暫停(0x314b63),SpeedPanel
     ShowHint=False(0x31431c)無 title;aria 適配只用「暫停」。 */
  document.querySelectorAll("[data-d91-pause]").forEach(function(el){
    if(el.getAttribute("aria-label")!=="暫停"){el.setAttribute("aria-label","暫停");changed++;}
    if(el.title){el.removeAttribute("title");changed++;}
  });
  /* F10-F12 TGuess 結算文案逐字:
     勝 MessageBox caption 正確答案!!!(0x6921dc)/text 恭喜!恭喜!終於答對了!(0x6921c6) 0x5a50fa;
     敗 caption 結束!!!(0x6921f4)/text 真是遜斃了!(0x6921e8) 0x5a5134,不揭示答案;
     「還剩 N 次」原版無此文案,移除。 */
  var gm=document.querySelector("#d91GuessMsg");
  if(gm){
    var gt=gm.textContent;
    if(gt==="恭喜!恭喜!終於答對了!"){
      gm.textContent="正確答案!!!\n恭喜!恭喜!終於答對了!";changed++;
    }else if(/^真是遜斃了!答案是 /.test(gt)){
      gm.textContent="結束!!!\n真是遜斃了!";changed++;
    }else if(/^還剩 \d+ 次。$/.test(gt)){
      gm.textContent="";changed++;
    }
  }
  if(changed)window._v153FStats.postProcessed+=changed;
}
var _mo=new MutationObserver(function(){postProcess();});
function startObserver(){
  if(document.body){_mo.observe(document.body,{childList:true,subtree:true,characterData:true});postProcess();}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startObserver);
else startObserver();
})();
