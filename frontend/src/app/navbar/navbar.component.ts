import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  styles: [
    `
      :host {
        display: block;
      }

      nav {
        position: fixed;
        z-index: 100;
        display: flex;
        gap: 1rem;
        padding: 0.5rem 1rem;
        background-color: var(--color--white);
        border-color: var(--color--black);
      }

      a {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.5rem 0.75rem;
        color: var(--color--black);
        text-decoration: none;
        font-weight: 600;
        border-radius: 0.5rem;
        transition: color 0.15s ease, background-color 0.15s ease;
      }

      a:hover {
        color: var(--color--secondary);
      }

      a.active {
        color: var(--color--primary);
      }

      svg {
        width: 1.5rem;
        height: 1.5rem;
        flex-shrink: 0;
        fill: currentColor;
      }

      /* Desktop: top bar, icon and text side by side, pushed to the right */
      nav {
        top: 0;
        left: 0;
        right: 0;
        flex-direction: row;
        justify-content: flex-end;
        align-items: center;
        border-bottom: 2px solid var(--color--black);
      }

      /* Mobile: bottom bar, icon above text */
      @media (max-width: 767px) {
        nav {
          top: auto;
          bottom: 0;
          border-bottom: none;
          border-top: 2px solid var(--color--black);
          justify-content: space-around;
        }

        a {
          flex-direction: column;
          gap: 0.25rem;
          font-size: 0.75rem;
        }
      }
    `,
  ],
  template: `
    <nav aria-label="Navigation principale" data-testid="main-menu">
      <a
        routerLink="/"
        routerLinkActive="active"
        [routerLinkActiveOptions]="{ exact: true }"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            d="M12 3 2 12h3v9h6v-6h2v6h6v-9h3z"
          />
        </svg>
        <span>Accueil</span>
      </a>
      <a
        routerLink="/user/read-stack"
        routerLinkActive="active"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            d="M4 3h5v18H4zM11 3h5v18h-5zM18 4l3 16-2 .5-3-16z"
          />
        </svg>
        <span>Ma pile</span>
      </a>
      <a routerLink="/about" routerLinkActive="active">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z"
          />
        </svg>
        <span>À Propos</span>
      </a>
      <a routerLink="/login" routerLinkActive="active">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            d="M12 2a5 5 0 0 1 5 5v2h2a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1h2V7a5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3v2h6V7a3 3 0 0 0-3-3z"
          />
        </svg>
        <span>Login</span>
      </a>
    </nav>
  `,
})
export class NavbarComponent {}
