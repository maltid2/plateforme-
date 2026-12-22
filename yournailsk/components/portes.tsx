"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/**
 * Entrée du salon : l'arche s'allume, les portes s'ouvrent, la caméra entre.
 * Tout est en CSS ; un appui passe l'animation, et elle ne joue qu'une fois par visite.
 */
export function Portes() {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem("portes", "vues");
    } catch {}
  }, []);

  return (
    <div
      ref={el}
      aria-hidden
      className="portes"
      onClick={() => el.current?.classList.add("portes-passees")}
    >
      <div className="portes-scene">
        <p className="portes-nom">Your_nailsk</p>
        <div className="arche">
          <div className="arche-fond">
            <div><Image src="/photos/enseigne.webp" alt="" fill priority sizes="100vw" /></div>
          </div>
          <div className="battant battant-g"><span /></div>
          <div className="battant battant-d"><span /></div>
        </div>
      </div>
    </div>
  );
}
