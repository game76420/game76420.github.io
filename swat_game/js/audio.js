/* 音訊層：音效與背景音樂各有一個音量；http 用 WebAudio，file:// 改用 <audio> 播放 */
// 音效基準增益：exe 實錄比對，音效約為原檔 0.1 倍（−20 dB），這樣與重新校正過的音樂（−20 LUFS）比例才對（SFX_GAIN_R72）；設 1 可還原成未衰減
const SFX_GAIN=0.1;
const AUD={sfx:.8,bgm:.7,bufs:{},sg:null,bg:null,dec:{}};
const AUD_WA=location.protocol!=='file:';
function audGains(){const ac=AC();if(!AUD.sg){AUD.sg=ac.createGain();AUD.sg.connect(ac.destination);AUD.bg=ac.createGain();AUD.bg.connect(ac.destination)}AUD.sg.gain.value=AUD.sfx*SFX_GAIN;AUD.bg.gain.value=AUD.bgm;return ac}
function audSetVol(kind,v){AUD[kind]=Math.max(0,Math.min(1,v));if(AUD.sg){AUD.sg.gain.value=AUD.sfx*SFX_GAIN;AUD.bg.gain.value=AUD.bgm}const m=MUS.cur;if(m&&m.el)m.el.volume=AUD.bgm}
function audPreload(){try{const ac=audGains();try{const b=ac.createBuffer(1,1,22050),s=ac.createBufferSource();s.buffer=b;s.connect(ac.destination);s.start(0)}catch(e){}
 if(!AUD_WA)return;for(const n in SOUND_FILES)fetch('sound/'+SOUND_FILES[n]).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b)).then(buf=>{AUD.bufs[n]=buf}).catch(()=>{})}catch(e){}}
function playSnd(n){try{const f=SOUND_FILES[n];if(!f)return;const b=AUD.bufs[n];
 if(b){const ac=audGains(),s=ac.createBufferSource();s.buffer=b;s.connect(AUD.sg);s.start();return}
 if(AUD.sfx<=0)return;const a=new Audio('sound/'+f);a.volume=AUD.sfx*SFX_GAIN;a.play().catch(()=>{})}catch(e){}}
function sndPreload(){}
function musUrl(name){const a=document.createElement('audio');return 'sound/'+MUSIC_FILES[name]+(a.canPlayType('audio/ogg; codecs="vorbis"')?'.ogg':'.mp3')}
function musEl(name,loops,url){const a=new Audio(url);a.volume=AUD.bgm;a.loop=(loops||1)>1;MUS.cur={vs:new Set(),el:a};a.play().catch(()=>{})}
function playMus(name,loops){stopMus();MUS.nm=name;if(!MUSIC_FILES[name]){playMusSynth(name,loops);return}
 const url=musUrl(name);
 if(AUD_WA){try{const ac=audGains(),m=MUS.cur={src:null,vs:new Set(),ac};
  const run=buf=>{if(MUS.cur!==m)return;const s=m.src=ac.createBufferSource();s.buffer=buf;s.loop=true;s.connect(AUD.bg);const t0=ac.currentTime+.05;s.start(t0);s.stop(t0+buf.duration*Math.max(1,loops||1))};
  (AUD.dec[name]||(AUD.dec[name]=fetch(url).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b)))).then(run,()=>{delete AUD.dec[name];if(MUS.cur===m){MUS.cur=null;musEl(name,loops,url)}});return}catch(e){MUS.cur=null}}
 musEl(name,loops,url)}
(function(){const orig=window.stopMus;window.stopMus=function(){const m=MUS.cur;if(m&&m.el){try{m.el.pause();m.el.removeAttribute('src');m.el.load()}catch(e){}}orig()}})();
document.addEventListener('visibilitychange',()=>{const ac=MUS.ac,m=MUS.cur;if(ac)try{document.hidden?ac.suspend():ac.resume()}catch(e){}if(m&&m.el)try{document.hidden?m.el.pause():m.el.play().catch(()=>{})}catch(e){}});
