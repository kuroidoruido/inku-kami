# Proposal

## Why

The README's coverage badge only shows a percentage. Clicking it should open the actual Vitest
HTML coverage report. The clean way to serve a static report is GitHub Pages from a `gh-pages`
branch, published by CI from the `coverage/` output.

## What Changes

- `vitest.config.mts`: add `'html'` to the coverage reporters (JSON summary stays for the badge).
- `.github/workflows/ci.yml` job `coverage-badge`: after `npm run test:coverage`, publish
  `coverage/` to the `gh-pages` branch (e.g. `peaceiris/actions-gh-pages@v4` with
  `publish_dir: ./coverage`), in addition to the existing `[skip ci]` commit of
  `badges/coverage.json` to main.
- `README.md`: wrap the coverage badge image in a link to
  `https://kuroidoruido.github.io/inku-kami/coverage/` (clickable on GitHub and in Komi Store).
- One-time manual step on GitHub (owner): Settings → Pages → Source = Deploy from a branch →
  `gh-pages`. Until then the link 404s; the badge itself is unaffected.

## Capabilities

### Modified Capabilities

- `readme`: the coverage badge becomes a link to the published coverage report (delta in
  `specs/readme/spec.md`).

## Impact

- `vitest.config.mts`, `.github/workflows/ci.yml`, `README.md`, `openspec/specs/readme/spec.md`
  (delta). No app code; `npm test` / lint / typecheck stay green.
