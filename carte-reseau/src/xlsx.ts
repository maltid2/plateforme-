/** Écrit un vrai classeur Excel (.xlsx) sans bibliothèque : des onglets avec titres figés, largeurs, filtres et listes de choix. */

export type OngletXlsx = {
  nom: string;
  largeurs: number[];
  lignes: string[][];
  /** Tableau : 1re ligne en titre, figée et filtrable. Sinon, une page de texte. */
  tableau?: boolean;
  /** Listes de choix : colonne (0 = A) → valeurs. */
  listes?: Record<number, string[]>;
  /** Colonnes calculées par l'outil (en gris). */
  grises?: number[];
};

const x = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const col = (i: number) => String.fromCharCode(65 + i);   // 26 colonnes suffisent ici
const TETE = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
const NS = `xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"`;
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

/** Styles : 0 normal, 1 titre de tableau (bleu INEO), 2 calculé (gris), 3 titre de page, 4 texte qui passe à la ligne. */
const STYLES = `${TETE}<styleSheet ${NS}><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FF5B6B7A"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF052F4A"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF052F4A"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F4F6"/></patternFill></fill></fills>
<borders count="2"><border/><border><left/><right/><top/><bottom style="thin"><color rgb="FFD5DCE2"/></bottom></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="5"><xf numFmtId="49" fontId="0" borderId="1" applyFont="1" applyNumberFormat="1" applyBorder="1"/><xf numFmtId="49" fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="49" fontId="2" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/><xf fontId="3" applyFont="1"/><xf fontId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function feuille(o: OngletXlsx): string {
  const cellule = (v: string, l: number, c: number) => {
    const style = o.tableau ? (l === 0 ? 1 : o.grises?.includes(c) ? 2 : 0) : l === 0 ? 3 : 4;
    // Toujours du texte : ni « 1/5 » changé en date, ni formule exécutée.
    return v || l === 0 ? `<c r="${col(c)}${l + 1}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>` : "";
  };
  const fin = `${col(o.largeurs.length - 1)}${Math.max(1, o.lignes.length)}`;
  const listes = Object.entries(o.listes ?? {});
  return `${TETE}<worksheet ${NS}><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"${o.tableau ? "" : ` showGridLines="0"`}>${o.tableau ? `<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>` : ""}</sheetView></sheetViews>
<cols>${o.largeurs.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1" style="${o.tableau ? (o.grises?.includes(i) ? 2 : 0) : 4}"/>`).join("")}</cols>
<sheetData>${o.lignes.map((l, i) => `<row r="${i + 1}"${o.tableau && !i ? ` ht="32" customHeight="1"` : ""}>${l.map((v, c) => cellule(v, i, c)).join("")}</row>`).join("")}</sheetData>
${o.tableau ? `<autoFilter ref="A1:${fin}"/>` : ""}${listes.length ? `<dataValidations count="${listes.length}">${listes.map(([c, v]) => `<dataValidation type="list" allowBlank="1" showErrorMessage="0" sqref="${col(+c)}2:${col(+c)}2000"><formula1>"${x(v.join(","))}"</formula1></dataValidation>`).join("")}</dataValidations>` : ""}<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}

const TABLE_CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (o: Uint8Array) => { let c = 0xffffffff; for (const b of o) c = TABLE_CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** Un zip sans compression : Excel l'accepte, et il n'y a rien à calculer d'autre qu'une somme de contrôle. */
function zip(fichiers: [string, string][]): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder(), morceaux: Uint8Array[] = [], sommaire: Uint8Array[] = [];
  let place = 0;
  const entete = (signature: number, nombres: [number, 2 | 4][]) => {
    const v = new DataView(new ArrayBuffer(4 + nombres.reduce((n, [, t]) => n + t, 0)));
    v.setUint32(0, signature, true);
    let p = 4;
    for (const [n, t] of nombres) { if (t === 2) v.setUint16(p, n, true); else v.setUint32(p, n, true); p += t; }
    return new Uint8Array(v.buffer);
  };
  for (const [nom, texte] of fichiers) {
    const n = enc.encode(nom), d = enc.encode(texte);
    // version, drapeau UTF-8, sans compression, heure, date (1er janvier 2020), somme, tailles, longueur du nom, extra
    const commun: [number, 2 | 4][] = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5021, 2], [crc32(d), 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
    const local = entete(0x04034b50, commun);
    morceaux.push(local, n, d);
    sommaire.push(entete(0x02014b50, [[20, 2], ...commun, [0, 2], [0, 2], [0, 2], [0, 4], [place, 4]]), n);
    place += local.length + n.length + d.length;
  }
  const taille = sommaire.reduce((a, o) => a + o.length, 0);
  const tout = [...morceaux, ...sommaire, entete(0x06054b50, [[0, 2], [0, 2], [fichiers.length, 2], [fichiers.length, 2], [taille, 4], [place, 4], [0, 2]])];
  const res = new Uint8Array(tout.reduce((a, o) => a + o.length, 0));
  let p = 0;
  for (const o of tout) { res.set(o, p); p += o.length; }
  return res;
}

export function ecrireXlsx(onglets: OngletXlsx[]): Uint8Array<ArrayBuffer> {
  const n = onglets.map((_, i) => i + 1);
  const type = (chemin: string, t: string) => `<Override PartName="${chemin}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${t}+xml"/>`;
  return zip([
    ["[Content_Types].xml", `${TETE}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${type("/xl/workbook.xml", "sheet.main")}${type("/xl/styles.xml", "styles")}${n.map((i) => type(`/xl/worksheets/sheet${i}.xml`, "worksheet")).join("")}</Types>`],
    ["_rels/.rels", `${TETE}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${TETE}<workbook ${NS} xmlns:r="${REL}"><sheets>${onglets.map((o, i) => `<sheet name="${x(o.nom)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${TETE}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${n.map((i) => `<Relationship Id="rId${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join("")}<Relationship Id="rId${n.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", STYLES],
    ...onglets.map((o, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, feuille(o)]),
  ]);
}
