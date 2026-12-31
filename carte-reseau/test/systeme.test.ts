import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyser } from "../src/saisie.ts";
import { aIgnorer } from "../src/releve.ts";
import { analyserSecurite } from "../src/securite.ts";
import { rapportSecurite } from "../src/vueSecurite.ts";
import { ajouterSysteme, controlerSysteme, ficheSysteme, finDeSuivi, joursEnregistrement, lireInventaire, rapprocherSystemes, systemesParEquipement, type Systeme } from "../src/systeme.ts";
import { ntpDuReleve } from "../src/horloge.ts";
import { coupuresCommunes, graviteDe, lignesJournal, SEUILS, texteSeuils, type Coupure } from "../src/journaux.ts";
import { sensCode, sensEvenement } from "../src/codes.ts";

// Écrits par le vrai script, lancé sur un Windows simulé.
const fichier = (nom: string) => readFileSync(new URL(`./fixtures/inventaire/Inventaire PC - ${nom}.json`, import.meta.url), "utf8");
const srv = lireInventaire(fichier("SRV-VIDEO")), pc = lireInventaire(fichier("PC-GARDE"));
const LE = new Date("2026-12-27T12:00:00Z");
const titres = (s: Systeme) => controlerSysteme(s, LE).map((c) => c.titre);
const sain: Systeme = { ...pc, materiel: null, windows: "Windows 11 Entreprise", build: "26200", edition: "Enterprise", volumes: [{ lettre: "C:", nom: "", total: 500, libre: 300, systeme: true }] };

test("Inventaire PC : lecture du fichier du script, et refus des autres", () => {
  assert.deepEqual([srv.nom, srv.genre, srv.windows, srv.memoire, srv.cartes[0].mac, srv.cartes[0].ips[0]], ["SRV-VIDEO", "serveur", "Windows Server 2016 Standard", 32, "d4ae52010100", "10.20.5.1"]);
  assert.equal(srv.modele, 'PowerEdge "R740" \\x');
  assert.equal(pc.serie, "", "« To be filled by O.E.M. » n'est pas un numéro");
  assert.equal(pc.genre, "poste");
  assert.throws(() => lireInventaire("{\"nom\":\"X\"}"), /Inventaire du PC/);
  assert.throws(() => lireInventaire("{\"format\":"), /abîmé/);
  assert.match(aIgnorer({ nom: "Inventaire PC - SRV-VIDEO.json" }) ?? "", /importé à part/);
});

test("Inventaire PC : un poste avec un service d'enregistrement est un serveur", () => {
  const b = JSON.parse(fichier("PC-GARDE"));
  assert.equal(lireInventaire(JSON.stringify({ ...b, video: [{ nom: "Milestone XProtect Recording Server", marche: true, auto: true }] })).genre, "serveur");
  assert.equal(lireInventaire(JSON.stringify({ ...b, video: [{ nom: "Genetec Update Service", marche: true, auto: true }] })).genre, "poste");
});

test("Inventaire PC : le plus récent remplace l'ancien", () => {
  const vieux = { ...srv, date: "2025-01-01T00:00:00Z", memoire: 8 };
  assert.deepEqual(ajouterSysteme([vieux], srv).map((s) => s.memoire), [32]);
  assert.deepEqual(ajouterSysteme([srv], vieux).map((s) => s.memoire), [32]);
});

