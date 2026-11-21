# TODO

## Base app

- [x] Can see about page
- [x] Use system theme by default
- [x] Can choose theme
- [x] Can see "Ma Pile"
- [x] Can add a book to "Ma Pile"
- [ ] Can set book state to reading
- [ ] Can set book state to done
- [ ] Can set book state to abandoned

## Refactoring & fiabilité

### Priorité 1 — Fiabilité / comportement

- [x] **Expiration de session côté frontend**
  - Aujourd'hui, `BooksService` masque les erreurs (`books.set([])` sur 401) : la pile s'affiche vide sans explication quand le jeton expire.
  - À faire : sur 401 → `AuthService.logOut()` (méthode à créer) → redirection vers `/login`.
  - Introduire la symétrie `logIn`/`logOut` (actuellement impossible de se déconnecter).
  - Fichiers : `frontend/src/app/auth.service.ts`, `frontend/src/app/dashboard/books.service.ts`, `frontend/src/app/dashboard/user-dashboard.component.ts`.

- [x] **Purge des jetons expirés**
  - Les fichiers `.tokens/*.json` s'accumulent indéfiniment dans `DATA_ROOT`.
  - À faire : suppression opportuniste quand `validate_token` tombe sur un jeton expiré + un sweep au démarrage du backend.
  - Fichier : `backend/src/main.rs`.

### Priorité 2 — Cohérence / typage

- [ ] **États de lecture typés côté Rust**
  - `"reading"` / `"to-read"` / `"done"` / `"not-done"` sont des `String` éparpillées (backend et frontend).
  - À faire : `enum ReadingState` avec `serde` côté Rust (réutiliser le type TS existant `ReadingState` de `books.service.ts`).
  - Fichiers : `backend/src/main.rs`, `frontend/src/app/dashboard/books.service.ts`.

- [ ] **Nettoyer `frontend/src/app/app.spec.ts`**
  - Le test scaffold « should render title » échoue en permanence (attend un `h1` « Hello » inexistant) et pollue chaque `npm test`.
  - À faire : réécrire ou supprimer.

### Priorité 3 — Structure

- [ ] **Découper `backend/src/main.rs` (840 lignes)**
  - Modules naturels : `auth` (sessions/jetons), `users` (infos/signin), `books`, `features`.
  - Pas d'urgence, mais la prochaine fonctionnalité le rendra nécessaire.

- [ ] **Remplacer le code date/UUID fait main (~90 lignes)**
  - `days_from_civil`, `civil_from_days`, `iso8601_to_unix_ms`, `unix_ms_to_iso8601`, `uuid_v7`.
  - Option : crates `chrono` + `uuid` (si on accepte les dépendances).

- [ ] **Dédupliquer les styles `login`/`signin`**
  - `.field`, `.btn`, `.auth-hero`, `.auth-alt` sont copiés-collés entre les deux composants (~100 lignes chacun).
  - À faire : style partagé.

### Divers (anecdotique)

- [ ] **Salutation selon l'heure**
  - « Bonsoir » est codé en dur dans le dashboard ; le PO accepte `Bonsoir|Bonjour`.
  - Fichier : `frontend/src/app/dashboard/user-dashboard.component.ts`.

- [ ] **Filtre annuel « Tous » ?**
  - Le commentaire du test dit « all books from this year » ; `startOfYear` est présent dans `infos.json` mais pas encore utilisé.
  - À clarifier : faut-il filtrer les livres selon l'année de lecture ?
