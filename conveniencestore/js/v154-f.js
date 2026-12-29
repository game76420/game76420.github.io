"use strict";
/* v154 F組 主選單/財務/音效/文案/小遊戲/特殊事件/手機適配效能。
   證據見 audit_v154/audit_f.md。原版 cs.exe 只靜態分析,未執行。 */
(function(){
if(window._v154F)return;window._v154F=true;
window._v154FStats={postProcessed:0,bgmResumed:0,menuKeys:0};

/* F154-01~04 DFM 無 ShowHint=True 不顯示 tooltip(aria 適配保留):
   TCCS Image1 Hint=確定@0x2e01cb 無 ShowHint;TQForm Ans1-4/Button1 無 Hint;
   TComplainForm Label1 無 Hint。 */
function postProcess(){
  var changed=0;
  var sels=[
    '[data-dfm89-form="TCCS"] [data-dfm89="Image1"][title]',
    '[data-dfm89-form="TQForm"] [data-dfm89^="Ans"][title]',
    '[data-dfm89-form="TQForm"] [data-dfm89="Button1"][title]',
    '[data-dfm89-form="TComplainForm"] [data-dfm89="Label1"][title]'
  ];
  sels.forEach(function(sel){
    document.querySelectorAll(sel).forEach(function(el){el.removeAttribute("title");changed++;});
  });
  if(changed)window._v154FStats.postProcessed+=changed;
}
/* 效能適配:MutationObserver 以 rAF 合併,避免每筆 DOM 變動全掃描 */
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

/* HTML適配(分開計):槽1事件音(OH/Nice/Complain/SDay/Traning/MGST/L)播完恢復 BGM。
   原版槽1載入取代 STARTER;JS 以 pause 保留 bgmAudio,播完不恢復會永久無 BGM。
   Attack 排除(後續結算/打地鼠),Sure/Cash/Good/BAD/Month 非槽1不處理。 */
var _SLOT1={OH:1,Nice:1,Complain:1,SDay:1,Traning:1,MGST:1,L:1};
if(typeof window.playSound==="function"&&!window.playSound._v154f){
  var _origPlay=window.playSound;
  var _wrappedPlay=function(name,loop){
    var wasPlaying=false,bgm=null;
    try{
      bgm=(typeof bgmAudio!=="undefined")?bgmAudio:null;
      wasPlaying=!!(bgm&&!bgm.paused&&!loop&&_SLOT1[name]);
    }catch(e){}
    var a=_origPlay.apply(this,arguments);
    if(wasPlaying&&a&&a.addEventListener){
      a.addEventListener("ended",function(){
        try{
          if(document.visibilityState==="hidden")return;
          if(typeof soundOn!=="undefined"&&soundOn===false)return;
          if(typeof d91MusicChoice!=="undefined"&&d91MusicChoice==="__stop")return;
          if(typeof savedSetup==="function"){var s=savedSetup();if(s&&(s.bgm===false||s.sfxOn===false))return;}
          if(bgm&&bgm.paused&&!bgm.error){
            window._starterReplaced=false;
            var p=bgm.play();if(p&&p.catch)p.catch(function(){});
            window._v154FStats.bgmResumed++;
          }
        }catch(e){}
      },{once:true});
    }
    return a;
  };
  _wrappedPlay._v154f=true;
  window.playSound=_wrappedPlay;
}

/* HTML適配(分開計):選單子選單鍵盤 ArrowRight 開啟/ArrowLeft 關閉,
   原 ui.js 左右鍵恆切頂層選單,子選單內無法以鍵盤進出。window capture 先於 document。 */
window.addEventListener("keydown",function(e){
  if(e.key!=="ArrowRight"&&e.key!=="ArrowLeft")return;
  if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
  var ae=document.activeElement;
  if(!ae||!ae.closest||!ae.closest(".v132-menu-panel"))return;
  if(e.key==="ArrowRight"&&ae.getAttribute("aria-haspopup")==="menu"){
    e.preventDefault();e.stopPropagation();
    if(ae.getAttribute("aria-expanded")!=="true")ae.click();
    var sub=ae.nextElementSibling;
    var first=sub&&sub.querySelector(".v132-menu-item");
    if(first)first.focus({preventScroll:true});
    window._v154FStats.menuKeys++;
  }else if(e.key==="ArrowLeft"){
    var subEl=ae.closest(".v132-menu-sub");
    if(!subEl)return;
    e.preventDefault();e.stopPropagation();
    var parentBtn=subEl.previousElementSibling;
    if(parentBtn&&parentBtn.getAttribute("aria-expanded")==="true")parentBtn.click();
    if(parentBtn)parentBtn.focus({preventScroll:true});
    window._v154FStats.menuKeys++;
  }
},true);
})();
