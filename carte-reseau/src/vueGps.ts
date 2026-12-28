/**
 * Carte GPS : tous les sites et leurs équipements sur un fond de carte
 * intégré (départements de France, communes d'Île-de-France). De près, le
 * fond IGN du site (Plan IGN : rues, bâtiments, cours d'eau ; ou photo
 * aérienne) s'il a été préparé et importé : tuiles gardées sur ce poste,
 * rien ne se télécharge.
 *
 * Le fond est gris par défaut (« Neutre ») : seuls le matériel, les câbles et
 * les zones filmées sont en couleur. De loin, un repère par site ; de près,
 * chaque caméra avec son image (cerclée d'orange et marquée « ! » si elle est
 * hors ligne à l'export) et chaque bâtiment avec ses switchs, reliés par leur
 * câble : un clic donne le switch et le port.
 * On peut aussi placer, déplacer ou retirer un équipement à la main : clic
 * sur la carte, ou coordonnées collées depuis Google Maps.
 */
import FONDS from "./fonds-carte.json";
import { imagePetite, materielDe } from "./materiel.ts";
import { lirePaire, type PointPlace } from "./positions.ts";
import { icone } from "./ui/icones.ts";
import { coinTuile, coteTuile, tuilesAVoir, zoomPour, type Couche, type Manifeste } from "./tuiles.ts";

/** `aPlacer` : les équipements du site qu'on peut poser sur la carte. */
type Point = { lat: number; lon: number };
export type SiteGps = {
  id: string; nom: string; points: PointPlace[];
  /** Date de l'export Genetec ou Milestone (« le … à … ») : l'état des caméras vaut à ce moment-là. */
  dateEtat: string;
  /** En direct (relais) : port de chaque caméra allumé ou coupé ; null hors temps réel. */
  direct: Map<string, boolean> | null;
  aPlacer: { nom: string; genre: string }[];
  /** Les bâtiments, chacun avec ses switchs et autres équipements réseau. */
  lieux: { nom: string; membres: string[] }[];
  /** Où est chaque équipement : son point, ou celui de son bâtiment. */
  ou: Map<string, { lat: number; lon: number; lieu?: string }>;
  /** Tous les câbles du site, tracés entre les équipements (ou bâtiments) placés ; `camera` : l'un des bouts est une caméra. */
  cables: { a: string; b: string; /** « CAM-1 est branchée sur SW-A, port 5… » */ phrase: string; fibre: boolean; camera: boolean }[];
  /** Nombre de caméras branchées sur chaque équipement réseau, placées ou non. */
  cameras: Map<string, number>;
};
export type ContexteGps = {
  /** Clic sur un équipement de la carte réseau : ouvre son site et sa fiche. */
  choisir: (site: string, nom: string) => void;
  /** Pose (ou déplace) un équipement du site à ces coordonnées. */
  poser: (site: string, nom: string, lat: number, lon: number) => void;
  retirer: (site: string, nom: string) => void;
  importer: () => void;
  modele: () => void;
  /** Demande le plan net (près des caméras, ou du centre de la vue). */
  carteNette: (ici: { lat: number; lon: number }) => void;
  /** Les fonds IGN importés (un par site), et une de leurs tuiles en image locale. */
  fonds: () => (Manifeste & { id: string })[];
  tuile: (id: string, c: Couche, z: number, x: number, y: number) => Promise<string | null>;
};
const CLE_FOND = "carte-reseau:fond-gps";
const FONDS_CARTE = { neutre: "Neutre", couleur: "Couleur", photo: "Photo aérienne", aucun: "Sans fond" };
type FondCarte = keyof typeof FONDS_CARTE;
/** Sans aucune position : l'Île-de-France. */
const IDF = { y: [48.12, 49.24], x: [1.45, 3.56] };

