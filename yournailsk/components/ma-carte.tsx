"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconArrowLeft } from "@tabler/icons-react";
import { renderSVG } from "uqr";
import { Recto, Verso } from "@/components/cartes";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CASES, creerCarte, lienTampon, MODELES, retenir, retenue, voirCarte, type Carte, type Modele } from "@/lib/fidelite";
import { adminActif } from "@/lib/medias";
import { site } from "@/lib/site";
import { telephoneInternational, telephoneValide } from "@/lib/telephone";

/** La carte d'une cliente, ouverte avec son lien personnel (/carte/?c=…), ou le formulaire pour en créer une. */
export function MaCarte() {
  const [id, setId] = useState<string | null>();

  useEffect(() => {
    const image = requestAnimationFrame(() => {
      const lien = new URLSearchParams(window.location.search).get("c") || retenue();
      if (lien) ouvrir(lien);
      else setId(null);
    });
    return () => cancelAnimationFrame(image);
  }, []);

  /** Le lien reste dans la barre d'adresse : c'est lui qui part sur l'écran d'accueil. */
  function ouvrir(lien: string) {
    window.history.replaceState(null, "", `/carte/?c=${encodeURIComponent(lien)}`);
    setId(lien);
  }
  function oublier() {
    retenir(null);
    window.history.replaceState(null, "", "/carte/");
    setId(null);
  }

  return (
    <main className="mx-auto max-w-lg px-5 pt-3 pb-16">
      <Link href="/" className="inline-flex min-h-12 items-center gap-2"><IconArrowLeft className="size-5" />Accueil</Link>
      {!adminActif ? <><h1 className="titre mt-4">Bientôt <em className="accent">prête.</em></h1><p className="mt-4 text-lg">Les cartes de fidélité arrivent très vite.</p></>
        : id ? <Affichage key={id} id={id} oublier={oublier} />
        : id === null && <Creation creee={(nouvelle) => { retenir(nouvelle); ouvrir(nouvelle); }} />}
    </main>
  );
}

