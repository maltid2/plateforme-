import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { lireInventaire } from "../src/systeme.ts";
import { relevesVersTexte } from "../src/releve.ts";

// Les scripts Windows, lancés pour de vrai sur un Windows simulé. Il faut PowerShell 7 (pwsh), sinon ces essais sont sautés.
const ici = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const DOSSIER = ici("../releve-switchs/"), INVENTAIRE = join(DOSSIER, "Inventaire du PC.bat");
const scripts = readdirSync(DOSSIER).filter((f) => f.endsWith(".bat")).map((f) => join(DOSSIER, f));
const pwsh = process.env.PWSH ?? "pwsh";
const skip = spawnSync(pwsh, ["-NoProfile", "-Command", "exit 0"]).status === 0 ? false : "PowerShell 7 (pwsh) absent";

/** Un dossier « Cartovigie » neuf, avec un site ; effacé à la fin de l'essai. */
function atelier(t: { after: (f: () => void) => void }) {
  const racine = mkdtempSync(join(tmpdir(), "carto-")), site = join(racine, "Sites", "Essai", "Inventaire PC");
  mkdirSync(join(racine, "Sites", "Essai"), { recursive: true });
  t.after(() => rmSync(racine, { recursive: true, force: true }));
  const lancer = (machine: string, reponses: string, nom = "") => new Promise<string>((ok, ko) => {
    execFile(pwsh, ["-NoProfile", "-File", ici("scripts/windows-simule.ps1"), "-Script", INVENTAIRE, "-Machine", machine, "-Reponses", reponses, "-Nom", nom],
      { env: { ...process.env, CARTO_ICI: racine }, timeout: 60000 }, (e, sortie, erreur) => (e || erreur ? ko(new Error(`${erreur}\n${sortie}`)) : ok(sortie)));
  });
  const lire = (f: string) => readFileSync(join(site, f), "utf8");
  const tableau = (f: string) => lire(f).replace(/^\uFEFF/, "").trim().split("\r\n").slice(1).map((l) => [...l.matchAll(/(?:^|;)(?:"((?:[^"]|"")*)")?/g)].map((m) => (m[1] ?? "").replace(/""/g, '"')));
  return { lancer, lire, tableau, fichiers: () => readdirSync(site) };
}

test("Scripts : fins de ligne Windows, sans quoi le .bat ne démarre pas", () => {
  for (const f of scripts) assert.ok(!/[^\r]\n/.test(readFileSync(f, "utf8")), f);
});

test("Scripts : le même affichage partout", () => {
  const bloc = (f: string) => /# -+ affichage commun : début[\s\S]*?# -+ affichage commun : fin/.exec(readFileSync(f, "utf8"))?.[0];
  assert.ok(bloc(scripts[0]!));
  for (const f of scripts) assert.equal(bloc(f), bloc(scripts[0]!), f);
});

test("Scripts : syntaxe PowerShell", { skip }, () => {
  assert.equal(spawnSync(pwsh, ["-NoProfile", "-File", ici("scripts/syntaxe.ps1"), ...scripts], { encoding: "utf8" }).stdout.trim(), "");
});

test("Inventaire : ce PC, et l'outil relit exactement ce que le script écrit", { skip }, async (t) => {
  const a = atelier(t);
  await a.lancer("serveur", "1|1|"); await a.lancer("poste", "1||");
  for (const nom of ["SRV-VIDEO", "PC-GARDE"]) {
    const f = `Inventaire PC - ${nom}.json`, sansDate = (s: string) => ({ ...lireInventaire(s), date: "", site: "" });
    assert.deepEqual(sansDate(a.lire(f)), sansDate(readFileSync(ici(`fixtures/inventaire/${f}`), "utf8")));
  }
  assert.deepEqual(a.tableau("Inventaire materiel - Essai.csv").map((l) => l[0]), ["PC-GARDE", "SRV-VIDEO"]);
  assert.ok(!/USB|SanDisk/.test(a.lire("Composants - Essai.csv")), "pas de clé USB");
  assert.match(a.lire("Composants - Essai.csv"), /"=""00001231"""/, "un numéro en chiffres reste un texte dans Excel");
});

test("Inventaire : plusieurs machines, comptes refusés, WinRM en secours", { skip }, async (t) => {
  const a = atelier(t);
  const s = await a.lancer("serveur", "1|2|10.0.0.8-14, srv-eteint||DOM\\admin|faux|o|DOM\\admin|bon|o|local|bon|");
  assert.match(s, /Deux refus de suite/);
  assert.equal(s.split("10.0.0.9/DOM\\admin/rpc").length - 1, 2, "un essai par mot de passe, pas plus");
  assert.match(s, /10\.0\.0\.13\/DOM\\admin\/rpc 10\.0\.0\.13\/DOM\\admin\/winrm/);
  assert.ok(!/faux|bon\b/.test(a.fichiers().map(a.lire).join("")), "le mot de passe n'est écrit nulle part");
  const l = a.tableau("Inventaire materiel - Essai.csv"), type = Object.fromEntries(l.map((x) => [x[0], x[3]])), remarque = Object.fromEntries(l.map((x) => [x[0], x.at(-1)]));
  assert.deepEqual(type, { "10.0.0.14": "", "srv-eteint": "", "VM-9": "Physique", "VM-10": "Virtuelle (Hyper-V)", "VM-11": "Virtuelle (VMware)", "VM-12": "Virtuelle (Hyper-V)", "VM-13": "Virtuelle (Hyper-V)" });
  assert.match(s, /Synchro de l'heure +3 à corriger sur 5 : VM-9, VM-11, VM-12/); assert.match(s, /DÉCALÉE de 3 min 05 s/);
  assert.match(s, /Ce PC a servi de référence/); assert.match(s, /Événements CRITIQUES +3 machine\(s\) : VM-9, VM-11, VM-12/);
  const ev = a.tableau("Evenements - Essai.csv").filter((x) => x[0] === "VM-9");
  assert.deepEqual(ev[0]!.slice(1, 5), ["CRITIQUE", "Base SQL pleine", "", "1"]); assert.equal(ev.at(-1)![1], "Information");
  assert.ok(ev.some((x) => x[2] === "Arrêt brutal" && x[1] === "Important" && x[6] === "à vérifier dès 1, important dès 3, critique dès 6"));
  const dates = a.tableau("Chronologie - Essai.csv").filter((x) => x[0] === "VM-9"), rang = (x: string[]) => x[1]!.split("/").reverse().join("") + x[2];
  assert.deepEqual(dates.map(rang), dates.map(rang).sort().reverse(), "le plus récent en haut");
  assert.deepEqual(dates.filter((x) => x[6] === "Arrêt brutal").map((x) => x.slice(1, 5)), [["12/11/2026", "03:16", "12/11/2026 03:19", "3 min 00 s"], ["05/11/2026", "14:30", "05/11/2026 14:32", "1 min 48 s"], ["03/11/2026", "08:10", "03/11/2026 08:15", "5 min 00 s"]]);
  assert.deepEqual(dates.filter((x) => x[6] === "Redémarrage voulu").map((x) => x[1]), ["20/11/2026", "18/11/2026", "15/11/2026"]);
  assert.ok(dates.every((x) => !/^[=+@-]/.test(x[11]!)), "une log ne devient pas une formule Excel");
  assert.ok(a.tableau("Chronologie - Essai.csv").some((x) => x[0] === "VM-12"), "textes trop longs à préparer : lue sans eux");
  const journaux = (n: number) => lireInventaire(a.lire(`Inventaire PC - VM-${n}.json`)).journaux!;
  assert.deepEqual([journaux(9).lus.length, journaux(10).evenements.length, journaux(13).lus.length], [2, 0, 0], "lus, sans erreur, refusés");
  assert.ok(!/prenom|Secret123|S-1-5-21|client\.example/.test(a.fichiers().map(a.lire).join("")), "aucun nom d'utilisateur recopié des journaux");
  assert.match(remarque["10.0.0.14"]!, /Non lue/); assert.match(remarque["srv-eteint"]!, /Pas de réponse/);
  assert.deepEqual([...new Set(a.tableau("Composants - Essai.csv").map((x) => x[0]))], ["VM-9"], "pas de composants pour une VM");
});

test("Inventaire : plusieurs postes écrivent en même temps dans le même partage", { skip }, async (t) => {
  const a = atelier(t), noms = ["PC-1", "PC-2", "PC-3", "PC-4", "PC-5", "PC-6"];
  await Promise.all(noms.map((n) => a.lancer("poste", "1|1|", n)));
  assert.deepEqual(a.tableau("Inventaire materiel - Essai.csv").map((l) => l[0]), noms);
  assert.deepEqual([...new Set(a.tableau("Composants - Essai.csv").map((l) => l[0]))], noms);
});

test("Relevé des switchs : LLDP activé là où il est coupé, échecs repris, mots de passe jamais écrits", { skip }, async (t) => {
  const racine = mkdtempSync(join(tmpdir(), "carto-")), site = join(racine, "Sites", "Essai"), etat = join(racine, "etat");
  mkdirSync(site, { recursive: true }); mkdirSync(etat);
  t.after(() => rmSync(racine, { recursive: true, force: true }));
  symlinkSync(ici("scripts/plink-simule.mjs"), join(racine, "plink.exe"));
  writeFileSync(join(site, "switchs.txt"), "# switchs\n10.10.0.2 cœur\n10.10.0.12\n10.10.0.14\n10.10.0.2\n10.10.0.50\n");
  const lancer = (reponses: string) => new Promise<string>((ok, ko) => {
    execFile(pwsh, ["-NoProfile", "-File", ici("scripts/switchs-simules.ps1"), "-Script", join(DOSSIER, "Relever les switchs.bat"), "-Reponses", reponses],
      { env: { ...process.env, CARTO_ICI: racine, TEMP: racine, ETAT_SWITCHS: etat }, timeout: 90000 }, (e, sortie, erreur) => (e || erreur ? ko(new Error(`${erreur}\n${sortie}`)) : ok(sortie)));
  });
  const commandes = (ip: string) => readFileSync(join(etat, "commandes.log"), "utf8").split("\n").filter((l) => l.startsWith(ip + " ")).map((l) => l.slice(ip.length + 1));

  // Lecture seule : LLDP reste coupé, et rien n'est tapé en mode configuration.
  const s1 = await lancer("1|admin|mot-faux|||N|10.10.0.2|||");
  assert.match(s1, /1\/1 +10\.10\.0\.2 +ÉCHEC/); assert.ok(!existsSync(join(etat, "commandes.log")));
  // Un bon identifiant ajouté depuis le bilan : l'échec est repris.
  const s2 = await lancer("||N|10.10.0.2||I|admin|secret|||");
  assert.match(s2, /10\.10\.0\.2 +OK +SW-COEUR-2/); assert.match(s2, /LLDP coupé/);
  assert.ok(!commandes("10.10.0.2").some((c) => /^conf|^lldp (run|enable)|^write/.test(c)), "lecture seule");

  const s3 = await lancer("||||||");
  assert.match(s3, /Switchs +4\b/, "une IP en double n'est relevée qu'une fois");
  assert.match(s3, /Second passage/); assert.match(s3, /Relevés +2 sur 4/); assert.match(s3, /À revoir +10\.10\.0\.14, 10\.10\.0\.50/);
  assert.ok(commandes("10.10.0.2").includes("lldp run")); assert.ok(!commandes("10.10.0.2").includes("write memory"), "activé sans enregistrer");

  // Un autre appareil répond à l'adresse du switch : rien ne lui est envoyé tant qu'on ne l'a pas accepté.
  const envois = () => readFileSync(join(etat, "mots-de-passe.log"), "utf8").split("\n").length;
  writeFileSync(join(etat, "cle-changee"), ""); const avant = envois();
  const s4 = await lancer("||N|10.10.0.12||||");
  assert.match(s4, /ÉCHEC/); assert.match(s4, /clé SSH du switch a changé/); assert.equal(envois(), avant);
  assert.match(await lancer("||N|10.10.0.12||C||"), /10\.10\.0\.12 +OK +SW-PARKING/);

  // L'outil relit ce que le script écrit.
  const logs = join(site, "Log Switch"), lus = readdirSync(logs).filter((f) => /\)\.txt$/.test(f));
  assert.deepEqual(lus.sort(), ["SW-COEUR-2 (10.10.0.2).txt", "SW-PARKING (10.10.0.12).txt"]);
  const { texte } = relevesVersTexte(lus.map((nom) => ({ nom, texte: readFileSync(join(logs, nom), "utf8") })));
  assert.match(texte, /SW-COEUR-2/); assert.match(texte, /SW-PARKING/);
  const ecrits = [logs, join(site, "Config Switch")].flatMap((d) => readdirSync(d).map((f) => readFileSync(join(d, f), "utf8"))).join("");
  assert.ok(!/mot-faux|secret/.test(ecrits), "aucun mot de passe dans les fichiers du site");
});
