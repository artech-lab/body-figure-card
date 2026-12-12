/*
 * Body Figure Card for Home Assistant
 * https://github.com/artech-lab/body-figure-card
 *
 * A dashboard card for smart scales: the body composition (muscle, fat, bone
 * and the rest) drawn as coloured bands inside a human silhouette, with the
 * weight, its change over the last days, water, metabolic age and BMI.
 *
 * Works out of the box: the card finds the weight sensor of the scale and the
 * body composition sensors of the same device by itself (Bodymiscale, Withings
 * and most scale integrations). The change of the weight comes from the
 * long-term statistics of the recorder: no helpers to create. The silhouette
 * is built in; any PNG or MDI icon can replace it, traced in the browser.
 *
 * Copyright (C) 2026 The body-figure-card contributors
 *
 * This program is free software: you can redistribute it and/or modify it
 * under the terms of the GNU General Public License as published by the Free
 * Software Foundation, either version 3 of the License, or (at your option)
 * any later version. This program is distributed in the hope that it will be
 * useful, but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General
 * Public License for more details: <https://www.gnu.org/licenses/>.
 *
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * The source is plain ASCII: non-ASCII characters are written as \u escapes.
 */

const BFC_VERSION = "1.0.1";
const BFC_TAG = "body-figure-card";
const BFC_EDITOR_TAG = BFC_TAG + "-editor";
const BFC_REPO_URL = "https://github.com/artech-lab/body-figure-card";
const BFC_SVGNS = "http://www.w3.org/2000/svg";
const BFC_DOT = "\u00b7";
const BFC_MINUS = "\u2212";
const BFC_MINUTE = 60000;
const BFC_HOUR = 3600000;
const BFC_DAY = 86400000;

const BFC_DEFAULTS = {
  icon: "mdi:human",
  decimals: 1,
  change_days: 7,
  show_change: true,
  show_details: true,
  show_bmi: true
};

/* The body composition, from the bottom of the silhouette to the top. The rest
   (weight minus the parts) is drawn last, when it is at least 0.5%. */
const BFC_PARTS = [
  { key: "muscle", color: "#26a69a" },
  { key: "fat", color: "#ff8a65" },
  { key: "bone", color: "#90a4ae" }
];
const BFC_OTHER_COLOR = "#607d8b";

/* Sensors found on the device of the weight sensor. */
const BFC_COMPANIONS = ["muscle", "fat", "bone", "water", "bmi", "metabolic_age", "last"];

/* Options of the earlier inline card, renamed by the editor. */
const BFC_LEGACY = {
  total_entity: "weight_entity",
  seg1_entity: "muscle_entity", seg1_name: "muscle_name", seg1_color: "muscle_color",
  seg2_entity: "fat_entity", seg2_name: "fat_name", seg2_color: "fat_color",
  seg3_entity: "bone_entity", seg3_name: "bone_name", seg3_color: "bone_color",
  rest_name: "other_name", rest_color: "other_color",
  age_entity: "metabolic_age_entity"
};
/* Options of the earlier inline card that are not needed any more: the unit
   comes from the weight sensor, percentages from the unit of each sensor. */
const BFC_DROPPED = ["unit", "seg1_is_percent", "seg2_is_percent", "seg3_is_percent"];

/* Mass units Home Assistant uses, in kg. */
const BFC_MASS = { kg: 1, g: 0.001, mg: 0.000001, lb: 0.45359237, lbs: 0.45359237, oz: 0.028349523125, st: 6.35029318 };

/* Words that identify the sensors of a scale, whatever the integration and the
   language. Matched in entity id, friendly name and translation key. */
const BFC_KINDS = {
  weight: {
    words: ["weight", "peso", "poids", "gewicht"],
    not: ["ideal", "target", "goal", "obiettivo", "lean", "fat", "grass", "muscle", "muscol", "bone", "osse",
      "water", "protein", "free", "change", "variation", "variazione", "trend", "delta", "difference",
      "average", "mean", "media", "minimum", "maximum", "stabilized", "impedance"],
    keys: ["weight"]
  },
  metabolic_age: {
    words: ["metabolic age", "metabolic_age", "eta metabolica", "et\u00e0 metabolica", "body age", "body_age",
      "age m\u00e9tabolique", "\u00e2ge m\u00e9tabolique", "metabolisches alter"],
    not: [],
    keys: ["metabolic_age"]
  },
  bmi: { words: ["bmi", "body mass index", "imc"], not: ["ideal", "target", "goal"], keys: ["bmi"] },
  last: {
    words: ["measurement", "measured", "weigh", "pesatura", "pesata", "rilevazione", "misurazione", "pes\u00e9e",
      "mesure", "messung", "wiegen", "w\u00e4gung"],
    not: ["reboot", "boot", "alarm", "backup", "update", "sleep", "motion", "analysis", "analisi", "uptime", "seen"],
    keys: ["last_measurement_time", "last_measurement", "last_weighing"]
  },
  water: {
    words: ["water", "acqua", "hydration", "idratazione", "eau", "wasser"],
    not: ["intracellular", "extracellular", "intracellulare", "extracellulare", "ecw", "icw", "ratio",
      "intake", "drink", "daily", "today"],
    keys: ["water", "hydration", "water_percentage", "body_water"]
  },
  bone: { words: ["bone", "osse", "ossa", "knochen"], not: ["ideal", "goal"], keys: ["bone_mass", "bone"] },
  fat: {
    words: ["fat", "grass", "graisse", "fett"],
    not: ["visceral", "viscer", "free", "lean", "ideal", "goal", "target", "subcutaneous", "sottocutane", "mass index"],
    keys: ["body_fat", "fat_ratio", "fat_mass", "fat_percentage", "fat"]
  },
  muscle: {
    words: ["muscle", "muscol", "muskel"],
    not: ["ideal", "goal", "target"],
    keys: ["muscle_mass", "muscle"]
  }
};

/* WHO adult BMI categories: lower bounds of every category after the first. */
const BFC_BMI_BOUNDS = [18.5, 25, 30];
const BFC_BMI_ZONES = [
  { key: "bmi_underweight", color: "var(--amber-color, #ffb300)" },
  { key: "bmi_normal", color: "var(--green-color, #66bb6a)" },
  { key: "bmi_overweight", color: "var(--orange-color, #ffa726)" },
  { key: "bmi_obesity", color: "var(--red-color, #ef5350)" }
];

/* Geometry of the drawing (viewBox 0 0 300 200): the silhouette fits a 108 x 184
   box standing on y = 190 and centred on x = 150; callouts on both sides. */
const BFC_GEO = { cx: 150, bottom: 190, maxW: 108, maxH: 184, fillX: 92, fillW: 120, boxW: 88, boxH: 36, gap: 4 };

/* Default silhouette, traced by scripts/figure.cjs from assets/figure.png with
   bfcTraceImage (the same code that traces a custom image in the browser).
   Do not edit by hand: run "npm run figure". */
