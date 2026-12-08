/**
 * App metadata the UI shows. A port so the UI stays loadable in Node tests: the concrete
 * reads the bundled Expo manifest, and is only registered in main.ts.
 */
export abstract class AppInfoPort {
  /**
   * The app version of the bundled manifest (app.json's `version`). CI sets it from the git
   * tag before building, so a built APK's version is the tag's (v1.2.3 → "1.2.3").
   */
  abstract version(): string | null;
}
