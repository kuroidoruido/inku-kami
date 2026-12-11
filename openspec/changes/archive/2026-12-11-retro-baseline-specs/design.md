# Design

## Context

This change is documentation-only: it produces the OpenSpec baseline of the current system. The behavior being captured already exists and is described in `docs/archi.md`, `docs/navigation.md`, `docs/file-format.md`, `docs/codebase.md`, `AGENTS.md`, and the code under `src/`. See proposal.md — Why.

## Goals / Non-Goals

- **Goals**: one spec delta per cohesive capability, grounded in the docs and verified against the code; valid under `openspec validate`; archivable so the deltas become the main specs in `openspec/specs/`.
- **Non-Goals**: modifying any doc, source file, or config; introducing new behavior; choosing implementation details for future changes.

## Decisions

- **Capability decomposition** — nine flat kebab-case capabilities (`pal-format`, `pal-editing`, `git-sync`, `onboarding`, `home`, `pal-year`, `settings`, `debug-introspection`, `app-architecture`), mirroring the boundaries already used by `docs/` (file format, user journey per screen, architecture). Flat layout because `openspec/specs/` starts empty and the project has no existing spec organization to follow. *Alternative considered*: one catch-all spec — rejected, it would not own related requirements as the system evolves.
- **ADDED-only deltas** — since `openspec/specs/` is empty, every capability is new, so every delta uses `## ADDED Requirements` with a `## Purpose` section; there are no MODIFIED/REMOVED deltas. Archiving will create the nine main specs.
- **Docs as primary source, code as verification** — `docs/navigation.md`, `file-format.md`, `codebase.md` and `archi.md` describe the behavior as it is today; key facts (status transitions, error kinds, debounce values, secure-store keys) were spot-checked against `src/domain/` before writing scenarios. Specs state observable behavior, not internal class names, per the spec format.
- **Spec granularity** — one behavior per requirement, examples and edge cases moved into `#### Scenario:` blocks with WHEN/THEN, so each scenario maps to a potential test.

## Risks / Trade-offs

- [Risk] The docs and the code drift apart over time, making the baseline stale. → Mitigation: this change is a one-time baseline; future changes update the specs through their own deltas, and `npm test` guards the behavior the specs describe.
- [Risk] A spec sentence could be read as prescribing new behavior. → Mitigation: every requirement is phrased as the current observable behavior ("The system SHALL …" describing what exists today), sourced from the docs.

## Migration Plan

None — no code or data changes. After review, `openspec archive retro-baseline-specs` moves the deltas into `openspec/specs/` as the baseline.

## Open Questions

None.
