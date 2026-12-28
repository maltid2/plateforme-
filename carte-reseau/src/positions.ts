/**
 * Positions GPS des caméras (et des autres équipements), lues dans un Excel
 * ou un CSV : une ligne par équipement, avec son nom ou son IP, sa latitude
 * et sa longitude. Elles sont gardées avec la topologie, puis rapprochées
 * des équipements de la carte (IP d'abord, puis nom) pour la vue « Carte GPS ».
 *
 * Une position GPS de caméra est une information sensible : elle reste sur
 * ce poste (stockage local, sauvegarde .json) et ne part jamais dans la
 * visionneuse exportée.
 */
import { cleLieu, memeLieu } from "./noms.ts";
import { branchement, etatDe, type EtatGenetec, type Genetec } from "./genetec.ts";
import type { Equipement, Inventaire } from "./saisie.ts";

/** `cap` : vers où regarde la caméra, en degrés (0 = nord, 90 = est), si l'Excel le dit. */
export type PointGps = { nom: string; ip: string; lat: number; lon: number; info: string; source: string; cap?: number };
export type Positions = { sources: { nom: string; date: string; lignes: number }[]; points: PointGps[] };

const plier = (s: string) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Une coordonnée seule : « 48.8566 », « 48,8566 », « 48°51'24.3"N », « 2° 21' 7,9'' E ». */
export function lireCoordonnee(v: string): number | null {
  const s = String(v ?? "").trim().replace(/[’′]/g, "'").replace(/[”″]|''/g, '"');
  if (!s) return null;
  const dms = s.match(/^([-+]?\d+(?:[.,]\d+)?)\s*°\s*(?:(\d+(?:[.,]\d+)?)\s*'\s*)?(?:(\d+(?:[.,]\d+)?)\s*"\s*)?([NSEWO])?$/i);
  if (dms) {
    const [d, m, sec] = [dms[1], dms[2], dms[3]].map((x) => Number((x ?? "0").replace(",", ".")));
    const val = Math.abs(d) + m / 60 + sec / 3600;
    return (d < 0 || /[SWO]/i.test(dms[4] ?? "") ? -1 : 1) * val;
  }
  const n = s.replace(/\s+/g, "").replace(",", ".");
  return /^[-+]?\d+(\.\d+)?$/.test(n) ? Number(n) : null;
}

/** Les deux à la fois, dans une seule case : « 48.8566, 2.3522 » (copié de Google Maps), « 48,8566, 2,3522 », « 48,85 ; 2,35 », « 48°51'N 2°21'E ». */
export function lirePaire(v: string): [number, number] | null {
  const s = String(v ?? "").trim().replace(/^[([{]\s*|\s*[)\]}]$/g, "");
  if (!s) return null;
  const dms = s.match(/^(.+?[NS])\s*[,;/]?\s*(.+?[EWO])$/i);
  if (dms && s.includes("°")) {
    const a = lireCoordonnee(dms[1]), b = lireCoordonnee(dms[2]);
    return a !== null && b !== null ? [a, b] : null;
  }
  const parts = s.includes(";") ? s.split(";") : s.match(/^\s*([-+]?\d+(?:[.,]\d+)?)[\s,]+([-+]?\d+(?:[.,]\d+)?)\s*$/)?.slice(1);
  if (!parts || parts.length !== 2) return null;
  const a = lireCoordonnee(parts[0]), b = lireCoordonnee(parts[1]);
  return a !== null && b !== null ? [a, b] : null;
}

/** Une orientation : « 135 », « 135° », « SE », « sud-est ». */
export function lireCap(v: string): number | undefined {
  const s = String(v ?? "").trim().toLowerCase().replace(",", ".");
  const n = s.match(/^(\d{1,3}(?:\.\d+)?)\s*(°|deg|degres|degrés)?$/);
  if (n) return Number(n[1]) <= 360 ? Number(n[1]) % 360 : undefined;
  const mot = s.replace(/nord/g, "n").replace(/sud/g, "s").replace(/ouest/g, "o").replace(/est/g, "e").replace(/w/g, "o").replace(/[^nseo]/g, "");
  const i = ["n", "ne", "e", "se", "s", "so", "o", "no"].indexOf(mot);
  return s && i >= 0 ? i * 45 : undefined;
}

/** Latitude et longitude plausibles ; inversées si l'Excel les a mises dans l'autre ordre (France : lat 41–52, lon −6–10). */
function ranger(lat: number, lon: number): [number, number] | null {
  const enFrance = (a: number, o: number) => a >= 41 && a <= 52 && o >= -6 && o <= 10;
  if (!enFrance(lat, lon) && enFrance(lon, lat)) return [lon, lat];
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon) ? [lat, lon] : null;
}

const COL = {
  nom: /^(nom|name|camera|cam|cameras|nomdelacamera|nomdelequipement|equipement|unite|unit|libelle|designation|nomcamera|cameraname|nomequipement|device|devicename|hostname)$/,
  ip: /^(ip|adresseip|ipaddress|addresseip|adresse|ipcamera)$/,
  lat: /^(lat|latitude|gpslat|latitudegps|latitudedd|y)$/,
  lon: /^(lon|lng|long|longitude|gpslon|gpslong|longitudegps|longitudedd|x)$/,
  // Une seule colonne pour les deux : « GPS », « Coordonnées », ou tout en-tête qui nomme latitude ET longitude (« LATITUDE ET LONGITUDE », « Lat/Long »).
  paire: /^(gps|pointgps|coord|coordonnee|coordonnees|coordonneegps|coordonneesgps|coordinates|gpscoordinates|position|positiongps|localisationgps)$|^(?=.*lat)(?=.*(lon|lng)).+$/,
  cap: /^(orientation|orientationfacultatif|azimut|azimuth|cap|direction|angle)$/,
  info: /^(emplacement|zone|localisation|lieu|batiment|commentaire|commentaires|remarque|description|site)$/,
};

/** La ligne d'en-tête (dans les 10 premières) et la place de chaque colonne. */
function entete(rows: string[][]) {
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const cases = rows[i].map(plier);
    const ou = (re: RegExp) => cases.findIndex((c) => re.test(c));
    const c = { nom: ou(COL.nom), ip: ou(COL.ip), lat: ou(COL.lat), lon: ou(COL.lon), paire: ou(COL.paire), info: ou(COL.info), cap: ou(COL.cap) };
    const coords = (c.lat >= 0 && c.lon >= 0) || c.paire >= 0;
    if (coords && (c.nom >= 0 || c.ip >= 0)) return { ligne: i, ...c };
  }
  return null;
}

