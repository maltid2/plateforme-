/**
 * Rappel de confidentialité, à chaque ouverture de l'outil (une fois par
 * onglet) : ce fichier décrit l'installation de sécurité d'un site.
 */
import { informer } from "../boites.ts";
import { marqueEntreprise } from "../entreprise.ts";

const CLE = "carte-reseau:avertissement-lu";

export function avertirConfidentialite(visionneuse: boolean) {
  try { if (sessionStorage.getItem(CLE)) return; sessionStorage.setItem(CLE, "1"); } catch { /* on avertit quand même */ }
  void informer(visionneuse ? "Document sensible : ne pas partager" : "Document sensible : à garder en local",
    "Ce fichier décrit le réseau vidéo d'un site. Il est réservé à la cellule technique.\n\n"
    + "• Gardez-le en local, sur ce poste.\n"
    + "• Ne le partagez pas, ni ses exports (PDF, visionneuse, sauvegarde).",
    "J'ai compris", `<div class="boite-marque">${marqueEntreprise()}</div>`);
}
