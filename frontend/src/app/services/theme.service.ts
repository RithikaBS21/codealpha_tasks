import { Injectable, computed, signal } from '@angular/core';

export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'voicebridge_theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly systemDark = signal<boolean>(this.readSystemDark());
  readonly preference = signal<ThemePreference>(this.readStoredPreference());

  readonly effectiveTheme = computed<'light' | 'dark'>(() => {
    const pref = this.preference();
    if (pref === 'system') {
      return this.systemDark() ? 'dark' : 'light';
    }
    return pref;
  });

  readonly isDark = computed(() => this.effectiveTheme() === 'dark');

  constructor() {
    this.applyMetaColorScheme(this.preference());

    if (typeof window !== 'undefined') {
      if (typeof window.matchMedia === 'function') {
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        mediaQuery.addEventListener?.('change', (event) => {
          this.systemDark.set(event.matches);
        });
      }

      window.addEventListener('storage', (event) => {
        if (event.key === THEME_STORAGE_KEY) {
          const next = this.readStoredPreference();
          this.preference.set(next);
          this.applyMetaColorScheme(next);
        }
      });
    }
  }

  /**
   * Two-state comfort toggle that follows modern-web-guidance:
   * switches to the opposite of the currently rendered theme, reverting to system
   * when that opposite matches the OS preference.
   */
  toggleTheme(): void {
    const target: 'light' | 'dark' = this.isDark() ? 'light' : 'dark';
    const systemMatchesTarget = (this.systemDark() ? 'dark' : 'light') === target;

    if (systemMatchesTarget) {
      this.setPreference('system');
    } else {
      this.setPreference(target);
    }
  }

  setPreference(pref: ThemePreference): void {
    this.preference.set(pref);
    this.applyMetaColorScheme(pref);
    try {
      if (pref === 'system') {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, pref);
      }
    } catch {
      // Ignore storage access errors
    }
  }

  private readSystemDark(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  private readStoredPreference(): ThemePreference {
    if (typeof localStorage === 'undefined') {
      return 'system';
    }
    try {
      const value = localStorage.getItem(THEME_STORAGE_KEY);
      if (value === 'light' || value === 'dark') {
        return value;
      }
    } catch {
      // Ignore storage errors
    }
    return 'system';
  }

  private applyMetaColorScheme(pref: ThemePreference): void {
    if (typeof document === 'undefined') {
      return;
    }
    const meta = document.querySelector('meta[name="color-scheme"]');
    const contentValue = pref === 'system' ? 'light dark' : pref;
    if (meta) {
      meta.setAttribute('content', contentValue);
    }
  }
}