const NS = "http://www.w3.org/2000/svg";
const R = 6378137;
/** Mercator : les formes restent justes à toutes les échelles (unités : mètres à l'équateur). */
const projeter = (lat: number, lon: number): [number, number] =>
  [R * lon * Math.PI / 180, -R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
const latDe = (y: number) => (2 * Math.atan(Math.exp(-y / R)) - Math.PI / 2) * 180 / Math.PI;
const lonDe = (x: number) => x / R * 180 / Math.PI;

/** De loin (vue plus large que ce seuil, en km), un repère par site. */
const KM_SITES = 25;
const KM_COMMUNES = 220, KM_NOMS_COMMUNES = 30, KM_NOMS_SWITCHS = 6, KM_NOMS_CAMERAS = 1.5, KM_IMAGES = 2.5;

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
  "hors ligne": ["g-fige", "Hors ligne à l'export"], "en ligne": ["g-inconnu", "En ligne à l'export"],
  autre: ["g-fige", "À vérifier à l'export"], inconnu: ["g-inconnu", "Caméra"],
};
/** Vert et rouge : seulement en direct (relais du site), port de la caméra allumé ou coupé. */
const DIRECT = { allume: ["g-ok", "Port allumé (direct)"], coupe: ["g-hs", "Port coupé (direct)"] };
const RESEAU = ["switch", "passerelle", "parefeu", "borne"];
const nomDe = (p: PointPlace) => p.eq?.nom ?? p.lieu ?? (p.nom || p.ip);
const estReseau = (p: PointPlace) => RESEAU.includes(p.eq?.genre ?? "");
const portDirect = (st: SiteGps, p: PointPlace) => { const d = p.eq && st.direct?.get(p.eq.nom); return d === undefined || d === null ? null : d ? DIRECT.allume : DIRECT.coupe; };
const classe = (st: SiteGps, p: PointPlace) => (p.lieu ? "g-batiment" : !p.eq ? "g-absent" : estReseau(p) ? "g-reseau" : (portDirect(st, p) ?? ETATS[p.etat])[0]);
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

