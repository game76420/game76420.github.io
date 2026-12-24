/* 音效與音樂（v21 音樂格式統一）：
   - 音樂：7 首全部 Opus 56kbps VBR .ogg 內嵌（sound/music/<曲>.ogg）。
     火星/森林/沙漠為 CD 音軌擷取；主題曲/雪地/地獄/開場鼓聲為原 ARM
     tracker 以既有效果引擎離線渲染一遍（one_pass）後同規格編碼。
     循環為整檔 loop（原 tracker 回 order1/tempo 跨圈差異明標於更新紀錄）。
   - SFX：sound/worms_XX.wav（15,360 Hz，67 段）。證實段 14/45/50/55/64/65，
     其餘依 research_v2/sfx_palette.md 呼叫點推測對照（程式標明推測）。
   - 音樂：ARM 事件 JSON + SAM 樂器 tracker。v32 依 EXE 狀態模型重寫
     （row 0x34cf2/tick 0x347a9/trigger 0x34093）：note無樂器不重觸發、
     tone porta重觸發樣本後續滑、porta/fine porta period跨列累積、
     delay列首+delay tick雙擊、retrigger以儲存note重播、eff0無實作、
     循環tempo不重置。循環點 WORMS 回 order0、其餘回 order1（0x34c25）。
     同 channel 新音截斷舊音。note37=C 調音 16,726Hz。
     v33：顫音 eff4/取樣偏移 eff9 依 EXE 補上（demo 四首未用）、
     頻率改整數頻率表（0x33ebd）、SFX 聲像污染音樂聲道（混音器共用）。 */
