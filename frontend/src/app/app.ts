import { Component, inject } from "@angular/core";
import { NavigationEnd, Router, RouterOutlet } from "@angular/router";
import { filter, map } from "rxjs/operators";
import { toSignal } from "@angular/core/rxjs-interop";
import { NavbarComponent } from "./navbar/navbar.component";

@Component({
  imports: [RouterOutlet, NavbarComponent],
  selector: "app-root",
  styleUrl: "./app.css",
  template: `
    @if (showNavbar()) {
      <app-navbar />
    }
    <router-outlet />
  `,
})
export class App {
  private readonly router = inject(Router);

  readonly showNavbar = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event: NavigationEnd) => {
        const url = event.urlAfterRedirects;
        if (url.startsWith("/login") || url.startsWith("/signin")) {
          return false;
        }
        return true;
      }),
    ),
    { initialValue: !this.router.url.startsWith("/login") && !this.router.url.startsWith("/signin") },
  );
}
