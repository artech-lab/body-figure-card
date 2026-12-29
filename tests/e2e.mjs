// End-to-end test in a real browser engine, with a simulated Home Assistant.
// Requires the dev dependencies:  npm install && npx playwright install chromium
// Run with:  npm run test:e2e   (a few seconds; CHROME_PATH=/path/to/chrome to use another browser)
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const CARD = fileURLToPath(new URL("../dist/body-figure-card.js", import.meta.url));

const STUBS = `
<style>body{margin:0;padding:16px;background:#111;font-family:sans-serif;
  --primary-color:#03a9f4;--primary-text-color:#e1e1e1;--secondary-text-color:#9b9b9b;
  --card-background-color:#1c1c1c;--divider-color:rgba(225,225,225,.12);}
  #host{width:420px}</style>
<div id="host"></div>
<script>
customElements.define("ha-card", class extends HTMLElement {
  constructor(){ super(); this.attachShadow({mode:"open"}).innerHTML = '<slot></slot>'; }
});
customElements.define("ha-icon", class extends HTMLElement {});
customElements.define("ha-form", class extends HTMLElement {});
const H = 3600000, DAY = 86400000;
window.KCAL = [2884, 3105, 3684, 2978, 2980, 2509, 2293, 2750, 3010, 2600, 3300, 2400, 2900, 1200];
window.makeHass = function (lang, opts) {
  opts = opts || {};
  const log = { ws: [], more: [] };
  window.__log = log;
  const now = Date.now();
  const states = {}, entities = {};
  const add = function (id, state, unit, key, dc, device, extra) {
    const attributes = Object.assign({ friendly_name: id }, extra || {});
    if (unit) attributes.unit_of_measurement = unit;
    if (dc) attributes.device_class = dc;
    states[id] = { state: String(state), attributes: attributes, last_updated: new Date(now - H).toISOString() };
    entities[id] = { entity_id: id, device_id: device || "person", platform: device === "phone" ? "health_connect" : "bodymiscale", translation_key: key };
  };
  if (!opts.empty) {
    states["bodymiscale.demo"] = { state: "ok", attributes: { friendly_name: opts.person || "Demo" } };
    add("sensor.demo_weight", opts.weight || "80", opts.unit || "kg", "weight", "weight");
    add("sensor.demo_muscle_mass", "56", "kg", "muscle_mass", "weight");
    add("sensor.demo_body_fat", "25", "%", "body_fat");
    add("sensor.demo_bone_mass", "3", "kg", "bone_mass", "weight");
    add("sensor.demo_water", "55", "%", "water");
    add("sensor.demo_metabolic_age", "35", null, "metabolic_age");
    add("sensor.demo_bmi", "24.7", null, "bmi");
    add("sensor.demo_body_score", "71", null, "body_score");
    add("sensor.demo_basal_metabolism", "1878", "kcal", "basal_metabolism");
    add("sensor.demo_last_measurement_time", new Date(now - 5 * 60000).toISOString(), null, "last_measurement_time", "timestamp");
    add("sensor.demo_weight_change", "-1.25", "kg", null, null, "other");
    add("sensor.phone_total_calories_burned", "152340", "kcal", null, null, "phone", { state_class: "total_increasing" });
    add("sensor.phone_active_calories_burned", "61200", "kcal", null, null, "phone", { state_class: "total_increasing" });
  }
  return {
    language: lang, locale: { language: lang, number_format: "language", time_format: "24", time_zone: "server" },
    config: { time_zone: "UTC" }, states: states, entities: entities,
    user: { is_admin: true },
    callWS: async function (msg) {
      log.ws.push(msg);
      await new Promise((r) => setTimeout(r, 5));
      if (msg.type === "recorder/statistics_during_period") {
        if (opts.wsFail) throw new Error("not allowed");
        if (msg.period === "day") {
          const start = Date.parse(msg.start_time), rows = [];
          for (let t = start, i = 0; t < now; t += DAY, i++) rows.push({ start: t, end: t + DAY, change: window.KCAL[i % window.KCAL.length] });
          return { [msg.statistic_ids[0]]: opts.energyFew ? rows.slice(-1) : rows };
        }
        const t = now - 7 * DAY;
        return { "sensor.demo_weight": [{ start: t - 2 * H, mean: 81.4 }, { start: t - H, mean: 80.6 }, { start: t + H, mean: 70 }] };
      }
      throw new Error("unexpected " + msg.type);
    }
  };
};
window.mount = function (config, hass) {
  const card = document.createElement("body-figure-card");
  card.setConfig(Object.assign({ type: "custom:body-figure-card" }, config));
  card.addEventListener("hass-more-info", function (ev) { window.__log.more.push(ev.detail.entityId); });
  document.getElementById("host").innerHTML = "";
  document.getElementById("host").appendChild(card);
  card.hass = hass;
  window.card = card;
  return card;
};
window.mountEditor = function (config, hass) {
  const ed = document.createElement("body-figure-card-editor");
  window.__configs = [];
  ed.addEventListener("config-changed", (ev) => { window.__configs.push(ev.detail.config); });
  document.getElementById("host").innerHTML = "";
  document.getElementById("host").appendChild(ed);
  ed.setConfig(config);
  ed.hass = hass;
  window.editor = ed;
  return ed;
};
/* a PNG of a white plus sign on a black background, as a data URL */
window.plusPng = function () {
  const c = document.createElement("canvas");
  c.width = 120; c.height = 120;
  const x = c.getContext("2d");
  x.fillStyle = "#000"; x.fillRect(0, 0, 120, 120);
  x.fillStyle = "#fff"; x.fillRect(50, 10, 20, 100); x.fillRect(10, 50, 100, 20);
  return c.toDataURL("image/png");
};
</script>`;

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage();
const errors = [], warnings = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "warning") warnings.push(m.text()); });
await page.setContent("<!doctype html><html><head><meta charset='utf-8'></head><body>" + STUBS + "</body></html>");
await page.addScriptTag({ path: CARD });

