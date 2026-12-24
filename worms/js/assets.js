/* 資源載入：image/ sound/ data/ 全部內嵌於 js/embedded-assets.js，
   雙擊 index.html（file://）直接進入，不需選擇資料夾、不需本機伺服器。
   內嵌資源缺失時才退回相對路徑／IndexedDB 舊流程。 */
"use strict";
const Assets = (() => {
  let mode = null; // "embedded" | "relative" | "idb"
  // 關鍵檔驗證契約（v9 C3-01/07/11）：提取器 exit code、一鍵合併、detect/import 共用同一組
  const KEY_FILES = ["image/mars/logo3.png", "image/mars/worms.png",
    "image/mars/icons.png", "image/pics/l1h.png", "image/pics/l2h.png",
    "data/manifest.json"];
  const KEY_IMAGES = KEY_FILES.filter(k => k.endsWith(".png"));
  const EXPECTED_FILE_COUNT = 239; // v21音樂統一：slim 289 移除ARM JSON 4+樂器WAV 46=239核心檔，7首Opus ogg為可選白名單額外嵌入
  const hasOwn = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k); // v11 API 值域：constructor/toString 等繼承屬性不冒充登記表
  // v36背景/水面必需檔：324x256背景（雪地SNOW色盤版0x10705/火星追加替代/
  // 地獄版）與132x18水/熔岩整表，子集索引換入垃圾檔同數亦拒（needPaths共用）
  // v18缺檔支援：完整版可選檔白名單（核心289契約不變，額外嵌入僅限此表；
  // 證據 mlayer2 0x5007d/mlayer3 0x5008f/snot 0x500a1/land1 0x500b0/wo-mars 0x5110a）
  const OPTIONAL_FILES = ["image/mars/mlayer2.png","image/mars/mlayer3.png",
    "image/mars/snot_sheet.png","image/mars/land1.png","data/mars_land1.tab.json",
    "data/optional_manifest.json","data/snot_frames.json",
    "data/music/wo-mars.arm.json","data/music/wo-mars.instruments.json",
    "data/music/wo-forst.arm.json","data/music/wo-forst.instruments.json",
    "data/music/wo-ariz.arm.json","data/music/wo-ariz.instruments.json",
    "sound/music/wo-mars.ogg","sound/music/wo-forst.ogg","sound/music/wo-ariz.ogg",
    "sound/music/worms.ogg","sound/music/wo-ice.ogg","sound/music/wo-hell.ogg","sound/music/wo-drums.ogg"]; // v21七首統一Opus56k ogg
  const OPTIONAL_RE = /^sound\/music\/(wo-mars|wo-forst|wo-ariz)\/\1_inst\d{2}\.wav$/;
  const OPTIONAL_THEME_RE = /^image\/(forrest|desert|beach|candy|nam|junk|geiger)\/(land1|layer2|layer3|water_sheet)\.png$/; // v38完整版主題；v23水面主題色盤版（WATER以主題COLTAB著色，0x10688主題載入）
  const OPTIONAL_THEMES = ["forrest","desert","beach","candy","nam","junk","geiger"];
  const isOptionalFile = k => OPTIONAL_FILES.includes(k) || OPTIONAL_RE.test(k) || OPTIONAL_THEME_RE.test(k);
  const OPTIONAL_SONGS = ["worms","wo-ice","wo-hell","wo-drums","wo-mars","wo-forst","wo-ariz"]; // v21七首
  function optionalStatus() { // v18支援狀態（embedded同步查；relative/idb由載入嘗試fallback）
    const present = OPTIONAL_FILES.filter(k=>embeddedHas(k));
    return {present, missing: OPTIONAL_FILES.filter(k=>!embeddedHas(k)),
      songs: OPTIONAL_SONGS.filter(x=>embeddedHas(`sound/music/${x}.ogg`)), // v21統一ogg有檔才可播
      marsBackground: embeddedHas("image/mars/mlayer2.png")&&embeddedHas("image/mars/mlayer3.png"),
      marsTerrain: embeddedHas("image/mars/land1.png"),
      marsWave: embeddedHas("image/mars/snot_sheet.png"),
      themes: OPTIONAL_THEMES.filter(t=>embeddedHas(`image/${t}/land1.png`))}; } // v38
  const BACKGROUND_FILES = ["image/snow/layer2.png", "image/snow/layer3.png",
    "image/mars/layer2.png", "image/mars/layer3.png",
    "image/hell/back1.png", "image/hell/back2.png",
    "image/water_sheet.png", "image/hell/lava_sheet.png"];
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
  // v21音樂統一Opus，ARM/樂器表不再登記載入
  // A-22 色盤名稱對照：登記名（marsPalette）、短名（mars）、檔名（mars_coltab1）三種寫法皆可
  const PALETTE_ALIASES = {};
  for (const [key, path] of Object.entries(DATA_TABLES)) {
    const m = path.match(/^data\/(.+)\.palette\.json$/);
    if (!m) continue;
    PALETTE_ALIASES[key] = key; PALETTE_ALIASES[m[1]] = key;
    if (key.endsWith("Palette")) PALETTE_ALIASES[key.slice(0, -7)] = key;
    if (key.endsWith("PaletteRemap"))
      PALETTE_ALIASES[key.slice(0, -12) + "Remap"] = key;
  }
  PALETTE_ALIASES.fcoltab = "fcoltabLegacy"; // 檔名 mars_fcoltab 已由上表登記
  const PALETTE_ALIASES_LC = Object.fromEntries(Object.entries(PALETTE_ALIASES)
    .map(([k, v]) => [k.toLowerCase(), v]));
  const paletteTableName = name => typeof name === "string" // v34大小寫不敏感（SC0/SCA/mars_coltab1）
    ? ((hasOwn(PALETTE_ALIASES, name) && PALETTE_ALIASES[name]) ||
       (hasOwn(PALETTE_ALIASES, name + "Palette") && PALETTE_ALIASES[name + "Palette"]) ||
       (hasOwn(PALETTE_ALIASES_LC, name.toLowerCase()) && PALETTE_ALIASES_LC[name.toLowerCase()]) ||
       (hasOwn(PALETTE_ALIASES_LC, (name + "Palette").toLowerCase()) &&
        PALETTE_ALIASES_LC[(name + "Palette").toLowerCase()]) || null) : null; // v11 constructor 等繼承屬性不回函式冒充色盤名
  const dataCache = new Map(); // name -> Promise<json|null>
  // 匯入 IDB 時略過的 reference  bulk：逐幀/切片/indexed/MIDI 整圖已驅動，
  // 存 868 張逐幀只脹瀏覽器儲存；data 對照與 game 檔全保留（v11）
  // v15 修正：舊清單把 ui 實用的 palette 色票與 engine/ui 引用的
  // water/lava sheet 一併略過，IDB 模式破圖；改例外保留 game 色票/sheet，
  // 並略過 legacy（l1s/fcoltab，EXE 無字串 demo 未載入）省 IDB 空間。
  const GAME_PALETTE = new Set(["mars_coltab1","snow_coltab1","hell_coltab1",
    "mars_coltab1_remap","mars_fcoltab","mars_logo1","mars_logo2","mars_logo3",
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
  const blobPins = new Map(); // v11 blob LRU pin：使用中（已解碼圖/關鍵圖）不 revoke
  const pinBlob = path => blobPins.set(path, (blobPins.get(path) || 0) + 1);
  const unpinBlob = path => { const n = (blobPins.get(path) || 0) - 1;
    if (n > 0) blobPins.set(path, n); else blobPins.delete(path); };
  const negCache = new Map(); // v10負快取：path->{t,msg}，缺檔/暫時失敗10秒內不重覆請求風暴
  const imageCache = new Map(); // v10已解碼圖快取：path->Promise<Image>，同圖不重覆解碼
  const DB_NAME = "worms-html5-assets", STORE = "files";
  const EMBEDDED = (typeof window !== "undefined" && window.__WORMS_EMBEDDED_ASSETS__) || null;
  const embeddedHas = path => !!(EMBEDDED && Object.prototype.hasOwnProperty.call(EMBEDDED, path));
  // A-18 內嵌包驗證：關鍵檔值非空、base64 可解、PNG 簽章正確、manifest 可解析且通過 validManifest，
  // 空字串/截斷 base64 的壞包不再誤判 embedded 齊全（比照 relative 路徑驗證）。
  // v32：再依內嵌 asset_index 全量核對每檔 base64 解碼長度==bytes，
  // 非關鍵檔（如爆炸音 worms_55.wav）截斷/缺失不再靜默進入 embedded。
  const CRC32_TABLE = (() => { const t = new Int32Array(256); // v11 PNG chunk CRC 抽驗表
    for (let n = 0; n < 256; n++) { let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
    return t; })();
  function pngCrcOk(bin) { // v11 關鍵圖逐 chunk CRC＋IHDR 尺寸，同大小損壞/換檔不只驗簽章
    if (bin.length < 33 || bin.charCodeAt(0) !== 0x89 || bin.slice(1, 4) !== "PNG") return false;
    let off = 8, sawIhdr = false, sawIend = false;
    while (off + 12 <= bin.length) {
      const len = (bin.charCodeAt(off) << 24) | (bin.charCodeAt(off + 1) << 16) |
        (bin.charCodeAt(off + 2) << 8) | bin.charCodeAt(off + 3);
      if (len < 0 || off + 12 + len > bin.length) return false;
      const type = bin.slice(off + 4, off + 8);
      let crc = -1;
      for (let i = off + 4; i < off + 8 + len; i++)
        crc = CRC32_TABLE[(crc ^ bin.charCodeAt(i)) & 0xFF] ^ (crc >>> 8);
      const stored = (bin.charCodeAt(off + 8 + len) << 24) |
        (bin.charCodeAt(off + 9 + len) << 16) | (bin.charCodeAt(off + 10 + len) << 8) |
        bin.charCodeAt(off + 11 + len);
      if ((crc ^ -1) !== stored) return false;
      if (!sawIhdr) { if (type !== "IHDR" || len !== 13) return false;
        const w = (bin.charCodeAt(off + 8) << 24) | (bin.charCodeAt(off + 9) << 16) |
          (bin.charCodeAt(off + 10) << 8) | bin.charCodeAt(off + 11);
        const h = (bin.charCodeAt(off + 12) << 24) | (bin.charCodeAt(off + 13) << 16) |
          (bin.charCodeAt(off + 14) << 8) | bin.charCodeAt(off + 15);
        if (!(w > 0 && h > 0)) return false; sawIhdr = true; }
      off += 12 + len;
      if (type === "IEND") { sawIend = true; break; }
    }
    return sawIhdr && sawIend && off === bin.length;
  }
  let embeddedValidCache = null; // v10全量驗證只跑一次（289檔base64/JSON parse），EMBEDDED不可變
  function embeddedValid() {
    if (embeddedValidCache !== null) return embeddedValidCache;
    embeddedValidCache = embeddedValidOnce();
    return embeddedValidCache;
  }
  function embeddedValidOnce() {
    if (!EMBEDDED) return false;
    try {
      for (const k of KEY_FILES) {
        const v = EMBEDDED[k];
        if (typeof v !== "string" || !v.length || v.length % 4 === 1 ||
            !/^[A-Za-z0-9+/]+={0,2}$/.test(v)) return false;
        const bin = atob(v);
        if (!bin.length) return false;
        if (k.endsWith(".png") && !pngCrcOk(bin)) return false; // v11關鍵圖 CRC 全驗，IDAT 同大小損壞不進 embedded
        if (k === "data/manifest.json") { // manifest 含中文鍵，須 UTF-8 解碼再 parse
          const text = new TextDecoder().decode(
            Uint8Array.from(bin, ch => ch.charCodeAt(0)));
          var manifest = JSON.parse(text);
          if (!validManifest(manifest)) return false; }
      }
      const idxBin = atob(EMBEDDED["data/asset_index.json"] || "");
      const idx = JSON.parse(new TextDecoder().decode(
        Uint8Array.from(idxBin, ch => ch.charCodeAt(0))));
      if (!validIndex(idx, manifest && manifest.extractor_version)) return false; // v13硬編碼289+slim+同版，manifest/index混搭不通過
      // v33索引須與manifest輸出數一致且路徑不重複，子集索引不冒充完整包
      const expectCount = manifest && manifest.stats && manifest.stats["輸出檔案數"];
      if (Number.isInteger(expectCount) && idx.files.length !== expectCount) return false;
      if (new Set(idx.files.map(f=>f&&f.path)).size !== idx.files.length) return false;
      // v10嚴格289 key契約：內嵌key集合須與索引完全相等，多出/混入key不通過
      const embeddedKeys = Object.keys(EMBEDDED);
      const idxKeySet = new Set(idx.files.map(f=>f&&f.path));
      // v18核心289須與索引完全相等；額外key僅限可選檔白名單且驗簽章
      const coreKeys = embeddedKeys.filter(k=>idxKeySet.has(k));
      const extraKeys = embeddedKeys.filter(k=>!idxKeySet.has(k));
      if (coreKeys.length !== EXPECTED_FILE_COUNT ||
          coreKeys.length !== idx.files.length) return false;
      if (extraKeys.some(k=>!isOptionalFile(k))) return false;
      for (const k of extraKeys) { const v=EMBEDDED[k];
        if (typeof v!=="string"||!v.length||v.length%4===1||!/^[A-Za-z0-9+/]+={0,2}$/.test(v)) return false;
        const bin=atob(v);
        if (k.endsWith(".png")&&!pngCrcOk(bin)) return false;
        if (k.endsWith(".wav")&&!(bin.slice(0,4)==="RIFF"&&bin.slice(8,12)==="WAVE")) return false;
        if (k.endsWith(".json")) JSON.parse(new TextDecoder().decode(Uint8Array.from(bin,ch=>ch.charCodeAt(0)))); }
      // v34 inventory實檔為{game:{files,bytes},data:{files,bytes}}物件，舊版當整數查恆跳過
      const invFiles = v => Number.isInteger(v) ? v : (v && Number.isInteger(v.files) ? v.files : null);
      if (idx.inventory && invFiles(idx.inventory.game) !== null && invFiles(idx.inventory.data) !== null &&
          invFiles(idx.inventory.game) + invFiles(idx.inventory.data) !== idx.files.length) return false; // 庫存合計須等於索引檔數
      // v34索引須含遊戲必需檔，子集/換入垃圾檔同數同bytes不冒充完整包（缺爆炸音/樂器WAV靜默進embedded）
      const idxPaths = new Set(idx.files.map(f => f && f.path));
      const needPaths = [...KEY_FILES, ...BACKGROUND_FILES, ...Object.values(DATA_TABLES),
        ...Array.from({length:67},(_,i)=>"sound/worms_"+String(i).padStart(2,"0")+".wav")];
      if (needPaths.some(x => !idxPaths.has(x))) return false;
      for (const f of idx.files) {
        const v = f && EMBEDDED[f.path];
        if (typeof v !== "string" || !Number.isInteger(f.bytes) ||
            v.length % 4 === 1 || !/^[A-Za-z0-9+/]+={0,2}$/.test(v)) return false;
        const pad = v.endsWith("==") ? 2 : v.endsWith("=") ? 1 : 0;
        if (Math.floor(v.length / 4) * 3 - pad !== f.bytes) return false;
        // v8內容簽章抽驗：同大小換檔/損壞不通過（只解前綴，JSON全parse）
        if (f.path.endsWith(".png")) { const h=atob(v.slice(0,16));
          if (!(h.charCodeAt(0)===0x89 && h.slice(1,4)==="PNG")) return false; }
        else if (f.path.endsWith(".wav")) { const h=atob(v.slice(0,16));
          if (!(h.slice(0,4)==="RIFF" && h.slice(8,12)==="WAVE")) return false; }
        else if (f.path.endsWith(".json")) {
          JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(v),ch=>ch.charCodeAt(0)))); }
      }
      return true;
    } catch (e) { return false; }
  }
  function embeddedBlob(path) {
    const b64 = EMBEDDED && EMBEDDED[path];
    if (!b64) throw new Error("缺少資源：" + path);
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const type = path.endsWith(".png") ? "image/png" :
      path.endsWith(".wav") ? "audio/wav" :
      path.endsWith(".json") ? "application/json" : "application/octet-stream";
    return new Blob([bytes], {type});
  }

  // v10 卡住防護：所有 fetch 加逾時，單檔 hang 不再卡死 boot/載入
  async function fetchT(path, ms = 8000, opts = {}) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ms);
    const sig = opts.signal && typeof AbortSignal!=="undefined" && AbortSignal.any
      ? AbortSignal.any([ctl.signal, opts.signal]) : ctl.signal; // v8合併呼叫端signal不覆寫
    let r;
    try { r = await fetch(path, {...opts, signal: sig}); }
    catch (e) { clearTimeout(timer);
      if (e && e.name === "AbortError" && ctl.signal.aborted)
        throw new Error("資源讀取逾時：" + path + "（伺服器無回應，請重新整理）"); throw e; }
    // v10逾時涵蓋body讀取：headers到達不清timer，body讀完才清；
    // 伺服器headers後停滯（json/blob/text hang）到時abort中斷，不再無限等。
    // body方法不可覆寫時保留timer，abort對已完成請求為no-op。
    for (const m of ["json","text","blob","arrayBuffer"]) {
      if (typeof r[m] !== "function") continue;
      const orig = r[m].bind(r);
      try { r[m] = async () => { try { return await orig(); }
        catch (e) { if (e && e.name === "AbortError" && ctl.signal.aborted)
          throw new Error("資源讀取逾時：" + path + "（伺服器無回應，請重新整理）"); throw e; }
        finally { clearTimeout(timer); } }; } catch (e) { /* 保留timer兜底 */ }
    }
    if (!r.body) clearTimeout(timer); // HEAD/204無body不留timer
    return r;
  }
  const withTimeout = (p, ms, msg) => { let timer; // v8 settle後清timer不洩漏
    return Promise.race([p, new Promise((_, rej) => { timer=setTimeout(() => rej(new Error(msg)), ms); })])
      .finally(() => clearTimeout(timer)); };
  let dbPromise = null; // 快取單一連線，避免開局 170+ 條連線不 close（v9 C3-13）
  function idb() {
    if (!dbPromise) { const self = openDb(undefined, true);
      dbPromise = self;
      self.catch(() => { if (dbPromise === self) dbPromise = null; }); // v10任何失敗清快取，下次可重試不恆拒絕
    }
    return dbPromise;
  }
  function openDb(version, allowRepair) {
    return new Promise((res, rej) => {
      let r;
      try { r = version === undefined ? indexedDB.open(DB_NAME, 1)
        : indexedDB.open(DB_NAME, version); } // v10 indexedDB不存在/同步拋錯不毒化快取
      catch (e) { rej(e); return; }
      let settled = false;
      const timer = setTimeout(() => { settled = true;
        rej(new Error("IndexedDB 開啟逾時（可能被其他分頁的舊連線擋住），請關閉其他遊戲分頁後重新整理。")); }, 5000); // v26逾時後晚到連線關閉
      r.onupgradeneeded = () => { // v11缺 store 修復：既有 DB 無 files store 時升版補建
        if (!r.result.objectStoreNames.contains(STORE))
          r.result.createObjectStore(STORE); };
      r.onblocked = () => { clearTimeout(timer); settled = true; // v30晚到onsuccess關閉連線不洩漏
        rej(new Error("IndexedDB 被其他分頁擋住，請關閉其他遊戲分頁後重新整理。")); };
      r.onsuccess = () => { clearTimeout(timer);
        if (settled) { try { r.result.close(); } catch (e) {} return; } // v26不留擋版連線
        if (!r.result.objectStoreNames.contains(STORE)) { // v11舊 DB 缺 store：關閉後升一版觸發 upgrade 補建，不恆 NotFoundError
          const nextVersion = (r.result.version || 1) + 1;
          try { r.result.close(); } catch (e) {}
          if (!allowRepair) { rej(new Error("IndexedDB 缺少資源儲存區，請清除網站資料後重新匯入。")); return; }
          openDb(nextVersion, false).then(res, rej); return; }
        r.result.onversionchange = () => { r.result.close(); dbPromise = null; };
        res(r.result); };
      r.onerror = () => { clearTimeout(timer); settled = true; rej(r.error); };
    });
  }
  async function idbGet(key) {
    const db = await idb();
    return withTimeout(new Promise((res, rej) => {
      const tx = db.transaction(STORE);
      const q = tx.objectStore(STORE).get(key);
      q.onsuccess = () => res(q.result || null);
      q.onerror = () => rej(q.error);
      tx.onabort = () => rej(tx.error || new Error("IndexedDB 讀取中斷：" + key));
    }), 15000, "IndexedDB 讀取逾時：" + key + "（請關閉其他遊戲分頁後重新整理）");
  }
  async function idbKeys() { // A-20 只取鍵集合核對存在，不讀 blob 本體
    const db = await idb();
    return withTimeout(new Promise((res, rej) => {
      const tx = db.transaction(STORE);
      const q = tx.objectStore(STORE).getAllKeys();
      q.onsuccess = () => res(new Set(q.result || []));
      q.onerror = () => rej(q.error);
      tx.onabort = () => rej(tx.error || new Error("IndexedDB 鍵讀取中斷"));
    }), 15000, "IndexedDB 鍵讀取逾時（請關閉其他遊戲分頁後重新整理）");
  }
  async function idbPutAll(entries, onProgress) {
    // 單一 transaction 先 clear 再批次寫入：避免舊檔殘留混版（v8 C65）
    const db = await idb();
    await new Promise((res, rej) => { // v24 B10：逾時 abort 交易，不留半套提交
      const tx = db.transaction(STORE, "readwrite");
      const timer = setTimeout(() => { try { tx.abort(); } catch(e) {}
        rej(new Error("IndexedDB 寫入逾時（2 分鐘），請關閉其他分頁後重試匯入")); }, 120000);
      const wrap = fn => v => { clearTimeout(timer); fn(v); };
      res = wrap(res); rej = wrap(rej);
      const store = tx.objectStore(STORE);
      let done = 0;
      try { // v11 put 同步拋錯（DataCloneError 等）立即 abort+reject，不等 2 分鐘 timer
        store.clear();
        for (const [key, blob] of entries) {
          const q = store.put(blob, key);
          q.onsuccess = () => { done++;
            try { if (onProgress) onProgress(done, entries.length); }
            catch (e) { /* v11 progress 回呼例外不毒化交易/不留 pending */ } };
          q.onerror = () => rej(q.error); // 單筆失敗立即報，不等 tx 卡住
        }
      } catch (e) { try { tx.abort(); } catch (_) {} rej(e); }
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || new Error("IndexedDB 寫入中斷"));
    });
  }

  function validManifest(j) { // v13契約嚴格化：恰64資源全成功、slim、data_dir=DATA、輸出289（與提取器/一鍵合併一致，舊版/混版不冒充）
    return !!j && typeof j.game === "string" && j.game.startsWith("Worms") &&
      typeof j.extractor_version === "string" && /^v\d+$/.test(j.extractor_version) &&
      parseInt(j.extractor_version.slice(1), 10) >= 36 && !!j.stats &&
      j.slim === true && j.data_dir === "DATA" &&
      j.stats["總數"] === 64 && j.stats["失敗"] === 0 && j.stats["成功"] === 64 &&
      j.stats["輸出檔案數"] === EXPECTED_FILE_COUNT &&
      (j.stats["部分（待證據）"]===undefined || j.stats["部分（待證據）"]===0) &&
      Array.isArray(j.resources) && j.resources.length === 64 &&
      j.resources.every(r => r && typeof r.source === "string" && r.source.length>0 &&
        r.status === "成功") &&
      new Set(j.resources.map(r=>r.source.toUpperCase())).size===64 &&
      j.resources.some(r=>/WORMS/i.test(r.source)) && j.resources.some(r=>/ICONS/i.test(r.source));
  }
  function validIndex(idx, manifestVersion) { // v13 index須slim、版本>=36且與manifest同版（混搭舊index不通過）
    return !!idx && Array.isArray(idx.files) && idx.files.length === EXPECTED_FILE_COUNT &&
      idx.slim === true && typeof idx.extractor_version === "string" &&
      /^v\d+$/.test(idx.extractor_version) &&
      parseInt(idx.extractor_version.slice(1), 10) >= 36 &&
      (manifestVersion === undefined || idx.extractor_version === manifestVersion);
  }
  function probeImage(path, bust) {
    return new Promise(res => {
      const im = new Image();
      const timer = setTimeout(() => { im.src = ""; res(false); }, 4000); // 逾時取消下載（v10）
      im.onload = () => { clearTimeout(timer); res(true); };
      im.onerror = () => { clearTimeout(timer); res(false); };
      im.src = bust ? path + "?v=" + Date.now() : path; // v34 relative偵測不吃舊圖快取誤判齊全（之後image()帶版本參數反而404）
    });
  }
  async function probeFile(path) { // v11探測取消 body＋Content-Type：Range 被忽略不下載整檔、SPA fallback HTML 不冒充資源
    let r = await fetchT(path, 5000, {method: "HEAD", cache: "no-store"});
    if (r.status === 405 || r.status === 501)
      r = await fetchT(path, 5000, {headers: {Range: "bytes=0-0"}, cache: "no-store"});
    const okStatus = r.ok || r.status === 206;
    const ct = (r.headers && r.headers.get && r.headers.get("content-type") || "").toLowerCase();
    try { if (r.body && r.body.cancel) await r.body.cancel(); } catch (e) {}
    if (!okStatus) return false;
    if (ct.includes("text/html")) return false; // 錯誤頁/SPA fallback
    if (path.endsWith(".json") && ct && !/(json|octet-stream|text\/plain)/.test(ct)) return false;
    if (path.endsWith(".wav") && ct && !/(audio|octet-stream)/.test(ct)) return false;
    if (path.endsWith(".png") && ct && !/(image|octet-stream)/.test(ct)) return false;
    return true;
  }
  // A-19/A-20 統一快取失效：detect/import/clearCache 與 ui 共用。
  // 預設保留 mode（供 ui boot 時呼叫不打斷已偵測模式，並在 mode 存在時重新排程 warmUp）；
  // detect/clearCache 傳 {clearMode:true} 連 mode 一併失效。世代號遞增使舊非同步結果不回填。
  function resetAssetCaches(opts) {
    const clearMode = !!(opts && opts.clearMode);
    assetGen++;
    for (const u of blobUrls.values()) URL.revokeObjectURL(u);
    blobUrls.clear(); blobPins.clear(); urlPending.clear(); negCache.clear(); imageCache.clear(); // v10負快取/解碼圖隨世代失效；v11 pin 一併失效
    jsonCache.clear(); dataCache.clear();
    hasFile._set = null; hasFile._idx = null; hasFile._actual = null; hasFile._keys = null; // v33實檔查核快取一併失效
    if (integrityNotice && typeof document !== "undefined") { // v11 reset 同步清 DOM 提示，不留舊「資源不完整」字樣
      const el = document.getElementById("menuMsg");
      if (el && el.textContent === integrityNotice) el.textContent = ""; }
    integrityNotice = ""; warmSummary = null; warmPromise = null;
    cancelWarmUpTimers(); warmUp._deferred = false;
    if (typeof window !== "undefined") { delete window.__wormsAssets;
      if (window.__wormsClearAssetUrlCache) window.__wormsClearAssetUrlCache(); } // v8同步清ui blob快取不回已revoke URL
    if (clearMode) { mode = null; lastDetect = null; } // relativeVersion於下次detect更新
    else if (mode) warmUp(); // 取消舊延後計時器後以新世代重新排程，不讓 warmUp 消失
  }
  async function detect() { const r = await detectOnce();
    if (r) negCache.clear(); // v11 mode 就緒清負快取，偵測前「尚未就緒」失敗不毒化 10 秒
    return r; }
  async function detectOnce() { resetAssetCaches({clearMode: true}); // A-19 重偵測先統一失效舊快取
    const gen = assetGen; // v10偵測期間被clearCache/重匯入，舊結果不回填mode覆寫新狀態
    const stale = () => gen !== assetGen;
    const fileProtocol = !/^https?:$/.test(location.protocol);
    const det = {relativeHalf: false, missing: [], fileProtocol}; // v11本地 det：舊世代不覆寫 lastDetect，定案才發布
    const publish = () => { if (!stale()) lastDetect = det; };
    if (embeddedValid()) { // A-18 內建資源驗證齊全：直接進入，不選資料夾
      if (stale()) return null; // v36舊世代detect不覆寫新世代mode（其餘路徑已有stale守衛，embedded漏）
      publish(); mode = "embedded"; warmUp(); return mode; }
    if (!fileProtocol) {
      // 資源放對位置（http＋image/sound/data 在根目錄）→ 關鍵檔齊全直接 relative，不詢問
      let manifestOk = false, manifestVersion;
      try {
        const r = await fetchT("data/manifest.json", 5000, {cache: "no-store"});
        if (r.ok) { const mj = await r.json().catch(() => null);
          manifestOk = validManifest(mj); if (manifestOk) manifestVersion = mj.extractor_version; }
      } catch (e) { /* 繼續圖片探測 */ }
      const probes = await Promise.all(KEY_IMAGES.map(k => probeImage(k, true)));
      const missing = KEY_IMAGES.filter((_, i) => !probes[i]);
      if (!missing.length && manifestOk) {
        try { const ir = await fetchT("data/asset_index.json", 5000, {cache:"no-store"}); // v30 detect快速核對索引集合
          const idx = ir.ok ? await ir.json().catch(()=>null) : null;
          const files = idx && Array.isArray(idx.files) ? idx.files : null;
          if (!validIndex(idx, manifestVersion)) det.indexBad = true; // v13 relative索引289+slim+同版
          else { const paths=new Set(files.map(f=>f&&f.path));
            // v33索引須含關鍵檔/67段音效/四首ARM與全部data表，子集索引視為半套
            const needPaths=[...KEY_FILES,...BACKGROUND_FILES,...Object.values(DATA_TABLES),
              ...Array.from({length:67},(_,i)=>"sound/worms_"+String(i).padStart(2,"0")+".wav"),
              ...["worms","wo-drums","wo-ice","wo-hell"].map(x=>`data/music/${x}.arm.json`)];
            if (needPaths.some(x=>!paths.has(x))) det.indexBad = true;
            else { // v34索引再核對逐樂器WAV，缺樂器不靜默進relative無聲
              for (const song of ["worms","wo-drums","wo-ice","wo-hell"]) {
                const ar = await fetchT(`data/music/${song}.arm.json`, 5000, {cache:"no-store"});
                const arm = ar.ok ? await ar.json().catch(()=>null) : null;
                if (!arm || !Array.isArray(arm.instruments) || !arm.instruments.length ||
                    arm.instruments.some(inst=>!paths.has(
                      `sound/music/${song}/${song}_inst${String(inst.index).padStart(2,"0")}.wav`))) {
                  det.indexBad = true; break; } } } }
        } catch (e) { det.indexBad = true; }
        // v32關鍵音檔/音樂實檔探測：圖齊但sound半套時不壓過完整IDB（舊版靜默無聲進relative）
        const crit = ["sound/worms_55.wav", "data/music/worms.arm.json",
          "sound/music/worms/worms_inst01.wav"];
        const critOk = await Promise.all(crit.map(async cpath => {
          try { return await probeFile(cpath); } catch (e) { return false; } })); // v11取消body+Content-Type
        if (critOk.every(Boolean) && !det.indexBad) { if (stale()) return null; publish(); mode = "relative"; relativeVersion = Date.now(); warmUp(); return mode; }
        if (critOk.every(Boolean) && det.indexBad) det.relativeFallback = true; // v33索引半套先探IDB完整版，不壓過
        det.relativeHalf = true;
        det.missing = crit.filter((_, i) => !critOk[i]);
        det.relativeFallback = true; // IDB無完整版才降級relative（同manifestBad路徑）
      }
      if (!missing.length && !manifestOk) {
        det.manifestBad = true; det.relativeFallback = true; // v26先探IDB完整版，不被半套relative壓過
      }
      if (!det.relativeHalf &&
          (missing.length < KEY_IMAGES.length || manifestOk)) {
        // 半套 relative 不壓過完整 IDB（v9 C3-07）：記錄缺檔，續探 IDB
        det.relativeHalf = true; det.missing = missing;
      }
    }
    // file:// 維持 IDB 路徑：fetch 被擋，relative 進去會默默無聲（v9 C3-08）；
    // 提示訊息由 ui 依 Assets.notice 顯示。
    try {
      const probes = await withTimeout(Promise.all(KEY_FILES.map(k => idbGet(k))),
        8000, "IndexedDB 偵測逾時");
      let manifestOk = false, manifestVersion; // v24 B25：IDB 驗 size 與 manifest 內容
      try { const mb = probes[KEY_FILES.indexOf("data/manifest.json")];
        if (mb && mb.size) { const mj = JSON.parse(await mb.text());
          manifestOk = validManifest(mj); if (manifestOk) manifestVersion = mj.extractor_version; } } catch (e) {}
      let idbComplete = false;
      let idbSigOk = true; // v8 IDB關鍵圖驗PNG簽章，截斷/損壞同鍵不判完整
      for (let ki=0; ki<KEY_FILES.length; ki++) { const b=probes[ki];
        if (KEY_FILES[ki].endsWith(".png") && b) { try { const h=new Uint8Array(await b.slice(0,4).arrayBuffer());
          if (!(h[0]===0x89 && h[1]===0x50 && h[2]===0x4E && h[3]===0x47)) idbSigOk=false; } catch(e){ idbSigOk=false; } } }
      if (idbSigOk && probes.every(b => b && b.size > 0) && manifestOk) {
        // v33舊版IDB半套（缺索引/音效/音樂）不壓過relative降級，先核對鍵集合
        const keys = await idbKeys().catch(() => null);
        if (keys) { const idxBlob = await idbGet("data/asset_index.json").catch(() => null);
          let idxOk = false; try { const ij = idxBlob ? JSON.parse(await idxBlob.text()) : null;
            idxOk = validIndex(ij, manifestVersion); } catch (e) {}
          if (!idxOk) keys.clear(); // v13 IDB索引289+slim+同版，半套/全量混版不算完整
          const needPaths=[...KEY_FILES,...BACKGROUND_FILES,...Object.values(DATA_TABLES), // v34舊IDB缺data表不算完整；v36缺雪地背景不算完整
            ...Array.from({length:67},(_,i)=>"sound/worms_"+String(i).padStart(2,"0")+".wav")];
          idbComplete = needPaths.every(x=>keys.has(x));
          if (idbComplete) { // v34再核對逐樂器WAV鍵，缺樂器半套不壓過relative降級
            for (const song of ["worms","wo-drums","wo-ice","wo-hell"]) {
              const ab = await idbGet(`data/music/${song}.arm.json`).catch(()=>null);
              let arm = null; try { arm = ab ? JSON.parse(await ab.text()) : null; } catch(e) {}
              if (!arm || !Array.isArray(arm.instruments) || !arm.instruments.length ||
                  arm.instruments.some(inst=>!keys.has(
                    `sound/music/${song}/${song}_inst${String(inst.index).padStart(2,"0")}.wav`))) {
                idbComplete = false; break; } } } } }
      if (idbComplete) { if (stale()) return null; publish(); mode = "idb"; warmUp(); return mode; }
    } catch (e) { /* 無 IndexedDB */ }
    if (det.relativeFallback && !stale()) { publish(); mode="relative"; relativeVersion = Date.now(); warmUp(); return mode; } // v26 IDB無完整版才降級
    publish(); return null;
  }

  /* 使用者選的資料夾：找出 image/ sound/ data/ 段落正規化路徑後存入 */
  let importInFlight = false; // v10匯入並行防護：兩次匯入交錯clear/write會混版
  async function importFolder(fileList, onProgress) {
    // 明標：目前無UI入口（ui未接選資料夾），僅保留API；入口防呆避免誤呼叫清IDB
    if (!fileList || typeof fileList === "string" ||
        typeof fileList[Symbol.iterator] !== "function" ||
        (onProgress !== undefined && typeof onProgress !== "function"))
      throw new Error("匯入參數不合法：請提供檔案清單。"); // v11字串可迭代不冒充 FileList
    if (importInFlight) throw new Error("資源匯入進行中，請等完成後再試。");
    importInFlight = true;
    try { return await importFolderInner(fileList, onProgress); }
    finally { importInFlight = false; }
  }
  async function importFolderInner(fileList, onProgress) {
    const byKey = new Map(); let dup = 0; const dupKeys = new Set(); // 去重：同路徑只留最後一個，計數警告（C3-11）
    for (const f of fileList) {
      if (!f || typeof f !== "object" || typeof f.name !== "string" || !f.name ||
          !Number.isFinite(f.size) || f.size < 0 ||
          typeof f.slice !== "function" || typeof f.text !== "function" ||
          (f.webkitRelativePath !== undefined &&
           typeof f.webkitRelativePath !== "string"))
        throw new Error("匯入參數不合法：清單含非檔案項目，請重新選擇提取輸出資料夾。"); // v11非 File 防呆，不噴英文 TypeError/不清 IDB
      const parts = (f.webkitRelativePath || f.name).split(/[\\/]/);
      const base = (parts[parts.length-1]||"").toLowerCase();
      if (base===".ds_store" || base==="thumbs.db" || base==="desktop.ini" ||
          base.startsWith("._") || parts.some(x=>x==="__MACOSX")) continue; // v30忽略系統雜檔，不整包拒絕
      // 取最後一個 image/sound/data 段（不分大小寫正規化，C3-11），避免上層同名誤判
      let i = -1;
      parts.forEach((p, idx) => { const q = p.toLowerCase();
        if (q === "image" || q === "sound" || q === "data") i = idx; });
      if (i < 0) continue;
      const key = parts.slice(i).map(p => p.toLowerCase()).join("/");
      if (byKey.has(key)) dupKeys.add(key);
      byKey.set(key, f);
    }
    let skippedReference = 0;
    const entries = [...byKey.entries()].filter(([k]) => {
      if (isReferenceOnly(k)) { skippedReference++; return false; } return true; });
    // v32重複只計實際存入檔：reference切片重複（本來略過）不整包拒絕
    dup = entries.filter(([k]) => dupKeys.has(k)).length;
    const totalSize=entries.reduce((a,[,f])=>a+(f.size||0),0); // v13上限以實際存入量計；import為slim-only（289），全量1257於index核對拒絕並明示改選slim
    if (totalSize>200*1024*1024 || entries.some(([,f])=>f.size>50*1024*1024))
      throw new Error("選取資料夾檔案過大（總量或單檔超過上限），請選提取器輸出資料夾。");
    // 匯入前驗關鍵檔集合，不齊拒絕且不動既有 IDB（v9 C3-11：半套不可清掉舊完整資源）
    const missing = KEY_FILES.filter(k => !byKey.has(k) || !byKey.get(k).size); // 0 byte 關鍵檔視同缺檔（v10）
    if (missing.length || entries.length < 100)
      throw new Error("選取的資料夾不是完整提取輸出，缺少：" +
        (missing.join("、") || "檔案數不足（" + entries.length + "）") +
        "。請選提取器的輸出資料夾（原有已匯入資源未被更動）。");
    // v24 B2：寫入前驗 manifest 內容與關鍵圖可解碼，假資料夾不清掉既有 IDB
    try { const mf = byKey.get("data/manifest.json");
      let mj; try { mj = JSON.parse(await mf.text()); }
      catch (e) { throw new Error("資源清單不是有效的JSON"); } // v33錯誤訊息全繁中，不透出英文解析錯誤
      if (!validManifest(mj)) throw new Error("資源清單內容不符");
      if (dup) throw new Error("選取範圍含重複路徑 "+dup+" 個（疑似多份輸出混在一起），請只選單一提取輸出資料夾"); // v28混版防護：重複即拒不拼裝
      // v29逐檔核對 asset_index：game/data 集合與 bytes 精確相符，混版/半套/垃圾檔補數一律拒絕且不動既有 IDB
      const idxFile = byKey.get("data/asset_index.json");
      if (!idxFile) throw new Error("缺少 data/asset_index.json，無法逐檔核對完整性");
      let idx; try { idx = JSON.parse(await idxFile.text()); }
      catch (e) { throw new Error("asset_index不是有效的JSON"); }
      if (!validIndex(idx, mj.extractor_version))
        throw new Error("asset_index 內容不符（應 slim " + EXPECTED_FILE_COUNT + " 檔且與 manifest 同版；全量輸出請改選 slim 輸出資料夾）"); // v13 import slim-only定案明示
      const expect = new Map();
      for (const f of idx.files) {
        if (!f || typeof f.path!=="string" || !["game","data","reference"].includes(f.usage) ||
            !Number.isInteger(f.bytes) || f.bytes<0 || f.path.includes("..") || f.path.startsWith("/") ||
            !/^(image|sound|data)\//.test(f.path) || expect.has(f.path.toLowerCase()))
          throw new Error("asset_index 條目不合法或重複："+(f&&f.path));
        expect.set(f.path.toLowerCase(), f);
      }
      const bad = [];
      for (const [k,f] of expect) {
        if (f.usage==="reference" && isReferenceOnly(k)) continue; // reference-only 本來就不存入
        const got = byKey.get(k);
        if (!got) bad.push("缺 "+k);
        else if (got.size !== f.bytes) bad.push("大小不符 "+k+"（應 "+f.bytes+"，實 "+got.size+"）");
        if (bad.length>=5) break;
      }
      if (!bad.length) for (const [k] of entries)
        if (!expect.has(k)) { bad.push("清單外檔案 "+k); if (bad.length>=5) break; }
      if (bad.length) throw new Error("逐檔核對未通過："+bad.join("；"));
      // v10同大小損壞/換檔簽章驗證：大小相符但內容壞（PNG/WAV表頭、JSON可解析）不存入IDB
      // v11分批平行驗證（每批24）：289檔不再逐檔 await 串行拖慢匯入；錯誤取序號最小者，訊息可重現
      const sigErrors = new Map();
      for (let bi = 0; bi < entries.length; bi += 24) {
        await Promise.all(entries.slice(bi, bi + 24).map(async ([k, f], j) => {
          try {
            if (k.endsWith(".png") || k.endsWith(".wav")) {
              const h = new Uint8Array(await f.slice(0, 12).arrayBuffer());
              const okSig = k.endsWith(".png")
                ? (h[0]===0x89 && h[1]===0x50 && h[2]===0x4E && h[3]===0x47)
                : (h[0]===0x52 && h[1]===0x49 && h[2]===0x46 && h[3]===0x46 &&
                   h[8]===0x57 && h[9]===0x41 && h[10]===0x56 && h[11]===0x45);
              if (!okSig) throw new Error("檔案內容損壞（簽章不符）：" + k);
            } else if (k.endsWith(".json")) {
              try { JSON.parse(await f.text()); }
              catch (e) { throw new Error("檔案內容損壞（JSON無法解析）：" + k); }
            }
          } catch (e) { sigErrors.set(bi + j, e); }
        }));
        if (sigErrors.size) throw sigErrors.get(Math.min(...sigErrors.keys()));
      }
      for (const k of KEY_IMAGES) {
        const u = URL.createObjectURL(byKey.get(k));
        try { if (!await probeImage(u)) throw new Error("關鍵圖無法解碼：" + k); }
        finally { URL.revokeObjectURL(u); } }
    } catch (e) {
      throw new Error("選取的資料夾不是完整提取輸出（" + e.message +
        "）。請選提取器的輸出資料夾（原有已匯入資源未被更動）。"); }
    try { await idbPutAll(entries, onProgress); }
    catch (e) {
      if (e && (e.name === "QuotaExceededError" || /quota/i.test(e.message || "")))
        throw new Error("瀏覽器儲存空間不足，無法存入資源。請清除網站資料或改用 http.server 把 image/sound/data 放遊戲根目錄。");
      throw new Error("瀏覽器儲存寫入失敗，請關閉其他遊戲分頁後重新匯入。"); // v33不透出英文DOMException
    }
    resetAssetCaches({clearMode: true}); // A-19 重匯入成功後統一失效（失敗不動舊快取/IDB）
    mode = "idb"; warmUp();
    if (navigator.storage && navigator.storage.persist)
      navigator.storage.persist().catch(() => {}); // 降低 IDB 被回收機率（C3-13）
    if (skippedReference) console.info("匯入略過 reference-only 逐幀/切片/indexed/MIDI " +
      skippedReference + " 檔（整圖已驅動，data 對照表全保留）。");
    return {count:entries.length, duplicates:dup, skippedReference, totalSize}; // v28回報略過研究檔數
  }

  function validPath(path) { // v30 json/url/blob 共用路徑防護
    // v36補：%編碼穿越（%2e%2e伺服器解碼後越界）、query/fragment、
    // 空段//與./段、控制字元一律拒（合法資源路徑皆無此類字元）
    if (typeof path !== "string" || !path || path.includes("..") ||
        path.startsWith("/") || path.includes("\\") || /^[a-z][a-z0-9+.-]*:/i.test(path) ||
        /[%?#\u0000-\u001f\u007f]/.test(path) ||
        path.split("/").some(seg => seg === "" || seg === "."))
      throw new Error("資源路徑不合法：" + path);
    return path; }
  async function blob(path) {
    validPath(path); // v25路徑防護
    if (!mode) throw new Error("資源尚未就緒：" + path + "（偵測未完成或資源缺失）"); // v10 mode=null不假陽性走relative
    if (mode === "embedded") return embeddedBlob(path);
    if (mode === "idb") {
      const b = await idbGet(path);
      if (!b) throw new Error("缺少資源：" + path);
      return b;
    }
    if (!/^https?:$/.test(location.protocol))
      throw new Error("本機檔案模式無法讀取 " + path + "：請用 http.server 開啟，或在設定畫面選擇提取輸出資料夾。");
    const r = await fetchT(path, 15000, {cache:"no-cache"}); // v32更新資源後重新驗證，不吃舊快取
    if (!r.ok) throw new Error(`缺少資源：${path}（HTTP ${r.status}）`);
    // v36 SPA fallback/錯誤頁HTML不冒充png/wav/json blob（比照probeFile型別查核，
    // 舊版blob()回HTML，decode/parse端才以英文錯誤爆出且負快取毒化）
    const ct = (r.headers && r.headers.get && r.headers.get("content-type") || "").toLowerCase();
    if (ct.includes("text/html") ||
        (path.endsWith(".png") && ct && !/(image|octet-stream)/.test(ct)) ||
        (path.endsWith(".wav") && ct && !/(audio|octet-stream)/.test(ct)) ||
        (path.endsWith(".json") && ct && !/(json|octet-stream|text\/plain)/.test(ct))) {
      try { if (r.body && r.body.cancel) await r.body.cancel(); } catch (e) {}
      throw new Error("缺少資源：" + path + "（伺服器回傳非資源內容）"); }
    return withTimeout(r.blob(), 15000, "資源下載逾時：" + path);
  }
  const urlPending = new Map(); let assetGen = 0; // v25資源世代號防舊blob回填
  let relativeVersion = 0; // v33relative圖片加版本參數，更新提取輸出不吃舊快取混版（JSON/blob已no-cache）
  async function url(path) {
    validPath(path); // v30相對路徑未擋../已補
    if (!mode) throw new Error("資源尚未就緒：" + path + "（偵測未完成或資源缺失）"); // v11未就緒不寫負快取，detect 後立即可用
    if (mode === "relative") return path + (relativeVersion ? "?v=" + relativeVersion : "");
    if (blobUrls.has(path)) { const u = blobUrls.get(path); // v10 LRU：命中移至最新，常用圖不被FIFO淘汰
      blobUrls.delete(path); blobUrls.set(path, u); return u; }
    const neg = negCache.get("url:" + path); // v10負快取10秒，缺檔不反覆讀IDB/解base64
    if (neg && performance.now() - neg.t < 10000) throw new Error(neg.msg);
    if (!urlPending.has(path)) { const gen = assetGen; let self;
      self = blob(path).then(b => { const u = URL.createObjectURL(b);
        if (gen !== assetGen) { URL.revokeObjectURL(u); throw new Error("資源已重新匯入，請重試"); }
        blobUrls.set(path, u);
        let evicted = false;
        while (blobUrls.size > 96) { // v8上限淘汰最舊；v11跳過 pin（使用中/關鍵圖）與剛加入者，全 pin 時暫超上限不 revoke 使用中 URL
          let k0 = null;
          for (const k of blobUrls.keys())
            if (k !== path && !blobPins.has(k) && !KEY_IMAGES.includes(k)) { k0 = k; break; }
          if (k0 === null) break;
          URL.revokeObjectURL(blobUrls.get(k0)); blobUrls.delete(k0); evicted = true; }
        if (evicted && typeof window !== "undefined" &&
            window.__wormsClearAssetUrlCache) window.__wormsClearAssetUrlCache(); // v10淘汰已revoke URL，通知ui清快取不回舊URL破圖
        return u; }).catch(e => { if (gen === assetGen && mode)
          negCache.set("url:" + path, {t: performance.now(), msg: e.message || String(e)}); // v11 mode 未就緒不負快取
          throw e; }).finally(() => { if (urlPending.get(path)===self) urlPending.delete(path); }); // v29只刪自己那筆，不誤刪新世代
      urlPending.set(path, self); }
    return urlPending.get(path);
  }
  function image(path) { // v10解碼快取+並行去重：同圖只解碼一次（回傳共用Image，呼叫端勿改src）
    if (imageCache.has(path)) { const hit = imageCache.get(path); // v11 LRU 命中移至最新
      imageCache.delete(path); imageCache.set(path, hit); return hit; }
    pinBlob(path); // v11解碼圖使用期間 pin blob URL，LRU 不 revoke 破圖
    let self;
    self = imageOnce(path).then(img => { self._settled = true; return img; },
      e => { self._settled = true;
        if (imageCache.get(path) === self) {
          imageCache.delete(path); unpinBlob(path); } throw e; });
    imageCache.set(path, self);
    while (imageCache.size > 64) { // v11 imageCache LRU 上限64，不無限累積已解碼圖
      let k0 = null;
      // v36不淘汰載入中（pending）條目：舊版淘汰後同圖重複解碼且
      // pin被提前解除，blob URL可被LRU revoke使在途圖破圖；全pending時暫超上限
      for (const [k, v] of imageCache) if (k !== path && v._settled) { k0 = k; break; }
      if (k0 === null) break;
      imageCache.delete(k0); unpinBlob(k0); }
    return self;
  }
  async function imageOnce(path) { // v24 B9：先掛 handler 再設 src，解碼失敗不卡10秒
    const img = new Image();
    let rejectLoaded;
    const loaded = new Promise((res, rej) => { rejectLoaded = rej; img.onload = res;
      img.onerror = () => rej(new Error("缺少資源：" + path)); });
    loaded.catch(()=>{}); // v28 decode成功路徑不留unhandled rejection
    const deadline = Date.now() + 10000; // v34總逾時含url()階段（IDB讀取可達15秒），不疊加成25秒
    try { img.src = await withTimeout(url(path), Math.max(1, deadline - Date.now()),
        "圖片載入逾時：" + path); }
    catch (e) { // A-21 url() 失敗：主動 reject loaded 並清 handler，不留 pending promise
      img.onload = img.onerror = null; rejectLoaded(e); throw e; }
    try { await withTimeout(img.decode(), Math.max(1, deadline - Date.now()), "圖片解碼逾時：" + path); }
    catch (e) {
      if (img.complete && img.naturalWidth) return img;
      if (img.complete && !img.naturalWidth) throw new Error("缺少資源：" + path);
      await withTimeout(loaded, Math.max(1, deadline - Date.now()), "圖片載入逾時：" + path);
    }
    return img;
  }
  const jsonCache = new Map();
  function deepFreezeJson(v, seen=new Set()) { // v13快取JSON唯讀，稽核API回傳參照不可毒化後續讀取（防禦性修正）
    if (!v || typeof v !== "object" || seen.has(v)) return v;
    seen.add(v); for (const x of Object.values(v)) deepFreezeJson(x, seen);
    return Object.freeze(v); }
  async function jsonRaw(path) {
    validPath(path); // v30與blob防護一致
    if (!mode) throw new Error("資源尚未就緒：" + path + "（偵測未完成或資源缺失）"); // v10同blob
    // v13 relative JSON亦走blob()的Content-Type查核，SPA fallback HTML不以英文SyntaxError爆出/負快取毒化
    try { return deepFreezeJson(JSON.parse(await (await blob(path)).text())); }
    catch (e) { if (e && /缺少資源|資源/.test(e.message||"")) throw e;
      throw new Error("缺少資源：" + path + "（JSON 無法解析）"); }
  }
  function json(path) { // v25：統一走快取，不再繞過
    if (!jsonCache.has(path)) {
      const neg = negCache.get("json:" + path); // v10失敗10秒負快取，缺表不反覆請求
      if (neg && performance.now() - neg.t < 10000)
        return Promise.reject(new Error(neg.msg));
      const gen = assetGen; let self;
      self = jsonRaw(path).then(v => { negCache.delete("json:" + path);
          if (gen !== assetGen && jsonCache.get(path) === self) jsonCache.delete(path); // v11舊世代不回填 jsonCache（warmUp 舊世代）
          return v; })
        .catch(e => { if (jsonCache.get(path)===self) jsonCache.delete(path); // v29只刪自己那筆
          if (gen === assetGen && mode) negCache.set("json:" + path,
            {t: performance.now(), msg: e.message || String(e)}); throw e; });
      jsonCache.set(path, self); }
    return jsonCache.get(path);
  }
  async function arrayBuffer(path) { return (await blob(path)).arrayBuffer(); }
  const jsonCached = json;
  async function optionalJson(path) { // 對照表缺失不擋開局，回 null 供呼叫端標待證據
    try { return await jsonCached(path); } catch (e) { return null; }
  }
  function loadDataTables(names) { // 不給 names 載全部登記表；回 {name: json|null}
    // v36 names 非陣列（字串等）不噴 list.map 英文 TypeError，視同未指定載全部
    const list = Array.isArray(names) && names.length ? names : Object.keys(DATA_TABLES);
    return Promise.all(list.map(async n => {
      if (!hasOwn(DATA_TABLES, n)) return [n, null]; // v11繼承屬性不冒充登記表
      if (!dataCache.has(n)) { const gen = assetGen; let self;
        self = optionalJson(DATA_TABLES[n]).then(v => {
          if ((v === null || gen !== assetGen) && dataCache.get(n) === self)
            dataCache.delete(n); // v29 null不快取；v11舊世代 warmUp 不回填 dataCache
          return v; });
        dataCache.set(n, self); }
      return [n, await dataCache.get(n)];
    })).then(pairs => Object.fromEntries(pairs));
  }
  async function dataTable(name) {
    if (!hasOwn(DATA_TABLES, name)) return null; // v11 constructor/toString 不冒充登記表
    if (!dataCache.has(name)) { const gen = assetGen; let self;
      self = optionalJson(DATA_TABLES[name]).then(v => {
        if ((v === null || gen !== assetGen) && dataCache.get(name) === self)
          dataCache.delete(name); // v29 null可重試；v11舊世代不回填
        return v; });
      dataCache.set(name, self); }
    return dataCache.get(name);
  }
  async function assetIndex() { return dataTable("assetIndex"); }
  async function palette(name) { // A-22 登記名/短名/檔名皆可（marsPalette/mars/mars_coltab1）
    const key = paletteTableName(name);
    const t = key ? await dataTable(key) : null;
    // v36回拷貝：呼叫端改色值不毒化 dataCache 共用色盤（比照 songInfo 拷貝）
    return t && Array.isArray(t.colors)
      ? t.colors.map(c => Array.isArray(c) ? c.slice() : c) : null;
  }
  async function terrainTab(theme) { // snow=l1h、hell/mars=l2h（EXE 0x5100e/0x5102e）；v28火星不再誤回雪地表
    if (theme === "snow-variant") return dataTable("l1sTabLegacy"); // v29變體回 l1s 表，不再誤回 l1h
    if (theme === "hell" || theme === "mars") return dataTable("l2hTab");
    return theme === "snow" ? dataTable("l1hTab") : null; // v34未知主題不冒充雪地表
  }


  // v12：42 張 data 表逐張用途。driven=engine/audio 現行真正讀取驅動；
  // api=v14 起 detect/import 後 warmUp 自動載入驅動（色盤CSS/樂器/索引）；legacy=demo 未載入。
  const DATA_TABLE_USAGE = {
    manifest:"driven", referenceTables:"driven", iconsWeapons:"driven",
    sfxSegments:"driven", kodata:"driven", wormsSpriteFrames:"driven",
    waterFrames:"driven", lavaFrames:"driven", l1hTab:"driven", l2hTab:"driven",
    snowPaletteRemap:"driven", hellPaletteRemap:"driven", marsPaletteRemap:"driven", // v8三主題remap統一driven（engine實際驅動）
    "wormsArm":"driven", "wo-drumsArm":"driven", "wo-iceArm":"driven", "wo-hellArm":"driven",
    assetIndex:"api", marsPalette:"api",
    snowPalette:"api", hellPalette:"api",
    logo1Palette:"api", logo2Palette:"api", logo3Palette:"api",
    "wormsInstruments":"api", "wo-drumsInstruments":"api",
    "wo-iceInstruments":"api", "wo-hellInstruments":"api",
    l1sTabLegacy:"legacy", fcoltabLegacy:"legacy"  // v28遺留表分類，legacyInfo不再恆空,
  };
  for (const c of "0123456789ab") DATA_TABLE_USAGE["sc"+c+"Palette"] = "api";
  const dataTableUsage = name => hasOwn(DATA_TABLE_USAGE, name)
    ? DATA_TABLE_USAGE[name] : null; // v11繼承屬性不回函式
  const drivenDataTables = () => Object.keys(DATA_TABLE_USAGE)
    .filter(n => DATA_TABLE_USAGE[n] === "driven");
  const apiDataTables = () => Object.keys(DATA_TABLE_USAGE)
    .filter(n => DATA_TABLE_USAGE[n] === "api");
  // 只載真正驅動的 17 張，避免開局抓 42 張（含 12 張 SC 色盤）拖慢 boot（v12）
  const loadDrivenDataTables = () => loadDataTables(drivenDataTables());
  async function paletteRgb(name, index) { // A-22 色盤第 index 色 [r,g,b]，越界/型別不符回 null
    if (!Number.isInteger(index) || index < 0) return null;
    const colors = await palette(name);
    if (!colors || index >= colors.length) return null;
    const c = colors[index];
    return Array.isArray(c) && c.length >= 3 &&
      c.slice(0, 3).every(v => Number.isInteger(v) && v >= 0 && v <= 255)
      ? c.slice(0, 3) : null; // v11色值須 0-255 整數，負值/超界/小數不產生假 rgb
  }
  async function paletteCss(name, index) {
    const c = await paletteRgb(name, index);
    return c ? `rgb(${c[0]},${c[1]},${c[2]})` : null;
  }
  // 主題色盤：COLTAB1 字串 SNOW 0x50059/MARS 0x5006b/HELL 0x500c0，xref 0x1070b 起
  const themePalette = theme => // v33未知主題回null，不冒充雪地色盤
    ["snow","snow-variant","hell","mars"].includes(theme)
      ? palette(theme === "hell" ? "hell" : theme === "mars" ? "mars" : "snow")
      : Promise.resolve(null);
  const remapPalette = theme =>
    ["snow","snow-variant","hell","mars"].includes(theme)
      ? dataTable((theme === "hell" ? "hell" : theme === "mars" ? "mars" : "snow") + "PaletteRemap")
      : Promise.resolve(null);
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
    // v36回拷貝：呼叫端改樂器欄位不毒化共用表
    return t && Array.isArray(t.instruments)
      ? t.instruments.map(x => x && typeof x === "object" ? {...x} : x) : null;
  }
  const SONG_INST_COUNT = {worms:16, "wo-drums":2, "wo-ice":13, "wo-hell":15};
  const samplePath = (song, index) => // v8驗證輸入不回路徑穿越假路徑
    // v36逐首樂器數上限：wo-drums inst16 等不存在檔不回假路徑（舊版一律<=64）
    (hasOwn(SONG_INST_COUNT, song) && Number.isInteger(index) &&
     index>=1 && index<=SONG_INST_COUNT[song])
      ? `sound/music/${song}/${song}_inst${String(index).padStart(2,"0")}.wav` : null;
  async function instrumentUsage(song) { // 逐樂器實際觸發次數（v34照EXE：note無樂器沿用儲存樂器觸發0x340ae、delay抑制0x34163、tick重觸發/延遲0x34715/0x34770每列各一次tick==lo%speed）
    const arm = await armSong(song); if (!arm) return null;
    const counts = {}, stored = {};
    const evs = [...(arm.events_one_pass || [])].sort((a,b)=>a.time_sec-b.time_sec);
    for (const ev of evs) {
      if (ev.instrument) stored[ev.channel]=ev.instrument;
      const e0=(ev.eff||[])[0], e1=(ev.eff||[])[1];
      const suppressed = !!(e0 && e1 && e0[0]===14 && (e0[1]>>4)===13 &&
        ((e0[1]&15)>0 || e1[0]===14) && (e1[1]>>4)===13 && (e1[1]&15)>0);
      const i=stored[ev.channel];
      if (ev.note && i && !suppressed) counts[i]=(counts[i]||0)+1; // 列首觸發（含無樂器note沿用儲存樂器）
      if (i && !suppressed) for (const [ef,param] of ev.eff||[]) {
        if (ef===14 && ((param>>4)===9 || (param>>4)===13))
          counts[i]=(counts[i]||0)+1; } // tick觸發每欄一次，lo>=speed或lo=0亦觸發
    }
    return (arm.instruments||[]).map(i => ({index:i.index, notes:counts[i.index]||0,
      length:i.length, volume:i.volume, sample:samplePath(song,i.index)}));
  }
  const midiPath = () => null;   // v8 MIDI未內嵌，不回不存在路徑（研究檔見提取器輸出）
  const rawArmPath = () => null;  // v8 raw ARM未內嵌，不回不存在路徑
  // reference 逐格 → 整表裁切對照：遊戲用 sheet+rect 取代 868 逐幀/54 切片/4 kodata 切片
  // A-23 rect 邊界檢查：越界/非整數回 null，不給假 rect（比照 waveFrameRect）
  const wormFrameRect = i => Number.isInteger(i) && i >= 0 && i <= 959
    ? ({sheet:"image/mars/worms.png", sx:(i%20)*16, sy:Math.floor(i/20)*16, w:16, h:16})
    : null; // sheet 20欄x48列=960格
  // A-17 圖示對照查 icons_weapons.json 的 col/row（武器表 idx 與格序不同：
  // 香蕉24=col7,row1、迷你槍25=col6、綿羊26=col8；19-21 為空白格 null）。
  // 同步 API 無法 await dataTable，故將該表 col/row 逐筆登記於此（與 json 一致）。
  const ICON_WEAPON_CELLS = [
    [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],[9,0],[10,0],[11,0],[12,0],
    [0,1],[1,1],[2,1],[3,1],[4,1],[5,1],null,null,null,[9,1],[10,1],[7,1],[6,1],[8,1],
    [3,0],[5,0],[9,0]];
  const iconRect = (i, silhouette) => {
    const cell = Number.isInteger(i) ? ICON_WEAPON_CELLS[i] : null;
    if (!cell) return null; // 越界或空白格（19-21）
    const [col, row] = cell, r = row + (silhouette ? 2 : 0); // 剪影列 row+2
    if (!(col >= 0 && col <= 12 && r >= 0 && r <= 3)) return null;
    return {sheet:"image/mars/icons.png", sx:col*24, sy:r*24, w:24, h:24};
  };
  const kodataStripRect = i => Number.isInteger(i) && i >= 0 && i <= 3
    ? ({sheet:"image/mars/kodata.png", sx:0, sy:i*14, w:288, h:14}) // 288x56/4條=14高
    : null;
  function referenceReplacement(path) { // reference 檔的整表替代來源，無則 null
    if (typeof path !== "string") return null;
    try { validPath(path); } catch (e) { return null; } // v13穿越/絕對路徑不回替代來源（防禦性修正）
    let m = path.match(/^image\/worms_frames\/frame_?(\d+)\.png$/);
    if (m) return wormFrameRect(+m[1]);
    // A-17 提取器實際檔名 icons/24_banana_bomb.png（剪影 _silhouette 後綴）
    m = path.match(/^image\/icons\/(\d+)_([^/]*)\.png$/);
    if (m) return iconRect(+m[1], /_silhouette$/.test(m[2]));
    m = path.match(/^image\/icons\/icon_?(\d+)\.png$/); // 舊命名相容
    if (m) return iconRect(+m[1]);
    m = path.match(/^image\/(?:mars\/)?kodata\/strip(\d)\.png$/);
    if (m) return kodataStripRect(+m[1]);
    m = path.match(/^image\/water\/layer(\d)_frame(\d)\.png$/);
    if (m) return waveFrameRect("water", +m[1], +m[2]);
    m = path.match(/^image\/hell\/lava\/layer(\d)_frame(\d)\.png$/);
    if (m) return waveFrameRect("lava", +m[1], +m[2]);
    m = path.match(/^data\/indexed\/(.+)\.bin$/);
    if (m) { if (m[1].split("/").some(seg => !seg || seg === "." || seg === ".."))
        return null; // v36 indexed路徑穿越不回樹外sheet假路徑
      return {sheet:"image/"+m[1]+".png",
        note:"indexed 為調色盤索引中間格式，整圖 PNG 已驅動，不需載入"}; }
    m = path.match(/^image\/palette\/(.+)\.png$/);
    if (m) { const pal = "data/"+m[1]+".palette.json";
      if (!Object.values(DATA_TABLES).includes(pal)) return null; // v34未知色票不回不存在路徑
      return {data:pal,
        note:"palette 色票圖，色值改讀 data/*.palette.json（Assets.palette）"}; }
    if (path === "image/water_sheet.png" || path === "image/hell/lava_sheet.png")
      return {sheet:path,
      note:"水/熔岩整表 game 檔（v15 修正誤刪），slim/IDB 皆保留"};
    if (/^data\/music\/[^/]+\.mid$/.test(path)) return {note:"MIDI 轉出研究檔，遊戲播 ARM JSON+樂器 WAV"};
    if (/^data\/music\/[^/]+\.arm$/.test(path))
      return {note:"raw ARM 複本，遊戲讀 .arm.json"};
    if (/^data\/(raw|decompressed)\//.test(path)) // v32原檔/解壓中間檔，整圖PNG已驅動
      return {note:"原檔/解壓中間格式，遊戲用整圖PNG與data對照表，不需載入"};
    if (/^data\/music\/[^/]+\.sam$/.test(path)) // v33SAM樣本庫已切逐樂器WAV
      return {note:"SAM樣本庫，遊戲播逐樂器WAV，不需載入"};
    if (path === "image/mars/loading.png") // v33LOADING原圖demo未附檔
      return {note:"LOADING原圖試玩版未附檔，有檔顯示圖、無檔中文載入字，不合成冒充"};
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
  async function hasFile(path) {
    if (typeof path !== "string" || !path) return false;
    try { validPath(path); } catch (e) { return false; } // v36不探測../等樹外路徑
    if (!mode) return false; // v10未偵測不假陽性（舊版mode=null落到ok=true）
    const gen = assetGen; // v10 reset競態：await期間世代改變，舊結果不回填快取
    // v32：loading/remap依實際索引判定（完整版匯入有檔可顯示）；embedded缺檔由embeddedHas回false不發請求
    if (mode === "embedded") return embeddedHas(path); // A-18 先判 embedded，不被缺索引恆 true 蓋過
    if (mode === "idb" && isReferenceOnly(path)) return false; // v28 IDB略過檔回false不假陽性
    const idx = await assetIndex().catch(() => null);
    if (gen !== assetGen) return false;
    if (!idx || !Array.isArray(idx.files)) return false; // A-18 無索引不假陽性宣稱存在
    if (!hasFile._set || hasFile._idx!==idx) { hasFile._idx=idx; hasFile._set=new Set(idx.files.map(f=>f.path)); }
    if (!hasFile._set.has(path)) return false;
    // v33索引有列不代表實檔還在：IDB查鍵集合、relative查HEAD，結果快取
    if (!hasFile._actual) hasFile._actual = new Map();
    const _cached = hasFile._actual.get(path); // v8實檔快取60秒TTL，檔案事後被刪/換版會重查
    if (_cached && performance.now()-_cached.t<60000) return _cached.ok;
    let ok = true, definitive = true;
    try {
      if (mode === "idb") { // v10鍵集合60秒TTL，IDB事後被清/換版會重查（舊版無TTL恆舊）
        if (!hasFile._keys || performance.now() - hasFile._keys.t >= 60000) {
          const entry = {t: performance.now(), p: null};
          entry.p = idbKeys().catch(e => { if (hasFile._keys === entry) hasFile._keys = null; throw e; }); // v34暫時失敗不毒化
          hasFile._keys = entry; }
        ok = (await hasFile._keys.p).has(path); }
      else if (mode === "relative") ok = await probeFile(path); // v11同探測取消/Content-Type
    } catch (e) { ok = false; definitive = false; } // v34網路/IDB暫時錯誤不寫入快取，之後可重查
    if (gen !== assetGen) return false; // v10舊世代不寫入reset後的新快取
    if (ok || definitive) hasFile._actual.set(path, {ok, t:performance.now()});
    return ok;
  }
  async function unreferencedFiles() {
    const a = await referenceAudit(); return a ? a.unreferenced : null;
  }
  async function sfxSegment(i) {
    const t = await dataTable("sfxSegments");
    return t && t.segments ? t.segments.find(x => x && x.index === i) || null : null; // v34依index欄位查，不假設順序
  }
  async function iconWeapon(i) {
    const t = await dataTable("iconsWeapons");
    return t && t.weapons ? t.weapons.find(x => x && x.table_index === i) || null : null; // v34依table_index查
  }
  async function animEntry(i) { // anim_table 0x5b38e 第 i 筆
    const t = await dataTable("referenceTables");
    const d = t && t.anim_table && t.anim_table.data;
    return d && Number.isInteger(i) && i >= 0 && i < 67 && d[i] ? {start:d[i][0],end:d[i][1],step:d[i][2], // v34動畫表67筆越界回null
      anchorX:d[i][3],anchorY:d[i][4],trigger:d[i][5]} : null;
  }
  async function stampMask(size) { // 圖章遮罩座標 0x29a94
    const t = await dataTable("referenceTables");
    const st = t && t.stamp_masks && t.stamp_masks.stamps;
    return st && hasOwn(st, size) && Array.isArray(st[size])
      ? st[size].slice() : null; // v11 size=constructor 不回繼承函式
  }
  const waveFrameRect = (kind, layer, frame) => {
    // v36 kind 只認 water/lava（舊版未知kind一律冒充water）；132x18
    // 5層x8幀（列距132、幀距2376=0x948、層距0x4a40，舊216x11逐列錯位）
    if (!(kind === "water" || kind === "lava") ||
        !(Number.isInteger(layer) && layer>=0 && layer<5 &&
          Number.isInteger(frame) && frame>=0 && frame<8)) return null; // A-23 越界/非整數不給假rect
    return ({
    sheet: kind === "lava" ? "image/hell/lava_sheet.png" : "image/water_sheet.png",
    sx:0, sy:(layer*8+frame)*18, w:132, h:18}); };
  // v36主題背景（324x256列距324，blit 0x37ba0）：雪地=通用layer以SNOW
  // 色盤著色（0x10705）；火星=mars色盤版追加替代（mlayer未附）；地獄=back1/2。
  // 未知主題回 null 不冒充雪地。near=中層（透明128）、far=遠層。
  const themeBackground = theme => {
    const spec = {
      snow: {near:"image/snow/layer2.png", far:"image/snow/layer3.png"},
      "snow-variant": {near:"image/snow/layer2.png", far:"image/snow/layer3.png"},
      mars: {near:"image/mars/layer2.png", far:"image/mars/layer3.png"},
      hell: {near:"image/hell/back1.png", far:"image/hell/back2.png"}};
    return hasOwn(spec, theme) ? {...spec[theme], w:324, h:256} : null;
  };
  // v14：api23 表真正驅動。detect/import 成功後背景 warmUp：載齊 driven+api 表、
  // 色盤套 CSS 變數供介面取色、樂器/索引驗證摘要掛 window 並發事件。
  // 證據：COLTAB1 SNOW0x50059/MARS0x5006b/HELL0x500c0、LOGO WCT 0x5031c/0x50344、
  // sc0.wct表0x5e9c4、ARM表0x5ec8c。engine/ui 不呼叫 API 也能受惠（json 快取命中）。
  let warmPromise = null, warmSummary = null;
  function applyPaletteCss(name, colors) {
    if (!name || !colors || typeof document === "undefined") return 0; // v8空名不拋錯
    if (typeof name !== "string" || !/^[A-Za-z][A-Za-z0-9_]*$/.test(name))
      return 0; // v11色盤名稱驗證；v36去連字號：dataset鍵含-會拋SyntaxError
    const root = document.documentElement; let n = 0;
    if (!Array.isArray(colors)) return 0; // v10色盤型別防呆
    colors.slice(0, 256).forEach((c, i) => { if (Array.isArray(c) && c.length >= 3 && // v36色盤上限256，超量不灌CSS變數
        c.slice(0, 3).every(v => Number.isInteger(v) && v >= 0 && v <= 255)) {
      root.style.setProperty(`--worms-pal-${name}-${i}`,
        `rgb(${c[0]},${c[1]},${c[2]})`); n++; } }); // v11色值 0-255 整數才寫入
    root.dataset["wormsPal" + name[0].toUpperCase() + name.slice(1)] = String(n);
    return n;
  }
  let integrityNotice = ""; // v30完整性提示保留，回選單時仍顯示
  async function verifyDriven() { // asset_index 逐檔核對 driven/api 是否齊全
    const gen = assetGen; // A-20 世代檢查：重匯入/清除後舊驗證結果不套用
    const idx = await assetIndex(); if (!idx || !idx.files || gen !== assetGen) return null;
    const missing = [];
    let todo = idx.files.filter(f => ["game","data"].includes(f.usage) &&
      !(mode === "idb" && isReferenceOnly(f.path)));
    if (mode === "relative") { // v8 relative只抽驗關鍵檔+每16檔一檔，不逐289檔HEAD耗手機流量
      const rot = verifyDriven._rot = ((verifyDriven._rot || 0) + 5) % 16; // v10輪替偏移，歷次稽核覆蓋全檔（舊版固定抽同一批）
      todo = todo.filter((f,i) => KEY_FILES.includes(f.path) || i % 16 === rot); }
    if (mode === "idb") { // A-20 getAllKeys 一次比對，不逐檔讀 blob 進記憶體
      const keys = await idbKeys().catch(() => null);
      if (gen !== assetGen) return null;
      if (!keys) return {checked: todo.length, missing: todo.map(f => f.path)};
      for (const f of todo) if (!keys.has(f.path)) missing.push(f.path);
      return {checked: todo.length, missing};
    }
    for (let i = 0; i < todo.length; i += 24) { // v28分批平行，不逐檔佔滿連線拖慢boot
      if (gen !== assetGen) return null;
      await Promise.all(todo.slice(i, i + 24).map(async f => {
        try { if (mode === "embedded") { if (!embeddedHas(f.path)) missing.push(f.path); }
          else if (!await probeFile(f.path)) missing.push(f.path); } // v11取消body+Content-Type，HTML fallback 不算存在
        catch (e) { missing.push(f.path); } })); }
    missing.sort(); // v36分批平行push順序不定，排序使提示/測試可重現
    return gen !== assetGen ? null
      : {checked: todo.length, missing}; // v30 checked不含被略過的reference檔
  }
  // A-20 warmUp 延後計時器 handle 可取消（resetAssetCaches/clearCache 呼叫）
  let warmIdleId = null, warmDelayTimer = null, warmVerifyTimer = null;
  function cancelWarmUpTimers() {
    if (warmIdleId !== null && typeof cancelIdleCallback === "function")
      cancelIdleCallback(warmIdleId);
    warmIdleId = null;
    if (warmDelayTimer !== null) clearTimeout(warmDelayTimer);
    if (warmVerifyTimer !== null) clearTimeout(warmVerifyTimer);
    warmDelayTimer = warmVerifyTimer = null;
    warmUp._pending = false; warmUp._deferred = false; // v13取消後可重新排程
  }
  function warmUp() {
    if (warmPromise || !mode) return warmPromise;
    if (warmUp._pending) return null; // v13延後期間重入不搶先預載（防禦性修正）
    // v28延後至閒置再預載，不與boot搶頻寬；verifyDriven背景驗證半套
    if (!warmUp._deferred) { warmUp._deferred=true; warmUp._pending=true;
      const gen = assetGen; // A-20 世代檢查：舊計時器不以新 mode 跑舊驗證/預載
      const go=()=>{ warmDelayTimer = null; warmUp._pending=false;
        if (gen !== assetGen) return; warmUp._deferred=false; warmUp(); };
      if (window.requestIdleCallback)
        warmIdleId = requestIdleCallback(()=>{ warmIdleId = null;
          if (gen === assetGen) warmDelayTimer = setTimeout(go,6000); },{timeout:10000});
      else warmDelayTimer = setTimeout(go,8000);
      warmVerifyTimer = setTimeout(()=>{ warmVerifyTimer = null;
        if (gen !== assetGen) return;
        verifyDriven().then(v=>{ if (gen !== assetGen) return;
          if (v && v.missing.length) { // v30完整性核對提早跑，不延後6-8秒
          console.warn("資源完整性：缺少 "+v.missing.length+" 檔", v.missing.slice(0,10));
          integrityNotice="資源不完整：缺少 "+v.missing.length+" 檔，建議重新下載完整遊戲包。";
          const el=document.getElementById("menuMsg");
          if (el) el.textContent=integrityNotice; } }).catch(()=>{}); }, 1200);
      return null; }
    const gen=assetGen; // v26世代檢查
    // v10全套稽核僅限localhost：file://（hostname="")與正式主機不跑稽核、不載api表
    const isLocal = ["localhost","127.0.0.1","[::1]"].includes(location.hostname);
    warmPromise = (async () => {
      // v10 ARM四首延後至戰鬥/點播才載（playMusic/songInfo按需），warmUp不預載大表搶boot
      const drivenNoArm = drivenDataTables().filter(n => !/Arm$/.test(n));
      const tables = await loadDataTables(isLocal
        ? [...drivenNoArm, ...apiDataTables()] : drivenNoArm); // v8正式流程只載driven表，全套稽核僅本機
      const loaded = Object.entries(tables).filter(([,v]) => v).map(([k]) => k);
      let cssVars = 0; // v28移除未用CSS變數寫入（18x256個無引用）
      const usage = {};
      if (isLocal) for (const song of SONGS) usage[song] = await instrumentUsage(song).catch(() => null); // v8非本機不跑稽核計算
      if (gen!==assetGen) return null; // v26舊warmUp不回填
      const summary = {mode, tablesLoaded: loaded.length,
        tablesTotal: drivenNoArm.length + (isLocal ? apiDataTables().length : 0), // v10與實際預載集合一致
        paletteCssVars: cssVars,
        instruments: Object.fromEntries(Object.entries(usage).map(([k,v]) =>
          [k, v ? v.filter(i=>i.notes>0).length + "/" + v.length : null])),
        // v10以下全套稽核僅localhost執行（舊版所有主機/file都跑，含dataTableAudit載全部42表）
        drivenRatio: isLocal ? await drivenRatio().catch(() => null) : null,
        resources: isLocal ? await resourcesSummary().catch(() => null) : null,
        samples: isLocal ? Object.fromEntries(await Promise.all(SONGS.map(async s =>
          [s, await sampleAudit(s).catch(() => null)]))) : {},
        sfx: isLocal ? await sfxAudit().catch(() => null) : null,
        music: isLocal ? await musicAudit().catch(() => null) : null,
        sprite: isLocal ? await spriteAudit().catch(() => null) : null,
        dataTables: isLocal ? await dataTableAudit().catch(() => null) : null,
        indexed: isLocal ? await indexedInfo().catch(() => null) : null,
        kodata: isLocal ? await kodataInfo().catch(() => null) : null,
        inventory: isLocal ? await assetUsageSummary().catch(() => null) : null,
        manifest: isLocal ? await manifestInfo().catch(() => null) : null,
        fieldAudit: isLocal ? await dataFieldAudit().catch(() => null) : null,
        referenceAudit: isLocal ? await referenceAudit().catch(() => null) : null};
      if (gen!==assetGen) return null; // v10稽核await期間reset，舊世代不覆寫warmSummary/window
      warmSummary = summary;
      if (typeof window !== "undefined" && isLocal) {
        window.__wormsAssets = warmSummary; // v28稽核全域限本機
        window.dispatchEvent(new CustomEvent("worms-assets-ready",
          {detail: warmSummary}));
      }
      return warmSummary;
    })().catch(e => { if (gen === assetGen) warmPromise = null; // A-20 舊世代不誤清新 warmPromise
      console.warn("素材預載失敗（不擋遊戲）", e); return null; });
    return warmPromise;
  }
  // v15：64 資源逐檔用途（manifest.resources 同源核對）
  async function resourceUsage(source) {
    const m = await dataTable("manifest"); if (!m || !m.resources) return null;
    const r = m.resources.find(x => x && typeof x.source === "string" &&
      x.source.toUpperCase() === String(source).toUpperCase()); // v34source大小寫不敏感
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
  async function referenceBreakdown() { // v26 reference968逐類分解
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
  async function sfxAudit() { // v24：61/67可觸發；舊提取輸出 reachable 過時（46/63/65誤標），以現行表為準
    const t = await dataTable("sfxSegments"); if (!t) return null;
    const segs = t.segments || [];
    const present = await Promise.all(segs.map(x =>
      hasFile(x.file || ("sound/worms_" + String(x.index).padStart(2, "0") + ".wav"))
        .catch(() => false))); // v32依WAV實檔核對，缺檔不宣稱可播
    return {segments:segs.length, sampleRate:t.sample_rate || 15360,
      playable:segs.filter((x,i)=>!SFX_UNREACHED[x.index] && present[i]).length,
      filesPresent:present.filter(Boolean).length,
      unreached:segs.filter(x=>SFX_UNREACHED[x.index])
        .map(x=>({index:x.index, reason:SFX_UNREACHED[x.index]})),
      totalSeconds:Math.round(segs.reduce((a,x)=>a+(x.seconds||0),0)*10)/10};
  }
  async function sfxReachable(i) { return Number.isInteger(i) && i >= 0 && i <= 66 &&
    !hasOwn(SFX_UNREACHED, i); } // v11段號值域+繼承屬性防呆
  async function musicAudit() { // v26曲目表0x5ec8c全12槽(TEST八槽)，demo附4首
    const m = await manifestInfo();
    const songs = {};
    for (const song of SONGS) songs[song] = await sampleAudit(song).catch(()=>null);
    const present = []; // v32依ARM JSON實檔核對，缺檔曲不列present；v33再核對逐樂器WAV齊全才列present
    for (const song of SONGS) {
      if (!await hasFile(`data/music/${song}.arm.json`).catch(() => false)) continue;
      const arm = await armSong(song).catch(() => null);
      const insts = arm && Array.isArray(arm.instruments) ? arm.instruments : [];
      const ok = insts.length && (await Promise.all(insts.map(i =>
        hasFile(samplePath(song, i.index)).catch(() => false)))).every(Boolean);
      if (ok) present.push(song); }
    return {present, slots:12, testSlots:8, // v26全表12/TEST8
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
    const ENGLISH=[75,77,78,79,97,98,740,741,742,743,744,745,746,747,928,929,930,931,932,933,934,935,936,937,938,948,949,950,951,952,953,954,955,956,957,958];
    const DEAD=[35,36,37,492,800,916,917,918,919]; // v28死幀9格（872-874噴火斜向遮罩已接，0x1c981/0x1c9c5）
    const nonempty=t.nonempty_count ?? non.length;
    return {cells:frames.length, nonempty,
      empty:t.empty_count ?? frames.length-non.length,
      animCovered:inAnim.length, englishTextCells:ENGLISH, weaponCrateCells:[38,39,59],
      deadCells:DEAD, connectedCells:non.filter(f=>!ENGLISH.includes(f.index)&&!DEAD.includes(f.index)).length, pendingCells:[], // v29逐格實算已接數，不用公式推算
      notInAnim:non.filter(f=>!(f.anim_states||[]).length).map(f=>f.index)};
  }
  async function frameStates(i) { // sprite格所屬anim state清單
    const t = await dataTable("wormsSpriteFrames");
    const f = t && (t.frames||[]).find(x => x && x.index === i); // v34依index欄位查
    return f ? {index:i, nonempty:!!f.nonempty, states:f.anim_states||[],
      rect:wormFrameRect(i)} : null;
  }
  async function kodataInfo() { // kodata.json strip rects/segments（v17提取器）
    const t = await dataTable("kodata"); if (!t) return null;
    return {size:t.size, strips:t.strips, stripH:t.strip_h || 14,
      stripRects:(t.strip_rects || [0,1,2,3].map(i=>kodataStripRect(i)))
        .map((r,i)=>({sheet:"image/mars/kodata.png",...r})), // v33補sheet欄與kodataStripRect一致
      segments:t.segments || null, drawRule:t.draw_rule || null};
  }
  const indexedPath = rel => { // v36非字串/穿越路徑回null不噴TypeError/不回樹外路徑
    if (typeof rel !== "string" || !rel || rel.includes("\\") ||
        rel.split("/").some(seg => !seg || seg === "." || seg === ".."))
      return null;
    return "data/indexed/" + rel.replace(/\.[^.]+$/, "").toLowerCase() + ".bin"; };
  async function indexedInfo() { // indexed 中間格式（slim 實檔 0）（整圖已驅動）
    const m = await manifestInfo();
    return (m && m.indexedSummary) ||
      {files:31, usage:"reference", slimIncluded:false};
  }
  async function dataTableAudit() { // 42表登記 vs 實際載入（slim 含 legacy2 表）
    const tables = await loadDataTables();
    const by = u => Object.keys(DATA_TABLE_USAGE).filter(n=>DATA_TABLE_USAGE[n]===u)
      .map(n=>({name:n, loaded:!!tables[n]}));
    return {driven:by("driven"), api:by("api"), legacy:by("legacy"),
      loaded:Object.values(tables).filter(Boolean).length,
      registered:Object.keys(DATA_TABLE_USAGE).length};
  }
  async function resourceOutputs(source) { // 64資源逐檔：slim實檔 vs 略過清單
    const m = await dataTable("manifest"); if (!m || !m.resources) return null;
    const r = m.resources.find(x=>x && typeof x.source==="string" &&
      x.source.toUpperCase()===String(source).toUpperCase()); if (!r) return null; // v34source大小寫不敏感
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
    const key = paletteTableName(name);
    const t = key ? await dataTable(key) : null; if (!t) return null;
    const colors = t.colors || [];
    return {name, colorCount:t.color_count ?? colors.length,
      distinctColors:t.distinct_colors ?? (colors.length ? new Set(colors.map(c=>c.join(","))).size : null),
      duplicateColors:t.duplicate_colors ?? (colors.length ? colors.length - new Set(colors.map(c=>c.join(","))).size : null), // v33重映射色盤無此欄時實算，不回null/空陣列冒充
      blackIndices:t.black_indices || colors.map((c,i)=>c.every(v=>v===0)?i:null).filter(x=>x!==null),
      transparentIndex:t.transparent_index !== undefined ? t.transparent_index : 128}; // v34 null=無透明色，不冒充128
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
    return t && t.fonts && hasOwn(t.fonts, name) ? t.fonts[name] || null : null; // v11同上
  }

  return {detect, importFolder, image, json, jsonCached, optionalJson, optionalStatus, optionalFiles: OPTIONAL_FILES.slice(),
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
          referenceAudit, fileReference, unreferencedFiles, hasFile,
          sfxUnreached: {...SFX_UNREACHED},
          waveFrameRect, themeBackground, backgroundFiles: BACKGROUND_FILES.slice(),
          warmUp, verifyDriven, applyPaletteCss,
          get warmSummary() { return warmSummary; },
          terrainTab,
          dataTables: {...DATA_TABLES}, isReferenceOnly, arrayBuffer, url,
          pinUrl: pinBlob, unpinUrl: unpinBlob, // v11使用中 blob URL pin，LRU 不 revoke
          resetAssetCaches, // A-19 供 ui boot(fromImport) 呼叫（預設保留 mode 並重排 warmUp）
          clearCache() { resetAssetCaches({clearMode: true}); }, // A-19 統一失效含 mode/notice/計時器/hasFile._set
          keyFiles: KEY_FILES.slice(),
          get mode() { return mode; },
          get lastDetect() { return lastDetect // v36回拷貝，呼叫端改missing不毒化notice
            ? {...lastDetect, missing: (lastDetect.missing || []).slice()} : null; },
          get notice() { // v28依最終mode產生提示，IDB完整版成功不誤報降級
            if (integrityNotice) return integrityNotice; // v30半套提示保留顯示
            if (mode==="embedded" || mode==="idb") return "";
            if (lastDetect && lastDetect.indexBad)
              return "資源索引缺失或不完整，部分音效/對照表可能缺失。建議重新下載完整遊戲包。";
            if (lastDetect && lastDetect.fileProtocol && mode !== "idb")
              return "內建資源缺失，無法進入遊戲。請重新下載完整遊戲包後再開啟 index.html。";
            if (lastDetect && lastDetect.manifestBad)
              return "資源清單缺失或內容不符，已降級進入（部分音效/對照表可能缺失）。建議重新下載完整遊戲包。";
            if (lastDetect && lastDetect.relativeHalf)
              return "偵測到遊戲根目錄有半套資源，缺少：" + lastDetect.missing.join("、") +
                "。請重新下載完整遊戲包。";
            return "";
          }};
})();
