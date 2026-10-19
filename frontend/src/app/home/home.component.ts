import { Component, computed, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ThemeService } from "../theme.service";

@Component({
  selector: "app-home",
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
        max-width: min(40vw, 30vh);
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
      <ng-content />
    </div>
  `,
})
export class HomeComponent {
  private readonly theme = toSignal(inject(ThemeService).getCurrentTheme());
  readonly logoSrc = computed(() =>
    this.theme() === "dark" ? "logo_white.svg" : "logo_black.svg"
  );
}
