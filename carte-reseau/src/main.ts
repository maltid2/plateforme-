import { appliquerCouleurs, COULEUR_MEDIA, COULEUR_TRUNK, type Couleurs } from "./apparence.ts";
import { ENTREPRISE_DEFAUT, figerEntreprise, marqueEntreprise, type Entreprise } from "./entreprise.ts";
import { ouvrirEntreprise } from "./ui/entreprise.ts";
import { NOM_OUTIL } from "./version.ts";
import { disposer, type Disposition } from "./disposition.ts";
import { creerEditeur } from "./editeur.ts";
import { cheminPasserelle } from "./facade.ts";
import { elevations } from "./elevation.ts";
import { choisirEntre, confirmer, demander, informer } from "./boites.ts";
import { cartoVersTexte, estExportCarto } from "./carto.ts";
import { creerFormulaire } from "./formulaire.ts";
import { expliquer } from "./explication.ts";
import { lireTableur, tableurVersTexte } from "./tableur.ts";
import { EXEMPLE_COMPLET, MODELES } from "./modeles.ts";
import { creerPlan2D, type Repere, type FiltrePlan } from "./plan2d.ts";
import * as projets from "./projets.ts";
import { analyser, MEDIAS, type Inventaire, type Liaison, type Media } from "./saisie.ts";
import { choisirColonnes, LIBELLE_COLONNE } from "./ui/colonnes.ts";
import { basculerTheme, lireCouleurs, ouvrirCouleurs } from "./ui/couleurs.ts";
import { dessinerFiche } from "./ui/fiche.ts";
import { dateEtat, LIBELLE_ETAT, libelleFlux, listerCameras, portsEnDirect, type LigneCamera } from "./cameras.ts";
import { $, dateDuJour, fermerMenu, nomFichier, pl, surFichiers, telecharger } from "./ui/outils.ts";
import { creerPreconisations } from "./ui/preconisations.ts";
import { creerSuivi } from "./ui/suivi.ts";
import { brancherFond } from "./ui/fondImport.ts";
import { creerCarteGps, tableauxDe } from "./ui/gps.ts";
import { libelleConstat } from "./controles.ts";
import { comparerGenetec, nomLogiciel } from "./genetec.ts";
import { simulerCoupure, type Cible, type Coupure } from "./coupure.ts";
import { archiveursDeLaCarte } from "./flux.ts";
import { ficheSysteme, systemesParEquipement } from "./systeme.ts";
import { lignesJournal } from "./journaux.ts";
import { estTableauPositions } from "./positions.ts";
import { completer, fichesDesPositions } from "./rapprochement.ts";
import { avertirConfidentialite } from "./ui/avertissement.ts";
import { telechargerExcel, telechargerModele } from "./ui/excel.ts";
import { creerScene3D } from "./ui/scene3d.ts";
import { importerReleves, telechargerCarte, telechargerCarteNette, telechargerInventaire, telechargerRelais, telechargerScript } from "./ui/releves.ts";
import { creerRattachement } from "./ui/rattacher.ts";
import { supprimerFond } from "./ui/fondsCarte.ts";
import { creerVueCameras } from "./ui/cameras.ts";
import { creerTempsReel, serviParRelais } from "./ui/tempsReel.ts";
import { installerExports } from "./ui/exports.ts";
import { installerPanneau } from "./ui/panneau.ts";
import { installerRecherche } from "./ui/recherche.ts";
import { notifier } from "./ui/toast.ts";
import { vignette, type Materiel } from "./materiel.ts";
import { icone, poserIcones } from "./ui/icones.ts";

// Le modèle de la page, pris AVANT toute modification : il sert à produire
// la visionneuse autonome (même fichier, données incluses, lecture seule).
const MODELE = { head: document.head.innerHTML, body: document.body.innerHTML };
poserIcones();
document.querySelectorAll<HTMLElement>("i[data-machine]").forEach((i) => { i.outerHTML = vignette(i.dataset.machine as Materiel); });
const EMBARQUE = (() => {
  const n = document.getElementById("carte-donnees");
  if (!n) return null;
  try { return JSON.parse(n.textContent ?? "") as { nom: string; texte: string; exporte: string; auteur?: string; couleurs?: Couleurs; entreprise?: Partial<Entreprise> }; } catch { return null; }
})();
// Couleurs choisies (menu « Couleurs ») : retenues dans ce navigateur, et
// emportées dans la visionneuse exportée.
let couleurs: Couleurs = (EMBARQUE ? EMBARQUE.couleurs : lireCouleurs()) ?? {};
appliquerCouleurs(couleurs);
if (EMBARQUE) document.body.classList.add("lecture");
// Le logo et le nom de l'entreprise : ceux du poste, ou ceux de la visionneuse.
if (EMBARQUE) figerEntreprise(EMBARQUE.entreprise ?? ENTREPRISE_DEFAUT);
const afficherEntreprise = () => { $("entreprise").innerHTML = $("accueil-marque").innerHTML = marqueEntreprise(); };
afficherEntreprise();

const etat = $("etat"), listeAlertes = $("alertes"), fiche = $("fiche"), legende = $("legende");
const filtre = $<HTMLSelectElement>("filtre-site");
const selTopo = $<HTMLSelectElement>("topologie");
const hote2d = $("hote-2d"), hote3d = $("hote-3d");

// En visionneuse, la topologie vient du fichier lui-même et rien n'est
// écrit dans le navigateur.
let classeur: projets.Classeur = EMBARQUE
  ? { version: 1, active: "embarquee", topologies: [{ id: "embarquee", nom: EMBARQUE.nom, texte: EMBARQUE.texte, modifie: 0 }] }
  : projets.charger();
let inv: Inventaire = analyser("");
let disp: Disposition = disposer(inv);
let site: string | null = null;
let choisi: string | null = null;
type Vue = "2d" | "3d" | "baies" | "cameras" | "gps";
let vue: Vue = "2d";

const active = () => classeur.topologies.find((t) => t.id === classeur.active)!;
const plan = creerPlan2D(hote2d, {
  choisir,
  lien: (l) => { if (!EMBARQUE) formulaire.editerLien(l); },
});
const editeur = creerEditeur($("editeur"), () => ({ inv, disp }), (texte) => {
  const t = active();
  t.texte = texte;
  t.modifie = Date.now();
  enregistrer();
  recalculer();
});
/* ---------------- annulation des changements faits par l'outil ---------------- */
// Supprimer, modifier un câble, ajouter… passent par le texte : on garde les
// versions précédentes pour revenir en arrière (bouton « Annuler » ou Ctrl+Z).
const pileAnnuler: string[] = [];
let gesteEnCours = false;
function annuler() {
  const t = pileAnnuler.pop();
  if (t === undefined) { notifier("Rien à annuler."); return; }
  ecrireTexte(t, undefined, false);
  notifier("Modification annulée.");
}

