import { test } from "node:test";
import assert from "node:assert/strict";
import { analyser } from "../src/saisie.ts";
import { lireGenetec } from "../src/genetecLecture.ts";
import { camerasCsv, conseilPanne, dateGenetec, listerCameras, portsEnDirect, regrouperPannes } from "../src/cameras.ts";
import { mesurer, type EtatRelais } from "../src/trafic.ts";

const inv = analyser([
  "switch SW-1 | ip 10.0.0.1",
  "switch SW-2 | ip 10.0.0.2",
  "câble SW-1 port 24 vers SW-2 port 24",
  "camera CAM-1 | ip 10.0.1.1 | branchée sur SW-1 port 1",
  "camera CAM-2 | ip 10.0.1.2 | branchée sur SW-1 port 2",
  "camera CAM-3 | ip 10.0.1.3 | branchée sur SW-2 port 3",
  "camera CAM-4 | ip 10.0.1.4 | branchée sur SW-2 port 4",
  "camera CAM-5 | ip 10.0.1.5 | branchée sur SW-2 port 5",
].join("\n"));
const entete = ["Nom de l'unité", "Adresse IP", "Archiveur", "État"];
const lignes = (etats: string[], arch = ["A1", "A1", "A2", "A2"]) => [entete, ...etats.map((e, i) => [`CAM-${i + 1}`, `10.0.1.${i + 1}`, arch[i], e])];
const JEUDI = "2026-12-24T14:30:00.000Z";
const export1 = lireGenetec([[...lignes(["Hors ligne", "Hors ligne", "Hors ligne", "En ligne"]), ["CAM-PERDUE", "10.0.9.9", "A2", "En ligne"]]], "a.csv", null, JEUDI).genetec;

test("Caméras : réseau et Genetec sur une ligne, l'état porte la date de l'export", () => {
  const l = listerCameras(inv, export1), par = new Map(l.map((x) => [x.nom, x]));
  assert.equal(l.length, 6);
  assert.deepEqual([par.get("CAM-3")!.switch, par.get("CAM-3")!.port, par.get("CAM-3")!.etat, par.get("CAM-3")!.date], ["SW-2", "3", "hors ligne", JEUDI]);
  assert.equal(par.get("CAM-PERDUE")!.carte, null);        // dans Genetec, pas sur le réseau
  assert.equal(par.get("CAM-5")!.genetec, false);           // sur le réseau, pas dans Genetec
  assert.equal(par.get("CAM-5")!.date, "");
  assert.match(dateGenetec(export1), /^le 24\/12\/2026 à \d\d:30$/);
});

test("Caméras : un nouvel export sans colonne État ne garde pas l'ancien état sous une date fausse", () => {
  const g = lireGenetec([lignes(["", "", "", ""])], "b.csv", export1, "2026-12-27T08:00:00.000Z").genetec;
  assert.equal(listerCameras(inv, g).find((x) => x.nom === "CAM-1")!.etat, "inconnu");
});

test("Caméras : pannes regroupées par switch, puis par archiveur", () => {
  const p = regrouperPannes(listerCameras(inv, export1));
  assert.deepEqual(p.map((x) => [x.type, x.ou, x.hors.length, x.total]), [["switch", "SW-1", 2, 2], ["switch", "SW-2", 1, 2]]);
  assert.match(conseilPanne(p[0]), /d'abord le switch/);
  assert.match(conseilPanne(p[1]), /le port 3/);
  // Une caméra introuvable sur le réseau ne compte pas comme un 2e switch : l'archiveur n'est pas accusé.
  const h = lireGenetec([[entete, ["CAM-1", "10.0.1.1", "A3", "Hors ligne"], ["CAM-X", "10.0.9.9", "A3", "Hors ligne"]]], "d.csv", null, JEUDI).genetec;
  assert.deepEqual(regrouperPannes(listerCameras(inv, h)).map((x) => x.ou), ["SW-1"]);
  // Toutes les caméras d'un archiveur, sur deux switchs : c'est lui qu'on cite d'abord.
  const g = lireGenetec([lignes(["Hors ligne", "En ligne", "Hors ligne", "En ligne"], ["A1", "A2", "A1", "A2"])], "c.csv", null, JEUDI).genetec;
  const q = regrouperPannes(listerCameras(inv, g));
  assert.deepEqual([q[0].type, q[0].ou], ["archiveur", "A1"]);
});

test("Caméras : le direct vient des ports du relais, pas de Genetec", () => {
  const port = (nom: string, haut: boolean) => ({ index: 1, nom, descr: null, alias: null, haut, vitesse: 1000, entree: 0, sortie: 0 });
  const etat: EtatRelais = { outil: "relais-temps-reel", version: 1, site: "", intervalle: 10, date: JEUDI, tours: 2,
    switchs: [{ ip: "10.0.0.1", nom: "SW-1", joignable: true, erreur: "", date: JEUDI, ports: [port("1", true), port("2", false)] }] };
  assert.deepEqual([...portsEnDirect(inv, mesurer(inv, etat))], [["CAM-1", true], ["CAM-2", false]]);
});

test("Caméras : liste CSV pour Excel, sans formule", () => {
  const l = listerCameras(inv, export1);
  const csv = camerasCsv([{ ...l[0], modele: "=1+1", archiveur: "A;B" }]);
  assert.ok(csv.startsWith("\uFEFFNom;IP"));
  assert.ok(csv.includes(";'=1+1;") && csv.includes('"A;B"') && csv.includes("Hors ligne;24/12/2026 à"));
});
