/**
 * La fenêtre « Suivi » : tous les sites d'un coup d'œil, ce qui a changé depuis
 * un relevé, où brancher une caméra de plus, et le matériel à remplacer.
 * Les calculs sont dans tableauBord.ts, historique.ts, places.ts et remplacement.ts.
 */
import { echap } from "../boites.ts";
import { dateEtat } from "../cameras.ts";
import { versCsv } from "../csv.ts";
import { analyserFlux } from "../flux.ts";
import { comparerGenetec } from "../genetec.ts";
import { comparer, dateLisible, type Changement, type Photo } from "../historique.ts";
import { chercherPlaces, NORMES_POE, type Place, type Verdict } from "../places.ts";
import { lieuDe } from "../positions.ts";
import type { Classeur, Topologie } from "../projets.ts";
import { aRemplacer, type ARemplacer } from "../remplacement.ts";
import type { Inventaire } from "../saisie.ts";
import { resumerSite, type ResumeSite } from "../tableauBord.ts";
import { icone } from "./icones.ts";
import { dateDuJour, nomFichier, pl, telecharger } from "./outils.ts";

export type ContexteSuivi = {
  classeur: () => Classeur;
  active: () => Topologie;
  inv: () => Inventaire;
  ouvrir: (id: string) => void;
  /** Montrer un équipement de la topologie affichée sur la carte. */
  voir: (nom: string) => void;
};

const ONGLETS = { sites: "Sites", changements: "Changements", places: "Où brancher", remplacer: "À remplacer" };
type Onglet = keyof typeof ONGLETS;
const GRAVITE: Record<Changement["gravite"], [string, string]> = { important: ["g-critique", "Important"], "a-verifier": ["g-importante", "À vérifier"], info: ["g-conseil", "Information"] };
const VERDICT: Record<Verdict, [string, string]> = { oui: ["g-ok", "Oui"], juste: ["g-importante", "Juste"], "a-verifier": ["g-conseil", "À vérifier"], non: ["g-critique", "Non"] };
const QUAND: Record<ARemplacer["quand"], string> = { Maintenant: "g-critique", "Dès que possible": "g-importante", "À prévoir": "g-conseil" };
/** Au-delà, le relevé ne reflète sans doute plus le site. */
const RELEVE_ANCIEN_JOURS = 180;

