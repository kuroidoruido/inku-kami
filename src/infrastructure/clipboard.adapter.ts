import { setStringAsync } from 'expo-clipboard';
import { ClipboardPort } from '../domain/ports/clipboard.port.ts';

/** ClipboardPort over expo-clipboard (bundled in Expo Go and in the built app). */
export class ExpoClipboardAdapter extends ClipboardPort {
  override async setText(text: string): Promise<void> {
    await setStringAsync(text);
  }
}
