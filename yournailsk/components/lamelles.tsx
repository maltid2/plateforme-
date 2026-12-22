"use client";

import Image from "next/image";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { poses } from "@/lib/site";

export type CommandeLamelles = { vers: (i: number, tours?: number, direct?: boolean) => Promise<boolean> };
const NB = 6;

/**
 * La photo est coupée en lamelles verticales. Chaque lamelle tourne comme un rouleau,
 * une sur deux dans l'autre sens, et toutes s'arrêtent alignées sur la même photo.
 */
export function Lamelles({ ref, depart, className = "" }: { ref: React.Ref<CommandeLamelles>; depart: number; className?: string }) {
  const boite = useRef<HTMLDivElement>(null);
  const bandes = useRef<(HTMLDivElement | null)[]>([]);
  const actuelle = useRef(depart);
  const partie = useRef(0);
  const [pistes, setPistes] = useState<number[][]>(() => Array.from({ length: NB }, () => [depart]));
  const [video, setVideo] = useState<number>();

  const vers = useCallback(async (i: number, tours = 0, direct = false) => {
    const numero = ++partie.current;
    const de = actuelle.current;
    actuelle.current = i;
    const reduit = direct || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    flushSync(() => {
      setVideo(undefined);
      setPistes(
        reduit
          ? Array.from({ length: NB }, () => [i])
          : Array.from({ length: NB }, (_, c) => [de, ...Array.from({ length: tours }, (_, k) => (k * 3 + c * 5 + i + 1) % poses.length), i]),
      );
    });
    if (!reduit) {
      boite.current?.classList.add("lamelles-tournent");
      const fins = bandes.current.map((b, c) => {
        const n = tours + 1;
        const bas = c % 2 === 1;
        return b?.animate([{ transform: "translateY(0)" }, { transform: `translateY(${bas ? n * 100 : -n * 100}%)` }], {
          duration: tours ? 1500 + c * 260 : 520,
          delay: tours ? 0 : c * 55,
          easing: tours ? "cubic-bezier(.2,.6,.1,1)" : "cubic-bezier(.7,0,.2,1)",
          fill: "both",
        });
      });
      await Promise.all(fins.map((f) => f?.finished.catch(() => {})));
      if (numero !== partie.current) return false;
      boite.current?.classList.remove("lamelles-tournent");
      flushSync(() => setPistes(Array.from({ length: NB }, () => [i])));
      fins.forEach((f) => f?.cancel());
    }
    if (poses[i].video) setVideo(i);
    return true;
  }, []);

  useImperativeHandle(ref, () => ({ vers }), [vers]);
  useEffect(() => () => void partie.current++, []);

  return (
    <div ref={boite} aria-hidden className={`lamelles relative ${className}`}>
      {pistes.map((piste, c) => (
        <div key={c} className="lamelle">
          <div ref={(el) => void (bandes.current[c] = el)} className="bande">
            {piste.map((p, k) => (
              <div key={k} style={{ position: "absolute", inset: 0, top: `${(c % 2 ? -k : k) * 100}%` }}>
                <div style={{ width: `${NB * 100}%`, left: `${-c * 100}%` }}>
                  <Image src={poses[p].photo} alt="" fill loading="eager" draggable={false} sizes="100vw" className="object-cover" style={{ objectPosition: poses[p].cadrage }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      {video !== undefined && (
        <video src={poses[video].video} poster={poses[video].photo} autoPlay muted loop playsInline className="absolute inset-0 size-full object-cover" />
      )}
    </div>
  );
}
