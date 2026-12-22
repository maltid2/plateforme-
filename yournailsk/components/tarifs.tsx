"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { duree, euros, poses } from "@/lib/site";

/** Une bande de couleur par pose ; une fente laisse voir la photo, un appui ouvre la bande. */
export function Tarifs() {
  const [ouverte, setOuverte] = useState<string>();

  return (
    <section id="tarifs" aria-labelledby="titre-tarifs">
      <h2 id="titre-tarifs" className="px-5 pt-16 pb-8 text-[clamp(4rem,20vw,11rem)] lg:px-10 lg:pt-24"><span className="dore">Tarifs</span></h2>
      <ul>
        {poses.map((p) => {
          const ici = ouverte === p.slug;
          return (
            <li key={p.slug} className="border-t">
              <button
                type="button"
                aria-expanded={ici}
                aria-controls={`pose-${p.slug}`}
                onClick={() => setOuverte(ici ? undefined : p.slug)}
                className="flex min-h-22 w-full items-stretch gap-4 pl-5 text-left focus-visible:-outline-offset-4 lg:min-h-32 lg:pl-10"
              >
                <span className="flex grow flex-col justify-center py-3">
                  <span className="font-heading text-[2rem] leading-none font-bold lg:text-7xl"><span className="dore pb-1">{p.nom}</span></span>
                  <span className="mt-1">{duree(p.minutes)}</span>
                </span>
                <span className="flex max-w-24 shrink-0 items-center text-right font-heading text-3xl text-rose leading-none font-bold lg:max-w-none lg:text-6xl">
                  {p.prix === null ? "Selon le modèle" : euros(p.prix)}
                </span>
                <span className={`fente relative shrink-0 overflow-hidden transition-[width] duration-500 ${ici ? "w-0" : "w-[22%] lg:w-[34%]"}`}>
                  <Image src={p.photo} alt="" fill sizes="34vw" className="object-cover" style={{ objectPosition: p.cadrage }} />
                </span>
              </button>
              <div id={`pose-${p.slug}`} className={`volet ${ici ? "volet-ouvert" : ""}`}>
                <div>
                  <div className="grid lg:grid-cols-2">
                    <div className="relative h-[52svh] lg:order-2 lg:h-[70svh]">
                      <Image src={p.photo} alt={p.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" style={{ objectPosition: p.cadrage }} />
                    </div>
                    <div className="flex flex-col justify-end px-5 py-6 lg:p-10">
                      <p className="max-w-md text-lg leading-relaxed lg:text-xl">{p.description}</p>
                      <Link href={`/reserver/${p.slug}/`} className={buttonVariants({ className: "mt-5 h-14 text-lg! lg:w-fit lg:px-10" })}>Créer mon ongle</Link>
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
