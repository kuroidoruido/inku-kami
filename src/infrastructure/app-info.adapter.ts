import { Injectable } from '@angular/core';
import Constants from 'expo-constants';
import { AppInfoPort } from '../domain/ports/app-info.port.ts';

/** AppInfoPort over the bundled Expo manifest: `Constants.expoConfig.version`. */
@Injectable()
export class ExpoAppInfoAdapter extends AppInfoPort {
  override version(): string | null {
    return Constants.expoConfig?.version ?? null;
  }
}
