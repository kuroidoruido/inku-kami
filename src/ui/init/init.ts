import { Component, inject, signal } from '@angular/core';
import { form, required, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { Modal, Pressable, SafeAreaView, Text, View } from '@ng-native/components';
import { type ConnectionInfo, tokenKeyFor } from '../../domain/connection.ts';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';
import { ConnectionStorePort } from '../../domain/ports/connection-store.port.ts';
import { CloneRepo } from '../../domain/workflows/clone-repo.ts';
import { InitUsername } from '../../domain/workflows/init-username.ts';
import { FormPage } from '../form-state.ts';
import { CLONE_ERROR_KEYS, cloneErrorMessage, normalizeHttpsUrl, normalizeRootPath } from '../repo-config.ts';
import { RepoFieldsComponent } from '../repo-fields/repo-fields.ts';

@Component({
  imports: [Modal, Pressable, SafeAreaView, Text, View, RepoFieldsComponent],
  selector: 'app-init',
  template: `
    <safe-area-view class="screen">
      <view class="body">
        <text class="title">{{ t('init.title') }}</text>
        <text class="hint">{{ t('init.hint') }}</text>

        <app-repo-fields [url]="f.remoteUrl" [repoUsername]="f.repoUsername" [token]="f.token" [rootPath]="f.rootPath"
          [attempted]="attempted()" rootPathAutofill="yes" />

        @if (error()) {
          <text class="error">{{ error() }}</text>
        }

        <pressable accessibilityRole="button" class="button" [disabled]="busy()" (press)="onValidate()">
          <text class="button-label">{{ busy() ? stage() : t('common.validate') }}</text>
        </pressable>
      </view>

      <modal [visible]="pathModal()">
        <view class="modal-card">
          <text class="modal-title">{{ t('init.pathModal.title') }}</text>
          <text class="modal-text">{{ t('init.pathModal.text', { path: pendingRootPath() }) }}</text>
          <pressable accessibilityRole="button" class="button" (press)="createPath()">
            <text class="button-label">{{ t('init.pathModal.create') }}</text>
          </pressable>
          <pressable accessibilityRole="button" class="button button-secondary" (press)="pathModal.set(false)">
            <text class="button-label">{{ t('init.pathModal.edit') }}</text>
          </pressable>
        </view>
      </modal>
    </safe-area-view>
  `,
  styleUrls: ['../styles/common.css'],
  styles: `
    :host { flex: 1; }
    .body { flex: 1; gap: var(--size--half); padding: 24px; }
    .title { font-size: 28px; font-weight: 700; color: var(--color--text); }
    .hint { font-size: 15px; color: var(--color--hint); margin-bottom: var(--size--half); }
    .button { align-items: center; margin-top: var(--size--1); padding: 14px; border-radius: 10px; background-color: var(--color--primary); }
    .button-secondary { background-color: var(--color--secondary); }
    .modal-card { gap: 10px; margin: var(--size--2); padding: 20px; border-radius: 14px; background-color: var(--color--surface); }
    .modal-title { font-size: 18px; font-weight: 700; color: var(--color--text); }
    .modal-text { font-size: 15px; color: var(--color--hint); }
  `,
})
export class InitComponent extends FormPage {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);
  private readonly cloneRepo = inject(CloneRepo);
  private readonly initUsername = inject(InitUsername);
  private readonly store = inject(ConnectionStorePort);
  private readonly router = inject(Router);

  protected readonly model = signal({ remoteUrl: '', repoUsername: '', token: '', rootPath: '' });
  // Validation messages are message KEYS, resolved by <app-repo-fields> through Translate.
  protected readonly f = form(this.model, (p) => {
    required(p.remoteUrl, { message: 'repo.url.required' });
    required(p.repoUsername, { message: 'repo.username.required' });
    required(p.token, { message: 'repo.token.required' });
    validate(p.remoteUrl, ({ value }) => (normalizeHttpsUrl(value()) ? undefined : { kind: 'https', message: 'repo.url.httpsOnly' }));
  });

  protected readonly busy = signal(false);
  protected readonly stage = signal(this.t('init.stage.connect'));
  protected readonly error = signal<string | null>(null);
  protected readonly pathModal = signal(false);
  protected readonly pendingRootPath = signal('');
  private readonly pendingBranch = signal('');

  protected async onValidate(): Promise<void> {
    this.attempted.set(true);
    this.error.set(null);
    if (this.f().invalid()) return;

    const { remoteUrl, repoUsername, token, rootPath } = this.model();
    const url = normalizeHttpsUrl(remoteUrl);
    if (!url) {
      this.error.set(this.t(CLONE_ERROR_KEYS['invalid-url']));
      return;
    }
    const root = normalizeRootPath(rootPath);

    this.busy.set(true);
    this.stage.set(this.t('init.stage.connect'));
    const outcome = await this.cloneRepo.run({ remoteUrl: url, repoUsername, token });
    if (!outcome.ok) {
      this.busy.set(false);
      this.error.set(cloneErrorMessage(outcome, this.t));
      return;
    }
    this.pendingBranch.set(outcome.branch);

    this.stage.set(this.t('init.stage.checkPath'));
    const pathExists = root ? await this.cloneRepo.rootPathExists(root) : true;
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

  private async saveAndContinue(url: string, repoUsername: string, token: string, rootPath: string): Promise<void> {
    this.busy.set(true);
    this.stage.set(this.t('init.stage.save'));
    const info: ConnectionInfo = {
      remoteUrl: url,
      branch: this.pendingBranch(),
      rootPath,
      repoUsername,
      tokenKey: tokenKeyFor(url),
    };
    await this.store.save(info, token);
    const username = await this.initUsername.readUsername();
    this.busy.set(false);
    await this.router.navigate(username ? ['/home'] : ['/init/username']);
  }
}
