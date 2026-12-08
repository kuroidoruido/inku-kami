import { expect, test } from 'vitest';
import { CLONE_ERRORS, normalizeHttpsUrl, normalizeRootPath } from './repo-config.ts';

test('normalizeHttpsUrl accepts https only and strips trailing slashes', () => {
  expect(normalizeHttpsUrl('https://github.com/a/b.git/')).toBe('https://github.com/a/b.git');
  expect(normalizeHttpsUrl('http://github.com/a/b')).toBeNull();
  expect(normalizeHttpsUrl('git@github.com:a/b.git')).toBeNull();
  expect(normalizeHttpsUrl('not a url')).toBeNull();
});

test('normalizeRootPath strips slashes, empty means repo root', () => {
  expect(normalizeRootPath('/inku-kami/')).toBe('inku-kami');
  expect(normalizeRootPath('  ')).toBe('');
});

test('CLONE_ERRORS covers every non-internal clone error with a French message', () => {
  expect(Object.keys(CLONE_ERRORS).sort()).toEqual(['auth', 'invalid-url', 'network', 'not-found']);
  for (const message of Object.values(CLONE_ERRORS)) {
    expect(typeof message).toBe('string');
    expect(message.length).toBeGreaterThan(0);
  }
});
