const LANG_TO_BCP47: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  hi: 'hi-IN',
  te: 'te-IN',
  ml: 'ml-IN',
  kn: 'kn-IN',
  bn: 'bn-IN',
  mr: 'mr-IN',
  gu: 'gu-IN',
  pa: 'pa-IN',
  ur: 'ur-PK',
  fr: 'fr-FR',
  de: 'de-DE',
  es: 'es-ES',
  it: 'it-IT',
  pt: 'pt-BR',
  ar: 'ar-SA',
  ja: 'ja-JP',
  ko: 'ko-KR',
  ru: 'ru-RU',
  'zh-CN': 'zh-CN',
  'zh-TW': 'zh-TW',
  'zh-Hans': 'zh-CN',
  'zh-Hant': 'zh-TW',
  zh: 'zh-CN',
};

/**
 * Converts a language code to a BCP-47 speech locale tag.
 */
export function toSpeechLocale(langCode: string | null | undefined): string {
  if (!langCode || langCode === 'auto') {
    return 'en-US';
  }
  const exact = LANG_TO_BCP47[langCode];
  if (exact) {
    return exact;
  }
  const lower = langCode.toLowerCase();
  const matchedKey = Object.keys(LANG_TO_BCP47).find((key) => key.toLowerCase() === lower);
  return matchedKey ? LANG_TO_BCP47[matchedKey] : langCode;
}

/**
 * Downloads text content as a UTF-8 TXT file (with BOM so Unicode scripts render cleanly in Windows editors).
 */
export function downloadTextFile(filename: string, content: string): void {
  const utf8Bom = '\uFEFF';
  const blob = new Blob([utf8Bom, content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Formats an ISO timestamp into a readable local date-time string.
 */
export function formatHistoryTimestamp(isoString: string): string {
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return isoString;
  }
}
