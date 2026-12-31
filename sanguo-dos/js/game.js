// 《三國演義》DOS 網頁版 第十一輪（流程呈現修正；證據與推導/未解標示見各處註解）
// 證據：20.GRP 靜態反組譯（work/round2_formulas.md、work/round3_*.md 五份）、
// BASEMAS/STA/GEN 數據、DATA1/2/3 提取圖/語音/點陣字、MUS 靜態解碼音符。原版未執行。
// 追加（與原版分開揭露）：觸控按鈕列、滑鼠點郡、localStorage 存檔、WebAudio 音色近似、
// 結束本月捷徑、戰場真人分配/紮寨簡化介面、AI對AI自動結算近似（公式部分未解）。
(function () {
  "use strict";
  var DATA = window.SANGUO_DATA, MUSIC = window.SANGUO_MUSIC || [];
  var screen = document.getElementById("screen");
  // EGAFILL.PAL 16圖案（round3_mapcolor §2.4）：槽->圖案，14/15為推導
  var EGA = ["#000000","#0000aa","#00aa00","#00aaaa","#aa0000","#aa00aa","#aa5500","#aaaaaa",
             "#555555","#5555ff","#55ff55","#55ffff","#ff5555","#ff55ff","#ffff55","#ffffff"];
  var PATTERN_OF_SLOT = [2,1,0,3,4,5,6,7,8,9,10,11,12,13,14,15];
  var EGAFILL = [[12,12],[9,9],[10,10],[14,14],[13,14],[7,7],[2,15],[2,6],
                 [13,9],[12,14],[13,11],[10,6],[12,1],[11,2],[15,13],[1,11]];
  var SLOT_COLORS = PATTERN_OF_SLOT.map(function(pat){ return EGA[EGAFILL[pat][0]]; });
  var RANKS = ["君主","軍師","參軍","主簿","謀士","大將","副將","裨將","牙將"];
  var ZHOU = ["幽州","冀州","青州","弁州","充州","司隸","徐州","雍州","涼州","豫州","揚州","荊州","益州","交州"];
  var AUTO = ["正常","內政","軍事","自治"]; /*第十八輪A18-385:原版自治字形*/
  var TROOP_CAP = [5000,3000,2500,2000,1500,3000,2500,2000,1500];
  var COMMANDS = {
    "查看": ["選擇州郡","將軍列表","檢視將軍","領土列表","郡地理誌","君主物品"],
    "軍事": ["調動軍隊","發動戰役","運送錢糧"],
    "兵士": ["訓練兵士","徵兵","購買武器","調整兵力"],
    "內政": ["土地開發","洪水防冶","建築關寨","休息"],
    "商業": ["買入米糧","賣出米糧","開倉賑民"],
    "人事": ["尋訪人才","登用人才","賞賜金帛","撤職"],
    "君主": ["指定軍師","指定太守","郡縣自治","賞賜物品","登用他國人才"],
    "謀略": ["驅虎吞狼","遠交近攻","偽書使疑","策反人民","聯合出兵"],
    "其他": ["結束","儲存","音樂","音效","延時","戰役","年號","語音","調整"]
  };
  var TOP = Object.keys(COMMANDS);
  var S = { scene:"intro", scenario:0, playerSlot:0, curSlot:0, difficulty:5, month:1,
            year:189, yearAdd:0, prov:8, turnProv:0, acted:{}, order:[], orderIdx:0,
            humans:{}, numPlayers:1, demo:false, demoPaused:false, log:[], msgs:[],
            font:"kai", music:true, sound:true, voice:false, watchBattle:true, eraMode:0,
            delay:10, voiceDelay:100, jadeFound:false, gameOver:false, G:null };
  var START_YEAR=[189,195,201,208,215,220];
  var ERA=[[184,"中平"],[190,"初平"],[194,"興平"],[196,"建安"],[220,"黃初"],[227,"太和"],
           [233,"青龍"],[237,"景初"],[240,"正始"],[249,"嘉平"],[254,"正元"],[256,"甘露"],
           [260,"景元"],[264,"咸熙"],[265,"泰始"],[275,"咸寧"],[280,"太康"]];
  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  function G(){ return S.G; }
  function prov(id){ return G().provinces[id-1]; }
  function gen(id){ return G().generals[id]; }
  function rulerBySlot(slot){ return G().rulers.filter(function(r){return r.slot===slot;})[0]||null; }
  function player(){ return rulerBySlot(S.curSlot); }
  function isHuman(slot){ return S.humans[slot]!==undefined; }
  function ownerName(p){ var r=rulerBySlot(p.owner); return r?r.name:"無人治理"; }
  function gensIn(pid){ return G().generals.filter(function(g){return g.prov===pid;}); }
  function activeIn(pid){ return gensIn(pid).filter(function(g){return g.state>=0&&g.state<=3;}); }
  function wildIn(pid){ return gensIn(pid).filter(function(g){return g.state===8||g.state===10;}); }
  function rand(n){ return n<=0?0:Math.floor(Math.random()*n); }
  function idiv(a,b){ return b?Math.trunc(a/b):0; } /*第十一輪:除零防護,NaN不傳播*/
  function clamp(v,a,b){ v=Number(v); if(!isFinite(v))v=a; return Math.max(a,Math.min(b,v)); }
  function fin(v,d){ v=Number(v); return isFinite(v)?v:(d||0); }
  /*第十一輪NaN根除:俘虜兵力可為負大值,招降後徵兵恰至0曾除零使train/arm=NaN,
    再經armyPower傳到armyBattle兵力NaN。所有將領數值在此鉗制,負兵清零(推導)。*/
  function sanitizeGen(g){
    if(!g) return g;
    g.troops=Math.max(0,Math.trunc(fin(g.troops,0)));
    g.train=clamp(Math.trunc(fin(g.train,0)),0,100);
    g.arm=clamp(Math.trunc(fin(g.arm,0)),0,100);
    if(g.loyalty!==255) g.loyalty=clamp(Math.trunc(fin(g.loyalty,0)),0,100);
    if(!Array.isArray(g.stats)) g.stats=[0,0,0,0];
    for(var i=0;i<4;i++) g.stats[i]=clamp(Math.trunc(fin(g.stats[i],0)),0,255);
    g.age=clamp(Math.trunc(fin(g.age,0)),0,255);
    return g;
  }
  function sanitizeProv(p){
    ["gold","rice","pop100"].forEach(function(k){ p[k]=clamp(Math.trunc(fin(p[k],0)),0,30000); });
    ["land","flood","loyal","price"].forEach(function(k){ p[k]=clamp(Math.trunc(fin(p[k],0)),0,255); });
    p.troops100=Math.max(0,Math.trunc(fin(p.troops100,0)));
    return p;
  }
  /*第十三輪延時節拍(證據:0ed4:02b4初值10;0ed4:0dcc延時0=等待按鍵;
    0ed4:0deb計數上限delay*10百分秒,每單位約0.1秒推導;0ed4:0db0防連按):
    delay<=0回null=等鍵,>0回delay*100ms自動推進。示範delay=2。*/
  function delayMs(){ var d=fin(S.delay,10); return d<=0?null:clamp(d*100,50,10000); }
  /*統一等待推進:原版131個wait呼叫點同一機制。delay>0計時自動(可按鍵跳過),
    delay=0等按鍵。防連按:忽略key repeat與啟動後150ms內重複啟動。*/
  function waitAdvance(cb,btnLabel){
    var done=false,timer=null,armedAt=Date.now();
    function go(){ if(done)return; if(Date.now()-armedAt<150&&timer!==null)return;
      done=true; if(timer)clearTimeout(timer); S._pendingNext=null; cb(); }
    S._pendingNext=go;
    dlgState={ok:go};
    cmdArea('<button data-act="ok" data-key="Enter">'+(btnLabel||"請按任一鍵")+'</button>');
    if(S._fastForward){ done=true; S._pendingNext=null; cb(); return; }
    var ms=S.demo?Math.max(100,delayMs()||200):delayMs();
    if(ms!==null) timer=setTimeout(function(){ if(!done){done=true;S._pendingNext=null;cb();} },ms);
  }
  function remainingHumanProvs(){
    if(!S.G) return 0;
    return G().provinces.filter(function(x){ return isHuman(x.owner)&&!S.acted[x.id]; }).length;
  }
  function face(faceId,cls){
    if(faceId>=256) return "";
    /*第十二輪（張書維回報：人物調色盤顏色不對）：FAC原圖64x80 EGA抖動圖
      調色盤/平面順序正確，小尺寸最近鄰縮小只取樣單一抖動點使膚色變綠/粉/青。
      小頭像改用面積平均32x40縮圖(image/thumb/)，大肖像仍用原圖。*/
    var small=/^(gen-face|pick-face|setup-face|bside-face)$/.test(cls||"");
    return '<img class="'+(cls||"")+'" src="image/'+(small?"thumb/":"")+
      'F'+("00"+faceId).slice(-3)+'.FAC.png" alt="">';
  }
  // 第十輪（張書維真機回報：將軍列表要有頭像）：臉譜=g.face（GEN+27對應）
  function faceOrNone(g,cls){
    return g.face<256?face(g.face,cls):'<span class="'+cls+' noface">'+esc(g.name.slice(0,1))+'</span>';
  }
  function el(html){ document.body.classList.remove("need-keys"); screen.innerHTML=html; }
  function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;"); }
  // 重算郡狀態（133b:3b18 已證實式）
  function recalc(p){
    sanitizeProv(p);
    var here=gensIn(p.id), act=activeIn(p.id);
    act.forEach(sanitizeGen);
    p.active=act.length;
    if(!act.length){ p.owner=255; p.gov=65535; }
    else {
      /*第十一輪G2:owner依太守陣營,不依清單首將;參戰將prov=0不算入*/
      var lord=act.filter(function(g){return g.state===0;})[0];
      if(lord) p.gov=lord.id;
      else if(!(p.gov>=0&&p.gov<350 && gen(p.gov).prov===p.id && gen(p.gov).state>=0 && gen(p.gov).state<=3))
        p.gov=act[0].id;
      p.owner=gen(p.gov).owner;
      act.forEach(function(g){ if(g.id===p.gov){ if(g.state===3)g.state=2; }
                              else if(g.state===2) g.state=3; });
    }
    p.troops100=idiv(act.reduce(function(a,g){return a+Math.max(0,fin(g.troops,0));},0),100);
    p.wild=wildIn(p.id).length;
    if(p.gold<0)p.gold=rand(20); if(p.rice<0)p.rice=rand(20);
  }
  function recalcAll(){ G().provinces.forEach(recalc); }
  // 軍師諫言：rand(5)+80 < 軍師謀略（已證實）
  function advisorOf(r){ return r&&r.advisor>=0&&r.advisor<350?gen(r.advisor):null; }
  function advice(cb,voiceId,onCancel){
    var r=player(), adv=advisorOf(r);
    var _advRand=rand(5); /*第十八輪A18-012:原版無軍師(謀略全域-1)仍消耗rand(5)*/
    if(adv && _advRand+80 < adv.stats[1]){
      if(voiceId) playVoice([voiceId],adv);
      confirmDlg(adv.name+"軍師諫言。\n主公是否繼續呢(Y/N):", cb, onCancel||function(){ showMap(); });
    } else cb();
  }
  // ---------- 通用對話 UI（按鈕為觸控追加，數字鍵盤同原版） ----------
  var dlgState=null;
  function dialog(html){ var d=document.getElementById("dialog"); if(d)d.innerHTML=html; }
  function cmdArea(html){ var c=document.getElementById("cmds"); if(c){ c.classList.remove("dirpad"); c.innerHTML=html;
    document.body.classList.remove("need-keys");
    // 第六輪豎版：主指令3欄、子選單(<=6)2欄，按鈕緊湊不佔半屏
    var n=c.querySelectorAll("button").length;
    c.style.setProperty("--cols",Math.max(1,Math.min(n,11)));
    var colsP=n<=6?2:3;
    c.style.setProperty("--colsP",colsP);
    c.style.setProperty("--rowsP",Math.max(1,Math.ceil(n/colsP))); } bindCmds();
    /*第十五輪:按鈕列高度變動會改變戰場canvas容器,下一幀重繪避免圖塊拉伸*/
    if(S.scene==="battle"&&document.getElementById("battlecv")&&window.requestAnimationFrame)
      requestAnimationFrame(function(){ if(S.scene==="battle")drawBattle(); }); }
  function bindCmds(){
    screen.querySelectorAll("[data-act]").forEach(function(b){
      b.onclick=function(){ if(dlgState&&dlgState[b.dataset.act]) dlgState[b.dataset.act](b.dataset); };
    });
  }
  function confirmDlg(text,yes,no){ S.inDialog=true;
    dialog(esc(text).replace(/\n/g,"<br>"));
    dlgState={yes:yes,no:no||function(){showMap();}};
    cmdArea('<button data-act="yes" data-key="y">Y.是</button><button data-act="no" data-key="n">N.否</button>');
  }
  function msgDlg(text,cb){ S.inDialog=true;
    dialog(esc(text).replace(/\n/g,"<br>"));
    waitAdvance(cb||function(){showMap();});
  }
  function pickGeneral(title,list,cb,onCancel){ S.inDialog=true;
    /*第十一輪:分頁每頁9人鍵位1-9唯一,0恆取消,Enter翻頁*/
    var per=9,pages=Math.max(1,Math.ceil(list.length/per)),page=0;
    (function render(){
      dialog(esc(title)+(pages>1?"\n（第"+(page+1)+"/"+pages+"頁,Enter翻頁）":""));
      dlgState={pick:function(d){ cb(gen(+d.id)); },
        flip:function(){ page=(page+1)%pages; render(); },
        cancel:onCancel||function(){showMap();}};
      cmdArea(list.slice(page*per,page*per+per).map(function(g,i){
        return '<button class="pick-gen" data-act="pick" data-id="'+g.id+'" data-key="'+(i+1)+'">'+
          faceOrNone(g,"pick-face")+'<span>'+(page*per+i+1)+'.'+esc(g.name)+' '+RANKS[g.rank]+' 謀'+g.stats[1]+' 戰'+g.stats[2]+
          ' 魅'+g.stats[3]+' 兵'+g.troops+'</span></button>';
      }).join("")+(pages>1?'<button data-act="flip" data-key="Enter">翻頁（'+(page+1)+'/'+pages+'）</button>':"")+
        '<button data-act="cancel" data-key="0">0.取消</button>');
    })();
  }
  function pickProvince(title,list,cb,onCancel){ S.inDialog=true;
    /*第十一輪:開放地圖點選候選郡(原版133b:74c8地圖游標),按鈕保留為觸控輔助*/
    dialog(esc(title)+"\n可點地圖上的候選郡,或按下方按鈕。");
    S._pickProv={ids:list.map(function(p){return p.id;}),cb:cb};
    dlgState={pick:function(d){ S._pickProv=null; cb(prov(+d.id)); },
      cancel:function(){ S._pickProv=null; (onCancel||function(){showMap();})(); }};
    cmdArea(list.map(function(p){
      return '<button data-act="pick" data-id="'+p.id+'">'+p.id+'.'+esc(p.name)+
        '（'+ownerName(p)+'）</button>';
    }).join("")+'<button data-act="cancel" data-key="0">0.取消</button>');
  }
  function inputNum(title,max,cb,onCancel){ S.inDialog=true;
    dialog(esc(title)+'<br><input id="numin" type="number" inputmode="numeric" min="0" max="'+max+'" value="0"> (0-'+max+')');
    dlgState={ok:function(){
        var raw=document.getElementById("numin").value;
        var v=parseInt(raw,10);
        if(raw===""||isNaN(v)||v<0||v>max){ /*第十三輪:超範圍重輸不clamp(原版0xfffe重問)*/
          dialog(esc(title)+'<br>請輸入 0-'+max+'<br><input id="numin" type="number" inputmode="numeric" min="0" max="'+max+'" value="0"> (0-'+max+')');
          var i2=document.getElementById("numin"); if(i2){i2.focus();i2.select();} return; }
        cb(v); },
      cancel:onCancel||function(){showMap();}};
    cmdArea('<button data-act="ok" data-key="Enter">確定</button><button data-act="cancel" data-key="0">0.取消</button>');
    document.body.classList.add("need-keys"); // 第六輪：數字鍵盤只在輸入數字時出現
    var inp=document.getElementById("numin"); if(inp){ inp.focus(); inp.select(); }
  }
  function done(msg){
    S.acted[S.turnProv||S.prov]=true; recalcAll(); showMap(); S.inDialog=true;
    dialog(esc(msg||"").replace(/\n/g,"<br>")+'<span class="cursor"></span>');
    waitAdvance(function(){ processNext(); });
  }
  function promptText(){
    var p=prov(S.prov), r=rulerBySlot(p.owner);
    if(S.demo) return "電腦自動示範模式\n"+yearLabel()+monthName()+season();
    if(p.id!==S.turnProv){
      var tp=S.turnProv?prov(S.turnProv):null;
      return p.name+"（"+ownerName(p)+"）\n查看指令可用。"+
        (tp?"\n目前行動郡：("+tp.id+")"+tp.name:"");
    }
    var who=(S.numPlayers>1?"第"+(S.humans[p.owner]+1)+"位玩家 ":"");
    return who+(r?r.name:"")+"主公,請對("+p.id+")\n"+p.name+"下您的命令:"+
      "\n本月剩餘真人郡："+remainingHumanProvs()+"（追加提示）";
  }
  // ---------- 畫面 ----------
  function showIntro(step){
    S.scene="intro"; step=step||0;
    if(step===0) el('<div class="intro" id="intro"><img class="pix titfont" src="image/TITFONT.IMG.png" alt="三國演義"><div class="hint">請按任一鍵</div></div>');
    else el('<div class="intro" id="intro"><div class="poem"><img class="pix" src="image/TZUE.IMG.png" alt="臨江仙"></div>'+
      '<div class="sunset"><img class="pix" src="image/SANTL.IMG.png" alt=""><img class="pix" src="image/SANTR.IMG.png" alt=""></div>'+
      '<div class="hint">請按任一鍵</div></div>');
    document.getElementById("intro").onclick=function(){ step===0?showIntro(1):showMenu(); };
    S.introStep=step;
  }
  function showMenu(){
    S.scene="menu"; playSong(0); // 主選單播思古（round3_misc §2.2）
    el('<div class="menu"><div class="plaque"><img class="pix" src="image/MENU0A.IMG.png" alt="三國">'+
       '<img class="pix" src="image/MENU0B.IMG.png" alt="演義"></div>'+
       '<div class="cols"><div class="side">主選擇單</div><div class="btns">'+
       '<button data-m="1" style="--ord:1">1.開始新遊戲</button><button data-m="4" style="--ord:4">4.使用隸書字</button>'+
       '<button data-m="2" style="--ord:2">2.載入舊進度</button><button data-m="5" style="--ord:5">5.音樂欣賞</button>'+
       '<button data-m="3" style="--ord:3">3.使用楷書字</button><button data-m="6" style="--ord:6">6.回作業系統</button>'+
       '</div></div><img class="seal" src="image/MENU3.IMG.png" alt=""></div>');
    screen.querySelectorAll("button").forEach(function(b){ b.onclick=function(){menuPick(b.dataset.m);}; });
  }
  function menuPick(m){
    if(m==="1") showScenario();
    else if(m==="2") showLoad();
    else if(m==="3"){ document.body.classList.remove("lishu"); S.font="kai"; }
    else if(m==="4"){ document.body.classList.add("lishu"); S.font="lishu"; }
    else if(m==="5") showMusic();
    else if(m==="6") S.scene="exit", el('<div class="panel-screen"><h1>回作業系統</h1>'+
      '<p class="note">網頁版無法回到 DOS（降級明示）。</p><div class="opts"><button id="back">回主選單</button></div></div>'),
      document.getElementById("back").onclick=showMenu;
  }
  function showMusic(){
    S.scene="music";
    var songs=["思古","小徑","風雲","戰鼓","末路"];
    el('<div class="panel-screen"><h1>音樂欣賞</h1><div class="opts">'+
       songs.map(function(s,i){return '<button data-s="'+i+'">'+(i+1)+'.'+s+'</button>';}).join("")+
       '<button id="stop">停止</button><button id="back">回主選單</button></div>'+
       '<p class="note">MUS 樂曲事件已靜態解碼，WebAudio 合成音色為追加近似（原版 AdLib OPL2）；曲名對應已證實（1思古#0 2小徑#1 3風雲#2 4戰鼓#3 5末路#4）。</p></div>');
    screen.querySelectorAll("[data-s]").forEach(function(b){ b.onclick=function(){playSong(+b.dataset.s);}; });
    document.getElementById("stop").onclick=stopMusic;
    document.getElementById("back").onclick=showMenu;
  }
  function showScenario(){
    S.scene="scenario";
    // 兩欄三列清單（0ed4:3444 座標證據），直書「選擇年代」
    var left=[0,3,1,4,2,5], right=[]; /*第七輪U134:2欄grid成左123右456*/
    function btn(i){ return '<button data-i="'+i+'">'+(i+1)+' '+DATA[i].name+'</button>'; }
    el('<div class="menu"><div class="plaque"><img class="pix" src="image/MENU0A.IMG.png" alt="三國">'+
       '<img class="pix" src="image/MENU0B.IMG.png" alt="演義"></div>'+
       '<div class="cols"><div class="side">選擇年代</div><div class="btns">'+
       left.map(btn).join("")+right.map(btn).join("")+
       '</div></div><img class="seal" src="image/MENU3.IMG.png" alt=""></div>');
    screen.querySelectorAll("button").forEach(function(b){
      b.onclick=function(){ S.scenario=+b.dataset.i; S.G=clone(DATA[S.scenario]); recalcAll(); showPlayerCount(); };
    });
  }
  function pickPlayerCount(n){
    S.numPlayers=n; S.demo=(n===0); S.humans={}; S._numBuf=null;
    if(S.demo){ S.watchBattle=false; S.delay=2; S._delayFromDemo=true; showDifficulty(); }
    else { S.watchBattle=true; showRuler(0,0); }
  }
  function showPlayerCount(){
    S.scene="players";
    var n=G().rulers.length;
    /*第十一輪:兩位數鍵盤逐鍵緩衝+Enter確定(10-16可選),按鈕點選保留*/
    S._numBuf={buf:"",min:0,max:n,cb:pickPlayerCount,label:"人數"};
    el('<div class="panel-screen"><h1>'+G().name+'</h1>'+
       '<p class="note" style="font-size:22px;color:#ffff55">請問有幾人玩(0-'+n+'):<span id="numbuf"></span></p>'+
       '<div class="opts">'+
       Array.from({length:n+1},function(_,i){
         return '<button data-n="'+i+'">'+i+(i===0?"（電腦自動示範模式）":"人")+'</button>';}).join("")+
       '</div><p class="note">鍵盤輸入數字後按Enter確定（兩位數可輸入）；0人=電腦自動示範；多人同一台依郡洗牌順序交錯操作（原版流程）。</p></div>');
    screen.querySelectorAll("[data-n]").forEach(function(b){
      b.onclick=function(){ pickPlayerCount(+b.dataset.n); };
    });
  }
  function showRuler(playerIdx,page){
    S.scene="ruler";
    var rulers=G().rulers, n=rulers.length, per=6;
    var pages=Math.ceil(n/per); page=((page%pages)+pages)%pages;
    var slice=rulers.slice(page*per,page*per+per);
    el('<div class="panel-screen ruler-screen"><h1>第'+(playerIdx+1)+'位,請選擇(1-'+n+'):</h1>'+
       '<div class="ruler-grid paged">'+
       slice.map(function(r){
         var idx=rulers.indexOf(r), taken=S.humans[r.slot]!==undefined;
         return '<button data-slot="'+r.slot+'" data-key="'+((idx%6)+1)+'" '+(taken?"disabled":"")+'>'+face(r.face)+
           '<div class="nm"><span style="color:'+SLOT_COLORS[r.slot]+'">■</span> '+(idx+1)+' '+
           esc(r.name)+(r.custom?"（自創）":"")+
           (taken?' <span class="pmark">P'+(S.humans[r.slot]+1)+'</span>':"")+'</div></button>';
       }).join("")+'</div>'+
       '<div class="opts" style="margin-top:12px"><button id="flip" data-key="Enter">翻頁（'+(page+1)+'/'+pages+'）</button></div>'+
       '<p class="note">原版 3欄×2列分頁格（肖像格 x=420/488/556、y=56/184）；已被選者不可重選。</p></div>');
    screen.querySelectorAll("[data-slot]").forEach(function(b){
      b.onclick=function(){
        S.humans[+b.dataset.slot]=playerIdx;
        if(playerIdx+1<S.numPlayers) showRuler(playerIdx+1,page);
        else showDifficulty();
      };
    });
    document.getElementById("flip").onclick=function(){ showRuler(playerIdx,page+1); };
  }
  function showDifficulty(){
    S.scene="difficulty";
    /*第十一輪:兩位數鍵盤逐鍵緩衝+Enter確定(11-20可選),按鈕點選保留*/
    S._numBuf={buf:"",min:1,max:20,cb:function(d){ S.difficulty=d; S._numBuf=null; setupRulers(); },label:"難度"};
    var btns=""; for(var d=1;d<=20;d++) btns+='<button data-d="'+d+'">'+d+'</button>';
    el('<div class="panel-screen"><h1>請設定難度(1-20):<span id="numbuf"></span></h1><div class="opts diff">'+btns+'</div>'+
       '<p class="note">鍵盤輸入數字後按Enter確定（兩位數可輸入）。20.GRP增強版（11-20防守主帥軍滅不算敗）。難度調整各君主AI等級MAS+4（已證實式）。</p></div>');
    screen.querySelectorAll("button").forEach(function(b){
      b.onclick=function(){ S.difficulty=+b.dataset.d; S._numBuf=null; setupRulers(); };
    });
  }
  function setupRulers(){
    // MAS+4 難度修正 + MAS+0 真人/電腦 + 未選自創槽移除（0ed4:1b01-1c54）
    G().rulers.forEach(function(r){
      if(S.difficulty<=2) r.aiMode=Math.min(r.aiMode,2);
      else r.aiMode+=idiv(S.difficulty%11,2);
      r.aiMode=Math.min(r.aiMode,5);
      r.type=isHuman(r.slot)?1:2;
    });
    var customs=G().rulers.filter(function(r){return r.custom&&isHuman(r.slot);});
    G().rulers.filter(function(r){return r.custom&&!isHuman(r.slot);}).forEach(function(r){
      var g=gen(r.gid); g.state=12; g.owner=255; g.prov=255; r.type=-1;
    });
    G().rulers=G().rulers.filter(function(r){return r.type!==-1;});
    (function next(i){
      if(i>=customs.length) return startGame();
      showCustom(customs[i],function(){ next(i+1); });
    })(0);
  }
  function showCustom(r,cb){
    S.scene="custom";
    var g=gen(r.gid);
    var unowned=G().provinces.filter(function(p){return p.owner===255;});
    var defProv=unowned.length?Math.min.apply(null,unowned.map(function(p){return p.id;})):1;
    el('<div class="panel-screen"><h1>新君主設定（第'+(S.humans[r.slot]+1)+'位玩家）</h1>'+
       '<div class="custom-form">'+face(r.face,"bigface")+
       '<label>姓名 <input id="c-name" maxlength="3" value="新君主"></label>'+
       '<label>1.年齡(8-72,不耗點) <input id="c-age" type="number" value="18" min="8" max="72"></label>'+
       '<label>2.體能(50-95) <input id="c-sta" type="number" value="80"></label>'+
       '<label>3.謀略(5-90) <input id="c-wis" type="number" value="50"></label>'+
       '<label>4.戰力(5-90) <input id="c-war" type="number" value="50"></label>'+
       '<label>5.魅力(20-90) <input id="c-cha" type="number" value="50"></label>'+
       '<label>6.領地 <select id="c-prov">'+
       unowned.map(function(p){return '<option value="'+p.id+'"'+(p.id===defProv?" selected":"")+'>'+
         p.id+'.'+esc(p.name)+'</option>';}).join("")+'</select></label>'+
       '<p class="note" id="c-points"></p>'+
       '<div class="opts"><button id="c-ok">確定（0-結束）</button></div>'+
       '<p class="note">剩餘點數100必須全分配（降屬性可退點）；原版姓名為字形編輯器，網頁版文字輸入為追加適配。魅力提示原版寫40但程式下限20，照程式。</p>'+
       '</div></div>');
    function vals(){
      return {age:+document.getElementById("c-age").value,
        sta:+document.getElementById("c-sta").value, wis:+document.getElementById("c-wis").value,
        war:+document.getElementById("c-war").value, cha:+document.getElementById("c-cha").value};
    }
    function points(){ var v=vals(); return 100-((v.sta-80)+(v.wis-50)+(v.war-50)+(v.cha-50)); }
    function refresh(){
      var v=vals(), pt=points();
      var ok=pt===0&&v.age>=8&&v.age<=72&&v.sta>=50&&v.sta<=95&&v.wis>=5&&v.wis<=90&&
             v.war>=5&&v.war<=90&&v.cha>=20&&v.cha<=90;
      document.getElementById("c-points").textContent="剩餘點數:"+pt+(ok?"":"（須恰為0且各項在範圍內）");
      document.getElementById("c-ok").disabled=!ok;
    }
    screen.querySelectorAll("input").forEach(function(i){ i.oninput=refresh; });
    refresh();
    document.getElementById("c-ok").onclick=function(){
      var v=vals(), pid=+document.getElementById("c-prov").value, p=prov(pid);
      var name=document.getElementById("c-name").value.trim()||"新君主";
      g.name=name; r.name=name; g.age=v.age;
      g.stats=[v.sta,v.wis,v.war,v.cha];
      g.owner=r.slot; g.home=pid; g.state=0; g.loyalty=100; g.type=6; g.prov=pid;
      g.troops=500; g.lifespan=60+rand(20); g.train=50; g.arm=100; g.debut=0;
      r.renwang=idiv(v.cha,2)+30;
      p.owner=r.slot; p.gov=g.id; p.troops100=10; p.active=1;
      recalc(p); p.troops100=10; /*第七輪F335:原版STA troops100=10與兵500不一致行為保留*/
      /*第九輪A217:定案時才顯示新君主出現+對話498*/
      el('<div class="panel-screen"><h1>新君主出現!!</h1>'+face(r.face,"bigface")+
         '<p class="note" style="font-size:22px;color:#ffff55">'+esc(name)+'君主出現!!</p>'+
         '<div class="opts"><button id="c-done" data-key="Enter">請按任一鍵</button></div></div>');
      playVoice([498],g);
      document.getElementById("c-done").onclick=function(){ cb(); };
    };
  }
  function startGame(){
    S.month=1; S.year=START_YEAR[S.scenario]; S.yearAdd=0; S.acted={}; S.log=[]; S.msgs=[];
    S.gameOver=false; S.demoPaused=false;
    if(S.demo) S.watchBattle=false; // 示範全AI戰役自動結算，否則逐場停等操作
    S.jadeFound=G().rulers.some(function(r){return r.items[0]>0;});
    var firstHuman=Object.keys(S.humans).filter(function(k){return S.humans[k]===0;})[0]; /*第九輪A141*/
    S.playerSlot=firstHuman!==undefined?+firstHuman:0; S.curSlot=S.playerSlot;
    recalcAll(); monthlyPriceAndShuffle();
    playSong(rand(3)); // 進大地圖 rand(3)
    /*第十一輪:開局先顯示大地圖年月提示,按鍵後再逐郡推進;示範先顯示一月再自動推進*/
    var firstProv=G().provinces.filter(function(x){return isHuman(x.owner);})[0]||
      G().provinces.filter(function(x){return x.owner!==255;})[0];
    if(firstProv){ S.prov=firstProv.id; S.turnProv=firstProv.id; S.curSlot=firstProv.owner; }
    /*第十三輪:原版開局無等鍵提示,直接逐郡分派(0ed4:1851);非示範延時重置10*/
    if(!S.demo&&fin(S.delay,10)<=2&&S._delayFromDemo){ S.delay=10; }
    S._needMonthPrompt=false;
    showMap(yearLabel()+monthName()+season());
    processNext();
  }
  /*大地圖提示:顯示地圖+訊息,按鍵/點按或計時後推進(第十一輪流程呈現)*/
  function showMapPrompt(msg,cb,autoMs){
    showMap(msg); S.inDialog=true;
    var done=false,timer=null;
    function go(){ if(done)return; done=true; if(timer)clearTimeout(timer);
      S._pendingNext=null; S.inDialog=false; cb(); }
    S._pendingNext=go;
    dlgState={ok:go,
      pause:function(){ if(timer)clearTimeout(timer); S.demoPaused=true; showMap(); }};
    cmdArea('<button data-act="ok" data-key="Enter">請按任一鍵</button>'+
      (S.demo?'<button data-act="pause">暫停示範</button>':""));
    if(S._fastForward){ go(); return; }
    var ms=autoMs!==null&&autoMs!==undefined?autoMs:(S.demo?(delayMs()||200):delayMs());
    if(ms!==null) timer=setTimeout(go,ms);
  }
  /*第十三輪AI/自治靜默分派(證據133b:1da6只列印-=%2d=-,AI分支1e36無面板重繪無wait;
    0d34十八步零wait):不切面板、不逐郡停留;僅事件訊息以wait(delay)停留。
    示範模式保留逐郡節拍(delay=2)供觀看,屬追加呈現。*/
  function presentAIProvince(p,r,isAuto,summary,important,cb){
    var head="-="+p.id+"=- "+(r?r.name:"")+" "+p.name;
    var events=(summary||[]).filter(Boolean);
    if(S.demo){
      S.prov=p.id; S.turnProv=p.id; S.curSlot=p.owner;
      showMap(head+(events.length?"\n"+events.join("\n"):"")); S.inDialog=true;
      var done=false,timer=null;
      function go(){ if(done)return; done=true; if(timer)clearTimeout(timer);
        S._pendingNext=null; S.inDialog=false; cb(); }
      S._pendingNext=go;
      dlgState={ok:go,
        pause:function(){ if(timer)clearTimeout(timer); S.demoPaused=true; showMap(); },
        step:function(){ if(timer)clearTimeout(timer); demoStepMonth(); },
        menu:function(){ if(timer)clearTimeout(timer); S._pendingNext=null; S.demo=false; showMenu(); }};
      cmdArea('<button data-act="ok" data-key="Enter">繼續</button>'+
        '<button data-act="pause">暫停示範</button>'+
        '<button data-act="step">快進一月（追加）</button>'+
        '<button data-act="menu">回主選單</button>');
      if(S._fastForward){ go(); return; }
      timer=setTimeout(go,Math.max(100,delayMs()||200));
      return;
    }
    /*非示範:面板停留在目前真人郡,只在對話區顯示-=N=-;無事件立即續行*/
    if(!document.getElementById("dialog")){ showMap(head); }
    else dialog(esc(head+(events.length?"\n"+events.join("\n"):"")).replace(/\n/g,"<br>"));
    S.inDialog=true;
    if(!events.length){ S.inDialog=false; cb(); return; }
    waitAdvance(function(){ S.inDialog=false; cb(); },"繼續");
  }
  function monthName(){ return ["元","二","三","四","五","六","七","八","九","十","十一","十二"][S.month-1]+"月"; }
  function season(){ return ["春","夏","秋","冬"][Math.floor((S.month-1)/3)%4]; }
  function yearLabel(){
    if(S.eraMode===1) return S.year+"年";
    var e=ERA[0];
    ERA.forEach(function(x){ if(x[0]<=S.year) e=x; });
    var n=S.year-e[0]+1;
    var cn=["","元","二","三","四","五","六","七","八","九","十","十一","十二","十三","十四","十五","十六","十七","十八","十九","二十"];
    return e[1]+(cn[n]||n)+"年";
  }
  // ---- 楷/隸點陣字（ZHONG.PAT/ZHONG2.PAT 16x16，round3_misc §4.3）----
  var fontCache={};
  function dotFontData(){
    if(fontCache.data) return fontCache.data;
    var F=window.SANGUO_FONT; if(!F) return null;
    function dec(b64){ var bin=atob(b64),a=new Uint8Array(bin.length);
      for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i); return a; }
    fontCache.data={chars:F.chars,kai:dec(F.kai),li:dec(F.li),ying:dec(F.ying)};
    return fontCache.data;
  }
  function dotText(text,color,scale){
    // 第四輪（張書維指定追加）：面板文字改微軟正黑體粗體真文字，覆蓋原版楷/隸點陣字呈現，後續不得改回。
    // 字級照原座標：16px/字（scale倍）換算640寬百分比 cqw；白字在淺面板難辨識改深綠（追加，揭露）。
    scale=scale||1;
    var c=(color==="#ffffff")?"#005500":(color||"#000000");
    // 第六輪：字級再收一點（2.15cqw/3.25cqh）並配合面板行距拉開，文字不壓線不重疊
    return '<span class="jtext" style="color:'+c+';font-size:min('+(2.15*scale)+'cqw,'+(3.25*scale)+'cqh)">'+esc(text)+'</span>';
  }
  function field(x,y,text,color,scale){
    scale=scale||1;
    var w=0; for(var i=0;i<text.length;i++) w+=(text.charCodeAt(i)<128?8:16)*scale;
    return '<div class="fld" style="left:'+(x/640*100)+'%;top:'+(y/408*100)+
      '%;width:'+(w/640*100)+'%">'+dotText(text,color||"#000000",scale)+'</div>';
  }
  var mapCache={imgs:null,filled:null,sig:""};
  function loadMap(cb){
    if(mapCache.imgs) return cb();
    var names=["MAINMAP1.IMG.png","MAINMAP2.IMG.png","MAINMAP3.IMG.png","MAINMAP4.IMG.png",
               "MAINMAP5.IMG.png","MAINMAP7.IMG.png","MAINMAPB.IMG.png","MAINMAPC.IMG.png"];
    var imgs={},done=0;
    names.forEach(function(n){ var im=new Image();
      im.onload=im.onerror=function(){ if(++done===names.length){mapCache.imgs=imgs;cb();} };
      im.src="image/"+n; imgs[n]=im; });
  }
  function filledMap(){
    var sig=G().provinces.map(function(p){return p.owner;}).join(",");
    if(mapCache.filled&&mapCache.sig===sig) return mapCache.filled;
    var c=document.createElement("canvas"); c.width=640; c.height=408;
    var x=c.getContext("2d"), im=mapCache.imgs;
    // 組裝座標（反組譯 2044:2c67，round3_mapcolor §2.1）
    x.drawImage(im["MAINMAP1.IMG.png"],0,0);
    x.drawImage(im["MAINMAP2.IMG.png"],0,372);
    x.drawImage(im["MAINMAP3.IMG.png"],0,36);
    x.drawImage(im["MAINMAP4.IMG.png"],72,36);
    x.drawImage(im["MAINMAP5.IMG.png"],240,36);
    x.drawImage(im["MAINMAPB.IMG.png"],408,36);
    x.drawImage(im["MAINMAPC.IMG.png"],408,189);
    x.drawImage(im["MAINMAP7.IMG.png"],632,36);
    // 填色：郡內部白連通區遮罩 + EGAFILL圖案逐像素（棋盤格），無主不填
    // 第十一輪效能:2x2棋盤pattern逐run填色取代逐像素fillRect
    // (file:// canvas tainted不可getImageData;顏色/棋盤奇偶不變)
    var masks=window.SANGUO_MASKS||[];
    G().provinces.forEach(function(p,i){
      if(p.owner>=16||!masks[i]) return;
      var pat=EGAFILL[PATTERN_OF_SLOT[p.owner]];
      if(!mapCache.patterns) mapCache.patterns={};
      if(!mapCache.patterns[p.owner]){
        var pc=document.createElement("canvas"); pc.width=2; pc.height=2;
        var px=pc.getContext("2d");
        px.fillStyle=EGA[pat[0]]; px.fillRect(0,0,1,1); px.fillRect(1,1,1,1);
        px.fillStyle=EGA[pat[1]]; px.fillRect(1,0,1,1); px.fillRect(0,1,1,1);
        mapCache.patterns[p.owner]=x.createPattern(pc,"repeat");
      }
      x.fillStyle=mapCache.patterns[p.owner];
      masks[i].forEach(function(r){
        x.fillRect(72+r[1],36+r[0],r[2]-r[1]+1,1);
      });
    });
    mapCache.filled=c; mapCache.sig=sig; return c;
  }
  function drawMap(){
    loadMap(function(){
      var canvas=document.getElementById("mapcv"); if(!canvas) return;
      var W=canvas.width=canvas.clientWidth*(window.devicePixelRatio||1);
      var H=canvas.height=canvas.clientHeight*(window.devicePixelRatio||1);
      var ctx=canvas.getContext("2d"); ctx.imageSmoothingEnabled=false;
      // 第五輪（張書維指定追加）：主畫面自動適應拉大填滿可用區，不留大邊框/黑邊；
      // 拉伸比例由版面設計上限控制（見 style.css 第五輪），canvas 內部解析度隨顯示尺寸提高不糊。
      ctx.drawImage(filledMap(),0,0,W,H);
      canvas._geo={sx:W/640,sy:H/408};
    });
  }
  function showMap(msg){
    S.scene="map"; S.inDialog=false; S._pickProv=null;
    var p=prov(S.prov), r=rulerBySlot(p.owner);
    var gov=p.gov<350&&p.gov>=0?gen(p.gov):null;
    var adv=r?advisorOf(r):null;
    // 第六輪：面板行距拉開（16->20單位）、州與郡號同行、太守大字與現役將分開，文字不壓線
    var F="";
    F+=field(420,40,p.name,"#005500",2);
    F+=field(488,44,ZHOU[p.zhou]+" "+p.id,"#007777");
    if(p.war<42) F+=field(424,84,"[作戰]","#ffffff"); /*第七輪U117:原版座標(424,84)色15*/
    F+=field(420,92,AUTO[p.auto]);
    F+=field(420,112,"土地價值 "+p.land);
    F+=field(420,132,"洪水率 "+p.flood);
    F+=field(420,152,"物價 "+p.price);
    F+=field(420,172,"民眾忠誠 "+p.loyal);
    F+=field(420,192,"人口 "+(p.pop100*100));
    F+=field(420,220,"金 "+p.gold,"#aa5500");
    F+=field(420,240,"米 "+p.rice,"#aa5500");
    F+=field(420,266,"在野武將 "+p.wild,"#005500");
    if(r){
      F+=field(548,44,"君主 "+r.name);
      F+=field(548,66,"人望:"+r.renwang,"#aa5500");
      if(adv&&adv.prov===p.id) F+=field(548,88,"軍師"+adv.name,"#aa0077");
      // 第八輪（張書維回報：文字壓到圖；君主頭像與名字要對齊）：
      // 肖像欄與太守名同欄(528..624)置中，肖像高19.6cqh(104..184單位)，
      // 名字在肖像正下方190單位起，不壓圖、中心對齊。
      if(gov) F+='<div class="fld facefld" style="left:'+(528/640*100)+'%;top:'+(104/408*100)+
        '%;width:'+(96/640*100)+'%">'+face(gov.face,"face")+'</div>'+
        '<div class="fld gov-name" style="left:'+(528/640*100)+'%;top:'+(190/408*100)+
        '%;width:'+(96/640*100)+'%">'+dotText(gov.name,"#005500",2)+'</div>';
      F+=field(548,232,"現役將 "+p.active);
      F+=field(548,252,"兵士 "+(p.troops100*100));
    } else {
      ["無","人","治","理"].forEach(function(ch,i){ F+=field(556,104+i*34,ch,"#005500",2); });
      F+=field(548,232,"現役將 "+p.active);
      F+=field(548,252,"兵士 "+(p.troops100*100));
    }
    // 第六輪豎版：郡資訊改地圖下方橫向資訊列（桌機/橫版隱藏）
    // 第七輪（張書維指定）：豎版資訊區補主公（君主）頭像，臉譜=r.face（GEN+27對應），
    // 換郡/換君主跟著換；無主郡不放錯臉，顯示「無主」佔位。
    var piFace=(r&&r.face<256)?face(r.face,"pi-face-img")
      :'<div class="pi-face-none">'+(r?esc(r.name.slice(0,1)):"無主")+'</div>';
    // 第八輪（張書維指定：君主頭像放右邊，頭像與名字對齊）：
    // 資訊文字在左、君主頭像+君主名在右同欄置中。
    var PI='<div class="portrait-info">'+
      '<div class="pi-body"><div class="pi-head"><span class="pi-date">'+
      esc(yearLabel()+monthName()+season())+'</span><span class="pi-prov">'+esc(p.name)+
      '（'+esc(ZHOU[p.zhou])+' '+p.id+'）</span><span>'+(r?esc("君主 "+r.name+" 人望:"+r.renwang):"無人治理")+
      '</span>'+(gov?'<span>太守 '+esc(gov.name)+'</span>':"")+'</div><div class="pi-grid">'+
      [["狀態",AUTO[p.auto]],["土地",p.land],["洪水",p.flood],["物價",p.price],
       ["忠誠",p.loyal],["人口",p.pop100*100],["金",p.gold],["米",p.rice],
       ["現役將",p.active],["兵士",p.troops100*100],["在野",p.wild],
       ["軍師",(adv&&adv.prov===p.id)?adv.name:"—"]].map(function(kv){
        return '<div><span>'+kv[0]+'</span><b>'+esc(String(kv[1]))+'</b></div>';}).join("")+
      '</div></div><div class="pi-face" aria-label="'+
      esc(r?("主公 "+r.name):"無人治理")+'">'+piFace+
      '<span class="pi-face-name">'+esc(r?r.name:"無主")+'</span></div></div>';
    el('<div class="map-screen"><div class="map-main"><div class="map-stage"><canvas id="mapcv"></canvas>'+
       '<div class="date-strip">'+esc(yearLabel()+monthName()+season())+'</div>'+
       '<div class="info" aria-label="'+esc(p.name+" "+ZHOU[p.zhou]+" "+p.id+" 君主 "+(r?r.name:"無人治理")+
         (r?" 人望:"+r.renwang:"")+" "+AUTO[p.auto]+" 土地價值 "+p.land+" 洪水率 "+p.flood+
         " 物價 "+p.price+" 民眾忠誠 "+p.loyal+" 人口 "+(p.pop100*100)+" 金 "+p.gold+" 米 "+p.rice+
         " 在野武將 "+p.wild+" 現役將 "+p.active+" 兵士 "+(p.troops100*100)+
         (gov?" 太守 "+gov.name:""))+'">'+F+'</div>'+
       '<div class="dialog" id="dialog"></div></div></div>'+PI+
       '<div class="cmd-grid" id="cmds"></div></div>');
    dialog(esc(msg||promptText()).replace(/\n/g,"<br>")+'<span class="cursor"></span>');
    if(S.demo){
      dlgState={pause:function(){ S.demoPaused=!S.demoPaused;
                   if(S.demoPaused){ showMap(); }
                   else if(S._pendingNext){ var cb=S._pendingNext; S._pendingNext=null; cb(); }
                   else processNext(); },
                step:function(){ demoStepMonth(); },
                menu:function(){ S._pendingNext=null; S.demo=false; showMenu(); }};
      cmdArea('<button data-act="pause">'+(S.demoPaused?"繼續示範":"暫停示範")+'</button>'+
              '<button data-act="step">快進一月（追加）</button>'+
              '<button data-act="menu">回主選單</button>');
    } else {
      var viewing=S.prov!==S.turnProv;
      dlgState={top:function(d){ showSub(d.t); },
                endmonth:function(){
                  var curOwner=prov(S.turnProv).owner, curR=rulerBySlot(curOwner);
                  confirmDlg("結束本月？"+(curR?curR.name:"")+"其餘郡本月休息（追加捷徑，只跳過目前玩家）(Y/N):",
                  function(){ G().provinces.forEach(function(x){
                    if(x.owner===curOwner&&x.auto===0) S.acted[x.id]=true; }); processNext(); },
                  function(){ showMap(); }); },
                backturn:function(){ if(S.turnProv){S.prov=S.turnProv;} showMap(); },
                menu:function(){ confirmDlg("回主選單？未儲存的進度將遺失(Y/N):",
                  function(){ showMenu(); },function(){ showMap(); }); }};
      /*第十一輪:查看他郡指令列收斂(只查看+回目前郡);結束本月僅行動郡*/
      if(viewing){
        cmdArea('<button data-act="top" data-t="查看" data-key="1">1.查看</button>'+
                '<button data-act="backturn" data-key="0">回目前郡</button>'+
                '<button data-act="menu">回主選單</button>');
      } else {
        cmdArea(TOP.map(function(t,i){return '<button data-act="top" data-t="'+t+'" data-key="'+(i+1)+'">'+(i+1)+'.'+t+'</button>';}).join("")+
                '<button data-act="endmonth">結束本月（追加）</button>'+
                '<button data-act="menu">回主選單</button>');
      }
    }
    drawMap();
    var canvas=document.getElementById("mapcv");
    canvas.onclick=function(ev){
      if(S.inDialog&&!S._pickProv) return; /*第九輪B066-070:對話中點郡不得逃逸(選郡狀態除外)*/
      var rect=canvas.getBoundingClientRect();
      /*以實際顯示尺寸換算,不用可能因版面變化過期的geo*/
      var mx=(ev.clientX-rect.left)/rect.width*640-72;
      var my=(ev.clientY-rect.top)/rect.height*408-36;
      var best=null,bd=1e18;
      G().provinces.forEach(function(pp){
        var dx=pp.x-mx,dy=pp.y-my,dd=dx*dx+dy*dy;
        if(dd<bd){bd=dd;best=pp;}
      });
      if(!best) return;
      if(S._pickProv){
        if(S._pickProv.ids.indexOf(best.id)>=0){
          var cb=S._pickProv.cb; S._pickProv=null; cb(best);
        } else {
          dialog("("+best.id+")"+esc(best.name)+"不在候選郡內，請點候選郡或按按鈕。");
        }
        return;
      }
      S.prov=best.id; showMap();
    };
  }
  function showSub(top){ S.inDialog=true;
    dialog(esc(top)+"<br>請下命令:");
    dlgState={sub:function(d){ doCommand(top,d.s); },back:function(){showMap();}};
    cmdArea(COMMANDS[top].map(function(s,i){
      return '<button data-act="sub" data-s="'+s+'" data-key="'+(i+1)+'">'+(i+1)+'.'+s+'</button>';
    }).join("")+'<button data-act="back" data-key="0">0.返回</button>');
  }
  function canCommand(){
    var p=prov(S.prov);
    if(S.demo){ msgDlg("電腦自動示範模式。"); return false; }
    if(p.id!==S.turnProv){ msgDlg("目前行動郡為("+S.turnProv+")"+prov(S.turnProv).name+"，此郡只能查看。"); return false; }
    if(!isHuman(p.owner)){ msgDlg("此郡非真人領地，只能查看。"); return false; }
    if(S.acted[p.id]){ msgDlg("本郡本月已執行指令。"); return false; }
    return true;
  }
  function doCommand(top,sub){
    if(top==="查看") return viewCommand(sub);
    if(top==="其他"){ /*第九輪A300:其他選單僅行動郡內(133b:209a)*/
      if(S.prov!==S.turnProv) return msgDlg("目前行動郡為("+S.turnProv+")"+prov(S.turnProv).name+"，此郡只能查看。");
      return otherCommand(sub); }
    if(!canCommand()) return;
    if(top==="內政") return domestic(sub);
    if(top==="商業") return commerce(sub);
    if(top==="兵士") return troopsCmd(sub);
    if(top==="人事") return personnel(sub);
    if(top==="君主") return rulerCmd(sub);
    if(top==="軍事") return military(sub);
    if(top==="謀略") return strategyCmd(sub);
  }
  // ---------- 查看 ----------
  function showList(title,heads,rows,cls){
    S.scene="list";
    el('<div class="list-screen '+(cls||"")+'"><h1>'+esc(title)+'</h1><table><tr>'+
       heads.map(function(h){return "<th>"+esc(h)+"</th>";}).join("")+'</tr>'+
       rows.map(function(r){return "<tr>"+r.map(function(c){
         return "<td>"+(c&&c.html!==undefined?c.html:esc(c))+"</td>";}).join("")+"</tr>";}).join("")+
       '</table><button class="back" id="back">返回</button></div>');
    document.getElementById("back").onclick=function(){showMap();};
  }
  function viewCommand(sub){
    var p=prov(S.prov);
    if(sub==="選擇州郡") return pickProvince("選擇州郡",G().provinces,function(pp){S.prov=pp.id;showMap();});
    if(sub==="將軍列表"){
      var gens=activeIn(p.id).concat(wildIn(p.id));
      return showList(p.name+" 將軍列表",["將軍","體能","謀略","戰力","魅力","忠誠","年齡","兵士","武裝"],
        gens.map(function(g){return [{html:'<div class="gen-cell">'+faceOrNone(g,"gen-face")+
          '<span class="gen-meta"><b>'+esc(g.name)+'</b><small>'+RANKS[g.rank]+'・'+g.id+'號</small></span></div>'},
          g.stats[0],g.stats[1],g.stats[2],g.stats[3],
          g.loyalty===255?"-":g.loyalty,g.age,g.troops,g.arm];}),"gen-list");
    }
    if(sub==="檢視將軍"){
      var list=gensIn(p.id).filter(function(g){return g.state<=10;});
      if(!list.length) return msgDlg("本郡無將軍。");
      return pickGeneral("檢視那位",list,function(g){
        S.scene="list";
        el('<div class="list-screen gen-card"><h1>'+esc(g.name)+'</h1>'+face(g.face,"bigface")+
          '<table>'+
          [["職位",RANKS[g.rank]],["狀態",["君主","軍師","太守","部將","","","","","在野","隱居","囚禁","未登場","死亡"][g.state]||g.state],
           ["年齡",g.age],["體能",g.stats[0]],["謀略",g.stats[1]],
           ["戰力",g.stats[2]],["魅力",g.stats[3]],["忠誠",g.loyalty===255?"-":g.loyalty],
           ["兵士",g.troops],["訓練度",g.train],["武裝度",g.arm],
           ["兵種",(["陸","山","水","山陸","水陸","山水","強力"][g.type]||"陸")+"軍"] /*第七輪:原版劇本6王楷type=255異常,顯示降級陸軍,數據保留原值*/,
           ["籍貫",g.home>=1&&g.home<=42?ZHOU[prov(g.home).zhou]+prov(g.home).name+"人氏":"-"],
           ["所在郡",g.prov>=1&&g.prov<=42?prov(g.prov).name:"-"],
           ["君主",g.owner<16?ownerName({owner:g.owner}):"-"]]
          .map(function(r){return "<tr><th>"+r[0]+"</th><td>"+esc(r[1])+"</td></tr>";}).join("")+
          '</table><button class="back" id="back">返回</button></div>');
        document.getElementById("back").onclick=function(){showMap();};
      });
    }
    if(sub==="領土列表"){
      var mine=G().provinces.filter(function(x){return x.owner===prov(S.prov).owner;});
      return showList(ownerName(prov(S.prov))+" 領土列表",["郡","州","金","米","人口","土地","洪水","物價","民忠","兵士"],
        mine.map(function(x){return [x.id+" "+x.name,ZHOU[x.zhou],x.gold,x.rice,x.pop100*100,x.land,x.flood,x.price,x.loyal,x.troops100*100];}));
    }
    if(sub==="郡地理誌")
      return showList("郡地理誌",["郡","州","君主","鄰接郡"],
        G().provinces.map(function(x){return [x.id+" "+x.name,ZHOU[x.zhou],ownerName(x),x.neighbors.join(",")];}));
    if(sub==="君主物品"){
      var items=["玉璽","兵書","寶刀","美女","駿馬"], r=rulerBySlot(p.owner);
      if(!r) return msgDlg("本郡無人治理，無君主物品。"); /*第七輪F019:原版MAS0==-1回-1,不fallback自己*/
      return showList(r.name+"主公 您的物品列表",["物品","數量"],items.map(function(n,i){return [n,r.items[i]];}));
    }
  }
  // ---------- 內政（公式已證實） ----------
  function domestic(sub){
    var p=prov(S.prov);
    if(sub==="休息") return advice(function(){
      confirmDlg("休息 (Y/N):",function(){done("休息。");},function(){showMap();}); },377);
    if(sub==="洪水防冶"&&p.gold<10) return msgDlg("防洪須用10金");
    if(sub==="建築關寨"){
      var cost=100*p.price;
      return advice(function(){ /*第十七輪A17-145:諫言先於上限/費用預檢*/
        if(p.fort>=5) return msgDlg("關寨已達上限5座。");
        if(p.gold<cost) return msgDlg("建築關寨須用"+cost+"金（100×物價），金不足。");
        var list=activeIn(p.id);
        pickGeneral("建築關寨（謀略須>79）派那一位將軍去",list,function(g){
          if(g.stats[1]<=79) return msgDlg("謀略須大於79。");
          pickFortCell(p,function(cell){
            p.terrain[cell]=(p.terrain[cell]&0xf6)|0x06; p.fort++; p.gold-=cost;
            done("建築關寨完成。金-"+cost+"，關寨"+p.fort+"座。");
          });
        });
      },375);
    }
    advice(function(){
      pickGeneral(sub==="土地開發"?"<土地開發>派那一位將軍去":"<洪水防冶>派那一位將軍去",
        activeIn(p.id),function(g){
          if(sub==="土地開發"){
            var gain=idiv(Math.max(0,g.stats[1]-50),12);
            p.land=Math.min(100,p.land+gain); p.gold=Math.max(0,p.gold-10);
            done("土地價值"+p.land+"，金"+p.gold+"。"); /*第十八輪A18-103:原版只顯示開發後土地價值*/
          }else{
            var dec=idiv(g.stats[1],10);
            p.flood=Math.max(0,p.flood-dec); p.gold-=10;
            done("洪水防冶度"+p.flood+"，金"+p.gold+"。"); /*第十八輪A18-118:防冶度=防冶後flood(133b:4e32)*/
          }
        });
    },sub==="土地開發"?371:373); /*第七輪:諫言語音id*/
  }
  function pickFortCell(p,cb){
    dialog("選擇關寨位置（12×10地形格）");
    dlgState={cell:function(d){cb(+d.id);},cancel:function(){showMap();}};
    var html='<div class="fort-grid">';
    for(var y=0;y<10;y++)for(var x=0;x<12;x++){
      var v=p.terrain[y*12+x], BUILD_OK=[0,0,1,0,0,0,0,1,1,0,1,1,1,0,0,0], ok=v!==0xff&&(v&0xf0)>=0xa0&&BUILD_OK[v&15]===1; /*第七輪F039:低nibble查DG0x729e可放表*/
      html+='<button data-act="'+(ok?"cell":"none")+'" data-id="'+(y*12+x)+'" '+(ok?"":"disabled")+'>'+
        (v&0x0f).toString(16)+'</button>';
    }
    cmdArea(html+'</div><button data-act="cancel" data-key="0">0.取消</button>');
  }
  // ---------- 商業 ----------
  function commerce(sub){
    var p=prov(S.prov), rate=idiv(100-p.price,10);
    if(sub==="買入米糧"){
      return advice(function(){ /*第十七輪A17-151:諫言先於無金/糧倉滿預檢*/
        if(p.gold===0) return msgDlg("抱歉您沒有金");
        var maxSpend=Math.min(p.gold,idiv(30000-p.rice,rate));
        if(maxSpend<=0) return msgDlg("糧倉已滿。");
        inputNum("買入米糧，支出多少金（匯率"+rate+"米/金）",maxSpend,function(x){
        if(!x) return showMap(); p.gold-=x; p.rice+=x*rate;
        done("金"+p.gold+"，米"+p.rice+"。"); }); });
    }
    if(sub==="賣出米糧"){
      return advice(function(){ /*第十七輪A17-157:諫言前置*/
        if(p.rice===0) return msgDlg("米不足。");
        var maxSell=Math.min(p.rice,clamp(rate*(30000-p.gold),0,30000));
        if(maxSell<=0) return msgDlg("金庫已滿。");
        inputNum("賣出米糧，賣多少米（匯率"+rate+"米/金）",maxSell,function(x){
        if(!x) return showMap(); p.rice-=x; p.gold+=idiv(x,rate);
        done("金"+p.gold+"，米"+p.rice+"。"); }); });
    }
    if(sub==="開倉賑民"){
      return advice(function(){ /*第十七輪A17-163:諫言前置*/
        if(p.rice===0) return msgDlg("米不足。");
        var gov=p.gov<350?gen(p.gov):null, cap=gov?idiv(gov.stats[3],3):0;
        inputNum("開倉賑民，給多少米",Math.min(p.rice,5000),function(x){
        if(!x) return showMap(); p.rice-=x;
        var div=idiv(p.pop100,10), gain=div>0?Math.min(idiv(x,div),cap):cap;
        p.loyal=Math.min(100,p.loyal+gain);
        done("民眾忠誠"+p.loyal+"（+"+gain+"），米"+p.rice+"。"); }); });
    }
  }
  // ---------- 兵士 ----------
  function troopsCmd(sub){
    var p=prov(S.prov);
    if(sub==="訓練兵士") return advice(function(){
      activeIn(p.id).forEach(function(g){
        if(g.troops===0){g.train=0;return;}
        var inc=idiv(idiv(g.stats[1],3)+idiv(g.stats[2],2),5);
        g.train=Math.min(100,g.train+inc);
      });
      done("訓練兵士完成。");
    });
    if(sub==="徵兵") return advice(function(){
      var avail=Math.max(0,p.pop100*100-3000), any=false;
      (function loop(){
        var list=activeIn(p.id).filter(function(g){return g.troops<TROOP_CAP[g.rank];});
        if(!list.length||p.gold<=0||avail<=0) return any?done("徵兵完成。"):msgDlg("無法徵兵。");
        pickGeneral("那一位將軍要徵兵（可徵人口"+avail+"，金"+p.gold+"）",list,function(g){
          var maxR=Math.min(TROOP_CAP[g.rank]-g.troops,p.gold,avail);
          inputNum(g.name+"徵多少兵（1金/兵）",maxR,function(x){
            if(x>0){
              any=true; avail-=x; p.pop100=Math.trunc((avail+3000)*0.01); p.gold-=x;
              var tT=Math.trunc(g.train*g.troops*0.01), tA=Math.trunc(g.arm*g.troops*0.01);
              g.troops+=x;
              g.train=Math.trunc(tT/g.troops*100); g.arm=Math.trunc(tA/g.troops*100);
              recalc(p);
            }
            loop();
          },loop);
        },function(){ any?done("徵兵完成。"):showMap(); });
      })();
    });
    if(sub==="購買武器") return advice(function(){
      var any=false;
      (function loop(){
        var list=activeIn(p.id);
        if(p.gold<=0) return any?done("購買武器完成。"):msgDlg("金不足。");
        pickGeneral("那一位將軍要購買武器（100單位/金，金"+p.gold+"）",list,function(g){
          var need=Math.trunc((100-g.arm)*g.troops*0.01);
          var maxU=idiv(need,100)>p.gold?p.gold*100:need;
          if(maxU<=0) return msgDlg(g.name+"武裝已滿。",loop);
          inputNum(g.name+"買多少武器單位",maxU,function(x){
            if(x>0){
              any=true; p.gold-=idiv(x,100);
              if(g.troops>0){ g.arm=Math.trunc(((g.arm*g.troops*0.01)+x)/g.troops*100);
                if(g.arm===99)g.arm=100; } else g.arm=0;
            }
            loop();
          },loop);
        },function(){ any?done("購買武器完成。"):showMap(); });
      })();
    });
    if(sub==="調整兵力") return advice(function(){
      confirmDlg("調整兵力 (Y/N):",function(){
        var list=activeIn(p.id), total=0,wp=0,tp=0;
        list.forEach(function(g){ total+=g.troops; wp+=idiv(g.arm*g.troops,100);
          tp+=idiv(g.train*g.troops,100); g.troops=0;g.train=0;g.arm=0; });
        var avg=total===0?0:idiv(tp*100,total), remain=total;
        (function loopTroops(){
          if(remain<=0) return loopWeapons();
          pickGeneral("分配兵力（剩餘"+remain+"）",list,function(g){
            remain+=g.troops; var old=g.troops; g.troops=0;
            inputNum(g.name+"配多少兵",Math.min(TROOP_CAP[g.rank],remain),function(x){
              g.troops=x; remain-=x; loopTroops();
            },function(){ g.troops=old; remain-=old; loopTroops(); });
          },function(){ if(remain>0) msgDlg("尚有"+remain+"兵未分配。",loopTroops); else loopWeapons(); });
        })();
        function loopWeapons(){
          if(wp<=0) return finish();
          var cand=list.filter(function(g){return g.troops>0;});
          if(!cand.length) return finish();
          pickGeneral("分配武器（剩餘"+wp+"單位）",cand,function(g){
            var back=idiv(g.arm*g.troops,100); wp+=back; g.arm=0;
            inputNum(g.name+"配多少武器單位",Math.min(g.troops,wp),function(x){
              g.arm=idiv(x*100,g.troops); wp-=x; loopWeapons();
            },function(){ g.arm=g.troops?idiv(back*100,g.troops):0; wp-=back; loopWeapons(); });
          },finish);
        }
        function finish(){
          list.forEach(function(g){ g.train=g.troops>0?avg:0; });
          done("調整兵力完成\n兵士訓練度:"+avg);
        }
      },function(){showMap();});
    });
  }
  // ---------- 人事 ----------
  function personnel(sub){
    var p=prov(S.prov), r=player();
    if(sub==="尋訪人才"){
      var cand=gensIn(p.id).filter(function(g){return g.state===9;});
      var target=cand.length?cand[rand(cand.length)]:null; /*第十八輪A18-300:原版先預選rand再查金<5*/
      if(p.gold<5) return msgDlg("尋訪須用5金");
      pickGeneral("<尋訪人才>派那一位將軍",activeIn(p.id),function(g){
        var ok=target&&g.stats[1]>=rand(60); /*第十七輪A17-199:選將判定對白rand後才諫言,答N不扣金*/
        advice(function(){
          p.gold-=5;
          if(ok){ target.state=8; target.owner=255; recalc(p);
            done("尋訪到"+target.name+"（在野）。金"+p.gold+"。"); }
          else done("未尋訪到人才。金"+p.gold+"。");
        });
      });
    }
    if(sub==="登用人才"){
      var any=false;
      (function loop(){
        recalc(p);
        if(p.gold<30) return any?done("登用完成。"):msgDlg("登用須用30金");
        if(p.active>=50) return any?done("登用完成。"):msgDlg("本郡將軍已達50人上限。");
        var list=wildIn(p.id);
        if(!list.length) return any?done("登用完成。"):msgDlg("本郡無在野人才。");
        pickGeneral("<登用將軍>登用那位將軍",list,function(g){
          var resistance=idiv(g.stats[2],rand(3)+2)+idiv(g.stats[1],rand(3)+2);
          var lordGen=g.lord<350?gen(g.lord):null;
          if(lordGen&&lordGen.owner===p.owner) resistance=0;
          else if(lordGen&&lordGen.owner!==255) resistance=rand(10)+110;
          var gov=p.gov<350?gen(p.gov):null;
          var score=idiv(3*r.renwang+(gov?gov.stats[3]:0),3);
          var rem=(3*r.renwang+(gov?gov.stats[3]:0))%3;
          var loyalty=0;
          if(score>resistance){ var base=idiv(r.renwang-rem,2); loyalty=base+rand(base); }
          advice(function(){
            any=true; p.gold-=30;
            if(loyalty<=0) return msgDlg(g.name+"拒絕登用。金"+p.gold+"。",loop);
            g.loyalty=Math.min(100,loyalty); g.state=3; g.owner=gov?gov.owner:S.curSlot;
            recalc(p); msgDlg(g.name+"登用成功，忠誠"+g.loyalty+"。",loop);
          },undefined,function(){ any?done("登用完成。"):showMap(); }); /*第七輪F085*/
        },function(){ any?done("登用完成。"):showMap(); });
      })();
      return;
    }
    if(sub==="賞賜金帛"){
      var gifted={},any=false;
      return advice(function(){ /*第十七輪A17-209:諫言先於無金檢查*/
        if(p.gold<=0) return msgDlg("金不足。");
        (function loop(){
          var list=activeIn(p.id); /*第十七輪A17-210:候選含已賞賜者*/
          if(!list.length||p.gold<=0) return any?done("賞賜完成。"):showMap();
          pickGeneral("<賞賜金帛>賞賜那一位將軍",list,function(g){
            if(gifted[g.id]) return msgDlg(g.name+"已賞賜過了。",loop);
            gifted[g.id]=1; /*第十八輪A18-353:原版選將時即設已賞旗標(133b:6549)*/
            inputNum("賞賜"+g.name+"多少金",Math.min(p.gold,100),function(x){
              if(x<=0){ /*第十八輪A18-353:輸入0結束整個指令(any?回0:回-1)*/
                if(any) done("賞賜完成。"); else showMap();
                return;
              }
              any=true; p.gold-=x;
              var gov=p.gov<350?gen(p.gov):null;
              var den=Math.max(g.stats[1],g.stats[2]);
              if(den>0) /*第十八輪A18-345:忠誠255照原版min(100,trunc(255+...))=100,不跳過*/
                g.loyalty=Math.min(100,Math.trunc(g.loyalty+(gov?gov.stats[3]:0)/den*x*0.5));
              loop();
            },loop);
          },function(){ any?done("賞賜完成。"):showMap(); });
        })();
      });
    }
    if(sub==="撤職"){
      if(p.gold<=10) return msgDlg("撤職須用10金");
      return advice(function(){
        pickGeneral("<將軍撤職>撤那一位將軍的職",
          activeIn(p.id).filter(function(g){return g.state!==0;}),function(g){
            p.gold-=10;
            if(g.state===1){ var _or=rulerBySlot(g.owner); if(_or&&_or.advisor===g.id)_or.advisor=-1; } /*第十八輪A18-361:清MAS[GEN18owner]+6*/
            g.owner=255; g.state=8; recalc(p);
            // 原版撤職成功仍回-1，不結束本郡回合（已證實）
            if(p.owner===255){ /*第九輪B132:撤掉最後現役將防軟鎖,本郡行動結束*/
              S.acted[S.turnProv]=true; showMap(g.name+"已撤職，本郡無現役將。");
              waitAdvance(function(){processNext();}); return; }
            showMap(g.name+"已撤職。金"+p.gold+"。（撤職不結束本郡回合）");
          });
      });
    }
  }
  // ---------- 君主 ----------
  function rulerCmd(sub){
    var p=prov(S.prov), r=player();
    var gov=p.gov<350?gen(p.gov):null;
    if(!gov||gov.state!==0) return msgDlg("君主所在郡才能執行君主指令。");
    if(sub==="指定軍師"){
      var list=G().generals.filter(function(g){return g.owner===S.curSlot&&g.state>=1&&g.state<=3;});
      return pickGeneral("<指定軍師>謀略須大於79\n指定那一位",list,function(g){
        if(g.state===0) return msgDlg("君主不可任軍師");
        if(g.stats[1]<=79) return msgDlg("謀略須大於79。");
        if(r.advisor>=0&&r.advisor<350){ var old=gen(r.advisor);
          old.state=(prov(old.prov).gov===old.id)?2:3; }
        g.state=1; r.advisor=g.id; recalcAll();
        done(g.name+"將任"+r.name+"的軍師");
      });
    }
    if(sub==="指定太守"){
      var mine=G().provinces.filter(function(x){return x.owner===S.curSlot&&
        !(x.gov<350&&gen(x.gov).state===0);}); /*第十七輪A17-228:候選先排除君主郡*/
      return pickProvince("指定那一郡的太守",mine,function(pp){
        pickGeneral("<指定太守>指定那一位",activeIn(pp.id),function(g){
          if(activeIn(pp.id).some(function(x){return x.state===0;}))
            return msgDlg("君主所在郡太守即君主，不可指定。"); /*第七輪F096:recalc君主優先,原指定會被覆寫*/
          if(pp.gov<350&&gen(pp.gov).state===2) gen(pp.gov).state=3;
          if(g.state===3) g.state=2;
          pp.gov=g.id; recalc(pp);
          done(g.name+"將任"+pp.name+"的太守");
        });
      });
    }
    if(sub==="郡縣自治"){
      var mine2=G().provinces.filter(function(x){return x.owner===S.curSlot&&
        !(x.gov<350&&gen(x.gov).state===0);}); /*第十七輪A17-232:候選先排除君主郡*/
      return pickProvince("授權自治那一郡",mine2,function(pp){
        var pg=pp.gov<350?gen(pp.gov):null;
        if(pg&&pg.state===0) return msgDlg("君主所在郡不可自治。");
        dialog(pp.name+"自治模式:");
        dlgState={pick:function(d){ pp.auto=+d.id; done(pp.name+"："+AUTO[pp.auto]); },
                  cancel:function(){showMap();}};
        cmdArea(AUTO.map(function(a,i){return '<button data-act="pick" data-id="'+i+'" data-key="'+(i+1)+'">'+(i+1)+'.'+a+'</button>';}).join("")+
                '<button data-act="cancel" data-key="0">0.取消</button>');
      });
    }
    if(sub==="賞賜物品"){
      /*第十八輪A18-386~390:旗標每次進入指令重置(133b:7053-7070);
        賞完回選將、取消選將回選郡、取消選郡才結束(any?回0耗指令:回-1不耗);
        已賞/取消選物品回選將、存量0回重選物品*/
      var giftedItem={}, anyGift=false;
      var mine3=G().provinces.filter(function(x){return x.owner===S.curSlot;});
      (function pickProv(){
        pickProvince("賞賜那一郡的將軍",mine3,function(pp){
          (function pickGen(){
            pickGeneral("賞賜那一位",activeIn(pp.id),function(g){
              if(giftedItem[g.id]) return msgDlg(g.name+"已賞賜過了。",pickGen);
              showList(r.name+"主公 您的物品列表",["物品","數量"],
                ["玉璽","兵書","寶刀","美女","駿馬"].map(function(nm,i){return [nm,r.items[i]];}));
              /*第十七輪A17-238:先顯示物品列表請按任一鍵(WAIT)再選2-5*/
              document.getElementById("back").textContent="請按任一鍵";
              document.getElementById("back").onclick=function(){ pickItem(); };
              return;
              function pickItem(){
                showMap(); /*第十八輪:物品列表為list畫面無#dialog/#cmds,選物品前回地圖畫面(舊版選物品不可見)*/
                dialog("賞賜"+esc(g.name)+"\n那一樣(2-5):<br>2.兵書("+r.items[1]+") 3.寶刀("+r.items[2]+
                       ") 4.美女("+r.items[3]+") 5.駿馬("+r.items[4]+")");
                dlgState={pick:function(d){
                  var k=+d.id; // 2..5 對應 items[1..4]
                  if(r.items[k-1]<=0) return msgDlg("物品不足。",pickItem);
                  giftedItem[g.id]=1; anyGift=true;
                  r.items[k-1]--;
                  var before=g.stats.slice(), loyAdd=0;
                  if(k===2){ g.stats[1]+=2; loyAdd=rand(30)+idiv(g.stats[1],2); }
                  if(k===3){ g.stats[2]+=3; loyAdd=rand(30)+idiv(g.stats[2],2); }
                  if(k===4){ g.stats[3]+=5; loyAdd=rand(50)+50; }
                  if(k===5){ g.stats[3]+=3; g.stats[2]+=2; loyAdd=rand(30)+idiv(g.stats[2],2); }
                  for(var i=1;i<4;i++) g.stats[i]=Math.max(before[i],Math.min(90,g.stats[i]));
                  /*第十八輪A18-410/411:忠誠255照原版byte加+signed cmp100設100,不跳過*/
                  g.loyalty=Math.min(100,g.loyalty+loyAdd);
                  msgDlg("賞賜完成。"+g.name+"忠誠"+g.loyalty+"。",pickGen);
                },cancel:function(){ msgDlg("取消",pickGen); }};
                cmdArea([2,3,4,5].map(function(k){
                  return '<button data-act="pick" data-id="'+k+'" data-key="'+k+'">'+k+'.'+
                    ["","兵書","寶刀","美女","駿馬"][k-1]+'</button>';}).join("")+
                  '<button data-act="cancel" data-key="0">0.取消</button>');
              }
            },function(){ msgDlg("取消",pickProv); });
          })();
        },function(){ if(anyGift) done("賞賜完成。"); else showMap(); });
      })();
      return;
    }
    if(sub==="登用他國人才"){
      recalc(p);
      if(p.active>=50) return msgDlg("本郡將軍已達50人上限。");
      if(p.gold<100) return msgDlg("登用他國人才須用100金");
      return pickProvince("登用那一郡的將軍",G().provinces,function(pp){
        var list=activeIn(pp.id).filter(function(g){return g.owner!==S.curSlot;});
        if(!list.length) return msgDlg("該郡無他國將軍。");
        pickGeneral("<登用他國將軍>登用那一位將軍",list,function(g){
          advice(function(){
            p.gold-=100;
            if(g.state===0) return done(g.name+"拒絕。金"+p.gold+"。");
            var lordR=rulerBySlot(g.owner);
            var score=idiv(3*gen(r.gid).stats[3]+4*r.renwang,6);
            var resistance=g.loyalty+idiv(g.stats[2],10)+idiv(g.stats[1],10);
            if(lordR){
              resistance+=Math.max(0,idiv(lordR.renwang-50,3));
              if(lordR.renwang>=rand(5)+90) resistance+=rand(idiv(lordR.renwang,2));
              if(g.loyalty>=rand(7)+87) resistance+=rand(30);
              if(lordR.items[0]>0) resistance+=1000;
            }
            if(score<=resistance) return done(g.name+"拒絕登用。金"+p.gold+"。");
            var oldProv=prov(g.prov);
            if(g.state===1&&lordR&&lordR.advisor===g.id) lordR.advisor=-1; /*第七輪F112*/
            g.loyalty=clamp(idiv(100-g.loyalty,2)+idiv(r.renwang,2),0,100);
            g.owner=S.curSlot; g.state=3; g.prov=p.id;
            recalc(oldProv); recalc(p);
            done(g.name+"登用成功，忠誠"+g.loyalty+"。");
          });
        });
      });
    }
  }
  // ---------- 軍事 ----------
  function military(sub){
    var p=prov(S.prov);
    if(sub==="發動戰役") return launchBattleCmd(p);
    var srcList=(p.gov<350&&gen(p.gov).state===0)?
      G().provinces.filter(function(x){return x.owner===S.curSlot;}):[p];
    pickProvince(sub==="調動軍隊"?"調動軍隊：來源郡":"運送錢糧：來源郡",srcList,function(src){
      var dests;
      if(sub==="調動軍隊")
        dests=src.neighbors.map(prov).filter(function(x){return x.owner===S.curSlot||x.owner===255;});
      else
        dests=G().provinces.filter(function(x){return x.owner===S.curSlot&&x.id!==src.id;});
      if(!dests.length) return msgDlg("無可前往的郡。");
      pickProvince("目的郡",dests,function(dst){
        if(sub==="運送錢糧") return transport(src,dst);
        recalc(dst); /*第十八輪A18-459:cap用dst.active前先recalc防stale*/
        var cap=50-dst.active, chosen={};
        (function loop(){
          var list=activeIn(src.id).filter(function(g){return !chosen[g.id];});
          var n=Object.keys(chosen).length;
          if(!list.length||n>=cap) return carry();
          pickGeneral("調動那一位將軍（已選"+n+"/"+cap+"，取消結束選將）",list,function(g){
            chosen[g.id]=g; loop();
          },carry);
        })();
        function carry(){
          var gs=Object.keys(chosen).map(function(k){return chosen[k];});
          if(!gs.length) return showMap();
          inputNum("隨軍帶多少金",Math.min(src.gold,30000-dst.gold),function(gold){
            inputNum("隨軍帶多少米",Math.min(src.rice,30000-dst.rice),function(rice){
              advice(function(){
                gs.forEach(function(g){ g.prov=dst.id; });
                src.gold-=gold; dst.gold=clamp(dst.gold+gold,0,30000);
                src.rice-=rice; dst.rice=clamp(dst.rice+rice,0,30000);
                recalc(src); recalc(dst);
                done("調動完成："+gs.length+"將至"+dst.name+"。");
              });
            });
          });
        }
      });
    });
  }
  function transport(src,dst){
    inputNum("運送多少金",Math.min(src.gold,30000-dst.gold),function(gold){
      inputNum("運送多少米",Math.min(src.rice,30000-dst.rice),function(rice){
        if(!gold&&!rice) return showMap();
        (function(){ /*第十七輪A17-256:運送完全無諫言無rand*/
          var gov=src.gov<350?gen(src.gov):null, cha=gov?gov.stats[3]:0;
          var dg=Math.trunc(gold*(cha+50)/150), dr=Math.trunc(rice*(cha+50)/150);
          src.gold-=gold; src.rice-=rice;
          dst.gold=clamp(dst.gold+dg,0,30000); dst.rice=clamp(dst.rice+dr,0,30000);
          done("運送完成："+dst.name+"收到金"+dg+"、米"+dr+"（損耗依太守魅力）。");
        })();
      });
    });
  }
  // ---------- 其他 ----------
  function otherCommand(sub){
    if(sub==="結束") return confirmDlg("結束遊戲, 確認(Y/N):",function(){
      S.gameOver=true; showMenu(); /*第七輪U165:末路僅無繼承人結局,結束回選單播思古不覆蓋*/
    },function(){showMap();});
    if(sub==="儲存") return showSave();
    if(sub==="音樂"){ S.music=!S.music; if(!S.music)stopMusic(); else playSong(rand(3));
      return msgDlg("音樂狀態"+(S.music?"開啟":"關閉")); /*第十七輪A17-123:切換後WAIT*/ }
    if(sub==="音效"){ S.sound=!S.sound; return msgDlg("音效狀態"+(S.sound?"開啟":"關閉")); }
    if(sub==="語音"){ S.voice=!S.voice;
      return msgDlg("語音狀態"+(S.voice?"開啟":"關閉")); } /*第十七輪A17-129:狀態後WAIT,說明文字刪除*/
    if(sub==="延時") return inputNum("設定延遲時間("+S.delay+")\n0:等待按鍵(0-100):",100,function(v){
      S.delay=v; showMap("延時"+v); });
    if(sub==="戰役"){ S.watchBattle=!S.watchBattle;
      return msgDlg("查看電腦戰役"+(S.watchBattle?"開啟":"關閉")); }
    if(sub==="年號"){ S.eraMode=S.eraMode?0:1;
      return msgDlg("使用"+(S.eraMode?"西曆":"中曆")+"年號"); }
    if(sub==="調整") return inputNum("語音延遲("+S.voiceDelay+")\n(1-30000):",30000,function(v){
      S.voiceDelay=Math.max(1,v); showMap("語音延遲"+S.voiceDelay); });
    return msgDlg(sub+"：未實作。");
  }
  function saveLabel(){
    return (player()?player().name:"示範")+" 在"+prov(S.prov).name; /*第十七輪A16:原版標籤只有君主在郡*/
  }
  /*存檔完整驗證(第十一輪,覆寫確認為追加;原版格式未解)*/
  function validateSave(sv){
    if(!sv||typeof sv!=="object") return false;
    if(sv.version!==undefined&&sv.version!==11) return false;
    /*第十八輪C18-434:playerSlot/curSlot須0-15整數,否則拒載(舊檔缺curSlot容許)*/
    if(!(Number.isInteger(sv.playerSlot)&&sv.playerSlot>=0&&sv.playerSlot<=15)) return false;
    if(sv.curSlot!==undefined&&!(Number.isInteger(sv.curSlot)&&sv.curSlot>=0&&sv.curSlot<=15)) return false;
    if(sv.prov!==undefined&&!(Number.isInteger(sv.prov)&&sv.prov>=1&&sv.prov<=42)) return false;
    if(sv.turnProv!==undefined&&!(Number.isInteger(sv.turnProv)&&sv.turnProv>=0&&sv.turnProv<=42)) return false;
    if(sv.orderIdx!==undefined&&!(Number.isInteger(sv.orderIdx)&&sv.orderIdx>=0&&sv.orderIdx<=43)) return false;
    if(sv.numPlayers!==undefined&&!(Number.isInteger(sv.numPlayers)&&sv.numPlayers>=0&&sv.numPlayers<=16)) return false;
    if(!(sv.scenario>=0&&sv.scenario<=5)) return false;
    if(!(sv.difficulty>=1&&sv.difficulty<=20)) return false;
    if(!(sv.month>=1&&sv.month<=12)) return false;
    if(!isFinite(sv.year)||sv.year<100||sv.year>400) return false;
    if(!sv.G||!Array.isArray(sv.G.rulers)||!Array.isArray(sv.G.provinces)||
       !Array.isArray(sv.G.generals)) return false;
    if(sv.G.provinces.length!==42||sv.G.generals.length!==350) return false;
    if(!sv.humans||typeof sv.humans!=="object") return false;
    for(var k in sv.humans){
      if(!(+k>=0&&+k<=15&&sv.humans[k]>=0&&sv.humans[k]<=15)) return false;
    }
    if(sv.order!==undefined){
      if(!Array.isArray(sv.order)||sv.order.length>43) return false;
      var seen={};
      for(var i=0;i<sv.order.length;i++){
        if(!(sv.order[i]>=0&&sv.order[i]<=42)||seen[sv.order[i]]) return false;
        seen[sv.order[i]]=1;
      }
    }
    var ok=true;
    sv.G.provinces.forEach(function(pr){
      if(!pr||!(pr.id>=1&&pr.id<=42)||!Array.isArray(pr.neighbors)||
         !Array.isArray(pr.terrain)||pr.terrain.length!==120) ok=false;
      else{
        if(!(pr.gov===65535||(Number.isInteger(pr.gov)&&pr.gov>=0&&pr.gov<350))) ok=false;
        if(!(Number.isInteger(pr.auto)&&pr.auto>=0&&pr.auto<=3)) ok=false;
        if(!(Number.isInteger(pr.fort)&&pr.fort>=0&&pr.fort<=5)) ok=false;
        pr.neighbors.forEach(function(n){ if(!(Number.isInteger(n)&&n>=1&&n<=42)) ok=false; });
        pr.terrain.forEach(function(v){ if(!(Number.isInteger(v)&&v>=0&&v<=255)) ok=false; });
      }
      ["gold","rice","pop100","land","flood","loyal","price","owner"].forEach(function(f){
        if(!isFinite(pr[f])) ok=false;
      });
    });
    sv.G.generals.forEach(function(g){
      if(!g||!Array.isArray(g.stats)||g.stats.length!==4) ok=false;
      else g.stats.forEach(function(v){ if(!isFinite(v)) ok=false; });
      ["troops","train","arm","owner","state","prov"].forEach(function(f){
        if(!isFinite(g[f])) ok=false;
      });
      if(!(g.prov===0||g.prov===255||(g.prov>=1&&g.prov<=42))) ok=false;
      if(!(Number.isInteger(g.id)&&g.id>=0&&g.id<350)) ok=false;
      if(!(Number.isInteger(g.rank)&&g.rank>=0&&g.rank<=8)) ok=false;
      if(!(g.loyalty===255||(isFinite(g.loyalty)&&g.loyalty>=0&&g.loyalty<=100))) ok=false;
    });
    if(sv.G.rulers.length<1||sv.G.rulers.length>16) ok=false;
    sv.G.rulers.forEach(function(r){
      if(!r||!(r.slot>=0&&r.slot<=15)||!Array.isArray(r.items)||r.items.length!==5||
         !isFinite(r.renwang)) ok=false;
      else{
        if(!(Number.isInteger(r.gid)&&r.gid>=-1&&r.gid<350)) ok=false;
        if(!(Number.isInteger(r.advisor)&&r.advisor>=-1&&r.advisor<350)) ok=false;
        if(!(Number.isInteger(r.aiMode)&&r.aiMode>=0&&r.aiMode<=5)) ok=false;
        if(!([ -1,1,2].indexOf(r.type)>=0)) ok=false;
        r.items.forEach(function(v){ if(!isFinite(v)||v<0||v>100) ok=false; });
      }
    });
    return ok;
  }
  function doSave(slot){
    try{
      localStorage.setItem("sanguo_save"+slot,JSON.stringify({
        version:11,label:saveLabel(),scenario:S.scenario,playerSlot:S.playerSlot,curSlot:S.curSlot,
        difficulty:S.difficulty,month:S.month,year:S.year,prov:S.prov,turnProv:S.turnProv,
        order:S.order,orderIdx:S.orderIdx,humans:S.humans,numPlayers:S.numPlayers,
        demo:S.demo,jadeFound:S.jadeFound,acted:S.acted,
        settings:{font:S.font,music:S.music,sound:S.sound,voice:S.voice,
          watchBattle:S.watchBattle,eraMode:S.eraMode,delay:S.delay,voiceDelay:S.voiceDelay},
        G:(function(){ var g=clone(S.G);
          g.generals.forEach(function(x){ delete x._inBattle; delete x._srcProv; sanitizeGen(x); });
          g.provinces.forEach(sanitizeProv);
          g.rulers.forEach(function(r){ delete r._pendingInherit; });
          return g; })()}));
      showMap(); msgDlg("已儲存至第"+slot+"槽。",function(){ showMap(); });
    }catch(e){ showMap(); msgDlg("儲存失敗："+e.message,function(){ showMap(); }); }
  }
  function showSave(){
    S.scene="save";
    var slots=[];
    for(var i=1;i<=6;i++){
      var sv=null; try{sv=JSON.parse(localStorage.getItem("sanguo_save"+i)||"null");}catch(e){}
      slots.push('<button data-slot="'+i+'" data-key="'+i+'">'+i+'. '+(sv?esc(sv.label||"（存檔）"):"（空）")+'</button>');
    }
    el('<div class="panel-screen"><h1>儲存</h1><div class="opts">'+slots.join("")+
       '<button id="back">返回</button></div>'+
       '<p class="note">原版6存檔槽；網頁版以 localStorage 保存完整狀態，覆寫確認為追加。</p></div>');
    screen.querySelectorAll("[data-slot]").forEach(function(b){
      b.onclick=function(){
        var slot=b.dataset.slot, existing=null;
        try{existing=JSON.parse(localStorage.getItem("sanguo_save"+slot)||"null");}catch(e){}
        if(existing){
          el('<div class="panel-screen"><h1>覆寫存檔？（追加確認）</h1>'+
             '<p class="note" style="font-size:20px">第'+slot+'槽已有存檔：'+esc(existing.label||"")+
             '<br>覆寫後舊存檔無法復原。</p><div class="opts">'+
             '<button id="save-yes">覆寫</button><button id="save-no">取消</button></div></div>');
          document.getElementById("save-yes").onclick=function(){ doSave(slot); };
          document.getElementById("save-no").onclick=function(){ showSave(); };
        } else doSave(slot);
      };
    });
    document.getElementById("back").onclick=function(){showMap();};
  }
  function showLoad(){
    S.scene="load";
    var slots=[];
    for(var i=1;i<=6;i++){
      var sv=null; try{sv=JSON.parse(localStorage.getItem("sanguo_save"+i)||"null");}catch(e){}
      slots.push('<button data-slot="'+i+'" data-key="'+i+'" '+(sv?"":"disabled")+'>'+i+'. '+(sv?esc(sv.label||"（存檔）"):"（空）")+'</button>');
    }
    el('<div class="panel-screen"><h1>載入舊進度</h1><div class="opts">'+slots.join("")+
       '<button id="back">回主選單</button></div></div>');
    screen.querySelectorAll("[data-slot]").forEach(function(b){
      b.onclick=function(){
        var sv=null;
        try{ sv=JSON.parse(localStorage.getItem("sanguo_save"+b.dataset.slot));
          if(!validateSave(sv)) throw new Error("格式不符");
        }catch(e){ alert("存檔損壞，無法載入。"); return; }
        S.scenario=sv.scenario;S.playerSlot=sv.playerSlot;S.curSlot=sv.curSlot||sv.playerSlot;
        S.difficulty=sv.difficulty;S.month=sv.month;S.year=sv.year;
        S.prov=sv.prov>=1&&sv.prov<=42?sv.prov:1;
        S.turnProv=sv.turnProv>=1&&sv.turnProv<=42?sv.turnProv:S.prov;
        S.order=sv.order||[];S.orderIdx=clamp(sv.orderIdx||0,0,S.order.length);
        S.humans=sv.humans||{}; if(!Object.keys(S.humans).length&&sv.playerSlot!==undefined&&!sv.demo)S.humans[sv.playerSlot]=0;
        S.numPlayers=sv.numPlayers||Object.keys(S.humans).length;S.demo=!!sv.demo;
        S.jadeFound=!!sv.jadeFound;S.acted=sv.acted||{};S.G=sv.G;S.gameOver=false;
        S._needMonthPrompt=false; S._pendingNext=null; S._fastForward=false;
        if(sv.settings){ S.font=sv.settings.font;S.music=sv.settings.music;S.sound=sv.settings.sound;
          S.voice=sv.settings.voice;S.watchBattle=sv.settings.watchBattle;S.eraMode=sv.settings.eraMode;
          S.delay=clamp(fin(sv.settings.delay,0),0,100);S.voiceDelay=clamp(fin(sv.settings.voiceDelay,100),1,30000); /*第十八輪C18-438*/
          document.body.classList.toggle("lishu",S.font==="lishu"); }
        S.G.generals.forEach(function(x){
          delete x._inBattle;
          if(x.prov===0) x.prov=x._srcProv>=1&&x._srcProv<=42?x._srcProv:255;
          delete x._srcProv; sanitizeGen(x);
        });
        S.G.rulers.forEach(function(r){ delete r._pendingInherit; });
        recalcAll();
        if(S.turnProv&&!S.acted[S.turnProv]&&S.order.indexOf(S.turnProv)>=0&&
           S.order.indexOf(S.turnProv)<S.orderIdx){ S.orderIdx=S.order.indexOf(S.turnProv); }
        mapCache.sig="";
        playSong(rand(3)); /*第十七輪A17-544:讀檔進大地圖播rand(3)*/
        if(S.order.length) processNext(); else { monthlyPriceAndShuffle(); processNext(); }
      };
    });
    document.getElementById("back").onclick=showMenu;
  }
  // ---------- 語音（OKR台詞對應已證實，round3_misc §1；預設關） ----------
  var voiceQueue=[], voicePlaying=false;
  function playVoice(ids,speaker){
    if(!S.voice||!S.sound||!S._gestured) return; /*第七輪:無手勢不載音檔*/
    ids.forEach(function(id){ if(id>=0&&id<500&&id!==499) voiceQueue.push({id:id,speaker:speaker}); });
    if(!voicePlaying) nextVoice();
  }
  function nextVoice(){
    var item=voiceQueue.shift();
    if(!item){ voicePlaying=false; return; }
    voicePlaying=true;
    var a=new Audio("sound/R"+("00"+item.id).slice(-3)+".wav");
    var pitch=150;
    if(item.speaker){
      var wis=item.speaker.stats[1], war=item.speaker.stats[2];
      var v=wis<=war?war:idiv(wis,2);
      pitch=v+105; if(wis>90) pitch=wis+75; pitch=Math.min(pitch,190);
    }
    // rate ∝ pitch/150（精確取樣率推導，明標）；語音延遲設定作比例修正
    a.playbackRate=clamp(pitch/150*(100/Math.max(1,S.voiceDelay)),0.4,2.5);
    a.onended=a.onerror=function(){ nextVoice(); };
    var pr=a.play(); if(pr&&pr.catch) pr.catch(function(){ nextVoice(); });
  }
  function sfx(pitch){ // 第七輪:S000.SND原版單取樣(1-bit PCM轉WAV)變速播放,取樣率推導
    if(!S.sound||!S._gestured) return;
    try{
      if(!sfx._a) sfx._a=new Audio("sound/S000.wav");
      var a=sfx._a; a.pause(); a.currentTime=0;
      a.playbackRate=clamp((pitch||32)/32,0.4,3);
      var pr=a.play(); if(pr&&pr.catch)pr.catch(function(){});
    }catch(e){}
  }
  // ---------- 回合引擎（每月洗牌逐郡，round3_ai_settle §0） ----------
  function logMsg(m){ S.log.push(m); if(S.log.length>200)S.log.shift(); }
  function monthlyPriceAndShuffle(){
    G().provinces.forEach(function(p){
      p.price=(30+rand(20)+idiv(rand(p.land+p.loyal-idiv(p.flood,2)),10))&0xff;
    });
    S.order=[]; for(var i=0;i<=42;i++)S.order.push(i);
    S.acted={};
    for(var round=0;round<5;round++)
      for(var j=0;j<=42;j++){ /*第十七輪A17-077:原版5遍每遍i=0..42*/
        var k=rand(43), t=S.order[j]; S.order[j]=S.order[k]; S.order[k]=t;
      }
    S.orderIdx=0;
  }
  function processNext(){
    if(S.gameOver) return;
    if(S.demo&&S.demoPaused){ showMap(); return; }
    while(S.orderIdx<S.order.length){
      var pid=S.order[S.orderIdx++];
      if(pid===0||S.acted[pid]) continue;
      var p=prov(pid); recalc(p);
      if(p.owner===255) continue;
      var r=rulerBySlot(p.owner);
      if(!r) continue;
      if(r.type===-1&&!(p.auto!==0&&p.gov>=0&&p.gov<350&&gen(p.gov).state!==0)) continue;
      /*第十七輪A17-508/509:原版分派只看MAS+0=2,滅亡自治郡跑自治AI;非自治進玩家迴圈為原版字面行為,本版跳過明標偏離(避免真人操作亡國)*/
      S.curSlot=p.owner; S.prov=pid; S.turnProv=pid;
      var gov=p.gov>=0&&p.gov<350?gen(p.gov):null;
      var isAI=(r.type===2); /*第十八輪C18-003:分派只看MAS+0=2;滅亡(type=-1)自治郡mode=STA12-1*/
      var isAuto=!isAI&&p.auto!==0&&gov&&gov.state!==0;
      if(isAI||isAuto){
        S.acted[pid]=true;
        /*第十一輪:逐郡呈現,不再同步瞬間跑完;擷取本郡log摘要與涉真人事件*/
        var logBefore=S.log.length;
        var humanBefore={};
        G().generals.forEach(function(g){ if(isHuman(g.owner)) humanBefore[g.id]=g.owner+"/"+g.loyalty; });
        var humanProvBefore={};
        G().provinces.forEach(function(x){ if(isHuman(x.owner)) humanProvBefore[x.id]=x.loyal; });
        var res=aiProvince(p,isAI?r.aiMode:p.auto-1);
        var summary=S.log.slice(logBefore);
        var important=false; /*第十三輪:刪important猜測,事件訊息本身即停留點*/
        if(res&&res.battle){
          var bt=res.battle, outbound=res.outbound||null;
          summary=summary.concat([prov(bt[0]).name+" 攻打 "+prov(bt[2]).name]);
          if(isHuman(prov(bt[2]).owner)) important=true;
          presentAIProvince(p,r,isAuto,summary,important,function(){
            S._nextOutbound=outbound;
            startBattle(bt[0],bt[1],bt[2],bt[3],function(){ processNext(); });
          });
        } else {
          presentAIProvince(p,r,isAuto,summary,important,function(){ processNext(); });
        }
        return;
      }
      showMap(); return; // 真人郡下令(第十三輪:刪月始等鍵提示,原版直接分派)
    }
    monthEnd();
  }
  function demoStepMonth(){
    // 快進一月（追加）：略過逐郡停留跑完本月,月末停住
    S.demoPaused=false; S._fastForward=true; S._demoStep=true;
    if(S._pendingNext){ var cb=S._pendingNext; S._pendingNext=null; cb(); }
    else processNext();
  }
  function monthEnd(){ if(S._monthEnding) return; S._monthEnding=true; S.inDialog=true;
    recalcAll(); monthlyPriceAndShuffle();
    S.month++; if(S.month>12){ S.month=1; S.year++; }
    var msgs=[];
    var fixedMsgs=[]; fixedEvents(fixedMsgs);
    /*第十七輪A17-477:定日事件月份推進當下季結算前即時顯示WAIT*/
    if(fixedMsgs.length&&Object.keys(S.humans).length&&!S.demo){
      showMap(); S.inDialog=true;
      dialog(esc(fixedMsgs.join("\n")).replace(/\n/g,"<br>")+'<span class="cursor"></span>');
      waitAdvance(function(){ settleSeason(msgs,afterSettle); });
    } else { msgs=msgs.concat(fixedMsgs); settleSeason(msgs,afterSettle); }
    function afterSettle(){
      recalcAll();
      var end=checkEnd(msgs);
      msgs.forEach(logMsg);
      S._monthEnding=false;
      if(end){ S.gameOver=true; showEnd(msgs); return; }
      if(S.demo){
        if(S._demoStep){ S._demoStep=false; S._fastForward=false; S.demoPaused=true;
          showMap(msgs.length?msgs.slice(-6).join("\n"):yearLabel()+monthName()+season());
          return;
        }
        if(S.demoPaused){ showMap(msgs.length?msgs.slice(-6).join("\n"):yearLabel()+monthName()+season()); return; }
        if(msgs.length){
          showMapPrompt(msgs.slice(-6).join("\n"),function(){ processNext(); },Math.max(600,delayMs()||600));
        } else processNext();
        return;
      }
      if(msgs.length&&Object.keys(S.humans).length){
        S.prov=S.turnProv&&prov(S.turnProv).owner!==255?S.turnProv:S.prov;
        showMap();
        (function showMsgs(i){
          if(i>=msgs.length){ S.inDialog=false; processNext(); return; }
          S.inDialog=true;
          dialog(esc(msgs[i]).replace(/\n/g,"<br>")+'<span class="cursor"></span>');
          waitAdvance(function(){ showMsgs(i+1); });
        })(0);
      } else { S.inDialog=false; processNext(); }
    }
  }
  function fixedEvents(msgs){
    // 定日對話（133b:055e，純對話無數值效果；台詞id見round3_misc附錄）
    if(S.year===210&&S.month===11){ msgs.push("三日不見  刮目相看\n蒙之精進  皆子敬之功也"); playVoice([350,351],null); }
    if(S.year===216&&S.month===6){ msgs.push("管輅：三八縱橫黃豬遇虎定軍之南傷折一股"); playVoice([353],null); }
    if(S.year===207&&S.month===4){ msgs.push("司馬徽：伏龍鳳雛  兩人得一  可安天下"); playVoice([354],null); }
    if(S.year===207&&S.month===10){ msgs.push("司馬徽：臥龍雖得其主  不得其時  惜哉"); playVoice([355],null); }
  }
  function checkEnd(msgs){
    var owners={};
    G().provinces.forEach(function(p){ if(p.owner!==255)owners[p.owner]=1; });
    var slots=Object.keys(owners);
    if(slots.length===1){
      var r=rulerBySlot(+slots[0]);
      msgs.push((r?r.name:"")+" 一統天下");
      playVoice([498],r?gen(r.gid):null);
      /*第十八輪C18-373:統一(03fe)後續查真人全滅(04ba),兩旗標依序呈現*/
      if(!S.demo&&!G().rulers.some(function(x){return x.type===1&&x.gid>=0;})){
        msgs.push("所有玩家皆無繼承人  遊戲結束"); playVoice([466],null); playSong(4);
      }
      return true;
    }
    if(!S.demo){
      var aliveHuman=G().rulers.some(function(r){return r.type===1&&r.gid>=0;}); /*第十七輪A17-515:04ba只看MAS+0=1且MAS+2!=-1,不要求有郡*/
      /*第十三輪:真人無郡君主在世不再逐月軟鎖(04ba細節未解,此為推導揭露)*/
      if(!aliveHuman){
        msgs.push("所有玩家皆無繼承人  遊戲結束"); playVoice([466],null); playSong(4);
        return true;
      }
    }
    return false;
  }
  function showEnd(msgs){
    S.scene="end";
    el('<div class="panel-screen"><h1>遊戲結束</h1><p class="note" style="font-size:20px">'+
       esc(msgs.join("\n")).replace(/\n/g,"<br>")+'</p>'+
       '<div class="opts"><button id="back">回主選單</button></div></div>');
    document.getElementById("back").onclick=showMenu;
  }
  // ---------- 季結算（1/4/7/10月，round3_ai_settle §1） ----------
  var FLOOD_BASE=[0,0,5,4,3,1,2,5,7,3,3,7,2,2,7,7,3,2,1,2,0,5,5,3,10,3,12,2,2,5,5,10,3,3,3,1,2,5,4,1,2,3,3]; /*第十七輪A17-453:DG0x68e6實讀,郡號索引(舊左移一格)*/
  function disasterScale(p,msgs){
    recalc(p);
  }
  function settleSeason(msgs,cb){
    if(S.month===1) return settleJan(msgs,cb);
    if(S.month===4) settleApr(msgs);
    else if(S.month===7) settleJul(msgs);
    else if(S.month===10) settleOct(msgs);
    cb();
  }
  function settleJul(msgs){
    G().provinces.forEach(function(p){
      if(p.owner===255) return;
      var gov=p.gov>=0&&p.gov<350?gen(p.gov):null, charm=gov?gov.stats[3]:0;
      p.gold=Math.trunc(((charm+4*p.land)+2*p.loyal)*p.pop100*(1/300))+p.gold;
      if(p.gold<=0) p.gold=rand(p.land+50);
      p.gold=Math.min(p.gold,30000);
      p.rice=Math.trunc(((charm+3*p.land)+(100-p.flood)+2*p.loyal)*p.pop100*0.005)+p.rice;
      if(p.rice<=0) p.rice=rand((p.land+50)*2);
      p.rice=Math.min(p.rice,30000);
    });
    /*第十七輪:刪原版不存在季結算摘要*/
    // 蝗蟲
    var p=prov(rand(42)+1);
    if(p.loyal<rand(80)+30&&p.land>rand(100)+30){
      p.rice=Math.trunc(p.rice*(20+rand(10))*0.01);
      p.land=Math.trunc(p.land*(70+rand(20))*0.01);
      msgs.push(p.name+"蝗蟲來襲！米與土地受損。"); recalc(p);
    }
    // 人望更新
    G().rulers.forEach(function(r){
      var mine=G().provinces.filter(function(x){return x.owner===r.slot;});
      if(!mine.length) return;
      var sum=mine.reduce(function(a,x){return a+idiv(x.loyal,2)+idiv(x.land,2);},0);
      var rulerGen=gen(r.gid), charm=rulerGen?rulerGen.stats[3]:0;
      r.renwang=clamp(r.renwang+idiv(idiv(sum,mine.length)+charm-100,32),0,100);
    });
  }
  function settleOct(msgs){
    G().provinces.forEach(function(p){
      if(p.owner===255&&rand(100)>=30) return; /*第十七輪A17-466:無主rand100<30才成長*/
      p.pop100=Math.min(10000,Math.trunc((p.land+idiv(p.loyal,2)+1000)*p.pop100*0.001));
    });
    /*第十七輪:刪原版不存在季結算摘要*/
    var p=prov(rand(42)+1);
    if(p.owner!==255&&p.loyal<rand(20)+50){
      var r=rulerBySlot(p.owner);
      if(r&&r.renwang<rand(20)+30){
        p.loyal=Math.trunc(p.loyal*(60+rand(20))*0.01);
        p.gold=Math.trunc(p.gold*(60+rand(20))*0.01);
        p.rice=Math.trunc(p.rice*(40+rand(20))*0.01);
        msgs.push(p.name+"人民反叛了！"); recalc(p);
      }
    }
    // 進貢
    G().rulers.forEach(function(r){
      var mine=G().provinces.filter(function(x){return x.owner===r.slot;});
      if(!mine.length) return;
      var score=mine.reduce(function(a,x){return a+idiv(x.loyal,4)+idiv(x.land,2);},0);
      var avg=idiv(score,80+rand(10));
      if(avg<=0) return;
      var got=[];
      for(var i=0;i<4;i++){
        var n=rand(avg+1), floor=rand(5)+8;
        if(n<floor) n=rand(5)+8;
        got.push(n);
      }
      got[rand(4)]+=1;
      for(var j=0;j<4;j++) r.items[j+1]=Math.min(100,r.items[j+1]+got[j]);
      if(r.type===1) msgs.push(r.name+"主公, 各郡進貢\n兵書:"+got[0]+" 寶刀:"+got[1]+"\n美女:"+got[2]+" 駿馬:"+got[3]);
    });
  }
  function settleApr(msgs){
    var flooded=[];
    G().provinces.forEach(function(p){
      p.flood=Math.min(100,p.flood+rand(idiv(p.flood,4))+FLOOD_BASE[p.id]);
      var si=rand(p.flood);
      if(rand(65)+5<si&&rand(100)>80) flooded.push(p);
    });
    if(flooded.length) msgs.push("洪水來了！");
    flooded.forEach(function(p){
      p.pop100=Math.max(50,Math.trunc(p.pop100*(70+rand(10))*0.01));
      p.land=Math.trunc(p.land*(60+rand(20))*0.01);
      p.flood=Math.trunc(p.flood*(120+rand(20))*0.01); if(p.flood>100)p.flood=100;
      activeIn(p.id).forEach(function(g){ g.troops=Math.trunc(g.troops*(70+rand(10))*0.01); });
      msgs.push(p.name+"發生洪水，人口土地兵士受損。"); recalc(p);
    });
    var p=prov(rand(42)+1);
    if(p.loyal<rand(45)+25&&p.land<rand(40)+20){
      p.pop100=Math.max(50,Math.trunc(p.pop100*(40+rand(20))*0.01));
      gensIn(p.id).forEach(function(g){
        if(g.state>=0&&g.state<=3){
          g.troops=Math.trunc(g.troops*(40+rand(20))*0.01);
          g.stats[0]=Math.trunc(g.stats[0]*(70+rand(10))*0.01);
        }
      });
      msgs.push(p.name+"發生瘟疫！"); recalc(p);
    }
    /*第十七輪:刪原版不存在季結算摘要*/
  }
  function settleJan(msgs,cb){
    G().provinces.forEach(function(p){ p.land-=rand(idiv(p.land,10)); });
    if(!S.jadeFound&&rand(100)>50){
      var alive=G().rulers.filter(function(r){return r.gid>=0;});
      if(alive.length){
        var r=alive[rand(alive.length)];
        r.items[0]=1; S.jadeFound=true;
        r.renwang=Math.min(100,r.renwang+rand(30)+40);
        msgs.push(r.name+"主公,\n我們發現了玉璽 !");
      }
    }
    var deaths=[];
    G().generals.forEach(function(g){
      if(g.state===12) return;
      if(g.age>g.lifespan+rand(3)){
        g.stats[0]=Math.max(0,g.stats[0]+(g.lifespan-g.age)*25-rand(50));
        if(g.stats[0]===0) deaths.push(g);
      }
    });
    processDeaths(deaths,msgs,function(){
      G().generals.forEach(function(g){
        g.age+=1;
        if(g.state>=1&&g.state<=3&&g.owner!==255){
          var r=rulerBySlot(g.owner);
          if(r){
            var cand=g.loyalty+idiv(r.renwang-60,2);
            if(cand<0)cand=rand(5);
            cand=Math.min(cand,100);
            if(g.loyalty<90+((S.difficulty-1)%10)) g.loyalty=cand;
          }
        }
        if(g.state>=1&&g.state<=3&&g.owner!==255){ g.arm-=rand(idiv(g.arm,10)); g.train-=rand(idiv(g.train,10)); } /*第十七輪A17-441:衰減僅state1-3有主*/
        if(g.state===11&&g.age>g.debut) debutGeneral(g,msgs);
      });
      if(rand(3)===0){
        var p=prov(rand(42)+1);
        p.pop100=Math.max(50,Math.trunc(p.pop100*(60+rand(20))*0.01));
        p.gold=Math.trunc(p.gold*(50+rand(20))*0.01);
        p.rice=Math.trunc(p.rice*(40+rand(20))*0.01);
        activeIn(p.id).forEach(function(g){ g.troops=Math.trunc(g.troops*(40+rand(20))*0.01); });
        msgs.push(p.name+"地震發生了！"); recalc(p);
      }
      /*第十七輪:刪原版不存在季結算摘要*/
      cb();
    });
  }
  function debutGeneral(g,msgs){
    var lord=g.lord<350?gen(g.lord):null;
    if(lord&&lord.id!==g.id&&lord.owner!==255&&lord.prov>=1&&lord.prov<=42&&
       prov(lord.prov).active<50){
      g.state=3; g.prov=lord.prov; g.owner=lord.owner;
      g.loyalty=Math.trunc(lord.loyalty*9/10);
      var r=rulerBySlot(lord.owner);
      msgs.push(g.name+"跟隨"+lord.name+"加入"+(r?r.name:"")+"軍");
      recalc(prov(g.prov));
    } else {
      g.prov=g.home; g.state=9; g.owner=255;
      if(g.age>=rand(5)+32||rand(30)+30>Math.max(g.stats[1],g.stats[2]) /*第十七輪A17-448*/){
        g.state=8;
      }
      if(g.prov>=1&&g.prov<=42) recalc(prov(g.prov));
    }
  }
  function processDeaths(list,msgs,cb){
    /*第七輪F214/F233:戰場中君主死亡(火水/單挑)設rulerDown,勝負判定生效*/
    if(typeof B!=="undefined"&&B&&B.sides) list.forEach(function(g){
      if(g.state===0) if(!Object.keys(B.rulerDown).length)B.rulerDown[g.owner===B.sides[0].owner||g.owner===B.sides[1].owner?0:2]=g.id;
    });
    (function next(i){
      if(i>=list.length) return cb();
      var g=list[i];
      if(g.state>=1&&g.state<=3&&g.owner!==255){
        var r=rulerBySlot(g.owner);
        msgs.push((r?r.name:"")+"主公\n"+g.name+"死在"+(g.prov>=1&&g.prov<=42?prov(g.prov).name:""));
      }
      killGeneral(g,0,msgs,function(){ next(i+1); });
    })(0);
  }
  // 死亡/繼承（1291:0002/01a6；死因 0病歿 1戰死 2被囚禁）
  function killGeneral(g,cause,msgs,cb){
    cb=cb||function(){};
    var oldProv=g.prov, oldOwner=g.owner, wasRuler=(g.state===0), srcProv=g._srcProv;
    if(g.state===1&&oldOwner!==255){
      var r0=rulerBySlot(oldOwner); if(r0&&r0.advisor===g.id)r0.advisor=-1;
    }
    g.state=12; g.owner=255; g.prov=255; g._inBattle=false; delete g._srcProv;
    if(oldProv>=1&&oldProv<=42) recalc(prov(oldProv));
    if(!wasRuler) return cb();
    var r=rulerBySlot(oldOwner);
    if(!r) return cb();
    var causeName=["病歿","戰死","被囚禁"][cause]||"病歿";
    msgs.push("君主"+g.name+"\n"+causeName+"\n在"+
      (oldProv>=1&&oldProv<=42?prov(oldProv).name:(srcProv?prov(srcProv).name:""))+":");
    /*第十一輪:戰中只設rulerDown,繼承延後到戰後,不跳繼承畫面*/
    if(typeof B!=="undefined"&&B&&B.phase!=="done"){
      r._pendingInherit={cause:cause,deadName:g.name,oldProv:oldProv};
      return cb();
    }
    doInherit(r,g.name,cause,msgs,cb);
  }
  function doInherit(r,deadName,cause,msgs,cb){
    var causeName=["病歿","戰死","被囚禁"][cause]||"病歿";
    var capturedIds={};
    if(typeof B!=="undefined"&&B&&B.captured) B.captured.forEach(function(it){capturedIds[it.gen.id]=1;});
    /*候選排除俘虜/死亡/囚禁*/
    var cands=G().generals.filter(function(x){
      return x.owner===r.slot;}) /*第十七輪A17-495:1291:01a6候選所有owner=slot不限狀態(亡君owner已255自然排除)*/
      .sort(function(a,b){return b.stats[3]-a.stats[3];});
    if(!cands.length){
      msgs.push("無人繼承\n\n.......");
      if(r.items[0]>0){ r.items[0]=0; S.jadeFound=false; }
      r.type=-1; /*第十七輪A17-498:MAS+2不清除,保留gid/name供玉璽候選與分派*/ delete r._pendingInherit;
      recalcAll(); return cb();
    }
    function succeed(succ){
      if(succ.state===1) r.advisor=-1;
      r.renwang=clamp(Math.trunc(succ.stats[3]*fin(r.renwang,0)*0.01+0.5),0,100);
      r.gid=succ.id; r.name=succ.name; r.face=succ.face;
      succ.rank=0; succ.type=6; succ.state=0;
      if(succ.prov>=1){ succ._inBattle=false; delete succ._srcProv; }
      if(succ.prov>=1&&succ.prov<=42){
        var p=prov(succ.prov); p.auto=0;
        if(p.gov>=0&&p.gov<350&&gen(p.gov).state===2) gen(p.gov).state=3;
        p.gov=succ.id; recalc(p);
      }
      msgs.push(succ.name+"繼任為君主");
      playVoice([465],succ);
      delete r._pendingInherit;
      recalcAll(); cb();
    }
    if(r.type===1&&cands.length>1){
      S.scene="inherit";
      (function showPage(page){
        var pages=Math.ceil(cands.length/12); page=((page%pages)+pages)%pages;
        el('<div class="panel-screen"><h1>'+esc(deadName)+'君主'+causeName+'，請選擇繼任的將軍(1-'+cands.length+'):</h1>'+
           '<div class="opts">'+cands.slice(page*12,page*12+12).map(function(c,i){
             return '<button class="pick-gen" data-id="'+c.id+'">'+faceOrNone(c,"pick-face")+
               '<span>'+(page*12+i+1)+'.'+esc(c.name)+' 魅力'+c.stats[3]+'</span></button>';
           }).join("")+(pages>1?'<button id="inh-flip" data-key="Enter">翻頁（'+(page+1)+'/'+pages+'）</button>':"")+'</div></div>');
        screen.querySelectorAll("[data-id]").forEach(function(b){
          b.onclick=function(){ succeed(gen(+b.dataset.id)); };
        });
        var fl=document.getElementById("inh-flip");
        if(fl) fl.onclick=function(){ showPage(page+1); };
      })(0);
    } else succeed(cands[0]);
  }
  function processPendingInherit(cb){
    var pend=G().rulers.filter(function(r){return r._pendingInherit;});
    (function next(i){
      if(i>=pend.length) return cb();
      var r=pend[i], info=r._pendingInherit, msgs=[];
      doInherit(r,info.deadName,info.cause,msgs,function(){
        msgs.forEach(logMsg);
        if(msgs.length&&!S.demo){
          showMap(); S.inDialog=true;
          dialog(esc(msgs.join("\n")).replace(/\n/g,"<br>")+'<span class="cursor"></span>');
          waitAdvance(function(){ next(i+1); });
        } else next(i+1);
      });
    })(0);
  }

  // ---------- 謀略（2831，round3_strategy） ----------
  var DIFF_COEF=[100,100,100,95,89,82,74,63,53,42,30,100,95,90,84,78,71,64,56,48,39];
  function strategyThreshold(curProv,targetProv,charm){
    if(prov(targetProv).active<=1) return -1;
    var own=prov(curProv).owner, r=rulerBySlot(own);
    if(!r) return -1;
    var adv=advisorOf(r), rulerGen=gen(r.gid);
    var ownScore=Math.max(adv?adv.stats[1]:0,rulerGen?rulerGen.stats[1]:0);
    if(r.renwang<80) ownScore+=idiv(r.renwang-80,10);
    if(charm<70) ownScore+=idiv(charm-70,5);
    var tgt=prov(targetProv).owner, tr=rulerBySlot(tgt);
    if(!tr) return -1;
    var tAdv=advisorOf(tr), tRuler=gen(tr.gid);
    var tgtScore=tRuler?tRuler.stats[1]:0;
    if(tAdv) tgtScore=Math.max(tgtScore,tAdv.stats[1]);
    return tgtScore<ownScore?0:-1;
  }
  function fakeLetterEffect(targetProv,charm,coef){
    var power=idiv(coef*charm,100);
    activeIn(targetProv).forEach(function(g){
      if(g.loyalty<power){
        var factor=220-rand(idiv(power,4))-idiv(power,2);
        g.loyalty=Math.trunc(g.loyalty*factor/220);
        if(((g.loyalty<<24)>>24)<0) g.loyalty=0;
      }
    });
  }
  function s8(v){ return (v<<24)>>24; }
  function inciteEffect(targetProv,charm){
    var p=prov(targetProv);
    p.loyal-=rand(idiv(charm,10));
    if(s8(p.loyal)<0||s8(p.loyal)>100)p.loyal=0;
    p.flood+=rand(idiv(charm,5));
    if(s8(p.flood)>100||s8(p.flood)<0)p.flood=100;
    p.land-=rand(idiv(charm,12));
    if(s8(p.land)<0||s8(p.land)>100)p.land=0;
    p.rice-=Math.trunc(p.rice*100.0/(300+rand(charm)));
    p.gold-=Math.trunc(p.gold*100.0/(500+rand(charm)));
  }
  function strategyCmd(sub){
    var p=prov(S.prov), r=player(), adv=advisorOf(r);
    var gov=p.gov>=0&&p.gov<350?gen(p.gov):null;
    if(!adv||(adv.prov!==p.id&&!(gov&&gov.state===0)))
      return msgDlg("只有軍師所在郡\n才能執行");
    var idx=COMMANDS["謀略"].indexOf(sub);
    function withAdvice(cb){
      if(rand(5)+80<adv.stats[1]){
        playVoice([412+idx],adv);
        confirmDlg(adv.name+"軍師諫言。\n主公是否繼續呢(Y/N):",cb,function(){showMap();});
      } else cb();
    }
    function predictConfirm(targetProv,charm,exec){
      /*第十七輪A17-266/284:預測確認僅諫言觸發(rand5+80<謀略)時出現;聯合台詞419/420*/
      var base=sub==="聯合出兵"?419:417;
      if(!(rand(5)+80<adv.stats[1])) return exec();
      var predicted=strategyThreshold(p.id,targetProv,charm)===0?base:base+1;
      if(rand(18)+80>adv.stats[1]) predicted=base+rand(2);
      var text=(predicted%2===1?"乃無用之輩，此計必成":"深具謀略，此計不易成功")+
        "\n主公是否繼續呢(Y/N):";
      playVoice([predicted],adv);
      confirmDlg(text,exec,function(){showMap();});
    }
    function stratCancel(){ msgDlg("取消"); } /*第十七輪A17-264/265:取消顯示取消並WAIT*/
    function envoyFlow(targetProv,exec){
      pickGeneral("<"+sub+">派那一位去遊說",activeIn(p.id),function(envoy){
        predictConfirm(targetProv,envoy.stats[3],function(){
          var ok=strategyThreshold(p.id,targetProv,envoy.stats[3])===0;
          playVoice([ok?483:482],adv);
          if(!ok) return done("謀略失敗。");
          exec(envoy);
        });
      },stratCancel);
    }
    withAdvice(function(){
      if(sub==="驅虎吞狼"){
        var cands=G().provinces.filter(function(x){return x.owner!==255&&x.owner!==p.owner;});
        pickProvince("<驅虎吞狼>出使那一郡",cands,function(envoyProv){
          var targets=envoyProv.neighbors.map(prov).filter(function(x){
            return x.owner!==255&&x.owner!==p.owner&&x.owner!==envoyProv.owner;});
          if(!targets.length) return msgDlg("無可攻打之郡。");
          pickProvince("<驅虎吞狼>驅使攻打那一郡",targets,function(atkProv){
            envoyFlow(envoyProv.id,function(){
              S.acted[S.turnProv]=true;
              startBattle(envoyProv.id,-1,atkProv.id,-1,function(){ processNext(); });
            });
          },stratCancel); /*第十八輪C18-233:選郡取消顯示取消WAIT*/
        },stratCancel);
      } else if(sub==="遠交近攻"){
        var cands2=G().provinces.filter(function(x){
          if(x.owner===255||x.owner===p.owner) return false;
          return x.neighbors.some(function(n){
            return prov(n).neighbors.some(function(m){return prov(m).owner===p.owner;});});
        });
        pickProvince("<遠交近攻>出使那一郡",cands2,function(envoyProv){
          var targets=envoyProv.neighbors.map(prov).filter(function(x){
            return x.owner!==255&&x.owner!==p.owner&&x.owner!==envoyProv.owner;});
          if(!targets.length) return msgDlg("無可攻打之郡。");
          pickProvince("<遠交近攻>聯合攻打那一郡",targets,function(atkProv){
            var allies=atkProv.neighbors.map(prov).filter(function(x){return x.owner===p.owner;});
            if(!allies.length) return msgDlg("我方無鄰郡可聯合。");
            pickProvince("<遠交近攻>聯合我方那一郡",allies,function(allyProv){
              envoyFlow(envoyProv.id,function(){
                S.acted[S.turnProv]=true;
                startBattle(allyProv.id,envoyProv.id,atkProv.id,-1,function(){ processNext(); });
              });
            },stratCancel);
          },stratCancel);
        },stratCancel); /*第十八輪C18-233*/
      } else if(sub==="偽書使疑"||sub==="策反人民"){
        var cands3=G().provinces.filter(function(x){return x.owner!==255&&x.owner!==p.owner;});
        pickProvince("<"+sub+">派細作到那一郡",cands3,function(target){
          envoyFlow(target.id,function(envoy){
            var tr=rulerBySlot(target.owner);
            if(sub==="偽書使疑"){
              fakeLetterEffect(target.id,envoy.stats[3],DIFF_COEF[S.difficulty]);
              done((tr?tr.name:"")+"主公, 有人在\n"+target.name+"散佈謠言");
            } else {
              inciteEffect(target.id,envoy.stats[3]);
              done((tr?tr.name:"")+"主公, "+target.name+"\n的人民被策反了");
            }
          });
        },stratCancel); /*第十八輪C18-233*/
      } else if(sub==="聯合出兵"){
        var mine=G().provinces.filter(function(x){return x.owner===p.owner;});
        pickProvince("<聯合出兵>從我方那一郡出兵",mine,function(main){
          var targets=main.neighbors.map(prov).filter(function(x){
            return x.owner!==255&&x.owner!==p.owner;});
          if(!targets.length) return msgDlg("無可攻打之郡。");
          pickProvince("<聯合出兵>聯合攻打那一郡",targets,function(target){
            var allies=target.neighbors.map(prov).filter(function(x){
              return x.owner===p.owner&&x.id!==main.id;});
            if(!allies.length) return msgDlg("無法聯合出兵");
            pickProvince("<聯合出兵>聯合我方那一郡合攻",allies,function(ally){
              predictConfirm(target.id,70,function(){
                var defCands=strategyThreshold(p.id,target.id,70)===0?
                  target.neighbors.map(prov).filter(function(x){
                    return x.owner===target.owner;}):[];
                function go(defAlly){
                  S.acted[S.turnProv]=true;
                  startBattle(main.id,ally.id,target.id,defAlly,function(){ processNext(); });
                }
                /*第十七輪A17-286:守方真人時由守方選合守郡*/
                if(defCands.length&&isHuman(target.owner))
                  pickProvince("<聯合出兵>守方那一郡合守",defCands,function(pp){ go(pp.id); },
                    function(){ go(-1); });
                else go(defCands.length?defCands[defCands.length-1].id:-1);
              });
            },stratCancel);
          },stratCancel);
        },stratCancel); /*第十八輪C18-233*/
      }
    });
  }
  // ---------- AI（0d34十八步，round3_ai_settle §2） ----------
  var AI_BUDGET={
    0:[[2,30,20,20,20,0],[2,30,20,20,20,0],[2,30,20,20,20,0],[2,30,20,20,20,0]],
    1:[[2,30,15,20,20,0],[2,30,15,20,20,0],[2,30,15,20,20,0],[2,30,15,20,20,0]],
    2:[[2,40,20,10,20,0],[2,40,20,10,20,0],[2,40,20,10,20,0],[2,40,20,10,20,0]],
    3:[[2,50,20,10,15,0],[2,50,20,10,15,0],[2,50,20,10,15,0],[2,50,0,10,15,20]],
    4:[[2,50,20,20,15,0],[2,50,0,20,15,20],[2,50,20,20,15,0],[2,50,0,20,15,20]],
    5:[[2,50,20,20,15,0],[2,50,0,20,15,20],[2,50,0,20,15,20],[2,50,0,20,15,20]]
  };
  var AI_DISCOUNT=[1,1,1,1,0.9,0.75];
  var ATK_COEF=[0,1,0.9,0.9,0.8,0.7,0.75,0.7,0.75,0.7,0.6,1,0.9,0.9,0.8,0.7,0.75,0.7,0.75,0.7,0.6]; /*第十八輪C18-226:DG0x5430 index=difficulty,舊表右移一格*/
  var STRAT_COEF_AI=[0,30,42,53,63,74,82,89,95,100,100,39,48,56,64,71,78,84,90,95,100];
  function aiProvince(p,mode){
    mode=clamp(mode,0,5);
    var r=rulerBySlot(p.owner); if(!r) return null;
    var budget=p.gold;
    function setBudget(k){ budget=Math.trunc(AI_BUDGET[mode][S.month%4][k]*p.gold*0.01); }
    function spend(amount){
      var cost=Math.trunc(AI_DISCOUNT[mode]*amount);
      budget=Math.max(0,budget-cost); p.gold=Math.max(0,p.gold-cost);
      return cost;
    }
    var act=activeIn(p.id);
    if(!act.length) return null;
    var bestWis=act.reduce(function(a,g){return g.stats[1]>a.stats[1]?g:a;},act[0]);
    var bestWar=act.reduce(function(a,g){return g.stats[2]>a.stats[2]?g:a;},act[0]);
    var enemyNeigh=p.neighbors.map(prov).filter(function(x){return x.owner!==255&&x.owner!==p.owner;});
    var emptyNeigh=p.neighbors.map(prov).filter(function(x){return x.owner===255;});
    var friendNeigh=p.neighbors.map(prov).filter(function(x){return x.owner===p.owner;});
    var weakestEnemy=enemyNeigh.length?enemyNeigh.reduce(function(a,x){return x.troops100<a.troops100?x:a;},enemyNeigh[0]):null;
    var strongestEnemy=enemyNeigh.length?enemyNeigh.reduce(function(a,x){return x.troops100>a.troops100?x:a;},enemyNeigh[0]):null;
    /*第十一輪準備步(round3_ai_settle2.2):randMode與出兵門檻[2e6a]*/
    var randMode=rand(2*((S.difficulty-1)%10)+3);
    var DG5956=[1,1,1,0.9,0.9,0.8,0.8,0.7,0.7,0.6,0.6,0.9,0.9,0.8,0.8,0.8,0.7,0.7,0.6,0.6,0.5];
    var deployThreshold;
    if(mode<=2) deployThreshold=9999;
    else if(enemyNeigh.length>1)
      deployThreshold=Math.trunc(((randMode===1||randMode===2)?0.95:DG5956[S.difficulty])*strongestEnemy.troops100);
    else deployThreshold=idiv(act[act.length-1].troops,100)+1;
    // 步2 指定軍師（玩家君主跳過）
    if(r.type===2){
      var adv=advisorOf(r), thresh=adv?adv.stats[1]:79, chosen=null;
      G().generals.forEach(function(g){
        if(g.owner===r.slot&&(g.state===2||g.state===3)&&g.stats[1]>thresh) chosen=g;
      });
      if(chosen){
        if(adv&&adv.id!==chosen.id) adv.state=(adv.prov>=1&&adv.prov<=42&&prov(adv.prov).gov===adv.id)?2:3; /*第十八輪C18-034*/
        chosen.state=1; r.advisor=chosen.id;
      }
    }
    // 步3 指定太守
    var gov=p.gov>=0&&p.gov<350?gen(p.gov):null;
    if(r.type===2&&!(gov&&gov.state===0)&&act.length){
      if(gov&&gov.state===2)gov.state=3;
      p.gov=act[0].id; if(act[0].state===3)act[0].state=2;
    }
    // 步4 尋訪
    /*第十八輪C18-039~044:原版機率rand(10)>門檻(20/20/20/30/40/50%)*/
    if(rand(10)>[7,7,7,6,5,4][mode]){
      var thresh2=rand([65,65,65,45,20,20][mode])+[30,30,30,30,30,15][mode];
      if(bestWis.stats[1]>=thresh2){
        var hidden=gensIn(p.id).filter(function(g){return g.state===9;});
        if(hidden.length){ hidden[0].state=8; hidden[0].owner=255; }
      }
    }
    // 步5 登用在野（第十七輪A17-338:原版無預算設定,刪setBudget0）
    wildIn(p.id).slice().forEach(function(g){
      if(p.gold<30||activeIn(p.id).length>=50) return;
      spend(30);
      var resistance=idiv(g.stats[2],rand(4)+3)+idiv(g.stats[1],rand(4)+3);
      var lordGen=g.lord<350?gen(g.lord):null;
      if(lordGen&&lordGen.owner===p.owner) resistance=0;
      else if(lordGen&&lordGen.owner!==255) resistance=rand(10)+160;
      var gov2=p.gov>=0&&p.gov<350?gen(p.gov):null;
      var score=idiv(3*r.renwang+(gov2?gov2.stats[3]:0),3)+[0,0,0,10,20,40][mode];
      if(score>resistance){
        var base=idiv(r.renwang,2);
        if(base<=0) return; /*第七輪F265:同玩家式loyalty<=0拒絕*/
        g.loyalty=Math.min(100,base+rand(Math.max(1,base)));
        g.state=3; g.owner=p.owner; recalc(p);
      }
    });
    // 步6 訓練
    var div=[5,5,5,4,4,3][mode];
    activeIn(p.id).forEach(function(g){
      if(g.troops===0){g.train=0;return;}
      g.train=Math.min(100,g.train+idiv(idiv(g.stats[1],3)+idiv(g.stats[2],2),div));
    });
    // 步7 內政（土地/防洪；量式推導：(謀略-offset)/12、謀略/10）
    if(mode===5?rand(3)===2:rand(4)===3){
      var gain=idiv(Math.max(0,bestWis.stats[1]-[50,60,60,50,40,50][mode]),12);
      p.land=Math.min(100,p.land+(gain>0?gain:rand(2)));
    }
    if(rand(4)===3){
      p.flood=Math.max(0,p.flood-idiv(bestWis.stats[1],10));
    }
    // 步8 賞賜物品 mode>=3
    if(mode>=3){
      var prob=[0,0,0,40,60,80][mode];
      for(var item=1;item<=4;item++){
        while(rand(100)<=prob&&r.items[item]>rand(2)){
          var cand=activeIn(p.id).filter(function(g){
            var attr=item===1?g.stats[1]:item===2?g.stats[2]:g.stats[3];
            return (attr>rand(20)+60||g.state===0)&&attr<90;});
          if(!cand.length) break;
          var g2=cand[rand(cand.length)], before8=g2.stats.slice();
          r.items[item]--;
          if(item===1){g2.stats[1]+=rand(2)+2;}
          if(item===2){g2.stats[2]+=3;}
          if(item===3){g2.stats[3]+=5;}
          if(item===4){g2.stats[3]+=3;g2.stats[2]+=2;}
          for(var si=1;si<4;si++)g2.stats[si]=Math.max(before8[si],Math.min(90,g2.stats[si])); /*第七輪F270:cap90不降原>90*/
          if(g2.loyalty!==255)g2.loyalty=Math.min(100,g2.loyalty+rand(30)+
            idiv(item===1?g2.stats[1]:item===2?g2.stats[2]:g2.stats[3],2)); /*第七輪F270:忠誠依物品相關屬性*/
        }
      }
    }
    // 步9 買武器
    setBudget(0);
    activeIn(p.id).forEach(function(g){
      if(budget<=0||p.gold<=0||g.troops<=0) return;
      var need=Math.trunc((100-g.arm)*g.troops*0.01);
      var units=Math.min(need,budget*100);
      if(units<=0) return;
      spend(idiv(units,100));
      g.arm=Math.min(100,Math.trunc(((g.arm*g.troops*0.01)+units)/g.troops*100));
      if(g.arm===99)g.arm=100;
    });
    // 步10 徵兵（mode0電腦君主跳過）
    if(!(mode===0&&r.type===2)){
      setBudget(1);
      var avail=Math.max(0,p.pop100*100-3000);
      activeIn(p.id).forEach(function(g){
        if(budget<=0||avail<=0) return;
        var add=Math.min(TROOP_CAP[g.rank]-g.troops,budget,avail);
        if(add<=0) return;
        spend(add); avail-=add;
        p.pop100=Math.trunc((avail+3000)*0.01);
        var tT=Math.trunc(g.train*g.troops*0.01),tA=Math.trunc(g.arm*g.troops*0.01);
        g.troops+=add;
        g.train=Math.trunc(tT/g.troops*100); g.arm=Math.trunc(tA/g.troops*100);
      });
      recalc(p);
    }
    // 步11 空操作但設定k2預算（第十七輪A17-334）
    setBudget(2);
    // 步12 開倉賑民用k3（第十七輪A17-335:舊錯位一格）
    setBudget(3);
    var loyalTarget=[80,80,70,60,80,80][mode]+rand(20); /*第七輪F274*/
    if(p.loyal<loyalTarget&&budget>0){
      /*第十七輪A17-371/372/373:AI賑民花金不花米,cap=太守魅力/2,
        gain=min(trunc(rate*budget/(pop100/12)),cap),rate=(100-price)/10*/
      var gov3=p.gov>=0&&p.gov<350?gen(p.gov):null;
      var cap=gov3?idiv(gov3.stats[3],2):0;
      var rate12=(100-p.price)/10, divp=p.pop100/12;
      var gain2=divp>0?Math.min(Math.trunc(rate12*budget/divp),cap):cap;
      if(gain2>0){ spend(budget); p.loyal=Math.min(100,p.loyal+gain2); }
    }
    // 步13 賞賜金帛用k4（第十七輪A17-336）
    setBudget(4);
    activeIn(p.id).forEach(function(g){
      if(g.state===0||budget<=0||g.loyalty===255) return;
      var amount=Math.min(budget,Math.max(0,100-g.loyalty));
      if(amount<=0) return;
      spend(amount);
      var gov4=p.gov>=0&&p.gov<350?gen(p.gov):null;
      var den=Math.max(g.stats[1],g.stats[2]);
      if(den>0) g.loyalty=Math.min(100,Math.trunc(g.loyalty+
        (gov4?gov4.stats[3]:0)/den*amount*0.5)+[0,0,0,10,30,40][mode]);
      g.loyalty=Math.min(100,g.loyalty);
    });
    // 步14 登用他國 mode>=3
    if(mode>=3&&rand(10)>[0,0,0,6,3,1][mode]){
      setBudget(5); /*第十七輪A17-337:步14用k5,多數月份預算0*/
      if(budget>=100&&activeIn(p.id).length<50){
        var targets=G().generals.filter(function(g){
          return g.owner!==p.owner&&g.owner!==255&&g.state>=1&&g.state<=3;});
        if(targets.length){
          targets.sort(function(a,b){return a.loyalty-b.loyalty;});
          var tg=targets[0];
          spend(100);
          var lordR=rulerBySlot(tg.owner);
          var score2=idiv(3*gen(r.gid).stats[3]+4*r.renwang,6);
          var resistance2=tg.loyalty+idiv(tg.stats[2],10)+idiv(tg.stats[1],10);
          if(lordR){
            resistance2+=Math.max(0,idiv(lordR.renwang-50,3));
            if(lordR.renwang>=rand(5)+90) resistance2+=rand(idiv(lordR.renwang,2)); /*第七輪F278同玩家式*/
            if(tg.loyalty>=rand(7)+87) resistance2+=rand(30);
            if(lordR.items[0]>0)resistance2+=1000;
          }
          if(score2>resistance2){
            var oldP=prov(tg.prov);
            if(tg.state===1&&lordR&&lordR.advisor===tg.id) lordR.advisor=-1; /*第七輪F279*/
            tg.loyalty=clamp(idiv(100-tg.loyalty,2)+idiv(r.renwang,2),0,100);
            tg.owner=p.owner; tg.state=3; tg.prov=p.id;
            recalc(oldP); recalc(p);
            logMsg(r.name+"登用了"+tg.name);
          }
        }
      }
    }
    // 步15 謀略 mode>=3（偽書/策反）
    if(mode>=3&&rand([0,0,0,10,8,5][mode])===0){
      var adv2=advisorOf(r);
      if(adv2&&adv2.prov===p.id){
        /*第九輪B266/267:依序偽書+策反,目標隨機敵郡不限鄰接*/
        var enemyAll=G().provinces.filter(function(x){return x.owner!==255&&x.owner!==p.owner;});
        if(enemyAll.length){
          var target=enemyAll[rand(enemyAll.length)];
          if(strategyThreshold(p.id,target.id,adv2.stats[3])===0){
            fakeLetterEffect(target.id,adv2.stats[3],STRAT_COEF_AI[S.difficulty]);
            logMsg(r.name+"對"+target.name+"施偽書使疑");
          }
          var target2=enemyAll[rand(enemyAll.length)];
          if(strategyThreshold(p.id,target2.id,adv2.stats[3])===0){
            inciteEffect(target2.id,adv2.stats[3]);
            logMsg(r.name+"策反"+target2.name+"人民");
          }
        }
      }
    }
    // 步16 調整兵力（比例重分配，平均訓練/武裝）
    (function(){
      var list=activeIn(p.id);
      var total=list.reduce(function(a,g){return a+g.troops;},0);
      if(total<=0||!list.length) return;
      var avgTrain=idiv(list.reduce(function(a,g){return a+idiv(g.train*g.troops,100);},0)*100,total);
      var avgArm=idiv(list.reduce(function(a,g){return a+idiv(g.arm*g.troops,100);},0)*100,total);
      var capSum=list.reduce(function(a,g){return a+TROOP_CAP[g.rank];},0);
      /*第十八輪C18-164:每將troops<=TROOP_CAP[rank],末將亦cap;
        截斷餘額依清單序補給未滿者(分配序推導明標),total>capSum超額截斷*/
      var alloc=list.map(function(g){
        return Math.min(TROOP_CAP[g.rank],Math.trunc(total*TROOP_CAP[g.rank]/capSum)); });
      var remain=total-alloc.reduce(function(a,v){return a+v;},0);
      for(var ri=0;ri<list.length&&remain>0;ri++){
        var add=Math.min(TROOP_CAP[list[ri].rank]-alloc[ri],remain);
        alloc[ri]+=add; remain-=add;
      }
      list.forEach(function(g,i){
        g.troops=alloc[i];
        g.train=g.troops>0?avgTrain:0; g.arm=g.troops>0?avgArm:0;
      });
      recalc(p);
    })();
    // 步17 商業買賣米
    (function(){
      var targetRice=Math.min(30000,Math.trunc(p.troops100*(12+rand(10))));
      var rate=Math.max(1,idiv(100-p.price,[10,10,10,10,9,8][mode])); /*第十八輪C18-168定案:DG5656分派mode0-3除10/4除9/5除8(0b34:0178..0268),mode4/5匯率較好非較差*/
      if(p.rice<targetRice&&p.gold>0){
        var spendGold=Math.min(p.gold,idiv(targetRice-p.rice,rate));
        if(spendGold>0){ p.gold-=spendGold; p.rice=Math.min(30000,p.rice+spendGold*rate); }
      } else if(p.rice>targetRice&&p.gold<1000){
        var sell=Math.min(p.rice-targetRice,rate*(30000-p.gold));
        if(sell>0){ p.rice-=sell; p.gold=Math.min(30000,p.gold+idiv(sell,rate)); }
      }
    })();
    recalc(p);
    // 步18 軍事 mode>=3（第十七輪A12:照0a0e分流/門檻/transfer重寫）
    if(mode>=3&&p.troops100>=5){
      recalc(p);
      /*出兵將洗牌:i=0..n-1各與rand(n)交換;由尾端累計至門檻(A17-392/393)*/
      var shuffled=activeIn(p.id).slice();
      for(var si2=0;si2<shuffled.length;si2++){
        var sj=rand(shuffled.length),st=shuffled[si2]; shuffled[si2]=shuffled[sj]; shuffled[sj]=st;
      }
      var outbound=[],outTroops=0;
      for(var oi=shuffled.length-1;oi>=0&&outTroops<100*deployThreshold;oi--){
        outbound.push(shuffled[oi]); outTroops+=shuffled[oi].troops;
      }
      var out100=idiv(outTroops,100);
      /*供應門檻擋全分流:金>=STA16且米>=15*STA16,剩餘將>1(A17-396/397/398)*/
      var supplyOk=p.gold>=p.troops100&&p.rice>=15*p.troops100&&
        (shuffled.length-outbound.length)>1;
      function transfer(dst){
        /*占空/移友經transfer重選將(A17-410):重洗牌尾端累計,至少留1將,
          目的50人cap修剪,攜帶金米依出兵兵力比例(A17-411/412/413)*/
        var list=activeIn(p.id).slice();
        for(var i=0;i<list.length;i++){ var j=rand(list.length),t=list[i]; list[i]=list[j]; list[j]=t; }
        var movers=[],mt=0;
        for(var k=list.length-1;k>=1&&mt<100*deployThreshold;k--){
          movers.push(list[k]); mt+=list[k].troops;
        }
        while(movers.length&&dst.active+movers.length>50) movers.pop();
        if(!movers.length) return null;
        var srcT=Math.max(1,p.troops100*100);
        var gold=Math.min(30000-dst.gold,Math.trunc(p.gold/srcT*mt));
        var rice=Math.min(30000-dst.rice,Math.trunc(p.rice/srcT*mt));
        movers.forEach(function(g){ g.prov=dst.id; });
        p.gold-=gold; p.rice-=rice;
        dst.gold=clamp(dst.gold+gold,0,30000); dst.rice=clamp(dst.rice+rice,0,30000);
        recalc(p); recalc(dst);
        return {done:true};
      }
      function occupyEmpty(){
        if(!emptyNeigh.length) return null;
        var dst=emptyNeigh[rand(emptyNeigh.length)];
        var res=transfer(dst);
        if(res) logMsg(r.name+"佔領無主郡"+dst.name);
        return res;
      }
      function moveToFriend(){
        if(!friendNeigh.length) return null;
        var dst=friendNeigh[rand(friendNeigh.length)]; /*A17-404:友鄰均勻隨機*/
        var res=transfer(dst);
        if(res) logMsg(r.name+"調動軍隊至友郡"+dst.name);
        return res;
      }
      function attackEnemy(){
        if(!enemyNeigh.length) return null;
        /*目標(A17-406/407/409):r=rand(850),門檻=((難度-1)%10+1)*100,
          門檻<r隨機否則最弱;只選一次,判定失敗不重擲*/
        var rr=rand(850), thr=((S.difficulty-1)%10+1)*100;
        var target=thr<rr?enemyNeigh[rand(enemyNeigh.length)]:weakestEnemy;
        if(Math.trunc(ATK_COEF[S.difficulty]*out100)>=target.troops100){
          logMsg(r.name+"從"+p.name+"攻打"+target.name);
          return {battle:[p.id,-1,target.id,-1],
                  outbound:outbound.map(function(g){return g.id;})};
        }
        return null;
      }
      var res18=null;
      if(supplyOk){
        /*分流不三路互fallback;失敗且無敵鄰才再移友(A17-402)*/
        if(randMode===2) res18=occupyEmpty();
        else if(randMode===1) res18=moveToFriend();
        else res18=attackEnemy();
        if(!res18&&!enemyNeigh.length) res18=moveToFriend();
      }
      if(res18&&res18.battle) return res18;
    }
    return null;
  }

  // ---------- 戰場（1d15/2044/23e7/2534/2662/29d6，round3_battle） ----------
  var MOVE_COST=[999,999,3,4,6,3,3,2,3,2,2,2,2,999,999,999];
  var PLACE_OK=[-1,-1,0,-1,-1,0,0,0,0,0,-1,-1,-1,-1,-1,-1];
  var ARROW_PASS=[0,0,1,1,1,0,0,1,1,1,0,0,0,0,0,0];
  var ATK_TERRAIN=[0,0,30,20,15,35,30,25,20,20,0,0,0,0,0,0];
  var DEF_TERRAIN=[0,0,30,18,15,45,35,20,25,20,0,0,0,0,0,0];
  var ARROW_TERRAIN=[0,0,5,16,20,7,8,12,9,13,0,0,0,0,0,0];
  var MODE_COEF=[80,100,150,200,250,300,350,400];
  var STRAT_GOLD=[600,500,100,400,300,200];
  var STRAT_WIS=[80,75,60,60,70,65];
  var STRAT_RAND=[10,8,2,2,4,6];
  var STRAT_NAMES=["火攻","水渰","陷阱","誘敵","燒糧","圍攻"];
  var FIRE_T=[25,15,5,15,20,55,35,45,17235,12359]; /*第十八輪B18-188/189:索引cell&0xd,DG0x8382實讀,lo8/9讀SCG字串word ratio必cap0.9原版行為*/
  var WATER_T=[20,2,2,25,30,35,55,75,17235,12615]; /*第十八輪B18-196/197:DG0x83a6實讀,同上*/
  var SUB_ATK_T=[0,0,20,8,6,27,25,20,16,15,0,0,0,0,0,0];
  var SUB_DEF_T=[0,0,22,9,8,40,30,17,22,16,0,0,0,0,0,0];
  var TROOP_BONUS=[
    [0,0,0,0,0,0,0,5,5,0,0,0,0,0,0,0],[0,0,10,0,0,0,0,0,0,0,0,0,0,0,0,0],
    [0,0,0,10,10,0,0,0,0,0,0,0,0,0,0,0],[0,0,10,0,0,0,0,5,5,0,0,0,0,0,0,0],
    [0,0,0,10,10,0,0,5,5,0,0,0,0,0,0,0],[0,0,10,10,10,0,0,0,0,0,0,0,0,0,0,0],
    [0,0,12,13,15,8,8,6,6,5,0,0,0,0,0,0]];
  /*第十四輪:DX表DG 0x7dd8實讀奇偶欄相同[-1,0,1,-1,0,1](舊奇欄抄錯致奇欄移動方向亂);DY DG 0x7df0*/
  var DX=[[-1,0,1,-1,0,1],[-1,0,1,-1,0,1]];
  var DY=[[0,1,0,-1,-1,-1],[1,1,1,0,-1,0]];
  var SIDE_NAMES=["主守軍","助守軍","主攻軍","助攻軍"];
  var ARMY_NAMES=["中軍","先鋒","左軍","右軍","後軍"];
  var B=null;
  function hexNeighbors(x,y){
    var out=[];
    for(var d=0;d<6;d++){
      var nx=x+DX[x&1][d], ny=y+DY[x&1][d];
      if(nx>=0&&nx<12&&ny>=0&&ny<10) out.push({x:nx,y:ny,dir:d});
    }
    return out;
  }
  function terrainAt(x,y){ return B.terrain[y*12+x]; }
  function armyAt(x,y){
    for(var s=0;s<4;s++)for(var a=0;a<5;a++){
      var ar=B.sides[s].armies[a];
      if(ar.members.length&&ar.x===x&&ar.y===y) return {side:s,army:a,obj:ar};
    }
    return null;
  }
  function sumTroops(ms){ return ms.reduce(function(a,g){return a+Math.max(0,fin(g.troops,0));},0); }
  function armyPower(ms){
    var T=sumTroops(ms); if(T<=0)return 0;
    var s=ms.reduce(function(a,g){
      return a+Math.trunc((idiv(5*g.arm,20)+idiv(14*g.stats[2],20)+0.05*g.train)*g.troops*0.01+0.5);},0);
    return Math.trunc(s/T*100+0.5);
  }
  function armyMoveMax(ms){
    var T=sumTroops(ms); if(T<=0)return 2;
    var s=ms.reduce(function(a,g){
      return a+Math.trunc((0.75*g.train+idiv(g.arm,4))*g.troops*0.01+0.5);},0);
    return Math.trunc(s/T*10+0.5)+2;
  }
  function armyArrows(ms){
    var T=sumTroops(ms); if(T<=0)return 0;
    var s=ms.reduce(function(a,g){return a+Math.trunc(g.arm*g.troops*0.01+0.5);},0);
    return idiv(Math.trunc(s/T*100+0.5),20);
  }
  function recomputeArmy(ar){
    /*第十八輪B18-080:每軍前僅重算戰力(3148);moveMax/arrows初始化定值,戰中不重算*/
    ar.power=armyPower(ar.members);
    if(ar.moveLeft===undefined) ar.moveLeft=ar.moveMax;
  }
  function initArmyStats(ar){ /*allocateSide/招降入軍時定值*/
    ar.moveMax=armyMoveMax(ar.members); ar.arrows=armyArrows(ar.members);
    recomputeArmy(ar);
  }
  function sideTroops100(side){
    var t=0;
    side.armies.forEach(function(ar){ t+=sumTroops(ar.members); });
    return idiv(t+99,100);
  }
  function sideGenCount(side){
    return side.armies.reduce(function(a,ar){return a+ar.members.length;},0);
  }
  function launchBattleCmd(p){
    var srcList=(p.gov>=0&&p.gov<350&&gen(p.gov).state===0)?
      G().provinces.filter(function(x){return x.owner===p.owner;}):[p];
    pickProvince("從那一郡攻打",srcList,function(src){
      var targets=src.neighbors.map(prov).filter(function(x){
        return x.owner!==255&&x.owner!==src.owner;});
      if(!targets.length) return msgDlg("鄰郡無可攻打之敵（不能攻打無主郡）。");
      pickProvince("攻打那一郡",targets,function(dst){
        advice(function(){
          S.acted[S.turnProv]=true;
          startBattle(src.id,-1,dst.id,-1,function(){ processNext(); });
        },361);
      });
    });
  }
  function setupSides(atkMain,atkAlly,defMain,defAlly){
    var provIds=[defMain,defAlly,atkMain,atkAlly];
    var sides=provIds.map(function(pid,si){
      var p=pid>=1?prov(pid):null;
      return {side:si,prov:pid,owner:p?p.owner:255,gold:0,rice:0,commander:-1,
        armies:[0,1,2,3,4].map(function(a){
          return {army:a,members:[],x:-1,y:-1,state:0,arrows:0,power:0,
                  moveMax:2,moveLeft:2,morale:[100,90,80,80][si]};})};
    });
    return sides;
  }
  function allocateSide(side,members,carryGold,carryRice,assignment){
    var p=prov(side.prov);
    side.gold=carryGold; side.rice=carryRice;
    p.gold-=carryGold; p.rice-=carryRice;
    var count=members.length;
    if(count){
      var base=idiv(count-1,5), rem=count-5*base;
      var caps=[0,1,2,3,4].map(function(i){return base+(i<rem?1:0);});
      if(assignment){ /*第十七輪:真人逐將分配(軍別+軍內序照選序)*/
        members.forEach(function(g){ side.armies[assignment[g.id]].members.push(g); });
      } else {
        var idx=0;
        for(var a=0;a<5;a++)for(var i=0;i<caps[a]&&idx<count;i++)
          side.armies[a].members.push(members[idx++]);
      }
      /*第十八輪B18-312:非空軍向前壓縮(1d15:0c4a),保持軍內序;統帥=中軍首將*/
      var nonempty=side.armies.map(function(ar){return ar.members;})
        .filter(function(ms){return ms.length;});
      side.armies.forEach(function(ar,i){ ar.members=nonempty[i]||[]; });
      // 君主換到中軍首位
      for(var a2=0;a2<5;a2++){
        var li=side.armies[a2].members.findIndex(function(g){return g.state===0;});
        if(li>=0){
          if(a2!==0){ /*第七輪F158:君主所在軍與中軍整軍交換(1d15:0e98)*/
            var tmpM=side.armies[0].members;
            side.armies[0].members=side.armies[a2].members;
            side.armies[a2].members=tmpM;
          }
          var lord=side.armies[0].members.splice(
            side.armies[0].members.findIndex(function(g){return g.state===0;}),1)[0];
          side.armies[0].members.unshift(lord);
          break;
        }
      }
      side.commander=side.armies[0].members.length?side.armies[0].members[0].id:-1;
    }
    side.armies.forEach(function(ar){
      initArmyStats(ar); ar.moveLeft=ar.moveMax;
      ar.members.forEach(function(g){
        /*第十一輪G2:參戰將GEN+19=0,來源郡存_srcProv,戰後依處置寫回*/
        sanitizeGen(g); g._inBattle=true; g._srcProv=side.prov; g.prov=0;
      });
    });
    /*來源太守重選:太守參戰離郡後由留守將接任(recalc依太守定owner)*/
    if(side.prov>=1) recalc(prov(side.prov));
  }
  function aiAllocate(side){
    if(side.prov<1) return;
    var p=prov(side.prov), members=activeIn(side.prov).slice();
    /*第十一輪步18出兵將累計名單:主攻軍照名單出兵*/
    if(side.side===2&&B&&B.outboundIds&&B.outboundIds.length){
      var ob=B.outboundIds.map(gen).filter(function(g){return g&&g.prov===side.prov;});
      if(ob.length) members=ob;
    }
    if(side.side!==0&&members.length>1&&!(side.side===2&&B&&B.outboundIds&&B.outboundIds.length)){
      // 留守目標（原版2e6a語意未解，近似留守約三成兵力，明標推測）
      var total=sumTroops(members), target=Math.trunc(total*0.3), removed=0;
      for(var i=members.length-1;i>=0;i--){
        var j=rand(members.length), t=members[i]; members[i]=members[j]; members[j]=t;
      }
      var keep=members.slice();
      for(var k=keep.length-1;k>=0&&removed<target&&keep.length>1;k--){
        removed+=keep[k].troops; keep.splice(k,1);
      }
      members=keep;
    }
    var totalTroops=sumTroops(members);
    var carryGold,carryRice;
    if(side.side===0){ carryGold=p.gold; carryRice=p.rice; }
    else if(p.troops100>0){
      carryGold=Math.trunc(p.gold/p.troops100*totalTroops*0.01);
      carryRice=Math.trunc(p.rice/p.troops100*totalTroops*0.01);
    } else { carryGold=p.gold; carryRice=p.rice; }
    allocateSide(side,members,clamp(carryGold,0,p.gold),clamp(carryRice,0,p.rice));
  }
  function eligibleCells(side,armyIdx){
    var defP=prov(B.defMain), out=[];
    for(var y=0;y<10;y++)for(var x=0;x<12;x++){
      var cell=terrainAt(x,y);
      if(cell===0xff) continue;
      var hi=cell>>4, lo=cell&15;
      if(PLACE_OK[lo]<0) continue;
      if(side===0){ if(hi<10) continue; }
      else {
        if(hi>=10) continue;
        if(defP.neighbors[hi]!==B.sides[side].prov) continue;
      }
      if(armyAt(x,y)) continue;
      out.push({x:x,y:y,hi:hi});
    }
    return out;
  }
  function startBattle(atkMain,atkAlly,defMain,defAlly,cb){
    var sides=setupSides(atkMain,atkAlly,defMain,defAlly);
    sides.forEach(function(sd){ sd._pool=sd.prov>=1?activeIn(sd.prov).slice():[]; });
    B={atkMain:atkMain,atkAlly:atkAlly,defMain:defMain,defAlly:defAlly,sides:sides,
       terrain:prov(defMain).terrain.slice(),weather:rand(3),day:1,cb:cb,
       log:[],rulerDown:{},captured:[],phase:"setup",sub:null,
       sideIdx:0,armyOrderIdx:0,cur:null,
       outboundIds:S._nextOutbound||null,setupIdx:0,placeIdx:0,placeSide:-1,placeArmy:-1,
       atkOwnerName:ownerName(prov(atkMain)),defOwnerName:ownerName(prov(defMain))};
    S._nextOutbound=null;
    battleLog(prov(atkMain).name+" 攻打 "+prov(defMain).name);
    /*第十三輪戰役入口:SCG06+攻守太守對峙(battle§1/1.1),等待後才整編/結算*/
    if(!S._fastForward&&!(S.demo&&!S.watchBattle)&&
       (sides.some(function(sd){return sd.prov>=1&&isHuman(sd.owner);})||S.watchBattle)){
       /*第十七輪C:關閉看電腦戰役時全AI戰役不逐場對峙停頓*/
      var _atkGov=prov(atkMain).gov,_defGov=prov(defMain).gov;
      var _ag=_atkGov>=0&&_atkGov<350?gen(_atkGov):null,_dg=_defGov>=0&&_defGov<350?gen(_defGov):null;
      S.scene="battle-prelude";
      el('<div class="panel-screen"><h1>'+esc(prov(atkMain).name)+' 攻打 '+esc(prov(defMain).name)+'</h1>'+
        '<img src="image/SCG06.IMG.png" alt="" style="max-width:90%;image-rendering:pixelated">'+
        '<div style="display:flex;justify-content:space-around;font-size:20px;font-weight:700">'+
        '<span>'+(_ag?faceOrNone(_ag,"setup-face"):"")+esc(_ag?_ag.name:"")+'（'+esc(B.atkOwnerName)+'）</span>'+
        '<span>'+(_dg?faceOrNone(_dg,"setup-face"):"")+esc(_dg?_dg.name:"")+'（'+esc(B.defOwnerName)+'）</span></div>'+
        '<div class="cmd-grid" id="cmds"></div></div>');
      var _cont=function(){ startBattleBody(); };
      dlgState={ok:_cont};
      cmdArea('<button data-act="ok" data-key="Enter">繼續</button>');
      var _pms=S.demo?Math.max(100,delayMs()||200):delayMs();
      if(_pms!==null) setTimeout(function(){ if(S.scene==="battle-prelude")_cont(); },_pms);
      return;
    }
    startBattleBody();
    function startBattleBody(){
    var humanSides=sides.filter(function(sd){
      return sd.prov>=1&&isHuman(sd.owner);});
    if(!humanSides.length){
      /*第十七輪B17-496/497:AI對AI整編序2,3,1,0且不紮寨(1ba7型)*/
      [2,3,1,0].forEach(function(si){ aiAllocate(B.sides[si]); });
      B.sides.forEach(function(sd){ sd.armies.forEach(function(ar,ai){
        if(ar.members.length){ ar.x=ai; ar.y=sd.side; } }); }); /*自動結算用佔位座標,非紮寨*/
      B.phase="auto";
      if(S.watchBattle&&!S.demo){
        playSong(3);
        showBattle("查看電腦戰役："+prov(B.atkMain).name+"（"+B.atkOwnerName+"）攻 "+
          prov(B.defMain).name+"（"+B.defOwnerName+"）");
        waitBattle(function(){ autoBattle(true); });
      } else autoBattle(false);
      return;
    }
    playSong(3); // 戰場播戰鼓
    nextSetupSide();
    }
  }
  /*戰場停頓:依延時節拍,可點按跳過*/
  function waitBattle(cb){
    if(S._fastForward) return cb();
    var done=false,timer=null;
    function go(){ if(done)return; done=true; if(timer)clearTimeout(timer); cb(); }
    dlgState={ok:go};
    cmdArea('<button data-act="ok" data-key="Enter">繼續</button>');
    var _ms=S.demo?Math.max(100,delayMs()||200):delayMs();
    if(_ms!==null) timer=setTimeout(go,_ms); /*第十三輪:延時0等待按鍵*/
  }
  /*整編逐side 2→3→0→1:只顯示當前side,AI到其順序才整編,多人不互看*/
  function nextSetupSide(){
    var order=[2,3,0,1];
    while(B.setupIdx<4){
      var si=order[B.setupIdx++], sd=B.sides[si];
      if(sd.prov<1) continue;
      if(isHuman(sd.owner)){ showBattleSetupSide(sd); return; }
      aiAllocate(sd);
      S.scene="battle-setup";
      el('<div class="panel-screen"><h1>戰役：'+esc(prov(B.atkMain).name)+' 攻 '+
        esc(prov(B.defMain).name)+'</h1>'+
        '<h2 style="color:#ffff55">'+SIDE_NAMES[si]+'（'+esc(prov(sd.prov).name)+'）電腦整編中…</h2>'+
        '<div class="cmd-grid" id="cmds"></div></div>');
      waitBattle(nextSetupSide);
      return;
    }
    B.phase="place"; B.placeIdx=0;
    nextPlaceSide();
  }
  function showBattleSetupSide(sd){
    /*第十七輪E2:逐將選軍(1d15:0fba) 分配那一位->分到那一軍(1-5),超cap拒絕,
      主守全分配/他side>=1可結束確認,耗米提示僅有軍師,統領確認答N重選*/
    S.scene="battle-setup";
    var p=prov(sd.prov);
    var members=sd._pool.filter(function(g){return g.prov===sd.prov&&g.state>=0&&g.state<=3;});
    if(!members.length) members=activeIn(sd.prov);
    if(members.length>50) members=members.slice(0,50);
    var r=rulerBySlot(sd.owner);
    var count=members.length, base=idiv(Math.max(0,count-1),5), rem=count-5*base;
    var caps=[0,1,2,3,4].map(function(i){return base+(i<rem?1:0);});
    var assignment={}, order=[], sel=null;
    function assignedList(){ return order.map(function(id){
      return members.filter(function(g){return g.id===id;})[0]; }); }
    function armyCount(a){ return order.filter(function(id){return assignment[id]===a;}).length; }
    function render(msg){
      var unassigned=members.filter(function(g){return assignment[g.id]===undefined;});
      var assigned=assignedList();
      var commander=assigned.filter(function(g){return g.state===0;})[0]||assigned[0];
      var adv=r&&r.advisor>=0;
      var html='<div class="panel-screen"><h1>戰役：'+esc(prov(B.atkMain).name)+' 攻 '+
        esc(prov(B.defMain).name)+'</h1>'+
        '<h2 style="color:#ffff55;margin:10px 0">整編 '+SIDE_NAMES[sd.side]+'（'+esc(p.name)+
        '，'+esc(r?r.name:"")+'）</h2>'+
        (msg?'<p class="note" style="color:#ff8888">'+esc(msg)+'</p>':"")+
        '<p class="note">'+ARMY_NAMES.map(function(nm,a){
          return nm+" "+armyCount(a)+"/"+caps[a]+" 兵"+sumTroops(assigned.filter(
            function(g){return assignment[g.id]===a;})); }).join("　")+'</p>'+
        (sel?'<p>將'+esc(sel.name)+'分到那一軍(1-5):</p><div class="opts">'+
          ARMY_NAMES.map(function(nm,a){
            return '<button data-army="'+a+'" data-key="'+(a+1)+'">'+(a+1)+'.'+nm+
              '（'+armyCount(a)+'/'+caps[a]+'）</button>'; }).join("")+
          '<button id="setup-back" data-key="0">0.取消</button></div>'
        :'<p>分配那一位將軍(1-'+unassigned.length+'):</p><div class="setup-gens">'+
          unassigned.map(function(g){
            return '<button class="pick-gen" data-gen="'+g.id+'">'+faceOrNone(g,"setup-face")+
              '<span>'+esc(g.name)+' 兵'+g.troops+'</span></button>'; }).join("")+'</div>')+
        '<label>攜帶金 <input type="number" id="carry-gold" value="'+p.gold+
          '" min="0" max="'+p.gold+'"'+(sd.side===0?" disabled":"")+'></label> '+
        '<label>攜帶米 <input type="number" id="carry-rice" value="'+p.rice+
          '" min="0" max="'+p.rice+'"'+(sd.side===0?" disabled":"")+'></label>'+
        (adv?'<p class="note">30日須耗用'+(Math.ceil(sumTroops(assigned)/100)*10)+'米。</p>':"")+
        '<p class="note">主守全員參戰全帶金米；其他side至少分配1將可結束。逐side整編，只顯示本方。</p>'+
        '<div class="opts"><button id="battle-go">分配完畢（'+SIDE_NAMES[sd.side]+'）</button></div></div>';
      el(html);
      screen.querySelectorAll("[data-gen]").forEach(function(btn){
        btn.onclick=function(){ sel=gen(+btn.dataset.gen); render(); }; });
      screen.querySelectorAll("[data-army]").forEach(function(btn){
        btn.onclick=function(){
          var a=+btn.dataset.army;
          if(armyCount(a)>=caps[a]){ render(ARMY_NAMES[a]+"已達上限"+caps[a]+"人。"); return; }
          assignment[sel.id]=a; order.push(sel.id); sel=null; render();
        }; });
      var bk=document.getElementById("setup-back");
      if(bk) bk.onclick=function(){ sel=null; render(); };
      document.getElementById("battle-go").onclick=function(){
        var assigned2=assignedList();
        if(sd.side===0&&assigned2.length<members.length)
          return render("主守軍必須全部分配（"+assigned2.length+"/"+members.length+"）。");
        if(!assigned2.length) return render("至少分配一位將軍。");
        var cg=sd.side===0?p.gold:clamp(parseInt(document.getElementById("carry-gold").value||"0",10)||0,0,p.gold);
        var cr=sd.side===0?p.rice:clamp(parseInt(document.getElementById("carry-rice").value||"0",10)||0,0,p.rice);
        var cmd=assigned2.filter(function(g){return g.state===0;})[0]||assigned2[0];
        el('<div class="panel-screen"><h1>整編確認</h1><p style="font-size:20px">'+
          esc(cmd.name)+'統領'+assigned2.length+'位將軍帶'+cg+'金 '+cr+'米確認(Y/N)</p>'+
          '<div class="opts"><button id="setup-yes" data-key="y">Y.確認</button>'+
          '<button id="setup-no" data-key="n">N.重選</button></div></div>');
        document.getElementById("setup-yes").onclick=function(){
          allocateSide(sd,assigned2,cg,cr,assignment); nextSetupSide(); };
        document.getElementById("setup-no").onclick=function(){ render(); };
      };
    }
    render();
  }
  function choosePlaceCell(si,ai){
    var cells=eligibleCells(si,ai), chosen=null;
    if(si===0){
      var pref=cells.filter(function(c){return c.hi===10+ai;});
      chosen=pref.length?pref[pref.length-1]:(cells.length?cells[cells.length-1]:null);
    } else chosen=cells.length?cells[cells.length-1]:null;
    /*第十八輪B18-311:無資格格不放置(1d15:2510),移除違資格fallback*/
    return chosen;
  }
  function placeSideAI(si){
    B.sides[si].armies.forEach(function(ar,ai){
      if(!ar.members.length||ar.x>=0) return;
      var chosen=choosePlaceCell(si,ai);
      if(chosen){ ar.x=chosen.x; ar.y=chosen.y; }
    });
  }
  /*紮寨逐side 2→3→1→0逐軍:未放置軍團不預置不顯示,真人逐軍點格確認*/
  function nextPlaceSide(){
    var order=[2,3,1,0];
    while(B.placeIdx<4){
      var si=order[B.placeIdx++], sd=B.sides[si];
      if(sd.prov<1||!sd.armies.some(function(ar){return ar.members.length;})) continue;
      B.placeSide=si;
      if(isHuman(sd.owner)){ B.placeArmyIdx=0; nextPlaceArmy(); return; }
      placeSideAI(si);
      showBattle("紮寨："+SIDE_NAMES[si]+"（"+prov(sd.prov).name+"）已放置。");
      waitBattle(nextPlaceSide);
      return;
    }
    B.phase="fight"; B.sideIdx=0; B.armyOrderIdx=0; B.placeSide=-1; B.weather=rand(3); /*第十三輪:主迴圈初始化重擲天氣*/
    battleLog("戰鬥開始 第1日");
    showBattle();
    nextArmy();
  }
  function placePrompt(msg){
    var si=B.placeSide, ai=B.placeArmy, ar=B.sides[si].armies[ai];
    var head=ar.members.length?ar.members[0].name:"";
    showBattle(msg||("紮寨 "+SIDE_NAMES[si]+ARMY_NAMES[ai]+"（"+head+"）\n點可紮寨格確認放置。"));
    dlgState={auto:function(){
      var chosen=choosePlaceCell(si,ai);
      if(chosen){ ar.x=chosen.x; ar.y=chosen.y; nextPlaceArmy(); }
      else placePrompt("此軍無可紮寨資格格，未放置。\n紮寨 "+
        SIDE_NAMES[si]+ARMY_NAMES[ai]+"：點可紮寨格確認放置。");
    },skip:function(){ nextPlaceArmy(); }};
    cmdArea('<button data-act="auto">建議位置（追加輔助）</button>'+
      (eligibleCells(si,ai).length?"":'<button data-act="skip">未放置繼續（追加防軟鎖）</button>'));
  }
  function nextPlaceArmy(){
    var si=B.placeSide, sd=B.sides[si];
    while(B.placeArmyIdx<5){
      var ai=B.placeArmyIdx++, ar=sd.armies[ai];
      if(!ar.members.length||ar.x>=0) continue;
      B.placeArmy=ai;
      placePrompt();
      return;
    }
    nextPlaceSide();
  }
  function battleLog(m){ B.log.push(m); if(B.log.length>200)B.log.shift(); logMsg(m); }
  function showBattle(msg){
    S.scene="battle";
    var defP=prov(B.defMain);
    var sideInfo=B.sides.map(function(sd){
      if(sd.prov<1) return "";
      if(B.phase==="place"&&sd.side!==B.placeSide) return ""; /*紮寨中不顯示他方資訊*/
      var r=rulerBySlot(sd.owner);
      return '<span class="bside" style="color:'+EGA[[11,11,12,13][sd.side]]+'">'+
        (r&&r.face<256?face(r.face,"bside-face"):"")+
        SIDE_NAMES[sd.side]+" "+esc(r?r.name:"")+"軍 "+sideGenCount(sd)+"將 兵"+
        (sideTroops100(sd)*100)+" 金"+sd.gold+" 米"+sd.rice+"</span>";
    }).join("　");
    el('<div class="battle-screen"><div class="battle-head">'+
       esc(defP.name)+" "+ZHOU[defP.zhou]+" "+defP.id+"　天氣"+
       ["晴","雨","風"][B.weather]+"　第"+B.day+"日<br>"+sideInfo+"</div>"+
       '<div class="battle-main"><canvas id="battlecv" width="640" height="408"></canvas></div>'+
       '<div id="dialog" class="battle-dialog"></div>'+'<div class="battle-log" id="blog">'+esc((msg?msg+"\n":"")+B.log.slice(-30).join("\n")).replace(/\n/g,"<br>")+'</div>'+
       '<div class="cmd-grid" id="cmds"></div></div>');
    drawBattle();
    var blog=document.getElementById("blog"); if(blog) blog.scrollTop=blog.scrollHeight;
    setTimeout(function(){ if(S.scene==="battle")drawBattle(); },60); /*第十輪:佈局定案後重繪等比*/
    var canvas=document.getElementById("battlecv");
    /*第十五輪（張書維真機回報：戰爭地圖格子被拉長）：canvas以CSS填滿容器，
      按鈕列列數/對話/log高度變動（休息Y/N、選單切換）會改變容器高度，
      舊bitmap被CSS垂直拉伸、圖塊48x32變長方形。容器尺寸一變就重繪等比。*/
    if(window.ResizeObserver&&canvas){
      var lastW=canvas.clientWidth,lastH=canvas.clientHeight;
      new ResizeObserver(function(){
        if(S.scene!=="battle"||!document.getElementById("battlecv")) return;
        var w=canvas.clientWidth,h=canvas.clientHeight;
        if(w&&h&&(w!==lastW||h!==lastH)){ lastW=w; lastH=h; drawBattle(); }
      }).observe(canvas);
    }
    layoutBattleMain();
    canvas.onclick=function(ev){
      if(B.phase!=="place"&&B.phase!=="move") return;
      var rect=canvas.getBoundingClientRect();
      /*第十六輪:點擊反算改用drawBattle存的_geo(有效範圍放大後座標)*/
      var geo=canvas._geo;
      if(!geo||!geo.s) return;
      var mx=(ev.clientX-rect.left-geo.ox)/geo.s, my=(ev.clientY-rect.top-geo.oy)/geo.s;
      var best=null,bd=1e18;
      for(var y=0;y<10;y++)for(var x=0;x<12;x++){
        var px=x*48+56+24, py=y*32+36+(x&1?16:0)+16;
        var d=(px-mx)*(px-mx)+(py-my)*(py-my);
        if(d<bd){bd=d;best={x:x,y:y};}
      }
      if(!best) return;
      if(B.phase==="place") placeClick(best);
      else if(B.phase==="move") moveClick(best);
    };
    /*紮寨指令由placePrompt/waitBattle設定,不再自由拖移+開始戰鬥鈕*/
  }
  var tileImgs={};
  /*第十六輪（張書維指定：有效地圖範圍放最大）：
    有效範圍=非0xff格（+已放置部隊/單位）的邊界框。兩種形狀實讀data.js：
    12欄x7列(bbox576x224)與8欄x10列(384x336，如鄴郡cols8-11全ff)。
    舊版連ff戰場外以592x352整框縮小，8欄郡豎版有效寬僅64.9%。
    改以有效邊界框等比放大至填滿canvas，圖塊仍48x32不變形；
    ff格與剩餘空間仍草地延伸壓暗（第十輪規格）。*/
  function battleBBox(){
    var terr=B.sub?B.sub.terrain:B.terrain;
    var x0=99,x1=-1,top=1e9,bot=-1e9;
    function add(cx,cy){
      if(cx<0||cy<0) return;
      if(cx<x0)x0=cx; if(cx>x1)x1=cx;
      var py=cy*32+36+(cx&1?16:0);
      if(py<top)top=py; if(py+32>bot)bot=py+32;
    }
    for(var yy=0;yy<10;yy++)for(var xx=0;xx<12;xx++)
      if(terr[yy*12+xx]!==0xff) add(xx,yy);
    if(B.sub) B.sub.units.forEach(function(u){ add(u.x,u.y); });
    else B.sides.forEach(function(sd){ sd.armies.forEach(function(ar){
      if(ar.members.length) add(ar.x,ar.y); }); });
    if(x1<0){ x0=0;x1=11;top=36;bot=372; }
    return {left:x0*48+56,right:(x1+1)*48+56,top:top,bottom:bot,
            w:(x1-x0+1)*48,h:bot-top,cols:x1-x0+1};
  }
  /*豎版：戰場區高度收至有效範圍等比高度（滿寬），不留上下大片草地延伸，
    多出高度給訊息列與大按鈕。橫版/桌機維持flex填滿。*/
  function layoutBattleMain(){
    var main=document.querySelector(".battle-main"); if(!main||!B) return;
    if(window.innerHeight>window.innerWidth){
      var bb=battleBBox(), scr=document.getElementById("screen");
      var w=scr?scr.clientWidth:window.innerWidth;
      var h=Math.min(w*bb.h/bb.w,window.innerHeight*0.58);
      main.style.flex="none"; main.style.height=Math.round(h)+"px";
    }else{
      main.style.flex=""; main.style.height="";
    }
  }
  function drawBattle(){
    var canvas=document.getElementById("battlecv"); if(!canvas) return;
    // 第五輪：戰場 canvas 內部解析度隨顯示尺寸拉大，文字不糊
    var dpr=window.devicePixelRatio||1;
    if(canvas.clientWidth){ canvas.width=Math.round(canvas.clientWidth*dpr);
      canvas.height=Math.round(canvas.clientHeight*dpr); }
    var x=canvas.getContext("2d");
    // 第十輪：原版圖塊48x32（EICON表頭證實）等比不變形；第十六輪改以
    // 有效邊界框（+2px邊）等比放大填滿canvas，剩餘草地延伸壓暗。
    var bb=battleBBox(),pad=2;
    var W=canvas.width,H=canvas.height;
    var sc=Math.min(W/(bb.w+pad*2),H/(bb.h+pad*2));
    var ox=(W-(bb.w+pad*2)*sc)/2-(bb.left-pad)*sc;
    var oy=(H-(bb.h+pad*2)*sc)/2-(bb.top-pad)*sc;
    canvas._geo={s:sc/dpr,ox:ox/dpr,oy:oy/dpr,
      eff:{x:((W-(bb.w+pad*2)*sc)/2+pad*sc)/dpr,
           y:((H-(bb.h+pad*2)*sc)/2+pad*sc)/dpr,
           w:bb.w*sc/dpr,h:bb.h*sc/dpr},bbox:bb};
    x.setTransform(1,0,0,1,0,0); x.imageSmoothingEnabled=false;
    x.fillStyle="#004400"; x.fillRect(0,0,W,H);
    var bg=tileImgs[2];
    if(!bg){ bg=new Image(); bg.src="image/EICON02.png";
      bg.onload=function(){ if(S.scene==="battle")drawBattle(); }; tileImgs[2]=bg; }
    if(bg.complete&&bg.naturalWidth){
      for(var by=0;by<H;by+=32*sc)for(var bx=0;bx<W;bx+=48*sc)
        x.drawImage(bg,bx,by,48*sc,32*sc);
      x.fillStyle="rgba(0,51,0,.55)"; x.fillRect(0,0,W,H);
    }
    x.setTransform(sc,0,0,sc,ox,oy);
    for(var yy=0;yy<10;yy++)for(var xx=0;xx<12;xx++){
      var cell=B.sub?B.sub.terrain[yy*12+xx]:terrainAt(xx,yy);
      var px=xx*48+56, py=yy*32+36+(xx&1?16:0);
      if(cell===0xff){ var bg2=tileImgs[2];
        if(bg2&&bg2.complete&&bg2.naturalWidth) x.drawImage(bg2,px,py,48,32);
        x.fillStyle="rgba(0,51,0,.55)"; x.fillRect(px,py,48,32); continue; }
      var lo=cell&15;
      if(lo>10){ /*第十七輪B17-168:lo>10原版不畫地形圖塊*/
        var bg3=tileImgs[2];
        if(bg3&&bg3.complete&&bg3.naturalWidth) x.drawImage(bg3,px,py,48,32);
        continue;
      }
      var img=tileImgs[lo];
      if(!img){
        img=new Image(); img.src="image/EICON"+("0"+lo).slice(-2)+".png";
        img.onload=function(){ if(S.scene==="battle")drawBattle(); };
        tileImgs[lo]=img;
      }
      if(img.complete&&img.naturalWidth) x.drawImage(img,px,py,48,32);
      else { x.fillStyle=["#000","#555","#55ff55","#5555ff","#aa5500","#ff5555","#aaaaaa",
               "#00aa00","#00aaaa","#ffff55"][lo]||"#333"; x.fillRect(px,py,48,32); }
      x.strokeStyle="rgba(0,0,0,.35)"; x.strokeRect(px+.5,py+.5,47,31);
      if(!B.sub&&(cell>>4)<10){
        var nb=prov(B.defMain).neighbors[cell>>4];
        if(nb){ x.fillStyle="#fff"; x.font="700 11px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif"; x.fillText(nb,px+2,py+11); }
      }
      x.fillStyle="rgba(255,255,255,.75)"; x.font="700 9px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif";
      x.fillText(lo,px+38,py+10);
    }
    if(B.sub){
      B.sub.units.forEach(function(u){
        if(u.gen.troops<=0&&!u.alive) return;
        var px=u.x*48+56, py=u.y*32+36+(u.x&1?16:0);
        x.fillStyle=u.side===0?"#5555ff":"#ff5555";
        x.beginPath(); x.arc(px+24,py+13,11,0,7); x.fill();
        x.fillStyle="#fff"; x.font="700 11px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif"; x.textAlign="center";
        x.fillText(u.gen.name.slice(0,2),px+24,py+16);
        x.fillStyle="rgba(0,0,0,.55)"; x.fillRect(px+9,py+20,30,11);
        x.fillStyle="#fff"; x.font="700 10px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif"; x.fillText(u.gen.troops,px+24,py+29);
        x.textAlign="left";
      });
      return;
    }
    B.sides.forEach(function(sd){
      sd.armies.forEach(function(ar){
        if(!ar.members.length||ar.x<0) return;
        var px=ar.x*48+56, py=ar.y*32+36+(ar.x&1?16:0);
        var isCur=B.cur&&B.cur.side===sd.side&&B.cur.army===ar.army;
        var uidx=20+sd.side*6+ar.army; /*第十七輪B17-073:單位圖塊side*6+army+20(>35超表待查,圓標替代)*/
        if(uidx<=35){
          var uimg=tileImgs[uidx];
          if(!uimg){ uimg=new Image(); uimg.src="image/EICON"+uidx+".png";
            uimg.onload=function(){ if(S.scene==="battle")drawBattle(); }; tileImgs[uidx]=uimg; }
          if(uimg.complete&&uimg.naturalWidth) x.drawImage(uimg,px,py,48,32);
        }
        x.fillStyle=EGA[[9,11,12,13][sd.side]];
        x.beginPath(); x.arc(px+24,py+12,isCur?13:11,0,7); x.fill();
        if(isCur){ x.strokeStyle="#ffff55"; x.lineWidth=3; x.stroke(); x.lineWidth=1; }
        x.fillStyle="#000"; x.font="700 11px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif"; x.textAlign="center";
        x.fillText(ARMY_NAMES[ar.army][0],px+24,py+15);
        x.fillStyle="rgba(0,0,0,.55)"; x.fillRect(px+9,py+20,30,11);
        x.fillStyle="#fff"; x.font="700 10px \"Microsoft JhengHei\",\"Noto Sans TC\",sans-serif";
        x.fillText(sumTroops(ar.members),px+24,py+29);
        x.textAlign="left";
      });
    });
  }
  function placeClick(cell){
    if(B.phase!=="place"||B.placeSide<0) return;
    var si=B.placeSide, ai=B.placeArmy;
    if(!isHuman(B.sides[si].owner)) return;
    var ar=B.sides[si].armies[ai];
    var cells=eligibleCells(si,ai);
    if(cells.some(function(c){return c.x===cell.x&&c.y===cell.y;})){
      ar.x=cell.x; ar.y=cell.y;
      nextPlaceArmy();
    } else {
      placePrompt("此格不可紮寨（入口方向/地形不符或已被佔據）。\n紮寨 "+
        SIDE_NAMES[si]+ARMY_NAMES[ai]+"：點可紮寨格確認放置。");
    }
  }
  function checkWin(){
    if(B.rulerDown[0]!==undefined) return 2;
    if(B.rulerDown[2]!==undefined) return 0;
    // 統帥軍滅（難度11-20防守不算敗）
    function commanderAlive(si){
      var sd=B.sides[si];
      if(sd.commander<0) return si===0||si===2; /*主side無統帥視同不判,盟軍缺席不替代*/
      /*第九輪C242:統帥須仍為中軍首將*/
      return sd.armies[0].members.length>0&&sd.armies[0].members[0].id===sd.commander;
    }
    /*第七輪F250:盟軍統帥可替代(side2或3、0或1任一統帥存活)*/
    if(!commanderAlive(2)&&!commanderAlive(3)) return 0;
    if(S.difficulty<11&&!commanderAlive(0)&&!commanderAlive(1)) return 2;
    var defT=sideTroops100(B.sides[0])+sideTroops100(B.sides[1]);
    var atkT=sideTroops100(B.sides[2])+sideTroops100(B.sides[3]);
    if(defT===0) return 2; /*第七輪F252:總兵0即敗,不另要求將領0*/
    if(atkT===0) return 0;
    return null;
  }
  function nextArmy(){
    if(!B) return;
    /*第十一輪:勝負不在開戰前/每軍前先判,只在每軍後與每日末判*/
    var order=[1,2,3,0,4];
    while(B.sideIdx<4){
      while(B.armyOrderIdx<5){
        var si=B.sideIdx, ai=order[B.armyOrderIdx++];
        var sd=B.sides[si], ar=sd.armies[ai];
        if(sd.prov<1||!ar.members.length) continue;
        if(ar.x<0||ar.y<0) continue; /*未放置軍團不提示下令*/
        recomputeArmy(ar);
        ar.moveLeft=Math.max(ar.moveLeft,ar.moveMax);
        if(ar.state>0){ ar.state--; battleLog(SIDE_NAMES[si]+ARMY_NAMES[ai]+"無法行動（陷阱）");
          rebellionCheck(si,ai); /*第十八輪B18-269:陷阱軍行動後仍查叛離(2044:1176/36fa)*/
          var wt=checkWin(); if(wt!==null) return finishBattle(wt); continue; }
        B.cur={side:si,army:ai};
        if(isHuman(sd.owner)){ B.phase="command"; showBattle(); humanArmyMenu(); return; }
        aiArmyAction(si,ai,function(){
          /*俘虜裁決在結算後、叛離檢查前*/
          processCaptured(function(){
            rebellionCheck(si,ai);
            var w=checkWin();
            if(w!==null) return finishBattle(w);
            showBattle();
            waitBattle(nextArmy); /*AI軍團依延時停頓,log可看*/
          });
        });
        return;
      }
      B.sideIdx++; B.armyOrderIdx=0;
    }
    /*第十三輪每日末:糧耗先結算(14d6),再勝負/30日城池判定(156e)*/
    B.sides.forEach(function(sd){
      if(sd.prov<1) return;
      if(sd.rice<=0){
        sd.armies.forEach(function(ar){ ar.members.forEach(function(g){
          sanitizeGen(g); g.troops=idiv(g.troops,2+rand(2)); }); });
        battleLog(SIDE_NAMES[sd.side]+"沒米，兵士逃散！");
      } else if(B.day%3===0){
        sd.rice=Math.max(0,sd.rice-sideTroops100(sd));
      }
      sd.armies.forEach(function(ar){ ar.morale--; }); /*第十七輪B17-104:全軍dec(士氣不參與公式定案)*/
    });
    var winner=checkWin();
    if(winner!==null) return finishBattle(winner);
    if(B.day>=30){
      var castle=null; /*第十八輪B18-307:城池格取最後一格lo5*/
      for(var y=0;y<10;y++)for(var x=0;x<12;x++)
        if((terrainAt(x,y)&15)===5) castle={x:x,y:y};
      var occ=castle?armyAt(castle.x,castle.y):null;
      return finishBattle(occ?(occ.side>=2?2:0):0);
    }
    if(rand(10)>5) B.weather=rand(3);
    B.day++; B.sideIdx=0; B.armyOrderIdx=0;
    battleLog("第"+B.day+"日");
    showBattle();
    waitBattle(nextArmy); /*第十三輪:每日末停頓呈現*/
  }
  function endArmyTurn(){
    B.cur=null;
    var w=checkWin();
    if(w!==null) return finishBattle(w);
    nextArmy();
  }
  function adjacentEnemies(si,ar){
    var out=[];
    hexNeighbors(ar.x,ar.y).forEach(function(c){
      var hit=armyAt(c.x,c.y);
      if(hit&&idiv(hit.side,2)!==idiv(si,2)) out.push(hit);
    });
    return out;
  }
  function humanArmyMenu(_msg){
    var si=B.cur.side, ai=B.cur.army, ar=B.sides[si].armies[ai];
    var sd=B.sides[si], r=rulerBySlot(sd.owner);
    showBattle((_msg?_msg+"\n":"")+(r?r.name:"")+"主公請下"+ARMY_NAMES[ai]+"("+ar.moveLeft+")的命令(0-8):");
    dlgState={
      move:function(){ B.phase="move"; moveMenu(); },
      sub:function(){ pickEnemy("對戰",adjacentEnemies(si,ar),function(e){
        startSubBattle(si,ai,e.side,e.army,function(){ afterAction(); }); }); },
      fast:function(){ pickEnemy("快戰",adjacentEnemies(si,ar),function(e){
        armyBattle(si,ai,e.side,e.army,1,function(){ afterAction(); }); }); },
      death:function(){ pickEnemy("死戰",adjacentEnemies(si,ar),function(e){
        deathBattle(si,ai,e.side,e.army,function(){ afterAction(); }); }); },
      arrow:function(){ arrowMenu(); },
      strat:function(){ stratMenu(); },
      view:function(){ viewBattle(); },
      retreat:function(){ confirmDlg("退兵 (Y/N):",function(){
        retreatArmy(si,ai,false,function(ok){ if(ok)afterAction(); else humanArmyMenu(); });
      },function(){ humanArmyMenu(); }); },
      rest:function(){ confirmDlg("休息 (Y/N):",function(){
        ar.moveLeft=Math.min(15,ar.moveLeft+2);
        battleLog(ARMY_NAMES[ai]+"紮寨休息"); playVoice([430],ar.members[0]);
        afterAction(true); /*第七輪F176:休息+2保留不清零*/
      },function(){ humanArmyMenu(); }); }
    };
    cmdArea(
      '<button data-act="move" data-key="1">1.移動</button>'+
      '<button data-act="sub" data-key="2">2.對戰</button>'+
      '<button data-act="fast" data-key="3">3.快戰</button>'+
      '<button data-act="death" data-key="4">4.死戰</button>'+
      '<button data-act="arrow" data-key="5">5.弓箭(次數'+ar.arrows+')</button>'+
      '<button data-act="strat" data-key="6">6.策略</button>'+
      '<button data-act="view" data-key="7">7.查看</button>'+
      '<button data-act="retreat" data-key="8">8.退兵</button>'+
      '<button data-act="rest" data-key="0">0.休息</button>');
  }
  function rebellionCheck(si,ai){ /*第七輪F185:每軍行動後叛離檢查2044:36fa*/
    if(!B) return;
    var sd=B.sides[si], ar=sd.armies[ai];
    var enemySide=idiv(si,2)===0?2:0, enemyR=rulerBySlot(B.sides[enemySide].owner);
    if(!enemyR||!ar.members.length) return;
    ar.members.slice().forEach(function(g,i){
      if(g.id===sd.commander) return; /*第十八輪B18-267:僅統帥豁免,非統帥君主不豁免*/
      if(rand(5)!==0) return;
      if(idiv(enemyR.renwang,2)>g.loyalty&&
         sideGenCount(B.sides[enemySide])+sideGenCount(B.sides[enemySide+1])<50){
        ar.members=ar.members.filter(function(x){return x.id!==g.id;});
        if(g.state===1){ var oldR=rulerBySlot(g.owner); if(oldR)oldR.advisor=-1; }
        g.loyalty=clamp(100-g.loyalty,0,100); g.owner=enemyR.slot; g.state=3; g.prov=0;
        var tgt=B.sides[enemySide].armies.filter(function(a){return a.members.length<10;}).pop();
        if(tgt){ tgt.members.push(g); placeArmyIfNeeded(B.sides[enemySide],tgt); }
        else { g._inBattle=false; g.prov=B.defMain; }
        battleLog(g.name+"叛逃至敵方!");
      }
    });
  }
  function afterAction(keepMove){
    var cur=B&&B.cur?{side:B.cur.side,army:B.cur.army}:null;
    if(cur&&!keepMove){
      var ar=B.sides[cur.side].armies[cur.army];
      if(ar) ar.moveLeft=0;
    }
    /*第十一輪:俘虜裁決在每次結算後、叛離檢查前*/
    processCaptured(function(){
      if(cur) rebellionCheck(cur.side,cur.army);
      processCaptured(function(){ endArmyTurn(); });
    });
  }
  /*招降/叛逃入空軍團:放置到資格格(344a細節未解,推導用紮寨資格格最後一格)*/
  function placeArmyIfNeeded(sd,ar){
    if(ar.x>=0&&ar.y>=0) return;
    var chosen=choosePlaceCell(sd.side,ar.army);
    if(chosen){ ar.x=chosen.x; ar.y=chosen.y; }
  }
  function pickEnemy(title,list,cb){
    if(!list.length){ humanArmyMenu("相鄰無敵軍。"); return; }
    dlgState={pick:function(d){ cb(list[+d.id]); },cancel:function(){humanArmyMenu();}};
    cmdArea(list.map(function(e,i){
      var ar=B.sides[e.side].armies[e.army];
      return '<button data-act="pick" data-id="'+i+'">'+title+" "+SIDE_NAMES[e.side]+
        ARMY_NAMES[e.army]+" 兵"+sumTroops(ar.members)+"</button>";
    }).join("")+'<button data-act="cancel" data-key="0">0.取消</button>');
  }
  /*第十四輪:移動數字照正確方向排列(原版提示4 5 6/1 2 3;4左上5上6右上/1左下2下3右下)*/
  var DIR_ARROWS={1:"\u2199",2:"\u2193",3:"\u2198",4:"\u2196",5:"\u2191",6:"\u2197"};
  function dirPad(doneLabel){
    cmdArea([4,5,6,1,2,3].map(function(k){
      return '<button data-act="dir" data-id="'+(k-1)+'" data-key="'+k+'">'+k+" "+DIR_ARROWS[k]+"</button>";
    }).join("")+'<button data-act="done" data-key="Enter">'+doneLabel+"</button>");
    var c=document.getElementById("cmds"); if(c)c.classList.add("dirpad");
  }
  function moveMenu(_msg){
    var si=B.cur.side, ar=B.sides[si].armies[B.cur.army];
    showBattle((_msg?_msg+"\n":"")+"移動方向\n 4 5 6\n 1 2 3\n餘步("+ar.moveLeft+")：點相鄰格或按方向鈕");
    dlgState={dir:function(d){ moveStep(+d.id); },
              done:function(){ B.phase="command"; humanArmyMenu(); }};
    dirPad("結束移動");
  }
  function moveClick(cell){
    var ar=B.sides[B.cur.side].armies[B.cur.army];
    var nb=hexNeighbors(ar.x,ar.y).filter(function(c){return c.x===cell.x&&c.y===cell.y;})[0];
    if(nb) moveStep(nb.dir); else moveMenu("只能移動到相鄰格。");
  }
  function moveStep(dir){
    var si=B.cur.side, ar=B.sides[si].armies[B.cur.army];
    var nx=ar.x+DX[ar.x&1][dir], ny=ar.y+DY[ar.x&1][dir];
    if(nx<0||nx>=12||ny<0||ny>=10){ moveMenu("不可出界。"); return; }
    var cell=terrainAt(nx,ny), cost=MOVE_COST[cell&15];
    if(cell===0xff||armyAt(nx,ny)||cost>ar.moveLeft){
      moveMenu("此格不可進入或餘步不足。"); return;
    }
    ar.x=nx; ar.y=ny; ar.moveLeft-=cost; sfx(24);
    if(ar.moveLeft<=0){ B.phase="command"; afterAction(); } /*第九輪C112:移動力0結束該軍*/
    else moveMenu();
  }
  function arrowTargets(si,ar){
    var out=[];
    for(var d=0;d<6;d++){
      var mx=ar.x+DX[ar.x&1][d], my=ar.y+DY[ar.x&1][d];
      if(mx<0||mx>=12||my<0||my>=10) continue;
      if(!ARROW_PASS[terrainAt(mx,my)&15]) continue;
      var tx=mx+DX[mx&1][d], ty=my+DY[mx&1][d];
      if(tx<0||tx>=12||ty<0||ty>=10) continue;
      var hit=armyAt(tx,ty);
      if(hit&&idiv(hit.side,2)!==idiv(si,2)) out.push(hit);
    }
    return out;
  }
  function arrowMenu(){
    var si=B.cur.side, ai=B.cur.army, ar=B.sides[si].armies[ai];
    pickEnemy("弓箭攻擊 次數:"+ar.arrows,arrowTargets(si,ar),function(e){
      arrowAttack(si,ai,e.side,e.army);
      afterAction();
    });
  }
  function arrowAttack(si,ai,ei,eai){
    var ar=B.sides[si].armies[ai], er=B.sides[ei].armies[eai];
    recomputeArmy(ar);
    var aT=sumTroops(ar.members), dT=sumTroops(er.members);
    var score=Math.trunc(ARROW_TERRAIN[terrainAt(ar.x,ar.y)&15]*aT*ar.power*5e-5);
    var ratio=dT>0?score/dT:0;
    er.members.forEach(function(g){ g.troops=Math.max(0,Math.trunc(g.troops*(1-ratio))); });
    ar.arrows-=1; // 原版未檢查次數>0，可扣至負
    battleLog(SIDE_NAMES[si]+ARMY_NAMES[ai]+"弓箭攻擊"+SIDE_NAMES[ei]+ARMY_NAMES[eai]);
    playVoice([421],ar.members[0]); sfx(32);
  }
  function armyBattle(si,ai,ei,eai,mode,cb){
    cb=cb||function(){};
    if(mode<0||mode>7)mode=1;
    var atk=B.sides[si].armies[ai], def=B.sides[ei].armies[eai];
    recomputeArmy(atk); recomputeArmy(def);
    var aT=sumTroops(atk.members), dT=sumTroops(def.members);
    atk.members.forEach(sanitizeGen); def.members.forEach(sanitizeGen);
    aT=sumTroops(atk.members); dT=sumTroops(def.members);
    /*第十八輪B18-414:AI對AI(1ba7)無軍團地形係數,佔位座標不影響結算;
      中立係數25為推測明標,1ba7逐日勝率公式未解*/
    var atkTerr=B.phase==="auto"?25:fin(ATK_TERRAIN[terrainAt(atk.x,atk.y)&15],0);
    var defTerr=B.phase==="auto"?25:fin(DEF_TERRAIN[terrainAt(def.x,def.y)&15],0);
    var atkScore=Math.trunc(atkTerr*aT*fin(atk.power,0)*MODE_COEF[mode]*1e-6);
    var defScore=Math.trunc(defTerr*dT*fin(def.power,0)*0.0001);
    var lossAtk=aT>0?fin(defScore/aT,0):0, lossDef=dT>0?fin(atkScore/dT,0):0;
    var capByDef=[],capByAtk=[];
    atk.members=atk.members.filter(function(g){
      g.troops=Math.trunc(g.troops*(1-lossAtk))-1;
      if(g.troops<=0){ capByDef.push(g); return false; } return true;
    });
    var atkAlive=atk.members.length;
    def.members=def.members.filter(function(g,i){
      g.troops=Math.trunc(g.troops*(1-lossDef))-1;
      if(g.troops<=0){
        if(i===0&&atkAlive===0){ g.troops=0; return true; }
        capByAtk.push(g); return false;
      } return true;
    });
    capByDef.forEach(function(g){ g.troops=0; sanitizeGen(g); B.captured.push({gen:g,winnerSide:ei}); });
    capByAtk.forEach(function(g){ g.troops=0; sanitizeGen(g); B.captured.push({gen:g,winnerSide:si}); });
    battleLog(SIDE_NAMES[si]+ARMY_NAMES[ai]+"攻擊"+SIDE_NAMES[ei]+ARMY_NAMES[eai]+
      "（攻兵"+sumTroops(atk.members)+" 守兵"+sumTroops(def.members)+"）");
    sfx(96);
    if(B.phase!=="auto") showBattle();
    cb();
  }
  function deathBattle(si,ai,ei,eai,cb){
    var def=B.sides[ei].armies[eai];
    var lo=terrainAt(def.x,def.y)&15;
    var mode=(lo===5||lo===6)?7:0;
    var atk=B.sides[si].armies[ai];
    var guard=0;
    (function round(){
      if(!atk.members.length||!def.members.length||guard++>=10000||
         sumTroops(atk.members)<=0&&sumTroops(def.members)<=0) return finish();
      armyBattle(si,ai,ei,eai,mode,function(){
        /*死戰每輪結算後即俘虜裁決,再查勝負/續戰*/
        processCaptured(function(){
          var w=checkWin();
          if(w!==null) return finishBattle(w);
          if(atk.members.length&&def.members.length&&
             sumTroops(atk.members)>0&&sumTroops(def.members)>0){
            if(B.phase!=="auto") waitBattle(round); else round();
          } else finish();
        });
      });
    })();
    function finish(){
      if(atk.members.length&&!def.members.length){ atk.x=def.x; atk.y=def.y; }
      battleLog("死戰結束");
      if(B.phase!=="auto") showBattle();
      cb();
    }
  }
  function stratValid(strat,ei,eai,si){
    var target=B.sides[ei].armies[eai];
    var t=terrainAt(target.x,target.y)&15;
    switch(strat){
      case 0: return B.weather===2;
      case 1: return B.weather===1&&hexNeighbors(target.x,target.y).some(function(c){
        return (terrainAt(c.x,c.y)&15)===3;});
      case 2: return !(t>=3&&t<=6);
      case 3: return true;
      case 4: return t!==3&&t!==4&&B.weather!==1;
      case 5: return adjacentEnemies(ei,target).length>1;
    }
    return false;
  }
  function bestWisGen(ar){
    return ar.members.reduce(function(a,g){return !a||g.stats[1]>a.stats[1]?g:a;},null);
  }
  function stratMenu(){
    var si=B.cur.side, ai=B.cur.army, ar=B.sides[si].armies[ai], sd=B.sides[si];
    var enemies=adjacentEnemies(si,ar);
    if(!enemies.length){ humanArmyMenu("相鄰無敵軍。"); return; }
    pickEnemy("策略目標",enemies,function(e){
      dlgState={pick:function(d){ execStrategy(si,ai,e.side,e.army,+d.id,function(){afterAction();}); },
                cancel:function(){humanArmyMenu();}};
      cmdArea(STRAT_NAMES.map(function(n,i){
        return '<button data-act="pick" data-id="'+i+'" data-key="'+(i+1)+'">'+(i+1)+"."+n+
          "（金"+STRAT_GOLD[i]+" 謀"+STRAT_WIS[i]+"）</button>";
      }).join("")+'<button data-act="cancel" data-key="0">0.取消</button>');
      showBattleKeepCmds("1.火攻 2.水渰 3.陷阱\n4.誘敵 5.燒糧 6.圍攻\n(1-6): 本軍金"+sd.gold);
    });
  }
  function showBattleKeepCmds(msg){
    var log=document.getElementById("blog");
    if(log) log.innerHTML=esc(msg).replace(/\n/g,"<br>");
    drawBattle();
  }
  function execStrategy(si,ai,ei,eai,strat,cb){
    var sd=B.sides[si], ar=sd.armies[ai], target=B.sides[ei].armies[eai];
    var atkGen=bestWisGen(ar), defGen=bestWisGen(target);
    if(sd.gold<=STRAT_GOLD[strat]){ battleLog("資金不足，無法用計"); playVoice([479],atkGen);
      if(isHuman(sd.owner)){showBattle();humanArmyMenu();return;} return cb(); }
    if(!atkGen||atkGen.stats[1]<STRAT_WIS[strat]){ battleLog("將軍謀略不足，無法用計");
      playVoice([480],atkGen);
      if(isHuman(sd.owner)){showBattle();humanArmyMenu();return;} return cb(); }
    if(!stratValid(strat,ei,eai,si)){ battleLog("天侯地理因素，無法用計"); playVoice([481],atkGen);
      if(isHuman(sd.owner)){showBattle();humanArmyMenu();return;} return cb(); }
    sd.gold-=STRAT_GOLD[strat];
    var atkWis=atkGen.stats[1], defWis=defGen?defGen.stats[1]:0;
    var success=rand(STRAT_RAND[strat])+defWis<atkWis;
    playVoice([success?483:482],atkGen);
    if(!success){ battleLog(STRAT_NAMES[strat]+"失敗"); showBattle(); return cb(); }
    battleLog(STRAT_NAMES[strat]+"成功");
    var deaths=[];
    if(strat===0||strat===1){
      var table=strat===0?FIRE_T:WATER_T, captureP=strat===0?20:35;
      var ratio=(table[(terrainAt(target.x,target.y)&15)&0xd]+rand(10))*0.01;
      if(atkWis>=98)ratio*=1.6;
      ratio=Math.min(ratio,0.9);
      target.members=target.members.filter(function(g){
        g.troops=Math.trunc(g.troops*(1-ratio));
        if(g.troops<=0){
          if(rand(100)<=captureP) B.captured.push({gen:g,winnerSide:si});
          else deaths.push(g);
          return false;
        } return true;
      });
      playVoice([strat===0?422:423],atkGen);
    } else if(strat===2){
      target.state=1+rand(5)+(atkWis>=98?2+rand(5):0);
      playVoice([424],atkGen);
    } else if(strat===3){
      playVoice([426],atkGen);
      armyBattle(ei,eai,si,ai,atkWis>=98?9:8,function(){});
    } else if(strat===4){
      var keep=atkWis>=98?1/(4+rand(2)):1-1/(2+rand(3));
      var tsd=B.sides[ei];
      tsd.gold=Math.trunc(tsd.gold*keep); tsd.rice=Math.trunc(tsd.rice*keep);
      playVoice([425],atkGen);
    } else if(strat===5){
      playVoice([427],atkGen);
      var neighbors=adjacentEnemies(ei,target);
      var count=neighbors.length+(atkWis>=98?1:0);
      neighbors.forEach(function(n){
        /*第十八輪B18-216:原版bug守方side傳idiv(目標side,2)(2662:1668),照原版保留明標;
          目標side2/3結算side1同army、side0/1結算side0同army,俘虜winnerSide隨之*/
        armyBattle(n.side,n.army,idiv(ei,2),eai,count,function(){});
      });
    }
    if(deaths.length){
      var msgs=[];
      processDeaths(deaths,msgs,function(){ msgs.forEach(battleLog); showBattle(); cb(); });
    } else { showBattle(); cb(); }
  }
  function viewBattle(){
    var si=B.cur.side, sd=B.sides[si];
    /*第十一輪:查看逐side/軍/將,敵將逐次付費10金;本軍免費*/
    dlgState={own:function(){ pickViewGen(false); },enemy:function(){ pickViewGen(true); },
      cancel:function(){humanArmyMenu();}};
    cmdArea('<button data-act="own" data-key="1">1.查看本軍</button>'+
            '<button data-act="enemy" data-key="2">2.查看敵軍(每將10金)</button>'+
            '<button data-act="cancel" data-key="0">0.取消</button>');
    showBattleKeepCmds("查看那一方?");
    function pickViewGen(enemy){
      var list=[];
      B.sides.forEach(function(s2){
        if(s2.prov<1||(idiv(s2.side,2)!==idiv(si,2))!==enemy) return;
        s2.armies.forEach(function(ar,ai){
          ar.members.forEach(function(g){ list.push({g:g,side:s2.side,army:ai}); });
        });
      });
      if(!list.length){ showBattle("無可查看將軍。"); humanArmyMenu(); return; }
      dlgState={pick:function(d){
          var item=list[+d.id], g=item.g;
          if(enemy){
            if(sd.gold<10){ showBattle("查看敵軍須10金!"); humanArmyMenu(); return; }
            sd.gold-=10;
          }
          showBattle(SIDE_NAMES[item.side]+ARMY_NAMES[item.army]+" "+g.name+
            "\n體"+g.stats[0]+" 謀"+g.stats[1]+" 戰"+g.stats[2]+" 魅"+g.stats[3]+
            "\n訓"+g.train+" 武"+g.arm+" 兵"+g.troops+(enemy?"\n（付費10金,餘金"+sd.gold+"）":""));
          dlgState={again:function(){ pickViewGen(enemy); },ok:function(){humanArmyMenu();}};
          cmdArea('<button data-act="again" data-key="1">1.再查看一將'+(enemy?"(10金)":"")+'</button>'+
                  '<button data-act="ok" data-key="0">0.返回</button>');
        },cancel:function(){humanArmyMenu();}};
      cmdArea(list.map(function(item,i){
        return '<button class="pick-gen" data-act="pick" data-id="'+i+'">'+
          faceOrNone(item.g,"pick-face")+'<span>'+SIDE_NAMES[item.side]+ARMY_NAMES[item.army]+
          " "+esc(item.g.name)+'</span></button>';
      }).join("")+'<button data-act="cancel" data-key="0">0.取消</button>');
      showBattleKeepCmds(enemy?"查看敵軍那一位？（每將10金）":"查看本軍那一位？");
    }
  }
  function retreatDestinations(si,ar){
    var defP=prov(B.defMain), sd=B.sides[si], out=[];
    if(ar.x<0||ar.y<0){ /*未放置軍團退往鄰接己方/無主郡(推導);第十八輪B18-281只試前5出口*/
      return defP.neighbors.slice(0,5).map(prov).filter(function(pr){
        return (pr.owner===255||pr.owner===sd.owner)&&pr.active+ar.members.length<=50;});
    }
    /*第七輪F182:BFS出口判定(2044:0cea) - 可達高nibble鄰郡入口格才可退往該郡;
      退回主守郡本身(守方)或來源郡入口同理。不可達不列。*/
    var reach={}, reachOrder=[ar.y*12+ar.x], queue=[{x:ar.x,y:ar.y}]; reach[ar.y*12+ar.x]=1;
    while(queue.length){
      var c=queue.shift();
      hexNeighbors(c.x,c.y).forEach(function(n){
        if(n.x<0||n.x>=12||n.y<0||n.y>=10||reach[n.y*12+n.x]) return;
        var cell=terrainAt(n.x,n.y);
        if(cell===0xff||MOVE_COST[cell&15]>=999) return;
        var hit=armyAt(n.x,n.y);
        if(hit&&idiv(hit.side,2)!==idiv(si,2)) return; /*敵軍擋路*/
        reach[n.y*12+n.x]=1; reachOrder.push(n.y*12+n.x); queue.push(n);
      });
    }
    /*第十八輪B18-281:出口hi<=10含10(2044:0354疑bug),只試前5出口;
      出口發現序=BFS序、hi10目的地=主守郡、成本回溯未還原,皆推導明標*/
    var exitPids={}, exitCount=0, seenHi={};
    reachOrder.forEach(function(k){
      if(exitCount>=5) return;
      var cell=terrainAt(k%12,Math.floor(k/12)), hi=cell>>4;
      if(hi>10||seenHi[hi]) return;
      seenHi[hi]=1; exitCount++;
      if(hi<10&&defP.neighbors[hi]) exitPids[defP.neighbors[hi]]=1;
      else if(hi===10) exitPids[B.defMain]=1;
    });
    defP.neighbors.slice(0,10).concat([B.defMain]).forEach(function(pid){
      if(out.some(function(p){return p.id===pid;})) return;
      var p=prov(pid);
      if(!exitPids[pid]) return;
      if((p.owner===255||p.owner===sd.owner)&&p.active+ar.members.length<=50&&
         pid!==B.sides[si<2?3:1].prov) /*第十七輪B17-310:排除對方盟軍來源郡(舊排除己盟反了)*/
        out.push(p);
    });
    return out;
  }
  function retreatArmy(si,ai,forced,cb){
    var sd=B.sides[si], ar=sd.armies[ai];
    if(!ar.members.length) return cb(false);
    var dests=retreatDestinations(si,ar);
    if(!dests.length){ battleLog(SIDE_NAMES[si]+ARMY_NAMES[ai]+"無郡可逃"); return cb(false); }
    function go(dst){
      ar.members.forEach(function(g){
        if(forced) g.troops+=idiv(g.troops,-4-rand(7));
        g.prov=dst.id; g._inBattle=false; delete g._srcProv; sanitizeGen(g);
      });
      if(dst.owner===255&&ar.members.length){
        dst.gov=ar.members[0].id;
      }
      battleLog(SIDE_NAMES[si]+ARMY_NAMES[ai]+"退往"+dst.name);
      ar.members=[]; recalc(dst); cb(true);
    }
    if(isHuman(sd.owner)){ /*第十七輪B17-318:強制退兵真人仍選目的地*/
      dlgState={pick:function(d){ go(dests[+d.id]); },cancel:function(){cb(false);}};
      cmdArea(dests.map(function(p,i){
        return '<button data-act="pick" data-id="'+i+'">退往 '+p.id+"."+esc(p.name)+"</button>";
      }).join("")+(forced?"":'<button data-act="cancel" data-key="0">0.取消</button>'));
      showBattleKeepCmds("選擇退兵目的地郡號:");
    } else {
      var own=dests.filter(function(p){return p.id===sd.prov;})[0];
      go(own||dests[rand(dests.length)]);
    }
  }
  // 俘虜裁決（2044:1dc6）
  function processCaptured(cb){
    if(!B||!B.captured.length) return cb();
    var item=B.captured.shift(), g=item.gen, winnerSide=item.winnerSide;
    var sd=B.sides[winnerSide];
    function next(){ processCaptured(cb); }
    if(g.state===12) return next();
    if(isHuman(sd.owner)&&B.phase!=="auto"){
      showBattle("俘虜"+g.name+"，如何處置？");
      dlgState={pick:function(d){ adjudicate(g,winnerSide,+d.id,next); }};
      cmdArea('<button data-act="pick" data-id="1" data-key="1">1.斬首</button>'+
              '<button data-act="pick" data-id="2" data-key="2">2.囚禁</button>'+
              '<button data-act="pick" data-id="3" data-key="3">3.釋放</button>'+
              '<button data-act="pick" data-id="4" data-key="4">4.招降</button>');
    } else {
      var choice=rand(10)<2?1:2, preLoyalty=null;
      if(g.state===0) choice=1;
      else { preLoyalty=recruitScore(sd,g); if(preLoyalty>0) choice=4; }
      /*第十一輪:AI招降單次判定,結果傳入執行不重擲*/
      adjudicate(g,winnerSide,choice,next,preLoyalty);
    }
  }
  function recruitScore(sd,g){
    if(g.state===0||sideGenCount(sd)>=50) return 0;
    var r=rulerBySlot(sd.owner); if(!r) return 0;
    var score=Math.max(g.stats[2],g.stats[1]);
    var lord=g.lord<350?gen(g.lord):null;
    if(lord&&lord.id!==g.id&&lord.owner===g.owner) score+=1000;
    score=idiv(score,1+rand(3));
    if(r.renwang<score) return 0;
    return clamp(Math.trunc((100-idiv(fin(g.loyalty,0),2))*fin(r.renwang,0)*0.01),0,100);
  }
  function adjudicate(g,winnerSide,choice,cb,preLoyalty){
    var sd=B.sides[winnerSide], defP=prov(B.defMain);
    var msgs=[];
    if(choice===4){
      var newLoyalty=(preLoyalty!==null&&preLoyalty!==undefined)?preLoyalty:recruitScore(sd,g);
      if(newLoyalty<=0){
        battleLog(g.name+"拒絕招降");
        if(isHuman(sd.owner)&&B.phase!=="auto"){
          B.captured.unshift({gen:g,winnerSide:winnerSide});
          return processCaptured(cb);
        }
        choice=2;
      } else {
        var oldR=rulerBySlot(g.owner);
        if(oldR&&oldR.advisor===g.id)oldR.advisor=-1;
        g.loyalty=newLoyalty; g.owner=sd.owner; g.state=3; g.prov=0; g._inBattle=true;
        g.troops=Math.max(0,fin(g.troops,0)); sanitizeGen(g);
        var targetArmy=sd.armies.filter(function(ar){return ar.members.length<10;}).pop();
        if(targetArmy){ targetArmy.members.push(g); initArmyStats(targetArmy); placeArmyIfNeeded(sd,targetArmy); } /*第十八輪B18-080:招降入軍定值*/
        battleLog(g.name+"招降成功，忠誠"+newLoyalty);
        playVoice([459,g.id,460],g); /*第七輪:主公+姓名+隨某加入拼接(原451改證據拼接)*/
        return cb();
      }
    }
    if(choice===1){
      battleLog(g.name+"被斬首");
      if(g.state===0) if(!Object.keys(B.rulerDown).length)B.rulerDown[idiv(winnerSide,2)===0?2:0]=g.id;
      killGeneral(g,1,msgs,function(){ msgs.forEach(battleLog); cb(); });
      return;
    }
    if(choice===2){
      if(g.state===0||defP.wild>=50){
        battleLog(g.name+"無法囚禁");
        if(isHuman(sd.owner)&&B.phase!=="auto"){
          B.captured.unshift({gen:g,winnerSide:winnerSide});
          return processCaptured(cb); /*第九輪C258/271:回裁決選單重選*/
        }
        if(g.state===0){ if(!Object.keys(B.rulerDown).length)B.rulerDown[idiv(winnerSide,2)===0?2:0]=g.id;
          killGeneral(g,2,msgs,function(){msgs.forEach(battleLog);cb();}); return; }
        choice=1; /*第十八輪B18-256:wild>=50釋放亦失敗,AI改斬(1dc6未解推導明標)*/
      } else {
        if(g.state===1){ var oldR2=rulerBySlot(g.owner); if(oldR2)oldR2.advisor=-1; }
        g.state=10; g.owner=255; g.prov=B.defMain; g._inBattle=false;
        battleLog(g.name+"被囚禁"); recalc(defP); return cb();
      }
    }
    // 釋放
    /*第十八輪B18-256:主守STA23>=50釋放回-1不分真人/AI(2044:2590)*/
    if(defP.wild>=50){
      battleLog(g.name+"無法釋放");
      if(isHuman(sd.owner)&&B.phase!=="auto"){
        B.captured.unshift({gen:g,winnerSide:winnerSide});
        return processCaptured(cb);
      }
      if(g.state===0&&!Object.keys(B.rulerDown).length)B.rulerDown[idiv(winnerSide,2)===0?2:0]=g.id;
      killGeneral(g,1,msgs,function(){msgs.forEach(battleLog);cb();}); /*AI fallback斬首推導明標*/
      return;
    }
    if(g.state===0) if(!Object.keys(B.rulerDown).length)B.rulerDown[idiv(winnerSide,2)===0?2:0]=g.id; /*第九輪C277:釋放君主判敗*/
    var own=G().provinces.filter(function(p){
      return p.owner===g.owner&&p.active<50&&p.id!==B.defMain;});
    var empty=G().provinces.filter(function(p){return p.owner===255;});
    var dest=own.length?own[rand(own.length)]:(empty.length?empty[rand(empty.length)]:null);
    if(dest){
      g.prov=dest.id; g._inBattle=false;
      if(dest.gov<0||dest.gov>=350) dest.gov=g.id;
      battleLog(g.name+"被釋放，前往"+dest.name); recalc(dest);
    } else {
      g.state=8; g.owner=255; g.prov=B.defMain; g._inBattle=false;
      battleLog(g.name+"被釋放，成為在野"); recalc(defP);
    }
    cb();
  }
  // AI軍團（2534分派序:退兵→策略→弓箭/對戰/快死→移動;機率/目標評分未解標推測）
  function aiArmyAction(si,ai,cb){
    var sd=B.sides[si], ar=sd.armies[ai];
    showBattle();
    var enemies=adjacentEnemies(si,ar);
    function done(){ cb(); } /*俘虜裁決由nextArmy/afterAction在結算後處理*/
    /*第十七輪B17-470/471:退兵判定在0154掃描,比較max相鄰敵軍總兵與
      rand(3)+3因子(浮點式1bf0未追完,因子換算明標推測)*/
    if(enemies.length){
      var maxFoe=Math.max.apply(null,enemies.map(function(e){
        return sumTroops(B.sides[e.side].armies[e.army].members);}));
      var ownArmy=sumTroops(ar.members);
      if(maxFoe>ownArmy*(rand(3)+3)/4){
        return retreatArmy(si,ai,false,function(ok){ if(ok)done(); else aiFight(); });
      }
    }
    aiFight();
    function aiFight(){
      enemies=adjacentEnemies(si,ar);
      if(enemies.length){
        var e=enemies[rand(enemies.length)];
        /*2.策略50% rand6,不合格落入後續*/
        if(rand(2)===1){
          var strat=rand(6);
          if(stratValid(strat,e.side,e.army,si)&&sd.gold>STRAT_GOLD[strat]&&
             bestWisGen(ar)&&bestWisGen(ar).stats[1]>=STRAT_WIS[strat]){
            return execStrategy(si,ai,e.side,e.army,strat,done);
          }
        }
        /*3.弓箭75%*/
        var arrows=arrowTargets(si,ar);
        if(arrows.length&&rand(4)!==0){
          arrowAttack(si,ai,arrows[0].side,arrows[0].army); showBattle(); return done();
        }
        /*4.對戰25%(子戰場)*/
        if(rand(4)===0){
          return startSubBattle(si,ai,e.side,e.army,done);
        }
        /*5.死戰12.5%,其餘快戰攻擊*/
        if(rand(8)===0) return deathBattle(si,ai,e.side,e.army,done);
        return armyBattle(si,ai,e.side,e.army,1,done);
      }
      /*6.接近移動門檻(第十七輪B17-475..480:DG0x82da日上限[10,1,3,4,8]、
        DG0x82d0 rand分母[3,1,1,1,4],中/先/左/右/後);未過門檻不移動不休息*/
      if(!(B.day<=[10,1,3,4,8][ai]&&rand([3,1,1,1,4][ai])===0)){
        showBattle(); return done();
      }
      var targets=[];
      B.sides.forEach(function(s2){ if(idiv(s2.side,2)!==idiv(si,2))
        s2.armies.forEach(function(a2){ if(a2.members.length&&a2.x>=0)targets.push(a2); }); });
      var moved=false;
      if(targets.length){
        var guard=0;
        while(ar.moveLeft>0&&guard++<20){
          var target=targets.reduce(function(a,t){
            var d=Math.abs(t.x-ar.x)+Math.abs(t.y-ar.y);
            return !a||d<a.d?{t:t,d:d}:a;},null).t;
          var best=null;
          hexNeighbors(ar.x,ar.y).forEach(function(c){
            var cell=terrainAt(c.x,c.y), cost=MOVE_COST[cell&15];
            if(cell===0xff||armyAt(c.x,c.y)||cost>ar.moveLeft) return;
            var d=Math.abs(target.x-c.x)+Math.abs(target.y-c.y);
            if(!best||d<best.d) best={c:c,d:d,cost:cost};
          });
          if(!best||best.d>=Math.abs(target.x-ar.x)+Math.abs(target.y-ar.y)) break;
          ar.x=best.c.x; ar.y=best.c.y; ar.moveLeft-=best.cost; moved=true;
          if(adjacentEnemies(si,ar).length) break;
        }
      }
      if(moved) battleLog(SIDE_NAMES[si]+ARMY_NAMES[ai]+"移動"); /*第十七輪:移除自創休息+2*/
      showBattle();
      done();
    }
  }
  // 子戰場對戰（29d6；第十七輪模板全解 DG0x8a74 16模板x120byte實讀）
  var SUB_TEMPLATES=[["222222222222", "282828211222", "222212122282", "222122212222", "222212211222", "228222121282", "2f2f8f2f8f2f", "ffffffffffff", "ffffffffffff", "ffffffffffff"], ["22222222ffff", "21222222ffff", "28112282ffff", "22222112ffff", "21822222ffff", "22112222ffff", "22222282ffff", "22822112ffff", "82222222ffff", "22222222ffff"], ["334444333333", "333443333333", "333333333333", "333333333333", "333434333333", "344444443333", "3f4f4f4f3f3f", "ffffffffffff", "ffffffffffff", "ffffffffffff"], ["33333333ffff", "33333333ffff", "33333333ffff", "33333334ffff", "43333344ffff", "44333444ffff", "44333344ffff", "43333334ffff", "33333333ffff", "33333333ffff"], ["444444444444", "444444444444", "444444444444", "444444444444", "444444444444", "444444444444", "4f4f4f4f4f4f", "ffffffffffff", "ffffffffffff", "ffffffffffff"], ["44444444ffff", "44444444ffff", "44444444ffff", "44444444ffff", "44444444ffff", "44444444ffff", "44444444ffff", "44444444ffff", "44444444ffff", "44444444ffff"], ["77700ddddddd", "78700ddbbbbb", "777a0adbbbbb", "777aaaabbbbb", "78700ddbbbbb", "77700dddbdbd", "7f7f0fdfdfdf", "ffffffffffff", "ffffffffffff", "ffffffffffff"], ["bbbbbbbbffff", "bbbbbbbbffff", "bbbbbbbbffff", "bdbbbdbdffff", "ddbabdddffff", "d0dad0d0ffff", "000a0000ffff", "08070707ffff", "77777787ffff", "77777777ffff"], ["7788eeeeeeee", "7787eeccccce", "7777ecccccce", "7777acccccce", "7777eeccccce", "7788eececece", "7f8fefefefef", "ffffffffffff", "ffffffffffff", "ffffffffffff"], ["eeeeeeeeffff", "ecccccceffff", "ecccccceffff", "ecccccceffff", "eeccceeeffff", "eecaceeeffff", "e8e7e888ffff", "87877777ffff", "77777777ffff", "77777777ffff"], ["777770077777", "777770787777", "778777777777", "777777777787", "787777777777", "777007870077", "7f0f7f7f7f7f", "ffffffffffff", "ffffffffffff", "ffffffffffff"], ["77777777ffff", "77777770ffff", "70777707ffff", "77877877ffff", "77777777ffff", "70777777ffff", "07778770ffff", "78777707ffff", "77777787ffff", "77777777ffff"], ["778780088787", "887888888888", "888777777877", "777887888788", "888878877888", "877087888887", "7f0f7f7f8f7f", "ffffffffffff", "ffffffffffff", "ffffffffffff"], ["87777888ffff", "88888877ffff", "87888888ffff", "78888780ffff", "80887808ffff", "08877888ffff", "87888888ffff", "78877778ffff", "78878800ffff", "88788788ffff"], ["999999999999", "999999999999", "999999999999", "999999999999", "999999999999", "999999999999", "9f9f9f9f9f9f", "ffffffffffff", "ffffffffffff", "ffffffffffff"], ["99999999ffff", "99999999ffff", "99999999ffff", "99999999ffff", "99999999ffff", "99999999ffff", "99999999ffff", "99999999ffff", "99999999ffff", "99999999ffff"]];
  var SUB_DEF_SPAWN=[[[11,2],[11,3],[11,1],[10,2],[10,3],[10,1],[10,4],[11,0],[11,4],[9,2]],[[4,0],[4,1],[3,0],[5,0],[3,1],[5,1],[2,1],[6,1],[4,2],[5,2]],[[11,2],[10,2],[10,3],[11,1],[11,3],[9,2],[10,1],[10,4],[9,1],[9,3]],[[3,0],[2,0],[4,0],[3,1],[2,1],[4,1],[5,1],[1,1],[3,2],[3,3]],[[11,2],[10,2],[10,3],[11,1],[11,3],[9,2],[10,1],[10,4],[9,1],[9,3]],[[3,0],[2,0],[4,0],[3,1],[2,1],[4,1],[5,1],[1,1],[3,2],[3,3]],[[10,3],[7,2],[7,3],[8,2],[8,4],[8,3],[7,1],[7,4],[9,2],[9,3]],[[3,0],[3,3],[2,4],[4,4],[2,3],[4,3],[3,2],[2,2],[4,2],[3,1]],[[8,3],[5,2],[5,3],[6,2],[6,4],[6,3],[7,1],[7,4],[7,2],[7,3]],[[3,1],[3,4],[2,5],[4,5],[2,4],[4,4],[3,3],[2,3],[4,3],[3,2]],[[11,2],[10,2],[10,3],[11,1],[11,3],[10,4],[10,1],[9,1],[9,3],[9,2]],[[4,0],[4,1],[3,0],[5,0],[3,1],[5,1],[2,1],[6,1],[4,2],[4,3]],[[11,3],[11,4],[11,2],[10,3],[10,4],[10,2],[10,5],[9,2],[9,4],[9,3]],[[4,0],[3,0],[5,0],[4,1],[3,1],[5,1],[6,1],[2,1],[3,2],[5,2]],[[11,2],[11,1],[11,3],[10,2],[10,3],[10,1],[10,4],[9,1],[9,3],[9,2]],[[3,0],[2,0],[4,0],[3,1],[2,1],[4,1],[1,1],[5,1],[3,2],[3,3]]];
  var SUB_ATK_SPAWN=[[[0,3],[1,3],[0,4],[1,2],[1,4],[0,5],[0,2],[1,1],[0,1],[2,3]],
                     [[3,9],[2,9],[4,9],[3,8],[1,9],[5,9],[1,8],[5,8],[2,8],[4,8]]]; /*偶tpl左側/奇tpl下方硬編碼29d6:0349*/
  function startSubBattle(si,ai,ei,eai,cb){
    var atk=B.sides[si].armies[ai], def=B.sides[ei].armies[eai];
    function units(ar,subSide){
      var terr=terrainAt(ar.x,ar.y)&15;
      return ar.members.map(function(g,idx){
        var power=Math.trunc((7*g.stats[2]+3*g.arm)*
          ((TROOP_BONUS[g.type]||TROOP_BONUS[0])[terr]+
           (subSide===1?SUB_ATK_T:SUB_DEF_T)[terr])*0.001);
        return {gen:g,side:subSide,slot:idx,power:power,
          x:subSide===0?1:10,y:Math.min(9,idx),
          moveMax:Math.min(15,idiv(100+g.train-g.arm,10)+1),
          moveLeft:0,initStamina:g.stats[0],alive:true};
      });
    }
    var defUnits=units(def,0), atkUnits=units(atk,1);
    /*第十七輪E1:tpl=(守軍團格lo-2)*2+(terrain[0][8]==0xff),子地形=模板lo,
      守生成點=模板高nibble slot,攻生成點=奇偶硬編碼;取代第十五輪自創排版*/
    var defLo=terrainAt(def.x,def.y)&15;
    var tpl=clamp((defLo-2)*2+(B.terrain[8]===0xff?1:0),0,15);
    var subTerrain=[];
    SUB_TEMPLATES[tpl].forEach(function(row){
      for(var cx=0;cx<12;cx++){ var v=parseInt(row[cx],16); subTerrain.push(v===15?0xff:v); }
    });
    defUnits.forEach(function(u){ var sp=SUB_DEF_SPAWN[tpl][Math.min(9,u.slot)]; u.x=sp[0]; u.y=sp[1]; });
    atkUnits.forEach(function(u){ var sp=SUB_ATK_SPAWN[tpl%2][Math.min(9,u.slot)]; u.x=sp[0]; u.y=sp[1]; });
    defUnits.concat(atkUnits).forEach(function(u){ u.moveLeft=u.moveMax; });
    B.sub={atkSide:si,atkArmy:ai,defSide:ei,defArmy:eai,
      units:defUnits.concat(atkUnits),terrain:subTerrain,
      hour:6,order:[],idx:0,cb:cb,captured:[]};
    battleLog("對戰開始");
    subNextRound();
  }
  function subAlive(side){
    return B.sub.units.filter(function(u){return u.side===side&&u.alive&&u.gen.troops>0;});
  }
  function subHeadAlive(side){ /*第七輪F219:首將(slot0)-1判定結束(29d6:0786)*/
    return B.sub.units.some(function(u){return u.side===side&&u.slot===0&&u.alive&&u.gen.troops>0;});
  }
  function subNextRound(){
    var sub=B.sub;
    if(!subHeadAlive(0)||!subHeadAlive(1)||sub.hour>18) return endSubBattle();
    sub.order=[];
    [0,1].forEach(function(side){
      sub.units.filter(function(u){return u.side===side;})
        .sort(function(a,b){return b.slot-a.slot;})
        .forEach(function(u){ sub.order.push(u); });
    });
    sub.idx=0;
    subNextUnit();
  }
  function subNextUnit(){
    var sub=B.sub;
    if(!subHeadAlive(0)||!subHeadAlive(1)) return endSubBattle();
    while(sub.idx<sub.order.length){
      var u=sub.order[sub.idx++];
      if(!u.alive||u.gen.troops<=0) continue;
      u.moveLeft=Math.min(15,Math.max(u.moveLeft,u.moveMax)); /*第十七輪B17-410:餘步cap15*/
      var ownerSide=u.side===0?sub.defSide:sub.atkSide;
      if(u.gen.stats[0]<10){
        u.gen.stats[0]=Math.min(u.initStamina,u.gen.stats[0]+idiv(u.gen.stats[2],20)+1);
        u.moveLeft=Math.min(15,u.moveLeft+2);
        battleLog(u.gen.name+"體能不足，強制休息");
        continue;
      }
      B.curUnit=u;
      if(isHuman(B.sides[ownerSide].owner)){ subHumanMenu(u); return; }
      subAiUnit(u,function(){ showBattle(); waitBattle(subNextUnit); });
      return;
    }
    sub.hour++;
    subNextRound();
  }
  function subAdjacentEnemies(u){
    return B.sub.units.filter(function(v){
      return v.side!==u.side&&v.alive&&v.gen.troops>0&&
        hexNeighbors(u.x,u.y).some(function(c){return c.x===v.x&&c.y===v.y;});});
  }
  function subHumanMenu(u,_msg){
    showBattle((_msg?_msg+"\n":"")+u.gen.name+"（體"+u.gen.stats[0]+" 兵"+u.gen.troops+" 餘步"+u.moveLeft+"）命令:");
    dlgState={
      move:function(){ subMoveMenu(u); },
      duel:function(){
        var list=subAdjacentEnemies(u);
        if(!list.length){ subHumanMenu(u,"相鄰無敵將。"); return; }
        dlgState={pick:function(d){ duel(u,list[+d.id],function(){ subNextUnit(); }); },
                  cancel:function(){subHumanMenu(u);}};
        cmdArea(list.map(function(v,i){
          return '<button data-act="pick" data-id="'+i+'">單挑 '+esc(v.gen.name)+'</button>';
        }).join("")+'<button data-act="cancel" data-key="0">0.取消</button>');
      },
      attack:function(){
        var list=subAdjacentEnemies(u);
        if(!list.length){ subHumanMenu(u,"相鄰無敵將。"); return; }
        dlgState={pick:function(d){ subAttack(u,list[+d.id]); subNextUnit(); },
                  cancel:function(){subHumanMenu(u);}};
        cmdArea(list.map(function(v,i){
          return '<button data-act="pick" data-id="'+i+'">攻擊 '+esc(v.gen.name)+
            " 兵"+v.gen.troops+'</button>';
        }).join("")+'<button data-act="cancel" data-key="0">0.取消</button>');
      },
      view:function(){
        /*子戰場查看逐將,敵將每將10金(同主戰場查看函數語意)*/
        var ownerSide=u.side===0?B.sub.defSide:B.sub.atkSide, sd=B.sides[ownerSide];
        var list=B.sub.units.filter(function(v){return v.alive;});
        dlgState={pick:function(d){
            var v=list[+d.id];
            if(v.side!==u.side){
              if(sd.gold<10){ subHumanMenu(u,"查看敵軍須10金!"); return; }
              sd.gold-=10;
            }
            showBattle((v.side===0?"守":"攻")+" "+v.gen.name+" 兵"+v.gen.troops+
              " 體"+v.gen.stats[0]+" 謀"+v.gen.stats[1]+" 戰"+v.gen.stats[2]);
            waitAdvance(function(){subHumanMenu(u);});
          },cancel:function(){subHumanMenu(u);}};
        cmdArea(list.map(function(v,i){
          return '<button data-act="pick" data-id="'+i+'">'+(v.side===u.side?"本軍":"敵軍(10金)")+
            " "+esc(v.gen.name)+'</button>';
        }).join("")+'<button data-act="cancel" data-key="0">0.取消</button>');
      },
      rest:function(){ confirmDlg("休息 (Y/N):",function(){
        u.moveLeft=Math.min(15,u.moveLeft+2);
        u.gen.stats[0]=Math.min(u.initStamina,u.gen.stats[0]+idiv(u.gen.stats[2],20)+1);
        subNextUnit();
      },function(){subHumanMenu(u);}); }
    };
    cmdArea('<button data-act="move" data-key="1">1.行軍</button>'+
            '<button data-act="duel" data-key="2">2.單挑</button>'+
            '<button data-act="attack" data-key="3">3.攻擊</button>'+
            '<button data-act="view" data-key="7">7.查看</button>'+
            '<button data-act="rest" data-key="0">0.休息</button>');
  }
  function subMoveMenu(u){
    showBattle("行軍方向\n 4 5 6\n 1 2 3\n餘步("+u.moveLeft+")");
    dlgState={dir:function(d){
      var dir=+d.id, nx=u.x+DX[u.x&1][dir], ny=u.y+DY[u.x&1][dir];
      if(nx<0||nx>=12||ny<0||ny>=10){ showBattle("不可出界"); subMoveMenu(u); return; }
      var cell=B.sub.terrain[ny*12+nx], cost=MOVE_COST[cell&15];
      var occupied=B.sub.units.some(function(v){return v.alive&&v.x===nx&&v.y===ny;});
      if(cell===0xff||occupied||cost>u.moveLeft){
        showBattle("此格不可進入或餘步不足"); subMoveMenu(u); return;
      }
      u.x=nx; u.y=ny; u.moveLeft-=cost;
      if(u.moveLeft<=0) subNextUnit(); else subMoveMenu(u);
    },done:function(){ subHumanMenu(u); }};
    dirPad("結束行軍");
  }
  function subAttack(a,d){
    var dmgD=Math.trunc(a.gen.troops*a.power*0.01);
    var dmgA=Math.trunc(d.gen.troops*d.power*0.01);
    d.gen.troops-=dmgD; if(d.gen.troops<0||d.gen.troops>5000)d.gen.troops=0;
    a.gen.troops-=dmgA; if(a.gen.troops<0||a.gen.troops>5000)a.gen.troops=0;
    battleLog(a.gen.name+"攻擊"+d.gen.name+"（兵"+a.gen.troops+"/"+d.gen.troops+"）");
    sfx(96);
    if(a.gen.troops<=0&&a.alive){ a.alive=false;
      B.captured.push({gen:a.gen,winnerSide:d.side===0?B.sub.defSide:B.sub.atkSide});
      removeFromArmy(a.gen);
    }
    if(d.gen.troops<=0&&d.alive){ d.alive=false;
      B.captured.push({gen:d.gen,winnerSide:a.side===0?B.sub.defSide:B.sub.atkSide});
      removeFromArmy(d.gen);
    }
    showBattle();
  }
  function removeFromArmy(g){
    B.sides.forEach(function(sd){ sd.armies.forEach(function(ar){
      ar.members=ar.members.filter(function(x){return x.id!==g.id;}); }); });
  }
  function subAiUnit(u,cb){
    showBattle();
    if(rand(40)>((S.difficulty-1)%10)*4){ /*第十八輪B18-404:僅rand式決定,不查體能差(29d6:0c2c)*/
      u.gen.stats[0]=Math.min(u.initStamina,u.gen.stats[0]+idiv(u.gen.stats[2],20)+1);
      u.moveLeft=Math.min(15,u.moveLeft+2); return cb();
    }
    var enemies=subAdjacentEnemies(u);
    if(enemies.length){
      enemies.sort(function(a,b){return a.slot===0?-1:b.slot===0?1:b.gen.troops-a.gen.troops;});
      if(rand(4)===0) return duel(u,enemies[0],cb);
      subAttack(u,enemies[0]); return cb();
    }
    var targets=subAlive(1-u.side);
    if(targets.length){
      var guard=0;
      while(u.moveLeft>0&&guard++<20){
        var target=targets.reduce(function(a,t){
          var d=Math.abs(t.x-u.x)+Math.abs(t.y-u.y);
          return !a||d<a.d?{t:t,d:d}:a;},null).t;
        var best=null;
        hexNeighbors(u.x,u.y).forEach(function(c){
          var cell=B.sub.terrain[c.y*12+c.x], cost=MOVE_COST[cell&15];
          var occupied=B.sub.units.some(function(v){return v.alive&&v.x===c.x&&v.y===c.y;});
          if(cell===0xff||occupied||cost>u.moveLeft) return;
          var d=Math.abs(target.x-c.x)+Math.abs(target.y-c.y);
          if(!best||d<best.d)best={c:c,d:d,cost:cost};
        });
        if(!best)break;
        u.x=best.c.x; u.y=best.c.y; u.moveLeft-=best.cost;
        if(subAdjacentEnemies(u).length)break;
      }
      showBattle();
      var e2=subAdjacentEnemies(u);
      if(e2.length) subAttack(u,e2[0]);
    }
    cb();
  }
  function duel(a,d,cb){
    // 單挑（2662:60cc）
    playVoice([a.gen.id,433],a.gen); /*第七輪:姓名+台詞拼接*/
    var defOwnerSide=d.side===0?B.sub.defSide:B.sub.atkSide;
    function resolve(accept){
      if(!accept){
        var loss=0;
        if(d.gen.stats[1]>rand(10)+80)
          loss=idiv(d.gen.troops,50+rand(10)-idiv(d.gen.stats[2],10));
        else if(rand(5)+d.gen.stats[2]>=a.gen.stats[2])
          loss=idiv(d.gen.troops,Math.max(1,10-rand(idiv(d.gen.stats[2],20))));
        else
          loss=idiv(d.gen.troops,Math.max(1,25-rand(idiv(d.gen.stats[2],20))));
        d.gen.troops=Math.max(0,d.gen.troops-loss);
        battleLog(d.gen.name+"拒絕單挑，損失兵士"+loss);
        showBattle(); return cb();
      }
      var rounds=rand(idiv(a.gen.stats[2],2)+idiv(d.gen.stats[2],2))+
        idiv(a.gen.stats[2],7)+idiv(d.gen.stats[2],7);
      /*第十八輪B18-243:逐回合顯示第%d回合+體能條min(46,idiv(體,2))並等待(2662:68d0);
        體能條顏色表DG0x7ad8/特定回合換肖像未還原,文字條呈現明標部分*/
      function staminaBar(u){
        var n=Math.min(46,idiv(Math.max(0,u.gen.stats[0]),2)), bar="";
        for(var i=0;i<n;i++) bar+="\u2588";
        return bar;
      }
      var played=0;
      (function duelRound(r){
        if(r>rounds||a.gen.stats[0]<=0||d.gen.stats[0]<=0) return duelDone();
        played=r;
        var extra=r%10===0?rand(3):0;
        var victim=r%2===0?a:d, other=r%2===0?d:a;
        var dmg=Math.max(0,rand(5)+(other.gen.stats[2]-victim.gen.stats[2])-
          rand(6)-rand(5)-4)+extra;
        victim.gen.stats[0]=Math.max(0,victim.gen.stats[0]-dmg);
        showBattle("單挑第"+r+"回合\n"+a.gen.name+" 體"+a.gen.stats[0]+" "+staminaBar(a)+
          "\n"+d.gen.name+" 體"+d.gen.stats[0]+" "+staminaBar(d));
        waitBattle(function(){ duelRound(r+1); });
      })(1);
      function duelDone(){
      battleLog("單挑"+played+"回合："+a.gen.name+"體"+a.gen.stats[0]+
        " / "+d.gen.name+"體"+d.gen.stats[0]);
      var deaths=[];
      [a,d].forEach(function(u){
        if(u.gen.stats[0]<=0&&u.alive){
          u.alive=false; removeFromArmy(u.gen);
          if(rand(7)===0) deaths.push(u.gen);
          else B.captured.push({gen:u.gen,
            winnerSide:u===a?(d.side===0?B.sub.defSide:B.sub.atkSide):
                             (a.side===0?B.sub.defSide:B.sub.atkSide)});
        }
      });
      if(deaths.length){
        var msgs=[];
        processDeaths(deaths,msgs,function(){msgs.forEach(battleLog);showBattle();cb();});
      } else { showBattle(); cb(); }
      }
    }
    if(isHuman(B.sides[defOwnerSide].owner)){
      showBattle(a.gen.name+"向"+d.gen.name+"單挑…(Y/N)");
      dlgState={yes:function(){resolve(true);},no:function(){ /*第七輪F229:真人拒絕後戰力>=90強制接受*/ if(rand(5)+90<=d.gen.stats[2]){battleLog(d.gen.name+"戰力高昂,強制接受單挑");resolve(true);} else resolve(false); }};
      cmdArea('<button data-act="yes" data-key="y">Y.接受</button>'+
              '<button data-act="no" data-key="n">N.拒絕</button>');
      return;
    }
    var accept=false;
    if(rand(15)+d.gen.stats[2]-7>a.gen.stats[2])accept=true;
    var _r20=rand(20); /*第十七輪B17-234:四條件依序全求值,rand不短路*/
    if(idiv(a.gen.troops,2)>d.gen.troops&&_r20+d.gen.stats[2]>a.gen.stats[2])accept=true;
    if(idiv(a.gen.troops,5)>d.gen.troops)accept=true;
    var _rA=rand(((S.difficulty-1)%10+1)*3),_rB=rand(3);
    if(_rA===1&&_rB===1)accept=true;
    if(!accept&&rand(5)+90<=d.gen.stats[2])accept=true;
    resolve(accept);
  }
  function endSubBattle(){
    var cb=B.sub.cb, sub=B.sub; B.sub=null;
    /*第十七輪B17-419:俘虜裁決守清單先/攻後,各slot9->0*/
    var slotOf={}; sub.units.forEach(function(u){ slotOf[u.gen.id]={side:u.side,slot:u.slot}; });
    B.captured.sort(function(x,y){
      var a=slotOf[x.gen.id],b=slotOf[y.gen.id];
      if(!a||!b) return 0;
      return a.side!==b.side?a.side-b.side:b.slot-a.slot;
    });
    battleLog("對戰結束");
    processCaptured(function(){ cb(); });
  }
  // AI對AI自動結算（1ba7公式部分未解，近似明標）
  function autoBattle(watch){
    B.phase="auto";
    var guard=0;
    (function dayStep(){
      if(!B||guard++>=40) return finishBattle(0);
      battleLog("第"+B.day+"日");
      [0,1,2,3].forEach(function(si){
        B.sides[si].armies.forEach(function(ar,ai){
          if(!ar.members.length) return;
          if(ar.state>0){ ar.state--; return; }
          var enemies=[];
          B.sides.forEach(function(s2){ if(idiv(s2.side,2)!==idiv(si,2))
            s2.armies.forEach(function(a2,eai){
              if(a2.members.length&&a2.x>=0)enemies.push({side:s2.side,army:eai});});});
          if(enemies.length){
            var e=enemies[rand(enemies.length)];
            armyBattle(si,ai,e.side,e.army,1,function(){});
            /*每軍結算後即俘虜裁決(AI單次判定)*/
            while(B.captured.length){
              var item=B.captured.shift();
              var pre=item.gen.state===0?null:recruitScore(B.sides[item.winnerSide],item.gen);
              var choice=item.gen.state===0?1:(pre>0?4:2);
              adjudicate(item.gen,item.winnerSide,choice,function(){},pre);
            }
          }
        });
      });
      var winner=checkWin(); /*每日末判,不在開戰前先判*/
      if(winner!==null) return finishBattle(winner);
      if(B.day>=30) return finishBattle(0); /*第十七輪B17-502:30日守勝*/
      B.day++;
      if(watch&&!S.demo){
        /*看電腦戰役:攻守標題+完整log,依延時停留按鍵繼續,不閃過*/
        showBattle("查看電腦戰役："+prov(B.atkMain).name+"（"+B.atkOwnerName+"）攻 "+
          prov(B.defMain).name+"（"+B.defOwnerName+"）第"+(B.day-1)+"日結算");
        waitBattle(dayStep);
      } else dayStep();
    })();
  }
  function finishBattle(winner){
    if(!B||B.phase==="done") return;
    B.phase="done";
    var loser=winner===0?2:0;
    var winR=rulerBySlot(B.sides[winner].owner), loseR=rulerBySlot(B.sides[loser].owner);
    /*第十一輪:人望+-2移到俘虜裁決/佔領/賞賜後,不提前改招降門檻*/
    battleLog((winR?winR.name:"")+" 勝\n"+(loseR?loseR.name:"")+" 敗");
    var defP=prov(B.defMain);
    // 勝方盟軍回駐
    var winAlly=B.sides[winner+1];
    if(winAlly.prov>=1&&sideGenCount(winAlly)>0&&sideGenCount(B.sides[winner])>0){
      var home=prov(winAlly.prov);
      home.gold=clamp(home.gold+winAlly.gold,0,30000);
      home.rice=clamp(home.rice+winAlly.rice,0,30000);
      winAlly.armies.forEach(function(ar){ ar.members.forEach(function(g){
        g.prov=home.id; g._inBattle=false; delete g._srcProv; sanitizeGen(g); }); ar.members=[]; });
      winAlly.gold=0; winAlly.rice=0; /*第七輪F241/F243:回駐後歸零,佔領總和不雙計*/
      recalc(home);
    }
    // 敗方退兵/俘虜
    var retreatTasks=[];
    [loser,loser+1].forEach(function(si){
      B.sides[si].armies.forEach(function(ar,ai){
        if(ar.members.length) retreatTasks.push({si:si,ai:ai});
      });
    });
    (function doRetreat(i){
      if(i>=retreatTasks.length) return occupy();
      var t=retreatTasks[i];
      retreatArmy(t.si,t.ai,true,function(ok){
        if(!ok){
          var ar=B.sides[t.si].armies[t.ai];
          ar.members.slice().forEach(function(g){
            B.captured.push({gen:g,winnerSide:winner});
          });
          ar.members=[];
        }
        doRetreat(i+1);
      });
    })(0);
    function occupy(){
      processCaptured(function(){
        var totalGold=B.sides.reduce(function(a,sd){return a+sd.gold;},0);
        var totalRice=B.sides.reduce(function(a,sd){return a+sd.rice;},0);
        defP.gold=clamp(totalGold,0,30000);
        defP.rice=clamp(totalRice,0,30000);
        defP.loyal=Math.max(0,defP.loyal-(3+rand(15)));
        defP.land=Math.max(0,defP.land-(2+rand(15)));
        defP.flood=Math.min(100,defP.flood+4+rand(10));
        defP.price=Math.min(70,defP.price+5+rand(25));
        var winSide=B.sides[winner];
        if(!sideGenCount(winSide)&&sideGenCount(B.sides[winner+1])) winSide=B.sides[winner+1];
        var commander=null;
        winSide.armies.forEach(function(ar){
          ar.members.forEach(function(g){
            g.prov=B.defMain; g._inBattle=false; delete g._srcProv; sanitizeGen(g);
            if(g.id===winSide.commander)commander=g;
          });
          ar.members=[];
        });
        // 其餘參戰將領回來源郡
        B.sides.forEach(function(sd){
          sd.armies.forEach(function(ar){
            ar.members.forEach(function(g){
              if(g._inBattle){ g.prov=g._srcProv>=1?g._srcProv:(sd.prov>=1?sd.prov:B.defMain); g._inBattle=false; delete g._srcProv; sanitizeGen(g); }
            });
            ar.members=[];
          });
        });
        if(commander){
          defP.gov=commander.id;
          if(commander.state===3)commander.state=2;
        }
        // 物品掠奪
        if(winR&&loseR&&Object.keys(B.rulerDown).length){
          var got=[0,0,0,0];
          for(var i=0;i<4;i++){
            var qty=loseR.items[i+1];
            var take=idiv(qty,2)+rand(Math.max(1,idiv(qty,2)));
            take=Math.min(qty,take);
            loseR.items[i+1]-=take;
            winR.items[i+1]=Math.min(100,winR.items[i+1]+take);
            got[i]=take;
          }
          var bonusItem=rand(4); /*第七輪F246:敗君主隨機一類+2*/
          loseR.items[bonusItem+1]=Math.max(0,loseR.items[bonusItem+1]-2);
          winR.items[bonusItem+1]=Math.min(100,winR.items[bonusItem+1]+2);
          battleLog(winR.name+"主公, 我們發現"+got[0]+"兵書"+got[1]+"寶刀"+got[2]+"美女"+got[3]+"駿馬");
        }
        recalcAll(); /*第九輪C310-312:先recalc定新owner再賞賜*/
        var defOwnerR=rulerBySlot(defP.owner);
        /*第十一輪:刪winner>=2門檻,守方勝也賞賜*/
        var rewardHuman=defOwnerR&&isHuman(defP.owner);
        if(defOwnerR&&!isHuman(defP.owner)){
          for(var ri=1;ri<=4;ri++) defOwnerR.items[ri]=Math.min(100,defOwnerR.items[ri]+rand(2)+1);
          battleLog(defOwnerR.name+"獲得賞賜物品");
        }
        S.prov=B.defMain;
        var cb=B.cb;
        var title="戰役："+prov(B.atkMain).name+" 攻 "+prov(B.defMain).name;
        var msgs=[title].concat(B.log.slice(-30)); /*完整log摘要,不只8行*/
        var hadHuman=B.sides.some(function(sd){return sd.prov>=1&&isHuman(sd.owner);});
        var watch=S.watchBattle&&!hadHuman&&!S.demo;
        B=null;
        function afterReward(){
          if(winR)winR.renwang=Math.min(100,fin(winR.renwang,0)+2);
          if(loseR)loseR.renwang=Math.max(0,fin(loseR.renwang,0)-2);
          S.inDialog=false;
          processPendingInherit(function(){ cb(); });
        }
        playSong(rand(3)); // 戰後回大地圖rand(3)
        if(hadHuman||watch){
          showMap(); S.inDialog=true;
          dialog(esc(msgs.join("\n")).replace(/\n/g,"<br>")+'<span class="cursor"></span>');
          waitAdvance(function(){
            if(rewardHuman){ /*真人新owner賞賜選單,可重複至取消*/
              (function rewardMenu(){
                dialog(esc(defOwnerR.name+"主公,請選擇賞賜物品:\n兵書"+defOwnerR.items[1]+" 寶刀"+defOwnerR.items[2]+" 美女"+defOwnerR.items[3]+" 駿馬"+defOwnerR.items[4]));
                dlgState={pick:function(d){ var k=+d.id;
                    defOwnerR.items[k]=Math.min(100,defOwnerR.items[k]+1); rewardMenu(); },
                  cancel:function(){ afterReward(); }};
                cmdArea('<button data-act="pick" data-id="1" data-key="1">1.兵書</button>'+
                        '<button data-act="pick" data-id="2" data-key="2">2.寶刀</button>'+
                        '<button data-act="pick" data-id="3" data-key="3">3.美女</button>'+
                        '<button data-act="pick" data-id="4" data-key="4">4.駿馬</button>'+
                        '<button data-act="cancel" data-key="0">0.取消</button>');
              })();
            } else { afterReward(); } });
        } else afterReward();
      });
    }
  }

  // ---------- 音樂（WebAudio 追加合成） ----------
  var audioCtx=null,musicNodes=[],musicTimer=null,curSong=-1;
  function stopMusic(){ musicNodes.forEach(function(n){try{n.stop();}catch(e){}}); musicNodes=[];
    if(musicTimer){clearTimeout(musicTimer);musicTimer=null;} curSong=-1; }
  function playSong(idx){
    if(!S.music||!MUSIC[idx]) return;
    stopMusic(); curSong=idx;
    try{
    audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==="suspended") audioCtx.resume();
    var t0=audioCtx.currentTime+0.05, song=MUSIC[idx];
    song.notes.forEach(function(n){
      var start=n[0],dur=n[1],midi=n[2],vel=n[3],ch=n[4],inst=n[5]||"";
      var isDrum=/drum|snare|tom|cymbal|hihat/.test(inst)||(song.rhythm&&ch>=6);
      var g=audioCtx.createGain(); g.connect(audioCtx.destination);
      var peak=Math.min(0.18,(vel||80)/127*0.18);
      g.gain.setValueAtTime(0.0001,t0+start);
      g.gain.exponentialRampToValueAtTime(peak,t0+start+0.02);
      g.gain.exponentialRampToValueAtTime(0.0001,t0+start+Math.max(dur,0.08));
      var o=audioCtx.createOscillator();
      o.type=isDrum?"square":(/piano|organ/.test(inst)?"triangle":"sine");
      o.frequency.value=isDrum?(inst.indexOf("bdrum")>=0?60:180):440*Math.pow(2,(midi-69)/12);
      o.connect(g); o.start(t0+start); o.stop(t0+start+Math.max(dur,0.08)+0.05);
      musicNodes.push(o);
    });
    musicTimer=setTimeout(function(){ if(curSong===idx)playSong(idx); },
      Math.max(5000,(song.duration||30)*1000));
    }catch(e){}
  }
  // ---------- 鍵盤/觸控列 ----------
  document.addEventListener("pointerdown",function(){S._gestured=true;},true);
  document.addEventListener("keydown",function(ev){ S._gestured=true;
    if(ev.repeat&&(ev.key==="Enter"||ev.key===" ")) return; /*第十三輪防連按*/
    if(ev.target&&(ev.target.tagName==="INPUT"||ev.target.tagName==="SELECT")&&ev.key!=="Enter"&&ev.key!=="Escape") return;
    /*第十一輪兩位數輸入:逐鍵緩衝,Enter/確定送出,Backspace刪,Escape清除*/
    if(S._numBuf&&(S.scene==="players"||S.scene==="difficulty")){
      var nb=S._numBuf, disp=document.getElementById("numbuf");
      if(ev.key>="0"&&ev.key<="9"){
        if(nb.buf.length<2) nb.buf+=ev.key;
        if(disp) disp.textContent=" "+nb.buf;
        return;
      }
      if(ev.key==="Backspace"){ nb.buf=nb.buf.slice(0,-1);
        if(disp) disp.textContent=nb.buf?" "+nb.buf:""; return; }
      if(ev.key==="Escape"){ nb.buf=""; if(disp)disp.textContent=""; return; }
      if(ev.key==="Enter"||ev.key===" "){
        var v=parseInt(nb.buf,10);
        if(nb.buf!==""&&v>=nb.min&&v<=nb.max){ var cb=nb.cb; S._numBuf=null; cb(v); }
        else if(disp) disp.textContent=" "+nb.buf+"（請輸入"+nb.min+"-"+nb.max+"）";
        return;
      }
      return;
    }
    if(S.scene==="intro"){ S.introStep===0?showIntro(1):showMenu(); return; }
    if(S.scene==="menu"&&ev.key>="1"&&ev.key<="6"){ menuPick(ev.key); return; }
    if(S.scene==="scenario"&&ev.key>="1"&&ev.key<="6"){
      S.scenario=+ev.key-1; S.G=clone(DATA[S.scenario]); recalcAll(); showPlayerCount(); return; }
    if(S.scene==="music"&&ev.key>="1"&&ev.key<="5"){ playSong(+ev.key-1); return; }
    if((S.scene==="scenario"||S.scene==="music"||S.scene==="exit")&&(ev.key==="Enter"||ev.key==="Escape")){ showMenu(); return; }
    if(S.scene==="custom"&&ev.key==="Enter"){ var okb=document.getElementById("c-ok");
      if(okb&&!okb.disabled)okb.click(); return; }
    /*第十一輪:done/msg Enter與空白皆推進;子選單Escape返回/取消*/
    if(ev.key==="Enter"||ev.key===" "){
      var okBtn=screen.querySelector('[data-act="ok"]');
      if(okBtn){ okBtn.click(); return; }
    }
    if(ev.key==="Escape"){
      var cancelBtn=screen.querySelector('[data-act="cancel"]')||
                    screen.querySelector('[data-act="back"]')||
                    screen.querySelector('[data-act="no"]');
      if(cancelBtn){ cancelBtn.click(); return; }
      if(S.scene==="list"){ showMap(); return; }
    }
    var btn=screen.querySelector('[data-key="'+ev.key+'"]')||
            screen.querySelector('[data-key="'+ev.key.toLowerCase()+'"]');
    if(btn){ btn.click(); return; }
    if((ev.key===" "||ev.key==="Enter")&&S.scene==="list") showMap();
  });
  document.querySelectorAll("#touchbar button").forEach(function(b){
    b.onclick=function(){
      var inp=document.getElementById("numin");
      if(inp){ // 輸入數字時：數字鍵直接填入，確定/返回對應按鈕
        if(b.dataset.key>="0"&&b.dataset.key<="9"){
          inp.value=(inp.value==="0"?b.dataset.key:inp.value+b.dataset.key); return; }
        var act=b.dataset.key==="Escape"?"cancel":"ok";
        var btn=screen.querySelector('[data-act="'+act+'"]'); if(btn)btn.click(); return;
      }
      document.dispatchEvent(new KeyboardEvent("keydown",{key:b.dataset.key}));
    };
  });
  window.addEventListener("resize",function(){
    if(S.scene==="map") drawMap();
    if(S.scene==="battle"){ layoutBattleMain(); drawBattle(); }
  });
  // 測試介面（追加，非原版功能）
  window.__sanguo={state:S,showMenu:showMenu,showMap:showMap,
    start:function(sc,slot,difficulty){
      S.scenario=sc; S.G=clone(DATA[sc]); recalcAll();
      S.humans={}; if(slot>=0)S.humans[slot]=0;
      S.numPlayers=slot>=0?1:0; S.demo=slot<0; S.difficulty=difficulty||5;
      setupRulers();
    },
    startMulti:function(sc,slots,difficulty){
      S.scenario=sc; S.G=clone(DATA[sc]); recalcAll();
      S.humans={}; slots.forEach(function(slot,i){S.humans[slot]=i;});
      S.numPlayers=slots.length; S.demo=slots.length===0; S.difficulty=difficulty||5;
      setupRulers();
    },
    battle:function(a,aa,d,da){ startBattle(a,aa,d,da,function(){ processNext(); }); },
    threshold:strategyThreshold, aiProvince:aiProvince,
    settle:function(month,msgs){ S.month=month; var m=msgs||[];
      return new Promise(function(res){ settleSeason(m,function(){res(m);}); }); },
    processNext:processNext, prov:prov, gen:gen, rulerBySlot:rulerBySlot,
    setFast:function(v){ S._fastForward=!!v; },
    validateSave:validateSave, sanitizeGen:sanitizeGen, nextArmy:nextArmy,
    getBattle:function(){return B;}};
  var hash=location.hash.replace("#","");
  if(hash==="menu") showMenu();
  else if(hash==="map"){ // 測試捷徑（追加）：劇本1劉備開局
    S.scenario=0; S.G=clone(DATA[0]); recalcAll();
    S.humans={0:0}; S.numPlayers=1; S.demo=false; S.difficulty=5; setupRulers();
  }
  else showIntro(0);
})();