/** Un tableau a-t-il des colonnes de positions GPS ? (pour le trier parmi les fichiers d'un dossier de relevés) */
export const estTableauPositions = (rows: string[][]) => !!entete(rows);

/**
 * Lit les positions d'un fichier (ses onglets) ; un nouvel import du même
 * fichier remplace l'ancien, un autre fichier s'ajoute (le plus récent l'emporte).
 */
export function lirePositions(tableaux: string[][][], source: string, avant?: Positions | null): { positions: Positions; msg: string } {
  const pts: PointGps[] = [];
  let sans = 0;
  for (const rows of tableaux) {
    const e = entete(rows);
    if (!e) continue;
    for (const r of rows.slice(e.ligne + 1)) {
      const cel = (i: number) => (i >= 0 ? String(r[i] ?? "").trim() : "");
      const nom = cel(e.nom), ip = cel(e.ip).replace(/\/\d+$/, "");
      if (!nom && !ip) continue;
      const brut: [number, number] | null = e.lat >= 0 && e.lon >= 0 && cel(e.lat)
        ? ((a, o) => (a !== null && o !== null ? [a, o] : null))(lireCoordonnee(cel(e.lat)), lireCoordonnee(cel(e.lon)))
        : lirePaire(cel(e.paire));
      const ll = brut && ranger(brut[0], brut[1]);
      if (!ll) { sans++; continue; }
      const cap = lireCap(cel(e.cap));
      pts.push({ nom, ip, lat: ll[0], lon: ll[1], info: cel(e.info), source, ...(cap === undefined ? {} : { cap }) });
    }
  }
  if (!pts.length) throw new Error(`« ${source} » : aucune position lue. Il faut une colonne Nom ou IP, et une colonne « Latitude, Longitude » (« 48.8566, 2.3522 ») ou deux colonnes Latitude et Longitude.`);
  const cle = (p: PointGps) => p.ip || plier(p.nom);
  const nouveaux = new Set(pts.map(cle));
  const garde = (avant?.points ?? []).filter((p) => p.source !== source && !nouveaux.has(cle(p)));
  return {
    positions: {
      sources: [...(avant?.sources ?? []).filter((s) => s.nom !== source), { nom: source, date: new Date().toISOString(), lignes: pts.length }],
      points: [...garde, ...pts],
    },
    msg: `${pts.length} position${pts.length > 1 ? "s" : ""}${sans ? ` (${sans} ligne${sans > 1 ? "s" : ""} sans coordonnées lisibles)` : ""}`,
  };
}

