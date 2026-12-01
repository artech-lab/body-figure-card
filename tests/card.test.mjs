// Unit tests for the pure logic of the card. Run with: npm test
// The card file is loaded in a sandbox with minimal DOM stubs, then its
// top-level functions are exercised directly.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

process.env.TZ = "UTC";

const src = readFileSync(new URL("../dist/body-figure-card.js", import.meta.url), "utf8");
const ctx = {
  console: { info() {}, warn() {}, log() {} },
  HTMLElement: class {},
  customElements: { get: () => undefined, define() {} },
  window: {},
  navigator: { language: "en-US" },
  document: {},
  Intl,
  setTimeout
};
vm.createContext(ctx);
vm.runInContext(
  src + "\n;globalThis.__api = { BFC_VERSION, BFC_I18N, BFC_DEFAULTS, BFC_PARTS, BFC_COMPANIONS, BFC_LEGACY, BFC_FIGURE," +
  " BFC_GEO, BFC_BMI_ZONES, bfcLang, bfcLocale, bfcT, bfcEsc, bfcNumber, bfcFormat, bfcSigned, bfcRelative," +
  " bfcMassFactor, bfcWeightUnit, bfcConvert, bfcPartMass, bfcWaterPercent, bfcBmiZone, bfcDiscover, bfcRename, bfcResolve," +
  " bfcPastValue, bfcChangeRequest, bfcModel, bfcFit, bfcLayout, bfcFigureSvg, bfcFigureLabel, bfcTraceGrid," +
  " bfcGridFromPixels, bfcSimplify, bfcEditorSchema, bfcCleanConfig };",
  ctx
);
const api = ctx.__api;
const plain = (v) => JSON.parse(JSON.stringify(v));
const H = 3600000, DAY = 86400000;
const NOW = Date.UTC(2026, 2, 10, 7, 0, 0); // 10 March 2026, 07:00 UTC

/* A simulated instance: a person in Bodymiscale (with the sensors that must not
   be taken for the composition), the raw scale, a phone with a weight sensor and
   a Withings account. */
function instance(lang) {
  const states = {}, entities = {};
  const add = (id, state, unit, opts) => {
    opts = opts || {};
    const attributes = { friendly_name: opts.name || id };
    if (unit) attributes.unit_of_measurement = unit;
    if (opts.dc) attributes.device_class = opts.dc;
    states[id] = { state: String(state), attributes };
    entities[id] = { entity_id: id, device_id: opts.device || null, platform: opts.platform || "x",
      translation_key: opts.key || null, hidden: !!opts.hidden, entity_category: opts.category || null };
  };
  const bm = { device: "person", platform: "bodymiscale" };
  add("sensor.sam_weight", "80", "kg", Object.assign({ key: "weight", dc: "weight", name: "Sam Weight" }, bm));
  add("sensor.sam_muscle_mass", "56", "kg", Object.assign({ key: "muscle_mass", dc: "weight" }, bm));
  add("sensor.sam_skeletal_muscle_mass", "33", "kg", Object.assign({ key: "skeletal_muscle_mass", dc: "weight" }, bm));
  add("sensor.sam_body_fat", "25", "%", Object.assign({ key: "body_fat" }, bm));
  add("sensor.sam_visceral_fat", "9", null, Object.assign({ key: "visceral_fat" }, bm));
  add("sensor.sam_lean_body_mass", "60", "kg", Object.assign({ key: "lean_body_mass", dc: "weight" }, bm));
  add("sensor.sam_bone_mass", "3", "kg", Object.assign({ key: "bone_mass", dc: "weight" }, bm));
  add("sensor.sam_water", "55", "%", Object.assign({ key: "water" }, bm));
  add("sensor.sam_extracellular_water", "17", "L", Object.assign({ key: "extracellular_water" }, bm));
  add("sensor.sam_ecw_tbw_ratio", "38", "%", Object.assign({ key: "ecw_tbw_ratio" }, bm));
  add("sensor.sam_bmi", "24.7", null, Object.assign({ key: "bmi" }, bm));
  add("sensor.sam_basal_metabolism", "1700", "kcal", Object.assign({ key: "basal_metabolism" }, bm));
  add("sensor.sam_metabolic_age", "35", null, Object.assign({ key: "metabolic_age" }, bm));
  add("sensor.sam_last_measurement_time", new Date(NOW - 2 * H).toISOString(), null,
    Object.assign({ key: "last_measurement_time", dc: "timestamp" }, bm));
  add("sensor.scale_mass", "80", "kg", { device: "scale", platform: "xiaomi_ble", dc: "weight", name: "Scale Mass" });
  add("sensor.scale_impedance", "500", "ohm", { device: "scale", platform: "xiaomi_ble" });
  add("sensor.phone_weight", "79", "kg", { device: "phone", platform: "mobile_app", dc: "weight" });
  add("sensor.sam_weight_change_7_days", "0.4", "kg", { device: "person", platform: "statistics", name: "Sam Weight change 7 days" });
  add("sensor.withings_weight", "70", "kg", { device: "w", platform: "withings", key: "weight" });
  add("sensor.withings_fat_ratio", "20", "%", { device: "w", platform: "withings", key: "fat_ratio" });
  add("sensor.withings_fat_mass", "14", "kg", { device: "w", platform: "withings", key: "fat_mass" });
  add("sensor.withings_fat_free_mass", "56", "kg", { device: "w", platform: "withings", key: "fat_free_mass" });
  add("sensor.withings_muscle_mass", "52", "kg", { device: "w", platform: "withings", key: "muscle_mass" });
  add("sensor.withings_bone_mass", "2.8", "kg", { device: "w", platform: "withings", key: "bone_mass" });
  add("sensor.withings_hydration", "38.5", "kg", { device: "w", platform: "withings", key: "hydration" });
  add("sensor.withings_weight_goal", "68", "kg", { device: "w", platform: "withings", key: "weight_goal" });
  return { language: lang || "en", locale: { language: lang || "en", number_format: "language" }, states, entities };
}

