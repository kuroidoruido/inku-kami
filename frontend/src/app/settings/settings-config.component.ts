import { Component, inject } from '@angular/core';
import { ThemePreference, ThemeService } from '../theme.service';

interface ThemeOption {
  value: ThemePreference;
  label: string;
}

const THEME_OPTIONS: readonly ThemeOption[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Système' },
];

@Component({
  selector: 'app-settings-config',
  styles: [
    `
      :host {
        display: block;
      }

      .set-sec {
        margin: 14px 16px 0;
      }

      .set-sec h5 {
        font-family: var(--font-sans);
        font-size: 9px;
        letter-spacing: 2px;
        text-transform: uppercase;
        color: var(--color-vermillion);
        margin: 0 0 7px;
      }

      .seg {
        display: flex;
        border: 1.5px solid var(--color-line);
        border-radius: var(--radius-pill);
        overflow: hidden;
      }

      .seg-item {
        position: relative;
        display: flex;
        flex: 1;
      }

      /* L'input couvre toute la pastille : le clic reste natif et accessible. */
      .seg-item input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }

      .seg-item span {
        flex: 1;
        text-align: center;
        font-family: var(--font-sans);
        font-size: 9.5px;
        padding: 6px 0;
        color: var(--color-soft);
        pointer-events: none;
      }

      .seg-item input:checked + span,
      .seg-item input.active + span {
        background: var(--color-ink);
        color: var(--color-bg);
      }

      .seg-item input:focus-visible + span {
        outline: 2px solid var(--color-vermillion);
        outline-offset: -2px;
      }

      @media (min-width: 768px) {
        .set-sec {
          margin: 18px 0 0;
        }

        .set-sec h5 {
          font-size: 10px;
        }

        .seg-item span {
          font-size: 10.5px;
          padding: 8px 0;
        }
      }
    `,
  ],
  template: `
    <div class="set-sec">
      <h5 id="theme-title">Thème</h5>
      <div class="seg" role="radiogroup" aria-labelledby="theme-title">
        @for (option of themeOptions; track option.value) {
          <label class="seg-item">
            <input
              type="radio"
              name="theme"
              [value]="option.value"
              [checked]="theme.preference() === option.value"
              [class.active]="theme.preference() === option.value"
              (change)="theme.setTheme(option.value)"
            />
            <span>{{ option.label }}</span>
          </label>
        }
      </div>
    </div>
  `,
})
export class SettingsConfigComponent {
  readonly theme = inject(ThemeService);
  readonly themeOptions = THEME_OPTIONS;
}