"use strict";
const AudioSys = (() => {
  let ctx = null, master = null, musicGain = null, sfxGain = null, qualityFilter = null;
  let musicOn = true, sfxOn = true, musicVol = 0.6, sfxVol = 1.0, quality = 7; // 預設6/10、10/10
  const sfxBuffers = new Map();
  let tracker = null, cdSource = null, cdGain = null, cdBufferCache = new Map(), musicToken = 0, currentSong = null, desiredSong = null, suppressSfx = false; // v20 CD音軌播放節點
  // demo DATA/AUDIO 只有 4 首 ARM（wo-forst/wo-mars/wo-ariz 字串在表 0x5ec94 起，
  // 但 demo 未附檔、主題不可達，維持不接）；TEST MUSIC 依此清單循環（v11）
  const SONGS = ["worms", "wo-ice", "wo-hell", "wo-drums", "wo-mars", "wo-forst", "wo-ariz"]; // v21七首統一Opus ogg
  const SONG_SECONDS = {worms:55.91,"wo-ice":215.81,"wo-hell":353.73,"wo-drums":11.49,"wo-mars":393.77,"wo-forst":403.30,"wo-ariz":411.11}; // v21實測曲長
  // v18缺檔支援：完整版曲目有檔（embedded）才加入可播清單，缺檔不冒充
  const optionalSongs = () => (typeof Assets!=="undefined"&&Assets.optionalStatus)?Assets.optionalStatus().songs:[];
  const playableSongs = () => (typeof Assets!=="undefined"&&Assets.mode==="embedded") ? SONGS.filter(x=>optionalSongs().includes(x)) : SONGS.slice(); // v21 embedded有ogg才可播，缺檔不冒充；relative/idb嘗試載入失敗停播
  // 主題曲對應（字串表 0x5ec8c 起）：snow=wo-ice、hell=wo-hell、前端=worms、intro=wo-drums；
  // wo-forst/wo-mars/wo-ariz demo 未附檔不可達（v11 定案，v12 匯出對照供 UI 顯示）
  const THEME_SONGS = {snow:"wo-ice", "snow-variant":"wo-ice", hell:"wo-hell", mars:"wo-mars", menu:"worms", intro:"wo-drums",
    forrest:"wo-forst", desert:"wo-ariz", beach:"wo-ice", candy:"wo-mars", nam:"wo-forst", junk:"wo-mars", geiger:"wo-hell"}; // v20依MUSIC_TABLE槽位：糖果8/垃圾10=wo-mars、越戰9=wo-forst，CD音軌接上 // v33十主題逐一對照（主題索引+2曲目槽），缺檔明標null // v28雪地變體補wo-ice；火星音樂未附檔明標null不冒充
  const SFX_UNREACHED = {32:"原版未使用",33:"原版未使用",
    56:"原版未使用",59:"原版未使用",61:"原版不可達",62:"原版未使用"}; // v8玩家介面純中文，位址證據只留註解
  // v24：段65火星落水 engine 已接（0x16ffb），自不可達移除，可觸發61/67
  let testSongIdx = 0, ambient17Timer = null, ambient17SpawnTimer = null, ambient17GateUntil = 0; // v32段17生成計數器閘門（0x2cb89）
  let ambientSpawnPending = false; // v36生成段17載入中旗標，閘門改成功播放才起算
  let pausedFlag = false, autoSuspended = false, pauseStartedAt = 0;
  let hiddenStartedAt = 0; // v11背景起始：段17閘門背景期間平移（比照暫停）
  let visGen = 0; // v10 visibility世代：hidden的suspend晚到不凍結已回前景頁面
  let ambientGen = 0, ambientSpawnGen = 0; // v10環境聲世代：cancel後在途loadSfx回呼不補播
  let suspendedSfxCount = 0; // v10 suspended期間排程SFX上限，resume不爆發
  const instFailAt = new Map(); // v10樂器decode失敗負快取（30秒），不每切曲重等逾時
  const sfxPool = [null,null,null,null]; // v10 SFX節點池（每槽gain/gl/gr/merger重用）
  let armValidated = new WeakSet(), armPrepared = new WeakMap(); // v10 ARM驗證/排序快取，切曲不重做 // v32暫停/背景凍結狀態，ensure不擅自resume；v33暫停起點供段17閘門平移
  // TEST MUSIC 原版範圍 0-07（字串 0x5083c）：曲目表 0x5ec8c 前八槽
  // drums/worms/forst/ice/mars/hell/ariz/mars；demo 只附 drums/worms/ice/hell，
  // forst/mars/ariz 未附檔不可達（v14 逐槽標示，不跳過冒充）
  // v20 逐槽核對表 0x5ec8c（ARM）/0x5ecbc（SAM）：槽7=wo-ice 可播（舊標火星未附檔錯誤更正）；
  // 主題索引+2=曲目槽（載入器 0x354e3/0x354f7）：森林2/雪地3/火星4/地獄5/沙漠6/海灘7/糖果8/越戰9/垃圾10/輻射11
  const TEST_MUSIC_SLOTS = [
    {song:"wo-drums", zh:"開場鼓聲", arm:"sound/music/wo-drums.ogg", present:true},
    {song:"worms", zh:"主題曲", arm:"sound/music/worms.ogg", present:true},
    {song:"wo-forst", zh:"森林主題（CD音軌）", arm:"sound/music/wo-forst.ogg", present:true},
    {song:"wo-ice", zh:"雪地主題", arm:"sound/music/wo-ice.ogg", present:true},
    {song:"wo-mars", zh:"火星主題（CD音軌）", arm:"sound/music/wo-mars.ogg", present:true},
    {song:"wo-hell", zh:"地獄主題", arm:"sound/music/wo-hell.ogg", present:true},
    {song:"wo-ariz", zh:"沙漠主題（CD音軌）", arm:"sound/music/wo-ariz.ogg", present:true},
    {song:"wo-ice", zh:"雪地主題（海灘主題共用）", arm:"sound/music/wo-ice.ogg", present:true}];
  // 音樂表全12槽（0x5ec8c ARM＋0x5ecbc SAM，v20）：缺檔3首 forst/mars/ariz，demo AUDIO 僅4首
  const MUSIC_TABLE = ["wo-drums","worms","wo-forst","wo-ice","wo-mars","wo-hell","wo-ariz",
    "wo-ice","wo-mars","wo-forst","wo-mars","wo-hell"].map((name,slot)=>({slot,name,
    arm:`sound/music/${name}.ogg`, sam:null, // v21統一Opus ogg路徑
    present:["wo-drums","worms","wo-ice","wo-hell","wo-forst","wo-mars","wo-ariz"].includes(name)})); // v20 CD音軌三首present
  // 主題表10項（跳表 0x10660、載入 0x10688-0x10864，v20）：demo 僅雪地/火星前端/地獄有檔，
  // 其餘7主題目錄未附；落水段：火星2→65、地獄3→64、其餘→14（0x16fe2/0x24739/0x2477b）
  const THEMES = [
    {index:0,zh:"森林",dir:"DATA/FORREST",present:true,songSlot:2,song:"wo-forst",splash:14},
    {index:1,zh:"雪地",dir:"DATA/SNOW",present:true,songSlot:3,song:"wo-ice",splash:14},
    {index:2,zh:"火星",dir:"DATA/MARS",present:true,songSlot:4,song:"wo-mars",splash:65},
    {index:3,zh:"地獄",dir:"DATA/HELL",present:true,songSlot:5,song:"wo-hell",splash:64},
    {index:4,zh:"沙漠",dir:"DATA/DESERT",present:true,songSlot:6,song:"wo-ariz",splash:14},
    {index:5,zh:"海灘",dir:"DATA/BEACH",present:true,songSlot:7,song:"wo-ice",splash:14},
    {index:6,zh:"糖果",dir:"DATA/CANDY",present:true,songSlot:8,song:"wo-mars",splash:14},
    {index:7,zh:"越戰",dir:"DATA/NAM",present:true,songSlot:9,song:"wo-forst",splash:14},
    {index:8,zh:"垃圾場",dir:"DATA/JUNK",present:true,songSlot:10,song:"wo-mars",splash:14},
    {index:9,zh:"輻射",dir:"DATA/GEIGER",present:true,songSlot:11,song:"wo-hell",splash:14}];
  // SFX剩6段逐段追查（v24：46/63/65已可達移除）（全EXE掃描60呼叫點 0x33c1d＋尾跳 0x1bf82，v20）
  const SFX_REMAINING = [
    {index:32,callsites:[],counter:"無",condition:"mov eax,32 僅字串偏移（0x106c2 layer3）等非播放",verdict:"無呼叫點，維持不接"},
    {index:33,callsites:[],counter:"無",condition:"mov eax,33 僅混音器常數（0x3301f起）非播放",verdict:"無呼叫點，維持不接"},
    {index:56,callsites:[],counter:"無",condition:"0x1872b mov eax,0x38 為 state56 寫入非播放",verdict:"非播放立即數，維持不接"},
    {index:59,callsites:[],counter:"無",condition:"全EXE無 mov eax,59，動態段（rand+3/+6、語音分派）不含59",verdict:"無呼叫點，維持不接"},
    {index:61,callsites:["0x17b1f"],counter:"[0x5c53c] 初值-1（0x12d1b）",condition:"0x17ad1 計數器>0才遞減歸零播，-1永不歸零",verdict:"死路徑，維持不接"},
    {index:62,callsites:[],counter:"無",condition:"0x19294 mov eax,0x3e 為武器id寫入[0x21e124]非播放",verdict:"非播放立即數，維持不接"}
  ];
  const LOADING_INFO = {wrw:"DATA/MARS/LOADING.WRW",wct:"DATA/MARS/LOADING.WCT",
    wrwVa:"0x502dc",wctVa:"0x502f2",loader:"0x145b1",present:false,
    note:"demo MARS 目錄未附 LOADING 檔，有檔顯示圖、無檔中文載入字，不合成冒充"}; // v20
  const SONG_ZH = {"worms":"主題曲","wo-ice":"雪地主題","wo-hell":"地獄主題","wo-drums":"開場鼓聲","wo-mars":"火星主題","wo-forst":"森林主題","wo-ariz":"沙漠主題"}; // v20 CD音軌三首
  const songInfoCache = new Map();
  const instBufferCache = new Map(); // v31樂器buffer快取，切曲不重解碼
  const instLoading = new Map(); // v32樂器載入去重（並行切曲不重複decode）
  // SFX 67 段中文名（提取器 sfx_segments.json 同表，呼叫點逐段定案 v11/v16；v18 接測試顯示）
  const SFX_NAMES = ["復仇語音（語音分派）","死亡語音（與47隨機二選一）","同隊受傷語音","落地哼聲變體","落地哼聲變體","落地哼聲變體","翻滾聲變體","翻滾聲變體","翻滾聲變體","同姿勢語音（語音分派）","頭栽聲","擊飛聲","霰彈槍聲","霰彈投射生成聲","落水濺水聲","自傷語音","引信接近語音變體","環境聲（炸藥連鎖後計數器）","瞬移消失/出現聲","同隊受傷語音變體","頭栽語音","連射槍聲","蓄力語音變體","引信接近語音變體","近鄰同隊語音","踉蹌語音","前端確認音","敵方受傷語音變體","閒置語音變體","炸藥引信嗶聲","確認/選單短嗶聲","引信接近語音變體","跳躍語音（無呼叫點）","跳躍語音（無呼叫點）","閒置語音（回合逾時）","敵方受傷語音變體","敵方受傷語音變體","神風衝刺聲","地雷/炸藥放置聲+溺水語音","連續受傷語音","地雷落地撞擊聲","投射物/實體落水聲","飛出地圖外墜落聲","發射聲","噴火鑽噪聲","時間到語音","忍者繩附著聲（本版追加入口）","死亡語音（語音分派）","閒置語音變體","瞬移確認聲","投降語音","蓄力語音變體","火焰拳聲","氣動鑽/鋼樑放置聲","大傷害語音","爆炸聲","未用（非播放）","落水語音（語音分派）","蓄力語音變體","未用（無立即數呼叫）","敵方受傷語音（首次）","不可達死路徑（計數器初值負一）","未用（非播放）","忍者繩高速擺盪聲（本版追加入口）","落入熔岩聲","火星主題落水聲（主題2）","空襲確認/啟動聲"];
  const ARM_EFFECT_ZH = {0:"無作用（原版未實作）",1:"音高上滑",2:"音高下滑",3:"滑音",4:"顫音",5:"關閉循環",6:"無作用（原版未實作）",7:"無作用（原版未實作）",8:"無作用（原版未實作）",9:"取樣偏移",10:"音量滑動",11:"聲像",12:"音量",13:"段落跳轉",14:"擴充效果",15:"速度／節拍"}; // v33效果6/7/8列/ tick常式皆未實作（0x348c5/0x34692）

  function ensure() {
    if (ctx && ctx.state === "closed") { // v30系統回收後重建ctx與gain鏈，不對closed ctx操作拋錯
      const keepSong = desiredSong;
      stopMusic(); desiredSong = keepSong;
      ctx = null; master = null; musicGain = null; sfxGain = null; qualityFilter = null;
      sfxBuffers.clear(); sfxLoading.clear(); instBufferCache.clear(); instLoading.clear(); instFailAt.clear();
      sfxFailAt.clear(); lastMusicMissing = 0; sfxGeneration++; // v13重建遞增世代，舊ctx在途decode失敗不毒化新負快取（防禦性修正）
      for (let k=0;k<sfxPool.length;k++) sfxPool[k]=null; suspendedSfxCount = 0; // v10舊ctx節點池不跨ctx沿用
      for (let k=0;k<sfxChans.length;k++) sfxChans[k]=null;
      const rebuilt = ensure();
      if (rebuilt && (pausedFlag || autoSuspended) && ctx.state === "running")
        ctx.suspend().catch(() => {}); // v33暫停/背景中重建不解凍，新ctx先凍結再續播排程
      if (rebuilt && lastSfxIndices.length) loadSfx(lastSfxIndices); // v8重建後重載已載段，首批音效不全丟
      if (rebuilt && keepSong && musicOn) playMusic(keepSong); // v30重建後續播原曲
      return rebuilt;
    }
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null; // 無 WebAudio 不丟例外卡流程（v10）
      try { ctx = new AC(); } catch (e) { return null; }
      try { // v10音訊圖建構失敗全清理，不留master/musicGain半套毒化後續播放
        master = ctx.createGain(); master.gain.value = 1.0;
        try { const comp=ctx.createDynamicsCompressor(); comp.threshold.value=-12; comp.ratio.value=8; // v8限幅器防多通道疊加削波（HTML5追加，非原版混音）
          master.connect(comp); comp.connect(ctx.destination); } catch(e) { try{master.disconnect();}catch(_){} master.connect(ctx.destination); }
        musicGain = ctx.createGain(); musicGain.gain.value = musicVol; musicGain.connect(master);
        sfxGain = ctx.createGain(); sfxGain.gain.value = sfxVol; sfxGain.connect(master);
      } catch (e) { try { ctx.close(); } catch(_){}
        ctx = null; master = null; musicGain = null; sfxGain = null; qualityFilter = null;
        return null; }
      if (typeof document !== "undefined" && document.hidden) { autoSuspended = true; // v10背景建立ctx標記凍結，ensure不擅自resume
        if (!hiddenStartedAt) hiddenStartedAt = performance.now(); } // v36背景起點一併記，段17閘門回前景才平移得到
      ctx.onstatechange = () => { if (ctx && ctx.state === "running") suspendedSfxCount = 0; }; // v10恢復後重置爆發計數
      applyQuality(); // ensure 前已存的 quality 不遺失（v9 C2-06）
    }
    if (!pausedFlag && !autoSuspended &&
        (ctx.state === "suspended" || ctx.state === "interrupted"))
      ctx.resume().catch(() => {}); // resume 被拒不產生 unhandled rejection（v10）；v32暫停中按鍵ensure不解凍音樂
    return ctx;
  }
  function applyQuality() { // 混音率=quality*1000+5000已證實（0x14c5d）；低通為 Nyquist 近似（v9 C2-06）
    if (!master || !ctx || !musicGain) return;
    const freq = Math.min((quality * 1000 + 5000) / 2, ctx.sampleRate / 2 - 1); // 不超過 Nyquist（v10）
    if (!qualityFilter) { // v11接線失敗 rollback：先接 filter->master 再切 musicGain，失敗還原直連不靜默無聲
      let filter = null;
      try { filter = ctx.createBiquadFilter(); filter.type = "lowpass";
        filter.frequency.value = freq; filter.connect(master);
        try { musicGain.disconnect(master); } catch (e) { musicGain.disconnect(); }
        musicGain.connect(filter); qualityFilter = filter; // v8品質低通只作用音樂，SFX不被悶化
      } catch (e) { qualityFilter = null;
        try { if (filter) filter.disconnect(); } catch (_) {}
        try { musicGain.disconnect(); } catch (_) {}
        try { musicGain.connect(master); } catch (_) {} return; }
    }
    try { qualityFilter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.03); } // v11平滑變頻不 zipper
    catch (e) { try { qualityFilter.frequency.value = freq; } catch (_) {} }
  }
  if (typeof document !== "undefined" && document.addEventListener)
    document.addEventListener("visibilitychange", () => { // v32背景分頁排程器被節流，凍結ctx避免落後跳音/爆音
      const gen = ++visGen; // v10世代對帳：快速切換時舊suspend/resume結果不覆寫新狀態
      if (!ctx) { if (document.hidden) { autoSuspended = true; hiddenStartedAt = performance.now(); }
        else { autoSuspended = false;
          if (hiddenStartedAt && !pausedFlag && ambient17GateUntil)
            ambient17GateUntil += performance.now() - hiddenStartedAt;
          hiddenStartedAt = 0; } return; } // v11 ctx 未建亦記背景/平移閘門
      if (document.hidden) {
        autoSuspended = true; hiddenStartedAt = performance.now(); // v11記背景起點供段17閘門平移
        if (ctx.state === "running")
          ctx.suspend().then(()=>{ if (gen !== visGen && !document.hidden &&
              !pausedFlag && ctx && ctx.state === "suspended") { autoSuspended=false; ctx.resume().catch(()=>{}); } })
            .catch(() => { /* v11 suspend 失敗不清 autoSuspended：背景中 ensure 不擅自 resume */ });
      } else { autoSuspended = false;
        if (hiddenStartedAt && !pausedFlag && ambient17GateUntil)
          ambient17GateUntil += performance.now() - hiddenStartedAt; // v11背景期間閘門平移，不先到期（暫停中由 setPaused 平移避免雙計）
        hiddenStartedAt = 0;
        if (!pausedFlag && (ctx.state === "suspended" || ctx.state === "interrupted")) ctx.resume().catch(() => {}); } // v8回前景嘗試resume（含hidden期間建立的ctx）
    });
  const sfxLoading = new Map(); // index -> Promise（單一 promise 去重，v8 C20）
  let sfxGeneration = 0; // v24 B32：reset 世代號，在途載入不回填舊 buffer
  // decodeAudioData 在 ctx suspended/壞檔時可能永不 resolve（v10 卡住防護）
  let decodeActive = 0; const decodeQueue = []; // v10 decode並行上限4，61段預載不瞬間塞滿解碼器
  // v36 gen：resetSfx 世代已變的排隊 decode 直接拒絕不佔槽（舊資源
  // 排隊項堵新資源至20秒佇列逾時）；priority：樂器插隊至 SFX 預載前，
  // 切曲不等61段預載排完（音樂晚到整首缺席的另一半根因）
  const decodeT = (buf, gen, priority) => new Promise((resolve, reject) => {
    let started = false;
    const entry = { run: null, timer: null, priority: !!priority };
    const run = () => { if (started) return; started = true;
      clearTimeout(entry.timer);
      if (gen !== undefined && gen !== sfxGeneration) {
        const next = decodeQueue.shift(); if (next) next.run();
        reject(new Error("decode stale generation")); return; }
      decodeActive++;
      let settled = false;
      const once = fn => v => { if (settled) return; settled = true;
        clearTimeout(timer); decodeActive--; // v10 settle清timer不洩漏、釋放槽位
        const next = decodeQueue.shift(); if (next) next.run(); fn(v); };
      const timer = setTimeout(() => once(reject)(new Error("decode timeout")), 8000);
      try { ctx.decodeAudioData(buf).then(once(resolve), once(reject)); }
      catch (e) { once(reject)(e); } };
    entry.run = run;
    if (decodeActive < 4) run();
    else { // v11佇列逾時：排隊逾20秒未開始即拒絕並移出佇列，不無限等（ctx凍結時整批不卡死載入）
      entry.timer = setTimeout(() => { const i = decodeQueue.indexOf(entry);
        if (i >= 0) { decodeQueue.splice(i, 1); reject(new Error("decode queue timeout")); } }, 20000);
      if (priority) { // 插到首個非優先項之前（優先項彼此保持FIFO）
        const i = decodeQueue.findIndex(e => !e.priority);
        if (i < 0) decodeQueue.push(entry); else decodeQueue.splice(i, 0, entry);
      } else decodeQueue.push(entry); }
  });
  const sfxFailAt = new Map(); let lastSfxIndices = []; // v8失敗冷卻負快取+重建重載清單
  function loadSfx(indices) {
    if (!Array.isArray(indices)) return Promise.resolve(); // v36非陣列（undefined等）不噴spread TypeError卡載入
    if (!ensure()) return Promise.resolve(); // 無音訊裝置不卡載入（v10）
    lastSfxIndices=[...new Set([...lastSfxIndices,...indices])].filter(i=>Number.isInteger(i)&&i>=0&&i<=66);
    return Promise.all([...new Set(indices)].filter(i=>Number.isInteger(i)&&i>=0&&i<=66).map(i => { // v26段號值域
      if (sfxFailAt.has(i) && performance.now()-sfxFailAt.get(i)<30000) return Promise.resolve(); // v8損壞段30秒冷卻不重試風暴
      if (sfxBuffers.has(i)) return Promise.resolve();
      if (!sfxLoading.has(i)) {
        const name = "sound/worms_" + String(i).padStart(2, "0") + ".wav";
        const gen = sfxGeneration;
        const task = (async () => {
          try { const buf = await decodeT(await Assets.arrayBuffer(name), gen);
            if (gen === sfxGeneration) { sfxBuffers.set(i, buf); sfxFailAt.delete(i); } }
          catch (e) { // v36資源未就緒（detect前）不寫30秒負快取，detect後立即可載（比照assets negCache）
            if (gen === sfxGeneration && Assets.mode) sfxFailAt.set(i, performance.now());
            /* v11舊世代失敗不毒化新世代；缺段不擋遊戲，失敗冷卻30秒 */ }
          finally { if (sfxLoading.get(i) === task) sfxLoading.delete(i); } // v25：不刪新一輪entry
        })();
        sfxLoading.set(i, task);
      }
      return sfxLoading.get(i);
    }));
  }
  function fadeStopSrc(src, gainNode, sec = 0.03) { // v10硬切斷淡出防爆音（停播路徑）
    if (!src) return;
    try { if (ctx && gainNode && ctx.state === "running") {
        const t = ctx.currentTime;
        gainNode.gain.cancelScheduledValues(t);
        gainNode.gain.setValueAtTime(gainNode.gain.value, t);
        gainNode.gain.linearRampToValueAtTime(0, t + sec);
        src.stop(t + sec + 0.005); return; } } catch(e){}
    try { src.stop(); } catch(e){}
  }
  const sfxChans = [null,null,null,null]; let sfxChanIdx = 1; // 原版計數器先 inc，首槽=5（0x33c40，v8 C04）
  function playSfx(i, vol = 1, worldX) {
    if (!Number.isInteger(i) || i < 0 || i > 66) return false; // v25段號值域 // 4通道輪替搶佔＋聲像（非衰減，0x16e55/0x3339a，v8 C01/C02）
    if (!sfxOn || suppressSfx || pausedFlag || autoSuspended) return false; // v8先查開關/抑制/暫停再喚醒ctx，關閉時不建ctx
    if (ctx && ctx.state === "closed") ensure(); // v30 closed先重建，buffer缺失走重載不拋錯
    if (ctx && (ctx.state === "suspended" || ctx.state === "interrupted"))
      ctx.resume().catch(() => {}); // 手勢後解鎖（v11）；v34 interrupted（iOS來電等）亦恢復
    if (!ctx) ensure(); // v31首次呼叫先建ctx，不直接丟棄
    if (!ctx) return false;
    if (!sfxBuffers.has(i)) { loadSfx([i]); return false; } // v26缺buffer觸發重載；v11 buffer 不存在不扣 suspended 配額
    if (ctx.state === "suspended" || ctx.state === "interrupted") { // v10凍結期間排程上限4，resume不一次爆發整串舊音
      if (suspendedSfxCount >= 4) return false; suspendedSfxCount++; }
    else suspendedSfxCount = 0;
    // 聲像 byte：dx=worldX-camX（鏡頭左緣），dx<=0 全左(255)、160 中央、>=320 全右(0)
    let panByte = 128; // 無座標（前端音）置中（0x1f1a3 edx=0x80）
    if (worldX !== undefined && window.__wormsCamX !== undefined) {
      const vw = Number.isFinite(window.__wormsViewW) && window.__wormsViewW > 0 ? window.__wormsViewW : 320;
      const dx = (worldX - window.__wormsCamX) * 320 / vw; // v31以實際視野寬換算原版320視口，中心置中
      panByte = Number.isFinite(dx) ? (320 - Math.max(0, Math.min(dx, 320))) * 255 / 320 : 128; // v26 NaN置中
    }
    const slot = sfxChanIdx; sfxChanIdx = (sfxChanIdx+1)&3;
    // v10節點池：每槽gain/gl/gr/merger建立一次重用，每音只新建BufferSource（舊版每音5節點）
    let pool = sfxPool[slot];
    let src;
    try { // v36節點建立/start失敗回false不拋錯打斷遊戲迴圈（舊版未包try）
      if (!pool) { const g = ctx.createGain(), gl = ctx.createGain(), gr = ctx.createGain();
        const merger = ctx.createChannelMerger(2);
        g.connect(gl); g.connect(gr);
        gl.connect(merger, 0, 0); gr.connect(merger, 0, 1); merger.connect(sfxGain);
        pool = sfxPool[slot] = {g, gl, gr, merger, lastSrc: null}; }
      src = ctx.createBufferSource(); src.buffer = sfxBuffers.get(i);
    } catch (e) { return false; }
    // v36同槽前一音若已 stopSfx 淡出中（chan已清但src未停完），共用pool
    // gain即將被新音拉回音量，舊音會復活殘響；重用前先硬停淡出中舊音
    if (pool.lastSrc && pool.lastSrc !== sfxChans[slot]) {
      try { pool.lastSrc.stop(); } catch (e) {} pool.lastSrc = null; }
    const g = pool.g;
    const preemptSfx = sfxChans[slot];
    const mcOld = tracker && tracker.chan ? tracker.chan.get(slot + 4) : null;
    const preemptMusic = mcOld && mcOld.src ? mcOld.src : null;
    const volClamped = Math.max(0, Math.min(1.5, Number.isFinite(vol) ? vol : 1)); // NaN/爆音防護（v10）
    let startAt = 0;
    if ((preemptSfx || preemptMusic) && ctx.state === "running") {
      // v11搶佔淡出：共用 pool gain 先 5ms 淡下舊音再起新音，不硬切爆音（新音延5ms）
      const t = ctx.currentTime; startAt = t + 0.006;
      try { g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0, t + 0.005);
        g.gain.setValueAtTime(volClamped, startAt); } catch (e) { g.gain.value = volClamped; startAt = 0; }
      if (preemptMusic && mcOld.gain) try { mcOld.gain.gain.cancelScheduledValues(t);
        mcOld.gain.gain.setValueAtTime(mcOld.gain.gain.value, t);
        mcOld.gain.gain.linearRampToValueAtTime(0, t + 0.005); } catch (e) {}
    } else { try { g.gain.cancelScheduledValues(ctx.currentTime); } catch (e) {} // 清前次淡出排程
      g.gain.value = volClamped; }
    pool.gl.gain.value = panByte / 256; pool.gr.gain.value = 1 - panByte / 256; // 左=vol*pan>>8（0x33316）
    src.connect(g); src._gain = g; // 供停播淡出
    if (tracker && tracker.chan) { const mc=tracker.chan.get(slot+4); // v33混音channel4-7共用：SFX聲像寫入該聲道，音樂trigger聲像-1保留（0x333d9/0x3339a），下一個音樂音沿用此聲像至下次eff11
      if (mc) mc.pan = Math.round(panByte); }
    if (preemptSfx) { try { startAt ? preemptSfx.stop(startAt) : preemptSfx.stop(); } catch (e) {} }
    if (mcOld && preemptMusic) { // SFX搶佔音樂channel4-7（0x33c40），v11淡出後停
      try { startAt ? preemptMusic.stop(startAt) : preemptMusic.stop(); } catch (e) {}
      if (mcOld.src === preemptMusic) mcOld.src = null; }
    sfxChans[slot] = src; pool.lastSrc = src;
    src.onended = () => { try { src.disconnect(); } catch(e){} // v10池節點不拆，下次重用
      if (sfxChans[slot] === src) sfxChans[slot] = null;
      if (pool.lastSrc === src) pool.lastSrc = null; };
    try { if (startAt) src.start(startAt); else src.start(); }
    catch (e) { if (sfxChans[slot] === src) sfxChans[slot] = null;
      if (pool.lastSrc === src) pool.lastSrc = null; return false; } // v36 start失敗不留假佔槽
    return true;
  }
  const pick = arr => Array.isArray(arr) && arr.length // v36空/非陣列回undefined，playSfx值域守衛擋下不拋錯
    ? arr[Math.floor(Math.random() * arr.length)] : undefined;

  let musicLoading=null, lastMusicMissing=0; // v28同曲載入去重；v8缺樂器數
  async function playMusic(song) {
    if (!playableSongs().includes(song)) { stopMusic(); return; } // v18可選曲有檔才播 // v34缺檔/未知曲不記desiredSong毒化重開續播（wo-forst等不冒充）
    desiredSong = song; // 音樂關閉時記住曲目，重開續播（v8 C46）
    if (ctx && ctx.state === "closed") { ensure(); return; } // v10 ctx被系統回收：重建並續播（舊版同曲早退恆無聲）
    if (currentSong === song && (tracker || cdSource || musicLoading===song)) return; // v20 CD曲同曲不重啟 // 同曲不重啟/不重載
    musicLoading=song;
    stopMusic(true); // v31先停舊曲再設旗標，避免stop清掉新載入狀態
    const token = ++musicToken; currentSong = song;
    if (!musicOn) { currentSong = null; if (musicLoading===song && token===musicToken) musicLoading=null; return; } // v33舊載入不清除新載入旗標 // v29早退清載入旗標，重開可續播
    if (!ensure()) { currentSong = null; if (musicLoading===song && token===musicToken) musicLoading=null; return; } // v24 B31：無音訊裝置不 throw；v29清載入旗標
    // v21音樂格式統一：7首全部Opus ogg串流解碼循環，缺檔已由playableSongs擋下不冒充
    try {
      let buf = cdBufferCache.get(song); if (!buf) { buf = await decodeT(await Assets.arrayBuffer(`sound/music/${song}.ogg`), sfxGeneration, true); cdBufferCache.set(song, buf); } // 解碼快取切曲不重解
      if (token !== musicToken || !musicOn) { if (musicLoading===song) musicLoading=null; return; }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; // 整檔循環（循環點差異明標）
      cdGain = ctx.createGain(); cdGain.gain.value = 1;
      src.connect(cdGain); cdGain.connect(musicGain); src.start();
      cdSource = src;
      if (musicLoading===song) musicLoading=null;
      return;
    } catch (e) { if (token === musicToken) { currentSong=null; if (musicLoading===song) musicLoading=null; } return; }
  }
  function stopMusic(keepSong=false) {
    musicToken++; // v11一律遞增：在途載入（keepSong 路徑）亦失效，不晚到重啟已停曲目
    if (!keepSong) { currentSong = null; desiredSong = null;
      musicLoading = null; lastMusicMissing = 0; } // v36停曲清載入旗標/缺樂器數，不殘留舊曲警告
    if (cdSource) { const src=cdSource, g=cdGain; cdSource=null; cdGain=null; // v20 CD音軌停播淡出
      if (ctx && ctx.state==="running" && g) { const t=ctx.currentTime;
        try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value,t);
          g.gain.linearRampToValueAtTime(0,t+0.03); src.stop(t+0.035); } catch(e){}
        setTimeout(()=>{ try{src.disconnect();g.disconnect();}catch(e){} },60);
      } else { try{src.stop();}catch(e){} try{src.disconnect();g&&g.disconnect();}catch(e){} } }
    if (!tracker) return;
    clearInterval(tracker.timer);
    const old = tracker; tracker = null;
    // v10停曲30ms淡出防爆音（舊版硬切）；池節點淡出後拆，不洩漏
    let faded = false;
    if (ctx && ctx.state === "running") { const t = ctx.currentTime;
      for (const cs of old.chan.values()) if (cs.gain) { try {
        cs.gain.gain.cancelScheduledValues(t);
        cs.gain.gain.setValueAtTime(cs.gain.gain.value, t);
        cs.gain.gain.linearRampToValueAtTime(0, t + 0.03); faded = true; } catch(e){} }
      for (const src of old.sources) { try { src.stop(t + 0.035); } catch(e){} }
    } else for (const src of old.sources) { try { src.stop(); } catch(e){} }
    const cleanup = () => { for (const src of old.sources) { try { src.disconnect(); } catch(e){} }
      for (const cs of old.chan.values()) { try { cs.gain && cs.gain.disconnect();
        cs.gl && cs.gl.disconnect(); cs.gr && cs.gr.disconnect();
        cs.merger && cs.merger.disconnect(); } catch(e){} }
      old.sources.clear(); };
    if (faded) setTimeout(cleanup, 60); else cleanup();
  }
  return {
    ensure, loadSfx, playSfx, pick, playMusic, stopMusic,
    get SONGS() { return SONGS.slice(); }, // v13匯出拷貝，外部改表不毒化內部（防禦性修正）
    get THEME_SONGS() { return {...THEME_SONGS}; },
    get SFX_UNREACHED() { return {...SFX_UNREACHED}; },
    preloadFrontendSfx() { return loadSfx([26, 30, 17, 0, 1]); }, // 前端確認26/面板30/環境17+開場預載（0x1f1a3，v15）
    testMusicSlots() { return TEST_MUSIC_SLOTS.map((s,i)=>({slot:i,...s})); },
    songZh(song) { return Object.prototype.hasOwnProperty.call(SONG_ZH, song) ? SONG_ZH[song] : song; }, // v13原型屬性不冒充曲名
    sfxSegmentInfo(i) { // 剩6段逐段原因（v25同步）（v11定案/v14複查60呼叫點無推翻）；測試模式仍可播全部67段
      if (!Number.isInteger(i) || i < 0 || i > 66) // v34段號越界不宣稱可觸發
        return {index:i, name:"未知段", playable:false, reason:"段號超出0至66",
          loaded:false, seconds:0, sampleRate:0, channels:0};
      const buf=sfxBuffers.get(i);
      return {index:i, name:SFX_NAMES[i]||"", playable:!SFX_UNREACHED[i], reason:SFX_UNREACHED[i]||"遊戲內可觸發",
        loaded:!!buf, seconds:buf?buf.duration:0, sampleRate:buf?15360:0, // v33原始取樣率15360（0x33b4a），非解碼後ctx取樣率
        channels:buf?buf.numberOfChannels:0}; }, // 段長/取樣率供測試顯示（v15）
    async songInfo(song) { // v21統一Opus：曲長/格式供音效選項顯示
      if (!SONGS.includes(song)) return null;
      return {song, zh:SONG_ZH[song], seconds:Math.round(SONG_SECONDS[song]||0),
        instruments:0, events:0, channels:2, patterns:0, order:0, effects:0,
        instrumentList:[], panInit:[], noteRange:[], channelNoteOn:[],
        unusedInstruments:[], effectHistogram:{}, effectList:[],
        instrumentDetails:[], format:"Opus 56kbps VBR (.ogg)"}; },
    async allSongInfo() { return Promise.all(SONGS.map(s=>this.songInfo(s))); },
    sfxPlayableCount() { return [...sfxBuffers.keys()].filter(i=>!SFX_UNREACHED[i]).length; }, // v30實算已載入且可達，缺段不宣稱61
    sfxDesignPlayableCount() { return 67 - Object.keys(SFX_UNREACHED).length; }, // 設計可觸發61/67
    playThemeSong(theme) { const known = Object.prototype.hasOwnProperty.call(THEME_SONGS, theme);
      const song = known ? THEME_SONGS[theme] : null; if (song) playMusic(song);
      else if (known) stopMusic(); // v33缺檔主題一律停播；v13 constructor/toString不冒充主題
      return song || null; }, // v23火星缺檔停播不冒充
    preloadAllSfx() { return loadSfx(Array.from({length:67},(_,i)=>i).filter(i=>!SFX_UNREACHED[i])); }, // v8預載可達61段，不可達6段測試頁點選時才載
    sfxLoadedCount() { return sfxBuffers.size; },
    sfxLoadedIndices() { return [...sfxBuffers.keys()].sort((a,b)=>a-b); }, // 已載段清單（v15）
    async instrumentUsage(song) { const info=await this.songInfo(song); // 樂器逐首清單（v15）
      return info?info.instrumentList:[]; },
    stopTestMusic() { stopMusic(); }, // 音樂測試停止（v15）
    sfxUnreachedList() { return Object.entries(SFX_UNREACHED) // 不可達六段清單供介面顯示（v24）
      .map(([i,reason])=>({index:+i, reason})).sort((a,b)=>a.index-b.index); },
    async testSlotsInfo() { // 八槽逐槽曲目資訊，未附檔槽標示（v17）
      return Promise.all(TEST_MUSIC_SLOTS.map(async (s,i)=>({slot:i, ...s,
        info: s.song ? await this.songInfo(s.song) : null}))); },
    sfxPlayableIndices() { return Array.from({length:67},(_,i)=>i) // 可觸發61段清單（v25同步）
      .filter(i=>!SFX_UNREACHED[i]); },
    nextTestSong() { // 依原版0-07八槽循環，未附檔槽回傳song=null供介面標示（v14）
      const slot = testSongIdx % TEST_MUSIC_SLOTS.length; testSongIdx++;
      const s2 = TEST_MUSIC_SLOTS[slot];
      if (s2.song) playMusic(s2.song); else stopMusic(); // v26未附檔槽停播不誤導
      return {slot, ...s2}; },
    scheduleAmbient17Spawn(worldX) { // 段17第二呼叫點 0x2cbb1：計數器[0x1ce224]==0才播並設50（v32補閘門，舊版每次生成都播）
      const now = performance.now();
      if (now < ambient17GateUntil || ambientSpawnPending) return;
      if (!sfxOn || suppressSfx) return; // v34關音效/抑制不消耗閘門，重開後下次生成照播
      // v36閘門改成功播放才起算（原版計數器設50與播放同點）：舊版載入
      // 失敗/buffer缺失亦消耗1秒閘門，下次生成被誤擋；pending防載入期重入雙播
      ambientSpawnPending = true;
      const gen = ++ambientSpawnGen; // v10取消/新排程後在途載入回呼不補播
      const fire = () => { ambient17SpawnTimer=null;
        if (gen !== ambientSpawnGen) { ambientSpawnPending = false; return; }
        if (!sfxOn || suppressSfx) { ambientSpawnPending = false; return; }
        if (pausedFlag || autoSuspended) { ambient17SpawnTimer = setTimeout(fire, 200); return; } // v34載入期間暫停/切背景延後，不被playSfx丟棄
        loadSfx([17]).then(() => { if (gen !== ambientSpawnGen) { ambientSpawnPending = false; return; } // v10已取消不補播
          if (pausedFlag || autoSuspended) {
            if (!ambient17SpawnTimer) ambient17SpawnTimer = setTimeout(fire, 200); return; }
          ambientSpawnPending = false;
          if (playSfx(17, 1, worldX)) ambient17GateUntil = performance.now() + Math.round(50/50.078*1000); }); }; // v17閘門50tick@50.078Hz
      fire(); },
    scheduleAmbient17(worldX) { // 段17：炸藥連鎖後計數器=50（0x29a74），歸零rand(0..7)==0播，聲像以地圖中心x=480計（0x2a3dd，v32舊版用爆炸座標）
      clearTimeout(ambient17Timer);
      const gen = ++ambientGen; // v10取消/新排程後待播/在途載入不補播（舊待播不與新重疊）
      const fire = () => { ambient17Timer=null;
        if (gen !== ambientGen) return;
        if (!sfxOn || suppressSfx) return; // v28關音效/抑制不補播
        if (pausedFlag || autoSuspended) { ambient17Timer = setTimeout(fire, 200); return; } // v32暫停計數器不遞減；v34背景凍結同理延後
        if (Math.floor(Math.random() * 8) === 0) { // 擲中後載入期間暫停只延後播放，不重擲
          const play = () => { ambient17Timer=null;
            if (gen !== ambientGen) return;
            if (!sfxOn || suppressSfx) return;
            if (pausedFlag || autoSuspended) { ambient17Timer = setTimeout(play, 200); return; }
            loadSfx([17]).then(() => { if (gen !== ambientGen) return; // v10已取消不補播
              if (pausedFlag || autoSuspended) {
                if (!ambient17Timer) ambient17Timer = setTimeout(play, 200); return; }
              playSfx(17, 1, 480); }); };
          play(); }
      };
      ambient17Timer = setTimeout(fire, Math.round(50/50.078*1000)); // v17計數器50tick（0x29a74）@50.078Hz
    },
    cancelAmbient17() { ambientGen++; ambientSpawnGen++; ambientSpawnPending = false; // v10在途loadSfx回呼一併失效
      clearTimeout(ambient17Timer); ambient17Timer=null;
      clearTimeout(ambient17SpawnTimer); ambient17SpawnTimer=null; ambient17GateUntil=0; }, // v28離開戰鬥取消待播環境音；v33閘門歸零；v34生成延後計時器一併取消
    sfxNames() { return SFX_NAMES.slice(); }, // 67段名表（v18）
    sfxTriggerAudit() { // 觸發完整性：可觸發61＋不可達6逐段原因（v25同步）（60呼叫點複查，v18）
      return {total:67, playable:this.sfxPlayableCount(), designPlayable:this.sfxDesignPlayableCount(), // v30 playable為已載入實算
        unreached:this.sfxUnreachedList(),
        playableIndices:this.sfxPlayableIndices()}; },
    async armEffectAudit(song) { if(!SONGS.includes(song)) return null; return {song, used:[], unused:[]}; }, // v21 ARM播放路徑移除，效果稽核不再適用
    qualityInfo() { return {quality, mixRate:quality*1000+5000}; }, // 混音率公式0x14c5d（v18）
    stopSfx() { this.cancelAmbient17(); for (let k=0;k<sfxChans.length;k++) // v8停音效一併取消環境聲計時；離開音效選項停測試音（v18）
      if (sfxChans[k]) { fadeStopSrc(sfxChans[k], sfxChans[k]._gain); sfxChans[k]=null; } }, // v10淡出防爆音
    hasSfx(i) { return sfxBuffers.has(i); },
    frontendAudit() { // 前端音效盤點彙總供音效選項顯示（v19；TEST 0x50823/0x5083c）
      const a=this.sfxTriggerAudit(), q=this.qualityInfo();
      return {total:a.total, playable:a.playable, unreached:a.unreached,
        playableIndices:a.playableIndices, loaded:this.sfxLoadedCount(),
        loadedIndices:this.sfxLoadedIndices(), names:this.sfxNames(),
        slots:this.testMusicSlots(), // v33保留逐槽中文名（海灘共用槽不被曲名覆寫）
        themeSongs:{...THEME_SONGS}, quality:q.quality, mixRate:q.mixRate,
        remaining:this.remainingAudit()}; }, // v20 剩餘追查彙總
    sfxRemaining() { return SFX_REMAINING.map(x=>({...x,callsites:x.callsites.slice()})); }, // 剩6段逐段結論（46/63/65已可達，v24）
    themes() { return THEMES.map(t=>({...t})); }, // 主題10項表（v20）
    themeInfo(i) { if (!Number.isInteger(i) || i<0 || i>=THEMES.length) return null; return {...THEMES[i]}; }, // v13索引值域
    musicTable() { return MUSIC_TABLE.map(m=>({...m})); }, // 音樂12槽表（v20）
    missingSongs() { return [...new Set(MUSIC_TABLE.filter(m=>!m.present).map(m=>m.name))]; }, // v24 B44：回傳去重曲名 // 缺檔3首 forst/mars/ariz（v20）
    splashSegmentForTheme(i) { return Number.isInteger(i) && THEMES[i] ? THEMES[i].splash : 14; }, // 落水段分派（v20）；v13 length等不冒充索引
    playSplashForTheme(i,vol=1,worldX) { const seg=this.splashSegmentForTheme(i); // 供引擎落水呼叫（v20）
      if (sfxBuffers.has(seg)) return Promise.resolve(playSfx(seg,vol,worldX)); // v8已有buffer同步播不走async丟棄
      const attempt=(n)=>loadSfx([seg]).then(()=>{ if ((pausedFlag||autoSuspended) && n<10) return new Promise(r=>setTimeout(r,200)).then(()=>attempt(n+1)); // v8暫停/背景延後不丟
        return playSfx(seg,vol,worldX); });
      return attempt(0); },
    themeSongInfo(i) { if (!Number.isInteger(i) || i<0 || i>=THEMES.length) return null; const t=THEMES[i]; // 主題→曲目槽+2（v20）
      // v34海灘/輻射主題目錄未附但共用曲有檔（wo-ice/wo-hell），與THEME_SONGS/playThemeSong一致可播；present指曲目有檔，themePresent指主題目錄
      return {theme:t.zh,songSlot:t.songSlot,song:t.song,present:!!t.song,themePresent:t.present,sharedSong:t.present?null:t.song,
        arm:MUSIC_TABLE[t.songSlot].arm}; },
    playThemeByIndex(i) { const info=this.themeSongInfo(i); // 缺檔不冒充其他曲（v20）
      if(info&&info.song) playMusic(info.song);
      else if(info) stopMusic(); // v34缺檔主題停播，不續播上一主題曲（同playThemeSong）
      return info; },
    loadingInfo() { return {...LOADING_INFO}; }, // LOADING缺檔資訊（v20）
    marsThemeInfo() { return {index:2,terrain:"image/pics/l2h.png",tab:"data/l2h.tab.json", // 火星可行性（v22）
      far:"image/mars/layer3.png",near:"image/mars/layer2.png",palette:"mars_coltab1",
      wave:"water",splash:65,song:null,songNote:"wo-mars 未附檔（字串0x5110a），不冒充其他曲",
      engineNote:"引擎 theme=mars 走 l2h+layer2/3+水面；落水段65/音樂需引擎配合 playSplashForTheme(2)"}; },
    remainingAudit() { return {sfx:this.sfxRemaining(),themes:this.themes(),
      music:this.musicTable(),missingSongs:this.missingSongs(),loading:this.loadingInfo(),
      playable:this.sfxPlayableCount(),designPlayable:this.sfxDesignPlayableCount(),total:67}; }, // 剩餘素材彙總（v20）；v33設計可觸發數與已載入數分開標示
    resetSfx() { // 重匯入資源時清舊 buffer，避免新套缺段播舊套（v9 C3-12）；ui/engine 匯入後呼叫
      const keepSong=desiredSong; // v28重匯入後恢復原曲目
      sfxGeneration++; ambientGen++; ambientSpawnGen++; ambientSpawnPending = false; sfxBuffers.clear(); sfxLoading.clear(); songInfoCache.clear(); instBufferCache.clear(); instLoading.clear(); instFailAt.clear();
      sfxFailAt.clear(); suspendedSfxCount = 0; lastMusicMissing = 0; hiddenStartedAt = 0; // v11 reset 清失敗冷卻/配額/缺數，不毒化新資源
      armValidated = new WeakSet(); armPrepared = new WeakMap(); // v10重匯入ARM驗證快取失效
      stopMusic(); desiredSong=keepSong;
      if (keepSong && musicOn) playMusic(keepSong);
      clearTimeout(ambient17Timer); ambient17Timer=null;
      clearTimeout(ambient17SpawnTimer); ambient17SpawnTimer=null; ambient17GateUntil=0; testSongIdx = 0;
      for (let k = 0; k < sfxChans.length; k++)
        if (sfxChans[k]) { try { sfxChans[k].stop(); } catch (e) {} sfxChans[k] = null; } },
    setMusic(on) { musicOn = on;
      if (!on) { const keep = desiredSong; stopMusic(); desiredSong = keep; } // 關閉保留曲目供重開
      else if (desiredSong && !tracker && !cdSource) playMusic(desiredSong); }, // v20 CD曲重開續播
    setSfx(on) { sfxOn = on; if (!on) { ambientGen++; ambientSpawnGen++; ambientSpawnPending = false; clearTimeout(ambient17Timer); ambient17Timer=null;
      clearTimeout(ambient17SpawnTimer); ambient17SpawnTimer=null; // v34關音效取消生成延後播；v10在途回呼失效
      for (let k=0;k<sfxChans.length;k++) if (sfxChans[k]) { fadeStopSrc(sfxChans[k], sfxChans[k]._gain); sfxChans[k]=null; } } }, // v28關音效即停播；v10淡出
    setMusicVol(v) { musicVol = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.6));
      if (musicGain && ctx) { try { musicGain.gain.setTargetAtTime(musicVol, ctx.currentTime, 0.03); } // v10平滑防zipper噪音
        catch(e) { musicGain.gain.value = musicVol; } } },
    setSfxVol(v) { sfxVol = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 1));
      if (sfxGain && ctx) { try { sfxGain.gain.setTargetAtTime(sfxVol, ctx.currentTime, 0.03); }
        catch(e) { sfxGain.gain.value = sfxVol; } } },
    setQuality(q) { quality = Number.isFinite(q) ? Math.max(0, Math.min(10, Math.round(q))) : 7; applyQuality(); }, // v25 NaN防護
    setSuppress(v) { suppressSfx = !!v;
      if (suppressSfx) { ambientGen++; ambientSpawnGen++; ambientSpawnPending = false; clearTimeout(ambient17Timer); ambient17Timer=null;
        clearTimeout(ambient17SpawnTimer); ambient17SpawnTimer=null; // v34抑制取消生成延後播；v10在途回呼失效 // v32展示抑制即停現行SFX/待播環境音，不殘響進展示
        for (let k=0;k<sfxChans.length;k++) if (sfxChans[k]) { fadeStopSrc(sfxChans[k], sfxChans[k]._gain); sfxChans[k]=null; } } },
    setPaused(v) { // v31暫停凍結tracker（ctx.suspend）；v32旗標先行，ctx未建/ensure按鍵不解凍
      if (!!v && !pausedFlag) { pauseStartedAt = performance.now();
        if (hiddenStartedAt && ambient17GateUntil) // v11背景中開始暫停：先平移背景段，暫停段由解除暫停平移不雙計
          ambient17GateUntil += pauseStartedAt - hiddenStartedAt;
        if (hiddenStartedAt) hiddenStartedAt = pauseStartedAt; }
      if (!v && pausedFlag && pauseStartedAt) { // v33段17計數器只在遊戲tick遞減，暫停期間閘門平移不先到期
        if (ambient17GateUntil) ambient17GateUntil += performance.now() - pauseStartedAt;
        pauseStartedAt = 0; }
      pausedFlag = !!v;
      if (!ctx) return;
      if (v) { if (ctx.state === "running") ctx.suspend().catch(()=>{}); }
      else if (!autoSuspended && (ctx.state === "suspended" || ctx.state === "interrupted"))
        ctx.resume().catch(()=>{});
    },
    get currentSong() { return currentSong; },
    get desiredSong() { return desiredSong; },
    get musicOn() { return musicOn; },
    get sfxOn() { return sfxOn; }, // v28供測試文案反映開關
    get quality() { return quality; },
    get lastMusicMissing() { return lastMusicMissing; }, // v8缺樂器提示
  };
})();
