import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormField, form, required, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { Modal, Pressable, SafeAreaView, ScrollView, Switch, Text, TextInput, View, VisualEffect } from '@ng-native/components';
import { COLOR_PALETTE, NO_COLOR } from '../../domain/colors.ts';
import { AppInfoPort } from '../../domain/ports/app-info.port.ts';
import { ConnectionStorePort } from '../../domain/ports/connection-store.port.ts';
import { ToastPort } from '../../domain/ports/toast.port.ts';
import { LastSync } from '../../domain/workflows/last-sync.ts';
import { LoadHome } from '../../domain/workflows/load-home.ts';
import { COLOR_GROUPS, SaveColors, type ColorEntry, type ColorGroup } from '../../domain/workflows/save-colors.ts';
import { SaveImplicitTags, type ImplicitTagKey, type ImplicitTagState } from '../../domain/workflows/save-implicit-tags.ts';
import { SaveSettings } from '../../domain/workflows/save-settings.ts';
import { WriteScheduler } from '../../domain/workflows/write-scheduler.ts';
import { Keyboard } from '@ng-native/device';
import { DividerComponent } from '../divider.ts';
import { formatDateTime } from '../format-date.ts';
import { PalDataStore } from '../pal-data.ts';
import { CLONE_ERRORS, cloneErrorMessage, initErrorMessage, normalizeHttpsUrl, normalizeRootPath } from '../repo-config.ts';
import { FormPage } from '../form-state.ts';
import { RepoFieldsComponent } from '../repo-fields/repo-fields.ts';

/**
 * Settings screen: one section per settings group — "Profil" (display name), "Implicite tags"
 * (the implicitTags of config.json: source / bought state / language, checkbox + value),
 * "Couleurs" (the colors map per group — type / source / état d'achat — one line per value,
 * color circle + palette modal),
 * "Dépôt" (Sync button + the repo's connection info, as on /init) and "À propos de" (the app
 * version, last). The save button sits in a header above the scroll view, so it stays
 * visible (sticky) whatever the content scrolls to.
 *
 * Saving with changed repo info reloads the repo: re-clone from the new remote, then store
 * the new connection entry.
 */
