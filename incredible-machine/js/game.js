'use strict';
/* 神奇機器 HTML 版第二輪碰撞幾何
   證據：87 關零件/座標/音樂/密碼、零件密度/質量/restitution(表B+4)/friction(表B+6)、
   重力/浮力公式（512 subpixel）、tick 約 29.587fps（PIT divisor 5041、每 frame 8 ticks）、
   零件箱順序、goal 函式字面條件。polygon 逐點座標已由 slot2 靜態模擬提取
   （資料/polygons.json），碰撞改 polygon 邊/SAT MTV；凹多邊形 MTV、slide 摩擦細節、
   rope 精確迭代仍為近似/推導，報告明標，不冒充原版逐幀結果。 */
const D = window.TIM_DATA;
const W = 576, H = 368; // 遊戲區邏輯尺寸；畫面本體遊戲640x448/標題640x400/Sierra640x480（第四輪UI線證實）
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const PART = {}; D.parts.forEach(p => PART[p.type] = p);
const BALLS = new Set([0,9,28,43,44]);
const DYNAMIC = new Set([0,4,9,11,12,17,19,28,36,42,43,44,45]); // 第十輪B線:13/15/22/29/31固定型放置不下落
const ROTATORS = new Set([3,5,6,14,31,38,40,50]);
const STRETCH = new Set([1,2,5,46,48]); // 47彎角牆不可拉伸
/* 第二輪碰撞幾何：POLY 為 slot2 靜態模擬提取的原版 polygon byte offset
   （資料/polygons.json；45/58 型別有座標，13/58 證實無 polygon/點數0）。
   p=state0未翻轉，f=state0翻轉，s=state變體（鍵尾 f 為翻轉）。
   牆1/46/48與輸送帶5/鼠輪6為公式矩形，不入表。超出有效 state 的鄰表垃圾值不採用。 */
const POLY={"0":{"p":[[8,0],[23,0],[31,8],[31,23],[23,31],[8,31],[0,23],[0,8]]},"2":{"p":[[0,0],[15,15],[15,31],[0,16]],"f":[[0,15],[15,0],[15,16],[0,31]],"s":{"1":[[0,0],[31,15],[31,31],[0,16]],"1f":[[0,15],[31,0],[31,16],[0,31]],"2":[[0,0],[47,15],[47,31],[0,16]],"2f":[[0,15],[47,0],[47,16],[0,31]],"3":[[0,0],[63,15],[63,31],[0,16]],"3f":[[0,15],[63,0],[63,16],[0,31]]}},"3":{"p":[[0,32],[79,3],[79,8],[44,21],[44,34],[36,34],[36,24],[0,36]],"s":{"1":[[0,17],[79,17],[79,21],[44,21],[44,34],[36,34],[36,21],[0,21]],"1f":[[0,17],[79,17],[79,21],[44,21],[44,34],[36,34],[36,21],[0,21]],"2":[[0,3],[79,32],[79,36],[44,24],[44,34],[36,34],[36,21],[0,8]],"2f":[[0,3],[79,32],[79,36],[44,24],[44,34],[36,34],[36,21],[0,8]]}},"4":{"p":[[0,10],[12,0],[22,0],[31,10],[31,28],[19,43],[11,43],[0,29]]},"9":{"p":[[8,0],[23,0],[31,8],[31,23],[23,31],[8,31],[0,23],[0,8]]},"11":{"p":[[0,24],[19,0],[25,0],[45,24],[45,63],[43,63],[43,26],[34,16],[11,16],[2,26],[2,63],[0,63]]},"12":{"p":[[0,7],[10,0],[36,26],[36,37],[10,40]],"f":[[3,26],[29,0],[39,10],[29,40],[3,37]]},"13":{"p":[[0,0],[31,0],[31,31],[0,31]]},"14":{"p":[[8,0],[23,0],[31,8],[31,23],[23,31],[8,31],[0,23],[0,8]]},"15":{"p":[[0,18],[11,0],[37,0],[47,18],[47,35],[39,47],[8,47],[0,34]]},"16":{"p":[[0,0],[44,18],[63,20],[63,27],[44,29],[0,47]],"f":[[0,20],[19,18],[63,0],[63,47],[19,29],[0,27]],"s":{"1":[[0,10],[44,18],[63,20],[63,27],[44,29],[0,37]],"1f":[[0,20],[19,18],[71,10],[71,37],[19,29],[0,27]],"2":[[0,15],[44,18],[63,20],[63,27],[44,29],[0,32]],"2f":[[0,20],[19,18],[71,15],[71,32],[19,29],[0,27]]}},"17":{"p":[[0,19],[10,40],[25,40],[36,20],[27,47],[8,47]]},"18":{"p":[[9,37],[18,6],[60,0],[63,20],[47,30],[47,39],[34,51],[22,51]],"f":[[0,20],[3,0],[45,6],[54,37],[41,51],[29,51],[16,39],[16,30]]},"19":{"p":[[0,14],[5,0],[37,18],[27,27],[20,27]],"f":[[10,18],[42,0],[47,14],[27,27],[20,27]]},"20":{"p":[[28,0],[39,1],[39,5],[28,6]],"f":[[0,0],[11,1],[11,5],[0,6]]},"21":{"p":[[8,8],[15,8],[15,9],[8,9]],"s":{"4":[[15,24],[8,24],[8,23],[15,23]],"4f":[[15,24],[8,24],[8,23],[15,23]]}},"22":{"p":[[103,0],[134,0],[127,47],[111,47]],"f":[[0,0],[31,0],[24,47],[8,47]],"s":{"1":[[103,5],[134,5],[127,47],[111,47]],"1f":[[0,5],[31,5],[24,47],[8,47]],"2":[[103,10],[134,10],[127,47],[111,47]],"2f":[[0,10],[31,10],[24,47],[8,47]]}},"24":{"p":[[0,11],[22,0],[31,14],[23,31],[3,31]],"f":[[0,14],[9,0],[31,11],[28,31],[8,31]]},"25":{"p":[[0,4],[23,4],[31,0],[31,16],[23,12],[0,12]],"f":[[8,4],[31,4],[31,12],[8,12],[0,16],[0,0]]},"26":{"p":[[21,0],[71,0],[71,31],[21,31]]},"27":{"p":[[0,30],[7,10],[18,1],[63,3],[63,9],[27,16],[12,30]],"f":[[0,3],[45,1],[56,10],[63,30],[51,30],[36,16],[0,9]]},"28":{"p":[[3,0],[11,0],[14,4],[14,10],[11,14],[3,14],[0,10],[0,4]]},"31":{"p":[[17,42],[33,12],[40,13],[42,37],[66,60],[66,68],[56,78],[23,67],[0,76]],"f":[[49,37],[51,13],[58,12],[74,42],[91,76],[68,67],[35,78],[25,68],[25,60]]},"32":{"p":[[0,15],[9,9],[29,9],[38,18],[38,22],[27,32],[11,32],[0,22]]},"33":{"p":[[0,8],[6,0],[30,0],[36,7],[36,16],[17,35],[0,16]]},"34":{"p":[[0,53],[20,0],[39,55],[25,61],[25,72],[16,72],[16,61]]},"35":{"p":[[0,12],[16,0],[47,5],[47,20],[26,21],[9,27]],"f":[[38,27],[21,21],[0,20],[0,5],[31,0],[47,12]],"s":{"1":[[5,21],[17,10],[47,5],[47,20],[26,21],[9,27]],"1f":[[38,27],[21,21],[0,20],[0,5],[30,10],[43,21]]}},"36":{"p":[[4,0],[10,0],[14,51],[0,51]]},"37":{"p":[[0,4],[10,0],[17,11],[39,7],[39,26],[17,20],[11,33],[0,31]],"f":[[0,7],[22,11],[29,0],[39,4],[39,31],[28,33],[22,20],[0,26]],"s":{"1":[[0,8],[9,4],[16,14],[39,16],[39,18],[16,20],[9,27],[0,24]],"1f":[[0,16],[23,14],[30,4],[39,8],[39,24],[30,27],[23,30],[0,18]]}},"39":{"p":[[0,11],[47,11],[47,27],[0,27]]},"40":{"p":[[8,47],[18,17],[28,47]]},"42":{"p":[[0,6],[12,0],[23,6],[23,10],[0,10]]},"43":{"p":[[7,0],[15,0],[22,8],[22,15],[14,22],[8,22],[0,15],[0,8]]},"44":{"p":[[3,0],[11,0],[14,4],[14,10],[11,14],[3,14],[0,10],[0,4]]},"45":{"p":[[8,31],[14,22],[21,31]]},"47":{"p":[[0,0],[19,1],[30,12],[31,31],[16,31],[16,20],[11,15],[0,15]],"s":{"1":[[0,31],[1,12],[12,1],[31,0],[31,15],[20,15],[15,20],[15,31]],"1f":[[0,31],[1,12],[12,1],[31,0],[31,15],[20,15],[15,20],[15,31]],"2":[[0,16],[11,16],[16,11],[16,0],[31,0],[30,19],[19,30],[0,31]],"2f":[[0,16],[11,16],[16,11],[16,0],[31,0],[30,19],[19,30],[0,31]],"3":[[0,0],[15,0],[15,11],[20,16],[31,16],[31,31],[12,30],[1,19]],"3f":[[0,0],[15,0],[15,11],[20,16],[31,16],[31,31],[12,30],[1,19]]}},"50":{"p":[[0,19],[26,0],[53,24],[48,46],[6,46]],"f":[[0,24],[27,0],[53,19],[47,46],[5,46]]},"55":{"p":[[0,0],[84,0],[84,15],[0,15]]},"56":{"p":[[25,0],[25,60],[114,60],[114,0],[248,0],[248,182],[0,182]],"s":{"1":[[240,0],[248,0],[248,16],[246,20],[244,20],[242,16],[240,16]],"1f":[[240,0],[248,0],[248,16],[246,20],[244,20],[242,16],[240,16]]}},"57":{"p":[[0,0],[31,0],[31,1],[0,1]],"s":{"1":[[0,0],[31,0],[31,15],[0,15]],"1f":[[0,0],[31,0],[31,15],[0,15]]}}};
/* descriptor 多子圖表：audit_d_round4.csv 142 state 解析（表B+22，第四輪稽核線靜態提取）。
   格式 DESC[type][state]=[layer,[[sub,ox,oy],...],chain?[layer,[[sub,ox,oy]]]] */
const DESC={"13":{"0":[3,[[0,0,3],[1,0,0],[2,9,9]]],"1":[3,[[0,0,3],[1,0,0],[3,9,9]]],"2":[3,[[0,0,3],[1,0,0],[4,9,9]]],"3":[3,[[0,0,3],[1,0,0],[5,9,9]]],"4":[3,[[0,0,3],[1,0,0],[6,9,9]]],"5":[3,[[0,0,3],[1,0,0],[7,8,9]]],"6":[3,[[0,0,3],[1,0,0],[8,9,9]]],"7":[3,[[0,0,3],[1,0,0],[9,9,8]]],"8":[3,[[0,0,3],[10,0,-21],[2,9,9]]],"9":[3,[[0,0,3],[11,1,-34],[2,9,9]]],"10":[3,[[0,0,3],[12,-6,-59],[2,9,9]]],"11":[3,[[0,0,3],[13,-4,-25],[2,9,9]]],"12":[3,[[0,0,3],[14,-6,-30],[2,9,9]]],"13":[3,[[0,0,3],[15,-4,-25],[2,9,9]]],"14":[3,[[0,0,3],[16,-4,-25],[2,9,9]]],"15":[3,[[0,0,3],[17,-4,-25],[2,9,9]]],"16":[3,[[0,0,3],[18,-4,-25],[2,9,9]]],"17":[3,[[0,0,3],[19,-4,-25],[2,9,9]]],"18":[3,[[0,0,3],[20,-4,-25],[2,9,9]]]},"15":{"0":[3,[[0,0,0],[1,10,11],[12,10,27]]],"1":[3,[[0,0,0],[2,15,9],[12,10,27]]],"2":[3,[[0,0,0],[3,26,16],[12,10,27]]],"3":[3,[[0,0,0],[4,31,17],[12,10,27]]],"4":[3,[[0,0,0],[5,26,16],[12,10,27]]],"5":[3,[[0,0,0],[6,10,11],[12,10,27]]],"6":[3,[[0,0,0],[7,7,11],[12,10,27]]],"7":[3,[[0,0,0],[8,6,10],[12,10,27]]],"8":[3,[[0,0,0],[9,7,16],[12,10,27]]],"9":[3,[[0,0,0],[10,8,16],[12,10,27]]],"10":[3,[[0,0,0],[11,6,10],[12,10,27]]],"11":[3,[[13,-16,8]]],"12":[3,[[14,-19,15]]],"13":[3,[[15,-25,19]]],"14":[3,[[16,-28,25],[17,5,39]]],"15":[3,[[16,-28,25],[18,5,31]]],"16":[3,[[16,-28,25],[19,3,29]]],"17":[3,[[16,-28,25],[20,5,29]]],"18":[3,[[16,-28,25],[21,-5,27]]],"19":[3,[[16,-28,25],[22,-5,22]]],"20":[3,[[16,-28,25],[23,1,31]]],"21":[3,[[16,-28,25],[24,5,36]]],"22":[3,[[16,-28,25],[25,5,38]]]},"18":{"0":[4,[[0,0,0],[9,9,13]]],"1":[4,[[0,0,0],[9,9,13],[10,-9,-6]]],"2":[4,[[0,0,0],[9,9,13],[11,-9,-6]]],"3":[4,[[0,0,0],[9,9,13],[12,-6,-5]]],"4":[4,[[0,0,0],[9,9,13],[13,-7,-3]]],"5":[4,[[0,0,0],[9,9,13],[14,-6,-2]]],"6":[4,[[1,-7,-8],[9,9,13]]],"7":[4,[[2,-8,-11],[9,9,13]]],"8":[4,[[3,-2,-3],[9,9,13]],[0,[[4,83,-33]]]],"9":[4,[[5,-2,-7],[9,9,13]],[0,[[6,101,-46]]]],"10":[4,[[7,-3,-3],[9,9,13]],[0,[[8,127,-33]]]],"11":[4,[[0,0,0],[9,9,13],[15,0,2]]]},"19":{"0":[3,[[0,0,0]]],"1":[3,[[0,0,0],[1,40,9]]],"2":[3,[[0,0,0],[2,39,10]]],"3":[3,[[0,0,0],[3,39,9]]],"4":[3,[[0,0,0],[4,37,13]]],"5":[3,[[0,0,0],[5,38,12]]]},"21":{"0":[5,[[0,0,0],[1,8,8]]],"1":[5,[[0,0,0],[1,8,8],[3,29,4]]],"2":[5,[[0,0,0],[1,8,8],[3,29,18]]],"3":[5,[[0,0,0],[1,8,8],[3,29,4],[3,29,18]]],"4":[5,[[0,0,0],[2,8,8]]],"5":[5,[[0,0,0],[2,8,8],[3,29,4]]],"6":[5,[[0,0,0],[2,8,8],[3,29,18]]],"7":[5,[[0,0,0],[2,8,8],[3,29,4],[3,29,18]]]},"22":{"0":[4,[[0,0,19],[2,103,0],[1,40,16]]],"1":[4,[[0,0,19],[2,103,5],[1,40,16]]],"2":[4,[[2,103,10],[1,40,16]]]},"24":{"0":[4,[[0,0,8],[1,16,0]]],"1":[4,[[0,0,8],[2,16,0]]],"2":[4,[[0,0,8],[3,16,0]]],"3":[4,[[0,0,8],[4,16,0]]]},"26":{"0":[5,[[0,0,0],[1,21,0]]],"1":[5,[[0,0,0],[2,21,-6]]],"2":[5,[[0,0,0],[3,21,1]]],"3":[5,[[0,0,0],[4,21,-5]]],"4":[5,[[0,0,0],[1,21,0],[5,5,4]]],"5":[5,[[0,0,0],[2,21,-6],[5,5,4]]],"6":[5,[[0,0,0],[3,21,1],[5,5,4]]],"7":[5,[[0,0,0],[4,21,-5],[5,5,4]]],"8":[5,[[0,0,0],[1,21,0],[5,5,18]]],"9":[5,[[0,0,0],[2,21,-6],[5,5,18]]],"10":[5,[[0,0,0],[3,21,1],[5,5,18]]],"11":[5,[[0,0,0],[4,21,-5],[5,5,18]]],"12":[5,[[0,0,0],[1,21,0],[5,5,4],[5,5,18]]],"13":[5,[[0,0,0],[2,21,-6],[5,5,4],[5,5,18]]],"14":[5,[[0,0,0],[3,21,1],[5,5,4],[5,5,18]]],"15":[5,[[0,0,0],[4,21,-5],[5,5,4],[5,5,18]]]},"27":{"0":[4,[[0,0,0]]],"1":[4,[[1,-1,-5]]],"2":[4,[[2,-2,-3]]],"3":[4,[[3,-15,-6]]],"4":[4,[[4,-11,-3]]],"5":[4,[[0,-2,0],[5,64,-12]]],"6":[4,[[0,0,0]]]},"29":{"0":[2,[[0,0,0],[4,20,28]]],"1":[2,[[1,-8,-18],[5,20,28]]],"2":[2,[[2,0,0],[4,19,2]]],"3":[2,[[3,-8,0],[5,19,2]]]},"31":{"0":[4,[[0,0,12],[4,40,0]]],"1":[4,[[0,0,12],[5,40,6]]],"2":[4,[[1,0,12],[5,40,6]]],"3":[4,[[2,0,12],[5,40,6]]],"4":[4,[[3,0,12],[5,40,6]]],"5":[4,[[0,0,12],[4,40,0],[6,14,1]]],"6":[4,[[0,0,12],[4,40,0],[7,16,1]]],"7":[4,[[0,0,12],[4,40,0],[8,16,1]]],"8":[4,[[0,0,12],[4,40,0],[9,15,1]]],"9":[4,[[0,0,12],[5,40,6],[6,14,1]]],"10":[4,[[0,0,12],[5,40,6],[7,16,1]]],"11":[4,[[0,0,12],[5,40,6],[8,16,1]]],"12":[4,[[0,0,12],[5,40,6],[9,14,1]]]},"36":{"0":[3,[[0,0,0],[1,3,45]]],"1":[3,[[0,0,0],[2,2,45]]],"2":[3,[[0,0,0],[3,2,45]]],"3":[3,[[0,0,0],[4,0,45]]],"4":[3,[[0,0,0],[5,-2,45]]],"5":[3,[[0,0,0],[6,-2,45]]],"6":[3,[[0,0,0],[7,0,44]]],"7":[3,[[0,0,0],[8,1,46]]],"8":[3,[[0,0,0],[9,0,46]]],"9":[3,[[0,0,0],[10,0,46]]]},"37":{"0":[0,[[0,0,0]],[4,[[1,21,17]]]],"1":[4,[[2,-2,4]]]},"38":{"0":[5,[[0,0,0]]],"1":[5,[[0,0,0],[1,52,4]]],"2":[5,[[0,0,0],[1,52,18]]],"3":[5,[[0,0,0],[1,52,4],[1,52,18]]]},"39":{"0":[4,[[0,0,0]],[0,[[1,0,9]]]],"1":[4,[[2,0,0]],[0,[[3,0,9]]]],"2":[4,[[4,0,0]],[0,[[5,0,9]]]],"3":[4,[[6,0,0]],[0,[[1,0,9]]]],"4":[4,[[7,0,-3]],[0,[[1,0,9]]]]},"45":{"0":[3,[[0,0,0]]],"1":[3,[[0,0,0],[1,11,-4]]],"2":[3,[[0,0,0],[2,11,-4]]],"3":[3,[[0,0,0],[3,11,-4]]],"4":[3,[[0,0,0],[4,11,-4]]],"5":[3,[[0,0,0],[5,11,-4]]]}};
/* +24 偏移表（50 state，audit_d）：OFF[type][state]=[ox,oy]，繪製 x+=ox、y+=oy（原版 y 取代語意見報告，HTML 以相加對齊子圖，推導） */
const OFF={"3":{"0":[0,0],"1":[0,12],"2":[0,0]},"4":{"0":[0,0],"1":[-15,-9],"2":[-20,-5],"3":[-28,8],"4":[-30,25],"5":[-26,41],"6":[-26,56]},"12":{"0":[0,0],"1":[-6,-16],"2":[19,-1],"3":[14,0],"4":[10,0],"5":[8,0],"6":[6,-2],"7":[-1,-2],"8":[-5,-2],"9":[-9,-3]},"16":{"0":[0,0],"1":[-8,8],"2":[-11,12]},"20":{"0":[0,0],"1":[4,-3],"2":[1,-12]},"25":{"0":[0,0],"1":[0,-10]},"35":{"0":[0,0],"1":[7,-12],"2":[-29,-3],"3":[-84,-6],"4":[-15,-3],"5":[-29,-3],"6":[-30,5],"7":[-21,5],"8":[-25,6],"9":[-21,6]},"40":{"0":[0,0],"1":[-3,-3],"2":[-4,-4],"3":[-3,-3]},"41":{"0":[0,0],"1":[-4,-13],"2":[0,-6],"3":[13,9],"4":[20,19],"5":[20,20]},"42":{"0":[0,0],"1":[0,1]}};
/* 圖層 byte28/29（表B，audit_d 58 型）：值小=前景，255=永遠前景 */
const LAYER28=[3, 4, 4, 4, 3, 4, 4, 2, 1, 3, 1, 2, 3, 3, 4, 3, 4, 2, 4, 3, 3, 5, 4, 2, 4, 2, 5, 4, 3, 2, 3, 4, 3, 3, 4, 3, 3, 4, 5, 4, 4, 0, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 0];
const LAYER29=[255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 0, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 0, 255, 0, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255];
const NO_POLY=new Set([7,8,10,23,29,30,38,41,49,51,52,53,54]);
const CONNECT_PT={4:[16,47],11:[21,2],17:[18,0],33:[18,35],36:[11,60],45:[15,2],55:[48,0],57:[16,0]};
const FPS = 1193182/5041/8; // 約29.587，PIT divisor證實、fps推導
/* BOUNCE2/BOUNCE3 原版 EXE 無呼叫點（第四輪可解性線全映像掃描）：表內保留標示未使用、不接觸發 */
const SFX = {bounce:'0003_BOUNCE1',bounce2:'0004_BOUNCE2',bounce3:'0005_BOUNCE3',pop:'0014_POP',explo:'0008_EXPLO',
 gun:'0011_GUNSHOT',cannon:'0006_CANNON',cat:'0007_CAT',mouse:'0013_MOUSE',glass:'0010_GLASS',
 rocket:'0015_ROCKET',switch:'0017_SWITCH',fan:'0009_FAN',belt:'0001_BELT',bike:'0002_BIKE',
 hum:'0012_HUM',shears:'0016_SHEARS',teeter:'0018_TEETER',whew:'0019_WHEW',step:'0020_FOOTSTEP'};
const MUSIC_FILE = {1001:'1001_TIM',1002:'1002_TIM_EURO',1003:'1003_TIM_FUNK',1004:'1004_TIM_REGG',
 1005:'1005_TIM_ZYDI',1006:'1006_TIM_ROCK',1007:'1007_TIM_WEST',1008:'1008_TIM_BLUZ',
 1009:'1009_TIM_CLAS',1010:'1010_TIM_SLSA',1011:'1011_TIM_PLKA',1012:'1012_TIM_CRUZ',
 1013:'1013_TIM_ROK2',1014:'1014_TIM_RMNT',1015:'1015_TIM_FUSN',1016:'1016_TIM_METL'};

/* goal 規則：依關卡目標文字 + goal 函式比較型別推導（逐關證據等級見報告）。
   kind: gone=全部消失/破掉, goneN=消失至少N, alive=全部存活, below/above=全部掉出/飛出,
   on=全部開啟, lit=全部點燃, fired=全部發射, broken=全部打破, notBroken=全部未打破,
   inType=全部進入指定型別區域, nearType=全部靠近指定型別, state=全部進入狀態,
   custom=特殊（見 evalGoal） */
const GOAL_RULES = {
 1:['inType',9,47],2:['inType',0,47],3:['gone',4],4:['below',0],5:['nearType',28,48],
 6:['state',6,'spin'],7:['broken',15],8:['gone',4],9:['state',17,'lowered'],10:['fired',27],
 11:['on',24],12:['inType',44,47],13:['state',14,'spin'],14:['fired',18],15:['fired',18],
 16:['lit',45],17:['gone',19],18:['custom','mortHome'],19:['state',31,'ride'],20:['custom','cross'],
 21:['below',12],22:['goneN',4,3],23:['custom','sort23'],24:['alive',4],25:['custom','rightBalloons'],
 26:['custom','cave'],27:['gone',4],28:['inType',28,47],29:['below',28],30:['gone',4],
 31:['inType',9,46],32:['fired',27],33:['gone',4],34:['state',13,'sprung'],35:['inType',0,47],
 36:['custom','shootout'],37:['custom','mortHomeL'],38:['inType',0,1],39:['custom','trapCatBucket'],
 40:['inType',9,1],41:['custom','catHome'],42:['gone',19],43:['state',17,'lowered'],
 44:['custom','overNet'],45:['gone',4],46:['custom','saveBob'],47:['state',17,'lowered'],
 48:['state',31,'ride'],49:['custom','sort49'],50:['gone',4],51:['broken',15],
 52:['state',11,'trapped'],53:['above',36],54:['above',36],55:['state',17,'punched'],
 56:['lit',45],57:['below',42],58:['state',6,'spin'],59:['custom','bucketHole'],60:['below',12],
 61:['state',11,'trapped'],62:['gone',4],63:['above',36],64:['fired',18],65:['broken',15],
 66:['custom','knockOff'],67:['above',36],68:['state',11,'trapped'],69:['on',29],
 70:['notBroken',15],71:['custom','shaft'],72:['inType',28,17],73:['fired',18],74:['below',42],
 75:['gone',19],76:['alive',4],77:['custom','together'],78:['custom','freePokey'],
 79:['inType',0,47],80:['inType',9,47],81:['inType',43,17],82:['inType',9,47],
 83:['lit',45],84:['custom','pattern'],85:['inType',11,1],86:['custom','mortHome'],
 87:['above',36]};

