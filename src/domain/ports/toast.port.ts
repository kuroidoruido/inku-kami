/**
 * Toast port: short system messages ("Mode développeur activé"…). Abstract so the UI stays
 * loadable in Node tests; the adapter (infrastructure/toast.adapter.ts, react-native's
 * ToastAndroid) is wired only in main.ts.
 */
export abstract class ToastPort {
  /** Show a short system toast. */
  abstract show(message: string): void;
}
