# release-changelog Specification

## Purpose

Generate the GitHub release changelog from the release range's commits, excluding commits that only touch the owner's personal TODO.md.

## Requirements

### Requirement: Release changelog excludes TODO.md-only commits

The system SHALL generate the release changelog (`.github/workflows/ci.yml`, job `release`) from `git log --format='%s' "$RANGE" -- . ':(exclude)TODO.md'`: a commit SHALL be listed only if it touches at least one path OTHER than `TODO.md`. A commit touching `TODO.md` together with any other file SHALL still be listed. The content of `TODO.md` SHALL never be read — only its path is used.

#### Scenario: TODO-only commit is excluded

- **WHEN** the release range contains `chore(todo): update` touching only `TODO.md`
- **THEN** it does not appear in the changelog

#### Scenario: Commit touching TODO.md and code stays

- **WHEN** a `feat(…)` commit touches `TODO.md` and `src/…`
- **THEN** it appears in the changelog (under its conventional-commit group)

#### Scenario: No previous release

- **WHEN** there is no previous release, the range is the whole history up to the tag
- **THEN** the same pathspec filter applies to that full range
