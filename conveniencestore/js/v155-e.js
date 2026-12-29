/* v155 E 域：系統存讀檔／城市對手／專家事件／開店流程／多視窗 DFM。
   原版 orig/win11/cs.exe 僅靜態反組譯，未執行。
   證據摘要（逐項見 audit_v155/audit_e.md）：
   - CS 存檔 0x41f3bc：缺貨專家旗標 Main+0xd1245 於 0x41f519 寫入；
     日夜 Main+0x6a84、迷你遊戲 Main+0x6a96..99 不在 CS 存檔寫入清單。
   - TMainForm UpdateMenuItems 0x410530：Cascade/Tile/Minimize Enabled=MDIChildCount>0；
     Cascade 0x4104f4、Tile 0x4104fc、MinimizeAll 0x410504 皆只作用 MDI 子窗。
   - TStep FormShow 0x4f55e4：+0x2d5=1 顯示 CheckListBox2 六項；Box2 無 AllowGrayed。
   - TAttackMessage：事件設定 +0x2fb=10（0x43a198），Timer 0x4f23bc 遞減、
     標題字串 0x65f3e8+數字、歸零 Close。
   HTML 適配明標：JSON 存檔欄位承載原版二進位欄位；單一 #mdiFloat 承載
   TInStore/TMDIChild 兩 MDI 子窗（店內/城市仍互斥，partial 未解）。 */
