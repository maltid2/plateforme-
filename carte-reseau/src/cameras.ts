/**
 * La liste des caméras d'un site : ce que dit le réseau (IP, switch, port) et
 * ce que disait l'export du logiciel vidéo, Genetec ou Milestone (état,
 * archiveur, flux), sur une ligne.
 *
 * Cet état est FIGÉ : il vaut à la date de l'export, jamais plus. Il est
 * donc toujours écrit avec sa date, sans vert ni rouge. Ces deux couleurs sont
 * réservées au direct (relais SNMP) : port de la caméra allumé ou coupé.
 *
 * Que des calculs ici ; l'affichage est dans ui/cameras.ts.
 */
import { branchement, comparerGenetec, type EtatGenetec, type FluxGenetec, type Genetec, type SuiviVideo } from "./genetec.ts";
import { controler, libelleConstat, type Constat } from "./controles.ts";
import { mbps } from "./flux.ts";
import type { Inventaire } from "./saisie.ts";
import { cleLien, type BilanTrafic } from "./trafic.ts";

export type LigneCamera = {
  nom: string;
  /** Son nom sur la carte ; null si le logiciel vidéo la connaît mais que le réseau ne la voit pas. */
  carte: string | null;
  /** Connue du logiciel vidéo ? (faux : sur le réseau, mais pas enregistrée) */
  genetec: boolean;
  ip: string; mac: string; modele: string; firmware: string; archiveur: string; lieu: string;
  switch: string; port: string;
  etat: EtatGenetec;
  /** Date de l'export qui donne cet état (ISO), vide sans état. */
  date: string;
  /** Débit total, et chaque flux (direct, enregistrement…). */
  kbps?: number;
  flux: FluxGenetec[];
  /** Ce qu'il faut contrôler (enregistrement, cadence, résolution), du plus grave au moins grave. */
  constats: Constat[];
};
/** Des caméras hors ligne qui ont sans doute la même cause. */
export type Panne = { ou: string; type: "switch" | "archiveur"; hors: LigneCamera[]; total: number };

const cle = (l: LigneCamera) => l.carte ?? `?${l.nom}|${l.ip}|${l.mac}`;
const macLisible = (m: string) => m.replace(/[^0-9a-f]/gi, "").match(/../g)?.join(":").toUpperCase() ?? "";
const tri = (a: string, b: string) => a.localeCompare(b, "fr", { numeric: true });

export function listerCameras(inv: Inventaire, g?: Genetec | null, site: string | null = null): LigneCamera[] {
  const cg = comparerGenetec(inv, g), branche = branchement(inv);
  const dates = new Map((g?.sources ?? []).map((s) => [s.nom, s.date]));
  const parEq = new Map(inv.equipements.map((e) => [e.nom, e]));
  const kv = (nom: string, k: string) => parEq.get(nom)?.kv.find(([c]) => c.toLowerCase() === k)?.[1] ?? "";
  const lignes = new Map<string, LigneCamera>(), suivi = new Map<LigneCamera, SuiviVideo[]>();
  for (const r of cg.rapproches) {
    const e = r.eq, u = r.unite;
    if (e && (e.genre !== "camera" || (site && e.site !== site))) continue;   // archiveur, encodeur… ou autre site
    const l: LigneCamera = {
      nom: e?.nom ?? (u.nom || u.ip || u.mac), carte: e?.nom ?? null, genetec: true,
      ip: e?.ip?.split("/")[0] ?? u.ip, mac: (e && kv(e.nom, "mac")) || macLisible(u.mac), modele: u.modele || e?.infos[0] || "", firmware: u.firmware, archiveur: u.archiveur,
      lieu: e?.point ?? "", switch: r.switch ?? "", port: r.port ?? "", etat: r.etat, date: r.etat === "inconnu" ? "" : dates.get(u.source) ?? "",
      flux: e ? cg.fluxParCamera.get(e.nom) ?? [] : r.flux,
      kbps: (e ? cg.debitParCamera.get(e.nom) : r.flux.reduce((s, f) => s + f.kbps, 0)) || undefined,
      constats: [],
    };
    suivi.set(l, u.suivi ?? []);
    // Une caméra à plusieurs unités Genetec : une seule ligne, celle qui signale un problème.
    const deja = lignes.get(cle(l));
    if (!deja || (l.etat === "hors ligne" && deja.etat !== "hors ligne")) lignes.set(cle(l), l);
  }
  for (const e of inv.equipements) {
    if (e.genre !== "camera" || lignes.has(e.nom) || (site && e.site !== site)) continue;
    const b = branche(e);
    lignes.set(e.nom, { nom: e.nom, carte: e.nom, genetec: false, ip: e.ip?.split("/")[0] ?? "", mac: kv(e.nom, "mac"), modele: e.infos[0] ?? "", firmware: "", archiveur: "",
      lieu: e.point ?? "", switch: b.switch ?? "", port: b.port ?? "", etat: "inconnu", date: "", kbps: cg.debitParCamera.get(e.nom), flux: cg.fluxParCamera.get(e.nom) ?? [], constats: [] });
  }
  const liste = [...lignes.values()].sort((a, b) => tri(a.nom, b.nom));
  controler(liste, (l) => suivi.get(l) ?? []);
  return liste;
}

