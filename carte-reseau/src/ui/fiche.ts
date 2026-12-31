/**
 * La fiche d'un équipement, ancrée à droite de la vue : son image, ce qui ne
 * va pas, le chemin jusqu'à la sortie du site (dépannage), ses détails, la
 * mini-façade des ports et ses câbles. En bas, « Voir le port » ouvre la baie
 * sur le port où il est branché. En visionneuse, sans les modifications.
 */
import { APPARENCE, COULEUR_TRUNK } from "../apparence.ts";
import type { LigneJournal } from "../journaux.ts";
import { ligneJournal } from "../vueJournaux.ts";
import { coupureCsv, type Cible, type Coupure } from "../coupure.ts";
import type { Disposition } from "../disposition.ts";
import { A_FACADE, cheminPasserelle, lirePort } from "../facade.ts";
import { chezLeClient, GENRES, LIBELLE_CLE, MEDIAS, type Equipement, type Inventaire, type Liaison } from "../saisie.ts";
import { imageGrande, materielDe } from "../materiel.ts";
import { icone } from "./icones.ts";
import { dateDuJour, nomFichier, pl, telecharger } from "./outils.ts";

export type ContexteFiche = {
  eq: Equipement | null; inv: Inventaire; disp: Disposition; lectureSeule: boolean;
  choisir: (nom: string | null, centrer?: boolean) => void;
  modifier: (nom: string) => void;
  supprimer: (nom: string) => void;
  editerLien: (l: Liaison) => void;
  supprimerLien: (l: Liaison) => void;
  versLigne: (n: number) => void;
  /** Lignes de plus sous l'emplacement (état Genetec, port en direct). */
  suivi: [string, string][];
  /** L'Observateur d'événements de la machine, à déplier. */
  evenements: LigneJournal[];
  /** Ce qu'il faut regarder : hors ligne à l'export, enregistrement en défaut… */
  etat: { titre: string; texte: string } | null;
  /** Ouvre la baie sur ce port ; `vers` : ce qui y est branché. */
  voirPort: (sw: string, port: string, vers: string) => void;
  situer: (nom: string) => void;
  /** « Si je débranche ça ? » : la simulation en cours, et de quoi la lancer. */
  coupure: Coupure | null;
  couper: (c: Cible | null) => void;
};

/** Le port à montrer dans la baie : celui du switch où l'équipement est branché, ou la remontée d'un switch. */
export function portDe(e: Equipement, inv: Inventaire, disp: Disposition): { sw: string; port: string; vers: string } | null {
  const ch = cheminPasserelle(e.nom, inv), voisin = ch?.sauts[0];
  const bouts = inv.liaisons.filter((l) => l.a === e.nom || l.b === e.nom)
    .map((l) => (l.a === e.nom ? { autre: l.b, sonPort: l.portB, monPort: l.portA } : { autre: l.a, sonPort: l.portA, monPort: l.portB }))
    .sort((x, y) => Number(y.autre === voisin) - Number(x.autre === voisin));
  if (disp.facades.has(e.nom)) { const b = bouts.find((x) => x.monPort); return b ? { sw: e.nom, port: b.monPort!, vers: b.autre } : null; }
  const b = bouts.find((x) => x.sonPort && disp.facades.has(x.autre));
  return b ? { sw: b.autre, port: b.sonPort!, vers: e.nom } : null;
}