let sprites = {}, spritesReady = false;
function loadSprites(){
  const jobs = [];
  for (const name in D.sprites){
    sprites[name] = D.sprites[name].map((sz,i)=>{
      const im = new Image();
      im.src = 'image/'+name+'/'+String(i).padStart(3,'0')+'.png';
      jobs.push(new Promise(r=>{im.onload=r;im.onerror=r;}));
      return im;
    });
  }
  window._sierraImg=new Image();window._sierraImg.src='image/SIERRA_SCR.png';
  jobs.push(new Promise(r=>{window._sierraImg.onload=r;window._sierraImg.onerror=r;}));
  return Promise.all(jobs).then(()=>{spritesReady=true;});
}

let G = null; // game state
let audioOn = true, musicOn = true, musicEl = null, audioUnlocked = false;
let solved=new Set(),score=0;
try{solved=new Set(JSON.parse(localStorage.getItem('tim_solved')||'[]'));
    score=+localStorage.getItem('tim_score')||0;}catch(e){}

function scaleGravity(g){ return g<140 ? (g>>2)+1 : (g>278 ? g<<1 : g); }
function scalePressure(p){ return p<70 ? (p>>1) : (p<<4); }

function makeEntity(rec, id){
  const [type,x,y,w,h,flags,app,c1,c2,plug,bx,by,rx,ry,seg,sec] = rec;
  const def = PART[type] || {density:3776,name:'零件'+type};
  const e = {id,type,x,y,w:Math.abs(w)||def.w||32,h:Math.abs(h)||def.h||32,rawW:w,rawH:h, // 負寬高原值保留（L78/L87，語意未解明標；物理用abs）
    flags,app,conn:[c1,c2],plug,locked:sec!==2,placed:false,sec,
    dyn: sec===1 || (sec===2 && DYNAMIC.has(type)),
    vx:0,vy:0,dead:false,on:false,spin:0,angle:0,frame:0,state:{},
    beltPt:[bx,by],ropePt:[rx,ry],ropePt2:[rec[22]||0,rec[23]||0],beltLineDist:rec[24]||0,segLen:seg||0,restY:y,homeX:x,homeY:y};
  if (type===21) e.on = false; // 插座開關；type26發電機靠旋轉供電
  if (type===25) e.on = false; // 手電筒原版app0=關，碰撞開關
  return e;
}

function loadLevel(n, freeform){
  const lv = freeform ? {n:0,title:'自由模式',goal:'自由創造你想要的機器。可以調整重力與氣壓。',
      bonus:[0,0],pressure:67,gravity:272,music:1001,parts:[],bin:freeformBin(),scroll_max:[-8,-8]}
    : D.levels[n-1];
  G = {level:lv, n:freeform?0:n, freeform:!!freeform, mode:'edit', tick:0,
    entities: lv.parts.map((r,i)=>makeEntity(r,i)),
    bin: lv.bin.map(([t,c,tpl])=>({type:t,count:c,tpl:tpl[0],tpls:tpl,
      usedTpl:new Set(Array.from({length:Math.max(0,tpl.length-c)},(_,i)=>i))})), // tpl逐顆清單（異規格）；usedTpl=已用模板索引（第六輪稽核P8，異規格刪除歸還原模板）
    selBin:null, sel:null, connectMode:null, connectFirst:null,
    bonus: lv.bonus[0]+lv.bonus[1], bonus1:lv.bonus[0], bonus2:lv.bonus[1], won:false, msg:'', msgT:0,
    gravity:lv.gravity, pressure:lv.pressure, bullets:[], fx:[],
    scrollMax:lv.scroll_max||lv.unknown||[-8,-8]}; // scroll上限（header scroll_max_x/y，87關恆-8）
  // 皮帶/繩索實體不畫本體、保留連接；其餘照常
  UI.screen='game'; UI.binScroll=0;
  UI.dialog=freeform?null:{kind:'cp'}; // 進關卡原版控制面板覆蓋（截圖證據）
  updateHUD();
  playMusic(lv.music);
  draw();
}
function freeformBin(){
  return D.parts.filter(p=>p.bin_order>=0&&p.bin_order<=44)
    .sort((a,b)=>a.bin_order-b.bin_order)
    .map(p=>[p.type,5,Array.from({length:5},()=>{
      // 第七輪座標修正:自由模式模板app/h須與寬度檔一致(bin紀錄mode證據)
      // 斜坡w32->app1; 輸送帶w96->app28; 燈泡app0->h54(+26尺寸表state0)
      const app=p.type===2?1:p.type===5?28:0, hh=p.type===29?54:p.h;
      return [p.type,-1,-1,p.w,hh,0,app,-1,-1,-1,0,0,0,0,0,2];})]);
}
function nextTplIdx(it){ // 取第一個未用逐顆模板（同型別異規格證據；P8 使用集，刪除歸還原模板）
  if(it.tpls&&it.tpls.length){
    if(!it.usedTpl)it.usedTpl=new Set();
    for(let i=0;i<it.tpls.length;i++)if(!it.usedTpl.has(i))return [it.tpls[i],i];
    const i=Math.max(0,Math.min(it.tpls.length-it.count,it.tpls.length-1)); // P1 索引夾限防 -4 崩潰
    return [it.tpls[i],i];
  }
  return [it.tpl,-1];
}
function nextTpl(it){ return nextTplIdx(it)[0]; }
function claimTpl(it){ const [rec,idx]=nextTplIdx(it); if(idx>=0&&it.usedTpl)it.usedTpl.add(idx); return [rec,idx]; }
/* ---------- 原版 UI（第三輪：640x480 原圖+原座標，座標由原版截圖模板比對量測，
   圖組/子圖編號見報告07；繁中只換文字內容，圖內牌匾第七輪已重繪繁中） ---------- */
const VIEW_W=640, OX=8, OY=8; // 遊戲區原點（金邊框內）
/* 畫面尺寸分開（第四輪UI線證實）：遊戲640x448（上區368+計分條80）、標題/製作群640x400、Sierra640x480 */
function viewH(){ return UI.screen==='sierra'?480:(UI.screen==='title'||UI.screen==='credits'||UI.screen==='quit')?400:448; }
const UI={screen:'sierra',dialog:null,binScroll:0,pointer:[-99,-99],pressed:null,
  volume:6, // 第十輪D線原版預設6selectN:1,input:'',inputMode:null,hoverBtn:null,titleT:0,credits:false,
  creditsMusic:1014,lastPw:null,fileScroll:0,pendingSave:null,sierraStart:null};
var TOUCH=null; // 第五輪手機觸控板追加狀態（初始化見檔案後段觸控區塊）
try{const v=parseInt(localStorage.getItem('tim_volume'));if(v>=0&&v<=6){UI.volume=v;audioOn=musicOn=v>0;}}catch(e){} // P9 音量持久化（原版tim.cfg存音量）
function updateHUD(){
  const b=$('btnRun'),s=$('btnStop');
  if(b)b.classList.toggle('hidden',!!G&&G.mode==='run');
  if(s)s.classList.toggle('hidden',!G||G.mode!=='run');
}
function setInfo(t){ if(G)G.info=t; }
function showOverlay(){}
function hideOverlay(){ UI.dialog=null; }
function img(group,idx){ const s=sprites[group]; return s&&s[idx]&&s[idx].complete&&s[idx].naturalWidth?s[idx]:null; }
function drawImg(group,idx,x,y,w,h){
  const im=img(group,idx); if(!im)return false;
  ctx.drawImage(im,x,y,w==null?im.naturalWidth:w,h==null?im.naturalHeight:h); return true;
}
function tileImg(group,idx,x,y,w,h){
  const im=img(group,idx); if(!im){ctx.fillStyle='#7a4a21';ctx.fillRect(x,y,w,h);return;}
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  for(let ty=y;ty<y+h;ty+=im.naturalHeight)for(let tx=x;tx<x+w;tx+=im.naturalWidth)
    ctx.drawImage(im,tx,ty);
  ctx.restore();
}
function uiText(t,x,y,size,color,align,bold){
  ctx.save();ctx.fillStyle=color||'#000';ctx.textAlign=align||'left';ctx.textBaseline='top';
  ctx.font=(bold?'bold ':'')+(size||14)+'px "Noto Sans TC","Microsoft JhengHei",sans-serif';
  ctx.fillText(t,x,y);ctx.restore();
}
function wrapText(t,x,y,maxW,size,color,lineH,align){
  ctx.save();ctx.font=(size||14)+'px "Noto Sans TC","Microsoft JhengHei",sans-serif';
  const lines=[];let cur='';
  for(const ch of String(t)){
    if(ch==='\n'){lines.push(cur);cur='';continue;}
    if(ctx.measureText(cur+ch).width>maxW&&cur){lines.push(cur);cur=ch;}else cur+=ch;
  }
  if(cur)lines.push(cur);ctx.restore();
  lines.forEach((ln,i)=>uiText(ln,align==='center'?x+maxW/2:x,y+i*(lineH||20),size,color,align||'left'));
  return lines.length*(lineH||20);
}
/* 第七輪 UI 座標線：以下 helper 依 TIM_unpacked.bin 靜態反組譯逐常數修正。
   木框 0x14dec / 橫幅 0x15004 / 文字鈕 0x150db / 黃面板 0x151c8 /
   螺絲面板 0x153b8 / 凹框 0x15523。原版裝飾多半伸出名義矩形外，
   不可再把角飾/金邊塞回矩形內。繁中字型量測仍為替代，矩形與錨點照證據。 */
function textWidth(t,size,bold){
  ctx.save();ctx.font=(bold?'bold ':'')+(size||14)+'px "Noto Sans TC","Microsoft JhengHei",sans-serif';
  const w=ctx.measureText(String(t)).width;ctx.restore();return w;
}
function clippedText(t,x,y,maxW,size,color){
  let out=String(t);
  while(out.length>1&&textWidth(out,size)>maxW)out=out.slice(1); // 原版左捲：逐字移出左端
  uiText(out,x,y,size,color);
  return out;
}
function woodFrame(x,y,w,h,shadow){
  const x2=x+w,y2=y+h;
  if(shadow!==false){
    ctx.fillStyle='#000';ctx.fillRect(x-12,y+12,w,h);
    drawImg('GP_BORD',37,x-15,y+7);
    drawImg('GP_BORD',38,x-15,y2-9);
    drawImg('GP_BORD',39,x2-32,y2-9);
  }
  tileImg('GP_BORD',42,x,y,w,h);
  for(let tx=x;tx<x2;tx+=8){drawImg('GP_BORD',18,tx,y-4);drawImg('GP_BORD',19,tx,y2);}
  for(let ty=y;ty<y2;ty+=8){drawImg('GP_BORD',16,x-4,ty);drawImg('GP_BORD',17,x2,ty);}
  drawImg('GP_BORD',12,x-7,y-7);drawImg('GP_BORD',13,x2-17,y-7);
  drawImg('GP_BORD',14,x-7,y2-17);drawImg('GP_BORD',15,x2-17,y2-17);
}
function yellowPanel(x,y,w,h,variant){
  if(variant){
    for(let oy=8;oy<h-8;oy+=8)for(let ox=8;ox<w-8;ox+=8)drawImg('CP',43,x+ox,y+oy);
    for(let oy=8;oy<h-8;oy+=8){drawImg('CP',54,x,y+oy);drawImg('CP',55,x+w-8,y+oy);}
    for(let ox=8;ox<w-8;ox+=8){drawImg('CP',56,x+ox,y);drawImg('CP',57,x+ox,y+h-8);}
    drawImg('CP',50,x,y);drawImg('CP',51,x+w-16,y);
    drawImg('CP',52,x,y+h-16);drawImg('CP',53,x+w-16,y+h-16);
    return;
  }
  tileImg('CP',58,x,y,w,h-1);
  ctx.fillStyle='#fff';ctx.fillRect(x,y+1,w+1,1);ctx.fillRect(x+w-1,y,1,h+1);
  ctx.fillStyle='#f3f300';ctx.fillRect(x,y,w+1,1);
  ctx.fillStyle='#f3b200';ctx.fillRect(x,y+h,w+1,1);
  for(let ty=y+19;ty<y+h;ty+=8)drawImg('CP',14,x-2,ty);
  for(let tx=x+16;tx<x+w;tx+=8)drawImg('CP',15,tx,y+h-4);
  drawImg('CP',10,x-7,y-4);drawImg('CP',11,x+w-16,y-4);
  drawImg('CP',12,x-7,y+h-16);drawImg('CP',13,x+w-19,y+h-14);
}
function insetFrame(x,y,w,h,color){
  ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
  for(let tx=x;tx<x+w;tx+=8){drawImg('GP_BORD',26,tx,y-8);drawImg('GP_BORD',27,tx,y+h);}
  for(let ty=y;ty<y+h;ty+=8){drawImg('GP_BORD',24,x-8,ty);drawImg('GP_BORD',25,x+w,ty);}
  drawImg('GP_BORD',20,x-8,y-8);drawImg('GP_BORD',21,x+w-8,y-8);
  drawImg('GP_BORD',22,x-8,y+h-5);drawImg('GP_BORD',23,x+w-8,y+h-8);
}
function banner(x,y,w,text){
  drawImg('CP',0,x,y);
  const im=img('CP',1);
  if(im){ctx.save();ctx.beginPath();ctx.rect(x+24,y,w-48,20);ctx.clip();
    for(let tx=x+24;tx<x+w-24;tx+=8)ctx.drawImage(im,tx,y+2);ctx.restore();}
  else{ctx.fillStyle='#f3d27a';ctx.fillRect(x+24,y,w-48,20);}
  drawImg('CP',2,x+w-24,y);
  const tx=x+Math.floor((w-textWidth(text,12,true))/2); // 繁中12px替代MEMOFNT8 11px，錨點照原版y+5/y+6
  uiText(text,tx-1,y+6,12,'#fff','left',true);
  uiText(text,tx,y+5,12,'#000','left',true);
}
function textBtnWidth(label){
  return Math.ceil(textWidth(label,12,true)/8)*8+16;
}
function plaqueBtn(x,y,label,id,hotW,hotH){
  const pressed=UI.pressed===id?1:0, w=textBtnWidth(label);
  drawImg('CP',44+pressed,x,y);
  const mid=img('CP',46+pressed);
  if(mid)for(let tx=x+8;tx<x+w-8;tx+=8)ctx.drawImage(mid,tx,y);
  drawImg('CP',48+pressed,x+w-8,y);
  const tx=x+8+Math.floor((w-16-textWidth(label,12,true))/2)-pressed;
  uiText(label,tx,y+4+2*pressed,12,'#000','left',true);
  UI.hotspots.push({id,x,y,w:hotW||w,h:hotH||17});
  return w;
}
function binItems(){ return G?[...G.bin].sort((a,b)=>PART[a.type].bin_order-PART[b.type].bin_order):[]; }
function renderBin(){ draw(); }
function updateEditBtns(){}
function visibleBinEntries(){
  const items=binItems(), out=[], seen=new Set();
  if(!items.length)return out;
  UI.binScroll=((UI.binScroll%items.length)+items.length)%items.length;
  for(let k=0;k<items.length&&out.length<5;k++){
    const it=items[(UI.binScroll+k)%items.length];
    const held=(typeof drag!=='undefined'&&drag&&drag.ghost&&drag.binType===it.type)?1:0;
    const count=it.count-held;
    if(count<=0||seen.has(it.type))continue; // 原版 0x15dfd：數量0不畫且不佔格，後項上移
    seen.add(it.type);out.push({it,count});
  }
  return out;
}
function drawGameFrame(){
  ctx.fillStyle='#00a2a2';ctx.fillRect(0,0,640,368); // TIM.PAL index3
  /* 零件箱先畫、邊框後畫（原版 partbin 0x15dfd 在 frame 0x15af8 之前）：
     高圖示溢出會被橫隔/邊框蓋住，不可反序。內底/橫隔色11 #00f3f3。 */
  ctx.fillStyle='#00f3f3';
  ctx.fillRect(577,99,55,2);
  ctx.fillRect(576,101,56,259);
  const entries=visibleBinEntries();
  const cellHot=[[576,100,57,45],[576,145,57,52],[576,197,57,52],[576,249,57,52],[576,301,57,52]];
  entries.forEach(({it,count},i)=>{
    const y=100+i*52,im=img('ICONS',it.type);
    if(G.selBin===it.type)drawSelBox(576,y,56,52,12);
    if(im)ctx.drawImage(im,576+((56-im.naturalWidth)>>1),y+((42-im.naturalHeight)>>1));
    const ih=im?im.naturalHeight:24;
    const tw=Math.round(textWidth(String(count),11,true));
    const cx=576+((56-tw)>>1), cy=Math.min(353,y+ih+((42-ih)>>1)+1);
    uiText(String(count),cx-2,cy+1,11,'#000','left',true);
    uiText(String(count),cx-1,cy,11,'#f3f300','left',true);
    if(!UI.dialog&&G.mode==='edit'){
      const [hx,hy,hw,hh]=cellHot[i];
      UI.hotspots.push({id:'bin:'+it.type,x:hx,y:hy,w:hw,h:hh});
    }
  });
  for(let x=16;x<559;x+=8)drawImg('GP_BORD',6,x,0);
  for(let x=16;x<559;x+=8)drawImg('GP_BORD',7,x,360);
  for(let y=8;y<354;y+=8){drawImg('GP_BORD',4,0,y);drawImg('GP_BORD',5,568,y);}
  for(let y=0;y<367;y+=8)drawImg('GP_BORD',8,632,y);
  drawImg('GP_BORD',0,0,0);drawImg('GP_BORD',1,560,0);
  drawImg('GP_BORD',2,0,352);drawImg('GP_BORD',3,560,352);
  ctx.fillStyle='#000';ctx.fillRect(568,0,72,1);
  drawImg('GP_BORD',10,568,0);drawImg('GP_BORD',10,568,59);
  if(!drawImg('GP_BORD',11,575,66)){ctx.fillStyle='#f3d27a';ctx.fillRect(576,64,64,26);}
  if(UI.pressed==='binUp')drawImg('GP_BORD',40,584,69);
  if(UI.pressed==='binDown')drawImg('GP_BORD',41,605,69);
  drawImg('GP_BORD',10,568,89);
  drawImg('GP_BORD',9,576,360);
  ctx.save();ctx.beginPath();ctx.rect(576,10,56,50);ctx.clip();
  drawImg('GP_MENU',0,576,10);
  drawImg('GP_MENU',1,520,26);drawImg('GP_MENU',2,520,32);
  drawImg('GP_MENU',3,600,19);drawImg('GP_MENU',7,586,42);
  ctx.restore();
  if(!UI.dialog&&G.mode==='edit'){
    UI.hotspots.push({id:'startMachine',x:576,y:0,w:57,h:64});
    UI.hotspots.push({id:'binUp',x:576,y:67,w:28,h:24});
    UI.hotspots.push({id:'binDown',x:608,y:67,w:32,h:24});
  }
}
/* 選取框虛線精靈 MOUSE #10白/#12綠/#14紅（水平）+1（垂直）；相位每幀0-3循環（第四輪UI線） */
function drawSelBox(x,y,w,h,kind){
  const phase=(UI.animT||0)%4, him=img('MOUSE',kind), vim=img('MOUSE',kind+1);
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  if(him)for(let tx=x-phase;tx<x+w;tx+=272){ctx.drawImage(him,tx,y);ctx.drawImage(him,tx,y+h-1);}
  if(vim)for(let ty=y-phase;ty<y+h;ty+=136){ctx.drawImage(vim,x,ty);ctx.drawImage(vim,x+w-1,ty);}
  ctx.restore();
}
function drawDigits(value,x,y,digits,strip){
  const s=String(Math.max(0,Math.round(value))).padStart(digits,'0').slice(-digits);
  const im=img('SCORE2',strip||0);
  for(let i=0;i<digits;i++){
    const dx=x+i*32,d=+s[i];
    ctx.fillStyle='#000';ctx.fillRect(dx,y,24,43);
    const stripIm=img('SCORE2',d<5?0:1);
    if(stripIm){
      // 證實公式0x15a7e：pitch21、裁切窗高43、strip_y=6-21*(d%5)
      ctx.save();ctx.beginPath();ctx.rect(dx,y,24,43);ctx.clip();
      ctx.drawImage(stripIm,dx,y-21-21*(d%5)); // 窗口中心校準（pitch21證實）
      ctx.restore();
    }else uiText(s[i],dx+12,y+16,20,'#fff','center',true);
  }
}
function drawScore(){
  /* 計分條絕對y368、木牌x3/263/443、數字裁切y395-437（第四輪UI線證實；刪y368-399空帶） */
  ctx.fillStyle='#000';ctx.fillRect(0,368,640,80);
  drawImg('SCORE1',0,3,368);drawImg('SCORE1',1,263,368);drawImg('SCORE1',2,443,368);
  drawDigits(score,48,395,6,0);
  drawDigits(G?G.bonus1:0,292,395,4,0);
  drawDigits(G?G.bonus2:0,472,395,4,0);
}
/* CP預覽逐零件重繪（第四輪UI線證實公式）：scale=trunc(262144/(560+max(scrollMax)))，
   座標272/72+((world-scroll)*scale>>10)、16tile固定縮8x8、clip(272,72,256,160)、圖層5→0。
   零件先以descriptor合成至離屏再逐tile裁切（合成方式為HTML實作，公式照原版）。 */
const previewCache=new Map();
/* 第七輪座標修正:零件合成圖形範圍(descriptor/OFF子圖聯集,含flip鏡像)。
   主畫面本就畫出物件框外(如驚喜盒頭y-59/大砲火光x+127),CP預覽舊版只建
   w x h畫布把框外部分裁掉,entityAt也點不到框外可見部分。 */
