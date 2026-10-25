import { HttpErrorResponse } from "@angular/common/http";
import { afterNextRender, Component, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { firstValueFrom } from "rxjs";
import { AuthService } from "../auth.service";

type UsernameErrorKind =
  | "required"
  | "minLength"
  | "maxLength"
  | "pattern"
  | "used";
type PasswordErrorKind =
  | "required"
  | "minLength"
  | "maxLength"
  | "lowercase"
  | "uppercase"
  | "number"
  | "special";

interface FieldError {
  errorId: string;
  errorText: string;
  descriptionId: string;
  descriptionText: string;
}

const USERNAME_ERRORS: Record<UsernameErrorKind, FieldError> = {
  required: {
    errorId: "username-error-required",
    errorText: "Username field is required.",
    descriptionId: "username-error-required",
    descriptionText: "Username field is required.",
  },
  minLength: {
    errorId: "username-error-min-5-chars",
    errorText: "Username should have at least 5 characters.",
    descriptionId: "username-error-min-5-chars",
    descriptionText: "Username should have at least 5 characters.",
  },
  maxLength: {
    errorId: "username-max-30-chars",
    errorText: "Username should have at max 30 characters.",
    descriptionId: "username-max-30-chars",
    descriptionText: "Username should have at max 30 characters.",
  },
  pattern: {
    errorId: "username-special-chars",
    errorText: "Username should have at least 1 special characters.",
    descriptionId: "username-desc-special-chars",
    descriptionText: "Username should not contains special characters.",
  },
  used: {
    errorId: "username-used",
    errorText: "Username already used.",
    descriptionId: "username-used",
    descriptionText: "Username already used.",
  },
};

const PASSWORD_ERRORS: Record<PasswordErrorKind, FieldError> = {
  required: {
    errorId: "password-error-required",
    errorText: "Password field is required.",
    descriptionId: "password-error-required",
    descriptionText: "Password field is required.",
  },
  minLength: {
    errorId: "password-error-min-8-chars",
    errorText: "Password should have at least 8 characters.",
    descriptionId: "password-error-min-8-chars",
    descriptionText: "Password should have at least 8 characters.",
  },
  maxLength: {
    errorId: "password-max-150-chars",
    errorText: "Password should have at max 150 characters.",
    descriptionId: "password-max-150-chars",
    descriptionText: "Password should have at max 150 characters.",
  },
  lowercase: {
    errorId: "username-error-lowercase-missing",
    errorText: "Password field require at least 1 lowercase letter.",
    descriptionId: "username-error-lowercase-missing",
    descriptionText: "Password field require at least 1 lowercase letter.",
  },
  uppercase: {
    errorId: "username-error-uppercase-missing",
    errorText: "Password field require at least 1 uppercase letter.",
    descriptionId: "username-error-uppercase-missing",
    descriptionText: "Password field require at least 1 uppercase letter.",
  },
  number: {
    errorId: "username-error-number-missing",
    errorText: "Password field require at least 1 number character.",
    descriptionId: "username-error-number-missing",
    descriptionText: "Password field require at least 1 number character.",
  },
  special: {
    errorId: "username-error-special-char-missing",
    errorText: "Password field require at least 1 special character.",
    descriptionId: "username-error-special-char-missing",
    descriptionText: "Password field require at least 1 special character.",
  },
};

function requiredPattern(key: string, regex: RegExp): ValidatorFn {
  return (control: AbstractControl<string>): ValidationErrors | null =>
    regex.test(control.value) ? null : { [key]: true };
}

const PASSWORD_LOWERCASE = requiredPattern("lowercase", /[a-z]/);
const PASSWORD_UPPERCASE = requiredPattern("uppercase", /[A-Z]/);
const PASSWORD_NUMBER = requiredPattern("number", /[0-9]/);
const PASSWORD_SPECIAL = requiredPattern("special", /[^a-zA-Z0-9]/);

@Component({
  selector: "app-signin",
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

      .app-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 14px 0 6px;
      }

      .icon-btn {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: transparent;
        border: 1.5px solid var(--color-ink);
        color: var(--color-ink);
        font-family: var(--font-sans);
        font-size: 13px;
        cursor: pointer;
        text-decoration: none;
      }

      .app-title {
        font-size: 14px;
        letter-spacing: 1px;
      }

      .head-spacer {
        width: 30px;
      }

      .auth-hero {
        padding: 32px 22px 8px;
        text-align: center;
      }

      .auth-hero p {
        font-size: 10.5px;
        color: var(--color-soft);
        margin-top: 6px;
        line-height: 1.6;
      }

      .auth-form {
        margin: 18px 2px 0;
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

      .field label small {
        font-weight: 500;
        color: var(--color-soft);
        text-transform: none;
        letter-spacing: 0;
        font-size: 8.5px;
        margin-left: 5px;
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

      .field input[aria-invalid='true'] {
        border-bottom-color: var(--color-vermillion);
      }

      .hint {
        font-family: var(--font-sans);
        font-size: 8.5px;
        color: var(--color-soft);
        margin-top: 4px;
        display: block;
      }

      .error {
        font-family: var(--font-sans);
        font-size: 9px;
        color: var(--color-vermillion);
        margin-top: 4px;
        display: block;
      }

      .description {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;
        border: 0;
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
        margin-top: 22px;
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
        color: var(--color-vermillion);
        font-family: var(--font-sans);
        font-size: 10px;
        text-align: center;
        margin-top: 16px;
      }

      @media (min-width: 768px) {
        .page {
          max-width: 640px;
          padding: 0 18px;
        }
        .app-head {
          padding: 22px 0 8px;
        }
        .app-title {
          font-size: 15px;
        }
        .auth-hero {
          padding-top: 28px;
        }
        .auth-hero p {
          font-size: 11.5px;
        }
        .btn {
          font-size: 13px;
          padding: 13px 16px;
        }
      }
    `,
  ],
  template: `
    <div class="page">
      <div class="app-head">
        <a class="icon-btn" aria-label="Retour" routerLink="/login">‹</a>
        <div class="app-title">Créer un compte</div>
        <div class="head-spacer"></div>
      </div>

      <div class="auth-hero">
        <p>Deux lignes à l'encre,<br /> et ta bibliothèque ouvre ses pages.</p>
      </div>

      @if (formReady()) {
      <form class="auth-form" [formGroup]="signinForm" (ngSubmit)="onSubmit()" aria-label="signin" novalidate>
        <div class="field control">
          <label for="username">Username</label>
          <input
            id="username"
            name="username"
            type="text"
            autocomplete="username"
            formControlName="username"
            [attr.aria-invalid]="usernameError() === null ? null : 'true'"
            [attr.aria-describedby]="usernameDescribedBy()"
          />
          <span class="hint" id="username-hint">
            Should contains only letter or numbers, 5 to 30 characters.
          </span>
          @if (usernameError(); as error) {
            @if (error.descriptionId !== error.errorId) {
              <span class="description" [id]="error.descriptionId">{{ error.descriptionText }}</span>
            }
            <span class="error" [id]="error.errorId">{{ error.errorText }}</span>
          }
        </div>

        <div class="field control">
          <label for="password">Mot de passe</label>
          <input
            id="password"
            name="password"
            type="password"
            autocomplete="new-password"
            formControlName="password"
            [attr.aria-invalid]="passwordError() === null ? null : 'true'"
            [attr.aria-describedby]="passwordDescribedBy()"
          />
          <span class="hint" id="password-hint">
            Should contains at least 8 characters, 1 lowercase letter, 1 uppercase letter, 1 number
            and 1 special character.
          </span>
          @if (passwordError(); as error) {
            <span class="error" [id]="error.errorId">{{ error.errorText }}</span>
          }
        </div>

        @if (formError(); as message) {
          <p class="form-error">{{ message }}</p>
        }

        <button type="submit" class="btn verm">Créer mon compte</button>
      </form>
      }

      <p class="auth-alt">Déjà inscrit·e ? <a routerLink="/login">Se connecter</a></p>
    </div>
  `,
})
export class SigninComponent {
  private readonly auth = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);

  readonly signinForm = this.formBuilder.nonNullable.group({
    username: [
      "",
      [
        Validators.required,
        Validators.minLength(5),
        Validators.maxLength(30),
        Validators.pattern(/^[a-zA-Z0-9]+$/),
      ],
    ],
    password: [
      "",
      [
        Validators.required,
        Validators.minLength(8),
        Validators.maxLength(150),
        PASSWORD_LOWERCASE,
        PASSWORD_UPPERCASE,
        PASSWORD_NUMBER,
        PASSWORD_SPECIAL,
      ],
    ],
  });

  private readonly revision = signal(0);

  /**
   * Passe a `true` apres le premier rendu du composant. Le formulaire n'est
   * cree qu'alors, garantissant que ses liaisons (formGroup, formControlName)
   * sont actives avant toute interaction.
   */
  readonly formReady = signal(false);

  private readonly usernameServerError = signal<UsernameErrorKind | null>(null);

  readonly formError = signal<string | null>(null);

  readonly usernameError = computed<FieldError | null>(() => {
    this.revision();
    const serverError = this.usernameServerError();
    if (serverError !== null) {
      return USERNAME_ERRORS[serverError];
    }

    const control = this.signinForm.controls.username;
    if (!control.touched) {
      return null;
    }
    if (control.hasError("required")) {
      return USERNAME_ERRORS.required;
    }
    if (control.hasError("minlength")) {
      return USERNAME_ERRORS.minLength;
    }
    if (control.hasError("maxlength")) {
      return USERNAME_ERRORS.maxLength;
    }
    if (control.hasError("pattern")) {
      return USERNAME_ERRORS.pattern;
    }
    return null;
  });

  readonly usernameDescribedBy = computed(() => {
    const error = this.usernameError();
    return error === null ? "username-hint" : error.descriptionId;
  });

  readonly passwordError = computed<FieldError | null>(() => {
    this.revision();
    const control = this.signinForm.controls.password;
    if (!control.touched) {
      return null;
    }
    if (control.hasError("required")) {
      return PASSWORD_ERRORS.required;
    }
    if (control.hasError("minlength")) {
      return PASSWORD_ERRORS.minLength;
    }
    if (control.hasError("maxlength")) {
      return PASSWORD_ERRORS.maxLength;
    }
    if (control.hasError("lowercase")) {
      return PASSWORD_ERRORS.lowercase;
    }
    if (control.hasError("uppercase")) {
      return PASSWORD_ERRORS.uppercase;
    }
    if (control.hasError("number")) {
      return PASSWORD_ERRORS.number;
    }
    if (control.hasError("special")) {
      return PASSWORD_ERRORS.special;
    }
    return null;
  });

  readonly passwordDescribedBy = computed(() => {
    const error = this.passwordError();
    return error === null ? "password-hint" : error.descriptionId;
  });

  constructor() {
    afterNextRender(() => this.formReady.set(true));
    const revision = () => this.revision.update((value) => value + 1);
    this.signinForm.valueChanges.pipe(takeUntilDestroyed()).subscribe(revision);
    this.signinForm.statusChanges.pipe(takeUntilDestroyed()).subscribe(revision);
  }

  async onSubmit(): Promise<void> {
    this.signinForm.markAllAsTouched();
    this.revision.update((value) => value + 1);
    this.usernameServerError.set(null);
    this.formError.set(null);

    if (this.signinForm.invalid) {
      return;
    }

    try {
      await firstValueFrom(this.auth.signin(this.signinForm.getRawValue()));
      await this.router.navigate(["/signin/confirm"], {
        queryParams: { username: this.signinForm.controls.username.value },
      });
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      if (status === 403) {
        this.usernameServerError.set("used");
      } else if (status === 429) {
        this.formError.set("Wait 5min and try again");
      }
    }
  }
}
