/**
 * Clipboard port: the one external capability the domain needs beyond git/storage — copying
 * a PAL line so the user can paste it into the "Ajouter un livre" field. Implemented by an
 * infrastructure adapter (expo-clipboard), wired only in main.ts.
 */
export abstract class ClipboardPort {
  /** Put text on the system clipboard. */
  abstract setText(text: string): Promise<void>;
}
