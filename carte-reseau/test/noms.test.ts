import test from "node:test";
import assert from "node:assert/strict";
import { cleNom, memeLieu, regroupement } from "../src/noms.ts";
import { analyser } from "../src/saisie.ts";
import { tableurVersTexte } from "../src/tableur.ts";
import { completer } from "../src/rapprochement.ts";

test("Noms de lieux : la même chose écrite autrement", () => {
  for (const [a, b] of [["Créteil Soleil", "creteil  soleils"], ["Créteil Soleil", "CRETEIL-SOLEIL"], ["Créteil Soleil", "Creteilsoleil"], ["Créteil", "Crétiel"], ["Montreuil", "Montreuill"],
    ["Bâtiment A", "batiment a"], ["Bâtiment A", "Bat A"], ["Bât. 1", "Bâtiment 01"], ["Site de Melun", "melun"], ["Parkings Nord", "parking nord"], ["Local R+1", "local r + 1"], ["Saint-Denis", "St Denis"]])
    assert.ok(memeLieu(a, b), `${a} = ${b}`);
});
test("Noms de lieux : ce qui ne doit jamais être mélangé", () => {
  for (const [a, b] of [["Site 1", "Site 2"], ["Bâtiment A", "Bâtiment B"], ["Hall Est", "Hall Sud"], ["Parking 1", "Parking 11"], ["Local R+1", "Local R+2"], ["Lyon", "Lyon 2"], ["Orly", "Orlu"], ["Parking Haut", "Parking Bas"],
    ["Site A", "Site B"], ["Créteil", "Créteil Nord"], ["Niveau 1 Est", "Niveau 1 Ouest"]])
    assert.ok(!memeLieu(a, b), `${a} ≠ ${b}`);
});
test("Noms d'équipements : séparateurs et majuscules, jamais les numéros", () => {
  for (const n of ["SW PARKING", "sw_parking", "SW--Parking", "swparking"]) assert.equal(cleNom(n), cleNom("SW-PARKING"), n);
  assert.equal(cleNom("CAM-1"), cleNom("CAM 1"));
  assert.notEqual(cleNom("CAM-1-1"), cleNom("CAM-11"));
  assert.notEqual(cleNom("CAM-1"), cleNom("CAM-2"));
});
test("Regroupement : la première écriture est gardée, et c'est dit", () => {
  const g = regroupement(["Créteil"]);
  assert.deepEqual(["creteil", "Crétiel", "Melun", "melun "].map((x) => g.ranger(x)), ["Créteil", "Créteil", "Melun", "Melun"]);
  assert.equal(g.dire().length, 3);
});
test("Excel : sites, emplacements et switchs écrits de plusieurs façons rangés ensemble", () => {
  const r = tableurVersTexte([["Nom", "Site", "Bâtiment", "Switch", "Port"], ["CAM-1", "Créteil Soleil", "Bâtiment A", "SW-PARKING", "1"], ["CAM-2", "creteil soleils", "batiment a", "sw parking", "2"],
    ["CAM-3", "Creteil Soliel", "Bat A", "SW_Parking", "3"], ["CAM-4", "Melun", "Bâtiment B", "SW-MELUN", "1"]]);
  const inv = analyser(r.texte);
  assert.deepEqual(inv.sites.map((s) => s.nom), ["Créteil Soleil", "Melun"]);
  assert.deepEqual([...new Set(inv.equipements.filter((e) => e.genre === "camera").map((e) => e.point))], ["Bâtiment A", "Bâtiment B"]);
  assert.deepEqual(inv.equipements.filter((e) => e.genre === "switch").map((e) => e.nom), ["SW-PARKING", "SW-MELUN"]);
  assert.equal(inv.liaisons.length, 4);
  assert.ok(r.regroupes!.length >= 4);
});
test("Texte : « @creteil » rejoint le site « Créteil » ; une faute de frappe est signalée, pas devinée", () => {
  const inv = analyser("site Créteil\nswitch SW-1 | @creteil/Bâtiment A\ncamera CAM-1 | @CRETEIL/batiment a | sur SW-1:1\ncamera CAM-2 | @Crétiel | sur SW-1:2");
  assert.deepEqual(inv.sites.map((s) => s.nom), ["Créteil", "Crétiel"]);
  assert.equal(inv.equipements[1].point, "Bâtiment A");
  assert.ok(inv.alertes.some((a) => /Crétiel.*Créteil/.test(a.msg)));
});
test("Compléter un site existant : seulement ce qui manque, sans rien changer", () => {
  const carte = "site Créteil Soleil\nswitch SW-PARKING | 10.0.0.1 | point=Bâtiment A | ports=24\ncamera CAM-1 | 10.0.0.11 | sur SW-PARKING:1\n";
  const tableau = tableurVersTexte([["Nom", "IP", "Site", "Bâtiment", "Switch", "Port", "VLAN", "Câble"], ["cam 1", "10.0.0.11", "creteil soleils", "", "sw parking", "1", "", ""],
    ["CAM-2", "10.0.0.12", "creteil soleils", "Bat A", "sw parking", "2", "20", "Fibre"], ["CAM-3", "10.0.0.13", "creteil soleils", "Bat A", "sw parking", "1", "", ""]]).texte;
  const r = completer(carte, tableau), inv = analyser(r.texte);
  assert.ok(r.texte.startsWith(carte.trimEnd()));
  assert.deepEqual([r.ajoutes, r.cables, r.occupes.length], [2, 1, 1]);
  assert.deepEqual(inv.sites.map((x) => x.nom), ["Créteil Soleil"]);
  assert.deepEqual(inv.equipements.map((e) => [e.nom, e.point]), [["SW-PARKING", "Bâtiment A"], ["CAM-1", undefined], ["CAM-2", "Bâtiment A"], ["CAM-3", "Bâtiment A"]]);
  const l = inv.liaisons.find((x) => x.a === "CAM-2" || x.b === "CAM-2")!;
  assert.deepEqual([l.media, l.vlans], ["fibre", "20"]);
  assert.equal(completer(r.texte, tableau).ajoutes, 0);
});
test("Compléter : un tableau sans colonne Site rejoint le site de la carte", () => {
  const r = completer("site Melun\nswitch SW-1", "camera CAM-9 | sur SW-1:3\nswitch SW-1");
  assert.deepEqual(analyser(r.texte).sites.map((x) => x.nom), ["Melun"]);
});
