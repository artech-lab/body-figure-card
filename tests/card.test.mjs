// Unit tests for the pure logic of the card. Run with: npm test
// The card file is loaded in a sandbox with minimal DOM stubs, then its
// top-level functions are exercised directly.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { checkEncoding } from "./check-encoding.mjs";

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
  src + "\n;globalThis.__api = { BFC_VERSION, BFC_I18N, BFC_DEFAULTS, BFC_PARTS, BFC_COMPANIONS, BFC_FOUND, BFC_LEGACY, BFC_FIGURE," +
  " BFC_BMI_ZONES, BFC_BMI_BOUNDS, bfcLang, bfcLanguage, bfcLocale, bfcT, bfcEsc, bfcNumber, bfcFormat, bfcCompact, bfcSigned," +
  " bfcZoneOffset, bfcYmd, bfcMidnight, bfcDate, bfcWhen, bfcScoreColor, bfcKcalFactor," +
  " bfcMassFactor, bfcWeightUnit, bfcConvert, bfcPartMass, bfcWaterPercent, bfcBmiZone, bfcDiscover, bfcPersonName, bfcRename, bfcResolve," +
  " bfcPastValue, bfcChangeRequest, bfcEnergyRequest, bfcEnergyDays, bfcEnergyAverage, bfcEnergyScale, bfcEnergyLevel," +
  " bfcModel, bfcFigureBox, bfcFigureSvg, bfcFigureLabel, bfcRingSvg, bfcShorten, bfcLabelStep, bfcEnergySvg, bfcHeight, bfcTraceGrid," +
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
    if (opts.sc) attributes.state_class = opts.sc;
    states[id] = { state: String(state), attributes, last_updated: new Date(opts.updated || NOW - H).toISOString() };
    entities[id] = { entity_id: id, device_id: opts.device || null, platform: opts.platform || "x",
      translation_key: opts.key || null, hidden: !!opts.hidden, entity_category: opts.category || null };
  };
  const bm = { device: "person", platform: "bodymiscale" };
  /* the Bodymiscale person itself */
  states["bodymiscale.sam"] = { state: "ok", attributes: { friendly_name: "Sam" } };
  entities["bodymiscale.sam"] = { entity_id: "bodymiscale.sam", device_id: null, platform: "bodymiscale" };
  add("sensor.sam_body_score", "71", null, Object.assign({ key: "body_score" }, bm));
  /* a phone with Health Connect: total, active and basal calories, a weight in grams */
  const hc = { device: "phone", platform: "health_connect", sc: "total_increasing" };
  add("sensor.phone_total_calories_burned", "152340", "kcal", Object.assign({ updated: NOW - 5 * 60000 }, hc));
  add("sensor.phone_active_calories_burned", "61200", "kcal", Object.assign({ updated: NOW - 60000 }, hc));
  add("sensor.phone_basal_metabolic_rate", "unknown", "kcal", { device: "phone", platform: "health_connect" });
  add("sensor.phone_daily_calories", "1900", "kcal", { device: "phone", platform: "health_connect", sc: "measurement", name: "Total calories today" });
  add("sensor.watch_total_calories_burned", "98000", "kcal", { device: "watch", platform: "watch", sc: "total_increasing", updated: NOW - DAY });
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
  add("sensor.phone_weight", "79000", "g", { device: "phone", platform: "health_connect", dc: "weight" });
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

test("source file is clean UTF-8 (no BOM, LF, no invisible characters)", () => {
  const file = new URL("../dist/body-figure-card.js", import.meta.url);
  assert.deepEqual(checkEncoding(readFileSync(file)), []);
});

