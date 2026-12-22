"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { euros, site, supplement, type Option, type Pose } from "@/lib/site";

type Etape = "formulaire" | "creneau" | "acompte";
type Client = { prenom: string; nom: string; telephone: string; email: string; insta: string };

const VIDE: Client = { prenom: "", nom: "", telephone: "", email: "", insta: "" };
const ATTENTE = 6;

/** 06 12 34 56 78 devient +33612345678, le format attendu par Calendly. */
function telephoneInternational(saisie: string) {
  const n = saisie.replace(/[^\d+]/g, "").replace(/^00/, "+");
  return n.startsWith("0") ? `+33${n.slice(1)}` : n;
}

function erreurs(c: Client) {
  const e: Partial<Record<keyof Client, string>> = {};
  if (!c.prenom.trim()) e.prenom = "Indiquez votre prénom.";
  if (!c.nom.trim()) e.nom = "Indiquez votre nom.";
  if (!/^\+\d{9,15}$/.test(telephoneInternational(c.telephone)))
    e.telephone = "Indiquez un numéro complet, par exemple 06 12 34 56 78.";
  if (!/^\S+@\S+\.\S+$/.test(c.email.trim())) e.email = "Indiquez une adresse e-mail complète.";
  return e;
}

/** Taille et option déjà choisies sur l'accueil (fiche ou tirage). */
const sansAbonnement = () => () => {};
function useParametres() {
  const q = useSyncExternalStore(sansAbonnement, () => window.location.search, () => "");
  return useMemo(() => new URLSearchParams(q), [q]);
}

