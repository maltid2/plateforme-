import * as THREE from "three";

/** Rayon des rouleaux sur lesquels les ongles sont posés. */
export const RAYON = 2;

type Forme = "amande" | "stiletto" | "carre" | "pied";
type Decor = { type: "fleur" | "noeud" | "gemme"; y: number; x?: number; taille: number; couleur?: string };
type Modele = { forme: Forme; peindre: (c: CanvasRenderingContext2D) => void; decors?: Decor[] };

const L = 256;
const H = 512;
const CHAIR = "#f3b8ab";

/* Les textures vont de la cuticule (en haut) à la pointe (en bas). */
const fond = (c: CanvasRenderingContext2D, haut: string, bas = haut, de = 0, a = H) => {
  const d = c.createLinearGradient(0, de, 0, a);
  d.addColorStop(0, haut);
  d.addColorStop(1, bas);
  c.fillStyle = d;
  c.fillRect(0, 0, L, H);
};
/** French : la limite remonte sur les côtés. `y` au centre, `cote` sur les bords. */
const french = (c: CanvasRenderingContext2D, couleur: string, y: number, cote: number) => {
  c.fillStyle = couleur;
  c.beginPath();
  c.moveTo(0, cote);
  c.bezierCurveTo(50, y - 10, 90, y, L / 2, y);
  c.bezierCurveTo(L - 90, y, L - 50, y - 10, L, cote);
  c.lineTo(L, H);
  c.lineTo(0, H);
  c.fill();
};
const croco = (c: CanvasRenderingContext2D) => {
  fond(c, "#ffc2dd");
  c.fillStyle = "#ff4fa3";
  for (let y = 30; y < H; y += 62)
    for (const [x, w] of [[28, 58], [92, 72], [170, 58]]) {
      c.beginPath();
      c.roundRect(x, y + (x === 92 ? 14 : 0), w, 46, 16);
      c.fill();
    }
};
const marbre = (c: CanvasRenderingContext2D) => {
  fond(c, "#2b2214", "#8d6a22");
  c.strokeStyle = "#f7dc8a";
  c.lineWidth = 5;
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.moveTo(20 + i * 12, i * 58);
    c.bezierCurveTo(110, i * 58 + 50, 130, i * 58 - 40, 240, i * 58 + 30);
    c.stroke();
  }
};

const uni: Modele = { forme: "carre", peindre: (c) => fond(c, "#e9a99b", "#efb6a8") };
const blanche = (forme: Forme, y: number, cote: number, decors?: Decor[]): Modele => ({ forme, decors, peindre: (c) => { fond(c, CHAIR); french(c, "#fffdf8", y, cote); } });
const orange = (decors?: Decor[]): Modele => ({
  forme: "amande",
  decors,
  peindre: (c) => {
    fond(c, "#f6c6b4", "#ffb37a", 180, 420);
    french(c, "#ffc02e", 330, 200);
    french(c, "#ff6a13", 372, 250);
  },
});
const jaune = (decors?: Decor[]): Modele => ({ forme: "stiletto", decors, peindre: (c) => { fond(c, "#f8d3c6", "#ffffff", 120, 330); french(c, "#ffd21f", 365, 190); } });
const rose = (decors?: Decor[]): Modele => ({ forme: "carre", decors, peindre: (c) => { fond(c, "#f8c3c8"); french(c, "#ff9ccb", 375, 250); } });

const fleur = (couleur: string, y = 0.45, taille = 1): Decor => ({ type: "fleur", couleur, y, taille });
const gemme = (y: number, x = 0, taille = 1): Decor => ({ type: "gemme", y, x, taille });

