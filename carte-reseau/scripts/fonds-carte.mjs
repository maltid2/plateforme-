/**
 * Fabrique le fond de carte intégré (src/fonds-carte.json) : contours des
 * départements de France et des communes d'Île-de-France, simplifiés pour
 * rester légers dans le fichier HTML.
 *
 * Source : france-geojson (Grégoire David), d'après IGN Admin Express et
 * INSEE, Licence Ouverte Etalab. À relancer seulement pour mettre à jour les
 * contours ; le JSON produit est versionné, l'outil ne télécharge rien.
 *
 *   curl -O https://raw.githubusercontent.com/gregoiredavid/france-geojson/master/departements-version-simplifiee.geojson
 *   curl -O https://raw.githubusercontent.com/gregoiredavid/france-geojson/master/regions/ile-de-france/communes-ile-de-france.geojson
 *   node scripts/fonds-carte.mjs departements-version-simplifiee.geojson communes-ile-de-france.geojson
 */
import { readFileSync, writeFileSync } from "node:fs";

const [deps, communes] = process.argv.slice(2);
if (!deps || !communes) { console.error("Usage : node scripts/fonds-carte.mjs <departements.geojson> <communes-idf.geojson>"); process.exit(1); }

/** Douglas-Peucker sur un anneau [lon, lat] (tolérance en degrés). */
function simplifier(pts, tol) {
  if (pts.length < 5) return pts;
  const garde = new Uint8Array(pts.length); garde[0] = garde[pts.length - 1] = 1;
  const pile = [[0, pts.length - 1]];
  while (pile.length) {
    const [a, b] = pile.pop();
    const [x1, y1] = pts[a], [x2, y2] = pts[b];
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1e-12;
    let max = 0, i = -1;
    for (let k = a + 1; k < b; k++) {
      const d = Math.abs(dy * pts[k][0] - dx * pts[k][1] + x2 * y1 - y2 * x1) / l;
      if (d > max) { max = d; i = k; }
    }
    if (max > tol) { garde[i] = 1; pile.push([a, i], [i, b]); }
  }
  return pts.filter((_, k) => garde[k]);
}

/** Anneaux simplifiés, quantifiés (entiers) puis codés en écarts successifs. */
function coder(geom, tol, q) {
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  const anneaux = [];
  for (const poly of polys) {
    // Anneau fermé (premier point = dernier) : on le coupe en deux moitiés,
    // sinon la corde de départ est nulle et tout serait supprimé.
    const r = poly[0], m = Math.floor(r.length / 2);
    const ext = [...simplifier(r.slice(0, m + 1), tol).slice(0, -1), ...simplifier(r.slice(m), tol)];
    if (ext.length < 4) continue;             // îlot trop petit à cette échelle
    let px = 0, py = 0;
    anneaux.push(ext.flatMap(([x, y]) => {
      const ix = Math.round(x * q), iy = Math.round(y * q);
      const r = [ix - px, iy - py]; px = ix; py = iy; return r;
    }));
  }
  return anneaux;
}

const lire = (f) => JSON.parse(readFileSync(f, "utf8")).features;
const sortie = {
  source: "Contours : IGN Admin Express / INSEE (Licence Ouverte Etalab), via france-geojson",
  // Départements : précision 0,001° (~100 m) ; communes d’Île-de-France : 0,0003° (~30 m).
  departements: { q: 1000, zones: lire(deps).map((f) => ({ c: f.properties.code, n: f.properties.nom, p: coder(f.geometry, 0.01, 1000) })) },
  communes: { q: 3000, zones: lire(communes).map((f) => ({ c: f.properties.code, n: f.properties.nom, p: coder(f.geometry, 0.0012, 3000) })) },
};
const json = JSON.stringify(sortie);
writeFileSync(new URL("../src/fonds-carte.json", import.meta.url), json);
console.log(`src/fonds-carte.json : ${(json.length / 1024).toFixed(0)} Ko`);
