/* 中文化層（繁體中文）：原版只有英文，以下翻譯為本 HTML5 版新增，
   非原版文字。英文原名保留供對照（本檔即對照表）。
   中文字型：微軟正黑體優先，非 Windows 退回系統 sans-serif。 */
"use strict";
const FONT_STACK = '"Microsoft JhengHei","微軟正黑體","PingFang TC","Noto Sans TC",sans-serif';

/* ICONS 武器表 30 筆逐一翻譯。
   col/row 為圖示在 ICONS sheet（24×24、13 欄）的位置。
   24 個 impl 皆已接上；綿羊/香蕉/忍者繩/蹦極等追加開放項目於
   WEAPON_RULES note 與介面明標「本版追加」。空欄/重複欄無 impl。 */
const WEAPONS = [
  {idx:0, en:"BAZOOKA",        zh:"火箭筒",       col:0, row:0, impl:"bazooka"},
  {idx:1, en:"HOMING MISSILE", zh:"追蹤飛彈",     col:1, row:0, impl:"homing"},
  {idx:2, en:"GRENADE",        zh:"手榴彈",       col:2, row:0, impl:"grenade"},
  {idx:3, en:"CLUSTER BOMB",   zh:"集束炸彈",     col:3, row:0, impl:"cluster"},
  {idx:4, en:"SHOTGUN",        zh:"霰彈槍",       col:4, row:0, impl:"shotgun"},
  {idx:5, en:"UZI",            zh:"烏茲衝鋒槍",   col:5, row:0, impl:"uzi"},
  {idx:6, en:"FIRE PUNCH",     zh:"火焰拳",       col:6, row:0, impl:"firepunch"},
  {idx:7, en:"DRAGONBALL",     zh:"龍焰彈",       col:7, row:0, impl:"dragonball"},
  {idx:8, en:"DYNAMITE",       zh:"炸藥",         col:8, row:0, impl:"dynamite"},
  {idx:9, en:"MINE",           zh:"地雷",         col:9, row:0, impl:"mine"},
  {idx:10,en:"AIRSTRIKE",      zh:"空襲",         col:10,row:0, impl:"airstrike"},
  {idx:11,en:"TELEPORT",       zh:"瞬移",         col:11,row:0, impl:"teleport"},
  {idx:12,en:"BLOWTORCH",      zh:"噴火鑽",       col:12,row:0, impl:"blowtorch"},
  {idx:13,en:"PNEUMATIC DRILL",zh:"氣動鑽",       col:0, row:1, impl:"drill"},
  {idx:14,en:"NINJA ROPE",     zh:"忍者繩",       col:1, row:1, impl:"ninja"}, // v23面板接上（v22 F8入口、彈藥3依武器選項表）
  {idx:15,en:"BUNGEE",         zh:"高空彈跳繩",   col:2, row:1, impl:"bungee"}, // v23面板接上（v22入口、彈藥1 HTML5追加）
  {idx:16,en:"GIRDERS",        zh:"鋼樑",         col:3, row:1, impl:"girder"},
  {idx:17,en:"KAMIKAZE",       zh:"神風特攻",     col:4, row:1, impl:"kamikaze"},
  {idx:18,en:"PROD",           zh:"推擠",         col:5, row:1, impl:"prod"},
  {idx:19,en:"(空白)",        zh:"空欄",         col:null,row:null},
  {idx:20,en:"(空白)",        zh:"空欄",         col:null,row:null},
  {idx:21,en:"(空白)",        zh:"空欄",         col:null,row:null},
  {idx:22,en:"SKIP GO",        zh:"跳過回合",     col:9, row:1, impl:"skip"},
  {idx:23,en:"SURRENDER",      zh:"投降",         col:10,row:1, impl:"surrender"},
  {idx:24,en:"BANANA BOMB",    zh:"香蕉炸彈",     col:7, row:1, impl:"banana"}, // v21使用者授權開放，彈藥1發HTML5追加（demo初始0）
  {idx:25,en:"MINIGUN",        zh:"迷你機槍",     col:6, row:1, impl:"minigun"},
  {idx:26,en:"SHEEP",          zh:"綿羊",         col:8, row:1, impl:"sheep"}, // v21開放，中文名依使用者指定「綿羊」
  {idx:27,en:"CLUSTER BOMB (重複)", zh:"集束炸彈（重複欄）", col:3, row:0},
  {idx:28,en:"UZI (重複)",          zh:"烏茲衝鋒槍（重複欄）", col:5, row:0},
  {idx:29,en:"MINE (重複)",         zh:"地雷（重複欄）",       col:9, row:0},
];

/* 已實作武器的規則：傷害與彈藥數來自原版 README.TXT 與反編譯證據；
   集束 23/24、香蕉 56/55 等半徑已定案（EVIDENCE），追加武器明標追加。 */
