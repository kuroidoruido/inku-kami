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
      <a routerLink="/user/read-stack" routerLinkActive="active">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            d="M4 3h5v18H4zM11 3h5v18h-5zM18 4l3 16-2 .5-3-16z"
          />
        </svg>
        <span>Ma pile</span>
      </a>
      <a routerLink="/settings" routerLinkActive="active">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.5.5 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.59-.22l-2.39.96a7.3 7.3 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.5.5 0 0 0-.59.22L2.74 8.87a.5.5 0 0 0 .12.61l2.03 1.58a7.9 7.9 0 0 0 0 1.88l-2.03 1.58a.5.5 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54a7.3 7.3 0 0 0 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.5.5 0 0 0-.12-.61l-2.01-1.58zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2z"
          />
        </svg>
        <span>Réglages</span>
      </a>
    </nav>
  `,
})
export class NavbarComponent {}
