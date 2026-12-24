# Design

## Coverage measurement

- Provider: `@vitest/coverage-v8`, version major-matched to the installed vitest (5.x).
  V8 coverage needs no instrumentation step and works in the Node project.
- Config lives at the root `test.coverage` in `vitest.config.mts` because Vitest only reads
  coverage options from the root config, not from individual projects. It is inert unless
  `--coverage` is passed: `npm test` stays coverage-free, `npm run test:coverage`
  (`vitest run --project node --coverage`) activates it for the node project.
- Reporters: `json-summary` writes `coverage/coverage-summary.json` (machine-readable, read by
  CI and the badge job); `text` prints the table in the log.
- Scope: `include: src/**/*.ts`, excluding `src/**/*.test.ts` (tests are not production code)
  and `src/**/generated/**` (generated i18n catalogs). Measured lines coverage at the time of
  writing: 79.59%.

## CI gate (ratchet)

- The `test` job declares `COVERAGE_THRESHOLD: "79.59"` in its `env` (top of the job) and, after
  `npm run test:coverage`, reads `total.lines.pct` from `coverage/coverage-summary.json` and
  exits 1 when it is below the threshold. Ratchet-only: the value is raised manually when the
  suite improves; it is never lowered to make a failing run pass.

## Badge pipeline

- New `coverage-badge` job mirrors `translations-badge`: same `needs: gate`, same
  `if: needs.gate.outputs.tagged != 'true' && github.event_name == 'push'` (pushes to main
  only), checkout + setup-node + `npm ci`, then `npm run test:coverage`.
- A step rewrites `badges/coverage.json` as `{"lines": <pct>}` (2-space indent, trailing
  newline) from `coverage/coverage-summary.json`; when the file changed, it is committed as
  `chore(ci): update coverage badge [skip ci]` and pushed. `[skip ci]` prevents the
  regenerate → commit → CI → regenerate loop.
- `badges/coverage.json` is committed initially with the measured value so the README badge
  resolves from the first push.

## README badge

- One shields.io dynamic JSON badge appended to the existing badge row, identical URL pattern
  to the translations badges: `badges/coverage.json` served from
  `raw.githubusercontent.com/kuroidoruido/inku-kami/main/...`, `label=coverage`,
  `query=%24.lines` (`$.lines`).