/** Le formulaire écrit dans le texte : même chemin que la frappe. */
function ecrireTexte(texte: string, annonce?: string, memoriser = true) {
  // Plusieurs écritures dans un même geste (séparer un groupe puis supprimer) = une seule annulation.
  if (memoriser && texte !== editeur.valeur && !gesteEnCours) {
    pileAnnuler.push(editeur.valeur); if (pileAnnuler.length > 50) pileAnnuler.shift();
    gesteEnCours = true; queueMicrotask(() => { gesteEnCours = false; });
  }
  editeur.definir(texte);
  const t = active();
  t.texte = texte;
  t.modifie = Date.now();
  enregistrer();
  recalculer();
  if (annonce) notifier(annonce, { libelle: "Annuler", faire: annuler });
}
const formulaire = creerFormulaire($("formulaire"), {
  donnees: () => ({ inv, disp }),
  texte: () => editeur.valeur,
  ecrire: ecrireTexte,
  choisir: (nom) => choisir(nom, true),
  versTexte: (ligne) => { saisir("texte"); editeur.allerLigne(ligne); },
});

/* ---------------- la ligne du curseur, expliquée en français ---------------- */
const boiteExplication = $("explication");
function expliquerLigne(n = editeur.ligneCurseur()) {
  const { sens, alertes, compris } = expliquer(editeur.valeur, n, inv);
  boiteExplication.replaceChildren();
  const t = document.createElement("div");
  t.className = "sens";
  t.innerHTML = `<span class="n">Ligne ${n}</span>`;
  t.append(document.createTextNode(compris ? `J'ai compris : ${sens}` : sens));
  if (!sens && !alertes.length) t.append(document.createTextNode("—"));
  boiteExplication.append(t);
  alertes.forEach((a) => { const d = document.createElement("div"); d.className = "alerte-ligne"; d.textContent = `⚠ ${a}`; boiteExplication.append(d); });
}
editeur.surCurseur((n) => expliquerLigne(n));

/* ---------------- formulaire / texte ---------------- */
const panneau = installerPanneau();
/** Montre la saisie, sur l'onglet demandé. */
function saisir(m: "form" | "texte") { panneau.ouvrir(); mode(m); }
function mode(m: "form" | "texte") {
  $("m-form").setAttribute("aria-selected", String(m === "form"));
  $("m-texte").setAttribute("aria-selected", String(m === "texte"));
  $("formulaire").hidden = m !== "form";
  document.body.classList.toggle("mode-texte", m === "texte");   // « L.12 » ne parle qu'en mode Texte
  if (m === "form" && formulairePerime) { formulairePerime = false; formulaire.actualiser(); }
  $("editeur").hidden = m !== "texte";
  $("modeles").hidden = m !== "texte";
  $("explication").hidden = m !== "texte";
  if (m === "texte") { editeur.focus(); expliquerLigne(); }
  try { localStorage.setItem("carte-reseau:mode", m); } catch { /* sans importance */ }
}
$("m-form").addEventListener("click", () => mode("form"));

/* ---------------- modèles à insérer (onglet Texte) ---------------- */
{
  const barre = $("modeles");
  MODELES.forEach((m) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = m.titre; b.title = `Insérer : ${m.detail}`;
    b.addEventListener("click", () => editeur.inserer(m.texte));
    barre.append(b);
  });
  const ex = document.createElement("button");
  ex.type = "button"; ex.className = "exemple"; ex.textContent = "Exemple complet ↗";
  ex.title = "Ouvre un exemple de tout le langage dans une carte à part (votre carte n'est pas touchée)";
  ex.addEventListener("click", () => creer("Exemple (à supprimer)", EXEMPLE_COMPLET));
  barre.append(ex);
}

$("m-texte").addEventListener("click", () => mode("texte"));

function enregistrer() {
  if (EMBARQUE) return;
  const garde = projets.sauver(classeur);
  if (garde === "refus") etat.dataset.alerte = "Le navigateur refuse l'enregistrement local : pensez à « Sauvegarder (.json) ».";
  if (garde === "allege") notifier("Place limitée dans le navigateur : pour chaque site, seuls le premier et le dernier état du suivi sont gardés.");
}

/* ---------------- topologies ---------------- */

function listerTopologies() {
  selTopo.replaceChildren(...[...classeur.topologies]
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
    .map((t) => new Option(t.nom, t.id, false, t.id === classeur.active)));
  document.title = `${active().nom} · ${NOM_OUTIL}`;
}
function ouvrirTopologie(id: string) {
  // L'annulation ne passe pas d'une topologie à l'autre.
  if (id !== classeur.active) pileAnnuler.length = 0;
  classeur.active = id;
  enregistrer();
  site = null; choisi = null;
  editeur.definir(active().texte);
  listerTopologies();
  recalculer();
  scene3d.maj(true);
  cadrerPlan();
  scene3d.vue()?.cadrer();
}
function creer(nom: string, texte: string) {
  const t = projets.nouvelle(nom, texte);
  classeur.topologies.push(t);
  ouvrirTopologie(t.id);
}
selTopo.addEventListener("change", () => ouvrirTopologie(selTopo.value));
$("t-nouvelle").addEventListener("click", async () => {
  fermerMenu();
  const nom = await demander({ titre: "Nouvelle topologie", texte: "Une carte de plus : un client, un site, un projet…", valeur: "Nouvelle topologie", ok: "Créer" });
  if (nom) creer(nom, "");
});
$("t-renommer").addEventListener("click", async () => {
  fermerMenu();
  const nom = await demander({ titre: "Renommer la topologie", valeur: active().nom, ok: "Renommer" });
  if (!nom) return;
  active().nom = nom;
  enregistrer(); listerTopologies();
});
$("t-dupliquer").addEventListener("click", () => { fermerMenu(); creer(`${active().nom} (copie)`, active().texte); });
$("t-supprimer").addEventListener("click", async () => {
  fermerMenu();
  if (!(await confirmer({ titre: `Supprimer « ${active().nom} » ?`, texte: "Toute cette topologie est effacée de ce poste. C'est définitif, sauf si vous en avez une sauvegarde (.json).", ok: "Supprimer", danger: true }))) return;
  void supprimerFond(classeur.active).catch(() => { /* pas de fond, ou stockage indisponible */ });
  classeur.topologies = classeur.topologies.filter((t) => t.id !== classeur.active);
  if (!classeur.topologies.length) classeur.topologies.push(projets.nouvelle("Nouvelle topologie", ""));
  ouvrirTopologie(classeur.topologies[0].id);
});

/* ---------------- rendu ---------------- */

