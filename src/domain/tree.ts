/**
 * Render a list of repo-relative paths as a `tree`-like listing (linux `tree` style):
 * one line per entry, `├──`/`└──` connectors, `│` continuation prefixes, entries sorted by
 * name at every level. Pure, so it is unit-tested in tree.test.ts.
 */
export function treeLines(rootLabel: string, paths: readonly string[]): string[] {
  interface Node {
    name: string;
    file: boolean;
    children: Map<string, Node>;
  }
  const root: Node = { name: rootLabel, file: false, children: new Map() };
  for (const p of paths) {
    let node = root;
    for (const seg of p.split('/').filter(Boolean)) {
      let child = node.children.get(seg);
      if (!child) {
        child = { name: seg, file: false, children: new Map() };
        node.children.set(seg, child);
      }
      node = child;
    }
    node.file = true;
  }
  const lines = [rootLabel];
  const render = (node: Node, prefix: string): void => {
    const entries = [...node.children.values()].sort((a, b) => a.name.localeCompare(b.name));
    entries.forEach((child, i) => {
      const last = i === entries.length - 1;
      lines.push(prefix + (last ? '└── ' : '├── ') + child.name);
      if (!child.file) render(child, prefix + (last ? '    ' : '│   '));
    });
  };
  render(root, '');
  return lines;
}