test("the card registers itself in the card picker", () => {
  assert.equal(ctx.window.customCards.length, 1);
  assert.equal(ctx.window.customCards[0].type, "body-figure-card");
  assert.equal(ctx.window.customCards[0].preview, true);
});

test("source file is plain ASCII", () => {
  assert.ok(/^[\x00-\x7F]*$/.test(src));
});

test("version matches package.json", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(api.BFC_VERSION, pkg.version);
});

test("every language has exactly the keys of the English dictionary", () => {
  const en = Object.keys(api.BFC_I18N.en).sort();
  assert.ok(Object.keys(api.BFC_I18N).includes("it"));
  for (const lang of Object.keys(api.BFC_I18N)) {
    assert.deepEqual(Object.keys(api.BFC_I18N[lang]).sort(), en, "keys of '" + lang + "' differ from 'en'");
    for (const k of en) {
      const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
      assert.equal(ph(api.BFC_I18N[lang][k]), ph(api.BFC_I18N.en[k]), "placeholders of '" + lang + "." + k + "'");
    }
  }
});

test("every editor field, part and BMI category has a label", () => {
  const names = [];
  const walk = (list) => list.forEach((s) => { if (s.name) names.push(s.name); if (s.schema) walk(s.schema); });
  walk(api.bfcEditorSchema("en"));
  assert.ok(names.includes("weight_entity") && names.includes("muscle_color") && names.includes("figure_image"));
  for (const lang of Object.keys(api.BFC_I18N)) {
    const t = api.BFC_I18N[lang];
    for (const n of names) assert.ok(t["ed_" + n], lang + ": ed_" + n);
    for (const p of api.BFC_PARTS) assert.ok(t[p.key], lang + ": " + p.key);
    for (const z of api.BFC_BMI_ZONES) assert.ok(t[z.key], lang + ": " + z.key);
  }
});

