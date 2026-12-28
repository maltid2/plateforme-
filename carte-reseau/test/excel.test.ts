import test from "node:test";
import assert from "node:assert/strict";
import { analyser } from "../src/saisie.ts";
import { lireTableur, tableurVersTexte } from "../src/tableur.ts";
import { cableEnClair, classeurExcel, portEnClair } from "../src/excel.ts";
import { ecrireXlsx } from "../src/xlsx.ts";
import { ajouterCameras, brancher, fichesDesPositions, lireLiens, rapprocher } from "../src/rapprochement.ts";
import { estimer, lirePositions, ouSont, placer } from "../src/positions.ts";
import { zonesAutour } from "../src/tuiles.ts";

const cables = (lignes: string[][]) => {
  const inv = analyser(tableurVersTexte(lignes).texte);
  assert.deepEqual(inv.alertes.filter((a) => a.niveau === "erreur"), []);
  return inv.liaisons.map((l) => `${l.a}${l.portA ? `:${l.portA}` : ""} > ${l.b}${l.portB ? `:${l.portB}` : ""}${l.media === "fibre" ? " fibre" : ""}`);
};

test("Excel : les câbles sont compris, quelle que soit la présentation du tableau", () => {
  const cas: [string, string[][], string[]][] = [
    ["Nom caméra / Nom du switch / N° de port", [["Nom caméra", "Nom du switch", "N° de port"], ["ILM-CAM-1", "SW-PARKING", "5"]], ["ILM-CAM-1 > SW-PARKING:5"]],
    ["Caméra / Switch / Port switch", [["Caméra", "Switch", "Port switch"], ["ILM-CAM-1", "SW-PARKING", "Gi1/0/5"]], ["ILM-CAM-1 > SW-PARKING:Gi1/0/5"]],
    ["Switch / Port dans une case", [["Nom", "Switch / Port"], ["CAM-1", "SW-PARKING / 5"], ["CAM-2", "SW-PARKING P6"], ["CAM-3", "SW-PARKING 7"]], ["CAM-1 > SW-PARKING:5", "CAM-2 > SW-PARKING:6", "CAM-3 > SW-PARKING:7"]],
    ["Tenant / Aboutissant", [["N° câble", "Tenant", "Port tenant", "Aboutissant", "Port aboutissant", "Type"], ["C001", "SW-A", "24", "SW-B", "1", "FO"], ["C002", "CAM-1", "", "SW-B", "5", "Cat6"]], ["SW-A:24 > SW-B:1 fibre", "CAM-1 > SW-B:5"]],
    ["Équipement départ / arrivée", [["Équipement départ", "Port départ", "Équipement arrivée", "Port arrivée"], ["CAM-1", "", "SW-B", "3"]], ["CAM-1 > SW-B:3"]],
    ["Source / Destination", [["Source", "Port source", "Destination", "Port destination", "Support"], ["SW-A", "49", "SW-B", "49", "Fibre OM4"]], ["SW-A:49 > SW-B:49 fibre"]],
    ["Tableau de brassage, switch écrit une fois", [["Switch", "Port", "Équipement raccordé"], ["SW-PARKING", "1", "CAM-1"], ["", "2", "CAM-2"]], ["CAM-1 > SW-PARKING:1", "CAM-2 > SW-PARKING:2"]],
    ["De / Vers", [["De", "Vers"], ["CAM-1", "SW-B port 5"]], ["CAM-1 > SW-B:5"]],
    ["Extrémité 1 / 2", [["Extrémité 1", "Port 1", "Extrémité 2", "Port 2"], ["SW-A", "24", "SW-B", "1"]], ["SW-A:24 > SW-B:1"]],
    ["Titre au-dessus, en majuscules", [["LISTE DES CAMERAS"], [], ["CAMERA", "SWITCH DE RATTACHEMENT", "N°PORT"], ["ILM-P1", "SW-1", "5"]], ["ILM-P1 > SW-1:5"]],
  ];
  for (const [nom, t, attendu] of cas) assert.deepEqual(cables(t), attendu, nom);
  assert.equal(analyser(tableurVersTexte([["Caméra", "Switch", "Port"], ["ILM-P1", "SW-1", "5"]]).texte).equipements.find((e) => e.nom === "ILM-P1")!.genre, "camera");
});

const RESEAU = `site Nord
switch SW-A | 10.0.0.2
switch SW-B | 10.0.0.3 | point=Parking
camera CAM-1 | 10.0.30.11 | Axis P1448 | mac=AC:CC:8E:00:00:01 | serie=S1 | point=Parking
SW-B:SFP1 -> SW-A:SFP2 | fibre
CAM-1 -> SW-B:Gi1/0/5 | rj45 | vlan=30`;