export type PointPlace = PointGps & {
  /** L'équipement de la carte réseau, s'il est retrouvé (par IP, puis par nom). */
  eq: Equipement | null;
  /** Un bâtiment (lieu) plutôt qu'un équipement : ses switchs et autres équipements réseau y sont, sans point GPS chacun. */
  lieu?: string;
  membres?: string[];
  switch?: string; port?: string;
  /** Position déduite des équipements branchés dessus, faute de point GPS. */
  estime?: boolean;
  /** L'état d'après Genetec, s'il y a un export. */
  etat: EtatGenetec;
};


const sansAccents = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const MOT_BATIMENT: Record<string, string> = {
  batiment: "Bâtiment", bat: "Bâtiment", bldg: "Bâtiment", building: "Bâtiment",
  immeuble: "Immeuble", pavillon: "Pavillon", pav: "Pavillon", bloc: "Bloc", aile: "Aile",
};
/** Un bâtiment nommé dans un texte : « Bat. A », « BAT-A », « Batiment 2 », « Building C » → « Bâtiment A » ; sinon "". */
export function batimentDans(texte: string): string {
  const m = sansAccents(String(texte ?? "")).match(/(?:^|[^a-z])(batiment|building|bldg|bat|immeuble|pavillon|pav|bloc|aile)\.?[\s_-]*(\d{1,3}[a-z]?|[a-z]\d{0,2}|[a-z]{2})(?![a-z0-9])/i);
  return m ? `${MOT_BATIMENT[m[1].toLowerCase()]} ${m[2].toUpperCase()}` : "";
}
/** Détail d'un emplacement, à retirer pour garder le bâtiment : local, baie, étage, salle… */
const DETAIL = /^(local|locaux|baie|armoire|coffret|salle|bureau|etage|niveau|r\s*[+-]\s*\d|rdc|rez|sous[\s-]?sol|ss\d|sas|placard|lt\b)/i;
/**
 * Le bâtiment écrit dans un emplacement : « Batiment A - local R+0 » → « Bâtiment A »,
 * « Parking - baie P1 » → « Parking ». Sans bâtiment reconnaissable, l'emplacement tel quel.
 */
