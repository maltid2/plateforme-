/**
 * Relevés des switchs → carte.
 *
 * « Relever les switchs.bat » (dossier `releve/`) se connecte aux switchs et
 * écrit un fichier texte par switch dans `Sites/<site>/Log Switch/`. Ici, on
 * lit ces fichiers avec le moteur d'analyse de Cartographie Réseau v3.2,
 * repris tel quel (`src/releve/`) : marque reconnue, CDP/LLDP, tables MAC et
 * ARP, VLAN, trunks, PoE, anomalies. Le résultat passe par la même lecture
 * que l'export Excel de cet outil (carto.ts), puis devient le texte de la carte.
 *
 * Rien ne se connecte ici : on lit des fichiers déjà enregistrés sur le poste.
 * Les sauvegardes de configuration (`Config Switch`, mots de passe possibles)
 * ne sont jamais lues.
 */
import { estFichierInventaire, estTableauDuScript } from "./systeme.ts";
import "./releve/carto-core.js";
import "./releve/carto-v2.js";
import { cartoVersTexte } from "./carto.ts";
import { ntpDuReleve } from "./horloge.ts";
import type { Feuille, ResultatImport } from "./tableur.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
const C = (globalThis as any).CartoCore;
const V = (globalThis as any).CartoV2;

export type FichierReleve = { nom: string; chemin?: string; texte: string };
export type Anomalie = { gravite: "critique" | "attention" | "info"; equipement: string; port: string; texte: string };
export type ResultatReleve = ResultatImport & { site: string; anomalies: Anomalie[]; fichiers: { nom: string; lu: string }[] };

const ETAT_RELEVE: Record<string, string> = { ok: "Relevé OK", partiel: "Relevé partiel", echec: "Non relevé", inconnu: "Marque inconnue" };

