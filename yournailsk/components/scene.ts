import * as THREE from "three";
import { RAYON, atelierOngles } from "@/components/faux-ongles";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const couleurs = ["#ff5f9e", "#ffffff", "#f7a8c4"];
const FOV = 32;
const POLICE = '"Bodoni Moda Variable", "Bodoni 72", Didot, serif';

/** Angle du levier tiré à fond. */
const BAS = 1.9;

const doux = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const rebond = (t: number) => 1 + 1.9 * (t - 1) ** 3 + 0.9 * (t - 1) ** 2;

/** Studio photo rose : ce que reflètent la laque et le chrome. */
function studio() {
  const s = new THREE.Scene();
  s.background = new THREE.Color("#8e5a6c");
  const neon = (w: number, h: number, x: number, y: number, z: number, force: number, teinte: string) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(teinte).multiplyScalar(force), side: THREE.DoubleSide }));
    o.position.set(x, y, z);
    o.lookAt(0, 0, 0);
    s.add(o);
  };
  neon(1.6, 12, -7, 1, 5, 6, "#ffffff");
  neon(1, 12, 8, 1, 4, 5, "#ffeaf1");
  neon(10, 1.2, 0, 8, 3, 6, "#ffffff");
  neon(9, 0.5, 0, -6, 6, 1, "#c0406f");
  neon(3, 3, 0, 2, 11, 0.9, "#fff2f6");
  return s;
}

