/**
 * Ce qui dessine la vue 3D. La carte graphique (WebGL) si le navigateur la
 * donne, d'abord avec les réglages complets, puis au plus simple. S'il la refuse
 * (Firefox ou Edge sans accélération, bureau à distance, règle de l'entreprise),
 * le processeur calcule l'image : mêmes formes, mêmes couleurs, sans ombres ni
 * reflets. La 3D s'affiche donc dans tous les navigateurs.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type Moteur = {
  domElement: HTMLCanvasElement;
  /** Vrai si l'image est calculée sans la carte graphique. */
  secours: boolean;
  anisotropie: number;
  /** Lumière d'ambiance de la scène. */
  eclairer: (scene: THREE.Scene) => void;
  exposition: (v: number) => void;
  /** La scène a changé : les ombres sont à refaire. */
  ombres: () => void;
  taille: (l: number, h: number) => void;
  /** `net` : tout de suite à la meilleure qualité (capture d'image). */
  rendre: (scene: THREE.Scene, cam: THREE.PerspectiveCamera, net?: boolean) => void;
  boucle: (f: (() => void) | null) => void;
  jeter: () => void;
};

export function creerMoteur(sansCarte = false): Moteur {
  if (!sansCarte) {
    for (const antialias of [true, false]) {
      try { const m = parCarteGraphique(antialias); if (m) return m; } catch (err) { console.warn("3D : carte graphique refusée", err); }
    }
  }
  return parProcesseur();
}

function parCarteGraphique(antialias: boolean): Moteur | null {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, depth: true, stencil: false, antialias, premultipliedAlpha: true, powerPreference: antialias ? "default" : "low-power" });
  if (!context || context.isContextLost()) return null;
  const rnd = new THREE.WebGLRenderer({ canvas, context, antialias });
  rnd.setPixelRatio(antialias ? Math.min(devicePixelRatio, 2) : 1);
  rnd.outputColorSpace = THREE.SRGBColorSpace;
  rnd.toneMapping = THREE.NeutralToneMapping;   // garde les couleurs des câbles et du matériel
  rnd.shadowMap.enabled = true;
  rnd.shadowMap.type = THREE.PCFSoftShadowMap;
  rnd.shadowMap.autoUpdate = false;             // les ombres ne sont refaites que si la scène change
  return {
    domElement: canvas, secours: false, anisotropie: rnd.capabilities.getMaxAnisotropy(),
    eclairer(scene) {
      const pmrem = new THREE.PMREMGenerator(rnd);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    },
    exposition: (v) => { rnd.toneMappingExposure = v; },
    ombres: () => { rnd.shadowMap.needsUpdate = true; },
    taille: (l, h) => rnd.setSize(l, h),
    rendre: (scene, cam) => rnd.render(scene, cam),
    boucle: (f) => { void rnd.setAnimationLoop(f); },
    jeter: () => rnd.dispose(),
  };
}

/* ---------- sans carte graphique ---------- */

type Forme = { pos: Float32Array; nor: Float32Array | null; uv: Float32Array | null; idx: ArrayLike<number>; groupes: { start: number; count: number; m: number }[] };
type Image2D = { l: number; h: number; px: Uint32Array }[];   // du dessin complet au plus réduit
type Matiere = { r: number; v: number; b: number; er: number; ev: number; eb: number; opacite: number; deuxFaces: boolean; tex: THREE.Texture | null; image: Image2D | null };

const srgb = (x: number) => Math.min(1, Math.max(0, x)) ** (1 / 2.2) * 255;

/** Certains réglages anti-pistage (Firefox) faussent la relecture d'une image : on s'en passe alors. */
let relectureOk: boolean | null = null;
function relectureFiable(): boolean {
  if (relectureOk === null) {
    const c = document.createElement("canvas"); c.width = c.height = 4;
    const g = c.getContext("2d")!; g.fillStyle = "#12a456"; g.fillRect(0, 0, 4, 4);
    try { const d = g.getImageData(0, 0, 4, 4).data; relectureOk = [0, 20, 60].every((i) => Math.abs(d[i] - 0x12) < 3 && Math.abs(d[i + 1] - 0xa4) < 3 && Math.abs(d[i + 2] - 0x56) < 3); } catch { relectureOk = false; }
  }
  return relectureOk;
}

