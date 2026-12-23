# Inku Kami — Codebase layout & conventions

Companion to `AGENTS.md` (ng-native/Angular rules), `archi.md` (architecture) and
`navigation.md` (user journey). Everything here describes the code as it is today.

## 1. Layout

```
src/
├── main.ts                     # composition root only: mount() + providers (provideNativeRouter, ports→adapters, use cases) + globalStyles
├── theme.css                   # :root design tokens (--size--*, --color--*) with dark @media overrides, carried by ui/global-styles.ts
├── assets.d.ts                 # module declaration for asset imports (*.png)
├── shims.ts                    # global Buffer / process.platform for isomorphic-git
├── architecture.test.ts        # ArchUnitTS rules (node project): domain purity + layer directions, via toPassAsync()
├── domain/                     # pure: no imports of expo-*, isomorphic-git, react-native, @ng-native/* (@angular/core only for @Injectable)
│   ├── pal.ts                  # PAL format model + parser (docs/file-format.md §4): ReadStatus/PalItem/PalYear, SECTION_STATUS/STATUS_HEADER, STATUS_TRANSITIONS, parsePal, itemsOf, coversDate
│   ├── pal.test.ts             # parser tests against the spec example
│   ├── pal-edit.ts             # pure line edits on the PAL source (imports pal.ts's maps/types): moveItem (top/bottom of a section; moveItemToStatus = bottom), date-tag rules (withStartedTag/withEndedTag/withoutEndedTag), replaceItemLine, addItemToStatus, isoDateLocal
│   ├── pal-edit.test.ts        # Node tests for the line-edit operations
│   ├── pal-year.ts             # PAL-year selection rule: coversDate-based pick among year-1..year+1, calendar-year fallback
│   ├── greeting.ts             # greetingAt(date): Bonjour before 18:00, Bonsoir from 18:00
│   ├── connection.ts           # ConnectionInfo, CONNECTION_KEY, tokenKeyFor
│   ├── errors.ts               # domain error kinds + outcome types + GitError (the one error crossing a port boundary)
│   ├── commit-message.ts       # commit messages: updateUsernameCommitMessage (chore(<scope>): update username) + book actions "<year> - add/move/reorder <title>" (future tag edit: "<year> - update <title> <tag> to <value>")
│   ├── commit-message.test.ts
│   ├── logger.ts               # logInfo/logError, [inku-kami:<scope>] prefix (pure console; used by workflows and adapters)
│   ├── ports/
│   │   ├── git.port.ts         # GitPort: git primitives (fetch, resolveRef, cherryPick, statusMatrix…) + types ServerRef/Commit (oid + committedAt)/StatusRow/Credentials
│   │   ├── connection-store.port.ts  # ConnectionStorePort: has/save/get/getToken + isDebug/setDebug (the debug-mode flag)
│   ├── tree.ts                 # treeLines(root, paths): pure linux-`tree`-style listing (├── └── │)
│   ├── tree.test.ts            # Node unit tests for treeLines
│   │   ├── clock.port.ts       # ClockPort: now(): Date
│   │   ├── app-info.port.ts    # AppInfoPort: version() — the bundled manifest's version
│   │   ├── clipboard.port.ts   # ClipboardPort: setText(text) — the "Copier dans le presse-papier" menu entry
│   │   └── toast.port.ts       # ToastPort: show(message) — system toasts ("Mode développeur activé"…), AndroidToastAdapter (ToastAndroid) in infrastructure
│   └── workflows/              # @Injectable() use cases injecting the ports (the business rules)
│       ├── clone-repo.ts       # clone + default-branch detection + rootPathExists
│       ├── sync.ts             # the pull --rebase algorithm (fetch, resolveRef, merge base, fast-forward, cherry-pick replay) + push (then marks the remote-tracking ref) + sync
│       ├── sync.test.ts        # Node tests for the Sync use case against a fake GitPort
│       ├── add-item.ts         # "Ajouter un livre" on /pal: addItemToStatus into the TO READ pile of the shown year, write, then CommitAndSync
│       ├── commit-and-sync.ts  # commitOnly (stage under the root + commit, no network) + run (commitOnly then pull --rebase + push: the Sync button, flush)
│       ├── write-scheduler.ts  # local-first: record() debounces the commit 1 min (message = one line per action), push debounced 3 min after the last commit; flush() = commit now + push once (app hide / startup)
│       ├── write-scheduler.test.ts  # Node tests (fake timers) for the debounces and the flush
│       ├── pal-write.ts        # the shared PAL-file write of the item use cases: palFilePath (rootPath join, null without connection) + editPalFile (read → edit → write → log; a missing file reads as `missingSource` or is 'io'; the commit message stays with the caller — it depends on the edit)
│       ├── copy-item.ts        # "Copier dans le presse-papier": the item's raw PAL line (no dash) onto the clipboard, no commit
│       ├── copy-item.test.ts   # Node tests for CopyItem against fake ports
│       ├── edit-item.ts        # "Modifier": lineOf reads the raw PAL line (no dash) for the edit modal; run replaces the line (replaceItemLine) and records "<year> - update <new title>"
│       ├── init-username.ts    # config.json read/merge/write + commit → pull --rebase → push (retry once); readUsername
│       ├── introspect.ts       # Introspect: the tree listing of the repo's rootPath directory (listWorkFiles + treeLines) + its commits (logPath, short hash + message) — the /debug view
│       ├── last-sync.ts        # LastSync: committer date of HEAD's newest commit (GitPort.log), null when no commit — the "Dernier sync" line of /settings
│       ├── load-home.ts        # PalData: pal() picks the covering year (year-1..year+1), palFor(year) reads one year, years() lists the <year>.md files in the repo, + implicitTags
│       ├── move-item.ts        # one book's state transition: moveItemToStatus rewrites the PAL file, then CommitAndSync
│       ├── save-colors.ts        # the "Couleurs" section of /settings (groups type/source): write config.json colors.<group> + record "color - update <group> <name>" per changed entry
│       ├── save-implicit-tags.ts  # the "Implicite tags" section of /settings: write config.json implicitTags + record "implicit tag - update <tag>" per changed tag
│       └── save-settings.ts    # the repoChanged ? re-clone : initUsername rule
├── ui/                         # components/screens: inject the domain use cases / port tokens, never an infrastructure class
│   ├── app.ts                  # root shell: <native-stack-outlet />
│   ├── app.device.ts           # on-device smoke test (vitest --project android)
│   ├── global-styles.ts        # never-rendered carrier component whose styleUrls (../theme.css) compile to the sheet main.ts passes as globalStyles
│   ├── routes.ts               # routes + initialRedirect (startup sync via the Sync use case) + usernameResolver + palResolver/palYearsResolver (LoadHome; /home and /pal)
│   ├── form-state.ts           # shared Signal Forms field-state helpers + FormPage base class (attempted + error wrappers) extended by init/settings/username
│   ├── keyboard-padding.ts     # keyboardScreenPadding(keyboard): the shared screenStyle computed — paddingBottom = keyboard height + windowTop while the keyboard is visible, else 0 (Expo Go pans the window instead of resizing; the padding keeps the view background painted over the whole window, so no black band appears behind the keyboard); used by settings and pal-year
│   ├── current-pal.ts          # currentPal(pal, store?, onInit?): the shown PAL as a writable signal — starts as the resolved input, follows the PalDataStore reloads when a store is given (home), onInit runs once with the initial PAL (/pal sets its default collapsed sections); used by home and pal-year
│   ├── testing/app-test-setup.ts  # shared Node-test module: fake ports/use cases at the seams, the render helper (real SaveSettings/LoadHome over fake ports), PAL fixtures
│   ├── routes.test.ts          # Node tests for the routes/resolvers (usernameResolver, initialRedirect) + navigation-bar
│   ├── init/init.test.ts       # Node tests for /init and /init/username (render/screen/userEvent)
│   ├── home/home.test.ts       # Node tests for /home (greeting, sections, ⋮ menu, optimistic move)
│   ├── pal-year/pal-year.test.ts  # Node tests for /pal (sections, year picker, add form, edit modal, menus)
│   ├── settings/settings.test.ts  # Node tests for /settings (profil, implicite tags, couleurs, sync, debug toggle)
│   └── debug/debug.test.ts    # Node tests for /debug (tree listing, commits pagination, pending pseudo-commit)
│   ├── repo-config.ts          # UI helpers (CLONE_ERRORS, normalizeHttpsUrl, normalizeRootPath, cloneErrorMessage, initErrorMessage) — kind→French-message mapping only
│   ├── repo-config.test.ts     # Node unit tests for the repo-config helpers
│   ├── repo-fields/repo-fields.ts  # RepoFieldsComponent: the 4 repo fields (URL, identifiant, token, chemin racine) shared by init and settings, bound to the parent's Signal Forms fields via inputs
│   ├── init/init.ts            # /init onboarding form + path-missing <modal>
│   ├── username/username.ts    # /init/username display-name step
│   ├── home/home.ts            # /home greeting (greetingAt(ClockPort.now())) + collapsible En cours / À lire sections (À lire capped at 10 items, header counts all, rows via <app-pal-item-row>) + Voir plus → /pal + ⋮ per-item menu via useItemMenu (transitions only, MoveItem) rendered by <app-item-menu>; the shown PAL is the currentPal signal, following the PalDataStore reloads
│   ├── pal-year/pal-year.ts    # /pal full current-year PAL: collapsible sections per status (Finis/Abandonnés collapsed by default, count + ◀/▼, rows via <app-pal-item-row> with the dates line), back button (Retour) + year picker (own .menu-card modal), currentPal signal + <app-pal-add-form> (AddItem) + ⋮ per-item menu via useItemMenu (full menu: positions, transitions, reset, copy, edit) rendered by <app-item-menu> + <app-pal-edit-modal> (EditItem)
│   ├── pal-year/pal-add-form.ts # <app-pal-add-form>: the "Ajouter un livre" section (PAL-line field testID add-item-input + haut/bas buttons); owns the typed text (clears it on submit), busy/error inputs, submit { text, position } output, .add-section/.add-input/.add-button/.add-label CSS
│   ├── pal-year/pal-edit-modal.ts # <app-pal-edit-modal>: the "Modifier" modal (backdrop from styles/backdrop.css + .edit-card, field testID edit-item-input, "Enregistrer"); owns the edited text (prefilled from initialText on open via an effect), item/busy/error inputs, save/dismissed outputs
│   ├── debug/debug.ts          # /debug: the raw tree listing of the repo's target directory (debug mode, from Settings), navbar visible
│   ├── pal-data.ts             # PalDataStore: the PAL as a signal, reloaded after each sync so the home (kept alive in the native stack) refreshes without relaunch
│   ├── divider.ts              # <app-divider>: the shared horizontal divider between sections (home, /pal, /settings, /debug), testID passes through
│   ├── pal-item-row.ts         # <app-pal-item-row>: the shared PAL book row (color bar + title + meta + optional dates line + ⋮ actions output), used by home and pal-year
│   ├── pal-menu.ts             # <app-item-menu>: the single shared ⋮ item-menu modal (backdrop from styles/backdrop.css + card CSS owned here), used by home and pal-year; + the pure entry builders ItemMenuEntry/transitionsMenuEntries (home menu) / fullMenuEntries (pal-year menu, siblings = current section)
│   ├── pal-menu.test.ts        # Node unit tests for transitionsMenuEntries/fullMenuEntries (ordering, haut/bas hidden at the ends, reset group on READ/ABANDONED, separators never leading/trailing/doubled)
│   ├── pal-item-menu.ts        # useItemMenu(moveItem, { current, entries, reload, onAction? }): the shared ⋮ menu controller of home and /pal — open/close state, the caller-built entries, the optimistic move (applyLocalMove) + reload; pal-menu.ts owns the modal itself
│   ├── pal-local.ts            # pure optimistic local PAL updates shared by home and /pal (no Angular): applyLocalMove(pal, item, target, top|bottom) + applyLocalAdd(pal, text, top|bottom, parsePal on a synthetic '## TO READ' source)
│   ├── pal-local.test.ts       # Node unit tests for the optimistic local move/add helpers
│   ├── pal-meta.ts             # palMetaLine(item, implicitSource): the shared "auteurs, type, source" line (source hidden when implicit) + itemBarColor (colors.type bar)
│   ├── pal-status.ts           # STATUS_LABEL: French label per ReadStatus, shared by home, /pal and the move menu
│   ├── settings/settings.ts    # /settings: Profil + Dépôt (Sync via CommitAndSync) + À propos de (version via AppInfoPort), sticky save button; "Implicite tags"/"Couleurs" delegated to the two components below (two-way bound, read on save)
│   ├── settings/implicit-tags-section.ts  # <app-implicit-tags-section>: the "Implicite tags" section of /settings — owns the tags state as a two-way model, prefilled from LoadHome.implicitTags()
│   └── settings/color-section.ts  # <app-color-section>: the "Couleurs" section of /settings — owns colorEntries as a two-way model + the palette modal (backdrop.css), prefilled from LoadHome (types/sources/boughtStates/languages/colors/implicitTags, roman/BD fallback for type)
│   ├── navigation-bar/navigation-bar.ts  # generic bottom nav bar (NavItem[] input), in app.ts
│   └── styles/
│       ├── common.css          # shared form-screen CSS, in styleUrls of init/username/settings and the two settings section components (OXC cannot evaluate an imported const in styles)
│       ├── pal-sections.css    # shared PAL section CSS (collapsible header, count, ◀/▼ triangle, item rows with the ⋮ actions button and the .item-dates line), in styleUrls of home, pal-year and pal-item-row
│       └── backdrop.css        # shared modal backdrop (.backdrop/.backdrop-blur, dims with --color--backdrop), in styleUrls of pal-menu (item menu), pal-year (year picker), pal-year/pal-edit-modal (edit modal) and settings/color-section (palette modal)
└── infrastructure/             # driven adapters implementing the domain ports; wired only in main.ts
    ├── git/
    │   ├── git.adapter.ts      # GitPort over isomorphic-git: primitives only (dir+gitdir always passed); raw errors mapped to GitError
    │   ├── paths.ts            # DOCUMENT/GIT_DIR/WORK_DIR, toUri/resolvePath/decodeUriPath
    │   ├── paths.test.ts       # Node unit tests for the path helpers + the raw-error→kind mapping
    │   ├── expo-fs.ts          # expo-file-system/legacy adapter (expoFsClient) for isomorphic-git
    │   ├── http-traced.ts      # http client wrapper logging info/refs + upload-pack traffic
    │   └── git-errors.ts       # cloneError/pullError/pushError/toGitError: raw isomorphic-git error → domain kind
    ├── secure-store/connection-store.adapter.ts  # expo-secure-store behind ConnectionStorePort
    ├── clock.adapter.ts        # SystemClockAdapter: new Date()
    ├── app-info.adapter.ts     # ExpoAppInfoAdapter: Constants.expoConfig.version (expo-constants)
    └── clipboard.adapter.ts    # ExpoClipboardAdapter: expo-clipboard setStringAsync behind ClipboardPort
```

