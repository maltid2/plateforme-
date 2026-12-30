/**
 * « Si je débranche ça ? » : ce qui tombe si on coupe un équipement ou un câble,
 * d'après les câbles de la carte.
 *
 * On retire l'élément, puis on regarde ce qui n'est plus relié au cœur du site
 * (le morceau de réseau où restent les serveurs vidéo, sinon la sortie du site,
 * sinon le plus gros morceau). Une caméra compte comme perdue dès qu'elle ne
 * joint plus son archiveur : celui de l'export vidéo s'il est sur la carte. Sans
 * export, si elle garde un serveur mais en perd un autre, on dit « à vérifier »
 * plutôt que de choisir à sa place.
 */
import type { Equipement, Genre, Inventaire, Liaison } from "./saisie.ts";
import { versCsv } from "./csv.ts";

export type Cible = { eq: string } | { lien: Liaison };
export type Coupure = {
  cible: Cible;
  /** « SW-PARKING », « le câble SW-A ↔ SW-B ». */
  nom: string;
  /** Caméras qui ne joignent plus leur archiveur (ou plus le réseau). */
  cameras: Equipement[];
  /** Caméras qui gardent un serveur mais en perdent un autre : l'outil ne sait pas sur lequel elles enregistrent. */
  douteuses: Equipement[];
  /** Le reste de ce qui n'est plus relié. */
  autres: Equipement[];
  /** Le cœur du site perd sa sortie (le nom de la passerelle ou du pare-feu). */
  sortie: string | null;
  /** Rien ne tombe parce qu'un autre chemin existe. */
  secours: boolean;
  remarques: string[];
};

const RESEAU: Genre[] = ["switch", "passerelle", "parefeu", "borne", "telephone", "autre"];   // ce qui laisse passer le réseau
const SERVEURS: Genre[] = ["nvr", "serveur", "nas"];
const SORTIES: Genre[] = ["passerelle", "parefeu"];

/** `archiveurDe` : caméra → équipement de la carte où elle enregistre, d'après l'export vidéo. */
export function simulerCoupure(inv: Inventaire, cible: Cible, archiveurDe: Map<string, string> = new Map()): Coupure {
  const parNom = new Map(inv.equipements.map((e) => [e.nom, e]));
  const genre = (n: string) => parNom.get(n)?.genre ?? "autre";
  const eq = "eq" in cible ? cible.eq : null, lien = "lien" in cible ? cible.lien : null;
  const voisins = (liaisons: Liaison[]) => {
    const v = new Map<string, Set<string>>();
    for (const l of liaisons) for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) if (x !== y) v.set(x, (v.get(x) ?? new Set()).add(y));
    return v;
  };
  /** Tout ce qu'on joint depuis `depart` ; une caméra ou un serveur ne fait pas passer le réseau. */
  const joints = (v: Map<string, Set<string>>, depart: string) => {
    const vus = new Set([depart]), file = [depart];
    for (let n = file.shift(); n !== undefined; n = file.shift()) {
      if (n !== depart && !RESEAU.includes(genre(n))) continue;
      for (const x of v.get(n) ?? []) if (!vus.has(x)) { vus.add(x); file.push(x); }
    }
    return vus;
  };
  const avant = voisins(inv.liaisons), apres = voisins(inv.liaisons.filter((l) => l !== lien && l.a !== eq && l.b !== eq));
  const concernes = [...joints(avant, eq ?? (RESEAU.includes(genre(lien!.a)) ? lien!.a : lien!.b))].filter((n) => n !== eq && parNom.has(n));

  // Le cœur : le morceau qui garde le plus de serveurs vidéo, sinon la sortie, sinon le plus d'équipements.
  const poids = (m: Set<string>) => { const l = [...m]; return [l.filter((n) => SERVEURS.includes(genre(n)) && apres.has(n)).length, l.filter((n) => SORTIES.includes(genre(n))).length, l.length]; };
  let coeur = new Set<string>();
  const vus = new Set<string>();
  for (const n of concernes) {
    if (vus.has(n) || !RESEAU.includes(genre(n))) continue;
    const m = joints(apres, n); m.forEach((x) => vus.add(x));
    const a = poids(m), b = poids(coeur), i = a.findIndex((x, k) => x !== b[k]);
    if (i >= 0 && a[i] > b[i]) coeur = m;
  }
  const horsCoeur = (n: string) => !coeur.has(n);

  const cameras: Equipement[] = [], douteuses: Equipement[] = [], autres: Equipement[] = [];
  for (const n of concernes) {
    const e = parNom.get(n)!;
    if (e.genre !== "camera") { if (horsCoeur(n)) autres.push(e); continue; }
    const serveurs = (v: Map<string, Set<string>>) => [...joints(v, n)].filter((x) => SERVEURS.includes(genre(x)));
    const avantS = serveurs(avant), apresS = serveurs(apres), sien = archiveurDe.get(n);
    if (sien && avantS.includes(sien) ? !apresS.includes(sien) : avantS.length ? !apresS.length : horsCoeur(n)) cameras.push(e);
    else if (!sien && apresS.length < avantS.length) douteuses.push(e);
  }
  const sorties = (m: Iterable<string>) => [...m].filter((n) => SORTIES.includes(genre(n)));
  const avantSortie = sorties([...concernes, ...(eq ? [eq] : [])]);
  const sortie = avantSortie.length && coeur.size && !sorties(coeur).length ? avantSortie[0] : null;

  const remarques: string[] = [], g = eq ? genre(eq) : null;
  const branche = eq ? (avant.get(eq)?.size ?? 0) : 1;
  if (!branche) remarques.push("Aucun câble déclaré sur cet équipement : l'outil ne peut pas savoir ce qui en dépend.");
  if (g === "switch" && cameras.some((c) => avant.get(eq!)?.has(c.nom))) remarques.push("Les caméras branchées dessus s'éteignent aussi si ce switch les alimente (PoE).");
  if (g === "onduleur") remarques.push("L'outil ne connaît que le câble réseau de l'onduleur, pas ce qu'il alimente.");
  if (douteuses.length) remarques.push("Importez l'export Genetec ou Milestone pour savoir sur quel serveur enregistre chaque caméra.");
  const rien = !cameras.length && !douteuses.length && !autres.length && !sortie;
  const secours = rien && branche > 1 || rien && !!lien && RESEAU.includes(genre(lien.a)) && RESEAU.includes(genre(lien.b));
  if (secours) remarques.push("Le réseau peut couper un court instant, le temps de passer par l'autre chemin.");
  const tri = (l: Equipement[]) => l.sort((a, b) => a.nom.localeCompare(b.nom, "fr", { numeric: true }));
  return { cible, nom: eq ?? `le câble ${lien!.a} ↔ ${lien!.b}`, cameras: tri(cameras), douteuses: tri(douteuses), autres: tri(autres), sortie, secours, remarques };
}

/** La liste pour Excel, à joindre à la demande de coupure. */
export const coupureCsv = (c: Coupure, libelle: (g: Genre) => string) => versCsv([
  ["Équipement", "Type", "IP", "Site", "Emplacement", "Effet"],
  ...([[c.cameras, "Caméra plus enregistrée"], [c.douteuses, "À vérifier"], [c.autres, "Plus de réseau"]] as [Equipement[], string][])
    .flatMap(([l, effet]) => l.map((e) => [e.nom, libelle(e.genre), e.ip?.split("/")[0] ?? "", e.site, [e.point, e.baie && `baie ${e.baie}`].filter(Boolean).join(" · "), effet])),
]);
