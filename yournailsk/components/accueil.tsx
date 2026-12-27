"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { euros, poses, site } from "@/lib/site";

const PREMIER_PRIX = Math.min(...poses.flatMap((p) => p.prix ?? []));
const DECOR = ["nuages-fond", "arche", "porte", "nuage-gauche", "nuage-droite", "velours"];

/** Quatre mains détourées, une par coin (placement dans globals.css). */
const MAINS = [
  { slug: "full-deco", l: 754, h: 1000 },
  { slug: "duo", l: 460, h: 618 },
  { slug: "french", l: 814, h: 916 },
  { slug: "deco-1", l: 948, h: 1000 },
];
const LOGO = { l: 1500, h: 858 };
const VEDETTE = poses.find((p) => p.slug === "deco-1")!;

/**
 * L'entrée joue seule : une lumière parcourt le logo, la porte s'ouvre, on la traverse.
 * Ensuite le défilement pilote la caméra (--d, de 0 à 1) : le nom, puis les quatre mains, puis une pose cadrée.
 * L'entrée ne passe qu'une fois par visite, et jamais si la visiteuse a réduit les animations.
 */
export function Accueil() {
  const section = useRef<HTMLElement>(null);
  const [etape, setEtape] = useState<"porte" | "entree" | "ouvert">("porte");
  const [acte, setActe] = useState(0);
  const ouvert = etape === "ouvert";

  useEffect(() => {
    let vu = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      vu ||= sessionStorage.getItem("entree-vue") === "1";
    } catch {}
    if (vu) {
      const image = requestAnimationFrame(() => setEtape("ouvert"));
      return () => cancelAnimationFrame(image);
    }
    // Le décor doit être chargé avant de partir ; sur un réseau lent, on n'attend pas plus de 3 s.
    let annule = false;
    const charge = Promise.allSettled(["/logo.webp", ...DECOR.map((n) => `/ouverture/${n}.webp`)].map((src) => Object.assign(new window.Image(), { src }).decode()));
    const limite = new Promise((ok) => setTimeout(ok, 3000));
    Promise.race([charge, limite]).then(() => {
      if (!annule) setEtape((e) => (e === "porte" ? "entree" : e));
    });
    return () => {
      annule = true;
    };
  }, []);

  useEffect(() => {
    if (etape !== "entree") return;
    try {
      sessionStorage.setItem("entree-vue", "1");
    } catch {}
    const fin = setTimeout(() => setEtape("ouvert"), 4300);
    return () => clearTimeout(fin);
  }, [etape]);

  useEffect(() => {
    const s = section.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const suivre = () => {
      const course = s.offsetHeight - window.innerHeight;
      const d = course > 0 ? Math.min(1, Math.max(0, -s.getBoundingClientRect().top / course)) : 0;
      s.style.setProperty("--d", d.toFixed(4));
      setActe(d < 0.2 ? 0 : d < 0.62 ? 1 : 2);
    };
    suivre();
    window.addEventListener("scroll", suivre, { passive: true });
    window.addEventListener("resize", suivre);
    return () => {
      window.removeEventListener("scroll", suivre);
      window.removeEventListener("resize", suivre);
    };
  }, []);

  return (
    <section
      ref={section}
      data-etape={etape}
      className="accueil"
      onPointerMove={(e) => {
        if (etape === "entree" || e.pointerType !== "mouse") return;
        e.currentTarget.style.setProperty("--px", String((e.clientX / window.innerWidth) * 2 - 1));
        e.currentTarget.style.setProperty("--py", String((e.clientY / window.innerHeight) * 2 - 1));
      }}
    >
      <div className="plateau">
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
              <div className="panneau"><i /><i className="allume" /></div>
              <div className="porte"><i /></div>
            </div>
            <div aria-hidden className="nuage nuage-gauche"><i /></div>
            <div aria-hidden className="nuage nuage-droite"><i /></div>
            <Button variant="outline" onClick={() => setEtape("ouvert")} className="absolute right-5 bottom-5 h-11 bg-background/70! px-5 text-base!">Passer</Button>
          </div>
        )}

        <header className="apparait absolute inset-x-0 top-0 z-10 flex justify-center bg-linear-to-b from-background/80 to-transparent px-5 pt-3 pb-6 lg:pt-6">
          <nav aria-label="Principale" className="flex items-center gap-7">
            <a href="#poses" className="flex min-h-11 items-center hover:underline">Poses et tarifs</a>
            <a href="#machine" className="flex min-h-11 items-center hover:underline">Tirage</a>
            <a href="#avant-de-venir" className="flex min-h-11 items-center hover:underline">Règles</a>
          </nav>
        </header>

        <div inert={acte !== 0} className="acte acte-nom">
          <h1 className="enseigne"><Image src="/logo.webp" alt="Ynailsk" width={LOGO.l} height={LOGO.h} loading="eager" draggable={false} /></h1>
          <div className="apparait pointer-events-auto">
            <p className="mx-auto mt-3 max-w-[21rem] text-lg text-pretty lg:max-w-[30rem] lg:text-xl">Pose d’ongles en résine à {site.ville}, à&nbsp;partir&nbsp;de&nbsp;{euros(PREMIER_PRIX)}.</p>
            <div className="mt-6 flex justify-center gap-3">
              <a href="#poses" className={buttonVariants({ className: "h-14 px-9 text-lg! lg:px-12" })}>Réserver</a>
              <a href="#machine" className={buttonVariants({ variant: "outline", className: "h-14 border-primary! bg-background/60! px-5 text-lg!" })}>Tirer au sort</a>
            </div>
          </div>
        </div>

        <div inert={acte !== 1} className="acte acte-mains">
          <h2 className="titre max-w-[6em]">Quatre poses. <em className="accent block">Laquelle est à vous ?</em></h2>
        </div>

        <div inert={acte !== 2} className="acte acte-vedette">
          <div aria-hidden className="viseur"><i /><i /><i /><i /></div>
          <div className="legende pointer-events-auto">
            <h2 className="font-heading text-3xl lg:text-5xl">{VEDETTE.nom}</h2>
            <Link href={`/reserver/${VEDETTE.slug}/`} className={buttonVariants({ className: "mt-4 h-14 px-9 text-lg!" })}>Réserver, {euros(VEDETTE.prix!)}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
