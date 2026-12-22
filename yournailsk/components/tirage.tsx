"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { decoupe } from "@/components/ongle";
import { Button, buttonVariants } from "@/components/ui/button";
import { euros, poses } from "@/lib/site";

const POSES = poses.filter((p) => ["simple", "french", "deco-1", "combo"].includes(p.slug));
const TAILLES = POSES[0].tailles;
const OPTIONS = POSES[0].options.filter((o) => o.id !== "remplissage");
const LONGUEURS = [POSES.length, TAILLES.length, OPTIONS.length];
const TOURS = 5;

type Rouleau = { de: number; vers: number };

/** Machine à tirage : pose, taille et option au hasard, avec le vrai prix et la vraie réservation. */
export function Tirage() {
  const [rouleaux, setRouleaux] = useState<Rouleau[]>([{ de: 0, vers: 0 }, { de: 0, vers: 0 }, { de: 0, vers: 0 }]);
  const [tour, setTour] = useState(0);
  const [enCours, setEnCours] = useState(false);
  const fin = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(fin.current), []);

  function lancer() {
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setRouleaux((r) => r.map((x, i) => ({ de: x.vers, vers: Math.floor(Math.random() * LONGUEURS[i]) })));
    setTour((t) => t + 1);
    setEnCours(true);
    clearTimeout(fin.current);
    fin.current = setTimeout(() => setEnCours(false), reduit ? 0 : 2500);
  }

  const pose = POSES[rouleaux[0].vers];
  const taille = TAILLES[rouleaux[1].vers];
  const option = OPTIONS[rouleaux[2].vers];
  const total = (pose.prix ?? 0) + taille.prix + option.prix;
  const tire = tour > 0 && !enCours;

  const cases = [
    (i: number) => (
      <span className="relative block size-full" style={decoupe(POSES[i].slug)}>
        <Image src={POSES[i].photo} alt="" fill sizes="200px" loading="eager" className="object-cover" />
      </span>
    ),
    (i: number) => <span className="capsule text-3xl md:text-5xl" style={decoupe("simple")}>{TAILLES[i].nom === "XS, S ou M" ? "S" : TAILLES[i].nom}</span>,
    (i: number) => <span className="capsule text-sm md:text-xl" style={decoupe("deco-1")}>{COURT[OPTIONS[i].id]}</span>,
  ];

  return (
    <section className="mx-auto grid max-w-7xl gap-10 px-5 pt-24 md:grid-cols-2 md:items-center md:gap-16 md:px-8 md:pt-32">
      <div>
        <h2 className="text-4xl md:text-6xl">Vous hésitez ? Tirez votre pose.</h2>
        <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
          La machine choisit une pose, une taille et une option. Vous pourrez tout modifier avant de réserver.
        </p>
        <div className="mt-6 min-h-32" aria-live="polite">
          {tire && (
            <>
              <p className="text-xl">{pose.nom}, taille {taille.nom}, {option.nom[0].toLowerCase() + option.nom.slice(1)}</p>
              <p className="mt-1 text-2xl text-primary">{euros(total)}</p>
            </>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <Button className="h-13 px-8 text-base" disabled={enCours} onClick={lancer}>
            {tour === 0 ? "Lancer la machine" : "Relancer"}
          </Button>
          {tire && (
            <Link href={`/reserver/${pose.slug}/?taille=${taille.id}&option=${option.id}`} className={buttonVariants({ variant: "outline", className: "h-13 px-6 text-base" })}>
              Réserver ce tirage
            </Link>
          )}
        </div>
      </div>

      <div className="machine" aria-hidden>
        {rouleaux.map((r, c) => {
          const n = LONGUEURS[c];
          const tours = tour === 0 ? 0 : TOURS + c * 2;
          const arrivee = tours * n + r.vers;
          return (
            <div key={c} className="fenetre">
              <div
                key={tour}
                className="bande"
                style={{ "--de": r.de, "--vers": arrivee, animationDuration: `${1.5 + c * 0.45}s` } as React.CSSProperties}
              >
                {Array.from({ length: arrivee + 2 }, (_, i) => (
                  <div key={i} className="cran">{cases[c](i % n)}</div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const COURT: Record<string, string> = { amande: "Amande", milk: "Milk", diamants: "Diamants", fleur: "Fleur 3D" };
