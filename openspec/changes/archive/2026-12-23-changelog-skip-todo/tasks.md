# Tasks

## 1. CI changelog filter

- [x] 1.1 `.github/workflows/ci.yml`: changelog step `git log --format='%s' "$RANGE" -- . ':(exclude)TODO.md'`
- [x] 1.2 Verify locally on the real history: `git log --format='%s' -20 -- . ':(exclude)TODO.md'` excludes `chore(todo)`-only commits, keeps feat/fix commits that also touched TODO.md; `npm run lint` still green (yaml untouched by biome scope, but run it)

## Workflow follow-up

- After implementation: verify, then archive (new main spec `openspec/specs/release-changelog/spec.md` created from the delta).
