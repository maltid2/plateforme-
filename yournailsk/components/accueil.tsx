"use client";

import { IconPlayerPause, IconPlayerPlay } from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { euros, poses, site } from "@/lib/site";

const PREMIER_PRIX = Math.min(...poses.flatMap((p) => p.prix ?? []));

const DECOR = "/ouverture/";

/**
 * L'entrée : une arche dans les nuages, l'enseigne allumée. Au clic, les portes s'ouvrent, on traverse,
 * et le film se range à côté du nom. Sans clic, les portes s'ouvrent seules au bout de quelques secondes.
 * L'entrée ne passe qu'une fois par visite, et jamais si la visiteuse a réduit les animations.
 */
export function Accueil() {
  const film = useRef<HTMLVideoElement>(null);
  const [etape, setEtape] = useState<"porte" | "entree" | "ouvert">("porte");
  const [lecture, setLecture] = useState(false);
  const ouvert = etape === "ouvert";

  const entrer = useCallback(() => setEtape((e) => (e === "porte" ? "entree" : e)), []);

  useEffect(() => {
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let vu = calme;
    try {
      vu ||= sessionStorage.getItem("entree-vue") === "1";
    } catch {}
    if (vu) {
      const image = requestAnimationFrame(() => {
        setEtape("ouvert");
        if (!calme) film.current?.play().catch(() => {});
      });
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
    const lire = setTimeout(() => film.current?.play().catch(() => {}), 2000);
    const fin = setTimeout(() => setEtape("ouvert"), 3300);
    return () => {
      clearTimeout(lire);
      clearTimeout(fin);
    };
  }, [etape]);

  return (
    <section
      data-etape={etape}
      className="accueil relative isolate h-svh min-h-[600px] overflow-hidden"
      onPointerMove={(e) => {
        if (etape !== "porte" || e.pointerType !== "mouse") return;
        e.currentTarget.style.setProperty("--px", String((e.clientX / window.innerWidth) * 2 - 1));
        e.currentTarget.style.setProperty("--py", String((e.clientY / window.innerHeight) * 2 - 1));
      }}
    >
      {!ouvert && <div aria-hidden className="ciel" />}

      <div className="film">
        <div>
          <video
            ref={film}
            src={`${DECOR}ouverture.mp4`}
            poster={`${DECOR}affiche.webp`}
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden
            tabIndex={-1}
            onPlay={() => setLecture(true)}
            onPause={() => setLecture(false)}
          />
        </div>
      </div>

      {!ouvert && (
        <div className="seuil">
          <div aria-hidden className="arche">
            <div className="portes">
              <span style={{ backgroundImage: `url(${DECOR}porte-gauche.webp)` }} />
              <span style={{ backgroundImage: `url(${DECOR}porte-droite.webp)` }} />
            </div>
          </div>
          <div aria-hidden className="nuage nuage-gauche"><i /></div>
          <div aria-hidden className="nuage nuage-droite"><i /></div>
          <p aria-hidden className="neon script">{[...site.nom].map((l, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{l}</span>)}</p>
          <Button onClick={entrer} className="entrer h-14 px-9 text-lg!">Entrer dans le salon</Button>
        </div>
      )}

      {ouvert && (
        <Button
          variant="ghost"
          aria-label={lecture ? "Mettre la vidéo en pause" : "Lire la vidéo"}
          onClick={() => (lecture ? film.current?.pause() : film.current?.play().catch(() => {}))}
          className="apparait absolute top-[50svh] right-5 z-20 size-11 bg-noir/60 lg:top-auto lg:right-10 lg:bottom-8"
        >
          {lecture ? <IconPlayerPause aria-hidden className="size-5" /> : <IconPlayerPlay aria-hidden className="size-5" />}
        </Button>
      )}

      <header className="apparait absolute inset-x-0 top-0 z-10 flex items-center justify-end px-5 pt-4 lg:px-10 lg:pt-6">
        <nav aria-label="Principale" className="flex items-center gap-7">
          <a href="#poses" className="flex min-h-11 items-center hover:underline">Poses et tarifs</a>
          <a href="#machine" className="flex min-h-11 items-center hover:underline">Tirage</a>
          <a href="#avant-de-venir" className="flex min-h-11 items-center hover:underline">Règles</a>
        </nav>
      </header>

      <div className="absolute inset-x-0 bottom-0 z-10 bg-linear-to-t from-noir via-noir/75 to-transparent px-5 pt-20 pb-8 lg:inset-y-0 lg:right-auto lg:flex lg:w-[56%] lg:flex-col lg:justify-center lg:bg-none lg:px-10 lg:py-0">
        <h1 className="enseigne"><span className="script">{site.nom}</span></h1>
        <div className="apparait">
          <p className="mt-3 max-w-[26rem] text-lg lg:mt-6 lg:text-xl">Pose d’ongles en résine à {site.ville}, à partir de {euros(PREMIER_PRIX)}.</p>
          <div className="mt-5 flex gap-3 lg:mt-8">
            <a href="#poses" className={buttonVariants({ className: "h-14 grow text-lg! lg:grow-0 lg:px-12" })}>Réserver</a>
            <a href="#machine" className={buttonVariants({ variant: "outline", className: "h-14 border-primary! px-5 text-lg!" })}>Tirer au sort</a>
          </div>
        </div>
      </div>
    </section>
  );
}
