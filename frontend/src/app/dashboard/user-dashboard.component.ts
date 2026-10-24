import { Component, effect, inject } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { AuthService } from "../auth.service";

@Component({
  selector: "app-user-dashboard",
  imports: [RouterLink],
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1rem;
        padding: 2rem 1rem;
      }
    `,
  ],
  template: `
    <h1>Welcome {{ auth.username() }}!</h1>
    <a routerLink="/login">Back to login</a>
  `,
})
export class UserDashboardComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    // Redirige vers la connexion si personne n'est connecte.
    effect(() => {
      if (this.auth.username() === null) {
        void this.router.navigate(["/login"]);
      }
    });
  }
}
