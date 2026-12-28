/**
 * Fond de carte IGN d'un site (préparé par « Preparer la carte du site.bat ») :
 * le manifeste, le classement des fichiers du dossier « Carte » et le calcul
 * des tuiles à afficher. Tuiles « Web Mercator » (comme la Carte GPS) : une
 * tuile z/x/y couvre exactement un carré de la projection, sans reprojection.
 */

export type Couche = "plan" | "photo";
export const COUCHES: Record<Couche, string> = { plan: "Plan IGN", photo: "Photo aérienne" };
/** Par zoom : colonnes x0–x1 et lignes y0–y1 téléchargées. */
export type Etendue = [number, number, number, number];
export type Manifeste = {
  site: string; centre: [number, number]; rayon: number; date: string; source: string;
  /** Carte d'une région entière (« idf ») : une fois pour tous les sites, sous ceux préparés par site. */
  region?: "idf";
  couches: Partial<Record<Couche, Record<string, Etendue>>>;
};
export type TuileFichier = { couche: Couche; z: number; x: number; y: number };

const entier = (v: unknown) => (Number.isInteger(v) ? (v as number) : NaN);

/** Le carte.json du script, vérifié champ par champ (rien d'autre n'en est gardé). */
export function lireManifeste(texte: string): Manifeste | null {
  let j: any;
  try { j = JSON.parse(texte.replace(/^\uFEFF/, "")); } catch { return null; }
  if (j?.outil !== "fond-ign" || !Array.isArray(j.centre)) return null;
  const couches: Manifeste["couches"] = {};
  for (const c of Object.keys(COUCHES) as Couche[]) {
    const zooms = j.couches?.[c]?.zooms;
    if (!zooms || typeof zooms !== "object") continue;
    const z: Record<string, Etendue> = {};
    for (const [k, v] of Object.entries(zooms)) {
      const e = (Array.isArray(v) ? v : []).map(entier);
      if (/^\d{1,2}$/.test(k) && e.length === 4 && e.every((n) => n >= 0)) z[k] = e as Etendue;
    }
    if (Object.keys(z).length) couches[c] = z;
  }
  const [lat, lon] = j.centre.map(Number);
  if (!Object.keys(couches).length || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return {
    site: String(j.site ?? "").slice(0, 80), centre: [lat, lon], rayon: Number(j.rayon) || 0,
    date: String(j.date ?? "").slice(0, 10), source: String(j.source ?? "IGN").slice(0, 160), couches,
    ...(j.region === "idf" ? { region: "idf" as const } : {}),
  };
}

/** « …/Carte/plan/17/66380/45084.png » → la tuile ; tout autre fichier → null. */
export function tuileDuChemin(chemin: string): TuileFichier | null {
  const m = chemin.replace(/\\/g, "/").match(/(?:^|\/)Carte\/(plan|photo)\/(\d{1,2})\/(\d+)\/(\d+)\.(png|jpe?g)$/i);
  return m ? { couche: m[1].toLowerCase() as Couche, z: +m[2], x: +m[3], y: +m[4] } : null;
}
export const estFichierCarte = (chemin: string) => /(?:^|\/)Carte\/(carte\.json$|(plan|photo)\/)/i.test(chemin.replace(/\\/g, "/"));

/** Seules de vraies images entrent dans le stockage (PNG ou JPEG, d'après leurs premiers octets). */
export function typeImage(o: Uint8Array): "image/png" | "image/jpeg" | null {
  if (o[0] === 0x89 && o[1] === 0x50 && o[2] === 0x4e && o[3] === 0x47) return "image/png";
  if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) return "image/jpeg";
  return null;
}

/** Côté d'une tuile de zoom z, dans les unités de la Carte GPS (mètres Mercator). */
const R = 6378137, MONDE = 2 * Math.PI * R;
export const coteTuile = (z: number) => MONDE / 2 ** z;
/** Coin haut-gauche de la tuile x/y en unités Mercator (y vers le sud, comme la carte). */
export const coinTuile = (z: number, x: number, y: number): [number, number] => [-MONDE / 2 + x * coteTuile(z), -MONDE / 2 + y * coteTuile(z)];

/** Zoom des zones de détail : des carrés d'environ 200 m. */
export const ZOOM_ZONES = 17;
/** Les zones de détail (« x/y ») qui couvrent `marge` mètres autour de chaque point : le script télécharge le plan net là, et rien d'autre. */
export function zonesAutour(points: { lat: number; lon: number }[], marge = 120): string[] {
  const n = 2 ** ZOOM_ZONES, zones = new Set<string>();
  for (const p of points) {
    const r = p.lat * Math.PI / 180, x = (p.lon + 180) / 360 * n, y = (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n, d = marge / (MONDE / n * Math.cos(r));
    for (let i = Math.floor(x - d); i <= Math.floor(x + d); i++) for (let j = Math.floor(y - d); j <= Math.floor(y + d); j++) zones.add(`${i}/${j}`);
  }
  return [...zones];
}

/** Le zoom de tuile qui donne environ 256 pixels par tuile à cette échelle (pixels par unité). */
export const zoomPour = (echelle: number) => Math.log2(MONDE * echelle / 256);

/**
 * Les tuiles à dessiner pour une vue (rectangle en unités Mercator), du zoom le
 * plus grossier au plus fin : les grossières comblent les trous sous les fines.
 */
export function tuilesAVoir(m: Manifeste, couche: Couche, vue: { x0: number; y0: number; x1: number; y1: number }, echelle: number) {
  const zooms = m.couches[couche];
  if (!zooms) return [];
  const dispo = Object.keys(zooms).map(Number).sort((a, b) => a - b);
  const voulu = Math.round(zoomPour(echelle));
  // Trop loin (plus de 2 crans sous le zoom le plus large) : on laisse le fond intégré.
  if (voulu < dispo[0] - 2) return [];
  const fin = dispo.filter((z) => z <= Math.max(voulu, dispo[0])).pop()!;
  const out: TuileFichier[] = [];
  for (const z of dispo.filter((k) => k <= fin && k >= fin - 3)) {
    const [ex0, ex1, ey0, ey1] = zooms[String(z)], t = coteTuile(z);
    const x0 = Math.max(ex0, Math.floor((vue.x0 + MONDE / 2) / t)), x1 = Math.min(ex1, Math.floor((vue.x1 + MONDE / 2) / t));
    const y0 = Math.max(ey0, Math.floor((vue.y0 + MONDE / 2) / t)), y1 = Math.min(ey1, Math.floor((vue.y1 + MONDE / 2) / t));
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 400) continue;   // garde-fou : jamais des milliers d'images
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push({ couche, z, x, y });
  }
  return out;
}