test("language follows the profile, unknown languages fall back to English", () => {
  assert.equal(api.bfcLang({ locale: { language: "it-IT" } }), "it");
  assert.equal(api.bfcLang({ language: "it" }), "it");
  assert.equal(api.bfcLang({ locale: { language: "xx" } }), "en");
  assert.equal(api.bfcLocale({ locale: { language: "it", number_format: "comma_decimal" } }), "en-US");
  assert.equal(api.bfcLocale({ locale: { language: "en", number_format: "decimal_comma" } }), "de");
});

test("numbers follow the locale; changes carry a sign and a true minus", () => {
  const it = { locale: { language: "it", number_format: "language" } };
  const en = { locale: { language: "en", number_format: "language" } };
  assert.equal(api.bfcFormat(it, 78.45, 1), "78,5");
  assert.equal(api.bfcFormat(en, 78.4, 1), "78.4");
  assert.equal(api.bfcFormat(en, null, 1), "--");
  assert.equal(api.bfcSigned(en, 0.94, 1), "+0.9");
  assert.equal(api.bfcSigned(en, -0.6, 1), "−0.6");
  assert.equal(api.bfcSigned(en, -0.04, 1), "0.0");
});

test("relative time of the last measurement", () => {
  assert.equal(api.bfcRelative("en", NOW - 30000, NOW), "just now");
  assert.equal(api.bfcRelative("en", NOW - 25 * 60000, NOW), "25 min ago");
  assert.equal(api.bfcRelative("it", NOW - 3 * H, NOW), "3 h fa");
  assert.equal(api.bfcRelative("it", NOW - 2 * DAY, NOW), "2 g fa");
});

test("discovery prefers the Bodymiscale person and skips look-alike sensors", () => {
  const f = plain(api.bfcDiscover(instance(), null));
  assert.deepEqual(f, {
    weight: "sensor.sam_weight",
    muscle: "sensor.sam_muscle_mass",
    fat: "sensor.sam_body_fat",
    bone: "sensor.sam_bone_mass",
    water: "sensor.sam_water",
    bmi: "sensor.sam_bmi",
    metabolic_age: "sensor.sam_metabolic_age",
    last: "sensor.sam_last_measurement_time"
  });
});

test("discovery follows a configured weight sensor to its device (Withings)", () => {
  const f = plain(api.bfcDiscover(instance(), "sensor.withings_weight"));
  assert.equal(f.weight, "sensor.withings_weight");
  assert.equal(f.fat, "sensor.withings_fat_ratio");
  assert.equal(f.muscle, "sensor.withings_muscle_mass");
  assert.equal(f.bone, "sensor.withings_bone_mass");
  assert.equal(f.water, "sensor.withings_hydration");
  assert.equal(f.bmi, null);
  assert.equal(f.last, null);
});

test("discovery skips hidden sensors and finds nothing on an instance without a scale", () => {
  const h = instance();
  for (const id of Object.keys(h.entities)) if (id.indexOf("sensor.sam_") === 0) h.entities[id].hidden = true;
  assert.equal(api.bfcDiscover(h, null).weight, "sensor.withings_weight");
  assert.equal(api.bfcDiscover({ states: { "sensor.room": { state: "21", attributes: { unit_of_measurement: "°C" } } } }, null).weight, null);
  assert.equal(api.bfcDiscover({}, null).weight, null);
});

test("options of the earlier inline card are accepted", () => {
  const legacy = {
    type: "custom:body-figure-card", title: "Composizione corporea", icon: "mdi:human",
    total_entity: "sensor.sam_weight", unit: "kg", decimals: 1,
    seg1_entity: "sensor.sam_muscle_mass", seg1_name: "Muscoli", seg1_color: "#26a69a",
    seg2_entity: "sensor.sam_body_fat", seg2_name: "Grasso", seg2_color: "#ff8a65", seg2_is_percent: true,
    seg3_entity: "sensor.sam_bone_mass", seg3_name: "Ossa", seg3_color: "#90a4ae",
    rest_name: "Altro", rest_color: "#607d8b", bmi_entity: "sensor.sam_bmi",
    last_entity: "sensor.sam_last_measurement_time", water_entity: "sensor.sam_water",
    age_entity: "sensor.sam_metabolic_age", change_entity: "sensor.sam_weight_change_7_days",
    figure_image: "/local/figure.png"
  };
  const c = api.bfcResolve(legacy, instance("it"));
  assert.equal(c.weight_entity, "sensor.sam_weight");
  assert.equal(c.fat_entity, "sensor.sam_body_fat");
  assert.equal(c.metabolic_age_entity, "sensor.sam_metabolic_age");
  assert.equal(c.other_name, "Altro");
  assert.ok(!("unit" in c) && !("seg2_is_percent" in c) && !("total_entity" in c));
  const clean = plain(api.bfcCleanConfig(legacy, instance("it")));
  assert.deepEqual(clean, {
    type: "custom:body-figure-card",
    change_entity: "sensor.sam_weight_change_7_days",
    figure_image: "/local/figure.png"
  });
});

