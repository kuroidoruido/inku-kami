import { Component, inject } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";

@Component({
  selector: "app-signin-confirm",
  imports: [RouterLink],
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
        padding: 32px 22px 8px;
        text-align: center;
      }

      .check-seal {
        width: 64px;
        height: 64px;
        margin: 6px auto 0;
        border-radius: 50%;
        border: 2.5px solid var(--color-the);
        color: var(--color-the);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 26px;
        transform: rotate(-5deg);
      }

      .auth-hero h1 {
        font-size: 21px;
        font-weight: 600;
        letter-spacing: 0.5px;
        margin-top: 14px;
      }

      .auth-hero p {
        font-size: 10.5px;
        color: var(--color-soft);
        margin-top: 6px;
        line-height: 1.6;
      }

      .confirm-list {
        margin: 18px 0 0;
      }

      .kv {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        font-family: var(--font-sans);
        font-size: 10.5px;
        color: var(--color-soft);
        padding: 7px 0;
        border-bottom: 1px solid var(--color-hair);
      }

      .kv b {
        color: var(--color-ink);
        font-weight: 600;
        text-align: right;
      }

      .confirm-list .kv:last-child {
        border-bottom: none;
      }

      .confirm-actions {
        margin: 26px 0 24px;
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

      @media (min-width: 768px) {
        .page {
          max-width: 640px;
          padding: 0 18px;
        }
        .auth-hero {
          padding-top: 56px;
        }
        .auth-hero .check-seal {
          width: 72px;
          height: 72px;
          font-size: 30px;
        }
        .auth-hero h1 {
          font-size: 24px;
        }
        .auth-hero p {
          font-size: 11.5px;
        }
        .confirm-list {
          margin-top: 22px;
        }
        .confirm-list .kv {
          font-size: 11.5px;
          padding: 9px 0;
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
      <div class="auth-hero">
        <div class="check-seal" aria-hidden="true">✓</div>
        <h1>Bienvenue !</h1>
        <p>Ton compte est prêt.<br /> Ta bibliothèque attend son premier livre.</p>
      </div>

      <div class="confirm-list">
        <div class="kv"><span>Pseudo</span><b>{{ username }}</b></div>
        <div class="kv">
          <span>Bibliothèque</span><b>0 livre · prête à se remplir</b>
        </div>
        <div class="kv"><span>Compte</span><b>local · prêt</b></div>
      </div>

      <div class="confirm-actions">
        <a class="btn verm" routerLink="/login">COMMENCER MA COLLECTION</a>
      </div>
    </div>
  `,
})
export class SigninConfirmComponent {
  private readonly route = inject(ActivatedRoute);
  readonly username = this.route.snapshot.queryParamMap.get("username") ?? "";
}
