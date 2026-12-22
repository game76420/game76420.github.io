/* 資源載入：交付包不含原版素材。兩種來源擇一：
   1) 提取器輸出的 image/ sound/ data/ 放在遊戲根目錄 → 直接相對路徑載入。
   2) 在畫面選擇提取輸出資料夾 → 存入瀏覽器 IndexedDB，之後自動套用。 */
"use strict";
const Assets = (() => {
  let mode = null; // "relative" | "idb"
  // 關鍵檔驗證契約（v9 C3-01/07/11）：提取器 exit code、一鍵合併、detect/import 共用同一組
  const KEY_FILES = ["image/mars/logo3.png", "image/mars/worms.png",
    "image/mars/icons.png", "image/pics/l1h.png", "image/pics/l2h.png",
    "data/manifest.json"];
  const KEY_IMAGES = KEY_FILES.filter(k => k.endsWith(".png"));
  // v11 data 對照表接線：提取器輸出的 data/*.json 全部登記，loadDataTables 統一載入，
  // engine/ui 用 Assets.dataTable(name) 取用，不再只有 manifest/icons/sfx 三檔被讀。
  // legacy=demo 未載入遺留檔（FCOLTAB/L1S，EXE 無字串），載入供研究/顯示標明，不冒充原版流程。
  const DATA_TABLES = {
    manifest: "data/manifest.json", assetIndex: "data/asset_index.json",
    referenceTables: "data/reference_tables.json",
    iconsWeapons: "data/icons_weapons.json", sfxSegments: "data/sfx_segments.json",
    kodata: "data/kodata.json", wormsSpriteFrames: "data/worms_sprite_frames.json",
    waterFrames: "data/water_frames.json", lavaFrames: "data/lava_frames.json",
    l1hTab: "data/l1h.tab.json", l2hTab: "data/l2h.tab.json",
    l1sTabLegacy: "data/l1s.tab.json",
    marsPalette: "data/mars_coltab1.palette.json",
    marsPaletteRemap: "data/mars_coltab1_remap.palette.json",
    snowPalette: "data/snow_coltab1.palette.json",
    snowPaletteRemap: "data/snow_coltab1_remap.palette.json",
    hellPalette: "data/hell_coltab1.palette.json",
    hellPaletteRemap: "data/hell_coltab1_remap.palette.json",
    fcoltabLegacy: "data/mars_fcoltab.palette.json",
    logo1Palette: "data/mars_logo1.palette.json",
    logo2Palette: "data/mars_logo2.palette.json",
    logo3Palette: "data/mars_logo3.palette.json",
  };
  for (const c of "0123456789ab") // SC0-SCB 展示圖色盤（.WCT）
    DATA_TABLES["sc" + c + "Palette"] = `data/pics_sc${c}.palette.json`;
  for (const song of ["worms", "wo-drums", "wo-ice", "wo-hell"]) {
    DATA_TABLES[song + "Arm"] = `data/music/${song}.arm.json`;
    DATA_TABLES[song + "Instruments"] = `data/music/${song}.instruments.json`;
  }
  const dataCache = new Map(); // name -> Promise<json|null>
  // 匯入 IDB 時略過的 reference  bulk：逐幀/切片/indexed/MIDI 整圖已驅動，
  // 存 868 張逐幀只脹瀏覽器儲存；data 對照與 game 檔全保留（v11）
  // v15 修正：舊清單把 ui 實用的 palette 色票與 engine/ui 引用的
  // water/lava sheet 一併略過，IDB 模式破圖；改例外保留 game 色票/sheet，
  // 並略過 legacy（l1s/fcoltab，EXE 無字串 demo 未載入）省 IDB 空間。
  const GAME_PALETTE = new Set(["mars_coltab1","snow_coltab1","hell_coltab1",
    "mars_coltab1_remap","mars_logo1","mars_logo2","mars_logo3",
    ..."0123456789ab".split("").map(c => "pics_sc" + c)]);
  const REFERENCE_ONLY = [/^image\/mars\/worms_frames\//, /^image\/mars\/icons\//,
    /^image\/mars\/kodata\//, /^data\/indexed\//,
    /^data\/raw\//, /^data\/decompressed\//, /\.mid$/,
    /^data\/music\/[^/]+\.arm$/, /data\/indexed\/pics\/l1s\.bin/];  // v22變體檔入IDB
  const isReferenceOnly = path => {
    const m = path.match(/^image\/palette\/(.+)\.png$/);
    if (m) return !GAME_PALETTE.has(m[1]); // 未用色票（snow/hell remap）略過
    if (/_sheet\.png$/.test(path)) return false; // WATER 0x50004/lava 0x500d2 整表實用
    return REFERENCE_ONLY.some(r => r.test(path));
  };
  let lastDetect = null; // {relativeHalf, missing[], fileProtocol} 供 ui 顯示原因
  const blobUrls = new Map();
  const DB_NAME = "worms-html5-assets", STORE = "files";

  // v10 卡住防護：所有 fetch 加逾時，單檔 hang 不再卡死 boot/載入
  async function fetchT(path, ms = 8000, opts = {}) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ms);
    try { return await fetch(path, {...opts, signal: ctl.signal}); }
    catch (e) { if (e && e.name === "AbortError")
      throw new Error("資源讀取逾時：" + path + "（伺服器無回應，請重新整理）"); throw e; }
    finally { clearTimeout(timer); }
  }
  const withTimeout = (p, ms, msg) => Promise.race([p,
    new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);
  let dbPromise = null; // 快取單一連線，避免開局 170+ 條連線不 close（v9 C3-13）
  function idb() {
    if (!dbPromise) dbPromise = new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, 1);
      const timer = setTimeout(() => { dbPromise = null;
        rej(new Error("IndexedDB 開啟逾時（可能被其他分頁的舊連線擋住），請關閉其他遊戲分頁後重新整理。")); }, 5000);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onblocked = () => { clearTimeout(timer); dbPromise = null;
        rej(new Error("IndexedDB 被其他分頁擋住，請關閉其他遊戲分頁後重新整理。")); };
      r.onsuccess = () => { clearTimeout(timer);
        r.result.onversionchange = () => { r.result.close(); dbPromise = null; };
        res(r.result); };
      r.onerror = () => { clearTimeout(timer); dbPromise = null; rej(r.error); };
    });
    return dbPromise;
  }
  async function idbGet(key) {
    const db = await idb();
    return withTimeout(new Promise((res, rej) => {
      const tx = db.transaction(STORE);
      const q = tx.objectStore(STORE).get(key);
      q.onsuccess = () => res(q.result || null);
      q.onerror = () => rej(q.error);
      tx.onabort = () => rej(tx.error || new Error("IndexedDB 讀取中斷：" + key));
    }), 5000, "IndexedDB 讀取逾時：" + key + "（請關閉其他遊戲分頁後重新整理）");
  }
  async function idbPutAll(entries, onProgress) {
    // 單一 transaction 先 clear 再批次寫入：避免舊檔殘留混版（v8 C65）
    const db = await idb();
    await withTimeout(new Promise((res, rej) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      store.clear();
      let done = 0;
      for (const [key, blob] of entries) {
        const q = store.put(blob, key);
        q.onsuccess = () => { if (onProgress) onProgress(++done, entries.length); };
        q.onerror = () => rej(q.error); // 單筆失敗立即報，不等 tx 卡住
      }
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || new Error("IndexedDB 寫入中斷"));
    }), 120000, "IndexedDB 寫入逾時（2 分鐘），請關閉其他分頁後重試匯入");
  }

  function validManifest(j) { // 欄位與提取器實際輸出對齊（v9 C3-07；舊條件含不存在的 j.version）
    return !!j && typeof j.game === "string" && j.game.startsWith("Worms") &&
      typeof j.extractor_version === "string" && !!j.stats &&
      j.stats["總數"] >= 60 && !j.stats["失敗"] &&
      Array.isArray(j.resources) && j.resources.length >= 60;
  }
  function probeImage(path) {
    return new Promise(res => {
      const im = new Image();
      const timer = setTimeout(() => { im.src = ""; res(false); }, 4000); // 逾時取消下載（v10）
      im.onload = () => { clearTimeout(timer); res(true); };
      im.onerror = () => { clearTimeout(timer); res(false); };
      im.src = path;
    });
  }
  async function detect() {
    const fileProtocol = !/^https?:$/.test(location.protocol);
    lastDetect = {relativeHalf: false, missing: [], fileProtocol};
    if (!fileProtocol) {
      // 資源放對位置（http＋image/sound/data 在根目錄）→ 關鍵檔齊全直接 relative，不詢問
      let manifestOk = false;
      try {
        const r = await fetchT("data/manifest.json", 5000, {cache: "no-store"});
        if (r.ok) manifestOk = validManifest(await r.json().catch(() => null));
      } catch (e) { /* 繼續圖片探測 */ }
      const probes = await Promise.all(KEY_IMAGES.map(probeImage));
      const missing = KEY_IMAGES.filter((_, i) => !probes[i]);
      if (!missing.length && manifestOk) { mode = "relative"; warmUp(); return mode; }
      if (!missing.length && !manifestOk) {
        // 關鍵圖齊全但 manifest 缺/壞：仍可玩（data 對照檔非必要），直接進不詢問
        mode = "relative"; warmUp(); return mode;
      }
      if (missing.length < KEY_IMAGES.length || manifestOk) {
        // 半套 relative 不壓過完整 IDB（v9 C3-07）：記錄缺檔，續探 IDB
        lastDetect.relativeHalf = true; lastDetect.missing = missing;
      }
    }
    // file:// 維持 IDB 路徑：fetch 被擋，relative 進去會默默無聲（v9 C3-08）；
    // 提示訊息由 ui 依 Assets.notice 顯示。
    try {
      const probes = await withTimeout(Promise.all(KEY_FILES.map(k => idbGet(k))),
        8000, "IndexedDB 偵測逾時");
      if (probes.every(Boolean)) { mode = "idb"; warmUp(); return mode; }
    } catch (e) { /* 無 IndexedDB */ }
    return null;
  }

  /* 使用者選的資料夾：找出 image/ sound/ data/ 段落正規化路徑後存入 */
  async function importFolder(fileList, onProgress) {
    const byKey = new Map(); let dup = 0; // 去重：同路徑只留最後一個，計數警告（C3-11）
    for (const f of fileList) {
      const parts = (f.webkitRelativePath || f.name).split(/[\\/]/);
      // 取最後一個 image/sound/data 段（不分大小寫正規化，C3-11），避免上層同名誤判
      let i = -1;
      parts.forEach((p, idx) => { const q = p.toLowerCase();
        if (q === "image" || q === "sound" || q === "data") i = idx; });
      if (i < 0) continue;
      const key = parts.slice(i).map(p => p.toLowerCase()).join("/");
      if (byKey.has(key)) dup++;
      byKey.set(key, f);
    }
    let skippedReference = 0;
    const entries = [...byKey.entries()].filter(([k]) => {
      if (isReferenceOnly(k)) { skippedReference++; return false; } return true; });
    // 匯入前驗關鍵檔集合，不齊拒絕且不動既有 IDB（v9 C3-11：半套不可清掉舊完整資源）
    const missing = KEY_FILES.filter(k => !byKey.has(k) || !byKey.get(k).size); // 0 byte 關鍵檔視同缺檔（v10）
    if (missing.length || entries.length < 100)
      throw new Error("選取的資料夾不是完整提取輸出，缺少：" +
        (missing.join("、") || "檔案數不足（" + entries.length + "）") +
        "。請選提取器的輸出資料夾（原有已匯入資源未被更動）。");
    try { await idbPutAll(entries, onProgress); }
    catch (e) {
      if (e && (e.name === "QuotaExceededError" || /quota/i.test(e.message || "")))
        throw new Error("瀏覽器儲存空間不足，無法存入資源。請清除網站資料或改用 http.server 把 image/sound/data 放遊戲根目錄。");
      throw e;
    }
    mode = "idb";
    dataCache.clear(); jsonCache.clear(); warmPromise = null; warmUp();
    for (const u of blobUrls.values()) URL.revokeObjectURL(u); // 重匯入不洩漏 blob（C3-12）
    blobUrls.clear();
    if (navigator.storage && navigator.storage.persist)
      navigator.storage.persist().catch(() => {}); // 降低 IDB 被回收機率（C3-13）
    if (skippedReference) console.info("匯入略過 reference-only 逐幀/切片/indexed/MIDI " +
      skippedReference + " 檔（整圖已驅動，data 對照表全保留）。");
    if (dup) console.warn("匯入資料夾含重複路徑 " + dup + " 個，已取最後一份，請確認未選到含兩份輸出的上層資料夾。");
    return entries.length;
  }

  async function blob(path) {
    if (mode === "idb") {
      const b = await idbGet(path);
      if (!b) throw new Error("缺少資源：" + path);
      return b;
    }
    if (!/^https?:$/.test(location.protocol))
      throw new Error("本機檔案模式無法讀取 " + path + "：請用 http.server 開啟，或在設定畫面選擇提取輸出資料夾。");
    const r = await fetchT(path, 15000);
    if (!r.ok) throw new Error(`缺少資源：${path}（HTTP ${r.status}）`);
    return withTimeout(r.blob(), 15000, "資源下載逾時：" + path);
  }
  const urlPending = new Map(); // 並行同檔只讀一次（v10）
  async function url(path) {
    if (mode === "relative") return path;
    if (blobUrls.has(path)) return blobUrls.get(path);
    if (!urlPending.has(path)) urlPending.set(path,
      blob(path).then(b => { const u = URL.createObjectURL(b);
        blobUrls.set(path, u); return u; }).finally(() => urlPending.delete(path)));
    return urlPending.get(path);
  }
  async function image(path) {
    const img = new Image();
    img.src = await url(path);
    try { await withTimeout(img.decode(), 10000, "圖片解碼逾時：" + path); }
    catch (e) { // decode 失敗/逾時退回 load 事件判定，避免誤殺或卡死（v10）
      if (!img.complete || !img.naturalWidth)
        await withTimeout(new Promise((res, rej) => { img.onload = res;
          img.onerror = () => rej(new Error("缺少資源：" + path)); }),
          10000, "圖片載入逾時：" + path);
    }
    return img;
  }
  async function json(path) {
    if (jsonCache.has(path)) return jsonCache.get(path); // v14 warmUp 預載命中
    if (mode === "relative") {
      const r = await fetchT(path, 10000);
      if (!r.ok) throw new Error("缺少資源：" + path);
      return withTimeout(r.json(), 10000, "JSON 讀取逾時：" + path);
    }
    return JSON.parse(await (await blob(path)).text());
  }
  async function arrayBuffer(path) { return (await blob(path)).arrayBuffer(); }
  const jsonCache = new Map();
  function jsonCached(path) { // 同檔並行/重複讀只抓一次（v11）
    if (!jsonCache.has(path)) jsonCache.set(path, json(path).catch(e => {
      jsonCache.delete(path); throw e; }));
    return jsonCache.get(path);
  }
  async function optionalJson(path) { // 對照表缺失不擋開局，回 null 供呼叫端標待證據
    try { return await jsonCached(path); } catch (e) { return null; }
  }
  function loadDataTables(names) { // 不給 names 載全部登記表；回 {name: json|null}
    const list = names && names.length ? names : Object.keys(DATA_TABLES);
    return Promise.all(list.map(async n => {
      if (!DATA_TABLES[n]) return [n, null];
      if (!dataCache.has(n)) dataCache.set(n, optionalJson(DATA_TABLES[n]));
      return [n, await dataCache.get(n)];
    })).then(pairs => Object.fromEntries(pairs));
  }
  async function dataTable(name) {
    if (!DATA_TABLES[name]) return null;
    if (!dataCache.has(name)) dataCache.set(name, optionalJson(DATA_TABLES[name]));
    return dataCache.get(name);
  }
  async function assetIndex() { return dataTable("assetIndex"); }
  async function palette(name) { // 色盤對照：mars/snow/hell/logo1..3/sc0..b/fcoltabLegacy
    const t = await dataTable(name + "Palette") || await dataTable(name);
    return t && Array.isArray(t.colors) ? t.colors : null;
  }
  async function terrainTab(theme) { // snow=l1h.tab、hell=l2h.tab（EXE 0x5100e/0x5102e）
    return dataTable(theme === "hell" ? "l2hTab" : "l1hTab");
  }


  // v12：42 張 data 表逐張用途。driven=engine/audio 現行真正讀取驅動；
  // api=v14 起 detect/import 後 warmUp 自動載入驅動（色盤CSS/樂器/索引）；legacy=demo 未載入。
  const DATA_TABLE_USAGE = {
    manifest:"driven", referenceTables:"driven", iconsWeapons:"driven",
    sfxSegments:"driven", kodata:"driven", wormsSpriteFrames:"driven",
    waterFrames:"driven", lavaFrames:"driven", l1hTab:"driven", l2hTab:"driven",
    snowPaletteRemap:"driven", hellPaletteRemap:"driven",
    "wormsArm":"driven", "wo-drumsArm":"driven", "wo-iceArm":"driven", "wo-hellArm":"driven",
    assetIndex:"api", marsPalette:"api", marsPaletteRemap:"api",
    snowPalette:"api", hellPalette:"api",
    logo1Palette:"api", logo2Palette:"api", logo3Palette:"api",
    "wormsInstruments":"api", "wo-drumsInstruments":"api",
    "wo-iceInstruments":"api", "wo-hellInstruments":"api",
    l1sTabLegacy:"api", fcoltabLegacy:"api"  // v22追加變體表,
  };
  for (const c of "0123456789ab") DATA_TABLE_USAGE["sc"+c+"Palette"] = "api";
  const dataTableUsage = name => DATA_TABLE_USAGE[name] || null;
  const drivenDataTables = () => Object.keys(DATA_TABLE_USAGE)
    .filter(n => DATA_TABLE_USAGE[n] === "driven");
  const apiDataTables = () => Object.keys(DATA_TABLE_USAGE)
    .filter(n => DATA_TABLE_USAGE[n] === "api");
  // 只載真正驅動的 16 張，避免開局抓 42 張（含 12 張 SC 色盤）拖慢 boot（v12）
  const loadDrivenDataTables = () => loadDataTables(drivenDataTables());
  async function paletteRgb(name, index) { // 色盤第 index 色 [r,g,b]，越界回 null
    const colors = await palette(name);
    return colors && colors[index] ? colors[index].slice() : null;
  }
  async function paletteCss(name, index) {
    const c = await paletteRgb(name, index);
    return c ? `rgb(${c[0]},${c[1]},${c[2]})` : null;
  }
  // 主題色盤：COLTAB1 字串 SNOW 0x50059/MARS 0x5006b/HELL 0x500c0，xref 0x1070b 起
  const themePalette = theme => palette(
    theme === "hell" ? "hell" : theme === "mars" ? "mars" : "snow");
  const remapPalette = theme => dataTable(
    (theme === "hell" ? "hell" : theme === "mars" ? "mars" : "snow") + "PaletteRemap");
  const logoPalette = n => palette("logo" + n); // LOGO1/2.WCT 0x5031c/0x50344
  const scPalette = c => palette("sc" + c);     // sc0.wct 表 0x5e9c4 起
  async function preloadPalettes() { // 前端色盤一次載齊（logo+SC+主題），缺失不擋
    const names = ["marsPalette","snowPalette","hellPalette",
      "logo1Palette","logo2Palette","logo3Palette",
      ..."0123456789ab".split("").map(c => "sc"+c+"Palette")];
    return loadDataTables(names);
  }
  const SONGS = ["worms","wo-drums","wo-ice","wo-hell"]; // demo 附檔 4 首（表 0x5ec8c）
  const armSong = song => SONGS.includes(song) ? dataTable(song+"Arm") : Promise.resolve(null);
  async function instruments(song) { // 樂器表（原 reference，v12 改 api 驅動）
    const t = SONGS.includes(song) ? await dataTable(song+"Instruments") : null;
    return t && Array.isArray(t.instruments) ? t.instruments : null;
  }
  const samplePath = (song, index) =>
    `sound/music/${song}/${song}_inst${String(index).padStart(2,"0")}.wav`;
  async function instrumentUsage(song) { // 逐樂器 note-on 次數（events_one_pass 統計）
    const arm = await armSong(song); if (!arm) return null;
    const counts = {};
    for (const ev of arm.events_one_pass || [])
      if (ev.instrument) counts[ev.instrument] = (counts[ev.instrument]||0) + 1;
    return (arm.instruments||[]).map(i => ({index:i.index, notes:counts[i.index]||0,
      length:i.length, volume:i.volume, sample:samplePath(song,i.index)}));
  }
  const midiPath = song => `sound/music/${song}.mid`;   // MIDI 為提取器轉出研究檔，非原版
  const rawArmPath = song => `data/music/${song}.arm`;  // raw ARM 原檔複本，研究/重提取用
  // reference 逐格 → 整表裁切對照：遊戲用 sheet+rect 取代 868 逐幀/54 切片/4 kodata 切片
  const wormFrameRect = i => ({sheet:"image/mars/worms.png",
    sx:(i%20)*16, sy:Math.floor(i/20)*16, w:16, h:16});
  const iconRect = i => ({sheet:"image/mars/icons.png",
    sx:(i%13)*24, sy:Math.floor(i/13)*24, w:24, h:24});
  const kodataStripRect = i => ({sheet:"image/mars/kodata.png",
    sx:0, sy:i*14, w:288, h:14}); // 288x56/4條=14高（v16修正舊8）
  function referenceReplacement(path) { // reference 檔的整表替代來源，無則 null
    let m = path.match(/worms_frames\/frame_?(\d+)\.png$/);
    if (m) return wormFrameRect(+m[1]);
    m = path.match(/icons\/icon_?(\d+)\.png$/);
    if (m) return iconRect(+m[1]);
    m = path.match(/kodata\/strip(\d)\.png$/);
    if (m) return kodataStripRect(+m[1]);
    m = path.match(/water\/layer(\d)_frame(\d)\.png$/);
    if (m) return waveFrameRect("water", +m[1], +m[2]);
    m = path.match(/lava\/layer(\d)_frame(\d)\.png$/);
    if (m) return waveFrameRect("lava", +m[1], +m[2]);
    m = path.match(/^data\/indexed\/(.+)\.bin$/);
    if (m) return {sheet:"image/"+m[1]+".png",
      note:"indexed 為調色盤索引中間格式，整圖 PNG 已驅動，不需載入"};
    m = path.match(/^image\/palette\/(.+)\.png$/);
    if (m) return {data:"data/"+m[1]+".palette.json",
      note:"palette 色票圖，色值改讀 data/*.palette.json（Assets.palette）"};
    if (/_sheet\.png$/.test(path)) return {sheet:path,
      note:"水/熔岩整表 game 檔（v15 修正誤刪），slim/IDB 皆保留"};
    if (/\.mid$/.test(path)) return {note:"MIDI 轉出研究檔，遊戲播 ARM JSON+樂器 WAV"};
    if (/^data\/music\/[^/]+\.arm$/.test(path))
      return {note:"raw ARM 複本，遊戲讀 .arm.json"};
    return null;
  }
  async function manifestInfo() { // manifest 欄位驗證摘要，供 ui 顯示版本/分類
    const m = await dataTable("manifest"); if (!m) return null;
    return {version:m.extractor_version, game:m.game, slim:!!m.slim,
      drivenSummary:m.driven_summary || null,
      resourcesSummary:m.resources_summary || null,
      inventory:m.output_inventory || null,
      resources:Array.isArray(m.resources) ? m.resources.length : 0,
      sfxSummary:m.sfx_summary || null, musicSummary:m.music_summary || null,
      spriteSummary:m.sprite_summary || null,
      dataTablesPresent:m.data_tables_present || null,
      indexedSummary:m.indexed_summary || null, sheetMap:m.sheet_map || null,
      legacy:Object.keys(m.legacy_unloaded || {}),
      missing:(m.exe_referenced_missing || []).length,
      keyFiles:m.key_files || []};
  }
  async function assetUsageSummary() { // asset_index 分類計數（game/data/reference/legacy）
    const idx = await assetIndex();
    return idx ? {inventory:idx.inventory, total:(idx.files||[]).length,
      categories:idx.categories} : null;
  }

  async function referenceAudit() { // v19逐檔引用盤點（asset_index.reference_audit）
    const idx = await assetIndex(); if (!idx) return null;
    if (idx.reference_audit) return idx.reference_audit;
    const files = idx.files || [];  // 舊輸出退回推算
    return {total: files.length,
      referenced: files.filter(f => (f.referenced_by||[]).length).length,
      unreferenced: files.filter(f => !(f.referenced_by||[]).length
        && ["game","data"].includes(f.usage)).map(f => f.path)};
  }
  async function fileReference(path) { // 單檔被誰引用
    const idx = await assetIndex(); if (!idx || !idx.files) return null;
    return idx.files.find(f => f.path === path) || null;
  }
  async function unreferencedFiles() {
    const a = await referenceAudit(); return a ? a.unreferenced : null;
  }
  async function sfxSegment(i) {
    const t = await dataTable("sfxSegments");
    return t && t.segments ? t.segments[i] || null : null;
  }
  async function iconWeapon(i) {
    const t = await dataTable("iconsWeapons");
    return t && t.weapons ? t.weapons[i] || null : null;
  }
  async function animEntry(i) { // anim_table 0x5b38e 第 i 筆
    const t = await dataTable("referenceTables");
    const d = t && t.anim_table && t.anim_table.data;
    return d && d[i] ? {start:d[i][0],end:d[i][1],step:d[i][2],
      anchorX:d[i][3],anchorY:d[i][4],trigger:d[i][5]} : null;
  }
  async function stampMask(size) { // 圖章遮罩座標 0x29a94
    const t = await dataTable("referenceTables");
    const st = t && t.stamp_masks && t.stamp_masks.stamps;
    return st && st[size] ? st[size].slice() : null;
  }
  const waveFrameRect = (kind, layer, frame) => {
    if (!(layer>=0 && layer<5 && frame>=0 && frame<8)) return null; // 越界不給假rect
    return ({ // 216x11 5層x8幀（幀距0x948層距0x4a40）
    sheet: kind === "lava" ? "image/hell/lava_sheet.png" : "image/water_sheet.png",
    sx:0, sy:(layer*8+frame)*11, w:216, h:11}); };
  // v14：api24 表真正驅動。detect/import 成功後背景 warmUp：載齊 driven+api 表、
  // 色盤套 CSS 變數供介面取色、樂器/索引驗證摘要掛 window 並發事件。
  // 證據：COLTAB1 SNOW0x50059/MARS0x5006b/HELL0x500c0、LOGO WCT 0x5031c/0x50344、
  // sc0.wct表0x5e9c4、ARM表0x5ec8c。engine/ui 不呼叫 API 也能受惠（json 快取命中）。
  let warmPromise = null, warmSummary = null;
  function applyPaletteCss(name, colors) {
    if (!colors || typeof document === "undefined") return 0;
    const root = document.documentElement; let n = 0;
    colors.forEach((c, i) => { if (c) { root.style.setProperty(
      `--worms-pal-${name}-${i}`, `rgb(${c[0]},${c[1]},${c[2]})`); n++; } });
    root.dataset["wormsPal" + name[0].toUpperCase() + name.slice(1)] = String(n);
    return n;
  }
  async function verifyDriven() { // asset_index 逐檔核對 driven/api 是否齊全
    const idx = await assetIndex(); if (!idx || !idx.files) return null;
    const missing = [];
    for (const f of idx.files) {
      if (f.usage !== "game" && f.usage !== "data") continue;
      if (mode === "idb" && isReferenceOnly(f.path)) continue;
      try { if (mode === "idb") { if (!await idbGet(f.path)) missing.push(f.path); }
        else { const r = await fetchT(f.path, 5000, {method:"HEAD"});
          if (!r.ok) missing.push(f.path); } }
      catch (e) { missing.push(f.path); }
    }
    return {checked: idx.files.filter(f=>["game","data"].includes(f.usage)).length,
            missing};
  }
  function warmUp() {
    if (warmPromise || !mode) return warmPromise;
    warmPromise = (async () => {
      const tables = await loadDataTables(
        [...drivenDataTables(), ...apiDataTables()]);
      const loaded = Object.entries(tables).filter(([,v]) => v).map(([k]) => k);
      let cssVars = 0;
      for (const name of ["mars","snow","hell","logo1","logo2","logo3",
                          ..."0123456789ab".split("").map(c=>"sc"+c)]) {
        const colors = await palette(name).catch(() => null);
        cssVars += applyPaletteCss(name, colors);
      }
      const usage = {};
      for (const song of SONGS) usage[song] = await instrumentUsage(song).catch(() => null);
      warmSummary = {mode, tablesLoaded: loaded.length,
        tablesTotal: drivenDataTables().length + apiDataTables().length,
        paletteCssVars: cssVars,
        instruments: Object.fromEntries(Object.entries(usage).map(([k,v]) =>
          [k, v ? v.filter(i=>i.notes>0).length + "/" + v.length : null])),
        drivenRatio: await drivenRatio().catch(() => null),
        resources: await resourcesSummary().catch(() => null),
        samples: Object.fromEntries(await Promise.all(SONGS.map(async s =>
          [s, await sampleAudit(s).catch(() => null)]))),
        sfx: await sfxAudit().catch(() => null),
        music: await musicAudit().catch(() => null),
        sprite: await spriteAudit().catch(() => null),
        dataTables: await dataTableAudit().catch(() => null),
        indexed: await indexedInfo().catch(() => null),
        kodata: await kodataInfo().catch(() => null),
        inventory: await assetUsageSummary().catch(() => null),
        manifest: await manifestInfo().catch(() => null),
        fieldAudit: await dataFieldAudit().catch(() => null),
        referenceAudit: await referenceAudit().catch(() => null)};
      if (typeof window !== "undefined") {
        window.__wormsAssets = warmSummary;
        window.dispatchEvent(new CustomEvent("worms-assets-ready",
          {detail: warmSummary}));
      }
      return warmSummary;
    })().catch(e => { warmPromise = null; console.warn("素材預載失敗（不擋遊戲）", e); return null; });
    return warmPromise;
  }
  // v15：64 資源逐檔用途（manifest.resources 同源核對）
  async function resourceUsage(source) {
    const m = await dataTable("manifest"); if (!m || !m.resources) return null;
    const r = m.resources.find(x => x.source === source);
    return r ? {source:r.source, usage:r.usage, status:r.status,
      outputs:r.outputs, outputUsage:r.output_usage,
      legacyEvidence:r.legacy_evidence || null} : null;
  }
  async function resourcesSummary() { // 61 game + 3 legacy（FCOLTAB/L1S/L1S.TAB）
    const m = await dataTable("manifest"); if (!m) return null;
    if (m.resources_summary) return m.resources_summary;
    const rs = m.resources || [];
    return {total:rs.length,
      game:rs.filter(r => r.usage === "game").length,
      legacy:rs.filter(r => r.usage === "legacy").map(r => r.source)};
  }
  async function drivenRatio() { // asset_index driven 比例（slim 應為 1）
    const idx = await assetIndex(); if (!idx || !idx.files) return null;
    const driven = idx.files.filter(f => f.driven).length;
    return {driven, total:idx.files.length,
      ratio:idx.files.length ? driven / idx.files.length : 0, slim:!!idx.slim};
  }
  async function sampleAudit(song) { // ARM sample 逐樂器：使用/loop/總長核對 SAM
    const arm = await armSong(song); if (!arm) return null;
    const usage = await instrumentUsage(song);
    const loops = (arm.instruments || []).filter(i => i.loop_length)
      .map(i => i.index);
    return {song, instruments:(arm.instruments || []).length,
      used:usage ? usage.filter(i => i.notes > 0).length : 0,
      unused:usage ? usage.filter(i => !i.notes).map(i => i.index) : [],
      loopInstruments:loops, samBytes:arm.sam_total_from_table || null,
      onePassSec:arm.one_pass_sec || null};
  }
  const legacyDataTables = () => Object.keys(DATA_TABLE_USAGE)
    .filter(n => DATA_TABLE_USAGE[n] === "legacy");
  const loadLegacyDataTables = () => loadDataTables(legacyDataTables());
  async function legacyInfo() { // demo 未載入遺留檔說明（不冒充原版流程）
    const m = await dataTable("manifest");
    return {tables:legacyDataTables(),
      unloaded:m ? m.legacy_unloaded || {} : {},
      forensics:m ? m.legacy_forensics || null : null,
      note:"FCOLTAB/L1S：demo未載入，v22作HTML5追加變體入slim（標追加）"};
  }
  async function legacyForensics() { // v20 FCOLTAB/L1S格式鑑識（manifest實檔計算）
    const m = await dataTable("manifest");
    return m ? m.legacy_forensics || null : null;
  }
  async function referenceBreakdown() { // v20 reference966逐類分解
    const m = await dataTable("manifest");
    return m ? m.reference_breakdown || null : null;
  }
  async function marsThemeAudit() { // v22 MARS主題完整性（缺land1/mlayer/snot/音樂）
    const m = await dataTable("manifest");
    return m ? m.mars_theme_audit || null : null;
  }
  async function finalAudit() { // v23最終盤點（manifest.final_audit，舊輸出退回彙總）
    const m = await dataTable("manifest"); if (!m) return null;
    if (m.final_audit) return m.final_audit;
    const rs = m.resources_summary || {}, ra = m.reference_audit || {};
    return {resources_total:rs.total, resources_game:rs.game,
      resources_legacy:rs.legacy, output_files:ra.total,
      referenced_files:ra.referenced,
      unreferenced_game_data:ra.unreferenced_game_data || [],
      conclusion:"舊提取輸出彙總，建議重新提取取得final_audit"};
  }
  async function variantInfo() { // v22 FCOLTAB/L1S追加變體（非原版流程，標追加）
    const [tab, pal] = await Promise.all([dataTable("l1sTabLegacy"),
      dataTable("fcoltabLegacy")]);
    return {addition:true,
      snowTerrainVariant:{image:"image/pics/l1s.png", tab:tab || null,
        note:"雪地地形變體960x400，高度表960筆，與L1H可互換"},
      frontendPaletteVariant:{image:"image/palette/mars_fcoltab.png",
        palette:pal || null, note:"前176洋紅保留，填主題色作前端色盤變體"}};
  }
  // v16 音效/音樂/sprite 稽核：與提取器 v15 新欄位同源，舊輸出自動退回推算
  const SFX_UNREACHED = {32:"跳躍語音無呼叫點",33:"跳躍語音無呼叫點",
    56:"立即數為state/武器id非播放",59:"無立即數呼叫",
    61:"計數器初值-1死路徑(0x12d1b)",62:"立即數為state/武器id非播放"};
  // v23：46/63忍者繩追加入口可達、65火星落水條件可達，不再列不可達
  async function sfxAudit() { // 60/67可觸發（+65火星條件）；段1/13/17/46/63已接上
    const t = await dataTable("sfxSegments"); if (!t) return null;
    const segs = t.segments || [];
    return {segments:segs.length, sampleRate:t.sample_rate || 15360,
      playable:t.playable_count ?? segs.filter(x=>x.reachable!==false).length,
      unreached:segs.filter(x=>x.reachable===false || SFX_UNREACHED[x.index])
        .map(x=>({index:x.index, reason:x.unreached_reason||SFX_UNREACHED[x.index]})),
      totalSeconds:Math.round(segs.reduce((a,x)=>a+(x.seconds||0),0)*10)/10};
  }
  async function sfxReachable(i) { return !SFX_UNREACHED[i]; }
  async function musicAudit() { // 曲目表0x5ec8c八槽，demo附4首
    const m = await manifestInfo();
    const songs = {};
    for (const song of SONGS) songs[song] = await sampleAudit(song).catch(()=>null);
    return {present:SONGS.slice(), slots:8,
      missing:(m && m.musicSummary && m.musicSummary.missing) ||
        ["wo-forst","wo-mars","wo-ariz"], songs};
  }
  async function armAudit(song) { // ARM checks/effects/order 核對
    const arm = await armSong(song); if (!arm) return null;
    return {song, channels:arm.channels, patterns:arm.patterns,
      order:(arm.order||[]).length, effects:arm.effects_used || [],
      panInit:arm.pan_init || null, noteRange:arm.note_range || null,
      instrumentUsage:arm.instrument_usage || null,
      unusedInstruments:arm.unused_instruments || [],
      effectHistogram:arm.effect_histogram || null,
      channelNoteOn:arm.channel_note_on || null,
      checks:arm.checks || null, onePassSec:arm.one_pass_sec || null,
      noteOn:arm.note_on_expanded || null};
  }
  async function spriteAudit() { // 868非空格/92空；anim_states對照覆蓋
    const t = await dataTable("wormsSpriteFrames"); if (!t) return null;
    const frames = t.frames || [], non = frames.filter(f=>f.nonempty);
    const inAnim = non.filter(f=>(f.anim_states||[]).length);
    return {cells:frames.length, nonempty:t.nonempty_count ?? non.length,
      empty:t.empty_count ?? frames.length-non.length,
      animCovered:inAnim.length,
      notInAnim:non.filter(f=>!(f.anim_states||[]).length).map(f=>f.index)};
  }
  async function frameStates(i) { // sprite格所屬anim state清單
    const t = await dataTable("wormsSpriteFrames");
    const f = t && (t.frames||[])[i];
    return f ? {index:i, nonempty:!!f.nonempty, states:f.anim_states||[],
      rect:wormFrameRect(i)} : null;
  }
  async function kodataInfo() { // kodata.json strip rects/segments（v17提取器）
    const t = await dataTable("kodata"); if (!t) return null;
    return {size:t.size, strips:t.strips, stripH:t.strip_h || 14,
      stripRects:t.strip_rects || [0,1,2,3].map(i=>kodataStripRect(i)),
      segments:t.segments || null, drawRule:t.draw_rule || null};
  }
  const indexedPath = rel => "data/indexed/" +
    rel.replace(/\.[^.]+$/, "").toLowerCase() + ".bin";
  async function indexedInfo() { // indexed31檔中間格式，slim不含（整圖已驅動）
    const m = await manifestInfo();
    return (m && m.indexedSummary) ||
      {files:31, usage:"reference", slimIncluded:false};
  }
  async function dataTableAudit() { // 42表登記 vs 實際載入（slim legacy2不在）
    const tables = await loadDataTables();
    const by = u => Object.keys(DATA_TABLE_USAGE).filter(n=>DATA_TABLE_USAGE[n]===u)
      .map(n=>({name:n, loaded:!!tables[n]}));
    return {driven:by("driven"), api:by("api"), legacy:by("legacy"),
      loaded:Object.values(tables).filter(Boolean).length,
      registered:Object.keys(DATA_TABLE_USAGE).length};
  }
  async function resourceOutputs(source) { // 64資源逐檔：slim實檔 vs 略過清單
    const m = await dataTable("manifest"); if (!m || !m.resources) return null;
    const r = m.resources.find(x=>x.source===source); if (!r) return null;
    return {source:r.source, usage:r.usage, outputs:r.outputs || [],
      removedSlim:r.outputs_removed_slim || [], outputUsage:r.output_usage || {}};
  }
  async function remapAudit(theme) { // palette remap稽核（EXE 0x10528前176色）
    const t = await remapPalette(theme); if (!t) return null;
    return {theme:t.theme || theme, themeId:t.theme_id ?? null,
      coefficients:t.coefficients || null, changedColors:t.changed_colors ?? null,
      tailUnchanged:t.tail_unchanged ?? null, distinctColors:t.distinct_colors ?? null,
      evidence:t.evidence || "EXE 0x10528"};
  }
  async function paletteAudit(name) { // 色盤重複/黑索引稽核
    const t = await dataTable(name + "Palette"); if (!t) return null;
    return {name, colorCount:t.color_count ?? (t.colors||[]).length,
      distinctColors:t.distinct_colors ?? null,
      duplicateColors:t.duplicate_colors ?? null,
      blackIndices:t.black_indices || [], transparentIndex:t.transparent_index ?? 128};
  }
  async function loopAudit(song) { // ARM loop逐樂器：尾端exact/比例/零音量
    const arm = await armSong(song); if (!arm) return null;
    const inst = arm.instruments || [];
    return {song, loopInstruments:arm.loop_instruments ||
        inst.filter(i=>i.loop_length).map(i=>i.index),
      zeroVolume:arm.zero_volume_instruments ||
        inst.filter(i=>i.volume===0).map(i=>i.index),
      lowVolume:arm.low_volume_instruments || [],
      byte7:arm.byte7 ?? null, storedRatio:arm.stored_ratio ?? null,
      loops:inst.filter(i=>i.loop_length).map(i=>({index:i.index,
        loopStart:i.loop_start, loopLength:i.loop_length,
        loopRatio:i.loop_ratio ?? null, endExact:i.loop_end_exact ?? null,
        volumeNorm:i.volume_norm ?? null}))};
  }
  async function manifestAudit() { // manifest交叉稽核摘要
    const m = await dataTable("manifest"); if (!m) return null;
    return m.audit_summary || {resourcesTotal:(m.resources||[]).length,
      note:"舊提取輸出無audit_summary，請以提取器v17重提取"};
  }
  async function dataFieldAudit() { // data表欄位未用盤點彙總
    const [snow,hell,mars] = await Promise.all(
      ["snow","hell","mars"].map(t=>remapAudit(t).catch(()=>null)));
    const loops = {};
    for (const s of SONGS) loops[s] = await loopAudit(s).catch(()=>null);
    return {remap:{snow,hell,mars}, loops,
      manifest:await manifestAudit().catch(()=>null),
      palettes:Object.fromEntries(await Promise.all(
        ["mars","snow","hell"].map(async n=>[n,await paletteAudit(n).catch(()=>null)])))};
  }
  async function fontSpec(name) {
    const t = await dataTable("referenceTables");
    return t && t.fonts ? t.fonts[name] || null : null;
  }

  return {detect, importFolder, image, json, jsonCached, optionalJson,
          loadDataTables, loadDrivenDataTables, dataTable, dataTableUsage,
          drivenDataTables, apiDataTables, assetIndex, assetUsageSummary,
          palette, paletteRgb, paletteCss, themePalette, remapPalette,
          logoPalette, scPalette, preloadPalettes, armSong, instruments,
          instrumentUsage, samplePath, midiPath, rawArmPath, songs:SONGS.slice(),
          wormFrameRect, iconRect, kodataStripRect, referenceReplacement,
          manifestInfo, sfxSegment, iconWeapon, animEntry, stampMask, fontSpec,
          resourceUsage, resourcesSummary, drivenRatio, sampleAudit,
          legacyDataTables, loadLegacyDataTables, legacyInfo, legacyForensics,
          referenceBreakdown, marsThemeAudit, variantInfo, finalAudit,
          sfxAudit, sfxReachable, musicAudit, armAudit, spriteAudit, frameStates,
          kodataInfo, indexedPath, indexedInfo, dataTableAudit, resourceOutputs,
          remapAudit, paletteAudit, loopAudit, manifestAudit, dataFieldAudit,
          referenceAudit, fileReference, unreferencedFiles,
          sfxUnreached: {...SFX_UNREACHED},
          waveFrameRect, warmUp, verifyDriven, applyPaletteCss,
          get warmSummary() { return warmSummary; },
          terrainTab,
          dataTables: {...DATA_TABLES}, isReferenceOnly, arrayBuffer, url,
          clearCache() { for (const u of blobUrls.values()) URL.revokeObjectURL(u);
            blobUrls.clear(); urlPending.clear();
            dataCache.clear(); jsonCache.clear();
            warmPromise = null; warmSummary = null; }, // v15 清 warm 狀態避免舊摘要
          keyFiles: KEY_FILES.slice(),
          get mode() { return mode; },
          get lastDetect() { return lastDetect; },
          get notice() { // ui 顯示用：file:// 或半套 relative 的原因（v9 C3-07/08）
            if (lastDetect && lastDetect.fileProtocol && mode !== "idb")
              return "本機檔案模式（file://）：瀏覽器擋下資源讀取。請在遊戲資料夾執行 python -m http.server 後開 http://localhost:8000，資源放對位置會直接進遊戲；或在此選擇提取輸出資料夾存入瀏覽器。";
            if (lastDetect && lastDetect.relativeHalf)
              return "偵測到遊戲根目錄有半套資源，缺少：" + lastDetect.missing.join("、") +
                "。請補齊 image/sound/data，或刪除半套後選擇完整提取輸出資料夾。";
            return "";
          }};
})();
