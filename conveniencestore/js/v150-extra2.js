"use strict";
/* v150 extra2 主選單/財務/音效/文案組:包裝層,不刪既有定義。
   證據見 audit_v150/audit_extra2.md Y01-Y20。原版 cs.exe 只靜態分析。 */
(function(){
if(window._v150Extra2)return;window._v150Extra2=true;
window._v150Extra2Stats={suppressedSure:0,pressed:0,postProcessed:0};

/* Y02 TFClose 放棄(Image4Click 0x4ef044)原版 Sure 一次;JS 通用層+closeSure 雙播,抑制第一聲 */
var _suppressNextSure=0;
if(typeof window.playSound==="function"&&!window.playSound._v150x2){
  var _origPlay=window.playSound;
  var _wrappedPlay=function(name){
    if(name==="Sure"&&_suppressNextSure>0){
      _suppressNextSure--;window._v150Extra2Stats.suppressedSure++;return;
    }
    return _origPlay.apply(this,arguments);
  };
  _wrappedPlay._v150x2=true;
  window.playSound=_wrappedPlay;
}
document.addEventListener("click",function(e){
  var b=e.target&&e.target.closest?e.target.closest("button"):null;
  if(!b)return;
  var canvas=b.closest?b.closest('[data-dfm89-form="TFClose"]'):null;
  if(canvas&&(b.getAttribute("aria-label")==="放棄"||b.getAttribute("data-dfm89")==="Image4")){
    _suppressNextSure=1;
    setTimeout(function(){_suppressNextSure=0;},0);
  }
  /* Y01 經典工具列城市縮小圖 Image7Click 0x434d10 播 Sure(0x434d3f) */
  var icon=b.getAttribute&&b.getAttribute("data-d90-icon");
  if(icon==="城市縮小圖"){
    try{window.playSound("Sure");}catch(err){}
  }
},true);

/* Y04-Y11 經典工具列 MouseDown/MouseUp 按下圖(base+1):
   縮小24/25 0x434cb0,鳥瞰26/27 0x434d58,清單30/31 0x434e3c,市場22/23 0x434ee4,
   人事20/21 0x4351f8,會計36/37 0x435434,傳播34/35 0x43572c,離開42/43 0x435a40 */
var _TOOL_BASE={"城市縮小圖":24,"城市鳥瞰圖":26,"商店清單":30,"市場調查專家":22,
  "人事專家":20,"會計專家":36,"傳播媒體專家":34,"離開遊戲":42};
function toolBtn(e){
  var b=e.target&&e.target.closest?e.target.closest("#d90MdiBar [data-d90-icon]"):null;
  if(!b)return null;
  var base=_TOOL_BASE[b.getAttribute("data-d90-icon")];
  return base==null?null:{b:b,base:base};
}
function setToolImg(b,idx){
  var img=b.querySelector("img[data-csbtn]");
  if(!img||typeof origSrc!=="function")return;
  var src=origSrc("btn",idx);
  if(src){img.src=src;img.setAttribute("data-csbtn",String(idx));}
}
document.addEventListener("pointerdown",function(e){
  var t=toolBtn(e);if(!t)return;
  setToolImg(t.b,t.base+1);window._v150Extra2Stats.pressed++;
},true);
function restoreTool(e){
  var t=toolBtn(e);if(!t)return;
  setToolImg(t.b,t.base);
}
document.addEventListener("pointerup",restoreTool,true);
document.addEventListener("pointercancel",restoreTool,true);
document.addEventListener("pointerleave",restoreTool,true);

/* 後處理:月報顏色/累積人次/設定窗/StoreBox/tooltip/關於按鈕 */
var _TOOLTIP_FORMS=["TMonthReport","TSellStore","TBuyStoreReport","TSellCheck","TAboutBox","TFClose","TSetupForm"];
function postProcess(){
  var changed=0;
  /* Y03 TSellCheck accumulateText:FormShow 0x4bc084 整數轉字串+「 人」0x64c97c,無千分位 */
  document.querySelectorAll('[data-dfm89="accumulateText"]').forEach(function(el){
    if(el.textContent.indexOf(",")>=0){el.textContent=el.textContent.replace(/,/g,"");changed++;}
  });
  /* Y12-Y14 TMonthReport 顏色:支出合計 DFM 16744448→#0080ff,收入合計 8454143→#ffff80,
     本月結餘 TotalCaption 依損益([ebx+0x368])>0 色 0xe7f2→#f2e700,<=0 紅 0xff(0x4d8dc8) */
  var scopes=document.querySelectorAll('[data-dfm89-form="TMonthReport"],.v136-month');
  scopes.forEach(function(scope){
    var profit=null;
    var tt=scope.querySelector('[data-dfm89="ThisTotal"]');
    if(tt)profit=parseInt(tt.textContent,10);
    var els=scope.querySelectorAll("span,div");
    els.forEach(function(el){
      if(el.children.length)return;
      var t=el.textContent.trim();
      if(t==="本月損益"&&profit==null&&el.nextElementSibling){
        profit=parseInt(el.nextElementSibling.textContent,10);
      }
    });
    els.forEach(function(el){
      if(el.children.length)return;
      var t=el.textContent.trim();
      if(t==="支出合計"||(el.getAttribute&&el.getAttribute("data-dfm89")==="TotalSpentText")){
        if(el.style.backgroundColor!=="rgb(0, 128, 255)"){el.style.backgroundColor="#0080ff";changed++;}
        var nx=el.nextElementSibling;
        if(t==="支出合計"&&nx&&nx.style.backgroundColor==="rgb(255, 128, 0)"){nx.style.backgroundColor="#0080ff";changed++;}
      }else if(t==="收入合計"||(el.getAttribute&&el.getAttribute("data-dfm89")==="TotalInComeText")){
        if(el.style.backgroundColor!=="rgb(255, 255, 128)"){el.style.backgroundColor="#ffff80";changed++;}
        var nx2=el.nextElementSibling;
        if(t==="收入合計"&&nx2&&nx2.style.backgroundColor==="rgb(128, 255, 128)"){nx2.style.backgroundColor="#ffff80";changed++;}
      }else if(t==="本月結餘"){
        var want=(profit!=null&&profit>0)?"#f2e700":"#ff0000";
        if(el.style.backgroundColor!==want&&el.style.backgroundColor!=="rgb(242, 231, 0)"&&el.style.backgroundColor!=="rgb(255, 0, 0)"){
          el.style.backgroundColor=want;changed++;
        }else if(profit!=null&&profit>0&&el.style.backgroundColor==="rgb(255, 0, 0)"){
          el.style.backgroundColor="#f2e700";changed++;
        }else if(profit!=null&&profit<=0&&el.style.backgroundColor==="rgb(242, 231, 0)"){
          el.style.backgroundColor="#ff0000";changed++;
        }
      }
    });
  });
  /* Y15-Y19/Y20 TSetupForm:CheckBox4-7 DFM 高17(0x35a0ca起),Label/CheckBox 無 Color 透明 */
  document.querySelectorAll('[data-dfm89-form="TSetupForm"]').forEach(function(scope){
    ["CheckBox4","CheckBox5","CheckBox6","CheckBox7"].forEach(function(n){
      var el=scope.querySelector('[data-dfm89="'+n+'"]');
      if(el&&el.style.getPropertyValue("min-height")!=="17px"){el.style.setProperty("height","17px","important");el.style.setProperty("min-height","17px","important");changed++;}
    });
    ["Label1","Label2","CheckBox1","CheckBox2","CheckBox3"].forEach(function(n){
      var el=scope.querySelector('[data-dfm89="'+n+'"]');
      if(el&&el.style.backgroundColor!=="transparent"){el.style.backgroundColor="transparent";changed++;}
    });
  });
  /* Y17 TSellCheck StoreBox DFM ComboBox 高21(0x35630d),非 size=8 清單 */
  document.querySelectorAll('select[data-dfm89="StoreBox"]').forEach(function(el){
    if(el.hasAttribute("size")){el.removeAttribute("size");el.style.height="21px";changed++;}
  });
  /* Y16 財務/關於/設定/離開按鈕 Hint 無 ShowHint(DFM 預設 False)不顯示 tooltip,保留 aria-label */
  _TOOLTIP_FORMS.forEach(function(cls){
    document.querySelectorAll('[data-dfm89-form="'+cls+'"] button[title]').forEach(function(b){
      b.removeAttribute("title");changed++;
    });
  });
  document.querySelectorAll(".v136-month button[title]").forEach(function(b){
    b.removeAttribute("title");changed++;
  });
  /* Y18 TAboutBox SpeedButton1(0x2dbe0d)無 Flat 屬性=凸起按鈕面 */
  document.querySelectorAll('[data-dfm89="SpeedButton1"]').forEach(function(el){
    if(el.style.backgroundColor!=="rgb(212, 208, 200)"){
      el.style.backgroundColor="#d4d0c8";el.style.border="1px outset #ffffff";changed++;
    }
  });
  if(changed)window._v150Extra2Stats.postProcessed+=changed;
}
var _mo=new MutationObserver(function(){postProcess();});
function startObserver(){
  if(document.body){_mo.observe(document.body,{childList:true,subtree:true});postProcess();}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startObserver);
else startObserver();
})();
