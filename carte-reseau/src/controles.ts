/**
 * Ce qu'il faut contrôler sur les caméras, au-delà de « en ligne / hors ligne » :
 * une caméra peut afficher son image et ne rien enregistrer. On compare ce qui
 * est réglé, ce qui est mesuré, et les caméras du même modèle entre elles.
 *
 * Les colonnes d'enregistrement viennent du rapport Milestone (milestone.ts) ;
 * la comparaison des résolutions marche aussi avec Genetec. Sans la colonne
 * nécessaire, un contrôle ne dit rien : jamais une panne supposée.
 */
import type { LigneCamera } from "./cameras.ts";
import type { FluxGenetec, SuiviVideo } from "./genetec.ts";

export type Gravite = "critique" | "importante" | "a-verifier";
type Regle = { gravite: Gravite; titre: string; conseil: string };
/** Du plus grave au moins grave : c'est l'ordre d'affichage. */
export const REGLES = {
  licence: { gravite: "critique", titre: "Sans licence", conseil: "Activer la licence du matériel dans le logiciel vidéo : sans elle, ni image ni enregistrement." },
  ecriture: { gravite: "critique", titre: "Erreur d'écriture sur le disque", conseil: "Regarder le disque du serveur d'enregistrement : plein, déconnecté ou en panne." },
  vide: { gravite: "critique", titre: "En ligne, mais rien d'enregistré", conseil: "Vérifier la règle d'enregistrement et le disque du serveur, puis relire une séquence." },
  coupe: { gravite: "importante", titre: "En ligne, enregistrement désactivé", conseil: "L'activer dans les réglages de la caméra, sauf si c'est voulu." },
  debordement: { gravite: "importante", titre: "Le serveur n'écrit pas assez vite", conseil: "Des images sont perdues : disque trop lent ou trop de caméras sur ce serveur." },
  duree: { gravite: "importante", titre: "Garde moins de jours que prévu", conseil: "Normal si la caméra est récente ; sinon stockage trop petit ou débit trop fort." },
  pause: { gravite: "a-verifier", titre: "En ligne, n'enregistrait pas à l'export", conseil: "Normal si elle enregistre sur mouvement ; sinon vérifier la règle d'enregistrement." },
  reparation: { gravite: "a-verifier", titre: "Base d'enregistrement en réparation", conseil: "Attendre la fin, puis chercher la cause : arrêt brutal du serveur ou disque fatigué." },
  cadence: { gravite: "a-verifier", titre: "Moins d'images par seconde que réglé", conseil: "Lien chargé, caméra saturée, ou manque de lumière la nuit (temps de pose long)." },
  resolution: { gravite: "a-verifier", titre: "Résolution plus basse que les autres du même modèle", conseil: "Réglage oublié après un remplacement ? Reprendre celui des autres, sauf si c'est voulu." },
} satisfies Record<string, Regle>;
export type TypeControle = keyof typeof REGLES;
export type Constat = { type: TypeControle; detail: string };
export type GroupeConstats = Regle & { type: TypeControle; cameras: { camera: LigneCamera; detail: string }[] };

/** En dessous, l'écart avec le réglage ne peut plus être une simple variation. */
const PART_CADENCE = 0.6, PART_DUREE = 0.9;
/** Il faut assez de caméras du même modèle, et presque toutes d'accord, pour parler d'un oubli. */
const MODELE_MIN = 4, PART_MODELE = 0.75;

