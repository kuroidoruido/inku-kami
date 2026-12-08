import { Component, effect, inject, input, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from '@ng-native/components';
import { GitService } from '../services/git.service.ts';
import { showInvalid as isInvalid } from '../form-state.ts';

/**
 * Settings screen: one section per settings group. The save button sits in a header above
 * the scroll view, so it stays visible (sticky) whatever the content scrolls to.
 */
@Component({
  imports: [FormField, Pressable, SafeAreaView, ScrollView, Text, TextInput, View],
  selector: 'app-settings',
  template: `
    <safe-area-view class="screen">
      <view class="sticky-header">
        <pressable accessibilityRole="button" class="button" [disabled]="busy()" (press)="onSave()">
          <text class="button-label">{{ busy() ? 'Enregistrement…' : 'Enregistrer' }}</text>
        </pressable>
      </view>

      <scroll-view class="body">
        <view class="section">
          <text class="section-title">Profil</text>
          <text class="label">Votre nom</text>
          <text-input class="input" [formField]="f.username" placeholder="ex. Camille" autoCapitalize="words" autoComplete="name" />
          @if (attempted() && showInvalid(f.username)) {
            <text class="error">Nom requis</text>
          }
          @if (error() === 'conflict') {
            <text class="error">Conflit avec le dépôt distant : résolvez-le puis réessayez.</text>
          } @else if (error() === 'auth') {
            <text class="error">Accès refusé (403) : le token n'a pas les droits d'écriture sur ce dépôt.</text>
          } @else if (error() === 'io') {
            <text class="error">Erreur locale lors de l'écriture des fichiers. Réessayez.</text>
          } @else if (error()) {
            <text class="error">Échec de l'envoi (push). Réessayez.</text>
          }
          @if (saved()) {
            <text class="saved">Enregistré.</text>
          }
        </view>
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
    .button-label { color: #ffffff; font-size: 16px; font-weight: 600; }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #101014; }
      .section-title, .label { color: #ffffff; }
      .input { background-color: #1d1d24; color: #ffffff; }
    }
  `,
})
export class SettingsComponent {
  private readonly git = inject(GitService);

  /** Current display name, resolved by `usernameResolver` on the route (routes.ts). */
  protected readonly username = input.required<string>();

  protected readonly model = signal({ username: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.username, { message: 'Nom requis' });
  });
  // Prefill the field with the resolved username once it arrives.
  private readonly prefill = effect(() => {
    this.model.set({ username: this.username() });
  });

  protected readonly busy = signal(false);
  protected readonly attempted = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal<null | 'push-failed' | 'auth' | 'conflict' | 'io'>(null);

  protected showInvalid(field: unknown): boolean {
    return isInvalid(field);
  }

  /** Writes config.json, then commit → pull --rebase → push (GitService.initUsername). */
  protected async onSave(): Promise<void> {
    this.attempted.set(true);
    this.error.set(null);
    this.saved.set(false);
    if (this.f().invalid()) return;
    this.busy.set(true);
    const outcome = await this.git.initUsername(this.model().username.trim());
    this.busy.set(false);
    if (!outcome.ok) {
      this.error.set(outcome.error);
      return;
    }
    this.saved.set(true);
  }
}
