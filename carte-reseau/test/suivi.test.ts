import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { analyserFlux } from "../src/flux.ts";
import { comparerGenetec } from "../src/genetec.ts";
import { ajouterPhoto, comparer, dateLisible, photographier, resumer, type Photo } from "../src/historique.ts";
import { chercherPlaces, lirePoe } from "../src/places.ts";
import { nouvelle } from "../src/projets.ts";
import { relevesVersTexte } from "../src/releve.ts";
import { aRemplacer } from "../src/remplacement.ts";
import { analyser } from "../src/saisie.ts";
import { lireInventaire, type Systeme } from "../src/systeme.ts";
import { resumerSite } from "../src/tableauBord.ts";
import { versCsv } from "../src/csv.ts";

const LE = new Date("2026-12-27T12:00:00Z");
const RELEVES = new URL("./fixtures/releves/", import.meta.url);
const releve = relevesVersTexte(readdirSync(RELEVES).map((nom) => ({ nom, texte: readFileSync(new URL(nom, RELEVES), "utf8") }))).texte;
const pc = (nom: string) => lireInventaire(readFileSync(new URL(`./fixtures/inventaire/Inventaire PC - ${nom}.json`, import.meta.url), "utf8"));
const srv = pc("SRV-VIDEO"), garde = pc("PC-GARDE");

const carte = (o: { date?: string; lignes?: string; a?: string; b?: string } = {}) => `site S
switch SW-A | ip 10.0.0.1 | serie=AAA1 | firmware=1.0 | ${o.a ?? "ports-relevés=24 | releve-date=" + (o.date ?? "2026-11-01 10:00")}
switch SW-B | ip 10.0.0.2 | serie=BBB2 | firmware=1.0 | ${o.b ?? "ports-relevés=24 | releve-date=" + (o.date ?? "2026-11-01 10:00")}
${o.lignes ?? BASE}`;
const cam = (n: number, mac: string, sw: string, extra = "vlan=20", ip = `10.0.20.${n}`) => `camera CAM-${n} | ip ${ip} | mac=ac:cc:8e:00:00:${mac} | sur ${sw} | ${extra}`;
const BASE = [cam(1, "01", "SW-A:1"), cam(2, "02", "SW-A:2"), cam(3, "03", "SW-B:3"), "SW-A:23 -> SW-B:23 | trunk | vlan=1,20", "SW-A:24 -> SW-B:24 | trunk | vlan=1,20"].join("\n");
const photo = (texte: string, s?: Systeme[]) => photographier(analyser(texte), s, LE);
const quoi = (a: Photo, b: Photo) => comparer(a, b).changements.map((c) => `${c.quoi} : ${c.nom}`);

test("Changements : le même relevé ne change rien, quel que soit l'ordre des lignes", () => {
  assert.deepEqual(quoi(photo(carte()), photo(carte({ lignes: BASE.split("\n").reverse().join("\n") }))), []);
  assert.deepEqual(comparer(photo(releve), photo(releve)), { changements: [], nonCompares: [] });
});

test("Changements : caméra perdue, déplacée, renommée, ajoutée, VLAN, IP, câble en moins", () => {
  const apres = carte({ date: "2026-12-01 10:00", lignes: [cam(2, "02", "SW-B:7", "vlan=30").replace("CAM-2", "CAM-HALL"), cam(3, "03", "SW-B:3", "vlan=20", "10.0.20.33"), cam(9, "09", "SW-A:9"), "SW-A:23 -> SW-B:23 | trunk | vlan=1"].join("\n") });
  const c = comparer(photo(carte()), photo(apres));
  assert.deepEqual(c.changements.map((x) => [x.gravite, x.quoi, x.nom, x.avant, x.apres]), [
    ["important", "Câble en moins", "SW-A ↔ SW-B", "port 24 ↔ port 24", ""],
    ["important", "Plus vu sur le réseau", "CAM-1", "SW-A port 1", ""],
    ["a-verifier", "VLAN du câble modifiés", "SW-A ↔ SW-B", "VLAN 1,20", "VLAN 1"],
    ["a-verifier", "A changé de switch", "CAM-HALL", "SW-A port 2", "SW-B port 7"],
    ["a-verifier", "IP changée", "CAM-3", "10.0.20.3", "10.0.20.33"],
    ["a-verifier", "VLAN changé", "CAM-HALL", "VLAN 20", "VLAN 30"],
    ["info", "Nouveau", "CAM-9", "", "SW-A port 9 · 10.0.20.9"],
  ]);
  assert.match(resumer(c.changements), /^Câble en moins : SW-A ↔ SW-B ; Plus vu sur le réseau : CAM-1 ; .* ; 3 autres changements$/);
});