const nombre = (v?: string) => { const n = Number.parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const jours = (n: number) => `${Math.round(n)} jour${Math.round(n) > 1 ? "s" : ""}`;

function deLaVoie(s: SuiviVideo): Constat[] {
  if (s.sansLicence) return [{ type: "licence", detail: "" }];
  if (s.horsLigne) return [];   // la panne est déjà dite ; le reste en découle
  const c: Constat[] = [];
  if (s.erreurEcriture) c.push({ type: "ecriture", detail: "" });
  if (s.debordement) c.push({ type: "debordement", detail: "" });
  if (s.reparation) c.push({ type: "reparation", detail: "" });
  if (s.active === false) return [...c, { type: "coupe", detail: "" }];
  if (s.enCours === false && !s.erreurEcriture) {
    // Le taux sur 7 jours distingue « sur mouvement » (un peu) de « jamais » (0 %).
    if (s.taux === undefined) c.push({ type: "pause", detail: "" });
    else if (s.taux === 0) c.push({ type: "vide", detail: "0 % sur 7 jours" });
  }
  if (s.joursPrevus && s.joursReels !== undefined && s.joursReels < s.joursPrevus * PART_DUREE && s.joursPrevus - s.joursReels >= 1) {
    c.push({ type: "duree", detail: `${jours(s.joursReels)} au lieu de ${jours(s.joursPrevus)}${s.stockage ? ` (${s.stockage})` : ""}` });
  }
  return c;
}

function cadence(f: FluxGenetec): Constat[] {
  const regle = nombre(f.fpsRegle), mesure = nombre(f.fps);
  return regle && mesure && mesure < regle * PART_CADENCE && regle - mesure >= 3 ? [{ type: "cadence", detail: `${mesure} i/s au lieu de ${regle}` }] : [];
}

const pixels = (r: string) => { const m = r.match(/(\d{3,5})\s*[x×*]\s*(\d{3,5})/i); return m ? Number(m[1]) * Number(m[2]) : 0; };
/** Le plus grand flux d'une caméra : celui qu'on compare d'un exemplaire à l'autre. */
const meilleur = (l: LigneCamera) => l.flux.map((f) => f.resolution).sort((a, b) => pixels(b) - pixels(a))[0] ?? "";

function resolutions(lignes: LigneCamera[]): Map<LigneCamera, Constat> {
  const modeles = new Map<string, LigneCamera[]>(), m = new Map<LigneCamera, Constat>();
  for (const l of lignes) if (l.genetec && l.modele && pixels(meilleur(l))) modeles.set(l.modele, [...(modeles.get(l.modele) ?? []), l]);
  for (const groupe of modeles.values()) {
    if (groupe.length < MODELE_MIN) continue;
    const parTaille = new Map<number, LigneCamera[]>();
    groupe.forEach((l) => { const p = pixels(meilleur(l)); parTaille.set(p, [...(parTaille.get(p) ?? []), l]); });
    const [taille, memes] = [...parTaille].sort((a, b) => b[1].length - a[1].length)[0];
    if (memes.length / groupe.length < PART_MODELE) continue;
    groupe.filter((l) => pixels(meilleur(l)) < taille).forEach((l) => m.set(l, { type: "resolution", detail: `${meilleur(l)}, les autres en ${meilleur(memes[0])}` }));
  }
  return m;
}

/** Ce qu'il y a à contrôler sur chaque caméra, du plus grave au moins grave. */
export function controler(lignes: LigneCamera[], suivi: (l: LigneCamera) => SuiviVideo[]): void {
  const ordre = Object.keys(REGLES), memeModele = resolutions(lignes);
  for (const l of lignes) {
    const voies = suivi(l), trouves = voies.flatMap((s) => deLaVoie(s).map((c) => (voies.length > 1 ? { ...c, detail: [s.voie, c.detail].filter(Boolean).join(" : ") } : c)));
    if (l.etat !== "hors ligne") {
      trouves.push(...l.flux.flatMap(cadence).slice(0, 1));
      const r = memeModele.get(l);
      if (r) trouves.push(r);
    }
    l.constats = trouves.sort((a, b) => ordre.indexOf(a.type) - ordre.indexOf(b.type));
  }
}

/** Les constats regroupés par nature, pour l'onglet Caméras et le rapport. */
export function regrouperConstats(lignes: LigneCamera[]): GroupeConstats[] {
  return (Object.keys(REGLES) as TypeControle[]).map((type) => ({
    type, ...REGLES[type],
    cameras: lignes.flatMap((camera) => {
      const c = camera.constats.filter((x) => x.type === type);
      return c.length ? [{ camera, detail: c.map((x) => x.detail).filter(Boolean).join(", ") }] : [];
    }),
  })).filter((g) => g.cameras.length);
}

export const libelleConstat = (c: Constat) => `${REGLES[c.type].titre}${c.detail ? ` : ${c.detail}` : ""}`;
