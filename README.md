# Body Figure Card

[![HACS Default](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/default)
[![GitHub release](https://img.shields.io/github/v/release/artech-lab/body-figure-card)](https://github.com/artech-lab/body-figure-card/releases)
[![Validate](https://github.com/artech-lab/body-figure-card/actions/workflows/validate.yml/badge.svg)](https://github.com/artech-lab/body-figure-card/actions/workflows/validate.yml)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](LICENSE)

**English** | [Italiano](README.it.md)

A Home Assistant dashboard card for smart scales: your **body composition** drawn as coloured bands inside a
human silhouette, the **weight** with its **change over the last 7 days**, muscle, fat and bone in kg and %,
the **BMI** on the WHO scale, **body water**, **metabolic age**, the **body score** and the **energy you burned**
in the last days, one flame per day.

Add it and it works: it finds your scale by itself (Bodymiscale, Withings and most scale integrations) and the
calories burned counted by your phone (Health Connect). No YAML, no helpers, no restarts.

<img src="https://raw.githubusercontent.com/artech-lab/body-figure-card/main/images/preview.png" alt="The card with demo data: English with the dark theme, Italian with the light theme" width="760">

<sub>Screenshots made with fictional demo data.</sub>

## Features

- **Zero configuration**: the weight sensor and the body composition sensors of the same device are found
  automatically, in any language. With more people on the scale, pick the weight sensor of each person in
  the visual editor: the other sensors follow.
- **Silhouette with bands**: muscle, fat and bone from the feet up, then the rest of the weight, in the
  proportions of your last measurement; next to it the same parts in kg and %.
- **Weight change** over the last 7 days (or any number of days), from the long-term statistics of Home
  Assistant: exact even after months, and nothing to create.
- **BMI** on a bar with the five WHO bands, **body water**, **metabolic age**, **body score** (a ring from 0 to
  100) and the time of the last measurement.
- **Energy burned**: one flame per day for the last 7 days (3 to 14), filled up to the kcal of the day: light
  amber up to your basal metabolism (the energy spent at rest), orange above it (the activity).
- **Everything is clickable**: every value, band, row and flame opens the more-info dialog of its sensor, with
  the mouse or the keyboard.
- **Your own silhouette**: any PNG (traced in the browser) or MDI icon can replace the built-in one.
- **Units**: kg, lb or st as your weight sensor reports them; body composition sensors in % or in any mass
  unit.
- **English and Italian**, following the language and number format of your Home Assistant profile.
- **Native look**: theme colours, light and dark mode, sections layout, a narrow layout for small columns, a
  visual editor for every option.

## Requirements

- Home Assistant 2024.8 or newer.
- A weight sensor (`kg`, `lb` or `st`). The card gets richer with the body composition sensors of the same
  device: muscle, fat, bone, water, BMI, metabolic age, time of the last measurement.
  - **Xiaomi Mi Body Composition Scale** and other scales with impedance: the
    [Bodymiscale](https://github.com/dckiller51/bodymiscale) integration computes all of them, and the card
    uses every sensor it creates.
  - **Withings**: weight, fat ratio, muscle mass, bone mass and hydration of the Withings integration.
  - **Any other integration** (Renpho, Etekcity, Garmin, Fitdays, ESPHome...): sensors with *muscle*, *fat*,
    *bone*, *water* or *BMI* in their name are recognized; otherwise pick them in the editor.
- For the weight change, the weight sensor needs a `state_class` (it has one in almost every integration),
  so that Home Assistant keeps its long-term statistics.
- Optional, for the energy section: a sensor with the **total calories burned**, cumulative (`kcal`,
  `state_class: total_increasing`), on any device: for example *Total calories burned* of the Health Connect
  integration on an Android phone. The basal metabolism of Bodymiscale draws the line between rest and
  activity.

## Installation

### HACS (recommended)

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=artech-lab&repository=body-figure-card&category=plugin)

1. Click the button above, or open HACS (*Marketplace* from Home Assistant 2026.11) and search for
   **Body Figure Card** (no custom repository needed: the card is in the HACS default store).
2. Download it. HACS adds the dashboard resource by itself.
3. Reload the browser page.

### Manual

1. Download `body-figure-card.js` from the [latest release](https://github.com/artech-lab/body-figure-card/releases/latest)
   and copy it to `/config/www/`.
2. *Settings → Dashboards → ⋮ → Resources → Add resource*: URL `/local/body-figure-card.js`, type
   **JavaScript module**.
3. Reload the browser page.

## Usage

In a dashboard: *Edit → Add card → Body Figure Card*. Nothing else is needed:

```yaml
type: custom:body-figure-card
```

Every value opens the more-info dialog (history and details) of its sensor: the weight, the change, every band
of the silhouette and every row of the composition (the rest of the weight opens the weight), the BMI, water,
metabolic age, body score, the time of the last measurement, every flame (the calories sensor) and the label of
the basal line (the basal metabolism). With the keyboard they are reachable with Tab and open with Enter or
Space. Hovering or focusing a flame shows the day, its kcal and the kcal of the activity.

The card hides what it cannot show: a sensor that is missing, `unknown` or `unavailable` hides its row or tile.
In a narrow card the silhouette and the weight get a little smaller; below about 310 pixels of width the silhouette
moves above the values.

### How the sensors are found

1. **Weight**: among the sensors in a mass unit called *weight* (also *peso*, *poids*, *Gewicht*) or with the
   `weight` device class, the one whose device has the most body composition sensors; Bodymiscale first.
   Goals, ideal weight, lean mass, fat-free mass and trend sensors are skipped.
2. **The rest**, on the same device as the weight sensor: muscle, fat, bone (in % or in a mass unit), water
   (%, mass or litres), BMI, metabolic age, body score, basal metabolism (in kcal, with a value) and a
   timestamp sensor with the time of the last measurement. Visceral fat, skeletal muscle, intra- and
   extracellular water are not taken for the body composition.
3. **Calories**, on any device (Health Connect is on the phone, not on the scale): a cumulative sensor in kcal
   (`state_class` `total_increasing` or `total`) called *total calories*, *calories burned* or *total energy*
   (also *calorie totali*). Active, basal and resting calories are skipped; with more than one, the most
   recently updated wins.

Hidden sensors are skipped. Any sensor can be set by hand in the editor; the editor saves only the sensors you
change, so the card keeps following your scale.

### How the bands are drawn

Each part is converted to the unit of the weight (a percentage of the weight, or a mass in any unit) and drawn
as a band whose height is its share of the weight, from the feet up: muscle, fat, bone, then **Other** (the
weight that is left, when it is at least 0.5%). With Bodymiscale muscle, fat and bone add up to the whole
weight, so *Other* does not appear. The rows next to the silhouette give the same parts in kg and %.

### The weight change

The card reads the hourly long-term statistics of the weight sensor around the moment 7 days ago
(`change_days`) and shows the difference with the current weight, green when it went down and red when it went
up. Statistics are kept for ever by Home Assistant, so the change is right whatever the recorder keeps and
whenever you weighed yourself. If the weight sensor has no statistics (no `state_class`), the change is not
shown; you can give a sensor of your own with `change_entity`.

### The energy burned

The card reads the daily long-term statistics (the `change` of every day) of the calories sensor for the last
7 days (`energy_days`, 3 to 14), today included as the day so far, with the days of the time zone of your Home
Assistant server. Every flame is filled from the bottom on a scale common to all days (from 1,200 kcal, or less
when a day or the basal metabolism is lower, to 4,000 kcal, or more when a day is higher): light amber up to the
basal metabolism, an orange gradient above it. A dashed line marks the basal metabolism; the highest day has its
value in bold red; today is half transparent with a dashed outline. The average in the header counts only the
complete days. Without a basal metabolism sensor there is no line and a single colour. With less than two days
of statistics the card says so instead of drawing the flames.

### Body score and metabolic age

Body score and metabolic age are proprietary estimates of the scale and its app (for example Zepp Life, as
computed by Bodymiscale), not clinical measurements.

## Configuration

Every option is optional and available in the visual editor.

| Option | Default | Description |
| --- | --- | --- |
| `title` | name of the person, else "Body composition" (localized) | Card title. Without a title the card uses the name of the Bodymiscale person of the weight sensor. |
| `icon` | `mdi:human-handsup` | Header icon. |
| `weight_entity` | found automatically | Weight sensor. The other sensors are looked for on its device. |
| `decimals` | `1` | Decimals of weights (0–3). |
| `change_days` | `7` | Days of the weight change (1–365). |
| `energy_days` | `7` | Days of the energy chart (3–14). |
| `show_change` | `true` | Weight change under the weight. |
| `show_details` | `true` | Water and metabolic age. |
| `show_bmi` | `true` | BMI bar. |
| `show_body_score` | `true` | Body score ring in the header. |
| `show_energy` | `true` | Energy burned section. |
| `muscle_entity`, `fat_entity`, `bone_entity` | found automatically | Body composition sensors, in % or in a mass unit. |
| `muscle_name`, `fat_name`, `bone_name`, `other_name` | Muscle, Fat, Bone, Other (localized) | Names of the parts. |
| `muscle_color`, `fat_color`, `bone_color`, `other_color` | `#26a69a`, `#ff8a65`, `#90a4ae`, `#607d8b` | Colours of the bands (any CSS colour). |
| `water_entity` | found automatically | Body water, in %, in a mass unit or in litres. |
| `metabolic_age_entity` | found automatically | Metabolic age in years. |
| `bmi_entity` | found automatically | BMI. |
| `body_score_entity` | found automatically | Body score (0–100). |
| `last_entity` | found automatically | Timestamp sensor with the time of the last measurement. |
| `energy_entity` | found automatically | Cumulative sensor of the total calories burned (kcal). |
| `bmr_entity` | found automatically | Basal metabolism (kcal per day). |
| `change_entity` | none | A sensor with the weight change, used instead of the statistics. |
| `figure_image` | none | URL of an image to use as silhouette (see below). |
| `figure_icon` | none | MDI icon to use as silhouette when there is no image, e.g. `mdi:human-female`. |

See [`examples/`](examples) for a full configuration.

### Your own silhouette

`figure_image` takes the URL of any image: a PNG with a transparent background, or a dark figure on a light
background (or a light one on a dark background). The card traces its outline in the browser, at 512 pixels,
and uses it as the silhouette; holes are kept. Put the image in `/config/www/` and use `/local/name.png`. Images
on other sites work only if the site allows it (CORS); if the image cannot be loaded, the browser console says
so and the built-in silhouette stays.

### Options of the earlier inline version

If you used the card as an inline resource before it was published, its configuration keeps working:
`total_entity`, `seg1_*` (muscle), `seg2_*` (fat), `seg3_*` (bone), `rest_*` and `age_entity` are read as the new
options; `unit` and `seg*_is_percent` are no longer needed (units come from the sensors). Open the visual editor
and change any option once to save the configuration with the new names. To use the new built-in silhouette,
remove `figure_image`.

## BMI categories

The category follows the World Health Organization classification for adults [1]:

| BMI | Category |
| --- | --- |
| below 18.5 | Underweight |
| 18.5 – 24.9 | Normal weight |
| 25 – 29.9 | Overweight (pre-obesity) |
| 30 – 34.9 | Obesity class I |
| 35 – 39.9 | Obesity class II |
| 40 and above | Obesity class III |

The bar goes from 15 to 40 with one band per category up to class II.

BMI does not tell muscle from fat and these categories are not meant for children, teenagers, pregnant women
or athletes.

## Languages

English and Italian, for the card and the visual editor. The language follows the Home Assistant profile
(regional variants such as `it-CH` use their language); any other language falls back to English. Numbers,
dates and times follow the language, the number format and the time format (12 or 24 hours) of the profile.

To add a language, copy the `en` block of `BFC_I18N` in [`dist/body-figure-card.js`](dist/body-figure-card.js),
translate the strings and open a pull request: the unit tests check that every key and placeholder (`{n}`,
`{value}`...) is present. Write accented letters and symbols as they are, no escapes needed: the file is UTF-8.
Longer texts are fine: labels are shortened with an ellipsis (the full text is in the tooltip), values never.

## Troubleshooting

- **"No weight sensor found"** — the card found no sensor in kg, lb or st that looks like a weight. Pick it
  in the editor.
- **A part is missing or wrong** — pick its sensor in the editor (*Body composition*). Body composition sensors
  must be in % or in a mass unit.
- **No weight change** — the weight sensor needs a `state_class` and some history: the first value appears
  once Home Assistant has statistics from `change_days` days ago. Check the sensor in *Developer tools →
  Statistics*.
- **No energy section, or "Not enough data yet"** — the calories sensor must be cumulative in kcal with a
  `state_class`; pick it in the editor (*Other sensors*) if it was not found. The chart needs the statistics of
  at least two days.
- **The custom image is not used** — open the browser console (F12): a line starting with
  `BODY-FIGURE-CARD: could not trace` gives the reason (usually a wrong URL or a site without CORS).
- **The card is not in the card picker** — reload the browser page with a cleared cache after installing or
  updating.
- **Two copies loaded** — the browser console warns when the card is loaded twice (for example an earlier
  inline resource and HACS): keep only `/hacsfiles/body-figure-card/body-figure-card.js`.

## Development

```bash
npm test             # unit tests of discovery, units, statistics, energy, tracer, translations and encoding (Node 20+)
npm install && npx playwright install chromium   # once, for the commands below
npm run test:e2e     # browser tests with a simulated Home Assistant
npm run screenshots  # regenerates the images in images/ with demo data
npm run figure       # traces assets/figure.png again into the built-in silhouette
```

## Disclaimer

This card shows the values your scale, your phone and their integrations compute; it is not a medical device and
does not give medical advice. Body composition from home scales is an estimate; body score and metabolic age are
proprietary estimates of the scale or its app (Zepp Life), not clinical measurements. Bodymiscale, Withings and other product
names belong to their respective owners; this project is not affiliated with them.

## References

1. World Health Organization. *Obesity: preventing and managing the global epidemic. Report of a WHO
   consultation.* WHO Technical Report Series 894, Geneva, 2000. [PMID 11234459](https://pubmed.ncbi.nlm.nih.gov/11234459/)

## License

Copyright © 2026 The body-figure-card contributors. Released under the
[GNU General Public License v3.0 or later](LICENSE). The built-in silhouette (`assets/figure.png`) is part of
the project and is released under the same license.
