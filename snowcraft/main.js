// --- 遊戲參數 ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
const resultDiv = document.getElementById('result');

const scoreDisplay = document.getElementById('scoreDisplay');
const levelDisplay = document.getElementById('levelDisplay');

const showDescBtn = document.getElementById('showDescBtn');
const descDiv = document.getElementById('desc');
const closeDescBtn = document.getElementById('closeDescBtn');
const loadingIndicator = document.getElementById('loadingIndicator');
const loadingProgress = document.getElementById('loadingProgress');
const skipLoadingBtn = document.getElementById('skipLoadingBtn');

// 排行榜相關元素
const leaderboardModal = document.getElementById('leaderboardModal');
const leaderboardList = document.getElementById('leaderboardList');
const closeLeaderboardBtn = document.getElementById('closeLeaderboardBtn');
const closeLeaderboardBtn2 = document.getElementById('closeLeaderboardBtn2');
const clearLeaderboardBtn = document.getElementById('clearLeaderboardBtn');
const showLeaderboardBtn = document.getElementById('showLeaderboardBtn');
const restartCurrentLevelBtn = document.getElementById('restartCurrentLevelBtn');
const restartFromFirstLevelBtn = document.getElementById('restartFromFirstLevelBtn');

// 跳關相關元素
const skipLevelModal = document.getElementById('skipLevelModal');
const skipLevelInput = document.getElementById('skipLevelInput');
const closeSkipLevelBtn = document.getElementById('closeSkipLevelBtn');
const confirmSkipLevelBtn = document.getElementById('confirmSkipLevelBtn');
const cancelSkipLevelBtn = document.getElementById('cancelSkipLevelBtn');
const decreaseLevelBtn = document.getElementById('decreaseLevelBtn');
const increaseLevelBtn = document.getElementById('increaseLevelBtn');
const toggleMenuBtn = document.getElementById('toggleMenuBtn');
const skipToLevelBtn = document.getElementById('skipToLevelBtn');