const sr = (fn, arg) => page.evaluate(new Function("arg", "const r = window.card.shadowRoot; return (" + fn + ")(r, arg);"), arg);
const waitDelta = () => page.waitForFunction(() => !window.card.shadowRoot.getElementById("delta").hidden, null, { timeout: 3000 });
let passed = 0;
const step = async (name, fn) => {
  await fn();
  passed += 1;
  console.log("ok - " + name);
};

await step("registers the card and its editor", async () => {
  const r = await page.evaluate(() => [!!customElements.get("body-figure-card"), !!customElements.get("body-figure-card-editor"),
    window.customCards.filter((c) => c.type === "body-figure-card").length]);
  assert.deepEqual(r, [true, true, 1]);
});

const waitEnergy = () => page.waitForFunction(() => {
  const r = window.card.shadowRoot;
  return r.getElementById("energy") && !r.getElementById("energy").hidden && (r.querySelector(".flame") || !r.getElementById("enodata").hidden);
}, null, { timeout: 3000 });
const setWidth = (w) => page.evaluate((x) => { document.getElementById("host").style.width = x + "px"; }, w);

await step("zero configuration: the person, the weight, the composition, the BMI, the score and seven flames", async () => {
  await page.evaluate(() => window.mount({}, window.makeHass("en")));
  await waitDelta();
  await waitEnergy();
  const r = await sr((root) => ({
    title: root.getElementById("title").textContent,
    sub: root.getElementById("hsubt").textContent,
    tot: root.getElementById("tot").textContent,
    delta: root.getElementById("delta").textContent,
    icon: root.getElementById("deltaico").getAttribute("icon"),
    rows: Array.from(root.querySelectorAll(".crow")).map((n) => n.textContent),
    bands: root.querySelectorAll(".fband").length,
    water: root.getElementById("xwater").textContent,
    age: root.getElementById("xage").textContent,
    bmi: root.getElementById("bmival").textContent + " " + root.getElementById("bmicat").textContent,
    segs: root.querySelectorAll(".band .seg").length,
    ticks: Array.from(root.querySelectorAll(".tick")).map((n) => n.textContent),
    marker: root.getElementById("marker").style.left,
    score: root.querySelector("#ring text").textContent,
    clip: root.querySelector("#svg clipPath path").getAttribute("clip-rule"),
    label: root.getElementById("svg").getAttribute("aria-label"),
    flames: root.querySelectorAll(".flame").length,
    days: Array.from(root.querySelectorAll(".fday")).map((n) => n.textContent),
    hot: root.querySelector(".fval.hot").textContent,
    avg: root.getElementById("eavg").textContent,
    etitle: root.querySelector(".etitle").textContent,
    bmr: Array.from(root.querySelectorAll(".bmrlab")).map((n) => n.textContent),
    icons: Array.from(root.querySelectorAll(".xit ha-icon, .hicon ha-icon")).map((n) => n.getAttribute("icon"))
  }));
  assert.equal(r.title, "Demo");
  assert.match(r.sub, /^Weighed (today|yesterday) at \d\d:\d\d$/);
  assert.equal(r.tot, "80.0kg");
  assert.equal(r.delta, "−0.6 kg in 7 days");
  assert.equal(r.icon, "mdi:trending-down");
  assert.deepEqual(r.rows, ["Muscle56.0 kg70%", "Fat20.0 kg25%", "Bone3.0 kg4%", "Other1.0 kg1%"]);
  assert.equal(r.bands, 4);
  assert.equal(r.water, "55.0%");
  assert.equal(r.age, "35 years");
  assert.equal(r.bmi, "24.7 Normal weight");
  assert.equal(r.segs, 5);
  assert.deepEqual(r.ticks, ["18.5", "25", "30", "35"]);
  assert.equal(r.marker, "38.8%");
  assert.equal(r.score, "71");
  assert.equal(r.clip, "evenodd");
  assert.match(r.label, /^Body composition: Muscle 56.0 kg \(70%\)/);
  assert.equal(r.flames, 7);
  assert.equal(r.days.length, 7);
  assert.equal(r.days[6], "today");
  assert.equal(r.hot, "3.7K");
  assert.equal(r.avg, "avg 3,023 kcal");
  assert.equal(r.etitle, "Energy burned · 7 days");
  assert.deepEqual(r.bmr, ["basal", "1,878"]);
  assert.deepEqual(r.icons, ["mdi:human-handsup", "mdi:water-percent", "mdi:cake-variant"]);
  const ws = await page.evaluate(() => window.__log.ws.map((m) => [m.period, m.statistic_ids.join(), (m.types || []).join()]));
  assert.deepEqual(ws.sort(), [["day", "sensor.phone_total_calories_burned", "change"], ["hour", "sensor.demo_weight", "mean,state"]]);
});

