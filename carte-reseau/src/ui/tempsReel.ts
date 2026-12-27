/**
 * Mode temps réel : actif seulement quand la page est servie par le relais
 * (« Relais temps reel.bat », http://localhost sur le PC du site). Le fichier
 * ouvert en double-clic, lui, ne se connecte à rien (connect-src 'none').
 *
 * À l'ouverture, la carte du site est reprise des relevés que sert le relais ;
 * ensuite, à chaque relevé, les câbles s'animent : couleur selon la charge,
 * sens du trafic, débit écrit sur les liens entre switchs.
 */
import { informer } from "../boites.ts";
import type { Plan2D, TraficLien } from "../plan2d.ts";
import type { Inventaire } from "../saisie.ts";
import { debit, mesurer, type BilanTrafic, type EtatRelais, type MesureLien } from "../trafic.ts";
import { vitesse } from "../flux.ts";
import { pl } from "./outils.ts";

export const serviParRelais = () => location.protocol === "http:" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

export type ContexteTempsReel = {
  inv: () => Inventaire;
  plan: Plan2D;
  /** Ouvre la topologie de ce site si elle existe déjà sur ce poste. */
  ouvrirSite: (nom: string) => boolean;
  importerReleves: (fichiers: File[]) => Promise<void>;
  /** Après chaque mesure ; null quand le relais s'arrête. */
  surMesure: (b: BilanTrafic | null) => void;
  /** Où poser le voyant « Temps réel ». */
  barre: HTMLElement;
};

const RESEAU = ["switch", "passerelle", "parefeu", "borne", "nvr", "serveur", "nas"];

/** L'allure d'un câble d'après sa mesure. */
function allure(m: MesureLien, etiquette: boolean): TraficLien {
  const sens = (m.aVersB ?? 0) >= (m.bVersA ?? 0) ? "" : "inverse";
  const cap = m.capaciteMbps ? ` de ${vitesse(m.capaciteMbps)}` : "";
  if (!m.haut) return { classes: ["t-coupe"], texte: etiquette ? "coupé" : undefined, titre: `Temps réel (${m.par}) : port coupé` };
  if (m.aVersB === null || m.bVersA === null) return { classes: [], titre: `Temps réel (${m.par}) : premier relevé, débit au suivant` };
  const max = Math.max(m.aVersB, m.bVersA);
  const charge = m.charge === null ? "" : ` · ${Math.round(m.charge * 100)} %${cap}`;
  const classes = [
    m.charge === null || m.charge < 0.5 ? "t-ok" : m.charge < 0.7 ? "t-lim" : "t-sat",
    ...(max > 1000 ? ["flux", max < 5e6 ? "t-lent" : max < 2e8 ? "t-moyen" : "t-vif"] : []),
    ...(sens ? [sens] : []),
  ];
  return {
    classes,
    texte: etiquette ? `${debit(max)}${m.charge === null ? "" : ` · ${Math.round(m.charge * 100)} %`}` : undefined,
    titre: `Temps réel (${m.par}) : → ${debit(m.aVersB)} · ← ${debit(m.bVersA)}${charge}`,
  };
}

export function creerTempsReel(ctx: ContexteTempsReel) {
  const voyant = Object.assign(document.createElement("button"), { type: "button", className: "voyant-tr", title: "Trafic en temps réel (relais du site) : détails" });
  let dernier: BilanTrafic | null = null, intervalle = 10, echecs = 0;

  function afficher(etat: EtatRelais) {
    const inv = ctx.inv();
    const b = mesurer(inv, etat);
    dernier = b;
    const genre = new Map(inv.equipements.map((e) => [e.nom, e.genre]));
    const traits = new Map<string, TraficLien>();
    for (const l of inv.liaisons) {
      const m = b.liens.get(`${l.a}|${l.portA ?? ""}|${l.b}|${l.portB ?? ""}`);
      // Débit écrit seulement entre équipements d'infrastructure : sur chaque caméra, ce serait illisible.
      if (m) traits.set(m.cle, allure(m, RESEAU.includes(genre.get(l.a) ?? "") && RESEAU.includes(genre.get(l.b) ?? "")));
    }
    ctx.plan.trafic(traits);
    ctx.surMesure(b);
    const ok = b.switchs.filter((s) => s.joignable).length;
    voyant.className = `voyant-tr ${ok === b.switchs.length ? "tr-ok" : ok ? "tr-partiel" : "tr-hs"}`;
    voyant.innerHTML = `<i></i>Temps réel · ${ok}/${b.switchs.length} switch${b.switchs.length > 1 ? "s" : ""}${b.coupes.length ? ` · ${pl(b.coupes.length, "port coupé", "ports coupés")}` : ""}`;
  }

  async function relever() {
    try {
      const r = await fetch("/etat.json", { cache: "no-store" });
      const etat = (await r.json()) as EtatRelais;
      intervalle = Math.max(5, etat.intervalle || 10);
      echecs = 0;
      afficher(etat);
    } catch {
      // Relais arrêté (fenêtre fermée) : on le dit, et on efface les débits devenus faux.
      if (++echecs >= 2) { ctx.plan.trafic(null); ctx.surMesure(null); dernier = null; voyant.className = "voyant-tr tr-hs"; voyant.innerHTML = "<i></i>Relais arrêté"; }
    }
    setTimeout(relever, intervalle * 1000);
  }

  voyant.addEventListener("click", () => {
    if (!dernier) { void informer("Relais arrêté", "La page ne reçoit plus de mesures. Relancez « Relais temps reel.bat » sur ce PC, puis rechargez la page."); return; }
    const b = dernier;
    const charges = [...b.liens.values()].filter((m) => m.charge !== null).sort((x, y) => y.charge! - x.charge!).slice(0, 5);
    void informer("Trafic en temps réel", [
      `Mesures d'il y a ${b.age} s, relevées toutes les ${intervalle} s par le relais (lecture SNMP seule).`,
      "",
      "Switchs :",
      ...b.switchs.map((s) => `• ${s.nom} (${s.ip}) : ${s.joignable ? "répond" : `ne répond pas — ${s.erreur}`}`),
      ...(b.absents.length ? ["", `Switchs de la carte que le relais ne relève pas : ${b.absents.join(", ")} (ajoutez leur IP dans switchs.txt du site).`] : []),
      ...(charges.length ? ["", "Liens les plus chargés :", ...charges.map((m) => `• ${m.par} : ${Math.round(m.charge! * 100)} % (${debit(Math.max(m.aVersB ?? 0, m.bVersA ?? 0))})`)] : []),
      ...(b.coupes.length ? ["", "Ports coupés :", ...b.coupes.map((c) => `• ${c.eq} : ${c.switch} port ${c.port}`)] : []),
    ].join("\n"));
  });

  return {
    /** Reprend la carte du site servie par le relais, puis lance les relevés. */
    async demarrer() {
      voyant.className = "voyant-tr"; voyant.innerHTML = "<i></i>Temps réel : connexion…";
      ctx.barre.append(voyant);
      try {
        const r = (await (await fetch("/releves.json", { cache: "no-store" })).json()) as { site: string; fichiers: { chemin: string; nom: string; b64: string }[] };
        if (r.site && !ctx.ouvrirSite(r.site) && r.fichiers.length) {
          const fichiers = r.fichiers.map((f) => {
            const octets = Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0));
            const fichier = new File([octets], f.nom);
            Object.defineProperty(fichier, "webkitRelativePath", { value: f.chemin });
            return fichier;
          });
          await ctx.importerReleves(fichiers);
        }
      } catch { /* pas de relevés servis : on garde la carte du poste */ }
      void relever();
    },
  };
}
