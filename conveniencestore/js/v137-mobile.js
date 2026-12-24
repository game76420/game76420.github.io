(function(){"use strict";var _wasPlaying=false,_suspended=false;function _bgm(){try{return(typeof bgmAudio!=="undefined")?bgmAudio:null;}catch(e){return null;}}
function _soundAllowed(){try{if(typeof soundOn!=="undefined"&&soundOn===false)return false;if(typeof savedSetup==="function"){var s=savedSetup();if(s&&(s.bgm===false||s.sfxOn===false))return false;}}catch(e){}
return true;}
function suspendAudio(){var a=_bgm();if(a&&!a.paused){_wasPlaying=true;try{a.pause();}catch(e){}}
try{if(typeof stopAllSfx==="function")stopAllSfx();}catch(e){}
try{document.querySelectorAll("audio").forEach(function(el){if(!el.paused)el.pause();});}catch(e){}
_suspended=true;}
function resumeAudio(){if(!_suspended)return;_suspended=false;if(!_wasPlaying)return;_wasPlaying=false;if(document.visibilityState==="hidden")return;if(!_soundAllowed())return;var a=_bgm();if(a&&a.paused){try{var p=a.play();if(p&&p.catch)p.catch(function(){});}catch(e){}}}
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")suspendAudio();else resumeAudio();});window.addEventListener("pagehide",suspendAudio);window.addEventListener("blur",suspendAudio);window.addEventListener("pageshow",resumeAudio);window.addEventListener("focus",resumeAudio);try{if(typeof playSound==="function"&&!playSound.__v137){var _origPlay=playSound;playSound=function(name,loop){if(document.visibilityState==="hidden"||_suspended){if(loop)_wasPlaying=true;return null;}
return _origPlay(name,loop);};playSound.__v137=true;}}catch(e){}
document.addEventListener("change",function(e){var t=e.target;if(!t)return;var id=t.id||"",act=t.dataset&&(t.dataset.dfm89||t.dataset.act||"");if((id==="setSfxOn"||id==="setBgmOn"||act==="setupBgm"||act==="setupSfxOn")&&t.checked===false){_wasPlaying=false;_suspended=false;try{if(typeof stopBGM==="function")stopBGM();}catch(err){}
try{if(typeof stopAllSfx==="function")stopAllSfx();}catch(err){}}},true);window.__v137Audio={suspend:suspendAudio,resume:resumeAudio,state:function(){var a=_bgm();return{paused:a?a.paused:null,wasPlaying:_wasPlaying,suspended:_suspended};}};})();