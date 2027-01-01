"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconArrowLeft, IconArrowsVertical } from "@tabler/icons-react";
import { Badge } from "@/components/badge";
import { COULEURS, HAUTEUR, MOTIFS, Ongle, type Couleur, type Motif } from "@/components/ongle";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { duree, euros, site, supplement, type Option, type Pose } from "@/lib/site";
import { telephoneInternational, telephoneValide } from "@/lib/telephone";

type Etape = "ongle" | "vous" | "creneau" | "ticket";
type Client = { prenom: string; nom: string; telephone: string; email: string; insta: string };

const VIDE: Client = { prenom: "", nom: "", telephone: "", email: "", insta: "" };
const ATTENTE = 8;
/** Hauteur du bout de l'ongle dans le dessin, de la plus courte à la plus longue. */
const CRANS: Record<number, number[]> = { 0: [250], 2: [225, 100], 4: [235, 178, 118, 52] };

function erreurs(c: Client) {
  const e: Partial<Record<keyof Client, string>> = {};
  if (!c.prenom.trim()) e.prenom = "Indiquez votre prénom.";
  if (!c.nom.trim()) e.nom = "Indiquez votre nom.";
  if (!telephoneValide(c.telephone)) e.telephone = "Indiquez un numéro complet, par exemple 06 12 34 56 78.";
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
  const [voulu, setVoulu] = useState<Motif>(DEPART[pose.slug] ?? "french");
  const [couleur, setCouleur] = useState<Couleur>();
  const [client, setClient] = useState(VIDE);
  const [erreur, setErreur] = useState<ReturnType<typeof erreurs>>({});
  const [adresse, setAdresse] = useState("");
  const scene = useRef<HTMLDivElement>(null);
  const titre = useRef<HTMLHeadingElement>(null);

  // Le motif se choisit quand la prestation comprend une déco ; son modèle exact se confirme au rendez-vous.
  const deco = pose.slug in DEPART || choix.includes("art1");
  const motif: Motif | undefined = deco ? voulu : undefined;
  const pret = Boolean(calendly && (site.paypalMe || !pose.acompte));
  const taille = tailles[cran];
  const retenues: Option[] = [...(taille ? [{ ...taille, nom: `Taille ${taille.nom}` }] : []), ...options.filter((o) => choix.includes(o.id))];
  const extras = retenues.reduce((s, o) => s + o.prix, 0);
  const total = pose.prix === null ? null : pose.prix + extras;
  const affiche = total === null ? (extras ? `Selon le modèle, ${supplement(extras)}` : "Selon le modèle") : euros(total);
  const paypal = `https://www.paypal.com/paypalme/${site.paypalMe}/${site.acompte}EUR`;

  // La machine à sous envoie ici avec le motif tiré au sort.
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get("motif");
    if (!m || !(m in MOTIFS)) return;
    const image = requestAnimationFrame(() => setVoulu(m as Motif));
    return () => cancelAnimationFrame(image);
  }, []);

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
      background_color: "ffffff",
      text_color: "3a0814",
      primary_color: "951745",
      name: `${client.prenom.trim()} ${client.nom.trim()}`,
      first_name: client.prenom.trim(),
      last_name: client.nom.trim(),
      email: client.email.trim(),
      // Ordre des questions à respecter dans Calendly (voir README).
      a1: telephoneInternational(client.telephone),
      a2: client.insta.trim(),
      a3: [pose.nom, ...retenues.map((o) => o.nom), ...(motif ? [`Motif ${MOTIFS[motif].toLowerCase()}`] : []), ...(couleur ? [`Couleur ${COULEURS[couleur].nom.toLowerCase()}`] : []), total === null ? "prix selon le modèle" : `total ${total} €`].join(", "),
    };
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    setAdresse(u.toString());
    setEtape("creneau");
  }

  const champ = (id: keyof Client, nom: string, props: React.ComponentProps<"input"> = {}) => (
    <div>
      <div className="flex items-end gap-2">
        <Label htmlFor={id} className="w-18 shrink-0 pb-1.5 sm:w-24 font-(family-name:--font-ticket) text-base font-bold uppercase">{nom}</Label>
        <Input
          id={id}
          className="ecrit h-12 min-w-0 rounded-none border-0 border-b-2 border-foreground/60 bg-transparent px-1 text-[1.1rem]! sm:text-xl! shadow-none focus-visible:border-primary focus-visible:ring-0 aria-invalid:border-primary aria-invalid:ring-0"
          value={client[id]}
          onChange={(e) => {
            setClient({ ...client, [id]: e.target.value });
            setErreur({ ...erreur, [id]: undefined });
          }}
          aria-invalid={Boolean(erreur[id])}
          aria-describedby={erreur[id] ? `${id}-erreur` : undefined}
          {...props}
        />
      </div>
      {erreur[id] && <p id={`${id}-erreur`} className="mt-1 font-medium text-primary">{erreur[id]}</p>}
    </div>
  );

  const precedente: Partial<Record<Etape, Etape>> = { vous: "ongle", creneau: "vous" };
  const retour = precedente[etape];

  return (
    <main className={`flex min-h-svh flex-col overflow-x-clip ${etape === "vous" ? "table-papier" : etape === "ticket" ? "bg-(--rose)" : ""}`}>
      <div className="flex items-center justify-between gap-3 px-3 pt-3 lg:px-8 lg:pt-6">
        {retour ? (
          <Button variant="ghost" className="h-11 gap-2 px-2 text-base!" onClick={() => setEtape(retour)}><IconArrowLeft className="size-5" />Retour</Button>
        ) : (
          <Link href="/" className="flex h-11 items-center gap-2 px-2"><IconArrowLeft className="size-5" />Accueil</Link>
        )}
        <p className="px-2 text-right font-medium">{pose.nom}, {duree(pose.minutes)}</p>
      </div>

      {etape === "ongle" && (
        <div className="grid grow grid-cols-[minmax(0,1fr)] lg:grid-cols-2 lg:items-start">
          <div className="flex justify-center overflow-hidden pt-2 lg:sticky lg:top-0 lg:h-[calc(100svh-4.3rem)] lg:items-end">
            <div
              ref={scene}
              className={`relative h-[42svh] min-h-[290px] select-none max-lg:-translate-x-8 lg:h-[82svh] ${tailles.length ? "cursor-ns-resize touch-none" : ""}`}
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
              <Ongle slug={pose.slug} bout={tire ?? crans[cran]} amande={choix.includes("amande")} choix={choix} motif={motif} couleur={couleur} />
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
                        <span className={cran === i ? "bg-primary px-2 py-1 font-semibold text-primary-foreground" : ""}>
                          {t.nom === "XS, S ou M" ? "XS à M" : t.nom}{t.prix ? ` ${supplement(t.prix)}` : ""}
                        </span>
                      </label>
                    ))}
                  </fieldset>
                </>
              )}
            </div>
          </div>

          <div className="z-10 flex flex-col justify-end border-t bg-background px-5 pt-5 pb-5 lg:min-h-[calc(100svh-4.3rem)] lg:justify-center lg:border-0 lg:bg-transparent lg:px-10">
            <h1 className="text-5xl lg:text-[clamp(3.5rem,5vw,6rem)]">{tailles.length ? "Tirez" : "Créez"} <em className="accent">{tailles.length ? "sur l’ongle." : "votre ongle."}</em></h1>
            <p className="mt-2 lg:mt-3 lg:text-lg">{tailles.length ? `Choisissez la longueur, la couleur${deco ? ", le motif," : ""} puis les options.` : "Choisissez la couleur, puis les options."}</p>
            <div className="mt-4" role="radiogroup" aria-label="Couleur souhaitée">
              <p aria-hidden className="mb-2 font-medium">Couleur souhaitée : <span className="text-primary">{couleur ? COULEURS[couleur].nom : "celle du modèle"}</span></p>
              <div className="couleurs">
                {[undefined, ...(Object.keys(COULEURS) as Couleur[])].map((c) => (
                  <label key={c ?? "modele"} className="group/couleur relative block size-11 shrink-0 cursor-pointer">
                    <input type="radio" name="couleur" className="sr-only" aria-label={c ? COULEURS[c].nom : "Celle du modèle"} checked={couleur === c} onChange={() => setCouleur(c)} />
                    <span className={`pastille ${c ? "" : "pastille-modele"}`} style={c && { backgroundColor: COULEURS[c].teinte }} />
                  </label>
                ))}
              </div>
            </div>
            {deco && (
              <div className="mt-4" role="radiogroup" aria-label="Motif souhaité">
                <p aria-hidden className="mb-2 font-medium">Motif souhaité</p>
                <div className="motifs">
                  {(Object.keys(MOTIFS) as Motif[]).map((m) => (
                    <label key={m} className="group/motif relative w-17 shrink-0 cursor-pointer text-center text-sm lg:w-[3.3rem]">
                      <input type="radio" name="motif" className="sr-only" checked={voulu === m} onChange={() => setVoulu(m)} />
                      <span className="block overflow-hidden border-2 border-transparent bg-muted p-1 group-has-checked/motif:border-primary group-has-focus-visible/motif:outline-3 group-has-focus-visible/motif:outline-ring"><Ongle slug={pose.slug} bout={120} amande choix={[]} motif={m} vignette /></span>
                      <span className="mt-1 block group-has-checked/motif:font-semibold">{MOTIFS[m]}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            {options.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Options">
                {options.map((o) => {
                  const mis = choix.includes(o.id);
                  return (
                    <button key={o.id} type="button" aria-pressed={mis} onClick={() => setChoix(mis ? choix.filter((c) => c !== o.id) : [...choix, o.id])} className={`min-h-11 border-2 px-3 text-left transition-transform active:scale-95 ${mis ? "border-primary bg-primary text-primary-foreground" : "border-primary"}`}>
                      {COURT[o.id] ?? o.nom} {o.prix ? supplement(o.prix) : ""}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="sticky bottom-0 -mx-5 mt-2 flex items-center justify-between gap-4 bg-background px-5 py-3 lg:static lg:mx-0 lg:mt-4 lg:bg-transparent lg:px-0">
              <p aria-live="polite" className={`font-heading leading-none text-primary ${total === null ? "text-3xl lg:text-5xl" : "text-6xl lg:text-7xl"}`}>{affiche}</p>
              {pret ? (
                <Button className="h-14 px-7 text-lg!" onClick={() => setEtape("vous")}>Continuer</Button>
              ) : (
                <a href={site.agendaActuel} className={buttonVariants({ className: "h-14 px-6 text-lg!" })}>Ouvrir l’agenda</a>
              )}
            </div>
            <p className="mt-1 text-sm lg:text-base">
              Dessin indicatif, couleur{deco && " et motif"} à confirmer au rendez-vous. {pret ? pose.acompte && `Acompte de ${euros(site.acompte)} à la réservation, non remboursable.` : "Vous choisirez à nouveau la pose et les options sur l’agenda en ligne."}
            </p>
          </div>
        </div>
      )}

      {etape === "vous" && (
        <form onSubmit={reserver} noValidate className="mx-auto flex w-full max-w-xl grow flex-col px-4 pt-5 pb-8 lg:justify-center">
          <h1 ref={titre} tabIndex={-1} className="text-center text-5xl outline-none lg:text-7xl">Vos <em className="accent">informations.</em></h1>
          <Badge photo={pose.photo} alt={pose.alt} cadrage={pose.cadrage} nom={pose.nom}>
            {champ("prenom", "Prénom", { autoComplete: "given-name", required: true })}
            {champ("nom", "Nom", { autoComplete: "family-name", required: true })}
            {champ("telephone", "Tél.", { type: "tel", autoComplete: "tel", required: true })}
            {champ("email", "E-mail", { type: "email", autoComplete: "email", required: true })}
            {champ("insta", "Insta", { autoCapitalize: "none", spellCheck: false, placeholder: "facultatif" })}
          </Badge>
          <Button type="submit" className="mt-8 h-14 w-full text-lg!">Choisir mon créneau</Button>
        </form>
      )}

      {etape === "creneau" && (
        <div className="flex grow flex-col pt-4">
          <h1 ref={titre} tabIndex={-1} className="px-5 text-5xl outline-none lg:px-10 lg:pb-3 lg:text-8xl">Quel <em className="accent">jour ?</em></h1>
          <p className="px-5 pt-2 pb-5 lg:px-10">Vos informations sont déjà remplies.{pose.acompte && ` Ensuite, il restera l’acompte de ${euros(site.acompte)}.`}</p>
          <iframe src={adresse} title="Planning Calendly" className="min-h-[1000px] w-full grow border-0 bg-background lg:min-h-[720px]" />
        </div>
      )}

      {etape === "ticket" && (
        <div className="mx-auto w-full max-w-md grow px-5 pt-6 pb-8">
          <h1 ref={titre} tabIndex={-1} className="pb-6 text-6xl text-white outline-none">{pose.acompte ? "C’est presque" : "C’est"} <em className="font-medium italic">réservé.</em></h1>
          <Ticket motif={motif} couleur={couleur} pose={pose} lignes={retenues} total={total} lien={paypal} prenom={client.prenom} />
        </div>
      )}
    </main>
  );
}

function Ticket({ pose, motif, couleur, lignes, total, lien, prenom }: { pose: Pose; motif?: Motif; couleur?: Couleur; lignes: Option[]; total: number | null; lien: string; prenom: string }) {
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

  const rang = "flex justify-between gap-4 py-1";
  return (
    <>
      <div className="fente-imprimante" />
      <div className="sortie">
        <div className={`ticket ${arrache ? "ticket-arrache" : ""}`}>
          <p className="text-center text-2xl leading-tight">Réservation<br />de {prenom}</p>
          <p aria-hidden className="mx-auto mt-3 grid size-9 place-items-center rounded-full bg-current"><span className="text-xs font-bold text-white">YN</span></p>
          <dl className="mt-5">
            <div className={rang}><dt>{pose.nom}</dt><dd className="shrink-0">{pose.prix === null ? "Sur modèle" : euros(pose.prix)}</dd></div>
            {lignes.map((l) => <div key={l.id} className={rang}><dt>{l.nom}</dt><dd className="shrink-0">{supplement(l.prix)}</dd></div>)}
            {motif && <div className={rang}><dt>Motif souhaité</dt><dd className="text-right">{MOTIFS[motif]}</dd></div>}
            {couleur && <div className={rang}><dt>Couleur souhaitée</dt><dd className="text-right">{COULEURS[couleur].nom}</dd></div>}
            {total !== null && (
              <>
                <div className={`${rang} mt-4 text-2xl`}><dt>Total</dt><dd>{euros(total)}</dd></div>
                <div className={rang}><dt>Reste à payer sur place</dt><dd className="shrink-0">{euros(total - site.acompte)}</dd></div>
                <div className={`${rang} text-xl font-bold`}><dt>Acompte à régler</dt><dd className="shrink-0">{euros(site.acompte)}</dd></div>
              </>
            )}
          </dl>
          <hr />
          <p className="text-center text-3xl font-bold tracking-wide text-[#c02f6b]">Yournailsk</p>
          <div aria-hidden className="code-barres mx-auto mt-4 w-40" />
          <p className="mt-3 text-center text-sm">{new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</p>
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

/** Motif proposé au départ, pour les prestations avec déco. */
const DEPART: Record<string, Motif> = { "deco-1": "fleurs", "deco-2": "blanc", "full-deco": "bijoux", duo: "coeurs" };