/** Un modèle par doigt, dessinés d'après les photos de chaque pose. */
const MODELES: Record<string, Modele[]> = {
  simple: [uni, uni, uni, { ...uni, decors: [{ type: "noeud", y: 0.45, taille: 1 }] }, uni],
  french: Array.from({ length: 5 }, () => blanche("carre", 385, 270)),
  "deco-1": [
    blanche("stiletto", 330, 170),
    blanche("stiletto", 330, 170, [gemme(0.12, 0.05)]),
    { forme: "stiletto", peindre: (c) => fond(c, "#ffc4da", "#fff3f8"), decors: [fleur("#ff6fb8", 0.42, 1.15)] },
    blanche("stiletto", 330, 170, [gemme(0.12, -0.05)]),
    { forme: "stiletto", peindre: croco },
  ],
  "deco-2": [orange(), orange(), orange([fleur("#ff7a26", 0.4, 1.1)]), orange(), orange()],
  "full-deco": [
    jaune([gemme(0.1)]),
    { forme: "stiletto", peindre: marbre, decors: [gemme(0.2), gemme(0.33, 0.13), gemme(0.33, -0.13), gemme(0.46)] },
    jaune([fleur("#ffd21f", 0.42, 1.2)]),
    { forme: "stiletto", peindre: (c) => fond(c, "#f8d3c6", "#ffffff", 80, 280), decors: [gemme(0.1)] },
    jaune([gemme(0.1)]),
  ],
  duo: [rose(), blanche("carre", 385, 270), rose([fleur("#ff86c2", 0.45, 1)]), blanche("carre", 385, 270), rose()],
  combo: Array.from({ length: 5 }, () => blanche("amande", 385, 210)),
  pedicure: Array.from({ length: 5 }, () => blanche("pied", 420, 370)),
};

