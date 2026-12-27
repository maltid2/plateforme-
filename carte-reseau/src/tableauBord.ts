/** Une ligne par site pour le tableau de bord : tout est recalculé à partir de ce que contient sa topologie. */
import { listerCameras } from "./cameras.ts";
import { comparer, dateReleve } from "./historique.ts";
import type { Topologie } from "./projets.ts";
import { aRemplacer } from "./remplacement.ts";
import { analyser } from "./saisie.ts";
import { analyserSecurite } from "./securite.ts";

export type ResumeSite = {
  id: string; nom: string; vide: boolean;
  switchs: number; cameras: number; /** Hors ligne à l'export vidéo ; null sans export. */ hors: number | null; /** Date de l'export (ISO). */ dateVideo: string;
  machines: number; critiques: number; aFaire: number;
  /** Date du relevé des switchs, "" s'il n'y en a pas ; son âge en jours. */
  releve: string; age: number | null;
  /** Changements importants ou à vérifier depuis le relevé d'avant ; null s'il n'y en a qu'un. */
  changements: number | null; remplacer: number;
};

export function resumerSite(t: Topologie, maintenant = new Date()): ResumeSite {
  const inv = analyser(t.texte), b = analyserSecurite(inv, t.genetec, t.systemes), cams = listerCameras(inv, t.genetec);
  const h = t.historique ?? [], releve = dateReleve(inv), video = cams.some((c) => c.date);
  return {
    id: t.id, nom: t.nom, vide: !inv.equipements.length,
    switchs: inv.equipements.filter((e) => e.genre === "switch").length, cameras: cams.length,
    hors: video ? cams.filter((c) => c.etat === "hors ligne").length : null, dateVideo: cams.reduce((m, c) => (c.date > m ? c.date : m), ""),
    machines: t.systemes?.length ?? 0, critiques: b.pannes.filter((p) => p.critique).length,
    aFaire: [...b.mesures, ...b.mesuresFlux].filter((m) => m.etat === "a-faire").length,
    releve, age: releve ? Math.max(0, Math.floor((maintenant.getTime() - new Date(releve.replace(" ", "T")).getTime()) / 86400000)) : null,
    changements: h.length > 1 ? comparer(h.at(-2)!, h.at(-1)!).changements.filter((c) => c.gravite !== "info").length : null,
    remplacer: aRemplacer(t.systemes, t.nom, maintenant).length,
  };
}
