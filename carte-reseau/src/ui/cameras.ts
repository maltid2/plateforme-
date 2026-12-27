/**
 * La vue « Caméras » : un tableau à filtrer et à trier, avec en tête les
 * caméras hors ligne regroupées par switch (où aller voir d'abord), puis
 * celles qui marchent mais sont à contrôler (enregistrement, réglages).
 *
 * Deux parties bien séparées : l'état du logiciel vidéo (Genetec, Milestone), figé à la date de l'export
 * (écrit, sans vert ni rouge), et le port en direct, en vert ou rouge,
 * qui n'existe que si le relais SNMP tourne.
 */
import { camerasCsv, conseilPanne, dateEtat, LIBELLE_ETAT, libelleFlux, listerCameras, regrouperPannes, type LigneCamera } from "../cameras.ts";
import { libelleConstat, regrouperConstats as groupes, REGLES, type TypeControle } from "../controles.ts";
import { mbps } from "../flux.ts";
import { nomLogiciel } from "../genetec.ts";
import type { Topologie } from "../projets.ts";
import type { Inventaire } from "../saisie.ts";
import { icone } from "./icones.ts";
import { dateDuJour, nomFichier, pl, telecharger } from "./outils.ts";

export type ContexteCameras = {
  inv: () => Inventaire;
  topologie: () => Topologie;
  site: () => string | null;
  /** Montrer un équipement sur le plan. */
  voir: (nom: string) => void;
  importer: () => void;
  /** Ports en direct (relais) : caméra → allumé ? null hors temps réel. */
  direct: () => Map<string, boolean> | null;
};

const echap = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plier = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const JOUR = 24 * 3600 * 1000;

type Colonne = { cle: string; titre: string; valeur: (l: LigneCamera) => string };
const COLONNES: Colonne[] = [
  { cle: "nom", titre: "Caméra", valeur: (l) => l.nom },
  { cle: "etat", titre: "État à l'export", valeur: (l) => ({ "hors ligne": "0", autre: "1", "en ligne": "2", inconnu: "3" })[l.etat] },
  { cle: "switch", titre: "Switch · port", valeur: (l) => `${l.switch || "~"} ${l.port}` },
  { cle: "ip", titre: "IP", valeur: (l) => l.ip || "~" },
  { cle: "modele", titre: "Modèle", valeur: (l) => l.modele || "~" },
  { cle: "archiveur", titre: "Archiveur", valeur: (l) => l.archiveur || "~" },
  { cle: "debit", titre: "Débit", valeur: (l) => String(l.kbps ?? 0) },
];
const FILTRES: Record<string, [string, (l: LigneCamera) => boolean]> = {
  toutes: ["Toutes", () => true],
  hors: ["Hors ligne à l'export", (l) => l.etat === "hors ligne"],
  perdues: ["Hors ligne et pas vues sur le réseau", (l) => l.etat === "hors ligne" && !l.carte],
  reseau: ["Pas vues sur le réseau", (l) => !l.carte],
  genetec: ["Pas dans l'export vidéo", (l) => !l.genetec],
  controler: ["À contrôler", (l) => l.constats.length > 0],
};
/** Un filtre de la liste, ou un contrôle précis (« k:duree »). */
const filtreDe = (cle: string) => FILTRES[cle] ?? [REGLES[cle.slice(2) as TypeControle].titre, (l: LigneCamera) => l.constats.some((c) => `k:${c.type}` === cle)] as const;

/** À côté du débit : la résolution du flux principal et le nombre de flux (le détail est sur la fiche). */
function resumeFlux(l: LigneCamera): string {
  const r = [...l.flux].sort((a, b) => b.kbps - a.kbps).find((f) => f.resolution)?.resolution;
  const t = [r, l.flux.length > 1 && `${l.flux.length} flux`].filter(Boolean).join(" · ");
  return t ? ` <span class="c-note">${echap(t)}</span>` : "";
}

