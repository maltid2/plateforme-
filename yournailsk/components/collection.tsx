"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconBookmark, IconDots, IconHeartFilled, IconMessageCircle, IconPlayerPauseFilled, IconPlayerPlayFilled, IconSend } from "@tabler/icons-react";
import { Visuel } from "@/components/visuel";
import { useMedias } from "@/lib/medias";
import { duree, euros, poses } from "@/lib/site";

/** Toutes les poses, présentées comme des publications Instagram sur un ruban : le défilement de la page le fait avancer de côté. */
export function Collection() {
  const section = useRef<HTMLElement>(null);
  const ruban = useRef<HTMLUListElement>(null);
  const jauge = useRef<HTMLDivElement>(null);
  const medias = useMedias();
  const [lecture, setLecture] = useState("");

  useEffect(() => {
    const s = section.current!;
    const r = ruban.current!;
    const j = jauge.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    s.dataset.defile = "";
    let course = 0;
    const suivre = () => {
      const p = course ? Math.min(1, Math.max(0, -s.getBoundingClientRect().top / course)) : 0;
      r.style.transform = `translate3d(${-p * course}px,0,0)`;
      j.style.transform = `scaleX(${p})`;
    };
    const mesurer = () => {
      course = Math.max(0, r.scrollWidth - window.innerWidth);
      s.style.height = `calc(100svh + ${course}px)`;
      suivre();
    };
    // Au clavier, la page avance jusqu'à la pose qui reçoit le focus.
    const viser = (e: FocusEvent) => {
      if (!(e.target as HTMLElement).matches(":focus-visible")) return;
      const li = (e.target as HTMLElement).closest("li")!;
      s.querySelector(".collection-cadre")!.scrollLeft = 0;
      window.scrollTo({ top: s.offsetTop + Math.min(course, Math.max(0, li.offsetLeft - 24)), behavior: "instant" });
    };
    mesurer();
    const taille = new ResizeObserver(mesurer);
    taille.observe(r);
    window.addEventListener("resize", mesurer);
    window.addEventListener("scroll", suivre, { passive: true });
    r.addEventListener("focusin", viser);
    return () => {
      taille.disconnect();
      window.removeEventListener("resize", mesurer);
      window.removeEventListener("scroll", suivre);
      r.removeEventListener("focusin", viser);
    };
  }, []);

  return (
    <section ref={section} id="poses" aria-labelledby="titre-poses" className="collection">
      <div className="collection-cadre">
        <div className="flex flex-col gap-2 bg-background px-5 py-6 lg:flex-row lg:items-end lg:justify-between lg:px-10">
          <h2 id="titre-poses" className="titre">Chaque pose, <em className="accent">unique.</em></h2>
          <p className="max-w-sm leading-relaxed">Touchez une pose pour choisir la longueur et les décors, puis réserver.</p>
        </div>
        <ul ref={ruban} className="ruban">
          {poses.map((p) => {
            const media = medias.find((m) => m.place === p.slug);
            return (
            <li key={p.slug} className="publication relative">
              <Link href={`/reserver/${p.slug}/`} className="group block px-2.5 pb-3">
                <span aria-hidden className="flex h-8 items-center justify-end"><IconDots className="size-5" /></span>
                <span className="relative block h-[36svh] min-h-52 overflow-hidden lg:h-[42svh]">
                  {media ? <Visuel media={media} alt={p.nom} pause={lecture !== p.slug} className="size-full object-cover" /> :
                  <Image src={p.photo} alt={p.alt} fill sizes="(min-width: 1024px) 24vw, 70vw" className="object-cover transition-transform duration-700 group-hover:scale-106" style={{ objectPosition: p.cadrage }} />}
                </span>
                <span aria-hidden className="flex items-center gap-2.5 py-2"><IconHeartFilled className="size-6 text-[#ed4956] transition-transform group-hover:scale-125" /><IconMessageCircle className="size-6 -scale-x-100" stroke={1.7} /><IconSend className="size-6" stroke={1.7} /><IconBookmark className="ml-auto size-6" stroke={1.7} /></span>
                <span className="flex items-baseline justify-between gap-3 font-heading text-xl">
                  <span>{p.nom}</span>
                  <span className="shrink-0 text-primary">{p.prix === null ? "Sur modèle" : euros(p.prix)}</span>
                </span>
                <span className="mt-1 flex justify-between gap-3">
                  <span>{duree(p.minutes)}</span>
                  <span className="text-primary underline underline-offset-4">Réserver</span>
                </span>
              </Link>
              {media?.type === "video" && (
                <button type="button" aria-label={`${lecture === p.slug ? "Mettre en pause" : "Lire"} la vidéo : ${p.nom}`} onClick={() => setLecture(lecture === p.slug ? "" : p.slug)} className={`absolute top-[calc(2rem+max(18svh,6.5rem))] left-1/2 grid size-14 -translate-1/2 place-items-center rounded-full bg-black/65 text-white transition-opacity lg:top-[calc(2rem+max(21svh,6.5rem))] ${lecture === p.slug ? "opacity-40 hover:opacity-100 focus-visible:opacity-100" : ""}`}>
                  {lecture === p.slug ? <IconPlayerPauseFilled /> : <IconPlayerPlayFilled />}
                </button>
              )}
            </li>
            );
          })}
        </ul>
        <div aria-hidden className="h-1.5 bg-background"><div ref={jauge} className="h-full origin-left bg-primary" style={{ transform: "scaleX(0)" }} /></div>
      </div>
    </section>
  );
}
