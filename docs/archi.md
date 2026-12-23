# Inku Kami App Technical Architecture

Summary of architecture decisions. The PAL file format is specified separately in "PAL (Pile À Lire / To-Read Stack) Format Specification".

## 1. Stack

| Layer          | Choice                                                          | Rationale                                          |
| -------------- | --------------------------------------------------------------- | -------------------------------------------------- |
| UI             | **ng-native** (Angular rendered as native views via Renderer2)  | Angular everywhere, no webview, desktop possible   |
| Mobile runtime | **Expo** (Expo Go in dev, EAS or `expo run:android` for builds) | Expo modules exposed as Angular services (signals) |
| Local storage  | App sandbox via the **Expo FileSystem** module                  | Bare local git repo + config                       |
| Sync           | **isomorphic-git** (100% JS git client)                         | No git binary on mobile; custom storage/transport  |
| Secrets        | **expo-secure-store** (Android keystore)                        | Git access token, never in plain text              |
| APK build      | `npx expo run:android` or EAS                                   | Standard Expo                                      |

Accepted risks: ng-native is a young project (recently maintained by Coralogix); check early the maturity of the Expo modules the sync depends on.

## 2. Backend: markdown + git

- No application server. Storage, history and availability are **delegated to the git server**.
- Data lives in a **subfolder of a larger repo** (e.g. a second brain): no dedicated repo needed. The app's commits only touch this folder; the rest of the repo can move without generating conflicts on the app side.
- PAL file format: see the dedicated spec.

## 3. Git sync

### Transport and auth

- **Smart HTTP(S)** only: compatible with GitHub, GitLab (including self-hosted), Gitea, Forgejo, and any server exposing `git http-backend`.
- **No SSH**: not supported by isomorphic-git; on mobile, costly and of little use (cf. Android Password Store which devotes sshj + OpenKeychain + AIDL glue to it). HTTPS + PAT token is the simple path.
- Auth: username + **PAT token** per server, stored in `expo-secure-store`.

### Local storage

- Bare isomorphic-git repository in the Expo FileSystem sandbox, custom FS backend.
- Clone with `singleBranch: true` on the **default branch** (the remote HEAD's branch, e.g. `main`, `master`, `trunk`; full branch clone, not shallow: shallow complicates push).

### Sync flow ("Sync" button, and at startup via `initialRedirect`)

`GitService.sync()` = pull --rebase, then push.

```mermaid
flowchart TD
    A["local commit"] --> B["pull --rebase"]
    B --> E["push"]
    E --> F{"Push rejected?"}
    F -- "yes" --> G["pull --rebase, retry once"]
    G --> F2{"Rejected again?"}
    F2 -- "yes" --> H["User alert: real conflict"]
    F -- "no" --> I["OK"]
    F2 -- "no" --> I
```

- A real conflict (two concurrent writes to the same file) becomes possible as soon as an agent also writes to the repo: the UI must offer simple resolution ("the remote changed, reload?").
- Reference model: Android Password Store (JGit, pull → commit → push, rebase), proven in production for years.

## 4. Configuration

Two stores, one rule — the token is never in a file:

- **Connection info** (remote URL, default branch, Inku Kami root path in the repo, repo
  username) lives in **`expo-secure-store`** under the key `inku-kami.connection`, saved
  at onboarding (see `navigation.md`). The **PAT token is stored separately**, under its
  own key `inku-kami.<host>.pat` (the `tokenKey` referenced by the repo's `config.json`) —
  never inside the connection entry, never in any file. Nothing repo-related is stored in
  a local file before the first clone.
- A single **versioned `config.json` at the Inku Kami root inside the repo** contains:
  `username` (display name for the greeting), `auth.tokenKey` (a _reference_ to the
  secure-store key — never the token itself), display preferences, PAL folder if not the
  root.

## 5. Placement in an AI agent's second brain

The app can be just a **specialized view over a folder of an agent's git + markdown second brain** (OpenClaw + brain markdown pattern: the agent and the human read and write the same repo). Consequences:

- **Co-editing**: the app is no longer the only writer. Plan for rejected-push handling and assisted conflict resolution.
- **Writing rules** documented in an **`AGENTS.md`** at the repo root (ng-native generates a default one), which: summarizes the PAL format, specifies that the agent writes to the PAL folder only on request, does not reformat shortcuts unless invited to.
- **Canonical ownership**: the app remains the reference tool for reading-status transitions (TO READ → READING → READ/ABANDONED).
- **Resilience**: the app tolerates files moved or deleted by the agent (soft failure, no crash).
- Zero coordination cost: markdown + git = any client (human, LLM agent, Obsidian, terminal) can read and write.

## 6. Release pipeline

1. Dev: Expo Go, hot reload that preserves state.
2. Tests: Testing Library without a simulator (fake native layer), E2E with Maestro.
3. Build: EAS (or local via `expo run:android`), APK/AAB signing.
4. OTA updates possible via EAS Update (optional).
5. Actual flow (`.github/workflows/ci.yml`): push a tag `v*` → CI runs lint + tests +
   typecheck, builds the release APK (`android/gradlew assembleRelease`) and attaches it to the
   GitHub release (needs `contents: write`). Releases with an APK are indexed automatically by
   [Komi Store](https://github.com/komi-store/komi-store). PRs get tests + a downloadable APK
   artefact, no release.
   The same CI also refreshes `badges/translations.json` (the README's translations badge) and
   commits it with `[skip ci]` so the badge push triggers no new run (no CI loop).

## 7. Proposed implementation order

1. Onboarding + git layer first (see `navigation.md`): expo-secure-store connection info,
   isomorphic-git clone/verify, `commit` → `pull --rebase` → `push` flow, `/init` screens,
   `/home` greeting.
2. PAL format parser (existing spec) + tests.
3. Local storage service (Expo FileSystem) + reads/writes of PAL files.
4. Basic UI: lists by section, item moving, metadata editing.
5. Stats and autocomplete (authors, sources, types).
6. `AGENTS.md` and second brain integration.
