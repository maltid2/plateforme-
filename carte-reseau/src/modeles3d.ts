/**
 * Le matériel en 3D, modélisé dans Blender (dossier modeles3d) : un seul
 * fichier .glb inclus dans l'outil, décodé une fois. Dimensions en mètres,
 * face avant vers +Z ; le matériel de baie a son pied à y = 0.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import GLB from "./assets/materiel/modeles.glb?inline";
import type { Materiel } from "./materiel.ts";

export type Modeles = {
  /** Une copie à l'échelle (un facteur, ou un par axe). */
  copie: (m: Materiel, echelle: number | [number, number, number]) => THREE.Object3D;
  /** Ses dimensions en mètres. */
  taille: (m: Materiel) => THREE.Vector3;
};

export async function chargerModeles(): Promise<Modeles> {
  const brut = atob(GLB.slice(GLB.indexOf(",") + 1)), octets = new Uint8Array(brut.length);
  for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i);
  const { scene } = await new GLTFLoader().parseAsync(octets.buffer, "");
  const par = new Map(scene.children.map((o) => [o.name, o]));
  const tailles = new Map([...par].map(([n, o]) => [n, new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3())]));
  scene.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  const nom = (m: Materiel) => (par.has(m) ? m : "autre");
  return {
    copie(m, e) {
      const o = par.get(nom(m))!.clone();
      if (typeof e === "number") o.scale.setScalar(e); else o.scale.set(...e);
      return o;
    },
    taille: (m) => tailles.get(nom(m))!,
  };
}
