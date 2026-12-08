# Inku Kami

Inku Kami is an Android app for your **PAL (Pile À Lire)** — a to-read stack backed by a git
repo (your "second brain"). Angular Native renders real native Android views; the PAL files
(`2026.md`, …) live in the repo and sync with `commit → pull --rebase → push`.

- Onboarding (`/init`): pick the git repo (HTTPS URL, forge login, PAT, optional subfolder).
- Home (`/home`): greeting; PAL lists come later.
- Settings (`/settings`): change your display name, sync the repo, edit the repo connection.

## Develop

```sh
npm start        # Metro; press a for the Android emulator, or scan the QR in Expo Go
npm run android  # Android emulator
npm test         # Vitest in Node, no emulator needed
npm run typecheck
```

## Releases

Push a tag `v*` and CI runs the tests, builds the release APK
(`android/gradlew assembleRelease`) and attaches it to the GitHub release. Releases with an
APK are indexed automatically by [Komi Store](https://github.com/komi-store/komi-store).
