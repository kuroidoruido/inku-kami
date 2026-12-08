import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormField, form, required, validate } from '@angular/forms/signals';
import { Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from '@ng-native/components';
import { ConnectionInfo, ConnectionService, tokenKeyFor } from '../services/connection.service.ts';
import { Keyboard } from '@ng-native/device';
import { GitService } from '../services/git.service.ts';
import { CLONE_ERRORS, normalizeHttpsUrl, normalizeRootPath } from '../init/init.ts';
import { showInvalid as isInvalid, showFieldError as shouldShowFieldError, fieldErrorMessage as fieldErrorMessageOf } from '../form-state.ts';

/**
 * Settings screen: one section per settings group — "Profil" (display name) and "Dépôt"
 * (Sync button + the repo's connection info, as on /init). The save button sits in a header
 * above the scroll view, so it stays visible (sticky) whatever the content scrolls to.
 *
 * Saving with changed repo info reloads the repo: re-clone from the new remote, then store
 * the new connection entry.
 */
@Component({
  imports: [FormField, Pressable, SafeAreaView, ScrollView, Text, TextInput, View],
  selector: 'app-settings',
  template: `
    <safe-area-view class="screen" [edges]="{ top: 'maximum', bottom: 'off' }" [style]="screenStyle()">
      <view class="sticky-header">
        <pressable accessibilityRole="button" class="button" [disabled]="busy()" (press)="onSave()">
          <text class="button-label">{{ busy() ? 'Enregistrement…' : 'Enregistrer' }}</text>
        </pressable>
      </view>

      <scroll-view class="body" keyboardDismissMode="on-drag">
        <view class="section">
          <text class="section-title">Profil</text>
          <text class="label">Votre nom</text>
          <text-input class="input" [formField]="f.username" placeholder="ex. Camille" autoCapitalize="words" autoComplete="name" />
          @if (showFieldError(f.username)) {
            <text class="error">Nom requis</text>
          }
        </view>

        <view class="section">
          <text class="section-title">Dépôt</text>
          <pressable accessibilityRole="button" class="button" [class.button-secondary]="syncBusy()" [disabled]="syncBusy()" (press)="onSync()">
            <text class="button-label">{{ syncBusy() ? 'Synchronisation…' : 'Sync' }}</text>
          </pressable>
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

          <text class="label">URL du dépôt (https uniquement)</text>
          <text-input class="input" [formField]="f.remoteUrl" placeholder="https://github.com/…/mon-second-brain.git"
            keyboardType="url" autoCapitalize="none" autoCorrect="false" autoComplete="url" />
          @if (showFieldError(f.remoteUrl)) {
            <text class="error">{{ fieldErrorMessage(f.remoteUrl, 'URL requise') }}</text>
          }

          <text class="label">Identifiant de la forge</text>
          <text-input class="input" [formField]="f.repoUsername" placeholder="ex. camille-dev" autoCapitalize="none" autoCorrect="false"
            autoComplete="username" importantForAutofill="yes" />
          @if (showFieldError(f.repoUsername)) {
            <text class="error">Identifiant requis</text>
          }

          <text class="label">Token d'accès (PAT)</text>
          <text-input class="input" [formField]="f.token" placeholder="ghp_…" secureTextEntry autoCapitalize="none" autoCorrect="false"
            autoComplete="password" importantForAutofill="yes" />
          @if (showFieldError(f.token)) {
            <text class="error">Token requis</text>
          }

          <text class="label">Chemin racine dans le dépôt (optionnel)</text>
          <text-input class="input" [formField]="f.rootPath" placeholder="ex. inku-kami" autoCapitalize="none" autoCorrect="false" />
        </view>

        @if (error()) {
          <text class="error">{{ error() }}</text>
        }
        @if (saved()) {
          <text class="saved">Enregistré.</text>
        }
      </scroll-view>
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: #f5f5f7; }
    .sticky-header { padding: 12px 24px 0; }
    .body { flex: 1; }
    .section { gap: 8px; padding: 16px 24px 24px; }
    .section-title { font-size: 20px; font-weight: 700; color: #101014; }
    .label { font-size: 13px; font-weight: 600; color: #101014; margin-top: 8px; }
    .input { background-color: #ffffff; border-radius: 8px; padding: 10px; font-size: 15px; color: #101014; }
    .error { color: #c0392b; font-size: 13px; }
    .saved { color: #1e8e3e; font-size: 13px; }
    .button { align-items: center; padding: 14px; border-radius: 10px; background-color: #3b6ef5; }
    .button-secondary { background-color: #d5d5dd; }
    .button-label { color: #ffffff; font-size: 16px; font-weight: 600; }
    .button-label-dark { color: #101014; }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #101014; }
      .section-title, .label { color: #ffffff; }
      .input { background-color: #1d1d24; color: #ffffff; }
      .button-secondary { background-color: #3a3a44; }
      .button-label-dark { color: #ffffff; }
    }
  `,
})
export class SettingsComponent {
  private readonly git = inject(GitService);
  private readonly connection = inject(ConnectionService);
  private readonly keyboard = inject(Keyboard);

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
  private readonly conn = signal<ConnectionInfo | null>(null);
  private readonly prefillRepo = (async () => {
    const info = await this.connection.get();
    this.conn.set(info);
    if (info) {
      this.model.update((m) => ({ ...m, remoteUrl: info.remoteUrl, repoUsername: info.repoUsername, rootPath: info.rootPath }));
    }
    const token = await this.connection.getToken();
    if (token) this.model.update((m) => ({ ...m, token }));
  })();

  protected readonly busy = signal(false);
  protected readonly attempted = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly syncBusy = signal(false);
  protected readonly syncResult = signal<{ committed: boolean; result: string } | null>(null);
  protected readonly syncError = signal<null | 'conflict' | 'auth' | 'network' | 'io'>(null);

  protected showFieldError(field: unknown): boolean {
    return shouldShowFieldError(field, this.attempted());
  }

  protected fieldErrorMessage(field: unknown, fallback: string): string {
    return fieldErrorMessageOf(field, fallback);
  }

  protected showInvalid(field: unknown): boolean {
    return isInvalid(field);
  }

  /** Sync button: commit → pull --rebase → push (GitService.commitAndSync). */
  protected async onSync(): Promise<void> {
    this.syncBusy.set(true);
    this.syncError.set(null);
    this.syncResult.set(null);
    const outcome = await this.git.commitAndSync();
    this.syncBusy.set(false);
    if (!outcome.ok) {
      this.syncError.set(outcome.error);
      return;
    }
    this.syncResult.set({ committed: outcome.committed, result: outcome.result });
  }

  /**
   * Save. When the repo info (URL, forge login, token, root path) changed, the repo is
   * reloaded: re-clone from the new remote, then store the new connection entry. Otherwise
   * only the display name is written (commit → pull --rebase → push via initUsername).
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

    // Read the stored entry at save time (not the prefilled signal): the prefill is async and
    // must not turn an unchanged repo into a re-clone.
    const current = await this.connection.get();
    this.conn.set(current);
    const storedToken = await this.connection.getToken();
    const repoChanged =
      !current || current.remoteUrl !== url || current.repoUsername !== repoUsername ||
      current.rootPath !== root || storedToken !== token;

    this.busy.set(true);
    if (repoChanged) {
      // Reload the repo: fresh clone from the new remote, then the new connection entry.
      const outcome = await this.git.clone({ remoteUrl: url, repoUsername, token });
      if (!outcome.ok) {
        this.busy.set(false);
        this.error.set(
          outcome.error === 'internal'
            ? `Erreur interne : ${outcome.detail ?? 'inconnue'} (voir les logs [inku-kami:git.*])`
            : CLONE_ERRORS[outcome.error] + (outcome.detail ? ` (${outcome.detail})` : ''),
        );
        return;
      }
      const info: ConnectionInfo = {
        remoteUrl: url,
        branch: outcome.branch,
        rootPath: root,
        repoUsername,
        tokenKey: tokenKeyFor(url),
      };
      await this.connection.save(info, token);
      this.conn.set(info);
      this.busy.set(false);
      this.saved.set(true);
      return;
    }

    const outcome = await this.git.initUsername(username.trim());
    this.busy.set(false);
    if (!outcome.ok) {
      this.error.set(
        outcome.error === 'conflict'
          ? 'Conflit avec le dépôt distant : résolvez-le puis réessayez.'
          : outcome.error === 'auth'
            ? "Accès refusé (401/403) : vérifiez le token (PAT avec droits d'écriture sur ce dépôt)."
            : outcome.error === 'io'
              ? "Erreur locale lors de l'écriture des fichiers. Réessayez."
              : "Échec de l'envoi (push). Réessayez.",
      );
      return;
    }
    this.saved.set(true);
  }
}
