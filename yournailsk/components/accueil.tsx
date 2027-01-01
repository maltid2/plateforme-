"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Entete } from "@/components/entete";
import { buttonVariants } from "@/components/ui/button";
import { euros, poses, site } from "@/lib/site";

const PREMIER_PRIX = Math.min(...poses.flatMap((p) => p.prix ?? []));

/** Le nom en fourrure au fond, la femme (allongee.webp, détourée) devant. À l’ouverture, elle apparaît, puis le nom sort de derrière elle. */
export function Accueil() {
  const affiche = useRef<HTMLDivElement>(null);
  const [pret, setPret] = useState(false);

  // L'effet attend que les trois images soient chargées, 3 secondes au plus.
  useEffect(() => {
    const images = [...affiche.current!.querySelectorAll("img")].map((i) => i.decode().catch(() => {}));
    const attente = setTimeout(() => setPret(true), 3000);
    Promise.all(images).then(() => setPret(true));
    return () => clearTimeout(attente);
  }, []);

  return (
    <section className="accueil" data-pret={pret || undefined}>
      <noscript><style>{".accueil .fille, .accueil .nom-fond, .accueil .mot { opacity: 1 !important; }"}</style></noscript>
      <Entete />
      <h1 className="sr-only">{site.nom}, pose d’ongles à {site.ville}</h1>
      <div aria-hidden ref={affiche} className="affiche">
        <div className="nom-fond">
          <Image src="/your.webp" alt="" width={1275} height={450} loading="eager" draggable={false} className="nom-your" />
          <Image src="/nailsk.webp" alt="" width={1665} height={450} loading="eager" draggable={false} className="nom-nailsk" />
        </div>
        <Image src="/photos/allongee.webp" alt="" width={2510} height={1156} loading="eager" fetchPriority="high" draggable={false} className="fille" />
      </div>
      <div className="px-5 text-center">
        <p className="mot mx-auto max-w-[21rem] text-xl text-pretty lg:max-w-none">Pose d’ongles en résine à {site.ville}, à&nbsp;partir&nbsp;de&nbsp;{euros(PREMIER_PRIX)}.</p>
        <a href="#poses" className={buttonVariants({ className: "mot mt-5 h-14 px-10 text-lg!" })}>Réserver</a>
      </div>
    </section>
  );
}