/** Préférences d'affichage retenues sur ce poste (légende repliée). */
const CLE_PREFS = "carte-reseau:affichage";
const prefs: { legendeRepliee: boolean } = (() => {
  try { return { legendeRepliee: false, ...JSON.parse(localStorage.getItem(CLE_PREFS) ?? "{}") }; } catch { return { legendeRepliee: false }; }
})();
let remarquesOuvertes = false;
const garderPrefs = () => { try { localStorage.setItem(CLE_PREFS, JSON.stringify(prefs)); } catch { /* sans importance */ } };
const dernieresCles = { sites: "", alertes: "\u0000" };
let formulairePerime = false;
function recalculer() {
  inv = analyser(editeur.valeur);
  disp = disposer(inv);
  if (site && !inv.sites.some((s) => s.nom === site)) site = null;
  if (choisi && !inv.equipements.some((e) => e.nom === choisi)) choisi = null;

  filtre.hidden = inv.sites.length < 2;   // un seul site : rien à filtrer
  // Listes refaites seulement si elles changent (grand réseau : chaque frappe compte).
  const cleSites = inv.sites.map((s) => s.nom).join("\n") + "\n" + (site ?? "");
  if (cleSites !== dernieresCles.sites) {
    dernieresCles.sites = cleSites;
    filtre.replaceChildren(new Option(`Tous les sites (${inv.sites.length})`, ""),
      ...inv.sites.map((s) => new Option(s.nom, s.nom, false, s.nom === site)));
  }

  const err = inv.alertes.filter((a) => a.niveau === "erreur").length;
  const att = inv.alertes.length - err;
  const nSw = inv.equipements.filter((e) => e.genre === "switch").length;
  const nTrunk = inv.liaisons.filter((l) => l.mode === "trunk").length;
  // Carte vide : rien à compter (l'accueil propose de commencer).
  etat.hidden = !inv.equipements.length && !inv.alertes.length;
  const compte = (n: number, mot: string) => `<b>${n}</b> ${mot}${n > 1 ? "s" : ""}`;
  etat.innerHTML = `<span class="resume">${[
    compte(inv.sites.length, "site"),
    nSw ? compte(nSw, "switch") : "",
    compte(inv.equipements.length, "équipement"),
    inv.liaisons.length ? `${compte(inv.liaisons.length, "câble")}${nTrunk ? ` dont ${compte(nTrunk, "trunk")}` : ""}` : "aucun câble",
  ].filter(Boolean).join(" · ")
    + (!err && !att && inv.equipements.length ? ` · <span class="ok">tout est relié ✓</span>` : "")}</span>`;
  // Erreurs et remarques : leur nombre dans la barre d'état, la liste d'un clic.
  listeAlertes.hidden = !inv.alertes.length || !remarquesOuvertes;
  if (inv.alertes.length) {
    const b = document.createElement("button");
    b.type = "button"; b.className = `voir ${err ? "e" : "a"}`;
    b.innerHTML = `${icone("attention")}${[err ? pl(err, "erreur") : "", att ? pl(att, "remarque") : ""].filter(Boolean).join(" · ")}`;
    b.setAttribute("aria-controls", "alertes");
    b.setAttribute("aria-expanded", String(remarquesOuvertes));
    b.onclick = () => { remarquesOuvertes = !remarquesOuvertes; listeAlertes.hidden = !remarquesOuvertes; b.setAttribute("aria-expanded", String(remarquesOuvertes)); };
    etat.append(b);
  }
  const cleAlertes = inv.alertes.map((a) => `${a.ligne}|${a.niveau}|${a.msg}`).join("\n");
  if (cleAlertes !== dernieresCles.alertes) listeAlertes.replaceChildren(...inv.alertes.map((a) => {
    const li = document.createElement("li");
    li.className = a.niveau;
    li.innerHTML = `<span class="n">L.${a.ligne}</span><span class="p">●</span><span></span>`;
    (li.lastChild as HTMLElement).textContent = a.msg;
    li.title = "Voir où c'est";
    li.addEventListener("click", () => {
      // Formulaire : l'équipement concerné sur la carte. Texte : la ligne.
      if (!$("formulaire").hidden) {
        const nom = inv.equipements.find((x) => x.ligne === a.ligne)?.nom ?? inv.liaisons.find((x) => x.ligne === a.ligne)?.a;
        if (nom) { choisir(nom, true); return; }
        saisir("texte");
      }
      editeur.allerLigne(a.ligne);
    });
    return li;
  }));
  dernieresCles.alertes = cleAlertes;
  editeur.alertes(inv.alertes);
  // Formulaire caché (onglet Texte) : remis à jour quand on y revient.
  if ($("formulaire").hidden) formulairePerime = true;
  else { formulairePerime = false; formulaire.actualiser(); }

  // La légende se replie (bouton « Légende ») pour dégager le bas de la carte.
  const titre = document.createElement("button");
  titre.type = "button"; titre.className = "legende-titre";
  titre.innerHTML = `${icone("liste")}Légende`;
  titre.setAttribute("aria-expanded", String(!prefs.legendeRepliee));
  titre.onclick = () => { prefs.legendeRepliee = !prefs.legendeRepliee; garderPrefs(); legende.classList.toggle("repliee", prefs.legendeRepliee); titre.setAttribute("aria-expanded", String(!prefs.legendeRepliee)); };
  legende.classList.toggle("repliee", prefs.legendeRepliee);
  legende.replaceChildren(titre);   // le matériel est dessiné : seuls les câbles et les états s'expliquent
  // Les supports présents : fibre, cuivre, radio, VPN.
  (Object.keys(MEDIAS) as Media[]).filter((m) => inv.liaisons.some((l) => l.media === m)).forEach((m) => {
    const s = document.createElement("span");
    s.innerHTML = `<i class="trait ${m === "vpn" || m === "radio" ? "tirets" : ""}" style="background:${COULEUR_MEDIA[m]}"></i>`;
    s.append(MEDIAS[m]);
    legende.append(s);
  });
  if (nTrunk) {
    const s = document.createElement("span");
    s.innerHTML = `<i class="trait epais" style="background:${COULEUR_TRUNK}"></i>`;
    s.append("Trunk : trait épais");
    legende.append(s);
  }
  // Page servie par le relais : ce que veulent dire les couleurs du trafic.
  if (document.body.classList.contains("temps-reel")) {
    for (const [classe, texte] of [["t-ok", "Charge < 50 %"], ["t-lim", "50 à 70 %"], ["t-sat", "> 70 %"], ["t-coupe", "Port coupé"]]) {
      const s = document.createElement("span");
      s.innerHTML = `<i class="trait tr-${classe}"></i>`;
      s.append(texte);
      legende.append(s);
    }
  }

  dessiner();
  remplirFiche();
}

