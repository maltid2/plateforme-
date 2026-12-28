/**
 * L'image de chaque type d'équipement. Le matériel est modélisé dans Blender
 * (dossier modeles3d) et rendu en deux tailles : la grande pour la fiche, la
 * petite pour le plan, la carte et les listes. Tout est inclus dans l'outil.
 */
import type { Equipement, Genre } from "./saisie.ts";

/** Une caméra dôme a sa propre image ; les autres suivent leur type. */
export type Materiel = Genre | "dome";
export const materielDe = (e: Pick<Equipement, "genre" | "infos">): Materiel => (e.genre === "camera" && e.infos.some((i) => /d[oô]me/i.test(i)) ? "dome" : e.genre);

const GRANDES = import.meta.glob<string>("./assets/materiel/*.webp", { eager: true, import: "default" });
const PETITES = import.meta.glob<string>("./assets/materiel/*-petit.png", { eager: true, import: "default" });
export const imageGrande = (m: Materiel) => GRANDES[`./assets/materiel/${m}.webp`];
export const imagePetite = (m: Materiel) => PETITES[`./assets/materiel/${m}-petit.png`];
/** L'image en HTML (décorative : le nom est toujours écrit à côté). */
export const vignette = (m: Materiel) => `<img class="materiel" src="${imagePetite(m)}" alt="" draggable="false" />`;
