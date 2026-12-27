#!/usr/bin/env node
// Un faux plink.exe pour essayer « Relever les switchs.bat » sans switch (voir test/scripts.test.ts).
// Il rejoue les relevés d'exemple de test/fixtures/releves, commande par commande.
//   compte accepté : admin / secret          ETAT_SWITCHS : dossier où un switch retient que LLDP est activé
//   10.10.0.14 refuse tous les comptes       toute autre adresse sans relevé d'exemple : pas de réponse
import { appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

const dossier = new URL("../fixtures/releves/", import.meta.url), etat = process.env.ETAT_SWITCHS;
const args = process.argv.slice(2), ip = args.at(-1), apres = (o) => args[args.indexOf(o) + 1];
const fichier = readdirSync(dossier).find((f) => f.includes(`(${ip})`));
const finir = (texte, code = 1) => { process.stderr.write(texte + "\n"); process.exit(code); };

if (!fichier) finir("FATAL ERROR: Network error: Connection timed out");
if (args.includes("-v")) finir("Connected to " + ip + "\nRemote version: SSH-2.0-OpenSSH_7.4");
// Comme le vrai : une clé inconnue arrête la connexion avant l'envoi du mot de passe. Fichier « cle-changee » : le switch a été remplacé.
const cle = "SHA256:" + (existsSync(join(etat, "cle-changee")) ? "nouvelle" : "ancienne").padEnd(43, "0");
if (!args.includes("-hostkey")) finir(`The host key is not cached for this server:\n  ${ip} (port 22)\nThe server's ssh-ed25519 key fingerprint is:\n  ssh-ed25519 255 ${cle}\nConnection abandoned.`);
if (apres("-hostkey") !== cle) finir("FATAL ERROR: Host key did not appear in manually configured list");
appendFileSync(join(etat, "mots-de-passe.log"), `${ip} ${apres("-pw")}\n`);
if (ip === "10.10.0.14" || apres("-l") !== "admin" || apres("-pw") !== "secret") finir("Access denied\nFATAL ERROR: No supported authentication methods available");

const nom = fichier.replace(/ \(.*/, ""), reponses = new Map(), memoire = join(etat, ip);
let commande = "";
for (const ligne of readFileSync(new URL(encodeURIComponent(fichier), dossier), "utf8").split(/\r?\n/).slice(1)) {
  if (ligne.startsWith(nom + "# ")) reponses.set((commande = ligne.slice(nom.length + 2).trim()), []);
  else reponses.get(commande)?.push(ligne);
}
// SW-COEUR-2 : LLDP coupé tant que le script ne l'a pas activé
const sansLldp = () => nom === "SW-COEUR-2" && !existsSync(memoire);
let mode = "";
const invite = (texte = "") => process.stdout.write(`${texte}\r\n${nom}${mode}#`);
invite();
for await (const recu of createInterface({ input: process.stdin, crlfDelay: 0 })) {
  const c = recu.trim();
  appendFileSync(join(etat, "commandes.log"), `${ip} ${c}\n`);
  if (/^(exit|quit|logout)$/.test(c)) { if (!mode) break; mode = ""; invite(); continue; }
  if (/^configure/.test(c)) { mode = "(config)"; invite(); continue; }
  if (c === "end") { mode = ""; invite(); continue; }
  if (/^lldp (run|enable)$/.test(c) && mode) { writeFileSync(memoire, "actif"); invite(); continue; }
  if (/lldp/.test(c) && sansLldp()) { invite(`${c}\r\n% LLDP is not enabled`); continue; }
  if (/^show running-config/.test(c)) { invite([c, `hostname ${nom}`, "vlan 10", " name VIDEO", "interface 1", " description CAMERA", "end"].join("\r\n")); continue; }
  const r = reponses.get(c);
  invite(r ? [c, ...r].join("\r\n") : /^(terminal|no page|skip-page)/.test(c) ? c : `${c}\r\n% Invalid input detected at '^' marker.`);
}
process.exit(0);
