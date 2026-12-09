import { Injectable } from '@angular/core';
import * as SecureStore from 'expo-secure-store';
import { CONNECTION_KEY, type ConnectionInfo } from '../../domain/connection.ts';
import { ConnectionStorePort } from '../../domain/ports/connection-store.port.ts';

/** Secure-store key of the debug-mode flag (toggled by 6 taps on the version in Settings). */
const DEBUG_KEY = 'inku-kami.debug';

/** Connection info + PAT token in expo-secure-store (Android keystore), never in a file. */
@Injectable()
export class SecureStoreConnectionAdapter extends ConnectionStorePort {
  override async has(): Promise<boolean> {
    return (await SecureStore.getItemAsync(CONNECTION_KEY)) !== null;
  }

  override async save(info: ConnectionInfo, token: string): Promise<void> {
    await SecureStore.setItemAsync(CONNECTION_KEY, JSON.stringify(info));
    await SecureStore.setItemAsync(info.tokenKey, token);
  }

  override async get(): Promise<ConnectionInfo | null> {
    const raw = await SecureStore.getItemAsync(CONNECTION_KEY);
    return raw ? (JSON.parse(raw) as ConnectionInfo) : null;
  }

  override async getToken(): Promise<string | null> {
    const info = await this.get();
    return info ? SecureStore.getItemAsync(info.tokenKey) : null;
  }

  override async isDebug(): Promise<boolean> {
    return (await SecureStore.getItemAsync(DEBUG_KEY)) === '1';
  }

  override async setDebug(on: boolean): Promise<void> {
    await SecureStore.setItemAsync(DEBUG_KEY, on ? '1' : '0');
  }
}
