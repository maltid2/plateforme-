import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyser } from "../src/saisie.ts";
import { lireGenetec, lignesCsv } from "../src/genetecLecture.ts";
import { comparerGenetec, etatDe, nomLogiciel } from "../src/genetec.ts";
import { camerasCsv, libelleFlux, listerCameras } from "../src/cameras.ts";
import { contientMotsDePasse } from "../src/milestone.ts";
import { estExportGenetec } from "../src/rapprochement.ts";
import { lirePositions } from "../src/positions.ts";

// Exemple fabriqué avec les colonnes officielles de Get-VmsCameraReport (MilestonePSTools).
const rapport = lignesCsv(readFileSync(new URL("./fixtures/milestone-rapport-exemple.csv", import.meta.url), "utf8"));
const inv = analyser(`site Site
switch SW-1 | ip 10.0.0.1 | 24 ports
camera CAM-A | ip 10.20.2.1 | mac=e4:30:22:01:02:01 | branchée sur SW-1 port 1
camera CAM-B | ip 10.20.2.2 | branchée sur SW-1 port 2
camera CAM-C | ip 10.20.2.3 | branchée sur SW-1 port 3
camera Q | ip 10.20.9.1 | branchée sur SW-1 port 4
`);
const lu = () => lireGenetec([rapport], "milestone.csv", null, "2026-12-27T08:00:00.000Z").genetec;

test("Milestone : états, dont « Not Responding » et les caméras désactivées", () => {
  assert.equal(etatDe("Responding"), "en ligne");
  assert.equal(etatDe("Not Responding"), "hors ligne");
  assert.equal(etatDe("Server Not Responding"), "hors ligne");
  for (const t of ["Disabled", "Désactivée", "Inactif", "Inactive"]) assert.equal(etatDe(t), "autre", t);
  assert.equal(etatDe("Active"), "en ligne");
});

test("Milestone : rapport des caméras rapproché du réseau", () => {
  assert.ok(estExportGenetec([rapport]));
  const g = lu(), l = new Map(listerCameras(inv, g).map((x) => [x.nom, x]));
  assert.equal(nomLogiciel(g), "Milestone");
  const a = l.get("CAM-A")!;
  assert.deepEqual([a.etat, a.archiveur, a.modele, a.firmware, a.port], ["en ligne", "RS-01", "AXIS P3245-V", "10.12.182", "1"]);
  assert.equal(l.get("CAM-B")!.etat, "hors ligne");
  // Une caméra à deux voies : un seul appareil, hors ligne si une voie l'est.
  assert.equal(g.unites.find((u) => u.ip === "10.20.9.1")!.etat, "Hors ligne (1 voie sur 2)");
  assert.equal(l.get("Q")!.etat, "hors ligne");
  assert.equal(l.get("Réserve")!.etat, "autre");
  assert.equal(l.get("Réserve")!.carte, null);
});

test("Milestone : flux, un flux vu et enregistré compté une fois, réglages si la mesure manque", () => {
  const g = lu(), c = comparerGenetec(inv, g), l = new Map(listerCameras(inv, g).map((x) => [x.nom, x]));
  assert.deepEqual(l.get("CAM-A")!.flux.map(libelleFlux), ["Direct · 640x360 · 10 i/s · H264 · 0,5 Mb/s", "Enregistrement · 1920x1080 · 25 i/s · H264 · 4,3 Mb/s"]);
  assert.equal(c.debitParCamera.get("CAM-C"), Math.round(3 * 1048.576));
  assert.deepEqual(l.get("CAM-C")!.flux.map((f) => f.flux), ["Direct + enregistrement"]);
  assert.deepEqual(l.get("CAM-B")!.flux.map(libelleFlux), ["Direct + enregistrement · 1280x720 · 12 i/s · H.265"]);
  assert.equal(l.get("Q")!.flux.length, 4);
  assert.match(camerasCsv([...l.values()]), /Enregistrement · 1920x1080/);
  // Un export plus récent, sous un autre nom de fichier : les débits ne s'additionnent pas.
  const g2 = lireGenetec([rapport], "milestone-2.csv", g).genetec;
  assert.deepEqual([...comparerGenetec(inv, g2).debitParCamera], [...c.debitParCamera]);
});

test("Milestone : identifiants jamais lus, et signalés", () => {
  assert.equal(contientMotsDePasse([rapport]), false);   // « NotIncluded »
  const t = [["DeviceType", "Name", "Address", "Channel", "UserName", "Password", "RecordingServer", "HardwareName", "Coordinates"],
    ["Camera", "CAM-A", "http://10.20.2.1/", "0", "admin-secret", "Mdp-secret!", "RS-01", "AXIS", "48.8566, 2.3522"], ["Microphone", "Micro", "http://10.20.2.1/", "0", "x", "y", "RS-01", "AXIS", ""]];
  assert.equal(contientMotsDePasse([t]), true);
  const g = lireGenetec([t], "materiel.csv").genetec;
  assert.deepEqual(g.unites.map((u) => [u.nom, u.ip, u.archiveur]), [["CAM-A", "10.20.2.1", "RS-01"]]);
  assert.doesNotMatch(JSON.stringify(g), /secret/);
});

test("Milestone : coordonnées GPS lues, classeur Excel détaillé expliqué", () => {
  assert.deepEqual(lirePositions([rapport], "m.csv").positions.points.map((p) => [p.nom, p.lat, p.lon]), [["Entrée parking", 48.8566, 2.3522]]);
  assert.throws(() => lireGenetec([[["RecordingServer", "Hardware", "Camera", "Channel", "Name"], ["RS", "H", "C", "0", "Video 1"]]], "x.xlsx"), /rapport des caméras en \.csv/);
});

test("Configuration multi-flux par IP seule, en-têtes français (« Images/s », « Codec »)", () => {
  const g = lireGenetec([lignesCsv("Adresse IP,Flux,Résolution,Images/s,Débit (kbps),Codec\n10.20.2.1,Flux 1,1920x1080,25,4096,H.264\n10.20.2.1,Flux 2,640x360,10,512,H.264")], "config.csv").genetec;
  assert.equal(nomLogiciel(g), "Genetec");
  const a = listerCameras(inv, g).find((x) => x.nom === "CAM-A")!;
  assert.deepEqual(a.flux.map(libelleFlux), ["Flux 1 · 1920x1080 · 25 i/s · H.264 · 4,1 Mb/s", "Flux 2 · 640x360 · 10 i/s · H.264 · 0,5 Mb/s"]);
});
