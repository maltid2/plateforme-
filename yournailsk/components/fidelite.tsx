"use client";

import { useEffect, useState } from "react";
import { IconArrowLeft, IconChevronRight, IconCopy, IconMessage } from "@tabler/icons-react";
import { base, champ, Confirmer, expliquer, grand, petit } from "@/components/admin-outils";
import { Verso } from "@/components/cartes";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CASES, grouper, lienCarte, type CarteAdmin } from "@/lib/fidelite";
import { site } from "@/lib/site";
import { telephoneLisible } from "@/lib/telephone";

const simplifier = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const jour = (d: string) => (new Date(d).toDateString() === new Date().toDateString() ? "aujourd’hui" : `le ${new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`);

async function lire() {
  const { data, error } = await base().from("cartes").select("id,numero,prenom,telephone,modele,tampons,cadeaux,dernier_tampon").order("cree_le", { ascending: false }).limit(1000);
  if (error) throw error;
  return data as CarteAdmin[];
}

/** Les cartes de fidélité. Le QR code d'une cliente ouvre /admin/?carte=…, directement sur sa fiche. */
export function Fidelite({ dire }: { dire: (message: string) => void }) {
  const [cartes, setCartes] = useState<CarteAdmin[]>();
  const [ouverte, setOuverte] = useState(() => new URLSearchParams(window.location.search).get("carte"));
  const [cherche, setCherche] = useState("");
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    lire().then(setCartes).catch((e) => dire(expliquer(e)));
  }, [dire]);

  async function agir(travail: () => PromiseLike<{ error: unknown }>, fin: string) {
    setOccupe(true);
    try {
      const { error } = await travail();
      if (error) throw error;
      dire(fin);
    } catch (e) {
      dire(expliquer(e));
    }
    await lire().then(setCartes).catch(() => {});
    setOccupe(false);
  }

  function aller(numero: string | null) {
    window.history.replaceState(null, "", numero ? `/admin/?carte=${numero}` : "/admin/");
    setOuverte(numero);
    dire("");
  }

  if (!cartes) return <p role="status" className="mt-10 text-lg">Ouverture des cartes.</p>;

  if (ouverte) {
    const c = cartes.find((x) => x.numero === ouverte);
    return (
      <section className="mt-6 max-w-lg">
        <button type="button" className="inline-flex min-h-12 items-center gap-2 underline underline-offset-4" onClick={() => aller(null)}><IconArrowLeft className="size-5" />Toutes les cartes</button>
        {c ? <Fiche key={c.id} c={c} occupe={occupe} agir={agir} dire={dire} fermer={() => aller(null)} doubles={cartes.filter((x) => x.telephone === c.telephone).length} /> : <p className="mt-4 text-lg">Cette carte n’existe plus.</p>}
      </section>
    );
  }

  const mot = simplifier(cherche.trim());
  const chiffres = cherche.replace(/\D/g, "").replace(/^0/, "");
  const trouvees = cartes.filter((c) => !mot || simplifier(c.prenom).includes(mot) || (chiffres.length > 1 && (c.telephone.includes(chiffres) || c.numero.includes(chiffres))));
  return (
    <section>
      <h1 className="mt-8 text-5xl lg:text-7xl">Vos cartes.</h1>
      <p className="mt-3 max-w-xl text-lg">Scannez le QR code de la cliente avec l’appareil photo de votre téléphone : sa fiche s’ouvre ici. Sinon, cherchez-la.</p>
      <div className="mt-8 max-w-lg">
        <Label htmlFor="cherche" className="mb-2 text-base">Prénom ou téléphone</Label>
        <Input id="cherche" type="search" className={champ} value={cherche} onChange={(e) => setCherche(e.target.value)} />
        <p role="status" className="mt-3">{cartes.length ? `${trouvees.length} carte${trouvees.length > 1 ? "s" : ""}` : "Aucune carte pour l’instant. Vos clientes créent la leur depuis le site."}</p>
        <ul className="mt-2 border-t">
          {trouvees.slice(0, 50).map((c) => (
            <li key={c.id} className="border-b">
              <button type="button" onClick={() => aller(c.numero)} className="flex min-h-16 w-full items-center gap-3 py-2 text-left hover:bg-muted">
                <span className="min-w-0 flex-1"><span className="block truncate text-xl font-medium">{c.prenom}</span>{telephoneLisible(c.telephone)}</span>
                <span className={c.tampons === CASES ? "font-semibold text-primary" : ""}>{c.tampons === CASES ? "Cadeau !" : `${c.tampons} / ${CASES}`}</span>
                <IconChevronRight aria-hidden className="size-5 text-primary" />
              </button>
            </li>
          ))}
        </ul>
        {trouvees.length > 50 && <p className="mt-3">Les 50 plus récentes. Cherchez un prénom ou un numéro pour voir les autres.</p>}
      </div>
    </section>
  );
}

