/**
 * La vue 3D branchée sur l'outil : chargée au premier affichage, reconstruite
 * seulement quand elle est visible, relancée si la carte graphique l'a coupée
 * (mise en veille, pilote redémarré). Si le navigateur refuse la 3D, on dit
 * pourquoi et quoi faire, au lieu de laisser une page blanche.
 */
import type { Vue3D } from "../vue3d.ts";
import { echap } from "../boites.ts";

export type ContexteScene3D = {
  visible: () => boolean;
  /** Dessine le site affiché dans la vue, et remet la sélection. */
  dessiner: (v: Vue3D) => void;
  choisir: (nom: string | null) => void;
  /** Le choix « caméras sur les murs / dans la baie ». */
  ouSontLesCameras: HTMLSelectElement;
};

export function creerScene3D(hote: HTMLElement, ctx: ContexteScene3D) {
  let v: Vue3D | null = null, aRefaire = false, minuteur = 0, secours = 0;
  const panne = document.createElement("div");
  panne.className = "panne-3d";
  panne.setAttribute("role", "alert");
  panne.hidden = true;
  hote.append(panne);

  function dire(titre: string, texte: string, detail = "") {
    panne.innerHTML = `<b>${echap(titre)}</b><p>${echap(texte)}</p>${detail ? `<p class="detail">Message : ${echap(detail)}</p>` : ""}<button type="button" class="primaire">Relancer la 3D</button>`;
    panne.hidden = false;
  }
  function jeter() { clearTimeout(secours); v?.jeter(); v = null; }

  /** La carte graphique a coupé la 3D : on la refait dès qu'elle revient, sinon on propose de la relancer. */
  function coupee(revenue: boolean) {
    clearTimeout(secours);
    if (revenue) { jeter(); if (ctx.visible()) void montrer(); return; }
    secours = window.setTimeout(() => dire("La 3D s'est arrêtée", "La carte graphique du PC l'a coupée, souvent après une mise en veille. Vos données sont intactes."), 2500);
  }

  function dessiner() {
    if (!aRefaire || !v) return;
    aRefaire = false;
    try { ctx.dessiner(v); } catch (err) {
      console.error(err);
      dire("La 3D n'a pas pu être dessinée", "Vos données sont intactes : le Plan 2D et les Baies marchent toujours. Envoyez le message ci-dessous à la personne qui suit l'outil.", (err as Error).message);
    }
  }

  async function montrer() {
    panne.hidden = true;
    aRefaire = true;
    const neuve = !v;
    if (!v) {
      try {
        const m = await import("../vue3d.ts");
        m.options.cameras = ctx.ouSontLesCameras.value as "murs" | "baie";
        v ??= m.creerVue3D(hote, { choisir: ctx.choisir, coupee });
      } catch (err) {
        return dire("Ce navigateur n'affiche pas la 3D", "Dans Edge ou Chrome : Paramètres › Système, activez « Utiliser l'accélération matérielle », puis redémarrez le navigateur. "
          + "Sur un bureau à distance ou une machine virtuelle, la 3D peut rester indisponible : ouvrez l'outil sur votre PC. Le Plan 2D, les Baies et la Carte marchent sans elle.", (err as Error).message);
      }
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
