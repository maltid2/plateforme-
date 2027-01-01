"use client";

import { useEffect, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { supabaseCle, supabaseUrl } from "@/lib/medias";

export const champ = "h-13 bg-transparent px-4 text-lg!";
export const grand = "h-13 px-6 text-lg!";
export const petit = "h-11 gap-2 px-4 text-base!";

let client: SupabaseClient | undefined;
export const base = () => (client ??= createClient(supabaseUrl, supabaseCle));

/** Message clair à partir d'une erreur de Supabase ou du navigateur. */
export function expliquer(e: unknown) {
  const { message = "", code = "", status = 0 } = (e ?? {}) as { message?: string; code?: string; status?: number };
  if (/invalid login/i.test(message)) return "Mot de passe incorrect.";
  if (status === 429 || /rate limit/i.test(message)) return "Trop d’essais. Attendez quelques minutes, puis réessayez.";
  if (/fetch|network/i.test(message)) return "Pas de connexion. Vérifiez Internet, puis réessayez.";
  if (code === "42501" || /row-level security|jwt/i.test(message)) return "Votre session a expiré. Déconnectez-vous, puis reconnectez-vous.";
  if (/exceeded|too large/i.test(message)) return "Ce fichier est trop lourd, ou l’espace de stockage est plein.";
  if (/different from the old/i.test(message)) return "Choisissez un mot de passe différent de l’ancien.";
  return message && /[éèà’]/.test(message) ? message : "Ça n’a pas marché. Réessayez dans un instant.";
}

/** Deux appuis pour une action qui efface quelque chose. */
export function Confirmer({ texte, question, nom, icone, principal, occupe, faire }: { texte: string; question: string; nom: string; icone?: boolean; principal?: boolean; occupe: boolean; faire: () => void }) {
  const [sur, setSur] = useState(false);
  useEffect(() => {
    if (!sur) return;
    const t = setTimeout(() => setSur(false), 5000);
    return () => clearTimeout(t);
  }, [sur]);
  return (
    <Button variant={sur || principal ? "default" : "ghost"} disabled={occupe} aria-label={sur ? `${question} : ${nom}` : nom} className={principal ? `w-full ${grand} h-16` : `w-full ${petit} px-2`} onClick={() => { if (sur) faire(); setSur(!sur); }}>
      {icone && <IconTrash className="size-5" />}{sur ? question : texte}
    </Button>
  );
}

