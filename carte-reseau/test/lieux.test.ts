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

test("bâtiment reconnu dans l'emplacement ou le nom", async () => {
  const { batimentDe, batimentDans } = await import("../src/positions.ts");
  assert.equal(batimentDe("Batiment A - local R+0"), "Bâtiment A");
  assert.equal(batimentDe("BAT-A / baie 2"), "Bâtiment A");
  assert.equal(batimentDe("Bât. 2, 1er étage"), "Bâtiment 2");
  assert.equal(batimentDe("Building C"), "Bâtiment C");
  assert.equal(batimentDe("Pavillon B12"), "Pavillon B12");
  assert.equal(batimentDe("Parking - baie P1"), "Parking");
  assert.equal(batimentDe("Accueil (local R+1)"), "Accueil");
  assert.equal(batimentDe("Local technique"), "Local technique");
  assert.equal(batimentDe("Quai de chargement"), "Quai de chargement");
  assert.equal(batimentDe("Bâtiment administratif"), "Bâtiment administratif");
  assert.equal(batimentDe("Salle batterie"), "Salle batterie");
  assert.equal(batimentDans("SW-BAT-A"), "Bâtiment A");
  assert.equal(batimentDans("SW-COEUR-1"), "");
});

test("les switchs d'un même bâtiment sont regroupés, l'Excel les retrouve sous plusieurs écritures", () => {
  const inv2 = analyser(`site Usine
switch SW-A0 | 10.0.0.1 | point=Batiment A - local R+0
switch SW-A1 | 10.0.0.2 | point=Bat. A - local R+1
switch SW-BAT-B | 10.0.0.3
switch SW-PK | 10.0.0.4 | point=Parking - baie P1
`);
  assert.deepEqual(lieux(inv2), [
    { nom: "Usine · Bâtiment A", membres: ["SW-A0", "SW-A1"] },
    { nom: "Usine · Bâtiment B", membres: ["SW-BAT-B"] },
    { nom: "Usine · Parking", membres: ["SW-PK"] },
  ]);
  const pt = (nom: string) => ({ nom, ip: "", lat: 48.8, lon: 2.3, info: "", source: "x.csv" });
  const noms = ["BAT A", "Bâtiment B", "Batiment A - local R+0", "Parking", "Usine · Batiment A - local R+1"];
  assert.deepEqual(placer(inv2, { sources: [], points: noms.map(pt) }).map((p) => p.lieu),
    ["Usine · Bâtiment A", "Usine · Bâtiment B", "Usine · Bâtiment A", "Usine · Parking", "Usine · Bâtiment A"]);
});
