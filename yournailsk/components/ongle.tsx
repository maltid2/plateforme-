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

export const MOTIFS = { french: "French", fleurs: "Fleurs", blanc: "Blanc", coeurs: "Cœurs", etoiles: "Étoiles", rayures: "Rayures", croco: "Croco", gouttes: "Gouttes", bijoux: "Bijoux" };
export type Motif = keyof typeof MOTIFS;

/** Couleur de base et couleur du bout, par prestation ou par motif. */
const STYLES: Record<string, { base: string; bout?: string; fondu?: boolean }> = {
  simple: { base: "#f4b7ae" },
  french: { base: "#f6c1b8", bout: "#ffffff" },
  fleurs: { base: "#f9c3d2", bout: "#ffffff" },
  blanc: { base: "#fffdfb" },
  coeurs: { base: "#f9c3d2", bout: "#ff5fa0", fondu: true },
  etoiles: { base: "#f6c1cf", bout: "#b87bdc", fondu: true },
  rayures: { base: "#ffe4ee" },
  croco: { base: "#f7b9c6", bout: "#d9346f" },
  gouttes: { base: "#f9b4c6", bout: "#ff86b4", fondu: true },
  bijoux: { base: "#f8d3dc", bout: "#ffffff", fondu: true },
};

/** Teintes au choix. Elles colorent le bout d'une French ou d'un dégradé, et tout l'ongle sinon. */
export const COULEURS = {
  nude: { nom: "Nude", teinte: "#dfa08c" },
  rose: { nom: "Rose", teinte: "#f58fb8" },
  fuchsia: { nom: "Fuchsia", teinte: "#e0267c" },
  rouge: { nom: "Rouge", teinte: "#cf1232" },
  bordeaux: { nom: "Bordeaux", teinte: "#6b0c24" },
  orange: { nom: "Orange", teinte: "#ff7a2f" },
  jaune: { nom: "Jaune", teinte: "#ffd02e" },
  vert: { nom: "Vert", teinte: "#128a5e" },
  bleu: { nom: "Bleu", teinte: "#2f7fd0" },
  lilas: { nom: "Lilas", teinte: "#a986dc" },
  blanc: { nom: "Blanc", teinte: "#ffffff" },
  noir: { nom: "Noir", teinte: "#1b1618" },
};
export type Couleur = keyof typeof COULEURS;

