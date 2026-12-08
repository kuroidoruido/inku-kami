# Inku Kami — Codebase layout & conventions

Companion to `AGENTS.md` (ng-native/Angular rules), `archi.md` (architecture) and
`navigation.md` (user journey). Everything here describes the code as it is today.

## 1. Layout

```
src/
├── main.ts                     # mount() + providers (provideNativeRouter, service impls) + globalStyles: styleSheetOf(GlobalStyles)
├── theme.css                   # :root design tokens (--size--*, --color--*) with dark @media overrides, carried by app/global-styles.ts
├── assets.d.ts                 # module declaration for asset imports (*.png)
├── shims.ts                    # global Buffer / process.platform for isomorphic-git
└── app/
    ├── app.ts                  # root shell: <native-stack-outlet />
    ├── global-styles.ts        # never-rendered carrier component whose styleUrls (../theme.css) compile to the sheet main.ts passes as globalStyles
    ├── routes.ts               # routes + initial-redirect guard + usernameResolver + palResolver
    ├── form-state.ts           # shared Signal Forms field-state helpers + FormPage base class (attempted + error wrappers) extended by init/settings/username
    ├── app.test.ts             # Node tests (render/screen/userEvent)
    ├── repo-config.ts          # pure repo-config helpers (CLONE_ERRORS, normalizeHttpsUrl, normalizeRootPath, cloneErrorMessage, initErrorMessage) — no component imports
    ├── repo-config.test.ts     # Node unit tests for the pure repo-config helpers
    ├── repo-fields/repo-fields.ts  # RepoFieldsComponent: the 4 repo fields (URL, identifiant, token, chemin racine) shared by init and settings, bound to the parent's Signal Forms fields via inputs
    ├── init/init.ts            # /init onboarding form + path-missing <modal>
    ├── username/username.ts    # /init/username display-name step
    ├── home/home.ts            # /home greeting + En cours / À lire PAL sections (pal input)
    ├── home/home-data.ts       # PalData: the /home palResolver's resolved data (reading, toRead, implicitSource)
    ├── pal/
    │   ├── pal.ts              # PAL file parser (docs/file-format.md §4) — pure module
    │   └── pal.test.ts         # parser tests against the spec example
    ├── settings/settings.ts    # /settings: sections per settings group, sticky save button
    ├── navigation-bar/navigation-bar.ts  # generic bottom nav bar (NavItem[] input), in app.ts
    ├── styles/
    │   └── common.css          # shared form-screen CSS, in styleUrls of init/username/settings (OXC cannot evaluate an imported const in styles)
    └── services/
        ├── logger.ts           # logInfo/logError, [inku-kami:<scope>] prefix
        ├── greeting.ts         # greetingAt(): Bonjour before 18:00, Bonsoir from 18:00
        ├── connection.service.ts       # abstract ConnectionService + tokenKeyFor()
        ├── connection.secure-store.ts  # expo-secure-store implementation
        ├── git.service.ts              # abstract GitService + outcome types
        ├── git.isomorphic.ts           # IsomorphicGitService (the only git impl)
        └── git/
            ├── paths.ts        # DOCUMENT/GIT_DIR/WORK_DIR, toUri/resolvePath/decodeUriPath
            ├── expo-fs.ts      # expo-file-system/legacy adapter (expoFsClient) for isomorphic-git
            ├── http-traced.ts  # http client wrapper logging info/refs + upload-pack traffic
            ├── errors.ts       # pure cloneError()/pullError()/pushError() mapping to user-facing kinds
            ├── commit-message.ts  # pure defaultCommitMessage(rootPath): chore(<scope>): update
            ├── sync.test.ts    # Node tests for GitService.sync() (pull --rebase then push)
            └── paths.test.ts   # Node unit tests for the pure helpers
```

Colours and the 4/8/16/32/64 pt sizes are not hardcoded in components any more: they read the
`:root` tokens of `src/theme.css` (`var(--color--…)`, `var(--size--…)`), whose
`@media (prefers-color-scheme: dark)` block carries the dark palette, so components carry no
dark overrides of their own.

## 2. Logging

