/**
 * Inventaire des serveurs, des PC et des VM, écrit par « Inventaire du PC.bat »
 * (un fichier .json par machine). Chaque machine se rattache à la carte par ses
 * adresses MAC, sinon son IP, sinon son nom : elle garde donc son switch et
 * son port. Le détail (Windows, disques…) reste à côté du texte de la carte :
 * il ne part jamais dans la visionneuse ni dans les exports du plan.
 */
import { macSimple } from "./genetec.ts";
import type { ChargeArchiveur } from "./flux.ts";
import { analyser, type Equipement, type Inventaire } from "./saisie.ts";

export type Volume = { lettre: string; nom: string; total: number; libre: number; systeme: boolean };
export type Disque = { modele: string; type: string; bus: string; serie: string; taille: number; etat: string; /** % */ usure: number; /** Heures de marche. */ heures: number };
/** Ce qui n'existe que sur une machine physique. */
export type Materiel = {
  format: string; bios: string; biosDate: string;
  barrettes: { taille: number; type: string }[]; emplacements: number;
  graphiques: string[]; ecrans: { modele: string; serie: string; annee: number }[]; raid: string[];
  /** Machines virtuelles d'un hôte Hyper-V. */ vms: { nom: string; marche: boolean }[];
};
export type Carte = { nom: string; modele: string; mac: string; ips: string[]; branchee: boolean; vitesse: number };
export type Systeme = {
  nom: string; site: string; /** Date de l'inventaire (ISO). */ date: string;
  genre: "serveur" | "poste";
  /** Hyperviseur d'une machine virtuelle (« VMware », « Hyper-V »…), vide pour une machine physique ; et son hôte s'il est connu. */
  virtuel: string; hote: string;
  fabricant: string; modele: string; serie: string;
  windows: string; build: string; edition: string; demarre: string; correctif: string;
  processeur: string; processeurs: number; coeurs: number; /** Go */ memoire: number;
  volumes: Volume[]; disques: Disque[]; cartes: Carte[]; materiel: Materiel | null;
  heure: { serveur: string; source: string; synchro: string };
  video: { nom: string; marche: boolean; auto: boolean }[];
};
export type Gravite = "critique" | "importante" | "a-verifier";
/** `remplacer` : ce constat demande un achat (liste « À remplacer »). */
export type ConstatSysteme = { gravite: Gravite; titre: string; conseil: string; remplacer?: { quoi: "Disque" | "Windows"; modele: string } };

/** Le nom donné par le script : sert à le reconnaître dans un dossier de relevés. */
export const estFichierInventaire = (nom: string) => /^inventaire pc - .+\.json$/i.test(nom);
/** Les tableaux et la liste que le script range à côté, pour Excel et pour lui-même. */
export const estTableauDuScript = (nom: string) => /^(inventaire materiel|composants) - .*\.csv$|^machines\.txt$/i.test(nom);

const plier = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const t = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");
const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
type Brut = Record<string, unknown>;
const l = (v: unknown): Brut[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);

function lireMateriel(b: Brut | null | undefined): Materiel | null {
  if (!b || typeof b !== "object") return null;   // machine virtuelle, ou script d'avant la version 1.2
  return {
    format: t(b.format), bios: t(b.bios), biosDate: t(b.biosDate), emplacements: n(b.emplacements),
    barrettes: l(b.barrettes).map((x) => ({ taille: n(x.taille), type: t(x.type) })),
    graphiques: l(b.graphiques).map((x) => t(x.modele)).filter(Boolean),
    ecrans: l(b.ecrans).map((x) => ({ modele: t(x.modele) || t(x.fabricant), serie: t(x.serie), annee: n(x.annee) })),
    raid: Array.isArray(b.raid) ? b.raid.map(t).filter(Boolean) : [],
    vms: l(b.vms).map((x) => ({ nom: t(x.nom), marche: x.marche === true })),
  };
}

