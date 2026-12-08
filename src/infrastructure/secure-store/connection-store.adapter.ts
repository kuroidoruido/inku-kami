import { Injectable } from '@angular/core';
import * as SecureStore from 'expo-secure-store';
import { CONNECTION_KEY, type ConnectionInfo } from '../../domain/connection.ts';
import { ConnectionStorePort } from '../../domain/ports/connection-store.port.ts';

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
}
