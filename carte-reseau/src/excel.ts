/**
 * L'Excel de l'outil : le même fichier sert de modèle à remplir et d'export.
 * Un onglet « Équipements », un onglet « Câbles » (une ligne = un câble, avec
 * une phrase en clair), un exemple et un mode d'emploi. Il se réimporte tel quel.
 */
import { A_FACADE } from "./facade.ts";
import { analyser, chezLeClient, GENRES, type Equipement, type Genre, type Inventaire, type Liaison } from "./saisie.ts";
import { placer, type Positions } from "./positions.ts";
import { ONGLETS_AIDE } from "./tableur.ts";
import type { OngletXlsx } from "./xlsx.ts";

const CABLES: Record<string, string> = { cuivre: "Cuivre (RJ45)", fibre: "Fibre", dac: "DAC", coax: "Coaxial", serie: "Série", usb: "USB", radio: "Radio", vpn: "VPN" };

/** « 5 » → « port 5 » ; « SFP2 » → « port fibre 2 (SFP2) » ; « Gi1/0/5 » → « port 5 (Gi1/0/5) ». */
export function portEnClair(p?: string): string {
  if (!p) return "";
  if (/^\d+$/.test(p)) return `port ${p}`;
  const sfp = p.match(/^sfp\+?(\d+)$/i), n = p.match(/^[a-z-]+[\d/]*\/(\d+)$/i);
  return sfp ? `port fibre ${sfp[1]} (${p})` : n ? `port ${n[1]} (${p})` : `port ${p}`;
}

/** L'équipement d'abord, le switch ensuite : comme on le dit devant la baie. */
function bouts(l: Liaison, genre: Map<string, Genre>) {
  const direct = { a: l.a, pa: l.portA, b: l.b, pb: l.portB }, inverse = { a: l.b, pa: l.portB, b: l.a, pb: l.portA };
  return A_FACADE.has(genre.get(l.a) ?? "autre") && !A_FACADE.has(genre.get(l.b) ?? "autre") ? inverse : direct;
}
/** « CAM-1 est branché sur SW-PARKING, port 5, en cuivre. » */
export function cableEnClair(l: Liaison, genre: Map<string, Genre>): string {
  const c = bouts(l, genre), pa = A_FACADE.has(genre.get(c.a) ?? "autre") ? portEnClair(c.pa) : "", pb = portEnClair(c.pb), verbe = genre.get(c.a) === "camera" ? "est branchée" : "est branché";
  const par = l.media === "fibre" ? "en fibre" : !l.media || l.media === "cuivre" ? "en cuivre" : `en ${CABLES[l.media ?? "cuivre"]!.toLowerCase()}`;
  return `${c.a}${pa ? `, ${pa},` : ""} ${verbe} sur ${c.b}, ${pb || "port non indiqué"}, ${par}.`;
}

/** Dans l'ordre de la façade : les ports cuivre par numéro, puis les cages fibre. */
const ordrePort = (p = "") => `${/^(sfp|te|xg)/i.test(p) ? 1 : 0} ${p.match(/(\d+)$/)?.[1] ?? p}`;

const TITRES_EQ = ["Type", "Nom", "Adresse IP", "Modèle", "Site", "Bâtiment", "Latitude, Longitude", "Orientation", "Adresse MAC", "N° de série", "Géré par le client"];
const TITRES_CABLES = ["Équipement", "Branché sur (switch)", "Port du switch", "Port de départ (entre deux switchs seulement)", "Type de câble", "VLAN", "En clair (écrit par l'outil)"];
const TYPES = (Object.keys(GENRES) as Genre[]).filter((g) => g !== "autre").map((g) => GENRES[g].libelle.split(" / ")[0]);