// 排行榜相關函數
function getLeaderboard() {
  try {
    const v = JSON.parse(localStorage.getItem('snowcraft_leaderboard') || '[]');
    return Array.isArray(v) ? v.filter(r => r && isFinite(r.score)) : [];
  } catch(e) { return []; }
}
function escHtml(t){ return String(t ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function saveLeaderboard(leaderboard) {
  localStorage.setItem('snowcraft_leaderboard', JSON.stringify(leaderboard));
}

function addScoreToLeaderboard(score) {
  // 0分或負分不列入排行榜
  if (score <= 0) {
    return { leaderboard: getLeaderboard(), isInTop10: false, rank: 0 };
  }
  
  const leaderboard = getLeaderboard();
  const newScore = {
    score: score,
    date: new Date().toLocaleDateString('zh-TW'),
    time: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
    id: Date.now() + '-' + Math.random().toString(36).slice(2,8)
  };
  
  leaderboard.push(newScore);
  leaderboard.sort((a, b) => b.score - a.score); // 按分數降序排列
  
  // 只保留前10名
  const top10 = leaderboard.slice(0, 10);
  saveLeaderboard(top10);
  
  // 檢查當前分數是否進入排行榜
  const rank = top10.indexOf(newScore) + 1;
  const isInTop10 = rank > 0;
  window._lastScoreId = newScore.id;
  
  return { leaderboard: top10, isInTop10, rank };
}

function clearLeaderboard() {
  localStorage.removeItem('snowcraft_leaderboard');
  showLeaderboard();
}

function showLeaderboard(currentScore = null) {
  const leaderboard = getLeaderboard();
  let html = '';
  
  if (leaderboard.length === 0) {
    html = '<p style="text-align:center;color:#666;">尚無記錄</p>';
  } else {
    // 使用表格結構來確保對齊
    html = `
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;font-family:Arial,sans-serif;">
        <thead>
          <tr style="border-bottom:2px solid #2a5;">
            <th style="text-align:center;padding:8px;color:#2a5;font-weight:bold;width:20%;">排名</th>
            <th style="text-align:center;padding:8px;color:#2a5;font-weight:bold;width:25%;">分數</th>
            <th style="text-align:center;padding:8px;color:#2a5;font-weight:bold;width:30%;">日期</th>
            <th style="text-align:center;padding:8px;color:#2a5;font-weight:bold;width:25%;">時間</th>
          </tr>
        </thead>
        <tbody>
    `;
    
    leaderboard.forEach((entry, index) => {
      // 檢查是否為當前分數
      const isCurrentScore = currentScore !== null && entry.id && entry.id === window._lastScoreId;
      const color = isCurrentScore ? '#d22' : '#333';
      const fontWeight = isCurrentScore ? 'bold' : 'normal';
      const bgColor = isCurrentScore ? 'rgba(210,34,34,0.1)' : 'transparent';
      
      html += `
        <tr style="background-color:${bgColor};border-bottom:1px solid #eee;">
          <td style="text-align:center;padding:8px;color:${color};font-weight:${fontWeight};">
            ${index + 1}
            ${isCurrentScore ? `<br><span style="color:#d22;font-size:11px;">${index === 0 ? '(新紀錄！)' : ''}</span>` : ''}
          </td>
          <td style="text-align:center;padding:8px;color:${color};font-weight:${fontWeight};">
            ${entry.score}分
          </td>
          <td style="text-align:center;padding:8px;color:${color};font-weight:${fontWeight};">
            ${escHtml(entry.date)}
          </td>
          <td style="text-align:center;padding:8px;color:${color};font-weight:${fontWeight};">
            ${escHtml(entry.time)}
          </td>
        </tr>
      `;
    });
    
    html += '</tbody></table>';
  }
  
  leaderboardList.innerHTML = html;
  leaderboardModal.style.display = 'block';
}

// 跳關相關函數
function showSkipLevelModal() {
  if (skipLevelModal) {
    skipLevelModal.style.display = 'block';
    if (skipLevelInput) {
      // 填入上次挑戰的關卡號碼
      skipLevelInput.value = lastChallengedLevel;
      skipLevelInput.focus();
      // 選中輸入框內容，方便用戶直接輸入新號碼
      skipLevelInput.select();
    }
  }
}

function hideSkipLevelModal() {
  if (skipLevelModal) {
    skipLevelModal.style.display = 'none';
  }
}

function skipToLevel(targetLevel) {
  // 驗證關卡號碼
  if (targetLevel < 1 || targetLevel > 50) {
    showSkipLevelMessage('關卡號碼必須在 1-50 之間');
    return false;
  }
  
  // 移除跳關確認詢問，直接允許跳關
  
  // 設置新關卡
  level = targetLevel;
  
  // 記住這次挑戰的關卡
  lastChallengedLevel = targetLevel;
  
  // 清除當前分數
  score = 0;
  
  // 重置玩家狀態
  players.forEach(player => {
    player.hp = PLAYER_MAX_HP;
    player.alive = true;
    player.stunUntil = 0;
    player.charging = false;
    player.charge = 0;
    player.deadState = false;
    player.deadTime = 0;
  });
  
  transitionToLevel(targetLevel);
  
  // 隱藏跳關彈窗
  hideSkipLevelModal();
  
  // 隱藏排行榜彈窗
  if (leaderboardModal) {
    leaderboardModal.style.display = 'none';
  }
  
  // 顯示跳關提示
  showSkipLevelMessage(targetLevel);
  
  return true;
}

function showSkipLevelMessage(targetLevel) {
  // 創建跳關提示訊息
  const messageDiv = document.createElement('div');
  messageDiv.style.cssText = `
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: rgba(0, 0, 0, 0.8);
    color: white;
    padding: 20px 30px;
    border-radius: 10px;
    font-size: 18px;
    font-weight: bold;
    z-index: 1002;
    text-align: center;
  `;
  messageDiv.textContent = typeof targetLevel === 'string' ? targetLevel : `🎯 跳關成功！現在是第 ${targetLevel} 關`;
  
  document.body.appendChild(messageDiv);
  
  // 2秒後自動移除
  setTimeout(() => {
    if (messageDiv.parentNode) {
      messageDiv.parentNode.removeChild(messageDiv);
    }
  }, 2000);
}

// 上下按鈕功能
function decreaseLevel() {
  if (skipLevelInput) {
    let currentValue = parseInt(skipLevelInput.value) || 1;
    currentValue = Math.max(1, currentValue - 1);
    skipLevelInput.value = currentValue;
  }
}

function increaseLevel() {
  if (skipLevelInput) {
    let currentValue = parseInt(skipLevelInput.value) || 1;
    currentValue = Math.min(50, currentValue + 1);
    skipLevelInput.value = currentValue;
  }
}

// 功能表切換功能
function toggleMenu() {
  const gameInfo = document.getElementById('gameInfo');
  const menuButtons = document.getElementById('menuButtons');
  const scoreInfo = document.querySelector('.score-info');
  const levelInfo = document.querySelector('.level-info');
  
  if (gameInfo && menuButtons) {
    const isCollapsed = gameInfo.classList.contains('collapsed');
    
    if (isCollapsed) {
      // 展開功能表
      gameInfo.classList.remove('collapsed');
      menuButtons.style.display = 'flex';
      if (scoreInfo) scoreInfo.style.display = 'block';
      if (levelInfo) levelInfo.style.display = 'block';
      // 保存狀態到localStorage
      localStorage.setItem('snowcraft_menu_collapsed', 'false');
    } else {
      // 縮小功能表
      gameInfo.classList.add('collapsed');
      menuButtons.style.display = 'none';
      if (scoreInfo) scoreInfo.style.display = 'none';
      if (levelInfo) levelInfo.style.display = 'none';
      // 保存狀態到localStorage
      localStorage.setItem('snowcraft_menu_collapsed', 'true');
    }
  }
}

// 初始化功能表狀態
function initMenuState() {
  const gameInfo = document.getElementById('gameInfo');
  const menuButtons = document.getElementById('menuButtons');
  const scoreInfo = document.querySelector('.score-info');
  const levelInfo = document.querySelector('.level-info');
  
  if (gameInfo && menuButtons) {
    // 強制預設為展開狀態（除非用戶明確設置為縮小）
    const isCollapsed = localStorage.getItem('snowcraft_menu_collapsed') === 'true';
    
    if (isCollapsed) {
      // 用戶明確設置為縮小
      gameInfo.classList.add('collapsed');
      menuButtons.style.display = 'none';
      if (scoreInfo) scoreInfo.style.display = 'none';
      if (levelInfo) levelInfo.style.display = 'none';
    } else {
      // 預設展開狀態（包括新用戶和未設置的用戶）
      gameInfo.classList.remove('collapsed');
      menuButtons.style.display = 'flex';
      if (scoreInfo) scoreInfo.style.display = 'block';
      if (levelInfo) levelInfo.style.display = 'block';
      // 確保設置為展開狀態
      localStorage.setItem('snowcraft_menu_collapsed', 'false');
    }
  }
  
  // 開發時：將重置函數暴露到全局，方便調試
  if (typeof window !== 'undefined') {
    window.resetMenuToDefault = resetMenuToDefault;
    window.forceExpandMenu = forceExpandMenu;
    window.initMenuStateImmediate = initMenuStateImmediate;
  }
}

// 重置功能表到預設狀態（開發用）
function resetMenuToDefault() {
  localStorage.removeItem('snowcraft_menu_collapsed');
  initMenuState();
}

// 強制重置為展開狀態（立即生效）
function forceExpandMenu() {
  const gameInfo = document.getElementById('gameInfo');
  const menuButtons = document.getElementById('menuButtons');
  const scoreInfo = document.querySelector('.score-info');
  const levelInfo = document.querySelector('.level-info');
  
  if (gameInfo && menuButtons) {
    gameInfo.classList.remove('collapsed');
    menuButtons.style.display = 'flex';
    if (scoreInfo) scoreInfo.style.display = 'block';
    if (levelInfo) levelInfo.style.display = 'block';
    localStorage.setItem('snowcraft_menu_collapsed', 'false');
  }
}

// 立即初始化功能表狀態（不依賴localStorage）
function initMenuStateImmediate() {
  const gameInfo = document.getElementById('gameInfo');
  const menuButtons = document.getElementById('menuButtons');
  const scoreInfo = document.querySelector('.score-info');
  const levelInfo = document.querySelector('.level-info');
  
  if (gameInfo && menuButtons) {
    // 強制設置為展開狀態
    gameInfo.classList.remove('collapsed');
    menuButtons.style.display = 'flex';
    if (scoreInfo) scoreInfo.style.display = 'block';
    if (levelInfo) levelInfo.style.display = 'block';
  }
}

// 音效: 原版 sndH/sndS 提取 (8bit mono), 全部走 puppetSound 單聲道 (原版 sound channel 1)
// 觸發證據: Lingo cast 99/100/101/102/104 puppetSound 呼叫 (見對照報告)
const ORIG_SOUNDS = {
  bird_tweets: 'sound/081_bird_tweets.wav', laugh: 'sound/082_laugh.wav',
  'Ahhhh!': 'sound/083_Ahhhh_.wav', ugly: 'sound/084_ugly.wav',
  short_chirps: 'sound/085_short_chirps.wav', Whoosh: 'sound/086_Whoosh.wav',
  kids3: 'sound/087_kids3.wav', step: 'sound/088_step.wav',
  kids2: 'sound/089_kids2.wav', kids1: 'sound/090_kids1.wav',
  hit1: 'sound/091_hit1.wav', 'Whoosh Percusive': 'sound/092_Whoosh_Percusive.wav',
  Uh: 'sound/093_Uh.wav', splat: 'sound/094_splat.wav', hit2: 'sound/111_hit2.wav'
};
const _sndCache = {};
let _sndCurrent = null;
let _sndStep2 = null; // 原版 score sound2 通道 (過場 step), 與 puppetSound channel1 獨立
function preloadSounds(){ Object.keys(ORIG_SOUNDS).forEach(n=>{ if(!_sndCache[n]){ _sndCache[n]=new Audio(ORIG_SOUNDS[n]); _sndCache[n].preload='auto'; } }); }
function playScoreStep(){ try{ if(!_sndStep2) _sndStep2=new Audio(ORIG_SOUNDS.step); _sndStep2.currentTime=0; _sndStep2.play().catch(e=>{}); }catch(e){} }
function soundBusy() {
  if (!_sndCurrent || _sndCurrent.paused || _sndCurrent.ended) return false;
  const d = _sndCurrent.duration;
  return !(d > 0) || _sndCurrent.currentTime < d;
}
function puppetSound(name, onlyIfFree) {
  try {
    if (onlyIfFree && soundBusy()) return;   // 原版: if soundBusy(1) then nothing else puppetSound
    if (!_sndCache[name]) _sndCache[name] = new Audio(ORIG_SOUNDS[name]);
    const a = _sndCache[name];
    if (_sndCurrent && _sndCurrent !== a) { try { _sndCurrent.pause(); } catch(e) {} }
    _sndCurrent = a;
    a.currentTime = 0;
    a.play().catch(e => {});
  } catch(e) {}
}
function playThrowSound(isFullPower = false) { puppetSound(isFullPower ? 'Whoosh' : 'Whoosh Percusive'); }
function playHitSound() { puppetSound('hit1'); }

// 控制圈偏移: 紅人右下方 (x+40, y+70) 邏輯座標, 手指按右下方不擋人物
// (原最初版為正下方 x, y+50; 桌機滑鼠同步偏移, 圈位置與抓取判定一致)
const CTRL_OFFSET_X = 40;
const CTRL_OFFSET_Y = 70;
function ctrlPoint(p) { return { x: p.x + CTRL_OFFSET_X, y: p.y + CTRL_OFFSET_Y }; }

// 基礎人物半徑
const BASE_PLAYER_RADIUS = 26;
const BASE_ENEMY_RADIUS = 26;
const SNOWBALL_RADIUS = 10;

// 動態計算人物半徑（電腦版相對更小）
function getPlayerRadius() {
  const isMobileDevice = isMobile();
  return isMobileDevice ? BASE_PLAYER_RADIUS : BASE_PLAYER_RADIUS * 0.8; // 電腦版縮小20%
}

function getEnemyRadius() {
  const isMobileDevice = isMobile();
  return isMobileDevice ? BASE_ENEMY_RADIUS : BASE_ENEMY_RADIUS * 0.8; // 電腦版縮小20%
}
const PLAYER_COUNT = 3;
const ENEMY_START_COUNT = 3;
const ENEMY_ADD_PER_LEVEL = 2;
const PLAYER_MAX_HP = 2;
const ENEMY_MAX_HP = 3;
const STUN_DURATION = 7500; // 原版紅人暈眩 75步×100ms
const ENEMY_THROW_INTERVAL_MIN = 2000; // ms
const ENEMY_THROW_INTERVAL_MAX = 5000; // ms
const ENEMY_THROW_RANGE = 500;
const PLAYER_THROW_RANGE = 600;
const SNOWBALL_BASE_SPEED = 8;  // (舊參數保留相容)
const SNOWBALL_MAX_SPEED = 18;
// --- 原版 (Director Lingo 反編譯) 參數 ---
const ORIG_W = 592, ORIG_H = 320;          // 原版舞台
const CHAR_STEP_MS = 100;                  // 人物節拍 myTempo=5 ticks
const BALL_STEP_MS = 50;                   // 雪球節拍 myTempo=2 ticks
const POWER_MAX = 8;                       // 蓄力 0-8 格
const POWER_MS_PER_LEVEL = 1000/12;        // 每5 ticks(83.3ms)+1格
const ENEMY_COUNTS = [3,5,7,9,12,12];     // 原版各關綠人數
function baseW(){ return isMobile()?BASE_WIDTH:COMPUTER_BASE_WIDTH; }
function baseH(){ return isMobile()?BASE_HEIGHT:COMPUTER_BASE_HEIGHT; }
function osx(){ return baseW()/ORIG_W; }
function osy(){ return baseH()/ORIG_H; }
function enemyCountForLevel(lv){ return lv<=6?ENEMY_COUNTS[lv-1]:Math.min(24,12+(lv-6)*2); } // 跳關>6保留功能, 人數封頂24
function chargePower(now){ return Math.min(POWER_MAX, Math.floor((now-chargeStart)/POWER_MS_PER_LEVEL)); }
function throwSnowball(from, x, y, power){
  const used = new Set(snowballs.filter(b=>b.from===from && !b.dead).map(b=>b.slot));
  let slot = -1; for (let i=0;i<10;i++) if (!used.has(i)) { slot=i; break; }
  if (slot < 0) return false;              // 原版每隊10顆雪球池, 找第一個空 sprite
  const dir = from==='player' ? -1 : 1;
  snowballs.push({x:x, y:y, from:from, power:power, slot:slot,
    rangeSteps: power*2, state:'sb', dropStep:0,
    stepX: dir*20*osx(), stepY: dir*10*osy()});
  return true;
}
const CHARGE_TIME = 667; // 原版蓄力 40 ticks 集滿8格
// 雪球最大/最小飛行距離 - 動態計算
let MIN_THROW_DISTANCE = 40;
let MAX_THROW_DISTANCE = 800; // 增加最大投擲距離

// --- 狀態 ---
let level = 1;
let score = 0;
let players = [];
let enemies = [];
let snowballs = [];
let gameState = 'showGreeting'; // 初始狀態改為 showGreeting
let charging = false;
let chargeStart = 0;
let selectedPlayer = null;
let lastFrameTime = 0;
let charAcc = 0, ballAcc = 0, lastLoopTs = 0;
let draggingPlayer = null;
let pendingDragPos = null; // 最新拖曳座標, 由 rAF 套用 (跟隨即時且不被事件洪流拖慢)
let dragRect = null;
let dragTouchId = null;       // 拖曳開始時快取 canvas rect, touchmove 不再每幀量測版面
let hoverPlayer = null;
let dragOffsetX = 0;
let dragOffsetY = 0;
// 新增：關卡顯示用
let showLevelText = false;
let showLevelTextValue = 1;
let showLevelTextUntil = 0;
let showGreetingUntil = 0;
let cutscene = null;      // {seg, idx, nextAt, onDone} 原版 score 過場幀
let flow = null;          // nextlevel/ridicule 流程計時
let textAlpha = 0;        // sprite2 text blend (ridicule 淡入)
let greenwinAlpha = 0;
// 新增：記住上次挑戰的關卡
let lastChallengedLevel = 1;

// 圖片載入狀態追蹤
let imagesLoaded = 0;
let totalImages = 0; // ORIG_SPRITES 登錄後設定
let imagesReady = false;

// 原版素材: Director cast member 提取 (BITD RLE + CLUT palette, Matte去背)
// [檔案, 註冊點regX, regY] 註冊點為原版 CASt regPoint 相對 bitmap 左上
const ORIG_SPRITES = {
  shadow: ['img/001_shadow.png', 6, 17],
  rAuto1: ['img/002_R_Auto_walk_1.png', 15, 28],
  rAuto2: ['img/003_R_Auto_walk_2.png', 19, 28],
  rRest: ['img/004_R_rest.png', 14, 28],
  rReady: ['img/005_R_ready.png', 15, 28],
  rPop: ['img/006_R_pop.png', 33, 29],
  rCock: ['img/007_R_cock.png', 33, 29],
  rToss: ['img/008_R_toss.png', 33, 31],
  rHit: ['img/009_R_hit.png', 15, 26],
  rHit2: ['img/010_R_hit2.png', 15, 26],
  rDaze1: ['img/011_R_daze1.png', 21, 37],
  rDaze2: ['img/012_R_daze2.png', 22, 38],
  rDaze3: ['img/013_R_daze3.png', 21, 34],
  rDead: ['img/014_R_dead.png', -4, -4],
  rDead2: ['img/015_R_dead.png', -5, 2],
  rDead3: ['img/016_R_dead.png', -3, 15],
  gYea1: ['img/017_G_yea.png', 22, 26],
  gYea2: ['img/018_G_yea.png', 20, 29],
  gYea3: ['img/019_G_yea.png', 22, 29],
  gWalkH2: ['img/020_G_Walk_H2.png', 12, 29],
  gWalkH1: ['img/021_G_Walk_H1.png', 13, 29],
  gWalkV1: ['img/022_G_Walk_V1.png', 13, 29],
  gWalkV2: ['img/023_G_Walk_V2.png', 11, 28],
  gReady: ['img/024_G_ready.png', 11, 29],
  gWindup: ['img/025_G_windup.png', 7, 23],
  gCock: ['img/026_G_cock.png', 22, 26],
  gToss: ['img/027_G_toss.png', 8, 26],
  gHit: ['img/028_G_Hit.png', 13, 28],
  gHit2: ['img/029_G_Hit2.png', 13, 28],
  gOw: ['img/030_G_ow.png', 12, 28],
  gRecover: ['img/031_G_recover.png', 12, 28],
  gDown: ['img/032_G_down.png', 33, 29],
  gDead1: ['img/033_G_dead.png', 70, 40],
  gDead2: ['img/034_G_dead.png', 60, 39],
  gDead3: ['img/035_G_dead.png', 73, 34],
  gDead4: ['img/036_G_dead.png', 56, 36],
  power0: ['img/037_power_0.png', -27, -1],
  power1: ['img/038_power_1.png', -27, 5],
  power2: ['img/039_power_2.png', -27, 8],
  power3: ['img/040_power_3.png', -27, 11],
  power4: ['img/041_power_4.png', -27, 14],
  power5: ['img/042_power_5.png', -27, 17],
  power6: ['img/043_power_6.png', -27, 20],
  power7: ['img/044_power_7.png', -27, 23],
  power8: ['img/045_power_8.png', -27, 26],
  snowball: ['img/057_snowball.png', 5, 38],
  drop0: ['img/058_drop.png', 5, 35],
  drop1: ['img/059_drop.png', 5, 30],
  drop2: ['img/060_drop.png', 5, 23],
  drop3: ['img/061_drop.png', 5, 14],
  splat: ['img/062_splat.png', 8, 3],
  melt0: ['img/063_melt.png', 8, 6],
  melt1: ['img/064_melt.png', 11, 8],
  melt2: ['img/065_melt.png', 11, 8],
  melt3: ['img/066_melt.png', 11, 8],
  ground: ['img/069_ground.png', 300, 160],
  text: ['img/070_text.png', 187, 12],
  key: ['img/071_snowcraft_key.png', 111, 14],
  level2: ['img/073_2.png', 43, 11],
  level3: ['img/074_3.png', 43, 11],
  level4: ['img/075_4.png', 43, 11],
  bonus: ['img/078_.png', 79, 11],
  playAgain: ['img/072_snowcraft_palatte.png', -216, -138],
};
const ORIG_IMG = {};
totalImages = Object.keys(ORIG_SPRITES).length;
Object.keys(ORIG_SPRITES).forEach(k => { const im = new Image(); im.src = ORIG_SPRITES[k][0]; ORIG_IMG[k] = im; });
function drawOrig(key, x, y, alpha) {
  const sp = ORIG_SPRITES[key], im = ORIG_IMG[key];
  if (!sp || !im || !im.complete || !im.naturalWidth) return;
  if (alpha !== undefined && alpha < 1) { ctx.save(); ctx.globalAlpha = Math.max(0, alpha); }
  ctx.drawImage(im, x - sp[1]*osx(), y - sp[2]*osy(), im.naturalWidth*osx(), im.naturalHeight*osy());
  if (alpha !== undefined && alpha < 1) ctx.restore();
}
function spriteRect(key, x, y) { // 原版 bitmap rect (loc-regPoint, natural size) 等比縮放
  const sp = ORIG_SPRITES[key], im = ORIG_IMG[key];
  if (!sp || !im || !im.naturalWidth) return {l:x-13*osx(),t:y-29*osy(),r:x+13*osx(),b:y+7*osy()};
  return {l:x-sp[1]*osx(), t:y-sp[2]*osy(), r:x+(im.naturalWidth-sp[1])*osx(), b:y+(im.naturalHeight-sp[2])*osy()};
}
const MEMBER_KEY = {1:'shadow',2:'rAuto1',3:'rAuto2',4:'rRest',5:'rReady',18:'gYea2',19:'gYea3',22:'gWalkV1',23:'gWalkV2',24:'gReady',25:'gWindup',69:'ground',70:'text',71:'key',72:'playAgain',73:'level2',74:'level3',75:'level4',78:'bonus'};

// 圖片載入處理函數
function handleImageLoad() {
  imagesLoaded++;
  
  // 更新載入進度顯示
  if (loadingProgress) {
    loadingProgress.textContent = `圖片載入中... ${imagesLoaded}/${totalImages}`;
  }
  
  if (imagesLoaded >= totalImages) {
    imagesReady = true;
    
    // 隱藏載入指示器
    if (loadingIndicator) {
      loadingIndicator.style.display = 'none';
    }
  }
}

function handleImageError(img, name) {
  console.error(`圖片載入失敗: ${name}`);
  imagesLoaded++;
  
  // 更新載入進度顯示
  if (loadingProgress) {
    loadingProgress.textContent = `圖片載入中... ${imagesLoaded}/${totalImages} (部分失敗)`;
  }
  
  if (imagesLoaded >= totalImages) {
    imagesReady = true;
    
    // 隱藏載入指示器
    if (loadingIndicator) {
      loadingIndicator.style.display = 'none';
    }
  }
}

// 為所有圖片添加載入事件
Object.values(ORIG_IMG).forEach((img, index) => {
  const names = Object.keys(ORIG_SPRITES);
  let counted = false;
  const once = fn => () => { if (counted) return; counted = true; fn(); };
  img.onload = once(handleImageLoad);
  img.onerror = once(() => handleImageError(img, names[index]));
  
  // 為每個圖片設置超時處理
  setTimeout(() => {
    if (!img.complete && !imagesReady && !counted) {
      counted = true; handleImageError(img, names[index]);
    }
  }, 2000); // 每個圖片2秒超時
});

// 響應式縮放參數
let BASE_WIDTH = 960;
let BASE_HEIGHT = BASE_WIDTH * ORIG_H / ORIG_W; // 原版舞台比例 592x320, 不拉伸
let scale = 1;
// 效能: 手機 DPR 常為 3, 畫布像素量是 CSS 尺寸 9 倍, 全屏填充極貴。
// 上限 2, 且手機總像素預算約 70 萬, 超出再等比降低 (仍高於 CSS 解析度)。
let renderDPR = 1;
function effectiveDPR(targetW, targetH) {
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (isMobile()) {
    const MAX_PIXELS = 700000;
    const area = targetW * targetH;
    if (area * dpr * dpr > MAX_PIXELS) dpr = Math.max(1, Math.sqrt(MAX_PIXELS / area));
  }
  return dpr;
}

// 電腦版專用參數 - 更大的場地和更小的人物
let COMPUTER_BASE_WIDTH = 1440;  // 增加50%的寬度
let COMPUTER_BASE_HEIGHT = COMPUTER_BASE_WIDTH * ORIG_H / ORIG_W; // 原版比例

// 檢測是否為手機版
let _isMobileCache = null;
function isMobile() {
  if (_isMobileCache === null) {
    _isMobileCache = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
         window.innerWidth <= 768 || 'ontouchstart' in window;
  }
  return _isMobileCache;
}

let _lastResizeW = 0, _lastResizeH = 0, _lastBaseW = 0, _lastBaseH = 0;
function resizeCanvas() {
  // 尺寸沒變就不要重配畫布 (手機瀏覽器工具列伸縮會連續觸發 resize)
  if (window.innerWidth === _lastResizeW && window.innerHeight === _lastResizeH && canvas.width > 0) return;
  _lastResizeW = window.innerWidth; _lastResizeH = window.innerHeight;
  _isMobileCache = null;
  const _nbW = baseW(), _nbH = baseH();
  if (_lastBaseW && (_nbW !== _lastBaseW || _nbH !== _lastBaseH)) { // 跨斷點換算實體座標
    const rx = _nbW/_lastBaseW, ry = _nbH/_lastBaseH;
    players.concat(enemies).forEach(c => { c.x*=rx; c.y*=ry; if(c.shadowX!==undefined){c.shadowX*=rx;c.shadowY*=ry;} });
    snowballs.forEach(b => { b.x*=rx; b.y*=ry; b.stepX*=rx; b.stepY*=ry; });
    dragRect = null;
  }
  _lastBaseW = _nbW; _lastBaseH = _nbH;
  try {
    
    // 強制視口調整，特別針對手機橫版
    forceViewportAdjustment();
    
    // 大畫面16:9模式，確保不超出視窗
    let w = window.innerWidth;
    let h = window.innerHeight;
    
    // 檢測是否為手機版
    const isMobileDevice = isMobile();
    
    // 檢測是否為橫屏
    const isLandscape = w > h;
    document.body.classList.toggle('mobile-mode', isMobileDevice);
    
    // 手機版預留UI空間，電腦版充分利用螢幕
    let availableH = h;
    let availableW = w; // 直接觸控: 場地用滿全寬
    
    if (isMobileDevice && isLandscape) {
      // 手機橫版：完全沒有上下間距，填滿整個視口
      let targetH = availableH; // 完全利用視口高度，沒有邊距
      let targetW = targetH * ORIG_W / ORIG_H;
      
      // 如果寬度超出，則以寬度為基準重新計算
      if (targetW > availableW) {
        targetW = availableW;
        targetH = targetW * ORIG_H / ORIG_W;
      }
      
      // 確保高度不超出可用高度
      if (targetH > availableH) {
        targetH = availableH;
        targetW = targetH * ORIG_W / ORIG_H;
      }
      
      
      renderDPR = effectiveDPR(targetW, targetH);
      canvas.width = Math.round(targetW * renderDPR);
      canvas.height = Math.round(targetH * renderDPR);
      canvas.style.width = targetW + 'px';
      canvas.style.height = targetH + 'px';
      scale = targetW / BASE_WIDTH;
      ctx.setTransform(renderDPR * scale, 0, 0, renderDPR * scale, 0, 0);
      // 注意：投擲距離必須用「邏輯座標」(BASE_WIDTH/BASE_HEIGHT) 計算，
      // 而不是實際螢幕像素(targetW/targetH)，否則不同螢幕尺寸會得到不同的
      // 最大投擲距離，造成手機直版等小螢幕丟不遠的問題。
      MIN_THROW_DISTANCE = 40;
      MAX_THROW_DISTANCE = Math.sqrt(BASE_WIDTH * BASE_WIDTH + BASE_HEIGHT * BASE_HEIGHT) * 0.75;
    } else if (isMobileDevice) {
      // 手機版：充分利用螢幕空間
      let targetW, targetH;
      
      // 計算最大可用空間
      let maxW = w;
      let maxH = availableH;
      
      // 計算基於寬度的尺寸
      let scaleByWidth = maxW / BASE_WIDTH;
      let targetWByWidth = BASE_WIDTH * scaleByWidth;
      let targetHByWidth = BASE_HEIGHT * scaleByWidth;
      
      // 計算基於高度的尺寸
      let scaleByHeight = maxH / BASE_HEIGHT;
      let targetWByHeight = BASE_WIDTH * scaleByHeight;
      let targetHByHeight = BASE_HEIGHT * scaleByHeight;
      
      // 選擇能充分利用空間的尺寸
      if (targetHByWidth <= maxH) {
        // 基於寬度計算的尺寸適合
        targetW = targetWByWidth;
        targetH = targetHByWidth;
      } else {
        // 基於高度計算的尺寸適合
        targetW = targetWByHeight;
        targetH = targetHByHeight;
      }
      
      
      renderDPR = effectiveDPR(targetW, targetH);
      canvas.width = Math.round(targetW * renderDPR);
      canvas.height = Math.round(targetH * renderDPR);
      canvas.style.width = targetW + 'px';
      canvas.style.height = targetH + 'px';
      
      scale = targetW / BASE_WIDTH;
      ctx.setTransform(renderDPR * scale, 0, 0, renderDPR * scale, 0, 0);
      
      // 同樣使用邏輯座標(BASE_WIDTH/BASE_HEIGHT)計算，避免直版小螢幕
      // 因為 targetW/targetH 過小而導致全力丟擲距離不足。
      MIN_THROW_DISTANCE = 40;
      // 統一：最大投擲距離都設為畫布對角線（邏輯座標）
      MAX_THROW_DISTANCE = Math.sqrt(BASE_WIDTH * BASE_WIDTH + BASE_HEIGHT * BASE_HEIGHT) * 0.75;
    } else {
      // 電腦版：使用更大的基礎尺寸，讓場地更大
      let targetW, targetH;
      
      // 計算最大可用空間
      let maxW = w;
      let maxH = availableH;
      
      // 使用電腦版專用的基礎尺寸
      let computerBaseWidth = COMPUTER_BASE_WIDTH;
      let computerBaseHeight = COMPUTER_BASE_HEIGHT;
      
      // 計算基於寬度的尺寸
      let scaleByWidth = maxW / computerBaseWidth;
      let targetWByWidth = computerBaseWidth * scaleByWidth;
      let targetHByWidth = computerBaseHeight * scaleByWidth;
      
      // 計算基於高度的尺寸
      let scaleByHeight = maxH / computerBaseHeight;
      let targetWByHeight = computerBaseWidth * scaleByHeight;
      let targetHByHeight = computerBaseHeight * scaleByHeight;
      
      // 選擇能充分利用空間的尺寸
      if (targetHByWidth <= maxH) {
        // 基於寬度計算的尺寸適合
        targetW = targetWByWidth;
        targetH = targetHByWidth;
      } else {
        // 基於高度計算的尺寸適合
        targetW = targetWByHeight;
        targetH = targetHByHeight;
      }
      
      
      renderDPR = effectiveDPR(targetW, targetH);
      canvas.width = Math.round(targetW * renderDPR);
      canvas.height = Math.round(targetH * renderDPR);
      canvas.style.width = targetW + 'px';
      canvas.style.height = targetH + 'px';
      
      // 使用電腦版基礎尺寸計算縮放比例
      scale = targetW / computerBaseWidth;
      ctx.setTransform(renderDPR * scale, 0, 0, renderDPR * scale, 0, 0);
      
      // 同樣使用邏輯座標(computerBaseWidth/computerBaseHeight)計算，
      // 讓丟擲手感在所有裝置上一致，不受實際螢幕像素大小影響。
      MIN_THROW_DISTANCE = 40;
      // 統一：最大投擲距離都設為畫布對角線（邏輯座標）
      MAX_THROW_DISTANCE = Math.sqrt(computerBaseWidth * computerBaseWidth + computerBaseHeight * computerBaseHeight) * 0.75;
    }
    
    
  } catch (error) {
    console.error('調整Canvas尺寸時發生錯誤:', error);
    // 使用預設尺寸作為備用
    canvas.width = 960;
    canvas.height = 519;
    canvas.style.width = '960px';
    canvas.style.height = '519px';
    scale = 1;
  }
}



// 強制視口高度調整函數
function forceViewportAdjustment() {
  // 設置CSS自定義屬性
  const vh = window.innerHeight * 0.01;
  document.documentElement.style.setProperty('--vh', `${vh}px`);
  
  // 特別處理手機橫版
  if (isMobile() && window.innerWidth > window.innerHeight) {
    
    // 強制設置所有相關元素的高度
    const elements = ['html', 'body', '#container', '#canvasWrap'];
    elements.forEach(selector => {
      const element = document.querySelector(selector);
      if (element) {
        element.style.height = `${window.innerHeight}px`;
        element.style.minHeight = `${window.innerHeight}px`;
        element.style.maxHeight = `${window.innerHeight}px`;
      }
    });
    
    // 特別處理遊戲畫布
    const gameCanvas = document.getElementById('gameCanvas');
    if (gameCanvas) {
      // 完全沒有邊距，填滿整個視口
      const maxHeight = window.innerHeight;
      const maxWidth = window.innerWidth;
      
      let targetH = maxHeight;
      let targetW = targetH * ORIG_W / ORIG_H;
      
      if (targetW > maxWidth) {
        targetW = maxWidth;
        targetH = targetW * ORIG_H / ORIG_W;
      }
      
      // 再次檢查高度是否超出
      if (targetH > maxHeight) {
        targetH = maxHeight;
        targetW = targetH * ORIG_W / ORIG_H;
      }
      
      gameCanvas.style.height = `${targetH}px`;
      gameCanvas.style.maxHeight = `${targetH}px`;
      gameCanvas.style.width = `${targetW}px`;
      gameCanvas.style.maxWidth = `${targetW}px`;
      
      // 確保置中
      gameCanvas.style.margin = '0 auto';
      gameCanvas.style.display = 'block';
      gameCanvas.style.position = 'relative';
      
      // 確保canvasWrap正確置中
      const canvasWrap = document.getElementById('canvasWrap');
      if (canvasWrap) {
        canvasWrap.style.display = 'flex';
        canvasWrap.style.justifyContent = 'center';
        canvasWrap.style.alignItems = 'center';
        canvasWrap.style.width = window.innerWidth + 'px';
        canvasWrap.style.height = `${window.innerHeight}px`;
      }
    }
  }
}

// 初始化時調整Canvas
resizeCanvas();

// 強制視口調整
forceViewportAdjustment();

// 確保手機橫版置中的函數
function ensureMobileLandscapeCentering() {
  if (isMobile() && window.innerWidth > window.innerHeight) {
    
    // 確保canvasWrap正確置中
    const canvasWrap = document.getElementById('canvasWrap');
    if (canvasWrap) {
      canvasWrap.style.display = 'flex';
      canvasWrap.style.justifyContent = 'center';
      canvasWrap.style.alignItems = 'center';
      canvasWrap.style.width = window.innerWidth + 'px';
      canvasWrap.style.height = `${window.innerHeight}px`;
      canvasWrap.style.boxSizing = 'border-box';
    }
    
    // 確保遊戲畫布置中且不裁切
    const gameCanvas = document.getElementById('gameCanvas');
    if (gameCanvas) {
      // 完全沒有邊距，填滿整個視口
      const maxHeight = window.innerHeight;
      const maxWidth = window.innerWidth;
      
      let targetH = maxHeight;
      let targetW = targetH * ORIG_W / ORIG_H;
      
      if (targetW > maxWidth) {
        targetW = maxWidth;
        targetH = targetW * ORIG_H / ORIG_W;
      }
      
      gameCanvas.style.height = `${targetH}px`;
      gameCanvas.style.maxHeight = `${targetH}px`;
      gameCanvas.style.width = `${targetW}px`;
      gameCanvas.style.maxWidth = `${targetW}px`;
      gameCanvas.style.margin = '0 auto';
      gameCanvas.style.display = 'block';
      gameCanvas.style.position = 'relative';
      gameCanvas.style.alignSelf = 'center';
      gameCanvas.style.justifySelf = 'center';
      
    }
  }
}

// 強制修復手機橫版裁切問題
function forceFixMobileLandscapeClipping() {
  if (isMobile() && window.innerWidth > window.innerHeight) {
    
    const canvasRect = canvas.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    
    
    // 完全沒有邊距，填滿整個視口
    const maxHeight = viewportHeight;
    const maxWidth = viewportWidth;
    
    let targetH = maxHeight;
    let targetW = targetH * ORIG_W / ORIG_H;
    
    if (targetW > maxWidth) {
      targetW = maxWidth;
      targetH = targetW * ORIG_H / ORIG_W;
    }
    
    // 再次檢查高度
    if (targetH > maxHeight) {
      targetH = maxHeight;
      targetW = targetH * ORIG_W / ORIG_H;
    }
    
    
    // 應用新的尺寸
    renderDPR = effectiveDPR(targetW, targetH);
      canvas.width = Math.round(targetW * renderDPR);
    canvas.height = Math.round(targetH * renderDPR);
    canvas.style.width = targetW + 'px';
    canvas.style.height = targetH + 'px';
    
    // 確保置中
    canvas.style.margin = '0 auto';
    canvas.style.display = 'block';
    canvas.style.position = 'relative';
    
    scale = targetW / BASE_WIDTH;
    ctx.setTransform(renderDPR * scale, 0, 0, renderDPR * scale, 0, 0);
    
    // 強制重新計算Canvas位置
    setTimeout(() => {
      const newRect = canvas.getBoundingClientRect();
    }, 100);
    
  }
}

// 初始化後檢查手機橫版裁切問題
setTimeout(() => {
  forceViewportAdjustment();
  checkAndFixMobileLandscapeClipping();
  ensureMobileLandscapeCentering();
  forceFixMobileLandscapeClipping();
}, 500);

// 手機橫版防裁切檢測和修復
function checkAndFixMobileLandscapeClipping() {
  if (isMobile() && window.innerWidth > window.innerHeight) {
    // 檢測是否為手機橫版
    const canvasRect = canvas.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    
    
    // 檢查canvas是否超出視口
    if (canvasRect.bottom > viewportHeight || canvasRect.right > viewportWidth) {
      
      // 完全沒有邊距，填滿整個視口
      const maxHeight = viewportHeight;
      const maxWidth = viewportWidth;
      
      // 優先以高度為基準計算16:9比例
      let targetH = maxHeight;
      let targetW = targetH * ORIG_W / ORIG_H;
      
      // 如果寬度超出，則以寬度為基準重新計算
      if (targetW > maxWidth) {
        targetW = maxWidth;
        targetH = targetW * ORIG_H / ORIG_W;
        
        // 再次檢查高度是否超出
        if (targetH > maxHeight) {
          targetH = maxHeight;
          targetW = targetH * ORIG_W / ORIG_H;
        }
      }
      
      
      // 應用新的尺寸
      renderDPR = effectiveDPR(targetW, targetH);
      canvas.width = Math.round(targetW * renderDPR);
      canvas.height = Math.round(targetH * renderDPR);
      canvas.style.width = targetW + 'px';
      canvas.style.height = targetH + 'px';
      
      // 確保置中
      canvas.style.margin = '0 auto';
      canvas.style.display = 'block';
      canvas.style.position = 'relative';
      
      scale = targetW / BASE_WIDTH;
      ctx.setTransform(renderDPR * scale, 0, 0, renderDPR * scale, 0, 0);
      
      // 強制重新計算Canvas位置
      setTimeout(() => {
        const newRect = canvas.getBoundingClientRect();
      }, 100);
      
    }
  }
}

// 在方向變化後檢查裁切問題
window.addEventListener('orientationchange', () => {
  // 延遲一下確保方向變化完成
  setTimeout(() => {
    forceViewportAdjustment();
    resizeCanvas();
    // 額外檢查裁切問題
    setTimeout(() => {
      forceViewportAdjustment();
      checkAndFixMobileLandscapeClipping();
      ensureMobileLandscapeCentering();
    }, 200);
  }, 100);
  
  // 額外延遲執行以確保完全載入
  setTimeout(() => {
    forceViewportAdjustment();
    resizeCanvas();
    checkAndFixMobileLandscapeClipping();
    ensureMobileLandscapeCentering();
  }, 1000);
});

// 在視窗調整後也檢查裁切問題
let _resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(_resizeTimer);
  _resizeTimer = setTimeout(() => {
    forceViewportAdjustment();
    resizeCanvas();
    setTimeout(() => {
      forceViewportAdjustment();
      checkAndFixMobileLandscapeClipping();
      ensureMobileLandscapeCentering();
    }, 100);
  }, 120);
});

