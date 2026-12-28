/**
 * Le trajet des câbles sur le plan 2D : à angle droit, comme sur un synoptique.
 *
 * Un câble descend de son équipement, suit un « couloir » horizontal (l'espace
 * entre deux rangées d'équipements, ou entre deux rangées de cadres), puis
 * descend jusqu'à l'autre. S'il doit franchir une rangée, il passe entre deux
 * équipements, jamais dessous. Dans un couloir, chaque câble a sa voie, dans
 * un ordre qui évite les croisements.
 */
import type { Cadre, Disposition, Point } from "./disposition.ts";

export type Boite = { x: number; y: number; w: number; h: number };
type Rangee = { haut: number; bas: number; boites: Boite[] };
type Couloir = { cle: string; haut: number; bas: number; traits: Trait[] };
/** Un tronçon horizontal : il arrive d'en haut en xh, repart vers le bas en xb. */
type Trait = { xh: number; xb: number; voie: number };
type Lieu = { cadre: Cadre; rangees: Rangee[] };
/** Un trajet : les couloirs suivis, et l'abscisse de chaque descente entre eux (une de plus que de couloirs). */
export type Trajet = { xs: number[]; pas: { couloir: Couloir; trait: Trait }[] };

const MARGE = 0.35, EPS = 0.05;

/** L'abscisse libre la plus proche de x, entre deux hauteurs, sans passer sous une boîte. */
export function passage(x: number, y0: number, y1: number, boites: Boite[], x0 = -Infinity, x1 = Infinity): number {
  const genes = boites.filter((b) => b.y < y1 - EPS && b.y + b.h > y0 + EPS).map((b) => [b.x - MARGE, b.x + b.w + MARGE] as const);
  const libre = (v: number) => v >= x0 && v <= x1 && !genes.some(([a, b]) => v > a && v < b);
  const vise = Math.min(x1, Math.max(x0, x));
  if (libre(vise)) return vise;
  const essais = genes.flat().filter(libre);
  return essais.length ? essais.reduce((m, v) => (Math.abs(v - vise) < Math.abs(m - vise) ? v : m)) : vise;
}

