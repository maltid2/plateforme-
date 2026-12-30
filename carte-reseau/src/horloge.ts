/**
 * La synchronisation de l'heure (NTP) : serveurs et PC (« Inventaire du PC.bat »)
 * et switchs (« Relever les switchs.bat »). Sans la même heure partout, les
 * vidéos et les journaux ne se recoupent pas.
 */
import type { ConstatSysteme } from "./systeme.ts";

export type Heure = {
  /** « NTP » (serveur choisi), « NT5DS » (le domaine), « NoSync ». */ mode: string;
  serveur: string; source: string;
  /** « oui », « non », « arrete » (service arrêté), ou vide : pas su. */ synchro: string;
  /** Le serveur de temps ne répond pas. */ muet: boolean;
  /** Décalage en secondes, et par rapport à quoi. */ ecart: number | null; reference: string;
};
/** Au-delà, deux vidéos ne se recoupent plus (secondes). */
export const ECART_MAX = 5;
/** 5 minutes : au-delà, un domaine Windows refuse les connexions (réglage d'origine). */
export const ECART_CRITIQUE = 300;

export function lireHeure(v: unknown): Heure {
  const h = (v && typeof v === "object" ? v : {}) as Record<string, unknown>, t = (x: unknown) => (typeof x === "string" ? x.trim() : "");
  return { mode: t(h.mode), serveur: t(h.serveur), source: t(h.source), synchro: t(h.synchro), muet: h.muet === true,
    ecart: typeof h.ecart === "number" && Number.isFinite(h.ecart) ? h.ecart : null, reference: t(h.reference) };
}

/** « 3 min 5 s », « 2 h 10 min ». */
export function duree(s: number): string {
  if (s < 60) return `${s.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s`;
  const m = Math.floor(s / 60), h = Math.floor(m / 60), j = Math.floor(h / 24);
  return j ? `${j} j ${h % 24} h` : h ? `${h} h ${m % 60} min` : `${m} min ${Math.floor(s % 60)} s`;
}

export type EtatHeure = { etat: "ok" | "probleme" | "inconnu"; texte: string };
export function etatHeure(h: Heure): EtatHeure {
  const decale = (h.ecart ?? 0) >= ECART_MAX ? `décalée de ${duree(h.ecart!)}` : "";
  if (h.synchro === "non") return { etat: "probleme", texte: ["non synchronisée", decale].filter(Boolean).join(", ") };
  if (decale) return { etat: "probleme", texte: decale };
  if (h.synchro === "arrete") return { etat: "probleme", texte: "service de temps arrêté" };
  if (h.muet) return { etat: "probleme", texte: "le serveur de temps ne répond pas" };
  if (h.synchro === "oui") return { etat: "ok", texte: "synchronisée" };
  return typeof h.ecart === "number" ? { etat: "ok", texte: "à l'heure (source non lue)" } : { etat: "inconnu", texte: "non vérifiée" };
}
/** Écart lisible, ou vide. (Une fiche enregistrée par une ancienne version n'en a pas.) */
export const ecartHeure = (h: Heure) => (typeof h.ecart === "number" && h.reference ? `${h.ecart.toLocaleString("fr-FR")} s avec ${h.reference}` : "");
/** D'où la machine prend son heure. */
export const sourceHeure = (h: Heure) => h.source || (h.mode === "NT5DS" ? "le domaine" : h.serveur.split(/\s/)[0]);

export function constatHeure(h: Heure, serveur: boolean): ConstatSysteme | null {
  const e = etatHeure(h);
  if (e.etat !== "probleme") return null;
  const decale = (h.ecart ?? 0) >= ECART_MAX, titre = `Heure ${e.texte}`.replace("Heure service", "Service").replace("Heure le serveur", "Heure : le serveur");
  const conseil = h.synchro === "arrete" && !decale ? "Vérifier que l'heure est juste, ou qu'un autre logiciel la règle."
    : h.muet && !decale && h.synchro !== "non" ? `Contrôler ${sourceHeure(h) || "le serveur de temps"} et que rien ne bloque UDP 123.`
    : h.mode === "NT5DS" ? "Elle devrait venir du domaine : contrôler que le contrôleur de domaine répond et qu'il est lui-même à l'heure."
    : `${/windows\.com|ntp\.org/i.test(h.serveur) ? `Réglée sur ${h.serveur.split(/\s/)[0]}, injoignable sans Internet. ` : ""}La régler sur le serveur de temps du site : sans la bonne heure, les images ne sont pas exploitables.`;
  return { gravite: (h.ecart ?? 0) >= ECART_CRITIQUE ? "critique" : h.synchro === "arrete" && !decale ? "a-verifier" : serveur || (h.ecart ?? 0) >= 60 ? "importante" : "a-verifier", titre,
    conseil: `${decale && h.reference ? `Comparée à ${h.reference}. ` : ""}${conseil}` };
}

/** Ce que le relevé d'un switch dit de son heure : « oui 10.0.0.1 », « non », « non, horloge en 1993 », ou vide. */
export function ntpDuReleve(releve: string, annee: string): string {
  const horloge = releve.match(/^\s*(?:[*.]?|(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b[ \w]*? )\d\d:\d\d:\d\d\b.*\b((?:19|20)\d\d)\s*$/m)?.[1] ?? "";
  // Une horloge jamais réglée repart souvent de 1993, 2000 ou de la date de fabrication.
  const fausse = horloge && annee && Math.abs(Number(horloge) - Number(annee)) > 1 ? `, horloge en ${horloge}` : "";
  const non = /Clock is unsynchronized|clock status\s*:\s*unsynchronized|^\s*No time source|Time source is (?!s?ntp)|Synchronization Status\s*:\s*(?!Synchronized)\S|Not synchroni[sz]ed|^\s*NTP\s*:\s*Disabled|%NTP is not enabled|Time Sync Mode\s*:\s*(None|Disabled)|^\s*status: (stopped|waiting|unsynchronized)/im.test(releve);
  if (non || fausse) return `non${fausse}`;
  const oui = /Clock is synchronized|clock status\s*:\s*synchronized|Time source is s?ntp|Synchronization Status\s*:\s*Synchronized|^\s*NTP Server\s*:\s*\S+\s+at stratum \d|^\s*status: synchronized/im.test(releve);
  if (!oui) return "";
  const de = releve.match(/reference is (\d+\.\d+\.\d+\.\d+)|NTP Server\s*:\s*(\S+)\s+at stratum|synced-server: (\S+)|reference clock ID\s*:\s*(\d+\.\d+\.\d+\.\d+)/i);
  return ["oui", de?.slice(1).find(Boolean)].filter(Boolean).join(" ");
}
