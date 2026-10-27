import { Component, inject, OnInit, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';

interface HealthResponse {
  status: string;
  version: string;
}

const FRONTEND_VERSION = '0.0.0';

@Component({
  selector: 'app-settings-about',
  styles: [
    `
      :host {
        display: block;
      }

      .about-hero {
        text-align: center;
        padding: 22px 16px 4px;
      }

      .hanko {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        width: 52px;
        height: 52px;
        border-radius: 10px;
        background: var(--color-vermillion);
        color: var(--color-on);
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 1px;
        line-height: 1.25;
        transform: rotate(-3deg);
        box-shadow: 2px 3px 0 var(--color-shad);
        text-align: center;
        margin-bottom: 12px;
      }

      .about-hero h1 {
        font-size: 17px;
        font-weight: 600;
        letter-spacing: 0.5px;
      }

      .about-hero p {
        font-size: 10.5px;
        color: var(--color-soft);
        line-height: 1.7;
        margin-top: 6px;
      }

      .about-hero em {
        color: var(--color-ink);
        font-style: italic;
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

      /* ligne outil : icone, nom, valeur a droite */
      .tool-row {
        display: flex;
        align-items: center;
        gap: 8px;
        font-family: var(--font-sans);
        font-size: 10.5px;
        padding: 6px 0;
        border-bottom: 1px solid var(--color-hair);
      }

      .tool-row:last-child {
        border-bottom: none;
      }

      .tool-row .ti {
        width: 22px;
        height: 22px;
        border-radius: 6px;
        flex-shrink: 0;
        border: 1px solid var(--color-line);
        color: var(--color-soft);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
      }

      .tool-row small {
        margin-left: auto;
        color: var(--color-soft);
        font-size: 9px;
      }

      /* carte auteur - legerement inclinee, comme tamponnee */
      .author-card {
        margin: 16px 16px 0;
        background: var(--color-card);
        border: 1px solid var(--color-line);
        border-radius: var(--radius-card);
        padding: 13px 14px;
        text-align: center;
        transform: rotate(-0.6deg);
        box-shadow: 1px 2px 0 var(--color-shad);
      }

      .author-card b {
        font-size: 13px;
      }

      .author-card p {
        font-family: var(--font-sans);
        font-size: 9.5px;
        color: var(--color-soft);
        margin-top: 4px;
        line-height: 1.5;
      }

      .author-card a {
        display: inline-block;
        margin-top: 8px;
        font-family: var(--font-sans);
        font-size: 10px;
        color: var(--color-vermillion);
        font-weight: 600;
        text-decoration: none;
      }

      .about-foot {
        text-align: center;
        font-family: var(--font-sans);
        font-size: 9px;
        letter-spacing: 1px;
        color: var(--color-soft);
        margin-top: 16px;
      }

      @media (min-width: 768px) {
        .about-hero {
          padding-top: 18px;
        }

        .about-hero .hanko {
          width: 60px;
          height: 60px;
          font-size: 14px;
        }

        .about-hero h1 {
          font-size: 24px;
        }

        .about-hero p {
          font-size: 11.5px;
        }

        .set-sec {
          margin: 18px 0 0;
        }

        .set-sec h5 {
          font-size: 10px;
        }

        .tool-row {
          font-size: 11.5px;
          padding: 8px 0;
        }

        .author-card {
          margin-top: 20px;
        }

        .about-foot {
          font-size: 10px;
          margin-top: 28px;
        }
      }
    `,
  ],
  template: `
    <div class="about-hero">
      <div class="hanko" aria-hidden="true">Inku<br />Kami</div>
      <h1>Inku Kami</h1>
      <p>
        <em>Inku</em> pour l'encre, <em>Kami</em> pour le papier — une
        bibliothèque de poche pour les livres que l'on garde.
      </p>
    </div>

    <div class="set-sec">
      <h5>Versions</h5>
      <div class="tool-row">
        <span class="ti">▤</span>Front <small>v{{ frontendVersion }}</small>
      </div>
      <div class="tool-row">
        <span class="ti">⚙</span>Back <small>v{{ backendVersion() }}</small>
      </div>
    </div>

    <div class="author-card">
      <b>Anthony PENA</b>
      <p>Auteur et développeur d'Inku Kami.<br />Papier, encre et lignes de code.</p>
      <a
        href="https://anthonypena.fr"
        target="_blank"
        rel="noopener"
      >anthonypena.fr ↗</a>
    </div>

    <div class="set-sec">
      <h5>Stack</h5>
      <div class="tool-row">
        <span class="ti">▲</span>Angular<small>front</small>
      </div>
      <div class="tool-row">
        <span class="ti">⚙</span>Rust<small>back · sans base de données</small>
      </div>
      <div class="tool-row">
        <span class="ti">⌂</span>Auto-hébergé<small>sur votre serveur</small>
      </div>
    </div>

    <div class="about-foot">fait main · 2026</div>
  `,
})
export class SettingsAboutComponent implements OnInit {
  private readonly http = inject(HttpClient);

  readonly frontendVersion = FRONTEND_VERSION;
  readonly backendVersion = signal('0.1.0');

  ngOnInit(): void {
    this.http.get<HealthResponse>('/api/health').subscribe({
      next: (health) => {
        if (health.version) {
          this.backendVersion.set(health.version);
        }
      },
    });
  }
}
