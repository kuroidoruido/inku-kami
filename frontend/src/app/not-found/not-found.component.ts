import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";

@Component({
  selector: "app-not-found",
  imports: [RouterLink],
  styles: [
    `
      :host {
        display: block;
      }

      .page {
        max-width: 480px;
        margin: 0 auto;
        padding: 56px 16px 48px;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
      }

      .lost-cover {
        position: relative;
        width: 120px;
        height: 168px;
        margin-top: 14px;
        border-radius: 4px 10px 10px 4px;
        background: var(--color-card);
        border: 1px solid var(--color-line);
        box-shadow: 4px 6px 0 var(--color-shad);
        transform: rotate(-3deg);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
      }

      .lost-cover::after {
        content: "";
        position: absolute;
        top: -1px;
        right: -1px;
        width: 0;
        height: 0;
        border-style: solid;
        border-width: 0 26px 26px 0;
        border-color: transparent var(--color-bg) transparent transparent;
        filter: drop-shadow(-2px 2px 1px var(--color-shad));
      }

      .lost-cover .num {
        font-family: var(--font-serif);
        font-size: 30px;
        font-weight: 700;
        letter-spacing: 2px;
        color: var(--color-soft);
      }

      .lost-cover .seal {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        border: 2.5px solid var(--color-vermillion);
        color: var(--color-vermillion);
        font-size: 18px;
        transform: rotate(-5deg);
      }

      h1 {
        font-size: 21px;
        font-weight: 600;
        letter-spacing: 0.5px;
        margin-top: 26px;
      }

      .sub {
        font-size: 10.5px;
        color: var(--color-soft);
        line-height: 1.7;
        margin-top: 6px;
      }

      .actions {
        display: flex;
        flex-direction: column;
        gap: 10px;
        width: 100%;
        max-width: 320px;
        margin-top: 28px;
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
        text-transform: uppercase;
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

      .footnote {
        font-family: var(--font-sans);
        font-size: 8.5px;
        letter-spacing: 2px;
        text-transform: uppercase;
        color: var(--color-soft);
        margin-top: 32px;
        opacity: 0.7;
      }

      @media (min-width: 768px) {
        .page {
          max-width: 640px;
          padding: 72px 18px 64px;
        }
        .lost-cover {
          width: 140px;
          height: 196px;
        }
        .lost-cover .num {
          font-size: 36px;
        }
        .lost-cover .seal {
          width: 52px;
          height: 52px;
          font-size: 21px;
        }
        h1 {
          font-size: 24px;
        }
        .sub {
          font-size: 11.5px;
        }
        .btn {
          font-size: 13px;
          padding: 13px 16px;
        }
        .actions {
          flex-direction: row;
          justify-content: center;
          max-width: 420px;
        }
      }
    `,
  ],
  template: `
    <div class="page">
      <div class="lost-cover" aria-hidden="true">
        <span class="num">404</span>
        <span class="seal">✕</span>
      </div>

      <h1>Cette page a été empruntée</h1>
      <p class="sub">
        Elle n'est pas dans ta pile, ni dans ta bibliothèque.<br />
        Quelqu'un l'a peut-être prêtée sans laisser de note.
      </p>

      <div class="actions">
        <a class="btn" routerLink="/">Retourner à ma pile</a>
      </div>

      <div class="footnote">Inku Kami · erreur 404</div>
    </div>
  `,
})
export class NotFoundComponent {}