test("the clean configuration keeps what differs from the defaults and the discovery", () => {
  const h = instance("en");
  const clean = plain(api.bfcCleanConfig({
    type: "custom:body-figure-card", title: "Me", weight_entity: "sensor.withings_weight",
    fat_entity: "sensor.withings_fat_mass", muscle_entity: "sensor.withings_muscle_mass",
    muscle_color: "#26A69A", bone_color: "#123456", decimals: 2, show_bmi: false, show_change: true, icon: ""
  }, h));
  assert.deepEqual(clean, {
    type: "custom:body-figure-card", title: "Me", weight_entity: "sensor.withings_weight",
    fat_entity: "sensor.withings_fat_mass", bone_color: "#123456", decimals: 2, show_bmi: false
  });
  assert.deepEqual(plain(api.bfcCleanConfig({ weight_entity: "sensor.sam_weight" }, h)), { type: "custom:body-figure-card" });
});

test("resolve applies defaults and limits", () => {
  const c = api.bfcResolve({ decimals: 9, change_days: 0, show_bmi: false }, instance());
  assert.equal(c.decimals, 3);
  assert.equal(c.change_days, 7);
  assert.equal(c.show_bmi, false);
  assert.equal(c.show_change, true);
  assert.equal(c.icon, "mdi:human");
  assert.equal(api.bfcResolve({ change_days: 1000 }, instance()).change_days, 365);
});

test("parts in percent, in another mass unit or without unit", () => {
  assert.equal(api.bfcPartMass(25, "%", 80, "kg"), 20);
  assert.ok(Math.abs(api.bfcPartMass(10, "lb", 80, "kg") - 4.5359237) < 1e-9);
  assert.ok(Math.abs(api.bfcPartMass(4.5359237, "kg", 176, "lb") - 10) < 1e-9);
  assert.equal(api.bfcPartMass(3, "", 80, "kg"), 3);
  assert.equal(api.bfcPartMass(-1, "kg", 80, "kg"), 0);
  assert.equal(api.bfcPartMass(null, "kg", 80, "kg"), null);
  assert.equal(api.bfcPartMass(25, "%", null, "kg"), null);
});

test("water in percent from a percentage, a mass or litres", () => {
  assert.equal(api.bfcWaterPercent(55, "%", 80, "kg"), 55);
  assert.equal(api.bfcWaterPercent(40, "kg", 80, "kg"), 50);
  assert.equal(api.bfcWaterPercent(40, "L", 80, "kg"), 50);
  assert.ok(Math.abs(api.bfcWaterPercent(40, "kg", 176.37, "lb") - 50) < 0.01);
  assert.equal(api.bfcWaterPercent(null, "%", 80, "kg"), null);
});

test("BMI categories follow the WHO bounds", () => {
  assert.equal(api.bfcBmiZone(18.4), 0);
  assert.equal(api.bfcBmiZone(18.5), 1);
  assert.equal(api.bfcBmiZone(24.9), 1);
  assert.equal(api.bfcBmiZone(25), 2);
  assert.equal(api.bfcBmiZone(30), 3);
});

