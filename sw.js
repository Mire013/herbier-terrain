const cacheNom = "herbier-terrain-v3";
const fichiers = ["./", "./index.html", "./style.css", "./app.js", "./base.js", "./mises-a-jour.js", "./manifest.webmanifest", "./icone.svg"];
// Les clients de la première version ne savent pas activer un worker en attente.
// L’activation conserve leurs saisies : seule une page v2 ou ultérieure recharge automatiquement,
// après vérification que son formulaire est vide.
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
