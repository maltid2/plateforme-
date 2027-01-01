/**
 * Tout ce qui se modifie sans toucher au reste du site :
 * liens Calendly et PayPal, prix, options, horaires.
 */

export const site = {
  nom: "Your_nailsk",
  ville: "Villeneuve-Saint-Georges",
  email: "your_nailsk@gmail.com",
  instagram: "https://www.instagram.com/your_nailsk",
  tiktok: "https://www.tiktok.com/@your_nailsk",
  acompte: 5,
  /** Affiché sur une carte de fidélité pleine (10 tampons). */
  cadeau: "Un cadeau vous attend",
  /** Identifiant PayPal.Me, sans l'adresse complète. Ex. : "yournailsk" */
  paypalMe: process.env.NEXT_PUBLIC_PAYPAL_ME ?? "",
  /** Agenda actuel, utilisé tant que Calendly et PayPal ne sont pas renseignés. */
  agendaActuel: "https://yournailsk.as.me/schedule/b0b22c6f",
};

/**
 * Un lien Calendly par prestation, car les durées sont différentes.
 * Ex. : simple: "https://calendly.com/yournailsk/pose-simple"
 */
const calendly: Record<string, string> = {
  simple: "",
  french: "",
  "deco-1": "",
  "deco-2": "",
  "full-deco": "",
  duo: "",
  combo: "",
  pedicure: "",
};

export type Option = { id: string; nom: string; prix: number; minutes?: number };

export type Pose = {
  slug: string;
  nom: string;
  minutes: number;
  /** null = prix fixé selon le modèle */
  prix: number | null;
  acompte: boolean;
  description: string;
  photo: string;
  /** Vidéo verticale facultative, affichée en fond à la place de la photo. Ex. : "/videos/french.mp4" */
  video?: string;
  alt: string;
  cadrage?: string;
  tailles: Option[];
  options: Option[];
};

const TAILLES: Option[] = [
  { id: "xsm", nom: "XS, S ou M", prix: 0 },
  { id: "ml", nom: "M/L", prix: 5 },
  { id: "l", nom: "L", prix: 10 },
  { id: "xl", nom: "XL", prix: 15 },
];
const amande = { id: "amande", nom: "Forme amande ou stiletto", prix: 0 };
const milk = { id: "milk", nom: "Couleur résine milk", prix: 0 };
const diamants = { id: "diamants", nom: "Diamants", prix: 5 };
const fleur = { id: "fleur", nom: "Fleur 3D ou relief", prix: 5, minutes: 5 };
const art1 = { id: "art1", nom: "Nail art niveau 1", prix: 15, minutes: 30 };
const remplissage = { id: "remplissage", nom: "Remplissage", prix: -5 };
const tailleL = { id: "l", nom: "Taille L", prix: 10 };
const COURANTES: Option[] = [amande, milk, diamants, fleur, remplissage];

export const poses: Pose[] = [
  {
    slug: "simple",
    nom: "Pose résine simple",
    minutes: 60,
    prix: 40,
    acompte: true,
    description:
      "Pose capsule en résine, sans décoration ni nail art. Un bijou ou petit strass inclus, supplément au-delà.",
    photo: "/photos/simple.webp",
    alt: "Ongles longs rose nude avec un petit nœud blanc sur l’annulaire",
    tailles: TAILLES,
    options: COURANTES,
  },
  {
    slug: "french",
    nom: "Pose résine + French",
    minutes: 90,
    prix: 40,
    acompte: true,
    description:
      "Pose en résine avec French. Un bijou ou petit strass inclus, supplément au-delà.",
    photo: "/photos/french.webp",
    alt: "French blanche sur ongles carrés rosés",
    tailles: TAILLES,
    options: COURANTES,
  },
  {
    slug: "deco-1",
    nom: "Pose déco niveau 1",
    minutes: 120,
    prix: 50,
    acompte: true,
    description: "Pose en résine avec décoration de niveau 1.",
    photo: "/photos/deco-1.webp",
    alt: "Ongles stiletto French avec fleur rose en relief",
    tailles: TAILLES,
    options: COURANTES,
  },
  {
    slug: "deco-2",
    nom: "Pose déco niveau 2",
    minutes: 120,
    prix: 65,
    acompte: true,
    description: "Pose en résine avec décoration de niveau 2.",
    photo: "/photos/deco-2.webp",
    alt: "Ongles amande orange avec fleurs en relief",
    tailles: [],
    options: [tailleL],
  },
  {
    slug: "full-deco",
    nom: "Pose résine full déco",
    minutes: 120,
    prix: null,
    acompte: false,
    description: "Nail art de niveau 3. Le prix dépend du modèle choisi.",
    photo: "/photos/full-deco.webp",
    alt: "Ongles stiletto jaunes et blancs avec fleurs et bijoux",
    cadrage: "50% 70%",
    tailles: TAILLES,
    options: [amande, milk, remplissage],
  },
  {
    slug: "duo",
    nom: "Pose duo",
    minutes: 240,
    prix: 85,
    acompte: true,
    description:
      "French ou nail art niveau 1 uniquement : French croco, relief transparent, goutte d’eau, petite étoile, cœur.",
    photo: "/photos/duo.webp",
    alt: "Les mains de deux clientes, ongles French et roses",
    cadrage: "50% 60%",
    tailles: [],
    options: [tailleL],
  },
  {
    slug: "combo",
    nom: "Combo pieds + mains",
    minutes: 150,
    prix: 85,
    acompte: true,
    description:
      "Poses simples (French) aux mains et aux pieds. Pour une déco, ajoutez l’option nail art.",
    photo: "/photos/combo.webp",
    alt: "French blanche assortie aux mains et aux pieds",
    tailles: TAILLES,
    options: [amande, milk, diamants, fleur, art1, remplissage],
  },
  {
    slug: "pedicure",
    nom: "Pédicure",
    minutes: 40,
    prix: 40,
    acompte: true,
    description:
      "Les ongles sont rallongés directement à la résine. Merci de venir les pieds propres et les ongles en bonne santé.",
    photo: "/photos/pedicure.webp",
    alt: "French blanche sur ongles de pieds",
    tailles: [],
    options: [milk, diamants],
  },
];

export const lienCalendly = (slug: string) => calendly[slug] || process.env.NEXT_PUBLIC_CALENDLY_TEST || "";

export function duree(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

export const euros = (n: number) => `${n}\u00a0€`;
export const supplement = (n: number) =>
  n === 0 ? "Inclus" : `${n > 0 ? "+" : "−"}\u00a0${Math.abs(n)}\u00a0€`;
