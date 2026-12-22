/** Silhouettes d'ongles, pointe vers le haut, dans un carré de 1 × 1. */
const FORMES = {
  carre: "M.1,.05 Q.1,0 .18,0 L.82,0 Q.9,0 .9,.05 L1,.74 C1,.92 .78,1 .5,1 C.22,1 0,.92 0,.74 Z",
  amande: "M.5,0 C.7,0 .9,.2 .96,.46 L1,.74 C1,.92 .78,1 .5,1 C.22,1 0,.92 0,.74 L.04,.46 C.1,.2 .3,0 .5,0 Z",
  ballerine: "M.24,.03 Q.25,0 .32,0 L.68,0 Q.75,0 .76,.03 L.97,.5 L1,.74 C1,.92 .78,1 .5,1 C.22,1 0,.92 0,.74 L.03,.5 Z",
};
const PAR_POSE: Record<string, keyof typeof FORMES> = {
  simple: "ballerine",
  french: "carre",
  "deco-1": "amande",
  "deco-2": "amande",
  "full-deco": "amande",
  duo: "ballerine",
  combo: "amande",
  pedicure: "carre",
};

export const decoupe = (slug: string) => ({ clipPath: `url(#ongle-${PAR_POSE[slug] ?? "amande"})` });

export function FormesOngles() {
  return (
    <svg width="0" height="0" aria-hidden className="absolute">
      <defs>
        {Object.entries(FORMES).map(([id, d]) => (
          <clipPath key={id} id={`ongle-${id}`} clipPathUnits="objectBoundingBox"><path d={d} /></clipPath>
        ))}
      </defs>
    </svg>
  );
}
