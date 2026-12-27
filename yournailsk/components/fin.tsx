import Image from "next/image";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";

/** Dernière image du site : le merci, sur fond rose. La phrase tient entre le visage et les ongles. */
export function Fin() {
  return (
    <section aria-label="Merci de votre visite" className="fin">
      <Image src="/photos/fin.webp" alt="Une femme au téléphone, un combiné rose à la main, avec des ongles rosés à bouts clairs" fill sizes="190svh" className="object-cover" />
      <p className="fin-phrase">Merci d’avoir visité notre site <strong className="font-medium text-primary">{site.nom}.</strong> À très bientôt pour de&nbsp;nouvelles créations&nbsp;!</p>
      <a href="#poses" className={buttonVariants({ className: "absolute bottom-[4%] left-1/2 h-14 -translate-x-1/2 px-10 text-lg!" })}>Réserver</a>
    </section>
  );
}
