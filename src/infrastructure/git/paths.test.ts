import { expect, test, vi } from 'vitest';

// paths.ts reads LegacyFS.documentDirectory at module load, and the real expo-file-system/legacy
// pulls in React Native source Node cannot parse: fake it, the way the ngNative plugin fakes the
// rest of the native side. Expectations below are computed from the exported DOCUMENT_URI /
// DOCUMENT_PATH constants, so they hold whatever documentDirectory the fake provides.
vi.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///data/user/0/com.foo%40bar/files/Documents/',
}));

import { cloneError, pullError, pushError } from './git-errors.ts';
import {
  decodeUriPath,
  DOCUMENT_PATH,
  DOCUMENT_URI,
  parentDir,
  resolvePath,
  toUri,
  WORK_DIR,
} from './paths.ts';

test('decodeUriPath strips the file:// prefix and decodes percent-encoding', () => {
  expect(decodeUriPath('file:///a/b%20c')).toBe('/a/b c');
  expect(decodeUriPath('file:///data%2Fuser%2F0%2Ffiles%2F')).toBe('/data/user/0/files/');
});

test('decodeUriPath decodes repeatedly until stable (Expo Go double-encodes %2540)', () => {
  expect(decodeUriPath('file:///a%2520b')).toBe('/a b');
  expect(decodeUriPath('file:///a%25252Fb')).toBe('/a/b');
});

test('decodeUriPath keeps plain paths as-is and survives invalid escapes', () => {
  expect(decodeUriPath('/a/b c')).toBe('/a/b c');
  expect(decodeUriPath('/a%zz')).toBe('/a%zz'); // decodeURIComponent throws: keep what we have
});

test('resolvePath passes absolute paths through, stripping trailing /.', () => {
  expect(resolvePath('/a/b')).toBe('/a/b');
  expect(resolvePath('/a/b/')).toBe('/a/b');
  expect(resolvePath('/a/b/.')).toBe('/a/b');
  expect(resolvePath('/')).toBe('/');
});

test('resolvePath resolves workdir-relative paths against WORK_DIR', () => {
  expect(resolvePath('.')).toBe(WORK_DIR); // isomorphic-git stats lstat('.')
  expect(resolvePath('config.json')).toBe(`${WORK_DIR}/config.json`);
  expect(resolvePath('sub/dir/file')).toBe(`${WORK_DIR}/sub/dir/file`);
});

test('toUri passes file:// URIs through unchanged', () => {
  expect(toUri('file:///already/a%20uri')).toBe('file:///already/a%20uri');
});

test('toUri maps a decoded path under DOCUMENT_PATH back onto the encoded DOCUMENT_URI', () => {
  if (!DOCUMENT_PATH) return; // no documentDirectory in this fake: nothing to map onto
  expect(toUri(`${DOCUMENT_PATH}inku-kami/work`)).toBe(`${DOCUMENT_URI}inku-kami/work`);
  expect(toUri(DOCUMENT_PATH.slice(0, -1))).toBe(DOCUMENT_URI.slice(0, -1)); // prefix alone
});

test('toUri percent-encodes other paths segment by segment', () => {
  expect(toUri('/tmp/a b/c@d')).toBe('file:///tmp/a%20b/c%40d');
  expect(toUri('/plain/path')).toBe('file:///plain/path');
});

test('parentDir returns the directory part without importing path', () => {
  expect(parentDir('/a/b/c')).toBe('/a/b');
  expect(parentDir('/a/b/')).toBe('/a/b');
  expect(parentDir('/a')).toBe('/');
  expect(parentDir('/')).toBe('/');
  expect(parentDir('relative')).toBe('/');
});