const CARTE = `site Site
switch SW-1 | ip 10.0.0.1 | 24 ports
serveur SRV-5-1 | ip 10.20.5.1 | mac=d4:ae:52:01:01:00 | sur SW-1:3 | vlan=20
camera CAM-1 | ip 10.20.6.40 | sur SW-1:4
SW-1:9 -> SRV-5-1:Eth1
`;
test("Inventaire PC : le nom du relevé devient le nom Windows, le câble suit, une machine absente est ajoutée", () => {
  const r = rapprocherSystemes(CARTE, [srv, pc], "Site"), inv = analyser(r.texte);
  assert.deepEqual(r.renommees, [["SRV-5-1", "SRV-VIDEO"]]);
  assert.deepEqual(r.ajoutees, ["PC-GARDE"], "l'IP d'une caméra ne suffit pas à en faire un PC");
  assert.ok(!/SRV-5-1/.test(r.texte));
  assert.ok(inv.liaisons.filter((l) => [l.a, l.b].includes("SRV-VIDEO")).length === 2);
  assert.equal(inv.equipements.find((e) => e.nom === "PC-GARDE")?.genre, "poste");
  assert.equal(systemesParEquipement(inv, [srv, pc]).get("SRV-VIDEO"), srv);
  assert.equal(rapprocherSystemes(r.texte, [srv, pc], "Site").texte, r.texte, "le refaire ne change rien");
  assert.ok(!/Windows|Go\b|14393/.test(r.texte), "le détail ne va pas dans le texte de la carte");
});

test("Inventaire PC : un nom choisi à la main est gardé, un type faux corrigé, deux cartes réseau reconnues", () => {
  const main = rapprocherSystemes(CARTE.replaceAll("SRV-5-1", "Archiveur-Nord"), [srv], "Site");
  assert.ok(main.texte.includes("serveur Archiveur-Nord |") && !main.renommees.length);
  const marque = rapprocherSystemes(CARTE.replace("| mac=", "| modèle Dell | mac="), [srv], "Site").texte;
  assert.match(marque, /\| modèle Dell Inc\. PowerEdge "R740" \\x \| mac=/, "la marque devinée laisse place au vrai modèle");
  assert.equal(rapprocherSystemes(marque, [srv], "Site").texte, marque);
  assert.ok(rapprocherSystemes(CARTE.replace("| mac=", "| modèle Baie R740 | mac="), [srv], "Site").texte.includes("modèle Baie R740 |"));
  assert.ok(rapprocherSystemes("site S\nposte PC-5-1 | ip 10.20.5.1", [srv], "S").texte.includes("serveur SRV-VIDEO |"));
  const deux = rapprocherSystemes(`${CARTE}serveur SRV-7-1 | ip 10.20.7.1 | mac=d4:ae:52:01:01:01\n`, [srv], "Site");
  assert.deepEqual(deux.renommees.map((x) => x[1]), ["SRV-VIDEO", "SRV-VIDEO-carte-2"]);
  assert.ok(rapprocherSystemes("", [pc], "Ma carte").texte.includes("site Ma carte\nposte PC-GARDE | ip 10.20.6.40"));
});

test("Inventaire PC : points à contrôler", () => {
  assert.deepEqual(titres({ ...srv, journaux: null }), ["Disque fatigué : DELL PERC H730", "Service arrêté : Genetec Server", "Disque Windows C: presque plein : 9 Go libres sur 240 Go",
    "Carte réseau « LAN Video » à 100 Mb/s", "Heure non synchronisée", "Disque SSD usé à 85 % : Samsung PM883", "Windows Server 2016 Standard : fin des correctifs le 12/01/2027"]);
  assert.match(controlerSysteme(srv, LE).find((c) => /Heure/.test(c.titre))!.conseil, /time\.windows\.com, injoignable/);
  assert.deepEqual(titres(sain), []);
  assert.ok(titres(pc).includes("Windows 10 Professionnel n'est plus suivi depuis le 14/10/2025"));
  const plein = { lettre: "D:", nom: "", total: 1000, libre: 10, systeme: false };
  assert.deepEqual(titres({ ...sain, volumes: [plein] }), ["Disque D: presque plein : 10 Go libres sur 1 To"]);
  assert.deepEqual(titres({ ...sain, volumes: [plein], video: srv.video.map((v) => ({ ...v, marche: true })) }), [], "disque d'enregistrement : normal");
  assert.deepEqual(titres({ ...sain, cartes: [{ ...srv.cartes[0], nom: "Wi-Fi" }] }), []);
});

