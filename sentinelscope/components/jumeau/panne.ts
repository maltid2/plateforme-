/**
 * Simulation de panne : ce qui tombe quand un équipement tombe.
 *
 * Module pur, sans three.js ni React : il lit le relevé (donnees.ts), suit les
 * liens que chaque équipement déclare et rend un état par équipement touché.
 * La scène s'en sert pour éteindre la maquette, l'habillage pour l'expliquer.
 *
 * Trois façons d'être touché, qui ne se propagent pas de la même manière :
 *  - « hors tension » : son onduleur est en panne. Il ne fait plus rien, et
 *    ce qu'il alimente ou relie tombe avec lui ;
 *  - « isolé » : son commutateur amont est tombé. Allumé mais injoignable,
 *    il isole à son tour ce qui passe par lui — mais n'éteint rien ;
 *  - « dégradé » : un serveur dont il dépend est tombé. Il reste joignable,
 *    il perd une fonction, et ça ne se propage pas plus loin.
 */
import type { Dependances, Site } from "./donnees";

export type EtatPanne = "panne" | "hors-tension" | "isole" | "degrade";

export type Noeud = Dependances & {
  id: string; nom: string; kind: string; etage: number;
  /** Un panneau de brassage ne tombe pas en panne : il n'a rien d'actif. */
  passif: boolean;
};

export type Touche = { etat: EtatPanne; cause: string };

export type Impact = {
  origine: Noeud;
  touches: Map<string, Touche>;
  /** Équipements coupés (hors tension ou isolés), par étage. */
  coupesParEtage: number[];
  /** Équipements dégradés, par étage. */
  degradesParEtage: number[];
  coupes: number;
  degrades: number;
};

/** Tous les équipements du site à plat, quel que soit leur rangement. */
export function inventaire(site: Site): Noeud[] {
  const n: Noeud[] = [];
  site.etages.forEach((et, etage) => {
    et.baies.forEach((b) => b.devices.forEach((d) => n.push({
      id: d.id, nom: d.name, kind: d.kind, etage, passif: d.kind === "Panneau de brassage",
      amont: d.amont, alim: d.alim, services: d.services,
    })));
    et.postes.forEach((p) => n.push({
      id: p.id, nom: p.nom, kind: /imprimante/i.test(p.nom) ? "Imprimante réseau" : "Poste de travail",
      etage, passif: false, amont: p.amont, alim: p.alim, services: p.services,
    }));
    et.bornes.forEach((b) => n.push({
      id: b.id, nom: b.nom, kind: "Borne Wi-Fi", etage, passif: false,
      amont: b.amont, alim: b.alim, services: b.services,
    }));
  });
  return n;
}

/**
 * Vérifie que chaque lien pointe vers un équipement relevé. Un identifiant
 * mal recopié par le technicien ne casse rien à l'affichage — il fait
 * simplement mentir la simulation. On préfère le dire.
 */
export function liensOrphelins(site: Site): string[] {
  const nn = inventaire(site);
  const ids = new Set(nn.map((n) => n.id));
  const erreurs: string[] = [];
  nn.forEach((n) => {
    if (n.amont && !ids.has(n.amont)) erreurs.push(`${n.id} : amont « ${n.amont} » inconnu`);
    if (n.alim && !ids.has(n.alim)) erreurs.push(`${n.id} : alim « ${n.alim} » inconnue`);
    n.services?.forEach((s) => { if (!ids.has(s.id)) erreurs.push(`${n.id} : service « ${s.id} » inconnu`); });
  });
  return erreurs;
}

const COUPE = (e: EtatPanne | undefined) => e === "panne" || e === "hors-tension" || e === "isole";
const SANS_COURANT = (e: EtatPanne | undefined) => e === "panne" || e === "hors-tension";

export function simuler(site: Site, id: string, nn = inventaire(site)): Impact {
  const par = new Map(nn.map((n) => [n.id, n]));
  const origine = par.get(id);
  if (!origine) throw new Error(`Équipement inconnu : ${id}`);

  const touches = new Map<string, Touche>([[id, { etat: "panne", cause: "Panne simulée" }]]);
  const etat = (x?: string) => (x ? touches.get(x)?.etat : undefined);

  // Point fixe : on repasse tant qu'un équipement de plus tombe. Le graphe
  // compte une dizaine de niveaux au plus, la boucle s'arrête vite ; les
  // cycles (un onduleur supervisé par le commutateur qu'il alimente) ne la
  // font pas tourner en rond, puisqu'on ne touche jamais deux fois un nœud.
  for (let change = true; change;) {
    change = false;
    for (const n of nn) {
      if (touches.has(n.id)) continue;
      if (SANS_COURANT(etat(n.alim))) {
        touches.set(n.id, { etat: "hors-tension", cause: `Alimenté par ${par.get(n.alim!)!.nom}` });
        change = true;
      } else if (COUPE(etat(n.amont))) {
        touches.set(n.id, { etat: "isole", cause: `Relié par ${par.get(n.amont!)!.nom}` });
        change = true;
      }
    }
  }
  // Le dégradé vient en dernier : il dépend de ce qui est coupé, mais ne
  // coupe rien lui-même.
  for (const n of nn) {
    if (touches.has(n.id) || !n.services) continue;
    const perdus = n.services.filter((s) => COUPE(etat(s.id)));
    if (perdus.length)
      touches.set(n.id, { etat: "degrade", cause: perdus.map((s) => s.motif).join(" · ") });
  }

  const nEt = site.etages.length;
  const coupesParEtage = Array<number>(nEt).fill(0);
  const degradesParEtage = Array<number>(nEt).fill(0);
  touches.forEach((t, k) => {
    if (k === id) return;
    const e = par.get(k)!.etage;
    if (t.etat === "degrade") degradesParEtage[e]++; else coupesParEtage[e]++;
  });
  const somme = (a: number[]) => a.reduce((x, y) => x + y, 0);
  return {
    origine, touches, coupesParEtage, degradesParEtage,
    coupes: somme(coupesParEtage), degrades: somme(degradesParEtage),
  };
}

/**
 * Les équipements dont la panne fait le plus de dégâts, du pire au moindre.
 * Ce sont les points uniques de défaillance du site : la liste qu'on montre
 * avant même que le visiteur ait choisi quoi casser.
 */
export const gravite = (i: Impact) => i.coupes + i.degrades / 2;

export function classement(site: Site, max = 5): Impact[] {
  const nn = inventaire(site);
  return nn
    .filter((n) => !n.passif)
    .map((n) => simuler(site, n.id, nn))
    .filter((i) => i.coupes + i.degrades > 0)
    // Un équipement coupé compte double d'un dégradé : sans annuaire, tout
    // le site tourne mal, et ça pèse plus qu'un commutateur qui isole deux postes.
    .sort((a, b) => gravite(b) - gravite(a))
    .slice(0, max);
}