/** Un fichier du script → la fiche de la machine (seuls les champs connus sont repris). */
export function lireInventaire(texte: string): Systeme {
  let b: Brut;
  try { b = JSON.parse(texte.replace(/^\uFEFF/, "")); } catch { throw new Error("fichier abîmé ou incomplet : relancez « Inventaire du PC.bat » sur cette machine"); }
  if (b?.format !== "topologie-inventaire-pc" || !t(b.nom)) throw new Error("ce n'est pas un fichier de « Inventaire du PC.bat »");
  const h = (b.heure ?? {}) as Brut;
  const video = l(b.video).map((x) => ({ nom: t(x.nom), marche: x.marche === true, auto: x.auto === true }));
  return {
    nom: t(b.nom), site: t(b.site), date: t(b.date),
    // Beaucoup d'archiveurs tournent sur un Windows de bureau : le service d'enregistrement les trahit.
    genre: b.serveur === true || video.some((v) => /server|serveur|record|archiv|directory/i.test(v.nom)) ? "serveur" : "poste",
    virtuel: t(b.virtuel), hote: t(b.hote),
    fabricant: t(b.fabricant), modele: t(b.modele), serie: t(b.serie),
    windows: t(b.windows).replace(/^Microsoft\s+/i, ""), build: t(b.build), edition: t(b.edition), demarre: t(b.demarre), correctif: t(b.correctif),
    processeur: t(b.processeur).replace(/\((R|TM)\)/gi, "").replace(/\s+/g, " "), processeurs: n(b.processeurs) || 1, coeurs: n(b.coeurs), memoire: n(b.memoire),
    volumes: l(b.volumes).map((v) => ({ lettre: t(v.lettre), nom: t(v.nom), total: n(v.total), libre: n(v.libre), systeme: v.systeme === true })),
    disques: l(b.disques).map((d) => ({ modele: t(d.modele), type: t(d.type), bus: t(d.bus), serie: t(d.serie), taille: n(d.taille), etat: t(d.etat), usure: n(d.usure), heures: n(d.heures) })),
    materiel: lireMateriel(b.materiel as Brut),
    cartes: l(b.cartes).map((c) => ({ nom: t(c.nom), modele: t(c.modele), mac: macSimple(t(c.mac)), ips: Array.isArray(c.ips) ? c.ips.map(t).filter(Boolean) : [], branchee: c.branchee === true, vitesse: n(c.vitesse) })),
    heure: { serveur: t(h.serveur), source: t(h.source), synchro: t(h.synchro) },
    video,
  };
}

/** Ajoute une machine ; un inventaire plus récent de la même machine remplace l'ancien. */
export function ajouterSysteme(avant: Systeme[] | undefined, s: Systeme): Systeme[] {
  const deja = (avant ?? []).find((x) => plier(x.nom) === plier(s.nom));
  if (deja && deja.date > s.date) return avant!;
  return [...(avant ?? []).filter((x) => x !== deja), s];
}

/* ---------------- rattachement à la carte ---------------- */
const RESEAU = new Set(["switch", "passerelle", "parefeu", "onduleur", "borne"]);
const macDe = (e: Equipement) => macSimple(e.kv.find(([k]) => k === "mac")?.[1] ?? "");
/** Un nom donné par le relevé, faute de mieux : « SRV-5-1 » (fin de l'IP) ou « PC-0100 » (fin de la MAC). Un nom choisi à la main est gardé. */
function nomInvente(e: Equipement): boolean {
  const fin = plier(e.nom.replace(/^[A-Z]{2,4}-/, "")), octets = e.ip?.split("/")[0].split(".") ?? [];
  if (fin === plier(e.nom) || fin.length < 2) return false;
  return fin === octets.slice(2).join("") || fin === octets.join("") || (fin.length >= 4 && macDe(e).toLowerCase().endsWith(fin));
}
const modeleDe = (s: Systeme) => [s.fabricant, s.modele].filter(Boolean).join(" ").replace(/[|,;]+/g, " ").replace(/\s+/g, " ").trim();
/** Un nom utilisable dans le texte de la carte. */
const nomPropre = (s: string) => s.trim().replace(/[|:,;\s]+/g, "-").replace(/^-+|-+$/g, "");
const echapRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Les équipements de la carte qui sont cette machine (plusieurs si elle a plusieurs cartes réseau). */
function equipementsDe(s: Systeme, eq: Equipement[]): Equipement[] {
  const macs = new Set(s.cartes.map((c) => c.mac).filter(Boolean)), ips = new Set(s.cartes.flatMap((c) => c.ips));
  const possibles = eq.filter((e) => !RESEAU.has(e.genre));
  const parMac = possibles.filter((e) => macs.has(macDe(e)));
  // Une IP ne suffit pas si l'équipement a une autre MAC, ou si c'est une caméra : l'adresse a pu être reprise.
  const parIp = possibles.filter((e) => e.ip && ips.has(e.ip.split("/")[0]) && !macDe(e) && e.genre !== "camera");
  const trouves = [...new Set([...parMac, ...parIp])];
  return trouves.length ? trouves : possibles.filter((e) => plier(e.nom) === plier(s.nom) && e.genre !== "camera").slice(0, 1);
}

