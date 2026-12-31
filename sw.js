const cacheNom = "herbier-terrain-v2";
const fichiers = ["./", "./index.html", "./style.css", "./app.js", "./base.js", "./mises-a-jour.js", "./manifest.webmanifest", "./icone.svg"];
// Transition depuis la première version, qui ne sait pas activer un worker en attente.
// À retirer lors de la prochaine version : les clients v2 demanderont l’activation eux-mêmes.
const transitionDepuisV1 = true;
self.addEventListener("install", evenement => evenement.waitUntil(
  caches.open(cacheNom).then(cache => cache.addAll(fichiers.map(f => new Request(f, { cache: "reload" })))).then(() => transitionDepuisV1 ? self.skipWaiting() : undefined)
));
self.addEventListener("message", evenement => { if (evenement.data?.type === "ACTIVER_MISE_A_JOUR") self.skipWaiting(); });
self.addEventListener("activate", evenement => evenement.waitUntil(caches.keys().then(noms => Promise.all(noms.filter(n => n.startsWith("herbier-terrain-") && n !== cacheNom).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", evenement => {
  if (evenement.request.method !== "GET" || new URL(evenement.request.url).origin !== self.location.origin) return;
  evenement.respondWith(caches.match(evenement.request).then(trouve => trouve || fetch(evenement.request)));
});
