// 素材路徑：圖片在 image/<shape id>.svg，音效在 sound/
(function () {
  'use strict';
  var cache = {};
  var api = {
    url: function (path) {
      var m = path.match(/^shapes\/(.+)$/);
      return m ? 'image/' + m[1] : path.replace(/^sounds\//, 'sound/');
    },
    shape: function (id) {
      if (!cache[id]) {
        cache[id] = new Image();
        cache[id].src = api.url('shapes/' + id + '.svg');
      }
      return cache[id];
    }
  };
  window.LocalAssets = api;
})();
