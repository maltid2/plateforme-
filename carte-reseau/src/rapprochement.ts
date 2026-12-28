/**
 * Rapprochement : tout ce qu'on importe se rattache au même site.
 * L'Excel des caméras (ou l'export Genetec) donne les vrais noms et complète
 * les caméras trouvées par le relevé des switchs, reconnues par leur adresse
 * MAC, sinon leur IP. Ça marche dans n'importe quel ordre : le relevé avant
 * l'Excel, ou l'inverse.
 */
import "./releve/carto-core.js";
import { analyser, SITE_DEFAUT, type Equipement, type Genre, type Inventaire } from "./saisie.ts";
import { cleNom, regroupement } from "./noms.ts";
import { tableurVersTexte } from "./tableur.ts";
import { PLACE_A_LA_MAIN, placer, type Positions } from "./positions.ts";
import { macSimple, type Genetec } from "./genetec.ts";
import { estClasseurMilestone, estExportMilestone } from "./milestone.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
const C = (globalThis as any).CartoCore;

/** Une caméra de l'inventaire (Excel du client, export Genetec). */
export type FicheCamera = { nom: string; ip: string; mac: string; modele: string; source: string; };
export type Cameras = { sources: { nom: string; date: string; lignes: number }[]; fiches: FicheCamera[]; liens?: Lien[] };
/** Un câble lu dans l'Excel : ses deux bouts, avec le type de chacun. */
/** `options` : le type de câble, le VLAN… tels qu'ils s'écrivent dans la carte. */
export type Lien = { a: Bout; b: Bout; fibre: boolean; source: string; options?: string };
type Bout = { nom: string; port: string; genre: Genre };

const plier = (s: string) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Les caméras d'un tableau : une colonne Nom, et l'IP ou la MAC (en-têtes en français ou en anglais). */
export function lireCameras(tableaux: string[][][], source: string): FicheCamera[] {
  const fiches: FicheCamera[] = [];
  for (const rows of tableaux) {
    if (!rows.length) continue;
    const r = C.parseGenetecRows(rows, source);
    if (r.error) continue;
    for (const u of r.units) {
      if (!u.name) continue;
      fiches.push({ nom: String(u.name).split(" / ")[0].trim(), ip: u.ip || "", mac: macSimple(u.mac), modele: [u.manufacturer, u.model].filter(Boolean).join(" ").trim(), source });
    }
  }
  return fiches;
}

/** Tous les câbles d'un Excel, quelle que soit sa présentation (colonnes « Switch » et « Port », onglet de câbles, tableau de brassage…). */
export function lireLiens(tableaux: string[][][], source: string): Lien[] {
  let inv: Inventaire;
  try { inv = analyser(tableurVersTexte(tableaux.map((lignes) => ({ nom: "", lignes }))).texte); } catch { return []; }
  const genre = new Map(inv.equipements.map((e) => [e.nom, e.genre]));
  return inv.liaisons.filter((l) => genre.has(l.a) && genre.has(l.b)).map((l) => ({
    a: { nom: l.a, port: l.portA ?? "", genre: genre.get(l.a)! }, b: { nom: l.b, port: l.portB ?? "", genre: genre.get(l.b)! }, fibre: l.media === "fibre", source }));
}

/** Le numéro au bout d'un port : « Gi1/0/5 », « 5 » → 5 ; les cages fibre à part. */
const numeroPort = (p: string) => (/^(sfp|te|xg)/i.test(p) ? "f" : "") + (p.match(/(\d+)$/)?.[1] ?? p);

/**
 * Écrit dans la carte les câbles de l'Excel que le relevé ne donne pas. Le relevé l'emporte toujours : une caméra
 * déjà branchée ou un port déjà occupé ne changent pas. Ce que l'Excel nomme et que la carte n'a pas est ajouté.
 */
