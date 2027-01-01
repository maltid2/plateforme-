import { IconCalendarCheck, IconCash, IconClock, IconMapPin, IconUsers } from "@tabler/icons-react";
import { Accueil } from "@/components/accueil";
import { Cartes } from "@/components/cartes";
import { Collection } from "@/components/collection";
import { Fin } from "@/components/fin";
import { Galerie } from "@/components/galerie";
import { Machine } from "@/components/machine";
import { Mains } from "@/components/mains";
import { Pied } from "@/components/pied";
import { euros, site } from "@/lib/site";

const donnees = {
  "@context": "https://schema.org",
  "@type": "NailSalon",
  name: site.nom,
  email: site.email,
  address: { "@type": "PostalAddress", addressLocality: site.ville, postalCode: "94190", addressCountry: "FR" },
  openingHours: "Mo-Sa 10:00-18:00",
  sameAs: [site.instagram, site.tiktok],
};

const retards = [
  { quand: "Moins de 5 min", effet: "Toléré" },
  { quand: "10 min", effet: `+ ${euros(5)}` },
  { quand: "15 min", effet: `+ ${euros(10)}` },
  { quand: "16 min et plus", effet: "Rendez-vous annulé" },
];

const regles = [
  { titre: "Planning", Icone: IconCalendarCheck, texte: "Les disponibilités de la semaine sont mises à jour chaque samedi." },
  { titre: "Acompte", Icone: IconCash, texte: `Un acompte de ${euros(site.acompte)} se règle par PayPal au moment de réserver. Il est déduit du prix final et n’est pas remboursable.` },
  { titre: "Accompagnateur", Icone: IconUsers, texte: "Merci de venir seule ou seul : les accompagnateurs ne sont pas autorisés." },
  { titre: "Localisation", Icone: IconMapPin, texte: `Je suis basée à ${site.ville}, dans le Val-de-Marne. L’adresse exacte vous est communiquée à la fin de la réservation.` },
];

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(donnees) }} />
      <main>
        <Accueil />
        <Collection />
        <Galerie />
        <Machine />
        <Mains />
        <Cartes />

        <section id="avant-de-venir" className="bande-leopard">
          <div className="px-5 pt-16 pb-20 lg:px-10 lg:pt-24">
          <h2 className="titre">Avant <em className="accent">de venir.</em></h2>
          <dl className="mt-16 grid gap-x-6 gap-y-12 md:grid-cols-2 xl:grid-cols-5">
            {regles.map(({ titre, Icone, texte }) => (
              <div key={titre} className="cadre">
                <dt className="font-heading text-2xl"><Icone aria-hidden stroke={1.4} />{titre}</dt>
                <dd className="mx-auto mt-3 max-w-xs leading-relaxed">{texte}</dd>
              </div>
            ))}
            <div className="cadre md:max-xl:col-span-2">
              <dt className="font-heading text-2xl"><IconClock aria-hidden stroke={1.4} />Retard</dt>
              <dd className="mt-3">
                <ul>{retards.map((r) => <li key={r.quand} className="mx-auto flex max-w-xs justify-between gap-3 py-1 text-left"><span>{r.quand}</span><strong className="text-right font-semibold text-primary">{r.effet}</strong></li>)}</ul>
              </dd>
            </div>
          </dl>
          </div>
        </section>
        <Fin />
      </main>
      <Pied />
    </>
  );
}