const WEAPON_RULES = {
  bazooka:   {ammo:Infinity, dmg:50, radius:45, wind:true,  charge:true,  note:"無限彈藥、受風力與重力"},
  homing:    {ammo:2,        dmg:50, radius:45, wind:false,  charge:true,  note:"限量二發、可點選目標指定，未點選以畫面中心為目標，再蓄力發射"},
  grenade:   {ammo:Infinity, dmg:50, radius:45, wind:false, charge:true,  note:"無限、不受風力、引信一至五秒、彈跳高低可調"},
  cluster:   {ammo:5,        dmg:30, radius:23, wind:false, charge:true,  note:"限量五發、引信一至五秒、彈跳高低可調、母彈半徑二十三各三十傷、分裂五顆小炸彈半徑二十四各三十傷"},
  shotgun:   {ammo:Infinity, dmg:25, radius:20, wind:false, charge:false, note:"每回合可打兩槍、每槍二十五傷"},
  uzi:       {ammo:Infinity, dmg:5, radius:16, wind:false, charge:false, note:"每發五傷、十四發、累積上限五十"},
  minigun:   {ammo:1, dmg:5, radius:16, wind:false, charge:false, note:"限量一發（本版追加；原版彈藥表無限、旗標閘門未開放）、二十四發子彈、累積上限八十"},
  firepunch: {ammo:Infinity, dmg:30, radius:12, wind:false, charge:false, note:"近身三十傷、把蟲打飛並破壞上方地形"},
  dragonball:{ammo:Infinity, dmg:30, radius:12, wind:false, charge:false, note:"近身三十傷、水平擊飛"},
  dynamite:  {ammo:1,        dmg:75, radius:75, wind:false, charge:false, note:"限量一個、七十五傷、五秒引信"},
  mine:      {ammo:2,        dmg:50, radius:45, wind:false, charge:false, note:"限量二個、接近觸發五十傷"},
  airstrike: {ammo:1,        dmg:30, radius:24, wind:false, charge:false, note:"限量一次、點選目標位置（未點選以畫面中心為目標）、八顆半徑二十四各三十傷"},
  teleport:  {ammo:2,        dmg:0,  radius:0,  wind:false, charge:false, note:"限量二次、點選位置瞬移（未點選以畫面中心為目標）"},
  blowtorch: {ammo:Infinity, dmg:15, radius:9,  wind:false, charge:false, note:"鑽入地形、碰到對手十五傷"},
  drill:     {ammo:Infinity, dmg:15, radius:9,  wind:false, charge:false, note:"向下鑽地、碰到對手十五傷"},
  kamikaze:  {ammo:Infinity, dmg:50, radius:38, wind:false, charge:false, note:"衝向敵方、接觸三十傷並擊飛、撞牆自爆五十傷"},
  prod:      {ammo:Infinity, dmg:0,  radius:0,  wind:false, charge:false, note:"輕推對手下懸崖"},
  girder:    {ammo:3,        dmg:0,  radius:0,  wind:false, charge:false, note:"限量三個、點選位置（未點選以畫面中心為目標）、左鍵旋轉、右鍵開武器圖示列、空白放置（方向鍵或觸控亦可旋轉）"}, // v11-28 鋼樑說明左鍵旋轉/右鍵開列/空白放置（0x2b884僅左鍵旋轉）
  skip:      {ammo:Infinity, dmg:0,  radius:0,  wind:false, charge:false, note:"跳過本回合"},
  surrender: {ammo:Infinity, dmg:0,  radius:0,  wind:false, charge:false, note:"整隊投降"},
  banana:    {ammo:1,        dmg:50, radius:56, wind:false, charge:true,  note:"限量一發（本版追加，試玩版初始零；作弊模式開啟無限）、引信一至五秒、彈跳高低可調、母彈半徑五十六各五十傷、分裂五顆小炸彈半徑五十五各五十傷"},
  sheep:     {ammo:1,        dmg:75, radius:45, wind:false, charge:false, note:"限量一隻（本版追加，試玩版初始零；作弊模式開啟無限）、放出後行走、引信五秒引爆七十五傷（引信為推定追加）"},
  ninja:     {ammo:3,        dmg:0,  radius:0,  wind:false, charge:false, note:"限量三發（本版追加限制；原版彈藥表為無限、入口追加）、空白勾地形、方向鍵擺盪、上下收放繩、空白脫離"},
  bungee:    {ammo:1,        dmg:0,  radius:0,  wind:false, charge:false, note:"限量一發（本版追加）、彈性擺盪、方向鍵擺盪、空白脫離"},
};

const STR = {
  turnOf: (team, worm) => `${team}・${worm}的回合`,
  wind: "風力",
  power: "蓄力",
  weapon: "武器",
  ammoInf: "無限",
  ammoLeft: n => `剩餘${n}`, // 鋼樑/瞬移/綿羊等非「發」單位不誤稱
  demoMissing: "試玩版未開放",
  notImpl: "尚未實作",
  fuse: s => `引信${s}秒`,
  shotsLeft: n => `還可打${n}槍`,
  timeUp: "時間到！",
  getEm: "進攻！",
  drowned: name => `${name}掉進水裡了！`,
  burned: name => `${name}掉進熔岩了！`,
  blownOut: name => `${name}被炸出地圖了！`,
  died: name => `${name}陣亡！`,
  surrendered: team => `${team}投降了！`,
  win: team => `${team}獲勝！`,
  draw: "平手！",
  matchEnd: "比賽時間到。",
  allDead: "對方全滅。",
  pickTarget: "點選目標位置",
  retreat: "撤退！快逃開！",
  invalidSpot: "這個位置不能放！",
  paused: "暫停",
  aiTurn: "電腦思考中…",
  bounce: v => `彈跳${v}`,
  themeSnow: "雪地",
  themeMars: "火星",
  themeHell: "地獄",
};
const DEFAULT_TEAMS = [
  {name:"紅隊", worms:["阿紅","小辣椒","火焰蟲","赤兔"]},
  {name:"藍隊", worms:["阿藍","小雪球","冰河蟲","蒼鷹"]},
];
