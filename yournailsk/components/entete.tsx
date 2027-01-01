"use client";

import Image from "next/image";
import { useState } from "react";
import { IconMenu2, IconShoppingBag, IconX } from "@tabler/icons-react";

const LIENS = [["#infos", "Infos pratiques"], ["#poses", "Poses et tarifs"], ["#machine", "Tirage au sort"], ["#carte", "Carte de fidélité"], ["#contact", "Contact"]];

export function Entete() {
  const [menu, setMenu] = useState(false);
  return (
    <header className="relative z-30 bg-background" onKeyDown={(e) => e.key === "Escape" && setMenu(false)}>
      <div className="grid h-20 grid-cols-[3rem_1fr_3rem] items-center px-2 lg:h-24 lg:px-6">
        <button type="button" aria-expanded={menu} aria-controls="menu" aria-label={menu ? "Fermer le menu" : "Ouvrir le menu"} onClick={() => setMenu(!menu)} className="grid size-12 place-items-center">{menu ? <IconX className="size-7" stroke={1.6} /> : <IconMenu2 className="size-7" stroke={1.6} />}</button>
        <Image src="/logo.webp" alt="Ynailsk" width={640} height={366} loading="eager" className="mx-auto h-18 w-auto lg:h-20" />
        <a href="#poses" aria-label="Réserver une pose" className="grid size-12 place-items-center"><IconShoppingBag className="size-7" stroke={1.6} /></a>
      </div>
      <nav id="menu" aria-label="Principale" hidden={!menu} className="absolute inset-x-0 top-full border-y bg-background px-5 pt-2 pb-5 lg:px-9">
        {LIENS.map(([h, nom]) => <a key={h} href={h} onClick={() => setMenu(false)} className="flex min-h-14 items-center border-b font-heading text-3xl hover:text-primary">{nom}</a>)}
      </nav>
    </header>
  );
}