function dessiner() {
  // Carte vide : un accueil avec les trois façons de commencer.
  majAccueil();
  planPerime = true;
  if (vue === "2d") planAJour();
  if (vue === "baies") dessinerBaies();
  suivreCameras();
  preconisations.rafraichir();
  gps.rafraichir();
  scene3d.maj();
}
/* ---------------- préconisations (sécurité, flux, Genetec) ---------------- */
// Pas sur la carte : un bouton, une fois la carte faite, ouvre le rapport.
const preconisations = creerPreconisations({
  inv: () => inv,
  topologie: active,
  enregistrer,
  voir: (nom) => { void montrer(vue === "3d" ? "3d" : "2d").then(() => choisir(nom, true)); },
  texte: () => editeur.valeur,
  ecrireTexte,
  auteur: () => auteur(),
});
$("a-precos").addEventListener("click", () => { fermerMenu(); preconisations.ouvrir(); });

/* ---------------- suivi : tous les sites, changements, où brancher, à remplacer ---------------- */
const suivi = creerSuivi({
  classeur: () => classeur, active, inv: () => inv, ouvrir: ouvrirTopologie,
  voir: (nom) => { void montrer(vue === "3d" ? "3d" : "2d").then(() => choisir(nom, true)); },
});
$("a-suivi").addEventListener("click", () => { fermerMenu(); suivi.ouvrir(); });

/* ---------------- caméras : état Genetec (figé à l'export) et port en direct (relais) ---------------- */
let portsDirect: Map<string, boolean> | null = null;
const cameras = creerVueCameras($("hote-cameras"), {
  inv: () => inv, topologie: active, site: () => site, direct: () => portsDirect,
  voir: (nom) => { void montrer("2d").then(() => choisir(nom, true)); },
  importer: () => $("f-genetec").click(),
});
let lignesCameras = new Map<string, LigneCamera>();
/** Après un changement de la carte, un import Genetec ou une mesure du relais : plan et tableau suivent. */
function suivreCameras() {
  const toutes = listerCameras(inv, active().genetec), nHors = toutes.filter((l) => l.etat === "hors ligne").length;
  lignesCameras = new Map(toutes.filter((l) => l.carte).map((l) => [l.carte!, l]));
  $("n-hors").hidden = !nHors;
  $("n-hors").textContent = String(nHors);
  $("v-cameras").title = nHors ? `${pl(nHors, "caméra")} hors ligne à l'export` : "";
  const reperes = new Map<string, Repere>();
  lignesCameras.forEach((l, nom) => {
    const allume = portsDirect?.get(nom);
    if (allume !== undefined) reperes.set(nom, { classe: allume ? "r-ok" : "r-coupe", titre: `En direct : port ${allume ? "allumé" : "coupé"}` });
    else if (l.etat === "hors ligne") reperes.set(nom, { classe: "r-fige", titre: `Hors ligne dans ${nomLogiciel(active().genetec)} ${dateEtat(l.date)}` });
  });
  plan.reperes(reperes);
  // La légende n'explique que les ronds présents sur le plan.
  legende.querySelectorAll(".leg-etat").forEach((n) => n.remove());
  const vus = new Set([...reperes.values()].map((r) => r.classe));
  for (const [classe, texte] of [["r-fige", "Hors ligne à l'export"], ["r-ok", "Port allumé (direct)"], ["r-coupe", "Port coupé (direct)"]] as const) {
    if (!vus.has(classe)) continue;
    const s = document.createElement("span");
    s.className = "leg-etat";
    s.innerHTML = `<i class="${classe}"></i>`;
    s.append(texte);
    legende.append(s);
  }
  if (vue === "cameras") cameras.afficher();
  filtrerPlan();
}
/* Au-dessus du plan : n'y garder que les switchs, les caméras, ou celles hors ligne (le reste s'estompe). */
let filtrePlan: FiltrePlan = "";
function filtrerPlan() {
  const hors = !$("n-hors").hidden;
  if (filtrePlan === "hors" && !hors) filtrePlan = "";
  plan.filtrer(filtrePlan);
  const choix: [FiltrePlan, string][] = [["", "Tout"], ["switch", "Switchs"], ["camera", "Caméras"], ...(hors ? [["hors", "Hors ligne"] as [FiltrePlan, string]] : [])];
  $("filtres-vue").replaceChildren(...(vue === "2d" && inv.equipements.length ? choix : []).map(([f, texte]) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = texte; b.setAttribute("aria-pressed", String(f === filtrePlan));
    b.onclick = () => { filtrePlan = f; filtrerPlan(); };
    return b;
  }));
}
/** Ce que la fiche dit de plus : l'inventaire d'un PC, ou l'état figé d'une caméra, avec sa date, et le direct s'il existe. */
function suiviDe(nom: string): [string, string][] {
  const s = systemesParEquipement(inv, active().systemes).get(nom);
  if (s) return ficheSysteme(s);
  const l = lignesCameras.get(nom), allume = portsDirect?.get(nom);
  return [
    ...(allume === undefined ? [] : [["Port en direct", allume ? "allumé" : "coupé"] as [string, string]]),
    ...(l && l.etat !== "inconnu" && l.etat !== "hors ligne" ? [[`État ${nomLogiciel(active().genetec)}`, `${LIBELLE_ETAT[l.etat]} ${dateEtat(l.date)}`] as [string, string]] : []),
    ...(l?.archiveur ? [["Archiveur", l.archiveur] as [string, string]] : []),
    ...(l?.flux ?? []).map((f, i, t) => [t.length > 1 ? `Flux ${i + 1}` : "Flux", libelleFlux(f)] as [string, string]),
  ];
}

/** Ce qui ne va pas sur une caméra ; si ses voisines du même switch sont tombées aussi, c'est lui qu'il faut regarder. */
function etatDe(nom: string): { titre: string; texte: string } | null {
  const l = lignesCameras.get(nom);
  if (!l) return null;
  if (l.etat !== "hors ligne") return l.constats.length ? { titre: "À contrôler", texte: l.constats.map(libelleConstat).join(" ; ") } : null;
  const voisines = l.switch ? [...lignesCameras.values()].filter((x) => x.switch === l.switch) : [], hors = voisines.filter((x) => x.etat === "hors ligne").length;
  return {
    titre: `Hors ligne dans ${nomLogiciel(active().genetec)} ${dateEtat(l.date)}`,
    texte: hors > 1 ? `${hors} caméras sur ${voisines.length} de ce switch : regarder d'abord ${l.switch}.` : l.switch ? `Seule caméra hors ligne sur ${l.switch}.` : "",
  };
}

/* ---------------- vue 3D ---------------- */
const scene3d = creerScene3D(hote3d, {
  visible: () => vue === "3d", choisir, ouSontLesCameras: $<HTMLSelectElement>("o-cams"),
  dessiner: (v) => { v.afficher(inv, disp, site); v.selectionner(choisi); },
});