test("Excel de l'outil : phrases en clair, et relecture sans perte", async () => {
  const inv = analyser(RESEAU), genre = new Map(inv.equipements.map((e) => [e.nom, e.genre]));
  assert.equal(portEnClair("5"), "port 5");
  assert.equal(portEnClair("SFP2"), "port fibre 2 (SFP2)");
  assert.deepEqual(inv.liaisons.map((l) => cableEnClair(l, genre)), [
    "SW-B, port fibre 1 (SFP1), est branché sur SW-A, port fibre 2 (SFP2), en fibre.",
    "CAM-1 est branchée sur SW-B, port 5 (Gi1/0/5), en cuivre."]);
  const pos = lirePositions([[["Nom", "Latitude, Longitude"], ["CAM-1", "48.7797, 2.4555"]]], "p.csv").positions;
  const o = ecrireXlsx(classeurExcel(inv, pos));
  const feuilles = await lireTableur("x.xlsx", o.buffer);
  assert.deepEqual(feuilles.map((f) => f.nom), ["Équipements", "Câbles"]);   // ni l'exemple ni le mode d'emploi
  const r = tableurVersTexte(feuilles), relu = analyser(r.texte);
  assert.doesNotMatch(r.texte, /48\.7797/);   // les coordonnées ne vont jamais dans le texte
  assert.deepEqual(relu.alertes.filter((a) => a.niveau === "erreur"), []);
  const vue = (i: typeof inv) => [i.equipements.map((e) => `${e.genre} ${e.nom} ${e.ip} ${e.site} ${e.point ?? ""} ${e.infos} ${e.kv.map((k) => k.join("=")).sort()}`).sort(), i.liaisons.map((l) => `${l.a}:${l.portA ?? ""}>${l.b}:${l.portB ?? ""} ${l.media} ${l.vlans ?? ""}`).sort()];
  assert.deepEqual(vue(relu), vue(inv));
  assert.equal(lirePositions(feuilles.map((f) => f.lignes), "x").positions.points[0].lat, 48.7797);
});

test("Switch du client : pas d'IP, pas de relevé, rien n'est réclamé", async () => {
  const { analyserSecurite } = await import("../src/securite.ts");
  const { chezLeClient } = await import("../src/saisie.ts");
  const t = tableurVersTexte([["Type", "Nom", "Adresse IP", "Géré par le client"], ["Switch", "SW-CLIENT", "", "Oui"], ["Switch", "SW-NOUS", "10.0.0.2", ""], ["Caméra", "CAM-1", "10.0.30.1", ""]]).texte + "\nCAM-1 -> SW-CLIENT:5\nSW-CLIENT -> SW-NOUS:1";
  const inv = analyser(t);
  assert.deepEqual(inv.alertes, []);
  assert.deepEqual(inv.equipements.filter(chezLeClient).map((e) => e.nom), ["SW-CLIENT"]);
  assert.ok(!analyserSecurite(inv).mesures.some((m) => m.elements.some((x) => x.cible === "SW-CLIENT")));
  const relu = analyser(tableurVersTexte(await lireTableur("x.xlsx", ecrireXlsx(classeurExcel(inv)).buffer)).texte);
  assert.deepEqual(relu.equipements.filter(chezLeClient).map((e) => e.nom), ["SW-CLIENT"]);
  assert.equal(relu.liaisons.length, 2);
});

test("Excel de l'outil : rien n'est jamais une formule", () => {
  const texte = new TextDecoder().decode(ecrireXlsx(classeurExcel(analyser('site S\ncamera "=1+1&<x>"'))));
  assert.doesNotMatch(texte, /<f>/);
  assert.match(texte, /=1\+1&amp;&lt;x&gt;/);
});

test("Excel des caméras : câbles ajoutés à la carte, le relevé l'emporte", () => {
  const liens = lireLiens([[["Caméra", "Switch", "Port"], ["CAM-1", "SW-A", "9"], ["CAM-2", "SW-B", "5"], ["CAM-3", "SW-B", "6"], ["CAM-4", "SW-C", "1"]]], "x.xlsx");
  assert.equal(liens.length, 4);
  const r = brancher(RESEAU, liens), inv = analyser(r.texte);
  assert.deepEqual(inv.alertes.filter((a) => a.niveau === "erreur"), []);
  assert.equal(inv.liaisons.filter((l) => l.a === "CAM-1").length, 1);   // déjà branchée d'après le relevé
  assert.deepEqual(r.occupes, ["SW-B port 5"]);
  assert.deepEqual(r.ajoutes, ["CAM-3", "CAM-4", "SW-C"]);
  assert.equal(inv.equipements.find((e) => e.nom === "SW-C")!.genre, "switch");
  assert.equal(brancher(r.texte, liens).texte, r.texte);   // réappliqué : rien ne bouge
});

test("Excel « nom + position » : les caméras existent aussi sur le plan et en 3D", () => {
  const { positions } = lirePositions([[["Nom", "Latitude, Longitude"], ["ILM-CAM-1", "48.78, 2.45"], ["Bâtiment A", "48.78, 2.45"], ["SW-1", "48.78, 2.45"]]], "p.xlsx");
  const fiches = fichesDesPositions(positions);
  assert.deepEqual(fiches.map((f) => f.nom), ["ILM-CAM-1"]);
  const r = rapprocher("", ajouterCameras(null, fiches, "p.xlsx").fiches);
  assert.equal(analyser(r.texte).equipements[0].genre, "camera");
});

test("Carte : un switch sans position se place près de ses caméras ; zones de carte nette", () => {
  const inv = analyser(RESEAU);
  const { positions } = lirePositions([[["Nom", "Latitude, Longitude"], ["CAM-1", "48.7797, 2.4555"]]], "p.xlsx");
  const sw = ouSont(estimer(inv, placer(inv, positions))).get("SW-B")!;
  assert.ok(Math.abs(sw.lat - 48.7797) < 0.001);
  const z = zonesAutour([{ lat: 48.7797, lon: 2.4555 }]);
  assert.ok(z.length >= 1 && z.length <= 9 && z.every((t) => /^\d+\/\d+$/.test(t)));
});
