// Polyfills for isomorphic-git (Buffer, process.platform) must be set before that library is
// imported anywhere, so this stays the first import.
import './shims.ts';
// Expo's runtime: its fetch, whose response streams a body, and URL, TextDecoderStream and
// structuredClone. Metro runs it before this file only when something imports it, and nothing
// else does in a release build, which would then get React Native's fetch, with no body.
import 'expo';
import { withComponentInputBinding } from '@angular/router';
import { currentConditions, deviceTokens, watchConditions } from '@ng-native/device';
import { getFabricUIManager, registerPlatformComponents, styleSheetOf } from '@ng-native/fabric';
import { mount } from '@ng-native/platform';
import { provideNativeRouter } from '@ng-native/router';
import { AppRegistry, Image, Platform, processColor } from 'react-native';
// Loads the native RNSVG module so its view managers (RCTRNSVGSvgView… on Android) register —
// required for the <svg>/<circle> elements used by the stats donut.
import 'react-native-svg';
import { Translate } from './domain/i18n/translate.ts';
import { AppInfoPort } from './domain/ports/app-info.port.ts';
import { ClipboardPort } from './domain/ports/clipboard.port.ts';
import { ClockPort } from './domain/ports/clock.port.ts';
import { ConnectionStorePort } from './domain/ports/connection-store.port.ts';
import { GitPort } from './domain/ports/git.port.ts';
import { LocalePort } from './domain/ports/locale.port.ts';
import { RefreshPort } from './domain/ports/refresh.port.ts';
import { ToastPort } from './domain/ports/toast.port.ts';
import { AddItem } from './domain/workflows/add-item.ts';
import { ApplyStoredLocale } from './domain/workflows/apply-stored-locale.ts';
import { CloneRepo } from './domain/workflows/clone-repo.ts';
import { CommitAndSync } from './domain/workflows/commit-and-sync.ts';
import { CopyItem } from './domain/workflows/copy-item.ts';
import { EditItem } from './domain/workflows/edit-item.ts';
import { InitUsername } from './domain/workflows/init-username.ts';
import { Introspect } from './domain/workflows/introspect.ts';
import { LastSync } from './domain/workflows/last-sync.ts';
import { LoadHome } from './domain/workflows/load-home.ts';
import { LoadSearch } from './domain/workflows/load-search.ts';
import { LoadStats } from './domain/workflows/load-stats.ts';
import { MoveItem } from './domain/workflows/move-item.ts';
import { SaveColors } from './domain/workflows/save-colors.ts';
import { SaveImplicitTags } from './domain/workflows/save-implicit-tags.ts';
import { SaveLanguage } from './domain/workflows/save-language.ts';
import { SaveSettings } from './domain/workflows/save-settings.ts';
import { Sync } from './domain/workflows/sync.ts';
import { WriteScheduler } from './domain/workflows/write-scheduler.ts';
import { ExpoAppInfoAdapter } from './infrastructure/app-info.adapter.ts';
import { ExpoClipboardAdapter } from './infrastructure/clipboard.adapter.ts';
import { SystemClockAdapter } from './infrastructure/clock.adapter.ts';
import { IsomorphicGitAdapter } from './infrastructure/git/git.adapter.ts';
import { ExpoLocalizationAdapter } from './infrastructure/locale.adapter.ts';
import { SecureStoreConnectionAdapter } from './infrastructure/secure-store/connection-store.adapter.ts';
import { AndroidToastAdapter } from './infrastructure/toast.adapter.ts';
import { App } from './ui/app.ts';
import { GlobalStyles } from './ui/global-styles.ts';
import { PalDataStore } from './ui/pal-data.ts';
import { routes } from './ui/routes.ts';
import { registerSvgViews } from './ui/svg.ts';

registerPlatformComponents(Platform.OS);
// Teach the engine the react-native-svg element → native view-name mapping (the native module
// ships with Expo Go), so templates can use <svg>/<circle>.
registerSvgViews();

/**
 * Composition root: the only place that wires ports to adapters. The domain (workflows,
 * ports) and the UI (components, routes) never reference an infrastructure class — the
 * architecture tests in src/architecture.test.ts enforce that.
 */
const mountOptions = () => ({
  providers: [
    provideNativeRouter(routes, withComponentInputBinding()),
    // Driven adapters behind the domain ports.
    { provide: GitPort, useClass: IsomorphicGitAdapter },
    { provide: ConnectionStorePort, useClass: SecureStoreConnectionAdapter },
    { provide: ClockPort, useClass: SystemClockAdapter },
    { provide: LocalePort, useClass: ExpoLocalizationAdapter },
    { provide: AppInfoPort, useClass: ExpoAppInfoAdapter },
    { provide: ClipboardPort, useClass: ExpoClipboardAdapter },
    { provide: ToastPort, useClass: AndroidToastAdapter },
    // Domain use cases.
    Translate,
    AddItem,
    ApplyStoredLocale,
    CloneRepo,
    CopyItem,
    EditItem,
    Sync,
    CommitAndSync,
    InitUsername,
    Introspect,
    LastSync,
    LoadHome,
    LoadSearch,
    LoadStats,
    MoveItem,
    SaveColors,
    SaveImplicitTags,
    SaveLanguage,
    SaveSettings,
    WriteScheduler,
    // UI-level state. PalDataStore IS the RefreshPort: every domain write/pull notifies it.
    PalDataStore,
    { provide: RefreshPort, useExisting: PalDataStore },
  ],
  // Colours, as the integers the platform wants.
  processColor,
  // The global sheet with the :root tokens (src/theme.css, carried by GlobalStyles): the one
  // rules of which may match any node whatever component created it. Read at module scope,
  // after the class declaration — a static self-read inside the class returns null.
  globalStyles: styleSheetOf(GlobalStyles),
  // What `@media` resolves against. Without it every media query is false and a responsive
  // layout renders as its smallest case.
  conditions: currentConditions(),
  // Values only the device knows - the hairline width, which is a third of a point on a 3x
  // screen. Without it `1px` is what you get, and that is a visibly fat divider.
  tokens: deviceTokens(),
  // Turns a `require('./x.png')` into something native can load. Without it images are blank.
  resolveAssetSource: (value: unknown) => Image.resolveAssetSource(value as never),
});

if (process.env.EXPO_PUBLIC_DEVICE_TESTS) {
  // Metro was started for `vitest --project android`: the test host, not the app.
  const { startDeviceTests } = require('@ng-native/testing/device/host') as typeof import('@ng-native/testing/device/host');
  startDeviceTests({
    mount: mountOptions,
    // The host follows rotation, the theme and reduced motion as the app does.
    onMount: (app) => {
      const stopWatching = watchConditions(app.engine);
      app.applicationRef.onDestroy(stopWatching);
    },
  });
} else {
  AppRegistry.registerRunnable('main', ({ rootTag }) => {
    const app = mount(Number(rootTag), App, getFabricUIManager(), mountOptions());

    // Re-resolves the conditions when the device rotates or the theme changes. A rotation dirties
    // no component and no binding, so without this nothing re-renders and `dark:` stops following
    // the system switch. It stops with the app, which Android destroys when it recreates the
    // activity, so the app mounted in its place is the only one still watching.
    const stopWatching = watchConditions(app.engine);
    app.applicationRef.onDestroy(stopWatching);
  });
}