/* ---------------- carte GPS (tous les sites) ---------------- */
const gps = creerCarteGps($("hote-gps"), {
  classeur: () => classeur, topologie: active, inv: () => inv, enregistrer,
  // Une caméra d'un autre site : on ouvre ce site, puis sa fiche.
  choisir: (id, nom) => { if (id !== classeur.active) ouvrirTopologie(id); choisir(nom); },
  importer: () => $("f-positions").click(),
  carteNette: (points) => void telechargerCarteNette(active().nom, points),
  direct: () => portsDirect,
});
/* ---------------- rattachement : tout ce qu'on importe va au même site ---------------- */
const rattachement = creerRattachement({
  classeur: () => classeur, active, creer, ouvrir: ouvrirTopologie, ecrire: ecrireTexte, enregistrer,
  ajouterPositions: gps.ajouter, ajouterGenetec: preconisations.ajouterGenetec,
});
$("a-positions").addEventListener("click", () => { fermerMenu(); $("f-positions").click(); });
// L'Excel des caméras (noms, IP, MAC, GPS) : avant ou après le relevé, tout se rattache.
surFichiers("f-positions", async (l) => { await rattachement.importer(l); gps.rafraichir(); });
// Fond IGN : le dossier « Carte » préparé par le script, choisi ou glissé sur l'outil.
const fondCarte = brancherFond({ ajouterFond: gps.ajouterFond, montrerCarte: () => { if (vue !== "gps") void montrer("gps"); } });
$("a-fond").addEventListener("click", () => { fermerMenu(); fondCarte.choisir(); });
$("a-systemes").addEventListener("click", () => { fermerMenu(); $("f-systemes").click(); });
surFichiers("f-systemes", async (l) => { if (await fondCarte.prendre(l)) return; await rattachement.importerSystemes(l); remplirFiche(); });
// Genetec ou Milestone : comparaison dans les préconisations, noms donnés aux caméras du relevé, et positions GPS s'il y en a.
surFichiers("f-genetec", async (l) => {
  await preconisations.importerGenetec(l);
  for (const f of l) {
    try { if ((await tableauxDe(f)).some(estTableauPositions)) { await gps.ajouter(f); enregistrer(); } } catch { /* aucune position renseignée */ }
  }
  const liens = rattachement.relier();
  suivreCameras();
  remplirFiche();
  gps.rafraichir();
  if (liens) { enregistrer(); notifier(`${nomLogiciel(active().genetec)} rattaché à « ${active().nom} » : ${liens}.`); }
});

/**
 * Le plan 2D n'est redessiné que s'il est affiché : en 3D ou dans les baies,
 * il l'est au retour sur l'onglet 2D, ou juste avant un export.
 */
let planPerime = false, planACadrer = false;
function planAJour() {
  if (!planPerime) return;
  planPerime = false;
  plan.afficher(inv, disp, site);
  plan.selectionner(choisi);
  if (coupure) { coupure = null; plan.coupure(null); legendeCoupure(); }   // la carte a changé : simulation à refaire
  if (planACadrer) { planACadrer = false; plan.cadrer(); }
}
function cadrerPlan() { if (planPerime) planACadrer = true; else plan.cadrer(); }

/* ---------------- fiche ---------------- */

function choisir(nom: string | null, centrer = false) {
  choisi = nom;
  if (coupure) { coupure = null; plan.coupure(null); legendeCoupure(); }
  const e = nom ? inv.equipements.find((x) => x.nom === nom) : null;
  if (e && site && e.site !== site) { site = null; filtre.value = ""; dessiner(); }
  remplirFiche();   // d'abord : la fiche prend sa place, la vue se centre dans le reste
  plan.selectionner(nom, centrer && vue === "2d");
  scene3d.vue()?.selectionner(nom, centrer && vue === "3d");
  gps.selectionner(nom, centrer && vue === "gps");
  marquerBaies();
}

/* « Si je débranche ça ? » : simulée sur le plan 2D, effacée dès qu'on choisit autre chose. */
let coupure: Coupure | null = null;
function couper(cible: Cible | null) {
  coupure = cible && simulerCoupure(inv, cible, archiveursDeLaCarte(inv, comparerGenetec(inv, active().genetec)));
  void (cible && vue !== "2d" ? montrer("2d") : Promise.resolve()).then(() => {
    if (cible) { filtrePlan = ""; filtrerPlan(); }
    plan.coupure(coupure); legendeCoupure(); remplirFiche();
    fiche.scrollTop = 0;
  });
}
function legendeCoupure() {
  legende.querySelectorAll(".leg-coupure").forEach((n) => n.remove());
  if (!coupure) return;
  for (const [classe, texte, oui] of [["cx-coupe", "Débranché", true], ["cx-perdu", "Tombe avec", coupure.cameras.length + coupure.autres.length > 0], ["cx-doute", "À vérifier", coupure.douteuses.length > 0]] as const) {
    if (!oui) continue;
    const s = document.createElement("span"); s.className = "leg-coupure"; s.innerHTML = `<i class="${classe}"></i>`; s.append(texte); legende.append(s);
  }
}

function remplirFiche() {
  dessinerFiche(fiche, {
    eq: choisi ? inv.equipements.find((x) => x.nom === choisi) ?? null : null, inv, disp, lectureSeule: !!EMBARQUE, choisir,
    modifier: (nom) => { saisir("form"); formulaire.modifier(nom); },
    supprimer: (nom) => formulaire.supprimer(nom),
    editerLien: (l) => formulaire.editerLien(l),
    supprimerLien: (l) => formulaire.supprimerLien(l),
    suivi: choisi ? suiviDe(choisi) : [], evenements: choisi ? lignesJournal(systemesParEquipement(inv, active().systemes).get(choisi)?.journaux ?? null) : [], etat: choisi ? etatDe(choisi) : null, voirPort, coupure, couper,
    situer: (nom) => { void (vue === "2d" || vue === "3d" || vue === "gps" ? Promise.resolve() : montrer("2d")).then(() => choisir(nom, true)); },
    versLigne: (n) => { saisir("texte"); editeur.allerLigne(n); },
  });
}

/* ---------------- vues ---------------- */

