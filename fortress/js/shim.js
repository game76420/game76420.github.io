// 上傳包 shim：把 image/ 與 sound/ 相對路徑映射到內嵌 data URI（不改遊戲邏輯）
(function(){
  var A = window.__F2ASSETS || {};
  var lower = {};
  Object.keys(A).forEach(function(k){ lower[k.toLowerCase()] = A[k]; });
  function map(u){
    if (typeof u !== "string") return u;
    var key = u.replace(/^\.\//,"");
    return A[key] || lower[key.toLowerCase()] || u;
  }
  window.__F2MapAsset = map;
  var imgDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
  if (imgDesc && imgDesc.set) {
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      get: imgDesc.get,
      set: function(v){ imgDesc.set.call(this, map(v)); },
      configurable: true, enumerable: imgDesc.enumerable
    });
  }
  var OrigAudio = window.Audio;
  function F2Audio(src){ return new OrigAudio(src ? map(src) : src); }
  F2Audio.prototype = OrigAudio.prototype;
  window.Audio = F2Audio;
  var mediaDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
  if (mediaDesc && mediaDesc.set) {
    Object.defineProperty(HTMLMediaElement.prototype, "src", {
      get: mediaDesc.get,
      set: function(v){ mediaDesc.set.call(this, map(v)); },
      configurable: true, enumerable: mediaDesc.enumerable
    });
  }
})();