/* BFC_FIGURE_START */
const BFC_FIGURE = {
  path: "M373.5 45.5Q377.5 43.5 382 43.5Q386.5 43.5 389.5 45Q392.5 46.5 394 48Q395.5 49.5 397 53.5Q398.5 57.5 398 62Q397.5 66.5 395 72.5Q392.5 78.5 382.5 109Q372.5 139.5 355 165.5Q337.5 191.5 334 185Q330.5 178.5 326 174Q321.5 169.5 316 166.5Q310.5 163.5 325.5 143.5Q340.5 123.5 353.5 87.5Q366.5 51.5 368 49.5Q369.5 47.5 373.5 45.5ZM254 79Q260.5 77.5 267 78Q273.5 78.5 281 82Q288.5 85.5 294 91.5Q299.5 97.5 301 100.5Q302.5 103.5 304 109Q305.5 114.5 305 122.5Q304.5 130.5 302 136.5Q299.5 142.5 294.5 148Q289.5 153.5 284 156.5Q278.5 159.5 275 160.5Q271.5 161.5 263.5 161.5Q255.5 161.5 252 160.5Q248.5 159.5 243 156.5Q237.5 153.5 232.5 148Q227.5 142.5 225.5 138.5Q223.5 134.5 222.5 130.5Q221.5 126.5 222 117.5Q222.5 108.5 223.5 105.5Q224.5 102.5 227.5 97.5Q230.5 92.5 235 88.5Q239.5 84.5 243.5 82.5Q247.5 80.5 254 79ZM116.5 96Q119.5 94.5 124.5 94.5Q129.5 94.5 133.5 97Q137.5 99.5 164 125Q190.5 150.5 214.5 163Q238.5 175.5 242 176.5Q245.5 177.5 249 177.5Q252.5 177.5 265.5 174.5Q278.5 171.5 282.5 171.5Q286.5 171.5 287 171Q287.5 170.5 294 171Q300.5 171.5 308 175Q315.5 178.5 319 182Q322.5 185.5 325 190Q327.5 194.5 331.5 207Q335.5 219.5 338.5 235Q341.5 250.5 342 269Q342.5 287.5 342 288Q341.5 288.5 341 295.5Q340.5 302.5 338 311Q335.5 319.5 333 324.5Q330.5 329.5 327.5 333.5Q324.5 337.5 319.5 341.5Q314.5 345.5 309.5 347.5Q304.5 349.5 302 349.5Q299.5 349.5 298.5 351Q297.5 352.5 296.5 359.5Q295.5 366.5 294.5 369Q293.5 371.5 292.5 378.5Q291.5 385.5 287.5 402Q283.5 418.5 280.5 435Q277.5 451.5 276 455Q274.5 458.5 271 462Q267.5 465.5 265.5 466.5Q263.5 467.5 256.5 468Q249.5 468.5 245 466.5Q240.5 464.5 200 432Q159.5 399.5 156.5 396.5Q153.5 393.5 152.5 391.5Q151.5 389.5 151 384.5Q150.5 379.5 152.5 375Q154.5 370.5 156 369Q157.5 367.5 160.5 366Q163.5 364.5 169.5 364.5Q175.5 364.5 182.5 369Q189.5 373.5 213 391Q236.5 408.5 238 408Q239.5 407.5 240 400.5Q240.5 393.5 241 393Q241.5 392.5 242 385.5Q242.5 378.5 243 378Q243.5 377.5 245.5 359.5Q247.5 341.5 248.5 337.5Q249.5 333.5 249.5 330Q249.5 326.5 250.5 322.5Q251.5 318.5 251.5 315Q251.5 311.5 252 311Q252.5 310.5 252.5 307Q252.5 303.5 253 303Q253.5 302.5 254 291.5Q254.5 280.5 252 267.5Q249.5 254.5 241.5 236Q233.5 217.5 231 215.5Q228.5 213.5 198 195.5Q167.5 177.5 139 149.5Q110.5 121.5 109 118Q107.5 114.5 107.5 111Q107.5 107.5 109 104Q110.5 100.5 112 99Q113.5 97.5 116.5 96ZM344.5 325.5Q344.5 324.5 346 330Q347.5 335.5 347.5 338Q347.5 340.5 348.5 343.5Q349.5 346.5 350 352Q350.5 357.5 353 369.5Q355.5 381.5 355.5 384.5Q355.5 387.5 356 388Q356.5 388.5 358 401.5Q359.5 414.5 360 415Q360.5 415.5 360.5 419Q360.5 422.5 361 423Q361.5 423.5 361.5 427.5Q361.5 431.5 359.5 436.5Q357.5 441.5 353.5 445Q349.5 448.5 347 449.5Q344.5 450.5 338.5 450.5Q332.5 450.5 328 448.5Q323.5 446.5 322 445Q320.5 443.5 307.5 435.5Q294.5 427.5 294 426.5Q293.5 425.5 294.5 423Q295.5 420.5 299 402.5Q302.5 384.5 305 386Q307.5 387.5 308.5 387Q309.5 386.5 307.5 378.5Q305.5 370.5 306.5 365Q307.5 359.5 310 359Q312.5 358.5 316.5 356.5Q320.5 354.5 325 351Q329.5 347.5 334.5 341.5Q339.5 335.5 342 331Q344.5 326.5 344.5 325.5ZM211.5 340Q214.5 338.5 220.5 338.5Q226.5 338.5 231.5 341.5Q236.5 344.5 233.5 365Q230.5 385.5 219.5 378.5Q208.5 371.5 206 368.5Q203.5 365.5 202.5 362Q201.5 358.5 202.5 353Q203.5 347.5 206 344.5Q208.5 341.5 211.5 340Z",
  box: [107.5,43.5,291,425],
  rule: "evenodd"
};
/* BFC_FIGURE_END */

const BFC_I18N = {
  en: {
    card_name: "Body Figure Card",
    card_description: "Body composition inside a silhouette: weight, muscle, fat and bone, weight change, water, metabolic age and BMI.",
    default_title: "Body composition",
    muscle: "Muscle",
    fat: "Fat",
    bone: "Bone",
    other: "Other",
    last_measurement: "last measurement {when}",
    now: "just now",
    rel_min: "{n} min ago",
    rel_hour: "{n} h ago",
    rel_day: "{n} d ago",
    change_period: "{n} d",
    change_title: "Change over the last {n} days",
    water: "Water",
    metabolic_age: "Metabolic age",
    years: "{n} years",
    bmi: "BMI",
    bmi_underweight: "Underweight",
    bmi_normal: "Normal weight",
    bmi_overweight: "Overweight",
    bmi_obesity: "Obesity",
    figure_label: "Body composition: {parts}",
    no_sensors: "No weight sensor found",
    no_sensors_hint: "Pick the weight sensor of your scale in the card editor.",
    ed_title: "Title",
    ed_icon: "Icon",
    ed_weight_entity: "Weight sensor (optional, found automatically)",
    ed_decimals: "Decimals",
    ed_change_days: "Days of the weight change",
    ed_show_change: "Show the weight change",
    ed_show_details: "Show water and metabolic age",
    ed_show_bmi: "Show BMI",
    ed_figure: "Silhouette",
    ed_figure_image: "Image to trace (URL of a PNG with transparency, or of a dark figure on a light background)",
    ed_figure_icon: "Or an MDI icon (used when there is no image)",
    ed_parts: "Body composition",
    ed_muscle_entity: "Muscle sensor (kg or %)",
    ed_muscle_name: "Muscle: name",
    ed_muscle_color: "Muscle: colour",
    ed_fat_entity: "Fat sensor (% or kg)",
    ed_fat_name: "Fat: name",
    ed_fat_color: "Fat: colour",
    ed_bone_entity: "Bone sensor (kg or %)",
    ed_bone_name: "Bone: name",
    ed_bone_color: "Bone: colour",
    ed_other_name: "Rest of the weight: name",
    ed_other_color: "Rest of the weight: colour",
    ed_sensors: "Other sensors",
    ed_change_entity: "Weight change sensor (optional; empty = from the long-term statistics)",
    ed_bmi_entity: "BMI sensor",
    ed_water_entity: "Water sensor (% or kg)",
    ed_metabolic_age_entity: "Metabolic age sensor",
    ed_last_entity: "Time of the last measurement (timestamp sensor)"
  },
  it: {
    card_name: "Body Figure Card",
    card_description: "Composizione corporea dentro una sagoma: peso, muscoli, grasso e ossa, variazione del peso, acqua, et\u00e0 metabolica e BMI.",
    default_title: "Composizione corporea",
    muscle: "Muscoli",
    fat: "Grasso",
    bone: "Ossa",
    other: "Altro",
    last_measurement: "ultima rilevazione {when}",
    now: "adesso",
    rel_min: "{n} min fa",
    rel_hour: "{n} h fa",
    rel_day: "{n} g fa",
    change_period: "{n} gg",
    change_title: "Variazione negli ultimi {n} giorni",
    water: "Acqua",
    metabolic_age: "Et\u00e0 metabolica",
    years: "{n} anni",
    bmi: "BMI",
    bmi_underweight: "Sottopeso",
    bmi_normal: "Normopeso",
    bmi_overweight: "Sovrappeso",
    bmi_obesity: "Obesit\u00e0",
    figure_label: "Composizione corporea: {parts}",
    no_sensors: "Nessun sensore di peso trovato",
    no_sensors_hint: "Scegli il sensore del peso della bilancia nell'editor della card.",
    ed_title: "Titolo",
    ed_icon: "Icona",
    ed_weight_entity: "Sensore del peso (opzionale, trovato automaticamente)",
    ed_decimals: "Decimali",
    ed_change_days: "Giorni della variazione del peso",
    ed_show_change: "Mostra la variazione del peso",
    ed_show_details: "Mostra acqua ed et\u00e0 metabolica",
    ed_show_bmi: "Mostra il BMI",
    ed_figure: "Sagoma",
    ed_figure_image: "Immagine da ricalcare (URL di un PNG con trasparenza, o di una figura scura su fondo chiaro)",
    ed_figure_icon: "Oppure un'icona MDI (usata se manca l'immagine)",
    ed_parts: "Composizione corporea",
    ed_muscle_entity: "Sensore dei muscoli (kg o %)",
    ed_muscle_name: "Muscoli: nome",
    ed_muscle_color: "Muscoli: colore",
    ed_fat_entity: "Sensore del grasso (% o kg)",
    ed_fat_name: "Grasso: nome",
    ed_fat_color: "Grasso: colore",
    ed_bone_entity: "Sensore delle ossa (kg o %)",
    ed_bone_name: "Ossa: nome",
    ed_bone_color: "Ossa: colore",
    ed_other_name: "Resto del peso: nome",
    ed_other_color: "Resto del peso: colore",
    ed_sensors: "Altri sensori",
    ed_change_entity: "Sensore della variazione del peso (opzionale; vuoto = dalle statistiche a lungo termine)",
    ed_bmi_entity: "Sensore del BMI",
    ed_water_entity: "Sensore dell'acqua (% o kg)",
    ed_metabolic_age_entity: "Sensore dell'et\u00e0 metabolica",
    ed_last_entity: "Ora dell'ultima rilevazione (sensore timestamp)"
  }
};

