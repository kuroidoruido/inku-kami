# Tasks

- [x] 1.1 `package.json` + `package-lock.json`: devDependency `@vitest/coverage-v8@^5` (major
      matching installed vitest 5.1.2)
- [x] 1.2 `vitest.config.mts`: root `coverage` block (provider v8, reporters json-summary +
      text, include `src/**/*.ts`, exclude `*.test.ts` and `**/generated/**`)
- [x] 1.3 `package.json` script `test:coverage`: `vitest run --project node --coverage`
- [x] 1.4 Run `npm run test:coverage`; measured line coverage: 79.59% (34 test files passed)
- [x] 1.5 `.github/workflows/ci.yml` `test` job: `COVERAGE_THRESHOLD: "79.59"` env + coverage
      run + ratchet check against `coverage/coverage-summary.json`
- [x] 1.6 `.github/workflows/ci.yml`: new `coverage-badge` job (push to main) regenerating
      `badges/coverage.json` and committing with `[skip ci]`
- [x] 1.7 `badges/coverage.json` committed with `{"lines": 79.59}`
- [x] 1.8 `README.md`: shields.io dynamic JSON coverage badge in the badge row
      (`badges/coverage.json`, label `coverage`, query `$.lines`)
- [x] 1.9 Run `npm test`, `npm run test:coverage`, `npm run typecheck`, `npm run lint` — all
      green
