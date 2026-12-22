"use client";

import { IconPlayerPause, IconPlayerPlay } from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { euros, poses, site } from "@/lib/site";

const PREMIER_PRIX = Math.min(...poses.flatMap((p) => p.prix ?? []));

/**
 * Le film d'ouverture occupe d'abord tout l'écran. À la fin, il se range à côté du nom et tourne en boucle.
 * L'ouverture ne passe qu'une fois par visite, et cède la place si la lecture est refusée.
 */
export function Accueil() {
  const film = useRef<HTMLVideoElement>(null);
  const [ouvert, setOuvert] = useState(false);
  const [lecture, setLecture] = useState(false);

  const ouvrir = useCallback(() => {
    try {
      sessionStorage.setItem("film-vu", "1");
    } catch {}
    setOuvert(true);
  }, []);

  useEffect(() => {
    const video = film.current!;
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let vu = calme;
    try {
      vu ||= sessionStorage.getItem("film-vu") === "1";
    } catch {}
    const image = vu ? requestAnimationFrame(ouvrir) : 0;
    if (calme) return () => cancelAnimationFrame(image);
    // Lecture refusée (économie d'énergie) ou réseau trop lent : le site s'ouvre sans attendre.
    let demonte = false;
    video.play().catch(() => !demonte && ouvrir());
    const secours = setTimeout(() => video.currentTime === 0 && ouvrir(), 4000);
    return () => {
      demonte = true;
      cancelAnimationFrame(image);
      clearTimeout(secours);
    };
  }, [ouvrir]);

  return (
    <section data-film={ouvert ? undefined : ""} className="accueil relative isolate h-svh min-h-[600px] overflow-hidden">
      <div className="film">
        <video
          ref={film}
          src="/ouverture/ouverture.mp4"
          poster="/ouverture/fin.webp"
          muted
          playsInline
          preload="auto"
          aria-hidden
          tabIndex={-1}
          className={ouvert || lecture ? "" : "opacity-0"}
          onPlay={() => setLecture(true)}
          onPause={() => setLecture(false)}
          onError={ouvrir}
          onEnded={(e) => {
            ouvrir();
            e.currentTarget.play().catch(() => {});
          }}
        />
      </div>

      {ouvert ? (
        <Button
          variant="ghost"
          aria-label={lecture ? "Mettre la vidéo en pause" : "Lire la vidéo"}
          onClick={() => (lecture ? film.current?.pause() : film.current?.play().catch(() => {}))}
          className="apparait absolute top-[50svh] right-5 z-20 size-11 bg-noir/60 lg:top-auto lg:right-10 lg:bottom-8"
        >
          {lecture ? <IconPlayerPause aria-hidden className="size-5" /> : <IconPlayerPlay aria-hidden className="size-5" />}
        </Button>
      ) : (
        <Button variant="ghost" onClick={ouvrir} className="absolute right-5 bottom-6 z-20 h-12 border border-primary bg-noir/70 px-6 text-base! lg:right-10 lg:bottom-10">Passer</Button>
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
