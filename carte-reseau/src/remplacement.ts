/**
 * Le matériel à remplacer ou à prévoir au budget, d'après l'inventaire des
 * serveurs et PC. Les règles sur les disques et Windows sont celles des
 * préconisations (systeme.ts) ; s'y ajoute l'âge des machines et des écrans.
 */
import { controlerSysteme, type Gravite, type Systeme } from "./systeme.ts";

export type Remplacement = "Disque" | "Windows" | "Machine" | "Écran";
export type ARemplacer = { site: string; machine: string; quoi: Remplacement; modele: string; raison: string; quand: "Maintenant" | "Dès que possible" | "À prévoir"; conseil: string };

const ANS_MACHINE = 7, ANS_ECRAN = 8;
const QUAND: Record<Gravite, ARemplacer["quand"]> = { critique: "Maintenant", importante: "Dès que possible", "a-verifier": "À prévoir" };
const DELAIS: ARemplacer["quand"][] = ["Maintenant", "Dès que possible", "À prévoir"];

/** Âge approché d'une machine physique, d'après la date de son BIOS ; null si inconnu. */
export function ageMachine(s: Systeme, maintenant: Date): number | null {
  const d = s.virtuel ? NaN : Date.parse(s.materiel?.biosDate ?? "");
  return Number.isNaN(d) ? null : Math.floor((maintenant.getTime() - d) / (365.25 * 86400000));
}

export function aRemplacer(systemes: Systeme[] | undefined, site: string, maintenant = new Date()): ARemplacer[] {
  return (systemes ?? []).flatMap((s): ARemplacer[] => {
    const base = { site, machine: s.nom }, age = ageMachine(s, maintenant), vieille = age !== null && age >= ANS_MACHINE;
    const l: ARemplacer[] = controlerSysteme(s, maintenant).filter((c) => c.remplacer).map((c) => ({
      ...base, ...c.remplacer!, raison: c.titre, quand: QUAND[c.gravite],
      conseil: c.remplacer!.quoi === "Windows" && vieille ? "Machine ancienne : la remplacer entière plutôt que Windows seul." : c.conseil,
    }));
    if (vieille) l.push({ ...base, quoi: "Machine", modele: [s.fabricant, s.modele].filter(Boolean).join(" "), raison: `Environ ${age} ans (BIOS de ${s.materiel!.biosDate.slice(0, 4)})`, quand: "À prévoir",
      conseil: "Âge approché : un BIOS mis à jour rajeunit la machine. Vérifier la garantie avec le numéro de série." });
    for (const e of s.materiel?.ecrans ?? []) if (e.annee && maintenant.getFullYear() - e.annee >= ANS_ECRAN) {
      l.push({ ...base, quoi: "Écran", modele: e.modele, raison: `Fabriqué en ${e.annee}`, quand: "À prévoir", conseil: "Un écran de surveillance allumé jour et nuit s'use plus vite." });
    }
    return l;
  }).sort((a, b) => DELAIS.indexOf(a.quand) - DELAIS.indexOf(b.quand) || a.site.localeCompare(b.site, "fr") || a.machine.localeCompare(b.machine, "fr", { numeric: true }));
}
