/**
 * Rappel de confidentialité, à chaque ouverture de l'outil (une fois par
 * onglet) : ce fichier décrit l'installation de sécurité d'un site.
 */
import { informer } from "../boites.ts";

const CLE = "carte-reseau:avertissement-lu";

export function avertirConfidentialite(visionneuse: boolean) {
  try { if (sessionStorage.getItem(CLE)) return; sessionStorage.setItem(CLE, "1"); } catch { /* on avertit quand même */ }
  void informer(visionneuse ? "Document sensible : diffusion restreinte" : "Document sensible : à garder en local",
    (visionneuse
      ? "Cette visionneuse décrit le réseau d'un site de vidéoprotection : équipements, adresses IP, branchements.\n\n"
      : "Cet outil et ce qu'il contient décrivent le réseau d'un site de vidéoprotection : équipements, adresses IP, branchements, failles relevées et positions GPS des caméras.\n\n")
    + "Entre de mauvaises mains, ces informations aident à neutraliser les caméras ou à entrer sur le réseau.\n\n"
    + "• Gardez ce fichier sur ce poste ou sur un support de l'entreprise.\n"
    + "• Ne l'envoyez pas par e-mail ou messagerie, ne le déposez pas sur un cloud personnel, n'en diffusez pas de captures.\n"
    + "• Les exports (PDF, visionneuse, sauvegarde, rapport) sont tout aussi sensibles : seulement aux personnes qui en ont besoin.\n\n"
    + "L'outil ne se connecte à rien : rien ne sort de ce poste sans que vous l'exportiez vous-même.",
    "J'ai compris");
}
