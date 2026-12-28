/**
 * Relevés des switchs → carte. Le script « Relever les switchs.bat » se
 * connecte aux switchs ; cette page, elle, lit seulement les fichiers qu'il a
 * écrits. Les sauvegardes de configuration (« Config Switch ») ne sont jamais
 * lues. Un dossier « Sites » entier donne une topologie par site. Un site
 * déjà présent est mis à jour : l'Excel des caméras, Genetec, les positions
 * et le fond de carte déjà importés y restent et s'y rattachent.
 */
import { regroupement } from "../noms.ts";
import { zonesAutour } from "../tuiles.ts";
import { ALERTE_MOTS_DE_PASSE, contientMotsDePasse } from "../milestone.ts";
import { informer } from "../boites.ts";
import { tableauxDe } from "./gps.ts";
import { lireTexte, pl, telecharger } from "./outils.ts";

export type ContexteReleves = {
  /** Met le texte du relevé dans la topologie de ce site (ou une nouvelle), et l'affiche. */
  deposer: (site: string, texte: string, plusieursSites: boolean) => string;
  /** Un tableau de la topologie affichée : export Genetec, liste de caméras (gardée), ou rien. */
  lireTableau: (tableaux: string[][][], source: string) => "genetec" | number | null;
  /** Rattache les caméras (Excel, Genetec) au réseau relevé ; "" s'il n'y avait rien à faire. */
  relier: () => string;
  /** Garde l'état du site après l'import ; renvoie ce qui a changé depuis le précédent. */
  garderEtat: () => string;
  /** Ajoute un export Genetec à la topologie affichée. */
  ajouterGenetec: (f: File) => Promise<string>;
  /** Ajoute un Excel / CSV de positions GPS à la topologie affichée. */
  ajouterPositions: (f: File) => Promise<string>;
  /** Ajoute le fond IGN (dossier « Carte ») à la topologie affichée. */
  ajouterFond: (fichiers: File[]) => Promise<string>;
  /** Garde les fichiers de « Inventaire du PC.bat » avec la topologie affichée. */
  lireSystemes: (fichiers: File[]) => Promise<string[]>;
  /** Des inventaires sans relevé : chacun va à son site, dont le texte est gardé. */
  rangerSystemes: (fichiers: File[], plusieursSites: boolean) => Promise<string[]>;
  enregistrer: () => void;
};

