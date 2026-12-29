/* v166 表單 chrome 單一真值來源(audit_v166_a_dfm_styles.md §3 逐窗表,62 張逐筆核對)。
   每筆欄位:[0]BorderStyle [1]Position [2]clientW [3]clientH [4]storedW [5]storedH
   [6]kind(client=ClientWidth/Height 明寫;outer=Width/Height 明寫,client 為推導)
   [7]DFM offset [8]FormStyle [9]BorderIcons 有效值 [10]Color [11]Font "名稱|Height"
   [12]Caption 原文 [13]Left [14]Top(DFM 明寫設計座標)。
   BorderIcons 有效值=DFM 值經 TCustomForm.CreateParams@0x5d8378 依 BorderStyle 遮罩後
   (bsNone 清空 0x5d8430;bsDialog 只留 biSystemMenu/biHelp &=0x09@0x5d847c;
   bsToolWindow 只留 biSystemMenu &=0x01@0x5d84c7;biHelp 全 62 張皆無)。
   有效 biSystemMenu 8 張、biMinimize 3 張(TInStore/TMainForm/TMDIChild)、
   biMaximize 1 張(TMainForm)。Color 14215408=TColor BGR 0xD8E8F0=#F0E8D8 米色
   (TAttackForm/TEmploy_StoreMan/TManControl/TShowStoreManData);
   clAppWorkSpace 僅 TMainForm;其餘 clBtnFace。Font MS Sans Serif -11 三張
   (TChangeType/TLevelCheck/TMealProSpeech)、細明體 -16 一張(TGuess)、其餘細明體 -13。
   outer 型 client 推導:TInStore 705x433=713-8/460-27、TMDIChild 418x368=426-8/395-27
   (bsSizeable 外框 +8/+27);TMainForm 928x528=936-8/574-46 含選單列/狀態列之可用區
   推導,非 DFM Client 明寫,不得引為真值(audit A G5)。
   TWareHouseSet Caption「這裡是倉庫啦~」:Big5-UAO bytes b36f f9d8 ac4f addc ae77 b0d5 7e
   (f9d8=裡),舊版誤作「裏」。TShowConstruct Caption 原版空字串(未明寫預設)。 */
