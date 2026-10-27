import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-settings-account',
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
        margin-bottom: 7px;
      }

      .set-row {
        display: flex;
        align-items: center;
        gap: 9px;
        font-family: var(--font-sans);
        font-size: 10.5px;
        padding: 7px 0;
        border-bottom: 1px solid var(--color-hair);
      }

      .set-row:last-child {
        border-bottom: none;
      }

      /* ligne cle-valeur : label doux a gauche, valeur encre a droite */
      .set-row.kv {
        justify-content: space-between;
      }

      .set-row.kv > span {
        color: var(--color-soft);
      }

      .set-row.kv > b {
        font-weight: 600;
        text-align: right;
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
      }

      .btn.danger {
        background: transparent;
        color: var(--color-vermillion);
        border: 1.5px solid var(--color-vermillion);
        box-shadow: 2px 3px 0 var(--color-shad);
      }

      .btn:active {
        transform: translate(1px, 2px);
        box-shadow: 1px 1px 0 var(--color-shad);
      }

      .logout {
        margin: 22px 16px 0;
      }

      @media (min-width: 768px) {
        .set-sec {
          margin: 18px 0 0;
        }

        .set-sec h5 {
          font-size: 10px;
        }

        .set-row {
          font-size: 11.5px;
          padding: 9px 0;
        }

        .btn {
          font-size: 13px;
          padding: 13px 16px;
        }

        .logout {
          max-width: 320px;
          margin: 22px auto 0;
        }
      }
    `,
  ],
  template: `
    <div class="set-sec">
      <h5>Mon compte</h5>
      @if (auth.username(); as username) {
        <div class="set-row kv">
          <span>Pseudo</span>
          <b>{{ username }}</b>
        </div>
      }
    </div>

    <button type="button" class="btn danger logout" (click)="logOut()">
      SE DÉCONNECTER
    </button>
  `,
})
export class SettingsAccountComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Ferme la session et retourne a la page de connexion. */
  logOut(): void {
    this.auth.logOut();
    this.router.navigate(['/login']);
  }
}