@Component({
  imports: [DividerComponent, FormField, Modal, Pressable, SafeAreaView, ScrollView, Switch, Text, TextInput, View, VisualEffect, RepoFieldsComponent],
  selector: 'app-settings',
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }" [style]="screenStyle()">
      <view class="sticky-header">
        <pressable accessibilityRole="button" class="button" [disabled]="busy()" (press)="onSave()">
          <text class="button-label">{{ busy() ? 'Enregistrement…' : 'Enregistrer' }}</text>
        </pressable>
      </view>

      <scroll-view class="body" keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        <view class="section">
          <text class="section-title">Profil</text>
          <text class="label">Votre nom</text>
          <text-input class="input" [formField]="f.username" placeholder="ex. Camille" autoCapitalize="words" autoComplete="name" />
          @if (showFieldError(f.username)) {
            <text class="error">Nom requis</text>
          }
        </view>

        <app-divider testID="settings-divider" />
        <view class="section">
          <text class="section-title">Implicite tags</text>
          @for (t of implicitTagDefs; track t.key) {
            <view class="tag-row">
              <text class="label">{{ t.label }}</text>
              <switch
                [accessibilityLabel]="'Définir une valeur implicite pour ' + t.label"
                [checked]="tagState(t.key).enabled"
                (checkedChange)="setTagEnabled(t.key, $event)"
              />
            </view>
            @if (tagState(t.key).enabled) {
              <text-input
                class="input"
                testID="implicit-tag-input-{{ t.key }}"
                placeholder="Valeur implicite"
                [value]="tagState(t.key).value"
                (changeText)="setTagValue(t.key, $event)"
              />
            }
          }
        </view>

        <app-divider testID="settings-divider" />
        <view class="section">
          <text class="section-title">Couleurs</text>
          @for (g of colorGroups; track g.key) {
            <text class="label">{{ g.label }}</text>
            @for (e of colorEntries()[g.key]; track $index) {
              <view class="color-row">
                <pressable
                  accessibilityRole="button"
                  [accessibilityLabel]="'Couleur — ' + g.label + ' ' + (e.name || 'nouveau')"
                  (press)="openColorPicker(g.key, $index)"
                >
                  <view class="color-circle" [style]="{ backgroundColor: e.color ?? noColor }" />
                </pressable>
                @if (e.used) {
                  <text class="color-name">{{ e.name }}</text>
                } @else {
                  <text-input
                    class="input color-name-input"
                    testID="color-name-{{ g.key }}-{{ $index }}"
                    [placeholder]="'Nom — ' + g.label"
                    [value]="e.name"
                    (changeText)="setColorName(g.key, $index, $event)"
                  />
                }
                @if (!e.used) {
                  <pressable
                    accessibilityRole="button"
                    [accessibilityLabel]="'Supprimer — ' + g.label + ' ' + (e.name || 'nouveau')"
                    class="trash"
                    (press)="removeColorEntry(g.key, $index)"
                  >
                    <text class="trash-icon">🗑</text>
                  </pressable>
                }
              </view>
            }
            <pressable accessibilityRole="button" class="button button-secondary" (press)="addColorEntry(g.key)">
              <text class="button-label">{{ g.addLabel }}</text>
            </pressable>
          }
        </view>

        <app-divider testID="settings-divider" />
        <view class="section">
          <text class="section-title">Dépôt</text>
          <pressable accessibilityRole="button" class="button" [class.button-secondary]="syncBusy()" [disabled]="syncBusy()" (press)="onSync()">
            <text class="button-label">{{ syncBusy() ? 'Synchronisation…' : 'Sync' }}</text>
          </pressable>
          @if (lastSyncAt(); as d) {
            <text class="last-sync" testID="last-sync">Dernier sync : {{ formatLastSync(d) }}</text>
          }
          @if (syncResult()) {
            <text class="saved">Synchronisé{{ syncResult()!.committed ? ' (commit envoyé)' : ' (à jour)' }} — {{ syncResult()!.result }}.</text>
          }
          @if (syncError() === 'conflict') {
            <text class="error">Conflit avec le dépôt distant : résolvez-le puis réessayez.</text>
          } @else if (syncError() === 'auth') {
            <text class="error">Accès refusé (401/403) : vérifiez le token (PAT avec droits d'écriture sur ce dépôt).</text>
          } @else if (syncError()) {
            <text class="error">Échec de la synchronisation (réseau ?). Réessayez.</text>
          }

          <app-repo-fields [url]="f.remoteUrl" [repoUsername]="f.repoUsername" [token]="f.token" [rootPath]="f.rootPath"
            [attempted]="attempted()" />
        </view>

        <app-divider testID="settings-divider" />
        <view class="section">
          <text class="section-title">À propos de</text>
          <text class="label">Version</text>
          <text
            pressable
            accessibilityRole="button"
            accessibilityLabel="Version de l'application"
            class="version"
            (press)="onVersionTap()"
          >{{ version }}</text>
        </view>

        @if (debug()) {
          <app-divider testID="settings-divider" />
          <view class="section" testID="debug-section">
            <text class="section-title">Développeur</text>
            <pressable accessibilityRole="button" class="button" (press)="openDebug()">
              <text class="button-label">Introspecter</text>
            </pressable>
          </view>
        }

        @if (error()) {
          <text class="error">{{ error() }}</text>
        }
        @if (saved()) {
          <text class="saved">Enregistré.</text>
        }
      </scroll-view>

      <modal [visible]="colorPicker() !== null" transparent animationType="fade" (requestClose)="closeColorPicker()">
        <pressable class="backdrop" accessibilityRole="button" accessibilityLabel="Fermer" (press)="closeColorPicker()">
          <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
        </pressable>
        <view class="picker-card">
          <text class="section-title">Couleur</text>
          <view class="palette">
            @for (c of palette; track c) {
              <pressable
                class="palette-item"
                accessibilityRole="button"
                [accessibilityLabel]="'Couleur ' + c"
                [accessibilityState]="{ selected: pickedColor() === c }"
                (press)="pickedColor.set(c)"
              >
                <view class="color-circle" [class.color-circle-selected]="pickedColor() === c" [style]="{ backgroundColor: c }" />
              </pressable>
            }
          </view>
          <pressable accessibilityRole="button" class="button" [disabled]="!pickedColor()" (press)="validateColor()">
            <text class="button-label">Valider</text>
          </pressable>
        </view>
      </modal>
    </safe-area-view>
  `,
  styleUrls: ['../styles/common.css', '../styles/backdrop.css'],
  styles: `
    :host { flex: 1; }
    .sticky-header { padding: 12px 24px 0; }
    /* Horizontal padding on the body (as on home/pal/debug), not on the sections, so the
       <app-divider> between sections is exactly as wide as on the other screens. */
    .body { flex: 1; padding: 0 24px; }
    .section { gap: var(--size--half); padding: var(--size--1) 0 24px; }
    .section-title { font-size: 20px; font-weight: 700; color: var(--color--text); }
    .tag-row { flex-direction: row; align-items: center; justify-content: space-between; }
    .color-row { flex-direction: row; align-items: center; gap: var(--size--half); }
    .color-name { flex: 1; font-size: 16px; color: var(--color--text); }
    .color-name-input { flex: 1; }
    .color-circle {
      width: 28px; height: 28px; border-radius: 14px;
      border: 1px solid var(--color--border-strong);
    }
    .color-circle-selected { border-width: 3px; border-color: var(--color--text); }
    .trash { padding: 6px; }
    .trash-icon { font-size: 18px; }
    .picker-card {
      position: absolute; top: 25%; left: 24px; right: 24px;
      gap: var(--size--1); padding: 16px; border-radius: 14px;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
    /* 12 colors in exactly 2 rows of 6: each item takes a sixth of the row. */
    .palette { flex-direction: row; flex-wrap: wrap; gap: 10px 0; }
    .palette-item { width: 16.666%; align-items: center; padding: 5px 0; }

    .saved { color: var(--color--success); font-size: 13px; }
    .last-sync { color: var(--color--text-muted); font-size: 13px; }
    .button { align-items: center; padding: 14px; border-radius: 10px; background-color: var(--color--primary); }
    .button-secondary { background-color: var(--color--secondary); }
    .button-label-dark { color: var(--color--text); }
    .version { font-size: 15px; color: var(--color--text-muted); }
  `,
})
export class SettingsComponent extends FormPage {
  private readonly scheduler = inject(WriteScheduler);
  private readonly lastSync = inject(LastSync);
  private readonly palData = inject(PalDataStore);
  private readonly saveSettings = inject(SaveSettings);
  private readonly saveImplicitTags = inject(SaveImplicitTags);
  private readonly saveColors = inject(SaveColors);
  private readonly loadHome = inject(LoadHome);
  private readonly router = inject(Router);
  private readonly store = inject(ConnectionStorePort);
  private readonly toast = inject(ToastPort);
  private readonly keyboard = inject(Keyboard);
  private readonly appInfo = inject(AppInfoPort);

  /** App version from the bundled manifest — the git tag's version in a built APK (CI sets it). */
  protected readonly version = this.appInfo.version() ?? 'inconnue';

  /**
   * While the keyboard is up, pad the page's bottom by the keyboard height (measured 254 dp
   * here): Expo Go pans the window rather than resizing it, so without this the scroll view
   * keeps the full window height and its content "fits" — nothing scrolls. Padding (not a
   * height bound) keeps the view's own background painted over the whole window, so no
   * black band appears behind the keyboard.
   */
  protected readonly screenStyle = computed(() => ({
    // Keyboard height plus the window's top offset (status bar): measured on device, this
    // lands the page's bottom exactly on the keyboard's top edge.
    paddingBottom: this.keyboard.visible() ? this.keyboard.height() + this.keyboard.windowTop : 0,
  }));


  /** Current display name, resolved by `usernameResolver` on the route (routes.ts). */
  protected readonly username = input.required<string>();

  protected readonly model = signal({ username: '', remoteUrl: '', repoUsername: '', token: '', rootPath: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.username, { message: 'Nom requis' });
    required(p.remoteUrl, { message: 'URL requise' });
    required(p.repoUsername, { message: 'Identifiant requis' });
    required(p.token, { message: 'Token requis' });
    validate(p.remoteUrl, ({ value }) =>
      normalizeHttpsUrl(value()) ? undefined : { kind: 'https', message: 'HTTPS uniquement' },
    );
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
   * The "Implicite tags" section (right after "Profil"): one row per managed tag — the tag
   * type on the left, a checkbox on the right (checked = an implicit value is defined or
   * wanted); checking reveals a second line with the value's text field. Saved by the
   * general "Enregistrer" button via SaveImplicitTags.
   */
  protected readonly implicitTagDefs: readonly { key: ImplicitTagKey; label: string }[] = [
    { key: 'source', label: 'source' },
    { key: 'bought-state', label: 'bought state' },
    { key: 'language', label: 'language' },
  ];
  protected readonly tags = signal<Record<ImplicitTagKey, ImplicitTagState>>({
    source: { enabled: false, value: '' },
    'bought-state': { enabled: false, value: '' },
    language: { enabled: false, value: '' },
  });

  protected tagState(key: ImplicitTagKey): ImplicitTagState {
    return this.tags()[key];
  }

  protected setTagEnabled(key: ImplicitTagKey, enabled: boolean): void {
    this.tags.update((t) => ({ ...t, [key]: { ...t[key], enabled } }));
  }

  protected setTagValue(key: ImplicitTagKey, value: string): void {
    this.tags.update((t) => ({ ...t, [key]: { ...t[key], value } }));
  }

  /** Prefill the tag checkboxes/values from config.json's implicitTags. */
  private readonly prefillTags = (async () => {
    const current = await this.loadHome.implicitTags();
    this.tags.update((t) => {
      const next = { ...t };
      for (const def of this.implicitTagDefs) {
        const v = current[def.key];
        next[def.key] = { enabled: typeof v === 'string' && v !== '', value: typeof v === 'string' ? v : '' };
      }
      return next;
    });
  })();

  /**
   * The "Couleurs" section (after "Implicite tags"), one group per color group ("Type" from
   * the PAL files' types, "Source" from their sources): one line per entry — a colored circle
   * (grey = no color), the name (a text field only when NOT used in any PAL file, plain text
   * otherwise) and a trash button (only when unused). The circle opens the shared palette
   * modal (12 colors + Valider). Saved by "Enregistrer" via SaveColors into config.json's
   * colors.<group>. "Type" defaults to roman/BD when no book has a type.
   */
  protected readonly palette = COLOR_PALETTE;
  protected readonly noColor = NO_COLOR;
  protected readonly colorGroups: readonly { key: ColorGroup; label: string; addLabel: string }[] = [
    { key: 'type', label: 'Type', addLabel: 'Ajouter un type' },
    { key: 'source', label: 'Source', addLabel: 'Ajouter une source' },
    { key: 'bought-state', label: "État d'achat", addLabel: "Ajouter un état d'achat" },
    { key: 'language', label: 'Langue', addLabel: 'Ajouter une langue' },
  ];
  protected readonly colorEntries = signal<Record<ColorGroup, { name: string; color: string | null; used: boolean }[]>>({
    type: [],
    source: [],
    'bought-state': [],
    language: [],
  });
  /** The palette modal: which group/entry is being colored, and the picked color until Valider. */
  protected readonly colorPicker = signal<{ group: ColorGroup; index: number } | null>(null);
  protected readonly pickedColor = signal<string | null>(null);

  protected openColorPicker(group: ColorGroup, index: number): void {
    this.pickedColor.set(this.colorEntries()[group][index]?.color ?? null);
    this.colorPicker.set({ group, index });
  }

  protected closeColorPicker(): void {
    this.colorPicker.set(null);
  }

  /** "Valider" of the palette modal: the picked color becomes the entry's color. */
  protected validateColor(): void {
    const picker = this.colorPicker();
    const color = this.pickedColor();
    if (!picker || !color) return;
    this.colorEntries.update((all) => ({
      ...all,
      [picker.group]: all[picker.group].map((e, i) => (i === picker.index ? { ...e, color } : e)),
    }));
    this.closeColorPicker();
  }

  protected setColorName(group: ColorGroup, index: number, name: string): void {
    this.colorEntries.update((all) => ({
      ...all,
      [group]: all[group].map((e, i) => (i === index && !e.used ? { ...e, name } : e)),
    }));
  }

  protected addColorEntry(group: ColorGroup): void {
    this.colorEntries.update((all) => ({ ...all, [group]: [...all[group], { name: '', color: null, used: false }] }));
  }

  protected removeColorEntry(group: ColorGroup, index: number): void {
    this.colorEntries.update((all) => ({
      ...all,
      [group]: all[group].filter((e, i) => i !== index || e.used),
    }));
  }

  /** Prefill each group's lines: values used in the PAL files + the saved colors (roman/BD default for "type"). */
  private readonly prefillColors = (async () => {
    const [types, sources, boughtStates, languages, savedColors, implicitTags] = await Promise.all([
      this.loadHome.types(),
      this.loadHome.sources(),
      this.loadHome.boughtStates(),
      this.loadHome.languages(),
      this.loadHome.colors(),
      this.loadHome.implicitTags(),
    ]);
    const used: Record<ColorGroup, Set<string>> = {
      type: new Set(types),
      source: new Set(sources),
      'bought-state': new Set(boughtStates),
      language: new Set(languages),
    };
    // The implicit tags (Implicite tags) belong to their group too, marked used (referenced by
    // config.json, so no trash button here).
    for (const key of ['source', 'bought-state', 'language'] as const) {
      const implicit = implicitTags[key] ?? '';
      if (implicit) used[key].add(implicit);
    }
    const fallback: Record<ColorGroup, string[]> = { type: ['roman', 'BD'], source: [], 'bought-state': [], language: [] };
    const next = {
      type: [] as { name: string; color: string | null; used: boolean }[],
      source: [] as { name: string; color: string | null; used: boolean }[],
      'bought-state': [] as { name: string; color: string | null; used: boolean }[],
      language: [] as { name: string; color: string | null; used: boolean }[],
    };
    for (const g of this.colorGroups) {
      const saved = savedColors[g.key] ?? {};
      const names = new Set([...used[g.key], ...Object.keys(saved)]);
      const list = names.size > 0 ? [...names].sort((a, b) => a.localeCompare(b)) : fallback[g.key];
      next[g.key] = list.map((name) => ({ name, color: saved[name] ?? null, used: used[g.key].has(name) }));
    }
    this.colorEntries.set(next);
  })();

  /** Debug mode (the extra section with "Introspecter"), persisted in the secure store. */
  protected readonly debug = signal(false);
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
    this.toast.show(next ? 'Mode développeur activé' : 'Mode développeur désactivé');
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
      this.error.set(CLONE_ERRORS['invalid-url']);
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
      this.error.set(outcome.stage === 'clone' ? cloneErrorMessage(outcome.failure) : initErrorMessage(outcome.error));
      return;
    }
    // The implicit tags and colors ride along on the general save (one pending commit line per change).
    const tagsOutcome = await this.saveImplicitTags.run(this.tags());
    if (!tagsOutcome.ok) {
      this.error.set("Échec de l'enregistrement des tags implicites.");
      return;
    }
    const groups: Partial<Record<ColorGroup, ColorEntry[]>> = {};
    for (const g of this.colorGroups) {
      groups[g.key] = this.colorEntries()[g.key]
        .filter((e) => e.name.trim() !== '')
        .map((e) => ({ name: e.name.trim(), color: e.color }));
    }
    const colorsOutcome = await this.saveColors.run(groups);
    if (!colorsOutcome.ok) {
      this.error.set("Échec de l'enregistrement des couleurs.");
      return;
    }
    this.saved.set(true);
  }
}
