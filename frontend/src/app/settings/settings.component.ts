import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-settings',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  styles: [
    `
      :host {
        display: block;
      }

      .page {
        max-width: 480px;
        margin: 0 auto;
        padding-bottom: 24px;
      }

      .app-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 14px 16px 6px;
      }

      .brand {
        font-size: 15px;
        letter-spacing: 1px;
      }

      .head-spacer {
        width: 30px;
      }

      .tabs {
        display: flex;
        gap: 6px;
        margin: 4px 16px 0;
      }

      .tabs .tab {
        flex: 1;
        text-align: center;
        text-decoration: none;
        font-family: var(--font-sans);
        font-size: 9.5px;
        padding: 7px 0;
        border-radius: var(--radius-pill);
        border: 1px solid var(--color-line);
        color: var(--color-soft);
      }

      .tabs .tab.active {
        background: var(--color-card);
        color: var(--color-tab-active);
        border-color: var(--color-ink);
        font-weight: 600;
      }

      @media (min-width: 768px) {
        .page {
          max-width: 640px;
          padding: 0 18px 48px;
        }

        .app-head {
          padding: 22px 0 10px;
        }

        .brand {
          font-size: 17px;
        }

        .tabs {
          margin: 10px 0 0;
        }

        .tabs .tab {
          font-size: 10.5px;
          padding: 8px 0;
        }
      }
    `,
  ],
  template: `
    <div class="page">
      <div class="app-head">
        <div class="brand">Réglages</div>
        <div class="head-spacer"></div>
      </div>

      <div class="tabs">
        <a
          class="tab"
          routerLink="/settings"
          routerLinkActive="active"
          [routerLinkActiveOptions]="{ exact: true }"
        >Compte</a>
        <a class="tab" routerLink="/settings/config" routerLinkActive="active">Config</a>
        <a class="tab" routerLink="/settings/about" routerLinkActive="active">À Propos</a>
      </div>

      <router-outlet />
    </div>
  `,
})
export class SettingsComponent {}