function resetGame() {
  level = 1;
  score = 0;
  resultDiv.textContent = '';
  updateInfo();
  resizeCanvas();
  startCutscene('intro', () => startLevel()); // 原版 F1-34 開場走入
}
function transitionToLevel(lv) {
  const seg = {2:'lv2',3:'lv3',4:'lv4',5:'lv5',6:'lv6'}[lv];
  if (seg) startCutscene(seg, () => startLevel());
  else if (lv === 1) startCutscene('intro', () => startLevel());
  else startLevel(); // 跳關>6 為既有功能, 原版不存在
}

function startLevel() {
  // 播放新關卡開始音效（跳過第一關，因為第一關開始時不需要音效）
  if (level > 1) {
  }
  
  // 玩家 - 調整位置適應16:9大畫面
  // 電腦版使用更大的基礎尺寸
  const isMobileDevice = isMobile();
  const baseWidth = isMobileDevice ? BASE_WIDTH : COMPUTER_BASE_WIDTH;
  const baseHeight = isMobileDevice ? BASE_HEIGHT : COMPUTER_BASE_HEIGHT;
  
  const canvasWidth = baseWidth;
  const canvasHeight = baseHeight;
  
  // 確保尺寸有效
  if (canvasWidth <= 0 || canvasHeight <= 0) {
    return;
  }
  
  
  const _sx = canvasWidth/ORIG_W, _sy = canvasHeight/ORIG_H;
  players = [[508,192],[377,268],[484,282]].map((pt,i)=>({
    x: pt[0]*_sx, y: pt[1]*_sy, hp: PLAYER_MAX_HP, alive: true,
    stunUntil: 0, stunSteps: 0, tossPose: false, cockPose: false, poseReady: false, shadowAlpha: 1, charging: false, charge: 0, id: i, spriteNum: 30+i, deadState: false, deadTime: 0 }));
  enemies = [];
  let enemyCount = enemyCountForLevel(level);
  const ORIG_ENEMY_POS = {
    1:[[176,49],[73,46],[71,108]],
    2:[[-7,-34],[-9,28],[176,49],[73,46],[71,108]],
    3:[[53,-14],[-39,48],[153,-14],[-49,108],[176,49],[73,46],[71,108]],
    4:[[68,-21],[-7,33],[109,-21],[-8,96],[36,-18],[-3,172],[176,49],[73,46],[71,108]],
    5:[[0,106],[138,-21],[0,53],[234,-6],[3,183],[307,-11],[0,240],[391,-6],[-2,152],[176,49],[73,46],[71,108]],
    6:[[470,62],[410,107],[350,147],[290,187],[230,227],[170,267],[520,67],[460,107],[400,147],[340,187],[280,227],[220,267]]
  };
  const _pos = ORIG_ENEMY_POS[Math.min(level,6)];
  for (let i = 0; i < enemyCount; i++) {
    const pt = _pos[i % _pos.length];
    const jx = i >= _pos.length ? (Math.random()*60-30)*_sx : 0;
    const jy = i >= _pos.length ? (Math.random()*40-20)*_sy : 0;
    enemies.push({
      x: pt[0]*_sx + jx, y: pt[1]*_sy + jy,
      hp: ENEMY_MAX_HP, alive: true, stunUntil: 0, immuneUntil: 0,
      id: i, throwState: 'idle', walkFrame: 0, deadTime: 0, deadState: false,
      chargeStart: 0,
      aiState: 'ready', aiSteps: 0, shadowAlpha: 1, yeaVariant: 1, spriteNum: 30-enemyCount+i, // 原版 myMove=random(50) 被 ready 擲骰繞過
      dirX: 0, dirY: 0, walkSteps: 0
    });
  }
  snowballs = [];
  charAcc = 0; ballAcc = 0;
  gameState = 'playing';
  updateInfo();
}

function startLevelWithoutSound() { startLevel(); }

// 生成左上三角形均勻分布的敵人位置

let _shownScore = null, _shownLevel = null;
function updateInfo() {
  // 只在值改變時寫 DOM, 避免每幀觸發樣式/版面計算
  if (scoreDisplay && _shownScore !== score) { _shownScore = score; scoreDisplay.textContent = score; }
  if (levelDisplay && _shownLevel !== level) { _shownLevel = level; levelDisplay.textContent = level; }
}

// --- 新增：美化角色繪製 ---
function playerKey(p) {
  if (p.deadState) return 'rDead' + (p.deadVariant > 1 ? p.deadVariant : '');
  if (!p.alive) return p.dyingSteps > 1 ? 'rHit' : 'rHit2';
  if (p.hitSteps > 0) return p.hitSteps > 1 ? 'rHit' : 'rHit2';
  if (p.stunSteps > 0) return 'rDaze' + (1 + ((75 - p.stunSteps) % 3));
  if (p.charging && charging && selectedPlayer === p) return 'rCock';
  if (p.cockPose) return 'rCock';
  if (p.tossPose) return 'rToss';
  if (p === hoverPlayer) return 'rPop';
  return p.poseReady ? 'rReady' : 'rRest'; // 原版定格 rest, mouseLeave 後 ready
}
function drawPlayerSprite(p) { drawOrig(playerKey(p), p.x, p.y); }
function enemyKey(e) {
  if (e.deadState) return 'gDead' + (e.deadVariant || 1);
  if (!e.alive) return e.aiSteps > 1 ? 'gHit' : 'gHit2'; // 死亡前 Hit->Hit2 兩步
  if (gameState === 'lose' || gameState === 'ridicule' || gameState === 'greenwin') return 'gYea' + (e.yeaVariant || 1);
  if (e.aiState === 'windup') return 'gWindup';
  if (e.aiState === 'cock') return 'gCock';
  if (e.aiState === 'toss') return 'gToss';
  if (e.aiState === 'walkV') return e.walkFrame ? 'gWalkV2' : 'gWalkV1';
  if (e.aiState === 'walkH') return e.walkFrame ? 'gWalkH2' : 'gWalkH1';
  // 原版 pain: Hit1+Hit2 1+ow10+recover5=17; fall: Hit1+Hit2 1+down25+ow5+recover5=37
  if (e.aiState === 'hit') return e.aiSteps > 1 ? 'gHit' : 'gHit2';
  if (e.aiState === 'pain') return e.aiSteps > 5 ? 'gOw' : 'gRecover';       // ow10+recover5
  if (e.aiState === 'fall') return e.aiSteps > 10 ? 'gDown' : (e.aiSteps > 5 ? 'gOw' : 'gRecover'); // down25+ow5+recover5
  return 'gReady';
}
function drawEnemySprite(e) { drawOrig(enemyKey(e), e.x, e.y); }

// --- 背景: 原版 ground member69 (600x320, loc296,160) ---
function drawBackground() {
  const im = ORIG_IMG.ground;
  if (!im || !im.complete || !im.naturalWidth) return;
  ctx.drawImage(im, -4*osx(), 0, im.naturalWidth*osx(), im.naturalHeight*osy());
}

// --- 修改玩家繪製 ---
function drawShadow(x, y, alpha) {
  // 原版 shadow member1, ink=Lighten; ridicule 時 blend 每步-5 淡出
  ctx.save(); ctx.globalCompositeOperation = 'lighten';
  drawOrig('shadow', x, y, alpha);
  ctx.restore();
}
function drawPowerBar(p, power) {
  // 原版 power 0-8 member37-45, sprite34 loc=人物 loc, 註冊點決定右側位置
  drawOrig('power' + Math.max(0, Math.min(8, power)), p.x, p.y);
}
function drawPlayers() { // 紅人 ch30-32; 影子/屍體在 shadow channel 另繪
  players.forEach(p => { if (p.alive || !p.deadState) drawPlayerSprite(p); });
  // sprite33 hover殘影 + sprite34 power (ch33/34, 在紅人之後雪球之前)
  const hp = (charging && selectedPlayer) ? selectedPlayer : hoverPlayer;
  if (hp && hp.alive) {
    if (charging && selectedPlayer === hp) { drawOrig('rCock', hp.x, hp.y); drawPowerBar(hp, chargePower(performance.now())); }
    else if (hp.tossPose) drawOrig('rToss', hp.x, hp.y);
    else if (hp.cockPose) { drawOrig('rCock', hp.x, hp.y); drawPowerBar(hp, hp.cockPower || 0); }
    else { drawOrig('rPop', hp.x, hp.y); drawPowerBar(hp, 0); }
  }
  // 控制圈: 紅人右下方 ctrlPoint (x+40, y+70) 半徑 getPlayerRadius()+30 的半透明圓圈,
  // 按住圈內拖曳蓄力、放開投擲 (hp滿綠、受傷橘), 手指不擋人物
  if (gameState === 'playing') players.forEach(p => {
    if (!p.alive || p.stunSteps > 0) return;
    const cp = ctrlPoint(p);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cp.x, cp.y, getPlayerRadius() + 30, 0, Math.PI*2);
    ctx.strokeStyle = (p.hp === 2) ? '#0f0' : '#fa0';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.2;
    ctx.stroke();
    ctx.restore();
  });
}
// --- 修改敵人繪製 ---
function drawEnemies() { enemies.forEach(e => { if (e.alive || !e.deadState) drawEnemySprite(e); }); }
function drawShadowChannel() { // ch3-17: 影子與死亡圖 (sp-15), 在人物之前
  enemies.forEach(e => {
    if (e.deadState) drawEnemySprite(e);
    else if (e.alive && !(e.aiState === 'fall' && e.aiSteps > 10)) drawShadow(e.shadowX ?? e.x, e.shadowY ?? e.y, e.shadowAlpha);
  });
  players.forEach(p => {
    if (p.deadState) drawPlayerSprite(p);
    else if (p.alive) drawShadow(p.shadowX ?? p.x, p.shadowY ?? p.y, p.shadowAlpha);
  });
}

function drawSnowballs() {
  snowballs.forEach(s => {
    if (s.state === 'sb') return; // 原版 sb 佔位圖不可見
    let key = 'snowball';
    if (s.state === 'drop') key = 'drop' + Math.min(3, s.dropStep);
    else if (s.state === 'splat') key = 'splat';
    else if (s.state === 'melt') key = 'melt' + Math.min(3, s.dropStep);
    drawOrig(key, s.x, s.y);
  });
}