export function Reservation({ pose, calendly }: { pose: Pose; calendly: string }) {
  const [etape, setEtape] = useState<Etape>("formulaire");
  const demande = useParametres();
  const [tailleChoisie, setTaille] = useState<string>();
  const [optionsChoisies, setChoix] = useState<string[]>();
  const taille = tailleChoisie ?? (pose.tailles.find((t) => t.id === demande.get("taille")) ?? pose.tailles[0])?.id;
  const choix = optionsChoisies ?? pose.options.filter((o) => o.id === demande.get("option")).map((o) => o.id);
  const [client, setClient] = useState(VIDE);
  const [erreur, setErreur] = useState<ReturnType<typeof erreurs>>({});
  const [adresse, setAdresse] = useState("");
  const titre = useRef<HTMLHeadingElement>(null);

  const pret = Boolean(calendly && (site.paypalMe || !pose.acompte));
  const retenues: Option[] = [
    ...pose.tailles.filter((t) => t.id === taille).map((t) => ({ ...t, nom: `Taille ${t.nom}` })),
    ...pose.options.filter((o) => choix.includes(o.id)),
  ];
  const extras = retenues.reduce((s, o) => s + o.prix, 0);
  const total = pose.prix === null ? null : pose.prix + extras;
  const paypal = `https://www.paypal.com/paypalme/${site.paypalMe}/${site.acompte}EUR`;

  useEffect(() => {
    if (etape !== "formulaire") titre.current?.focus();
  }, [etape]);

  useEffect(() => {
    if (etape !== "creneau") return;
    const recu = (e: MessageEvent) => {
      if (e.origin === "https://calendly.com" && e.data?.event === "calendly.event_scheduled") setEtape("acompte");
    };
    window.addEventListener("message", recu);
    return () => window.removeEventListener("message", recu);
  }, [etape]);

  function envoyer(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const e = erreurs(client);
    setErreur(e);
    const premier = Object.keys(e)[0];
    if (premier) return document.getElementById(premier)?.focus();

    const u = new URL(calendly);
    const recap = [pose.nom, ...retenues.map((o) => o.nom), total === null ? "prix selon le modèle" : `total ${total} €`];
    const params = {
      embed_domain: window.location.hostname,
      embed_type: "Inline",
      background_color: "000000",
      text_color: "fff6ea",
      primary_color: "ffe3b8",
      name: `${client.prenom.trim()} ${client.nom.trim()}`,
      first_name: client.prenom.trim(),
      last_name: client.nom.trim(),
      email: client.email.trim(),
      // Ordre des questions à respecter dans Calendly (voir README).
      a1: telephoneInternational(client.telephone),
      a2: client.insta.trim(),
      a3: recap.join(", "),
    };
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    setAdresse(u.toString());
    setEtape("creneau");
  }

  if (etape === "creneau")
    return (
      <section>
        <h2 ref={titre} tabIndex={-1} className="text-3xl outline-none md:text-4xl">Choisissez votre créneau</h2>
        <p className="mt-3 text-muted-foreground">
          Vos informations sont déjà remplies.
          {pose.acompte && ` Une fois le créneau confirmé, vous passerez au paiement de l’acompte de ${euros(site.acompte)}.`}
        </p>
        <iframe src={adresse} title="Planning Calendly" className="mt-6 h-[1050px] w-full border-0 md:h-[760px]" />
        <Button variant="outline" className="mt-4 h-11 px-5 text-base" onClick={() => setEtape("formulaire")}>
          Modifier mes choix
        </Button>
      </section>
    );

  if (etape === "acompte")
    return (
      <section>
        <h2 ref={titre} tabIndex={-1} className="text-3xl outline-none md:text-4xl">
          {pose.acompte ? "Dernière étape : l’acompte" : "Rendez-vous réservé"}
        </h2>
        {pose.acompte ? (
          <VersPaypal lien={paypal} reste={total === null ? null : total - site.acompte} />
        ) : (
          <p className="mt-4 leading-relaxed">
            Calendly vous envoie la confirmation par e-mail. Envoyez votre modèle à{" "}
            <a className="underline decoration-accent underline-offset-4" href={site.instagram}>@your_nailsk</a> pour connaître le prix.
          </p>
        )}
      </section>
    );

  const champ = (id: keyof Client, label: string, props: React.ComponentProps<"input">) => (
    <div>
      <Label htmlFor={id} className="text-base">{label}</Label>
      <Input
        id={id}
        className="mt-2 h-12 px-3 md:text-base"
        value={client[id]}
        onChange={(e) => setClient({ ...client, [id]: e.target.value })}
        aria-invalid={Boolean(erreur[id])}
        aria-describedby={erreur[id] ? `${id}-erreur` : undefined}
        {...props}
      />
      {erreur[id] && <p id={`${id}-erreur`} className="mt-2 text-destructive">{erreur[id]}</p>}
    </div>
  );

  const ligne =
    "flex min-h-13 cursor-pointer items-center gap-3 border-b py-3 has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-ring";

  return (
    <form onSubmit={envoyer} noValidate className="space-y-12">
      {pose.tailles.length > 0 && (
        <fieldset>
          <legend className="font-heading text-3xl">Taille</legend>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {pose.tailles.map((t) => (
              <label key={t.id} className="cursor-pointer rounded-md border border-input p-3 has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring">
                <input type="radio" name="taille" className="sr-only" checked={taille === t.id} onChange={() => setTaille(t.id)} />
                <span className="block text-lg">{t.nom}</span>
                <span className="block opacity-80">{supplement(t.prix)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="font-heading text-3xl">Options</legend>
        <div className="mt-2">
          {pose.options.map((o) => (
            <label key={o.id} className={ligne}>
              <input
                type="checkbox"
                className="size-5 accent-primary"
                checked={choix.includes(o.id)}
                onChange={(e) => setChoix(e.target.checked ? [...choix, o.id] : choix.filter((c) => c !== o.id))}
              />
              <span className="grow">{o.nom}</span>
              <span className="tabular-nums">{supplement(o.prix)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <dl className="space-y-2 bg-muted p-5" aria-live="polite">
        <div className="flex items-baseline justify-between text-xl">
          <dt>Total estimé</dt>
          <dd className="text-primary">{total === null ? "Selon le modèle" : euros(total)}</dd>
        </div>
        {total === null && extras !== 0 && (
          <div className="flex justify-between"><dt>Taille et options</dt><dd>{supplement(extras)}</dd></div>
        )}
        {pose.acompte && total !== null && (
          <>
            <div className="flex justify-between text-muted-foreground"><dt>Acompte PayPal, à la réservation</dt><dd>{euros(site.acompte)}</dd></div>
            <div className="flex justify-between text-muted-foreground"><dt>Reste à payer sur place</dt><dd>{euros(total - site.acompte)}</dd></div>
          </>
        )}
      </dl>

      {pret ? (
        <fieldset>
          <legend className="font-heading text-3xl">Vos informations</legend>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {champ("prenom", "Prénom", { autoComplete: "given-name", required: true })}
            {champ("nom", "Nom", { autoComplete: "family-name", required: true })}
            {champ("telephone", "Téléphone", { type: "tel", autoComplete: "tel", required: true })}
            {champ("email", "E-mail", { type: "email", autoComplete: "email", required: true })}
            <div className="sm:col-span-2">
              {champ("insta", "Votre pseudo Insta (facultatif)", { autoCapitalize: "none", spellCheck: false })}
            </div>
          </div>
          {pose.acompte && (
            <p className="mt-5 text-muted-foreground">L’acompte de {euros(site.acompte)} n’est pas remboursable.</p>
          )}
          <Button type="submit" className="mt-6 h-13 w-full text-base sm:w-auto sm:px-8">Choisir mon créneau</Button>
        </fieldset>
      ) : (
        <div>
          <p className="leading-relaxed">
            La réservation se termine sur l’agenda en ligne de Your_nailsk. Vous y choisirez à nouveau votre pose et vos options.
          </p>
          <a href={site.agendaActuel} className={buttonVariants({ className: "mt-5 h-13 w-full text-base sm:w-auto sm:px-8" })}>
            Ouvrir l’agenda
          </a>
        </div>
      )}
    </form>
  );
}

function VersPaypal({ lien, reste }: { lien: string; reste: number | null }) {
  const [secondes, setSecondes] = useState(ATTENTE);

  useEffect(() => {
    if (secondes === 0) {
      window.location.assign(lien);
      return;
    }
    const t = setTimeout(() => setSecondes(secondes - 1), 1000);
    return () => clearTimeout(t);
  }, [secondes, lien]);

  return (
    <>
      <p className="mt-4 max-w-lg leading-relaxed">
        Votre créneau est enregistré. Réglez l’acompte de {euros(site.acompte)} sur PayPal pour finaliser la réservation, en indiquant votre nom dans la note du paiement.
      </p>
      {reste !== null && <p className="mt-3 text-muted-foreground">Il restera {euros(reste)} à payer sur place.</p>}
      <a href={lien} className={buttonVariants({ className: "mt-6 h-13 w-full text-base sm:w-auto sm:px-8" })}>
        Payer l’acompte sur PayPal
      </a>
      <p className="mt-4 text-muted-foreground">Ouverture automatique de PayPal dans {secondes} s.</p>
    </>
  );
}
