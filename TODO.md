# Inku Kami

## High

- [x] Feat: Init the store
- [x] Feat: Import the store
- [x] Feat: Welcome message
- [x] CI: Setup github actions Android build + release
- [x] Feat: commit name
- [x] Feat: Can change repo settings
- [x] Feat: Sync on startup
- [x] Feat: Can change username
- [x] Feat: Can manually sync
- [x] Fix: scroll quand champ ouvert
- [x] Fix: Navbar visible pendant le load
- [x] Fix: Sync button always in blue
- [x] Feat: Can see on home the "reading" books
- [x] CI: apk named "inku-kami-vX.Y.Z.apk"
- [x] CI: optimize apk ?
- [x] Feat: Can open "to read" book list
- [x] Feat: Can see all books
- [x] Feat: Can see book count in a section on home
- [x] Feat: Can navigate to a previous year
- [x] Feat: Can add a book using one text field and correct formatting
- [x] Feat: Can copy a book entry in the clipboard
- [x] Feat: Can change status of an entry (available transitions: "to read" => "reading", "reading" => "read", "reading" => "abandoned")
- [x] Feat: Add About section with app version

## Medium

- [x] CI: changelog in release note
- [x] Feat: add debug view with file tree
- [x] Feat: add latest commits history in debug view
- [x] Feat: better commit naming
- [x] Feat: Optimize commits
- [x] Feat: Sync in background on startup
- [x] Feat: Show start/end year date on complete view
- [x] Fix: Add ended tag when pass to state Read / Abandoned
- [x] Fix: Add started tag when pass to state Reading
- [x] Feat: Show started/ended date on complete view
- [x] Fix: commit name on manual sync
- [x] Fix: app version
- [x] Feat: Can edit a book entry
- [x] Feat: Can define implicit tags
- [x] Feat: Can set a color on each book type in settings (used in stats + on book list)
- [x] Feat: Can see stats by year or globally on book type
- [x] Feat: Can see total read / abandoned books
- [x] Feat: Can see stats on bought state
- [x] Feat: Can see stats on source
- [x] Feat: Can see stats globally read book by year
- [x] Feat: Can see stats by year read book by month (book is in month if ended on the month)
- [x] Feat: Can search a book
- [x] Feat: Can set a color on each book source in settings (used on stats)
- [x] Feat: Can set a color on each book bought state in settings (used on stats)
- [x] Feat: Can see book type color in home/complete view book list
- [x] Feat: Can reorder books
- [x] Feat: dev view have raw config.json view
- [x] Chore: English translation
- [x] Feat(translate): Can set the app language French/English
- [ ] Doc: add to readme some app screenshot
- [ ] Doc: add translation status badges in README.md
- [ ] Feat(book-add): Can have autocompletion on tags
- [ ] CI: apk signature
- [ ] Fix(settings): move save notification just under Save button
- [ ] Fix(sync): sync on app close / phone sleep does not work

## Low

- [ ] Feat(book-add):
- [ ] Feat(search): Can select sort criteria
- [ ] Feat(search): Can see the year from which the book come from
- [ ] Feat(parser): File validation with errors / warnings
- [ ] Feat(settings): Can set startOfYear and endOfYear
- [ ] Feat(sync): Prefix all commit messages
- [ ] Feat(settings): Can set default startOfYear and endOfYear in settings
- [ ] Feat(update): update notification (based on Github release)
- [ ] CI: Make it works with [Komi Store](https://github.com/komi-store/komi-store)
- [ ] Feat(settings): Can see the app in light/dark/system
- [ ] Feat(series): Detect series
- [ ] Feat(setup): Can init a new year from the app
- [ ] Feat(style): uniformize all icons style
- [ ] Feat(update): changelog in app
- [ ] CI: v1.0.0

## Lowest

- [ ] Feat(gamification): "Order game" (put 2 books on screen, decide your preference, make comparison up to reading stack is sorted)
- [ ] Feat(translate): Can write the .md files in French or English (specifying the language in the fontmatter section)
- [ ] Feat(offline): Can use the app without git remote (skip config on startup, configure it later on empty directory or empty repo later)
