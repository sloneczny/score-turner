// ============================================================
// Service Worker（サービスワーカー）
// アプリのファイルを Surface の中に保存しておき、
// ネットにつながっていなくても起動できるようにする係。
// ============================================================

// 保存場所の名前。保存の仕組みそのものを大きく変えたときだけ数字を上げる。
const CACHE = "score-turner-v1";

// 最初に保存しておくファイルの一覧
const FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./lib/pdf.min.js",
  "./lib/pdf.worker.min.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

// インストールされたとき：ファイルをまとめて保存する
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

// 新しい版に切り替わったとき：古い保存場所を消す
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ファイルを読み込むとき：
// 1. 保存してあるものをすぐに返す（ネットがなくても動く・速い）
// 2. 同時に、ネットにつながっていれば最新版を取ってきて保存し直す
//    （次に開いたときには新しい版になる）
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (new URL(req.url).origin !== self.location.origin) return;  // よそのサイトは扱わない

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });

      const fromNetwork = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(fromNetwork);  // 裏で最新版を取ってくる
        return cached;
      }
      const res = await fromNetwork;
      if (res) return res;
      // ネットもなく保存もない場合、ページを開こうとしていたら保存済みの index.html を返す
      if (req.mode === "navigate") {
        const page = await cache.match("./index.html");
        if (page) return page;
      }
      return Response.error();
    })
  );
});