/** Décors du choix « Motif souhaité » : chacun habille une main entière. */
const semer = (pas: number, f: (x: number, y: number, k: number) => void) => {
  for (let y = 30, k = 0, r = 0; y < H; y += pas, r++) for (let x = r % 2 ? 50 : 15; x < L; x += pas, k++) f(x, y, k);
};
const coeur = (c: CanvasRenderingContext2D, x: number, y: number, t: number, couleur: string) => {
  // Dessiné à l'envers : la pointe de l'ongle est en bas de la texture
  c.fillStyle = couleur;
  c.beginPath();
  c.moveTo(x, y - t);
  c.bezierCurveTo(x - t * 1.7, y + t * 0.2, x - t * 0.8, y + t * 1.3, x, y + t * 0.5);
  c.bezierCurveTo(x + t * 0.8, y + t * 1.3, x + t * 1.7, y + t * 0.2, x, y - t);
  c.fill();
};
const etoile = (c: CanvasRenderingContext2D, x: number, y: number, t: number, couleur: string) => {
  c.fillStyle = couleur;
  c.beginPath();
  for (let i = 0; i < 10; i++) c.lineTo(x + Math.sin((i * Math.PI) / 5) * (i % 2 ? t * 0.45 : t), y + Math.cos((i * Math.PI) / 5) * (i % 2 ? t * 0.45 : t));
  c.fill();
};
const peints: Record<string, Modele["peindre"]> = {
  leopard: (c) => {
    fond(c, "#f4cfa6", "#d9964c");
    semer(66, (x, y, k) => {
      c.fillStyle = "#a8642c";
      c.beginPath();
      c.ellipse(x, y, 15, 12, k, 0, 7);
      c.fill();
      c.strokeStyle = "#2a1510";
      c.lineWidth = 11;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.arc(x, y, 21, k + i * 2.1, k + i * 2.1 + 1.4);
        c.stroke();
      }
    });
  },
  coeurs: (c) => {
    fond(c, "#ffd6e4", "#ff6fa8", 100, H);
    semer(92, (x, y, k) => coeur(c, x, y, 22, k % 2 ? "#ffffff" : "#d4115f"));
  },
  etoiles: (c) => {
    fond(c, "#f8cfdc", "#a86ad4", 90, H);
    semer(84, (x, y, k) => etoile(c, x, y, 16 + (k % 3) * 6, k % 2 ? "#ffe07a" : "#ffffff"));
  },
  rayures: (c) => {
    fond(c, "#ffe4ee");
    c.lineWidth = 20;
    for (let y = 10, i = 0; y < H + 40; y += 46, i++) {
      c.strokeStyle = i % 2 ? "#951745" : "#f0559a";
      c.beginPath();
      c.moveTo(0, y - 24);
      c.quadraticCurveTo(L / 2, y + 30, L, y - 24);
      c.stroke();
    }
  },
  gouttes: (c) => {
    fond(c, "#ffc9da", "#ff86b4");
    semer(62, (x, y, k) => {
      const r = 12 + ((k * 7) % 5) * 4;
      const d = c.createRadialGradient(x - r * 0.3, y + r * 0.3, 1, x, y, r);
      d.addColorStop(0, "#ffffff");
      d.addColorStop(0.4, "rgba(255,255,255,.25)");
      d.addColorStop(0.9, "rgba(190,40,100,.35)");
      d.addColorStop(1, "rgba(255,255,255,.9)");
      c.fillStyle = d;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    });
  },
  croco,
};
const pleine = (cle: string, forme: Forme, accent: Decor[], secours: Modele): Modele[] => {
  const m: Modele = { forme, peindre: peints[cle] };
  return [m, secours, { ...m, decors: accent }, m, secours];
};
Object.assign(MODELES, {
  leopard: pleine("leopard", "amande", [gemme(0.15)], blanche("amande", 360, 200)),
  coeurs: pleine("coeurs", "amande", [{ type: "noeud", y: 0.3, taille: 1 }], rose()),
  etoiles: pleine("etoiles", "stiletto", [gemme(0.12), gemme(0.24)], blanche("stiletto", 330, 170, [gemme(0.12)])),
  rayures: pleine("rayures", "carre", [fleur("#ff5f9e", 0.42, 1)], rose()),
  gouttes: pleine("gouttes", "amande", [gemme(0.14)], { forme: "amande", peindre: (c) => fond(c, "#ffc9da", "#ff86b4") }),
  croco: pleine("croco", "carre", [gemme(0.14)], blanche("carre", 385, 270)),
  bijoux: Array.from({ length: 5 }, (_, i) => blanche("stiletto", 330, 170, i % 2 ? [gemme(0.12), gemme(0.25, 0.1), gemme(0.25, -0.1)] : [gemme(0.14, 0, 1.5), gemme(0.3, 0.16), gemme(0.3, -0.16), gemme(0.42, 0, 1.8), gemme(0.55)])),
  fleurs: [rose([fleur("#ffffff", 0.3, 0.8)]), rose(), rose([fleur("#ff4f93", 0.4, 1.2)]), rose([gemme(0.14)]), rose([fleur("#ffffff", 0.3, 0.8)])],
});

const TAILLES: Record<Forme, [demiLargeur: number, longueur: number]> = { amande: [0.33, 1.3], stiletto: [0.33, 1.42], carre: [0.32, 1.25], pied: [0.38, 0.82] };

/** Demi-largeur de l'ongle à la hauteur v (0 = cuticule, 1 = pointe). */
function profil(forme: Forme, v: number) {
  const base = v < 0.2 ? Math.sqrt(1 - ((0.2 - v) / 0.2) ** 2) : 1;
  if (forme === "stiletto") return base * (v < 0.35 ? 1 : 1 - ((v - 0.35) / 0.65) ** 1.45 * 0.97);
  if (forme === "amande") return base * (v < 0.45 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.45) / 0.55) ** 2.1)));
  const coin = v > 0.95 ? 1 - ((v - 0.95) / 0.05) ** 3 * 0.12 : 1;
  return base * (1 - v * 0.1) * coin;
}