const pastille = ([classe, texte]: [string, string]) => `<span class="u-pastille ${classe}">${texte}</span>`;
const table = (entetes: string[], lignes: string[][], classe = "") => `<div class="u-cadre"><table class="s-table ${classe}"><thead><tr>${entetes.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead>
  <tbody>${lignes.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const nombre = (n: number | null, classe = "") => (n === null ? `<span class="s-vide">—</span>` : n ? `<b class="${classe}">${n}</b>` : "0");
const textePorts = (p: Place) => p.ports.map((x) => x.port + (x.desactive ? " (désactivé)" : "")).join(", ");
const textePoe = (p: Place) => (p.poe ? `${Math.max(0, Math.round(p.poe.budget - p.poe.utilise))} W libres sur ${Math.round(p.poe.budget)} W` : "");

export function creerSuivi(ctx: ContexteSuivi) {
  let fenetre: HTMLDialogElement | null = null, onglet: Onglet = "sites";
  let dates: [number, number] | null = null;   // photos comparées ; null : les deux dernières
  const besoin = { nombre: 1, watts: NORMES_POE[0].watts, lieu: "" };
  let tousLesSites = true, redessine = false;

  const lien = (nom: string, site = ctx.active().id) => (ctx.classeur().topologies.find((t) => t.id === site) && (site !== ctx.active().id || ctx.inv().equipements.some((e) => e.nom === nom))
    ? `<button type="button" class="c-lien" data-voir="${echap(nom)}" data-site="${site}" title="Voir sur la carte">${echap(nom)}</button>` : `<b>${echap(nom)}</b>`);
  const boutonCsv = `<span class="ressort"></span><button type="button" data-u="csv">${icone("tableau")}Liste pour Excel (.csv)</button>`;

  /* ---------------- sites ---------------- */
  const sites = () => ctx.classeur().topologies.map((t) => resumerSite(t)).sort((a, b) => b.critiques - a.critiques || (b.hors ?? 0) - (a.hors ?? 0) || b.aFaire - a.aFaire || a.nom.localeCompare(b.nom, "fr", { numeric: true }));
  function vueSites(): string {
    const l = sites(), total = (f: (s: ResumeSite) => number) => l.reduce((n, s) => n + f(s), 0);
    const hors = total((s) => s.hors ?? 0), crit = total((s) => s.critiques);
    return `<div class="c-filtres"><span><b>${pl(l.length, "site")}</b> · ${pl(total((s) => s.switchs), "switch")} · ${pl(total((s) => s.cameras), "caméra")}${hors ? ` · <b class="k-critique">${hors} hors ligne à l'export</b>` : ""}${crit ? ` · <b class="k-critique">${pl(crit, "point")} critique${crit > 1 ? "s" : ""}</b>` : ""}</span>${boutonCsv}</div>
      ${table(["Site", "Dernier relevé", "Switchs", "Caméras", "Hors ligne", "Serveurs et PC", "Critiques", "À corriger", "Changements", "À remplacer"], l.map((s) => [
        `<button type="button" class="c-lien" data-ouvrir="${s.id}" title="Ouvrir ce site">${echap(s.nom)}</button>${s.vide ? `<small class="s-vide"> carte vide</small>` : ""}`,
        s.releve ? `${dateLisible(s.releve).split(" ")[0]}<br><small class="${s.age! > RELEVE_ANCIEN_JOURS ? "k-critique" : "s-vide"}">${s.age ? `il y a ${pl(s.age, "jour")}` : "aujourd'hui"}</small>` : `<span class="s-vide">—</span>`,
        nombre(s.switchs), nombre(s.cameras),
        s.hors === null ? nombre(null) : `${nombre(s.hors, "k-critique")}<br><small class="s-vide">${dateEtat(s.dateVideo).split(" à ")[0]}</small>`,
        nombre(s.machines), nombre(s.critiques, "k-critique"), nombre(s.aFaire),
        s.changements ? `<button type="button" class="c-lien" data-ouvrir="${s.id}" data-vers="changements">${s.changements}</button>` : nombre(s.changements),
        s.remplacer ? `<button type="button" class="c-lien" data-ouvrir="${s.id}" data-vers="remplacer">${s.remplacer}</button>` : nombre(s.remplacer),
      ]))}
      <p class="s-note">Une ligne par topologie, la plus urgente en haut. « Hors ligne » est l'état à la date de l'export vidéo, pas en direct. « Critiques » et « À corriger » viennent des préconisations. Un tiret : la donnée n'a pas été importée.</p>`;
  }

  /* ---------------- changements ---------------- */
  function photos(): { h: Photo[]; a: number; b: number } {
    const h = ctx.active().historique ?? [];
    const [a, b] = dates && dates[1] < h.length ? dates : [h.length - 2, h.length - 1];
    return { h, a, b };
  }
  function vueChangements(): string {
    const { h, a, b } = photos();
    if (h.length < 2) {
      return `<p class="s-vide">${h.length ? `Un seul état gardé pour « ${echap(ctx.active().nom)} » : ${dateLisible(h[0].date)}.` : `Aucun état gardé pour « ${echap(ctx.active().nom)} ».`}</p>
        <p class="s-note">À chaque import d'un relevé des switchs ou d'un inventaire des PC, l'outil garde l'état du site. Au deuxième, il dit ici ce qui a changé : caméra disparue ou changée de port, VLAN modifié, câble en moins, disque ou barrette en moins…</p>`;
    }
    const c = comparer(h[a], h[b]), choix = (id: string, i: number, nom: string) => `<label>${nom} <select id="${id}">${h.map((p, k) => `<option value="${k}"${k === i ? " selected" : ""}>${dateLisible(p.date)}</option>`).join("")}</select></label>`;
    const n = (g: Changement["gravite"]) => c.changements.filter((x) => x.gravite === g).length;
    return `<div class="c-filtres">${choix("u-avant", a, "Entre le")}${choix("u-apres", b, "et le")}${c.changements.length ? boutonCsv : ""}</div>
      ${c.nonCompares.length ? `<div class="s-alerte"><b>Comparaison incomplète.</b> ${c.nonCompares.map(echap).join(" ")}</div>` : ""}
      ${!h[a].reseau || !h[b].reseau ? `<div class="s-alerte">Pas de relevé des switchs à l'une des deux dates : seuls les serveurs et PC sont comparés.</div>` : ""}
      ${c.changements.length ? `<p><b>${pl(c.changements.length, "changement")}</b> : ${n("important")} important${n("important") > 1 ? "s" : ""}, ${n("a-verifier")} à vérifier, ${pl(n("info"), "information")}.</p>
      ${table(["", "Changement", "Équipement", "Avant", "Après", "Quoi faire"], c.changements.map((x) => [pastille(GRAVITE[x.gravite]), echap(x.quoi), lien(x.nom), echap(x.avant) || "—", echap(x.apres) || "—", echap(x.conseil)]))}`
        : `<p><b>Aucun changement</b> entre ces deux dates.</p>`}
      <p class="s-note">« Plus vu » veut dire que le switch ne voit plus l'équipement : éteint, débranché ou en panne. Un équipement en veille au moment du relevé peut y figurer. Les 5 états gardés sont le premier et les plus récents.</p>`;
  }

  /* ---------------- où brancher ---------------- */
  const places = () => { const inv = ctx.inv(); return chercherPlaces(inv, { ...besoin, lieu: besoin.lieu || undefined }, analyserFlux(inv, comparerGenetec(inv, ctx.active().genetec)), ctx.active().historique); };
  function vuePlaces(): string {
    const lieux = [...new Set(ctx.inv().equipements.filter((e) => e.genre === "switch").map(lieuDe))].sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
    if (!lieux.includes(besoin.lieu)) besoin.lieu = "";
    if (!lieux.length) return `<p class="s-vide">Aucun switch dans « ${echap(ctx.active().nom)} » dont vous avez la main. Importez un relevé des switchs ; pour un switch géré par le client, c'est à lui de donner un port.</p>`;
    const l = places();
    return `<div class="c-filtres"><label>Caméras à ajouter <input id="u-nombre" type="number" min="1" max="48" value="${besoin.nombre}"></label>
        <label>Type <select id="u-watts">${NORMES_POE.map((n) => `<option value="${n.watts}"${n.watts === besoin.watts ? " selected" : ""}>${n.nom}</option>`).join("")}</select></label>
        <label>Bâtiment <select id="u-lieu"><option value="">Tous</option>${lieux.map((x) => `<option${x === besoin.lieu ? " selected" : ""}>${echap(x)}</option>`).join("")}</select></label>${boutonCsv}</div>
      ${table(["Possible ?", "Switch", "Bâtiment", "Port à utiliser", "PoE", "VLAN", "IP proposée", "Remarque"], l.map((p) => [
        pastille(VERDICT[p.verdict]), lien(p.sw), echap(p.lieu), p.verdict === "non" || p.libres === null ? "—" : `<b>${echap(textePorts(p)) || "—"}</b><br><small class="s-vide">${pl(p.libres, "port libre", "ports libres")}</small>`,
        textePoe(p) || `<span class="s-vide">non relevé</span>`, echap(p.vlan) || "—", p.verdict === "non" ? "—" : echap(p.ips.join(", ")) || "—", echap(p.raisons.join(" ; "))]))}
      <p class="s-note"><b>Avant de brancher</b> : l'IP est libre d'après la carte seulement, faites un ping pour le confirmer. Vérifiez aussi que le port n'est pas réservé, et que le câble fait moins de 100 m. « Juste » : plus de 80 % du PoE serait utilisé, ou le câble vers le reste du réseau est déjà chargé.</p>`;
  }

  /* ---------------- à remplacer ---------------- */
  const concernees = () => (tousLesSites ? ctx.classeur().topologies : [ctx.active()]);
  const remplacements = () => concernees().flatMap((t) => aRemplacer(t.systemes, t.nom).map((r) => ({ ...r, id: t.id })))
    .sort((a, b) => Object.keys(QUAND).indexOf(a.quand) - Object.keys(QUAND).indexOf(b.quand));
  function vueRemplacer(): string {
    const l = remplacements(), machines = concernees().reduce((n, t) => n + (t.systemes?.length ?? 0), 0);
    const compte = (["Disque", "Windows", "Machine", "Écran"] as const).map((q) => [q, l.filter((x) => x.quoi === q).length] as const).filter(([, n]) => n);
    return `<div class="c-filtres"><label>Sites <select id="u-sites"><option value="tous">Tous les sites</option><option value="un"${tousLesSites ? "" : " selected"}>${echap(ctx.active().nom)}</option></select></label>
        <span>${pl(machines, "machine inventoriée", "machines inventoriées")}${compte.length ? ` · ${compte.map(([q, n]) => `${q} : <b>${n}</b>`).join(" · ")}` : ""}</span>${l.length ? boutonCsv : ""}</div>
      ${l.length ? table(["Quand", "Site", "Machine", "Quoi", "Modèle", "Pourquoi", "Conseil"], l.map((r) => [pastille([QUAND[r.quand], r.quand]), echap(r.site), lien(r.machine, r.id), r.quoi, echap(r.modele), echap(r.raison), echap(r.conseil)]))
        : `<p class="s-vide">${machines ? "Rien à remplacer d'après l'inventaire." : "Aucun serveur ni PC inventorié : lancez « Inventaire du PC.bat », puis importez ses fichiers."}</p>`}
      <p class="s-note">D'après l'inventaire des serveurs et PC : disques fatigués, usés ou anciens, Windows en fin de suivi, machines de 7 ans et plus (âge approché, d'après le BIOS), écrans de 8 ans et plus. Les switchs et les caméras n'y sont pas : l'outil ne connaît pas leurs dates de fin de vente.</p>`;
  }

  /* ---------------- CSV ---------------- */
  function csv() {
    const n = (v: number | null) => (v === null ? "" : String(v));
    const { h, a, b } = photos();
    const [nom, lignes]: [string, string[][]] = {
      sites: () => ["sites", [["Site", "Dernier relevé", "Switchs", "Caméras", "Hors ligne à l'export", "Date de l'export", "Serveurs et PC", "Points critiques", "À corriger", "Changements", "À remplacer"],
        ...sites().map((s) => [s.nom, dateLisible(s.releve), n(s.switchs), n(s.cameras), n(s.hors), s.dateVideo ? dateEtat(s.dateVideo).slice(3) : "", n(s.machines), n(s.critiques), n(s.aFaire), n(s.changements), n(s.remplacer)])]] as [string, string[][]],
      changements: () => [`changements-${nomFichier(ctx.active().nom)}`, [["Gravité", "Changement", "Équipement", `Avant (${dateLisible(h[a].date)})`, `Après (${dateLisible(h[b].date)})`, "Quoi faire"],
        ...comparer(h[a], h[b]).changements.map((x) => [GRAVITE[x.gravite][1], x.quoi, x.nom, x.avant, x.apres, x.conseil])]] as [string, string[][]],
      places: () => [`ou-brancher-${nomFichier(ctx.active().nom)}`, [["Possible", "Switch", "Bâtiment", "Port à utiliser", "Ports libres", "PoE", "VLAN", "IP proposée", "Remarque"],
        ...places().map((p) => [VERDICT[p.verdict][1], p.sw, p.lieu, textePorts(p), n(p.libres), textePoe(p), p.vlan, p.ips.join(", "), p.raisons.join(" ; ")])]] as [string, string[][]],
      remplacer: () => ["a-remplacer", [["Quand", "Site", "Machine", "Quoi", "Modèle", "Pourquoi", "Conseil"], ...remplacements().map((r) => [r.quand, r.site, r.machine, r.quoi, r.modele, r.raison, r.conseil])]] as [string, string[][]],
    }[onglet]();
    telecharger(`${nom}-${dateDuJour()}.csv`, versCsv(lignes), "text/csv;charset=utf-8");
  }

  /* ---------------- fenêtre ---------------- */
  const VUES: Record<Onglet, () => string> = { sites: vueSites, changements: vueChangements, places: vuePlaces, remplacer: vueRemplacer };
  function remplir() {
    const corps = fenetre!.querySelector<HTMLElement>(".rapport-corps")!, actif = document.activeElement?.id;
    const duSite = onglet === "changements" || onglet === "places";
    redessine = true;   // retirer un champ en cours de saisie envoie un « change » : à ignorer
    corps.innerHTML = `<div class="suivi"><h2>Suivi${duSite ? ` · ${echap(ctx.active().nom)}` : ""}</h2>
      <div class="onglets" role="tablist" aria-label="Suivi">${(Object.keys(ONGLETS) as Onglet[]).map((o) => `<button type="button" role="tab" data-onglet="${o}" aria-selected="${o === onglet}">${ONGLETS[o]}</button>`).join("")}</div>
      <div role="tabpanel" aria-label="${ONGLETS[onglet]}">${VUES[onglet]()}</div></div>`;
    redessine = false;
    if (actif?.startsWith("u-")) document.getElementById(actif)?.focus();
  }
  function changerFiltre(cible: HTMLInputElement | HTMLSelectElement) {
    const v = cible.value, { a, b } = photos();
    if (cible.id === "u-avant") dates = Number(v) < b ? [Number(v), b] : [b, Number(v)];
    if (cible.id === "u-apres") dates = Number(v) > a ? [a, Number(v)] : [Number(v), a];
    if (dates && dates[0] === dates[1]) dates = null;
    if (cible.id === "u-nombre") besoin.nombre = Math.min(48, Math.max(1, Math.round(Number(v)) || 1));
    if (cible.id === "u-watts") besoin.watts = Number(v);
    if (cible.id === "u-lieu") besoin.lieu = v;
    if (cible.id === "u-sites") tousLesSites = v === "tous";
    remplir();
  }
  function creerFenetre(): HTMLDialogElement {
    const f = document.createElement("dialog");
    f.className = "colonnes rapport";
    f.setAttribute("aria-label", "Suivi des sites");
    f.innerHTML = `<form method="dialog"><div class="rapport-corps"></div><div class="boutons-col"><button value="ok" type="submit" class="primaire">Fermer</button></div></form>`;
    f.addEventListener("change", (e) => { if (!redessine) changerFiltre(e.target as HTMLInputElement); });
    // Entrée dans le nombre de caméras : recalculer, pas fermer la fenêtre.
    f.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.target as HTMLElement).id === "u-nombre") { e.preventDefault(); changerFiltre(e.target as HTMLInputElement); } });
    f.addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      if (t === f) { f.close(); return; }   // clic à côté : on ferme
      const d = t.closest<HTMLElement>("[data-onglet], [data-ouvrir], [data-voir], [data-u]")?.dataset;
      if (!d) return;
      if (d.onglet) { onglet = d.onglet as Onglet; remplir(); }
      if (d.u === "csv") csv();
      const site = d.ouvrir ?? d.site;
      if (site && site !== ctx.active().id) { dates = null; ctx.ouvrir(site); }
      if (d.vers) { onglet = d.vers as Onglet; if (onglet === "remplacer") tousLesSites = false; remplir(); }
      else if (d.ouvrir) f.close();
      if (d.voir) { f.close(); ctx.voir(d.voir); }
    });
    document.body.append(f);
    return f;
  }
  return {
    ouvrir() {
      fenetre ??= creerFenetre();
      dates = null;
      remplir();
      fenetre.showModal();
    },
  };
}
