"use client";

import { useRef, useState } from "react";
import { IconPlayerPause, IconPlayerPlay, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Visuel } from "@/components/visuel";
import { adresse, useMedias, type Media } from "@/lib/medias";
import { site } from "@/lib/site";

/** Les créations ajoutées depuis la page admin. La section n'existe pas tant que la galerie est vide. */
export function Galerie() {
  const medias = useMedias().filter((m) => m.place === "galerie");
  const [pause, setPause] = useState(false);
  const [vue, setVue] = useState<Media>();
  const fenetre = useRef<HTMLDialogElement>(null);
  if (!medias.length) return null;

  return (
    <section aria-labelledby="titre-galerie" className="border-t px-5 py-16 lg:px-10 lg:py-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="titre-galerie" className="titre">Dernières <em className="accent">créations.</em></h2>
        {medias.some((m) => m.type === "video") && (
          <Button variant="outline" className="h-11 gap-2 px-4 text-base!" onClick={() => setPause(!pause)}>
            {pause ? <IconPlayerPlay /> : <IconPlayerPause />}{pause ? "Lire les vidéos" : "Mettre les vidéos en pause"}
          </Button>
        )}
      </div>
      <ul className="mt-10 columns-2 gap-3 md:columns-3 lg:columns-4 lg:gap-5">
        {medias.map((m, i) => (
          <li key={m.id} className="mb-3 break-inside-avoid lg:mb-5">
            <button
              type="button"
              aria-label={`Agrandir : ${m.description || `création ${i + 1}`}`}
              className="group block w-full overflow-hidden"
              onClick={() => {
                setVue(m);
                fenetre.current?.showModal();
              }}
            >
              <Visuel media={m} alt="" pause={pause || Boolean(vue)} className="w-full transition-transform duration-700 group-hover:scale-105" />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-6"><a className="inline-flex min-h-11 items-center text-primary underline underline-offset-4" href={site.instagram}>Voir plus sur Instagram</a></p>

      <dialog ref={fenetre} aria-label={vue?.description || "Création agrandie"} onClose={() => setVue(undefined)} onClick={(e) => e.target === e.currentTarget && fenetre.current?.close()} className="m-auto max-h-none max-w-none bg-transparent p-0 text-foreground backdrop:bg-background/95">
        {vue && (
          <div className="flex flex-col items-center gap-3">
            {vue.type === "video" ? (
              <video src={adresse(vue.fichier)} poster={vue.affiche ? adresse(vue.affiche) : undefined} controls autoPlay playsInline className="max-h-[78svh] max-w-[92vw]" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- fichier distant
              <img src={adresse(vue.fichier)} alt={vue.description} className="max-h-[78svh] max-w-[92vw]" />
            )}
            {vue.description && <p className="max-w-[92vw] text-center text-lg">{vue.description}</p>}
            <Button variant="outline" className="h-11 gap-2 px-5 text-base!" onClick={() => fenetre.current?.close()}><IconX />Fermer</Button>
          </div>
        )}
      </dialog>
    </section>
  );
}
