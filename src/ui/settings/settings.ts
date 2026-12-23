import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { FormField, form, required, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from '@ng-native/components';
import { Keyboard } from '@ng-native/device';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';
import { AppInfoPort } from '../../domain/ports/app-info.port.ts';
import { ConnectionStorePort } from '../../domain/ports/connection-store.port.ts';
import { ToastPort } from '../../domain/ports/toast.port.ts';
import { LastSync } from '../../domain/workflows/last-sync.ts';
import { COLOR_GROUPS, type ColorEntry, type ColorGroup, SaveColors } from '../../domain/workflows/save-colors.ts';
import { type ImplicitTagKey, type ImplicitTagState, SaveImplicitTags } from '../../domain/workflows/save-implicit-tags.ts';
import { type LanguagePreference, SaveLanguage } from '../../domain/workflows/save-language.ts';
import { SaveSettings } from '../../domain/workflows/save-settings.ts';
import { WriteScheduler } from '../../domain/workflows/write-scheduler.ts';
import { DividerComponent } from '../divider.ts';
import { FormPage } from '../form-state.ts';
import { formatDateTime } from '../format-date.ts';
import { keyboardScreenPadding } from '../keyboard-padding.ts';
import { PalDataStore } from '../pal-data.ts';
import { CLONE_ERROR_KEYS, cloneErrorMessage, initErrorMessage, normalizeHttpsUrl, normalizeRootPath } from '../repo-config.ts';
import { RepoFieldsComponent } from '../repo-fields/repo-fields.ts';
import { type ColorRow, ColorSectionComponent } from './color-section.ts';
import { GeneralSectionComponent } from './general-section.ts';
import { ImplicitTagsSectionComponent } from './implicit-tags-section.ts';

/**
 * Settings screen: one section per settings group — "Profil" (display name), "Implicite tags"
 * and "Couleurs" (their own components under settings/, two-way bound to the `tags` /
 * `colorEntries` signals read on save), "Dépôt" (Sync button + the repo's connection info, as
 * on /init) and "À propos de" (the app version, last). The save button sits in a header above
 * the scroll view, so it stays visible (sticky) whatever the content scrolls to.
 *
 * Saving with changed repo info reloads the repo: re-clone from the new remote, then store
 * the new connection entry.
 */
@Component({
  imports: [
    ColorSectionComponent,
    DividerComponent,
    FormField,
    GeneralSectionComponent,
    ImplicitTagsSectionComponent,
    Pressable,
    RepoFieldsComponent,
    SafeAreaView,
    ScrollView,
    Text,
    TextInput,
    View,
  ],
  selector: 'app-settings',
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }" [style]="screenStyle()">
      <view class="sticky-header">
        <pressable accessibilityRole="button" class="button" [disabled]="busy()" (press)="onSave()">
          <text class="button-label">{{ busy() ? t('common.saving') : t('common.save') }}</text>
        </pressable>
        @if (saved()) {
          <text class="saved" testID="saved">{{ t('settings.saved') }}</text>
        }
      </view>

      <scroll-view class="body" keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        <view class="section">
          <text class="section-title">{{ t('settings.profile.title') }}</text>
          <text class="label">{{ t('common.yourName') }}</text>
          <text-input class="input" [formField]="f.username" [placeholder]="t('settings.profile.namePlaceholder')" autoCapitalize="words" autoComplete="name" />
          @if (showFieldError(f.username)) {
            <text class="error">{{ t('common.nameRequired') }}</text>
          }
        </view>

        <app-divider testID="settings-divider" />
        <app-general-section [(language)]="language" />

        <app-divider testID="settings-divider" />
        <app-implicit-tags-section [(tags)]="tags" />

        <app-divider testID="settings-divider" />
        <app-color-section [(colorEntries)]="colorEntries" />

        <app-divider testID="settings-divider" />
        <view class="section">
          <text class="section-title">{{ t('settings.repo.title') }}</text>
          <pressable accessibilityRole="button" class="button" [class.button-secondary]="syncBusy()" [disabled]="syncBusy()" (press)="onSync()">
            <text class="button-label">{{ syncBusy() ? t('settings.syncing') : t('settings.sync') }}</text>
          </pressable>
          @if (lastSyncAt(); as d) {
            <text class="last-sync" testID="last-sync">{{ t('settings.lastSync', { date: formatLastSync(d) }) }}</text>
          }
          @if (syncResult()) {
            <text class="saved">{{ syncResult()!.committed ? t('settings.syncedCommitted', { result: syncResult()!.result }) : t('settings.syncedUpToDate', { result: syncResult()!.result }) }}</text>
          }
          @if (syncError() === 'conflict') {
            <text class="error">{{ t('error.conflict') }}</text>
          } @else if (syncError() === 'auth') {
            <text class="error">{{ t('error.accessDenied') }}</text>
          } @else if (syncError()) {
            <text class="error">{{ t('settings.syncError.network') }}</text>
          }

          <app-repo-fields [url]="f.remoteUrl" [repoUsername]="f.repoUsername" [token]="f.token" [rootPath]="f.rootPath"
            [attempted]="attempted()" />
        </view>

        <app-divider testID="settings-divider" />
        <view class="section">
          <text class="section-title">{{ t('settings.about.title') }}</text>
          <text class="label">{{ t('settings.about.version') }}</text>
          <text
            pressable
            accessibilityRole="button"
            [accessibilityLabel]="t('settings.about.versionLabel')"
            class="version"
            (press)="onVersionTap()"
          >{{ version }}</text>
        </view>

        @if (debug()) {
          <app-divider testID="settings-divider" />
          <view class="section" testID="debug-section">
            <text class="section-title">{{ t('settings.debug.title') }}</text>
            <pressable accessibilityRole="button" class="button" (press)="openDebug()">
              <text class="button-label">{{ t('settings.debug.introspect') }}</text>
            </pressable>
            @if (commitRemaining(); as r) {
              <text class="last-sync" testID="commit-countdown">{{ t('settings.debug.commitIn', { time: formatDuration(r) }) }}</text>
            } @else {
              <text class="last-sync" testID="commit-countdown">{{ t('settings.debug.noCommitPending') }}</text>
            }
            @if (pushRemaining(); as r) {
              <text class="last-sync" testID="push-countdown">{{ t('settings.debug.pushIn', { time: formatDuration(r) }) }}</text>
            } @else {
              <text class="last-sync" testID="push-countdown">{{ t('settings.debug.noPushPending') }}</text>
            }
          </view>
        }

        @if (error()) {
          <text class="error">{{ error() }}</text>
        }
      </scroll-view>
    </safe-area-view>
  `,
  styleUrls: ['../styles/common.css'],
  styles: `
    :host { flex: 1; }
    .sticky-header { padding: 12px 24px 0; gap: var(--size--half); }
    /* Horizontal padding on the body (as on home/pal/debug), not on the sections, so the
       <app-divider> between sections is exactly as wide as on the other screens. */
    .body { flex: 1; padding: 0 24px; }
    .section { gap: var(--size--half); padding: var(--size--1) 0 24px; }
    .section-title { font-size: 20px; font-weight: 700; color: var(--color--text); }

    .saved { color: var(--color--success); font-size: 13px; }
    .last-sync { color: var(--color--text-muted); font-size: 13px; }
    .button { align-items: center; padding: 14px; border-radius: 10px; background-color: var(--color--primary); }
    .button-secondary { background-color: var(--color--secondary); }
    .button-label-dark { color: var(--color--text); }
    .version { font-size: 15px; color: var(--color--text-muted); }
  `,
})
export class SettingsComponent extends FormPage {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);
  private readonly scheduler = inject(WriteScheduler);
  private readonly lastSync = inject(LastSync);
  private readonly palData = inject(PalDataStore);
  private readonly saveSettings = inject(SaveSettings);
  private readonly saveImplicitTags = inject(SaveImplicitTags);
  private readonly saveColors = inject(SaveColors);
  private readonly saveLanguage = inject(SaveLanguage);
  private readonly router = inject(Router);
  private readonly store = inject(ConnectionStorePort);
  private readonly toast = inject(ToastPort);
  private readonly keyboard = inject(Keyboard);
  private readonly appInfo = inject(AppInfoPort);

  /** App version from the bundled manifest — the git tag's version in a built APK (CI sets it). */
  protected readonly version = this.appInfo.version() ?? this.t('settings.versionUnknown');

  /** Keyboard padding of the screen's bottom edge — the shared helper (keyboard-padding.ts). */
  protected readonly screenStyle = keyboardScreenPadding(this.keyboard);

  /** Current display name, resolved by `usernameResolver` on the route (routes.ts). */
  protected readonly username = input.required<string>();

  protected readonly model = signal({ username: '', remoteUrl: '', repoUsername: '', token: '', rootPath: '' });
  // Validation messages are message KEYS, resolved by the template / <app-repo-fields> through Translate.
  protected readonly f = form(this.model, (p) => {
    required(p.username, { message: 'common.nameRequired' });
    required(p.remoteUrl, { message: 'repo.url.required' });
    required(p.repoUsername, { message: 'repo.username.required' });
    required(p.token, { message: 'repo.token.required' });
    validate(p.remoteUrl, ({ value }) => (normalizeHttpsUrl(value()) ? undefined : { kind: 'https', message: 'repo.url.httpsOnly' }));
  });
  // Prefill the display name with the resolved username once it arrives.
  private readonly prefillName = effect(() => {
    this.model.update((m) => ({ ...m, username: this.username() }));
  });
  // Prefill the repo fields with the stored connection entry and token.
  private readonly prefillRepo = (async () => {
    const info = await this.store.get();
    if (info) {
      this.model.update((m) => ({ ...m, remoteUrl: info.remoteUrl, repoUsername: info.repoUsername, rootPath: info.rootPath }));
    }
    const token = await this.store.getToken();
    if (token) this.model.update((m) => ({ ...m, token }));
    this.debug.set(await this.store.isDebug());
  })();

  /**
   * The "Générale" section's language choice (owned by <app-general-section>, which prefills
   * it from config.json's `language`): only the two-way binding target here, read on save via
   * SaveLanguage.
   */
  protected readonly language = signal<LanguagePreference>('system');

  /**
   * The "Implicite tags" section's state (owned by <app-implicit-tags-section>, which prefills
   * it from config.json's implicitTags): only the two-way binding target here, read on save
   * via SaveImplicitTags.
   */
  protected readonly tags = signal<Record<ImplicitTagKey, ImplicitTagState>>({
    source: { enabled: false, value: '' },
    'bought-state': { enabled: false, value: '' },
    language: { enabled: false, value: '' },
  });

  /**
   * The "Couleurs" section's entries per group (owned by <app-color-section>, which prefills
   * them from the PAL files + config.json): only the two-way binding target here, read on save
   * via SaveColors.
   */
  protected readonly colorEntries = signal<Record<ColorGroup, ColorRow[]>>({
    type: [],
    source: [],
    'bought-state': [],
    language: [],
  });

  /** Debug mode (the extra section with "Introspecter"), persisted in the secure store. */
  protected readonly debug = signal(false);

  private readonly destroyRef = inject(DestroyRef);
  /** Ticking clock (1 s) for the debug countdowns: the domain exposes debounce deadlines, the UI computes the remaining time. */
  protected readonly now = signal(Date.now());
  private readonly clock = setInterval(() => this.now.set(Date.now()), 1000);

  constructor() {
    super();
    this.destroyRef.onDestroy(() => clearInterval(this.clock));
  }

  /** Remaining ms before the debounced commit / push, null when no timer is pending. */
  protected readonly commitRemaining = computed(() => {
    const due = this.scheduler.commitDueAt();
    return due === null ? null : Math.max(0, due - this.now());
  });
  protected readonly pushRemaining = computed(() => {
    const due = this.scheduler.pushDueAt();
    return due === null ? null : Math.max(0, due - this.now());
  });

  /** Countdown text: "42 s" under a minute, else "2 min 05 s". */
  protected formatDuration(ms: number): string {
    const total = Math.ceil(ms / 1000);
    const min = Math.floor(total / 60);
    const sec = total % 60;
    return min > 0 ? `${min} min ${String(sec).padStart(2, '0')} s` : `${sec} s`;
  }
  /** Version-tap counter for the debug-mode toggle: 6 consecutive taps (within 2 s of each other). */
  private tapCount = 0;
  private lastTapAt = 0;

  /** 6 consecutive taps on the version toggle debug mode in the secure store. */
  protected async onVersionTap(): Promise<void> {
    const now = Date.now();
    if (now - this.lastTapAt > 2000) this.tapCount = 0;
    this.lastTapAt = now;
    this.tapCount++;
    if (this.tapCount < 6) return;
    this.tapCount = 0;
    const next = !this.debug();
    await this.store.setDebug(next);
    this.debug.set(next);
    this.toast.show(next ? this.t('settings.toast.debugOn') : this.t('settings.toast.debugOff'));
  }

  /** The debug section's "Introspecter": the raw tree of the repo's target directory on /debug. */
  protected openDebug(): void {
    void this.router.navigate(['/debug']);
  }

  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly syncBusy = signal(false);
  protected readonly syncResult = signal<{ committed: boolean; result: string } | null>(null);
  protected readonly syncError = signal<null | 'conflict' | 'auth' | 'network' | 'io'>(null);
  /** Committer date of HEAD's newest commit, shown under the Sync button; loaded once, refreshed after each sync. */
  protected readonly lastSyncAt = signal<Date | null>(null);
  private readonly loadLastSync = (async () => {
    this.lastSyncAt.set(await this.lastSync.at());
  })();

  /**
   * Sync button: flush the WriteScheduler — pending write actions are committed NOW with
   * their messages as the commit message (never a default "chore(…): update"), then
   * pull --rebase → push. With nothing pending, no commit, just the pull --rebase → push.
   */
  protected async onSync(): Promise<void> {
    this.syncBusy.set(true);
    this.syncError.set(null);
    this.syncResult.set(null);
    const outcome = await this.scheduler.flush();
    this.syncBusy.set(false);
    if (!outcome.ok) {
      this.syncError.set(outcome.error);
      return;
    }
    this.syncResult.set({ committed: outcome.committed, result: outcome.result });
    this.lastSyncAt.set(await this.lastSync.at());
    // The pull may have brought new/changed PAL files: refresh the store so the home (kept
    // alive in the native stack) shows them at once, without relaunching the app.
    await this.palData.load();
  }

  /** "yyyy-MM-dd HH:mm", local time, zero-padded (format-date.ts, shared with /debug). */
  protected readonly formatLastSync = formatDateTime;

  /**
   * Save. The repoChanged decision (re-clone vs write the display name only) is the domain's:
   * the SaveSettings use case reads the stored entry at save time — not the prefilled
   * signal, whose prefill is async and must not turn an unchanged repo into a re-clone.
   */
  protected async onSave(): Promise<void> {
    this.attempted.set(true);
    this.error.set(null);
    this.saved.set(false);
    if (this.f().invalid()) return;

    const { username, remoteUrl, repoUsername, token, rootPath } = this.model();
    const url = normalizeHttpsUrl(remoteUrl);
    const root = normalizeRootPath(rootPath);
    if (!url) {
      this.error.set(this.t(CLONE_ERROR_KEYS['invalid-url']));
      return;
    }

    this.busy.set(true);
    const outcome = await this.saveSettings.run({
      username,
      remoteUrl: url,
      repoUsername,
      token,
      rootPath: root,
    });
    this.busy.set(false);
    if (!outcome.ok) {
      this.error.set(outcome.stage === 'clone' ? cloneErrorMessage(outcome.failure, this.t) : initErrorMessage(outcome.error, this.t));
      return;
    }
    // The implicit tags and colors ride along on the general save (one pending commit line per change).
    const tagsOutcome = await this.saveImplicitTags.run(this.tags());
    if (!tagsOutcome.ok) {
      this.error.set(this.t('settings.saveTagsError'));
      return;
    }
    const groups: Partial<Record<ColorGroup, ColorEntry[]>> = {};
    for (const key of COLOR_GROUPS) {
      groups[key] = this.colorEntries()
        [key].filter((e) => e.name.trim() !== '')
        .map((e) => ({ name: e.name.trim(), color: e.color }));
    }
    const colorsOutcome = await this.saveColors.run(groups);
    if (!colorsOutcome.ok) {
      this.error.set(this.t('settings.saveColorsError'));
      return;
    }
    // The language rides along on the general save: written to config.json and applied to
    // Translate.locale at once (no restart).
    const languageOutcome = await this.saveLanguage.run(this.language());
    if (!languageOutcome.ok) {
      this.error.set(this.t('settings.saveLanguageError'));
      return;
    }
    this.saved.set(true);
  }
}
