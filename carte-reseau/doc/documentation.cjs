// Fabrique la documentation technique (Word). Le texte est ici ; les captures sont dans doc/images.
// Demande le module npm « docx » (npm install --no-save docx).
//   node doc/documentation.cjs <fichier.docx> [pages.json]     (pages.json : { "titre": page } pour le sommaire)
const fs = require("fs"), path = require("path"), X = require("docx");
const { version } = require("../package.json");
const [sortie, fPages] = process.argv.slice(2), pages = fPages && fs.existsSync(fPages) ? JSON.parse(fs.readFileSync(fPages, "utf8")) : {};
const BLEU = "1F3864", LARGEUR = 9638, police = "Calibri", titres = [];
/** Date et suivi du document : à compléter à chaque nouvelle version. */
const DATE = "31/12/2026", SUIVI = [["1.0", "27/12/2026", "", "Création du document"], ["1.1", "28/12/2026", "", "Nouvelle interface de l'outil (v4.0)"], ["1.2", "30/12/2026", "", "Heure, événements, simulation de coupure (v4.7)"], ["1.3", "30/12/2026", "", "L'outil s'appelle désormais Cartovigie (avant : Carto Réseau)"], ["1.4", DATE, "", "Coupures et logs de Windows, heure par heure (v4.9)"], ["", "", "", ""]];

