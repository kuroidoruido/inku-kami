import { HttpClient } from '@angular/common/http';
import { computed, DOCUMENT, effect, inject, Service, signal } from '@angular/core';
import { AuthService } from './auth.service';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

interface ThemeResponse {
  theme: string;
}

const THEMES: readonly ThemePreference[] = ['light', 'dark', 'system'];

function normalizeTheme(theme: string | null | undefined): ThemePreference {
  return THEMES.includes(theme as ThemePreference) ? (theme as ThemePreference) : 'system';
}

@Service()
export class ThemeService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly document = inject(DOCUMENT);
  private readonly mediaQuery =
    this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)') ?? null;

  /** Dernier utilisateur dont le theme a ete charge. */
  private loadedUsername: string | null = null;

  /** Choix de l'utilisateur connecte (`system` par defaut). */
  readonly preference = signal<ThemePreference>('system');

  /** Theme du systeme d'exploitation. */
  readonly systemTheme = signal<ResolvedTheme>(this.mediaQuery?.matches ? 'dark' : 'light');

  /** Theme reellement applique (le choix explicite, sinon celui du systeme). */
  readonly theme = computed<ResolvedTheme>(() => {
    const preference = this.preference();
    return preference === 'system' ? this.systemTheme() : preference;
  });

  constructor() {
    this.mediaQuery?.addEventListener('change', (event) => {
      this.systemTheme.set(event.matches ? 'dark' : 'light');
    });

    // Applique le theme des l'initialisation, avant le premier rendu.
    this.applyTheme(this.preference(), this.theme());

    effect(() => this.applyTheme(this.preference(), this.theme()));

    // Charge le theme de l'utilisateur des que la session est ouverte.
    effect(() => {
      const username = this.auth.username();
      const accessToken = this.auth.accessToken();
      this.syncUserTheme(username, accessToken);
    });
  }

  /** Change le theme choisi et le persiste sur le compte de l'utilisateur. */
  setTheme(preference: ThemePreference): void {
    const username = this.auth.username();
    const accessToken = this.auth.accessToken();

    if (username === null || accessToken === null) {
      this.preference.set(preference);
      return;
    }

    this.http
      .put<ThemeResponse>(
        `/api/users/${encodeURIComponent(username)}/theme`,
        { theme: preference },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      )
      .subscribe({
        next: () => this.preference.set(preference),
        // En cas d'echec reseau, on garde tout de meme le choix affiche.
        error: () => this.preference.set(preference),
      });
  }

  private syncUserTheme(username: string | null, accessToken: string | null): void {
    if (username === null || accessToken === null) {
      this.loadedUsername = null;
      this.preference.set('system');
      return;
    }

    if (this.loadedUsername === username) {
      return;
    }
    this.loadedUsername = username;

    this.http
      .get<ThemeResponse>(`/api/users/${encodeURIComponent(username)}/theme`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      .subscribe({
        next: (response) => {
          if (this.auth.username() !== username) {
            return;
          }
          this.preference.set(normalizeTheme(response.theme));
        },
        error: () => {
          // Theme indisponible : on garde le theme systeme par defaut.
        },
      });
  }

  private applyTheme(preference: ThemePreference, theme: ResolvedTheme): void {
    const root = this.document.documentElement;
    root.classList.toggle('theme-dark', theme === 'dark');
    root.classList.toggle('theme-light', theme === 'light');
    if (this.document.body) {
      this.document.body.dataset['theme'] = preference;
    }
  }
}