function partExtent(e,includeChain){
  let ext=[0,0,e.w,e.h];
  const grow=(ox,oy,sw,sh)=>{ext[0]=Math.min(ext[0],ox);ext[1]=Math.min(ext[1],oy);
    ext[2]=Math.max(ext[2],ox+sw);ext[3]=Math.max(ext[3],oy+sh);};
  const sizes=D.sprites['PART'+e.type]||[];
  const desc=DESC[e.type]&&DESC[e.type][descState(e)];
  if(desc){
    for(const [sub,ox,oy] of desc[1]){const sz=sizes[sub];if(sz)grow(ox,oy,sz[0],sz[1]);}
    if(includeChain&&desc[2])for(const [sub,ox,oy] of desc[2][1]){const sz=sizes[sub];if(sz)grow(ox,oy,sz[0],sz[1]);}
  }else if(![1,2,5,46,48].includes(e.type)){
    const idx=spriteIndex(e),sz=sizes[idx];
    if(sz){const off=(OFF[e.type]&&OFF[e.type][idx])||[0,0];grow(off[0],off[1],sz[0],sz[1]);}
  }
  if(e.flags&0x10)ext=[e.w-ext[2],ext[1],e.w-ext[0],ext[3]];
  if(e.flags&0x20)ext=[ext[0],e.h-ext[3],ext[2],e.h-ext[1]];
  return ext;
}
function entityCanvas(e){
  const key=[e.type,descState(e),spriteIndex(e),e.app,e.flags,e.w,e.h,e.on?1:0,e.spin, // P30 快取鍵補狀態
    e.state.broken?1:0,e.state.frame,e.state.catState,e.state.fleeFrame,e.state.trampState,
    e.state.plungerState,e.state.bellowsState,e.state.wind,e.state.sprungT,e.state.fuse,
    e.state.lit?1:0,e.state.cut?1:0,e.state.punched?1:0,e.state.ride?1:0,e.state.powered?1:0,
    Math.round((e.state.roll||0)*10)].join('|');
  if(previewCache.has(key))return previewCache.get(key);
  if(previewCache.size>400)previewCache.clear();
  const ext=partExtent(e,true);
  const c=document.createElement('canvas');
  c.width=Math.max(1,ext[2]-ext[0]);c.height=Math.max(1,ext[3]-ext[1]);
  c._ox=ext[0];c._oy=ext[1];
  const g=c.getContext('2d');g.imageSmoothingEnabled=false;
  const save={x:e.x,y:e.y,sel:G.sel};e.x=-ext[0];e.y=-ext[1];G.sel=null;
  drawEntity(e,g);drawChain(e,g);
  e.x=save.x;e.y=save.y;G.sel=save.sel;
  if(spritesReady)previewCache.set(key,c); // 素材未載完不快取灰色fallback
  return c;
}
function drawPreview(){
  const scrollMax=G.scrollMax||[-8,-8], scrollX=-8, scrollY=-8;
  const scale=Math.trunc(262144/(560+Math.max(scrollMax[0],scrollMax[1])));
  ctx.save();ctx.beginPath();ctx.rect(272,72,256,160);ctx.clip();
  const px=wx=>272+(((wx-scrollX)*scale)>>10), py=wy=>72+(((wy-scrollY)*scale)>>10);
  const sorted=[...G.entities].filter(e=>!e.dead).sort(layerSort);
  const drawOne=e=>{
    if(e.type===8||e.type===10)return;
    const c=entityCanvas(e), txN=Math.max(1,Math.ceil(c.width/16)), tyN=Math.max(1,Math.ceil(c.height/16)); // P29 部分tile不截斷; 第七輪含框外合成範圍
    for(let ty=0;ty<tyN;ty++)for(let tx=0;tx<txN;tx++){
      const sw=Math.min(16,c.width-tx*16), sh=Math.min(16,c.height-ty*16);
      const dx=px(e.x+(c._ox||0)+tx*16), dy=py(e.y+(c._oy||0)+ty*16);
      ctx.drawImage(c,tx*16,ty*16,sw,sh,dx,dy,sw/2,sh/2);
    }
  };
  for(const e of sorted)if((LAYER28[e.type]??4)>=2)drawOne(e);
  drawConnections(px,py); // 皮帶/繩 byte28=1 前景層，端點套同一座標公式
  for(const e of sorted)if((LAYER28[e.type]??4)<2)drawOne(e);
  ctx.restore();
}
function slider(x,y,value,min,max,id){
  drawImg('CP',9,61,y+29);
  const px=61+Math.trunc(value*160/max);
  drawImg('CP',6,px,y+24);
  UI.hotspots.push({id,x:65,y:y,w:161,h:49});
}
function drawCP(){
  ctx.fillStyle='#00a2a2';ctx.fillRect(8,8,560,352);
  woodFrame(32,32,512,312);
  insetFrame(272,72,256,160,'#00a2a2');
  banner(60,39,444,G.freeform?'自由模式':'第 '+G.n+' 關：'+G.level.title);
  yellowPanel(272,255,256,76);
  wrapText(G.freeform?'在自由模式中，你可以創造任何你想要的機器。':G.level.goal,276,260,248,14,'#000',20);
  drawPreview();
  yellowPanel(44,66,208,265);
  const btn=(id,idx,x,y,idxPressed,hx,hy,hw,hh)=>{
    drawImg('CP',UI.pressed===id&&idxPressed!=null?idxPressed:idx,x,y);
    UI.hotspots.push({id,x:hx,y:hy,w:hw,h:hh});
  };
  btn('cpPlay',G.mode==='run'?17:16,58,91,17,58,91,22,36);
  btn('cpQuit',18,216,96,19,216,96,25,24);
  btn('cpRestart',31,188,92,32,188,92,19,32);
  btn('cpSelect',41,109,133,42,109,133,32,31);
  if(G.freeform){
    drawImg('CP',UI.pressed==='cpSave'?34:33,150,140);
    drawImg('CP',UI.pressed==='cpSave'?30:29,166,139);
    UI.hotspots.push({id:'cpSave',x:150,y:140,w:42,h:25});
    drawImg('CP',UI.pressed==='cpLoad'?36:35,200,140);
    drawImg('CP',UI.pressed==='cpLoad'?30:29,216,139);
    UI.hotspots.push({id:'cpLoad',x:200,y:140,w:42,h:25});
  }else btn('cpFree',27,57,134,28,57,134,39,38);
  for(let ty=95;ty<=119;ty+=8)for(let tx=132;tx<=172;tx+=8)drawImg('CP',43,tx,ty);
  btn('cpVolUp',37,88,93,38,88,93,22,17);
  btn('cpVolDown',39,88,111,40,88,111,22,16);
  drawImg('CP',20,110,96);
  for(let i=1;i<=UI.volume;i++)drawImg('CP',20+i,[133,136,142,148,155,163][i-1],105-2*(i-1));
  drawImg('CP',7,65,200);
  slider(65,200,G.gravity,0,512,'cpGravity');
  drawImg('CP',8,65,276);
  slider(65,276,G.pressure,0,128,'cpPressure');
  drawImg('CP',3,83,66);
  drawImg('CP',5,100,178);
  drawImg('CP',4,91,254);
  UI.hotspots.push({id:'cpClose',x:272,y:72,w:257,h:161});
}
function drawDialog(){
  const d=UI.dialog;if(!d)return;
  if(d.kind==='cp'){drawCP();return;}
  if(d.kind==='select'){
    woodFrame(32,32,512,312,false);
    banner(168,39,192,'選擇關卡');
    insetFrame(48,72,400,216,'#000');
    const page=UI.selectPage||0;
    for(let i=0;i<21;i++){
      const n=page*21+i+1;if(n>87)break;
      const lv=D.levels[n-1],unlocked=n===1||solved.has(n-1)||solved.has(n);
      uiText('第 '+n+' 關：'+lv.title,52,76+i*10,9,
        n===UI.selectN?'#fff':(unlocked?'#00f300':'#f30000'));
      UI.hotspots.push({id:'selRow:'+n,x:48,y:76+i*10,w:401,h:10});
    }
    yellowPanel(460,66,32,32,true);drawImg('CP',UI.pressed==='selPageUp'?38:37,468,70);
    yellowPanel(460,264,32,32,true);drawImg('CP',UI.pressed==='selPageDown'?40:39,468,272);
    yellowPanel(496,300,40,40,true);drawImg('CP',UI.pressed==='selGo'?17:16,512,302);
    UI.hotspots.push({id:'selPageUp',x:460,y:66,w:33,h:33});
    UI.hotspots.push({id:'selPageDown',x:460,y:264,w:33,h:33});
    UI.hotspots.push({id:'selGo',x:496,y:300,w:41,h:41});
    banner(32,316,96,'密碼');
    insetFrame(144,316,304,16,'#000');
    clippedText(UI.input+(UI.inputMode==='password'?'▌':''),148,320,290,11,'#fff');
    UI.hotspots.push({id:'pwField',x:144,y:316,w:201,h:17});
    if(d.msg)uiText(d.msg,288,296,12,'#a00','center');
    return;
  }
  if(d.kind==='save'||d.kind==='load'){
    woodFrame(48,49,224,280);
    banner(80,52,160,d.title);
    insetFrame(64,86,184,16,'#000');
    clippedText('本機儲存',68,90,172,11,'#fff');
    UI.hotspots.push({id:'filePath',x:64,y:86,w:185,h:17});
    insetFrame(64,120,112,128,'#000');
    const names=d.names||[];
    UI.fileScroll=Math.max(0,Math.min(UI.fileScroll,Math.max(0,names.length-12)));
    names.slice(UI.fileScroll,UI.fileScroll+12).forEach((nm,i)=>{
      clippedText(nm+'.TIM',68,124+i*10,104,9,'#fff');
      UI.hotspots.push({id:'file:'+nm,x:64,y:124+i*10,w:113,h:10});
    });
    yellowPanel(188,116,32,32,true);drawImg('CP',UI.pressed==='fileUp'?38:37,196,120);
    yellowPanel(188,224,32,32,true);drawImg('CP',UI.pressed==='fileDown'?40:39,196,232);
    UI.hotspots.push({id:'fileUp',x:188,y:116,w:33,h:33});
    UI.hotspots.push({id:'fileDown',x:188,y:224,w:33,h:33});
    banner(48,268,84,'檔名：');
    insetFrame(144,268,112,16,'#000');
    clippedText(UI.input+(UI.inputMode==='file'?'▌':''),148,272,100,11,'#fff');
    UI.hotspots.push({id:'fileField',x:144,y:268,w:113,h:17});
    if(d.msg)uiText(d.msg,160,288,11,'#a00','center');
    yellowPanel(54,297,64,32,true);yellowPanel(182,297,64,32,true);
    plaqueBtn(64,304,d.kind==='save'?'儲存':'讀取',d.kind==='save'?'fileSave':'fileLoad',81,21);
    plaqueBtn(192,304,'取消','dlgClose',81,21);
    return;
  }
  woodFrame(176,112,224,136);
  if(d.kind==='completed'){
    banner(184,128,208,d.title||'');
    for(const ln of (d.lines||[]))banner(184,ln.y,208,ln.text);
    uiText('（點擊按鈕繼續）',211,238,11,'#000');
    uiText('（點擊按鈕繼續）',212,237,11,'#fff');
    UI.hotspots.push({id:'winChoice',x:176,y:112,w:224,h:136});
    return;
  }
  banner(184,116,208,d.title||'');
  yellowPanel(184,144,208,90);
  wrapText(d.text||'',188,148,200,13,'#000',18);
  const btns=d.buttons||[{id:'dlgClose',label:'繼續'}];
  plaqueBtn(200,212,btns[0].label,btns[0].id,17+Math.round(textWidth(btns[0].label,12,true)),17);
  if(btns.length>1){
    const rw=textBtnWidth(btns[1].label), rx=376-rw;
    plaqueBtn(rx,212,btns[1].label,btns[1].id,376-rx+1,17);
  }
}
/* MOUSE 熱點表（第四輪UI線證實）：#1(8,10)#2(4,0)#3(5,0)#4(6,0)#5(3,0)#6(7,0)#7(0,0)#8(3,0)，其餘(0,0) */
const CURSOR_HOTSPOT={1:[8,10],2:[4,0],3:[5,0],4:[6,0],5:[3,0],6:[7,0],7:[0,0],8:[3,0]};
const FLIP_H=new Set([2,6,12,13,16,18,19,22,24,25,27,30,31,35,37,40,42,50]); // slot3水平翻轉18型
function editCursorState(gx,gy){
  // 編輯狀態→游標（0x46d8映射）：1翻H#4 2翻V#5 3/4拉伸H#6 5/6拉伸V#7 7抓取#2 8回收#3 9持件
  if(G.selBin===8)return 8; if(G.selBin===10)return 9;
  if(G.selBin!=null)return 0;
  let near=null;
  for(const e of [...G.entities].reverse()){ // P18 與entityAt選取順序一致（後畫在上）
    if(e.dead||e.type===8||e.type===10||e.locked)continue;
    if(gx>=e.x-11&&gx<=e.x+e.w+11&&gy>=e.y-11&&gy<=e.y+e.h+11){near=e;break;}
  }
  if(!near)return 0;
  const e=near;
  if(gx<e.x&&gy<e.y)return 3; // 左上外側11px角區=回收
  if(STRETCH.has(e.type)){
    if((gx<e.x||gx>e.x+e.w)&&gy>e.y+e.h*0.25&&gy<e.y+e.h*0.75)return 6;
    if((gy<e.y||gy>e.y+e.h)&&gx>e.x+e.w*0.25&&gx<e.x+e.w*0.75&&e.type!==2&&e.type!==5)return 7;
  }
  if(gy>e.y+e.h&&gx<e.x+e.w*0.5&&(FLIP_H.has(e.type)||[3,21,29,47].includes(e.type)))return 4;
  if(gy>e.y+e.h&&gx>=e.x+e.w*0.5&&e.type===23)return 5;
  if(gx>=e.x&&gx<=e.x+e.w&&gy>=e.y&&gy<=e.y+e.h)return 2;
  return 0;
}
function drawCursor(){
  const [x,y]=UI.pointer;if(x<-50)return;
  let idx=0;
  const labelCursor={cpPlay:16,cpClose:16,cpVolUp:17,cpVolDown:17,cpRestart:18,
    cpSelect:19,cpFree:20,cpQuit:21,cpSave:22,cpLoad:23,cpGravity:24,cpPressure:25,startMachine:26};
  if(UI.hoverBtn&&labelCursor[UI.hoverBtn]!=null)idx=labelCursor[UI.hoverBtn];
  else if(drag)idx=drag.ghost?0:2;
  else if(UI.hoverBtn&&UI.hoverBtn.startsWith('bin:'))idx=2;
  else if(G&&UI.screen==='game'&&G.mode==='edit'&&!UI.dialog)idx=editCursorState(x-OX,y-OY);
  const im=img('MOUSE',idx), hs=CURSOR_HOTSPOT[idx]||[0,0];
  if(im)ctx.drawImage(im,Math.round(x-hs[0]),Math.round(y-hs[1]));else{ctx.fillStyle='#fff';ctx.fillRect(x,y,3,3);}
}

/* ---------- 音訊 ---------- */
function unlockAudio(){ audioUnlocked=true; if(musicEl && musicOn) musicEl.play().catch(()=>{}); }
let musicId=null;
function playMusic(id){
  if(id===musicId&&musicEl)return; // 第十輪D線原版同曲不重啟
  musicId=id;
  if (musicEl){ musicEl.pause(); musicEl=null; }
  const f = MUSIC_FILE[id]; if(!f) return;
  musicEl = new Audio('sound/'+f+'.ogg'); musicEl.loop=true; musicEl.volume=[0,3,5,8,10,13,15][UI.volume]/15;
  if (musicOn && audioUnlocked) musicEl.play().catch(()=>{});
}
/* 循環音效（DAT byte3 bit1=loop 證實；marker機制第四輪可解性線）：BELT/BIKE/HUM/FAN 運轉中循環、停轉停音 */
const loopEls={};
function updateLoops(){
  const want={belt:false,bike:false,hum:false,fan:false};
  if(G&&G.mode==='run'&&UI.screen==='game'){
    for(const e of G.entities){ if(e.dead)continue;
      if(e.type===5&&e.spin)want.belt=true;
      if(e.type===31&&e.state.ride)want.bike=true;
      if((e.type===50||e.type===26)&&e.spin)want.hum=true;
      if(e.type===24&&e.on)want.fan=true;
    }
  }
  for(const k in want){
    if(want[k]&&audioOn&&audioUnlocked&&UI.volume>0){
      if(!loopEls[k]){loopEls[k]=new Audio('sound/'+SFX[k]+'.ogg');loopEls[k].loop=true;}
      loopEls[k].volume=[0,3,5,8,10,13,15][UI.volume]/15;
      if(loopEls[k].paused)loopEls[k].play().catch(()=>{});
    }else if(loopEls[k]&&!loopEls[k].paused)loopEls[k].pause();
  }
}
let lastSfx={};
function sfx(name){
  if(!audioOn || !audioUnlocked || UI.volume<=0) return;
  const now=performance.now(); if(lastSfx[name] && now-lastSfx[name]<120) return;
  lastSfx[name]=now;
  const a=new Audio('sound/'+SFX[name]+'.ogg'); a.volume=[0,3,5,8,10,13,15][UI.volume]/15; a.play().catch(()=>{});
}

/* ---------- 繪圖 ---------- */
/* 旋轉/移動幀（第六輪滾動線）：原版 slot1 每 tick 推進 state 一幀（證實，見報告/工作_第六輪滾動線.md），
   不是 (tick>>2)%N 全域相位；停轉停在當前幀。animNext 為純函式供驗證腳本抽取測試。
   球類原版證實只有 1 張子圖、slot1 為空 stub、無 descriptor、無角速度欄位（滾動不轉是原版行為）；
   下方 rollDelta 旋轉單張球圖為使用者回報「球滾動不會變化」後之指定追加（推定呈現，非原版規則），
   設 ROLL_ROTATE=false 可回復原版不轉。 */
const ROLL_ROTATE = true;
function rollDelta(dx,r){ return r>0 ? dx/r : 0; } // 右滾 dx>0 => +角度（canvas y 向下，正角=順時針）；左滾反向
function animNext(type,anim,spin,app){
  if(!spin) return anim;
  switch(type){
    case 5: { const base=app||0, off=((anim-base)%7+7)%7; return base+((off+spin+7)%7); } // 輸送帶 172c:2592 組內 ±1 mod7
    case 6: return anim^1; // 鼠輪 172c:2f3e state xor1
    case 14: return ((anim+spin)%4+4)%4; // 齒輪 helper 0x194e5 state+=drive wrap4
    case 24: return (anim+1)%4; // 風扇 172c:1a82 inc wrap4（spin 參數傳 on?1:0）
    case 26: { const base=(app>=4?4:0), off=((anim-base)%4+4)%4; return base+((off+spin+4)%4); } // 發電機 172c:1e5c 低2bit ±1
    case 31: return (anim<1||anim>4)?1:(anim%4)+1; // 猴子 172c:2d40 騎乘 state1..4 inc（spin 傳 ride?1:0）
    case 35: return Math.min(9,anim+1); // 拳擊手套 172c:057e state inc 至9（spin 傳 punched?1:0，推導）
    case 40: return (anim+1)%4; // 風車 172c:49a1 inc wrap4（與 drive 符號無關）
    case 50: return ((anim-1)%3+3)%3; // 馬達 172c:13c9 state dec wrap3（0->2->1->0，與 drive 符號無關）
    default: return anim;
  }
}
function animInit(e){ return (e.type===5||e.type===6||e.type===26)?(e.app||0):0; }
function advanceAnim(e){
  if(e.state.anim==null) e.state.anim=animInit(e);
  const spin = e.type===24?(e.on?1:0) : e.type===31?(e.state.ride?1:0)
             : e.type===35?(e.state.punched?1:0) : e.spin;
  e.state.anim=animNext(e.type,e.state.anim,spin,e.app||0);
}
function spriteIndex(e){
  const set = sprites['PART'+e.type]; if(!set||!set.length) return -1;
  let idx = e.app||0;
  if (e.type===5) idx = e.state.anim!=null?e.state.anim:(e.app||0);
  else if (e.type===2) idx = clampNum(Math.round(e.w/16)-1,0,3);
  else if (e.type===6) idx = e.state.anim!=null?e.state.anim:(e.app||0);
  else if (e.type===21) idx = 0;
  else if (e.type===26) idx = e.state.anim!=null?e.state.anim:(e.app||0);
  else if (e.type===38) idx = Math.min(set.length-1,(e.app||0)+(e.state.powered?1:0));
  else if (e.type===45) idx = 0;
  else if (e.type===15) idx = e.state.broken?22:0;
  else if (e.type===29) idx = (e.app||0)+(e.on?1:0);
  else if (e.type===13) idx = e.state.sprung?Math.min(set.length-1,10+Math.min(10,(e.state.sprungT||0)>>1)):((e.state.wind||0)%8);
  else if (e.type===31) idx = e.state.anim!=null?e.state.anim:0;
  else if (e.type===40) idx = e.state.anim!=null?e.state.anim:0;
  else if (e.type===50) idx = e.state.anim!=null?e.state.anim:0;
  else if (e.type===12) idx = e.state.catState>=2?2+((G.tick>>2)%8):(e.state.catState===1?1:0);
  else if (e.type===42) idx = e.state.fleeT>0?(e.state.fleeFrame||0):0;
  else if (e.type===14) idx = e.state.anim!=null?e.state.anim:0;
  else if (e.type===35) idx = e.state.anim!=null?e.state.anim:0;
  else if (e.type===16) idx = clampNum(e.state.bellowsState||0,0,2);
  else if (e.type===25) idx = e.on?1:0;
  else if (e.state.frame!=null) idx = e.state.frame;
  else if (e.type===4 && e.state.popped) return -1;
  return Math.max(0,Math.min(set.length-1,idx));
}
function spriteFor(e){
  const set=sprites['PART'+e.type], idx=spriteIndex(e);
  return idx>=0&&set?set[idx]:null;
}
/* descriptor state 對映（16型142state全接；動畫進程時序為推導，子圖組合照DESC表） */
function descState(e){
  const tick=G?G.tick:0;
  switch(e.type){
    case 13: return e.state.sprung?Math.min(18,8+Math.min(10,(e.state.sprungT||0)>>1)):((e.state.wind||0)%8);
    case 15: return e.state.broken?Math.min(22,11+Math.floor(Math.max(0,tick-(e.state.breakTick||0))/4)):((tick>>3)%11);
    case 18: { if(!e.state.fired)return 0; const dt=tick-(e.state.fireTick||0);
      return dt<2?6:dt<4?7:dt<6?8:dt<8?9:dt<10?10:11; }
    case 19: return e.state.fuse!=null?1+Math.min(4,Math.floor(Math.max(0,20-e.state.fuse)/4)):0;
    case 21: { let plugN=0; for(const o of G.entities)if(o.plug===e.id&&!o.dead)plugN++;
      return (polyState(e)>=4?4:0)+Math.min(3,plugN); }
    case 22: return clampNum(e.state.plungerState||0,0,2);
    case 24: return e.state.anim!=null?e.state.anim:0;
    case 26: return e.state.anim!=null?e.state.anim:(e.app>=4?4:0);
    case 27: { if(!e.state.fired)return 0; return Math.min(6,1+Math.floor(Math.max(0,tick-(e.state.fireTick||0))/2)); }
    case 29: return (e.app>=2?2:0)+(e.on?1:0);
    case 31: return e.state.anim!=null?e.state.anim:0;
    case 36: return e.state.launched?Math.min(9,1+Math.floor(Math.max(0,tick-(e.state.launchTick||0))/3)):0;
    case 37: return e.state.cut?1:0;
    case 38: return Math.min(3,(e.app||0)+(e.state.powered?1:0));
    case 39: return clampNum(e.state.trampState||0,0,4);
    case 45: return e.state.lit?1+((tick>>2)%5):0;
    default: return 0;
  }
}
function layerSort(a,b){
  return ((LAYER28[b.type]??4)-(LAYER28[a.type]??4))||(a.sec-b.sec)||(a.y-b.y)||(a.id-b.id);
}
function drawSub(c,im,x,y,flipX,flipY){
  if(!im||!im.complete||!im.naturalWidth)return;
  c.save();c.translate(x+(flipX?im.naturalWidth:0),y+(flipY?im.naturalHeight:0));
  c.scale(flipX?-1:1,flipY?-1:1);c.drawImage(im,0,0);c.restore();
}
function drawEntity(e,c){
  c=c||ctx;
  if (e.dead) return;
  if (e.type===8||e.type===10) return; // 線條另畫（byte28=1前景層）
  const flipX = !!(e.flags&0x10), flipY = !!(e.flags&0x20);
  const desc=DESC[e.type]&&DESC[e.type][descState(e)];
  if(desc){
    for(const [sub,ox,oy] of desc[1]){
      const im=img('PART'+e.type,sub); if(!im)continue;
      const dx=e.x+(flipX?e.w-ox-im.naturalWidth:ox);
      const dy=e.y+(flipY?e.h-oy-im.naturalHeight:oy);
      drawSub(c,im,dx,dy,flipX,flipY);
    }
  }else{
    const im = spriteFor(e);
    if (im && im.complete && im.naturalWidth){
      if ([1,46,48].includes(e.type)){
        /* 第七輪座標修正:原版拉伸繪製路徑磚序(0x16e6e-0x16ecd證實):
           單列:首state/中state+1+parity/末state+3; 單行:首+4/中+5+parity/末+7;
           parity=((obj.x-scroll)&0x10)>>4逐磚toggle(scroll=-8,畫面偏移OX=8);
           雙向皆>1磚時全用state(原版路徑照抄)。舊版全磚平鋪子圖0,端蓋/交錯磚全錯。 */
        const txN=Math.max(1,Math.round(e.w/16)), tyN=Math.max(1,Math.round(e.h/16)), base=e.app||0;
        for(let ty=0;ty<tyN;ty++)for(let tx=0;tx<txN;tx++){
          let idx=base;
          if(tyN===1&&txN>1)idx=base+(tx===0?0:tx===txN-1?3:1+(((e.x+8+tx*16)&16)?1:0));
          else if(txN===1&&tyN>1)idx=base+(ty===0?4:ty===tyN-1?7:5+(((e.y+8+ty*16)&16)?1:0));
          const tim=img('PART'+e.type,idx)||im;
          c.drawImage(tim,e.x+tx*16,e.y+ty*16,Math.min(16,e.w-tx*16),Math.min(16,e.h-ty*16));
        }
      } else if (e.type===2||e.type===5){
        // 第七輪:長度檔子圖自然尺寸繪製(原版預設descriptor不拉伸),不再drawImage拉伸至e.w/e.h
        drawSub(c,im,e.x+(flipX?e.w-im.naturalWidth:0),e.y,flipX,false);
      } else {
        const off=(OFF[e.type]&&OFF[e.type][spriteIndex(e)])||[0,0];
        const dx=e.x+(flipX?e.w-off[0]-im.naturalWidth:off[0]);
        const dy=e.y+(flipY?e.h-off[1]-im.naturalHeight:off[1]);
        if(ROLL_ROTATE&&BALLS.has(e.type)&&e.state.roll){
          // 指定追加：單張球圖繞中心旋轉（原版不轉，見上方註解）；不套 flipX（球 slot3 為預設 stub 不可翻）
          c.save();c.translate(dx+im.naturalWidth/2,dy+im.naturalHeight/2);
          c.rotate(e.state.roll);c.drawImage(im,-im.naturalWidth/2,-im.naturalHeight/2);c.restore();
        } else drawSub(c,im,dx,dy,flipX,flipY);
      }
    } else {
      c.fillStyle='#888'; c.fillRect(e.x,e.y,e.w,e.h);
    }
  }
  if (e.type===25 && e.on && G.mode==='run'){ // 手電筒光束（推定呈現）
    c.save(); c.fillStyle='rgba(255,240,150,.35)';
    const dir = (e.flags&0x10)?-1:1;
    c.beginPath(); c.moveTo(e.x+e.w/2,e.y+e.h/2);
    c.lineTo(e.x+e.w/2+dir*180,e.y-30); c.lineTo(e.x+e.w/2+dir*180,e.y+e.h+30);
    c.closePath(); c.fill(); c.restore();
  }
}
/* chain descriptor 第二圖（type18/37/39，byte29=0前景層） */
function drawChain(e,c){
  c=c||ctx;
  if(e.dead)return;
  const desc=DESC[e.type]&&DESC[e.type][descState(e)];
  if(!desc||!desc[2])return;
  const flipX=!!(e.flags&0x10), flipY=!!(e.flags&0x20);
  for(const [sub,ox,oy] of desc[2][1]){
    const im=img('PART'+e.type,sub); if(!im)continue;
    drawSub(c,im,e.x+(flipX?e.w-ox-im.naturalWidth:ox),e.y+(flipY?e.h-oy-im.naturalHeight:oy),flipX,flipY);
  }
}
/* 圖層排序繪製：byte28降序先畫，皮帶/繩(1)前景，chain(0)最後；選取框最上 */
function drawEntities(){
  const sorted=[...G.entities].sort(layerSort);
  for(const e of sorted)if((LAYER28[e.type]??4)>=2)drawEntity(e);
  drawConnections();
  for(const e of sorted)if((LAYER28[e.type]??4)<2)drawEntity(e);
  for(const e of sorted)drawChain(e);
  if(G.sel&&G.mode==='edit'&&!G.sel.dead)drawSelBox(G.sel.x,G.sel.y,G.sel.w,G.sel.h,12);
  if(drag&&drag.ghost){ctx.save();ctx.globalAlpha=.75;drawEntity(drag.ghost);ctx.restore();}
}
function center(e){ return [e.x+e.w/2, e.y+e.h/2]; }
/* 第七輪座標修正:連接點證據錨點表(flip/state/寬度檔感知)。
   舊版優先用關卡紀錄stored beltPt/ropePt,放置後翻轉/拉伸/蹺蹺板換端時stored過期,
   偏差最大103px(引爆器翻轉);大砲硬編碼左右反了(61px);自由模式stored=0落中心。
   證據:polygons.json connect bytes、DG0x3330輸送帶寬度表(slot4查表)、
   DG0x339a燈泡表、init連接點、87關紀錄beltPt/ropePt分佈。風扇為推定(扇葉中心)。 */