test("the encoding check rejects invisible, bidirectional and malformed text", () => {
  assert.deepEqual(checkEncoding('const s = "Età metabolica · 1.878 kcal — −0,6 kg";\n'), []);
  const cases = [
    ["bidi override", 'const s = "a\u202Eb";\n', "1:13 U+202E"],
    ["zero-width space", 'x\n"a\u200Bb"\n', "2:3 U+200B"],
    ["byte order mark", '\uFEFFconst s = 1;\n', "1:1 U+FEFF"],
    ["no-break space", 'const\u00A0s = 1;\n', "1:6 U+00A0"],
    ["CRLF", "const s = 1;\r\nconst t = 2;\n", "1:13 U+000D"],
    ["control character", 'const s = "\u0007";\n', "1:12 U+0007"]
  ];
  for (const [name, text, where] of cases) {
    const problems = checkEncoding(text);
    assert.ok(problems.some((p) => p.startsWith(where)), name + ": " + JSON.stringify(problems));
  }
  assert.match(checkEncoding(Buffer.from([0x61, 0xc3, 0x28, 0x0a]))[0], /invalid UTF-8/);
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

test("language follows the profile, regional variants use the base language, others fall back to English", () => {
  assert.equal(api.bfcLang({ locale: { language: "it-IT" } }), "it");
  assert.equal(api.bfcLang({ language: "it_CH" }), "it");
  assert.equal(api.bfcLang({ language: "it" }), "it");
  assert.equal(api.bfcLang({ locale: { language: "de-AT" } }), "en", "no German dictionary yet");
  assert.equal(api.bfcLang({ locale: { language: "fr" } }), "en");
  assert.equal(api.bfcLang({ locale: { language: "xx" } }), "en");
  assert.equal(api.bfcLanguage({ language: "it_CH" }), "it-CH");
  api.BFC_I18N.de = { weight: "Gewicht" };
  try {
    assert.equal(api.bfcLang({ locale: { language: "de-AT" } }), "de", "a regional variant finds its language");
    assert.equal(api.bfcT("de", "weight"), "Gewicht");
    assert.equal(api.bfcT("de", "muscle"), "Muscle", "a missing key falls back to English");
  } finally {
    delete api.BFC_I18N.de;
  }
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
  assert.equal(api.bfcCompact(en, 2884), "2.9K");
  assert.equal(api.bfcCompact(it, 3684), "3,7K");
  assert.equal(api.bfcCompact({ locale: { language: "fr", number_format: "language" } }, 2884), "2,9\u00a0k");
  assert.equal(api.bfcCompact({ locale: { language: "it", number_format: "comma_decimal" } }, 2884), "2.9K");
});

test("translation with placeholders and fallback", () => {
  assert.equal(api.bfcT("it", "energy_tip", { date: "mar 15", kcal: "3.684" }), "mar 15 · 3.684 kcal");
  assert.equal(api.bfcT("xx", "bmi"), "BMI");
  assert.equal(api.bfcT("it", "no_such_key"), "no_such_key");
});

const ZONE = "America/New_York";
test("days and midnights in the time zone of the server, across a change of the clock", () => {
  assert.deepEqual(plain(api.bfcYmd(NOW, ZONE)), [2026, 2, 10]);
  assert.equal(api.bfcMidnight(2026, 2, 10, ZONE), Date.UTC(2026, 2, 10, 4), "summer time (UTC-4)");
  assert.equal(api.bfcMidnight(2026, 2, 4, ZONE), Date.UTC(2026, 2, 4, 5), "winter time (UTC-5)");
  assert.equal(api.bfcMidnight(2026, 2, 0, ZONE), Date.UTC(2026, 1, 28, 5), "day 0 is the last of the month before");
  assert.deepEqual(plain(api.bfcYmd(Date.UTC(2026, 2, 10, 3, 59), ZONE)), [2026, 2, 9]);
});

test("time of the last measurement: today, yesterday or the date, in the time format of the profile", () => {
  const hass = (lang, tf) => ({ locale: { language: lang, number_format: "language", time_format: tf }, config: { time_zone: ZONE } });
  assert.equal(api.bfcWhen(hass("it", "language"), "it", NOW - H, NOW), "Pesata oggi alle 02:00");
  assert.equal(api.bfcWhen(hass("it", "24"), "it", NOW - 9 * H, NOW), "Pesata ieri alle 18:00");
  assert.match(api.bfcWhen(hass("en", "12"), "en", NOW - H, NOW), /^Weighed today at 2:00\sAM$/);
  assert.match(api.bfcWhen(hass("en", "language"), "en", NOW - H, NOW), /^Weighed today at 2:00\sAM$/);
  assert.equal(api.bfcWhen(hass("en-GB", "language"), "en", NOW - H, NOW), "Weighed today at 02:00");
  assert.equal(api.bfcWhen(hass("it", "24"), "it", NOW - 3 * DAY, NOW), "Pesata il 7 mar, 02:00");
  const local = { locale: { language: "it", time_format: "24", time_zone: "local" }, config: { time_zone: ZONE } };
  assert.equal(api.bfcWhen(local, "it", NOW - H, NOW), "Pesata oggi alle 06:00", "the browser (UTC in the tests)");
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
    last: "sensor.sam_last_measurement_time",
    body_score: "sensor.sam_body_score",
    bmr: "sensor.sam_basal_metabolism",
    energy: "sensor.phone_total_calories_burned"
  });
});

