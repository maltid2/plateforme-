/**
 * L'import du fond de carte, côté utilisateur. Il faut donner un dossier entier
 * (des milliers d'images), pas un fichier : la fenêtre de Windows ne montre alors
 * que des dossiers, et carte.json y paraît introuvable. On l'explique avant, on
 * accepte aussi le dossier glissé sur l'outil, et carte.json donné seul (dans
 * n'importe quel menu) ramène ici au lieu d'un message d'erreur.
 */
import { confirmer, informer } from "../boites.ts";
import { estFichierCarte, lireManifeste, tuileDuChemin } from "../tuiles.ts";
import { $, surFichiers } from "./outils.ts";
import { notifier } from "./toast.ts";

type Contexte = { ajouterFond: (fichiers: File[]) => Promise<string>; montrerCarte: () => void };

const cheminDe = (f: File) => f.webkitRelativePath || f.name;

export function brancherFond(ctx: Contexte) {
  const choisir = async (intro = "") => {
    const ok = await confirmer({
      titre: "Choisir le dossier de la carte",
      texte: `${intro}Choisissez le dossier « Carte Ile-de-France » en entier, à côté du script qui l'a préparé.\n\n`
        + "Windows ne montre que les dossiers dans cette fenêtre : carte.json n'y apparaît pas, c'est normal. "
        + "Cliquez une fois sur le dossier, puis sur « Charger » (ou « Sélectionner un dossier »).\n\n"
        + "Autre façon : faites glisser le dossier depuis l'Explorateur jusque sur l'outil.",
      ok: "Choisir le dossier",
    });
    if (ok) $("f-fond").click();
  };

  async function recevoir(fichiers: File[]) {
    if (!fichiers.some((f) => tuileDuChemin(cheminDe(f)))) {
      void choisir("Ce dossier ne contient pas les images de la carte. ");
      return;
    }
    if (fichiers.length > 1000) notifier(`Fond de carte : ${fichiers.length} images à ranger sur ce poste, patientez une à quelques minutes…`);
    try {
      const msg = await ctx.ajouterFond(fichiers);
      notifier(`${msg[0].toUpperCase()}${msg.slice(1)}.`);
      ctx.montrerCarte();
    } catch (err) { void informer("Fond de carte illisible", (err as Error).message); }
  }

  surFichiers("f-fond", recevoir);

  // Un dossier glissé : le champ d'import, transparent, couvre l'outil le temps du geste et
  // reçoit le dossier comme s'il avait été choisi. (Lire soi-même un dossier déposé est
  // refusé par le navigateur à une page ouverte depuis le disque.)
  const depot = $("depot-carte");
  document.addEventListener("dragenter", (e) => { if (e.dataTransfer?.types.includes("Files")) depot.hidden = false; });
  const finir = () => { depot.hidden = true; };
  depot.addEventListener("dragleave", finir);
  // Un fichier seul n'est pas pris par le champ : sans cela, le navigateur quitterait l'outil pour l'ouvrir.
  depot.addEventListener("drop", async (e) => {
    const f = [...e.dataTransfer!.files], dossier = [...e.dataTransfer!.items].some((x) => x.webkitGetAsEntry()?.isDirectory);
    setTimeout(finir);
    if (dossier) { notifier("Lecture du dossier…"); return; }
    e.preventDefault();
    if (!await prendre(f)) notifier("Seul le dossier de la carte se dépose ici. Pour le reste, passez par le menu Importer.");
  });
  document.addEventListener("dragover", (e) => { if (e.dataTransfer?.types.includes("Files") && e.target !== $("f-depot")) e.preventDefault(); });
  surFichiers("f-depot", recevoir);

  /**
   * La carte donnée par un autre menu : importée si le dossier est là, expliquée si c'est
   * carte.json tout seul. Rend faux pour tout autre fichier, que le menu traite alors lui-même
   * (un dossier de site, avec ses relevés et sa carte, reste au menu des relevés).
   */
  async function prendre(fichiers: File[]): Promise<boolean> {
    if (fichiers.length === 1 && /\.json$/i.test(fichiers[0].name) && lireManifeste(await fichiers[0].text())) {
      void choisir("Ce fichier n'est que le sommaire de la carte : les images sont à côté, dans le même dossier. ");
      return true;
    }
    if (!fichiers.length || !fichiers.every((f) => estFichierCarte(cheminDe(f)))) return false;
    await recevoir(fichiers);
    return true;
  }

  return { choisir: () => void choisir(), prendre };
}
