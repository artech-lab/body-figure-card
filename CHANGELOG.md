# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.0.1] - 2026-12-29

### Changed

- The silhouette stays beside the values in narrow cards, such as a section on a phone: it moves above them only
  below about 310 px of card width (it was about 390 px). Between the two, the silhouette, the weight and the
  spacing are a little smaller.

## [2.0.0] - 2026-12-19

A new layout in the style of the Home Assistant cards. Existing configurations keep working.

### Changed

- New layout: header with the name of the person (the Bodymiscale person when there is no `title`), the time
  of the last measurement ("Weighed today at 14:02") and the body score; next to the silhouette the weight in
  large type, the change as a chip ("−0.6 kg in 7 days") and one row per part with kg and %.
- BMI on a bar from 15 to 40 with the WHO bands and a marker, value and category in the colour of the band; the
  categories now include obesity class II (35) and III (40).
- Water and metabolic age in two tiles, with the icons `mdi:water-percent` and `mdi:cake-variant`.
- Default header icon `mdi:human-handsup`, in a circle in the colour of the muscle.
- Sensors that are missing, `unknown` or `unavailable` hide their row or tile instead of showing `--`.
- Below about 360 px of width the silhouette moves above the values; the size in the sections view follows the
  sections shown.
- Times, dates and numbers follow the language, number format and time format (12/24 h) of the profile; the
  short values of the chart use the compact notation of the language.
- The card source is now UTF-8: accented letters and symbols are written as they are, which makes translations
  easier (the strings are the same at runtime). `tests/check-encoding.mjs` replaces the ASCII check in the tests
  and CI: it rejects invalid UTF-8, a BOM, CRLF, bidirectional, zero-width and control characters and
  non-standard spaces. `.editorconfig` and `.gitattributes` keep UTF-8 and LF.

### Added

- Body score ring (0–100, orange, yellow-green or green): `body_score_entity`, `show_body_score`.
- Energy burned in the last 7 days (`energy_days`, 3–14): one flame per day filled up to the kcal of the day,
  light amber up to the basal metabolism and orange above it, the dashed basal line, the highest day in red, the
  average of the complete days and a tooltip per day. Data from the daily long-term statistics of a cumulative
  calories sensor (`energy_entity`, found on any device, e.g. Health Connect) and the basal metabolism
  (`bmr_entity`); `show_energy`.
- Everything is clickable: weight, change, every band and row of the composition, BMI, water, metabolic age,
  body score, time of the last measurement, every flame and the basal line open the more-info dialog of their
  sensor, with the mouse or with Enter and Space.
- Discovery of the body score and the basal metabolism on the device of the weight, and of the total calories
  on any device (active, basal and resting calories skipped, the most recently updated first).

### Removed

- The callouts around the silhouette: the rows next to it give the same values.

## [1.0.1] - 2026-12-12

### Changed

- No changes to the card. This release is published after the repository checks passed, as required to
  list the card in the HACS default store.

## [1.0.0] - 2026-11-29

First public release.

### Added

- Card for smart scales: muscle, fat and bone (and the rest of the weight) drawn as coloured bands inside a
  human silhouette, each with a callout in kg and %; weight, weight change, body water, metabolic age, BMI with
  the WHO category and time of the last measurement.
- Zero configuration: the weight sensor is found automatically (Bodymiscale first, then the device with the
  most body composition sensors) and the other sensors on its device, in any language and unit (kg, lb, st,
  %, litres).
- Weight change over the last 7 days (`change_days`) from the hourly long-term statistics of the weight
  sensor: no helpers to create; `change_entity` can still give a sensor of your own.
- Built-in silhouette, and any PNG (`figure_image`, traced in the browser, holes kept) or MDI icon
  (`figure_icon`) as an alternative. The tracer of the earlier separate "Body Figure Tracer" resource is part
  of the card.
- Callouts that never overlap and move to the side where the body is; tap or Enter opens the history of each
  sensor.
- English and Italian, numbers in the format of the Home Assistant profile; visual editor that saves only the
  options you change.

### Changed

- Compared with the earlier inline version: options renamed (`total_entity` → `weight_entity`,
  `seg1/2/3_*` → `muscle/fat/bone_*`, `rest_*` → `other_*`, `age_entity` → `metabolic_age_entity`); the old
  names are still read and the editor renames them. `unit` and `seg*_is_percent` are no longer needed: units
  come from the sensors.

[Unreleased]: https://github.com/artech-lab/body-figure-card/compare/v2.0.1...HEAD
[2.0.1]: https://github.com/artech-lab/body-figure-card/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/artech-lab/body-figure-card/compare/v1.0.1...v2.0.0
[1.0.1]: https://github.com/artech-lab/body-figure-card/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/artech-lab/body-figure-card/releases/tag/v1.0.0
