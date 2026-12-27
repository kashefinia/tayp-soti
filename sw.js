const SHELL = "tayp-shell-v3";
const FILES = ["./", "./index.html", "./vosk.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("tayp-shell-") && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const name = u.pathname.split("/").pop();
  if (name === "" || name === "index.html") {
    // network first, so updates arrive; cache when offline
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(SHELL).then(ca => ca.put("./index.html", c)); return r; })
      .catch(() => caches.match("./index.html")));
  } else if (name === "vosk.js") {
    e.respondWith(caches.match("./vosk.js").then(r => r || fetch(e.request)));
  }
});