test("Inventaire PC : fin de suivi selon l'édition", () => {
  const de = (windows: string, build: string, edition: string) => finDeSuivi({ ...pc, windows, build, edition });
  assert.equal(de("Windows 10 IoT Entreprise LTSC", "19044", "IoTEnterpriseS"), "2032-01-13");
  assert.equal(de("Windows 10 Entreprise LTSC", "19044", "EnterpriseS"), "2027-01-12");
  assert.equal(de("Windows Server 2025 Standard", "26100", "ServerStandard"), "2034-11-14");
  assert.equal(de("Windows 11 Professionnel", "26100", "Professional"), "2026-10-13");
  assert.equal(de("Windows 12", "99999", "Professional"), null);
});

test("Inventaire PC : une VM et son hôte, et le tableau Excel laissé de côté", () => {
  const vm = lireInventaire(fichier("VM-10"));
  assert.deepEqual([vm.virtuel, vm.hote, vm.coeurs, vm.demarre.slice(0, 10)], ["Hyper-V", "HOTE-01", 20, "2026-11-01"]);
  assert.ok(ficheSysteme(vm).some(([k, v]) => k === "Machine virtuelle" && v === "Hyper-V, sur HOTE-01"));
  assert.ok(!ficheSysteme(srv).some(([k]) => k === "Machine virtuelle"));
  assert.match(rapportSecurite(analyserSecurite(analyser("site S\nserveur VM-10 | ip 10.30.0.10"), null, [vm]), { titre: "S" }), /VM Hyper-V · HOTE-01/);
  // Sinon ce tableau (Machine, IP, MAC) serait pris pour une liste de caméras, et la liste des machines pour un relevé.
  for (const nom of ["Inventaire materiel - Site.csv", "Composants - Site.csv", "Evenements - Site.csv", "Chronologie - Site.csv", "machines.txt"]) assert.match(aIgnorer({ nom }) ?? "", /script/);
});

test("Inventaire PC : le matériel d'une machine physique", () => {
  const f = Object.fromEntries(ficheSysteme(srv)), p = Object.fromEntries(ficheSysteme(pc));
  assert.deepEqual([f["Matériel"], f["Barrettes"], f["BIOS"], f["N° de série"]], ['Dell Inc. PowerEdge "R740" \\x · rack', "2 × 16 Go DDR4, 14 emplacements libres", "2.12.2 du 15/03/2021", "0012345"]);
  assert.deepEqual([f["VM hébergées"], p["Écran"], p["Barrettes"]], ["VM-10, VM-VIEILLE (arrêtée)", "DELL P2419H · n° 7LWT · 2019", "2 × 16 Go DDR4"]);
  assert.match(f["Carte RAID"], /PERC H730.*iDRAC/);
  assert.ok(srv.disques.every((d) => !/SanDisk/.test(d.modele)), "la clé USB du script n'est pas du matériel");
  assert.ok(titres(srv).some((x) => /usé à 85 %/.test(x)) && titres(pc).includes("Pilote de la carte graphique absent"));
  const avec = (d: object) => titres({ ...sain, disques: [{ modele: "WD", type: "HDD", bus: "SATA", serie: "", taille: 4000, etat: "ok", usure: 0, heures: 0, ...d }] });
  assert.deepEqual(avec({}), titres({ ...sain, disques: [] }));
  assert.ok(avec({ heures: 50000 }).includes("Disque en marche depuis 5 ans : WD"));
  // Un fichier de la version 1.1 du script (sans « materiel ») se lit toujours.
  const { materiel, ...ancien } = JSON.parse(fichier("SRV-VIDEO"));
  assert.ok(materiel && lireInventaire(JSON.stringify(ancien)).materiel === null);
  assert.equal(lireInventaire(fichier("VM-10")).materiel, null, "rien pour une VM");
});

