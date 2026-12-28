/**
 * Où brancher une caméra de plus : port libre, puissance PoE qui reste, charge
 * du câble vers le cœur, VLAN et adresse IP. Tout vient de la carte et du
 * dernier relevé ; ce qui n'est pas connu est dit « à vérifier », jamais supposé.
 */
import { facade, lirePort } from "./facade.ts";
import type { BilanFlux } from "./flux.ts";
import { branchement } from "./genetec.ts";
import type { Photo } from "./historique.ts";
import { lieuDe } from "./positions.ts";
import { chezLeClient, type Equipement, type Inventaire } from "./saisie.ts";

/** Puissance qu'un switch réserve par port, selon la norme de la caméra. */
export const NORMES_POE = [
  { watts: 15.4, nom: "Caméra fixe (PoE, 15 W)" },
  { watts: 30, nom: "Dôme motorisé ou chauffant (PoE+, 30 W)" },
  { watts: 60, nom: "Très gros modèle (PoE++, 60 W)" },
];
export type Besoin = { nombre: number; watts: number; lieu?: string };
export type Verdict = "oui" | "juste" | "a-verifier" | "non";
export type Place = {
  sw: string; lieu: string; verdict: Verdict; raisons: string[];
  /** Ports à utiliser, dans l'ordre ; « désactivé » : à réactiver sur le switch. */
  ports: { port: string; desactive: boolean }[]; /** null : nombre de ports inconnu. */ libres: number | null;
  poe: { utilise: number; budget: number } | null; /** Charge (%) du câble le plus chargé vers le reste du réseau. */ lien?: number;
  vlan: string; ips: string[];
};