The hexagonal rules are enforced by `src/architecture.test.ts` (ArchUnitTS, run in the node
project): `src/domain/**` must not depend on `src/infrastructure/**` or `src/ui/**` and must
not import `expo-*`, `isomorphic-git`, `react-native` or `@ng-native/*`; `src/ui/**` must not
depend on `src/infrastructure/**`. `main.ts` sits outside both folders on purpose: it is the
composition root and the only file that names adapters.

Colours and the 4/8/16/32/64 pt sizes are not hardcoded in components any more: they read the
`:root` tokens of `src/theme.css` (`var(--color--…)`, `var(--size--…)`), whose
`@media (prefers-color-scheme: dark)` block carries the dark palette, so components carry no
dark overrides of their own.

## 2. Logging

Always through `domain/logger.ts` (`logInfo(scope, message, extra?)`,
`logError(scope, err, extra?)`), which prefixes `[inku-kami:<scope>]`. Scopes in use:
`git.clone`, `git.pullRebase`, `git.initUsername`, `git.fs` (every fs adapter failure),
`git.http` (ref advertisements and pack POSTs: status, bytes, first bytes — the tool that
pinpointed the Expo Go fetch issues). **Never log secrets**: the token is only ever
logged as `hasToken: true/false`.

## 3. Error taxonomy

