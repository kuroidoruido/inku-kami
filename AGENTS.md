# AGENTS.md - Inku Kami

## Structure du projet
- `frontend/` (Angular v22, standalone, signals) : code applicatif. Voir `frontend/AGENTS.md` pour les conventions Angular détaillées.
- `backend/` (Rust Poem + OpenAPI) : sert sur `http://127.0.0.1:8000`, expose `/api/health`, `/docs`, `/api.json`. Le health renvoie `{status:"READY", version: CARGO_PKG_VERSION}`.
- `e2e/` (Playwright) : smoke tests ciblant le frontend (`/`, `/about`) et le backend via le proxy frontend (`/api/health`).
- `maquettes/` : maquettes HTML statiques fournies par l'utilisateur (référence de design, non applicatives).
- `store-example/` : jeu de données d'exemple (comptes, `infos.json`) chargé via `npm run start:example` (`DATA_ROOT=$PWD/store-example`).
- Monorepo via **npm workspaces** (racine gère `backend`, `frontend`, `e2e`).

## Périmètre d'écriture interdit

Ces répertoires appartiennent à l'utilisateur : **interdiction absolue** de créer, modifier, déplacer, renommer ou supprimer quoi que ce soit dedans (même pour « corriger » un test ou adapter une donnée).

- `e2e/` — tests E2E, source de vérité (voir la section TDD ci-dessous).
- `maquettes/` — maquettes HTML de référence.
- `store-example/` — données d'exemple (`README.md`, `JohnJohn/infos.json`, ...).

En lecture seule, tu peux et dois les consulter pour comprendre les attentes. Toute modification de code se fait exclusivement dans `backend/` et/ou `frontend/` (et leurs fichiers de config directement nécessaires). Si un test ou une maquette semble incohérent, signale-le à l'utilisateur au lieu de le contourner.

## Ordre de priorité des sources

En cas de contradiction entre les E2E, le code et les maquettes, appliquer strictement cet ordre :

1. **Tests E2E (`e2e/`)** — autorité par défaut : routes, libellés, classes, couleurs, comportements. Le code doit s'y conformer.
2. **Code existant (`backend/`, `frontend/`)** — conventions, architecture, tokens de design, tant que les E2E ne disent pas le contraire.
3. **Maquettes (`maquettes/`)** — références **uniquement visuelles** (mise en page, hiérarchie, style). Jamais pour les comportements, les libellés exacts, les routes ou les valeurs si le code ou les E2E diffèrent.

Si un écart est trop incohérent pour être tranché (E2E contradictoire, contraste inaccessible, maquette et E2E incompatibles sur un point fonctionnel...), **ne pas contourner** : s'arrêter et demander à l'utilisateur quoi faire, en fournissant la preuve (ligne du test, extrait de maquette, comportement observé).

## Mode TDD (Test Driven Development)

Ce projet fonctionne en **mode TDD** avec les règles suivantes (à respecter impérativement) :