function anchorPoint(e,kind,other){
  const flip=!!(e.flags&0x10);
  if(kind==='belt'){
    switch(e.type){
      case 5: return [e.x+[9,23,38,44,59][clampNum(Math.trunc((e.w-32)/16),0,4)],e.y]; // slot4 idiv截斷(0x19927)
      case 6: return [e.x+(flip?3:30),e.y+4];
      case 13: return [e.x+8,e.y+9];
      case 14: return [e.x+13,e.y+13];
      case 24: return [e.x+(flip?8:24),e.y+14]; // 推定:扇葉子圖中心
      case 26: return [e.x+56,e.y+18];
      case 31: return [e.x+(flip?36:47),e.y+60];
      case 40: return [e.x+15,e.y+15];
      case 50: return [e.x+(flip?37:0),e.y+13];
    }
  }else{
    switch(e.type){
      case 3: { const st=teeterState(e);
        const pair=st===0?[[5,27],[73,3]]:st===1?[[4,2],[75,2]]:[[6,3],[74,27]];
        const p=pair[other&&center(other)[0]>=e.x+40?1:0]; return [e.x+p[0],e.y+p[1]]; }
      case 4: return [e.x+16,e.y+47];
      case 7: return [e.x+(other&&center(other)[0]>=e.x+8?15:0),e.y+8];
      case 11: return [e.x+21,e.y+2];
      case 17: return [e.x+18,e.y];
      case 18: return [e.x+(flip?62:1),e.y+3]; // 舊版左右反了
      case 19: return [e.x+(flip?1:45),e.y+15];
      case 22: return [e.x+(flip?11:114),e.y+5*Math.min(2,e.state.plungerState||0)];
      case 23: return [e.x+7,e.y+((e.flags&0x20)?14:1)];
      case 27: return [e.x+(flip?42:18),e.y+18];
      case 29: { const p=[[21,51],[29,79],[20,25],[28,35]][(e.app>=2?2:0)+(e.on?1:0)];
        return [e.x+p[0],e.y+p[1]]; }
      case 31: return [e.x+(flip?16:75),e.y+45];
      case 33: return [e.x+18,e.y+35];
      case 36: return [e.x+11,e.y+60];
      case 45: return [e.x+15,e.y+2];
      case 55: return [e.x+48,e.y];
      case 57: return [e.x+16,e.y];
    }
  }
  return null;
}
function syncAnchors(e){ // 翻轉/拉伸後同步stored錨點(存檔/舊路徑一致)
  const b=anchorPoint(e,'belt',null); if(b)e.beltPt=[b[0]-e.x,b[1]-e.y];
  if(e.type===3){ const st=teeterState(e);
    const pair=st===0?[[5,27],[73,3]]:st===1?[[4,2],[75,2]]:[[6,3],[74,27]];
    e.ropePt=pair[0]; e.ropePt2=pair[1]; }
  else { const r=anchorPoint(e,'rope',null); if(r)e.ropePt=[r[0]-e.x,r[1]-e.y]; }
}
function connPoint(e,kind,other){
  const a=anchorPoint(e,kind,other); if(a)return a;
  if(kind==='belt'&&e.beltPt&&(e.beltPt[0]||e.beltPt[1]))return [e.x+e.beltPt[0],e.y+e.beltPt[1]];
  if(kind==='rope'&&e.ropePt&&(e.ropePt[0]||e.ropePt[1]))return [e.x+e.ropePt[0],e.y+e.ropePt[1]];
  return center(e);
}
function ropePathEntities(a,b){
  const adj=new Map();
  const addEdge=(x,y)=>{if(!adj.has(x))adj.set(x,[]);if(!adj.has(y))adj.set(y,[]);
    adj.get(x).push(y);adj.get(y).push(x);};
  for(const p of G.entities){ if(p.type!==7||p.dead)continue;
    for(const ci of p.conn)if(ci>=0)addEdge(p.id,ci); }
  const prev=new Map([[a.id,null]]),queue=[a.id];
  while(queue.length){const cur=queue.shift(); if(cur===b.id)break;
    for(const nx of adj.get(cur)||[])if(!prev.has(nx)){prev.set(nx,cur);queue.push(nx);}}
  if(!prev.has(b.id))return null;
  const ids=[];let cur=b.id;while(cur!=null){ids.unshift(cur);cur=prev.get(cur);}
  return ids.length>2?ids.map(id=>G.entities[id]):null;
}
function drawConnections(px,py){
  px=px||(v=>v); py=py||(v=>v);
  const line=(x1,y1,x2,y2,color)=>{ctx.save();ctx.strokeStyle=color;ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(px(x1),py(y1));ctx.lineTo(px(x2),py(y2));ctx.stroke();ctx.restore();};
  for (const e of G.entities){
    if (e.dead || (e.type!==8 && e.type!==10)) continue;
    const a=G.entities[e.conn[0]], b=G.entities[e.conn[1]];
    if(!a||!b||a.dead||b.dead) continue;
    if (e.type===8){ // 皮帶：原版0x4e65四端點公式（第十輪逐行反組譯證實）
      // 錨點=零件座標+obj+0x56/57 byte偏移（滑輪外框左上），dist=obj+0x58 belt_line_distance。
      // |dx|<|dy|（縱向為主）：雙線 x=錨x 與 錨x+dist，y=錨y+dist/2；
      // |dx|>=|dy|（橫向為主）：雙線 y=錨y 與 錨y+dist，x=錨x+dist/2。軸向偏移、非法線置中。
      // 繪製0x167fa：index0黑、1px、線1=端點1-2、線2=端點3-4。
      const [ax,ay]=connPoint(a,'belt',b),[bx,by]=connPoint(b,'belt',a);
      const DIST={5:14,6:12,13:14,14:8,26:12,31:9,40:8,50:18}; // init寫入obj+0x58證實值
      const da=(a.beltLineDist>0&&a.beltLineDist<100)?a.beltLineDist:(DIST[a.type]||14);
      const db=(b.beltLineDist>0&&b.beltLineDist<100)?b.beltLineDist:(DIST[b.type]||14);
      if(Math.abs(ax-bx)<Math.abs(ay-by)){
        line(ax,ay+(da>>1),bx,by+(db>>1),'#000');
        line(ax+da,ay+(da>>1),bx+db,by+(db>>1),'#000');
      }else{
        line(ax+(da>>1),ay,bx+(db>>1),by,'#000');
        line(ax+(da>>1),ay+da,bx+(db>>1),by+db,'#000');
      }
    } else { // 繩：index6 #f3b200、slack>4下垂曲線、非滑輪端端結（sprite未定位以圓點近似明標）
      const path=ropePathEntities(a,b);
      const nodes=path||[a,b];
      const pts=nodes.map((node,i)=>connPoint(node,'rope',nodes[i+1]||nodes[i-1]));
      let total=0;for(let i=1;i<pts.length;i++)total+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
      const adx=Math.abs(pts[pts.length-1][0]-pts[0][0]),ady=Math.abs(pts[pts.length-1][1]-pts[0][1]);
      const ropeLen=e.state.len||(Math.max(adx,ady)+(Math.min(adx,ady)>>2)+(Math.min(adx,ady)>>3));
      const slack=ropeLen-total;
      for(let i=1;i<pts.length;i++){
        const [x1,y1]=pts[i-1],[x2,y2]=pts[i];
        if(slack>4&&nodes[i-1].type!==7&&nodes[i].type!==7){
          ctx.save();ctx.strokeStyle='#f3b200';ctx.lineWidth=1;ctx.beginPath();
          ctx.moveTo(px(x1),py(y1));
          ctx.quadraticCurveTo(px((x1+x2)/2),py((y1+y2)/2+slack),px(x2),py(y2));
          ctx.stroke();ctx.restore();
        }else line(x1,y1,x2,y2,'#f3b200');
      }
      for(const [node,[x,y]] of [[nodes[0],pts[0]],[nodes[nodes.length-1],pts[pts.length-1]]]){
        if(node.type===7||node.type===49)continue;
        ctx.save();ctx.fillStyle='#f3b200';ctx.beginPath();
        ctx.arc(px(x-5)+2,py(y-2)+2,2,0,7);ctx.fill();ctx.restore();
      }
    }
  }
  // 滑輪繩段：僅補未被type10繩段涵蓋的滑輪連接，避免重複繪製
  for (const e of G.entities){
    if (e.dead||e.type!==7) continue;
    for (const ci of e.conn){
      const o=G.entities[ci]; if(!o||o.dead||(o.type===7&&ci<e.id)) continue;
      const covered=G.entities.some(r=>r.type===10&&!r.dead&&
        ((r.conn[0]===e.id&&r.conn[1]===o.id)||(r.conn[0]===o.id&&r.conn[1]===e.id)||
         (ropePathEntities(G.entities[r.conn[0]]||e,G.entities[r.conn[1]]||o)||[]).includes(e)));
      if(covered)continue;
      const [ax,ay]=connPoint(e,'rope',o),[bx,by]=connPoint(o,'rope',e);
      line(ax,ay,bx,by,'#f3b200');
    }
  }
}
function draw(){
  UI.animT=(UI.animT||0)+1; UI.hotspots=[];
  syncTouchUI(); // 追加：虛擬鍵盤顯隱/觸控板狀態同步（桌機無作用）
  ctx.imageSmoothingEnabled=false;
  const vh=viewH();
  if(canvas.height!==vh){canvas.height=vh;resize();}
  if(UI.screen==='sierra'){
    ctx.fillStyle='#000';ctx.fillRect(0,0,640,480);
    if(window._sierraImg&&window._sierraImg.complete)ctx.drawImage(window._sierraImg,0,0,640,480);
    /* 吉祥物/製作字幕 31 對（DG0x2370，0xe4be）：每對約6 tick，擦除(448,415,192,65) */
    const SIERRA_PAIRS=[[632,14,3,640],[629,13,0,640],[629,11,1,640],[620,11,2,640],[602,11,3,640],[594,13,4,640],[593,13,0,640],[593,11,1,632],[584,11,2,626],[566,11,3,619],[558,13,4,612],[557,14,0,605],[557,12,1,598],[548,12,2,591],[530,12,3,584],[522,14,4,577],[521,14,0,570],[521,13,1,563],[512,13,2,557],[495,13,3,550],[487,15,4,543],[486,14,0,536],[486,12,1,529],[477,12,2,522],[460,12,3,515],[451,14,4,508],[451,14,4,508],[451,14,5,501],[451,14,5,501],[451,14,5,501],[451,10,6,494]];
    const elapsed=UI.sierraStart==null?0:performance.now()-UI.sierraStart;
    const pair=SIERRA_PAIRS[Math.min(SIERRA_PAIRS.length-1,Math.floor(elapsed/(6000/FPS)))];
    ctx.fillStyle='#000';ctx.fillRect(448,415,192,65);
    drawImg('SIERRA',pair[2],pair[0],pair[1]+415);
    drawImg('SIERRA',7,pair[3],462);
    drawCursor();return;
  }
  if(UI.screen==='quit'){
    /* 離開文字模式畫面（第四輪UI線證實原文；繁中說明與點按回標題為HTML追加明標） */
    ctx.fillStyle='#000';ctx.fillRect(0,0,640,400);
    ctx.save();ctx.fillStyle='#c0c0c0';ctx.textAlign='left';ctx.textBaseline='top';
    ctx.font='16px "Noto Sans TC","Microsoft JhengHei",sans-serif';
    ctx.fillText('感謝遊玩《神奇機器》。',8,40);
    if(UI.lastPw)ctx.fillText('最後給你的密碼是：'+UI.lastPw,8,64);
    ctx.font='14px "Noto Sans TC","Microsoft JhengHei",sans-serif';ctx.fillStyle='#888';
    ctx.fillText('（網頁版追加：點按任意處回到標題畫面）',8,368);
    ctx.restore();drawCursor();return;
  }
  if(UI.screen==='title'||UI.screen==='credits'){
    ctx.fillStyle='#00a2a2';ctx.fillRect(0,0,640,400);
    drawImg('CORNERS',0,0,0);drawImg('CORNERS',1,610,0);
    drawImg('CORNERS',2,0,373);drawImg('CORNERS',3,610,373);
    if(G)drawEntities();
    drawCursor();return;
  }
  drawGameFrame();
  ctx.save();ctx.beginPath();ctx.rect(OX,OY,560,352);ctx.clip();ctx.translate(OX,OY); // 裁切高352
  if(G){
    drawEntities();
    for (const f of G.fx){
      ctx.save();ctx.globalAlpha=Math.max(0,1-f.t/30);
      ctx.fillStyle=f.color;ctx.beginPath();ctx.arc(f.x,f.y,f.r+f.t*1.6,0,7);ctx.fill();ctx.restore();
    }
  }
  ctx.restore();
  drawScore();
  drawDialog();
  if(UI.pointer[0]>-50){const hs=hotspotAt(UI.pointer[0],UI.pointer[1]);UI.hoverBtn=hs?hs.id:null;}
  drawCursor();
}
function msg(t){ if(G){G.msg=t;G.msgT=180;} } // 原版無toast，不自創提示框

/* ---------- 物理（公式證實；碰撞/反彈/摩擦推定） ---------- */
function accelOf(e){
  const g=scaleGravity(G.gravity), p=scalePressure(G.pressure);
  if(e.type===20||e.type===41)return 0; // accel強制0證實
  const dens=(PART[e.type]||{}).density||3776;
  return (dens>p ? g-g*p/dens : (dens===p?0:g*dens/p-g))/512; // px/tick^2（公式證實）
}
function isStatic(e){ return !e.dyn || e.dead; }
function overlap(a,b){ return a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y; }
function clampNum(v,a,b){return Math.max(a,Math.min(b,v));}
function teeterState(e){
  if(e.state.teeterState==null)e.state.teeterState=(e.app===2?2:e.app===1?1:0);
  return e.state.teeterState;
}
function polyState(e){
  if(e.state.polyState!=null)return e.state.polyState;
  switch(e.type){
    case 2: return clampNum(Math.round(e.w/16)-1,0,3); // slot4 state=w/16-1（證實）
    case 3: return teeterState(e);
    case 16: return clampNum(e.state.bellowsState||0,0,2);
    case 21: return e.state.outletState!=null?e.state.outletState:(e.app>=4?4:0);
    case 22: return clampNum(e.state.plungerState||0,0,2);
    case 35: return e.state.punched?1:0;
    case 37: return e.state.cut?1:0;
    case 47: return clampNum(e.app||0,0,3);
    case 56: case 57: return e.app?1:0;
    default: return 0;
  }
}
function polyLocal(e){
  if(NO_POLY.has(e.type))return null;
  if(e.type===1||e.type===46||e.type===48) // 公式矩形 w-1/h-1（slot2 172c:48ab）
    return [[0,0],[Math.max(1,e.w-1),0],[Math.max(1,e.w-1),Math.max(1,e.h-1)],[0,Math.max(1,e.h-1)]];
  if(e.type===5||e.type===6) // 公式矩形 w/h 原值（slot2 172c:24d0/2ee1）
    return [[0,0],[e.w,0],[e.w,e.h],[0,e.h]];
  if(e.type===15&&e.state.broken) // 破裂後 obj+0x80=3，點 (8,47)(24,44)(39,47)（helper 172c:1c9e）
    return [[8,47],[24,44],[39,47]];
  const ent=POLY[e.type]; if(!ent)return null;
  const flip=!!(e.flags&0x10), st=polyState(e);
  if(st&&ent.s){
    if(ent.s[st+(flip?'f':'')])return ent.s[st+(flip?'f':'')];
    if(ent.s[st])return ent.s[st];
  }
  if(flip&&ent.f)return ent.f;
  return ent.p;
}
function worldPoly(e){const p=polyLocal(e);return p?p.map(q=>[e.x+q[0],e.y+q[1]]):null;}
function polyCentroid(p){let x=0,y=0;for(const q of p){x+=q[0];y+=q[1];}return [x/p.length,y/p.length];}
function signedArea2(p){let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1];}return a;}
function edgeOutward(p,i){
  const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
  // 螢幕座標多數點序 signedArea>0，外法線=(dy,-dx)；反序則取反
  return signedArea2(p)>=0?[dy/len,-dx/len]:[-dy/len,dx/len];
}
function pointInPoly(pt,p){
  let inside=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const xi=p[i][0],yi=p[i][1],xj=p[j][0],yj=p[j][1];
    if(((yi>pt[1])!==(yj>pt[1]))&&(pt[0]<(xj-xi)*(pt[1]-yi)/((yj-yi)||1e-9)+xi))inside=!inside;
  }
  return inside;
}
function segInt(a,b,c,d){
  const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  const o1=o(a,b,c),o2=o(a,b,d),o3=o(c,d,a),o4=o(c,d,b);
  if(((o1>0)!==(o2>0))&&((o3>0)!==(o4>0)))return true;
  const on=(p,q,r)=>Math.min(p[0],r[0])-0.01<=q[0]&&q[0]<=Math.max(p[0],r[0])+0.01&&
                     Math.min(p[1],r[1])-0.01<=q[1]&&q[1]<=Math.max(p[1],r[1])+0.01;
  return (Math.abs(o1)<0.01&&on(a,c,b))||(Math.abs(o2)<0.01&&on(a,d,b))||
         (Math.abs(o3)<0.01&&on(c,a,d))||(Math.abs(o4)<0.01&&on(c,b,d));
}
function polysTouch(p,q){
  for(let i=0;i<p.length;i++)for(let j=0;j<q.length;j++)
    if(segInt(p[i],p[(i+1)%p.length],q[j],q[(j+1)%q.length]))return true;
  return pointInPoly(p[0],q)||pointInPoly(q[0],p);
}
function satMTV(p,q){ // p=moving, q=partner；法線由 q 指向 p。凹多邊形為近似（明標）
  let best=null;
  const axes=[];
  for(const poly of [p,q])for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    if(len>0.01)axes.push([dy/len,-dx/len]);
  }
  const pc=polyCentroid(p),qc=polyCentroid(q);
  for(const ax of axes){
    let pmin=1e18,pmax=-1e18,qmin=1e18,qmax=-1e18;
    for(const v of p){const d=v[0]*ax[0]+v[1]*ax[1];pmin=Math.min(pmin,d);pmax=Math.max(pmax,d);}
    for(const v of q){const d=v[0]*ax[0]+v[1]*ax[1];qmin=Math.min(qmin,d);qmax=Math.max(qmax,d);}
    const overlap=Math.min(pmax,qmax)-Math.max(pmin,qmin);
    if(overlap<=0)return null;
    if(!best||overlap<best.depth){
      let nx=ax[0],ny=ax[1];
      if((pc[0]-qc[0])*nx+(pc[1]-qc[1])*ny<0){nx=-nx;ny=-ny;}
      best={nx,ny,depth:overlap};
    }
  }
  return best;
}
function contactInfo(e,s,ep,sp){
  if(!ep||!sp||!polysTouch(ep,sp))return null;
  const sat=satMTV(ep,sp), ec=polyCentroid(ep);
  if(sat&&sat.depth<=10){
    let edge=0,bs=-1e18;
    for(let i=0;i<sp.length;i++){const n=edgeOutward(sp,i),sc=n[0]*sat.nx+n[1]*sat.ny;
      if(sc>bs){bs=sc;edge=i;}}
    return {nx:sat.nx,ny:sat.ny,depth:sat.depth,edge};
  }
  // 深穿透/凹形 fallback：取離 moving 中心最近且中心在其外側的 partner 邊（近似，明標）
  let best=null;
  for(let i=0;i<sp.length;i++){
    const a=sp[i],b=sp[(i+1)%sp.length],n=edgeOutward(sp,i);
    const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
    if((ec[0]-mx)*n[0]+(ec[1]-my)*n[1]<-4)continue;
    const dx=b[0]-a[0],dy=b[1]-a[1],len2=dx*dx+dy*dy||1;
    let t=((ec[0]-a[0])*dx+(ec[1]-a[1])*dy)/len2;t=clampNum(t,0,1);
    const px=a[0]+dx*t,py=a[1]+dy*t,dist=Math.hypot(ec[0]-px,ec[1]-py);
    if(!best||dist<best.dist)best={dist,edge:i,nx:n[0],ny:n[1],ax:a[0],ay:a[1]};
  }
  if(!best)return sat?{nx:sat.nx,ny:sat.ny,depth:Math.min(sat.depth,6),edge:0}:null;
  let depth=0.1;
  for(const v of ep)depth=Math.max(depth,-((v[0]-best.ax)*best.nx+(v[1]-best.ay)*best.ny));
  return {nx:best.nx,ny:best.ny,depth:clampNum(depth,0.1,6),edge:best.edge};
}
function massOf(e){return Math.max(1,(PART[e.type]||{}).mass||1);}
function teeterImpulse(m){ // 172c:46df 質量分級 0x1c00..0x1000 subpixel（證實）
  return m<2?14:m<6?13:m<10?12:m<21?11:m<121?10:m<151?9:8;
}
function bucketContains(bucket,o){
  const cx=center(o)[0],cy=center(o)[1];
  return cx>bucket.x+4&&cx<bucket.x+32&&cy>bucket.y&&cy<bucket.y+bucket.h&&o.y+o.h>bucket.y+12;
}
/* slot0：partner 是否允許物理回應。回傳 true=veto（不做一般回應）。
   證據：work_collision/slot0.txt 逐型別反組譯。 */
