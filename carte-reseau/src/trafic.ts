/**
 * Trafic en temps réel : les mesures du relais (« Relais temps reel.bat »,
 * compteurs SNMP des switchs) rapprochées des câbles de la carte.
 *
 * Le relais tourne sur un PC du réseau du site et sert l'outil sur ce PC
 * seulement (http://localhost) ; la page lit `/etat.json`. Ce module ne fait
 * que des calculs : quel port de quel switch mesure chaque câble, le débit
 * dans chaque sens, la charge, les ports coupés.
 */
import { capaciteLien } from "./flux.ts";
import type { Inventaire, Liaison } from "./saisie.ts";

export type PortRelais = { index: number; nom: string | null; descr: string | null; alias: string | null; haut: boolean; vitesse: number | null; entree: number | null; sortie: number | null };
export type SwitchRelais = { ip: string; nom: string | null; joignable: boolean; erreur: string; date: string; ports: PortRelais[] };
export type EtatRelais = { outil: string; version: number; site: string; intervalle: number; date: string; tours: number; switchs: SwitchRelais[] };

/** Un câble de la carte, désigné de façon stable d'un affichage à l'autre. */
export const cleLien = (l: Liaison) => `${l.a}|${l.portA ?? ""}|${l.b}|${l.portB ?? ""}`;

const plier = (s: string) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

/** « GigabitEthernet 1/0/1 », « Gi1/0/1 », « gi1/0/1 » → « gi1/0/1 ». */
export function formePort(p: string): string {
  const t = String(p ?? "").toLowerCase().replace(/\s+/g, "");
  const abreges: [RegExp, string][] = [
    [/^hundredgig(abit)?e(thernet)?/, "hu"], [/^fortygig(abit)?e(thernet)?/, "fo"], [/^twentyfivegig(abit)?e(thernet)?/, "twe"],
    [/^tengig(abit)?e(thernet)?/, "te"], [/^gigabitethernet/, "gi"], [/^fastethernet/, "fa"], [/^port-?channel/, "po"], [/^ethernet/, "eth"],
  ];
  for (const [re, court] of abreges) if (re.test(t)) return t.replace(re, court);
  return t;
}
/** La partie numérique d'un nom de port : « Gi1/0/3 » → « 1/0/3 », « ether5 » → « 5 ». */
const chiffres = (p: string) => formePort(p).match(/\d+(?:[/:.]\d+)*$/)?.[0] ?? "";

/** Le port du relevé SNMP qui correspond au port écrit sur la carte (nom exact, sinon numéro unique). */
export function trouverPort(ports: PortRelais[], port: string | undefined): PortRelais | null {
  if (!port) return null;
  const f = formePort(port);
  const exact = ports.find((p) => [p.nom, p.descr].some((n) => n && formePort(n) === f));
  if (exact) return exact;
  const num = chiffres(port);
  if (!num || num !== f.replace(/^[a-z-]*/, "")) return null;
  const memes = ports.filter((p) => chiffres(p.nom ?? p.descr ?? "") === num);
  return memes.length === 1 ? memes[0] : null;
}

export type MesureLien = {
  cle: string;
  /** Débits en bit/s dans chaque sens (null au premier relevé : il faut deux relevés pour un débit). */
  aVersB: number | null; bVersA: number | null;
  capaciteMbps?: number;
  /** Le sens le plus chargé, rapporté à la vitesse du port (0 à 1). */
  charge: number | null;
  haut: boolean;
  /** Le switch et le port qui ont mesuré : « SW-1 Gi1/0/24 ». */
  par: string;
};
export type BilanTrafic = {
  liens: Map<string, MesureLien>;
  switchs: { nom: string; ip: string; joignable: boolean; erreur: string }[];
  /** Switchs de la carte que le relais ne relève pas (IP absente de sa liste). */
  absents: string[];
  coupes: { eq: string; switch: string; port: string }[];
  /** Âge des mesures, en secondes. */
  age: number;
};

const RESEAU = ["switch", "passerelle", "parefeu", "borne"];

export function mesurer(inv: Inventaire, etat: EtatRelais, maintenant = Date.now()): BilanTrafic {
  const parNom = new Map(inv.equipements.map((e) => [e.nom, e]));
  // Le relevé de chaque switch de la carte : par IP, sinon par nom (sysName).
  const releve = new Map<string, SwitchRelais>();
  for (const e of inv.equipements) {
    if (!RESEAU.includes(e.genre)) continue;
    const ip = e.ip?.split("/")[0];
    const sw = etat.switchs.find((s) => (ip && s.ip.split(":")[0] === ip) || (s.nom && plier(s.nom) === plier(e.nom)));
    if (sw) releve.set(e.nom, sw);
  }
  const liens = new Map<string, MesureLien>();
  const coupes: BilanTrafic["coupes"] = [];
  for (const l of inv.liaisons) {
    // On mesure du côté d'un switch relevé ; le sens est ramené à a → b.
    const bouts = [[l.a, l.portA, l.b, true], [l.b, l.portB, l.a, false]] as const;
    for (const [nom, port, autre, cote] of bouts) {
      const sw = releve.get(nom);
      const p = sw?.joignable ? trouverPort(sw.ports, port) : null;
      if (!p) continue;
      const cap = p.vitesse && p.vitesse > 0 ? p.vitesse : capaciteLien(l);
      const [aVersB, bVersA] = cote ? [p.sortie, p.entree] : [p.entree, p.sortie];
      const max = aVersB === null || bVersA === null ? null : Math.max(aVersB, bVersA);
      liens.set(cleLien(l), {
        cle: cleLien(l), aVersB, bVersA, capaciteMbps: cap,
        charge: max !== null && cap ? max / (cap * 1e6) : null, haut: p.haut, par: `${nom} ${port}`,
      });
      if (!p.haut) coupes.push({ eq: autre, switch: nom, port: port ?? "" });
      break;
    }
  }
  const absents = inv.equipements.filter((e) => e.genre === "switch" && !releve.has(e.nom)).map((e) => e.nom);
  return {
    liens, coupes, absents,
    switchs: etat.switchs.map((s) => ({ nom: s.nom || [...releve].find(([, x]) => x === s)?.[0] || s.ip, ip: s.ip, joignable: s.joignable, erreur: s.erreur })),
    age: Math.max(0, Math.round((maintenant - Date.parse(etat.date)) / 1000)),
  };
}

/** 1 234 567 b/s → « 1,2 Mb/s ». */
export function debit(bps: number): string {
  if (bps >= 1e9) return `${(bps / 1e9).toFixed(1).replace(".", ",")} Gb/s`;
  if (bps >= 1e6) return `${(bps / 1e6).toFixed(bps >= 1e8 ? 0 : 1).replace(".", ",")} Mb/s`;
  if (bps >= 1e3) return `${Math.round(bps / 1e3)} kb/s`;
  return `${Math.round(bps)} b/s`;
}
