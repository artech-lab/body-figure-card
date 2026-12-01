// Traces assets/figure.png with the tracer of the card (bfcTraceImage, the same code that traces a
// custom image in the browser) and writes the result into BFC_FIGURE in dist/body-figure-card.js.
// Run it after replacing assets/figure.png (a PNG with transparency, or a dark figure on a light
// background).
// Needs the dev dependencies:  npm install && npx playwright install chromium
// Run with:  npm run figure   (CHROME_PATH=/path/to/chrome to use another browser)
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const ROOT = path.join(__dirname, "..");
const CARD = path.join(ROOT, "dist", "body-figure-card.js");
const IMAGE = path.join(ROOT, "assets", "figure.png");
const START = "/* BFC_FIGURE_START */";
const END = "/* BFC_FIGURE_END */";

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error("PAGE ERROR", e.message));
  await page.setContent("<!doctype html><html><body></body></html>");
  await page.addScriptTag({ path: CARD });
  const url = "data:image/png;base64," + fs.readFileSync(IMAGE).toString("base64");
  const fig = await page.evaluate((u) => bfcTraceImage(u), url);
  await browser.close();
  if (!fig || !fig.path) throw new Error("nothing traced in " + IMAGE);

  const block = START + "\nconst BFC_FIGURE = {\n" +
    "  path: " + JSON.stringify(fig.path) + ",\n" +
    "  box: " + JSON.stringify(fig.box) + ",\n" +
    "  rule: " + JSON.stringify(fig.rule) + "\n};\n" + END;
  const src = fs.readFileSync(CARD, "utf8");
  const a = src.indexOf(START), b = src.indexOf(END);
  if (a < 0 || b < a) throw new Error("markers not found in " + CARD);
  fs.writeFileSync(CARD, src.slice(0, a) + block + src.slice(b + END.length));
  console.log("BFC_FIGURE updated: " + fig.path.length + " characters, " + (fig.path.match(/M/g) || []).length +
    " outlines, box " + JSON.stringify(fig.box));
})();
