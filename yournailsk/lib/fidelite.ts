import { supabaseCle, supabaseUrl } from "@/lib/medias";

export type Modele = "bordeaux" | "rose";
export const MODELES: { id: Modele; nom: string }[] = [{ id: "bordeaux", nom: "Bordeaux" }, { id: "rose", nom: "Rose" }];
export const CASES = 10;

/** Ce que la cliente voit de sa carte. */
export type Carte = { numero: string; prenom: string; modele: Modele; tampons: number; cadeaux: number };
/** Ce que voit l'administratrice. */
export type CarteAdmin = Carte & { id: string; telephone: string; dernier_tampon: string | null };

export const lienCarte = (id: string) => `${window.location.origin}/carte/?c=${id}`;
export const lienTampon = (numero: string) => `${window.location.origin}/admin/?carte=${numero}`;
export const grouper = (numero: string) => numero.replace(/(.{4})(?=.)/g, "$1 ");

async function appeler<T>(fonction: string, valeurs: object): Promise<T> {
  const r = await fetch(`${supabaseUrl}/rest/v1/rpc/${fonction}`, { method: "POST", headers: { apikey: supabaseCle, "Content-Type": "application/json" }, body: JSON.stringify(valeurs) });
  const corps = await r.json();
  if (!r.ok) throw new Error(/^Trop/.test(corps.message ?? "") ? corps.message : "Ça n’a pas marché. Réessayez dans un instant.");
  return corps;
}

export const creerCarte = (prenom: string, telephone: string, modele: Modele) => appeler<string>("creer_carte", { prenom, telephone, modele });
/** null : aucune carte à ce lien (erreur de lien, ou carte supprimée). */
export const voirCarte = async (id: string) => (await appeler<Carte[]>("voir_carte", { carte: id }))[0] ?? null;

// Le téléphone retient la carte, pour la retrouver sans le lien.
const CLE = "ma-carte";
export const retenir = (id: string | null) => {
  try {
    if (id) localStorage.setItem(CLE, id);
    else localStorage.removeItem(CLE);
  } catch {}
};
export const retenue = () => {
  try {
    return localStorage.getItem(CLE);
  } catch {
    return null;
  }
};
