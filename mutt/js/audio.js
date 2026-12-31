// 音效播放：使用 sound/<id>.mp3（原版 sound id，證據見 EVIDENCE.md），
// 沒有對應 id 的音效用 sound/ 內的合成 wav。v46 起音檔以原檔放在
// sound/（比照老爹披薩店：MP3 不重壓、不再 base64 內嵌）；舊版
// sound-data.js 內 10 支合成 wav 從未被呼叫（有 mp3 的名稱永遠走
// mp3，唯一走 wav 的 stink 也無呼叫點），已移除，stink.wav 保留。
(function () {
  var enabled = true;
  var cache = {};
  // 名稱 -> [原版 sound id, 退回合成音檔名]
  var MAP = {
    'click':    [28, 'click'],
    'select':   [28, 'select'],   // 選單 hover / 回復 sound28
    'heal':     [28, 'heal'],
    'throw':    [244, 'throw'],   // 投擲姿第2幀 sound244
    'hit':      [308, 'hit'],     // 狗丟中貓 sound308
    'big-hit':  [122, 'big-hit'], // 頭部命中 / START 第7幀 sound122
    'start':    [178, 'select'],  // START 木牌出現 sound178
    'msg-dog':  [202, 'select'],  // 狗道具泡泡 sound202
    'msg-cat':  [324, 'turn'],    // 貓道具泡泡 sound324
    'win-title':[413, 'big-hit'], // 勝負標題字 sound413
    'win-long': [419, 'win'],     // 勝負長音 sound419
    'win':      [419, 'win'],
    'lose':     [419, 'lose'],
    'miss':     [252, 'miss'],    // 貓嘲笑 gh1 sound252@3幀
    'taunt-dog':[117, 'miss'],    // 狗嘲笑 ph1 sound117@5幀
    'react26':  [26, 'hit'],      // gh2@1幀 / ph4@5幀
    'react123': [123, 'hit'],     // gh3@10幀/gh4@1幀/ph2@5幀/ph3@1幀
    'react168': [168, 'big-hit'], // gh3@3幀 / ph3@8幀
    'react267': [267, 'hit'],     // gh2@8幀
    'react287': [287, 'big-hit'], // gh4@16幀
    'stink':    [null, 'stink'],
    'turn':     [28, 'turn'],
    'intro9':   [9, 'select'],   // 主幀21 sound9
    'intro15':  [15, 'select'],  // 主幀39 sound15
    'intro26':  [26, 'hit']      // 主幀50 sound26      // 計時箭頭 sound28 blip
  };

  function load(name) {
    var entry = MAP[name] || [null, name];
    var src = entry[0] ? window.LocalAssets.url('sounds/' + entry[0] + '.mp3')
                   : 'sound/' + entry[1] + '.wav';
    if (!cache[src]) {
      var a = new Audio(src);
      a.preload = 'auto';
      cache[src] = a;
    }
    return cache[src];
  }

  window.GameAudio = {
    play: function (name) {
      if (!enabled) return;
      try {
        var a = load(name).cloneNode();
        a.volume = 0.9;
        var p = a.play();
        if (p && p.catch) p.catch(function () {});
      } catch (e) { /* 音效失敗不影響遊戲 */ }
    },
    toggle: function () { enabled = !enabled; return enabled; },
    isEnabled: function () { return enabled; }
  };
})();
