"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Logo } from "@/components/logo";
import { Media } from "@/components/media";
import { poses } from "@/lib/site";

export type CommandeRoulette = { lancer: () => void };

const COLONNES = 5;
const MILIEU = 2;
const CARRES = 30;
const N = poses.length;
const poseDe = (colonne: number, i: number) => (i + colonne * 3) % N;

/** La roulette joue à chaque chargement ; en revenant d'une autre page du site, la pose change sans elle. */
let dejaJouee = false;

/** Une pose au hasard, jamais deux fois la même de suite. */
function piocher() {
  let derniere = -1;
  try {
    derniere = Number(localStorage.getItem("derniere-pose") ?? -1);
  } catch {}
  let i = Math.floor(Math.random() * N);
  if (i === derniere) i = (i + 1 + Math.floor(Math.random() * (N - 1))) % N;
  try {
    localStorage.setItem("derniere-pose", String(i));
  } catch {}
  return i;
}

function melanger() {
  const ordre = poses.map((_, i) => i);
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ordre[i], ordre[j]] = [ordre[j], ordre[i]];
  }
  return ordre;
}

/**
 * Ouverture du site : les créations défilent en carrés, la roulette s'arrête sur l'une d'elles,
 * et ce carré grandit jusqu'à devenir le fond de l'accueil. Un appui la passe.
 */
export function Roulette({ ref, surTirage }: { ref: React.Ref<CommandeRoulette>; surTirage: (i: number) => void }) {
  const voile = useRef<HTMLDivElement>(null);
  const bandes = useRef<(HTMLDivElement | null)[]>([]);
  const loupe = useRef<HTMLDivElement>(null);
  const [cible, setCible] = useState<number>();
  const [ordre, setOrdre] = useState<number[]>([]);
  const [active, setActive] = useState(true);
  const partie = useRef(0);

  const finir = useCallback(() => {
    partie.current++;
    document.documentElement.style.overflow = "";
    setActive(false);
    setCible(undefined);
  }, []);

  const lancer = useCallback(async () => {
    const numero = ++partie.current;
    const choisie = piocher();
    const melange = melanger();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      surTirage(choisie);
      return finir();
    }
    flushSync(() => {
      setActive(true);
      setCible(choisie);
      setOrdre(melange);
    });
    document.documentElement.style.overflow = "hidden";
    voile.current?.classList.add("roulette-joue");

    const arrivee = 16 + ((((melange.indexOf(choisie) - MILIEU * 3) % N) + N) % N);
    const centre = bandes.current[MILIEU]?.children[arrivee] as HTMLElement;
    const pas = (bandes.current[MILIEU]!.children[1] as HTMLElement).offsetTop;
    const y = (i: number) => `translateY(${window.innerHeight / 2 - centre.offsetHeight / 2 - i * pas}px)`;

    const tours = bandes.current.map((b, c) => {
      const versLeBas = c % 2 === 1;
      return b?.animate([{ transform: y(versLeBas ? 23.5 : 5) }, { transform: y(c === MILIEU ? arrivee : versLeBas ? 6.5 : 19) }], {
        duration: 2500 + (c === MILIEU ? 350 : c * 60),
        easing: "cubic-bezier(.16,.62,.12,1)",
        fill: "both",
      });
    });
    await tours[MILIEU]?.finished.catch(() => {});
    if (numero !== partie.current) return;

    surTirage(choisie);
    const r = centre.getBoundingClientRect();
    const l = loupe.current!;
    l.style.visibility = "visible";
    voile.current?.classList.add("roulette-choix");
    // Sur grand écran, l'accueil montre la photo sur les 60 % de droite.
    const grand = window.matchMedia("(min-width: 768px)").matches;
    const gauche = grand ? window.innerWidth * 0.4 : 0;
    const boite = (x: number, haut: number, w: number, h: number) => ({ left: `${x}px`, top: `${haut}px`, width: `${w}px`, height: `${h}px` });
    await l
      .animate([boite(r.x, r.y, r.width, r.height), boite(gauche, 0, window.innerWidth - gauche, window.innerHeight)], {
        duration: 800,
        delay: 350,
        easing: "cubic-bezier(.7,0,.15,1)",
        fill: "both",
      })
      .finished.catch(() => {});
    if (numero !== partie.current) return;
    await voile.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).finished.catch(() => {});
    if (numero === partie.current) finir();
  }, [finir, surTirage]);

  useImperativeHandle(ref, () => ({ lancer }), [lancer]);

  useEffect(() => {
    const image = requestAnimationFrame(() => {
      if (dejaJouee) {
        surTirage(piocher());
        finir();
      } else void lancer();
      dejaJouee = true;
    });
    return () => cancelAnimationFrame(image);
  }, [finir, lancer, surTirage]);

  if (!active) return null;

  return (
    <div
      ref={voile}
      aria-hidden
      className="roulette"
      onClick={() => {
        if (cible !== undefined) surTirage(cible);
        finir();
      }}
    >
      {cible !== undefined && (
        <>
          <div className="roulette-colonnes">
            {Array.from({ length: COLONNES }, (_, c) => (
              <div key={c} className="roulette-colonne" ref={(el) => void (bandes.current[c] = el)}>
                {Array.from({ length: CARRES }, (_, i) => (
                  <div key={i} className="carre"><Media pose={poses[ordre[poseDe(c, i)]]} sizes="45vw" /></div>
                ))}
              </div>
            ))}
          </div>
          <div ref={loupe} className="roulette-loupe"><Media pose={poses[cible]} sizes="100vw" /></div>
        </>
      )}
      <Logo className="roulette-logo" />
    </div>
  );
}
