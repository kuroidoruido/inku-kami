/**
 * The app's default commit message: a conventional-commit `chore` scoped to the Inku Kami
 * root inside the repo — `chore(inku-kami): update` at the repo root, `chore(<rootPath>): update`
 * when the app works in a subfolder of a larger repo (docs/archi.md). Kept in this pure module
 * (no isomorphic-git/expo imports) so Node tests can load it.
 */
export function defaultCommitMessage(rootPath: string): string {
  return `chore(${rootPath || 'inku-kami'}): update`;
}
