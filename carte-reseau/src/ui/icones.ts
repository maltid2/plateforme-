
/**
 * Les icônes de l'interface, au trait (24 × 24, dans l'esprit de Lucide),
 * incluses dans le fichier : rien n'est téléchargé. Elles prennent la couleur
 * du texte. Dans le HTML : <i data-ic="plus"></i>, remplacé au démarrage.
 */
const TRACES: Record<string, string> = {
  plus: "M12 5v14M5 12h14",
  moins: "M5 12h14",
  debrancher: "M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-3.2 5.3M6 8v3a6 6 0 0 0 4 5.7M12 17v4M3 3l18 18",
  cable: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  importer: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
  exporter: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12",
  imprimer: "M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z",
  bouclier: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4",
  crayon: "M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z",
  corbeille: "M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
  fermer: "M18 6 6 18M6 6l12 12",
  reglages: "M4 6h9M17 6h3M4 12h3M11 12h9M4 18h9M17 18h3M15 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM15 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  panneau: "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 3v18",
  attention: "M12 3.5 2 20.5h20zM12 10v4.5M12 17.5h.01",
  loupe: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  palette: "M12 22a10 10 0 1 1 10-10c0 2.5-2 3.5-4 3.5h-2.5a2 2 0 0 0-1.5 3.3A1.6 1.6 0 0 1 12 22zM7.5 10.5h.01M10.5 6.5h.01M15.5 7.5h.01",
  aide: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01",
  recentrer: "M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3",
  tableau: "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 9h18M3 15h18M9 3v18",
  video: "M16 10l6-4v12l-6-4M2 6h14v12H2z",
  exemple: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z",
  chevron: "M6 9l6 6 6-6",
  copier: "M9 9h11v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1",
  liste: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  repere: "M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  // Vues
  plan: "M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM10 6.5h4M17.5 10v4",
  baie: "M4 3h16v6H4zM4 15h16v6H4zM4 9v6M20 9v6M8 6h.01M8 18h.01M12 6h4M12 18h4",
  cube: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8",
  carte: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14",
  // Matériel et outils de relevé
  serveur: "M4 3h16v7H4zM4 14h16v7H4zM8 6.5h.01M8 17.5h.01M12 6.5h4M12 17.5h4",
  switch: "M2 6h20v12H2zM6 10h2v2H6zM10 10h2v2h-2zM14 10h2v2h-2zM6 15h12",
  terminal: "M4 17l6-5-6-5M12 19h8",
  activite: "M22 12h-4l-3 9L9 3l-3 9H2",
  // Fichiers
  port: "M4 4h16v16H4zM8 20v-6h8v6M10 4v3M14 4v3",
  cadenas: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  contraste: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3v18M12 7l4.5 2M12 11h6M12 15l5 1",
  viser: "M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 2v5M12 17v5M2 12h5M17 12h5",
  oeil: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  image: "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM21 15l-5-5L5 21M9 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  fichier: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5",
  ouvrir: "M6 14l1.5-3A2 2 0 0 1 9.3 10H20a2 2 0 0 1 1.9 2.5l-1.5 6A2 2 0 0 1 18.5 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.7.9l.8 1.2a2 2 0 0 0 1.7.9H18a2 2 0 0 1 2 2v2",
  disquette: "M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8",
  restaurer: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5",
  entreprise: "M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18zM6 12H4a2 2 0 0 0-2 2v8h4M18 9h2a2 2 0 0 1 2 2v11h-4M10 6h4M10 10h4M10 14h4M10 18h4",
  // Modes de saisie
  formulaire: "M10 5h10M10 12h10M10 19h10M4 5l1 1 2-2M4 12l1 1 2-2M4 19l1 1 2-2",
  code: "M16 18l6-6-6-6M8 6l-6 6 6 6",
};

/** Le SVG d'une icône (décorative : le texte du bouton, ou son aria-label, dit ce qu'il fait). */
export function icone(nom: keyof typeof TRACES | string): string {
  const d = TRACES[nom];
  if (!d) return "";
  return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
}

/** Remplace chaque <i data-ic="…"> de la page par son icône. */
export function poserIcones(racine: ParentNode = document) {
  racine.querySelectorAll<HTMLElement>("i[data-ic]").forEach((i) => { i.outerHTML = icone(i.dataset.ic!); });
}
