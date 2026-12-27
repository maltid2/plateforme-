import { APPARENCE } from "./apparence.ts";
import type { Genre } from "./saisie.ts";

/**
 * Les machines : un dessin réaliste et sobre par type d'équipement, dans un
 * carré de 64 × 64, dans l'esprit des façades de switch du plan (métal
 * graphite, plastique clair, verre). Écrites à la main en SVG : rien n'est
 * téléchargé, et le dessin est le même à l'écran, sur le plan et les exports.
 *
 * `c`, la couleur du type (réglable dans « Apparence »), ne sert que de repère :
 * un filet, un voyant. Les matières sont des dégradés, écrits « url(#metal) »
 * dans les dessins et numérotés à la pose (`dessinMachine`).
 */
type Dessin = (c: string) => string;

const lineaire = (haut: string, milieu: string, bas: string) => `<linearGradient id="ID" x2="0" y2="1"><stop stop-color="${haut}"/><stop offset=".45" stop-color="${milieu}"/><stop offset="1" stop-color="${bas}"/></linearGradient>`;
const MATIERES: Record<string, string> = {
  metal: lineaire("#6A7682", "#46515C", "#2A323B"),
  dessus: lineaire("#8C98A4", "#7A8692", "#64707C"),
  flanc: lineaire("#3B454F", "#2B333C", "#1C2229"),
  blanc: lineaire("#FFFFFF", "#E6EBEF", "#AEB9C3"),
  noir: lineaire("#353F49", "#1D242B", "#11161B"),
  ecran: lineaire("#2F6E93", "#1C4A66", "#102E42"),
  verre: `<radialGradient id="ID" cx=".38" cy=".34" r=".75"><stop stop-color="#7FB4D6"/><stop offset=".35" stop-color="#23506E"/><stop offset="1" stop-color="#060D13"/></radialGradient>`,
};
const m = (nom: keyof typeof MATIERES) => `url(#${nom})`;
const VIDE = "#0B0F13", ARETE = "rgba(255,255,255,.32)", ACIER = "#9AA6B1", VOYANT = "#4ADE80";
const boite = (x: number, y: number, w: number, h: number, r: number, f: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
const rond = (x: number, y: number, r: number, f: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const ovale = (x: number, y: number, rx: number, ry: number, f: string) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"/>`;
const forme = (d: string, f: string) => `<path d="${d}" fill="${f}"/>`;
const trait = (d: string, s: string, e: number) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round"/>`;
const serie = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join("");
const sol = (x: number, w: number, y: number) => ovale(x, y, w, 1.8, "rgba(0,0,0,.28)");
/** Un boîtier de baie vu de face, légèrement d'en haut, avec le filet de couleur du type. */
const rack = (y: number, h: number, c: string) => sol(32, 28, y + h + 1.4) + forme(`M3 ${y}L10 ${y - 9}H54L61 ${y}Z`, m("dessus")) + boite(3, y, 58, h, 1.2, m("metal"))
  + trait(`M3.6 ${y + 0.3}H60.4`, ARETE, 0.6) + boite(3, y, 1.8, h, 0.6, c);
/** Un boîtier debout : la face, et son flanc droit dans l'ombre. */
const tour = (x: number, y: number, w: number, h: number) => sol(x + w / 2 + 3, w / 2 + 6, y + h + 0.8) + forme(`M${x + w} ${y}L${x + w + 8} ${y + 3.5}V${y + h - 3.5}L${x + w} ${y + h}Z`, m("flanc"))
  + boite(x, y, w, h, 1.4, m("metal")) + trait(`M${x + 1} ${y + 0.4}H${x + w - 1}`, ARETE, 0.6);

/** « tableur » n'est pas un équipement : il illustre l'import Excel sur l'accueil. */
export type Machine = Genre | "tableur";
const DESSINS: Record<Machine, Dessin> = {
  switch: (c) => rack(28, 18, c)
    + serie(16, (i) => { const x = 9 + (i % 8) * 4.5, y = 31.5 + Math.floor(i / 8) * 6.6; return boite(x, y, 3.7, 4.4, 0.4, VIDE) + boite(x + 0.9, y + 3.4, 1.9, 0.6, 0.2, i % 5 === 3 ? ACIER : VOYANT); })
    + serie(4, (i) => boite(47 + (i % 2) * 6, 31.5 + Math.floor(i / 2) * 6.6, 5, 4.4, 0.5, ACIER) + boite(47.8 + (i % 2) * 6, 32.6 + Math.floor(i / 2) * 6.6, 3.4, 2.2, 0.3, VIDE)),
  camera: (c) => boite(3, 31, 4.6, 23, 1.2, m("blanc")) + forme("M7 42.5H20.5L24 35H28.5L23.8 46.5H7Z", m("blanc")) + forme("M7 45H24.4L23.8 46.5H7Z", "rgba(0,0,0,.22)")
    + forme("M14 17.5H48V36H14A4.5 9.25 0 0 1 14 17.5Z", m("blanc")) + forme("M9 14.5Q9.5 11.5 13 11.5H53.5L57.5 17.5H11.5Q8.5 17.5 9 14.5Z", m("blanc")) + trait("M12 17.5H57", "rgba(0,0,0,.3)", 0.8)
    + boite(17.5, 24, 1.5, 6.5, 0.7, c) + ovale(49, 26.8, 7.6, 9.3, m("noir")) + ovale(50, 26.8, 5, 6.2, m("verre")) + ovale(50.2, 26.8, 2.1, 2.7, "#04080B") + ovale(48.3, 23.8, 1.2, 1.5, "rgba(255,255,255,.75)")
    + serie(6, (i) => rond(49 + 6.3 * Math.cos(i * 1.047), 26.8 + 7.9 * Math.sin(i * 1.047), 0.55, "#8A2C2C")),
  passerelle: (c) => forme("M13.5 31L11.5 9.5A1.5 1.5 0 0 1 14.5 9.2L17 31Z", m("dessus")) + forme("M50.5 31L52.5 9.5A1.5 1.5 0 0 0 49.5 9.2L47 31Z", m("dessus")) + trait("M12.7 10L14.7 30M49.7 10L48 30", ARETE, 0.5)
    + rack(36, 14, c) + serie(4, (i) => boite(29 + i * 6.4, 39.5, 5.2, 6.2, 0.5, VIDE) + boite(30.4 + i * 6.4, 44.4, 2.4, 0.8, 0.2, VOYANT)) + boite(55.6, 39.5, 3, 6.2, 0.5, c) + serie(4, (i) => rond(9.5 + i * 3.6, 42.7, 0.95, i < 3 ? VOYANT : ACIER)),
  parefeu: (c) => rack(26, 24, c) + forme("M17 30L24.5 32.6V38.5C24.5 43 21 45.6 17 47C13 45.6 9.5 43 9.5 38.5V32.6Z", c) + forme("M17 30L24.5 32.6V38.5C24.5 43 21 45.6 17 47Z", "rgba(0,0,0,.25)") + trait("M13.7 38.3L16.3 40.9L20.6 36", "#fff", 1.5)
    + serie(6, (i) => boite(30 + (i % 3) * 6.2, 30.5 + Math.floor(i / 3) * 8, 5, 5.6, 0.5, VIDE) + boite(31.5 + (i % 3) * 6.2, 34.9 + Math.floor(i / 3) * 8, 2, 0.7, 0.2, VOYANT)) + serie(5, (i) => boite(50.5, 31 + i * 3.2, 8, 1.2, 0.6, VIDE)),
  borne: (c) => sol(32, 25, 55) + trait("M22.5 23.5Q32 15.5 41.5 23.5M16 17Q32 4.5 48 17", ACIER, 1.7)
    + ovale(32, 44, 28, 9.8, "#8795A1") + ovale(32, 41, 28, 9.8, m("blanc")) + ovale(32, 40, 21, 6.7, "rgba(120,135,148,.28)") + ovale(32, 39.4, 21, 6.7, "#F4F7F9") + ovale(32, 39.4, 4.2, 1.5, c) + ovale(32, 39.1, 2.6, 0.8, "rgba(255,255,255,.7)"),
  serveur: (c) => tour(11, 6, 36, 51)
    + serie(4, (i) => boite(13.5, 9 + i * 11.8, 31, 9.8, 0.7, m("noir")) + serie(4, (k) => boite(15 + k * 5.2, 10.7 + i * 11.8, 4.3, 6.4, 0.4, "#3A444E") + boite(15.7 + k * 5.2, 11.5 + i * 11.8, 2.9, 0.7, 0.3, ACIER))
      + rond(38.5, 12.3 + i * 11.8, 0.95, VOYANT) + rond(41.7, 12.3 + i * 11.8, 0.95, i ? ACIER : c) + trait(`M37.7 ${15.6 + i * 11.8}H42.5`, "#55616D", 0.9)) + boite(11, 6, 1.6, 51, 0.6, c),
  nvr: (c) => rack(26, 24, c) + serie(4, (i) => boite(8 + i * 7.6, 30, 6.6, 16, 0.6, m("noir")) + boite(9.2 + i * 7.6, 32, 4.2, 1.2, 0.5, ACIER) + rond(11.3 + i * 7.6, 43.5, 0.8, VOYANT))
    + boite(40.5, 30, 17.5, 9, 0.8, m("ecran")) + trait("M43 36.5L46 33.5L48.5 35.5L52 32.5L55.5 36", "#9CD3EE", 0.9) + rond(43, 43.5, 1.5, "#E5484D") + boite(47, 42.7, 11, 1.6, 0.8, VIDE),
  nas: (c) => tour(9, 11, 40, 45) + serie(4, (i) => boite(12 + i * 8.7, 15, 7.7, 30, 0.7, m("noir")) + boite(13.5 + i * 8.7, 17, 4.7, 8, 0.5, "#38424C") + trait(`M${14.3 + i * 8.7} 28.5V41`, "#4A5560", 1.2) + rond(17.6 + i * 8.7, 41.5, 0.8, VOYANT))
    + boite(12, 48.5, 13, 4, 0.6, m("ecran")) + rond(43.5, 50.5, 1.6, VIDE) + rond(43.5, 50.5, 0.8, c),
  poste: (c) => sol(32, 14, 57) + forme("M28 44H36L37.5 54H26.5Z", m("flanc")) + boite(20, 53.5, 24, 2.2, 1, m("dessus")) + boite(3, 9, 58, 36.5, 1.8, m("noir")) + trait("M4.5 9.4H59.5", ARETE, 0.6)
    + boite(5, 11, 54, 31, 0.7, m("ecran")) + boite(8.5, 15, 27, 19, 0.8, "rgba(255,255,255,.9)") + boite(8.5, 15, 27, 3.2, 0.8, c) + serie(4, (i) => boite(11, 21 + i * 3, 21 - (i % 2) * 7, 1.2, 0.5, "#A9B5BF"))
    + boite(38.5, 15, 17, 9, 0.8, "rgba(255,255,255,.22)") + boite(38.5, 26, 17, 8, 0.8, "rgba(255,255,255,.14)") + forme("M36 11H59V42H25Z", "rgba(255,255,255,.05)") + rond(32, 43.7, 0.6, VOYANT),
  imprimante: (c) => sol(32, 25, 56.5) + boite(9, 9, 46, 9, 1.4, m("flanc")) + boite(7, 17, 50, 17, 1.4, m("blanc")) + boite(7, 33, 50, 22, 1.4, m("metal")) + boite(13, 26.5, 30, 5, 0.6, VIDE) + forme("M15 29.5H41L43 34H13Z", "#FFFFFF")
    + forme("M43 19.5H55V25H43Z", m("ecran")) + rond(52.5, 29, 1.2, VOYANT) + boite(46, 28.3, 4, 1.4, 0.7, c) + serie(2, (i) => trait(`M8 ${40.5 + i * 7.2}H56`, "rgba(0,0,0,.45)", 0.8) + boite(27, 36.2 + i * 7.2, 10, 1.5, 0.7, ACIER)),
  telephone: (c) => sol(32, 25, 56.5) + forme("M8 10H56L60 53A2 2 0 0 1 58 55H6A2 2 0 0 1 4 53Z", m("metal")) + trait("M8.5 10.5H55.5", ARETE, 0.6)
    + forme("M9 7.5H19.5A2 2 0 0 1 21.5 9.5V17Q19.5 19 19.5 22V41Q19.5 44 21.5 46V52.5A2 2 0 0 1 19.5 54.5H7.5A2 2 0 0 1 5.5 52.5L7 9.5A2 2 0 0 1 9 7.5Z", m("noir")) + trait("M9 9.5L7.7 50", ARETE, 0.6)
    + boite(25, 14, 29, 14, 0.9, m("ecran")) + boite(27.5, 17, 14, 1.5, 0.6, "#CFE6F2") + boite(27.5, 20.5, 20, 1.2, 0.6, "rgba(207,230,242,.55)") + boite(25, 29.8, 29, 1.3, 0.6, c)
    + serie(12, (i) => boite(26 + (i % 3) * 6.3, 34 + Math.floor(i / 3) * 4.7, 5, 3.4, 0.7, "#C4CDD5")) + serie(4, (i) => boite(47, 34 + i * 4.7, 8, 3.4, 0.7, i === 3 ? c : "#6E7A86")),
  onduleur: (c) => tour(15, 5, 28, 52) + boite(18.5, 9.5, 21, 14, 0.9, m("ecran")) + forme("M30.2 11.3L25.2 17.3H28.5L27.3 21.8L32.8 15.5H29.4Z", "#F4C74A") + boite(18.5, 26, 21, 1.3, 0.6, c)
    + rond(29, 32, 2.3, VIDE) + rond(29, 32, 1.1, VOYANT) + serie(6, (i) => trait(`M20 ${39 + i * 2.7}H38`, VIDE, 1.2)),
  autre: (c) => sol(32, 23, 51) + forme("M9 30L17 20H47L55 30Z", m("dessus")) + boite(9, 30, 46, 19, 1.3, m("metal")) + trait("M10 30.4H54", ARETE, 0.6) + boite(9, 30, 1.8, 19, 0.6, c)
    + boite(15, 35.5, 8, 8, 0.7, VIDE) + boite(17, 41.5, 4, 0.9, 0.3, VOYANT) + boite(26, 35.5, 8, 8, 0.7, VIDE) + rond(41, 39.5, 1.2, VOYANT) + rond(45, 39.5, 1.2, ACIER) + rond(49, 39.5, 1.2, ACIER),
  tableur: (c) => sol(32, 20, 58.5) + forme("M13 5H41L52 16V55A2 2 0 0 1 50 57H13A2 2 0 0 1 11 55V7A2 2 0 0 1 13 5Z", m("blanc")) + forme("M41 5L52 16H42.5A1.5 1.5 0 0 1 41 14.5Z", "#93A1AD")
    + boite(16, 22, 31, 5, 0.5, c) + trait("M16 32H47M16 37H47M16 42H47M16 47H47M26.3 27V51.5M36.6 27V51.5", "#A7B3BD", 0.9) + boite(16, 22, 31, 29.5, 0.5, "rgba(255,255,255,0)") + trait("M16 22V51.5H47V22", "#A7B3BD", 0.9),
};

let pose = 0;
/**
 * Le contenu SVG d'une machine (repère 64 × 64), avec ses matières. Chaque pose
 * a ses propres identifiants, au préfixe « g- » que l'export du plan renomme.
 */
export function dessinMachine(quoi: Machine): string {
  const k = `g-m${++pose}-`, utiles = new Set<string>();
  const dessin = DESSINS[quoi](quoi === "tableur" ? "#1F7A4D" : APPARENCE[quoi].couleur).replace(/url\(#(\w+)\)/g, (_, nom: string) => { utiles.add(nom); return `url(#${k}${nom})`; });
  return `<defs>${[...utiles].map((nom) => MATIERES[nom].replace("ID", k + nom)).join("")}</defs>${dessin}`;
}
/** La machine en image autonome, pour l'interface (décorative : son nom est toujours écrit à côté). */
export const machine = (quoi: Machine) => `<svg class="machine" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${dessinMachine(quoi)}</svg>`;
