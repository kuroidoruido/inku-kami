import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { ThemeService } from '../theme.service';

interface HealthResponse {
  status: string;
  version: string;
}

const FRONTEND_VERSION = '0.0.0';

@Component({
  selector: 'app-about',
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
        max-width: max(60vw, 50vh);
        height: auto;
      }

      .content {
        margin-top: 2rem;
        text-align: center;
      }
    `,
  ],
  template: `
    <img [src]="logoSrc()" alt="logo" />
    <div class="content">
      <p>Made with ❤️ by <a href="https://anthonypena.fr" target="_blank" rel="noopener">Anthony PENA</a> — Frontend: {{ frontendVersion }} — Backend: {{ backendVersion() }}</p>
    </div>
  `,
})
export class AboutComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly theme = toSignal(inject(ThemeService).getCurrentTheme());

  readonly frontendVersion = FRONTEND_VERSION;
  readonly backendVersion = signal('0.1.0');
  readonly logoSrc = computed(() =>
    this.theme() === 'dark' ? 'logo_white.svg' : 'logo_black.svg',
  );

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
