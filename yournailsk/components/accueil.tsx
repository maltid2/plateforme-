"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconMenu2, IconShoppingBag, IconX } from "@tabler/icons-react";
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
/** Les mêmes, une par une au centre, avec leur prix. */
const VEDETTES = ["deco-1", "french", "duo", "full-deco"].map((slug) => ({ ...MAINS.find((m) => m.slug === slug)!, pose: poses.find((p) => p.slug === slug)! }));

const LIENS = [["#poses", "Poses et tarifs"], ["#machine", "Tirage au sort"], ["#carte", "Carte de fidélité"], ["#avant-de-venir", "Avant de venir"], ["#contact", "Contact"]];

/**
 * L'entrée est un film rendu en 3D : la porte s'ouvre dans les nuages, on la traverse.
 * Ensuite le nom en fourrure au fond et la femme (premier-plan.webp) devant, sur fond blanc. Le défilement (--d, de 0 à 1)
 * zoome jusqu'à ses ongles, les quatre mains entrent, puis chaque pose passe au centre.
 * L'entrée ne passe qu'une fois par visite, et jamais si la visiteuse a réduit les animations
 * ou si le téléphone bloque la lecture (économie d'énergie, réseau trop lent).
 */
export function Accueil() {
  const section = useRef<HTMLElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [etape, setEtape] = useState<"porte" | "entree" | "ouvert">("porte");
  const [acte, setActe] = useState(0);
  const [rang, setRang] = useState(0);
  const [menu, setMenu] = useState(false);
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
    const ouvrir = () => {
      if (v.ended) section.current?.setAttribute("data-film", "");
      setEtape("ouvert");
    };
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
      setActe(d < 0.07 ? 0 : d < 0.22 ? 1 : d < 0.44 ? 2 : 3);
      setRang(Math.min(3, Math.max(0, Math.floor((d - 0.44) / 0.135))));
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
        <div className="salle">
          <div aria-hidden className="nom-fond">
            <Image src="/your.webp" alt="" width={1275} height={450} loading="eager" draggable={false} className="nom-your" />
            <Image src="/nailsk.webp" alt="" width={1665} height={450} loading="eager" draggable={false} className="nom-nailsk" />
          </div>
          <div aria-hidden className="perso"><Image src="/photos/premier-plan.webp" alt="" fill sizes="200vw" loading="eager" draggable={false} /></div>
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

        <header className="apparait absolute inset-x-0 top-0 z-30 bg-background" onKeyDown={(e) => e.key === "Escape" && setMenu(false)}>
          <div className="grid h-14 grid-cols-[3rem_1fr_3rem] items-center px-2 lg:px-6">
            <button type="button" aria-expanded={menu} aria-controls="menu" aria-label={menu ? "Fermer le menu" : "Ouvrir le menu"} onClick={() => setMenu(!menu)} className="grid size-12 place-items-center">{menu ? <IconX className="size-7" stroke={1.6} /> : <IconMenu2 className="size-7" stroke={1.6} />}</button>
            <p className="text-center font-semibold">{site.nom}</p>
            <a href="#poses" aria-label="Réserver une pose" className="grid size-12 place-items-center"><IconShoppingBag className="size-7" stroke={1.6} /></a>
          </div>
          <nav id="menu" aria-label="Principale" hidden={!menu} className="border-t bg-background px-5 pt-2 pb-5 lg:px-9">
            {LIENS.map(([h, nom]) => <a key={h} href={h} onClick={() => setMenu(false)} className="flex min-h-14 items-center border-b font-heading text-3xl hover:text-primary">{nom}</a>)}
          </nav>
        </header>

        <div inert={acte !== 0} className="acte acte-nom">
          <h1 className="sr-only">{site.nom}, pose d’ongles à {site.ville}</h1>
          <div className="apparait pointer-events-auto">
            <p className="mx-auto max-w-[21rem] text-xl text-pretty lg:max-w-none">Pose d’ongles en résine à {site.ville}, à&nbsp;partir&nbsp;de&nbsp;{euros(PREMIER_PRIX)}.</p>
            <a href="#poses" className={buttonVariants({ className: "mt-5 h-14 px-10 text-lg!" })}>Réserver</a>
          </div>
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