export function creerTrajets(d: Disposition, boites: Map<string, Boite>, lieuDe: (nom: string) => Cadre, siteDe: (nom: string) => Cadre) {
  const couloirs = new Map<string, Couloir>();
  const couloir = (cle: string, haut: number, bas: number) => {
    let c = couloirs.get(cle);
    if (!c) couloirs.set(cle, c = { cle, haut, bas, traits: [] });
    return c;
  };
  // Les rangées d'équipements de chaque lieu.
  const lieux = new Map<Cadre, Lieu>();
  boites.forEach((b, nom) => {
    const cadre = lieuDe(nom);
    let l = lieux.get(cadre);
    if (!l) lieux.set(cadre, l = { cadre, rangees: [] });
    const r = l.rangees.find((q) => b.y < q.bas - EPS && b.y + b.h > q.haut + EPS);
    if (r) { r.boites.push(b); r.haut = Math.min(r.haut, b.y); r.bas = Math.max(r.bas, b.y + b.h); }
    else l.rangees.push({ haut: b.y, bas: b.y + b.h, boites: [b] });
  });
  lieux.forEach((l) => l.rangees.sort((a, b) => a.haut - b.haut));
  const rang = (nom: string) => { const l = lieux.get(lieuDe(nom))!; return { l, i: l.rangees.findIndex((r) => r.boites.includes(boites.get(nom)!)) }; };
  const cleCadre = (c: Cadre) => `${c.type}|${c.site}|${c.point ?? ""}`;

  /** Le couloir juste sous la rangée i d'un lieu (i = -1 : au-dessus de la première). */
  function sousRangee(l: Lieu, i: number): Couloir {
    const haut = i < 0 ? l.cadre.y + 1.3 : l.rangees[i].bas, bas = l.rangees[i + 1]?.haut ?? l.cadre.y + l.cadre.h;
    return couloir(`${cleCadre(l.cadre)}|${i}`, haut, bas);
  }
  /** Le couloir entre deux rangées de cadres : sous un cadre, ou au-dessus. */
  function entreCadres(c: Cadre, sous: boolean): Couloir {
    const freres = d.cadres.filter((x) => x.type === c.type && (c.type === "site" || x.site === c.site));
    const limite = sous ? c.y + c.h : c.y;
    const dessous = freres.map((x) => x.y).filter((y) => (sous ? y >= limite - EPS : Math.abs(y - limite) < EPS));
    const bas = dessous.length ? Math.min(...dessous) : null;
    const dessus = freres.map((x) => x.y + x.h).filter((y) => (bas === null ? true : y <= bas + EPS));
    const haut = dessus.length ? Math.max(...dessus) : (bas ?? limite) - 2;
    return couloir(`${c.type}|${c.type === "point" ? c.site : ""}|${(bas ?? Infinity).toFixed(1)}`, haut, bas ?? haut + 1.4);
  }

  /**
   * Par où passe un câble de a (au-dessus) vers b : la liste des couloirs, et
   * si b est abordé par le haut (`parLeHaut`) ou, sur la même rangée, par le bas.
   */
  function route(a: string, b: string): { couloirs: Couloir[]; parLeHaut: boolean } {
    const A = rang(a), B = rang(b), la = A.l.cadre, lb = B.l.cadre, sa = siteDe(a), sb = siteDe(b);
    if (la === lb) {
      if (A.i === B.i) return { couloirs: [sousRangee(A.l, A.i)], parLeHaut: false };
      const hautB = sousRangee(B.l, B.i - 1);
      return { couloirs: A.i === B.i - 1 ? [hautB] : [sousRangee(A.l, A.i), hautB], parLeHaut: true };
    }
    // On sort par le bas du lieu (et du site), on entre par le haut ; côte à côte, on passe dessous.
    const [ca, cb] = sa === sb ? [la, lb] : [sa, sb];
    const parLeHaut = ca.y + ca.h <= cb.y + EPS;
    const sortie = [sousRangee(A.l, A.i)], entree = [sousRangee(B.l, parLeHaut ? B.i - 1 : B.i)];
    if (sa !== sb && la !== sa) sortie.push(entreCadres(la, true));
    if (sa !== sb && lb !== sb) entree.unshift(entreCadres(lb, !parLeHaut));
    sortie.push(entreCadres(ca, true));
    const c = entreCadres(cb, !parLeHaut);
    if (c !== sortie[sortie.length - 1]) entree.unshift(c);
    return { couloirs: [...sortie, ...entree], parLeHaut };
  }

  const toutes = [...boites.values()];
  /** Trace un câble entre deux sorties (xa au-dessus, xb en dessous) et réserve ses voies. */
  function tracer(a: string, b: string, xa: number, xb: number, cs: Couloir[]): Trajet {
    const la = lieuDe(a), lb = lieuDe(b), sa = siteDe(a), sb = siteDe(b);
    const chezMoi = new Set([la, lb, sa, sb]);
    const autres = d.cadres.filter((c) => !chezMoi.has(c) && (c.type === "site" ? c !== sa && c !== sb : true));
    const xs = [xa];
    for (let i = 1; i < cs.length; i++) {
      const [p, q] = [cs[i - 1], cs[i]];
      const y0 = Math.min(p.haut, q.haut), y1 = Math.max(p.bas, q.bas);
      // Dans un lieu, on reste entre ses bords ; entre les cadres, on vise l'aplomb de l'arrivée.
      const dans = [la, lb].find((c) => p.cle.startsWith(cleCadre(c)) || q.cle.startsWith(cleCadre(c)));
      const gene = [...toutes, ...autres].filter((r) => r.y >= y0 - EPS && r.y + r.h <= y1 + EPS);
      xs.push(passage(dans === la && la !== lb ? xs[xs.length - 1] : xb, y0, y1, gene, dans ? dans.x + 0.5 : undefined, dans ? dans.x + dans.w - 0.5 : undefined));
    }
    xs.push(xb);
    return {
      xs,
      pas: cs.map((c, i) => { const trait = { xh: xs[i], xb: xs[i + 1], voie: 0 }; c.traits.push(trait); return { couloir: c, trait }; }),
    };
  }

  /** Donne sa voie à chaque tronçon ; à appeler une fois tous les câbles tracés. */
  function repartir() {
    couloirs.forEach((c) => {
      const droite = c.traits.filter((t) => t.xb - t.xh > EPS).sort((a, b) => b.xh - a.xh);
      const gauche = c.traits.filter((t) => t.xh - t.xb > EPS).sort((a, b) => a.xh - b.xh);
      const poses: Trait[] = [];
      for (const t of [...droite, ...gauche]) {
        const [a, b] = [Math.min(t.xh, t.xb), Math.max(t.xh, t.xb)];
        t.voie = 1 + Math.max(0, ...poses.filter((p) => Math.min(p.xh, p.xb) < b + 0.15 && Math.max(p.xh, p.xb) > a - 0.15).map((p) => p.voie));
        poses.push(t);
      }
    });
  }

  /** La hauteur d'un tronçon : sa voie, dans la partie du couloir laissée libre par les étiquettes de port. */
  function hauteur({ couloir: c, trait: t }: Trajet["pas"][number]): number {
    const n = Math.max(1, ...c.traits.map((x) => x.voie)), place = c.bas - c.haut;
    const rab = Math.min(1.15, place * 0.32), libre = place - 2 * rab, ecart = Math.min(0.42, libre / (n + 1));
    return c.haut + rab + (libre - ecart * (n - 1)) / 2 + ecart * (Math.max(1, t.voie) - 1);
  }

  /** Les points du trajet, d'une sortie à l'autre. */
  const points = (t: Trajet): Point[] => t.pas.flatMap((p) => { const y = hauteur(p); return [{ x: p.trait.xh, y }, { x: p.trait.xb, y }]; });
  return { route, tracer, repartir, points };
}

/** Une ligne brisée aux angles à peine arrondis, en chemin SVG. */
export function ligneBrisee(pts: Point[], rayon = 0.18): string {
  const p = pts.filter((q, i) => !i || Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) > 1e-3);
  const r2 = (n: number) => Math.round(n * 1000) / 1000;
  let d = `M ${r2(p[0].x)} ${r2(p[0].y)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
    const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y), r = Math.min(rayon, l1 / 2, l2 / 2);
    d += ` L ${r2(b.x + ((a.x - b.x) / l1) * r)} ${r2(b.y + ((a.y - b.y) / l1) * r)} Q ${r2(b.x)} ${r2(b.y)} ${r2(b.x + ((c.x - b.x) / l2) * r)} ${r2(b.y + ((c.y - b.y) / l2) * r)}`;
  }
  return `${d} L ${r2(p[p.length - 1].x)} ${r2(p[p.length - 1].y)}`;
}
