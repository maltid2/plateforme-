import { IconBrandInstagram, IconBrandTiktok, IconMail } from "@tabler/icons-react";
import { site } from "@/lib/site";

const lien = "inline-flex min-h-11 items-center gap-3 hover:underline";

export function Pied() {
  return (
    <footer id="contact" className="border-t">
      <div className="grid gap-12 px-5 py-16 md:grid-cols-[1.4fr_1fr_1fr] lg:px-10">
        <div>
          <h2 className="text-6xl lg:text-8xl"><span className="dore">{site.ville}</span></h2>
          <p className="mt-4 max-w-sm">
            Dans le Val-de-Marne (94). L’adresse exacte vous est communiquée à la fin de la réservation.
          </p>
        </div>
        <dl className="space-y-4">
          <div>
            <dt>Lundi au samedi</dt>
            <dd className="font-heading text-3xl font-bold text-rose">10 h à 18 h</dd>
          </div>
          <div>
            <dt>Dimanche</dt>
            <dd className="font-heading text-3xl font-bold text-rose">Fermé</dd>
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
