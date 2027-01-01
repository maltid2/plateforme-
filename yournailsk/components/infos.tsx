import { IconBrandInstagram, IconBrandTiktok, IconCalendarCheck, IconCash, IconClock, IconMail, IconMapPin, IconUsers } from "@tabler/icons-react";
import { euros, site } from "@/lib/site";

const retards = [
  { quand: "Moins de 5 min", effet: "Toléré" },
  { quand: "10 min", effet: `+ ${euros(5)}` },
  { quand: "15 min", effet: `+ ${euros(10)}` },
  { quand: "16 min et plus", effet: "Rendez-vous annulé" },
];
const regles = [
  { titre: "Accompagnateur", Icone: IconUsers, texte: "Merci de venir seule ou seul à votre rendez-vous. Les accompagnateurs ne sont pas autorisés.", large: true },
  { titre: "Localisation", Icone: IconMapPin, texte: `Je suis basée à ${site.ville}, dans le Val-de-Marne. L’adresse exacte vous est communiquée à la fin de la réservation.`, large: true },
  { titre: "Planning", Icone: IconCalendarCheck, texte: "Les disponibilités de la semaine sont mises à jour chaque samedi." },
  { titre: "Acompte", Icone: IconCash, texte: `Un acompte de ${euros(site.acompte)} se règle par PayPal au moment de réserver. Il est déduit du prix final et n’est pas remboursable.` },
];
const lien = "inline-flex min-h-11 items-center gap-3 hover:underline";

/** Les encadrés de sa page de réservation, juste sous la photo d'accueil. */
export function Infos() {
  return (
    <section id="infos" aria-label="Infos pratiques" className="infos">
      <div className="cadre cadre-titre">
        <h2>Contact</h2>
        <ul className="mx-auto mt-2 w-fit text-left">
          <li><a className={lien} href={site.instagram}><IconBrandInstagram aria-label="Instagram" size={24} />your_nailsk</a></li>
          <li><a className={lien} href={site.tiktok}><IconBrandTiktok aria-label="TikTok" size={24} />your_nailsk</a></li>
          <li><a className={lien} href={`mailto:${site.email}`}><IconMail aria-label="E-mail" size={24} />{site.email}</a></li>
        </ul>
      </div>
      <div className="cadre cadre-titre">
        <h2>Horaires</h2>
        <p className="mt-3 font-heading text-4xl text-primary">10 h à 18 h</p>
        <p className="mt-1">Lundi au samedi</p>
        <p className="mx-auto mt-3 w-fit border-[1.5px] border-primary px-8 py-1 font-semibold">Fermé</p>
        <p className="mt-1">Dimanche</p>
      </div>
      {regles.map(({ titre, Icone, texte, large }) => (
        <div key={titre} className={`cadre ${large ? "" : "cadre-tiers"}`}>
          <h2><Icone aria-hidden stroke={1.4} />{titre}</h2>
          <p className="mx-auto mt-3 max-w-sm leading-relaxed">{texte}</p>
        </div>
      ))}
      <div className="cadre cadre-tiers">
        <h2><IconClock aria-hidden stroke={1.4} />Retard</h2>
        <ul className="mt-3">{retards.map((r) => <li key={r.quand} className="mx-auto flex max-w-xs justify-between gap-3 py-1 text-left"><span>{r.quand}</span><strong className="text-right font-semibold text-primary">{r.effet}</strong></li>)}</ul>
      </div>
    </section>
  );
}
