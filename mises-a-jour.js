// L’interface choisit si une saisie est en cours ; les données IndexedDB ne sont jamais effacées ici.
export function gererMisesAJour({ serviceWorker, estOccupe, signaler, recharger }) {
  let inscription = null, controleurPresent = !!serviceWorker.controller, rechargementAttente = false, activationDemandee = false;
  function liberer() {
    if (rechargementAttente) {
      if (estOccupe()) { signaler(true); return; }
      signaler(false); rechargementAttente = false; recharger(); return;
    }
    if (inscription?.waiting && controleurPresent) {
      if (estOccupe()) { signaler(true); return; }
      if (!activationDemandee) { activationDemandee = true; inscription.waiting.postMessage({ type: "ACTIVER_MISE_A_JOUR" }); }
    }
  }
  serviceWorker.addEventListener("controllerchange", () => {
    if (!controleurPresent) { controleurPresent = true; return; }
    activationDemandee = false; rechargementAttente = true; liberer();
  });
  function surveiller(worker) {
    if (!worker) return;
    worker.addEventListener("statechange", () => { if (worker.state === "installed") liberer(); });
  }
  async function demarrer() {
    inscription = await serviceWorker.register("./sw.js", { updateViaCache: "none" });
    inscription.addEventListener("updatefound", () => surveiller(inscription.installing));
    surveiller(inscription.installing);
    liberer();
    return inscription;
  }
  async function verifier() {
    if (!inscription) return;
    try { await inscription.update(); liberer(); } catch { /* Hors connexion : réessai à la prochaine ouverture. */ }
  }
  return { demarrer, verifier, liberer };
}
