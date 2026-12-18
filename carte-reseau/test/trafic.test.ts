import { test } from "node:test";
import assert from "node:assert/strict";
import { analyser } from "../src/saisie.ts";
import { cleLien, debit, formePort, mesurer, trouverPort, type EtatRelais, type PortRelais } from "../src/trafic.ts";

const port = (index: number, nom: string, o: Partial<PortRelais> = {}): PortRelais =>
  ({ index, nom, descr: nom, alias: "", haut: true, vitesse: 1000, entree: 0, sortie: 0, ...o });

test("Trafic : noms de ports SNMP ↔ carte (Cisco, Aruba CX, HP, MikroTik)", () => {
  assert.equal(formePort("GigabitEthernet 1/0/1"), "gi1/0/1");
  assert.equal(formePort("TenGigabitEthernet1/1/3"), "te1/1/3");
  const cisco = [port(1, "Gi1/0/1"), port(2, "Gi1/0/2"), port(30, "Te1/1/3"), port(99, "Vl10")];
  assert.equal(trouverPort(cisco, "GigabitEthernet1/0/2")?.index, 2);
  assert.equal(trouverPort(cisco, "Te1/1/3")?.index, 30);
  assert.equal(trouverPort(cisco, "1/0/1")?.index, 1);            // numéro seul, unique : retrouvé
  assert.equal(trouverPort([port(1, "1/1/1"), port(2, "1/1/2")], "1/1/2")?.index, 2);
  assert.equal(trouverPort([port(5, "5"), port(6, "6")], "5")?.index, 5);
  assert.equal(trouverPort([port(1, "ether1"), port(2, "sfp-sfpplus1")], "ether1")?.index, 1);
  assert.equal(trouverPort([port(1, "Gi1/0/1"), port(2, "Te1/0/1")], "1/0/1"), null);   // ambigu : on ne devine pas
  assert.equal(trouverPort(cisco, undefined), null);
});

test("Trafic : débits par câble, sens ramené à a → b, charge, port coupé", () => {
  const inv = analyser([
    "switch SW-COEUR | ip 10.0.0.1",
    "switch SW-ACC | ip 10.0.0.2",
    "câble SW-ACC port Gi1/0/48 vers SW-COEUR port Te1/1/1 | fibre",
    "camera CAM-1 | ip 10.0.30.1 | branchée sur SW-ACC port Gi1/0/1",
    "camera CAM-2 | ip 10.0.30.2 | branchée sur SW-ACC port Gi1/0/2",
  ].join("\n"));
  const etat: EtatRelais = {
    outil: "relais-temps-reel", version: 1, site: "", intervalle: 10, date: "2026-12-18T10:00:00Z", tours: 3,
    switchs: [
      // SW-COEUR seulement : le câble SW-ACC → SW-COEUR est mesuré côté SW-COEUR (sens inversé).
      { ip: "10.0.0.1", nom: "SW-COEUR", joignable: true, erreur: "", date: "", ports: [port(1, "Te1/1/1", { vitesse: 10000, entree: 3.2e9, sortie: 1e8 })] },
      { ip: "10.0.0.2", nom: "SW-ACC", joignable: false, erreur: "pas de réponse", date: "", ports: [] },
    ],
  };
  const b = mesurer(inv, etat, Date.parse("2026-12-18T10:00:05Z"));
  const uplink = b.liens.get(cleLien(inv.liaisons[0]))!;
  assert.equal(uplink.aVersB, 3.2e9);      // SW-ACC → SW-COEUR = entrée du port de SW-COEUR
  assert.equal(uplink.bVersA, 1e8);
  assert.equal(uplink.charge, 0.32);
  assert.equal(uplink.par, "SW-COEUR Te1/1/1");
  assert.equal(b.liens.size, 1);           // SW-ACC injoignable : ses caméras ne sont pas mesurées
  assert.equal(b.age, 5);
  assert.deepEqual(b.absents, []);

  etat.switchs[1] = { ip: "10.0.0.2", nom: "SW-ACC", joignable: true, erreur: "", date: "", ports: [port(1, "Gi1/0/1", { entree: 4e6, sortie: 1e4 }), port(2, "Gi1/0/2", { haut: false, entree: null, sortie: null })] };
  const b2 = mesurer(inv, etat);
  assert.equal(inv.liaisons[1].a, "CAM-1");
  assert.equal(b2.liens.get(cleLien(inv.liaisons[1]))!.aVersB, 4e6);   // CAM-1 → SW-ACC : entrée du port du switch
  assert.equal(b2.liens.get(cleLien(inv.liaisons[2]))!.charge, null);
  assert.deepEqual(b2.coupes, [{ eq: "CAM-2", switch: "SW-ACC", port: "Gi1/0/2" }]);
  assert.equal(debit(3.2e9), "3,2 Gb/s");
  assert.equal(debit(4.25e6), "4,3 Mb/s");
  assert.equal(debit(2.4e8), "240 Mb/s");
});
