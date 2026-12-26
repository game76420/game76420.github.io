/* v153 B組 系統/配置/資料
   隨機:原版C RTL rand 0x627580 seed=seed*22695477+1,回傳(seed>>16)&0x7fff;
   srand 0x627564,遊戲呼叫點0x4093a6 srand(time(0))僅初始化一次。
   新的地圖:MenuItem2Click 0x42bcbc播Sure(0x42bd5c cmp Main+0x6a8f後0x4e1a34)。 */
(function(){
"use strict";
let _seed=(Math.floor(Date.now()/1000))>>>0;
function csSrand(s){_seed=(Number(s)>>>0);}
function csRand(){_seed=(Math.imul(_seed,22695477)+1)>>>0;return (_seed>>>16)&0x7fff;}
window.csSrand=csSrand;window.csRand=csRand;
const _bn=document.querySelector("#btnNew");
if(_bn&&!_bn.dataset.v153b){_bn.dataset.v153b="1";const _old=_bn.onclick;_bn.onclick=function(ev){try{if(typeof playSound==="function")playSound("Sure");}catch(e){}if(typeof _old==="function")return _old.call(this,ev);};}
})();
