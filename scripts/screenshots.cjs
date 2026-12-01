// Regenerates the README images with fictional demo data (no real measurements).
// The weight change comes from simulated hourly long-term statistics, as on a real instance.
// Needs the dev dependencies:  npm install && npx playwright install chromium
// Run with:  npm run screenshots   (CHROME_PATH=/path/to/chrome to use another browser)
const { chromium } = require("playwright");
const mdi = require("@mdi/js");
const path = require("path");
const fs = require("fs");
const ROOT = path.join(__dirname, "..");
const CARD = path.join(ROOT, "dist", "body-figure-card.js");
const OUT = path.join(ROOT, "images");
const ORIGIN = "http://ha.local";

const icons = {
  "mdi:human": mdi.mdiHuman, "mdi:trending-down": mdi.mdiTrendingDown, "mdi:trending-up": mdi.mdiTrendingUp,
  "mdi:trending-neutral": mdi.mdiTrendingNeutral, "mdi:water-percent": mdi.mdiWaterPercent,
  "mdi:calendar-account": mdi.mdiCalendarAccount
};

const THEMES = {
  dark: "--primary-color:#03a9f4;--primary-text-color:#e1e1e1;--secondary-text-color:#9b9b9b;--card-background-color:#1c1c1c;--secondary-background-color:#282828;--disabled-text-color:#6f6f6f;--divider-color:rgba(225,225,225,.12);background:#111111;",
  light: "--primary-color:#03a9f4;--primary-text-color:#212121;--secondary-text-color:#727272;--card-background-color:#ffffff;--secondary-background-color:#f5f5f5;--disabled-text-color:#bdbdbd;--divider-color:rgba(0,0,0,.12);background:#fafafa;"
};
const html = (theme) => `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;padding:20px;font-family:Inter,Roboto,"DejaVu Sans",sans-serif;-webkit-font-smoothing:antialiased;${THEMES[theme]}}
#host{width:430px}</style></head><body><div id="host"></div><script>
const ICONS = ${JSON.stringify(icons)};
customElements.define("ha-card", class extends HTMLElement { constructor(){ super(); this.attachShadow({mode:"open"}).innerHTML =
 '<style>:host{display:block;background:var(--card-background-color);border-radius:12px;border:1px solid var(--divider-color);color:var(--primary-text-color);box-sizing:border-box;overflow:hidden}</style><slot></slot>'; } });
customElements.define("ha-icon", class extends HTMLElement {
  static get observedAttributes(){ return ["icon"]; }
  connectedCallback(){ this.render(); } attributeChangedCallback(){ this.render(); }
  render(){ if(!this.shadowRoot) this.attachShadow({mode:"open"}); const p = ICONS[this.getAttribute("icon")] || "";
    this.shadowRoot.innerHTML = '<style>:host{display:inline-flex;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px)}svg{width:100%;height:100%;fill:currentColor}</style><svg viewBox="0 0 24 24"><path d="'+p+'"/></svg>'; }
});
</script></body></html>`;

/* a fictional person on a fictional scale (a Bodymiscale-like device) */
function demo(lang, now) {
  const H = 3600000, DAY = 86400000;
  const sensors = [
    ["sensor.demo_weight", "78.4", "kg", "weight", "weight"],
    ["sensor.demo_muscle_mass", "55.4", "kg", "muscle_mass", "weight"],
    ["sensor.demo_body_fat", "21.6", "%", "body_fat", null],
    ["sensor.demo_bone_mass", "3.1", "kg", "bone_mass", "weight"],
    ["sensor.demo_water", "56.8", "%", "water", null],
    ["sensor.demo_metabolic_age", "31", "years", "metabolic_age", null],
    ["sensor.demo_bmi", "24.2", null, "bmi", null],
    ["sensor.demo_last_measurement_time", new Date(now - 2 * H - 7 * 60000).toISOString(), null, "last_measurement_time", "timestamp"]
  ];
  const states = {}, entities = {};
  for (const [id, state, unit, key, dc] of sensors) {
    const attributes = {};
    if (unit) attributes.unit_of_measurement = unit;
    if (dc) attributes.device_class = dc;
    states[id] = { state, attributes };
    entities[id] = { entity_id: id, device_id: "demo_person", platform: "bodymiscale", translation_key: key };
  }
  /* hourly statistics of the weight around 7 days ago */
  const stats = [];
  for (let t = now - 10 * DAY; t < now - 6 * DAY; t += H) stats.push({ start: t - (t % H), end: t - (t % H) + H, mean: 79.0 });
  return { hass: { language: lang, locale: { language: lang, number_format: "language" }, states, entities }, stats };
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const shot = async (file, theme, lang) => {
    const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 470, height: 1000 } });
    page.on("pageerror", (e) => console.error("PAGE ERROR", e.message));
    await page.route(ORIGIN + "/**", (route) => route.fulfill({ contentType: "text/html", body: html(theme) }));
    await page.goto(ORIGIN + "/");
    await page.addScriptTag({ path: CARD });
    await page.evaluate((d) => {
      d.hass.callWS = async (msg) => ({ [msg.statistic_ids[0]]: d.stats });
      const card = document.createElement("body-figure-card");
      card.setConfig({ type: "custom:body-figure-card" });
      document.getElementById("host").appendChild(card);
      card.hass = d.hass;
      window.card = card;
    }, demo(lang, Date.now()));
    await page.waitForFunction(() => !window.card.shadowRoot.getElementById("delta").hidden);
    await page.waitForTimeout(600);
    await page.locator("#host").screenshot({ path: file });
    await page.close();
    console.log("wrote", path.relative(ROOT, file));
  };
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "bfc-shots-"));
  await shot(path.join(tmp, "dark-en.png"), "dark", "en");
  await shot(path.join(OUT, "light-it.png"), "light", "it");

  /* composite preview: English dark on the left, Italian light on the right */
  const b64 = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
  const fig = (f, t) => `<figure><img src="${b64(f)}"><figcaption>${t}</figcaption></figure>`;
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1100, height: 1200 } });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;font-family:Inter,Roboto,"DejaVu Sans",sans-serif;-webkit-font-smoothing:antialiased}
    #c{display:inline-flex;gap:28px;align-items:flex-start;padding:30px 32px 26px;background:#111111;}
    figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:10px}
    img{width:470px;display:block}
    figcaption{color:#9b9b9b;font-size:15px;letter-spacing:.2px}
  </style></head><body><div id="c">
    ${fig(path.join(tmp, "dark-en.png"), "Dark theme, English")}
    ${fig(path.join(OUT, "light-it.png"), "Light theme, Italian")}
  </div></body></html>`);
  await page.waitForTimeout(300);
  await page.locator("#c").screenshot({ path: path.join(OUT, "preview.png") });
  await page.close();
  console.log("wrote images/preview.png");
  fs.rmSync(tmp, { recursive: true, force: true });
  await browser.close();
})();
