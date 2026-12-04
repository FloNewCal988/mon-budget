// Cache de l'application pour l'utiliser hors ligne (les données GitHub ne sont jamais mises en cache ici).
const CACHE = "mon-budget-v53";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("mon-budget") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== "GET") return; // GitHub API : jamais en cache
  // Réseau d'abord (pour recevoir les mises à jour), mais si le réseau traîne plus de 3 s,
  // on ouvre tout de suite la version gardée sur l'appareil ; la nouvelle sera prise à l'ouverture suivante.
  const net = fetch(e.request, {cache: "no-cache"}).then(r => {
    if(r.ok){ const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  const cached = () => caches.match(e.request).then(r => r || caches.match("index.html"));
  e.respondWith(new Promise(resolve => {
    let done = false; const give = r => { if(!done && r){ done = true; resolve(r); } };
    const t = setTimeout(() => cached().then(give), 3000);
    net.then(r => { clearTimeout(t); give(r); })
       .catch(() => { clearTimeout(t); cached().then(r => give(r || Response.error())); });
  }));
});
