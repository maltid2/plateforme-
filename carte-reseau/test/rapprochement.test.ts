import { test } from "node:test";
import assert from "node:assert/strict";
import { analyser } from "../src/saisie.ts";
import { ajouterCameras, lireCameras, rapprocher, resume } from "../src/rapprochement.ts";

const RELEVE = `site Usine
switch SW-1 | ip 10.0.0.1
camera axis-accc8e010001 | ip 10.20.1.1 | modèle Axis | mac=ac:cc:8e:01:00:01 | sur SW-1:1 | vlan=20
camera CAM-0003 | mac=e8:27:25:01:00:03 | sur SW-1:3 | vlan=20
camera CAM-A x2 | 10.20.9.1 | sur SW-1:10
`;

const EXCEL = [[["N°", "Nom caméra", "Adresse IP", "Adresse MAC", "Modèle", "Latitude, Longitude"],
  ["1", "Parking Entrée", "10.20.1.1", "", "P3265-LVE", "48.85, 2.35"],
  ["2", "QUAI-02", "10.20.1.3", "E8-27-25-01-00-03", "", ""],
  ["3", "CAM-ABSENTE", "10.20.1.99", "", "", ""]]];

test("caméras lues dans un Excel du client (nom, IP, MAC, modèle)", () => {
  const f = lireCameras(EXCEL, "cameras.xlsx");
  assert.deepEqual(f.map((x) => [x.nom, x.ip, x.mac]), [["Parking Entrée", "10.20.1.1", ""], ["QUAI-02", "10.20.1.3", "e82725010003"], ["CAM-ABSENTE", "10.20.1.99", ""]]);
  assert.equal(f[0].modele, "P3265-LVE");
  const c = ajouterCameras(ajouterCameras(undefined, f, "cameras.xlsx"), f.slice(0, 1), "cameras.xlsx");
  assert.equal(c.fiches.length, 1, "réimporter le même fichier remplace");
});

test("le relevé prend les noms de l'Excel (MAC puis IP), les câbles suivent", () => {
  const r = rapprocher(RELEVE, lireCameras(EXCEL, "cameras.xlsx"));
  assert.deepEqual(r.renommees, [["axis-accc8e010001", "Parking-Entrée"], ["CAM-0003", "QUAI-02"]]);
  const inv = analyser(r.texte);
  assert.equal(inv.alertes.filter((a) => a.niveau === "erreur").length, 0);
  const q = inv.equipements.find((e) => e.nom === "QUAI-02")!;
  assert.equal(q.ip, "10.20.1.3", "IP ajoutée d'après l'Excel");
  assert.ok(inv.liaisons.some((l) => (l.a === "QUAI-02" || l.b === "QUAI-02")), "son câble vers SW-1 suit");
  assert.match(r.texte, /camera Parking-Entrée \| ip 10.20.1.1 \| modèle Axis/);
  assert.deepEqual(r.absentes.map((f) => f.nom), ["CAM-ABSENTE"]);
  const abs = inv.equipements.find((e) => e.nom === "CAM-ABSENTE")!;
  assert.equal(abs.site, "Usine", "ajoutée au site, sans câble");
  assert.equal(abs.ip, "10.20.1.99");
  assert.match(resume(r), /2 équipements renommés.*1 caméra de l'inventaire ajoutée sans câble/);
});

test("deux fois de suite : rien ne change la 2e fois", () => {
  const f = lireCameras(EXCEL, "cameras.xlsx");
  const r1 = rapprocher(RELEVE, f), r2 = rapprocher(r1.texte, f);
  assert.equal(r2.texte, r1.texte);
  assert.equal(r2.renommees.length, 0);
});

test("Excel seul dans une topologie vide : les caméras arrivent sur la carte", () => {
  const r = rapprocher("", lireCameras(EXCEL, "cameras.xlsx"), "Mon site");
  const inv = analyser(r.texte);
  assert.deepEqual(inv.equipements.map((e) => [e.nom, e.site, e.ip]), [["Parking-Entrée", "Mon site", "10.20.1.1"], ["QUAI-02", "Mon site", "10.20.1.3"], ["CAM-ABSENTE", "Mon site", "10.20.1.99"]]);
  assert.equal(inv.alertes.filter((a) => a.niveau === "erreur").length, 0);
  // Puis le relevé arrive (texte remplacé) : l'inventaire est réappliqué.
  const r2 = rapprocher(RELEVE, lireCameras(EXCEL, "cameras.xlsx"), "Mon site");
  assert.deepEqual(r2.renommees.length, 2);
});

test("un switch de l'Excel ne renomme pas le switch du relevé et n'est pas ajouté comme caméra", () => {
  const f = lireCameras([[["Nom", "IP"], ["SW Principal", "10.0.0.1"], ["SW-2", "10.0.0.2"]]], "x.csv");
  const r = rapprocher(RELEVE, f);
  assert.equal(r.renommees.length, 0);
  assert.equal(r.absentes.length, 0);
  assert.equal(r.texte, RELEVE);
});
