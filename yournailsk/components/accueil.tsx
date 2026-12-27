"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconPhone } from "@tabler/icons-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { euros, poses, site } from "@/lib/site";

const PREMIER_PRIX = Math.min(...poses.flatMap((p) => p.prix ?? []));

/** Quatre mains détourées, une par coin (placement dans globals.css). */
const MAINS = [
  { slug: "full-deco", l: 754, h: 1000 },
  { slug: "duo", l: 460, h: 618 },
  { slug: "french", l: 814, h: 916 },
  { slug: "deco-1", l: 948, h: 1000 },
];
const LOGO = { l: 1500, h: 858 };
/** Les mêmes, une par une au centre, avec leur prix. */
const VEDETTES = ["deco-1", "french", "duo", "full-deco"].map((slug) => ({ ...MAINS.find((m) => m.slug === slug)!, pose: poses.find((p) => p.slug === slug)! }));

/**
 * L'entrée est un film rendu en 3D : la porte s'ouvre dans les nuages, on la traverse.
 * Ensuite un téléphone sonne. Le défilement (--d, de 0 à 1), ou le bouton « Décrocher », lève le combiné :
 * elle écoute, on zoome sur son visage qui change (perso-visage.webp se fond), on glisse vers ses ongles, les quatre mains entrent, puis chaque pose passe au centre.
 * L'entrée ne passe qu'une fois par visite, et jamais si la visiteuse a réduit les animations
 * ou si le téléphone bloque la lecture (économie d'énergie, réseau trop lent).
 */