function slot0(e,s,info){
  const edge=info?info.edge:-1;
  if(e.type===20&&s.type===4){popBalloon(s);return false;}
  switch(s.type){
    case 5: { // 輸送帶 172c:2514：頂邊0同向、底邊2反向，vx 脈衝 0x1000=8px/tick
      if(s.spin&&(edge===0||edge===2)){
        const dir=s.spin*(edge===0?1:-1);
        e.vx=dir>0?Math.min(8,e.vx+8):Math.max(-8,e.vx-8);
      } return false; }
    case 6: { // 鼠輪 172c:2f25->1a2bd：任意碰撞啟動，counter=100，方向依 flip
      if(!s.state.spinT)sfx('mouse');
      s.state.spinT=100; s.state.spinDir=(s.flags&0x10)?-1:1; return false; }
    case 3: { // 蹺蹺板 172c:3fe8 邊0/2/6 + 中心門檻36/44；衝量門檻0x7b6f未解，近似明標
      const st=teeterState(s), rel=center(e)[0]-s.x; let dir=0;
      if(edge===0){ if(rel>=44&&st!==2)dir=1; else if(rel<=36&&st!==0)dir=-1; }
      else if(edge===2){ if(st!==0)dir=-1; }
      else if(edge===6){ if(st!==2)dir=1; }
      if(!dir)return false;
      if(!(Math.abs(e.vy)*massOf(e)>15||e.state.groundedPrev))return false;
      s.state.teeterState=st+dir; s.state.teeterDrive=dir; s.state.frame=s.state.teeterState; sfx('teeter');
      for(const o of G.entities){ // 板上另一側物件彈射（172c:41af；vx符號推定）
        if(o===e||o.dead||!o.dyn)continue;
        const orel=center(o)[0]-s.x;
        if(orel<0||orel>80||o.y+o.h<s.y-12||o.y+o.h>s.y+44)continue;
        if(dir>0&&orel>=40)continue; if(dir<0&&orel<=40)continue;
        const imp=teeterImpulse(massOf(o)); o.vy=-imp; o.vx+=dir*imp/4; o.state.grounded=false;
      }
      return true; }
    case 15: if(!s.state.broken){breakFishbowl(s);return true;} return false;
    case 17: // 水桶 172c:0763：中心在 x+4..x+32 且桶 vy>0 才允許落入（第四輪稽核修正）
      return s.vy>0&&center(e)[0]>s.x+4&&center(e)[0]<s.x+32;
    case 21: { // 插座 172c:14d3：state ±4 切換、永遠 veto；方向依邊角，近似為切換
      if(!s.state.outletCd){ const cur=polyState(s); s.state.outletState=cur>=4?0:4;
        s.on=s.state.outletState!==s.app; sfx('switch'); s.state.outletCd=20; } // P3 冷卻防每tick重複切換
      if(e.type===20)e.vx-=1/512;
      return true; }
    case 39: { // 彈簧床 172c:3ebf：邊0且中心差<=14；state3額外-0x400
      if(edge===0&&Math.abs(center(e)[0]-center(s)[0])<=14){
        if(Math.abs(e.vx)>=2)e.vx/=2;
        const extra=s.state.trampState===3?2:0;
        e.vy=-Math.abs(e.vy)-extra; e.y=s.y+11-e.h-0.01;
        s.state.trampT=5; s.state.trampState=0; sfx('bounce'); return true; // BOUNCE1（原版無BOUNCE2呼叫）
      } return false; }
    case 14: { // 齒輪 172c:1f78：轉動中氣球爆；其餘依邊給切向脈衝（helper細節推定）
      if(s.spin){
        if(e.type===4){popBalloon(e);return false;}
        const tx=-info.ny*s.spin,ty=info.nx*s.spin,vt=e.vx*tx+e.vy*ty;
        e.vx+=(tx*6-vt)*0.5; e.vy+=(ty*6-vt)*0.5;
      } return false; }
    case 16: { // 風箱 172c:0332：flip邊1/3、未flip邊0/4 觸發
      const trig=(s.flags&0x10)?(edge===1||edge===3):(edge===0||edge===4);
      if(trig&&!s.state.puffed){s.state.puffed=true;s.state.puffT=20;sfx('teeter'); // 風箱原版TEETER非WHEW；state 由 slot1 逐步 inc（見 case 16）
        for(const o of G.entities)if(!o.dead&&(o.type===4||BALLS.has(o.type))){
          const d=Math.hypot(center(o)[0]-center(s)[0],center(o)[1]-center(s)[1]);
          if(d<170){o.vx+=((s.flags&0x10)?-1:1)*3.5;o.vy-=1.5;}}}
      return false; }
    case 25: if(info&&info.ny<-0.7)s.on=true; return false; // 手電筒邊角0近似頂邊
    case 31: // 猴子 172c:2c83：邊<3且timer0 -> timer0x1c、state5/9
      if(edge<3&&!s.state.monkeyTimer){s.state.monkeyTimer=28;s.state.ride=true;s.state.spinT=10;}
      return false;
    case 35: // 拳擊手套 172c:0552：邊2觸發
      if(edge===2&&!s.state.punched){s.state.punched=true;sfx('bounce'); // state 由 advanceAnim 逐步 inc 至9（172c:057e）
        e.vx+=((s.flags&0x10)?-1:1)*6;e.vy-=4;
        if(s.state.target)s.state.target.state.punched=true;}
      return false;
    case 37: { // 剪刀 172c:3824：flip邊1/2/4/5、未flip邊0/1/5/6觸發；特定邊戳氣球
      const flip=!!(s.flags&0x10);
      const trig=flip?[1,2,4,5].includes(edge):[0,1,5,6].includes(edge);
      const popEdge=flip?edge===7:edge===3;
      if(popEdge&&e.type===4)popBalloon(e);
      else if(trig&&!s.state.cutDone)s.state.cutPending=true;
      return false; }
    case 22: // 長引線炸藥 172c:323f：邊0或下落壓頂觸發
      if(edge===0||(e.vy>0&&info&&info.ny<-0.9&&e.y+e.h<s.y+12)){
        if(e.type!==20&&s.state.fuse==null)s.state.fuse=20;}
      return false;
    case 19: if(e.type===20&&s.state.fuse==null)s.state.fuse=20; return false;
    case 12: // 貓 172c:0c6c：被撞且state0 -> state1
      s.state.hit=true; // P14 擊中設hit（推定明標，解L36 never_latched）
      if(!s.state.catState){s.state.catState=1;s.state.catTimer=0;sfx('cat');}
      return false;
    default: return false;
  }
}
function collide(e){
  if(e.type===20){collideBullet(e);return;} // 子彈entity專用碰撞（排除發射槍）
  if (e.x<0){e.x=0;if(e.vx<0)e.vx=0;} // 邊界clamp，反彈係數自創移除
  if (e.x+e.w>W){e.x=W-e.w;if(e.vx>0)e.vx=0;}
  if (e.y<-80){e.y=-80;e.vy=Math.max(e.vy,0);}
  if (e.type===4&&e.y<0){e.y=0;e.vy=Math.max(e.vy,0);}
  e.state.grounded=false;
  let ep=worldPoly(e); if(!ep)return; // 無 polygon 移動物不碰撞（原版 0x0556 證實）
  for (const s of G.entities){
    if (s===e||s.dead||s.type===20||NO_POLY.has(s.type)) continue;
    const expand=s.type===56?260:14;
    if(e.x>s.x+s.w+expand||s.x>e.x+e.w+expand||e.y>s.y+s.h+expand||s.y>e.y+e.h+expand)continue;
    if((e.type===12&&s.type===42)||(e.type===42&&s.type===12))continue; // 原版偵測跳過貓鼠配對
    if(s.type===17&&bucketContains(s,e))continue;
    if(e.type===17&&bucketContains(e,s))continue;
    const sp=worldPoly(s); if(!sp)continue;
    const info=contactInfo(e,s,ep,sp); if(!info)continue;
    if(e.type===0&&Math.abs(e.vx)+Math.abs(e.vy)>8)sfx('step'); // FOOTSTEP：保齡球|vx|+|vy|>0x1000 subpixel=8px/tick
    if(!isStatic(s)){
      // 動態-動態 0x3201：軸向彈性交換後整體減半，restitution dead code 不套用
      if(slot0(e,s,info)){touchDevice(e,s,info);continue;}
      const m1=massOf(e),m2=massOf(s),inv1=1/m1,inv2=1/m2,invSum=inv1+inv2;
      e.x+=info.nx*(info.depth+0.01)*inv1/invSum; e.y+=info.ny*(info.depth+0.01)*inv1/invSum;
      s.x-=info.nx*(info.depth+0.01)*inv2/invSum; s.y-=info.ny*(info.depth+0.01)*inv2/invSum;
      if(!(s.state.lastDynHit===G.tick&&s.state.lastDynPartner===e.id)){
        const u1=e.vx*info.nx+e.vy*info.ny,u2=s.vx*info.nx+s.vy*info.ny;
        if(u1-u2<0){
          const nu1=((m1-m2)*u1+2*m2*u2)/(m1+m2),nu2=((m2-m1)*u2+2*m1*u1)/(m1+m2);
          e.vx=(e.vx+(nu1-u1)*info.nx)/2; e.vy=(e.vy+(nu1-u1)*info.ny)/2;
          s.vx=(s.vx+(nu2-u2)*info.nx)/2; s.vy=(s.vy+(nu2-u2)*info.ny)/2;
          if(Math.abs(e.vx)<0.5&&Math.abs(s.vx)<0.5){ // 分離踢 0x200=1px/tick（近似分配）
            const dir=info.nx>=0?1:-1; e.vx+=dir*0.5; s.vx-=dir*0.5; }
        }
        e.state.lastDynHit=G.tick;e.state.lastDynPartner=s.id;
        s.state.lastDynHit=G.tick;s.state.lastDynPartner=e.id;
      }
      if(info.ny<-0.5)e.state.grounded=true;
      touchDevice(e,s,info); ep=worldPoly(e); continue;
    }
    const veto=slot0(e,s,info);
    touchDevice(e,s,info);
    if(veto){ep=worldPoly(e);continue;}
    e.x+=info.nx*(info.depth+0.01); e.y+=info.ny*(info.depth+0.01);
    const vn=e.vx*info.nx+e.vy*info.ny;
    if(vn<0){
      const rest=Math.min((PART[e.type]||{}).rest??128,(PART[s.type]||{}).rest??128)/256;
      if(Math.abs(vn)>1.0&&rest>0.01){ // bounce；低速/休息接觸走 slide（原版分派近似，明標）
        e.vx-=(1+rest)*vn*info.nx; e.vy-=(1+rest)*vn*info.ny;
        const nvn=e.vx*info.nx+e.vy*info.ny;
        if(Math.abs(nvn)<=0.125){e.vx-=nvn*info.nx;e.vy-=nvn*info.ny;}
        if(Math.abs(vn)>1.5&&BALLS.has(e.type))sfx('bounce');
      }else{ e.vx-=vn*info.nx; e.vy-=vn*info.ny; } // slide：移除法向速度
    }
    if(info.ny<-0.35){
      if(info.ny<-0.35)e.state.grounded=true;
      const tx=-info.ny,ty=info.nx,vt=e.vx*tx+e.vy*ty;
      const fric=(s.type===5&&s.spin)?256:Math.max((PART[e.type]||{}).fric||16,(PART[s.type]||{}).fric||16);
      if(!(s.type===5&&s.spin&&(info.edge===0||info.edge===2))){
        const dec=(fric/256)*Math.abs(accelOf(e))/3; // slide friction 公式近似/子步
        const nvt=Math.sign(vt)*Math.max(0,Math.abs(vt)-dec);
        e.vx+=tx*(nvt-vt); e.vy+=ty*(nvt-vt);
      }
      onLand(e,s,info);
    }
    ep=worldPoly(e);
  }
}
function onLand(e,s,info){
  // 魚缸破裂已由 slot0 處理（任意碰撞破、veto）；此處只保留移動魚缸落地近似
  if (e.type===15 && Math.abs(e.vy)>2.5) breakFishbowl(e);
}
function breakFishbowl(e){
  if(e.state.broken) return; e.state.broken=true; e.state.breakTick=G.tick; e.state.frame=22; sfx('glass'); // 破裂幀state11→22單向停住
  msg('魚缸破了！');
}
function popBalloon(e){
  if(e.dead) return; e.dead=true; e.state.popped=true; sfx('pop');
  G.fx.push({x:center(e)[0],y:center(e)[1],r:8,t:0,color:'#e33'});
}
function explode(e){
  if(e.dead) return; e.dead=true; e.state.exploded=true; sfx('explo');
  const [cx,cy]=center(e);
  G.fx.push({x:cx,y:cy,r:16,t:0,color:'#f80'});
  /* 爆炸矩形（第六輪逐行證實）：type41 實體 w/h=0、生成於炸藥 x-15,y-19（helper 0x185e8），
     state2 以 0x3566 查 ±20/±24：0x3566 條件為候選AABB與查詢AABB外擴重疊，
     故相對炸藥為 x[-35,+5]、y[-43,+5] 非對稱矩形，連鎖向左/上（L42 段間缺口由此跨越）。
     type22 壓桿（第七輪D線逐行證實 slot1 172c:332a）：type41 生成於 (x-16,y)，
     flip 時 x+=96 即 (x+80,y)；查詢 ±20/±24 合併為非flip x[-36,+4]/y[-24,+24]、
     flip x[+60,+100]/y[-24,+24]。牆劈裂helper未實作明標 */
  const rect=e.type===19?[e.x-35,e.x+5,e.y-43,e.y+5]
    :e.type===22?((e.flags&0x10)?[e.x+60,e.x+100,e.y-24,e.y+24]:[e.x-36,e.x+4,e.y-24,e.y+24])
    :[e.x-20,e.x+e.w+20,e.y-24,e.y+e.h+24];
  for(const o of G.entities){
    if(o===e||o.dead) continue;
    const [ox,oy]=center(o);
    if(o.x<=rect[1]&&o.x+o.w>=rect[0]&&o.y<=rect[3]&&o.y+o.h>=rect[2]){ // 0x3566 不等式含端點
      if(o.type===4) popBalloon(o);
      else if(o.type===15) breakFishbowl(o);
      else if(o.type===19||o.type===22){ if(o.state.fuse==null) o.state.fuse=20; } // P34 fuse判空
      else if(o.dyn){ const d=Math.hypot(ox-cx,oy-cy)||1; o.vx+=(ox-cx)/d*5; o.vy+=(oy-cy)/d*5-2; }
      if(o.type===18) fireCannon(o);
      if(o.type===36) launchRocket(o);
    }
  }
}
function fireCannon(e){
  if(e.state.fired) return; e.state.fired=true; e.state.fireTick=G.tick; sfx('cannon');
  const dir=(e.flags&0x10)?-1:1;
  const ball=makeEntity([43,e.x+e.w/2-12,e.y-10,24,23,0,0,-1,-1,-1,0,0,0,0,0,1],G.entities.length);
  ball.dyn=true; ball.placed=true; ball.spawned=true; ball.vx=dir*(0x3000/512); ball.vy=-8; // P7生成物不回收/不存檔；原版初速常數，vx由maxvel clamp
  G.entities.push(ball);
  G.fx.push({x:e.x+e.w/2,y:e.y,r:12,t:0,color:'#fc0'});
}
function launchRocket(e){
  if(e.state.launched) return; e.state.launched=true; e.state.launchTick=G.tick; e.dyn=true; sfx('rocket');
}
function shootGun(e){
  if(e.state.fired) return; e.state.fired=true; e.state.fireTick=G.tick; sfx('gun');
  const dir=(e.flags&0x10)?-1:1;
  /* 子彈entity化 type20（規格證實）：生成x=gun.x+36/-32、y+3、vx=±24、size40x7、入moving串列；
     碰撞排除發射槍本身（修自撞bug，L75/10/32/36關鍵）。失速state1/2未實作明標。 */
  const b=makeEntity([20,e.x+(dir>0?36:-32),e.y+3,40,7,dir<0?0x10:0,0,-1,-1,-1,0,0,0,0,0,1],G.entities.length);
  b.dyn=true; b.placed=true; b.spawned=true; b.vx=dir*24; b.vy=0; b.state.shooter=e.id; // P7生成物不回收/不存檔
  G.entities.push(b); G.bullets.push(b);
}
function collideBullet(b){
  if(b.dead)return;
  const dir=b.vx<0?-1:1, tipX=dir>0?b.x+39:b.x, tipY=b.y+3;
  const prevTipX=tipX-b.vx/3; // 本子步起點（3子步進）
  for(const e of G.entities){
    if(e===b||e.dead||e.id===b.state.shooter||e.type===8||e.type===10||e.type===20)continue;
    if(tipX<e.x-24||tipX>e.x+e.w+24||tipY<e.y-4||tipY>e.y+e.h+4)continue;
    const sp=worldPoly(e);
    let hit=false;
    if(sp){
      hit=pointInPoly([tipX,tipY],sp);
      if(!hit)for(let i=0;i<sp.length;i++)
        if(segInt([prevTipX,tipY],[tipX,tipY],sp[i],sp[(i+1)%sp.length])){hit=true;break;}
    }else hit=tipX>=e.x&&tipX<=e.x+e.w&&tipY>=e.y&&tipY<=e.y+e.h;
    if(!hit)continue;
    b.dead=true;
    if(e.type===4)popBalloon(e);
    else if(e.type===15)breakFishbowl(e);
    else if(e.type===19||e.type===22){if(e.state.fuse==null)e.state.fuse=10;}
    else if(e.type===36)launchRocket(e);
    else if(e.type===21){b.dead=false;b.vx-=dir/512;} // 插座slot0：bullet vx減1 subpixel字面
    else if(e.type===12){e.state.hit=true;if(!e.state.catState){e.state.catState=1;e.state.catTimer=0;}e.vx+=dir*3;} // P14 子彈擊中貓設hit（推定明標）
    else if(e.dyn)e.vx+=dir*3;
    if(b.dead)break;
  }
  if(b.x<-40||b.x>W+40)b.dead=true;
}
function touchDevice(e,s,info){
  // e 撞到裝置 s；多數觸發已移至 slot0（邊 index 證實），此處保留未逐邊證實者
  if (s.type===27 && BALLS.has(e.type)) shootGun(s);
  if (s.type===13 && BALLS.has(e.type) && !s.state.sprung && !(s.state.windCd>0)){ // P4 wind累積冷卻（推定模型明標）
    // 原版172c:27e2：drive上發條滿6圈才彈出（規格證實），球碰只累積一圈
    s.state.wind=(s.state.wind||0)+1; s.state.windCd=15;
    if(s.state.wind>=6){s.state.sprung=true;s.state.sprungT=0;sfx('bounce');
      for(const o of G.entities) if(o.type===15&&Math.abs(center(o)[0]-center(s)[0])<64&&center(o)[1]<center(s)[1]) breakFishbowl(o);}
  }
  if (e.type===4 && s.type===37 && info && ((s.flags&0x10)?info.edge===7:info.edge===3)) popBalloon(e);
}
function cutRopesNear(sc){
  // 剪刀 slot1 172c:38fc -> 1ac30：刀刃線段與繩段相交才剪，只剪一次
  const flip=!!(sc.flags&0x10);
  const blade=flip?[[sc.x,sc.y+15],[sc.x+16,sc.y+15]]:[[sc.x+22,sc.y+15],[sc.x+39,sc.y+15]];
  let cut=0;
  for(const r of G.entities){
    if(r.type!==10||r.dead) continue;
    const a=G.entities[r.conn[0]],b=G.entities[r.conn[1]];
    if(!a||!b||a.dead||b.dead) continue;
    const pa=connPoint(a,'rope',b),pb=connPoint(b,'rope',a);
    if(segInt(blade[0],blade[1],pa,pb)){
      r.dead=true; r.state.cut=true; cut++; sfx('shears'); msg('繩索被剪斷了！');
    }
  }
  return cut;
}
function powered(e){
  // 電器供電：插到通電插座/太陽能板，或本身開關開啟（推定模型）
  if (e.plug>=0){ const o=G.entities[e.plug]; if(o && (o.on||o.state.powered)) return true; }
  for(const o of G.entities){
    if(o.dead) continue;
    // 發電機/太陽能板槽4/5供電：以plug連接為準（規格證實），不再距離推定
    if((o.type===38&&o.state.powered)||(o.type===26&&o.spin)){
      if(e.plug===o.id)return true;
      // 放置零件plug未指派時距離fallback（推定明標；純plug模型使L12/40/45解法失效）
      if(e.plug<0&&Math.hypot(center(o)[0]-center(e)[0],center(o)[1]-center(e)[1])<190)return true;
    }
    if(o.type===21&&o.on&&Math.hypot(center(o)[0]-center(e)[0],center(o)[1]-center(e)[1])<190) return true; // 插座距離推定明標
  }
  return false;
}
function lightSources(){
  const src=[];
  for(const e of G.entities){
    if(e.dead) continue;
    if(e.type===25&&e.on) src.push(e);
    if(e.type===45&&e.state.lit) src.push(e);
    if(e.type===29&&e.on) src.push(e);
  }
  return src;
}
function focused(light,target){ // 放大鏡須在光源與目標之間（聚焦點判定推導，slot1 172c:3035）
  return G.entities.some(m=>m.type===30&&!m.dead&&inBeam(light,m)&&
    Math.sign(center(target)[0]-center(m)[0])===Math.sign(center(m)[0]-center(light)[0])&&
    Math.abs(center(target)[1]-center(m)[1])<60&&Math.abs(center(target)[0]-center(m)[0])<160);
}
function inBeam(src,e){
  const dir=(src.flags&0x10)?-1:1;
  const dx=center(e)[0]-center(src)[0];
  return Math.sign(dx)===dir && Math.abs(dx)<200 && Math.abs(center(e)[1]-center(src)[1])<46;
}


/* 繩索 slot5 衝量（第六輪反編譯證實）：呼叫端 rope constraint 0x72c7 拉回後，
   mover 本幀 y 有移動（y!=prevY）且 type!=49 時，以 0x6de9 方向旗標呼叫 partner slot5。
   方向碼：1=朝 partner 垂直移動（鬆弛，struct+0xe inc）；2=mover 在 partner 上方上移；
   4=mover 在 partner 下方下移；8=partner 錨點 x>mover 錨點 x；16=反之。
   手槍27 slot5 172c:2451：mask 0x8018；非翻轉 dir8、翻轉 dir16 且無 0x8000（teeter 探測位）
   且 drive==0 時 drive=1（slot1 172c:22ae state2 音效、state3 生成子彈）；反向或已 drive 回傳1（卡住）。
   燈泡29 172c:2c19 / 壓桿22 172c:341d / 猴子31 172c:2e4b：mask 0x8006，dir4 觸發 drive=1，dir2 回傳1。
   無衝量門檻：mass/momentum 參數手槍/燈泡/壓桿/猴子皆未讀（僅水桶/氣球/籠子動量比較）。 */