/** Le résultat de « Si je débranche ça ? » : ce qui tombe, puis la liste, chaque nom cliquable. */
function blocCoupure(c: Coupure, ctx: ContexteFiche): HTMLElement {
  const h = (tag: string, cls = "", txt = "") => { const n = document.createElement(tag); if (cls) n.className = cls; n.textContent = txt; return n; };
  const bloc = h("section", "coupure"), n = c.cameras.length + c.autres.length;
  bloc.append(h("h3", "", `Si je débranche ${c.nom}`));
  bloc.append(h("p", n || c.sortie ? "cx-bilan" : "cx-bilan rien", [
    c.cameras.length && `${pl(c.cameras.length, "caméra")} n'enregistre${c.cameras.length > 1 ? "nt" : ""} plus`,
    c.autres.length && `${pl(c.autres.length, "autre équipement", "autres équipements")} sans réseau`,
    c.sortie && `le reste du site perd sa sortie (${c.sortie})`,
  ].filter(Boolean).join(", ") || (c.secours ? "Rien ne tombe : un autre chemin prend le relais" : c.douteuses.length ? "Rien de certain" : "Rien d'autre ne tombe")));
  for (const [titre, l] of [["Caméras", c.cameras], [`À vérifier : gardent un serveur, en perdent un autre`, c.douteuses], ["Autres équipements", c.autres]] as const) {
    if (!l.length) continue;
    const d = document.createElement("details"), liste = h("div", "cx-liste");
    d.open = l.length <= 12;
    d.append(h("summary", "", `${titre} · ${l.length}`), liste);
    l.forEach((e) => {
      const b = h("button", "", e.nom) as HTMLButtonElement;
      b.type = "button"; b.title = [GENRES[e.genre].libelle, e.ip, e.point].filter(Boolean).join(" · "); b.onclick = () => ctx.choisir(e.nom, true);
      liste.append(b);
    });
    bloc.append(d);
  }
  [...c.remarques, "D'après les câbles de la carte : un câble non déclaré n'est pas compté."].forEach((r) => bloc.append(h("p", "cx-note", r)));
  const boutons = h("div", "cx-boutons");
  if (n + c.douteuses.length) {
    const b = h("button") as HTMLButtonElement; b.type = "button"; b.innerHTML = icone("tableau"); b.append("Liste pour Excel");
    b.onclick = () => telecharger(`${nomFichier(`Coupure ${c.nom}`)}-${dateDuJour()}.csv`, coupureCsv(c, (g) => GENRES[g].libelle), "text/csv;charset=utf-8");
    boutons.append(b);
  }
  const fin = h("button", "", "Terminer") as HTMLButtonElement; fin.type = "button"; fin.onclick = () => ctx.couper(null);
  boutons.append(fin); bloc.append(boutons);
  return bloc;
}

