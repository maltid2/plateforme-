"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { duree, euros, poses, site } from "@/lib/site";

/** Mains détourées ; ox et oy situent l'ongle d'où part le recul. */
const MAINS = [
  { slug: "full-deco", l: 754, h: 1000, ox: 88, oy: 61 },
  { slug: "french", l: 814, h: 916, ox: 11, oy: 13 },
  { slug: "deco-1", l: 948, h: 1000, ox: 62, oy: 17 },
  { slug: "duo", l: 460, h: 618, ox: 36, oy: 82 },
  { slug: "deco-2", l: 602, h: 1000, ox: 30, oy: 24 },
].map((m) => ({ ...m, pose: poses.find((p) => p.slug === m.slug)! }));

/**
 * Le film d'ouverture montre une pose au salon. À la fin, les vraies mains arrivent et le néon s'allume.
 * Il ne passe qu'une fois par visite, et cède la place s'il ne peut pas démarrer.
 * Ensuite, les modèles se succèdent jusqu'à ce que la visiteuse en choisisse un.
 */
export function Accueil() {
  const [actif, setActif] = useState<number>();
  const [auto, setAuto] = useState(true);
  /** Faux tant que la première main n'a pas changé : l'ouverture démarre sans fondu. */
  const [change, setChange] = useState(false);

  const film = useRef<HTMLVideoElement>(null);
  const ouvrir = useCallback(() => {
    film.current?.pause();
    try {
      sessionStorage.setItem("film-vu", "1");
    } catch {}
    setActif((a) => a ?? Math.floor(Math.random() * MAINS.length));
  }, []);

  useEffect(() => {
    let vu = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      vu ||= sessionStorage.getItem("film-vu") === "1";
    } catch {}
    const video = film.current;
    if (vu || !video) {
      const image = requestAnimationFrame(ouvrir);
      return () => cancelAnimationFrame(image);
    }
    // Lecture refusée (économie d'énergie) ou réseau trop lent : on passe à la suite.
    let demonte = false;
    video.play().catch(() => !demonte && ouvrir());
    const secours = setTimeout(() => video.currentTime === 0 && ouvrir(), 4000);
    return () => {
      demonte = true;
      clearTimeout(secours);
    };
  }, [ouvrir]);

  useEffect(() => {
    if (!auto || actif === undefined || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => {
      setChange(true);
      setActif((actif + 1) % MAINS.length);
    }, 5200);
    return () => clearTimeout(t);
  }, [actif, auto]);

  const pose = MAINS[actif ?? 0].pose;
  const doigt = useRef<number>(undefined);
  function choisir(i: number) {
    setAuto(false);
    setChange(true);
    setActif((i + MAINS.length) % MAINS.length);
  }

  return (
    <section
      data-film={actif === undefined ? "" : undefined}
      className="accueil relative isolate h-svh min-h-[600px] touch-pan-y overflow-hidden select-none"
      onPointerMove={(e) => {
        const s = e.currentTarget.style;
        s.setProperty("--px", String((e.clientX / window.innerWidth) * 2 - 1));
        s.setProperty("--py", String((e.clientY / window.innerHeight) * 2 - 1));
      }}
      onPointerDown={(e) => (doigt.current = e.clientX)}
      onPointerUp={(e) => {
        const dx = e.clientX - (doigt.current ?? e.clientX);
        if (actif !== undefined && Math.abs(dx) > 45) choisir(actif + (dx < 0 ? 1 : -1));
      }}
    >
      <Image src="/photos/satin.webp" alt="" fill priority sizes="100vw" className="satin -z-10 object-cover" />

      <div aria-hidden className={`scene-mains ${actif === undefined ? "" : "scene-ouverte"} ${change ? "mains-changent" : ""}`} style={{ "--ox": `${MAINS[actif ?? 0].ox}%`, "--oy": `${MAINS[actif ?? 0].oy}%` } as React.CSSProperties}>
        {MAINS.map((m, i) => (
          <div key={m.slug} className={`main-pose ${i === actif ? "main-active" : ""}`}>
            <Image src={`/mains/${m.slug}.webp`} alt="" width={m.l} height={m.h} loading="eager" draggable={false} className="max-h-full w-auto max-w-full object-contain" />
          </div>
        ))}
      </div>

      <div className="film" inert={actif !== undefined}>
        <video ref={film} src="/ouverture/ouverture.mp4" poster="/ouverture/debut.webp" muted playsInline preload="auto" aria-hidden tabIndex={-1} onEnded={ouvrir} onError={ouvrir} />
        <Button variant="ghost" onClick={ouvrir} className="absolute right-5 bottom-6 h-12 border border-primary bg-noir/70 px-6 text-base! lg:right-10 lg:bottom-10">Passer</Button>
      </div>

      <header className="apparait absolute inset-x-0 top-0 z-10 flex items-center justify-between px-5 pt-4 lg:px-10 lg:pt-6">
        <p className="script text-4xl">{site.nom}</p>
        <nav aria-label="Principale" className="flex items-center gap-7">
          <a href="#poses" className="hidden min-h-11 items-center hover:underline sm:flex">Poses et tarifs</a>
          <a href="#machine" className="hidden min-h-11 items-center hover:underline sm:flex">Tirage</a>
          <a href="#avant-de-venir" className="hidden min-h-11 items-center hover:underline lg:flex">Règles</a>
          <a href="#poses" className={buttonVariants({ className: "h-11 px-5 text-base!" })}>Réserver</a>
        </nav>
      </header>

      <div className="absolute inset-x-0 bottom-0 z-10 bg-linear-to-t from-noir via-noir/75 to-transparent px-5 pt-24 pb-6 lg:inset-y-0 lg:right-auto lg:flex lg:w-[56%] lg:flex-col lg:justify-center lg:bg-none lg:px-10 lg:py-0">
        <h1 className="enseigne">
          <span className="script">{site.nom}</span>
          <span className="sr-only">, pose d’ongles en résine à {site.ville}</span>
        </h1>
        <div className="apparait">
          <div key={pose.slug} className="entree mt-3 lg:mt-6">
            <p className="font-heading text-2xl lg:text-4xl"><em className="dore">{pose.nom}</em></p>
            <p className="mt-1 text-lg">{pose.prix === null ? "Prix selon le modèle" : euros(pose.prix)}, {duree(pose.minutes)}</p>
          </div>
          <div className="mt-4 flex gap-3 lg:mt-8">
            <Link href={`/reserver/${pose.slug}/`} className={buttonVariants({ className: "h-14 grow text-lg! lg:grow-0 lg:px-10" })}>Réserver cette pose</Link>
            <a href="#poses" className={buttonVariants({ variant: "ghost", className: "h-14 border border-primary px-5 text-lg!" })}>Tout voir</a>
          </div>
          <div role="group" aria-label="Modèles présentés" className="mt-3 flex lg:mt-8">
            {MAINS.map((m, i) => (
              <Button key={m.slug} variant="ghost" aria-label={m.pose.nom} aria-pressed={i === actif} className="group h-11 w-13 px-1 hover:bg-transparent" onClick={() => choisir(i)}>
                <span className={`h-0.75 w-full transition-colors ${i === actif ? "bg-primary" : "bg-foreground/35 group-hover:bg-foreground/70"}`} />
              </Button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