/** La machine de chaque équipement de la carte qui en a une. */
export function systemesParEquipement(inv: Inventaire, systemes: Systeme[] | undefined): Map<string, Systeme> {
  const m = new Map<string, Systeme>();
  (systemes ?? []).forEach((s) => equipementsDe(s, inv.equipements).forEach((e) => m.set(e.nom, s)));
  return m;
}

export type RapprochementSystemes = { texte: string; renommees: [string, string][]; trouvees: number; ajoutees: string[] };

/**
 * Écrit les machines dans le texte de la carte : un nom inventé par le relevé (« SRV-5-1 ») devient le
 * nom Windows, le type est corrigé, et une machine que le réseau ne montre pas est ajoutée sans câble.
 */
export function rapprocherSystemes(texte: string, systemes: Systeme[] | undefined, siteParDefaut: string): RapprochementSystemes {
  const res: RapprochementSystemes = { texte, renommees: [], trouvees: 0, ajoutees: [] };
  if (!systemes?.length) return res;
  const inv = analyser(texte), noms = new Set(inv.equipements.map((e) => e.nom)), lignes = texte.split("\n"), nouvelles: string[] = [];
  const site = inv.sites[0]?.nom;
  for (const s of systemes) {
    const propre = nomPropre(s.nom), trouves = equipementsDe(s, inv.equipements);
    if (trouves.length) res.trouvees++;
    trouves.forEach((e, i) => {
      const k = e.ligne - 1, tete = lignes[k]?.match(/^(\s*)(\S+)(\s+)([^|,]+?)(\s*(?:\||$))/);
      if (!tete || tete[4].trim() !== e.nom) return;   // ligne à plusieurs équipements : on n'y touche pas
      const invente = nomInvente(e);
      const voulu = i ? `${propre}-carte-${i + 1}` : propre;
      const nom = invente && !noms.has(voulu) ? voulu : e.nom;
      const genre = e.genre === "nvr" || e.genre === "nas" || e.genre === s.genre ? tete[2] : s.genre;
      let ligne = tete[1] + genre + tete[3] + nom + tete[5] + lignes[k].slice(tete[0].length);
      // Le relevé ne devine que la marque (« Dell », d'après la MAC) : le vrai modèle la remplace.
      const modele = modeleDe(s), connu = ligne.match(/\|\s*mod[eè]le\s+([^|]*?)\s*(?=\||$)/i);
      if (s.modele && !connu) ligne += ` | modèle ${modele}`;
      else if (s.modele && connu && connu[1] !== modele && plier(modele).startsWith(plier(connu[1]))) ligne = ligne.replace(connu[0], () => `| modèle ${modele} `).trimEnd();
      lignes[k] = ligne;
      if (nom !== e.nom) { noms.delete(e.nom); noms.add(nom); res.renommees.push([e.nom, nom]); }
    });
    if (trouves.length || !propre || noms.has(propre)) continue;
    const c = s.cartes.find((x) => x.branchee && x.ips.length) ?? s.cartes.find((x) => x.ips.length) ?? s.cartes[0];
    noms.add(propre); res.ajoutees.push(propre);
    nouvelles.push([`${s.genre} ${propre}`, c?.ips[0] && `ip ${c.ips[0]}`, s.modele && `modèle ${modeleDe(s)}`,
      c?.mac && `mac=${c.mac.match(/../g)!.join(":")}`, site && `@${site}`].filter(Boolean).join(" | "));
  }
  let sortie = lignes.join("\n");
  for (const [a, b] of res.renommees) sortie = sortie.replace(new RegExp(`(?<![\\w.-])${echapRe(a)}(?![\\w.-])`, "g"), () => b);
  if (nouvelles.length) {
    const entete = "# Serveurs et PC inventoriés, pas vus sur le réseau (switch non relevé ?)";
    sortie = sortie.replace(/\s*$/, sortie.trim() ? "\n\n" : "") + `${entete}\n${site ? "" : `site ${siteParDefaut}\n`}${nouvelles.join("\n")}\n`;
  }
  res.texte = sortie;
  return res;
}