test("Changements : une autre MAC sur le même port est un remplacement, même avec le même nom et la même IP", () => {
  const apres = carte({ date: "2026-12-01 10:00", lignes: BASE.replace("ac:cc:8e:00:00:01", "ac:cc:8e:00:00:77") });
  assert.deepEqual(quoi(photo(carte()), photo(apres)), ["Remplacé par un autre : CAM-1"]);
});

test("Changements : un switch pas relevé ne fait pas « disparaître » ses caméras", () => {
  const sans = carte({ date: "2026-12-01 10:00", b: "source=voisin", lignes: [cam(1, "01", "SW-A:1"), cam(2, "02", "SW-A:2"), cam(3, "03", "SW-A:23"), "SW-A:23 -> SW-B:23 | trunk | vlan=1,20", "SW-A:24 -> SW-B:24 | trunk | vlan=1,20"].join("\n") });
  const c = comparer(photo(carte()), photo(sans));
  assert.deepEqual(c.changements.map((x) => x.quoi), ["Pas relevé cette fois"]);
  assert.match(c.nonCompares.join(), /SW-B n'a pas été relevé cette fois : son équipement/);
  // Et au relevé suivant, complet, ils ne sont pas « nouveaux ».
  const retour = comparer(photo(sans), photo(carte({ date: "2026-12-20 10:00" })));
  assert.deepEqual(retour.changements.map((x) => x.quoi), ["Switch relevé pour la première fois"]);
});

test("Changements : switch éteint, remplacé, renommé", () => {
  const seul = photo(`site S\nswitch SW-A | ip 10.0.0.1 | serie=AAA1 | ports-relevés=24 | releve-date=2026-12-01 10:00\n${cam(1, "01", "SW-A:1")}\n${cam(2, "02", "SW-A:2")}`);
  assert.deepEqual(quoi(photo(carte()), seul).slice(0, 2), ["Switch plus vu : SW-B", "Câble en moins : SW-A ↔ SW-B"]);
  assert.deepEqual(quoi(photo(carte()), photo(carte().replace("BBB2", "ZZZ9").replace("firmware=1.0 | ports-relevés=24 | releve-date=2026-11-01 10:00\nswitch", "firmware=1.1 | ports-relevés=24 | releve-date=2026-11-01 10:00\nswitch"))), ["Switch remplacé : SW-B", "Firmware changé : SW-A"]);
  assert.deepEqual(quoi(photo(carte()), photo(carte().replaceAll("SW-B", "SW-HALL"))), ["Switch renommé : SW-HALL"]);
});

test("Changements : barrette, disque et service d'une machine relue", () => {
  const relu: Systeme = { ...srv, date: "2027-01-15T10:00:00Z", memoire: 16, materiel: { ...srv.materiel!, barrettes: srv.materiel!.barrettes.slice(1) }, disques: srv.disques.slice(0, 1) };
  assert.deepEqual(quoi(photo(carte(), [srv]), photo(carte(), [relu])), ["Disque en moins : SRV-VIDEO", "Mémoire en moins : SRV-VIDEO"]);
  assert.deepEqual(quoi(photo(carte(), [srv]), photo(carte(), [{ ...relu, date: srv.date }])), [], "pas relue : rien à dire");
  assert.deepEqual(quoi(photo(carte(), [srv]), photo(carte(), [srv, garde])), ["Machine inventoriée pour la première fois : PC-GARDE"]);
});

test("Historique : un relevé réimporté remplace sa photo, un nouveau s'ajoute, le premier est gardé", () => {
  const p = (j: number, s?: Systeme[]) => photo(carte({ date: `2026-11-${String(j).padStart(2, "0")} 10:00` }), s);
  let h = ajouterPhoto(undefined, p(1));
  h = ajouterPhoto(h, p(1)); assert.equal(h.length, 1);
  h = ajouterPhoto(h, p(1, [srv])); assert.equal(h.length, 1, "l'inventaire des PC complète le relevé");
  h = ajouterPhoto(h, p(1, [{ ...srv, date: "2027-02-01T10:00:00Z" }])); assert.equal(h.length, 2, "les PC relus plus tard : une nouvelle photo");
  h = ajouterPhoto(undefined, p(1)); for (let j = 2; j <= 9; j++) h = ajouterPhoto(h, p(j));
  assert.deepEqual(h.map((x) => x.date.slice(8, 10)), ["01", "06", "07", "08", "09"]);
  assert.deepEqual(ajouterPhoto(ajouterPhoto(undefined, p(9)), p(3)).map((x) => x.date.slice(8, 10)), ["03", "09"], "un vieux relevé importé après coup reste à sa date");
  assert.equal(dateLisible(h[0].date), "01/11/2026 à 10:00");
});

test("Relevé : PoE, ports libres et date lus dans les vrais formats", () => {
  const inv = analyser(releve), kv = (sw: string, k: string) => inv.equipements.find((e) => e.nom === sw)!.kv.find(([c]) => c === k)?.[1];
  assert.deepEqual(lirePoe(kv("SW-BAT-A", "poe")!), { utilise: 630, budget: 740 });
  assert.deepEqual(lirePoe(kv("SW-COEUR-1", "poe")!), { utilise: 210.4, budget: 715 });
  assert.equal(kv("SW-BAT-A", "ports-libres-désactivés"), "1/1/6");
  assert.equal(kv("SW-COEUR-1", "releve-date"), "2026-11-13 00:47");
  // Caméra débranchée : son port, nommé sur le switch HP, n'est pas proposé.
  const parking = readFileSync(new URL("SW-PARKING (10.10.0.12).txt", RELEVES), "utf8").replace(/^( +1 +100\/1000T +\|.*?)Up  /m, "$1Down");
  assert.match(relevesVersTexte([{ nom: "SW-PARKING (10.10.0.12).txt", texte: parking }]).texte, /ports-libres-nommés=1 \(CAM-PARK-01\)/);
});

const PLACE = (o = "") => `site S
switch SW-A | ip 10.0.0.1 | ports-relevés=8 | ports-libres-actifs=3,4 | ports-libres-désactivés=5 | ports-libres-poe=3,4,5 | poe=40 W sur 120 W${o}
switch SW-B | ip 10.0.0.2 | ports-relevés=8 | ports-libres-actifs=2
switch SW-MAIN | ports=8
${cam(1, "01", "SW-A:1")}\n${cam(2, "02", "SW-A:2")}`;
test("Où brancher : port actif d'abord, IP et VLAN proposés, PoE qui reste", () => {
  const cherche = (nombre: number, watts: number, texte = PLACE(), h?: Photo[]) => chercherPlaces(analyser(texte), { nombre, watts }, undefined, h);
  const [a, ...autres] = cherche(1, 15.4);
  assert.deepEqual([a.sw, a.verdict, a.ports, a.vlan, a.ips, a.libres], ["SW-A", "oui", [{ port: "3", desactive: false }], "20", ["10.0.20.3"], 3]);
  assert.deepEqual(autres.map((p) => [p.sw, p.verdict]), [["SW-B", "a-verifier"], ["SW-MAIN", "a-verifier"]], "PoE inconnu : jamais « oui »");
  assert.equal(cherche(2, 30)[0].verdict, "juste");
  assert.match(cherche(3, 30).find((p) => p.sw === "SW-A")!.raisons.join(), /PoE insuffisant : il reste 80 W/);
  assert.match(cherche(3, 15.4)[0].raisons.join(), /désactivé/);
  assert.equal(cherche(4, 1).find((p) => p.sw === "SW-A")!.verdict, "non");
});
test("Où brancher : un port qui a un câble sur la carte n'est pas libre", () => {
  assert.deepEqual(chercherPlaces(analyser(`${PLACE()}\n${cam(8, "08", "SW-A:3")}`), { nombre: 1, watts: 15.4 })[0].ports, [{ port: "4", desactive: false }]);
});
test("Où brancher : le port d'une caméra éteinte n'est pas libre", () => {
  const inv = analyser(PLACE(" | ports-libres-nommés=3 (CAM-HALL)")), avant = photo(`${PLACE()}\n${cam(7, "07", "SW-A:4")}`);
  const a = chercherPlaces(inv, { nombre: 1, watts: 15.4 }, undefined, [avant])[0];
  assert.deepEqual([a.sw, a.ports, a.libres], ["SW-A", [{ port: "5", desactive: true }], 1]);
  assert.match(a.raisons.join(), /3 : CAM-HALL, 4 : CAM-7/);
});
test("Où brancher : sur les relevés d'exemple, avec la charge des câbles", () => {
  const inv = analyser(releve), p = chercherPlaces(inv, { nombre: 1, watts: 15.4 }, analyserFlux(inv, comparerGenetec(inv)));
  const par = Object.fromEntries(p.map((x) => [x.sw, x]));
  assert.equal(par["SW-COEUR-1"].verdict, "oui");
  assert.equal(par["SW-BAT-A"].verdict, "juste");
  assert.ok(!("SW-PONT-X" in par), "un switch seulement vu par ses voisins n'est pas proposé");
});

test("À remplacer : disques, Windows, machines et écrans anciens, du plus urgent au moins urgent", () => {
  const l = aRemplacer([srv, garde], "S", LE);
  assert.deepEqual(l.map((x) => [x.quand, x.machine, x.quoi]), [["Maintenant", "SRV-VIDEO", "Disque"], ["Dès que possible", "PC-GARDE", "Windows"], ["À prévoir", "SRV-VIDEO", "Disque"], ["À prévoir", "SRV-VIDEO", "Windows"]]);
  const vieux = aRemplacer([{ ...garde, materiel: { ...garde.materiel!, biosDate: "2017-05-01", ecrans: [{ modele: "P2419H", serie: "1", annee: 2016 }] } }], "S", LE);
  assert.deepEqual(vieux.map((x) => x.quoi).sort(), ["Machine", "Windows", "Écran"].sort());
  assert.match(vieux.find((x) => x.quoi === "Windows")!.conseil, /remplacer entière/);
  assert.match(vieux.find((x) => x.quoi === "Machine")!.raison, /Environ 9 ans/);
  assert.deepEqual(aRemplacer([{ ...garde, virtuel: "VMware", materiel: null, build: "26200", edition: "Enterprise", windows: "Windows 11", disques: [] }], "S", LE), []);
  assert.deepEqual(aRemplacer(undefined, "S"), []);
});

test("Tableau de bord : le résumé d'un site, vide ou complet", () => {
  assert.deepEqual([resumerSite(nouvelle("Vide")).vide, resumerSite(nouvelle("Vide")).age], [true, null]);
  const h = ajouterPhoto(ajouterPhoto(undefined, photo(carte())), photo(carte({ date: "2026-12-01 10:00", lignes: BASE.split("\n").slice(1).join("\n") })));
  const r = resumerSite({ ...nouvelle("Site", releve), systemes: [srv, garde], historique: h }, LE);
  assert.equal(r.switchs, analyser(releve).equipements.filter((e) => e.genre === "switch").length);
  assert.deepEqual([r.hors, r.machines, r.changements, r.age, r.releve], [null, 2, 1, 44, "2026-11-13 00:47"]);
  assert.ok(r.remplacer >= 3 && r.critiques >= 1);
});

test("CSV : pas de formule exécutée à l'ouverture", () => {
  assert.equal(versCsv([["=1+1", "a;b"]]), "\uFEFF'=1+1;\"a;b\"\r\n");
});