/* every interactive element and the sensor it must open */
const TARGETS = [
  ["#tot", "sensor.demo_weight"], ["#delta", "sensor.demo_weight"],
  [".crow[data-part='muscle']", "sensor.demo_muscle_mass"], [".crow[data-part='fat']", "sensor.demo_body_fat"],
  [".crow[data-part='bone']", "sensor.demo_bone_mass"], [".crow[data-part='other']", "sensor.demo_weight"],
  [".fband[data-part='muscle']", "sensor.demo_muscle_mass"], [".fband[data-part='fat']", "sensor.demo_body_fat"],
  [".fband[data-part='bone']", "sensor.demo_bone_mass"], [".fband[data-part='other']", "sensor.demo_weight"],
  ["#bmi", "sensor.demo_bmi"], ["#xw", "sensor.demo_water"], ["#xa", "sensor.demo_metabolic_age"],
  ["#score", "sensor.demo_body_score"], ["#hsub", "sensor.demo_last_measurement_time"],
  [".flame[data-i='0']", "sensor.phone_total_calories_burned"], [".flame[data-i='6']", "sensor.phone_total_calories_burned"],
  [".bmr", "sensor.demo_basal_metabolism"]
];
const fire = (how) => sr((root, arg) => {
  window.__log.more = [];
  const out = [];
  for (const [sel] of arg.targets) {
    const el = root.querySelector(sel);
    if (!el) { out.push("missing " + sel); continue; }
    if (arg.how === "click") el.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
    else el.dispatchEvent(new KeyboardEvent("keydown", { key: arg.how, bubbles: true, composed: true, cancelable: true }));
    out.push(el.getAttribute("tabindex") === "0" && el.getAttribute("role") === "button" ? "" : "not focusable " + sel);
  }
  return { more: window.__log.more, problems: out.filter(Boolean) };
}, { targets: TARGETS, how });

