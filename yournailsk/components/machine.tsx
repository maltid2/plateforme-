"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { duree, euros, poses } from "@/lib/site";
import type { creerScene } from "@/components/scene";

type Scene = Awaited<ReturnType<typeof creerScene>>;

/** Une pose au hasard, jamais deux fois la même de suite. */
function piocher(derniere: number) {
  const i = Math.floor(Math.random() * (poses.length - (derniere < 0 ? 0 : 1)));
  return derniere >= 0 && i >= derniere ? i + 1 : i;
}

/** Machine à sous en 3D : cinq rouleaux, un par doigt. Elle ne se charge qu'à son approche. */
export function Machine() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene>(undefined);
  const prise = useRef<{ y: number; bas: number }>(undefined);
  const derniere = useRef(-1);
  const [tourne, setTourne] = useState(false);
  const [gagnee, setGagnee] = useState<number>();
  const [sans3d, setSans3d] = useState(false);

  useEffect(() => {
    let annule = false;
    let demandee = false;
    let visible = false;
    const vue = new IntersectionObserver(async ([e]) => {
      visible = e.isIntersecting;
      scene.current?.animer(visible);
      if (!visible || demandee) return;
      demandee = true;
      try {
        const { creerScene } = await import("@/components/scene");
        if (annule) return;
        const s = await creerScene(canvas.current!, poses.map((p) => p.slug), window.matchMedia("(prefers-reduced-motion: reduce)").matches);
        if (annule) return s.detruire();
        scene.current = s;
        s.animer(visible);
        canvas.current!.style.opacity = "1";
      } catch {
        if (!annule) setSans3d(true);
      }
    }, { rootMargin: "300px" });
    vue.observe(section.current!);
    return () => {
      annule = true;
      vue.disconnect();
      scene.current?.detruire();
      scene.current = undefined;
    };
  }, []);

  const tirer = useCallback(async () => {
    if (tourne) return;
    setTourne(true);
    setGagnee(undefined);
    const i = piocher(derniere.current);
    derniere.current = i;
    await scene.current?.tirer(i, poses[i].nom, () => navigator.vibrate?.(18));
    setGagnee(i);
    setTourne(false);
  }, [tourne]);

  const pose = gagnee === undefined ? undefined : poses[gagnee];

  return (
    <section ref={section} id="machine" aria-labelledby="titre-machine" className="nuit overflow-hidden py-16 lg:grid lg:min-h-svh lg:grid-cols-[2fr_3fr] lg:items-center lg:py-0">
      <div className="px-5 lg:pl-10">
        <h2 id="titre-machine" className="titre">Pas d’idée ? <em className="accent">Tirez le levier.</em></h2>
        <p className="mt-4 max-w-sm leading-relaxed">Chaque rouleau est un doigt. La machine compose une main complète, d’après de vraies poses.</p>
      </div>
      <div className={`relative h-[52svh] min-h-[380px] lg:row-span-2 lg:h-svh ${sans3d ? "hidden" : ""}`}>
        <canvas ref={canvas} aria-hidden className="size-full opacity-0 transition-opacity duration-700" onPointerMove={(e) => scene.current?.viser((e.clientX / window.innerWidth) * 2 - 1)} />
        <div
          aria-hidden
          className="prise"
          onPointerDown={(e) => {
            if (tourne) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            prise.current = { y: e.clientY, bas: 0 };
          }}
          onPointerMove={(e) => {
            if (!prise.current) return;
            prise.current.bas = Math.min(1, Math.max(0, (e.clientY - prise.current.y) / 170));
            scene.current?.pencher(prise.current.bas);
          }}
          onPointerUp={(e) => {
            const p = prise.current;
            prise.current = undefined;
            if (!p) return;
            // Un simple appui suffit ; sinon il faut tirer au moins à moitié.
            if (p.bas > 0.45 || Math.abs(e.clientY - p.y) < 8) void tirer();
            else void scene.current?.relacher();
          }}
          onPointerCancel={() => {
            if (prise.current) void scene.current?.relacher();
            prise.current = undefined;
          }}
        />
      </div>
      <div className="min-h-44 px-5 lg:self-start lg:pt-8 lg:pl-10">
        <div aria-live="polite">
          {pose && (
            <div className="entree">
              <p className="font-heading text-4xl lg:text-5xl">{pose.nom}</p>
              <p className="mt-1 mb-4 text-lg">{pose.prix === null ? "Prix selon le modèle" : euros(pose.prix)}, {duree(pose.minutes)}</p>
            </div>
          )}
        </div>
        <div className="flex gap-3">
          {pose && <Link href={`/reserver/${pose.slug}/`} className={buttonVariants({ className: "h-14 grow text-lg! lg:grow-0 lg:px-8" })}>Réserver cette pose</Link>}
          <Button variant={pose ? "ghost" : "default"} disabled={tourne} className={`h-14 text-lg! ${pose ? "border border-primary px-5" : "w-full lg:w-auto lg:px-10"}`} onClick={tirer}>{pose ? "Rejouer" : "Tirer le levier"}</Button>
        </div>
      </div>
    </section>
  );
}