export async function importerReleves(liste: File[], ctx: ContexteReleves) {
  try {
    const { relevesVersTexte, aIgnorer, siteDuReleve } = await import("../releve.ts");
    const { estTableauPositions } = await import("../positions.ts");
    const { estFichierCarte } = await import("../tuiles.ts");
    const { estFichierInventaire } = await import("../systeme.ts");
    const cheminDe = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath ?? "";
    // Le dossier « Carte » (fond IGN) : des centaines d'images, mises de côté avant la lecture des relevés.
    const carte = liste.filter((f) => estFichierCarte(cheminDe(f)));
    liste = liste.filter((f) => !estFichierCarte(cheminDe(f)));
    // « Creteil » dans un dossier et « Créteil » dans un autre : le même site.
    const ecritures = regroupement();
    const siteDuChemin = (f: File) => ecritures.ranger(cheminDe(f).match(/(?:^|\/)Sites\/([^/]+)/i)?.[1] ?? "");
    const pcs = liste.filter((f) => estFichierInventaire(f.name));
    // Les tableaux du lot (pas ceux du script, comme _bilan.csv) : positions GPS ou export Genetec.
    const tableurs = await Promise.all(liste.filter((x) => /\.(csv|xlsx)$/i.test(x.name) && !/script|configuration/.test(aIgnorer({ nom: x.name }) ?? ""))
      .map(async (f) => ({
        f, tableaux: await tableauxDe(f).catch(() => [] as string[][][]),
        site: ((f as File & { webkitRelativePath?: string }).webkitRelativePath ?? "").match(/(?:^|\/)Sites\/([^/]+)/i)?.[1] ?? "",
      })));
    const fichiers = await Promise.all(liste.map(async (f) => {
      const chemin = ((f as File & { webkitRelativePath?: string }).webkitRelativePath ?? "").split("/").slice(0, -1).join("/");
      const base = { nom: f.name, chemin };
      return aIgnorer(base) ? { ...base, texte: "" } : { ...base, texte: await lireTexte(f) };
    }));
    // Une topologie par site (le dossier « Sites » peut en contenir plusieurs).
    const siteDe = (f: { chemin: string; texte: string }) => ecritures.ranger(siteDuReleve(f.texte) || f.chemin.match(/(?:^|\/)Sites\/([^/]+)/i)?.[1] || "");
    const sites = [...new Set(fichiers.map(siteDe).filter(Boolean))];
    const groupes = sites.length
      ? sites.map((s) => ({ site: s, fichiers: fichiers.filter((f) => siteDe(f) === s || (!siteDe(f) && sites.length === 1)) }))
      : [{ site: "", fichiers }];
    const bilans: string[] = [];
    let crees = 0;
    for (const g of groupes) {
      const machines = pcs.filter((f) => groupes.length === 1 || siteDuChemin(f) === g.site);
      try {
        // Un dossier qui n'a que l'inventaire des PC : le relevé viendra plus tard.
        if (machines.length && !g.fichiers.some((f) => f.texte)) {
          bilans.push(...await ctx.rangerSystemes(machines, groupes.length > 1), "Pas de relevé des switchs dans ce dossier : seul l'inventaire des PC a été lu.");
          crees++;
          continue;
        }
        const r = relevesVersTexte(g.fichiers);
        const ou = ctx.deposer(r.site, r.texte, groupes.length > 1);
        crees++;
        // Chaque tableau du dossier : positions GPS (Nom/IP + « Latitude, Longitude »), export Genetec,
        // ou liste des caméras du client — souvent plusieurs à la fois (un Excel avec noms, IP et GPS).
        const gps: string[] = [], cams: string[] = [], secrets: string[] = [];
        // Plusieurs sites : chaque tableau va au site dont il est dans le dossier.
        for (const { f, tableaux } of tableurs.filter((t) => groupes.length === 1 || !t.site || t.site === g.site)) {
          try { if (tableaux.some(estTableauPositions)) gps.push(await ctx.ajouterPositions(f)); } catch { /* pas de positions lisibles */ }
          const sorte = ctx.lireTableau(tableaux, f.name);
          if (contientMotsDePasse(tableaux)) secrets.push(`${f.name} : ${ALERTE_MOTS_DE_PASSE}`);
          if (sorte === "genetec") { try { await ctx.ajouterGenetec(f); cams.push(`${f.name} (export vidéo)`); } catch { /* illisible */ } }
          else if (sorte) cams.push(`${f.name} (${pl(sorte, "caméra")})`);
        }
        const systemes = machines.length ? await ctx.lireSystemes(machines) : [];
        const liens = ctx.relier(), suite = ctx.garderEtat();
        // Fond IGN : celui du dossier de ce site (ou le seul du lot).
        const fond = carte.filter((f) => groupes.length === 1 || siteDuChemin(f) === g.site);
        let msgFond = "";
        if (fond.length) { try { msgFond = await ctx.ajouterFond(fond); } catch (err) { msgFond = (err as Error).message; } }
        ctx.enregistrer();
        const nSw = r.onglets.find((o) => o.nom === "Switchs")?.lu ?? "";
        const crit = r.anomalies.filter((a) => a.gravite === "critique").length;
        const nonPlaces = r.onglets.find((o) => o.nom === "Équipements" && /non placés/.test(o.lu));
        bilans.push(`Site « ${r.site} » : ${nSw} relevés, ${pl(r.equipements, "équipement")}, ${pl(r.liaisons, "câble")}, dans la ${ou}.`
          + (suite ? `\n${suite}` : "")
          + (r.anomalies.length ? `\n${pl(r.anomalies.length, "anomalie")}${crit ? ` dont ${pl(crit, "critique")}` : ""} : sur la fiche des switchs et à la fin du texte.` : "")
          + (nonPlaces ? `\n${nonPlaces.lu}.` : "")
          + (cams.length ? `\nCaméras : ${cams.join(", ")}.` : "")
          + (systemes.length ? `\nServeurs et PC : ${systemes.join(" ; ")}.` : "")
          + (secrets.length ? `\n${secrets.join("\n")}` : "")
          + (liens ? `\nRattachement : ${liens}.` : "")
          + (gps.length ? `\nPositions GPS : ${gps.join(", ")} (onglet « Carte GPS »).` : "")
          + (msgFond ? `\nCarte : ${msgFond}.` : ""));
      } catch (err) { bilans.push(`${g.site ? `Site « ${g.site} » : ` : ""}${(err as Error).message}`); }
    }
    const configs = fichiers.filter((f) => /configuration/.test(aIgnorer(f) ?? "")).length;
    void informer(crees ? (crees > 1 ? `${crees} sites importés` : "Relevés importés") : "Aucun relevé lu", bilans.join("\n\n")
      + (configs ? `\n\n${pl(configs, "sauvegarde")} de configuration ${configs > 1 ? "laissées" : "laissée"} de côté (jamais ${configs > 1 ? "lues" : "lue"}).` : ""));
  } catch (err) { void informer("Relevés illisibles", (err as Error).message); }
}

