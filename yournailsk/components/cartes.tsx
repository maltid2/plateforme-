"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconBrandInstagram, IconWifi } from "@tabler/icons-react";
import { buttonVariants } from "@/components/ui/button";
import { CASES, grouper, MODELES, retenue, type Modele } from "@/lib/fidelite";
import { adminActif } from "@/lib/medias";

export function Recto({ modele, nom = "Prénom", numero = "9419000000000001" }: { modele: Modele; nom?: string; numero?: string }) {
  return (
    <span className={`face block face-${modele}`}>
      <span className="absolute top-[8%] right-[6%] text-[4.4cqw] font-medium tracking-wider">CLIENTE VIP</span>
      <span className="absolute top-[7%] left-[6%] font-heading text-[7cqw] leading-none" style={{ textShadow: "0 0.3cqw 1cqw rgb(20 8 6 / 0.7)" }}>Your_nailsk</span>
      <span className="or absolute top-[36%] left-[6%] h-[18%] w-[14%] rounded-[1.6cqw]">
        <svg viewBox="0 0 56 42" className="size-full" fill="none" stroke="#7a5212" strokeWidth="1.6"><path d="M0,14 H18 V28 H0 M56,14 H38 V28 H56 M18,14 Q28,2 38,14 M18,28 Q28,40 38,28 M28,0 V8 M28,42 V34" /></svg>
      </span>
      <IconWifi className="rotate-90 absolute top-[38%] left-[22%] size-[8cqw]" stroke={1.6} />
      <span className="absolute bottom-[20%] left-[6%] text-[5.6cqw] leading-none font-medium tracking-[0.1em] tabular-nums" style={{ textShadow: "0 0.3cqw 0.6cqw rgb(20 8 6 / 0.6)" }}>{grouper(numero)}</span>
      <span className="absolute bottom-[7%] left-[6%] max-w-[68%] truncate py-[0.6cqw] text-[4.2cqw] leading-none tracking-wider uppercase">{nom}</span>
      <svg viewBox="0 0 60 44" className="absolute right-[6%] bottom-[8%] w-[15%]"><defs><linearGradient id={`or-${modele}`} x1="0" x2="1" y2="1"><stop stopColor="#b9852b" /><stop offset=".45" stopColor="#fbe7a8" /><stop offset="1" stopColor="#b07a22" /></linearGradient></defs>{[0, 20].map((x) => <path key={x} d={`M${6 + x},42 C${2 + x},26 ${8 + x},6 ${20 + x},2 C${32 + x},6 ${38 + x},26 ${34 + x},42 Q${20 + x},46 ${6 + x},42 Z`} fill={`url(#or-${modele})`} stroke="#8c601a" strokeWidth=".8" opacity={x ? 0.88 : 1} />)}</svg>
    </span>
  );
}

export function Verso({ tampons = 0 }: { tampons?: number }) {
  return (
    <span className="face face-dos block">
      <span className="or absolute inset-x-0 top-[9%] h-[11%]" />
      <span className="absolute top-[24%] right-[6%] flex items-center gap-[1cqw] text-[3.6cqw]"><IconBrandInstagram className="size-[4.6cqw]" />your_nailsk</span>
      <span className="absolute inset-x-[7%] top-[36%] grid grid-cols-5 gap-x-[4cqw] gap-y-[2.4cqw] px-[3cqw]">{Array.from({ length: CASES }, (_, i) => <span key={i} className="case">{i < tampons && <svg viewBox="0 0 20 28" className="tampon"><path d="M3 27V12C3 5 7 1 10 1s7 4 7 11v15q-7-4-14 0z" /></svg>}</span>)}</span>
      <span className="absolute inset-x-0 bottom-[6%] text-center text-[3.5cqw]">Un tampon par pose</span>
    </span>
  );
}

/** Les deux modèles de carte ; on touche une carte pour voir le dos. */
export function Cartes() {
  const [dos, setDos] = useState<string[]>([]);
  const [aUneCarte, setAUneCarte] = useState(false);
  useEffect(() => {
    const image = requestAnimationFrame(() => setAUneCarte(Boolean(retenue())));
    return () => cancelAnimationFrame(image);
  }, []);
  return (
    <section id="carte" aria-labelledby="titre-carte" className="overflow-hidden px-5 pt-16 pb-24 lg:px-10 lg:pt-24">
      <h2 id="titre-carte" className="titre">Carte <em className="accent">de fidélité.</em></h2>
      <p className="mt-4 max-w-md text-lg leading-relaxed">Léopard ou rose, à vous de choisir. Touchez une carte pour voir les dix cases à tamponner.</p>
      <div className="mt-12 flex flex-col items-center gap-10 lg:flex-row lg:justify-center lg:gap-16">
        {MODELES.map((m) => {
          const retournee = dos.includes(m.id);
          return (
            <div key={m.id} className="text-center">
              <button type="button" aria-pressed={retournee} aria-label={`Carte ${m.nom.toLowerCase()}, voir le dos`} onClick={() => setDos(retournee ? dos.filter((d) => d !== m.id) : [...dos, m.id])} className="carte block rounded-2xl">
                <span className="carte-dedans block"><Recto modele={m.id} /><Verso /></span>
              </button>
              <p className="mt-5 font-heading text-2xl">{m.nom}</p>
            </div>
          );
        })}
      </div>
      {adminActif && <div className="mt-12 text-center"><Link href="/carte/" className={buttonVariants({ className: "h-14 px-10 text-lg!" })}>{aUneCarte ? "Voir ma carte" : "Créer ma carte"}</Link></div>}
    </section>
  );
}