// --- 修改 UI，初始顯示大字 ---
function drawUI() { // sprite2 文字層, 在 shadow/人物之下 (channel 序)
  const cx = 296*osx(), cy = 160*osy();
  if (gameState === 'ridicule') drawOrig('text', cx, cy, textAlpha);
  else if (gameState === 'greenwin') { drawOrig('text', cx, cy); drawOrig('playAgain', cx, cy, greenwinAlpha); }
}
// --- 原版 score 過場 (F1-34開場/F50-64/F70-84/F90-104/F110-124/F130-160/F40-45 GreenWin) ---
// 資料由 score_frames.json 逐幀抽出: [channel,member,x,y,blend], blend255=全透明
const CUTSCENES = {"intro":[{"f":1,"s":[],"snd":0,"tempo":246,"cue":10},{"f":2,"s":[],"snd":1,"tempo":0,"cue":0},{"f":3,"s":[[12,1,56,-21,0],[13,1,-41,-21,0],[14,1,-49,38,0],[15,1,628,272,0],[16,1,492,345,0],[17,1,604,362,0],[27,22,56,-21,0],[28,23,-41,-21,0],[29,22,-49,38,0],[30,2,628,272,0],[31,3,492,355,0],[32,2,604,362,0]],"snd":0,"tempo":0,"cue":0},{"f":4,"s":[[12,1,62,-18,0],[13,1,-35,-18,0],[14,1,-43,41,0],[15,1,623,269,0],[16,1,487,342,0],[17,1,599,359,0],[27,23,62,-18,0],[28,22,-35,-18,0],[29,23,-43,41,0],[30,3,623,269,0],[31,2,487,352,0],[32,3,599,359,0]],"snd":1,"tempo":0,"cue":0},{"f":5,"s":[[12,1,67,-14,0],[13,1,-30,-14,0],[14,1,-38,45,0],[15,1,618,265,0],[16,1,481,338,0],[17,1,594,355,0],[27,22,67,-14,0],[28,23,-30,-14,0],[29,22,-38,45,0],[30,2,618,265,0],[31,3,481,347,0],[32,2,594,355,0]],"snd":0,"tempo":0,"cue":0},{"f":6,"s":[[12,1,73,-11,0],[13,1,-24,-11,0],[14,1,-32,48,0],[15,1,612,262,0],[16,1,476,334,0],[17,1,588,352,0],[27,23,73,-11,0],[28,22,-24,-11,0],[29,23,-32,48,0],[30,3,612,262,0],[31,2,476,343,0],[32,3,588,352,0]],"snd":1,"tempo":0,"cue":0},{"f":7,"s":[[12,1,79,-8,0],[13,1,-18,-8,0],[14,1,-26,51,0],[15,1,606,258,0],[16,1,470,331,0],[17,1,582,348,0],[27,22,79,-8,0],[28,23,-18,-8,0],[29,22,-26,51,0],[30,2,606,258,0],[31,3,470,339,0],[32,2,582,348,0]],"snd":0,"tempo":0,"cue":0},{"f":8,"s":[[12,1,85,-4,0],[13,1,-12,-4,0],[14,1,-20,55,0],[15,1,600,254,0],[16,1,464,327,0],[17,1,576,344,0],[27,23,85,-4,0],[28,22,-12,-4,0],[29,23,-20,55,0],[30,3,600,254,0],[31,2,464,334,0],[32,3,576,344,0]],"snd":1,"tempo":0,"cue":0},{"f":9,"s":[[12,1,90,-1,0],[13,1,-7,-1,0],[14,1,-15,58,0],[15,1,595,250,0],[16,1,458,323,0],[17,1,571,340,0],[27,22,90,-1,0],[28,23,-7,-1,0],[29,22,-15,58,0],[30,2,595,250,0],[31,3,458,330,0],[32,2,571,340,0]],"snd":0,"tempo":0,"cue":0},{"f":10,"s":[[2,71,296,160,255],[12,1,96,2,0],[13,1,-1,2,0],[14,1,-9,61,0],[15,1,589,246,0],[16,1,453,319,0],[17,1,565,336,0],[27,23,96,2,0],[28,22,-1,2,0],[29,23,-9,61,0],[30,3,589,246,0],[31,2,453,326,0],[32,3,565,336,0]],"snd":1,"tempo":0,"cue":0},{"f":11,"s":[[2,71,296,160,237],[12,1,102,6,0],[13,1,5,6,0],[14,1,-3,65,0],[15,1,583,243,0],[16,1,447,315,0],[17,1,559,333,0],[27,22,102,6,0],[28,23,5,6,0],[29,22,-3,65,0],[30,2,583,243,0],[31,3,447,321,0],[32,2,559,333,0]],"snd":0,"tempo":0,"cue":0},{"f":12,"s":[[2,71,296,160,219],[12,1,107,9,0],[13,1,10,9,0],[14,1,2,68,0],[15,1,578,239,0],[16,1,441,311,0],[17,1,554,329,0],[27,23,107,9,0],[28,22,10,9,0],[29,23,2,68,0],[30,3,578,239,0],[31,2,441,317,0],[32,3,554,329,0]],"snd":1,"tempo":0,"cue":0},{"f":13,"s":[[2,71,296,160,201],[12,1,113,12,0],[13,1,16,13,0],[14,1,8,71,0],[15,1,572,235,0],[16,1,435,307,0],[17,1,548,325,0],[27,22,113,12,0],[28,23,16,13,0],[29,22,8,71,0],[30,2,572,235,0],[31,3,435,312,0],[32,2,548,325,0]],"snd":0,"tempo":0,"cue":0},{"f":14,"s":[[2,71,296,160,181],[12,1,119,16,0],[13,1,22,16,0],[14,1,14,75,0],[15,1,566,231,0],[16,1,430,304,0],[17,1,542,321,0],[27,23,119,16,0],[28,22,22,16,0],[29,23,14,75,0],[30,3,566,231,0],[31,2,430,308,0],[32,3,542,321,0]],"snd":1,"tempo":0,"cue":0},{"f":15,"s":[[2,71,296,160,163],[12,1,125,19,0],[13,1,27,19,0],[14,1,20,78,0],[15,1,560,227,0],[16,1,424,300,0],[17,1,536,317,0],[27,22,125,19,0],[28,23,27,19,0],[29,22,20,78,0],[30,2,560,227,0],[31,3,424,304,0],[32,2,536,317,0]],"snd":0,"tempo":0,"cue":0},{"f":16,"s":[[2,71,296,160,145],[12,1,130,22,0],[13,1,33,23,0],[14,1,25,81,0],[15,1,555,223,0],[16,1,418,296,0],[17,1,531,313,0],[27,23,130,22,0],[28,22,33,23,0],[29,23,25,81,0],[30,3,555,223,0],[31,2,418,299,0],[32,3,531,313,0]],"snd":1,"tempo":0,"cue":0},{"f":17,"s":[[2,71,296,160,127],[12,1,136,26,0],[13,1,39,26,0],[14,1,31,85,0],[15,1,549,220,0],[16,1,412,292,0],[17,1,525,310,0],[27,22,136,26,0],[28,23,39,26,0],[29,22,31,85,0],[30,2,549,220,0],[31,3,412,295,0],[32,2,525,310,0]],"snd":0,"tempo":0,"cue":0},{"f":18,"s":[[2,71,296,160,109],[12,1,142,29,0],[13,1,45,29,0],[14,1,37,88,0],[15,1,543,216,0],[16,1,407,288,0],[17,1,519,306,0],[27,23,142,29,0],[28,22,45,29,0],[29,23,37,88,0],[30,3,543,216,0],[31,2,407,291,0],[32,3,519,306,0]],"snd":1,"tempo":0,"cue":0},{"f":19,"s":[[2,71,296,160,91],[12,1,147,32,0],[13,1,50,33,0],[14,1,42,91,0],[15,1,538,212,0],[16,1,401,284,0],[17,1,514,302,0],[27,22,147,32,0],[28,23,50,33,0],[29,22,42,91,0],[30,2,538,212,0],[31,3,401,286,0],[32,2,514,302,0]],"snd":0,"tempo":0,"cue":0},{"f":20,"s":[[2,71,296,160,73],[12,1,153,36,0],[13,1,56,36,0],[14,1,48,95,0],[15,1,532,208,0],[16,1,395,281,0],[17,1,508,298,0],[27,23,153,36,0],[28,22,56,36,0],[29,23,48,95,0],[30,3,532,208,0],[31,2,395,282,0],[32,3,508,298,0]],"snd":1,"tempo":0,"cue":0},{"f":21,"s":[[2,71,296,160,53],[12,1,159,39,0],[13,1,62,39,0],[14,1,54,98,0],[15,1,526,204,0],[16,1,389,277,0],[17,1,502,294,0],[27,22,159,39,0],[28,23,62,39,0],[29,22,54,98,0],[30,2,526,204,0],[31,3,389,278,0],[32,2,502,294,0]],"snd":0,"tempo":0,"cue":0},{"f":22,"s":[[2,71,296,160,35],[12,1,165,42,0],[13,1,67,43,0],[14,1,60,101,0],[15,1,520,201,0],[16,1,384,273,0],[17,1,496,291,0],[27,23,165,42,0],[28,22,67,43,0],[29,23,60,101,0],[30,3,520,201,0],[31,2,384,273,0],[32,3,496,291,0]],"snd":1,"tempo":0,"cue":0},{"f":23,"s":[[2,71,296,160,17],[12,1,170,46,0],[13,1,73,46,0],[14,1,65,105,0],[15,1,515,197,0],[16,1,377,268,0],[17,1,491,287,0],[27,22,170,46,0],[28,23,73,46,0],[29,22,65,105,0],[30,2,515,197,0],[31,3,377,268,0],[32,2,491,287,0]],"snd":0,"tempo":0,"cue":0},{"f":24,"s":[[2,71,296,160,0],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,23,176,49,0],[28,22,73,46,0],[29,23,71,108,0],[30,3,508,192,0],[31,2,377,268,0],[32,3,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":25,"s":[[2,71,296,160,0],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":26,"s":[[2,71,296,160,0],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":27,"s":[[2,71,296,160,0],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":28,"s":[[2,71,296,160,0],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":29,"s":[[2,71,296,160,0],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":247,"cue":1},{"f":30,"s":[[2,71,296,160,0],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":31,"s":[[2,71,296,160,61],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":32,"s":[[2,71,296,160,124],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":33,"s":[[2,71,296,160,188],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":34,"s":[[2,71,296,160,255],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":246,"cue":500}],"lv2":[{"f":50,"s":[[2,73,296,160,0],[12,1,56,-21,0],[13,1,-41,-21,0],[14,1,-49,38,0],[15,1,628,272,0],[16,1,492,345,0],[17,1,604,362,0],[27,22,56,-21,0],[28,23,-41,-21,0],[29,22,-49,38,0],[30,2,628,272,0],[31,3,492,355,0],[32,2,604,362,0]],"snd":0,"tempo":246,"cue":10},{"f":51,"s":[[2,73,296,160,22],[12,1,68,-14,0],[13,1,-28,-14,0],[14,1,-37,45,0],[15,1,617,265,0],[16,1,480,337,0],[17,1,593,355,0],[27,23,68,-14,0],[28,22,-28,-14,0],[29,23,-37,45,0],[30,3,617,265,0],[31,2,480,346,0],[32,3,593,355,0]],"snd":0,"tempo":0,"cue":0},{"f":52,"s":[[2,73,296,160,48],[12,1,80,-7,0],[13,1,-16,-6,0],[14,1,-25,52,0],[15,1,605,257,0],[16,1,467,329,0],[17,1,581,347,0],[27,22,80,-7,0],[28,23,-16,-6,0],[29,22,-25,52,0],[30,2,605,257,0],[31,3,467,337,0],[32,2,581,347,0]],"snd":0,"tempo":0,"cue":0},{"f":53,"s":[[2,73,296,160,73],[12,1,92,0,0],[13,1,-3,1,0],[14,1,-13,59,0],[15,1,593,249,0],[16,1,455,320,0],[17,1,569,339,0],[27,23,92,0,0],[28,22,-3,1,0],[29,23,-13,59,0],[30,3,593,249,0],[31,2,455,327,0],[32,3,569,339,0]],"snd":0,"tempo":0,"cue":0},{"f":54,"s":[[2,73,296,160,99],[12,1,104,7,0],[13,1,10,9,0],[14,1,-1,66,0],[15,1,581,241,0],[16,1,442,312,0],[17,1,557,331,0],[27,22,104,7,0],[28,23,10,9,0],[29,22,-1,66,0],[30,2,581,241,0],[31,3,442,317,0],[32,2,557,331,0]],"snd":0,"tempo":0,"cue":0},{"f":55,"s":[[2,73,296,160,124],[12,1,116,14,0],[13,1,22,16,0],[14,1,11,73,0],[15,1,569,233,0],[16,1,429,303,0],[17,1,545,323,0],[27,23,116,14,0],[28,22,22,16,0],[29,23,11,73,0],[30,3,569,233,0],[31,2,429,308,0],[32,3,545,323,0]],"snd":0,"tempo":0,"cue":0},{"f":56,"s":[[2,73,296,160,150],[12,1,128,21,0],[13,1,35,24,0],[14,1,23,80,0],[15,1,557,225,0],[16,1,416,295,0],[17,1,533,315,0],[27,23,128,21,0],[28,22,35,24,0],[29,23,23,80,0],[30,3,557,225,0],[31,2,416,298,0],[32,3,533,315,0]],"snd":0,"tempo":0,"cue":0},{"f":57,"s":[[2,73,296,160,175],[12,1,140,28,0],[13,1,48,31,0],[14,1,35,87,0],[15,1,545,217,0],[16,1,404,286,0],[17,1,521,307,0],[27,22,140,28,0],[28,23,48,31,0],[29,22,35,87,0],[30,2,545,217,0],[31,3,404,288,0],[32,2,521,307,0]],"snd":0,"tempo":0,"cue":0},{"f":58,"s":[[2,73,296,160,201],[12,1,152,35,0],[13,1,60,39,0],[14,1,47,94,0],[15,1,533,209,0],[16,1,391,278,0],[17,1,509,299,0],[27,23,152,35,0],[28,22,60,39,0],[29,23,47,94,0],[30,3,533,209,0],[31,2,391,279,0],[32,3,509,299,0]],"snd":0,"tempo":0,"cue":0},{"f":59,"s":[[2,73,296,160,226],[12,1,164,42,0],[13,1,73,46,0],[14,1,59,101,0],[15,1,521,201,0],[16,1,377,268,0],[17,1,497,291,0],[27,22,164,42,0],[28,23,73,46,0],[29,22,59,101,0],[30,2,521,201,0],[31,3,377,268,0],[32,2,497,291,0]],"snd":0,"tempo":0,"cue":0},{"f":60,"s":[[2,73,296,160,255],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,23,176,49,0],[28,22,73,46,0],[29,23,71,108,0],[30,3,508,192,0],[31,2,377,268,0],[32,3,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":61,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[25,24,-7,-34,0],[26,24,-9,28,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":62,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[25,24,-7,-34,0],[26,24,-9,28,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":63,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[25,24,-7,-34,0],[26,24,-9,28,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":64,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[25,24,-7,-34,0],[26,24,-9,28,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":246,"cue":500}],"lv3":[{"f":70,"s":[[2,74,296,160,0],[12,1,56,-21,0],[13,1,-41,-21,0],[14,1,-49,38,0],[15,1,628,272,0],[16,1,492,345,0],[17,1,604,362,0],[27,22,56,-21,0],[28,23,-41,-21,0],[29,22,-49,38,0],[30,2,628,272,0],[31,3,492,355,0],[32,2,604,362,0]],"snd":0,"tempo":246,"cue":10},{"f":71,"s":[[2,74,296,160,22],[12,1,68,-14,0],[13,1,-28,-14,0],[14,1,-37,45,0],[15,1,617,265,0],[16,1,480,337,0],[17,1,593,355,0],[27,23,68,-14,0],[28,22,-28,-14,0],[29,23,-37,45,0],[30,3,617,265,0],[31,2,480,346,0],[32,3,593,355,0]],"snd":0,"tempo":0,"cue":0},{"f":72,"s":[[2,74,296,160,48],[12,1,80,-7,0],[13,1,-16,-6,0],[14,1,-25,52,0],[15,1,605,257,0],[16,1,467,329,0],[17,1,581,347,0],[27,22,80,-7,0],[28,23,-16,-6,0],[29,22,-25,52,0],[30,2,605,257,0],[31,3,467,337,0],[32,2,581,347,0]],"snd":0,"tempo":0,"cue":0},{"f":73,"s":[[2,74,296,160,73],[12,1,92,0,0],[13,1,-3,1,0],[14,1,-13,59,0],[15,1,593,249,0],[16,1,455,320,0],[17,1,569,339,0],[27,23,92,0,0],[28,22,-3,1,0],[29,23,-13,59,0],[30,3,593,249,0],[31,2,455,327,0],[32,3,569,339,0]],"snd":0,"tempo":0,"cue":0},{"f":74,"s":[[2,74,296,160,99],[12,1,104,7,0],[13,1,10,9,0],[14,1,-1,66,0],[15,1,581,241,0],[16,1,442,312,0],[17,1,557,331,0],[27,22,104,7,0],[28,23,10,9,0],[29,22,-1,66,0],[30,2,581,241,0],[31,3,442,317,0],[32,2,557,331,0]],"snd":0,"tempo":0,"cue":0},{"f":75,"s":[[2,74,296,160,124],[12,1,116,14,0],[13,1,22,16,0],[14,1,11,73,0],[15,1,569,233,0],[16,1,429,303,0],[17,1,545,323,0],[27,23,116,14,0],[28,22,22,16,0],[29,23,11,73,0],[30,3,569,233,0],[31,2,429,308,0],[32,3,545,323,0]],"snd":0,"tempo":0,"cue":0},{"f":76,"s":[[2,74,296,160,150],[12,1,128,21,0],[13,1,35,24,0],[14,1,23,80,0],[15,1,557,225,0],[16,1,416,295,0],[17,1,533,315,0],[27,23,128,21,0],[28,22,35,24,0],[29,23,23,80,0],[30,3,557,225,0],[31,2,416,298,0],[32,3,533,315,0]],"snd":0,"tempo":0,"cue":0},{"f":77,"s":[[2,74,296,160,175],[12,1,140,28,0],[13,1,48,31,0],[14,1,35,87,0],[15,1,545,217,0],[16,1,404,286,0],[17,1,521,307,0],[27,22,140,28,0],[28,23,48,31,0],[29,22,35,87,0],[30,2,545,217,0],[31,3,404,288,0],[32,2,521,307,0]],"snd":0,"tempo":0,"cue":0},{"f":78,"s":[[2,74,296,160,201],[12,1,152,35,0],[13,1,60,39,0],[14,1,47,94,0],[15,1,533,209,0],[16,1,391,278,0],[17,1,509,299,0],[27,23,152,35,0],[28,22,60,39,0],[29,23,47,94,0],[30,3,533,209,0],[31,2,391,279,0],[32,3,509,299,0]],"snd":0,"tempo":0,"cue":0},{"f":79,"s":[[2,74,296,160,226],[12,1,164,42,0],[13,1,73,46,0],[14,1,59,101,0],[15,1,521,201,0],[16,1,377,268,0],[17,1,497,291,0],[27,22,164,42,0],[28,23,73,46,0],[29,22,59,101,0],[30,2,521,201,0],[31,3,377,268,0],[32,2,497,291,0]],"snd":0,"tempo":0,"cue":0},{"f":80,"s":[[2,74,296,160,255],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,23,176,49,0],[28,22,73,46,0],[29,23,71,108,0],[30,3,508,192,0],[31,2,377,268,0],[32,3,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":81,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[23,24,53,-14,0],[24,24,-39,48,0],[25,24,153,-14,0],[26,24,-49,108,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":82,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[23,24,53,-14,0],[24,24,-39,48,0],[25,24,153,-14,0],[26,24,-49,108,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":83,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[23,24,53,-14,0],[24,24,-39,48,0],[25,24,153,-14,0],[26,24,-49,108,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":84,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[23,24,53,-14,0],[24,24,-39,48,0],[25,24,153,-14,0],[26,24,-49,108,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":246,"cue":500}],"lv4":[{"f":90,"s":[[2,75,296,160,0],[12,1,56,-21,0],[13,1,-41,-21,0],[14,1,-49,38,0],[15,1,628,272,0],[16,1,492,345,0],[17,1,604,362,0],[27,22,56,-21,0],[28,23,-41,-21,0],[29,22,-49,38,0],[30,2,628,272,0],[31,3,492,355,0],[32,2,604,362,0]],"snd":0,"tempo":246,"cue":10},{"f":91,"s":[[2,75,296,160,22],[12,1,68,-14,0],[13,1,-28,-14,0],[14,1,-37,45,0],[15,1,617,265,0],[16,1,480,337,0],[17,1,593,355,0],[27,23,68,-14,0],[28,22,-28,-14,0],[29,23,-37,45,0],[30,3,617,265,0],[31,2,480,346,0],[32,3,593,355,0]],"snd":0,"tempo":0,"cue":0},{"f":92,"s":[[2,75,296,160,48],[12,1,80,-7,0],[13,1,-16,-6,0],[14,1,-25,52,0],[15,1,605,257,0],[16,1,467,329,0],[17,1,581,347,0],[27,22,80,-7,0],[28,23,-16,-6,0],[29,22,-25,52,0],[30,2,605,257,0],[31,3,467,337,0],[32,2,581,347,0]],"snd":0,"tempo":0,"cue":0},{"f":93,"s":[[2,75,296,160,73],[12,1,92,0,0],[13,1,-3,1,0],[14,1,-13,59,0],[15,1,593,249,0],[16,1,455,320,0],[17,1,569,339,0],[27,23,92,0,0],[28,22,-3,1,0],[29,23,-13,59,0],[30,3,593,249,0],[31,2,455,327,0],[32,3,569,339,0]],"snd":0,"tempo":0,"cue":0},{"f":94,"s":[[2,75,296,160,99],[12,1,104,7,0],[13,1,10,9,0],[14,1,-1,66,0],[15,1,581,241,0],[16,1,442,312,0],[17,1,557,331,0],[27,22,104,7,0],[28,23,10,9,0],[29,22,-1,66,0],[30,2,581,241,0],[31,3,442,317,0],[32,2,557,331,0]],"snd":0,"tempo":0,"cue":0},{"f":95,"s":[[2,75,296,160,124],[12,1,116,14,0],[13,1,22,16,0],[14,1,11,73,0],[15,1,569,233,0],[16,1,429,303,0],[17,1,545,323,0],[27,23,116,14,0],[28,22,22,16,0],[29,23,11,73,0],[30,3,569,233,0],[31,2,429,308,0],[32,3,545,323,0]],"snd":0,"tempo":0,"cue":0},{"f":96,"s":[[2,75,296,160,150],[12,1,128,21,0],[13,1,35,24,0],[14,1,23,80,0],[15,1,557,225,0],[16,1,416,295,0],[17,1,533,315,0],[27,23,128,21,0],[28,22,35,24,0],[29,23,23,80,0],[30,3,557,225,0],[31,2,416,298,0],[32,3,533,315,0]],"snd":0,"tempo":0,"cue":0},{"f":97,"s":[[2,75,296,160,175],[12,1,140,28,0],[13,1,48,31,0],[14,1,35,87,0],[15,1,545,217,0],[16,1,404,286,0],[17,1,521,307,0],[27,22,140,28,0],[28,23,48,31,0],[29,22,35,87,0],[30,2,545,217,0],[31,3,404,288,0],[32,2,521,307,0]],"snd":0,"tempo":0,"cue":0},{"f":98,"s":[[2,75,296,160,201],[12,1,152,35,0],[13,1,60,39,0],[14,1,47,94,0],[15,1,533,209,0],[16,1,391,278,0],[17,1,509,299,0],[27,23,152,35,0],[28,22,60,39,0],[29,23,47,94,0],[30,3,533,209,0],[31,2,391,279,0],[32,3,509,299,0]],"snd":0,"tempo":0,"cue":0},{"f":99,"s":[[2,75,296,160,226],[12,1,164,42,0],[13,1,73,46,0],[14,1,59,101,0],[15,1,521,201,0],[16,1,377,268,0],[17,1,497,291,0],[27,22,164,42,0],[28,23,73,46,0],[29,22,59,101,0],[30,2,521,201,0],[31,3,377,268,0],[32,2,497,291,0]],"snd":0,"tempo":0,"cue":0},{"f":100,"s":[[2,75,296,160,255],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,23,176,49,0],[28,22,73,46,0],[29,23,71,108,0],[30,3,508,192,0],[31,2,377,268,0],[32,3,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":101,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[21,24,68,-21,0],[22,24,-7,33,0],[23,24,109,-21,0],[24,24,-8,96,0],[25,24,36,-18,0],[26,24,-3,172,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":102,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[21,24,68,-21,0],[22,24,-7,33,0],[23,24,109,-21,0],[24,24,-8,96,0],[25,24,36,-18,0],[26,24,-3,172,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":103,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[21,24,68,-21,0],[22,24,-7,33,0],[23,24,109,-21,0],[24,24,-8,96,0],[25,24,36,-18,0],[26,24,-3,172,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":104,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[21,24,68,-21,0],[22,24,-7,33,0],[23,24,109,-21,0],[24,24,-8,96,0],[25,24,36,-18,0],[26,24,-3,172,0],[27,25,176,49,0],[28,25,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":246,"cue":500}],"lv5":[{"f":110,"s":[[2,78,296,160,0],[12,1,56,-21,0],[13,1,-41,-21,0],[14,1,-49,38,0],[15,1,628,272,0],[16,1,492,345,0],[17,1,604,362,0],[27,22,56,-21,0],[28,23,-41,-21,0],[29,22,-49,38,0],[30,2,628,272,0],[31,3,492,355,0],[32,2,604,362,0]],"snd":0,"tempo":246,"cue":10},{"f":111,"s":[[2,78,296,160,20],[12,1,68,-14,0],[13,1,-28,-14,0],[14,1,-37,45,0],[15,1,617,265,0],[16,1,480,337,0],[17,1,593,355,0],[27,23,68,-14,0],[28,22,-28,-14,0],[29,23,-37,45,0],[30,3,617,265,0],[31,2,480,346,0],[32,3,593,355,0]],"snd":0,"tempo":0,"cue":0},{"f":112,"s":[[2,78,296,160,48],[12,1,80,-7,0],[13,1,-16,-6,0],[14,1,-25,52,0],[15,1,605,257,0],[16,1,467,329,0],[17,1,581,347,0],[27,22,80,-7,0],[28,23,-16,-6,0],[29,22,-25,52,0],[30,2,605,257,0],[31,3,467,337,0],[32,2,581,347,0]],"snd":0,"tempo":0,"cue":0},{"f":113,"s":[[2,78,296,160,71],[12,1,92,0,0],[13,1,-3,1,0],[14,1,-13,59,0],[15,1,593,249,0],[16,1,455,320,0],[17,1,569,339,0],[27,23,92,0,0],[28,22,-3,1,0],[29,23,-13,59,0],[30,3,593,249,0],[31,2,455,327,0],[32,3,569,339,0]],"snd":0,"tempo":0,"cue":0},{"f":114,"s":[[2,78,296,160,99],[12,1,104,7,0],[13,1,10,9,0],[14,1,-1,66,0],[15,1,581,241,0],[16,1,442,312,0],[17,1,557,331,0],[27,22,104,7,0],[28,23,10,9,0],[29,22,-1,66,0],[30,2,581,241,0],[31,3,442,317,0],[32,2,557,331,0]],"snd":0,"tempo":0,"cue":0},{"f":115,"s":[[2,78,296,160,122],[12,1,116,14,0],[13,1,22,16,0],[14,1,11,73,0],[15,1,569,233,0],[16,1,429,303,0],[17,1,545,323,0],[27,23,116,14,0],[28,22,22,16,0],[29,23,11,73,0],[30,3,569,233,0],[31,2,429,308,0],[32,3,545,323,0]],"snd":0,"tempo":0,"cue":0},{"f":116,"s":[[2,78,296,160,150],[12,1,128,21,0],[13,1,35,24,0],[14,1,23,80,0],[15,1,557,225,0],[16,1,416,295,0],[17,1,533,315,0],[27,23,128,21,0],[28,22,35,24,0],[29,23,23,80,0],[30,3,557,225,0],[31,2,416,298,0],[32,3,533,315,0]],"snd":0,"tempo":0,"cue":0},{"f":117,"s":[[2,78,296,160,173],[12,1,140,28,0],[13,1,48,31,0],[14,1,35,87,0],[15,1,545,217,0],[16,1,404,286,0],[17,1,521,307,0],[27,22,140,28,0],[28,23,48,31,0],[29,22,35,87,0],[30,2,545,217,0],[31,3,404,288,0],[32,2,521,307,0]],"snd":0,"tempo":0,"cue":0},{"f":118,"s":[[2,78,296,160,201],[12,1,152,35,0],[13,1,60,39,0],[14,1,47,94,0],[15,1,533,209,0],[16,1,391,278,0],[17,1,509,299,0],[27,23,152,35,0],[28,22,60,39,0],[29,23,47,94,0],[30,3,533,209,0],[31,2,391,279,0],[32,3,509,299,0]],"snd":0,"tempo":0,"cue":0},{"f":119,"s":[[2,78,296,160,224],[12,1,164,42,0],[13,1,73,46,0],[14,1,59,101,0],[15,1,521,201,0],[16,1,377,268,0],[17,1,497,291,0],[27,22,164,42,0],[28,23,73,46,0],[29,22,59,101,0],[30,2,521,201,0],[31,3,377,268,0],[32,2,497,291,0]],"snd":0,"tempo":0,"cue":0},{"f":120,"s":[[2,78,296,160,255],[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[27,23,176,49,0],[28,22,73,46,0],[29,23,71,108,0],[30,3,508,192,0],[31,2,377,268,0],[32,3,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":121,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,24,0,106,0],[19,24,138,-21,0],[20,24,0,53,0],[21,24,234,-6,0],[22,24,3,183,0],[23,24,307,-11,0],[24,24,0,240,0],[25,24,391,-6,0],[26,24,-2,152,0],[27,25,176,49,0],[28,22,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":122,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,24,0,106,0],[19,24,138,-21,0],[20,24,0,53,0],[21,24,234,-6,0],[22,24,3,183,0],[23,24,307,-11,0],[24,24,0,240,0],[25,24,391,-6,0],[26,24,-2,152,0],[27,25,176,49,0],[28,22,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":123,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,24,0,106,0],[19,24,138,-21,0],[20,24,0,53,0],[21,24,234,-6,0],[22,24,3,183,0],[23,24,307,-11,0],[24,24,0,240,0],[25,24,391,-6,0],[26,24,-2,152,0],[27,25,176,49,0],[28,22,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":124,"s":[[12,1,176,49,0],[13,1,73,46,0],[14,1,71,108,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,24,0,106,0],[19,24,138,-21,0],[20,24,0,53,0],[21,24,234,-6,0],[22,24,3,183,0],[23,24,307,-11,0],[24,24,0,240,0],[25,24,391,-6,0],[26,24,-2,152,0],[27,25,176,49,0],[28,22,73,46,0],[29,25,71,108,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":246,"cue":500}],"lv6":[{"f":130,"s":[[9,1,2,67,0],[15,1,628,272,0],[16,1,492,345,0],[17,1,604,362,0],[24,23,-17,67,0],[30,2,628,272,0],[31,3,492,355,0],[32,2,604,362,0]],"snd":1,"tempo":246,"cue":10},{"f":131,"s":[[9,1,29,67,0],[10,1,2,107,0],[15,1,617,265,0],[16,1,480,337,0],[17,1,593,355,0],[24,22,11,67,0],[25,22,2,107,0],[30,3,617,265,0],[31,2,480,346,0],[32,3,593,355,0]],"snd":0,"tempo":0,"cue":0},{"f":132,"s":[[9,1,57,67,0],[10,1,26,107,0],[11,1,2,147,0],[15,1,605,257,0],[16,1,467,329,0],[17,1,581,347,0],[24,23,40,67,0],[25,23,26,107,0],[26,23,2,147,0],[30,2,605,257,0],[31,3,467,337,0],[32,2,581,347,0]],"snd":1,"tempo":0,"cue":0},{"f":133,"s":[[9,1,84,67,0],[10,1,50,107,0],[11,1,23,147,0],[12,1,2,187,0],[15,1,593,249,0],[16,1,455,320,0],[17,1,569,339,0],[24,22,68,67,0],[25,22,50,107,0],[26,22,23,147,0],[27,22,2,187,0],[30,3,593,249,0],[31,2,455,327,0],[32,3,569,339,0]],"snd":0,"tempo":0,"cue":0},{"f":134,"s":[[9,1,111,67,0],[10,1,74,107,0],[11,1,44,147,0],[12,1,20,187,0],[13,1,2,227,0],[15,1,581,241,0],[16,1,442,312,0],[17,1,557,331,0],[24,23,96,67,0],[25,23,74,107,0],[26,23,44,147,0],[27,23,20,187,0],[28,23,2,227,0],[30,2,581,241,0],[31,3,442,317,0],[32,2,557,331,0]],"snd":1,"tempo":0,"cue":0},{"f":135,"s":[[8,1,80,-18,0],[9,1,138,67,0],[10,1,98,107,0],[11,1,65,147,0],[12,1,38,187,0],[13,1,17,227,0],[14,1,2,267,0],[15,1,569,233,0],[16,1,429,303,0],[17,1,545,323,0],[23,22,80,-18,0],[24,22,124,67,0],[25,22,98,107,0],[26,22,65,147,0],[27,22,38,187,0],[28,22,17,227,0],[29,22,2,267,0],[30,3,569,233,0],[31,2,429,308,0],[32,3,545,323,0]],"snd":0,"tempo":0,"cue":0},{"f":136,"s":[[7,1,140,-18,0],[8,1,86,1,0],[9,1,166,67,0],[10,1,123,107,0],[11,1,86,147,0],[12,1,55,187,0],[13,1,31,227,0],[14,1,13,267,0],[15,1,557,225,0],[16,1,416,295,0],[17,1,533,315,0],[22,23,140,-18,0],[23,23,86,1,0],[24,23,153,67,0],[25,23,123,107,0],[26,23,86,147,0],[27,23,55,187,0],[28,23,31,227,0],[29,23,13,267,0],[30,3,557,225,0],[31,2,416,298,0],[32,3,533,315,0]],"snd":1,"tempo":0,"cue":0},{"f":137,"s":[[6,1,200,-18,0],[7,1,146,-2,0],[8,1,92,20,0],[9,1,193,67,0],[10,1,147,107,0],[11,1,107,147,0],[12,1,73,187,0],[13,1,46,227,0],[14,1,24,267,0],[15,1,545,217,0],[16,1,404,286,0],[17,1,521,307,0],[21,22,200,-18,0],[22,22,146,-2,0],[23,22,92,20,0],[24,22,181,67,0],[25,22,147,107,0],[26,22,107,147,0],[27,22,73,187,0],[28,22,46,227,0],[29,22,24,267,0],[30,2,545,217,0],[31,3,404,288,0],[32,2,521,307,0]],"snd":0,"tempo":0,"cue":0},{"f":138,"s":[[5,1,260,-18,0],[6,1,206,-4,0],[7,1,152,15,0],[8,1,98,39,0],[9,1,220,67,0],[10,1,171,107,0],[11,1,128,147,0],[12,1,91,187,0],[13,1,61,227,0],[14,1,35,267,0],[15,1,533,209,0],[16,1,391,278,0],[17,1,509,299,0],[20,23,260,-18,0],[21,23,206,-4,0],[22,23,152,15,0],[23,23,98,39,0],[24,23,209,67,0],[25,23,171,107,0],[26,23,128,147,0],[27,23,91,187,0],[28,23,61,227,0],[29,23,35,267,0],[30,3,533,209,0],[31,2,391,279,0],[32,3,509,299,0]],"snd":1,"tempo":0,"cue":0},{"f":139,"s":[[4,1,320,-20,0],[5,1,266,-7,0],[6,1,212,9,0],[7,1,158,31,0],[8,1,104,58,0],[9,1,247,67,0],[10,1,195,107,0],[11,1,149,147,0],[12,1,109,187,0],[13,1,75,227,0],[14,1,46,267,0],[15,1,521,201,0],[16,1,377,268,0],[17,1,497,291,0],[19,22,320,-20,0],[20,22,266,-7,0],[21,22,212,9,0],[22,22,158,31,0],[23,22,104,58,0],[24,22,237,67,0],[25,22,195,107,0],[26,22,149,147,0],[27,22,109,187,0],[28,22,75,227,0],[29,22,46,267,0],[30,2,521,201,0],[31,3,377,268,0],[32,2,497,291,0]],"snd":0,"tempo":0,"cue":0},{"f":140,"s":[[3,1,380,-33,0],[4,1,326,-12,0],[5,1,272,4,0],[6,1,218,23,0],[7,1,164,47,0],[8,1,110,77,0],[9,1,275,67,0],[10,1,219,107,0],[11,1,170,147,0],[12,1,127,187,0],[13,1,90,227,0],[14,1,57,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,23,380,-38,0],[19,23,326,-12,0],[20,23,272,4,0],[21,23,218,23,0],[22,23,164,47,0],[23,23,110,77,0],[24,23,266,67,0],[25,23,219,107,0],[26,23,170,147,0],[27,23,127,187,0],[28,23,90,227,0],[29,23,57,267,0],[30,3,508,192,0],[31,2,377,268,0],[32,3,484,282,0]],"snd":1,"tempo":0,"cue":0},{"f":141,"s":[[3,1,386,-26,0],[4,1,332,-3,0],[5,1,278,15,0],[6,1,224,37,0],[7,1,170,64,0],[8,1,116,96,0],[9,1,302,67,0],[10,1,243,107,0],[11,1,191,147,0],[12,1,144,187,0],[13,1,104,227,0],[14,1,67,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,22,386,-31,0],[19,22,332,-3,0],[20,22,278,15,0],[21,22,224,37,0],[22,22,170,64,0],[23,22,116,96,0],[24,22,294,67,0],[25,22,243,107,0],[26,22,191,147,0],[27,22,144,187,0],[28,22,104,227,0],[29,22,67,267,0],[30,5,508,192,0],[31,5,377,268,0],[32,5,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":142,"s":[[3,1,392,-20,0],[4,1,338,5,0],[5,1,284,26,0],[6,1,230,50,0],[7,1,176,80,0],[8,1,122,115,0],[9,1,329,67,0],[10,1,267,107,0],[11,1,211,147,0],[12,1,162,187,0],[13,1,119,227,0],[14,1,78,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,23,392,-25,0],[19,23,338,5,0],[20,23,284,26,0],[21,23,230,50,0],[22,23,176,80,0],[23,23,122,115,0],[24,23,322,67,0],[25,23,267,107,0],[26,23,211,147,0],[27,23,162,187,0],[28,23,119,227,0],[29,23,78,267,0],[30,5,508,192,0],[31,5,377,268,0],[32,5,484,282,0]],"snd":1,"tempo":0,"cue":0},{"f":143,"s":[[3,1,398,-13,0],[4,1,344,14,0],[5,1,290,37,0],[6,1,236,64,0],[7,1,182,96,0],[8,1,128,134,0],[9,1,356,67,0],[10,1,291,107,0],[11,1,232,147,0],[12,1,180,187,0],[13,1,134,227,0],[14,1,89,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,22,398,-18,0],[19,22,344,14,0],[20,22,290,37,0],[21,22,236,64,0],[22,22,182,96,0],[23,22,128,134,0],[24,22,350,67,0],[25,22,291,107,0],[26,22,232,147,0],[27,22,180,187,0],[28,22,134,227,0],[29,22,89,267,0],[30,5,508,192,0],[31,5,377,268,0],[32,5,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":144,"s":[[3,1,404,-6,0],[4,1,350,22,0],[5,1,296,48,0],[6,1,242,78,0],[7,1,188,113,0],[8,1,134,153,0],[9,1,384,67,0],[10,1,315,107,0],[11,1,253,147,0],[12,1,198,187,0],[13,1,148,227,0],[14,1,100,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,23,404,-11,0],[19,23,350,22,0],[20,23,296,48,0],[21,23,242,78,0],[22,23,188,113,0],[23,23,134,153,0],[24,23,379,67,0],[25,23,315,107,0],[26,23,253,147,0],[27,23,198,187,0],[28,23,148,227,0],[29,23,100,267,0],[30,5,508,192,0],[31,5,377,268,0],[32,5,484,282,0]],"snd":1,"tempo":0,"cue":0},{"f":145,"s":[[3,1,410,0,0],[4,1,356,31,0],[5,1,302,59,0],[6,1,248,91,0],[7,1,194,129,0],[8,1,140,172,0],[9,1,411,67,0],[10,1,339,107,0],[11,1,274,147,0],[12,1,215,187,0],[13,1,163,227,0],[14,1,111,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,22,410,-5,0],[19,22,356,31,0],[20,22,302,59,0],[21,22,248,91,0],[22,22,194,129,0],[23,22,140,172,0],[24,22,407,67,0],[25,22,339,107,0],[26,22,274,147,0],[27,22,215,187,0],[28,22,163,227,0],[29,22,111,267,0],[30,5,508,192,0],[31,5,377,268,0],[32,5,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":146,"s":[[3,1,416,7,0],[4,1,362,39,0],[5,1,308,70,0],[6,1,254,105,0],[7,1,200,145,0],[8,1,146,191,0],[9,1,438,67,0],[10,1,364,107,0],[11,1,295,147,0],[12,1,233,187,0],[13,1,178,227,0],[14,1,122,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,23,416,2,0],[19,23,362,39,0],[20,23,308,70,0],[21,23,254,105,0],[22,23,200,145,0],[23,23,146,191,0],[24,23,435,67,0],[25,23,364,107,0],[26,23,295,147,0],[27,23,233,187,0],[28,23,178,227,0],[29,23,122,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":1,"tempo":0,"cue":0},{"f":147,"s":[[3,1,422,14,0],[4,1,368,48,0],[5,1,314,81,0],[6,1,260,119,0],[7,1,206,162,0],[8,1,152,210,0],[9,1,465,67,0],[10,1,388,107,0],[11,1,316,147,0],[12,1,251,187,0],[13,1,192,227,0],[14,1,133,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,22,422,9,0],[19,22,368,48,0],[20,22,314,81,0],[21,22,260,119,0],[22,22,206,162,0],[23,22,152,210,0],[24,22,463,67,0],[25,22,388,107,0],[26,22,316,147,0],[27,22,251,187,0],[28,22,192,227,0],[29,22,133,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":148,"s":[[3,1,428,20,0],[4,1,374,56,0],[5,1,320,92,0],[6,1,266,132,0],[7,1,212,178,0],[8,1,158,229,0],[9,1,493,67,0],[10,1,412,107,0],[11,1,337,147,0],[12,1,269,187,0],[13,1,207,227,0],[14,1,144,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,23,428,15,0],[19,23,374,56,0],[20,23,320,92,0],[21,23,266,132,0],[22,23,212,178,0],[23,23,158,229,0],[24,23,492,67,0],[25,23,412,107,0],[26,23,337,147,0],[27,23,269,187,0],[28,23,207,227,0],[29,23,144,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":1,"tempo":0,"cue":0},{"f":149,"s":[[3,1,434,27,0],[4,1,380,65,0],[5,1,326,103,0],[6,1,272,146,0],[7,1,218,194,0],[8,1,164,248,0],[9,1,520,67,0],[10,1,436,107,0],[11,1,358,147,0],[12,1,287,187,0],[13,1,221,227,0],[14,1,155,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,22,434,22,0],[19,22,380,65,0],[20,22,326,103,0],[21,22,272,146,0],[22,22,218,194,0],[23,22,164,248,0],[24,22,520,67,0],[25,22,436,107,0],[26,22,358,147,0],[27,22,287,187,0],[28,22,221,227,0],[29,22,155,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":150,"s":[[3,1,440,34,0],[4,1,386,73,0],[5,1,332,114,0],[6,1,278,160,0],[7,1,224,211,0],[8,1,170,267,0],[9,1,520,67,0],[10,1,460,107,0],[11,1,379,147,0],[12,1,304,187,0],[13,1,236,227,0],[14,1,166,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,23,440,29,0],[19,23,386,73,0],[20,23,332,114,0],[21,23,278,160,0],[22,23,224,211,0],[23,23,170,267,0],[24,18,520,67,0],[25,23,460,107,0],[26,23,379,147,0],[27,23,304,187,0],[28,23,236,227,0],[29,23,166,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":1,"tempo":0,"cue":0},{"f":151,"s":[[3,1,446,40,0],[4,1,392,82,0],[5,1,338,125,0],[6,1,284,173,0],[7,1,230,227,0],[8,1,170,267,0],[9,1,520,67,0],[10,1,460,107,0],[11,1,400,147,0],[12,1,322,187,0],[13,1,251,227,0],[14,1,176,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,22,446,35,0],[19,22,392,82,0],[20,22,338,125,0],[21,22,284,173,0],[22,22,230,227,0],[23,22,170,267,0],[24,18,520,67,0],[25,18,460,107,0],[26,22,400,147,0],[27,22,322,187,0],[28,22,251,227,0],[29,22,176,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":152,"s":[[3,1,452,47,0],[4,1,398,90,0],[5,1,344,136,0],[6,1,290,187,0],[7,1,230,227,0],[8,1,170,267,0],[9,1,520,67,0],[10,1,460,107,0],[11,1,400,147,0],[12,1,340,187,0],[13,1,265,227,0],[14,1,187,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,23,452,42,0],[19,23,398,90,0],[20,23,344,136,0],[21,23,290,187,0],[22,19,230,227,0],[23,19,170,267,0],[24,18,520,67,0],[25,18,460,107,0],[26,18,400,147,0],[27,23,340,187,0],[28,23,265,227,0],[29,23,187,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":1,"tempo":0,"cue":0},{"f":153,"s":[[3,1,458,54,0],[4,1,404,99,0],[5,1,350,147,0],[6,1,290,187,0],[7,1,230,227,0],[8,1,170,267,0],[9,1,520,67,0],[10,1,460,107,0],[11,1,400,147,0],[12,1,340,187,0],[13,1,280,227,0],[14,1,198,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,22,458,49,0],[19,22,404,99,0],[20,22,350,147,0],[21,19,290,187,0],[22,19,230,227,0],[23,19,170,267,0],[24,18,520,67,0],[25,18,460,107,0],[26,18,400,147,0],[27,18,340,187,0],[28,22,280,227,0],[29,22,198,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":154,"s":[[3,1,464,60,0],[4,1,410,107,0],[5,1,350,147,0],[6,1,290,187,0],[7,1,230,227,0],[8,1,170,267,0],[9,1,520,67,0],[10,1,460,107,0],[11,1,400,147,0],[12,1,340,187,0],[13,1,280,227,0],[14,1,209,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,23,464,55,0],[19,23,410,107,0],[20,19,350,147,0],[21,19,290,187,0],[22,19,230,227,0],[23,19,170,267,0],[24,18,520,67,0],[25,18,460,107,0],[26,18,400,147,0],[27,18,340,187,0],[28,18,280,227,0],[29,23,209,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":1,"tempo":0,"cue":0},{"f":155,"s":[[3,1,470,67,0],[4,1,410,107,0],[5,1,350,147,0],[6,1,290,187,0],[7,1,230,227,0],[8,1,170,267,0],[9,1,520,67,0],[10,1,460,107,0],[11,1,400,147,0],[12,1,340,187,0],[13,1,280,227,0],[14,1,220,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,22,470,62,0],[19,19,410,107,0],[20,19,350,147,0],[21,19,290,187,0],[22,19,230,227,0],[23,19,170,267,0],[24,18,520,67,0],[25,18,460,107,0],[26,18,400,147,0],[27,18,340,187,0],[28,18,280,227,0],[29,22,220,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":156,"s":[[3,1,470,67,0],[4,1,410,107,0],[5,1,350,147,0],[6,1,290,187,0],[7,1,230,227,0],[8,1,170,267,0],[9,1,520,67,0],[10,1,460,107,0],[11,1,400,147,0],[12,1,340,187,0],[13,1,280,227,0],[14,1,220,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,22,470,62,0],[19,19,410,107,0],[20,19,350,147,0],[21,19,290,187,0],[22,19,230,227,0],[23,19,170,267,0],[24,18,520,67,0],[25,18,460,107,0],[26,18,400,147,0],[27,18,340,187,0],[28,18,280,227,0],[29,22,220,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":157,"s":[[3,1,470,67,0],[4,1,410,107,0],[5,1,350,147,0],[6,1,290,187,0],[7,1,230,227,0],[8,1,170,267,0],[9,1,520,67,0],[10,1,460,107,0],[11,1,400,147,0],[12,1,340,187,0],[13,1,280,227,0],[14,1,220,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,25,470,62,0],[19,25,410,107,0],[20,25,350,147,0],[21,25,290,187,0],[22,25,230,227,0],[23,25,170,267,0],[24,25,520,67,0],[25,25,460,107,0],[26,25,400,147,0],[27,25,340,187,0],[28,25,280,227,0],[29,25,220,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":158,"s":[[3,1,470,67,0],[4,1,410,107,0],[5,1,350,147,0],[6,1,290,187,0],[7,1,230,227,0],[8,1,170,267,0],[9,1,520,67,0],[10,1,460,107,0],[11,1,400,147,0],[12,1,340,187,0],[13,1,280,227,0],[14,1,220,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,25,470,62,0],[19,25,410,107,0],[20,25,350,147,0],[21,25,290,187,0],[22,25,230,227,0],[23,25,170,267,0],[24,25,520,67,0],[25,25,460,107,0],[26,25,400,147,0],[27,25,340,187,0],[28,25,280,227,0],[29,25,220,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":159,"s":[[3,1,470,67,0],[4,1,410,107,0],[5,1,350,147,0],[6,1,290,187,0],[7,1,230,227,0],[8,1,170,267,0],[9,1,520,67,0],[10,1,460,107,0],[11,1,400,147,0],[12,1,340,187,0],[13,1,280,227,0],[14,1,220,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,25,470,62,0],[19,25,410,107,0],[20,25,350,147,0],[21,25,290,187,0],[22,25,230,227,0],[23,25,170,267,0],[24,25,520,67,0],[25,25,460,107,0],[26,25,400,147,0],[27,25,340,187,0],[28,25,280,227,0],[29,25,220,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":0,"cue":0},{"f":160,"s":[[3,1,470,67,0],[4,1,410,107,0],[5,1,350,147,0],[6,1,290,187,0],[7,1,230,227,0],[8,1,170,267,0],[9,1,520,67,0],[10,1,460,107,0],[11,1,400,147,0],[12,1,340,187,0],[13,1,280,227,0],[14,1,220,267,0],[15,1,508,192,0],[16,1,377,268,0],[17,1,484,282,0],[18,25,470,62,0],[19,25,410,107,0],[20,25,350,147,0],[21,25,290,187,0],[22,25,230,227,0],[23,25,170,267,0],[24,25,520,67,0],[25,25,460,107,0],[26,25,400,147,0],[27,25,340,187,0],[28,25,280,227,0],[29,25,220,267,0],[30,4,508,192,0],[31,4,377,268,0],[32,4,484,282,0]],"snd":0,"tempo":246,"cue":500}],"greenwin":[{"f":40,"s":[[2,70,296,160,0],[4,72,296,160,255],[6,107,4,304,0]],"snd":0,"tempo":0,"cue":0},{"f":41,"s":[[2,70,296,160,0],[4,72,296,160,204],[6,107,4,304,0]],"snd":0,"tempo":0,"cue":0},{"f":42,"s":[[2,70,296,160,0],[4,72,296,160,153],[6,107,4,304,0]],"snd":0,"tempo":0,"cue":0},{"f":43,"s":[[2,70,296,160,0],[4,72,296,160,102],[6,107,4,304,0]],"snd":0,"tempo":0,"cue":0},{"f":44,"s":[[2,70,296,160,0],[4,72,296,160,51],[6,107,4,304,0]],"snd":0,"tempo":0,"cue":0},{"f":45,"s":[[2,70,296,160,0],[4,72,296,160,0],[6,107,4,304,0]],"snd":0,"tempo":0,"cue":0}]};
function startCutscene(seg, onDone) {
  cutscene = { seg, idx: 0, nextAt: performance.now() + 100, onDone, preSpawned: false };
  gameState = 'cutscene';
  snowballs = []; cancelDrag(); hoverPlayer = null;
  const f = CUTSCENES[seg][0]; if (f && f.snd) playScoreStep();
}
function updateCutscene(now) {
  if (!cutscene) return;
  const frames0 = CUTSCENES[cutscene.seg];
  if (cutscene.seg !== 'greenwin' && !cutscene.preSpawned && cutscene.idx >= frames0.length - 4) {
    cutscene.preSpawned = true; startLevel(); gameState = 'cutscene'; // behavior 最後4幀已掛載
  }
  if (cutscene.preSpawned) { // pre-roll 人物/雪球步進
    charAcc += 16.7; ballAcc += 16.7;
    while (charAcc >= CHAR_STEP_MS) { charAcc -= CHAR_STEP_MS; updateCharStep(); }
    while (ballAcc >= BALL_STEP_MS) { ballAcc -= BALL_STEP_MS; updateSnowballs(); }
  }
  if (now < cutscene.nextAt) return;
  const frames = CUTSCENES[cutscene.seg];
  cutscene.idx++;
  if (cutscene.idx >= frames.length) {
    const cb = cutscene.onDone, pre = cutscene.preSpawned; cutscene = null;
    if (pre) gameState = 'playing'; else if (cb) cb();
    return;
  }
  const f = frames[cutscene.idx];
  if (f.snd) playScoreStep(); // score sound2 step (開場/最終關偶數幀)
  cutscene.nextAt = now + (f.tempo === 247 ? 1000 : (cutscene.seg === 'greenwin' ? 16 : 100)); // 10fps; F29等1秒; GreenWin繼承500fps
}
function drawCutsceneText() {
  if (!cutscene) return;
  const f = CUTSCENES[cutscene.seg][cutscene.idx]; if (!f) return;
  f.s.filter(sp => sp[0] === 2).forEach(sp => { const k = MEMBER_KEY[sp[1]]; if (k) drawOrig(k, sp[2]*osx(), sp[3]*osy(), (255-sp[4])/255); });
}
function drawCutscene() {
  if (!cutscene) return;
  const f = CUTSCENES[cutscene.seg][cutscene.idx];
  if (!f) return;
  f.s.slice().sort((a,b)=>a[0]-b[0]).forEach(sp => {
    const key = MEMBER_KEY[sp[1]]; if (!key) return; // member107 shape 不繪 (點擊區另處理)
    if (sp[1] === 1) drawShadow(sp[2]*osx(), sp[3]*osy(), (255-sp[4])/255);
    else drawOrig(key, sp[2]*osx(), sp[3]*osy(), (255-sp[4])/255);
  });
}
function startNextLevel() { // movie script nextLevel: 紅人rest, 等聲音, ugly, 標籤幀等ugly播完
  gameState = 'nextlevel'; cancelDrag(); hoverPlayer = null; // 雪球不清, nextLevel期間照飛
  players.forEach(p => { p.tossPose = false; p.cockPose = false; p.poseReady = false; });
  flow = { phase: 'waitSound', until: 0 };
}
function startRidicule() { // Event Loop 綠勝: yea, 清35-59, 等聲音, ridicule x2, GreenWin
  gameState = 'ridicule'; snowballs = []; cancelDrag(); hoverPlayer = null;
  enemies.forEach(e => { if (e.alive) e.yeaVariant = 1; });
  textAlpha = 0;
  flow = { phase: 'waitSound', round: 0, until: 0, stepAt: 0 };
}
function updateFlow(now) {
  if (!flow) return;
  if (gameState === 'nextlevel') {
    if (flow.phase === 'waitSound' && !soundBusy()) { puppetSound('ugly'); flow.phase = 'ugly'; flow.until = now + 1860; }
    else if (flow.phase === 'ugly' && now >= flow.until) {
      flow = null;
      level = (level === 6) ? 5 : level + 1; // 原版第6關 level參數=4, 打贏回第5關循環
      lastChallengedLevel = level; updateInfo();
      transitionToLevel(level);
    }
  } else if (gameState === 'ridicule') {
    if (flow.phase === 'waitSound' && !soundBusy()) {
      flow.phase = 'laugh'; flow.round = 1; puppetSound('laugh');
      flow.until = now + 2620; flow.stepAt = now;
    } else if (flow.phase === 'laugh') {
      if (now >= flow.stepAt) { // ridicule 每133ms: yea隨機(sprite21-29), text blend+2, shadow blend-5
        flow.stepAt = now + 133;
        enemies.forEach(e => { if (e.alive && e.spriteNum >= 21) e.yeaVariant = 1 + Math.floor(Math.random()*3); });
        textAlpha = Math.min(1, textAlpha + 0.02);
        players.concat(enemies).forEach(c => { c.shadowAlpha = Math.max(0, (c.shadowAlpha ?? 1) - 0.05); });
      }
      if (now >= flow.until) {
        if (flow.round < 2) { flow.round = 2; puppetSound('laugh'); flow.until = now + 2620; }
        else {
          flow = null; greenwinAlpha = 0;
          startCutscene('greenwin', () => {
            gameState = 'greenwin'; greenwinAlpha = 1;
            const finalScore = score;
            if (finalScore > 0) { addScoreToLeaderboard(finalScore); showLeaderboard(finalScore); }
            else showLeaderboard();
          });
        }
      }
    }
  }
}

function anyModalOpen() {
  return [leaderboardModal, skipLevelModal, descDiv].some(m => m && m.style.display && m.style.display !== 'none');
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelDrag(); lastLoopTs = 0; } });
window.addEventListener('blur', () => { cancelDrag(); lastLoopTs = 0; });
function gameLoop(ts) {
  try {
    if (!canvas || !ctx) { console.error('Canvas或Context不存在'); return; }
    if (canvas.width === 0 || canvas.height === 0) resizeCanvas();
    if (gameState === 'cutscene') {
      updateCutscene(performance.now());
    } else if (gameState === 'nextlevel' || gameState === 'ridicule') {
      if (gameState === 'nextlevel') { // nextLevel updateStage 期間雪球照常步進
        let dt2 = lastLoopTs ? Math.min(ts - lastLoopTs, 250) : 16;
        ballAcc += dt2;
        while (ballAcc >= BALL_STEP_MS) { ballAcc -= BALL_STEP_MS; updateSnowballs(); }
      }
      updateFlow(performance.now());
    } else if (gameState === 'playing' && !anyModalOpen()) {
      applyPendingDrag(); // 判定前套用最新拖曳位置
      // 原版複查(EXE實測): 蓄力不凍結。mouseDown repeat迴圈內 updateStage()
      // 派送 prepareFrame, 人物/雪球步進照常以 timer 節拍進行。
      {
        let dt = lastLoopTs ? Math.min(ts - lastLoopTs, 250) : 16;
        while (dt > 0) {
          const next = Math.min(CHAR_STEP_MS - charAcc, BALL_STEP_MS - ballAcc, dt);
          charAcc += next; ballAcc += next; dt -= next;
          if (charAcc >= CHAR_STEP_MS) { charAcc -= CHAR_STEP_MS; updateCharStep(); }
          if (ballAcc >= BALL_STEP_MS) { ballAcc -= BALL_STEP_MS; updateSnowballs(); }
          if (next <= 0 || gameState !== 'playing') break; // 終局即停步進
        }
      }
      updateInfo();
    }
    lastLoopTs = ts;
    applyPendingDrag();
    drawBackground();
    if (gameState === 'cutscene' && cutscene && cutscene.preSpawned) { drawCutsceneText(); drawShadowChannel(); drawEnemies(); drawPlayers(); drawSnowballs(); }
    else if (gameState === 'cutscene') drawCutscene();
    else if (gameState === 'greenwin') drawUI();
    else { drawUI(); drawShadowChannel(); drawEnemies(); drawPlayers(); drawSnowballs(); }
    lastFrameTime = ts;
    requestAnimationFrame(gameLoop);
  } catch (error) {
    console.error('遊戲循環錯誤:', error);
    requestAnimationFrame(gameLoop);
  }
}

function ballHitsChar(s, c, key) {
  // 原版 Director intersects: 雪球 member57 rect 與人物當前 member rect 重疊
  const b = spriteRect('snowball', s.x, s.y), r = spriteRect(key, c.x, c.y);
  return b.l < r.r && b.r > r.l && b.t < r.b && b.b > r.t;
}
function updateSnowballs() {
  const now = performance.now();
  snowballs.slice().sort((a,b)=>((a.from==='enemy'?0:1)-(b.from==='enemy'?0:1)) || (a.slot-b.slot)).forEach(s => {
    if (s.dead) return;
    if (s.state === 'sb') { s.state = 'fly'; playThrowSound(s.power >= 8); return; }
    if (s.state === 'drop') {
      s.x += s.stepX/2; s.y += s.stepY/2;
      if (++s.dropStep >= 4) { s.state = 'splat'; s.dropStep = 0; puppetSound('splat', true); }
      return;
    }
    if (s.state === 'splat') { s.state = 'melt'; s.dropStep = 0; return; }
    if (s.state === 'melt') { if (++s.dropStep >= 4) s.dead = true; return; }
    s.x += s.stepX; s.y += s.stepY;
    s.rangeSteps -= 1;
    if (s.rangeSteps <= 0) { s.state = 'drop'; return; }  // 落地步不判定
    if (s.from === 'player') {
      for (const e of enemies) {
        if (!e.alive || (e.aiState === 'fall' && e.aiSteps > 10)) continue; // down段免疫
        if (ballHitsChar(s, e, enemyKey(e))) {
          playHitSound(); // 原版只換 G Hit, myHits 在 Hit2 才結算 (連續命中只算一次)
          e.aiState = 'hit'; e.aiSteps = 2;
          s.dead = true; break;
        }
      }
    } else {
      for (const p of players) {
        if (!p.alive) continue;   // 原版暈眩中可被補刀
        if (ballHitsChar(s, p, playerKey(p))) {
          playHitSound(); p.hitSteps = 2; p.hitPending = true; // myHits 在 R hit2 結算
          // 原版: 被抓紅人中彈 member>=R hit, mouseDown迴圈exit, 不投擲
          if (p === draggingPlayer) cancelDrag();
          s.dead = true; break;
        }
      }
    }
  });
  const canvasWidth = baseW(), canvasHeight = baseH();
  snowballs = snowballs.filter(s => !s.dead);
  if (players.length && players.every(p=>!p.alive) && gameState==='playing') startRidicule();
  if (enemies.length && enemies.every(e=>!e.alive) && gameState==='playing') { updateInfo(); startNextLevel(); }
}


// 新增：生成邊界目標位置

// --- 新增：計算對角線角度函數 ---

// 工具函數：判斷是否在右下三角形（玩家區域）
function isInPlayerArea(x, y, canvasWidth, canvasHeight) {
  // 原版分界 x+2y=640 (592x320 座標)
  return (x/canvasWidth*ORIG_W) + 2*(y/canvasHeight*ORIG_H) >= 640;
}
function clampPlayerToArea(p, canvasWidth, canvasHeight) {
  const minX = (640 - 2*(p.y/canvasHeight*ORIG_H)) / ORIG_W * canvasWidth;
  if (p.x < minX) p.x = minX;
}
// 工具函數：判斷是否在左上三角形（敵人區域）
function isInEnemyArea(x, y, canvasWidth, canvasHeight) {
  return (x/canvasWidth*ORIG_W) + 2*(y/canvasHeight*ORIG_H) <= 640;
}


// 拖曳跟隨 (最初版寫法): 人物直接跟著指標座標減抓取偏移, 不抬升/不平滑/不衰減。
// 事件只記錄最新座標, rAF 繪製前套用 (效能保留, 放開時先套用出球不落後)。
function applyPendingDrag(snap) {
  if (!draggingPlayer || !pendingDragPos) return;
  const canvasWidth = canvas.width / renderDPR / scale;
  const canvasHeight = canvas.height / renderDPR / scale;
  // 原版 constraint=1 (ground sprite rect x-4..596,y0..320)
  let newX = Math.max(-4*osx(), Math.min(596*osx(), pendingDragPos.x - dragOffsetX));
  let newY = Math.max(0, Math.min(320*osy(), pendingDragPos.y - dragOffsetY));
  draggingPlayer.x = newX;
  draggingPlayer.y = newY;
  const _minX = (640 - 2*(draggingPlayer.y/canvasHeight*ORIG_H)) / ORIG_W * canvasWidth;
  if (draggingPlayer.x < _minX) draggingPlayer.x = _minX;
  const _maxX = 596*osx();
  if (draggingPlayer.x > _maxX) { // 指標在敵區左上: 人物沿分界線滑動, 不被推出畫面
    draggingPlayer.x = _maxX;
    const _minY = (640 - draggingPlayer.x/osx()) / 2 * osy();
    if (draggingPlayer.y < _minY) draggingPlayer.y = _minY;
  }
  // pendingDragPos 保留為目前指標座標, 放開/取消時才清
}
function cancelDrag() {
  if (draggingPlayer) draggingPlayer.charging = false;
  draggingPlayer = null; charging = false; selectedPlayer = null;
  pendingDragPos = null; dragRect = null; dragTouchId = null;
}

// 修改玩家拖曳移動限制
canvas.addEventListener('mousemove', e => {
  if (!draggingPlayer) {
    const r0 = canvas.getBoundingClientRect();
    const hx = (e.clientX - r0.left) * baseW() / r0.width, hy = (e.clientY - r0.top) * baseH() / r0.height;
    const inRect = p => { const r = spriteRect(playerKey(p), p.x, p.y); return hx>=r.l && hx<=r.r && hy>=r.t && hy<=r.b; };
    hoverPlayer = players.find(p => p.alive && !(p.stunSteps > 0) && !(p.hitSteps > 0) && inRect(p)) || null;
    const hovStun = players.find(p => p.alive && (p.stunSteps > 0 || p.hitSteps > 0) && inRect(p)) || null;
    if (hovStun && hovStun !== window._hovStun) puppetSound('short_chirps'); // 原版 mouseEnter member<R dead
    window._hovStun = hovStun;
    players.forEach(p => { if (p !== hoverPlayer && (p.tossPose || p.cockPose)) { p.tossPose = false; p.cockPose = false; p.poseReady = true; } });
    return;
  }
  if (draggingPlayer.stunSteps > 0) { cancelDrag(); return; }
  const rect = dragRect || canvas.getBoundingClientRect();
  // 最初版: 滑鼠移出畫布範圍即放開投擲
  if (e.clientX < rect.left || e.clientX > rect.right ||
      e.clientY < rect.top || e.clientY > rect.bottom) { handleMouseUp(e); return; }
  pendingDragPos = { x: (e.clientX - rect.left) * baseW() / rect.width, y: (e.clientY - rect.top) * baseH() / rect.height };
});

// 觸控移動同理 (最初版): 單指拖曳跟隨, 移出畫布即放開投擲
canvas.addEventListener('touchmove', e => {
  e.preventDefault();
  if (!draggingPlayer) return;
  if (draggingPlayer.stunSteps > 0) { cancelDrag(); return; }
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  const rect = dragRect || canvas.getBoundingClientRect();
  if (t.clientX < rect.left || t.clientX > rect.right ||
      t.clientY < rect.top || t.clientY > rect.bottom) { handleTouchEnd(e); return; }
  pendingDragPos = { x: (t.clientX - rect.left) * baseW() / rect.width,
                     y: (t.clientY - rect.top) * baseH() / rect.height };
}, {passive:false});

// 敵人移動限制
function updateCharStep() { // prepareFrame 依 sprite channel 序: 綠18-29, 紅30-32
  enemies.concat(players).forEach(c => {
    if (c.pendingSoundSteps > 0 && --c.pendingSoundSteps <= 0 && c.pendingSound) {
      puppetSound(c.pendingSound); c.pendingSound = null;
    }
  });
  updateEnemies();
  players.forEach(p => {
    p.shadowX = p.x; p.shadowY = p.y; // 影子 char step 同步 (拖曳時落後)
    if (p.hitSteps > 0) {
      if (--p.hitSteps <= 0 && p.hitPending) { // R hit2 結算 myHits
        p.hitPending = false; p.hp--;
        if (p.hp <= 0) { p.alive = false; p.deadState = true; p.deadVariant = 1; puppetSound('Ahhhh!'); }
        else { p.stunSteps = 75; puppetSound('bird_tweets'); }
      }
    } else if (p.stunSteps > 0) p.stunSteps--;
  });
}
function updateEnemies() {
  // 原版綠人狀態機, 每100ms一步 (cast 99 GREEN DUDES)
  const W = baseW(), H = baseH();
  enemies.forEach(e => {
    e.shadowX = e.x; e.shadowY = e.y; // 影子先同步舊位置, 本人再移動 (落後一步)
    if (e.aiState === 'hit') {
      if (--e.aiSteps <= 0) { // G Hit2 結算 myHits
        e.hp--; score += 50; updateInfo();
        if (e.hp === 2) { e.aiState = 'pain'; e.aiSteps = 15; }
        else if (e.hp === 1) { e.aiState = 'fall'; e.aiSteps = 35; puppetSound('hit2'); }
        else { e.alive = false; e.deadState = true; e.aiState = 'dead';
          e.deadVariant = 1 + Math.floor(Math.random()*3); // G down(32)+random(3)=33-35
          puppetSound('kids' + (1 + Math.floor(Math.random()*3))); }
      }
      return;
    }
    if (!e.alive) return;
    const syncDraw = () => {
      e.throwState = {ready:'standup',walkV:'idle',walkH:'idle',windup:'crouch',
        cock:'prepare',toss:'throw',pain:'pain',fall:'fall'}[e.aiState] || 'idle';
      if (e.aiState === 'pain') e.throwState = e.aiSteps > 5 ? 'pain' : 'standup';
      if (e.aiState === 'fall') e.throwState = e.aiSteps > 10 ? 'fall' : (e.aiSteps > 5 ? 'pain' : 'standup');
    };
    if (e.aiState === 'pain' || e.aiState === 'fall') {
      if (--e.aiSteps <= 0) { e.aiState='ready'; e.aiSteps=0; }
      syncDraw(); return;
    }
    if (e.aiSteps > 0 && e.aiState !== 'walkV' && e.aiState !== 'walkH') {
      e.aiSteps--;
      if (e.aiSteps > 0) { syncDraw(); return; }
      // 計時歸零, 落入下方轉換
      if (e.aiState === 'ready') { /* 初始等待結束, 擲骰 */ }
      else if (e.aiState === 'windup') { e.aiState='cock'; e.aiSteps=6+Math.floor(Math.random()*10); e.chargeStart=performance.now(); syncDraw(); return; }
      else if (e.aiState === 'cock') {
        const power = 5 + Math.floor(Math.random()*4);   // random(4)+4 = 5-8
        if (throwSnowball('enemy', e.x, e.y, power)) { e.aiState='toss'; e.aiSteps=5; }
        else e.aiSteps = 1;   // 球池滿, 下一步重試
        syncDraw(); return;
      }
      else if (e.aiState === 'toss') { e.aiState='ready'; e.aiSteps=0; syncDraw(); return; }
    }
    if (e.aiState === 'ready') {
      const r = 1 + Math.floor(Math.random()*10);
      if (r === 1) { e.aiState='walkV'; e.walkFrame=0; e.walkSteps=1+Math.floor(Math.random()*99);
        const d = Math.random()<0.5?1:-1; e.dirX=2*d; e.dirY=1*d; }
      else if (r === 2) { e.aiState='walkH'; e.walkFrame=0; e.walkSteps=5;
        const d = Math.random()<0.5?1:-1; e.dirX=1*d; e.dirY=2*d; }
      else if (r <= 4) { e.aiState='windup'; e.aiSteps=5; }
      syncDraw(); return;
    }
    if (e.aiState === 'walkV' || e.aiState === 'walkH') {
      if (e.dirX > 3 || (e.dirX === 3 && e.dirY > 6)) { e.dirX = 3; e.dirY = 6; } // myDirection>point(3,6) 夾制
      e.walkFrame = e.walkFrame ? 0 : 1;
      if (e.x/osx() < 40) { e.dirX=4; e.dirY=1; }
      if (e.y/osy() < 40) { e.dirX=1; e.dirY=4; }
      e.x += e.dirX*osx(); e.y += e.dirY*osy();
      puppetSound('step', true);   // 原版走路每步 step (channel空閒時)
      // 跨越分界線 x+2y=640 (原版座標) 立刻 windup
      if (e.x/osx() + 2*(e.y/osy()) > 640) {
        e.aiState='windup'; e.aiSteps=Math.max(e.walkSteps-1,1); syncDraw(); return;
      }
      if (--e.walkSteps <= 0) {
        if (e.aiState === 'walkV') { e.aiState='windup'; e.aiSteps=1; }
        else { e.aiState='ready'; e.aiSteps=0; }
      }
      syncDraw(); return;
    }
    syncDraw();
  });
}


function distance(a, b) {
  return Math.sqrt((a.x-b.x)**2 + (a.y-b.y)**2);
}

// 滑鼠操作
canvas.addEventListener('mousedown', e => {
  if (e.button !== 0) return;
  if (gameState === 'greenwin') { // 原版 Play Again continue / email shape
    const r0 = canvas.getBoundingClientRect();
    const gx = (e.clientX-r0.left)/r0.width*ORIG_W, gy = (e.clientY-r0.top)/r0.height*ORIG_H;
    if (gx>=512 && gx<=596 && gy>=298 && gy<=320) resetGame();
    else if (gx>=4 && gx<=35 && gy>=304 && gy<=318) window.location.href = 'mailto:wells@nny.com';
    return;
  }
  if (gameState !== 'playing') return;
  let rect = canvas.getBoundingClientRect();
  // 考慮設備像素比和縮放比例
  let mx = (e.clientX - rect.left) * baseW() / rect.width;
  let my = (e.clientY - rect.top) * baseH() / rect.height;
  // 選擇控制點 ctrlPoint (紅人右下方 x+40, y+70) 最近的紅衣角色, 按在控制圈
  // (半徑 getPlayerRadius()+30) 內才抓取拖曳蓄力
  let candidates = players.filter(p=>p.alive && !(p.stunSteps > 0) && !(p.hitSteps > 0));
  if (candidates.length === 0) return;
  let p = candidates.reduce((a,b)=>
    distance({x:mx,y:my},ctrlPoint(a)) < distance({x:mx,y:my},ctrlPoint(b)) ? a : b);
  if (distance({x:mx,y:my},ctrlPoint(p)) < getPlayerRadius() + 30) {
    draggingPlayer = p; dragTouchId = null;
    dragRect = rect; pendingDragPos = null;
    dragOffsetX = mx - p.x;
    dragOffsetY = my - p.y;
    charging = true;
    chargeStart = performance.now();
    selectedPlayer = p;
    p.charging = true; p.tossPose = false; p.cockPose = false;
  }
});

// 滑鼠釋放事件處理函數
function releaseThrow() {
  if (!draggingPlayer) return;
  if (gameState !== 'playing' && gameState !== 'cutscene') { cancelDrag(); return; }
  applyPendingDrag(true); // 放開吸附到最後手指位置, 出球不落後
  const p = selectedPlayer;
  if (p && p.alive && !(p.stunSteps > 0)) {
    const pw = chargePower(performance.now());
    if (throwSnowball('player', p.x, p.y, pw)) { p.tossPose = true; p.cockPose = false; }
    else { p.cockPose = true; p.cockPower = pw; } // 原版球池滿停在 cock, power條保留
  }
  // 蓄力期間步進照常進行, 放開不強制立即步進 (sb於下個雪球步轉換)
  charging = false;
  if (p) p.charging = false;
  selectedPlayer = null;
  draggingPlayer = null;
  pendingDragPos = null; dragRect = null; dragTouchId = null;
}
function handleMouseUp(e) { if (e.button !== undefined && e.button !== 0) return; releaseThrow(); }
canvas.addEventListener('contextmenu', e => e.preventDefault());

canvas.addEventListener('mouseup', handleMouseUp);
canvas.addEventListener('mouseleave', () => { // 原版 mouseLeave: ready, 清33/34
  if (!draggingPlayer) { hoverPlayer = null; window._hovStun = null;
    players.forEach(p => { if (p.tossPose || p.cockPose) { p.tossPose=false; p.cockPose=false; p.poseReady=true; } }); }
});
// 添加全域滑鼠釋放事件，防止滑鼠移出畫布後無法釋放
document.addEventListener('mouseup', handleMouseUp);

// 觸控操作 (最初版): 單指按在控制圈內抓取拖曳蓄力, 放開投擲
canvas.addEventListener('touchstart', e => {
  e.preventDefault();
  if (gameState === 'greenwin' && e.changedTouches.length === 1) {
    const r0 = canvas.getBoundingClientRect();
    const gx = (e.changedTouches[0].clientX-r0.left)/r0.width*ORIG_W, gy = (e.changedTouches[0].clientY-r0.top)/r0.height*ORIG_H;
    if (gx>=512 && gx<=596 && gy>=298 && gy<=320) resetGame();
    return;
  }
  if (gameState !== 'playing') return;
  if (e.touches.length !== 1) return;
  const touch = e.touches[0];
  const rect = canvas.getBoundingClientRect();
  const mx = (touch.clientX - rect.left) * baseW() / rect.width;
  const my = (touch.clientY - rect.top) * baseH() / rect.height;
  let candidates = players.filter(p=>p.alive && !(p.stunSteps > 0) && !(p.hitSteps > 0));
  if (candidates.length === 0) return;
  let p = candidates.reduce((a,b)=>
    distance({x:mx,y:my},ctrlPoint(a)) < distance({x:mx,y:my},ctrlPoint(b)) ? a : b);
  if (distance({x:mx,y:my},ctrlPoint(p)) < getPlayerRadius() + 30) {
    draggingPlayer = p;
    dragTouchId = touch.identifier;
    dragRect = rect; pendingDragPos = null;
    dragOffsetX = mx - p.x;
    dragOffsetY = my - p.y;
    charging = true;
    chargeStart = performance.now();
    selectedPlayer = p;
    hoverPlayer = null;
    p.charging = true; p.tossPose = false; p.cockPose = false;
  }
}, {passive: false});

// 觸控釋放 (最初版): 放開即以蓄力格數投擲
function handleTouchEnd(e) {
  if (!draggingPlayer) return;
  e.preventDefault();
  const t = Array.from(e.changedTouches || []).find(t => t.identifier === dragTouchId)
         || (e.touches && e.touches[0]);
  if (t) {
    const rect = dragRect || canvas.getBoundingClientRect();
    pendingDragPos = { x: (t.clientX - rect.left) * baseW() / rect.width,
                       y: (t.clientY - rect.top) * baseH() / rect.height };
  }
  releaseThrow();
}
canvas.addEventListener('touchend', handleTouchEnd, {passive:false});
// 添加全域觸控釋放事件，防止觸控移出畫布後無法釋放 (最初版)
document.addEventListener('touchend', handleTouchEnd, {passive:false});
canvas.addEventListener('touchcancel', () => cancelDrag(), {passive:false}); // 系統打斷取消不投擲
document.addEventListener('gesturestart', e => e.preventDefault()); // iOS 捏合縮放不干擾


if (showDescBtn && descDiv) {
  showDescBtn.onclick = () => {
    if (descDiv.style.display === 'none') {
      descDiv.style.display = 'block';
    } else {
      descDiv.style.display = 'none';
    }
  };
}

if (closeDescBtn && descDiv) {
  closeDescBtn.onclick = () => {
    descDiv.style.display = 'none';
  };
}

// 排行榜按鈕事件監聽器
if (closeLeaderboardBtn) {
  closeLeaderboardBtn.onclick = () => {
    leaderboardModal.style.display = 'none';
  };
}

if (closeLeaderboardBtn2) {
  closeLeaderboardBtn2.onclick = () => {
    leaderboardModal.style.display = 'none';
  };
}

if (clearLeaderboardBtn) {
  clearLeaderboardBtn.onclick = () => {
    if (clearLeaderboardBtn.dataset.confirm) { clearLeaderboard(); delete clearLeaderboardBtn.dataset.confirm; clearLeaderboardBtn.textContent = '清除排行榜'; }
    else { clearLeaderboardBtn.dataset.confirm = '1'; clearLeaderboardBtn.textContent = '再按一次確認清除'; }
  };
}

// 彈窗統一關閉
function hideAllModals() {
  leaderboardModal.style.display = 'none';
  skipLevelModal.style.display = 'none';
  descDiv.style.display = 'none';
  document.getElementById('canvasWrap').classList.remove('modal-open');
}

// 顯示排行榜
if (showLeaderboardBtn) {
  showLeaderboardBtn.onclick = () => {
    showLeaderboard();
    document.getElementById('canvasWrap').classList.add('modal-open');
  };
  showLeaderboardBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    showLeaderboard();
    document.getElementById('canvasWrap').classList.add('modal-open');
  }, {passive: false});
  // 手機版額外觸控支援
  showLeaderboardBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}

// 功能表切換按鈕
if (toggleMenuBtn) {
  toggleMenuBtn.onclick = toggleMenu;
  toggleMenuBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    toggleMenu();
  }, {passive: false});
  toggleMenuBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}
if (closeLeaderboardBtn) {
  closeLeaderboardBtn.onclick = hideAllModals;
  closeLeaderboardBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    hideAllModals();
  }, {passive: false});
  closeLeaderboardBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}
if (closeLeaderboardBtn2) {
  closeLeaderboardBtn2.onclick = hideAllModals;
  closeLeaderboardBtn2.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    hideAllModals();
  }, {passive: false});
  closeLeaderboardBtn2.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}
// 跳關彈窗
if (skipToLevelBtn) {
  skipToLevelBtn.onclick = () => {
    showSkipLevelModal();
    document.getElementById('canvasWrap').classList.add('modal-open');
  };
  skipToLevelBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    showSkipLevelModal();
    document.getElementById('canvasWrap').classList.add('modal-open');
  }, {passive: false});
  skipToLevelBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}
if (closeSkipLevelBtn) {
  closeSkipLevelBtn.onclick = hideAllModals;
  closeSkipLevelBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    hideAllModals();
  }, {passive: false});
  closeSkipLevelBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}
if (cancelSkipLevelBtn) {
  cancelSkipLevelBtn.onclick = hideAllModals;
  cancelSkipLevelBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    hideAllModals();
  }, {passive: false});
  cancelSkipLevelBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}

// 確認跳關按鈕
if (confirmSkipLevelBtn) {
  confirmSkipLevelBtn.onclick = () => {
    const targetLevel = parseInt(skipLevelInput.value);
    if (targetLevel && skipToLevel(targetLevel)) {
      hideAllModals();
    }
  };
  confirmSkipLevelBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    const targetLevel = parseInt(skipLevelInput.value);
    if (targetLevel && skipToLevel(targetLevel)) {
      hideAllModals();
    }
  }, {passive: false});
  confirmSkipLevelBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}

// 上下按鈕事件處理
if (decreaseLevelBtn) {
  decreaseLevelBtn.onclick = decreaseLevel;
  decreaseLevelBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    decreaseLevel();
  }, {passive: false});
  decreaseLevelBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}

if (increaseLevelBtn) {
  increaseLevelBtn.onclick = increaseLevel;
  increaseLevelBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    increaseLevel();
  }, {passive: false});
  increaseLevelBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}

// 清除排行榜按鈕 (兩段確認, 不用 confirm 對話框)
if (clearLeaderboardBtn) {
  const doClear = () => {
    if (clearLeaderboardBtn.dataset.confirm) { clearLeaderboard(); delete clearLeaderboardBtn.dataset.confirm; clearLeaderboardBtn.textContent = '清除排行榜'; }
    else { clearLeaderboardBtn.dataset.confirm = '1'; clearLeaderboardBtn.textContent = '再按一次確認清除'; }
  };
  clearLeaderboardBtn.onclick = doClear;
  clearLeaderboardBtn.addEventListener('touchend', function(e) { e.preventDefault(); e.stopPropagation(); doClear(); }, {passive: false});
  clearLeaderboardBtn.addEventListener('touchstart', function(e) { e.preventDefault(); }, {passive: false});
}

// 重新挑戰當前關卡按鈕
if (restartCurrentLevelBtn) {
  restartCurrentLevelBtn.onclick = () => {
    hideAllModals();
    // 保持當前關卡，只重置玩家狀態和分數
    score = 0;
    players.forEach(player => {
      player.hp = PLAYER_MAX_HP;
      player.alive = true;
      player.stunUntil = 0;
      player.charging = false;
      player.charge = 0;
      player.deadState = false;
      player.deadTime = 0;
    });
    transitionToLevel(level);
    resultDiv.textContent = '';
    updateInfo();
  };
  restartCurrentLevelBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    hideAllModals();
    // 保持當前關卡，只重置玩家狀態和分數
    score = 0;
    players.forEach(player => {
      player.hp = PLAYER_MAX_HP;
      player.alive = true;
      player.stunUntil = 0;
      player.charging = false;
      player.charge = 0;
      player.deadState = false;
      player.deadTime = 0;
    });
    transitionToLevel(level);
    resultDiv.textContent = '';
    updateInfo();
  }, {passive: false});
  restartCurrentLevelBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}

// 回到第一關按鈕
if (restartFromFirstLevelBtn) {
  restartFromFirstLevelBtn.onclick = () => {
    hideAllModals();
    resetGame();
    resultDiv.textContent = '';
  };
  restartFromFirstLevelBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    hideAllModals();
    resetGame();
    resultDiv.textContent = '';
  }, {passive: false});
  restartFromFirstLevelBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}
// 說明彈窗
if (showDescBtn && descDiv) {
  showDescBtn.onclick = () => {
    descDiv.style.display = 'block';
    document.getElementById('canvasWrap').classList.add('modal-open');
  };
  showDescBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    descDiv.style.display = 'block';
    document.getElementById('canvasWrap').classList.add('modal-open');
  }, {passive: false});
  showDescBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}
if (closeDescBtn && descDiv) {
  closeDescBtn.onclick = hideAllModals;
  closeDescBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    hideAllModals();
  }, {passive: false});
  closeDescBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}

// 初始化遊戲
function initGame() {
  preloadSounds();
  
  // 初始化功能表狀態
  initMenuState();
  
  // 強制確保功能表展開（備用方案）
  setTimeout(() => {
    initMenuStateImmediate();
  }, 100);
  
  // 顯示載入指示器
  if (loadingIndicator) {
    loadingIndicator.style.display = 'block';
    if (loadingProgress) {
      loadingProgress.textContent = '初始化中...';
    }
  }
  
  // 等待圖片載入完成
  if (imagesReady) {
    startGame();
  } else {
    
    // 更新載入進度顯示
    if (loadingProgress) {
      loadingProgress.textContent = '等待圖片載入...';
    }
    
    // 檢查圖片載入狀態
    const checkImages = setInterval(() => {
      if (imagesReady) {
        clearInterval(checkImages);
        startGame();
      }
    }, 100);
    
    // 設置超時，避免無限等待
    setTimeout(() => {
      if (!imagesReady) {
        clearInterval(checkImages);
        imagesReady = true;
        
        // 隱藏載入指示器
        if (loadingIndicator) {
          loadingIndicator.style.display = 'none';
        }
        
        startGame();
      }
    }, 3000); // 縮短超時時間到3秒
    
    // 添加緊急跳過機制（10秒後強制開始）
    setTimeout(() => {
      if (!imagesReady) {
        imagesReady = true;
        
        // 隱藏載入指示器
        if (loadingIndicator) {
          loadingIndicator.style.display = 'none';
        }
        
        startGame();
      }
    }, 10000);
  }
}

let _gameStarted = false;
function startGame() {
  if (_gameStarted) return; _gameStarted = true;
  
  // 確保載入指示器已隱藏
  if (loadingIndicator) {
    loadingIndicator.style.display = 'none';
  }
  
  // 強制視口調整，特別針對手機橫版
  forceViewportAdjustment();
  
  // 確保Canvas已經正確設置
  if (canvas.width === 0 || canvas.height === 0) {
    resizeCanvas();
  }
  
  // 檢查Canvas是否可見
  const rect = canvas.getBoundingClientRect();
  
  // 額外檢查手機橫版裁切問題
  setTimeout(() => {
    forceViewportAdjustment();
    checkAndFixMobileLandscapeClipping();
    ensureMobileLandscapeCentering();
  }, 200);
  
  resetGame();
  requestAnimationFrame(gameLoop);
}

// 手機版特殊處理
if (isMobile()) {
  // 防止手機版縮放（只在非遊戲區域）
  document.addEventListener('touchstart', function(e) {
    // 檢查是否在遊戲畫布上
    const canvasRect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    const isOnCanvas = touch.clientX >= canvasRect.left && 
                      touch.clientX <= canvasRect.right && 
                      touch.clientY >= canvasRect.top && 
                      touch.clientY <= canvasRect.bottom;
    
    // 檢查是否在按鈕或模態框上
    const target = e.target;
    const isOnButton = target.tagName === 'BUTTON' || 
                      target.closest('button') || 
                      target.closest('#leaderboardModal') || 
                      target.closest('#skipLevelModal') || 
                      target.closest('#desc');
    
    // 只有在非遊戲區域且非按鈕區域且多點觸控時才阻止預設行為
    if (!isOnCanvas && !isOnButton && e.touches.length > 1) {
      e.preventDefault();
    }
  }, { passive: false });
  
  // 防止雙擊縮放（只在非遊戲區域）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', function(e) {
    // 檢查是否在遊戲畫布上
    const canvasRect = canvas.getBoundingClientRect();
    const touch = e.changedTouches[0];
    const isOnCanvas = touch.clientX >= canvasRect.left && 
                      touch.clientX <= canvasRect.right && 
                      touch.clientY >= canvasRect.top && 
                      touch.clientY <= canvasRect.bottom;
    
    // 檢查是否在按鈕或模態框上
    const target = e.target;
    const isOnButton = target.tagName === 'BUTTON' || 
                      target.closest('button') || 
                      target.closest('#leaderboardModal') || 
                      target.closest('#skipLevelModal') || 
                      target.closest('#desc');
    
    // 只有在非遊戲區域且非按鈕區域且是雙擊時才阻止預設行為
    if (!isOnCanvas && !isOnButton) {
      const now = (new Date()).getTime();
      if (now - lastTouchEnd <= 300) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    }
  }, false);
}

// 跳過載入按鈕事件
if (skipLoadingBtn) {
  skipLoadingBtn.addEventListener('click', () => {
    imagesReady = true;
    
    // 隱藏載入指示器
    if (loadingIndicator) {
      loadingIndicator.style.display = 'none';
    }
    
    startGame();
  });
  skipLoadingBtn.addEventListener('touchend', function(e) {
    e.preventDefault();
    e.stopPropagation();
    imagesReady = true;
    
    // 隱藏載入指示器
    if (loadingIndicator) {
      loadingIndicator.style.display = 'none';
    }
    
    startGame();
  }, {passive: false});
  skipLoadingBtn.addEventListener('touchstart', function(e) {
    e.preventDefault();
  }, {passive: false});
}

// 確保 DOM 完全載入後再初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGame);
} else {
  initGame();
}

// 立即初始化功能表狀態（確保預設展開）
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(() => {
    initMenuStateImmediate();
  }, 50);
});

// 如果DOM已經加載完成，立即執行
if (document.readyState !== 'loading') {
  setTimeout(() => {
    initMenuStateImmediate();
  }, 50);
} 