/** Les baies vues de face, côte à côte, par site et par lieu. */
function dessinerBaies() {
  const h = $("hote-baies");
  h.innerHTML = elevations(inv, disp, { site, camerasEnBaie: $<HTMLSelectElement>("o-cams").value === "baie" });
  marquerBaies();
}
/** Baies : l'équipement choisi encadré, et son chemin jusqu'à la passerelle (dépannage). */
function marquerBaies() {
  const ch = choisi ? cheminPasserelle(choisi, inv) : null;
  const chemin = new Set(ch ? ch.sauts : []);
  $("hote-baies").querySelectorAll<SVGElement>(".b-eq").forEach((g) => {
    g.classList.toggle("choisi", g.dataset.nom === choisi);
    g.classList.toggle("sur-chemin", chemin.has(g.dataset.nom ?? ""));
  });
  montrerPort();
}
$("hote-baies").addEventListener("click", (e) => {
  const cible = e.target as Element;
  portVise = null;
  // Un port branché mène à ce qui est au bout du câble ; ailleurs, à l'équipement.
  choisir(cible.closest<SVGElement>("[data-vers]")?.dataset.vers ?? cible.closest<SVGElement>(".b-eq")?.dataset.nom ?? null);
});
/** « Voir le port » : la baie, le port encadré, et une étiquette qui dit où il mène. */
let portVise: { sw: string; port: string; vers: string } | null = null;
function voirPort(sw: string, port: string, vers: string) {
  portVise = { sw, port, vers };
  void montrer("baies").then(() => $("hote-baies").querySelector(".b-port")?.scrollIntoView({ block: "center", inline: "center" }));
}
function montrerPort() {
  const h = $("hote-baies");
  h.querySelector(".b-port")?.remove();
  h.querySelector(".port.vise")?.classList.remove("vise");
  if (!portVise) return;
  const id = disp.facades.get(portVise.sw)?.parId.get(portVise.port)?.id;
  const g = [...h.querySelectorAll<SVGElement>(".b-eq")].find((x) => x.dataset.nom === portVise!.sw)?.querySelector(`[data-port="${CSS.escape(id ?? "")}"]`);
  if (!g) return;
  g.classList.add("vise");
  const r = g.getBoundingClientRect(), o = h.getBoundingClientRect(), t = document.createElement("div");
  t.className = "b-port";
  t.innerHTML = `<b></b><span></span>`;
  t.querySelector("b")!.textContent = portVise.port;
  t.querySelector("span")!.textContent = `vers ${portVise.vers}`;
  t.style.left = `${r.left + r.width / 2 - o.left + h.scrollLeft}px`;
  t.style.top = `${g.closest(".b-eq")!.getBoundingClientRect().bottom - o.top + h.scrollTop}px`;
  h.append(t);
}

/** Carte vide : un accueil avec les façons de commencer (pas sur la Carte GPS, qui montre tous les sites). */
function majAccueil() {
  $("accueil").hidden = !!inv.equipements.length || !!EMBARQUE || vue === "gps";
  // Un Excel de positions importé avec une version d'avant : ses caméras n'étaient que sur la Carte GPS.
  const n = $("accueil").hidden ? 0 : fichesDesPositions(active().positions).length;
  $("accueil-positions").hidden = !n;
  if (n) $("accueil-positions").querySelector("b")!.textContent = `Ajouter les ${n} caméras de votre Excel`;
}
async function montrer(v: Vue) {
  vue = v;
  majAccueil();
  $("v-2d").setAttribute("aria-selected", String(v === "2d"));
  $("v-3d").setAttribute("aria-selected", String(v === "3d"));
  $("v-baies").setAttribute("aria-selected", String(v === "baies"));
  $("v-cameras").setAttribute("aria-selected", String(v === "cameras"));
  $("v-gps").setAttribute("aria-selected", String(v === "gps"));
  hote2d.hidden = v !== "2d";
  hote3d.hidden = v !== "3d";
  $("hote-baies").hidden = v !== "baies";
  $("hote-cameras").hidden = v !== "cameras";
  $("hote-gps").hidden = v !== "gps";
  if (v === "cameras") cameras.afficher();
  if (v === "gps") { await gps.montrer(); gps.selectionner(choisi, false); }
  if (v === "2d") planAJour();   // rattrape les changements faits pendant que le plan était caché
  if (v === "baies") dessinerBaies();
  $("l-cams").hidden = v !== "3d" && v !== "baies";   // où poser les caméras : 3D et baies
  legende.hidden = v !== "2d" && v !== "3d";      // les autres vues ne dessinent pas de câbles
  $("outils-vue").hidden = v === "baies" || v === "cameras";
  $("filtre-site").classList.toggle("absent", v === "gps");   // la carte montre tous les sites
  filtrerPlan();
  $("b-png").querySelector("b")!.textContent = v === "3d" ? "Image de la vue 3D (.png)" : "Image du plan 2D (.png)";
  if (v === "3d") await scene3d.montrer();
}

/* ---------------- événements ---------------- */

filtre.addEventListener("change", () => { site = filtre.value || null; dessiner(); scene3d.maj(true); cadrerPlan(); scene3d.vue()?.cadrer(); });
installerRecherche({ equipements: () => inv.equipements, choisir: (nom) => choisir(nom, true) });
$("v-2d").addEventListener("click", () => montrer("2d"));
$("v-3d").addEventListener("click", () => montrer("3d"));
$("v-baies").addEventListener("click", () => montrer("baies"));
$("v-cameras").addEventListener("click", () => montrer("cameras"));
$("v-gps").addEventListener("click", () => montrer("gps"));
$<HTMLSelectElement>("o-cams").addEventListener("change", () => { if (vue === "baies") dessinerBaies(); });
const vueZoom = () => (vue === "2d" ? plan : vue === "gps" ? gps : scene3d.vue());
$("b-plus").addEventListener("click", () => vueZoom()?.zoomer(1.6));
$("b-moins").addEventListener("click", () => vueZoom()?.zoomer(1 / 1.6));
$("b-cadrer").addEventListener("click", () => (vue === "2d" ? plan.cadrer(false) : vueZoom()?.cadrer()));
/* Aide : une fenêtre, un onglet par usage, ouverte sur le mode en cours. */
const aide = $<HTMLDialogElement>("aide");
function ongletAide(k: string) {
  aide.querySelectorAll<HTMLButtonElement>("[data-aide]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.aide === k)));
  aide.querySelectorAll<HTMLElement>("[data-partie]").forEach((p) => { p.hidden = p.dataset.partie !== k; });
}
aide.addEventListener("click", (e) => {
  if (e.target === aide) { aide.close(); return; }   // clic à côté : on ferme
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-aide]");
  if (b) ongletAide(b.dataset.aide!);
});
if (EMBARQUE) aide.querySelectorAll<HTMLElement>('[data-aide="form"], [data-aide="texte"]').forEach((b) => { b.hidden = true; });
$("b-aide").addEventListener("click", () => {
  ongletAide(EMBARQUE ? "carte" : $("formulaire").hidden ? "texte" : "form");
  aide.showModal();
});
document.addEventListener("keydown", (e) => {
  const saisie = /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement?.tagName ?? "") || !!document.querySelector("dialog[open]");
  if (e.key === "Escape" && choisi && !saisie) choisir(null);
  // Ctrl+Z hors d'un champ : annule le dernier changement fait par l'outil.
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !saisie && !EMBARQUE && pileAnnuler.length) { e.preventDefault(); annuler(); return; }
  // Suppr : supprimer l'équipement choisi sur la carte (on peut annuler).
  if ((e.key === "Delete" || e.key === "Backspace") && choisi && !saisie && !EMBARQUE) { e.preventDefault(); formulaire.supprimer(choisi); }
});