const D94_FORM_CHROME={
"TAboutBox":["bsDialog","poScreenCenter",357,207,357,207,"client","0x2ad62c","fsStayOnTop",[],"clBtnFace","細明體|-13","我是蔡頭",239,186],
"TAttackActive":["bsDialog","poDesigned",294,257,294,257,"client","0x2dbf10","fsStayOnTop",[],"clBtnFace","細明體|-13","給我上...",377,253],
"TAttackForm":["bsDialog","poDesktopCenter",376,393,376,393,"client","0x2dc524","fsNormal",[],"14215408","細明體|-13","絕地任務",297,162],
"TAttackMessage":["bsDialog","poScreenCenter",385,273,385,273,"client","0x2de874","fsStayOnTop",[],"clBtnFace","細明體|-13","超級八掛之小道消息~  史無前例!  絕對勁爆!",336,219],
"TBuyStoreReport":["bsDialog","poScreenCenter",330,161,330,161,"client","0x2df02c","fsStayOnTop",[],"clBtnFace","細明體|-13","資金報告",384,334],
"TCCS":["bsDialog","poScreenCenter",300,260,300,260,"client","0x2dfd64","fsStayOnTop",[],"clBtnFace","細明體|-13","忍痛割~       愛!",356,230],
"TChangeType":["bsDialog","poScreenCenter",201,165,201,165,"client","0x2e0274","fsNormal",["biSystemMenu"],"clBtnFace","MS Sans Serif|-11","輸入人物編號",415,259],
"TCheckSetNew":["bsDialog","poScreenCenter",318,353,318,353,"client","0x2e084c","fsStayOnTop",[],"clBtnFace","細明體|-13","確定要蓋嗎?",387,210],
"TChoiceStore":["bsDialog","poScreenCenter",775,332,775,332,"client","0x2e1080","fsStayOnTop",[],"clBtnFace","細明體|-13","選擇要經營的商店",145,313],
"TChoiceStoreType":["bsDialog","poScreenCenter",545,253,545,253,"client","0x2e16b4","fsStayOnTop",[],"clBtnFace","細明體|-13","比大小囉!",288,246],
"TCityGuide":["bsDialog","poScreenCenter",303,251,303,251,"client","0x2e22f8","fsStayOnTop",[],"clBtnFace","細明體|-13","都市計劃專家",320,242],
"TCM":["bsDialog","poScreenCenter",302,202,302,202,"client","0x2e2854","fsStayOnTop",[],"clBtnFace","細明體|-13","CM",332,252],
"TComplainForm":["bsDialog","poScreenCenter",300,260,300,260,"client","0x2e2b50","fsStayOnTop",[],"clBtnFace","細明體|-13","有人在抱怨了喔!",375,196],
"TDetectProSpeech":["bsDialog","poScreenCenter",290,256,290,256,"client","0x2e308c","fsStayOnTop",[],"clBtnFace","細明體|-13","調查~調查~",366,225],
"TEmploy_StoreMan":["bsDialog","poDesigned",166,402,166,402,"client","0x2e36bc","fsStayOnTop",[],"14215408","細明體|-13","誠徵工作伙伴",442,189],
"TEnemyDead":["bsDialog","poScreenCenter",385,280,385,280,"client","0x2e4a7c","fsStayOnTop",[],"clBtnFace","細明體|-13","真爽~",323,189],
"TFB":["bsNone","poScreenCenter",604,435,604,435,"client","0x2e4fac","fsNormal",[],"clBtnFace","細明體|-13","FB",220,131],
"TFClose":["bsDialog","poDesktopCenter",209,230,209,230,"client","0x2e5228","fsStayOnTop",[],"clBtnFace","細明體|-13","便利商店",476,242],
"Tfulllogo":["bsNone","poScreenCenter",480,270,480,270,"client","0x311d10","fsStayOnTop",[],"clBtnFace","細明體|-13","fulllogo",260,156],
"TGopher":["bsNone","poScreenCenter",640,620,640,620,"client","0x311ea4","fsNormal",[],"clBtnFace","細明體|-13","打地鼠",284,68],
"TGuess":["bsDialog","poScreenCenter",389,510,389,510,"client","0x31209c","fsNormal",[],"clBtnFace","細明體|-16","猜數字",279,106],
"TInStore":["bsSizeable","poDefault",705,433,713,460,"outer","0x3122b0","fsMDIChild",["biSystemMenu","biMinimize"],"clBtnFace","細明體|-13","商店內部",220,183],
"TLevelCheck":["bsDialog","poScreenCenter",301,246,301,246,"client","0x3134fc","fsStayOnTop",[],"clBtnFace","MS Sans Serif|-11","層數設定",356,251],
"TMainForm":["bsSizeable","poDesktopCenter",928,528,936,574,"outer","0x313cf4","fsMDIForm",["biSystemMenu","biMinimize","biMaximize"],"clAppWorkSpace","細明體|-13","便利商店精裝版",57,120],
"TMajorForm":["bsNone","poDesktopCenter",800,600,800,600,"client","0x3190bc","fsStayOnTop",[],"clBtnFace","細明體|-13","MajorForm",201,88],
"TManControl":["bsDialog","poScreenCenter",654,415,654,415,"client","0x3192b4","fsStayOnTop",[],"14215408","細明體|-13","人事室專家",274,159],
"TManControlSpeech":["bsDialog","poScreenCenter",290,257,290,257,"client","0x31fa88","fsStayOnTop",[],"clBtnFace","細明體|-13","人事專家說話了...",379,251],
"TManTraning":["bsDialog","poScreenCenter",315,348,315,348,"client","0x3200d0","fsNormal",[],"clBtnFace","細明體|-13","人員訓練專家",467,102],
"TMDIChild":["bsSizeable","poDefault",418,368,426,395,"outer","0x321c24","fsMDIChild",["biSystemMenu","biMinimize"],"clBtnFace","細明體|-13","城市鳥瞰",267,121],
"TMealProSpeech":["bsDialog","poScreenCenter",300,253,300,253,"client","0x321fbc","fsStayOnTop",[],"clBtnFace","MS Sans Serif|-11","我是店長",356,263],
"TMediaPro":["bsDialog","poScreenCenter",633,370,633,370,"client","0x322510","fsNormal",[],"clBtnFace","細明體|-13","傳播媒體專家",277,216],
"TMediaProSpeech":["bsDialog","poDesktopCenter",290,251,290,251,"client","0x323a28","fsNormal",[],"clBtnFace","細明體|-13","傳播媒體專家",460,266],
"TMoneyControl":["bsDialog","poDesktopCenter",626,511,626,511,"client","0x324010","fsNormal",[],"clBtnFace","細明體|-13","會計室專家",281,149],
"TMoneyProSpeech":["bsDialog","poScreenCenter",290,256,290,256,"client","0x324fc0","fsStayOnTop",[],"clBtnFace","細明體|-13","會計室專家",391,263],
"TMoneyUp":["bsDialog","poScreenCenter",300,253,300,253,"client","0x325500","fsStayOnTop",[],"clBtnFace","細明體|-13","加薪~加薪~否則就不幹了~",447,218],
"TMonthReport":["bsDialog","poScreenCenter",589,209,589,209,"client","0x325e24","fsStayOnTop",[],"clBtnFace","細明體|-13","月底資金報告",265,321],
"TProgressForm":["bsNone","poScreenCenter",307,157,307,157,"client","0x327d58","fsStayOnTop",[],"clBtnFace","細明體|-13","ProgressForm",418,342],
"TQForm":["bsNone","poScreenCenter",431,450,431,450,"client","0x34a560","fsStayOnTop",[],"clBtnFace","細明體|-13","惡犬狂奔問答",338,103],
"TSAccess":["bsDialog","poDesktopCenter",618,274,618,274,"client","0x34ab28","fsNormal",[],"clBtnFace","細明體|-13","配置存取",286,265],
"TSEdit":["bsDialog","poScreenCenter",709,567,709,567,"client","0x34b5b8","fsStayOnTop",[],"clBtnFace","細明體|-13","商店編輯器",244,113],
"TSEditProSpeech":["bsDialog","poDesigned",300,253,300,253,"client","0x354734","fsNormal",[],"clBtnFace","細明體|-13","我搞室內設計的啦!",347,241],
"TSellCheck":["bsDialog","poScreenCenter",467,305,467,305,"client","0x354c64","fsNormal",[],"clBtnFace","細明體|-13","市場調查專家",346,243],
"TSellProTalk":["bsDialog","poScreenCenter",291,260,291,260,"client","0x356bcc","fsStayOnTop",[],"clBtnFace","細明體|-13","我是市場調查的專家",394,148],
"TSellStore":["bsDialog","poDesigned",330,161,330,161,"client","0x357178","fsNormal",[],"clBtnFace","細明體|-13","店面出售!",384,351],
"TSetCargo":["bsDialog","poDesktopCenter",613,289,613,289,"client","0x357f34","fsNormal",[],"clBtnFace","細明體|-13","商品價格設定",212,200],
"TSetupForm":["bsDialog","poScreenCenter",200,375,200,375,"client","0x359824","fsStayOnTop",[],"clBtnFace","細明體|-13","設定",420,246],
"TShowCargoState":["bsDialog","poDesktopCenter",318,163,318,163,"client","0x388898","fsNormal",[],"clBtnFace","細明體|-13","顯示貨架資料",394,212],
"TShowConstruct":["bsToolWindow","poScreenCenter",363,200,363,200,"client","0x388cf8","fsNormal",["biSystemMenu"],"clBtnFace","細明體|-13","",395,234],
"TShowManData":["bsToolWindow","poDesktopCenter",333,210,333,210,"client","0x389388","fsStayOnTop",[],"clBtnFace","細明體|-13","人物資料",348,209],
"TShowStaticForm":["bsDialog","poScreenCenter",705,433,705,433,"client","0x38a474","fsStayOnTop",[],"clBtnFace","細明體|-13","ShowStaticForm",259,162],
"TShowStoreManData":["bsDialog","poDesktopCenter",140,377,140,377,"client","0x38afa8","fsNormal",[],"14215408","細明體|-13","員工的屬性資料",416,214],
"TShowToyPic":["bsDialog","poScreenCenter",640,480,640,480,"client","0x38c578","fsStayOnTop",["biSystemMenu"],"clBtnFace","細明體|-13","ShowToyPic",223,125],
"TSpecialDay":["bsDialog","poScreenCenter",300,200,300,200,"client","0x38c750","fsStayOnTop",[],"clBtnFace","細明體|-13","SpecialDay",278,207],
"TSpecialStoreMan":["bsDialog","poScreenCenter",300,253,300,253,"client","0x38c9fc","fsStayOnTop",[],"clBtnFace","細明體|-13","我是店長!",301,218],
"TStep":["bsDialog","poDesigned",121,233,121,233,"client","0x38cfdc","fsStayOnTop",[],"clBtnFace","細明體|-13","開店步驟",837,97],
"TStoreList":["bsDialog","poDesigned",290,69,290,69,"client","0x38d53c","fsStayOnTop",["biSystemMenu"],"clBtnFace","細明體|-13","商店清單",500,376],
"TStretchForm":["bsToolWindow","poScreenCenter",200,100,200,100,"client","0x38dbf4","fsStayOnTop",["biSystemMenu"],"clBtnFace","細明體|-13","城市縮小圖",436,294],
"TTestForm1":["bsDialog","poDesigned",234,46,234,46,"client","0x38e118","fsNormal",[],"clBtnFace","細明體|-13","改錢要趁現在...",332,409],
"TTestForm2":["bsDialog","poDesigned",231,40,231,40,"client","0x38e4ec","fsNormal",[],"clBtnFace","細明體|-13","改等級囉!",344,207],
"TTraningCheck":["bsDialog","poScreenCenter",289,250,289,250,"client","0x38e8a0","fsStayOnTop",[],"clBtnFace","細明體|-13","人員訓練專家說...",405,263],
"TTranMan":["bsDialog","poDesktopCenter",455,457,455,457,"client","0x38eea4","fsNormal",[],"clBtnFace","細明體|-13","調度",416,115],
"TWareHouseSet":["bsDialog","poDesktopCenter",587,311,587,311,"client","0x391f5c","fsNormal",[],"clBtnFace","細明體|-13","這裡是倉庫啦~",277,209]
};
function d94Esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
/* v166 防卡死適配✕(待裁決邊界,非原版資格):✕保留與否未裁決,本輪不增刪既有✕;
   下列 7 張為舊 needClose 啟發式(dfm90:無可見確定/取消圖鈕且非 BitBtn)原本給✕、
   但有效 BorderIcons=[] 無原版關閉鈕者,改以資料表保留並以
   data-d94-close-origin="adapt" 與原版✕(origin="orig")區分;裁決移除時刪本表即可。
   TGuess 實際走 dfm91 dfmBox 路徑,列入僅為啟發式等價。TAttackForm 浮✕在 dfm96 同理。 */