export function creerVueGps(hote: HTMLElement, ctx: ContexteGps) {
  let deps: Zone[] | null = null, communes: Zone[] = [];
  let sites: SiteGps[] = [], actif = "";
  let choisi: { site: string; nom: string } | null = null;
  // Vue : centre (unités Mercator) et échelle (pixels par unité).
  let cx = 0, cy = 0, s = 1, pret = false, videFerme = false;

  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "gps-svg");
  const gFond = document.createElementNS(NS, "g"), gCommunes = document.createElementNS(NS, "g"), gTuiles = document.createElementNS(NS, "g"), gDessus = document.createElementNS(NS, "g");
  gFond.setAttribute("class", "gps-deps"); gCommunes.setAttribute("class", "gps-communes"); gTuiles.setAttribute("class", "gps-tuiles");
  svg.append(gFond, gCommunes, gTuiles, gDessus);
  // Fond choisi, retenu sur ce poste. « Neutre » et « Couleur » sont le même Plan IGN : le gris est fait à l'affichage.
  let fondChoisi: FondCarte = "neutre";
  try { const v = localStorage.getItem(CLE_FOND); if (v && v in FONDS_CARTE) fondChoisi = v as FondCarte; } catch { /* par défaut : neutre */ }
  // Tuiles déjà lues (adresse blob:), null si absente, ou lecture en cours.
  const images = new Map<string, string | null | Promise<void>>();
  const div = (className: string, innerHTML = "", hidden = false) => Object.assign(document.createElement("div"), { className, innerHTML, hidden });
  const bandeau = div("gps-bandeau", `${icone("cadenas")}Positions gardées sur ce poste, à ne pas diffuser`);
  const commandes = div("filtres gps-commandes", `<button type="button" data-g="tous" title="Voir tous les sites">Tous les sites</button><button type="button" data-g="placer" title="Poser un équipement sur la carte (clic ou coordonnées)">Placer…</button><button type="button" data-g="cables" aria-pressed="true" title="Afficher ou masquer les câbles">Câbles</button>
    <span class="gps-couches" role="group" aria-label="Fond de carte" hidden>${Object.entries(FONDS_CARTE).map(([c, t]) => `<button type="button" data-g="fond-${c}" aria-pressed="false">${t}</button>`).join("")}</span>`);
  const legende = div("gps-legende", Object.values({ hors: ETATS["hors ligne"], ...(document.body.classList.contains("temps-reel") ? DIRECT : {}), absent: ["g-absent", "Pas sur la carte réseau"] })
    .map(([c, t]) => `<span><i class="gps-pt ${c}"></i>${t}</span>`).join("") + `<span><i class="gps-trait"></i>Cuivre</span><span><i class="gps-trait fibre"></i>Fibre</span><span><i class="gps-trait champ"></i>Zone filmée (si l'orientation est connue)</span><small class="gps-attrib">Contours : IGN / INSEE, Licence Ouverte</small>`);
  const echelle = div("gps-echelle");
  const info = div("gps-info", "", true);
  const placement = div("gps-placer", "", true);
  const vide = div("gps-vide", `<button type="button" data-g="vide-fermer" title="Masquer" aria-label="Masquer">×</button><b>Aucune position GPS</b><p>Un Excel ou un CSV avec, pour chaque caméra, son <b>nom</b> ou son <b>IP</b> et ses coordonnées « 48.8566, 2.3522 » (copiées de Google Maps), dans une colonne ou deux. Pour les switchs, une ligne par <b>bâtiment</b> suffit : ils le suivent. Le fichier peut aussi être rangé dans le dossier des relevés du site. Ou bien placez les bâtiments et les caméras sur la carte.</p>
    <div><button type="button" class="primaire" data-g="importer">Importer les positions</button><button type="button" data-g="modele">Modèle à remplir (.csv)</button><button type="button" data-g="placer">Placer à la main</button></div>`, true);
  // Aucun fond de carte sur ce poste : on dit comment avoir les rues et les bâtiments (sans Internet ensuite).
  const appel = div("gps-appel", "<b>Pas encore de rues ni de bâtiments sur ce poste.</b> Une seule fois, sur un PC qui a Internet : <b>Scripts › Préparer la carte</b>, choix « Toute l'Île-de-France ». Puis <b>Importer › Fond de carte</b> : la carte de toute la région s'affiche ensuite sans connexion, pour tous les sites.", true);
  // Zoom plus fort que les images de ce poste : on le dit, et on propose le détail.
  const flou = div("gps-appel", `<b>Fond agrandi, donc flou.</b> La carte de ce poste s'arrête à ce niveau de détail. <button type="button" class="primaire" data-g="nette">Avoir la carte nette</button> <button type="button" data-g="flou-fermer">Masquer</button>`, true);
  let flouFerme = false, cablesVus = true, sansCablesFerme = false;
  // Des caméras placées mais aucun câble connu : on dit d'où ils viennent.
  const sansCables = div("gps-appel", `<b>Aucun câble à tracer pour l'instant.</b> L'outil ne sait pas encore sur quel switch sont vos caméras. Importez le <b>relevé des switchs</b>, ou ajoutez les colonnes <b>Switch</b> et <b>Port</b> à votre Excel. <button type="button" data-g="sans-cables-fermer">Masquer</button>`, true);
  hote.append(svg, bandeau, commandes, legende, echelle, info, placement, vide, appel, flou, sansCables);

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

  const lecturesEnCours = () => [...images.values()].some((v) => v instanceof Promise);
  /** Le fond IGN des sites visibles : images des tuiles, lues sur ce poste au fur et à mesure. */
  function tuiles(w: number, h: number): boolean {
    const boutons = commandes.querySelector<HTMLElement>(".gps-couches")!;
    const liste = ctx.fonds();
    boutons.hidden = !liste.length;
    boutons.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.g === `fond-${fondChoisi}`)));
    svg.dataset.fond = fondChoisi;
    flou.hidden = true;
    if (fondChoisi === "aucun" || !liste.length) { gTuiles.innerHTML = ""; return false; }
    const couche: Couche = fondChoisi === "photo" ? "photo" : "plan";
    const vue = { x0: cx - w / 2 / s, x1: cx + w / 2 / s, y0: cy - h / 2 / s, y1: cy + h / 2 / s };
    let html = "", vu = false, net = 0;   // net : le zoom le plus fin affiché au centre
    for (const f of liste) for (const t of tuilesAVoir(f, couche, vue, s)) {
      const k = `${f.id}/${t.couche}/${t.z}/${t.x}/${t.y}`, im = images.get(k);
      if (im === undefined) {
        images.set(k, ctx.tuile(f.id, t.couche, t.z, t.x, t.y).then((u) => { images.set(k, u); if (u) redessiner(); }).catch(() => { images.set(k, null); }).finally(() => { if (!lecturesEnCours()) redessiner(); }));
        continue;
      }
      if (typeof im !== "string") continue;
      const [x, y] = coinTuile(t.z, t.x, t.y), c = coteTuile(t.z) * s;
      const [px, py] = ecran(x, y);
      // Un demi-pixel de plus : pas de fines lignes entre les tuiles.
      html += `<image href="${im}" x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${(c + 0.6).toFixed(1)}" height="${(c + 0.6).toFixed(1)}" preserveAspectRatio="none"/>`;
      vu = true;
      if (px <= w / 2 && px + c >= w / 2 && py <= h / 2 && py + c >= h / 2) net = Math.max(net, t.z);
    }
    // Plus de 2 fois agrandi : le texte du plan bave.
    flou.hidden = flouFerme || couche !== "plan" || !net || zoomPour(s) - net < 1.3 || lecturesEnCours();
    gTuiles.innerHTML = html;
    // Mémoire : au-delà de 1500 tuiles lues, on libère les plus anciennes.
    if (images.size > 1500) for (const [k, v] of [...images].slice(0, 500)) { if (typeof v === "string") URL.revokeObjectURL(v); images.delete(k); }
    return vu;
  }

  let attente = 0;
  const redessiner = () => { if (!attente) attente = requestAnimationFrame(() => { attente = 0; dessiner(); }); };

  function dessiner() {
    if (!pret) return;
    const { w, h } = taille(), km = largeurKm();
    const t = `translate(${w / 2 - cx * s} ${h / 2 - cy * s}) scale(${s})`;
    gFond.setAttribute("transform", t); gCommunes.setAttribute("transform", t);
    const avecFond = tuiles(w, h);
    appel.hidden = ctx.fonds().length > 0;
    // Fond IGN affiché : il porte déjà les noms des rues et des communes.
    gCommunes.style.display = km < KM_COMMUNES && !avecFond ? "" : "none";
    legende.querySelector(".gps-attrib")!.textContent = avecFond ? `Fond : ${fondChoisi === "photo" ? "photo aérienne IGN (BD ORTHO)" : "Plan IGN"}, Licence Ouverte` : "Contours : IGN / INSEE, Licence Ouverte";
    // De près, le fond prend la couleur des terres : les contours simplifiés laissent sinon de fins interstices.
    svg.classList.toggle("proche", km < KM_COMMUNES);
    const ouvert = site();
    sansCables.hidden = sansCablesFerme || !appel.hidden || !flou.hidden || km > KM_SITES || !ouvert?.points.length || ouvert.cables.length > 0;
    const dedans = (x: number, y: number, m = 40) => x > -m && y > -m && x < w + m && y < h + m;
    const zoneNom = (z: Zone) => { const [x, y] = ecran(z.cx, z.cy); return dedans(x, y, 0) ? `<text class="gps-nom-zone" x="${x}" y="${y}">${echap(z.n)}</text>` : ""; };
    let html = "";
    // Noms des départements (vue large) ou des communes (vue proche).
    if (km > KM_COMMUNES && km < 2500) html += deps!.map(zoneNom).join("");
    if (km < KM_NOMS_COMMUNES && !avecFond) html += communes.map(zoneNom).join("");
    if (km > KM_SITES) {
      for (const st of sites) {
        if (!st.points.length) continue;
        const [x, y] = ecran(...centre(st.points));
        if (!dedans(x, y)) continue;
        const hs = st.points.filter((p) => p.eq && p.etat === "hors ligne").length;
        const r = 9 + Math.min(10, Math.sqrt(st.points.length));
        html += `<g class="gps-site${st.id === actif ? " actif" : ""}${hs ? " a-hs" : ""}" data-site="${st.id}" transform="translate(${x} ${y})">
          <circle r="${r}"/><text class="gps-compte" dy="4">${st.points.filter((p) => !p.estime).length}</text>
          <text class="gps-nom-site" y="${-r - 5}">${echap(st.nom)}${hs ? ` · ${hs} hors ligne` : ""}</text></g>`;
      }
    } else {
      const trait = (classe: string, a: Point, b: Point, titre = "") => {
        const [x1, y1] = ecran(...projeter(a.lat, a.lon)), [x2, y2] = ecran(...projeter(b.lat, b.lon));
        return `<line class="${classe}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${titre ? `<title>${echap(titre)}</title>` : ""}</line>`;
      };
      for (const st of sites) {
        const vu = choisi?.site === st.id ? choisi.nom : "";
        // Un trait par câble, les liens entre switchs par-dessus ceux des caméras ; un seul par paire de bâtiments.
        const faits = new Set<string>(), survols = new Map<string, { a: Point; b: Point; phrases: string[] }>();
        for (const c of cablesVus ? [...st.cables].sort((a, b) => Number(b.camera) - Number(a.camera)) : []) {
          const a = st.ou.get(c.a), b = st.ou.get(c.b);
          if (!a || !b || (a.lat === b.lat && a.lon === b.lon)) continue;
          const k = [[a.lat, a.lon].join(), [b.lat, b.lon].join()].sort().join();
          survols.set(k, { a, b, phrases: [...(survols.get(k)?.phrases ?? []), c.phrase] });
          const voir = !!vu && [c.a, c.b, a.lieu, b.lieu].includes(vu);
          if (faits.has(k) && !voir) continue;
          faits.add(k);
          html += trait("gps-halo", a, b) + trait(`gps-cable${c.camera ? " camera" : ""}${c.fibre ? " fibre" : ""}${voir ? " vu" : ""}`, a, b);
        }
        // Au survol d'un câble : qui est branché où, en toutes lettres.
        for (const { a, b, phrases: l } of survols.values()) html += trait("gps-prise", a, b, l.slice(0, 8).join("\n") + (l.length > 8 ? `\n… et ${l.length - 8} autres` : ""));
      }
      for (const st of sites) for (const p of st.points) {
        const [x, y] = ecran(...projeter(p.lat, p.lon));
        if (!dedans(x, y)) continue;
        const sel = choisi?.site === st.id && choisi.nom === nomDe(p);
        const reseau = estReseau(p), images = km < KM_IMAGES;
        const debut = `<g class="gps-cam ${classe(st, p)}${p.estime ? " estime" : ""}${sel ? " choisi" : ""}${images ? " avec-image" : ""}" data-site="${st.id}" data-nom="${echap(nomDe(p))}" transform="translate(${x} ${y})">`;
        if (images && p.lieu) { html += debut + carteBatiment(st, p) + "</g>"; continue; }
        if (images && p.eq) {
          // Le matériel dessiné ; hors ligne, cerclé d'orange et marqué « ! ».
          const hs = classe(st, p) === "g-fige" || classe(st, p) === "g-hs";
          if (p.cap !== undefined && p.eq.genre === "camera") {
            const r = Math.max(46, 30 / Math.cos(p.lat * Math.PI / 180) * s), a = (d: number) => `${(Math.sin((p.cap! + d) * Math.PI / 180) * r).toFixed(1)} ${(-Math.cos((p.cap! + d) * Math.PI / 180) * r).toFixed(1)}`;
            html += `<path class="gps-champ" transform="translate(${x} ${y})" d="M0 0L${a(-35)}A${r} ${r} 0 0 1 ${a(35)}Z"/>`;
          }
          html += `${debut}<circle r="20"/><image href="${imagePetite(materielDe(p.eq))}" x="-16" y="-11" width="32" height="22"/>
            ${hs ? `<circle class="gps-alerte" cx="15" cy="-15" r="8"/><text class="gps-signe" x="15" y="-11">!</text>` : ""}
            ${sel || km < KM_NOMS_CAMERAS || reseau ? `<text class="gps-nom" y="34">${echap(nomDe(p))}</text>` : ""}</g>`;
          continue;
        }
        const k = p.lieu ? 10 : sel ? 8 : reseau ? 7 : 6;
        const nomVisible = sel || km < KM_NOMS_CAMERAS || ((reseau || p.lieu) && km < KM_NOMS_SWITCHS);
        // Bâtiment : une maison, avec le nombre d'équipements réseau qu'il abrite.
        const forme = p.lieu ? `<path d="M${-k} -1L0 ${-k - 1}L${k} -1V${k}H${-k}Z"/><text class="gps-compte" dy="${k / 2 + 2}">${p.membres?.length ?? 0}</text>`
          : reseau ? `<rect x="${-k}" y="${-k}" width="${2 * k}" height="${2 * k}" rx="2"/>` : `<circle r="${k}"/>`;
        html += `${debut}
          ${forme}${nomVisible ? `<text x="${k + 4}" dy="4">${echap(nomDe(p))}</text>` : ""}</g>`;
      }
    }
    gDessus.innerHTML = html;
    regle(km);
  }

  /** De près, un bâtiment : une étiquette avec son switch, son nom, et ses caméras hors ligne. */
  function carteBatiment(st: SiteGps, p: PointPlace): string {
    const dedans = new Set(p.membres), nom = p.lieu!.includes(" · ") ? p.lieu!.slice(p.lieu!.indexOf(" · ") + 3) : p.lieu!;
    const sw = (p.membres ?? []).filter((m) => st.aPlacer.find((e) => e.nom === m)?.genre === "switch").length;
    const hs = st.points.filter((x) => x.switch && dedans.has(x.switch) && x.etat === "hors ligne").length;
    const dit = [sw ? pluriel(sw, "switch") : pluriel(p.membres?.length ?? 0, "équipement"), hs ? `${hs} hors ligne` : ""].filter(Boolean).join(", ");
    const court = nom.length > 22 ? `${nom.slice(0, 21)}…` : nom, w = Math.max(court.length * 7.4, dit.length * 6.3) + 74;
    return `<path class="gps-pied" d="M-6 -12L0 -1L6 -12Z"/><rect x="${-w / 2}" y="-58" width="${w}" height="46" rx="6"/><rect class="gps-bord" x="${-w / 2}" y="-58" width="4" height="46" rx="2"/>
      <image href="${imagePetite("switch")}" x="${-w / 2 + 11}" y="-50" width="44" height="30"/>
      <text class="gps-titre" x="${-w / 2 + 62}" y="-38">${echap(court)}</text><text class="gps-dit${hs ? " hs" : ""}" x="${-w / 2 + 62}" y="-21">${dit}</text>`;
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
    const [haut, bas, gauche, droite] = [130, 60, 100, 100];
    const xy = pts.length ? pts.map((p) => projeter(p.lat, p.lon)) : [projeter(IDF.y[0], IDF.x[0]), projeter(IDF.y[1], IDF.x[1])];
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
    if (p.lieu) {
      // Un bâtiment : ses équipements réseau, et les caméras qui y sont branchées.
      const dedans = new Set(p.membres);
      const cams = st.points.filter((x) => x.switch && dedans.has(x.switch));
      const hs = cams.filter((x) => x.etat === "hors ligne").length;
      const branchees = (p.membres ?? []).reduce((n, m) => n + (st.cameras.get(m) ?? 0), 0);
      reseau = `<dt>Équipements</dt><dd>${(p.membres ?? []).map((n) => `<b>${echap(n)}</b>`).join(", ") || "aucun"}</dd>
        ${ligne("Caméras", branchees ? `${branchees} branchées, ${cams.length} placées${hs ? `, ${hs} hors ligne` : ""}` : "aucune branchée")}`;
    } else if (estReseau(p)) {
      // Un switch : ses caméras branchées, et combien sont placées / hors ligne.
      const cams = st.points.filter((x) => x.switch === p.eq!.nom);
      const hs = cams.filter((x) => x.etat === "hors ligne").length;
      reseau = ligne("Caméras placées", `${cams.length}${hs ? ` dont ${hs} hors ligne` : ""}`);
    } else if (p.switch) reseau = `<dt>Branchée sur</dt><dd><b>${echap(p.switch)}</b>${p.port ? ` port ${echap(p.port)}` : ""}</dd>`;
    else reseau = ligne("Réseau", p.eq ? "branchement inconnu" : "absente de la carte réseau");
    const modifiable = st.id === actif && (p.eq || p.lieu);
    // La fiche, à droite, dit déjà le reste : ici, seulement ce qui concerne la carte.
    const surFiche = st.id === actif && !!p.eq;
    info.innerHTML = `<button type="button" class="gps-fermer" data-g="fermer" aria-label="Fermer">×</button>
      <b>${echap(nomDe(p))}</b><dl>
      ${surFiche ? "" : `${ligne("Site", st.nom)}${ligne("IP", p.eq?.ip?.split("/")[0] ?? p.ip)}${reseau}`}
      ${estReseau(p) || !p.eq || surFiche ? "" : `${ligne("En direct", portDirect(st, p)?.[1])}${p.etat === "inconnu" ? "" : ligne("État vidéo", `${ETATS[p.etat][1]}${st.dateEtat ? ` ${st.dateEtat}` : ""}`)}`}${p.lieu ? "" : ligne("Emplacement", p.info)}
      ${ligne("Orientation", p.cap === undefined ? "" : `${Math.round(p.cap)}°`)}${ligne("GPS", `${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`)}${ligne("Source", p.source)}</dl>
      ${modifiable ? `<div class="gps-actions"><button type="button" data-g="deplacer">${p.estime ? "Placer au bon endroit" : "Déplacer"}</button>${p.estime ? "" : `<button type="button" data-g="retirer">Retirer de la carte</button>`}</div>` : ""}`;
    info.hidden = false;
  }

  /* ---------- placer à la main ---------- */

  /** Ouvre le panneau de placement, avec cet équipement choisi (sinon le premier non placé). */
  function ouvrirPlacement(nom?: string) {
    const st = site();
    if (!st) return;
    const a = aPlacer(st);
    const option = (e: { nom: string; genre: string }) => `<option value="${echap(e.nom)}"${e.nom === nom ? " selected" : ""}>${echap(e.nom)} · ${echap(e.genre)}</option>`;
    const groupe = (titre: string, l: { nom: string; genre: string }[]) => (l.length ? `<optgroup label="${echap(titre)} (${l.length})">${l.map(option).join("")}</optgroup>` : "");
    if (!st.aPlacer.length) { placement.innerHTML = `<b>Placer un équipement</b><p>Le site « ${echap(st.nom)} » n'a encore aucun équipement : importez ses relevés ou ajoutez-les d'abord.</p><div><button type="button" data-g="placer-fin">Fermer</button></div>`; placement.hidden = false; return; }
    placement.innerHTML = `<b>Placer un équipement · ${echap(st.nom)}</b>
      <select name="eq" aria-label="Équipement à placer">
        ${groupe("Bâtiments à placer : leurs switchs suivent", a.batiments)}${groupe("Caméras à placer", a.cameras)}
        ${groupe("Déjà placés : déplacer", a.places)}${groupe("Équipement à part de son bâtiment (facultatif)", a.autres)}
      </select>
      <p><b>Cliquez sur la carte</b> à l'endroit choisi, ou collez ses coordonnées (Google Maps : clic droit sur le lieu › copier les coordonnées). Pour un bâtiment, visez son entrée ou son local technique.</p>
      <div class="gps-coords"><input name="coords" placeholder="48.8566, 2.3522" autocomplete="off" /><button type="button" data-g="placer-coords">Placer</button></div>
      <div><button type="button" class="primaire" data-g="placer-fin">Terminé</button></div>`;
    placement.hidden = false;
    svg.classList.add("placement");
  }
  /** Ce qui reste à placer : les bâtiments d'abord (un clic place tous leurs switchs), puis les caméras. */
  function aPlacer(st: SiteGps) {
    const propres = new Set(st.points.filter((p) => !p.estime).map(nomDe));
    const bat = st.lieux.map((l) => ({ nom: l.nom, genre: `bâtiment, ${pluriel(l.membres.length, "équipement")}` }));
    return {
      batiments: bat.filter((b) => !propres.has(b.nom)),
      cameras: st.aPlacer.filter((e) => e.genre === "camera" && !propres.has(e.nom)),
      places: [...bat, ...st.aPlacer].filter((e) => propres.has(e.nom)),
      autres: st.aPlacer.filter((e) => e.genre !== "camera" && !propres.has(e.nom)),
    };
  }
  function fermerPlacement() { placement.hidden = true; svg.classList.remove("placement"); }
  const equipementAPlacer = () => placement.querySelector<HTMLSelectElement>("[name=eq]")?.value ?? "";

  /** Pose l'équipement choisi, puis propose le suivant non placé. */
  function poser(lat: number, lon: number) {
    const nom = equipementAPlacer();
    if (!nom) return;
    choisi = { site: actif, nom };
    ctx.poser(actif, nom, lat, lon);   // l'outil enregistre, puis rappelle afficher()
    const st = site(), a = st && aPlacer(st);
    ouvrirPlacement(a?.batiments[0]?.nom ?? a?.cameras[0]?.nom ?? nom);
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
    if (a === "tous") cadrerSur(sites.flatMap((x) => x.points));
    if (a === "fermer") { info.hidden = true; choisi = null; redessiner(); }
    if (a?.startsWith("fond-")) {
      fondChoisi = a.slice(5) as FondCarte;
      try { localStorage.setItem(CLE_FOND, fondChoisi); } catch { /* choix non retenu */ }
      redessiner();
    }
    if (a === "importer") ctx.importer();
    if (a === "modele") ctx.modele();
    if (a === "nette") ctx.carteNette({ lat: latDe(cy), lon: cx / R * 180 / Math.PI });
    if (a === "sans-cables-fermer") { sansCablesFerme = true; redessiner(); }
    if (a === "cables") { cablesVus = !cablesVus; commandes.querySelector("[data-g=cables]")!.setAttribute("aria-pressed", String(cablesVus)); redessiner(); }
    if (a === "flou-fermer") { flouFerme = true; flou.hidden = true; }
    if (a === "vide-fermer") { videFerme = true; vide.hidden = true; legende.hidden = false; }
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
    zoomer(f: number) { zoomer(f); },
    /** Équipement choisi ailleurs (plan, recherche) : mis en évidence ici, et centré si demandé. */
    selectionner(id: string, nom: string | null, centrer = false) {
      const st = sites.find((x) => x.id === id);
      // Un switch sans point à lui : c'est son bâtiment qu'on montre.
      const lieu = nom ? st?.ou.get(nom)?.lieu : undefined;
      const p = nom ? st?.points.find((x) => x.eq?.nom === nom) ?? (lieu ? st?.points.find((x) => x.lieu === lieu) : undefined) : undefined;
      choisi = p && st ? { site: id, nom: nomDe(p) } : null;
      if (p && st) {
        montrerInfo(st, p);
        if (centrer) { [cx, cy] = projeter(p.lat, p.lon); if (largeurKm() > KM_NOMS_CAMERAS) s *= largeurKm() / KM_NOMS_CAMERAS * 0.8; }
      } else info.hidden = true;
      redessiner();
    },
  };
}
export type VueGps = ReturnType<typeof creerVueGps>;