function Fiche({ c, doubles, occupe, agir, dire, fermer }: { c: CarteAdmin; doubles: number; occupe: boolean; agir: (t: () => PromiseLike<{ error: unknown }>, fin: string) => Promise<void>; dire: (m: string) => void; fermer: () => void }) {
  const pleine = c.tampons === CASES;
  const lien = lienCarte(c.id);
  const sms = `sms:${c.telephone}?&body=${encodeURIComponent(`Voici votre carte de fidélité ${site.nom} : ${lien}`)}`;
  return (
    <>
      <h1 className="mt-4 text-5xl break-words">{c.prenom}</h1>
      <p className="mt-2 text-lg">{telephoneLisible(c.telephone)}</p>
      <p>{grouper(c.numero)}</p>
      {doubles > 1 && <p className="mt-2 font-medium text-primary">{doubles} cartes existent avec ce numéro de téléphone.</p>}
      <div className="carte carte-fixe mt-6"><Verso tampons={c.tampons} /></div>
      <p className="mt-5 text-lg"><strong className="font-semibold">{c.tampons} sur {CASES}.</strong> {c.dernier_tampon ? `Dernier tampon ${jour(c.dernier_tampon)}.` : "Pas encore de tampon."}{c.cadeaux > 0 && ` Cadeaux déjà donnés : ${c.cadeaux}.`}</p>
      {pleine ? (
        <div className="mt-4"><Confirmer principal texte="Cadeau donné" question="Oui, remettre la carte à zéro" nom="Cadeau donné" occupe={occupe} faire={() => agir(() => base().rpc("donner_cadeau", { carte: c.id }), "Cadeau donné : la carte repart à zéro.")} /></div>
      ) : (
        <Button disabled={occupe} className={`mt-4 w-full ${grand} h-16`} onClick={() => agir(() => base().rpc("tamponner", { carte: c.id, pas: 1 }), `Tampon ajouté pour ${c.prenom}.`)}>Ajouter un tampon</Button>
      )}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <a href={sms} className={buttonVariants({ variant: "outline", className: `${petit} border-primary!` })}><IconMessage className="size-5" />Envoyer le lien</a>
        <Button variant="outline" className={`${petit} border-primary!`} onClick={() => navigator.clipboard.writeText(lien).then(() => dire("Le lien de la carte est copié."), () => dire("La copie n’a pas marché. Utilisez « Envoyer le lien »."))}><IconCopy className="size-5" />Copier le lien</Button>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-3 border-t pt-4">
        <Confirmer texte="Retirer un tampon" question="Oui, retirer" nom="Retirer un tampon" occupe={occupe || !c.tampons} faire={() => agir(() => base().rpc("tamponner", { carte: c.id, pas: -1 }), "Le tampon est retiré.")} />
        <Confirmer icone texte="Supprimer la carte" question="Oui, supprimer" nom="Supprimer la carte" occupe={occupe} faire={() => agir(() => base().from("cartes").delete().eq("id", c.id), `La carte de ${c.prenom} est supprimée.`).then(fermer)} />
      </div>
    </>
  );
}
