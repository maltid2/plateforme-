import { Accueil } from "@/components/accueil";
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
  {
    titre: "Acompte",
    texte: `Un acompte de ${euros(site.acompte)} se règle par PayPal au moment de réserver. Il est déduit du prix final et n’est pas remboursable.`,
  },
  {
    titre: "Planning",
    texte: "Les disponibilités de la semaine sont mises à jour chaque samedi.",
  },
  {
    titre: "Accompagnateur",
    texte: "Merci de venir seule ou seul : les accompagnateurs ne sont pas autorisés.",
  },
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

        <section id="avant-de-venir" className="bande-leopard">
          <div className="px-5 pt-16 pb-20 lg:px-10 lg:pt-24">
          <h2 className="titre">Avant <em className="accent">de venir.</em></h2>
          <dl className="mt-10 grid gap-8 md:grid-cols-3 md:gap-12">
            {regles.map((r) => (
              <div key={r.titre}>
                <dt className="font-heading text-3xl text-primary">{r.titre}</dt>
                <dd className="mt-2 max-w-sm leading-relaxed">{r.texte}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-14 font-heading text-3xl text-primary">En cas de retard</h3>
          <dl className="mt-4 grid gap-3 sm:grid-cols-4">
            {retards.map((r, i) => (
              <div
                key={r.quand}
                className="flex items-baseline justify-between gap-4 border-t-4 py-4 sm:block"
                style={{ borderColor: ["#eda6b0", "#d13a55", "#951745", "#3a0814"][i] }}
              >
                <dt>{r.quand}</dt>
                <dd className="text-right text-lg sm:mt-2 sm:text-left sm:text-xl">{r.effet}</dd>
              </div>
            ))}
          </dl>
          </div>
        </section>
        <Fin />
      </main>
      <Pied />
    </>
  );
}
