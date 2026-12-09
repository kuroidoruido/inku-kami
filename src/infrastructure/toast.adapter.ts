import { ToastAndroid } from 'react-native';
import { ToastPort } from '../domain/ports/toast.port.ts';

/** ToastPort over Android's native toast (the app is Android-only). */
export class AndroidToastAdapter extends ToastPort {
  override show(message: string): void {
    ToastAndroid.show(message, ToastAndroid.SHORT);
  }
}
