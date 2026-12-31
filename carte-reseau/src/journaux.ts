/**
 * L'Observateur d'événements de Windows, lu par « Inventaire du PC.bat » : les
 * erreurs des 30 derniers jours, avec l'heure de chacune et la log mot pour mot
 * (comptes et mots de passe masqués par le script), les coupures et les
 * redémarrages voulus. Ici, on dit ce qu'ils veulent dire et quoi faire. Le
 * journal Sécurité n'est jamais lu.
 */
import type { ConstatSysteme, Gravite } from "./systeme.ts";
import { sensCode, sensEcranBleu, sensEvenement } from "./codes.ts";

/** `code`, `message`, `fois` : script 1.8 et plus. Les dates sont à l'heure de la machine. */
export type Evenement = { type: string; source: string; id: number; detail: string; code?: string; /** La log de la dernière fois. */ message?: string; nombre: number; dernier: string; /** Les 30 dernières fois, la plus récente d'abord. */ fois?: string[] };
/** Un arrêt brutal : `debut` vide si Windows n'a pas noté l'heure. `cause` : ecran-bleu, bouton ou inconnue. */
export type Coupure = { debut: string; retour: string; cause: string; code: string; message: string; /** Les erreurs de l'heure d'avant. */ avant: string[] };
/** Un arrêt demandé. `qui` : personne, windows-update, automatique, ou vide. `bloque` : il a fallu le forcer. */
export type Redemarrage = { debut: string; retour: string; qui: string; programme: string; message: string; bloque: boolean };
/** `lus` : les journaux qui ont pu être lus (« System », « Application »). */
export type Journaux = { jours: number; lus: string[]; evenements: Evenement[]; coupures?: Coupure[]; redemarrages?: Redemarrage[] };

const LOGICIEL_VIDEO = /genetec|milestone|xprotect|videoos/i;
const texte = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");
const nombre = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function lireJournaux(v: unknown): Journaux | null {
  if (!v || typeof v !== "object") return null;   // pas demandé, ou script d'avant la version 1.5
  const b = v as Record<string, unknown>, textes = (x: unknown) => (Array.isArray(x) ? x.map(texte).filter(Boolean) : []);
  const objets = (x: unknown) => (Array.isArray(x) ? x.filter((e): e is Record<string, unknown> => !!e && typeof e === "object") : []);
  return {
    jours: nombre(b.jours) || 30, lus: textes(b.lus),
    evenements: objets(b.evenements).map((e) => ({ type: texte(e.type), source: texte(e.source), id: nombre(e.id), detail: texte(e.detail), code: texte(e.code), message: texte(e.message), nombre: nombre(e.nombre), dernier: texte(e.dernier), fois: textes(e.fois) })),
    coupures: objets(b.coupures).map((c) => ({ debut: texte(c.debut), retour: texte(c.retour), cause: texte(c.cause), code: texte(c.code), message: texte(c.message), avant: textes(c.avant) })),
    redemarrages: objets(b.redemarrages).map((r) => ({ debut: texte(r.debut), retour: texte(r.retour), qui: texte(r.qui), programme: texte(r.programme), message: texte(r.message), bloque: r.bloque === true })),
  };
}

/**
 * À partir de combien de fois en 30 jours c'est « à vérifier », « important », « critique » (0 : jamais).
 * Ce sont nos seuils, pas ceux de Microsoft. Le script a les mêmes ; un essai le contrôle.
 * « -video » : le service ou le logiciel est celui de Genetec ou de Milestone.
 */
export const SEUILS: Record<string, [number, number, number]> = {
  "disque-panne": [0, 0, 1], "base-disque": [0, 0, 1], "base-pleine": [0, 0, 1],
  "ecran-bleu": [0, 1, 3], arret: [1, 3, 6], materiel: [0, 1, 10],
  disque: [1, 10, 50], fichiers: [0, 1, 10], memoire: [0, 1, 10],
  "ip-double": [0, 1, 20], heure: [5, 20, 0], "journal-efface": [1, 0, 0],
  service: [5, 20, 0], "service-video": [0, 1, 5], appli: [5, 20, 0],
  "appli-video": [0, 1, 5], video: [5, 50, 0],
};
const GRAVITES: Gravite[] = ["a-verifier", "importante", "critique"];
export const NOM_GRAVITE: Record<Gravite, string> = { critique: "Critique", importante: "Important", "a-verifier": "À vérifier" };
export function graviteDe(sorte: string, n: number): Gravite | null {
  const s = SEUILS[sorte];
  for (let k = 2; s && k >= 0; k--) if (s[k] && n >= s[k]) return GRAVITES[k];
  return null;
}
/** « à vérifier dès 1, important dès 3, critique dès 6 ». */
export const texteSeuils = (sorte: string) => (SEUILS[sorte] ?? []).map((x, k) => (x ? `${NOM_GRAVITE[GRAVITES[k]].toLowerCase()} dès ${x}` : "")).filter(Boolean).join(", ");

