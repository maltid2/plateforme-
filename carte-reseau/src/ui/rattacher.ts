/**
 * Tout ce qu'on importe se rattache au même site, dans n'importe quel ordre :
 * - un relevé de switchs met à jour la topologie qui a déjà ce site (ou celle
 *   affichée si elle n'a pas encore de switch) au lieu d'en créer une autre ;
 * - l'Excel des caméras et l'export Genetec ou Milestone restent attachés à la topologie et
 *   sont réappliqués à chaque nouveau relevé : vrais noms, IP, modèles, et les
 *   caméras que le réseau ne montre pas sont ajoutées sans câble ;
 * - les positions GPS et le fond de carte restent attachés eux aussi.
 */
import { analyser } from "../saisie.ts";
import { ALERTE_MOTS_DE_PASSE, contientMotsDePasse } from "../milestone.ts";
import { estTableauPositions } from "../positions.ts";
import { tableauxDe } from "./gps.ts";
import { informer } from "../boites.ts";
import { pl } from "./outils.ts";
import type { Classeur, Topologie } from "../projets.ts";
import { PLACE_A_LA_MAIN } from "../positions.ts";
import { ajouterCameras, estExportGenetec, fichesGenetec, lireCameras, rapprocher, resume } from "../rapprochement.ts";

export type ContexteRattacher = {
  classeur: () => Classeur;
  active: () => Topologie;
  creer: (nom: string, texte: string) => void;
  ouvrir: (id: string) => void;
  /** Écrit le texte de la topologie affichée (annulable si `memoriser`). */
  ecrire: (texte: string, annonce: string | undefined, memoriser: boolean) => void;
  ajouterPositions: (f: File) => Promise<string>;
  ajouterGenetec: (f: File) => Promise<string>;
  enregistrer: () => void;
};

const plier = (s: string) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

export function creerRattachement(ctx: ContexteRattacher) {
  function lireTableau(tableaux: string[][][], source: string): "genetec" | number | null {
    if (estExportGenetec(tableaux)) return "genetec";
    const fiches = lireCameras(tableaux, source);
    if (!fiches.length) return null;
    const t = ctx.active();
    t.cameras = ajouterCameras(t.cameras, fiches, source);
    return fiches.length;
  }

  function relier(): string {
    const t = ctx.active();
    if (!t.cameras?.fiches.length && !t.genetec?.unites.length) return "";
    const g = rapprocher(t.texte, fichesGenetec(t.genetec), t.nom, false);
    const c = rapprocher(g.texte, t.cameras?.fiches ?? [], t.nom, true);
    if (c.texte === t.texte) return "";
    const renommees = [...g.renommees, ...c.renommees];
    // Les points posés à la main suivent le nouveau nom.
    if (t.positions) {
      const nouveau = new Map(renommees);
      const suivre = (nom: string): string => (nouveau.has(nom) ? suivre(nouveau.get(nom)!) : nom);
      t.positions = { ...t.positions, points: t.positions.points.map((p) => (p.source === PLACE_A_LA_MAIN && nouveau.has(p.nom) ? { ...p, nom: suivre(p.nom) } : p)) };
    }
    ctx.ecrire(c.texte, undefined, false);
    return resume({ ...c, renommees, completees: g.completees + c.completees });
  }

  /** La topologie de ce site : même nom, ou un site du même nom dans son texte. */
  function duSite(site: string): Topologie | undefined {
    const s = plier(site);
    if (!s) return undefined;
    return ctx.classeur().topologies.find((t) => plier(t.nom) === s)
      ?? ctx.classeur().topologies.find((t) => analyser(t.texte).sites.some((x) => plier(x.nom) === s));
  }

  return {
    /**
     * Le texte tiré d'un relevé : dans la topologie qui a déjà ce site, sinon dans celle affichée
     * si elle n'a pas encore de switch (faite depuis l'Excel des caméras, ou vide), sinon dans une nouvelle.
     * Ce qui y était attaché (caméras, Genetec, positions, fond de carte) est gardé.
     */
    deposer(site: string, texte: string, plusieursSites: boolean): string {
      const a = ctx.active();
      const t = duSite(site) ?? (!plusieursSites && !analyser(a.texte).equipements.some((e) => e.genre === "switch") ? a : undefined);
      if (!t) { ctx.creer(site, texte); return `nouvelle topologie « ${site} »`; }
      const vide = !t.texte.trim();
      // Une topologie encore vide (« Nouvelle topologie ») prend le nom du site.
      if ((vide || /^(nouvelle topologie|ma carte)$/i.test(t.nom.trim())) && site) t.nom = site;
      ctx.ouvrir(t.id);
      ctx.ecrire(texte, undefined, true);
      return vide ? `topologie « ${t.nom} »` : `topologie « ${t.nom} » mise à jour (ses caméras, positions et fond de carte sont gardés ; Ctrl+Z pour revenir au texte d'avant)`;
    },

    /** Un tableau de la topologie affichée : export Genetec, liste des caméras du client (gardée), ou rien (null). */
    lireTableau,
    /**
     * Applique l'Excel des caméras et l'export Genetec à la topologie affichée : les noms de Genetec, puis
     * ceux de l'Excel (qui l'emportent) ; les caméras de l'Excel absentes du réseau sont ajoutées sans câble.
     */
    relier,

    /**
     * L'Excel (ou CSV) des caméras, avant ou après le relevé : noms, IP, MAC, modèles, positions GPS.
     * Tout ce qu'il contient est lu d'un coup et rattaché à la topologie affichée.
     */
    async importer(fichiers: File[]) {
      const lus: string[] = [];
      for (const f of fichiers) {
        const tableaux = await tableauxDe(f).catch(() => [] as string[][][]);
        const morceaux: string[] = [];
        const sorte = lireTableau(tableaux, f.name);
        if (sorte === "genetec") { try { morceaux.push(`export vidéo, ${await ctx.ajouterGenetec(f)}`); } catch (err) { morceaux.push((err as Error).message); } }
        else {
          if (sorte) morceaux.push(pl(sorte, "caméra"));
          if (contientMotsDePasse(tableaux)) morceaux.push(ALERTE_MOTS_DE_PASSE);
        }
        if (tableaux.some(estTableauPositions)) { try { morceaux.push(`positions : ${await ctx.ajouterPositions(f)}`); } catch (err) { morceaux.push((err as Error).message); } }
        lus.push(`${f.name} : ${morceaux.length ? morceaux.join(" ; ") : "aucune caméra reconnue (il faut une colonne Nom, et l'IP ou la MAC, ou une colonne « Latitude, Longitude »)"}`);
      }
      const liens = relier();
      ctx.enregistrer();
      const releve = analyser(ctx.active().texte).equipements.some((e) => e.genre === "switch");
      void informer("Caméras importées", `${lus.join("\n")}\n\n`
        + (liens ? `Rattachement à « ${ctx.active().nom} » : ${liens}.` : `Rien de nouveau à rattacher dans « ${ctx.active().nom} ».`)
        + (releve ? "" : "\n\nPas encore de relevé des switchs pour ce site : importez-le quand vous l'avez (Importer › Relevés des switchs). Les caméras de cet Excel y seront retrouvées par leur MAC ou leur IP et branchées sur leur switch."));
    },
  };
}
