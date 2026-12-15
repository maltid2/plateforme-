"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, RotateCcw, X, Zap } from "lucide-react";
import { SITE, type Severite } from "./donnees";
import { classement, inventaire, simuler, type EtatPanne } from "./panne";
import type { Fiche, Pilote, Survol } from "./scene";

const SEV_LABEL: Record<Severite, string> = { crit: "Critique", high: "Élevé", med: "Moyen" };
const SEV_COULEUR: Record<Severite, string> = { crit: "#FF5B5B", high: "#FF9F43", med: "#FFD166" };

const ETAT_LABEL: Record<EtatPanne, string> = {
  panne: "En panne", "hors-tension": "Hors tension", isole: "Isolé du réseau", degrade: "Dégradé",
};
// Coupé se lit en gris, comme dans la scène : c'est l'absence qui compte.
const ETAT_COULEUR: Record<EtatPanne, string> = {
  panne: "#FF5B5B", "hors-tension": "#8B98A8", isole: "#8B98A8", degrade: "#FFD166",
};
const ORDRE: Record<EtatPanne, number> = { panne: 0, "hors-tension": 1, isole: 2, degrade: 3 };

// Le relevé est figé : l'inventaire et le classement des pannes se calculent
// une fois au chargement du module, pas à chaque rendu.
const NOEUDS = inventaire(SITE);
const PAR_ID = new Map(NOEUDS.map((n) => [n.id, n]));
const SCENARIOS = classement(SITE);

/** La fiche d'un équipement, pour l'ouvrir depuis la liste d'impact. */
function ficheDe(id: string): Fiche | null {
  for (const et of SITE.etages) {
    for (const b of et.baies) {
      const d = b.devices.find((x) => x.id === id);
      if (d) return { id, kind: d.kind, name: d.name, pos: d.pos, kv: d.kv, vulns: d.vulns };
    }
    const p = et.postes.find((x) => x.id === id);
    if (p) return { id, kind: /imprimante/i.test(p.nom) ? "Imprimante réseau" : "Poste de travail",
                    name: p.nom, pos: "hors baie", kv: p.kv, vulns: p.vulns };
    const bo = et.bornes.find((x) => x.id === id);
    if (bo) return { id, kind: "Borne Wi-Fi", name: bo.nom, pos: "plafond · open space", kv: bo.kv, vulns: bo.vulns };
  }
  return null;
}

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

/**
 * L'habillage du jumeau 3D. La scène vit dans scene.ts et ne connaît que
 * trois rappels ; tout ce qui est lisible — fil d'Ariane, étages, fiche —
 * est rendu ici, donc reste dans le flux React et dans le thème du site.
 */
