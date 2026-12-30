/**
 * Le plan 2D, en SVG.
 *
 * Les switchs, passerelles et pare-feu sont dessinés en façade, comme on les
 * voit dans la baie : oreilles de fixation, ports RJ45 par paires, cages SFP,
 * voyants. Chaque câble part du port écrit dans la saisie et suit un trajet à
 * angle droit (trajets.ts). Les autres équipements (caméras, postes…) sont des
 * cartes avec leur image, leur nom et leur IP.
 *
 * Molette : zoom. Glisser : déplacement. Clic : fiche. Survol d'un port :
 * ce qui y est branché.
 */
import { APPARENCE, COULEUR_MEDIA } from "./apparence.ts";
import { NOM_OUTIL } from "./version.ts";
import { CARTE_H, CARTE_W, type Disposition, type Point } from "./disposition.ts";
import type { Coupure } from "./coupure.ts";
import { cheminPasserelle, FH, PH, PW, type Facade, type Port } from "./facade.ts";
import { imagePetite, materielDe } from "./materiel.ts";
import { chezLeClient, type Equipement, type Inventaire, type Liaison } from "./saisie.ts";
import { cleLien } from "./trafic.ts";
import { creerTrajets, ligneBrisee, type Boite, type Trajet } from "./trajets.ts";

const NS = "http://www.w3.org/2000/svg";

type Rappels = {
  choisir: (nom: string | null) => void;
  lien?: (l: Liaison) => void;
};
export type Plan2D = {
  afficher: (inv: Inventaire, d: Disposition, site: string | null) => void;
  selectionner: (nom: string | null, centrer?: boolean) => void;
  cadrer: (immediat?: boolean) => void;
  /** Zoom autour du centre : 2 = deux fois plus près. */
  zoomer: (facteur: number) => void;
  /** Le plan en SVG autonome ; « clair » : fond blanc pour l'impression et les documents. */
  exporter: (clair?: boolean, signature?: string, logo?: string) => string;
  /** Trafic en temps réel (relais) : par câble (cleLien), son allure et son débit ; null pour l'effacer. */
  trafic: (t: Map<string, TraficLien> | null) => void;
  /** Repère posé sur des équipements (état des caméras) : figé à l'export Genetec, ou en direct. */
  reperes: (r: Map<string, Repere>) => void;
  /** « Si je débranche ça ? » : ce qui est coupé et ce qui tombe avec ; null pour revenir au plan normal. */
  coupure: (c: Coupure | null) => void;
  /** Estompe ce qui n'est pas demandé : un type d'équipement, ou les caméras hors ligne. */
  filtrer: (f: FiltrePlan) => void;
};
export type FiltrePlan = "" | "switch" | "camera" | "hors";
export type Repere = { classe: "r-fige" | "r-ok" | "r-coupe"; titre: string };
/** L'allure d'un câble en temps réel : classes CSS (charge, sens), étiquette et infobulle. */
export type TraficLien = { classes: string[]; texte?: string; titre: string };

function el<K extends keyof SVGElementTagNameMap>(nom: K, attrs: Record<string, string | number> = {}, parent?: Element) {
  const e = document.createElementNS(NS, nom);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}
const texte = (parent: Element, t: string, attrs: Record<string, string | number>) => {
  const e = el("text", attrs, parent);
  e.textContent = t;
  return e;
};
const court = (s: string, n = 18) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Ce que le câble dit de lui-même au survol. */
const decrireLien = (l: Liaison) =>
  `${l.a}${l.portA ? `:${l.portA}` : ""} ↔ ${l.b}${l.portB ? `:${l.portB}` : ""}` +
  (l.mode ? ` · ${l.mode}` : "") + (l.vlans ? ` · VLAN ${l.vlans}` : "") + (l.libelle ? ` · ${l.libelle}` : "");

/** Couleurs du plan sur fond sombre ; leur version claire est dans CLAIR. */
const C = {
  fond: "#0b1a24", site: "#0e212c", lieu: "#132b38", carte: "#1a3543", bord: "#2f4b5a",
  encre: "#eaf1f4", sourd: "#9db1bd", accent: "#70bc95",
};

/** Dégradés et ombre partagés par le plan et par les textures 3D. */
const DEFS = `
    <linearGradient id="g-chassis" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a4350"/><stop offset="0.08" stop-color="#2b323c"/>
      <stop offset="0.92" stop-color="#1d232b"/><stop offset="1" stop-color="#14181e"/>
    </linearGradient>
    <linearGradient id="g-oreille" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#4a5361"/><stop offset="1" stop-color="#2c333d"/>
    </linearGradient>
    <linearGradient id="g-sfp" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9aa5b1"/><stop offset="1" stop-color="#5d6773"/>
    </linearGradient>
    <filter id="g-ombre" x="-10%" y="-20%" width="120%" height="160%">
      <feDropShadow dx="0" dy="0.18" stdDeviation="0.18" flood-color="#000" flood-opacity="0.55"/>
    </filter>`;

/* ---------------- façade ---------------- */

