import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './navbar/navbar.component';

@Component({
  imports: [RouterOutlet, NavbarComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  template: `
    <app-navbar />
    <h1>Hello, {{ title() }}</h1>
    <router-outlet />
  `,
})
export class App {
  protected readonly title = signal('inku-kami-front');
}
