export interface TranslationHistoryEntry {
  id: string;
  originalText: string;
  translatedText: string;
  sourceLanguage: string;
  sourceLanguageName: string;
  targetLanguage: string;
  targetLanguageName: string;
  detectedSourceLanguage?: string | null;
  processingTimeMs?: number;
  createdAt: string;
}