export function brancher(texte: string, liens: Lien[], siteParDefaut = "Site"): { texte: string; cables: number; ajoutes: string[]; occupes: string[] } {
  const inv = analyser(texte), noms = new Map(inv.equipements.map((e) => [cleNom(e.nom), e])), site = inv.sites[0]?.nom;
  const paires = new Set(inv.liaisons.map((l) => [cleNom(l.a), cleNom(l.b)].sort().join("§")));
  const branches = new Set(inv.liaisons.flatMap((l) => [cleNom(l.a), cleNom(l.b)]));
  const pris = new Map(inv.liaisons.flatMap((l) => [[`${cleNom(l.a)}:${numeroPort(l.portA ?? "")}`, l.b], [`${cleNom(l.b)}:${numeroPort(l.portB ?? "")}`, l.a]]));
  const lignes: string[] = [], nouveaux = new Map<string, Bout>(), occupes: string[] = [];
  for (const l of liens) {
    const ka = cleNom(l.a.nom), kb = cleNom(l.b.nom), paire = [ka, kb].sort().join("§");
    if (paires.has(paire) || [l.a, l.b].some((x) => (noms.get(cleNom(x.nom))?.genre ?? x.genre) === "camera" && branches.has(cleNom(x.nom)))) continue;
    const gene = [l.a, l.b].find((x) => x.port && pris.has(`${cleNom(x.nom)}:${numeroPort(x.port)}`));
    if (gene) { occupes.push(`${gene.nom} port ${gene.port}`); continue; }
    for (const x of [l.a, l.b]) { if (!noms.has(cleNom(x.nom))) nouveaux.set(cleNom(x.nom), x); if (x.port) pris.set(`${cleNom(x.nom)}:${numeroPort(x.port)}`, x.nom); }
    paires.add(paire); branches.add(ka).add(kb);
    const bout = (x: Bout) => `${noms.get(cleNom(x.nom))?.nom ?? x.nom}${x.port ? `:${x.port}` : ""}`;
    lignes.push(`${bout(l.a)} -> ${bout(l.b)}${l.options ? ` | ${l.options}` : l.fibre ? " | fibre" : ""}`);
  }
  if (!lignes.length) return { texte, cables: 0, ajoutes: [], occupes };
  const ajoutes = [...nouveaux.values()];
  const t = texte.replace(/\s*$/, texte.trim() ? "\n\n" : "") + "# Câbles de l'Excel\n" + (site || !ajoutes.length ? "" : `site ${siteParDefaut}\n`)
    + [...ajoutes.map((x) => `${x.genre} ${x.nom}${site ? ` | @${site}` : ""}`), ...lignes].join("\n") + "\n";
  return { texte: t, cables: lignes.length, ajoutes: ajoutes.map((x) => x.nom), occupes };
}

/**
 * Complète une carte avec un autre tableau du même site : les équipements qu'elle n'a pas (ni par le nom, ni par
 * l'IP), puis leurs câbles. Rien de ce qui est déjà écrit ne change.
 */
export function completer(texte: string, autre: string): { texte: string; ajoutes: number; cables: number; occupes: string[] } {
  const ici = analyser(texte), la = analyser(autre), sites = regroupement(ici.sites.map((s) => s.nom));
  const ipDe = (e: Equipement) => e.ip?.split("/")[0], connus = new Map<string, string>(), lignes: string[] = [];
  const trouver = (e: Equipement) => ici.equipements.find((x) => cleNom(x.nom) === cleNom(e.nom)) ?? (ipDe(e) ? ici.equipements.find((x) => ipDe(x) === ipDe(e)) : undefined);
  for (const e of la.equipements) {
    const deja = trouver(e);
    connus.set(e.nom, deja?.nom ?? e.nom);
    if (deja) continue;
    const site = e.site === SITE_DEFAUT && ici.sites.length ? ici.sites[0].nom : sites.ranger(e.site), lieux = regroupement(ici.equipements.filter((x) => x.site === site && x.point).map((x) => x.point!));
    lignes.push([`${e.genre} ${e.nom}`, e.ip, ...e.infos, `site=${site}`, e.point && `point=${lieux.ranger(e.point)}`, e.baie && `baie=${e.baie}`, ...e.kv.map(([k, v]) => `${k}=${v}`)].filter(Boolean).join(" | "));
  }
  const genre = new Map(la.equipements.map((e) => [e.nom, e.genre])), bout = (nom: string, port?: string): Bout => ({ nom: connus.get(nom)!, port: port ?? "", genre: genre.get(nom)! });
  const t = lignes.length ? `${texte.trimEnd()}\n\n# Ajoutés d'un tableau\n${lignes.join("\n")}\n` : texte;
  const r = brancher(t, la.liaisons.filter((l) => connus.has(l.a) && connus.has(l.b)).map((l) => ({ a: bout(l.a, l.portA), b: bout(l.b, l.portB), fibre: l.media === "fibre", source: "", options: [l.media, l.mode, l.vlans && `vlan=${l.vlans}`, l.libelle].filter(Boolean).join(" | ") })));
  return { texte: r.texte, ajoutes: lignes.length, cables: r.cables, occupes: r.occupes };
}