/* ------------------------------------------------------------------ */
/* Language and formatting                                             */
/* ------------------------------------------------------------------ */

/* Language of the card: the Home Assistant profile, else the browser; English
   when the language is not available. */
function bfcLang(hass) {
  const l = (hass && ((hass.locale && hass.locale.language) || hass.language)) ||
    (typeof navigator !== "undefined" ? navigator.language : "en");
  const code = String(l || "en").toLowerCase().split(/[-_]/)[0];
  return BFC_I18N[code] ? code : "en";
}

/* Locale for numbers, following the number format of the profile like the
   Home Assistant frontend. undefined means the format of the browser. */
function bfcLocale(hass) {
  const lang = String((hass && ((hass.locale && hass.locale.language) || hass.language)) || "en").replace("_", "-");
  const fmt = hass && hass.locale && hass.locale.number_format;
  if (fmt === "comma_decimal") return "en-US";
  if (fmt === "decimal_comma") return "de";
  if (fmt === "space_comma") return "fr";
  if (fmt === "system") return undefined;
  return lang;
}

/* Language and number format: the card is rebuilt when they change. */
function bfcLocaleKey(hass) {
  return bfcLang(hass) + "|" + String(bfcLocale(hass)) + "|" + String(hass && hass.locale && hass.locale.number_format);
}

function bfcT(lang, key, vars) {
  const table = BFC_I18N[lang] || BFC_I18N.en;
  let s = table[key] != null ? table[key] : (BFC_I18N.en[key] != null ? BFC_I18N.en[key] : key);
  if (vars) for (const k of Object.keys(vars)) s = s.split("{" + k + "}").join(String(vars[k]));
  return s;
}