test("energy: total calories on any device, not active, basal or daily ones; the most recent wins", () => {
  const h = instance();
  assert.equal(api.bfcDiscover(h, null).energy, "sensor.phone_total_calories_burned");
  h.states["sensor.watch_total_calories_burned"].last_updated = new Date(NOW).toISOString();
  assert.equal(api.bfcDiscover(h, null).energy, "sensor.watch_total_calories_burned");
  h.states["sensor.watch_total_calories_burned"].state = "unavailable";
  h.states["sensor.phone_total_calories_burned"].state = "unknown";
  assert.equal(api.bfcDiscover(h, null).energy, null, "the active calories are never taken");
  h.states["sensor.phone_total_calories_burned"].state = "1500";
  h.states["sensor.phone_total_calories_burned"].attributes.unit_of_measurement = "kWh";
  assert.equal(api.bfcDiscover(h, null).energy, null, "not a calorie");
});

test("body score and basal metabolism only on the device of the weight, with a value", () => {
  const f = api.bfcDiscover(instance(), "sensor.phone_weight");
  assert.equal(f.weight, "sensor.phone_weight");
  assert.equal(f.bmr, null, "the basal metabolic rate of the phone is unknown");
  assert.equal(f.body_score, null);
  assert.equal(f.energy, "sensor.phone_total_calories_burned");
  const h = instance();
  h.states["sensor.phone_basal_metabolic_rate"].state = "1650";
  assert.equal(api.bfcDiscover(h, "sensor.phone_weight").bmr, "sensor.phone_basal_metabolic_rate");
  assert.equal(api.bfcDiscover(h, null).bmr, "sensor.sam_basal_metabolism");
  h.states["sensor.sam_basal_metabolism"].state = "unknown";
  assert.equal(api.bfcDiscover(h, null).bmr, null);
  assert.equal(api.bfcDiscover(h, null).metabolic_age, "sensor.sam_metabolic_age");
});