/** Ajoute les caméras d'un fichier ; un nouvel import du même fichier remplace l'ancien. */
export function ajouterCameras(avant: Cameras | undefined, fiches: FicheCamera[], source: string, liens: Lien[] = []): Cameras {
  return {
    sources: [...(avant?.sources ?? []).filter((s) => s.nom !== source), { nom: source, date: new Date().toISOString(), lignes: fiches.length }],
    fiches: [...(avant?.fiches ?? []).filter((f) => f.source !== source), ...fiches],
    liens: [...(avant?.liens ?? []).filter((f) => f.source !== source), ...liens],
  };
}

const COMMENCE_BATIMENT = /^(batiment|bat|building|bldg|immeuble|pavillon|bloc|aile|parking|local|site|entree|accueil)\b/;
/**
 * Un Excel qui n'a que le nom et la position GPS : ses caméras existent aussi hors de la Carte GPS.
 * Les bâtiments (« Bâtiment A », « Parking », sans IP), eux, restent de simples points sur la carte.
 */
export function fichesDesPositions(p: Positions | null | undefined, inv?: Inventaire): FicheCamera[] {
  const connus = inv ? new Set(placer(inv, p).filter((x) => x.lieu).map((x) => x.nom)) : new Set<string>();
  return (p?.points ?? []).filter((x) => x.nom && x.source !== PLACE_A_LA_MAIN && !connus.has(x.nom) && !estSwitch(x.nom)
    && (x.ip || !COMMENCE_BATIMENT.test(x.nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase())))
    .map((x) => ({ nom: x.nom, ip: x.ip, mac: "", modele: "", source: x.source }));
}

/** Les unités d'un export Genetec, vues comme des fiches (leurs noms servent aussi). */
export function fichesGenetec(g: Genetec | undefined): FicheCamera[] {
  return (g?.unites ?? []).filter((u) => u.nom).map((u) => ({ nom: u.nom.split(" / ")[0].trim(), ip: u.ip, mac: macSimple(u.mac), modele: [u.fabricant, u.modele].filter(Boolean).join(" "), source: u.source }));
}

/** Un export Genetec (colonnes Archiveur / État, ou débits des flux) ou Milestone, plutôt qu'une liste de caméras du client. */
export function estExportGenetec(tableaux: string[][][]): boolean {
  return estClasseurMilestone(tableaux) || tableaux.some((rows) => {
    if (!rows.length) return false;
    if (estExportMilestone(rows)) return true;
    if (C.classifyGenetec(rows) === "cfg") return true;
    const r = C.parseGenetecRows(rows, "");
    return !r.error && (r.cols as string[]).some((c) => /^(Archiveur|État)\b/.test(c));
  });
}

/** Un nom utilisable dans le texte de la carte : sans « | », « : », « , » ni espaces. */
const nomPropre = (s: string) => s.trim().replace(/[|:,;]+/g, "-").replace(/\s+/g, "-").replace(/-{2,}/g, "-").replace(/^-|-$/g, "");
const RESEAU = new Set(["switch", "passerelle", "parefeu", "onduleur"]);
const estSwitch = (nom: string) => /^(sw|switch)([\s_-]|\d|$)/i.test(nom.trim());
const echapRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type Rapprochement = {
  texte: string;
  /** [ancien nom, nouveau nom] */
  renommees: [string, string][];
  /** Caméras complétées (IP ou modèle ajoutés). */
  completees: number;
  /** Caméras de l'inventaire vues nulle part sur le réseau : ajoutées à la carte, sans câble. */
  absentes: FicheCamera[];
  /** La carte a déjà un relevé (des switchs) : les absentes n'ont pas été vues sur le réseau. */
  releve: boolean;
};

/**
 * Applique l'inventaire au texte de la carte : chaque équipement retrouvé (MAC, puis IP) prend le nom
 * de l'inventaire et reçoit son IP et son modèle s'ils manquaient. Les câbles suivent le nouveau nom.
 */
