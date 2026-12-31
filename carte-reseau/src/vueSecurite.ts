/**
 * Le rapport de préconisations (bouton « Préconisations »).
 * Court et lisible par tous : d'abord ce qu'il faut corriger en premier, puis
 * les mesures par classe (indispensable, recommandé, renforcé), chacune avec
 * son POURQUOI et son effet sur le dépannage. Le détail (équipements,
 * commandes) est replié ; il est déplié à l'impression.
 */
import { ECART_CRITIQUE, ECART_MAX } from "./horloge.ts";
import { coupuresCommunes, lignesJournal, tableSeuils, type LigneJournal } from "./journaux.ts";
import { ligneJournal } from "./vueJournaux.ts";
import { DEBIT_ESTIME_KBPS, mbps, vitesse } from "./flux.ts";
import { taille } from "./systeme.ts";
import { CLASSES, type Bilan, type Commande, type Element, type Etat, type Impact, type Mesure, type Panne } from "./securite.ts";
import { CLASSIFICATION } from "./impression.ts";
import { lireEntreprise, marqueEntreprise } from "./entreprise.ts";
import { NOM_OUTIL } from "./version.ts";
import { icone } from "./ui/icones.ts";

const echap = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pl = (x: number, mot: string, pluriel = `${mot}s`) => `${x} ${x > 1 ? pluriel : mot}`;
const ETAT: Record<Etat, string> = { "a-faire": "À faire", "a-verifier": "À vérifier", ok: "OK" };
const IMPACT: Record<Impact, string> = { "plus-rapide": "Dépannage plus rapide", aucun: "Sans effet sur le dépannage", faible: "Dépannage : un peu plus long", moyen: "Dépannage : plus long", fort: "Dépannage : beaucoup plus long" };

