# Design

## Decision

Publish the Vitest HTML coverage report to GitHub Pages (branch `gh-pages`) from the existing
`coverage-badge` CI job, and make the README's coverage badge a link to
`https://kuroidoruido.github.io/inku-kami/coverage/`.

## Approach

1. `vitest.config.mts` (root `test.coverage`): `reporter: ['json-summary', 'text', 'html']` →
   `coverage/index.html` + assets.
2. CI `coverage-badge` job, after `npm run test:coverage`:
   - keep the existing step that regenerates `badges/coverage.json` and commits it to main with
     `[skip ci]` (badge value source, no loop);
   - add a step publishing `./coverage` to branch `gh-pages` with
     `peaceiris/actions-gh-pages@v4` (`github_token: ${{ secrets.GITHUB_TOKEN }}`,
     `publish_branch: gh-pages`). The gh-pages push is a Pages deploy, NOT a main push, so it
     must NOT carry `[skip ci]` concerns — it does trigger workflows only on main pushes anyway.
3. `README.md`: wrap the badge:
   `[<img coverage badge>] (https://kuroidoruido.github.io/inku-kami/coverage/)` — markdown
   image inside a link; renders clickable on GitHub and in Komi Store.
4. Owner one-time setup: repo Settings → Pages → Source: "Deploy from a branch" → `gh-pages`.

## Alternatives considered

- Link the badge to the Actions workflow runs page: zero infra but shows logs, not the report —
  rejected, the user explicitly wants the report on click.
- Commit the HTML report into the repo (`docs/coverage/`): GitHub renders .html as code, and the
  repo would grow every run — rejected.
- raw.githack / jsdelivr viewer over a committed report: extra third-party dependency — rejected.

## Notes / risks

- `coverage/` must stay out of git on main (it is generated); ensure `.gitignore` covers it.
- Until Pages is enabled, the link 404s — acceptable transient state, documented in the
  proposal; the badge percentage keeps working via `badges/coverage.json`.
- The gh-pages publish step needs `permissions: contents: write` on the job (GITHUB_TOKEN default
  for same-repo Pages deploy).
