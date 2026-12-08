import { signal } from '@angular/core';

/**
 * Typed helpers for reading Signal Forms (`@angular/forms/signals`) field state.
 *
 * Each helper accepts either the field signal itself (as handed over by the
 * template, e.g. `f.remoteUrl`) or an already-unwrapped field state, unwrapping
 * signal-like values tolerantly along the way.
 */

/** Normalised view of a field state. */
export interface FieldState {
  touched: boolean;
  invalid: boolean;
  message?: string;
}

/** Shape of the raw state read off a field, before normalisation. */
interface RawFieldState {
  touched?: unknown;
  invalid?: unknown;
  errors?: unknown;
}

/**
 * Read a value that may be a signal (callable) or a plain value. Not named `read`:
 * @ng-native/metro's hot-reload instrumentation injects its own `read` into every app
 * module, and a same-named function here would be swapped for a wrapper that calls
 * itself (stack overflow on the first hot patch).
 */
function unwrap(s: unknown): unknown {
  return typeof s === 'function' ? (s as () => unknown)() : s;
}

/**
 * Field state, whether the caller hands over the field or an already-unwrapped
 * state. `message` is the first validation error's message, if any.
 */
export function fieldState(field: unknown): FieldState {
  const st = unwrap(field) as RawFieldState | null | undefined;
  const errors = unwrap(st?.errors) as { message?: string }[] | undefined;
  return {
    touched: !!unwrap(st?.touched),
    invalid: !!unwrap(st?.invalid),
    message: errors?.[0]?.message,
  };
}

/** An error shows once the submit was attempted or the field was touched, and it is invalid. */
export function showFieldError(field: unknown, attempted: boolean): boolean {
  const st = fieldState(field);
  return (attempted || st.touched) && st.invalid;
}

/** First validation message of the field, or the fallback when there is none. */
export function fieldErrorMessage(field: unknown, fallback: string): string {
  return fieldState(field).message ?? fallback;
}

/** Whether the field is invalid, regardless of touched or attempted. */
export function showInvalid(field: unknown): boolean {
  return fieldState(field).invalid;
}

/**
 * Base class for form pages (no DI, plain signals): the submit-attempted flag and
 * the field-state wrappers shared by the onboarding and settings screens. Template
 * references keep working unchanged through the inherited protected members.
 */
export abstract class FormPage {
  protected readonly attempted = signal(false);

  protected showFieldError(field: unknown): boolean {
    return showFieldError(field, this.attempted());
  }

  protected fieldErrorMessage(field: unknown, fallback: string): string {
    return fieldErrorMessage(field, fallback);
  }

  protected showInvalid(field: unknown): boolean {
    return showInvalid(field);
  }
}
