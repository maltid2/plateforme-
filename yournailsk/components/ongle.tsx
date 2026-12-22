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

const STYLES: Record<string, { base: string; bout: string; bas: string }> = {
  simple: { base: "#f4b7ae", bout: "", bas: "" },
  french: { base: "#f6c1b8", bout: "#ffffff", bas: "" },
  "deco-1": { base: "#f7b9c6", bout: "#ffffff", bas: "" },
  "deco-2": { base: "#f9c9a8", bout: "#ff6a13", bas: "ombre" },
  "full-deco": { base: "#fff3c4", bout: "#ffc800", bas: "ombre" },
  duo: { base: "#f7b9c6", bout: "#ff7fc0", bas: "" },
  combo: { base: "#f6c1b8", bout: "#ffffff", bas: "" },
  pedicure: { base: "#f6c1b8", bout: "#ffffff", bas: "" },
};

/** Un doigt et son ongle, redessinés à chaque choix : longueur, forme et décors. */
export function Ongle({ slug, bout, amande, choix }: { slug: string; bout: number; amande: boolean; choix: string[] }) {
  const id = useId();
  const t = useSuivi(bout);
  const a = useSuivi(amande ? 1 : 0);
  const s = STYLES[slug] ?? STYLES.simple;
  const w = 50 - 43 * a;
  const flanc = 380 - (380 - t) * 0.55;
  const epaule = w + 8 + 22 * a;
  const trace = `M85,380 C85,420 215,420 215,380 C216,${flanc} ${150 + epaule},${t + 22 + 26 * a} ${150 + w},${t} L${150 - w},${t} C${150 - epaule},${t + 22 + 26 * a} 84,${flanc} 85,380 Z`;
  const a2 = (o: string) => choix.includes(o);
  const fleur = a2("fleur") || slug === "deco-1" || slug === "deco-2";
  const milieu = (t + 380) / 2;

  return (
    <svg viewBox={`0 0 300 ${HAUTEUR}`} className="h-full w-auto overflow-visible" role="img" aria-label="Aperçu dessiné de votre ongle">
      <defs>
        <clipPath id={`${id}c`}><path d={trace} /></clipPath>
        <linearGradient id={`${id}p`} x1="0" x2="1"><stop stopColor="#7c4a30" /><stop offset=".5" stopColor="#a86c49" /><stop offset="1" stopColor="#74432b" /></linearGradient>
        <linearGradient id={`${id}v`} x1="0" x2="1"><stop stopColor="#000" stopOpacity=".18" /><stop offset=".3" stopColor="#fff" stopOpacity=".12" /><stop offset=".7" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".2" /></linearGradient>
        <linearGradient id={`${id}o`} x1="0" x2="0" y1="0" y2="1"><stop stopColor={s.bout || "#fff"} /><stop offset="1" stopColor={s.bout || "#fff"} stopOpacity="0" /></linearGradient>
      </defs>
      <path d="M52,520 V338 C52,262 96,236 150,236 S248,262 248,338 V520 Z" fill={`url(#${id}p)`} />
      <path d="M78,384 C80,432 220,432 222,384" fill="none" stroke="#5d3421" strokeWidth="5" strokeLinecap="round" opacity=".55" />
      <path d={trace} fill={s.base} stroke={s.base} strokeWidth="8" strokeLinejoin="round" />
      <g clipPath={`url(#${id}c)`}>
        {s.bas === "ombre" && <rect x="70" y={t - 6} width="160" height={(380 - t) * 0.75} fill={`url(#${id}o)`} />}
        {s.bout && !s.bas && <path d={`M70,${t - 10} H230 V${t + 74} Q150,${t + 26} 70,${t + 74} Z`} fill={s.bout} />}
        <rect x="60" y="0" width="180" height="430" fill="#fff" opacity={a2("milk") ? 0.62 : 0} style={{ transition: "opacity .4s" }} />
        {a2("remplissage") && <path d="M70,372 Q150,404 230,372 V430 H70 Z" fill="#dc9f8c" />}
        <rect x="60" y="0" width="180" height="430" fill={`url(#${id}v)`} />
        <path d={`M108,${t + 40} C100,${milieu} 100,330 104,356`} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".7" />
        {a2("art1") && [0.28, 0.52, 0.76].map((f, i) => (
          <path key={f} className="pose-decor" transform="translate(0 0)" d={coeur(150 + (i % 2 ? -18 : 20), t + (380 - t) * f)} fill="#ff2e88" />
        ))}
      </g>
      {fleur && (
        <g className="pose-decor">
          {[0, 72, 144, 216, 288].map((r) => (
            <ellipse key={r} cx="158" cy={318 - 17} rx="12" ry="17" transform={`rotate(${r} 158 318)`} fill={slug === "deco-2" ? "#ff7a1a" : "#ff5fa8"} stroke="#fff" strokeWidth="1.5" />
          ))}
          <circle cx="158" cy="318" r="8" fill="#ffd93d" />
        </g>
      )}
      {(a2("diamants") || slug === "full-deco") && [[128, 382, 9], [150, 389, 11], [172, 382, 9], [150, 366, 7]].map(([x, y, r], i) => (
        <g key={i} className="pose-decor" style={{ animationDelay: `${i * 70}ms` }}>
          <path d={`M${x},${y - r} L${x + r},${y} L${x},${y + r} L${x - r},${y} Z`} fill="#eaf6ff" stroke="#6fa6d6" strokeWidth="1.5" />
          <path d={`M${x},${y - r} L${x},${y + r} M${x - r},${y} H${x + r}`} stroke="#6fa6d6" />
        </g>
      ))}
    </svg>
  );
}

const coeur = (x: number, y: number) =>
  `M${x},${y + 11} C${x - 18},${y - 3} ${x - 9},${y - 14} ${x},${y - 5} C${x + 9},${y - 14} ${x + 18},${y - 3} ${x},${y + 11} Z`;
