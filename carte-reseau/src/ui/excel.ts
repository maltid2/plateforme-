/** L'Excel de l'outil : téléchargement de la carte affichée, ou du modèle à remplir, et aperçu des câbles avant un import. */
import { cableEnClair, classeurExcel } from "../excel.ts";
import type { Topologie } from "../projets.ts";
import { analyser, type Inventaire } from "../saisie.ts";
import { tableurVersTexte, type Feuille, type Sens } from "../tableur.ts";
import { ecrireXlsx } from "../xlsx.ts";
import { echap } from "../boites.ts";
import { nomFichier, pl, telecharger } from "./outils.ts";
import { notifier } from "./toast.ts";

const enregistrer = (nom: string, inv: Inventaire, t?: Topologie) =>
  telecharger(nom, ecrireXlsx(classeurExcel(inv, t?.positions)), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

/** La carte affichée : ses équipements, ses câbles et leurs phrases en clair. */
export function telechargerExcel(t: Topologie, inv: Inventaire) {
  enregistrer(`${nomFichier(t.nom)}-equipements-et-cables.xlsx`, inv, t);
  notifier(`Excel téléchargé : ${pl(inv.equipements.length, "équipement")}, ${pl(inv.liaisons.length, "câble")}.${t.positions?.points.length ? " Il contient les positions GPS des caméras :" : ""} À garder en local.`);
}
export function telechargerModele() {
  enregistrer("modele-equipements-et-cables.xlsx", analyser(""));
  notifier("Modèle téléchargé : remplissez « Équipements » et « Câbles », puis Importer › Tableau Excel ou CSV.");
}

/** Avant d'importer : les premiers câbles en toutes lettres, pour voir tout de suite si l'outil a bien compris. */
export function apercuCables(feuilles: Feuille[], corrections: Map<string, Sens>): string {
  let inv: Inventaire;
  try { inv = analyser(tableurVersTexte(feuilles, corrections).texte); } catch { return ""; }
  const genre = new Map(inv.equipements.map((e) => [e.nom, e.genre])), cables = inv.liaisons.filter((l) => genre.has(l.a) && genre.has(l.b));
  if (!cables.length) return `<b>Aucun câble trouvé.</b> Pour les tracer, il faut le switch et le port de chaque équipement : choisissez « Branché sur (switch) » et « Port du switch » dans les colonnes ci-dessous.`;
  const sansPort = cables.filter((l) => !l.portA && !l.portB).length;
  return `<b>${pl(cables.length, "câble")} compris</b>${sansPort ? `, dont ${sansPort} sans numéro de port` : ""}, par exemple :<ul>${cables.slice(0, 3).map((l) => `<li>${echap(cableEnClair(l, genre))}</li>`).join("")}</ul>`;
}
