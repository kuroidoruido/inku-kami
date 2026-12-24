# Spec Delta

## Purpose

Expose the test suite's line coverage on the README's badge row, fed by a committed
`badges/coverage.json` that CI regenerates on pushes to main.

## MODIFIED Requirements

### Requirement: README displays the translations badge

The system SHALL display each locale's translation completion in the README's badge row through shields.io dynamic JSON badges reading the committed `badges/translations.json` via its raw.githubusercontent.com URL (the JSON itself is produced by the i18n pipeline — see the i18n spec; it reports state only and never gates CI). The badge row SHALL also display the line-coverage percentage through a shields.io dynamic JSON badge reading the committed `badges/coverage.json` via its raw.githubusercontent.com URL (same URL pattern as the translations badges, label `coverage`, query `$.lines`; the JSON is produced by the CI coverage-badge job from `coverage/coverage-summary.json` — it reports state only; the CI gate on coverage is the ratchet in the workflow, not the badge).

#### Scenario: Badge shows the real percentage

- **WHEN** `badges/translations.json` holds `"en": 97`
- **THEN** the README badge row renders "en 97%" (and "fr 100%")

#### Scenario: Badge shows the measured line coverage

- **WHEN** `badges/coverage.json` holds `"lines": 79.59`
- **THEN** the README badge row renders "coverage 79.59%"
