import { afterNextRender, Component, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { firstValueFrom } from "rxjs";
import { AuthService } from "../auth.service";
import { FeaturesService } from "../features.service";

@Component({
  selector: "app-login",
  imports: [ReactiveFormsModule, RouterLink],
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

      @if (formReady()) {
        <form class="auth-form" [formGroup]="loginForm" (ngSubmit)="onSubmit()" aria-label="login" novalidate>
        <div class="field">
          <label for="username">Pseudo</label>
          <input
            id="username"
            name="username"
            type="text"
            autocomplete="username"
            formControlName="username"
            [attr.aria-invalid]="usernameInvalid() ? 'true' : null"
          />
        </div>
        <div class="field">
          <label for="password">Mot de passe</label>
          <input
            id="password"
            name="password"
            type="password"
            autocomplete="current-password"
            formControlName="password"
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
      }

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
  private readonly formBuilder = inject(FormBuilder);

  readonly features = inject(FeaturesService);

  /**
   * Passe a `true` apres le premier rendu du composant. Le formulaire n'est
   * cree qu'alors, garantissant que ses liaisons (formGroup, formControlName)
   * sont actives avant toute interaction.
   */
  readonly formReady = signal(false);

  readonly loginForm = this.formBuilder.nonNullable.group({
    username: ["", [Validators.required]],
    password: ["", [Validators.required]],
  });

  private readonly revision = signal(0);

  readonly credentialsError = signal(false);

  readonly usernameInvalid = computed(() => {
    this.revision();
    const control = this.loginForm.controls.username;
    return control.touched && control.invalid;
  });

  readonly passwordInvalid = computed(() => {
    this.revision();
    const control = this.loginForm.controls.password;
    return control.touched && control.invalid;
  });

  constructor() {
    afterNextRender(() => this.formReady.set(true));
    const revision = () => this.revision.update((value) => value + 1);
    this.loginForm.valueChanges.pipe(takeUntilDestroyed()).subscribe(revision);
    this.loginForm.statusChanges.pipe(takeUntilDestroyed()).subscribe(revision);
  }

  async onSubmit(): Promise<void> {
    this.loginForm.markAllAsTouched();
    this.revision.update((value) => value + 1);
    this.credentialsError.set(false);

    if (this.loginForm.invalid) {
      return;
    }

    try {
      const { username, accessToken } = await firstValueFrom(
        this.auth.login(this.loginForm.getRawValue()),
      );
      this.auth.logIn(username, accessToken);
      await this.router.navigate(["/user", "read-stack"]);
    } catch {
      this.credentialsError.set(true);
    }
  }
}
