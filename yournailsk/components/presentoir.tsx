"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { duree, euros, poses } from "@/lib/site";

/** Silhouettes d'ongles, pointe vers le haut, dans un carré de 1 × 1. */
const FORMES = {
  carre: "M.1,.05 Q.1,0 .18,0 L.82,0 Q.9,0 .9,.05 L1,.74 C1,.92 .78,1 .5,1 C.22,1 0,.92 0,.74 Z",
  amande: "M.5,0 C.7,0 .9,.2 .96,.46 L1,.74 C1,.92 .78,1 .5,1 C.22,1 0,.92 0,.74 L.04,.46 C.1,.2 .3,0 .5,0 Z",
  ballerine: "M.24,.03 Q.25,0 .32,0 L.68,0 Q.75,0 .76,.03 L.97,.5 L1,.74 C1,.92 .78,1 .5,1 C.22,1 0,.92 0,.74 L.03,.5 Z",
};
const FORME: Record<string, keyof typeof FORMES> = {
  simple: "ballerine",
  french: "carre",
  "deco-1": "amande",
  "deco-2": "amande",
  "full-deco": "amande",
  duo: "ballerine",
  combo: "amande",
  pedicure: "carre",
};
const DEPART = 3;

export function Presentoir() {
  const rail = useRef<HTMLUListElement>(null);
  const [actif, setActif] = useState(DEPART);
  const glisse = useRef({ x: 0, depart: 0, enCours: false, bouge: false });

  const placer = useCallback(() => {
    const r = rail.current;
    if (!r) return;
    const milieu = r.scrollLeft + r.clientWidth / 2;
    let proche = 0;
    let min = Infinity;
    Array.from(r.children).forEach((el, i) => {
      const li = el as HTMLElement;
      const d = (li.offsetLeft + li.offsetWidth / 2 - milieu) / li.offsetWidth;
      if (Math.abs(d) < min) [min, proche] = [Math.abs(d), i];
      const a = Math.min(Math.abs(d), 3);
      (li.firstElementChild as HTMLElement).style.transform =
        `translateY(${a * a * 2}%) rotate(${Math.max(-3, Math.min(3, d)) * 4}deg) scale(${1 - Math.min(a, 1) * 0.2})`;
    });
    setActif(proche);
  }, []);

  const aller = useCallback((i: number, doux = true) => {
    const r = rail.current;
    const li = r?.children[Math.max(0, Math.min(poses.length - 1, i))] as HTMLElement | undefined;
    if (!r || !li) return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    r.scrollTo({ left: li.offsetLeft + li.offsetWidth / 2 - r.clientWidth / 2, behavior: doux && !reduit ? "smooth" : "instant" });
  }, []);

  useEffect(() => {
    const r = rail.current;
    if (!r) return;
    let image = 0;
    const suivre = () => {
      cancelAnimationFrame(image);
      image = requestAnimationFrame(placer);
    };
    aller(DEPART, false);
    suivre();
    r.addEventListener("scroll", suivre, { passive: true });
    window.addEventListener("resize", suivre);
    return () => {
      cancelAnimationFrame(image);
      r.removeEventListener("scroll", suivre);
      window.removeEventListener("resize", suivre);
    };
  }, [aller, placer]);

  // Glisser à la souris ; au doigt, le défilement natif suffit.
  function bouger(e: React.PointerEvent) {
    const g = glisse.current;
    if (!g.enCours || !rail.current) return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) > 5) {
      g.bouge = true;
      rail.current.style.scrollSnapType = "none";
    }
    if (g.bouge) rail.current.scrollLeft = g.depart - dx;
  }
  function lacher() {
    const g = glisse.current;
    if (!g.enCours) return;
    g.enCours = false;
    if (g.bouge && rail.current) {
      aller(actif);
      setTimeout(() => {
        if (rail.current) rail.current.style.scrollSnapType = "";
        g.bouge = false;
      }, 450);
    }
  }

  const pose = poses[actif];

  return (
    <section aria-label="Choisir une pose" className="overflow-hidden">
      <svg width="0" height="0" aria-hidden className="absolute">
        <defs>
          {Object.entries(FORMES).map(([id, d]) => (
            <clipPath key={id} id={`ongle-${id}`} clipPathUnits="objectBoundingBox"><path d={d} /></clipPath>
          ))}
        </defs>
      </svg>

      <ul
        ref={rail}
        className="presentoir relative flex cursor-grab snap-x snap-mandatory overflow-x-auto overflow-y-hidden pb-8 select-none md:pb-24 active:cursor-grabbing"
        onPointerDown={(e) => {
          if (e.pointerType === "mouse")
            glisse.current = { x: e.clientX, depart: rail.current!.scrollLeft, enCours: true, bouge: false };
        }}
        onPointerMove={bouger}
        onPointerUp={lacher}
        onPointerLeave={lacher}
      >
        {poses.map((p, i) => (
          <li key={p.slug} className="w-(--ongle) shrink-0 snap-center">
            <button
              type="button"
              aria-label={p.nom}
              aria-pressed={i === actif}
              onClick={() => !glisse.current.bouge && aller(i)}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && aller(i)}
              className="group block w-full origin-bottom cursor-[inherit] outline-none"
            >
              <span className="relative block aspect-[5/8] group-focus-visible:brightness-125" style={{ clipPath: `url(#ongle-${FORME[p.slug]})` }}>
                <Image src={p.photo} alt="" fill draggable={false} loading="eager" sizes="300px" className="object-cover" style={{ objectPosition: p.cadrage }} />
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="mx-auto flex max-w-xl relative items-center justify-between gap-2 px-3 md:-mt-14">
        <Button variant="ghost" className="size-12" aria-label="Pose précédente" disabled={actif === 0} onClick={() => aller(actif - 1)}>
          <IconChevronLeft className="size-7" />
        </Button>
        <div className="text-center" aria-live="polite">
          <p className="font-heading text-2xl leading-tight md:text-4xl">{pose.nom}</p>
          <p className="mt-1 text-lg text-primary">
            {pose.prix === null ? "Prix selon le modèle" : euros(pose.prix)}, {duree(pose.minutes)}
          </p>
        </div>
        <Button variant="ghost" className="size-12" aria-label="Pose suivante" disabled={actif === poses.length - 1} onClick={() => aller(actif + 1)}>
          <IconChevronRight className="size-7" />
        </Button>
      </div>
      <div className="mt-4 px-5 text-center">
        <Link href={`/reserver/${pose.slug}/`} className={buttonVariants({ className: "h-13 w-full px-8 text-base sm:w-auto" })}>
          Réserver cette pose
        </Link>
      </div>
    </section>
  );
}
