# Inku Kami — Navigation & first-launch onboarding

This document describes the user journey of the app, from first launch to the home
screen. The onboarding flow described here is implemented — see `codebase.md` for the
code layout and conventions.

Related specs: `archi.md` (stack, git sync, secrets), `file-format.md` (PAL file format,
git sync flow).

## 1. Screens and routes

Navigation is `@angular/router` on a native stack (`provideNativeRouter` +
`<native-stack-outlet />`, see `AGENTS.md`). The path-missing question is **not** a route:
it is a native `<modal>` shown on top of the init screen.

| Route / component | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/init`           | First-launch form: git repo to use.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `/init/username`  | Second step, only for a repo where Inku Kami is not initialized yet: ask the person's display name.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `/home`           | Home tab: greeting, then the current year's PAL — "En cours" (READING) and "À lire" (TO READ) sections.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `/settings`       | Settings tab: one section per settings group, with a sticky save button at the top. "Profil": change the display name. "Implicite tags" (right after Profil): one row per managed tag (`source`, `bought state`, `language`) — the tag type on the left, a checkbox on the right (checked = an implicit value is defined/wanted; reveals a value text field when checked) — saved by the general **Enregistrer** button via `SaveImplicitTags`: config.json's `implicitTags` is updated and one pending commit line `implicit tag - update <tag>` is recorded per changed tag. "Couleurs" (after Implicite tags), one group per color group — **Type** (book types found in the `<year>.md` files, both `((type))` and `[type = …]` forms; defaults to roman/BD when none) and **Source** (the `{source}` / `[source = …]` values, plus the implicit `source` tag from "Implicite tags", marked used), and **État d'achat** (the `[[state]]` / `[bought-state = …]` values, plus the implicit `bought-state` tag, marked used), and **Langue** (the `[language = …]` values, plus the implicit `language` tag, marked used): one line per entry (union with the saved `colors.<group>` keys) — a colored circle (grey = no color) opening a 12-color palette modal in 2 rows of 6 (tap a color, **Valider**), the name (editable text field and trash button only when used in NO book, plain text otherwise), and an add button per group; saved by **Enregistrer** via `SaveColors` into config.json's `colors.<group>` (`{ "colors": { "type": { "roman": "#FF0000" } } }`), one pending commit line `color - update <group> <name>` per changed entry. "Dépôt": a **Sync** button (flush: pending actions committed with their messages → pull --rebase → push) with, under it, **Dernier sync : yyyy-MM-dd HH:mm** — the committer date of HEAD's newest commit (`LastSync` use case over `GitPort.log`), refreshed after each sync, hidden when the repo has no commit yet — and the repo's connection info as on `/init`; a successful Sync also reloads the PAL into `PalDataStore`, so `/home` (kept alive in the native stack) shows the pulled changes immediately, without relaunching; saving changed repo info reloads the repo (re-clone + new connection entry). "À propos de" (last): the app version from the bundled manifest — the git tag's version in a built APK (CI sets app.json's version from the tag **before** prebuild, so the embedded expoConfig matches). **6 consecutive taps on the version** (within 2 s of each other) toggle debug mode, persisted in the secure store (`inku-kami.debug`); when on, an extra **Développeur** section appears at the end with an **Introspecter** button opening `/debug` — a normal tab route, the navbar stays — showing the raw `tree`-like listing of the repo's target directory (rootPath) via the `Introspect` use case, then a **Commits (n)** section with the commits touching that directory (`GitPort.logPath`, short hash + message), 10 at a time: **Voir 10 commits de plus** appends 10 more until the beginning of the history. A last **Config** section shows the raw `<root>/config.json` source, unhighlighted (absent → "config.json absent"). |

The bottom navigation bar is a custom `<app-navigation-bar>` in the app shell (`app.ts`, below
the stack outlet) — the native tab bar's height is fixed on Android, this one is not (52 pt).
It is hidden on the `/init` onboarding screens. Entries are `NavItem`s (`path`, `title`,
`icon`/`glyph`); switching replaces the URL so the back stack does not grow.

The path-missing question is **not** a route: it is a native `<modal>` inside the
`/init` component (see §2.2).

Entry point: on startup, if a **connection entry exists in `expo-secure-store`**, the repo is
synced first — pull --rebase, then push (`GitService.sync()`, failure logged, not blocking) —
then the app goes straight to `/home`; otherwise to `/init` (a router guard or a redirect in
the root component).

## 2. User journey

### 2.1 First launch — `/init` form

Fields:

1. **Repository URL** — required. Must parse as a URL with scheme `https:` exactly
   (HTTPS only, matching `file-format.md` §5 "Smart HTTP(S) only"; SSH is rejected).
   Credentials in the URL are refused. Trailing `/` is stripped.
2. **Repo username** — required. The login used for git auth (e.g. GitHub/GitLab username).
   This is _not_ the display name used in the greeting; the two are labelled distinctly.
3. **Repo API token (PAT)** — required, password-style input. Never written to any file;
   goes to `expo-secure-store` only.
4. **Inku Kami root path in the repo** — optional. Normalised (no leading/trailing `/`).
   Empty means the repo root (`/`).

**Validate button.** On click:

1. Validate the form client-side (HTTPS check, non-empty fields). Invalid → inline errors,
   stay on `/init`.
2. **Clone the repo** (isomorphic-git over a custom Expo FileSystem backend, bare repo in
   the sandbox, `singleBranch: true`, **full clone**). The remote's default branch is
   discovered first with `listServerRefs` over **git protocol v1** (matching the fetch;
   `getRemoteInfo2`'s default v2 returns no refs against some servers with
   isomorphic-git 1.45.x) by matching the `HEAD` oid against the advertised branches —
   never hardcoded `main`. The clone itself is done manually as
   `init → addRemote → fetch → writeRef(refs/heads/<branch> + symbolic HEAD) → checkout`,
   because `git.clone`'s internal checkout mis-resolves the remote-tracking ref under
   Expo Go. Auth via username + token through `onAuth`, never embedded in the URL. This
   clone _is_ the connection check the user asked for.
   - Failure → error banner on `/init`, mapped by cause: 401/403 → "authentication failed",
     404 → "repository not found", DNS/network → "server unreachable", invalid URL →
     dedicated message, anything else → "internal error" with the underlying message as
     detail (full detail in the `[inku-kami:git.*]` logs). A repo with **no advertised
     branch** (empty repo) is rejected up front with an explicit "no branch received"
     detail. The button label shows the current stage ("Connexion au serveur…",
     "Vérification du chemin…", "Enregistrement de la configuration…"). The form keeps its
     values.
3. If a root path was given, check it **exists in the cloned tree** (a path "exists" when
   at least one tracked file sits under it — git does not track empty directories).
   - Exists → continue.
   - Does not exist → open `PathMissingModal` (see 2.2).
   - No path given → root is `/`. The clone succeeding already proves the repo is reachable;
     there is **no directory to create**, only the `config.json` file later. Continue.
4. **Save the connection info in `expo-secure-store`** (see §4).
5. Look at `<root>/config.json` in the cloned tree:
   - exists and has a non-empty `username` → Inku Kami is initialized → go to `/home`.
   - missing or no `username` → go to `/init/username`.

### 2.2 `PathMissingModal` (over `/init`)

Text: "The path `<root>` does not exist in `<repo>`." Two buttons:

- **"Create the path"** → close modal, continue the flow with this root (the path is
  created implicitly by the first commit that writes under it).
- **"Edit repository config"** → close modal, back on `/init` with the form pre-filled.

### 2.3 `/init/username` — new Inku Kami

One field: **your display name** (used in the greeting, e.g. "Bonjour Camille !"). Required.

On submit:

1. Read `<root>/config.json` if present, merge, and set `username` (plus the `auth.tokenKey`
   reference, see §4). Write `<root>/config.json`.
2. Commit with the message `chore(inku-kami): update username`, or
   `chore(<rootPath>): update username` when the app works in a subfolder
   (`updateUsernameCommitMessage()` — the app never commits a bare `chore(…): update`
   anymore) then sync with the canonical flow from
   `file-format.md` §5: **`commit` → `pull --rebase` → `push`** (the pull is a no-op right
   after a fresh clone, but keeping one flow avoids special cases). Push rejected →
   `pull --rebase` and retry once; still rejected → error on the screen, allow retry.
3. Success → `/home`.

### 2.4 `/home`

**"Bonjour, {username} !"** or **"Bonsoir, {username} !"** — `username` is resolved by a
route resolver on `/home` (delivered to the component as an `input()`):
`<root>/config.json`'s `username` first, falling back to the connection's
`repoUsername` from `expo-secure-store`. French convention: _Bonjour_ before 18:00,
_Bonsoir_ from 18:00 local time (device clock). French typography: narrow no-break space
before `!`.

Below the greeting, two **collapsible** sections from the **current PAL year's** file
(read via `GitService.readPal`, parsed by `pal/pal.ts`): **En cours** (READING items) then
**À lire** (TO READ items), separated by a horizontal divider. Each section header shows
the title on the left and, on the right, the item count and a triangle (◀ collapsed, ▼
open); both start open. **À lire** lists only the first 10 items — the header still counts
them all — and ends with a **Voir plus** button to `/pal` (§2.5). Each item line shows the
title and, when present, the authors, type and source — the source only when it differs
from the implicit `source` of `config.json`'s `implicitTags` (`GitService.readImplicitTags`) —
with a rounded vertical bar on its left, colored by the book type's `colors.type` entry of
config.json (`PalData.typeColors`, transparent when the type has no color). The same bar is
on every book row of `/pal`.
The PAL year does not coincide with the calendar year (docs/file-format.md §4):
among `<root>/<year-1..year+1>.md`, the file whose frontmatter `[startOfYear, endOfYear]`
covers today is used (`coversDate` in `pal/pal.ts`), falling back to the calendar-year
file when none matches. A missing file or no items means the section is simply not shown.
At the end of **À lire**, a **Voir plus** button opens `/pal` (§2.5).

Each item line has a **⋮** button (accessibility label _Actions pour {titre}_) opening a
modal menu of the item's available state transitions — _Déplacer vers {état}_
(`STATUS_TRANSITIONS` in `pal/pal.ts`: à lire → en cours; en cours → finis ou abandonnés;
finis/abandonnés are terminal). Choosing one rewrites the PAL file — the item's line moves to
the end of the target section, created at the end of the file when absent
(`moveItemToStatus`) — then commits and syncs (`MoveItem` use case). A à lire → en cours move
to `READING` (à lire → en cours, or "Remettre à En cours" from finis/abandonnés) also stamps
the line with `[started = <today>]` when it has none (`yyyy-MM-dd`, local date via the
ClockPort; an existing `started` tag is never overwritten — `withStartedTag` in `pal.ts`).
An en cours → finis move sets `[ended = <today>]`, replacing an existing `ended` tag
(`withEndedTag`); a move to abandonné removes an existing `ended` tag (`withoutEndedTag`). The item moves
visually **immediately** (optimistic local update of the shown PAL); the commit →
pull --rebase → push runs behind, and the PAL is reloaded when it ends. A failure reloads
the real PAL (the optimistic move is reverted) and shows an error line.

### 2.5 `/pal` — the full current-year PAL

Reached from the home's **Voir plus** button. Top bar: a round back button (left, accessibility
label **Retour**) navigating back to `/home`, and on the right a **year picker** (dropdown of
the years that have a `<year>.md` file in the repo, most recent first — resolved on the route
by `palYearsResolver`), shown as a dropdown over the full view: a transparent modal with a
`visual-effect` backdrop (blurred where the platform draws materials, translucent tint on
Android) and the menu card at the top right; tapping the backdrop or Android back closes it.
Choosing a year loads that year's PAL (`LoadHome.palFor`). Above the sections, one line
gives the shown year's bounds — `startOfYear` left-aligned, `endOfYear` right-aligned, as
`dd/MM/yyyy`: the file frontmatter's `startOfYear` / `endOfYear`, defaulting to `01/01/<year>`
and `31/12/<year>` when absent (`PalData.startOfYear`/`endOfYear` from `LoadHome`, formatted
by `formatDateDMY`). Each item line also shows its `started`/`ended` tags as
`yyyy-MM-dd -> yyyy-MM-dd` under the meta line — a missing side is omitted (`yyyy-MM-dd ->`
and `-> yyyy-MM-dd` are valid), and the line is hidden when neither date is present. Below, one
collapsible section per status, in order **Finis**
(READ), **Abandonnés** (ABANDONED), **En cours** (READING), **À lire** (TO READ) — en cours and
à lire always open by default; finis and abandonnés collapsed by default, **unless both en
cours and à lire are empty, in which case they start open**. The defaults re-apply on every
year change. Each section header shows the title
on the left and, on the right, the item count followed by a triangle (◀ collapsed, ▼ open);
pressing the header toggles the section. Items render as on `/home` (title + authors/type/source
meta line) with a **⋮** button per line (accessibility label _Actions pour {titre}_) opening a
modal menu, in groups separated by a horizontal trait (empty groups vanish with their
trait — never a trait at the start/end or two in a row): **Déplacer vers le haut** / **Déplacer
vers le bas** (top/end of the item's current section, each only when the item is not already at
that end), then the home's **Déplacer vers {état}** state transitions (`STATUS_TRANSITIONS`,
landing at the end of the target section), then on **Finis**/**Abandonnés** only **Remettre à
En cours** / **Remettre à À lire** (top of the reading / to-read list), and last **Copier dans le
presse-papier** — the item's raw PAL line as written in the file, without the leading "- "
(`CopyItem` use case over `ClipboardPort`/expo-clipboard, no commit), ready to paste into the
"Ajouter un livre" field, and last a **Modifier** group opening an edit modal: a text field
prefilled with the item's raw PAL line (without the dash, `EditItem.lineOf`) and an
**Enregistrer** button (`EditItem.run` replaces the line via `replaceItemLine` and records the
pending change `<year> - update <title>` with the title AFTER the edit, then the year is
reloaded). The move rewrites the PAL file,
commits and syncs (`MoveItem` with a top/bottom position), shows optimistically, and reloads
the year when the sync ends; a failure shows an error line.

At the end of the view, after a divider, an **Ajouter un livre** section: one text field (the
PAL line of the book **without the leading "- "**, e.g. `Titre ((roman)) [auteur = X]` — the
dash is added when writing) and two buttons, **Ajouter en haut de la pile** (first item of
the À lire section) and **Ajouter en bas de la pile** (end of the section; the section is
created at the end of the year's file when absent). The add rewrites the PAL file, commits and
syncs (`AddItem` use case → commit → pull --rebase → push); the new item shows immediately
(optimistic local add) and the year's PAL is reloaded when the sync ends — a failure reloads
the real PAL and shows an error line.

### 2.6 Subsequent launches

Connection entry present in `expo-secure-store` → straight to `/home`, which renders the
**local** PAL at once (the resolver reads the worktree); in parallel a background sync runs
(pull --rebase then push), and on success the pulled data reloads the `PalDataStore`, which
the home listens to — the display refreshes with the remote changes without relaunching. A
sync failure is only logged. Greeting from the repo config (re-read after each sync). Changing
the repo later is a settings screen — out of scope here.

### 2.7 Local-first commit/push scheduling

Write actions (add/move/reorder a book) write the PAL file **at once** and only RECORD their
message on the `WriteScheduler` (domain/workflows/write-scheduler.ts) — the UI is instant,
nothing waits for the network:

- the **commit** is debounced **1 min** after the last action: one commit per burst, its
  message being the list of the actions' messages (one line each, commit-message.ts);
- the **push** is debounced **3 min** after the last commit, decoupled from the commit:
  unpushed commits can sit locally for a while (offline-first);
- the **Sync button** (Settings) and the **flush** when the app is hidden/closed/asleep
  (`AppState` in ui/app.ts) or at startup commit NOW (debounce ignored) with the pending
  action messages as the commit message, then push once (pull --rebase → push) — with
  nothing pending, no commit at all, just the pull --rebase → push, so a bare
  `chore(…): update` is never committed. If the push fails (network), the commits stay
  local and the next flush/startup retries — no change is lost to the network.

In the `/debug` view, the commits of the target directory that are NOT on the remote-tracking
ref yet (local-only) show their head line in orange (`--color--warning`) with a `  (local)`
suffix after the date. When write actions are waiting for the debounced commit
(`WriteScheduler.pendingMessageLines`), a blue (`--color--primary`) pseudo-commit sits at the
TOP of the list: hash `------`, date `pending`, then one bold blue line per pending action —
exactly the lines of the message the debounced commit will get. Commit messages are shown in full: each line of a
multi-line message (one line per write action) gets its own bold line under the head line.

## 3. State machine

```mermaid
stateDiagram-v2
    [*] --> Startup
    Startup --> InitForm : no connection entry in secure-store (first launch)
    Startup --> Home : connection entry present

    InitForm --> Cloning : submit (HTTPS URL, username, token, path?)
    Cloning --> InitForm : clone failed (error banner, form kept)
    Cloning --> PathCheck : clone ok

    PathCheck --> SavingSecrets : no root path (root = /, only config.json later)
    PathCheck --> RootExists : root path given
    RootExists --> SavingSecrets : path has tracked files
    RootExists --> PathModal : path not found in tree

    PathModal --> InitForm : "edit repository config"
    PathModal --> SavingSecrets : "create the path"

    SavingSecrets --> CheckingInit : connection info + token saved in secure-store
    CheckingInit --> Home : <root>/config.json has username
    CheckingInit --> AskUsername : empty repo or no username yet (new Inku Kami)

    AskUsername --> Pushing : write config.json + commit
    Pushing --> Home : pull --rebase + push ok
    Pushing --> AskUsername : push failed (retry)