export function rapprocher(texte: string, fiches: FicheCamera[], siteParDefaut = "Site", ajouterAbsentes = true): Rapprochement {
  const res: Rapprochement = { texte, renommees: [], completees: 0, absentes: [], releve: false };
  if (!fiches.length) return res;
  const inv = analyser(texte);
  const parMac = new Map<string, FicheCamera>(), parIp = new Map<string, FicheCamera>();
  for (const f of fiches) { if (f.mac) parMac.set(f.mac, f); if (f.ip) parIp.set(f.ip, f); }
  const noms = new Set(inv.equipements.map((e) => e.nom));
  const vues = new Set<FicheCamera>();
  const lignes = texte.split("\n");
  const macDe = (e: Equipement) => macSimple(e.kv.find(([k]) => k === "mac")?.[1] ?? "");
  // Le réseau lui-même (switchs, routeurs) garde les noms du relevé.
  for (const e of inv.equipements.filter((x) => !RESEAU.has(x.genre))) {
    const f = parMac.get(macDe(e)) ?? (e.ip ? parIp.get(e.ip.split("/")[0]) : undefined) ?? fiches.find((x) => plier(x.nom) === plier(e.nom));
    if (!f) continue;
    vues.add(f);
    const i = e.ligne - 1, l = lignes[i];
    // Seulement une ligne qui décrit cet équipement seul (pas « CAM-A x6 » ni « PC-1, PC-2 »).
    const tete = l?.match(/^(\s*\S+\s+)([^|,]+?)(\s*(?:\||$))/);
    if (!tete || tete[2].trim() !== e.nom) continue;
    let ligne = l;
    let change = false;
    if (!e.ip && f.ip) { ligne += ` | ip ${f.ip}`; change = true; }
    if (f.modele && !/\|\s*mod[eè]le\b/i.test(ligne)) { ligne += ` | modèle ${f.modele}`; change = true; }
    const nouveau = nomPropre(f.nom);
    if (nouveau && nouveau !== e.nom && !noms.has(nouveau)) {
      ligne = ligne.replace(tete[0], tete[1] + nouveau + tete[3]);
      noms.delete(e.nom); noms.add(nouveau);
      res.renommees.push([e.nom, nouveau]);
    } else if (change) res.completees++;
    lignes[i] = ligne;
  }
  // Les autres lignes (câbles « sur X:port », « X:port -> Y:port ») suivent les nouveaux noms.
  let t = lignes.join("\n");
  for (const [a, n] of res.renommees) t = t.replace(new RegExp(`(?<![\\w.-])${echapRe(a)}(?![\\w.-])`, "g"), n);
  // Caméras de l'inventaire que le réseau ne montre pas : ajoutées quand même (sans câble), pour que tout soit sur la carte.
  res.absentes = ajouterAbsentes ? fiches.filter((f) => !vues.has(f) && nomPropre(f.nom) && !noms.has(nomPropre(f.nom)) && !estSwitch(f.nom)) : [];
  if (res.absentes.length) {
    const site = inv.sites[0]?.nom;
    const releve = res.releve = inv.equipements.some((e) => e.genre === "switch");
    t = t.replace(/\s*$/, "\n\n") + (releve ? "# Caméras de l'inventaire pas vues sur le réseau (éteintes, ou sur un switch non relevé ?)\n" : "# Caméras de l'inventaire\n")
      + (site ? "" : `site ${siteParDefaut}\n`)
      + res.absentes.map((f) => [`camera ${nomPropre(f.nom)}`, f.ip && `ip ${f.ip}`, f.modele && `modèle ${f.modele}`, f.mac && `mac=${f.mac.match(/../g)!.join(":")}`, site && `@${site}`]
        .filter(Boolean).join(" | ")).join("\n") + "\n";
    res.absentes.forEach((f) => noms.add(nomPropre(f.nom)));
  }
  res.texte = t;
  return res;
}

/** Une phrase pour le bilan : « 12 caméras renommées d'après l'inventaire, 3 complétées, 2 pas vues sur le réseau ». */
export function resume(r: Rapprochement): string {
  const pl = (n: number, m: string) => `${n} ${m}${n > 1 ? "s" : ""}`;
  const morceaux = [
    r.renommees.length ? `${pl(r.renommees.length, "équipement")} ${r.renommees.length > 1 ? "renommés" : "renommé"} d'après l'inventaire` : "",
    r.completees ? `${r.completees} ${r.completees > 1 ? "complétés" : "complété"} (IP, modèle)` : "",
    r.absentes.length ? `${pl(r.absentes.length, "caméra")} de l'inventaire ${r.absentes.length > 1 ? "ajoutées" : "ajoutée"} ${r.releve ? `sans câble, pas ${r.absentes.length > 1 ? "vues" : "vue"} sur le réseau` : "à la carte"} (${r.absentes.slice(0, 5).map((f) => f.nom).join(", ")}${r.absentes.length > 5 ? "…" : ""})` : "",
  ].filter(Boolean);
  return morceaux.join(", ");
}