/** « # Relevé Cartovigie - 10.0.0.1 - 25/11/2026 12:02 - site : Melun - script : v5.2 - marque : HP » → « Melun ». */
export function siteDuReleve(t: string): string {
  const m = String(t).slice(0, 400).match(/^\uFEFF?#\s*Relev\S*\s+(?:Cartovigie|Carto R\S+seau)\b.*?\bsite\s*:\s*(.+?)\s+-\s+(?:script|marque)\b/m);
  return m ? m[1].trim() : "";
}

/** Date de l'en-tête (« … - 25/11/2026 12:02 - site : … ») → « 2026-11-25 12:02 ». */
function dateDuReleve(t: string): string {
  const m = t.slice(0, 400).match(/^\uFEFF?#\s*Relev[^\n]*?\b(\d\d)\/(\d\d)\/(\d{4}) (\d\d:\d\d)/);
  return m ? `${m[3]}-${m[2]}-${m[1]} ${m[4]}` : "";
}

/** Noms donnés aux ports d'un switch HP (« show name »), que son tableau des ports ne montre pas. */
function nomsDePorts(t: string): Map<string, string> {
  const bloc = t.match(/^ *Port Names *\r?\n[\s\S]*?-{5}[^\n]*\n((?: +\S[^\n]*\n)*)/m)?.[1] ?? "";
  return new Map([...bloc.matchAll(/^ +(\S+) +\S+ +(\S.*?)\s*$/gm)].map((m) => [m[1], m[2]]));
}

/** Fichiers à laisser de côté : configurations sauvegardées, journaux, anciens relevés. */
export function aIgnorer(f: { nom: string; chemin?: string }): string | null {
  const c = `${f.chemin ?? ""}/${f.nom}`.replace(/\\/g, "/");
  // Sauvegardes de configuration (mots de passe possibles) : rangées dans « Config Switch »,
  // nommées « SW-01 (10.0.0.1) - 2026-11-20 1000.txt ».
  if (/(^|\/)config switch\//i.test(c) || / - \d{4}-\d\d-\d\d \d{4}\.txt$/i.test(f.nom)) return "configuration sauvegardée (jamais lue)";
  if (estFichierInventaire(f.nom)) return "inventaire d'un PC (importé à part)";
  if (estTableauDuScript(f.nom)) return "tableau du script d'inventaire";
  if (/^_|^commandes|^switchs\.txt$|^dernier-site|^cles-switchs|identifiant/i.test(f.nom)) return "fichier du script";
  // Fond de carte IGN (« Preparer la carte du site.bat ») : importé à part, pour la Carte GPS.
  if (/(^|\/)carte\/(carte\.json$|(plan|photo)\/)/i.test(c)) return "fond de carte";
  if (/ - ancien \d{4}-\d\d-\d\d/i.test(f.nom)) return "ancien relevé (remplacé)";
  if (!/\.(txt|log|json|csv)$/i.test(f.nom)) return "format non lu";
  return null;
}

export function relevesVersTexte(fichiers: FichierReleve[]): ResultatReleve {
  const S: any = { version: 2, siteName: "", switches: [], decouverte: null, manualLinks: [], exclusions: [], genetec: null, gconfig: null, positions: {}, opts: {}, cfg: { ...V.DEF_CFG } };
  const lus: { nom: string; lu: string }[] = [], dates = new Map<string, string>(), ntp = new Map<string, string>(), noms = new Map<string, Map<string, string>>();
  for (const f of fichiers) {
    const raison = aIgnorer(f);
    if (raison) { lus.push({ nom: f.nom, lu: `ignoré : ${raison}` }); continue; }
    const texte = f.texte.replace(/^\uFEFF/, "");
    if (/^#\s*Configuration \(/.test(texte)) { lus.push({ nom: f.nom, lu: "ignoré : configuration sauvegardée (jamais lue)" }); continue; }
    try {
      if (/\.json$/i.test(f.nom)) {
        const J = JSON.parse(texte);
        if (J.format !== "carto-reseau-decouverte") { lus.push({ nom: f.nom, lu: "ignoré : JSON non reconnu" }); continue; }
        const r = V.importDecouverte(J);
        S.switches.push(...r.switches); S.decouverte = r.decouverte;
        lus.push({ nom: f.nom, lu: `${r.switches.length} switchs (découverte)` });
      } else if (/\.csv$/i.test(f.nom)) {
        // Export Genetec (inventaire ou configuration) : les vrais noms des caméras.
        const r = V.importGenetecRows(S, C.parseCsvText(texte), f.nom, new Date().toISOString());
        lus.push({ nom: f.nom, lu: `Genetec : ${r.msg}` });
      } else {
        const site = siteDuReleve(texte);
        if (site && !S.siteName) S.siteName = site;
        const s = V.parseReleveV2(texte, f.nom);
        dates.set(s.name, dateDuReleve(texte)); ntp.set(s.name, ntpDuReleve(texte, dateDuReleve(texte).slice(0, 4))); noms.set(s.name, nomsDePorts(texte));
        const i = S.switches.findIndex((x: any) => x.name.toLowerCase() === s.name.toLowerCase() && (!x.mgmtIp || !s.mgmtIp || x.mgmtIp === s.mgmtIp));
        if (i >= 0) S.switches[i] = s; else S.switches.push(s);
        lus.push({ nom: f.nom, lu: `${s.name} (${V.VENDOR_LABEL[s.vendor] || s.vendor || "marque ?"})${site && S.siteName && site !== S.siteName ? ` — site « ${site} »` : ""}` });
      }
    } catch (e) {
      lus.push({ nom: f.nom, lu: `illisible : ${(e as Error).message}` });
    }
  }
  if (!S.switches.length) throw new Error("Aucun relevé de switch dans ces fichiers. Choisissez les .txt du dossier « Log Switch » (créés par « Relever les switchs.bat »).");

  const SV = V.appliquerExclusions(S);
  const M = C.analyze(SV);
  const A: any[] = V.computeAnomalies(SV, M, S.cfg);
  const site = S.siteName || "Site relevé";

  // Les mêmes onglets que l'export Excel de Cartographie Réseau.
  const feuilles: Feuille[] = [
    { nom: "Synthèse", lignes: [["Élément", "Valeur"], ["Site", site]] },
    { nom: "Switchs", lignes: [["Nom", "IP", "Marque", "Modèle", "N° série", "Firmware", "Emplacement", "Relevé", "Raison"],
      ...SV.switches.map((s: any) => [s.name, s.mgmtIp || (s.ips || [])[0] || "", V.VENDOR_LABEL[s.vendor] || s.vendor || "", s.model || "", s.serial || "",
        s.ext?.firmware || "", s.location || "", ETAT_RELEVE[V.statusOfSwitch(s)] || "", s.ext?.releve?.raison || ""])] },
    { nom: "Trunks", lignes: [["Switch", "Port", "VLAN natif", "VLAN autorisés"],
      ...SV.switches.flatMap((s: any) => Object.values(s.ext?.trunks || {}).map((t: any) => [s.name, t.port, t.native || "", t.allowed ? V.compactVlans(t.allowed) : ""]))] },
    { nom: "Liens", lignes: [["De", "Port", "Vers", "Port distant", "Vu des deux côtés", "Média", "Vitesse"],
      ...M.links.map((L: any) => [M.nodeName(L.a), L.aPort || "", M.nodeName(L.b), L.bPort || L.bPortRaw || "", L.both ? "oui" : "non", L.media || "", V.speedLabel(L.speed) || ""])] },
    { nom: "Équipements", lignes: [["Type", "Nom (Genetec si connu)", "Nom réseau (LLDP)", "Archiveur", "IP", "MAC", "Fabricant", "Switch", "Port", "VLAN", "Raccordement"],
      ...M.devices.map((x: any) => [C.CAT_LABEL[x.cat] || x.cat || "", x.name || "", x.gen ? x.netName || "" : "", x.gen ? x.gen.archiver || "" : "", x.ip || "", C.fmtMac(x.mac),
        x.vendor || "", x.loc ? M.nodeName("sw:" + x.loc.sw) || nomSwitch(SV, x.loc.sw) : "", x.loc ? x.loc.port : "", x.vlan || "", x.conf || ""])] },
  ];
  const r = cartoVersTexte(feuilles);

  // Faits utiles à la sécurité, tirés du relevé, écrits sur la ligne de chaque switch
  // (ils restent dans la topologie et servent aux préconisations, même après rechargement).
  const faits = new Map<string, string[]>();
  const ajouter = (sw: string, kv: string) => faits.set(sw, [...(faits.get(sw) ?? []), kv]);
  const parSw = new Map<string, any[]>();
  (M.portRows || []).forEach((p: any) => parSw.set(p.switch, [...(parSw.get(p.switch) ?? []), p]));
  // Listes complètes : les préconisations en tirent les ports exacts (et les commandes).
  const liste = (ps: string[]) => ps.join(",");
  parSw.forEach((ports, sw) => {
    const phys = ports.filter((p) => V.isPhysical(p.port));
    const libres = phys.filter((p) => p.status === "Déconnecté" && !/disab|d[ée]sactiv|shut|admin/i.test(p.statusRaw || ""));
    const acces = phys.filter((p) => p.status === "Connecté" && p.cls !== "switch" && p.cls !== "externe" && !/trunk/i.test(p.mode || ""));
    const vlan1 = acces.filter((p) => String(p.vlan) === "1");
    const multi = acces.filter((p) => (p.macCount || 0) > 2);
    const ext = phys.filter((p) => p.cls === "externe");
    // Pour « Où brancher » : les ports libres mais désactivés, et ceux qui fournissent le PoE.
    const eteints = phys.filter((p) => p.status !== "Connecté" && /disab|d[ée]sactiv|shut|admin/i.test(p.statusRaw || "") && !/err/i.test(p.statusRaw));
    const alimentes = new Set(Object.keys(SV.switches.find((s: any) => s.name === sw)?.ext?.poe?.ports ?? {}));
    if (eteints.length) ajouter(sw, `ports-libres-désactivés=${liste(eteints.map((p) => p.port))}`);
    const poeLibres = [...libres, ...eteints].filter((p) => alimentes.has(p.port));
    if (poeLibres.length) ajouter(sw, `ports-libres-poe=${liste(poeLibres.map((p) => p.port))}`);
    // Un port éteint qui porte un nom attend sans doute son équipement (caméra en panne) : il n'est pas à prendre.
    const nommes = [...libres, ...eteints].map((p) => ({ port: p.port, desc: String(p.desc || noms.get(sw)?.get(p.port) || "").trim() }))
      .filter((p) => p.desc && !/^(libre|dispo\w*|unused|free|spare|reserve|shut\w*|vide|none|-+)$/i.test(p.desc));
    if (nommes.length) ajouter(sw, `ports-libres-nommés=${liste(nommes.map((p) => `${p.port} (${p.desc.replace(/[|,()]+/g, " ").trim()})`))}`);
    if (phys.length) ajouter(sw, `ports-relevés=${phys.length}`);
    if (libres.length) ajouter(sw, `ports-libres-actifs=${liste(libres.map((p) => p.port))}`);
    if (vlan1.length) ajouter(sw, `acces-vlan1=${liste(vlan1.map((p) => p.port))}`);
    if (multi.length) ajouter(sw, `multi-mac=${liste(multi.map((p) => `${p.port} (${p.macCount} MAC)`))}`);
    if (ext.length) ajouter(sw, `vers-non-releve=${liste(ext.map((p) => p.port))}`);
  });
  SV.switches.forEach((s: any) => {
    const tr = Object.values(s.ext?.trunks || {}) as any[];
    const natif1 = tr.filter((t) => String(t.native || "1") === "1" && !/^(po|port-channel)/i.test(t.port));
    const nbVlan = (t: any) => (Array.isArray(t.allowed) ? t.allowed.length : V.expandVlans(String(t.allowed ?? "")).length);
    const tous = tr.filter((t) => /all|1-4094|1-4095/i.test(String(t.allowed ?? "")) || nbVlan(t) > 1000);
    if (natif1.length) ajouter(s.name, `trunk-natif-vlan1=${liste(natif1.map((t) => t.port))}`);
    if (tous.length) ajouter(s.name, `trunk-tous-vlan=${liste(tous.map((t) => t.port))}`);
    const date = s.ext?.releve?.date || dates.get(s.name);
    if (date) ajouter(s.name, `releve-date=${String(date).slice(0, 16).replace("T", " ")}`);
    if (ntp.get(s.name)) ajouter(s.name, `ntp=${ntp.get(s.name)}`);
    const poe = s.ext?.poe;
    if (poe?.budget) ajouter(s.name, `poe=${poe.used} W sur ${poe.budget} W`.replaceAll(".", ","));
  });

  const anomalies: Anomalie[] = A.map((a) => ({
    gravite: a.sev === "crit" ? "critique" : a.sev === "warn" ? "attention" : "info",
    equipement: a.sw || "", port: a.port || "", texte: a.simple || a.titre || "",
  }));
  // Les anomalies du relevé : sur la fiche de chaque switch, et toutes à la fin du texte.
  let texte = r.texte;
  const parSwitch = new Map<string, Anomalie[]>();
  // Une anomalie qui concerne plusieurs switchs (« SW-1, SW-2 ») va sur la fiche de chacun.
  anomalies.filter((a) => a.gravite !== "info" && a.equipement).forEach((a) => a.equipement.split(/,\s*/).forEach((sw) => parSwitch.set(sw, [...(parSwitch.get(sw) ?? []), a])));
  texte = texte.split("\n").map((l) => {
    const m = l.match(/^switch (\S+) \|/);
    if (m && faits.has(m[1])) l = `${l} | ${faits.get(m[1])!.join(" | ")}`;
    const liste = m ? parSwitch.get(m[1]) : undefined;
    if (!liste) return l;
    const crit = liste.filter((a) => a.gravite === "critique").length;
    // Sur la fiche du switch : le nombre, puis chaque anomalie en clair (les critiques d'abord).
    const tri = [...liste].sort((x, y) => Number(y.gravite === "critique") - Number(x.gravite === "critique"));
    const detail = tri.map((a) => `${a.gravite === "critique" ? "⛔ " : "⚠ "}${a.port ? `${a.port} : ` : ""}${a.texte}`.replace(/[|\r\n]+/g, " ").trim()).join(" · ");
    return `${l} | anomalies=${liste.length}${crit ? ` dont ${crit} critique${crit > 1 ? "s" : ""}` : ""} — ${detail}`;
  }).join("\n");
  if (anomalies.length) {
    const net = (s: string) => s.replace(/[\r\n]+/g, " ").trim();
    texte += [
      "", `# ---- Anomalies du relevé (${anomalies.length}) — analyse de Cartographie Réseau ----`,
      ...["critique", "attention", "info"].flatMap((g) => anomalies.filter((a) => a.gravite === g)
        .map((a) => `# [${g}] ${a.equipement || "réseau"}${a.port ? ` port ${a.port}` : ""} : ${net(a.texte)}`)),
      "",
    ].join("\n");
  }
  texte = texte
    .replace("# Importé de Cartographie Réseau (export Excel)", `# Importé des relevés de switchs (${lus.filter((x) => !x.lu.startsWith("ignoré")).length} fichiers), analysés avec le moteur de Cartographie Réseau`)
    .replace("# Le relevé a été fait par l'autre outil ; ici, rien ne se connecte aux switchs.", "# Relevés faits par « Relever les switchs.bat » ; cette page ne se connecte à rien.");
  return { ...r, texte, site, anomalies, fichiers: lus };
}

function nomSwitch(SV: any, id: string): string {
  return SV.switches.find((s: any) => s.id === id)?.name ?? "";
}