/** Un .bat ne démarre qu'avec des fins de ligne Windows. */
const enregistrerBat = (nom: string, script: string) => telecharger(nom, script.replace(/\r?\n/g, "\r\n"), "application/octet-stream");

/** Le script de relevé, identique à l'original (fins de ligne Windows), et le mode d'emploi. */
export async function telechargerScript() {
  const { default: script } = await import("../../releve-switchs/Relever les switchs.bat?raw");
  enregistrerBat("Relever les switchs.bat", script);
  void informer("Script de relevé des switchs", "1. Créez un dossier (ex. « Carto Réseau ») et mettez-y « Relever les switchs.bat » et plink.exe (outil de PuTTY).\n"
    + "2. Double-cliquez le script sur un PC du réseau des switchs : il demande le site, les IP des switchs et les identifiants, puis relève chaque switch.\n"
    + "3. Ici : Importer › Relevés des switchs, et choisissez le dossier « Sites › votre site » (ou « Log Switch »).\n"
    + "4. Positions des caméras (facultatif) : mettez dans ce même dossier un Excel ou CSV avec Nom ou IP et une colonne « Latitude, Longitude » (48.8566, 2.3522) (Importer › Modèle des positions GPS). Il est lu avec les relevés et alimente l'onglet « Carte GPS ».\n\n"
    + "Le script ne fait que lire (show …). Les sauvegardes de configuration qu'il range dans « Config Switch » ne sont jamais lues par cette page.");
}

/** Le script d'inventaire des serveurs et PC, et le mode d'emploi. */
export async function telechargerInventaire() {
  const { default: script } = await import("../../releve-switchs/Inventaire du PC.bat?raw");
  enregistrerBat("Inventaire du PC.bat", script);
  void informer("Inventaire des serveurs et PC", "1. Mettez « Inventaire du PC.bat » dans le dossier « Carto Réseau », à côté du dossier « Sites ». Ce dossier peut être sur le PC, sur un partage réseau ou sur une clé USB.\n"
    + "2. Double-cliquez dessus et choisissez le site, puis « Plusieurs machines » : tous les postes, serveurs et VM Windows d'un coup, depuis un seul PC, avec un compte administrateur du domaine. Sans domaine : « Ce PC », à lancer sur chaque machine.\n"
    + "Le tableau « Inventaire materiel - SITE.csv » s'ouvre dans Excel : pour un simple inventaire, vous pouvez vous arrêter là.\n"
    + "3. Ici : Importer › Inventaire des PC et serveurs, et choisissez les fichiers de « Sites › votre site › Inventaire PC ». Ou réimportez le dossier du site : tout est lu ensemble.\n\n"
    + "Chaque machine retrouve son switch et son port par son adresse MAC. Sa fiche donne Windows, disques, mémoire, cartes réseau et heure ; ce qui ne va pas est dans « Préconisations ».\n\n"
    + "Le script ne fait que lire : il ne change rien, ne se connecte qu'aux machines que vous indiquez, et n'enregistre pas votre mot de passe. Les fichiers écrits décrivent le site : gardez-les en local.");
}

