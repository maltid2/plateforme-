import { APPARENCE } from "./apparence.ts";
import type { Genre } from "./saisie.ts";

/**
 * Les machines illustrées : un dessin en couleur par type d'équipement, dans
 * un carré de 64 × 64. Écrites à la main en SVG : rien n'est téléchargé, et le
 * dessin est le même dans le formulaire, sur le plan, la fiche et les exports.
 *
 * `c` est la couleur du type (réglable dans « Apparence ») ; les ombres et les
 * reflets sont du noir ou du blanc posé par-dessus, pour suivre cette couleur.
 */
type Dessin = (c: string) => string;

/** FONTE : ce qui touche le fond (antennes, combiné, cadres) reste visible en sombre comme en clair. */
const NUIT = "#0B2536", FONTE = "#4B6779", ACIER = "#8FA3B3", CLAIR = "#EAF3F7", LED = "#5BF2A5", ALERTE = "#FF5D5D", SOLEIL = "#FFC83D", CIEL = "#6FD3FF";
const boite = (x: number, y: number, w: number, h: number, r: number, f: string, plus = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${plus}/>`;
const rond = (x: number, y: number, r: number, f: string, plus = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${plus}/>`;
const forme = (d: string, f: string, plus = "") => `<path d="${d}" fill="${f}"${plus}/>`;
const trait = (d: string, s: string, e: number, plus = "") => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round"${plus}/>`;
const REFLET = ` opacity="0.34"`, OMBRE = ` opacity="0.2"`;
/** L'ombre au sol : la machine est posée, pas suspendue. */
const sol = (x: number, w: number, y = 57) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="2.6" fill="#000"${OMBRE}/>`;
/** Un boîtier vu de face, avec son dessus éclairé et son bas ombré. */
const chassis = (y: number, h: number, c: string) => forme(`M11 ${y + 2}L17 ${y - 7}H47L53 ${y + 2}Z`, c) + forme(`M11 ${y + 2}L17 ${y - 7}H47L53 ${y + 2}Z`, "#fff", ` opacity="0.45"`)
  + boite(4, y, 56, h, 5, c) + forme(`M4 ${y + h - 7}H60V${y + h - 5}A5 5 0 0 1 55 ${y + h}H9A5 5 0 0 1 4 ${y + h - 5}Z`, "#000", OMBRE);

/** « tableur » n'est pas un équipement : il illustre l'import Excel sur l'accueil. */
export type Machine = Genre | "tableur";
const DESSINS: Record<Machine, Dessin> = {
  switch: (c) => sol(32, 27) + chassis(24, 30, c)
    + [0, 1, 2, 3].flatMap((i) => [30, 40].map((y) => boite(9 + i * 8.6, y, 6.6, 7, 1.4, NUIT) + boite(10.6 + i * 8.6, y + 4.6, 3.4, 1.6, 0.6, (i + y) % 3 ? LED : SOLEIL))).join("")
    + boite(45.5, 30, 10, 7, 1.4, CLAIR) + boite(45.5, 40, 10, 7, 1.4, CLAIR) + boite(47.5, 32.2, 6, 2.6, 1, NUIT) + boite(47.5, 42.2, 6, 2.6, 1, NUIT),
  camera: (c) => boite(3, 33, 7, 24, 3.4, ACIER) + trait("M9 46H25V38", ACIER, 5.4)
    + boite(9, 15, 41, 24, 9, c) + forme("M9 30H50A9 9 0 0 1 41 39H18A9 9 0 0 1 9 30Z", "#000", OMBRE)
    + boite(6, 10, 48, 8.4, 4.2, c) + boite(6, 10, 48, 8.4, 4.2, "#fff", REFLET)
    + boite(43, 17, 17, 21, 6.4, FONTE) + boite(45, 19, 13, 17, 5, NUIT) + rond(52, 27.5, 6, CIEL) + rond(52, 27.5, 3, NUIT) + rond(50, 25.3, 1.6, "#fff") + rond(17.5, 26, 2.6, ALERTE),
  passerelle: (c) => sol(32, 26) + trait("M15 35L11 13", FONTE, 3.6) + trait("M49 35L53 13", FONTE, 3.6) + rond(11, 12, 3.4, c) + rond(53, 12, 3.4, c)
    + trait("M25 24Q32 17 39 24", c, 3.2) + trait("M20.5 17.5Q32 7 43.5 17.5", c, 3.2, ` opacity="0.55"`) + rond(32, 28.5, 2.4, c)
    + boite(4, 33, 56, 21, 8, c) + boite(8, 35.5, 48, 4, 2, "#fff", REFLET) + forme("M4 46H60A8 8 0 0 1 52 54H12A8 8 0 0 1 4 46Z", "#000", OMBRE)
    + rond(14, 45, 2.6, LED) + rond(22, 45, 2.6, LED) + rond(30, 45, 2.6, SOLEIL) + boite(39, 42.5, 15, 5, 2.5, NUIT),
  parefeu: (c) => sol(32, 27) + boite(4, 13, 56, 42, 5, FONTE)
    + [[6.5, 15.5, 16], [24.5, 15.5, 16], [42.5, 15.5, 15], [6.5, 25.3, 8], [16.5, 25.3, 16], [34.5, 25.3, 23], [6.5, 35, 16], [24.5, 35, 16], [42.5, 35, 15], [6.5, 44.8, 8], [16.5, 44.8, 16], [34.5, 44.8, 23]]
      .map(([x, y, w]) => boite(x, y, w, 7.8, 1.6, c) + boite(x, y, w, 2.2, 1.1, "#fff", ` opacity="0.22"`)).join("")
    + forme("M32 17C34 25 44 29 44 41A12 12.5 0 0 1 20 41C20 34 25 32 26 26C29 28 30 30 30 32C32 28 33 23 32 17Z", "#FF8A1F", ` stroke="${NUIT}" stroke-width="2.2" stroke-linejoin="round"`)
    + forme("M32 32C33 37 38.5 39 38.5 45A6.5 7 0 0 1 25.5 45C25.5 41 29 40 29.5 36.5C31 37.5 31.5 38.5 31.5 39.5C32.5 37.5 32.5 35 32 32Z", "#FFE27A"),
  borne: (c) => sol(32, 23) + trait("M23 28Q32 20 41 28", c, 3.8) + trait("M16 20.5Q32 6.5 48 20.5", c, 3.8, ` opacity="0.6"`) + rond(32, 33.5, 2.8, c)
    + `<ellipse cx="32" cy="48" rx="26" ry="8.5" fill="${ACIER}"/><ellipse cx="32" cy="45" rx="26" ry="8.5" fill="${CLAIR}"/><ellipse cx="32" cy="44" rx="17" ry="5" fill="${c}"/><ellipse cx="32" cy="43" rx="17" ry="5" fill="#fff"${REFLET}/>` + rond(32, 43.5, 2, LED),
  serveur: (c) => sol(32, 21, 59) + boite(11, 4, 42, 54, 6, FONTE)
    + [8, 24.5, 41].map((y, i) => boite(14.5, y, 35, 13, 3, c) + boite(14.5, y, 35, 4, 2, "#fff", REFLET) + rond(20.5, y + 7.5, 2.3, i === 1 ? SOLEIL : LED) + boite(27, y + 5.8, 18, 1.9, 0.9, NUIT) + boite(27, y + 9, 12, 1.9, 0.9, NUIT)).join(""),
  nvr: (c) => sol(32, 27) + chassis(24, 30, c)
    + boite(9, 29.5, 24, 18, 3, NUIT) + forme("M18 33.5L27 38.5L18 43.5Z", CLAIR, ` stroke="${CLAIR}" stroke-width="1.5" stroke-linejoin="round"`)
    + rond(41, 34, 3.4, ALERTE) + boite(47, 32.3, 9, 3.4, 1.7, CLAIR) + boite(38, 41.5, 18, 2.2, 1.1, NUIT) + boite(38, 45.2, 18, 2.2, 1.1, NUIT),
  nas: (c) => sol(32, 23, 58) + boite(8, 6, 48, 51, 7, c) + boite(8, 6, 48, 7, 3.5, "#fff", REFLET) + forme("M8 48H56V50A7 7 0 0 1 49 57H15A7 7 0 0 1 8 50Z", "#000", OMBRE)
    + [13, 26, 39].map((x) => boite(x, 16, 12, 29, 2.6, NUIT) + boite(x + 2, 18, 8, 19, 1.6, CLAIR) + boite(x + 3.5, 21, 5, 2, 1, ACIER) + rond(x + 6, 41, 1.7, x === 39 ? SOLEIL : LED)).join("")
    + rond(17, 51, 2, LED) + boite(23, 50, 14, 2, 1, NUIT),
  poste: (c) => sol(32, 17, 59) + forme("M26 44H38L41 56H23Z", ACIER) + boite(18, 54, 28, 4.5, 2.25, c) + boite(4, 7, 56, 40, 6, c) + boite(4, 7, 56, 5, 2.5, "#fff", REFLET)
    + boite(8, 11, 48, 29, 3, NUIT) + boite(12, 15, 23, 21, 2, CIEL) + forme("M12 32L19 24L24 29L28 25L35 32V34A2 2 0 0 1 33 36H14A2 2 0 0 1 12 34Z", "#2E8FC2") + rond(29, 20, 2.4, SOLEIL)
    + boite(39, 16, 13, 2.6, 1.3, LED) + boite(39, 22, 9, 2.6, 1.3, CLAIR) + boite(39, 28, 11, 2.6, 1.3, CLAIR) + rond(32, 43.6, 1.6, LED),
  imprimante: (c) => sol(32, 26) + boite(16, 5, 32, 24, 3, CLAIR) + boite(21, 10, 22, 2.4, 1.2, ACIER) + boite(21, 15, 15, 2.4, 1.2, ACIER)
    + boite(4, 23, 56, 28, 7, c) + boite(4, 23, 56, 6, 3, "#fff", REFLET) + boite(12, 37, 40, 5, 2.5, NUIT) + boite(16, 39, 32, 17, 2.5, CLAIR)
    + boite(20.5, 44, 23, 2.4, 1.2, CIEL) + boite(20.5, 49, 15, 2.4, 1.2, ACIER) + rond(50, 33, 2.2, LED) + rond(43.5, 33, 2.2, SOLEIL),
  telephone: (c) => sol(32, 25) + forme("M10 27H54L60 50A5 5 0 0 1 55 56H9A5 5 0 0 1 4 50Z", c) + forme("M5 47H59L60 50A5 5 0 0 1 55 56H9A5 5 0 0 1 4 50Z", "#000", OMBRE)
    + forme("M5 20C5 9 16 6 32 6S59 9 59 20V23A4 4 0 0 1 55 27H47A4 4 0 0 1 43 23V20H21V23A4 4 0 0 1 17 27H9A4 4 0 0 1 5 23Z", FONTE) + trait("M14 13Q32 8 50 13", "#fff", 2.2, REFLET)
    + boite(13, 31, 15, 11, 2.4, CIEL) + boite(15.5, 34, 9, 2, 1, NUIT) + [34, 41, 48].flatMap((x) => [31, 37, 43].map((y) => boite(x, y, 4.6, 4, 1.3, CLAIR))).join("") + rond(17, 47, 1.9, LED),
  onduleur: (c) => sol(32, 20, 59) + boite(12, 5, 40, 53, 7, c) + boite(12, 5, 40, 7, 3.5, "#fff", REFLET) + forme("M12 48H52V51A7 7 0 0 1 45 58H19A7 7 0 0 1 12 51Z", "#000", OMBRE)
    + boite(17, 14, 30, 25, 4, NUIT) + forme("M34.5 16L23.5 28.5H30.5L28.5 37L40.5 24.5H33.5Z", SOLEIL, ` stroke="${SOLEIL}" stroke-width="1.4" stroke-linejoin="round"`)
    + boite(17, 43, 6, 6.5, 1.6, LED) + boite(25, 43, 6, 6.5, 1.6, LED) + boite(33, 43, 6, 6.5, 1.6, LED) + boite(41, 43, 6, 6.5, 1.6, NUIT),
  autre: (c) => [19, 29, 39].map((v) => trait(`M${v + 3} 5V59`, ACIER, 3.2) + trait(`M5 ${v + 3}H59`, ACIER, 3.2)).join("")
    + boite(11, 11, 42, 42, 8, c) + boite(11, 11, 42, 6, 3, "#fff", REFLET) + boite(19, 20, 26, 25, 5, NUIT) + trait("M28 28.5Q28 25 32 25T36 28.5Q36 31 32 32.5V34.5", LED, 3.2) + rond(32, 39.8, 1.9, LED),
  tableur: (c) => sol(32, 23, 59) + boite(9, 5, 46, 53, 6, CLAIR) + forme("M9 11A6 6 0 0 1 15 5H49A6 6 0 0 1 55 11V19H9Z", c) + boite(14, 10, 20, 3.6, 1.8, "#fff")
    + [24, 33, 42].map((y, i) => boite(14, y, 10, 6, 1.6, c) + boite(27, y, 10, 6, 1.6, "#C9D8E0") + boite(40, y, 10, 6, 1.6, i === 1 ? SOLEIL : "#C9D8E0")).join(""),
};

/** Le contenu SVG d'une machine (repère 64 × 64), à sa couleur : pour le plan et la carte. */
export const dessinMachine = (m: Machine) => DESSINS[m](m === "tableur" ? "#2FA36B" : APPARENCE[m].couleur);
/** La machine en image autonome, pour l'interface (décorative : son nom est toujours écrit à côté). */
export const machine = (m: Machine) => `<svg class="machine" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${dessinMachine(m)}</svg>`;
