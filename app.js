import { ouvrirBase, ajouterObservation, lireObservations } from "./base.js";
import { gererMisesAJour } from "./mises-a-jour.js";

const $ = id => document.getElementById(id);
const formulaire = $("formulaire"), etat = $("etatConnexion"), message = $("message"), liste = $("liste");
let base = null, position = null, urls = [], horsConnexionPret = false, miseAJourEnAttente = false, acquisitionGps = false, sauvegardeEnCours = false, gestionMaj = null, dateInitiale = "";

function dateLocale(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function statut() {
  etat.classList.toggle("warning", !horsConnexionPret || !base || miseAJourEnAttente);
  etat.textContent = !base ? "Stockage local indisponible : les observations ne peuvent pas être enregistrées." :
    miseAJourEnAttente ? "Mise à jour prête : elle sera appliquée après l’enregistrement de ton observation." :
    !horsConnexionPret ? "Carnet disponible ; la préparation hors connexion n’est pas encore confirmée." :
    navigator.onLine ? "Carnet prêt pour le terrain · enregistrement sur cet appareil" : "Hors connexion · enregistrement sur cet appareil";
}
function definirMessage(texte, erreur = false) { message.textContent = texte; message.classList.toggle("error", erreur); }
function texte(tag, classe, valeur) { const element = document.createElement(tag); element.className = classe; element.textContent = valeur; return element; }
async function afficher() {
  const observations = await lireObservations(base);
  for (const url of urls) URL.revokeObjectURL(url);
  urls = []; liste.replaceChildren(); $("compteur").textContent = String(observations.length); $("vide").hidden = observations.length !== 0;
  for (const observation of observations) {
    const carte = document.createElement("article"); carte.className = "observation";
    if (observation.photos?.length) {
      const image = document.createElement("img"); image.className = "thumbnail"; image.alt = ""; image.src = URL.createObjectURL(observation.photos[0].contenu); urls.push(image.src); carte.append(image);
    } else carte.append(texte("div", "thumbnail placeholder", "✿"));
    const contenu = document.createElement("div"); contenu.append(texte("h3", "", observation.nom));
    const [annee, mois, jour] = observation.date.split("-");
    const details = [`${jour}/${mois}/${annee}`, `${observation.photos?.length || 0} photo(s)`];
    if (observation.position) details.push("position enregistrée");
    contenu.append(texte("p", "meta", details.join(" · ")));
    if (observation.notes) contenu.append(texte("p", "notes", observation.notes));
    carte.append(contenu); liste.append(carte);
  }
}
$("photos").addEventListener("change", () => { const nombre = $("photos").files.length; $("photosInfo").textContent = nombre ? `${nombre} photo(s) sélectionnée(s).` : "Tu peux choisir plusieurs photos."; });
$("gps").addEventListener("click", () => {
  if (position) { position = null; $("positionInfo").textContent = "Non renseignée"; $("gps").textContent = "Ajouter"; gestionMaj?.liberer(); return; }
  if (!navigator.geolocation) { definirMessage("La position GPS n’est pas disponible dans ce navigateur.", true); return; }
  acquisitionGps = true; $("gps").disabled = true; $("positionInfo").textContent = "Recherche de la position…";
  navigator.geolocation.getCurrentPosition(resultat => {
    position = { latitude: resultat.coords.latitude, longitude: resultat.coords.longitude, precisionMetres: resultat.coords.accuracy };
    $("positionInfo").textContent = `${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)} · précision env. ${Math.round(position.precisionMetres)} m`;
    acquisitionGps = false; $("gps").disabled = false; $("gps").textContent = "Retirer"; definirMessage(""); gestionMaj?.liberer();
  }, () => { acquisitionGps = false; $("positionInfo").textContent = "Position indisponible"; $("gps").disabled = false; definirMessage("La position n’a pas pu être obtenue. Tu peux enregistrer sans elle.", true); gestionMaj?.liberer(); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
});
formulaire.addEventListener("submit", async evenement => {
  evenement.preventDefault(); if (!base) return;
  const bouton = $("enregistrer"); sauvegardeEnCours = true; bouton.disabled = true; definirMessage("");
  try {
    const photos = Array.from($("photos").files, fichier => ({ nom: fichier.name, type: fichier.type, contenu: fichier }));
    const observation = { id: crypto.randomUUID(), nom: $("nom").value.trim(), date: $("date").value, notes: $("notes").value.trim(), photos, position, creeLe: new Date().toISOString() };
    await ajouterObservation(base, observation);
    formulaire.reset(); dateInitiale = dateLocale(new Date()); $("date").value = dateInitiale; $("photosInfo").textContent = "Tu peux choisir plusieurs photos."; position = null; $("positionInfo").textContent = "Non renseignée"; $("gps").textContent = "Ajouter";
    definirMessage("Observation enregistrée sur cet appareil."); await afficher();
  } catch (erreur) { definirMessage(`Enregistrement impossible : ${erreur.message || "stockage indisponible"}.`, true); }
  finally { sauvegardeEnCours = false; bouton.disabled = false; gestionMaj?.liberer(); }
});
function formulaireOccupe() {
  return sauvegardeEnCours || acquisitionGps || !!position || !!$("nom").value.trim() || !!$("notes").value.trim() || $("photos").files.length > 0 || $("date").value !== dateInitiale;
}
formulaire.addEventListener("input", () => gestionMaj?.liberer());
formulaire.addEventListener("change", () => gestionMaj?.liberer());
async function demarrer() {
  dateInitiale = dateLocale(new Date()); $("date").value = dateInitiale; $("enregistrer").disabled = true;
  try { base = await ouvrirBase(); await afficher(); $("enregistrer").disabled = false; }
  catch { statut(); return; }
  statut();
  if ("serviceWorker" in navigator && window.isSecureContext) {
    try {
      gestionMaj = gererMisesAJour({ serviceWorker: navigator.serviceWorker, estOccupe: formulaireOccupe, signaler: attente => { miseAJourEnAttente = attente; statut(); }, recharger: () => location.reload() });
      await gestionMaj.demarrer(); await navigator.serviceWorker.ready; horsConnexionPret = true; gestionMaj.verifier();
    }
    catch { horsConnexionPret = false; }
  }
  statut();
}
window.addEventListener("online", () => { statut(); gestionMaj?.verifier(); }); window.addEventListener("offline", statut);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") gestionMaj?.verifier(); });
setInterval(() => { if (document.visibilityState === "visible" && navigator.onLine) gestionMaj?.verifier(); }, 60 * 60 * 1000);
demarrer();
