# Tasks

## 1. Write the planning artifacts

- [x] 1.1 Write `proposal.md` (why + the nine new capabilities)
- [x] 1.2 Write the spec delta `specs/pal-format/spec.md` (PAL file format, grammar, transitions, year selection)
- [x] 1.3 Write the spec delta `specs/pal-editing/spec.md` (add/move/reorder/edit/copy, optimistic updates)
- [x] 1.4 Write the spec delta `specs/git-sync/spec.md` (secrets, clone, sync flow, write scheduler, commit messages)
- [x] 1.5 Write the spec delta `specs/onboarding/spec.md` (/init, path-missing modal, /init/username, startup redirect)
- [x] 1.6 Write the spec delta `specs/home/spec.md` (greeting, sections, item menu, Voir plus)
- [x] 1.7 Write the spec delta `specs/pal-year/spec.md` (year view, picker, menus, add form, edit modal)
- [x] 1.8 Write the spec delta `specs/settings/spec.md` (profil, implicit tags, colors, sync, about, debug toggle)
- [x] 1.9 Write the spec delta `specs/debug-introspection/spec.md` (tree, commits pagination, pending pseudo-commit, raw config)
- [x] 1.10 Write the spec delta `specs/app-architecture/spec.md` (layering, logging, errors, house style, tests)
- [x] 1.11 Write `design.md` (capability decomposition and sourcing method)

## 2. Verify

- [x] 2.1 Run `openspec validate retro-baseline-specs` and fix any error or warning
- [x] 2.2 Run `openspec status --change retro-baseline-specs` and confirm all artifacts are done
- [x] 2.3 Confirm no project file outside `openspec/changes/retro-baseline-specs/` was modified (`git status`)
- [x] 2.4 Run `npm test` and `npm run typecheck` to confirm the repo is untouched and green

## Workflow follow-up

- After review, archive the change (`openspec archive retro-baseline-specs`) so the deltas become the main specs under `openspec/specs/`.
