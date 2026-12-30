// 《三國演義》DOS 網頁版 第二輪
// 證據：20.GRP 靜態反組譯公式（work/round2_formulas.md）、BASEMAS/STA/GEN 數據、
// DATA1/3 提取圖、MUS 靜態解碼音符。未解：戰場/AI/回合結算收入/謀略門檻，不自創。
// 追加（與原版分開）：觸控按鈕列、滑鼠點郡、localStorage 存檔、WebAudio 音色近似。
(function () {
  "use strict";
  var DATA = window.SANGUO_DATA, MUSIC = window.SANGUO_MUSIC || [];
  var screen = document.getElementById("screen");
  var SLOT_COLORS = ["#00aa00","#5555ff","#ff5555","#ffff55","#ff55ff","#aaaaaa",
                     "#00aaaa","#aa5500","#55ff55","#555555","#ffffff","#aa0000",
                     "#0000aa","#00aa55","#aa00aa","#555500"];
  var RANKS = ["君主","軍師","參軍","主簿","謀士","大將","副將","裨將","牙將"];
  var ZHOU = ["幽州","冀州","青州","弁州","充州","司隸","徐州","雍州","涼州","豫州","揚州","荊州","益州","交州"];
  var AUTO = ["正常","內政","軍事","自冶"];
  var TROOP_CAP = [5000,3000,2500,2000,1500,3000,2500,2000,1500];
  var COMMANDS = {
    "查看": ["選擇州郡","將軍列表","檢視將軍","領土列表","郡地理誌","君主物品"],
    "軍事": ["調動軍隊","發動戰役","運送錢糧"],
    "兵士": ["訓練兵士","徵兵","購買武器","調整兵力"],
    "內政": ["土地開發","洪水防冶","建築關寨","休息"],
    "商業": ["買入米糧","賣出米糧","開倉賑民"],
    "人事": ["尋訪人才","登用人才","賞賜金帛","撤職"],
    "君主": ["指定軍師","指定太守","郡縣自冶","賞賜物品","登用他國人才"],
    "謀略": ["驅虎吞狼","遠交近攻","偽書使疑","策反人民","聯合出兵"],
    "其他": ["結束","儲存","音樂","音效","延時","戰役","年號","語音","調整"]
  };
  var TOP = Object.keys(COMMANDS);
  var S = { scene:"intro", scenario:0, playerSlot:0, difficulty:5, month:1, yearAdd:0,
            prov:8, acted:{}, font:"kai", music:true, sound:true, voice:true,
            delay:0, voiceDelay:100, G:null };
  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  function G(){ return S.G; }
  function prov(id){ return G().provinces[id-1]; }
  function gen(id){ return G().generals[id]; }
  function rulerBySlot(slot){ return G().rulers.filter(function(r){return r.slot===slot;})[0]||null; }
  function player(){ return rulerBySlot(S.playerSlot); }
  function ownerName(p){ var r=rulerBySlot(p.owner); return r?r.name:"（空白地）"; }
  function gensIn(pid){ return G().generals.filter(function(g){return g.prov===pid;}); }
  function activeIn(pid){ return gensIn(pid).filter(function(g){return g.state>=0&&g.state<=3;}); }
  function wildIn(pid){ return gensIn(pid).filter(function(g){return g.state===8||g.state===10;}); }
  function rand(n){ return n<=0?0:Math.floor(Math.random()*n); }
  function idiv(a,b){ return Math.trunc(a/b); }
  function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
  function face(faceId,cls){
    if(faceId>=256) return "";
    return '<img class="'+(cls||"")+'" src="image/F'+("00"+faceId).slice(-3)+'.FAC.png" alt="">';
  }
  function el(html){ screen.innerHTML=html; }
  function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;"); }
  // 重算郡狀態（133b:3b18 已證實式）
  function recalc(p){
    var here=gensIn(p.id), act=activeIn(p.id);
    p.active=act.length;
    if(!here.length || !act.length){ p.owner=255; p.gov=65535; }
    else {
      p.owner=act[0].owner;
      var lord=act.filter(function(g){return g.state===0;})[0];
      if(lord) p.gov=lord.id;
      else if(!(p.gov<350 && gen(p.gov).prov===p.id && gen(p.gov).state>=0 && gen(p.gov).state<=3))
        p.gov=act[0].id;
      act.forEach(function(g){ if(g.id===p.gov){ if(g.state===3)g.state=2; }
                              else if(g.state===2) g.state=3; });
    }
    p.troops100=idiv(act.reduce(function(a,g){return a+g.troops;},0),100);
    p.wild=wildIn(p.id).length;
    if(p.gold<0)p.gold=rand(20); if(p.rice<0)p.rice=rand(20);
  }
  function recalcAll(){ G().provinces.forEach(recalc); }
  // 軍師諫言：rand(5)+80 < 軍師謀略（已證實）
  function advice(cb){
    var r=player(), adv=r&&r.advisor<350?gen(r.advisor):null;
    if(adv && rand(5)+80 < adv.stats[1]){
      confirmDlg(adv.name+"軍師諫言。\n主公是否繼續呢(Y/N):", cb, function(){ showMap(); });
    } else cb();
  }
  // ---------- 通用對話 UI（按鈕為觸控追加，數字鍵盤同原版） ----------
  var dlgState=null;
  function dialog(html){ var d=document.getElementById("dialog"); if(d)d.innerHTML=html; }
  function cmdArea(html){ var c=document.getElementById("cmds"); if(c)c.innerHTML=html; bindCmds(); }
  function bindCmds(){
    screen.querySelectorAll("[data-act]").forEach(function(b){
      b.onclick=function(){ if(dlgState&&dlgState[b.dataset.act]) dlgState[b.dataset.act](b.dataset); };
    });
  }
  function confirmDlg(text,yes,no){
    dialog(esc(text).replace(/\n/g,"<br>"));
    dlgState={yes:yes,no:no||function(){showMap();}};
    cmdArea('<button data-act="yes" data-key="y">Y.是</button><button data-act="no" data-key="n">N.否</button>');
  }
  function msgDlg(text,cb){
    dialog(esc(text).replace(/\n/g,"<br>"));
    dlgState={ok:cb||function(){showMap();}};
    cmdArea('<button data-act="ok" data-key=" ">請按任一鍵</button>');
  }
  function pickGeneral(title,list,cb,onCancel){
    dialog(esc(title));
    dlgState={pick:function(d){ cb(gen(+d.id)); },cancel:onCancel||function(){showMap();}};
    cmdArea(list.map(function(g,i){
      return '<button data-act="pick" data-id="'+g.id+'" data-key="'+((i+1)%10)+'">'+
        (i+1)+'.'+esc(g.name)+' '+RANKS[g.rank]+' 謀'+g.stats[1]+' 戰'+g.stats[2]+
        ' 魅'+g.stats[3]+' 兵'+g.troops+'</button>';
    }).join("")+'<button data-act="cancel" data-key="0">0.取消</button>');
  }
  function pickProvince(title,list,cb,onCancel){
    dialog(esc(title));
    dlgState={pick:function(d){ cb(prov(+d.id)); },cancel:onCancel||function(){showMap();}};
    cmdArea(list.map(function(p){
      return '<button data-act="pick" data-id="'+p.id+'">'+p.id+'.'+esc(p.name)+
        '（'+ownerName(p)+'）</button>';
    }).join("")+'<button data-act="cancel" data-key="0">0.取消</button>');
  }
  function inputNum(title,max,cb,onCancel){
    dialog(esc(title)+'<br><input id="numin" type="number" min="0" max="'+max+'" value="0"> (0-'+max+')');
    dlgState={ok:function(){
        var v=clamp(parseInt(document.getElementById("numin").value||"0",10)||0,0,max); cb(v); },
      cancel:onCancel||function(){showMap();}};
    cmdArea('<button data-act="ok" data-key="Enter">確定</button><button data-act="cancel" data-key="0">0.取消</button>');
    var inp=document.getElementById("numin"); if(inp)inp.focus();
  }
  function done(msg){ S.acted[S.prov]=true; recalc(prov(S.prov)); showMap(msg); }
  function promptText(){
    var p=prov(S.prov), r=player();
    if(p.owner!==S.playerSlot) return p.name+"（"+ownerName(p)+"）\n查看指令可用。";
    if(S.acted[S.prov]) return r.name+"主公,請對("+p.id+")\n"+p.name+"下您的命令:\n（本郡本月已執行）";
    return r.name+"主公,請對("+p.id+")\n"+p.name+"下您的命令:";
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
    S.scene="menu"; stopMusic();
    el('<div class="menu"><div class="plaque"><img class="pix" src="image/MENU0A.IMG.png" alt="三國">'+
       '<img class="pix" src="image/MENU0B.IMG.png" alt="演義"></div>'+
       '<div class="cols"><div class="side">主選擇單</div><div class="btns">'+
       '<button data-m="1">1.開始新遊戲</button><button data-m="4">4.使用隸書字</button>'+
       '<button data-m="2">2.載入舊進度</button><button data-m="5">5.音樂欣賞</button>'+
       '<button data-m="3">3.使用楷書字</button><button data-m="6">6.回作業系統</button>'+
       '</div></div><img class="seal" src="image/MENU3.IMG.png" alt=""></div>');
    screen.querySelectorAll("button").forEach(function(b){ b.onclick=function(){menuPick(b.dataset.m);}; });
  }
  function menuPick(m){
    if(m==="1") showScenario();
    else if(m==="2") showLoad();
    else if(m==="3"){ document.body.classList.remove("lishu"); S.font="kai"; }
    else if(m==="4"){ document.body.classList.add("lishu"); S.font="lishu"; }
    else if(m==="5") showMusic();
    else if(m==="6") el('<div class="panel-screen"><h1>回作業系統</h1>'+
      '<p class="note">網頁版無法回到 DOS（降級明示）。</p><div class="opts"><button id="back">回主選單</button></div></div>'),
      document.getElementById("back").onclick=showMenu;
  }
  function showMusic(){
    S.scene="music";
    var songs=["思古","小徑","風雲","戰鼓","末路"];
    el('<div class="panel-screen"><h1>音樂欣賞</h1><div class="opts">'+
       songs.map(function(s,i){return '<button data-s="'+i+'">'+(i+1)+'.'+s+'</button>';}).join("")+
       '<button id="stop">停止</button><button id="back">回主選單</button></div>'+
       '<p class="note">MUS 樂曲事件已靜態解碼，WebAudio 合成音色為追加近似（原版 AdLib OPL2）；曲名與項序對應未證實，依項序播放。</p></div>');
    screen.querySelectorAll("[data-s]").forEach(function(b){ b.onclick=function(){playSong(+b.dataset.s);}; });
    document.getElementById("stop").onclick=stopMusic;
    document.getElementById("back").onclick=showMenu;
  }
  function showScenario(){
    S.scene="scenario";
    el('<div class="panel-screen"><h1>請選擇劇本</h1><div class="opts">'+
       DATA.map(function(s,i){return '<button data-i="'+i+'">'+(i+1)+' '+s.name+'</button>';}).join("")+
       '</div><p class="note">六個時期來自原版字串與 BASE*.001-.006 數據。</p></div>');
    screen.querySelectorAll("button").forEach(function(b){
      b.onclick=function(){ S.scenario=+b.dataset.i; S.G=clone(DATA[S.scenario]); recalcAll(); showRuler(); };
    });
  }
  function showRuler(){
    S.scene="ruler";
    el('<div class="panel-screen"><h1>請問有幾人玩(0-16):</h1>'+
       '<p class="note">本輪單人（1人）；0人電腦示範與多人未實作（明示）。第1位,請選擇(1-'+G().rulers.length+'):</p>'+
       '<div class="ruler-grid">'+
       G().rulers.map(function(r,i){
         return '<button data-slot="'+r.slot+'">'+face(r.face)+
           '<div class="nm"><span style="color:'+SLOT_COLORS[r.slot]+'">■</span> '+(i+1)+' '+r.name+'</div></button>';
       }).join("")+'</div></div>');
    screen.querySelectorAll("button").forEach(function(b){
      b.onclick=function(){ S.playerSlot=+b.dataset.slot; showDifficulty(); };
    });
  }
  function showDifficulty(){
    S.scene="difficulty";
    var btns=""; for(var d=1;d<=20;d++) btns+='<button data-d="'+d+'">'+d+'</button>';
    el('<div class="panel-screen"><h1>請設定難度(1-20):</h1><div class="opts diff">'+btns+'</div>'+
       '<p class="note">採 20.GRP 增強版模組（難度1-20；封包現行 DATA5 為10版1-10）。難度影響公式未全證實，本輪只記錄設定。</p></div>');
    screen.querySelectorAll("button").forEach(function(b){
      b.onclick=function(){
        S.difficulty=+b.dataset.d; S.month=1; S.yearAdd=0; S.acted={};
        var mine=G().provinces.filter(function(p){return p.owner===S.playerSlot;});
        S.prov=mine.length?mine[0].id:8; showMap();
      };
    });
  }
  function monthName(){ return ["元","二","三","四","五","六","七","八","九","十","十一","十二"][S.month-1]+"月"; }
  function season(){ return ["春","夏","秋","冬"][Math.floor((S.month-1)/3)%4]; }
  function yearLabel(){
    var base=G().name; // 如中平六年；跨年年號推進未證實，只加註年數
    return base+(S.yearAdd?("+"+S.yearAdd+"年"):"");
  }
  var mapCache={imgs:null,filled:null,sig:""};
  function loadMap(cb){
    if(mapCache.imgs) return cb();
    var names=["MAINMAP1.IMG.png","MAINMAP3.IMG.png","MAINMAP4.IMG.png","MAINMAP5.IMG.png",
               "MAINMAP7.IMG.png","MAINMAPB.IMG.png","MAINMAPC.IMG.png","MAINMAP8.IMG.png"];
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
    x.drawImage(im["MAINMAP1.IMG.png"],0,0);
    x.drawImage(im["MAINMAP3.IMG.png"],0,36);
    x.drawImage(im["MAINMAP4.IMG.png"],72,36);
    x.drawImage(im["MAINMAP5.IMG.png"],240,36);
    x.drawImage(im["MAINMAP7.IMG.png"],408,36);
    x.drawImage(im["MAINMAPB.IMG.png"],416,36);
    x.drawImage(im["MAINMAPC.IMG.png"],416,189);
    x.drawImage(im["MAINMAP8.IMG.png"],0,372);
    // 整郡平塗勢力色：預算遮罩（白像素依最近郡種子分配，file://亦可）
    var masks=window.SANGUO_MASKS||[];
    G().provinces.forEach(function(p,i){
      if(p.owner>=16||!masks[i]) return;
      x.fillStyle=SLOT_COLORS[p.owner];
      masks[i].forEach(function(r){ x.fillRect(72+r[1],36+r[0],r[2]-r[1]+1,1); });
    });
    mapCache.filled=c; mapCache.sig=sig; return c;
  }
  function drawMap(){
    loadMap(function(){
      var canvas=document.getElementById("mapcv"); if(!canvas) return;
      var W=canvas.width=canvas.clientWidth*(window.devicePixelRatio||1);
      var H=canvas.height=canvas.clientHeight*(window.devicePixelRatio||1);
      var ctx=canvas.getContext("2d"); ctx.imageSmoothingEnabled=false;
      ctx.fillStyle="#000"; ctx.fillRect(0,0,W,H);
      var scale=Math.min(W/640,H/408), ox=(W-640*scale)/2, oy=(H-408*scale)/2;
      ctx.drawImage(filledMap(),ox,oy,640*scale,408*scale);
      canvas._geo={ox:ox,oy:oy,scale:scale};
    });
  }
  function showMap(msg){
    S.scene="map";
    var p=prov(S.prov), r=rulerBySlot(p.owner);
    var gov=p.gov<350?gen(p.gov):null;
    el('<div class="map-screen"><div class="map-main"><div class="map-stage"><canvas id="mapcv"></canvas>'+
       '<div class="date-strip">'+esc(yearLabel()+monthName()+season())+'</div>'+
       '<div class="info">'+
       (r?face(r.face,"face"):"")+
       '<h2>'+esc(p.name)+'</h2> '+ZHOU[p.zhou]+' '+p.id+'<br>'+
       '君主 '+(r?esc(r.name):"（空白地）")+(r?'　人望:'+r.renwang:"")+'<br>'+
       AUTO[p.auto]+(p.war<42?' [作戰]':"")+'<br>'+
       '土地價值 '+p.land+'<br>洪水率 '+p.flood+'<br>物價 '+p.price+'<br>'+
       '民眾忠誠 '+p.loyal+'<br>人口 '+(p.pop100*100)+'<br>'+
       '<span class="gold">金 '+p.gold+'</span><br><span class="gold">米 '+p.rice+'</span><br>'+
       '在野武將 '+p.wild+'<br>現役將 '+p.active+'<br>兵士 '+(p.troops100*100)+
       (gov?'<br>太守 '+esc(gov.name):"")+
       (r?'<div class="ruler-name">'+esc(r.name)+'</div>':"")+
       '</div>'+
       '<div class="dialog" id="dialog"></div></div></div>'+
       '<div class="cmd-grid" id="cmds"></div></div>');
    dialog(esc(msg||promptText()).replace(/\n/g,"<br>")+'<span class="cursor"></span>');
    dlgState={top:function(d){ showSub(d.t); },menu:function(){showMenu();}};
    cmdArea(TOP.map(function(t,i){return '<button data-act="top" data-t="'+t+'" data-key="'+(i+1)+'">'+(i+1)+'.'+t+'</button>';}).join("")+
            '<button data-act="menu">回主選單</button>');
    drawMap();
    var canvas=document.getElementById("mapcv");
    canvas.onclick=function(ev){
      var g=canvas._geo; if(!g) return;
      var rect=canvas.getBoundingClientRect();
      var mx=((ev.clientX-rect.left)*(window.devicePixelRatio||1)-g.ox)/g.scale-72;
      var my=((ev.clientY-rect.top)*(window.devicePixelRatio||1)-g.oy)/g.scale-36;
      var best=null,bd=1e18;
      G().provinces.forEach(function(pp){
        var dx=pp.x-mx,dy=pp.y-my,dd=dx*dx+dy*dy;
        if(dd<bd){bd=dd;best=pp;}
      });
      if(best){ S.prov=best.id; showMap(); }
    };
  }
  function showSub(top){
    dialog(esc(top)+"<br>請下命令:");
    dlgState={sub:function(d){ doCommand(top,d.s); },back:function(){showMap();}};
    cmdArea(COMMANDS[top].map(function(s,i){
      return '<button data-act="sub" data-s="'+s+'" data-key="'+(i+1)+'">'+(i+1)+'.'+s+'</button>';
    }).join("")+'<button data-act="back" data-key="0">0.返回</button>');
  }
  function canCommand(){
    var p=prov(S.prov);
    if(p.owner!==S.playerSlot){ msgDlg("此郡非我方領地，只能查看。"); return false; }
    if(S.acted[S.prov]){ msgDlg("本郡本月已執行指令。"); return false; }
    return true;
  }
  function doCommand(top,sub){
    if(top==="查看") return viewCommand(sub);
    if(top==="其他") return otherCommand(sub);
    if(!canCommand()) return;
    if(top==="內政") return domestic(sub);
    if(top==="商業") return commerce(sub);
    if(top==="兵士") return troopsCmd(sub);
    if(top==="人事") return personnel(sub);
    if(top==="君主") return rulerCmd(sub);
    if(top==="軍事") return military(sub);
    if(top==="謀略"){
      var r=player(), adv=r.advisor<350?gen(r.advisor):null;
      if(!adv||adv.prov!==S.prov) return msgDlg("只有軍師所在郡才能執行");
      return msgDlg(sub+"：成功門檻公式未全證實，未實作（不自創）。");
    }
  }
  // ---------- 查看 ----------
  function showList(title,heads,rows){
    S.scene="list";
    el('<div class="list-screen"><h1>'+esc(title)+'</h1><table><tr>'+
       heads.map(function(h){return "<th>"+esc(h)+"</th>";}).join("")+'</tr>'+
       rows.map(function(r){return "<tr>"+r.map(function(c){return "<td>"+esc(c)+"</td>";}).join("")+"</tr>";}).join("")+
       '</table><button class="back" id="back">返回</button></div>');
    document.getElementById("back").onclick=function(){showMap();};
  }
  function viewCommand(sub){
    var p=prov(S.prov);
    if(sub==="選擇州郡") return pickProvince("選擇州郡",G().provinces,function(pp){S.prov=pp.id;showMap();});
    if(sub==="將軍列表"){
      var gens=activeIn(p.id).concat(wildIn(p.id));
      return showList(p.name+" 將軍列表",["號","姓名","現任","體能","謀略","戰力","魅力","忠誠","年齡","兵士","武裝"],
        gens.map(function(g){return [g.id,g.name,RANKS[g.rank],g.stats[0],g.stats[1],g.stats[2],g.stats[3],
          g.loyalty===255?"-":g.loyalty,g.age,g.troops,g.arm];}));
    }
    if(sub==="檢視將軍"){
      var list=gensIn(p.id).filter(function(g){return g.state<=10;});
      if(!list.length) return msgDlg("本郡無將軍。");
      return pickGeneral("檢視那位",list,function(g){
        S.scene="list";
        el('<div class="list-screen gen-card"><h1>'+esc(g.name)+'</h1>'+face(g.face,"bigface")+
          '<table>'+
          [["職位",RANKS[g.rank]],["年齡",g.age],["體能",g.stats[0]],["謀略",g.stats[1]],
           ["戰力",g.stats[2]],["魅力",g.stats[3]],["忠誠",g.loyalty===255?"-":g.loyalty],
           ["兵士",g.troops],["訓練度",g.train],["武裝度",g.arm],
           ["所在郡",g.prov>=1&&g.prov<=42?prov(g.prov).name:"-"],
           ["君主",g.owner<16?ownerName({owner:g.owner}):"-"]]
          .map(function(r){return "<tr><th>"+r[0]+"</th><td>"+esc(r[1])+"</td></tr>";}).join("")+
          '</table><button class="back" id="back">返回</button></div>');
        document.getElementById("back").onclick=function(){showMap();};
      });
    }
    if(sub==="領土列表"){
      var mine=G().provinces.filter(function(x){return x.owner===S.playerSlot;});
      return showList(player().name+" 領土列表",["郡","州","金","米","人口","土地","洪水","物價","民忠","兵士"],
        mine.map(function(x){return [x.id+" "+x.name,ZHOU[x.zhou],x.gold,x.rice,x.pop100*100,x.land,x.flood,x.price,x.loyal,x.troops100*100];}));
    }
    if(sub==="郡地理誌")
      return showList("郡地理誌",["郡","州","君主","鄰接郡"],
        G().provinces.map(function(x){return [x.id+" "+x.name,ZHOU[x.zhou],ownerName(x),x.neighbors.join(",")];}));
    if(sub==="君主物品"){
      var items=["玉璽","兵書","寶刀","美女","駿馬"], r=player();
      return showList(r.name+"主公 您的物品列表",["物品","數量"],items.map(function(n,i){return [n,r.items[i]];}));
    }
  }
  // ---------- 內政（公式已證實） ----------
  function domestic(sub){
    var p=prov(S.prov);
    if(sub==="休息") return advice(function(){
      confirmDlg("休息 (Y/N):",function(){done("休息。");},function(){showMap();}); });
    if(sub==="洪水防冶"&&p.gold<10) return msgDlg("防洪須用10金");
    if(sub==="建築關寨"){
      if(p.fort>=5) return msgDlg("關寨已達上限5座。");
      var cost=100*p.price;
      if(p.gold<cost) return msgDlg("建築關寨須用"+cost+"金（100×物價），金不足。");
      return advice(function(){
        var list=activeIn(p.id);
        pickGeneral("建築關寨（謀略須>79）派那一位將軍去",list,function(g){
          if(g.stats[1]<=79) return msgDlg("謀略須大於79。");
          pickFortCell(p,function(cell){
            p.terrain[cell]=(p.terrain[cell]&0xf6)|0x06; p.fort++; p.gold-=cost;
            done("建築關寨完成。金-"+cost+"，關寨"+p.fort+"座。");
          });
        });
      });
    }
    advice(function(){
      pickGeneral(sub==="土地開發"?"<土地開發>派那一位將軍去":"<洪水防冶>派那一位將軍去",
        activeIn(p.id),function(g){
          if(sub==="土地開發"){
            var gain=idiv(Math.max(0,g.stats[1]-50),12);
            p.land=Math.min(100,p.land+gain); p.gold=Math.max(0,p.gold-10);
            done("土地價值"+p.land+"（+"+gain+"），金"+p.gold+"。");
          }else{
            var dec=idiv(g.stats[1],10);
            p.flood=Math.max(0,p.flood-dec); p.gold-=10;
            done("洪水防冶度"+dec+"，洪水率"+p.flood+"，金"+p.gold+"。");
          }
        });
    });
  }
  function pickFortCell(p,cb){
    dialog("選擇關寨位置（12×10地形格）");
    dlgState={cell:function(d){cb(+d.id);},cancel:function(){showMap();}};
    var html='<div class="fort-grid">';
    for(var y=0;y<10;y++)for(var x=0;x<12;x++){
      var v=p.terrain[y*12+x], ok=v!==0xff&&(v&0xf0)>=0xa0;
      html+='<button data-act="'+(ok?"cell":"none")+'" data-id="'+(y*12+x)+'" '+(ok?"":"disabled")+'>'+
        (v&0x0f).toString(16)+'</button>';
    }
    cmdArea(html+'</div><button data-act="cancel" data-key="0">0.取消</button>');
  }
  // ---------- 商業 ----------
  function commerce(sub){
    var p=prov(S.prov), rate=idiv(100-p.price,10);
    if(sub==="買入米糧"){
      if(p.gold===0) return msgDlg("金不足。");
      var maxSpend=Math.min(p.gold,idiv(30000-p.rice,rate));
      if(maxSpend<=0) return msgDlg("糧倉已滿。");
      return advice(function(){ inputNum("買入米糧，支出多少金（匯率"+rate+"米/金）",maxSpend,function(x){
        if(!x) return showMap(); p.gold-=x; p.rice+=x*rate;
        done("金"+p.gold+"，米"+p.rice+"。"); }); });
    }
    if(sub==="賣出米糧"){
      if(p.rice===0) return msgDlg("米不足。");
      var maxSell=Math.min(p.rice,clamp(rate*(30000-p.gold),0,30000));
      if(maxSell<=0) return msgDlg("金庫已滿。");
      return advice(function(){ inputNum("賣出米糧，賣多少米（匯率"+rate+"米/金）",maxSell,function(x){
        if(!x) return showMap(); p.rice-=x; p.gold+=idiv(x,rate);
        done("金"+p.gold+"，米"+p.rice+"。"); }); });
    }
    if(sub==="開倉賑民"){
      if(p.rice===0) return msgDlg("米不足。");
      var gov=p.gov<350?gen(p.gov):null, cap=gov?idiv(gov.stats[3],3):0;
      return advice(function(){ inputNum("開倉賑民，給多少米",Math.min(p.rice,5000),function(x){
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
      if(p.gold<5) return msgDlg("尋訪須用5金");
      var cand=gensIn(p.id).filter(function(g){return g.state===9;});
      var target=cand.length?cand[rand(cand.length)]:null;
      return advice(function(){
        pickGeneral("<尋訪人才>派那一位將軍",activeIn(p.id),function(g){
          var ok=target&&g.stats[1]>=rand(60);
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
            g.loyalty=Math.min(100,loyalty); g.state=3; g.owner=gov?gov.owner:S.playerSlot;
            recalc(p); msgDlg(g.name+"登用成功，忠誠"+g.loyalty+"。",loop);
          });
        },function(){ any?done("登用完成。"):showMap(); });
      })();
      return;
    }
    if(sub==="賞賜金帛"){
      if(p.gold<=0) return msgDlg("金不足。");
      var gifted={},any=false;
      return advice(function(){
        (function loop(){
          var list=activeIn(p.id).filter(function(g){return !gifted[g.id];});
          if(!list.length||p.gold<=0) return any?done("賞賜完成。"):showMap();
          pickGeneral("<賞賜金帛>賞賜那一位將軍",list,function(g){
            inputNum("賞賜"+g.name+"多少金",Math.min(p.gold,100),function(x){
              if(x>0){
                any=true; gifted[g.id]=1; p.gold-=x;
                var gov=p.gov<350?gen(p.gov):null;
                var den=Math.max(g.stats[1],g.stats[2]);
                if(g.loyalty!==255&&den>0)
                  g.loyalty=Math.min(100,Math.trunc(g.loyalty+(gov?gov.stats[3]:0)/den*x*0.5));
              }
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
            if(g.state===1){ r.advisor=65535; }
            g.owner=255; g.state=8; recalc(p);
            // 原版撤職成功仍回-1，不結束本郡回合（已證實）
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
      var list=G().generals.filter(function(g){return g.owner===S.playerSlot&&g.state>=1&&g.state<=3;});
      return pickGeneral("<指定軍師>謀略須大於79\n指定那一位",list,function(g){
        if(g.state===0) return msgDlg("君主不可任軍師");
        if(g.stats[1]<=79) return msgDlg("謀略須大於79。");
        if(r.advisor<350){ var old=gen(r.advisor);
          old.state=(prov(old.prov).gov===old.id)?2:3; }
        g.state=1; r.advisor=g.id; recalcAll();
        done(g.name+"將任"+r.name+"的軍師");
      });
    }
    if(sub==="指定太守"){
      var mine=G().provinces.filter(function(x){return x.owner===S.playerSlot;});
      return pickProvince("指定那一郡的太守",mine,function(pp){
        pickGeneral("<指定太守>指定那一位",activeIn(pp.id),function(g){
          if(pp.gov<350&&gen(pp.gov).state===2) gen(pp.gov).state=3;
          if(g.state===3) g.state=2;
          pp.gov=g.id; recalc(pp);
          done(g.name+"將任"+pp.name+"的太守");
        });
      });
    }
    if(sub==="郡縣自冶"){
      var mine2=G().provinces.filter(function(x){return x.owner===S.playerSlot;});
      return pickProvince("授權自冶那一郡",mine2,function(pp){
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
      var mine3=G().provinces.filter(function(x){return x.owner===S.playerSlot;});
      return pickProvince("賞賜那一郡的將軍",mine3,function(pp){
        pickGeneral("賞賜那一位",activeIn(pp.id),function(g){
          dialog("賞賜"+esc(g.name)+"\n那一樣(2-5):<br>2.兵書("+r.items[1]+") 3.寶刀("+r.items[2]+
                 ") 4.美女("+r.items[3]+") 5.駿馬("+r.items[4]+")");
          dlgState={pick:function(d){
            var k=+d.id; // 2..5 對應 items[1..4]
            if(r.items[k-1]<=0) return msgDlg("物品不足。");
            r.items[k-1]--;
            var before=g.stats.slice(), loyAdd=0;
            if(k===2){ g.stats[1]+=2; loyAdd=rand(30)+idiv(g.stats[1],2); }
            if(k===3){ g.stats[2]+=3; loyAdd=rand(30)+idiv(g.stats[2],2); }
            if(k===4){ g.stats[3]+=5; loyAdd=rand(50)+50; }
            if(k===5){ g.stats[3]+=3; g.stats[2]+=2; loyAdd=rand(30)+idiv(g.stats[2],2); }
            for(var i=1;i<4;i++) g.stats[i]=Math.max(before[i],Math.min(90,g.stats[i]));
            if(g.loyalty!==255) g.loyalty=Math.min(100,g.loyalty+loyAdd);
            done("賞賜完成。"+g.name+"忠誠"+g.loyalty+"。");
          },cancel:function(){showMap();}};
          cmdArea([2,3,4,5].map(function(k){
            return '<button data-act="pick" data-id="'+k+'" data-key="'+k+'">'+k+'.'+
              ["","兵書","寶刀","美女","駿馬"][k-1]+'</button>';}).join("")+
            '<button data-act="cancel" data-key="0">0.取消</button>');
        });
      });
    }
    if(sub==="登用他國人才"){
      recalc(p);
      if(p.active>=50) return msgDlg("本郡將軍已達50人上限。");
      if(p.gold<100) return msgDlg("登用他國人才須用100金");
      return pickProvince("登用那一郡的將軍",G().provinces,function(pp){
        var list=activeIn(pp.id).filter(function(g){return g.owner!==S.playerSlot;});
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
            g.loyalty=clamp(idiv(100-g.loyalty,2)+idiv(r.renwang,2),0,100);
            g.owner=S.playerSlot; g.state=3; g.prov=p.id;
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
    if(sub==="發動戰役") return msgDlg("戰場公式未還原（入口已定位），未實作，不自創。");
    var srcList=(p.gov<350&&gen(p.gov).state===0)?
      G().provinces.filter(function(x){return x.owner===S.playerSlot;}):[p];
    pickProvince(sub==="調動軍隊"?"調動軍隊：來源郡":"運送錢糧：來源郡",srcList,function(src){
      var dests;
      if(sub==="調動軍隊")
        dests=src.neighbors.map(prov).filter(function(x){return x.owner===S.playerSlot||x.owner===255;});
      else
        dests=G().provinces.filter(function(x){return x.owner===S.playerSlot&&x.id!==src.id;});
      if(!dests.length) return msgDlg("無可前往的郡。");
      pickProvince("目的郡",dests,function(dst){
        if(sub==="運送錢糧") return transport(src,dst);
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
                S.acted[src.id]=true; showMap("調動完成："+gs.length+"將至"+dst.name+"。");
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
        advice(function(){
          var gov=src.gov<350?gen(src.gov):null, cha=gov?gov.stats[3]:0;
          var dg=Math.trunc(gold*(cha+50)/150), dr=Math.trunc(rice*(cha+50)/150);
          src.gold-=gold; src.rice-=rice;
          dst.gold=clamp(dst.gold+dg,0,30000); dst.rice=clamp(dst.rice+dr,0,30000);
          S.acted[src.id]=true;
          showMap("運送完成："+dst.name+"收到金"+dg+"、米"+dr+"（損耗依太守魅力）。");
        });
      });
    });
  }
  // ---------- 其他 ----------
  function otherCommand(sub){
    if(sub==="結束") return confirmDlg("結束本月 (Y/N):",function(){
      S.month++; if(S.month>12){S.month=1;S.yearAdd++;}
      S.acted={};
      var mine=G().provinces.filter(function(x){return x.owner===S.playerSlot;});
      if(mine.length) S.prov=mine[0].id;
      showMap(yearLabel()+monthName()+season()+"。（回合結算收入/AI公式未解，本輪只推進月份，不自創）");
    },function(){showMap();});
    if(sub==="儲存") return showSave();
    if(sub==="音樂"){ S.music=!S.music; if(!S.music)stopMusic();
      return showMap("音樂狀態"+(S.music?"開啟":"關閉")); }
    if(sub==="音效"){ S.sound=!S.sound; return showMap("音效狀態"+(S.sound?"開啟":"關閉")); }
    if(sub==="語音"){ S.voice=!S.voice;
      return showMap("語音狀態"+(S.voice?"開啟":"關閉")+"（OKR編碼已解，台詞對應未解，無聲）"); }
    if(sub==="延時") return inputNum("設定延遲時間\n0:等待按鍵(0-100):",100,function(v){
      S.delay=v; showMap("延時"+v); });
    if(sub==="調整") return inputNum("語音延遲\n(1-30000):",30000,function(v){
      S.voiceDelay=Math.max(1,v); showMap("語音延遲"+S.voiceDelay); });
    return msgDlg(sub+"：未實作（公式/版式未證實）。");
  }
  function saveLabel(){
    return player().name+" 在"+prov(S.prov).name;
  }
  function showSave(){
    S.scene="save";
    var slots=[];
    for(var i=1;i<=6;i++){
      var s=null; try{s=JSON.parse(localStorage.getItem("sanguo_save"+i)||"null");}catch(e){}
      slots.push('<button data-slot="'+i+'">'+i+'. '+(s?esc(s.label):"（空）")+'</button>');
    }
    el('<div class="panel-screen"><h1>儲存</h1><div class="opts">'+slots.join("")+
       '<button id="back">返回</button></div>'+
       '<p class="note">原版6存檔槽；網頁版以 localStorage 保存完整狀態（追加）。</p></div>');
    screen.querySelectorAll("[data-slot]").forEach(function(b){
      b.onclick=function(){
        try{
          localStorage.setItem("sanguo_save"+b.dataset.slot,JSON.stringify({
            label:saveLabel(),scenario:S.scenario,playerSlot:S.playerSlot,
            difficulty:S.difficulty,month:S.month,yearAdd:S.yearAdd,prov:S.prov,
            acted:S.acted,G:S.G}));
          showMap("已儲存至第"+b.dataset.slot+"槽。");
        }catch(e){ showMap("儲存失敗："+e.message); }
      };
    });
    document.getElementById("back").onclick=function(){showMap();};
  }
  function showLoad(){
    S.scene="load";
    var slots=[];
    for(var i=1;i<=6;i++){
      var s=null; try{s=JSON.parse(localStorage.getItem("sanguo_save"+i)||"null");}catch(e){}
      slots.push('<button data-slot="'+i+'" '+(s?"":"disabled")+'>'+i+'. '+(s?esc(s.label):"（空）")+'</button>');
    }
    el('<div class="panel-screen"><h1>載入舊進度</h1><div class="opts">'+slots.join("")+
       '<button id="back">回主選單</button></div></div>');
    screen.querySelectorAll("[data-slot]").forEach(function(b){
      b.onclick=function(){
        var s=JSON.parse(localStorage.getItem("sanguo_save"+b.dataset.slot));
        S.scenario=s.scenario;S.playerSlot=s.playerSlot;S.difficulty=s.difficulty;
        S.month=s.month;S.yearAdd=s.yearAdd||0;S.prov=s.prov;S.acted=s.acted||{};S.G=s.G;
        mapCache.sig=""; showMap("已載入舊進度。");
      };
    });
    document.getElementById("back").onclick=showMenu;
  }
  // ---------- 音樂（WebAudio 追加合成） ----------
  var audioCtx=null,musicNodes=[];
  function stopMusic(){ musicNodes.forEach(function(n){try{n.stop();}catch(e){}}); musicNodes=[]; }
  function playSong(idx){
    if(!S.music||!MUSIC[idx]) return;
    stopMusic();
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
  }
  // ---------- 鍵盤/觸控列 ----------
  document.addEventListener("keydown",function(ev){
    if(ev.target&&ev.target.tagName==="INPUT"&&ev.key!=="Enter") return;
    if(S.scene==="intro"){ S.introStep===0?showIntro(1):showMenu(); return; }
    if(S.scene==="menu"&&ev.key>="1"&&ev.key<="6"){ menuPick(ev.key); return; }
    if(S.scene==="scenario"&&ev.key>="1"&&ev.key<="6"){
      S.scenario=+ev.key-1; S.G=clone(DATA[S.scenario]); recalcAll(); showRuler(); return; }
    if(S.scene==="music"&&ev.key>="1"&&ev.key<="5"){ playSong(+ev.key-1); return; }
    var btn=screen.querySelector('[data-key="'+ev.key+'"]')||
            screen.querySelector('[data-key="'+ev.key.toLowerCase()+'"]');
    if(btn){ btn.click(); return; }
    if((ev.key===" "||ev.key==="Enter")&&S.scene==="list") showMap();
    if(ev.key==="Escape"&&(S.scene==="list")) showMap();
  });
  document.querySelectorAll("#touchbar button").forEach(function(b){
    b.onclick=function(){
      document.dispatchEvent(new KeyboardEvent("keydown",{key:b.dataset.key}));
    };
  });
  window.addEventListener("resize",function(){ if(S.scene==="map") drawMap(); });
  window.__sanguo={state:S,showMenu:showMenu,showMap:showMap,
    start:function(sc,slot){S.scenario=sc;S.G=clone(DATA[sc]);recalcAll();
      S.playerSlot=slot;S.prov=8;S.acted={};showMap();}};
  var hash=location.hash.replace("#","");
  if(hash==="menu") showMenu();
  else if(hash==="map"){ S.G=clone(DATA[0]); recalcAll(); S.prov=8; showMap(); }
  else showIntro(0);
})();