export function batimentDe(emplacement: string): string {
  const t = String(emplacement ?? "").trim();
  const b = batimentDans(t);
  if (b) return b;
  const parts = t.split(/\s+[-–—/|]\s+|\s*[,(;]\s*/).filter(Boolean);
  return parts.length > 1 && DETAIL.test(sansAccents(parts[1])) ? parts[0] : t;
}

/**
 * Le bâtiment d'un équipement : reconnu dans son lieu (« Batiment A - local R+0 » → « Bâtiment A »),
 * sinon dans son nom (« SW-BAT-A »), sinon le site. Les switchs d'un même bâtiment sont ainsi regroupés.
 */
export const lieuDe = (e: Equipement) => {
  const b = e.point ? batimentDe(e.point) : batimentDans(e.nom);
  return b ? `${e.site} · ${b}` : e.site;
};

/** Les bâtiments de la carte réseau, chacun avec ses équipements (hors caméras, qui ont leur propre point GPS). */
export function lieux(inv: Inventaire): { nom: string; membres: string[] }[] {
  const par = new Map<string, string[]>();
  for (const e of inv.equipements) {
    if (e.genre === "camera" || !e.site) continue;
    const l = lieuDe(e);
    par.set(l, [...(par.get(l) ?? []), e.nom]);
  }
  return [...par].map(([nom, membres]) => ({ nom, membres }));
}

/**
 * Retrouve un bâtiment d'après le nom écrit dans l'Excel ou posé sur la carte : « Site B · Bâtiment 1 »,
 * « Bâtiment 1 », « BAT 1 », « Bat. 1 », l'emplacement relevé complet (« Batiment A - local R+0 ») ou « Site A ».
 */
function lieuxParNom(inv: Inventaire): (nom: string) => string | undefined {
  const m = new Map<string, string>(), doublons = new Set<string>(), ecrits = new Map<string, string>();
  const ajouter = (k: string, l: string) => { if (!k) return; if (m.has(k) && m.get(k) !== l) doublons.add(k); else m.set(k, l); };
  for (const e of inv.equipements) {
    if (e.genre === "camera" || !e.site) continue;
    const l = lieuDe(e), court = l.includes(" · ") ? l.slice(l.indexOf(" · ") + 3) : "";
    ajouter(cleLieu(l), l);
    [l, court, e.point ?? "", court ? "" : e.site].filter((x) => x).forEach((x) => { if (!doublons.has(cleLieu(x))) ecrits.set(x, l); });
    ajouter(cleLieu(court), l);
    if (e.point) ajouter(cleLieu(e.point), l);
    if (!court) ajouter(cleLieu(e.site), l);
  }
  doublons.forEach((k) => m.delete(k));   // un nom ambigu (même bâtiment dans deux sites) : seul le nom complet marche
  // Une faute de frappe : seulement si un seul bâtiment y ressemble.
  const parFaute = (nom: string) => { const l = [...new Set([...ecrits].filter(([e]) => memeLieu(e, nom)).map(([, x]) => x))]; return l.length === 1 ? l[0] : undefined; };
  return (nom) => {
    const i = nom.indexOf(" · "), site = i < 0 ? "" : nom.slice(0, i), reste = i < 0 ? nom : nom.slice(i + 3);
    return m.get(cleLieu(nom)) ?? m.get(cleLieu(`${site} ${batimentDe(reste)}`)) ?? m.get(cleLieu(batimentDe(nom))) ?? parFaute(nom);
  };
}

/** Rapproche les positions des équipements de la carte : switch et port de chaque caméra, état Genetec. */
export function placer(inv: Inventaire, pos?: Positions | null, g?: Genetec | null): PointPlace[] {
  if (!pos?.points.length) return [];
  const parIp = new Map<string, Equipement>(), parNom = new Map<string, Equipement>(), brancheDe = branchement(inv);
  inv.equipements.forEach((e) => {
    if (e.ip) parIp.set(e.ip.split("/")[0], e);
    parNom.set(plier(e.nom), e);
  });
  const etatPar = new Map<string, string>();
  g?.unites.forEach((u) => { if (u.ip) etatPar.set(u.ip, u.etat); u.nom.split(/\s*\/\s*/).forEach((n) => n && etatPar.set(plier(n), u.etat)); });
  const lieuPar = lieuxParNom(inv), membres = new Map(lieux(inv).map((l) => [l.nom, l.membres]));
  return pos.points.map((p) => {
    const eq = (p.ip && parIp.get(p.ip)) || parNom.get(plier(p.nom)) || null;
    const lieu = !eq && !p.ip ? lieuPar(p.nom) : undefined;
    if (lieu) return { ...p, eq: null, lieu, membres: membres.get(lieu) ?? [], etat: "inconnu" as EtatGenetec };
    const etat = etatDe(etatPar.get(eq?.ip?.split("/")[0] ?? p.ip) ?? etatPar.get(plier(eq?.nom ?? p.nom)) ?? "");
    return { ...p, eq, etat, ...(eq ? brancheDe(eq) : {}) };
  });
}

/**
 * Où est chaque équipement sur la carte : son propre point, sinon celui de son bâtiment.
 * Les caméras n'héritent pas du bâtiment : elles sont dehors, chacune à son endroit.
 */
export function ouSont(places: PointPlace[]): Map<string, { lat: number; lon: number; lieu?: string }> {
  const ou = new Map<string, { lat: number; lon: number; lieu?: string }>();
  for (const p of places) if (p.lieu) for (const n of p.membres ?? []) ou.set(n, { lat: p.lat, lon: p.lon, lieu: p.lieu });
  for (const p of places) if (p.eq) ou.set(p.eq.nom, { lat: p.lat, lon: p.lon });
  return ou;
}

const PAR_LES_CABLES = ["switch", "passerelle", "parefeu"];
/**
 * Les switchs (ou leurs bâtiments) sans point GPS : au milieu de ce qui est branché dessus, pour que les câbles se
 * voient quand même sur la carte. De proche en proche : un switch de cœur se place d'après les switchs déjà estimés.
 */
export function estimer(inv: Inventaire, places: PointPlace[]): PointPlace[] {
  const ou = ouSont(places), groupes = new Map<string, Equipement[]>(), voisins = new Map<string, string[]>();
  for (const l of inv.liaisons) for (const [a, b] of [[l.a, l.b], [l.b, l.a]]) voisins.set(a, [...(voisins.get(a) ?? []), b]);
  for (const e of inv.equipements) {
    if (!PAR_LES_CABLES.includes(e.genre) || ou.has(e.nom)) continue;
    const lieu = lieuDe(e), cle = lieu === e.site ? e.nom : lieu;
    groupes.set(cle, [...(groupes.get(cle) ?? []), e]);
  }
  const milieu = (v: number[]) => { const t = [...v].sort((a, b) => a - b), m = t.length >> 1; return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2; };
  const res: PointPlace[] = [];
  for (let reste = true; reste;) {
    reste = false;
    const tour: PointPlace[] = [];
    for (const [cle, eqs] of groupes) {
      const pts = eqs.flatMap((e) => voisins.get(e.nom) ?? []).flatMap((n) => ou.get(n) ?? []);
      if (!pts.length) continue;
      let lat = milieu(pts.map((p) => p.lat));
      const lon = milieu(pts.map((p) => p.lon));
      // Jamais posé exactement sur une caméra ou un autre switch : 40 m plus au sud, pour que les câbles se voient.
      while ([...ou.values(), ...tour].some((p) => Math.abs(p.lat - lat) < 1e-4 && Math.abs(p.lon - lon) < 1.5e-4)) lat -= 3.6e-4;
      const seul = cle === eqs[0].nom;
      tour.push({ nom: cle, ip: "", lat, lon, info: "", source: "Position estimée d'après ses câbles", eq: seul ? eqs[0] : null, ...(seul ? {} : { lieu: cle, membres: lieux(inv).find((l) => l.nom === cle)?.membres ?? [] }), estime: true, etat: "inconnu" });
      groupes.delete(cle);
      reste = true;
    }
    res.push(...tour);
    for (const [n, p] of ouSont(tour)) if (!ou.has(n)) ou.set(n, p);
  }
  return res;
}

/** Source des positions posées à la main sur la Carte GPS. */
export const PLACE_A_LA_MAIN = "Placé sur la carte";

/** Les positions sans celles qui désignent cet équipement (par IP ou par nom). */
function sans(inv: Inventaire, pos: Positions | null | undefined, nom: string): PointGps[] {
  const pts = pos?.points ?? [];
  const places = placer(inv, pos);
  return pts.filter((p, i) => places[i].eq?.nom !== nom && places[i].lieu !== nom && plier(p.nom) !== plier(nom));
}
const avecSources = (pos: Positions | null | undefined, points: PointGps[]): Positions => {
  const n = points.filter((p) => p.source === PLACE_A_LA_MAIN).length;
  const autres = (pos?.sources ?? []).filter((s) => s.nom !== PLACE_A_LA_MAIN && points.some((p) => p.source === s.nom));
  return { sources: n ? [...autres, { nom: PLACE_A_LA_MAIN, date: new Date().toISOString(), lignes: n }] : autres, points };
};

/** Pose (ou déplace) un équipement, ou un bâtiment (ses switchs le suivent), à ces coordonnées. */
export function poserPoint(inv: Inventaire, pos: Positions | null | undefined, nom: string, lat: number, lon: number): Positions {
  const eq = inv.equipements.find((e) => e.nom === nom);
  const cap = placer(inv, pos).find((p) => p.eq?.nom === nom)?.cap;   // déplacée, une caméra regarde toujours du même côté
  const point: PointGps = { nom, ip: eq?.ip?.split("/")[0] ?? "", lat, lon, info: eq ? eq.point ?? "" : "Bâtiment", source: PLACE_A_LA_MAIN, ...(cap === undefined ? {} : { cap }) };
  return avecSources(pos, [...sans(inv, pos, nom), point]);
}

/** Retire la position d'un équipement. */
export function retirerPoint(inv: Inventaire, pos: Positions | null | undefined, nom: string): Positions {
  return avecSources(pos, sans(inv, pos, nom));
}
