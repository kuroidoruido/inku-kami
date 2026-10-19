# AGENTS.md - Inku Kami

## Structure du projet
- `frontend/` (Angular v22, standalone, signals) : code applicatif. Voir `frontend/AGENTS.md` pour les conventions Angular détaillées.
- `backend/` (Rust Poem + OpenAPI) : sert sur `http://127.0.0.1:8000`, expose `/api/health`, `/docs`, `/api.json`. Le health renvoie `{status:"READY", version: CARGO_PKG_VERSION}`.
- `e2e/` (Playwright) : smoke tests ciblant le frontend (`/`, `/about`) et le backend via le proxy frontend (`/api/health`).
- Monorepo via **npm workspaces** (racine gère `backend`, `frontend`, `e2e`).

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
- `backend/Cargo.toml`, `backend/src/main.rs`
- `frontend/angular.json`, `frontend/proxy.conf.json`, `frontend/package.json`
- `package.json` (racine, workspaces + scripts)
- `.github/workflows/playwright.yml`