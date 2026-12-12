# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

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

[Unreleased]: https://github.com/artech-lab/body-figure-card/compare/v1.0.1...HEAD
[1.0.1]: https://github.com/artech-lab/body-figure-card/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/artech-lab/body-figure-card/releases/tag/v1.0.0