await step("every value opens the more-info dialog of its sensor, with the mouse", async () => {
  const r = await fire("click");
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.more, TARGETS.map((t) => t[1]));
  const flames = await sr((root) => Array.from(root.querySelectorAll(".flame")).every((f) => f.getAttribute("data-entity") === "sensor.phone_total_calories_burned"));
  assert.ok(flames);
});

await step("... and with Enter and Space; other keys do nothing", async () => {
  for (const key of ["Enter", " "]) {
    const r = await fire(key);
    assert.deepEqual(r.more, TARGETS.map((t) => t[1]), JSON.stringify(key));
  }
  assert.deepEqual((await fire("a")).more, []);
});

await step("the tooltip of a flame shows on focus and on hover, inside the card", async () => {
  const r = await sr((root) => {
    const f = root.querySelector(".flame[data-i='2']");
    f.focus();
    const tip = root.getElementById("tip");
    const shown = { hidden: tip.hidden, text: tip.textContent };
    const b = root.getElementById("energy").getBoundingClientRect(), t = tip.getBoundingClientRect();
    shown.inside = t.left >= b.left - 1 && t.right <= b.right + 1;
    f.blur();
    shown.after = tip.hidden;
    root.querySelector(".flame[data-i='0'] .ftrack").dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
    shown.hover = !tip.hidden && tip.textContent;
    return shown;
  });
  assert.equal(r.hidden, false);
  assert.match(r.text, /^\w{3}, \w+ \d{1,2} · 3,684 kcal · activity 1,806 kcal$/);
  assert.ok(r.inside);
  assert.equal(r.after, true);
  assert.match(r.hover, / · 2,884 kcal · activity 1,006 kcal$/);
});

await step("Italian, with a change sensor instead of the statistics", async () => {
  await page.evaluate(() => window.mount({ change_entity: "sensor.demo_weight_change", change_days: 14 }, window.makeHass("it")));
  await waitDelta();
  await waitEnergy();
  const r = await sr((root) => ({
    sub: root.getElementById("hsubt").textContent,
    tot: root.getElementById("tot").textContent,
    delta: root.getElementById("delta").textContent,
    tip: root.getElementById("delta").getAttribute("title"),
    rows: Array.from(root.querySelectorAll(".cn")).map((n) => n.textContent),
    age: root.getElementById("xage").textContent,
    wlab: root.querySelector(".wlab").textContent,
    etitle: root.querySelector(".etitle").textContent,
    avg: root.getElementById("eavg").textContent,
    today: root.querySelector(".fday.today").textContent,
    hot: root.querySelector(".fval.hot").textContent
  }));
  assert.match(r.sub, /^Pesata (oggi|ieri) alle \d\d:\d\d$/);
  assert.equal(r.tot, "80,0kg");
  assert.equal(r.delta, "−1,3 kg in 14 giorni");
  assert.equal(r.tip, "Variazione negli ultimi 14 giorni");
  assert.deepEqual(r.rows, ["Muscoli", "Grasso", "Ossa", "Altro"]);
  assert.equal(r.age, "35 anni");
  assert.equal(r.wlab, "Peso");
  assert.equal(r.etitle, "Energia spesa · 7 giorni");
  assert.equal(r.avg, "media 3023 kcal");
  assert.equal(r.today, "oggi");
  assert.equal(r.hot, "3,7K");
  assert.deepEqual(await page.evaluate(() => window.__log.ws.map((m) => m.period)), ["day"]);
});

await step("options hide the change, the details, the BMI, the score and the energy", async () => {
  await page.evaluate(() => window.mount({ show_change: false, show_details: false, show_bmi: false, show_body_score: false,
    show_energy: false, title: "Me" }, window.makeHass("en")));
  await page.waitForTimeout(50);
  const r = await sr((root) => [root.getElementById("title").textContent, !!root.getElementById("delta"), !!root.querySelector(".xrow"),
    !!root.querySelector(".bmi"), !!root.getElementById("score"), !!root.getElementById("energy"), root.querySelectorAll(".fband").length]);
  assert.deepEqual(r, ["Me", false, false, false, false, false, 4]);
  assert.equal(await page.evaluate(() => window.__log.ws.length), 0);
});

