# git-sync Specification

## Purpose

Defines the git backend of the app: where connection info and secrets live, how the repo is cloned, the canonical sync flow, the local-first write scheduling, and the commit-message conventions.

## Requirements

### Requirement: Secrets live only in the secure store

The system SHALL store the connection info (remote URL, default branch, root path, repo username) under the secure-store key `inku-kami.connection`, and the PAT token separately under `inku-kami.<host>.pat`; the token SHALL never be written to any file, and config.json SHALL only reference the token key.

#### Scenario: Token referenced, not copied

- **WHEN** `<root>/config.json` is written at onboarding
- **THEN** it contains `auth.tokenKey` = `inku-kami.<host>.pat` and no token value

### Requirement: HTTPS-only smart HTTP transport

The system SHALL sync over Smart HTTP(S) only, compatible with GitHub, GitLab, Gitea, Forgejo and any `git http-backend` server; SSH SHALL NOT be supported and credentials embedded in the URL SHALL be refused.

#### Scenario: SSH URL refused

- **WHEN** the user enters `git@github.com:org/repo.git` in the repository URL field
- **THEN** the form rejects it with an inline error

### Requirement: Clone discovers the default branch from the remote HEAD

The system SHALL discover the remote's default branch by matching the `HEAD` oid against the advertised branches (protocol v1) — never hardcoding `main` — and clone with `singleBranch: true`, full (not shallow), into a bare repo in the app sandbox, via a manual init → addRemote → fetch → writeRef → checkout sequence.

#### Scenario: Non-main default branch

- **WHEN** the remote's HEAD points to `refs/heads/trunk`
- **THEN** the clone checks out `trunk` and stores it as the connection's branch

#### Scenario: Empty repo rejected

- **WHEN** the remote advertises no branch
- **THEN** the clone is rejected up front with an explicit "no branch received" detail

### Requirement: Canonical sync flow

The system SHALL perform every sync as `pull --rebase` then `push`; when a push is rejected it SHALL `pull --rebase` and retry once, and a still-rejected push SHALL surface a real-conflict alert to the user.

#### Scenario: Push rejected once

- **WHEN** the push is rejected because the remote moved
- **THEN** the system pulls --rebase, retries the push once, and succeeds without user action

### Requirement: Clone error mapping

The system SHALL map clone failures by cause: 401/403 → authentication failed, 404 → repository not found, DNS/network → server unreachable, invalid URL → dedicated message, anything else → internal error with the underlying message as detail.

#### Scenario: Authentication failure

- **WHEN** the clone fails with a 401
- **THEN** the UI shows "authentication failed" and keeps the form values

### Requirement: Local-first write scheduling

The system SHALL write the PAL file immediately on every write action and only RECORD the action's message; the commit SHALL be debounced 20 seconds after the last action (one commit per burst, message = one line per action), and the push SHALL be debounced 1 minute after the last commit, decoupled from the commit.

#### Scenario: Burst of actions = one commit

- **WHEN** three write actions happen within 20 seconds
- **THEN** a single commit is created whose message lists the three action lines

#### Scenario: Offline commits stay local

- **WHEN** the push fails (network)
- **THEN** the commits stay local and the next flush or startup retries; no change is lost

### Requirement: Flush commits now and pushes once

The system SHALL, on the Sync button, on app hide/close/asleep, and at startup, commit immediately (debounce ignored) with the pending action messages, then run pull --rebase → push once; with nothing pending, no commit SHALL be created (a bare `chore(…): update` is never committed).

#### Scenario: Nothing pending

- **WHEN** a flush runs with no pending action
- **THEN** no commit is created and only pull --rebase → push runs

### Requirement: Commit-message conventions

The system SHALL commit book actions as `<year> - add/move/reorder <title>…` (one line per action, batched per burst), settings changes as `color - update <group> <name>` and `implicit tag - update <tag>`, and the username change as `chore(inku-kami): update username` — or `chore(<rootPath>): update username` when working in a subfolder.

#### Scenario: Username in a subfolder repo

- **WHEN** the root path is `brain/inku` and the username is set
- **THEN** the commit message is `chore(brain/inku): update username`

### Requirement: Startup flush in the background

The system SHALL, at startup when a connection entry exists, go straight to `/home` showing the LOCAL PAL at once, while a flush (commit pending actions now, then pull --rebase → push) runs in parallel in the background; a failure SHALL be only logged, not blocking.

#### Scenario: Startup sync failure

- **WHEN** the background startup flush fails
- **THEN** the failure is only logged and `/home` keeps showing the local PAL; on success the pulled data reloads the shown PAL
