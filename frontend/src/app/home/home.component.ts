import { Component } from "@angular/core";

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
    <img src="logo.svg" alt="logo" />
    <div class="content">
      <ng-content />
    </div>
  `,
})
export class HomeComponent {}