function ropeDirFlags(mover,partner){
  const [mx,my]=connPoint(mover,'rope',partner),[px,py]=connPoint(partner,'rope',mover);
  const horiz=px>mx?8:16;
  const down=mover.y>(mover.state.prev1y??mover.y);
  if(down) return my<py?1:(4|horiz);
  return my>py?1:(2|horiz);
}
function ropeSlot5(mover,partner){
  if(!mover.dyn||mover.type===49||mover.dead||partner.dead)return 0;
  if(mover.y===(mover.state.prev1y??mover.y))return 0; // 原版 y==prevY 不呼叫
  return ropeSlot5From(mover,partner);
}
function ropeSlot5From(mover,partner,forcePull){
  if(mover.dead||partner.dead)return 0;
  // teeter helper 0x1b8da 的 mode 由 drive/conn byte 決定（非 y 移動），forcePull 時垂直碼取 4（推導明標）
  const dir=forcePull?((connPoint(partner,'rope',mover)[0]>connPoint(mover,'rope',partner)[0]?8:16)|4):ropeDirFlags(mover,partner);
  if(dir===1)return 0; // struct+0xe inc，HTML 無此計數（teeter 卡住檢查用，未實作明標）
  switch(partner.type){
    case 27:{ const flip=!!(partner.flags&0x10), want=flip?16:8;
      if((dir&0x18)!==want||partner.state.fired)return 1;
      shootGun(partner); return 0; }
    case 29: if((dir&6)===2)return 1;
      if((dir&6)===4&&!partner.state.ropeOn){partner.state.ropeOn=true;sfx('switch');} return 0;
    case 22: if((dir&6)===2)return 1;
      if((dir&6)===4&&partner.state.fuse==null)partner.state.fuse=20; return 0;
    case 31: if((dir&6)===2)return 1;
      if((dir&6)===4&&!partner.state.ride){partner.state.ride=true;partner.state.spinT=10;} return 0; // 第十輪D線BIKE僅循環軌
    case 4: case 11: case 17: {
      /* 第七輪D線逐行證實 slot5（氣球172c:02cd/籠子172c:0ffc/水桶172c:0802）：
         mover為蹺蹺板時 self動量>param動量回1(卡住)，其他來源 2*self動量>param回1，否則回0。
         動量 obj+0x3c/3e=(|vx|+|vy|)*mass（推導）；HTML 以 (|vx|+|vy|)*PART.mass 對映（推定明標，
         兩側同式比較、512 subpixel 比例消去）。籠子 dir==2 時 y-=20/drive++ 之 caller 條件
         未證實，不實作。teeter helper 探測回1阻擋傾斜（原版 0x1b8da 證實語意，HTML 套用點推定）。 */
      const mom=e=>(Math.abs(e.vx)+Math.abs(e.vy))*((PART[e.type]||{}).mass||1000);
      const self=mom(partner), param=mom(mover);
      return (mover.type===3?self>param:2*self>param)?1:0; }
    default: return 0;
  }
}
function stepPhysics(){
  G.tick++;
  for(const e of G.entities){e.state.prev2x=e.state.prev1x;e.state.prev2y=e.state.prev1y;
    e.state.prev1x=e.x;e.state.prev1y=e.y;} // goal靜止判定用兩幀前座標
  if (G.msgT>0) G.msgT--;
  if (!G.freeform){
    // bonus 遞減（fn 0x2510 證實：bonus2每22frame扣1；bonus1 counter分級6/8/11/22frame扣1）
    G.bonusC1=(G.bonusC1||0)+(G.bonus1>4000?4:G.bonus1>3000?3:G.bonus1>1800?2:1);
    if(G.bonusC1>21){G.bonusC1=0;if(G.bonus1>0)G.bonus1--;}
    if(G.tick%22===0&&G.bonus2>0)G.bonus2--;
    G.bonus=G.bonus1+G.bonus2;
    if(G.tick%22===0)updateHUD();
  }
  // 裝置狀態
  const lights=lightSources();
  for(const e of G.entities){
    if(e.dead) continue;
    e.state.frame = e.state.frame; // 保留
    switch(e.type){
      case 21: if(e.state.outletCd>0)e.state.outletCd--; break; // P3
      case 24: e.on = powered(e); break; // FAN循環音由updateLoops啟停
      case 29: e.on = powered(e)||!!e.state.ropeOn; e.state.frame=e.on?1:0; break;
      case 25: e.on = e.on && (powered(e)||e.state.battery!==false); break;
      case 38: e.state.powered = lights.some(s=>inBeam(s,e)); break;
      case 50: e.state.spinT = powered(e)?10:(e.state.spinT||0); break;
      case 40: { // 風車：風扇風吹
        let wind=false;
        for(const f of G.entities) if(f.type===24&&f.on&&Math.hypot(center(f)[0]-center(e)[0],center(f)[1]-center(e)[1])<210) wind=true;
        if(wind) e.state.spinT=10; break; }
      case 6: if(e.state.spinT>0)e.state.spinT--;
        // 鼠輪 slot1：AABB 查詢到貓 -> drive=1（172c:2ee1 後段）；碰撞啟動見 slot0
        for(const o of G.entities) if(o.type===12&&!o.dead&&
           Math.abs(center(o)[0]-center(e)[0])<40&&Math.abs(center(o)[1]-center(e)[1])<40){
          e.state.spinT=Math.max(e.state.spinT||0,10); e.state.spinDir=1; }
        break;
      case 31: { // 猴子：貓靠近或被球撞
        let go=e.state.ride;
        for(const o of G.entities) if(o.type===12&&!o.dead&&Math.hypot(center(o)[0]-center(e)[0],center(o)[1]-center(e)[1])<150) go=true;
        if(go){e.state.ride=true;e.state.spinT=10;} break; }
      case 13: if(e.state.windCd>0)e.state.windCd--; if(e.state.sprung)e.state.sprungT=(e.state.sprungT||0)+1; break;
      case 3: { e.angle=0;
        // 蹺蹺板 slot1 172c:420f：state+=drive 每 tick 一步（0->1->2），中間態停留一幀（滾動線）
        if(e.state.teeterDrive&&teeterState(e)===1){
          e.state.teeterState=1+e.state.teeterDrive; e.state.teeterDrive=0; }
        const st=teeterState(e); e.state.frame=st;
        // 蹺蹺板 helper 0x1b8da：傾斜時以 dirMask 探測後呼叫繩 partner slot5（mass1000，可解性線）
        if(e.state.prevTeeterState!=null&&st!==e.state.prevTeeterState){
          for(const r of G.entities){ if(r.type!==10||r.dead)continue;
            const a=G.entities[r.conn[0]],b=G.entities[r.conn[1]];
            if(a===e&&b)ropeSlot5From(e,b,true); else if(b===e&&a)ropeSlot5From(e,a,true); } }
        e.state.prevTeeterState=st; break; }
      case 19: case 22:
        if(e.state.fuse!=null){ e.state.fuse--; if(e.state.fuse<=0) explode(e); }
        else if(lights.some(s=>focused(s,e)))
          e.state.fuse=45;
        break;
      case 45:
        if(!e.state.lit && lights.some(s=>s!==e&&focused(s,e))){
          e.state.lit=true; e.state.frame=1; msg('蠟燭點燃了！'); }
        break;
      case 18:
        if(!e.state.fired && lights.some(s=>focused(s,e))) fireCannon(e);
        break;
      case 36:
        if(e.state.launched){ e.vy-=0x400/512; e.vx*=0.98; // 推力0x400 subpixel+重力
          if(G.tick%4===0)G.fx.push({x:center(e)[0],y:e.y+e.h,r:5,t:0,color:'#fa0'}); }
        else if(lights.some(s=>focused(s,e)))
          launchRocket(e);
        break;
      case 16: { // 風箱 slot1 172c:0405：drive=1 state inc 至2、drive=-1 dec 至0，每 tick 一步
        const tgt=e.state.puffed?2:0, cur=e.state.bellowsState||0;
        e.state.bellowsState=cur<tgt?cur+1:(cur>tgt?cur-1:cur);
        if(e.state.puffT>0){e.state.puffT--; if(e.state.puffT===0)e.state.puffed=false;}
        break; }
      case 39: if(e.state.trampT>0){e.state.trampState=(e.state.trampState||0)+1; e.state.trampT--;
          if(e.state.trampState>=5){e.state.trampState=0;e.state.trampT=0;}} break; // slot1 state0..5
      case 37: if(e.state.cutPending&&!e.state.cutDone){ // slot1 只剪一次 state0->1
          cutRopesNear(e); e.state.cutDone=true; e.state.cutPending=false;
          e.state.cut=true; e.state.frame=2; } break; // 剪刀state1子圖#2（descriptor subs[2]）
    }
  }
  // 旋轉傳播：皮帶 + 齒輪相鄰鏈
  for(const e of G.entities){ if(e.state.spinT>0&&![6,31].includes(e.type))e.state.spinT--; } // P2：風車/馬達斷電後遞減停轉（猴子31待拍板保留排除）
  for(const e of G.entities) e.spin = (e.state.spinT>0)?(e.state.spinDir||((e.flags&0x10)?-1:1)):0;
  for(let iter=0;iter<4;iter++){
    for(const r of G.entities){
      if(r.type!==8||r.dead) continue;
      const a=G.entities[r.conn[0]],b=G.entities[r.conn[1]];
      if(!a||!b) continue;
      // 第十輪B線:來源僅馬達50/猴31/鼠輪6/風車40/齒輪14(+風扇24推導);馬達partner drive=flip?+1:-1與自身反相
      const SRC=[6,14,24,31,40,50];
      if(a.spin&&!b.spin&&SRC.includes(a.type)){const v=a.type===50?-a.spin:a.spin;b.spin=v;b.state.spinDir=v;b.state.spinT=Math.max(b.state.spinT||0,10);}
      if(b.spin&&!a.spin&&SRC.includes(b.type)){const v=b.type===50?-b.spin:b.spin;a.spin=v;a.state.spinDir=v;a.state.spinT=Math.max(a.state.spinT||0,10);}
    }
    for(const g of G.entities){
      if(g.type!==14||g.dead) continue;
      for(const o of G.entities){
        if(o.type!==14||o===g||o.dead) continue;
        // 齒輪鄰接 slot2 精確 ±32 格（obj+0x8c/8e 差），非中心距離推定
        if((Math.abs(o.x-g.x)===32&&o.y===g.y)||(Math.abs(o.y-g.y)===32&&o.x===g.x)){
          if(g.spin&&!o.spin){o.spin=-g.spin;o.state.spinDir=-g.spin;o.state.spinT=10;}
        }
      }
      // 齒輪戳氣球
      if(g.spin) for(const o of G.entities)
        if(o.type===4&&!o.dead&&polysTouch(worldPoly(g),worldPoly(o))) popBalloon(o); // 原版polygon邊測試，非AABB
    }
  }
  for(const e of G.entities) if(e.spin) e.state.everSpin=true;
  for(const e of G.entities) if(!e.dead) advanceAnim(e); // 原版 slot1 每 tick 推進一幀（第六輪滾動線）
  // 風扇風力
  for(const f of G.entities){
    if(f.type!==24||!f.on||f.dead) continue;
    const dir=(f.flags&0x10)?-1:1;
    for(const o of G.entities){
      if(o.dead||!o.dyn) continue;
      const dx=center(o)[0]-center(f)[0], dy=Math.abs(center(o)[1]-center(f)[1]);
      if(Math.sign(dx)===dir&&Math.abs(dx)<256&&dy<24){ o.vx+=dir*(o.type===4?0.16:0.05); } // 風區x0..256證實，強度推定
    }
  }
  // 動物 AI：貓 slot1 172c:0c9f、老鼠 slot1 172c:34d0（常數證實，查詢範圍近似）
  for(const e of G.entities){
    if(e.dead) continue;
    if(e.type===42){ // 老鼠：平時不走；感測到貓才逃 5 tick，每 tick 3/4px 交替
      if(e.state.fleeT>0){
        e.state.fleeT--; e.state.fleeFrame=e.state.fleeFrame?0:1;
        const dir=e.state.fleeDir||1;
        if(dir>0)e.flags|=0x10; else e.flags&=~0x10;
        e.x+=dir*(e.state.fleeFrame?4:3); e.vx=0;
      }else if(e.state.grounded){
        let cat=null,bd=1e9;
        for(const o of G.entities)if(o.type===12&&!o.dead){
          const dx=center(o)[0]-center(e)[0];
          if(Math.abs(center(o)[1]-center(e)[1])<80&&Math.abs(dx)<bd){bd=Math.abs(dx);cat=o;}}
        if(cat&&bd<400){ // 原版最近貓 signed dx 門檻 0x190=400
          e.state.fleeDir=center(cat)[0]>center(e)[0]?-1:1;
          e.state.fleeT=5; e.state.fleeFrame=1;
          if(e.state.fleeDir>0)e.flags|=0x10; else e.flags&=~0x10;
          e.x+=e.state.fleeDir*3; e.vx=0;
        }else e.vx=0;
      }
    }
    if(e.type===12){ // 貓：動畫 state0 查詢前方魚缸/老鼠並撲跳32px；落下後 state1 計時撲跳
      if(e.state.catState==null){e.state.catState=0;e.state.catTimer=0;e.state.catAnim=0;}
      const dir=(e.flags&0x10)?1:-1;
      const pounce=()=>{
        const ox=e.x; e.x+=dir*32;
        const blocked=G.entities.some(o=>o!==e&&!o.dead&&!o.dyn&&!NO_POLY.has(o.type)&&overlap(e,o));
        if(blocked){e.x=ox;e.flags^=0x10;e.state.catState=0;}
        else e.state.catState=2;
        e.state.catTimer=0;
      };
      if(!e.state.grounded&&Math.abs(e.vy)>1.5&&e.state.catState<2){
        e.state.catTimer++;
        if(e.state.catTimer>4){e.state.catState=1;e.state.catTimer=0;}
      }else if(e.state.catState===1){
        e.state.catTimer++;
        if(e.state.catTimer>12&&e.state.grounded)pounce();
      }else if(e.state.grounded||Math.abs(e.vy)<1.2){
        e.vx=0; e.state.catAnim=((e.state.catAnim||0)+1)%10;
        if(e.state.catAnim===0){
          let acted=false;
          for(const o of G.entities){
            if(o.dead||acted)continue;
            const dx=(center(o)[0]-center(e)[0])*dir, dy=center(o)[1]-center(e)[1];
            if(o.type===42&&dx>0&&dx<56&&dy>0&&dy<40){ // 吃鼠範圍近似原版 dx+16/dy 門檻
              o.dead=true; sfx('mouse'); msg('莫特被貓吃掉了！'); acted=true;
            }else if(o.type===42&&dx>0&&dx<128&&Math.abs(dy)<48){pounce();acted=true;}
            else if(o.type===15&&dx>0&&dx<(o.state.broken?292:96)&&Math.abs(dy)<64){pounce();acted=true;}
          }
        }
      }
    }
  }
  // 動態積分（3 子步進防穿牆，推定）
  for(const e of G.entities){
    if(e.dead||!e.dyn) continue;
    e.vy+=accelOf(e);
    const maxv=((e.type===20||e.type===43)?0x3000:(0x2600-scalePressure(G.pressure)))/512; // type20/43例外證實
    e.vx=Math.max(-maxv,Math.min(maxv,e.vx));
    e.vy=Math.max(-maxv,Math.min(maxv,e.vy));
    e.state.groundedPrev=!!e.state.grounded;
    const x0=e.x;
    for(let sub=0;sub<3;sub++){ e.x+=e.vx/3; e.y+=e.vy/3; collide(e); }
    if(ROLL_ROTATE&&BALLS.has(e.type)) // 指定追加：θ += Δx/r（右滾順時針、左滾逆時針；空中亦依水平位移轉，推定）
      e.state.roll=(e.state.roll||0)+rollDelta(e.x-x0,Math.min(e.w,e.h)/2);
    if(e.y>H+60) e.state.below=true;
    if(e.y+e.h<0) e.state.above=true;
  }
  // 繩索約束：距離約束折線，連接點端點，質量加權投影迭代3次
  // 原版 0x72c7 有兩側長度預算/鬆弛轉移與質量門檻，精確迭代未全解，此為推導近似（明標）。
  // 繩長證實（0x7e45）：reset以初始端點八角距離重算兩側預算，檔案segLen被覆寫。
  const ropePath=(a,b)=>{ // 滑輪鏈路徑：rope端點經 pulley conn 圖連通（結構證實，長度模型推導）
    const adj=new Map();
    const addEdge=(x,y)=>{if(!adj.has(x))adj.set(x,[]);if(!adj.has(y))adj.set(y,[]);
      adj.get(x).push(y);adj.get(y).push(x);};
    for(const p of G.entities){ if(p.type!==7||p.dead)continue;
      for(const ci of p.conn)if(ci>=0)addEdge(p.id,ci); }
    const prev=new Map([[a.id,null]]),queue=[a.id];
    while(queue.length){const cur=queue.shift(); if(cur===b.id)break;
      for(const nx of adj.get(cur)||[])if(!prev.has(nx)){prev.set(nx,cur);queue.push(nx);}}
    if(!prev.has(b.id))return null;
    const ids=[];let cur=b.id;while(cur!=null){ids.unshift(cur);cur=prev.get(cur);}
    return ids.length>2?ids.map(id=>G.entities[id]):null;
  };
  for(let iter=0;iter<3;iter++){
    for(const r of G.entities){
      if(r.type!==10||r.dead) continue;
      const a=G.entities[r.conn[0]],b=G.entities[r.conn[1]];
      if(!a||!b||a.dead||b.dead) continue;
      const path=ropePath(a,b);
      if(path){
        const pts=path.map((node,i)=>connPoint(node,'rope',path[i+1]||path[i-1]));
        let total=0; for(let i=1;i<pts.length;i++)total+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
        if(!r.state.pathLen)r.state.pathLen=total;
        if(total>r.state.pathLen){
          if(iter===0){ropeSlot5(a,b);ropeSlot5(b,a);} // 滑輪鏈端點 slot5（方向以端點錨近似，推導明標）
          const excess=total-r.state.pathLen;
          const u1=[pts[1][0]-pts[0][0],pts[1][1]-pts[0][1]],l1=Math.hypot(u1[0],u1[1])||1;u1[0]/=l1;u1[1]/=l1;
          const u2=[pts[pts.length-1][0]-pts[pts.length-2][0],pts[pts.length-1][1]-pts[pts.length-2][1]],l2=Math.hypot(u2[0],u2[1])||1;u2[0]/=l2;u2[1]/=l2;
          const wa=a.dyn?1/massOf(a):0,wb=b.dyn?1/massOf(b):0,ws=wa+wb;
          if(ws>0){
            a.x+=u1[0]*excess*wa/ws;a.y+=u1[1]*excess*wa/ws;
            b.x-=u2[0]*excess*wb/ws;b.y-=u2[1]*excess*wb/ws;
            const va=a.vx*u1[0]+a.vy*u1[1];if(a.dyn&&va<0){a.vx-=va*u1[0];a.vy-=va*u1[1];}
            const vb=b.vx*u2[0]+b.vy*u2[1];if(b.dyn&&vb>0){b.vx-=vb*u2[0];b.vy-=vb*u2[1];}
          }
        }
        continue;
      }
      const pa=connPoint(a,'rope',b),pb=connPoint(b,'rope',a);
      const dx=pb[0]-pa[0],dy=pb[1]-pa[1],d=Math.hypot(dx,dy);
      if(!r.state.len){const adx=Math.abs(dx),ady=Math.abs(dy);r.state.len=Math.max(adx,ady)+(Math.min(adx,ady)>>2)+(Math.min(adx,ady)>>3);} // 證實0x7e45:reset以八角距離重算，檔案segLen被覆寫
      if(d>r.state.len&&d>0){
        if(iter===0){ropeSlot5(a,b);ropeSlot5(b,a);} // slot5 衝量（證實，見 ropeSlot5）
        const excess=d-r.state.len,ux=dx/d,uy=dy/d;
        const wa=a.dyn?1/massOf(a):0,wb=b.dyn?1/massOf(b):0,ws=wa+wb;
        if(ws>0){
          a.x+=ux*excess*wa/ws; a.y+=uy*excess*wa/ws;
          b.x-=ux*excess*wb/ws; b.y-=uy*excess*wb/ws;
          // 去除沿繩向外速度分量（推導，避免投影後持續拉伸）
          const va=a.vx*ux+a.vy*uy; if(a.dyn&&va<0){a.vx-=va*ux;a.vy-=va*uy;}
          const vb=b.vx*ux+b.vy*uy; if(b.dyn&&vb>0){b.vx-=vb*ux;b.vy-=vb*uy;}
        }
      }
    }
  }
  G.bullets=G.bullets.filter(b=>!b.dead); // 子彈為entity，碰撞在collideBullet
  for(const f of G.fx)f.t++;
  G.fx=G.fx.filter(f=>f.t<30);
  // 水桶放下判定 / 籠子困住判定
  for(const e of G.entities){
    if(e.type===17&&e.y>e.homeY+24)e.state.lowered=true;
    if(e.type===11){
      for(const o of G.entities) if((o.type===12||o.type===42)&&!o.dead&&overlap(e,o)&&e.y<o.y+10){
        e.state.trapped=true; o.state.trapped=true; }
    }
  }
  if(!G.freeform&&!G.won&&evalGoal()) winLevel(); // 原版無tick>30門檻（第四輪稽核）
  updateLoops();
}
function entsOf(type){ return G.entities.filter(e=>e.type===type&&(e.sec!==2||e.placed)); } // P21 納入放置件
/* goal 字面條件評估（64 支函式反組譯，資料/goal_rules.json）。
   state 值對映為推導；y_eq/x_eq 以 ±4px 容差（物理推定下字面精確值難命中，明標偏離）。 */
