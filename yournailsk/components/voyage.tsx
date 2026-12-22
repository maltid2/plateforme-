"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { poses } from "@/lib/site";
import type { creerScene } from "@/components/scene";

type Scene = Awaited<ReturnType<typeof creerScene>>;
type Moment = "chargement" | "voyage" | "levier" | "tirage" | "fin";

/**
 * Ouverture en 3D : un voyage dans un tunnel de créations, puis une machine à sous.
 */
export function Voyage({ piocher, surFin }: { piocher: () => number; surFin: (i: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene>(undefined);
  const [moment, setMoment] = useState<Moment>("chargement");
  const fini = useRef(false);

  const sortir = useCallback((i: number) => {
    if (fini.current) return;
    fini.current = true;
    surFin(i);
  }, [surFin]);

  const tirer = useCallback(async () => {
    const s = scene.current;
    if (!s || fini.current) return;
    setMoment("tirage");
    const i = piocher();
    await s.tirer(i);
    setMoment("fin");
    await s.plonger();
    sortir(i);
  }, [piocher, sortir]);

  useEffect(() => {
    let annule = false;
    let creee: Scene | undefined;
    const avant = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    (async () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return sortir(piocher());
      try {
        const { creerScene } = await import("@/components/scene");
        if (annule) return;
        creee = await creerScene(canvas.current!, poses.map((p) => p.photo), "/photos/logo.png");
        if (annule) return creee.detruire();
        scene.current = creee;
        setMoment("voyage");
        await creee.voyager();
        if (annule) return;
        setMoment("levier");
      } catch {
        // Appareil sans 3D : on entre directement sur une pose au hasard.
        if (!annule) sortir(piocher());
      }
    })();
    return () => {
      annule = true;
      scene.current = undefined;
      creee?.detruire();
      document.documentElement.style.overflow = avant;
    };
  }, [piocher, sortir]);

  return (
    <div className="fixed bg-background inset-0 z-50 overflow-hidden">
      <canvas
        ref={canvas}
        aria-hidden
        className={`size-full transition-opacity duration-500 ${moment === "chargement" ? "opacity-0" : ""} ${moment === "levier" ? "cursor-pointer" : ""}`}
        onClick={() => moment === "levier" && tirer()}
      />
      <Logo className={`pointer-events-none absolute top-1/2 left-1/2 w-[70%] max-w-md -translate-1/2 transition duration-700 ${moment === "chargement" ? "" : "scale-150 opacity-0"}`} />
      {moment !== "fin" && (
        <Button variant="ghost" className="absolute top-3 right-3 h-11 px-4 text-base text-white hover:bg-white/15 hover:text-white" onClick={() => sortir(piocher())}>Passer</Button>
      )}
      {moment === "levier" && (
        <Button className="invite absolute bottom-[5svh] left-1/2 h-16 -translate-x-1/2 px-8 text-xl! font-bold" onClick={tirer}>Tirez le levier</Button>
      )}
    </div>
  );
}
