import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormField, form, required } from '@angular/forms/signals';
import { Pressable, SafeAreaView, Text, TextInput, View } from '@ng-native/components';
import { GitService } from '../services/git.service.ts';
import { showInvalid as isInvalid } from '../form-state.ts';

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
        @if (error() === 'conflict') {
          <text class="error">Conflit avec le dépôt distant : résolvez-le puis réessayez.</text>
        } @else if (error() === 'auth') {
          <text class="error">Accès refusé (403) : le token n'a pas les droits d'écriture sur ce dépôt (PAT classique : scope « repo » ; PAT fine-grained : « Contents: read and write » sur ce dépôt).</text>
        } @else if (error() === 'io') {
          <text class="error">Erreur locale lors de l'écriture des fichiers. Réessayez.</text>
        } @else if (error()) {
          <text class="error">Échec de l'envoi (push). Réessayez.</text>
        }

        <pressable accessibilityRole="button" class="button" [disabled]="busy()" (press)="onSubmit()">
          <text class="button-label">{{ busy() ? 'Enregistrement…' : 'Valider' }}</text>
        </pressable>
      </view>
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
    .button-label { color: #ffffff; font-size: 16px; font-weight: 600; }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #101014; }
      .title, .label { color: #ffffff; }
      .hint { color: #8b8b96; }
      .input { background-color: #1d1d24; color: #ffffff; }
    }
  `,
})
export class UsernameComponent {
  private readonly git = inject(GitService);
  private readonly router = inject(Router);

  protected readonly model = signal({ username: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.username, { message: 'Nom requis' });
  });

  protected readonly busy = signal(false);
  protected readonly attempted = signal(false);
  protected readonly error = signal<null | 'push-failed' | 'auth' | 'conflict' | 'io'>(null);

  protected showInvalid(field: unknown): boolean {
    return isInvalid(field);
  }

  protected async onSubmit(): Promise<void> {
    this.attempted.set(true);
    this.error.set(null);
    if (this.f().invalid()) return;
    this.busy.set(true);
    const outcome = await this.git.initUsername(this.model().username.trim());
    this.busy.set(false);
    if (!outcome.ok) {
      this.error.set(outcome.error);
      return;
    }
    await this.router.navigate(['/home']);
  }
}
