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

type Groupe = { n: number; dernier: string; details: string };
type Regle = { gravite: (n: number) => Gravite | null; titre: (g: Groupe) => string; conseil: string };
const fois = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;
const precision = (g: Groupe) => (g.details ? ` : ${g.details}` : "");
const toujours = (g: Gravite) => () => g;

const REGLES: Record<string, Regle> = {
  "disque-panne": { gravite: toujours("critique"), titre: (g) => `Windows annonce la panne d'un disque${precision(g)}`, conseil: "Sauvegarder tout de suite et remplacer le disque." },
  "base-disque": { gravite: toujours("critique"), titre: () => "Base SQL : erreur de lecture du disque", conseil: "La base du logiciel vidéo s'abîme : la sauvegarder, puis contrôler le disque." },
  "base-pleine": { gravite: toujours("critique"), titre: () => "Base SQL pleine", conseil: "Le logiciel vidéo ne peut plus rien y écrire (SQL Express est limité en taille) : voir la purge des anciens événements et la place du disque." },
  "ecran-bleu": { gravite: toujours("importante"), titre: (g) => fois(g.n, "écran bleu", "écrans bleus"), conseil: "Pilote, mémoire ou disque : noter le code dans l'Observateur d'événements et mettre les pilotes à jour." },
  fichiers: { gravite: toujours("importante"), titre: () => "Disque à réparer : des fichiers sont abîmés", conseil: "Sauvegarder, puis lancer une vérification du disque (chkdsk) hors des heures d'exploitation." },
  materiel: { gravite: toujours("importante"), titre: (g) => fois(g.n, "erreur matérielle", "erreurs matérielles"), conseil: "Processeur, mémoire ou carte mère : lancer le test du fabricant et regarder les températures." },
  "ip-double": { gravite: toujours("importante"), titre: (g) => `Adresse IP en double${precision(g)}`, conseil: "Un autre appareil utilise la même adresse : chercher sa MAC sur la carte pour trouver son port, puis changer son adresse." },
  memoire: { gravite: toujours("importante"), titre: () => "Mémoire saturée", conseil: "Regarder quel logiciel la prend ; ajouter de la mémoire si c'est le logiciel vidéo." },
  arret: { gravite: (n) => (n >= 3 ? "importante" : "a-verifier"), titre: (g) => fois(g.n, "arrêt brutal", "arrêts brutaux"), conseil: "Coupure de courant, blocage ou bouton maintenu : contrôler l'onduleur et l'alimentation." },
  disque: { gravite: (n) => (n >= 10 ? "importante" : "a-verifier"), titre: (g) => `${fois(g.n, "erreur")} de disque${precision(g)}`, conseil: "Contrôler l'état du disque, son câble et la carte RAID. Une clé USB retirée trop vite en laisse aussi." },
  video: { gravite: (n) => (n >= 5 ? "a-verifier" : null), titre: (g) => `${fois(g.n, "erreur")} du logiciel vidéo`, conseil: "Ouvrir l'Observateur d'événements sur la machine pour lire le détail." },
  heure: { gravite: (n) => (n >= 5 ? "a-verifier" : null), titre: (g) => `Serveur de temps perdu ${g.n} fois`, conseil: "Contrôler que le serveur de temps répond et que rien ne bloque UDP 123. Une ou deux fois au démarrage, c'est normal." },
  "journal-efface": { gravite: toujours("a-verifier"), titre: () => "Journal de Windows effacé", conseil: "Quelqu'un ou un logiciel l'a vidé : les erreurs d'avant ne sont plus visibles. Vérifier que c'était voulu." },
};
/** Un service ou un logiciel en échec : grave si c'est celui de la vidéo, sinon seulement s'il insiste. */
const ECHECS: Record<string, { titre: (g: Groupe) => string; conseil: string }> = {
  service: { titre: (g) => `Service en échec ${g.n} fois${precision(g)}`, conseil: "Il s'arrête ou ne démarre pas : lire l'Observateur d'événements juste avant la dernière fois." },
  appli: { titre: (g) => `Logiciel planté ${g.n} fois${precision(g)}`, conseil: "Le mettre à jour ; s'il plante toujours, transmettre le détail à l'éditeur." },
};

function regrouper(l: Evenement[]): Groupe {
  const details = [...new Set(l.map((e) => e.detail).filter(Boolean))];
  return { n: l.reduce((x, e) => x + e.nombre, 0), dernier: l.map((e) => e.dernier).sort().at(-1) ?? "", details: details.slice(0, 3).join(", ") + (details.length > 3 ? "…" : "") };
}
const jour = (iso: string) => iso.replace(/^(\d{4})-(\d\d)-(\d\d).*$/, "$3/$2/$1");

/** Ce que les journaux disent de la machine. */
export function constatsJournaux(j: Journaux | null): ConstatSysteme[] {
  if (!j) return [];
  const c: ConstatSysteme[] = [];
  const ajouter = (gravite: Gravite | null, titre: string, g: Groupe, conseil: string) => { if (gravite) c.push({ gravite, titre, conseil: `Dernière fois le ${jour(g.dernier)} (${j.jours} jours lus). ${conseil}` }); };
  const de = (type: string) => j.evenements.filter((e) => e.type === type);
  for (const [type, r] of Object.entries(REGLES)) { const l = de(type); if (l.length) { const g = regrouper(l); ajouter(r.gravite(g.n), r.titre(g), g, r.conseil); } }
  for (const [type, r] of Object.entries(ECHECS)) {
    const video = de(type).filter((e) => LOGICIEL_VIDEO.test(e.detail)), reste = de(type).filter((e) => !LOGICIEL_VIDEO.test(e.detail) && e.nombre >= 5);
    if (video.length) { const g = regrouper(video); ajouter("importante", r.titre(g), g, r.conseil); }
    if (reste.length) { const g = regrouper(reste); ajouter("a-verifier", r.titre(g), g, r.conseil); }
  }
  return c;
}

/** « 9 erreurs en 30 jours », ou pourquoi on ne sait pas. */
export function resumeJournaux(j: Journaux | null): string {
  if (!j) return "";
  if (!j.lus.length) return "non lu (accès refusé, ou trop long à distance)";
  const n = j.evenements.reduce((x, e) => x + e.nombre, 0);
  return `${n ? fois(n, "erreur") : "aucune erreur"} en ${j.jours} jours${j.lus.length < 2 ? " (journal Application non lu)" : ""}`;
}