function toile(w: number, h: number, dessiner: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  dessiner(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** La machine à sous. `immobile` coupe les longues animations. */
export async function creerScene(canvas: HTMLCanvasElement, modeles: string[], immobile: boolean) {
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  rendu.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  rendu.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(rendu);
  scene.environment = pmrem.fromScene(studio(), 0.02).texture;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 260);

  await document.fonts.load(`italic 500 100px ${POLICE}`);
  // Huit ongles tiennent sur un rouleau ; les autres modèles prennent place côté caché à chaque tirage.
  const CRANS = 8;
  const pas = (Math.PI * 2) / CRANS;

  /* ---------- Machine ---------- */
  // Un tambour bombé à cinq rouleaux, un par doigt.
  const machine = new THREE.Group();
  scene.add(machine);
  const laque = new THREE.MeshPhysicalMaterial({ color: "#e57f96", roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04 });
  const chrome = new THREE.MeshPhysicalMaterial({ color: "#f4eaee", metalness: 1, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 });
  const satin = new THREE.MeshStandardMaterial({ color: "#fbd3e0", roughness: 0.6, envMapIntensity: 0.6 });
  const nacre = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.15, clearcoat: 1 });
  const pelage = await new THREE.TextureLoader().loadAsync("/leopard.webp");
  pelage.colorSpace = THREE.SRGBColorSpace;
  pelage.wrapS = pelage.wrapT = THREE.RepeatWrapping;
  pelage.anisotropy = 8;
  const leopard = (x: number, y: number) => {
    const map = pelage.clone();
    map.repeat.set(x, y);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.85, envMapIntensity: 0.8 });
  };
  const poser = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = machine) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const pave = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, r = 0.12) =>
    poser(new RoundedBoxGeometry(w, h, d, 6, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z);

  const PAS_X = 1.16;
  const DEMI = PAS_X * 2.5;
  const OUVERTURE = 0.98;
  /** Montant courbe du cadre, qui suit l'arrondi du tambour. */
  const montant = (epaisseur: number, de: number, a: number, matiere: THREE.Material, x: number) => {
    const s = new THREE.Shape();
    s.absarc(0, 0, a, -OUVERTURE, OUVERTURE, false);
    s.absarc(0, 0, de, OUVERTURE, -OUVERTURE, true);
    const g = new THREE.ExtrudeGeometry(s, { depth: epaisseur, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 6, curveSegments: 60 });
    g.translate(0, 0, -epaisseur / 2);
    g.rotateY(-Math.PI / 2);
    poser(g, matiere, x, 0, 0);
  };
  for (let i = 0; i <= 5; i++) {
    const x = (i - 2.5) * PAS_X;
    const bord = i === 0 || i === 5;
    montant(bord ? 0.16 : 0.05, RAYON + 0.12, RAYON + (bord ? 0.5 : 0.4), chrome, x + (bord ? Math.sign(x) * 0.06 : 0));
    montant(bord ? 0.3 : 0.17, RAYON - 0.1, RAYON + 0.14, laque, x);
  }
  // Traverses du haut et du bas
  for (const s of [1, -1]) {
    const t = pave(DEMI * 2 + 0.5, 0.34, 0.46, 0, Math.sin(OUVERTURE) * (RAYON + 0.31) * s, Math.cos(OUVERTURE) * (RAYON + 0.31), chrome, 0.16);
    t.rotation.x = -OUVERTURE * s;
  }
  // Dos du tambour et flancs
  const angle = Math.PI * 2 - OUVERTURE * 2;
  // Axe du cylindre couché : l'ouverture fait face à la caméra
  poser(new THREE.CylinderGeometry(RAYON + 0.3, RAYON + 0.3, DEMI * 2 + 0.2, 72, 1, true, OUVERTURE, angle).rotateZ(Math.PI / 2), leopard(3, 1.6), 0, 0, 0);
  for (const s of [1, -1]) {
    poser(new THREE.CylinderGeometry(RAYON + 0.28, RAYON + 0.28, 0.1, 72).rotateZ(Math.PI / 2), laque, s * (DEMI + 0.12), 0, 0);
    poser(new THREE.CylinderGeometry(0.85, 0.95, 0.3, 56).rotateZ((-s * Math.PI) / 2), chrome, s * (DEMI + 0.3), 0, 0.5);
  }
  // Bouchon de vernis sur le dessus
  poser(new THREE.CylinderGeometry(0.36, 0.4, 0.22, 40), chrome, 0, 2.25, 0.9);
  poser(new THREE.CylinderGeometry(0.3, 0.3, 0.34, 40), nacre, 0, 2.5, 0.9);
  poser(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 40), chrome, 0, 2.78, 0.9);

  // Socle et écran qui annonce la pose
  pave(DEMI * 2 + 0.1, 1.3, 2.6, 0, -2.85, 0.1, leopard(1.8, 0.4), 0.16);
  pave(DEMI * 2 + 0.5, 0.2, 3, 0, -3.55, 0.1, chrome, 0.09);
  const ecran = document.createElement("canvas");
  ecran.width = 1400;
  ecran.height = 256;
  const image = new THREE.CanvasTexture(ecran);
  image.colorSpace = THREE.SRGBColorSpace;
  image.anisotropy = 8;
  function ecrire(texte: string) {
    const c = ecran.getContext("2d")!;
    c.fillStyle = "#951745";
    c.fillRect(0, 0, 1400, 256);
    let taille = 170;
    do c.font = `italic 500 ${(taille -= 6)}px ${POLICE}`;
    while (c.measureText(texte).width > 1280 && taille > 40);
    const d = c.createLinearGradient(150, 0, 1250, 0);
    ["#ffd3e1", "#ffffff", "#ffe3ec", "#ffffff", "#ffd3e1"].forEach((x, i) => d.addColorStop(i / 4, x));
    c.fillStyle = d;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(texte, 700, 134);
    image.needsUpdate = true;
  }
  ecrire("Tirez le levier");
  poser(new THREE.PlaneGeometry(4.9, 0.896), new THREE.MeshBasicMaterial({ map: image, toneMapped: false }), 0, -2.88, 1.42);

  // Ampoules autour de l'écran : trois groupes qui s'allument l'un après l'autre
  const halo = toile(64, 64, (c) => {
    const d = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, "rgba(255,255,255,1)");
    d.addColorStop(0.25, "rgba(255,200,222,.5)");
    d.addColorStop(1, "rgba(255,160,195,0)");
    c.fillStyle = d;
    c.fillRect(0, 0, 64, 64);
  });
  const places: number[][] = [[], [], []];
  let k = 0;
  for (const y of [-2.34, -3.36]) for (let i = 0; i < 21; i++) places[k++ % 3].push(-2.7 + i * 0.27, y, 1.42);
  const boule = new THREE.SphereGeometry(0.045, 12, 8);
  const ampoules = places.map((p) => {
    const verre = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false });
    for (let i = 0; i < p.length; i += 3) poser(boule, verre, p[i], p[i + 1], p[i + 2]);
    const lueur = new THREE.PointsMaterial({ map: halo, size: 0.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    machine.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p.map((v, i) => (i % 3 === 2 ? v + 0.08 : v)), 3)), lueur));
    return { verre, lueur };
  });

  // Rouleaux : chacun porte le même doigt de toutes les poses, dans un ordre différent
  const fabriquer = atelierOngles();
  const cylindre = new THREE.CylinderGeometry(RAYON, RAYON, PAS_X, 72, 1, true).rotateZ(Math.PI / 2);
  const rouleaux = [0, 1, 2, 3, 4].map((doigt) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(cylindre, satin));
    const ordre = modeles.map((_, i) => i).sort(() => Math.random() - 0.5);
    const crans = Array.from({ length: CRANS }, (_, i) => {
      const axe = new THREE.Group();
      axe.rotation.x = -i * pas;
      g.add(axe);
      return axe;
    });
    const garnir = (cran: number, modele: number) => {
      const ongle = fabriquer(modeles[modele], doigt);
      ongle.position.z = RAYON;
      crans[cran].clear();
      crans[cran].add(ongle);
    };
    crans.forEach((_, i) => garnir(i, ordre[i]));
    g.position.x = (doigt - 2) * PAS_X;
    machine.add(g);
    return { g, garnir, devant: 0 };
  });

  // Levier
  const levier = new THREE.Group();
  levier.position.set(DEMI + 0.72, 0, 0.5);
  machine.add(levier);
  poser(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 32).rotateZ(Math.PI / 2), chrome, DEMI + 0.6, 0, 0.5);
  poser(new THREE.CylinderGeometry(0.065, 0.1, 2, 24), chrome, 0, 1, 0, levier);
  poser(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 24), chrome, 0, 1.85, 0, levier);
  poser(new THREE.SphereGeometry(0.34, 40, 28), nacre, 0, 2.15, 0, levier);

  // Pluie de confettis
  const NB_OR = 130;
  const pluie = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.11), new THREE.MeshPhysicalMaterial({ metalness: 0.35, roughness: 0.25, clearcoat: 1 }), NB_OR);
  pluie.visible = false;
  pluie.frustumCulled = false;
  for (let i = 0; i < NB_OR; i++) pluie.setColorAt(i, new THREE.Color(couleurs[i % 3]));
  scene.add(pluie);
  const eclats = Array.from({ length: NB_OR }, () => ({ vx: 0, vy: 0, vz: 0, r: 0 }));
  const repere = new THREE.Object3D();
  function pleuvoir() {
    eclats.forEach((e) => Object.assign(e, { vx: (Math.random() - 0.5) * 9, vy: 3 + Math.random() * 8, vz: 1 + Math.random() * 4, r: Math.random() * 9 }));
    pluie.visible = !immobile;
    return animer(2400, (p) => {
      const s = p * 2.4;
      eclats.forEach((e, i) => {
        repere.position.set(e.vx * s, e.vy * s - 5.5 * s * s, 2.6 + e.vz * s * 0.6);
        repere.rotation.set(e.r + s * 5, e.r * 2 + s * 7, 0);
        repere.scale.set(1, 1.35, 1);
        repere.updateMatrix();
        pluie.setMatrixAt(i, repere.matrix);
      });
      pluie.instanceMatrix.needsUpdate = true;
    }, (t) => t).then(() => void (pluie.visible = false));
  }

  const spot = new THREE.PointLight("#fff2f6", 70);
  spot.position.set(-3, 5, 8);
  scene.add(spot);

  /* ---------- Mouvement ---------- */
  let fete = false;
  /** La machine se tourne un peu vers le doigt ou la souris. */
  let visee = 0;
  let regard = 0;
  const cours = new Set<(t: number) => void>();
  function animer(duree: number, f: (t: number) => void, courbe = doux) {
    return new Promise<void>((fini) => {
      let debut: number | undefined;
      const pasTemps = (t: number) => {
        debut ??= t;
        const p = Math.min(1, (t - debut) / (immobile ? 1 : duree));
        f(courbe(p));
        if (p === 1) {
          cours.delete(pasTemps);
          fini();
        }
      };
      cours.add(pasTemps);
    });
  }
  function cadrer() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    rendu.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const t = Math.tan((FOV / 2) * (Math.PI / 180));
    camera.position.set(0.25, 0.5, Math.max(3.85 / (t * camera.aspect), 3.7 / t) + 1.5);
    camera.lookAt(0.25, -0.35, 0);
    camera.updateMatrixWorld();
    // Place la zone où attraper le levier
    const v = new THREE.Vector3(DEMI + 0.72, 2.15, 0.5).project(camera);
    canvas.parentElement!.style.setProperty("--lx", `${((v.x + 1) / 2) * w}px`);
    canvas.parentElement!.style.setProperty("--ly", `${((1 - v.y) / 2) * h}px`);
  }
  cadrer();
  const taille = new ResizeObserver(cadrer);
  taille.observe(canvas);

  const dessiner = (t: number) => {
    cours.forEach((f) => f(t));
    regard += (visee - regard) * 0.06;
    machine.rotation.y = regard * 0.16 + (immobile ? 0 : Math.sin(t / 1700) * 0.05);
    ampoules.forEach(({ verre, lueur }, i) => {
      const allume = fete ? Math.floor(t / 110) % 2 === i % 2 : Math.floor(t / 240) % 3 === i;
      verre.color.set(allume ? "#ffffff" : "#a23a55");
      lueur.opacity = allume ? 1 : 0.12;
    });
    rendu.render(scene, camera);
  };

  return {
    /** Ne dessine que lorsque la machine est à l'écran. */
    animer: (oui: boolean) => rendu.setAnimationLoop(oui ? dessiner : null),
    viser: (x: number) => void (visee = x),
    /** Position du levier, de 0 (en haut) à 1 (en bas). */
    pencher: (p: number) => void (levier.rotation.x = p * BAS),
    relacher: () => {
      const de = levier.rotation.x;
      return animer(400, (p) => (levier.rotation.x = de * (1 - p)), rebond);
    },
    /** Finit de tirer le levier ; les cinq rouleaux s'arrêtent un à un et forment la pose. */
    tirer: async (i: number, nom: string, surArret: () => void) => {
      const de = levier.rotation.x;
      fete = false;
      ecrire("Bonne chance");
      const bras = animer(260 * (1 - de / BAS) + 1, (p) => (levier.rotation.x = de + (BAS - de) * p)).then(() => animer(700, (p) => (levier.rotation.x = BAS * (1 - p)), rebond));
      await Promise.all(
        rouleaux.map((r, c) => {
          const { g, garnir } = r;
          const cible = (r.devant + CRANS / 2) % CRANS;
          const autres = modeles.map((_, k) => k).filter((k) => k !== i).sort(() => Math.random() - 0.5);
          const visibles: number[] = [];
          for (let k = 0; k < CRANS; k++) {
            const ecart = Math.abs(((k - r.devant + CRANS + CRANS / 2) % CRANS) - CRANS / 2);
            if (ecart > 2) garnir(k, k === cible ? i : autres[k]);
            else visibles.push(k);
          }
          r.devant = cible;
          const depart = g.rotation.x % (Math.PI * 2);
          const vers = Math.PI * 2 * (3 + c) + cible * pas;
          const trop = 0.12;
          return animer(1500 + c * 420, (p) => {
            // Dépasse un peu le cran, puis revient s'y caler
            const roule = Math.min(1, p / 0.88);
            if (roule > 0.3) visibles.splice(0).forEach((k) => garnir(k, autres[k]));
            const cale = Math.max(0, (p - 0.88) / 0.12);
            g.rotation.x = depart + (vers + trop - depart) * (1 - (1 - roule) ** 2.4) - trop * doux(cale);
          }, (t) => t).then(surArret);
        }),
      );
      await bras;
      fete = true;
      ecrire(nom);
      void pleuvoir();
      await animer(900, (p) => (machine.position.y = Math.abs(Math.sin(p * 9)) * 0.14 * (1 - p)), (t) => t);
    },
    detruire: () => {
      cours.clear();
      taille.disconnect();
      rendu.setAnimationLoop(null);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          o.geometry.dispose();
          for (const m of [o.material].flat()) {
            if ("map" in m) (m.map as THREE.Texture | null)?.dispose();
            m.dispose();
          }
        }
      });
      scene.environment?.dispose();
      rendu.dispose();
    },
  };
}
