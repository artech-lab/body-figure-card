/*
 * Body Figure Card for Home Assistant
 * https://github.com/artech-lab/body-figure-card
 *
 * A dashboard card for smart scales: the body composition (muscle, fat, bone
 * and the rest) drawn as coloured bands inside a human silhouette, with the
 * weight, its change over the last days, BMI, water, metabolic age, the body
 * score and the energy burned in the last days.
 *
 * Works out of the box: the card finds the weight sensor of the scale and the
 * body composition sensors of the same device by itself (Bodymiscale, Withings
 * and most scale integrations), and the total calories burned on any device
 * (Health Connect, for example). The change of the weight and the energy of
 * every day come from the long-term statistics of the recorder: no helpers to
 * create. The silhouette is built in; any PNG or MDI icon can replace it,
 * traced in the browser.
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
 * The source is UTF-8: write accented letters and symbols as they are. Only
 * invisible or ambiguous characters (no-break space, controls) are written as
 * \u escapes; tests/check-encoding.mjs rejects them as real characters.
 */

const BFC_VERSION = "2.0.1";
const BFC_TAG = "body-figure-card";
const BFC_EDITOR_TAG = BFC_TAG + "-editor";
const BFC_REPO_URL = "https://github.com/artech-lab/body-figure-card";
const BFC_SVGNS = "http://www.w3.org/2000/svg";
const BFC_DOT = "·";
const BFC_MINUS = "−";
const BFC_ELLIPSIS = "…";
const BFC_MINUTE = 60000;
const BFC_HOUR = 3600000;
const BFC_DAY = 86400000;

const BFC_DEFAULTS = {
  icon: "mdi:human-handsup",
  decimals: 1,
  change_days: 7,
  energy_days: 7,
  show_change: true,
  show_details: true,
  show_bmi: true,
  show_body_score: true,
  show_energy: true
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
const BFC_COMPANIONS = ["muscle", "fat", "bone", "water", "bmi", "metabolic_age", "last", "body_score", "bmr"];
/* Every sensor the card can find by itself: the energy is on any device. */
const BFC_FOUND = BFC_COMPANIONS.concat(["energy"]);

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
/* Energy units of the calories sensors, in kcal ("Cal" is the food calorie). */
const BFC_KCAL = { kcal: 1, Cal: 1, cal: 0.001 };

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
    words: ["metabolic age", "metabolic_age", "eta metabolica", "età metabolica", "body age", "body_age",
      "age métabolique", "âge métabolique", "metabolisches alter"],
    not: [],
    keys: ["metabolic_age"]
  },
  body_score: {
    words: ["body score", "body_score", "punteggio corporeo", "punteggio del corpo", "punteggio fisico",
      "score corporel", "körperwert", "körper-score"],
    not: ["goal", "target", "obiettivo"],
    keys: ["body_score"]
  },
  bmr: {
    words: ["basal metabolism", "basal_metabolism", "metabolismo basale", "bmr", "basal metabolic rate",
      "basal_metabolic_rate", "métabolisme de base", "grundumsatz"],
    not: ["goal", "target", "obiettivo"],
    keys: ["basal_metabolism", "bmr", "basal_metabolic_rate"]
  },
  energy: {
    words: ["total calories", "total_calories", "calorie totali", "total energy", "total_energy", "calories burned",
      "calories_burned", "calorie bruciate", "energia totale", "energy burned"],
    not: ["active", "attiv", "basal", "basale", "resting", "riposo", "bmr", "goal", "target", "obiettivo"],
    keys: ["total_calories_burned", "total_calories", "calories_burned"]
  },
  bmi: { words: ["bmi", "body mass index", "imc"], not: ["ideal", "target", "goal"], keys: ["bmi"] },
  last: {
    words: ["measurement", "measured", "weigh", "pesatura", "pesata", "rilevazione", "misurazione", "pesée",
      "mesure", "messung", "wiegen", "wägung"],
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

/* WHO adult BMI classification: lower bounds of every category after the
   first (underweight, normal, pre-obesity, obesity class I, II and III). */
const BFC_BMI_BOUNDS = [18.5, 25, 30, 35, 40];
const BFC_BMI_ZONES = [
  { key: "bmi_underweight", color: "var(--amber-color, #ffc107)" },
  { key: "bmi_normal", color: "var(--green-color, #4caf50)" },
  { key: "bmi_overweight", color: "var(--orange-color, #ff9800)" },
  { key: "bmi_obesity1", color: "var(--red-color, #f44336)" },
  { key: "bmi_obesity2", color: "#b71c1c" },
  { key: "bmi_obesity3", color: "#b71c1c" }
];
/* The BMI bar: from 15 to 40, one segment per category up to class II. */
const BFC_BMI_SCALE = [15, 40];

/* Colours of the body score ring and of the energy chart. */
const BFC_SCORE_COLORS = ["var(--orange-color, #ff9800)", "var(--light-green-color, #8bc34a)", "var(--green-color, #4caf50)"];
const BFC_ENERGY = { rest: "#ffcc80", low: "#ffca28", mid: "#ff9800", high: "#f4511e", today: "#ff9800" };

/* Outer outline of the MDI "fire" icon (24 x 24): one flame per day. */
const BFC_FLAME = "M17.66 11.2C17.43 10.9 17.15 10.64 16.89 10.38C16.22 9.78 15.46 9.35 14.82 8.72C13.33 7.26 13 4.85 13.95 3C13 3.23 12.17 3.75 11.46 4.32C8.87 6.4 7.85 10.07 9.07 13.22C9.11 13.32 9.15 13.42 9.15 13.55C9.15 13.77 9 13.97 8.8 14.05C8.57 14.15 8.33 14.09 8.14 13.93C8.08 13.88 8.04 13.83 8 13.76C6.87 12.33 6.69 10.28 7.45 8.64C5.78 10 4.87 12.3 5 14.47C5.06 14.97 5.12 15.47 5.29 15.97C5.43 16.57 5.7 17.17 6 17.7C7.08 19.43 8.95 20.67 10.96 20.92C13.1 21.19 15.39 20.8 17.03 19.32C18.86 17.66 19.5 15 18.56 12.72L18.43 12.46C18.22 12 17.66 11.2 17.66 11.2Z";
/* Its vertical extent and horizontal centre, in icon units. */
const BFC_FLAME_BOX = { top: 3, bottom: 21.05, cx: 12.25, width: 14.6 };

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
    card_description: "Body composition inside a silhouette: weight and its change, muscle, fat and bone, BMI, water, metabolic age, body score and energy burned.",
    default_title: "Body composition",
    weight: "Weight",
    muscle: "Muscle",
    fat: "Fat",
    bone: "Bone",
    other: "Other",
    weighed_today: "Weighed today at {time}",
    weighed_yesterday: "Weighed yesterday at {time}",
    weighed_on: "Weighed on {date}",
    change_chip: "{value} in {n} days",
    change_chip_one: "{value} in 1 day",
    change_title: "Change over the last {n} days",
    water: "Water",
    metabolic_age: "Metabolic age",
    years: "{n} years",
    body_score: "Body score",
    bmi: "BMI",
    bmi_underweight: "Underweight",
    bmi_normal: "Normal weight",
    bmi_overweight: "Overweight",
    bmi_obesity1: "Obesity class I",
    bmi_obesity2: "Obesity class II",
    bmi_obesity3: "Obesity class III",
    energy_title: "Energy burned · {n} days",
    energy_average: "avg {value} kcal",
    energy_average_title: "Average of the complete days: {value} kcal",
    energy_today: "today",
    energy_bmr: "basal",
    energy_bmr_title: "Basal metabolism: {value} kcal",
    energy_tip: "{date} · {kcal} kcal",
    energy_tip_active: "{date} · {kcal} kcal · activity {active} kcal",
    energy_no_data: "Not enough data yet",
    figure_label: "Body composition: {parts}",
    no_sensors: "No weight sensor found",
    no_sensors_hint: "Pick the weight sensor of your scale in the card editor.",
    ed_title: "Title (empty = name of the person, if known)",
    ed_icon: "Icon",
    ed_weight_entity: "Weight sensor (optional, found automatically)",
    ed_decimals: "Decimals",
    ed_change_days: "Days of the weight change",
    ed_energy_days: "Days of the energy chart (3-14)",
    ed_show_change: "Show the weight change",
    ed_show_details: "Show water and metabolic age",
    ed_show_bmi: "Show BMI",
    ed_show_body_score: "Show the body score",
    ed_show_energy: "Show the energy burned",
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
    ed_body_score_entity: "Body score sensor",
    ed_last_entity: "Time of the last measurement (timestamp sensor)",
    ed_energy_entity: "Total calories burned (cumulative sensor in kcal, e.g. Health Connect)",
    ed_bmr_entity: "Basal metabolism sensor (kcal)"
  },
  it: {
    card_name: "Body Figure Card",
    card_description: "Composizione corporea dentro una sagoma: peso e variazione, muscoli, grasso e ossa, BMI, acqua, età metabolica, body score ed energia spesa.",
    default_title: "Composizione corporea",
    weight: "Peso",
    muscle: "Muscoli",
    fat: "Grasso",
    bone: "Ossa",
    other: "Altro",
    weighed_today: "Pesata oggi alle {time}",
    weighed_yesterday: "Pesata ieri alle {time}",
    weighed_on: "Pesata il {date}",
    change_chip: "{value} in {n} giorni",
    change_chip_one: "{value} in 1 giorno",
    change_title: "Variazione negli ultimi {n} giorni",
    water: "Acqua",
    metabolic_age: "Età metabolica",
    years: "{n} anni",
    body_score: "Body score",
    bmi: "BMI",
    bmi_underweight: "Sottopeso",
    bmi_normal: "Normopeso",
    bmi_overweight: "Sovrappeso",
    bmi_obesity1: "Obesità I",
    bmi_obesity2: "Obesità II",
    bmi_obesity3: "Obesità III",
    energy_title: "Energia spesa · {n} giorni",
    energy_average: "media {value} kcal",
    energy_average_title: "Media dei giorni completi: {value} kcal",
    energy_today: "oggi",
    energy_bmr: "basale",
    energy_bmr_title: "Metabolismo basale: {value} kcal",
    energy_tip: "{date} · {kcal} kcal",
    energy_tip_active: "{date} · {kcal} kcal · attività {active} kcal",
    energy_no_data: "Dati insufficienti",
    figure_label: "Composizione corporea: {parts}",
    no_sensors: "Nessun sensore di peso trovato",
    no_sensors_hint: "Scegli il sensore del peso della bilancia nell'editor della card.",
    ed_title: "Titolo (vuoto = nome della persona, se noto)",
    ed_icon: "Icona",
    ed_weight_entity: "Sensore del peso (opzionale, trovato automaticamente)",
    ed_decimals: "Decimali",
    ed_change_days: "Giorni della variazione del peso",
    ed_energy_days: "Giorni del grafico dell'energia (3-14)",
    ed_show_change: "Mostra la variazione del peso",
    ed_show_details: "Mostra acqua ed età metabolica",
    ed_show_bmi: "Mostra il BMI",
    ed_show_body_score: "Mostra il body score",
    ed_show_energy: "Mostra l'energia spesa",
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
    ed_metabolic_age_entity: "Sensore dell'età metabolica",
    ed_body_score_entity: "Sensore del body score",
    ed_last_entity: "Ora dell'ultima rilevazione (sensore timestamp)",
    ed_energy_entity: "Calorie totali bruciate (sensore cumulativo in kcal, es. Health Connect)",
    ed_bmr_entity: "Sensore del metabolismo basale (kcal)"
  }
};

