/**
 * Lecture d'un export Genetec (.csv ou .xlsx), avec le moteur de
 * Cartographie Réseau v3.2 (colonnes reconnues en français ou en anglais),
 * ou d'un export Milestone (milestone.ts).
 * Inventaire matériel → unités ; configuration des caméras → flux et débits.
 * `date` : celle du fichier exporté, car l'état des caméras vaut à ce moment-là.
 * Un nouvel import du même fichier remplace l'ancien ; un autre fichier s'ajoute.
 */
import "./releve/carto-core.js";
import { macSimple, type FluxGenetec, type Genetec, type UniteGenetec } from "./genetec.ts";
import { estClasseurMilestone, estExportMilestone, lireMilestone } from "./milestone.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
const C = (globalThis as any).CartoCore;

export const lignesCsv = (texte: string): string[][] => C.parseCsvText(texte.replace(/^﻿/, ""));

export function lireGenetec(tableaux: string[][][], source: string, avant?: Genetec | null, date = new Date().toISOString()): { genetec: Genetec; msg: string } {
  const g: Genetec = {
    sources: (avant?.sources ?? []).filter((s) => s.nom !== source),
    unites: (avant?.unites ?? []).filter((u) => u.source !== source),
    flux: (avant?.flux ?? []).filter((f) => f.source !== source),
  };
  const nouveaux: FluxGenetec[] = [];
  let unites = 0, milestone = false;
  // Même caméra déjà connue par un autre fichier : la plus récente l'emporte, les champs vides sont complétés
  // (sauf l'état et le suivi de l'enregistrement : repris d'un ancien export, ils porteraient une date fausse).
  const ajouter = (n: UniteGenetec) => {
    unites++;
    const i = g.unites.findIndex((x) => (macSimple(n.mac) && macSimple(x.mac) === macSimple(n.mac)) || (!macSimple(n.mac) && n.ip && x.ip === n.ip));
    if (i < 0) { g.unites.push(n); return; }
    const o = g.unites[i];
    for (const k of ["nom", "ip", "mac", "fabricant", "modele", "firmware", "archiveur"] as const) n[k] ||= o[k];
    g.unites[i] = n;
  };
  for (const rows of tableaux) {
    if (!rows.length) continue;
    if (estExportMilestone(rows)) {
      const r = lireMilestone(rows, source);
      milestone = true;
      r.unites.forEach(ajouter);
      nouveaux.push(...r.flux);
    } else if (C.classifyGenetec(rows) === "cfg") {
      const r = C.parseGenetecConfig(rows, source);
      if (r.error) continue;
      r.rows.forEach((x: any) => nouveaux.push({ camera: x.name || x.unit || "", ip: x.ip || "", flux: x.stream || "", kbps: x.kbps || 0, resolution: x.resolution || "", fps: x.fps || "", codec: x.codec || "", source }));
    } else {
      const r = C.parseGenetecRows(rows, source);
      if (r.error) continue;
      r.units.forEach((u: any) => ajouter({ nom: u.name || "", ip: u.ip || "", mac: u.mac || "", fabricant: u.manufacturer || "", modele: u.model || "", firmware: u.firmware || "", archiveur: u.archiver || "", etat: u.status || "", source }));
    }
  }
  if (!unites && !nouveaux.length) {
    throw new Error(estClasseurMilestone(tableaux)
      ? `« ${source} » : c'est le classeur Excel détaillé de Milestone. Prenez plutôt le rapport des caméras en .csv (voir l'aide).`
      : `« ${source} » : colonnes non reconnues (il faut au moins l'adresse IP ou MAC, ou le débit des flux).`);
  }
  // Les flux d'une caméra viennent du dernier fichier qui les donne : jamais comptés deux fois.
  const cles = (f: FluxGenetec) => [f.camera.trim().toLowerCase(), f.ip ?? ""].filter(Boolean);
  const revus = new Set(nouveaux.flatMap(cles));
  g.flux = [...g.flux.filter((f) => !cles(f).some((c) => revus.has(c))), ...nouveaux];
  g.sources.push({ nom: source, date, type: unites ? "inventaire" : "configuration", lignes: unites || nouveaux.length, ...(milestone ? { logiciel: "Milestone" as const } : {}) });
  return { genetec: g, msg: unites ? `${unites} caméras / unités${nouveaux.length ? `, ${nouveaux.length} flux` : ""}` : `${nouveaux.length} flux (débits)` };
}
