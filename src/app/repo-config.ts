import type { CloneError } from './services/git.service.ts';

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
