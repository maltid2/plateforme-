/**
 * Lecture d'un export Milestone XProtect (.csv), fait avec le module officiel
 * MilestonePSTools :
 *   - `Get-VmsCameraReport` : état, MAC, modèle, firmware, serveur
 *     d'enregistrement, flux et bon déroulement de l'enregistrement ;
 *   - `Export-VmsHardware` : nom, adresse et serveur seulement.
 * Le résultat a la même forme qu'un export Genetec : tout le reste de l'outil
 * (rapprochement, vue Caméras, débits) s'en sert de la même façon.
 *
 * Ces exports peuvent contenir les identifiants des caméras : les colonnes
 * Username et Password ne sont jamais lues.
 */
import { etatDe, type FluxGenetec, type SuiviVideo, type UniteGenetec } from "./genetec.ts";

const plier = (s: string) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const IPV4 = /\b\d{1,3}(?:\.\d{1,3}){3}\b/;
/** Le débit est donné en « bits par seconde / 1 Mo » (1 048 576), avec la virgule ou le point du poste. */
const KBPS_PAR_UNITE = 1048.576;

/** Une ligne lue par nom de colonne ; « Unavailable », « NotIncluded »… comptent comme vides. */
type Ligne = (...colonnes: string[]) => string;

/** Les lignes d'un tableau Milestone, ou null si ce n'en est pas un. */
function lignes(rows: string[][]): Ligne[] | null {
  const i = rows.slice(0, 5).findIndex((r) => {
    const c = new Set(r.map(plier));
    return c.has("name") && c.has("address") && ["recordername", "recordingserver", "hardwarename"].some((x) => c.has(x));
  });
  if (i < 0) return null;
  const place = new Map(rows[i].map((c, j) => [plier(c), j]));
  return rows.slice(i + 1).filter((r) => r.some((v) => v?.trim())).map((r) => (...colonnes) => {
    for (const c of colonnes) {
      const v = (r[place.get(c) ?? -1] ?? "").trim();
      if (v && !/^(unavailable|notincluded|unknown|system\..*)$/i.test(v)) return v;
    }
    return "";
  });
}

export const estExportMilestone = (rows: string[][]) => !!lignes(rows);

/** Le classeur Excel de Milestone (une trentaine d'onglets) : les caméras, adresses et flux y sont éparpillés. */
export const estClasseurMilestone = (tableaux: string[][][]) => tableaux.some((rows) => {
  const c = new Set((rows[0] ?? []).map(plier));
  return ["recordingserver", "hardware", "camera", "channel"].every((x) => c.has(x));
});

const vrai = (v: string) => /^(true|vrai|1)$/i.test(v);
const faux = (v: string) => /^(false|faux|0)$/i.test(v);

function etat(l: Ligne): string {
  if (faux(l("enabled"))) return "Désactivée";
  if (vrai(l("errornoconnection"))) return "Hors ligne (pas de connexion)";
  return l("state");
}

function fluxDe(l: Ligne, sorte: "live" | "recorded", nom: string, source: string): FluxGenetec {
  const debit = Number(l(`current${sorte}bitrate`).replace(/\s/g, "").replace(",", "."));
  return {
    camera: l("name"), ip: l("address").match(IPV4)?.[0] ?? "", flux: nom, source,
    kbps: debit > 0 ? Math.round(debit * KBPS_PAR_UNITE) : 0,
    resolution: l(`current${sorte}resolution`, `configured${sorte}resolution`),
    fps: l(`current${sorte}fps`, `configured${sorte}fps`),
    fpsRegle: l(`configured${sorte}fps`),
    codec: l(`current${sorte}codec`, `configured${sorte}codec`),
  };
}

const booleen = (v: string) => (vrai(v) ? true : faux(v) ? false : undefined);
const decimal = (v: string) => (/^\d+([.,]\d+)?$/.test(v) ? Number(v.replace(",", ".")) : undefined);

function suiviDe(l: Ligne): SuiviVideo {
  return {
    voie: l("name"), horsLigne: etatDe(etat(l)) === "hors ligne",
    active: booleen(l("recordingenabled")), enCours: booleen(l("isrecording")), taux: decimal(l("percentrecordedoneweek")),
    joursPrevus: decimal(l("expectedretentiondays")), joursReels: decimal(l("actualretentiondays")), stockage: l("recordingstoragename"),
    sansLicence: vrai(l("errornotlicensed")), erreurEcriture: vrai(l("errorwritinggop")), debordement: vrai(l("isinoverflow")), reparation: vrai(l("isindbrepair")),
  };
}

export function lireMilestone(rows: string[][], source: string): { unites: UniteGenetec[]; flux: FluxGenetec[] } {
  const appareils = new Map<string, Ligne[]>(), flux: FluxGenetec[] = [];
  for (const l of lignes(rows) ?? []) {
    if (!l("name") || (l("devicetype") && l("devicetype") !== "Camera")) continue;   // micros, haut-parleurs…
    const cle = plier(l("mac", "macaddress")) || l("address") || l("hardwarename");
    appareils.set(cle, [...(appareils.get(cle) ?? []), l]);
    const direct = l("livestream"), enregistre = l("recordedstream");
    // Le même flux regardé et enregistré ne sort qu'une fois de la caméra : compté une fois.
    if (direct && direct === enregistre) flux.push(fluxDe(l, "recorded", "Direct + enregistrement", source));
    else {
      if (direct) flux.push(fluxDe(l, "live", "Direct", source));
      if (enregistre) flux.push(fluxDe(l, "recorded", "Enregistrement", source));
    }
  }
  // Un encodeur ou une caméra à plusieurs objectifs : une ligne par voie, mais un seul appareil sur le réseau.
  const unites = [...appareils.values()].map((voies): UniteGenetec => {
    const l = voies[0], etats = voies.map(etat), hors = etats.filter((e) => etatDe(e) === "hors ligne");
    return {
      nom: voies.map((v) => v("name")).join(" / "), ip: l("address").match(IPV4)?.[0] ?? "", mac: l("mac", "macaddress"),
      fabricant: "", modele: l("model"), firmware: l("firmware", "firmwareversion"), archiveur: l("recordername", "recordingserver"),
      etat: hors.length && voies.length > 1 ? `Hors ligne (${hors.length} voie${hors.length > 1 ? "s" : ""} sur ${voies.length})` : hors[0] ?? etats[0], source,
      suivi: voies.filter((v) => !faux(v("enabled"))).map(suiviDe),
    };
  });
  return { unites, flux };
}

/** Un tableau qui contient des mots de passe en clair : jamais lus ni gardés, mais le fichier est dangereux. */
export const contientMotsDePasse = (tableaux: string[][][]) => tableaux.some((rows) => rows.slice(0, 5).some((r, i) => {
  const j = r.findIndex((c) => /^(password|passwd|pwd|motdepasse|mdp)$/.test(plier(c)));
  return j >= 0 && rows.slice(i + 1).some((x) => x[j]?.trim() && !/^notincluded$/i.test(x[j].trim()));
}));
export const ALERTE_MOTS_DE_PASSE = "Attention : ce fichier contient des mots de passe en clair. L'outil ne les a pas lus, mais supprimez cette colonne ou le fichier.";