type Groupe = { n: number; dernier: string; details: string };
type Regle = { nom: string; titre: (g: Groupe) => string; conseil: string };
const fois = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;
const precision = (g: Groupe) => (g.details ? ` : ${g.details}` : "");
const SERVICE = { titre: (g: Groupe) => `Service en échec ${g.n} fois${precision(g)}`, conseil: "Regarder s'il tourne maintenant (services.msc) et le relancer si besoin ; la log et son code, plus bas, disent pourquoi." };
const APPLI = { titre: (g: Groupe) => `Logiciel planté ${g.n} fois${precision(g)}`, conseil: "Le mettre à jour ; s'il plante toujours, transmettre le détail à l'éditeur." };

const REGLES: Record<string, Regle> = {
  "disque-panne": { nom: "Panne de disque annoncée", titre: (g) => `Windows annonce la panne d'un disque${precision(g)}`, conseil: "Sauvegarder tout de suite et remplacer le disque." },
  "base-disque": { nom: "Base SQL : erreur de lecture", titre: () => "Base SQL : erreur de lecture du disque", conseil: "La base du logiciel vidéo s'abîme : la sauvegarder, puis contrôler le disque." },
  "base-pleine": { nom: "Base SQL pleine", titre: () => "Base SQL pleine", conseil: "Le logiciel vidéo ne peut plus rien y écrire (SQL Express est limité en taille) : voir la purge des anciens événements et la place du disque." },
  "ecran-bleu": { nom: "Écran bleu", titre: (g) => fois(g.n, "écran bleu", "écrans bleus"), conseil: "Le code, plus bas, dit où chercher : pilote, mémoire ou disque. Mettre les pilotes à jour." },
  fichiers: { nom: "Fichiers abîmés sur un disque", titre: () => "Disque à réparer : des fichiers sont abîmés", conseil: "Sauvegarder, puis lancer une vérification du disque (chkdsk) hors des heures d'exploitation." },
  materiel: { nom: "Erreur matérielle (processeur, mémoire)", titre: (g) => fois(g.n, "erreur matérielle", "erreurs matérielles"), conseil: "Processeur, mémoire ou carte mère : lancer le test du fabricant et regarder les températures." },
  "service-video": { nom: "Service Genetec ou Milestone en échec", ...SERVICE },
  "appli-video": { nom: "Logiciel Genetec ou Milestone planté", ...APPLI },
  "ip-double": { nom: "Adresse IP en double", titre: (g) => `Adresse IP en double${precision(g)}`, conseil: "Un autre appareil utilise la même adresse : chercher sa MAC sur la carte pour trouver son port, puis changer son adresse." },
  memoire: { nom: "Mémoire saturée", titre: () => "Mémoire saturée", conseil: "Regarder quel logiciel la prend ; ajouter de la mémoire si c'est le logiciel vidéo." },
  arret: { nom: "Arrêt brutal", titre: (g) => fois(g.n, "arrêt brutal", "arrêts brutaux"), conseil: "Coupure de courant, blocage ou bouton maintenu : contrôler l'onduleur, la prise et l'alimentation." },
  disque: { nom: "Erreur de disque", titre: (g) => `${fois(g.n, "erreur")} de disque${precision(g)}`, conseil: "Contrôler l'état du disque, son câble et la carte RAID. Une clé USB retirée trop vite en laisse aussi." },
  video: { nom: "Erreur notée par le logiciel vidéo", titre: (g) => `${fois(g.n, "erreur")} du logiciel vidéo`, conseil: "Lire la log plus bas ; si elle revient, la transmettre au support du logiciel vidéo." },
  service: { nom: "Autre service en échec", ...SERVICE },
  appli: { nom: "Autre logiciel planté", ...APPLI },
  heure: { nom: "Serveur de temps perdu", titre: (g) => `Serveur de temps perdu ${g.n} fois`, conseil: "Contrôler que le serveur de temps répond et que rien ne bloque UDP 123. Une ou deux fois au démarrage, c'est normal." },
  "journal-efface": { nom: "Journal de Windows effacé", titre: () => "Journal de Windows effacé", conseil: "Quelqu'un ou un logiciel l'a vidé : les erreurs d'avant ne sont plus visibles. Vérifier que c'était voulu." },
  redemarrage: { nom: "Pendant un redémarrage voulu", titre: (g) => `${fois(g.n, "erreur")} pendant un redémarrage voulu${precision(g)}`, conseil: "Normal quand on redémarre la machine : vérifier seulement que le service est reparti." },
};
/** Les seuils en clair, pour le tableau « À partir de quand c'est grave ». */
export const tableSeuils = () => Object.entries(REGLES).filter(([sorte]) => SEUILS[sorte]).map(([sorte, r]) => ({ nom: r.nom, seuils: SEUILS[sorte] }));

