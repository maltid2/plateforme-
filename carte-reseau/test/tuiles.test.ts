import { test } from "node:test";
import assert from "node:assert/strict";
import { coinTuile, coteTuile, estFichierCarte, lireManifeste, tuileDuChemin, tuilesAVoir, typeImage, zoomPour } from "../src/tuiles.ts";
import { aIgnorer } from "../src/releve.ts";

const MANIFESTE = JSON.stringify({
  outil: "fond-ign", version: 1, site: "Site Paris", centre: [48.8566, 2.3522], rayon: 400, date: "2026-12-18",
  couches: { plan: { nom: "Plan IGN", ext: "png", zooms: { "17": [66380, 66384, 45082, 45086], "18": [132760, 132768, 90164, 90172] } }, inconnue: { zooms: { "1": [0, 0, 0, 0] } } },
  source: "IGN",
});

test("Fond IGN : manifeste vérifié, couches inconnues ignorées", () => {
  const m = lireManifeste(MANIFESTE)!;
  assert.deepEqual(Object.keys(m.couches), ["plan"]);
  assert.deepEqual(m.couches.plan!["18"], [132760, 132768, 90164, 90172]);
  assert.equal(lireManifeste("{}"), null);
  assert.equal(lireManifeste(JSON.stringify({ outil: "fond-ign", centre: [48, 2], couches: { plan: { zooms: { "17": [1, 2, "x", 4] } } } })), null);
});

test("Fond IGN : fichiers du dossier Carte", () => {
  assert.deepEqual(tuileDuChemin("Carto/Sites/Site Paris/Carte/plan/17/66380/45084.png"), { couche: "plan", z: 17, x: 66380, y: 45084 });
  assert.deepEqual(tuileDuChemin("Carte\\photo\\18\\1\\2.jpg"), { couche: "photo", z: 18, x: 1, y: 2 });
  assert.equal(tuileDuChemin("Sites/A/Log Switch/SW-1.txt"), null);
  assert.ok(estFichierCarte("Sites/A/Carte/carte.json"));
  // Les relevés ne lisent jamais le dossier Carte (carte.json n'est pas un relevé).
  assert.equal(aIgnorer({ nom: "carte.json", chemin: "Sites/A/Carte" }), "fond de carte");
  assert.equal(aIgnorer({ nom: "SW-1.txt", chemin: "Carto Réseau/Sites/A/Log Switch" }), null);
});

test("Fond IGN : seules de vraies images", () => {
  assert.equal(typeImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d])), "image/png");
  assert.equal(typeImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(typeImage(new TextEncoder().encode("<html>")), null);
});

test("Fond IGN : tuiles à afficher selon la vue", () => {
  const m = lireManifeste(MANIFESTE)!;
  // Vue d'environ 1000 px sur 300 m : zoom 18 voulu, zoom 17 dessous pour combler.
  const [x, y] = coinTuile(18, 132764, 90168), echelle = 256 / coteTuile(18);
  assert.equal(Math.round(zoomPour(echelle)), 18);
  const t = tuilesAVoir(m, "plan", { x0: x, y0: y, x1: x + 2 * coteTuile(18), y1: y + 2 * coteTuile(18) }, echelle);
  assert.deepEqual([...new Set(t.map((k) => k.z))], [17, 18]);
  assert.ok(t.some((k) => k.z === 18 && k.x === 132764 && k.y === 90168));
  // Très loin : rien (le fond intégré suffit) ; couche absente : rien.
  assert.equal(tuilesAVoir(m, "plan", { x0: x, y0: y, x1: x + 1e6, y1: y + 1e6 }, 256 / coteTuile(10)).length, 0);
  assert.equal(tuilesAVoir(m, "photo", { x0: x, y0: y, x1: x + 1, y1: y + 1 }, echelle).length, 0);
  // Plus près que le zoom 18 : on garde les tuiles 18, agrandies.
  assert.ok(tuilesAVoir(m, "plan", { x0: x, y0: y, x1: x + 10, y1: y + 10 }, echelle * 8).every((k) => k.z <= 18));
});
