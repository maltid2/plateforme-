/**
 * Tout ce qu'on importe se rattache au même site, dans n'importe quel ordre :
 * - un relevé de switchs met à jour la topologie qui a déjà ce site (ou celle
 *   affichée si elle n'a pas encore de switch) au lieu d'en créer une autre ;
 * - l'Excel des caméras et l'export Genetec ou Milestone restent attachés à la topologie et
 *   sont réappliqués à chaque nouveau relevé : vrais noms, IP, modèles, et les
 *   caméras que le réseau ne montre pas sont ajoutées sans câble ;
 * - les positions GPS, le fond de carte et l'inventaire des serveurs et PC
 *   restent attachés eux aussi ;
 * - à chaque relevé ou inventaire, l'état du site est gardé, pour dire ce qui a changé.
 */
import { cleLieu, memeLieu, regroupement } from "../noms.ts";
import { analyser, SITE_DEFAUT } from "../saisie.ts";
import { ALERTE_MOTS_DE_PASSE, contientMotsDePasse } from "../milestone.ts";
import { estTableauPositions } from "../positions.ts";
import { tableauxDe } from "./gps.ts";
import { informer } from "../boites.ts";
import { lireTexte, pl } from "./outils.ts";
import type { Classeur, Topologie } from "../projets.ts";
import { PLACE_A_LA_MAIN } from "../positions.ts";
import { ajouterSysteme, controlerSysteme, estTableauDuScript, lireInventaire, rapprocherSystemes } from "../systeme.ts";
import { ajouterPhoto, aUnReleve, comparer, dateLisible, photographier, resumer } from "../historique.ts";
import { ajouterCameras, estExportGenetec, brancher, fichesDesPositions, fichesGenetec, lireCameras, lireLiens, rapprocher, resume } from "../rapprochement.ts";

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
    // L'Excel peut aussi lister switchs et serveurs : ils ne sont pas pris pour des caméras.
    const liens = lireLiens(tableaux, source), autres = new Set(liens.flatMap((l) => [l.a, l.b]).filter((x) => x.genre !== "camera" && x.genre !== "autre").map((x) => plier(x.nom)));
    const fiches = lireCameras(tableaux, source).filter((f) => !autres.has(plier(f.nom)));
    if (!fiches.length && !liens.length) return null;
    const t = ctx.active();
    t.cameras = ajouterCameras(t.cameras, fiches, source, liens);
    return fiches.length;
  }

  /** Les points GPS posés à la main suivent le nouveau nom de leur équipement. */
  function suivreNoms(t: Topologie, renommees: [string, string][]) {
    if (!t.positions || !renommees.length) return;
    const nouveau = new Map(renommees);
    const suivre = (nom: string): string => (nouveau.has(nom) ? suivre(nouveau.get(nom)!) : nom);
    t.positions = { ...t.positions, points: t.positions.points.map((p) => (p.source === PLACE_A_LA_MAIN && nouveau.has(p.nom) ? { ...p, nom: suivre(p.nom) } : p)) };
  }

  /** Les serveurs et PC inventoriés : vrais noms, et ceux que le réseau ne montre pas ajoutés sans câble. */
  function relierSystemes(): string {
    const t = ctx.active(), r = rapprocherSystemes(t.texte, t.systemes, t.nom);
    if (r.texte === t.texte) return "";
    suivreNoms(t, r.renommees);
    ctx.ecrire(r.texte, undefined, false);
    return [r.trouvees && `${pl(r.trouvees, "machine")} ${r.trouvees > 1 ? "retrouvées" : "retrouvée"} sur le réseau`,
      r.renommees.length && `renommage : ${r.renommees.map(([a, b]) => `${a} → ${b}`).join(", ")}`,
      r.ajoutees.length && `sans câble (pas vues sur le réseau) : ${r.ajoutees.join(", ")}`].filter(Boolean).join(" ; ");
  }

  function relier(): string {
    return [relierCameras(), relierSystemes()].filter(Boolean).join(" ; ");
  }

  function relierCameras(): string {
    const t = ctx.active();
    const fiches = t.cameras?.fiches ?? [], dejaLues = new Set(fiches.flatMap((f) => [plier(f.nom), f.ip]).filter(Boolean));
    // Les caméras connues par leur seule position GPS (nom, ou IP) complètent la liste.
    const avecPositions = [...fiches, ...fichesDesPositions(t.positions, analyser(t.texte)).filter((f) => !dejaLues.has(plier(f.nom)) && !dejaLues.has(f.ip))];
    const liens = t.cameras?.liens ?? [];
    if (!avecPositions.length && !liens.length && !t.genetec?.unites.length) return "";
    const g = rapprocher(t.texte, fichesGenetec(t.genetec), t.nom, false);
    const c = rapprocher(g.texte, avecPositions, t.nom, true);
    const cables = brancher(c.texte, liens, t.nom);
    if (cables.texte === t.texte) return "";
    const renommees = [...g.renommees, ...c.renommees];
    suivreNoms(t, renommees);
    ctx.ecrire(cables.texte, undefined, false);
    return [resume({ ...c, renommees, completees: g.completees + c.completees }),
      cables.cables && `${pl(cables.cables, "câble")} d'après votre Excel${cables.ajoutes.length ? ` (ajoutés : ${cables.ajoutes.slice(0, 6).join(", ")}${cables.ajoutes.length > 6 ? "…" : ""})` : ""}`,
      cables.occupes.length && `${pl(cables.occupes.length, "câble")} de l'Excel laissé${cables.occupes.length > 1 ? "s" : ""} de côté, port déjà occupé d'après le relevé (${cables.occupes.slice(0, 4).join(", ")})`].filter(Boolean).join(" ; ");
  }

  /** Garde l'état du site après un import, et dit ce qui a changé depuis le précédent. */
  function garderEtat(): string {
    const t = ctx.active(), photo = photographier(analyser(t.texte), t.systemes, new Date());
    if (!photo.reseau && !photo.machines.length) return "";
    const h = t.historique = ajouterPhoto(t.historique, photo);
    if (h.length < 2 || h.at(-1) !== photo) return "";
    const { changements, nonCompares } = comparer(h.at(-2)!, photo);
    return `Depuis le ${dateLisible(h.at(-2)!.date)} : ${changements.length ? resumer(changements) : "aucun changement"}.${nonCompares.length ? ` ${nonCompares.join(" ")}` : ""} Détail : bouton « Suivi », onglet « Changements ».`;
  }
  /** Avant de remplacer le texte d'une carte faite avec une version sans historique : son état d'alors est gardé. */
  function garderAncien(t: Topologie) {
    const inv = analyser(t.texte);
    if (!t.historique?.length && aUnReleve(inv)) t.historique = [photographier(inv, t.systemes, new Date(t.modifie))];
  }

  /** La topologie de ce site : même nom, ou un site du même nom dans son texte. */
  function duSite(site: string): Topologie | undefined {
    if (!site.trim()) return undefined;
    // Même nom à la casse, aux accents, aux espaces ou au pluriel près ; à défaut, à une faute de frappe près.
    const tous = ctx.classeur().topologies.map((t) => ({ t, noms: [t.nom, ...analyser(t.texte).sites.map((x) => x.nom)] }));
    for (const pareil of [(n: string) => cleLieu(n) === cleLieu(site), (n: string) => memeLieu(n, site)])
      for (const quoi of [(x: string[]) => x.slice(0, 1), (x: string[]) => x]) {
        const trouve = tous.find((x) => quoi(x.noms).some(pareil));
        if (trouve) return trouve.t;
      }
    return undefined;
  }

  /** La topologie où ranger ce tableau : celle qui a déjà tous ses sites (sans colonne Site : le nom du fichier). */
  function topologieDe(texte: string, fichier: string): Topologie | undefined {
    const noms = analyser(texte).sites.map((s) => s.nom), sites = noms.length === 1 && noms[0] === SITE_DEFAUT ? [fichier] : noms;
    const trouvees = new Set(sites.map(duSite)), t = [...trouvees][0];
    return trouvees.size === 1 && t?.texte.trim() ? t : undefined;
  }

  /** Les fichiers de « Inventaire du PC.bat », gardés avec la topologie affichée. */
  async function lireSystemes(fichiers: File[]): Promise<string[]> {
    const t = ctx.active(), lus: string[] = [];
    for (const f of fichiers) {
      try {
        const s = lireInventaire(await lireTexte(f)), alertes = controlerSysteme(s);
        t.systemes = ajouterSysteme(t.systemes, s);
        lus.push(`${s.nom} (${s.genre === "serveur" ? "serveur" : "poste"}, ${s.windows})${alertes.length ? ` : ${pl(alertes.length, "point")} à contrôler, d'abord « ${alertes[0].titre} »` : " : rien à signaler"}`);
      } catch (err) { lus.push(`${f.name} : ${(err as Error).message}`); }
    }
    return lus;
  }

  /** Affiche la topologie de ce site : la sienne, sinon celle affichée (un seul site), sinon une nouvelle. Son texte ne change pas. */
  function ouvrirSite(site: string, plusieursSites: boolean) {
    const t = duSite(site);
    if (t) { if (t.id !== ctx.active().id) ctx.ouvrir(t.id); }
    else if (plusieursSites && site) ctx.creer(site, "");
    else if (site && !ctx.active().texte.trim() && /^(nouvelle topologie|ma carte)$/i.test(ctx.active().nom.trim())) ctx.active().nom = site;
  }

  /** Des inventaires seuls (sans relevé) : chaque fichier va au site qu'il indique. Une phrase de bilan par site. */
  async function rangerSystemes(fichiers: File[], plusieursSites = false): Promise<string[]> {
    const parSite = new Map<string, File[]>(), sites = regroupement();
    for (const f of fichiers) {
      let site = "";
      try { site = sites.ranger(lireInventaire(await lireTexte(f)).site); } catch { /* dit plus bas, à la lecture */ }
      parSite.set(site, [...(parSite.get(site) ?? []), f]);
    }
    const bilans: string[] = [];
    for (const [site, liste] of parSite) {
      ouvrirSite(site, plusieursSites || [...parSite.keys()].filter(Boolean).length > 1);
      garderAncien(ctx.active());
      const lus = await lireSystemes(liste), liens = relier(), suite = garderEtat();
      bilans.push(`Site « ${ctx.active().nom} »\n${lus.join("\n")}${liens ? `\nRattachement : ${liens}.` : ""}${suite ? `\n${suite}` : ""}`);
    }
    ctx.enregistrer();
    return bilans;
  }

  return {
    topologieDe, lireSystemes, rangerSystemes, garderEtat,
    /** Inventaire des PC et serveurs choisi dans le menu. */
    async importerSystemes(choisis: File[]) {
      // Tout le dossier choisi d'un coup : les tableaux pour Excel sont laissés de côté.
      const fichiers = choisis.filter((f) => !estTableauDuScript(f.name));
      if (!fichiers.length) return void informer("Rien à importer", "Ce sont les tableaux pour Excel. Choisissez les fichiers « Inventaire PC - … .json » du même dossier.");
      void informer("Serveurs et PC importés", `${(await rangerSystemes(fichiers)).join("\n\n")}\n\nLe détail est sur la fiche de chaque machine, et dans « Préconisations ».`);
    },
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
      garderAncien(t);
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
          const liens = (ctx.active().cameras?.liens ?? []).filter((l) => l.source === f.name).length;
          if (sorte !== null && liens) morceaux.push(pl(liens, "câble"));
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
        + (releve ? "" : "\n\nPas encore de relevé des switchs pour ce site : importez-le quand vous l'avez (Importer › Relevés des switchs). Les caméras de cet Excel y seront retrouvées par leur MAC ou leur IP et branchées sur leur switch. Switchs gérés par le client : pas besoin de relevé, les colonnes « Switch » et « Port » de votre Excel suffisent."));
    },
  };
}