function bfcEsc(v) {
  return String(v == null ? "" : v).replace(/[<>&"']/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c]);
}

function bfcNumber(value) {
  if (value === null || value === undefined || value === "" || value === "unknown" || value === "unavailable") return null;
  const n = Number(value);
  return isFinite(n) ? n : null;
}

function bfcState(hass, id) {
  return id && hass && hass.states ? hass.states[id] || null : null;
}

function bfcNum(hass, id) {
  const st = bfcState(hass, id);
  return st ? bfcNumber(st.state) : null;
}

function bfcUnit(hass, id) {
  const st = bfcState(hass, id);
  return st && st.attributes && st.attributes.unit_of_measurement ? String(st.attributes.unit_of_measurement) : "";
}

function bfcFormat(hass, value, decimals) {
  if (value === null || value === undefined || !isFinite(value)) return "--";
  const opts = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
  if (hass && hass.locale && hass.locale.number_format === "none") opts.useGrouping = false;
  try {
    return new Intl.NumberFormat(bfcLocale(hass), opts).format(value);
  } catch (e) {
    return Number(value).toFixed(decimals);
  }
}

/* A signed number: "+0.9", "-1.2" (true minus sign), "0.0". */
function bfcSigned(hass, value, decimals) {
  const r = Number(value.toFixed(decimals));
  const s = bfcFormat(hass, Math.abs(r), decimals);
  if (r > 0) return "+" + s;
  if (r < 0) return BFC_MINUS + s;
  return s;
}

/* "just now", "N min ago", "N h ago", "N d ago", as in the original inline card. */
function bfcRelative(lang, ms, now) {
  const s = Math.max(0, ((now || Date.now()) - ms) / 1000);
  if (s < 90) return bfcT(lang, "now");
  if (s < 3600) return bfcT(lang, "rel_min", { n: Math.round(s / 60) });
  if (s < 86400) return bfcT(lang, "rel_hour", { n: Math.round(s / 3600) });
  return bfcT(lang, "rel_day", { n: Math.round(s / 86400) });
}

/* ------------------------------------------------------------------ */
/* Units                                                               */
/* ------------------------------------------------------------------ */

function bfcMassFactor(unit) {
  const u = String(unit || "").trim().toLowerCase();
  return BFC_MASS[u] || null;
}

/* Unit in which the card shows the weight: the one of the sensor, but kg for
   grams (some phone apps report the body weight in g). */
function bfcWeightUnit(unit) {
  const u = String(unit || "").trim();
  if (!u) return "kg";
  return u.toLowerCase() === "g" || u.toLowerCase() === "mg" ? "kg" : u;
}

/* A mass from one unit to another; unchanged when a unit is unknown. */
function bfcConvert(value, from, to) {
  const a = bfcMassFactor(from), b = bfcMassFactor(to);
  return a && b ? value * a / b : value;
}

/* A part of the body in the unit of the weight: a percentage of the weight, a
   mass in any unit, or a number without unit (taken in the unit of the weight). */
function bfcPartMass(raw, unit, total, totalUnit) {
  if (raw === null || total === null || !(total > 0)) return null;
  const u = String(unit || "").trim();
  const v = u === "%" ? total * raw / 100 : bfcConvert(raw, u, totalUnit);
  return Math.max(0, v);
}

/* Body water in % of the weight, from a percentage, a mass or a volume in litres
   (1 L of water weighs 1 kg). */
function bfcWaterPercent(raw, unit, total, totalUnit) {
  if (raw === null) return null;
  const u = String(unit || "").trim();
  if (u === "%" || u === "") return raw;
  if (!(total > 0)) return null;
  const kg = u.toLowerCase() === "l" ? raw : bfcMassFactor(u) ? bfcConvert(raw, u, "kg") : null;
  if (kg === null) return raw;
  const totalKg = bfcConvert(total, totalUnit, "kg");
  return totalKg > 0 ? kg / totalKg * 100 : null;
}

/* Index of the WHO category of a BMI value. */
function bfcBmiZone(value) {
  let n = 0;
  for (const b of BFC_BMI_BOUNDS) if (value >= b) n++;
  return n;
}

/* ------------------------------------------------------------------ */
/* Discovery                                                           */
/* ------------------------------------------------------------------ */

function bfcText(hass, id) {
  const st = hass.states[id];
  const reg = (hass.entities && hass.entities[id]) || {};
  const raw = [id, st && st.attributes && st.attributes.friendly_name, reg.translation_key, reg.name]
    .filter(Boolean).join(" ").toLowerCase();
  return raw + " " + raw.replace(/[_.]/g, " ");
}

function bfcMatches(text, kind) {
  const k = BFC_KINDS[kind];
  return k.words.some((w) => text.indexOf(w) >= 0) && !k.not.some((w) => text.indexOf(w) >= 0);
}

/* Is a sensor of this kind possible with this unit and device class? */
function bfcUnitFits(kind, unit, deviceClass) {
  const u = String(unit || "").trim();
  const mass = !!bfcMassFactor(u);
  if (kind === "last") return deviceClass === "timestamp";
  if (deviceClass === "timestamp") return false;
  if (kind === "weight") return mass;
  if (kind === "muscle" || kind === "fat" || kind === "bone") return mass || u === "%";
  if (kind === "water") return mass || u === "%" || u.toLowerCase() === "l";
  return true;
}

function bfcSensors(hass) {
  const out = [];
  if (!hass || !hass.states) return out;
  for (const id of Object.keys(hass.states).sort()) {
    if (id.indexOf("sensor.") !== 0) continue;
    const reg = (hass.entities && hass.entities[id]) || {};
    if (reg.hidden || reg.entity_category === "config") continue;
    const attrs = hass.states[id].attributes || {};
    out.push({
      id, text: bfcText(hass, id), device: reg.device_id || null, platform: reg.platform || "",
      key: reg.translation_key || "", unit: attrs.unit_of_measurement || "", dc: attrs.device_class || ""
    });
  }
  return out;
}

/* Score of a sensor for a kind, or -1 when it does not fit. */
function bfcScore(kind, s) {
  if (!bfcUnitFits(kind, s.unit, s.dc)) return -1;
  const byKey = BFC_KINDS[kind].keys.indexOf(s.key) >= 0;
  if (!byKey && !bfcMatches(s.text, kind)) return -1;
  let score = byKey ? 4 : 2;
  if (kind === "fat" && s.unit === "%") score += 1;
  if (kind === "water" && s.unit === "%") score += 1;
  if (kind === "muscle" && /skelet|schelet|squelet/.test(s.text)) score -= 1;
  return score;
}

/* The sensors of a person on the scale: the weight sensor (configured, or the
   one whose device has the most body composition sensors; Bodymiscale first),
   then muscle, fat, bone, water, BMI, metabolic age and the time of the last
   measurement on the same device. */
function bfcDiscover(hass, weightId) {
  const out = { weight: null };
  for (const k of BFC_COMPANIONS) out[k] = null;
  const sensors = bfcSensors(hass);
  if (!sensors.length) return out;
  const companions = (device, weight) => {
    const found = {};
    if (!device) return found;
    const used = { [weight]: 1 };
    const mine = sensors.filter((s) => s.device === device);
    /* most specific kinds first; every sensor serves one kind */
    for (const kind of ["last", "metabolic_age", "bmi", "water", "bone", "fat", "muscle"]) {
      let best = null, bestScore = 0;
      for (const s of mine) {
        if (used[s.id]) continue;
        const sc = bfcScore(kind, s);
        if (sc > bestScore) { best = s; bestScore = sc; }
      }
      if (best) { found[kind] = best.id; used[best.id] = 1; }
    }
    return found;
  };
  let weight = null;
  if (weightId) {
    weight = sensors.find((s) => s.id === weightId) || { id: weightId, device: null };
  } else {
    let bestScore = -Infinity;
    for (const s of sensors) {
      const base = bfcScore("weight", s);
      if (base < 0 && s.dc !== "weight") continue;
      if (base < 0 && (!bfcMassFactor(s.unit) || BFC_KINDS.weight.not.some((w) => s.text.indexOf(w) >= 0))) continue;
      const found = companions(s.device, s.id);
      let score = Math.max(base, 0) + 2 * Object.keys(found).length;
      if (s.platform === "bodymiscale") score += 4;
      if (!s.device) score -= 2;
      if (score > bestScore) { bestScore = score; weight = s; }
    }
  }
  if (!weight) return out;
  out.weight = weight.id;
  Object.assign(out, companions(weight.device, weight.id));
  return out;
}

/* Options of earlier versions renamed, dropped options removed. */
function bfcRename(config) {
  const out = Object.assign({}, config || {});
  for (const k of Object.keys(BFC_LEGACY)) {
    if (k in out) {
      if (out[BFC_LEGACY[k]] === undefined || out[BFC_LEGACY[k]] === "") out[BFC_LEGACY[k]] = out[k];
      delete out[k];
    }
  }
  for (const k of BFC_DROPPED) delete out[k];
  return out;
}

/* The effective configuration: legacy options renamed, defaults applied,
   missing sensors discovered. */
function bfcResolve(config, hass) {
  const c = Object.assign({}, BFC_DEFAULTS, bfcRename(config));
  const found = bfcDiscover(hass, c.weight_entity);
  if (!c.weight_entity) c.weight_entity = found.weight;
  for (const k of BFC_COMPANIONS) {
    const key = k + "_entity";
    if (!c[key]) c[key] = found[k] || null;
  }
  const dec = Math.round(Number(c.decimals));
  c.decimals = isFinite(dec) ? Math.min(3, Math.max(0, dec)) : BFC_DEFAULTS.decimals;
  const days = Math.round(Number(c.change_days));
  c.change_days = isFinite(days) && days >= 1 ? Math.min(365, days) : BFC_DEFAULTS.change_days;
  for (const k of ["show_change", "show_details", "show_bmi"]) c[k] = c[k] !== false;
  return c;
}

/* ------------------------------------------------------------------ */
/* Weight change from the long-term statistics                         */
/* ------------------------------------------------------------------ */

function bfcMs(t) {
  if (typeof t === "number") return t < 1e11 ? t * 1000 : t;
  const ms = Date.parse(t);
  return isNaN(ms) ? null : ms;
}

/* The value of the weight at a past moment: the mean of the last hourly
   statistic that starts at or before it. */
function bfcPastValue(rows, target) {
  let best = null, bestStart = -Infinity;
  for (const r of rows || []) {
    const start = bfcMs(r.start);
    if (start === null || start > target || start < bestStart) continue;
    const v = bfcNumber(r.mean != null ? r.mean : r.state);
    if (v === null) continue;
    best = v;
    bestStart = start;
  }
  return best;
}

/* The WebSocket message for the hourly statistics around the moment "days" ago. */
function bfcChangeRequest(weightId, unit, days, now) {
  const target = now - days * BFC_DAY;
  const msg = {
    type: "recorder/statistics_during_period",
    start_time: new Date(target - 3 * BFC_DAY).toISOString(),
    end_time: new Date(target + BFC_HOUR).toISOString(),
    statistic_ids: [weightId],
    period: "hour",
    types: ["mean", "state"]
  };
  const u = String(unit || "").trim().toLowerCase();
  if (bfcMassFactor(u)) msg.units = { mass: u === "lbs" ? "lb" : u };
  return { msg, target };
}

/* ------------------------------------------------------------------ */
/* Model                                                               */
/* ------------------------------------------------------------------ */

/* Everything the card shows, from the states and the resolved configuration.
   "change" is the past weight from the statistics (null when unknown). */
function bfcModel(hass, c, pastWeight, now) {
  const lang = bfcLang(hass);
  const rawUnit = bfcUnit(hass, c.weight_entity);
  const unit = bfcWeightUnit(rawUnit);
  const rawTotal = bfcNum(hass, c.weight_entity);
  const total = rawTotal === null ? null : bfcConvert(rawTotal, rawUnit, unit);
  const m = { lang, unit, decimals: c.decimals, total, parts: [], delta: null, water: null, age: null, bmi: null, lastMs: null };
  let used = 0;
  for (const p of BFC_PARTS) {
    const id = c[p.key + "_entity"];
    if (!id) continue;
    const mass = bfcPartMass(bfcNum(hass, id), bfcUnit(hass, id), total, unit);
    if (mass !== null) used += mass;
    m.parts.push({ key: p.key, entity: id, name: c[p.key + "_name"] || bfcT(lang, p.key), color: c[p.key + "_color"] || p.color, mass });
  }
  if (total !== null && total > 0 && m.parts.some((p) => p.mass !== null)) {
    const rest = Math.max(0, total - used);
    if (rest / total >= 0.005) {
      m.parts.push({ key: "other", entity: c.weight_entity, name: c.other_name || bfcT(lang, "other"), color: c.other_color || BFC_OTHER_COLOR, mass: rest });
    }
  }
  /* fractions of the weight; when the parts exceed it, of their sum */
  const sum = m.parts.reduce((a, p) => a + (p.mass || 0), 0);
  const base = total !== null && total > 0 ? Math.max(total, sum) : 0;
  for (const p of m.parts) p.frac = base > 0 && p.mass !== null ? p.mass / base : 0;
  if (c.show_change) {
    if (c.change_entity) {
      const d = bfcNum(hass, c.change_entity);
      m.delta = d === null ? null : bfcConvert(d, bfcUnit(hass, c.change_entity) || unit, unit);
    }
    else if (total !== null && pastWeight !== null && pastWeight !== undefined) m.delta = total - pastWeight;
  }
  if (c.show_details) {
    if (c.water_entity) m.water = { entity: c.water_entity, value: bfcWaterPercent(bfcNum(hass, c.water_entity), bfcUnit(hass, c.water_entity), total, unit) };
    if (c.metabolic_age_entity) m.age = { entity: c.metabolic_age_entity, value: bfcNum(hass, c.metabolic_age_entity) };
  }
  if (c.show_bmi && c.bmi_entity) {
    const v = bfcNum(hass, c.bmi_entity);
    m.bmi = { entity: c.bmi_entity, value: v, zone: v === null ? null : bfcBmiZone(v) };
  }
  const last = bfcState(hass, c.last_entity);
  if (last && last.state && last.state !== "unknown" && last.state !== "unavailable") {
    const ms = Date.parse(last.state);
    if (!isNaN(ms) && ms <= (now || Date.now()) + BFC_MINUTE) m.lastMs = ms;
  }
  return m;
}

/* ------------------------------------------------------------------ */
/* Drawing                                                             */
/* ------------------------------------------------------------------ */

/* Scale and position of a silhouette with bounding box [x, y, w, h]. */
function bfcFit(box) {
  const g = BFC_GEO;
  const bw = Math.max(box[2], 1e-6), bh = Math.max(box[3], 1e-6);
  const s = Math.min(g.maxW / bw, g.maxH / bh);
  return { s, tx: g.cx - s * (box[0] + bw / 2), ty: g.bottom - s * (box[1] + bh), top: g.bottom - s * bh, bottom: g.bottom };
}

/* Vertical positions of the callouts: "items" have a side (right) and a wanted
   centre (y); boxes on the same side do not overlap and stay in the drawing. */
function bfcLayout(items) {
  const g = BFC_GEO, min = 2, max = 198 - g.boxH, step = g.boxH + g.gap;
  for (const right of [true, false]) {
    const side = items.filter((it) => it.right === right).sort((a, b) => a.y - b.y);
    for (const it of side) it.top = Math.max(min, Math.min(max, it.y - g.boxH / 2));
    for (let i = 1; i < side.length; i++) side[i].top = Math.max(side[i].top, side[i - 1].top + step);
    for (let i = side.length - 1; i >= 0; i--) {
      const limit = i === side.length - 1 ? max : side[i + 1].top - step;
      side[i].top = Math.max(min, Math.min(side[i].top, limit));
    }
  }
  return items;
}

/* The SVG of the figure: the silhouette as clip path, the bands of the parts
   from the bottom up, one callout per band, alternately on the right and on the
   left. "span(y)" gives the leftmost and rightmost x of the silhouette at height
   y: the dot sits on the silhouette, and a callout moves to the other side when
   the body is only there (a raised hand). Without it the dot is at 150 +/- 10. */
function bfcFigureSvg(hass, m, fig, fit, span) {
  const g = BFC_GEO;
  const transform = "translate(" + fit.tx.toFixed(2) + " " + fit.ty.toFixed(2) + ") scale(" + fit.s.toFixed(5) + ")";
  const height = fit.bottom - fit.top;
  let fills = "", yBot = fit.bottom;
  const items = [];
  for (const p of m.parts) {
    if (!(p.frac > 0)) continue;
    const hh = height * Math.min(1, p.frac);
    const yTop = yBot - hh;
    fills += '<rect x="' + g.fillX + '" y="' + yTop.toFixed(1) + '" width="' + g.fillW + '" height="' + (hh + 0.6).toFixed(1) +
      '" fill="' + bfcEsc(p.color) + '"/>';
    const y = Math.max(16, Math.min(184, (yTop + yBot) / 2));
    const sp = span ? span(y) : null;
    let right = items.length % 2 === 0;
    if (sp && right && sp[1] < g.cx - 12) right = false;
    else if (sp && !right && sp[0] > g.cx + 12) right = true;
    items.push({ part: p, y, right, span: sp });
    yBot = yTop;
  }
  bfcLayout(items);
  let callouts = "";
  for (const it of items) {
    const p = it.part, right = it.right;
    const bx = right ? 300 - 4 - g.boxW : 4, by = it.top;
    const sp = it.span, inset = sp ? Math.min(5, (sp[1] - sp[0]) / 2) : 0;
    const dotX = sp ? (right ? sp[1] - inset : sp[0] + inset) : g.cx + (right ? 10 : -10);
    const lineEnd = right ? bx : bx + g.boxW;
    const col = bfcEsc(p.color);
    callouts += '<g class="callout" data-entity="' + bfcEsc(p.entity) + '">' +
      '<circle cx="' + dotX.toFixed(1) + '" cy="' + it.y.toFixed(1) + '" r="3.2" fill="' + col + '"/>' +
      '<line x1="' + dotX.toFixed(1) + '" y1="' + it.y.toFixed(1) + '" x2="' + lineEnd + '" y2="' + (by + g.boxH / 2).toFixed(1) +
      '" stroke="' + col + '" stroke-width="1.6"/>' +
      '<rect x="' + bx + '" y="' + by.toFixed(1) + '" width="' + g.boxW + '" height="' + g.boxH +
      '" rx="9" class="cbox" stroke="' + col + '" stroke-width="1.6"/>' +
      '<text x="' + (bx + g.boxW / 2) + '" y="' + (by + 14).toFixed(1) + '" text-anchor="middle" class="bname">' + bfcEsc(p.name) + "</text>" +
      '<text x="' + (bx + g.boxW / 2) + '" y="' + (by + 28.5).toFixed(1) + '" text-anchor="middle" class="bval">' +
      bfcEsc(bfcFormat(hass, p.mass, m.decimals) + " " + m.unit + " " + BFC_DOT + " ") +
      '<tspan class="bpct">' + bfcEsc(bfcFormat(hass, Math.round(p.frac * 100), 0) + "%") + "</tspan></text></g>";
  }
  return '<defs><clipPath id="bfc-clip"><path d="' + fig.path + '" clip-rule="' + (fig.rule || "nonzero") + '" transform="' + transform + '"/></clipPath></defs>' +
    '<g clip-path="url(#bfc-clip)"><rect x="' + g.fillX + '" y="0" width="' + g.fillW + '" height="200" class="empty-fill"/>' + fills + "</g>" + callouts;
}

/* Text alternative of the figure for screen readers. */
function bfcFigureLabel(hass, m) {
  const parts = m.parts.filter((p) => p.mass !== null)
    .map((p) => p.name + " " + bfcFormat(hass, p.mass, m.decimals) + " " + m.unit + " (" + Math.round(p.frac * 100) + "%)");
  return bfcT(m.lang, "figure_label", { parts: parts.join(", ") || "--" });
}

/* ------------------------------------------------------------------ */
/* Tracer: a silhouette from any image                                 */
/* ------------------------------------------------------------------ */

const BFC_TRACE_SIZE = 512;
const BFC_TRACE_DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const BFC_TRACE_CACHE = {};

/* Pixels of the boundary of the region containing (x0, y0), its topmost-leftmost
   pixel, in order: Moore-neighbour tracing with Jacob's stopping criterion. */
function bfcTraceContour(inside, x0, y0) {
  const pts = [x0, y0];
  let cx = x0, cy = y0, back = 4, first = -1;
  for (let guard = 0; guard < 400000; guard++) {
    let found = -1;
    for (let t = 1; t <= 8; t++) {
      const d = (back + t) % 8;
      if (inside(cx + BFC_TRACE_DIRS[d][0], cy + BFC_TRACE_DIRS[d][1])) { found = d; break; }
    }
    if (found < 0) break;
    if (cx === x0 && cy === y0) {
      if (first < 0) first = found;
      else if (found === first) break;
    }
    cx += BFC_TRACE_DIRS[found][0];
    cy += BFC_TRACE_DIRS[found][1];
    back = (found + 4) % 8;
    if (!(cx === x0 && cy === y0)) pts.push(cx, cy);
  }
  return pts;
}

/* Ramer-Douglas-Peucker on a closed polygon of [x, y] points. */
function bfcSimplify(points, eps) {
  const n = points.length;
  if (n < 4) return points.slice();
  let far = 0, best = -1;
  for (let i = 1; i < n; i++) {
    const dx = points[i][0] - points[0][0], dy = points[i][1] - points[0][1];
    const d = dx * dx + dy * dy;
    if (d > best) { best = d; far = i; }
  }
  const keep = new Uint8Array(n);
  keep[0] = keep[far] = 1;
  const stack = [[0, far], [far, n]];
  while (stack.length) {
    const seg = stack.pop();
    const a = points[seg[0]], b = points[seg[1] % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    let idx = -1, dmax = eps;
    for (let i = seg[0] + 1; i < seg[1]; i++) {
      const p = points[i];
      const d = len > 0 ? Math.abs(dy * (p[0] - a[0]) - dx * (p[1] - a[1])) / len : Math.hypot(p[0] - a[0], p[1] - a[1]);
      if (d > dmax) { dmax = d; idx = i; }
    }
    if (idx > 0) {
      keep[idx] = 1;
      stack.push([seg[0], idx], [idx, seg[1]]);
    }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(points[i]);
  return out;
}

function bfcCoord(v) {
  return String(Math.round(v * 10) / 10);
}

/* Smooth closed path through the midpoints of the sides of a polygon, with the
   vertices as control points of quadratic curves (no pixel staircase). */
function bfcSmoothPath(q) {
  const m = q.length;
  const mid = (a, b) => bfcCoord((a[0] + b[0]) / 2) + " " + bfcCoord((a[1] + b[1]) / 2);
  let d = "M" + mid(q[m - 1], q[0]);
  for (let i = 0; i < m; i++) {
    const a = q[i], b = q[(i + 1) % m];
    d += "Q" + bfcCoord(a[0]) + " " + bfcCoord(a[1]) + " " + mid(a, b);
  }
  return d + "Z";
}

/* Outlines of the solid parts of a w x h grid (1 = solid): an SVG path for the
   even-odd rule (outer outlines and holes) and its bounding box [x, y, w, h], or
   null when the grid is (nearly) empty. Specks smaller than 1/1500 of the image
   are dropped. */
function bfcTraceGrid(grid, w, h, eps) {
  eps = eps === undefined ? 0.8 : eps;
  let solid = 0;
  for (let i = 0; i < w * h; i++) if (grid[i]) solid++;
  if (solid < 30) return null;
  const minSize = Math.max(12, Math.round((w * h) / 1500));
  const label = new Int32Array(w * h); /* 0 not visited, > 0 solid part, < 0 background */
  const isSolid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && grid[y * w + x] === 1;
  let path = "", minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, next = 0;
  const emit = (inside, x0, y0) => {
    const raw = bfcTraceContour(inside, x0, y0);
    if (raw.length < 16) return;
    const pts = [];
    for (let i = 0; i < raw.length; i += 2) pts.push([raw[i] + 0.5, raw[i + 1] + 0.5]);
    const q = bfcSimplify(pts, eps);
    if (q.length < 3) return;
    for (const p of q) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    path += bfcSmoothPath(q);
  };
  for (let y0 = 0; y0 < h; y0++) {
    for (let x0 = 0; x0 < w; x0++) {
      const id0 = y0 * w + x0;
      if (label[id0]) continue;
      const fg = grid[id0] === 1;
      next += 1;
      const mark = fg ? next : -next;
      /* flood fill: 8-connected solid parts, 4-connected background */
      const stack = [id0];
      label[id0] = mark;
      let size = 0, border = false;
      while (stack.length) {
        const p = stack.pop();
        size++;
        const px = p % w, py = (p / w) | 0;
        if (px === 0 || py === 0 || px === w - 1 || py === h - 1) border = true;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if ((!dx && !dy) || (!fg && dx && dy)) continue;
            const nx = px + dx, ny = py + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const ni = ny * w + nx;
            if (label[ni] || (grid[ni] === 1) !== fg) continue;
            label[ni] = mark;
            stack.push(ni);
          }
        }
      }
      if (size < minSize) continue;
      if (fg) emit(isSolid, x0, y0);
      else if (!border) emit((x, y) => x >= 0 && y >= 0 && x < w && y < h && label[y * w + x] === mark, x0, y0);
    }
  }
  if (!path) return null;
  const r = (v) => Math.round(v * 10) / 10;
  return { path, box: [r(minX), r(minY), r(maxX - minX), r(maxY - minY)], rule: "evenodd" };
}

/* Solid pixels of an RGBA image: by transparency when the image has some, else
   the pixels that differ from the colour of its border (a dark figure on a
   light background, or the other way round). */
function bfcGridFromPixels(data, w, h) {
  const n = w * h, grid = new Uint8Array(n);
  let clear = 0;
  for (let i = 0; i < n; i++) if (data[i * 4 + 3] < 200) clear++;
  if (clear > n * 0.01) {
    for (let i = 0; i < n; i++) grid[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
    return grid;
  }
  const lum = (i) => 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  let sum = 0, count = 0;
  for (let x = 0; x < w; x++) { sum += lum(x) + lum((h - 1) * w + x); count += 2; }
  for (let y = 0; y < h; y++) { sum += lum(y * w) + lum(y * w + w - 1); count += 2; }
  const bg = sum / count;
  for (let i = 0; i < n; i++) grid[i] = Math.abs(lum(i) - bg) > 64 ? 1 : 0;
  return grid;
}

/* The silhouette of an image (PNG, JPG, SVG...): traced at 512 px on the longest
   side. Images of another site need CORS headers. Results are cached by URL. */
async function bfcTraceImage(url) {
  const key = "i:" + url;
  if (BFC_TRACE_CACHE[key]) return BFC_TRACE_CACHE[key];
  const img = new Image();
  img.crossOrigin = "anonymous";
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error("image not loaded"));
    img.src = url;
  });
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return null;
  const k = BFC_TRACE_SIZE / Math.max(iw, ih);
  const w = Math.max(2, Math.round(iw * k)), h = Math.max(2, Math.round(ih * k));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const out = bfcTraceGrid(bfcGridFromPixels(ctx.getImageData(0, 0, w, h).data, w, h), w, h);
  if (out) BFC_TRACE_CACHE[key] = out;
  return out;
}