await step("unavailable sensors hide their row or tile instead of showing --", async () => {
  await page.evaluate(() => {
    const h = window.makeHass("en");
    for (const id of ["sensor.demo_water", "sensor.demo_bmi", "sensor.demo_body_score", "sensor.demo_bone_mass", "sensor.demo_last_measurement_time"]) h.states[id].state = "unavailable";
    window.mount({}, h);
  });
  await waitEnergy();
  let r = await sr((root) => ({
    water: root.getElementById("xw").hidden, age: root.getElementById("xa").hidden, one: root.getElementById("xrow").classList.contains("one"),
    bmi: root.getElementById("bmi").hidden, score: root.getElementById("score").hidden, sub: root.getElementById("hsub").hidden,
    rows: Array.from(root.querySelectorAll(".cn")).map((n) => n.textContent), dashes: (root.querySelector("ha-card").textContent.match(/--/g) || []).length
  }));
  assert.deepEqual(r, { water: true, age: false, one: true, bmi: true, score: true, sub: true, rows: ["Muscle", "Fat", "Other"], dashes: 0 });
  await page.evaluate(() => {
    const h = window.makeHass("en");
    h.states["sensor.demo_water"].state = "unknown";
    h.states["sensor.demo_metabolic_age"].state = "unavailable";
    delete h.states["sensor.phone_total_calories_burned"];
    delete h.states["sensor.phone_active_calories_burned"];
    window.mount({ energy_entity: "sensor.phone_total_calories_burned" }, h);
  });
  await page.waitForTimeout(50);
  r = await sr((root) => [root.getElementById("xrow").hidden, root.getElementById("energy").hidden]);
  assert.deepEqual(r, [true, true]);
});

await step("energy: a message when the statistics have less than two days", async () => {
  await page.evaluate(() => window.mount({}, window.makeHass("en", { energyFew: true })));
  await waitEnergy();
  const r = await sr((root) => [root.getElementById("enodata").hidden, root.getElementById("enodata").textContent, root.querySelectorAll(".flame").length, root.getElementById("eavg").textContent]);
  assert.deepEqual(r, [false, "Not enough data yet", 0, ""]);
});

await step("energy: 14 days, one day label out of two, no bmr no second tone", async () => {
  await page.evaluate(() => {
    const h = window.makeHass("en");
    delete h.states["sensor.demo_basal_metabolism"];
    window.mount({ energy_days: 14 }, h);
  });
  await waitEnergy();
  const r = await sr((root) => [root.querySelectorAll(".flame").length, root.querySelectorAll(".fday").length,
    !!root.querySelector(".bmrline"), root.querySelector(".etitle").textContent]);
  assert.deepEqual(r, [14, 7, false, "Energy burned · 14 days"]);
});

await step("statistics not available: no change shown, no error", async () => {
  await page.evaluate(() => window.mount({}, window.makeHass("en", { wsFail: true })));
  await page.waitForTimeout(100);
  assert.equal(await sr((root) => root.getElementById("delta").hidden), true);
  assert.equal(await sr((root) => root.getElementById("enodata").hidden), false);
});

await step("pounds: the statistics are asked in the unit of the sensor", async () => {
  await page.evaluate(() => window.mount({}, window.makeHass("en", { unit: "lb", weight: "176" })));
  await waitDelta();
  const unit = await page.evaluate(() => window.__log.ws.find((m) => m.period === "hour").units.mass);
  assert.equal(unit, "lb");
  const tot = await sr((root) => root.getElementById("tot").textContent);
  assert.equal(tot, "176.0lb");
});

await step("no scale: a hint instead of the card", async () => {
  await page.evaluate(() => window.mount({}, window.makeHass("en", { empty: true })));
  const t = await sr((root) => root.querySelector(".empty .t").textContent);
  assert.equal(t, "No weight sensor found");
});