const D94_ADAPT_CLOSE={TChoiceStoreType:1,TCityGuide:1,TFB:1,TGopher:1,TGuess:1,TProgressForm:1,TQForm:1};
/* 系統圖示檔:有效 biSystemMenu 才顯示。TStoreList 有自有 Icon.Data(form-icon);
   TStretchForm/TInStore/TMainForm 沿用既有 main 圖;無 Icon.Data 者
   (TChangeType/TShowConstruct/TShowToyPic/TMDIChild)原版顯示 Application 圖示=main 圖。
   TAboutBox/TMoneyUp/TSetCargo/TSEdit 雖有 Icon.Data 但有效 BorderIcons=[],
   原版標題列不顯示圖示,故不在此表(audit A G2)。 */
const D94_SYS_ICON={TChangeType:"image/form-icon-main.webp",TInStore:"image/form-icon-main.webp",TMainForm:"image/form-icon-main.webp",TMDIChild:"image/form-icon-main.webp",TShowConstruct:"image/form-icon-main.webp",TShowToyPic:"image/form-icon-main.webp",TStoreList:"image/form-icon.webp",TStretchForm:"image/form-icon-main.webp"};
const D94_COLOR_CSS={clBtnFace:"#d4d0c8","14215408":"#F0E8D8",clAppWorkSpace:"#808080"};
function d94ChromeOf(cls){
  const c=Object.hasOwn(D94_FORM_CHROME,cls)?D94_FORM_CHROME[cls]:null;
  if(!c)return{border:"bsDialog",position:"poScreenCenter",clientW:0,clientH:0,storedW:0,storedH:0,kind:"client",offset:"",formStyle:"fsNormal",borderIcons:[],color:"clBtnFace",colorCss:"#d4d0c8",font:"細明體|-13",fontName:"細明體",fontHeight:-13,caption:"",left:0,top:0,hasSystemMenu:false,canMinimize:false,canMaximize:false,canClose:false,adaptClose:false,iconSrc:""};
  const icons=c[9]||[],font=String(c[11]||"細明體|-13"),fp=font.split("|");
  const hasSys=icons.includes("biSystemMenu");
  return{border:c[0],position:c[1],clientW:c[2],clientH:c[3],storedW:c[4],storedH:c[5],kind:c[6],offset:c[7],
    formStyle:c[8],borderIcons:icons.slice(),color:c[10],colorCss:D94_COLOR_CSS[c[10]]||"#d4d0c8",
    font:font,fontName:fp[0],fontHeight:parseInt(fp[1],10)||-13,caption:c[12]||"",left:c[13]||0,top:c[14]||0,
    hasSystemMenu:hasSys,canMinimize:icons.includes("biMinimize"),canMaximize:icons.includes("biMaximize"),
    /* bsNone 無標題列,有效圖示必空;canClose 只認原版資格,適配✕另計 */
    canClose:hasSys&&c[0]!=="bsNone",adaptClose:!!D94_ADAPT_CLOSE[cls],
    iconSrc:hasSys?(D94_SYS_ICON[cls]||"image/form-icon-main.webp"):""};
}
/* 外框公式:bsDialog +6/+25(邊框3x2+標題19)、bsToolWindow +4/+17(邊框2x2+標題13)、
   bsSizeable +8/+27(厚邊框4x2+標題19,audit A G5;舊版誤落 bsDialog 公式)、bsNone +0 */
