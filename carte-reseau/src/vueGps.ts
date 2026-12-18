/**
 * Carte GPS : tous les sites et leurs équipements sur un fond de carte
 * intégré (départements de France, communes d'Île-de-France). Aucun fond en
 * ligne : le fichier ne se connecte à rien, donc ni rues ni photo aérienne.
 *
 * De loin, un repère par site (nombre d'équipements placés, caméras hors
 * ligne d'après Genetec) ; de près, chaque caméra (rond) et chaque switch
 * (carré), reliés par leur câble : un clic donne le switch et le port.
 * On peut aussi placer, déplacer ou retirer un équipement à la main : clic
 * sur la carte, ou coordonnées collées depuis Google Maps.
 */
import FONDS from "./fonds-carte.json";
import { lirePaire, type PointPlace } from "./positions.ts";

/** `aPlacer` : les équipements du site qu'on peut poser sur la carte. */
export type SiteGps = { id: string; nom: string; points: PointPlace[]; aPlacer: { nom: string; genre: string }[] };
export type ContexteGps = {
  /** Clic sur un équipement de la carte réseau : ouvre son site et sa fiche. */
  choisir: (site: string, nom: string) => void;
  /** Pose (ou déplace) un équipement du site à ces coordonnées. */
  poser: (site: string, nom: string, lat: number, lon: number) => void;
  retirer: (site: string, nom: string) => void;
  importer: () => void;
  modele: () => void;
};

