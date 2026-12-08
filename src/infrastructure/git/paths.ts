import * as LegacyFS from 'expo-file-system/legacy';

// Plain, fully decoded native paths, not file:// URIs: isomorphic-git joins dir/gitdir with
// path.join, and a scheme or a leftover %40 would corrupt the joined path. expo-file-system/legacy
// accepts plain absolute paths. Expo Go's documentDirectory can be double-encoded (%2540), so
// decode until stable.
export function decodeUriPath(uri: string): string {
  let p = uri.replace(/^file:\/\//, '');
  for (let prev = ''; prev !== p; ) {
    prev = p;
    try {
      p = decodeURIComponent(p);
    } catch {
      break;
    }
  }
  return p;
}
export const DOCUMENT_URI = LegacyFS.documentDirectory ?? ''; // as Expo provides it, properly encoded
export const DOCUMENT_PATH = decodeUriPath(DOCUMENT_URI);
export const REPO_DIR = `${DOCUMENT_PATH}inku-kami`;
export const GIT_DIR = `${REPO_DIR}/repo.git`;
export const WORK_DIR = `${REPO_DIR}/work`;

/** Parent directory of a path, without importing 'path' here. */
export function parentDir(p: string): string {
  const i = p.lastIndexOf('/');
  return i > 0 ? p.slice(0, i) : '/';
}

/**
 * isomorphic-git sometimes passes workdir-relative paths (e.g. `lstat('.')`): resolve them
 * against WORK_DIR. Absolute paths and file:// URIs pass through.
 */
export function resolvePath(p: string): string {
  if (p.startsWith('/')) return p.replace(/\/+$/, '').replace(/\/\.$/, '') || '/';
  return `${WORK_DIR}/${p}`.replace(/\/+/g, '/').replace(/\/\.$/, '');
}

// expo-file-system/legacy checks permissions against file:// URI scopes, and Expo Go keeps its
// allowed scope fully percent-encoded (%40anonymous%2F… as one segment): a decoded or
// partially-encoded path never matches the prefix. isomorphic-git works with plain decoded
// paths, so the adapter maps them back onto Expo's own encoded documentDirectory URI.
export function toUri(p: string): string {
  if (p.startsWith('file://')) return p;
  if (DOCUMENT_PATH && p.startsWith(DOCUMENT_PATH)) {
    return `${DOCUMENT_URI}${p.slice(DOCUMENT_PATH.length)}`;
  }
  return `file://${p.split('/').map(encodeURIComponent).join('/')}`;
}