test("the title is the name of the Bodymiscale person", () => {
  const h = instance();
  assert.equal(api.bfcPersonName(h, "sensor.sam_weight"), "Sam", "by object id");
  h.entities["bodymiscale.sam"].device_id = "person";
  h.states["bodymiscale.sam"].attributes.friendly_name = "Sam B.";
  assert.equal(api.bfcPersonName(h, "sensor.sam_weight"), "Sam B.", "by device");
  assert.equal(api.bfcPersonName(h, "sensor.withings_weight"), null);
  assert.equal(api.bfcModel(h, api.bfcResolve({}, h), null, NOW).title, "Sam B.");
  assert.equal(api.bfcModel(h, api.bfcResolve({ title: "Me" }, h), null, NOW).title, "Me");
  assert.equal(api.bfcModel(h, api.bfcResolve({ weight_entity: "sensor.withings_weight" }, h), null, NOW).title, "Body composition");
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
    icon: "mdi:human",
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
  assert.equal(c.show_energy, true);
  assert.equal(c.show_body_score, true);
  assert.equal(c.energy_days, 7);
  assert.equal(c.icon, "mdi:human-handsup");
  assert.equal(api.bfcResolve({ change_days: 1000 }, instance()).change_days, 365);
  assert.equal(api.bfcResolve({ energy_days: 30 }, instance()).energy_days, 14);
  assert.equal(api.bfcResolve({ energy_days: 1 }, instance()).energy_days, 3);
  assert.equal(api.bfcResolve({ show_energy: false }, instance()).show_energy, false);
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

test("BMI categories follow the WHO bounds; the bar has five bands", () => {
  assert.deepEqual(plain(api.BFC_BMI_BOUNDS), [18.5, 25, 30, 35, 40]);
  assert.equal(api.bfcBmiZone(18.4), 0);
  assert.equal(api.bfcBmiZone(18.5), 1);
  assert.equal(api.bfcBmiZone(24.9), 1);
  assert.equal(api.bfcBmiZone(25), 2);
  assert.equal(api.bfcBmiZone(29.9), 2);
  assert.equal(api.bfcBmiZone(30), 3);
  assert.equal(api.bfcBmiZone(34.9), 3);
  assert.equal(api.bfcBmiZone(35), 4);
  assert.equal(api.bfcBmiZone(40), 5);
  assert.equal(api.BFC_I18N.it[api.BFC_BMI_ZONES[4].key], "Obesità II");
  const colors = api.BFC_BMI_ZONES.slice(0, 5).map((z) => /#[0-9a-f]{6}/.exec(z.color)[0]);
  assert.deepEqual(plain(colors), ["#ffc107", "#4caf50", "#ff9800", "#f44336", "#b71c1c"]);
});

test("body score colours: orange below 50, yellow-green up to 75, green above", () => {
  assert.match(api.bfcScoreColor(43), /ff9800/);
  assert.match(api.bfcScoreColor(60), /8bc34a/);
  assert.match(api.bfcScoreColor(76), /4caf50/);
  assert.match(api.bfcRingSvg({ locale: { language: "en" } }, 43), />43<\/text>/);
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

/* the daily statistics of a cumulative calories sensor: one row per day */
const KCAL = [2884, 3105, 3684, 2978, 2980, 2509, 2293];
function energyRows(slots, values) {
  return slots.map((s, i) => ({ start: s.ms, end: s.ms + DAY, change: values[i] })).filter((r) => r.change !== undefined);
}

test("the energy request asks the daily change of the last days in the time zone of the server", () => {
  const r = api.bfcEnergyRequest("sensor.phone_total_calories_burned", 7, NOW, ZONE);
  assert.equal(r.msg.type, "recorder/statistics_during_period");
  assert.equal(r.msg.period, "day");
  assert.deepEqual(plain(r.msg.types), ["change"]);
  assert.deepEqual(plain(r.msg.statistic_ids), ["sensor.phone_total_calories_burned"]);
  assert.equal(r.msg.start_time, "2026-03-04T05:00:00.000Z");
  assert.equal(r.slots.length, 7);
  assert.equal(r.slots[6].ms, Date.UTC(2026, 2, 10, 4));
  assert.deepEqual(plain(r.slots.map((s) => s.today)), [false, false, false, false, false, false, true]);
  assert.equal(r.slots[0].key, "2026-2-4");
});

test("kcal of every day from the daily change, today included as a partial day", () => {
  const r = api.bfcEnergyRequest("sensor.e", 7, NOW, ZONE);
  const rows = energyRows(r.slots, [2884, undefined, 3684, 2978, 2980, 2509, 812.4]);
  rows.push({ start: new Date(r.slots[0].ms - DAY).toISOString(), change: 9999 });
  const days = api.bfcEnergyDays(rows, r.slots, ZONE, "kcal");
  assert.deepEqual(plain(days.map((d) => d.kcal)), [2884, null, 3684, 2978, 2980, 2509, 812.4]);
  assert.equal(days[6].today, true);
  const iso = api.bfcEnergyDays(rows.map((x) => Object.assign({}, x, { start: new Date(x.start).toISOString() })), r.slots, ZONE, "kcal");
  assert.equal(iso[0].kcal, 2884, "ISO dates as well");
  assert.equal(api.bfcEnergyDays(energyRows(r.slots, [2884000]), r.slots, ZONE, "cal")[0].kcal, 2884, "calories");
  assert.equal(api.bfcEnergyDays(energyRows(r.slots, [-50]), r.slots, ZONE, "kcal")[0].kcal, 0);
  assert.deepEqual(plain(api.bfcEnergyDays(undefined, r.slots, ZONE, "kcal").map((d) => d.kcal)), [null, null, null, null, null, null, null]);
});

test("the average counts only the complete days", () => {
  const r = api.bfcEnergyRequest("sensor.e", 7, NOW, ZONE);
  const days = api.bfcEnergyDays(energyRows(r.slots, KCAL), r.slots, ZONE, "kcal");
  assert.equal(Math.round(api.bfcEnergyAverage(days)), 3023);
  days[1].kcal = null;
  assert.equal(Math.round(api.bfcEnergyAverage(days)), Math.round((2884 + 3684 + 2978 + 2980 + 2509) / 5));
  assert.equal(api.bfcEnergyAverage([{ today: true, kcal: 900 }]), null);
});

test("the scale of the flames and the level of the basal metabolism", () => {
  const d = (values) => values.map((kcal, i) => ({ kcal, today: i === values.length - 1 }));
  assert.deepEqual(plain(api.bfcEnergyScale(d(KCAL), 1878)), { lo: 1200, hi: 4000 });
  assert.deepEqual(plain(api.bfcEnergyScale(d([2500, 4120]), 1878)), { lo: 1200, hi: 4500 });
  assert.deepEqual(plain(api.bfcEnergyScale(d([950, 2000]), 1878)), { lo: 900, hi: 4000 }, "a low day lowers the start");
  assert.deepEqual(plain(api.bfcEnergyScale(d([2000, 2100]), 1150)), { lo: 1100, hi: 4000 }, "so does a low basal metabolism");
  assert.deepEqual(plain(api.bfcEnergyScale(d([null, 2100]), 0)), { lo: 1200, hi: 4000 });
  const s = { lo: 1200, hi: 4000 };
  assert.ok(Math.abs(api.bfcEnergyLevel(1878, s) - 678 / 2800) < 1e-12);
  assert.equal(api.bfcEnergyLevel(5000, s), 1);
  assert.equal(api.bfcEnergyLevel(100, s), 0);
});

test("the flame chart: one flame per day, two tones, the basal line, labels and tooltips", () => {
  const h = { locale: { language: "it", number_format: "language" }, config: { time_zone: ZONE } };
  const r = api.bfcEnergyRequest("sensor.e", 7, NOW, ZONE);
  const days = api.bfcEnergyDays(energyRows(r.slots, KCAL), r.slots, ZONE, "kcal");
  const c = api.bfcEnergySvg(h, "it", days, { entity: "sensor.bmr", value: 1878 }, { energy: 'sensor.e"x', bmr: "sensor.bmr" });
  assert.equal((c.svg.match(/class="flame/g) || []).length, 7);
  assert.equal((c.svg.match(/class="flame today"/g) || []).length, 1);
  assert.equal((c.svg.match(/class="foutline"/g) || []).length, 1, "today is dashed");
  assert.equal((c.svg.match(/fill="#ffcc80"/g) || []).length, 7, "the resting part of every day");
  assert.ok(c.svg.indexOf('class="bmrline"') > 0 && c.svg.indexOf('data-entity="sensor.bmr"') > 0);
  assert.ok(c.svg.indexOf('data-entity="sensor.e&quot;x"') > 0, "entity ids are escaped");
  assert.match(c.svg, /<text class="fval hot"[^>]*>3,7K<\/text>/);
  assert.match(c.svg, /<text class="fday"[^>]*>gio 5<\/text>/);
  assert.match(c.svg, /<text class="fday today"[^>]*>oggi<\/text>/);
  assert.match(c.svg, />basale<\/text>/);
  assert.match(c.svg, />1878<\/text>/, "Italian groups digits only from five");
  assert.equal(c.tips[2], "ven 6 marzo · 3684 kcal · attività 1806 kcal");
  const plainChart = api.bfcEnergySvg(h, "it", days, null, { energy: "sensor.e" });
  assert.ok(plainChart.svg.indexOf("bmrline") < 0 && plainChart.svg.indexOf("#ffcc80") < 0, "no basal: one tone, no line");
  assert.equal(plainChart.tips[2], "ven 6 marzo · 3684 kcal");
});

test("the flame chart thins out the labels of 14 days and shortens long ones", () => {
  const h = { locale: { language: "en", number_format: "language" }, config: { time_zone: ZONE } };
  const r = api.bfcEnergyRequest("sensor.e", 14, NOW, ZONE);
  const days = api.bfcEnergyDays(energyRows(r.slots, KCAL.concat(KCAL)), r.slots, ZONE, "kcal");
  const c = api.bfcEnergySvg(h, "en", days, { value: 1878 }, { energy: "sensor.e", bmr: "sensor.b" });
  assert.equal((c.svg.match(/class="flame/g) || []).length, 14);
  assert.equal((c.svg.match(/class="fday/g) || []).length, 7, "one day label out of two");
  assert.match(c.svg, /class="fday today"/);
  assert.ok((c.svg.match(/class="fval/g) || []).length <= 8);
  assert.equal(api.bfcShorten("Grundumsatzgrundumsatz", 9.5, 44), "Grundum…");
  assert.equal(api.bfcShorten("basal", 9.5, 44), "basal");
  assert.equal(api.bfcLabelStep(["Mon 12"], 10, 50), 1);
  assert.equal(api.bfcLabelStep(["Mon 12"], 10, 25), 2);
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
  assert.equal(m.score.value, 71);
  assert.equal(m.bmr.value, 1700);
  assert.equal(m.lastMs, NOW - 2 * H);
  assert.equal(m.parts[0].name, "Muscle");
  assert.equal(api.bfcModel(instance("it"), c, null, NOW).parts[0].name, "Muscoli");
});

test("model: no rest below 0.5%, parts above the weight scaled, options hide sections", () => {
  const h = instance("en");
  h.states["sensor.sam_muscle_mass"].state = "56.8";
  const c = api.bfcResolve({ show_details: false, show_bmi: false, show_change: false, show_body_score: false, show_energy: false }, h);
  const m = api.bfcModel(h, c, 70, NOW);
  assert.deepEqual(plain(m.parts.map((p) => p.key)), ["muscle", "fat", "bone"]);
  assert.equal(m.delta, null);
  assert.equal(m.water, null);
  assert.equal(m.age, null);
  assert.equal(m.bmi, null);
  assert.equal(m.score, null);
  assert.equal(m.bmr, null);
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
  for (const id of ["sensor.sam_water", "sensor.sam_metabolic_age", "sensor.sam_bmi", "sensor.sam_body_score"]) h.states[id].state = "unavailable";
  const gone = api.bfcModel(h, api.bfcResolve({}, h), null, NOW);
  assert.deepEqual([gone.water, gone.age, gone.bmi, gone.score], [null, null, null, null], "unavailable sensors are hidden, not shown as --");
});

test("the figure is clipped by the silhouette, one band per part, names and colours escaped", () => {
  const h = instance("en");
  const c = api.bfcResolve({ muscle_name: "<b>M</b>", fat_color: '"red' }, h);
  const m = api.bfcModel(h, c, null, NOW);
  const fig = api.BFC_FIGURE;
  const svg = api.bfcFigureSvg(h, m, fig);
  assert.ok(svg.indexOf('clip-rule="evenodd"') > 0);
  assert.equal((svg.match(/class="fband"/g) || []).length, 4);
  assert.ok(svg.indexOf("<b>M</b>") < 0 && svg.indexOf("&lt;b&gt;M&lt;/b&gt;") > 0);
  assert.ok(svg.indexOf('fill=""red"') < 0);
  assert.ok(svg.indexOf('data-entity="sensor.sam_body_fat"') > 0);
  assert.ok(svg.indexOf('data-entity="sensor.sam_weight"') > 0, "the rest opens the weight");
  const ys = Array.from(svg.matchAll(/class="fband"[^>]* y="([\d.]+)"[^>]* height="([\d.]+)"/g)).map((x) => [+x[1], +x[2]]);
  assert.ok(Math.abs(ys[0][0] + ys[0][1] - (fig.box[1] + fig.box[3])) < 1, "muscle at the bottom");
  assert.ok(ys[0][0] > ys[1][0] && ys[1][0] > ys[2][0] && ys[2][0] > ys[3][0], "then fat, bone and the rest above");
  assert.match(api.bfcFigureLabel(h, m), /^Body composition: <b>M<\/b> 56.0 kg \(70%\)/);
  const v = api.bfcFigureBox([100, 40, 300, 420]);
  assert.ok(v[0] < 100 && v[1] < 40 && v[0] + v[2] > 400 && v[1] + v[3] > 460);
});

test("the height of the card follows the sections shown", () => {
  const h = instance("en");
  const all = api.bfcHeight(api.bfcResolve({}, h));
  const none = api.bfcHeight(api.bfcResolve({ show_energy: false, show_details: false }, h));
  assert.ok(all > none + 200);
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