/* The SVG path of an MDI icon, read from a temporary ha-icon. */
async function bfcIconPath(icon) {
  const key = "m:" + icon;
  if (BFC_TRACE_CACHE[key]) return BFC_TRACE_CACHE[key];
  let el = null, path = null;
  try {
    el = document.createElement("ha-icon");
    el.icon = icon;
    el.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;";
    document.body.appendChild(el);
    for (let i = 0; i < 40 && !path; i++) {
      await new Promise((r) => setTimeout(r, 50));
      const inner = el.shadowRoot ? el.shadowRoot.querySelector("ha-svg-icon") : null;
      path = (inner && inner.path) || el._path || null;
    }
  } catch (e) {
    path = null;
  }
  if (el) el.remove();
  if (path) BFC_TRACE_CACHE[key] = path;
  return path;
}

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

/* The look of the original inline card; .empty, .cbox, focus rings and [hidden]
   are additions. */
const BFC_STYLE = `
ha-card{padding:12px 16px 14px}
.head{display:flex;align-items:center;gap:8px;padding:2px 0 8px}
.hicon{color:var(--primary-color);--mdc-icon-size:20px}
.ht{flex:1;min-width:0}
.htitle{font-size:16px;font-weight:500;color:var(--primary-text-color);line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hsub{font-size:11.5px;color:var(--secondary-text-color);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hright{display:flex;flex-direction:column;align-items:flex-end;gap:1px}
.htot{font-size:18px;font-weight:600;color:var(--primary-text-color);white-space:nowrap;cursor:pointer}
.htot .u{font-size:12px;font-weight:400;color:var(--secondary-text-color);margin-left:2px}
.hdelta{display:flex;align-items:center;gap:2px;font-size:11.5px;font-weight:600;white-space:nowrap;cursor:pointer}
.hdelta ha-icon{--mdc-icon-size:14px}
.fig{cursor:pointer;border-radius:12px}
.fig svg{display:block;width:100%;max-width:340px;height:auto;margin:0 auto}
.bname{font:600 11px var(--ha-font-family-body, Roboto, sans-serif);fill:var(--secondary-text-color)}
.bval{font:400 12.5px var(--ha-font-family-body, Roboto, sans-serif);fill:var(--primary-text-color)}
.bpct{font-weight:700}
.cbox{fill:var(--secondary-background-color, rgba(127,127,127,0.12))}
.empty-fill{fill:color-mix(in srgb, var(--disabled-text-color, #888) 22%, transparent)}
.xrow{display:flex;gap:8px;margin-top:10px}
.xit{flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:color-mix(in srgb, var(--primary-text-color) 6%, transparent);cursor:pointer}
.xit ha-icon{--mdc-icon-size:17px}
.xit.water ha-icon{color:var(--cyan-color, #00bcd4)}
.xit.age ha-icon{color:var(--purple-color, #9c27b0)}
.xlab{font-size:12px;color:var(--secondary-text-color);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xval{font-size:13px;font-weight:600;color:var(--primary-text-color);white-space:nowrap}
.bmi{margin-top:10px;padding-top:10px;border-top:1px solid var(--divider-color);display:flex;align-items:center;gap:10px;cursor:pointer}
.bmilab{font-size:12px;color:var(--secondary-text-color);letter-spacing:.5px;text-transform:uppercase}
.bmival{font-size:17px;font-weight:600;color:var(--primary-text-color);white-space:nowrap}
.bmicat{font-size:12px;font-weight:600;white-space:nowrap}
.bars{display:flex;align-items:flex-end;gap:3px;flex:1;justify-content:flex-end;height:32px}
.bar{width:9px;border-radius:2px}
[data-entity]:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.empty{padding:16px;text-align:center}
.empty .t{font-size:14px;font-weight:600;color:var(--primary-text-color);margin-bottom:4px}
.empty .h{font-size:12px;color:var(--secondary-text-color)}
[hidden]{display:none !important}
`;

