/**
 * L'Observateur d'événements à l'écran : une ligne à déplier par constat, avec
 * quoi faire, chaque date, et la log exacte de Windows expliquée. Sert dans les
 * préconisations (toutes les machines) et sur la fiche d'une machine.
 */
import { NOM_GRAVITE, type LigneJournal, type LogWindows } from "./journaux.ts";
import { icone } from "./ui/icones.ts";

const echap = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const log = (l: LogWindows) => `<div class="j-log"><p><b>Événement ${l.id}</b> · ${echap(l.source)} · ${l.nombre} fois</p>
  ${l.sens ? `<p><b>Ce que ça veut dire :</b> ${echap(l.sens)}</p>` : ""}
  ${l.code ? `<p><b>Code ${echap(l.code)}</b>${l.sensCode ? ` : ${echap(l.sensCode)}` : " (pas dans notre liste)"}</p>` : ""}
  ${l.message ? `<p>Log de Windows${l.nombre > 1 ? " (la dernière)" : ""} :</p><pre tabindex="0">${echap(l.message)}</pre>` : ""}
  ${l.fois.length ? `<p><b>${l.fois.length < l.nombre ? `Les ${l.fois.length} dernières fois` : "Quand"} :</b> ${l.fois.map((f) => `<span class="j-date">${echap(f)}</span>`).join(", ")}</p>` : ""}</div>`;

/** `qui` : le nom de la machine (vide sur sa propre fiche). `puce` : le bouton qui la montre sur le plan. */
export function ligneJournal(l: LigneJournal, qui: string, puce: string, ouvert: boolean): string {
  const t = l.tableau, precis = t || l.logs.length;
  return `<details class="s-detail j-ligne"${ouvert ? " open" : ""}><summary>${icone("chevron")}<span class="j-grav ${l.gravite ? `k-${l.gravite}` : ""}">${l.gravite ? NOM_GRAVITE[l.gravite] : "Information"}</span>${qui ? `<span class="j-qui">${echap(qui)}</span>` : ""}<span class="j-titre">${echap(l.titre)}</span><span class="j-quand">${echap(l.dernier)}</span></summary>
    <div class="j-corps">${puce ? `<p>${puce}</p>` : ""}<p><b>Que faire :</b> ${echap(l.conseil)}</p>
    ${t ? `<div class="j-defile" tabindex="0" role="region" aria-label="${echap(l.titre)}"><table class="s-table"><thead><tr>${t.entetes.map((x) => `<th>${echap(x)}</th>`).join("")}</tr></thead><tbody>${t.lignes.map((x) => `<tr>${x.map((c, i) => `<td data-titre="${echap(t.entetes[i])}">${echap(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}
    ${l.logs.map(log).join("")}
    ${precis ? "" : `<p class="s-note">Pour avoir l'heure de chaque événement et la log exacte, relancez « Inventaire du PC.bat » (version 1.8 ou plus), puis réimportez.</p>`}
    ${l.seuils ? `<p class="s-note">En 30 jours : ${echap(l.seuils)}.</p>` : ""}</div></details>`;
}