await step("names from Home Assistant are text, never markup", async () => {
  await page.evaluate(() => window.mount({ muscle_name: "<img src=x onerror=window.__x=1>" }, window.makeHass("en", { person: "<b id=evil>Sam</b>" })));
  await page.waitForTimeout(50);
  const r = await sr((root) => [root.getElementById("title").textContent, !!root.getElementById("evil"), !!root.querySelector(".crow img"),
    root.querySelector(".cn").getAttribute("title")]);
  assert.deepEqual(r, ["<b id=evil>Sam</b>", false, false, "<img src=x onerror=window.__x=1>"]);
  assert.equal(await page.evaluate(() => window.__x), undefined);
});

await step("a custom image is traced in the browser", async () => {
  const before = await page.evaluate(() => { window.mount({}, window.makeHass("en")); return window.card.shadowRoot.querySelector("#svg clipPath path").getAttribute("d"); });
  await page.evaluate(() => window.mount({ figure_image: window.plusPng() }, window.makeHass("en")));
  await page.waitForFunction((b) => window.card.shadowRoot.querySelector("#svg clipPath path").getAttribute("d") !== b, before, { timeout: 3000 });
  const d = await sr((root) => root.querySelector("#svg clipPath path").getAttribute("d"));
  assert.equal((d.match(/M/g) || []).length, 1, "one outline for the plus sign");
});

await step("an image that does not load keeps the built-in silhouette", async () => {
  const def = await page.evaluate(() => BFC_FIGURE.path);
  warnings.length = 0;
  await page.evaluate(() => window.mount({ figure_image: "http://127.0.0.1:9/missing.png" }, window.makeHass("en")));
  await page.waitForTimeout(400);
  assert.equal(await sr((root) => root.querySelector("#svg clipPath path").getAttribute("d")), def);
  assert.ok(warnings.some((w) => w.indexOf("BODY-FIGURE-CARD: could not trace") === 0), JSON.stringify(warnings));
});

await step("updates in place when a value changes", async () => {
  await page.evaluate(() => { const h = window.makeHass("en"); window.mount({}, h); window.__h = h; });
  await waitDelta();
  const bmi = async (v) => {
    await page.evaluate((x) => {
      const h = Object.assign({}, window.__h, { states: Object.assign({}, window.__h.states) });
      h.states["sensor.demo_bmi"] = { state: x, attributes: {} };
      window.card.hass = h;
    }, v);
    return sr((root) => root.getElementById("bmival").textContent + " " + root.getElementById("bmicat").textContent + " " + root.getElementById("marker").style.left);
  };
  assert.equal(await bmi("31.2"), "31.2 Obesity class I 64.8%");
  assert.equal(await bmi("36"), "36.0 Obesity class II 84%");
  assert.equal(await bmi("45"), "45.0 Obesity class III 100%");
});

await step("long translations shorten the labels, never the values; the full text is in the tooltip", async () => {
  await page.evaluate(() => {
    const long = (s) => s.replace(/\{\w+\}|[A-Za-z]+/g, (w) => (w[0] === "{" ? w : w + w.toLowerCase()));
    BFC_I18N.xx = {};
    for (const k of Object.keys(BFC_I18N.en)) BFC_I18N.xx[k] = long(BFC_I18N.en[k]);
    const h = window.makeHass("xx");
    h.locale.language = "en";
    h.language = "xx";
    h.locale = Object.assign({}, h.locale, { language: "xx" });
    window.mount({}, h);
  });
  await waitDelta();
  await waitEnergy();
  for (const width of [420, 340, 316, 300]) {
    await setWidth(width);
    await page.waitForTimeout(50);
    const r = await sr((root) => {
      const card = root.querySelector("ha-card").getBoundingClientRect();
      const clipped = (el) => el.scrollWidth > el.clientWidth + 1;
      const inside = (el) => { const b = el.getBoundingClientRect(); return b.left >= card.left - 0.5 && b.right <= card.right + 0.5; };
      const values = Array.from(root.querySelectorAll(".cv, .cp, .xval, .rval, .eavg, .weight, #deltav")).filter((e) => e.offsetParent);
      const labels = Array.from(root.querySelectorAll(".cn, .xlab, .rzone, .etitle, .wlab, .slab, #hsubt, #title"));
      return {
        values: values.filter((e) => clipped(e) || !inside(e)).map((e) => e.className || e.id),
        shortened: labels.filter(clipped).length,
        titles: labels.filter((e) => e.getAttribute("title") !== e.textContent && e.parentNode.getAttribute("title") !== e.textContent).map((e) => e.className || e.id),
        overflow: root.querySelector("ha-card").scrollWidth > root.querySelector("ha-card").clientWidth + 1,
        column: getComputedStyle(root.querySelector(".hero")).flexDirection
      };
    });
    assert.deepEqual(r.values, [], width + ": values cut");
    assert.ok(r.shortened >= 2, width + ": labels shortened " + r.shortened);
    assert.deepEqual(r.titles, [], width + ": full text in the tooltip");
    assert.equal(r.overflow, false, width + ": nothing goes out of the card");
    assert.equal(r.column, width === 300 ? "column" : "row", width + ": layout");
  }
  await setWidth(420);
  await page.evaluate(() => { delete BFC_I18N.xx; });
});

