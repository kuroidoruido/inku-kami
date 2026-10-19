import { Component } from '@angular/core';

@Component({
  selector: 'app-theme',
  standalone: true,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2rem;
        padding: 2rem;
        min-height: 100vh;
      }

      .palette {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
        padding: 2rem;
        border: 2px solid;
        width: 90%;
        max-width: 800px;
      }

      .swatch {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.5rem;
        min-width: 120px;
      }

      .color-box {
        width: 80px;
        height: 80px;
        border: 1px solid;
        border-radius: 4px;
      }

      .light-palette {
        background-color: #ffffff;
        border-color: #000000;
        color: #000000;
      }

      .dark-palette {
        background-color: #0a0a0a;
        border-color: #ffffff;
        color: #ffffff;
      }

      .color--primary .color-box {
        background-color: var(--color--primary);
      }

      .color--secondary .color-box {
        background-color: var(--color--secondary);
      }

      .color--accent .color-box {
        background-color: var(--color--accent);
      }

      .color--white .color-box {
        background-color: var(--color--white);
      }

      .color--black .color-box {
        background-color: var(--color--black);
      }
    `,
  ],
  template: `
    <h1>Palette de couleurs</h1>

    <div class="palette light-palette">
      <h2>Thème Light</h2>
      <div class="swatch color--primary">
        <div class="color-box"></div>
        <span>--color--primary</span>
      </div>
      <div class="swatch color--secondary">
        <div class="color-box"></div>
        <span>--color--secondary</span>
      </div>
      <div class="swatch color--accent">
        <div class="color-box"></div>
        <span>--color--accent</span>
      </div>
      <div class="swatch color--white">
        <div class="color-box"></div>
        <span>--color--white</span>
      </div>
      <div class="swatch color--black">
        <div class="color-box"></div>
        <span>--color--black</span>
      </div>
    </div>

    <div class="palette dark-palette" data-theme="dark">
      <h2>Thème Dark</h2>
      <div class="swatch color--primary">
        <div class="color-box"></div>
        <span>--color--primary</span>
      </div>
      <div class="swatch color--secondary">
        <div class="color-box"></div>
        <span>--color--secondary</span>
      </div>
      <div class="swatch color--accent">
        <div class="color-box"></div>
        <span>--color--accent</span>
      </div>
      <div class="swatch color--white">
        <div class="color-box"></div>
        <span>--color--white</span>
      </div>
      <div class="swatch color--black">
        <div class="color-box"></div>
        <span>--color--black</span>
      </div>
    </div>
  `,
})
export class ThemeComponent {}
