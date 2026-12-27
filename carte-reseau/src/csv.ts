/** Un tableau en CSV pour Excel français : « ; », accents, et jamais une formule exécutée à l'ouverture. */
export function versCsv(lignes: string[][]): string {
  const cellule = (v: string) => {
    const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return `\uFEFF${lignes.map((l) => l.map(cellule).join(";")).join("\r\n")}\r\n`;
}