function parProcesseur(): Moteur {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!;
  let L = 1, H = 1, echelle = 1, expo = 1, anim = 0, reprise = 0, dureeNette = 0;
  let l = 0, h = 0, image = new ImageData(1, 1), px = new Uint32Array(1), prof = new Float32Array(1);
  const formes = new WeakMap<THREE.BufferGeometry, Forme>(), images = new WeakMap<THREE.Texture, { version: number; image: Image2D | null }>();
  // Sommets de la forme en cours : position à l'écran, 1/profondeur, lumière reçue, position dans l'image plaquée.
  let place = 0, X = new Float32Array(0), Y = X, W = X, S = X, TU = X, TV = X;

  function dimension(e: number) {
    const nl = Math.max(1, Math.round(L * e)), nh = Math.max(1, Math.round(H * e));
    if (nl === l && nh === h) return;
    l = nl; h = nh; canvas.width = l; canvas.height = h;
    image = new ImageData(l, h); px = new Uint32Array(image.data.buffer); prof = new Float32Array(l * h);
  }

  const tableau = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined, n: number): Float32Array | null => {
    if (!a) return null;
    if (a instanceof THREE.BufferAttribute && a.array instanceof Float32Array) return a.array;
    const t = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) t[i * n + k] = a.getComponent(i, k);
    return t;
  };
  function formeDe(geo: THREE.BufferGeometry): Forme {
    let f = formes.get(geo);
    if (!f) {
      const pos = tableau(geo.attributes.position, 3)!, idx = geo.index?.array ?? Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
      f = { pos, nor: tableau(geo.attributes.normal, 3), uv: tableau(geo.attributes.uv, 2), idx,
        groupes: geo.groups.length ? geo.groups.map((x) => ({ start: x.start, count: Math.min(x.count, idx.length - x.start), m: x.materialIndex ?? 0 })) : [{ start: 0, count: idx.length, m: 0 }] };
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      formes.set(geo, f);
    }
    return f;
  }

  /** L'image plaquée sur une face, et ses réductions : vue de loin, une façade reste lisible au lieu de scintiller. */
  function imageDe(t: THREE.Texture): Image2D | null {
    const c = images.get(t);
    if (c && c.version === t.version) return c.image;
    let im: Image2D | null = null;
    const src = t.image as HTMLCanvasElement | null;
    if (src?.width && relectureFiable()) {
      try {
        let n = { l: src.width, h: src.height, px: new Uint32Array(src.getContext("2d")!.getImageData(0, 0, src.width, src.height).data.buffer) };
        im = [n];
        while (n.l > 8 && n.h > 8) {
          const p = n, nl = p.l >> 1, nh = p.h >> 1, q = new Uint32Array(nl * nh);
          for (let y = 0; y < nh; y++) for (let x = 0; x < nl; x++) {
            const i = 2 * y * p.l + 2 * x, a = p.px[i], b = p.px[i + 1], d = p.px[i + p.l], e = p.px[i + p.l + 1];
            const m = (k: number) => ((a >>> k & 255) + (b >>> k & 255) + (d >>> k & 255) + (e >>> k & 255)) >> 2;
            q[y * nl + x] = (m(0) | m(8) << 8 | m(16) << 16 | m(24) << 24) >>> 0;
          }
          im.push(n = { l: nl, h: nh, px: q });
        }
      } catch { im = null; }
    }
    images.set(t, { version: t.version, image: im });
    return im;
  }

  function matiereDe(brute: THREE.Material): Matiere {
    const m = brute as THREE.MeshStandardMaterial, c = m.color, e = m.emissive, k = Math.min(1, m.emissiveIntensity ?? 0);
    const tex = m.map ?? null, im = tex ? imageDe(tex) : null;
    // Une façade illisible reste sombre, pas blanche.
    const sombre = tex && !im && c.r + c.g + c.b > 2.9;
    return { r: sombre ? 38 : srgb(c.r), v: sombre ? 46 : srgb(c.g), b: sombre ? 56 : srgb(c.b), er: e ? srgb(e.r * k) : 0, ev: e ? srgb(e.g * k) : 0, eb: e ? srgb(e.b * k) : 0,
      opacite: m.transparent ? m.opacity : 1, deuxFaces: m.side === THREE.DoubleSide, tex, image: im };
  }

  /** Un triangle déjà à l'écran. (ux, vx : position dans l'image plaquée, divisée par la profondeur.) */
  function triangle(x0: number, y0: number, w0: number, s0: number, u0: number, v0: number, x1: number, y1: number, w1: number, s1: number, u1: number, v1: number,
    x2: number, y2: number, w2: number, s2: number, u2: number, v2: number, m: Matiere, aire: number) {
    const haut = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)), bas = Math.min(h - 1, Math.floor(Math.max(y0, y1, y2) - 0.5));
    if (haut > bas || Math.max(x0, x1, x2) < 0 || Math.min(x0, x1, x2) > l) return;
    const inv = 1 / aire;
    // Chaque grandeur varie régulièrement à l'écran : sa valeur au coin, puis son pas en x et en y.
    const ax = (y1 - y2) * inv, ay = (x2 - x1) * inv, bx = (y2 - y0) * inv, by = (x0 - x2) * inv;
    const pente = (a: number, b: number, c: number): [number, number, number] => { const dx = (a - c) * ax + (b - c) * bx, dy = (a - c) * ay + (b - c) * by; return [c - dx * x2 - dy * y2, dx, dy]; };
    const [wo, wx, wy] = pente(w0, w1, w2), [so, sx, sy] = pente(s0, s1, s2);
    const { r, v, b, er, ev, eb, opacite: op } = m, plein = op >= 1;
    let im: Image2D[number] | null = null, uo = 0, ux = 0, uy = 0, vo = 0, vx = 0, vy = 0;
    if (m.image) {
      [uo, ux, uy] = pente(u0, u1, u2); [vo, vx, vy] = pente(v0, v1, v2);
      const t = m.image, du = Math.abs((u1 / w1 - u0 / w0) * (v2 / w2 - v0 / w0) - (u2 / w2 - u0 / w0) * (v1 / w1 - v0 / w0)) * t[0].l * t[0].h;
      im = t[Math.min(t.length - 1, Math.max(0, Math.round(Math.log2(Math.max(1, du / Math.abs(aire))) / 2)))];
    }
    for (let y = haut; y <= bas; y++) {
      const yc = y + 0.5;
      let g0 = 0, d0 = l - 1;
      for (let k = 0; k < 3; k++) {
        const xa = k === 0 ? x0 : k === 1 ? x1 : x2, ya = k === 0 ? y0 : k === 1 ? y1 : y2, xb = k === 0 ? x1 : k === 1 ? x2 : x0, yb = k === 0 ? y1 : k === 1 ? y2 : y0;
        const a = (ya - yb) * inv, c = ((xb - xa) * (yc - ya) + (yb - ya) * xa) * inv;   // a·x + c ≥ 0 du bon côté du bord
        if (a > 0) g0 = Math.max(g0, Math.ceil(-c / a - 0.5)); else if (a < 0) d0 = Math.min(d0, Math.floor(-c / a - 0.5)); else if (c < 0) d0 = -1;
      }
      if (g0 > d0) continue;
      const xc = g0 + 0.5;
      let i = y * l + g0, w = wo + wx * xc + wy * yc, s = so + sx * xc + sy * yc, u = uo + ux * xc + uy * yc, t = vo + vx * xc + vy * yc;
      for (let x = g0; x <= d0; x++, i++, w += wx, s += sx, u += ux, t += vx) {
        if (w <= prof[i]) continue;
        let R = r, V = v, B = b;
        if (im) {
          let tu = u / w, tv = t / w; tu -= Math.floor(tu); tv -= Math.floor(tv);
          const p = im.px[Math.min(im.h - 1, ((1 - tv) * im.h) | 0) * im.l + Math.min(im.l - 1, (tu * im.l) | 0)];
          R = R * (p & 255) / 255; V = V * (p >>> 8 & 255) / 255; B = B * (p >>> 16 & 255) / 255;
        }
        R = R * s + er; V = V * s + ev; B = B * s + eb;
        if (R > 255) R = 255; if (V > 255) V = 255; if (B > 255) B = 255;
        if (plein) { prof[i] = w; } else {
          const f = px[i]; R = R * op + (f & 255) * (1 - op); V = V * op + (f >>> 8 & 255) * (1 - op); B = B * op + (f >>> 16 & 255) * (1 - op);
        }
        px[i] = 0xff000000 | B << 16 | V << 8 | R;
      }
    }
  }

  const mvp = new THREE.Matrix4(), mn = new THREE.Matrix3(), vp = new THREE.Matrix4(), champ = new THREE.Frustum(), boule = new THREE.Sphere(), soleil = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
  let ambiance = 0.5, force = 0.7, pres = 0.1;

  /** Les faces d'un objet qui ont cette matière (`rang` : -1 si l'objet n'en a qu'une). */
  function dessiner(geo: THREE.BufferGeometry, m: Matiere, rang: number, monde: THREE.Matrix4) {
    const f = formeDe(geo), n = f.pos.length / 3;
    if (n > place) { place = n * 2; [X, Y, W, S, TU, TV] = Array.from({ length: 6 }, () => new Float32Array(place)); }
    const e = mvp.multiplyMatrices(vp, monde).elements, k = mn.getNormalMatrix(monde).elements, det = monde.determinant(), im = m.image && f.uv, t = m.tex;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const x = f.pos[j], y = f.pos[j + 1], z = f.pos[j + 2], w = e[3] * x + e[7] * y + e[11] * z + e[15];
      X[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; Y[i] = e[1] * x + e[5] * y + e[9] * z + e[13]; W[i] = w;
      let s = ambiance;
      if (f.nor) {
        const a = f.nor[j], b = f.nor[j + 1], c = f.nor[j + 2], nx = k[0] * a + k[3] * b + k[6] * c, ny = k[1] * a + k[4] * b + k[7] * c, nz = k[2] * a + k[5] * b + k[8] * c, d = 1 / (Math.hypot(nx, ny, nz) || 1);
        s = ambiance * (0.86 + 0.14 * ny * d) + force * Math.max(0, (nx * soleil.x + ny * soleil.y + nz * soleil.z) * d);
      }
      S[i] = Math.sqrt(s * expo);   // proche de la courbe de l'écran, et bien plus rapide
      if (im) { TU[i] = f.uv![2 * i] * t!.repeat.x + t!.offset.x; TV[i] = f.uv![2 * i + 1] * t!.repeat.y + t!.offset.y; }
    }
    const lx = l / 2, ly = h / 2;
    const pose = (ax: number, ay: number, aw: number, as: number, au: number, av: number, bx: number, by: number, bw: number, bs: number, bu: number, bv: number, cx: number, cy: number, cw: number, cs: number, cu: number, cv: number) => {
      const ia = 1 / aw, ib = 1 / bw, ic = 1 / cw, x0 = (ax * ia + 1) * lx, y0 = (1 - ay * ia) * ly, x1 = (bx * ib + 1) * lx, y1 = (1 - by * ib) * ly, x2 = (cx * ic + 1) * lx, y2 = (1 - cy * ic) * ly;
      const aire = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      // L'axe vertical de l'écran descend : une face vue de face tourne dans l'autre sens.
      if (aire === 0 || (!m.deuxFaces && aire > 0 === det > 0)) return;
      triangle(x0, y0, ia, as, au * ia, av * ia, x1, y1, ib, bs, bu * ib, bv * ib, x2, y2, ic, cs, cu * ic, cv * ic, m, aire);
    };
    for (const gr of f.groupes) {
      if (rang >= 0 && gr.m !== rang) continue;
      for (let i = gr.start; i < gr.start + gr.count; i += 3) {
        const a = f.idx[i], b = f.idx[i + 1], c = f.idx[i + 2], dedans = (W[a] > pres ? 1 : 0) + (W[b] > pres ? 1 : 0) + (W[c] > pres ? 1 : 0);
        if (dedans === 3) { pose(X[a], Y[a], W[a], S[a], TU[a], TV[a], X[b], Y[b], W[b], S[b], TU[b], TV[b], X[c], Y[c], W[c], S[c], TU[c], TV[c]); continue; }
        if (!dedans) continue;
        // En partie derrière l'œil : on ne garde que le morceau devant.
        const bout: number[][] = [], tri = [a, b, c];
        for (let z = 0; z < 3; z++) {
          const o = tri[z], r = tri[(z + 1) % 3];
          if (W[o] > pres) bout.push([X[o], Y[o], W[o], S[o], TU[o], TV[o]]);
          if (W[o] > pres !== W[r] > pres) { const d = (pres * 1.001 - W[o]) / (W[r] - W[o]); bout.push([X, Y, W, S, TU, TV].map((v) => v[o] + (v[r] - v[o]) * d)); }
        }
        for (let z = 1; z + 1 < bout.length; z++) pose(...([...bout[0], ...bout[z], ...bout[z + 1]] as Parameters<typeof pose>));
      }
    }
  }

  /** Les cadres de sélection : des traits de deux points, cachés par ce qui est devant. */
  function traits(o: THREE.LineSegments) {
    const f = formeDe(o.geometry), c = (o.material as THREE.LineBasicMaterial).color, coul = (0xff000000 | srgb(c.b) << 16 | srgb(c.g) << 8 | srgb(c.r)) >>> 0, ep = Math.max(1, Math.round(1.6 * echelle));
    mvp.multiplyMatrices(vp, o.matrixWorld);
    const e = mvp.elements, bout = (i: number) => { const x = f.pos[3 * i], y = f.pos[3 * i + 1], z = f.pos[3 * i + 2]; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[3] * x + e[7] * y + e[11] * z + e[15]]; };
    for (let i = 0; i < f.idx.length; i += 2) {
      let a = bout(f.idx[i]), b = bout(f.idx[i + 1]);
      if (a[2] <= pres && b[2] <= pres) continue;
      const couper = (u: number[], v: number[]) => { const d = (pres * 1.001 - u[2]) / (v[2] - u[2]); return u.map((x, k) => x + (v[k] - x) * d); };
      if (a[2] <= pres) a = couper(a, b); else if (b[2] <= pres) b = couper(b, a);
      const x0 = (a[0] / a[2] + 1) * l / 2, y0 = (1 - a[1] / a[2]) * h / 2, x1 = (b[0] / b[2] + 1) * l / 2, y1 = (1 - b[1] / b[2]) * h / 2, n = Math.min(6000, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)));
      for (let k = 0; k <= n; k++) {
        const t = k / n, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t), w = (1 / a[2] + (1 / b[2] - 1 / a[2]) * t) * 1.002;
        for (let dy = 0; dy < ep; dy++) for (let dx = 0; dx < ep; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < l && yy < h && w > prof[yy * l + xx]) px[yy * l + xx] = coul; }
      }
    }
  }

  function image3D(scene: THREE.Scene, cam: THREE.PerspectiveCamera, e: number, petit: number) {
    echelle = e; dimension(e);
    scene.updateMatrixWorld(); cam.updateMatrixWorld();
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); champ.setFromProjectionMatrix(vp); pres = cam.near;
    const fond = scene.background as THREE.Color;
    px.fill((0xff000000 | srgb(fond.b) << 16 | srgb(fond.g) << 8 | srgb(fond.r)) >>> 0); prof.fill(0);
    ambiance = scene.environmentIntensity * 1.15;
    const foyer = h / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))), oeil = cam.getWorldPosition(new THREE.Vector3());
    const voiles: { d: number; faire: () => void }[] = [], lignes: THREE.LineSegments[] = [], matieres = new Map<THREE.Material, Matiere>();
    const un = (o: THREE.Mesh, monde: THREE.Matrix4) => {
      formeDe(o.geometry);
      boule.copy(o.geometry.boundingSphere!).applyMatrix4(monde);
      const d = boule.center.distanceTo(oeil);
      if (!champ.intersectsSphere(boule) || (d > boule.radius && boule.radius * foyer / d < petit * e)) return;
      const plusieurs = Array.isArray(o.material);
      ((plusieurs ? o.material : [o.material]) as THREE.Material[]).forEach((brute, k) => {
        const rang = plusieurs ? k : -1;
        if (!brute.visible) return;
        let m = matieres.get(brute);
        if (!m) matieres.set(brute, m = matiereDe(brute));
        if (m.opacite < 1) { const fixe = monde.clone(), mat = m; voiles.push({ d, faire: () => dessiner(o.geometry, mat, rang, fixe) }); } else dessiner(o.geometry, m, rang, monde);
      });
    };
    const lot = new THREE.Matrix4();
    scene.traverseVisible((o) => {
      if (o instanceof THREE.DirectionalLight) { soleil.copy(p.setFromMatrixPosition(o.matrixWorld)).sub(q.setFromMatrixPosition(o.target.matrixWorld)).normalize(); force = o.intensity * 0.2; return; }
      if (!o.layers.test(cam.layers)) return;
      if (o instanceof THREE.InstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, lot); un(o, lot.premultiply(o.matrixWorld)); }
      else if (o instanceof THREE.Mesh) un(o, o.matrixWorld);
      else if (o instanceof THREE.LineSegments) lignes.push(o);
    });
    voiles.sort((a, b) => b.d - a.d).forEach((v) => v.faire());
    lignes.forEach(traits);
    g.putImageData(image, 0, 0);
  }

  let vite = 1;   // finesse de l'image pendant un mouvement : baisse si le PC peine
  const net = (scene: THREE.Scene, cam: THREE.PerspectiveCamera) => {
    // Deux fois plus fin que l'écran, pour des bords lisses, tant que le PC le calcule en moins d'une seconde.
    const t0 = performance.now(), e = dureeNette < 900 ? 2 : 1;
    image3D(scene, cam, e, 0.35);
    dureeNette = (performance.now() - t0) * (e === 1 ? 3 : 1);
  };
  return {
    domElement: canvas, secours: true, anisotropie: 1,
    eclairer: () => undefined,
    exposition: (v) => { expo = v; },
    ombres: () => undefined,
    taille(a, b) { L = a; H = b; canvas.style.width = `${a}px`; canvas.style.height = `${b}px`; },
    rendre(scene, cam, tout = false) {
      clearTimeout(reprise);
      if (tout) return net(scene, cam);
      const t0 = performance.now();
      image3D(scene, cam, vite, 1.2);
      const d = performance.now() - t0;
      if (d > 60) vite = Math.max(0.35, vite * 0.8); else if (d < 20) vite = Math.min(1, vite * 1.1);
      reprise = window.setTimeout(() => net(scene, cam), 160);   // la vue ne bouge plus : l'image nette
    },
    boucle(f) { cancelAnimationFrame(anim); if (!f) return; const tour = () => { anim = requestAnimationFrame(tour); f(); }; anim = requestAnimationFrame(tour); },
    jeter() { cancelAnimationFrame(anim); clearTimeout(reprise); },
  };
}
