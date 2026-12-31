const nomBase = "herbier-terrain";
const version = 1;

export function ouvrirBase() {
  return new Promise((resolve, reject) => {
    const demande = indexedDB.open(nomBase, version);
    demande.onupgradeneeded = () => demande.result.createObjectStore("observations", { keyPath: "id" });
    demande.onsuccess = () => resolve(demande.result);
    demande.onerror = () => reject(demande.error || new Error("Stockage local indisponible."));
    demande.onblocked = () => reject(new Error("La base est ouverte dans une autre version de l’application."));
  });
}

export async function ajouterObservation(base, observation) {
  if (!observation.nom?.trim() || !observation.date || !observation.id) throw new Error("Le nom et la date sont nécessaires.");
  return new Promise((resolve, reject) => {
    const transaction = base.transaction("observations", "readwrite");
    transaction.objectStore("observations").add(observation);
    transaction.oncomplete = () => resolve();
    transaction.onabort = transaction.onerror = () => reject(transaction.error || new Error("Enregistrement local impossible."));
  });
}

export async function lireObservations(base) {
  return new Promise((resolve, reject) => {
    const transaction = base.transaction("observations", "readonly");
    const demande = transaction.objectStore("observations").getAll();
    demande.onsuccess = () => resolve(demande.result.sort((a, b) => b.creeLe.localeCompare(a.creeLe)));
    demande.onerror = () => reject(demande.error || new Error("Lecture des observations impossible."));
  });
}
