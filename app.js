import { ouvrirBase, ajouterObservation, lireObservations } from "./base.js";

const $ = id => document.getElementById(id);
const formulaire = $("formulaire"), etat = $("etatConnexion"), message = $("message"), liste = $("liste");
let base = null, position = null, urls = [], horsConnexionPret = false;

function dateLocale(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function statut() {
  etat.classList.toggle("warning", !horsConnexionPret || !base);
  etat.textContent = !base ? "Stockage local indisponible : les observations ne peuvent pas être enregistrées." :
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
  if (position) { position = null; $("positionInfo").textContent = "Non renseignée"; $("gps").textContent = "Ajouter"; return; }
  if (!navigator.geolocation) { definirMessage("La position GPS n’est pas disponible dans ce navigateur.", true); return; }
  $("gps").disabled = true; $("positionInfo").textContent = "Recherche de la position…";
  navigator.geolocation.getCurrentPosition(resultat => {
    position = { latitude: resultat.coords.latitude, longitude: resultat.coords.longitude, precisionMetres: resultat.coords.accuracy };
    $("positionInfo").textContent = `${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)} · précision env. ${Math.round(position.precisionMetres)} m`;
    $("gps").disabled = false; $("gps").textContent = "Retirer"; definirMessage("");
  }, () => { $("positionInfo").textContent = "Position indisponible"; $("gps").disabled = false; definirMessage("La position n’a pas pu être obtenue. Tu peux enregistrer sans elle.", true); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
});
formulaire.addEventListener("submit", async evenement => {
  evenement.preventDefault(); if (!base) return;
  const bouton = $("enregistrer"); bouton.disabled = true; definirMessage("");
  try {
    const photos = Array.from($("photos").files, fichier => ({ nom: fichier.name, type: fichier.type, contenu: fichier }));
    const observation = { id: crypto.randomUUID(), nom: $("nom").value.trim(), date: $("date").value, notes: $("notes").value.trim(), photos, position, creeLe: new Date().toISOString() };
    await ajouterObservation(base, observation);
    formulaire.reset(); $("date").value = dateLocale(new Date()); $("photosInfo").textContent = "Tu peux choisir plusieurs photos."; position = null; $("positionInfo").textContent = "Non renseignée"; $("gps").textContent = "Ajouter";
    definirMessage("Observation enregistrée sur cet appareil."); await afficher();
  } catch (erreur) { definirMessage(`Enregistrement impossible : ${erreur.message || "stockage indisponible"}.`, true); }
  finally { bouton.disabled = false; }
});
async function demarrer() {
  $("date").value = dateLocale(new Date()); $("enregistrer").disabled = true;
  try { base = await ouvrirBase(); await afficher(); $("enregistrer").disabled = false; }
  catch { statut(); return; }
  statut();
  if ("serviceWorker" in navigator && window.isSecureContext) {
    try { await navigator.serviceWorker.register("./sw.js"); await navigator.serviceWorker.ready; horsConnexionPret = true; }
    catch { horsConnexionPret = false; }
  }
  statut();
}
window.addEventListener("online", statut); window.addEventListener("offline", statut);
demarrer();
