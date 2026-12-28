const SHELL = "tayp-shell-v4";
const FILES = ["./", "./index.html", "./tiny/worker.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("tayp-shell-") && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const name = u.pathname.split("/").pop();
  let key = null;
  if (name === "" || name === "index.html") key = "./index.html";
  else if (name === "worker.js") key = "./tiny/worker.js";
  if (!key) return;
  // network first, so updates arrive; cache when offline
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(SHELL).then(ca => ca.put(key, c)); } return r; })
    .catch(() => caches.match(key)));
});
