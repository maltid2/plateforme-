/**
 * La recherche de la barre du haut : les équipements proposés pendant la
 * frappe (nom, IP, MAC), au clavier comme à la souris. Ctrl K y mène.
 */
import { materielDe, vignette } from "../materiel.ts";
import type { Equipement } from "../saisie.ts";
import { $ } from "./outils.ts";
import { notifier } from "./toast.ts";

const MAX = 8;
const plier = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function installerRecherche(ctx: { equipements: () => Equipement[]; choisir: (nom: string) => void }) {
  const champ = $<HTMLInputElement>("recherche"), liste = $("resultats");
  let trouves: Equipement[] = [], rang = 0;

  /** Le nom exact d'abord, puis ce qui commence par la recherche, puis ce qui la contient. */
  function trouver(): Equipement[] {
    const q = plier(champ.value.trim());
    if (!q) return [];
    const note = (e: Equipement) => {
      const nom = plier(e.nom), ip = e.ip ?? "", mac = plier(e.kv.find(([k]) => k === "mac")?.[1] ?? "");
      return nom === q || ip === q ? 0 : nom.startsWith(q) ? 1 : nom.includes(q) ? 2 : ip.startsWith(q) ? 3 : q.length > 2 && mac.includes(q) ? 4 : 9;
    };
    return ctx.equipements().map((e) => ({ e, n: note(e) })).filter((x) => x.n < 9).sort((a, b) => a.n - b.n || a.e.nom.localeCompare(b.e.nom, "fr", { numeric: true })).map((x) => x.e);
  }
  function montrer(ouvert: boolean) {
    liste.hidden = !ouvert;
    champ.setAttribute("aria-expanded", String(ouvert));
    if (!ouvert) champ.removeAttribute("aria-activedescendant");
  }
  function dessiner() {
    liste.replaceChildren(...trouves.slice(0, MAX).map((e, i) => {
      const li = document.createElement("li");
      li.id = `resultat-${i}`; li.role = "option"; li.setAttribute("aria-selected", String(i === rang));
      li.innerHTML = `${vignette(materielDe(e))}<b></b><span></span>`;
      li.querySelector("b")!.textContent = e.nom;
      li.querySelector("span")!.textContent = [e.ip, e.point ?? e.site].filter(Boolean).join(" · ");
      li.onpointerdown = (ev) => { ev.preventDefault(); aller(e); };
      return li;
    }));
    if (trouves.length > MAX) {
      const li = document.createElement("li");
      li.className = "reste"; li.role = "presentation"; li.textContent = `et ${trouves.length - MAX} autres : précisez le nom`;
      liste.append(li);
    }
    montrer(trouves.length > 0);
    if (trouves.length) champ.setAttribute("aria-activedescendant", `resultat-${rang}`);
  }
  function aller(e: Equipement) { champ.value = e.nom; montrer(false); champ.blur(); ctx.choisir(e.nom); }

  champ.addEventListener("input", () => { trouves = trouver(); rang = 0; dessiner(); });
  champ.addEventListener("focus", () => champ.select());
  champ.addEventListener("blur", () => montrer(false));
  champ.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { champ.value = ""; champ.blur(); }
    if ((ev.key === "ArrowDown" || ev.key === "ArrowUp") && trouves.length) {
      ev.preventDefault();
      const n = Math.min(MAX, trouves.length);
      rang = (rang + (ev.key === "ArrowDown" ? 1 : n - 1)) % n;
      dessiner();
    }
    if (ev.key !== "Enter" || !champ.value.trim()) return;
    ev.preventDefault();
    trouves = trouver();
    const e = trouves[Math.min(rang, trouves.length - 1)];
    if (e) aller(e); else notifier(`Aucun équipement « ${champ.value.trim()} ».`);
  });
  document.addEventListener("keydown", (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k" && !document.querySelector("dialog[open]")) { ev.preventDefault(); champ.focus(); }
  });
}
