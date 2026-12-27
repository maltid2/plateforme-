// Fabrique la documentation technique (Word). Le texte est ici ; les captures sont dans doc/images.
// Demande le module npm « docx » (npm install --no-save docx).
//   node doc/documentation.cjs <fichier.docx> [pages.json]     (pages.json : { "titre": page } pour le sommaire)
const fs = require("fs"), path = require("path"), X = require("docx");
const { version } = require("../package.json");
const [sortie, fPages] = process.argv.slice(2), pages = fPages && fs.existsSync(fPages) ? JSON.parse(fs.readFileSync(fPages, "utf8")) : {};
const ENCRE = "0B2636", NUIT = "06314A", GRIS = "5B6F7A", TRAIT = "C9D6DC", LARGEUR = 9638;
const police = "Calibri", titres = [];

/** Typographie française : apostrophe courbe, espaces insécables. */
const typo = (t) => t.replace(/« /g, "«\u00A0").replace(/ ([»:;?!])/g, "\u00A0$1").replace(/'/g, "\u2019");
/** « **gras** » et « `code` » dans un texte. */
const morceaux = (t, o = {}) => t.split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((m) =>
  m.startsWith("**") ? new X.TextRun({ ...o, text: typo(m.slice(2, -2)), bold: true })
  : m.startsWith("`") ? new X.TextRun({ ...o, text: m.slice(1, -1), font: "Consolas", size: (o.size ?? 22) - 2 })
  : new X.TextRun({ ...o, text: typo(m) }));
const P = (t, o = {}) => new X.Paragraph({ children: morceaux(t, o.run), spacing: { after: 150, line: 281 }, ...o });
/** Un chapitre ouvre une page, sauf `suite` : à la suite du précédent. */
const titre = (niveau) => (brut, suite) => { const t = typo(brut); titres.push({ t, niveau }); const id = "t" + titres.length;
  return new X.Paragraph({ heading: X.HeadingLevel["HEADING_" + niveau], pageBreakBefore: niveau === 1 && !suite, spacing: suite ? { before: 480, after: 200 } : undefined, children: [new X.BookmarkStart(id, titres.length), new X.TextRun(t), new X.BookmarkEnd(titres.length)] }); };
const H1 = titre(1), H2 = titre(2);
const L = (...l) => l.map((t, i) => new X.Paragraph({ numbering: { reference: "puces", level: 0 }, children: morceaux(t), spacing: { after: i === l.length - 1 ? 170 : 70, line: 270 } }));
let liste = 0;
const N = (...l) => { liste++; return l.map((t, i) => new X.Paragraph({ numbering: { reference: "etapes", level: 0, instance: liste }, children: morceaux(t), spacing: { after: i === l.length - 1 ? 170 : 80, line: 270 } })); };
const bord = { style: X.BorderStyle.SINGLE, size: 4, color: TRAIT }, bords = { top: bord, bottom: bord, left: bord, right: bord };
/** Tableau : largeurs en parts, première ligne en en-tête. */
const T = (parts, ...lignes) => {
  const total = parts.reduce((a, b) => a + b), l = parts.map((p) => Math.floor((LARGEUR * p) / total)); l[l.length - 1] += LARGEUR - l.reduce((a, b) => a + b);
  return [new X.Table({ width: { size: LARGEUR, type: X.WidthType.DXA }, columnWidths: l, rows: lignes.map((cases, i) => new X.TableRow({ tableHeader: i === 0, cantSplit: true, children: cases.map((c, j) => new X.TableCell({
    width: { size: l[j], type: X.WidthType.DXA }, borders: bords, margins: { top: 70, bottom: 70, left: 110, right: 110 }, verticalAlign: X.VerticalAlign.CENTER,
    shading: i === 0 ? { type: X.ShadingType.CLEAR, fill: "E7EDF0", color: "auto" } : undefined,
    children: String(c).split("\n").map((t) => new X.Paragraph({ children: morceaux(t, i === 0 ? { bold: true, size: 20 } : { size: 20 }), spacing: { after: 0, line: 250 } })) })) })) }),
    new X.Paragraph({ children: [], spacing: { after: 140 } })];
};
let figure = 0;
const dimensions = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
/** Capture et sa légende, sur la même page ; `large` en pixels (642 = toute la largeur). */
const IMG = (nom, large, legende) => { const f = path.join(__dirname, "images", nom + ".png"), [w, h] = dimensions(f);
  return [new X.Paragraph({ alignment: X.AlignmentType.CENTER, keepNext: true, spacing: { before: 100, after: 60 }, children: [new X.ImageRun({ type: "png", data: fs.readFileSync(f), transformation: { width: large, height: Math.round((large * h) / w) }, altText: { title: legende, description: legende, name: nom } })] }),
    new X.Paragraph({ alignment: X.AlignmentType.CENTER, spacing: { after: 200 }, children: [new X.TextRun({ text: `Figure ${++figure}\u00A0– ${typo(legende)}`, size: 18, italics: true, color: GRIS })] })]; };

/** Annexe : les commandes de lecture de commandes.txt, marque par marque. */
const commandes = () => { const noms = { cisco: "Cisco", arubacx: "Aruba CX", hp: "HP / ArubaOS-Switch", planet: "Planet", netgear: "Netgear", comnet: "ComNet", mikrotik: "MikroTik", huawei: "Huawei / H3C", juniper: "Juniper", ruckus: "Ruckus / Brocade", dell: "Dell", allied: "Allied Telesis", extreme: "Extreme", dlink: "D-Link", zyxel: "Zyxel", tplink: "TP-Link", defaut: "Marque non reconnue" };
  const l = [["Marque", "Commandes envoyées", "Sauvegarde"]]; let c;
  for (const s of fs.readFileSync(path.join(__dirname, "../releve-switchs/commandes.txt"), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const m = /^\[(\w+)\]/.exec(s), t = s.trim();
    if (m) l.push((c = [noms[m[1]] ?? m[1], [], ""])); else if (!c || !t || t.startsWith("#")) continue;
    else if (t.startsWith("sauvegarde:")) c[2] = t.slice(11).split("||").map((x) => "`" + x.trim() + "`").join(" ou "); else { const v = t.split("||").map((x) => x.trim()); c[1].push(v[0] + (v.length > 1 ? " (ou variante)" : "")); }
  }
  return T([17, 60, 23], l[0], ...l.slice(1).map(([a, b, d]) => ["**" + a + "**", b.join(" ; "), d])); };

const corps = require("./texte.cjs")({ version, P, H1, H2, L, N, T, IMG, commandes });
const logo = fs.readFileSync(path.join(__dirname, "../src/assets/logo-ineo.png")), [lw, lh] = dimensions(path.join(__dirname, "../src/assets/logo-ineo.png"));
const image = (w) => new X.ImageRun({ type: "png", data: logo, transformation: { width: w, height: Math.round((w * lh) / lw) }, altText: { title: "INEO", description: "Logo INEO", name: "logo" } });
const style = (size, color, before, after) => ({ run: { font: police, size, bold: true, color }, paragraph: { spacing: { before, after }, keepNext: true } });
const ligne = (a, b) => new X.Paragraph({ tabStops: [{ type: X.TabStopType.LEFT, position: 2600 }], spacing: { after: 70 }, children: [new X.TextRun({ text: a, color: GRIS }), new X.TextRun("\t" + b)] });
const couverture = [
  new X.Paragraph({ children: [image(210)], spacing: { before: 600, after: 3000 } }),
  new X.Paragraph({ children: [new X.TextRun({ text: "Carto Réseau", size: 60, bold: true, color: NUIT })], spacing: { after: 80 } }),
  new X.Paragraph({ children: [new X.TextRun({ text: "Documentation technique", size: 32 })], spacing: { after: 3200 } }),
  ligne("Version", version.replace(/\.0$/, "")), ligne("Date", "27 décembre 2026"), ligne("Rédigé par", "……………………"), ligne("Pour", "Cellule technique"),
  P("Document interne, à ne pas diffuser en dehors du service. Le site, les adresses et les machines visibles sur les captures sont fictifs.", { spacing: { before: 500 }, run: { size: 20, color: GRIS } }),
];
const sommaire = [new X.Paragraph({ pageBreakBefore: true, spacing: { after: 200 }, children: [new X.TextRun({ text: "Sommaire", size: 34, bold: true, color: NUIT })] }),
  new X.TableOfContents("Sommaire", { hyperlink: true, headingStyleRange: "1-2", beginDirty: false, cachedEntries: titres.map((x, i) => ({ title: x.t, level: x.niveau, page: pages[x.t] ?? 0, href: "t" + (i + 1) })) })];
const doc = new X.Document({
  title: "Carto Réseau : documentation technique", creator: "INEO, cellule technique", description: "Documentation technique de l'outil Topologie réseau et de ses scripts",
  styles: { default: { document: { run: { font: police, size: 22, color: ENCRE } }, heading1: style(34, NUIT, 0, 200), heading2: style(26, NUIT, 280, 120) },
    paragraphStyles: [1, 2].map((n) => ({ id: "TOC" + n, name: "toc " + n, basedOn: "Normal", run: { font: police, size: n === 1 ? 22 : 21, color: ENCRE }, paragraph: { indent: { left: n === 1 ? 0 : 320 }, spacing: { before: n === 1 ? 110 : 0, after: 30 }, tabStops: [{ type: X.TabStopType.RIGHT, position: LARGEUR, leader: X.LeaderType.DOT }] } })) },
  numbering: { config: [
    { reference: "puces", levels: [{ level: 0, format: X.LevelFormat.BULLET, text: "•", alignment: X.AlignmentType.LEFT, style: { run: { color: ENCRE }, paragraph: { indent: { left: 440, hanging: 260 } } } }] },
    { reference: "etapes", levels: [{ level: 0, format: X.LevelFormat.DECIMAL, text: "%1.", alignment: X.AlignmentType.LEFT, style: { run: { color: ENCRE }, paragraph: { indent: { left: 480, hanging: 380 } } } }] }] },
  sections: [{ properties: { titlePage: true, page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1130, left: 1134, right: 1134, header: 500, footer: 450 } } },
    headers: { first: new X.Header({ children: [new X.Paragraph({ children: [] })] }), default: new X.Header({ children: [new X.Paragraph({ tabStops: [{ type: X.TabStopType.RIGHT, position: LARGEUR }], children: [image(70), new X.TextRun({ text: "\tCarto Réseau, documentation technique", size: 17, color: GRIS })] })] }) },
    footers: { first: new X.Footer({ children: [new X.Paragraph({ children: [] })] }), default: new X.Footer({ children: [new X.Paragraph({ tabStops: [{ type: X.TabStopType.RIGHT, position: LARGEUR }], children: [new X.TextRun({ children: ["Document interne\tPage ", X.PageNumber.CURRENT], size: 17, color: GRIS })] })] }) },
    children: [...couverture, ...sommaire, ...corps.flat()] }],
});
X.Packer.toBuffer(doc).then((b) => { fs.writeFileSync(sortie, b); fs.writeFileSync(sortie + ".titres.json", JSON.stringify(titres.map((x) => x.t))); });