```

## 4. Persistence model

Only **one** `config.json` exists: the versioned one inside the repo. Everything needed
before the first clone lives in `expo-secure-store`:

| Store                                                            | Contents                                                                                                                  |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `expo-secure-store`, key `inku-kami.connection`                  | JSON: `remoteUrl`, `branch` (default branch discovered from remote HEAD at clone time), `rootPath`, `repoUsername`        |
| `expo-secure-store`, key `inku-kami.<host>.pat` (the `tokenKey`) | the PAT token — referenced, never copied into any file                                                                    |
| Repo `<root>/config.json` (versioned)                            | `username` (display name), `auth: { tokenKey }` reference (never the token, per `file-format.md` §5), display prefs later |

## 5. Decisions taken (resolved against the existing docs)

1. **Connection info in `expo-secure-store`**, not in any local file and not in the repo:
   `archi.md` §4 now says so. Only the versioned `<root>/config.json` lives in the repo.
2. **One `config.json` only** — the versioned one in the repo. First-launch detection reads
   the secure-store connection entry, not a local file.
3. **"Default branch" everywhere** (remote HEAD), replacing "main branch" in `archi.md`.
4. **Empty repo = rejected at clone**: a remote with no advertised branch cannot be
   cloned by isomorphic-git, so the init form rejects it up front with an explicit
   "no branch received from the server (empty repo?)" error. A root path "exists" only if
   it has tracked files under it (git does not track empty dirs).
5. **Sync flow**: the new-repo write uses the single canonical flow from `file-format.md` §5
   (`commit` → `pull --rebase` → `push`), no special case for the first push.
6. **Implementation order**: `archi.md` §7 now puts onboarding + git layer first, then the
   PAL parser, then the PAL UI.
7. **Two usernames, distinct labels**: `repoUsername` (forge login, for git auth, in
   secure-store) vs `username` (display name for the greeting, in repo `config.json`).
8. **Greeting cutoff**: 18:00 local time — Bonjour before, Bonsoir from 18:00.