test("the past weight is the last hourly statistic at or before the moment", () => {
  const target = NOW - 7 * DAY;
  const rows = [
    { start: target - 3 * H, mean: 81 },
    { start: target - H, mean: 80.6 },
    { start: target + H, mean: 79 },
    { start: target - 2 * H, mean: 80.8 }
  ];
  assert.equal(api.bfcPastValue(rows, target), 80.6);
  assert.equal(api.bfcPastValue([{ start: new Date(target - H).toISOString(), mean: 80.1 }], target), 80.1);
  assert.equal(api.bfcPastValue([{ start: (target - H) / 1000, mean: 80.2 }], target), 80.2);
  assert.equal(api.bfcPastValue([{ start: target - H, mean: null, state: 79.5 }], target), 79.5);
  assert.equal(api.bfcPastValue([{ start: target + H, mean: 79 }], target), null);
  assert.equal(api.bfcPastValue(undefined, target), null);
});

test("the statistics request covers the hours before the moment, in the unit of the sensor", () => {
  const r = api.bfcChangeRequest("sensor.sam_weight", "lbs", 7, NOW);
  assert.equal(r.target, NOW - 7 * DAY);
  assert.equal(r.msg.type, "recorder/statistics_during_period");
  assert.equal(r.msg.period, "hour");
  assert.deepEqual(plain(r.msg.statistic_ids), ["sensor.sam_weight"]);
  assert.equal(Date.parse(r.msg.end_time), NOW - 7 * DAY + H);
  assert.equal(Date.parse(r.msg.start_time), NOW - 10 * DAY);
  assert.deepEqual(plain(r.msg.units), { mass: "lb" });
  assert.equal(api.bfcChangeRequest("sensor.x", "", 7, NOW).msg.units, undefined);
});

test("model: parts, rest, change, details and BMI", () => {
  const h = instance("en");
  const c = api.bfcResolve({}, h);
  const m = api.bfcModel(h, c, 80.6, NOW);
  assert.equal(m.total, 80);
  assert.equal(m.unit, "kg");
  assert.deepEqual(plain(m.parts.map((p) => p.key)), ["muscle", "fat", "bone", "other"]);
  assert.deepEqual(plain(m.parts.map((p) => Math.round(p.mass * 10) / 10)), [56, 20, 3, 1]);
  assert.ok(Math.abs(m.parts.reduce((a, p) => a + p.frac, 0) - 1) < 1e-9);
  assert.ok(Math.abs(m.delta - -0.6) < 1e-9);
  assert.equal(m.water.value, 55);
  assert.equal(m.age.value, 35);
  assert.equal(m.bmi.zone, 1);
  assert.equal(m.lastMs, NOW - 2 * H);
  assert.equal(m.parts[0].name, "Muscle");
  assert.equal(api.bfcModel(instance("it"), c, null, NOW).parts[0].name, "Muscoli");
});

test("model: no rest below 0.5%, parts above the weight scaled, options hide sections", () => {
  const h = instance("en");
  h.states["sensor.sam_muscle_mass"].state = "56.8";
  const c = api.bfcResolve({ show_details: false, show_bmi: false, show_change: false }, h);
  const m = api.bfcModel(h, c, 70, NOW);
  assert.deepEqual(plain(m.parts.map((p) => p.key)), ["muscle", "fat", "bone"]);
  assert.equal(m.delta, null);
  assert.equal(m.water, null);
  assert.equal(m.age, null);
  assert.equal(m.bmi, null);
  h.states["sensor.sam_muscle_mass"].state = "60";
  const over = api.bfcModel(h, c, null, NOW);
  assert.ok(Math.abs(over.parts.reduce((a, p) => a + p.frac, 0) - 1) < 1e-9);
});

test("model: a change sensor wins over the statistics; unknown values stay empty", () => {
  const h = instance("en");
  const c = api.bfcResolve({ change_entity: "sensor.sam_weight_change_7_days" }, h);
  assert.equal(api.bfcModel(h, c, 70, NOW).delta, 0.4);
  h.states["sensor.sam_weight"].state = "unavailable";
  const m = api.bfcModel(h, api.bfcResolve({}, h), 70, NOW);
  assert.equal(m.total, null);
  assert.equal(m.delta, null);
  assert.ok(m.parts.every((p) => p.mass === null && p.frac === 0));
  h.states["sensor.sam_last_measurement_time"].state = "unknown";
  assert.equal(api.bfcModel(h, api.bfcResolve({}, h), null, NOW).lastMs, null);
});