const versAjout = () => {
  saisir("form");
  const f = document.querySelector<HTMLElement>(".f-ajout");
  f?.scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(() => f?.querySelector<HTMLInputElement>('[data-f="nom"]')?.focus(), 350);
};
// Ces menus se referment dès qu'on a choisi.
document.querySelectorAll(".menu-topo .menu-corps, .menu-importer .menu-corps, .menu-ajouter .menu-corps").forEach((m) => m.addEventListener("click", () => setTimeout(fermerMenu, 0)));
$("a-equipement").addEventListener("click", versAjout);
$("a-cable").addEventListener("click", () => formulaire.editerLien({ a: choisi ?? "", b: "" } as unknown as Liaison));
$("a-excel").addEventListener("click", () => { fermerMenu(); $("f-tableur").click(); });
$("a-releves").addEventListener("click", () => { fermerMenu(); $("f-dossier").click(); });
$("a-genetec").addEventListener("click", () => { fermerMenu(); $("f-genetec").click(); });
$("accueil").addEventListener("click", (e) => {
  const k = (e.target as HTMLElement).closest<HTMLElement>("[data-accueil]")?.dataset.accueil;
  if (k === "excel") $("f-tableur").click();
  else if (k === "releves") $("f-dossier").click();
  else if (k === "equipement") versAjout();
  else if (k === "positions") { const liens = rattachement.relier(); enregistrer(); if (liens) notifier(`${liens}.`); }
  else if (k === "exemple") creer("Exemple (à supprimer)", EXEMPLE_COMPLET);
});

/* ---------------- fichiers ---------------- */


$("b-sauvegarde").addEventListener("click", () => {
  fermerMenu();
  telecharger(`cartovigie-sauvegarde-${dateDuJour()}.json`, projets.exporter(classeur, auteur()), "application/json");
  notifier(classeur.topologies.some((t) => t.positions?.points.length)
    ? "Sauvegarde sensible : elle contient les positions GPS des caméras. À garder en local."
    : "Sauvegarde sensible (réseau, IP) : à garder en local.");
});

/* ---------------- signature ---------------- */
// En visionneuse, c'est la signature de celui qui l'a exportée ; sinon celle du poste.
const auteur = () => (EMBARQUE ? EMBARQUE.auteur ?? "" : projets.lireAuteur());
function afficherSignature() {
  const b = $<HTMLButtonElement>("b-signature");
  b.textContent = `Signature des documents : ${auteur() || "aucune"}`;
  b.hidden = !!EMBARQUE;
  b.disabled = !!EMBARQUE;
}
$("b-signature").addEventListener("click", async () => {
  fermerMenu();
  const v = await demander({ titre: "Signature des documents", texte: "Écrite sur les PDF, les plans et les visionneuses. Laissez vide pour ne rien signer.", valeur: projets.lireAuteur(), ok: "Enregistrer", vide: true });
  if (v === null) return;
  projets.ecrireAuteur(v.replace(/[<>]/g, "").slice(0, 60));
  afficherSignature();
  notifier(v ? `Les documents seront signés « ${projets.lireAuteur()} ».` : "Les documents ne seront plus signés.");
});
afficherSignature();
const reglerEntreprise = () => { fermerMenu(); if (!EMBARQUE) ouvrirEntreprise(() => { afficherEntreprise(); preconisations.rafraichir(); }); };
$("b-entreprise").addEventListener("click", reglerEntreprise);
$("entreprise").addEventListener("click", reglerEntreprise);
$("b-restaurer").addEventListener("click", () => { fermerMenu(); $("f-json").click(); });
$<HTMLInputElement>("f-json").addEventListener("change", async (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  (e.target as HTMLInputElement).value = "";
  if (!f || await fondCarte.prendre([f])) return;
  try {
    const { ajoutees } = projets.importer(classeur, await f.text());
    enregistrer(); listerTopologies();
    notifier(ajoutees ? `${ajoutees} topologie${ajoutees > 1 ? "s" : ""} ajoutée${ajoutees > 1 ? "s" : ""} (menu des topologies).` : "Rien de nouveau dans ce fichier : ces topologies sont déjà là.");
  } catch (err) { void informer("Sauvegarde illisible", (err as Error).message || "Ce fichier n'est pas une sauvegarde de l'outil (.json)."); }
});
$("b-enregistrer").addEventListener("click", () => { fermerMenu(); telecharger(`${nomFichier(active().nom)}.txt`, editeur.valeur, "text/plain;charset=utf-8"); });
$("b-ouvrir").addEventListener("click", () => { fermerMenu(); $("f-txt").click(); });
$<HTMLInputElement>("f-txt").addEventListener("change", async (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  (e.target as HTMLInputElement).value = "";
  if (f) creer(f.name.replace(/\.txt$/i, ""), await f.text());
});
// Tableau Excel / CSV → nouvelle topologie (lu dans le navigateur, rien n'est envoyé).
$("b-modele-tableur").addEventListener("click", () => { fermerMenu(); telechargerModele(); });
$("b-excel").addEventListener("click", () => { fermerMenu(); telechargerExcel(active(), inv); });
$<HTMLInputElement>("f-tableur").addEventListener("change", async (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  (e.target as HTMLInputElement).value = "";
  if (!f) return;
  try {
    const feuilles = await lireTableur(f.name, await f.arrayBuffer());
    // Export Excel de « Cartographie Réseau » (relevé automatique des switchs) :
    // son format est connu, pas besoin de vérifier les colonnes.
    const carto = estExportCarto(feuilles);
    // Sinon : ce que l'outil a compris de chaque colonne, à corriger si besoin.
    const corrections = carto ? null : await choisirColonnes(feuilles);
    if (!carto && !corrections) return;
    const r = carto ? cartoVersTexte(feuilles) : tableurVersTexte(feuilles, corrections!);
    if (!r.equipements) { void informer("Aucun équipement trouvé", "Vérifiez que la colonne « Nom » est remplie, puis réessayez."); return; }
    const fichier = f.name.replace(/\.(xlsx|xls|csv|txt)$/i, ""), deja = carto ? undefined : rattachement.topologieDe(r.texte, fichier);
    const ou = deja ? await choisirEntre({ titre: "Ce site est déjà sur la carte", a: "Compléter ce site", b: "Nouvelle topologie",
      texte: `« ${analyser(r.texte).sites[0]?.nom ?? fichier} » est déjà dans la topologie « ${deja.nom} ». La compléter ajoute les équipements et les câbles qui manquent, sans changer ce qui y est déjà.` }) : "b";
    if (!ou) return;
    const regroupes = ("regroupes" in r && r.regroupes) || [];
    let occupes: string[] = [];
    let bilan = `${pl(r.equipements, "équipement")} et ${pl(r.liaisons, "câble")} dans une nouvelle topologie`;
    if (deja && ou === "a") {
      if (deja.id !== classeur.active) ouvrirTopologie(deja.id);
      const c = completer(deja.texte, r.texte);
      if (c.texte !== deja.texte) ecrireTexte(c.texte);
      bilan = `${pl(c.ajoutes, "équipement ajouté", "équipements ajoutés")} et ${pl(c.cables, "câble ajouté", "câbles ajoutés")} dans`;
      occupes = c.occupes;
    } else creer(fichier, r.texte);
    panneau.fermer();
    // Ses caméras sont gardées : un relevé importé ensuite les retrouvera (MAC, IP) sans les perdre.
    if (!carto) rattachement.lireTableau(feuilles.map((x) => x.lignes), f.name);
    // Ses coordonnées vont sur la Carte, pas dans le texte.
    const gpsLus = !carto && feuilles.some((x) => estTableauPositions(x.lignes)) ? await gps.ajouter(f).catch(() => "") : "";
    enregistrer(); gps.rafraichir();
    const nb = inv.alertes.filter((a) => a.niveau === "erreur").length;
    void informer(carto ? "Relevé Cartographie Réseau importé" : "Tableau importé", `${bilan} « ${active().nom} ».`
      + (occupes.length ? `\n\nPorts déjà pris sur la carte, câbles laissés de côté : ${occupes.slice(0, 6).join(", ")}${occupes.length > 6 ? "…" : ""}.` : "")
      + (regroupes.length ? `\n\nÉcrits de plusieurs façons, rangés ensemble :\n${regroupes.slice(0, 8).map((x) => `  • ${x}`).join("\n")}${regroupes.length > 8 ? `\n  • et ${regroupes.length - 8} autres` : ""}\nSi ce sont deux endroits différents, donnez-leur un numéro ou un nom plus distinct dans le tableau.` : "")
      + (r.onglets.length > 1 ? `\n\nOnglets :\n${r.onglets.map((o) => `  • ${o.nom} : ${o.lu}`).join("\n")}` : "")
      + (gpsLus ? `\n\nCarte GPS : ${gpsLus}.` : "")
      + (r.ignorees ? `\n\n${pl(r.ignorees, "ligne")} sans nom ou en double ignorée${r.ignorees > 1 ? "s" : ""}.` : "")
      + (r.manquantes.length ? `\nColonnes absentes (facultatives) : ${r.manquantes.map((c) => LIBELLE_COLONNE[c] ?? c).join(", ")}.` : "")
      + (nb ? `\n${pl(nb, "point")} à corriger : voir la liste en bas de l'écran.` : ""));
  } catch (err) { void informer("Fichier illisible", (err as Error).message || "Ce fichier ne peut pas être lu. Enregistrez-le en .xlsx ou .csv, puis réessayez."); }
});
/* ---------- relevés des switchs (« Relever les switchs.bat ») ---------- */
$("b-releves").addEventListener("click", () => { fermerMenu(); $("f-releves").click(); });
const contexteReleves = { ...rattachement, ajouterGenetec: preconisations.ajouterGenetec, ajouterPositions: gps.ajouter, ajouterFond: gps.ajouterFond, enregistrer };
// Après un import, la saisie se replie : la carte prend toute la largeur.
const importer = async (l: File[]) => { if (await fondCarte.prendre(l)) return; await importerReleves(l, contexteReleves); panneau.fermer(); };
surFichiers("f-dossier", importer);
surFichiers("f-releves", importer);
$("b-script").addEventListener("click", () => { fermerMenu(); void telechargerScript(); });
// Temps réel (SNMP) : prêt, mais pas encore proposé. Passer à true pour l'afficher dans le menu et l'aide.
const PROPOSER_RELAIS = false;
if (PROPOSER_RELAIS) { $("b-relais").hidden = false; $("aide-relais").hidden = false; }
$("b-relais").addEventListener("click", () => { fermerMenu(); void telechargerRelais(); });
$("b-inventaire").addEventListener("click", () => { fermerMenu(); void telechargerInventaire(); });
$("b-carte-script").addEventListener("click", () => { fermerMenu(); void telechargerCarte(); });

