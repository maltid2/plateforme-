"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconArrowLeft, IconArrowsVertical } from "@tabler/icons-react";
import { HAUTEUR, Ongle } from "@/components/ongle";
import { Button, buttonVariants } from "@/components/ui/button";
import { duree, euros, site, supplement, type Option, type Pose } from "@/lib/site";

type Etape = "ongle" | "vous" | "creneau" | "ticket";
type Client = { prenom: string; nom: string; telephone: string; email: string; insta: string };

const VIDE: Client = { prenom: "", nom: "", telephone: "", email: "", insta: "" };
const ATTENTE = 8;
/** Hauteur du bout de l'ongle dans le dessin, de la plus courte à la plus longue. */
const CRANS: Record<number, number[]> = { 0: [250], 2: [225, 100], 4: [235, 178, 118, 52] };

/** 06 12 34 56 78 devient +33612345678, le format attendu par Calendly. */
function telephoneInternational(saisie: string) {
  const n = saisie.replace(/[^\d+]/g, "").replace(/^00/, "+");
  return n.startsWith("0") ? `+33${n.slice(1)}` : n;
}

function erreurs(c: Client) {
  const e: Partial<Record<keyof Client, string>> = {};
  if (!c.prenom.trim()) e.prenom = "Indiquez votre prénom.";
  if (!c.nom.trim()) e.nom = "Indiquez votre nom.";
  if (!/^\+\d{9,15}$/.test(telephoneInternational(c.telephone))) e.telephone = "Indiquez un numéro complet, par exemple 06 12 34 56 78.";
  if (!/^\S+@\S+\.\S+$/.test(c.email.trim())) e.email = "Indiquez une adresse e-mail complète.";
  return e;
}

