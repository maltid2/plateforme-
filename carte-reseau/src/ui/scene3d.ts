/**
 * La vue 3D branchée sur l'outil : chargée au premier affichage, reconstruite
 * seulement quand elle est visible, relancée si la carte graphique l'a coupée
 * (mise en veille, pilote redémarré). Sans carte graphique, la 3D simplifiée
 * prend le relais (rendu3d.ts) et une note dit comment retrouver la complète.
 */
import type { Vue3D } from "../vue3d.ts";
import { echap, informer } from "../boites.ts";

export type ContexteScene3D = {
  visible: () => boolean;
  /** Dessine le site affiché dans la vue, et remet la sélection. */
  dessiner: (v: Vue3D) => void;
  choisir: (nom: string | null) => void;
  /** Le choix « caméras sur les murs / dans la baie ». */
  ouSontLesCameras: HTMLSelectElement;
};

const AIDE_CARTE_GRAPHIQUE = "Ce navigateur n'a pas donné accès à la carte graphique. L'outil calcule donc l'image lui-même : tout est là, sans les ombres ni les reflets, et un très grand site bouge moins vite.\n\n"
  + "Pour retrouver la 3D complète, activez l'accélération matérielle, puis redémarrez le navigateur :\n"
  + "  • Firefox : Paramètres › Général › Performances. Décochez « Utiliser les paramètres de performance recommandés », puis cochez « Utiliser l'accélération graphique matérielle si disponible ».\n"
  + "  • Edge : Paramètres › Système et performances. Chrome : Paramètres › Système. Activez l'accélération graphique (ou matérielle).\n\n"
  + "Sur un bureau à distance, une machine virtuelle ou un poste réglé par l'entreprise, la 3D simplifiée peut être la seule possible.";

export function creerScene3D(hote: HTMLElement, ctx: ContexteScene3D) {
  let v: Vue3D | null = null, aRefaire = false, minuteur = 0, secours = 0, coupures = 0;
  const panne = document.createElement("div");
  panne.className = "panne-3d";
  panne.setAttribute("role", "alert");
  panne.hidden = true;
  const note = document.createElement("div");
  note.className = "note-3d";
  note.hidden = true;
  note.innerHTML = `3D simplifiée, sans carte graphique <button type="button">Pourquoi ?</button>`;
  hote.append(panne, note);
  note.addEventListener("click", (e) => { if ((e.target as HTMLElement).closest("button")) void informer("3D simplifiée", AIDE_CARTE_GRAPHIQUE); });

  function dire(titre: string, texte: string, detail = "") {
    panne.innerHTML = `<b>${echap(titre)}</b><p>${echap(texte)}</p>${detail ? `<p class="detail">Message : ${echap(detail)}</p>` : ""}<button type="button" class="primaire">Relancer la 3D</button>`;
    panne.hidden = false;
  }
  function jeter() { clearTimeout(secours); v?.jeter(); v = null; }

  /** La carte graphique a coupé la 3D : on la refait dès qu'elle revient, sinon sans elle. */
  function coupee(revenue: boolean) {
    clearTimeout(secours);
    if (revenue) { jeter(); if (ctx.visible()) void montrer(); return; }
    coupures++;
    secours = window.setTimeout(() => { jeter(); if (ctx.visible()) void montrer(); }, 2500);
  }

  function rate(err: Error) {
    console.error(err);
    dire("La 3D n'a pas pu être dessinée", "Vos données sont intactes : le Plan 2D, les Baies et la Carte marchent toujours. Envoyez le message ci-dessous à la personne qui suit l'outil.", err.message);
  }

  function dessiner() {
    if (!aRefaire || !v) return;
    aRefaire = false;
    try { ctx.dessiner(v); } catch (err) { rate(err as Error); }
  }

  async function montrer() {
    panne.hidden = true;
    aRefaire = true;
    const neuve = !v;
    if (!v) {
      try {
        const m = await import("../vue3d.ts");
        m.options.cameras = ctx.ouSontLesCameras.value as "murs" | "baie";
        // Coupée plusieurs fois : ce pilote ne tient pas, on s'en passe jusqu'au prochain démarrage.
        v ??= m.creerVue3D(hote, { choisir: ctx.choisir, coupee, panne: rate }, coupures > 2);
        note.hidden = !v.secours;
      } catch (err) { return rate(err as Error); }
    }
    dessiner();
    if (neuve) v.cadrer();
  }

  panne.addEventListener("click", (e) => { if ((e.target as HTMLElement).closest("button")) { jeter(); void montrer(); } });
  ctx.ouSontLesCameras.addEventListener("change", async () => {
    (await import("../vue3d.ts")).options.cameras = ctx.ouSontLesCameras.value as "murs" | "baie";
    maj(true);
  });

  /** Les données ont changé : refait tout de suite, ou après une courte pause dans la frappe ; cachée, au prochain affichage. */
  function maj(immediat = false) {
    aRefaire = true;
    if (!v || !ctx.visible()) return;
    clearTimeout(minuteur);
    if (immediat) dessiner(); else minuteur = window.setTimeout(dessiner, 450);
  }

  return { montrer, maj, vue: () => v };
}