class BodyFigureCard extends HTMLElement {
  static getStubConfig() {
    return {};
  }

  static async getConfigElement() {
    return document.createElement(BFC_EDITOR_TAG);
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    this._config = Object.assign({}, config);
    this._layout = null;
    this._sig = null;
    this._changeKey = null;
    this._past = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  connectedCallback() {
    if (!this._timer) this._timer = setInterval(() => this._render(), BFC_MINUTE);
    if (this._hass) this._render();
  }

  disconnectedCallback() {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
  }

  _root() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    return this.shadowRoot;
  }

  _render() {
    const hass = this._hass;
    if (!hass || !this._config) return;
    const c = bfcResolve(this._config, hass);
    const lang = bfcLang(hass);
    this._c = c;
    if (!c.weight_entity) {
      if (this._layout !== "empty|" + lang) {
        this._layout = "empty|" + lang;
        this._root().innerHTML = `<style>${BFC_STYLE}</style><ha-card><div class="empty"><div class="t">${bfcEsc(bfcT(lang, "no_sensors"))}</div><div class="h">${bfcEsc(bfcT(lang, "no_sensors_hint"))}</div></div></ha-card>`;
      }
      return;
    }
    const layout = [bfcLocaleKey(hass), c.title, c.icon, c.weight_entity, c.change_entity, c.water_entity,
      c.metabolic_age_entity, c.bmi_entity, c.show_change, c.show_details, c.show_bmi].join("|");
    if (layout !== this._layout) this._build(c, lang, layout);
    this._loadFigure(c);
    this._fetchChange(c);
    this._update(c);
  }