/** Une log, telle que Windows l'a écrite, et ce qu'elle veut dire. */
export type LogWindows = { id: number; source: string; sens: string; code: string; sensCode: string; message: string; fois: string[]; nombre: number };
export type LigneJournal = {
  gravite: Gravite | null; titre: string; nombre: number; dernier: string; seuils: string; conseil: string;
  /** Coupures et redémarrages : une ligne par fois. */
  tableau: { entetes: string[]; lignes: string[][] } | null; logs: LogWindows[];
};
const jour = (iso: string) => iso.replace(/^(\d{4})-(\d\d)-(\d\d).*$/, "$3/$2/$1");
/** « 03/11/2026 à 08:10 ». */
const moment = (iso: string) => (iso ? `${jour(iso)}${iso.length >= 16 ? ` à ${iso.slice(11, 16)}` : ""}` : "");
const sorteDe = (e: Evenement) => (/^(service|appli)$/.test(e.type) && LOGICIEL_VIDEO.test(e.detail) ? `${e.type}-video` : e.type);
const secondes = (a: string, b: string) => Math.max(0, (Date.parse(b) - Date.parse(a)) / 1000);
function duree(a: string, b: string): string {
  if (!a || !b) return "—";
  const s = secondes(a, b), m = Math.round(s / 60);
  if (s < 60) return "moins d'une minute";
  return m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${Math.floor(m / 1440)} j ${Math.floor((m % 1440) / 60)} h`;
}

const CAUSES: Record<string, [string, string]> = {
  "ecran-bleu": ["Écran bleu", "Écran bleu : lire son code plus bas, puis mettre les pilotes à jour."],
  bouton: ["Bouton d'alimentation maintenu", "Bouton maintenu : demander qui a forcé l'arrêt, et pourquoi la machine était bloquée."],
  inconnue: ["Courant coupé, ou machine bloquée", "Aucune cause notée par Windows : contrôler l'onduleur, la prise et l'alimentation, puis la température."],
};
const causeDe = (c: Coupure) => CAUSES[c.cause] ?? CAUSES.inconnue;
const quandCoupee = (c: Coupure) => c.debut || c.retour;
/** Trois coupures ou plus, presque toujours à la même heure : quelque chose les provoque. */
function memeHeure(l: Coupure[]): string {
  const heures = l.filter((c) => c.debut).map((c) => c.debut.slice(11, 13)), h = heures.sort((a, b) => heures.filter((x) => x === b).length - heures.filter((x) => x === a).length)[0];
  const n = heures.filter((x) => x === h).length;
  return n >= 3 && n >= l.length * 0.6 ? ` ${n} fois sur ${l.length} vers ${Number(h)} h : chercher ce qui se passe à cette heure-là.` : "";
}
const DEMANDES: Record<string, string> = { personne: "Demandé par quelqu'un", "windows-update": "Mise à jour de Windows", automatique: "Demandé par une tâche ou un logiciel" };
const demandeDe = (r: Redemarrage) => `${DEMANDES[r.qui] ?? "Arrêt propre"}${r.programme ? ` (${r.programme})` : ""}${r.bloque ? ", mais l'arrêt s'est bloqué et a été forcé" : ""}`;

function ligneRedemarrages(l: Redemarrage[]): LigneJournal {
  const bloques = l.filter((r) => r.bloque).length;
  return { gravite: null, titre: `${fois(l.length, "redémarrage voulu", "redémarrages voulus")}, non compté${l.length > 1 ? "s" : ""} comme coupure${l.length > 1 ? "s" : ""}`, nombre: l.length, dernier: moment(l[0].debut), seuils: "", logs: [],
    conseil: bloques ? `${fois(bloques, "arrêt")} ${bloques > 1 ? "se sont bloqués et ont été forcés" : "s'est bloqué et a été forcé"} : chercher le logiciel ou le service qui empêche Windows de s'arrêter.` : "Rien à faire : ce sont des redémarrages demandés.",
    tableau: { entetes: ["Arrêté le", "Reparti le", "Durée", "Demande", "Log de Windows"], lignes: l.map((r) => [moment(r.debut), moment(r.retour) || "pas noté", duree(r.debut, r.retour), demandeDe(r), r.message ? `1074 : ${r.message}` : "6006, puis 6005"]) } };
}