test("callouts never overlap and stay in the drawing", () => {
  const items = [
    { y: 180, right: true }, { y: 176, right: true }, { y: 20, right: true }, { y: 24, right: true },
    { y: 100, right: false }, { y: 101, right: false }
  ];
  api.bfcLayout(items);
  const g = api.BFC_GEO;
  for (const right of [true, false]) {
    const side = items.filter((i) => i.right === right).sort((a, b) => a.top - b.top);
    for (const it of side) assert.ok(it.top >= 2 && it.top + g.boxH <= 198, "inside: " + it.top);
    for (let i = 1; i < side.length; i++) assert.ok(side[i].top - side[i - 1].top >= g.boxH + g.gap - 1e-9);
  }
});

test("the figure is clipped by the silhouette and escapes names and colours", () => {
  const h = instance("en");
  const c = api.bfcResolve({ muscle_name: "<b>M</b>", fat_color: '"red' }, h);
  const m = api.bfcModel(h, c, null, NOW);
  const fig = api.BFC_FIGURE;
  const svg = api.bfcFigureSvg(h, m, fig, api.bfcFit(fig.box), (y) => [120, 180]);
  assert.ok(svg.indexOf('clip-rule="evenodd"') > 0);
  assert.equal((svg.match(/class="callout"/g) || []).length, 4);
  assert.ok(svg.indexOf("<b>M</b>") < 0 && svg.indexOf("&lt;b&gt;M&lt;/b&gt;") > 0);
  assert.ok(svg.indexOf('fill=""red"') < 0);
  assert.ok(svg.indexOf('data-entity="sensor.sam_body_fat"') > 0);
  assert.ok(/cx="175\.0"/.test(svg), "dot inside the silhouette on the right");
  assert.match(api.bfcFigureLabel(h, m), /^Body composition: <b>M<\/b> 56.0 kg \(70%\)/);
});

test("a callout moves to the side where the body is", () => {
  const h = instance("en");
  const m = api.bfcModel(h, api.bfcResolve({}, h), null, NOW);
  const fig = api.BFC_FIGURE;
  /* the body is only on the right at every height: every callout goes right */
  const svg = api.bfcFigureSvg(h, m, fig, api.bfcFit(fig.box), () => [170, 200]);
  const xs = (svg.match(/<rect x="(\d+)" y="[\d.]+" width="88"/g) || []).map((s) => Number(/x="(\d+)"/.exec(s)[1]));
  assert.equal(xs.length, 4);
  assert.ok(xs.every((x) => x === 208), JSON.stringify(xs));
});

test("the silhouette fits the drawing standing on the ground", () => {
  const f = api.bfcFit([100, 40, 300, 420]);
  const g = api.BFC_GEO;
  assert.ok(300 * f.s <= g.maxW + 1e-9 && 420 * f.s <= g.maxH + 1e-9);
  assert.ok(Math.abs(f.ty + f.s * 460 - g.bottom) < 1e-9);
  assert.ok(Math.abs(f.tx + f.s * 250 - g.cx) < 1e-9);
});

test("the built-in silhouette is traced and sane", () => {
  const fig = api.BFC_FIGURE;
  assert.ok(fig.path.length > 1000 && fig.path.length < 20000, "length " + fig.path.length);
  assert.ok(/^(M[\d. ]+(Q[\d. ]+)+Z)+$/.test(fig.path));
  assert.ok((fig.path.match(/M/g) || []).length >= 2);
  assert.equal(fig.rule, "evenodd");
  assert.ok(fig.box[2] > 100 && fig.box[3] > 100 && fig.box[0] >= 0 && fig.box[1] >= 0);
  assert.ok(fig.box[0] + fig.box[2] <= 512 && fig.box[1] + fig.box[3] <= 512);
});

