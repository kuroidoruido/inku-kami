import type { CloneError, CloneFailure, InitError } from '../domain/errors.ts';
import type { MessageKey, TranslateParams } from '../domain/i18n/translate.ts';

/** The translator used to resolve the error message keys (the component's Translate.t). */
export type TranslateFn = (key: MessageKey, params?: TranslateParams) => string;

/** Message KEY of each clone failure's user-facing message (shared with the Settings screen). */
export const CLONE_ERROR_KEYS: Record<Exclude<CloneError, 'internal'>, MessageKey> = {
  auth: 'repo.error.auth',
  'not-found': 'repo.error.notFound',
  network: 'repo.error.network',
  'invalid-url': 'repo.error.invalidUrl',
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

/**
 * Map a clone failure to its user-facing message (shared by /init and /settings). A `detail`
 * that is a message key (e.g. the domain's `error.clone.emptyRepo`) is translated; any other
 * detail (technical, from an internal error) passes through unchanged.
 */
export function cloneErrorMessage(outcome: CloneFailure, t: TranslateFn): string {
  if (outcome.error === 'internal') {
    const detail = outcome.detail ? t(outcome.detail as MessageKey) : t('repo.error.unknownDetail');
    return t('repo.error.internal', { detail });
  }
  const base = t(CLONE_ERROR_KEYS[outcome.error]);
  return outcome.detail ? `${base} (${t(outcome.detail as MessageKey)})` : base;
}

/** Map an initUsername failure to its user-facing message (shared by /settings and /init/username). */
export function initErrorMessage(error: InitError, t: TranslateFn): string {
  switch (error) {
    case 'conflict':
      return t('error.conflict');
    case 'auth':
      return t('error.accessDenied');
    case 'io':
      return t('error.io');
    case 'push-failed':
      return t('error.pushFailed');
  }
}
