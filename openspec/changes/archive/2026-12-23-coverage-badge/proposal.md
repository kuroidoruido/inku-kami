# Proposal

## Why

The CI runs the test suite but nothing measures or reports how much of `src/` those tests
exercise, and the README's badge row shows release/license/platform/translation state but no
coverage state. A line-coverage number, gated in CI as a ratchet and surfaced as a README
badge, makes coverage regressions visible in the PR/pipeline itself and on the project page.

## What Changes

- `@vitest/coverage-v8` (major matching the installed vitest, 5.x) as a devDependency.
- `vitest.config.mts`: root-level `coverage` block — provider `v8`, reporters
  `json-summary` + `text`, `include: src/**/*.ts`, excluding `*.test.ts` and `**/generated/**`
  (Vitest reads coverage options at the root only; they activate solely with `--coverage`).
- `package.json`: `"test:coverage": "vitest run --project node --coverage"`.
- `.github/workflows/ci.yml`:
  - `test` job gains `COVERAGE_THRESHOLD` env (the current measured lines %, ratchet-only)
    and runs `npm run test:coverage`, failing when `coverage/coverage-summary.json`'s
    `total.lines.pct` drops below the threshold.
  - New `coverage-badge` job, same pattern as `translations-badge`: on push to main, run
    coverage, regenerate `badges/coverage.json` (`{"lines": <pct>}`) from
    `coverage/coverage-summary.json`, commit with `[skip ci]` so no CI loop starts.
- `badges/coverage.json`: committed initial value with the measured lines %.
- `README.md`: one more shields.io dynamic JSON badge in the badge row, label `coverage`,
  reading `badges/coverage.json` via raw.githubusercontent.com, `query=$.lines` — same URL
  pattern as the translations badges.
- `openspec/specs/readme/spec.md`: the badge-row requirement gains the coverage badge.

## Semantics

- Coverage is measured on the `node` project only (the `android` device project needs an
  emulator and is not part of `npm test`).
- The threshold is a ratchet: CI fails only when coverage drops BELOW it; it is raised by hand
  when the suite improves. The badge only reports; it never gates CI.
- `[skip ci]` in the badge commit message prevents the badge push from retriggering the
  workflow.

## Out of scope

- `src/**` (no source or test changes), other openspec changes, branch/function coverage
  thresholds (only lines % is gated and badged).