- The kinds and outcome types live in `domain/errors.ts`; the adapters map raw transport
  errors onto them at the port boundary (`infrastructure/git/git-errors.ts`:
  `cloneError()`/`pullError()`/`pushError()`/`toGitError()`, with the raw error riding as
  `GitError.cause`), and the UI maps kinds to French messages (`ui/repo-config.ts`).
- `CloneRepo.run()` → `CloneOutcome`: `CloneError = 'auth' | 'not-found' | 'network' |
  'invalid-url' | 'internal'`, with an optional `detail` shown in the UI.
- `Sync.pullRebase()` → `'conflict' | 'auth' | 'network'`.
- `InitUsername.run()` → `'push-failed' | 'auth' | 'conflict' | 'io'` (each has its own
  message on `/init/username`; `'auth'` is a 401/403 on push — the token may read the repo
  but not write).
- `CommitAndSync.run()` (the Sync button, `/settings`) → `SyncNowOutcome`: stages and commits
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
  (`file-format.md` §5), implemented in the domain workflows `Sync.pullRebase()` /
  `InitUsername.run()`; the adapter only executes the primitives.

## 6. Running & checks

- `npm start` — Metro; press `a` for the Android emulator, or scan the QR code with Expo Go.
- `npm run android` — launches the Android emulator.
- `npm test` — Vitest **node** project (fake native layer, no simulator): component tests
  in the per-screen `ui/**/*.test.ts` files (shared fakes in `ui/testing/app-test-setup.ts`)
  via `@ng-native/testing` (`render`, `screen`, `userEvent`), pure-helper
  tests in `domain/pal.test.ts`, `domain/pal-edit.test.ts`, `domain/commit-message.test.ts`,
  `ui/pal-local.test.ts`, `ui/pal-menu.test.ts`,
  `infrastructure/git/paths.test.ts`, the use-case test `domain/workflows/sync.test.ts`,
  and the architecture rules in `src/architecture.test.ts` (ArchUnitTS, 30 s timeout:
  it rescans all of src/ per assertion).
