import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { lireInventaire } from "../src/systeme.ts";

// Les scripts Windows, lancés pour de vrai sur un Windows simulé. Il faut PowerShell 7 (pwsh), sinon ces essais sont sautés.
const ici = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const DOSSIER = ici("../releve-switchs/"), INVENTAIRE = join(DOSSIER, "Inventaire du PC.bat");
const scripts = readdirSync(DOSSIER).filter((f) => f.endsWith(".bat")).map((f) => join(DOSSIER, f));
const pwsh = process.env.PWSH ?? "pwsh";
const skip = spawnSync(pwsh, ["-NoProfile", "-Command", "exit 0"]).status === 0 ? false : "PowerShell 7 (pwsh) absent";

/** Un dossier « Carto Réseau » neuf, avec un site ; effacé à la fin de l'essai. */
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
  const s = await a.lancer("serveur", "1|2|10.0.0.8-14, srv-eteint|DOM\\admin|faux|o|DOM\\admin|bon|o|local|bon|");
  assert.match(s, /Deux refus de suite/);
  assert.equal(s.split("10.0.0.9/DOM\\admin/rpc").length - 1, 2, "un essai par mot de passe, pas plus");
  assert.match(s, /10\.0\.0\.13\/DOM\\admin\/rpc 10\.0\.0\.13\/DOM\\admin\/winrm/);
  assert.ok(!/faux|bon\b/.test(a.fichiers().map(a.lire).join("")), "le mot de passe n'est écrit nulle part");
  const l = a.tableau("Inventaire materiel - Essai.csv"), type = Object.fromEntries(l.map((x) => [x[0], x[3]])), remarque = Object.fromEntries(l.map((x) => [x[0], x.at(-1)]));
  assert.deepEqual(type, { "10.0.0.14": "", "srv-eteint": "", "VM-9": "Physique", "VM-10": "Virtuelle (Hyper-V)", "VM-11": "Virtuelle (VMware)", "VM-12": "Virtuelle (Hyper-V)", "VM-13": "Virtuelle (Hyper-V)" });
  assert.match(remarque["10.0.0.14"]!, /Non lue/); assert.match(remarque["srv-eteint"]!, /Pas de réponse/);
  assert.deepEqual([...new Set(a.tableau("Composants - Essai.csv").map((x) => x[0]))], ["VM-9"], "pas de composants pour une VM");
});

test("Inventaire : plusieurs postes écrivent en même temps dans le même partage", { skip }, async (t) => {
  const a = atelier(t), noms = ["PC-1", "PC-2", "PC-3", "PC-4", "PC-5", "PC-6"];
  await Promise.all(noms.map((n) => a.lancer("poste", "1|1|", n)));
  assert.deepEqual(a.tableau("Inventaire materiel - Essai.csv").map((l) => l[0]), noms);
  assert.deepEqual([...new Set(a.tableau("Composants - Essai.csv").map((l) => l[0]))], noms);
});
