/**
 * Fonds de carte IGN des sites, gardés dans ce navigateur (IndexedDB : trop
 * gros pour le stockage local). Ils ne partent ni dans la sauvegarde .json ni
 * dans la visionneuse : on les réimporte depuis le dossier « Carte » du site.
 */
import { lireManifeste, tuileDuChemin, typeImage, type Couche, type Manifeste } from "../tuiles.ts";

export type Fond = Manifeste & { id: string; tuiles: number };

const BASE = "carte-reseau-fonds", TUILES = "tuiles", FONDS = "fonds";
let base: Promise<IDBDatabase> | null = null;
function ouvrir(): Promise<IDBDatabase> {
  base ??= new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(TUILES); r.result.createObjectStore(FONDS); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { base = null; ko(r.error ?? new Error("stockage du navigateur indisponible")); };
  });
  return base;
}
const fin = (t: IDBTransaction) => new Promise<void>((ok, ko) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => ko(t.error ?? new Error("écriture refusée (place disque ?)")); });
const cle = (id: string, c: Couche, z: number, x: number, y: number) => `${id}/${c}/${z}/${x}/${y}`;

/** Les fonds de ce poste (gardés en mémoire : la carte les consulte à chaque dessin). La région d'abord : dessinée sous les sites. */
let liste: Fond[] = [];
const ranger = (l: Fond[]) => [...l].sort((a, b) => Number(!a.region) - Number(!b.region));
/** La carte Île-de-France n'appartient à aucune topologie : elle sert à tous les sites. */
export const ID_REGION = "region-idf";
export const fonds = () => liste;
export async function chargerFonds() {
  try {
    const db = await ouvrir();
    liste = ranger(await new Promise((ok) => { const r = db.transaction(FONDS).objectStore(FONDS).getAll(); r.onsuccess = () => ok(r.result as Fond[]); r.onerror = () => ok([]); }));
  } catch { liste = []; }
  return liste;
}

/** Une tuile, en image prête à afficher (adresse blob: locale), ou null si elle n'a pas été téléchargée. */
export async function tuile(id: string, c: Couche, z: number, x: number, y: number): Promise<string | null> {
  const db = await ouvrir();
  const b = await new Promise<Blob | undefined>((ok) => { const r = db.transaction(TUILES).objectStore(TUILES).get(cle(id, c, z, x, y)); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); });
  return b ? URL.createObjectURL(b) : null;
}

const chemin = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;

/**
 * Importe un ou plusieurs dossiers « Carte » : celui d'un site va à la topologie `id` (il remplace son
 * fond précédent) ; la carte Île-de-France, elle, sert à tous les sites. Les fichiers qui ne sont pas
 * des tuiles (ou pas de vraies images) sont ignorés.
 */
export async function importerFond(id: string, fichiers: File[]): Promise<string> {
  // Chaque dossier « Carte » à part (le choix peut contenir la région et un site).
  const groupes = new Map<string, File[]>();
  for (const f of fichiers) {
    const c = chemin(f), i = c.search(/(^|\/)Carte\//i);
    const k = i < 0 ? "" : c.slice(0, i);
    groupes.set(k, [...(groupes.get(k) ?? []), f]);
  }
  const msgs: string[] = [];
  for (const g of groupes.values()) if (g.some((f) => /carte\.json$/i.test(f.name))) msgs.push(await importerUn(id, g));
  if (!msgs.length) throw new Error("dossier « Carte » sans carte.json valable : relancez « Preparer la carte du site.bat ».");
  return msgs.join(" ; ");
}

async function importerUn(idSite: string, fichiers: File[]): Promise<string> {
  const m = fichiers.find((f) => /(^|\/)Carte\/carte\.json$/i.test(chemin(f)) || f.name === "carte.json");
  const manifeste = m ? lireManifeste(await m.text()) : null;
  if (!manifeste) throw new Error("dossier « Carte » sans carte.json valable : relancez « Preparer la carte du site.bat ».");
  const tuiles = fichiers.map((f) => ({ f, t: tuileDuChemin(chemin(f)) })).filter((x) => x.t);
  if (!tuiles.length) throw new Error("aucune tuile de carte dans ce dossier.");
  const id = manifeste.region ? ID_REGION : idSite;
  await supprimerFond(id);
  const db = await ouvrir();
  let n = 0;
  // Par paquets : une seule transaction pour des milliers d'images serait lente à valider.
  for (let i = 0; i < tuiles.length; i += 200) {
    const lot = await Promise.all(tuiles.slice(i, i + 200).map(async ({ f, t }) => {
      const o = new Uint8Array(await f.arrayBuffer());
      const type = typeImage(o);
      return type ? { t: t!, b: new Blob([o], { type }) } : null;
    }));
    const tr = db.transaction(TUILES, "readwrite"), st = tr.objectStore(TUILES);
    for (const x of lot) if (x) { st.put(x.b, cle(id, x.t.couche, x.t.z, x.t.x, x.t.y)); n++; }
    await fin(tr);
  }
  const fond: Fond = { ...manifeste, id, tuiles: n };
  const tr = db.transaction(FONDS, "readwrite");
  tr.objectStore(FONDS).put(fond, id);
  await fin(tr);
  await chargerFonds();
  const mo = Math.round(fichiers.reduce((a, f) => a + (tuileDuChemin(chemin(f)) ? f.size : 0), 0) / 1e5) / 10;
  const taille = `${n} tuiles (${String(mo).replace(".", ",")} Mo), du ${manifeste.date}`;
  return manifeste.region ? `carte Île-de-France : ${taille}, pour tous les sites` : `fond IGN : ${taille}, ${manifeste.rayon ? `${manifeste.rayon} m autour du site` : `autour des caméras de « ${manifeste.site} »`}`;
}

/** Retire le fond d'une topologie (et ses tuiles). */
export async function supprimerFond(id: string) {
  const db = await ouvrir();
  const tr = db.transaction([TUILES, FONDS], "readwrite");
  tr.objectStore(TUILES).delete(IDBKeyRange.bound(`${id}/`, `${id}/\uffff`));
  tr.objectStore(FONDS).delete(id);
  await fin(tr);
  liste = liste.filter((f) => f.id !== id);
}