/**
 * Les caméras hors ligne regroupées par switch, les plus gros groupes d'abord.
 * Un archiveur n'est cité que si toutes ses caméras (deux au moins, sur
 * plusieurs switchs) sont hors ligne : la cause est alors sans doute chez lui.
 */
export function regrouperPannes(lignes: LigneCamera[]): Panne[] {
  const groupes = (type: Panne["type"]) => {
    const m = new Map<string, Panne>();
    for (const l of lignes) {
      const ou = l[type];
      if (!ou || (l.etat !== "hors ligne" && l.etat !== "en ligne")) continue;
      const p = m.get(ou) ?? { ou, type, hors: [], total: 0 };
      p.total++;
      if (l.etat === "hors ligne") p.hors.push(l);
      m.set(ou, p);
    }
    return [...m.values()].filter((p) => p.hors.length);
  };
  const archiveurs = groupes("archiveur").filter((p) => p.hors.length > 1 && p.hors.length === p.total && new Set(p.hors.map((l) => l.switch).filter(Boolean)).size > 1);
  return [...archiveurs, ...groupes("switch").sort((a, b) => b.hors.length - a.hors.length || tri(a.ou, b.ou))];
}

/** Que regarder d'abord, pour un groupe de caméras hors ligne. */
export function conseilPanne(p: Panne): string {
  if (p.type === "archiveur") return "Toutes ses caméras, sur plusieurs switchs : regarder d'abord l'archiveur.";
  if (p.hors.length > 1 && p.hors.length === p.total) return "Toutes les caméras du switch : regarder d'abord le switch, son alimentation et son lien montant.";
  const ports = p.hors.map((l) => l.port).filter(Boolean);
  return ports.length ? `Regarder ${ports.length > 1 ? "les ports" : "le port"} ${ports.join(", ")} : câble, PoE, caméra.` : "Regarder le câble, le PoE et la caméra.";
}

/** En direct (relais SNMP) : le port de chaque caméra est-il allumé ? */
export function portsEnDirect(inv: Inventaire, b: BilanTrafic): Map<string, boolean> {
  const cameras = new Set(inv.equipements.filter((e) => e.genre === "camera").map((e) => e.nom)), m = new Map<string, boolean>();
  for (const l of inv.liaisons) {
    const mesure = b.liens.get(cleLien(l)), cam = cameras.has(l.a) ? l.a : cameras.has(l.b) ? l.b : null;
    if (mesure && cam) m.set(cam, mesure.haut);
  }
  return m;
}

/** « Direct · 1920x1080 · 25 i/s · H.264 · 4,1 Mb/s » : ce qui est connu d'un flux. */
export const libelleFlux = (f: FluxGenetec) => [f.flux, f.resolution, f.fps && (/^[\d.,]+$/.test(f.fps) ? `${f.fps} i/s` : f.fps), f.codec, f.kbps ? mbps(f.kbps) : ""].filter(Boolean).join(" · ");

/** « le 27/12/2026 à 14:30 » */
export function dateEtat(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `le ${d.toLocaleDateString("fr-FR")} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
}
/** Date du dernier inventaire importé (« le … à … »), vide s'il n'y en a pas. */
export const dateGenetec = (g?: Genetec | null) => dateEtat((g?.sources ?? []).filter((s) => s.type === "inventaire").map((s) => s.date).sort().at(-1) ?? "");
export const LIBELLE_ETAT: Record<EtatGenetec, string> = { "en ligne": "En ligne", "hors ligne": "Hors ligne", autre: "À vérifier", inconnu: "—" };

/** La liste en CSV, pour Excel français (« ; », accents). */
export function camerasCsv(lignes: LigneCamera[]): string {
  const c = (v: string) => {
    const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;   // jamais une formule à l'ouverture dans Excel
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const entete = ["Nom", "IP", "MAC", "Modèle", "Firmware", "Lieu", "Switch", "Port", "Archiveur", "Débit (Mb/s)", "Flux", "État à l'export", "Date de l'état", "À contrôler", "Vue sur le réseau", "Dans l'export vidéo"];
  const corps = lignes.map((l) => [l.nom, l.ip, l.mac, l.modele, l.firmware, l.lieu, l.switch, l.port, l.archiveur, l.kbps ? (l.kbps / 1000).toFixed(1).replace(".", ",") : "", l.flux.map(libelleFlux).join(" + "),
    l.etat === "inconnu" ? "" : LIBELLE_ETAT[l.etat], l.date ? dateEtat(l.date).slice(3) : "", l.constats.map(libelleConstat).join(" + "), l.carte ? "oui" : "non", l.genetec ? "oui" : "non"]);
  return `\uFEFF${[entete, ...corps].map((r) => r.map(c).join(";")).join("\r\n")}\r\n`;
}
