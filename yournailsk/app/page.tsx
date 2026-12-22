import Image from "next/image";
import Link from "next/link";
import { Entete } from "@/components/entete";
import { Pied } from "@/components/pied";
import { Niveaux } from "@/components/niveaux";
import { Portes } from "@/components/portes";
import { Presentoir } from "@/components/presentoir";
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
      <Portes />
      <Entete />
      <main>
        <div className="enseigne relative mx-auto -mt-2 aspect-[1170/663] max-w-[min(1000px,56svh)]">
          <Image src="/photos/enseigne.webp" alt="" fill priority sizes="(min-width: 1000px) 1000px, 100vw" className="object-cover" />
        </div>
        <h1 className="mx-auto max-w-xs -mt-6 px-5 pb-5 text-center text-2xl leading-tight sm:max-w-none md:pb-6 md:text-3xl">
          Pose d’ongles en résine à Villeneuve-Saint-Georges
        </h1>
        <Presentoir />
        <Niveaux />
        <Tirage />

        <section id="prestations" className="mx-auto max-w-7xl scroll-mt-6 px-5 pt-24 pb-24 md:px-8 md:pt-32">
          <h2 className="text-4xl md:text-5xl">Prestations et tarifs</h2>
          <ul className="mt-8 md:columns-2 md:gap-16">
            {poses.map((p) => (
              <li key={p.slug} className="break-inside-avoid border-b">
                <Link href={`/reserver/${p.slug}/`} className="flex min-h-18 items-center gap-4 py-3 text-lg hover:text-primary">
                  <span className="grow leading-snug">
                    {p.nom}
                    <span className="block text-base text-muted-foreground">{duree(p.minutes)}</span>
                  </span>
                  <span className="shrink-0 text-right text-xl text-primary tabular-nums">
                    {p.prix === null ? "Selon le modèle" : euros(p.prix)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="avant-de-venir" className="mx-auto max-w-7xl scroll-mt-6 px-5 pb-24 md:px-8">
          <h2 className="text-4xl md:text-5xl">Avant de venir</h2>
          <dl className="mt-10 grid gap-8 md:grid-cols-3 md:gap-12">
            {regles.map((r) => (
              <div key={r.titre}>
                <dt className="text-xl text-primary">{r.titre}</dt>
                <dd className="mt-2 max-w-sm leading-relaxed">{r.texte}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-14 text-xl text-primary">En cas de retard</h3>
          <dl className="mt-4 grid sm:grid-cols-4">
            {retards.map((r, i) => (
              <div
                key={r.quand}
                className="flex items-baseline justify-between gap-4 p-4 sm:block sm:p-5"
                style={{ background: ["#1a1309", "#33250f", "#5c4219", "#ffe3b8"][i], color: i === 3 ? "#000" : undefined }}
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
