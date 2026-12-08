/**
 * Connection info for the git repo backing Inku Kami. Kept out of every file: the whole
 * record lives in the secure store (see the infrastructure adapter), so a test or an agent
 * reading the repo never sees it. `tokenKey` is the secure-store key holding the PAT token;
 * the repo's own config.json references it by key, never by value (docs/file-format.md §5).
 */
export interface ConnectionInfo {
  readonly remoteUrl: string;
  /** Default branch of the remote, discovered at clone time (docs/archi.md: never hardcoded). */
  readonly branch: string;
  /** Inku Kami root inside the repo; '' means the repo root. */
  readonly rootPath: string;
  /** Forge login used for git auth — not the display name (docs/navigation.md §5.7). */
  readonly repoUsername: string;
  readonly tokenKey: string;
}

export const CONNECTION_KEY = 'inku-kami.connection';

/** Token key for a remote URL: `inku-kami.<host>.pat`. */
export function tokenKeyFor(remoteUrl: string): string {
  return `inku-kami.${new URL(remoteUrl).host}.pat`;
}
