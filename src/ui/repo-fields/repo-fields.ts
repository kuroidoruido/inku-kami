import { Component, inject, input } from '@angular/core';
import { type Field, FormField } from '@angular/forms/signals';
import { Text, TextInput } from '@ng-native/components';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';
import { fieldErrorMessage, showFieldError } from '../form-state.ts';

/**
 * The four repo fields (remote URL, forge login, access token, root path in the repo)
 * shared by the /init onboarding and /settings screens. The parent hands over its
 * Signal Forms fields (`f.remoteUrl`…) as inputs — `[formField]` binds them here — plus
 * its submit-attempted flag, so validation errors show exactly as before.
 *
 * Per-screen difference kept: /init marks the root-path input `importantForAutofill="yes"`
 * (custom-field autofill for password managers), /settings leaves it unset; the parent
 * passes the optional `rootPathAutofill` input for that.
 */
@Component({
  imports: [FormField, Text, TextInput],
  selector: 'app-repo-fields',
  template: `
    <text class="label">{{ t('repo.url.label') }}</text>
    <text-input class="input" [formField]="url()" [placeholder]="t('repo.url.placeholder')"
      keyboardType="url" autoCapitalize="none" autoCorrect="false" autoComplete="url" />
    @if (showFieldError(url(), attempted())) {
      <text class="error">{{ fieldMsg(url(), 'repo.url.required') }}</text>
    }

    <text class="label">{{ t('repo.username.label') }}</text>
    <text-input class="input" [formField]="repoUsername()" [placeholder]="t('repo.username.placeholder')" autoCapitalize="none" autoCorrect="false"
      autoComplete="username" importantForAutofill="yes" />
    @if (showFieldError(repoUsername(), attempted())) {
      <text class="error">{{ t('repo.username.required') }}</text>
    }

    <text class="label">{{ t('repo.token.label') }}</text>
    <text-input class="input" [formField]="token()" [placeholder]="t('repo.token.placeholder')" secureTextEntry autoCapitalize="none" autoCorrect="false"
      autoComplete="password" importantForAutofill="yes" />
    @if (showFieldError(token(), attempted())) {
      <text class="error">{{ t('repo.token.required') }}</text>
    }

    <text class="label">{{ t('repo.rootPath.label') }}</text>
    <text-input class="input" [formField]="rootPath()" [placeholder]="t('repo.rootPath.placeholder')" autoCapitalize="none" autoCorrect="false"
      [importantForAutofill]="rootPathAutofill()" />
  `,
  styleUrls: ['../styles/common.css'],
  styles: `
    :host { flex-direction: column; gap: var(--size--half); }
  `,
})
export class RepoFieldsComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);

  /** The parent's Signal Forms fields, bound with [formField] in this template. */
  readonly url = input.required<Field<string>>();
  readonly repoUsername = input.required<Field<string>>();
  readonly token = input.required<Field<string>>();
  readonly rootPath = input.required<Field<string>>();
  /** The parent's submit-attempted flag: errors show on submit or on touched fields. */
  readonly attempted = input(false);
  /** 'yes' on /init only: the root-path input is a custom autofill field there. */
  readonly rootPathAutofill = input<'yes'>();

  // Template-visible delegates to the module-level helpers of form-state.ts (templates
  // only see class members): the attempted flag arrives as the `attempted` input.
  protected showFieldError(field: unknown, attempted: boolean): boolean {
    return showFieldError(field, attempted);
  }

  protected fieldErrorMessage(field: unknown, fallback: string): string {
    return fieldErrorMessage(field, fallback);
  }

  /** The field's validation message (a key set by the parent's schema) resolved through Translate, or the translated fallback key. */
  protected fieldMsg(field: unknown, fallbackKey: MessageKey): string {
    return this.t(fieldErrorMessage(field, fallbackKey) as MessageKey);
  }
}
