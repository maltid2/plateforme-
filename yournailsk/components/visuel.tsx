"use client";

import { useEffect, useRef } from "react";
import { adresse, type Media } from "@/lib/medias";

/** Photo ou vidéo muette. La vidéo ne joue que lorsqu'elle est à l'écran. */
export function Visuel({ media, alt, pause = false, className }: { media: Media; alt: string; pause?: boolean; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (pause || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return v.pause();
    const vue = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => {});
      else v.pause();
    });
    vue.observe(v);
    return () => vue.disconnect();
  }, [pause, media.fichier]);

  const style = { objectPosition: `${media.cadrage}% ${media.cadrage}%` };
  if (media.type === "video")
    return <video ref={video} src={adresse(media.fichier)} poster={media.affiche ? adresse(media.affiche) : undefined} aria-label={alt} muted loop playsInline preload="none" className={className} style={style} />;
  // eslint-disable-next-line @next/next/no-img-element -- fichier distant, déjà réduit à l'envoi
  return <img src={adresse(media.fichier)} alt={alt} loading="lazy" className={className} style={style} />;
}
