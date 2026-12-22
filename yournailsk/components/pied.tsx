import { IconBrandInstagram, IconBrandTiktok, IconMail } from "@tabler/icons-react";
import { site } from "@/lib/site";

const lien = "inline-flex min-h-11 items-center gap-3 hover:text-primary";

export function Pied() {
  return (
    <footer id="contact" className="border-t bg-muted">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
        <div>
          <h2 className="text-4xl md:text-5xl">{site.ville}</h2>
          <p className="mt-4 max-w-sm text-muted-foreground">
            Dans le Val-de-Marne (94). L’adresse exacte vous est communiquée à la fin de la réservation.
          </p>
        </div>
        <dl className="space-y-4">
          <div>
            <dt className="text-muted-foreground">Lundi au samedi</dt>
            <dd className="text-xl">10 h à 18 h</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Dimanche</dt>
            <dd className="text-xl">Fermé</dd>
          </div>
        </dl>
        <ul>
          <li><a className={lien} href={site.instagram}><IconBrandInstagram aria-hidden size={22} />Instagram, @your_nailsk</a></li>
          <li><a className={lien} href={site.tiktok}><IconBrandTiktok aria-hidden size={22} />TikTok, @your_nailsk</a></li>
          <li><a className={lien} href={`mailto:${site.email}`}><IconMail aria-hidden size={22} />{site.email}</a></li>
        </ul>
      </div>
    </footer>
  );
}
