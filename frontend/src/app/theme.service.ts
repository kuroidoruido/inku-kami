import { inject, Injectable } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly themeSubject = new BehaviorSubject<'light' | 'dark'>(this.getInitialTheme());

  constructor() {
    const matchMedia = this.document.defaultView?.matchMedia;
    if (matchMedia) {
      const mediaQuery = matchMedia('(prefers-color-scheme: dark)');
      mediaQuery.addEventListener('change', (event) => {
        this.themeSubject.next(event.matches ? 'dark' : 'light');
      });
    }
  }

  getCurrentTheme(): Observable<'light' | 'dark'> {
    return this.themeSubject.asObservable();
  }

  private getInitialTheme(): 'light' | 'dark' {
    const matchMedia = this.document.defaultView?.matchMedia;
    if (matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
}
