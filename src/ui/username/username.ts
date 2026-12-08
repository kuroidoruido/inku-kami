import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormField, form, required } from '@angular/forms/signals';
import { Pressable, SafeAreaView, Text, TextInput, View } from '@ng-native/components';
import { InitUsername } from '../../domain/workflows/init-username.ts';
import { FormPage } from '../form-state.ts';
import { initErrorMessage } from '../repo-config.ts';

/** Second onboarding step for a repo where Inku Kami is not initialized yet. */
@Component({
  imports: [FormField, Pressable, SafeAreaView, Text, TextInput, View],
  selector: 'app-username',
  template: `
    <safe-area-view class="screen">
      <view class="body">
        <text class="title">Nouveau dépôt</text>
        <text class="hint">Comment souhaitez-vous être appelé ?</text>

        <text class="label">Votre nom</text>
        <text-input class="input" [formField]="f.username" placeholder="ex. Camille" autoCapitalize="words" autoComplete="name" />
        @if (attempted() && showInvalid(f.username)) {
          <text class="error">Nom requis</text>
        }
        @if (error()) {
          <text class="error">{{ errorMessage() }}</text>
        }

        <pressable accessibilityRole="button" class="button" [disabled]="busy()" (press)="onSubmit()">
          <text class="button-label">{{ busy() ? 'Enregistrement…' : 'Valider' }}</text>
        </pressable>
      </view>
    </safe-area-view>
  `,
  styleUrls: ['../styles/common.css'],
  styles: `
    :host { flex: 1; }
    .body { flex: 1; gap: var(--size--half); padding: 24px; }
    .title { font-size: 28px; font-weight: 700; color: var(--color--text); }
    .hint { font-size: 15px; color: var(--color--hint); margin-bottom: var(--size--half); }
    .button { align-items: center; margin-top: var(--size--1); padding: 14px; border-radius: 10px; background-color: var(--color--primary); }
  `,
})
export class UsernameComponent extends FormPage {
  private readonly initUsername = inject(InitUsername);
  private readonly router = inject(Router);

  protected readonly model = signal({ username: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.username, { message: 'Nom requis' });
  });

  protected readonly busy = signal(false);
  protected readonly error = signal<null | 'push-failed' | 'auth' | 'conflict' | 'io'>(null);

  protected errorMessage(): string {
    const error = this.error();
    return error ? initErrorMessage(error) : '';
  }

  protected async onSubmit(): Promise<void> {
    this.attempted.set(true);
    this.error.set(null);
    if (this.f().invalid()) return;
    this.busy.set(true);
    const outcome = await this.initUsername.run(this.model().username.trim());
    this.busy.set(false);
    if (!outcome.ok) {
      this.error.set(outcome.error);
      return;
    }
    await this.router.navigate(['/home']);
  }
}