test('cloneError maps HTTP statuses: 401/403 auth, 404 not-found, other numbers network', () => {
  expect(cloneError({ data: { statusCode: 401 } })).toBe('auth');
  expect(cloneError({ data: { statusCode: 403 } })).toBe('auth');
  expect(cloneError({ data: { statusCode: 404 } })).toBe('not-found');
  expect(cloneError({ data: { statusCode: 500 } })).toBe('network');
  expect(cloneError({ data: { statusCode: 301 } })).toBe('network');
  // status may also ride on code (e.g. errors thrown by the http layer)
  expect(cloneError({ code: 401 })).toBe('auth');
  expect(cloneError({ code: 404 })).toBe('not-found');
});

test('cloneError maps network-ish messages to network', () => {
  expect(cloneError(new Error('Network request failed'))).toBe('network');
  expect(cloneError(new Error('Failed to fetch'))).toBe('network');
  expect(cloneError(new Error('NetworkError when attempting to fetch resource.'))).toBe('network');
  expect(cloneError(new Error('ECONNREFUSED 127.0.0.1:443'))).toBe('network');
  expect(cloneError(new Error('getaddrinfo ENOTFOUND example.com'))).toBe('network');
  expect(cloneError(new Error('EAI_AGAIN'))).toBe('network');
});

test('cloneError maps everything else (incl. NotFoundError without status) to internal', () => {
  expect(cloneError(new Error('NotFoundError: could not find ref "refs/heads/main"'))).toBe('internal');
  expect(cloneError(new Error('some adapter bug'))).toBe('internal');
  expect(cloneError(null)).toBe('internal');
  expect(cloneError(undefined)).toBe('internal');
  expect(cloneError({ code: 'NotFoundError' })).toBe('internal'); // string code, no status
});

test('pullError maps conflict messages to conflict, before any status mapping', () => {
  expect(pullError(new Error('Merge conflict in config.json'))).toBe('conflict');
  expect(pullError(new Error('CONFLICT (content): automatic merge failed'))).toBe('conflict');
  // conflict wins even when the error also carries an auth status
  expect(pullError({ data: { statusCode: 401 }, message: 'conflict while rebasing' })).toBe('conflict');
});

test('pullError keeps auth and maps everything else to network', () => {
  expect(pullError({ data: { statusCode: 401 } })).toBe('auth');
  expect(pullError({ data: { statusCode: 403 } })).toBe('auth');
  expect(pullError({ code: 401 })).toBe('auth');
  expect(pullError({ data: { statusCode: 404 } })).toBe('network'); // not-found collapses to network
  expect(pullError({ data: { statusCode: 500 } })).toBe('network');
  expect(pullError(new Error('Network request failed'))).toBe('network');
  expect(pullError(new Error('NotFoundError: could not find ref'))).toBe('network'); // internal collapses too
  expect(pullError(null)).toBe('network');
});

test('pushError maps 401/403 to auth (token may read but not write), everything else to push-failed', () => {
  expect(pushError({ data: { statusCode: 403 } })).toBe('auth');
  expect(pushError({ data: { statusCode: 401 } })).toBe('auth');
  expect(pushError({ code: 403 })).toBe('auth');
  expect(pushError({ data: { statusCode: 404 } })).toBe('push-failed');
  expect(pushError({ data: { statusCode: 500 } })).toBe('push-failed');
  expect(pushError(new Error('Network request failed'))).toBe('push-failed');
  expect(pushError(null)).toBe('push-failed');
});

test('toUri still percent-encodes when documentDirectory is undefined', async () => {
  vi.resetModules();
  vi.doMock('expo-file-system/legacy', () => ({ documentDirectory: undefined }));
  try {
    const mod = await import('./paths.ts');
    expect(mod.DOCUMENT_URI).toBe('');
    expect(mod.DOCUMENT_PATH).toBe('');
    expect(mod.toUri('/a b')).toBe('file:///a%20b');
    expect(mod.resolvePath('x')).toBe(`${mod.WORK_DIR}/x`);
  } finally {
    vi.doUnmock('expo-file-system/legacy');
    vi.resetModules();
  }
});
