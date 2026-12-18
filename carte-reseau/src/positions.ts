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
import { etatDe, type EtatGenetec, type Genetec } from "./genetec.ts";
import type { Equipement, Inventaire } from "./saisie.ts";

export type PointGps = { nom: string; ip: string; lat: number; lon: number; info: string; source: string };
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

/** Latitude et longitude plausibles ; inversées si l'Excel les a mises dans l'autre ordre (France : lat 41–52, lon −6–10). */
function ranger(lat: number, lon: number): [number, number] | null {
  const enFrance = (a: number, o: number) => a >= 41 && a <= 52 && o >= -6 && o <= 10;
  if (!enFrance(lat, lon) && enFrance(lon, lat)) return [lon, lat];
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon) ? [lat, lon] : null;
}

const COL = {
  nom: /^(nom|name|camera|cam|cameras|equipement|unite|unit|libelle|designation|nomcamera|cameraname|nomequipement|device|devicename|hostname)$/,
  ip: /^(ip|adresseip|ipaddress|addresseip|adresse|ipcamera)$/,
  lat: /^(lat|latitude|gpslat|latitudegps|latitudedd|y)$/,
  lon: /^(lon|lng|long|longitude|gpslon|gpslong|longitudegps|longitudedd|x)$/,
  // Une seule colonne pour les deux : « GPS », « Coordonnées », ou tout en-tête qui nomme latitude ET longitude (« LATITUDE ET LONGITUDE », « Lat/Long »).
  paire: /^(gps|pointgps|coord|coordonnee|coordonnees|coordonneegps|coordonneesgps|coordinates|position|positiongps|localisationgps)$|^(?=.*lat)(?=.*(lon|lng)).+$/,
  info: /^(emplacement|zone|localisation|lieu|batiment|commentaire|commentaires|remarque|description|site)$/,
};

/** La ligne d'en-tête (dans les 10 premières) et la place de chaque colonne. */
function entete(rows: string[][]) {
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const cases = rows[i].map(plier);
    const ou = (re: RegExp) => cases.findIndex((c) => re.test(c));
    const c = { nom: ou(COL.nom), ip: ou(COL.ip), lat: ou(COL.lat), lon: ou(COL.lon), paire: ou(COL.paire), info: ou(COL.info) };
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
      pts.push({ nom, ip, lat: ll[0], lon: ll[1], info: cel(e.info), source });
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
  switch?: string; port?: string;
  /** L'état d'après Genetec, s'il y a un export. */
  etat: EtatGenetec;
};

const RESEAU = ["switch", "passerelle", "parefeu", "borne"];

/** Rapproche les positions des équipements de la carte : switch et port de chaque caméra, état Genetec. */
export function placer(inv: Inventaire, pos?: Positions | null, g?: Genetec | null): PointPlace[] {
  if (!pos?.points.length) return [];
  const parIp = new Map<string, Equipement>(), parNom = new Map<string, Equipement>(), parEq = new Map<string, Equipement>();
  inv.equipements.forEach((e) => {
    if (e.ip) parIp.set(e.ip.split("/")[0], e);
    parNom.set(plier(e.nom), e);
    parEq.set(e.nom, e);
  });
  const etatPar = new Map<string, string>();
  g?.unites.forEach((u) => { if (u.ip) etatPar.set(u.ip, u.etat); u.nom.split(/\s*\/\s*/).forEach((n) => n && etatPar.set(plier(n), u.etat)); });
  return pos.points.map((p) => {
    const eq = (p.ip && parIp.get(p.ip)) || parNom.get(plier(p.nom)) || null;
    const l = eq && inv.liaisons.find((x) => (x.a === eq.nom || x.b === eq.nom) && RESEAU.includes(parEq.get(x.a === eq.nom ? x.b : x.a)?.genre ?? ""));
    const branche = l ? (l.a === eq!.nom ? { switch: l.b, port: l.portB } : { switch: l.a, port: l.portA }) : {};
    const etat = etatDe(etatPar.get(eq?.ip?.split("/")[0] ?? p.ip) ?? etatPar.get(plier(eq?.nom ?? p.nom)) ?? "");
    return { ...p, eq, etat, ...branche };
  });
}

/** Modèle à remplir (CSV pour Excel français), avec les caméras de la carte déjà listées. */
export function modelePositions(inv: Inventaire): string {
  const cams = inv.equipements.filter((e) => e.genre === "camera");
  const lignes = cams.length
    ? cams.map((e) => [e.nom, e.ip?.split("/")[0] ?? "", "", e.point ?? ""])
    : [["CAM-PARKING-1", "10.0.30.11", "48.85661, 2.35222", "Parking nord"], ["CAM-ACCUEIL-1", "10.0.30.12", "48.85690, 2.35180", "Hall d'accueil"]];
  const csv = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  // Latitude et longitude dans la même colonne, séparées par une virgule : comme Google Maps les copie.
  return "\uFEFF" + [["Nom", "IP", "Latitude, Longitude", "Emplacement"], ...lignes].map((l) => l.map(csv).join(";")).join("\r\n") + "\r\n";
}

/** Source des positions posées à la main sur la Carte GPS. */
export const PLACE_A_LA_MAIN = "Placé sur la carte";

/** Les positions sans celles qui désignent cet équipement (par IP ou par nom). */
function sans(inv: Inventaire, pos: Positions | null | undefined, nom: string): PointGps[] {
  const pts = pos?.points ?? [];
  const places = placer(inv, pos);
  return pts.filter((p, i) => places[i].eq?.nom !== nom && plier(p.nom) !== plier(nom));
}
const avecSources = (pos: Positions | null | undefined, points: PointGps[]): Positions => {
  const n = points.filter((p) => p.source === PLACE_A_LA_MAIN).length;
  const autres = (pos?.sources ?? []).filter((s) => s.nom !== PLACE_A_LA_MAIN && points.some((p) => p.source === s.nom));
  return { sources: n ? [...autres, { nom: PLACE_A_LA_MAIN, date: new Date().toISOString(), lignes: n }] : autres, points };
};

/** Pose (ou déplace) un équipement de la carte réseau à ces coordonnées. */
export function poserPoint(inv: Inventaire, pos: Positions | null | undefined, nom: string, lat: number, lon: number): Positions {
  const eq = inv.equipements.find((e) => e.nom === nom);
  const point: PointGps = { nom, ip: eq?.ip?.split("/")[0] ?? "", lat, lon, info: eq?.point ?? "", source: PLACE_A_LA_MAIN };
  return avecSources(pos, [...sans(inv, pos, nom), point]);
}

/** Retire la position d'un équipement. */
export function retirerPoint(inv: Inventaire, pos: Positions | null | undefined, nom: string): Positions {
  return avecSources(pos, sans(inv, pos, nom));
}
