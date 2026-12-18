export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl' | string;
}

export interface LanguagesResponse {
  languages: LanguageOption[];
  source: string;
  count: number;
}