/** Typographie française : apostrophe courbe, espaces insécables ; les menus s'écrivent avec « > ». */
const typo = (t) => t.replace(/ › /g, " > ").replace(/« /g, "«\u00A0").replace(/ ([»:;?!])/g, "\u00A0$1").replace(/'/g, "\u2019");
/** « **gras** » et « `nom de fichier` » (en italique) dans un texte. */
const morceaux = (t, o = {}) => t.split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((m) =>
  m.startsWith("**") ? new X.TextRun({ ...o, text: typo(m.slice(2, -2)), bold: true })
  : m.startsWith("`") ? new X.TextRun({ ...o, text: m.slice(1, -1).replace(/ › /g, "\\"), italics: true })
  : new X.TextRun({ ...o, text: typo(m) }));
/** Paragraphe ; une commande seule (`…`) est mise en police fixe. */
const P = (t, o = {}) => /^`[^`]+`$/.test(t)
  ? new X.Paragraph({ children: [new X.TextRun({ text: t.slice(1, -1), font: "Courier New", size: 18 })], indent: { left: 400 }, spacing: { after: 120 } })
  : new X.Paragraph({ children: morceaux(t), alignment: X.AlignmentType.JUSTIFIED, spacing: { after: 140, line: 259 }, ...o });
const NOUVELLE_PAGE = /^(1|4|7|8)\. /;
let chapitre = "", rang = 0;
const titre = (niveau) => (brut) => {
  if (niveau === 1) { chapitre = /^\d+/.exec(brut)?.[0] ?? ""; rang = 0; }
  const t = typo(niveau === 2 && chapitre ? `${chapitre}.${++rang} ${brut}` : brut); titres.push({ t, niveau });
  const id = titres.length, page = niveau === 1 && NOUVELLE_PAGE.test(brut);
  return new X.Paragraph({ heading: X.HeadingLevel["HEADING_" + niveau], pageBreakBefore: page, children: [new X.BookmarkStart("t" + id, id), new X.TextRun(t), new X.BookmarkEnd(id)] }); };
const H1 = titre(1), H2 = titre(2);
const elements = (reference) => (instance, l) => l.map((t, i) => new X.Paragraph({ numbering: { reference, level: 0, instance }, children: morceaux(t), alignment: X.AlignmentType.JUSTIFIED, spacing: { after: i === l.length - 1 ? 160 : 40, line: 259 } }));
let liste = 0;
const L = (...l) => elements("tirets")(0, l), N = (...l) => elements("etapes")(++liste, l);
const bord = { style: X.BorderStyle.SINGLE, size: 4, color: "000000" }, bords = { top: bord, bottom: bord, left: bord, right: bord };
const cellule = (largeur, children, o = {}) => new X.TableCell({ width: { size: largeur, type: X.WidthType.DXA }, borders: bords, margins: { top: 30, bottom: 30, left: 90, right: 90 }, children, ...o });
/** Tableau : largeurs en parts, première ligne en en-tête. */
const T = (parts, ...lignes) => {
  const total = parts.reduce((a, b) => a + b), l = parts.map((p) => Math.floor((LARGEUR * p) / total)); l[l.length - 1] += LARGEUR - l.reduce((a, b) => a + b);
  return [new X.Table({ width: { size: LARGEUR, type: X.WidthType.DXA }, columnWidths: l, rows: lignes.map((cases, i) => new X.TableRow({ tableHeader: i === 0, cantSplit: true, children: cases.map((c, j) => cellule(l[j],
    [new X.Paragraph({ alignment: i === 0 ? X.AlignmentType.CENTER : X.AlignmentType.LEFT, children: i === 0 ? [new X.TextRun({ text: typo(c), bold: true, size: 20 })] : morceaux(c, { size: 20 }) })],
    i === 0 ? { shading: { type: X.ShadingType.CLEAR, fill: "D9D9D9", color: "auto" } } : {})) })) }),
    new X.Paragraph({ children: [], spacing: { after: 120 } })];
};
let figure = 0;
const dimensions = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
/** Capture bordée et sa légende, sur la même page ; `large` en pixels (642 = toute la largeur). */
const IMG = (nom, large, legende) => { const f = path.join(__dirname, "images", nom + ".png"), [w, h] = dimensions(f), trait = { type: "solidFill", solidFillType: "rgb", value: "000000", width: 6350 };
  return [new X.Paragraph({ alignment: X.AlignmentType.CENTER, keepNext: true, spacing: { before: 60, after: 60 }, children: [new X.ImageRun({ type: "png", data: fs.readFileSync(f), transformation: { width: large, height: Math.round((large * h) / w) }, ...(nom === "schema" ? {} : { outline: trait }), altText: { title: legende, description: legende, name: nom } })] }),
    new X.Paragraph({ style: "Legende", children: [new X.TextRun(typo(`Figure ${++figure} : ${legende}`))] })]; };

/** Annexe : les commandes de lecture de commandes.txt, marque par marque. */
const commandes = () => { const noms = { cisco: "Cisco", arubacx: "Aruba CX", hp: "HP / ArubaOS-Switch", planet: "Planet", netgear: "Netgear", comnet: "ComNet", mikrotik: "MikroTik", huawei: "Huawei / H3C", juniper: "Juniper", ruckus: "Ruckus / Brocade", dell: "Dell", allied: "Allied Telesis", extreme: "Extreme", dlink: "D-Link", zyxel: "Zyxel", tplink: "TP-Link", defaut: "Marque non reconnue" };
  const l = [["Marque", "Commandes envoyées", "Sauvegarde"]]; let c;
  for (const s of fs.readFileSync(path.join(__dirname, "../releve-switchs/commandes.txt"), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const m = /^\[(\w+)\]/.exec(s), t = s.trim();
    if (m) l.push((c = [noms[m[1]] ?? m[1], [], ""])); else if (!c || !t || t.startsWith("#")) continue;
    else if (t.startsWith("sauvegarde:")) c[2] = t.slice(11).split("||").map((x) => x.trim()).join(" ou "); else { const v = t.split("||").map((x) => x.trim()); c[1].push(v[0] + (v.length > 1 ? " (ou variante)" : "")); }
  }
  return T([17, 60, 23], l[0], ...l.slice(1).map(([a, b, d]) => [a, b.join(", "), d])); };

const corps = require("./texte.cjs")({ version, P, H1, H2, L, N, T, IMG, commandes });
const logo = fs.readFileSync(path.join(__dirname, "../src/assets/logo-ineo.png")), [lw, lh] = dimensions(path.join(__dirname, "../src/assets/logo-ineo.png"));
const image = (w) => new X.ImageRun({ type: "png", data: logo, transformation: { width: w, height: Math.round((w * lh) / lw) }, altText: { title: "INEO", description: "Logo INEO", name: "logo" } });
const centre = (t, size, o = {}, p = {}) => new X.Paragraph({ alignment: X.AlignmentType.CENTER, children: [new X.TextRun({ text: t, size, ...o })], ...p });
const filet = { style: X.BorderStyle.SINGLE, size: 12, color: BLEU, space: 14 };
const couverture = [
  new X.Paragraph({ children: [image(200)], spacing: { after: 3000 } }),
  centre("CARTOVIGIE", 56, { bold: true, color: BLEU }, { border: { top: filet }, spacing: { after: 60 } }),
  centre("Documentation technique", 36, { color: BLEU }, { spacing: { after: 60 } }),
  centre(`Version ${version.replace(/\.0$/, "")} de l\u2019outil`, 24, {}, { border: { bottom: filet }, spacing: { after: 3800 } }),
  new X.Paragraph({ children: [new X.TextRun({ text: "Suivi du document", bold: true })], spacing: { after: 80 } }),
  ...T([13, 17, 28, 42], ["Version", "Date", "Rédacteur", "Modifications"], ...SUIVI),
  P("Document interne à la cellule technique. Les noms, adresses et positions visibles sur les captures sont fictifs."),
];
const sommaire = [new X.Paragraph({ pageBreakBefore: true, spacing: { after: 200 }, children: [new X.TextRun({ text: "Sommaire", size: 32, bold: true, color: BLEU })] }),
  new X.TableOfContents("Sommaire", { hyperlink: true, headingStyleRange: "1-2", beginDirty: false, cachedEntries: titres.map((x, i) => ({ title: x.t, level: x.niveau, page: pages[x.t] ?? 0, href: "t" + (i + 1) })) })];
/** Cartouche répété en haut de chaque page. */
const cartouche = () => { const l = [2300, 5038, 2300], milieu = X.VerticalAlign.CENTER, petit = (children) => new X.Paragraph({ style: "Cartouche", children });
  return new X.Table({ width: { size: LARGEUR, type: X.WidthType.DXA }, columnWidths: l, rows: [new X.TableRow({ children: [
    cellule(l[0], [petit([image(88)])], { verticalAlign: milieu }),
    cellule(l[1], [centre("CARTOVIGIE", 22, { bold: true }), centre("Documentation technique", 20)], { verticalAlign: milieu }),
    cellule(l[2], [petit([new X.TextRun({ text: `Version ${SUIVI.filter((v) => v[0]).at(-1)[0]} du ${DATE}` })]), petit([new X.TextRun({ children: ["Page ", X.PageNumber.CURRENT, " sur ", X.PageNumber.TOTAL_PAGES] })])], { verticalAlign: milieu })] })] }); };
const style = (size, before, after) => ({ run: { font: police, size, bold: true, color: BLEU }, paragraph: { spacing: { before, after }, keepNext: true } });
const niveauListe = (format, text) => [{ level: 0, format, text, alignment: X.AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }];
const vide = () => [new X.Paragraph({ children: [] })];
const doc = new X.Document({
  title: "Cartovigie : documentation technique", creator: "INEO, cellule technique", description: "Documentation technique de l'outil Cartovigie et de ses scripts",
  styles: { default: { document: { run: { font: police, size: 22 } }, heading1: style(32, 360, 160), heading2: style(26, 240, 100) },
    paragraphStyles: [{ id: "Cartouche", name: "Cartouche", basedOn: "Normal", run: { size: 18 }, paragraph: { alignment: X.AlignmentType.CENTER } }, { id: "Legende", name: "caption", basedOn: "Normal", run: { italics: true, size: 18, color: "44546A" }, paragraph: { alignment: X.AlignmentType.CENTER, spacing: { after: 200 } } },
      ...[1, 2].map((n) => ({ id: "TOC" + n, name: "toc " + n, basedOn: "Normal", paragraph: { indent: { left: n === 1 ? 0 : 220 }, spacing: { after: 70 }, tabStops: [{ type: X.TabStopType.RIGHT, position: LARGEUR, leader: X.LeaderType.DOT }] } }))] },
  numbering: { config: [{ reference: "tirets", levels: niveauListe(X.LevelFormat.BULLET, "-") }, { reference: "etapes", levels: niveauListe(X.LevelFormat.DECIMAL, "%1.") }] },
  sections: [{ properties: { titlePage: true, page: { size: { width: 11906, height: 16838 }, margin: { top: 1900, bottom: 1130, left: 1134, right: 1134, header: 600, footer: 500 } } },
    headers: { first: new X.Header({ children: vide() }), default: new X.Header({ children: [cartouche(), ...vide()] }) },
    footers: { first: new X.Footer({ children: vide() }), default: new X.Footer({ children: [centre("INEO - Cellule technique - Document interne, ne pas diffuser", 16, { color: "595959" })] }) },
    children: [...couverture, ...sommaire, ...corps.flat()] }],
});
X.Packer.toBuffer(doc).then((b) => { fs.writeFileSync(sortie, b); fs.writeFileSync(sortie + ".titres.json", JSON.stringify(titres.map((x) => x.t))); });
