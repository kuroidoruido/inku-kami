import { expect, test } from 'vitest';

// ArchUnitTS's auto-setup extends the *global* expect with toPassAsync(); this project does
// not use vitest globals, so expose the imported expect before loading the library.
(globalThis as Record<string, unknown>).expect = expect;
const { projectFiles } = await import('archunit');

// ArchUnitTS augments the global VitestAssertion interface, which this vitest version no
// longer merges into Assertion: declare the matcher here so ngc sees it too.
declare module 'vitest' {
  interface Assertion<R extends void | Promise<void> = void, T = unknown> {
    toPassAsync(options?: { allowEmptyTests?: boolean }): Promise<unknown>;
  }
}

/**
 * Hexagonal architecture rules (REFACTO.md §10), enforced with ArchUnitTS in the node
 * project:
 * - src/domain is pure: it depends on neither src/infrastructure nor src/ui, and imports no
 *   expo-*, isomorphic-git, react-native or @ng-native/* module (`@angular/core` is allowed,
 *   but only for @Injectable() on the use cases);
 * - src/ui injects the domain's ports/use cases and never depends on src/infrastructure;
 * - src/main.ts is the composition root and the only place wiring adapters (it sits outside
 *   both folders, so these rules do not constrain it).
 */

/** An import/export-from (or side-effect import) of a forbidden module specifier. */
const FORBIDDEN_MODULE =
  /(?:^|\n)\s*(?:import|export)\b[^\n'"]*?from\s*['"](?:expo[^'"]*|isomorphic-git[^'"]*|react-native[^'"]*|@ng-native\/[^'"]*)['"]|(?:^|\n)\s*import\s*['"](?:expo[^'"]*|isomorphic-git[^'"]*|react-native[^'"]*|@ng-native\/[^'"]*)['"]/;

// ArchUnitTS rescans all of src/ per assertion, which exceeds the default 5 s timeout when
// the suite runs many test files in parallel workers — hence the explicit timeout.
test('domain does not depend on infrastructure or ui files', async () => {
  await expect(projectFiles().inFolder('src/domain/**').shouldNot().dependOnFiles().inFolder('src/infrastructure/**')).toPassAsync();
  await expect(projectFiles().inFolder('src/domain/**').shouldNot().dependOnFiles().inFolder('src/ui/**')).toPassAsync();
}, 30_000);

test('domain imports no expo-*, isomorphic-git, react-native or @ng-native/* module', async () => {
  await expect(
    projectFiles()
      .inFolder('src/domain/**')
      .should()
      .adhereTo((file) => !FORBIDDEN_MODULE.test(file.content), 'domain files must not import expo-*, isomorphic-git, react-native or @ng-native/*'),
  ).toPassAsync();
}, 30_000);

test('ui does not depend on infrastructure files', async () => {
  await expect(projectFiles().inFolder('src/ui/**').shouldNot().dependOnFiles().inFolder('src/infrastructure/**')).toPassAsync();
}, 30_000);
