"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { euros, poses, site } from "@/lib/site";

const PREMIER_PRIX = Math.min(...poses.flatMap((p) => p.prix ?? []));

/** Quatre mains détourées, une par coin (placement dans globals.css). */
const MAINS = [
  { slug: "full-deco", l: 754, h: 1000 },
  { slug: "duo", l: 460, h: 618 },
  { slug: "deco-1", l: 948, h: 1000 },
  { slug: "french", l: 814, h: 916 },
];

/**
 * L'entrée : une arche dans les nuages, l'enseigne allumée. Au clic, les portes s'ouvrent, on traverse,
 * et les mains arrivent autour du nom. Sans clic, les portes s'ouvrent seules au bout de quelques secondes.
 * L'entrée ne passe qu'une fois par visite, et jamais si la visiteuse a réduit les animations.
 */
export function Accueil() {
  const [etape, setEtape] = useState<"porte" | "entree" | "ouvert">("porte");
  const ouvert = etape === "ouvert";

  const entrer = useCallback(() => setEtape((e) => (e === "porte" ? "entree" : e)), []);

  useEffect(() => {
    let vu = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      vu ||= sessionStorage.getItem("entree-vue") === "1";
    } catch {}
    if (vu) {
      const image = requestAnimationFrame(() => setEtape("ouvert"));
      return () => cancelAnimationFrame(image);
    }
    const seule = setTimeout(entrer, 6500);
    return () => clearTimeout(seule);
  }, [entrer]);

  useEffect(() => {
    if (etape !== "entree") return;
    try {
      sessionStorage.setItem("entree-vue", "1");
    } catch {}
    const fin = setTimeout(() => setEtape("ouvert"), 2900);
    return () => clearTimeout(fin);
  }, [etape]);

  return (
    <section
      data-etape={etape}
      className="accueil relative isolate h-svh min-h-[600px] overflow-hidden"
      onPointerMove={(e) => {
        if (etape === "entree" || e.pointerType !== "mouse") return;
        e.currentTarget.style.setProperty("--px", String((e.clientX / window.innerWidth) * 2 - 1));
        e.currentTarget.style.setProperty("--py", String((e.clientY / window.innerHeight) * 2 - 1));
      }}
    >
      {!ouvert && <div aria-hidden className="ciel" />}

      <div className="salle">
        <div aria-hidden className="velours" />
        {MAINS.map((m) => (
          <Link key={m.slug} href={`/reserver/${m.slug}/`} aria-label={`Réserver : ${poses.find((p) => p.slug === m.slug)!.nom}`} className={`main main-${m.slug}`}>
            <Image src={`/mains/${m.slug}.webp`} alt="" width={m.l} height={m.h} loading="eager" draggable={false} />
          </Link>
        ))}
      </div>

      {!ouvert && (
        <div className="seuil">
          <div aria-hidden className="arche">
            <div className="portes">
              <span />
              <span />
            </div>
          </div>
          <div aria-hidden className="nuage nuage-gauche"><i /></div>
          <div aria-hidden className="nuage nuage-droite"><i /></div>
          <p aria-hidden className="neon script">{[...site.nom].map((l, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{l}</span>)}</p>
          <Button onClick={entrer} className="entrer h-14 px-9 text-lg!">Entrer dans le salon</Button>
        </div>
      )}

      <header className="apparait absolute inset-x-0 top-0 z-10 flex justify-center bg-linear-to-b from-noir/70 to-transparent px-5 pt-3 pb-6 lg:pt-6">
        <nav aria-label="Principale" className="flex items-center gap-7">
          <a href="#poses" className="flex min-h-11 items-center hover:underline">Poses et tarifs</a>
          <a href="#machine" className="flex min-h-11 items-center hover:underline">Tirage</a>
          <a href="#avant-de-venir" className="flex min-h-11 items-center hover:underline">Règles</a>
        </nav>
      </header>

      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-5 text-center">
        <h1 className="enseigne"><span className="script">{site.nom}</span></h1>
        <div className="apparait pointer-events-auto">
          <p className="mx-auto mt-3 max-w-[21rem] text-lg text-pretty lg:max-w-[30rem] lg:text-xl">Pose d’ongles en résine à {site.ville}, à partir de {euros(PREMIER_PRIX)}.</p>
          <div className="mt-6 flex justify-center gap-3">
            <a href="#poses" className={buttonVariants({ className: "h-14 px-9 text-lg! lg:px-12" })}>Réserver</a>
            <a href="#machine" className={buttonVariants({ variant: "outline", className: "h-14 border-primary! bg-noir/60! px-5 text-lg!" })}>Tirer au sort</a>
          </div>
        </div>
      </div>
    </section>
  );
}
