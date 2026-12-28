import { test } from "node:test";
import assert from "node:assert/strict";
import { analyser } from "../src/saisie.ts";
import { lireCap, lireCoordonnee, lirePaire, lirePositions, modelePositions, placer, estTableauPositions, poserPoint, retirerPoint, PLACE_A_LA_MAIN } from "../src/positions.ts";

test("Positions : coordonnées en décimal (point ou virgule) et en degrés-minutes-secondes", () => {
  assert.equal(lireCoordonnee("48.8566"), 48.8566);
  assert.equal(lireCoordonnee("48,8566"), 48.8566);
  assert.equal(lireCoordonnee("-1,5"), -1.5);
  assert.ok(Math.abs(lireCoordonnee(`48°51'24"N`)! - 48.85667) < 1e-4);
  assert.ok(Math.abs(lireCoordonnee(`1° 30' W`)! + 1.5) < 1e-9);
  assert.equal(lireCoordonnee("abc"), null);
  assert.deepEqual(lirePaire("48.8566, 2.3522"), [48.8566, 2.3522]);
  assert.deepEqual(lirePaire("48,8566, 2,3522"), [48.8566, 2.3522]);
  assert.deepEqual(lirePaire("48,8566 ; 2,3522"), [48.8566, 2.3522]);
  const dms = lirePaire(`48°51'24"N 2°21'08"E`)!;
  assert.ok(Math.abs(dms[0] - 48.8567) < 1e-3 && Math.abs(dms[1] - 2.3522) < 1e-3);
});

test("Positions : Excel lu (en-tête décalé, colonnes inversées, colonne GPS unique), rapproché de la carte", () => {
  const rows = [
    ["Positions des caméras – site de Melun"],
    [],
    ["Caméra", "Adresse IP", "Longitude", "Latitude", "Zone"],
    ["CAM-1", "10.0.30.11", "2,6553", "48,5393", "Parking"],
    ["", "10.0.30.12", "48.5395", "2.6555", ""],        // latitude et longitude échangées : remises dans l'ordre
    ["CAM-3", "", "", "", ""],                         // sans coordonnées
  ];
  assert.ok(estTableauPositions(rows));
  assert.ok(!estTableauPositions([["Nom", "IP", "Modèle"]]));
  const r = lirePositions([rows], "positions.xlsx");
  assert.equal(r.positions.points.length, 2);
  assert.match(r.msg, /2 positions \(1 ligne sans coordonnées/);
  assert.deepEqual([r.positions.points[1].lat, r.positions.points[1].lon], [48.5395, 2.6555]);
  // Un 2e fichier : s'ajoute ; le même fichier réimporté : remplace.
  const gps = lirePositions([[["Nom", "GPS"], ["CAM-9", "48.6, 2.7"]]], "autre.csv", r.positions).positions;
  assert.equal(gps.points.length, 3);
  assert.equal(lirePositions([rows.slice(2, 4)], "positions.xlsx", gps).positions.points.length, 2);

  const inv = analyser("site Melun\nswitch SW-1 | ip 10.0.0.2 | 24 ports\ncamera CAM-1 | ip 10.0.30.11 | branchée sur SW-1 port 3\ncamera CAM-2 | ip 10.0.30.12 | branchée sur SW-1 port 4");
  const genetec = { sources: [], flux: [], unites: [{ nom: "CAM-2", ip: "10.0.30.12", mac: "", fabricant: "", modele: "", firmware: "", archiveur: "", etat: "Hors ligne", source: "g" }] };
  const p = placer(inv, r.positions, genetec);
  assert.equal(p[0].eq?.nom, "CAM-1");
  assert.equal(p[0].switch, "SW-1");
  assert.equal(p[0].port, "3");
  assert.equal(p[1].eq?.nom, "CAM-2");       // retrouvée par l'IP, sans nom dans l'Excel
  assert.equal(p[1].etat, "hors ligne");
  assert.throws(() => lirePositions([[["Nom", "IP"], ["A", "1.1.1.1"]]], "x.csv"), /aucune position/);
});

test("Positions : l'orientation d'une caméra est facultative, en degrés ou en points cardinaux", () => {
  assert.deepEqual(["135", "135°", "SO", "Sud-Est", "ouest", "360", "", "vers la porte", "400"].map(lireCap), [135, 135, 225, 135, 270, 0, undefined, undefined, undefined]);
  const { positions } = lirePositions([[["Nom", "GPS", "Orientation"], ["CAM-1", "48.85, 2.35", "NE"], ["CAM-2", "48.86, 2.36", ""]]], "gps.xlsx");
  assert.equal(positions.points[0].cap, 45);
  assert.ok(!("cap" in positions.points[1]));
  // Déplacée à la main, elle garde son orientation.
  assert.equal(poserPoint(analyser("camera CAM-1"), positions, "CAM-1", 48.9, 2.4).points.find((p) => p.nom === "CAM-1")!.cap, 45);
});

test("Positions : modèle CSV avec les caméras de la carte", () => {
  const csv = modelePositions(analyser("camera CAM-A | ip 10.0.30.5/24"));
  assert.match(csv, /^\uFEFFNom;IP;Latitude, Longitude;Emplacement;Orientation \(facultatif\)\r\nCAM-A;10\.0\.30\.5;;/);
  // Le modèle rempli se relit tel quel.
  const rempli = [["Nom", "IP", "Latitude, Longitude", "Emplacement"], ["CAM-A", "10.0.30.5", "48.85661, 2.35222", "Parking"]];
  assert.equal(lirePositions([rempli], "modele.csv").positions.points[0].lon, 2.35222);
});

test("Positions : latitude et longitude dans la même colonne, séparées par une virgule", () => {
  for (const tete of ["LATITUDE ET LONGITUDE", "Latitude, Longitude", "Lat/Long", "Coordonnées GPS"]) {
    for (const val of ["48.8566, 2.3522", "48,8566, 2,3522", "48.8566,2.3522", "(48.8566, 2.3522)"]) {
      const p = lirePositions([[["Nom", tete], ["CAM-1", val]]], "gps.xlsx").positions.points[0];
      assert.deepEqual([p.lat, p.lon], [48.8566, 2.3522], `${tete} / ${val}`);
    }
  }
});

test("Positions : poser, déplacer, retirer à la main", () => {
  const inv = analyser("switch SW-1 | ip 10.0.0.2\ncamera CAM-1 | ip 10.0.30.11 | branchée sur SW-1 port 3");
  const importees = lirePositions([[["IP", "Lat", "Lon"], ["10.0.30.11", "48.1", "2.1"]]], "gps.csv").positions;
  let p = poserPoint(inv, importees, "CAM-1", 48.2, 2.2);          // déplace : l'ancienne position (trouvée par l'IP) est remplacée
  assert.equal(p.points.length, 1);
  assert.deepEqual([p.points[0].lat, p.points[0].source], [48.2, PLACE_A_LA_MAIN]);
  assert.deepEqual(p.sources.map((s) => s.nom), [PLACE_A_LA_MAIN]);
  p = poserPoint(inv, p, "SW-1", 48.3, 2.3);
  assert.equal(placer(inv, p).find((x) => x.eq?.nom === "SW-1")?.lat, 48.3);
  p = retirerPoint(inv, p, "CAM-1");
  assert.deepEqual(p.points.map((x) => x.nom), ["SW-1"]);
});