function d94OuterSize(cls,w,h){const b=d94ChromeOf(cls).border;if(b==="bsNone")return[w,h];if(b==="bsToolWindow")return[w+4,h+17];if(b==="bsSizeable")return[w+8,h+27];return[w+6,h+25];}
const D94_ARIA_CAPTION={TCM:"宣傳廣告",TShowConstruct:"建築資料",TShowStaticForm:"統計圖",TSpecialDay:"SpecialDay"/*v144 H4 原版Caption0x38c750*/,TProgressForm:"進度",TShowToyPic:"玩具圖"};/*v153 D Tab:標題列tabindex=-1非DFM控件不入TabOrder;Alt+Home文案依Position*/
/* needClose 參數保留相容舊呼叫端(ui.js TStretchForm 傳 true),v166 起忽略:
   按鈕資格只讀 D94_FORM_CHROME 有效 BorderIcons + D94_ADAPT_CLOSE 適配表。
   按鈕 DOM:data-win-btn="sys|min|max|close" 供 winmgr 委派綁定(系統選單/最小化/最大化);
   關閉鈕另保留 class dfm94-close + data-d89-close="1" + inline onclick="hideOverlay()"
   既有路徑(dfm90 綁 .dfm94-close、ui.js Stretch 綁 [data-d89-close]、winmgr hideOverlay
   包裝在 winLayer 轉 hideWindow);inline onclick 屬性使 winmgr 委派不雙觸發。
   sys/min/max tabindex=-1:標題列非 DFM TabOrder,不搶首焦點。 */
