'use strict';
/* 勇者泡泡龍2 專案版 Step12：主玩法手感 + 小遊戲邏輯反編譯修正（見 README.txt）
   依 BoBo.exe 靜態反編譯證據還原（audit_data/hud/mechanics/play 四份稽核報告）；
   無證據處明標「推定/簡化」，見 README.txt。未執行原版 exe/dll。
   座標慣例：實體 x=中心、y=底緣（腳底）；邏輯幀原版>30ms門檻+Flip等vblank，60Hz≈33.3ms/幀，前景捲動 40ms/步。
   原版物件 x=左緣、y=底緣；出生點換算中心時 +28（精靈寬56/2）。 */
const W=640,H=480,TICK=100/3; // 原版>30ms門檻(0x40535a)+Flip DDFLIP_WAIT等vblank(0x4212eb)，60Hz下≈33.3ms/幀
const LEVELS=window.BOBO2_LEVELS, SPR=window.BOBO2_SPRITES;
const canvas=document.getElementById('game'), ctx=canvas.getContext('2d',{alpha:false}); // 全模式不透明繪製，省合成 alpha
ctx.imageSmoothingEnabled=false;
const $=id=>document.getElementById(id);
const JUMP=[3,12,11,10,9,9,8,7,7,6,6,5,5,4,4,3,3,3,2,1]; // 0x476430
/* 密碼表（menu_research 4.5 更正全表）：A表1P起0x48e600、B表2P起0x48e670，索引=進入大關1-7 */
const PW_A={1:[3,1,0,2],2:[0,3,2,3],3:[1,0,2,3],4:[2,0,3,2],5:[2,3,1,0],6:[1,3,1,2],7:[3,0,0,1]};
const PW_B={1:[2,0,3,1],2:[3,2,1,2],3:[0,3,1,2],4:[1,3,2,1],5:[1,2,0,3],6:[0,2,0,1],7:[2,3,3,0]};
const CHAR_ORDER=['pink','green','blue','yellow']; // SELECT順序，ID[2,1,3,4]（0x4525d0堆疊表）
const BOSS_LEVEL=[0,5,6,6,8,10,12,15]; // 表0x479a5c
const STAGE_TRACK={1:9,2:5,3:13,4:17,5:9,6:5,7:13}; // 0x42ff10跳表0x430224
const SCROLL_DIR={1:'up',2:'right',3:'up',4:'down',5:'down',6:'up',7:'left'}; // 表0x479a3c
const SCROLL_STEPS={up:120,down:119,right:159,left:159}; // 4px/40ms步進
const MAP_POS=[[404,396],[340,304],[216,320],[88,264],[136,164],[400,192],[272,76]]; // stage1-7
const HURRY_TABLE={1:[1500,1000,800],2:[1000,650,500]}; // 表0x47a174 [人數][難度]
const PW_NAMES=['green','pink','blue','yellow'];
const CHAR={green:{sp:4,bub:7,spCap:6,bubCap:9},pink:{sp:5,bub:6,spCap:6,bubCap:8},
  blue:{sp:3,bub:7,spCap:5,bubCap:9},yellow:{sp:4,bub:7,spCap:5,bubCap:8}};
const BUBSP={green:7,pink:6,blue:7,yellow:7}; // 泡速全域表0x47a130依角色共享，2P同角色一人拾取兩人受益、一人死兩人重置
function setBubSp(char,v){ BUBSP[char]=v; for(const q of G.players)if(q.char===char)q.bubSp=v; }
/* 主角動畫表0x476548逐字抄錄（player_anim_report.md）：偶seq朝左、奇seq朝右，四色共用 */
const PLAYER_SEQ=[
 [0,1,2,3],[4,5,6,7],[24,25,26,27,28,29],[30,31,32,33,34,35],
 [8,9,10,9],[11,12,13,12],
 [16,17,17,17,17,17,17,17,17,18,19,18,19,18,19,18,19,18,19,18,19],
 [20,21,21,21,21,21,21,21,21,22,23,22,23,22,23,22,23,22,23,22,23],
 [14,14,14],[15,15,15],[39,40],[41,42],[36,37,38]];
function setSeq(p,seq,frame,keepCtr){ p.seq=seq; p.frameIdx=frame||0; if(!keepCtr)p.animCtr=0; }
/* 幀推進0x409860跳表：seq0-3每4tick、4-5每3、6-7每2、8-9每1(3tick後還原保存seq)、
   10每4、11一tick轉idle、12每3；推進函式0x41d620遇-1回繞0 */
function advancePlayerAnim(p){
  const seq=p.seq;
  if(seq===11){ p.dir=p.idx===0?1:-1; setSeq(p,p.idx===0?1:0); return; } // 破泡P1 seq1右/P2 seq0左(0x4099a2)
  if(seq===8||seq===9){
    if(++p.frameIdx>=PLAYER_SEQ[seq].length){
      const sv=p.saveSeq;
      if(sv===2||sv===3)setSeq(p,sv-2); // 保存為長待機則回idle(0x4098fd)
      else{ p.seq=sv; p.frameIdx=p.saveFrame; p.animCtr=0; }
    }
    return;
  }
  if(seq===12){ if(p.deadT%3===0)p.frameIdx=(p.frameIdx+1)%PLAYER_SEQ[12].length; return; } // 死亡計時%3==0推進(0x409a70)
  const rate=seq<=3?4:(seq<=5?3:(seq<=7?2:(seq===10?4:3)));
  if(++p.animCtr>rate-1){ p.animCtr=0;
    p.frameIdx=(p.frameIdx+1)%PLAYER_SEQ[seq].length; }
}
const BOSS_HP_DIFF=[[0,9,13,10,20,15,15,22],[0,15,20,20,30,25,25,34],[0,22,28,28,43,33,38,48]]; // [難度][stage] menu_research 2.7
const BOSS_STUN={1:20,2:20,3:20,4:10,5:14,6:16,7:6}; // 受傷硬直幀數（各BOSS update）
const BOSS_COOL={1:10,2:30,3:0,4:15,5:60,6:0,7:9}; // 可再受傷冷卻（+0x1bc/1c8/1cc/1c0）
const BOSS_TRAP={1:401,2:310,3:300,4:310,5:300,6:320,7:251}; // HP0困泡掙脫期限 B1>400(0x40d69d)/B7>250(0x418fe1) bosses.md§0
const BOSS_HEAL_DIFF=[[0,4,6,6,12,8,7,11],[0,7,10,10,18,12,12,17],[0,11,14,14,22,17,19,24]]; // [難度][stage]掙脫回復 bosses.md§0統一常數
const BOSS1_DIAG=[[0,-1],[3,-8],[8,-9],[6,-8],[8,-7],[8,-7],[8,-8],[9,-7],[8,-7],[11,-6],[11,-6],[8,-2],[8,-1],[8,-1],[8,0],[8,0],[8,0],[8,2],[8,3],[8,2],[8,3],[11,7],[11,7],[8,5],[9,8],[6,7],[8,7],[8,9],[4,8],[6,8]]; // 斜跳表0x476930 byte對(dx,dy)逐值（0x40d569取[2i]=dx、0x40d5a1取[2i+1]=dy；Step15資料核對修正index14後dx/dy轉置，data.js boss1dx/dy前28組與此一致）
/* BS5BLONE六軌跡表0x477ae0逐值（bosses_4_5 P5）：[dx,dy]扁平、dx恆正方向另乘、-127哨兵回捲 */
const BLONE_TRAJ=[
[0,-1,5,-12,6,-12,6,-12,5,-10,6,-10,6,-10,6,-10,5,-8,5,-8,6,-8,6,-8,5,-6,5,-6,6,-6,6,-6,6,-5,4,-4,4,-3,4,-4,4,-3,4,-3,4,-2,4,-2,3,-2,3,-1,3,0,3,-1,3,-1,3,-1,3,0,3,0,3,0,3,0,3,0,3,0,3,0,3,1,3,1,3,0,3,1,3,2,3,1,3,2,4,3,4,3,4,4,4,4,4,4,4,4,4,6,4,6,4,6,4,6,3,6,4,8,4,8,3,8,3,8,3,8,3,10,3,10,3,10,2,12,3,12,-127,-127],
[0,-1,7,-12,8,-12,8,-12,7,-10,7,-10,8,-10,7,-8,7,-8,8,-8,8,-8,6,-6,6,-5,6,-5,6,-4,6,-4,6,-4,4,-3,4,-2,4,-3,4,-2,4,-1,3,-1,3,-1,3,-1,3,0,3,-1,3,0,3,0,3,0,3,0,3,0,3,0,3,0,3,1,3,1,3,1,3,1,3,1,3,1,3,2,3,2,4,3,4,4,6,6,5,6,4,6,4,6,4,6,4,8,3,8,3,8,3,8,3,8,2,10,2,10,2,10,2,12,-127,-127],
[0,-1,8,-12,9,-12,9,-12,9,-10,9,-10,8,-8,8,-8,8,-7,6,-4,6,-4,6,-4,6,-4,3,-1,3,-2,3,-1,3,-2,3,-1,3,-1,3,-1,3,-1,3,-1,3,-1,3,0,3,-1,3,0,3,0,3,0,3,0,3,0,3,0,3,0,4,1,4,2,4,1,4,3,4,3,4,3,4,4,6,5,5,6,4,6,4,6,4,8,3,8,4,10,4,10,2,10,3,12,-127,-127],
[0,-1,10,-12,11,-12,10,-10,10,-10,8,-6,8,-6,8,-5,6,-4,6,-4,6,-3,6,-3,4,-2,4,-1,4,-1,4,-1,4,0,4,0,4,0,4,1,3,1,3,1,3,1,3,2,3,1,6,5,6,6,5,6,4,8,4,8,3,8,2,10,3,12,-127,-127],
[0,-1,12,-12,12,-11,10,-8,8,-5,8,-5,8,-4,6,-3,6,-3,4,-2,4,-1,4,-1,4,-1,4,-1,4,0,4,0,4,0,4,1,3,0,3,1,3,1,3,1,3,2,3,1,6,4,6,6,7,8,4,8,4,10,3,12,-127,-127],
[0,-1,12,-12,12,-11,10,-7,8,-5,8,-4,6,-4,6,-3,4,-1,4,-2,4,-1,4,0,4,0,4,0,4,0,4,1,3,1,3,1,3,2,3,1,3,2,6,5,6,6,4,8,4,10,3,12,-127,-127]];
const BLONE_LOOP=[60,48,40,28,24,20]; // 哨兵回捲索引
const SHADE_BOX={0:[8,8,56,56],2:[8,8,56,56],4:[8,8,56,56],6:[8,8,56,56],
  8:[8,0,48,32],9:[8,0,48,32],10:[8,0,48,56],11:[8,0,48,56]}; // 投射物框表0x48a4a0（跟隨幀12-14零框）
function bloneFrame(s){ return [0,1,2,3,4,5,6,7,4,5,6,7][Math.floor(s.anim/10)%12]; } // BLONE計時每5update advance(0x415706)；shots迴圈anim每幀+2故/10
const COLLISION=window.BOBO2_COLLISION; // 表0x484dc0逐幀碰撞框 type*22+frame（collision_boxes.json）
const ENEMY_ANIM={
 BUTFLY:{walkL:[0,1,2,3],walkR:[4,5,6,7],angryL:[8,9,10,9,10,9,10,9,10,9,10,9,10],angryR:[11,12,13,12,13,12,13,12,13,12,13,12,13],trapped:[14,15,16,17],death:[18,19,20,21]},
 HEDGE:{walkL:[0,1,2,3],walkR:[4,5,6,7],angryL:[8,9],angryR:[10,11],atkL:[8,9],atkR:[10,11],trapped:[12,13,14,15],death:[16,17,18,19]},
 SNAKE:{walkL:[0,1,2,3],walkR:[4,5,6,7],angryL:[8,9,10,11],angryR:[12,13,14,15],trapped:[16,17,18,19],death:[20,21,22,23]},
 SNAIL:{walkL:[0,1,2,3],walkR:[4,5,6,7],angryL:[8,9],angryR:[10,11],trapped:[12,13,14,15],death:[16,17,18,19]},
 BAT:{walkL:[2,3],walkR:[12,13],angryL:[0,1],angryR:[10,11],trapped:[6,7,8,9],trappedAlt:[16,17,18,19],death:[20,21,22,23]},
 ROACH:{walkL:[0,1,0,2],walkR:[3,4,3,5],angryL:[6,7],angryR:[8,9],atkL:[0,1,10,11,10,1,0],atkR:[3,4,12,13,12,4,3],trapped:[14,15,16,17],death:[18,19,20,21]},
 CHILO:{walkL:[0,1,2,3],walkR:[4,5,6,7],angryL:[0,1,2,3],angryR:[4,5,6,7],trapped:[8,9,10,11],death:[12,13,14,15]},
 SCORPION:{walkL:[0,1,2,3],walkR:[4,5,6,7],angryL:[0,1,2,3],angryR:[4,5,6,7],trapped:[8,9,10,11],death:[12,13,14,15]},
 CRAB:{walkL:[0,1,2,3],walkR:[4,5,6,7],angryL:[0,1,2,3],angryR:[4,5,6,7],trapped:[8,9,10,11],death:[12,13,14,15]},
 TURTLE:{walkL:[0,1,2,3],walkR:[4,5,6,7],angryL:[0,1,2,3],angryR:[4,5,6,7],trapped:[8,9,10,11],death:[12,13,14,15]},
 PINCER:{walkL:[0,1,2,3],walkR:[4,5,6,7],angryL:[8,9],angryR:[10,11],atkL:[8,9],atkR:[10,11],trapped:[12,13,16,17],trappedAlt:[14,15,16,17],death:[20,21,22,23]},
 YACARE:{walkL:[0,1,2,3],walkR:[4,5,6,7],angryL:[8],angryR:[9],atkL:[8],atkR:[9],trapped:[10,11,12,13],death:[14,15,16,17]},
 BLONE:{walkL:[0,1],walkR:[2,3],angryL:[4,5],angryR:[6,7],atkL:[8,9,10],atkR:[11,12,13],trapped:[14,15,16,17],death:[18,19,20,21]},
 PIRATE:{walkL:[0,1,0,2],walkR:[3,4,3,5],angryL:[6,7],angryR:[8,9],atkL:[6,7],atkR:[8,9],trapped:[10,11,12,13],death:[14,15,16,17]},
 SHARK:{walkL:[0,1,2,3,4],walkR:[5,6,7,8,9],angryL:[0,1,2,3,4],angryR:[5,6,7,8,9],trapped:[10,11,12,13],death:[14,15,16,17]},
 GHOST:{walkL:[0,1,2,3],walkR:[4,5,6,7],angryL:[0,1,2,3],angryR:[4,5,6,7],trapped:[8,9,10,11],death:[12,13,14,15]},
 BKMAN:{walkL:[0,1],walkR:[2,3],angryL:[4,5],angryR:[6,7],atkL:[4,5],atkR:[6,7],trapped:[8,9,10,11],death:[12,13,14,15]},
 OX:{walkL:[0,1],walkR:[2,3],angryL:[4,5],angryR:[6,7],atkL:[4,5],atkR:[6,7],trapped:[8,9,10,11],death:[12,13,14,15]},
 MASKMAN:{walkL:[0,1],walkR:[2,3],angryL:[4,5,6],angryR:[7,8,9],atkL:[4,5,6],atkR:[7,8,9],trapped:[10,11,12,13],death:[14,15,16,17]},
 CHAMAN:{walkL:[0,1,2,3],walkR:[0,1,2,4],angryL:[0,1,2,3],angryR:[0,1,2,4],trapped:[5,6,7,8],death:[9,10,11,12]},
 WIZARD:{walkL:[0,1,0,2],walkR:[3,4,3,5],angryL:[6,7,8],angryR:[9,10,11],atkL:[6,7,8],atkR:[9,10,11],trapped:[12,13,14,15],death:[16,17,18,19]},
 TREEMAN:{walkL:[0,1],walkR:[0,1],angryL:[2,3],angryR:[2,3],trapped:[4,5,6,7],death:[8,9,10,11]},
 MAGICER2:{walkL:[0,1,0,2],walkR:[3,4,3,5],angryL:[6,7],angryR:[8,9],atkL:[6,7],atkR:[8,9],trapped:[10,11,12,13],death:[14,15,16,17]},
 WARRIOR:{walkL:[0,1],walkR:[2,3],angryL:[8,9],angryR:[8,9],atkL:[4,5],atkR:[6,7],trapped:[10,11,12,13],death:[14,15,16,17]},
 FIREMON:{walkL:[0,1],walkR:[2,3],angryL:[4,5,6,7],angryR:[8,9,10,11],atkL:[4,5,6,7],atkR:[8,9,10,11],trapped:[12,13,14,15],trappedAlt:[16,17,18,19],death:[20,21,22,23]},
 FIGHTER:{walkL:[0,1,0,2],walkR:[3,4,3,5],angryL:[6,7,8,9],angryR:[10,11,12,13],atkL:[6,7,8,9],atkR:[10,11,12,13],trapped:[14,15,16,17],death:[18,19,20,21]},
 MAGICER1:{walkL:[0,1,0,2],walkR:[3,4,3,5],angryL:[6,7],angryR:[8,9],atkL:[6,7],atkR:[8,9],trapped:[10,11,12,13],death:[14,15,16,17]},
 DRAGON:{walkL:[0,1],walkR:[2,3],angryL:[4,5],angryR:[6,7],atkL:[4,5],atkR:[6,7],trapped:[8,9,10,11],death:[12,13,14,15]},
 BOSS1:{walkL:[0,1],walkR:[2,3],angryL:[8,9],angryR:[10,11],atkL:[4,5],atkR:[6,7],trapped:[16,17,18,19],death:[20,21,22,23]},
 BOSS2:{walkL:[0,1,2],walkR:[0,1,2,3,4],angryL:[5,6],angryR:[7,8,9],atkL:[5,6],atkR:[7,8,9],trapped:[7,8,9],death:[10,11,12,13]},
 BOSS3:{walkL:[0,1,4,6,8,9],walkR:[2,3,5,7,8,9],angryL:[10,11],angryR:[12,13],atkL:[10,11],atkR:[12,13],trapped:[0,2,18,19,20,21],death:[22,23,24,25]},
 BOSS4:{walkL:[0,5,1],walkR:[3,5],angryL:[2],angryR:[4],atkL:[2],atkR:[4],trapped:[6,7,8],death:[9,10,11,12]},
 BOSS5:{walkL:[0,1],walkR:[2,3,4],angryL:[7,8],angryR:[7,8],atkL:[7,8],atkR:[7,8],trapped:[13,14,15,16],death:[9,10,11,12]},
 BOSS6:{walkL:[0,1],walkR:[2,3,4,5,6],angryL:[7,8,9,10,11],angryR:[7,8,9,10,11],atkL:[7,8,9,10,11],atkR:[7,8,9,10,11],trapped:[13,14,15,16,17,18],death:[19,20,21,22]},
 BOSS7:{walkL:[0],walkR:[1],angryL:[1],angryR:[1,2,3],atkL:[1],atkR:[1,2,3],trapped:[5,6,7,8],death:[9,10,11,12]},
 SHADOW:{walkL:[0,5,1],walkR:[3,5],angryL:[2],angryR:[4],trapped:[6,7,8],death:[9,10,11,12]},
};
/* 射手規格（Step13 反編譯）：計時器 shootT 自生成起累加，>th 且偵測矩形命中才觸發；
   initT=計時初值，next=後續門檻（函式為隨機），dur=attack 長，fire=發射 elapsed。
   原版多為面向/朝玩家單發（少數同向雙發），非雙向齊射。 */
const SHOOTERS={
 HEDGE:{initT:201,th:200,next:200,dur:20,fire:[0]},
 ROACH:{initT:201,th:200,next:200,dur:17,fire:[15]}, // attack第15幀發射(frameIdx3、每5幀advance 0x41f98a)
 PINCER:{initT:100,th:100,next:100,dur:100,fire:[0,18]},
 YACARE:{initT:150,th:150,next:150,dur:65,fire:[5]},
 PIRATE:{initT:100,th:100,next:100,dur:30,fire:[10]},
 BKMAN:{initT:0,th:100,next:60,dur:20,fire:[10]}, // ctor timer0、walk累加101幀首發
 MASKMAN:{initT:0,th:80,next:70,dur:Infinity,fire:[12]}, // 落地退出無計數上限(0x42ccd1)
 WIZARD:{initT:0,th:()=>rand(50),next:()=>40+rand(20),dur:18,fire:[8]},
 MAGICER2:{initT:0,th:()=>50+rand(100),next:()=>50+rand(90),dur:Infinity,fire:[37]}, // 落地退出(0x42babc) // th50+rand100/next50+rand90
 WARRIOR:{initT:0,th:()=>rand(50),next:()=>30+rand(30),dur:Infinity,fire:[16]}, // >32下落段、落地退出(0x457b25)
 FIGHTER:{initT:0,th:50,next:50,dur:20,fire:[10]},
 MAGICER1:{initT:0,th:()=>50+rand(50),next:()=>50+rand(50),dur:Infinity,fire:[37]}, // 落地退出 // th/next皆50+rand50
 DRAGON:{initT:0,th:50,next:50,dur:29,fire:[8,12,16,20,24,28]}};
/* 投射物軌跡表（signed byte pair，exe 靜態萃取）：BKMAN 0x4761a8 索引29回18；
   PINCER 0x479818（34步後線性 dx=idx/10,dy=idx-16，0x42f050）；
   WIZARD 0x48f460 索引35回27。dx 依面向取正負。 */
const SHOT_TRAJ={
 BKMAN:[[0,-1],[4,-7],[4,-7],[5,-6],[5,-6],[6,-6],[4,-2],[4,-2],[4,-2],[4,-1],[4,0],[4,0],[4,0],[4,1],[4,1],[4,1],[4,2],[4,3],[4,2],[6,5],[6,6],[6,6],[8,9],[6,9],[6,9],[5,9],[4,9],[5,10],[5,10]],
 PINCER:[[0,-1],[2,-13],[2,-13],[3,-13],[3,-13],[2,-9],[3,-9],[3,-9],[3,-9],[4,-9],[4,-9],[6,-9],[5,-7],[7,-7],[5,-4],[5,-2],[5,0],[5,0],[5,1],[5,3],[5,3],[7,6],[7,7],[5,7],[5,7],[0,9],[4,9],[5,9],[4,9],[0,9],[4,9],[5,13],[4,13],[4,12]],
 WIZARD:[[0,-1],[2,-13],[2,-13],[3,-13],[3,-13],[2,-9],[3,-9],[3,-9],[3,-9],[4,-9],[4,-9],[6,-9],[5,-7],[7,-7],[5,-4],[5,-2],[5,0],[5,0],[5,1],[5,3],[5,3],[7,6],[7,7],[5,7],[5,7],[0,9],[4,9],[5,9],[4,9],[0,9],[4,9],[5,13],[4,13],[4,12]],
 PINCER_S:[[0,-1],[2,-13],[2,-13],[4,-13],[2,-9],[3,-9],[4,-9],[4,-9],[5,-7],[6,-7],[7,-6],[5,-2],[5,-1],[5,0],[5,1],[5,2],[5,3],[5,3],[7,7],[7,7],[5,7],[5,7],[5,9],[5,9],[5,9],[6,13],[5,12]], // 短表0x479880，27步後線性
 WIZARD_S:[[0,-1],[2,-13],[2,-13],[4,-13],[2,-9],[3,-9],[4,-9],[4,-9],[5,-7],[6,-7],[7,-6],[5,-2],[5,-1],[5,0],[5,1],[5,2],[5,3],[5,3],[7,7],[7,7],[5,7],[5,7],[5,9],[5,9],[5,9],[6,13],[5,12]]}; // 短表0x48f4a8，索引27回20
const SHOT_SHEET={HEDGE:'shot_hedgepin',ROACH:'shot_ball',PINCER:'shot_pinlight',
 YACARE:'shot_yafire',PIRATE:'shot_pirknife',BKMAN:'shot_bkstone',MASKMAN:'shot_mkarrow',
 WIZARD:'shot_wzbomb',MAGICER2:'shot_ma2fire',WARRIOR:'shot_wrbomb',FIREMON:'shot_firebomb',
 FIGHTER:'shot_figfire',MAGICER1:'shot_ma1fire',DRAGON:'shot_drafire'};
const FLYING={BUTFLY:1,BAT:1,GHOST:1,SHARK:1};
const FIXED_DIR={BUTFLY:1,HEDGE:1,SNAIL:1,CRAB:1,MAGICER1:1,MAGICER2:1,OX:1,CHAMAN:1,SNAKE:-1,TURTLE:-1,YACARE:-1,BKMAN:-1,MASKMAN:-1}; // 落地方向（Step13反編譯）
/* 逐幀碰撞框矩形（中心座標）：原版 x=左緣、y=底緣，框 [x+dx1,y-dy2]-[x+dx2,y-dy1]（0x41c020） */
function enemyBox(e){
  if(e.boss&&e.type==='BOSS3'&&e.parts&&e.parts[9]) // B3本體框：trapped/dying取尾、其餘取頭（節段框見partBox）
    return partBox(e,(e.state==='trapped'||e.state==='dying')?e.parts[9]:e.parts[0]);
  if(e.shadow){ const b=SHADE_BOX[e.frame]||[0,0,0,0],left=e.x-32; // 影子投射物框（x=中心=左緣+32）
    return{x1:left+b[0],y1:e.y-b[3],x2:left+b[2],y2:e.y-b[1]}; }
  const type=e.shadow?'BOSS4':e.type;
  let frames=COLLISION[type]; if(!frames)return{x1:e.x-24,y1:e.y-40,x2:e.x+24,y2:e.y};
  let fr=enemyFrame(e);
  if(fr>21){ const keys=Object.keys(COLLISION),nx=keys[keys.indexOf(type)+1]; // 原版索引type*22+frame不clamp，death幀22+跨type讀下一隻框(0x41c058)
    if(nx&&COLLISION[nx][fr-22]){ frames=COLLISION[nx]; fr-=22; } else fr=21; }
  fr=clamp(fr,0,21);
  const b=frames[fr], left=e.x-(e.boss&&level().stage===7?102:e.sw/2); // e.x中心→左緣，y底緣；B7半寬102
  return{x1:left+b[0],y1:e.y-b[3],x2:left+b[2],y2:e.y-b[1]};
}
/* BOSS3節段逐幀框（parts[].lx=左緣、y=底緣；seq表0x477460） */
function partFrame(pt){
  if(pt.bs===7)return [0,2,18,19,20,21][clamp(pt.frameIdx,0,5)]; // trapped seq7
  if(pt.bs===2)return [10,11][pt.frameIdx&1];
  if(pt.bs===3)return [12,13][pt.frameIdx&1];
  if(pt.bs===4)return [14,15][pt.frameIdx&1];
  if(pt.bs===5)return [16,17][pt.frameIdx&1];
  const seq=(pt.bs&1)?[2,3,5,7,8,9]:[0,1,4,6,8,9]; // walkL/R
  return seq[clamp(pt.frameIdx,0,5)];
}
function partBox(e,pt){ // B3 dying幀22-25跨type讀BOSS4框0-3（原版不clamp）
  const b=e.state==='dying'?COLLISION.BOSS4[Math.floor(e.anim/4)%4]
    :COLLISION.BOSS3[Math.min(partFrame(pt),21)];
  return{x1:pt.lx+b[0],y1:pt.y-b[3],x2:pt.lx+b[2],y2:pt.y-b[1]}; }
function syncPart(pt){ pt.x=pt.lx+80; pt.frame=partFrame(pt); pt.w=160; pt.h=112; } // x/frame/w/h供共通程式相容，權威座標lx/y
function boss3Step(e,pt,noFlag){ // 軌跡步進：table0入場46步(-4,0)後接主表850步0x476bd0
  if(pt.table===0){ if(pt.traj>=46){ pt.table=1; pt.traj=0; }
    else { pt.lx-=4; pt.traj++; syncPart(pt); return; } }
  if(pt.traj>=850){ if(pt.bs<=1&&!noFlag)e.requeueFlag=true; pt.traj=0; } // 哨兵設重排旗標僅walk段(0x410717)；attack/hurt/trapped入場步進不設(0x410874/0x410aee/0x4104e5)、當幀步進main[0]續飛
  const s=TRAJ.boss3[pt.traj%850]; pt.traj++;
  pt.lx+=s[0]; pt.y+=s[1];
  const w=spriteSize(e.key,partFrame(pt))[0]; // 方向依目前幀寬(頭80/節88-120/尾160)
  if(pt.bs<=1){ if(pt.lx+w<0)pt.bs=1; else if(pt.lx>=640)pt.bs=0; } // 方向依位置非dx符號(0x41075c)；attack/hurt不覆寫
  else if(pt.bs===2||pt.bs===3){ if(pt.lx+w<0)pt.bs=3; else if(pt.lx>=640)pt.bs=2; } // attack中途翻向(0x4108c8)
  syncPart(pt);
}
function boxOverlap(a,b){ return a.x1<b.x2&&a.x2>b.x1&&a.y1<b.y2&&a.y2>b.y1; }
/* 玩家hitbox表0x476580依目前幀索引（0x409d39）：走/吐泡幀8-15高48、跳幀17/21高48、
   長待機幀24-35右緣至左緣+56、死亡/入場幀36-42零框。框[x+b0,y-b3]-[x+b2,y-b1]，x=左緣 */
const PLAYER_BOX=[[8,0,48,40],[8,0,48,40],[8,0,48,40],[8,0,48,40],[8,0,48,40],[8,0,48,40],[8,0,48,40],[8,0,48,40],
 [8,0,48,48],[8,0,48,48],[8,0,48,48],[8,0,48,48],[0,0,48,48],[0,0,48,48],[0,0,48,48],[0,0,48,48],
 [8,0,48,40],[8,0,48,48],[8,0,48,40],[8,0,48,40],[8,0,48,40],[8,0,48,48],[8,0,48,40],[8,0,48,40],
 [8,0,56,40],[8,0,56,40],[8,0,56,40],[8,0,56,40],[8,0,56,40],[8,0,56,40],
 [8,0,56,40],[8,0,56,40],[8,0,56,40],[8,0,56,40],[8,0,56,40],[8,0,56,40]];
function playerBox(p){ const b=PLAYER_BOX[playerFrame(p)]||[0,0,0,0],left=p.x-28;
  return{x1:left+b[0],y1:p.y-b[3],x2:left+b[2],y2:p.y-b[1]}; }
/* 投射物碰撞框表0x487de0（type*20+frame，0x40b1aa）逐值萃取；type對照檔名表0x484bf8 */
const SHOT_BOX={
 shot_hedgepin:[[8,0,24,16],[0,0,16,16],[0,0,16,16]],
 shot_pinlight:[[8,8,24,24],[8,8,24,24]],
 shot_ball:[[8,0,24,24],[8,0,24,24]], // BALL.SPP框表type5(0x488420)，ROACH專用
 shot_yafire:[[8,8,64,32],[8,8,64,28],[32,8,72,32],[40,8,72,32],[8,8,64,32],[8,8,64,28],[0,8,40,32],[0,8,32,32]],
 shot_pirknife:[[4,4,20,20],[4,4,20,20],[4,4,20,20],[4,4,20,20],[4,4,20,20],[4,4,20,20],[4,4,20,20],[4,4,20,20]],
 shot_bkstone:[[4,4,20,20],[4,4,20,20],[4,4,20,20],[4,4,20,20]],
 shot_mkarrow:[[16,16,28,40],[16,16,28,40]],
 shot_wzbomb:[[4,4,12,12],[4,4,12,12],[4,4,12,12],[4,4,12,12]],
 shot_ma2fire:[[4,4,12,16],[4,4,20,20],[4,4,20,20]],
 shot_wrbomb:[[4,0,12,8],[4,0,12,8],[4,0,20,8],[4,0,20,8]],
 shot_firebomb:[[4,4,24,20],[4,4,24,20]],
 shot_figfire:[[8,0,24,24],[8,0,24,24],[4,4,12,12],[4,4,12,12],[4,4,12,12],[8,4,24,20],[4,4,28,20]],
 shot_ma1fire:[[4,4,28,28],[4,4,28,28]],
 shot_drafire:[[8,8,40,56],[0,8,48,56],[0,8,48,56],[0,8,48,56],[0,8,48,56],[8,8,40,56],[0,8,48,56],[0,8,48,56],[0,8,48,56],[0,8,48,56]],
 shot_bs2bomb:[[8,8,48,48],[16,16,104,104],[24,24,168,168],[32,32,192,192],[32,32,192,192],[32,32,192,192],[32,32,192,192],[32,32,192,192],[4,4,28,28],[8,8,40,40],[8,8,56,40],[16,8,64,40],[16,8,64,40]],
 shot_bs3fire:[[4,4,28,12],[8,4,40,20],[8,4,48,28],[4,4,28,12],[8,4,40,20],[8,4,48,28]],
 shot_bs6leaf:[[24,24,56,56],[24,24,56,56],[24,24,56,56],[24,24,56,56],[4,4,28,60],[4,4,28,60],[4,4,28,60],[4,4,28,60],[8,8,40,40],[8,8,40,40],[8,8,40,40],[8,8,40,40],[8,8,40,40],[8,8,40,40],[8,8,40,40],[8,8,40,40]],
 shot_bs7light:[[8,8,48,32],[8,8,48,32],[8,8,48,32],[8,8,48,32],[8,8,24,24],[8,8,24,24],[8,8,24,24],[4,0,52,10],[4,0,52,10],[24,16,80,56],[16,8,80,64],[4,4,28,28]]};
function leafFrame(s){ // anim表0x477cf8：斜線0-3每5幀、直線固定4/6/8/10/12/14
  return s.aimX!=null?Math.floor((s.frameT||0)/5)%4:(s.leafFrame!=null?s.leafFrame:4); }
function lightFrame(s){ // anim表0x477e28
  const alt=Math.floor((s.frameT||0)/5)%2;
  if(s.lightState===0)return 4+alt;
  if(s.lightState===5)return s.phase===3?7+alt:4+alt;
  if(s.lightState===1||s.lightState===4)return 2+alt; // side frameIdx=2起、2/3切換(0x419df2)
  if(s.lightState===2)return s.splitT>0?10:9; // 停住設定幀才切frame10(0x41a0ca)
  return 11; }
function shotBox(s){ const boxes=SHOT_BOX[s.sheet]; if(!boxes)return null;
  let fr,left,bottom;
  if(s.sheet==='shot_bs6leaf'){ fr=leafFrame(s); left=s.x-36; bottom=s.y; } // 左緣/底緣
  else if(s.sheet==='shot_bs7light'){ fr=lightFrame(s); left=s.x-28; bottom=s.y+20; }
  else if(s.kind==='bs2'||s.kind==='bs3'){ fr=shotFrame(s); left=s.lx; bottom=s.y; } // 左緣/底緣座標
  else{ const frames=SPR[s.sheet]?SPR[s.sheet].frames.length:1;
    fr=s.fixedFrame!=null?s.fixedFrame:Math.floor(s.anim/4)%frames; left=s.x-spriteSize(s.sheet,fr)[0]/2; bottom=s.y+16; } // hedgepin幀依variant固定(0x428b90)；繪製中心/底緣=y+16
  const b=boxes[Math.min(fr,boxes.length-1)];
  return{x1:left+b[0],y1:bottom-b[3],x2:left+b[2],y2:bottom-b[1]}; }
const SPAWNER=window.BOBO2_SPAWNER, TRAJ=window.BOBO2_TRAJ, BALLDATA=window.BOBO2_BALL, PASSDATA=window.BOBO2_PASS;
const BG_SEQ={1:[0,1,2,3,4,5],2:[0,1,2,3,2,1],3:[0,1,2,3,4,5],4:[0,1,2,3,4,5],5:[0,1,2,3,4,5],6:[0,1,2,1,0,1],7:[0,1,2,3,4,5]};
const BG_PERIOD={1:1,2:8,3:1,4:8,5:4,6:8,7:1}; // audit_hud 3.1
function bgFile(stage){ const seq=BG_SEQ[stage];
  return 'image/bg'+stage+'_f'+seq[Math.floor(G.frame/BG_PERIOD[stage])%6]+'.webp'; }
/* 音效檔集合：SOUND/ 36種 + PASS/END Director內嵌萃取15種(b38/b63/b65/b66/b84/b121/b124/b125/b126/
   b146/b151/b157/b163/b166/b168，PCM與已知音效逐位元組驗證)；b113原版為0byte空檔=無聲，故不列入 */
const SOUND_SET=new Set(['b04','b06','b08','b09','b101','b103','b106','b109','b114','b118','b121','b124','b125','b126','b130','b134','b135','b137','b139','b140','b146','b147','b151','b154','b155','b157','b161','b162','b163','b166','b168','b32','b33','b34','b35','b36','b38','b40','b46','b47','b49','b58','b63','b65','b66','b73','b84','b87','b90','b92','b98']);
const imgCache=new Map();
function img(src){ let i=imgCache.get(src); if(!i){i=new Image(); i.decoding='async'; i.src=src; imgCache.set(src,i);} return i; }
function preloadImg(src){ const i=img(src); if(i.decode&&!i.complete)i.decode().catch(()=>{}); return i; } // 預解碼，避免首次drawImage同步解碼卡幀
function sprImg(s){ return s._im||(s._im=img(s.file)); } // 精靈表圖快取在定義上，免每幀字串查表
function drawSprite(key,frame,x,y,scale){
  const s=SPR[key]; if(!s) return;
  const f=s.frames[frame<0?0:(frame>=s.frames.length?s.frames.length-1:frame)];
  const im=sprImg(s); if(!im.complete||!im.naturalWidth) return;
  const sc=scale||1;
  ctx.drawImage(im,f[0],f[1],f[2],f[3],Math.round(x-f[2]*sc/2),Math.round(y-f[3]*sc),Math.round(f[2]*sc),Math.round(f[3]*sc));
}
function drawImg(file,x,y,w,h){ const im=img(file); if(im.complete&&im.naturalWidth)ctx.drawImage(im,Math.round(x),Math.round(y),w==null?im.naturalWidth:w,h==null?im.naturalHeight:h); }
function drawFrameTop(key,frame,x,y,w,h){ // 以左上座標繪精靈幀（原版blit矩形）
  const s=SPR[key]; if(!s)return; const f=s.frames[frame<0?0:(frame>=s.frames.length?s.frames.length-1:frame)];
  const im=sprImg(s); if(im.complete&&im.naturalWidth)ctx.drawImage(im,f[0],f[1],f[2],f[3],x,y,w||f[2],h||f[3]); }
function spriteSize(key,frame){ const s=SPR[key]; // 回傳快取陣列（唯讀），免每幀分配
  const c=s._sizes||(s._sizes=s.frames.map(f=>[f[2],f[3]]));
  return c[frame<0?0:(frame>=c.length?c.length-1:frame)]; }
/* 離屏預合成：靜態層（關卡bg+fg、選單bg平鋪、HUD）合成一次，每幀只貼一張，
   省全螢幕 alpha 混合與多次 drawImage。視覺等效。 */
function offCanvas(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
const levelLayerCache=new Map(); // code|bgFrame -> canvas（上限控制，換關清掉舊關）
function levelLayer(lv){
  const seq=BG_SEQ[lv.stage], bf=seq[Math.floor(G.frame/BG_PERIOD[lv.stage])%6];
  const key=lv.code+'|'+bf;
  let c=levelLayerCache.get(key);
  if(c)return c;
  const bg=img('image/bg'+lv.stage+'_f'+bf+'.webp'), fg=img('image/fg'+lv.code+'.webp');
  if(!bg.complete||!bg.naturalWidth||!fg.complete||!fg.naturalWidth)return null; // 未載完先走舊路徑
  if(levelLayerCache.size>=12)levelLayerCache.clear(); // 最多保留約兩關的6幀合成
  c=offCanvas(640,480); const g=c.getContext('2d');
  g.drawImage(bg,0,0); g.drawImage(fg,0,0);
  levelLayerCache.set(key,c); return c;
}
const menuTileCache=new Map(); // file -> 1280x960平鋪canvas
function menuTile(file){
  let c=menuTileCache.get(file); if(c)return c;
  const im=img(file); if(!im.complete||!im.naturalWidth)return null;
  c=offCanvas(1280,960); const g=c.getContext('2d');
  g.drawImage(im,0,0); g.drawImage(im,640,0); g.drawImage(im,0,480); g.drawImage(im,640,480);
  menuTileCache.set(file,c); return c;
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rand=n=>Math.floor(Math.random()*n);
let soundOn=true, musicOn=true, musicTrack=0, musicSavedTrack=0; // OPTION預設音樂/音效打開（0x493da4/0x493d94=0）；musicSavedTrack=死神前保存軌0x493ef8
let sfxActive=0; // 原版每聲獨立buffer、可重疊、上限25聲(0x4558d0/0x4557f0)，無音量/聲道控制
const sfxPool=new Map(); const sfxEls=new Set(); // sfxEls=播放中元素，關音效時全釋放(0x4554b0) // name->[Audio] 元素池：重用已解碼元素，免每次新建Audio抓檔/解碼造成卡幀
function sfx(name){
  if(!soundOn||sfxActive>=25) return;
  if(!SOUND_SET.has(name))return; // 無此音效檔（如b113原版空檔）靜默
  try{
    let pool=sfxPool.get(name); if(!pool){pool=[];sfxPool.set(name,pool);}
    let a=null;
    for(const el of pool)if(el.paused||el.ended){a=el;break;}
    if(!a){ if(pool.length>=6)return; // 同音效同時上限6（原版總上限25不變）
      a=new Audio(); a.preload='auto'; a.src='sound/'+name+'.wav'; pool.push(a);
      a.addEventListener('ended',()=>{sfxEls.delete(a);sfxActive=Math.max(0,sfxActive-1);});
      a.addEventListener('error',()=>{sfxEls.delete(a);sfxActive=Math.max(0,sfxActive-1);});
    }
    sfxActive++; sfxEls.add(a);
    try{a.currentTime=0;}catch(e){}
    const pr=a.play(); if(pr&&pr.catch)pr.catch(()=>{if(sfxEls.delete(a))sfxActive=Math.max(0,sfxActive-1);});  }catch(e){}
}
const WEAPON_SFX=['b73','b114','b135','b113','b04','b139']; // 武器1-6特效音(0x41b22d跳轉表)
function weaponSfx(w){ if(w>=1&&w<=6)sfx(WEAPON_SFX[w-1]); }
/* 音樂：原版CD音軌（MCI cdaudio PlayTrack 0x41e0a0，22呼叫點，music_report.md）
   檔案對映（Step8更正）：_inmm.ini 無[Tracks]標頭，第一行對應CD軌2
   （_inmmcnf.ini說明「音がトラック1から入ってるんで拡張形式でないと曲がズレます」
   ＋_inmm.log「Track 1 isn't specified in _inmm.ini」實證），
   故CD軌N→sound/(N-1).mp3，軌1無檔案靜默，17.mp3對應軌18遊戲不播。
   PlayTrack無同軌檢查，呼叫即從頭重播；
   播完MM_MCINOTIFY循環重播目前軌；M鍵/OPTION關=Pause、開=Resume續播；
   失焦Pause/回焦Resume；遊戲暫停不停音樂；離開遊戲Stop。
   MP3為tiny版（單聲道22050Hz約20kbps），01-16尾端有淡出+約5秒靜音+殘段，
   循環終點表跳過靜音段（網頁補償，原版CD整軌循環含間隔）；
   音量0.6為網頁平衡（原版無音量控制）。 */
const MUSIC_FILE_LOOP= // 依檔案編號（=CD軌號-1）的循環起訖秒
{1:[1.03,125.9],2:[0,166.8],3:[0,95.6],4:[0,156.0],5:[0,13.0],
  6:[0,157.0],7:[0,38.4],8:[0,150.0],9:[0,13.0],10:[0,65.0],11:[0,96.5],
  12:[0,108.0],13:[0,80.0],14:[0,190.0],15:[0,125.0],16:[0.1,132.0],17:[0,5.02]};
/* Step9 主選單音樂延遲修正：原版 PlayTrack 在 BEGIN init（0x45107d）
   動畫一開始即播軌2。Step8 延遲根因：preload='none' 且未解鎖時
   只 pause 不下載，首次點擊/按鍵後才開始抓 01.mp3（336KB）＋解碼，
   手機/託管試玩頁要等好幾秒。修法：index.html head 先 preload
   01.mp3；音樂改預載快取池（每檔一個 Audio、preload='auto'，
   同時只有目前軌出聲）；setMusic 直接嘗試 play（允許自動播放時
   BEGIN 一開始就出聲，被擋則檔案已緩衝、首次手勢瞬間補播）；
   切軌後 idle 預載最可能的下一軌（當前＋下一軌，不一次載17軌）。 */
const MUSIC_NEXT={2:4,4:9,9:12,5:12,13:12,17:12,12:7,7:14,14:6,11:10}; // 目前軌→最可能下一軌（BEGIN→SELECT→大關1→BOSS→PASSWORD→PASS→MAP；GAMEOVER→CONTINUE）
const musicCache=new Map(); // 檔號→Audio（預載緩衝池）
let musicAudio=null, musicUnlocked=false, musicFocusPaused=false;
let musicPreloadTimer=0, musicPreloadIdle=0;
function musicFile(track){ return track>=2?track-1:0; } // CD軌→MP3檔號（_inmm.ini無[Tracks]偏移，見上）
function musicEl(file){
  let a=musicCache.get(file);
  if(!a){
    a=new Audio();
    a.preload='auto'; a.volume=1.0; // 原版MCI cdaudio播放無音量衰減（無MCI_SETAUDIO）、音效亦無音量控制，兩者皆全音量；舊版0.6使BGM比音效小4.44dB
    a.src='sound/'+String(file).padStart(2,'0')+'.mp3';
    a.load(); // 建立即開始抓檔緩衝，不等 play（Step8 preload='none' 是延遲根因）
    a.addEventListener('ended',()=>{ // 短軌播完重播（僅目前出聲者）
      if(a!==musicAudio||!musicTrack)return;
      const lp=MUSIC_FILE_LOOP[musicFile(musicTrack)]; if(!lp)return;
      try{a.currentTime=lp[0];}catch(e){}
      musicPlay();
    });
    a.addEventListener('error',()=>{}); // 缺檔靜默，不影響遊戲
    musicCache.set(file,a);
  }
  return a;
}
function schedulePreloadNext(track){
  const nx=MUSIC_NEXT[track]; if(!nx)return;
  if(navigator.connection&&navigator.connection.saveData)return; // 省流量模式不預載下一軌
  clearTimeout(musicPreloadTimer);
  if(musicPreloadIdle&&window.cancelIdleCallback)cancelIdleCallback(musicPreloadIdle);
  const run=()=>{ const f=musicFile(nx); if(f)musicEl(f); };
  if(track===2)musicPreloadTimer=setTimeout(run,6500); // BEGIN動畫期間不搶頻寬，選單就緒後再預載選角軌
  else if(window.requestIdleCallback)musicPreloadIdle=requestIdleCallback(run,{timeout:1500});
  else musicPreloadTimer=setTimeout(run,600);
}
function musicHintShow(show){ const h=document.getElementById('musicHint');
  if(h)h.classList.toggle('hidden',!show); }
function musicPlay(){ if(!musicOn||!musicTrack||musicFocusPaused||!musicAudio)return;
  // Step11：未解鎖時先靜音預播（muted autoplay 多數瀏覽器允許），
  // 檔案解碼與緩衝先完成；首次互動 unmute+回捲開頭即出聲。
  musicAudio.muted=!musicUnlocked;
  const pr=musicAudio.play(); // 不等 canplaythrough，串流邊載邊播
  if(pr&&pr.then)pr.then(()=>{ if(!musicAudio.muted){musicUnlocked=true;musicHintShow(false);} })
    .catch(()=>{ /* 被自動播放政策擋下：不設解鎖旗標，下次任何手勢再試 */ }); }
function setMusic(track){ // PlayTrack語意：永遠從頭重播，同軌亦然
  musicTrack=track;
  const file=musicFile(track);
  const next=file?musicEl(file):null;
  if(musicAudio&&musicAudio!==next)musicAudio.pause(); // 單一出聲，不疊音
  musicAudio=next;
  if(!file)return; // 軌1未指定檔案（_inmm.log警告），靜默
  try{musicAudio.currentTime=MUSIC_FILE_LOOP[file][0];}catch(e){} // 跳過檔頭靜音（如01.mp3前1.03秒）
  if(musicOn&&!musicFocusPaused)musicPlay(); // 直接嘗試：自動播放允許時即出聲，被擋待首次手勢補播（檔案已預載）
  else musicAudio.pause(); // 音樂關閉/失焦時停在開頭（原版播出即Pause等價）
  schedulePreloadNext(track);
}
function stopMusic(){ musicTrack=0; if(musicAudio)musicAudio.pause(); } // WM_CLOSE Stop 0x41e180
setInterval(()=>{ // 循環：到loopEnd跳回loopStart（MM_MCINOTIFY重播等價）
  if(!musicTrack||!musicAudio||musicAudio.paused)return;
  const lp=MUSIC_FILE_LOOP[musicFile(musicTrack)]; if(!lp)return;
  if(musicAudio.currentTime>=lp[1]){ try{musicAudio.currentTime=lp[0];}catch(e){} musicPlay(); }
},100);
function ensureAudio(){ // 瀏覽器需使用者手勢才可出聲（網頁限制）
  // Step11 根因修正：Step10 在 play() 成功前就把 musicUnlocked 設 true，
  // 且只在 paused 時補播；首次點擊時初始 play() 尚 pending（paused=false），
  // 補播被跳過、隨後 promise 被自動播放政策 reject，第一次互動被吃掉，
  // 要第二次互動（chang 實測按鍵盤）才出聲。
  // 修法：解鎖旗標只在真正出聲後設定；每次手勢都無條件 unmute+play 重試，
  // 直到 playing 為止，滑鼠/觸控/搖桿/按鈕/鍵盤任一首次互動即解鎖。
  if(musicUnlocked&&musicAudio&&!musicAudio.paused&&!musicAudio.muted)return;
  if(!musicAudio||!musicTrack)return;
  const wasMuted=musicAudio.muted;
  musicUnlocked=true; // 本次手勢內 play 視為已授權，失敗由 catch 還原
  musicAudio.muted=false;
  if(wasMuted){ const lp=MUSIC_FILE_LOOP[musicFile(musicTrack)];
    if(lp)try{musicAudio.currentTime=lp[0];}catch(e){} } // 靜音預播已推進，回到曲首與原版時序一致
  if(musicOn&&!musicFocusPaused){
    const pr=musicAudio.play();
    if(pr&&pr.then)pr.then(()=>{musicHintShow(false);})
      .catch(()=>{musicUnlocked=false;musicHintShow(true);});
    else musicHintShow(false);
  }else musicHintShow(false);
}
['pointerdown','mousedown','touchstart','touchend','click','keydown'].forEach(ev=>
  document.addEventListener(ev,ensureAudio,{capture:true,passive:true})); // 任一首次互動都解鎖：滑鼠/觸控/搖桿/按鈕/鍵盤
function setMusicOn(on){ musicOn=on; $('btnMusic').textContent=on?'♫':'♪';
  if(on){ ensureAudio(); musicPlay(); } // Resume續播（0x41e230）
  else if(musicAudio)musicAudio.pause(); } // Pause停在目前位置（0x41e1f0）
function setSoundOn(on){ soundOn=on; $('btnSound').textContent=on?'🔊':'🔇';
  if(!on){ for(const a of sfxEls){try{a.pause();}catch(e){}} sfxEls.clear(); sfxActive=0; } } // 關音效釋放全部buffer(0x4554b0)
const G={ mode:'begin', phase:'play', phaseT:0, paused:false,
  levelIdx:0, players:[], player:null, player2:null, numPlayers:1,
  difficulty:1, // 0x48aa64預設1普通，僅記憶體保存
  hi:0, enemies:[], bubbles:[], items:[], shots:[], floats:[], dead:null,
  frame:0, nextStage:0, letterCycle:0, letterDropped:false, chainFlag:false,
  chain:0, chainT:0, levelT:0, hurry:false, freezeT:0,
  specialSpawned:false, banner:false, landedTotal:0,
  clearCount:0, skipCount:0, // 0x4942b0清關計數 / 0x49425c EXTEND跳關計數
  beginT:0, menuCursor:0, optionRow:0,
  selIdx:[1,2], selConfirmed:[false,false], startStage:1,
  pwMode:'input', pwVals:[0,0,0,0], pwSlot:0, pwAnim:null, pwResult:0, pwResultT:0, pwTextT:0, pwCycle:0, pwSlide:0,
  scroll:null, mapIcon:null, mapWait:-1, continueT:0, gameoverT:0, storyKind:'pass',
  fx:[], comp:null, compTest:false, story:null, spawnFlags:new Set(), levelFrames:0, escapedFlag:false,
  pauseT:0, suppressBubble:[false,false], cheatState:0, bgOff:{x:0,y:0},
  demo:{idx:1,cur:0,active:false,pos:0,data:null,players:1,input:[null,null],end:false,eofIdx:-1}, // BEGIN待機demo序號0x4942a4開機1、模式0x4942e8==3(audit2_D §1)
  beginIdleSince:null }; // idle timer0x494da8：BEGIN物件就緒/選單按鍵時更新
/* HI-SCORE原版僅記憶體、初始0、每幀max、不存檔（audit_hud 2） */
/* 輸入（audit_hud 4.1 跳表0x424068）：1P P1=方向鍵+↑/Alt跳+Ctrl吐泡；
   2P P1=A/D+W/Alt跳+Ctrl吐泡、P2=方向鍵+↑跳+Enter吐泡；X不吐泡、Space遊戲中無動作。
   SELECT選角：P1 A/D+Ctrl、P2方向鍵+Enter。便利鍵（非原版）：P暫停、[]切關、觸控搖桿/按鈕。 */
const keys={};
const touch1={left:false,right:false,jump:false,joyJump:false,bubble:false,down:false};
const touch2={left:false,right:false,jump:false,joyJump:false,bubble:false,down:false};
/* 輸入mask模型(0x423286起)：keydown(含autorepeat)受落地旗標0x494218 gate才寫玩家mask[+0x19c]，
   keyup不查旗標直接清位元、共用位元放開任一即清、方向後按優先放開不恢復。
   gate期間初按須等autorepeat(預設約500ms)才生效，與原版一致；觸控合成等價autorepeat。 */
function maskPlayer(i){ const p=G.players[i]; return p&&!p.gone?p:null; }
function maskWrite(code){
  if(!G.landedFlag)return;
  const two=G.numPlayers===2, arrowP=maskPlayer(two?1:0);
  const dir=(p,d)=>{ if(p){ if(!p.mask)p.mask={left:false,right:false,jump:false,bubble:false};
    p.mask.left=d<0; p.mask.right=d>0; } };
  const set=(p,k)=>{ if(p){ if(!p.mask)p.mask={left:false,right:false,jump:false,bubble:false}; p.mask[k]=true; } };
  if(code==='ArrowLeft'||code==='Numpad4')dir(arrowP,-1); // 0x423286
  else if(code==='ArrowRight'||code==='Numpad6')dir(arrowP,1); // 0x4232ef
  else if(code==='ArrowUp'||code==='Delete'||code==='Numpad8'||code==='NumpadDecimal')set(arrowP,'jump'); // 0x42323e
  else if(code==='Enter')set(maskPlayer(1),'bubble'); // P2存在才寫、不查人數(0x42336c)
  else if(two&&code==='KeyA')dir(maskPlayer(0),-1); // 0x4233fa
  else if(two&&code==='KeyD')dir(maskPlayer(0),1); // 0x42348f
  else if(two&&code==='KeyW')set(maskPlayer(0),'jump'); // 0x423447
  else if(code==='AltLeft'||code==='AltRight')set(maskPlayer(0),'jump'); // 0x42345b不查人數
  else if(code==='ControlLeft'||code==='ControlRight')set(maskPlayer(0),'bubble'); // 0x4234f0不查人數
}
function maskClear(code){
  const two=G.numPlayers===2, arrowP=maskPlayer(two?1:0);
  const clr=(p,k)=>{ if(p&&p.mask)p.mask[k]=false; };
  if(code==='ArrowLeft'||code==='Numpad4')clr(arrowP,'left');
  else if(code==='ArrowRight'||code==='Numpad6')clr(arrowP,'right');
  else if(code==='ArrowUp'||code==='Delete'||code==='Numpad8'||code==='NumpadDecimal')clr(arrowP,'jump');
  else if(code==='Enter')clr(maskPlayer(1),'bubble');
  else if(two&&code==='KeyA')clr(maskPlayer(0),'left');
  else if(two&&code==='KeyD')clr(maskPlayer(0),'right');
  else if(two&&code==='KeyW')clr(maskPlayer(0),'jump');
  else if(code==='AltLeft'||code==='AltRight')clr(maskPlayer(0),'jump'); // 跳共用單一位元
  else if(code==='ControlLeft'||code==='ControlRight')clr(maskPlayer(0),'bubble');
}
const touchMask=[0,1].map(()=>({left:false,right:false,jump:false,joyJump:false,bubble:false,down:false,held:{},next:{}}));
function touchSync(idx){ // 觸控合成autorepeat：gate開時按下立即生效；gate關時按下，gate開且距按下>=500ms才生效
  const t=idx===0?touch1:touch2, s=touchMask[idx], now=Date.now();
  for(const k of ['left','right','jump','joyJump','bubble','down']){
    if(!t[k]){ s[k]=false; s.held[k]=0; s.next[k]=0; }
    else if(!s.held[k]){ s.held[k]=now;
      if(G.landedFlag){ s[k]=true; s.next[k]=now+33; } else s.next[k]=now+500; }
    else if(!s[k]&&G.landedFlag&&now>=s.next[k])s[k]=true;
  }
  return s;
}
function playerInput(idx){
  if(G.demo.active){ // demo模式0x4942e8==3：輸入全由ACT byte流替代(0x408a17)，真實keys/touch不參與亦不被改寫
    const inp=G.demo.input[idx];
    return inp||{left:false,right:false,down:false,jump:false,bubble:false};
  }
  const sup=G.suppressBubble[idx];
  if(G.numPlayers===1&&idx!==0)return{left:false,right:false,down:false,jump:false,bubble:false};
  const p=G.players[idx], m=(p&&p.mask)||{}, t=touchSync(idx);
  return{left:!!m.left||t.left,right:!!m.right||t.right,
    down:!!keys[(idx===0&&G.numPlayers===2)?'KeyS':'ArrowDown']||t.down, // 下鍵主玩法無作用，保留便利
    jump:!!m.jump||t.jump||t.joyJump,
    bubble:!sup&&(!!m.bubble||t.bubble)};
}
function syncTouchUI(){ document.body.classList.toggle('p2',G.numPlayers===2); }
/* BEGIN demo錄影 ACT/ACTION1-3.ACT 原始byte流base64內嵌（audit2_D §1.2）：
   每幀一組動作byte+0終止（1左2右3跳4吐泡），2P兩人交錯共用同一流。
   ACTION1 5387B/2445組、ACTION2 5018B/2227組、ACTION3 7566B/4942組。
   由patch2_D.py讀入嵌入game.js；勿手改（與原版檔逐byte一致）。 */
const DEMO_ACT_B64={
1:
'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAgACAAIAAgACAAIA'+'AgACBAACBAACBAACBAAEAAQABAAEAAQABAAEAAQABAAEAAQABAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAAC'+'BAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAAC'+'BAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAAEAAQABAAAAAAA'+'AAAAAAAAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAQABAAEAAQAAgQAAgQAAgQA'+'AgMEAAIDBAACAwQAAgMEAAIDBAADBAAEAAQAAAAAAAAAAAAAAwADAAMAAwABAwABAwABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAAB'+'BAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAIEAAIEAAIEAAIDBAACAwQA'+'AgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAQABAAEAAQABAAEAAAAAAADAAEDAAEDAAEDAAEDAAEDAAED'+'BAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEEAAEEAAEEAAEEAAQABAAEAAQABAAEAAQABAAEAAMEAAMEAAMEAAME'+'AAMEAAMEAAMEAAMEAAMEAAMEAAMEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAQQAAQQAAQQAAQQAAQQAAQQAAQQA'+'AQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQA'+'AQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQMEAAED'+'BAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQQAAQQAAQQAAQQAAQQAAAAAAwADAAMAAwACAwACAwAC'+'AwACAwACAwAAAAAAAAAAAAAAAAAAAAMAAgMAAgMAAgMAAgMAAgMAAgMEAAIDBAACAwQAAgMEAAIEAAIEAAIEAAIEAAIEAAIEAAIE'+'AAIEAAQABAAEAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIE'+'AAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIE'+'AAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAEA'+'AQABAAEAAQABAAEAAQABAAEAAQABAAEAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQABAAEAAQABAAEAAQAB'+'AAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwACAwACAAIA'+'AgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAC'+'AAIAAgACAAIAAgACAAIAAgACAAIAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAwADAAMAAwADAAAAAAAAAAAAAAAAAAAAAAAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAgACAAIAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQABAAEAAQABBAABBAABBAAB'+'BAABBAABBAABBAABBAABBAABBAABBAABBAABBAABBAABBAABBAABBAABBAABBAABBAABBAABBAABAwQAAQMEAAEDBAABAwQAAQME'+'AAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAED'+'BAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAADBAADBAADBAADBAADBAAEAAQABAAEAAMEAAMEAAMEAAMEAAME'+'AAMEAAMEAAMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAADBAADBAADBAAEAAQABAAAAAAAAAAAAgAC'+'AwACAwAAAAAAAAAAAAMAAwADAAMAAwADAAMAAwADAAMAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAwQA'+'AwQAAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQA'+'AgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAE'+'AAQABAAEAAQABAAEAAQAAwQAAwQAAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAAC'+'BAACBAACBAACBAACBAACBAACBAACBAACBAACBAACAwQAAgMEAAIDBAACAwQAAwQAAwQAAwQAAwQAAwQAAwQAAwQAAwQAAwQAAwQA'+'AwQAAwQAAwQAAwQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQA'+'AgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQABAAEAAQA'+'AAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIE'+'AAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAQABAAEAAQABAAEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAME'+'AAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAME'+'AAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAMEAAQA'+'BAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAIAAgACAAIAAgACAAIAAgMAAgMEAAIDBAACAwQAAgMEAAIDBAAC'+'AwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQA'+'AgMEAAIDBAACAwQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAACBAACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIA'+'AgACAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgACAAIAAgACAAIAAgACAwACAwACAwACAwACAwACAwACAwACAwACAwACAwAC'+'AwACAwACAwACAwACAwACAwACAAIAAgACAAIAAAAAAAAAAAAAAAMAAwADAAMAAwADAAMAAwADAAAAAAAAAAACAAIAAgACAAIAAgAC'+'AAIAAgACAAIAAQABAAEAAQABBAABBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQA'+'AQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQME'+'AAEDBAABAwQAAQMEAAEDBAABBAABBAABBAABBAABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAQAB'+'AAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAAA'+'AAAAAAAAAAAAAAMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgACAAIAAgACAAIAAgAAAAAAAAAA'+'AAAAAAAAAAAAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQABAAEAAQABAAEAAQABAAAAAgACAAIA'+'AgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAB'+'AAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABBAABBAABBAABBAABBAABBAABBAABAAEAAQABAAEAAQAB'+'AAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQQAAQMEAAEDBAABAwQA'+'AQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQME'+'AAEDBAABAwQAAQMEAAEDAAEDAAEDAAEDAAEDAAEDAAEDAAEDAAEDAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAIAAgAC'+'AAIAAgACAAIAAgACAAIAAgACAAIABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQA'+'BAACBAACAwQAAgMEAAIDBAACAwQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQA'+'AgQABAAEAAQABAADBAADBAADBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABBAABBAAEAAQABAAEAAQABAAA'+'AAAAAAAAAAADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMEAAMEAAMEAAMEAAQABAAEAAQABAAEAAQABAABBAABBAAB'+'BAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQA'+'AQQAAQQABAAEAAMEAAMEAAMEAAMEAAMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAID'+'BAACAwQAAgMEAAIEAAIEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQA'+'AgQAAgQAAgQAAgQAAgQAAgQABAAEAAQABAAEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIE'+'AAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAQABAAE'+'AAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAAAAQABAAEAAQABAAEAAQABAAEAAQAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAgACAAIDAAIDAAIDAAIDAAIDAAIDAAIDAAID'+'AAIDAAIDAAIDAAIDAAIDAAIDAAIDAAIDAAIAAgAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAB'+'AAEAAQABAAEAAQABAAEAAQAAAAAAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAAAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAwADAAMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAQMAAwAAAAAAAAAAAAAAAAAAAAAA'+'AAAAAAMAAwADAAMAAwACAwACAwACAwADAAMEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'+'AAAAAAACAAIAAgACAAIAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAwABAwABAwABAwABAwABAwABAwABAwAB'+'AwABAwABAwABAwABAwABAwABAwABAwABAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAAA=',
2:
'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgACAAIAAgACAAIAAgACAAIAAgACAwACAwACAwACAwACAwAC'+'AwACAwACAwACAwACAwACAAIAAgACAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwADAAMAAwACAwACAwACAwACAwAC'+'AwACAwACAwACAwACAwACAwACAwACAAIAAgACAAIAAgACAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIEAAIE'+'AAIEAAIEAAIEAAIEAAIEAAIEAAQABAAEAAQABAAEAAAAAAAAAAAAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMA'+'AgMAAgMAAgMAAgMAAgAAAAAAAAAAAAAAAAIAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMEAAIEAAQABAAEAAQAAAAAAAAA'+'AAAAAAAAAAAAAgACAAIAAgACAwACAwACAwACAwACAwACAwACAwACAwACAwACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAC'+'AAIDAAMAAwADAAEDAAEDAAEAAQABBAABBAABBAAEAAQABAAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAB'+'AAEAAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAwABAAEE'+'AAEEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAABAAEDAAEDAAEDAAEDAAEDAAEDAAEDAAEDAAEDAAEDAAEDAAEDAAEAAQABAAEAAQAB'+'AAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAwABAwABAwABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAB'+'AAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIA'+'AgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAC'+'AAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQQA'+'AQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQA'+'AQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQMEAAEDBAAB'+'AwQAAQMEAAEDBAABAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgQAAgQAAgQAAgQA'+'AgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgMEAAIDBAACAwQAAgMEAAID'+'BAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAADBAADBAADBAADBAAD'+'BAADBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAED'+'BAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAEDBAABAwQAAQMEAAMEAAMEAAMEAAMEAAMEAAMA'+'AAAAAAAAAAAAAAAAAAAAAAIAAgACAAIAAgACAAIAAgACAAIAAgABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAB'+'AAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEA'+'AQABAAEAAgACAAIAAgACAAIAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQABAAEAAQA'+'BAAEAAQABAAEAAQABAACBAACBAACBAACBAACBAACBAACBAACBAACBAADAAMAAwADAAMAAwADAAMAAwADAAMAAwAAAAAAAAAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAAAAAADAAMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAgMAAwAAAAAAAAAAAAAAAAAAAwADAAMAAwADAAMA'+'AwQAAwQAAwQAAwQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAACBAACBAACBAACBAACAAIAAgACAAIAAgAAAAAAAAAAAAAAAAIA'+'AgACAwACAwACAwACAwACAwACAwACAwACAwACAwACAwACAwACAwACBAACBAACBAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQA'+'AgQAAgQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgQAAgQAAgQAAgACAAIAAgACAAIAAgAAAAAAAAAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAIAAgACAAIAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAEAAQABAAEAAQAB'+'AAEAAAAAAAAAAAAAAAACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAwACAwACAwACAwACAwACAwACAwACAwADAAEDAAEA'+'AQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAB'+'AAEAAQABAAEAAQABAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAAAAAACAAIAAgACAAIAAgACAAIAAgAC'+'AAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAwACAwACAwACAwACAwAC'+'AwACAwACAwACAwACAwACAwACAwACAwACAwACAwACAwACAwACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIA'+'AgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAAAAAAAAAAAgACAAIAAgACAAIAAgACAAIA'+'AgACAAIDAAIDAAIDAAIDAAIDAAIDAAIDAAIDAAIDAAIDAAIDAAIDAAIDAAIDAAIAAAAAAAAAAAEAAQAAAAAAAAAAAAAAAAAAAAAA'+'AAMAAwADAAMAAwAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAgACAwACAwACAwACAwACAAIAAgACAAIAAgQAAgQAAgQAAgQAAgQA'+'AgQAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAABAAEAAQAAgQAAgQAAgQAAgQAAgQABAAEAAAAAAAABAAEAAQABAAE'+'AAQABAAEAAQAAgQAAgQAAgQAAgACAAIDAAIDAAIDAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIA'+'AgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAC'+'AAIAAgAAAAAAAAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAwABAwABAwABAwABAwABAwABAAEEAAEEAAEEAAEEAAEE'+'AAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEE'+'AAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEE'+'AAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAEEAAQABAAEAAME'+'AAMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgME'+'AAIDBAACAwQAAgMEAAIDBAACAwQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQA'+'AgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQA'+'AgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQA'+'AgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgQAAgACAAIAAgAAAAAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAAAAAABAAEAAQAB'+'AAEAAQABAAEAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQA'+'AQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQQAAQABAAEAAQABAAEAAQABAAEDAAED'+'AAEDAAEDAAEDAAEDAAEDAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQAB'+'AAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEA'+'AQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIA'+'AgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACBAACBAACBAACBAACBAACBAAEAAQABAAE'+'AAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAACBAACBAACBAACBAACBAACBAACBAACBAACBAAC'+'BAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAACBAAEAAQABAAEAAQABAAEAAQABAAEAAQAAgQAAgME'+'AAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIEAAIEAAIEAAIEAAIEAAQABAAEAAQABAAEAAQABAAEAAQABAAE'+'AAQABAAEAAIEAAIEAAIEAAIEAAIEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAAC'+'AwQAAgMEAAIDBAACAwQAAgQAAAAAAAAAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAIAAgACAAIAAgAC'+'AAIAAgQAAgQAAgQAAgQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQA'+'AgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAIDBAACAwQAAgMEAAEDBAABAwQAAQME'+'AAEDBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAAD'+'BAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAAD'+'BAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADBAADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMA'+'AwADAAMAAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwABAwA=',
3:
'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAAEDAAABAwAA'+'AQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAMAAAMAAAMAAAQAAAQAAAQAAAQAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIA'+'AAIAAAIAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAMAAAMAAAMAAAMAAAMAAAMAAAMAAAMAAAIDAAACAwAA'+'AgMAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAABAAABAAABAAABAAABAAABAAABAAA'+'BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAIAAAIAAAIAAAIAAAIAAAAAAAAAAAAA'+'AAACAAACAAACAwAAAgMAAAIDAAACAwAAAgMAAAIDAAACAwAAAgMAAAIDAAACAwAAAgAAAgAAAgABAAIAAQACAAEAAgABAAIAAQAC'+'AAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEA'+'AgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAAIAAAIAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMA'+'AAMAAAMAAAIDAAACAwAAAgMAAAIDAAACAwAAAgMAAAMAAAMAAAMAAAMAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAAEEAAAB'+'BAAABAAABAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAgABAAIAAQACAAEA'+'AgABAAMAAAMAAAMAAAMAAAMAAAMAAAMAAQADAAEAAwABAAMAAQADAAEAAwABAAMAAQADAAEAAwABAAMAAQADAAEAAwABAAMAAQAB'+'AwABAAEDAAEAAQMAAQABAwABAAEDAAEAAQMAAQABAwABAAEDAAEAAQMAAQADAAEAAwABAAMAAQAAAQAAAQMAAAEDAAADAAADAAAD'+'AAADAAADAAAAAAAAAAAAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAAAAAAAAAgAAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIA'+'AgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgQAAgAEAAIABAACAAQA'+'AgAEAAIABAACAAACAAACAAACAAACAAACAAACAAIAAgACAAIAAgACAAIAAgAAAgAAAgAAAgAAAgAAAAAAAAAAAAAAAAAAAAAAAAAA'+'AAAAAAAAAAAAAAEAAAEAAAEAAAEAAAEAAAAAAAAAAAAAAAEAAAEAAAEAAAEAAAEAAAAAAAAAAAQAAAQAAAQAAAQAAAAAAAAAAAAA'+'AAAAAAAABAAABAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAwAAAQMAAAEDAAABAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAABAAABAAABAAABAAABAAABAAABBAAAAQQA'+'AAEEAAAEAAAEAAAAAAAAAAAAAAMAAAMAAAMAAAMAAAMAAAMAAAMEAAADBAAAAwQAAAMEAAADBAAAAwAAAwAAAQMAAAEDAAABAwAA'+'AQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQAAAQAAAAAAAAAAAAAC'+'AAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACBAAAAgQAAAIEAAACBAAA'+'AgQAAAIEAAACBAAAAgQAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAAAAAAAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAAEA'+'AAEAAAEAAAEAAAEDAAABAwAAAQMAAAEDBAAAAQMEAAABAwQAAAEDBAAAAQMEAAABAwQAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMA'+'AAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQAAAQAA'+'AQAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAgAAAgAAAgAAAgAAAgAA'+'AgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAAAAAAAAAAAAAAAA'+'AAABAAABAAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAA'+'AQAAAQAAAQAAAQAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAABAAABAAABAAAAAAAAAAAAAAAAAAAAAAEAAAEAAAEA'+'AAEAAAEAAAAAAAACAAACAAACAAAAAAAABAAABAAABAAABAAAAAAAAAAAAAAAAAAAAAAAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIA'+'AgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'+'AAAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAA'+'AQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAA'+'AgAAAgAAAgAAAgMAAAIDAAACAwAAAgMAAAIDAAACAwAAAgMAAAIDAAACAwAAAgMAAAIDAAACAwAAAgMAAAIDAAACAwAAAgAAAgAA'+'AgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgADAAIAAgMAAgACAwACAAIDAAIAAgMA'+'AgACAwACAAIDAAIAAgMAAgACAwACAAIDAAIAAgMAAgACAwACAAIDAAIAAgMAAgACAwACAAIDAAIAAgMAAgACAwACAAIDAAIAAgMA'+'AgACAwACAAIDAAIAAgMAAgACAwACAAIDAAIAAgMAAgACAwACAAIDAAIAAwACAAMAAgADAAIAAwACAAMAAgADAAIAAwACAAMAAgAD'+'AAIAAwACAAMAAgADAAIAAwACAAMAAAMAAAAAAAAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQACAAEAAgABAAIAAQAC'+'AAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEA'+'AgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgAB'+'AAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQABAAEAAQABAAEAAQABAAEAAQABAAEEAAEABAABAAQAAQAEAAEABAABAAQAAQAE'+'AAEABAABAAQAAQAEAAEAAwQAAQADBAABAAEDBAABAAEDBAABAAEDBAABAAEDBAABAAEDBAABAAEDBAABAAEDBAABAAEDBAABAAED'+'BAABAAEDBAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAAA'+'AAAAAAAAAAAAAgAAAgAAAgAAAgAAAgAAAgAEAAIABAACAAQAAgAAAgAAAgAAAgAAAgAEAAIABAACAAQAAgAEAAIAAAIAAAIAAAIA'+'BAACAAQAAgAEAAIABAACAAACAAACAAQAAgAEAAIABAACAAQAAgAAAgAAAgAAAgAEAAIABAACAAQAAgAAAgAAAgAAAgAAAgAEAAAE'+'AAAEAAAEAAAAAAAABAAABAAABAAABAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAQAAAQAAAQAAAQAAAAAAAAAAAQAAAQA'+'AAQAAAQAAAAAAAAAAAAABAAABAAAAAAAAAAAAAAEAAAEAAAEAAAEAAAAAAAABAAABAAABAAABAAABAAAAAAAAAAAAAAAAAAAAAAE'+'AAAEAAAEAAAEAAAAAAAAAAAAAAAABAAABAAABAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAMA'+'AAMAAAMAAAMAAAMAAAMAAAMAAAIDAAACAwAAAgMAAAIDAAACAwAAAgMAAAIDAAACAwAAAgMAAAIDAAACAwAAAgAAAgAAAAAAAAAA'+'AAAAAAAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAIAAAIAAAIAAAIAAAIDAAACAwAAAgMAAAIDAAACAwAAAQMAAAEDAAABAwAAAQMA'+'AAEDAAABAAABAAABAAABAAABBAAAAQQAAAEEAAABBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAQAAAQAA'+'AQAAAQAAAQAAAQAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAABAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAEAAAEA'+'AAEAAAEAAAEAAAEDAAABAwADAAMAAwADAAMAAwADAAMAAwAAAwAAAwAAAwAAAwAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'+'AAAAAAAAAAIAAAIAAAIAAAIAAAIAAAIAAAAAAAAAAAACAAACAAACAAACAAACAAACAAACAAACAAAAAAAAAAAAAAAAAAAAAAAAAwAA'+'AwAAAwAAAwAAAwAAAwAAAwAAAwAAAwAAAwAAAwAAAQMAAAEDAAABAwAAAQMAAAEAAAEAAAAAAAAAAAAAAAAEAAAEAAAEAAAEAAAE'+'AAAAAAAAAAAAAAAAAAAAAAAAAAABAAABAAABAAABAAABAwAAAQMAAAMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEDAAABAAAB'+'AAABAAABAAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAQAAAQAAAQAAAQAAAQQAAAEEAAAEAAABBAAAAQQAAAEAAAEA'+'AAEAAAEAAAEAAAEAAAEAAAAAAAAAAAAAAAAAAAACAAACAAACAAACAAACAAACAAACAAEAAgABAAIAAQACAAEAAgABAAIAAQAAAQAA'+'AQAAAQAAAQAAAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAwAAAwAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'+'AQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAAAAAAAAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAMAAAMAAAMAAAMAAAMAAAMAAAMAAAMAAAMAAAMAAAMAAAMAAAAAAgAAAgAAAgAA'+'AgAAAgAAAAAAAAAAAAAAAAAAAAAEAAAEAAAEAAAEAAAAAAAAAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAAC'+'AAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAEA'+'AQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAB'+'AAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEA'+'AgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgAB'+'AAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABBAACAAEEAAIAAQQAAgABBAACAAEEAAIAAQAC'+'AAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAA'+'AQAEAAEABAABAAQAAQAEAAEABAABAAABAAABAAQAAQAEAAEABAABAAQAAQAEAAEAAAEAAAEAAAEAAAEABAABAAQAAQAEAAEEAAQA'+'AQQABAABBAAEAAEEAAQAAQQABAABBAAEAAAEAAAEAAAEAAIABAACAAQAAgAEAAIAAAIAAAIAAAIAAAIABAACAAQAAgAEAAIABAAC'+'AAQAAgQABAACBAAEAAIABAACAAQAAgAEAAIABAACAAQAAgQABAACBAAEAAIEAAACBAAAAgQABAACAAQAAgAEAAIABAACAAQAAgAE'+'AAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAAEABAAB'+'AAQAAQAEAAEABAAABAAABAABAAABAAABAAABAAABAAABAAABAAQAAQAEAAEABAABAAQAAAQAAAQAAQAEAAAEAAIABAACAAACAAAC'+'AAACAAACAAACAAACAAACAAACAAACAAACAAQAAgAEAAIABAACAAQAAgAEAAIABAACAAQAAgAEAAIABAACAAQAAgAAAgAAAgAAAgAA'+'AgAEAAIABAACAAQAAgAEAAIABAACAAQAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAgAAAQAAAQAA'+'AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAQAAAQAAAQAAAQAAAQAABAAABAAABAAABAAABAAABAAA'+'AAAAAAAAAAAAAAAABAAABAAABAAABAAABAAABAAABAAABAAAAQQAAAEEAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAAB'+'AAABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgAB'+'AAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIA'+'AQACAAEAAgABAAAAAAAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAA'+'AQAAAQAAAQAAAQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEDAAABBAAABAAABAAABAAABAAAAAAAAAAA'+'AAAAAAAAAAAAAAAAAAAEAAAEAAAEAAAEAAAEAAAEAAAEAAAAAAAAAAAAAAAAAAAAAAQAAAQAAAQAAAQAAAQAAAQAAAAAAAAAAAAA'+'AAAAAAAAAQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEDAAABAwAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAA'+'AQAAAQAAAQAAAQAAAQAAAQAAAQAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAwAAAQMAAAEDAAABAwAAAQMA'+'AAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEAAAEDAAABAwAAAQMAAAEDAAABAwAAAQMAAAEAAAEAAAEAAAAAAAAAAAACAAACAAAC'+'AAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAwAAAgMA'+'AAIDAAACAwAAAgMAAAIDAAACAAACAAACAAACAAACAAACAAACAAACAwAAAgMAAAIDAAACAwAAAgMAAAIDAAACAwAAAgMAAAIDAAAC'+'AwAAAgMAAAIDAAACAAACAAAAAAAAAAAAAAAAAAAAAAAAAAABAAABAAABAAABAAABAAABAAABAAABAAAAAAAAAAAAAAAAAAACAAAC'+'AAACAAACAAACAAACAAACAAACAAACAwAAAgMAAAIDAAACAwAAAgMAAAIDAAACAAACAAACAAACAAACAAACAAACAAACAAACAAACAAAC'+'AAACAAACAAACAAACAAACAAACAAACAAACAAACBAAAAgQAAAIEAAACBAAAAgQAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIA'+'AAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIAAAIA'+'AAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAEAAAEAAAEAAAEAAAEAAAAAAAAAAAAAAAAAgAAAgAAAgAAAgAAAgAAAgAAAgAA'+'AgAAAgAAAgAAAgAAAgAAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAACAAACAAACAAIAAgACAAIAAgACAAIAAgAC'+'AAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIA'+'AgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAAEAAAEAAAEAAAEAAAAAAAAAAAAB'+'AAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAABAAIAAQACAAEAAgABAAIAAQACAAEAAAEAAAEAAAEAAAEA'+'AAAAAAAAAAAAAAAAAAAAAAAAAAACAAACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEA'+'AgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAgABAAIAAQACAAEAAAAA'+'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'};
const DEMO_CFG={1:{players:1,chars:['green'],level:'1-1'},   // ACTION1:1P green 1-1
                2:{players:1,chars:['pink'],level:'3-1'},    // ACTION2:1P pink 3-1
                3:{players:2,chars:['blue','yellow'],level:'5-1'}}; // ACTION3:2P blue/yellow 5-1（0x4512f1起設定）
function demoDecode(b64){ // base64->Uint8Array（不依賴atob，Node harness亦可跑）
  const T='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const out=[]; let acc=0,bits=0;
  for(const ch of b64){ if(ch==='=')break; const v=T.indexOf(ch); if(v<0)continue;
    acc=(acc<<6)|v; bits+=6;
    if(bits>=8){ bits-=8; out.push((acc>>bits)&255); } }
  return new Uint8Array(out);
}
function demoReadGroup(){ // 每幀一組：動作byte+0終止，1左2右3跳4吐泡、>4忽略續讀(0x408a5a)；EOF回null
  const d=G.demo, inp={left:false,right:false,down:false,jump:false,bubble:false};
  while(true){
    if(d.pos>=d.data.length)return null; // _read!=1：EOF(0x408ab2)
    const b=d.data[d.pos++];
    if(b===0)return inp;
    if(b===1)inp.left=true; else if(b===2)inp.right=true;
    else if(b===3)inp.jump=true; else if(b===4)inp.bubble=true;
  }
}
function demoTick(){ // 每邏輯幀開頭依P1→P2序各讀一組（2P共用同一流交錯）；EOF設end、該玩家本幀不更新、幀末回BEGIN
  const d=G.demo;
  d.input=[null,null];
  for(let i=0;i<d.players;i++){
    const inp=demoReadGroup();
    if(inp===null){ d.end=true; d.eofIdx=i; return; }
    d.input[i]=inp;
  }
}
function startDemo(){ // BEGIN phase2 idle>2,800,000ms觸發(0x4512ce)：模式=3、開ACT、序號+1、開局生命5
  const cfg=DEMO_CFG[G.demo.idx]; if(!cfg)return;
  const d=G.demo;
  d.cur=G.demo.idx; d.active=true; d.pos=0; d.end=false; d.eofIdx=-1;
  d.players=cfg.players; d.data=demoDecode(DEMO_ACT_B64[d.cur]);
  d.input=[null,null];
  G.numPlayers=cfg.players;
  G.players=cfg.chars.map((c,i)=>makePlayer(i,c));
  G.selIdx=cfg.chars.map(c=>CHAR_ORDER.indexOf(c));
  if(cfg.players===1)G.selIdx[1]=2;
  G.demo.idx=d.cur+1; // 序號先+1，播畢/退出時==4走boot重置
  startGameAt(LEVELS.findIndex(l=>l.display===cfg.level)); // 冷卻25/30由demo旗標決定（resetPlayerStats）
}
function demoFinish(){ // EOF(模式4→0x405394)或Space/Enter/Esc(0x4231df/0x42336c/0x423625)退出：回BEGIN重播動畫、再待機46:40
  const d=G.demo;
  d.active=false; d.end=false; d.data=null; d.input=[null,null];
  if(d.idx>=4){ d.idx=1; // ACTION3後序號重置1並重走boot MARK/STORY(0x4053b4)：本包缺MARK.EXE/STORY.EXE為no-op（audit2_D §2），直接BEGIN
  }
  resetInputs(); // 退出不殘留真實按鍵狀態
  startBegin();
}
function alivePlayers(){ return G.players.filter(p=>!p.gone&&p.dead===0); }
function targetPlayer(e){ // 敵人AI目標：最近存活玩家（2P補償，原版逐敵目標未全解析）
  const ps=alivePlayers(); if(!ps.length)return G.players[0]||{x:320,y:448};
  let best=ps[0],bd=1e9;
  for(const p of ps){const d=Math.abs(p.x-(e?e.x:320))+Math.abs(p.y-(e?e.y:448)); if(d<bd){bd=d;best=p;}}
  return best;
}
function nearestPlayerLeft(lx,y,includeDead){ // 原版目標選擇：左緣/底緣Manhattan、平手選P2（B1 0x40e210/B4 0x413270/B6 0x417aa0/B7 0x419c80同型）；includeDead=只看指標存在
  let best=null,bd=1e9;
  for(const q of (includeDead?G.players.filter(q=>!q.gone):alivePlayers())){ const d=Math.abs((q.x-28)-lx)+Math.abs(q.y-y);
    if(d<=bd){bd=d;best=q;} }
  return best;
}
function nearestPlayerPtr(lx,y){ // B2快照0x40f930/B3尾0x411950/BS2BOMB鎖定0x40ff40：只看玩家指標存在（死亡/入場中亦參與、gone才消失）、左緣/底緣Manhattan、平手P2
  let best=null,bd=1e9;
  for(const q of G.players){ if(q.gone)continue; const d=Math.abs((q.x-28)-lx)+Math.abs(q.y-y);
    if(d<=bd){bd=d;best=q;} }
  return best;
}
/* GetAttr(0x41dbf0)：七隻BOSS ctor皆設+0x198=1(B1 0x40cc30/B2 0x40e53c/B3 0x4101e7/B4 0x411c85/
   B5 0x4141ef/B6 0x415913/B7 0x418096)，y越界不走邊界回傳、直接讀grid(0x494310)外相鄰bytes，
   無row/col clamp。row30+為import名稱表，值1/2稀疏格如下（其餘ASCII/0等效空）；負列無1-5等效空。 */
const GRID_EXT={30:{13:1},32:{3:1,17:1},33:{25:1},34:{13:2,29:2},35:{7:1},
  36:{7:2,37:2},38:{19:2,33:2},39:{5:2,15:2,31:2},40:{25:1,39:1},41:{13:2},
  42:{3:2,19:1,37:1},43:{11:1,23:2},45:{19:1},47:{37:2}};
function cellExt(px,py){ const idx=Math.floor(py/16)*40+Math.floor(px/16); // 一維索引，欄溢出讀入相鄰列
  if(idx<0)return 0;
  const cy=Math.floor(idx/40),cx=idx-cy*40;
  if(cy>=30)return (GRID_EXT[cy]||{})[cx]||0; // 稀疏1格=空氣地板、2格可探牆
  return level().grid[cy].charCodeAt(cx)-48; }
function getAttr(left,y,w,h,mode,trapped){ // 物件式GetAttr BOSS版(0x41dbf0)；mode4雙點計數未使用未實作
  if(left+w>=639){ if(left<635)return cellExt(left,y); // extent守衛改探邊緣格(0x41de3a)
    if(!trapped)return 1; } // trapped照mode探、欄可>39(0x41de9b)
  else if(left<=0){ if(left+w>5)return cellExt(left+w,y); // 0x41de65
    if(!trapped)return 1; }
  switch(mode){ // 跳表0x41dea8
    case 1:return cellExt(left-1,y); case 2:return cellExt(left+w/2,y-h);
    case 3:case 10:return cellExt(left+w,y);
    case 5:return cellExt(left,y-16); case 6:return cellExt(left+w,y-16);
    case 7:return cellExt(left+w/2,y-h/2); case 8:return cellExt(left+w/2,y);
    case 9:return cellExt(left,y); default:return mode; } }
function bossCell(px,py){ return cellExt(px,py); } // 點探針：py>=480邊欄不再回2、含稀疏格
/* B1垂直跳dy byte表0x476708共36值，idx>35不clamp、續讀表後bytes：idx36-40 dy=0(y停滯每幀探落地)、
   idx41起斜跳表bytes(-1,3,-8,8,-9,6,-8,8,-7,8,-7,...)。下表含idx0-291逐byte原值，超出以0計（推定，實務先落地/軟鎖）。 */
const BOSS1_VERT=[-10,-10,-10,-9,-9,-9,-8,-8,-8,-7,-7,-7,-6,-6,-6,-4,-4,-2,2,4,4,6,6,6,7,7,7,8,8,8,9,9,9,10,10,10,0,0,0,0,0,-1,3
,-8,8,-9,6,-8,8,-7,8,-7,8,-8,9,-7,8,-7,11,-6,11,-6,8,-2,8,-1,8,-1,8,0,8,0,8,0,8,2,8,3,8,2,8,3,11,7,11,7,8,5,9,
8,6,7,8,7,8,9,4,8,6,8,0,0,0,0,0,0,0,0,-1,-1,-1,-1,0,0,0,0,1,0,0,0,-1,-1,-1,-1,0,0,0,0,2,0,0,0,3,0,0,0,-1,-1,-1
,-1,0,0,0,0,4,0,0,0,5,0,0,0,-1,-1,-1,-1,0,0,0,0,6,0,0,0,7,0,0,0,-1,-1,-1,-1,0,0,0,0,0,0,0,0,1,0,0,0,13,0,0,0,-
1,-1,-1,-1,2,0,0,0,3,0,0,0,15,0,0,0,-1,-1,-1,-1,8,0,0,0,9,0,0,0,-1,-1,-1,-1,0,0,0,0,10,0,0,0,11,0,0,0,-1,-1,-1
,-1,0,0,0,0,12,0,0,0,13,0,0,0,-1,-1,-1,-1,0,0,0,0,14,0,0,0,15,0,0,0,-1,-1,-1,-1,0,0,0,0,16,0,0,0,17,0,0,0,18,0
,0,0,19,0,0,0,-1,-1,-1,-1];
function hurryAt(){ return HURRY_TABLE[G.numPlayers][G.difficulty]; }
function level(){ return LEVELS[G.levelIdx]; }
function cellAt(px,py){
  const lv=level(), cx=Math.floor(px/16), cy=Math.floor(py/16);
  if(cx<0||cx>=40||cy<0||cy>=30) return 2;
  return lv.grid[cy].charCodeAt(cx)-48;
}
const isPlatform=(px,py)=>cellAt(px,py)===1;
const isWall=(px,py)=>cellAt(px,py)===2;
const playerOutX=p=>p.x<28||p.x>=612; // 玩家部分出畫面GetAttr回1：非牆且視為平台(0x41dccf)，空洞由此走出
function playerAttr(p,px,py){ // GetAttr(0x41dbf0)玩家版：y超界靠邊回2/中央回0；x部分出界回1
  if(py<=0||py>=480){ const left=p.x-28; return (left-p.sp<32||left+56+p.sp>608)?2:0; }
  if(playerOutX(p))return 1;
  return cellAt(px,py);
}
function playerLandProbe(p){ // 落下探針：左緣先clamp0/583再查邊欄(0x408d40)，y超界不落地
  if(p.y<=0||p.y>=480)return false;
  const left=clamp(p.x-28,0,583);
  return cellAt(left+12,p.y)===1||cellAt(left+40,p.y)===1;
}
function addScore(n,p){
  p=p||G.players[0]; if(!p)return;
  p.score+=n; p.scoreAccum+=n;
  if(p.score>G.hi)G.hi=p.score; // 1UP結算在updatePlayer尾(0x408882)每幀至多一次
}
/* ---------- 關卡載入 ---------- */
function spawnPoint(idx,stage,level){ // 入場泡出生目標（左緣→中心+28）：P1表0x479a80(24,463) P2表0x479d50(531,463)；例外僅6-12 y464，7-15不互換
  if(idx===0)return{x:24+28,y:(stage===6&&level===12)?464:463};
  return{x:531+28,y:463};
}
function makePlayer(idx,charName){
  const c=CHAR[charName];
  return {idx:idx,char:charName,x:60,y:449,dir:idx===0?1:-1,vx:0,vy:0,jumpIdx:-1,fallIdx:-1,onGround:true,
    inv:80,anim:0,idleCtr:0,seq:idx===0?1:0,frameIdx:0,animCtr:0,saveSeq:0,saveFrame:0,
    shootCtr:0,shootLatch:false,cdTap:G.demo.active?30:15,cdHold:G.demo.active?25:20,sp:c.sp,bubSp:BUBSP[charName],weapon:0,shield:0, // demo冷卻25/連射30(0x408770)
    score:0,scoreAccum:0,lives:5,extend:[0,0,0,0,0,0],chain:0,chainTimer:51,
    dead:0,deadT:0,gone:false,respawnT:0,introBubble:false,popT:0,rectSnap:null,mask:{left:false,right:false,jump:false,bubble:false},
    termFall:false,fallDelay:0};
}
function resetPlayerStats(p){ const c=CHAR[p.char];
  p.sp=c.sp;p.cdTap=G.demo.active?30:15;p.cdHold=G.demo.active?25:20;p.weapon=0;p.shield=0; // demo重生冷卻25/30；泡速跨局殘留(0x47a130)
  p.scoreAccum=0;p.chain=0;p.chainTimer=51; } // 重生新建物件：1UP累計+0x1a0歸零(0x4087a3)
function placePlayer(p,entry,stage,level,opts){ opts=opts||{};
  p.dead=0;p.deadT=0;p.gone=false;p.respawnT=0;p.vx=0;p.vy=0;p.jumpIdx=-1;p.fallIdx=-1;
  p.termFall=false;p.shootCtr=0;p.shootLatch=false;p.idleCtr=0; // 新建物件長待機計數0
  if(!opts.keepWeapon)p.weapon=0; // 一般子關轉場保留武器，僅BOSS後/小遊戲返回清(0x431900)
  if(entry==='bubble'){ // SetIntro 0x409b70：seq10朝出生目標4px/幀移動；一般子關不snap、BOSS後/MAP snap
    const sp=spawnPoint(p.idx,stage,level); p.introTX=sp.x; p.introTY=sp.y;
    if(!opts.fromCurrent){ p.x=sp.x;p.y=sp.y; }    p.introBubble=true;p.popT=0;p.onGround=false;p.inv=0; setSeq(p,10);
  }else{ // 開局/續關/密碼/重生：idle直接可操作（0x434040），無敵計時0→80；新建物件mask清0(0x40871e)
    p.mask={left:false,right:false,jump:false,bubble:false};
    p.x=p.idx===0?60:576; p.y=(stage===6&&level===12&&p.idx===0)?450:449; p.dir=p.idx===0?1:-1;
    p.introBubble=false;p.onGround=true;p.inv=80; setSeq(p,p.idx===0?1:0);
  }
}
/* entry:'idle'|'bubble'；music:'stage'|'boss'|'keep' */
function loadLevel(idx,opts){
  opts=opts||{}; const entry=opts.entry||'idle';
  G.levelIdx=clamp(idx,0,LEVELS.length-1);
  const lv=level();
  for(const f of new Set(BG_SEQ[lv.stage]))preloadImg('image/bg'+lv.stage+'_f'+f+'.webp');
  preloadImg('image/fg'+lv.code+'.webp');
  for(const k of ['num','trs','extend','dead','atweapon','atbubble','atcloud','magic'])if(SPR[k])preloadImg(SPR[k].file);
  for(const p of G.players){ if(SPR['player_'+p.char])preloadImg(SPR['player_'+p.char].file);
    if(SPR['bubble_'+p.char])preloadImg(SPR['bubble_'+p.char].file); }
  for(const e of lv.diff[G.difficulty]){ const k=lv.boss?('boss'+lv.stage):('enemy'+lv.stage+'_'+e.sprite.toLowerCase());
    if(SPR[k])preloadImg(SPR[k].file); const sh=SHOT_SHEET[e.sprite]; if(sh&&SPR[sh])preloadImg(SPR[sh].file); }
  if(!G.players.length)G.players=[makePlayer(0,'green')];
  G.players=G.players.slice(0,G.numPlayers);
  while(G.players.length<G.numPlayers)G.players.push(makePlayer(G.players.length,'blue'));
  G.player=G.players[0]; G.player2=G.players[1]||null;
  for(const p of G.players){
    if(p.lives<=0){ p.gone=true; p.dead=0; p.introBubble=false; } // 命歸零者不復活（借命加入）
    else if(opts.preserveGone&&p.gone){ p.dead=0; p.introBubble=false; } // 清關轉場gone者倒數帶入下一關(0x431450不結算)
    else placePlayer(p,entry,lv.stage,lv.level,opts);  }
  G.enemies=lv.diff[G.difficulty].map(e=>{
    const boss=lv.boss;
    const key=boss?('boss'+lv.stage):('enemy'+lv.stage+'_'+e.sprite.toLowerCase());
    const [sw,sh]=spriteSize(key,0);
    const param=e.param?e.param[0]:3;
    const drop=!(boss&&(lv.stage===3||lv.stage===6));
    return {type:e.sprite,key,boss:!!boss,shadow:false,landed:!drop,
      x:e.x+sw/2,spawnY:e.y, // B3頭左緣820+半寬80=中心900
      y:drop?(e.y%8)-8:e.y, // 掉入初始y=(spawnY&7)-8、8px/幀（ctor例0x41c1d0）；BOSS3飛行/BOSS6地面例外
      dir:e.sprite==='PINCER'?((e.y&1)?1:-1) // PINCER方向由spawnY奇偶(0x42e276)
        :(e.sprite==='BAT'||e.sprite==='FIREMON')?((e.x&1)?1:-1) // BAT/FIREMON面向spawnX奇偶（映射推定）
        :(FIXED_DIR[e.sprite]||(Math.random()<.5?-1:1)),
      trapParity:(e.sprite==='PINCER'?(e.y&1):(e.x&1)), // trapped色變體奇偶：BAT/FIREMON=spawnX、PINCER=spawnY(0x405d2d/0x426b78/0x42e3c4)
      vx:3,vy:3,onGround:false,state:drop?'drop':'walk',anim:0, // animCtr初值0（原版ctor歸零）angry:false,trapT:0,bubble:null,
      hp:boss?BOSS_HP_DIFF[G.difficulty][lv.stage]:1,maxHp:boss?BOSS_HP_DIFF[G.difficulty][lv.stage]:1,
      w:56,h:48,hitBottom:4,sw:sw,sh:sh,
      param:param,param1:e.param?e.param[1]:param,baseY:e.y,phase:Math.random()*6.28,
      shootT:SHOOTERS[e.sprite]?SHOOTERS[e.sprite].initT:0,
      shootTh:SHOOTERS[e.sprite]?(typeof SHOOTERS[e.sprite].th==='function'?SHOOTERS[e.sprite].th():SHOOTERS[e.sprite].th):9999,
      atkDur:0,atkDir:1,angryT:201,pauseTh:200+rand(50),passT:0,passFlag:false,alt:e.sprite==='PIRATE',blink:false,
      trajIdx:0,batT:100,chaseT:0,batLimit:20*(2+rand(4)),batTarget:null,batNext:null,
      sharkT:150,bloneT:60,bloneLock:null,bloneAbove:false,
      atkT:0,teleT:0,hopT:0,age:0,mode:'walk',modeT:0,falling:false,pauseT:0,
      jumpIdx:-1,fallIdx:-1,flash:0,spin:0,deadVx:0,deadVy:0,cloneT:240,stunT:0,
      bossState:boss&&(lv.stage===3||lv.stage===6)?'walk':'drop',bossT:0,coolT:100,hurtCount:0,
      targetX:50+rand(486)+sw/2,targetY:50+rand(366), // FIREMON目標左緣+sw/2換中心，B7於stage7 init覆寫
      atkKind:0,flyMode:false,parts:[],history:[],headX:900,headY:272,decisionT:0,
      variant:0,atkType:0,align:0,hurtParts:[],mainFrame:13,partIdx:[0,0,0,0],
      bs:boss?(lv.stage===3?0:lv.stage===2?4:lv.stage===1?7:0):0,bt:0,snapT:0,turnT:100,bossPhase:0,
      invuln:false,bossInvuln:false,saveBs:0,saveFrame:0,frameIdx:0,animT:0,vert:0,landedFlag:0,
      bossJumpIdx:0,hitFlag:false,hurtFlag:false,trappedFlag:false,flashWhite:false,
      requeue:0,requeueFlag:false,tailAtkT:0,landT:0};  });
  if(lv.boss){
    const b=G.enemies[0];
    if(lv.stage===1){ b.dir=-1; b.targetX=200; b.targetY=200; } // ctor目標(200,200)左緣系(0x40cc07)
    if(lv.stage===2){ b.targetX=200; b.targetY=200; } // ctor目標(200,200)(0x40e577)
    if(lv.stage===3){ b.dir=-1; b.x=900; b.requeue=9; b.requeueFlag=false; b.y=272; b.tailTx=200; b.tailTy=200; // 尾目標初值(200,200)(ctor+0x1b0/+0x1b4)；10物件模型parts承載：index0頭..8節段、9尾，lx=左緣
      b.parts=[]; for(let i=0;i<=9;i++){ const pt={idx:i,lx:i===9?640:820-20*i,y:272,
        traj:i===9?46:i*5,table:0,bs:0,saveBs:0,saveFrame:0,
        frameIdx:i===0?4:i===9?0:i<=5?3:2,animT:0}; syncPart(pt); b.parts.push(pt); } }
    if(lv.stage===6){ b.dir=1; b.bossT=0; b.mainAnimT=0; b.part2AnimT=0; buildBoss6Parts(b); } // 地面448直接walk、5部位(0x4177e0)
    if(lv.stage===7){ b.x-=0.5; b.atkKind=rand(20); b.targetX=200+102; b.targetY=200; } // 中心=左緣+102整數(邏輯半寬102非sw/2=102.5)；ctor walk門檻rand%20、target左緣(200,200)→中心+102（推定）
    if(lv.stage===4){ b.dir=1; b.spdX=4; b.spdY=4; b.decT=0; b.wallT=0; b.wallLeft=0; b.targetX=200; b.targetY=200; // ctor目標全域(200,200)(0x411ce4)
      b.groundFlag=false; b.flyFlag=false; spawnShadow(b,'follow1'); spawnShadow(b,'follow2'); }
    if(lv.stage===5){ b.dir=1; b.blink=false; } // patrol初始向右（+0xc=+4）
  }
  G.bubbles=[]; G.items=[]; G.shots=[]; G.floats=[]; G.dead=null; G.fx=[];
  G.levelT=0; G.hurry=false; G.hurryFlag=0; G.freezeT=0; G.levelFrames=0; G.escapedFlag=false;
  G.letterDropped=false; G.chainFlag=false; G.fixedLetterDone=false;
  G.cloudCounter=0; G.cloudFlag=false; // ATCLOUD計數器關卡載入清零(0x431495)
  if(lv.display!=='7-5')G.spawnerStartT=null; G.atbTimer=null; // elapsed起點首次spawner呼叫設定；7-5沿用上一關
  G.clearCount=0; G.clearHold=0; G.skipCount=0; G.spawnFlags=new Set(); G.bottleFlag=[false,false]; // 武器瓶旗標0x494278/7c
  G.banner=true; G.landedFlag=false; G.landedTotal=G.enemies.filter(e=>!e.shadow).length;
  /* 特殊道具/BOSS武器瓶全由spawner表213處條件生成（updateSpawner），開局即觸發瓶子 */
  G.suppressBubble=[!!(keys.ControlLeft||keys.ControlRight),!!keys.Enter]; // B11確認鍵不漏入開局吐泡
  syncTouchUI();
  G.mode='play'; G.phase=(entry==='bubble'||entry==='bubbleFly')?'intro':'play'; G.phaseT=0; G.paused=false;
  hideOverlays();
  const music=opts.music||(lv.boss?'boss':'stage');
  if(music==='boss')setMusic(12); else if(music==='stage')setMusic(STAGE_TRACK[lv.stage]);
  if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
}
function startGameAt(idx){ // 開局/密碼/跳關：分數生命重置、idle入場
  for(const p of G.players){p.score=0;p.scoreAccum=0;p.lives=5;p.extend=[0,0,0,0,0,0];resetPlayerStats(p);}
  loadLevel(idx,{entry:'idle'}); // 字母輪替序號全域0x4947cc跨局保留、不重置
}
/* ---------- 物理 ---------- */
function moveHorizontal(e,halfW){
  const nx=e.x+e.vx;
  const side=nx+(e.vx>0?halfW:-halfW);
  if(e.vx!==0&&(isWall(side,e.y-16)||isWall(side,e.y-40))){ e.hitWall=true; }
  else e.x=nx;
  e.x=clamp(e.x,48,592);
  if(e.x<=48||e.x>=592)e.hitWall=true;
}
/* 落地判定：只有 ATR1、腳下兩探針、y 對齊16（logic_core §1） */
function tryLand(e,prevY){
  if(e.vy<0)return false;
  const row=Math.floor(e.y/16), top=row*16;
  if(prevY<=top+0.01&&e.y>=top&&top>0&&
     (isPlatform(e.x-12,top+1)||isPlatform(e.x+12,top+1))){
    e.y=top; e.onGround=true; e.vy=0; e.jumpIdx=-1; e.fallIdx=-1; return true;
  }
  if(e.y>=448){ e.y=448; e.onGround=true; e.vy=0; e.jumpIdx=-1; e.fallIdx=-1; return true; }
  return false;
}
function playerVertical(p){
  /* 上下wrap margin8(0x41d710繪製時不分狀態)：須在跳躍/站立分支前檢查，
     否則側邊空洞外(playerOutX視為平台)連續跳躍可爬到畫面外永不回繞 */
  if(p.y-56>488)p.y=-8; else if(p.y<-8)p.y=488; // 上出界wrap至y=488(0x41d710)
  if(p.jumpIdx>=0){
    p.vy=-JUMP[p.jumpIdx]; p.y+=p.vy; p.jumpIdx++;
    if(p.jumpIdx>=19){ p.jumpIdx=-1; p.fallIdx=19; }
    p.onGround=false; return;
  }
  if(p.onGround){
    /* 地面查腳下兩點(x-16,y)(x+12,y)任一ATR1站立(GetAttr4 0x408cb9)；走出邊緣轉落下索引17、該幀不移動y */
    if(playerAttr(p,p.x-16,p.y)!==1&&playerAttr(p,p.x+12,p.y)!==1){
      p.onGround=false; p.fallIdx=17; p.termFall=false; p.fallDelay=1;
      setSeq(p,6+(p.seq&1),8); // 落下seq6/7幀索引8
    }else{ p.vy=0; return; }
  }
  if(p.fallDelay>0){ p.fallDelay--; p.vy=0; return; }
  /* 落地判定移動前：腳下點已進入ATR1格即落地、y向下對齊16(0x408d60/0x408d78)，可橫移吸上平台；
     部分出界先clamp左緣查邊欄，不無條件落地(0x408d40) */
  if(playerLandProbe(p)){
    p.y=Math.floor(p.y/16)*16; p.onGround=true; p.vy=0;
    p.jumpIdx=-1; p.fallIdx=-1; p.termFall=false;
    setSeq(p,p.seq&1,0,true); return;
  }
  let reprobe=false;
  if(p.termFall){ p.vy=8; // 終端落速8，彈泡後不清旗標(0x408dba)
    if(p.fallIdx>=0&&--p.fallIdx<0)reprobe=true; }
  else if(p.fallIdx>=0){ p.vy=JUMP[p.fallIdx]; p.fallIdx--;
    if(p.fallIdx<0){ p.termFall=true; reprobe=true; } }
  else { p.vy=8; p.termFall=true; }
  p.y+=p.vy;
  if(p.y-56>488)p.y=-8; else if(p.y<-8)p.y=488; // 上下wrap margin8，不扣命(0x41d710)
  if(reprobe){ // 索引歸零同幀再探針(0x408df9)：平台立即落地不對齊y；非平台索引重置10、幀9續落
    if(playerLandProbe(p)){ p.onGround=true; p.vy=0; p.jumpIdx=-1; p.fallIdx=-1; p.termFall=false;
      setSeq(p,p.seq&1,0,true); }
    else { p.fallIdx=10; p.frameIdx=9; }
  }
}
function enemyGravity(e){
  const prevY=e.y;
  if(e.jumpIdx>=0){
    e.vy=-JUMP[e.jumpIdx]; e.y+=e.vy; e.jumpIdx++;
    if(e.jumpIdx>=19){ e.jumpIdx=-1; e.fallIdx=19; }
    e.onGround=false; return;
  }
  if(e.onGround){ e.vy=0; return; }
  e.vy=4; // 步行型落下 4px/幀（logic_enemy §2）
  if(e.fallIdx>=0){ e.vy=JUMP[e.fallIdx]; e.fallIdx--; if(e.vy>8)e.vy=8; }
  e.y+=e.vy;
  tryLand(e,prevY);
}
/* ---------- 玩家 ---------- */
function updatePlayer(p){
  if(G.demo.active&&G.demo.end&&p.idx===G.demo.eofIdx)return; // EOF玩家本幀update中止(0x408adc)
  { const [pw,ph]=spriteSize('player_'+p.char,playerFrame(p)); // 戳泡用移動前rect快照(0x408840)，尺寸為tick開頭draw幀
    p.rectSnap={x1:p.x-28,y1:p.y-ph,x2:p.x-28+pw,y2:p.y}; }
  const input=playerInput(p.idx);
  if(p.gone){ updateRespawn(p); return; }
  if(p.dead>0){ updatePlayerDeath(p); return; }
  if(p.seq===11){ // 破泡位移在此幀(0x4099a2)：P1 x+=8、P2 x+=17、y-=14、無敵5→80；當幀不可操作、次幀才idle(0x408a0d)
    if(p.introBubble){ p.introBubble=false; p.popT=1;
      p.x+=p.idx===0?8:17; p.y-=14; p.onGround=true; p.inv=75; }
    advancePlayerAnim(p); return; }
  if(p.inv>0)p.inv--;
  p.chainTimer=(p.chainTimer==null?51:p.chainTimer)+1; // 連鎖計時+0x1c8每幀+1(0x40a245)，ctor初值51(0x408766)
  p.vx=0;
  /* seq切換照原版update 0x408add起：左鍵seq<4或=5→走左seq4，否則清奇偶位(跳/吐泡/長待機只換向)；
     放開左且seq4→idle0；右鍵seq<5→走右seq5，否則設奇偶位；放開右且seq5→idle1 */
  /* 水平移動無慣性、空中同速；撞牆移動前單點探針左(x-28,y-16)右(x+28,y-16)只認ATR2(0x408b00/0x408b5d)；
     左右同按先左後右淨位移0朝右 */
  if(input.left){p.dir=-1;
    if(p.seq<4||p.seq===5)setSeq(p,4); else p.seq&=~1;
    if(playerAttr(p,p.x-28,p.y-16)!==2){ p.x-=p.sp; p.vx=-p.sp; }
  }else if(p.seq===4)setSeq(p,0,0,true);
  if(input.right){p.dir=1;
    if(p.seq<5)setSeq(p,5); else p.seq|=1;
    if(playerAttr(p,p.x+28,p.y-16)!==2){ p.x+=p.sp; p.vx=(input.left?0:p.sp); }
  }else if(p.seq===5)setSeq(p,1,0,true);
  if(p.x>676)p.x=20; else if(p.x<-36)p.x=676; // 側邊空洞wrap margin8(0x41d710)：右出界中心20、左出界中心676
  if(input.jump&&p.onGround&&p.seq<6){ // 按住跳落地自動再跳；seq>=6不可起跳(0x408bb1)
    p.jumpIdx=0; p.onGround=false; setSeq(p,6+(p.seq&1)); sfx('b103'); }
  // 可變跳高：放開跳鍵且 idx7..11 → idx=17、幀索引=7（0x408c74/0x408ca3）
  if(!input.jump&&p.jumpIdx>=7&&p.jumpIdx<=11){ p.jumpIdx=17; p.frameIdx=7; }
  playerVertical(p);
  if(p.vx!==0&&p.onGround)p.anim++;
  /* 長待機：完全無輸入計數+0x14，>299且seq0/1→seq2/3(0x4094de)；有輸入歸零 */
  if(input.left||input.right||input.jump||input.bubble)p.idleCtr=0; // 下鍵僅小遊戲遮罩，主玩法無蹲下(0x423358)
  else if(p.seq!==4&&p.seq!==5){ if(++p.idleCtr>299&&(p.seq===0||p.seq===1)){ setSeq(p,p.seq+2); p.idleCtr=0; } } // 無輸入且seq≠4/5遞增、>299且idle轉長待機(0x4094c0)
  // 吐泡計數器+latch(0x408e77)：每幀+1，未按清latch；按住ctr>20或未latch且ctr>15才吐
  // (本地門檻20/15→點按間隔16幀、按住連發21幀；level採樣，短按遺失與原版一致)
  p.shootCtr++;
  if(!input.bubble)p.shootLatch=false;
  else if(G.phase==='play'&&(p.shootCtr>p.cdHold||(!p.shootLatch&&p.shootCtr>p.cdTap))){
    shootBubble(p); p.shootCtr=0; p.shootLatch=true;
  }
  for(const it of G.items){
    if(it.taken||it.letter>=0)continue; // 字母走戳泡碰撞、在敵/投射物判定之後（見下）
    { const [iw,ih]=spriteSize('trs',it.frame); // 道具框=目前精靈全尺寸，大食物144x144(0x409d39)
      if(boxOverlap(playerBox(p),{x1:it.x-24,y1:it.y-ih,x2:it.x-24+iw,y2:it.y}))collectItem(it,p); }
  }
  if(G.phase==='play'){
    const pb=playerBox(p); // 玩家hitbox表0x476580依目前幀（走幀高48、長待機寬+28）
    let hurtConsumed=false; // 受傷/護盾命中即結束本次碰撞判定（原版return 0x40a632/0x40a661）
    for(const e of G.enemies){
      if(e.boss&&level().stage<=3){ // BOSS1-3接觸(0x40a25a)：trapped旗標才戳破，否則傷玩家（含drop/hurt）
        if(e.state==='dying'||e.state==='gone')continue;
        const st=level().stage;
        if(e.state==='trapped'){
          const box=st===3?partBox(e,e.parts[9]):enemyBox(e); // B3尾框
          if(boxOverlap(pb,box)){
            if(st===2&&e.trapT>=300){ if(p.inv<=0)hurtConsumed=hurtPlayer(p,false); } // B2 timer300清+0x54不可戳(0x40ee73)
            else popBossTrapped(e,p);
          }
          continue;
        }
        const hit=st===3?e.parts.some(pt=>boxOverlap(pb,partBox(e,pt))):boxOverlap(pb,enemyBox(e));
        if(hit&&p.inv<=0)hurtConsumed=hurtPlayer(p,false);
        continue;
      }
      if(e.boss&&e.state==='trapped'){ // 困泡BOSS須玩家戳破才死亡(0x40a32b設狀態6)
        if(boxOverlap(pb,enemyBox(e))){
          if(level().stage===4&&e.trapT>=300){ if(p.inv<=0)hurtConsumed=hurtPlayer(p,false); } // B4計時300後+0x54=0不可戳、接觸傷玩家(0x412760)
          else popBossTrapped(e,p);
        }
        continue;
      }
      if(e.state==='trapped'){ // 戳破困敵：玩家hitbox對敵人hitbox(0x40a31d)，敵人本幀尚未移動
        if(e.bubble&&boxOverlap(pb,enemyBox(e)))popTrapped(e.bubble,p);
        continue;
      }
      if(e.shadow&&(e.harmless||e.state==='gone'))continue; // 跟隨影子零框無害（投射物清單0x40b17a）；gone=原版刪除旗標+0x2c已設（牆柱計數130於0x413bd5自刪），物件已離清單不可再判定，否則過期牆柱隱形致命
      if(e.shadow){ if(boxOverlap(pb,enemyBox(e))&&p.inv<=0){ hurtConsumed=hurtPlayer(p,false);
          if(p.dead>0)e.state='gone'; } // 投射物致死刪除、護盾不刪(0x40b331)
        if(hurtConsumed)break; else continue; }
      if(e.boss&&level().stage===5&&e.bossState==='teleport')continue; // B5 teleport接觸跳過(0x40a282)
      if(e.state!=='walk'&&e.state!=='attack'&&e.state!=='drop')continue; // drop期間照傷玩家(0x40a25a)
      if(boxOverlap(pb,enemyBox(e))){ if(p.inv<=0)hurtConsumed=hurtPlayer(p,false); }
      else if(e.parts)for(const pt of e.parts){ // BOSS3節段/BOSS6部位亦為敵人物件；+0x4c僅繪製跳過碰撞仍在
        if(boxOverlap(pb,pt.box||{x1:pt.x-(pt.w||80)/2,y1:pt.y-(pt.h||64),x2:pt.x+(pt.w||80)/2,y2:pt.y})){ if(p.inv<=0)hurtConsumed=hurtPlayer(p,false); break; } }
      if(hurtConsumed)break;
    }
    if(!hurtConsumed)for(const s of G.shots){ if(s.hidden)continue; // leaf延遲期原版照傷玩家(0x40b17a無豁免)
      let sb=null;
      if(s.bloneRain||s.bloneTraj!==undefined){ // BLONE投射物框0x48a5e0：幀0-3[4,4,20,20]、4-7[4,4,28,28]（x=中心=左緣+16）
        const b=bloneFrame(s)<4?[4,4,20,20]:[4,4,28,28],left=s.x-16;
        sb={x1:left+b[0],y1:s.y-b[3],x2:left+b[2],y2:s.y-b[1]};
      }else sb=shotBox(s); // 投射物框表0x487de0（0x40b1aa）
      if(sb&&boxOverlap(pb,sb)&&p.inv<=0){
        hurtConsumed=hurtPlayer(p,false);
        if(p.dead>0)s.dead=true; // 僅玩家死亡時刪投射物，護盾命中不刪(0x40b331)
        if(hurtConsumed)break;
      }    }
    if(!hurtConsumed&&G.dead&&G.dead.state==='chase'&&p.inv<=0){ // 死神type0幀7-10框[8,8,64,48]、圖72x56
      const d=G.dead;
      if(boxOverlap(pb,{x1:d.x-28,y1:d.y-48,x2:d.x+28,y2:d.y-8})){ hurtConsumed=hurtPlayer(p,false); }
      // 死神殺玩家不刪除：刪除旗標被其update開頭清除(0x40b2f0設旗標/0x42152d清旗標)，續追可再殺、音樂至退場才還原
    }
    if(!hurtConsumed)checkPlayerBubbles(p); // 原版戳泡/站泡在玩家碰撞內、泡本幀尚未移動(0x40aee2)
    if(!hurtConsumed)for(const it of G.items){ // EXTEND字母：有效寬中心±8、同幀碰敵先受傷不拾取(0x40b01d)
      if(it.taken||it.letter<0)continue;
      if(boxOverlap(pb,{x1:it.x-8,y1:it.y-48,x2:it.x+8,y2:it.y}))collectItem(it,p);
    }
  }
  if(p.scoreAccum>=10000){ p.scoreAccum-=10000; // 1UP每幀至多結算一次、滿9仍扣並播b46(0x408882)
    if(p.lives<9)p.lives++;
    G.floats.push({x:p.x,y:p.y-90,text:'1UP!',t:80,color:'#ffd94d'}); sfx('b46'); }
  if(p.dead===0)advancePlayerAnim(p);
}
function hurtPlayer(p,throughInv){ // 回傳true=命中已消費（護盾/死亡），碰撞判定結束
  if(p.dead>0||p.gone||p.introBubble)return false;
  if(!throughInv&&p.inv>0)return false;
  if(p.shield>0){ p.shield--; p.inv=75; // 無敵計時設5、75幀後可再傷(0x40a632)
    G.floats.push({x:p.x,y:p.y-72,text:'SHIELD!',t:45,color:'#7CFC00'}); return true; }
  p.dead=1; p.deadT=0; p.vy=-10; setSeq(p,12); sfx('b147');
  return true;
}
const DEATH_UP=[18,17,16,15,14,13,12,11,10,9,9,8,8,7,6,5,4,4,3,3]; // 表0x4764f0
function updatePlayerDeath(p){
  setBubSp(p.char,CHAR[p.char].bub); // 死亡動畫每幀重置泡速(0x4099f4)，同角色另一人立即降速、期間拾取被覆寫
  const t=p.deadT++;
  if(t<20){ p.y-=DEATH_UP[t]; if(p.y<0){ p.y=0; p.deadT=21; } } // y<0 clamp至0、計時20(0x409a23)
  else if(t<40)p.y+=DEATH_UP[39-t];
  else p.y+=18+(t-39);
  p.anim++; advancePlayerAnim(p);
  if(p.y-56<480)return;
  p.gone=true; p.dead=0; p.respawnT=0; // 物件刪除，respawn counter20→0後扣命重生（0x424b40）
}
function updateRespawn(p){
  if(++p.respawnT<20)return; // 刪除同幀counter20->19起算，結算幀與原版一致(0x424b40)
  if(p.lives<=0){ p.respawnT=0; if(G.players.every(q=>q.lives<=0))startGameOver(); return; }
  p.lives--;
  if(p.lives>0){
    resetPlayerStats(p);
    placePlayer(p,'idle',level().stage,level().level); // idle重生、無入場泡、武器護盾重置
    G.levelT=0; G.hurry=false; G.hurryFlag=0;
    for(const e of G.enemies)e.hurry=false; // 重生旗標2還原敵速
    if(G.dead&&G.dead.state!=='exit'){G.dead.state='exit';G.dead.exitT=0;}
    // 武器瓶由spawner旗標重置後於固定座標補生(0x43f435)，無中心補償
  }else{
    p.respawnT=0;
    if(G.players.every(q=>q.lives<=0))startGameOver();
  }
}
function shootBubble(p){
  if(p.seq!==8&&p.seq!==9){ p.saveSeq=p.seq; p.saveFrame=p.frameIdx; }
  setSeq(p,8+(p.seq&1));
  /* 貼牆生成：探針x±34未碰牆但生成點x+58入牆時泡即破，為原版行為（B14，保留） */
  const bx=p.dir>0?(isWall(p.x+34,p.y-16)?p.x-4:p.x+58):(isWall(p.x-34,p.y-16)?p.x:p.x-34); // 右貼牆泡左緣=玩家左緣、中心p.x-4(0x4090e0)
  const spd=BUBSP[p.char]+(p.dir<0?1:0);
  G.bubbles.push({x:bx,y:p.y-40,vx:p.dir*spd,fly:17,life:540,enemy:null,weapon:p.weapon,owner:p,anim:0,dead:false,popT:0,dir:p.dir,justSpawned:true,rectSnap:null}); // 新生泡rect清零當幀戳不到(ctor 0x41d160)
  sfx('b162');
}

/* ---------- 泡泡 ---------- */
function driftStep(o,speed,probeDy){
  const c=cellAt(o.x,o.y+(probeDy||0));
  if(c===3)o.x-=speed; else if(c===4)o.x+=speed;
  else if(c===5)o.y+=speed; else o.y-=speed;
  if(o.letter>=0){ // EXTEND字母margin(4,4,4,4)(0x48ac60)、48x48底緣錨點：左>644→中心-28、右<-4→中心668、頂>484→底-4、底<-4→底532
    if(o.x-24>644)o.x=-28; else if(o.x+24<-4)o.x=668;
    if(o.y-48>484)o.y=-4; else if(o.y<-4)o.y=532;
    return;
  }
  const m=o.periodic?4:0; // 週期武器泡margin(4,4,4,4)(0x48ac60)，玩家泡margin0(0x493ba8 BSS全零)
  if(o.x>664+m)o.x=-24-m; else if(o.x<-24-m)o.x=664+m; // 通用繪製wrap(0x41d710)
  if(o.y>504+m)o.y=-24-m; else if(o.y<-24-m)o.y=504+m;
}
/* 飛行泡牆探針=GetAttr mode5/6(0x41dbf0)：畫面內查(左/右緣,底-16)格(0x41dd2e/0x41dd47)；
   非玩家邊界(0x41dc84)：右緣>=639且左緣<635回格(左緣,底邊)(0x41de3a)、左緣>=635回1；
   左緣<=0且右緣>5回格(右緣,底邊)(0x41de65)、右緣<=5回1。空洞邊欄非2故泡可穿出，
   再由通用繪製wrap(0x41d710)回繞對側，飛行計數不重置、回繞後仍可困敵(0x41ae07)。 */
function bubbleFlyAttr(b){
  const left=b.x-24,right=b.x+24,bottom=b.y+24;
  if(right>=639)return left<635?cellAt(left,bottom):1;
  if(left<=0)return right>5?cellAt(right,bottom):1;
  return cellAt(b.vx<0?left:right,bottom-16);
}
/* 玩家-空泡判定(0x40aee2)：按跳下落時完整矩形56x56對泡48x48站泡彈跳/戳破；
   否則玩家hitbox(±20x40)對縮小泡左右shrink(淺重疊16/深2)戳破+10。
   新生成泡當幀rect未生效故跳過（左射泡移動一步後恰與hitbox相切不戳破）。 */
function bubbleRect(b){ // 物件rect依目前幀尺寸、左/底錨點（0x41d2d6）：飛行幀24/32/40成長、成熟48、PON64
  let key,fr;
  if(b.weapon){ key='atbubble';
    fr=b.popT>0?12:b.fly>0?13+CHAR_IDX[b.owner?b.owner.char:'green']*3+[0,1,1,1,2,2,2,2,2,2,2][Math.min(10,Math.floor(b.anim/3))]
      :(b.weapon-1)*2+(Math.floor(b.anim/6)%2);
  }else{ key='bubble_'+(b.owner?b.owner.char:'green'); fr=bubbleFrame(b); }
  const [w,h]=spriteSize(key,fr);
  return{x1:b.x-24,y1:b.y+24-h,x2:b.x-24+w,y2:b.y+24};
}
function checkPlayerBubbles(p){
  if(p.dead>0||p.gone||p.introBubble)return;
  const inp=playerInput(p.idx);
  for(const b of G.bubbles){ // 原版逐泡判定不中斷，彈跳後狀態轉上升、後續泡改走一般戳破(0x40b155)
    if(b.dead||b.popT>0||b.enemy||!b.rectSnap)continue; // 新生泡零rect當幀戳不到
    const falling=p.jumpIdx<0&&(p.fallIdx>=0||p.termFall)&&!p.onGround;
    const br=b.rectSnap; // 泡上一步rect(0x40aee2)
    const pr=p.rectSnap||(()=>{ const [pw,ph]=spriteSize('player_'+p.char,playerFrame(p));
      return{x1:p.x-28,y1:p.y-ph,x2:p.x-28+pw,y2:p.y}; })(); // 玩家移動前全框rect(0x40af66/0x40b084)
    const full=boxOverlap(pr,br);
    if(inp.jump&&falling&&full){
      if((p.y>=0&&p.y<480&&p.y-br.y1>12)||br.x2-pr.x1<=4||pr.x2-br.x1<=4){ addScore(10,p); // 戳破+10，y須在[0,480)、水平重疊須>4才彈(0x40af82)
        G.floats.push({x:b.x,y:b.y-34,text:'+10',t:35,color:'#bfe3ff'});
        if(b.weapon){b.burstDir=-p.dir;b.burstAbove=p.y<b.y;burstWeapon(b);}else b.popT=4; } // 朝右戳破武器向左、朝左向右(0x40af29)；站泡分支不戳破
      else{ p.jumpIdx=0; p.fallIdx=-1; p.onGround=false; p.y=br.y1-1; p.frameIdx=0; p.animCtr=0; } // 彈跳不改seq(0x40afd9)，落下吐泡seq8/9續行至還原
    }else{
      const shallow=(br.y2-pr.y1<18)||(pr.y2-br.y1<18);
      const shrink=shallow?16:2;
      if(boxOverlap(pr,{x1:br.x1+shrink,y1:br.y1,x2:br.x2-shrink,y2:br.y2})){ // 精靈全框對縮小泡rect(0x40b084)
        addScore(10,p);
        G.floats.push({x:b.x,y:b.y-34,text:'+10',t:35,color:'#bfe3ff'});
        if(b.weapon){b.burstDir=-p.dir;b.burstAbove=p.y<b.y;burstWeapon(b);}else b.popT=4; }
    }
  }
}
/* 困敵一次更新(0x41c517)：計時+1、依ATR流道漂移2px；物件間隔2(0x41c3a2)故隔幀執行 */
function trapStep(b){
  const e=b.enemy; if(!e)return;
  e.trapT++;
  driftStep(b,2,-24);
  e.x=b.x; e.y=b.y+e.h/2;
  if(b.x>=659||b.x<=-19){ // 困敵漂出側邊刪除（GetAttr 0x41dc84左緣>=635/右緣<=5，泡中心換算）
    b.enemy=null; b.dead=true; e.bubble=null; e.state='gone'; e.landed=true; return;
  }
  if(e.trapT>250){
    if(e.type!=='WIZARD')G.escapedFlag=true; // WIZARD掙脫不設旗標(0x458853)
    e.state='walk'; e.angry=false; e.bubble=null; e.modeT=0; e.anim=0; // 掙脫animCtr歸零
    const randDir=['CHILO','SCORPION','TREEMAN'].includes(e.type); // PINCER掙脫方向保留不隨機(0x42e794)
    if(randDir)e.dir=Math.random()<.5?-1:1;
    else if(e.type==='CHAMAN')e.dir=1; // CHAMAN掙脫向右(0x41e6a0)
    else if(e.type==='BAT')e.dir=e.trapParity?1:-1; // BAT掙脫seq=2+奇偶，面向依奇偶(0x4060c7)
    else if(e.type!=='FIREMON'&&e.type!=='PINCER')e.dir=-1; // 多數向左；FIREMON/PINCER保留面向
    if(['BKMAN','MASKMAN','DRAGON','MAGICER1','MAGICER2'].includes(e.type))e.shootT=0; // 五型掙脫重置射擊計時(0x407484/0x42cd73/0x422078/0x42a9d9/0x42bb88)，門檻不重擲
    if(e.type==='TREEMAN')e.pauseT=0; // TREEMAN掙脫重置pause計時(0x45674a)，門檻不重擲
    e.mode=e.type==='BUTFLY'?'pause':e.type==='BLONE'?'idle':e.type==='BAT'?'wander':'walk';
    if(e.type==='BUTFLY')e.modeT=36; // 停頓後翻向右
    if(e.type==='GHOST')e.trajIdx=0; // TURTLE不歸零
    if(e.type==='BAT'){e.chaseT=40;e.batTarget=null;} // 遊蕩計數40，timer不重置
    if(e.type==='BLONE'){e.bloneLock=null;} // BLONE掙脫timer不重置（被困期間續增）
    if(e.type==='FIREMON'){e.targetX=50+rand(486)+e.sw/2;e.targetY=50+rand(366);}
    e.falling=!FLYING[e.type]&&e.type!=='TURTLE'&&e.type!=='FIREMON';
    e.onGround=false; e.y=b.y+e.h/2;
    b.enemy=null; b.dead=true; // 掙脫原版不播PON，直接切回活動seq
  }
}
function updateBubbles(){ // 泡泡update無freeze檢查、凍結中照常（困敵續行）
  for(const b of G.bubbles){
    if(b.dead)continue;
    b.rectSnap=bubbleRect(b); // draw設rect、update移動不刷新：戳泡讀上一步位置(0x41d270)
    b.anim++;
    if(b.popT>0){ if(--b.popT<=0)b.dead=true; continue; }
    const wasFly=b.fly>0;
    b.justSpawned=false;
    if(b.fly>0){
      b.x+=b.vx;
      if(bubbleFlyAttr(b)===2){
        b.x-=b.vx+(b.vx<0?1:0); // 左射額外1px不回退(0x41adaf)
        if(b.fly>=17){ if(b.weapon){b.burstDir=(b.x-24>=40)?-1:1;burstWeapon(b);}else b.popT=2; continue; } // 貼牆burst：泡左緣>=40向左、否則向右(0x455e4a)；撞牆pop共2幀(0x41ade2)
        b.fly=0; b.life=540; b.anim=0; // 漂移分段300+140+80+20；飛行→成熟frame/anim歸零(0x41ae1f)
        continue; // 撞牆當幀不做碰撞判定(0x41ad87 return)
      }else{ b.fly--; if(b.fly===0){ b.life=540; b.anim=0; } // 計數歸零轉成熟anim歸零
        // 飛行中通用繪製wrap(0x41d710，margin0)：依目前幀寬高四向；
        // 原版先畫後更新、wrap在次幀繪製，HTML update-then-draw同幀回繞，軌跡等價差一幀呈現
        { const br=bubbleRect(b),bw=br.x2-br.x1,bh=br.y2-br.y1;
          if(br.x1>640)b.x=24-bw; else if(br.x2<0)b.x=664;
          if(br.y1>480)b.y=-24; else if(br.y2<0)b.y=456+bh; }
      }
    }else if(b.enemy){ /* 漂移於困敵段隔幀執行 */ }
    else if(b.weapon&&b.y+24>=480)b.y-=3; // 成熟武器泡底緣>=480上升(0x455ea9，恰480亦上升)
    else{ driftStep(b,3); } // 頂部無探針/clamp：上升穿出、driftStep wrap繞底重入(0x41d710)
    if(!b.weapon&&!b.enemy&&!wasFly&&--b.life<=0){ b.popT=4; continue; } // 武器泡成熟無壽命/頂牆判定(0x455db0)，僅玩家戳破或貼牆burst
    if(!b.weapon&&!b.enemy&&b.popT===0&&wasFly){ // 困敵判定僅飛行段呼叫(0x41ae07)，漂移泡不困敵；ATBUBBLE無敵人碰撞
      const bb=bubbleRect(b); // 泡rect依飛行幀尺寸24/32/40/48（0x41afc0）
      for(const e of G.enemies){
        if(e.boss)continue; // 泡體一律穿過BOSS(0x41afc0跳過+0x198)，武器泡亦然
        if(e.shadow)continue; // 影子在投射物清單，泡判定只掃敵人清單(0x41afc0)
        if(e.state==='trapped'||e.state==='gone')continue; // 原版僅跳過已困(+0x54)與BOSS，drop/死亡中亦可困(0x41aff1)
        const hit=boxOverlap(bb,enemyBox(e));
        if(hit){
          const wasDying=e.state==='dying'; // death seq6偶，死亡中被困一律一般trapped
          e.state='trapped'; e.bubble=b; e.trapT=0; e.atkT=0; e.spin=0; e.trapAlt=!wasDying&&!!e.trapParity; b.enemy=e; b.fly=0; // 變體=進入前seq奇偶(oldSeq&1)，非dir
          e.x=b.x; e.y=b.y+e.h/2; trapStep(b); b.trapTick=false; // 被困當幀敵人即第一次更新(0x41c380)，其後隔幀
          break; // 困敵當下原版無聲(0x41afc0)
        }
      }
    }else if(b.enemy){
      const e=b.enemy;
      if(b.trapTick)trapStep(b); // 間隔2：平均漂移1px/幀、計時以次更新計
      b.trapTick=!b.trapTick;
      if(b.enemy){ e.x=b.x; e.y=b.y+e.h/2; }
    }
  }
  G.bubbles=G.bubbles.filter(b=>!b.dead);
}
const ATW_TRAJ5=[[0,-1],[2,-7],[1,-7],[3,-7],[2,-7],[3,-7],[2,-7],[4,-7],[4,-7],[4,-7],[6,-7],[7,-6],[7,-3],[7,-3],[7,-1],[7,-1],[7,1],[7,1],[7,3],[7,3],[7,6],[6,7],[4,7],[2,7],[1,7],[-1,7],[-2,7],[-4,7],[-6,7],[-7,6],[-7,3],[-7,3],[-7,1],[-7,1],[-7,-1],[-7,-1],[-7,-3],[-7,-3],[-7,-6],[-6,-7],[-4,-7],[-2,-7],[-1,-7]]; // ATWEAPON type5表0x477f98週期43
const ATW_TRAJ6=[[0,1],[7,3],[7,2],[7,2],[7,3],[7,3],[7,3],[7,4],[7,6],[6,7],[2,7],[-1,7],[-4,7],[-7,7],[-7,5],[-7,4],[-7,4],[-7,3],[-7,2],[-7,2],[-7,2],[-7,2],[-7,2],[-7,3],[-7,3],[-7,4],[-7,4],[-7,6],[-6,7],[-1,7],[1,7],[5,7],[7,7],[7,5],[7,4],[7,3],[7,3],[7,2],[7,3],[7,2]]; // type6表0x477ff0週期40
/* ATBUBBLE state6 burst(0x455f1d)→ATWEAPON ctor(0x41b130)：方向來自玩家戳破朝向/貼牆符號，非射擊方向。
   weapon2位置依attr調整(0x455f3c) */
function burstWeapon(b){
  if(b.popT>0||b.dead)return;
  b.popT=1; weaponSfx(b.weapon);
  const dir=b.burstDir||b.dir||1, type=b.weapon;
  const vx=(type===2||type===3)?dir*8:dir*4; // ctor正規化type2/3為±8，其餘±4、vy=4
  let sx=b.x-4, sy=b.y; // spawn中心(b.x-4,b.y)：左緣=泡左緣+4、底緣=泡底-8(0x45611e)
  if(type===2){ // weapon2位置調整(0x455f3c)：spawn左緣=泡左緣、底緣=泡底，不加偏移
    let left=b.x-24, bottom=b.y+24;
    const attr12=v=>v===1||v===2;
    if(dir>0){ if(attr12(cellAt(left-1,bottom)))left+=16; } // GetAttr(1)
    else if(attr12(cellAt(left+48,bottom)))left-=16; // GetAttr(3)
    if(b.burstAbove&&attr12(cellAt(left+24,bottom-24)))bottom-=60; // GetAttr(7)+上方旗標
    if(!b.burstAbove&&attr12(cellAt(left+24,bottom)))bottom+=24; // GetAttr(8)
    sx=left+16; sy=bottom-16;
  }
  G.fx.push({kind:'atweapon',type:type,x:sx,y:sy,vx:vx,vy:4,dir:dir,
    t:0,life:400,gen:4,owner:b.owner}); // 年齡>=400刪除(0x41b5e0)；gen=params[0]初值4
}
/* 命中部位索引：0=本體、1..=parts（BOSS6多部位hurt flag各自獨立0x415b18）；無命中-1。
   tailOnly=BOSS3 ATWEAPON僅尾可傷（保留既有）；MAGIC任一節段皆命中 */
function bossHitPart(e,fb,tailOnly){
  const st=level().stage;
  if(e.boss&&st===3&&tailOnly){ // 原版逐一掃10物件、第一命中者設flag(0x41c020)：命中節段傷害遺失且武器照刪；trapped期間節段x=-10000僅尾可命中
    for(const pt of e.parts){ if(e.trappedFlag&&pt.idx!==9)continue;
      if(boxOverlap(fb,partBox(e,pt)))return pt.idx===9?0:-2; }
    return -1;
  }
  if(boxOverlap(fb,enemyBox(e)))return 0;
  if(e.parts)for(let i=0;i<e.parts.length;i++){ const pt=e.parts[i]; // +0x4c僅繪製跳過，碰撞未檢查(0x41c020)
    const bx=(e.boss&&st===3)?partBox(e,pt):(pt.box||{x1:pt.x-36,y1:pt.y-72,x2:pt.x+36,y2:pt.y});
    if(boxOverlap(fb,bx))return i+1; }
  return -1;
}
function trapEnemyFx(e,x,y){ // 名稱沿用：ATWEAPON(0x41c020)/MAGIC(0x41f3a0)命中一般敵直接state6死亡，非困住
  killEnemy(e);
}
function updateFx(){ // ATWEAPON/MAGIC/CLOUD update無freeze檢查、凍結中照常
  for(const f of G.fx){
    f.t++;
    if(f.kind==='atweapon'){ // ATWEAPON update(0x41b5b0)：年齡>=400刪除但當幀仍判定（life機制等價）
      const age=f.t;
      if(f.type===1){ if(cellAt(f.x,f.y+16)===1)f.y=Math.floor((f.y+16)/16)*16-16; else f.y+=f.vy; } // GetAttr(8)查中心/底緣平台對齊(0x41b601)
      else if(f.type===2){ // vx±8、牆反彈、平台上才延伸、無平台y+=8
        f.x+=f.vx;
        if(isWall(f.x+Math.sign(f.vx)*16,f.y-16)){f.x-=f.vx;f.vx*=-1;}
        if(cellAt(f.x,f.y+16)===1){ f.y=Math.floor((f.y+16)/16)*16-16;
          if(f.gen<7&&age>=4){ const g=f.gen; f.gen=7; // 延伸子體(0x41b692)：父體age改3*oldGen-17、子體age0
            weaponSfx(2); // 延伸子體ctor每世代各播B114(0x41b75c)
            G.fx.push({kind:'atweapon',type:2,x:f.x-Math.sign(f.vx)*24,y:f.y,vx:f.vx,vy:8,
              dir:Math.sign(f.vx),t:0,life:400,gen:g+1,owner:f.owner});
            f.t=3*g-17; f.life=400-f.t; } }
        else f.y+=8;
        if(f.y-16>=480||age===200)f.life=0; // 頂緣y-h>=480刪(0x41bc35)
      }
      else if(f.type===3){ f.x+=f.vx; if(f.x+16<=0||f.x>=656)f.life=0; } // 純水平出界刪
      else if(f.type===4){ f.x+=f.vx; f.y-=f.vy; if(f.y+16<=0||f.x>=656||f.x<=-16)f.life=0; } // 底緣<=0刪(0x41bca1)
      else if(f.type===5){ const q=ATW_TRAJ5[((age%43)+43)%43]; f.x+=f.dir*q[0]; f.y+=q[1];
        if(f.y+16<=0||f.x<=-16||f.x>=656)f.life=0; } // 底緣<=0刪(0x41bd5a)
      else{ const q=ATW_TRAJ6[((age%40)+40)%40]; f.x+=q[0]; f.y+=q[1]; if(f.y-16>=480)f.life=0; } // 頂緣>=480刪(0x41bdc2)；dx照表、vx忽略
      const fb={x1:f.x-16,y1:f.y-16,x2:f.x+16,y2:f.y+16}; // ATWEAPON精靈32x32命中框(0x41c020)
      for(const e of G.enemies){ // 命中(0x41c020)只處理第一個；影子/lights在投射物清單不命中
        if(e.shadow||e.state==='gone')continue; // 不查狀態：可殺困敵/重殺dying(0x41c020)
        const part=bossHitPart(e,fb,true);
        if(part===-1)continue;
        if(e.boss&&part>=0){ if(!e.hurtParts.includes(part))e.hurtParts.push(part); e.hitFlag=true; e.hurtFlag=true; } // 只設hurt flag，次幀BOSS update依門檻扣血、失敗遺失；st1-5各自消費hitFlag/hurtFlag
        else if(e.boss){ /* BOSS3節段命中(part=-2)：flag設在節段物件、尾不消費，傷害遺失且武器照刪(0x41c020)；不可killEnemy */ }
        else killEnemy(e); // 一般敵直接state6死亡
        if(f.type>=3||(f.type===1&&level().level===12))f.life=0; // type3-6命中刪、type1僅6-12刪、type2穿透永不因命中刪
        break;
      }
    }else if(f.kind==='magic'){ // MAGIC x=左緣,y=底緣；命中框全精靈rect(0x41f3a0)，雨96x96/type0 24x24
      const sz=f.type?96:24, nx=f.x+f.vx, ny=f.y+f.vy;
      if(f.type===0){ // 反彈探針：右緣/左緣-1查牆、中心查平台(0x41f274/0x41f2b6)
        if(cellAt(f.vx>0?nx+24:nx-1,f.y)===2)f.vx*=-1; else f.x=nx; // x探針查底緣(0x41f274)
        if(cellAt(f.x+12,ny-12)===1)f.vy*=-1; else f.y=ny; // y探針查中心高(0x41f2b6)
      }else{ f.x=nx; f.y=ny; }
      const fb={x1:f.x,y1:f.y-sz,x2:f.x+sz,y2:f.y};
      for(const e of G.enemies){ // MAGIC命中不查boss/trapped flag，直接state6一擊殺（含trapped BOSS）
        if(e.shadow||e.state==='gone')continue; // 不查狀態、dying亦重殺(0x41f3a0)；影子在投射物清單不命中
        if(e.boss&&level().stage===3&&e.parts){ // MAGIC掃全部物件不中斷(0x41f3a0)：重疊節段皆state6、全域death、死亡節段各生7件食物(0x410e15)；trapped期間節段x=-10000僅尾可命中
          const hit=e.parts.filter(q=>(!e.trappedFlag||q.idx===9)&&boxOverlap(fb,partBox(e,q)));
          if(hit.length){ if(hit.some(q=>q.idx===9))killEnemy(e,f.x);
            else{ const pt=hit[0]; e.state='dying'; e.spin=0; e.anim=0; e.magicSeg=pt.idx; e.noBossFood=false;
              e.magicFoodSets=hit.length; // 多節段重疊各生一組食物（單體模型近似位置）
              e.x=pt.lx+80; e.y=pt.y; e.deadDir=f.x<=pt.lx?1:-1; e.foodDropped=false; } }
          continue;
        }
        if(bossHitPart(e,fb,false)>=0)killEnemy(e,f.x);
      }
      if(f.x<=0||f.y-sz>=480||f.t>=1000)f.life=0; // 消失條件(0x41f315)
    }else if(f.kind==='cloud'){ // ATCLOUD計數器0x494304：初始段每幀+1，==60全敵死亡(0x42a0e0)，==130自刪
      if(f.initial&&f.t>1){ G.cloudCounter=(G.cloudCounter||0)+1;
        if(G.cloudCounter===60){ for(const e of G.enemies)if(!e.shadow&&e.state!=='gone')killEnemy(e,null,true); } // 含BOSS/trapped/dying，直接設state6不重置spin/deadDir(0x42a0e0)
        if(G.cloudCounter===130){ f.life=0; G.cloudFlag=false; } }
      if(f.state===0){ f.x+=f.vx;
        if(cellAt(f.x,f.y-16)===2||f.x<24||f.x>616){f.state=1;f.t=0;} }
      else if(f.state===1){ if(f.t>=30)f.life=0; }
      else if(f.t>=900)f.life=0; // 原版殘段不刪除bug，900幀清理防累積（補償，計數器語意照抄）
    }
    if(--f.life<=0)f.dead=true;
  }
  G.fx=G.fx.filter(f=>!f.dead);
}
function popTrapped(b,p){
  const e=b.enemy; if(!e)return;
  b.enemy=null; b.dead=true; sfx('b109'); // 戳破困敵(0x40a386)，原版無PON、敵人直接death seq
  // 連鎖：每玩家獨立、首戳起固定30幀窗(0x40a3f7)，後續戳破不刷新
  if(p.chainTimer<=30)p.chain++; else p.chainTimer=0;
  if(p.chain===0&&rand(10)===1){ // 無連鎖額外2食物(0x40a41e逐件分布)
    rainItem(rand(30),8+rand(4),100+rand(300),-rand(110),50+rand(500));
    rainItem(rand(30),4+rand(4),150+rand(300),-rand(64),250+rand(300)); }
  killEnemy(e); // 戳敵本身不加分，分數來自食物
}
const DEAD_DX=[0,0,1,3,4,4,7,7,5,4,7,7,10,9,10,10,7,7,7,7,7,7,7,7,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,7,7,7,7,7,7,7,7,7,7,7,7,6,4,6,4,6,4,6,4,3,1,1,4];
const DEAD_DY=[-1,-15,-15,-15,-13,-13,-13,-13,-13,-13,-13,-13,-10,-8,-8,-7,-3,-2,-3,-2,-3,-2,-3,-2,-1,0,-1,0,-1,0,0,0,0,1,0,1,1,1,1,1,3,3,4,4,3,3,4,4,6,6,8,8,8,10,10,10,8,10,10,10,13,13,15,4];
function killEnemy(e,srcLeft,keepDeath){ // keepDeath=ATCLOUD(0x42a0e0)：保留死亡index(spin)/方向(deadDir)原值
  if(e.bubble){e.bubble.enemy=null;e.bubble.dead=true;e.bubble=null;}
  e.diedFromTrap=e.state==='trapped';
  e.state='dying'; if(!keepDeath)e.spin=0; e.hurtParts=[]; if(e.boss)e.anim=0; // death frameIdx/timer/index歸零(0x40a3c8)，cloud不歸零spin
  if(e.boss&&level().stage===3&&e.parts&&e.parts[9]){ const t=e.parts[9]; e.x=t.lx+80; e.y=t.y; } // B3死亡本體=尾
  if(keepDeath){ if(e.deadDir==null)e.deadDir=targetPlayer(e).x<e.x?1:-1; } // 方向保留原值；未曾死亡者無原值，依最近玩家定方向防NaN（推定）
  else if(e.boss){ const half={1:108,2:112,3:80,4:112,5:84,6:64,7:102}[level().stage]||e.sw/2;
    const sl=srcLeft!=null?srcLeft:(nearestPlayerLeft(e.x-half,e.y)||{x:e.x}).x-28;
    e.deadDir=sl<=e.x-half?1:-1; } // 玩家/MAGIC左緣vs BOSS左緣、相等向右(0x40a3cf)
  else e.deadDir=srcLeft!=null?(srcLeft<=e.x-(e.sw||56)/2?1:-1):(targetPlayer(e).x<e.x?1:-1); // MAGIC左緣定方向(0x41f46d)，其餘向遠離玩家彈飛
  e.foodDropped=false;
  if(e.boss&&level().stage===6)e.parts=[]; // BOSS6 part>0立即刪；B7僅orbit lights依death flag刪、已釋放續存(0x4190c0)；B3 parts保留
}
function bossVulnerable(e){ const st=level().stage;
  if(e.state==='dying'||e.state==='trapped'||e.state==='gone'||e.hp<=0)return false;
  if(st===1)return (e.bs<=5||e.bs===10||e.bs===11)&&e.coolT>=10; // walk/bite/fall/jump，冷卻10
  if(st===2)return e.bs<=1&&!e.invuln&&e.coolT>=30; // walk/attack且非無敵（落地段可打），冷卻30
  if(st===3)return e.parts[9].bs<=3; // 僅尾walk/attack，無冷卻
  if(e.state==='drop'||e.stunT>0)return false;
  if(e.coolT<BOSS_COOL[st])return false;
  if(st===4)return ['wait','walk','attack'].includes(e.bossState); // seq0/1/2冷卻15
  if(st===5)return e.bossState==='walk'||e.bossState==='attack';
  if(st===6)return ['walk','vertical','attack'].includes(e.bossState); // 全域狀態<=2、無冷卻(0x415b18)
  if(st===7)return e.bossState==='walk'; // 僅walk可傷、cool9(0x4181e6)
  /* 影子不連動刪除：跟隨體自刪，wall/fly存活至自身條件 */
  return ['walk','attack','fall','jump','wait','vertical'].includes(e.bossState);
}
function damageBoss13(e,segStepped){ if(!bossVulnerable(e))return false; // BOSS1-3專用轉移；segStepped=B3節段已於本幀清單序先更新（updateBoss尾端消費hitFlag）
  const st=level().stage; e.hp--; e.coolT=0; e.hurtCount++; sfx('b47');
  e.flash=0; e.flashWhite=false; // 白閃由hurt段timer1/5控制（P11）
  const segStep=()=>{ if(segStepped)return; // 直接呼叫（測試掛鉤）時補節段本幀walk：anim推進、入場等待不步進(0x4106b0/0x4106f8)
    for(const pt of e.parts)if(pt.idx<9){ pt.animT++;
      if(pt.animT%8===0&&pt.idx===0)pt.frameIdx=pt.frameIdx>=5?4:5;
      if(!(pt.table===0&&e.requeue!==9))boss3Step(e,pt); } };
  if(e.hp<=0){ e.state='trapped'; e.bossState='trapped'; e.trapT=0; e.stunT=0;
    if(st===1){ e.bs=12; e.frameIdx=0; e.animT=0; }
    if(st===2){ const sz=spriteSize(e.key,enemyFrame(e)); e.trapProbeW=sz[0]; e.trapProbeH=sz[1]; // trapped漂移探針用繪製寬高+0x18/+0x1c（入場幀為受擊前幀）
      e.bs=3; e.frameIdx=0; e.animT=0; }
    if(st===3){ const t=e.parts[9];
      segStep(); // 清單序頭→尾：節段先步進一格再隱藏/保存
      const sz=spriteSize(e.key,partFrame(t)); e.trapProbeW=sz[0]; e.trapProbeH=sz[1];
      boss3Step(e,t,true); // HP0先依軌跡步進一格(0x4104cc)，哨兵不設重排旗標
      for(const pt of e.parts){ pt.saveLx=pt.lx; pt.saveY=pt.y; } // 掙脫以位移還原(0x410c87)
      t.saveBs=t.bs; t.bs=7; t.frameIdx=1; t.animT=0; // frameIdx=state7&1=1(0x410553)，非保存state奇偶
      e.trappedFlag=true; e.hurtFlag=false; e.x=t.lx+80; e.y=t.y; }
    return true; }
  e.stunT=BOSS_STUN[st]; e.bossState='stun'; e.state='walk';
  if(st===1){ e.bs=8+(e.bs&1); e.frameIdx=0; e.animT=0; } // 不保存原state，hurt後依y去向
  else if(st===2){ e.saveBs=e.bs; e.saveFrame=e.frameIdx; e.bs=2; e.frameIdx=e.saveBs?1:0; e.animT=0; }
  else if(st===3){ const t=e.parts[9];
    segStep(); // 節段先步進一格再凍結
    t.saveBs=t.bs; t.saveFrame=t.frameIdx;
    t.bs=4+(t.bs&1); t.frameIdx=0; t.animT=0; e.hurtFlag=true; } // 全體凍結
  return true;
}
function bossToTrapped(e){
  const st=level().stage;
  e.state='trapped'; e.bossState='trapped'; e.stunT=0; if(st===6)e.parts=[]; e.hurtParts=[]; // B3 parts須保留（尾trapped）
  e.trapT=st===4?e.bossT:0; // B4承接計時(0x411ef3)，入場幀trapped update同幀++(0x412721)
  if(st===4)e.trapFrame=6;
}
function applyBossDamage(e,n){ // 實際扣血n（B6多部位同幀多次）；hp<=0困泡、否則硬直
  const st=level().stage, hpBefore=e.hp;
  const eff=Math.min(n,e.hp); e.hp-=eff; e.flash=4; e.coolT=0;
  for(let i=0;i<eff;i++)sfx('b47'); // B6每部位各播一次(0x415bc3)；hurt白閃以flash計時4幀
  if(e.hp<=0&&!(st===6&&n>=2&&hpBefore>=2)){ e.prevBossState=e.bossState; bossToTrapped(e);
    if(st===7){ e.trapT=1; const hh=spriteSize(e.key,5)[1],c=bossCell(e.x,e.y-hh); // 受傷當幀trapped tick+漂移(0x41901f)
      if(c===3)e.x-=2; else if(c===4)e.x+=2; else if(c===5)e.y+=2; else e.y-=2; }
    return true; } // 困泡擊不計hurtCount（B5 %3瞬移等價）
  if(e.hp<=0)e.pendingTrap=true; // B6同幀多部位扣至0：cb0優先先stun、次幀trapped(0x417155)
  e.hurtCount+=eff;
  e.prevBossState=e.bossState; e.bossState='stun'; e.state='attack'; e.stunT=BOSS_STUN[st]+(st===7?-1:0); // B6 stun共17幀含入場幀、stunT=16(0x41683a)；B7受傷當幀即stun tick1(0x418f55)
  if(st===6){ e.partIdx[2]=4; e.partIdx[3]=4; buildBoss6Parts(e); } // stun part3/4 frameIdx4=幀6/11(0x41683a)
  return true;
}
function damageBoss(e){ if(level().stage<=3)return damageBoss13(e); // 即時版（測試掛鉤）；ATWEAPON走hurt flag延遲
  if(!bossVulnerable(e))return false;
  return applyBossDamage(e,1);
}
/* hurt flag處理：ATWEAPON命中只設flag，BOSS下一次update依自身state/冷卻門檻扣血，門檻不過旗標清零傷害遺失(0x41c020)。
   回傳true=本幀已轉stun/trapped、跳過移動 */
function processBossHurt(e){
  if(!e.hurtParts||!e.hurtParts.length)return false;
  const st=level().stage, n=e.hurtParts.length; e.hurtParts=[]; if(st<=5)return false; // st1-3 hitFlag/st4-5 hurtFlag由各自update消費
  if(e.state==='trapped'||e.state==='dying'||e.state==='drop'||e.stunT>0||e.hp<=0)return false; // 只清flag
  if(st===6){ if(!['walk','vertical','attack'].includes(e.bossState))return false;
    return applyBossDamage(e,n); } // 無冷卻、多部位同幀多次扣血、轉移於part4 update尾(0x417155)
  if(st===7){ if(e.bossState!=='walk'||e.coolT<BOSS_COOL[7])return false;
    return applyBossDamage(e,1); }
  if(!bossVulnerable(e))return false;
  return applyBossDamage(e,1);
}
function popBossTrapped(e,p){
  sfx('b109');
  if(p){ // 與一般敵相同更新連鎖/額外食物（玩家接觸困敵0x40a32b對BOSS一致）
    if(p.chainTimer<=30)p.chain++; else p.chainTimer=0;
    if(p.chain===0&&rand(10)===1){
      rainItem(rand(30),8+rand(4),100+rand(300),-rand(110),50+rand(500));
      rainItem(rand(30),4+rand(4),150+rand(300),-rand(64),250+rand(300)); } }
  killEnemy(e,p?p.x-28:null); // 進death，食物於死亡軌跡落地生成（spawnBossFoods）
}
/* BOSS死亡7件食物（bosses.md §1.4分區表，同名供合併）：3大食物30+rand4、3普通rand30、1特殊54+2rand3，無frame64。
   首件於本體(x,y)，其餘y=-180+rand60、x分區隨機（左緣→中心+24）、落速8+rand4（arg4推定） */
function spawnBossFoods(e){ // 逐件參數七隻相同（items16_frames §5）：arg3=minY,arg4=vy；第2件x起點B1=40其餘30
  const st=level().stage;
  const half={1:108,2:112,3:80,4:112,5:84,6:64,7:102}[st]||(e.sw||56)/2;
  const bossLeft=st===3?(e.parts&&e.parts[9]?e.parts[9].lx:e.x-80):e.x-half;
  const items=[ // [frame,x左緣,minY]
    [30+rand(4),bossLeft,0],
    [30+rand(4),(st===1?40:30)+rand(200),rand(340)],
    [30+rand(4),350+rand(200),rand(40)],
    [rand(30),100+rand(50),rand(140)],
    [rand(30),400+rand(50),rand(440)],
    [rand(30),500+rand(50),rand(240)],
    [54+2*rand(3),130+rand(50),rand(140)]];
  items.forEach(([fr,x,minY],i)=>{
    G.items.push({frame:fr,x:x+24,y:i===0?e.y:-180+rand(60),vy:i===0?8:8+rand(4),
      rest:false,taken:false,age:0,letter:-1,rain:true,margin:256,minY:fr>=38?0:minY}); }); // BOSS食物margin256(0x40d85c)；frame>=38 ctor清minY(0x456be6)
}
/* ---------- 道具 ---------- */
function spawnItem(frame,x,y,rest){
  const it={frame:frame,x:x,y:y,vy:0,rest:!!rest,taken:false,age:0,letter:-1,margin:4}; // spawner靜態道具margin(4,4,4,4)(0x48ac60)
  if(rest&&cellAt(x,y)!==1)it.floating=true; // 生成點非平台格：永遠懸浮不逾時(E6，4筆spawner)
  G.items.push(it);
}
function rainItem(frame,vy,minY,y,xLeft){ // 食物雨逐件分布(E2)，x左緣→中心+24不clamp；frame>=38 ctor清minY(0x456be6)
  G.items.push({frame:frame,x:xLeft+24,y:y,vy:vy,rest:false,
    taken:false,age:0,letter:-1,rain:true,margin:300,minY:frame>=38?0:minY}); // 連鎖/無連鎖雨margin300(0x409c12)
}
function spawnLetter(){
  const li=G.letterCycle%6; G.letterCycle++;
  G.items.push({frame:-1,letter:li,x:264,y:60,vy:0,rest:false,taken:false,age:0,float:true}); // 左緣240→中心264(0x436d06)
}
const FOOD_SCORE=[200,200,200,400,400,200,200,200,400,400,400,200,200,200,400,200,400,200,400,400,400,200,200,200,400,400,400,200,200,400]; // 表0x48f050
function foodScore(frame){ return frame>=30?5000:FOOD_SCORE[frame]; }
function collectItem(it,p){
  const c=CHAR[p.char];
  it.taken=true;
  if(it.letter>=0){
    addScore(10,p); // 字母走戳泡路徑+10分(0x40b01d)
    p.extend[it.letter]=1; // EXTEND字母拾取無聲，集滿才播b46（P1/P2字母分開0x4942f0/0x4942f6）
    G.floats.push({x:it.x,y:it.y-44,text:'EXTEND'[it.letter]+'!',t:50,color:'#7CFC00'});
    if(p.extend.every(v=>v)){
      p.extend=[0,0,0,0,0,0];
      if(p.lives<9)p.lives++;
      G.floats.push({x:320,y:170,text:'EXTEND 1UP!',t:90,color:'#ffd94d'}); sfx('b46');
      for(const e of G.enemies)if(!e.shadow&&e.state!=='gone'){ // 全敵標記刪除、次幀消失、無屍體食物（0x4367e9）
        if(e.bubble){e.bubble.enemy=null;e.bubble.dead=true;e.bubble=null;}
        e.state='gone'; e.landed=true; e.goneFrame=G.frame; }
      G.clearCount=280; G.clearHold=1; // HUD draw設280(0x436735)，拾取後第21幀轉場；不重置Hurry計時
      G.skipCount=Math.min(3,BOSS_LEVEL[level().stage]-level().level); // 0x49425c，不越BOSS
      if(G.dead&&G.dead.state!=='exit'){G.dead.state='exit';G.dead.exitT=0;}
    }
    return;
  }
  const f=it.frame;
  if(f<35){ const sc=foodScore(f); addScore(sc,p);
    G.floats.push({x:it.x-24,y:it.y,trs:f>=30?37:(sc===400?36:35),t:16,trsFloat:true}); // 浮字左緣/底緣，16幀底緣y→y-30(0x456c49)
    sfx('b155'); return; } // 吃食物(0x409e46)
  if(f<64||f>=66)sfx('b106'); // 特殊道具拾取；1UP(64/65)只播b46
  const note=t=>G.floats.push({x:it.x,y:it.y-44,text:t,t:55,color:'#ffd94d'});
  if(f===66||f===67){ startCompete(rand(3)); } // 膠囊隨機進RUN/FIGHT/BALL（0x40beb7）
  else if(f>=68){ p.weapon=(f-66)/2; } // 無持續計時，至死亡/BOSS後/小遊戲後（一般子關保留）
  else if(f>=64){ if(p.lives<9)p.lives++; note('1UP!'); sfx('b46'); }
  else if(f>=62){ G.freezeT=400; } // 鬧鐘全場凍結400幀
  else if(f>=60){ p.shield=Math.min(3,p.shield+1); note('SHIELD+1'); }
  else if(f>=58){ p.sp=Math.min(c.spCap,p.sp+1); note('SPEED UP!'); }
  else if(f>=56){ setBubSp(p.char,Math.min(c.bubCap,BUBSP[p.char]+1)); note('BUBBLE UP!'); }
  else if(f>=54){ if(p.cdHold>15){p.cdHold-=4;p.cdTap-=4;} note('RAPID!'); }
  else if(f>=46){ spawnClouds(Math.floor((f-46)/2)); } // ATCLOUD純視覺
  else if(f>=38){ spawnMagic(Math.floor((f-38)/2),it); } // MAGIC投射物逐隻困敵
}
function spawnMagic(type,it){ // ctor0x41f090每物件播B40；x=左緣,y=底緣
  if(type===0){ sfx('b40');
    G.fx.push({kind:'magic',type:0,x:it.x-24,y:it.y,vx:6,vy:6,t:0,life:1000});
  }else{
    for(let i=0;;i++){ sfx('b40'); // n每輪重抽上限rand%3+4：4:1/3,5:4/9,6:2/9(0x40a108)
      G.fx.push({kind:'magic',type:type,x:500+i*50+rand(30),y:i*50-100-rand(30),
        vx:-(rand(4))-4,vy:rand(4)+4,t:0,life:1000});
      if(!(i+1<4+rand(3)))break; }
  }
}
function spawnClouds(type){ // ctor0x428d10；計數器不清零（同關第二次不再殺敵，原版bug照抄）
  const add=(x,y,vx,state)=>{ sfx('b92'); G.fx.push({kind:'cloud',type:type,x:x,y:y,vx:vx,state:state,t:0,life:100000,initial:true}); }; // 每初始段ctor播B92
  if(type===0||type===1){
    add(124,460+rand(20),4,0); add(324,440+rand(40),-4,0); add(524,440+rand(40),-4,0);
  }else if(type===2){
    add(4,475,5,2); add(642,475,-5,2);
  }else{ // type3頂部生成y=rand20(0x40b816，更正E7)，尾跡向下
    add(124,rand(20),4,3); add(324,rand(20),-4,3); add(524,rand(20),-4,3);
  }
}
function updateItems(){
  for(const it of G.items){
    if(it.taken)continue;
    it.age++;
    if(it.float){ driftStep(it,3); continue; } // EXTEND字母3px漂移
    if(it.rest){
      if(it.margin!=null){ const [iw,ih]=spriteSize('trs',it.frame),m=it.margin; // 通用wrap(0x41d710)依來源margin，正常位置不觸發
        if(it.y-ih>480+m)it.y=-m; else if(it.y<-m)it.y=480+m+ih;
        if(it.x-24>640+m)it.x=-m-iw+24; else if(it.x-24+iw<-m)it.x=640+m+24; }
      if(it.floating){ it.age=0; continue; } // 非平台生成點懸浮不逾時(E6)
      if(it.frame>=0&&it.frame<=67&&it.age>400)it.taken=true; // 落地壽命400，武器瓶不逾時
      continue;
    }
    if(it.rain){ // 先判定後移動(0x456c40)：中心格平台且y>=minY落地對齊、落地age=1
      const rtop=Math.floor(it.y/16)*16;
      if(it.y>=it.minY&&isPlatform(it.x,rtop+1)){ it.y=rtop; it.rest=true; it.rain=false; it.age=1; continue; }
      it.y+=it.vy;
      if(it.y>=470&&it.minY>10)it.minY=10; // 下幀才可落地(0x456c8f)
      { const [iw,ih]=spriteSize('trs',it.frame),m=it.margin||0; // 通用wrap(0x41d710)依來源margin/實際幀尺寸；原版draw時，移動後套用軌跡等價差一幀呈現
        if(it.y-ih>480+m)it.y=-m; else if(it.y<-m)it.y=480+m+ih;
        if(it.x-24>640+m)it.x=-m-iw+24; else if(it.x-24+iw<-m)it.x=640+m+24; }
      continue;
    }
    it.vy=Math.min(8,it.vy+0.7);
    const prevY=it.y; it.y+=it.vy;
    const row=Math.floor(it.y/16),top=row*16;
    if(it.vy>0&&prevY<=top+8&&it.y>=top&&isPlatform(it.x,top+1)){ it.y=top; it.vy=0; it.rest=true; it.age=0; }
    if(it.y>=448){ it.y=448; it.vy=0; it.rest=true; it.age=0; }
  }
  G.items=G.items.filter(i=>!i.taken);
  // EXTEND spawner：連鎖旗標且未掉字母時在(240,60)生成（0x436cf0）
  if(G.phase==='play'&&!G.banner){ // spawner全落地後才呼叫(0x4312b6，旗標0x494218)
    if(G.chainFlag&&!G.letterDropped){ G.letterDropped=true; spawnLetter(); }
    updateSpawner();
  }
  G.hudMaxScore=Math.max(G.players[0]?G.players[0].score:0,G.players[1]?G.players[1].score:0); // HUD繪製值供次幀spawner(0x4361d8)
  G.hudMinLives=G.numPlayers===2?Math.min(G.players[0].lives,G.players[1]?G.players[1].lives:99):(G.players[0]?G.players[0].lives:0);
}
/* 特殊道具spawner 213處（0x436cf0，spawner.json）：一次性旗標槽、固定frame/座標、條件判定 */
function spawnerCond(cond,entry){
  const type=cond[0],thr=cond[1],skip=cond[2];
  const maxScore=G.hudMaxScore||0; // 上一幀HUD值0x494274(0x4361d8)
  switch(type){
    case 'elapsed_time_ms': return G.spawnerStartT!=null&&Date.now()-G.spawnerStartT>=thr; // 起點=首次spawner呼叫，真實毫秒含暫停
    case 'remaining_enemies': return aliveEnemies()===(thr==null?0:thr); // None=remaining==0(E11)
    case 'max_score':
      if(entry[0]===3&&entry[1]===1&&entry[3]===40)return maxScore>=5000&&maxScore<=10000; // 3-1 frame40區間(0x439155)
      return skip==='ja'?maxScore<=thr:maxScore>=thr;
    case 'min_lives': return (G.hudMinLives||0)===thr; // 上一幀HUD值0x494250
    case 'level_timer_frames': return G.levelT+1===thr; // 原版先levelTimer++再spawner(0x4312b0)
    case 'chain_flag_nonzero': return G.chainFlag;
    case 'enemy_escaped_trap_flag_nonzero': return G.escapedFlag;
    case 'p1_object': case 'p2_object': {
      const pl=G.players[type==='p1_object'?0:1];
      const exists=!!pl&&!pl.gone&&pl.lives>0; // 物件指標非null，死亡動畫中仍存在
      if(entry[3]>=68)return exists; // BOSS武器瓶：每位在場玩家各1瓶(0x43f435/0x441d2e)
      return skip==='je'?exists:!exists; // je跳過=存在才生成；jne跳過=不存在（死亡救濟）才生成
    }
    case 'player_stat_eq_initial': return true; // 與p2_object成對，於updateSpawner一併檢查
  }
  return false;
}
function statEqInitial(pl,frame){ // 成對變體僅查對應單項能力(E11)
  if(!pl)return false; const c=CHAR[pl.char];
  return frame===58?pl.sp===c.sp:BUBSP[pl.char]===c.bub;
}
const FIXED_LETTERS={ // 固定EXTEND字母41個(E3附錄A)：[字母index,左緣x,底緣y]，elapsed>=5000槽5
 '1-2':[[0,164,496]],'1-3':[[3,400,496]],'1-4':[[4,320,496]],'2-1':[[1,320,496]],
 '2-4':[[3,164,496],[5,404,496]],'2-5':[[0,404,496]],'3-1':[[1,192,496],[2,384,496]],
 '3-2':[[3,320,496]],'3-5':[[4,176,496],[5,400,496]],'4-1':[[0,176,496],[2,404,496]],
 '4-2':[[1,320,496]],'4-6':[[3,164,496],[5,404,496]],'4-7':[[4,96,496]],
 '5-1':[[0,240,60],[2,432,60]],'5-3':[[1,180,496],[3,404,496]],'5-9':[[4,116,496],[5,484,496]],
 '6-3':[[0,116,496],[1,484,496]],'6-7':[[3,164,496],[5,420,496]],'6-9':[[0,176,496],[4,404,496]],
 '6-11':[[0,320,496]],'7-1':[[0,176,496],[1,404,496]],'7-2':[[2,288,496]],'7-4':[[3,288,60]],
 '7-5':[[4,164,496],[5,420,496]],'7-7':[[0,100,496],[1,480,496]],'7-9':[[0,320,496]],'7-14':[[5,320,496]]};
function spawnerConds(entry){ // elapsed5000為固定字母段條件污染，併存時剔除(E11)
  const conds=entry[6];
  return conds.length>1?conds.filter(c=>!(c[0]==='elapsed_time_ms'&&c[1]===5000)):conds;
}
const PERIODIC_BUBBLE={ // 週期武器泡17關(items16_gaps §1)：[週期ms,[[左緣x,底緣y,weapon],...]]
 '1-3':[10000,[[176,512,3]]],'1-4':[10000,[[288,480,6]]],'2-4':[10000,[[176,496,2]]],
 '2-5':[10000,[[176,496,4]]],'3-1':[10000,[[208,496,2]]],'3-5':[8000,[[176,496,6]]],
 '4-1':[11000,[[180,16,5],[404,16,5]]],'4-6':[11000,[[180,16,1],[404,16,1]]],
 '5-1':[11000,[[240,60,4],[432,60,4]]],'5-3':[11000,[[180,496,6],[404,496,6]]],
 '5-9':[11000,[[116,496,3],[484,496,3]]],'6-3':[11000,[[116,496,3],[484,496,3]]],
 '6-9':[11000,[[176,496,2],[400,496,2]]],'7-2':[11000,[[288,496,1]]],
 '7-4':[11000,[[288,60,2]]],'7-7':[11000,[[96,496,3],[480,496,3]]],'7-14':[11000,[[292,496,6]]]};
const DEMO_GUARD_ITEMS={'1-4':[1,62],'3-2':[1,54],'3-3':[1,56],'5-3':[2,54]}; // [slot,frame] demo守衛
const DEMO_GUARD_LETTERS={'1-4':[4],'3-1':[1,2],'3-2':[3],'5-1':[0,2],'5-3':[1,3]}; // 固定字母index
const DEMO_GUARD_BUBBLE={'1-4':1,'3-1':1,'5-1':1,'5-3':1}; // 週期武器泡關卡
function demoActive(){ return !!(G.demoActive||(G.demo&&G.demo.active)); } // 原版模式0x4942e8==3 demo回放
function updateSpawner(){
  if(G.demo.active)return; // 模式3守衛13處cmp 0x4942e8,3：週期泡/固定字母/道具spawner全面抑制，否則錄影desync(audit2_D §1.2)
  const lv=level();
  if(!G.bottleFlag)G.bottleFlag=[false,false];
  if(!allLanded())return; // spawner僅全敵落地後呼叫(0x4312b6)
  if(G.spawnerStartT==null){ G.spawnerStartT=lv.display==='7-5'?Date.now()-999999:Date.now(); G.atbTimer=G.spawnerStartT; } // 7-5無timer-init，沿用上一關起點→字母開局即生成
  const pb=PERIODIC_BUBBLE[lv.display];
  if(pb&&!(demoActive()&&DEMO_GUARD_BUBBLE[lv.display])&&Date.now()-G.atbTimer>=pb[0]){ G.atbTimer=Date.now(); // demo守衛週期泡；重置為當幀now，非+=period
    for(const [bx,by,w] of pb[1])
      G.bubbles.push({x:bx+24,y:by-24,vx:0,fly:0,life:540,enemy:null,weapon:w,owner:null,anim:0,dead:false,popT:0,dir:1,justSpawned:true,periodic:true,rectSnap:null}); }
  if(!G.fixedLetterDone&&Date.now()-G.spawnerStartT>=5000){ G.fixedLetterDone=true;
    for(const [li,x,y] of (FIXED_LETTERS[lv.display]||[])){
      if(demoActive()&&(DEMO_GUARD_LETTERS[lv.display]||[]).includes(li))continue; // demo守衛固定字母
      G.items.push({frame:-1,letter:li,x:x+24,y:y,vy:0,rest:false,taken:false,age:0,float:true}); } }
  for(let i=0;i<2;i++){ const pl=G.players[i]; // 玩家物件消失→瓶旗標重置，重生再生成1瓶固定座標
    if(!pl||pl.gone||pl.lives<=0)G.bottleFlag[i]=false; }
  for(const entry of SPAWNER){
    const [stage,levelNo,slot,frame,x,y,conds]=entry;
    if(stage!==lv.stage||levelNo!==lv.level)continue;
    const dg=DEMO_GUARD_ITEMS[lv.display];
    if(demoActive()&&dg&&dg[0]===slot&&dg[1]===frame)continue; // demo守衛道具4筆
    if(frame>=68){ // 武器瓶不用一次性spawnFlags，改每玩家旗標（6-12 frame68、7-15 frame72）
      const who=conds.some(c=>c[0]==='p2_object')?1:0;
      if(G.bottleFlag[who])continue;
      if(!spawnerConds(entry).every(c=>spawnerCond(c,entry)))continue;
      G.bottleFlag[who]=true;
      spawnItem(frame,x+24,y,true); // x=左緣→中心+24、y=底緣
      continue;
    }
    if(G.spawnFlags.has(slot))continue;
    if(!spawnerConds(entry).every(c=>spawnerCond(c,entry)))continue;
    // 成對P1/P2變體（同槽兩筆）：能力值等於初始才生成、只生成一件
    const paired=(frame===56||frame===58)&&
      SPAWNER.some(en=>en!==entry&&en[0]===stage&&en[1]===levelNo&&en[2]===slot&&en[3]===frame);
    if(paired){ // 同frame成對僅查單項能力，先P1後P2共用旗標(E11)
      const who=conds.some(c=>c[0]==='p2_object')?1:0;
      if(!statEqInitial(G.players[who],frame))continue;
    }
    G.spawnFlags.add(slot);
    spawnItem(frame,x+24,y,true); // x=左緣→中心+24、y=底緣
  }
}

/* ---------- 敵人 AI（Step13 反編譯修正） ---------- */
const NO_HURRY={GHOST:1,TURTLE:1,WIZARD:1}; // 無Hurry處理三型
function enemySpeed(e,axis){ return e.hurry?6:(axis?e.param1:e.param); } // Hurry一次性換速：旗標1那幀存在且未凍結者雙軸改6、後生成不加速(0x436482)
function enemyWrap(e){ if(e.boss||e.shadow)return; // BOSS margin9999不wrap、影子首margin為指標怪值不複刻
  const hw=e.sw/2; // 一般敵margin(8,8,8,8)通用繪製wrap(0x41d710)：左>648→中心-8-hw、右<-8→中心648+hw、頂>488→底-8、底<-8→底488+圖高
  if(e.x>648+hw)e.x=-8-hw; else if(e.x<-8-hw)e.x=648+hw;
  if(e.y-e.sh>488)e.y=-8; else if(e.y<-8)e.y=488+e.sh; // 飛行系亦同：BUTFLY只上升靠此從底部回來；TURTLE下漂靠此回頂部
}
function rectOf(e){ return{l:e.x-e.sw/2,t:e.y-e.sh,r:e.x+e.sw/2,b:e.y}; }
function playerRect(p){ return{x1:p.x-28,y1:p.y-56,x2:p.x+28,y2:p.y}; }
const ALT_DETECT={ROACH:1,PINCER:1,YACARE:1,PIRATE:1,BLONE:1,SHARK:1}; // 交替起始檢查玩家、2P先查者優先
function detectPlayer(e,x1,y1,x2,y2){ // 偵測矩形與玩家矩形相交，回傳該玩家
  const order=(ALT_DETECT[e.type]&&e.alt&&G.players.length>1)?[G.players[1],G.players[0]]:G.players;
  if(ALT_DETECT[e.type])e.alt=!e.alt;
  for(const p of order){ if(p.dead>0||p.gone||p.lives<=0)continue;
    const pr=playerRect(p);
    if(pr.x1<x2&&pr.x2>x1&&pr.y1<y2&&pr.y2>y1)return p; }
  return null;
}
function frontPlayer(e,dist,topOff,botOff){ const r=rectOf(e); // 前方偵測
  return e.dir>0?detectPlayer(e,r.r,r.t+topOff,r.r+dist,r.b+botOff)
                :detectPlayer(e,r.l-dist,r.t+topOff,r.l,r.b+botOff);
}
function fireShot(e,vx,vy,opt){
  opt=opt||{};
  const sh={x:opt.x!=null?opt.x:e.x,y:opt.y!=null?opt.y:e.y-24,vx:vx,vy:vy,life:opt.life||99999,anim:0,dead:false, // 一般投射物無壽命、僅出界刪除
    split:opt.split||0,accel:opt.accel||0,accelX:opt.accelX||0,bound:opt.bound||null,fighterShot:!!opt.fighterShot,stillT:0,
    traj:opt.traj||null,trajIdx:0,dirSign:opt.dirSign||1,still:!!opt.still,skip:opt.skip||0,
    hit:opt.hit||null,sheet:opt.sheet||SHOT_SHEET[e.type]||null,
    frame:opt.frame!=null?opt.frame:0,
    delay:opt.delay||0,aimX:opt.aimX,aimY:opt.aimY,step:opt.step||8,
    lightState:opt.lightState,orbitIdx:opt.orbitIdx,leafFrame:opt.leafFrame,splitT:0,t:0,hidden:false,
    bloneRain:!!opt.bloneRain,bloneTraj:opt.bloneTraj,bloneDir:opt.bloneDir||1,born:G._enemyTick||0,
    hedgeCenter:!!opt.hedgeCenter,fixedFrame:opt.fixedFrame,boundKind:opt.boundKind||null};
  G.shots.push(sh); return sh;
}
function enemyAttack(e,p,t){ // t=attack elapsed（PINCER發序判短表）；面向/朝玩家單發
  p=p||targetPlayer(e); const r=rectOf(e), d=e.dir;
  // spawn原版left/bottom換算：center=left+幀寬/2、s.y=bottom-16；bound=[leftMin,leftMax,bottomMax]
  switch(e.type){
    case 'HEDGE': { const pr=playerRect(p); // 以玩家rect邊緣判變體、bottom=t-2(0x4286b9)
      if(pr.x2<r.l)      fireShot(e,-5,-6,{hit:'top',fixedFrame:0,x:r.l-5+Math.trunc((pr.x2-(r.l-48))/10)+12,y:r.t-18,bound:'rect',boundKind:'pre4'});
      else if(pr.x1>r.r) fireShot(e, 5,-6,{hit:'top',fixedFrame:2,x:r.r+5-Math.trunc(((r.r+48)-pr.x1)/10)+12,y:r.t-18,bound:'rect',boundKind:'pre4'});
      else               fireShot(e, 0,-6,{hit:'top',fixedFrame:1,hedgeCenter:true,x:r.l+Math.trunc((72-(r.t-2))/2)+8,y:r.t-18,bound:'rect',boundKind:'pre4'}); // 中變體公式字面如此(0x42886e，疑原版bug)
      break; }
    case 'ROACH': fireShot(e,d*6,0,{hit:'center',x:(d>0?r.r+5:r.l-5)+16,y:r.b-36,bound:'rect',boundKind:'pre4'}); break; // 移動前四邊刪除(0x444d94)
    case 'PINCER': { // 第一發長表、第二發(t=18)短表，左右皆然(0x42f050)；方向：玩家右緣>敵左緣→右(0x42eab2)，第二發沿用第一發(+0x1c0)
      const ds=t===18?(e.shotDir||d):((p.x+28>r.l)?1:-1); e.shotDir=ds; e.dir=ds;
      fireShot(e,0,0,{traj:t===18?'PINCER_S':'PINCER',dirSign:ds,x:(ds>0?r.l+40:r.l)+16,y:r.t-18,bound:'rect',boundKind:'postLRTop'}); break; }
    case 'YACARE': fireShot(e,0,0,{still:true,life:60,x:(d>0?r.r-4:r.l-68)+36,y:r.b-16,bound:'none'}); break; // 靜止咬合60幀、無邊界僅ctr60刪(0x459990)
    case 'PIRATE': fireShot(e,d*5,0,{hit:'center',x:(d>0?r.l+64:r.l-24)+12,y:r.b-28,bound:'rect',boundKind:'postLR'}); break; // 右left=l+目前幀寬64(0x42f64c)
    case 'BKMAN': fireShot(e,0,0,{traj:'BKMAN',dirSign:d,x:(d>0?r.r:r.l-24)+12,y:r.b-72,bound:[-24,640,504]}); break;
    case 'MASKMAN': fireShot(e,d*6,6,{x:(d>0?r.l+48:r.l-40)+32,y:r.b+16,bound:[-64,640,536]}); break;
    case 'MAGICER2': { const bnd=[-24,640,512]; // 右(l+16,b+8)+(l+40,b-8)、左(l,b-8)+(l+24,b+8)(0x42b97a/0x42b9f0/0x42ba6f)
      if(d>0){ fireShot(e,4,4,{x:r.l+16+8,y:r.b-8,bound:bnd}); fireShot(e,4,4,{x:r.l+40+8,y:r.b-24,bound:bnd}); }
      else{ fireShot(e,-4,4,{x:r.l+8,y:r.b-24,bound:bnd}); fireShot(e,-4,4,{x:r.l+24+8,y:r.b-8,bound:bnd}); } break; }
    case 'MAGICER1': { const bnd=[-32,640,512]; // 右(l+16,b+16)+(l+48,b)、左(l+8,b+24)+(l+8,b+8)(0x42a7d2/0x42a8c7)
      if(d>0){ fireShot(e,5,5,{x:r.l+16+16,y:r.b,bound:bnd}); fireShot(e,5,5,{x:r.l+48+16,y:r.b-16,bound:bnd}); }
      else{ fireShot(e,-5,5,{x:r.l+8+16,y:r.b+8,bound:bnd}); fireShot(e,-5,5,{x:r.l+8+16,y:r.b-8,bound:bnd}); } break; }
    case 'WARRIOR': { const bnd=[-16,640,496]; // 右(l+48,b+32)+(l+64,b)、左(l-8,b)+(l+8,b+8)(0x457980/0x457a06/0x457a6b/0x457aea)
      if(d>0){ fireShot(e,6,6,{x:r.l+48+16,y:r.b+16,bound:bnd}); fireShot(e,6,6,{x:r.l+64+16,y:r.b-16,bound:bnd}); }
      else{ fireShot(e,-6,6,{x:r.l-8+16,y:r.b-16,bound:bnd}); fireShot(e,-6,6,{x:r.l+8+16,y:r.b-8,bound:bnd}); } break; }
    case 'FIREMON': fireShot(e,-(2+rand(3)),4,{x:r.l+12,y:r.b,bound:[-24,640,512]});
                    fireShot(e,2+rand(3),4,{x:r.l+48+12,y:r.b,bound:[-24,640,512]}); break;
    case 'FIGHTER': fireShot(e,d*5,0,{fighterShot:true,x:(d>0?r.l+40:r.l)+16,y:r.b-24,bound:'none'}); break; // 無邊界、僅牆轉still後ctr30刪 // 先±5移動撞牆後靜止展開30幀(0x426830)
    case 'DRAGON': fireShot(e,d*8,0,{skip:1,x:(d>0?r.l+64:r.l)+16,y:r.b-8,bound:[-32,640,1e9]}); break; // 水平，首幀不動
    case 'WIZARD': fireShot(e,0,0,{traj:'WIZARD_S',dirSign:d,x:r.l+16+8,y:r.b-48,bound:[-16,640,496],boundKind:'pre'}); break; // 左右皆短表、長表死碼(0x458c9e)；bound移動前判定(0x458d2c)
  }
}
/* BOSS6五部位（生成0x4177e0）：主體中心=左緣+64、y=底緣；parts x=中心（逐幀寬換算）y=底緣，
   碰撞框用COLLISION表逐幀框。offsets為相對主體左緣/底緣 */
function buildBoss6Parts(e){
  const left=e.x-64, offs=[[-24,-64],[32,-96],[8,-32],[118,-32]];
  e.mainFrame=e.stunT>0?15:13+(Math.floor((e.mainAnimT||0)/6)%2); // 主體每6幀toggle13/14(walk/vertical/attack皆推進)
  const frames=[12,Math.floor((e.part2AnimT||0)/12)%2,2+e.partIdx[2],7+e.partIdx[3]]; // part2每12幀toggle0/1
  e.parts=offs.map((o,i)=>{
    const fr=frames[i],[fw,fh]=spriteSize('boss6',fr),pl=left+o[0],py=e.y+o[1],b=COLLISION.BOSS6[fr];
    return {x:pl+fw/2,y:py,left:pl,frame:fr,w:fw,h:fh,idx:i+1,
      hidden:e.stunT>0&&i<2, // stun part1/2 [+0x4c]=1疑隱藏（推定）
      box:{x1:pl+b[0],y1:py-b[3],x2:pl+b[2],y2:py-b[1]}};
  });
}
/* BOSS7 orbit lights（ctor0x419d60）：offsets相對BOSS左緣/底緣，shot x=中心(+28) y=中心(底緣-20) */
const B7_TOP=[[-8,-108],[12,-160],[56,-200],[110,-200],[138,-160],[158,-108]];
const B7_SIDE=[[-32,-56],[192,-56]];
function spawnBoss7Light(e,i){
  const left=e.x-102,o=B7_TOP[i];
  return fireShot(e,0,0,{x:left+o[0]+28,y:e.y+o[1]-20,life:99999,sheet:'shot_bs7light',lightState:0,orbitIdx:i});
}
function spawnBoss7SideLights(e,step){
  const left=e.x-102;
  return B7_SIDE.map((o,i)=>fireShot(e,0,0,{x:left+o[0]+28,y:e.y+o[1]-20,life:99999,
    sheet:'shot_bs7light',lightState:1,orbitIdx:i,step:step||6})); // 開局步進6、attack2補充10
}
function spawnBoss7Lights(e){ for(let i=0;i<6;i++)spawnBoss7Light(e,i); spawnBoss7SideLights(e,6); }
function releaseBoss7TopLights(e){ // attack1 flag0x493cf4：lights次一update先orbit定位再轉state5不移動(0x419f8f)
  for(const sh of G.shots)if(sh.lightState===0)sh.pendingRelease=5;
}
function releaseBoss7SideLights(e){ // attack2 flag0x493ce4：同上轉state4(0x41a070)
  for(const sh of G.shots)if(sh.lightState===1)sh.pendingRelease=4;
}
function boss7Retarget(e,p){ const q=nearestPlayerLeft(e.x-102,e.y)||p;
  e.targetX=q.x+106; e.targetY=q.y-32; } // 最近玩家左緣+32換中心+102(0x419c80)
function spawnBs2Bomb(lx,y,state){ // BS2BOMB ctor0x40fa50：state0甲/丁定點、state1乙/丙追蹤
  const s={kind:'bs2',lx:lx,y:y,x:lx+28,state:state,t:0,rand:rand(100),frame:0,phase:0,
    vx:12,vy:12,dx:0,dy:0,sx:1,sy:1,startX:lx,startY:y,dead:false,anim:0,sheet:'shot_bs2bomb',life:1e9};
  G.shots.push(s); syncShot(s); return s;
}
function spawnBs3Fire(lx,y,state){ // BS3FIRE ctor0x411a30：struct[0]=16→state0 vx=-8、15→state1 vx=+8（與尾朝向相同：atkL生struct16、atkR生struct15，0x410982）
  const s={kind:'bs3',lx:lx,y:y,x:lx+16,state:state,t:0,frame:0,dead:false,anim:0,sheet:'shot_bs3fire',life:1e9};
  G.shots.push(s); syncShot(s); return s;
}
function shotFrame(s){ return s.kind==='bs2'?(s.state?8+s.frame:s.frame):(s.state?3+s.frame:s.frame); }
function syncShot(s){ const w=spriteSize(s.sheet,shotFrame(s))[0]; s.x=s.lx+w/2; }
function updateBs2Bomb(s){ s.t++; s.anim++;
  if(s.state===0){ const mv={8:[-32,32],16:[-36,36],24:[-16,16]}[s.t]; // 跳表0x40fe0c/位元組表0x40fe30(0x40fd5c)：t8/16/24跳躍、t32/40/48/56 frame++
    if(mv){ s.lx+=mv[0]; s.y+=mv[1]; s.frame++; }
    else if(s.t===32||s.t===40||s.t===48||s.t===56)s.frame++;
    else if(s.t===64)s.dead=true; // case7→0x40fdfa設刪除旗標+0x2c=1，光圈存活64幀（舊註解「永久停留」誤讀跳表）
  }else if(s.phase===0){ // 延遲段
    if(s.t===10){ s.frame++; s.lx-=8; s.y+=8; }
    if(s.t===20||s.t===30){ s.frame++; s.lx-=8; }
    if(s.t>=30&&s.t>s.rand){ const q=nearestPlayerPtr(s.lx,s.y); // 鎖定最近玩家(0x40ff40)：左緣/底緣、平手P2、死亡/入場中亦參與；等號方向為負(jge)；無玩家dx=dy=100、sx=sy=-1(0x410081)
      if(q){ s.dx=Math.abs((q.x-28)-s.lx); s.dy=Math.abs(q.y-s.y);
        s.sx=(q.x-28)>s.lx?1:-1; s.sy=q.y>s.y?1:-1; }
      else{ s.dx=100; s.dy=100; s.sx=-1; s.sy=-1; }
      s.phase=1; s.t=0; s.startX=s.lx; s.startY=s.y; s.vx=12; s.vy=12; }
  }else{ // 參數斜線追蹤，次軸二次加速
    if(s.t%5===0)s.frame=s.frame>=4?3:4;
    if(s.dx===0)s.y+=s.sy*12;
    else if(s.dy===0)s.lx+=s.sx*12;
    else if(s.dx<s.dy){ s.y+=s.sy*12; s.lx=s.startX+s.sx*Math.floor(s.vx*s.dx/s.dy); s.vx+=12; }
    else { s.lx+=s.sx*12; s.y=s.startY+s.sy*Math.floor(s.vy*s.dy/s.dx); s.vy+=12; }
    if(s.lx<-80||s.lx>640||s.y<0||s.y>528)s.dead=true;
  }
  syncShot(s);
}
function updateBs3Fire(s){ s.t++; s.anim++;
  { const fw=spriteSize(s.sheet,shotFrame(s))[0]; if(s.lx>640||s.lx+fw<0)s.dead=true; } // 刪除判定在移動前(0x411b20)、依繪製幀寬，當幀仍移動
  s.lx+=s.state?8:-8;
  if(s.t===4||s.t===8){ s.y+=4; s.frame++; if(!s.state)s.lx-=s.t===4?16:8; } // vy僅兩次+4，無壽命
  syncShot(s);
}
function spawnShadow(e,kind,opt){ // 影子=投射物清單模型（0x413470）：不可困/殺、無數量上限；x=中心=左緣+32、y=底緣
  opt=opt||{};
  const sh={type:'SHADOW',key:'shot_bs4shade',boss:false,shadow:true,landed:true,kind:kind,
    x:e.x,y:e.y,spawnY:e.y,dir:1,vx:0,vy:0,onGround:false,state:'walk',anim:0,angry:false,
    trapT:0,bubble:null,hp:1,maxHp:1,w:64,h:64,param:2,param1:2,sw:64,sh:64,baseY:e.y,phase:0,
    shootT:9999,atkT:0,age:0,mode:'walk',modeT:0,falling:false,jumpIdx:-1,fallIdx:-1,flash:0,spin:0,
    pauseT:0,cloneT:0,stunT:0,parts:[],hopT:0,trajIdx:0,batT:0,chaseT:0,
    frame:12,harmless:true,seq:6,ctr:0,chain:0,leftCol:false,hidden:false,wallClone:false};
  if(kind==='follow1'){ sh.seq=6; sh.frame=12; sh.x=e.x-112+32; }
  else if(kind==='follow2'){ sh.seq=5; sh.frame=13; sh.x=e.x-112+135+32; sh.y=e.y-40; }
  else if(kind==='wall'){ sh.seq=4; sh.harmless=false; sh.x=opt.x; sh.y=opt.y;
    sh.frame=opt.frame; sh.chain=opt.chain; sh.leftCol=!!opt.leftCol; sh.wallClone=!!opt.wallClone; }
  else if(kind==='fly'){ sh.seq=opt.seq; sh.harmless=false; sh.x=e.x-112+160+32; sh.y=e.y-32;
    sh.frame=[0,2,4,6][opt.seq];
    const tx=e.targetX,ty=e.targetY,sx=sh.x-32,sy=sh.y; // 目標=玩家快照全域(0x493c74/78)
    sh.dx=Math.abs(tx-sx); sh.dy=Math.abs(ty-sy);
    sh.dirX=tx>sx?1:-1; sh.dirY=ty>sy?1:-1;
    sh.vert=sh.dx<sh.dy; sh.startX=sx; sh.startY=sy; sh.acc=6; }
  G.enemies.push(sh); return sh;
}
function updateShadow(e,boss){ // 0x4135d0三形態：跟隨無害/地面直柱牆/飛行參數直線
  if(e.kind==='follow1'||e.kind==='follow2'){
    if(!boss||boss.state==='gone'){ e.state='gone'; return; }
    e.hidden=boss.state==='trapped'||boss.state==='dying'; // trapped/death隱藏(-998)保留ctr、食物生成才刪
    if(e.hidden){ e.x=-20+32; e.y=0; return; }
    if(e.kind==='follow1'){ // seq6：自spawn持續擺動ctr1..36、37重置y不更新；groundFlag且ctr0才貼合本體(0x413d9b)
      if(boss.groundFlag){ e.x=boss.x-112+32; e.y=boss.y; }
      else if(!e.ctr)e.ctr=1;
      if(e.ctr){ e.x=boss.x-112+32;
        if(e.ctr<=18)e.y=boss.y+e.ctr;
        else if(e.ctr<=36)e.y=boss.y-e.ctr+18;
        // ctr37：x照更新、y保留舊值(0x413e13)，ctr歸零次幀重啟
        e.ctr=e.ctr>=37?0:e.ctr+1; }
    }else{ // seq5：flyFlag決策期首幀觸發（該幀舊幀正常偏移），其後偏移至ctr18、37重置(0x413cda)
      const off=e.frame===14;
      e.x=boss.x-112+(off?160:135)+32; e.y=boss.y+(off?-48:-40);
      if(boss.flyFlag&&!e.ctr){ e.frame=14; e.ctr=1; }
      if(e.ctr){ if(e.ctr===18)e.frame=13; e.ctr=e.ctr>=37?0:e.ctr+1; }
    }
    return;
  }
  if(e.kind==='wall'&&e.age<=1)return; // wall首update timer0->1直接return不疊高(0x413b9a)；fly生成當幀即移動
  if(e.kind==='wall'){ // seq4直柱：32px/幀疊高、存活130幀(0x413b9a)
    if(e.leftCol)boss.wallT++;
    if(boss.wallT>=130){ e.state='gone'; return; }
    const seg=Math.floor(boss.wallT/5)%2===0?0:2; // 每5幀段切換幀10,8/11,9
    e.frame=[10,8,11,9][seg+(e.wallClone?1:0)];
    if(e.chain){
      if(boss.wallLeft>0){
        spawnShadow(boss,'wall',{x:e.x,y:e.y,frame:8,chain:1,leftCol:false,wallClone:true});
        if(--boss.wallLeft===0)e.y-=32; // 計數歸零該幀多減一次(0x413c1c起)
        if(boss.wallLeft>0)e.y-=32;
      }
      e.chain=0;
    }
    return;
  }
  // fly seq0..3：參數直線，主軸6px/幀、副軸累積比例定位(0x413609起)
  if(e.vert){
    e.y+=e.dirY*6;
    e.x=e.startX+32+e.dirX*Math.trunc(e.acc*e.dx/Math.max(1,e.dy)); e.acc+=6; // 副軸公式dx=1亦適用(0x413aee)
  }else{
    e.x+=e.dirX*6;
    e.y=e.startY+e.dirY*Math.trunc(e.acc*e.dy/Math.max(1,e.dx)); e.acc+=6;
  }
  const lx=e.x-32; // 刪除邊界依seq
  if(e.seq===0||e.seq===3){ if(lx<0||e.y-64>480)e.state='gone'; }
  else if(e.seq===1){ if(lx<0||e.y<0)e.state='gone'; }
  else if(e.seq===2){ if(lx>640||e.y<0)e.state='gone'; }}
const PROLOGUE_SHOOTERS={HEDGE:1,ROACH:1,PINCER:1,YACARE:1,PIRATE:1}; // timer於update prologue每幀累加（含drop/pause/trapped/death、凍結除外）
const EDGE_EQ0={HEDGE:1,SNAKE:1,SNAIL:1,ROACH:1,CHILO:1,SCORPION:1,CRAB:1,PINCER:1,YACARE:1,PIRATE:1,BLONE:1};
const EDGE_FALL={ROACH:1,PIRATE:1,TREEMAN:1,FIGHTER:1}; // 邊緣1/3走出掉落
const PASS_FLIP={BKMAN:1,CHAMAN:1,CRAB:1,DRAGON:1,FIGHTER:1,MAGICER1:1,MAGICER2:1,MASKMAN:1,OX:1,PINCER:1,PIRATE:1,TREEMAN:1,WARRIOR:1,WIZARD:1,YACARE:1}; // 穿底計數14型
const NO_LAND_MOVE={BKMAN:1,CHAMAN:1,DRAGON:1,FIGHTER:1,MAGICER1:1,MAGICER2:1,MASKMAN:1,OX:1,PINCER:1,PIRATE:1,WARRIOR:1,WIZARD:1}; // 落地幀不水平移動、跳tail判定
function enemyTurn(e){ e.dir*=-1; e.anim=0; } // 無轉向停頓（Step13）
function walkingStep(e,speed){ // 邊緣底中心GetAttr8、撞牆底角GetAttr1/3
  if(e.falling){
    if(e.y<0)e.passFlag=true; // falling中y<0設穿底旗標
    if(cellAt(e.x,e.y)===1){ e.y=Math.floor(e.y/16)*16; e.falling=false; e.onGround=true; e.passFlag=false; e.anim=0; // 落地animCtr歸零
      if(NO_LAND_MOVE[e.type])return true; } // 落地幀不水平移動（射手tail判定在updateWalker續行）
    else{ const prevY=e.y; e.y+=4;
      if(PASS_FLIP[e.type]&&e.passFlag&&prevY<=480&&e.y>480){ // 穿底計數：pass>1時x反向移8、不翻向
        if(++e.passT>1){ e.x-=e.dir*8; e.passT=1; } }
      return false; }
    // 其餘型落地同幀續水平移動
  }else{ // 邊緣判定：中心出界以邊欄格判定、y超界cellAt回2（EQ0不翻向、!=1翻向）
    const c=cellAt(clamp(e.x,0,639),e.y);
    const shouldTurn=EDGE_EQ0[e.type]?c===0:c!==1;
    if(shouldTurn){
      if(EDGE_FALL[e.type]&&rand(3)===0){ e.falling=true; e.y+=4; return false; } // 當幀掉落
      enemyTurn(e);
    }
  }
  e.x+=e.dir*speed;
  const corner=e.x+e.dir*(e.sw/2)-(e.dir<0?1:0);
  if(cellAt(clamp(corner,0,639),e.y)===2&&
     (e.type!=='WIZARD'||cellAt(clamp(e.x,0,639),e.y)===1))enemyTurn(e); // WIZARD額外條件0x4585be
  return false;
}
function startAttack(e,dur,p){ e.mode='attack'; e.modeT=0; e.atkDur=dur||24; e.state='attack'; e.anim=0; // attack轉換animCtr歸零
  if(e.type!=='YACARE')sfx('b35');
  const spec=SHOOTERS[e.type];
  if(spec&&spec.fire.includes(0))enemyAttack(e,p,0); // 立即發射型（第一發）
}
function endAttack(e){ e.mode='walk'; e.state='walk'; e.blink=false; e.anim=0; // 回walk animCtr歸零
  if(e.type==='WARRIOR')e.falling=true; }
function enterPause(e,dur){ e.mode='pause'; e.modeT=dur; e.state='attack'; e.anim=0; }
function updateWalker(e){
  const p=targetPlayer(e);
  if(e.mode==='pause'){ e.state='attack';
    if(--e.modeT<=0){ if(e.type==='ROACH'&&rand(2)===0)e.modeT=32; // ROACH續停50%
      else{e.mode='walk';e.state='walk';e.anim=0;} }
    return; }
  if(e.mode==='attack'){
    e.state='attack'; e.modeT++;
    const spec=SHOOTERS[e.type], t=e.modeT;
    if(e.type==='MASKMAN'){ if(t<12)e.y-=6; // 上升12幀(ctr<12)
      else if(cellAt(e.x+4,e.y)===1){ e.y=Math.floor(e.y/16)*16; endAttack(e); return; } // atk寬64落地GetAttr8中心left+32=e.x+4(0x42ccc8)
      else e.y+=6; }
    else if(e.type==='WARRIOR'){ if(t<16)e.y-=4; // 上升16幀(ctr<16)
      else if(t>32&&cellAt(e.x,e.y)===1){ e.y=Math.floor(e.y/16)*16; endAttack(e); return; } // 下落段落地退出
      else e.y+=4; }
    else if(e.type==='MAGICER1'||e.type==='MAGICER2'){
      e.blink=(t<=20||(t>20&&t<=40))&&(Math.floor(t/4)%2===0);
      if(t===20){ // 閃爍20幀後瞬移最近玩家側邊驗證
        const destLeft=e.x>p.x?p.x+28:p.x-84, nx=destLeft+e.sw/2, ny=Math.floor(p.y/16)*16;
        if(destLeft>=60&&destLeft<=540&&cellAt(destLeft+32,ny)===1&&cellAt(e.x>p.x?destLeft+64:destLeft-1,ny)!==2){ // atk寬64中心+單側牆探針(0x42af28/0x42af3a)
          e.x=nx; e.y=ny; e.dir=p.x>e.x?1:-1; e.falling=false;
        }else{ e.shootT=0; e.shootTh=20; endAttack(e); return; } // 無效約20幀重試
      }
      if(t>=21&&t<=36)e.y-=4;
      else if(t>37){ if(cellAt(e.x,e.y)===1){ e.y=Math.floor(e.y/16)*16; endAttack(e); return; } e.y+=4; }
    }
    else if(e.type==='ROACH'&&e.atkDir===0){ // 跳躍變體：上升14、落平台、28結束不發射
      if(t<=14)e.y-=4;
      else if(cellAt(e.x,e.y)===1)e.y=Math.floor(e.y/16)*16;
      else e.y+=4;
    }
    if(spec&&spec.fire.includes(t)&&!(e.type==='ROACH'&&e.atkDir===0))enemyAttack(e,p,t);
    if(t>=e.atkDur)endAttack(e);
    return;
  }
  e.state='walk';
  const sp=enemySpeed(e);
  if(e.type==='SNAKE'&&e.mode==='angry'){
    e.state='attack'; e.modeT++;
    if(cellAt(e.x,e.y)===0){ e.dir*=-1; e.x+=e.dir*3*sp; e.mode='walk'; e.angry=false; return; }
    e.x+=e.dir*3*sp;
    const corner=e.x+e.dir*(e.sw/2)-(e.dir<0?1:0);
    if(corner>=0&&corner<640&&cellAt(corner,e.y)===2){ e.dir*=-1; e.mode='walk'; e.angry=false; e.anim=0; } // angry撞牆翻向並退出angry(0x454f06 state=(state+1)&1)
    if(e.modeT>=30){ e.mode='walk'; e.angry=false; }
    return;
  }
  if(e.type==='OX'&&(e.mode==='windup'||e.mode==='charge')){
    e.state='attack';
    if(e.mode==='windup'){ if(--e.modeT<=0){ e.mode='charge'; } else return; } // 第8幀即charge移動(0x42daa8)
    e.x+=e.dir*3*sp;
    const oxLeft=e.x-e.sw/2; // charge幀寬88：邊緣GetAttr8中心left+44(0x42db0b)
    if(cellAt(oxLeft+44,e.y)!==1){ e.mode='walk'; e.falling=true; return; } // 移動後邊緣判定、保持方向falling
    const corner=e.dir>0?oxLeft+88:oxLeft-1; // GetAttr3/1牆探針依charge寬88(0x42dad3/0x42db35)
    if(corner>=0&&corner<640&&cellAt(corner,e.y)===2){ e.x-=e.dir*3*sp; e.dir*=-1; e.mode='walk'; }
    return;
  }
  if(e.type==='BLONE'){ updateBlone(e,p,sp); return; }
  // walk動畫wrap觸發pause（SNAKE24/SNAIL32/ROACH25%32）
  if(!e.falling&&e.anim>0&&e.anim%16===0){
    if(e.type==='SNAKE'){ enterPause(e,24); return; } // pause seq[8-11]週期6×4=24幀(0x454db3/0x454dc5)
    if(e.type==='SNAIL'){ enterPause(e,32); return; }
  }
  if(!e.falling&&e.type==='ROACH'&&e.anim>0&&e.anim%12===0&&rand(4)===0){ enterPause(e,32); return; } // ROACH每12幀擲25%(0x41f765)
  if(e.type==='TREEMAN'){ if(!e.falling&&++e.pauseT>e.pauseTh){
    e.pauseT=0; e.pauseTh=200+rand(50); enterPause(e,40); return; } }
  if(e.type==='SNAKE'){ // angryT於prologue累加（updateEnemies）
    if(e.angryT>150&&!e.falling&&frontPlayer(e,100,-10,0)){
      e.mode='angry'; e.angry=true; e.modeT=0; e.angryT=0; e.anim=0; return; } }
  if(e.type==='OX'&&!e.falling&&frontPlayer(e,200,-20,20)){
    e.mode='windup'; e.modeT=8; e.anim=0; return; }
  const spec=SHOOTERS[e.type];
  if(spec&&!PROLOGUE_SHOOTERS[e.type])e.shootT++; // walk-only型timer於walk累加；prologue型於updateEnemies累加
  walkingStep(e,sp); // 觸發幀先walk移動再tail觸發判定
  if(spec){
    if(e.shootT>e.shootTh&&!e.falling){
      const r=rectOf(e); let tp=null, ok=false;
      switch(e.type){
        case 'HEDGE': tp=detectPlayer(e,r.l-48,r.t-150,r.r+48,r.b); ok=!!tp; break;
        case 'ROACH': tp=frontPlayer(e,120,-100,0); ok=!!tp; break;
        case 'PINCER': tp=detectPlayer(e,r.l-140,r.t-120,r.r+140,r.b); ok=!!tp; break;
        case 'YACARE': tp=detectPlayer(e,r.l-80,r.t-20,r.r+80,r.b); ok=!!tp; break;
        case 'PIRATE': tp=detectPlayer(e,0,r.t-30,640,r.b-20); ok=!!tp; break;
        case 'FIGHTER': tp=detectPlayer(e,0,r.t-30,640,r.b+30); ok=!!tp; break;
        case 'DRAGON': tp=frontPlayer(e,640,-60,60); ok=!!tp; break; // 偵測至螢幕邊緣(0x422430)
        case 'MASKMAN': tp=p; if(p.y>e.y+32)ok=true; else e.shootT=0; break; // 玩家在下方逾32才跳躍攻擊(0x42caaa)
        case 'WARRIOR': tp=p; ok=true;
          if(rand(4)===0){ e.shootT=0; e.shootTh=typeof spec.next==='function'?spec.next():spec.next;
            enterPause(e,30); return; } break;
        default: tp=p; ok=true; // BKMAN/WIZARD/MAGICER無偵測
      }
      if(ok){
        if(['PINCER','YACARE','PIRATE','MASKMAN','WARRIOR','FIGHTER'].includes(e.type))
          e.dir=tp.x<e.x?-1:1;
        e.atkDir=(e.type==='ROACH'&&tp.y<r.t-50)?0:1; // ROACH跳躍變體不發射
        e.shootT=0; e.shootTh=typeof spec.next==='function'?spec.next():spec.next;
        startAttack(e,e.atkDir===0?28:spec.dur,tp); return;
      }
    }
  }
  // 觸發判定前已 walkingStep 一次（原版每幀僅一次 update 移動）
}
function updateBlone(e,p,sp){
  // 重力/邊緣：falling落平台，邊緣翻向（0x407c4f）
  const gravity=()=>{ // 落地/邊緣GetAttr8中心：idle寬80→left+40=e.x+12(0x407d36)、chase寬56→e.x
    const cx=e.mode==='idle'?e.x+12:e.x;
    if(e.falling){ if(cellAt(cx,e.y)===1){ e.y=Math.floor(e.y/16)*16; e.falling=false; e.anim=0; }
      else e.y+=4; }
    else if(cellAt(cx,e.y)===0)e.dir*=-1;
  };
  if(e.mode==='idle'){ e.state='attack'; gravity();
    if(e.bloneT>50){ if(rand(2)===1){ e.mode='chase'; e.bloneT=100; e.falling=true; }
      else e.bloneT=0; }
    return; }
  if(e.mode==='slash'){ e.state='attack'; const t=e.bloneT;
    if(e.bloneAbove){
      if(t<=14)e.y-=4;
      else if(cellAt(e.x+20,e.y)!==1)e.y+=4; // slash寬96落地GetAttr8中心left+48=e.x+20(0x407f22)
      if(t===10)e.x+=40;
      if(t===23&&e.dir>0)e.x-=40;
      if(t>=28){ e.mode='idle'; e.bloneT=30; e.state='walk'; e.bloneLock=null;
        e.y=Math.floor(e.y/16)*16; e.x+=40; e.falling=true; }
    }else{
      if(t===5)e.x-=40;
      if(t===13)e.x+=40;
      if(t>=17){ e.mode='idle'; e.bloneT=30; e.state='walk'; e.bloneLock=null;
        if(e.dir>0)e.x-=40; e.falling=true; }
    }
    return; }
  // chase：鎖定式目標
  e.state='walk'; gravity();
  if(e.bloneLock===null){
    if(e.bloneT===200){ e.mode='idle'; e.bloneT=0; return; }
    if(e.bloneT>100){
      const tp=detectPlayer(e,e.x-e.sw/2-200,e.y-e.sh-30,e.x+e.sw/2+200,e.y+30);
      if(tp){ e.bloneLock=(tp.x-28)+(tp.x<e.x?64:-80)+e.sw/2;
        e.dir=e.bloneLock>e.x?1:-1; e.bloneAbove=(e.y-tp.y>40); e.bloneT=0; }
    }
  }
  if(e.bloneLock!==null){
    e.dir=e.bloneLock>e.x?1:-1;
    if(Math.abs(e.bloneLock-e.x)<=2*sp){
      e.mode='slash'; e.bloneT=0; e.x+=e.dir*40; e.state='attack'; e.anim=0; return; }
  }
  if(!e.falling){ e.x+=e.dir*sp;
    const corner=e.x+e.dir*(e.sw/2)-(e.dir<0?1:0);
    if(corner>=0&&corner<640&&cellAt(corner,e.y)===2){ e.dir*=-1; e.bloneLock=null; }
  }
}
function updateFlying(e){
  const p=targetPlayer(e); e.state='walk'; e.onGround=false;
  const sp=enemySpeed(e), spY=enemySpeed(e,1);
  if(e.type==='BUTFLY'){
    if(e.mode==='pause'){ e.state='attack';
      if(--e.modeT<=0){e.dir*=-1;e.mode='walk';e.age=0;} return; }
    e.x+=e.dir*sp; e.y-=spY; // 只上升不反轉(0x41c3fb)，飛出頂部由enemyWrap通用繪製wrap(0x41d710)從底部回來
    e.x=clamp(e.x,20+e.sw/2,620-e.sw/2);
    const probe=e.dir>0?e.x+e.sw/2-8:e.x-e.sw/2+7;
    if(e.age>100&&cellAt(probe,e.y)===2){e.mode='pause';e.modeT=36;e.state='attack';}
  }else if(e.type==='BAT'){
    if(e.mode==='idle'){ e.state='attack';
      if(e.batT>400){ // 鎖定最近玩家，經20幀轉場
        let best=null,bd=1e9;
        G.players.forEach((q,i)=>{ if(q.dead>0||q.gone||q.lives<=0)return;
          const dd=Math.abs(q.x-e.x)+Math.abs(q.y-e.y); if(dd<bd){bd=dd;best=i;} });
        e.batTarget=best; e.mode='trans'; e.batNext='chase'; e.modeT=0; e.batT=0; }
      return; }
    if(e.mode==='trans'){ e.state='attack';
      if(++e.modeT>=20){ e.mode=e.batNext; e.batT=320; e.chaseT=0; }
      return; }
    // chase/wander同seq
    e.chaseT++;
    if(e.batTarget!==null&&e.chaseT>=e.batLimit){
      if(rand(3)===0)e.chaseT=45; else e.batTarget=null; // 續追或遊蕩
    }
    if(e.batTarget!==null&&G.players[e.batTarget]){
      const q=G.players[e.batTarget], pLeft=q.x-28, eLeft=e.x-e.sw/2;
      if(pLeft-eLeft>sp&&eLeft+e.sw<608)e.x+=sp;
      else if(eLeft-pLeft>sp&&eLeft>32)e.x-=sp;
      if(q.y-e.y>spY)e.y+=spY; else if(e.y-q.y>spY)e.y-=spY;
    }else{
      if(e.chaseT%50===0){ e.vx=(rand(2)?1:-1)*3; e.vy=(rand(2)?1:-1)*3; }
      e.x+=(e.vx>=0?sp:-sp); e.y+=(e.vy>=0?spY:-spY);
      const eLeft=e.x-e.sw/2;
      if(eLeft+e.sw>608)e.x-=sp; if(eLeft<32)e.x+=sp;
      if(cellAt(e.x,e.y-e.sh)===9){ // ATR9必棲息
        e.batLimit=20*(2+rand(4))+rand(30);
        e.y=Math.floor(e.y/16)*16+16;
        if(cellAt(e.x,e.y-e.sh)!==9)e.y-=32;
        if(cellAt(e.x,e.y-e.sh)===1)e.y+=16;
        e.mode='trans'; e.batNext='idle'; e.modeT=0; e.state='attack';
      }
    }
  }else if(e.type==='GHOST'||e.type==='TURTLE'){ // 軌跡表逐值（0x478cd8/0x48f148）；update無y邊界，靠通用繪製wrap(0x41d710)回捲
    const left=e.x-e.sw/2; // 移動前邊界檢查
    if(left+e.sw>608)e.dir=-1; else if(left<32)e.dir=1;
    const table=e.type==='GHOST'?TRAJ.ghost:TRAJ.turtle;
    const step=table[e.trajIdx%table.length]; e.trajIdx++;
    e.x+=e.dir*step[0]; e.y+=step[1];
  }else if(e.type==='SHARK'){
    if(e.mode==='dash'){ e.state='attack'; e.modeT++;
      e.x+=e.dir*3*sp;
      const corner=e.x+e.dir*(e.sw/2);
      if(corner>=0&&corner<640&&cellAt(corner,e.y)===2){ e.x-=e.dir*3*sp; e.modeT=15; } // 撞牆設ctr15、次幀退出(0x453e62)
      else if(e.modeT>=16)e.mode='walk';
      return; }
    e.x+=e.dir*sp;
    const corner=e.x+e.dir*(e.sw/2);
    if(corner>=0&&corner<640&&cellAt(corner,e.y)===2)e.dir*=-1;
    if(e.sharkT>100){ // 交替檢查玩家，自身框擴張(-100,-20,+100,0)
      e.sharkAlt=!e.sharkAlt;
      const bx=enemyBox(e);
      const cand=G.players[e.sharkAlt?1:0]||G.players[0];
      if(cand&&cand.dead<=0&&!cand.gone){
        const pr=playerRect(cand);
        if(pr.x1<bx.x2+100&&pr.x2>bx.x1-100&&pr.y1<bx.y2&&pr.y2>bx.y1-20){
          e.mode='dash'; e.modeT=0; e.sharkT=0; e.dir=cand.x<e.x?-1:1; e.state='attack'; e.anim=0; }
      }
    }
  }else if(e.type==='FIREMON'){
    if(e.mode==='attack'){ e.state='attack'; e.modeT++;
      if(e.modeT===20||e.modeT===40)enemyAttack(e,p); // ctr20與40皆雙發(0x426d23)
      if(e.modeT>=40){e.mode='walk';e.targetX=50+rand(486)+e.sw/2;e.targetY=50+rand(366);}
      return; }
    const dx=e.targetX-e.x,dy=e.targetY-e.y; // 不吸附，停在距目標<=速度
    if(Math.abs(dx)>sp)e.x+=Math.sign(dx)*sp;
    if(Math.abs(dy)>spY)e.y+=Math.sign(dy)*spY;
    if(Math.abs(dx)<=sp&&Math.abs(dy)<=spY)startAttack(e,40);
  }
}
function updateEnemies(){
  const frozen=G.freezeT>0;
  if(G.hurryFlag===1){ if(!frozen)for(const e of G.enemies)if(!NO_HURRY[e.type])e.hurry=true;
    G.hurryFlag=3; } // 凍結中逢換速幀永久錯過(0x436482)
  G._enemyTick=(G._enemyTick||0)+1;
  if(level().stage===7){ // 7-15投射物清單先於敵人(0x430f9e)：lights用boss上一幀位置、釋放次幀轉換
    for(const s of G.shots){ if(s.lightState==null||s._pre===G._enemyTick)continue;
      s._pre=G._enemyTick; s.anim++; s.frameT=(s.frameT||0)+1;
      updateBoss7Light(s); if(--s.life<=0)s.dead=true; }
    G.shots=G.shots.filter(s=>!s.dead);
  }
  for(const e of G.enemies){
    if(e.flash>0)e.flash--;
    if(e.boss&&level().stage<=3){ // BOSS1-3自管drop/hurt/trapped計時，不走通用drop/stun還原；BOSS不被凍結
      if(e.state==='gone')continue;
      if(e.state==='trapped'){ updateBossTrapped(e); continue; }
      if(e.state!=='dying'){ e.anim++; updateBoss(e,enemySpeed(e)); continue; }
      // dying落入下方共通死亡段（spawnBossFoods）
    }
    if(e.state==='gone')continue;
    const freezeReturn=frozen&&!e.boss&&e.state!=='trapped'&&e.state!=='dying';
    if(!freezeReturn){ // prologue計時器：凍結return時不累加，其餘含drop/pause/trapped/death皆累加
      if(PROLOGUE_SHOOTERS[e.type])e.shootT++;
      if(e.type==='SNAKE')e.angryT++;
      if(e.type==='SHARK')e.sharkT++;
      if(e.type==='BLONE')e.bloneT++;
    }
    if(freezeReturn){ enemyWrap(e); continue; } // freeze僅凍一般敵非困/非死亡(prologue 0x494170)；draw wrap不分狀態照走
    e.age++; // age/timer全程累加（含drop/困泡/死亡）
    if(e.type==='BAT')e.batT++;
    if(e.boss&&processBossHurt(e))continue; // hurt flag延遲一幀結算(0x41c020)
    if(e.boss&&e.hurtFlag&&(level().stage===4||level().stage===5)&&
       (e.stunT>0||e.state==='drop'||e.state==='trapped'||e.state==='dying'))
      e.hurtFlag=false; // 受擊旗標於不可傷seq被消費清零、傷害遺失（B4/B5 update開頭判定）
    if(e.state==='trapped'){ if(e.boss)updateBossTrapped(e); continue; }
    if(e.state==='dying'){
      e.anim++; // 死亡旋轉幀推進（原版death seq每4幀）
      const idx=Math.min(e.spin,63);
      e.x+=e.deadDir*DEAD_DX[idx]; e.y=Math.max(0,e.y+DEAD_DY[idx]);
      if(e.boss){ const half={1:108,2:112,3:80,4:112,5:84,6:64,7:102}[level().stage]||e.sw/2;
        const fw=spriteSize(e.key,enemyFrame(e))[0], dst=level().stage; // 夾限[32,608-幀寬]左緣系、僅夾限處探牆反向
        if(e.x-half<32){ e.x=32+half; if(bossCell(dst<=3?31:32,(dst<=5)?e.y:e.y-16)===2)e.deadDir=1; } // mode1 cell(x-1,y)：B1-3 cell(31,y)(0x41dd02)、B4/B5 cell(32,y)，探底緣y
        if(dst<=5?e.x-half+fw>=608:e.x-half>608-fw){ e.x=608-fw+half; if(bossCell(608,dst<=5?e.y:e.y-16)===2)e.deadDir=-1; } // mode3 cell(x+w,y)=cell(608,y)、x+w>=608夾限（B1-5）
        e.spin++;
        if(e.spin>62)e.spin=40; // 索引>62回40、當幀不判食物
        else if(!e.foodDropped&&e.spin>=31&&e.y>=0&&e.y<480&&cellAt((level().stage===1||level().stage===5)?e.x-half+fw/2:e.x,e.y)===1){ // B1 mode8 cell(x+w/2,y)
          e.foodDropped=true; if(!e.noBossFood)for(let i=0;i<(e.magicFoodSets||1);i++)spawnBossFoods(e); // 探針8 cell(centerX,y)==1才生7件；MAGIC多節段各一組
          e.state='gone'; continue;
        }
        continue;
      }
      const half=(e.sw||56)/2;
      if(e.x-half<32){ e.x=32+half; if(cellAt(e.x-half-1,e.y)===2)e.deadDir*=-1; } // 僅夾限邊界探針撞牆反向(0x408169)
      if(e.x+half>608){ e.x=608-half; if(cellAt(e.x+half,e.y)===2)e.deadDir*=-1; }
      e.spin++;
      if(e.spin>62){ e.spin=40; enemyWrap(e); continue; } // 重置幀跳過食物判定(0x4081c5)
      if(!e.foodDropped&&e.spin>=31&&e.spin<=62&&e.y>=0&&e.y<480){
        const row=Math.floor(e.y/16),top=row*16;
        if(isPlatform(e.x,top+1)&&e.y>=top-6&&DEAD_DY[idx]>=0){
          e.foodDropped=true;
          G.items.push({frame:rand(30),x:e.x-e.sw/2+24,y:e.y,vy:8,rest:false,taken:false,age:0,letter:-1,rain:true,margin:64,minY:0}); // 敵死食物margin64、固定落速8、左緣位置(0x408206)
          e.state='gone'; continue;
        }
      }
      enemyWrap(e); // dying draw wrap不分狀態(0x41d710)
      continue;
    }
    if(e.state==='drop'){
      if(e.boss&&e.y<e.spawnY){ e.y+=8; e.anim++; continue; } // BOSS抵達spawnY次一update才轉態(B4 0x411f23/B5 0x414430/B7 0x418318)
      e.y+=8; e.anim++;
      if(e.y>=e.spawnY){ e.y=e.spawnY; e.state='walk'; e.anim=0; e.landed=true; e.onGround=false; e.falling=!e.boss&&!FLYING[e.type]&&e.type!=='TURTLE'&&e.type!=='FIREMON'; // drop落地animCtr歸零
        if(e.type==='BLONE')e.mode='idle'; if(e.type==='BAT')e.mode='idle';
        if(e.boss){ const st=level().stage;
          if(st===5){e.bossState='teleport';e.bossT=0;}
          else if(st===4){e.bossState='wait';e.bossT=0;}
          else if(st===7){e.bossState='walk';e.bossT=0;spawnBoss7Lights(e);} // 落地生8 orbit lights(0x418318)，門檻ctor已定
          else e.bossState='walk';
          e.bossT=0;
        }
      }
      enemyWrap(e); // drop draw wrap不分狀態(0x41d710)
      continue;
    }
    e.anim++;
    if(e.stunT>0){ e.stunT--;
      if(e.boss&&e.pendingTrap){ e.pendingTrap=false; e.prevBossState='stun'; bossToTrapped(e); continue; } // B6 cb4延後一幀trapped
      if(e.boss&&e.stunT<=0){ const st=level().stage;
        if(st===6){e.variant=0;e.bossState='attack';e.bossT=9;e.state='attack';
          e.partIdx[2]=2;e.partIdx[3]=2;buildBoss6Parts(e);}
        else if(st===5&&e.hurtCount%3===0){e.bossState='teleport';e.bossT=0;e.blink=false;e.state='attack';}
        else{e.bossState=e.prevBossState||'walk';
          e.state=e.bossState==='attack'?'attack':'walk';} }
      enemyWrap(e); continue; } // stun draw wrap不分狀態(0x41d710)
    const sp=enemySpeed(e);
    if(e.shadow){ updateShadow(e,G.enemies.find(x=>x.boss)); continue; }    if(e.boss){ updateBoss(e,sp); continue; }
    if(FLYING[e.type]||e.type==='TURTLE'||e.type==='FIREMON')updateFlying(e);
    else updateWalker(e);
    enemyWrap(e); // 全敵人通用繪製wrap，含飛行系
  }
  if(G.enemies.some(e=>e.shadow&&e.state==='gone')) // 原版刪除旗標物件離投射物清單；gone影子移除免累積/誤判
    G.enemies=G.enemies.filter(e=>!(e.shadow&&e.state==='gone'));
  for(const s of G.shots){ // 投射物update無freeze檢查、凍結中照常
    if(s._pre===G._enemyTick)continue; // 7-15 lights已先行update
    if(level().stage===7&&s.lightState!=null&&s.born===G._enemyTick)continue; // boss本幀生成lights次幀才update
    s.anim++; if(s.sheet==='shot_bs6leaf'||s.sheet==='shot_bs7light')s.frameT=(s.frameT||0)+1;
    if(s.delay>0){ s.delay--; continue; } // BS6LEAF延遲20幀不動(0x417c80)，幀照推進
    if(s.sheet==='shot_bs6leaf'&&s.aimX!=null){ // 整數參數斜線主軸8(0x417d3f)
      if(s.baseX==null){ s.baseX=s.x; s.baseY=s.y; s.k=0; }
      s.k++; const dx=s.aimX-s.baseX, dy=s.aimY-s.baseY;
      if(Math.abs(dx)<Math.abs(dy)){ s.y=s.baseY+Math.sign(dy)*8*s.k;
        s.x=s.baseX+Math.trunc(dx*8*s.k/Math.abs(dy)); }
      else if(dx===0){ s.x=s.baseX; s.y=s.baseY+Math.sign(dy)*8*s.k; } // dx==0專門分支y±8(0x417d54)
      else{ s.x=s.baseX+Math.sign(dx)*8*s.k;
        s.y=s.baseY+Math.trunc(dy*8*s.k/Math.abs(dx)); }
      const lf=s.x-36; if(lf<-75||lf>640||s.y<0||s.y>560)s.dead=true;
      continue; }
    if(s.lightState!=null){ updateBoss7Light(s); if(--s.life<=0)s.dead=true; continue; }
    if(s.aimX!=null&&!s.aimInit){ // 參數斜線：主軸step/幀、次軸等比（Bresenham近似推定）
      const dx=s.aimX-s.x,dy=s.aimY-s.y,m=Math.max(Math.abs(dx),Math.abs(dy),1);
      s.vx=s.step*dx/m; s.vy=s.step*dy/m; s.aimInit=true; }
    if(s.kind==='bs2'){ updateBs2Bomb(s); continue; }
    if(s.kind==='bs3'){ updateBs3Fire(s); continue; }
    { // 地形探針移動前判定(GetAttr mode2/7，0x41dbf0)：HEDGE (left+w/2,bottom-24)、PIRATE (left+12,bottom-12)、ROACH (left+16,bottom-16)
      if(s.hit==='top'){ const px=s.x-(s.hedgeCenter?4:0); // 中變體w=16(0x428c53)
        if(cellAt(px,s.y-8)===1||cellAt(px,s.y-8)===2)s.dead=true; }
      if(s.hit==='center'){ const py=s.sheet==='shot_pirknife'?s.y+4:s.y; // PIRATE bottom-12(0x42fe54)、ROACH bottom-16(0x444d83)
        if(cellAt(s.x,py)===1||cellAt(s.x,py)===2)s.dead=true; }
      if(s.boundKind==='pre'&&Array.isArray(s.bound)){ const w=s.sheet?spriteSize(s.sheet,0)[0]:32,lf=s.x-w/2,bt=s.y+16;
        if(lf<=s.bound[0]||lf>=s.bound[1]||bt>=s.bound[2])s.dead=true; } // WIZARD移動前含等號(0x458d2c)
      if(s.bound==='rect'&&s.boundKind==='pre4'){ const w=s.sheet?spriteSize(s.sheet,s.fixedFrame!=null?s.fixedFrame:0)[0]:32,lf=s.x-w/2,bt=s.y+16,h=s.sheet?spriteSize(s.sheet,s.fixedFrame!=null?s.fixedFrame:0)[1]:32;
        if(lf>=640||lf+w<=0||bt<=0||bt-h>=480)s.dead=true; } // HEDGE(0x428c64)/ROACH(0x444d94)移動前四邊、top依目前幀高
    }
    if(s.traj==='bolt')s.vy=Math.min(13,s.vy+0.85);
    if(s.traj==='stone')s.vy=Math.min(10,s.vy+0.65);
    if(s.skip>0)s.skip--; // DRAGON首幀不動
    else if(s.fighterShot&&!s.still){ s.x+=s.vx; // FIGHTER移動段：牆探針GetAttr3/1==2轉靜止展開30幀
      if(cellAt(s.x+(s.vx>0?16:-17),s.y+16)===2){ s.still=true; s.life=30; s.stillT=0; // 右GetAttr3 cell(left+32,bottom)、左GetAttr1 cell(left-1,bottom)(0x4268ef/0x4268f3)
        if(s.vx>0)s.x+=16; } }
    else if(s.still){ if(s.fighterShot&&++s.stillT===15){s.x-=8;s.y+=4;} } // FIGHTER ctr15修正(0x4268a4)；YACARE靜止咬合無wallFixed(0x459990)
    else if(SHOT_TRAJ[s.traj]){ const table=SHOT_TRAJ[s.traj]; // BKMAN/PINCER/WIZARD軌跡表
      let dx,dy;
      if((s.traj==='PINCER'||s.traj==='PINCER_S')&&s.trajIdx>=table.length){ dx=Math.floor(s.trajIdx/10); dy=s.trajIdx-16; }
      else{ const st=table[Math.min(s.trajIdx,table.length-1)]; dx=st[0]; dy=st[1]; }
      s.x+=s.dirSign*dx; s.y+=dy; s.trajIdx++;
      if(s.traj==='BKMAN'&&s.trajIdx>=29)s.trajIdx=18;
      if(s.traj==='WIZARD_S'&&s.trajIdx>=27)s.trajIdx=20;
    }
    else if(s.bloneRain){ s.y+=14; } // BLONE seq0雨落14px/幀(0x4156d0)
    else if(s.bloneTraj!==undefined){ // seq1六軌跡表，哨兵回捲下落段
      const tb=BLONE_TRAJ[s.bloneTraj]; let i=s.trajIdx*2;
      if(tb[i]===-127){ s.trajIdx=BLONE_LOOP[s.bloneTraj]; i=s.trajIdx*2; }
      s.x+=s.bloneDir*tb[i]; s.y+=tb[i+1]; s.trajIdx++;
    }else{ s.x+=s.vx; s.y+=s.vy; }
    s.anim++;
    if(s.accel)s.vy=Math.min(7,s.vy+0.25);
    if(s.accelX)s.vx=clamp(s.vx+s.accelX,-7,7);
    if(s.hit==='explode'&&cellAt(s.x+Math.sign(s.vx)*16,s.y+16)===2){s.vx=0;s.vy=0;s.life=Math.min(s.life,30);s.hit=null;}
    if(s.sheet==='shot_bs6leaf'){ const lf=s.x-36; if(lf<-45||lf>640||s.y<0||s.y>528)s.dead=true; } // 直線leaf出界(0x417cb9)
    if(s.bloneRain||s.bloneTraj!==undefined){ if(s.x-16>640||s.x-16<-32||s.y>672)s.dead=true; } // BLONE刪除邊界
    else if(s.bound&&s.bound!=='none'){ const w=s.sheet?spriteSize(s.sheet,s.fixedFrame!=null?s.fixedFrame:0)[0]:32, lf=s.x-w/2, bt=s.y+16;
      if(s.bound==='rect'){ // 逐型：PIRATE移動後僅左右(0x42febb)、PINCER左右+top無bottom(0x42f139)、pre4已於移動前判定
        if(s.boundKind==='postLR'){ if(lf>=640||lf+w<=0)s.dead=true; }
        else if(s.boundKind==='postLRTop'){ if(lf>=640||lf+w<=0||bt-32>=480)s.dead=true; } }
      else if(s.boundKind!=='pre'&&(lf<=s.bound[0]||lf>=s.bound[1]||bt>=s.bound[2]))s.dead=true; } // 含等號(0x407983等)
    else if(s.bound!=='none'&&s.sheet!=='shot_bs6leaf'&&(s.x<-32||s.x>672||s.y<-96||s.y>544))s.dead=true; // 出界消失；YACARE/FIGHTER無邊界(bound none)
    if(--s.life<=0)s.dead=true;
  }
  G.shots=G.shots.filter(s=>!s.dead);
}
function updateBoss7Light(s){ // BS7LIGHT update(0x419e60) state0-5；s.x=左緣+28、s.y=底緣-20
  const boss=G.enemies.find(e=>e.boss);
  s.t++;
  if(!boss){s.dead=true;return;}
  if((boss.state==='dying'||boss.state==='gone')&&(s.lightState===0||s.lightState===1)){
    if(boss.diedFromTrap){s.hidden=true;return;} // trapped死亡orbit隱藏保留(0x419eb9)
    s.dead=true;return; } // state2-5死亡後續存(0x4190c0僅orbit查flag)
  const left=boss.x-102;
  if(s.lightState===0||s.lightState===1){ // orbit定位；trapped隱藏
    const o=s.lightState===0?B7_TOP[s.orbitIdx]:B7_SIDE[s.orbitIdx];
    s.hidden=boss.state==='trapped';
    s.x=left+o[0]+28; s.y=boss.y+o[1]-20;
    if(s.pendingRelease){ s.lightState=s.pendingRelease; s.pendingRelease=0; s.t=0; s.phase=0;
      if(s.lightState===5)s.fallLimit=240+rand(208);
      if(s.lightState===4){ const q=nearestPlayerLeft(s.x-28,s.y+20); // 各顆自選最近玩家(0x41ab00)
        if(q){ s.aimX=q.x+32; s.aimY=q.y-52; } s.baseX=s.x; s.baseY=s.y; s.k=0; } }
    return; // 轉換幀不移動
  }
  s.hidden=false;
  if(s.lightState===2){ // y>300上升、停住計時>10分裂(0x41a095)
    if(s.y+20>300)s.y-=6;
    else if(++s.splitT>10){ s.dead=true;
      const offs=[[16,-56],[64,-48],[-8,-40],[8,8],[48,8],[80,-8]];
      const vels=[[-8,-8],[8,-8],[-8,-8],[-8,8],[8,8],[8,8]];
      offs.forEach((o,i)=>fireShot(boss,vels[i][0],vels[i][1],
        {x:s.x+o[0],y:s.y+o[1],life:99999,sheet:'shot_bs7light',lightState:3})); }
    return;
  }
  if(s.lightState===3){ // 反彈退回步+探針、刪除邊界(0x41a3ca)
    s.x+=s.vx; s.y+=s.vy;
    const lf=s.x-28,bt=s.y+20;
    if(lf>=564&&getAttr(lf,bt,32,32,3)===2){ s.x-=s.vx; s.vx*=-1; } // mode3 cell(x+w,y)，x+w>=639改探cell(x,y)(0x41de3a)
    else if(lf<=40&&getAttr(lf,bt,32,32,1)===2){ s.x-=s.vx; s.vx*=-1; } // mode1 cell(x-1,y)，x<=0改探cell(x+w,y)(0x41de65)
    if(bt<=40&&!(lf>240&&lf<400)){ s.y-=s.vy; s.vy*=-1; }
    if(bt>=432&&cellAt(lf+16,bt)===1){ s.y-=s.vy; s.vy*=-1; } // mode8中心
    if(s.t>300||lf>640||lf<-32||bt<0||bt>512)s.dead=true;
    return;
  }
  if(s.lightState===4){ // 參數斜線主軸step(6/10)
    s.k=(s.k||0)+1; const dx=s.aimX-s.baseX, dy=s.aimY-s.baseY, st=s.step||6;
    if(dx===0){ s.x=s.baseX; s.y=s.baseY+(dy===0?-st*s.k:Math.sign(dy)*st*s.k); } // dx=0只y移動、重合向上(0x41a509)
    else if(Math.abs(dx)<Math.abs(dy)){ s.y=s.baseY+Math.sign(dy)*st*s.k;
      s.x=s.baseX+Math.trunc(dx*st*s.k/Math.abs(dy)); }
    else{ s.x=s.baseX+Math.sign(dx)*st*s.k;
      s.y=s.baseY+Math.trunc(dy*st*s.k/Math.abs(dx)); }
    const lf=s.x-28,bt=s.y+20;
    if(lf<-56||lf>640||bt<0||bt>528)s.dead=true;
    return;
  }
  // state5：上升→頂部計時20傳送→下落對齊→timer>150刪(0x41a658)
  if(s.phase===0){ s.y-=8; if(s.y+20<=0){s.phase=1;s.t=0;} }
  else if(s.phase===1){ if(s.t>=20){ const base=[80,176,272,368,448,544][s.orbitIdx];
      s.x=base+rand(32)+28; s.y=-20;
      s.fallLimit=(s.orbitIdx===2||s.orbitIdx===3)?80:(s.fallLimit||240+rand(208));
      s.phase=2; } }
  else if(s.phase===2){ s.y+=10; const bt=s.y+20;
    if(bt>s.fallLimit&&cellAt(s.x,bt)===1){ s.y=Math.floor(bt/16)*16-20; s.phase=3; s.t=21; }
    else if(s.t>150)s.dead=true; } // 未對齊亦刪(0x41a7fb)
  else if(s.t>150)s.dead=true;
}
function updateBossTrapped(e,entry){ const st=level().stage; e.trapT++; // entry=入場幀同幀執行(B1 0x40d646)
  e.hitFlag=false; e.hurtFlag=false; e.hurtParts=[]; // trapped update清hurt flag(0x411e00型)
  const drift=(px,py)=>{ const c=bossCell(px,py); if(c===3)return[-2,0]; if(c===4)return[2,0]; if(c===5)return[0,2]; return[0,-2]; };
  if(st===1){ if(!entry)e.snapT++; // trapped中快照計時續增但不快照/不歸零(0x40e210)；入場幀helper已++
    const tw=spriteSize(e.key,e.trapT<=300?16:18)[0], tl=e.x-108; // 部分出界改探邊緣格(GetAttr 0x41dbf0)
    const d=drift(tl+tw>=639&&tl<635?tl:tl<=0&&tl+tw>5?tl+tw:tl-1,e.y); e.x+=d[0]; e.y+=d[1]; // 探針cell(x-1,y)
    const hh=spriteSize(e.key,e.trapT<=300?16:18)[1]; if(e.y<0)e.y=hh+480; // wrap依舊幀高，300幀仍200
    e.frameIdx=e.trapT<300?Math.floor(e.trapT/5)%2:2+Math.floor(e.trapT/5)%2; // 300起幀18/19
  }else if(st===2){ if(!entry)e.atkT++; // 攻擊計時含trapped（掙脫歸零）；入場幀update開頭已++
    const fw=e.trapProbeW||200, ph=e.trapProbeH||208; // 探針mode2 cell(x+width/2,y-height)，寬高為繪製幀+0x18/+0x1c(0x41dd73)：幀7/8=200/216x208、幀9=224x224
    const d=drift(e.x-112+fw/2,e.y-ph); e.x+=d[0]; e.y+=d[1];
    if(e.y<0)e.y=ph+480;
    e.frameIdx=e.trapT<300?Math.floor(e.trapT/5)%2:2; // 300幀9且不可戳
    const sz=spriteSize(e.key,bossTrappedFrame(e)); e.trapProbeW=sz[0]; e.trapProbeH=sz[1]; // 次幀繪製寬高
  }else if(st===3){ const t=e.parts[9];
    const fw=e.trapProbeW||201, fh=e.trapProbeH||197; // 守衛/探針依繪製幀寬高+0x18/+0x1c(0x410cc1)
    if(t.lx+fw>0&&t.lx<630){ const d=drift(t.lx+fw/2,t.y-fh); t.lx+=d[0]; t.y+=d[1];
      if(t.y<0)t.y=fh+480; syncPart(t); }
    t.frameIdx=e.trapT<2?t.frameIdx:(e.trapT<220?2+Math.floor(e.trapT/5)%2:4+Math.floor(e.trapT/5)%2);
    const sz=spriteSize(e.key,bossTrappedFrame(e)); e.trapProbeW=sz[0]; e.trapProbeH=sz[1];
    e.x=t.lx+80; e.y=t.y;
  }else if(st===6||st===7){ const fr=bossTrappedFrame(e),sz=spriteSize(e.key,fr),h=sz[1];
    const px=st===6?e.x-64+sz[0]/2:e.x; // B6探針主體中心(左緣+幀寬/2)(0x41dd73)
    e.trapEscapeOK=!(st===6&&e.y>448); // B6掙脫以漂移前y判定(0x4169cf)
    if(st===6&&e.trapT>=320&&e.y<=448)e.escapeDrift=[px,e.y-h]; // B6先判掙脫後漂移(0x416acf)
    else if(st===7&&e.trapT>=251){} // B7掙脫幀不漂移(0x41902f)
    else{ const d=drift(px,e.y-h); e.x+=d[0]; e.y+=d[1]; }
    if(st===6&&e.y<0)e.y=h+480; // B7 trapped無y wrap(0x418fe1)
  }else if(st===4||st===5){ if(st===4&&e.trapT<=300&&e.trapT%5===0)e.trapFrame=e.trapFrame===6?7:6; // timer300亦toggle後凍結(0x412736)
    const fh=st===4?208:spriteSize(e.key,enemyFrame(e))[1]; const px=st===4?e.x-8:e.x+20; const d=drift(px,e.y-fh); e.x+=d[0]; e.y+=d[1]; if(e.y<0)e.y=fh+480; // mode2探針cell(左緣+trapped幀寬208/2,y-h)(0x41dd73)
  }else{ const c=cellAt(e.x,e.y-e.h/2);
    if(c===3)e.x-=2; else if(c===4)e.x+=2; else if(c===5)e.y+=2; else e.y-=2;
    if(e.y<0)e.y=480; }
  if(e.trapT>=BOSS_TRAP[st]&&(st!==6||e.trapEscapeOK)){ e.hp=BOSS_HEAL_DIFF[G.difficulty][st]; // B6 y>448延後掙脫
    const savedBossT=e.bossT, savedTrapT=e.trapT; e.state='walk'; e.trapT=0; e.bossT=0; e.flashWhite=false;
    if(st===1){ e.bs=4+(Math.random()<.5?0:1); e.bossState='fall'; e.dir=e.bs&1?1:-1;
      e.landedFlag=0; e.bossJumpIdx=0; e.bt=4; e.frameIdx=0; e.animT=savedTrapT; } // 掙脫timer不重置、動畫相位續行(0x40d6d2)，探針首幀起
    else if(st===2){ e.bs=0; e.bossState='walk'; e.atkT=0; e.invuln=false; e.bossInvuln=false;
      e.frameIdx=0; e.animT=0; }
    else if(st===3){ const t=e.parts[9]; t.bs=t.saveBs&1; t.frameIdx=0; t.animT=0; e.trappedFlag=false; e.tailAtkT=0; // 掙脫frameIdx/timer歸零(0x410c3f/0x410c84)
      // 位移還原：節段回保存座標+尾位移，續飛後逐一重排(0x410c87/0x41061d)
      const dx=t.lx-(t.saveLx!=null?t.saveLx:t.lx), dy=t.y-(t.saveY!=null?t.saveY:t.y);
      for(const pt of e.parts){ if(pt.idx<9&&pt.saveLx!=null){ pt.lx=pt.saveLx+dx; pt.y=pt.saveY+dy; }
        pt.bs=pt.idx===9?t.bs:pt.bs; syncPart(pt); }
      e.requeueFlag=true; e.requeue=9;
      e.bossState='walk'; e.x=e.parts[0].lx+80; e.y=e.parts[0].y; e.dir=t.bs?1:-1;
    }
    else if(st===6){ e.bossState='vertical'; e.atkKind=0;
      if(e.escapeDrift){ const d=drift(e.escapeDrift[0],e.escapeDrift[1]); e.x+=d[0]; e.y+=d[1]; e.escapeDrift=null; }
      buildBoss6Parts(e); } // 掙脫回vertical phase0、當幀仍漂移
    else if(st===5){ e.blink=false; bossSetState(e,'teleport'); }
    else if(st===7){ bossSetState(e,'walk'); e.bossT=savedBossT; } // B7掙脫walkT/門檻/target保留(0x41902f)
    else bossSetState(e,'walk'); // B4回chase保留模式/目標
  }
}
function bossSetState(e,state){ e.bossState=state; e.bossT=0;
  e.state=(state==='attack'||state==='teleport')?'attack':'walk'; }
function updateBoss(e,sp){
  const p=targetPlayer(e), st=level().stage;
  if((st===4||st===5)&&e.hurtFlag){ e.hurtFlag=false; // ATWEAPON旗標消費：冷卻遞增前判定，不過遺失
    if(damageBoss(e)){ if(e.state==='trapped')updateBossTrapped(e,true); else if(e.bossState==='stun')e.stunT--; return; } } // trapped入場幀同幀timer++/漂移(B4 0x412717/B5 0x414aae)
  if(st>=4){ e.coolT++; if(st!==4)e.bossT++; } // B4 bossT段內管理；st1-3自管
  const toward=(cur,target,step)=>cur+clamp(target-cur,-step,step);
  if(st===1){ e.bossT++; const L=()=>e.x-108, setL=v=>{e.x=v+108;};
    const sync=()=>{ e.dir=e.bs&1?1:-1;
      e.state=e.bs===7?'drop':(e.bs===2||e.bs===3)?'attack':e.bs===12?'trapped':e.bs===6?'dying':'walk';
      e.bossState=e.bs===7?'drop':(e.bs===2||e.bs===3)?'attack':(e.bs===4||e.bs===5)?'fall':
        (e.bs===8||e.bs===9)?'stun':(e.bs===10||e.bs===11)?'jump':e.bs===12?'trapped':'walk'; };
    // 前置helper0x40e210：咬擊（非death/trapped/bite任何state）+目標快照（受傷旗標消費前）
    e.snapT++; // helper0x40e210：snapT先++，bs6/12/2/3直接return（不快照）
    if(![6,12,2,3].includes(e.bs)){
      for(const q of G.players){ if(q.gone)continue; // 原版只看指標存在，死亡/入場中玩家亦參與(0x4010fa)
        const pl=q.x-28; if(Math.abs(e.y-q.y)>=20)continue;
        const bw=spriteSize(e.key,enemyFrame(e))[0], pw=spriteSize('player_'+q.char,playerFrame(q))[0];
        const bite=(e.bs&1)?(L()+bw-pl>24&&L()+bw-pl<48):(pl+pw-L()>24&&pl-L()<48);
        if(bite){ e.bs=(e.bs&1)+2; e.frameIdx=0; e.animT=0; break; } } // 白閃不還原(0x40d2b2)、不設landed
      if(e.snapT>=100){ let q=null,bd=1e9; // bite觸發幀仍快照(0x40e36a不重查bs)，平手P2
        for(const cand of G.players){ if(cand.gone)continue;
          const d=Math.abs((cand.x-28)-L())+Math.abs(cand.y-e.y); if(d<=bd){bd=d;q=cand;} }
        if(q){ e.targetX=q.x-28; e.targetY=q.y; e.snapT=0; } } }
    if(e.hitFlag){ e.hitFlag=false; damageBoss(e);
      if(e.state==='trapped'){ updateBossTrapped(e,true); sync(); return; } } // trapped入場幀同幀執行(0x40d646)
    if(e.bs===7){ e.turnT++; // drop8/幀，y==spawnY下一update才切walk
      if(e.y===e.spawnY){ e.bs=0; e.frameIdx=0; e.landed=true; } else e.y+=8;
      sync(); return; }
    if(e.bs===8||e.bs===9){ e.turnT++; e.animT++; // hurt20，冷卻不遞增
      if(e.animT===1)e.flashWhite=true; if(e.animT===5)e.flashWhite=false;
      if(e.animT===8)e.frameIdx=1;
      if(e.animT>=20){ e.stunT=0; e.flashWhite=false;
        if(e.y===448)e.bs=e.bs&1;
        else { e.bs=4+(e.bs&1); e.vert=1; e.landedFlag=0; e.bossJumpIdx=0; e.bt=4; }
        e.frameIdx=0; e.animT=e.bs>=4?4:0; } // fall計時預設4、首幀切幀
      sync(); return; }
    e.coolT++; e.turnT++; // 冷卻僅walk/bite/fall/jump遞增
    const landProbe=w=>{ const t=Math.trunc((w||spriteSize(e.key,enemyFrame(e))[0])/3); return cellExt(L()+t,e.y)===1||cellExt(L()+2*t,e.y)===1; }; // 雙點x+w/3、x+2(w/3)(0x40d3f5)，w為切幀前舊幀寬；y>=480讀row30+稀疏格
    if(e.bs===2||e.bs===3){ if(++e.animT%4===0)e.frameIdx^=1; // bite20無投射物
      if(e.animT>=20){ e.bs=4+(e.bs&1); e.landedFlag=0; e.bossJumpIdx=0; e.bt=4; e.frameIdx=0; e.animT=4; }
      sync(); return; }
    if(e.bs===4||e.bs===5){ // fall固定y+=6，落地wait16
      if(!e.landedFlag){ const fw0=spriteSize(e.key,enemyFrame(e))[0];
        e.animT++; e.bt++; if(e.animT%5===0)e.frameIdx^=1; e.y+=6;
        // 原版無wrap(0x40d3db)：穿1-5地板空洞續落，命中row30+稀疏1格才落地，否則軟鎖照抄
        if(e.bt>=5&&landProbe(fw0)){ e.y=e.y-e.y%16; e.frameIdx=2; e.animT=0; e.bossJumpIdx=1; e.landedFlag=1; } }
      else if(++e.bossJumpIdx>15){ e.bs=e.bs&1; e.frameIdx=0; e.animT=0; }
      sync(); return; }
    if(e.bs===10||e.bs===11){ const idx=e.bossJumpIdx; // jump
      if(e.vert){ const fw0=spriteSize(e.key,enemyFrame(e))[0]; e.y+=(BOSS1_VERT[idx]||0); // 垂直表0x476708，idx>=36續讀表後bytes不clamp
        if(idx>17)e.frameIdx=1; // 後段幀13(0x40d4d6)，無wrap
        if(idx>17&&landProbe(fw0)){ e.y=e.y-e.y%16; e.bs=e.bs&1; e.frameIdx=0; e.animT=0; } }
      else{ const d=BOSS1_DIAG[Math.min(idx,BOSS1_DIAG.length-1)]; // 斜跳表0x476930
        const fw0=spriteSize(e.key,enemyFrame(e))[0]; let nl=L()+((e.bs&1)?d[0]:-d[0]);
        if(nl<32)nl=33; else if(nl>400)nl=399; setL(nl); e.y+=d[1]; // 夾限保留32/400等號(0x40d581)
        if(idx>14)e.frameIdx=1; // 後段幀15(0x40d5c2)，無wrap（原版續落讀row30+）
        if(idx>14&&landProbe(fw0)){ e.y=e.y-e.y%16; e.bs=e.bs&1; e.frameIdx=0; e.animT=0; }
        if(e.bossJumpIdx===29)e.bossJumpIdx=28; } // 尾段重複
      e.bossJumpIdx++; sync(); return; }
    // walk0/1決策表（WalkL 0x40ce6e/WalkR 0x40d063逐分支）
    const fw=spriteSize(e.key,enemyFrame(e))[0]; // 探針用切幀前舊幀寬(繪製寫入+0x18)
    if(++e.animT>5){ e.animT=0; e.frameIdx^=1; } // walk每6幀
    const dir=e.bs&1?1:-1, tx=e.targetX, ty=e.targetY;
    setL(L()+dir*6);
    if((dir>0?getAttr(L(),e.y,fw,200,6):bossCell(L()+fw/2,e.y-16))===2)setL(L()-dir*6); // 牆探針：WalkR mode6 cell(x+w,y-16)、WalkL探中心cell(x+w/2,y-16)(0x40cea7)
    const turn=()=>{ if(e.turnT>30){ e.bs^=1; e.frameIdx=0; e.animT=0; e.turnT=0; return true; } return false; };
    const jump=vert=>{ e.bs=10+(e.bs&1); e.vert=vert; e.bossJumpIdx=0; e.frameIdx=0; e.animT=0; };
    const fall=()=>{ e.bs=4+(e.bs&1); e.landedFlag=0; e.bossJumpIdx=0; e.bt=0; e.frameIdx=0; e.animT=0; }; // walk->fall +0x1c4=1、timer0，第5幀才探落地(0x40d3e4)
    const edge=()=>{ if(e.y===96)return;
      if(getAttr(L(),e.y,fw,200,dir>0?10:9)===1)return; jump(0); }; // 邊緣探針mode9/10 cell(x或x+w,y)
    const l=L();
    if(dir<0){ // WalkL
      if(ty>e.y){ if(tx<320){ if(l<120&&e.y!==448)fall(); else edge(); }
        else if(l>320&&e.y!==448)fall();
        else { e.bs=1; e.frameIdx=0; e.animT=0; } } // tx>=320且(l<=320或y=448)無條件轉WalkR不重置turnT(0x40cf01/0x40cf77)
      else if(e.y-ty>64){
        if(tx<320){ if(l<120){ if(e.y===96)edge();
            else if(e.y===448&&l<=80){ e.bs^=1; e.frameIdx=0; e.animT=0; } // 無條件轉向不重置turnT(0x40cf77)
            else jump(1); } else edge(); }
        else{ if(l>320){ if(e.y===448){ if(l<350)jump(1); }
            else if(e.y===96)turn(); else jump(1); }
          else turn(); }
      }else{ if(l<tx){ if(!turn())edge(); } else edge(); }
    }else{ // WalkR
      if(ty>e.y){
        if(tx<320){ if(l<120&&e.y!==448)fall(); else turn(); }
        else{ if(l>320&&e.y!==448)fall(); else edge(); }
      }else if(e.y-ty>64){
        if(tx<320){ if(l<120){ if(e.y===96)turn();
            else if(e.y===448&&l<=80){} else jump(1); }
          else turn(); }
        else{ if(l>320){ if(e.y===448){ if(l>=340)turn(); else jump(1); }
            else if(e.y===96)edge(); else jump(1); }
          else edge(); }
      }else{ if(l>tx){ if(!turn())edge(); } else edge(); }
    }
    sync(); return;
  }
  if(st===2){ e.bossT++; e.atkT++; const L=()=>e.x-112; // 攻擊計時每update++（含drop/hurt）
    const sync=()=>{ e.state=e.bs===4?'drop':e.bs===1?'attack':e.bs===3?'trapped':'walk';
      e.bossState=e.bs===4?'drop':e.bs===1?'attack':e.bs===2?'stun':e.bs===3?'trapped':'walk';
      e.bossInvuln=e.invuln; };
    if(e.bs===0&&++e.snapT>=200){ const q=nearestPlayerPtr(L(),e.y); // 快照僅walk(0x40f930)，目標(玩家左緣-30,y+20)、無玩家照歸零(0x40f9ff)
      if(q){ e.targetX=q.x-28-30; e.targetY=q.y+20; } e.snapT=0; }
    if(e.hitFlag){ e.hitFlag=false; damageBoss(e);
      if(e.state==='trapped'){ updateBossTrapped(e,true); sync(); return; } } // trapped入場幀同幀漂移/計時(0x40ee2f dispatch)
    if(e.bs===4){ if(e.y===e.spawnY){ e.bs=0; e.frameIdx=0; e.landed=true; } else e.y+=8;
      sync(); return; }
    if(e.bs===2){ e.animT++; // hurt20還原保存state/frameIdx，atkT/phase續行
      if(e.animT===1)e.flashWhite=true; if(e.animT===5)e.flashWhite=false;
      if(e.animT>=20){ e.bs=e.saveBs; e.frameIdx=e.saveFrame; e.stunT=0; e.flashWhite=false; } // animT=20續行不歸零
      sync(); return; }
    e.coolT++; // 冷卻僅walk/attack遞增
    if(e.bs===0){ if(++e.animT%3===0)e.frameIdx=(e.frameIdx+1)%3; // walk每3幀
      const tx=e.targetX+112; // 目標中心
      if(tx-e.x>4&&L()+224<618)e.x+=4; else if(e.x-tx>4&&L()>22)e.x-=4; // 雙軸4死區4，x守衛非夾限
      if(e.targetY-e.y>4)e.y+=4; else if(e.y-e.targetY>4)e.y-=4; // y無夾限
      e.dir=tx>=e.x?1:-1;
      if(e.atkT>=300&&L()>22&&L()+224<618&&e.y<272&&rand(3)===0){
        e.bs=1; e.frameIdx=0; e.animT=0; e.atkT=0; e.bossPhase=0; e.invuln=true; }
      sync(); return; }
    // attack bs=1：每attack update旋轉palette81-82紅/黃一次(0x40e8e4)，結束後相位殘留至下次旋轉/換關
    e.palSwap=!e.palSwap; // 繪製以boss2_alt交替；原版全域palette使背景/玩家index81-82同步閃爍未複刻（視覺級）
    const t=e.atkT;
    if(e.frameIdx!==4&&e.bossPhase===0){ // 下降段
      if(t<32&&++e.animT%3===0)e.frameIdx=(e.frameIdx+1)%3;
      if(t===1)spawnBs2Bomb(L()+84,e.y-68,0); // 甲
      if(t===32){ e.frameIdx=3; e.y+=16; }
      if(t===64)e.invuln=false; // 落地段可打
      if(t>64){ if(getAttr(e.x-112,e.y,224,208,8)!==1){ e.y+=4; } // mode8中心探針、無wrap，row30+稀疏1格可落地對齊
        else { e.y=e.y-e.y%16; e.frameIdx=4; e.bossPhase=0; e.landT=0; } }
      sync(); return; }
    if(e.frameIdx===4){ e.bossPhase++; e.landT=e.bossPhase; // 落地段
      if(e.bossPhase===30){ sfx('b35'); spawnBs2Bomb(L()+72,e.y-96,1); spawnBs2Bomb(L()+184,e.y-96,1); } // 乙丙
      if(e.bossPhase===200){ sfx('b35'); spawnBs2Bomb(L()+84,e.y-84,0); // 丁
        e.frameIdx=3; e.bossPhase=1; e.invuln=true; } // animT續行
      sync(); return; }
    { const ph=e.bossPhase; // 上升段先判後增(0x40ea4e)：ph32 y-16且anim timer歸零(0x40ea87)、ph64結束
      if(ph===32){ e.frameIdx=0; e.y-=16; e.animT=0; }
      if(ph>=64){ e.invuln=false; e.bs=0; e.atkT=0; e.bossPhase=65; } // frameIdx/animT不重置
      else{ if(ph>32&&++e.animT%3===0)e.frameIdx=(e.frameIdx+1)%3; e.bossPhase++; } }
    sync(); return;
  }
  if(st===3){ e.bossT++;
    for(const pt of e.parts){
      if(pt.bs===7)continue; // 尾trapped由updateBossTrapped處理
      if(e.trappedFlag)continue; // 其餘隱藏
      if(pt.idx===9&&e.hitFlag){ e.hitFlag=false; // 清單序：節段先更新、尾update開頭才消費hurt flag(0x4103c0)
        if(damageBoss13(e,true)&&e.state==='trapped'){ updateBossTrapped(e,true); return; } } // trapped入場幀同幀漂移/計時(0x410bdc dispatch)
      if(pt.bs===4||pt.bs===5){ // 尾hurt21 dispatch先判後增(0x410ace)，全體凍結
        if(pt.animT===0){ boss3Step(e,pt,true); e.flashWhite=true; }
        if(pt.animT===5)e.flashWhite=false;
        if(pt.animT===10)pt.frameIdx=1;
        if(pt.animT>=20){ pt.bs=pt.saveBs; pt.frameIdx=pt.saveFrame; pt.animT=21;
          if(pt.bs>=2)pt.animT=21; e.hurtFlag=false; e.stunT=0; e.flashWhite=false;
          e.bossState=pt.bs>=2?'attack':'walk'; }
        else pt.animT++;
        syncPart(pt); continue; }
      if(e.hurtFlag)continue;
      if(pt.bs===2||pt.bs===3){ pt.animT++; // 尾attack35，t=1/19自尾發BS3FIRE
        if(pt.animT%8===0)pt.frameIdx^=1;
        boss3Step(e,pt,true); // attack哨兵不設重排旗標(0x410874)
        if(pt.animT%18===1){ sfx('b35');
          spawnBs3Fire(pt.bs===2?pt.lx-32:pt.lx+160,pt.y-32,pt.bs===2?0:1); } // atkL struct16→vx-8、atkR struct15→vx+8，與朝向相同(0x410982)
        if(pt.animT>=35){ pt.bs=pt.bs&1; pt.frameIdx=0; pt.animT=0; e.bossState='walk'; }
        syncPart(pt); continue; }
      pt.animT++; // walk：頭幀8/9、尾幀0/1每8幀交替，節段固定幀
      if(pt.animT%8===0){ if(pt.idx===0)pt.frameIdx=pt.frameIdx>=5?4:5;
        else if(pt.idx===9)pt.frameIdx^=1; }
      if(e.requeueFlag&&pt.idx===e.requeue){ // 重排：完全出界才重置入場(0x41061d)
        const w=spriteSize(e.key,partFrame(pt))[0];
        if(pt.lx>=640||pt.lx+w<0){ pt.y=272; pt.bs=0; pt.table=0;
          if(pt.idx===0){ pt.lx=832; pt.traj=1; e.requeueFlag=false; e.requeue=9; }
          else if(pt.idx===9){ pt.lx=640; pt.traj=46; e.requeue--; }
          else{ pt.lx=(41-pt.idx)*20; pt.traj=pt.idx*5; e.requeue--; }
          syncPart(pt); } }
      const waiting=pt.table===0&&e.requeue!==9; // 入場表等待countdown回9(0x4106f8)
      if(!waiting)boss3Step(e,pt);
      if(pt.idx===9&&!waiting&&++e.tailAtkT>30){ const q=nearestPlayerPtr(pt.lx,pt.y); // 尾目標快照0x411950：左緣/底緣、平手P2、死亡/入場中亦參與；無玩家目標不變
        if(q){ e.tailTx=q.x-28+32; e.tailTy=q.y-32; }
        const tx=e.tailTx!=null?e.tailTx:200, ty=e.tailTy!=null?e.tailTy:200;
        if(tx<pt.lx&&pt.bs===0&&Math.abs(ty-pt.y)<50){ pt.bs=2; pt.frameIdx=0; pt.animT=0; e.tailAtkT=0; e.bossState='attack'; }
        else if(tx>pt.lx&&pt.bs===1&&Math.abs(ty-pt.y)<50){ pt.bs=3; pt.frameIdx=0; pt.animT=0; e.tailAtkT=0; e.bossState='attack'; } }
    }
    const head=e.parts[0], tail=e.parts[9];
    e.x=head.lx+80; e.y=head.y; e.dir=head.bs?1:-1;
    e.state=tail.bs>=2&&tail.bs<=3?'attack':'walk';
    return;
  }
  if(st===4){ // 海盜0x411dd0：wait100→chase→決策(地面37/飛行19)→attack30→wait；lx=e.x-112左緣、目標為原版全域座標
    if(e.spdX===undefined){e.spdX=4;e.spdY=4;e.decT=0;e.wallT=0;e.wallLeft=0;e.groundFlag=false;e.flyFlag=false;}
    const snap=(adjust)=>{ // 目標快照0x413270：最近玩家左緣Manhattan平手P2、目標(左緣+w/2,y-h/2)；只看指標存在，死亡/入場中亦參與(0x4010fa)
      let q=null,bd=1e9;
      for(const cand of G.players){ if(cand.gone)continue;
        const d=Math.abs((cand.x-28)-(e.x-112))+Math.abs(cand.y-e.y); if(d<=bd){bd=d;q=cand;} }
      q=q||p; const pw=spriteSize('player_'+q.char,playerFrame(q));
      e.targetX=q.x-28+pw[0]/2; e.targetY=q.y-pw[1]/2;
      if(!adjust)return;
      if(e.flyMode){ e.targetX=clamp(e.targetX,32,384); e.targetY=clamp(e.targetY,224,448); }
      else{
        const lx=e.x-112;
        if(lx>e.targetX)e.targetX+=e.targetX>352?-256:32;
        else e.targetX+=e.targetX<288?32:-256;
      }
    };
    if(e.bossState==='wait'){ // seq0：平台重力、100幀結束抽模式（20%地面/80%飛行）
      e.bossT++;
      if(getAttr(e.x-112,e.y,224,224,8)!==1){ e.y+=e.spdY; } else e.y=Math.floor(e.y/16)*16; // GetAttr(8)無448上限(0x411fb1)、無wrap，稀疏1格可落地
      if(e.bossT>=100){ snap(true); e.flyMode=rand(5)!==3; bossSetState(e,'walk'); } // 先以舊模式快照再抽新模式(0x411fe4)
      return; }
    if(e.bossState==='attack'){ // seq2：31幀(timer0生影子..timer30回wait)、首幀播B35生影子
      e.bossT++;
      if(e.bossT===1){ sfx('b35');
        if(e.flyMode)spawnShadow(e,'fly',{seq:e.atkKind}); // 象限atkKind0-3直接對seq0-3
        else{ e.wallT=0; e.wallLeft=Math.trunc((e.y-56)/32)*2;
          spawnShadow(e,'wall',{x:e.x-112-56+32,y:e.y,frame:10,chain:1,leftCol:true});
          spawnShadow(e,'wall',{x:e.x-112+224+32,y:e.y,frame:10,chain:1,leftCol:false}); } }
      if(e.bossT>=31)bossSetState(e,'wait');
      return; }
    // chase seq1：雙軸獨立分級10/7/5/4、距離>現速度才動、越界退步（不夾限）
    let moved=false;
    const tier=d=>d>200?10:d>100?7:d>50?5:d>20?4:null;
    let lx=e.x-112;
    if(e.targetX-lx>e.spdX){ const t=tier(e.targetX-lx); if(t)e.spdX=t; moved=true; // 嘗試移動即計moved、邊界退回亦然
      if(lx+e.spdX+224<=608)e.x+=e.spdX; }
    else if(lx-e.targetX>e.spdX){ const t=tier(lx-e.targetX); if(t)e.spdX=t; moved=true;
      if(lx-e.spdX>=32)e.x-=e.spdX; }
    if(e.flyMode){ // 垂直僅飛行模式
      if(e.targetY-e.y>e.spdY){ const t=tier(e.targetY-e.y); if(t)e.spdY=t; moved=true;
        if(e.y+e.spdY<=448)e.y+=e.spdY; }
      else if(e.y-e.targetY>e.spdY){ const t=tier(e.y-e.targetY); if(t)e.spdY=t; moved=true;
        if(e.y-e.spdY-224>=0)e.y-=e.spdY; }
    }
    e.dir=e.targetX>=lx?1:-1;
    if(moved)e.bossT++; // +0x3c僅移動幀遞增
    if(moved&&e.bossT<=180)return;
    // 決策0x412213起：移動幀>180或未移動立即進
    if(!e.flyMode){ // 地面：落地後等37幀
      if(getAttr(e.x-112,e.y,224,224,8)!==1){ e.y+=e.spdY; return; } // 無448上限(0x412244)、無wrap
      e.y=Math.floor(e.y/16)*16; e.groundFlag=true;
      if(++e.decT>36){ e.decT=0; e.groundFlag=false; e.spdX=4; e.spdY=4; bossSetState(e,'attack'); }
    }else{ // 飛行：等19幀、重快照不夾限、算象限
      e.flyFlag=true;
      if(++e.decT>18){ e.decT=0; e.flyFlag=false; snap(false);
        e.atkKind=(e.targetX>e.x-112+192?2:0)+(e.targetY>e.y-64?1:0);
        e.spdX=4; e.spdY=4; bossSetState(e,'attack'); }
    }
    return;
  }
  if(st===5){ // 面具0x4142d0：teleport100→patrol±4→shoot6波/hop→teleport
    if(e.bossState==='teleport'){ // seq3：第50幀六點換位、偶數幀閃爍、接觸跳過/不可傷
      if(e.bossT%2===0)e.blink=!e.blink;
      if(e.bossT===50){ const pts=[[164,192],[204,448],[244,448],[444,448],[484,192],[244,96]];
        const q=pts[rand(6)]; e.x=q[0]; e.y=q[1]; } // 表0x4777b0左緣+84換算中心
      if(e.bossT>=100){ e.blink=false; bossSetState(e,'walk');
        e.atkKind=e.y===192?100:200+rand(200); } // 攻擊倒數（bossT計至atkKind等價）
      return; }
    if(e.bossState==='attack'){
      if(e.atkKind===1){ // shoot seq1：每5幀一波共6波、B35每波
        if(e.bossT%5===0){ sfx('b35'); const wave=e.bossT/5;
          if(e.y===96){ // 上層雨落型：x=波次*100-rand30左緣、y=-rand100
            fireShot(e,0,14,{x:wave*100-rand(30)+16,y:-rand(100),life:9999,sheet:'shot_bs5blone',bloneRain:true});
          }else{ // 下層軌跡型左右雙發：左緣=本體中心x、y=本體y-幀高、表索引wave-1
            const lx=e.x-84, sy=e.y-184;
            if(lx>80)fireShot(e,0,0,{x:e.x+12,y:sy,life:9999,sheet:'shot_bs5blone',bloneTraj:wave-1,bloneDir:-1}); // 生成左緣=lx+80
            if(lx<400)fireShot(e,0,0,{x:e.x+12,y:sy,life:9999,sheet:'shot_bs5blone',bloneTraj:wave-1,bloneDir:1});
          } }
        if(e.bossT>=30){ e.blink=false; bossSetState(e,'teleport'); } }
      else{ // hop seq2：6-25上升、26-45下降、55轉shoot
        if(e.bossT>=6&&e.bossT<=25)e.y-=4; else if(e.bossT>=26&&e.bossT<=45)e.y+=4;
        if(e.bossT>=55){ e.atkKind=1; e.bossT=0; } }
      return; }
    // patrol seq0：timer第3幀才探針+移動4px（平均1.33px/幀），倒數每幀遞減(0x414528)；平台邊探針!=1翻向、牆探針==2翻向
    if(e.bossT%3===0){
      const lx=e.x-84; let flip=false;
      if(e.y===96)flip=e.dir>0?cellAt(lx+168,e.y)!==1:cellAt(lx,e.y)!==1; // mode10/9
      else if(e.y===192&&lx<320)flip=e.dir>0?cellAt(lx+168,e.y)!==1:cellAt(lx-1,e.y)===2; // mode10/1
      else if(e.y===192&&lx>320)flip=e.dir>0?cellAt(lx+168,e.y)===2:cellAt(lx,e.y)!==1; // mode3/9，lx==320不探測
      else if(e.y===448)flip=e.dir>0?cellAt(lx+168,e.y)===2:cellAt(lx-1,e.y)===2; // mode3/1
      if(flip)e.dir*=-1;
      e.x+=e.dir*4;
    }
    if(e.bossT>=e.atkKind){ const off=e.bossT%3; e.atkKind=e.y===96?1:2; bossSetState(e,'attack'); e.bossT=off; } // patrol計時不重置(0x414672)
    return;
  }
  if(st===6){ // 巨手：5部位全域狀態walk/vertical/attack(0x415ad0)、巡邏4、垂直8、leaf延遲20
    e.mainAnimT=(e.mainAnimT||0)+1; e.part2AnimT=(e.part2AnimT||0)+1;
    buildBoss6Parts(e);
    const left=e.x-64; // 主體左緣（e.x中心=左緣+64）
    if(e.bossState==='vertical'){ // phase0下降/1上升/2決策/3再上升一幀attack(0x415d2d)
      if(e.atkKind===0){ if(e.y>=448){e.align=e.y&15;e.y-=2*e.align; // 主體雙減align(0x415db3+0x415e52)
          e.mainAnimT=0;e.part2AnimT=0;
          if(rand(3)===0){e.variant=rand(2);if(e.variant===0){e.partIdx[2]=2;e.partIdx[3]=2;}
            bossSetState(e,'attack');} // align幀part4同幀phase2決策(0x415e3d)
          else{bossSetState(e,'walk');e.bossT=150-(30+rand(100));} }
        else e.y+=8; } // 先判後移(0x415d9e)
      else if(e.atkKind===1){ e.y-=8;
        if((e.y===288&&left>=192&&left<=256)||e.y===224){e.atkKind=3;e.mainAnimT=0;e.part2AnimT=0;} }
      else{ e.y-=8; e.variant=rand(2); if(e.variant===0){e.partIdx[2]=2;e.partIdx[3]=2;}
        e.mainAnimT=0;e.part2AnimT=0; bossSetState(e,'attack'); } // 主體y≈280/216依x
      buildBoss6Parts(e); return; }
    if(e.bossState==='attack'){
      if(e.bossT===10){ sfx('b35'); e.partIdx[2]=Math.min(4,e.partIdx[2]+1); e.partIdx[3]=Math.min(4,e.partIdx[3]+1);
        const part3x=left+8,part3y=e.y-32;
        const q=nearestPlayerLeft(part3x,part3y,true)||p, px=q.x+4,py=q.y-32; // 死亡玩家亦參與(0x417aa0) // target=(左緣+32,y-32)(0x417b03)
        if(e.variant===0){ for(const sd of[-50,50]) // 參數斜線目標(px±50,py)
            fireShot(e,0,0,{x:part3x+40+36,y:part3y-20,life:999,sheet:'shot_bs6leaf',delay:20,aimX:px+sd+36,aimY:py,step:8});
        }else{ const vx=part3x-px>100?-8:(px-part3x>340?8:0),vy=part3y>py?-8:8;
          const lf=vx===0?(vy<0?4:6):vx<0?(vy<0?8:12):(vy<0?10:14); // seq1..6首幀(anim表0x477cf8)
          for(const o of(vx===0?[40,160]:[32,152]))
            fireShot(e,vx,vy,{x:part3x+o+36,y:part3y-32,life:999,sheet:'shot_bs6leaf',delay:20,leafFrame:lf}); }
        buildBoss6Parts(e); }
      if(e.bossT>=30){ e.partIdx[2]=0; e.partIdx[3]=0; e.mainAnimT=0; e.part2AnimT=0;
        e.atkKind=0;bossSetState(e,'vertical'); } // 原版查part4自身y==448(0x4167d2)，part4 y=主體-32永不成立，attack結束一律vertical phase0→phase2決策
      return; }
    // walk：移動前檢查反向、無clamp(0x415c19)；計時150到0由手左緣決策
    if(e.dir>0&&left>392)e.dir=-1; else if(e.dir<0&&left<56)e.dir=1;
    e.x+=e.dir*4;
    if(e.bossT>=150){ const handX=e.x-64+118; // 移動後part4左緣(0x415cc1)
      if(handX>=224&&handX<=448){
        if(rand(2)===0){e.atkKind=1;bossSetState(e,'vertical');}
        else{e.variant=1-rand(2);if(e.variant===0){e.partIdx[2]=2;e.partIdx[3]=2;}
          e.mainAnimT=0;e.part2AnimT=0;bossSetState(e,'attack');} }
      else e.bossT=150-(30+rand(100)); } // 不在範圍計時重置30+rand100
    buildBoss6Parts(e);
    return;
  }
  if(st===7){ // 惡魔：雙軸4追target(0x41873d)、門檻rand%20→70+rand10、rand%6三型攻擊釋放/補充lights
    if(e.bossState==='attack'){
      const t=e.bossT,left=e.x-102;
      if(e.atkType===1){ // 釋放top、t25-45依序補5、t50補第6回walk、無B35
        if(t>=25&&t<=45&&t%5===0)spawnBoss7Light(e,(t-25)/5);
        if(t>=50){spawnBoss7Light(e,5);boss7Retarget(e,p);bossSetState(e,'walk');} }
      else if(e.atkType===2){ // 釋放side、t20回walk補side+B35、門檻覆寫110
        if(t>=20){sfx('b35');spawnBoss7SideLights(e,10);boss7Retarget(e,p);
          bossSetState(e,'walk');e.atkKind=110;} }
      else{ // t20生成state2 light上升分裂、B35、t25回walk
        if(t===20){sfx('b35');fireShot(e,0,-6,{x:left+32+28,y:e.y-152-20,life:99999,sheet:'shot_bs7light',lightState:2});}
        if(t>=25){boss7Retarget(e,p);bossSetState(e,'walk');} }
      return; }
    const tx=e.targetX,ty=e.targetY,left=e.x-102;
    if(Math.abs(tx-e.x)>4){ const d=tx>e.x?4:-4; // 距離<=步進不snap、邊界守衛（步進4/4推定）
      if(d>0?left+205<640:left>0)e.x+=d; }
    if(Math.abs(ty-e.y)>4){ const d=ty>e.y?4:-4;
      if(d>0||e.y-spriteSize(e.key,enemyFrame(e))[1]>0)e.y+=d; }
    e.dir=tx>=e.x?1:-1;
    if(e.bossT>e.atkKind){ const r=rand(6); e.atkKind=70+rand(10); // 先rand%6後rand%10(0x4187e1)
      e.atkType=r<=1?1:(r===2?3:2); bossSetState(e,'attack'); // 機率1/3、1/6、1/2
      if(e.atkType===1)releaseBoss7TopLights(e);
      if(e.atkType===2)releaseBoss7SideLights(e); } // B35不在進attack時播
    return;
  }
}
/* ---------- 死神（DIABLO/DEAD） ---------- */
function updateDead(){ // ctor timer200/window250/target無(0x421350)；update無freeze檢查、死神不被凍結(0x421520)
  const d=G.dead; if(!d)return;
  d.t++; d.anim++; d.timer=(d.timer==null?200:d.timer)+1;
  if(d.state==='exit'){ if(++d.exitT>60){ G.dead=null; if(musicTrack===16)setMusic(musicSavedTrack||STAGE_TRACK[level().stage]); } return; }
  const lockTarget=()=>{ let best=null,bd=1e9;
    G.players.forEach((q,i)=>{ if(q.gone)return; // 物件存在即參與、死亡動畫中亦可鎖定；同距選P2(0x421710)
      const dd=Math.abs(q.x-d.x)+Math.abs(q.y-d.y); if(dd<=bd){bd=dd;best=i;} });
    d.targetIdx=best; };
  if(d.state==='intro'){ if(d.t>=147)d.state='chase'; return; } // 入場7幀每21tick共147幀，之後靜止至timer>400
  if(d.timer>400){ lockTarget(); d.timer=0; d.cycle=(d.cycle||0)+1;
    d.window=250+40*d.cycle; } // 首選目標窗290、之後330/370…、每401幀重選
  if(d.targetIdx==null||d.timer>d.window)return;
  const p=G.players[d.targetIdx]; if(!p||p.gone)return;
  const dx=(p.x-28)-(d.x-36); // 左緣對左緣死區
  if(dx>2){ d.dir=1; d.x+=2; } else if(dx<-2){ d.dir=-1; d.x-=2; }
  if(p.y-d.y>2)d.y+=2; else if(d.y-p.y>2)d.y-=2;
}
function aliveEnemies(){ return G.enemies.filter(e=>e.state!=='gone'&&!e.shadow).length; } // remaining計全部敵人物件含dying(0x444c80)

/* ---------- 主流程：轉場（transition_research） ---------- */
function listEmpty(){ return G.enemies.every(e=>e.shadow||e.state==='gone'); } // 敵清單空（含屍體刪除後；影子屬投射物清單不擋清關）
function allLanded(){ return G.enemies.filter(e=>!e.shadow).every(e=>e.landed); }
function updatePlay(){
  G.levelFrames++;
  if(G.phase==='intro'){ // 入場泡seq10朝出生目標移動，等全敵落地（旗標0x494218）
    if(allLanded())G.landedFlag=true; // 旗標於幀首以落地狀態設定(0x430dbc)：一般關落地次幀、預落地關(BOSS3/6)首幀即成立
    G.levelT++;
    for(const p of G.players){ p.anim++; advancePlayerAnim(p); if(p.gone)updateRespawn(p); // seq10每4tick換幀；gone倒數帶入照走
      if(p.introBubble&&!G.landedFlag){ // x/y各朝目標4px/幀，距離<4不snap(0x409917)
        const dx=(p.introTX!=null?p.introTX:p.x)-p.x, dy=(p.introTY!=null?p.introTY:p.y)-p.y;
        if(Math.abs(dx)>=4)p.x+=Math.sign(dx)*4;
        if(Math.abs(dy)>=4)p.y+=Math.sign(dy)*4;
      }
    }
    if(G.landedFlag){ // 旗標成立幀只seq10->11+開phase/banner，spawner同幀尾呼叫(0x409917/0x4312b6)；位移在次幀seq11分支
      G.banner=false; G.phase='play';
      for(const p of G.players)if(p.introBubble)setSeq(p,11);
    }
    updateBubbles(); updateEnemies(); updateItems(); updateFx(); // 清單序：泡泡→敵人(0x430d80)
    for(const f of G.floats){ if(f.trsFloat&&f.t===16){f.t--;continue;} f.y-=(f.trs!=null?2:0.7); f.t--; } // 浮字首幀不移，16幀y→y-30
    G.floats=G.floats.filter(f=>f.t>0);
    return;
  }
  if(allLanded())G.landedFlag=true; // 落地旗標幀首設定(0x430dbc)，idle開局亦同
  if(G.freezeT>0)G.freezeT--;
  for(const p of G.players){
    if(p.popT>0)p.popT--;
    updatePlayer(p);
    if(G.mode!=='play')return; // GAME OVER觸發
  }
  if(G.mode!=='play')return; // 膠囊觸發競賽
  for(const p of G.players){ // 連鎖獎勵檢查(0x40a719)：chain!=0且計時>=30發放、逐件分布E2
    if(p.chain!==0&&p.chainTimer>=30){
      if(p.chain===1){
        rainItem(rand(30),8+rand(4),100+rand(100),-rand(110),50+rand(500));
        rainItem(rand(30),4+rand(4),150+rand(150),-rand(64),250+rand(300));
        rainItem(rand(30),4+rand(2),200+rand(100),-rand(128),50+rand(500)); // y=-(rand&127)(0x40a759)
        rainItem(rand(30),4+rand(4),100+rand(200),-rand(80),150+rand(50));
      }else{
        rainItem(30+rand(4),8+rand(4),100+rand(100),-rand(128),250+rand(300));
        rainItem(64,4+rand(4),150+rand(100),-rand(86),50+rand(500));
        rainItem(rand(30),4+rand(2),200+rand(100),-rand(50),150+rand(500));
        rainItem(rand(30),4+rand(4),220+rand(100),-rand(110),50+rand(500));
        rainItem(rand(30),4+rand(6),250+rand(100),-rand(64),150+rand(50));
        rainItem(rand(30),4+rand(4),100+rand(150),-rand(48),50+rand(200));
      }
      G.chainFlag=true; p.chain=0; // 計時器不重置
    }
  }
  updateBubbles();
  if(level().level===15){ updateDead(); updateEnemies(); } // sublevel15敵/投射物清單順序相反(0x430f9e)
  else updateEnemies();
  updateItems(); updateFx(); if(level().level!==15)updateDead(); // 清單序：玩家→泡泡→敵人(0x430d80)
  for(const f of G.floats){ if(f.trsFloat&&f.t===16){f.t--;continue;} f.y-=(f.trs!=null?2:0.7); f.t--; } // 浮字首幀不移，16幀y→y-30
  G.floats=G.floats.filter(f=>f.t>0);
  if(G.banner&&allLanded())G.banner=false; // 開局idle：橫幅至全敵落地消失
  /* Hurry計時每幀無條件++(0x4312b0，含dying/清關等待)；死神生成在遞增前查T==A(0x4311d1)，BOSS關除外 */
  { const at=hurryAt();
    if(!level().boss&&G.levelT===at&&!G.dead){ // 原版無既存檢查、雙死神不可達，!G.dead為等價防禦
      G.dead={x:36,y:80,dir:1,anim:0,t:0,state:'intro',timer:200,window:250,targetIdx:null,cycle:0};
      sfx('b49'); musicSavedTrack=musicTrack; setMusic(16); // 死神生成切軌16，先保存原軌0x493ef8（0x4312a9）
    }
    G.levelT++;
    if(!level().boss&&!listEmpty()){
      if(G.levelT===at-149)sfx('b101'); // 警告音draw時T==A-149(0x4363c2)
      if(G.levelT===at-12){ G.hurry=true; G.hurryFlag=1; } // 旗標1 draw設定、次幀敵update一次性換速(0x436482)
    }
  }
  /* 清關：敵清單首次空起算，第300空清單幀觸發（0x431188）；等待期可移動/吐泡/拾取/受擊 */
  const clearOld=G.clearCount; // 舊值判定：第300個空清單幀轉場(0x431188)
  if(listEmpty()&&clearOld===0){
    G.clearCount=1; G.levelT=0; G.hurry=false;
    if(G.dead&&G.dead.state!=='exit'){G.dead.state='exit';G.dead.exitT=0;}
  }
  if(G.clearHold>0)G.clearHold--; // EXTEND集滿幀設280不遞增，f+21轉場
  else if(clearOld>0||G.clearCount===1){
    G.clearCount=(clearOld===0?1:clearOld)+1;
    if(clearOld===300)advanceLevel();  }
}
function advanceLevel(){ // 下一關函式0x431450分支
  const lv=level();
  /* advance不扣命、不立即GAMEOVER(0x431450)；死亡只由respawn counter結算(0x424b40) */  G.bubbles=[];G.shots=[];G.items=[];if(G.dead&&musicTrack===16)setMusic(musicSavedTrack||STAGE_TRACK[lv.stage]);G.dead=null;G.hurry=false;G.levelT=0;G.clearCount=0; // 死神退場未播完即轉場的防殘留補償
  if(lv.boss){
    if(lv.stage>=7){ // END：音樂15→END劇情（Director score重現）→回標題
      G.storyKind='end'; startStory('end'); setMusic(15); return;
    }
    G.nextStage=lv.stage+1;
    G.mode='password'; G.pwMode='display'; G.pwResult=0; G.pwTextT=0; G.pwCycle=0; G.pwSlide=0;
    G.pwVals=(G.numPlayers===2?PW_B:PW_A)[G.nextStage].slice();
    setMusic(7); return; // PASSWORD顯示無限等待按鍵
  }
  const scrolls=Math.max(1,G.skipCount); G.skipCount=0; // EXTEND連進最多3子關
  G.scroll={fromIdx:G.levelIdx,toIdx:G.levelIdx+1,step:0,remaining:scrolls-1,
    dir:SCROLL_DIR[lv.stage],steps:SCROLL_STEPS[SCROLL_DIR[lv.stage]]};
  for(const p of G.players)if(p.lives>0&&!p.gone){ // SetIntro不snap、保留武器(0x4319d0)；物件已刪者counter續結算
    const sp=spawnPoint(p.idx,lv.stage,lv.level+1);
    p.introTX=sp.x;p.introTY=sp.y;p.introBubble=true;p.dead=0;p.popT=0;p.inv=0;setSeq(p,10); }  G.enemies=[];G.floats=[];
  G.landedFlag=false; // SetIntro清落地旗標(0x409bb7)，轉場期間keydown不寫mask
  G.mode='scroll'; // CLEAR文字只畫進back buffer從未Flip，清關直接捲動(0x431a32)
}
function updateScroll(){ // 阻塞捲動：40ms/步、4px/步，每步跑updatePlay(0x431eaf)
  const sc=G.scroll; if(!sc)return;
  G.levelT++;
  for(const p of G.players){ p.anim++; advancePlayerAnim(p);
    if(p.introBubble){ const dx=(p.introTX!=null?p.introTX:p.x)-p.x, dy=(p.introTY!=null?p.introTY:p.y)-p.y;
      if(Math.abs(dx)>=4)p.x+=Math.sign(dx)*4;
      if(Math.abs(dy)>=4)p.y+=Math.sign(dy)*4; }
  }
  sc.step++;
  if(sc.step<sc.steps)return;
  if(sc.remaining>0){
    sc.remaining--; sc.fromIdx=sc.toIdx; sc.toIdx++; sc.step=0;
  }else{
    const to=LEVELS[sc.toIdx]; G.scroll=null;
    loadLevel(sc.toIdx,{entry:'bubble',music:to.boss?'boss':'keep',keepWeapon:true,fromCurrent:true,preserveGone:true}); // 同大關音樂連續、進BOSS軌12；保留武器/位置
  }
}
function startGameOver(){ // 雙人生命皆0：先切軌10（0x424be0/0x424c86），次幀GAMEOVER載入切軌11（0x44d760），301幀→CONTINUE
  G.mode='gameoverScreen'; G.gameoverT=0; G.gameoverMusicPending=true; setMusic(10);
  G.paused=false; hideOverlays(); // 暫停中倒數結算進GAME OVER時收起暫停選單（便利UI，原版無此選單）
}
function toContinue(){ G.mode='continue'; G.continueT=0; setMusic(10); }
function continueGame(){ // 續關回死亡時同一子關、分數生命重置（0x424a30 stage/sublevel不變）
  sfx('b09');
  startGameAt(G.levelIdx);
}
function borrowLife(){ // I鍵借命（0x4235a2）：不檢查mode/人數，1P中可加入P2
  const a=G.players[0]; if(!a)return;
  let b=G.players[1];
  if(a&&a.lives<=0&&b&&b.lives>1){
    b.lives--; a.lives=1; resetPlayerStats(a); placePlayer(a,'idle',level().stage,level().level);
  }else if(a&&a.lives>1&&(!b||b.lives<=0)){
    if(!b){ b=makePlayer(1,a.char==='green'?'pink':'green'); // P2角色由0x424a30預定：P1非green->green，green->pink
      b.lives=0; G.players.push(b); G.player2=b; }
    a.lives--; b.lives=1; G.numPlayers=2; syncTouchUI();
    resetPlayerStats(b); placePlayer(b,'idle',level().stage,level().level);
  }
}
/* ---------- 主選單（menu_research） ---------- */
const MENU_ITEMS=['one','two','option','password','exit'];
function hideOverlays(){
  $('jumpMenu').classList.add('hidden'); $('pauseMenu').classList.add('hidden');
  $('btnJumpTest').classList.add('hidden'); $('compTestBar').classList.add('hidden');
}
function startBegin(skipAnim){ // BEGIN init 0x450c80：重播標題動畫、音樂軌2從頭重播。開機/END後/demo輪替後原版先軌1執行PASS\\MARK.EXE、軌3執行PASS\\STORY.EXE(0x44daaf)，但本Win11包兩檔缺失、CreateProcess失敗即返，實際no-op直接BEGIN(audit2_D §2)；skipAnim僅小遊戲測試返回用（非原版）
  G.mode='begin'; G.beginT=skipAnim?199:0; G.menuCursor=0; G.paused=false; G.bgOff={x:skipAnim?396:0,y:0};
  G.beginIdleSince=skipAnim?Date.now():null; // idle於BEGIN物件建立完成起算(0x451e57)，動畫期間不觸發demo
  hideOverlays(); setMusic(2);
}
function menuReady(){ return G.mode==='begin'&&G.beginT>=199; }
function skipBeginAnim(){ if(G.mode!=='begin'||menuReady())return false; G.beginT=199; G.bgOff.x=396; G.beginIdleSince=Date.now(); needDraw=true; return true; } // 非原版便利：按鍵/點按快速跳過首頁動畫，idle以選單就緒起算
let beginBtnShown=null; const jumpMenuEl=$('jumpMenu'), btnJumpTestEl=$('btnJumpTest'), compTestBarEl=$('compTestBar'); // 快取DOM，免每tick查表
function updateBegin(){
  G.beginT++; G.bgOff.x=2*Math.max(0,G.beginT-1); // 背景物件先畫後更新vx=2(0x450f93)：第t幀畫x=2(t-1)
  if(G.beginT>=97&&G.beginT<=169&&(G.beginT-97)%18===0)sfx('b04'); // 項目落地音t=97/115/133/151/169(0x451a96；phase0結束同幀phase1入場)
  if(G.beginT===199&&G.beginIdleSince===null)G.beginIdleSince=Date.now(); // 物件建立完成起算idle
  const show=menuReady()&&jumpMenuEl.classList.contains('hidden');
  if(show!==beginBtnShown){ beginBtnShown=show; btnJumpTestEl.classList.toggle('hidden',!show); compTestBarEl.classList.toggle('hidden',!show); }
  if(menuReady()&&G.beginIdleSince&&Date.now()-G.beginIdleSince>2800000&&jumpMenuEl.classList.contains('hidden'))
    startDemo(); // phase2待機>46分40秒進demo(0x4512ce cmp 0x2ab980)
}
function menuConfirm(){
  sfx('b09'); hideOverlays();
  const item=MENU_ITEMS[G.menuCursor];
  if(item==='one'||item==='two'){
    G.numPlayers=item==='one'?1:2; G.startStage=1; startSelect();
  }else if(item==='option'){ G.mode='option'; G.optionRow=0; G.bgOff={x:0,y:0}; }
  else if(item==='password'){
    G.mode='password'; G.pwMode='input'; G.pwVals=[0,0,0,0]; G.pwSlot=0; G.bgOff={x:0,y:0};
    G.pwAnim=null; G.pwResult=0; G.pwResultT=0; G.pwTextT=0; G.pwCycle=0; G.pwSlide=0;
  }else if(item==='exit'){ G.mode='exit'; stopMusic(); } // 原版WM_CLOSE→Stop（0x41e180），網頁顯示結束畫面（簡化）
}
function optionAdjust(dir){ // 值真的改變才動作（0x44ea30），夾住時不播B08
  const row=G.optionRow; let changed=false;
  if(row===0){ const v=clamp(G.difficulty+dir,0,2); changed=v!==G.difficulty; G.difficulty=v; }
  else if(row===1){ const v=dir<0; changed=v!==musicOn; if(changed)setMusicOn(v); }
  else if(row===2){ const v=dir<0; changed=v!==soundOn; if(changed){sfx('b08');setSoundOn(v);} } // 先播B08後套用(0x44ed11)
  if(changed&&row!==2)sfx('b08');
}
function startSelect(){ // SELECT init 0x4530c0：音樂軌4、P1綠/P2藍初始
  G.mode='select'; G.selIdx=[1,2]; G.selConfirmed=[false,false]; G.bgOff={x:0,y:0}; setMusic(4);
}
function selectMove(who,dir){
  if(G.selConfirmed[who])return;
  let idx=G.selIdx[who];
  do{ idx=(idx+dir+4)%4; }while(G.numPlayers===2&&idx===G.selIdx[1-who]); // 不能選對方角色
  G.selIdx[who]=idx; sfx('b08');
}
function selectConfirm(who){
  if(G.selConfirmed[who])return;
  G.selConfirmed[who]=true; sfx('b09');
  if(G.numPlayers===1||(G.selConfirmed[0]&&G.selConfirmed[1])){
    G.players=[makePlayer(0,CHAR_ORDER[G.selIdx[0]])];
    if(G.numPlayers===2)G.players.push(makePlayer(1,CHAR_ORDER[G.selIdx[1]]));
    G.player=G.players[0]; G.player2=G.players[1]||null;
    const idx=LEVELS.findIndex(l=>l.stage===G.startStage&&l.level===1);
    startGameAt(idx>=0?idx:0); // 密碼進關不經PASS/MAP、分數生命重置
  }
}
function passwordConfirm(){ // 判定0x450520：先A表後B表
  if(G.pwResult===1)return; // 成功後再按Enter不重判定（不複刻原版stage誤設bug）
  const eq=a=>a.every((v,i)=>v===G.pwVals[i]);
  for(let st=1;st<=7;st++)if(eq(PW_A[st])){
    G.numPlayers=1;G.startStage=st;G.pwResult=1;sfx('b09');return; } // 成功不重置counter，OK顯示18-48幀依相位
  for(let st=1;st<=7;st++)if(eq(PW_B[st])){
    G.numPlayers=2;G.startStage=st;G.pwResult=1;sfx('b09');return; }
  G.pwResult=2; G.pwTextT=50; sfx('b98'); // 失敗counter=50立即滑入（0x450520），無次數限制
}
function updatePassword(){ // help/OK/ERROR 48幀相位：30靜態+滑動offset0,16..256+reset幀(0x44fe30)
  G.pwTextT++; G.bgOff.x+=2; G.bgOff.y-=2; // PASSWORD背景(+2,-2)捲動
  if(G.pwAnim&&++G.pwAnim.t>=12)G.pwAnim=null; // 卡片裁切揭示12幀（0x44fc10，offset0..176含靜態末幀）
  if(G.pwTextT>30){
    if((G.pwSlide||0)>=272){ G.pwSlide=0; G.pwTextT=0; G.pwCycle=((G.pwCycle||0)+1)%3;
      if(G.pwResult===1){ startSelect(); return; }
      G.pwResult=0;
    }else{ G.pwSlideDraw=G.pwSlide||0; G.pwSlide=(G.pwSlide||0)+16; } // 先畫目前offset再+16
  }else G.pwSlideDraw=0;
}
function passwordAdvance(){ // 顯示模式按鍵後：音樂14→PASS劇情（Director score重現）→MAP
  setMusic(14); G.storyKind='pass'; startStory('pass'+(G.nextStage-1));
}
function storyAdvance(){
  if(G.storyKind==='end'){ startBegin(); return; } // END返回原版設模式1重走軌1 MARK→軌3 STORY→BEGIN軌2(0x4318be)，本包缺兩EXE實際no-op直接BEGIN(audit2_D §2)
  G.mode='map'; G.mapWait=-1; setMusic(6);
  const from=MAP_POS[clamp(G.nextStage-2,0,5)],to=MAP_POS[clamp(G.nextStage-1,1,6)];
  G.mapIcon={x:from[0],y:from[1],tx:to[0],ty:to[1],t:0};
}
function updateMap(){ // 圖示1px/幀斜向移動、到達次幀B90+標記、到達後150幀進關、不可跳過（0x44be70）
  const m=G.mapIcon; if(!m)return;
  m.t++;
  if(G.mapWait<0){
    if(m.x!==m.tx)m.x+=Math.sign(m.tx-m.x);
    if(m.y!==m.ty)m.y+=Math.sign(m.ty-m.y);
    if(m.x===m.tx&&m.y===m.ty)G.mapWait=0; // 到達幀僅設旗標
  }else if(++G.mapWait>=1){
    if(G.mapWait===1)sfx('b90'); // 次幀播B90+建marker
    if(G.mapWait>=151){ // marker後150幀進關（原版counter至151）
      const idx=LEVELS.findIndex(l=>l.stage===G.nextStage&&l.level===1);
      G.mapIcon=null;
      loadLevel(idx>=0?idx:0,{entry:'bubble',music:'stage',preserveGone:true}); // 分數生命保留、入場泡snap、清武器
    }  }
}
function updateContinue(){
  G.continueT++;
  if(G.continueT%61===0&&G.continueT<=610)sfx('b154'); // 每數字61幀遞減
  if(G.continueT>=610)startBegin(); // 第610次update同幀離開(0x44cd90)
}

/* ---------- 獎勵競賽 RUN/FIGHT/BALL（膠囊66/67觸發，0x40bdfc rand%3） ----------
   Step12 依原版反編譯重寫：counter=全域幀計數0x49495c，狀態0發令(counter64 GO)
   1進行、2結算(次幀判定/橫幅)、3獎勵(counter%32發放)、4等待退出(counter%16或Enter)。
   競賽後返回0x431450：子關+1進下一子關、入場泡、武器清除。 */
const COMP_KINDS=['run','fight','ball'];
const CHAR_ID={green:1,pink:2,blue:3,yellow:4};
const ID_CHAR={1:'green',2:'pink',3:'blue',4:'yellow'};
function startCompete(kindIdx){
  const kind=COMP_KINDS[kindIdx%3];
  G.mode='compete'; setMusic(8); // 競賽音樂軌8
  const c={kind:kind,stage:0,t:0,frame:0,winner:-1,settled:false,rewards:null,
    act:[false,false],expect:[0,0],scores:[0,0,0,0],timer:30,
    punchQueue:[],bursts:[],keys:{}};
  if(kind==='run'){
    const laneIds=[3,4,1,2]; // 跑道角色順序(init 0x44a5a0)
    c.runners=laneIds.map((id,i)=>{
      let role='com';
      if(G.players[0]&&CHAR_ID[G.players[0].char]===id&&G.players[0].lives>0)role='p1';
      else if(G.numPlayers===2&&G.players[1]&&CHAR_ID[G.players[1].char]===id&&G.players[1].lives>0)role='p2';
      return{id:id,role:role,x:16,y:[208,280,352,424][i],anim:0};
    });
  }else if(kind==='ball'){
    // 1P無P2物件、死亡者無物件、無COM(init 0x446306/0x446728)
    c.ball=[0,1].map(i=>({active:!!G.players[i]&&G.players[i].lives>0&&(i===0||G.numPlayers===2),
      flying:false,step:0,traj:0,score:0,power:15,powerY:84,powerDir:0, // dir0=power增加(y下移)1=減少，power0-27,y=4*power+24
      timing:0,timingIdx:0,x:i?458:110,y:448,frame:38,jumpY:0}));
  }else{ // fight：座標皆左緣/底緣（原版物件慣例）
    c.balloons=[[264,128],[200,232],[328,232],[136,336],[272,336],[408,336]]
      .map(q=>({x:q[0],y:q[1],y0:q[1],type:0,step:0,frame:40}));
    c.fighters=[1,2,3,4].map((id,i)=>{
      let role='com'; // 死亡玩家的角色是COM(0x448f03)
      if(G.players[0]&&CHAR_ID[G.players[0].char]===id&&G.players[0].lives>0)role='p1';
      else if(G.numPlayers===2&&G.players[1]&&CHAR_ID[G.players[1].char]===id&&G.players[1].lives>0)role='p2';
      return{id:id,role:role,x:224+i*48,y:320,tx:null,ty:null};
    });
  }
  G.comp=c;
}
/* 小遊戲測試（非原版功能）：BEGIN 底部入口直接進 RUN/BALL/FIGHT。
   kindIdx 對應 COMP_KINDS=['run','fight','ball']（RUN=0/FIGHT=1/BALL=2）。
   進入時快照正式狀態、建立全新玩家（P1綠、2P時P2粉、lives/能力預設），
   結束/Esc 由 exitCompTest 還原快照回 BEGIN，獎勵不影響正式遊戲。 */
let compTestPlayers=1, compTestSnapshot=null;
function startCompTest(kindIdx){
  if(G.mode!=='begin'||!menuReady())return;
  compTestSnapshot={players:JSON.parse(JSON.stringify(G.players)),
    numPlayers:G.numPlayers, levelIdx:G.levelIdx, hi:G.hi};
  G.compTest=true; G.numPlayers=compTestPlayers;
  G.players=[makePlayer(0,'green')];
  if(G.numPlayers===2)G.players.push(makePlayer(1,'pink'));
  G.player=G.players[0]; G.player2=G.players[1]||null; syncTouchUI();
  hideOverlays(); beginBtnShown=false;
  startCompete(kindIdx); // 音樂軌8、角色分派依 players/numPlayers
}
function exitCompTest(){ // 測試結束/Esc：還原快照、回 BEGIN（跳過標題動畫方便連續測試）
  G.comp=null; G.compTest=false;
  if(compTestSnapshot){
    G.players=compTestSnapshot.players; G.numPlayers=compTestSnapshot.numPlayers;
    G.levelIdx=compTestSnapshot.levelIdx; G.hi=compTestSnapshot.hi;
    G.player=G.players[0]||null; G.player2=G.players[1]||null; compTestSnapshot=null;
  }
  syncTouchUI(); startBegin(true);
}
function compAlive(i){ return !!G.players[i]&&G.players[i].lives>0&&(i===0||G.numPlayers===2); }
function compPress(action){ // action: p1L/p1R/p2L/p2R/p1Hit/p2Hit/p1Step/p2Step/exit（Step=觸控按鈕：RUN交替一步/BALL射擊/FIGHT出拳）
  const c=G.comp; if(!c||G.mode!=='compete')return;
  if(action==='exit'){ if(c.stage===4)compExit(); return; } // stage4僅Enter退出
  if(c.stage!==1)return;
  let who=action.startsWith('p2')?1:0;
  /* 一方出局（lives=0，其角色在競賽中是COM，init 0x448f03）時，該方按鍵/觸控改控存活者：
     原版輸入僅依 numPlayers 分支（FIGHT 0x449aac、RUN 0x44b15f），借命加入後P2死亡，
     方向鍵/Enter會變成控制COM角色、1P角色沒動作。此為非原版便利修正，兩人存活時行為不變。 */
  if(!compAlive(who)&&compAlive(1-who))who=1-who;
  if(c.kind==='run'){
    const side=action.endsWith('Step')?c.expect[who]:(action.endsWith('L')?0:1);
    if(who===1&&G.numPlayers!==2)return;
    if(c.expect[who]===side){ c.act[who]=true; c.expect[who]=1-side; } // 必須交替，先左後右
  }else if(c.kind==='ball'){
    if(action.endsWith('Hit')||action.endsWith('Step'))ballShoot(who);
  }else if(c.kind==='fight'){
    if(!action.endsWith('Hit')&&!action.endsWith('Step'))return;
    const f=c.fighters.find(q=>q.role===(who===0?'p1':'p2'));
    if(f){ sfx('b161');
      if(!c.punchQueue.some(q=>q.id===f.id))c.punchQueue.push({id:f.id,x:f.x,y:f.y}); // 入列下一幀判定(0x449740)，無冷卻
    }
  }
}
function ballShoot(who){
  const c=G.comp,b=c.ball[who];
  if(!b||!b.active||b.flying)return;
  sfx('b32');
  const power=b.power, timing=b.timing; // power0-27、timing為上一幀儀表值
  let traj;
  if(power>=11&&power<=16&&timing<=3){ traj=0; b.score++; }
  else if(timing>=(who===0?10:9))traj=3; // P1>=10/P2>=9不對稱(0x4473f7/0x447555)
  else if(timing<=5&&(power<=7||power>=18))traj=2;
  else traj=1;
  b.flying=true; b.step=0; b.traj=traj; b.frame=38; b.jumpY=0;
  b.x=who===0?110:458; b.y=448;
}
const FIGHT_BAL_DY=[-12,-16,-20,20,16,12,0,0,0,-12,-16,-20,20,16,12];
const FIGHT_BAL_FR=[null,
 [41,42,43,44,45,46,46,46,46,45,44,43,42,41,40],
 [41,42,43,44,47,48,48,48,48,47,44,43,42,41,40],
 [41,42,43,44,49,50,50,50,50,49,44,43,42,41,40],
 [41,42,43,44,51,52,52,52,52,51,44,43,42,41,40],
 [41,42,43,44,53,54,54,54,54,53,44,43,42,41,40]];
function fightPunch(q){ // q=入列快照{id,x,y}，下一幀update開頭處理(0x449740)
  const c=G.comp;
  if(c.frame%8!==0)c.bursts.push({x:q.x,y:q.y}); // 爆裂frame39，%8幀建立者同幀刪除
  for(const bal of c.balloons){
    if(q.x>bal.x+16&&q.x<bal.x+96&&q.y>bal.y0-96&&q.y<bal.y0-16){
      if(bal.type===0){
        const type=rand(5)+1; bal.type=type; bal.step=0;
        if(type===1){ if(c.scores[q.id-1]>=10)c.scores[q.id-1]-=10; }
        else c.scores[q.id-1]+=10*type-10; // +10/+20/+30/+40(0x449936)
      }
      break; // 第一顆矩形命中即結束，動畫中亦然
    }
  }
}
function updateFightBalloons(c){ // 氣球type3：counter%8推進15步，依type幀序+y彈動
  if(c.frame%8!==0)return;
  for(const bal of c.balloons)if(bal.type!==0){
    bal.y+=FIGHT_BAL_DY[bal.step];
    bal.frame=FIGHT_BAL_FR[bal.type][bal.step];
    if(++bal.step>=15){ bal.step=0; bal.type=0; }
  }
}
function updateFightIdle(c){ // 結算/獎勵/退出狀態物件仍更新：氣球動畫+COM移動，玩家凍結
  updateFightBalloons(c);
  for(const f of c.fighters)if(f.role==='com'&&f.tx!==null&&!(f.x===f.tx&&f.y===f.ty)){
    f.x+=clamp(f.tx-f.x,-2,2); f.y+=clamp(f.ty-f.y,-2,2);
  }
}
function updateBallMeters(b){ // 飛行中力道+時機雙凍結；發令期間照常推進
  if(!b.active||b.flying)return;
  b.timing=b.timingIdx; b.timingIdx=(b.timingIdx+1)%20;
  if(b.powerDir===0){ b.powerY+=4; b.power++; if(b.powerY>=132)b.powerDir=1; }
  else{ b.powerY-=4; b.power--; if(b.powerY<=24)b.powerDir=0; }
}
function updateBallFlight(c){ // 結算後球仍飛到重置為止
  c.ball.forEach((b,i)=>{
    if(!b.active||!b.flying)return;
    const st=BALLDATA.traj[b.traj][b.step++];
    b.x+=(i===0?st[0]:-st[0]); b.y+=st[1];
    if(b.step<=30)b.jumpY+=BALLDATA.jumpdy[b.step-1];
    if(c.frame%4===0)b.frame=b.frame>=41?38:b.frame+1;
    if(b.step>=128||b.x<0||b.x>640){ b.flying=false; b.step=0; b.x=i?458:110; b.y=448; b.jumpY=0; }
  });
}
function compSettle(){ // 進入結算狀態次幀判定+橫幅+音效
  const c=G.comp; c.settled=true;
  if(c.kind==='ball'){
    const [a,b]=c.ball;
    if(a.score===0&&b.score===0){ c.winner=2; sfx('b36'); }
    else{ c.winner=a.score<b.score?1:0; sfx('b140'); } // 同分P1勝
  }else if(c.kind==='fight'){
    let best=0;
    for(let i=1;i<4;i++)if(c.scores[i]>c.scores[best])best=i; // 同分取編號小
    const f=c.fighters[best];
    c.winner=f.role==='p1'?0:f.role==='p2'?1:2;
    sfx(c.winner===2?'b36':'b140');
  }
  // run: winner已於完賽設定，COM勝無音效
  c.stage=c.winner===2?4:3; c.t=0;
}
function compReward(){
  const c=G.comp;
  if(c.kind==='ball'){ // 雙方生命+=各自投籃分數（輸家也加，上限9，BALL專屬）
    c.ball.forEach((b,i)=>{ const pl=G.players[i];
      if(pl&&b.score>0)pl.lives=Math.min(9,pl.lives+b.score); });
  }
  c.rewards=[];
  if(c.winner===0||c.winner===1){
    const pl=G.players[c.winner], ch=CHAR[pl.char];
    const n=rand(2)+2; // 2-3件
    for(let i=0;i<n;i++){
      const type=rand(5)+1; c.rewards.push(type);
      if(type===1){ if(pl.cdHold>15){pl.cdHold-=4;pl.cdTap-=4;} }
      else if(type===2)pl.shield=Math.min(3,pl.shield+1);
      else if(type===3)pl.lives=Math.min(9,pl.lives+1);
      else if(type===4)pl.sp=Math.min(ch.spCap,pl.sp+1);
      else if(type===5)setBubSp(pl.char,Math.min(ch.bubCap,BUBSP[pl.char]+1));
    }
  }
}
function compExit(){
  if(G.compTest){ sfx('b09'); exitCompTest(); return; } // 測試模式：不進下一子關，回首頁
  sfx('b09'); G.comp=null;
  /* 0x431450競賽返回：子關遞增進下一子關(0x431637)、入場泡(SetIntro 0x409b70)、
     分數/生命/能力/護盾保留、武器清除、敵人/計時重置。膠囊不在BOSS子關生成，
     下一關跨大關/不存在為不可達防護，重載同關。 */
  const cur=level(),next=LEVELS[G.levelIdx+1];
  const idx=(next&&next.stage===cur.stage)?G.levelIdx+1:G.levelIdx;
  loadLevel(idx,{entry:'bubble',music:LEVELS[idx].boss?'boss':'stage',preserveGone:true});
}
function updateCompete(){
  const c=G.comp; if(!c)return;
  c.t++; c.frame++; // frame=原版counter 0x49495c，init清零
  if(c.frame%8===0)c.bursts=[]; // 爆裂type88於%8刪除
  if(c.stage===0){ // 發令：counter64 GO+B134（三種共用）；BALL儀表期間照常推進
    if(c.kind==='ball')for(const b of c.ball)updateBallMeters(b);
    if(c.frame>=64){ c.stage=1; c.t=0; sfx('b134'); }
    return;
  }
  if(c.stage===2){ // 結算次幀判定；物件仍更新
    if(c.kind==='ball')updateBallFlight(c);
    if(c.kind==='fight')updateFightIdle(c);
    compSettle(); return;
  }
  if(c.stage===3){ // 獎勵在counter%32==0時發放
    if(c.kind==='ball')updateBallFlight(c);
    if(c.kind==='fight')updateFightIdle(c);
    if(c.frame%32===0){ compReward(); c.stage=4; c.t=0; }
    return;
  }
  if(c.stage===4){ // Enter(compPress 'exit')或counter%16==0自動退出
    if(c.kind==='ball')updateBallFlight(c);
    if(c.kind==='fight')updateFightIdle(c);
    if(c.frame%16===0)compExit();
    return;
  }
  // stage1進行（counter65起，BALL/FIGHT共992幀至counter1056到期）
  if(c.kind==='run'){
    for(const r of c.runners){
      // 每跑道獨立（原版跑者+圖示雙物件共用latch的等價模型）：COM每幀rand%3、玩家每按+4
      if(r.role==='com')r.x+=rand(3);
      else{ const who=r.role==='p1'?0:1;
        if(c.act[who]){ r.x+=4; c.act[who]=false; } }
      if(r.x>=576){ c.winner=r.role==='p1'?0:r.role==='p2'?1:2; c.stage=2; c.t=0; return; }
      if(c.frame%4===0)r.anim=(r.anim+1)%3;
    }
  }else if(c.kind==='ball'){
    let expired=false;
    if(c.frame%32===0&&--c.timer<0){ c.timer=0; expired=true; } // 到期幀仍更新物件，次幀結算
    for(const b of c.ball)updateBallMeters(b);
    updateBallFlight(c);
    if(expired){ c.stage=2; c.t=0; }
  }else if(c.kind==='fight'){
    for(const q of c.punchQueue.splice(0))fightPunch(q); // 先處理出拳佇列
    let expired=false;
    if(c.frame%32===0&&--c.timer<0){ c.timer=0; expired=true; }
    updateFightBalloons(c);
    const pts=[[400,400],[356,84],[144,64],[240,160],[416,184],
               [160,160],[256,256],[160,288],[160,350],[432,344]]; // COM目標表index1-10
    for(const f of c.fighters){
      if(f.role==='com'){
        if(f.tx!==null&&f.x===f.tx&&f.y===f.ty)f.tx=null; // 到達：回選目標
        else if(f.tx===null){ const q=pts[rand(10)]; f.tx=q[0]; f.ty=q[1]; } // 選目標幀不移動
        else{ f.x+=clamp(f.tx-f.x,-2,2); f.y+=clamp(f.ty-f.y,-2,2); }
        if(c.frame%32===0)c.punchQueue.push({id:f.id,x:f.x,y:f.y}); // 全員同節拍出拳
      }else{
        /* 移動以「按住狀態」判定，不只靠keydown repeat事件：原版mask 0x493f2c每幀清零(0x44b849)、
           靠WM_KEYDOWN含OS autorepeat驅動；瀏覽器repeat延遲/速率不保證（甚至不發），
           只靠事件會出現按住方向鍵1P角色只動一步、COM照常移動。按住狀態為repeat串流的等價輸入，
           速度仍8px/幀。對方出局時其按鍵/觸控一併改控存活者（同compPress）。 */
        const who=f.role==='p1'?0:1, solo=G.numPlayers===2&&!compAlive(1-who)&&compAlive(who);
        const arrow={left:keys.ArrowLeft||keys.Numpad4,right:keys.ArrowRight||keys.Numpad6,
                     up:keys.ArrowUp||keys.Numpad8,down:keys.ArrowDown||keys.Numpad2};
        const wasd={left:keys.KeyA,right:keys.KeyD,up:keys.KeyW||keys.AltLeft||keys.AltRight,down:keys.KeyX};
        const held=(G.numPlayers===1||who===1)?arrow:wasd, other=who===0?arrow:wasd;
        const tks=[who===0?touch1:touch2]; if(solo)tks.push(who===0?touch2:touch1);
        const ck=d=>!!c.keys[f.role+d]||(solo&&!!c.keys[(who===0?'p2':'p1')+d]);
        const k={left:ck('Left')||held.left||(solo&&other.left)||tks.some(t=>t.left),
                 right:ck('Right')||held.right||(solo&&other.right)||tks.some(t=>t.right),
                 up:ck('Up')||held.up||(solo&&other.up)||tks.some(t=>t.joyJump||t.jump),
                 down:ck('Down')||held.down||(solo&&other.down)||tks.some(t=>t.down)};
        f.x+=k.right?8:k.left?-8:0; // 相反鍵Right/Down優先，無邊界夾限（原版）
        f.y+=k.down?8:k.up?-8:0;
      }
    }
    c.keys={}; // 方向旗標每幀消耗（原版mask清零0x44b849，靠keydown repeat驅動）
    if(expired){ c.stage=2; c.t=0; }
  }
}
function drawCompete(){
  const c=G.comp; if(!c)return;
  if(c.kind==='run')drawImg('image/runbg'+(Math.floor(c.frame/4)%2)+'.webp',0,0,640,480);
  else if(c.kind==='ball')drawImg('image/ballbg.webp',0,0,640,480);
  else drawImg('image/fightbg.webp',0,0,640,480);
  if(c.kind==='run'){
    const iconY=[156,232,304,376];
    c.runners.forEach((r,i)=>{
      drawSprite('run',r.role==='p1'?8:r.role==='p2'?9:10,r.x+28,iconY[i]); // 圖示x=跑者x+12(左緣)，寬32
      drawSprite('run',14+i*3+r.anim,r.x+28,r.y); // 跑者幀依跑道[14,17,20,23]，寬56
    });
  }else if(c.kind==='ball'){
    drawSprite('bal',33,320,280); // 籃框左緣(272,280)寬96
    c.ball.forEach((b,i)=>{
      if(!b.active)return; // 1P無P2物件、死亡者無物件、無COM
      drawSprite('bal',BALLDATA.timing[b.timing],i?616:24,136); // 時機儀表寬32
      drawSprite('bal',64,i?584:64,136); // 儀表底圖寬32
      drawSprite('bal',i?63:62,i?576:72,b.powerY); // 力道儀表寬16
      drawSprite('bal',52+Math.floor(b.score/10),(i?568:8)+16,168);
      drawSprite('bal',52+(b.score%10),(i?600:40)+16,168);
      drawSprite('bal',i?1:13,(i?488:90)+28,432+b.jumpY); // 人物幀與選角無關
      drawSprite('run',i?9:8,(i?500:102)+16,376+b.jumpY); // 角色標記
      drawSprite('bal',b.frame,b.x+32,b.y); // 球寬64，幀38-41循環
    });
    drawSprite('bal',42+Math.floor(Math.max(0,c.timer)/10),304,40);
    drawSprite('bal',42+(Math.max(0,c.timer)%10),336,40);
  }else{
    for(const bal of c.balloons)drawSprite('fight',bal.frame,bal.x+56,bal.y);
    const scorePos=[[8,64],[8,464],[536,64],[536,464]]; // 分數三位左緣
    c.fighters.forEach((f,i)=>{
      const marker=f.role==='p1'?23:f.role==='p2'?24:25;
      drawSprite('fight',marker,[56,56,584,584][i],[32,432,32,432][i]); // 四角標記
      drawSprite('fight',26+i,244+i*48,480); // 底部圖示frame26-29
      const s=String(c.scores[i]).padStart(3,'0');
      for(let k2=0;k2<3;k2++)
        drawSprite('fight',11+(s.charCodeAt(k2)-48),scorePos[i][0]+16+k2*32,scorePos[i][1]);
      const tog=Math.floor(c.frame/(f.role==='com'?4:8))%2; // COM每4幀、玩家每8幀切換身體幀
      drawSprite('fight',31+(f.id-1)*2+tog,f.x+16,f.y); // 身體frame31-38，中心=左緣+16
      drawSprite('fight',marker,f.x+16,f.y-32);
    });
    for(const b of c.bursts)drawSprite('fight',39,b.x+24,b.y);
    const tm=Math.max(0,c.timer);
    drawSprite('fight',1+Math.floor(tm/10),304,40); // 計時十位左緣(288,40)
    drawSprite('fight',1+(tm%10),336,40);           // 計時個位左緣(320,40)
  }
  if(c.stage===0){ if(!(c.frame>=32&&c.frame<48))drawSprite('run',6,328,328); } // 發令員幀32-47消失
  else if(c.stage===1&&c.frame<80)drawSprite('run',7,320,328); // GO counter64-79
  if(c.settled&&c.winner>=0)drawSprite('run',11+c.winner,328,256); // 勝者橫幅左緣(200,256)寬256
  if(c.stage===4&&c.rewards)c.rewards.forEach((type,i)=>{
    if(c.kind==='run')drawSprite('run',type,232,200+i*80); // RUN獎勵直排左緣(200,200+i*80)
    else drawSprite('run',type,232+i*80,344); // BALL/FIGHT橫排左緣(200+i*80,344)
  });
}
/* ---------- PASS/END劇情（Director score逐幀重現，pass_summary.json） ---------- */
function startStory(movie){
  const data=PASSDATA[movie];
  G.mode='story'; G.storyKind=movie==='end'?'end':'pass';
  if(!data){ G.story=null; return; }
  const frames=[];
  for(const [count,fr] of data.frames)for(let i=0;i<count;i++)frames.push(fr);
  G.story={movie:movie,data:data,frames:frames,idx:0,acc:0,wait:0,lastS1:'',lastS2:''};
  for(const f of Object.values(data.casts))img('image/'+f);
  storyEnterFrame();
}
function storyEnterFrame(){
  const st=G.story; if(!st)return;
  const fr=st.frames[st.idx]; if(!fr)return;
  const s1=fr[1],s2=fr[2];
  if(s1&&s1!==st.lastS1)sfx(s1); // sound channel變化時播放（觸發語意推定）
  if(s2&&s2!==st.lastS2)sfx(s2); // 兩聲道獨立觸發：原版刻意錯開2-3幀同音做回聲，不可因s2===s1抑制(audit2_D §3.2)
  st.lastS1=s1; st.lastS2=s2;
}
function updateStory(){
  const st=G.story;
  if(!st){ storyAdvance(); return; }
  const fr=st.frames[st.idx];
  if(!fr){ storyAdvance(); return; }
  const tempo=fr[0];
  if(tempo>=161){ // Director tempo161-255=本幀定時停留(256-tempo)秒(246=10s/253=3s/254=2s/255=1s)，一般按鍵不能提前(audit2_D §3.1)
    if(++st.wait>=(256-tempo)*30){ st.wait=0; st.idx++; storyEnterFrame(); }
    return;
  }
  const fps=tempo>0&&tempo<=120?tempo:st.data.tempo; // tempo1-120=fps（本作最高30）；128/134/135等click/音效本作未用
  st.acc+=TICK;
  while(st.acc>=1000/fps){
    st.acc-=1000/fps; st.idx++;
    if(st.idx>=st.frames.length){ storyAdvance(); return; }
    storyEnterFrame();
    const nf=st.frames[st.idx];
    if(nf&&nf[0]>=161)break; // 進入定時等待幀即停，等待幀畫面/sound已於storyEnterFrame觸發
  }
}
function drawStory(){
  const st=G.story;
  ctx.fillStyle='#000'; ctx.fillRect(0,0,W,H);
  if(!st)return;
  const fr=st.frames[Math.min(st.idx,st.frames.length-1)];
  if(!fr)return;
  for(const sp of fr[3]){
    const [cast,x,y,w,h]=sp;
    const loop=st.data.loops[cast]; // loop以cast id為key（同名Film Loop不再合併）
    if(loop){
      const lf=loop.f[st.idx%loop.f.length]; // 相位全域frame（起算方式未定案）
      for(const isp of lf){
        const file=st.data.casts[isp[0]];
        if(file)drawImg('image/'+file,x+(isp[1]-loop.c[0])-isp[3]/2,y+(isp[2]-loop.c[1])-isp[4]/2,isp[3],isp[4]); // rect中心為原點
      }
    }else{
      const file=st.data.casts[cast];
      if(file)drawImg('image/'+file,x-w/2,y-h/2,w,h);
    }
  }
}

/* ---------- 繪圖 ---------- */
function drawNum(str,x,y,big){
  const base=big?21:0, w=big?30:16;
  for(const ch of String(str)){
    if(ch>='0'&&ch<='9')drawSprite('num',base+(ch.charCodeAt(0)-48),x+w/2,y+(big?34:16));
    x+=w;
  }
  return x;
}
let hudCanvas=null,hudKey='';
function drawHUD(){ // audit_hud 1.2精確座標：無黑條、標籤128x16、分數6位、EXTEND左右緣、生命列無頭像
  const p1=G.players[0],p2=G.players[1];
  G.hi=Math.max(G.hi,p1?p1.score:0,p2?p2.score:0); // 每幀max、僅記憶體
  // HUD內容未變時貼快取（分數/生命/EXTEND變化才重畫27次小圖）
  const key=(p1?p1.score:0)+'|'+G.hi+'|'+(p2?p2.score:0)+'|'+(p1?p1.lives:-1)+'|'+(p2?p2.lives:-1)+'|'+
    (p1?p1.extend.join(''):'')+'|'+(p2?p2.extend.join(''):'');
  const blitHud=()=>{ // 只貼有內容的條帶，免全螢幕透明混合
    ctx.drawImage(hudCanvas,0,0,640,56,0,0,640,56);
    ctx.drawImage(hudCanvas,0,96,32,290,0,96,32,290);
    ctx.drawImage(hudCanvas,608,96,32,290,608,96,32,290);
    ctx.drawImage(hudCanvas,0,448,640,32,0,448,640,32); };
  if(hudCanvas&&key===hudKey){ blitHud(); return; }
  if(!hudCanvas)hudCanvas=offCanvas(640,480);
  const hg=hudCanvas.getContext('2d'); hg.clearRect(0,0,640,480);
  drawHUDTo(hg,p1,p2);
  const numIm=sprImg(SPR.num);
  hudKey=(numIm.complete&&numIm.naturalWidth)?key:''; // 數字圖未載完不快取空白HUD
  blitHud();
}
function drawHUDTo(g,p1,p2){
  const drawFrameTop=(key,frame,x,y,w,h)=>{ const s=SPR[key]; if(!s)return;
    const f=s.frames[frame<0?0:(frame>=s.frames.length?s.frames.length-1:frame)];
    const im=sprImg(s); if(im.complete&&im.naturalWidth)g.drawImage(im,f[0],f[1],f[2],f[3],x,y,w||f[2],h||f[3]); };
  drawFrameTop('num',13,16,8,128,16);
  drawFrameTop('num',15,256,8,128,16);
  drawFrameTop('num',14,496,8,128,16);
  const score=(v,x)=>{ const str=String(v%1000000).padStart(6,'0'); // 超過999999只顯示低6位
    for(let i=0;i<6;i++)drawFrameTop('num',str.charCodeAt(i)-48,x+i*16,32,16,16); };
  score(p1?p1.score:0,32); score(G.hi,272); score(p2?p2.score:0,512);
  for(let i=0;i<6;i++){ // EXTEND僅已取得字母
    if(p1&&p1.extend[i])drawFrameTop('num',32+i,0,100+i*50,32,32);
    if(p2&&p2.extend[i])drawFrameTop('num',32+i,608,100+i*50,32,32);
  }
  // 生命列一律全畫；數字=lives%10-1，lives=0時幀-1未定義→不畫數字（推定）
  drawFrameTop('num',10,16,452,16,16); // 1P橫向壓縮32→16
  drawFrameTop('num',11,48,452,16,16);
  const d1=p1?p1.lives%10-1:-1;
  if(d1>=0)drawFrameTop('num',d1,64,452,16,16);
  drawFrameTop('num',12,560,452,32,16);
  drawFrameTop('num',11,592,452,16,16);
  const d2=p2?p2.lives%10-1:-1;
  if(d2>=0)drawFrameTop('num',d2,608,452,16,16);
}
function playerFrame(p){ return PLAYER_SEQ[p.seq][Math.min(p.frameIdx,PLAYER_SEQ[p.seq].length-1)]; }
function bossTrappedFrame(e){ // 逐隻困泡段證據（bubble_report §2）
  const st=level().stage,t=e.trapT,alt=r=>Math.floor(t/r)%2;
  if(st===1)return t<300?[16,17][alt(5)]:[18,19][alt(5)]; // 300起18/19
  if(st===2)return t<300?[7,8][alt(5)]:9; // 300-310幀9
  if(st===3)return partFrame(e.parts[9]); // seq7[0,2,18,19,20,21]依尾frameIdx
  if(st===4)return e.trapFrame||6; // frameIdx起0、每跨5倍數toggle6/7、300後凍結末幀無幀8(0x4126e0)
  if(st===5)return t<250?[13,14][alt(5)]:[15,16][alt(5)];
  if(st===6)return t<300?[16,17][alt(6)]:18; // 300起PON
  return t<224?[5,6][alt(4)]:[7,8][alt(4)]; // 警告組第224幀才進(0x418ffa)
}
function enemyFrame(e){
  if(e.boss&&level().stage===6&&e.state!=='trapped'&&e.state!=='dying')return e.mainFrame!=null?e.mainFrame:13;
  if(e.boss&&level().stage<=3){ const st=level().stage; // BOSS1-3依bs/frameIdx查seq表（P11）
    if(e.state==='trapped')return bossTrappedFrame(e);
    if(e.state==='dying'){ const d=st===1?[20,21,22,23]:st===2?[10,11,12,13]:[22,23,24,25];
      return d[Math.floor(e.anim/4)%4]; } // death每4幀
    if(st===3)return partFrame(e.parts[0]); // 頭幀（節段繪製逐partFrame）
    const seqs=st===1?[[0,1],[2,3],[4,5],[6,7],[0,1,13],[2,3,15],[20,21,22,23],[0],[8,9],[10,11],[12,13],[14,15],[16,17,18,19]]
      :[[0,1,2],[0,1,2,3,4],[5,6],[7,8,9],[0],[0],[10,11,12,13]];
    const seq=seqs[clamp(e.bs,0,seqs.length-1)]||[0];
    return seq[clamp(e.frameIdx,0,seq.length-1)];
  }
  if(e.boss&&level().stage===7){ // seq表0x477da0
    if(e.state==='dying')return [9,10,11,12][Math.floor(e.spin/4)%4];
    if(e.state==='trapped')return bossTrappedFrame(e);
    if(e.bossState==='drop')return 0;
    if(e.bossState==='stun')return 4;
    if(e.bossState==='attack')return e.atkType===3?(e.bossT>=20?3:e.bossT>=10?2:1):1;
    return 0; // walk seq[0]恆frame0(anim表0x477da0)
  }
  if(e.shadow)return e.frame;
  if(e.boss&&level().stage===4){ // seq表0x4776d0：wait幀0/1每6幀、chase3、attack2、hurt4、drop0
    if(e.state==='dying')return [9,10,11,12][Math.floor(e.spin/4)%4];
    if(e.state==='trapped')return bossTrappedFrame(e);
    if(e.bossState==='wait')return Math.floor(e.bossT/6)%2?1:0;
    if(e.bossState==='attack')return 2;
    if(e.bossState==='stun')return 4;
    if(e.bossState==='drop')return 0;
    return 3;
  }
  if(e.boss&&level().stage===5){ // seq表0x477868：patrol2-4每3幀、shoot5/6、hop17/18、teleport0/1每4幀、hurt7/8、drop0
    if(e.state==='dying')return [9,10,11,12][Math.floor(e.spin/4)%4];
    if(e.state==='trapped')return bossTrappedFrame(e);
    if(e.bossState==='teleport')return Math.floor(e.bossT/4)%2;
    if(e.bossState==='stun')return e.stunT<=7?8:7;
    if(e.bossState==='attack')return e.atkKind===1?(Math.floor(e.bossT/5)%2?6:5):((e.bossT<5||e.bossT>=45)?17:18); // hop幀17→18→17
    if(e.bossState==='drop')return 0;
    return [2,3,4][Math.floor(e.bossT/3)%3];
  }
  const a=ENEMY_ANIM[e.type]||ENEMY_ANIM.BOSS1;
  if(e.state==='trapped'){
    if(e.boss)return bossTrappedFrame(e);
    const seq=(e.trapAlt&&a.trappedAlt)?a.trappedAlt:a.trapped;
    const warn=e.trapT>=224; // 警告幀：原版timer<220切0/1、>=220切2/3，anim相位換算trapT224起顯示警告幀；>250掙脫
    return seq[(warn?2:0)+(Math.floor(e.trapT/4)%2)]||seq[0]; // 每4 updates交替（牆鐘約8tick）、各隻相位
  }
  const walkSeq=e.dir>0?a.walkR:a.walkL, angrySeq=e.dir>0?a.angryR:a.angryL,
        atkSeq=a.atkL?(e.dir>0?a.atkR:a.atkL):angrySeq, t=e.modeT||0;
  if(e.state==='dying')return a.death[Math.floor(e.anim/4)%a.death.length]; // death全型週期4
  if(e.mode==='pause'){ // pause用angry seq逐型rate：SNAKE6(0x454db3)/SNAIL16/ROACH16/TREEMAN8/BUTFLY4
    if(e.type==='WARRIOR'){ const el=30-t; return angrySeq[el<5?0:el<25?1:0]; } // 手動ctr5→1、25→0(0x4578a7)
    const pr={SNAKE:6,SNAIL:16,ROACH:16,TREEMAN:8,BUTFLY:4}[e.type]||4;
    return angrySeq[Math.floor(e.anim/pr)%angrySeq.length]; }
  if(e.type==='SNAKE'&&e.mode==='angry') // angry反用walk seq週期3(0x454e5c idiv3)，與pause互換
    return walkSeq[Math.floor(e.anim/3)%walkSeq.length];
  if(e.type==='BLONE'&&e.mode==='idle')return angrySeq[Math.floor(e.anim/3)%angrySeq.length]; // idle seq[4,5]rate3
  if(e.type==='BLONE'&&e.mode==='slash')return atkSeq[0]; // slash frameIdx恆0
  if(e.type==='SHARK'&&e.mode==='dash')return walkSeq[0]; // dash無advance靜止
  if(e.type==='BAT'){ // idle walk rate3、trans rate10、chase angry rate3(0x405ddc/0x406036/0x40600f)
    if(e.mode==='trans')return walkSeq[Math.floor(e.anim/10)%walkSeq.length];
    if(e.batTarget!=null&&e.mode!=='idle')return angrySeq[Math.floor(e.anim/3)%angrySeq.length];
    return walkSeq[Math.floor(e.anim/3)%walkSeq.length]; }
  if(e.mode==='attack'||e.state==='attack'){ // attack手動排程（modeT計時）
    const idx={HEDGE:Math.floor(t/10),PINCER:Math.floor(t/10), // 週期10(0x428377/0x42e5c2)
      PIRATE:t<10?0:1,ROACH:Math.floor(t/5),YACARE:0,BKMAN:t<10?0:1, // PIRATE timer10後靜止(0x42f5af)、ROACH週期5(0x41f993)
      MASKMAN:t<1?0:t<12?1:2,WIZARD:t<8?0:1,MAGICER1:t<37?0:1,MAGICER2:t<37?0:1,
      WARRIOR:t<10?0:1,FIGHTER:t<5?0:t<10?1:t<15?2:3,DRAGON:t<8?0:1,
      FIREMON:t<10?0:t<19?1:2}[e.type];
    if(idx!=null)return atkSeq[Math.min(idx,atkSeq.length-1)];
    return atkSeq[Math.floor(e.anim/4)%atkSeq.length]; }
  if(e.type==='OX'&&(e.mode==='windup'||e.mode==='charge'))return atkSeq[e.mode==='windup'?0:1]; // windup frame0、charge frame1靜止(0x42dabb)
  if(e.angry)return angrySeq[Math.floor(e.anim/4)%angrySeq.length];
  const rate={BUTFLY:3,HEDGE:3,ROACH:3,PINCER:3,YACARE:3,PIRATE:3,SHARK:3,BKMAN:3,MASKMAN:3,
    FIGHTER:3,DRAGON:3,BAT:3,TURTLE:6}[e.type]||4; // walk週期逐型：3型cmp2、TURTLE6 cmp5、其餘4含GHOST(cmp3)
  return walkSeq[Math.floor(e.anim/rate)%walkSeq.length];
}
function drawPlayers(){
  for(const p of G.players){
    if(p.gone)continue;
    const blink=p.inv>0&&p.dead===0&&!p.introBubble&&((80-p.inv)%10)>5; // 無敵計時<80、t%10>5隱藏(0x4089e0)
    if(blink)continue;
    { const fr=playerFrame(p); drawFrameTop('player_'+p.char,fr,p.x-28,p.y-spriteSize('player_'+p.char,fr)[1]); } // 原版左緣blit：長待機64寬/入場死亡88寬不置中偏移；seq10/11幀39-42已含泡/破泡圖
    if(p.shield>0)drawSprite('diablo',(Math.min(p.shield,3)-1)*5+Math.floor(G.frame/4)%5,p.x,p.y+4); // DIABLO護盾特效(0x40c890)
  }
}
function bubbleFrame(b){ // 動畫表0x477ed0：飛行seq[0,1,1,1,2..]每3tick、漂移四段300/140/80/20每5tick交替幀對
  if(b.popT>0)return 10; // PON
  if(b.fly>0)return [0,1,1,1,2,2,2,2,2,2,2][Math.min(10,Math.floor(b.anim/3))];
  const age=Math.max(0,(557-b.life)-17), alt=Math.floor(age/5)%2;
  if(age<300)return [3,4][alt];
  if(age<440)return [5,6][alt];
  if(age<520)return [7,8][alt];
  return [8,9][alt];
}
const CHAR_IDX={green:0,pink:1,blue:2,yellow:3};
function drawBubble(b){
  if(b.enemy)return; // 困敵外觀由敵人trapped整幀繪製，空泡已刪除，不疊泡
  if(b.weapon){ // ATBUBBLE表0x48edd0：飛行依角色色成長13-24、成熟依武器0-11、破裂空白12
    let bf;
    if(b.popT>0)bf=12;
    else if(b.fly>0)bf=13+CHAR_IDX[b.owner?b.owner.char:'green']*3+[0,1,1,1,2,2,2,2,2,2,2][Math.min(10,Math.floor(b.anim/3))];
    else bf=(b.weapon-1)*2+(Math.floor(b.anim/6)%2); // 成熟每6tick交替
    const [w,h]=spriteSize('atbubble',bf);
    drawFrameTop('atbubble',bf,b.x-24,b.y+24-h); // 左/底錨點成長(0x41d2d6)
    return;
  }
  const bf=bubbleFrame(b);
  const rise=b.popT>0?(4-b.popT):0; // PON每update y--
  const key='bubble_'+(b.owner?b.owner.char:'green'),[w,h]=spriteSize(key,bf);
  drawFrameTop(key,bf,b.x-24,b.y+24-rise-h);
}
function drawPlayScene(){
  const lv=level();
  const layer=levelLayer(lv); // bg(6幀動畫)+fg預合成，每幀一張全螢幕
  if(layer)ctx.drawImage(layer,0,0);
  else{ const bg=img(bgFile(lv.stage)); if(bg.complete)ctx.drawImage(bg,0,0);
    const fg=img('image/fg'+lv.code+'.webp'); if(fg.complete)ctx.drawImage(fg,0,0); }
  drawPlayers(); // 原版層級：玩家→泡泡/EXTEND→道具→敵人→投射物→fx（0x430d80）
  for(const b of G.bubbles)drawBubble(b);
  for(const it of G.items)if(it.letter>=0)
    drawSprite('extend',it.letter*2+(Math.floor(it.age/4)%2),it.x,it.y); // EXTEND表0x4788c0每4tick脈動
  for(const it of G.items){
    if(it.letter>=0)continue;
    if(it.age>320&&it.rest&&it.frame>=0&&it.frame<=34&&(it.age%10)>5)continue; // 閃爍age相位(0x456d02)
    const fr=(it.frame>=38&&it.rest&&!it.floating&&Math.floor(it.age/5)%2)?it.frame+1:it.frame; // 落地後每5幀交替(0x456d1d)
    { const f2=Math.min(fr,79),[iw,ih]=spriteSize('trs',f2); drawFrameTop('trs',f2,it.x-24,it.y-ih); } // 左緣對齊，大食物144寬
  }
  for(const e of G.enemies){
    if(e.shadow)continue; // 影子屬投射物清單，於敵人後繪製（見下）
    if((e.state==='gone'&&e.goneFrame!==G.frame)||e.hidden||e.blink)continue; // EXTEND標記刪除次幀消失
    if(e.flashWhite||e.flash>0)ctx.filter='brightness(3)'; // 調色盤白閃近似（hurt timer1-5；B4-7以flash計時）
    if(e.boss&&level().stage===3){ // B3逐節段左緣繪製，trapped/dying僅尾
      if(e.state==='trapped'||e.state==='dying'){ const t=e.parts[9];
        const fr=e.magicSeg!=null?[22,23,24,25][Math.floor(e.spin/4)%4]:enemyFrame(e);
        const lx=e.magicSeg!=null?e.x-80:t.lx;
        drawFrameTop(e.key,fr,lx,e.y-spriteSize(e.key,fr)[1]); }
      else for(const pt of e.parts){ const fr=partFrame(pt);
        drawFrameTop(e.key,fr,pt.lx,pt.y-spriteSize(e.key,fr)[1]); }
    }else if(e.boss&&level().stage<=2){ // B1/B2左緣blit（幀寬變化不偏移）
      const fr=enemyFrame(e);
      const key=(level().stage===2&&e.palSwap)?'boss2_alt':e.key; // palSwap於attack每幀翻轉、attack結束殘留(0x40e8e4)
      drawFrameTop(key,fr,e.x-e.sw/2,e.y-spriteSize(e.key,fr)[1]);
    }else{
      if(e.parts&&e.state!=='trapped'&&e.state!=='dying')
        for(const pt of e.parts)if(!pt.hidden)drawSprite(e.key,pt.frame,pt.x,pt.y);
      const fr=enemyFrame(e);
      if(e.state==='trapped'&&!e.boss)drawSprite(e.key,fr,e.x,e.y,1); // 困敵幀48寬以泡中心繪製
      else{ // 原版左緣blit：幀寬變化（angry/attack/death/B4-7）不置中偏移；半寬B4=112/B5=84/B6=64/B7=102、一般敵=sw/2
        const half=e.boss?({4:112,5:84,6:64,7:102}[level().stage]||e.sw/2):e.sw/2;
        drawFrameTop(e.key,fr,e.x-half,e.y-spriteSize(e.key,fr)[1]); }
    }
    if(e.flashWhite||e.flash>0)ctx.filter='none'; // 只在真的設過白閃時重置，免每敵人每幀設filter
    // 原版無BOSS血條
  }
  for(const e of G.enemies){ if(!e.shadow||e.state==='gone'||e.hidden)continue;
    drawFrameTop(e.key,e.frame,e.x-32,e.y-spriteSize(e.key,e.frame)[1]); } // 影子左緣blit（x=左緣+32）
  for(const s of G.shots){ if(s.hidden)continue;
    if(s.kind==='bs2'||s.kind==='bs3'){ const fr=shotFrame(s); // 左緣繪製，y底緣
      drawFrameTop(s.sheet,fr,s.lx,s.y-spriteSize(s.sheet,fr)[1]); }
    else if(s.bloneRain||s.bloneTraj!==undefined)drawSprite(s.sheet,bloneFrame(s),s.x,s.y); // BLONE y=底緣
    else if(s.sheet==='shot_bs6leaf'){ const fr=leafFrame(s);
      drawFrameTop(s.sheet,fr,s.x-36,s.y-spriteSize(s.sheet,fr)[1]); }
    else if(s.sheet==='shot_bs7light'){ const fr=lightFrame(s);
      drawFrameTop(s.sheet,fr,s.x-28,s.y+20-spriteSize(s.sheet,fr)[1]); }
    else if(s.sheet&&SPR[s.sheet])drawSprite(s.sheet,s.fixedFrame!=null?s.fixedFrame:Math.floor(s.anim/4)%SPR[s.sheet].frames.length,s.x,s.y+16); // hedgepin固定幀(0x428b90)    else drawSprite('atweapon',s.frame%16,s.x,s.y+16);
  }
  for(const f of G.fx){
    if(f.kind==='atweapon'){ // 表0x478040每6tick；武器1主要0/1、武器2縮小段6/7→16/17→18/19→20/21（段界推定）
      let fr;
      const alt=Math.floor(f.t/6)%2;
      if(f.type===1)fr=[0,1][alt];
      else if(f.type===2)fr=(f.t<20?[6,7]:f.t<35?[16,17]:f.t<50?[18,19]:[20,21])[alt];
      else fr=[8,10,12,14][f.type-3]+alt;
      drawSprite('atweapon',fr,f.x,f.y+16);
    }else if(f.kind==='magic'){
      { const sz=f.type?96:24; drawFrameTop('magic',f.type*2+(Math.floor(f.t/4)%2),f.x,f.y-sz); } // 左緣/底緣
    }else if(f.kind==='cloud'){ // MAGIC.SPP高柱切片堆疊（視覺推定）
      const shrink=f.state===1?Math.floor(f.t/6):0;
      for(let i=0;i<20-shrink;i++)
        drawSprite('atcloud',(f.t+i*3)%154,f.x,f.y-i*8+8);
    }
  }
  if(G.dead){
    const d=G.dead; let fr;
    if(d.state==='intro')fr=Math.min(6,Math.floor(d.t/21));
    else if(d.state==='exit')fr=[5,4,3,2,1,0][Math.min(5,Math.floor((d.t%61)/10))];
    else fr=(d.dir<0?[7,8]:[9,10])[Math.floor(d.anim/5)%2];
    drawSprite('dead',fr,d.x,d.y);
  }
  for(const f of G.floats){
    if(f.trs!=null){ const [iw,ih]=spriteSize('trs',f.trs); drawFrameTop('trs',f.trs,f.x,f.y-ih); continue; } // 浮字左緣/底緣
    ctx.font='bold 19px sans-serif'; ctx.textAlign='center';
    ctx.lineWidth=4; ctx.strokeStyle='#000'; ctx.strokeText(f.text,f.x,f.y);
    ctx.fillStyle=f.color; ctx.fillText(f.text,f.x,f.y); ctx.textAlign='left';
  }
  drawHUD();
  if(G.banner){ // STAGE x-y橫幅原版座標（0x43651e）
    drawFrameTop('num',20,180,220,160,40);
    drawFrameTop('num',lv.stage+21,360,220,32,40);
    drawFrameTop('num',31,398,220,16,40);
    if(lv.level<=9)drawFrameTop('num',lv.level+21,420,220,32,40);
    else{ drawFrameTop('num',22,420,220,32,40); drawFrameTop('num',lv.level+11,458,220,32,40); }
  }
  if(G.phase==='play'&&!lv.boss&&G.clearCount===0&&!listEmpty()&&G.levelT>hurryAt()-150&&G.levelT<hurryAt()-10){ // 橫幅只顯示至at-11前(0x4362c2)
    const rem=hurryAt()-G.levelT; // Hurry Up垂直滑入x236固定（0x436324）
    const top=rem>116?rem*8-720:(rem>45?208:rem*8-160);
    drawFrameTop('num',19,236,top,168,72);
  }
  if(G.paused)drawFrameTop('num',[16,17,16,18][Math.floor(G.pauseT/10)%4],256,216,128,48); // PAUSE三幀循環
}
function drawClearStage(){ // CLEAR幀39{140,220}+STAGE幀20{340,220}（0x431a32）
  drawPlayScene();
  drawFrameTop('num',39,140,220,160,40);
  drawFrameTop('num',20,340,220,160,40);
}
function drawScroll(){
  const sc=G.scroll,from=LEVELS[sc.fromIdx],to=LEVELS[sc.toIdx],off=(sc.dir==='down'?sc.step:Math.max(0,sc.step-1))*4; // 繪製相位0,4,..(0x41d650先畫後更新)
  const bg=img(bgFile(from.stage)); if(bg.complete)ctx.drawImage(bg,0,0);
  const fgFrom=img('image/fg'+from.code+'.webp'),fgTo=img('image/fg'+to.code+'.webp');
  let ox=0,oy=0,nx=0,ny=0;
  if(sc.dir==='up'){oy=-off;ny=480-off;}
  else if(sc.dir==='down'){oy=off;ny=off-480;}
  else if(sc.dir==='right'){ox=off;nx=off-636;}
  else{ox=-off;nx=636-off;}
  if(fgFrom.complete)ctx.drawImage(fgFrom,ox,oy);
  if(fgTo.complete)ctx.drawImage(fgTo,nx,ny);
  drawPlayers(); drawHUD();
}
const BEGIN_CHARS=[['pink',64,96,112],['green',160,80,96],['blue',400,72,96],['yellow',496,80,112]];
function drawMenuBg(file){ // 選單BGP全螢幕捲動拼接(0x41d8d0)，fg層靜止；平鋪預合成後單次裁切貼圖
  const ox=((G.bgOff.x%640)+640)%640, oy=((G.bgOff.y%480)+480)%480;
  const tile=menuTile(file);
  if(tile)ctx.drawImage(tile,640-ox,480-oy,640,480,0,0,640,480);
  else{ drawImg(file,ox-640,oy-480,640,480); drawImg(file,ox,oy-480,640,480);
    drawImg(file,ox-640,oy,640,480);     drawImg(file,ox,oy,640,480); }
}
const BEGIN_GOLD2_DY=[6,6,7,7,8,8,8,8,9,9,9,9,10,10,10,10,10,10,10,10,11,11,11,11,11,11,11,11,12,12,12,12,10,11,-12,-12,-11,-10,-9,-9,-10,-10,-9,-9,-8,-7,-7,-7,-7,-6,-6,-6,-4,-4,2,4,4,4,6,6,6,6,6,7,7,7,9,9,9,10,10,7,-12,-12,-10,-9,-8,-8,-7,-6,-5,-4,-3,3,7,7,7,12,12,10,12,-6,-6,-6,-5,8,8,6]; // 金色2軌跡dy98步(0x406a9a堆疊表逐值)
const BEGIN_GOLD2_Y=[]; { let y=0; for(const d of BEGIN_GOLD2_DY){ y+=d; BEGIN_GOLD2_Y.push(y); } } // 底邊累計，終點272
function drawBegin(){
  drawMenuBg('image/menu_begin_bg.webp');
  const t=G.beginT;
  if(t===0)return; // init後首幀前僅背景
  if(t<=80){ // phase0 logo縮放80幀（0x451fd0）：+5至200、停1、-4、停1、+3步進，dest(ix,iy,640-ix,400-iy)
    const inset=(low,high)=> t<=40?5*t : t===41?200 : t<=41+(200-low)/4?200-4*(t-41)
      : t===42+(200-low)/4?low : Math.min(high,low+3*(t-42-(200-low)/4));
    const ix=inset(120,162),iy=inset(100,136);
    drawImg('image/menu_begin_logo_part.webp',ix,iy,640-2*ix,400-2*iy);
    if(t<80)return;
    // t=80 phase0結束建立物件並同幀phase1項目入場（分派0x451246依序呼叫），不return
  }
  // 項目入場拉伸（phase1 0x451920，先於物件清單繪製）：第i項t=80+18i起inset0,16..272，落地幀同時建靜態物件
  MENU_ITEMS.forEach((item,i)=>{
    const s=80+18*i;
    if(t>=s&&t<=s+17){ const inset=16*(t-s);
      drawImg('image/menu_item_'+item+'.webp',inset,264+32*i,640-2*inset,32); }
  });
  // 物件清單順序（建立序）：影子、火焰、brave、金色2、logo、靜態項目、角色、公司字、高亮；物件先畫後更新(0x41d650)
  if(t>=180&&t<=199)drawImg('image/menu_begin_logo_shadow.webp',112,24,432,248); // state6 phase3後y底272，t180首畫、t199刪
  if(t>=80&&t<=198){ // 火焰state2：(344,底0)每幀x-8/y+8至(112,232)，phase3後state8逐幀上移
    const fx=Math.max(112,344-8*(t-80));
    const fb=t<=178?Math.min(232,8*(t-80)):232-(t-179);
    drawImg('image/menu_begin_flame.webp',fx,fb-200,224,200);
    const bb=t<=178?200:200-(t-179); // brave state8同上移節奏，底200起
    drawImg('image/menu_begin_brave.webp',112,bb-112,136,112);
    const gb=t===80?0:t<=178?BEGIN_GOLD2_Y[t-81]:272-(t-179); // 金色2 state4 x固定440底0起軌跡，後state8上移
    drawImg('image/menu_begin_gold2.webp',440,gb-168,104,168);
    const lb=t<=178?264:264-(t-178); // logo_part state7底264，phase3起逐幀上移
    drawImg('image/menu_begin_logo_part.webp',160,lb-128,320,128);
  }
  if(t>=199)drawImg('image/menu_begin_logo_full.webp',112,12,432,256); // frame19(112,底268)
  MENU_ITEMS.forEach((item,i)=>{ // 靜態項目落地幀起
    if(t>=98+18*i)drawImg('image/menu_item_'+item+'.webp',264,264+32*i,112,32); // 落地次幀才畫靜態項目（物件先畫後更新）
  });
  if(t>=170){ // 四角色state1（t169建立、次幀才畫）：x64/160/400/496、底480/481/482/483起每幀-6至<=432轉state3上下1px交替浮動(0x406a56)
    BEGIN_CHARS.forEach(([n,x,w,h],i)=>{
      const y0=480+i,steps=Math.ceil((y0-432)/6),fin=y0-6*steps,reach=169+steps;
      let bottom=t<reach?y0-6*(t-169):fin+((t>=reach+2&&(t-reach)%2===0)?1:0);
      drawImg('image/menu_begin_char_'+n+'.webp',x,bottom-h,w,h);
    });
    drawImg('image/menu_begin_company.webp',232,440,192,32);
    const i=G.menuCursor; // 高亮state5 t169建立，依游標位置/幀(0x406af2)
    drawImg('image/menu_item_'+MENU_ITEMS[i]+'_hi.webp',264,264+32*i,112,32);
  }
}
function drawOption(){
  drawMenuBg('image/menu_option_bg.webp');
  drawImg('image/menu_option_fg.webp',72,80,504,328);
  const vals=[['easy','normal','hard'][G.difficulty],musicOn?'on':'off',soundOn?'on':'off'];
  const pos=[[[240,144],[352,144],[464,144]][G.difficulty],[288,208],[288,272]];
  if(!musicOn)pos[1]=[408,208];
  if(!soundOn)pos[2]=[408,272];
  vals.forEach((v,i)=>drawImg('image/menu_option_'+v+'.webp',pos[i][0],pos[i][1],48,24));
  drawImg('image/menu_option_cursor.webp',88,132+64*G.optionRow,120,48);
}
function drawSelect(){
  drawMenuBg('image/menu_select_bg.webp');
  drawImg('image/menu_select_fg.webp',0,0,640,480);
  const rects=[[56,176,176,224],[160,248,160,192],[312,240,144,192],[416,176,160,224]];
  const curs=[[104,96],[200,152],[348,144],[452,88]];
  const shown=new Set([G.selIdx[0]]); if(G.numPlayers===2)shown.add(G.selIdx[1]);
  for(const i of shown){const r=rects[i];
    drawImg('image/menu_select_char_'+CHAR_ORDER[i]+'.webp',r[0],r[1],r[2],r[3]);}
  drawImg('image/menu_select_cursor1.webp',curs[G.selIdx[0]][0],curs[G.selIdx[0]][1],80,96);
  if(G.numPlayers===2)drawImg('image/menu_select_cursor2.webp',curs[G.selIdx[1]][0],curs[G.selIdx[1]][1],80,96);
  ctx.font='bold 16px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff';
  ctx.lineWidth=4;ctx.strokeStyle='#000';
  const hint=G.numPlayers===1?'←→選角 Enter確認 Esc返回':'P1 A/D+Ctrl確認 · P2 ←→+Enter確認 · Esc返回'; // 非原版提示文字
  ctx.strokeText(hint,320,468);ctx.fillText(hint,320,468);ctx.textAlign='left';
}
function drawPassword(){
  drawMenuBg('image/menu_password_bg.webp');
  drawImg('image/menu_password_fg.webp',0,0,640,480);
  G.pwVals.forEach((v,i)=>{
    const x=24+152*i;
    if(G.pwAnim&&G.pwAnim.slot===i){ // 裁切揭示12幀：Up新卡由下揭示、Down由上揭示(0x44fc10)
      const off=Math.max(0,(G.pwAnim.t-1)*16); // 首幀offset0（原版0,16..176）
      ctx.save();ctx.beginPath();ctx.rect(x,128,136,176);ctx.clip();
      drawImg('image/password_card_'+PW_NAMES[G.pwAnim.from]+'.webp',x,128,136,176);
      drawImg('image/password_card_'+PW_NAMES[v]+'.webp',x,G.pwAnim.dir<0?304-off:128-176+off,136,176);
      ctx.restore();
    }else drawImg('image/password_card_'+PW_NAMES[v]+'.webp',x,128,136,176);
  });
  if(G.pwMode==='input')drawImg('image/menu_password_frame.webp',8+152*G.pwSlot,104,168,224);
  if(G.pwMode==='display'){
    drawImg('image/menu_password_label.webp',184,376,272,32); // 過關密碼拉伸
  }else{ // help三圖輪播(frame6/7/8)；滑動段目前向左裁切、下一張/OK/ERROR由右滑入
    const cyc=G.pwCycle||0, slide=G.pwTextT>30?Math.min(272,G.pwSlideDraw||0):0;
    const cur=['help1','help2','help3'][cyc%3], nxt=['help1','help2','help3'][(cyc+1)%3]; // frame6/7/8三圖輪播
    ctx.save();ctx.beginPath();ctx.rect(184,376,272-slide,32);ctx.clip();
    drawImg('image/menu_password_'+cur+'.webp',184,376,272,32);ctx.restore();
    if(slide>0){
      if(G.pwResult){ const f=G.pwResult===1?'ok':'error';
        drawImg('image/menu_password_'+f+'.webp',456-slide,376,slide,32);
      }else{ ctx.save();ctx.beginPath();ctx.rect(456-slide,376,slide,32);ctx.clip();
        drawImg('image/menu_password_'+nxt+'.webp',184,376,272,32);ctx.restore(); }
    }
  }
}
function drawMap(){
  const bg=img('image/screen_map.webp'); if(bg.complete)ctx.drawImage(bg,0,0);
  const m=G.mapIcon; if(!m)return;
  const head=G.players[0]?G.players[0].char:'green';
  const fr=Math.floor(m.t/6)%2;
  drawImg('image/map_head_'+head+fr+'.webp',m.x,m.y-40,head==='pink'?48:40,40); // 粉頭像原圖48x40不壓扁
  if(G.mapWait>=1){ // 到達次幀標記幀9+stage名幀stage+9於(+40,-32)
    drawImg('image/map_marker.webp',m.tx,m.ty-80,144,80);
    drawImg('image/map_stage'+G.nextStage+'.webp',m.tx+40,m.ty-48,64,16);
  }
}
function drawGameOverScreen(){
  const bg=img('image/screen_gameover.webp'); if(bg.complete)ctx.drawImage(bg,0,0);
}
function drawContinue(){
  drawImg('image/screen_continue.webp',0,0,640,480);
  drawImg('image/continue_title.webp',140,80,360,72);
  const n=clamp(9-Math.floor(G.continueT/61),0,9);
  drawImg('image/continue_digit'+n+'.webp',288,190,64,80);
  ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='bold 19px sans-serif';
  ctx.lineWidth=4;ctx.strokeStyle='#000';
  const t='按 Enter 續關（回同一子關）';
  ctx.strokeText(t,320,330);ctx.fillText(t,320,330);ctx.textAlign='left';
}
function drawExit(){
  drawImg('image/menu_begin_bg.webp',0,0,640,480);
  ctx.fillStyle='rgba(0,0,40,.6)';ctx.fillRect(120,170,400,150);
  ctx.textAlign='center';ctx.fillStyle='#ffd94d';ctx.font='bold 38px sans-serif';
  ctx.fillText('遊戲結束',320,235);
  ctx.fillStyle='#fff';ctx.font='17px sans-serif';
  ctx.fillText('原版離開遊戲會關閉視窗；網頁版顯示此畫面',320,275);
  ctx.fillText('按 Enter / 點畫面回主選單',320,302);ctx.textAlign='left';
}
const OPAQUE_MODES=new Set(['begin','option','select','password','map','gameoverScreen','continue','exit','play']);
function draw(){
  if(!OPAQUE_MODES.has(G.mode)){ ctx.fillStyle='#000'; ctx.fillRect(0,0,W,H); } // 不透明背景模式省全螢幕黑底
  if(G.mode==='begin')drawBegin();
  else if(G.mode==='option')drawOption();
  else if(G.mode==='select')drawSelect();
  else if(G.mode==='play')drawPlayScene();
  else if(G.mode==='clearStage')drawClearStage();
  else if(G.mode==='scroll')drawScroll();
  else if(G.mode==='password')drawPassword();
  else if(G.mode==='story')drawStory();
  else if(G.mode==='compete')drawCompete();
  else if(G.mode==='map')drawMap();
  else if(G.mode==='gameoverScreen')drawGameOverScreen();
  else if(G.mode==='continue')drawContinue();
  else if(G.mode==='exit')drawExit();
}
let last=0,acc=0,needDraw=true;
let inGameShown=null, overlayShown=null;
function loop(ts){
  requestAnimationFrame(loop);
  const inGame=(G.mode==='play'||G.mode==='compete')&&!G.paused;
  if(inGame!==inGameShown){ inGameShown=inGame; document.body.classList.toggle('inGame',inGame); }
  const overlayOpen=G.paused||!$('jumpMenu').classList.contains('hidden'); // 暫停/跳關選單時藏觸控層，免擋按鈕
  if(overlayOpen!==overlayShown){ overlayShown=overlayOpen; document.body.classList.toggle('overlayOpen',overlayOpen); }
  if(!last)last=ts;
  acc+=Math.min(200,ts-last); last=ts;
  let tickMs=G.mode==='scroll'?40:TICK, ticks=0; // 捲動步進40ms，其餘33.3ms邏輯幀
  if(acc>=tickMs){ // 每rAF最多一幀不追幀；保留餘數避免60/120Hz邊界抖動（acc歸零會在33.33ms邊界忽2忽3個rAF一幀）
    ticks++;
    acc-=tickMs; if(acc>tickMs)acc=tickMs; // 長停頓不累積爆發，最多預存一幀
    if(!G.paused)G.frame++;
    if(G.paused)G.pauseT++;
    if(G.demo.active&&!G.paused&&(G.mode==='play'||G.mode==='scroll'))demoTick(); // 玩家update前依序讀ACT（入場/捲動幀亦消耗，防desync）
    if(G.mode==='play'&&!G.paused)updatePlay();
    else if(G.mode==='play'&&G.paused){ for(const p of G.players)if(p.gone)updateRespawn(p); } // 暫停中重生倒數照走、照常扣命/重生/GAME OVER(0x424b40)
    else if(G.mode==='compete')updateCompete();
    else if(G.mode==='story')updateStory();
    else if(G.mode==='begin')updateBegin();
    else if(G.mode==='password')updatePassword();
    else if(G.mode==='select'){ G.bgOff.x+=2; G.bgOff.y+=2; } // SELECT背景(+2,+2)捲動(0x4533dc)
    else if(G.mode==='option'){ G.bgOff.x-=2; G.bgOff.y+=2; } // OPTION背景(-2,+2)捲動
    else if(G.mode==='map')updateMap();
    else if(G.mode==='clearStage'){ if(++G.phaseT>=15)G.mode='scroll'; }
    else if(G.mode==='scroll')updateScroll();
    else if(G.mode==='gameoverScreen'){ if(G.gameoverMusicPending){G.gameoverMusicPending=false;setMusic(11);} if(++G.gameoverT>300)toContinue(); } // 共301幀
    else if(G.mode==='continue')updateContinue();
    if(G.demo.active&&G.demo.end)demoFinish(); // EOF幀末清理回BEGIN(0x405394)
    else if(G.demo.active&&G.mode==='begin'){ const d=G.demo; d.active=false; d.end=false; d.data=null; d.input=[null,null]; if(d.idx>=4)d.idx=1; resetInputs(); } // CONTINUE逾時等非EOF路徑回BEGIN：收尾防demo旗標殘留soft-lock（原版模式仍3靠按鍵退出）
  }
  if(ticks>0||needDraw){ draw(); needDraw=false; } // dirty-draw：邏輯幀才重繪，60/120Hz不重複畫同一畫面
}
requestAnimationFrame(loop);
/* ---------- 輸入 ---------- */
function cheatInput(str){ // 暫停秘技狀態機（鍵盤打字與手機秘技按鈕共用）；回傳觸發的秘技名或null
  const LETTER={s:0xd3,u:0xd5,r:0xd2,f:0xc6,a:0xc1,c:0xc3,e:0xc5,g:0xc7,d:0xc4,n:0xce,y:0xd9};
  const TR={0:{0xd3:1,0xc7:1},1:{0xd5:2,0xc4:2},2:{0xd2:3,0xce:3},3:{0xc6:4,0xc3:4},
    4:{0xc1:5,0xc5:5},5:{0xc3:6},6:{}}; // 含交叉路徑
  let fired=null;
  for(const key of String(str)){
    const ch=LETTER[key.toLowerCase()]||key.charCodeAt(0), st=G.cheatState||0;
    if(st===5&&ch===0xd9){ // gdncey「無敵」(0x4230ea)：迴圈3次，每位玩家
      for(let i=0;i<3;i++)for(const pl of G.players){ const c=CHAR[pl.char];
        if(pl.cdHold>15){pl.cdHold-=4;pl.cdTap-=4;} // 吐泡門檻-4（20/15->12/7）
        pl.sp=Math.min(c.spCap,pl.sp+1); // 移速+1至上限(0x40cb30，表0x47a160)
        setBubSp(pl.char,Math.min(c.bubCap,BUBSP[pl.char]+1)); // 泡速+1至上限(0x40caf0，表0x47a130依角色)
        if(pl.shield<1)pl.shield=1; // 護盾物件生成，已有不疊(0x40c9b0)
      }
      G.cheatState=0; fired='gdncey';
    }
    else if(st===6&&ch===0xc5){ for(const pl of G.players)pl.lives=9; G.cheatState=0; fired='surface'; } // surface生命9(0x423009，2P兩人皆9)
    else if(TR[st]&&TR[st][ch]!=null)G.cheatState=TR[st][ch];
    else if([0xd3,0xd5,0xd2,0xc6,0xc1,0xc3,0xc5,0xc7,0xc4,0xce,0xd9].includes(ch))G.cheatState=0; // 序列字元順序錯誤重置，其他字元不重置
  }
  return fired;
}
function togglePause(){
  if(G.mode!=='play')return;
  G.paused=!G.paused; if(G.paused)G.pauseT=0; // 秘技狀態不因暫停切換清零
  $('pauseTitle').textContent='暫停 · STAGE '+level().display+(level().boss?' BOSS':'');
  const prev=LEVELS[G.levelIdx-1],next=LEVELS[G.levelIdx+1];
  $('btnPrev').textContent=prev?('上一關 '+prev.display):'上一關（無）';
  $('btnNext').textContent=next?('下一關 '+next.display):'下一關（無）';
  $('pauseMenu').classList.toggle('hidden',!G.paused);
}
function confirmKey(code){ return code==='Enter'; } // 原版確認Enter（位元0x08無鍵盤來源）；Space無動作
document.addEventListener('keydown',e=>{ if(!e.repeat)needDraw=true;  ensureAudio();
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','AltLeft','AltRight','ControlLeft','ControlRight'].includes(e.code))e.preventDefault();
  const wasDown=keys[e.code]; keys[e.code]=true;
  // 數字鍵盤方向鍵同方向位元（跳表0x424068）：Numpad2/4/6/8=下/左/右/上、Decimal=上
  const NUMPAD={Numpad2:'ArrowDown',Numpad4:'ArrowLeft',Numpad6:'ArrowRight',Numpad8:'ArrowUp',NumpadDecimal:'ArrowUp'};
  if(NUMPAD[e.code])keys[NUMPAD[e.code]]=true;
  // 原版方向後按優先：keydown清反向位元，放開不恢復(0x4232d4/0x42333d)，autorepeat亦清
  if(e.code==='ArrowLeft'||e.code==='Numpad4')keys.ArrowRight=false;
  else if(e.code==='ArrowRight'||e.code==='Numpad6')keys.ArrowLeft=false;
  else if(e.code==='KeyA')keys.KeyD=false;
  else if(e.code==='KeyD')keys.KeyA=false;
  if(!$('jumpMenu').classList.contains('hidden')){ // 跳關選單開啟時擋鍵盤穿透（B13）
    if(e.code==='Escape')$('btnJumpBack').click();
    return;
  }
  maskWrite(NUMPAD[e.code]||e.code); // 玩家mask寫入受落地旗標gate，autorepeat同路徑(0x424068)；Numpad先正規化
  const code=NUMPAD[e.code]||e.code; // 選單/競賽分支以等價方向鍵處理數字鍵盤
  if(code==='KeyM'){ setMusicOn(!musicOn); return; } // M音樂開關全狀態有效、長按連發（WndProc 0x423524不查autorepeat）
  if(code==='KeyO'){ setSoundOn(!soundOn); return; } // O音效開關全狀態有效、長按連發（0x42356d）
  if(code==='KeyI'){ borrowLife(); return; } // 借命不查mode(0x4235a2)
  if(G.demo.active&&(code==='Space'||code==='Enter'||code==='Escape')){ demoFinish(); return; } // demo退出鍵Space/Enter/Esc(0x4231df/0x42336c/0x423625)，M/O/I/暫停/秘技照常；其餘鍵寫入keys但playerInput以ACT替代無效
  if(e.repeat&&!['compete','begin','option','select','password'].includes(G.mode))return; // 原版keydown不查autorepeat，選單長按連發
  if(G.mode==='compete'){
    const c=G.comp; // 競賽init設mode=1，Esc回選單(0x423625)
    if(code==='Escape'){ if(G.compTest)exitCompTest(); else{ setMusic(2); startBegin(); } return; }
    if(code==='Enter'&&c&&c.stage===4){ compPress('exit'); return; }
    if(c&&c.kind==='run'){
      if(G.numPlayers===2){ // 2P:P1 A/D、P2方向鍵（原版0x44b15f；數字鍵盤4/6同方向位元）
        if(code==='KeyA')compPress('p1L'); else if(code==='KeyD')compPress('p1R');
        else if(code==='ArrowLeft'||code==='Numpad4')compPress('p2L');
        else if(code==='ArrowRight'||code==='Numpad6')compPress('p2R');
      }else{ // 1P:P1方向鍵
        if(code==='ArrowLeft'||code==='Numpad4')compPress('p1L');
        else if(code==='ArrowRight'||code==='Numpad6')compPress('p1R');
      }
    }else if(c&&c.kind==='ball'){
      if(code==='ControlLeft'||code==='ControlRight')compPress('p1Hit');
      else if(code==='Enter'&&G.numPlayers===2)compPress('p2Hit'); // 1P Enter無作用
    }else if(c&&c.kind==='fight'){
      if(code==='ControlLeft'||code==='ControlRight')compPress('p1Hit');
      else if(code==='Enter'&&G.numPlayers===2)compPress('p2Hit');
      else if(c.stage===1){
        const m=G.numPlayers===1
          ?{ArrowLeft:'p1Left',ArrowRight:'p1Right',ArrowUp:'p1Up',ArrowDown:'p1Down',
            Numpad4:'p1Left',Numpad6:'p1Right',Numpad8:'p1Up',Numpad2:'p1Down'}
          :{KeyA:'p1Left',KeyD:'p1Right',KeyW:'p1Up',AltLeft:'p1Up',AltRight:'p1Up',KeyX:'p1Down',
            ArrowLeft:'p2Left',ArrowRight:'p2Right',ArrowUp:'p2Up',ArrowDown:'p2Down',
            Numpad4:'p2Left',Numpad6:'p2Right',Numpad8:'p2Up',Numpad2:'p2Down'};
        if(m[code])c.keys[m[code]]=true;
      }
    }
    return;
  }
  if(G.paused&&G.mode==='play'){ // 暫停秘技WM_CHAR共用狀態機0x493e60，僅暫停中有效(0x4942e0)
    // 原版秘技.txt：按P暫停後輸入 surface=生命增至9、gdncey=無敵。
    // 原版WM_CHAR收到的是DBCS lead byte（跳表0x42403c），英文字母對應：
    // s=D3 u=D5 r=D2 f=C6 a=C1 c=C3 e=C5（surface）；g=C7 d=C4 n=CE y=D9（gdncey，
    // 其中c=C3、e=C5靠狀態機交叉路徑：state3-C3->4、state4-C5->5、state5-D9觸發）。
    // HTML以英文字母鍵輸入（大小寫皆可），同時保留原版位元組碼比對。
    if(e.key&&e.key.length===1)cheatInput(e.key);
    if(code==='KeyP')togglePause();
    else if(code==='Escape'){ G.paused=false; hideOverlays(); setMusic(2); startBegin(); }
    return; // 暫停中擋[]切關等（B12）
  }
  if(G.mode==='begin'){
    if(!menuReady()){ skipBeginAnim(); return; } // 動畫期間任意鍵跳過（非原版便利）
    // 小遊戲測試快捷鍵（非原版）：7=RUN、8=BALL、9=FIGHT、0=切換1P/2P
    if(code==='ArrowUp'||code==='ArrowDown'||code==='Enter')G.beginIdleSince=Date.now(); // 選單按鍵更新idle(0x4515c6/0x451683/0x451742)
    if(code==='Digit7'){ startCompTest(0); return; }
    if(code==='Digit8'){ startCompTest(2); return; }
    if(code==='Digit9'){ startCompTest(1); return; }
    if(code==='Digit0'){ toggleCompTestPlayers(); return; }
    if(code==='ArrowUp'){G.menuCursor=(G.menuCursor+4)%5;sfx('b08');}
    else if(code==='ArrowDown'){G.menuCursor=(G.menuCursor+1)%5;sfx('b08');}
    else if(confirmKey(code))menuConfirm();
  }else if(G.mode==='option'){
    if(code==='ArrowUp'){const r=Math.max(0,G.optionRow-1);if(r!==G.optionRow){G.optionRow=r;sfx('b06');}} // 端點無聲(0x44ea30)
    else if(code==='ArrowDown'){const r=Math.min(3,G.optionRow+1);if(r!==G.optionRow){G.optionRow=r;sfx('b06');}}
    else if(code==='ArrowLeft'&&G.optionRow<3)optionAdjust(-1);
    else if(code==='ArrowRight'&&G.optionRow<3)optionAdjust(1);
    else if(code==='Escape'||(code==='Enter'&&G.optionRow===3)){sfx('b09');startBegin();}
  }else if(G.mode==='select'){
    if(code==='Escape'){startBegin();return;}
    if(G.numPlayers===1){
      if(code==='ArrowLeft')selectMove(0,-1);
      else if(code==='ArrowRight')selectMove(0,1);
      else if(confirmKey(code))selectConfirm(0);
    }else{ // SELECT按鍵互換：P1 A/D+Ctrl、P2方向鍵+Enter
      if(code==='KeyA')selectMove(0,-1);
      else if(code==='KeyD')selectMove(0,1);
      else if(code==='ControlLeft'||code==='ControlRight')selectConfirm(0);
      else if(code==='ArrowLeft')selectMove(1,-1);
      else if(code==='ArrowRight')selectMove(1,1);
      else if(code==='Enter')selectConfirm(1);
    }
  }else if(G.mode==='password'){
    if(G.pwMode==='display'){
      if(confirmKey(code)||code==='Escape')passwordAdvance(); // mask0x58=Enter+Esc，Ctrl不前進(0x45075b)
    }else if(code==='Escape')startBegin(); // Esc不gated動畫/結果，隨時退出無音效(0x4501e0)
    else if(!G.pwAnim){ // 結果顯示期間方向/Enter仍可操作
      if(code==='ArrowLeft'){G.pwSlot=(G.pwSlot+3)%4;sfx('b08');}
      else if(code==='ArrowRight'){G.pwSlot=(G.pwSlot+1)%4;sfx('b08');}
      else if(code==='ArrowUp'||code==='ArrowDown'){
        const dir=code==='ArrowUp'?-1:1;
        G.pwAnim={slot:G.pwSlot,dir:dir,t:0,from:G.pwVals[G.pwSlot]};
        G.pwVals[G.pwSlot]=(G.pwVals[G.pwSlot]+dir+4)%4; sfx('b34');
      }
      else if(confirmKey(code))passwordConfirm();
    }
  }else if(G.mode==='story'){
    if(confirmKey(code)||code==='Space'||code==='Escape')storyAdvance(); // 電影整部跳過鍵Space/Enter/Esc(0x4231df/0x42336c/0x423625)，Ctrl不跳過；tempo定時等待不可按鍵提前
  }else if(G.mode==='exit'){
    if(confirmKey(code)||code==='Escape')startBegin();
  }else if(G.mode==='gameoverScreen'){
    if(confirmKey(code)||code==='Escape')toContinue(); // mask0x58=Enter+Esc(0x44d970)
  }else if(G.mode==='continue'){
    if(confirmKey(code))continueGame(); // mask0x18=Enter（+無鍵盤來源位元0x08）(0x44ce5d)
  }else if(G.mode==='play'){
    if(code==='Escape'){ setMusic(2); startBegin(); } // 遊戲中Esc當下切軌2（0x4236a9），BEGIN init再重播軌2（0x45107d）
    else if(code==='KeyP')togglePause(); // P為便利鍵（原版暫停字元碼0xB0/0xD0來源未確認）
    else if(code==='BracketRight'&&!G.demo.active)loadLevel(G.levelIdx+1,{entry:'idle'}); // 測試切關（非原版），demo中禁用防desync
    else if(code==='BracketLeft'&&!G.demo.active)loadLevel(G.levelIdx-1,{entry:'idle'});
  }
});
document.addEventListener('keyup',e=>{ keys[e.code]=false; maskClear({Numpad2:'ArrowDown',Numpad4:'ArrowLeft',Numpad6:'ArrowRight',Numpad8:'ArrowUp',NumpadDecimal:'ArrowUp'}[e.code]||e.code); // keyup不查旗標清mask位元(0x424128)
  const NUMPAD_UP={Numpad2:'ArrowDown',Numpad4:'ArrowLeft',Numpad6:'ArrowRight',Numpad8:'ArrowUp',NumpadDecimal:'ArrowUp'};
  if(NUMPAD_UP[e.code])keys[NUMPAD_UP[e.code]]=false; // 原版方向共用單一位元，放開即清
  // 原版跳/泡共用單一位元：放開任一鍵即清(0x4236d3跳表)
  if(e.code==='AltLeft'||e.code==='AltRight'){keys.AltLeft=keys.AltRight=false;
    if(G.numPlayers===1)keys.ArrowUp=false; else keys.KeyW=false;}
  if(e.code==='ArrowUp'&&G.numPlayers===1){keys.AltLeft=keys.AltRight=false;}
  if(e.code==='KeyW'&&G.numPlayers===2){keys.AltLeft=keys.AltRight=false;}
  if(e.code==='ControlLeft'||e.code==='ControlRight'){keys.ControlLeft=keys.ControlRight=false;}
  if(e.code==='ControlLeft'||e.code==='ControlRight')G.suppressBubble[0]=false;
  if(e.code==='Enter')G.suppressBubble[1]=false;
});
function resetInputs(){ // B5失焦重置按鍵/觸控
  for(const k in keys)keys[k]=false;
  for(const t of [touch1,touch2])for(const k in t)t[k]=false;
  for(const p of G.players)if(p.mask)for(const k in p.mask)p.mask[k]=false;
  for(const s of touchMask){ for(const k of ['left','right','jump','joyJump','bubble','down']){s[k]=false;s.held[k]=0;s.next[k]=0;} }
  document.querySelectorAll('.joyKnob').forEach(n=>n.style.transform='translate(-50%,-50%)');
  document.querySelectorAll('.tBtn.on').forEach(n=>n.classList.remove('on'));
}
function musicFocusPause(){ musicFocusPaused=true; if(musicOn&&musicAudio)musicAudio.pause(); } // WM_ACTIVATE失焦Pause
function musicFocusResume(){ if(!musicFocusPaused)return; musicFocusPaused=false; if(musicOn&&musicUnlocked)musicPlay(); } // 回焦Resume續播
window.addEventListener('blur',()=>{ resetInputs(); musicFocusPause(); });
window.addEventListener('focus',musicFocusResume);
document.addEventListener('visibilitychange',()=>{ if(document.hidden){resetInputs();musicFocusPause();} else musicFocusResume(); });
document.addEventListener('click',e=>{ // 聚焦按鈕Enter重觸發修正
  if(e.target&&e.target.tagName==='BUTTON')setTimeout(()=>e.target.blur(),0);
});
/* 手機選單操作（非原版便利）：搖桿方向/發射/跳轉成等價鍵盤事件，
   直接走原版鍵盤邏輯（選單/選角/密碼/劇情/繼續皆可），不另寫一套選單邏輯。 */
function touchMenuKey(code){
  document.dispatchEvent(new KeyboardEvent('keydown',{code:code,key:code==='Enter'?'Enter':'',bubbles:true}));
  document.dispatchEvent(new KeyboardEvent('keyup',{code:code,bubbles:true}));
}
function touchMenuConfirm(who){ // 發射=確認；SELECT 2P 時 P1=Ctrl、P2=Enter（同原版選角鍵）
  if(G.mode==='select'&&G.numPlayers===2)touchMenuKey(who===0?'ControlLeft':'Enter');
  else touchMenuKey('Enter');
}
document.querySelectorAll('.tBtn').forEach(btn=>{
  const k=btn.dataset.k, who=btn.dataset.p==='2'?1:0;
  const touch=who===0?touch1:touch2;
  const pids=new Set(); // 多點觸控：同一鈕多指按下，放開一指不誤放
  const on=e=>{e.preventDefault();ensureAudio();
    if(G.demo.active){ demoFinish(); return; } // 觸控按鈕任意操作退出demo（非原版便利，比照Space）
    pids.add(e.pointerId);
    btn.classList.add('on');
    try{btn.setPointerCapture(e.pointerId);}catch(err){}
    if(G.mode!=='play'&&G.mode!=='compete'){ // 選單：發射=確認、跳=返回(Esc)，不殘留按住狀態進遊戲
      if(k==='bubble')touchMenuConfirm(who); else touchMenuKey('Escape');
      return;
    }
    touch[k]=true;
    /* 競賽觸控按鈕（非原版便利）：發射=RUN交替一步/BALL射擊/FIGHT出拳；
       跳=RUN交替一步/BALL射擊，FIGHT按住跳鈕為上移（updateFight讀touch.jump） */
    if(G.mode==='compete'&&(k==='bubble'||(k==='jump'&&G.comp&&G.comp.kind!=='fight')))
      compPress(who===0?'p1Step':'p2Step');};
  const off=e=>{e.preventDefault();pids.delete(e.pointerId);
    if(pids.size===0){btn.classList.remove('on');touch[k]=false;}};
  btn.addEventListener('pointerdown',on);
  btn.addEventListener('pointerup',off);
  btn.addEventListener('pointercancel',off);
  btn.addEventListener('lostpointercapture',off);
});
/* 圓形虛擬搖桿（非原版便利設計）：左右移動、上推跳、下推下蹲/穿台、死區、放開回中、多點觸控。
   選單模式：推方向=導航（邊緣觸發+按住連發），SELECT 2P 時 P1搖桿=A/D、P2搖桿=方向鍵。 */
document.querySelectorAll('.joyBase').forEach(base=>{
  const who=base.dataset.p==='2'?1:0;
  const touch=who===0?touch1:touch2;
  const knob=base.querySelector('.joyKnob');
  let pid=null,lastSide=0,navDir='',navTimer=0;
  const setKnob=(dx,dy)=>{ knob.style.transform='translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px))'; };
  const navKey=dir=>{
    if(G.mode==='select'&&G.numPlayers===2){
      if(who===0)return dir==='left'?'KeyA':dir==='right'?'KeyD':null;
      return dir==='left'?'ArrowLeft':dir==='right'?'ArrowRight':null;
    }
    return {left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown'}[dir];
  };
  const stopNav=()=>{ navDir=''; if(navTimer){clearInterval(navTimer);navTimer=0;} };
  const update=e=>{
    const r=base.getBoundingClientRect();
    let dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2);
    const max=r.width/2-14, dist=Math.hypot(dx,dy);
    if(dist>max){ dx*=max/dist; dy*=max/dist; }
    setKnob(dx,dy);
    // 死區依搖桿尺寸等比；上推跳門檻較高，斜推移動不易誤跳（跳主要用右側跳鈕）
    const dead=r.width*0.12, upDead=r.width*0.32, downDead=r.width*0.26;
    touch.left=dx<-dead; touch.right=dx>dead;
    touch.joyJump=dy<-upDead; touch.down=dy>downDead;
    const side=dx<-dead?-1:dx>dead?1:0;
    if(side!==0&&side!==lastSide&&G.mode==='compete'&&G.comp&&G.comp.kind==='run')
      compPress((who===0?'p1':'p2')+(side<0?'L':'R'));
    lastSide=side;
    if(G.mode!=='play'&&G.mode!=='compete'){ // 選單導航：主軸方向邊緣觸發，按住每200ms連發
      const dir=Math.abs(dx)>=Math.abs(dy)
        ?(dx<-dead?'left':dx>dead?'right':'')
        :(dy<-dead?'up':dy>dead?'down':'');
      if(dir!==navDir){ stopNav(); navDir=dir;
        const code=dir&&navKey(dir);
        if(code){ touchMenuKey(code);
          navTimer=setInterval(()=>{ const c=navDir&&navKey(navDir);
            if(c&&(G.mode!=='play'&&G.mode!=='compete'))touchMenuKey(c); else stopNav(); },200);
        }
      }
    }else stopNav();
  };
  const end=e=>{ if(pid!==null&&e.pointerId!==pid)return; pid=null; stopNav();
    touch.left=touch.right=touch.joyJump=touch.down=false; lastSide=0; setKnob(0,0); };
  base.addEventListener('pointerdown',e=>{ e.preventDefault(); ensureAudio();
    if(G.demo.active){ demoFinish(); return; } // 搖桿任意操作退出demo（非原版便利）
    if(pid!==null)return; // 已有手指控制此搖桿，第二指不搶
    pid=e.pointerId; try{base.setPointerCapture(pid);}catch(err){} update(e); });
  base.addEventListener('pointermove',e=>{ if(e.pointerId===pid)update(e); });
  base.addEventListener('pointerup',end);
  base.addEventListener('pointercancel',end);
  base.addEventListener('lostpointercapture',end);
});
canvas.addEventListener('pointerdown',e=>{ needDraw=true;
  ensureAudio();
  if(G.demo.active&&e.pointerType==='touch'){ demoFinish(); return; } // 觸控點畫面退出demo（非原版便利）
  const r=canvas.getBoundingClientRect();
  const x=(e.clientX-r.left)*640/r.width, y=(e.clientY-r.top)*480/r.height;
  if(G.mode==='compete'){
    if(G.comp&&G.comp.kind==='run')compPress(x<320?'p1L':'p1R'); // 手機點左右半交替
    else if(G.comp&&G.comp.stage===4)compExit();
    return;
  }
  if(G.mode==='begin'&&!menuReady()){ skipBeginAnim(); return; } // 點按跳過動畫（非原版便利），同一次點按不觸發選單
  if(G.mode==='begin'&&menuReady()){
    G.beginIdleSince=Date.now(); // 選單觸控操作更新idle
    for(let i=0;i<5;i++)if(x>=200&&x<440&&y>=256+32*i&&y<304+32*i){ // 熱區放大（手機）
      if(G.menuCursor===i)menuConfirm(); else{G.menuCursor=i;sfx('b08');}
      return;
    }
  }else if(G.mode==='option'){
    for(let row=0;row<4;row++)if(y>=124+64*row&&y<188+64*row){
      if(row===3){sfx('b09');startBegin();return;}
      G.optionRow=row;
      const vals=row===0?[240,352,464]:[288,408];
      vals.forEach((vx,vi)=>{ if(x>=vx-20&&x<vx+68){
        if(row===0){G.difficulty=vi;sfx('b08');}
        else if(row===1)setMusicOn(vi===0);
        else setSoundOn(vi===0);
      }});
      return;
    }
  }else if(G.mode==='select'){
    const rects=[[56,176,176,224],[160,248,160,192],[312,240,144,192],[416,176,160,224]];
    for(let i=0;i<4;i++){const q=rects[i];
      if(x>=q[0]&&x<q[0]+q[2]&&y>=q[1]&&y<q[1]+q[3]){
        if(G.numPlayers===1){ if(G.selIdx[0]===i)selectConfirm(0); else{G.selIdx[0]=i;sfx('b08');} }
        else if(!G.selConfirmed[0]){ if(i!==G.selIdx[1]){G.selIdx[0]=i;selectConfirm(0);} }
        else if(!G.selConfirmed[1]){ if(i!==G.selIdx[0]){G.selIdx[1]=i;selectConfirm(1);} }
        return;
      }}
  }else if(G.mode==='password'){
    if(G.pwMode==='display'){passwordAdvance();return;}
    if(G.pwAnim||G.pwResult)return;
    for(let i=0;i<4;i++)if(x>=24+152*i&&x<160+152*i&&y>=128&&y<304){
      if(G.pwSlot!==i){G.pwSlot=i;sfx('b08');}
      else{ const dir=y<216?-1:1; // 點卡片上半↑下半↓換圖
        G.pwAnim={slot:i,dir:dir,t:0,from:G.pwVals[i]};
        G.pwVals[i]=(G.pwVals[i]+dir+4)%4; sfx('b34'); }
      return;
    }
    if(y>=352&&y<448)passwordConfirm(); // 點下方文字區確認（熱區放大）
  }else if(G.mode==='story'){
    storyAdvance(); // 點按整部跳過（非原版便利）；tempo定時等待不可點按提前
  }
  else if(G.mode==='exit')startBegin();
  else if(G.mode==='gameoverScreen')toContinue();
  else if(G.mode==='continue')continueGame();
});
$('btnJumpTest').onclick=()=>{ ensureAudio(); hideOverlays(); $('jumpMenu').classList.remove('hidden'); };
/* 小遊戲測試入口按鈕（非原版）：data-comp 為 COMP_KINDS index（RUN=0/BALL=2/FIGHT=1） */
function toggleCompTestPlayers(){
  compTestPlayers=compTestPlayers===1?2:1;
  $('btnCompPlayers').textContent=compTestPlayers+'P'; sfx('b08');
}
document.querySelectorAll('.compTestBtn[data-comp]').forEach(b=>{
  b.onclick=()=>{ ensureAudio(); startCompTest(+b.dataset.comp); };
});
$('btnCompPlayers').onclick=()=>{ ensureAudio(); toggleCompTestPlayers(); };
$('btnJumpBack').onclick=()=>{ $('jumpMenu').classList.add('hidden'); if(menuReady())$('btnJumpTest').classList.remove('hidden'); };
$('btnPause').onclick=()=>{ensureAudio();togglePause();};
$('btnResume').onclick=togglePause;
$('btnPrev').onclick=()=>{if(!G.demo.active)loadLevel(G.levelIdx-1,{entry:'idle'});}; // demo中禁用切關防desync
$('btnNext').onclick=()=>{if(!G.demo.active)loadLevel(G.levelIdx+1,{entry:'idle'});};
$('btnToTitle').onclick=()=>{G.paused=false;if(G.demo.active)demoFinish();else startBegin();};
$('btnSound').onclick=()=>{ensureAudio();setSoundOn(!soundOn);};
$('btnMusic').onclick=()=>setMusicOn(!musicOn);
/* Step16 全螢幕切換（iPhone Safari 不支援元素全螢幕時版面本身已佔滿視窗） */
$('btnFullscreen').onclick=()=>{ ensureAudio();
  try{
    if(document.fullscreenElement)document.exitFullscreen();
    else{ const el=document.documentElement;
      const req=el.requestFullscreen||el.webkitRequestFullscreen;
      if(req){ const pr=req.call(el);
        if(pr&&pr.catch)pr.catch(()=>{});
        if(screen.orientation&&screen.orientation.lock)
          screen.orientation.lock('landscape').catch(()=>{}); // 手機全螢幕鎖橫版（不支援則忽略）
      }
    }
  }catch(err){}
};
/* Step16 手機秘技按鈕：等同暫停中打字輸入（走同一狀態機） */
for(const [id,word,msg] of [['btnCheatLife','surface','已啟用 surface：生命 9'],
                            ['btnCheatInv','gdncey','已啟用 gdncey：無敵（能力全滿+護盾）']]){
  const b=$(id); if(b)b.onclick=()=>{ ensureAudio();
    if(G.paused&&G.mode==='play'&&cheatInput(word))$('cheatMsg').textContent=msg; };
}
/* 觸控裝置偵測（?touch=1 強制顯示）；🎮鈕可手動開關並記住選擇，
   偵測不到的裝置（平板桌面模式等）第一次觸控畫面也會自動顯示。 */
let touchPref=null; try{ touchPref=localStorage.getItem('bobo2_touch'); }catch(err){}
if(touchPref==='1'||(touchPref===null&&(
   (window.matchMedia&&matchMedia('(pointer:coarse)').matches)||
   'ontouchstart' in window||navigator.maxTouchPoints>0||
   (typeof location!=='undefined'&&/[?&]touch=1/.test(location.search)))))
  document.body.classList.add('touchUI');
document.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'&&touchPref!=='0')document.body.classList.add('touchUI');
},{passive:true});
$('btnTouch').onclick=()=>{ ensureAudio();
  const on=document.body.classList.toggle('touchUI');
  touchPref=on?'1':'0'; try{ localStorage.setItem('bobo2_touch',touchPref); }catch(err){}
  if(!on)resetInputs();
};
document.addEventListener('gesturestart',e=>e.preventDefault()); // iOS 雙指縮放手勢不干擾操作
window.addEventListener('resize',()=>{ needDraw=true; }); // 旋轉/縮放後重繪（版面由 CSS dvw/dvh 自動適應）
window.addEventListener('orientationchange',()=>{ needDraw=true; });
document.addEventListener('contextmenu',e=>e.preventDefault()); // 長按不跳選單
(function buildJump(){
  const grid=$('jumpGrid');
  for(let s=1;s<=7;s++){
    const row=document.createElement('div'); row.className='jumpRow';
    const name=document.createElement('span'); name.className='stageName'; name.textContent='STAGE '+s; row.appendChild(name);
    LEVELS.forEach((lv,i)=>{
      if(lv.stage!==s)return;
      const b=document.createElement('button');
      b.className='jumpBtn'+(lv.boss?' boss':'');
      b.textContent=lv.display+(lv.boss?'★':'');
      b.onclick=()=>{ sfx('b09'); G.numPlayers=1;
        if(!G.players.length)G.players=[makePlayer(0,'green')];
        G.players=G.players.slice(0,1); startGameAt(i); };
      row.appendChild(b);
    });
    grid.appendChild(row);
  }
})();
/* 預載 BEGIN 必需圖（含項目/角色/shadow）並預解碼；其餘選單背景 idle 延後，不搶開機頻寬 */
['menu_begin_bg.webp','menu_begin_logo_part.webp','menu_begin_logo_full.webp','menu_begin_logo_shadow.webp',
 'menu_begin_flame.webp','menu_begin_gold2.webp','menu_begin_brave.webp','menu_begin_company.webp',
 'menu_begin_char_pink.webp','menu_begin_char_green.webp','menu_begin_char_blue.webp','menu_begin_char_yellow.webp',
 ...MENU_ITEMS.flatMap(it=>['menu_item_'+it+'.webp','menu_item_'+it+'_hi.webp'])]
 .forEach(f=>{ const i=img('image/'+f); if(i.decode)i.decode().catch(()=>{}); });
(function deferMenuImgs(){
  const rest=['menu_option_bg.webp','menu_option_fg.webp','menu_select_bg.webp','menu_select_fg.webp',
   'menu_password_bg.webp','menu_password_fg.webp','screen_map.webp','screen_gameover.webp','screen_continue.webp'];
  const run=()=>rest.forEach(f=>{ const i=img('image/'+f); if(i.decode)i.decode().catch(()=>{}); });
  if(window.requestIdleCallback)requestIdleCallback(run,{timeout:9000});
  else setTimeout(run,7000);
})();
/* 初始化：BEGIN動畫（原版無跳過；開機軌1 MARK.EXE→軌3 STORY.EXE本包缺檔、CreateProcess失敗即返實際no-op，僅瞬間軌3→軌2切換故直接BEGIN軌2，audit2_D §2；
   軌2=01.mp3 已由 index.html preload＋預載池緩衝，嘗試即播、被擋首次手勢補播） */
G.players=[makePlayer(0,'green')]; G.player=G.players[0];
setMusic(2); $('btnMusic').textContent='♫';
setTimeout(()=>{ if(!musicUnlocked)musicHintShow(true); },600); // 未自動出聲才顯示提示（非原版）
/* 測試掛鉤（稽核用） */
window.__bobo2={G,LEVELS,loadLevel,startGameAt,aliveEnemies,spawnItem,spawnLetter,damageBoss,bossVulnerable,popBossTrapped,spawnBossFoods,partBox,partFrame,enemyFrame,
  startCompete,compPress,startCompTest,exitCompTest,startStory,borrowLife,updateSpawner,enemyBox,keys,touch1,touch2,
  startBegin,menuConfirm,selectConfirm,selectMove,passwordConfirm,advanceLevel,hurryAt,startDemo,demoFinish,demoTick,
  get musicTrack(){return musicTrack;}, get musicOn(){return musicOn;},
  get musicAudio(){return musicAudio;}, get musicUnlocked(){return musicUnlocked;},
  musicCache, setMusic, setMusicOn, ensureAudio,
  clearNow(){G.enemies.forEach(e=>{if(e.bubble){e.bubble.enemy=null;e.bubble.dead=true;}e.state='gone';e.landed=true;});},
  killBoss(){const e=G.enemies.find(x=>x.boss); if(e){e.hp=1;e.coolT=999;e.stunT=0;e.bossState='walk';e.state='walk';
    e.invuln=false; if(level().stage<=2)e.bs=0; if(level().stage===3&&e.parts[9])e.parts[9].bs=0;
    damageBoss(e);
    if(e.state==='trapped')popBossTrapped(e,G.players[0]);}},
  giveWeapon(){if(G.players[0])G.players[0].weapon=1;},
  hurryNow(){G.levelT=hurryAt()-5;},
  trapFirst(){const e=G.enemies.find(x=>(x.state==='walk'||x.state==='attack'||x.state==='drop')&&!x.boss&&!x.shadow); // 測試hook：敵人多在attack態，僅walk會flaky
    if(e){const b={x:e.x,y:e.y-e.h/2,vx:0,fly:0,life:557,enemy:e,weapon:0,owner:G.players[0],anim:30,dead:false,popT:0};
      e.state='trapped';e.bubble=b;e.trapT=0;G.bubbles.push(b);} return !!e;},
  popFirst(){const b=G.bubbles.find(x=>x.enemy); if(b)popTrapped(b,G.players[0]); return !!b;}};
