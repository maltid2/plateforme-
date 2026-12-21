/**
 * La vue « Carte GPS » branchée sur l'outil : positions importées (Excel /
 * CSV, seules ou avec les relevés), modèle à remplir, et tous les sites
 * (toutes les topologies) réunis sur la même carte, avec le fond IGN de
 * chaque site s'il a été préparé (« Preparer la carte du site.bat »).
 */
import { analyser, type Inventaire } from "../saisie.ts";
import type { Classeur, Topologie } from "../projets.ts";
import { lieux, lirePositions, modelePositions, ouSont, placer, poserPoint, retirerPoint } from "../positions.ts";
import { lireCsv, lireTableur } from "../tableur.ts";
import type { ContexteGps, SiteGps, VueGps } from "../vueGps.ts";
import { lireTexte, nomFichier, telecharger } from "./outils.ts";
import { chargerFonds, fonds, importerFond, tuile } from "./fondsCarte.ts";
import { notifier } from "./toast.ts";

/** Les lignes de chaque onglet d'un .xlsx, ou du .csv. */
export async function tableauxDe(f: File): Promise<string[][][]> {
  if (/\.xlsx$/i.test(f.name)) return (await lireTableur(f.name, await f.arrayBuffer())).map((x) => x.lignes);
  return [lireCsv((await lireTexte(f)).replace(/^\uFEFF/, ""))];
}

export type ContexteCarteGps = {
  classeur: () => Classeur;
  topologie: () => Topologie;
  inv: () => Inventaire;
  enregistrer: () => void;
  choisir: ContexteGps["choisir"];
  importer: () => void;
};

export function creerCarteGps(hote: HTMLElement, ctx: ContexteCarteGps) {
  let vue: VueGps | null = null;
  // Les autres topologies ne sont relues que si leur texte a changé.
  const cache = new Map<string, { texte: string; inv: Inventaire }>();
  const invDe = (t: Topologie) => {
    if (t.id === ctx.topologie().id) return ctx.inv();
    const c = cache.get(t.id);
    if (c?.texte === t.texte) return c.inv;
    const inv = analyser(t.texte);
    cache.set(t.id, { texte: t.texte, inv });
    return inv;
  };
  // Caméras d'abord, puis switchs, puis le reste : l'ordre de la liste « Placer ».
  const ORDRE = ["camera", "switch"];
  const rang = (g: string) => (ORDRE.includes(g) ? ORDRE.indexOf(g) : ORDRE.length);
  const sites = (): SiteGps[] => ctx.classeur().topologies.map((t) => {
    const inv = invDe(t), points = placer(inv, t.positions, t.genetec);
    const genre = new Map(inv.equipements.map((e) => [e.nom, e.genre]));
    return {
      id: t.id, nom: t.nom, points, lieux: lieux(inv), ou: ouSont(inv, points),
      cables: inv.liaisons.filter((l) => genre.get(l.a) !== "camera" && genre.get(l.b) !== "camera" && genre.has(l.a) && genre.has(l.b))
        .map((l) => ({ a: l.a, b: l.b, fibre: l.media === "fibre" })),
      cameras: inv.liaisons.reduce((m, l) => {
        const sw = genre.get(l.a) === "camera" ? l.b : genre.get(l.b) === "camera" ? l.a : "";
        if (sw && genre.get(sw) !== "camera") m.set(sw, (m.get(sw) ?? 0) + 1);
        return m;
      }, new Map<string, number>()),
      aPlacer: inv.equipements.map((e) => ({ nom: e.nom, genre: e.genre })).sort((a, b) => rang(a.genre) - rang(b.genre) || a.nom.localeCompare(b.nom, "fr", { numeric: true })),
    };
  });
  const topo = (id: string) => ctx.classeur().topologies.find((t) => t.id === id);
  /** Une position posée ou retirée à la main : enregistrée tout de suite, la carte suit. */
  function modifier(id: string, faire: (t: Topologie, inv: Inventaire) => void) {
    const t = topo(id);
    if (!t) return;
    faire(t, invDe(t));
    t.modifie = Date.now();
    ctx.enregistrer();
    vue?.afficher(sites(), ctx.topologie().id);
  }

  function modele() {
    telecharger(`${nomFichier(ctx.topologie().nom)}-positions-gps.csv`, modelePositions(ctx.inv()), "text/csv;charset=utf-8");
    notifier("Modèle téléchargé : remplissez la colonne « Latitude, Longitude », par exemple 48.8566, 2.3522 (clic droit sur Google Maps › copier les coordonnées), puis Importer › Positions GPS.");
  }

  /** Un fichier de positions ajouté à la topologie affichée. */
  async function ajouter(f: File): Promise<string> {
    const r = lirePositions(await tableauxDe(f), f.name, ctx.topologie().positions);
    ctx.topologie().positions = r.positions;
    return r.msg;
  }

  /** Le dossier « Carte » d'un site : fond IGN de la topologie affichée. */
  async function ajouterFond(fichiers: File[]): Promise<string> {
    const msg = await importerFond(ctx.topologie().id, fichiers);
    if (vue && !hote.hidden) vue.afficher(sites(), ctx.topologie().id);
    return msg;
  }

  return {
    ajouter,
    ajouterFond,
    modele,
    async importer(fichiers: File[]) {
      const msgs: string[] = [];
      for (const f of fichiers) {
        try { msgs.push(`${f.name} : ${await ajouter(f)}`); } catch (err) { msgs.push((err as Error).message); }
      }
      ctx.enregistrer();
      this.rafraichir();
      notifier(`Positions GPS : ${msgs.join(" · ")}. Onglet « Carte GPS ».`);
    },
    /** Crée la vue au premier affichage (le fond de carte n'est décodé qu'à ce moment). */
    async montrer() {
      if (!vue) {
        const [{ creerVueGps }] = await Promise.all([import("../vueGps.ts"), chargerFonds()]);
        vue = creerVueGps(hote, {
          choisir: ctx.choisir, importer: ctx.importer, modele, fonds, tuile,
          poser: (id, nom, lat, lon) => modifier(id, (t, inv) => { t.positions = poserPoint(inv, t.positions, nom, lat, lon); }),
          retirer: (id, nom) => modifier(id, (t, inv) => { t.positions = retirerPoint(inv, t.positions, nom); notifier(`${nom} retiré de la carte GPS.`); }),
        });
      }
      vue.afficher(sites(), ctx.topologie().id);
    },
    rafraichir() { if (vue && !hote.hidden) vue.afficher(sites(), ctx.topologie().id); },
    cadrer() { vue?.cadrer(); },
    selectionner(nom: string | null, centrer: boolean) { vue?.selectionner(ctx.topologie().id, nom, centrer); },
  };
}
