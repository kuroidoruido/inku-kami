# Tasks

- [x] 1.1 `vitest.config.mts`: add `'html'` to coverage reporters (keep `json-summary` + `text`)
- [x] 1.2 `.gitignore`: ensure `coverage/` is ignored on main
- [x] 1.3 CI `coverage-badge` job: add `permissions: contents: write`; after the existing badge step,
      publish `./coverage` to branch `gh-pages` (peaceiris/actions-gh-pages@v4, publish_dir
      `./coverage`, github_token = secrets.GITHUB_TOKEN)
- [x] 1.4 `README.md`: wrap the coverage badge image in a link to
      `https://kuroidoruido.github.io/inku-kami/`
- [x] 1.5 Verify: `npm run test:coverage` produces `coverage/index.html`; lint + typecheck + tests
      green; YAML valide
- [x] 1.6 Note for the owner: enable GitHub Pages (Settings → Pages → branch `gh-pages`) so the
      link resolves
