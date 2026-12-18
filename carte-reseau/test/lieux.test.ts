import { test } from "node:test";
import assert from "node:assert/strict";
import { analyser } from "../src/saisie.ts";
import { lieux, ouSont, placer, poserPoint, retirerPoint, PLACE_A_LA_MAIN } from "../src/positions.ts";

const inv = analyser(`site Site B
point Bâtiment 1
switch SW-B1 | 10.2.0.2
camera CAM-B1 | 10.2.30.10 | sur SW-B1:1
point Bâtiment 2
switch SW-B2 | 10.2.1.2 | sur SW-B1:Te1 | fibre
nvr NVR-B2 | 10.2.1.40 | sur SW-B2:2
`);

test("bâtiments : un par lieu, sans les caméras", () => {
  assert.deepEqual(lieux(inv), [
    { nom: "Site B · Bâtiment 1", membres: ["SW-B1"] },
    { nom: "Site B · Bâtiment 2", membres: ["SW-B2", "NVR-B2"] },
  ]);
});

test("un bâtiment de l'Excel place ses switchs ; les caméras gardent leur point", () => {
  const pos = { sources: [], points: [
    { nom: "Bâtiment 2", ip: "", lat: 48.85, lon: 2.35, info: "", source: "x.xlsx" },
    { nom: "CAM-B1", ip: "10.2.30.10", lat: 48.86, lon: 2.36, info: "", source: "x.xlsx" },
  ] };
  const places = placer(inv, pos);
  assert.equal(places[0].lieu, "Site B · Bâtiment 2");
  assert.deepEqual(places[0].membres, ["SW-B2", "NVR-B2"]);
  assert.equal(places[1].eq?.nom, "CAM-B1");
  const ou = ouSont(inv, places);
  assert.deepEqual(ou.get("SW-B2"), { lat: 48.85, lon: 2.35, lieu: "Site B · Bâtiment 2" });
  assert.equal(ou.get("SW-B1"), undefined);
  assert.equal(ou.has("CAM-B1"), true);
});

test("un switch avec son propre point garde le sien", () => {
  let pos = poserPoint(inv, null, "Site B · Bâtiment 2", 48.85, 2.35);
  pos = poserPoint(inv, pos, "SW-B2", 48.851, 2.351);
  const ou = ouSont(inv, placer(inv, pos));
  assert.deepEqual(ou.get("SW-B2"), { lat: 48.851, lon: 2.351 });
  assert.equal(ou.get("NVR-B2")?.lieu, "Site B · Bâtiment 2");
});

test("placer, déplacer et retirer un bâtiment à la main", () => {
  let pos = poserPoint(inv, null, "Site B · Bâtiment 1", 48.85, 2.35);
  pos = poserPoint(inv, pos, "Site B · Bâtiment 1", 48.86, 2.36);
  assert.equal(pos.points.length, 1);
  assert.equal(pos.points[0].source, PLACE_A_LA_MAIN);
  assert.equal(placer(inv, pos)[0].lieu, "Site B · Bâtiment 1");
  assert.equal(retirerPoint(inv, pos, "Site B · Bâtiment 1").points.length, 0);
});
