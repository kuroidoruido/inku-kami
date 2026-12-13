/**
 * Refresh port: the domain calls `notify()` after a successful local write (PAL item file,
 * config.json) or after a successful pull — the UI side reloads the shared `PalDataStore`,
 * so every mounted view refreshes at once, without relaunching or re-navigating.
 */
export abstract class RefreshPort {
  abstract notify(): void;
}