/** Un doigt et son ongle, redessinés à chaque choix : longueur, forme et décors. */
export function Ongle({ slug, bout, amande, choix, motif, couleur, vignette }: { slug: string; bout: number; amande: boolean; choix: string[]; motif?: Motif; couleur?: Couleur; vignette?: boolean }) {
  const id = useId();
  const t = useSuivi(bout);
  const a = useSuivi(amande ? 1 : 0);
  const style = STYLES[motif ?? slug] ?? STYLES.french;
  const teinte = couleur && COULEURS[couleur].teinte;
  const s = !teinte ? style : motif === "fleurs" ? { base: teinte } : style.bout && motif !== "croco" ? { ...style, bout: teinte } : { ...style, base: teinte };
  const w = 50 - 43 * a;
  const flanc = 380 - (380 - t) * 0.55;
  const epaule = w + 8 + 22 * a;
  const trace = `M85,380 C85,420 215,420 215,380 C216,${flanc} ${150 + epaule},${t + 22 + 26 * a} ${150 + w},${t} L${150 - w},${t} C${150 - epaule},${t + 22 + 26 * a} 84,${flanc} 85,380 Z`;
  const a2 = (o: string) => choix.includes(o);
  const milieu = (t + 380) / 2;
  const long = 380 - t;
  /** Hauteur dans l'ongle : 0 au bout, 1 à la cuticule. */
  const h = (f: number) => t + long * f;
  const semis = Array.from({ length: Math.ceil(long / 34) * 4 }, (_, k) => ({ x: 92 + (k % 4) * 36 + (Math.floor(k / 4) % 2) * 17, y: t + 16 + Math.floor(k / 4) * 34, k }));

  return (
    <svg viewBox={vignette ? "66 92 168 330" : `0 0 300 ${HAUTEUR}`} className={vignette ? "h-auto w-full" : "h-full w-auto overflow-visible"} {...(vignette ? { "aria-hidden": true } : { role: "img", "aria-label": "Aperçu dessiné de votre ongle" })}>
      <defs>
        <clipPath id={`${id}c`}><path d={trace} /></clipPath>
        <linearGradient id={`${id}p`} x1="0" x2="1"><stop stopColor="#7c4a30" /><stop offset=".5" stopColor="#a86c49" /><stop offset="1" stopColor="#74432b" /></linearGradient>
        <linearGradient id={`${id}v`} x1="0" x2="1"><stop stopColor="#000" stopOpacity=".18" /><stop offset=".3" stopColor="#fff" stopOpacity=".12" /><stop offset=".7" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".2" /></linearGradient>
        <radialGradient id={`${id}r`} cx=".35" cy=".3"><stop stopColor="#fff" /><stop offset=".55" stopColor="#f7e9ef" /><stop offset="1" stopColor="#c9aeb9" /></radialGradient>
        <radialGradient id={`${id}f`} cy=".9"><stop stopColor="#e8317f" /><stop offset=".6" stopColor="#ff7fb4" /><stop offset="1" stopColor="#ffd3e4" /></radialGradient>
        <radialGradient id={`${id}g`} cx=".4" cy=".3"><stop stopColor="#fff" stopOpacity=".95" /><stop offset=".3" stopColor="#fff" stopOpacity=".15" /><stop offset=".85" stopColor="#c43a72" stopOpacity=".28" /><stop offset="1" stopColor="#fff" stopOpacity=".7" /></radialGradient>
        <linearGradient id={`${id}o`} x1="0" x2="0" y1="0" y2="1"><stop stopColor={s.bout || "#fff"} /><stop offset="1" stopColor={s.bout || "#fff"} stopOpacity="0" /></linearGradient>
      </defs>
      <path d="M52,520 V338 C52,262 96,236 150,236 S248,262 248,338 V520 Z" fill={`url(#${id}p)`} />
      <path d="M78,384 C80,432 220,432 222,384" fill="none" stroke="#5d3421" strokeWidth="5" strokeLinecap="round" opacity=".55" />
      <path d={trace} fill={s.base} stroke={s.base} strokeWidth="8" strokeLinejoin="round" style={{ transition: "fill .35s, stroke .35s" }} />
      <g clipPath={`url(#${id}c)`}>
        {s.bout && s.fondu && <rect x="70" y={t - 6} width="160" height={long * 0.8} fill={`url(#${id}o)`} />}
        {s.bout && !s.fondu && <path d={`M70,${t - 10} H230 V${t + 74} Q150,${t + 22} 70,${t + 74} Z`} fill={s.bout} />}
        {motif === "rayures" && Array.from({ length: Math.ceil(long / 26) + 2 }, (_, k) => <path key={k} d={`M60,${t + k * 26 + 8} Q150,${t + k * 26 - 16} 240,${t + k * 26 + 8}`} fill="none" stroke={k % 2 ? "#951745" : "#f0559a"} strokeWidth="9" />)}
        {motif === "croco" && <path d={semis.map(({ x, y }) => `M${x - 15},${y - 12} Q${x},${y - 17} ${x + 15},${y - 12} Q${x + 18},${y} ${x + 15},${y + 12} Q${x},${y + 17} ${x - 15},${y + 12} Q${x - 18},${y} ${x - 15},${y - 12} Z`).join("")} fill="#fff" fillOpacity=".2" stroke="#fff" strokeOpacity=".75" strokeWidth="2.5" />}
        {motif === "gouttes" && semis.filter(({ k }) => k % 3 !== 1).map(({ x, y, k }) => <ellipse key={k} cx={x} cy={y} rx={6 + (k % 4) * 2.4} ry={7 + (k % 4) * 2.6} fill={`url(#${id}g)`} stroke="#fff" strokeOpacity=".6" />)}
        <rect x="60" y="0" width="180" height="430" fill="#fff" opacity={a2("milk") ? 0.62 : 0} style={{ transition: "opacity .4s" }} />
        {a2("remplissage") && <path d="M70,372 Q150,404 230,372 V430 H70 Z" fill="#dc9f8c" />}
        <rect x="60" y="0" width="180" height="430" fill={`url(#${id}v)`} />
        <path d={`M108,${t + 40} C100,${milieu} 100,330 104,356`} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".7" />
      </g>
      {/* Décors en relief, posés sur l'ongle */}
      {motif === "coeurs" && [[126, 0.24, 1.2], [176, 0.42, 1.6], [124, 0.6, 1.7], [172, 0.8, 1.3]].map(([x, f, e], i) => (
        <g key={i} className="pose-decor" style={{ animationDelay: `${i * 60}ms` }}><path d={coeur(x, h(f), e)} fill={["#e0115f", "#ff4f93", "#c2185b", "#ff79ac"][i]} stroke="#fff" strokeWidth="2" /><ellipse cx={x - 7 * e} cy={h(f) - 5 * e} rx={3.4 * e} ry={2 * e} transform={`rotate(-35 ${x - 7 * e} ${h(f) - 5 * e})`} fill="#fff" opacity=".85" /></g>
      ))}
      {motif === "blanc" && [[150, 0.9, 8], [132, 0.84, 6], [168, 0.84, 6], [150, 0.74, 6.5], [150, 0.6, 5.5], [150, 0.47, 4.5]].map(([x, f, r], i) => <circle key={i} className="pose-decor" style={{ animationDelay: `${i * 50}ms` }} cx={x} cy={h(f)} r={r} fill={`url(#${id}r)`} stroke="#c9a5b3" strokeWidth=".8" />)}
      {motif === "etoiles" && [[150, 0.2, 13], [124, 0.42, 17], [178, 0.56, 20], [134, 0.8, 15]].map(([x, f, r], i) => <path key={i} className="pose-decor" style={{ animationDelay: `${i * 60}ms` }} d={etoile(x, h(f), r)} fill={i % 2 ? "#f7d774" : "#fff"} stroke={i % 2 ? "#b9852b" : "#c9a5dd"} strokeWidth="1.8" strokeLinejoin="round" />)}
      {motif === "fleurs" && <Fleur x={128} y={h(0.5)} r={0.8} id={id} perle />}
      {(motif === "fleurs" || a2("fleur")) && <Fleur x={160} y={h(0.8)} r={1.35} id={id} perle />}
      {slug === "simple" && !motif && <g className="pose-decor"><path d={`M150,346 C128,324 112,330 114,346 C112,362 128,368 150,346 C172,324 188,330 186,346 C188,362 172,368 150,346 Z`} fill="#fff" stroke="#d9b8c2" strokeWidth="2" /><path d="M146,352 L136,374 M154,352 L164,374" stroke="#fff" strokeWidth="6" strokeLinecap="round" /><circle cx="150" cy="346" r="7" fill={`url(#${id}r)`} /></g>}
      {slug === "french" && !motif && <Cristal x={150} y={386} r={11} />}
      {motif === "bijoux" && (
        <>
          <Cristal x={150} y={h(0.66)} r={25} />
          {Array.from({ length: 12 }, (_, i) => <circle key={i} className="pose-decor" style={{ animationDelay: `${i * 25}ms` }} cx={150 + 36 * Math.cos((i * Math.PI) / 6)} cy={h(0.66) + 36 * Math.sin((i * Math.PI) / 6)} r="6" fill={`url(#${id}r)`} stroke="#c9a5b3" strokeWidth=".8" />)}
          <Cristal x={150} y={h(0.3)} r={12} delai={200} /><Cristal x={126} y={h(0.4)} r={8} delai={260} /><Cristal x={174} y={h(0.4)} r={8} delai={320} />
        </>
      )}
      {(a2("diamants") || motif === "bijoux") && [[112, 388, 8], [130, 396, 10], [150, 399, 12], [170, 396, 10], [188, 388, 8]].map(([x, y, r], i) => <Cristal key={i} x={x} y={y} r={r} delai={i * 70} />)}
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
function Fleur({ x, y, r, id, perle }: { x: number; y: number; r: number; id: string; perle?: boolean }) {
  return (
    <g className="pose-decor">
      {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={x} cy={y - 17 * r} rx={12.5 * r} ry={17 * r} transform={`rotate(${a} ${x} ${y})`} fill={`url(#${id}f)`} stroke="#fff" strokeWidth="1.6" />)}
      <circle cx={x} cy={y} r={7.5 * r} fill={perle ? `url(#${id}r)` : "#ffd93d"} stroke="#d9a0b6" strokeWidth=".8" />
    </g>
  );
}

const coeur = (x: number, y: number, e = 1) =>
  `M${x},${y + 11 * e} C${x - 18 * e},${y - 3 * e} ${x - 9 * e},${y - 14 * e} ${x},${y - 5 * e} C${x + 9 * e},${y - 14 * e} ${x + 18 * e},${y - 3 * e} ${x},${y + 11 * e} Z`;
const etoile = (x: number, y: number, r: number) =>
  `M${Array.from({ length: 10 }, (_, i) => { const q = i % 2 ? r * 0.48 : r; const a = (i * Math.PI) / 5 - Math.PI / 2; return `${(x + q * Math.cos(a)).toFixed(1)},${(y + q * Math.sin(a)).toFixed(1)}`; }).join(" L")} Z`;
