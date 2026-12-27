/**
 * Ce qui a changé sur un site entre deux relevés.
 *
 * À chaque import (relevé des switchs, inventaire des PC), on garde une
 * « photo » : qui est branché où, les câbles entre switchs, le matériel des
 * machines. Deux photos se comparent.
 *
 * Règle importante : ce qui n'a pas pu être vu n'est jamais dit « disparu ».
 * Si un switch n'a pas été relevé une des deux fois, ses équipements ne sont
 * pas comparés, et c'est écrit.
 */
import { branchement, macSimple } from "./genetec.ts";
import type { Equipement, Genre, Inventaire } from "./saisie.ts";
import { barrettesDe, type Systeme } from "./systeme.ts";

type Appareil = { nom: string; genre: Genre; ip?: string; mac?: string; modele?: string; serie?: string; firmware?: string; sw?: string; port?: string; vlan?: string; /** Switch dont le relevé a donné ses ports. */ releve?: true };
type Lien = { a: string; pa?: string; b: string; pb?: string; vlans?: string };
type Machine = { nom: string; macs: string[]; date: string; windows: string; memoire: number; barrettes?: string; disques: { id: string; nom: string; etat: string }[]; services: { nom: string; marche: boolean }[] };
export type Photo = { /** « 2026-11-13 00:47 », heure du poste. */ date: string; /** Date du relevé des switchs, "" s'il n'y en a pas. */ reseau: string; appareils: Appareil[]; liens: Lien[]; machines: Machine[] };

export type GraviteChangement = "important" | "a-verifier" | "info";
export type Changement = { gravite: GraviteChangement; famille: "Équipements" | "Switchs" | "Câbles" | "Serveurs et PC"; quoi: string; nom: string; avant: string; apres: string; conseil: string };
export type Comparaison = { changements: Changement[]; /** Ce qui n'a pas pu être comparé, et pourquoi. */ nonCompares: string[] };

/** Photos gardées par site : la première (mise en service) et les plus récentes. */
const PHOTOS_MAX = 5;
const RESEAU = new Set<Genre>(["switch", "passerelle", "parefeu"]);
const kv = (e: Equipement, k: string) => e.kv.find(([c]) => c.toLowerCase() === k)?.[1] ?? "";
const ip = (e: Equipement) => e.ip?.split("/")[0] ?? "";
const plier = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
/** Sans les champs vides : ces photos sont gardées dans le navigateur, où la place est comptée. */
const net = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v !== undefined)) as T;