function d94ChromeWrap(cls,caption,w,h,inner,canvasAttrs,needClose){
  const ch=d94ChromeOf(cls),b=ch.border,tool=b==="bsToolWindow";
  /* Caption 以真值表原文為準(呼叫端傳入值僅未知表單時用);TCM/TShowConstruct 等
     執行期改標題由 dfm96 後段覆寫 heading,不受影響 */
  const cap=Object.hasOwn(D94_FORM_CHROME,cls)?ch.caption:(caption??"");
  const ariaCap=(D94_ARIA_CAPTION[cls]||cap||"彈窗").replace(/\s+/g," ").trim()||"彈窗";
  const btnW=tool?14:16,btnH=tool?11:14;
  const winBtn=(act,glyph,label)=>`<button type="button" class="dfm94-winbtn" data-win-btn="${act}" tabindex="-1" aria-label="${label}" title="${label}" style="width:${btnW}px;height:${btnH}px;line-height:${btnH-2}px;padding:0;margin:0;border:1px outset #fff;background:#d4d0c8;color:#222;font-size:${tool?10:12}px;border-radius:0;box-sizing:border-box;flex:none">${glyph}</button>`;
  const closeBtn=origin=>`<button type="button" class="dfm94-close" data-win-btn="close" data-d94-close-origin="${origin}" data-d89-close="1" onclick="hideOverlay()" aria-label="關閉${d94Esc(ariaCap)}" title="關閉${d94Esc(ariaCap)}">×</button>`;
  /* 右側按鈕依原版順序:最小化/最大化/關閉;無資格不顯示(適配✕待裁決保留,見 D94_ADAPT_CLOSE) */
  const rightBtns=(ch.canMinimize?winBtn("min","−","最小化"):"")+(ch.canMaximize?winBtn("max","▢","最大化"):"")+(ch.canClose?closeBtn("orig"):ch.adaptClose&&b!=="bsNone"?closeBtn("adapt"):"");
  const btnCount=(ch.canMinimize?1:0)+(ch.canMaximize?1:0)+((ch.canClose||(ch.adaptClose&&b!=="bsNone"))?1:0);
  const iconPx=tool?11:16;/* tool 標題高13,圖示11x11 不溢出(audit B 候選4) */
  const sysBtn=ch.hasSystemMenu&&b!=="bsNone"?`<button type="button" class="dfm94-sysbtn" data-win-btn="sys" tabindex="-1" aria-label="系統選單" title="系統選單" style="width:${iconPx+2}px;height:${iconPx}px;padding:0;margin:0 2px 0 0;border:0;background:transparent;vertical-align:${tool?-1:-3}px;flex:none"><img class="${ch.iconSrc.includes("form-icon-main")?"form-icon-main":"form-icon"}" src="${ch.iconSrc}" alt="" aria-hidden="true" width="${iconPx}" height="${iconPx}" style="width:${iconPx}px;height:${iconPx}px;display:block"></button>`:"";
  /* heading 預留寬依實際圖示+按鈕數(舊 CSS 固定 42px,無鈕時白截斷長 Caption) */
  const reserve=(sysBtn?iconPx+4:0)+btnCount*(btnW+2)+4;
  /* 標題列字體一律細明體(Win32 caption 非表單 Font;舊模態標題落 body 正黑體,audit B 候選9);
     canvas 字體依表單 Font:MS Sans Serif 三窗用 MS Sans Serif,其餘細明體 */
  const titleFont="MingLiU,PMingLiU,細明體,serif";
  const canvasFont=ch.fontName==="MS Sans Serif"?"'MS Sans Serif',Tahoma,sans-serif":titleFont;
  const title=b==="bsNone"?"":`<div style="position:sticky;left:0;width:100%;box-sizing:border-box;z-index:6;font-family:${titleFont}" class="dfm88-title${tool?" dfm94-title-tool":""}" tabindex="-1" role="group" aria-label="${d94Esc(ariaCap)}視窗標題列" title="${d94Esc(cap)}" aria-describedby="d94TitleHint-${d94Esc(cls)}" data-d94-title="${d94Esc(cls)}">${sysBtn}<span role="heading" aria-level="2" aria-label="${d94Esc(ariaCap)}" title="${d94Esc(cap)}" style="max-width:calc(100% - ${reserve}px)">${d94Esc(cap)}</span><span class="sr-only" id="d94TitleHint-${d94Esc(cls)}">浮動視窗，Alt+方向鍵移動，Alt+Home回到${ch.position==="poDesigned"?"原版設計位置":ch.position==="poDesktopCenter"?"主視窗中央":"螢幕中央"}</span>${rightBtns?`<span class="dfm94-winbtns" style="float:right;display:inline-flex;gap:2px;margin:${tool?1:2}px 2px 0 0">${rightBtns}</span>`:""}</div>`;
  /* bsNone 無標題列:原版無關閉鈕;適配浮✕(待裁決保留)不透明化(舊 CSS opacity:.85) */
  const closeNone=b==="bsNone"&&ch.adaptClose?`<button type="button" class="dfm94-close dfm94-close-none" data-win-btn="close" data-d94-close-origin="adapt" data-d89-close="1" onclick="hideOverlay()" style="opacity:1" aria-label="關閉${d94Esc(ariaCap)}" title="關閉${d94Esc(ariaCap)}">×</button>`:"";
  const outer=d94OuterSize(cls,w,h);
  return `<div style="width:${outer[0]}px;max-width:none;background:${ch.colorCss}" class="dfm88-wrap dfm94-wrap dfm94-${b}" data-d94-form="${d94Esc(cls)}" data-dfm-caption="${d94Esc(ariaCap)}" data-d94-border="${b}" data-d94-position="${ch.position}" data-d94-formstyle="${ch.formStyle}" data-d94-border-icons="${ch.borderIcons.join(",")}" data-d94-color="${d94Esc(ch.color)}" data-d94-font="${d94Esc(ch.font)}" data-d94-left="${ch.left}" data-d94-top="${ch.top}" data-d94-outer="${outer.join("x")}">${title}${closeNone}<div class="dfm88-canvas" ${canvasAttrs||""} data-dfm-client="${w}x${h}" style="width:${w}px;height:${h}px;background:${ch.colorCss};font-family:${canvasFont};font-size:${Math.abs(ch.fontHeight)}px">${inner}</div></div>`;
}