(function(){
"use strict";
function safe(fn){try{return fn();}catch(e){return undefined;}}
function isObj(v){return !!v&&typeof v==="object"&&!Array.isArray(v);}
function clampInt(v,lo,hi,d){if(v==null||v==="")return d;/*v169 D:Number(null)=0使缺delay誤為0*/var n=Number(v);if(!Number.isFinite(n))return d;return Math.max(lo,Math.min(hi,Math.trunc(n)));}

/* ---------- 存讀檔 ---------- */
if(typeof serialize==="function"&&typeof deserialize==="function"){
  var _ser0=serialize,_des0=deserialize;
  serialize=function(){
    var data=_ser0.apply(this,arguments);
    safe(function(){
      if(!isObj(data)||!isObj(data.G)||typeof G==="undefined"||!isObj(G))return;
      /* E01 缺貨專家已顯示旗標入存檔（Main+0xd1245，0x44678b 設定、0x41f519 寫檔） */
      data.G._missingExpertShown=G._missingExpertShown?1:0;
      /* E04 SpaceMan 啟用時容量快照入存檔，避免讀檔以目前店數重算（0x46f9ca 寫回容量） */
      data.G._spaceManCapBonus=clampInt(G._spaceManCapBonus,0,100000000,0);
      /* E05 對手宣傳延遲訊息佇列入存檔（原版倒數 byte 在連鎖紀錄 +0x7045，0x484b95/0x484bad） */
      data.G._promoMsgQueue=(Array.isArray(G._promoMsgQueue)?G._promoMsgQueue:[])
        .filter(function(x){return isObj(x)&&typeof x.name==="string"&&x.name;})
        .slice(0,50)
        .map(function(x){return{name:String(x.name).slice(0,80),delay:clampInt(x.delay,0,12,1)/*v165 D11 倒數byte可為0待顯示0x484b95*/};});
      /* E06/E07 開店流程步驟入存檔（HTML 狀態機承載原版開店流程旗標語意，適配明標） */
      data.G._openFlow=[5,6,7].indexOf(G._openFlow)>=0?G._openFlow:0;
      data.G._openStep=[5,6,7].indexOf(G._openStep)>=0?G._openStep:data.G._openFlow;
      /* E02/E03 日夜與迷你遊戲開關不在原版 CS 存檔，不寫入 JSON，避免讀檔覆蓋目前設定 */
      delete data.G.dayNight;
      delete data.G.miniGames;
    });
    return data;
  };
  deserialize=function(data){
    var keepDayNight=(typeof G!=="undefined"&&isObj(G))?G.dayNight!==false:true;
    var keepMini=(typeof G!=="undefined"&&isObj(G)&&isObj(G.miniGames))
      ?{mole:G.miniGames.mole!==false,dog:G.miniGames.dog!==false,
        guess:G.miniGames.guess!==false,head:G.miniGames.head!==false}
      :{mole:true,dog:true,guess:true,head:true};
    var saved=(isObj(data)&&isObj(data.G))?data.G:{};
    var r=_des0.apply(this,arguments);
    safe(function(){
      if(typeof G==="undefined"||!isObj(G))return;
      /* E02/E03 讀檔不觸碰目前工作階段的日夜/迷你遊戲設定 */
      G.dayNight=keepDayNight;
      G.miniGames=keepMini;
      /* E01 舊存檔無欄位時維持 0；新存檔還原，避免缺貨專家重複觸發 */
      G._missingExpertShown=saved._missingExpertShown?1:0;
      /* E04 還原快照；未啟用 SpaceMan 時不保留殘值 */
      G._spaceManCapBonus=G._spaceMan===true?clampInt(saved._spaceManCapBonus,0,100000000,0):0;
      /* E05 還原延遲宣傳訊息 */
      G._promoMsgQueue=(Array.isArray(saved._promoMsgQueue)?saved._promoMsgQueue:[])
        .filter(function(x){return isObj(x)&&typeof x.name==="string"&&x.name;})
        .slice(0,50)
        .map(function(x){return{name:String(x.name).slice(0,80),delay:clampInt(x.delay,0,12,1)/*v165 D11 倒數byte可為0待顯示0x484b95*/};});
      /* E06/E07 還原開店步驟並在讀檔後主動重開對應視窗 */
      G._openFlow=[5,6,7].indexOf(saved._openFlow)>=0?saved._openFlow:0;
      G._openStep=[5,6,7].indexOf(saved._openStep)>=0?saved._openStep:G._openFlow;
      if(G._openFlow&&G.phase==="play"&&G.gameOver!==true){
        setTimeout(function(){safe(resumeOpenFlow155);},120);
      }
    });
    return r;
  };
}
function resumeOpenFlow155(){
  if(typeof G==="undefined"||!isObj(G)||G.phase!=="play"||G.gameOver===true)return;
  if(typeof layoutMode!=="undefined"&&layoutMode)return;
  var ov=document.querySelector("#overlay");
  if(ov&&ov.style&&ov.style.display==="flex")return;
  var s=(typeof store==="function")?store():null;
  if(!s||s.notOpen!==true)return;
  if(typeof showStepForm==="function")showStepForm();
  if(G._openFlow===5&&typeof openWarehouse88==="function"){
    openWarehouse88(false,false,{mode:"window"});
  }else if(G._openFlow===6&&typeof openSetCargo88==="function"){
    openSetCargo88();
  }else if(G._openFlow===7){
    if(Array.isArray(typeof candidates!=="undefined"?candidates:null)&&candidates.length&&
       typeof openRecruitInterview==="function")openRecruitInterview();
    else if(typeof maybeInitialRecruit==="function")maybeInitialRecruit(s);
  }
}

/* ---------- 多視窗：MDI 語意 ---------- */
function mdiFrame(){return document.querySelector("#mdiFloat");}
function mdiExists(){
  var f=mdiFrame();
  return !!(f&&!f.classList.contains("mdi-no-chrome")&&
    typeof G!=="undefined"&&isObj(G)&&G.phase==="play"&&
    Array.isArray(G.stores)&&G.stores.length);
}
function syncWindowMenu155(){
  var on=mdiExists();
  document.querySelectorAll(".v132-menu-item").forEach(function(item){
    var lab=(item.textContent||"").replace("✓","").trim();
    if(lab==="視窗重疊顯示"||lab==="視窗並排顯示"||lab==="全部最小化"){
      /* E10/E11/E12 UpdateMenuItems 0x410530：三項 Enabled 依 MDIChildCount，
         不依 HTML 非模態窗數量；遊玩中 MDI 子窗存在（即使最小化）故啟用。 */
      item.disabled=!on;
      item.setAttribute("aria-disabled",on?"false":"true");
      item.style.opacity=on?"":"0.5";
    }
  });
}
if(typeof MutationObserver!=="undefined"){
  var _mo155=new MutationObserver(function(){safe(syncWindowMenu155);});
  safe(function(){_mo155.observe(document.body,{childList:true,subtree:true});});
}
setInterval(function(){if(window.__v177Gate('winMenu155',900,400))safe(syncWindowMenu155);},400);/*v177效能節流*/
document.addEventListener("click",function(){setTimeout(function(){safe(syncWindowMenu155);},0);},true);

/* E14 Cascade 0x4104f4 / E15 Tile 0x4104fc / E13 MinimizeAll 0x410504：
   原版只作用 MDI 子窗；HTML 非模態窗（TStretchForm/TStoreList 等）不再被一併
   重疊/並排/最小化。單一 #mdiFloat 為兩 MDI 子窗的 HTML 承載（partial）。 */
function mdiRestore155(){
  var f=mdiFrame();if(!f||!mdiExists())return null;
  if(window._mdiFloat&&window._mdiFloat.isMinimized())window._mdiFloat.restore();
  if(window._mdiFloat&&window._mdiFloat.ensureFloating)window._mdiFloat.ensureFloating();
  return f;
}
if(typeof cascadeWindows==="function"){
  cascadeWindows=function(){
    var f=mdiRestore155();if(!f)return;
    f.style.left="24px";f.style.top="48px";
    f.style.width=Math.min(800,Math.max(320,window.innerWidth-32))+"px";
    if(window._mdiFloat)window._mdiFloat.setRaised(true);
  };
}
if(typeof tileWindows==="function"){
  tileWindows=function(){
    var f=mdiRestore155();if(!f)return;
    f.style.left="4px";f.style.top="44px";
    f.style.width=Math.max(320,window.innerWidth-8)+"px";
    f.style.height=Math.max(240,window.innerHeight-48)+"px";
    if(window._mdiFloat)window._mdiFloat.setRaised(true);
  };
}
if(typeof minimizeAllWindows==="function"){
  minimizeAllWindows=function(){
    if(!mdiExists())return;
    if(window._mdiFloat&&!window._mdiFloat.isMinimized())window._mdiFloat.minimize();
  };
}

/* ---------- DFM 表單後處理 ---------- */
var _atkTimer155=null;
function attackCountdown155(root){
  if(root&&root.getAttribute&&root.getAttribute("data-dfm89-form")){
    root=root.closest(".dfm94-wrap,.dfm88-wrap")||document.querySelector("#overlayBox")||root;
  }
  if(!root||root.dataset.v155AtkCountdown)return;
  root.dataset.v155AtkCountdown="1";
  var title=root.querySelector(".dfm88-title span,.dfm94-title,[role=heading]");
  var base="超級八掛之小道消息~  史無前例!  絕對勁爆!  ~";
  var n=10; /* 0x43a198 設定 10；Timer 0x4f23bc 每秒先遞減再改標題，歸零 Close */
  if(_atkTimer155)clearInterval(_atkTimer155);
  _atkTimer155=setInterval(function(){
    if(!root.isConnected){clearInterval(_atkTimer155);_atkTimer155=null;return;}
    n--;
    if(title){title.textContent=base+n;title.title=base+n;}
    if(n<=0){
      clearInterval(_atkTimer155);_atkTimer155=null;
      if(typeof hideOverlay==="function")hideOverlay();
    }
  },1000);
  root.querySelectorAll("button").forEach(function(b){
    b.addEventListener("click",function(){
      if(_atkTimer155){clearInterval(_atkTimer155);_atkTimer155=null;}
    },{once:true});
  });
}
function postForm155(cls){
  var root=document.querySelector('[data-dfm89-form="'+cls+'"]')||
           document.querySelector('[data-win="'+cls+'"]')||
           document.querySelector("#overlayBox");
  if(!root)return;
  if(cls==="TStep"&&typeof G!=="undefined"&&isObj(G)){
    /*v165 D15 FormShow 0x4f5a47:+0x2d5=0顯示Box1隱Box2,=1反之;dfm89兩框同座標疊放須擇一*/
    var box1=root.querySelector('[data-dfm89="CheckListBox1"]');
    var box2=root.querySelector('[data-dfm89="CheckListBox2"]');
    if(box1&&box2){box1.style.display=G._setupBranch?"none":"";box2.style.display=G._setupBranch?"":"none";}
    var box=root.querySelector('[data-dfm89="CheckListBox1"]');
    if(G._setupBranch&&box&&!root.querySelector('[data-dfm89="CheckListBox2"]')){
      /* E16 分店流程顯示 CheckListBox2 六項（FormShow 0x4f55e4，+0x2d5=1），
         不再依店數誤顯示八項 CheckListBox1。 */
      while(box.children.length>6)box.removeChild(box.firstElementChild);
      box.setAttribute("data-dfm89","CheckListBox2");
      /* E17 CheckListBox2 DFM 無 AllowGrayed：目前步驟為未勾選二態，不用灰勾。 */
      box.querySelectorAll("div[role=listitem]").forEach(function(row){
        row.innerHTML=row.innerHTML
          .replace("▣","☐")
          .replace("進行中（灰勾），","未勾選，");
      });
    }
  }
  if(cls==="TCCS"){
    var im1=root.querySelector('[data-dfm89="Image1"]');
    /*v165 D16 TCCS Image1 Hint=確定但無ShowHint,不補title(v154-f移除為準)。*/
    if(im1)im1.removeAttribute("title");
  }
  if(cls==="TCityGuide"){
    /*v165 D14 FormShow 0x4d20d7/0x4d2114:mode0/1皆SetVisible Image4確定(DFM Visible=False)*/
    var im4=root.querySelector('[data-dfm89="Image4"]');
    if(im4){im4.style.display="";im4.style.visibility="visible";}
    /* E19 直接開啟 dfm89 TCityGuide 時三行改回原版三句（0x633d7e/0x633da3/0x633dbf），
       移除自創統計行；主入口 showCityGuide 本已正確。 */
    var tips=["選個好位置吧!框框是綠色的才可以蓋喔!",
              "決定以後只要點一下就可以了,",
              "我會給您一些建議!"];
    tips.forEach(function(t,i){
      var el=root.querySelector('[data-dfm89="Label'+(i+1)+'"]');
      if(el)el.textContent=t;
    });
  }
  if(cls==="TComplainForm"&&!root.getAttribute("data-v165-complain")){
    /*v165 D20 FormShow 0x4fdb68:group24 rand一筆三段;dfm89直開改前自創統計行*/
    root.setAttribute("data-v165-complain","1");
    var SEG24=[["拜託喔！要什麼沒什麼！搞屁啊！","",""],
      ["喔！什麼都沒有還跟人家開什麼便","利商店啊？",""],
      ["沒什麼嘛？你確定你開的是便利商","店？東西還沒雜貨店的多哩！",""],
      ["搞個屁啊！東西賣這麼貴！搶劫啊","？",""],
      ["別以為我們消費者都是白痴好嗎？","這種貨色也敢開店！",""]];
    var seg=SEG24[(typeof csRand==="function"?csRand():Math.floor(Math.random()*32768))%SEG24.length];
    seg.forEach(function(t,i){
      var el=root.querySelector('[data-dfm89="Label'+(i+1)+'"]');
      if(el)el.textContent=t;
    });
  }
  if(cls==="TCM"){
    var im=root.querySelector('[data-dfm89="Image1"]');
    /* E20 TCM Image1 為宣傳圖，無可見說明文字；自創狀態句只保留 aria/title。 */
    if(im&&im.textContent.trim())im.textContent="";
  }
  if(cls==="TAttackMessage"){
    /* E21 無攻擊上下文時移除自創佔位句；有事件時 Label1/2 為雙方與結果，不動。 */
    ["Label1","Label2"].forEach(function(n){
      var el=root.querySelector('[data-dfm89="'+n+'"]');
      if(el&&/尚無攻擊訊息|發生攻擊後會顯示/.test(el.textContent))el.textContent="";
    });
    /* E22 10 秒倒數標題與自動關閉（0x43a198/0x4f23bc）。 */
    attackCountdown155(root);
  }
}
if(typeof openDfm89==="function"){
  var _open89_155=openDfm89;
  openDfm89=function(cls,opts){
    var r=_open89_155.apply(this,arguments);
    safe(function(){postForm155(cls);});
    setTimeout(function(){safe(function(){postForm155(cls);});},60);
    return r;
  };
}
safe(syncWindowMenu155);
})();
