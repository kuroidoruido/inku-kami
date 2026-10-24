import { Component, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { firstValueFrom } from "rxjs";
import { AuthService } from "../auth.service";

@Component({
  selector: "app-login",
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

      .error {
        font-size: 0.875rem;
        color: var(--color--error);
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
    <h1>Login</h1>

    <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" aria-label="login" novalidate>
      <div class="control">
        <label for="login-username">username</label>
        <input
          id="login-username"
          name="username"
          formControlName="username"
          [attr.aria-invalid]="usernameInvalid() ? 'true' : null"
        />
        @if (usernameInvalid()) {
          <span class="error" id="login-username-required">Username field is required.</span>
        }
      </div>

      <div class="control">
        <label for="login-password">password</label>
        <input
          id="login-password"
          name="password"
          type="password"
          formControlName="password"
          [attr.aria-invalid]="passwordInvalid() ? 'true' : null"
        />
        @if (passwordInvalid()) {
          <span class="error" id="login-password-required">Password field is required.</span>
        }
      </div>

      @if (credentialsError()) {
        <p class="form-error">Invalid username or password.</p>
      }

      <button type="submit">Login</button>
    </form>

    <a routerLink="/signin">Create an account</a>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);

  readonly loginForm = this.formBuilder.nonNullable.group({
    username: ["", [Validators.required]],
    password: ["", [Validators.required]],
  });

  /**
   * Les formulaires reactifs ne sont pas pilotes par des signaux : ce compteur
   * est incremente a chaque changement pour que la mise a jour de l'etat
   * visuel des champs declenche une nouvelle evaluation (app sans zone.js).
   */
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
    const revision = () => this.revision.update((value) => value + 1);
    this.loginForm.valueChanges.pipe(takeUntilDestroyed()).subscribe(revision);
    this.loginForm.statusChanges.pipe(takeUntilDestroyed()).subscribe(revision);
  }

  async onSubmit(): Promise<void> {
    this.loginForm.markAllAsTouched();
    // markAllAsTouched n'emet aucun evenement : on incremente le compteur a la main.
    this.revision.update((value) => value + 1);
    this.credentialsError.set(false);

    if (this.loginForm.invalid) {
      return;
    }

    try {
      const { username } = await firstValueFrom(this.auth.login(this.loginForm.getRawValue()));
      this.auth.username.set(username);
      await this.router.navigate(["/dashboard"]);
    } catch {
      this.credentialsError.set(true);
    }
  }
}