export function creerVueCameras(hote: HTMLElement, ctx: ContexteCameras) {
  let filtre = "toutes", chez = "", cherche = "", tri = "nom", sens = 1;
  hote.innerHTML = `<div class="c-tete"></div><div class="c-pannes"></div><div class="c-pannes c-controles"></div>
    <div class="c-filtres"><label class="chercher">${icone("loupe")}<span class="sr">Filtrer les caméras</span><input type="search" placeholder="Nom, IP, MAC, modèle…" /></label>
      <select data-c="filtre" aria-label="Caméras affichées"></select><select data-c="chez" aria-label="Switch ou archiveur"></select><span class="c-nombre" aria-live="polite"></span></div>
    <div class="c-table"></div>`;
  const zone = (c: string) => hote.querySelector<HTMLElement>(`.${c}`)!;
  const selFiltre = hote.querySelector<HTMLSelectElement>('[data-c="filtre"]')!, selChez = hote.querySelector<HTMLSelectElement>('[data-c="chez"]')!;

  const toutes = () => listerCameras(ctx.inv(), ctx.topologie().genetec, ctx.site());
  const compare = (a: LigneCamera, b: LigneCamera) => {
    const v = COLONNES.find((c) => c.cle === tri)!.valeur;
    return sens * v(a).localeCompare(v(b), "fr", { numeric: true }) || a.nom.localeCompare(b.nom, "fr", { numeric: true });
  };
  function visibles(l: LigneCamera[]) {
    const q = plier(cherche);
    return l.filter(filtreDe(filtre)[1]).filter((x) => !chez || chez === `s:${x.switch}` || chez === `a:${x.archiveur}`)
      .filter((x) => !q || plier(`${x.nom} ${x.ip} ${x.mac} ${x.modele} ${x.lieu}`).includes(q)).sort(compare);
  }

  /** L'état figé : à quelle date, et s'il commence à dater. */
  function tete(l: LigneCamera[]) {
    const date = l.reduce((m, x) => (x.date > m ? x.date : m), ""), ancien = date && Date.now() - Date.parse(date) > JOUR;
    zone("c-tete").innerHTML = `<div><h2>Caméras</h2><p>${date
      ? `État ${nomLogiciel(ctx.topologie().genetec)} figé ${dateEtat(date)}${ancien ? ` · <b class="c-ancien">plus de 24 h : refaire l'export avant une intervention</b>` : ""}`
      : "Aucun état : importez l'export Genetec ou Milestone pour savoir lesquelles étaient hors ligne."}</p></div>
      <button type="button" data-c="importer">${icone("importer")}Export Genetec ou Milestone</button>
      <button type="button" data-c="csv"${l.length ? "" : " disabled"}>${icone("tableau")}Liste (.csv)</button>`;
  }
  function pannes(l: LigneCamera[]) {
    const p = regrouperPannes(l), perdues = l.filter((x) => x.etat === "hors ligne" && !x.carte).length;
    const introuvables = perdues ? `<li><button type="button" data-chez="" title="Filtrer la liste sur ces caméras">Pas vues sur le réseau</button>
      <b>${perdues}</b><span>Débranchées, éteintes, ou sur un switch qui n'a pas été relevé.</span></li>` : "";
    zone("c-pannes").innerHTML = p.length || perdues ? `<h3>Hors ligne à l'export : où regarder d'abord</h3><ul>${p.map((x) => `<li>
      <button type="button" data-chez="${echap(`${x.type === "switch" ? "s" : "a"}:${x.ou}`)}" title="Filtrer la liste sur ces caméras">${echap(x.ou)}</button>
      <b>${x.hors.length} sur ${x.total}</b><span>${echap(conseilPanne(x))}</span></li>`).join("")}${introuvables}</ul>` : "";
  }
  /** Les caméras qui marchent, mais dont l'enregistrement ou les réglages sont à contrôler. */
  function controles(l: LigneCamera[]) {
    zone("c-controles").innerHTML = groupes(l).length ? `<h3>À contrôler : enregistrement et réglages</h3><ul>${groupes(l).map((g) => `<li>
      <button type="button" data-filtre="k:${g.type}" title="Filtrer la liste sur ces caméras">${g.titre}</button>
      <b class="k-${g.gravite}">${g.cameras.length}</b><span>${g.conseil}</span></li>`).join("")}</ul>` : "";
  }
  function filtres(l: LigneCamera[]) {
    const cles = [...Object.keys(FILTRES), ...groupes(l).map((g) => `k:${g.type}`)];
    if (!cles.includes(filtre)) filtre = "toutes";   // ce problème n'existe plus
    selFiltre.innerHTML = cles.map((k) => `<option value="${k}">${filtreDe(k)[0]} (${l.filter(filtreDe(k)[1]).length})</option>`).join("");
    selFiltre.value = filtre;
    const groupe = (titre: string, k: string, noms: string[]) => {
      const u = [...new Set(noms.filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
      return u.length ? `<optgroup label="${titre}">${u.map((n) => `<option value="${echap(`${k}:${n}`)}">${echap(n)}</option>`).join("")}</optgroup>` : "";
    };
    selChez.innerHTML = `<option value="">Tous les switchs et archiveurs</option>${groupe("Switchs", "s", l.map((x) => x.switch))}${groupe("Archiveurs", "a", l.map((x) => x.archiveur))}`;
    selChez.value = chez;
    if (selChez.selectedIndex < 0) { chez = ""; selChez.value = ""; }   // ce switch n'existe plus
  }
  function table(l: LigneCamera[]) {
    const v = visibles(l), direct = ctx.direct();
    const etat = (x: LigneCamera) => (!x.genetec ? `<span class="c-note">pas dans l'export</span>` : x.etat === "hors ligne" ? `<span class="c-hors">${LIBELLE_ETAT[x.etat]}</span>` : LIBELLE_ETAT[x.etat])
      + x.constats.map((c) => `<small class="c-constat k-${REGLES[c.type].gravite}">${echap(libelleConstat(c))}</small>`).join("");
    const port = (x: LigneCamera) => {
      const d = x.carte ? direct?.get(x.carte) : undefined;
      return d === undefined ? `<span class="c-note">non mesuré</span>` : `<span class="c-direct ${d ? "d-ok" : "d-coupe"}"><i></i>${d ? "Allumé" : "Coupé"}</span>`;
    };
    zone("c-nombre").textContent = pl(v.length, "caméra");
    zone("c-table").innerHTML = v.length ? `<table><thead><tr>${COLONNES.map((c) => `<th aria-sort="${c.cle !== tri ? "none" : sens > 0 ? "ascending" : "descending"}"><button type="button" data-tri="${c.cle}">${c.titre}</button></th>`).join("")}${direct ? "<th>Port en direct</th>" : ""}</tr></thead>
      <tbody>${v.map((x) => `<tr><td>${x.carte ? `<button type="button" class="c-lien" data-nom="${echap(x.carte)}" title="Voir sur le plan">${echap(x.nom)}</button>` : `${echap(x.nom)} <span class="c-note">pas vue sur le réseau</span>`}</td>
        <td>${etat(x)}</td><td>${x.switch ? `<button type="button" class="c-lien" data-nom="${echap(x.switch)}" title="Voir sur le plan">${echap(x.switch)}</button>${x.port ? ` <span class="m">${echap(x.port)}</span>` : ""}` : "—"}</td>
        <td class="m">${echap(x.ip) || "—"}</td><td>${echap(x.modele) || "—"}${x.firmware ? ` <span class="c-note">${echap(x.firmware)}</span>` : ""}</td><td>${echap(x.archiveur) || "—"}</td>
        <td title="${echap(x.flux.map(libelleFlux).join("\n"))}"><span class="m">${x.kbps ? mbps(x.kbps) : "—"}</span>${resumeFlux(x)}</td>${direct ? `<td>${port(x)}</td>` : ""}</tr>`).join("")}</tbody></table>`
      : `<p class="s-vide">${l.length ? "Aucune caméra avec ces filtres." : "Aucune caméra dans cette carte : importez les relevés des switchs, votre Excel, l'export Genetec ou Milestone."}</p>`;
  }
  function afficher() { const l = toutes(); tete(l); pannes(l); controles(l); filtres(l); table(l); }

  hote.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
    if (!b) return;
    if (b.dataset.nom) ctx.voir(b.dataset.nom);
    else if (b.dataset.tri) {
      sens = tri === b.dataset.tri ? -sens : 1; tri = b.dataset.tri; table(toutes());
      hote.querySelector<HTMLElement>(`[data-tri="${tri}"]`)?.focus();
    } else if (b.dataset.chez !== undefined) { chez = b.dataset.chez; filtre = chez ? "hors" : "perdues"; cherche = ""; hote.querySelector("input")!.value = ""; afficher(); }
    else if (b.dataset.filtre) { filtre = b.dataset.filtre; chez = ""; cherche = ""; hote.querySelector("input")!.value = ""; afficher(); }
    else if (b.dataset.c === "importer") ctx.importer();
    else if (b.dataset.c === "csv") telecharger(`cameras-${nomFichier(ctx.topologie().nom)}-${dateDuJour()}.csv`, camerasCsv(visibles(toutes())), "text/csv;charset=utf-8");
  });
  hote.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement | HTMLSelectElement;
    if (t === selFiltre) filtre = t.value; else if (t === selChez) chez = t.value; else cherche = t.value;
    table(toutes());
  });
  return { afficher };
}