function dessinerFacade(g: SVGGElement, e: Equipement, f: Facade, inv: Inventaire) {
  const a = APPARENCE[e.genre];
  const x0 = -f.w / 2, y0 = -FH / 2;
  const corps = el("g", { filter: "url(#g-ombre)" }, g);
  // Oreilles de fixation en baie, avec leurs vis.
  [x0 - 0.42, x0 + f.w].forEach((ox) => {
    el("rect", { x: ox, y: y0 + 0.08, width: 0.42, height: FH - 0.16, rx: 0.06, fill: "url(#g-oreille)", stroke: "#1a1f26", "stroke-width": 0.03 }, corps);
    [0.42, FH - 0.42].forEach((oy) => el("circle", { cx: ox + 0.21, cy: y0 + oy, r: 0.09, fill: "#14181e", stroke: "#5b6573", "stroke-width": 0.025 }, corps));
  });
  el("rect", { class: "corps", x: x0, y: y0, width: f.w, height: FH, rx: 0.1, fill: "url(#g-chassis)", stroke: "#465060", "stroke-width": 0.04 }, corps);
  // Liseré de couleur du type et zone d'étiquette.
  el("rect", { x: x0 + 0.12, y: y0 + 0.16, width: 0.07, height: FH - 0.32, rx: 0.03, fill: a.couleur }, g);
  const modele = e.infos[0] ?? (e.genre === "switch" ? "Switch" : e.genre === "parefeu" ? "Pare-feu" : "Passerelle");
  texte(g, court(modele.toUpperCase(), 22), { x: x0 + 0.34, y: y0 + 0.46, "font-size": 0.21, fill: "#8B98A8", "font-weight": 700, "letter-spacing": 0.02 });
  texte(g, court(e.nom, 13), { x: x0 + 0.34, y: y0 + 0.98, "font-size": 0.42, fill: "#F5F7FA", "font-weight": 800 });
  texte(g, e.ip ?? (chezLeClient(e) ? "géré par le client" : "sans IP"), { x: x0 + 0.34, y: y0 + 1.38, "font-size": 0.27, fill: e.ip ? "#B9C3CF" : "#6B7A8C",
    "font-family": "ui-monospace, monospace" });
  // Voyants d'état.
  [0, 1].forEach((k) => el("circle", { cx: x0 + 0.4 + k * 0.2, cy: y0 + 1.7, r: 0.055, fill: "#3DDC97" }, g));
  // IP de la passerelle par défaut, sous l'IP de l'équipement.
  if (e.passerelleIp)
    texte(g, `GW ${e.passerelleIp}`, { x: x0 + 0.75, y: y0 + 1.75, "font-size": 0.17, fill: "#9FB3C8", "font-family": "ui-monospace, monospace" });

  const parNom = new Map(inv.equipements.map((x) => [x.nom, x]));
  const brancheDe = new Map<Port, ReturnType<Facade["branches"]["get"]>>();
  f.branches.forEach((b, id) => { const p = f.parId.get(id); if (p) brancheDe.set(p, b); });

  f.ports.forEach((p) => {
    const br = brancheDe.get(p);
    const px = x0 + p.x, py = y0 + p.y;
    const gp = el("g", { class: "port", "data-port": p.id, ...(br ? { "data-vers": br.vers } : {}) }, g);
    const trunk = br?.liaison.mode === "trunk";
    // Fiche branchée : couleur du support pour un trunk (fibre orange, cuivre
    // bleu), sinon couleur de ce qui est au bout (caméra, poste…).
    const couleur = br ? (trunk ? COULEUR_MEDIA[br.liaison.media ?? "inconnu"] : APPARENCE[parNom.get(br.vers)?.genre ?? "autre"].couleur) : "";
    if (p.type === "sfp") {
      el("rect", { x: px - (PW + 0.1) / 2, y: py - PH / 2 - 0.02, width: PW + 0.1, height: PH + 0.04, rx: 0.03, fill: "url(#g-sfp)" }, gp);
      el("rect", { x: px - PW / 2 + 0.02, y: py - PH / 2 + 0.07, width: PW - 0.04, height: PH - 0.14, fill: br ? couleur : "#0b0e12" }, gp);
      if (br) el("rect", { x: px - 0.12, y: py - 0.05, width: 0.24, height: 0.1, fill: "#0b0e12", opacity: 0.6 }, gp);
    } else {
      const wan = p.type === "wan";
      el("rect", { x: px - PW / 2, y: py - PH / 2, width: PW, height: PH, rx: 0.03, fill: "#07090c",
        stroke: wan ? "#FF9F43" : "#5a6472", "stroke-width": 0.035 }, gp);
      // Encoche du loquet : en bas pour la rangée du haut, en haut pour celle du bas.
      const ny = p.haut ? py + PH / 2 - 0.1 : py - PH / 2;
      el("rect", { x: px - 0.09, y: ny, width: 0.18, height: 0.1, fill: "#1d232b" }, gp);
      // La fiche branchée : un capuchon de la couleur de ce qui est au bout.
      if (br) el("rect", { x: px - PW / 2 + 0.06, y: py - PH / 2 + 0.06, width: PW - 0.12, height: PH - 0.12, rx: 0.03, fill: couleur }, gp);
    }
    // Voyant de lien au-dessus (rangée haute) ou en dessous (rangée basse).
    const ly = p.haut ? py - PH / 2 - 0.1 : py + PH / 2 + 0.1;
    el("rect", { x: px - 0.07, y: ly - 0.035, width: 0.14, height: 0.07, fill: br ? (trunk ? "#FFD166" : "#3DDC97") : "#2a313b" }, gp);
    // Numéro du port : au-dessus de la rangée haute, en dessous de la basse.
    const ty = p.haut ? py - PH / 2 - 0.2 : py + PH / 2 + 0.33;
    texte(gp, court(p.id.replace(/^(Gi|Fa|Te)\d+\/\d+\//i, ""), 5), { x: px, y: ty, "text-anchor": "middle", "font-size": 0.15,
      fill: br ? "#F5F7FA" : "#6B7A8C", "font-weight": br ? 700 : 400, "font-family": "ui-monospace, monospace" });
    el("title", {}, gp).textContent = br
      ? `Port ${p.id} → ${br.vers}${br.portVers ? `:${br.portVers}` : ""}${br.liaison.mode ? ` · ${br.liaison.mode}` : ""}${br.liaison.vlans ? ` · VLAN ${br.liaison.vlans}` : ""}`
      : `Port ${p.id} · libre`;
  });
}

/* ---------------- carte simple ---------------- */

function dessinerCarte(g: SVGGElement, e: Equipement) {
  const x0 = -CARTE_W / 2, y0 = -CARTE_H / 2;
  el("rect", { class: "corps", x: x0, y: y0, width: CARTE_W, height: CARTE_H, rx: 0.2, fill: C.carte, stroke: C.bord, "stroke-width": 0.05 }, g);
  el("use", { href: `#g-img-${materielDe(e)}`, x: -1.35, y: y0 + 0.12 }, g);
  const nom = court(e.nom, 22);
  texte(g, nom, { x: 0, y: y0 + 2.28, "text-anchor": "middle", "font-size": Math.min(0.4, (CARTE_W - 0.3) / (nom.length * 0.62)), "font-weight": 700, fill: C.encre });
  if (e.ip) texte(g, e.ip.split("/")[0], { x: 0, y: y0 + 2.68, "text-anchor": "middle", "font-size": 0.27, fill: C.sourd });
}

/**
 * Une façade seule, en SVG autonome : la 3D la dessine sur un canvas et la
 * plaque sur l'avant du switch monté en baie. Même dessin qu'en 2D.
 */
export function svgFacade(e: Equipement, f: Facade, inv: Inventaire, largeurPx = 2048): string {
  const svg = el("svg", { xmlns: NS, viewBox: `${-f.w / 2} ${-FH / 2} ${f.w} ${FH}`,
    width: largeurPx, height: Math.round((largeurPx * FH) / f.w), "font-family": "Inter, Segoe UI, Arial, sans-serif" });
  el("defs", {}, svg).innerHTML = DEFS;
  const g = el("g", {}, svg) as SVGGElement;
  dessinerFacade(g, e, f, inv);
  return new XMLSerializer().serializeToString(svg);
}

/**
 * Version claire (apparence claire, impression) : fonds blancs, textes
 * sombres. Les façades gardent leur aspect : on reconnaît le matériel.
 */
const CLAIR: Record<string, string> = {
  [C.fond]: "#eef2f4", [C.site]: "#f8fafb", [C.lieu]: "#ffffff", [C.carte]: "#f3f6f8", [C.bord]: "#cbd6dc",
  [C.encre]: "#0b2536", [C.sourd]: "#56697a", [C.accent]: "#1b7a50",
};
function eclaircir(svg: Element) {
  svg.querySelectorAll<SVGElement>("*").forEach((n) => {
    if (n.closest(".facade")) return;
    for (const a of ["fill", "stroke"]) { const v = CLAIR[n.getAttribute(a) ?? ""]; if (v) n.setAttribute(a, v); }
  });
}

export function creerPlan2D(hote: HTMLElement, cb: Rappels): Plan2D {
  const svg = el("svg", { xmlns: NS });
  hote.appendChild(svg);
  const defs = el("defs", {}, svg);
  defs.innerHTML = DEFS;
  el("rect", { class: "fond-plan", fill: C.fond, x: -1e5, y: -1e5, width: 2e5, height: 2e5 }, svg);
  const monde = el("g", {}, svg);

  let vb = { x: 0, y: 0, w: 10, h: 10 };
  let bornes = { x: 0, y: 0, w: 10, h: 10 };
  const noeuds = new Map<string, SVGGElement>();
  const liensDe = new Map<string, SVGElement[]>();
  // Temps réel : les traits de chaque câble, le milieu où écrire son débit, et le dernier état reçu.
  const traitsDe = new Map<string, SVGElement[]>();
  const milieuDe = new Map<string, Point>();
  let reperes = new Map<string, Repere>();
  let coupe: Coupure | null = null;
  let traficCourant: Map<string, TraficLien> | null = null;
  let gTrafic: SVGGElement | null = null;
  let choisi: string | null = null;
  let pos = new Map<string, Point>();
  let invCourant: Inventaire | null = null;
  let cadresAffiches: Disposition["cadres"] = [];

  // Mini-carte : hors du SVG du plan, elle ne part jamais dans les exports.
  hote.insertAdjacentHTML("beforeend", `<svg class="minicarte" xmlns="${NS}" aria-label="Mini-carte : cliquer pour s'y rendre"><g class="mc-cadres"></g><rect class="mc-vue"/></svg>`);
  const mini = hote.querySelector<SVGSVGElement>(".minicarte")!;
  const miniCadres = mini.querySelector<SVGGElement>(".mc-cadres")!;
  const miniVue = mini.querySelector<SVGRectElement>(".mc-vue")!;

  /**
   * Zoom intelligent : quand les ports deviennent trop petits pour être lus,
   * on passe en « résumé » — une carte lisible par site et par lieu, le
   * détail estompé dessous. En zoomant, le détail revient.
   */
  const SEUIL_RESUME = 8; // pixels par unité du plan
  const appliquer = () => {
    svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    const pxParUnite = (svg.clientWidth || 1) / vb.w;
    svg.classList.toggle("resume", pxParUnite < SEUIL_RESUME);
    miniVue.setAttribute("x", String(vb.x)); miniVue.setAttribute("y", String(vb.y));
    miniVue.setAttribute("width", String(vb.w)); miniVue.setAttribute("height", String(vb.h));
    // Mini-carte : utile seulement quand une partie de la carte est hors de l'écran.
    const tout = vb.x <= bornes.x + 0.5 && vb.y <= bornes.y + 0.5 && vb.x + vb.w >= bornes.x + bornes.w - 0.5 && vb.y + vb.h >= bornes.y + bornes.h - 0.5;
    mini.classList.toggle("inutile", tout);
  };

  let anim = 0;
  /** La vue montre-t-elle tout ? Elle se recadre alors quand la place change ; sinon le zoom choisi est gardé. */
  let entiere = true;
  /** Déplacement doux vers un cadre (x, y, w, h) ajusté au rapport de l'écran. */
  function allerA(cible: { x: number; y: number; w: number; h: number }, immediat = false) {
    const r = hote.getBoundingClientRect();
    const ar = (r.width || 1) / (r.height || 1);
    let { x, y, w, h } = cible;
    entiere = false;
    if (w / h < ar) { const nw = h * ar; x -= (nw - w) / 2; w = nw; } else { const nh = w / ar; y -= (nh - h) / 2; h = nh; }
    cancelAnimationFrame(anim);
    if (immediat) { vb = { x, y, w, h }; appliquer(); return; }
    const depart = { ...vb }, t0 = performance.now();
    const pas = () => {
      const t = Math.min(1, (performance.now() - t0) / 420);
      const k = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      vb = { x: depart.x + (x - depart.x) * k, y: depart.y + (y - depart.y) * k, w: depart.w + (w - depart.w) * k, h: depart.h + (h - depart.h) * k };
      appliquer();
      if (t < 1) anim = requestAnimationFrame(pas);
    };
    anim = requestAnimationFrame(pas);
  }
  /** L'équipement et ce à quoi il est branché, au milieu de la vue. */
  let centre: string | null = null;
  function centrerSur(nom: string) {
    const p = pos.get(nom), saut = invCourant && cheminPasserelle(nom, invCourant)?.sauts[0], q = (saut && pos.get(saut)) || p;
    if (!p || !q) return;
    const w = Math.max(30, Math.abs(p.x - q.x) + 22), h = Math.abs(p.y - q.y) + 9;
    allerA({ x: (p.x + q.x - w) / 2, y: (p.y + q.y - h) / 2, w, h });
  }
  function cadrer(immediat = true) {
    // Le plan tient entre les filtres (en haut) et la légende (en bas).
    const r = hote.getBoundingClientRect(), haut = 66, bas = 66;
    if (r.width < 200 || r.height < 260) return;
    const s = Math.min((r.width - 40) / bornes.w, (r.height - haut - bas) / bornes.h), w = r.width / s, h = r.height / s;
    allerA({ x: bornes.x + bornes.w / 2 - w / 2, y: bornes.y + bornes.h / 2 - (haut + (r.height - haut - bas) / 2) / s, w, h }, immediat);
    entiere = true;
  }

  /* ---------------- câbles ---------------- */
  /**
   * Point d'attache d'une extrémité. Sur une façade : le port lui-même, puis
   * une sortie par le bord ; un port de la rangée du haut qui sort par le bas
   * (ou l'inverse) se décale pour ne pas recouvrir le câble du port voisin de
   * la même colonne. Sur une carte : le bord, décalé de `dx` quand plusieurs
   * câbles arrivent sur la même carte (sinon ils se rejoignent en un point).
   */
  function attache(nom: string, port: string | undefined, versLeBas: boolean, d: Disposition, dx = 0) {
    const c = d.pos.get(nom)!;
    const f = d.facades.get(nom);
    const p = f && port ? f.parId.get(port) : undefined;
    const dir = versLeBas ? 1 : -1;
    if (f && p) {
      const x = c.x - f.w / 2 + p.x, traverse = versLeBas ? p.haut : !p.haut;
      return { x, y: c.y - FH / 2 + p.y, sx: x + (traverse ? -0.17 : 0), bord: c.y + dir * FH / 2, dir, port: p.id };
    }
    const h = f ? FH : CARTE_H;
    return { x: c.x + dx, y: c.y + dir * h * 0.4, sx: c.x + dx, bord: c.y + dir * h / 2, dir, port: port ?? "" };
  }
  type Bout = ReturnType<typeof attache>;

  /* ---------------- rendu ---------------- */

  function afficher(inv: Inventaire, d: Disposition, site: string | null) {
    monde.replaceChildren();
    noeuds.clear();
    liensDe.clear();
    traitsDe.clear(); milieuDe.clear();
    pos = d.pos;
    invCourant = inv;
    const visibles = new Set(inv.equipements.filter((e) => !site || e.site === site).map((e) => e.nom));
    const parNom = new Map(inv.equipements.map((e) => [e.nom, e]));
    const cadres = d.cadres.filter((c) => !site || c.site === site);
    // Carte vide : pas de mini-carte, il n'y a rien à parcourir.
    mini.toggleAttribute("hidden", !cadres.length);
    if (!cadres.length) { bornes = { x: 0, y: 0, w: 10, h: 10 }; cadrer(); return; }
    const cadreSite = new Map(cadres.filter((c) => c.type === "site").map((c) => [c.site, c]));
    const cadrePoint = new Map(cadres.filter((c) => c.type === "point").map((c) => [`${c.site}§${c.point}`, c]));
    /** Le cadre le plus proche d'un équipement : son lieu s'il en a un, sinon son site. */
    const cadreDe = (nom: string) => { const e = parNom.get(nom)!; return cadrePoint.get(`${e.site}§${e.point ?? ""}`) ?? cadreSite.get(e.site)!; };
    const ajouterLien = (l: Liaison, e: SVGElement) => {
      [l.a, l.b].forEach((n) => { if (!liensDe.has(n)) liensDe.set(n, []); liensDe.get(n)!.push(e); });
      const k = cleLien(l);
      if (!traitsDe.has(k)) traitsDe.set(k, []);
      traitsDe.get(k)!.push(e);
      // Un clic sur le câble l'ouvre (modifier ou supprimer).
      if (cb.lien) { e.addEventListener("click", (ev) => { ev.stopPropagation(); cb.lien!(l); }); e.classList.add("cliquable"); }
    };
    const styleMedia = (l: Liaison) => {
      const m = l.media ?? "inconnu";
      return { stroke: COULEUR_MEDIA[m], ...(m === "vpn" ? { "stroke-dasharray": "0.7 0.35" } : m === "radio" ? { "stroke-dasharray": "0.25 0.2" } : m === "serie" ? { "stroke-dasharray": "0.12 0.12" } : {}) };
    };

    // Ordre des couches : cadres des sites, cadres des lieux, câbles, équipements.
    const gs = el("g", {}, monde), gpt = el("g", {}, monde);
    const avecPoints = new Set(cadres.filter((c) => c.type === "point").map((c) => c.site));
    cadres.forEach((c) => {
      const lieu = c.type === "point";
      el("rect", { class: lieu ? "cadre-point" : "cadre-site", x: c.x, y: c.y, width: c.w, height: c.h, rx: 0.5,
        fill: lieu || !avecPoints.has(c.site) ? C.lieu : C.site, stroke: C.bord, "stroke-width": 0.05 }, lieu ? gpt : gs);
      texte(lieu ? gpt : gs, c.nom, { x: c.x + 0.7, y: c.y + (lieu ? 0.95 : 1.15), "font-size": lieu ? 0.52 : 0.72, "font-weight": lieu ? 600 : 700, fill: lieu ? C.sourd : C.encre });
    });

    const gl = el("g", { class: "detail" }, monde);
    const gn = el("g", { class: "detail" }, monde);
    const gp = el("g", { class: "detail" }, monde);

    // Les images du matériel présent, une fois chacune.
    new Set(inv.equipements.filter((e) => !d.facades.has(e.nom)).map(materielDe)).forEach((m) => {
      if (!defs.querySelector(`#g-img-${m}`)) el("image", { id: `g-img-${m}`, href: imagePetite(m), width: 2.7, height: 1.72 }, defs);
    });

    // Le trajet de chaque câble : de l'équipement du dessus vers celui du dessous.
    const boites = new Map<string, Boite>();
    visibles.forEach((nom) => {
      const p = d.pos.get(nom)!, f = d.facades.get(nom), w = f ? f.w + 0.84 : CARTE_W, h = f ? FH : CARTE_H;
      boites.set(nom, { x: p.x - w / 2, y: p.y - h / 2, w, h });
    });
    const trajets = creerTrajets({ ...d, cadres }, boites, cadreDe, (nom) => cadreSite.get(parNom.get(nom)!.site)!);
    const cables = inv.liaisons.filter((l) => l.a !== l.b && visibles.has(l.a) && visibles.has(l.b)).map((l) => {
      // « Au-dessus » se juge d'abord entre cadres, puis entre équipements.
      const [sa, sb, la, lb] = [cadreSite.get(parNom.get(l.a)!.site)!, cadreSite.get(parNom.get(l.b)!.site)!, cadreDe(l.a), cadreDe(l.b)];
      const [ya, yb] = sa !== sb ? [sa.y, sb.y] : la !== lb ? [la.y, lb.y] : [d.pos.get(l.a)!.y, d.pos.get(l.b)!.y];
      const aEnHaut = ya <= yb + 0.01;
      const [h, b] = aEnHaut ? [{ nom: l.a, port: l.portA }, { nom: l.b, port: l.portB }] : [{ nom: l.b, port: l.portB }, { nom: l.a, port: l.portA }];
      return { l, h, b, ...trajets.route(h.nom, b.nom) };
    });
    // Plusieurs câbles sur le même bord d'une carte (ou d'une façade sans port
    // précisé) : répartis le long du bord, dans l'ordre de leur autre extrémité.
    const decalage = new Map<string, number>();
    {
      const groupes = new Map<string, { cle: string; x: number }[]>();
      cables.forEach((c, i) => ([[c.h, c.b, true, `${i}h`], [c.b, c.h, !c.parLeHaut, `${i}b`]] as const).forEach(([moi, autre, bas, cle]) => {
        if (moi.port && d.facades.get(moi.nom)?.parId.get(moi.port)) return;
        const k = `${moi.nom}|${bas}`;
        if (!groupes.has(k)) groupes.set(k, []);
        groupes.get(k)!.push({ cle, x: attache(autre.nom, autre.port, true, d).x });
      }));
      groupes.forEach((liste, k) => {
        const w = d.facades.get(k.split("|")[0])?.w ?? CARTE_W, pas = Math.min(0.55, (w * 0.8) / liste.length);
        liste.sort((a, b) => a.x - b.x).forEach((it, j) => decalage.set(it.cle, (j - (liste.length - 1) / 2) * pas));
      });
    }
    const traces = cables.map((c, i) => {
      const H = attache(c.h.nom, c.h.port, true, d, decalage.get(`${i}h`)), B = attache(c.b.nom, c.b.port, !c.parLeHaut, d, decalage.get(`${i}b`));
      return { l: c.l, H, B, t: trajets.tracer(c.h.nom, c.b.nom, H.sx, B.sx, c.couloirs) };
    });
    trajets.repartir();
    /** Le trajet complet, du port au port, et le milieu de son plus long tronçon horizontal (là où on écrit). */
    const chemin = (H: Bout, B: Bout, t: Trajet) => {
      const pts = trajets.points(t);
      let milieu = { x: B.sx, y: (B.bord + pts[pts.length - 1].y) / 2 }, long = 1;
      for (let i = 0; i + 1 < pts.length; i += 2) {
        const w = Math.abs(pts[i + 1].x - pts[i].x);
        if (w > long) { long = w; milieu = { x: (pts[i].x + pts[i + 1].x) / 2, y: pts[i].y }; }
      }
      return { milieu, d: ligneBrisee([{ x: H.x, y: H.y }, { x: H.sx, y: H.bord + H.dir * 0.12 }, ...pts, { x: B.sx, y: B.bord + B.dir * 0.12 }, { x: B.x, y: B.y }]) };
    };

    // Étiquettes déjà posées : une nouvelle étiquette se décale au lieu de recouvrir.
    const posees: { x: number; y: number; w: number; h: number }[] = [];
    const placer = (x: number, y: number, w: number, h: number) => {
      const chevauche = (yy: number) => posees.some((r) => Math.abs(r.x - x) * 2 < r.w + w && Math.abs(r.y - yy) * 2 < r.h + h);
      let yy = y;
      for (let k = 1; k <= 8 && chevauche(yy); k++) yy = y + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (h + 0.1);
      posees.push({ x, y: yy, w, h });
      return yy;
    };
    /** Le numéro du port écrit sur le câble, juste à sa sortie. */
    const etiquettePort = (b: Bout, couleur: string) => {
      if (!b.port) return;
      const t = court(b.port, 8), w = t.length * 0.15 + 0.24, y = placer(b.sx, b.bord + b.dir * 0.42, w, 0.36);
      el("rect", { x: b.sx - w / 2, y: y - 0.18, width: w, height: 0.36, rx: 0.1, fill: C.lieu, stroke: couleur, "stroke-width": 0.03, class: "port-etiq" }, gp);
      texte(gp, t, { x: b.sx, y: y + 0.09, "text-anchor": "middle", "font-size": 0.24, "font-weight": 600, fill: C.encre, class: "port-etiq" });
    };

    traces.forEach(({ l, H, B, t }) => {
      const trunk = l.mode === "trunk", sm = styleMedia(l), c = chemin(H, B, t);
      const gros = trunk || cadreDe(l.a) !== cadreDe(l.b) || (d.facades.has(l.a) && d.facades.has(l.b));
      milieuDe.set(cleLien(l), c.milieu);
      etiquettePort(H, sm.stroke);
      etiquettePort(B, sm.stroke);
      // Un liseré de la couleur du fond détache le câble quand il en croise un autre.
      el("path", { class: "gaine", d: c.d, fill: "none", stroke: C.lieu, "stroke-width": gros ? 0.3 : 0.18 }, gl);
      const p = el("path", { class: "lien", d: c.d, fill: "none", ...sm, "stroke-width": gros ? 0.15 : 0.08 }, gl);
      el("title", {}, p).textContent = decrireLien(l);
      ajouterLien(l, p);
      // Zone de clic large et invisible : un câble fin se vise sans peine.
      const zone = el("path", { class: "zone-lien", d: c.d, fill: "none", stroke: "transparent", "stroke-width": 0.5 }, gl);
      el("title", {}, zone).textContent = `${decrireLien(l)}\nCliquer pour modifier ou supprimer`;
      if (cb.lien) zone.addEventListener("click", (ev) => { ev.stopPropagation(); cb.lien!(l); });
      const dit = [l.libelle, trunk ? `Trunk${l.vlans ? ` ${l.vlans}` : ""}` : gros && l.vlans ? `VLAN ${l.vlans}` : ""].filter(Boolean).join(" · ");
      if (!dit) return;
      const w = dit.length * 0.145 + 0.4, y = placer(c.milieu.x, c.milieu.y, w, 0.42);
      el("rect", { x: c.milieu.x - w / 2, y: y - 0.21, width: w, height: 0.42, rx: 0.1, fill: C.lieu, stroke: C.bord, "stroke-width": 0.03, class: "port-etiq" }, gp);
      texte(gp, dit, { x: c.milieu.x, y: y + 0.09, "text-anchor": "middle", "font-size": 0.26, "font-weight": 600, fill: C.encre, class: "port-etiq" });
    });

    inv.equipements.forEach((e) => {
      if (!visibles.has(e.nom)) return;
      const p = d.pos.get(e.nom)!;
      const g = el("g", { class: "noeud", transform: `translate(${p.x} ${p.y})`, tabindex: 0, role: "button",
        "aria-label": `${e.nom}${e.ip ? `, ${e.ip}` : ""}`, "data-nom": e.nom, "data-genre": e.genre }, gn) as SVGGElement;
      const f = d.facades.get(e.nom);
      if (f) dessinerFacade(el("g", { class: "facade" }, g), e, f, inv); else dessinerCarte(g, e);
      g.addEventListener("pointerenter", () => survoler(e.nom));
      g.addEventListener("pointerleave", () => survoler(null));
      g.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); cb.choisir(e.nom); } });
      noeuds.set(e.nom, g);
    });

    // Débits en temps réel, au-dessus des câbles (vides hors temps réel).
    gTrafic = el("g", { class: "temps-reel detail" }, monde) as SVGGElement;

    // Cartes résumé, visibles quand on est dézoomé.
    const gr = el("g", { class: "g-resume" }, monde);
    const resumer = (eqs: typeof inv.equipements) => {
      const n = (g: string) => eqs.filter((e) => e.genre === g).length;
      const baies = new Set(eqs.filter((e) => e.baie).map((e) => `${e.point ?? ""}§${e.baie}`)).size;
      const autres = eqs.length - n("switch") - n("camera");
      const gws = [...new Set(eqs.map((e) => e.passerelleIp).filter(Boolean))];
      return [
        `${n("switch")} switch${n("switch") > 1 ? "s" : ""}${baies ? ` · ${baies} baie${baies > 1 ? "s" : ""}` : ""}`,
        `${n("camera")} caméra${n("camera") > 1 ? "s" : ""}${autres > 0 ? ` · ${autres} autre${autres > 1 ? "s" : ""}` : ""}`,
        gws.length === 1 ? `GW ${gws[0]}` : gws.length > 1 ? `${gws.length} passerelles` : "",
      ].filter(Boolean);
    };
    cadres.forEach((c, i) => {
      const aDesLieux = c.type === "site" && avecPoints.has(c.site);
      const eqs = inv.equipements.filter((e) => e.site === c.site && (c.type === "site" || (e.point ?? "") === c.point));
      const g = el("g", { class: "carte-resume", "data-cadre": i }, gr);
      if (aDesLieux) {
        // Site à plusieurs lieux : son nom en grand dans le bandeau, les lieux ont leur propre carte.
        const fs = Math.min(c.w / 14, 3.2);
        texte(g, `${c.nom}`, { x: c.x + c.w / 2, y: c.y + Math.min(2.2, fs * 0.9), "text-anchor": "middle", "font-size": fs * 0.62, "font-weight": 700, fill: C.encre });
        return;
      }
      const fs = Math.min(c.w / 8.5, (c.h - 1) / 5.4, 4.5);
      const w = c.w * 0.86, h = fs * 5.2, x = c.x + (c.w - w) / 2, y = c.y + (c.h - h) / 2 + (c.type === "point" ? 0.4 : 0.6);
      el("rect", { x, y, width: w, height: h, rx: fs * 0.25, fill: C.carte, stroke: C.accent, "stroke-width": fs * 0.05 }, g);
      // Un nom long rapetisse pour tenir dans sa carte.
      const fsNom = Math.min(fs * 1.05, (w * 0.92) / (c.nom.length * 0.6));
      texte(g, c.nom, { x: x + w / 2, y: y + fs * 1.45, "text-anchor": "middle", "font-size": fsNom, "font-weight": 700, fill: C.encre });
      resumer(eqs).forEach((ligne, k) => texte(g, ligne, { x: x + w / 2, y: y + fs * (2.75 + k * 1.05), "text-anchor": "middle", "font-size": fs * 0.72, fill: C.sourd }));
    });
    cadresAffiches = cadres;
    // Apparence « Clair » : le plan prend les couleurs de la version imprimable
    // (fond blanc, cadres gris clair, textes sombres ; façades inchangées).
    if (document.body.classList.contains("theme-clair")) eclaircir(monde);

    // Mini-carte : les cadres des sites et des lieux, à l'échelle.
    miniCadres.replaceChildren();
    cadres.forEach((c) => el("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: Math.min(c.w, c.h) * 0.04,
      class: c.type === "point" ? "mc-lieu" : "mc-site" }, miniCadres));

    const xs = cadres.flatMap((c) => [c.x, c.x + c.w]), ys = cadres.flatMap((c) => [c.y, c.y + c.h]);
    const nouvelles = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    // On ne recadre que si l'emprise change : taper une IP ne doit pas faire sauter la vue.
    const change = (["x", "y", "w", "h"] as const).some((k) => Math.abs(nouvelles[k] - bornes[k]) > 0.01);
    bornes = nouvelles;
    const mm = Math.max(bornes.w, bornes.h) * 0.04;
    mini.setAttribute("viewBox", `${bornes.x - mm} ${bornes.y - mm} ${bornes.w + 2 * mm} ${bornes.h + 2 * mm}`);
    if (change) cadrer();
    if (choisi) marquer(choisi);
    appliquerTrafic();
    poserReperes();
  }

  /** L'état d'une caméra, en haut à droite de sa carte (reposé après chaque redessin) ; hors ligne : carte ambre et « ! ». */
  function poserReperes() {
    monde.querySelectorAll(".repere").forEach((n) => n.remove());
    noeuds.forEach((g, nom) => g.classList.toggle("hors", reperes.get(nom)?.classe === "r-fige"));
    reperes.forEach((r, nom) => {
      const g = noeuds.get(nom);
      if (!g) return;
      const c = el("g", { class: `repere ${r.classe}`, transform: `translate(${CARTE_W / 2 - 0.38} ${-CARTE_H / 2 + 0.38})` }, g);
      el("title", {}, c).textContent = r.titre;
      el("circle", { r: 0.24 }, c);
      if (r.classe !== "r-ok") texte(c, "!", { y: 0.13, "text-anchor": "middle", "font-size": 0.36, "font-weight": 800 });
    });
  }

  /** Le dernier état du trafic, reposé sur les câbles (après chaque redessin, et à chaque relevé du relais). */
  const CLASSES_TRAFIC = ["flux", "inverse", "t-ok", "t-lim", "t-sat", "t-coupe", "t-lent", "t-moyen", "t-vif"];
  function appliquerTrafic() {
    traitsDe.forEach((l) => l.forEach((e) => {
      e.classList.remove(...CLASSES_TRAFIC);
      // L'infobulle d'origine du câble revient quand le temps réel s'arrête.
      const t = e.querySelector("title");
      if (t && e.dataset.titre !== undefined) t.textContent = e.dataset.titre;
    }));
    gTrafic?.replaceChildren();
    if (!traficCourant || !gTrafic) return;
    traficCourant.forEach((t, k) => {
      const traits = traitsDe.get(k);
      if (!traits) return;
      traits.forEach((e) => {
        e.classList.add(...t.classes);
        const titre = e.querySelector("title") ?? el("title", {}, e);
        e.dataset.titre ??= titre.textContent ?? "";
        titre.textContent = `${e.dataset.titre}\n${t.titre}`.trim();
      });
      const m = milieuDe.get(k);
      if (!m || !t.texte) return;
      const w = t.texte.length * 0.17 + 0.4;
      const g = el("g", { class: `tr-etiq ${t.classes.filter((c) => c.startsWith("t-")).join(" ")}` }, gTrafic!);
      el("rect", { x: m.x - w / 2, y: m.y + 0.32, width: w, height: 0.46, rx: 0.23 }, g);
      texte(g, t.texte, { x: m.x, y: m.y + 0.64, "text-anchor": "middle", "font-size": 0.27, "font-weight": 700 });
    });
  }

  function survoler(nom: string | null) {
    liensDe.forEach((l) => l.forEach((e) => e.classList.remove("actif")));
    const cible = nom ?? choisi;
    if (cible) liensDe.get(cible)?.forEach((e) => e.classList.add("actif"));
  }
  function marquer(nom: string | null) {
    noeuds.forEach((g) => g.classList.remove("choisi", "sur-chemin"));
    liensDe.forEach((l) => l.forEach((e) => e.classList.remove("sur-chemin")));
    svg.classList.remove("chemin-actif");
    if (nom) noeuds.get(nom)?.classList.add("choisi");
    // Dépannage : le chemin de l'équipement jusqu'à sa passerelle s'allume
    // (équipements et câbles traversés), le reste s'estompe.
    const ch = nom && invCourant ? cheminPasserelle(nom, invCourant) : null;
    if (nom && ch) {
      const etapes = [nom, ...ch.sauts];
      etapes.forEach((n) => noeuds.get(n)?.classList.add("sur-chemin"));
      for (let i = 0; i + 1 < etapes.length; i++) {
        const b = new Set(liensDe.get(etapes[i + 1]) ?? []);
        (liensDe.get(etapes[i]) ?? []).filter((e) => b.has(e)).forEach((e) => e.classList.add("sur-chemin"));
      }
      svg.classList.add("chemin-actif");
    }
    survoler(null);
  }

  /** La coupure simulée : l'élément retiré, ce qui tombe, ce qui est à vérifier ; le reste s'estompe. */
  function marquerCoupure() {
    const CLASSES = ["cx-coupe", "cx-perdu", "cx-doute"];
    svg.querySelectorAll(CLASSES.map((c) => `.${c}`).join()).forEach((n) => n.classList.remove(...CLASSES));
    svg.classList.toggle("coupure-active", !!coupe);
    if (!coupe) return;
    const { cible } = coupe, perdus = new Set([...coupe.cameras, ...coupe.autres].map((e) => e.nom));
    perdus.forEach((n) => noeuds.get(n)?.classList.add("cx-perdu"));
    coupe.douteuses.forEach((e) => noeuds.get(e.nom)?.classList.add("cx-doute"));
    if ("eq" in cible) { noeuds.get(cible.eq)?.classList.add("cx-coupe"); liensDe.get(cible.eq)?.forEach((e) => e.classList.add("cx-coupe")); }
    else traitsDe.get(cleLien(cible.lien))?.forEach((e) => e.classList.add("cx-coupe"));
    // Les câbles entre deux équipements tombés tombent avec eux.
    perdus.forEach((n) => liensDe.get(n)?.forEach((e) => { if (!e.classList.contains("cx-coupe")) e.classList.add("cx-perdu"); }));
  }

  /* ---------------- navigation ---------------- */
  const versMonde = (cx: number, cy: number) => {
    const r = svg.getBoundingClientRect();
    return { x: vb.x + ((cx - r.left) / r.width) * vb.w, y: vb.y + ((cy - r.top) / r.height) * vb.h };
  };
  const zoomer = (f: number, cx: number, cy: number) => {
    const p = versMonde(cx, cy);
    const w = Math.min(Math.max(vb.w * f, 3), 3000), k = w / vb.w;
    entiere = false; centre = null;
    vb = { x: p.x - (p.x - vb.x) * k, y: p.y - (p.y - vb.y) * k, w, h: vb.h * k };
    appliquer();
  };
  svg.addEventListener("wheel", (ev) => { ev.preventDefault(); zoomer(Math.exp(ev.deltaY * 0.0015), ev.clientX, ev.clientY); }, { passive: false });

  let glisse: { x: number; y: number; vb: typeof vb; bouge: boolean; id: number } | null = null;
  svg.addEventListener("pointerdown", (ev) => { glisse = { x: ev.clientX, y: ev.clientY, vb: { ...vb }, bouge: false, id: ev.pointerId }; });
  svg.addEventListener("pointermove", (ev) => {
    if (!glisse || glisse.id !== ev.pointerId) return;
    const dx = ev.clientX - glisse.x, dy = ev.clientY - glisse.y;
    if (!glisse.bouge && Math.hypot(dx, dy) < 4) return;
    if (!glisse.bouge) { glisse.bouge = true; entiere = false; centre = null; svg.setPointerCapture(ev.pointerId); svg.classList.add("saisi"); }
    const r = svg.getBoundingClientRect();
    vb = { ...glisse.vb, x: glisse.vb.x - (dx / r.width) * vb.w, y: glisse.vb.y - (dy / r.height) * vb.h };
    appliquer();
  });
  svg.addEventListener("pointerup", (ev) => {
    if (!glisse || glisse.id !== ev.pointerId) return;
    const bouge = glisse.bouge;
    glisse = null;
    svg.classList.remove("saisi");
    if (bouge) return;
    const cible = ev.target as Element;
    // Dézoomé, un clic sur une carte résumé zoome sur ce site ou ce lieu.
    if (svg.classList.contains("resume")) {
      const carte = cible.closest?.("[data-cadre]") as SVGElement | null;
      const c = carte ? cadresAffiches[Number(carte.dataset.cadre)] : undefined;
      if (c) { allerA({ x: c.x - 1, y: c.y - 1, w: c.w + 2, h: c.h + 2 }); return; }
    }
    // Un clic sur un port branché ouvre ce qui est au bout du câble.
    const port = cible.closest?.("[data-vers]") as SVGElement | null;
    if (port) { cb.choisir(port.dataset.vers!); return; }
    const n = cible.closest?.(".noeud") as SVGGElement | null;
    cb.choisir(n?.dataset.nom ?? null);
  });
  svg.addEventListener("pointercancel", () => { glisse = null; svg.classList.remove("saisi"); });
  svg.addEventListener("dblclick", (ev) => zoomer(0.5, ev.clientX, ev.clientY));
  // La place change (fiche ouverte ou fermée, fenêtre) : rien ne bouge à l'écran, sauf si on voyait
  // tout le plan sans rien choisir. Un équipement passé sous la fiche revient dans la vue.
  let taille = { w: 0, h: 0 };
  new ResizeObserver(() => {
    const w = hote.clientWidth, h = hote.clientHeight, avant = taille;
    if (!w || (w === avant.w && h === avant.h)) return;
    taille = { w, h };
    if (!avant.w || (entiere && !choisi)) { cadrer(); return; }
    cancelAnimationFrame(anim);
    const garde = entiere;
    vb = { ...vb, w: vb.w * w / avant.w, h: vb.h * h / avant.h };
    appliquer();
    const p = choisi ? pos.get(choisi) : undefined;
    if (centre && centre === choisi) centrerSur(centre);
    else if (p && (p.x + 2 > vb.x + vb.w || p.x - 2 < vb.x)) allerA({ ...vb, x: p.x - vb.w / 2 });
    entiere = garde;
  }).observe(hote);

  // Mini-carte : cliquer ou glisser pour déplacer la vue.
  let miniSaisi = false;
  const miniAller = (ev: PointerEvent, doux: boolean) => {
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(mini.getScreenCTM()!.inverse());
    allerA({ x: p.x - vb.w / 2, y: p.y - vb.h / 2, w: vb.w, h: vb.h }, !doux);
  };
  mini.addEventListener("pointerdown", (ev) => { miniSaisi = true; mini.setPointerCapture(ev.pointerId); miniAller(ev, true); });
  mini.addEventListener("pointermove", (ev) => { if (miniSaisi) miniAller(ev, false); });
  mini.addEventListener("pointerup", () => { miniSaisi = false; });

  return {
    afficher,
    selectionner(nom, centrer = false) {
      choisi = nom;
      marquer(nom);
      if (nom && centrer) {
        centrerSur(nom);
        centre = nom;
      }
    },
    cadrer,
    zoomer(f) { allerA({ x: vb.x + vb.w / 2 - vb.w / f / 2, y: vb.y + vb.h / 2 - vb.h / f / 2, w: vb.w / f, h: vb.h / f }); },
    trafic(t) { traficCourant = t; appliquerTrafic(); },
    reperes(r) { reperes = r; poserReperes(); },
    coupure(c) { coupe = c; marquerCoupure(); },
    filtrer(f) { if (f) svg.dataset.filtre = f; else delete svg.dataset.filtre; },
    exporter(clair = false, signature = "", logo = "") {
      const c = svg.cloneNode(true) as SVGSVGElement;
      // Logo de l'entreprise en bas à gauche (sur fond blanc, lisible sur un plan sombre).
      if (logo) {
        const h = 1.5, y = bornes.y + bornes.h + 0.35;
        if (!clair) el("rect", { x: bornes.x - 0.2, y: y - 0.1, width: h * 380 / 140 + 0.4, height: h + 0.2, rx: 0.2, fill: "#ffffff" }, c);
        el("image", { href: logo, x: bornes.x, y, height: h, width: h * 380 / 140, preserveAspectRatio: "xMinYMid meet" }, c);
      }
      // Signature en bas à droite du plan exporté.
      if (signature) {
        const t = el("text", { x: bornes.x + bornes.w, y: bornes.y + bornes.h + 1.4, "text-anchor": "end", "font-size": 0.7,
          fill: clair ? CLAIR[C.sourd] : C.sourd }, c);
        t.textContent = `${NOM_OUTIL} · établi par ${signature} · ${new Date().toLocaleDateString("fr-FR")}`;
      }
      // L'export garde tout le détail : pas de cartes résumé ni d'estompage,
      // ni sélection, ni chemin de dépannage allumé, ni zones de clic.
      c.classList.remove("resume", "saisi", "chemin-actif", "coupure-active");
      delete c.dataset.filtre;
      c.querySelector(".g-resume")?.remove();
      // Trafic et état des caméras valent à un moment donné : ils ne partent pas dans les documents.
      c.querySelectorAll(".temps-reel, .repere").forEach((n) => n.remove());
      c.querySelectorAll(".flux").forEach((n) => n.classList.remove(...CLASSES_TRAFIC));
      c.querySelectorAll(".zone-lien").forEach((n) => n.remove());
      c.querySelectorAll(".sur-chemin, .choisi, .actif, .hors, .cx-coupe, .cx-perdu, .cx-doute").forEach((n) => n.classList.remove("sur-chemin", "choisi", "actif", "hors", "cx-coupe", "cx-perdu", "cx-doute"));
      // Les classes reliées au thème de l'écran (fond, cadres) ne doivent pas
      // suivre le SVG dans le PDF : on fige leurs couleurs.
      const fond = c.querySelector<SVGElement>(".fond-plan");
      if (fond) { fond.setAttribute("fill", clair ? "#ffffff" : getComputedStyle(svg.querySelector(".fond-plan")!).fill || C.fond); fond.removeAttribute("class"); }
      c.querySelectorAll(".cadre-site, .cadre-point").forEach((n) => n.removeAttribute("class"));
      if (clair) eclaircir(c);
      const m = 2;
      c.setAttribute("viewBox", `${bornes.x - m} ${bornes.y - m} ${bornes.w + 2 * m} ${bornes.h + 2 * m}`);
      c.setAttribute("width", String(Math.round((bornes.w + 2 * m) * 40)));
      c.setAttribute("height", String(Math.round((bornes.h + 2 * m) * 40)));
      c.setAttribute("font-family", "Inter, Segoe UI, sans-serif");
      // Identifiants propres à cet export : collé dans une page qui contient
      // déjà le plan (impression), il ne doit pas emprunter ses dégradés.
      const k = `e${Math.random().toString(36).slice(2, 7)}-`;
      return new XMLSerializer().serializeToString(c).replace(/id="g-/g, `id="${k}`).replace(/url\(#g-/g, `url(#${k}`).replace(/href="#g-/g, `href="#${k}`);
    },
  };
}
