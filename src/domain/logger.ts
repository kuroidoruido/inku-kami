/**
 * Structured console logs for on-device debugging. They stay in the code permanently: on a
 * phone there is no other way to see why a git operation failed. Everything sensitive (the
 * PAT token) must never be passed here — log flags like hasToken, not values.
 */
export function logInfo(scope: string, message: string, extra?: Record<string, unknown>): void {
  console.log(`[inku-kami:${scope}] ${message}`, extra ? JSON.stringify(extra) : '');
}

/** The fields of an isomorphic-git/http error worth logging (the raw error rides as cause). */
interface LoggableError {
  name?: string;
  message?: string;
  code?: string;
  data?: { statusCode?: number; statusMessage?: string; response?: unknown };
}

export function logError(scope: string, err: unknown, extra?: Record<string, unknown>): void {
  const e = err as LoggableError;
  console.error(
    `[inku-kami:${scope}]`,
    JSON.stringify({
      name: e?.name,
      message: e?.message,
      code: e?.code,
      statusCode: e?.data?.statusCode,
      statusMessage: e?.data?.statusMessage,
      response: typeof e?.data?.response === 'string' ? e.data.response.slice(0, 500) : undefined,
      ...extra,
    }),
  );
  // The raw error too: Hermes prints its stack in the Expo debugger.
  console.error(`[inku-kami:${scope}] raw:`, err);
}
