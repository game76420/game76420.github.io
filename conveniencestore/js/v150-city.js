/* v150 城市/專家/開店 — 人事專家優先。原版 cs.exe 只靜態分析未執行。
   待裁決(TON/FK/地圖難度收斂/HTML✕/遮罩半透明)未碰；partial/HTML適配不計入完整項。 */
(function(){
"use strict";
function safe(fn){try{return fn();}catch(e){return undefined;}}
function linesOf(tips){return (Array.isArray(tips)?tips:[tips]).map(function(x){return String(x==null?"":x);});}
var HR_SINGLE=[
 ["您還缺少一些店員!","這樣是不行的喔!","要乖喔!"],
 ["已經沒有人可以面試了!","",""],
 ["您還沒有徵人!","這樣是不行的喔!","要乖喔!"],
 ["不行哦!","你還沒決定要讓他上什麼班!","店長?早班、午班還是晚班?"],
 ["有人來應徵了喔,","可以去面試了,","要在一週內決定喔!"]
];
function isHrSingle(lines){
 return HR_SINGLE.some(function(a){return a[0]===lines[0]&&a[1]===(lines[1]||"")&&a[2]===(lines[2]||"");});
}
function fixHrSingleBox(box){
 if(!box||box.getAttribute("data-v150-hr-single")==="1")return;
 var text=box.textContent||"";
 var hit=HR_SINGLE.some(function(a){return text.indexOf(a[0])>=0&&(a[1]===""||text.indexOf(a[1])>=0);});
 if(!hit)return;
 box.setAttribute("data-v150-hr-single","1");
 var btns=box.querySelectorAll("[data-v148-expert-btn]");
 if(btns[0])btns[0].style.display="none"; /* FormShow 0x4df6a4: +0x2ef=0 隱藏 Image3(192,80) */
 if(btns[1]){
  btns[1].style.left="240px";btns[1].style.top="80px";
  btns[1].title="確定";btns[1].setAttribute("aria-label","確定"); /* 0x4df7cb Hint=確定 0x658c0d */
  safe(function(){if(typeof csbtnImg==="function")btns[1].innerHTML=csbtnImg(0,"確定","width:40px;height:40px")||btns[1].innerHTML;});
 }
}
function scanHrSingle(){
 document.querySelectorAll('[data-v148-expert="hr"]').forEach(fixHrSingleBox);
 var ad=document.querySelector("#btnRecruitAd");
 if(ad&&typeof G!=="undefined"&&G){if(G._recruitAt)ad.style.display="none";else if(ad.style.display==="none")ad.style.display="";} /* 0x4c2820-0x4c2835 Visible=倒數byte==0;v169 D清除後還原 */
}
safe(function(){new MutationObserver(scanHrSingle).observe(document.body,{childList:true,subtree:true});});
setInterval(function(){if(window.__v177Gate('scan150',1400,700))scanHrSingle();},700);/*v177效能節流*/

/* 1-4,6 人事通知型單鈕共用機制；逐觸發點證據見登錄。 */
if(typeof showExpertSpeech==="function"){
 var _origExpert=showExpertSpeech;
 showExpertSpeech=function(kind,tips,opts){
  opts=Object.assign({},opts||{});
  var lines=linesOf(tips);
  if(kind==="hr"&&isHrSingle(lines)){
   /* 右鈕在 v148 內部以 index1 結算為 cancel；通知型原版只有確定，改走 onOk。 */
   if(typeof opts.onOk==="function"&&typeof opts.onCancel!=="function")opts.onCancel=opts.onOk;
   else if(typeof opts.onOk==="function")opts.onCancel=opts.onOk;
  }
  var r=_origExpert.call(this,kind,tips,opts);
  scanHrSingle();
  return r;
 };
}

/* 7 非模態事件專家倒數歸零只關自己的窗，不誤關 overlay。 */
if(typeof _v146CountdownTitle==="function"){
 var _origCountdown=_v146CountdownTitle;
 _v146CountdownTitle=function(base,box,sep){
  var win=box&&box.closest?box.closest(".cs-win[data-win]"):null;
  if(!win)return _origCountdown.apply(this,arguments);
  var cls=win.getAttribute("data-win"),n=6;
  var title=box.querySelector(".dfm94-title");
  if(!title)return;
  var set=function(){title.textContent=base+(sep==null?" ~":sep)+n;title.title=title.textContent;};
  set();
  var iv=setInterval(function(){
   if(!box.isConnected){clearInterval(iv);return;}
   n--;
   if(n<=0){clearInterval(iv);safe(function(){hideWindow(cls);});return;}
   set();
  },1000);
  box.querySelectorAll("button").forEach(function(b){b.addEventListener("click",function(){clearInterval(iv);},{once:true});});
 };
}

/* 5 Employ 營運中佔位雇用：hr 專家雙鈕解雇確認模態。 */
if(typeof confirmOverlay==="function"){
 var _origConfirm=confirmOverlay;
 confirmOverlay=function(text,onOk,onCancel){
  var t=String(text||"");
  if(t.indexOf("您確定嗎?")===0&&t.indexOf("這樣會把原本的店員解雇!")>0&&typeof showExpertSpeech==="function"){
   return showExpertSpeech("hr",["您確定嗎?","這樣會把原本的店員解雇!",""],
    {mode:0,rawLines:true,force:true,nested:!!(document.querySelector("#overlay")&&document.querySelector("#overlay").style.display==="flex"),onOk:onOk,onCancel:onCancel});/*v152 E11解雇確認巢狀同框,底層不消失*/
  }
  return _origConfirm.apply(this,arguments);
 };
}

/* 6 應徵者到來：原版 hr 非模態倒數單鈕窗（0x42de1e/0x42de49）。 */
if(typeof showRecruitArrival==="function"){
 var _origRecruitArrival=showRecruitArrival;
 showRecruitArrival=function(){
  if(typeof window!=="undefined"&&window._buyReportActive)return false;
  if(typeof candidates==="undefined"||!Array.isArray(candidates)||!candidates.length)return false;
  if(typeof layoutMode!=="undefined"&&layoutMode)return false;
  safe(function(){tab="staff";renderAll();});
  safe(function(){
   var at=typeof numStrict==="function"?numStrict(G&&G._candExpireAt):null;
   /*v153 E04 不延長應徵者效期0x4840a0*/
  });
  safe(function(){playSound("OH");});
  var ok=typeof showExpertSpeech==="function"&&showExpertSpeech("hr",
   ["有人來應徵了喔,","可以去面試了,","要在一週內決定喔!"],
   {mode:1,nonModal:true,rawLines:true,force:true});
  if(ok){
   if(typeof window!=="undefined")window._recruitInterviewPending=false;
   safe(function(){_recruitAutoToken=null;_recruitAutoRetry=0;});
   scanHrSingle();
   return true;
  }
  return _origRecruitArrival.apply(this,arguments);
 };
}

/* 8 開店流程中隱藏 Employ 確定鈕；保留既有先離開出口避免卡死。 */
if(typeof showCandidate==="function"){
 var _origShowCandidate=showCandidate;
 showCandidate=function(){
  var r=_origShowCandidate.apply(this,arguments);
  safe(function(){
   var s=typeof store==="function"?store():null;
   var setup=(typeof G!=="undefined"&&G&&(+G._openFlow>0||G._setupBranch))||(s&&s.notOpen===true);
   var b=document.querySelector("#candClose");
   if(setup&&b)b.style.display="none"; /* Employ FormShow 0x4d35e4 開店流程隱藏確定鈕 */
  });
  return r;
 };
}

function openModalForm(cls){
 var open=function(){safe(function(){if(typeof openDfm89==="function")openDfm89(cls);});};
 var ov=document.querySelector("#overlay");
 if(ov&&ov.style.display==="flex"&&typeof delayedOverlay==="function"){
  if(delayedOverlay(open,0))return true;
 }
 open();return true;
}
function afterOverlayClosed(fn){
 var tries=0;
 var iv=setInterval(function(){
  tries++;
  var ov=document.querySelector("#overlay");
  if(!ov||ov.style.display!=="flex"||tries>120){clearInterval(iv);fn();}
 },250);
}

/* 9-10,13-14,16 msg 精確攔截。 */
if(typeof msg==="function"){
 var _origMsg=msg;
 msg=function(m){
  var t=String(m==null?"":m);
  if(t==="已經過了一週了喲!\n您新開的店還沒有營業喔!"&&typeof showExpertSpeech==="function"){
   safe(function(){playSound("OH");});
   return showExpertSpeech("market",["已經過了一週了喲!","您新開的店還沒有營業喔!",""],
    {mode:1,nonModal:true,rawLines:true,force:true});
  }
  if(t.indexOf("已登廣告徵人（扣")===0){
   var cash=safe(function(){return Math.trunc(+G.cash);});
   var r=_origMsg.call(this,"金額: "+cash+"元"); /* 0x4c2749/0x4c27a7 */
   scanHrSingle();return r;
  }
  if(t==="您所擁有的金額不夠喔!\n起碼要要有70萬的資金喔!\n再多存點錢吧!"&&typeof showExpertSpeech==="function"){
   return showExpertSpeech("account",["您所擁有的金額不夠喔!","起碼要要有70萬的資金喔!","再多存點錢吧!"],
    {mode:0,rawLines:true,force:true,nested:true});
  }
  var r2=_origMsg.apply(this,arguments);
  var success=t.indexOf("💥 被對手")===0;
  var fail=t.indexOf("🛡️ ")===0&&t.indexOf("擋下了對手的")>0;
  if(success||fail){
   var kind=t.indexOf("搶劫")>=0?3:t.indexOf("下毒")>=0?4:-1;
   safe(function(){playSound(success?"BAD":"L");});
   var fillAttack=function(){
    var tries=0,iv=setInterval(function(){
     tries++;
     var box=document.querySelector("#overlayBox");
     if(box&&(box.textContent||"").indexOf("小道消息")>=0){
      clearInterval(iv);
      var filled=0;
      box.querySelectorAll("*").forEach(function(el){
       if(el.children.length===0&&/尚無攻擊訊息|發生攻擊後會顯示/.test(el.textContent||"")){
        el.textContent=filled++===0?t.replace(/^[^A-Za-z0-9\u4e00-\u9fff]+/u,""):"";
       }
      });
     }else if(tries>40)clearInterval(iv);
    },200);
   };
   if(success&&(kind===3||kind===4)&&typeof showSpecialDay==="function"){
    showSpecialDay(kind===3?13:12,false); /* 0x427a02 type13 / 0x427a76 type12, ShowModal, +0x337=0 */
    afterOverlayClosed(function(){openModalForm("TAttackMessage");fillAttack();});
   }else{
    openModalForm("TAttackMessage");fillAttack(); /* 事件8007: 成功0x42df02 / 失敗分支0x42dfb9 皆ShowModal */
   }
  }
  return r2;
 };
}
if(typeof notifyInfo==="function"){
 var _origNotify=notifyInfo;
 notifyInfo=function(m){
  var t=String(m==null?"":m);
  if(t==="您所擁有的金額不夠喔!\n起碼要要有70萬的資金喔!\n再多存點錢吧!"&&typeof showExpertSpeech==="function"){
   safe(function(){logMsg(t);});
   return showExpertSpeech("account",["您所擁有的金額不夠喔!","起碼要要有70萬的資金喔!","再多存點錢吧!"],
    {mode:0,rawLines:true,force:true,nested:true});
  }
  return _origNotify.apply(this,arguments);
 };
}

/* 17 對手赤字倒閉：EnemyDead 模態（事件8012 0x42da87/0x42dab5）。 */
if(typeof logMsg==="function"){
 var _origLog=logMsg;
 logMsg=function(m){
  var r=_origLog.apply(this,arguments);
  if(/^💀 對手「.+」倒閉了！$/.test(String(m||"")))openModalForm("TEnemyDead");
  return r;
 };
}

/* 15 Step「不要了!」：分店流程取消並清旗標；首店只關 Step 窗不取消到無店。 */
document.addEventListener("click",function(e){
 var b=e.target&&e.target.closest?e.target.closest("button"):null;
 if(!b||b.title!=="不要了!")return;
 var win=b.closest('.cs-win[data-win="TStep"]');
 if(!win)return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 safe(function(){playSound("Sure");});
 if(typeof G!=="undefined"&&G&&G._setupBranch&&typeof cancelBranchSetup==="function")cancelBranchSetup();
 safe(function(){hideWindow("TStep");});
},true);

/* 18-19 抱怨/好評：好評不計抱怨；ComplainForm 已顯示時事件跳過不排隊。 */
if(typeof complain==="function"){
 var _origComplain=complain;
 complain=function(s,text,base,_queued){
  var box=document.querySelector('[data-v150-complain="1"]');
  if(box&&box.isConnected&&!_queued)return; /* 0x42ec50/0x42efee Visible檢查後跳過 */
  var before=safe(function(){return G&&G.stats?+G.stats.complaints:null;});
  var r=_origComplain.apply(this,arguments);
  safe(function(){
   var ov=document.querySelector("#overlayBox .dfm94-box");
   if(ov&&(ov.textContent||"").indexOf("有人在抱怨了喔!")>=0)ov.setAttribute("data-v150-complain","1");
   if(base===181&&before!=null&&G&&G.stats)G.stats.complaints=before; /* 800b好評圖181/組26,非800a抱怨 */
  });
  return r;
 };
}

window._v150City={hrSingle:HR_SINGLE,scan:scanHrSingle};
scanHrSingle();
})();