test("Inventaire PC : jours d'enregistrement, fiche et rapport", () => {
  // 16 To à 40 Mb/s : 16e12 × 8 / 40e6 = 3,2 millions de secondes = 37 jours.
  assert.equal(Math.floor(joursEnregistrement(srv, { nom: "A", cameras: 10, kbps: 40000 })!), 37);
  assert.equal(joursEnregistrement(pc, { nom: "A", cameras: 1, kbps: 4000 }), null);
  assert.ok(ficheSysteme(srv).some(([k, v]) => k === "Disque D:" && v === "300 Go libres sur 16 To (Video)"));
  const inv = analyser(rapprocherSystemes(CARTE, [srv], "Site").texte), b = analyserSecurite(inv, null, [srv]);
  assert.equal(b.systemes[0].switch, "SW-1 port 3");
  assert.ok(b.systemes[0].jours! > 300);
  assert.ok(b.pannes.some((p) => p.critique && p.cible === "SRV-VIDEO" && /Disque fatigué/.test(p.titre)));
  const rapport = rapportSecurite(b, { titre: "Site" });
  assert.match(rapport, /Serveurs et PC[\s\S]*300 Go \/ 16 To/);
  assert.ok(!rapport.includes("${"), "pas de code affiché tel quel");
  assert.ok(!/Serveurs et PC/.test(rapportSecurite(analyserSecurite(inv), { titre: "Site" })));
});

test("Inventaire PC : la synchro de l'heure, machine par machine", () => {
  const h = (x: object) => ({ ...sain, genre: "serveur" as const, heure: { mode: "NTP", serveur: "10.0.0.5", source: "10.0.0.5", synchro: "oui", muet: false, ecart: 0, reference: "PC-1", ...x } });
  assert.deepEqual(titres(h({})), []);
  assert.deepEqual(titres(h({ ecart: 185 })), ["Heure décalée de 3 min 5 s"]);
  assert.match(controlerSysteme(h({ ecart: 185 }), LE)[0].conseil, /Comparée à PC-1/);
  assert.deepEqual(titres(h({ synchro: "non", ecart: 7200 })), ["Heure non synchronisée, décalée de 2 h 0 min"]);
  assert.deepEqual(titres(h({ muet: true })), ["Heure : le serveur de temps ne répond pas"]);
  assert.deepEqual(titres(h({ synchro: "arrete" })), ["Service de temps arrêté"]);
  assert.match(controlerSysteme(h({ synchro: "non", mode: "NT5DS" }), LE)[0].conseil, /contrôleur de domaine/);
  assert.deepEqual(titres(h({ synchro: "", source: "" })), [], "à distance, l'écart suffit");
  // Une fiche enregistrée par une version d'avant n'a ni écart ni journaux.
  const vieux = { ...sain, heure: { serveur: "", source: "", synchro: "" }, journaux: undefined } as unknown as typeof sain;
  assert.deepEqual(titres(vieux), []); assert.equal(Object.fromEntries(ficheSysteme(vieux))["Synchro de l'heure"], "non vérifiée");
});

test("Inventaire PC : l'Observateur d'événements", () => {
  const t = titres(srv);
  for (const x of ["Base SQL pleine", "Adresse IP en double : 10.20.5.1 (l'autre appareil : AA-BB-CC-01-02-03)", "Service en échec 2 fois : Genetec Server", "3 arrêts brutaux", "2 erreurs de disque : disque 2"]) assert.ok(t.includes(x), x);
  assert.ok(!t.some((x) => /chrome|perdu/.test(x)), "un incident isolé sans rapport avec la vidéo n'est pas signalé");
  assert.ok(!/prenom\.nom/.test(fichier("SRV-VIDEO")), "aucun nom d'utilisateur recopié");
  assert.equal(Object.fromEntries(ficheSysteme(pc))["Observateur d'événements"], "aucune erreur en 30 jours");
  assert.match(Object.fromEntries(ficheSysteme({ ...srv, journaux: { jours: 30, lus: [], evenements: [] } }))["Observateur d'événements"], /non lu/);
});

