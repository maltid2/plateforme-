// Contrôle axe-core (WCAG 2.1 AA) de chaque écran, clair et sombre, menu et recherche ouverts.
const { chromium } = require("playwright"), fs = require("fs");
const source = fs.readFileSync(__dirname + "/axe/node_modules/axe-core/axe.min.js", "utf8");
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  await Promise.all([false, true].map(async (sombre) => {
    const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
    await p.goto("file://" + __dirname + "/proto/dist/index.html"); if (sombre) await p.click("#theme");
    await p.waitForFunction("window.pret", null, { timeout: 50000 }); await p.evaluate(source);
    for (const e of ["site", "baie", "plan", "cam", "carte", "charte", "menu", "recherche"]) {
      if (e === "menu") await p.click("[data-menu=importer]"); else if (e === "recherche") { await p.keyboard.press("Escape"); await p.fill("#q", "sw"); } else await p.click(`#rail [data-e=${e}]`);
      await p.waitForTimeout(e === "baie" ? 1500 : 250);
      const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })).violations.map((x) => `${x.id} (${x.nodes.length}) ${x.nodes.slice(0, 3).map((n) => n.target.join(" ") + " " + (n.any[0]?.data?.contrastRatio ?? "")).join(" | ")}`));
      console.log(sombre ? "sombre" : "clair ", e, v.length ? v.join("\n    ") : "0 défaut");
    }
  }));
  await b.close();
})().catch((e) => { console.log("KO", e.message.slice(0, 300)); process.exit(1); });
