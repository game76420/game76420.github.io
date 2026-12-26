// ===== 編碼對照表（證據：work/research_maps_ui.md / research_exe.md）=====
// 靜態物件 sprite = plane1-21（exe statinfo 表 0x3c79c，proven）
// type: 0=dressing 不阻擋、1=block 阻擋、>=2=pickup（proven 分類）
// pickup 數值 proven（GetBonus 0x14f0f，research_rules §3）：食物+10、狗食+4、急救+25、彈匣+8、
// 十字100/聖杯500/珠寶箱1000/皇冠5000、gibs 血量<11 時+1（derived）
(function(){
  const defs={};
  const blockCodes=[24,25,26,28,30,31,33,34,35,36,39,40,41,45,58,59,60,62,63,68,69];
  for(let code=23;code<=70;code++)
    defs[code]={sprite:code-21,block:blockCodes.includes(code)};
  const P=(code,pickup)=>{defs[code].pickup=pickup;defs[code].block=false;};
  P(29,{kind:"health",amount:4});            // 狗食
  P(43,{kind:"key",keyBit:1});               // 金鑰匙
  P(44,{kind:"key",keyBit:2});               // 銀鑰匙
  P(47,{kind:"health",amount:10});           // 食物
  P(48,{kind:"health",amount:25});           // 急救包
  P(49,{kind:"ammo",amount:8,grenade:1});    // 彈藥箱+8發;round30使用者追加:同時手榴彈+1無上限
  P(50,{kind:"weapon",weapon:2,ammo:6}); // proven +6     // 機槍
  P(51,{kind:"weapon",weapon:3,ammo:6});     // 格林機槍
  P(52,{kind:"treasure",score:100});         // 十字架
  P(53,{kind:"treasure",score:500});         // 聖杯
  P(54,{kind:"treasure",score:1000});        // 珠寶箱
  P(55,{kind:"treasure",score:5000});        // 皇冠
  P(56,{kind:"life"});                       // 1UP
  P(57,{kind:"health",amount:1});            // gibs（derived 條件簡化）
  P(61,{kind:"health",amount:1});            // 血窪 gibs
  defs[124]={sprite:95,block:false};         // 死守衛屍體（精靈 derived，查證後校正）
  STATIC_DEFS=defs;
  STATIC_SPRITE={clip:28,mgDrop:29};         // 彈匣 spr28 / 機槍 spr29（proven）

  // 敵人 plane1（round6 反編譯更正）：每36一難度層（108/144/180），層內
  // 守衛站立+0 守衛巡邏+4 軍官站立+8 軍官巡邏+12（+16死守衛124/+17空），
  // SS站立+18 SS巡邏+22 狗站立+26 狗巡邏+30；朝向 +0東+1北+2西+3南。
  // 證據 proven：ScanInfoPlane 跳表 file0xea8f（tile-19 索引）逐 case 反組譯，
  // 例 108->0xe822 SpawnStand(class0)、112->0xe851 SpawnPath(class0)、
  // 116->0xe88d SpawnStand(class1)、126->0xe8eb SpawnStand(class2)、
  // 134->0xe949 SpawnStand(class3)；SpawnStand/Path class0守衛1軍官2SS3狗8變種人
  // （狀態表 DG0x1c78守衛/0x1fa8軍官/0x2298SS/0x2118變種人）。
  // 難度門檻 proven：層0 全部難度、層1 難度>=2（0xe815 cmp [0x8cd0],2 jge）、
  // 層2 難度>=3（0xe808 cmp 3 jge）；difficulty 枚舉0..3（選單索引直接傳入
  // NewGame 0x9c0b/0x7493，TakeDamage 0x14d0e cmp0 傷害/4，血量表4列索引）。
  // 故難度0與1敵人配置相同（原版規則），差異在受傷/4與變種人/Boss血量。
  const map={};
  const dirIdx=[1,0,3,2]; // 東北西 -> facing index（0北1東2南3西）: 東1 北0 西3 南2
  const layers=[{base:108,diff:0},{base:144,diff:2},{base:180,diff:3}];
  const kinds=[["guard",0,"stand"],["guard",4,"patrol"],["officer",8,"stand"],
               ["officer",12,"patrol"],["ss",18,"stand"],["ss",22,"patrol"],
               ["dog",26,"stand"],["dog",30,"patrol"]];
  for(const layer of layers)
    for(const [type,off,mode] of kinds)
      for(let d=0;d<4;d++)
        map[layer.base+off+d]={type,mode,dir:dirIdx[d],diff:layer.diff};
  // 變種人：站立216/234/252、巡邏220/238/256（每18一層）
  const mLayers=[{base:216,diff:0},{base:234,diff:2},{base:252,diff:3}];
  for(const layer of mLayers){
    for(let d=0;d<4;d++){
      map[layer.base+d]={type:"mutant",mode:"stand",dir:dirIdx[d],diff:layer.diff};
      map[layer.base+4+d]={type:"mutant",mode:"patrol",dir:dirIdx[d],diff:layer.diff};
    }
  }
  // Boss（單一編碼，derived 分布證據；精靈查證後校正）
  // round6 Boss朝向: spawn函數dir(8方向) Hans6S/Gretel2N/Otto2N/Fett6S/Schabbs6S/Fake2N/Mecha6S/Ghost0E
  // exe: 0x16d8b,0x16ddd,0x17299,0x17300,0x17232,0x17a39,0x17aa0,0x171c3; dirIdx E0 N1 S2 W3
  const bossCodes={160:["fakeHitler",0],178:["hitler",2],179:["fettgesicht",2],196:["schabbs",2],
    197:["gretel",0],214:["hans",2],215:["giftmacher",0],
    224:["ghost",1],225:["ghost",1],226:["ghost",1],227:["ghost",1]}; // dirIdx 北0東1南2西3
  for(const [code,[type,dir]] of Object.entries(bossCodes))
    map[code]={type,mode:"stand",dir,diff:0};
  ENEMY_CODE_MAP=map;

  // Boss 定義：精靈編號 derived（research_maps_ui.md 目視），幀組查證後校正
  const boss=(name,stand,hp,score,extra)=>Object.assign(
    {name,stand,walk:[stand],hp,score,speed:1.641,patrolSpeed:0.547,
     drop:null,boss:true},extra||{}); // B66 移除未讀 sight/shootRange/burst
  BOSS_TYPES.hans=boss("Hans Grosse",296,850,5000);
  BOSS_TYPES.schabbs=boss("Dr. Schabbs",307,950,5000);
  BOSS_TYPES.fakeHitler=boss("假希特勒",321,200,2000);
  BOSS_TYPES.hitler=boss("希特勒",334,900,5000);
  BOSS_TYPES.giftmacher=boss("Otto Giftmacher",360,850,5000);
  BOSS_TYPES.gretel=boss("Gretel Grosse",385,850,5000);
  BOSS_TYPES.fettgesicht=boss("Fettgesicht",396,950,5000);
  BOSS_TYPES.ghost=boss("幽靈",288,0,0,{melee:true,speed:1.602,patrolSpeed:1.602,ghost:true}); // C22-01 hp0/無分/speed1500
})();