/* ---------------- ce qu'il faut contrôler ---------------- */
/**
 * Dernier jour des correctifs de Microsoft, par numéro de version (source : learn.microsoft.com/lifecycle,
 * relevé en décembre 2026, hors prolongations payantes). Une version absente ne déclenche rien.
 */
const FIN_SERVEUR: Record<string, string> = {
  7601: "2020-01-14", 9200: "2023-10-10", 9600: "2023-10-10", 14393: "2027-01-12", 17763: "2029-01-09", 20348: "2031-10-14", 26100: "2034-11-14",
};
const FIN_POSTE: Record<string, string> = {
  7601: "2020-01-14", 9600: "2023-01-10", 19045: "2025-10-14", 22631: "2025-11-11", 26100: "2026-10-13", 26200: "2027-10-12",
};
const FIN_ENTREPRISE: Record<string, string> = { ...FIN_POSTE, 22631: "2026-11-10", 26100: "2027-10-12", 26200: "2028-10-10" };
const FIN_LTSC: Record<string, string> = { 14393: "2026-10-13", 17763: "2029-01-09", 19044: "2027-01-12", 26100: "2029-10-09" };
const FIN_IOT_LTSC: Record<string, string> = { ...FIN_LTSC, 19044: "2032-01-13", 26100: "2034-10-10" };

export function finDeSuivi(s: Systeme): string | null {
  if (/server/i.test(s.windows) || /^Server/i.test(s.edition)) return FIN_SERVEUR[s.build] ?? null;
  if (/^IoTEnterpriseS/i.test(s.edition)) return FIN_IOT_LTSC[s.build] ?? null;
  if (/^EnterpriseS/i.test(s.edition)) return FIN_LTSC[s.build] ?? null;
  return (/^(Enterprise|Education|IoTEnterprise)/i.test(s.edition) ? FIN_ENTREPRISE : FIN_POSTE)[s.build] ?? null;
}

