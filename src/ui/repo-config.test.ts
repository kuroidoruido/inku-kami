import { expect, test } from 'vitest';
import {
  CLONE_ERRORS,
  cloneErrorMessage,
  initErrorMessage,
  normalizeHttpsUrl,
  normalizeRootPath,
} from './repo-config.ts';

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

test('cloneErrorMessage maps internal failures to the log-pointer message', () => {
  expect(cloneErrorMessage({ ok: false, error: 'internal', detail: 'boom' }))
    .toBe('Erreur interne : boom (voir les logs [inku-kami:git.*])');
  expect(cloneErrorMessage({ ok: false, error: 'internal' }))
    .toBe('Erreur interne : inconnue (voir les logs [inku-kami:git.*])');
});

test('cloneErrorMessage maps non-internal failures to CLONE_ERRORS, detail appended in parentheses', () => {
  expect(cloneErrorMessage({ ok: false, error: 'auth' }))
    .toBe("Authentification échouée (vérifiez l'identifiant et le token).");
  expect(cloneErrorMessage({ ok: false, error: 'not-found' }))
    .toBe("Dépôt introuvable (vérifiez l'URL).");
  expect(cloneErrorMessage({ ok: false, error: 'network' }))
    .toBe("Serveur injoignable (vérifiez l'URL et la connexion).");
  expect(cloneErrorMessage({ ok: false, error: 'invalid-url' })).toBe('URL invalide.');
  expect(cloneErrorMessage({ ok: false, error: 'network', detail: 'timeout' }))
    .toBe("Serveur injoignable (vérifiez l'URL et la connexion). (timeout)");
  expect(cloneErrorMessage({ ok: false, error: 'auth', detail: '401' }))
    .toBe("Authentification échouée (vérifiez l'identifiant et le token). (401)");
});

test('initErrorMessage maps every initUsername failure kind to its French message', () => {
  expect(initErrorMessage('conflict'))
    .toBe('Conflit avec le dépôt distant : résolvez-le puis réessayez.');
  expect(initErrorMessage('auth'))
    .toBe("Accès refusé (401/403) : vérifiez le token (PAT avec droits d'écriture sur ce dépôt).");
  expect(initErrorMessage('io'))
    .toBe("Erreur locale lors de l'écriture des fichiers. Réessayez.");
  expect(initErrorMessage('push-failed'))
    .toBe("Échec de l'envoi (push). Réessayez.");
});
