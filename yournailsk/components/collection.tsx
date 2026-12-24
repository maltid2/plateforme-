"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { duree, euros, poses } from "@/lib/site";

/** Toutes les poses sur un ruban : le défilement de la page le fait avancer de côté. */
export function Collection() {
  const section = useRef<HTMLElement>(null);
  const ruban = useRef<HTMLUListElement>(null);
  const jauge = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const s = section.current!;
    const r = ruban.current!;
    const j = jauge.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    s.dataset.defile = "";
    let course = 0;
    const suivre = () => {
      const p = course ? Math.min(1, Math.max(0, -s.getBoundingClientRect().top / course)) : 0;
      r.style.transform = `translate3d(${-p * course}px,0,0)`;
      j.style.transform = `scaleX(${p})`;
    };
    const mesurer = () => {
      course = Math.max(0, r.scrollWidth - window.innerWidth);
      s.style.height = `calc(100svh + ${course}px)`;
      suivre();
    };
    // Au clavier, la page avance jusqu'à la pose qui reçoit le focus.
    const viser = (e: FocusEvent) => {
      if (!(e.target as HTMLElement).matches(":focus-visible")) return;
      const li = (e.target as HTMLElement).closest("li")!;
      s.querySelector(".collection-cadre")!.scrollLeft = 0;
      window.scrollTo({ top: s.offsetTop + Math.min(course, Math.max(0, li.offsetLeft - 24)), behavior: "instant" });
    };
    mesurer();
    const taille = new ResizeObserver(mesurer);
    taille.observe(r);
    window.addEventListener("resize", mesurer);
    window.addEventListener("scroll", suivre, { passive: true });
    r.addEventListener("focusin", viser);
    return () => {
      taille.disconnect();
      window.removeEventListener("resize", mesurer);
      window.removeEventListener("scroll", suivre);
      r.removeEventListener("focusin", viser);
    };
  }, []);

  return (
    <section ref={section} id="poses" aria-labelledby="titre-poses" className="collection">
      <div className="collection-cadre">
        <div className="flex flex-col gap-3 px-5 lg:flex-row lg:items-end lg:justify-between lg:px-10">
          <h2 id="titre-poses" className="titre">Chaque pose, <em className="dore">unique.</em></h2>
          <p className="max-w-sm leading-relaxed">Touchez une pose pour choisir la longueur et les décors, puis réserver.</p>
        </div>
        <ul ref={ruban} className="ruban">
          {poses.map((p) => (
            <li key={p.slug}>
              <Link href={`/reserver/${p.slug}/`} className="group block">
                <span className="relative block h-[44svh] min-h-64 overflow-hidden lg:h-[50svh]">
                  <Image src={p.photo} alt={p.alt} fill sizes="(min-width: 1024px) 24vw, 68vw" className="object-cover transition-transform duration-700 group-hover:scale-106" style={{ objectPosition: p.cadrage }} />
                </span>
                <span className="mt-4 flex items-baseline justify-between gap-3 font-heading text-2xl">
                  <span>{p.nom}</span>
                  <span className="shrink-0 text-primary">{p.prix === null ? "Sur modèle" : euros(p.prix)}</span>
                </span>
                <span className="mt-1 flex justify-between gap-3">
                  <span>{duree(p.minutes)}</span>
                  <span className="text-primary underline underline-offset-4">Réserver</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div aria-hidden className="mx-5 h-px bg-foreground/25 lg:mx-10"><div ref={jauge} className="h-0.75 origin-left bg-primary" style={{ transform: "scaleX(0)" }} /></div>
      </div>
    </section>
  );
}
