/* v140.3 素材持久快取(HTML適配):第二次進入不重新下載。
   版本更新:改 CACHE 名稱版本號,activate 時刪除舊版快取,避免舊素材混載;
   js/css 引用另有 ?v= 版本參數,新版 URL 不同自動抓新檔。
   策略:素材/程式 cache-first(命中不發網路請求),頁面導覽 network-first(拿最新版)。 */
var CACHE = "cs-assets-v1920"; /* v165 G12 與v140-loading CACHE_NAME同步 */
self.addEventListener("install", function (e) { self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(["js/v181-portrait.js?v=1920"]);
  }).catch(function () {})); });
self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf("cs-assets-") === 0 && k !== CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    /* v165 適配A1 導覽回應也存快取,離線fallback才有頁面可回(舊版只match從未存入) */
    e.respondWith(fetch(req).then(function (res) {
      if (res && res.status === 200) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () { return caches.match(req); }));
    return;
  }
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200) { /* v165 適配A6 206 Range回應不入快取 */
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return res;
      });
    })
  );
});