const NS = "http://www.w3.org/2000/svg";
const R = 6378137;
/** Mercator : les formes restent justes à toutes les échelles (unités : mètres à l'équateur). */
const projeter = (lat: number, lon: number): [number, number] =>
  [R * lon * Math.PI / 180, -R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
const latDe = (y: number) => (2 * Math.atan(Math.exp(-y / R)) - Math.PI / 2) * 180 / Math.PI;
const lonDe = (x: number) => x / R * 180 / Math.PI;

/** De loin (vue plus large que ce seuil, en km), un repère par site. */
const KM_SITES = 25;
const KM_COMMUNES = 220, KM_NOMS_COMMUNES = 30, KM_NOMS_SWITCHS = 6, KM_NOMS_CAMERAS = 1.5;
const FRANCE = { x: [-5.2, 9.6], y: [41.3, 51.1] };

type Zone = { n: string; d: string; cx: number; cy: number };
/** Les contours décodés (écarts successifs → points projetés → chemins SVG). */
function zones(couche: { q: number; zones: { n: string; p: number[][] }[] }): Zone[] {
  return couche.zones.map((z) => {
    let d = "", sx = 0, sy = 0, n = 0;
    for (const anneau of z.p) {
      let x = 0, y = 0;
      for (let i = 0; i < anneau.length; i += 2) {
        x += anneau[i]; y += anneau[i + 1];
        const [px, py] = projeter(y / couche.q, x / couche.q);
        d += `${i ? "L" : "M"}${px.toFixed(0)} ${py.toFixed(0)}`;
        sx += px; sy += py; n++;
      }
      d += "Z";
    }
    return { n: z.n, d, cx: sx / n, cy: sy / n };
  });
}

const echap = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ETATS: Record<string, [string, string]> = {
  "en ligne": ["g-ok", "En ligne (Genetec)"], "hors ligne": ["g-hs", "Hors ligne (Genetec)"],
  autre: ["g-autre", "État Genetec à vérifier"], inconnu: ["g-inconnu", "Sans état Genetec"],
};
const RESEAU = ["switch", "passerelle", "parefeu", "borne"];
const nomDe = (p: PointPlace) => p.eq?.nom ?? (p.nom || p.ip);
const estReseau = (p: PointPlace) => RESEAU.includes(p.eq?.genre ?? "");
const classe = (p: PointPlace) => (!p.eq ? "g-absent" : estReseau(p) ? "g-reseau" : ETATS[p.etat][0]);

export function creerVueGps(hote: HTMLElement, ctx: ContexteGps) {
  let deps: Zone[] | null = null, communes: Zone[] = [];
  let sites: SiteGps[] = [], actif = "";
  let choisi: { site: string; nom: string } | null = null;
  // Vue : centre (unités Mercator) et échelle (pixels par unité).
  let cx = 0, cy = 0, s = 1, pret = false, videFerme = false;

  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "gps-svg");
  const gFond = document.createElementNS(NS, "g"), gCommunes = document.createElementNS(NS, "g"), gDessus = document.createElementNS(NS, "g");
  gFond.setAttribute("class", "gps-deps"); gCommunes.setAttribute("class", "gps-communes");
  svg.append(gFond, gCommunes, gDessus);
  const div = (className: string, innerHTML = "", hidden = false) => Object.assign(document.createElement("div"), { className, innerHTML, hidden });
  const bandeau = div("gps-bandeau", "<b>Information sensible</b> : positions des caméras. Ce fichier reste sur ce poste ; ne l'envoyez pas, ne diffusez pas de capture de cette carte.");
  const commandes = div("gps-commandes", `<button type="button" data-g="plus" title="Zoomer">+</button><button type="button" data-g="moins" title="Dézoomer">−</button>
    <button type="button" data-g="tous" title="Voir tous les sites">Tous les sites</button><button type="button" data-g="placer" title="Poser un équipement sur la carte (clic ou coordonnées)">Placer…</button>`);
  const legende = div("gps-legende", Object.values({ ...ETATS, reseau: ["g-reseau", "Switch"], absent: ["g-absent", "Pas sur la carte réseau"] })
    .map(([c, t]) => `<span><i class="gps-pt ${c}"></i>${t}</span>`).join("") + `<small>Contours : IGN / INSEE, Licence Ouverte</small>`);
  const echelle = div("gps-echelle");
  const info = div("gps-info", "", true);
  const placement = div("gps-placer", "", true);
  const vide = div("gps-vide", `<b>Aucune position GPS</b><p>Un Excel ou un CSV avec, pour chaque caméra, son <b>nom</b> ou son <b>IP</b>, sa <b>latitude</b> et sa <b>longitude</b> (ou une colonne GPS « 48.8566, 2.3522 » copiée de Google Maps). Il peut aussi être rangé dans le dossier des relevés du site. Ou bien placez les équipements un par un sur la carte.</p>
    <div><button type="button" class="primaire" data-g="importer">Importer les positions</button><button type="button" data-g="modele">Modèle à remplir (.csv)</button><button type="button" data-g="placer">Placer à la main</button></div>`, true);
  hote.append(svg, bandeau, commandes, legende, echelle, info, placement, vide);

  const taille = () => ({ w: hote.clientWidth || 800, h: hote.clientHeight || 600 });
  /** Largeur au sol de la vue, en km (Mercator : × cos(latitude)). */
  const largeurKm = () => taille().w / s * Math.cos(latDe(cy) * Math.PI / 180) / 1000;
  const ecran = (x: number, y: number): [number, number] => { const { w, h } = taille(); return [w / 2 + (x - cx) * s, h / 2 + (y - cy) * s]; };
  const site = () => sites.find((x) => x.id === actif);

  function fond() {
    if (deps) return;
    deps = zones(FONDS.departements);
    communes = zones(FONDS.communes);
    gFond.innerHTML = deps.map((z) => `<path d="${z.d}"/>`).join("");
    gCommunes.innerHTML = communes.map((z) => `<path d="${z.d}"/>`).join("");
  }

  let attente = 0;
  const redessiner = () => { if (!attente) attente = requestAnimationFrame(() => { attente = 0; dessiner(); }); };

  function dessiner() {
    if (!pret) return;
    const { w, h } = taille(), km = largeurKm();
    const t = `translate(${w / 2 - cx * s} ${h / 2 - cy * s}) scale(${s})`;
    gFond.setAttribute("transform", t); gCommunes.setAttribute("transform", t);
    gCommunes.style.display = km < KM_COMMUNES ? "" : "none";
    // De près, le fond prend la couleur des terres : les contours simplifiés laissent sinon de fins interstices.
    svg.classList.toggle("proche", km < KM_COMMUNES);
    const dedans = (x: number, y: number, m = 40) => x > -m && y > -m && x < w + m && y < h + m;
    const zoneNom = (z: Zone) => { const [x, y] = ecran(z.cx, z.cy); return dedans(x, y, 0) ? `<text class="gps-nom-zone" x="${x}" y="${y}">${echap(z.n)}</text>` : ""; };
    let html = "";
    // Noms des départements (vue large) ou des communes (vue proche).
    if (km > KM_COMMUNES && km < 2500) html += deps!.map(zoneNom).join("");
    if (km < KM_NOMS_COMMUNES) html += communes.map(zoneNom).join("");
    if (km > KM_SITES) {
      for (const st of sites) {
        if (!st.points.length) continue;
        const [x, y] = ecran(...centre(st.points));
        if (!dedans(x, y)) continue;
        const hs = st.points.filter((p) => p.eq && p.etat === "hors ligne").length;
        const r = 9 + Math.min(10, Math.sqrt(st.points.length));
        html += `<g class="gps-site${st.id === actif ? " actif" : ""}${hs ? " a-hs" : ""}" data-site="${st.id}" transform="translate(${x} ${y})">
          <circle r="${r}"/><text class="gps-compte" dy="4">${st.points.length}</text>
          <text class="gps-nom-site" y="${-r - 5}">${echap(st.nom)}${hs ? ` · ${hs} hors ligne` : ""}</text></g>`;
      }
    } else {
      // Les câbles caméra → switch, quand les deux sont placés.
      for (const st of sites) {
        const parNom = new Map(st.points.filter((p) => p.eq).map((p) => [p.eq!.nom, p]));
        for (const p of st.points) {
          const sw = p.switch ? parNom.get(p.switch) : undefined;
          if (!sw) continue;
          const [x1, y1] = ecran(...projeter(p.lat, p.lon)), [x2, y2] = ecran(...projeter(sw.lat, sw.lon));
          const vu = choisi?.site === st.id && (choisi.nom === nomDe(p) || choisi.nom === sw.eq!.nom);
          html += `<line class="gps-lien${vu ? " vu" : ""}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
        }
      }
      for (const st of sites) for (const p of st.points) {
        const [x, y] = ecran(...projeter(p.lat, p.lon));
        if (!dedans(x, y)) continue;
        const sel = choisi?.site === st.id && choisi.nom === nomDe(p);
        const reseau = estReseau(p), k = sel ? 8 : reseau ? 7 : 6;
        const nomVisible = sel || km < KM_NOMS_CAMERAS || (reseau && km < KM_NOMS_SWITCHS);
        html += `<g class="gps-cam ${classe(p)}${sel ? " choisi" : ""}" data-site="${st.id}" data-nom="${echap(nomDe(p))}" transform="translate(${x} ${y})">
          ${reseau ? `<rect x="${-k}" y="${-k}" width="${2 * k}" height="${2 * k}" rx="2"/>` : `<circle r="${k}"/>`}${nomVisible ? `<text x="${k + 4}" dy="4">${echap(nomDe(p))}</text>` : ""}</g>`;
      }
    }
    gDessus.innerHTML = html;
    regle(km);
  }

  /** Barre d'échelle : une longueur ronde (50 m, 1 km, 100 km…) d'environ 100 px. */
  function regle(km: number) {
    const brut = km * 100 / taille().w;
    const p = 10 ** Math.floor(Math.log10(brut)), v = [1, 2, 5, 10].map((k) => k * p).find((k) => k >= brut) ?? brut;
    echelle.innerHTML = `<i style="width:${(v / km * taille().w).toFixed(0)}px"></i>${v >= 1 ? `${v} km` : `${Math.round(v * 1000)} m`}`;
  }

  const centre = (pts: PointPlace[]): [number, number] => {
    const xy = pts.map((p) => projeter(p.lat, p.lon));
    return [xy.reduce((a, p) => a + p[0], 0) / xy.length, xy.reduce((a, p) => a + p[1], 0) / xy.length];
  };

  /** Cadre sur des points (au moins 300 m de large), ou sur la France ; marges pour le bandeau, les boutons et la légende. */
  function cadrerSur(pts: PointPlace[]) {
    const { w, h } = taille();
    const [haut, bas, gauche, droite] = [115, 70, 140, 70];
    const xy = pts.length ? pts.map((p) => projeter(p.lat, p.lon)) : [projeter(FRANCE.y[0], FRANCE.x[0]), projeter(FRANCE.y[1], FRANCE.x[1])];
    const xs = xy.map((p) => p[0]), ys = xy.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const min = 300 / Math.cos(latDe((y0 + y1) / 2) * Math.PI / 180);
    s = Math.min((w - gauche - droite) / Math.max(x1 - x0, min), (h - haut - bas) / Math.max(y1 - y0, min));
    cx = (x0 + x1) / 2 - (gauche - droite) / 2 / s;
    cy = (y0 + y1) / 2 - (haut - bas) / 2 / s;
    redessiner();
  }

  function zoomer(k: number, px?: number, py?: number) {
    const { w, h } = taille();
    const [mx, my] = [px ?? w / 2, py ?? h / 2];
    const wx = cx + (mx - w / 2) / s, wy = cy + (my - h / 2) / s;
    s = Math.min(Math.max(s * k, 2e-5), 2);
    cx = wx - (mx - w / 2) / s; cy = wy - (my - h / 2) / s;
    redessiner();
  }

  function montrerInfo(st: SiteGps, p: PointPlace) {
    const ligne = (t: string, v?: string) => (v ? `<dt>${t}</dt><dd>${echap(v)}</dd>` : "");
    let reseau = "";
    if (estReseau(p)) {
      // Un switch : ses caméras branchées, et combien sont placées / hors ligne.
      const cams = st.points.filter((x) => x.switch === p.eq!.nom);
      const hs = cams.filter((x) => x.etat === "hors ligne").length;
      reseau = ligne("Caméras placées", `${cams.length}${hs ? ` dont ${hs} hors ligne` : ""}`);
    } else if (p.switch) reseau = `<dt>Branchée sur</dt><dd><b>${echap(p.switch)}</b>${p.port ? ` port ${echap(p.port)}` : ""}</dd>`;
    else reseau = ligne("Réseau", p.eq ? "branchement inconnu" : "absente de la carte réseau");
    const modifiable = st.id === actif && p.eq;
    info.innerHTML = `<button type="button" class="gps-fermer" data-g="fermer" aria-label="Fermer">×</button>
      <b>${echap(nomDe(p))}</b><dl>
      ${ligne("Site", st.nom)}${ligne("IP", p.eq?.ip?.split("/")[0] ?? p.ip)}${reseau}
      ${estReseau(p) || !p.eq ? "" : ligne("État", ETATS[p.etat][1])}${ligne("Emplacement", p.info)}
      ${ligne("GPS", `${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`)}${ligne("Source", p.source)}</dl>
      ${modifiable ? `<div class="gps-actions"><button type="button" data-g="deplacer">Déplacer</button><button type="button" data-g="retirer">Retirer de la carte</button></div>` : ""}`;
    info.hidden = false;
  }

  /* ---------- placer à la main ---------- */

  /** Ouvre le panneau de placement, avec cet équipement choisi (sinon le premier non placé). */
  function ouvrirPlacement(nom?: string) {
    const st = site();
    if (!st) return;
    const places = new Set(st.points.map((p) => p.eq?.nom).filter(Boolean));
    const option = (e: { nom: string; genre: string }) => `<option value="${echap(e.nom)}"${e.nom === nom ? " selected" : ""}>${echap(e.nom)} · ${echap(e.genre)}</option>`;
    const non = st.aPlacer.filter((e) => !places.has(e.nom)), deja = st.aPlacer.filter((e) => places.has(e.nom));
    if (!st.aPlacer.length) { placement.innerHTML = `<b>Placer un équipement</b><p>Le site « ${echap(st.nom)} » n'a encore aucun équipement : importez ses relevés ou ajoutez-les d'abord.</p><div><button type="button" data-g="placer-fin">Fermer</button></div>`; placement.hidden = false; return; }
    placement.innerHTML = `<b>Placer un équipement · ${echap(st.nom)}</b>
      <select name="eq" aria-label="Équipement à placer">
        ${non.length ? `<optgroup label="Pas encore placés (${non.length})">${non.map(option).join("")}</optgroup>` : ""}
        ${deja.length ? `<optgroup label="Déjà placés : déplacer">${deja.map(option).join("")}</optgroup>` : ""}
      </select>
      <p><b>Cliquez sur la carte</b> à l'endroit de l'équipement, ou collez ses coordonnées (Google Maps : clic droit sur le lieu › copier les coordonnées).</p>
      <div class="gps-coords"><input name="coords" placeholder="48.8566, 2.3522" autocomplete="off" /><button type="button" data-g="placer-coords">Placer</button></div>
      <div><button type="button" class="primaire" data-g="placer-fin">Terminé</button></div>`;
    placement.hidden = false;
    svg.classList.add("placement");
  }
  function fermerPlacement() { placement.hidden = true; svg.classList.remove("placement"); }
  const equipementAPlacer = () => placement.querySelector<HTMLSelectElement>("[name=eq]")?.value ?? "";

  /** Pose l'équipement choisi, puis propose le suivant non placé. */
  function poser(lat: number, lon: number) {
    const nom = equipementAPlacer();
    if (!nom) return;
    choisi = { site: actif, nom };
    ctx.poser(actif, nom, lat, lon);   // l'outil enregistre, puis rappelle afficher()
    const st = site();
    const places = new Set(st?.points.map((p) => p.eq?.nom));
    const suivant = st?.aPlacer.find((e) => !places.has(e.nom))?.nom;
    ouvrirPlacement(suivant ?? nom);
  }

  // Souris : glisser pour se déplacer, molette et double-clic pour zoomer.
  let glisse: { x: number; y: number; bouge: boolean } | null = null;
  svg.addEventListener("pointerdown", (e) => { glisse = { x: e.clientX, y: e.clientY, bouge: false }; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener("pointermove", (e) => {
    if (!glisse) return;
    const dx = e.clientX - glisse.x, dy = e.clientY - glisse.y;
    if (!glisse.bouge && Math.hypot(dx, dy) < 4) return;
    glisse.bouge = true; svg.classList.add("saisi");
    cx -= dx / s; cy -= dy / s; glisse.x = e.clientX; glisse.y = e.clientY;
    redessiner();
  });
  svg.addEventListener("pointerup", (e) => {
    const clic = glisse && !glisse.bouge;
    glisse = null; svg.classList.remove("saisi");
    if (!clic) return;
    const g = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest<SVGGElement>("[data-site]");
    if (!placement.hidden && !g?.classList.contains("gps-cam")) {
      // Mode placement : le clic pose l'équipement choisi à cet endroit.
      const r = svg.getBoundingClientRect(), { w, h } = taille();
      poser(latDe(cy + (e.clientY - r.top - h / 2) / s), lonDe(cx + (e.clientX - r.left - w / 2) / s));
      return;
    }
    if (!g) { info.hidden = true; return; }
    const st = sites.find((x) => x.id === g.dataset.site)!;
    if (g.classList.contains("gps-site")) { cadrerSur(st.points); return; }
    const p = st.points.find((x) => nomDe(x) === g.dataset.nom)!;
    choisi = { site: st.id, nom: g.dataset.nom! };
    if (p.eq) ctx.choisir(st.id, p.eq.nom);
    montrerInfo(sites.find((x) => x.id === st.id) ?? st, p);
    redessiner();
  });
  svg.addEventListener("wheel", (e) => { e.preventDefault(); const r = svg.getBoundingClientRect(); zoomer(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  svg.addEventListener("dblclick", (e) => { const r = svg.getBoundingClientRect(); zoomer(2, e.clientX - r.left, e.clientY - r.top); });
  hote.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLElement>("[data-g]")?.dataset.g;
    if (a === "plus") zoomer(2);
    if (a === "moins") zoomer(0.5);
    if (a === "tous") cadrerSur(sites.flatMap((x) => x.points));
    if (a === "fermer") { info.hidden = true; choisi = null; redessiner(); }
    if (a === "importer") ctx.importer();
    if (a === "modele") ctx.modele();
    if (a === "placer") { videFerme = true; vide.hidden = true; legende.hidden = false; ouvrirPlacement(); }
    if (a === "placer-fin") fermerPlacement();
    if (a === "placer-coords") {
      const champ = placement.querySelector<HTMLInputElement>("[name=coords]")!;
      const ll = lirePaire(champ.value);
      if (!ll || Math.abs(ll[0]) > 90 || Math.abs(ll[1]) > 180) { champ.setCustomValidity("Coordonnées illisibles : par exemple 48.8566, 2.3522"); champ.reportValidity(); return; }
      champ.setCustomValidity("");
      poser(ll[0], ll[1]);
      // On va voir le point posé, d'assez près pour placer les suivants au clic.
      [cx, cy] = projeter(ll[0], ll[1]);
      if (largeurKm() > 2) s *= largeurKm() / 1.2;
      redessiner();
    }
    if (a === "deplacer" && choisi) { info.hidden = true; ouvrirPlacement(choisi.nom); }
    if (a === "retirer" && choisi) { const nom = choisi.nom; choisi = null; info.hidden = true; ctx.retirer(actif, nom); }
  });
  placement.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.target as HTMLElement).matches("[name=coords]")) { e.preventDefault(); placement.querySelector<HTMLButtonElement>("[data-g=placer-coords]")!.click(); }
    if (e.key === "Escape") { e.stopPropagation(); fermerPlacement(); }
  });
  new ResizeObserver(redessiner).observe(hote);

  return {
    /** Tous les sites (topologies) et le site ouvert. */
    afficher(tous: SiteGps[], ouvert: string) {
      fond();
      const premier = !pret, change = ouvert !== actif;
      sites = tous; actif = ouvert; pret = true;
      const aucun = !tous.some((x) => x.points.length);
      vide.hidden = !aucun || videFerme;
      legende.hidden = aucun && !videFerme;
      if (change && !placement.hidden) ouvrirPlacement();
      if (premier) this.cadrer(); else redessiner();
    },
    /** Le site ouvert s'il a des positions, sinon tous les sites, sinon la France. */
    cadrer() {
      const st = site();
      cadrerSur(st?.points.length ? st.points : sites.flatMap((x) => x.points));
    },
    /** Équipement choisi ailleurs (plan, recherche) : mis en évidence ici, et centré si demandé. */
    selectionner(id: string, nom: string | null, centrer = false) {
      const st = sites.find((x) => x.id === id);
      const p = nom ? st?.points.find((x) => x.eq?.nom === nom) : undefined;
      choisi = p && st ? { site: id, nom: p.eq!.nom } : null;
      if (p && st) {
        montrerInfo(st, p);
        if (centrer) { [cx, cy] = projeter(p.lat, p.lon); if (largeurKm() > KM_NOMS_CAMERAS) s *= largeurKm() / KM_NOMS_CAMERAS * 0.8; }
      } else info.hidden = true;
      redessiner();
    },
  };
}
export type VueGps = ReturnType<typeof creerVueGps>;
