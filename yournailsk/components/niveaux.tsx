"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { duree, euros, poses } from "@/lib/site";

const NIVEAUX = ["french", "deco-1", "deco-2", "full-deco"].map((s) => poses.find((p) => p.slug === s)!);
const ZOOM = 0.3;

/** Au défilement : la photo se dézoome dans un carré, puis la déco change niveau par niveau. */
export function Niveaux() {
  const section = useRef<HTMLElement>(null);
  const ongle = useRef<HTMLDivElement>(null);
  const [niveau, setNiveau] = useState(0);
  const [enPlace, setEnPlace] = useState(false);

  useEffect(() => {
    const s = section.current;
    if (!s) return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let image = 0;
    const suivre = () => {
      cancelAnimationFrame(image);
      image = requestAnimationFrame(() => {
        const course = s.offsetHeight - window.innerHeight;
        const p = Math.max(0, Math.min(1, -s.getBoundingClientRect().top / course));
        const z = reduit ? 1 : Math.min(1, p / ZOOM);
        const doux = 1 - (1 - z) ** 3;
        if (ongle.current) ongle.current.style.transform = `scale(${3.4 - 2.4 * doux}) rotate(${(1 - doux) * -10}deg)`;
        setEnPlace(z > 0.75);
        setNiveau(Math.min(NIVEAUX.length - 1, Math.floor((Math.max(0, p - ZOOM) / (1 - ZOOM)) * NIVEAUX.length)));
      });
    };
    suivre();
    window.addEventListener("scroll", suivre, { passive: true });
    window.addEventListener("resize", suivre);
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener("scroll", suivre);
      window.removeEventListener("resize", suivre);
    };
  }, []);

  const actuelle = NIVEAUX[niveau];

  return (
    <section ref={section} className="relative h-[420svh]" aria-labelledby="titre-niveaux">
      <div className="sticky top-0 grid h-svh place-content-center justify-items-center gap-6 overflow-hidden px-5 lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-14 md:px-8">
        <h2
          id="titre-niveaux"
          className={`relative z-10 text-center text-4xl transition duration-500 lg:justify-self-end lg:text-right lg:text-5xl xl:text-6xl ${enPlace ? "" : "translate-y-6 opacity-0"}`}
        >
          Du French au full déco
        </h2>
        <div ref={ongle} className="relative aspect-square w-[min(88vw,46svh)] overflow-hidden rounded-[3px] will-change-transform lg:w-[min(42vw,66svh)]">
          {NIVEAUX.map((p, i) => (
            <div key={p.slug} className="absolute inset-0 transition-[clip-path] duration-700 ease-out" style={{ clipPath: i <= niveau ? "inset(0 0 0 0)" : "inset(100% 0 0 0)" }}>
              <Image src={p.photo} alt={i === niveau ? p.alt : ""} fill sizes="(min-width: 768px) 60vw, 100vw" className="object-cover" style={{ objectPosition: p.cadrage }} />
            </div>
          ))}
        </div>
        <div className={`relative z-10 text-center transition duration-500 lg:w-72 lg:justify-self-start lg:text-left ${enPlace ? "" : "translate-y-6 opacity-0"}`}>
          <p className="text-2xl">{actuelle.nom}</p>
          <p className="mt-1 text-xl text-accent">
            {actuelle.prix === null ? "Prix selon le modèle" : euros(actuelle.prix)}, {duree(actuelle.minutes)}
          </p>
          <Link href={`/reserver/${actuelle.slug}/`} className={buttonVariants({ variant: "outline", className: "mt-4 h-12 px-6 text-base" })}>
            Réserver ce niveau
          </Link>
        </div>
      </div>
    </section>
  );
}
