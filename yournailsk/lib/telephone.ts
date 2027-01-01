/** 06 12 34 56 78 devient +33612345678, le format attendu par Calendly et par les cartes de fidélité. */
export function telephoneInternational(saisie: string) {
  const n = saisie.replace(/[^\d+]/g, "").replace(/^00/, "+");
  return n.startsWith("0") ? `+33${n.slice(1)}` : n;
}

export const telephoneValide = (saisie: string) => /^\+\d{9,15}$/.test(telephoneInternational(saisie));
/** +33612345678 redevient 06 12 34 56 78. */
export const telephoneLisible = (n: string) => (n.startsWith("+33") ? `0${n.slice(3)}`.replace(/(\d{2})(?=\d)/g, "$1 ") : n);
