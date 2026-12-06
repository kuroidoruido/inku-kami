import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormField, form, required, validate } from '@angular/forms/signals';
import {
  Modal,
  Pressable,
  SafeAreaView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import {
  ConnectionInfo,
  ConnectionService,
  tokenKeyFor,
} from '../services/connection.service.ts';
import { CloneError, GitService } from '../services/git.service.ts';

const CLONE_ERRORS: Record<Exclude<CloneError, 'internal'>, string> = {
  auth: "Authentification échouée (vérifiez l'identifiant et le token).",
  'not-found': "Dépôt introuvable (vérifiez l'URL).",
  network: "Serveur injoignable (vérifiez l'URL et la connexion).",
  'invalid-url': 'URL invalide.',
};

/** Normalise a repo URL: strips a trailing slash; '' when not https. */
export function normalizeHttpsUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' ? url.toString().replace(/\/+$/, '') : null;
  } catch {
    return null;
  }
}

/** Normalise a root path: no leading/trailing slashes; '' = repo root. */
export function normalizeRootPath(raw: string): string {
  return raw.trim().replace(/^\/+|\/+$/g, '');
}

@Component({
  imports: [FormField, Modal, Pressable, SafeAreaView, Text, TextInput, View],
  selector: 'app-init',
  template: `
    <safe-area-view class="screen">
      <view class="body">
        <text class="title">Inku Kami</text>
        <text class="hint">Quel dépôt git utiliser pour vos lectures ?</text>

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
        <text-input class="input" [formField]="f.rootPath" placeholder="ex. inku-kami" autoCapitalize="none" autoCorrect="false"
          importantForAutofill="yes" />

        @if (error()) {
          <text class="error">{{ error() }}</text>
        }

        <pressable accessibilityRole="button" class="button" [disabled]="busy()" (press)="onValidate()">
          <text class="button-label">{{ busy() ? stage() : 'Valider' }}</text>
        </pressable>
      </view>

      <modal [visible]="pathModal()">
        <view class="modal-card">
          <text class="modal-title">Chemin introuvable</text>
          <text class="modal-text">Le chemin « {{ pendingRootPath() }} » n'existe pas dans le dépôt.</text>
          <pressable accessibilityRole="button" class="button" (press)="createPath()">
            <text class="button-label">Créer le chemin</text>
          </pressable>
          <pressable accessibilityRole="button" class="button button-secondary" (press)="pathModal.set(false)">
            <text class="button-label">Modifier la configuration</text>
          </pressable>
        </view>
      </modal>
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: #f5f5f7; }
    .body { flex: 1; gap: 8px; padding: 24px; }
    .title { font-size: 28px; font-weight: 700; color: #101014; }
    .hint { font-size: 15px; color: #5f5f6b; margin-bottom: 8px; }
    .label { font-size: 13px; font-weight: 600; color: #101014; margin-top: 8px; }
    .input { background-color: #ffffff; border-radius: 8px; padding: 10px; font-size: 15px; color: #101014; }
    .error { color: #c0392b; font-size: 13px; }
    .button { align-items: center; margin-top: 16px; padding: 14px; border-radius: 10px; background-color: #3b6ef5; }
    .button-secondary { background-color: #d5d5dd; }
    .button-label { color: #ffffff; font-size: 16px; font-weight: 600; }
    .modal-card { gap: 10px; margin: 32px; padding: 20px; border-radius: 14px; background-color: #ffffff; }
    .modal-title { font-size: 18px; font-weight: 700; color: #101014; }
    .modal-text { font-size: 15px; color: #5f5f6b; }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #101014; }
      .title, .label { color: #ffffff; }
      .hint, .modal-text { color: #8b8b96; }
      .input { background-color: #1d1d24; color: #ffffff; }
      .modal-card { background-color: #1d1d24; }
      .modal-title { color: #ffffff; }
      .button-secondary { background-color: #3a3a44; }
    }
  `,
})
export class InitComponent {
  private readonly git = inject(GitService);
  private readonly connection = inject(ConnectionService);
  private readonly router = inject(Router);

  protected readonly model = signal({ remoteUrl: '', repoUsername: '', token: '', rootPath: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.remoteUrl, { message: 'URL requise' });
    required(p.repoUsername, { message: 'Identifiant requis' });
    required(p.token, { message: 'Token requis' });
    validate(p.remoteUrl, ({ value }) =>
      normalizeHttpsUrl(value()) ? undefined : { kind: 'https', message: 'HTTPS uniquement' },
    );
  });

  protected readonly busy = signal(false);
  protected readonly stage = signal('Connexion au serveur…');
  protected readonly attempted = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly pathModal = signal(false);
  protected readonly pendingRootPath = signal('');
  private pendingBranch = '';

  /** Field state, whether the template hands over the field or an already-unwrapped state. */
  private stateOf(field: unknown): { touched: boolean; invalid: boolean; message?: string } {
    const read = (s: unknown) => (typeof s === 'function' ? (s as () => unknown)() : s);
    const st: any = typeof field === 'function' ? (field as () => unknown)() : field;
    const errors = read(st?.errors) as { message?: string }[] | undefined;
    return { touched: !!read(st?.touched), invalid: !!read(st?.invalid), message: errors?.[0]?.message };
  }

  protected showFieldError(field: unknown): boolean {
    const st = this.stateOf(field);
    return (this.attempted() || st.touched) && st.invalid;
  }

  protected fieldErrorMessage(field: unknown, fallback: string): string {
    return this.stateOf(field).message ?? fallback;
  }

  protected async onValidate(): Promise<void> {
    this.attempted.set(true);
    this.error.set(null);
    if (this.f().invalid()) return;

    const { remoteUrl, repoUsername, token, rootPath } = this.model();
    const url = normalizeHttpsUrl(remoteUrl);
    if (!url) {
      this.error.set(CLONE_ERRORS['invalid-url']);
      return;
    }
    const root = normalizeRootPath(rootPath);

    this.busy.set(true);
    this.stage.set('Connexion au serveur…');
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
    this.pendingBranch = outcome.branch;

    this.stage.set('Vérification du chemin…');
    const pathExists = root ? await this.git.rootPathExists(root) : true;
    this.busy.set(false);
    if (root && !pathExists) {
      this.pendingRootPath.set(root);
      this.pathModal.set(true);
      return;
    }
    await this.saveAndContinue(url, repoUsername, token, root);
  }

  /** Modal choice: create the path — it appears with the first commit under it. */
  protected async createPath(): Promise<void> {
    this.pathModal.set(false);
    const { remoteUrl, repoUsername, token } = this.model();
    await this.saveAndContinue(normalizeHttpsUrl(remoteUrl) ?? '', repoUsername, token, this.pendingRootPath());
  }

  private async saveAndContinue(
    url: string,
    repoUsername: string,
    token: string,
    rootPath: string,
  ): Promise<void> {
    this.busy.set(true);
    this.stage.set('Enregistrement de la configuration…');
    const info: ConnectionInfo = {
      remoteUrl: url,
      branch: this.pendingBranch,
      rootPath,
      repoUsername,
      tokenKey: tokenKeyFor(url),
    };
    await this.connection.save(info, token);
    const username = await this.git.readUsername();
    this.busy.set(false);
    await this.router.navigate(username ? ['/home'] : ['/init/username']);
  }
}
