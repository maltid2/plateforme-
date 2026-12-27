import { test } from "node:test";
import assert from "node:assert/strict";
import { analyser } from "../src/saisie.ts";
import { lireGenetec, lignesCsv } from "../src/genetecLecture.ts";
import { camerasCsv, listerCameras } from "../src/cameras.ts";
import { libelleConstat, regrouperConstats } from "../src/controles.ts";
import { analyserSecurite } from "../src/securite.ts";

type Cas = Record<string, string>;
const SAINE: Cas = { Enabled: "True", State: "Responding", IsRecording: "True", RecordingEnabled: "True", ErrorNotLicensed: "False", ErrorWritingGOP: "False", ErrorNoConnection: "False", IsInOverflow: "False", IsInDbRepair: "False",
  Model: "AXIS P3245", RecorderName: "RS-01", RecordingStorageName: "Disque 1", RecordedStream: "Video 1", ConfiguredRecordedFPS: "25", CurrentRecordedFPS: "25", CurrentRecordedResolution: "1920x1080", CurrentRecordedBitrate: "4,0", ExpectedRetentionDays: "30", PercentRecordedOneWeek: "NotIncluded" };
/** Un rapport Milestone : une caméra saine par cas, modifiée par ce qu'on veut tester. */
const rapport = (cas: Cas[]) => {
  const l = cas.map((c, i) => ({ ...SAINE, Name: `CAM-${i + 1}`, Address: `http://10.0.1.${i + 1}/`, MAC: `ACCC8E0100${String(i + 10)}`, ActualRetentionDays: "", ...c }) as Cas);
  const h = Object.keys(l[0]);
  return lireGenetec([[h, ...l.map((x) => h.map((k) => x[k] ?? ""))]], "m.csv").genetec;
};
const inv = analyser(`site Site
switch SW-1 | ip 10.0.0.1 | 24 ports
camera CAM-1 | ip 10.0.1.1 | branchée sur SW-1 port 1
`);
const constats = (c: Cas) => listerCameras(inv, rapport([c]))[0].constats.map(libelleConstat);

test("Contrôles : une caméra saine, ou un export sans ces colonnes, ne dit rien", () => {
  assert.deepEqual(constats({}), []);
  assert.deepEqual(constats({ IsRecording: "", RecordingEnabled: "", ErrorNotLicensed: "", ExpectedRetentionDays: "" }), []);
  const g = lireGenetec([lignesCsv("Nom;Adresse IP;État\nCAM-1;10.0.1.1;En ligne")], "g.csv").genetec;
  assert.deepEqual(listerCameras(inv, g)[0].constats, []);
});

test("Contrôles : en ligne mais n'enregistre pas, selon ce qu'on sait", () => {
  assert.deepEqual(constats({ IsRecording: "False" }), ["En ligne, n'enregistrait pas à l'export"]);
  assert.deepEqual(constats({ IsRecording: "False", PercentRecordedOneWeek: "0" }), ["En ligne, mais rien d'enregistré : 0 % sur 7 jours"]);
  assert.deepEqual(constats({ IsRecording: "False", PercentRecordedOneWeek: "12,5" }), [], "sur mouvement : normal");
  assert.deepEqual(constats({ IsRecording: "False", RecordingEnabled: "False" }), ["En ligne, enregistrement désactivé"]);
});

test("Contrôles : hors ligne ou désactivée, on ne répète pas la panne", () => {
  assert.deepEqual(constats({ State: "Not Responding", IsRecording: "False", CurrentRecordedFPS: "5" }), []);
  assert.deepEqual(constats({ Enabled: "False", IsRecording: "False" }), []);
  assert.deepEqual(constats({ State: "Not Responding", ErrorNotLicensed: "True" }), ["Sans licence"]);
});

test("Contrôles : disque, durée gardée, cadence", () => {
  assert.deepEqual(constats({ ErrorWritingGOP: "True", IsRecording: "False" }), ["Erreur d'écriture sur le disque"]);
  assert.deepEqual(constats({ IsInOverflow: "Vrai", IsInDbRepair: "True" }), ["Le serveur n'écrit pas assez vite", "Base d'enregistrement en réparation"]);
  assert.deepEqual(constats({ ActualRetentionDays: "12,3" }), ["Garde moins de jours que prévu : 12 jours au lieu de 30 jours (Disque 1)"]);
  assert.deepEqual(constats({ ActualRetentionDays: "29,1" }), []);
  assert.deepEqual(constats({ CurrentRecordedFPS: "8" }), ["Moins d'images par seconde que réglé : 8 i/s au lieu de 25"]);
  assert.deepEqual(constats({ CurrentRecordedFPS: "20" }), []);
  assert.deepEqual(constats({ CurrentRecordedFPS: "Unavailable" }), []);
});

test("Contrôles : une résolution différente des autres du même modèle", () => {
  const petite = { CurrentRecordedResolution: "640x360" };
  const de = (cas: Cas[]) => regrouperConstats(listerCameras(inv, rapport(cas))).map((g) => [g.type, g.cameras.map((c) => c.camera.nom), g.cameras[0].detail]);
  assert.deepEqual(de([{}, {}, {}, petite]), [["resolution", ["CAM-4"], "640x360, les autres en 1920x1080"]]);
  assert.deepEqual(de([{}, {}, petite]), [], "trop peu de caméras pour conclure");
  assert.deepEqual(de([{}, {}, petite, petite]), [], "pas de réglage majoritaire");
  assert.deepEqual(de([{}, {}, {}, { ...petite, Model: "Autre" }]), []);
});

test("Contrôles : voie par voie, dans la liste, le rapport, et jamais repris d'un ancien export", () => {
  const g = rapport([{ Name: "Voie 1" }, { Name: "Voie 2", Address: "http://10.0.1.1/", MAC: "ACCC8E010010", RecordingEnabled: "False" }]);
  const l = listerCameras(inv, g);
  assert.deepEqual(l[0].constats.map(libelleConstat), ["En ligne, enregistrement désactivé : Voie 2"]);
  assert.match(camerasCsv(l), /À contrôler.*\r\n.*enregistrement désactivé : Voie 2/);
  const b = analyserSecurite(inv, rapport([{ IsRecording: "False", PercentRecordedOneWeek: "0" }]));
  assert.ok(b.pannes.some((p) => p.critique && p.titre === "En ligne, mais rien d'enregistré : 1 caméra" && p.detail.startsWith("CAM-1 (0 % sur 7 jours).")));
  assert.ok(b.premiers.some((p) => p.includes("rien d'enregistré")));
  const apres = lireGenetec([lignesCsv("Nom;Adresse IP;Adresse MAC;État\nCAM-1;10.0.1.1;AC-CC-8E-01-00-10;En ligne")], "g.csv", g).genetec;
  assert.deepEqual(listerCameras(inv, apres)[0].constats, []);
});
