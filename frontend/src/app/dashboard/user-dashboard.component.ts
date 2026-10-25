import { Component, effect, inject } from "@angular/core";
import { Router } from "@angular/router";
import { AuthService } from "../auth.service";

@Component({
  selector: "app-user-dashboard",
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1rem;
        padding: 2rem 1rem;
      }

      .hello {
        text-align: center;
        font-size: 12px;
        color: var(--color-soft);
        margin-top: 4px;
      }

      .hello b {
        color: var(--color-ink);
        font-weight: 600;
      }
    `,
  ],
  template: `
    <div class="hello">Bonsoir {{ auth.username() }}, <b>0 livre dans ta pile</b></div>
  `,
})
export class UserDashboardComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    effect(() => {
      if (this.auth.username() === null) {
        void this.router.navigate(["/login"]);
      }
    });
  }
}
