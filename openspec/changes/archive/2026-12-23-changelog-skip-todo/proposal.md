# Proposal

## Why

The GitHub release changelog (generated in `.github/workflows/ci.yml`, job `release`) lists every commit subject of the release range — including `chore(todo): update` commits that only touch the owner's personal `TODO.md`. Those commits are noise for users reading the release notes.

## What Changes

- One line in `.github/workflows/ci.yml`: the changelog's `git log` gains the pathspec `-- . ':(exclude)TODO.md'`, so a commit is listed only if it touches something OTHER than `TODO.md`.
- Semantics (verified against the repo history): a commit touching ONLY `TODO.md` is excluded; a commit touching `TODO.md` plus any other path stays. The content of `TODO.md` is never read — only its path is referenced.

## Capabilities

### Added Capabilities

- `release-changelog`: the release changelog generation and its commit filtering (delta in `specs/release-changelog/spec.md`).

## Impact

- `.github/workflows/ci.yml` (one line). No app code, no tests in the app; verified locally with `git log` pathspec checks on the real history.