export function dessinerFiche(fiche: HTMLElement, ctx: ContexteFiche) {
  const { eq: e, inv, disp, choisir } = ctx;
  if (!e) { fiche.hidden = true; return; }
  const f = disp.facades.get(e.nom);
  const h = (tag: string, cls = "", txt = "") => { const n = document.createElement(tag); if (cls) n.className = cls; n.textContent = txt; return n; };
  const lien = (nom: string, port?: string) => {
    const s = document.createElement("span");
    const a = h("a", "", nom);
    a.setAttribute("role", "button"); a.tabIndex = 0;
    a.onclick = () => choisir(nom, true);
    a.onkeydown = (ev) => { if (ev.key === "Enter") choisir(nom, true); };
    s.append(a, port ? h("span", "port", `:${port}`) : "");
    return s;
  };

  fiche.replaceChildren();
  const fermer = h("button", "fermer") as HTMLButtonElement;
  fermer.innerHTML = icone("fermer");
  fermer.type = "button"; fermer.setAttribute("aria-label", "Fermer la fiche");
  fermer.onclick = () => choisir(null);
  const image = h("div", "image"), tete = h("div", "tete");
  image.innerHTML = `<img src="${imageGrande(materielDe(e))}" alt="" />`;
  tete.append(h("h2", "", e.nom), h("div", "genre", [GENRES[e.genre].libelle, e.infos[0]].filter(Boolean).join(" · ")));
  fiche.append(fermer, image, tete);
  if (ctx.etat) {
    const b = h("div", "etat-eq hors"), t = h("div");
    b.innerHTML = icone("alerte");
    t.append(h("b", "", ctx.etat.titre), ctx.etat.texte);
    b.append(t);
    fiche.append(b);
  }
  if (ctx.coupure) fiche.append(blocCoupure(ctx.coupure, ctx));
  const ch = ctx.coupure ? null : cheminPasserelle(e.nom, inv);
  if (ch) {
    // Dépannage : chaque équipement traversé jusqu'à la sortie, avec ses ports (allumé aussi sur le plan).
    const etapes = [e.nom, ...ch.sauts], ol = h("ol", "chemin");
    let arrivee: string | undefined;
    etapes.forEach((nom, i) => {
      const suite = etapes[i + 1], l = suite ? inv.liaisons.find((x) => (x.a === nom && x.b === suite) || (x.b === nom && x.a === suite)) : undefined;
      const depart = l && (l.a === nom ? l.portA : l.portB);
      const li = h("li");
      li.append(lien(nom), h("small", "", [
        arrivee && `arrive port ${arrivee}`, depart && `repart port ${depart}`, l?.media && MEDIAS[l.media],
        l?.mode === "trunk" ? `trunk${l.vlans ? ` ${l.vlans}` : ""}` : l?.vlans && `VLAN ${l.vlans}`, !suite && "sortie du site",
      ].filter(Boolean).join(" · ")));
      arrivee = l && (l.a === nom ? l.portB : l.portA);
      ol.append(li);
    });
    fiche.append(h("h3", "", "Chemin jusqu'à la sortie"), ol);
  }
  fiche.append(h("h3", "", "Détails"));

  const dl = document.createElement("dl");
  const ligne = (k: string, v: string | Node, classe = "") => { const dd = h("dd"); dd.append(v); dl.append(h("dt", classe, k), dd); };
  ligne("Adresse IP", e.ip ?? (chezLeClient(e) ? "pas communiquée (switch géré par le client)" : "—"));
  ligne("Emplacement", [e.site, e.point, e.baie && `baie ${e.baie}`].filter(Boolean).join(" · "));
  ctx.suivi.forEach(([k, v]) => ligne(k, v, k === "Critique" ? "k-critique" : k === "Important" ? "k-importante" : ""));
  // Passerelle : une seule ligne (IP de passerelle, et l'équipement qui la porte s'il est sur la carte).
  if (e.passerelleIp || ch) {
    const p = document.createElement("span");
    if (e.passerelleIp) p.append(e.passerelleIp);
    if (ch) p.append(e.passerelleIp ? " · " : "", lien(ch.passerelle.nom), !e.passerelleIp && ch.passerelle.ip ? ` (${ch.passerelle.ip})` : "");
    ligne("Passerelle", p);
  } else if (e.genre !== "passerelle" && e.genre !== "parefeu") ligne("Passerelle", "aucune déclarée sur ce site");
  e.infos.slice(1).forEach((i) => ligne("Info", i));
  // N° de série, MAC, masque d'abord, puis les autres informations (colonnes Excel en plus…).
  const rang = (k: string) => { const i = ["masque", "serie", "mac"].indexOf(k); return i < 0 ? 9 : i; };
  e.kv.filter(([k]) => !/^(ports?|sfp|wan)$/i.test(k) && !(k === "gestion" && chezLeClient(e)))
    .sort(([a], [b]) => rang(a) - rang(b))
    .forEach(([k, v]) => ligne(LIBELLE_CLE[k] ?? k, v));
  fiche.append(dl);
  if (ctx.evenements.length) {
    const bloc = h("section", "j-fiche");
    bloc.innerHTML = `<h3>Observateur d'événements</h3>${ctx.evenements.map((l) => ligneJournal(l, "", "", false)).join("")}`;
    fiche.append(bloc);
  }

  const liens = inv.liaisons.filter((l) => l.a === e.nom || l.b === e.nom).map((l) => {
    const moi = l.a === e.nom;
    return { monPort: moi ? l.portA : l.portB, autre: moi ? l.b : l.a, sonPort: moi ? l.portB : l.portA, l };
  });

  if (f) {
    const total = f.ports.filter((p) => p.type !== "autre").length;
    const occupes = new Set([...f.branches.keys()].map((k) => f.parId.get(k)));
    fiche.append(h("h3", "", `Ports · ${occupes.size} / ${total} utilisés`));
    // Mini-façade cliquable : un carré par port.
    const mini = h("div", "mini");
    f.ports.forEach((p) => {
      const b = [...f.branches.values()].find((x) => f.parId.get(x.port) === p);
      const c = h("button", `p ${p.haut ? "h" : "b"} ${b ? "pris" : ""} ${b?.liaison.mode === "trunk" ? "trunk" : ""}`, "") as HTMLButtonElement;
      c.type = "button";
      c.title = b ? `${p.id} → ${b.vers}${b.liaison.vlans ? ` · VLAN ${b.liaison.vlans}` : ""}` : `${p.id} · libre`;
      if (b) {
        c.style.setProperty("--c", b.liaison.mode === "trunk" ? COULEUR_TRUNK : APPARENCE[inv.equipements.find((x) => x.nom === b.vers)?.genre ?? "autre"].couleur);
        c.onclick = () => choisir(b.vers, true);
      }
      mini.append(c);
    });
    fiche.append(mini);
  } else {
    // Serveur, NAS, enregistreur… avec des ports déclarés : la liste, libres ou pris.
    const n = (re: RegExp) => Math.min(96, parseInt(e.kv.find(([k]) => re.test(k))?.[1] ?? "", 10) || 0);
    const rj = n(/^ports?$/i), sfp = n(/^sfp$/i), wan = n(/^wan$/i);
    const tous = [...Array.from({ length: rj }, (_, i) => String(i + 1)), ...Array.from({ length: sfp }, (_, i) => `SFP${i + 1}`),
      ...Array.from({ length: wan }, (_, i) => (wan > 1 ? `WAN${i + 1}` : "WAN"))];
    if (tous.length) {
      const cle = (p?: string) => { if (!p) return ""; const l = lirePort(p); return l.n !== null ? `${l.type}:${l.n}` : p.toLowerCase(); };
      const pris = new Map(liens.filter((x) => x.monPort).map((x) => [cle(x.monPort), x]));
      fiche.append(h("h3", "", `Ports · ${tous.filter((p) => pris.has(cle(p))).length} / ${tous.length} utilisés`));
      const mini = h("div", "mini");
      tous.forEach((p) => {
        const b = pris.get(cle(p));
        const c = h("button", `p h ${b ? "pris" : ""} ${b?.l.mode === "trunk" ? "trunk" : ""}`, "") as HTMLButtonElement;
        c.type = "button";
        c.title = b ? `${p} → ${b.autre}${b.sonPort ? ` port ${b.sonPort}` : ""}` : `${p} · libre`;
        if (b) { c.style.setProperty("--c", APPARENCE[inv.equipements.find((x) => x.nom === b.autre)?.genre ?? "autre"].couleur); c.onclick = () => choisir(b.autre, true); }
        mini.append(c);
      });
      fiche.append(mini);
    }
  }

  fiche.append(h("h3", "", `Câbles (${liens.length})`));
  if (!liens.length) fiche.append(h("p", "vide-fiche", "Aucun câble déclaré."));
  else {
    const tab = document.createElement("table");
    // Hors switch, routeur et pare-feu : pas de port à eux, la colonne serait toujours vide.
    const avecPort = A_FACADE.has(e.genre) || liens.some((x) => x.monPort);
    tab.innerHTML = `<thead><tr>${avecPort ? "<th>Port</th>" : ""}<th>Branché sur</th><th>Câble · VLAN</th><th></th></tr></thead>`;
    const tb = document.createElement("tbody");
    liens.sort((x, y) => (x.monPort ?? "").localeCompare(y.monPort ?? "", "fr", { numeric: true })).forEach((x) => {
      const tr = document.createElement("tr");
      const td = (v: string | Node, cls = "") => { const c = h("td", cls); c.append(v); tr.append(c); };
      if (avecPort) td(x.monPort ?? "—", "mono");
      td(lien(x.autre, x.sonPort));
      // « trunk · VLAN 10,30 », « VLAN 30 », le type de câble s'il est précisé, la remarque.
      td([x.l.media ? MEDIAS[x.l.media] : "", x.l.mode === "trunk" ? "trunk" : "", x.l.vlans ? `VLAN ${x.l.vlans}` : "", x.l.libelle ?? ""].filter(Boolean).join(" · ") || "—",
        x.l.mode === "trunk" ? "trunk" : "");
      const act = h("td", "act"), b0 = h("button", "") as HTMLButtonElement;
      b0.innerHTML = icone("debrancher"); b0.type = "button"; b0.title = "Et si je débranche ce câble ?"; b0.setAttribute("aria-label", `Et si je débranche le câble vers ${x.autre} ?`); b0.onclick = () => ctx.couper({ lien: x.l });
      act.append(b0);
      if (!ctx.lectureSeule) {
        // Chaque câble se modifie ou se supprime d'ici.
        const b1 = h("button", "") as HTMLButtonElement; b1.innerHTML = icone("crayon"); b1.type = "button"; b1.title = "Modifier ce câble"; b1.setAttribute("aria-label", "Modifier ce câble"); b1.onclick = () => ctx.editerLien(x.l);
        const b2 = h("button", "danger") as HTMLButtonElement; b2.innerHTML = icone("corbeille"); b2.type = "button"; b2.title = "Supprimer ce câble"; b2.setAttribute("aria-label", "Supprimer ce câble"); b2.onclick = () => ctx.supprimerLien(x.l);
        act.append(b1, b2);
      }
      tr.append(act);
      tb.append(tr);
    });
    tab.append(tb);
    fiche.append(tab);
  }
  if (!ctx.lectureSeule) {
    // Les actions simples, en haut de la fiche : modifier, ajouter un câble, supprimer.
    const actions = h("div", "actions-fiche");
    const bouton = (ic: string, txt: string, titre: string, f: () => void, cls = "") => {
      const b = h("button", cls) as HTMLButtonElement; b.innerHTML = icone(ic); b.append(txt); b.type = "button"; b.title = titre; b.onclick = f; actions.append(b);
    };
    bouton("crayon", "Modifier", "Modifier cet équipement dans le formulaire", () => ctx.modifier(e.nom));
    bouton("cable", "Câble", "Ajouter un câble depuis cet équipement", () => ctx.editerLien({ a: e.nom, b: "", mode: undefined, ligne: 0, vlans: undefined, libelle: undefined, media: undefined } as unknown as Liaison));
    bouton("corbeille", "Supprimer", "Supprimer cet équipement", () => ctx.supprimer(e.nom), "danger");
    fiche.querySelector(":scope > .coupure, :scope > h3")!.before(actions);
  }
  const aller = h("button", "modifier", `Voir la ligne ${e.ligne} dans le texte`) as HTMLButtonElement;
  aller.type = "button";
  aller.onclick = () => ctx.versLigne(e.ligne);
  const pied = h("div", "pied-fiche"), port = portDe(e, inv, disp);
  const action = (ic: string, txt: string, titre: string, faire: () => void, cls = "") => {
    const b = h("button", cls) as HTMLButtonElement;
    b.type = "button"; b.title = titre; b.innerHTML = icone(ic); b.append(txt); b.onclick = faire;
    pied.append(b);
  };
  if (port) action("port", "Voir le port", `Ouvrir la baie sur ${port.sw}, port ${port.port}`, () => ctx.voirPort(port.sw, port.port, port.vers), "marine");
  if (liens.length && !ctx.coupure) action("debrancher", "Si je débranche ?", "Voir tout ce qui tombe si cet équipement est coupé", () => ctx.couper({ eq: e.nom }));
  action("viser", "Situer", "Centrer la vue sur cet équipement", () => ctx.situer(e.nom));
  fiche.append(aller, pied);
  fiche.hidden = false;
}
