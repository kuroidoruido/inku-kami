# Design

## Current state

`.github/workflows/ci.yml`, job `release`, step "Changelog since the last release":

```yaml
SUBJECTS="$(git log --format='%s' "$RANGE")"
```

The subjects are then grouped feat/fix/misc into CHANGELOG.md.

## Change

```yaml
SUBJECTS="$(git log --format='%s' "$RANGE" -- . ':(exclude)TODO.md')"
```

Git pathspec semantics give exactly the wanted rule for free:

- `-- . ':(exclude)TODO.md'` = "commits touching any path except TODO.md".
- A commit whose only changed file is `TODO.md` touches no remaining path → excluded (history simplification drops it).
- A commit touching `TODO.md` AND something else still matches `.` → kept.

Verified on the real history: `chore(todo): update` commits disappear; `feat(translate)…` commits that also touched TODO.md remain.

## Alternatives considered

- Per-commit file listing (`git show --name-only` + "only TODO.md" test): equivalent result, more code, slower in CI. Rejected.
- Filtering subjects by regex (`grep -v 'chore(todo)'`): would also drop commits that touch real code with a todo-ish subject. Rejected — path-based is precise.

## Notes

- `TODO.md` is the owner's personal file (AGENTS.md): the filter references its PATH only, never its content.
- The exclusion applies at any depth for the basename `TODO.md`; there is a single root `TODO.md` in this repo. Root-anchoring (`':(exclude)/TODO.md'`) is possible if a nested TODO.md ever appears.