/** Une date → « 2026-11-13 00:47 », à l'heure du poste. */
function horodater(d: Date): string {
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`;
}
/** « 2026-11-13 00:47 » → « 13/11/2026 à 00:47 ». */
export const dateLisible = (d: string) => d.replace(/^(\d{4})-(\d\d)-(\d\d)(?: (\d\d:\d\d))?.*$/, (_, a, m, j, h) => `${j}/${m}/${a}${h ? ` à ${h}` : ""}`);
/** Date du relevé des switchs le plus récent de cette carte, "" s'il n'y en a pas. */
export const dateReleve = (inv: Inventaire) => inv.equipements.map((e) => kv(e, "releve-date")).sort().at(-1) ?? "";
export const aUnReleve = (inv: Inventaire) => inv.equipements.some((e) => e.genre === "switch" && kv(e, "ports-relevés"));

/** `secours` : la date à retenir pour une carte dont le relevé, ancien, n'avait pas la sienne. */
export function photographier(inv: Inventaire, systemes: Systeme[] | undefined, secours: Date): Photo {
  const branche = branchement(inv), genre = new Map(inv.equipements.map((e) => [e.nom, e.genre]));
  const reseau = aUnReleve(inv) ? dateReleve(inv) || horodater(secours) : "";
  const machines = (systemes ?? []).map((s): Machine => ({
    nom: s.nom, macs: s.cartes.map((c) => c.mac).filter(Boolean), date: s.date, windows: s.windows, memoire: s.memoire,
    ...(s.materiel ? { barrettes: barrettesDe(s.materiel) } : {}),
    // Le disque d'une VM est un fichier : son « matériel » n'a pas de sens.
    disques: s.virtuel ? [] : s.disques.map((d) => ({ id: d.serie || `${d.modele} ${d.taille}`, nom: d.modele || "modèle inconnu", etat: d.etat })),
    services: s.video.filter((v) => v.auto).map((v) => ({ nom: v.nom, marche: v.marche })),
  }));
  const dates = [reseau, ...machines.map((m) => new Date(m.date)).filter((d) => !Number.isNaN(d.getTime())).map(horodater)];
  return {
    date: dates.sort().at(-1) || horodater(secours), reseau,
    appareils: inv.equipements.map((e) => {
      const b = RESEAU.has(e.genre) ? {} : branche(e);
      return net<Appareil>({ nom: e.nom, genre: e.genre, ip: ip(e), mac: macSimple(kv(e, "mac")), modele: e.infos[0], serie: kv(e, "serie"), firmware: kv(e, "firmware"),
        sw: b.switch, port: b.port, vlan: b.switch ? kv(e, "vlan") : "", releve: kv(e, "ports-relevés") ? true : undefined });
    }),
    liens: inv.liaisons.filter((l) => RESEAU.has(genre.get(l.a)!) && RESEAU.has(genre.get(l.b)!)).map((l) => net<Lien>({ a: l.a, pa: l.portA, b: l.b, pb: l.portB, vlans: l.vlans })),
    machines,
  };
}

/**
 * Range une photo avec les précédentes. Le même relevé réimporté, ou complété par l'inventaire
 * des PC, remplace sa photo au lieu d'en ajouter une.
 */
export function ajouterPhoto(avant: Photo[] | undefined, p: Photo): Photo[] {
  const h = [...(avant ?? [])], der = h.at(-1);
  const memeReleve = der && (!der.reseau || der.reseau === p.reseau);
  const memesMachines = der?.machines.every((m) => p.machines.find((x) => plier(x.nom) === plier(m.nom))?.date === m.date);
  const i = memeReleve && memesMachines ? h.length - 1 : h.findIndex((x) => x.reseau === p.reseau && x.date === p.date);
  if (i >= 0) h[i] = p; else h.push(p);
  h.sort((a, b) => a.date.localeCompare(b.date));
  while (h.length > PHOTOS_MAX) h.splice(1, 1);
  return h;
}

/* ---------------- comparer ---------------- */
const ORDRE: GraviteChangement[] = ["important", "a-verifier", "info"];
const FAMILLES: Changement["famille"][] = ["Switchs", "Câbles", "Équipements", "Serveurs et PC"];
const VIDEO = new Set<Genre>(["camera", "nvr", "serveur", "nas"]);
const ou = (d: Appareil) => (d.sw ? `${d.sw}${d.port ? ` port ${d.port}` : ""}` : "");
const fiche = (d: Appareil) => [d.modele, d.ip].filter(Boolean).join(" · ");

export function comparer(avant: Photo, apres: Photo): Comparaison {
  const changements: Changement[] = [], nonCompares: string[] = [];
  const dire = (gravite: GraviteChangement, famille: Changement["famille"], quoi: string, nom: string, a: string, b: string, conseil = "") => changements.push({ gravite, famille, quoi, nom, avant: a, apres: b, conseil });
  // Sans relevé des switchs d'un des deux côtés, le réseau ne se compare pas (les machines, si).
  if (avant.reseau && apres.reseau) comparerReseau(avant, apres, dire, nonCompares);
  comparerMachines(avant.machines, apres.machines, dire);
  changements.sort((a, b) => ORDRE.indexOf(a.gravite) - ORDRE.indexOf(b.gravite) || FAMILLES.indexOf(a.famille) - FAMILLES.indexOf(b.famille)
    || a.quoi.localeCompare(b.quoi, "fr") || a.nom.localeCompare(b.nom, "fr", { numeric: true }));
  return { changements, nonCompares };
}

type Dire = (gravite: GraviteChangement, famille: Changement["famille"], quoi: string, nom: string, avant: string, apres: string, conseil?: string) => void;

function comparerReseau(avant: Photo, apres: Photo, dire: Dire, nonCompares: string[]) {
  /* ---- switchs : retrouvés par leur nom, sinon leur numéro de série (renommés) ---- */
  const swAvant = avant.appareils.filter((d) => RESEAU.has(d.genre)), swApres = apres.appareils.filter((d) => RESEAU.has(d.genre));
  const suite = new Map<string, Appareil>();
  for (const s of swAvant) {
    const x = swApres.find((y) => y.nom === s.nom) ?? (s.serie ? swApres.find((y) => y.serie === s.serie) : undefined);
    if (x) suite.set(s.nom, x);
  }
  const nouveauNom = (nom: string) => suite.get(nom)?.nom ?? nom;
  const releveAvant = new Set(swAvant.filter((s) => s.releve).map((s) => nouveauNom(s.nom)));
  const releveApres = new Set(swApres.filter((s) => s.releve).map((s) => s.nom));
  /** Relevé les deux fois : ce qui y est branché peut se comparer. */
  const sur = (sw?: string) => !!sw && releveAvant.has(sw) && releveApres.has(sw);

  for (const s of swAvant) {
    const x = suite.get(s.nom);
    if (s.releve && !x?.releve) {
      const n = avant.appareils.filter((d) => d.sw === s.nom).length;
      dire(x ? "a-verifier" : "important", "Switchs", x ? "Pas relevé cette fois" : "Switch plus vu", s.nom, fiche(s), x ? "vu par ses voisins" : "",
        x ? "Le relever à nouveau : identifiant refusé, ou relevé incomplet." : "Éteint, débranché, ou oublié dans la liste du relevé : à vérifier d'abord.");
      if (n) nonCompares.push(`${s.nom} n'a pas été relevé cette fois : ${n > 1 ? `ses ${n} équipements ne sont pas comparés` : "son équipement n'est pas comparé"}.`);
    }
    if (!x) continue;
    if (s.serie && x.serie && s.serie !== x.serie) dire("a-verifier", "Switchs", "Switch remplacé", x.nom, `n° ${s.serie}`, `n° ${x.serie}`, "Vérifier que sa configuration a bien été reprise.");
    if (x.nom !== s.nom) dire("info", "Switchs", "Switch renommé", x.nom, s.nom, x.nom);
    if (s.ip && x.ip && s.ip !== x.ip) dire("a-verifier", "Switchs", "IP du switch changée", x.nom, s.ip, x.ip);
    if (s.firmware && x.firmware && s.firmware !== x.firmware) dire("info", "Switchs", "Firmware changé", x.nom, s.firmware, x.firmware);
  }
  for (const s of swApres) {
    if (!s.releve || releveAvant.has(s.nom)) continue;
    dire("info", "Switchs", "Switch relevé pour la première fois", s.nom, "", fiche(s));
    const n = apres.appareils.filter((d) => d.sw === s.nom).length;
    if (n) nonCompares.push(`${s.nom} n'était pas relevé avant : ${n > 1 ? `ses ${n} équipements ne comptent pas comme nouveaux` : "son équipement ne compte pas comme nouveau"}.`);
  }

  /* ---- équipements : par MAC, sinon par nom, sinon par IP (jamais contre une autre MAC) ---- */
  const finaux = (p: Photo) => p.appareils.filter((d) => !RESEAU.has(d.genre));
  const restants = new Set(finaux(apres));
  const prendre = (d: Appareil, meme: (x: Appareil) => boolean) => {
    const x = [...restants].find((y) => meme(y) && (!d.mac || !y.mac || d.mac === y.mac));
    if (x) restants.delete(x);
    return x;
  };
  const paires = new Map<Appareil, Appareil>(), avantFinaux = finaux(avant);
  const passes: ((d: Appareil) => Appareil | undefined)[] = [
    (d) => (d.mac ? prendre(d, (y) => y.mac === d.mac) : undefined), (d) => prendre(d, (y) => y.nom === d.nom), (d) => (d.ip ? prendre(d, (y) => y.ip === d.ip) : undefined)];
  for (const passe of passes) for (const d of avantFinaux) if (!paires.has(d)) { const x = passe(d); if (x) paires.set(d, x); }

  for (const d of avantFinaux) {
    const x = paires.get(d), sw = d.sw && nouveauNom(d.sw);
    if (!d.sw) {
      if (x?.sw && sur(x.sw)) dire("info", "Équipements", "De nouveau vu", x.nom, "", ou(x));
      continue;
    }
    if (!x?.sw) {
      if (!sur(sw)) continue;
      const autre = [...restants].find((y) => y.sw === sw && y.port === d.port && y.genre === d.genre);
      if (autre) {
        restants.delete(autre);
        dire("a-verifier", "Équipements", "Remplacé par un autre", autre.nom === d.nom ? d.nom : `${d.nom} → ${autre.nom}`, fiche(d) || d.mac || "", fiche(autre) || autre.mac || "", "Normal après un remplacement. Sinon, quelqu'un a branché autre chose sur ce port.");
      } else dire(VIDEO.has(d.genre) ? "important" : "info", "Équipements", "Plus vu sur le réseau", x?.nom ?? d.nom, ou({ ...d, sw }), "", VIDEO.has(d.genre) ? "Éteint, débranché ou en panne : contrôler ce port." : "");
      continue;
    }
    if (sur(sw) && sur(x.sw) && (sw !== x.sw || (d.port && x.port && d.port !== x.port))) dire("a-verifier", "Équipements", sw === x.sw ? "A changé de port" : "A changé de switch", x.nom, ou({ ...d, sw }), ou(x), "Vérifier le VLAN et l'étiquette du nouveau port.");
    if (d.ip && x.ip && d.ip !== x.ip) dire(VIDEO.has(d.genre) ? "a-verifier" : "info", "Équipements", "IP changée", x.nom, d.ip, x.ip, VIDEO.has(d.genre) ? "Le logiciel vidéo doit connaître la nouvelle adresse." : "");
    if (d.vlan && x.vlan && d.vlan !== x.vlan) dire("a-verifier", "Équipements", "VLAN changé", x.nom, `VLAN ${d.vlan}`, `VLAN ${x.vlan}`, "Voulu ? Sinon, remettre le port dans son VLAN.");
  }
  for (const x of restants) if (sur(x.sw)) dire("info", "Équipements", "Nouveau", x.nom, "", [ou(x), fiche(x)].filter(Boolean).join(" · "));

  /* ---- câbles entre switchs ---- */
  type L = { pa: string; pb: string; vlans: string };
  const parPaire = (liens: Lien[], nom: (n: string) => string) => {
    const m = new Map<string, L[]>();
    for (const l of liens) {
      const a = nom(l.a), b = nom(l.b), droit = a < b, k = droit ? `${a}§${b}` : `${b}§${a}`;
      m.set(k, [...(m.get(k) ?? []), { pa: (droit ? l.pa : l.pb) ?? "", pb: (droit ? l.pb : l.pa) ?? "", vlans: l.vlans ?? "" }]);
    }
    return m;
  };
  const la = parPaire(avant.liens, nouveauNom), lb = parPaire(apres.liens, (n) => n);
  const ports = (l: L) => `port ${l.pa || "?"} ↔ port ${l.pb || "?"}`;
  for (const k of new Set([...la.keys(), ...lb.keys()])) {
    const [a, b] = k.split("§"), nom = `${a} ↔ ${b}`;
    if (!sur(a) && !sur(b)) continue;
    // Le nom d'un port n'est fiable que du côté d'un switch relevé les deux fois.
    const meme = (x: L, y: L) => (sur(a) && !!x.pa && x.pa === y.pa) || (sur(b) && !!x.pb && x.pb === y.pb);
    const nouveaux = [...(lb.get(k) ?? [])], perdus: L[] = [];
    for (const x of la.get(k) ?? []) {
      const i = nouveaux.findIndex((y) => meme(x, y));
      if (i < 0) { perdus.push(x); continue; }
      const [y] = nouveaux.splice(i, 1);
      if (x.vlans && y.vlans && x.vlans !== y.vlans) dire("a-verifier", "Câbles", "VLAN du câble modifiés", nom, `VLAN ${x.vlans}`, `VLAN ${y.vlans}`, "Un VLAN retiré coupe tout ce qui passe par ce câble.");
    }
    for (const x of perdus) {
      const y = nouveaux.shift();
      if (y) dire("a-verifier", "Câbles", "Câble changé de port", nom, ports(x), ports(y));
      else dire("important", "Câbles", "Câble en moins", nom, ports(x), "", (lb.get(k)?.length ?? 0) ? "Le lien de secours ou l'agrégat est incomplet." : "Débranché ou coupé : contrôler les deux bouts.");
    }
    for (const y of nouveaux) dire("info", "Câbles", "Câble ajouté", nom, "", ports(y));
  }
}

