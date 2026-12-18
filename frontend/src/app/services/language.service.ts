import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { LanguageOption, LanguagesResponse } from '../models/language.model';
import { TranslationApiService } from './translation-api.service';

const CORE_FALLBACK_LANGUAGES: LanguageOption[] = [
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', dir: 'ltr' },
  { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '中文 (简体)', dir: 'ltr' },
  { code: 'zh-TW', name: 'Chinese (Traditional)', nativeName: '繁體中文', dir: 'ltr' },
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr' },
  { code: 'fr', name: 'French', nativeName: 'Français', dir: 'ltr' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', dir: 'ltr' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', dir: 'ltr' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', dir: 'ltr' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', dir: 'ltr' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', dir: 'ltr' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', dir: 'ltr' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', dir: 'ltr' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', dir: 'ltr' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', dir: 'ltr' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', dir: 'ltr' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', dir: 'ltr' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', dir: 'ltr' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', dir: 'ltr' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', dir: 'ltr' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', dir: 'rtl' },
];

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly api = inject(TranslationApiService);
  private languagesRequest$?: Observable<LanguagesResponse>;

  readonly languages = signal<LanguageOption[]>(CORE_FALLBACK_LANGUAGES);
  readonly catalogSource = signal<string>('loading');

  loadLanguages(): Observable<LanguagesResponse> {
    if (!this.languagesRequest$) {
      this.languagesRequest$ = this.api.getLanguages().pipe(
        tap((response) => {
          if (response.languages?.length) {
            this.languages.set(response.languages);
            this.catalogSource.set(response.source);
          }
        }),
        catchError(() => {
          const fallback: LanguagesResponse = {
            languages: CORE_FALLBACK_LANGUAGES,
            source: 'offline-fallback',
            count: CORE_FALLBACK_LANGUAGES.length,
          };
          this.languages.set(fallback.languages);
          this.catalogSource.set(fallback.source);
          return of(fallback);
        }),
        shareReplay(1)
      );
    }
    return this.languagesRequest$;
  }

  getLanguageByCode(code: string | null | undefined): LanguageOption | undefined {
    if (!code) {
      return undefined;
    }
    const lower = code.toLowerCase();
    return this.languages().find((lang) => lang.code.toLowerCase() === lower);
  }

  getLanguageName(code: string | null | undefined): string {
    if (!code || code === 'auto') {
      return 'Auto-Detect';
    }
    return this.getLanguageByCode(code)?.name ?? code;
  }

  getDirection(code: string | null | undefined): 'ltr' | 'rtl' | 'auto' {
    if (!code || code === 'auto') {
      return 'auto';
    }
    const dir = this.getLanguageByCode(code)?.dir;
    return dir === 'rtl' ? 'rtl' : 'ltr';
  }
}
