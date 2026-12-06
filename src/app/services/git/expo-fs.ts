import * as LegacyFS from 'expo-file-system/legacy';
import { logError } from '../logger.ts';
import { parentDir, resolvePath, toUri } from './paths.ts';

/** Map an expo-file-system failure to a Node-style error isomorphic-git understands. */
export function toFsError(err: unknown, path: string): Error {
  const e = err as { code?: string; message?: string };
  const message = e?.message ?? '';
  if (e?.code === 'ENOENT' || /FileNotFoundException|ENOENT|No such file/i.test(message)) {
    return Object.assign(new Error(`ENOENT: no such file or directory, '${path}'`), { code: 'ENOENT' });
  }
  return e as Error;
}

/** Minimal promises-style fs adapter over expo-file-system/legacy, as isomorphic-git wants. */
export function expoFs() {
  const enc = LegacyFS.EncodingType.UTF8;
  const toB64 = (data: string | Uint8Array) =>
    typeof data === 'string' ? data : Buffer.from(data).toString('base64');
  const argTypeError = () =>
    Object.assign(new TypeError('The "path" argument must be of type string'), {
      code: 'ERR_INVALID_ARG_TYPE',
    });
  const rawPromises: Record<string, (...args: any[]) => Promise<unknown>> = {
      readFile: async (rawPath: string, options?: { encoding?: string }) => {
        // isomorphic-git probes the fs with readFile() and no argument: reject cleanly.
        if (typeof rawPath !== 'string') throw argTypeError();
        const path = resolvePath(rawPath);
        try {
          if (options?.encoding === 'utf8') {
            return await LegacyFS.readAsStringAsync(toUri(path), { encoding: enc });
          }
          const b64 = await LegacyFS.readAsStringAsync(toUri(path), {
            encoding: LegacyFS.EncodingType.Base64,
          });
          return Buffer.from(b64, 'base64');
        } catch (err) {
          throw toFsError(err, path);
        }
      },
      writeFile: async (rawPath: string, data: string | Uint8Array) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        const path = resolvePath(rawPath);
        await LegacyFS.makeDirectoryAsync(toUri(parentDir(path)), { intermediates: true }).catch(() => undefined);
        if (typeof data === 'string') {
          await LegacyFS.writeAsStringAsync(toUri(path), data, { encoding: enc });
        } else {
          await LegacyFS.writeAsStringAsync(toUri(path), Buffer.from(data).toString('base64'), {
            encoding: LegacyFS.EncodingType.Base64,
          });
        }
      },
      mkdir: async (rawPath: string) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        await LegacyFS.makeDirectoryAsync(toUri(resolvePath(rawPath)), { intermediates: true });
      },
      readdir: async (rawPath: string) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        const path = resolvePath(rawPath);
        try {
          return await LegacyFS.readDirectoryAsync(toUri(path));
        } catch (err) {
          throw toFsError(err, path);
        }
      },
      rmdir: async (rawPath: string) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        await LegacyFS.deleteAsync(toUri(resolvePath(rawPath)), { idempotent: true });
      },
      unlink: async (rawPath: string) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        await LegacyFS.deleteAsync(toUri(resolvePath(rawPath)), { idempotent: true });
      },
      rename: async (rawSrc: string, rawDst: string) => {
        if (typeof rawSrc !== 'string' || typeof rawDst !== 'string') throw argTypeError();
        const src = resolvePath(rawSrc);
        const dst = resolvePath(rawDst);
        await LegacyFS.makeDirectoryAsync(toUri(parentDir(dst)), { intermediates: true }).catch(() => undefined);
        try {
          await LegacyFS.moveAsync({ from: toUri(src), to: toUri(dst) });
        } catch (err) {
          throw toFsError(err, src);
        }
      },
      stat: async (rawPath: string) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        const path = resolvePath(rawPath);
        const info = await LegacyFS.getInfoAsync(toUri(path));
        if (!info.exists) throw Object.assign(new Error(`ENOENT: stat '${path}'`), { code: 'ENOENT' });
        // Node-style Stats: isomorphic-git's normalizeStats reads mtimeMs/atimeMs/… as numbers.
        const mtimeMs = (info.modificationTime ?? 0) * 1000;
        return {
          isFile: () => !info.isDirectory,
          isDirectory: () => !!info.isDirectory,
          isSymbolicLink: () => false,
          size: info.size ?? 0,
          mode: info.isDirectory ? 0o40755 : 0o100644,
          mtime: new Date(mtimeMs),
          mtimeMs,
          atimeMs: mtimeMs,
          ctimeMs: mtimeMs,
          birthtimeMs: mtimeMs,
        };
      },
      lstat: async (rawPath: string) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        const path = resolvePath(rawPath);
        const info = await LegacyFS.getInfoAsync(toUri(path));
        if (!info.exists) throw Object.assign(new Error(`ENOENT: lstat '${path}'`), { code: 'ENOENT' });
        const mtimeMs = (info.modificationTime ?? 0) * 1000;
        return {
          isFile: () => !info.isDirectory,
          isDirectory: () => !!info.isDirectory,
          isSymbolicLink: () => false,
          size: info.size ?? 0,
          mode: info.isDirectory ? 0o40755 : 0o100644,
          mtime: new Date(mtimeMs),
          mtimeMs,
          atimeMs: mtimeMs,
          ctimeMs: mtimeMs,
          birthtimeMs: mtimeMs,
        };
      },
      readlink: async () => {
        throw new Error('symlinks not supported');
      },
      symlink: async () => {
        throw new Error('symlinks not supported');
      },
  };
  // Log every fs failure with its operation and path: the first sign of a broken adapter.
  const logged: Record<string, (...args: any[]) => Promise<unknown>> = {};
  for (const [op, fn] of Object.entries(rawPromises)) {
    logged[op] = async (...args: any[]) => {
      try {
        return await fn(...args);
      } catch (err) {
        // ENOENT and arg-type probes are normal (existence checks, fs capability probe).
        const code = (err as { code?: string })?.code;
        if (code !== 'ENOENT' && code !== 'ERR_INVALID_ARG_TYPE') {
          logError('git.fs', err, { op, path: typeof args[0] === 'string' ? args[0] : String(args[0]) });
        }
        throw err;
      }
    };
  }
  return { promises: logged };
}