function comparerMachines(avant: Machine[], apres: Machine[], dire: Dire) {
  // Par le nom, sinon par une carte réseau (machine renommée) ; une machine d'avant ne sert qu'une fois.
  const suite = new Map<Machine, Machine>(), prises = new Set<Machine>();
  for (const meme of [(x: Machine, y: Machine) => plier(x.nom) === plier(y.nom), (x: Machine, y: Machine) => x.macs.some((k) => y.macs.includes(k))]) {
    for (const y of apres) {
      const x = suite.has(y) ? undefined : avant.find((m) => !prises.has(m) && meme(m, y));
      if (x) { suite.set(y, x); prises.add(x); }
    }
  }
  for (const y of apres) {
    const x = suite.get(y);
    if (!x) { if (avant.length) dire("info", "Serveurs et PC", "Machine inventoriée pour la première fois", y.nom, "", y.windows); continue; }
    if (x.date === y.date) continue;   // pas relue depuis
    const f = "Serveurs et PC" as const;
    if (x.nom !== y.nom) dire("info", f, "Machine renommée", y.nom, x.nom, y.nom);
    if (x.windows && y.windows && x.windows !== y.windows) dire("info", f, "Windows changé", y.nom, x.windows, y.windows);
    if (x.memoire && y.memoire && x.memoire !== y.memoire) {
      const moins = y.memoire < x.memoire;
      dire(moins ? "important" : "info", f, moins ? "Mémoire en moins" : "Mémoire ajoutée", y.nom, x.barrettes ?? `${x.memoire} Go`, y.barrettes ?? `${y.memoire} Go`, moins ? "Barrette retirée ou en panne." : "");
    }
    for (const d of x.disques) {
      const e = y.disques.find((k) => k.id === d.id);
      if (!e) dire("important", f, "Disque en moins", y.nom, `${d.nom} (${d.id})`, "", "Retiré, remplacé ou en panne.");
      else if (d.etat !== e.etat && (e.etat === "panne" || e.etat === "attention")) dire("important", f, "Disque qui se dégrade", y.nom, d.etat === "ok" ? "bon" : d.etat || "inconnu", e.etat === "panne" ? "en panne" : "fatigué", `Préparer le remplacement : ${d.nom}.`);
    }
    for (const e of y.disques) if (!x.disques.some((d) => d.id === e.id)) dire("info", f, "Disque ajouté", y.nom, "", `${e.nom} (${e.id})`);
    for (const s of y.services) if (!s.marche && x.services.find((v) => v.nom === s.nom)?.marche) dire("important", f, "Service vidéo arrêté", y.nom, `${s.nom} en marche`, "arrêté", "Le relancer, puis lire le journal d'événements de Windows.");
  }
}

/** « Plus vu sur le réseau : CAM-1, CAM-2 ; Câble en moins : SW-1 ↔ SW-2 ; 4 autres changements ». */
export function resumer(c: Changement[], groupesMax = 4): string {
  const g = new Map<string, string[]>();
  c.filter((x) => x.gravite !== "info").forEach((x) => g.set(x.quoi, [...(g.get(x.quoi) ?? []), x.nom]));
  const dits = [...g].slice(0, groupesMax), reste = c.length - dits.reduce((n, [, l]) => n + l.length, 0);
  return [...dits.map(([q, l]) => `${q} : ${l.slice(0, 4).join(", ")}${l.length > 4 ? ` et ${l.length - 4} de plus` : ""}`),
    ...(reste ? [`${reste} ${dits.length ? (reste > 1 ? "autres changements" : "autre changement") : `changement${reste > 1 ? "s" : ""} sans gravité`}`] : [])].join(" ; ");
}
