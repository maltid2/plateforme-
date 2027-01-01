import * as THREE from "three";

/** Rayon des rouleaux sur lesquels les ongles sont posés. */
export const RAYON = 2;

/** Ordre des modèles dans /ongles.webp : trois ongles (a, b, c) par modèle, rangés sur huit colonnes. */
const PLANCHE = ["simple", "french", "deco-1", "deco-2", "full-deco", "duo", "combo", "pedicure", "coeurs", "etoiles", "rayures", "fleurs", "blanc", "gouttes", "croco", "bijoux"];
const COLONNES = 8;
const LIGNES = 6;
/** Ongle porté par chaque doigt : le plus travaillé est au milieu. */
const DOIGTS = [0, 1, 2, 1, 0];

/** Ongles calculés d'avance dans Blender : le téléphone n'affiche que des images, posées sur l'arrondi du rouleau. */
export async function atelierOngles() {
  const planche = await new THREE.TextureLoader().loadAsync("/ongles.webp");
  planche.colorSpace = THREE.SRGBColorSpace;
  planche.anisotropy = 8;
  const matiere = new THREE.MeshBasicMaterial({ map: planche, transparent: true, depthWrite: false, toneMapped: false });
  const formes = new Map<number, THREE.BufferGeometry>();
  const forme = (n: number) => {
    const g = new THREE.PlaneGeometry(0.85, 1.7, 1, 16);
    const { position, uv } = g.attributes;
    for (let i = 0; i < position.count; i++) {
      position.setZ(i, 0.05 - position.getY(i) ** 2 / (2 * RAYON));
      uv.setXY(i, ((n % COLONNES) + uv.getX(i)) / COLONNES, 1 - (Math.floor(n / COLONNES) + 1 - uv.getY(i)) / LIGNES);
    }
    return g;
  };
  return (modele: string, doigt: number) => {
    const n = PLANCHE.indexOf(modele) * 3 + DOIGTS[doigt];
    if (!formes.has(n)) formes.set(n, forme(n));
    return new THREE.Mesh(formes.get(n)!, matiere);
  };
}
