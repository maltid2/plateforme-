import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const ENCRE = "#0c0705";
const couleurs = ["#e9b95b", "#ff8fbb", "#fff1d0"];
const FOV = 50;
const RAYON = 1.15;

const doux = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const arrivee = (t: number) => 1 - (1 - t) ** 3;
const rebond = (t: number) => 1 + 1.9 * (t - 1) ** 3 + 0.9 * (t - 1) ** 2;

/** Morceau de cylindre portant une photo. `v` monte avec l'angle. */
function facette(rayon: number, largeur: number, angle: number, creux: boolean) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getY(i) * angle;
    p.setXYZ(i, p.getX(i) * largeur * (creux ? -1 : 1), Math.sin(a) * rayon, Math.cos(a) * rayon);
  }
  g.computeVertexNormals();
  return g;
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

/** Le voyage dans le tunnel de photos, puis la machine à sous. */
export async function creerScene(canvas: HTMLCanvasElement, photos: string[], logo: string) {
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true });
  rendu.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  rendu.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(ENCRE);
  const pmrem = new THREE.PMREMGenerator(rendu);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 260);

  const chargeur = new THREE.TextureLoader();
  const [textures, enseigne] = await Promise.all([
    Promise.all(
      photos.map(async (u) => {
        const t = await chargeur.loadAsync(u);
        const { width: w, height: h } = t.image as HTMLImageElement;
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        t.repeat.set(Math.min(1, h / w), Math.min(1, w / h));
        t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2);
        return t;
      }),
    ),
    chargeur.loadAsync(logo),
  ]);
  enseigne.colorSpace = THREE.SRGBColorSpace;
  const n = photos.length;
  const pas = (Math.PI * 2) / n;
  const images = textures.map((map) => new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide }));

  /* ---------- Machine ---------- */
  const machine = new THREE.Group();
  scene.add(machine);
  const laque = new THREE.MeshPhysicalMaterial({ color: "#0d0807", roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 });
  const chrome = new THREE.MeshStandardMaterial({ color: "#f0b850", metalness: 1, roughness: 0.16 });
  const sombre = new THREE.MeshStandardMaterial({ color: ENCRE, roughness: 0.75, envMapIntensity: 0.25 });
  const pave = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, r = 0.12, parent: THREE.Object3D = machine) => {
    const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  pave(4.7, 1.0, 3, 0, 1.42, -1.1, laque, 0.2);
  pave(4.7, 2.1, 3, 0, -1.98, -1.1, laque, 0.2);
  pave(0.62, 2.5, 3, -2.04, 0, -1.1, laque);
  pave(0.62, 2.5, 3, 2.04, 0, -1.1, laque);
  pave(3.8, 2.4, 0.1, 0, 0, -2.45, sombre);
  pave(3.72, 0.1, 0.16, 0, 0.94, 0.42, chrome, 0.05);
  pave(3.72, 0.1, 0.16, 0, -0.94, 0.42, chrome, 0.05);
  pave(0.1, 1.98, 0.16, -1.81, 0, 0.42, chrome, 0.05);
  pave(0.1, 1.98, 0.16, 1.81, 0, 0.42, chrome, 0.05);
  pave(0.05, 1.9, 0.1, -0.57, 0, 0.36, chrome, 0.02);
  pave(0.05, 1.9, 0.1, 0.57, 0, 0.36, chrome, 0.02);
  // Pupitre, boutons et bac
  const pupitre = pave(4.9, 0.34, 1.5, 0, -1.28, 0.62, chrome, 0.12);
  pupitre.rotation.x = 0.22;
  [-1.4, -0.7, 0, 0.7, 1.4].forEach((x, i) => {
    const b = pave(0.46, 0.14, 0.4, x, -1.06, 0.78, new THREE.MeshPhysicalMaterial({ color: couleurs[i % 3], emissive: couleurs[i % 3], emissiveIntensity: 0.35, clearcoat: 1 }), 0.06);
    b.rotation.x = 0.22;
  });
  pave(3.2, 0.7, 0.4, 0, -2.45, 0.35, sombre, 0.12);
  pave(3.5, 0.16, 0.95, 0, -2.86, 0.7, chrome, 0.08);
  pave(5.1, 0.28, 3.5, 0, -3.1, -0.9, chrome, 0.1);
  // Fronton
  pave(4.9, 1.75, 1.6, 0, 2.86, -0.6, laque, 0.3);
  pave(4.35, 1.3, 0.2, 0, 2.86, 0.18, sombre, 0.12);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 2.75 * (342 / 886)), new THREE.MeshBasicMaterial({ map: enseigne, transparent: true, toneMapped: false }));
  plaque.position.set(0, 2.88, 0.3);
  machine.add(plaque);

  // Ampoules : trois groupes qui s'allument l'un après l'autre
  const ampoules = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ color: "#fff2c9", emissive: "#ffd36b", emissiveIntensity: 1 }));
  const boule = new THREE.SphereGeometry(0.075, 14, 10);
  let k = 0;
  const ampoule = (x: number, y: number, z: number) => {
    const o = new THREE.Mesh(boule, ampoules[k++ % 3]);
    o.position.set(x, y, z);
    machine.add(o);
  };
  for (let i = 0; i < 13; i++) ampoule(-2.1 + i * 0.35, 3.59, 0.24);
  for (let i = 0; i < 4; i++) ampoule(2.29, 3.33 - i * 0.32, 0.24);
  for (let i = 0; i < 13; i++) ampoule(2.1 - i * 0.35, 2.13, 0.24);
  for (let i = 0; i < 4; i++) ampoule(-2.29, 2.37 + i * 0.32, 0.24);
  for (const x of [-2.05, 2.05]) for (let i = 0; i < 6; i++) ampoule(x, 0.85 - i * 0.34, 0.43);

  // Rouleaux
  const face = facette(RAYON, 1.02, pas * 0.985, false);
  const rouleaux = [-1.14, 0, 1.14].map((x) => {
    const g = new THREE.Group();
    images.forEach((m, i) => {
      const f = new THREE.Mesh(face, m);
      f.rotation.x = -i * pas;
      g.add(f);
    });
    g.position.set(x, 0, 0.24 - RAYON);
    g.rotation.x = Math.random() * 6;
    machine.add(g);
    return g;
  });
  const ombre = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 1.9),
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      map: toile(4, 256, (c) => {
        const d = c.createLinearGradient(0, 0, 0, 256);
        d.addColorStop(0, "rgba(12,7,5,.95)");
        d.addColorStop(0.27, "rgba(12,7,5,0)");
        d.addColorStop(0.73, "rgba(12,7,5,0)");
        d.addColorStop(1, "rgba(12,7,5,.95)");
        c.fillStyle = d;
        c.fillRect(0, 0, 4, 256);
      }),
    }),
  );
  ombre.position.z = 0.3;
  machine.add(ombre);

  // Levier
  const levier = new THREE.Group();
  levier.position.set(2.62, -0.2, -0.3);
  machine.add(levier);
  const moyeu = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.4, 32), chrome);
  moyeu.rotation.z = Math.PI / 2;
  moyeu.position.set(2.5, -0.2, -0.3);
  machine.add(moyeu);
  const tige = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 1.9, 20), chrome);
  tige.position.y = 0.95;
  const pommeau = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 24), new THREE.MeshPhysicalMaterial({ color: "#ff6fa8", roughness: 0.15, clearcoat: 1 }));
  pommeau.position.y = 2;
  levier.add(tige, pommeau);

  const spot = new THREE.PointLight("#ffffff", 60);
  spot.position.set(-3, 5, 7);
  scene.add(spot);

  // Rayons derrière la machine
  const rayons = new THREE.Mesh(
    new THREE.CircleGeometry(34, 64),
    new THREE.MeshBasicMaterial({
      toneMapped: false,
      map: toile(1024, 1024, (c) => {
        for (let i = 0; i < 24; i++) {
          c.fillStyle = i % 2 ? "#140b06" : "#2f1c0d";
          c.beginPath();
          c.moveTo(512, 512);
          c.arc(512, 512, 740, (i * Math.PI) / 12, ((i + 1) * Math.PI) / 12 + 0.004);
          c.fill();
        }
        const d = c.createRadialGradient(512, 512, 0, 512, 512, 330);
        d.addColorStop(0, "rgba(214,140,60,.55)");
        d.addColorStop(1, "rgba(214,140,60,0)");
        c.fillStyle = d;
        c.fillRect(0, 0, 1024, 1024);
      }),
    }),
  );
  rayons.position.z = -9;
  scene.add(rayons);

  /* ---------- Tunnel ---------- */
  const tunnel = new THREE.Group();
  scene.add(tunnel);
  const mur = facette(4.3, 4.3, (Math.PI * 2) / 6 - 0.05, true);
  mur.rotateY(Math.PI / 2);
  const DEBUT = 172;
  const FIN = 26;
  let r = 0;
  for (let z = FIN; z < DEBUT; z += 4.9, r++) {
    const anneau = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(mur, images[(i * 3 + r * 5) % n]);
      m.rotation.z = (i * Math.PI) / 3;
      anneau.add(m);
    }
    anneau.rotation.z = r * 0.16;
    anneau.position.z = z;
    const cercle = new THREE.Mesh(new THREE.TorusGeometry(4.28, 0.07, 8, 60), new THREE.MeshBasicMaterial({ color: couleurs[r % 3], toneMapped: false }));
    cercle.position.z = z + 2.45;
    tunnel.add(anneau, cercle);
  }
  const traits = new Float32Array(260 * 6);
  for (let i = 0; i < 260; i++) {
    const a = Math.random() * 6.3;
    const d = 1.2 + Math.random() * 2.7;
    const z = FIN + Math.random() * (DEBUT - FIN);
    traits.set([Math.cos(a) * d, Math.sin(a) * d, z, Math.cos(a) * d, Math.sin(a) * d, z + 2 + Math.random() * 4], i * 6);
  }
  const lignes = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(traits, 3)), new THREE.LineBasicMaterial({ color: "#ffe0a0", transparent: true, opacity: 0.8, toneMapped: false }));
  tunnel.add(lignes);

  /* ---------- Mouvement ---------- */
  let recul = 14;
  let fete = 0;
  let vivante = true;
  const cours = new Set<(t: number) => void>();
  function animer(duree: number, f: (t: number) => void, courbe = doux) {
    return new Promise<void>((fini) => {
      let debut: number | undefined;
      const pasTemps = (t: number) => {
        debut ??= t;
        const p = Math.min(1, (t - debut) / duree);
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
    rendu.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const t = Math.tan((FOV / 2) * (Math.PI / 180));
    const avant = recul;
    recul = Math.max(3.15 / (t * camera.aspect), 5 / t);
    if (camera.position.z === avant) camera.position.z = recul;
  }
  cadrer();
  window.addEventListener("resize", cadrer);
  const enFace = () => {
    tunnel.visible = false;
    camera.position.set(0, -0.15, recul);
    camera.rotation.set(0, 0, 0);
    camera.fov = FOV;
    camera.updateProjectionMatrix();
  };
  enFace();

  rendu.setAnimationLoop((t) => {
    if (!vivante) return;
    cours.forEach((f) => f(t));
    rayons.rotation.z = t * (fete ? 0.0012 : 0.00012);
    ampoules.forEach((m, i) => (m.emissiveIntensity = fete ? (Math.floor(t / 90) % 2 ? 3.2 : 0.3) : Math.floor(t / 260) % 3 === i ? 2.8 : 0.35));
    rendu.render(scene, camera);
  });

  return {
    enFace,
    voyager: async () => {
      tunnel.visible = true;
      const depart = 164;
      await animer(4600, (p) => {
        const z = depart + (recul - depart) * p;
        const milieu = Math.sin(p * Math.PI);
        camera.position.set(Math.sin(p * 9) * 0.9 * milieu, Math.cos(p * 7) * 0.7 * milieu - 0.15 * p, z);
        camera.rotation.z = Math.sin(p * Math.PI) * 1.5;
        camera.fov = FOV + 52 * milieu;
        camera.updateProjectionMatrix();
        machine.rotation.y = (1 - p) * -5;
      });
      enFace();
    },
    /** Tire le levier ; les trois rouleaux s'arrêtent sur la même pose. */
    tirer: async (i: number) => {
      const bas = animer(320, (p) => (levier.rotation.x = p * 1.9)).then(() => animer(650, (p) => (levier.rotation.x = 1.9 * (1 - p)), rebond));
      await Promise.all(
        rouleaux.map((g, c) => {
          const de = g.rotation.x % (Math.PI * 2);
          const vers = Math.PI * 2 * (5 + c * 2) + i * pas;
          return animer(1900 + c * 650, (p) => (g.rotation.x = de + (vers - de) * p), (t) => (t < 0.9 ? arrivee(t / 0.9) * 1.004 : 1.004 - 0.004 * ((t - 0.9) / 0.1)));
        }),
      );
      await bas;
      fete = 1;
      await animer(750, (p) => (machine.position.y = Math.abs(Math.sin(p * 9)) * 0.12 * (1 - p)), (t) => t);
    },
    /** La caméra traverse la vitre et entre dans la photo. */
    plonger: async () => {
      const t = Math.tan((FOV / 2) * (Math.PI / 180));
      const fin = 0.24 + Math.min(0.42 / t, 0.46 / (t * camera.aspect));
      const z = camera.position.z;
      await animer(1150, (p) => {
        camera.position.set(0, -0.15 * (1 - p), z + (fin - z) * p);
        ombre.material.opacity = 1 - p;
      }, (x) => x ** 3 * (x * (6 * x - 15) + 10));
    },
    detruire: () => {
      vivante = false;
      cours.clear();
      window.removeEventListener("resize", cadrer);
      rendu.setAnimationLoop(null);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
          o.geometry.dispose();
          for (const m of [o.material].flat()) {
            m.map?.dispose();
            m.dispose();
          }
        }
      });
      scene.environment?.dispose();
      rendu.dispose();
    },
  };
}
