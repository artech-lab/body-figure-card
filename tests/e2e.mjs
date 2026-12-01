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
window.makeHass = function (lang, opts) {
  opts = opts || {};
  const log = { ws: [], more: [] };
  window.__log = log;
  const now = Date.now();
  const states = {}, entities = {};
  const add = function (id, state, unit, key, dc, device) {
    const attributes = { friendly_name: id };
    if (unit) attributes.unit_of_measurement = unit;
    if (dc) attributes.device_class = dc;
    states[id] = { state: String(state), attributes: attributes };
    entities[id] = { entity_id: id, device_id: device || "person", platform: "bodymiscale", translation_key: key };
  };
  if (!opts.empty) {
    add("sensor.demo_weight", opts.weight || "80", opts.unit || "kg", "weight", "weight");
    add("sensor.demo_muscle_mass", "56", "kg", "muscle_mass", "weight");
    add("sensor.demo_body_fat", "25", "%", "body_fat");
    add("sensor.demo_bone_mass", "3", "kg", "bone_mass", "weight");
    add("sensor.demo_water", "55", "%", "water");
    add("sensor.demo_metabolic_age", "35", null, "metabolic_age");
    add("sensor.demo_bmi", "24.7", null, "bmi");
    add("sensor.demo_last_measurement_time", new Date(now - 3 * H).toISOString(), null, "last_measurement_time", "timestamp");
    add("sensor.demo_weight_change", "-1.25", "kg", null, null, "other");
  }
  return {
    language: lang, locale: { language: lang, number_format: "language" }, states: states, entities: entities,
    user: { is_admin: true },
    callWS: async function (msg) {
      log.ws.push(msg);
      await new Promise((r) => setTimeout(r, 5));
      if (msg.type === "recorder/statistics_during_period") {
        if (opts.wsFail) throw new Error("not allowed");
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

await step("zero configuration: finds the sensors, draws four bands and the change from the statistics", async () => {
  await page.evaluate(() => window.mount({}, window.makeHass("en")));
  await waitDelta();
  const r = await sr((root) => ({
    title: root.querySelector(".htitle").textContent,
    sub: root.getElementById("hsub").textContent,
    tot: root.getElementById("tot").textContent,
    delta: root.getElementById("deltatxt").textContent,
    icon: root.getElementById("deltaico").getAttribute("icon"),
    callouts: root.querySelectorAll(".callout").length,
    names: Array.from(root.querySelectorAll(".bname")).map((n) => n.textContent),
    water: root.getElementById("xwater").textContent,
    age: root.getElementById("xage").textContent,
    bmi: root.getElementById("bmival").textContent + " " + root.getElementById("bmicat").textContent,
    bars: root.querySelectorAll(".bar").length,
    clip: root.querySelector("clipPath path").getAttribute("clip-rule"),
    label: root.getElementById("svg").getAttribute("aria-label")
  }));
  assert.equal(r.title, "Body composition");
  assert.equal(r.sub, "last measurement · 3 h ago");
  assert.equal(r.tot, "80.0kg");
  assert.equal(r.delta, "−0.6 kg · 7 d");
  assert.equal(r.icon, "mdi:trending-down");
  assert.equal(r.callouts, 4);
  assert.deepEqual(r.names, ["Muscle", "Fat", "Bone", "Other"]);
  assert.equal(r.water, "55.0%");
  assert.equal(r.age, "35 years");
  assert.equal(r.bmi, "24.7 Normal weight");
  assert.equal(r.bars, 10);
  assert.equal(r.clip, "evenodd");
  assert.match(r.label, /^Body composition: Muscle 56.0 kg \(70%\)/);
  const ws = await page.evaluate(() => window.__log.ws.map((m) => [m.type, m.period, m.statistic_ids.join(), m.units && m.units.mass]));
  assert.deepEqual(ws, [["recorder/statistics_during_period", "hour", "sensor.demo_weight", "kg"]]);
});

await step("callout dots sit on the silhouette", async () => {
  const r = await sr((root) => {
    const clip = root.querySelector("clipPath path");
    const m = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([\d.]+)\)/.exec(clip.getAttribute("transform"));
    const tx = +m[1], ty = +m[2], s = +m[3];
    const probe = document.createElementNS("http://www.w3.org/2000/svg", "path");
    probe.setAttribute("d", clip.getAttribute("d"));
    probe.setAttribute("fill-rule", "evenodd");
    root.getElementById("svg").appendChild(probe);
    const out = Array.from(root.querySelectorAll(".callout circle")).map((c) =>
      probe.isPointInFill(new DOMPoint((+c.getAttribute("cx") - tx) / s, (+c.getAttribute("cy") - ty) / s)));
    probe.remove();
    return out;
  });
  assert.equal(r.length, 4);
  assert.ok(r.every(Boolean), JSON.stringify(r));
});

await step("clicks and keys open the more-info dialog of the right sensor", async () => {
  await page.evaluate(() => { window.__log.more = []; });
  await sr((root) => {
    root.querySelector(".callout[data-entity='sensor.demo_body_fat'] rect").dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
    root.getElementById("tot").click();
    root.querySelector(".xit.water").click();
    root.querySelector(".bmi").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
    root.getElementById("delta").click();
  });
  const more = await page.evaluate(() => window.__log.more);
  assert.deepEqual(more, ["sensor.demo_body_fat", "sensor.demo_weight", "sensor.demo_water", "sensor.demo_bmi", "sensor.demo_weight"]);
});

await step("Italian, with a change sensor instead of the statistics", async () => {
  await page.evaluate(() => window.mount({ change_entity: "sensor.demo_weight_change", change_days: 14 }, window.makeHass("it")));
  await waitDelta();
  const r = await sr((root) => ({
    title: root.querySelector(".htitle").textContent,
    sub: root.getElementById("hsub").textContent,
    tot: root.getElementById("tot").textContent,
    delta: root.getElementById("deltatxt").textContent,
    tip: root.getElementById("delta").getAttribute("title"),
    names: Array.from(root.querySelectorAll(".bname")).map((n) => n.textContent),
    age: root.getElementById("xage").textContent
  }));
  assert.equal(r.title, "Composizione corporea");
  assert.equal(r.sub, "ultima rilevazione · 3 h fa");
  assert.equal(r.tot, "80,0kg");
  assert.equal(r.delta, "−1,3 kg · 14 gg");
  assert.equal(r.tip, "Variazione negli ultimi 14 giorni");
  assert.deepEqual(r.names, ["Muscoli", "Grasso", "Ossa", "Altro"]);
  assert.equal(r.age, "35 anni");
  assert.equal(await page.evaluate(() => window.__log.ws.length), 0);
});

await step("options hide the change, the details and the BMI", async () => {
  await page.evaluate(() => window.mount({ show_change: false, show_details: false, show_bmi: false, title: "Me" }, window.makeHass("en")));
  await page.waitForTimeout(50);
  const r = await sr((root) => [root.querySelector(".htitle").textContent, root.getElementById("delta").hidden,
    !!root.querySelector(".xrow"), !!root.querySelector(".bmi"), root.querySelectorAll(".callout").length]);
  assert.deepEqual(r, ["Me", true, false, false, 4]);
  assert.equal(await page.evaluate(() => window.__log.ws.length), 0);
});

await step("statistics not available: no change shown, no error", async () => {
  await page.evaluate(() => window.mount({}, window.makeHass("en", { wsFail: true })));
  await page.waitForTimeout(100);
  assert.equal(await sr((root) => root.getElementById("delta").hidden), true);
});

await step("pounds: the statistics are asked in the unit of the sensor", async () => {
  await page.evaluate(() => window.mount({}, window.makeHass("en", { unit: "lb", weight: "176" })));
  await waitDelta();
  const unit = await page.evaluate(() => window.__log.ws[0].units.mass);
  assert.equal(unit, "lb");
  const tot = await sr((root) => root.getElementById("tot").textContent);
  assert.equal(tot, "176.0lb");
});

await step("no scale: a hint instead of the card", async () => {
  await page.evaluate(() => window.mount({}, window.makeHass("en", { empty: true })));
  const t = await sr((root) => root.querySelector(".empty .t").textContent);
  assert.equal(t, "No weight sensor found");
});

await step("a custom image is traced in the browser", async () => {
  const before = await page.evaluate(() => { window.mount({}, window.makeHass("en")); return window.card.shadowRoot.querySelector("clipPath path").getAttribute("d"); });
  await page.evaluate(() => window.mount({ figure_image: window.plusPng() }, window.makeHass("en")));
  await page.waitForFunction((b) => window.card.shadowRoot.querySelector("clipPath path").getAttribute("d") !== b, before, { timeout: 3000 });
  const d = await sr((root) => root.querySelector("clipPath path").getAttribute("d"));
  assert.equal((d.match(/M/g) || []).length, 1, "one outline for the plus sign");
});

await step("an image that does not load keeps the built-in silhouette", async () => {
  const def = await page.evaluate(() => BFC_FIGURE.path);
  warnings.length = 0;
  await page.evaluate(() => window.mount({ figure_image: "http://127.0.0.1:9/missing.png" }, window.makeHass("en")));
  await page.waitForTimeout(400);
  assert.equal(await sr((root) => root.querySelector("clipPath path").getAttribute("d")), def);
  assert.ok(warnings.some((w) => w.indexOf("BODY-FIGURE-CARD: could not trace") === 0), JSON.stringify(warnings));
});

await step("updates in place when a value changes", async () => {
  await page.evaluate(() => { const h = window.makeHass("en"); window.mount({}, h); window.__h = h; });
  await waitDelta();
  await page.evaluate(() => {
    const h = Object.assign({}, window.__h, { states: Object.assign({}, window.__h.states) });
    h.states["sensor.demo_bmi"] = { state: "31.2", attributes: {} };
    window.card.hass = h;
  });
  const r = await sr((root) => root.getElementById("bmival").textContent + " " + root.getElementById("bmicat").textContent);
  assert.equal(r, "31.2 Obesity");
});

await step("editor: shows the sensors found and saves only what the user changed", async () => {
  await page.evaluate(() => window.mountEditor({
    type: "custom:body-figure-card", total_entity: "sensor.demo_weight", seg1_name: "Muscoli", unit: "kg", rest_color: "#607d8b"
  }, window.makeHass("it")));
  await page.waitForFunction(() => window.editor._form && window.editor._form.data);
  const data = await page.evaluate(() => window.editor._form.data);
  assert.equal(data.weight_entity, "sensor.demo_weight");
  assert.equal(data.fat_entity, "sensor.demo_body_fat");
  assert.equal(data.decimals, 1);
  const label = await page.evaluate(() => window.editor._form.computeLabel({ name: "fat_entity" }));
  assert.equal(label, "Sensore del grasso (% o kg)");
  await page.evaluate(() => {
    const v = Object.assign({}, window.editor._form.data, { title: "Io", show_bmi: false });
    window.editor._form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: v } }));
  });
  const cfg = await page.evaluate(() => window.__configs[window.__configs.length - 1]);
  assert.deepEqual(cfg, { type: "custom:body-figure-card", title: "Io", show_bmi: false });
});

assert.deepEqual(errors, [], "page errors: " + errors.join("; "));
await browser.close();
console.log("\n" + passed + " end-to-end checks passed");
