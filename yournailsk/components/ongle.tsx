"use client";

import { useEffect, useId, useRef, useState } from "react";

export const HAUTEUR = 520;

/** Suit une valeur cible en douceur. */
function useSuivi(cible: number) {
  const [v, setV] = useState(cible);
  const ref = useRef(cible);
  useEffect(() => {
    let image = 0;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pas = () => {
      const d = cible - ref.current;
      ref.current = reduit || Math.abs(d) < 0.004 ? cible : ref.current + d * 0.2;
      setV(ref.current);
      if (ref.current !== cible) image = requestAnimationFrame(pas);
    };
    image = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(image);
  }, [cible]);
  return v;
}

/** Motifs au choix, dans l'ordre de /motifs/icones.webp. Chacun a aussi son décor à plat, /motifs/<clé>.webp, la cuticule en haut. */
export const MOTIFS = { french: "French", fleurs: "Fleurs", tigre: "Tigre", dentelle: "Dentelle", rayures: "Rayures", fume: "Fumé", aura: "Aura", bordeaux: "Bordeaux", pois: "Pois", zebre: "Zèbre" };
export type Motif = keyof typeof MOTIFS;

/** Icône d'un motif : un ongle déjà calculé, pris dans la planche. */
export function IconeMotif({ motif }: { motif: Motif }) {
  const cles = Object.keys(MOTIFS);
  return <span aria-hidden className="icone-motif" style={{ backgroundPositionX: `${(cles.indexOf(motif) / (cles.length - 1)) * 100}%` }} />;
}

/** Perles dorées posées sur certains motifs : écart au milieu, hauteur (0 au bout, 1 à la cuticule), rayon. */
const PERLES: Partial<Record<Motif, number[][]>> = {
  dentelle: [[-8, 0.87, 7], [9, 0.86, 5], [-4, 0.24, 5], [6, 0.21, 6]],
  fume: [[-40, 0.9, 8], [-27, 0.97, 5.5], [-46, 0.8, 5]],
};