// ===== 幀/血量/分數/音效（research_exe.md，exe 靜態證據）=====
(function(){
  const F={
    guard:  {painFrames:[[90,91,92,93],[94,95,96,97]],shootFrames:[96,97,98],
             deathFrames:[91,92,93,95],deathTic:15,deathTics:[15,15,15,0],shootTics:[20,20,20],hpTable:[25,25,25,25],score:100,drop:"clip"},
    officer:{painFrames:[[278,279,280,281],[282,283,284,285]],shootFrames:[285,286,287],
             deathFrames:[279,280,281,283,284],deathTic:11,deathTics:[11,11,11,11,0],shootTics:[6,20,10],hpTable:[50,50,50,50],score:400,drop:"clip"},
    ss:     {painFrames:[[178,179,180,181],[182,183,184,185]],shootFrames:[184,185,186,185,186,185,186,185],
             deathFrames:[179,180,181,183],deathTic:15,deathTics:[15,15,15,0],shootTics:[20,20,10,10,10,10,10,10],hpTable:[100,100,100,100],score:500,drop:"mg"},
    dog:    {shootFrames:[135,136,137,135],deathFrames:[131,132,133,134],deathTic:15,
             hpTable:[1,1,1,1],score:200,drop:null},
    mutant: {painFrames:[[227,228,229,230],[231,232,233,234]],
             shootFrames:[234,235,236,237],
             deathFrames:[228,229,230,232,233],deathTic:7,deathTics:[7,7,7,7,0],shootTics:[6,20,10,20],hpTable:[45,55,55,65],score:700,drop:"clip"},
  };
  for(const [k,v] of Object.entries(F))Object.assign(ENEMY_TYPES[k],v);
  const B={
    hans:{walk:[296,297,298,299],shootFrames:[300,301,302,301,302,301,302,300],
      shootTics:[30,10,10,10,10,10,10,10],deathTic:15,deathTics:[15,15,15,0],
      deathFrames:[304,305,306,303],hpTable:[850,950,1050,1200],score:5000,drop:"goldkey"},
    gretel:{walk:[385,386,387,388],shootFrames:[389,390,391,390,391,390,391,389],
      shootTics:[30,10,10,10,10,10,10,10],deathTic:15,deathTics:[15,15,15,0],
      deathFrames:[393,394,395,392],hpTable:[850,950,1050,1200],score:5000,drop:"goldkey"},
    schabbs:{walk:[307,308,309,310],shootFrames:[311,312],shootTics:[30,10],deathTic:10,
      deathFrames:[307,307,313,314,315,316],deathTics:[10,140,10,10,10,20],
      hpTable:[850,950,1550,2400],score:5000,projectile:"syringe"},
    giftmacher:{walk:[360,361,362,363],shootFrames:[364,365],shootTics:[30,10],deathTic:10,
      deathFrames:[360,360,366,367,368,369],deathTics:[1,140,10,10,10,20],
      hpTable:[850,950,1050,1200],score:5000,projectile:"rocket"},
    fettgesicht:{walk:[396,397,398,399],shootFrames:[400,401,402,403,402,403],
      shootTics:[30,10,10,10,10,10],deathTic:10,
      deathFrames:[396,396,404,405,406,407],deathTics:[1,140,10,10,10,20],
      hpTable:[850,950,1050,1200],score:5000,projectile:"rocket"},
    fakeHitler:{walk:[321,322,323,324],shootFrames:[325],shootTics:[72],deathTic:10,
      deathFrames:[328,329,330,331,332,333],deathTics:[10,10,10,10,10,0],hpTable:[200,300,400,500],score:2000,projectile:"fireball"},
    hitler:{walk:[334,335,336,337],shootFrames:[338,339,340,339,340,339],
      shootTics:[30,10,10,10,10,10],deathTic:10,
      deathFrames:[342,343,344,341],hpTable:[800,950,1050,1200],score:5000,
      phase2:{stand:345,walk:[345,346,347,348],shootFrames:[349,350,351,350,351,350],
        shootTics:[30,10,10,10,10,10],deathTic:10,
        deathFrames:[345,345,353,354,355,356,357,358,359,352],
        deathTics:[1,140,10,10,10,10,10,10,10,20],hpTable:[500,700,800,900]}},
    ghost:{walk:[288,289],shootFrames:[288],deathFrames:[288],deathTic:10,
      hpTable:[0,0,0,0],score:0},
  };
  for(const [k,v] of Object.entries(B))Object.assign(BOSS_TYPES[k],v);
  // 數位音效對應（對照表 proven，用途 derived；research_exe.md §4）
  DIGI_MAP={
    shoot_1:5,shoot_2:4,shoot_3:6,           // 手槍/機槍/鏈炮
    doorOpen:3,doorClose:2,pushwall:15,elevator:30,pickupGibs:22, // digi22=sound61，GetBonus gibs分支push61（0x150ca靜態查證）；1UP為sound44無digi
    enemyAlert_guard:0,enemyAlert_dog:1,enemyAlert_ss:7,enemyAlert_officer:27,
    enemyAlert_hans:8,enemyAlert_gretel:43,bjCheer:32, // B64 digi32 BJ歡呼 proven
    // B64 變種人警覺無 digi（DigiMap 查證無對應），原版無聲，不合成
    enemyAlert_schabbs:25,enemyAlert_giftmacher:37,enemyAlert_fettgesicht:38,
    enemyAlert_fakeHitler:23,enemyAlert_hitler:18,hitlerMorph:31,
    enemyDeath_guard:12,enemyDeath_dog:16,enemyDeath_ss:20,enemyDeath_officer:28,
    enemyDeath_mutant:17,enemyDeath_hans:9,enemyDeath_gretel:44,
    enemyDeath_schabbs:24,enemyDeath_giftmacher:36,enemyDeath_fettgesicht:45,
    enemyDeath_fakeHitler:26,enemyDeath_hitler:19,enemyDeath_mecha:33,
    grenadeBoom:21,enemyShoot_guard:21, // round33 手榴彈爆炸 digi21(量化最像)+AdLib sound86疊加
    enemyShoot_officer:21,enemyShoot_ss:11,
    enemyShoot_mutant:21,enemyShoot_hans:10,
    enemyShoot_gretel:21,enemyShoot_hitler:10,
    // round6音效查證修正: Schabbs丟針sound8/Otto,Fett火箭sound85/Fake火球sound69
    // 皆無digi(DigiMap=-1, T_Shoot跳表0x18481); 狗咬A_Bite(0x18542)無音效;
    // 寶物sound35/36/37/45無digi(GetBonus 0x14f6c起),digi22僅1UP sound61。
    // 上述改game.js SYNTH_SFX合成(derived)或靜音(狗咬,原版無聲)。
    // 其餘原版無 digi（PC/AdLib 合成）：game.js 以 WebAudio 合成短音（derived），
    // 不再誤用用途 unresolved 的 digi14
  };
  // D3 音效 priority 對照（proven DigiMap 表 DG0x104 / research_exe §4）：
  // digi index -> sound 編號，priority 由 AUDIOT chunk header 讀取
  window.DIGI_SOUND_NUM=[21,41,19,18,26,24,11,51,55,50,59,60,29,22,16,46,
    10,52,53,54,56,58,61,62,63,64,65,66,67,68,40,70,72,57,73,74,79,80,81,
    75,76,77,78,82,83,84];
  // 無 digi 的合成音效 sound 編號（GetBonus/OperateDoor/KnifeAttack 等
  // push 立即數靜態查證 proven；未列者 priority 以 derived 預設值計）
  window.SOUND_NUM={locked:6,shoot_0:23,useInvalid:20,wallBump:0,tallyTick:42,tallyEnd:43,tallyZero:47,tallyFull:48,menuEsc:39,dogBite:68,enemyShoot_schabbs:8,
    enemyShoot_giftmacher:85,enemyShoot_fettgesicht:85,
    enemyShoot_fakeHitler:69,pickupAmmo:31,pickupWeapon:30,
    pickupHealth:33,pickupTreasure:35,extraLife:44};
  // 守衛死亡慘叫隨機變體（proven 表）
  window.GUARD_DEATH_SCREAMS=[12,13,13,34,35,40,41,42];
})();
