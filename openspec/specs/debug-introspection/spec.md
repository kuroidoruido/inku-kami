# debug-introspection Specification

## Purpose

Describes the `/debug` screen, reachable from Settings when debug mode is on: the raw tree listing of the repo's target directory, the paginated commit list with local-only markers and the pending pseudo-commit, and the raw config.json source.

## Requirements

### Requirement: Tree listing of the target directory

The system SHALL show the raw `tree`-style listing (├── └── │) of the repo's target directory (rootPath), as a normal tab route with the navigation bar still visible.

#### Scenario: Listing rendered

- **WHEN** the user opens `/debug`
- **THEN** the view shows the tree-like listing of the files under the configured root path

### Requirement: Commits of the target directory, paginated by 10

The system SHALL show a "Commits (n)" section with the commits touching the target directory (short hash + message), 10 at a time, with a "Voir 10 commits de plus" button appending 10 more until the beginning of history.

#### Scenario: Pagination

- **WHEN** the directory has 25 commits and the user taps "Voir 10 commits de plus" twice
- **THEN** 10, then 20, then all 25 commits are shown

### Requirement: Local-only commits marked

The system SHALL show, in orange, the head line of commits that are not on the remote-tracking ref yet, with a `  (local)` suffix after the date.

#### Scenario: Unpushed commit

- **WHEN** a commit exists locally but not on the remote-tracking ref
- **THEN** its head line is orange and carries the `  (local)` suffix

### Requirement: Pending pseudo-commit

The system SHALL show, at the TOP of the commit list, a blue pseudo-commit (hash `------`, date `pending`) with one bold blue line per pending write action when actions are waiting for the debounced commit — exactly the lines of the message the debounced commit will get; multi-line commit messages SHALL be shown in full, one bold line per message line.

#### Scenario: Pending actions visible

- **WHEN** two write actions wait for the debounced commit
- **THEN** the pseudo-commit `------` / `pending` sits at the top with the two action lines in blue

### Requirement: Raw config.json

The system SHALL show a "Config" section with the raw source of `<root>/config.json`, unhighlighted, or "config.json absent" when missing.

#### Scenario: Missing config

- **WHEN** `<root>/config.json` does not exist
- **THEN** the Config section shows "config.json absent"

### Requirement: /debug scroll content ends with the shared bottom padding

The system SHALL give the `/debug` scroll view the shared end-of-scroll bottom padding (`SCROLL_END_PADDING`, 76 pt, from `src/ui/layout.ts`) via `[contentContainerStyle]="{ paddingBottom: SCROLL_END_PADDING }"`, as the other scrollable screens do, so the last line of the config section is never hidden under the navigation bar.

#### Scenario: Long config.json is fully scrollable above the bar

- **WHEN** the config section's raw config.json is taller than the visible area on `/debug`
- **THEN** scrolling to the end shows the last line of the file above the navigation bar, with the 76 pt gap