export function Accueil() {
  const section = useRef<HTMLElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [etape, setEtape] = useState<"porte" | "entree" | "ouvert">("porte");
  const [acte, setActe] = useState(0);
  const [rang, setRang] = useState(0);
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
    const v = film.current!;
    const ouvrir = () => setEtape("ouvert");
    const limite = setTimeout(ouvrir, 5000);
    const lance = () => {
      clearTimeout(limite);
      setEtape((e) => (e === "porte" ? "entree" : e));
      try {
        sessionStorage.setItem("entree-vue", "1");
      } catch {}
    };
    v.addEventListener("playing", lance, { once: true });
    v.addEventListener("ended", ouvrir);
    v.addEventListener("error", ouvrir);
    v.src = `/ouverture/film-${window.matchMedia("(max-aspect-ratio: 1/1)").matches ? "portrait" : "paysage"}.mp4`;
    v.play().catch((e: DOMException) => e.name === "NotAllowedError" && ouvrir());
    return () => {
      clearTimeout(limite);
      v.removeEventListener("playing", lance);
      v.removeEventListener("ended", ouvrir);
      v.removeEventListener("error", ouvrir);
    };
  }, []);

  useEffect(() => {
    const s = section.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const suivre = () => {
      const course = s.offsetHeight - window.innerHeight;
      const d = course > 0 ? Math.min(1, Math.max(0, -s.getBoundingClientRect().top / course)) : 0;
      s.style.setProperty("--d", d.toFixed(4));
      s.toggleAttribute("data-parle", d >= 0.163);
      setActe(d < 0.055 ? 0 : d < 0.35 ? 1 : d < 0.62 ? 2 : 3);
      setRang(Math.min(3, Math.max(0, Math.floor((d - 0.62) / 0.09))));
    };
    suivre();
    window.addEventListener("scroll", suivre, { passive: true });
    window.addEventListener("resize", suivre);
    return () => {
      window.removeEventListener("scroll", suivre);
      window.removeEventListener("resize", suivre);
    };
  }, []);

  /** Le combiné se lève et la scène se joue toute seule ; un geste de la visiteuse reprend la main. */
  const decrocher = () => {
    const s = section.current!;
    const haut = window.scrollY + s.getBoundingClientRect().top;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.getElementById("poses")?.scrollIntoView();
      return;
    }
    const but = haut + (s.offsetHeight - window.innerHeight) * 0.57;
    const depart = window.scrollY;
    const stop = new AbortController();
    for (const geste of ["wheel", "touchstart", "keydown", "pointerdown"]) window.addEventListener(geste, () => stop.abort(), { signal: stop.signal, passive: true });
    let debut = 0;
    const avancer = (t: number) => {
      if (stop.signal.aborted) return;
      debut ||= t;
      const u = Math.min(1, (t - debut) / 8000);
      window.scrollTo({ top: depart + (but - depart) * (u < 0.1 ? u * u * 5 : u > 0.9 ? 0.9 - (1 - u) ** 2 * 5 + 0.05 : u - 0.05) / 0.95, behavior: "instant" });
      if (u < 1) requestAnimationFrame(avancer);
      else stop.abort();
    };
    requestAnimationFrame(avancer);
  };

  return (
    <section
      ref={section}
      data-etape={etape}
      className="accueil nuit"
      onPointerMove={(e) => {
        if (etape === "entree" || e.pointerType !== "mouse") return;
        e.currentTarget.style.setProperty("--px", String((e.clientX / window.innerWidth) * 2 - 1));
        e.currentTarget.style.setProperty("--py", String((e.clientY / window.innerHeight) * 2 - 1));
      }}
    >
      <div className="plateau">
        <div className="salle">
          <div aria-hidden className="telephone">
            <Image src="/telephone/combine.webp" alt="" fill sizes="(min-width: 1024px) 46vw, 90vw" loading="eager" draggable={false} className="combine" />
            <Image src="/telephone/corps.webp" alt="" fill sizes="(min-width: 1024px) 46vw, 90vw" loading="eager" draggable={false} className="corps" />
          </div>
          <div aria-hidden className="perso"><Image src="/photos/perso.webp" alt="" fill sizes="200vw" loading="eager" draggable={false} /><Image src="/photos/perso-visage.webp" alt="" fill sizes="200vw" loading="eager" draggable={false} className="visage" /></div>
          {MAINS.map((m) => (
            <Link key={m.slug} href={`/reserver/${m.slug}/`} aria-label={`Réserver : ${poses.find((p) => p.slug === m.slug)!.nom}`} tabIndex={acte >= 2 ? undefined : -1} className={`main main-${m.slug}`}>
              <Image src={`/mains/${m.slug}.webp`} alt="" width={m.l} height={m.h} loading="eager" draggable={false} />
            </Link>
          ))}
        </div>

        {!ouvert && (
          <div className="seuil">
            <video ref={film} aria-hidden muted playsInline preload="auto" disablePictureInPicture className="size-full object-cover" />
            <Button variant="outline" onClick={() => setEtape("ouvert")} className="absolute right-5 bottom-5 h-11 bg-background/70! px-5 text-base!">Passer</Button>
          </div>
        )}

        <header className="apparait absolute inset-x-0 top-0 z-10 flex justify-center bg-bordeaux px-5 py-1">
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
            <div className="mt-5 flex justify-center gap-3">
              <Button className="h-14 px-7 text-lg! lg:px-10" onClick={decrocher}><IconPhone className="size-6" />Décrocher</Button>
              <a href="#poses" className={buttonVariants({ variant: "outline", className: "h-14 border-primary! bg-transparent! px-6 text-lg!" })}>Réserver</a>
            </div>
          </div>
        </div>

        <div inert={acte !== 1} className="acte acte-parole">
          <h2 className="titre">Allô ? <em className="accent block">On parle de vos ongles.</em></h2>
        </div>

        <div inert={acte !== 2} className="acte acte-mains">
          <h2 className="titre max-w-[6em]">Quatre poses. <em className="accent block">Laquelle est à vous ?</em></h2>
        </div>

        <div inert={acte !== 3} className="acte acte-vedette">
          <div aria-hidden className="viseur"><i /><i /><i /><i /></div>
          {VEDETTES.map((v, i) => (
            <div key={v.slug} inert={acte !== 3 || i !== rang} data-place={acte < 3 || i > rang ? "apres" : i < rang ? "avant" : "centre"} className="vedette">
              <Link href={`/reserver/${v.slug}/`} tabIndex={-1} aria-hidden className="vedette-main" style={{ "--masque": `url(/mains/${v.slug}.webp)`, aspectRatio: `${v.l} / ${v.h}` } as React.CSSProperties}>
                <Image src={`/mains/${v.slug}.webp`} alt="" fill sizes="90vw" loading="eager" draggable={false} />
              </Link>
              <div className="legende">
                <h2 className="font-heading text-3xl lg:text-5xl">{v.pose.nom}</h2>
                <Link href={`/reserver/${v.slug}/`} className={buttonVariants({ className: "mt-4 h-14 px-9 text-lg!" })}>{v.pose.prix === null ? "Réserver, prix selon le modèle" : `Réserver, ${euros(v.pose.prix)}`}</Link>
              </div>
            </div>
          ))}
          <div aria-hidden className="etapes">{VEDETTES.map((v, i) => <i key={v.slug} data-ici={i === rang || undefined} />)}</div>
        </div>
      </div>
    </section>
  );
}