function tableaux(inv: Inventaire, pos?: Positions | null): [OngletXlsx, OngletXlsx] {
  const genre = new Map(inv.equipements.map((e) => [e.nom, e.genre]));
  const points = new Map(placer(inv, pos).filter((p) => p.eq).map((p) => [p.eq!.nom, p]));
  const kv = (e: Equipement, cle: string) => e.kv.find(([k]) => k === cle)?.[1] ?? "";
  const type = (e: Equipement) => GENRES[e.genre].libelle.split(" / ")[0];
  const cables = inv.liaisons.map((l) => ({ l, c: bouts(l, genre) })).filter(({ c }) => genre.has(c.a) && genre.has(c.b))
    .sort((x, y) => x.c.b.localeCompare(y.c.b, "fr", { numeric: true }) || ordrePort(x.c.pb).localeCompare(ordrePort(y.c.pb), "fr", { numeric: true }));
  return [
    { nom: "Équipements", tableau: true, largeurs: [18, 26, 17, 26, 20, 22, 25, 13, 20, 20, 14], listes: { 0: TYPES, 10: ["Oui"] }, lignes: [TITRES_EQ, ...inv.equipements.map((e) => {
      const p = points.get(e.nom);
      return [type(e), e.nom, e.ip ?? "", e.infos[0] ?? "", e.site ?? "", e.point ?? "", p ? `${p.lat}, ${p.lon}` : "", p?.cap === undefined ? "" : String(p.cap), kv(e, "mac"), kv(e, "serie"), chezLeClient(e) ? "Oui" : ""];
    })] },
    { nom: "Câbles", tableau: true, largeurs: [26, 26, 14, 24, 17, 12, 82], listes: { 4: Object.values(CABLES) }, grises: [6],
      lignes: [TITRES_CABLES, ...cables.map(({ l, c }) => [c.a, c.b, c.pb ?? "", c.pa ?? "", CABLES[l.media ?? "cuivre"]!, l.vlans ?? "", cableEnClair(l, genre)])] },
  ];
}

const EXEMPLE = `site Site exemple
switch SW-COEUR | 10.0.0.2 | Cisco 9300 | point=Bâtiment A
switch SW-PARKING | 10.0.0.3 | Aruba 2930F | point=Parking
switch SW-CLIENT | gestion=client | point=Accueil
camera CAM-PARKING-1 | 10.0.30.11 | Axis P1448 | point=Parking
camera CAM-PARKING-2 | 10.0.30.12 | Axis P1448 | point=Parking
SW-PARKING:SFP1 -> SW-COEUR:SFP2 | fibre
camera CAM-ACCUEIL | 10.0.30.13 | point=Accueil
poste PC-ACCUEIL | 10.0.40.5 | point=Accueil
CAM-ACCUEIL -> SW-CLIENT:12 | rj45
PC-ACCUEIL -> SW-CLIENT:14 | rj45
CAM-PARKING-1 -> SW-PARKING:5 | rj45 | vlan=30
CAM-PARKING-2 -> SW-PARKING:6 | rj45 | vlan=30`;

const MODE_EMPLOI = ["Comment remplir ce fichier",
  "1. Onglet « Équipements » : une ligne par caméra, switch, serveur… Le Type et le Nom suffisent, le reste est facultatif.",
  "2. Onglet « Câbles » : une ligne par câble. À gauche l'équipement, à droite le switch sur lequel il est branché, puis le numéro du port du switch.",
  "    Caméra, poste, serveur, enregistreur : un seul port à écrire, celui du switch où arrive le câble.",
  "    Switch géré par le client : mettez « Oui » dans la dernière colonne de « Équipements » et laissez son IP vide. Il est dessiné quand même, avec ses câbles.",
  "3. Les noms doivent être écrits pareil dans les deux onglets.",
  "4. Port du switch : le numéro écrit sur la façade (5), le nom du port (Gi1/0/5), ou SFP1 pour la première cage fibre.",
  "5. Un câble entre deux switchs s'écrit pareil : le switch du bâtiment à gauche, le cœur de réseau à droite. C'est le seul cas où l'on remplit « Port de départ ».",
  "6. Latitude, Longitude : dans Google Maps, clic droit sur le lieu, puis cliquez sur les coordonnées pour les copier. Exemple : 48.8566, 2.3522",
  "7. Dans l'outil : Importer › Tableau Excel ou CSV. La carte, les câbles et la 3D se dessinent.",
  "L'onglet « Exemple » montre des câbles déjà remplis. Il n'est jamais importé, celui-ci non plus.",
  "À garder en local : ce fichier décrit le réseau et l'emplacement des caméras."];

/** Le classeur de la carte affichée ; sur une carte vide, le modèle à remplir. */
export function classeurExcel(inv: Inventaire, pos?: Positions | null): OngletXlsx[] {
  const [, exemple] = tableaux(analyser(EXEMPLE));
  return [...tableaux(inv, pos), { ...exemple, nom: ONGLETS_AIDE[1]!, listes: undefined }, { nom: ONGLETS_AIDE[0]!, largeurs: [110], lignes: MODE_EMPLOI.map((l) => [l]) }];
}
