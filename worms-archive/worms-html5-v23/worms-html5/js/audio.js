/* 音效與音樂 v8：
   - SFX：sound/worms_XX.wav（15,360 Hz，67 段）。證實段 14/45/50/55/64/65，
     其餘依 research_v2/sfx_palette.md 呼叫點推測對照（程式標明推測）。
   - 音樂：ARM 事件 JSON + SAM 樂器 tracker。v3 依 EXE 證據補齊效果：
     1/2 porta（每 tick period ∓param）、3 tone portamento、10 音量滑動
     （每 tick ±nibble×4）、11 聲像 pan=(param<<4)&0xFF、左=vol*pan/256
     （0x34979/0x3339a）、12 音量、14 子命令 9 retrigger/A/B fine vol/
     C note cut/D note delay、循環點 WORMS 回 order0、其餘回 order1
     （0x34c25；事件表以 order_pos 區分，循環時跳過 order0 段）。
     同 channel 新音截斷舊音。note37=C 調音 16,726Hz。 */
"use strict";
const AudioSys = (() => {
  let ctx = null, master = null, musicGain = null, sfxGain = null, qualityFilter = null;
  let musicOn = true, sfxOn = true, musicVol = 0.6, sfxVol = 1.0, quality = 7; // 預設6/10、10/10
  const sfxBuffers = new Map();
  let tracker = null, musicToken = 0, currentSong = null, desiredSong = null, suppressSfx = false;
  // demo DATA/AUDIO 只有 4 首 ARM（wo-forst/wo-mars/wo-ariz 字串在表 0x5ec94 起，
  // 但 demo 未附檔、主題不可達，維持不接）；TEST MUSIC 依此清單循環（v11）
  const SONGS = ["worms", "wo-ice", "wo-hell", "wo-drums"];
  // 主題曲對應（字串表 0x5ec8c 起）：snow=wo-ice、hell=wo-hell、前端=worms、intro=wo-drums；
  // wo-forst/wo-mars/wo-ariz demo 未附檔不可達（v11 定案，v12 匯出對照供 UI 顯示）
  const THEME_SONGS = {snow:"wo-ice", hell:"wo-hell", mars:null, menu:"worms", intro:"wo-drums"}; // v23火星wo-mars未附檔，明標null不冒充
  const SFX_UNREACHED = {32:"跳躍無呼叫點",33:"跳躍無呼叫點",
    56:"未用 state",59:"未用無立即數",61:"死路徑 -1",62:"未用武器id",
    65:"火星落水音（火星已開放，引擎落水未接段65）"}; // v23剩7段最後掃描；46/63忍者繩v22可達移除，可觸發60/67
  let testSongIdx = 0, ambient17Timer = null;
  // TEST MUSIC 原版範圍 0-07（字串 0x5083c）：曲目表 0x5ec8c 前八槽
  // drums/worms/forst/ice/mars/hell/ariz/mars；demo 只附 drums/worms/ice/hell，
  // forst/mars/ariz 未附檔不可達（v14 逐槽標示，不跳過冒充）
  // v20 逐槽核對表 0x5ec8c（ARM）/0x5ecbc（SAM）：槽7=wo-ice 可播（舊標火星未附檔錯誤更正）；
  // 主題索引+2=曲目槽（載入器 0x354e3/0x354f7）：森林2/雪地3/火星4/地獄5/沙漠6/海灘7/糖果8/越戰9/垃圾10/輻射11
  const TEST_MUSIC_SLOTS = [
    {song:"wo-drums", zh:"開場鼓聲", arm:"data/audio/wo-drums.arm", present:true},
    {song:"worms", zh:"主題曲", arm:"data/audio/worms.arm", present:true},
    {song:null, zh:"森林主題（試玩版未附檔）", arm:"data/audio/wo-forst.arm", present:false},
    {song:"wo-ice", zh:"雪地主題", arm:"data/audio/wo-ice.arm", present:true},
    {song:null, zh:"火星主題（試玩版未附檔）", arm:"data/audio/wo-mars.arm", present:false},
    {song:"wo-hell", zh:"地獄主題", arm:"data/audio/wo-hell.arm", present:true},
    {song:null, zh:"沙漠主題（試玩版未附檔）", arm:"data/audio/wo-ariz.arm", present:false},
    {song:"wo-ice", zh:"雪地主題（海灘主題共用）", arm:"data/audio/wo-ice.arm", present:true}];
  // 音樂表全12槽（0x5ec8c ARM＋0x5ecbc SAM，v20）：缺檔3首 forst/mars/ariz，demo AUDIO 僅4首
  const MUSIC_TABLE = ["wo-drums","worms","wo-forst","wo-ice","wo-mars","wo-hell","wo-ariz",
    "wo-ice","wo-mars","wo-forst","wo-mars","wo-hell"].map((name,slot)=>({slot,name,
    arm:`data/audio/${name}.arm`, sam:`data/audio/${name}.sam`,
    present:["wo-drums","worms","wo-ice","wo-hell"].includes(name)}));
  // 主題表10項（跳表 0x10660、載入 0x10688-0x10864，v20）：demo 僅雪地/火星前端/地獄有檔，
  // 其餘7主題目錄未附；落水段：火星2→65、地獄3→64、其餘→14（0x16fe2/0x24739/0x2477b）
  const THEMES = [
    {index:0,zh:"森林",dir:"DATA/FORREST",present:false,songSlot:2,song:null,splash:14},
    {index:1,zh:"雪地",dir:"DATA/SNOW",present:true,songSlot:3,song:"wo-ice",splash:14},
    {index:2,zh:"火星",dir:"DATA/MARS",present:true,songSlot:4,song:null,splash:65},
    {index:3,zh:"地獄",dir:"DATA/HELL",present:true,songSlot:5,song:"wo-hell",splash:64},
    {index:4,zh:"沙漠",dir:"DATA/DESERT",present:false,songSlot:6,song:null,splash:14},
    {index:5,zh:"海灘",dir:"DATA/BEACH",present:false,songSlot:7,song:"wo-ice",splash:14},
    {index:6,zh:"糖果",dir:"DATA/CANDY",present:false,songSlot:8,song:null,splash:14},
    {index:7,zh:"越戰",dir:"DATA/NAM",present:false,songSlot:9,song:null,splash:14},
    {index:8,zh:"垃圾場",dir:"DATA/JUNK",present:false,songSlot:10,song:null,splash:14},
    {index:9,zh:"輻射",dir:"DATA/GEIGER",present:false,songSlot:11,song:"wo-hell",splash:14}];
  // SFX剩9段逐段追查（全EXE掃描60呼叫點 0x33c1d＋尾跳 0x1bf82，v20）
  const SFX_REMAINING = [
    {index:32,callsites:[],counter:"無",condition:"mov eax,32 僅字串偏移（0x106c2 layer3）等非播放",verdict:"無呼叫點，維持不接"},
    {index:33,callsites:[],counter:"無",condition:"mov eax,33 僅混音器常數（0x3301f起）非播放",verdict:"無呼叫點，維持不接"},
    {index:46,callsites:["0x1c17c→jmp 0x1bf82"],counter:"[0x21e230]=50",condition:"忍者繩附著 state65（0x1c14e）",verdict:"v22追加入口已可達（附著播段46）"},
    {index:56,callsites:[],counter:"無",condition:"0x1872b mov eax,0x38 為 state56 寫入非播放",verdict:"非播放立即數，維持不接"},
    {index:59,callsites:[],counter:"無",condition:"全EXE無 mov eax,59，動態段（rand+3/+6、語音分派）不含59",verdict:"無呼叫點，維持不接"},
    {index:61,callsites:["0x17b1f"],counter:"[0x5c53c] 初值-1（0x12d1b）",condition:"0x17ad1 計數器>0才遞減歸零播，-1永不歸零",verdict:"死路徑，維持不接"},
    {index:62,callsites:[],counter:"無",condition:"0x19294 mov eax,0x3e 為武器id寫入[0x21e124]非播放",verdict:"非播放立即數，維持不接"},
    {index:63,callsites:["0x2c23d"],counter:"速度[0x5e9f0]絕對值>0x2000",condition:"忍者繩擺盪（0x2c216）",verdict:"v22追加入口已可達（高速擺盪播段63）"},
    {index:65,callsites:["0x16ffb","0x2474e","0x24790"],counter:"主題[0x21add8]==2",condition:"火星主題落水（蟲0x16f9d/投射物0x24739/實體0x2477b）",verdict:"火星 v22 開放但引擎落水現播段14、載入清單排除65，待引擎配合 playSplashForTheme(2)"}];
  const LOADING_INFO = {wrw:"DATA/MARS/LOADING.WRW",wct:"DATA/MARS/LOADING.WCT",
    wrwVa:"0x502dc",wctVa:"0x502f2",loader:"0x145b1",present:false,
    note:"demo MARS 目錄未附 LOADING 檔，有檔顯示圖、無檔中文載入字，不合成冒充"}; // v20
  const SONG_ZH = {"worms":"主題曲","wo-ice":"雪地主題","wo-hell":"地獄主題","wo-drums":"開場鼓聲"};
  const songInfoCache = new Map();
  // SFX 67 段中文名（提取器 sfx_segments.json 同表，呼叫點逐段定案 v11/v16；v18 接測試顯示）
  const SFX_NAMES = ["復仇語音(語音分派)","死亡語音(與47隨機二選一)","同隊受傷語音","落地哼聲變體","落地哼聲變體","落地哼聲變體","翻滾聲變體","翻滾聲變體","翻滾聲變體","同姿勢語音(語音分派)","頭栽聲(state13)","擊飛聲","霰彈槍聲","霰彈投射生成聲","落水濺水聲","自傷語音","引信接近語音變體","環境聲(炸藥連鎖後計數器)","瞬移消失/出現聲","同隊受傷語音變體","頭栽語音(state13)","連射槍聲","蓄力語音變體","引信接近語音變體","近鄰同隊語音","踉蹌語音(state14)","前端確認音","敵方受傷語音變體","閒置語音變體","炸藥引信嗶聲","確認/選單短嗶聲","引信接近語音變體","跳躍語音(無呼叫點)","跳躍語音(無呼叫點)","閒置語音(回合>150tick)","敵方受傷語音變體","敵方受傷語音變體","神風衝刺聲","地雷/炸藥放置聲+溺水語音","連續受傷語音","地雷落地撞擊聲","投射物/實體落水聲","飛出地圖外墜落聲","發射聲","噴火鑽噪聲","TIME'S UP 語音","忍者繩附著聲","死亡語音(語音分派)","閒置語音變體","瞬移確認聲","投降語音","蓄力語音變體","火焰拳聲","氣動鑽/鋼樑放置聲","大傷害語音","爆炸聲","未用(56為state/武器id非播放)","落水語音(語音分派)","蓄力語音變體","未用(無立即數呼叫)","敵方受傷語音(首次)","demo不可達死路徑(計數器初值-1)","未用(62為state/武器id非播放)","忍者繩高速擺盪聲","落入熔岩聲","火星主題落水聲(主題2，0x16ffb)","空襲確認/啟動聲"];
  const ARM_EFFECT_ZH = {0:"琶音",1:"音高上滑",2:"音高下滑",3:"滑音",4:"顫音",5:"關閉循環",9:"取樣偏移",10:"音量滑動",11:"聲像",12:"音量",13:"段落跳轉",14:"擴充效果",15:"速度／節拍"};

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null; // 無 WebAudio 不丟例外卡流程（v10）
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain(); master.gain.value = 1.0; master.connect(ctx.destination); // 移除未證實master衰減（D07）
      musicGain = ctx.createGain(); musicGain.gain.value = musicVol; musicGain.connect(master);
      sfxGain = ctx.createGain(); sfxGain.gain.value = sfxVol; sfxGain.connect(master);
      applyQuality(); // ensure 前已存的 quality 不遺失（v9 C2-06）
    }
    if (ctx.state === "suspended" || ctx.state === "interrupted")
      ctx.resume().catch(() => {}); // resume 被拒不產生 unhandled rejection（v10）
    return ctx;
  }
  function applyQuality() { // 混音率=quality*1000+5000已證實（0x14c5d）；低通為 Nyquist 近似（v9 C2-06）
    if (!master || !ctx) return;
    try {
      if (!qualityFilter) { qualityFilter = ctx.createBiquadFilter(); qualityFilter.type = "lowpass";
        master.disconnect(); master.connect(qualityFilter); qualityFilter.connect(ctx.destination); }
      qualityFilter.frequency.value = Math.min((quality * 1000 + 5000) / 2,
        ctx.sampleRate / 2 - 1); // 不超過 Nyquist（v10）
    } catch (e) {}
  }
  const sfxLoading = new Map(); // index -> Promise（單一 promise 去重，v8 C20）
  // decodeAudioData 在 ctx suspended/壞檔時可能永不 resolve（v10 卡住防護）
  const decodeT = buf => Promise.race([ctx.decodeAudioData(buf),
    new Promise((_, rej) => setTimeout(() => rej(new Error("decode timeout")), 8000))]);
  function loadSfx(indices) {
    if (!ensure()) return Promise.resolve(); // 無音訊裝置不卡載入（v10）
    return Promise.all([...new Set(indices)].map(i => {
      if (sfxBuffers.has(i)) return Promise.resolve();
      if (!sfxLoading.has(i)) {
        const name = "sound/worms_" + String(i).padStart(2, "0") + ".wav";
        sfxLoading.set(i, (async () => {
          try { sfxBuffers.set(i, await decodeT(await Assets.arrayBuffer(name))); }
          catch (e) { /* 缺段不擋遊戲；失敗後移除 promise 允許重試 */ }
          finally { sfxLoading.delete(i); }
        })());
      }
      return sfxLoading.get(i);
    }));
  }
  const sfxChans = [null,null,null,null]; let sfxChanIdx = 1; // 原版計數器先 inc，首槽=5（0x33c40，v8 C04）
  function playSfx(i, vol = 1, worldX) { // 4通道輪替搶佔＋聲像（非衰減，0x16e55/0x3339a，v8 C01/C02）
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {}); // 手勢後解鎖（v11）
    if (!sfxOn || !ctx || !sfxBuffers.has(i)) return false;
    if (suppressSfx) return false;
    // 聲像 byte：dx=worldX-camX（鏡頭左緣），dx<=0 全左(255)、160 中央、>=320 全右(0)
    let panByte = 128; // 無座標（前端音）置中（0x1f1a3 edx=0x80）
    if (worldX !== undefined && window.__wormsCamX !== undefined) {
      const dx = worldX - window.__wormsCamX;
      panByte = (320 - Math.max(0, Math.min(dx, 320))) * 255 / 320;
    }
    const src = ctx.createBufferSource(); src.buffer = sfxBuffers.get(i);
    const g = ctx.createGain();
    g.gain.value = Math.max(0, Math.min(1.5, Number.isFinite(vol) ? vol : 1)); // NaN/爆音防護（v10）
    const merger = ctx.createChannelMerger(2);
    const gl = ctx.createGain(), gr = ctx.createGain();
    gl.gain.value = panByte / 256; gr.gain.value = 1 - panByte / 256; // 左=vol*pan>>8（0x33316）
    src.connect(g); g.connect(gl); g.connect(gr);
    gl.connect(merger, 0, 0); gr.connect(merger, 0, 1); merger.connect(sfxGain);
    const slot = sfxChanIdx; sfxChanIdx = (sfxChanIdx+1)&3;
    if (sfxChans[slot]) { try { sfxChans[slot].stop(); } catch(e){} }
    if (tracker && tracker.chan) { const mc=tracker.chan.get(slot+4); // SFX搶佔音樂channel4-7（0x33c40）
      if (mc && mc.src) { try { mc.src.stop(); } catch(e){} mc.src=null; } }
    sfxChans[slot] = src;
    src.onended = () => { try { src.disconnect(); g.disconnect(); gl.disconnect(); gr.disconnect(); merger.disconnect(); } catch(e){}
      if (sfxChans[slot] === src) sfxChans[slot] = null; };
    src.start();
    return true;
  }
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  async function playMusic(song) {
    desiredSong = song; // 音樂關閉時記住曲目，重開續播（v8 C46）
    if (currentSong === song && tracker) return; // 同曲不重啟
    const token = ++musicToken; currentSong = song;
    stopMusic(true);
    if (!musicOn) { currentSong = null; return; }
    ensure();
    let data;
    try { data = await Assets.json(`data/music/${song}.arm.json`); } catch (e) { return; }
    if (!data || !Array.isArray(data.events_one_pass) || !data.events_one_pass.length ||
        !(data.one_pass_sec > 0) || !Array.isArray(data.instruments)) return; // 壞資料不進排程迴圈（v10）
    const buffers = new Map();
    await Promise.all(data.instruments.map(async inst => { // 樂器並行載入（v8 C46）
      const name = `sound/music/${song}/${song}_inst${String(inst.index).padStart(2, "0")}.wav`;
      try { buffers.set(inst.index, await decodeT(await Assets.arrayBuffer(name))); }
      catch (e) { /* 缺樂器跳過 */ }
    }));
    if (!musicOn || token !== musicToken) return; // 非同步競態防護
    const events = data.events_one_pass.slice().sort((a, b) => a.time_sec - b.time_sec);
    const duration = data.one_pass_sec;
    // 循環點：WORMS 回 order0，其餘回 order1（EXE 0x34c25 mode1/2）
    const loopFrom = song === "worms" ? 0 :
      (events.find(e => e.order_pos >= 1) || {}).time_sec || 0;
    const times=[...new Set(events.map(e=>e.time_sec))].sort((a,b)=>a-b);
    const diffs=times.slice(1).map((t,i)=>t-times[i]).filter(d=>d>0.001).sort((a,b)=>a-b);
    const rowSec=diffs.length?diffs[Math.floor(diffs.length/2)]:0.116;
    const state = {song, events, buffers, data, startAt: ctx.currentTime + 0.08,
      nextIdx: 0, loopBase: 0, timer: null, sources: new Set(), speed:6, rowSec,
      chan: new Map()}; // eff15 speed建模（D43）
    tracker = state;
    const chanState = ch => { // pan_init 逐聲道（四首皆112，data-driven 取代硬編碼，v18）
      if (!state.chan.has(ch)) state.chan.set(ch, {vol:255, pan:(data.pan_init&&data.pan_init[ch]!=null)?data.pan_init[ch]:112, src:null, gain:null, note:37, inst:0});
      return state.chan.get(ch);
    };
    function trigger(ev, t, delayTicks = 0, depth = 0) { const tickSec=ev.tick_sec||state.rowSec/state.speed; const spd=ev.speed||state.speed; // 每row tick秒數（v8 C44）
      const cs = chanState(ev.channel);
      const instIdx = ev.instrument || cs.inst;
      if (!buffers.has(instIdx)) return;
      const inst = data.instruments.find(x => x.index === instIdx);
      if (ev.instrument && inst) cs.vol = inst.volume; // 樂器音量重置 0x340c5
      if (cs.src) { try { cs.src.stop(t); } catch (e) {} } // 同 channel 截斷舊音
      const src = ctx.createBufferSource();
      src.buffer = buffers.get(instIdx);
      const PERIOD=[1712,1616,1525,1440,1357,1281,1209,1141,1077,1017,961,907];
      const periodOf=n=>PERIOD[((n-1)%12+12)%12]>>Math.max(0,Math.floor((n-1)/12)); // note37 period=1712>>3=214（0x31cb6）
      const rate = periodOf(37)/periodOf(ev.note); // period表調音
      src.playbackRate.setValueAtTime(rate, t);
      // porta 效果 1/2/3：period 每 tick ∓param，近似為 row 期間音高滑動
      for (const [eff, param] of ev.eff || []) {
        if (eff === 1 || eff === 2) { // period域逐tick，自tick0起算（0x34500/0x347a9，v8 C33）
          const per0 = periodOf(ev.note), dir = eff===1?-1:1;
          for (let k=0;k<spd;k++) src.playbackRate.setValueAtTime(
            periodOf(37)/Math.max(1,per0+dir*param*(k+1)), t+k*tickSec);
        }
        if (eff === 3 && cs.note && cs.note !== ev.note) { // tone porta線性趨近
          const from = periodOf(cs.note), to = periodOf(ev.note);
          src.playbackRate.setValueAtTime(periodOf(37)/from, t);
          for (let k=0;k<spd;k++) { const per = from + Math.sign(to-from)*Math.min(Math.abs(to-from), param*(k+1));
            src.playbackRate.setValueAtTime(periodOf(37)/Math.max(1,per), t+k*tickSec); }
        }
      }
      for (const [eff, param] of ev.eff || []) if (eff === 0 && param) {
        // eff0 琶音：demo 5705 次中僅 3 次 param 非零（worms 0xf0/hell 0x06,0x94），
        // 逐 tick 在 base/+hi/+lo 半音間循環（tracker 通用語意，v11 接上）
        const semis = [0, param >> 4, param & 15];
        for (let k = 0; k < spd; k++) src.playbackRate.setValueAtTime(
          rate * Math.pow(2, semis[k % 3] / 12), t + k * tickSec);
      }
      // eff4/9/13 demo 0 次維持不接；eff14-0 是 vibrato 振幅係數非波形（0x349c0），
      // demo 兩次 param=0 且 eff4 從未啟動，忽略結果正確（v9 C2-01/02）
      const noLoop = (ev.eff || []).some(([e, p]) => e === 5 && p === 1); // eff5 任一欄即關 loop（0x34128）
      if (inst && inst.loop_length && !noLoop) {
        src.loop = true;
        src.loopStart = inst.loop_start / 16726;
        src.loopEnd = (inst.loop_start + inst.loop_length) / 16726;
      }
      const g = ctx.createGain();
      const baseVol = cs.vol / 255; // 移除任意減半（v8 C41；全域音量由musicGain選項/10控制）
      g.gain.setValueAtTime(Math.max(baseVol, 0.0001), t);
      // 效果10音量滑動：每 tick ±nibble×4（約51.5 tick/s），近似 0.45s 滑動
      for (const [eff, param] of ev.eff || []) {
        if (eff === 10) { // 高nibble優先、逐tick階梯自tick0（0x346c4，v8 C33/C35）
          const dv = ((param>>4) ? (param>>4) : -(param&15)) * 4;
          for (let k=0;k<spd;k++) { cs.vol = Math.max(0, Math.min(255, cs.vol + dv));
            g.gain.setValueAtTime(Math.max(cs.vol / 255, 0.0001), t + k*tickSec); }
        }
        if (eff === 14 && ((param >> 4) === 1 || (param >> 4) === 2)) { // fine porta有note亦套用（0x349de，v8 C39）
          const per = periodOf(ev.note) + (((param>>4)===1?-1:1)*(param&15));
          src.playbackRate.setValueAtTime(periodOf(37)/Math.max(1,per), t); }
        if (eff === 14 && (param >> 4) === 0xC) // note cut：tick=param%speed（0x3474b，v9 C2-05）
          g.gain.setValueAtTime(0.0001, t + ((param & 15) % spd) * tickSec);
        if (eff === 14 && ((param >> 4) === 0xA || (param >> 4) === 0xB)) {
          cs.vol = Math.max(0, Math.min(255, cs.vol + ((param >> 4) === 0xA ? 1 : -1) * (param & 15) * 4));
          g.gain.setValueAtTime(Math.max(cs.vol / 255, 0.0001), t);
        }
      }
      // 線性聲像分配：左=vol*pan/256、右=vol-左（0x3339a）
      const merger = ctx.createChannelMerger(2);
      const gl = ctx.createGain(), gr = ctx.createGain();
      gl.gain.value = cs.pan/256; gr.gain.value = 1-cs.pan/256;
      cs.gl=gl; cs.gr=gr; // 保存左右gain供eff11即時更新
      g.connect(gl); g.connect(gr);
      gl.connect(merger,0,0); gr.connect(merger,0,1);
      src.connect(g); merger.connect(musicGain);
      const stopAt = inst && inst.loop_length && !noLoop ? t + 3600 // loop無30秒上限
        : t + src.buffer.duration / rate + 0.05; // loop至下一音/搶佔，無2.2秒上限
      src.start(t); src.stop(stopAt + 0.05);
      cs.src = src; cs.gain = g; cs.note = ev.note; cs.inst = instIdx;
      state.sources.add(src); src.onended = () => { state.sources.delete(src);
        try { src.disconnect(); g.disconnect(); gl.disconnect(); gr.disconnect(); merger.disconnect(); } catch(e){} }; // 節點清理（v8 C45）
      // 效果14-9 retrigger：tick=param%speed 觸發一次（0x34725，v9 C2-05；param==speed 時 tick0）
      // 保留 eff5=1 使 loop 保持關閉（0x34731 重跑檢查，v9 C2-03）
      for (const [eff, param] of ev.eff || [])
        if (eff === 14 && (param >> 4) === 9 && (param & 15) > 0)
          if (depth < 2) trigger({...ev, eff: (ev.eff || []).filter(([e, q]) => e === 5 && q === 1),
                   instrument: 0}, t + ((param & 15) % spd) * tickSec, 0, depth + 1); // 遞迴上限（v10）
    }
    const schedule = () => {
      if (tracker !== state) return;
      const horizon = ctx.currentTime + 0.35;
      let guard = 0;
      while (true) {
        if (++guard > 4000) break; // duration 異常時不無限迴圈凍結頁面（v10）
        if (state.nextIdx >= events.length) {
          state.loopBase += duration - loopFrom;
          state.nextIdx = events.findIndex(e => e.time_sec >= loopFrom);
          if (state.nextIdx < 0) state.nextIdx = 0;
          // loop回捲不重置vol/pan/speed（0x34636只設order，v8 C37）
        }
        const ev = events[state.nextIdx];
        const t = state.startAt + state.loopBase + ev.time_sec -
          (state.loopBase > 0 ? loopFrom : 0);
        if (t > horizon) break;
        state.nextIdx++;
        const cs = chanState(ev.channel);
        let delay = 0;
        let pendingVol = null;
        for (const [eff, param] of ev.eff || []) {
          if (eff === 15 && param>=1 && param<64) state.speed=param; // eff15門檻0x40：<64 speed、>=64 tempo（0x34a64，v8 C38；tempo已含在提取器time_sec）
          if (eff === 12) pendingVol = Math.min(param, 255); // trigger後套用，不被樂器重置吃掉
          if ((eff===1||eff===2) && !ev.note && cs.src) { // 無note porta period域逐tick
            const PERIOD2=[1712,1616,1525,1440,1357,1281,1209,1141,1077,1017,961,907];
            const perOf=n=>PERIOD2[((n-1)%12+12)%12]>>Math.max(0,Math.floor((n-1)/12));
            const per0=perOf(cs.note||37), dir=eff===1?-1:1;
            const ts2=ev.tick_sec||state.rowSec/state.speed;
            for (let k=0;k<state.speed;k++) cs.src.playbackRate.setValueAtTime(
              perOf(37)/Math.max(1,per0+dir*param*(k+1)), t+k*ts2); }
          if (eff===14 && ((param>>4)===1||(param>>4)===2) && cs.src) { // fine porta period域微調（D39）
            const PERIOD3=[1712,1616,1525,1440,1357,1281,1209,1141,1077,1017,961,907];
            const perOf3=n=>PERIOD3[((n-1)%12+12)%12]>>Math.max(0,Math.floor((n-1)/12));
            const per=perOf3(cs.note||37)+(((param>>4)===1?-1:1)*(param&15));
            cs.src.playbackRate.setValueAtTime(perOf3(37)/Math.max(1,per), t); }
          if (eff===14 && ((param>>4)===0xA||(param>>4)===0xB) && !ev.note) {
            cs.vol = Math.max(0,Math.min(255,cs.vol+((param>>4)===0xA?1:-1)*(param&15)*4));
            if (cs.gain) cs.gain.gain.setValueAtTime(Math.max(cs.vol/255,0.0001),t); }
          if (eff === 11) { cs.pan = (param << 4) & 0xFF; // EXE 0x34979
            // row 起點立即套用到舊音，不等 delay（0x348c5 先觸發後 eff，v9 C2-04）
            if (cs.gl && cs.gr) { cs.gl.gain.setValueAtTime(cs.pan / 256, t);
              cs.gr.gain.setValueAtTime(1 - cs.pan / 256, t); } }
          if (eff === 14 && (param >> 4) === 0xD && (param & 15) > 0)
            delay = ((param & 15) % (ev.speed || state.speed)) *
              (ev.tick_sec || state.rowSec / state.speed); // 單欄即延遲、tick=param%speed（0x34163/0x3477a，v9 C2-05）
          if (eff === 10 && !ev.note) { // 逐tick階梯自tick0（v8 C33/C35）
            const dv = ((param>>4) ? (param>>4) : -(param&15)) * 4;
            const ts3=ev.tick_sec||state.rowSec/state.speed;
            for (let k=0;k<state.speed;k++) { cs.vol = Math.max(0, Math.min(255, cs.vol + dv));
              if (cs.gain) cs.gain.gain.setValueAtTime(Math.max(cs.vol/255, 0.0001), t + k*ts3); }
          }
        }
        if (ev.instrument && !ev.note) { // 只換樂器重置音量（0x34d43）
          const inst = data.instruments.find(x => x.index === ev.instrument);
          if (inst) { cs.inst = ev.instrument; cs.vol = inst.volume; }
        }
        const tonePorta=(ev.eff||[]).find(([e])=>e===3);
        if (ev.note && tonePorta && cs.src) { // tone porta不重觸發、記憶速度（D36）
          const param=tonePorta[1]||cs._portaSpeed||0; cs._portaSpeed=param;
          const PERIOD4=[1712,1616,1525,1440,1357,1281,1209,1141,1077,1017,961,907];
          const perOf4=n=>PERIOD4[((n-1)%12+12)%12]>>Math.max(0,Math.floor((n-1)/12));
          const from=perOf4(cs.note||37), to=perOf4(ev.note), tickSec=ev.tick_sec||state.rowSec/state.speed;
          for (let k=0;k<state.speed;k++) { const per=from+Math.sign(to-from)*Math.min(Math.abs(to-from),param*(k+1));
            cs.src.playbackRate.setValueAtTime(perOf4(37)/Math.max(1,per), t+delay+k*tickSec); } // 逐tick逼近clamp不過衝（0x347fc，v8 C34）
          cs.note=ev.note;
        } else if (ev.note) trigger(ev, t + delay);
        if (pendingVol !== null) { cs.vol = pendingVol;
          // eff12 row 起點先改舊音尾巴（0x34990，v9 C2-04），新音於 t+delay 沿用
          if (cs.gain) { cs.gain.gain.setValueAtTime(Math.max(cs.vol/255,0.0001), t);
            if (delay > 0) cs.gain.gain.setValueAtTime(Math.max(cs.vol/255,0.0001), t+delay); } }
        // eff11 已在上方 row 時點套用（v9 C2-04），此處不重複
      }
    };
    state.timer = setInterval(() => { // 長時間播放清已結束節點集合（v10）
      if (state.sources.size > 512) for (const s of [...state.sources])
        if (s.playbackState === 3) state.sources.delete(s);
      schedule(); }, 90);
    schedule();
  }
  function stopMusic(keepSong=false) {
    if (!keepSong) { currentSong = null; desiredSong = null; musicToken++; }
    if (!tracker) return;
    clearInterval(tracker.timer);
    for (const s of tracker.sources) { try { s.stop(); } catch (e) {}
      try { s.disconnect(); } catch (e) {} } // 停曲即斷節點不洩漏（v10）
    tracker.sources.clear();
    tracker = null;
  }
  return {
    ensure, loadSfx, playSfx, pick, playMusic, stopMusic, SONGS, THEME_SONGS, SFX_UNREACHED,
    preloadFrontendSfx() { return loadSfx([26, 30, 17, 0, 1]); }, // 前端確認26/面板30/環境17+開場預載（0x1f1a3，v15）
    testMusicSlots() { return TEST_MUSIC_SLOTS.map((s,i)=>({slot:i,...s})); },
    songZh(song) { return SONG_ZH[song] || song; },
    sfxSegmentInfo(i) { // 剩9段逐段原因（v11定案/v14複查60呼叫點無推翻）；測試模式仍可播全部67段
      const buf=sfxBuffers.get(i);
      return {index:i, name:SFX_NAMES[i]||"", playable:!SFX_UNREACHED[i], reason:SFX_UNREACHED[i]||"遊戲內可觸發",
        loaded:!!buf, seconds:buf?buf.duration:0, sampleRate:buf?buf.sampleRate:0,
        channels:buf?buf.numberOfChannels:0}; }, // 段長/取樣率供測試顯示（v15）
    async songInfo(song) { // 樂器數/時長/事件數供音效選項顯示（ARM表0x5ec8c四首全接）
      if (!SONGS.includes(song)) return null;
      if (!songInfoCache.has(song)) {
        try { const d = await Assets.json(`data/music/${song}.arm.json`);
          songInfoCache.set(song, {song, zh:SONG_ZH[song],
            instruments:(d.instruments||[]).length,
            seconds:Math.round(d.one_pass_sec||0),
            events:(d.events_one_pass||[]).length,
            channels:d.channels||0, patterns:d.patterns||0, order:d.order||0,
            effects:Object.keys(d.effect_names||{}).length,
            instrumentList:(d.instruments||[]).map(x=>x.index),
            panInit:d.pan_init||[], noteRange:d.note_range||[],
            channelNoteOn:d.channel_note_on||[], unusedInstruments:d.unused_instruments||[],
            effectHistogram:d.effect_histogram||{},
            effectList:Object.entries(d.effect_histogram||{}).map(([k,v])=>({eff:+k,zh:ARM_EFFECT_ZH[k]||("效果"+k),count:v})).sort((a,b)=>a.eff-b.eff),
            instrumentDetails:(d.instruments||[]).map(x=>({index:x.index,volume:x.volume,loop:!!x.loop_length}))}); // ARM 結構全接（v15/v18）
        } catch (e) { songInfoCache.set(song, null); } }
      return songInfoCache.get(song); },
    async allSongInfo() { return Promise.all(SONGS.map(s=>this.songInfo(s))); },
    sfxPlayableCount() { return 67 - Object.keys(SFX_UNREACHED).length; }, // 60/67（46/63忍者繩可達，v23）
    playThemeSong(theme) { const song = THEME_SONGS[theme]; if (song) playMusic(song); else if (theme==="mars") stopMusic(); return song || null; }, // v23火星缺檔停播不冒充
    preloadAllSfx() { return loadSfx(Array.from({length:67},(_,i)=>i)); }, // TEST 前預載67段（v11）
    sfxLoadedCount() { return sfxBuffers.size; },
    sfxLoadedIndices() { return [...sfxBuffers.keys()].sort((a,b)=>a-b); }, // 已載段清單（v15）
    async instrumentUsage(song) { const info=await this.songInfo(song); // 樂器逐首清單（v15）
      return info?info.instrumentList:[]; },
    stopTestMusic() { stopMusic(); }, // 音樂測試停止（v15）
    sfxUnreachedList() { return Object.entries(SFX_UNREACHED) // 不可達七段清單供介面顯示（v23）
      .map(([i,reason])=>({index:+i, reason})).sort((a,b)=>a.index-b.index); },
    async testSlotsInfo() { // 八槽逐槽曲目資訊，未附檔槽標示（v17）
      return Promise.all(TEST_MUSIC_SLOTS.map(async (s,i)=>({slot:i, ...s,
        info: s.song ? await this.songInfo(s.song) : null}))); },
    sfxPlayableIndices() { return Array.from({length:67},(_,i)=>i) // 可觸發58段清單（v17）
      .filter(i=>!SFX_UNREACHED[i]); },
    nextTestSong() { // 依原版0-07八槽循環，未附檔槽回傳song=null供介面標示（v14）
      const slot = testSongIdx % TEST_MUSIC_SLOTS.length; testSongIdx++;
      const s2 = TEST_MUSIC_SLOTS[slot];
      if (s2.song) playMusic(s2.song);
      return {slot, ...s2}; },
    scheduleAmbient17Spawn() { // 段17第二呼叫點 0x2cbb1：實體生成路徑 [0x21e224]==0 時播並設50（v12 匯出供 engine 精確觸發）
      loadSfx([17]).then(() => playSfx(17, 1)); },
    scheduleAmbient17() { // 段17：炸藥連鎖爆炸後計數器=50（0x29a74），歸零時 rand(0..7)==0
      // 才播（0x2a3ad-0x2a3f3）；推翻舊「計數器無寫入」結論，50 tick=1 秒（v11）
      clearTimeout(ambient17Timer);
      ambient17Timer = setTimeout(() => {
        if (Math.floor(Math.random() * 8) === 0) loadSfx([17]).then(() => playSfx(17, 1));
      }, 1000);
    },
    sfxNames() { return SFX_NAMES.slice(); }, // 67段名表（v18）
    sfxTriggerAudit() { // 觸發完整性：可觸發58＋不可達9逐段原因（60呼叫點複查，v18）
      return {total:67, playable:this.sfxPlayableCount(),
        unreached:this.sfxUnreachedList(),
        playableIndices:this.sfxPlayableIndices()}; },
    async armEffectAudit(song) { const info=await this.songInfo(song); if(!info) return null;
      const used=new Set(info.effectList.map(x=>x.eff));
      return {song, used:info.effectList,
        unused:Object.keys(ARM_EFFECT_ZH).map(Number).filter(e=>!used.has(e))
          .map(e=>({eff:e,zh:ARM_EFFECT_ZH[e]}))}; }, // 未用效果逐首標示不亂接（v18）
    qualityInfo() { return {quality, mixRate:quality*1000+5000}; }, // 混音率公式0x14c5d（v18）
    stopSfx() { for (let k=0;k<sfxChans.length;k++) // 離開音效選項停測試音（v18）
      if (sfxChans[k]) { try{sfxChans[k].stop();}catch(e){} sfxChans[k]=null; } },
    hasSfx(i) { return sfxBuffers.has(i); },
    frontendAudit() { // 前端音效盤點彙總供音效選項顯示（v19；TEST 0x50823/0x5083c）
      const a=this.sfxTriggerAudit(), q=this.qualityInfo();
      return {total:a.total, playable:a.playable, unreached:a.unreached,
        playableIndices:a.playableIndices, loaded:this.sfxLoadedCount(),
        loadedIndices:this.sfxLoadedIndices(), names:this.sfxNames(),
        slots:this.testMusicSlots().map(s=>({...s, zh:s.song?this.songZh(s.song):s.zh})),
        themeSongs:{...THEME_SONGS}, quality:q.quality, mixRate:q.mixRate,
        remaining:this.remainingAudit()}; }, // v20 剩餘追查彙總
    sfxRemaining() { return SFX_REMAINING.map(x=>({...x,callsites:x.callsites.slice()})); }, // 剩7段逐段結論（46/63已可達，v23）
    themes() { return THEMES.map(t=>({...t})); }, // 主題10項表（v20）
    themeInfo(i) { const t=THEMES[i]; return t?{...t}:null; },
    musicTable() { return MUSIC_TABLE.map(m=>({...m})); }, // 音樂12槽表（v20）
    missingSongs() { return MUSIC_TABLE.filter(m=>!m.present&&m.slot<7); }, // 缺檔3首 forst/mars/ariz（v20）
    splashSegmentForTheme(i) { const t=THEMES[i]; return t?t.splash:14; }, // 落水段分派（v20）
    playSplashForTheme(i,vol=1,worldX) { const seg=this.splashSegmentForTheme(i); // 供引擎落水呼叫（v20）
      return loadSfx([seg]).then(()=>playSfx(seg,vol,worldX)); },
    themeSongInfo(i) { const t=THEMES[i]; if(!t) return null; // 主題→曲目槽+2（v20）
      return {theme:t.zh,songSlot:t.songSlot,song:t.song,present:!!t.song,
        arm:MUSIC_TABLE[t.songSlot].arm}; },
    playThemeByIndex(i) { const info=this.themeSongInfo(i); // 缺檔不冒充其他曲（v20）
      if(info&&info.song) playMusic(info.song); return info; },
    loadingInfo() { return {...LOADING_INFO}; }, // LOADING缺檔資訊（v20）
    marsThemeInfo() { return {index:2,terrain:"image/pics/l2h.png",tab:"data/l2h.tab.json", // 火星可行性（v22）
      far:"image/mars/layer3.png",near:"image/mars/layer2.png",palette:"mars_coltab1",
      wave:"water",splash:65,song:null,songNote:"wo-mars 未附檔（字串0x5110a），不冒充其他曲",
      engineNote:"引擎 theme=mars 走 l2h+layer2/3+水面；落水段65/音樂需引擎配合 playSplashForTheme(2)"}; },
    remainingAudit() { return {sfx:this.sfxRemaining(),themes:this.themes(),
      music:this.musicTable(),missingSongs:this.missingSongs(),loading:this.loadingInfo(),
      playable:this.sfxPlayableCount(),total:67}; }, // 剩餘素材彙總（v20）
    resetSfx() { // 重匯入資源時清舊 buffer，避免新套缺段播舊套（v9 C3-12）；ui/engine 匯入後呼叫
      sfxBuffers.clear(); sfxLoading.clear(); songInfoCache.clear(); stopMusic(); // 曲目資訊/音樂同步清（v17）
      clearTimeout(ambient17Timer); testSongIdx = 0;
      for (let k = 0; k < sfxChans.length; k++)
        if (sfxChans[k]) { try { sfxChans[k].stop(); } catch (e) {} sfxChans[k] = null; } },
    setMusic(on) { musicOn = on;
      if (!on) { const keep = desiredSong; stopMusic(); desiredSong = keep; } // 關閉保留曲目供重開
      else if (desiredSong && !tracker) playMusic(desiredSong); },
    setSfx(on) { sfxOn = on; },
    setMusicVol(v) { musicVol = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.6));
      if (musicGain) musicGain.gain.value = musicVol; },
    setSfxVol(v) { sfxVol = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 1));
      if (sfxGain) sfxGain.gain.value = sfxVol; },
    setQuality(q) { quality = Math.max(0, Math.min(10, q | 0)); applyQuality(); },
    setSuppress(v) { suppressSfx = !!v; },
    get currentSong() { return currentSong; },
    get desiredSong() { return desiredSong; },
    get musicOn() { return musicOn; },
    get quality() { return quality; },
  };
})();
