# Proposal

## Why

The project already has a working, documented application (docs in `docs/`, behavior described in `AGENTS.md`), but `openspec/specs/` is empty, so there is no machine-checkable baseline of what the system does today. Before working with OpenSpec on future changes, we need a retrospective baseline: the current behavior, captured as spec deltas, so that every future change can be expressed as a delta against it. No documentation or code is modified by this change — it only adds OpenSpec artifacts.

## What Changes

- Creates a new change `retro-baseline-specs` containing spec deltas that describe the CURRENT behavior of the app, one spec file per capability (see below). Each delta uses ADDED requirements only (all capabilities are new, since `openspec/specs/` is empty) and will become the main spec when this change is archived.
- Sources of truth for the retro-documentation: `docs/archi.md`, `docs/navigation.md`, `docs/file-format.md`, `docs/codebase.md`, `AGENTS.md`, and the code under `src/` (read-only).
- No source file, doc, or config is modified. `npm test`, `npm run typecheck` and `npm run lint` are unaffected.

## Capabilities

### New Capabilities

- `pal-format`: the PAL file format — file structure, item-line grammar, shortcut normalization, canonical statuses and transition rules, PAL-year selection.
- `pal-editing`: the PAL line edits — add/move/reorder/edit/copy of an item, date-tag rules on transitions, optimistic local updates.
- `git-sync`: git backend — connection storage and secrets, clone, the canonical `commit → pull --rebase → push` sync flow, push-retry, the local-first write scheduler, and commit-message conventions.
- `onboarding`: first-launch flow — `/init` form validation and clone, the path-missing modal, `/init/username`, startup redirect.
- `home`: the `/home` screen — greeting, collapsible sections of the current PAL year, item action menu, Voir plus.
- `pal-year`: the `/pal` screen — full year view, year picker, per-item menu (positions, transitions, reset, copy, edit), add-book form, edit modal.
- `settings`: the `/settings` screen — profile, implicit tags, colors, repo/sync, about, debug-mode toggle.
- `debug-introspection`: the `/debug` screen — repo tree listing, commit pagination, pending pseudo-commit, raw config.json.
- `app-architecture`: cross-cutting rules — hexagonal layering and enforced dependency directions, logging convention, error taxonomy, Angular house style, theming, tests.

### Modified Capabilities

- None — `openspec/specs/` is empty, so every capability above is new.

## Impact

- Only new files under `openspec/changes/retro-baseline-specs/` (proposal, specs, design, tasks). No code, docs, or config changes; no dependency changes; no runtime impact. After review, archiving the change will populate `openspec/specs/` with the baseline.
