/* v195 手機豎版視窗合理化（張書維回報：倉庫窗按鈕巨大純文字無 icon、清單列高過大、單價被切、版面不合理；所有視窗改到合理）。
   只在豎版手機生效（media portrait + max-width600），桌機/橫版不套用、不改玩法/數值/視窗分類/操作順序/按鈕數量。
   設計原則：主操作突出、按鈕 44-58px 好按不巨大、原版 csbtn icon＋文字、清單列 34-36px、欄位完整不切、文字不重疊、圖等比不拉伸。 */
(function(){
"use strict";
var MQ="(orientation:portrait) and (max-width:600px)";
var P="html.v184-p body ";
var css=[
"@media "+MQ+"{",
/* ===== 通用：功能窗外殼 ===== */
P+".v158-head{min-height:48px!important;padding:4px 6px 4px 12px!important}",
P+".v158-head .dfm94-title{font-size:17px!important;font-weight:700!important;line-height:40px!important}",
P+".v158-head .v158-min,"+P+".v158-head .dfm-box-close{width:44px!important;height:40px!important;min-width:44px!important;min-height:40px!important;font-size:16px!important}",
P+".v158-body{padding:10px!important;font-size:14px!important;line-height:1.45!important}",
P+".v158-body .card{padding:10px!important;margin:0 0 8px!important}",
P+".v158-body button{min-height:44px!important;padding:8px 10px!important;font-size:14px!important;line-height:1.25!important}",
P+".v158-body :is(input,select){min-height:40px!important;font-size:15px!important}",
P+".v158-body table{font-size:13px!important}",
P+".v158-body :is(th,td){padding:6px 4px!important;line-height:1.35!important}",
/* 功能入口列：4 欄等寬、icon 上字下、58px 不巨大、文字不切 */
P+".v158-body .dfm88-openbar{display:grid!important;grid-template-columns:repeat(4,1fr)!important;gap:6px!important;padding:6px!important;overflow:visible!important;max-height:none!important}",
P+".v158-body .dfm88-openbar>button{flex:none!important;width:auto!important;height:58px!important;min-height:58px!important;padding:30px 2px 3px!important;font-size:12px!important;line-height:15px!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;background-size:24px 24px!important;background-position:center 4px!important}",
P+"#winLayer .v158-body .dfm88-openbar>button[data-v183icon=none]{padding:6px 2px!important;white-space:normal!important;background-image:none!important}",
P+".v158-body table td{word-break:keep-all!important;overflow-wrap:normal!important}",
P+".v158-body .stock-jump button{min-height:44px!important}",
P+"#winLayer .v158-body .dfm88-openbar>button{min-width:0!important}",
P+".v158-body .fld{min-width:62px!important;width:auto!important;white-space:nowrap!important}",
P+"#winLayer .v158-body table.form-branch td *{width:auto!important;max-width:100%!important}",
P+".v158-body table{font-size:12.5px!important}",
P+".v158-body :is(th,td){padding:6px 3px!important}",
/* 營運入口 15 顆：5 欄緊湊 */
P+".v158-body .dfm88-openbar:has([data-dfm88-open$='TChoiceStoreType']){grid-template-columns:repeat(5,1fr)!important}",
P+".v158-body .dfm88-openbar:has([data-dfm88-open$='TChoiceStoreType'])>button{height:54px!important;min-height:54px!important;padding-top:27px!important;font-size:11px!important;background-size:21px 21px!important}",
/* 專家肖像與說明：圖不拉伸、文字不擠 */
P+".v158-body img{object-fit:contain!important}",
/* 連鎖排名卡：文字用滿寬、行距合理 */
P+".v158-body table.form-branch tr:not(:first-child){padding:10px!important}",
P+".v158-body table.form-branch td{font-size:13px!important;line-height:1.5!important}",
/* ===== DFM 表單窗通用 ===== */
P+".dfm88-title{height:44px!important;line-height:44px!important;font-size:16px!important}",
P+".dfm88-canvas .dfm88-listrow{min-height:36px!important;height:36px!important;font-size:14px!important;line-height:36px!important}",
P+".dfm88-canvas .dfm88-list input[type=checkbox]{width:18px!important;height:18px!important;vertical-align:middle!important}",
P+".dfm88-canvas .dfm88-imgbtn{min-height:44px!important}",
/* ===== 倉庫窗重排（原控件/原順序，只改豎版排版）：摘要上、清單中、6 鈕下 3x2 ===== */
P+"#winLayer>.cs-win:has([data-dfm88='warehouse']),"+P+"#winLayer>.cs-win:has([data-dfm88='setcargo']){left:2vw!important;top:146px!important;width:96vw!important;max-width:96vw!important;max-height:calc(100dvh - 260px)!important;overflow-y:auto!important}",
P+".dfm94-wrap:has([data-dfm88='warehouse']),"+P+".dfm94-box:has([data-dfm88='warehouse']),"+P+".dfm94-wrap:has([data-dfm88='setcargo']),"+P+".dfm94-box:has([data-dfm88='setcargo']),"+P+"[data-d94-outer]:has([data-dfm88='warehouse']),"+P+"[data-d94-outer]:has([data-dfm88='setcargo']){zoom:1!important;width:100%!important;max-width:100%!important}",
P+"[data-dfm88='warehouse'] [data-d88-wh] img,"+P+"[data-dfm88='setcargo'] .dfm88-imgbtn img{width:30px!important;height:30px!important;max-width:30px!important}",
P+"[data-dfm88='warehouse']{width:100%!important;height:592px!important;max-width:100%!important;background:#fbf3da!important;overflow:hidden!important}",
P+"[data-dfm88='warehouse'] .dfm88-bevel{display:none!important}",
P+"[data-dfm88='warehouse'] .dfm88-translab{font-size:13px!important;line-height:18px!important;height:18px!important;color:#4a3f28!important;white-space:nowrap!important}",
P+"[data-dfm88='warehouse'] .dfm88-fld{font-size:15px!important;line-height:24px!important;height:24px!important;background:#fffdf4!important;border:1px solid #c9b98f!important;border-radius:6px!important;text-align:center!important;color:#222!important}",
P+"[data-v195-wh='qtylab']{left:10px!important;top:8px!important;width:90px!important}",
P+"#d88WhQty{left:10px!important;top:30px!important;width:82px!important;height:44px!important;font-size:18px!important;text-align:center!important;border-radius:8px!important}",
P+"#d88WhTrack{left:102px!important;top:30px!important;width:calc(100% - 112px)!important;height:44px!important}",
/* 摘要 3 欄 x 2 列：標籤在上、數值在下 */
P+"[data-v195-wh='lab0']{left:10px!important;top:84px!important;width:112px!important}"+P+"[data-v195-wh='fld0']{left:10px!important;top:104px!important;width:112px!important}",
P+"[data-v195-wh='lab1']{left:130px!important;top:84px!important;width:112px!important}"+P+"[data-v195-wh='fld1']{left:130px!important;top:104px!important;width:112px!important}",
P+"[data-v195-wh='lab2']{left:250px!important;top:84px!important;width:106px!important}"+P+"[data-v195-wh='fld2']{left:250px!important;top:104px!important;width:106px!important}",
P+"[data-v195-wh='lab3']{left:10px!important;top:134px!important;width:112px!important}"+P+"[data-v195-wh='fld3']{left:10px!important;top:154px!important;width:112px!important}",
P+"[data-v195-wh='lab4']{left:130px!important;top:134px!important;width:112px!important}"+P+"[data-v195-wh='fld4']{left:130px!important;top:154px!important;width:112px!important}",
P+"[data-v195-wh='lab5']{left:250px!important;top:134px!important;width:106px!important}"+P+"#d88WhCash{left:250px!important;top:154px!important;width:106px!important;font-weight:700!important}",
P+"[data-v195-wh='moneyico']{display:none!important}",
/* 清單全寬、欄位完整（商品/存貨/進貨/單價） */
P+"#winLayer #d88WhTitle{left:10px!important;top:190px!important;width:calc(100% - 20px)!important;height:20px!important;font-size:13px!important;font-weight:700!important}",
P+"[data-dfm88='warehouse'] .dfm88-list{left:10px!important;top:212px!important;width:calc(100% - 20px)!important;height:176px!important;background:#fffdf4!important;border:1px solid #c9b98f!important;border-radius:8px!important;overflow-y:auto!important}",
P+"[data-dfm88='warehouse'] .dfm88-listrow{display:flex!important;align-items:center!important;width:100%!important;box-sizing:border-box!important}",
P+"[data-dfm88='warehouse'] .v158-whcols{flex:1!important;display:grid!important;grid-template-columns:1fr 58px 58px 50px!important;gap:4px!important;width:100%!important}",
P+"[data-dfm88='warehouse'] .v158-whcols .v158-col{text-align:right!important;white-space:nowrap!important;overflow:hidden!important}",
P+"[data-dfm88='warehouse'] .v158-whcols .v158-col:first-child{text-align:left!important;padding-left:6px!important}",
P+"#d88WhUnitTotal{left:10px!important;top:394px!important;width:calc(100% - 20px)!important;height:22px!important;font-size:14px!important;font-weight:700!important}",
/* 6 鈕：原版 icon(img)＋文字、52px、3 欄 x 2 列、原順序 */
P+"[data-dfm88='warehouse'] [data-d88-wh]{display:flex!important;align-items:center!important;justify-content:center!important;gap:5px!important;width:calc((100% - 32px)/3)!important;height:52px!important;min-height:52px!important;transform:none!important;background-image:none!important;background-color:#fff6dd!important;border:1px solid #b8a888!important;border-radius:12px!important;box-shadow:inset 0 1px 0 #fff,0 2px 0 #b59f6c!important;color:#333!important;padding:4px!important}",
P+"[data-dfm88='warehouse'] [data-d88-wh] img{display:block!important;width:30px!important;height:30px!important;object-fit:contain!important;flex:none!important}",
P+"[data-dfm88='warehouse'] [data-d88-wh]::after{position:static!important;font-size:15px!important;line-height:1.2!important;font-weight:600!important}",
P+"[data-dfm88='warehouse'] [data-d88-wh='apply']{left:10px!important;top:424px!important;background-color:#ffe08a!important}",
P+"[data-dfm88='warehouse'] [data-d88-wh='clear']{left:calc(10px + (100% - 20px)/3 + 6px)!important;top:424px!important}",
P+"[data-dfm88='warehouse'] [data-d88-wh='sort']{left:calc(10px + 2*((100% - 20px)/3 + 6px))!important;top:424px!important}",
P+"[data-dfm88='warehouse'] [data-d88-wh='all']{left:10px!important;top:484px!important}",
P+"[data-dfm88='warehouse'] [data-d88-wh='ok']{left:calc(10px + (100% - 20px)/3 + 6px)!important;top:484px!important;background-color:#cdeecb!important}",
P+"[data-dfm88='warehouse'] [data-d88-wh='cancel']{left:calc(10px + 2*((100% - 20px)/3 + 6px))!important;top:484px!important}",
P+"[data-dfm88='warehouse']{height:546px!important}",
/* ===== 定價窗重排：明細上、清單中、4 鈕下 ===== */
P+"#winLayer>.cs-win:has([data-dfm88='setcargo']) [data-d94-outer],"+P+"#overlayBox:has([data-dfm88='setcargo']){zoom:1!important}",
P+"[data-dfm88='setcargo']{width:100%!important;height:560px!important;max-width:100%!important;background:#fbf3da!important;overflow:hidden!important}",
P+"[data-dfm88='setcargo'] .dfm88-bevel{display:none!important}",
P+"[data-dfm88='setcargo'] .dfm88-translab{font-size:13px!important;line-height:18px!important;height:18px!important;color:#4a3f28!important;white-space:nowrap!important}",
P+"[data-dfm88='setcargo'] .dfm88-fld{font-size:15px!important;line-height:26px!important;height:26px!important;background:#fffdf4!important;border:1px solid #c9b98f!important;border-radius:6px!important;text-align:center!important}",
P+"#d88CargoImg{left:10px!important;top:10px!important;width:64px!important;height:64px!important;object-fit:contain!important;background:#fff!important;border-radius:8px!important}",
P+"#d88CargoName{left:84px!important;top:10px!important;width:120px!important;height:30px!important;line-height:30px!important;font-size:16px!important;font-weight:700!important}",
P+"#d88CargoScroll{left:84px!important;top:48px!important;width:160px!important;height:26px!important}",
P+"[data-v195-cg='lab0']{left:10px!important;top:86px!important;width:64px!important}"+P+"#d88CargoCost{left:78px!important;top:84px!important;width:88px!important}",
P+"[data-v195-cg='lab1']{left:178px!important;top:86px!important;width:52px!important}"+P+"#d88MoneyEdit{left:232px!important;top:82px!important;width:76px!important;height:34px!important;font-size:16px!important;text-align:center!important;border-radius:8px!important}",
P+"[data-v195-cg='lab2']{left:10px!important;top:124px!important;width:64px!important}"+P+"#d88PercentEdit{left:78px!important;top:120px!important;width:88px!important;height:34px!important;font-size:16px!important;text-align:center!important;border-radius:8px!important}",
P+"[data-v195-cg='lab3']{left:178px!important;top:124px!important;width:52px!important}"+P+"#d88CargoQty{left:232px!important;top:122px!important;width:76px!important}",
P+"[data-v195-cg='lab4']{left:10px!important;top:162px!important;width:64px!important}"+P+"#d88CargoWh{left:78px!important;top:160px!important;width:88px!important}",
P+"[data-v195-cg='cash']{left:178px!important;top:160px!important;width:130px!important}",
P+"[data-dfm88='setcargo'] .dfm88-updown{display:none!important}",
P+"#winLayer [data-v195-cg='title']{left:10px!important;top:198px!important;width:calc(100% - 20px)!important;height:20px!important;font-size:13px!important;font-weight:700!important}",
P+"[data-dfm88='setcargo'] .dfm88-list{left:10px!important;top:220px!important;width:calc(100% - 20px)!important;height:252px!important;background:#fffdf4!important;border:1px solid #c9b98f!important;border-radius:8px!important;overflow-y:auto!important}",
P+"[data-dfm88='setcargo'] .dfm88-listrow{display:flex!important;align-items:center!important;width:100%!important;box-sizing:border-box!important}",
P+"[data-dfm88='setcargo'] .dfm88-list .dfm88-listrowbtn,"+P+"[data-dfm88='warehouse'] .dfm88-list .dfm88-listrowbtn{height:36px!important;min-height:36px!important;max-height:36px!important;line-height:36px!important;padding-top:0!important;padding-bottom:0!important;overflow:hidden!important;font-size:14px!important}",
P+"[data-dfm88='setcargo'] .dfm88-listrowbtn *,"+P+"[data-dfm88='warehouse'] .dfm88-listrowbtn *{line-height:36px!important;font-size:14px!important;height:36px!important;max-height:36px!important}",
P+"[data-dfm88='setcargo'] .v158-cargocols{flex:1!important;display:grid!important;grid-template-columns:1fr 76px 46px 68px 56px!important;gap:3px!important;width:100%!important}",
P+"[data-dfm88='setcargo'] .v158-cargocols .v158-col{text-align:right!important;white-space:nowrap!important;overflow:hidden!important}",
P+"[data-dfm88='setcargo'] .v158-cargocols .v158-col:first-child{text-align:left!important;padding-left:6px!important}",
P+"[data-dfm88='setcargo'] .dfm88-imgbtn{display:flex!important;align-items:center!important;justify-content:center!important;gap:4px!important;width:82px!important;min-width:82px!important;height:52px!important;min-height:52px!important;transform:none!important;background:#fff6dd!important;border:1px solid #b8a888!important;border-radius:12px!important;box-shadow:inset 0 1px 0 #fff,0 2px 0 #b59f6c!important;padding:4px!important;font-size:15px!important;font-weight:600!important}",
P+"[data-dfm88='setcargo'] .dfm88-imgbtn img{display:block!important;width:30px!important;height:30px!important;object-fit:contain!important}",
P+"#winLayer [data-dfm88='warehouse'] [data-d88-wh],"+P+"#winLayer [data-dfm88='setcargo'] .dfm88-imgbtn{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:center!important}",
P+"#winLayer [data-dfm88='warehouse'] [data-d88-wh]::after{position:static!important}",
P+"[data-dfm88='setcargo'] .dfm88-imgbtn img{width:26px!important;height:26px!important;position:static!important;transform:none!important;inset:auto!important}",
P+"[data-dfm88='setcargo'] .dfm88-imgbtn::after{position:static!important;transform:none!important}",
P+"[data-v195-cg='btn0']::after{content:'進貨'!important}"+P+"[data-v195-cg='btn1']::after{content:'全選'!important}",
P+"[data-v195-cg='btn0']{left:10px!important;top:484px!important}"+P+"[data-v195-cg='btn1']{left:102px;top:484px!important}",
P+"[data-v195-cg='btn2']{left:194px;top:484px!important;background-color:#cdeecb!important}",
P+"[data-v195-cg='btn3']{left:286px;top:484px!important}",
P+"[data-dfm88='setcargo']{height:546px!important}",
/* ===== 配置存取：預覽上、清單列 40px 可讀可點、名稱與鈕下 ===== */
P+"#laList{font-size:19px!important}",
P+"#laList [data-la-idx]{height:26px!important;line-height:26px!important;padding:0 8px!important;font-size:19px!important}",
P+"#laName{height:34px!important;font-size:19px!important}",
P+"#laOk,"+P+"#laCancel,"+P+"#laDel{width:52px!important;height:52px!important;min-height:52px!important}",
/* ===== 專家對話：不蓋滿、肖像等比、鈕 44 ===== */
P+"#winLayer>.cs-win:has(>.v152-speech){max-width:96vw!important}",
P+".v152-speech{font-size:15px!important;line-height:1.5!important}",
P+".v152-speech img{object-fit:contain!important}",
P+".v152-speech button{min-height:44px!important;min-width:44px!important}",
/* ===== 頂部工具列宣傳格不拉伸、選單鈕合理 ===== */
P+"#d90MdiBar [data-d91-promo]{background-size:contain!important}",
P+"#menubar>button{height:38px!important;min-height:38px!important;font-size:15px!important}",
/* ===== overlay 通用鈕不巨大 ===== */
P+"#overlayBox button{min-height:44px!important;font-size:15px!important}",
P+"body:has(#winLayer>.cs-win) #d90MdiStatus{display:none!important}",
P+"#overlayBox .dfm88-imgbtn{width:48px!important;height:48px!important;transform:none!important}",
"}"
].join("\n");
var st=document.createElement("style");st.id="v195-portrait-style";st.textContent=css;document.head.appendChild(st);

/* 標記倉庫/定價無 id 標籤與欄位，供豎版重排定位（只加 data 屬性，不改內容/順序） */
function tag(){
  var wh=document.querySelector("[data-dfm88='warehouse']");
  if(wh&&!wh.dataset.v195){
    wh.dataset.v195="1";
    var labs=[].filter.call(wh.children,function(e){return e.classList&&e.classList.contains("dfm88-translab")&&e.id!=="d88WhTitle"&&e.id!=="d88WhUnitTotal";});
    var flds=[].filter.call(wh.children,function(e){return e.classList&&e.classList.contains("dfm88-fld")&&e.id!=="d88WhCash";});
    labs.forEach(function(e,i){e.dataset.v195Wh=i===0?"qtylab":"lab"+(i-1);});
    flds.forEach(function(e,i){e.dataset.v195Wh="fld"+i;});
    [].forEach.call(wh.children,function(e){
      if(e.tagName==="SPAN"&&!e.className&&e.querySelector("img"))e.dataset.v195Wh="moneyico";
    });
  }
  var cg=document.querySelector("[data-dfm88='setcargo']");
  if(cg&&!cg.dataset.v195){
    cg.dataset.v195="1";
    var labs2=[].filter.call(cg.children,function(e){return e.classList&&e.classList.contains("dfm88-translab");});
    var li=0;
    labs2.forEach(function(e){
      if(e.classList.contains("v158-colh"))e.dataset.v195Cg="title";
      else if(/金額/.test(e.textContent))e.dataset.v195Cg="cash";
      else if(e.textContent.trim()==="元"||e.textContent.trim()==="%")e.style.display="none";
      else e.dataset.v195Cg="lab"+(li++);
    });
    [].forEach.call(cg.children,function(e){if(e.classList&&e.classList.contains("dfm88-fld")&&/金額/.test(e.textContent))e.dataset.v195Cg="cash";});
    var btns=[].filter.call(cg.children,function(e){return e.classList&&e.classList.contains("dfm88-imgbtn");});
    btns.forEach(function(e,i){e.dataset.v195Cg="btn"+i;});
  }
}
function fitBig(){
  if(!matchMedia(MQ).matches)return;
  ["mancontrol","mediapro","moneycontrol","attack"].forEach(function(k){
    var c=document.querySelector("[data-dfm88='"+k+"']");if(!c)return;
    var w=c.parentElement;
    if(w&&w.style.getPropertyValue("zoom")!=="0.85")w.style.setProperty("zoom","0.85","important");
    var win=c.closest(".cs-win");
    if(win&&win.dataset.v195fit!=="1"){win.dataset.v195fit="1";
      win.style.setProperty("left","2vw","important");win.style.setProperty("top","146px","important");
      win.style.setProperty("width","96vw","important");win.style.setProperty("max-width","96vw","important");
      win.style.setProperty("max-height","calc(100dvh - 260px)","important");win.style.setProperty("overflow","auto","important");}
  });
  ["warehouse","setcargo"].forEach(function(k){
    var c=document.querySelector("[data-dfm88='"+k+"']");if(!c)return;
    var w=c.parentElement;
    if(w&&w.style.getPropertyValue("zoom")!=="1")w.style.setProperty("zoom","1","important");
    var win=c.closest(".cs-win");
    if(win&&win.dataset.v195fit!=="1"){win.dataset.v195fit="1";win.style.setProperty("left","2vw","important");win.style.setProperty("top","146px","important");
      win.style.setProperty("width","96vw","important");win.style.setProperty("max-width","96vw","important");
      win.style.setProperty("max-height","calc(100dvh - 260px)","important");win.style.setProperty("overflow-y","auto","important");}
    var title=c.querySelector(".v158-colhead");
    if(title){title.style.setProperty("left","10px","important");
      title.style.setProperty("top",k==="warehouse"?"190px":"198px","important");
      title.style.setProperty("width","calc(100% - 20px)","important");
      title.style.setProperty("padding-left","24px","important");
      title.style.setProperty("box-sizing","border-box","important");
      var inner=title.querySelector(".v158-cols");
      if(inner){inner.style.setProperty("display","grid","important");
        inner.style.setProperty("flex","none","important");inner.style.setProperty("width","324px","important");
        inner.style.setProperty("grid-template-columns",k==="warehouse"?"1fr 58px 58px 50px":"1fr 76px 46px 68px 56px","important");
        inner.style.setProperty("margin","0","important");inner.style.setProperty("padding","0","important");
        inner.querySelectorAll(".v158-col").forEach(function(col,i){col.style.setProperty("width","auto","important");col.style.setProperty("text-align",i===0?"left":"right","important");});}}
    if(k==="warehouse"){
      var WH={apply:108,clear:115,sort:171,all:109,ok:0,cancel:2};
      c.querySelectorAll("[data-d88-wh]").forEach(function(b){
        b.style.setProperty("background-image","none","important");
        if(!b.querySelector("img")&&typeof csbtnImg==="function"){
          var h=csbtnImg(WH[b.dataset.d88Wh],b.getAttribute("aria-label")||"","width:30px;height:30px");
          if(h)b.insertAdjacentHTML("afterbegin",h);
        }
      });
    }
    if(k==="setcargo"){c.querySelectorAll(".dfm88-imgbtn").forEach(function(b,i){
        b.style.setProperty("left",(10+i*92)+"px","important");b.style.setProperty("top","484px","important");
        b.style.setProperty("width","82px","important");b.style.setProperty("min-width","82px","important");
        var ic=[108,109,0,2][i];
        if(!b.querySelector("img")&&typeof csbtnImg==="function"){var h=csbtnImg(ic,"","width:26px;height:26px");if(h)b.insertAdjacentHTML("afterbegin",h);}});}
    c.querySelectorAll("[data-d88-wh] img,.dfm88-imgbtn img").forEach(function(im){
      if(im.style.getPropertyValue("width")==="30px")return;im.style.setProperty("width","30px","important");im.style.setProperty("height","30px","important");
      im.style.setProperty("display","block","important");});
  });
}
setInterval(function(){if(document.visibilityState!=="hidden"){tag();fitBig();}},400);
tag();
})();