await step("narrow cards: the silhouette stays beside the values, the names of the parts are whole", async () => {
  for (const lang of ["en", "it"]) {
    await page.evaluate((l) => window.mount({}, window.makeHass(l)), lang);
    await waitDelta();
    for (const width of [394, 360, 340, 316]) {
      await setWidth(width);
      await page.waitForTimeout(50);
      const r = await sr((root) => {
        const fig = root.querySelector(".fig").getBoundingClientRect();
        const right = root.querySelector(".heroR").getBoundingClientRect();
        return {
          beside: fig.right <= right.left && fig.top < right.bottom && right.top < fig.bottom,
          cut: Array.from(root.querySelectorAll(".cn, .weight")).filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)
        };
      });
      assert.deepEqual(r, { beside: true, cut: [] }, lang + " " + width);
    }
  }
  await setWidth(420);
});

await step("the size in the sections view covers the card", async () => {
  await setWidth(500);
  await page.evaluate(() => window.mount({}, window.makeHass("en")));
  await waitEnergy();
  const r = await page.evaluate(() => ({ h: window.card.shadowRoot.querySelector("ha-card").getBoundingClientRect().height,
    grid: window.card.getGridOptions(), size: window.card.getCardSize() }));
  assert.ok(r.grid.rows * 64 - 8 >= r.h, JSON.stringify(r));
  assert.ok(r.grid.rows * 64 - 8 - r.h < 90, "not much empty space: " + JSON.stringify(r));
  assert.ok(r.size * 50 >= r.h - 50, JSON.stringify(r));
  await setWidth(420);
});

await step("editor: shows the sensors found and saves only what the user changed", async () => {
  await page.evaluate(() => window.mountEditor({
    type: "custom:body-figure-card", total_entity: "sensor.demo_weight", seg1_name: "Muscoli", unit: "kg", rest_color: "#607d8b"
  }, window.makeHass("it")));
  await page.waitForFunction(() => window.editor._form && window.editor._form.data);
  const data = await page.evaluate(() => window.editor._form.data);
  assert.equal(data.weight_entity, "sensor.demo_weight");
  assert.equal(data.fat_entity, "sensor.demo_body_fat");
  assert.equal(data.body_score_entity, "sensor.demo_body_score");
  assert.equal(data.bmr_entity, "sensor.demo_basal_metabolism");
  assert.equal(data.energy_entity, "sensor.phone_total_calories_burned");
  assert.equal(data.energy_days, 7);
  assert.equal(data.decimals, 1);
  const label = await page.evaluate(() => window.editor._form.computeLabel({ name: "fat_entity" }));
  assert.equal(label, "Sensore del grasso (% o kg)");
  await page.evaluate(() => {
    const v = Object.assign({}, window.editor._form.data, { title: "Io", show_bmi: false, energy_days: 10 });
    window.editor._form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: v } }));
  });
  const cfg = await page.evaluate(() => window.__configs[window.__configs.length - 1]);
  assert.deepEqual(cfg, { type: "custom:body-figure-card", title: "Io", show_bmi: false, energy_days: 10 });
});

assert.deepEqual(errors, [], "page errors: " + errors.join("; "));
await browser.close();
console.log("\n" + passed + " end-to-end checks passed");
