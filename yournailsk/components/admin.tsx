"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { IconArrowLeft, IconArrowRight, IconPhotoPlus, IconTrash } from "@tabler/icons-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Visuel } from "@/components/visuel";
import { adminActif, COLONNES, supabaseCle, supabaseUrl, type Media } from "@/lib/medias";
import { preparer } from "@/lib/preparer";
import { poses, site } from "@/lib/site";

const LONGUEUR = 12;
const FORMATS = "image/*,video/mp4,video/quicktime";
const champ = "h-13 bg-transparent px-4 text-lg!";
const grand = "h-13 px-6 text-lg!";
const petit = "h-11 gap-2 px-4 text-base!";

let client: SupabaseClient | undefined;
const base = () => (client ??= createClient(supabaseUrl, supabaseCle));

/** Message clair à partir d'une erreur de Supabase ou du navigateur. */
function expliquer(e: unknown) {
  const { message = "", code = "", status = 0 } = (e ?? {}) as { message?: string; code?: string; status?: number };
  if (/invalid login/i.test(message)) return "Mot de passe incorrect.";
  if (status === 429 || /rate limit/i.test(message)) return "Trop d’essais. Attendez quelques minutes, puis réessayez.";
  if (/fetch|network/i.test(message)) return "Pas de connexion. Vérifiez Internet, puis réessayez.";
  if (code === "42501" || /row-level security|jwt/i.test(message)) return "Votre session a expiré. Déconnectez-vous, puis reconnectez-vous.";
  if (/exceeded|too large/i.test(message)) return "Ce fichier est trop lourd, ou l’espace de stockage est plein.";
  if (/different from the old/i.test(message)) return "Choisissez un mot de passe différent de l’ancien.";
  return message && /[éèà’]/.test(message) ? message : "Ça n’a pas marché. Réessayez dans un instant.";
}