const jour = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { timeZone: "UTC" }); };
/** « 240 Go », « 16 To ». */
export const taille = (go: number) => (go >= 1000 ? `${(go / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} To` : `${Math.round(go).toLocaleString("fr-FR")} Go`);
const debit = (mb: number) => (mb >= 1000 ? `${(mb / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Gb/s` : `${mb} Mb/s`);
const HEURES_AN = 8766, ANS_DISQUE = 5;
const PILOTE_DE_BASE = /microsoft basic display|carte (vidéo|d'affichage) de base microsoft|standard vga/i;
const SANS_FIL = /wi-?fi|wireless|802\.11|sans fil/i;

/** Ce qu'il y a à contrôler sur une machine, du plus grave au moins grave. */
export function controlerSysteme(s: Systeme, maintenant = new Date()): ConstatSysteme[] {
  const c: ConstatSysteme[] = [], ajouter = (gravite: Gravite, titre: string, conseil: string, remplacer?: ConstatSysteme["remplacer"]) => c.push({ gravite, titre, conseil, ...(remplacer ? { remplacer } : {}) });
  for (const d of s.disques) {
    const disque = { quoi: "Disque" as const, modele: [d.modele || "modèle inconnu", d.taille ? taille(d.taille) : ""].filter(Boolean).join(" · ") };
    if (d.etat === "panne") ajouter("critique", `Disque en panne : ${d.modele || "modèle inconnu"}`, "Sauvegarder ce qui peut l'être et remplacer le disque.", disque);
    else if (d.etat === "attention") ajouter("critique", `Disque fatigué : ${d.modele || "modèle inconnu"}`, "Windows annonce une panne probable : préparer un disque de remplacement.", disque);
    if (d.usure >= 80) ajouter(d.usure >= 90 ? "importante" : "a-verifier", `Disque SSD usé à ${d.usure} % : ${d.modele}`, "À 100 %, la durée de vie prévue par le fabricant est atteinte : prévoir le remplacement.", disque);
    if (d.type === "HDD" && d.heures >= ANS_DISQUE * HEURES_AN) ajouter("a-verifier", `Disque en marche depuis ${Math.floor(d.heures / HEURES_AN)} ans : ${d.modele}`, "Le risque de panne augmente avec l'âge : prévoir un disque d'avance.", disque);
  }
  for (const v of s.video) if (v.auto && !v.marche) ajouter("importante", `Service arrêté : ${v.nom}`, "Il devrait démarrer seul : le relancer, puis lire le journal d'événements de Windows.");
  for (const v of s.volumes) {
    if (!v.total) continue;
    const reste = `${taille(v.libre)} libres sur ${taille(v.total)}`, part = v.libre / v.total;
    if (v.systeme && (part < 0.03 || v.libre < 2)) ajouter("critique", `Disque Windows ${v.lettre} plein : ${reste}`, "Windows et la vidéo peuvent s'arrêter : libérer de la place tout de suite.");
    else if (v.systeme && (part < 0.1 || v.libre < 10)) ajouter("importante", `Disque Windows ${v.lettre} presque plein : ${reste}`, "Vider les fichiers temporaires et les anciens journaux.");
    // Un disque d'enregistrement vidéo est presque plein en temps normal : les plus vieilles images sont effacées.
    else if (!v.systeme && part < 0.05 && !s.video.length) ajouter("a-verifier", `Disque ${v.lettre} presque plein : ${reste}`, "Normal seulement si ce disque sert à l'enregistrement vidéo.");
  }
  for (const k of s.cartes) {
    if (k.branchee && k.vitesse && k.vitesse <= 100 && !SANS_FIL.test(`${k.nom} ${k.modele}`)) {
      ajouter(s.genre === "serveur" ? "importante" : "a-verifier", `Carte réseau « ${k.nom || k.modele} » à ${debit(k.vitesse)}`, "Câble abîmé, port du switch ou réglage forcé : une carte récente doit monter à 1 Gb/s.");
    }
  }
  if (s.genre === "poste" && s.materiel?.graphiques.some((g) => PILOTE_DE_BASE.test(g))) ajouter("a-verifier", "Pilote de la carte graphique absent", "Windows utilise son pilote de base : l'affichage des caméras sera lent. Installer le pilote du fabricant.");
  if (s.heure.synchro === "non") {
    ajouter(s.genre === "serveur" ? "importante" : "a-verifier", "Heure non synchronisée",
      `${/time\.windows\.com|pool\.ntp\.org/i.test(s.heure.serveur) ? `Réglée sur ${s.heure.serveur.split(/\s/)[0]}, injoignable sans Internet. ` : ""}La régler sur le serveur de temps du site : sans la bonne heure, les images ne sont pas exploitables.`);
  } else if (s.heure.synchro === "arrete") ajouter("a-verifier", "Service de temps de Windows arrêté", "Vérifier que l'heure est juste, ou qu'un autre logiciel la règle.");
  const fin = finDeSuivi(s);
  if (fin) {
    const reste = (new Date(`${fin}T23:59:59Z`).getTime() - maintenant.getTime()) / 86400000;
    if (reste < 0) ajouter("importante", `${s.windows} n'est plus suivi depuis le ${jour(fin)}`, "Plus de correctifs de sécurité, sauf prolongation payante : prévoir le remplacement ; d'ici là, garder la machine isolée.", { quoi: "Windows", modele: s.windows });
    else if (reste < 365) ajouter("a-verifier", `${s.windows} : fin des correctifs le ${jour(fin)}`, "Prévoir la mise à niveau dans le prochain budget.", { quoi: "Windows", modele: s.windows });
  }
  const ordre: Gravite[] = ["critique", "importante", "a-verifier"];
  return c.sort((a, b) => ordre.indexOf(a.gravite) - ordre.indexOf(b.gravite));
}

/** Jours d'enregistrement que tient un archiveur : place hors disque Windows ÷ débit de ses caméras. */
export function joursEnregistrement(s: Systeme, a: ChargeArchiveur | undefined): number | null {
  const place = s.volumes.filter((v) => !v.systeme).reduce((x, v) => x + v.total, 0);
  return place && a?.kbps && s.video.length ? (place * 8e6) / a.kbps / 86400 : null;
}

/** « 2 × 16 Go DDR4, 14 emplacements libres ». */
export function barrettesDe(m: Materiel): string {
  const groupes = new Map<string, number>();
  for (const b of m.barrettes) { const k = `${b.taille} Go ${b.type}`.trim(); groupes.set(k, (groupes.get(k) ?? 0) + 1); }
  const libres = m.emplacements - m.barrettes.length;
  return [...groupes].map(([k, x]) => `${x} × ${k}`).join(" + ") + (groupes.size && libres > 0 ? `, ${libres} emplacement${libres > 1 ? "s" : ""} libre${libres > 1 ? "s" : ""}` : "");
}
/** Ce que la fiche ajoute pour une machine physique. */
function ficheMateriel(s: Systeme): [string, string | false][] {
  const m = s.materiel;
  if (!m) return [];
  return [
    ["Barrettes", barrettesDe(m)],
    ...s.disques.map((d): [string, string] => ["Disque physique", [d.modele, [d.type, d.bus].filter(Boolean).join(" "), d.taille && taille(d.taille), d.usure && `usé à ${d.usure} %`, d.serie && `n° ${d.serie}`].filter(Boolean).join(" · ")]),
    ["Carte RAID", m.raid.length > 0 && `${m.raid.join(", ")} : l'état de chaque disque se lit dans l'outil du fabricant (iDRAC, iLO…)`],
    ["Carte graphique", m.graphiques.join(", ")],
    ...m.ecrans.map((e): [string, string] => ["Écran", [e.modele, e.serie && `n° ${e.serie}`, e.annee && String(e.annee)].filter(Boolean).join(" · ")]),
    ["BIOS", [m.bios, jour(m.biosDate) && `du ${jour(m.biosDate)}`].filter(Boolean).join(" ")],
    ["VM hébergées", m.vms.map((v) => `${v.nom}${v.marche ? "" : " (arrêtée)"}`).join(", ")],
  ];
}

/** Les lignes de la fiche d'un équipement. */
export function ficheSysteme(s: Systeme): [string, string][] {
  const f: [string, string | false][] = [
    ["Inventaire", jour(s.date) && `du ${jour(s.date)}`],
    ...controlerSysteme(s).map((c): [string, string] => ["À contrôler", c.titre.replace(/ (?=[:»]|[GMT]o\b|[GM]b\/s)/g, "\u00a0")]),
    ["Nom Windows", s.nom],
    ["Windows", [s.windows, s.build && `build ${s.build}`].filter(Boolean).join(" · ")],
    ["Machine virtuelle", s.virtuel && `${s.virtuel}${s.hote ? `, sur ${s.hote}` : ""}`],
    ["Matériel", [[s.fabricant, s.modele].filter(Boolean).join(" "), s.materiel?.format.toLowerCase()].filter(Boolean).join(" · ")],
    ["N° de série", s.serie],
    ["Processeur", s.processeur && `${s.processeurs > 1 ? `${s.processeurs} × ` : ""}${s.processeur}${s.coeurs ? ` · ${s.coeurs} cœurs` : ""}`],
    ["Mémoire", !!s.memoire && `${s.memoire} Go`],
    ...ficheMateriel(s),
    ...s.volumes.map((v): [string, string] => [`Disque ${v.lettre}`, `${taille(v.libre)} libres sur ${taille(v.total)}${v.nom ? ` (${v.nom})` : ""}`]),
    ...s.cartes.filter((c) => c.branchee || c.ips.length).map((c): [string, string] => ["Carte réseau", [c.nom || c.modele, c.ips.join(", "), c.branchee ? c.vitesse && debit(c.vitesse) : "débranchée"].filter(Boolean).join(" · ")]),
    ["Heure", s.heure.synchro === "oui" ? `synchronisée sur ${s.heure.source}` : s.heure.synchro === "non" ? "non synchronisée" : ""],
    ...s.video.map((v): [string, string] => ["Service vidéo", `${v.nom} : ${v.marche ? "en marche" : "arrêté"}`]),
    ["Démarré le", jour(s.demarre)],
    ["Dernier correctif", jour(s.correctif)],
  ];
  return f.filter((x): x is [string, string] => !!x[1]);
}
