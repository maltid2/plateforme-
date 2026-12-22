"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react";
import { decoupe } from "@/components/ongle";
import { Button, buttonVariants } from "@/components/ui/button";
import { duree, euros, poses, supplement } from "@/lib/site";

const DEPART = 3;
const reduit = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Presentoir() {
  const rail = useRef<HTMLUListElement>(null);
  const fiche = useRef<HTMLDialogElement>(null);
  const [actif, setActif] = useState(DEPART);
  const [ouverte, setOuverte] = useState(false);
  const [taille, setTaille] = useState<string>();
  const glisse = useRef({ x: 0, depart: 0, enCours: false, bouge: false });

  /** Comme un portant : les capsules sont rangées de profil, celle du milieu se tourne de face. */
  const placer = useCallback(() => {
    const r = rail.current;
    if (!r) return;
    const milieu = r.scrollLeft + r.clientWidth / 2;
    let proche = 0;
    let min = Infinity;
    Array.from(r.children).forEach((el, i) => {
      const li = el as HTMLElement;
      const d = (li.offsetLeft + li.offsetWidth / 2 - milieu) / li.offsetWidth;
      const a = Math.abs(d);
      if (a < min) [min, proche] = [a, i];
      const t = Math.max(-1, Math.min(1, d));
      li.style.zIndex = String(20 - Math.round(a * 2));
      (li.firstElementChild as HTMLElement).style.transform =
        `perspective(900px) translateX(${t * 32}%) rotateY(${t * -56}deg) scale(${1 - Math.abs(t) * 0.14})`;
    });
    setActif(proche);
  }, []);

  const aller = useCallback((i: number, doux = true) => {
    const r = rail.current;
    const li = r?.children[Math.max(0, Math.min(poses.length - 1, i))] as HTMLElement | undefined;
    if (!r || !li) return;
    r.scrollTo({ left: li.offsetLeft + li.offsetWidth / 2 - r.clientWidth / 2, behavior: doux && !reduit() ? "smooth" : "instant" });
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

  /** La capsule choisie se déplace jusqu'à la fiche, là où le navigateur le permet. */
  function basculer(ouvrir: boolean) {
    const changer = () =>
      flushSync(() => {
        if (ouvrir) {
          setTaille(poses[actif].tailles[0]?.id);
          fiche.current?.showModal();
        } else fiche.current?.close();
        setOuverte(ouvrir);
      });
    if (document.startViewTransition && !reduit()) document.startViewTransition(changer);
    else changer();
  }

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
  const prix = pose.prix === null ? "Prix selon le modèle" : euros(pose.prix);

  return (
    <section aria-label="Choisir une pose" className="overflow-hidden">
      <ul
        ref={rail}
        className="presentoir relative flex cursor-grab snap-x snap-mandatory overflow-x-auto overflow-y-hidden pb-7 select-none active:cursor-grabbing"
        onPointerDown={(e) => {
          if (e.pointerType === "mouse")
            glisse.current = { x: e.clientX, depart: rail.current!.scrollLeft, enCours: true, bouge: false };
        }}
        onPointerMove={bouger}
        onPointerUp={lacher}
        onPointerLeave={lacher}
      >
        {poses.map((p, i) => (
          <li key={p.slug} className="relative shrink-0 snap-center" style={{ "--i": i } as React.CSSProperties}>
            <button
              type="button"
              aria-label={i === actif ? `Voir la fiche : ${p.nom}` : p.nom}
              onClick={() => {
                if (glisse.current.bouge) return;
                if (i === actif) basculer(true);
                else aller(i);
              }}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && aller(i)}
              className="group block outline-none"
            >
              <span
                className={`vernis relative block aspect-[5/8] group-focus-visible:brightness-125 ${i === actif ? "vernis-actif" : ""}`}
                style={{ ...decoupe(p.slug), viewTransitionName: i === actif && !ouverte ? "capsule" : undefined }}
              >
                <Image src={p.photo} alt="" fill draggable={false} loading="eager" sizes="300px" className="object-cover" style={{ objectPosition: p.cadrage }} />
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="mx-auto flex max-w-xl items-center justify-between gap-2 px-3">
        <Button variant="ghost" className="size-12" aria-label="Pose précédente" disabled={actif === 0} onClick={() => aller(actif - 1)}>
          <IconChevronLeft className="size-7" />
        </Button>
        <div className="text-center" aria-live="polite">
          <p className="font-heading text-2xl leading-tight md:text-4xl">{pose.nom}</p>
          <p className="mt-1 text-lg text-primary">{prix}, {duree(pose.minutes)}</p>
        </div>
        <Button variant="ghost" className="size-12" aria-label="Pose suivante" disabled={actif === poses.length - 1} onClick={() => aller(actif + 1)}>
          <IconChevronRight className="size-7" />
        </Button>
      </div>
      <div className="mt-4 px-5 text-center">
        <Button className="h-13 w-full px-8 text-base sm:w-auto" onClick={() => basculer(true)}>Voir cette pose</Button>
      </div>

      <dialog
        ref={fiche}
        aria-labelledby="titre-fiche"
        className="fiche"
        onCancel={(e) => {
          e.preventDefault();
          basculer(false);
        }}
        onClick={(e) => e.target === e.currentTarget && basculer(false)}
      >
        {ouverte && (
          <div className="grid gap-5 p-5 sm:grid-cols-[2fr_3fr] sm:gap-8 sm:p-8">
            <span className="relative mx-auto block aspect-[5/8] h-[34svh] sm:h-auto sm:w-full" style={{ ...decoupe(pose.slug), viewTransitionName: "capsule" }}>
              <Image src={pose.photo} alt={pose.alt} fill sizes="400px" className="object-cover" style={{ objectPosition: pose.cadrage }} />
            </span>
            <div className="flex flex-col justify-center">
              <h2 id="titre-fiche" className="pr-10 text-3xl sm:text-4xl">{pose.nom}</h2>
              <p className="mt-1 text-lg text-primary">{prix}, {duree(pose.minutes)}</p>
              <p className="mt-3 leading-relaxed text-muted-foreground">{pose.description}</p>
              {pose.tailles.length > 0 && (
                <fieldset className="mt-5">
                  <legend>Taille</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {pose.tailles.map((t) => (
                      <label key={t.id} className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md border border-input px-3 has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
                        <input type="radio" name="taille-fiche" className="sr-only" checked={taille === t.id} onChange={() => setTaille(t.id)} />
                        <span>{t.nom}</span>
                        <span>{supplement(t.prix)}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <Link
                href={`/reserver/${pose.slug}/${taille ? `?taille=${taille}` : ""}`}
                className={buttonVariants({ className: "mt-6 h-13 w-full text-base" })}
              >
                Réserver cette pose
              </Link>
            </div>
            <Button variant="ghost" className="absolute top-3 right-3 size-11" aria-label="Fermer la fiche" onClick={() => basculer(false)}>
              <IconX className="size-6" />
            </Button>
          </div>
        )}
      </dialog>
    </section>
  );
}
