import type { CloneError, CloneFailure } from './services/git.service.ts';

/** User-facing messages for clone failures (shared with the Settings screen). */
export const CLONE_ERRORS: Record<Exclude<CloneError, 'internal'>, string> = {
  auth: "Authentification échouée (vérifiez l'identifiant et le token).",
  'not-found': "Dépôt introuvable (vérifiez l'URL).",
  network: "Serveur injoignable (vérifiez l'URL et la connexion).",
  'invalid-url': 'URL invalide.',
};

/** Normalise a repo URL: strips a trailing slash; '' when not https. */
export function normalizeHttpsUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' ? url.toString().replace(/\/+$/, '') : null;
  } catch {
    return null;
  }
}

/** Normalise a root path: no leading/trailing slashes; '' = repo root. */
export function normalizeRootPath(raw: string): string {
  return raw.trim().replace(/^\/+|\/+$/g, '');
}

/** Map a clone failure to its user-facing message (shared by /init and /settings). */
export function cloneErrorMessage(outcome: CloneFailure): string {
  if (outcome.error === 'internal') {
    return `Erreur interne : ${outcome.detail ?? 'inconnue'} (voir les logs [inku-kami:git.*])`;
  }
  return CLONE_ERRORS[outcome.error] + (outcome.detail ? ` (${outcome.detail})` : '');
}

/** Map an initUsername failure to its user-facing message (shared by /settings and /init/username). */
export function initErrorMessage(error: 'push-failed' | 'auth' | 'conflict' | 'io'): string {
  switch (error) {
    case 'conflict':
      return 'Conflit avec le dépôt distant : résolvez-le puis réessayez.';
    case 'auth':
      return "Accès refusé (401/403) : vérifiez le token (PAT avec droits d'écriture sur ce dépôt).";
    case 'io':
      return "Erreur locale lors de l'écriture des fichiers. Réessayez.";
    case 'push-failed':
      return "Échec de l'envoi (push). Réessayez.";
  }
}
