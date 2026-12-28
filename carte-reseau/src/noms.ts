/** Reconnaître un même site, un même emplacement ou un même équipement écrit de plusieurs façons. */

const sansAccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe");
/** « Bâtiments  Nord-2 » → batiment, nord, 2 : ni accent, ni majuscule, ni « s » final, ni mot de liaison ; les abréviations dépliées. */
const ABREGES: Record<string, string> = { bat: "batiment", bt: "batiment", st: "saint", ste: "sainte", pkg: "parking", etg: "etage", loc: "local" };
function mots(nom: string): string[] {
  const l = (sansAccent(nom).replace(/r\s*\+\s*(\d)/g, "r$1").match(/[a-z]+|\d+/g) ?? [])
    .map((m) => (/^\d+$/.test(m) ? String(Number(m)) : ABREGES[m] ?? (m.length > 3 ? m.replace(/[sx]$/, "") : m)))
    .filter((m) => !/^(de|du|des|la|le|les|l|d|et)$/.test(m));
  const utiles = l.filter((m) => m !== "site");   // « Site de Melun » = « Melun »
  return utiles.length ? utiles : l;
}

/** La même clé pour toutes les écritures d'un même lieu : majuscules, accents, espaces, tirets, pluriel. */
export const cleLieu = (nom: string) => mots(nom).join(" ").replace(/(\D) | (?=\D)/g, "$1") || sansAccent(nom).trim();

/** Au plus une lettre oubliée, ajoutée, changée ou deux lettres voisines inversées. */
function uneFaute(a: string, b: string): boolean {
  if (a.length > b.length) [a, b] = [b, a];
  if (b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/**
 * Le même lieu, faute de frappe comprise (« Crétiel » = « Créteil »). Les numéros et les mots courts doivent être
 * identiques : « Site 1 » et « Site 2 », « Bâtiment A » et « Bâtiment B », « Hall Est » et « Hall Sud » restent distincts.
 */
export function memeLieu(a: string, b: string): boolean {
  if (cleLieu(a) === cleLieu(b)) return true;
  const ma = mots(a), mb = mots(b), court = (l: string[]) => l.filter((m) => m.length <= 3 || /\d/.test(m)).join(" "), long = (l: string[]) => l.filter((m) => m.length > 3 && !/\d/.test(m)).join("");
  return court(ma) === court(mb) && Math.min(long(ma).length, long(mb).length) >= 6 && uneFaute(long(ma), long(mb));
}

/** « SW PARKING », « sw_parking », « SW-Parking » : le même équipement. Un tiret entre deux chiffres compte : CAM-1-1 n'est pas CAM-11. */
export const cleNom = (nom: string) => sansAccent(nom).replace(/[^a-z0-9]+/g, "-").replace(/(^|\D)-/g, "$1").replace(/-(?=\D|$)/g, "");

/** Range les écritures d'un même lieu sous la première rencontrée, et retient ce qui a été regroupé pour le dire. */
export function regroupement(connus: string[] = []) {
  const vus = [...connus], cache = new Map<string, string>(), regroupes = new Map<string, string>();
  return {
    ranger(nom: string): string {
      if (!nom.trim()) return nom;
      let c = cache.get(nom);
      if (c === undefined) {
        c = vus.find((v) => cleLieu(v) === cleLieu(nom)) ?? vus.find((v) => memeLieu(v, nom));
        if (c === undefined) vus.push(c = nom);
        else if (c !== nom) regroupes.set(nom, c);
        cache.set(nom, c);
      }
      return c;
    },
    /** « Creteil soleils » rangé avec « Créteil Soleil ». */
    dire: () => [...regroupes].map(([de, vers]) => `« ${de} » rangé avec « ${vers} »`),
  };
}