export function rapportSecurite(b: Bilan, o: { titre: string; impression?: boolean; date?: string; auteur?: string }): string {
  const puce = (nom: string) => !nom ? "" : o.impression ? `<span class="s-eq">${echap(nom)}</span>` : `<button type="button" class="s-eq" data-nom="${echap(nom)}" title="Voir ${echap(nom)} sur le plan">${echap(nom)}</button>`;
  const ouvert = o.impression ? " open" : "";
  const commande = (c: Commande) => `<div class="s-cmd"><div class="s-cmd-tete"><span>${echap(c.libelle)}</span>${o.impression ? "" : `<button type="button" data-s="copier" title="Copier ces commandes">${icone("copier")}Copier</button>`}</div><pre>${echap(c.lignes.join("\n"))}</pre></div>`;
  const element = (e: Element) => `<li>${e.cible ? `${puce(e.cible)} ` : ""}<span>${echap(e.texte)}</span>${e.commandes.map(commande).join("")}</li>`;
  const detail = (els: Element[]) => {
    if (!els.length) return "";
    const avecCmd = els.some((e) => e.commandes.length);
    return `<details class="s-detail"${ouvert}><summary>${icone("chevron")}Où et comment${avecCmd ? " (commandes)" : ""} · ${pl(els.length, "point")}</summary><ul class="s-elements">${els.map(element).join("")}</ul></details>`;
  };
  const mesure = (m: Mesure) => `
    <article class="s-mesure e-${m.etat}">
      <header><span class="s-etat">${ETAT[m.etat]}</span><h4>${echap(m.titre)}</h4></header>
      <p class="s-pourquoi"><b>Pourquoi :</b> ${echap(m.pourquoi)}</p>
      <p class="s-impact i-${m.impact}"><b>${IMPACT[m.impact]}</b> — ${echap(m.impactTexte)}</p>
      <p class="s-constat">${echap(m.constat)}</p>
      ${detail(m.elements)}
    </article>`;
  const classe = (c: Mesure["classe"]) => {
    const ms = b.mesures.filter((m) => m.classe === c);
    const aFaire = ms.filter((m) => m.etat === "a-faire").length;
    return `<section class="s-classe c-${c}"><h3><span class="s-num">${c}</span>${echap(CLASSES[c].nom)}${aFaire ? `<span class="s-nb">${aFaire} à faire</span>` : ""}</h3>
      <p class="s-note">${echap(CLASSES[c].texte)}</p><div class="s-mesures">${ms.map(mesure).join("")}</div></section>`;
  };
  const panne = (p: Panne) => `<li class="${p.critique ? "p-critique" : ""}"><div>${p.cible ? `${puce(p.cible)} ` : ""}${p.critique ? `<span class="k-critique">Critique</span> ` : ""}<b>${echap(p.titre)}</b></div>${p.detail ? `<p>${echap(p.detail)}</p>` : ""}${p.commandes.length ? `<details class="s-detail"${ouvert}><summary>${icone("chevron")}Commandes</summary>${p.commandes.map(commande).join("")}</details>` : ""}</li>`;
  const n = (e: Etat) => b.mesures.filter((m) => m.etat === e).length;
  return `
  <div class="secu${o.impression ? " secu-imprime" : ""}">
    <header class="s-tete">
      <div class="s-entete">${marqueEntreprise()}<div class="i-classif">${echap(CLASSIFICATION)}</div></div>
      <h2>Préconisations — ${echap(o.titre)}</h2>
      <p class="s-note">Réseau vidéo isolé (sans Internet), cloisonné par VLAN (sans ACL). Calculé sur ce poste à partir de la carte${b.releve ? ", des relevés des switchs" : ""}${b.genetec.actif ? ` et de l'export ${b.logiciel}` : ""}${o.date ? ` · ${echap(o.date)}` : ""}${o.auteur ? ` · établi par ${echap(o.auteur)}` : ""}${lireEntreprise().nom ? ` (${echap(lireEntreprise().nom)})` : ""} · ${echap(NOM_OUTIL)}.</p>
      <div class="s-compteurs">
        <span class="g-critique">${n("a-faire")} à faire</span>
        <span class="g-importante">${n("a-verifier")} à vérifier</span>
        <span class="g-ok">${n("ok")} OK</span>
        ${b.pannes.length ? `<span class="g-conseil">${pl(b.pannes.length, "panne")}</span>` : ""}
        ${o.impression ? "" : `<span class="s-esp"></span><button type="button" data-s="genetec">${icone("video")}${b.genetec.actif ? `Mettre à jour l'export ${b.logiciel}` : "Comparer avec un export vidéo"}</button><button type="button" data-s="imprimer">${icone("imprimer")}Imprimer / PDF</button>`}
      </div>
      ${b.releve ? "" : `<p class="s-alerte">Sans relevé des switchs, beaucoup de points restent « à vérifier ». Lancez « Relever les switchs.bat » puis Importer › Relevés des switchs.</p>`}
    </header>
    <section class="s-premiers"><h3>À corriger en premier</h3>
      ${b.premiers.length ? `<ol>${b.premiers.map((p) => `<li>${echap(p)}</li>`).join("")}</ol>` : `<p class="s-vide">Rien d'urgent dans les données de la carte.</p>`}</section>
    ${classe(1)}${classe(2)}${classe(3)}
    ${sectionFlux(b, puce, mesure, ouvert)}
    ${b.pannes.length ? `<section><h3>Pannes et anomalies relevées</h3><p class="s-note">Du dépannage plutôt que de la sécurité : à traiter à la prochaine intervention.</p><ul class="s-pannes">${b.pannes.map(panne).join("")}</ul></section>` : ""}
    ${sectionSystemes(b, puce)}
    ${sectionHeure(b, puce)}
    ${sectionJournaux(b, puce, ouvert)}
    ${sectionGenetec(b, puce, ouvert)}
    ${b.zones.length ? `<section><h3>Plan des VLAN</h3>
      <p class="s-note">À tenir à jour : sans ACL, c'est lui qui dit qui peut parler à qui.</p>
      <table class="s-table"><thead><tr><th>Groupe</th><th>VLAN</th><th>Réseaux IP</th><th>Équipements</th></tr></thead><tbody>
      ${b.zones.map((z) => `<tr><td>${echap(z.groupe)}</td><td class="m">${echap(z.vlans)}</td><td class="m">${echap(z.reseaux)}</td><td>${z.nombre}</td></tr>`).join("")}
      </tbody></table></section>` : ""}
    ${b.versions.length ? `<section><details class="s-detail"${ouvert}><summary>${icone("chevron")}<h3>Versions logicielles · ${pl(b.versions.length, "ligne")}</h3></summary>
      <table class="s-table"><thead><tr><th>Modèle</th><th>Version</th><th>Équipements</th><th>À faire</th></tr></thead><tbody>
      ${b.versions.map((v) => `<tr><td>${echap(v.modele)}</td><td class="m">${echap(v.version || "inconnue")}</td><td>${echap(v.equipements.length > 8 ? `${v.equipements.slice(0, 8).join(", ")} … (${v.equipements.length})` : v.equipements.join(", "))}</td><td>${echap(v.remarque)}</td></tr>`).join("")}
      </tbody></table>
      <p class="s-note">Les équipements n'ont pas Internet : les mises à jour se téléchargent sur le site du constructeur depuis un poste de l'entreprise, puis s'installent à la main, en fenêtre de maintenance.</p></details></section>` : ""}
    <p class="s-note">Commandes de modification : en fenêtre de maintenance, après une sauvegarde de la configuration.</p>
  </div>`;
}

/** Serveurs et PC inventoriés : l'essentiel de chaque machine. */
function sectionSystemes(b: Bilan, puce: (n: string) => string): string {
  if (!b.systemes.length) return "";
  const lignes = b.systemes.map(({ systeme: s, eq, switch: sw, jours, points }) => `<tr><td>${eq ? puce(eq) : echap(s.nom)}${s.virtuel ? `<br><small>VM ${echap(s.virtuel)}${s.hote ? ` · ${echap(s.hote)}` : ""}</small>` : s.materiel?.vms.length ? `<br><small>héberge ${s.materiel.vms.length} VM</small>` : ""}</td><td>${echap(s.windows)}</td>
    <td class="m">${s.volumes.map((v) => `${echap(v.lettre)} ${taille(v.libre)} / ${taille(v.total)}`).join("<br>") || "—"}</td><td>${echap(sw || "—")}</td>
    <td>${jours === null ? "—" : `≈ ${Math.floor(jours)} jours`}</td><td>${points || "—"}</td></tr>`).join("");
  const estime = b.systemes.some((x) => x.jours !== null);
  return `<section><h3>Serveurs et PC</h3><p class="s-note">D'après « Inventaire du PC.bat ». Les points à contrôler sont détaillés dans « Pannes et anomalies ».</p>
    <table class="s-table"><thead><tr><th>Machine</th><th>Windows</th><th>Disques (libre / total)</th><th>Switch</th><th>Enregistrement</th><th>À contrôler</th></tr></thead><tbody>${lignes}</tbody></table>
    ${estime ? `<p class="s-note">Enregistrement : place totale hors disque Windows, divisée par le débit de ses caméras${b.flux.estimees ? ` (${mbps(DEBIT_ESTIME_KBPS)} par caméra quand le débit n'est pas connu)` : ""}, en enregistrement continu. Ordre de grandeur, à comparer à la durée demandée.</p>` : ""}</section>`;
}

/** L'heure de chaque machine : les vidéos et les journaux doivent se recouper. */
function sectionHeure(b: Bilan, puce: (n: string) => string): string {
  if (!b.heures.some((h) => h.etat !== "inconnu")) return "";
  const n = (e: string) => b.heures.filter((h) => h.etat === e).length;
  const lignes = b.heures.map((h) => `<tr><td>${h.eq ? puce(h.eq) : echap(h.nom)}</td><td>${h.type}</td><td>${h.etat === "probleme" ? `<b>${echap(h.texte)}</b>` : echap(h.texte)}</td><td class="m">${echap(h.source || "—")}</td><td>${echap(h.ecart || "—")}</td></tr>`).join("");
  return `<section><h3>Synchronisation de l'heure</h3><p class="s-note">${n("probleme")} à corriger, ${n("ok")} à l'heure, ${n("inconnu")} non vérifiée${n("inconnu") > 1 ? "s" : ""}. L'heure des caméras se contrôle dans le logiciel vidéo.</p>
    <table class="s-table"><thead><tr><th>Machine</th><th>Type</th><th>Heure</th><th>Prise sur</th><th>Écart</th></tr></thead><tbody>${lignes}</tbody></table></section>`;
}

/** L'Observateur d'événements de chaque machine, avec la gravité et les seuils qui la décident. */
function sectionJournaux(b: Bilan, puce: (n: string) => string, ouvert: string): string {
  const lues = b.systemes.filter((x) => x.systeme.journaux);
  if (!lues.length) return "";
  const rang = (g: LigneJournal["gravite"]) => (g ? ["critique", "importante", "a-verifier"].indexOf(g) : 3);
  const lignes = lues.flatMap(({ systeme: s, eq }) => lignesJournal(s.journaux).map((l) => ({ l, qui: eq ?? s.nom, puce: eq ? puce(eq) : "" }))).sort((x, y) => rang(x.l.gravite) - rang(y.l.gravite));
  const n = (g: LigneJournal["gravite"]) => lignes.filter((x) => x.l.gravite === g).length;
  const communes = coupuresCommunes(lues.map((x) => ({ nom: x.eq ?? x.systeme.nom, journaux: x.systeme.journaux })));
  const muettes = lues.filter((x) => !x.systeme.journaux!.lus.length).map((x) => x.eq ?? x.systeme.nom);
  const marge = (x: number | string) => `<td>${x ? (typeof x === "number" ? `${x} fois` : echap(x)) : "—"}</td>`;
  return `<section><h3>Observateur d'événements</h3><p class="s-note">Erreurs des 30 jours avant l'inventaire, sur ${pl(lues.length, "machine")} : ${n("critique")} critique${n("critique") > 1 ? "s" : ""}, ${n("importante")} importante${n("importante") > 1 ? "s" : ""}, ${n("a-verifier")} à vérifier.${muettes.length ? ` Journaux non lus : ${echap(muettes.join(", "))}.` : ""}</p>
    ${communes.length ? `<ul class="s-pannes">${communes.map((c) => `<li class="p-critique"><b>${echap(c.quand)} : ${c.machines.length} machines coupées en même temps</b> (${echap(c.machines.join(", "))})<p>La cause est commune : courant, disjoncteur ou onduleur, ou le serveur qui porte ces VM.</p></li>`).join("")}</ul>` : ""}
    ${lignes.length ? `${ouvert ? "" : `<p class="s-note">Cliquez sur une ligne pour voir chaque date, la log de Windows et ce qu'elle veut dire.</p>`}${lignes.map((x) => ligneJournal(x.l, x.qui, x.puce, !!ouvert && !!x.l.gravite)).join("")}` : `<p class="s-vide">Aucune erreur notée.</p>`}
    <details class="s-detail"${ouvert}><summary>${icone("chevron")}À partir de quand c'est grave</summary>
      <table class="s-table"><thead><tr><th>En 30 jours</th><th>À vérifier dès</th><th>Important dès</th><th>Critique dès</th></tr></thead><tbody>
      ${tableSeuils().map((x) => `<tr><td>${echap(x.nom)}</td>${x.seuils.map(marge).join("")}</tr>`).join("")}
      <tr><td>Décalage de l'heure</td>${[`${ECART_MAX} s (poste)`, `${ECART_MAX} s (serveur), 1 min (poste)`, `${ECART_CRITIQUE / 60} min`].map(marge).join("")}</tr>
      <tr><td>Place libre sur le disque Windows</td>${["", "moins de 10 % ou 10 Go", "moins de 3 % ou 2 Go"].map(marge).join("")}</tr>
      <tr><td>Usure d'un disque SSD</td>${["80 %", "90 %", ""].map(marge).join("")}</tr>
      </tbody></table><p class="s-note">Ces seuils sont les nôtres, pas ceux de Microsoft : ils servent à trier ce qu'il faut regarder en premier.</p></details></section>`;
}

/** Logiciel vidéo ↔ réseau : l'état des caméras et les débits. */
function sectionGenetec(b: Bilan, puce: (n: string) => string, ouvert: string): string {
  const g = b.genetec;
  if (!g.actif) return `<section><h3>Vidéo : comparaison avec Genetec ou Milestone</h3><p class="s-vide">Pas d'export vidéo pour cette carte. Exportez de Genetec ou de Milestone la liste des caméras (IP, MAC, état), puis « Comparer avec un export vidéo ».</p></section>`;
  const enLigne = g.rapproches.filter((r) => r.etat === "en ligne").length;
  const ligne = (r: Bilan["genetec"]["rapproches"][number]) => `<tr><td>${echap(r.unite.nom || "—")}</td><td>${r.eq ? puce(r.eq.nom) : "—"}</td><td class="m">${echap(r.unite.ip || "—")}</td>
    <td>${r.switch ? `${puce(r.switch)}${r.port ? ` <span class="m">port ${echap(r.port)}</span>` : ""}` : "—"}</td><td>${echap(r.unite.archiveur || "—")}</td><td>${echap(r.unite.etat || "—")}</td></tr>`;
  const tete = `<thead><tr><th>Nom ${b.logiciel}</th><th>Sur la carte</th><th>IP</th><th>Switch · port</th><th>Archiveur</th><th>État ${b.logiciel}</th></tr></thead>`;
  return `<section><h3>Vidéo : comparaison avec ${b.logiciel}</h3>
    <p class="s-note">Export${b.sourcesGenetec.length > 1 ? "s" : ""} : ${b.sourcesGenetec.map((x) => `${echap(x.nom)} (${x.type}, ${new Date(x.date).toLocaleDateString("fr-FR")})`).join(" · ")}</p>
    <div class="s-compteurs s-gen">
      <span>${pl(g.rapproches.length, "unité")} ${b.logiciel}</span>
      <span class="g-ok">${enLigne} en ligne</span>
      <span class="g-critique">${g.horsLigne.length} hors ligne</span>
      <span class="g-importante">${pl(g.nonEnregistrees.length, "caméra non enregistrée", "caméras non enregistrées")}</span>
      <span class="g-conseil">${g.absentes.length} absente${g.absentes.length > 1 ? "s" : ""} de la carte</span>
    </div>
    ${g.ecartsNom.length && !ouvert ? `<p><button type="button" data-s="noms-genetec">${icone("crayon")}Reprendre les noms ${b.logiciel} sur la carte (${g.ecartsNom.length})</button> <span class="s-note">Annulable (Ctrl+Z).</span></p>` : ""}
    ${g.horsLigne.length ? `<h4 class="s-sous">Hors ligne — où aller voir</h4><table class="s-table">${tete}<tbody>${g.horsLigne.map(ligne).join("")}</tbody></table>` : ""}
    ${g.absentes.length ? `<details class="s-detail"${ouvert}><summary>${icone("chevron")}Dans ${b.logiciel}, introuvables sur la carte · ${g.absentes.length}</summary><table class="s-table">${tete}<tbody>${g.absentes.map(ligne).join("")}</tbody></table></details>` : ""}
  </section>`;
}

/** Flux vidéo : les mesures, puis la charge de chaque lien et de chaque archiveur. */
function sectionFlux(b: Bilan, puce: (n: string) => string, mesure: (m: Mesure) => string, ouvert: string): string {
  const f = b.flux;
  if (!f.cameras) return "";
  const source = f.source === "genetec" ? `débits réels de l'export ${b.logiciel}`
    : f.source === "estimation" ? `débits estimés à ${mbps(DEBIT_ESTIME_KBPS)} par caméra (importer l'export Genetec ou Milestone pour les vrais chiffres)`
    : `débits ${b.logiciel}, ${f.estimees} caméra${f.estimees > 1 ? "s" : ""} estimée${f.estimees > 1 ? "s" : ""}`;
  const jauge = (pc?: number) => pc === undefined ? "—"
    : `<span class="s-jauge ${pc > 70 ? "j-non" : pc > 50 ? "j-lim" : "j-ok"}"><span style="width:${Math.min(pc, 100)}%"></span></span><b>${pc} %</b>`;
  const haut = f.troncons[0];
  const alerte = f.troncons.some((t) => (t.charge ?? 0) > 50) || f.archiveurs.some((a) => (a.charge ?? 0) > 50);
  return `<section class="s-flux"><h3>Flux vidéo</h3>
    <p class="s-note">Chaque caméra envoie sa vidéo vers son archiveur par le chemin le plus court de la carte ; ${echap(source)}.</p>
    <div class="s-compteurs s-gen">
      <span>${mbps(f.totalKbps)} au total</span><span>${f.cameras} caméra${f.cameras > 1 ? "s" : ""}</span>
      ${haut ? `<span class="${(haut.charge ?? 0) > 70 ? "g-critique" : (haut.charge ?? 0) > 50 ? "g-importante" : "g-ok"}">lien le plus chargé : ${haut.charge ?? "?"} %</span>` : ""}
    </div>
    <div class="s-mesures">${b.mesuresFlux.map(mesure).join("")}</div>
    ${f.troncons.length ? `<details class="s-detail"${ouvert || (alerte ? " open" : "")}><summary>${icone("chevron")}Charge des liens · ${f.troncons.length}</summary>
      <table class="s-table"><thead><tr><th>Lien</th><th>Ports</th><th>Caméras</th><th>Vidéo</th><th>Vitesse</th><th>Charge</th></tr></thead><tbody>
      ${f.troncons.map((t) => `<tr><td>${puce(t.a)} ↔ ${puce(t.b)}</td><td class="m">${echap(t.ports.join(" + "))}</td><td>${t.cameras}${t.estimees ? `<small title="débit estimé"> (${t.estimees} est.)</small>` : ""}</td><td class="m">${mbps(t.kbps)}</td><td class="m">${t.capaciteMbps ? vitesse(t.capaciteMbps) : "?"}</td><td class="s-charge">${jauge(t.charge)}</td></tr>`).join("")}
      </tbody></table>
      ${f.archiveurs.length ? `<table class="s-table"><thead><tr><th>Archiveur</th><th>Caméras</th><th>Vidéo reçue</th><th>Carte réseau</th><th>Charge</th></tr></thead><tbody>
      ${f.archiveurs.map((a) => `<tr><td>${a.eq ? puce(a.eq) : echap(a.nom)}</td><td>${a.cameras}</td><td class="m">${mbps(a.kbps)}</td><td class="m">${a.capaciteMbps ? vitesse(a.capaciteMbps) : "?"}</td><td class="s-charge">${jauge(a.charge)}</td></tr>`).join("")}</tbody></table>` : ""}
      <p class="s-note">Vitesse d'un lien : son libellé sur la carte (« 1G », « 10G »), sinon le nom du port (Gi = 1 Gb/s, Te = 10 Gb/s). Un « ? » : la noter pour avoir la charge.</p>
    </details>` : ""}
  </section>`;
}
