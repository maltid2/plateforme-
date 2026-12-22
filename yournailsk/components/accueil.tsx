"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import { Lamelles, type CommandeLamelles } from "@/components/lamelles";
import { Voyage } from "@/components/voyage";
import { Logo } from "@/components/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { duree, euros, poses, site } from "@/lib/site";

const N = poses.length;

/** Une pose au hasard, jamais deux fois la même de suite, même d'une visite à l'autre. */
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

export function Accueil() {
  const lamelles = useRef<CommandeLamelles>(null);
  const [actif, setActif] = useState(0);
  const [jeu, setJeu] = useState(true);
  const doigt = useRef<number>(undefined);

  const entrer = useCallback((i: number) => {
    void lamelles.current?.vers(i, 0, true);
    setActif(i);
    setJeu(false);
  }, []);

  function aller(pas: number) {
    const i = (actif + pas + N) % N;
    setActif(i);
    void lamelles.current?.vers(i);
  }

  const pose = poses[actif];

  return (
    <>
    {jeu && <Voyage piocher={piocher} surFin={entrer} />}
    <section
      aria-label="Choisir une pose"
      className="relative flex h-svh min-h-[580px] flex-col overflow-hidden lg:flex-row-reverse"
    >
      <div
        className="relative min-h-0 grow lg:w-[60%] lg:grow-0"
        onPointerDown={(e) => (doigt.current = e.clientX)}
        onPointerUp={(e) => {
          const dx = e.clientX - (doigt.current ?? e.clientX);
          if (Math.abs(dx) > 40) aller(dx < 0 ? 1 : -1);
        }}
      >
        <Lamelles ref={lamelles} depart={0} className="size-full" />
        <Logo className="pointer-events-none absolute top-4 left-5 w-28 text-white drop-shadow-[0_2px_10px_rgb(12_7_5/0.9)] lg:w-36" />
        <a href="#tarifs" className="absolute top-4 right-4 flex min-h-11 items-center bg-primary px-4 text-primary-foreground lg:right-6">Tarifs</a>
      </div>

      <div className="flex shrink-0 flex-col justify-between gap-4 px-5 pt-4 pb-5 lg:w-[40%] lg:px-10 lg:py-10">
        <h1 className="font-sans text-base tracking-normal not-italic leading-snug font-medium lg:text-lg">Pose d’ongles en résine à {site.ville}</h1>
        <div key={pose.slug} aria-live="polite" className="entree">
          <p className="flex min-h-[1.9em] items-end font-heading text-[clamp(3rem,14.5vw,4.6rem)] leading-[0.95] font-bold text-balance lg:text-[clamp(4rem,7.4vw,8rem)]"><span className="dore pb-[0.12em]">{pose.nom}</span></p>
          <p className="mt-1 text-xl font-semibold text-rose lg:text-2xl">{pose.prix === null ? "Prix selon le modèle" : euros(pose.prix)}, {duree(pose.minutes)}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/reserver/${pose.slug}/`} className={buttonVariants({ className: "h-14 grow text-lg!" })}>Créer mon ongle</Link>
          <Button variant="ghost" className="size-14 border-2 border-primary max-sm:hidden" aria-label="Pose précédente" onClick={() => aller(-1)}><IconArrowLeft className="size-6" /></Button>
          <Button variant="ghost" className="size-14 border-2 border-primary" aria-label="Pose suivante" onClick={() => aller(1)}><IconArrowRight className="size-6" /></Button>
        </div>
      </div>
    </section>
    </>
  );
}