- **Les tests E2E sont écrits uniquement par l'utilisateur.** Il est **interdit** de créer, modifier ou supprimer des fichiers dans `e2e/` (notamment `e2e/tests/*.spec.ts`, `e2e/playwright.config.ts`, `e2e/package.json`).
- **Les tests E2E sont la source de vérité.** Avant de modifier du code backend/frontend, lis systématiquement les tests E2E concernés pour comprendre exactement ce qu'ils attendent (chemins, statuts, contenu textuel, versions...). Ne fais aucune hypothèse non vérifiée par les tests.
- **Corrige uniquement backend et frontend.** Pour faire passer les tests, tu dois modifier **uniquement** le code dans `backend/` et/ou `frontend/` (ainsi que leurs fichiers de config directement nécessaires). N'altère jamais les tests.
- **Vérifie au plus près du test qui échoue.** Pour itérer efficacement, exécute un test précis plutôt que la suite complète : `cd e2e && npx playwright test <nom-du-fichier-ou-spec>`. Le `webServer` de Playwright démarre automatiquement la stack (backend + frontend) via `npm start` à la racine ; s'ils tournent déjà, il les réutilise (`reuseExistingServer: !process.env.CI`).
- **Itère jusqu'à ce que les tests ciblés passent.** Après chaque modification dans `backend/` ou `frontend/`, relance le(s) test(s) E2E concernés pour valider le correctif. Ne considère le travail terminé que lorsque les tests E2E visés passent.
- **Piège possible : un test peut être impossible à satisfaire côté code.** Si un test échoue de façon structurelle (ex. `toContainEqual` recevant une `Promise` non résolue), cela vient du test lui-même : ne tente pas de tordre le backend/frontend pour compenser, signale-le à l'utilisateur avec la preuve d'exécution.
- **Respecte les conventions existantes.** Toute modification doit rester cohérente avec `frontend/AGENTS.md` (Angular v22, standalone, signals, etc.) et avec la structure/architecture actuelle du backend (Poem + OpenAPI).

## Commandes exactes

### Racine
- `npm start` — lance backend et frontend en parallèle via `npm-run-all` (`start:backend` + `start:frontend`). Nécessite Rust (`cargo`) + Node/npm.
- `npm run start:backend` — lance uniquement le backend.
- `npm run start:frontend` — lance uniquement le frontend.

### Backend (`backend/`)
- `npm start` — alias de `cargo run`.
- `cargo run` — démarre directement l'API Poem sur `127.0.0.1:8000`.

### Frontend (`frontend/`)
- `npm start` — lance `ng serve` (Angular v22). `proxy.conf.json` proxie `/api` vers `http://127.0.0.1:8000`.
- `npm test` — tests unitaires via `@angular/build:unit-test`.
- `npm run build` — build de production.

### E2E (`e2e/`)
- `npm run test` — lance Playwright. Le `webServer` de Playwright (`e2e/playwright.config.ts`) exécute `npm run start --prefix ..` (donc le `npm start` racine) pour démarrer automatiquement backend + frontend avant les tests. Si les services tournent déjà, il les réutilise (`reuseExistingServer: !process.env.CI`). baseURL : `http://localhost:4200`.

## Lancer les E2E localement
Dans le cadre du mode TDD, privilégie l'exécution ciblée d'un test : `cd e2e && npx playwright test smoke-tests.spec.ts` (ou un test spécifique). Le lancement complet via `npm run test` dans `e2e/` fonctionne également grâce au démarrage automatique de la stack. Si vous voulez démarrer front+back séparément, utilisez `npm start` à la racine.

## Détails sur les tests
- Smoke tests E2E (`e2e/tests/smoke-tests.spec.ts`) : titre "Inku Kami", `GET /api/health` → 200 avec `status:"READY"`, page `/about` contient `Frontend: X.Y.Z` et `Backend: X.Y.Z` (versions issues des packages).
- Frontend : builder Angular `@angular/build:unit-test`. `vitest` est présent dans `frontend/package.json` mais n'est pas utilisé par `angular.json` actuel.
- E2E : `retries: process.env.CI ? 2 : 0`, `forbidOnly: !!process.env.CI`, `workers: CI ? 1 : undefined`, reporter HTML, `screenshot: "only-on-failure"`, `trace: "on-first-retry"`.

## Références
- `frontend/AGENTS.md` — conventions Angular v22 (à respecter)
- `e2e/playwright.config.ts`, `e2e/tests/smoke-tests.spec.ts`
- `maquettes/*.html` — maquettes de référence (lecture seule)
- `store-example/README.md`, `store-example/JohnJohn/infos.json` — données d'exemple (lecture seule)
- `backend/Cargo.toml`, `backend/src/main.rs`
- `frontend/angular.json`, `frontend/proxy.conf.json`, `frontend/package.json`
- `package.json` (racine, workspaces + scripts)
- `.github/workflows/playwright.yml`