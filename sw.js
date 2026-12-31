const cacheNom = "herbier-terrain-v1";
const fichiers = ["./", "./index.html", "./style.css", "./app.js", "./base.js", "./manifest.webmanifest", "./icone.svg"];
self.addEventListener("install", evenement => evenement.waitUntil(caches.open(cacheNom).then(cache => cache.addAll(fichiers))));
self.addEventListener("activate", evenement => evenement.waitUntil(caches.keys().then(noms => Promise.all(noms.filter(n => n.startsWith("herbier-terrain-") && n !== cacheNom).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", evenement => {
  if (evenement.request.method !== "GET" || new URL(evenement.request.url).origin !== self.location.origin) return;
  evenement.respondWith(caches.match(evenement.request).then(trouve => trouve || fetch(evenement.request)));
});