function Creation({ creee }: { creee: (id: string) => void }) {
  const [modele, setModele] = useState<Modele>("bordeaux");
  const [prenom, setPrenom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [essaye, setEssaye] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  const sansPrenom = essaye && !prenom.trim();
  const sansTelephone = essaye && !telephoneValide(telephone);

  async function creer(e: React.FormEvent) {
    e.preventDefault();
    setEssaye(true);
    setErreur("");
    if (!prenom.trim()) return document.getElementById("prenom")?.focus();
    if (!telephoneValide(telephone)) return document.getElementById("telephone")?.focus();
    setOccupe(true);
    try {
      creee(await creerCarte(prenom.trim(), telephoneInternational(telephone), modele));
    } catch (x) {
      setErreur(x instanceof TypeError ? "Pas de connexion. Vérifiez Internet, puis réessayez." : (x as Error).message);
      setOccupe(false);
    }
  }

  return (
    <form onSubmit={creer} noValidate>
      <h1 className="titre mt-2">Ma <em className="accent">carte.</em></h1>
      <div className="carte mx-auto mt-6"><span className="carte-dedans block"><Recto modele={modele} nom={prenom.trim() || undefined} /></span></div>
      <fieldset className="mt-6 grid grid-cols-2 gap-3">
        <legend className="sr-only">Modèle de la carte</legend>
        {MODELES.map((m) => (
          <label key={m.id} className="relative flex h-13 cursor-pointer items-center justify-center border-[1.5px] border-primary text-lg has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring">
            <input type="radio" name="modele" className="sr-only" checked={modele === m.id} onChange={() => setModele(m.id)} />{m.nom}
          </label>
        ))}
      </fieldset>
      <Label htmlFor="prenom" className="mt-6 mb-2 text-base">Prénom</Label>
      <Input id="prenom" autoComplete="given-name" maxLength={40} className="h-13 bg-transparent px-4 text-lg!" value={prenom} onChange={(e) => setPrenom(e.target.value)} aria-invalid={sansPrenom} aria-describedby="prenom-erreur" />
      <p id="prenom-erreur" className="min-h-6 pt-1 text-primary">{sansPrenom && "Indiquez votre prénom."}</p>
      <Label htmlFor="telephone" className="mt-2 mb-2 text-base">Téléphone</Label>
      <Input id="telephone" type="tel" autoComplete="tel" className="h-13 bg-transparent px-4 text-lg!" value={telephone} onChange={(e) => setTelephone(e.target.value)} aria-invalid={sansTelephone} aria-describedby="telephone-erreur" />
      <p id="telephone-erreur" className="min-h-6 pt-1 text-primary">{sansTelephone && "Indiquez un numéro complet, par exemple 06 12 34 56 78."}</p>
      <Button type="submit" disabled={occupe} className="mt-2 h-14 w-full text-lg!">Créer ma carte</Button>
      <p role="alert" className="min-h-6 pt-2 text-primary">{erreur}</p>
      <p className="mt-2 text-pretty">Votre prénom et votre numéro servent seulement à gérer votre carte. Pour la faire supprimer, écrivez à <a className="underline underline-offset-4" href={`mailto:${site.email}`}>{site.email}</a>.</p>
    </form>
  );
}

function Affichage({ id, oublier }: { id: string; oublier: () => void }) {
  const [carte, setCarte] = useState<Carte | null>();
  const [souci, setSouci] = useState(false);
  const [dos, setDos] = useState(true);

  // La carte se relit toute seule tant qu'elle est à l'écran : le tampon apparaît pendant le rendez-vous.
  useEffect(() => {
    let fini = false;
    const lire = () => {
      if (document.hidden) return;
      voirCarte(id).then(
        (c) => { if (!fini) { setCarte(c); setSouci(false); if (c) retenir(id); } },
        () => { if (!fini) setSouci(true); },
      );
    };
    lire();
    const t = setInterval(lire, 6000);
    document.addEventListener("visibilitychange", lire);
    return () => { fini = true; clearInterval(t); document.removeEventListener("visibilitychange", lire); };
  }, [id]);

  if (carte === undefined) return <p role="status" className="mt-10 text-lg">{souci ? "Pas de connexion pour le moment. Votre carte s’affichera dès qu’elle revient." : "Ouverture de votre carte."}</p>;
  if (carte === null)
    return (
      <>
        <h1 className="titre mt-4">Carte <em className="accent">introuvable.</em></h1>
        <p className="mt-4 text-lg">Ce lien n’ouvre aucune carte. Demandez votre lien au prochain rendez-vous, ou créez une nouvelle carte.</p>
        <Button className="mt-6 h-14 w-full text-lg!" onClick={oublier}>Créer une carte</Button>
      </>
    );

  const pleine = carte.tampons === CASES;
  const reste = CASES - carte.tampons;
  return (
    <>
      <h1 className="titre mt-2">{pleine ? <>Carte <em className="accent">pleine !</em></> : <>Bonjour <em className="accent">{carte.prenom}.</em></>}</h1>
      <p role="status" className="mt-3 text-lg">{pleine ? `${site.cadeau}. Montrez votre carte au prochain rendez-vous.` : `${carte.tampons} tampon${carte.tampons > 1 ? "s" : ""} sur ${CASES}. Encore ${reste} pose${reste > 1 ? "s" : ""} avant votre cadeau.`}</p>
      <button type="button" aria-pressed={dos} aria-label={dos ? "Voir le devant de la carte" : "Voir les tampons"} onClick={() => setDos(!dos)} className="carte mx-auto mt-6 block rounded-2xl">
        <span className="carte-dedans block"><Recto modele={carte.modele} nom={carte.prenom} numero={carte.numero} /><Verso tampons={carte.tampons} /></span>
      </button>
      <div className="mx-auto mt-8 w-64 border-[1.5px] border-primary p-3" role="img" aria-label="QR code de votre carte" dangerouslySetInnerHTML={{ __html: renderSVG(lienTampon(carte.numero), { border: 2 }) }} />
      <p className="mx-auto mt-4 max-w-xs text-center text-lg">Montrez ce code à la fin du rendez-vous pour recevoir votre tampon.</p>
      <Link href="/#poses" className={buttonVariants({ className: "mt-8 h-14 w-full text-lg!" })}>Réserver ma prochaine pose</Link>
      <h2 className="mt-12 text-3xl">Gardez-la sur votre téléphone</h2>
      <ul className="mt-4 space-y-3 text-lg leading-snug">
        <li><strong className="font-semibold">iPhone, dans Safari :</strong> touchez Partager, puis « Sur l’écran d’accueil ».</li>
        <li><strong className="font-semibold">Android, dans Chrome :</strong> touchez le menu ⋮, puis « Ajouter à l’écran d’accueil ».</li>
      </ul>
      <p className="mt-5">Ce lien est personnel. Si vous le perdez, demandez-le au prochain rendez-vous : vos tampons sont gardés.</p>
    </>
  );
}
