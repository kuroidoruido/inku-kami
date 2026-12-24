# Inku Kami <img src="assets/icon.png" align="right" width="72" alt="Inku Kami logo">

[English](#english) · [Français](#francais)

![release](https://img.shields.io/github/v/release/kuroidoruido/inku-kami)
![license](https://img.shields.io/github/license/kuroidoruido/inku-kami)
![android](https://img.shields.io/badge/Android-Expo-3DDC84?logo=android)
[![komi-store](https://img.shields.io/badge/Komi_Store-Download-7C4DFF?logo=github)](https://github.com/komi-store/komi-store)
![en](https://img.shields.io/badge/dynamic/json?url=https://raw.githubusercontent.com/kuroidoruido/inku-kami/main/badges/translations.json&query=%24.en&label=en&color=blue)
![fr](https://img.shields.io/badge/dynamic/json?url=https://raw.githubusercontent.com/kuroidoruido/inku-kami/main/badges/translations.json&query=%24.fr&label=fr&color=blue)
[![coverage](https://img.shields.io/badge/dynamic/json?url=https://raw.githubusercontent.com/kuroidoruido/inku-kami/main/badges/coverage.json&query=%24.lines&label=coverage&color=blue)](https://kuroidoruido.github.io/inku-kami/coverage/)

<a id="english"></a>

## English

**Inku Kami is an Android app for your PAL — your "Pile À Lire" (to-read stack).** Your books
live in plain markdown files (`2026.md`, …) inside a git repository you own, and the app keeps
that repo in sync: every change is committed and pushed, every device pulls the latest. Your
reading list becomes a small, versioned, multi-device "second brain".

<img src="assets/readme/how-it-works.svg" alt="PAL files sync through your git repo to every device" width="100%">

**Get started:** download the latest APK from the
[releases](https://github.com/kuroidoruido/inku-kami/releases) — or find **Inku Kami** directly in
[Komi Store](https://github.com/komi-store/komi-store), which indexes every release that ships an
APK — install it, and on first launch
pick the git repo to use (HTTPS URL, forge login, personal access token — the token never leaves
your device's secure storage).

#### Home

|                                                                                                                                                 |                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="assets/screenshots/home-en-light.png" alt="light" width="48%"> <img src="assets/screenshots/home-en-dark.png" alt="dark" width="48%"> | Your current reads, to-read pile and finished books at a glance, with a greeting that follows the time of day. Add a book, move it between sections, and everything is written back to the PAL and synced. |

#### Complete view

|                                                                                                                                             |                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Every book of a year in one full list, with a year picker to browse your whole history — read, reading, to read and abandoned side by side. | <img src="assets/screenshots/pal-en-light.png" alt="light" width="48%"> <img src="assets/screenshots/pal-en-dark.png" alt="dark" width="48%"> |

#### Stats

|                                                                                                                                                   |                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="assets/screenshots/stats-en-light.png" alt="light" width="48%"> <img src="assets/screenshots/stats-en-dark.png" alt="dark" width="48%"> | How your reading goes: books per year and per month, and breakdowns by type, source, purchase state and language — so you can see what you actually read. |

#### Settings

|                                                                                                                                                                                            |                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Your display name, the app language (System / English / Français), implicit tags and colors, plus the repository section with one-tap **Sync** — your PAL is committed, pulled and pushed. | <img src="assets/screenshots/settings-en-light.png" alt="light" width="48%"> <img src="assets/screenshots/settings-en-dark.png" alt="dark" width="48%"> |

---

<a id="francais"></a>

## Français

**Inku Kami est une application Android pour votre PAL — votre « Pile À Lire ».** Vos livres
vivent dans de simples fichiers markdown (`2026.md`, …) dans un dépôt git qui vous appartient,
et l'application synchronise ce dépôt : chaque modification est commitée et poussée, chaque appareil
récupère la dernière version. Votre liste de lecture devient un petit « second cerveau » versionné
et multi-appareils.

<img src="assets/readme/how-it-works.svg" alt="Les fichiers PAL se synchronisent via votre dépôt git vers chaque appareil" width="100%">

**Pour commencer :** téléchargez le dernier APK depuis les
[releases](https://github.com/kuroidoruido/inku-kami/releases) — ou retrouvez **Inku Kami**
directement dans [Komi Store](https://github.com/komi-store/komi-store), qui indexe chaque release
publiant un APK — installez-le, puis au premier
lancement choisissez le dépôt git à utiliser (URL HTTPS, identifiant du forge, jeton d'accès
personnel — le jeton ne quitte jamais le stockage sécurisé de votre appareil).

#### Accueil

|                                                                                                                                                 |                                                                                                                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="assets/screenshots/home-fr-light.png" alt="light" width="48%"> <img src="assets/screenshots/home-fr-dark.png" alt="dark" width="48%"> | Vos lectures en cours, votre pile à lire et vos livres terminés d'un coup d'œil, avec une salutation adaptée à l'heure de la journée. Ajoutez un livre, déplacez-le entre les sections : tout est réécrit dans la PAL et synchronisé. |

#### Vue complète

|                                                                                                                                                                        |                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Tous les livres d'une année dans une liste complète, avec un sélecteur d'année pour parcourir tout votre historique — lus, en cours, à lire et abandonnés côte à côte. | <img src="assets/screenshots/pal-fr-light.png" alt="light" width="48%"> <img src="assets/screenshots/pal-fr-dark.png" alt="dark" width="48%"> |

#### Statistiques

|                                                                                                                                                   |                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="assets/screenshots/stats-fr-light.png" alt="light" width="48%"> <img src="assets/screenshots/stats-fr-dark.png" alt="dark" width="48%"> | Votre lecture en chiffres : livres par année et par mois, et répartition par type, source, état d'achat et langue — pour voir ce que vous lisez vraiment. |

#### Réglages

|                                                                                                                                                                                                                                                |                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Votre nom affiché, la langue de l'application (Système / English / Français), les balises implicites et les couleurs, ainsi que la section dépôt avec une synchronisation **Sync** en un appui — votre PAL est commitée, récupérée et poussée. | <img src="assets/screenshots/settings-fr-light.png" alt="light" width="48%"> <img src="assets/screenshots/settings-fr-dark.png" alt="dark" width="48%"> |

---

_Developers: see [docs/](docs/)._
