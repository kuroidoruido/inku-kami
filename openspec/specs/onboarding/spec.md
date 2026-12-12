# onboarding Specification

## Purpose

Describes the first-launch onboarding journey: the `/init` repository form and its validation, the clone and path check, the path-missing modal, the `/init/username` step, and the startup redirect rule.

## Requirements

### Requirement: Startup redirect

The system SHALL go straight to `/home` when a connection entry exists in the secure store (with a background flush running in parallel, per the git-sync spec), and to `/init` otherwise.

#### Scenario: First launch

- **WHEN** the app starts with no `inku-kami.connection` entry in the secure store
- **THEN** the user lands on `/init`

#### Scenario: Subsequent launch

- **WHEN** the app starts with a connection entry present
- **THEN** the user lands on `/home` showing the local PAL, refreshed after the background sync

### Requirement: `/init` form fields and validation

The system SHALL require a repository URL that parses with scheme `https:` exactly (trailing `/` stripped, embedded credentials refused), a repo username, and a PAT token (password-style input), plus an optional root path normalised without leading/trailing `/` (empty = repo root); invalid input SHALL show inline errors and keep the user on `/init`.

#### Scenario: HTTPS enforced

- **WHEN** the URL is `http://example.com/repo.git` or contains `user:pass@`
- **THEN** the form shows an inline error and does not submit

### Requirement: Clone as the connection check

The system SHALL clone the repo on submit (this clone is the connection check), with the button label showing the current stage ("Connexion au serveur…", "Vérification du chemin…", "Enregistrement de la configuration…"), keeping the form values on failure and showing an error banner mapped by cause.

#### Scenario: Clone failure keeps the form

- **WHEN** the clone fails with a 404
- **THEN** an error banner shows "repository not found" and the form keeps its values

### Requirement: Root path existence check

The system SHALL consider a given root path as existing only when at least one tracked file sits under it (git does not track empty directories); with no path given, the root is `/` and no directory needs to be created.

#### Scenario: Path with tracked files

- **WHEN** the cloned tree has tracked files under the given root path
- **THEN** the flow continues to saving the connection

#### Scenario: Path missing opens the modal

- **WHEN** no tracked file sits under the given root path
- **THEN** the path-missing modal opens over `/init`

### Requirement: Path-missing modal

The system SHALL show a native modal (not a route) stating the path does not exist, offering "Create the path" (continue; the path is created implicitly by the first commit under it) and "Edit repository config" (back on `/init` with the form pre-filled).

#### Scenario: Create the path

- **WHEN** the user taps "Create the path"
- **THEN** the modal closes and the flow continues with this root

### Requirement: Connection saved before init check

The system SHALL save the connection info and token in the secure store, then look at `<root>/config.json`: if it exists with a non-empty `username`, the app SHALL go to `/home`; otherwise to `/init/username`.

#### Scenario: Initialized repo

- **WHEN** `<root>/config.json` exists with a non-empty `username`
- **THEN** the user lands on `/home`

### Requirement: `/init/username` writes config.json and syncs

The system SHALL ask for a display name (required), merge it into `<root>/config.json` with the `auth.tokenKey` reference, commit with `chore(inku-kami): update username` (or the rootPath-scoped variant), then pull --rebase → push with one retry; on success the app goes to `/home`, on push failure the error is shown with a retry.

#### Scenario: Username submit succeeds

- **WHEN** the user submits the display name on a fresh repo
- **THEN** `config.json` contains the username, the commit is pushed, and the user lands on `/home`

### Requirement: Two distinct usernames

The system SHALL keep the repo username (forge login, git auth, secure store) and the display name (greeting, repo `config.json`) as two distinctly labelled fields.

#### Scenario: Labels differ

- **WHEN** the `/init` form is shown
- **THEN** the git login and the display-name fields carry distinct labels