/* ------------------------------------------------------------------ */
/* Language and formatting                                             */
/* ------------------------------------------------------------------ */

/* Language of the Home Assistant profile, else of the browser, as a BCP 47 tag. */
function bfcLanguage(hass) {
  const l = (hass && ((hass.locale && hass.locale.language) || hass.language)) ||
    (typeof navigator !== "undefined" ? navigator.language : "en");
  return String(l || "en").replace(/_/g, "-");
}

/* Language of the texts: regional variants use the base language (de-AT ->
   de), languages without a dictionary fall back to English. */
function bfcLang(hass) {
  const code = bfcLanguage(hass).toLowerCase().split("-")[0];
  return BFC_I18N[code] ? code : "en";
}

/* Locale for numbers, following the number format of the profile like the
   Home Assistant frontend. undefined means the format of the browser. */
function bfcLocale(hass) {
  const fmt = hass && hass.locale && hass.locale.number_format;
  if (fmt === "comma_decimal") return "en-US";
  if (fmt === "decimal_comma") return "de";
  if (fmt === "space_comma") return "fr";
  if (fmt === "system") return undefined;
  return bfcLanguage(hass);
}

/* Language, number and time format: the card is rebuilt when they change. */
function bfcLocaleKey(hass) {
  const l = (hass && hass.locale) || {};
  return [bfcLang(hass), bfcLanguage(hass), String(bfcLocale(hass)), l.number_format, l.time_format, l.time_zone].join("|");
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

function bfcNumberFormat(hass, opts) {
  const o = Object.assign({}, opts);
  if (hass && hass.locale && hass.locale.number_format === "none") o.useGrouping = false;
  try {
    return new Intl.NumberFormat(bfcLocale(hass), o);
  } catch (e) {
    return new Intl.NumberFormat("en", o);
  }
}

function bfcFormat(hass, value, decimals) {
  if (value === null || value === undefined || !isFinite(value)) return "--";
  return bfcNumberFormat(hass, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value);
}

/* A short number for the chart labels ("2.9K", "3,0K", "2,9 k", "2900"), as
   the locale writes it. */
function bfcCompact(hass, value) {
  return bfcNumberFormat(hass, { notation: "compact", minimumSignificantDigits: 2, maximumSignificantDigits: 2 }).format(value);
}

/* A signed number: "+0.9", "-1.2" (true minus sign), "0.0". */
function bfcSigned(hass, value, decimals) {
  const r = Number(value.toFixed(decimals));
  const s = bfcFormat(hass, Math.abs(r), decimals);
  if (r > 0) return "+" + s;
  if (r < 0) return BFC_MINUS + s;
  return s;
}

/* ------------------------------------------------------------------ */
/* Dates and time zones                                                */
/* ------------------------------------------------------------------ */

/* Time zone of the Home Assistant server: the recorder groups the days in it. */
function bfcServerZone(hass) {
  return (hass && hass.config && hass.config.time_zone) || undefined;
}

/* Time zone for the times shown: the server, or the browser when the profile asks. */
function bfcDisplayZone(hass) {
  return hass && hass.locale && hass.locale.time_zone === "local" ? undefined : bfcServerZone(hass);
}

/* Wall clock minus UTC in a time zone at a moment, in ms. */
function bfcZoneOffset(ms, zone) {
  try {
    const p = {};
    const f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric",
      day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
    for (const x of f.formatToParts(new Date(ms))) p[x.type] = x.value;
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
  } catch (e) {
    return -new Date(ms).getTimezoneOffset() * BFC_MINUTE;
  }
}

/* Calendar date [year, month 0-11, day] of a moment in a time zone. */
function bfcYmd(ms, zone) {
  const d = new Date(ms + bfcZoneOffset(ms, zone));
  return [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()];
}

function bfcDayKey(ms, zone) {
  return bfcYmd(ms, zone).join("-");
}

/* The moment of midnight of a date in a time zone (day may overflow the month). */
function bfcMidnight(y, m, d, zone) {
  const guess = Date.UTC(y, m, d);
  let t = guess - bfcZoneOffset(guess, zone);
  t = guess - bfcZoneOffset(t, zone);
  return t;
}

/* A date or time in the language and time format of the profile. */
function bfcDate(hass, ms, opts, zone) {
  const o = Object.assign({}, opts);
  const tf = hass && hass.locale && hass.locale.time_format;
  let locale = bfcLanguage(hass);
  if (o.hour) {
    /* like the frontend: "3:05 PM" with AM/PM, "15:05" and "03:05" without */
    if (tf === "system") locale = undefined;
    let ampm = tf === "12";
    if (tf !== "12" && tf !== "24") {
      try {
        ampm = !!new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hour12;
      } catch (e) {
        ampm = false;
      }
    }
    o.hour12 = ampm;
    o.hour = ampm ? "numeric" : "2-digit";
  }
  try {
    return new Intl.DateTimeFormat(locale, Object.assign({ timeZone: zone }, o)).format(new Date(ms));
  } catch (e) {
    return new Intl.DateTimeFormat(locale, o).format(new Date(ms));
  }
}

/* "Weighed today at 14:02", "... yesterday at ...", "Weighed on 12 Dec, 14:02". */
function bfcWhen(hass, lang, ms, now) {
  const zone = bfcDisplayZone(hass);
  const day = bfcDayKey(ms, zone);
  const t = bfcYmd(now, zone);
  const time = bfcDate(hass, ms, { hour: "numeric", minute: "2-digit" }, zone);
  if (day === bfcDayKey(now, zone)) return bfcT(lang, "weighed_today", { time });
  if (day === bfcDayKey(bfcMidnight(t[0], t[1], t[2], zone) - BFC_HOUR, zone)) return bfcT(lang, "weighed_yesterday", { time });
  return bfcT(lang, "weighed_on", { date: bfcDate(hass, ms, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }, zone) });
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

/* kcal per unit of an energy sensor, or null when the unit is not a calorie. */
function bfcKcalFactor(unit) {
  const u = String(unit || "").trim();
  if (BFC_KCAL[u]) return BFC_KCAL[u];
  const l = u.toLowerCase();
  return l === "kcal" || l === "kilocalories" ? 1 : null;
}

/* Index of the WHO category of a BMI value. */
function bfcBmiZone(value) {
  let n = 0;
  for (const b of BFC_BMI_BOUNDS) if (value >= b) n++;
  return n;
}

/* Colour of a body score (0-100): orange below 50, yellow-green up to 75, green above. */
function bfcScoreColor(value) {
  return BFC_SCORE_COLORS[value < 50 ? 0 : value <= 75 ? 1 : 2];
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

/* Is a sensor of this kind possible with this unit, device class, state class
   and state? */
function bfcUnitFits(kind, unit, deviceClass, stateClass, state) {
  const u = String(unit || "").trim();
  const mass = !!bfcMassFactor(u);
  if (kind === "last") return deviceClass === "timestamp";
  if (deviceClass === "timestamp") return false;
  if (kind === "weight") return mass;
  if (kind === "muscle" || kind === "fat" || kind === "bone") return mass || u === "%";
  if (kind === "water") return mass || u === "%" || u.toLowerCase() === "l";
  if (kind === "energy") {
    return !!bfcKcalFactor(u) && (stateClass === "total_increasing" || stateClass === "total") && bfcNumber(state) !== null;
  }
  if (kind === "bmr") {
    const l = u.toLowerCase().replace(/\s/g, "");
    return (l === "" || l === "kcal" || l === "kcal/day" || l === "kcal/d" || l === "kcal/24h") && bfcNumber(state) !== null;
  }
  if (kind === "body_score") return !mass;
  return true;
}

function bfcSensors(hass) {
  const out = [];
  if (!hass || !hass.states) return out;
  for (const id of Object.keys(hass.states).sort()) {
    if (id.indexOf("sensor.") !== 0) continue;
    const reg = (hass.entities && hass.entities[id]) || {};
    if (reg.hidden || reg.entity_category === "config") continue;
    const st = hass.states[id];
    const attrs = st.attributes || {};
    out.push({
      id, text: bfcText(hass, id), device: reg.device_id || null, platform: reg.platform || "",
      key: reg.translation_key || "", unit: attrs.unit_of_measurement || "", dc: attrs.device_class || "",
      sc: attrs.state_class || "", state: st.state, updated: Date.parse(st.last_updated || st.last_changed || "") || 0
    });
  }
  return out;
}

/* Score of a sensor for a kind, or -1 when it does not fit. */
function bfcScore(kind, s) {
  if (!bfcUnitFits(kind, s.unit, s.dc, s.sc, s.state)) return -1;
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
   then muscle, fat, bone, water, BMI, metabolic age, body score, basal
   metabolism and the time of the last measurement on the same device; the
   total calories burned on any device (the most recently updated wins). */
function bfcDiscover(hass, weightId) {
  const out = { weight: null };
  for (const k of BFC_FOUND) out[k] = null;
  const sensors = bfcSensors(hass);
  if (!sensors.length) return out;
  let energy = null, energyScore = 0;
  for (const s of sensors) {
    const sc = bfcScore("energy", s);
    if (sc > energyScore || (sc > 0 && sc === energyScore && s.updated > energy.updated)) { energy = s; energyScore = sc; }
  }
  out.energy = energy ? energy.id : null;
  const companions = (device, weight) => {
    const found = {};
    if (!device) return found;
    const used = { [weight]: 1 };
    const mine = sensors.filter((s) => s.device === device);
    /* most specific kinds first; every sensor serves one kind */
    for (const kind of ["last", "body_score", "bmr", "metabolic_age", "bmi", "water", "bone", "fat", "muscle"]) {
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

/* Name of the person of a Bodymiscale weight sensor: the friendly name of the
   bodymiscale.* entity on the same device, or whose object id starts the one
   of the weight sensor (bodymiscale.alex and sensor.alex_weight). */
function bfcPersonName(hass, weightId) {
  if (!hass || !hass.states || !weightId) return null;
  const reg = hass.entities || {};
  const device = (reg[weightId] || {}).device_id;
  const object = String(weightId).split(".").slice(1).join(".");
  let byName = null;
  for (const id of Object.keys(hass.states).sort()) {
    if (id.indexOf("bodymiscale.") !== 0) continue;
    const st = hass.states[id];
    const name = (st.attributes && st.attributes.friendly_name) || null;
    if (!name) continue;
    if (device && (reg[id] || {}).device_id === device) return String(name);
    if (!byName && object.indexOf(id.slice(12) + "_") === 0) byName = String(name);
  }
  return byName;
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
  for (const k of BFC_FOUND) {
    const key = k + "_entity";
    if (!c[key]) c[key] = found[k] || null;
  }
  const dec = Math.round(Number(c.decimals));
  c.decimals = isFinite(dec) ? Math.min(3, Math.max(0, dec)) : BFC_DEFAULTS.decimals;
  const days = Math.round(Number(c.change_days));
  c.change_days = isFinite(days) && days >= 1 ? Math.min(365, days) : BFC_DEFAULTS.change_days;
  const ed = Math.round(Number(c.energy_days));
  c.energy_days = isFinite(ed) ? Math.min(14, Math.max(3, ed)) : BFC_DEFAULTS.energy_days;
  for (const k of ["show_change", "show_details", "show_bmi", "show_body_score", "show_energy"]) c[k] = c[k] !== false;
  return c;
}

/* ------------------------------------------------------------------ */
/* Long-term statistics: weight change and energy of every day         */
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

/* The WebSocket message for the daily change of a cumulative calories sensor
   over the last "days" days, today included, with the midnight of every day in
   the time zone of the server (the one the recorder uses for the days). */
function bfcEnergyRequest(energyId, days, now, zone) {
  const t = bfcYmd(now, zone);
  const slots = [];
  for (let k = days - 1; k >= 0; k--) {
    const ms = bfcMidnight(t[0], t[1], t[2] - k, zone);
    slots.push({ key: bfcDayKey(ms, zone), ms, today: k === 0 });
  }
  const msg = {
    type: "recorder/statistics_during_period",
    start_time: new Date(slots[0].ms).toISOString(),
    end_time: new Date(now + BFC_HOUR).toISOString(),
    statistic_ids: [energyId],
    period: "day",
    types: ["change"]
  };
  return { msg, slots };
}

/* kcal of every day from the daily statistics (null for a day without data);
   today is the partial day so far. */
function bfcEnergyDays(rows, slots, zone, unit) {
  const f = bfcKcalFactor(unit) || 1;
  const byDay = {};
  for (const r of rows || []) {
    const start = bfcMs(r.start);
    const v = bfcNumber(r.change);
    if (start === null || v === null) continue;
    const key = bfcDayKey(start + BFC_HOUR, zone);
    byDay[key] = (byDay[key] || 0) + v;
  }
  return slots.map((s) => ({ key: s.key, ms: s.ms, today: s.today, kcal: s.key in byDay ? Math.max(0, byDay[s.key] * f) : null }));
}

/* Average of the complete days (today left out), or null. */
function bfcEnergyAverage(days) {
  const v = (days || []).filter((d) => !d.today && d.kcal !== null).map((d) => d.kcal);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

/* The common scale of the flames: from 1200 kcal (lower when a day or the basal
   metabolism is lower, rounded down to 100) to 4000 kcal (higher when a day is
   higher, rounded up to 500). */
function bfcEnergyScale(days, bmr) {
  const v = (days || []).filter((d) => d.kcal !== null).map((d) => d.kcal);
  const low = v.concat(bmr > 0 ? [bmr] : []);
  const lo = Math.max(0, Math.min(1200, Math.floor(Math.min.apply(null, low.concat([1200])) / 100) * 100));
  const hi = Math.max(4000, Math.ceil(Math.max.apply(null, v.concat([0])) / 500) * 500);
  return { lo, hi };
}

/* Fraction of the flame height for a number of kcal (0 at the bottom). */
function bfcEnergyLevel(kcal, scale) {
  return Math.max(0, Math.min(1, (kcal - scale.lo) / (scale.hi - scale.lo)));
}

/* ------------------------------------------------------------------ */
/* Model                                                               */
/* ------------------------------------------------------------------ */

/* Everything the card shows, from the states and the resolved configuration.
   "pastWeight" comes from the statistics (null when unknown). Sensors without
   a value give null: their rows are hidden. */
function bfcModel(hass, c, pastWeight, now) {
  const lang = bfcLang(hass);
  const rawUnit = bfcUnit(hass, c.weight_entity);
  const unit = bfcWeightUnit(rawUnit);
  const rawTotal = bfcNum(hass, c.weight_entity);
  const total = rawTotal === null ? null : bfcConvert(rawTotal, rawUnit, unit);
  const title = c.title != null && c.title !== "" ? String(c.title) : bfcPersonName(hass, c.weight_entity) || bfcT(lang, "default_title");
  const m = { lang, title, unit, decimals: c.decimals, total, parts: [], delta: null, water: null, age: null, bmi: null,
    score: null, bmr: null, lastMs: null };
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
  const value = (id) => (id ? bfcNum(hass, id) : null);
  if (c.show_details) {
    const w = c.water_entity ? bfcWaterPercent(value(c.water_entity), bfcUnit(hass, c.water_entity), total, unit) : null;
    if (w !== null) m.water = { entity: c.water_entity, value: w };
    const a = value(c.metabolic_age_entity);
    if (a !== null) m.age = { entity: c.metabolic_age_entity, value: a };
  }
  const bmi = c.show_bmi ? value(c.bmi_entity) : null;
  if (bmi !== null) m.bmi = { entity: c.bmi_entity, value: bmi, zone: bfcBmiZone(bmi) };
  const score = c.show_body_score ? value(c.body_score_entity) : null;
  if (score !== null) m.score = { entity: c.body_score_entity, value: Math.max(0, Math.min(100, score)) };
  const bmr = c.show_energy ? value(c.bmr_entity) : null;
  if (bmr !== null && bmr > 0) m.bmr = { entity: c.bmr_entity, value: bmr };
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

/* viewBox of a silhouette with bounding box [x, y, w, h], with a small margin. */
function bfcFigureBox(box) {
  const pad = Math.max(box[2], box[3]) * 0.02;
  return [box[0] - pad, box[1] - pad, box[2] + 2 * pad, box[3] + 2 * pad];
}

/* The SVG content of the figure: the silhouette as clip path and the bands of
   the parts from the bottom up, each one a button that opens its sensor. */
function bfcFigureSvg(hass, m, fig) {
  const b = fig.box, v = bfcFigureBox(b);
  const n = (x) => +x.toFixed(3);
  const overlap = b[3] * 0.0015;
  let bands = "", yBot = b[1] + b[3];
  for (const p of m.parts) {
    if (!(p.frac > 0)) continue;
    const hh = b[3] * Math.min(1, p.frac);
    const yTop = yBot - hh;
    const label = p.name + " " + bfcFormat(hass, p.mass, m.decimals) + " " + m.unit;
    bands += '<rect class="fband" data-part="' + p.key + '" data-entity="' + bfcEsc(p.entity) + '" tabindex="0" role="button" aria-label="' + bfcEsc(label) +
      '" x="' + n(v[0]) + '" y="' + n(yTop) + '" width="' + n(v[2]) + '" height="' + n(hh + overlap) + '" fill="' + bfcEsc(p.color) + '"/>';
    yBot = yTop;
  }
  return '<defs><clipPath id="bfc-clip"><path d="' + fig.path + '" clip-rule="' + (fig.rule || "nonzero") + '"/></clipPath>' +
    '<linearGradient id="bfc-shade" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.16"/>' +
    '<stop offset="0.6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.08"/></linearGradient></defs>' +
    '<g clip-path="url(#bfc-clip)"><rect class="empty-fill" x="' + n(v[0]) + '" y="' + n(v[1]) + '" width="' + n(v[2]) + '" height="' + n(v[3]) + '"/>' +
    bands + '<rect class="shade" x="' + n(v[0]) + '" y="' + n(v[1]) + '" width="' + n(v[2]) + '" height="' + n(v[3]) + '" fill="url(#bfc-shade)"/></g>';
}

/* Text alternative of the figure for screen readers. */
function bfcFigureLabel(hass, m) {
  const parts = m.parts.filter((p) => p.mass !== null)
    .map((p) => p.name + " " + bfcFormat(hass, p.mass, m.decimals) + " " + m.unit + " (" + Math.round(p.frac * 100) + "%)");
  return bfcT(m.lang, "figure_label", { parts: parts.join(", ") || "--" });
}

/* The body score ring (0-100). */
function bfcRingSvg(hass, value) {
  const size = 54, stroke = 5, r = (size - stroke) / 2, c = 2 * Math.PI * r, h = size / 2;
  return '<svg viewBox="0 0 ' + size + " " + size + '" aria-hidden="true"><circle class="rtrack" cx="' + h + '" cy="' + h + '" r="' + r +
    '" fill="none" stroke-width="' + stroke + '"/><circle cx="' + h + '" cy="' + h + '" r="' + r + '" fill="none" stroke="' + bfcScoreColor(value) +
    '" stroke-width="' + stroke + '" stroke-linecap="round" stroke-dasharray="' + (c * value / 100).toFixed(2) + " " + c.toFixed(2) +
    '" transform="rotate(-90 ' + h + " " + h + ')"/><text class="sv" x="' + h + '" y="' + (h + 5.5) + '" text-anchor="middle">' +
    bfcEsc(bfcFormat(hass, Math.round(value), 0)) + "</text></svg>";
}

/* Width of a text in the chart, estimated from its length (no layout needed). */
function bfcTextWidth(text, size) {
  return String(text).length * size * 0.56;
}

/* A text shortened with an ellipsis to fit a width. */
function bfcShorten(text, size, width) {
  let s = String(text);
  if (bfcTextWidth(s, size) <= width) return s;
  while (s.length > 1 && bfcTextWidth(s + BFC_ELLIPSIS, size) > width) s = s.slice(0, -1);
  return s + BFC_ELLIPSIS;
}

/* Every how many days a label fits: 1, 2, 3... */
function bfcLabelStep(texts, size, slot) {
  const w = Math.max.apply(null, texts.map((t) => bfcTextWidth(t, size)).concat([0]));
  return Math.max(1, Math.ceil((w + 4) / slot));
}

/* The flame chart: one flame per day filled from the bottom in proportion to
   the kcal of the day (light amber up to the basal metabolism, the gradient of
   the activity above it), the dashed line of the basal metabolism, the value
   above every flame and the day below it. Labels that do not fit are thinned
   out (today and the highest day always stay) or shortened. Returns the SVG
   and the tooltip text of every day. */
function bfcEnergySvg(hass, lang, days, bmr, ids) {
  const W = 398, right = bmr ? 48 : 4, n = days.length, slot = (W - right) / n;
  const fb = BFC_FLAME_BOX, fs = Math.min(3.4, slot * 0.92 / fb.width);
  const fh = (fb.bottom - fb.top) * fs, top = 20, base = top + fh, H = base + 22;
  const scale = bfcEnergyScale(days, bmr ? bmr.value : 0);
  const Y = (v) => base - fh * bfcEnergyLevel(v, scale);
  const num = (x) => +x.toFixed(2);
  const values = days.map((d) => d.kcal);
  const max = Math.max.apply(null, values.filter((v) => v !== null).concat([0]));
  const hot = values.indexOf(max);
  const vText = days.map((d) => (d.kcal === null ? "" : bfcCompact(hass, d.kcal)));
  let dText = days.map((d) => (d.today ? bfcT(lang, "energy_today") : bfcDate(hass, d.ms, { weekday: "short", day: "numeric" }, bfcServerZone(hass))));
  let dStep = bfcLabelStep(dText, 10, slot);
  if (dStep > 2) {
    dText = days.map((d) => (d.today ? bfcT(lang, "energy_today") : bfcDate(hass, d.ms, { day: "numeric" }, bfcServerZone(hass))));
    dStep = bfcLabelStep(dText, 10, slot);
  }
  /* 14 days: one day out of two at most */
  if (n > 10) dStep = Math.max(2, dStep);
  const vStep = bfcLabelStep(vText, 10.5, slot);
  const shown = (i, step) => (n - 1 - i) % step === 0;
  const tips = [];
  const ent = bfcEsc(ids.energy);
  let g = '<defs><linearGradient id="bfc-fg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="' + BFC_ENERGY.low +
    '"/><stop offset="0.55" stop-color="' + BFC_ENERGY.mid + '"/><stop offset="1" stop-color="' + BFC_ENERGY.high + '"/></linearGradient></defs>';
  days.forEach((d, i) => {
    const cx = slot * i + slot / 2, ox = cx - fb.cx * fs, oy = base - fb.bottom * fs;
    const tf = 'translate(' + num(ox) + " " + num(oy) + ") scale(" + num(fs) + ")";
    const date = bfcDate(hass, d.ms, { weekday: "short", day: "numeric", month: "long" }, bfcServerZone(hass));
    let tip = date;
    if (d.kcal !== null) {
      const kcal = bfcFormat(hass, d.kcal, 0);
      tip = bmr && d.kcal > bmr.value
        ? bfcT(lang, "energy_tip_active", { date, kcal, active: bfcFormat(hass, d.kcal - bmr.value, 0) })
        : bfcT(lang, "energy_tip", { date, kcal });
    }
    tips.push(tip);
    const op = d.today ? ' opacity="0.5"' : "";
    g += '<g class="flame' + (d.today ? " today" : "") + '" data-entity="' + ent + '" data-i="' + i + '" tabindex="0" role="button" aria-label="' + bfcEsc(tip) + '">' +
      '<rect class="fhit" x="' + num(cx - slot / 2) + '" y="0" width="' + num(slot) + '" height="' + num(H) + '" fill="transparent"/>' +
      '<clipPath id="bfc-f' + i + '"><path d="' + BFC_FLAME + '" transform="' + tf + '"/></clipPath>' +
      '<path class="ftrack" d="' + BFC_FLAME + '" transform="' + tf + '"/>';
    if (d.kcal !== null) {
      const x = num(cx - slot / 2), w = num(slot);
      g += '<g clip-path="url(#bfc-f' + i + ')"' + op + '><rect x="' + x + '" y="' + num(Y(d.kcal)) + '" width="' + w + '" height="' + num(base - Y(d.kcal) + 2) +
        '" fill="url(#bfc-fg)"/>';
      if (bmr) {
        const yr = Y(Math.min(bmr.value, d.kcal));
        g += '<rect x="' + x + '" y="' + num(yr) + '" width="' + w + '" height="' + num(base - yr + 2) + '" fill="' + BFC_ENERGY.rest + '"/>';
      }
      g += "</g>";
    }
    if (d.today) {
      g += '<path class="foutline" d="' + BFC_FLAME + '" transform="' + tf + '" fill="none" stroke="' + BFC_ENERGY.today +
        '" stroke-width="' + num(1.4 / fs) + '" stroke-dasharray="' + num(3 / fs) + " " + num(2 / fs) + '"/>';
    }
    const isHot = i === hot && max > 0;
    const nearHot = hot >= 0 && i !== hot && Math.abs(i - hot) < vStep;
    if (vText[i] && ((shown(i, vStep) && !nearHot) || isHot)) {
      g += '<text class="fval' + (isHot ? " hot" : "") + '" x="' + num(cx) + '" y="' + num(top - 6) + '" text-anchor="middle">' + bfcEsc(vText[i]) + "</text>";
    }
    if (d.today || shown(i, dStep)) {
      g += '<text class="fday' + (d.today ? " today" : "") + '" x="' + num(cx) + '" y="' + num(H - 6) + '" text-anchor="middle">' + bfcEsc(dText[i]) + "</text>";
    }
    g += "</g>";
  });
  if (bmr) {
    const y = Y(bmr.value), label = bfcT(lang, "energy_bmr"), value = bfcFormat(hass, bmr.value, 0);
    const title = bfcT(lang, "energy_bmr_title", { value });
    g += '<line class="bmrline" x1="4" x2="' + num(W - right) + '" y1="' + num(y) + '" y2="' + num(y) + '"/>' +
      '<g class="bmr" data-entity="' + bfcEsc(ids.bmr) + '" tabindex="0" role="button" aria-label="' + bfcEsc(title) + '"><title>' + bfcEsc(title) + "</title>" +
      '<rect x="' + num(W - right) + '" y="' + num(y - 12) + '" width="' + right + '" height="26" fill="transparent"/>' +
      '<text class="bmrlab t" x="' + (W - 2) + '" y="' + num(y - 2) + '" text-anchor="end">' + bfcEsc(bfcShorten(label, 9.5, right - 4)) + "</text>" +
      '<text class="bmrlab" x="' + (W - 2) + '" y="' + num(y + 10) + '" text-anchor="end">' + bfcEsc(bfcShorten(value, 9.5, right - 4)) + "</text></g>";
  }
  return { svg: '<svg viewBox="0 0 ' + W + " " + num(H) + '" xmlns="' + BFC_SVGNS + '">' + g + "</svg>", tips, scale };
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

/* Labels give way (ellipsis, full text in the tooltip), values never do. */
const BFC_STYLE = `
ha-card{display:block;padding:12px 16px 14px;container-type:inline-size;position:relative;font-family:var(--ha-font-family-body, Roboto, sans-serif);color:var(--primary-text-color)}
.head{display:flex;align-items:center;gap:12px;padding:2px 0 4px}
.hicon{flex:none;width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;--mdc-icon-size:24px}
.ht{flex:1;min-width:0}
.htitle{font-size:16px;font-weight:500;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hsub{display:flex;align-items:center;gap:4px;width:fit-content;max-width:100%;font-size:12px;line-height:1.4;color:var(--secondary-text-color);cursor:pointer;border-radius:4px}
.hsub ha-icon{flex:none;--mdc-icon-size:14px}
.hsub span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.score{flex:none;display:flex;flex-direction:column;align-items:center;gap:1px;max-width:96px;cursor:pointer;border-radius:8px}
.score svg{display:block;width:54px;height:54px}
.rtrack{stroke:color-mix(in srgb, var(--primary-text-color) 8%, transparent)}
.sv{font-size:16px;font-weight:500;fill:var(--primary-text-color)}
.slab{max-width:100%;font-size:11px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hero{display:flex;align-items:center;gap:16px;margin:8px 0 12px}
.fig{flex:0 0 36%;max-width:170px;display:flex;justify-content:center}
.fig svg{display:block;width:100%;height:auto;max-height:240px}
.fband{cursor:pointer;outline:none}
.fband:focus-visible{filter:brightness(1.25)}
.shade{pointer-events:none}
.empty-fill{fill:color-mix(in srgb, var(--disabled-text-color, #888) 22%, transparent)}
.heroR{flex:1;min-width:0}
.wlab{font-size:12px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.weight{width:fit-content;font-size:42px;font-weight:400;line-height:48px;letter-spacing:-1px;white-space:nowrap;cursor:pointer;border-radius:8px}
.weight .u{font-size:17px;letter-spacing:0;margin-left:4px;color:var(--secondary-text-color)}
.chip{display:inline-flex;align-items:center;max-width:100%;box-sizing:border-box;margin:4px 0 8px;padding:2px 9px;border-radius:10px;font-size:11.5px;font-weight:500;line-height:18px;background:color-mix(in srgb, var(--primary-text-color) 6%, transparent);cursor:pointer}
.chip ha-icon{flex:none;margin-right:4px;--mdc-icon-size:14px}
.chip .cvl{flex:none;white-space:pre}
.chip .ctx{min-width:0;white-space:pre;overflow:hidden;text-overflow:ellipsis}
.comp{margin-bottom:10px}
.crow{display:flex;align-items:center;gap:8px;padding:3px 0;border-top:1px solid var(--divider-color);cursor:pointer}
.crow:first-child{border-top:0}
.crow i{flex:none;width:10px;height:10px;border-radius:3px}
.cn{flex:1;min-width:0;font-size:13px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cv,.xval{flex:none;font-size:14px;font-weight:700;white-space:nowrap}
.cv small,.xval small{font-size:11px;font-weight:400;color:var(--secondary-text-color)}
.cp{flex:none;min-width:34px;text-align:right;font-size:12px;font-weight:500;color:var(--secondary-text-color);white-space:nowrap}
.bmi{cursor:pointer;border-radius:6px}
.rowhead{display:flex;align-items:baseline;gap:6px;min-width:0;margin-bottom:6px}
.rlab{flex:none;font-size:12px;font-weight:700;text-transform:uppercase;color:var(--secondary-text-color)}
.rval{flex:none;font-size:15px;font-weight:700;white-space:nowrap}
.rzone{flex:1;min-width:0;text-align:right;font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bandwrap{position:relative;padding-bottom:14px}
.band{position:relative;display:flex;height:10px;border-radius:5px}
.seg{height:100%}
.seg.first{border-radius:5px 0 0 5px}
.seg.last{border-radius:0 5px 5px 0}
.marker{position:absolute;top:-3px;width:16px;height:16px;box-sizing:border-box;border-radius:50%;border:2.5px solid var(--ha-card-background, var(--card-background-color, #fff));transform:translateX(-8px)}
.ticks{position:absolute;left:0;right:0;top:13px;height:12px}
.tick{position:absolute;transform:translateX(-50%);font-size:10px;line-height:12px;color:var(--secondary-text-color);white-space:nowrap}
.xrow{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.xrow.one{grid-template-columns:1fr}
.xit{min-width:0;display:flex;align-items:center;gap:8px;padding:9px 12px;border-radius:12px;background:color-mix(in srgb, var(--primary-text-color) 6%, transparent);cursor:pointer}
.xit ha-icon{flex:none;--mdc-icon-size:18px}
.xit.water ha-icon{color:var(--light-blue-color, #03a9f4)}
.xit.age ha-icon{color:var(--purple-color, #ab47bc)}
.xlab{flex:1;min-width:0;font-size:13px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xval small{font-size:12px;font-weight:500;color:inherit}
.energy{position:relative;margin-top:12px;padding-top:10px;border-top:1px solid var(--divider-color)}
.ehead{display:flex;align-items:baseline;gap:8px;margin-bottom:4px}
.etitle{flex:1;min-width:0;font-size:11px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.eavg{flex:none;font-size:12px;font-weight:500;color:var(--secondary-text-color);white-space:nowrap}
.echart svg{display:block;width:100%;height:auto;font-family:inherit}
.flame,.bmr{cursor:pointer;outline:none}
.ftrack{fill:color-mix(in srgb, var(--primary-text-color) 8%, transparent)}
.flame:focus-visible .ftrack,.flame:hover .ftrack{stroke:var(--primary-color);stroke-width:1.5px;vector-effect:non-scaling-stroke}
.fval{font-size:10.5px;font-weight:500;fill:var(--primary-text-color)}
.fval.hot{font-weight:700;fill:${BFC_ENERGY.high}}
.fday{font-size:10px;font-weight:500;fill:var(--secondary-text-color)}
.fday.today{fill:var(--primary-text-color)}
.bmrline{stroke:var(--primary-text-color);stroke-opacity:.5;stroke-dasharray:4 3;stroke-width:1.1;pointer-events:none}
.bmrlab{font-size:9.5px;fill:var(--secondary-text-color)}
.bmrlab.t{font-weight:500}
.bmr:focus-visible .bmrlab,.bmr:hover .bmrlab{fill:var(--primary-color)}
.enodata{padding:12px 0 4px;text-align:center;font-size:12px;color:var(--secondary-text-color)}
.tip{position:absolute;z-index:2;left:0;top:0;transform:translate(-50%,-100%);pointer-events:none;padding:4px 8px;border-radius:6px;font-size:11.5px;line-height:1.35;white-space:nowrap;background:var(--primary-text-color);color:var(--ha-card-background, var(--card-background-color, #fff));box-shadow:0 1px 4px rgba(0,0,0,.25)}
[data-entity]:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
.empty{padding:16px;text-align:center}
.empty .t{font-size:14px;font-weight:600;margin-bottom:4px}
.empty .h{font-size:12px;color:var(--secondary-text-color)}
[hidden]{display:none !important}
@container (max-width: 360px){
.hero{gap:10px}
.fig{flex-basis:32%}
.weight{font-size:36px;line-height:42px}
.crow{gap:6px}
}
@container (max-width: 279px){
.hero{flex-direction:column;align-items:stretch;gap:8px}
.fig{flex:none;width:46%;max-width:150px;margin:0 auto}
}
`;

/* Height of the card in px, estimated from the sections shown. */
function bfcHeight(c) {
  let h = 26 + 62 + 262;
  if (c.show_details && (c.water_entity || c.metabolic_age_entity)) h += 54;
  if (c.show_energy && c.energy_entity) h += 23 + 178;
  return h;
}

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
    this._energyKey = null;
    this._past = null;
    this._energy = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _resolved() {
    return this._c || bfcResolve(this._config || {}, this._hass);
  }

  /* Masonry view: units of 50 px. */
  getCardSize() {
    return Math.ceil(bfcHeight(this._resolved()) / 50);
  }

  /* Sections view: rows of 56 px with gaps of 8 px. */
  getGridOptions() {
    const rows = Math.ceil((bfcHeight(this._resolved()) + 8) / 64);
    return { columns: 12, min_columns: 6, rows, min_rows: rows };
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
    const layout = [bfcLocaleKey(hass), c.icon, c.muscle_color, c.weight_entity, c.change_entity, c.change_days, c.water_entity,
      c.metabolic_age_entity, c.bmi_entity, c.body_score_entity, c.last_entity, c.energy_entity, c.bmr_entity, c.energy_days,
      c.show_change, c.show_details, c.show_bmi, c.show_body_score, c.show_energy].join("|");
    if (layout !== this._layout) this._build(c, lang, layout);
    this._loadFigure(c);
    this._fetchChange(c);
    this._fetchEnergy(c);
    this._update(c);
  }

  _build(c, lang, layout) {
    this._layout = layout;
    this._sig = null;
    const hass = this._hass;
    const t = (k, v) => bfcEsc(bfcT(lang, k, v));
    const btn = (entity) => 'data-entity="' + bfcEsc(entity) + '" tabindex="0" role="button"';
    const color = bfcEsc(c.muscle_color || BFC_PARTS[0].color);
    const water = c.show_details && c.water_entity, age = c.show_details && c.metabolic_age_entity;
    const [lo, hi] = BFC_BMI_SCALE;
    const pos = (v) => ((v - lo) / (hi - lo) * 100).toFixed(2) + "%";
    let segs = "", ticks = "";
    const edges = [lo].concat(BFC_BMI_BOUNDS.filter((b) => b < hi), [hi]);
    for (let i = 0; i < edges.length - 1; i++) {
      segs += '<div class="seg' + (i === 0 ? " first" : "") + (i === edges.length - 2 ? " last" : "") + '" style="width:' +
        ((edges[i + 1] - edges[i]) / (hi - lo) * 100).toFixed(2) + "%;background:" + BFC_BMI_ZONES[i].color + '"></div>';
      if (i > 0) ticks += '<span class="tick" style="left:' + pos(edges[i]) + '">' + bfcEsc(bfcFormat(hass, edges[i], edges[i] % 1 ? 1 : 0)) + "</span>";
    }
    this._root().innerHTML = `<style>${BFC_STYLE}</style><ha-card>` +
      `<div class="head"><div class="hicon" style="background:color-mix(in srgb, ${color} 16%, transparent);color:${color}"><ha-icon icon="${bfcEsc(c.icon)}"></ha-icon></div>` +
      `<div class="ht"><div class="htitle" id="title"></div>` +
      (c.last_entity ? `<div class="hsub" id="hsub" ${btn(c.last_entity)} hidden><ha-icon icon="mdi:scale-bathroom"></ha-icon><span id="hsubt"></span></div>` : "") +
      "</div>" +
      (c.show_body_score && c.body_score_entity ? `<div class="score" id="score" ${btn(c.body_score_entity)} hidden><div id="ring"></div><span class="slab" title="${t("body_score")}">${t("body_score")}</span></div>` : "") +
      "</div>" +
      `<div class="hero"><div class="fig"><svg id="svg" xmlns="${BFC_SVGNS}" role="img"></svg></div><div class="heroR">` +
      `<div class="wlab" title="${t("weight")}">${t("weight")}</div>` +
      `<div class="weight" id="tot" ${btn(c.weight_entity)}>--</div>` +
      (c.show_change ? `<div><div class="chip" id="delta" ${btn(c.change_entity || c.weight_entity)} title="${t("change_title", { n: c.change_days })}" hidden>` +
        '<ha-icon id="deltaico" icon="mdi:trending-neutral"></ha-icon><span class="cvl" id="deltav"></span><span class="ctx" id="deltat"></span></div></div>' : "") +
      '<div class="comp" id="comp"></div>' +
      (c.show_bmi && c.bmi_entity ? `<div class="bmi" id="bmi" ${btn(c.bmi_entity)} hidden><div class="rowhead"><span class="rlab">${t("bmi")}</span>` +
        `<span class="rval" id="bmival"></span><span class="rzone" id="bmicat"></span></div>` +
        `<div class="bandwrap"><div class="band">${segs}<div class="marker" id="marker"></div></div><div class="ticks">${ticks}</div></div></div>` : "") +
      "</div></div>" +
      (water || age ? '<div class="xrow" id="xrow">' +
        (water ? `<div class="xit water" id="xw" ${btn(c.water_entity)}><ha-icon icon="mdi:water-percent"></ha-icon><span class="xlab" title="${t("water")}">${t("water")}</span><span class="xval" id="xwater"></span></div>` : "") +
        (age ? `<div class="xit age" id="xa" ${btn(c.metabolic_age_entity)}><ha-icon icon="mdi:cake-variant"></ha-icon><span class="xlab" title="${t("metabolic_age")}">${t("metabolic_age")}</span><span class="xval" id="xage"></span></div>` : "") +
        "</div>" : "") +
      (c.show_energy && c.energy_entity ? '<div class="energy" id="energy" hidden><div class="ehead">' +
        `<span class="etitle" title="${t("energy_title", { n: c.energy_days })}">${t("energy_title", { n: c.energy_days })}</span><span class="eavg" id="eavg"></span></div>` +
        '<div class="echart" id="echart"></div><div class="enodata" id="enodata" hidden></div><div class="tip" id="tip" role="tooltip" hidden></div></div>' : "") +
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
    const energy = this._root().getElementById("energy");
    if (energy) {
      const show = (ev) => {
        const f = ev.target && ev.target.closest ? ev.target.closest(".flame") : null;
        if (f) this._showTip(f);
      };
      const hide = (ev) => {
        const f = ev.target && ev.target.closest ? ev.target.closest(".flame") : null;
        const to = ev.relatedTarget && ev.relatedTarget.closest ? ev.relatedTarget.closest(".flame") : null;
        if (f && to !== f) this._root().getElementById("tip").hidden = true;
      };
      energy.addEventListener("pointerover", show);
      energy.addEventListener("focusin", show);
      energy.addEventListener("pointerout", hide);
      energy.addEventListener("focusout", hide);
    }
  }

  /* The tooltip of a flame, above it and inside the card. */
  _showTip(flame) {
    const root = this._root(), tip = root.getElementById("tip"), box = root.getElementById("energy");
    const text = (this._tips || [])[Number(flame.getAttribute("data-i"))];
    if (!tip || !box || !text) return;
    tip.textContent = text;
    tip.hidden = false;
    const b = box.getBoundingClientRect(), f = flame.getBoundingClientRect(), w = tip.offsetWidth;
    const x = Math.max(w / 2, Math.min(b.width - w / 2, f.left + f.width / 2 - b.left));
    tip.style.left = x.toFixed(1) + "px";
    tip.style.top = (f.top - b.top + 4).toFixed(1) + "px";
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
    this._sig = null;
  }

  /* The bounding box of an SVG path, measured off-screen. */
  _measure(path) {
    const root = this._root();
    const svg = document.createElementNS(BFC_SVGNS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden;";
    const p = document.createElementNS(BFC_SVGNS, "path");
    p.setAttribute("d", path);
    svg.appendChild(p);
    root.appendChild(svg);
    try {
      const b = p.getBBox();
      return b && b.width > 0 && b.height > 0 ? [b.x, b.y, b.width, b.height] : null;
    } catch (e) {
      return null;
    } finally {
      svg.remove();
    }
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

  /* kcal of the last days, from the daily long-term statistics; once an hour
   (the recorder compiles the statistics every hour). */
  async _fetchEnergy(c) {
    const hass = this._hass;
    if (!c.show_energy || !c.energy_entity || !bfcState(hass, c.energy_entity) || typeof hass.callWS !== "function") return;
    const zone = bfcServerZone(hass), now = Date.now(), unit = bfcUnit(hass, c.energy_entity);
    const key = [c.energy_entity, c.energy_days, zone, unit, Math.floor(now / BFC_HOUR)].join("|");
    if (key === this._energyKey) return;
    this._energyKey = key;
    const req = bfcEnergyRequest(c.energy_entity, c.energy_days, now, zone);
    let days = null;
    try {
      const res = await hass.callWS(req.msg);
      days = bfcEnergyDays(res && res[c.energy_entity], req.slots, zone, unit);
    } catch (e) {
      days = null;
    }
    if (this._energyKey !== key) return;
    this._energy = { days };
    this._sig = null;
    this._update(this._c);
  }

  _update(c) {
    const hass = this._hass, root = this._root();
    if (!hass || !c || !c.weight_entity || !root.getElementById("svg") || !this._fig) return;
    const now = Date.now();
    const m = bfcModel(hass, c, c.change_entity ? null : this._past, now);
    const when = m.lastMs ? bfcWhen(hass, m.lang, m.lastMs, now) : "";
    const energy = c.show_energy && c.energy_entity && bfcState(hass, c.energy_entity) ? this._energy : null;
    const sig = JSON.stringify([m.title, m.total, m.unit, m.parts, m.delta, m.water, m.age, m.bmi, m.score, m.bmr, when,
      energy && energy.days, this._fig.box, this._fig.path.length]);
    if (sig === this._sig) return;
    this._sig = sig;
    const lang = m.lang;
    const $ = (id) => root.getElementById(id);
    const fmt = (v, d) => bfcFormat(hass, v, d);
    $("title").textContent = m.title;
    $("title").title = m.title;
    const sub = $("hsub");
    if (sub) {
      sub.hidden = !when;
      $("hsubt").textContent = when;
      sub.title = when;
    }
    const score = $("score");
    if (score) {
      score.hidden = !m.score;
      if (m.score) {
        $("ring").innerHTML = bfcRingSvg(hass, m.score.value);
        score.setAttribute("aria-label", bfcT(lang, "body_score") + " " + fmt(Math.round(m.score.value), 0));
      }
    }
    $("tot").innerHTML = bfcEsc(fmt(m.total, m.decimals)) + '<span class="u">' + bfcEsc(m.unit) + "</span>";
    const delta = $("delta");
    if (delta) {
      delta.hidden = m.delta === null;
      if (m.delta !== null) {
        let icon = "mdi:trending-neutral", col = "var(--secondary-text-color)";
        if (m.delta > 0.05) { icon = "mdi:trending-up"; col = "var(--red-color, #f44336)"; }
        else if (m.delta < -0.05) { icon = "mdi:trending-down"; col = "var(--green-color, #4caf50)"; }
        $("deltaico").setAttribute("icon", icon);
        delta.style.color = col;
        const value = bfcSigned(hass, m.delta, 1) + " " + m.unit;
        const tpl = bfcT(lang, c.change_days === 1 ? "change_chip_one" : "change_chip", { n: c.change_days });
        const at = tpl.indexOf("{value}");
        const before = at >= 0 ? tpl.slice(0, at) : "", after = at >= 0 ? tpl.slice(at + 7) : " " + tpl;
        $("deltav").textContent = before + value;
        $("deltat").textContent = after;
      }
    }
    const rows = m.parts.filter((p) => p.mass !== null);
    $("comp").hidden = !rows.length;
    $("comp").innerHTML = rows.map((p) => '<div class="crow" data-part="' + p.key + '" data-entity="' + bfcEsc(p.entity) + '" tabindex="0" role="button">' +
      '<i style="background:' + bfcEsc(p.color) + '"></i><span class="cn" title="' + bfcEsc(p.name) + '">' + bfcEsc(p.name) + "</span>" +
      '<span class="cv">' + bfcEsc(fmt(p.mass, m.decimals)) + "<small> " + bfcEsc(m.unit) + "</small></span>" +
      '<span class="cp">' + bfcEsc(fmt(Math.round(p.frac * 100), 0) + "%") + "</span></div>").join("");
    const svg = $("svg");
    svg.setAttribute("viewBox", bfcFigureBox(this._fig.box).map((v) => +v.toFixed(3)).join(" "));
    svg.innerHTML = bfcFigureSvg(hass, m, this._fig);
    svg.setAttribute("aria-label", bfcFigureLabel(hass, m));
    const bmi = $("bmi");
    if (bmi) {
      bmi.hidden = !m.bmi;
      if (m.bmi) {
        const zone = BFC_BMI_ZONES[m.bmi.zone], cat = bfcT(lang, zone.key);
        const [lo, hi] = BFC_BMI_SCALE;
        $("bmival").textContent = fmt(m.bmi.value, 1);
        $("bmival").style.color = zone.color;
        $("bmicat").textContent = cat;
        $("bmicat").title = cat;
        $("bmicat").style.color = zone.color;
        const marker = $("marker");
        marker.style.left = (Math.max(0, Math.min(1, (m.bmi.value - lo) / (hi - lo))) * 100).toFixed(2) + "%";
        marker.style.background = zone.color;
      }
    }
    const xw = $("xw"), xa = $("xa");
    if (xw) {
      xw.hidden = !m.water;
      if (m.water) $("xwater").innerHTML = bfcEsc(fmt(m.water.value, 1)) + "<small>%</small>";
    }
    if (xa) {
      xa.hidden = !m.age;
      if (m.age) $("xage").textContent = bfcT(lang, "years", { n: fmt(Math.round(m.age.value), 0) });
    }
    if ($("xrow")) {
      const shown = [xw, xa].filter((x) => x && !x.hidden).length;
      $("xrow").hidden = !shown;
      $("xrow").classList.toggle("one", shown === 1);
    }
    const box = $("energy");
    if (box) {
      box.hidden = !energy;
      if (energy) {
        const days = energy.days || [];
        const enough = days.filter((d) => d.kcal !== null).length >= 2;
        $("enodata").hidden = enough;
        $("enodata").textContent = bfcT(lang, "energy_no_data");
        $("echart").hidden = !enough;
        $("tip").hidden = true;
        const avg = enough ? bfcEnergyAverage(days) : null;
        $("eavg").textContent = avg === null ? "" : bfcT(lang, "energy_average", { value: fmt(avg, 0) });
        $("eavg").title = avg === null ? "" : bfcT(lang, "energy_average_title", { value: fmt(avg, 0) });
        if (enough) {
          const chart = bfcEnergySvg(hass, lang, days, m.bmr, { energy: c.energy_entity, bmr: c.bmr_entity });
          this._tips = chart.tips;
          $("echart").innerHTML = chart.svg;
        } else {
          this._tips = [];
          $("echart").innerHTML = "";
        }
      }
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
      { name: "change_days", selector: { number: { min: 1, max: 365, mode: "box" } } },
      { name: "energy_days", selector: { number: { min: 3, max: 14, mode: "box" } } }
    ] },
    { type: "grid", name: "", schema: [
      { name: "show_change", selector: { boolean: {} } },
      { name: "show_details", selector: { boolean: {} } },
      { name: "show_bmi", selector: { boolean: {} } },
      { name: "show_body_score", selector: { boolean: {} } },
      { name: "show_energy", selector: { boolean: {} } }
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
      { name: "body_score_entity", selector: sensor },
      { name: "last_entity", selector: sensor },
      { name: "energy_entity", selector: sensor },
      { name: "bmr_entity", selector: sensor }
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
    for (const k of BFC_FOUND) if (out[k + "_entity"] && out[k + "_entity"] === found[k]) delete out[k + "_entity"];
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
      energy_days: shown.energy_days, show_change: shown.show_change, show_details: shown.show_details, show_bmi: shown.show_bmi,
      show_body_score: shown.show_body_score, show_energy: shown.show_energy,
      figure_image: this._config.figure_image, figure_icon: this._config.figure_icon,
      change_entity: this._config.change_entity
    };
    for (const k of ["weight"].concat(BFC_FOUND)) data[k + "_entity"] = shown[k + "_entity"] || undefined;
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
    description: BFC_I18N.en.card_description,
    preview: true,
    documentationURL: BFC_REPO_URL
  });
  console.info("%c BODY-FIGURE-CARD %c v" + BFC_VERSION + " ",
    "background:#26a69a;color:#fff;border-radius:4px 0 0 4px;padding:2px 6px",
    "background:#444;color:#fff;border-radius:0 4px 4px 0;padding:2px 6px");
}
