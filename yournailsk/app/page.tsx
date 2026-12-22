import Link from "next/link";
import { Entete } from "@/components/entete";
import { Pied } from "@/components/pied";
import { Niveaux } from "@/components/niveaux";
import { Vitrine } from "@/components/vitrine";
import { Tirage } from "@/components/tirage";
import { duree, euros, poses, site } from "@/lib/site";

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

export default function Accueil() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(donnees) }} />
      <Entete surPhoto />
      <main>
        <Vitrine />
        <Niveaux />
        <Tirage />

        <section id="prestations" className="mt-24 bg-primary md:mt-32">
          <div className="mx-auto max-w-7xl px-5 pt-16 pb-10 md:px-8 md:pt-24">
          <h2 className="text-4xl md:text-5xl">Prestations et tarifs</h2>
          <ul className="mt-8 md:columns-2 md:gap-16">
            {poses.map((p) => (
              <li key={p.slug} className="break-inside-avoid border-b border-white/35">
                <Link href={`/reserver/${p.slug}/`} className="flex min-h-18 items-center gap-4 py-3 text-lg hover:underline ">
                  <span className="grow leading-snug">
                    {p.nom}
                    <span className="block text-base ">{duree(p.minutes)}</span>
                  </span>
                  <span className="shrink-0 text-right text-xl  tabular-nums">
                    {p.prix === null ? "Selon le modèle" : euros(p.prix)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          </div>
        </section>
        <svg className="coulures" viewBox="0 0 1200 150" preserveAspectRatio="none" aria-hidden fill="currentColor">
          <path d="M0 0H1200V40C1180 40 1176 62 1176 78A32 32 0 0 1 1112 78C1112 50 1100 34 1076 34S1040 60 1040 96A34 34 0 0 1 972 96C972 58 960 30 930 30S890 40 890 54A30 30 0 0 1 830 54C830 36 812 28 786 28S744 56 744 112A36 36 0 0 1 672 112C672 60 660 32 630 32S588 44 588 66A32 32 0 0 1 524 66C524 42 510 30 482 30S440 54 440 88A34 34 0 0 1 372 88C372 50 358 28 330 28S290 38 290 50A28 28 0 0 1 234 50C234 36 220 30 196 30S156 60 156 104A34 34 0 0 1 88 104C88 60 76 36 50 36S14 44 0 60Z" />
        </svg>

        <section id="avant-de-venir" className="mx-auto max-w-7xl scroll-mt-6 px-5 pt-8 pb-24 md:px-8">
          <h2 className="text-4xl md:text-5xl">Avant de venir</h2>
          <dl className="mt-10 grid gap-8 md:grid-cols-3 md:gap-12">
            {regles.map((r) => (
              <div key={r.titre}>
                <dt className="text-xl text-accent">{r.titre}</dt>
                <dd className="mt-2 max-w-sm leading-relaxed">{r.texte}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-14 text-xl text-accent">En cas de retard</h3>
          <dl className="mt-4 grid sm:grid-cols-4">
            {retards.map((r, i) => (
              <div
                key={r.quand}
                className="flex items-baseline justify-between gap-4 p-4 sm:block sm:p-5"
                style={{ background: ["#450614", "#8a0a26", "#e0002f", "#ffc9d6"][i], color: i === 3 ? "#5a0a1c" : undefined }}
              >
                <dt>{r.quand}</dt>
                <dd className="text-right text-lg sm:mt-2 sm:text-left sm:text-xl">{r.effet}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <Pied />
    </>
  );
}