function galbe(forme: Forme) {
  const [w, l] = TAILLES[forme];
  const g = new THREE.PlaneGeometry(1, 1, 22, 44);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const v = 0.5 - p.getY(i);
    const u = Math.sin(p.getX(i) * Math.PI);
    const large = profil(forme, v) * w;
    const y = (0.5 - v) * l;
    p.setXYZ(i, u * large, y, 0.04 + large * 0.72 * Math.sqrt(Math.max(0, 1 - u * u)) + 0.05 * Math.sin(v * Math.PI) - (y * y) / (2 * RAYON));
    uv.setXY(i, 0.5 + (u * large) / (2 * w), 1 - v);
  }
  g.computeVertexNormals();
  return g;
}

/** Fabrique les ongles en 3D ; les formes et les matières sont partagées. */
export function atelierOngles() {
  const formes = Object.fromEntries((Object.keys(TAILLES) as Forme[]).map((f) => [f, galbe(f)])) as unknown as Record<Forme, THREE.BufferGeometry>;
  const matieres = new Map<Modele["peindre"], THREE.Material>();
  const gemmes = new THREE.MeshPhysicalMaterial({ color: "#ffffff", metalness: 0.15, roughness: 0.05, emissive: "#9fb4c8", emissiveIntensity: 0.35, flatShading: true });
  const taillee = new THREE.IcosahedronGeometry(0.055, 0);
  const petale = new THREE.SphereGeometry(0.13, 16, 10).scale(0.8, 1, 0.3).translate(0, 0.14, 0);
  const boucle = new THREE.SphereGeometry(0.13, 16, 10).scale(1, 0.7, 0.4).translate(0.14, 0, 0);
  const laques = new Map<string, THREE.Material>();
  const laque = (couleur: string) => {
    if (!laques.has(couleur)) laques.set(couleur, new THREE.MeshPhysicalMaterial({ color: couleur, roughness: 0.3, clearcoat: 1, envMapIntensity: 0.6 }));
    return laques.get(couleur)!;
  };

  return (modele: string, doigt: number) => {
    const m = (MODELES[modele] ?? MODELES.simple)[doigt];
    if (!matieres.has(m.peindre)) {
      const toile = document.createElement("canvas");
      toile.width = L;
      toile.height = H;
      m.peindre(toile.getContext("2d")!);
      const map = new THREE.CanvasTexture(toile);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      matieres.set(m.peindre, new THREE.MeshPhysicalMaterial({ map, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.55, side: THREE.DoubleSide }));
    }
    const ongle = new THREE.Group();
    ongle.add(new THREE.Mesh(formes[m.forme], matieres.get(m.peindre)!));
    const [w, l] = TAILLES[m.forme];
    for (const d of m.decors ?? []) {
      const o = new THREE.Group();
      if (d.type === "gemme") o.add(new THREE.Mesh(taillee, gemmes));
      if (d.type === "fleur") {
        for (let i = 0; i < 5; i++) {
          const f = new THREE.Mesh(petale, laque(d.couleur!));
          f.rotation.set(0.35, 0, (i * Math.PI * 2) / 5, "ZXY");
          o.add(f);
        }
        const coeur = new THREE.Mesh(taillee, gemmes);
        coeur.position.z = 0.06;
        o.add(coeur);
      }
      if (d.type === "noeud") {
        for (const a of [0.35, -0.35, Math.PI + 0.35, Math.PI - 0.35]) {
          const b = new THREE.Mesh(boucle, laque("#fff2f4"));
          b.rotation.z = a;
          o.add(b);
        }
        const coeur = new THREE.Mesh(taillee, gemmes);
        coeur.position.z = 0.07;
        o.add(coeur);
      }
      const y = (0.5 - d.y) * l;
      const x = (d.x ?? 0) * 2 * w;
      o.position.set(x, y, 0.1 + profil(m.forme, d.y) * w * 0.72 - (y * y) / (2 * RAYON));
      o.scale.setScalar(d.taille);
      ongle.add(o);
    }
    return ongle;
  };
}
