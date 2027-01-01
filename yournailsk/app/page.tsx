import { Accueil } from "@/components/accueil";
import { Cartes } from "@/components/cartes";
import { Collection } from "@/components/collection";
import { Fin } from "@/components/fin";
import { Galerie } from "@/components/galerie";
import { Infos } from "@/components/infos";
import { Machine } from "@/components/machine";
import { Pied } from "@/components/pied";
import { site } from "@/lib/site";

const donnees = {
  "@context": "https://schema.org",
  "@type": "NailSalon",
  name: site.nom,
  email: site.email,
  address: { "@type": "PostalAddress", addressLocality: site.ville, postalCode: "94190", addressCountry: "FR" },
  openingHours: "Mo-Sa 10:00-18:00",
  sameAs: [site.instagram, site.tiktok],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(donnees) }} />
      <main>
        <Accueil />
        <Infos />
        <Collection />
        <Galerie />
        <Machine />
        <Cartes />
        <Fin />
      </main>
      <Pied />
    </>
  );
}
