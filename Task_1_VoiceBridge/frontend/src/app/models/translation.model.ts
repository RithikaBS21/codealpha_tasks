export interface TranslateRequest {
  text: string;
  sourceLanguage?: string | null;
  targetLanguages: string[];
}

export interface DetectedLanguage {
  language: string;
  score: number;
}

export interface TranslationItem {
  targetLanguage: string;
  translatedText: string;
}

export interface TranslateResponse {
  originalText: string;
  detectedSourceLanguage: DetectedLanguage | null;
  sourceLanguage: string;
  translations: TranslationItem[];
  processingTimeMs: number;
}

export interface DetectRequest {
  text: string;
}

export interface DetectAlternative {
  language: string;
  score: number;
  translationSupported: boolean;
  transliterationSupported: boolean;
}

export interface DetectResponse {
  language: string;
  score: number;
  translationSupported: boolean;
  transliterationSupported: boolean;
  alternatives: DetectAlternative[];
  processingTimeMs: number;
}

export interface HealthStatus {
  status: string;
  service: string;
  version: string;
  provider: string;
  endpoint: string;
  timestamp: string;
}

export interface ApiErrorPayload {
  timestamp?: string;
  status: number;
  error?: string;
  code: string;
  message: string;
  path?: string;
  details?: string[];
}
