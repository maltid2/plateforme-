"use client";

import Image from "next/image";
import { useState } from "react";

/** Dernière image du site : elle est au téléphone, un rappel s'affiche devant elle. */
export function Fin() {
  const [plusTard, setPlusTard] = useState(false);
  return (
    <section aria-label="Merci de votre visite" className="fin">
      <Image src="/photos/fin.webp" alt="Une femme au téléphone, un combiné rose à la main, avec des ongles rosés à bouts clairs" fill sizes="190svh" className="object-cover" />
      <div className={`rappel ${plusTard ? "rappel-vu" : ""}`}>
        <div className="px-5 pt-5 pb-5" aria-live="polite">
          <h2 className="font-sans! text-xl font-semibold tracking-normal!">{plusTard ? "D’accord, à très vite !" : "Rappel"}</h2>
          <p className="mt-2 text-lg leading-snug text-pretty">{plusTard ? "Merci de votre visite. Vos prochains ongles vous attendent ici." : "Merci de votre visite ! N’oubliez pas de réserver votre prochaine pose."}</p>
        </div>
        <div className="rappel-actions">
          <a href="#poses" className="font-semibold text-primary">Réserver</a>
          {plusTard ? <a href="#contact">Me suivre</a> : <button type="button" onClick={() => setPlusTard(true)}>Plus tard</button>}
        </div>
      </div>
    </section>
  );
}