function stateVal(e){
  switch(e.type){
    case 15: return e.state.broken?11:0;
    case 27: return e.state.fired?6:0;
    case 18: return e.state.fired?11:0;
    case 45: return e.state.lit?1:0;
    case 13: return e.state.sprung?18:0;
    case 35: return e.state.punched?9:0;
    case 31: return e.state.ride?1+(G.tick>>3)%4:0;
    case 14: return e.spin?(G.tick>>2)%4:0;
    case 29: return e.on?1:0;
    case 22: return e.dead?2:0;
    case 12: return e.state.catState||0; // P14整合修正：hit為永久latch只供never_latched，stateVal回暫態catState（L78 state_eq0）
    case 4: return e.dead?1:0;
    default: return e.state.state||0;
  }
}
function inBucket(e){
  return G.entities.some(b=>b.type===17&&!b.dead&&
    center(e)[0]>b.x&&center(e)[0]<b.x+b.w&&center(e)[1]>b.y&&center(e)[1]<b.y+b.h+8);
}
/* placed件依表A flags 0x4000決定fixed/moving區段，只認其一（第四輪稽核） */
const FIXED_PLACED=new Set([1,2,3,5,6,7,8,10,13,14,15,16,18,21,23,24,25,26,27,29,30,31,34,35,37,38,39,40,46,47,48,50,56]);
function scopeEnts(c){
  let list=G.entities.filter(e=>e.type===c.part_type);
  const inFixed=e=>e.placed?FIXED_PLACED.has(e.type):e.sec===0;
  const inMoving=e=>e.placed?!FIXED_PLACED.has(e.type):e.sec===1;
  if(c.scope==='fixed')list=list.filter(inFixed);
  else if(c.scope==='moving')list=list.filter(inMoving);
  else if(c.scope==='fixed+moving')list=list.filter(e=>inFixed(e)||inMoving(e));
  if(c.filter_flags1_all)list=list.filter(e=>!e.placed); // 初始零件
  if(c.filter_home_x_gt!=null)list=list.filter(e=>e.homeX>c.filter_home_x_gt);
  return list;
}
function condMatch(e,c){
  const TOL=4; // 僅eq類保留±4偏離明標（HTML物理非原版定點，停穩關卡需容差）；原版證實無容差
  if(c.x_gt!=null&&!(e.x>(c.x_gt==='home_x'?e.homeX:c.x_gt)))return false;
  if(c.x_lt!=null&&!(e.x<c.x_lt))return false;
  if(c.x_gte!=null&&!(e.x>=c.x_gte))return false; // 證實原版無容差；不等式字面值
  if(c.x_lte!=null&&!(e.x<=c.x_lte))return false;
  if(c.x_eq!=null&&typeof c.x_eq==='number'&&Math.abs(e.x-c.x_eq)>TOL)return false;
  if(typeof c.x_eq==='string'&&!(e.state.prev2x!=null&&Math.abs(e.x-e.state.prev2x)<=0.5))return false; // 兩幀前x相等（容差推導）
  if(typeof c.y_eq==='string'&&!(e.state.prev2y!=null&&Math.abs(e.y-e.state.prev2y)<=0.5))return false;
  if(c.y_gt!=null&&!(e.y>c.y_gt))return false;
  if(c.y_lt!=null&&!(e.y<c.y_lt))return false;
  if(c.y_gte!=null&&!(e.y>=c.y_gte))return false;
  if(c.y_lte!=null&&!(e.y<=c.y_lte))return false;
  if(c.y_eq!=null&&typeof c.y_eq==='number'&&Math.abs(e.y-c.y_eq)>TOL)return false;
  if(c.y_eq_in&&!c.y_eq_in.some(v=>Math.abs(e.y-v)<=TOL))return false;
  if(c.prev_y_eq_y&&Math.abs(e.vy)>0.6)return false;
  if(c.home_y_gt!=null&&!(e.homeY>c.home_y_gt))return false;
  if(c.y_minus_home_y_eq!=null&&Math.abs((e.y-e.homeY)-c.y_minus_home_y_eq)>TOL)return false;
  if(c.home_x_eq!=null&&e.homeX!==c.home_x_eq)return false;
  if(c.y_plus_8_lt!=null&&!(e.y+8<e.homeY))return false;
  if(c.flags2_all!=null&&!(e.dead))return false; // 0x2000=停用/已爆/已破
  if(c.flags3_all!=null&&!inBucket(e))return false;
  const st=stateVal(e);
  if(c.state_eq!=null&&st!==c.state_eq)return false;
  if(c.state_ne!=null&&typeof c.state_ne==='number'&&st===c.state_ne)return false;
  if(c.state_ne!=null&&typeof c.state_ne==='string'&&!e.spin)return false; // 齒輪 state 變化
  if(c.state_gte!=null&&!(st>=c.state_gte))return false;
  if(c.state_lte!=null&&!(st<=c.state_lte))return false;
  if(c.state_lt!=null&&!(st<c.state_lt))return false;
  if(c.state_not_in&&c.state_not_in.includes(st))return false;
  if(c.field_0x12_nonzero&&!(e.spin||e.on||e.state.powered))return false; // obj+12 drive：風扇供電on亦非零（L11證據）
  return true;
}
let goalCounter=0, goalLatch={};
function evalGoal(){
  const gr=D.goal_rules[G.n]; if(!gr)return false;
  const conds=gr.conditions;
  let counterCond=null, baseOk=true;
  for(const c of conds){
    if(c.kind==='counter'||c.kind==='frame_counter'){counterCond=c;continue;}
    let ok=true;
    if(c.kind==='all'||c.kind==='exists_and_all'){
      const list=scopeEnts(c);
      ok=list.every(e=>condMatch(e,c)); // 原版字面空真
      if(c.kind==='exists_and_all')ok=list.length>0&&ok;
    } else if(c.kind==='any'||c.kind==='exists'){
      ok=scopeEnts(c).some(e=>condMatch(e,c));
    } else if(c.kind==='exists_each'){
      const list=scopeEnts(c);
      ok=c.y_eq_in.every(v=>list.some(e=>Math.abs(e.y-v)<=1)); // 原版y相等無容差；±1為float停穩偏離明標（±4會使L28 tick4誤勝）
    } else if(c.kind==='first_of_type'||c.kind==='first_in_list'){
      const list=c.part_type!=null?scopeEnts(c):G.entities.filter(e=>e.sec===1);
      ok=list.length>0&&condMatch(list[0],c);
    } else if(c.kind==='last_of_type'){
      const list=scopeEnts(c); const e=list[list.length-1];
      ok=!!e&&condMatch(e,c);
      if(c.save_x)goalLatch[c.save_x]=e?e.x:null;
    } else if(c.kind==='compare'){
      ok=goalLatch.cage_x!=null&&goalLatch.mouse_x!=null&&
         goalLatch.cage_x<goalLatch.mouse_x&&goalLatch.mouse_x<goalLatch.cage_x+50;
    } else if(c.kind==='count'){ // 第十輪C線計總數且全體符合
      const all=scopeEnts(c);
      ok=all.every(e=>condMatch(e,c));
      if(c.count_eq!=null)ok=ok&&all.length===c.count_eq;
      if(c.count_lt!=null)ok=ok&&all.length<c.count_lt;
    } else if(c.kind==='none'){
      const it=G.bin.find(i=>i.type===c.part_type);
      ok=!it||it.count<=0;
    } else if(c.kind==='never_latched'){
      if(scopeEnts(c).some(e=>stateVal(e)!==0||e.state.hit))goalLatch.never=true; // P14 hit latch
      ok=!goalLatch.never;
    } else if(c.kind==='all_latched_once'){
      const list=scopeEnts(c);
      list.forEach(e=>{if(e.spin)goalLatch['wheel'+e.id]=true;}); // P20 以entity id latch防串位
      ok=list.length>0&&list.every(e=>goalLatch['wheel'+e.id]);
    } else if(c.kind==='geometry_last_of_each'){
      const balls=entsOf(c.ball_type),buckets=entsOf(c.bucket_type);
      const ball=balls[balls.length-1],bucket=buckets[buckets.length-1];
      ok=!!ball&&!!bucket&&inBucket(ball);
    } else ok=false;
    if(!ok)baseOk=false;
  }
  if(!counterCond)return baseOk;
  if(counterCond.kind==='frame_counter')
    return baseOk&&G.tick>=(counterCond.sim_frames_gte||0);
  if(counterCond.anim_counter_gte!=null)
    return baseOk&&G.tick>=counterCond.anim_counter_gte;
  const mode=counterCond.mode||'';
  if(baseOk)goalCounter++;
  else if(mode.includes('else_reset'))goalCounter=0;
  if(mode.includes('win_if_counter_gt_4'))return goalCounter>4;
  if(mode.includes('win_if_counter_gt_12'))return goalCounter>12; // 猴子 bug 分支不照抄，明標
  return baseOk;
}
/* score code產生（0x2809證實）：- + 5位hex score + base34 check，0→Z、O→Y */
function scoreCode(sc,pw){
  const hex=(sc+0x100000).toString(16);
  let code='-'+hex.slice(1);
  const check=sc*(pw.charCodeAt(0)+pw.charCodeAt(1)+pw.charCodeAt(2));
  code+=check.toString(34);
  return (pw+code.replace(/0/g,'Z').replace(/o/g,'Y')).toUpperCase();
}
/* score code驗證（0x2900證實）：無'-'回0、無效回-1、有效回score */
function verifyScoreCode(input,pw){
  const dash=input.indexOf('-'); if(dash<0)return 0;
  const code=input.slice(dash+1).replace(/Z/g,'0').replace(/Y/g,'O');
  const sc=parseInt(code.slice(0,5),16), check=parseInt(code.slice(5),34);
  if(!isFinite(sc)||!isFinite(check))return -1;
  return check===sc*(pw.charCodeAt(0)+pw.charCodeAt(1)+pw.charCodeAt(2))?sc:-1;
}
function winLevel(){
  G.won=true; G.mode='edit'; updateLoops();
  const gained=Math.max(0,Math.round(G.bonus));
  const wasHighest=G.n>Math.max(0,...solved); // 新密碼僅刷新最高關時顯示（0x15990）
  score+=gained; solved.add(G.n);
  try{localStorage.setItem('tim_solved',JSON.stringify([...solved]));
      localStorage.setItem('tim_score',String(score));}catch(e){}
  updateHUD(); sfx('whew');
  const pw = G.n<87 ? D.passwords[G.n-1] : null;
  const lines=[{y:156,text:'獎勵總分：'+gained}];
  if(pw&&wasHighest){lines.push({y:196,text:'新密碼'});lines.push({y:216,text:scoreCode(score,pw)});
    UI.lastPw=scoreCode(score,pw);}
  else if(!pw){lines.push({y:196,text:'哇！！太神奇了！！'});lines.push({y:216,text:'你已解完所有關卡！！'});}
  UI.dialog={kind:'completed',x:176,y:112,w:224,h:136,title:'第 '+G.n+' 關完成！',lines,buttons:[]};
  draw();
}
/* ---------- 操作 ---------- */
function canvasPos(ev){
  const r=canvas.getBoundingClientRect();
  return [(ev.clientX-r.left)/r.width*640,(ev.clientY-r.top)/r.height*viewH()];
}
function entityAt(x,y){
  const list=[...G.entities].reverse();
  for(const e of list){
    if(e.dead||e.type===8||e.type===10) continue;
    const ext=partExtent(e,false); // 第七輪:框外可見部分(驚喜盒頭等)可點選;chain火光不計
    if(x>=e.x+ext[0]&&x<=e.x+ext[2]&&y>=e.y+ext[1]&&y<=e.y+ext[3]) return e;
  }
  return null;
}
function hotspotAt(x,y){
  const hs=[...(UI.hotspots||[])].reverse();
  return hs.find(h=>x>=h.x&&x<h.x+h.w&&y>=h.y&&y<h.y+h.h)||null;
}
let drag=null,simPress=null;
function placeFromBin(type,gx,gy){
  const it=G.bin.find(i=>i.type===type); if(!it||it.count<=0)return null;
  const [tplRec,tplIdx]=nextTplIdx(it); const rec=[...tplRec]; const def=PART[type];
  rec[1]=Math.round(gx-(rec[3]||def.w)/2); rec[2]=Math.round(gy-(rec[4]||def.h)/2);
  if(!rec[3])rec[3]=def.w; if(!rec[4])rec[4]=def.h;
  const ne=makeEntity(rec,G.entities.length);
  if(ne.x<-8||ne.y<-8||ne.x+ne.w>568||ne.y+ne.h>360)return null;
  if(G.entities.some(o=>!o.dead&&o.type!==8&&o.type!==10&&overlap(ne,o)))return null;
  ne.placed=true; ne.locked=false; ne.dyn=DYNAMIC.has(ne.type); ne.tplIdx=tplIdx; ne.conn=[-1,-1]; ne.plug=-1; // 第十輪C線清模板殘留
  if(tplIdx>=0&&it.usedTpl)it.usedTpl.add(tplIdx);
  G.entities.push(ne); it.count--; G.sel=ne;
  return ne;
}
const BELT_OK=new Set([3,5,6,13,14,24,26,31,38,40,50]); // ROTATORS證實集+初始皮帶端點13/26+解法所需24(推導擴充明標)
const ROPE_OK=new Set([3,4,7,11,17,22,23,27,29,31,36]); // flags2 0x0004十型+36火箭(L45解法證據，推導擴充明標)
function connectParts(type,a,b){
  if(!a||!b||a===b)return false;
  if(type===8&&(!BELT_OK.has(a.type)||!BELT_OK.has(b.type)))return false;
  if(type===10&&(!ROPE_OK.has(a.type)&&a.type!==7||!ROPE_OK.has(b.type)&&b.type!==7))return false;
  if(G.entities.some(e=>!e.dead&&e.type===type&&((e.conn[0]===a.id&&e.conn[1]===b.id)||(e.conn[0]===b.id&&e.conn[1]===a.id))))return false;
  const it=G.bin.find(i=>i.type===type); if(!it||it.count<=0)return false;
  const ne=makeEntity([type,-1,-1,0,0,0,0,a.id,b.id,-1,0,0,0,0,0,2],G.entities.length);
  ne.placed=true; ne.locked=false; ne.tplIdx=claimTpl(it)[1]; G.entities.push(ne); it.count--;
  return true;
}
function openDialog(d){UI.dialog=d;draw();}
function confirmDialog(title,text,yesId,yesLabel,noId){
  openDialog({kind:'confirm',x:176,y:112,w:224,h:136,title,text,
    buttons:[{id:yesId,label:yesLabel||'是'},{id:noId||'dlgClose',label:'否'}]});
}
function msgDialog(title,text,btnId,btnLabel){
  openDialog({kind:'msg',x:176,y:112,w:224,h:136,title,text,center:true,
    buttons:[{id:btnId||'dlgBackCP',label:btnLabel||'繼續'}]});
}
function selectScreen(){
  UI.selectN=G&&G.n?G.n:1; UI.selectPage=Math.floor((UI.selectN-1)/21);
  UI.input=''; UI.inputMode='password';
  openDialog({kind:'select',x:32,y:32,w:512,h:312,title:'選擇關卡',buttons:[]});
}
function fileDialog(kind){
  let names=[];
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);
    if(k&&k.startsWith('tim_machine_'))names.push(k.slice(12));}}catch(e){}
  UI.input='';UI.inputMode='file';UI.fileScroll=0;
  openDialog({kind,x:48,y:49,w:224,h:280,title:kind==='save'?'儲存機器':'讀取機器',names,
    buttons:[{id:kind==='save'?'fileSave':'fileLoad',label:kind==='save'?'儲存':'讀取'},
             {id:'dlgClose',label:'取消'}]});
}
function handleHotspot(id,x,y){
  unlockAudio();
  if(id==='startMachine'){ if(!UI.dialog&&G.mode==='edit'&&!drag)startSim(); return; }
  if(id==='binUp'){const n=binItems().length;UI.binScroll=n?((UI.binScroll-5)%n+n)%n:0;draw();return;}
  if(id==='binDown'){const n=binItems().length;UI.binScroll=n?(UI.binScroll+5)%n:0;draw();return;}
  if(id.startsWith('bin:')){
    const type=+id.slice(4); if(G.mode!=='edit'||UI.dialog)return;
    const it=G.bin.find(i=>i.type===type); if(!it||it.count<=0)return;
    G.selBin=type;G.sel=null;G.connectFirst=null;
    if(type!==8&&type!==10){
      const rec=[...nextTpl(it)];const def=PART[type];
      const ghost=makeEntity(rec,-1);ghost.w=rec[3]||def.w;ghost.h=rec[4]||def.h;
      ghost.x=x-OX-ghost.w/2;ghost.y=y-OY-ghost.h/2;
      drag={binType:type,ghost,moved:false};
    }
    draw();return;
  }
  switch(id){
    case 'cpClose': UI.dialog=null;break;
    case 'cpPlay': UI.dialog=null;break; // 證實：播放三角=離開CP回編輯，非開始模擬
    case 'cpVolUp': UI.volume=Math.min(6,UI.volume+1);audioOn=musicOn=UI.volume>0;
      try{localStorage.setItem('tim_volume',String(UI.volume));}catch(e){}
      if(musicEl){musicEl.volume=[0,3,5,8,10,13,15][UI.volume]/15;if(audioUnlocked&&musicEl.paused)musicEl.play().catch(()=>{});}updateLoops();break; // P9 音量0調高恢復音樂
    case 'cpVolDown': UI.volume=Math.max(0,UI.volume-1);audioOn=musicOn=UI.volume>0;
      try{localStorage.setItem('tim_volume',String(UI.volume));}catch(e){}
      if(musicEl){musicEl.volume=[0,3,5,8,10,13,15][UI.volume]/15;if(UI.volume===0)musicEl.pause();else if(audioUnlocked)musicEl.play().catch(()=>{});}updateLoops();break;
    case 'cpRestart': confirmDialog('重新開始這一關','確定要清除所有放置的零件並重開這一關嗎？','resetYes','確定重開');return;
    case 'cpQuit': confirmDialog('離開遊戲','確定要離開遊戲嗎？','quitYes','離開');return;
    case 'cpSelect': if(G.freeform){confirmDialog('離開自由模式','確定要離開自由模式嗎？','leaveFreeSelect','離開');return;} selectScreen();return;
    case 'cpFree': confirmDialog('自由模式','確定要進入自由模式嗎？','freeYes','進入自由模式');return;
    case 'cpSave': fileDialog('save');return;
    case 'cpLoad': fileDialog('load');return;
    case 'leaveFreeSelect': selectScreen();return;
    case 'cpGravity': case 'cpPressure': {
      if(!G.freeform){openDialog({kind:'msg',x:176,y:112,w:224,h:136,
        title:id==='cpGravity'?'不能改變重力':'不能改變氣壓',
        text:id==='cpGravity'?'關卡模式不能改變重力，只有自由模式可以。':'關卡模式不能改變氣壓，只有自由模式可以。',
        center:true,buttons:[{id:'dlgBackCP',label:'繼續'}]});return;}
      if(id==='cpGravity')G.gravity=Math.max(0,Math.min(512,Math.trunc((x-67)*512/160)));
      else G.pressure=Math.max(0,Math.min(128,Math.trunc((x-67)*128/160)));
      break;}
    case 'dlgClose': UI.dialog=G&&G.n>=0&&UI.screen==='game'?{kind:'cp'}:null;break;
    case 'dlgBackCP': UI.dialog={kind:'cp'};break;
    case 'resetYes': loadLevel(G.n,G.freeform);return;
    case 'quitYes': UI.dialog=null;UI.screen='quit';if(musicEl)musicEl.pause();updateLoops();resize();draw();return;
    case 'freeYes': loadLevel(0,true);UI.dialog={kind:'cp'};draw();return;
    case 'leaveFree': confirmDialog('離開自由模式','確定要離開自由模式嗎？','quitYes','離開');return;
    case 'winChoice': openDialog({kind:'confirm',x:176,y:112,w:224,h:136,
      title:G.n>=87?'全部解完':'重播解法',text:'要前進到下一關，還是重播這一關？',
      buttons:[{id:'winReplay',label:'重播'},{id:G.n>=87?'winFree':'winNext',label:'前進'}]});return; // REPLAY左/ADVANCE右證實
    case 'winNext': loadLevel(Math.min(87,G.n+1));return;
    case 'winReplay': loadLevel(G.n);return;
    case 'winSelect': selectScreen();return;
    case 'winFree': loadLevel(0,true);return;
    case 'selPageUp': UI.selectPage=Math.max(0,(UI.selectPage||0)-1);break;
    case 'selPageDown': UI.selectPage=Math.min(4,(UI.selectPage||0)+1);break;
    case 'selPrev': UI.selectN=UI.selectN<=1?87:UI.selectN-1;break;
    case 'selNext': UI.selectN=UI.selectN>=87?1:UI.selectN+1;break;
    case 'selGo': if(UI.selectN===1||solved.has(UI.selectN-1)||solved.has(UI.selectN))loadLevel(UI.selectN);return; // P27 解鎖檢查
    case 'pwField': UI.inputMode='password';break;
    case 'selPassword': {
      const raw=(UI.input||'').trim().toUpperCase();
      const v=raw.split('-')[0];
      const i=D.passwords.findIndex(p=>p.toUpperCase()===v);
      if(i<0||i>=86){msgDialog('密碼錯誤','那不是有效的密碼。','pwBadTitle');return;}
      const target=i+2, verified=verifyScoreCode(raw,D.passwords[i]);
      UI.lastPw=raw;
      for(let n=1;n<target;n++)solved.add(n);
      try{localStorage.setItem('tim_solved',JSON.stringify([...solved]));}catch(e){}
      if(verified<0){score=0;UI.pendingLevel=target;
        try{localStorage.setItem('tim_score','0');}catch(e){}
        msgDialog('分數碼無效','該分數碼無效，你的分數將歸零。','pwInvalidGo');return;}
      score=verified; // 無'-'純密碼原版驗證回0，顯示分歸零（證實語意）
      try{localStorage.setItem('tim_score',String(score));}catch(e){}
      loadLevel(target);return;}
    case 'pwInvalidGo': loadLevel(UI.pendingLevel||1);return;
    case 'selSave': fileDialog('save');return;
    case 'selLoad': fileDialog('load');return;
    case 'fileField': UI.inputMode='file';break;
    case 'filePath': break; // 原版路徑熱區；HTML localStorage 媒介差異，只保留熱區不自創路徑編輯
    case 'fileUp': UI.fileScroll=Math.max(0,(UI.fileScroll||0)-12);break;
    case 'fileDown': UI.fileScroll=(UI.fileScroll||0)+12;break;
    case 'overwriteYes': TIM.save(UI.pendingSave,true);return;
    case 'overwriteNo': fileDialog('save');return;
    case 'fileErrBack': fileDialog(UI.fileKind||'load');return;
    case 'fileSave': TIM.save(UI.input.trim()||('第'+G.n+'關'));return;
    case 'fileLoad': TIM.load(UI.input.trim()||('第'+G.n+'關'));return;
    default:
      if(id.startsWith('selRow:')){
        const n=+id.slice(7);
        if(n===1||solved.has(n-1)||solved.has(n)){UI.selectN=n;}
        else openDialog({kind:'msg',x:176,y:112,w:224,h:136,title:'需要密碼',
          text:'這一關尚未解鎖，請輸入密碼。',buttons:[{id:'selBack',label:'繼續'}]});
        break;}
      if(id==='pwBadTitle'){titleScreen();return;} // 第十輪A線錯誤密碼回標題
      if(id==='selBack'){selectScreen();return;}
      if(id.startsWith('file:')){UI.input=id.slice(5);break;}
  }
  draw();
}
canvas.addEventListener('pointerdown',ev=>{
  try{canvas.setPointerCapture(ev.pointerId);}catch(e){}
  unlockAudio();
  // 追加：直接點原版畫面為輔助操作，同步虛擬游標（下方 canvasPos），並解除拖曳鎖定旗標
  if(ev.isTrusted&&TOUCH&&TOUCH.lock){TOUCH.lock=false;updateTouchStatus();}
  const [x,y]=canvasPos(ev);UI.pointer=[x,y];
  if(UI.screen==='sierra'){UI.screen='title';titleScreen(true);return;}
  if(UI.screen==='quit'){titleScreen();return;} // HTML追加：點按回標題（原版為DOS文字模式結束）
  if(UI.screen==='title'||UI.screen==='credits'){loadLevel(1);return;}
  if(!G)return;
  const hs=hotspotAt(x,y);
  if(UI.dialog){
    if(hs&&ev.button===0){UI.pressed=hs.id;handleHotspot(hs.id,x,y);} // P11 右鍵不啟動熱區
    return;
  }
  if(hs&&ev.button===0&&(hs.id.startsWith('bin:')||hs.id==='binUp'||hs.id==='binDown'||hs.id==='startMachine')){
    UI.pressed=hs.id;handleHotspot(hs.id,x,y);return;
  }
  if(G.mode==='run'){if(ev.button===0||ev.button===2)simPress={button:ev.button,x,y};return;} // sim任意左鍵放開停止/右鍵放開停止開CP（證實）
  if(G.mode!=='edit'||ev.button!==0)return; // P11 右鍵不放置/連接（右鍵開CP走contextmenu）
  const gx=x-OX,gy=y-OY;
  if(gx<0||gy<0||gx>560||gy>344)return;
  if(G.selBin===8||G.selBin===10){
    const e=entityAt(gx,gy);if(!e)return;
    if(!G.connectFirst){G.connectFirst=e;draw();return;}
    if(e===G.connectFirst){G.connectFirst=null;} // P16 點同一顆清除
    else if(connectParts(G.selBin,G.connectFirst,e)){
      const it=G.bin.find(i=>i.type===G.selBin);
      G.connectFirst=null;if(it.count<=0)G.selBin=null;
    }else G.connectFirst=e; // P16 連接失敗改選新點為第一顆
    draw();return;
  }
  if(G.selBin!=null){
    if(placeFromBin(G.selBin,gx,gy)){const it=G.bin.find(i=>i.type===G.selBin);
      if(it.count<=0)G.selBin=null;}
    draw();return;
  }
  const zone=editCursorState(gx,gy); // 第十輪A線原版游標區即操作區
  if(zone===3||zone===4||zone===5||zone===6||zone===7){
    let near=null;
    for(const en of [...G.entities].reverse()){
      if(en.dead||en.type===8||en.type===10||en.locked)continue;
      if(gx>=en.x-11&&gx<=en.x+en.w+11&&gy>=en.y-11&&gy<=en.y+en.h+11){near=en;break;}
    }
    if(near){
      G.sel=near;
      if(zone===4||zone===5){flipSel();draw();return;}
      if(zone===3){deleteSel();draw();return;}
      drag={e:near,dx:gx-near.x,dy:gy-near.y,sx:near.x,sy:near.y,moved:false,
        stretch:{edgeL:zone===6&&gx<near.x,edgeR:zone===6&&gx>near.x+near.w,
                 edgeT:zone===7&&gy<near.y,edgeB:zone===7&&gy>near.y+near.h}};
      draw();return;
    }
  }
  const e=entityAt(gx,gy);
  if(e){
    G.sel=e;
    if(ev.button===2)return;
    if(!e.locked){
      const edgeR=Math.abs(gx-(e.x+e.w))<8,edgeB=Math.abs(gy-(e.y+e.h))<8;
      drag={e,dx:gx-e.x,dy:gy-e.y,sx:e.x,sy:e.y,moved:false,stretch:STRETCH.has(e.type)&&(edgeR||edgeB)?{edgeR,edgeB}:null}; // P17 存原位
    }
  }else G.sel=null;
  draw();
});
canvas.addEventListener('pointermove',ev=>{
  if(!(ev.buttons&1)){UI.pressed=null;drag=null;}
  const [x,y]=canvasPos(ev);UI.pointer=[x,y];
  const hs=hotspotAt(x,y);UI.hoverBtn=hs?hs.id:null;
  // CP 滑桿拖曳（第五輪）：左鍵按住在 cpGravity/cpPressure 上移動即時更新，桌機/觸控板同受益
  if((UI.pressed==='cpGravity'||UI.pressed==='cpPressure')&&UI.dialog&&UI.dialog.kind==='cp'&&G&&G.freeform){
    if(UI.pressed==='cpGravity')G.gravity=Math.max(0,Math.min(512,Math.trunc((x-67)*512/160)));
    else G.pressure=Math.max(0,Math.min(128,Math.trunc((x-67)*128/160)));
  }
  if(drag&&G&&G.mode==='edit'){
    const gx=x-OX,gy=y-OY;
    if(drag.ghost){drag.ghost.x=gx-drag.ghost.w/2;drag.ghost.y=gy-drag.ghost.h/2;drag.moved=true;}
    else if(drag.stretch){
      if(drag.stretch.edgeR)stretch(Math.round(gx-drag.e.x)-drag.e.w,0);
      if(drag.stretch.edgeB)stretch(0,Math.round(gy-drag.e.y)-drag.e.h);
      if(drag.stretch.edgeL){const ow=drag.e.w;stretch(drag.e.x-Math.round(gx),0);drag.e.x+=ow-drag.e.w;}
      if(drag.stretch.edgeT){const oh=drag.e.h;stretch(0,drag.e.y-Math.round(gy));drag.e.y+=oh-drag.e.h;}
      drag.moved=true;
    }else if(drag.e){
      drag.e.x=Math.max(-8,Math.min(568-drag.e.w,Math.round(gx-drag.dx))); // P17 clamp含尺寸
      drag.e.y=Math.max(-8,Math.min(360-drag.e.h,Math.round(gy-drag.dy)));
      drag.moved=true;
    }
  }
  draw();
});
canvas.addEventListener('pointerup',ev=>{
  const [x,y]=canvasPos(ev);UI.pointer=[x,y];UI.pressed=null;
  if(G&&G.mode==='run'&&simPress&&!UI.dialog){
    const b=simPress.button;simPress=null;stopSim();
    if(b===2){UI.dialog={kind:'cp'};draw();}
    return;
  }
  simPress=null;
  if(drag&&drag.ghost){
    const gx=x-OX,gy=y-OY;
    if(gx>=0&&gy>=0&&gx<=560&&gy<=344&&placeFromBin(drag.binType,gx,gy)){
      const it=G.bin.find(i=>i.type===drag.binType);if(it.count<=0)G.selBin=null;
    }
  }else if(drag&&drag.e){
    if(x>=576&&y<368){G.sel=drag.e;deleteSel();}
    else if(drag.moved&&!drag.stretch&&G.entities.some(o=>o!==drag.e&&!o.dead&&o.type!==8&&o.type!==10&&overlap(drag.e,o))){
      drag.e.x=drag.sx;drag.e.y=drag.sy; // P17 重疊還原原位
    }
    else if(!drag.moved&&drag.e.type===21){drag.e.on=!drag.e.on;sfx('switch');}
  }
  drag=null;draw();
});
canvas.addEventListener('pointercancel',()=>{drag=null;simPress=null;UI.pressed=null;draw();});
canvas.addEventListener('contextmenu',ev=>{ev.preventDefault();
  if(UI.screen==='game'&&G&&!UI.dialog){
    if(G.mode==='run'){simPress=null;stopSim();UI.dialog={kind:'cp'};draw();}
    else if(G.mode==='edit'){UI.dialog={kind:'cp'};draw();}
  }}); // 證實：編輯中右鍵開CP；sim右鍵停止並開CP
canvas.addEventListener('wheel',ev=>{
  if(!G||UI.dialog||G.mode!=='edit')return;
  const [x]=canvasPos(ev);
  if(x>=576){ev.preventDefault();UI.binScroll+=ev.deltaY>0?1:-1;draw();}
},{passive:false});
document.addEventListener('keydown',ev=>{
  if((UI.screen==='title'||UI.screen==='credits')&&(ev.code==='Space'||ev.key==='Enter'||ev.code==='Numpad5'||ev.key==='Insert'||ev.key==='Escape')){
    ev.preventDefault();loadLevel(1);return;}
  if(UI.inputMode&&UI.dialog&&(UI.dialog.kind==='select'||UI.dialog.kind==='save'||UI.dialog.kind==='load')){
    if(ev.key==='Delete'||ev.key.startsWith('Arrow')){ev.preventDefault();return;} // P10 輸入框Delete不穿透刪零件
    if(ev.key==='Backspace'){UI.input=UI.input.slice(0,-1);ev.preventDefault();draw();return;}
    if(ev.key==='Enter'){
      if(UI.dialog.kind==='select')handleHotspot('selPassword',0,0);
      else handleHotspot(UI.dialog.kind==='save'?'fileSave':'fileLoad',0,0);
      return;}
    if(ev.key.length===1){UI.input=(UI.input+ev.key.toUpperCase()).slice(0,UI.dialog.kind==='select'?25:24);draw();return;}
  }
  if(!G)return;
  if((ev.code==='Space'||ev.key==='Enter'||ev.code==='Numpad5'||ev.key==='Insert')&&UI.screen==='game'){ev.preventDefault(); // P13
    if(G.mode==='run'&&!UI.dialog)stopSim(); // Space/Enter等效左鍵停止（證實）
    else if(G.mode==='edit'&&!UI.dialog)startSim(); // 編輯啟動為HTML快捷追加
    draw();return;}
  if(ev.key==='Escape'){
    if(UI.dialog)return; // P12 Escape不關勝利/選關/存讀框
    if(G.mode==='run'){stopSim();UI.dialog={kind:'cp'};}
    else UI.dialog={kind:'cp'};
    draw();return;}
  if(G.mode!=='edit'||UI.dialog)return; // P10 模擬中不可編輯
  if(ev.key==='f'||ev.key==='F')flipSel();
  if((ev.key==='Delete'||ev.key==='Backspace')&&G.sel&&!G.sel.locked)deleteSel();
});
function flipSel(){ if(!G||G.mode!=='edit'||UI.dialog)return; // P10
  // slot3表證實：水平18型/23垂直/3,21,29 state切換/47四向，其餘不可翻
  const e=G.sel; if(!e||e.locked)return;
  if(FLIP_H.has(e.type))e.flags^=0x10;
  else if(e.type===23)e.flags^=0x20;
  else if(e.type===3){e.app=e.app===2?0:2;e.frame=e.app;e.state.teeterState=e.app;}
  else if(e.type===21){e.app=e.app===4?0:4;e.state.outletState=e.app;e.on=false;}
  else if(e.type===29){e.app=e.app===2?0:2;}
  else if(e.type===47){e.app=((e.app||0)+1)%4;} // 原版依arg xor1/xor2，四向cycle近似明標
  syncAnchors(e); // 第七輪:翻轉後stored連接點同步(舊版過期最大103px)
  draw();
}
function deleteSel(){
  if(!G||G.mode!=='edit'||UI.dialog)return; // P10
  const e=G.sel; if(!e||e.locked)return;
  const it=G.bin.find(i=>i.type===e.type);
  if(it&&!e.spawned){it.count++; if(e.tplIdx!=null&&e.tplIdx>=0&&it.usedTpl)it.usedTpl.delete(e.tplIdx);} // P7/P8
  for(const r of G.entities) if((r.type===8||r.type===10)&&r.conn.includes(e.id)&&!r.dead){
    r.dead=true; // P23 預置連接件一併失效（只dead不退bin）
    if(r.placed){const ri=G.bin.find(i=>i.type===r.type);
      if(ri){ri.count++; if(r.tplIdx!=null&&r.tplIdx>=0&&ri.usedTpl)ri.usedTpl.delete(r.tplIdx);}} }
  for(const o of G.entities) if(o.plug===e.id)o.plug=-1; // P23 plug殘留清除
  if(G.connectFirst===e)G.connectFirst=null;
  e.dead=true; G.sel=null; draw();
}
function stretch(dw,dh){
  if(!G||G.mode!=='edit'||UI.dialog)return; // P10
  const e=G.sel; if(!e||e.locked)return;
  if(!STRETCH.has(e.type))return;
  const off=(PART[e.type]||{}).offsets||[240,240,16,16];
  const maxW=off[0]>0?Math.min(off[0],240):240, maxH=off[1]>0?Math.min(off[1],240):240;
  const minW=off[2]>0&&off[2]<240?off[2]:16, minH=off[3]>0&&off[3]<240?off[3]:16;
  if(e.type===2||e.type===5)dh=0;
  /* 第七輪座標修正:拉伸吸附16px檔位(編輯器步進證據;舊版拖曳任意px使
     斜坡/輸送帶子圖拉伸變形且app檔位錯位);只夾限被改軸且不低於現值
     (舊版16寬金屬/木格牆拉高時minW=32使寬被迫16->32)。 */
  const snap=(v,lo,hi)=>Math.max(lo,Math.min(hi,Math.round(v/16)*16));
  if(dw)e.w=snap(e.w+dw,Math.min(minW,e.w),maxW);
  if(dh)e.h=snap(e.h+dh,Math.min(minH,e.h),maxH);
  if(e.type===2)e.app=Math.max(0,Math.min(3,Math.round(e.w/16)-1));
  if(e.type===5)e.app=Math.max(0,Math.min(28,Math.round((e.w-32)/16)*7));
  syncAnchors(e); // 輸送帶beltPt隨寬度檔查表(DG0x3330)
  draw();
}
let snapshot=null;
function startSim(){
  if(!G||G.mode==='run')return;
  unlockAudio();UI.dialog=null;
  snapshot=JSON.stringify(G.entities.map(e=>({x:e.x,y:e.y,dead:e.dead,flags:e.flags,on:e.on})));
  G.mode='run'; G.tick=0; G.won=false; goalCounter=0; goalLatch={};
  for(const e of G.entities){ e.vx=0;e.vy=0;e.state={}; if(e.type===25)e.on=false; }
  G.entities=G.entities.filter(e=>!(e.placed&&(e.type===20||e.type===43)));
  G.entities.forEach((e,i)=>e.id=i);
  G.bullets=[];G.fx=[];
  updateHUD();updateLoops();draw();
}
function stopSim(){
  if(!G||G.mode!=='run')return;
  G.mode='edit';
  if(snapshot){
    const s=JSON.parse(snapshot);
    G.entities.forEach((e,i)=>{ if(s[i]){e.x=s[i].x;e.y=s[i].y;e.dead=s[i].dead;e.flags=s[i].flags;e.on=s[i].on;}
      e.vx=0;e.vy=0;e.state={};e.angle=0; });
    G.entities=G.entities.filter(e=>!(e.placed&&(e.type===20||e.type===43)));
    G.entities.forEach((e,i)=>e.id=i);
  }
  G.bullets=[];G.fx=[];
  updateHUD();updateLoops();draw();
}
function titleScreen(keep,musicId){
  UI.screen='title';UI.dialog=null;UI.credits=false;UI.titleT=0;UI.titleAcc=0;
  G={level:{title:'',goal:'',bonus:[0,0],music:1001},n:0,freeform:false,mode:'edit',tick:0,
     entities:D.title_parts.map((r,i)=>makeEntity(r,i)),bin:[],selBin:null,sel:null,
     bonus:0,bonus1:0,bonus2:0,won:false,msg:'',msgT:0,gravity:268,pressure:67,bullets:[],fx:[],scrollMax:[-8,-8]};
  updateHUD();playMusic(musicId||1001);draw();
}
window.TIM={
  go(n){unlockAudio();loadLevel(n);},
  select(){selectScreen();},
  close(){UI.dialog=null;draw();},
  freeYes(){unlockAudio();loadLevel(0,true);},
  resetYes(){loadLevel(G.n,G.freeform);},
  next(){ if(G.n>=87){loadLevel(0,true);} else loadLevel(G.n+1); },
  replay(){loadLevel(G.n);},
  password(){handleHotspot('selPassword',0,0);},
  save(name,confirmed){
    UI.fileKind='save';
    let exists=false;try{exists=localStorage.getItem('tim_machine_'+name)!=null;}catch(e){}
    if(exists&&!confirmed){UI.pendingSave=name;
      confirmDialog('覆寫檔案','檔案已存在，要覆寫它嗎？','overwriteYes','是','overwriteNo');return;}
    const placed=G.entities.filter(e=>e.placed&&!e.dead&&!e.spawned); // P7
    const idx=new Map(G.entities.map((e,i)=>[e.id,i]));
    const data={v:3,level:G.n,freeform:G.freeform,music:G.level?G.level.music:null,gravity:G.gravity,pressure:G.pressure,base:G.entities.length-placed.length, // P15
      placed:placed.map(e=>({old:idx.get(e.id),t:e.type,x:e.x,y:e.y,w:e.w,h:e.h,fl:e.flags,app:e.app,
        conn:e.conn.map(c=>idx.has(c)?idx.get(c):-1),
        beltPt:e.beltPt,ropePt:e.ropePt,ropePt2:e.ropePt2,segLen:e.segLen, // P15 連接點位移
        plug:(e.plug!=null&&idx.has(e.plug))?idx.get(e.plug):-1,on:!!e.on,beltLineDist:e.beltLineDist,tplIdx:e.tplIdx}))};
    try{localStorage.setItem('tim_machine_'+name,JSON.stringify(data));}
    catch(e){msgDialog('檔案錯誤','無法開啟該檔案進行儲存。','fileErrBack');return;}
    UI.pendingSave=null;UI.dialog={kind:'cp'};draw();
  },
  load(name){
    UI.fileKind='load';
    let raw=null;try{raw=localStorage.getItem('tim_machine_'+name);}catch(e){}
    if(!raw){msgDialog('檔案錯誤','無法開啟該檔案進行讀取。','fileErrBack');return;}
    let data;try{data=JSON.parse(raw);}catch(e){
      msgDialog('格式錯誤','該檔案不是以《神奇機器》格式儲存的。','fileErrBack');return;}
    const list=Array.isArray(data)?data.map((a,i)=>({old:null,t:a[0],x:a[1],y:a[2],w:a[3],h:a[4],fl:a[5],app:a[6],conn:a[7]})):(data.placed||null);
    if(!Array.isArray(list)){msgDialog('格式錯誤','該檔案不是以《神奇機器》格式儲存的。','fileErrBack');return;}
    if(data.level!=null&&(!Number.isInteger(data.level)||data.level<0||data.level>87)){msgDialog('格式錯誤','該檔案不是以《神奇機器》格式儲存的。','fileErrBack');return;}
    loadLevel(data.level!=null?data.level:G.n,!!data.freeform);UI.dialog=null;
    if(typeof data.gravity==='number')G.gravity=data.gravity; // P15
    if(typeof data.pressure==='number')G.pressure=data.pressure;
    // 第十輪D線:原版存檔無score欄位,不回滾分數
    const base=G.entities.length, oldBase=data.base!=null?data.base:base;
    const idMap=new Map(); for(let i=0;i<Math.min(base,oldBase);i++)idMap.set(i,i);
    const created=[];
    list.forEach((it,i)=>{
      const bin=G.bin.find(x=>x.type===it.t);
      const oldIndex=it.old!=null?it.old:oldBase+i;
      if(!bin||bin.count<=0){idMap.set(oldIndex,-1);created.push(null);return;}
      bin.count--;
      const e=makeEntity([it.t,it.x,it.y,it.w,it.h,it.fl,it.app,-1,-1,-1,0,0,0,0,0,2],G.entities.length);
      e.placed=true;e.locked=false;e.dyn=DYNAMIC.has(it.t);e.on=!!it.on;e.tplIdx=it.tplIdx!=null?it.tplIdx:claimTpl(bin)[1];if(it.beltLineDist!=null)e.beltLineDist=it.beltLineDist;
      if(it.beltPt)e.beltPt=it.beltPt; if(it.ropePt)e.ropePt=it.ropePt; // P15
      if(it.ropePt2)e.ropePt2=it.ropePt2; if(it.segLen!=null)e.segLen=it.segLen;
      G.entities.push(e);idMap.set(oldIndex,e.id);created.push(e);
    });
    list.forEach((it,i)=>{const e=created[i];if(!e)return;
      e.conn=(it.conn||[-1,-1]).map(c=>c>=0?(idMap.has(c)?idMap.get(c):-1):-1);
      e.plug=(it.plug!=null&&it.plug>=0&&idMap.has(it.plug))?idMap.get(it.plug):-1;
    });
    draw();
  }
};
/* 測試介面（自動化驗證用，非遊戲 UI） */
window.TIM_TEST={get G(){return G;},get UI(){return UI;},get touch(){return TOUCH;},get ready(){return spritesReady;},loadLevel,startSim,stopSim,step(n){for(let i=0;i<n;i++)stepPhysics();draw();},
  place(type,x,y){const it=G.bin.find(i=>i.type===type);if(!it||it.count<=0)return false;
    const [tplRec,tplIdx]=nextTplIdx(it);const rec=[...tplRec];rec[1]=x;rec[2]=y;if(!rec[3])rec[3]=PART[type].w;if(!rec[4])rec[4]=PART[type].h;
    const e=makeEntity(rec,G.entities.length);e.placed=true;e.locked=false;e.dyn=DYNAMIC.has(type);e.tplIdx=tplIdx;
    if(tplIdx>=0&&it.usedTpl)it.usedTpl.add(tplIdx);
    G.entities.push(e);it.count--;renderBin();draw();return e;},
  connect(type,a,b){const it=G.bin.find(i=>i.type===type);if(!it||it.count<=0)return false;
    const e=makeEntity([type,-1,-1,0,0,0,0,a.id,b.id,-1,0,0,0,0,0,2],G.entities.length);
    e.placed=true;e.locked=false;e.tplIdx=claimTpl(it)[1];G.entities.push(e);it.count--;renderBin();draw();return e;}};

