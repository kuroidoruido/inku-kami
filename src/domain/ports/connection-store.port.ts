import type { ConnectionInfo } from '../connection.ts';

/**
 * Port for the secure store holding the connection entry (`inku-kami.connection`) and the
 * PAT token under its own per-host key. The token never leaves this store for a file.
 * Abstract so components stay loadable in Node tests; the expo-secure-store implementation
 * is only registered in `main.ts`.
 */
export abstract class ConnectionStorePort {
  abstract has(): Promise<boolean>;
  abstract save(info: ConnectionInfo, token: string): Promise<void>;
  abstract get(): Promise<ConnectionInfo | null>;
  abstract getToken(): Promise<string | null>;
}