test("Observateur d'événements : la gravité vient de seuils affichés, les mêmes que dans le script", () => {
  assert.deepEqual([0, 1, 2, 3, 5, 6, 50].map((n) => graviteDe("arret", n)), [null, "a-verifier", "a-verifier", "importante", "importante", "critique", "critique"]);
  assert.equal(texteSeuils("arret"), "à vérifier dès 1, important dès 3, critique dès 6");
  assert.equal(graviteDe("autre", 999), null, "une erreur inconnue n'est jamais classée grave");
  const l = lignesJournal(srv.journaux);
  assert.deepEqual([l[0].titre, l[0].gravite, l[0].seuils], ["Base SQL pleine", "critique", "critique dès 1"]);
  assert.deepEqual([l.at(-1)!.gravite, l.find((x) => /arrêts brutaux/.test(x.titre))!.gravite, l.find((x) => /Genetec Server/.test(x.titre))!.gravite], [null, "importante", "importante"]);
  const bat = readFileSync(new URL("../releve-switchs/Inventaire du PC.bat", import.meta.url), "utf8"), bloc = bat.slice(bat.indexOf("$Seuils = @{"), bat.indexOf("$Conseils = @{"));
  assert.deepEqual(Object.fromEntries([...bloc.matchAll(/'([a-z-]+)' *= (\d+), (\d+), (\d+)/g)].map((m) => [m[1], m.slice(2).map(Number)])), SEUILS);
  const r = rapportSecurite(analyserSecurite(analyser(CARTE), null, [srv]), { titre: "S" });
  assert.match(r, /Observateur d'événements[\s\S]*Critique<\/span>[\s\S]*Base SQL pleine[\s\S]*Log de Windows[\s\S]*PRIMARY[\s\S]*À partir de quand c'est grave[\s\S]*Décalage de l'heure/);
  assert.ok(!/undefined|NaN/.test(r));
});

test("Observateur d'événements : quand, combien de temps, pourquoi, et la log expliquée", () => {
  const l = lignesJournal(srv.journaux), ligne = (x: RegExp) => l.find((y) => x.test(y.titre))!;
  const c = ligne(/arrêts brutaux/).tableau!.lignes;
  assert.deepEqual(c[2].slice(0, 5), ["03/11/2026 à 08:10", "03/11/2026 à 08:15", "5 min", "Courant coupé, ou machine bloquée", "07:58 Erreur de disque (disque 2)"]);
  assert.deepEqual([c[1][0], c[1][3]], ["05/11/2026 à 14:30", "Bouton d'alimentation maintenu"], "date au format américain, avec ses marques invisibles");
  assert.match(c[0][3], /Écran bleu · 0x9f · DRIVER_POWER_STATE_FAILURE/); assert.match(c[0][5], /n'était pas prévu/);
  const g = ligne(/Service en échec 2 fois/).logs[0];
  assert.deepEqual([g.id, g.fois], [7034, ["09/11/2026 à 21:05", "08/11/2026 à 21:04"]]); assert.match(g.message, /Genetec Server s'est terminé/); assert.match(g.sens, /arrêté d'un coup/);
  assert.match(ligne(/Spouleur/).logs[0].sensCode, /pas répondu à temps/);
  assert.equal(sensEvenement("Microsoft-Windows-DistributedCOM", 10016) !== "", true); assert.equal(sensEvenement("Autre", 7034), "", "le même numéro chez une autre source n'est pas expliqué"); assert.equal(sensCode("Application Error", "0x1"), "");
  // Une fiche lue par un script d'avant : ni dates ni log, on le dit.
  const vieux = { jours: 30, lus: ["System"], evenements: [{ type: "arret", source: "EventLog", id: 6008, detail: "", nombre: 2, dernier: "2026-11-05T08:15:00" }] };
  assert.deepEqual([lignesJournal(vieux)[0].tableau, lignesJournal(vieux)[0].logs], [null, []]);
});

test("Observateur d'événements : un redémarrage voulu n'est pas une coupure", () => {
  const l = lignesJournal(srv.journaux), v = l.find((x) => /redémarrages voulus/.test(x.titre))!;
  assert.deepEqual([v.gravite, v.nombre], [null, 3]);
  assert.deepEqual(v.tableau!.lignes.map((x) => x[3]), ["Demandé par quelqu'un (Explorer.EXE), mais l'arrêt s'est bloqué et a été forcé", "Mise à jour de Windows (TrustedInstaller.exe)", "Demandé par quelqu'un (RuntimeBroker.exe)"]);
  assert.equal(l.find((x) => /pendant un redémarrage voulu/.test(x.titre))!.gravite, null, "Genetec lent à repartir après notre redémarrage : pas une panne");
});

test("Observateur d'événements : coupures communes, et toujours à la même heure", () => {
  const c = (debut: string): Coupure => ({ debut, retour: debut, cause: "inconnue", code: "", message: "", avant: [] }), j = (...x: string[]) => ({ jours: 30, lus: ["System"], evenements: [{ type: "arret", source: "", id: 41, detail: "", nombre: x.length, dernier: x[0] }], coupures: x.map(c) });
  assert.deepEqual(coupuresCommunes([{ nom: "A", journaux: j("2026-11-03T08:10:00", "2026-11-09T01:00:00") }, { nom: "B", journaux: j("2026-11-03T08:13:00") }, { nom: "C", journaux: null }]), [{ quand: "03/11/2026 à 08:10", machines: ["A", "B"] }]);
  assert.match(lignesJournal(j("2026-11-03T06:10:00", "2026-11-04T06:12:00", "2026-11-05T06:30:00"))[0].conseil, /3 fois sur 3 vers 6 h/);
  assert.ok(!/fois sur/.test(lignesJournal(j("2026-11-03T06:10:00", "2026-11-04T16:12:00", "2026-11-05T01:30:00"))[0].conseil));
});

test("Synchro de l'heure : switchs et machines dans le même tableau", () => {
  assert.equal(ntpDuReleve("SW# show ntp status\nClock is synchronized, stratum 4, reference is 10.0.0.5", "2026"), "oui 10.0.0.5");
  assert.equal(ntpDuReleve("*04:12:55.120 UTC Mon Mar 1 1993\nNo time source", "2026"), "non, horloge en 1993");
  assert.equal(ntpDuReleve("Mon Jan  1 04:12:55 1990", "2026"), "non, horloge en 1990");
  assert.equal(ntpDuReleve("NTP Server                   : 10.0.0.5  at stratum 2", "2026"), "oui 10.0.0.5");
  assert.equal(ntpDuReleve("  status: synchronized\n  synced-server: 10.0.0.5", "2026"), "oui 10.0.0.5");
  assert.equal(ntpDuReleve("SW# show version\nCisco IOS", "2026"), "", "un relevé d'avant ne dit rien");
  const inv = analyser("site S\nswitch SW-1 | 10.0.0.1 | marque=Cisco | ntp=oui 10.0.0.5\nswitch SW-2 | 10.0.0.2 | marque=Cisco | ntp=non, horloge en 1993\nswitch SW-3 | 10.0.0.3");
  const b = analyserSecurite(inv, null, [srv]), m = b.mesures.find((x) => x.id === "ntp")!;
  assert.deepEqual(b.heures.map((h) => [h.nom, h.etat]), [["SRV-VIDEO", "probleme"], ["SW-2", "probleme"], ["SW-1", "ok"], ["SW-3", "inconnu"]]);
  assert.equal(m.etat, "a-faire"); assert.match(m.constat, /2 machines .* sur 3/);
  assert.ok(m.elements.find((e) => e.cible === "SW-2")!.commandes[0].lignes.includes("ntp server 10.0.0.5"), "le serveur de temps que les autres suivent déjà");
  assert.match(rapportSecurite(b, { titre: "S" }), /Synchronisation de l'heure[\s\S]*horloge en 1993/);
  assert.equal(analyserSecurite(analyser("site S\nswitch SW-3 | 10.0.0.3")).mesures.find((x) => x.id === "ntp")!.etat, "a-verifier");
});