test("tracer: outlines, holes and specks", () => {
  const w = 60, h = 60, grid = new Uint8Array(w * h);
  const fill = (x0, y0, x1, y1, v) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) grid[y * w + x] = v; };
  fill(10, 10, 50, 50, 1);   // a square
  fill(20, 20, 40, 40, 0);   // with a hole
  fill(2, 2, 4, 4, 1);       // and a speck
  const r = api.bfcTraceGrid(grid, w, h);
  assert.equal((r.path.match(/M/g) || []).length, 2, "outline and hole");
  assert.deepEqual(plain(r.box), [10.5, 10.5, 39, 39]);
  assert.equal(r.rule, "evenodd");
  assert.equal(api.bfcTraceGrid(new Uint8Array(w * h), w, h), null);
});

test("tracer: simplification keeps the corners of a polygon", () => {
  const pts = [];
  for (let i = 0; i < 10; i++) pts.push([i, 0]);
  for (let i = 0; i < 10; i++) pts.push([10, i]);
  for (let i = 10; i > 0; i--) pts.push([i, 10]);
  for (let i = 10; i > 0; i--) pts.push([0, i]);
  assert.equal(api.bfcSimplify(pts, 0.8).length, 4);
});

test("tracer: solid pixels by transparency or by contrast with the border", () => {
  const w = 4, h = 4;
  const px = (fn) => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) fn(d, i, i % w, (i / w) | 0); return d; };
  const centre = (x, y) => x > 0 && x < 3 && y > 0 && y < 3;
  const expect = [0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 0];
  const alpha = px((d, i, x, y) => { d[i * 4 + 3] = centre(x, y) ? 255 : 0; });
  assert.deepEqual(Array.from(api.bfcGridFromPixels(alpha, w, h)), expect);
  const dark = px((d, i, x, y) => { const v = centre(x, y) ? 10 : 250; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; });
  assert.deepEqual(Array.from(api.bfcGridFromPixels(dark, w, h)), expect);
  const light = px((d, i, x, y) => { const v = centre(x, y) ? 240 : 20; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; });
  assert.deepEqual(Array.from(api.bfcGridFromPixels(light, w, h)), expect);
});

test("escaping", () => {
  assert.equal(api.bfcEsc('<a href="x">\'&'), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
  assert.equal(api.bfcEsc(null), "");
  assert.equal(api.bfcNumber("unknown"), null);
  assert.equal(api.bfcNumber("12.5"), 12.5);
});

test("examples and READMEs know every option of the editor", () => {
  const names = [];
  const walk = (list) => list.forEach((s) => { if (s.name && !s.schema) names.push(s.name); if (s.schema) walk(s.schema); });
  walk(api.bfcEditorSchema("en"));
  const full = readFileSync(new URL("../examples/full.yaml", import.meta.url), "utf8");
  const keys = Array.from(full.matchAll(/^(?:# )?([a-z_]+):/gm)).map((m) => m[1]).filter((k) => k !== "type");
  for (const k of keys) assert.ok(names.includes(k), "unknown option in full.yaml: " + k);
  for (const n of names) assert.ok(keys.includes(n), "option missing from full.yaml: " + n);
  for (const file of ["README.md", "README.it.md"]) {
    const md = readFileSync(new URL("../" + file, import.meta.url), "utf8");
    for (const n of names) assert.ok(md.indexOf("`" + n + "`") >= 0, file + " does not document " + n);
  }
});

test("a weight in grams is shown in kg, with its change", () => {
  const h = instance("en");
  h.states["sensor.phone_weight"].state = "79000";
  h.states["sensor.phone_weight"].attributes.unit_of_measurement = "g";
  h.states["sensor.delta_g"] = { state: "-500", attributes: { unit_of_measurement: "g" } };
  const m = api.bfcModel(h, api.bfcResolve({ weight_entity: "sensor.phone_weight", change_entity: "sensor.delta_g" }, h), null, NOW);
  assert.equal(m.unit, "kg");
  assert.equal(m.total, 79);
  assert.equal(m.delta, -0.5);
  assert.equal(api.bfcWeightUnit("lb"), "lb");
  assert.equal(api.bfcWeightUnit(""), "kg");
});
