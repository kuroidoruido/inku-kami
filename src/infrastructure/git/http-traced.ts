import http from 'isomorphic-git/http/web';
import { logInfo } from '../../domain/logger.ts';

/**
 * Wrap the web http client to log the status and first bytes of every ref advertisement
 * (info/refs), so a silently empty body coming back from RN's fetch shows up in the logs.
 * Advertisements are small, so they are collected whole; other responses stream through.
 */
export function tracedHttp() {
  // The web client returns either a ReadableStream-backed async iterator or a plain array.
  const asAsyncIterator = (body: unknown): AsyncIterator<Uint8Array> => {
    const b = body as AsyncIterable<Uint8Array> & Iterable<Uint8Array>;
    if (b[Symbol.asyncIterator]) return b[Symbol.asyncIterator]();
    const sync = b[Symbol.iterator]();
    return {
      next: async () => sync.next(),
      return: async () => {
        sync.return?.();
        return { value: undefined, done: true };
      },
    };
  };
  return {
    request: async (req: Parameters<typeof http.request>[0]) => {
      const res = await http.request(req);
      const isInfoRefs = /info\/refs/.test(req.url);
      const isPackPost = /git-upload-pack$/.test(req.url) && (req.method ?? 'GET') === 'POST';
      if ((!isInfoRefs && !isPackPost) || !res.body) return res;
      let count = 0;
      let head = '';
      const iter = asAsyncIterator(res.body);
      const tee: AsyncIterable<Uint8Array> = {
        [Symbol.asyncIterator]() {
          return {
            next: async () => {
              const { value, done } = await iter.next();
              if (value) {
                count += value.byteLength;
                if (head.length < 120) {
                  head += Buffer.from(value)
                    .toString('latin1')
                    .slice(0, 120 - head.length);
                }
              }
              if (done) {
                logInfo('git.http', isInfoRefs ? 'info/refs' : 'upload-pack POST', {
                  url: req.url,
                  status: res.statusCode,
                  bytes: count,
                  head,
                });
              }
              return { value, done };
            },
            return: async () => {
              await iter.return?.();
              return { value: undefined, done: true };
            },
          };
        },
      };
      return { ...res, body: tee as unknown as typeof res.body };
    },
  };
}

export const httpTraced = tracedHttp();