- `npx vitest --project android` — `*.device.ts` files run inside the real app on an
  emulator.
- `npm run typecheck` — ngc, must stay at 0 errors.
- `npm run lint` — Biome (`biome.json`), checked in CI before the tests: lint + format of the
  whole repo (src, plugins, metro/vitest configs, JSON, CSS), plus organize-imports.
  `npm run lint:fix` applies formatting and safe fixes. House settings: 2-space indent, single
  quotes, lineWidth 160, `.gitignore` honored via VCS integration. Rules switched off on
  purpose: `useReactNativePlatformComponents` and `noUnusedPrivateClassMembers` (an Angular
  `effect()` field self-registers and Biome cannot see it), `useHookAtTopLevel` (the `use…`
  composables are Angular signal helpers, not React hooks), `noConsole` (logger.ts),
  `noExplicitAny` in `*.test.ts`/`*.device.ts` (fakes). Inline Angular templates are template
  literals: Biome never reformats their content.

## 7. Commits

Conventional-commit subjects (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`), French or
English body allowed, and always the trailer:

```
Generated by Mistral Vibe.
Co-Authored-By: Mistral Vibe <vibe@mistral.ai>
```

## 8. README screenshots

The README's screenshots (`assets/screenshots/{home,pal,stats,settings}-{en,fr}.png`) are captured
on the Android emulator (`npm run android`) with a demo PAL repo, one shot per view per language
(the app language is switched via the /settings language picker), via
`adb exec-out screencap -p > assets/screenshots/<view>-<lang>.png`. They are indicative — they show
the look of the app, not pixel-perfect state. **Ask the owner before regenerating them.**

```
Generated by Mistral Vibe.
Co-Authored-By: Mistral Vibe <vibe@mistral.ai>
```