/* ---------- 版面縮放與主迴圈 ---------- */
function resize(){
  const wrap=$('stageWrap'), r=wrap.getBoundingClientRect();
  const vh=viewH();
  let s=Math.min(r.width/640,r.height/vh);
  // 追加觸控豎版：原版畫面滿寬（高度不反過來縮小畫面），僅保留至少約160px觸控區的安全上限
  if(TOUCH&&TOUCH.enabled&&window.innerHeight>window.innerWidth){
    const mainH=$('main').getBoundingClientRect().height;
    s=Math.min(r.width/640,Math.max(0.2,(mainH-160)/vh));
  }
  const cw=Math.floor(640*s);canvas.style.width=cw+'px';
  canvas.style.height=Math.round(cw*vh/640)+'px';
}
window.addEventListener('resize',resize);
let last=0,acc=0;
function loop(ts){
  requestAnimationFrame(loop);
  if(!G){draw();return;}
  if(UI.screen==='sierra'){
    if(UI.sierraStart==null)UI.sierraStart=ts;
    if(ts-UI.sierraStart>31*6000/FPS){UI.sierraStart=null;titleScreen(true);}
    draw();last=ts;return;
  }
  if(UI.screen==='title'||UI.screen==='credits'){
    const dt=Math.min(250,Math.max(0,ts-last));last=ts;
    UI.titleAcc=(UI.titleAcc||0)+dt*29.587/1000; // 原版frame約29.587fps換算
    while(UI.titleAcc>=1){UI.titleAcc-=1;UI.titleT++;}
    const limit=UI.screen==='title'?272:338; // TITLE>272切CREDITS、CREDITS>338切TITLE（證實）
    if(UI.titleT>limit){
      UI.titleT=0;UI.titleAcc=0;
      if(UI.screen==='title'&&D.credits_parts){
        UI.screen='credits';UI.credits=true;
        G.entities=D.credits_parts.map((r,i)=>makeEntity(r,i));
        G.gravity=268;G.pressure=67;G.scrollMax=[-8,-8];
        playMusic(1001); // 第十輪D線CREDITS音樂1001draw();
      }else{
        UI.creditsMusic=(UI.creditsMusic||1014)+1;
        if(UI.creditsMusic>1016)UI.creditsMusic=1002;
        titleScreen(true); // 第十輪A線TITLE音樂恆1001
      }
    }else draw();
    return;
  }
  if(G.mode==='run'&&!UI.dialog){
    acc+=Math.min(100,ts-last); last=ts;
    let steps=0; while(acc>=1000/FPS&&steps<4){stepPhysics();acc-=1000/FPS;steps++;} if(steps>=4)acc=0;
  } else last=ts;
  draw();
}
/* ===== 第五輪使用者指定追加：手機觸控板＋點選鍵（原版畫面之外） =====
   使用者原話：「我認為下面要設計觸控板跟點選鍵，不然手機完全無法操作」。
   與原版規則分開揭露：原版 640x448 UI 本體不重排、不縮小、不加面板進畫面內；
   追加只在畫面之外。作法是把虛擬游標（UI.pointer，原版 MOUSE 游標）的位置
   合成 PointerEvent dispatch 到 canvas，重用既有全部邏輯（零件箱取件 ghost 拖曳、
   放置、移動、皮帶/繩索連接、CP 按鈕與滑桿、啟動、模擬左鍵停止、右鍵開 CP、
   選關、存讀檔），不另寫一套遊戲邏輯。桌機滑鼠操作不變。
   只在 pointer:coarse 顯示；?touch=1 強制顯示供自動化測試/截圖。 */
TOUCH={enabled:false,lock:false,precision:false,leftHeld:false,leftId:null,rightId:null,
  pad:null,kbd:false,_status:'',_dot:''};
function synthPointer(type,button,buttons){
  const r=canvas.getBoundingClientRect(),[x,y]=UI.pointer;
  canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,
    pointerId:999,pointerType:'touch',isPrimary:true,button,buttons,
    clientX:r.left+x/640*r.width,clientY:r.top+y/viewH()*r.height}));
}
function synthLeftDown(){synthPointer('pointerdown',0,1);}
function synthLeftUp(){synthPointer('pointerup',0,0);}
function synthMove(){synthPointer('pointermove',-1,(TOUCH.lock||TOUCH.leftHeld)?1:0);}
function releaseLock(){ if(TOUCH.lock){TOUCH.lock=false;synthLeftUp();updateTouchStatus();} }
function updateTouchStatus(){
  if(!TOUCH||!TOUCH.enabled)return;
  const text=TOUCH.lock?'拖曳鎖定中：滑動移動，再按「拖曳鎖定」放下'
    :TOUCH.leftHeld?'左鍵按住中：滑動觸控板拖曳'
    :TOUCH.precision?'精準模式：滑動移動游標':'滑動移動游標';
  if(text!==TOUCH._status){TOUCH._status=text;
    const st=$('touchPadStatus');if(st)st.textContent=text;}
  const pad=$('touchPad');if(pad&&pad.classList)pad.classList.toggle('locked',TOUCH.lock);
  const lk=$('btnDragLock');if(lk&&lk.classList)lk.classList.toggle('on',TOUCH.lock);
  const pr=$('btnPrecision');if(pr&&pr.classList)pr.classList.toggle('on',TOUCH.precision);
  const lf=$('btnLeftClick');if(lf&&lf.classList)lf.classList.toggle('held',TOUCH.leftHeld||TOUCH.lock);
}
function syncTouchUI(){ // draw() 每幀呼叫：虛擬鍵盤顯隱、觸控板狀態與游標位置點
  if(!TOUCH||!TOUCH.enabled)return;
  const d=UI.dialog;
  const wantKbd=!!(d&&UI.inputMode&&(d.kind==='select'||d.kind==='save'||d.kind==='load'));
  if(wantKbd!==TOUCH.kbd){TOUCH.kbd=wantKbd;
    document.body.classList.toggle('kbd-open',wantKbd);resize();}
  updateTouchStatus();
  const dot=$('touchPadDot');
  if(dot&&UI.pointer[0]>-50){
    const key=Math.round(UI.pointer[0]/640*100)+','+Math.round(UI.pointer[1]/viewH()*100);
    if(key!==TOUCH._dot){TOUCH._dot=key;
      dot.style.left=(UI.pointer[0]/640*100)+'%';
      dot.style.top=(UI.pointer[1]/viewH()*100)+'%';}
  }
}
(function initTouch(){
  const forceTouch=new URLSearchParams(location.search||'').get('touch')==='1';
  const coarseMQ=window.matchMedia?window.matchMedia('(pointer:coarse)'):null;
  const applyEnabled=()=>{
    TOUCH.enabled=forceTouch||!!(coarseMQ&&coarseMQ.matches);
    document.body.classList.toggle('touch-ui',TOUCH.enabled);
    if(TOUCH.enabled&&UI.pointer[0]<-50)UI.pointer=[320,Math.round(viewH()/2)]; // 虛擬游標初始置中
    resize();draw();
  };
  if(coarseMQ){if(coarseMQ.addEventListener)coarseMQ.addEventListener('change',applyEnabled);
    else if(coarseMQ.addListener)coarseMQ.addListener(applyEnabled);}

  /* 觸控板：相對移動虛擬游標。增益曲線（遊戲像素/螢幕像素，依單次位移分段）：
     小幅慢移 1.0 精準、中幅 1.6、大幅快移 2.2 加速；精準模式增益減半。
     輕點（<400ms 且位移<10px）＝左鍵點選。多點觸控以 pointerId 分別追蹤，
     觸控板與點選鍵互不打架（可一指按住左鍵、另一指滑板拖曳）。 */
  const pad=$('touchPad');
  pad.addEventListener('pointerdown',ev=>{
    ev.preventDefault();unlockAudio();
    if(TOUCH.pad)return; // 觸控板只追蹤第一指
    TOUCH.pad={id:ev.pointerId,x:ev.clientX,y:ev.clientY,
      sx:ev.clientX,sy:ev.clientY,t:performance.now(),dist:0};
    if(pad.setPointerCapture)try{pad.setPointerCapture(ev.pointerId);}catch(e){}
  });
  pad.addEventListener('pointermove',ev=>{
    const p=TOUCH.pad;if(!p||ev.pointerId!==p.id)return;
    ev.preventDefault();
    const dx=ev.clientX-p.x,dy=ev.clientY-p.y;p.x=ev.clientX;p.y=ev.clientY;
    p.dist=Math.max(p.dist,Math.hypot(ev.clientX-p.sx,ev.clientY-p.sy));
    const d=Math.hypot(dx,dy);if(!d)return;
    let gain=d<3?1.0:(d<8?1.6:2.2);if(TOUCH.precision)gain/=2;
    UI.pointer=[clampNum(UI.pointer[0]+dx*gain,0,639),
                clampNum(UI.pointer[1]+dy*gain,0,viewH()-1)];
    synthMove();
  });
  const padEnd=ev=>{
    const p=TOUCH.pad;if(!p||ev.pointerId!==p.id)return;
    TOUCH.pad=null;
    if(ev.type==='pointerup'&&performance.now()-p.t<400&&p.dist<10
       &&!TOUCH.lock&&!TOUCH.leftHeld){synthLeftDown();synthLeftUp();} // 輕點＝左鍵點選
  };
  pad.addEventListener('pointerup',padEnd);
  pad.addEventListener('pointercancel',padEnd);

  /* 左鍵點選：按住不放＝左鍵按住（可另一指滑觸控板拖曳零件）；
     拖曳鎖定中按左鍵＝放下（解除鎖定），避免重複送 pointerdown。 */
  const btnL=$('btnLeftClick');
  btnL.addEventListener('pointerdown',ev=>{
    ev.preventDefault();unlockAudio();
    if(TOUCH.lock){releaseLock();return;}
    if(TOUCH.leftHeld)return;
    TOUCH.leftHeld=true;TOUCH.leftId=ev.pointerId;
    if(btnL.setPointerCapture)try{btnL.setPointerCapture(ev.pointerId);}catch(e){}
    updateTouchStatus();synthLeftDown();
  });
  const leftEnd=ev=>{
    if(!TOUCH.leftHeld||ev.pointerId!==TOUCH.leftId)return;
    TOUCH.leftHeld=false;TOUCH.leftId=null;updateTouchStatus();synthLeftUp();
  };
  btnL.addEventListener('pointerup',leftEnd);
  btnL.addEventListener('pointercancel',leftEnd);

  /* 右鍵點選：按下送右鍵 down、放開送 up＋contextmenu
     （編輯中開 CP、模擬中停止開 CP，沿用既有邏輯）。 */
  const btnR=$('btnRightClick');
  btnR.addEventListener('pointerdown',ev=>{
    ev.preventDefault();unlockAudio();
    if(TOUCH.rightId!=null)return;
    releaseLock();
    TOUCH.rightId=ev.pointerId;
    if(btnR.setPointerCapture)try{btnR.setPointerCapture(ev.pointerId);}catch(e){}
    if(btnR.classList)btnR.classList.add('held');
    synthPointer('pointerdown',2,2);
  });
  const rightEnd=ev=>{
    if(ev.pointerId!==TOUCH.rightId)return;
    TOUCH.rightId=null;
    if(btnR.classList)btnR.classList.remove('held');
    synthPointer('pointerup',2,0);
    if(ev.type==='pointerup'){ // contextmenu 只在正常放開時送，避免與 pointerup 重複觸發
      const r=canvas.getBoundingClientRect(),[x,y]=UI.pointer;
      canvas.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2,
        clientX:r.left+x/640*r.width,clientY:r.top+y/viewH()*r.height}));
    }
  };
  btnR.addEventListener('pointerup',rightEnd);
  btnR.addEventListener('pointercancel',rightEnd);

  /* 拖曳鎖定：切換虛擬左鍵按住/放開，單指也能拖（鎖定→滑板移動→再按放下）。
     若按下後沒有形成拖曳/按壓狀態（純點選，如開 CP、放置、連接第一點），
     自動放開，行為等同一次左鍵點選，不會卡在鎖定狀態。 */
  $('btnDragLock').addEventListener('pointerdown',ev=>{
    ev.preventDefault();unlockAudio();
    if(TOUCH.lock){releaseLock();return;}
    if(TOUCH.leftHeld)return;
    TOUCH.lock=true;updateTouchStatus();synthLeftDown();
    if(!drag&&!simPress)releaseLock(); // P39 拖曳鎖定自動放開不看pressed（熱區卡鎖定）
    updateTouchStatus();
  });
  $('btnPrecision').addEventListener('pointerdown',ev=>{
    ev.preventDefault();unlockAudio();
    TOUCH.precision=!TOUCH.precision;updateTouchStatus();
  });

  /* 虛擬鍵盤（追加）：選關密碼/存讀檔名輸入時顯示（syncTouchUI 控制），
     輸入寫入 UI.input 並 draw()；「確定」等同 Enter 邏輯。 */
  const vkbd=$('vkbd');
  const rows=['1234567890','QWERTYUIOP','ASDFGHJKL-','ZXCVBNM'];
  const addKey=(label,fn,wide)=>{
    const b=document.createElement('button');b.textContent=label;
    if(wide)b.className='wide';
    b.addEventListener('pointerdown',ev=>{ev.preventDefault();unlockAudio();fn();});
    vkbd.appendChild(b);
  };
  rows.forEach(row=>{for(const ch of row)
    addKey(ch,()=>{UI.input=(UI.input+ch).slice(0,UI.dialog&&UI.dialog.kind==='select'?25:24);draw();});});
  addKey('空格',()=>{UI.input=(UI.input+' ').slice(0,UI.dialog&&UI.dialog.kind==='select'?25:24);draw();},true);
  addKey('刪除',()=>{UI.input=UI.input.slice(0,-1);draw();},true);
  addKey('清空',()=>{UI.input='';draw();},true);
  addKey('確定',()=>{
    if(!UI.dialog)return;
    if(UI.dialog.kind==='select')handleHotspot('selPassword',0,0);
    else if(UI.dialog.kind==='save')handleHotspot('fileSave',0,0);
    else if(UI.dialog.kind==='load')handleHotspot('fileLoad',0,0);
  },true);

  $('touchBar').addEventListener('contextmenu',ev=>ev.preventDefault()); // 長按不跳選單
  applyEnabled();
})();
/* 手機追加控制次要列（畫面外，既有按鈕保留） */
$('btnRun').onclick=()=>{if(UI.screen!=='game')return;unlockAudio();UI.dialog=null;startSim();}; // P13 標題畫面追加鈕不啟動
$('btnStop').onclick=()=>{if(UI.screen!=='game')return;unlockAudio();stopSim();};
$('btnPanel').onclick=()=>{if(UI.screen!=='game')return;unlockAudio();if(G&&G.mode==='run')stopSim();UI.dialog={kind:'cp'};draw();}; // P25 模擬中開CP先停止
$('btnFlip').onclick=()=>{unlockAudio();flipSel();};
$('btnDelete').onclick=()=>{unlockAudio();deleteSel();};
$('btnStretchW').onclick=()=>stretch(16,0);
$('btnShrinkW').onclick=()=>stretch(-16,0);
$('btnStretchH').onclick=()=>stretch(0,16);
$('btnShrinkH').onclick=()=>stretch(0,-16);
loadSprites().then(()=>{resize();requestAnimationFrame(loop);hashRoute();});
resize();

/* 深連結與自動化測試（#level=3、#level=1&run=180、#select、#test=soak） */
function hashRoute(){
  const h=new URLSearchParams(location.hash.slice(1));

  if(h.get('test')==='l1win'||h.get('test')==='l1run'){
    loadLevel(1);
    // 第二輪：鼠輪位置依關卡 bin 座標證據（280,184)/(8,296) 與連鎖落點 (168,232)，
    // 皮帶分別連上/中/下輸送帶；第一輪位置靠推定啟動條件才通關，已更正。
    const wheels=[[280,184],[168,232],[8,296]].map(([x,y])=>window.TIM_TEST.place(6,x,y));
    [[344,88],[376,104],[312,72]].forEach(([x,y])=>window.TIM_TEST.place(2,x,y));
    const convs=G.entities.filter(e=>e.type===5);
    const beltTargets=[convs.find(c=>c.y===72),convs.find(c=>c.y===200),convs.find(c=>c.y===280)];
    wheels.forEach((w,i)=>{ if(w&&beltTargets[i]) window.TIM_TEST.connect(8,w,beltTargets[i]); });
    startSim();
    const steps=h.get('test')==='l1win'?400:60;
    for(let i=0;i<steps&&!G.won;i++)stepPhysics();
    draw(); return;
  }
  if(h.get('test')==='soak'){
    const results=[];
    for(let n=1;n<=87;n++){
      try{
        loadLevel(n); startSim();
        for(let i=0;i<600;i++)stepPhysics();
        const bad=G.entities.filter(e=>!isFinite(e.x)||!isFinite(e.y)).length;
        results.push({n,won:G.won,bad,ents:G.entities.length});
        stopSim();
      }catch(err){ results.push({n,error:String(err)}); }
    }
    document.title='測試結果 '+JSON.stringify(results);
    const pre=document.createElement('pre');pre.id='testResult';
    pre.textContent=JSON.stringify(results);document.body.appendChild(pre);
    loadLevel(1); return;
  }

  if(h.get('test')==='solution'){
    const results=[];
    for(let n=1;n<=87;n++){
      try{
        loadLevel(n);
        for(const [t,c,tpl,coords] of D.levels[n-1].bin){
          for(const [x,y,fl,app] of (coords||[])){
            if(t===8||t===10) continue;
            if(x<0||y<0) continue;
            const e=window.TIM_TEST.place(t,x,y);
            if(e){e.flags=fl;e.app=app;}
          }
        }
        // 皮帶/繩：連最近的兩個可連零件
        for(const t of [8,10]){
          let guard=0;
          while(G.bin.find(i=>i.type===t)&&G.bin.find(i=>i.type===t).count>0&&guard++<10){
            const cands=G.entities.filter(e=>!e.dead&&e.type!==8&&e.type!==10&&
              (t===8?ROTATORS.has(e.type)||e.type===5:true));
            if(cands.length<2)break;
            let best=null,bd=1e18;
            for(let i=0;i<cands.length;i++)for(let j=i+1;j<cands.length;j++){
              const d=Math.hypot(center(cands[i])[0]-center(cands[j])[0],center(cands[i])[1]-center(cands[j])[1]);
              if(d<bd&&d>10){bd=d;best=[cands[i],cands[j]];}
            }
            if(!best)break;
            if(!window.TIM_TEST.connect(t,best[0],best[1]))break;
          }
        }
        startSim();
        for(let i=0;i<1200;i++)stepPhysics();
        results.push({n,won:G.won}); stopSim();
      }catch(err){results.push({n,error:String(err)});}
    }
    const pre=document.createElement('pre');pre.id='testResult';
    pre.textContent=JSON.stringify(results);document.body.appendChild(pre);
    loadLevel(1);return;
  }

  if(h.get('test')==='interact'){
    const R={};
    loadLevel(1);UI.dialog=null;draw();
    R.binItems=G.bin.length;
    const r=canvas.getBoundingClientRect();
    const px=(x,y)=>({clientX:r.left+x/640*r.width,clientY:r.top+y/viewH()*r.height,bubbles:true});
    canvas.dispatchEvent(new PointerEvent('pointerdown',px(608,172))); // 零件箱第二格（第一格為皮帶連接模式）
    canvas.dispatchEvent(new PointerEvent('pointermove',px(208,158)));
    canvas.dispatchEvent(new PointerEvent('pointerup',px(208,158)));
    R.selBin=G.selBin;
    R.placed=G.entities.filter(e=>e.placed&&!e.dead).length;
    const placedEnt=G.entities.find(e=>e.placed&&!e.dead);
    if(placedEnt){G.sel=placedEnt;
      canvas.dispatchEvent(new PointerEvent('pointerdown',px(placedEnt.x+OX+8,placedEnt.y+OY+8)));
      canvas.dispatchEvent(new PointerEvent('pointermove',px(placedEnt.x+OX+48,placedEnt.y+OY+38)));
      canvas.dispatchEvent(new PointerEvent('pointerup',px(placedEnt.x+OX+48,placedEnt.y+OY+38)));}
    R.dragged=G.sel?Math.round(G.sel.x):null;
    if(placedEnt)G.sel=placedEnt;
    document.getElementById('btnFlip').click(); R.flipped=G.sel?!!(G.sel.flags&0x10):null;
    document.getElementById('btnDelete').click();
    R.afterDelete=G.entities.filter(e=>e.placed&&!e.dead).length;
    startSim(); for(let i=0;i<120;i++)stepPhysics();
    R.runMode=G.mode; stopSim(); R.stopMode=G.mode;
    // 密碼跳關
    selectScreen();UI.input=D.passwords[0];
    window.TIM.password(); R.passwordLevel=G.n;
    // 自由模式
    loadLevel(0,true); R.freeBin=G.bin.length;
    const pre=document.createElement('pre');pre.id='testResult';
    pre.textContent=JSON.stringify(R);document.body.appendChild(pre);
    loadLevel(1);return;
  }
  if(h.has('select')){loadLevel(1);selectScreen();return;}
  if(h.has('title')){titleScreen();return;}
  if(h.has('sierra')){UI.screen='sierra';UI.sierraStart=null;draw();return;}
  if(h.has('quit')){loadLevel(1);UI.lastPw=scoreCode(score,D.passwords[0]);UI.dialog=null;UI.screen='quit';resize();draw();return;} // 測試深連結，範例lastPw明標
  if(h.has('cp')){loadLevel(parseInt(h.get('cp')||'1',10)||1);return;}
  if(h.has('play')){loadLevel(parseInt(h.get('play')||'1',10)||1);UI.dialog=null;draw();return;}
  if(h.has('free')){loadLevel(0,true);UI.dialog={kind:'cp'};draw();return;}
  if(h.has('completed')){loadLevel(1);winLevel();return;}
  if(h.has('save')){loadLevel(0,true);fileDialog('save');return;}
  const lv=parseInt(h.get('level')||'0',10);
  if(lv>=1&&lv<=87){
    loadLevel(lv);
    const run=parseInt(h.get('run')||'0',10);
    if(run>0){startSim();for(let i=0;i<run;i++)stepPhysics();draw();}
    if(h.get('goal')){UI.dialog={kind:'cp'};draw();}
  }
}
window.addEventListener('hashchange',hashRoute);