export function Admin() {
  const [etat, setEtat] = useState<"attente" | "connexion" | "nouveau" | "ouvert">("attente");

  useEffect(() => {
    if (!adminActif) return;
    const { data } = base().auth.onAuthStateChange((evenement, session) => {
      if (evenement === "PASSWORD_RECOVERY") setEtat("nouveau");
      else if (!session) setEtat("connexion");
      else setEtat((e) => (e === "nouveau" ? e : "ouvert"));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!adminActif)
    return (
      <Cadre titre="Bientôt prête.">
        <p className="text-lg">La page admin n’est pas encore reliée à son espace de stockage. Les étapes sont dans le fichier README du site.</p>
      </Cadre>
    );
  if (etat === "attente") return <Cadre titre="Un instant."><p role="status" className="text-lg">Ouverture de la page.</p></Cadre>;
  if (etat === "connexion") return <Connexion />;
  if (etat === "nouveau") return <Cadre titre="Nouveau mot de passe."><NouveauMotDePasse fini={() => setEtat("ouvert")} /></Cadre>;
  return <Panneau />;
}

function Cadre({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center px-5 py-10">
      <Image src="/logo.webp" alt="Ynailsk" width={1500} height={858} className="h-auto w-44 self-start" />
      <h1 className="mt-3 mb-8 text-5xl">{titre}</h1>
      {children}
    </main>
  );
}

function Connexion() {
  const [motDePasse, setMotDePasse] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");

  async function entrer(e: React.FormEvent) {
    e.preventDefault();
    if (!motDePasse) return setErreur("Entrez votre mot de passe.");
    setOccupe(true);
    setErreur("");
    const { error } = await base().auth.signInWithPassword({ email: site.email, password: motDePasse });
    if (error) {
      setErreur(expliquer(error));
      setOccupe(false);
    }
  }

  async function oublie() {
    setOccupe(true);
    setErreur("");
    const { error } = await base().auth.resetPasswordForEmail(site.email, { redirectTo: `${window.location.origin}/admin/` });
    if (error) setErreur(expliquer(error));
    else setInfo(`Un lien pour choisir un nouveau mot de passe a été envoyé à ${site.email}.`);
    setOccupe(false);
  }

  return (
    <Cadre titre="Vos photos.">
      <form onSubmit={entrer} noValidate>
        {/* Permet au téléphone de retenir le mot de passe avec le bon compte */}
        <input type="email" name="email" autoComplete="username" value={site.email} readOnly hidden />
        <Label htmlFor="mdp" className="mb-2 text-base">Mot de passe</Label>
        <Input id="mdp" type="password" autoComplete="current-password" className={champ} value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} aria-invalid={Boolean(erreur)} aria-describedby="mdp-erreur" />
        <p id="mdp-erreur" role="alert" className="mt-2 min-h-6 text-primary">{erreur}</p>
        <Button type="submit" disabled={occupe} className={`mt-2 w-full ${grand}`}>Se connecter</Button>
      </form>
      <button type="button" disabled={occupe} onClick={oublie} className="mt-4 min-h-11 self-start underline underline-offset-4">Mot de passe oublié ?</button>
      <p role="status">{info}</p>
    </Cadre>
  );
}

function NouveauMotDePasse({ fini }: { fini: () => void }) {
  const [un, setUn] = useState("");
  const [deux, setDeux] = useState("");
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);

  async function changer(e: React.FormEvent) {
    e.preventDefault();
    if (un.length < LONGUEUR) return setErreur(`Choisissez au moins ${LONGUEUR} caractères.`);
    if (un !== deux) return setErreur("Les deux mots de passe sont différents.");
    setOccupe(true);
    const { error } = await base().auth.updateUser({ password: un });
    setOccupe(false);
    if (error) return setErreur(expliquer(error));
    fini();
  }

  return (
    <form onSubmit={changer} noValidate className="max-w-md">
      <input type="email" name="email" autoComplete="username" value={site.email} readOnly hidden />
      <Label htmlFor="mdp1" className="mb-2 text-base">Nouveau mot de passe, {LONGUEUR} caractères au moins</Label>
      <Input id="mdp1" type="password" autoComplete="new-password" className={champ} value={un} onChange={(e) => setUn(e.target.value)} aria-describedby="mdp1-erreur" />
      <Label htmlFor="mdp2" className="mt-5 mb-2 text-base">Le même, encore une fois</Label>
      <Input id="mdp2" type="password" autoComplete="new-password" className={champ} value={deux} onChange={(e) => setDeux(e.target.value)} aria-describedby="mdp1-erreur" />
      <p id="mdp1-erreur" role="alert" className="mt-2 min-h-6 text-primary">{erreur}</p>
      <Button type="submit" disabled={occupe} className={`mt-2 w-full ${grand}`}>Enregistrer le mot de passe</Button>
    </form>
  );
}

async function lire() {
  const { data, error } = await base().from("medias").select(COLONNES).order("ordre").order("cree_le", { ascending: false });
  if (error) throw error;
  return data as Media[];
}

function Panneau() {
  const [medias, setMedias] = useState<Media[]>();
  const [message, setMessage] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [reglage, setReglage] = useState(false);

  useEffect(() => {
    lire().then(setMedias).catch((e) => setMessage(expliquer(e)));
  }, []);

  /** Une seule action à la fois, puis on relit la vraie liste. */
  async function agir(travail: () => Promise<string>) {
    setOccupe(true);
    try {
      const fin = await travail();
      setMedias(await lire());
      setMessage(fin);
    } catch (e) {
      await lire().then(setMedias).catch(() => {});
      setMessage(expliquer(e));
    }
    setOccupe(false);
  }

  async function deposer(f: File, place: string, ordre: number) {
    const pret = await preparer(f);
    const id = crypto.randomUUID();
    const nom = `${id}.${pret.extension}`;
    const affiche = pret.affiche ? `${id}-affiche.jpg` : null;
    const stock = base().storage.from("medias");
    const envoyer = async (chemin: string, contenu: Blob) => {
      const { error } = await stock.upload(chemin, contenu, { contentType: contenu.type, cacheControl: "31536000" });
      if (error) throw error;
    };
    try {
      await envoyer(nom, pret.fichier);
      if (affiche) await envoyer(affiche, pret.affiche!);
      const { error } = await base().from("medias").insert({ place, type: pret.type, fichier: nom, affiche, ordre });
      if (error) throw error;
    } catch (e) {
      await stock.remove([nom, ...(affiche ? [affiche] : [])]);
      throw e;
    }
    return pret.avis;
  }

  async function retirer(liste: Media[]) {
    if (!liste.length) return;
    const { error } = await base().from("medias").delete().in("id", liste.map((m) => m.id));
    if (error) throw error;
    // Le site n'affiche déjà plus ces fichiers : un échec ici ne gêne personne.
    await base().storage.from("medias").remove(liste.flatMap((m) => (m.affiche ? [m.fichier, m.affiche] : [m.fichier])));
  }

  async function modifier(id: string, valeurs: Partial<Media>) {
    const { error } = await base().from("medias").update(valeurs).eq("id", id);
    if (error) throw error;
  }

  const de = (place: string) => (medias ?? []).filter((m) => m.place === place);
  const galerie = de("galerie");

  const remplacer = (slug: string, nom: string, f: File) =>
    agir(async () => {
      setMessage(`${nom} : envoi en cours. Gardez la page ouverte.`);
      const anciennes = de(slug);
      const avis = await deposer(f, slug, 0);
      await retirer(anciennes);
      return avis ?? `${nom} : c’est en ligne.`;
    });

  const ajouter = (fichiers: File[]) =>
    agir(async () => {
      const debut = Math.min(0, ...galerie.map((m) => m.ordre)) - fichiers.length;
      const soucis: string[] = [];
      let faits = 0;
      for (const [i, f] of fichiers.entries()) {
        setMessage(`Envoi ${i + 1} sur ${fichiers.length}. Gardez la page ouverte.`);
        try {
          const avis = await deposer(f, "galerie", debut + i);
          faits++;
          if (avis) soucis.push(avis);
        } catch (e) {
          soucis.push(`${f.name} : ${expliquer(e)}`);
        }
      }
      return [faits ? `${faits} ${faits > 1 ? "fichiers sont" : "fichier est"} en ligne.` : "", ...new Set(soucis)].filter(Boolean).join(" ");
    });

  const deplacer = (i: number, vers: number) =>
    agir(async () => {
      const ordre = [...galerie];
      ordre.splice(vers, 0, ...ordre.splice(i, 1));
      for (const [n, m] of ordre.entries()) if (m.ordre !== n) await modifier(m.id, { ordre: n });
      return "L’ordre est enregistré.";
    });

  return (
    <main className="mx-auto max-w-6xl px-5 pt-6 pb-32 lg:px-10">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <Image src="/logo.webp" alt="Ynailsk" width={1500} height={858} className="h-auto w-44 self-start" />
        <div className="flex flex-wrap gap-x-5">
          {/* Lien classique : le site recharge ainsi les nouvelles photos */}
          <a href="/" target="_blank" className="inline-flex min-h-11 items-center underline underline-offset-4">Voir le site</a>
          <button type="button" className="min-h-11 underline underline-offset-4" aria-expanded={reglage} onClick={() => setReglage(!reglage)}>Mot de passe</button>
          <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => base().auth.signOut({ scope: "local" })}>Se déconnecter</button>
        </div>
      </header>

      {reglage && (
        <section aria-label="Changer le mot de passe" className="mt-6 border-t pt-6">
          <NouveauMotDePasse fini={() => { setReglage(false); setMessage("Le nouveau mot de passe est enregistré."); }} />
        </section>
      )}

      <h1 className="mt-8 text-5xl lg:text-7xl">Vos photos.</h1>
      <p className="mt-3 max-w-xl text-lg">Ce que vous changez ici est visible tout de suite sur le site. Vidéos : 50 Mo au plus, sans le son dans la page.</p>

      <h2 className="mt-12 text-4xl">Une image par pose</h2>
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
        {poses.map((p) => {
          const m = de(p.slug)[0];
          return (
            <li key={p.slug} className="flex flex-col">
              <div className="relative aspect-5/7 overflow-hidden bg-muted">
                {m ? <Visuel media={m} alt={`Image actuelle : ${p.nom}`} className="size-full object-cover" /> : medias && <Image src={p.photo} alt={`Image actuelle : ${p.nom}`} fill className="object-cover" style={{ objectPosition: p.cadrage }} />}
              </div>
              <h3 className="my-3 min-h-11 text-lg lg:min-h-0 leading-tight font-medium">{p.nom}</h3>
              <div className="flex flex-col gap-2">
                <Choisir texte="Changer" nom={`Changer l’image : ${p.nom}`} occupe={occupe || !medias} recevoir={([f]) => remplacer(p.slug, p.nom, f)} />
                {m && <Cadrage key={m.id} nom={p.nom} valeur={m.cadrage} occupe={occupe} choisir={(v) => { setMedias((l) => l?.map((x) => (x.id === m.id ? { ...x, cadrage: v } : x))); }} garder={(v) => agir(async () => { await modifier(m.id, { cadrage: v }); return "Le cadrage est enregistré."; })} />}
                {m && <Confirmer texte="Remettre l’ancienne" question="Oui, remettre" nom={`Remettre l’image d’origine : ${p.nom}`} occupe={occupe} faire={() => agir(async () => { await retirer(de(p.slug)); return `${p.nom} : l’image d’origine est de retour.`; })} />}
              </div>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-16 text-4xl">Galerie</h2>
      <p className="mt-3 max-w-xl text-lg">{galerie.length ? "Les créations s’affichent sur le site dans cet ordre." : "Ajoutez vos dernières créations : elles auront leur propre partie sur l’accueil."}</p>
      <div className="mt-5 max-w-xs"><Choisir plusieurs principal texte="Ajouter des photos ou vidéos" nom="Ajouter à la galerie" occupe={occupe || !medias} recevoir={ajouter} /></div>
      <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
        {galerie.map((m, i) => (
          <li key={m.id}>
            <div className="aspect-5/7 overflow-hidden bg-muted"><Visuel media={m} alt={m.description || `Création ${i + 1}`} className="size-full object-cover" /></div>
            <Label htmlFor={`d-${m.id}`} className="mt-3 mb-1.5 text-base">Description</Label>
            <Input
              id={`d-${m.id}`}
              maxLength={160}
              defaultValue={m.description}
              placeholder="French rose, fleur 3D"
              className="h-11 bg-transparent px-3 text-base!"
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              onBlur={(e) => {
                const description = e.target.value.trim();
                if (description !== m.description) agir(async () => { await modifier(m.id, { description }); return "La description est enregistrée."; });
              }}
            />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-11" aria-label={`Avancer la création ${i + 1}`} disabled={occupe || i === 0} onClick={() => deplacer(i, i - 1)}><IconArrowLeft className="size-5" /></Button>
              <Button variant="outline" className="h-11" aria-label={`Reculer la création ${i + 1}`} disabled={occupe || i === galerie.length - 1} onClick={() => deplacer(i, i + 1)}><IconArrowRight className="size-5" /></Button>
            </div>
            <div className="mt-2"><Confirmer icone texte="Supprimer" question="Oui, supprimer" nom={`Supprimer la création ${i + 1}`} occupe={occupe} faire={() => agir(async () => { await retirer([m]); return "La création est supprimée."; })} /></div>
          </li>
        ))}
      </ul>

      <p role="status" className={message ? "fixed inset-x-0 bottom-0 z-20 border-t bg-background px-5 py-4 text-center text-lg text-primary" : "sr-only"}>{message}</p>
    </main>
  );
}

function Choisir({ texte, nom, occupe, plusieurs, principal, recevoir }: { texte: string; nom: string; occupe: boolean; plusieurs?: boolean; principal?: boolean; recevoir: (f: File[]) => void }) {
  return (
    <label className={buttonVariants({ variant: principal ? "default" : "outline", className: `${principal ? grand : petit} ${principal ? "" : "border-primary!"} w-full cursor-pointer gap-2 has-disabled:pointer-events-none has-disabled:opacity-50 has-focus-visible:outline-3 has-focus-visible:outline-ring` })}>
      <IconPhotoPlus className="size-5" />{texte}
      <input
        type="file"
        accept={FORMATS}
        multiple={plusieurs}
        disabled={occupe}
        aria-label={nom}
        className="sr-only"
        onChange={(e) => {
          const fichiers = [...(e.target.files ?? [])];
          e.target.value = "";
          if (fichiers.length) recevoir(fichiers);
        }}
      />
    </label>
  );
}

/** Deux appuis pour une action qui efface quelque chose. */
function Confirmer({ texte, question, nom, icone, occupe, faire }: { texte: string; question: string; nom: string; icone?: boolean; occupe: boolean; faire: () => void }) {
  const [sur, setSur] = useState(false);
  useEffect(() => {
    if (!sur) return;
    const t = setTimeout(() => setSur(false), 5000);
    return () => clearTimeout(t);
  }, [sur]);
  return (
    <Button variant={sur ? "default" : "ghost"} disabled={occupe} aria-label={sur ? `${question} : ${nom}` : nom} className={`w-full ${petit} px-2`} onClick={() => { if (sur) faire(); setSur(!sur); }}>
      {icone && <IconTrash className="size-5" />}{sur ? question : texte}
    </Button>
  );
}

function Cadrage({ nom, valeur, occupe, choisir, garder }: { nom: string; valeur: number; occupe: boolean; choisir: (v: number) => void; garder: (v: number) => void }) {
  const fini = (e: React.SyntheticEvent<HTMLInputElement>) => garder(Number(e.currentTarget.value));
  return (
    <label className="block">
      <span className="text-base">Cadrage</span>
      <input type="range" min={0} max={100} step={5} value={valeur} disabled={occupe} aria-label={`Cadrage : ${nom}`} className="block h-11 w-full accent-primary" onChange={(e) => choisir(Number(e.target.value))} onPointerUp={fini} onKeyUp={(e) => e.key.startsWith("Arrow") && fini(e)} />
    </label>
  );
}