Always through `services/logger.ts` (`logInfo(scope, message, extra?)`,
`logError(scope, err, extra?)`), which prefixes `[inku-kami:<scope>]`. Scopes in use:
`git.clone`, `git.pullRebase`, `git.initUsername`, `git.fs` (every fs adapter failure),
`git.http` (ref advertisements and pack POSTs: status, bytes, first bytes — the tool that
pinpointed the Expo Go fetch issues). **Never log secrets**: the token is only ever
logged as `hasToken: true/false`.

## 3. Error taxonomy

- `GitService.clone()` → `CloneOutcome`: `CloneError = 'auth' | 'not-found' | 'network' |
  'invalid-url' | 'internal'`, with an optional `detail` shown in the UI (mapped by the
  pure `cloneError()` in `git/errors.ts` from HTTP status or message).
- `pullRebase()` → `'conflict' | 'auth' | 'network'` via the pure `pullError()`.
- `initUsername()` → `'push-failed' | 'auth' | 'conflict' | 'io'` (each has its own message on
  `/init/username`; `'auth'` is a 401/403 on push — the token may read the repo but not write,
  mapped by the pure `pushError()`).
- `commitAndSync()` (the Sync button, `/settings`) → `SyncNowOutcome`: stages and commits
  everything under the root with `defaultCommitMessage`, then `sync()`; `committed: false`
  when there was nothing to commit.
- UI strings are French; every user-facing failure names its stage.

## 4. Angular 22 practices (house style)

- Standalone components only, no NgModule. OnPush is the default in v22 — do not set
  `changeDetection`.
- Zoneless: all state is `signal()`/`computed()`/`form()`; **no lifecycle hooks**
  anywhere (initial async loads go through route resolvers + `input()`, e.g. the
  `usernameResolver` and `palResolver` on `/home` with `withComponentInputBinding()`).
- Dependency injection with `inject()` field initializers, never `constructor()`.
- No manual `.subscribe()`; no RxJS state.
- Native elements lowercase and imported per component; `[style]` takes a RN style object;
  component `styles` is real CSS with `:host { flex: 1 }` when the component must fill.
- Accessibility via props (`accessibilityRole`, `accessibilityLabel`).
- Autofill: `autoComplete="url"|"username"|"password"` plus `importantForAutofill="yes"`;
  custom fields (root path) use `importantForAutofill="yes"` without an `autoComplete`
  hint. Password managers key on website = repo URL + `androidapp://host.exp.exponent`.

## 5. Git layer notes

- isomorphic-git 1.45.x over the Expo FileSystem sandbox; bare repo at
  `<documents>/inku-kami/repo.git`, worktree at `<documents>/inku-kami/work`.
- Expo Go's `documentDirectory` can be double-encoded (`%2540…`): paths are decoded until
  stable (`decodeUriPath`) and mapped back onto the encoded URI for expo-file-system
  (`toUri`).
- Branch detection: `listServerRefs` with **protocol v1**; default branch = the
  `refs/heads/*` entry whose oid equals `HEAD`'s (v2 `getRemoteInfo2` returns no refs
  against some servers in this version). Clone = manual
  `init → addRemote → fetch → writeRef → checkout` (see `navigation.md` §2.1).
- Always pass both `dir` and `gitdir` to every isomorphic-git call — omitting `gitdir`
  silently reads `dir/.git` and was the source of real bugs.
- Sync flow is the single canonical `commit → pull --rebase → push`
  (`file-format.md` §5), implemented in `pullRebase()`/`initUsername()`.

## 6. Tests

- `npm test` — Vitest **node** project (fake native layer, no simulator): component tests
  in `app.test.ts` via `@ng-native/testing` (`render`, `screen`, `userEvent`), pure-helper
  tests in `services/git/paths.test.ts`.
- `npx vitest --project android` — `*.device.ts` files run inside the real app on an
  emulator.
- `npm run typecheck` — ngc, must stay at 0 errors.

## 7. Commits

Conventional-commit subjects (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`), French or
English body allowed, and always the trailer:

```
Generated by Mistral Vibe.
Co-Authored-By: Mistral Vibe <vibe@mistral.ai>
```