export function Atelier({ pose, calendly }: { pose: Pose; calendly: string }) {
  const grande = pose.options.find((o) => o.id === "l");
  const tailles: Option[] = pose.tailles.length ? pose.tailles : grande ? [{ id: "xsm", nom: "XS, S ou M", prix: 0 }, { ...grande, nom: "L" }] : [];
  const options = pose.options.filter((o) => o.id !== "l");
  const crans = CRANS[tailles.length] ?? CRANS[4];

  const [etape, setEtape] = useState<Etape>("ongle");
  const [cran, setCran] = useState(0);
  const [tire, setTire] = useState<number>();
  const [choix, setChoix] = useState<string[]>([]);
  const [client, setClient] = useState(VIDE);
  const [erreur, setErreur] = useState<ReturnType<typeof erreurs>>({});
  const [adresse, setAdresse] = useState("");
  const scene = useRef<HTMLDivElement>(null);
  const titre = useRef<HTMLHeadingElement>(null);

  const pret = Boolean(calendly && (site.paypalMe || !pose.acompte));
  const taille = tailles[cran];
  const retenues: Option[] = [...(taille ? [{ ...taille, nom: `Taille ${taille.nom}` }] : []), ...options.filter((o) => choix.includes(o.id))];
  const extras = retenues.reduce((s, o) => s + o.prix, 0);
  const total = pose.prix === null ? null : pose.prix + extras;
  const affiche = total === null ? (extras ? `Selon le modèle, ${supplement(extras)}` : "Selon le modèle") : euros(total);
  const paypal = `https://www.paypal.com/paypalme/${site.paypalMe}/${site.acompte}EUR`;

  useEffect(() => {
    if (etape !== "ongle") titre.current?.focus();
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [etape]);

  useEffect(() => {
    if (etape !== "creneau") return;
    const recu = (e: MessageEvent) => {
      if (e.origin === "https://calendly.com" && e.data?.event === "calendly.event_scheduled") setEtape("ticket");
    };
    window.addEventListener("message", recu);
    return () => window.removeEventListener("message", recu);
  }, [etape]);

  /** Position du doigt convertie en hauteur dans le dessin. */
  function hauteur(e: React.PointerEvent) {
    const r = scene.current!.getBoundingClientRect();
    const y = ((e.clientY - r.top) / r.height) * HAUTEUR;
    return Math.max(crans[crans.length - 1], Math.min(crans[0], y));
  }
  const plusProche = (y: number) => crans.reduce((m, c, i) => (Math.abs(c - y) < Math.abs(crans[m] - y) ? i : m), 0);

  function reserver(ev: React.FormEvent) {
    ev.preventDefault();
    const e = erreurs(client);
    setErreur(e);
    const premier = Object.keys(e)[0];
    if (premier) return document.getElementById(premier)?.focus();
    const u = new URL(calendly);
    const params = {
      embed_domain: window.location.hostname,
      embed_type: "Inline",
      background_color: "0c0705",
      text_color: "ffe9c2",
      primary_color: "e9b95b",
      name: `${client.prenom.trim()} ${client.nom.trim()}`,
      first_name: client.prenom.trim(),
      last_name: client.nom.trim(),
      email: client.email.trim(),
      // Ordre des questions à respecter dans Calendly (voir README).
      a1: telephoneInternational(client.telephone),
      a2: client.insta.trim(),
      a3: [pose.nom, ...retenues.map((o) => o.nom), total === null ? "prix selon le modèle" : `total ${total} €`].join(", "),
    };
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    setAdresse(u.toString());
    setEtape("creneau");
  }

  const trou = (id: keyof Client, nom: string, props: React.ComponentProps<"input"> = {}) => (
    <input
      id={id}
      className="trou"
      aria-label={nom}
      placeholder={nom.toLowerCase()}
      value={client[id]}
      onChange={(e) => {
        setClient({ ...client, [id]: e.target.value });
        setErreur({ ...erreur, [id]: undefined });
      }}
      aria-invalid={Boolean(erreur[id])}
      aria-describedby={erreur[id] ? "erreurs" : undefined}
      {...props}
    />
  );

  const precedente: Partial<Record<Etape, Etape>> = { vous: "ongle", creneau: "vous" };
  const retour = precedente[etape];

  return (
    <main className="flex min-h-svh flex-col" style={{ background: "radial-gradient(90% 60% at 50% 30%, #4a2c12, #0c0705 75%)" }}>
      <div key={etape} aria-hidden className="rideau">
        {Array.from({ length: 6 }, (_, i) => <span key={i} style={{ "--i": i } as React.CSSProperties} />)}
      </div>

      <div className="flex items-center justify-between gap-3 px-3 pt-3 lg:px-8 lg:pt-6">
        {retour ? (
          <Button variant="ghost" className="h-11 gap-2 px-2 text-base!" onClick={() => setEtape(retour)}><IconArrowLeft className="size-5" />Retour</Button>
        ) : (
          <Link href="/" className="flex h-11 items-center gap-2 px-2"><IconArrowLeft className="size-5" />Accueil</Link>
        )}
        <p className="px-2 text-right font-medium">{pose.nom}, {duree(pose.minutes)}</p>
      </div>

      {etape === "ongle" && (
        <div className="grid grow lg:grid-cols-2">
          <div className="flex justify-center overflow-hidden pt-2 lg:items-end">
            <div
              ref={scene}
              className={`relative h-[42svh] min-h-[290px] select-none max-lg:-translate-x-8 lg:h-[84svh] ${tailles.length ? "cursor-ns-resize touch-none" : ""}`}
              style={{ aspectRatio: `300 / ${HAUTEUR}` }}
              onPointerDown={(e) => {
                if (!tailles.length || (e.target as HTMLElement).closest("label")) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setTire(hauteur(e));
              }}
              onPointerMove={(e) => {
                if (tire === undefined) return;
                const y = hauteur(e);
                setTire(y);
                setCran(plusProche(y));
              }}
              onPointerUp={() => setTire(undefined)}
              onPointerCancel={() => setTire(undefined)}
            >
              <Ongle slug={pose.slug} bout={tire ?? crans[cran]} amande={choix.includes("amande")} choix={choix} />
              {tailles.length > 0 && (
                <>
                  <span aria-hidden className="pointer-events-none absolute left-1/2 grid size-11 -translate-x-1/2 -translate-y-full place-items-center bg-primary text-primary-foreground" style={{ top: `calc(${((tire ?? crans[cran]) / HAUTEUR) * 100}% - 8px)`, transition: tire === undefined ? "top .3s" : undefined }}>
                    <IconArrowsVertical className="size-6" />
                  </span>
                  <fieldset className="absolute inset-y-0 left-[88%]">
                    <legend className="sr-only">Taille</legend>
                    {tailles.map((t, i) => (
                      <label key={t.id} className="absolute flex min-h-11 -translate-y-1/2 cursor-pointer items-center gap-2 whitespace-nowrap has-focus-visible:outline-3 has-focus-visible:outline-ring" style={{ top: `${(crans[i] / HAUTEUR) * 100}%` }}>
                        <input type="radio" name="taille" className="sr-only" checked={cran === i} onChange={() => setCran(i)} />
                        <span aria-hidden className={`h-0.5 bg-foreground transition-all ${cran === i ? "w-8" : "w-4"}`} />
                        <span className={cran === i ? "bg-rose px-2 py-1 font-semibold text-noir" : ""}>
                          {t.nom === "XS, S ou M" ? "XS à M" : t.nom}{t.prix ? ` ${supplement(t.prix)}` : ""}
                        </span>
                      </label>
                    ))}
                  </fieldset>
                </>
              )}
            </div>
          </div>

          <div className="z-10 flex flex-col justify-end border-t bg-background px-5 pt-5 pb-5 lg:justify-center lg:border-0 lg:bg-transparent lg:px-10">
            <h1 className="text-5xl lg:text-[clamp(4rem,6.6vw,7.5rem)]"><span className="dore">{tailles.length ? "Tirez sur l’ongle" : "Créez votre ongle"}</span></h1>
            <p className="mt-2 lg:mt-5 lg:text-lg">{tailles.length ? "Choisissez la longueur, puis touchez les options à ajouter." : "Touchez les options à ajouter."}</p>
            {options.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Options">
                {options.map((o) => {
                  const mis = choix.includes(o.id);
                  return (
                    <button key={o.id} type="button" aria-pressed={mis} onClick={() => setChoix(mis ? choix.filter((c) => c !== o.id) : [...choix, o.id])} className={`min-h-11 border-2 px-3 text-left transition-transform active:scale-95 ${mis ? "border-rose bg-rose text-noir" : "border-primary"}`}>
                      {COURT[o.id] ?? o.nom} {o.prix ? supplement(o.prix) : ""}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="sticky bottom-0 -mx-5 mt-2 flex items-center justify-between gap-4 bg-background px-5 py-3 lg:static lg:mx-0 lg:mt-8 lg:bg-transparent lg:px-0">
              <p aria-live="polite" className={`font-heading leading-none font-bold text-rose ${total === null ? "text-3xl lg:text-5xl" : "text-6xl lg:text-8xl"}`}>{affiche}</p>
              {pret ? (
                <Button className="h-14 px-7 text-lg!" onClick={() => setEtape("vous")}>Continuer</Button>
              ) : (
                <a href={site.agendaActuel} className={buttonVariants({ className: "h-14 px-6 text-lg!" })}>Ouvrir l’agenda</a>
              )}
            </div>
            <p className="mt-1 text-sm lg:text-base">
              Dessin indicatif. {pret ? pose.acompte && `Acompte de ${euros(site.acompte)} à la réservation, non remboursable.` : "Vous choisirez à nouveau la pose et les options sur l’agenda en ligne."}
            </p>
          </div>
        </div>
      )}

      {etape === "vous" && (
        <form onSubmit={reserver} noValidate className="mx-auto flex w-full max-w-5xl grow flex-col justify-between gap-8 px-5 pt-8 pb-5 lg:justify-center lg:gap-14">
          <div>
            <h1 ref={titre} tabIndex={-1} className="sr-only">Vos informations</h1>
            <p className="font-heading text-[2.05rem] leading-[1.45] font-bold lg:text-6xl lg:leading-[1.4]">
              Je m’appelle {trou("prenom", "Prénom", { autoComplete: "given-name", required: true })} {trou("nom", "Nom", { autoComplete: "family-name", required: true })}. Mon numéro, c’est le{" "}
              {trou("telephone", "Téléphone", { type: "tel", autoComplete: "tel", required: true })} et mon <span className="whitespace-nowrap">e-mail</span>{" "}
              {trou("email", "E-mail", { type: "email", className: "trou text-[0.8em]", autoComplete: "email", required: true })}. Sur Insta, je suis{" "}
              {trou("insta", "Pseudo (facultatif)", { autoCapitalize: "none", spellCheck: false })}.
            </p>
            {Object.values(erreur).some(Boolean) && (
              <ul id="erreurs" role="alert" className="mt-6 space-y-1 bg-[#ffe9c2] p-4 font-medium text-destructive">
                {Object.values(erreur).filter(Boolean).map((m) => <li key={m}>{m}</li>)}
              </ul>
            )}
          </div>
          <Button type="submit" className="h-14 w-full text-lg! lg:w-fit lg:px-10">Choisir mon créneau</Button>
        </form>
      )}

      {etape === "creneau" && (
        <div className="flex grow flex-col pt-4">
          <h1 ref={titre} tabIndex={-1} className="px-5 text-5xl outline-none lg:px-10 lg:pb-3 lg:text-8xl">Quel jour ?</h1>
          <p className="px-5 pt-2 pb-5 lg:px-10">Vos informations sont déjà remplies.{pose.acompte && ` Ensuite, il restera l’acompte de ${euros(site.acompte)}.`}</p>
          <iframe src={adresse} title="Planning Calendly" className="min-h-[1000px] w-full grow border-0 bg-background lg:min-h-[720px]" />
        </div>
      )}

      {etape === "ticket" && (
        <div className="mx-auto w-full max-w-md grow px-5 pt-6 pb-8">
          <h1 ref={titre} tabIndex={-1} className="pb-6 text-6xl outline-none">{pose.acompte ? "C’est presque réservé" : "C’est réservé"}</h1>
          <Ticket pose={pose} lignes={retenues} total={total} lien={paypal} prenom={client.prenom} />
        </div>
      )}
    </main>
  );
}

function Ticket({ pose, lignes, total, lien, prenom }: { pose: Pose; lignes: Option[]; total: number | null; lien: string; prenom: string }) {
  const [secondes, setSecondes] = useState(ATTENTE);
  const [arrache, setArrache] = useState(false);

  useEffect(() => {
    if (!pose.acompte || arrache) return;
    const t = setTimeout(() => (secondes > 1 ? setSecondes(secondes - 1) : setArrache(true)), 1000);
    return () => clearTimeout(t);
  }, [secondes, arrache, pose.acompte]);

  useEffect(() => {
    if (!arrache) return;
    const t = setTimeout(() => window.location.assign(lien), 650);
    return () => clearTimeout(t);
  }, [arrache, lien]);

  const rang = "flex justify-between gap-4 py-1.5";
  return (
    <>
      <div className="fente-imprimante" />
      <div className="sortie">
        <div className={`ticket ${arrache ? "ticket-arrache" : ""}`}>
          <p className="font-heading text-3xl font-bold">Your_nailsk</p>
          <p className="mt-1">Rendez-vous de {prenom}</p>
          <dl className="mt-4 border-t-2 border-dashed border-current pt-3">
            <div className={rang}><dt>{pose.nom}</dt><dd>{pose.prix === null ? "Selon le modèle" : euros(pose.prix)}</dd></div>
            {lignes.map((l) => <div key={l.id} className={rang}><dt>{l.nom}</dt><dd>{supplement(l.prix)}</dd></div>)}
            {total !== null && (
              <div className="mt-3 border-t-2 border-dashed border-current pt-3">
                <div className={rang}><dt>Total estimé</dt><dd>{euros(total)}</dd></div>
                <div className={rang}><dt>Reste à payer sur place</dt><dd>{euros(total - site.acompte)}</dd></div>
                <div className="flex items-end justify-between gap-4 pt-3 font-heading font-bold"><dt className="text-2xl">Acompte à régler</dt><dd className="text-6xl leading-none">{euros(site.acompte)}</dd></div>
              </div>
            )}
          </dl>
        </div>
      </div>
      {pose.acompte ? (
        <>
          <Button className="h-14 w-full text-lg!" disabled={arrache} onClick={() => setArrache(true)}>Payer l’acompte sur PayPal</Button>
          <p className="mt-3">Indiquez votre nom dans la note du paiement. PayPal s’ouvre tout seul dans {secondes} s.</p>
        </>
      ) : (
        <p className="text-lg leading-relaxed">Calendly vous envoie la confirmation par e-mail. Envoyez votre modèle à <a className="underline" href={site.instagram}>@your_nailsk</a> pour connaître le prix.</p>
      )}
    </>
  );
}

const COURT: Record<string, string> = { amande: "Amande ou stiletto", milk: "Résine milk", fleur: "Fleur 3D", art1: "Nail art niveau 1" };