  _build(c, lang, layout) {
    this._layout = layout;
    this._sig = null;
    this._probe = null;
    this._anchors = {};
    const t = (k, v) => bfcEsc(bfcT(lang, k, v));
    const btn = (entity) => 'data-entity="' + bfcEsc(entity) + '" tabindex="0" role="button"';
    const title = c.title != null && c.title !== "" ? c.title : bfcT(lang, "default_title");
    const water = c.show_details && c.water_entity, age = c.show_details && c.metabolic_age_entity;
    this._root().innerHTML = `<style>${BFC_STYLE}</style><ha-card>` +
      `<div class="head"><ha-icon class="hicon" icon="${bfcEsc(c.icon)}"></ha-icon>` +
      `<div class="ht"><div class="htitle">${bfcEsc(title)}</div><div class="hsub" id="hsub" hidden></div></div>` +
      `<div class="hright"><div class="htot" id="tot" ${btn(c.weight_entity)}>--</div>` +
      `<div class="hdelta" id="delta" ${btn(c.change_entity || c.weight_entity)} title="${t("change_title", { n: c.change_days })}" hidden>` +
      `<ha-icon id="deltaico" icon="mdi:trending-neutral"></ha-icon><span id="deltatxt"></span></div></div></div>` +
      `<div class="fig" id="fig" ${btn(c.weight_entity)}><svg id="svg" viewBox="0 0 300 200" xmlns="${BFC_SVGNS}" role="img"></svg></div>` +
      (water || age ? '<div class="xrow">' +
        (water ? `<div class="xit water" ${btn(c.water_entity)}><ha-icon icon="mdi:water-percent"></ha-icon><span class="xlab">${t("water")}</span><span class="xval" id="xwater">--</span></div>` : "") +
        (age ? `<div class="xit age" ${btn(c.metabolic_age_entity)}><ha-icon icon="mdi:calendar-account"></ha-icon><span class="xlab">${t("metabolic_age")}</span><span class="xval" id="xage">--</span></div>` : "") +
        "</div>" : "") +
      (c.show_bmi && c.bmi_entity ? `<div class="bmi" ${btn(c.bmi_entity)}><span class="bmilab">${t("bmi")}</span>` +
        '<span class="bmival" id="bmival">--</span><span class="bmicat" id="bmicat"></span><div class="bars" id="bars"></div></div>' : "") +
      "</ha-card>";
    const card = this._root().querySelector("ha-card");
    const open = (ev) => {
      const el = ev.composedPath().find((n) => n && n.getAttribute && n.getAttribute("data-entity"));
      if (!el) return;
      this.dispatchEvent(new CustomEvent("hass-more-info", {
        detail: { entityId: el.getAttribute("data-entity") }, bubbles: true, composed: true
      }));
    };
    card.addEventListener("click", open);
    card.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      open(ev);
    });
  }

  /* The silhouette: the configured image, else the MDI icon, else the built-in one. */
  async _loadFigure(c) {
    const key = (c.figure_image || "") + "|" + (c.figure_icon || "");
    if (this._figKey === key) return;
    this._figKey = key;
    this._setFigure(BFC_FIGURE);
    if (!c.figure_image && !c.figure_icon) return;
    let fig = null;
    if (c.figure_image) {
      try {
        fig = await bfcTraceImage(c.figure_image);
      } catch (e) {
        console.warn("BODY-FIGURE-CARD: could not trace " + c.figure_image + " (" + (e && e.message) + ")");
      }
    }
    if (!fig && c.figure_icon) {
      const path = await bfcIconPath(c.figure_icon);
      const box = path ? this._measure(path) : null;
      if (box) fig = { path, box, rule: "nonzero" };
    }
    if (this._figKey !== key || !fig) return;
    this._setFigure(fig);
    this._render();
  }

  _setFigure(fig) {
    this._fig = fig;
    this._fit = bfcFit(fig.box);
    this._anchors = {};
    this._probe = null;
    this._sig = null;
  }

  /* An off-screen path of the silhouette, to measure it and to find points on it. */
  _probePath(path, rule, transform) {
    const root = this._root();
    let svg = root.getElementById ? root.getElementById("probe") : null;
    if (!svg) {
      svg = document.createElementNS(BFC_SVGNS, "svg");
      svg.id = "probe";
      svg.setAttribute("aria-hidden", "true");
      svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden;";
      root.appendChild(svg);
    }
    svg.innerHTML = "";
    const p = document.createElementNS(BFC_SVGNS, "path");
    p.setAttribute("d", path);
    p.setAttribute("fill-rule", rule || "nonzero");
    if (transform) p.setAttribute("transform", transform);
    svg.appendChild(p);
    return p;
  }

  _measure(path) {
    try {
      const b = this._probePath(path).getBBox();
      return b && b.width > 0 && b.height > 0 ? [b.x, b.y, b.width, b.height] : null;
    } catch (e) {
      return null;
    }
  }

  /* Leftmost and rightmost x of the silhouette at height y (or just above or
   below it), or null when unknown. */
  _span(y) {
    const key = Math.round(y);
    if (key in this._anchors) return this._anchors[key];
    let out = null;
    try {
      if (!this._probe) this._probe = this._probePath(this._fig.path, this._fig.rule);
      const f = this._fit, p = this._probe;
      if (typeof p.isPointInFill === "function" && typeof DOMPoint === "function") {
        const inside = (px, py) => p.isPointInFill(new DOMPoint((px - f.tx) / f.s, (py - f.ty) / f.s));
        for (const dy of [0, -3, 3, -6, 6]) {
          let left = null, right = null;
          for (let x = 88; x <= 212 && left === null; x += 2) if (inside(x, y + dy)) left = x;
          for (let x = 212; x >= 88 && right === null; x -= 2) if (inside(x, y + dy)) right = x;
          if (left !== null) { out = [left, right]; break; }
        }
      }
    } catch (e) {
      out = null;
    }
    this._anchors[key] = out;
    return out;
  }

  /* Weight some days ago, from the hourly long-term statistics; once an hour
   and when the weight changes. */
  async _fetchChange(c) {
    const hass = this._hass;
    if (!c.show_change || c.change_entity || !hass || typeof hass.callWS !== "function") return;
    const st = bfcState(hass, c.weight_entity);
    const now = Date.now();
    const key = [c.weight_entity, c.change_days, bfcUnit(hass, c.weight_entity), st ? st.state : "", Math.floor(now / BFC_HOUR)].join("|");
    if (key === this._changeKey) return;
    this._changeKey = key;
    const req = bfcChangeRequest(c.weight_entity, bfcWeightUnit(bfcUnit(hass, c.weight_entity)), c.change_days, now);
    let past = null;
    try {
      const res = await hass.callWS(req.msg);
      past = bfcPastValue(res && res[c.weight_entity], req.target);
    } catch (e) {
      past = null;
    }
    if (this._changeKey !== key) return;
    this._past = past;
    this._sig = null;
    this._update(this._c);
  }

  _update(c) {
    const hass = this._hass, root = this._root();
    if (!hass || !c || !c.weight_entity || !root.getElementById("svg")) return;
    const now = Date.now();
    const m = bfcModel(hass, c, c.change_entity ? null : this._past, now);
    const sig = JSON.stringify([m.total, m.unit, m.parts, m.delta, m.water, m.age, m.bmi,
      m.lastMs ? Math.floor((now - m.lastMs) / BFC_MINUTE) : -1, this._fig && this._fig.box]);
    if (sig === this._sig) return;
    this._sig = sig;
    const lang = m.lang;
    const $ = (id) => root.getElementById(id);
    const sub = $("hsub");
    sub.hidden = !m.lastMs;
    if (m.lastMs) sub.textContent = bfcT(lang, "last_measurement", { when: BFC_DOT + " " + bfcRelative(lang, m.lastMs, now) });
    $("tot").innerHTML = bfcEsc(bfcFormat(hass, m.total, m.decimals)) + '<span class="u">' + bfcEsc(m.unit) + "</span>";
    const delta = $("delta");
    delta.hidden = m.delta === null;
    if (m.delta !== null) {
      let icon = "mdi:trending-neutral", col = "var(--secondary-text-color)";
      if (m.delta > 0.05) { icon = "mdi:trending-up"; col = "var(--red-color, #f44336)"; }
      else if (m.delta < -0.05) { icon = "mdi:trending-down"; col = "var(--green-color, #4caf50)"; }
      $("deltaico").setAttribute("icon", icon);
      $("deltaico").style.color = col;
      $("deltatxt").textContent = bfcSigned(hass, m.delta, 1) + " " + m.unit + " " + BFC_DOT + " " + bfcT(lang, "change_period", { n: c.change_days });
      $("deltatxt").style.color = col;
    }
    const svg = $("svg");
    svg.innerHTML = bfcFigureSvg(hass, m, this._fig, this._fit, (y) => this._span(y));
    svg.setAttribute("aria-label", bfcFigureLabel(hass, m));
    if (m.water && $("xwater")) $("xwater").textContent = m.water.value === null ? "--" : bfcFormat(hass, m.water.value, 1) + "%";
    if (m.age && $("xage")) $("xage").textContent = m.age.value === null ? "--" : bfcT(lang, "years", { n: Math.round(m.age.value) });
    if (m.bmi && $("bmival")) {
      $("bmival").textContent = bfcFormat(hass, m.bmi.value, 1);
      const cat = $("bmicat");
      if (m.bmi.zone === null) cat.textContent = "";
      else {
        cat.textContent = bfcT(lang, BFC_BMI_ZONES[m.bmi.zone].key);
        cat.style.color = BFC_BMI_ZONES[m.bmi.zone].color;
      }
      /* ten bars from BMI 15 to 40, lit up to the value */
      let bars = "";
      for (let k = 0; k < 10; k++) {
        const s0 = 15 + k * 2.5;
        const zone = BFC_BMI_ZONES[bfcBmiZone(s0 + 1.25)];
        const on = m.bmi.value !== null && m.bmi.value >= s0;
        bars += '<div class="bar" style="height:' + (8 + Math.round(k * 24 / 9)) + "px;background:" + zone.color + ";opacity:" + (on ? "1" : "0.22") + '"></div>';
      }
      $("bars").innerHTML = bars;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

async function bfcEnsureHaForm() {
  if (customElements.get("ha-form")) return;
  try {
    const helpers = await window.loadCardHelpers();
    const card = await helpers.createCardElement({ type: "entities", entities: [] });
    if (card && card.constructor && card.constructor.getConfigElement) await card.constructor.getConfigElement();
  } catch (e) {
    /* ha-form is defined by the dashboard editor anyway */
  }
  await Promise.race([customElements.whenDefined("ha-form"), new Promise((r) => setTimeout(r, 2000))]);
}

function bfcEditorSchema(lang) {
  const sensor = { entity: { domain: "sensor" } };
  const part = (key) => ({ type: "grid", name: "", schema: [
    { name: key + "_name", selector: { text: {} } },
    { name: key + "_color", selector: { text: {} } }
  ] });
  return [
    { type: "grid", name: "", schema: [
      { name: "title", selector: { text: {} } },
      { name: "icon", selector: { icon: {} } }
    ] },
    { name: "weight_entity", selector: sensor },
    { type: "grid", name: "", schema: [
      { name: "decimals", selector: { number: { min: 0, max: 3, mode: "box" } } },
      { name: "change_days", selector: { number: { min: 1, max: 365, mode: "box" } } }
    ] },
    { type: "grid", name: "", schema: [
      { name: "show_change", selector: { boolean: {} } },
      { name: "show_details", selector: { boolean: {} } },
      { name: "show_bmi", selector: { boolean: {} } }
    ] },
    { name: "figure", type: "expandable", flatten: true, title: bfcT(lang, "ed_figure"), schema: [
      { name: "figure_image", selector: { text: {} } },
      { name: "figure_icon", selector: { icon: {} } }
    ] },
    { name: "parts", type: "expandable", flatten: true, title: bfcT(lang, "ed_parts"), schema: [
      { name: "muscle_entity", selector: sensor }, part("muscle"),
      { name: "fat_entity", selector: sensor }, part("fat"),
      { name: "bone_entity", selector: sensor }, part("bone"),
      part("other")
    ] },
    { name: "sensors", type: "expandable", flatten: true, title: bfcT(lang, "ed_sensors"), schema: [
      { name: "change_entity", selector: sensor },
      { name: "bmi_entity", selector: sensor },
      { name: "water_entity", selector: sensor },
      { name: "metabolic_age_entity", selector: sensor },
      { name: "last_entity", selector: sensor }
    ] }
  ];
}

/* A clean configuration: options of the earlier inline card renamed, no empty
   values, no defaults (localized names in any language included), sensors only
   when they are not the ones found automatically. */
function bfcCleanConfig(config, hass) {
  const out = bfcRename(config);
  const langs = Object.keys(BFC_I18N);
  const isDefaultText = (key, v) => langs.some((l) => BFC_I18N[l][key] === v);
  for (const k of Object.keys(out)) {
    const v = out[k];
    if (v === "" || v === undefined || v === null) delete out[k];
    else if (k in BFC_DEFAULTS && v === BFC_DEFAULTS[k]) delete out[k];
    else if (k === "title" && isDefaultText("default_title", v)) delete out[k];
    else if (/_name$/.test(k) && isDefaultText(k.replace(/_name$/, ""), v)) delete out[k];
    else if (/_color$/.test(k)) {
      const p = BFC_PARTS.find((x) => x.key + "_color" === k);
      if ((p && p.color === String(v).toLowerCase()) || (k === "other_color" && String(v).toLowerCase() === BFC_OTHER_COLOR)) delete out[k];
    }
  }
  if (hass) {
    if (out.weight_entity && out.weight_entity === bfcDiscover(hass, null).weight) delete out.weight_entity;
    const found = bfcDiscover(hass, out.weight_entity || null);
    for (const k of BFC_COMPANIONS) if (out[k + "_entity"] && out[k + "_entity"] === found[k]) delete out[k + "_entity"];
  }
  delete out.type;
  return Object.assign({ type: "custom:" + BFC_TAG }, out);
}

class BodyFigureCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = bfcRename(config || {});
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  async _update() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      if (this._loading) return;
      this._loading = true;
      await bfcEnsureHaForm();
      this._loading = false;
      if (this._form) return;
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => (s.name ? bfcT(bfcLang(this._hass), "ed_" + s.name) : "");
      this._form.addEventListener("value-changed", (ev) => this._changed(ev.detail.value || {}));
      this.appendChild(this._form);
    }
    const lang = bfcLang(this._hass);
    const shown = bfcResolve(this._config, this._hass);
    const data = {
      title: this._config.title, icon: this._config.icon, decimals: shown.decimals, change_days: shown.change_days,
      show_change: shown.show_change, show_details: shown.show_details, show_bmi: shown.show_bmi,
      figure_image: this._config.figure_image, figure_icon: this._config.figure_icon,
      change_entity: this._config.change_entity
    };
    for (const k of ["weight"].concat(BFC_COMPANIONS)) data[k + "_entity"] = shown[k + "_entity"] || undefined;
    for (const p of BFC_PARTS.map((x) => x.key).concat(["other"])) {
      data[p + "_name"] = this._config[p + "_name"];
      data[p + "_color"] = this._config[p + "_color"];
    }
    this._shown = data;
    this._form.hass = this._hass;
    this._form.schema = bfcEditorSchema(lang);
    this._form.data = data;
  }

  /* Only the fields the user changed are taken: the sensors shown because they
   were found automatically stay automatic. */
  _changed(value) {
    const prev = this._shown || {};
    const next = Object.assign({}, this._config);
    const keys = new Set(Object.keys(prev).concat(Object.keys(value)));
    for (const k of keys) {
      if (value[k] === prev[k]) continue;
      if (value[k] === undefined || value[k] === "") delete next[k];
      else next[k] = value[k];
    }
    this._config = bfcCleanConfig(next, this._hass);
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: JSON.parse(JSON.stringify(this._config)) }, bubbles: true, composed: true
    }));
    this._update();
  }
}

/* ------------------------------------------------------------------ */
/* Registration                                                        */
/* ------------------------------------------------------------------ */

if (customElements.get(BFC_TAG)) {
  console.warn("BODY-FIGURE-CARD: another copy of the card is already loaded; remove the duplicate resource.");
} else {
  customElements.define(BFC_TAG, BodyFigureCard);
  customElements.define(BFC_EDITOR_TAG, BodyFigureCardEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: BFC_TAG,
    name: "Body Figure Card",
    description: "Body composition inside a silhouette: weight, muscle, fat and bone, weight change, water, metabolic age and BMI.",
    preview: true,
    documentationURL: BFC_REPO_URL
  });
  console.info("%c BODY-FIGURE-CARD %c v" + BFC_VERSION + " ",
    "background:#26a69a;color:#fff;border-radius:4px 0 0 4px;padding:2px 6px",
    "background:#444;color:#fff;border-radius:0 4px 4px 0;padding:2px 6px");
}
