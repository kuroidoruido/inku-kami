import { HttpErrorResponse } from "@angular/common/http";
import { Component, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from "@angular/forms";
import { RouterLink } from "@angular/router";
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
  /** Identifiant du message d'erreur visible. */
  errorId: string;
  /** Texte du message d'erreur visible. */
  errorText: string;
  /** Identifiant du texte expose comme description accessible du champ. */
  descriptionId: string;
  /** Texte expose comme description accessible du champ. */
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

/** Validateur exigeant la presence d'un motif dans la valeur du champ. */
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
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 2rem 1rem;
      }

      form {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        width: min(24rem, 100%);
      }

      .control {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }

      label {
        font-weight: 600;
      }

      input {
        padding: 0.5rem 0.75rem;
        font: inherit;
        color: var(--color--black);
        background-color: var(--color--white);
        border: 1px solid var(--color--black);
        border-radius: 0.5rem;
      }

      input[aria-invalid='true'] {
        border-color: var(--color--error);
      }

      .hint {
        font-size: 0.875rem;
        opacity: 0.75;
      }

      .error {
        font-size: 0.875rem;
        color: var(--color--error);
      }

      /* Texte reserve aux lecteurs d'ecran uniquement (description accessible). */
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

      .form-error {
        color: var(--color--error);
        font-weight: 600;
      }

      button {
        align-self: flex-start;
        padding: 0.5rem 1rem;
        font: inherit;
        font-weight: 600;
        color: var(--color--white);
        background-color: var(--color--primary);
        border: none;
        border-radius: 0.5rem;
        cursor: pointer;
      }

      a {
        color: var(--color--primary);
      }
    `,
  ],
  template: `
    <h1>Signin</h1>

    @if (created()) {
      <p>Your account was created.</p>
      <a routerLink="/login">Click here to login</a>
    } @else {
      <form [formGroup]="signinForm" (ngSubmit)="onSubmit()" aria-label="signin" novalidate>
        <div class="control">
          <label for="username">Username</label>
          <input
            id="username"
            name="username"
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

        <div class="control">
          <label for="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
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

        <button type="submit">Create account</button>
      </form>
    }
  `,
})
export class SigninComponent {
  private readonly auth = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);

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

  /**
   * Les formulaires reactifs ne sont pas pilotes par des signaux : ce compteur
   * est incremente a chaque changement pour que la mise a jour des messages
   * d'erreur declenche une nouvelle evaluation (app sans zone.js).
   */
  private readonly revision = signal(0);

  /** Erreur renvoyee par le serveur lors de la creation du compte. */
  private readonly usernameServerError = signal<UsernameErrorKind | null>(null);

  readonly created = signal(false);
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
    // Les validateurs Angular exposent des cles en minuscules.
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
    // Les validateurs Angular exposent des cles en minuscules.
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
    const revision = () => this.revision.update((value) => value + 1);
    this.signinForm.valueChanges.pipe(takeUntilDestroyed()).subscribe(revision);
    this.signinForm.statusChanges.pipe(takeUntilDestroyed()).subscribe(
      revision,
    );
  }

  async onSubmit(): Promise<void> {
    this.signinForm.markAllAsTouched();
    // markAllAsTouched n'emet aucun evenement : on incremente le compteur a la main.
    this.revision.update((value) => value + 1);
    this.usernameServerError.set(null);
    this.formError.set(null);

    if (this.signinForm.invalid) {
      return;
    }

    try {
      await firstValueFrom(this.auth.signin(this.signinForm.getRawValue()));
      this.created.set(true);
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
