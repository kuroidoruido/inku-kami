import { Component, computed, inject, signal } from "@angular/core";
import { FormField, FormRoot, form, required, schema } from "@angular/forms/signals";
import { Router, RouterLink } from "@angular/router";
import { firstValueFrom } from "rxjs";
import { AuthService } from "../auth.service";
import { FeaturesService } from "../features.service";

@Component({
  selector: "app-login",
  imports: [FormField, FormRoot, RouterLink],
  styles: [
    `
      :host {
        display: block;
      }

      .page {
        max-width: 480px;
        margin: 0 auto;
        padding: 0 16px;
      }

      .auth-hero {
        padding: 48px 22px 8px;
        text-align: center;
      }

      .hero-logo {
        display: block;
        width: 58px;
        height: 58px;
        margin: 0 auto 14px;
      }

      .auth-hero h1 {
        font-size: 21px;
        font-weight: 600;
        letter-spacing: 0.5px;
      }

      .auth-hero p {
        font-size: 10.5px;
        color: var(--color-soft);
        margin-top: 6px;
        line-height: 1.6;
      }

      .auth-form {
        margin: 14px 2px 0;
      }

      .field {
        margin: 14px 0 0;
      }

      .field label {
        display: block;
        font-family: var(--font-sans);
        font-weight: 700;
        font-size: 9px;
        letter-spacing: 2px;
        text-transform: uppercase;
        color: var(--color-vermillion);
      }

      .field input {
        display: block;
        width: 100%;
        margin-top: 5px;
        border: none;
        border-bottom: 1.5px solid var(--color-line);
        background: transparent;
        font-family: var(--font-serif);
        font-size: 13px;
        padding: 5px 2px;
        color: var(--color-ink);
      }

      .field input:focus {
        outline: none;
        border-bottom-color: var(--color-vermillion);
      }

      .btn {
        display: block;
        padding: 11px 16px;
        border-radius: var(--radius-btn);
        border: none;
        font-family: var(--font-sans);
        font-weight: 700;
        font-size: 12px;
        letter-spacing: 2px;
        text-align: center;
        text-decoration: none;
        cursor: pointer;
        width: 100%;
        background: var(--color-vermillion);
        color: var(--color-on);
        box-shadow: 2px 3px 0 var(--color-shad);
        transition:
          transform 0.06s ease,
          box-shadow 0.06s ease;
      }

      .btn:active {
        transform: translate(1px, 2px);
        box-shadow: 1px 1px 0 var(--color-shad);
      }

      .auth-form .btn {
        margin-top: 26px;
      }

      .auth-alt {
        text-align: center;
        font-size: 10.5px;
        color: var(--color-soft);
        margin-top: 16px;
        padding-bottom: 24px;
      }

      .auth-alt a {
        color: var(--color-vermillion);
        font-weight: 600;
        text-decoration: none;
      }

      .form-error {
        display: none;
        text-align: center;
        font-family: var(--font-sans);
        font-size: 10px;
        color: var(--color-vermillion);
        margin-top: 16px;
        line-height: 1.5;
      }

      .form-error.show {
        display: block;
      }

      .form-error .seal {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        margin-bottom: 6px;
        border-radius: 50%;
        border: 2.5px solid var(--color-vermillion);
        color: var(--color-vermillion);
        font-size: 18px;
        transform: rotate(-5deg);
      }

      @media (min-width: 768px) {
        .page {
          max-width: 640px;
          padding: 0 18px;
        }
        .auth-hero {
          padding-top: 48px;
        }
        .auth-hero .hero-logo {
          width: 64px;
          height: 64px;
        }
        .auth-hero h1 {
          font-size: 24px;
        }
        .auth-hero p {
          font-size: 11.5px;
        }
      }
    `,
  ],
  template: `
    <div class="page">
      <div class="auth-hero">
        <img class="hero-logo" src="logo.svg" alt="logo" />
        <h1>Inku Kami</h1>
        <p>Retrouve ta collection.<br />feuille après feuille.</p>
      </div>

      <form class="auth-form" [formRoot]="loginForm" aria-label="login" novalidate>
        <div class="field">
          <label for="username">Pseudo</label>
          <input
            id="username"
            type="text"
            autocomplete="username"
            [formField]="loginForm.username"
            [attr.aria-invalid]="usernameInvalid() ? 'true' : null"
          />
        </div>
        <div class="field">
          <label for="password">Mot de passe</label>
          <input
            id="password"
            type="password"
            autocomplete="current-password"
            [formField]="loginForm.password"
            [attr.aria-invalid]="passwordInvalid() ? 'true' : null"
          />
        </div>

        <button type="submit" class="btn verm">Se connecter</button>

        @if (credentialsError()) {
          <div class="form-error show" id="form-error">
            <span class="seal">✕</span><br />
            Pseudo ou mot de passe incorrect.
          </div>
        }
      </form>

      @if (features.signinEnabled()) {
        <p class="auth-alt">
          Pas encore de compte ? <a routerLink="/signin">Créer un compte</a>
        </p>
      }

    </div>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly features = inject(FeaturesService);

  /** Identifiants saisis, source de verite du formulaire. */
  private readonly credentials = signal({
    username: "",
    password: "",
  });

  readonly loginForm = form(
    this.credentials,
    schema(({ username, password }) => {
      required(username);
      required(password);
    }),
    {
      submission: {
        action: async () => {
          this.credentialsError.set(false);

          try {
            const { username, accessToken } = await firstValueFrom(
              this.auth.login(this.credentials()),
            );
            this.auth.logIn(username, accessToken);
            await this.router.navigate(["/user", "read-stack"]);
          } catch {
            this.credentialsError.set(true);
          }
          return null;
        },
      },
    },
  );

  readonly credentialsError = signal(false);

  readonly usernameInvalid = computed(() => {
    const state = this.loginForm.username();
    return state.touched() && state.invalid();
  });

  readonly passwordInvalid = computed(() => {
    const state = this.loginForm.password();
    return state.touched() && state.invalid();
  });
}