/** Tout ce que l'Observateur a noté, du plus grave au moins grave ; sans gravité : pour information. */
export function lignesJournal(j: Journaux | null): LigneJournal[] {
  const sortes = new Map<string, Evenement[]>(), coupures = j?.coupures ?? [], voulus = j?.redemarrages ?? [];
  for (const e of j?.evenements ?? []) sortes.set(sorteDe(e), [...(sortes.get(sorteDe(e)) ?? []), e]);
  const lignes = [...sortes].map(([sorte, l]): LigneJournal => {
    const details = [...new Set(l.map((e) => (REGLES[sorte] ? e.detail : e.source)).filter(Boolean))];
    const g: Groupe = { n: l.reduce((x, e) => x + e.nombre, 0), dernier: l.map((e) => e.dernier).sort().at(-1) ?? "", details: details.slice(0, 3).join(", ") + (details.length > 3 ? "…" : "") };
    const r = REGLES[sorte], datees = sorte === "arret" && coupures.length > 0;
    return { gravite: graviteDe(sorte, g.n), titre: r ? r.titre(g) : `Autres erreurs${precision(g)}`, nombre: g.n, dernier: moment(g.dernier), seuils: texteSeuils(sorte),
      conseil: datees ? [...new Set(coupures.map((c) => causeDe(c)[1]))].join(" ") + memeHeure(coupures) : r?.conseil ?? "Pas dans notre liste : à regarder seulement si la machine a un problème.",
      tableau: datees ? { entetes: ["Coupé le", "Revenu le", "Durée", "Cause", "Dans l'heure d'avant", "Log de Windows"],
        lignes: coupures.map((c) => [moment(c.debut) || "heure inconnue", moment(c.retour), duree(c.debut, c.retour), [causeDe(c)[0], c.code, c.code && sensEcranBleu(c.code)].filter(Boolean).join(" · "), c.avant.join(", ") || "rien de noté", c.message]) } : null,
      logs: l.filter((e) => e.message || e.fois?.length).map((e) => ({ id: e.id, source: e.source, sens: sensEvenement(e.source, e.id), code: e.code ?? "", sensCode: e.code ? sensCode(e.source, e.code) : "", message: e.message ?? "", fois: (e.fois ?? []).map(moment), nombre: e.nombre })) };
  });
  if (voulus.length) lignes.push(ligneRedemarrages(voulus));
  return lignes.sort((a, b) => GRAVITES.indexOf(b.gravite!) - GRAVITES.indexOf(a.gravite!) || b.nombre - a.nombre);
}

/** Plusieurs machines coupées à moins de 5 minutes d'écart : la cause est commune (courant, onduleur, hôte). */
export function coupuresCommunes(l: { nom: string; journaux: Journaux | null }[]): { quand: string; machines: string[] }[] {
  const toutes = l.flatMap((m) => (m.journaux?.coupures ?? []).map((c) => ({ nom: m.nom, quand: quandCoupee(c) }))).sort((a, b) => a.quand.localeCompare(b.quand));
  const groupes: (typeof toutes)[] = [];
  for (const c of toutes) { const g = groupes.at(-1); if (g && secondes(g[0].quand, c.quand) <= 300) g.push(c); else groupes.push([c]); }
  return groupes.map((g) => ({ quand: moment(g[0].quand), machines: [...new Set(g.map((c) => c.nom))] })).filter((g) => g.machines.length > 1).reverse();
}

/** Ce que les journaux disent de la machine (sans le « pour information »). */
export const constatsJournaux = (j: Journaux | null): ConstatSysteme[] => lignesJournal(j).filter((l) => l.gravite)
  .map((l) => ({ gravite: l.gravite!, titre: l.titre, conseil: `Dernière fois le ${l.dernier} (${j!.jours} jours lus). ${l.conseil}` }));

/** « 9 erreurs en 30 jours », ou pourquoi on ne sait pas. */
export function resumeJournaux(j: Journaux | null): string {
  if (!j) return "";
  if (!j.lus.length) return "non lu (accès refusé, ou trop long à distance)";
  const n = j.evenements.reduce((x, e) => x + (e.type === "redemarrage" ? 0 : e.nombre), 0), c = j.coupures?.length ?? 0;
  return `${n ? fois(n, "erreur") : "aucune erreur"} en ${j.jours} jours${c ? `, dont ${fois(c, "coupure")} (dernière le ${moment(quandCoupee(j.coupures![0]))})` : ""}${j.lus.length < 2 ? " (journal Application non lu)" : ""}`;
}
