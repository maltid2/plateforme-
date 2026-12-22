"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { IconChevronLeft, IconChevronRight, IconRefresh, IconX } from "@tabler/icons-react";
import { Media } from "@/components/media";
import { Roulette, type CommandeRoulette } from "@/components/roulette";
import { Button, buttonVariants } from "@/components/ui/button";
import { duree, euros, poses, site, supplement } from "@/lib/site";

const DEPART = 3;
const reduit = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Vitrine() {
  const rail = useRef<HTMLUListElement>(null);
  const fiche = useRef<HTMLDialogElement>(null);
  const roulette = useRef<CommandeRoulette>(null);
  const [{ actif, avant }, setVue] = useState({ actif: DEPART, avant: DEPART });
  const [ouverte, setOuverte] = useState(false);
  const [taille, setTaille] = useState<string>();
  const glisse = useRef({ x: 0, depart: 0, enCours: false, bouge: false });

  /** Comme un portant : les carrés sont rangés de profil, celui du milieu se tourne de face. */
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
        `perspective(700px) translateX(${t * 26}%) rotateY(${t * -48}deg) scale(${1 - Math.abs(t) * 0.16})`;
    });
    setVue((v) => (v.actif === proche ? v : { actif: proche, avant: v.actif }));
  }, []);

  const aller = useCallback((i: number, doux = true) => {
    const r = rail.current;
    const li = r?.children[Math.max(0, Math.min(poses.length - 1, i))] as HTMLElement | undefined;
    if (!r || !li) return;
    r.scrollTo({ left: li.offsetLeft + li.offsetWidth / 2 - r.clientWidth / 2, behavior: doux && !reduit() ? "smooth" : "instant" });
  }, []);

  const surTirage = useCallback((i: number) => {
    aller(i, false);
    setVue({ actif: i, avant: i });
  }, [aller]);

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

  /** Le carré choisi se déplace jusqu'à la fiche, là où le navigateur le permet. */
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
    <>
      <Roulette ref={roulette} surTirage={surTirage} />
      <section aria-label="Choisir une pose" className="relative flex h-svh min-h-[600px] flex-col justify-end overflow-hidden pb-5 md:pb-10">
        <div className="fond absolute inset-0 md:left-[40%]">
          <Media key={`a${avant}`} pose={poses[avant]} sizes="100vw" />
          <Media key={actif} pose={pose} sizes="100vw" className="fondu" />
        </div>

        <div className="relative px-5 md:px-8 lg:pl-[max(2rem,calc(50vw-38rem))]">
          <h1 className="max-w-[22rem] font-sans text-lg leading-snug font-normal tracking-normal text-pretty">Pose d’ongles en résine à {site.ville}</h1>
          <div aria-live="polite" className="mt-3">
            <p className="max-w-xl font-heading text-[2.5rem] leading-[0.98] font-extrabold tracking-[-0.03em] text-balance md:text-6xl lg:text-7xl">{pose.nom}</p>
            <p className="mt-2 text-xl font-semibold text-accent">{prix}, {duree(pose.minutes)}</p>
          </div>
        </div>

        <ul
          ref={rail}
          className="portant relative mt-5 flex cursor-grab snap-x snap-mandatory overflow-x-auto overflow-y-hidden py-3 select-none active:cursor-grabbing md:w-[52%]"
          onPointerDown={(e) => {
            if (e.pointerType === "mouse")
              glisse.current = { x: e.clientX, depart: rail.current!.scrollLeft, enCours: true, bouge: false };
          }}
          onPointerMove={bouger}
          onPointerUp={lacher}
          onPointerLeave={lacher}
        >
          {poses.map((p, i) => (
            <li key={p.slug} className="relative shrink-0 snap-center">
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
                  className={`carre vernis relative block ${i === actif ? "vernis-actif" : ""} group-focus-visible:outline-3 group-focus-visible:outline-ring`}
                  style={{ viewTransitionName: i === actif && !ouverte ? "carre" : undefined }}
                >
                  <Image src={p.photo} alt="" fill draggable={false} loading="eager" sizes="200px" className="object-cover" style={{ objectPosition: p.cadrage }} />
                </span>
              </button>
            </li>
          ))}
        </ul>

        <div className="relative mt-4 flex items-center gap-2 px-5 md:px-8 lg:pl-[max(2rem,calc(50vw-38rem))]">
          <Button className="h-13 grow px-7 text-base sm:grow-0" onClick={() => basculer(true)}>Voir cette pose</Button>
          <Button variant="ghost" className="size-13" aria-label="Relancer la roulette" title="Relancer la roulette" onClick={() => roulette.current?.lancer()}>
            <IconRefresh className="size-6" />
          </Button>
          <Button variant="ghost" className="hidden size-13 md:inline-flex" aria-label="Pose précédente" disabled={actif === 0} onClick={() => aller(actif - 1)}>
            <IconChevronLeft className="size-7" />
          </Button>
          <Button variant="ghost" className="hidden size-13 md:inline-flex" aria-label="Pose suivante" disabled={actif === poses.length - 1} onClick={() => aller(actif + 1)}>
            <IconChevronRight className="size-7" />
          </Button>
        </div>
      </section>

      <dialog
        ref={fiche}
        aria-labelledby="titre-fiche"
        className="fiche rose"
        onCancel={(e) => {
          e.preventDefault();
          basculer(false);
        }}
        onClick={(e) => e.target === e.currentTarget && basculer(false)}
      >
        {ouverte && (
          <div className="grid sm:grid-cols-2">
            <span className="relative block aspect-square max-h-[42svh] w-full overflow-hidden sm:aspect-auto sm:max-h-none sm:min-h-[460px]" style={{ viewTransitionName: "carre" }}>
              <Media pose={pose} sizes="(min-width: 640px) 430px, 100vw" />
            </span>
            <div className="flex flex-col justify-center p-5 sm:p-8">
              <h2 id="titre-fiche" className="text-3xl sm:text-4xl">{pose.nom}</h2>
              <p className="mt-1 text-lg font-semibold text-accent">{prix}, {duree(pose.minutes)}</p>
              <p className="mt-3 leading-relaxed">{pose.description}</p>
              {pose.tailles.length > 0 && (
                <fieldset className="mt-5">
                  <legend>Taille</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {pose.tailles.map((t) => (
                      <label key={t.id} className="flex min-h-11 cursor-pointer items-center justify-between gap-1 rounded-md border border-input px-2.5 whitespace-nowrap has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
                        <input type="radio" name="taille-fiche" className="sr-only" checked={taille === t.id} onChange={() => setTaille(t.id)} />
                        <span>{t.nom}</span>
                        <span className="whitespace-nowrap">{supplement(t.prix)}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <Link href={`/reserver/${pose.slug}/${taille ? `?taille=${taille}` : ""}`} className={buttonVariants({ className: "mt-6 h-13 w-full text-base" })}>
                Réserver cette pose
              </Link>
            </div>
            <Button className="absolute top-3 right-3 size-11 bg-background text-foreground" aria-label="Fermer la fiche" onClick={() => basculer(false)}>
              <IconX className="size-6" />
            </Button>
          </div>
        )}
      </dialog>
    </>
  );
}
