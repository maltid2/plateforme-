import { test } from "node:test";
import assert from "node:assert/strict";
import { analyser, type Equipement } from "../src/saisie.ts";
import { coupureCsv, simulerCoupure } from "../src/coupure.ts";
import { archiveursDeLaCarte } from "../src/flux.ts";
import { comparerGenetec } from "../src/genetec.ts";

const noms = (l: Equipement[]) => l.map((e) => e.nom);
const BASE = `site Essai
parefeu FW | 10.0.0.1
switch COEUR | 10.0.0.2
switch SW-A | 10.0.0.3
switch SW-B | 10.0.0.4
serveur SRV | 10.0.0.10
camera CAM-1 | 10.0.1.1
camera CAM-2 | 10.0.1.2
camera CAM-3 | 10.0.1.3
poste PC-1 | 10.0.2.1
FW:1 -> COEUR:24
SRV -> COEUR:1
COEUR:2 -> SW-A:24
SW-A:23 -> SW-B:24
CAM-1 -> SW-A:1
CAM-2 -> SW-B:1
CAM-3 -> COEUR:3
PC-1 -> SW-B:2
`;
const carte = (plus = "") => { const i = analyser(BASE + plus); assert.deepEqual(i.alertes.filter((a) => /inconnu|n'existe/.test(a.msg)), []); return i; };

test("débrancher un switch : ses caméras, et tout ce qui est derrière lui", () => {
  const c = simulerCoupure(carte(), { eq: "SW-A" });
  assert.deepEqual([noms(c.cameras), noms(c.autres), c.sortie, c.secours], [["CAM-1", "CAM-2"], ["PC-1", "SW-B"], null, false]);
  assert.ok(c.remarques.some((r) => /PoE/.test(r)));
  assert.match(coupureCsv(c, (g) => g), /CAM-2;camera;10\.0\.1\.2;Essai;;Caméra plus enregistrée/);
});

test("débrancher un câble ne coupe que ce qui est derrière ; un 2e câble ou un autre chemin prend le relais", () => {
  const i = carte(), l = i.liaisons.find((x) => x.a === "SW-A" && x.b === "SW-B")!;
  assert.deepEqual([noms(simulerCoupure(i, { lien: l }).cameras), noms(simulerCoupure(i, { lien: l }).autres)], [["CAM-2"], ["PC-1", "SW-B"]]);
  const double = carte("SW-A:22 -> SW-B:23\n"), c = simulerCoupure(double, { lien: double.liaisons.find((x) => x.a === "SW-A" && x.b === "SW-B")! });
  assert.deepEqual([c.cameras.length, c.autres.length, c.secours], [0, 0, true]);
  const boucle = carte("SW-B:23 -> COEUR:4\n"), b = simulerCoupure(boucle, { eq: "SW-A" });
  assert.deepEqual([noms(b.cameras), b.autres.length], [["CAM-1"], 0]);
  const cam = simulerCoupure(i, { lien: i.liaisons.find((x) => x.a === "CAM-1")! });
  assert.deepEqual([noms(cam.cameras), cam.autres.length, cam.secours], [["CAM-1"], 0, false]);
});

test("débrancher le cœur, le serveur, le pare-feu", () => {
  const i = carte(), coeur = simulerCoupure(i, { eq: "COEUR" });
  assert.deepEqual(noms(coeur.cameras), ["CAM-1", "CAM-2", "CAM-3"]);
  assert.ok(noms(coeur.autres).includes("SRV"));
  assert.deepEqual([noms(simulerCoupure(i, { eq: "SRV" }).cameras).length, simulerCoupure(i, { eq: "SRV" }).autres.length], [3, 0]);
  const fw = simulerCoupure(i, { eq: "FW" });
  assert.deepEqual([fw.cameras.length, fw.autres.length, fw.sortie], [0, 0, "FW"]);
  assert.equal(simulerCoupure(i, { eq: "CAM-1" }).cameras.length, 0);
});

test("deux serveurs : sans export on dit « à vérifier », avec l'export on sait", () => {
  const i = carte("serveur SRV-2 | 10.0.0.11\nSRV-2 -> SW-A:5\n"), c = simulerCoupure(i, { eq: "SRV-2" });
  assert.deepEqual([c.cameras.length, c.douteuses.length], [0, 3]);
  assert.ok(c.remarques.some((r) => /Importez l'export/.test(r)));
  const d = simulerCoupure(i, { eq: "SRV-2" }, new Map([["CAM-1", "SRV-2"], ["CAM-2", "SRV"], ["CAM-3", "SRV"]]));
  assert.deepEqual([noms(d.cameras), d.douteuses.length], [["CAM-1"], 0]);
  assert.equal(archiveursDeLaCarte(i, comparerGenetec(i, null)).size, 0);
});

test("équipement sans câble : on le dit au lieu de rassurer ; pas de serveur : le réseau sert de repère", () => {
  assert.ok(simulerCoupure(carte("switch SEUL | 10.0.0.9\n"), { eq: "SEUL" }).remarques.some((r) => /Aucun câble déclaré/.test(r)));
  const sans = analyser(BASE.replace(/^.*SRV.*\n/gm, "").replace(/^.*FW.*\n/gm, ""));
  assert.deepEqual(noms(simulerCoupure(sans, { eq: "SW-B" }).cameras), ["CAM-2"]);
});
