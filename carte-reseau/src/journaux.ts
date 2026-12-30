/**
 * L'Observateur d'événements de Windows, lu par « Inventaire du PC.bat » : les
 * erreurs des 30 derniers jours, regroupées par sorte (nombre, date de la
 * dernière). Ici, on dit ce qu'elles veulent dire et quoi faire. Les messages
 * complets et le journal Sécurité ne sont jamais lus.
 */
import type { ConstatSysteme, Gravite } from "./systeme.ts";

export type Evenement = { type: string; source: string; id: number; detail: string; nombre: number; /** Date et heure de la dernière fois (heure de la machine). */ dernier: string };
/** `lus` : les journaux qui ont pu être lus (« System », « Application »). */
export type Journaux = { jours: number; lus: string[]; evenements: Evenement[] };

const LOGICIEL_VIDEO = /genetec|milestone|xprotect|videoos/i;
const texte = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");
const nombre = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function lireJournaux(v: unknown): Journaux | null {
  if (!v || typeof v !== "object") return null;   // pas demandé, ou script d'avant la version 1.5
  const b = v as Record<string, unknown>;
  return {
    jours: nombre(b.jours) || 30, lus: Array.isArray(b.lus) ? b.lus.map(texte).filter(Boolean) : [],
    evenements: (Array.isArray(b.evenements) ? b.evenements : []).filter((e) => e && typeof e === "object")
      .map((e) => ({ type: texte(e.type), source: texte(e.source), id: nombre(e.id), detail: texte(e.detail), nombre: nombre(e.nombre), dernier: texte(e.dernier) })),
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
const SERVICE = { titre: (g: Groupe) => `Service en échec ${g.n} fois${precision(g)}`, conseil: "Il s'arrête ou ne démarre pas : lire l'Observateur d'événements juste avant la dernière fois." };
const APPLI = { titre: (g: Groupe) => `Logiciel planté ${g.n} fois${precision(g)}`, conseil: "Le mettre à jour ; s'il plante toujours, transmettre le détail à l'éditeur." };

const REGLES: Record<string, Regle> = {
  "disque-panne": { nom: "Panne de disque annoncée", titre: (g) => `Windows annonce la panne d'un disque${precision(g)}`, conseil: "Sauvegarder tout de suite et remplacer le disque." },
  "base-disque": { nom: "Base SQL : erreur de lecture", titre: () => "Base SQL : erreur de lecture du disque", conseil: "La base du logiciel vidéo s'abîme : la sauvegarder, puis contrôler le disque." },
  "base-pleine": { nom: "Base SQL pleine", titre: () => "Base SQL pleine", conseil: "Le logiciel vidéo ne peut plus rien y écrire (SQL Express est limité en taille) : voir la purge des anciens événements et la place du disque." },
  "ecran-bleu": { nom: "Écran bleu", titre: (g) => fois(g.n, "écran bleu", "écrans bleus"), conseil: "Pilote, mémoire ou disque : noter le code dans l'Observateur d'événements et mettre les pilotes à jour." },
  fichiers: { nom: "Fichiers abîmés sur un disque", titre: () => "Disque à réparer : des fichiers sont abîmés", conseil: "Sauvegarder, puis lancer une vérification du disque (chkdsk) hors des heures d'exploitation." },
  materiel: { nom: "Erreur matérielle (processeur, mémoire)", titre: (g) => fois(g.n, "erreur matérielle", "erreurs matérielles"), conseil: "Processeur, mémoire ou carte mère : lancer le test du fabricant et regarder les températures." },
  "service-video": { nom: "Service Genetec ou Milestone en échec", ...SERVICE },
  "appli-video": { nom: "Logiciel Genetec ou Milestone planté", ...APPLI },
  "ip-double": { nom: "Adresse IP en double", titre: (g) => `Adresse IP en double${precision(g)}`, conseil: "Un autre appareil utilise la même adresse : chercher sa MAC sur la carte pour trouver son port, puis changer son adresse." },
  memoire: { nom: "Mémoire saturée", titre: () => "Mémoire saturée", conseil: "Regarder quel logiciel la prend ; ajouter de la mémoire si c'est le logiciel vidéo." },
  arret: { nom: "Arrêt brutal", titre: (g) => fois(g.n, "arrêt brutal", "arrêts brutaux"), conseil: "Coupure de courant, blocage ou bouton maintenu : contrôler l'onduleur et l'alimentation." },
  disque: { nom: "Erreur de disque", titre: (g) => `${fois(g.n, "erreur")} de disque${precision(g)}`, conseil: "Contrôler l'état du disque, son câble et la carte RAID. Une clé USB retirée trop vite en laisse aussi." },
  video: { nom: "Erreur notée par le logiciel vidéo", titre: (g) => `${fois(g.n, "erreur")} du logiciel vidéo`, conseil: "Ouvrir l'Observateur d'événements sur la machine pour lire le détail." },
  service: { nom: "Autre service en échec", ...SERVICE },
  appli: { nom: "Autre logiciel planté", ...APPLI },
  heure: { nom: "Serveur de temps perdu", titre: (g) => `Serveur de temps perdu ${g.n} fois`, conseil: "Contrôler que le serveur de temps répond et que rien ne bloque UDP 123. Une ou deux fois au démarrage, c'est normal." },
  "journal-efface": { nom: "Journal de Windows effacé", titre: () => "Journal de Windows effacé", conseil: "Quelqu'un ou un logiciel l'a vidé : les erreurs d'avant ne sont plus visibles. Vérifier que c'était voulu." },
};
/** Les seuils en clair, pour le tableau « À partir de quand c'est grave ». */
export const tableSeuils = () => Object.entries(REGLES).map(([sorte, r]) => ({ nom: r.nom, seuils: SEUILS[sorte] }));

export type LigneJournal = { gravite: Gravite | null; titre: string; nombre: number; dernier: string; seuils: string; conseil: string };
const jour = (iso: string) => iso.replace(/^(\d{4})-(\d\d)-(\d\d).*$/, "$3/$2/$1");
const sorteDe = (e: Evenement) => (/^(service|appli)$/.test(e.type) && LOGICIEL_VIDEO.test(e.detail) ? `${e.type}-video` : e.type);

/** Tout ce que l'Observateur a noté, du plus grave au moins grave ; sans gravité : pour information. */
export function lignesJournal(j: Journaux | null): LigneJournal[] {
  const sortes = new Map<string, Evenement[]>();
  for (const e of j?.evenements ?? []) sortes.set(sorteDe(e), [...(sortes.get(sorteDe(e)) ?? []), e]);
  return [...sortes].map(([sorte, l]): LigneJournal => {
    const details = [...new Set(l.map((e) => (REGLES[sorte] ? e.detail : e.source)).filter(Boolean))];
    const g: Groupe = { n: l.reduce((x, e) => x + e.nombre, 0), dernier: l.map((e) => e.dernier).sort().at(-1) ?? "", details: details.slice(0, 3).join(", ") + (details.length > 3 ? "…" : "") };
    const r = REGLES[sorte];
    return { gravite: graviteDe(sorte, g.n), titre: r ? r.titre(g) : `Autres erreurs${precision(g)}`, nombre: g.n, dernier: jour(g.dernier), seuils: texteSeuils(sorte),
      conseil: r?.conseil ?? "Pas dans notre liste : à regarder seulement si la machine a un problème." };
  }).sort((a, b) => GRAVITES.indexOf(b.gravite!) - GRAVITES.indexOf(a.gravite!) || b.nombre - a.nombre);
}

/** Ce que les journaux disent de la machine (sans le « pour information »). */
export const constatsJournaux = (j: Journaux | null): ConstatSysteme[] => lignesJournal(j).filter((l) => l.gravite)
  .map((l) => ({ gravite: l.gravite!, titre: l.titre, conseil: `Dernière fois le ${l.dernier} (${j!.jours} jours lus). ${l.conseil}` }));

/** « 9 erreurs en 30 jours », ou pourquoi on ne sait pas. */
export function resumeJournaux(j: Journaux | null): string {
  if (!j) return "";
  if (!j.lus.length) return "non lu (accès refusé, ou trop long à distance)";
  const n = j.evenements.reduce((x, e) => x + e.nombre, 0);
  return `${n ? fois(n, "erreur") : "aucune erreur"} en ${j.jours} jours${j.lus.length < 2 ? " (journal Application non lu)" : ""}`;
}
