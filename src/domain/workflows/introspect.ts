import { Injectable, inject } from '@angular/core';
import { treeLines } from '../tree.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';

/** The debug view's content: the target directory's label and its `tree`-style lines. */
export interface IntrospectResult {
  /** The inspected directory: the connection's rootPath, or "." for the repo root. */
  readonly root: string;
  /** The `tree`-like listing of the directory's files, one line per entry. */
  readonly lines: readonly string[];
}

/**
 * The "Introspecter" button of the debug section (Settings, debug mode on): the raw
 * `tree`-like listing of the directory the app works in (the connection's rootPath) inside
 * the repo — every worktree file under it, as relative paths rendered by {@link treeLines}.
 */
@Injectable()
export class Introspect {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);

  async run(): Promise<IntrospectResult> {
    const info = await this.store.get();
    const root = info?.rootPath ?? '';
    const prefix = root ? `${root}/` : '';
    const files = (await this.git.listWorkFiles())
      .filter((f) => f.startsWith(prefix))
      .map((f) => f.slice(prefix.length));
    return { root: root || '.', lines: treeLines(root || '.', files) };
  }
}