/* ---------- couleurs ---------- */
const contexteCouleurs = {
  lire: () => couleurs,
  ecrire: (c: Couleurs) => { couleurs = c; },
  redessiner: () => { recalculer(); scene3d.maj(true); },
};
$("b-couleurs").addEventListener("click", () => ouvrirCouleurs(contexteCouleurs));
$("b-theme").addEventListener("click", () => basculerTheme(contexteCouleurs));

installerExports({
  plan, planAJour, inv: () => inv, disp: () => disp, site: () => site, vue: () => vue,
  v3: scene3d.vue, montrer3D: () => montrer("3d"), topologie: active, texte: () => editeur.valeur,
  auteur: () => auteur(), couleurs: () => couleurs, modele: MODELE,
});
document.addEventListener("click", (e) => { if (!(e.target as Element).closest("details.menu")) fermerMenu(); });
// Un seul menu ouvert à la fois.
document.querySelectorAll<HTMLDetailsElement>("details.menu").forEach((m) => m.addEventListener("toggle", () => {
  if (m.open) document.querySelectorAll<HTMLDetailsElement>("details.menu").forEach((x) => { if (x !== m) x.open = false; });
}));

/* ---------------- démarrage ---------------- */

const enDirect = serviParRelais() && !EMBARQUE;
if (enDirect) document.body.classList.add("temps-reel");

listerTopologies();
editeur.definir(active().texte);
recalculer();
plan.cadrer();
try { if (localStorage.getItem("carte-reseau:mode") === "texte" && !EMBARQUE) mode("texte"); } catch { /* sans importance */ }
avertirConfidentialite(!!EMBARQUE);
if (EMBARQUE) {
  document.title = `${EMBARQUE.nom} · ${NOM_OUTIL} (lecture seule)`;
  // Bandeau visible dans la barre du haut : on sait tout de suite qu'on regarde une copie figée.
  const bandeau = document.createElement("span");
  bandeau.className = "bandeau-lecture";
  bandeau.textContent = `Lecture seule · exportée le ${new Date(EMBARQUE.exporte).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}${EMBARQUE.auteur ? ` · établie par ${EMBARQUE.auteur}` : ""}`;
  document.querySelector(".topos")?.after(bandeau);
}
// Page servie par « Relais temps reel.bat » sur le PC du site : trafic des switchs en direct.
if (enDirect) {
  void creerTempsReel({
    inv: () => inv, plan, barre: document.querySelector<HTMLElement>(".topos")!,
    ouvrirSite: (nom) => {
      const t = classeur.topologies.find((x) => x.nom.localeCompare(nom, "fr", { sensitivity: "base" }) === 0);
      if (t && t.id !== classeur.active) ouvrirTopologie(t.id);
      return !!t;
    },
    importerReleves: (l) => importerReleves(l, contexteReleves),
    surMesure: (b) => {
      const avant = choisi && portsDirect?.get(choisi);
      portsDirect = b && portsEnDirect(inv, b);
      suivreCameras();
      if (vue === "gps") gps.rafraichir();
      if (choisi && avant !== portsDirect?.get(choisi)) remplirFiche();
    },
  }).demarrer();
}
