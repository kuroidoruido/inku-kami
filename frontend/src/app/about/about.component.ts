import { Component, computed, inject, OnInit, signal } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { toSignal } from "@angular/core/rxjs-interop";
import { ThemeService } from "../theme.service";

interface HealthResponse {
  status: string;
  version: string;
}

const FRONTEND_VERSION = "0.0.0";

@Component({
  selector: "app-about",
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        padding: 1rem;
      }

      img {
        max-width: min(50vw, 40vh);
        height: auto;
      }

      .content {
        margin-top: 2rem;
        text-align: center;
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
      }

      .content ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }

      .content li {
        margin: 0;
      }
    `,
  ],
  template: `
    <img [src]="logoSrc()" alt="logo" />
    <div class="content">
      <ul data-testid="author">
        <li aria-label="author-message">Made with ❤️ by <a href="https://anthonypena.fr" target="_blank" rel="noopener">Anthony PENA</a></li>
      </ul>
      <ul data-testid="versions">
        <li aria-label="frontend-version">Frontend: {{ frontendVersion }}</li>
        <li aria-label="backend-version">Backend: {{ backendVersion() }}</li>
      </ul>
    </div>
  `,
})
export class AboutComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly theme = toSignal(inject(ThemeService).getCurrentTheme());

  readonly frontendVersion = FRONTEND_VERSION;
  readonly backendVersion = signal("0.1.0");
  readonly logoSrc = computed(() =>
    this.theme() === "dark" ? "logo_white.svg" : "logo_black.svg"
  );

  ngOnInit(): void {
    this.http.get<HealthResponse>("/api/health").subscribe({
      next: (health) => {
        if (health.version) {
          this.backendVersion.set(health.version);
        }
      },
    });
  }
}
