import { Component, input } from '@angular/core';
import { FormField, type Field } from '@angular/forms/signals';
import { Text, TextInput } from '@ng-native/components';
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
    <text class="label">URL du dépôt (https uniquement)</text>
    <text-input class="input" [formField]="url()" placeholder="https://github.com/…/mon-second-brain.git"
      keyboardType="url" autoCapitalize="none" autoCorrect="false" autoComplete="url" />
    @if (showFieldError(url(), attempted())) {
      <text class="error">{{ fieldErrorMessage(url(), 'URL requise') }}</text>
    }

    <text class="label">Identifiant de la forge</text>
    <text-input class="input" [formField]="repoUsername()" placeholder="ex. camille-dev" autoCapitalize="none" autoCorrect="false"
      autoComplete="username" importantForAutofill="yes" />
    @if (showFieldError(repoUsername(), attempted())) {
      <text class="error">Identifiant requis</text>
    }

    <text class="label">Token d'accès (PAT)</text>
    <text-input class="input" [formField]="token()" placeholder="ghp_…" secureTextEntry autoCapitalize="none" autoCorrect="false"
      autoComplete="password" importantForAutofill="yes" />
    @if (showFieldError(token(), attempted())) {
      <text class="error">Token requis</text>
    }

    <text class="label">Chemin racine dans le dépôt (optionnel)</text>
    <text-input class="input" [formField]="rootPath()" placeholder="ex. inku-kami" autoCapitalize="none" autoCorrect="false"
      [importantForAutofill]="rootPathAutofill()" />
  `,
  styleUrls: ['../styles/common.css'],
  styles: `
    :host { flex-direction: column; gap: var(--size--half); }
  `,
})
export class RepoFieldsComponent {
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
}