/** Un doigt et son ongle, redessinés à chaque choix : longueur, forme et décors. */
export function Ongle({ slug, bout, amande, choix, motif }: { slug: string; bout: number; amande: boolean; choix: string[]; motif?: Motif }) {
  const id = useId();
  const t = useSuivi(bout);
  const a = useSuivi(amande ? 1 : 0);
  const decor = motif ?? (slug === "simple" || slug === "pedicure" ? undefined : "french");
  const cerne = decor === "fume" || decor === "aura";
  const w = 50 - 43 * a;
  const flanc = 380 - (380 - t) * 0.55;
  const epaule = w + 8 + 22 * a;
  const trace = `M85,380 C85,420 215,420 215,380 C216,${flanc} ${150 + epaule},${t + 22 + 26 * a} ${150 + w},${t} L${150 - w},${t} C${150 - epaule},${t + 22 + 26 * a} 84,${flanc} 85,380 Z`;
  const a2 = (o: string) => choix.includes(o);
  const milieu = (t + 380) / 2;
  const long = 380 - t;
  /** Hauteur dans l'ongle : 0 au bout, 1 à la cuticule. */
  const h = (f: number) => t + long * f;

  return (
    <svg viewBox={`0 0 300 ${HAUTEUR}`} className="h-full w-auto overflow-visible" role="img" aria-label="Aperçu dessiné de votre ongle">
      <defs>
        <clipPath id={`${id}c`}><path d={trace} /></clipPath>
        <linearGradient id={`${id}p`} x1="0" x2="1"><stop stopColor="#7c4a30" /><stop offset=".5" stopColor="#a86c49" /><stop offset="1" stopColor="#74432b" /></linearGradient>
        <linearGradient id={`${id}v`} x1="0" x2="1"><stop stopColor="#000" stopOpacity=".18" /><stop offset=".3" stopColor="#fff" stopOpacity=".12" /><stop offset=".7" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".2" /></linearGradient>
        <radialGradient id={`${id}r`} cx=".35" cy=".3"><stop stopColor="#fff" /><stop offset=".55" stopColor="#f7e9ef" /><stop offset="1" stopColor="#c9aeb9" /></radialGradient>
        <radialGradient id={`${id}f`} cy=".9"><stop stopColor="#e8317f" /><stop offset=".6" stopColor="#ff7fb4" /><stop offset="1" stopColor="#ffd3e4" /></radialGradient>
        <radialGradient id={`${id}d`} cx=".35" cy=".3"><stop stopColor="#fff6d8" /><stop offset=".35" stopColor="#f0c55a" /><stop offset="1" stopColor="#8d5f14" /></radialGradient>
      </defs>
      <path d="M52,520 V338 C52,262 96,236 150,236 S248,262 248,338 V520 Z" fill={`url(#${id}p)`} />
      <path d="M78,384 C80,432 220,432 222,384" fill="none" stroke="#5d3421" strokeWidth="5" strokeLinecap="round" opacity=".55" />
      <path d={trace} fill="#eeb0aa" />
      <g clipPath={`url(#${id}c)`}>
        {decor && <image key={decor} className="motif-pose" href={`/motifs/${decor}.webp`} x="76" y={t - 4} width="148" height={h(1) + 32 - t} preserveAspectRatio="none" transform={`rotate(180 150 ${t - 4 + (h(1) + 32 - t) / 2})`} />}
        {cerne && <path d={trace} fill="none" stroke="#120d0e" strokeWidth="22" strokeLinejoin="round" />}
        <rect x="60" y="0" width="180" height="430" fill="#fff" opacity={a2("milk") ? 0.62 : 0} style={{ transition: "opacity .4s" }} />
        {a2("remplissage") && <path d="M70,372 Q150,404 230,372 V430 H70 Z" fill="#dc9f8c" />}
        <rect x="60" y="0" width="180" height="430" fill={`url(#${id}v)`} />
        <path d={`M108,${t + 40} C100,${milieu} 100,330 104,356`} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".7" />
      </g>
      {/* Décors en relief, posés sur l'ongle */}
      {motif && PERLES[motif]?.map(([x, f, r], i) => <circle key={motif + i} className="pose-decor" style={{ animationDelay: `${i * 50}ms` }} cx={150 + x} cy={h(f)} r={r} fill={`url(#${id}d)`} />)}
      {a2("fleur") && <Fleur x={160} y={h(0.8)} r={1.35} id={id} />}
      {slug === "simple" && !motif && <g className="pose-decor"><path d={`M150,346 C128,324 112,330 114,346 C112,362 128,368 150,346 C172,324 188,330 186,346 C188,362 172,368 150,346 Z`} fill="#fff" stroke="#d9b8c2" strokeWidth="2" /><path d="M146,352 L136,374 M154,352 L164,374" stroke="#fff" strokeWidth="6" strokeLinecap="round" /><circle cx="150" cy="346" r="7" fill={`url(#${id}r)`} /></g>}
      {slug === "french" && !motif && <Cristal x={150} y={386} r={11} />}
      {a2("diamants") && [[112, 388, 8], [130, 396, 10], [150, 399, 12], [170, 396, 10], [188, 388, 8]].map(([x, y, r], i) => <Cristal key={i} x={x} y={y} r={r} delai={i * 70} />)}
    </svg>
  );
}

/** Cristal taillé, avec ses facettes. */
function Cristal({ x, y, r, delai = 0 }: { x: number; y: number; r: number; delai?: number }) {
  const p = Array.from({ length: 8 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 4 + 0.39), y + r * Math.sin((i * Math.PI) / 4 + 0.39)]);
  return (
    <g className="pose-decor" style={{ animationDelay: `${delai}ms` }}>
      {p.map(([a, b], i) => <path key={i} d={`M${x},${y} L${a},${b} L${p[(i + 1) % 8]} Z`} fill={["#ffffff", "#bfe0fb", "#e9f6ff", "#8fbfe8", "#dcefff", "#a9d2f4", "#f6fbff", "#cfe7fb"][i]} />)}
      <circle cx={x} cy={y} r={r * 0.45} fill="#fff" opacity=".8" />
      <circle cx={x} cy={y} r={r} fill="none" stroke="#7fa9cf" strokeWidth="1.2" />
    </g>
  );
}

/** Fleur en relief, avec une perle au cœur. */
function Fleur({ x, y, r, id }: { x: number; y: number; r: number; id: string }) {
  return (
    <g className="pose-decor">
      {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={x} cy={y - 17 * r} rx={12.5 * r} ry={17 * r} transform={`rotate(${a} ${x} ${y})`} fill={`url(#${id}f)`} stroke="#fff" strokeWidth="1.6" />)}
      <circle cx={x} cy={y} r={7.5 * r} fill={`url(#${id}r)`} stroke="#d9a0b6" strokeWidth=".8" />
    </g>
  );
}
