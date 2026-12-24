import { useEffect, useState } from "react";

/** Photos et vidéos déposées depuis la page admin, stockées chez Supabase. Sans réglage, le site garde ses photos d'origine. */
export const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
export const supabaseCle = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? "";
export const adminActif = Boolean(supabaseUrl && supabaseCle);

export type Media = {
  id: string;
  /** Une pose (son slug) ou "galerie" */
  place: string;
  type: "photo" | "video";
  fichier: string;
  affiche: string | null;
  description: string;
  /** Partie gardée quand l'image est coupée : 0 = haut ou gauche, 100 = bas ou droite */
  cadrage: number;
  ordre: number;
};

export const adresse = (fichier: string) => `${supabaseUrl}/storage/v1/object/public/medias/${fichier}`;
export const COLONNES = "id,place,type,fichier,affiche,description,cadrage,ordre";

let demande: Promise<Media[]> | undefined;
function charger() {
  demande ??= fetch(`${supabaseUrl}/rest/v1/medias?select=${COLONNES}&order=ordre.asc,cree_le.desc`, { headers: { apikey: supabaseCle } })
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => []);
  return demande;
}

export function useMedias() {
  const [medias, setMedias] = useState<Media[]>([]);
  useEffect(() => {
    if (!adminActif) return;
    let annule = false;
    charger().then((m) => {
      if (!annule) setMedias(m);
    });
    return () => {
      annule = true;
    };
  }, []);
  return medias;
}