export default function Jumeau({ pleinEcran = false }: { pleinEcran?: boolean } = {}) {
  const hote = useRef<HTMLDivElement>(null);
  const pilote = useRef<Pilote | null>(null);
  const [iEtage, setEtage] = useState(0);
  const [baie, setBaie] = useState<string | null>(null);
  const [fiche, setFiche] = useState<Fiche | null>(null);
  const [survol, setSurvol] = useState<Survol>(null);
  const [etat, setEtat] = useState<"attente" | "prete" | "impossible">("attente");
  // Sur un écran étroit, le plateau entier tient dans quelques centaines de
  // pixels : illisible, et 600 Ko de three.js téléchargés en données
  // mobiles pour ça. On y sert un aperçu, la 3D reste au grand écran.
  const [large, setLarge] = useState<boolean | null>(null);
  // La simulation : l'équipement qu'on fait tomber, et la liste des pannes
  // les plus lourdes, ouverte à la demande.
  const [panne, setPanne] = useState<string | null>(null);
  const [choix, setChoix] = useState(false);
  const impact = useMemo(() => (panne ? simuler(SITE, panne, NOEUDS) : null), [panne]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const lire = () => setLarge(mq.matches);
    lire();
    mq.addEventListener("change", lire);
    return () => mq.removeEventListener("change", lire);
  }, []);

  useEffect(() => {
    if (large !== true) return;
    const el = hote.current;
    if (!el) return;
    let annule = false;
    let p: Pilote | null = null;

    // three.js pèse plusieurs centaines de kilo-octets : on ne le charge que
    // lorsque la section approche de l'écran, jamais pour un visiteur qui
    // s'arrête avant. Le repli statique reste affiché jusque-là.
    const io = new IntersectionObserver(
      (entrees) => {
        if (!entrees.some((e) => e.isIntersecting)) return;
        io.disconnect();
        import("./scene")
          .then(({ demarrer }) => {
            if (annule || !hote.current) return;
            p = demarrer(hote.current, {
              surBaie: setBaie,
              surFiche: setFiche,
              surSurvol: setSurvol,
            });
            pilote.current = p;
            setEtat("prete");
          })
          .catch(() => { if (!annule) setEtat("impossible"); });
      },
      { rootMargin: "300px 0px" }
    );
    io.observe(el);

    return () => {
      annule = true;
      io.disconnect();
      p?.detruire();
      pilote.current = null;
    };
  }, [large]);

  const allerEtage = useCallback((i: number) => {
    setEtage(i);
    setFiche(null);
    pilote.current?.allerEtage(i);
  }, []);

  // La scène peut arriver après le choix d'une panne : on réapplique quand
  // elle devient prête, pas seulement quand la panne change.
  useEffect(() => {
    pilote.current?.appliquerPanne(impact?.touches ?? null);
  }, [impact, etat]);

  const simulerPanne = useCallback((id: string) => {
    const n = PAR_ID.get(id);
    if (!n) return;
    setPanne(id);
    setChoix(false);
    if (n.etage !== iEtage) allerEtage(n.etage);
  }, [iEtage, allerEtage]);

  const voir = useCallback((id: string) => {
    const n = PAR_ID.get(id);
    if (!n) return;
    if (n.etage !== iEtage) allerEtage(n.etage);
    setFiche(ficheDe(id));
  }, [iEtage, allerEtage]);

  const touches = useMemo(() => {
    if (!impact) return [];
    return [...impact.touches.entries()]
      .map(([id, t]) => ({ id, ...t, n: PAR_ID.get(id)! }))
      // L'origine d'abord, puis l'étage qu'on regarde : la liste doit
      // nommer ce qui est assombri à l'écran avant ce qui est ailleurs.
      .sort((a, b) =>
        Number(b.etat === "panne") - Number(a.etat === "panne") ||
        Number(b.n.etage === iEtage) - Number(a.n.etage === iEtage) ||
        ORDRE[a.etat] - ORDRE[b.etat]);
  }, [impact, iEtage]);

  const et = SITE.etages[iEtage];
  const etatFiche = fiche && impact?.touches.get(fiche.id);
  const noeudFiche = fiche ? PAR_ID.get(fiche.id) : undefined;

  if (large !== true) {
    return (
      <figure className="overflow-hidden rounded-2xl border border-line bg-bg">
        <Image
          src="/jumeau-apercu.webp"
          alt="Maquette 3D d'un rez-de-chaussée : deux baies dans le local technique, cloison vitrée, et un plateau de douze postes relié par son câblage."
          width={1020}
          height={503}
          className="h-auto w-full"
          sizes="100vw"
        />
        <figcaption className="border-t border-line px-4 py-3 text-xs text-muted">
          Aperçu. La maquette se parcourt sur écran large — ou pendant la visite
          du technicien, directement sur votre infrastructure.
        </figcaption>
      </figure>
    );
  }

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-line bg-bg ${pleinEcran ? "h-full" : "h-[clamp(420px,62vh,660px)]"}`}>
      <div ref={hote} className="absolute inset-0" aria-hidden="true" />

      {etat !== "prete" && (
        <div className="absolute inset-0 grid place-items-center px-6 text-center">
          <p className="max-w-sm text-sm text-muted">
            {etat === "impossible"
              ? "Votre navigateur n'affiche pas la 3D. La maquette reste consultable lors de la visite sur site."
              : "Chargement de la maquette…"}
          </p>
        </div>
      )}

      {/* ----- fil d'Ariane et titre ----- */}
      <div className="pointer-events-none absolute inset-x-0 top-0 p-4 sm:p-6">
        <div className="pointer-events-auto flex items-center gap-2 text-xs text-muted">
          <span>{SITE.nom}</span>
          <span className="opacity-40">›</span>
          {baie ? (
            <>
              <button
                type="button"
                onClick={() => { pilote.current?.revenirEtage(); }}
                className="rounded text-muted transition-colors hover:text-acc-violet focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc-violet"
              >
                {et.nom}
              </button>
              <span className="opacity-40">›</span>
              <b className="font-semibold text-ink">{baie}</b>
            </>
          ) : (
            <b className="font-semibold text-ink">{et.nom}</b>
          )}
        </div>
        <h3 className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">{baie ?? et.nom}</h3>
        <p className="mt-0.5 text-xs text-muted sm:text-sm">
          {baie ? et.baies.find((b) => b.nom === baie)?.sous : et.sous}
        </p>
        {baie && (
          <button
            type="button"
            onClick={() => pilote.current?.revenirEtage()}
            className="pointer-events-auto mt-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-white/[0.09]"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Revenir à l&apos;étage
          </button>
        )}
      </div>

      {/* ----- sélecteur d'étages : le RDC en bas, comme dans un ascenseur ----- */}
      <div className="absolute left-4 top-1/2 flex -translate-y-1/2 flex-col-reverse gap-2 sm:left-6">
        {SITE.etages.map((e, i) => (
          <button
            key={e.id}
            type="button"
            onClick={() => allerEtage(i)}
            aria-current={i === iEtage ? "true" : undefined}
            className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors sm:gap-3 sm:px-3 ${
              i === iEtage
                ? "border-acc-violet bg-acc-violet/12"
                : "border-line bg-bg2/90 hover:border-acc-violet/40"
            }`}
          >
            <span className={`w-7 font-mono text-[11px] ${i === iEtage ? "text-acc-violet" : "text-muted"}`}>
              {e.num}
            </span>
            <span className="hidden sm:block">
              <span className="block text-[13px] font-semibold">{e.nom}</span>
              <span className="block text-[11px] text-muted">
                {impact
                  ? `${impact.coupesParEtage[i]} coupés · ${impact.degradesParEtage[i]} dégradés`
                  : <>{e.baies.length} baie{e.baies.length > 1 ? "s" : ""} · {e.postes.length} postes ·{" "}
                    {e.bornes.length} bornes</>}
              </span>
            </span>
            <span
              className="h-2 w-2 flex-none rounded-full"
              style={{
                background: !impact
                  ? SEV_COULEUR[e.pire]
                  : impact.coupesParEtage[i] || impact.origine.etage === i
                    ? ETAT_COULEUR.panne
                    : impact.degradesParEtage[i] ? ETAT_COULEUR.degrade : "#3DDC97",
              }}
            />
          </button>
        ))}
      </div>

      {/* ----- étiquette de survol ----- */}
      {survol && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-9 whitespace-nowrap rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs font-semibold"
          style={{ left: survol.x, top: survol.y }}
        >
          {survol.nom}
        </div>
      )}

      {/* ----- colonne de droite : simulation, puis fiche ----- */}
      <div className="pointer-events-none absolute bottom-14 right-4 top-4 flex w-[340px] flex-col items-end gap-3 sm:right-6 sm:top-6 lg:w-[370px]">
        {impact ? (
          <div className="pointer-events-auto flex max-h-[58%] w-full flex-none flex-col rounded-2xl border border-sev-critical/40 bg-bg2/95 p-4 backdrop-blur">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-sev-critical">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sev-critical" /> Panne simulée
              </span>
              <button
                type="button"
                onClick={() => setPanne(null)}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-ink transition-colors hover:bg-white/[0.09] focus-visible:outline focus-visible:outline-2 focus-visible:outline-acc-violet"
              >
                <RotateCcw className="h-3 w-3" /> Rétablir
              </button>
            </div>
            <button
              type="button"
              onClick={() => voir(impact.origine.id)}
              className="mt-2 text-left text-base font-bold tracking-tight hover:text-acc-violet"
            >
              {impact.origine.nom}
            </button>
            <p className="text-xs text-muted">
              {impact.origine.kind} · {SITE.etages[impact.origine.etage].nom}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-line bg-white/[0.02] px-3 py-2">
                <p className="text-xl font-bold tabular-nums">{impact.coupes}</p>
                <p className="text-[11px] text-muted">coupés du réseau</p>
              </div>
              <div className="rounded-xl border border-line bg-white/[0.02] px-3 py-2">
                <p className="text-xl font-bold tabular-nums" style={{ color: impact.degrades ? ETAT_COULEUR.degrade : undefined }}>
                  {impact.degrades}
                </p>
                <p className="text-[11px] text-muted">en mode dégradé</p>
              </div>
            </div>
            {impact.coupesParEtage.filter((n, i) => n + impact.degradesParEtage[i] > 0).length > 1 && (
              <p className="mt-2 text-[11px] text-muted">
                La panne traverse les étages : vérifiez aussi{" "}
                {SITE.etages
                  .filter((_, i) => i !== iEtage && impact.coupesParEtage[i] + impact.degradesParEtage[i] > 0)
                  .map((e) => e.nom.toLowerCase())
                  .join(", ")}
                .
              </p>
            )}
            {touches.length > 1 ? (
              <ul className="-mx-1 mt-3 min-h-0 space-y-0.5 overflow-y-auto overscroll-contain px-1">
                {touches.slice(1).map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => voir(t.id)}
                      className="flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/[0.05]"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full" style={{ background: ETAT_COULEUR[t.etat] }} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-[13px] font-medium">{t.n.nom}</span>
                          <span className="flex-none font-mono text-[10px] text-muted">{SITE.etages[t.n.etage].num}</span>
                        </span>
                        <span className="block text-[11px] leading-snug text-muted">
                          {ETAT_LABEL[t.etat]} · {t.cause}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[13px] text-sev-low">✓ Rien d&apos;autre ne dépend de cet équipement</p>
            )}
          </div>
        ) : choix ? (
          <div className="pointer-events-auto w-full flex-none rounded-2xl border border-line bg-bg2/95 p-4 backdrop-blur">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-acc-violet">Ce qui coupe le plus</span>
              <button
                type="button"
                onClick={() => setChoix(false)}
                aria-label="Fermer"
                className="grid h-6 w-6 place-items-center rounded-full bg-white/[0.06] text-muted transition-colors hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Les points uniques de défaillance du site, du plus lourd au moindre. Ou cliquez
              n&apos;importe quel équipement, puis « Simuler sa panne ».
            </p>
            <ol className="mt-3 space-y-1">
              {SCENARIOS.map((sc) => (
                <li key={sc.origine.id}>
                  <button
                    type="button"
                    onClick={() => simulerPanne(sc.origine.id)}
                    className="flex w-full items-center gap-3 rounded-xl border border-line bg-white/[0.02] px-3 py-2 text-left transition-colors hover:border-sev-critical/50 hover:bg-white/[0.05]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold">{sc.origine.nom}</span>
                      <span className="block text-[11px] text-muted">
                        {sc.origine.kind} · {SITE.etages[sc.origine.etage].num}
                      </span>
                    </span>
                    <span className="flex-none text-right text-[11px] leading-tight">
                      {sc.coupes > 0 && <span className="block font-semibold text-ink">{pluriel(sc.coupes, "coupé")}</span>}
                      {sc.degrades > 0 && <span className="block text-sev-medium">{pluriel(sc.degrades, "dégradé")}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setChoix(true)}
            className="pointer-events-auto inline-flex flex-none items-center gap-2 rounded-full border border-line bg-bg2/90 px-3.5 py-2 text-xs font-semibold text-ink backdrop-blur transition-colors hover:border-sev-critical/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-acc-violet"
          >
            <Zap className="h-3.5 w-3.5 text-sev-critical" /> Simuler une panne
          </button>
        )}

        {/* ----- fiche d'équipement ----- */}
        {fiche && (
          <div className="pointer-events-auto relative min-h-0 w-full overflow-y-auto overscroll-contain rounded-2xl border border-line bg-bg2/95 p-4 backdrop-blur sm:p-5">
            <button
              type="button"
              onClick={() => setFiche(null)}
              aria-label="Fermer la fiche"
              className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-white/[0.06] text-muted transition-colors hover:text-ink"
            >
              ×
            </button>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-acc-violet">{fiche.kind}</span>
            <h4 className="mt-2 pr-8 text-lg font-bold tracking-tight">{fiche.name}</h4>
            <p className="mt-1 font-mono text-xs text-muted">{fiche.pos}</p>
            {etatFiche && (
              <div
                className="mt-3 rounded-xl border px-3 py-2 text-xs"
                style={{ borderColor: `${ETAT_COULEUR[etatFiche.etat]}55`, background: `${ETAT_COULEUR[etatFiche.etat]}14` }}
              >
                <b style={{ color: ETAT_COULEUR[etatFiche.etat] }}>{ETAT_LABEL[etatFiche.etat]}</b>
                <span className="text-muted"> · {etatFiche.cause}</span>
              </div>
            )}
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
              {fiche.kv.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-mono text-xs">{v}</dd>
                </div>
              ))}
            </dl>
            {fiche.vulns.length > 0 ? (
              <>
                <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">Points relevés</p>
                {fiche.vulns.map((v) => (
                  <div key={v.id} className="mt-2.5 rounded-xl border border-line bg-white/[0.02] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <code className="font-mono text-xs font-semibold">{v.id}</code>
                      <span
                        className="whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold"
                        style={{ background: `${SEV_COULEUR[v.sev]}22`, color: SEV_COULEUR[v.sev] }}
                      >
                        {SEV_LABEL[v.sev]}
                        {v.score ? ` · ${v.score}` : ""}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">{v.txt}</p>
                  </div>
                ))}
              </>
            ) : (
              <p className="mt-4 text-[13px] text-sev-low">✓ Aucun point relevé sur cet équipement</p>
            )}
            {noeudFiche && !noeudFiche.passif && (
              impact?.origine.id === fiche.id ? (
                <button
                  type="button"
                  onClick={() => setPanne(null)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-white/[0.04] px-3 py-2 text-xs font-semibold transition-colors hover:bg-white/[0.08]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Rétablir l&apos;équipement
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => simulerPanne(fiche.id)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sev-critical/40 bg-sev-critical/10 px-3 py-2 text-xs font-semibold text-sev-critical transition-colors hover:bg-sev-critical/15"
                >
                  <Zap className="h-3.5 w-3.5" /> Simuler sa panne
                </button>
              )
            )}
          </div>
        )}
      </div>

      {/* ----- bas de cadre ----- */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-4 sm:p-6">
        <p className="text-xs text-muted">
          {impact
            ? "Assombri : coupé du réseau · ambre : mode dégradé"
            : baie ? "Cliquez sur un équipement pour sa fiche" : "Cliquez sur une baie pour l'ouvrir · sur un poste pour sa fiche"}
        </p>
        <span className="hidden rounded-md border border-line px-2.5 py-1 text-[10px] uppercase tracking-[0.1em] text-muted/70 sm:block">
          Données de démonstration
        </span>
      </div>
    </div>
  );
}