/** Au-delà, un switch n'a plus de marge (démarrage de toutes les caméras, projecteurs infrarouges la nuit). */
const MARGE_POE = 0.8, LIEN_CHARGE = 70;
const val = (e: Equipement, k: string) => e.kv.find(([c]) => c.toLowerCase() === k)?.[1] ?? "";
const liste = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean);
const ORDRE: Verdict[] = ["oui", "juste", "a-verifier", "non"];
const plusFrequent = (v: string[]) => [...v.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";

/** « 630 W sur 740 W » (écrit par le relevé). */
export function lirePoe(v: string): Place["poe"] {
  const m = v.match(/([\d.,]+) W sur ([\d.,]+) W/), n = (s: string) => Number(s.replace(",", "."));
  return m ? { utilise: n(m[1]), budget: n(m[2]) } : null;
}

/** Les adresses qui suivent celles des caméras déjà là, sans reprendre une adresse connue de la carte. */
function ipsLibres(cameras: Equipement[], prises: Set<string>, n: number): string[] {
  const ips = cameras.map((c) => c.ip?.split("/")[0] ?? "").filter((x) => /^\d+(\.\d+){3}$/.test(x));
  const reseau = plusFrequent(ips.map((x) => x.replace(/\.\d+$/, "")));
  if (!reseau) return [];
  const fin = Math.max(...ips.filter((x) => x.startsWith(`${reseau}.`)).map((x) => Number(x.split(".")[3])));
  const libres: string[] = [];
  for (let k = 1; k < 254 && libres.length < n; k++) {
    const x = `${reseau}.${((fin - 1 + k) % 254) + 1}`;   // après la dernière, puis dans les trous
    if (!prises.has(x)) libres.push(x);
  }
  return libres;
}

/** Ce qui était branché aux relevés d'avant et n'est plus vu nulle part : « switch§port » → nom. Son port l'attend. */
function attendus(inv: Inventaire, historique: Photo[]): Map<string, string> {
  const branche = branchement(inv), vus = new Set(inv.equipements.filter((e) => branche(e).switch).flatMap((e) => [e.nom, val(e, "mac").replace(/\W/g, "").toLowerCase()]));
  const m = new Map<string, string>();
  for (const p of historique) for (const d of p.appareils) if (d.sw && d.port && !vus.has(d.nom) && !(d.mac && vus.has(d.mac))) m.set(`${d.sw}§${d.port}`, d.nom);
  return m;
}

/** Les ports libres d'un switch : ceux du relevé, sinon ceux de sa façade si le nombre de ports est connu. `poe` : fournissent-ils le PoE, d'après le switch ? */
function portsLibres(s: Equipement, inv: Inventaire): { ports: Place["ports"]; poe: boolean } | null {
  const actifs = liste(val(s, "ports-libres-actifs")), coupes = new Set(liste(val(s, "ports-libres-désactivés")));
  if (val(s, "ports-relevés")) {
    const poe = liste(val(s, "ports-libres-poe"));
    const choix = poe.length ? poe : [...actifs, ...coupes].filter((p) => lirePort(p).type === "rj45");
    // Les ports déjà actifs d'abord : rien à changer sur le switch.
    return { ports: choix.map((port) => ({ port, desactive: coupes.has(port) })).sort((a, b) => Number(a.desactive) - Number(b.desactive)), poe: !!poe.length };
  }
  if (!s.kv.some(([k]) => /^ports?$/i.test(k))) return null;
  const f = facade(s, inv), pris = new Set([...f.branches.keys()].map((k) => f.parId.get(k)?.id));
  return { ports: f.ports.filter((p) => p.type === "rj45" && !pris.has(p.id)).map((p) => ({ port: p.id, desactive: false })), poe: false };
}

export function chercherPlaces(inv: Inventaire, besoin: Besoin, flux?: BilanFlux, historique: Photo[] = []): Place[] {
  const attendu = attendus(inv, historique);
  const prises = new Set(inv.equipements.flatMap((e) => [e.ip, e.passerelleIp]).filter(Boolean).map((x) => x!.split("/")[0]));
  const cameras = inv.equipements.filter((e) => e.genre === "camera");
  const chez = (sw: string) => { const noms = new Set(inv.liaisons.flatMap((l) => (l.a === sw ? [l.b] : l.b === sw ? [l.a] : []))); return cameras.filter((c) => noms.has(c.nom)); };
  return inv.equipements.filter((e) => e.genre === "switch" && !/voisin/i.test(val(e, "source")) && !chezLeClient(e)).filter((s) => !besoin.lieu || lieuDe(s) === besoin.lieu).map((s): Place => {
    const p = portsLibres(s, inv), reserves: string[] = [], siennes = chez(s.nom), duSite = cameras.filter((c) => c.site === s.site), poe = lirePoe(val(s, "poe"));
    const lien = Math.max(-1, ...(flux?.troncons ?? []).filter((t) => t.a === s.nom || t.b === s.nom).map((t) => t.charge ?? -1));
    const raisons: string[] = []; let verdict = "oui" as Verdict;
    const baisser = (v: Verdict, raison: string) => { if (ORDRE.indexOf(v) > ORDRE.indexOf(verdict)) verdict = v; raisons.push(raison); };
    // Un port éteint qui attend son équipement (nommé sur le switch, ou occupé au relevé d'avant) n'est pas à prendre.
    const nommes = new Map(liste(val(s, "ports-libres-nommés")).map((x) => x.match(/^(\S+) \((.*)\)$/)).filter((m) => m !== null).map((m) => [m[1], m[2]]));
    const occupes = new Set(inv.liaisons.flatMap((l) => [l.a === s.nom ? l.portA : "", l.b === s.nom ? l.portB : ""]));
    if (p) p.ports = p.ports.filter(({ port }) => {
      if (occupes.has(port)) return false;
      const nom = attendu.get(`${s.nom}§${port}`) ?? nommes.get(port);
      if (nom) reserves.push(`${port} : ${nom}`);
      return !nom;
    });
    if (!p) baisser("a-verifier", "nombre de ports inconnu : relever ce switch");
    else if (p.ports.length < besoin.nombre) baisser("non", p.ports.length ? `${p.ports.length} port${p.ports.length > 1 ? "s" : ""} libre${p.ports.length > 1 ? "s" : ""} seulement` : "aucun port libre");
    if (poe) {
      const apres = poe.utilise + besoin.nombre * besoin.watts;
      if (apres > poe.budget) baisser("non", `PoE insuffisant : il reste ${Math.max(0, Math.round(poe.budget - poe.utilise))} W`);
      else if (apres > poe.budget * MARGE_POE) baisser("juste", `PoE à ${Math.round((100 * apres) / poe.budget)} % après l'ajout`);
      else if (p?.ports.length && !p.poe) baisser("a-verifier", "le switch n'annonce pas le PoE sur ces ports");
    } else if (p?.ports.length) baisser("a-verifier", p.poe ? "budget PoE inconnu" : "PoE non relevé (ce switch en fournit-il ?)");
    if (lien >= LIEN_CHARGE) baisser("juste", `câble vers le reste du réseau déjà chargé à ${Math.round(lien)} %`);
    if (reserves.length) raisons.push(`port laissé de côté (équipement éteint ?) ${reserves.slice(0, 3).join(", ")}${reserves.length > 3 ? "…" : ""}`);
    const utiles = p?.ports.slice(0, besoin.nombre) ?? [];
    if (verdict !== "non" && utiles.some((x) => x.desactive)) raisons.push("port désactivé : à réactiver");
    return { sw: s.nom, lieu: lieuDe(s), verdict, raisons, ports: utiles, libres: p ? p.ports.length : null, poe, ...(lien >= 0 ? { lien } : {}),
      vlan: plusFrequent((siennes.length ? siennes : duSite).map((c) => val(c, "vlan")).filter(Boolean)), ips: ipsLibres(siennes.some((c) => c.ip) ? siennes : duSite, prises, besoin.nombre) };
  }).sort((a, b) => ORDRE.indexOf(a.verdict) - ORDRE.indexOf(b.verdict) || (b.poe ? b.poe.budget - b.poe.utilise : 0) - (a.poe ? a.poe.budget - a.poe.utilise : 0) || a.sw.localeCompare(b.sw, "fr", { numeric: true }));
}
