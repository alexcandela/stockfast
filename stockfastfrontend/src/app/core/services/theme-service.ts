import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

export type Theme = 'dark' | 'light';

const THEME_KEY = 'stockfast_theme';

/**
 * Dark by default. The saved theme is applied by the inline script of index.html
 * before the first paint; this service only reads it and changes it.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly root = inject(DOCUMENT).documentElement;

  readonly theme = signal<Theme>(this.root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

  toggle() {
    const theme = this.theme() === 'dark' ? 'light' : 'dark';
    this.root.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    this.theme.set(theme);
  }

  /** Current value of a color token, for libraries that do not read CSS variables. */
  token(name: string): string {
    return getComputedStyle(this.root).getPropertyValue(name).trim();
  }
}