/**
 * Le même script, prêt pour ce site : il ne pose plus de question sur l'endroit. On y écrit des carrés de 200 m
 * autour des caméras, jamais leurs noms ni leurs positions exactes.
 */
export async function telechargerCarteNette(site: string, points: { lat: number; lon: number }[]) {
  const { default: script } = await import("../../releve-switchs/Preparer la carte du site.bat?raw");
  // Dans une chaîne PowerShell : seulement lettres, chiffres, espace, tiret, point.
  const nom = site.replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60).replace(/[. ]+$/, "") || "Site";
  const zones = zonesAutour(points), fichier = `Carte nette - ${nom}.bat`;
  const pret = script.replace("$SiteOutil = ''", () => `$SiteOutil = '${nom}'`).replace("$ZonesOutil = ''", () => `$ZonesOutil = '${zones.join(" ")}'`);
  if (!pret.includes(`$SiteOutil = '${nom}'`) || !pret.includes(`$ZonesOutil = '${zones[0]}`)) throw new Error("script de carte illisible");
  enregistrerBat(fichier, pret);
  void informer("Avoir la carte nette", `Le script « ${fichier} » vient d'être téléchargé, déjà réglé pour ce site.\n\n`
    + "1. Double-cliquez dessus, sur un PC qui a Internet, puis Entrée. C'est rapide : seulement les rues autour des caméras.\n"
    + `2. Il crée à côté de lui le dossier « Carte nette - ${nom} ».\n`
    + "3. Glissez ce dossier sur l'outil (ou Importer › Fond de carte). La carte Île-de-France reste en dessous.\n\n"
    + "L'IGN voit les carrés de 200 m demandés, pas les noms ni le nombre de caméras. Gardez quand même ce script en local : il montre où se trouve le site.");
}

/** Le script qui prépare le fond IGN d'un site, et le mode d'emploi. */
export async function telechargerCarte() {
  const { default: script } = await import("../../releve-switchs/Preparer la carte du site.bat?raw");
  enregistrerBat("Preparer la carte du site.bat", script);
  void informer("Préparer la carte (Île-de-France)", "Une seule fois, sur un PC qui a Internet :\n\n"
    + "1. Mettez « Preparer la carte du site.bat » dans le dossier « Carto Réseau » (à côté du dossier « Sites »), puis double-cliquez.\n"
    + "2. Choix 1 « Toute l'Île-de-France » : le Plan IGN de toute la région (rues, ruelles, routes, cours d'eau, bâtiments, noms), environ 0,5 Go, téléchargé 8 tuiles à la fois. Il reprend où il s'était arrêté si on le relance.\n"
    + "3. Ici : Importer › Fond de carte, et choisissez le dossier « Carte Ile-de-France ». La carte s'affiche ensuite sans aucune connexion, pour tous les sites.\n\n"
    + "Plus de détail et la photo aérienne autour d'un site : choix 3 « Un site » (quelques minutes), importé avec les relevés du site.\n\n"
    + "Seul ce script se connecte, au serveur public de l'IGN, qui voit la zone téléchargée. Cette page, elle, ne se connecte jamais.");
}

export async function telechargerRelais() {
  const { default: script } = await import("../../releve-switchs/Relais temps reel.bat?raw");
  enregistrerBat("Relais temps reel.bat", script);
  void informer("Relais temps réel", "Pour voir le trafic des switchs en direct sur la carte, sur un PC du réseau du site :\n\n"
    + "1. Mettez « Relais temps reel.bat » dans le dossier « Carto Réseau », à côté de « Relever les switchs.bat », de ce fichier HTML et du dossier « Sites ».\n"
    + "2. Sur les switchs, activez SNMP en lecture seule, de préférence en v3 (utilisateur + mots de passe), limité à l'IP de ce PC.\n"
    + "3. Double-cliquez le relais : il demande le site, la version SNMP et les identifiants, teste chaque switch, puis ouvre la carte dans le navigateur.\n\n"
    + "Sécurité : le relais ne fait que lire les compteurs, n'écoute que ce PC (127.0.0.1) et n'enregistre aucun mot de passe. Fermer sa fenêtre arrête tout. Ce fichier HTML, ouvert en double-clic, reste sans aucune connexion.");
}
