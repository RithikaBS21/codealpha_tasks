import { beforeEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HistoryService } from './history.service';

describe('HistoryService', () => {
  let service: HistoryService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(HistoryService);
  });

  it('saves and searches translation entries when privacy mode is disabled', () => {
    const saved = service.addEntry({
      originalText: 'Good morning',
      translatedText: 'காலை வணக்கம்',
      sourceLanguage: 'en',
      sourceLanguageName: 'English',
      targetLanguage: 'ta',
      targetLanguageName: 'Tamil',
      processingTimeMs: 40,
    });

    expect(saved).toBe(true);
    expect(service.entries().length).toBe(1);
    expect(service.searchEntries('Tamil').length).toBe(1);
    expect(service.searchEntries('Spanish').length).toBe(0);
  });

  it('prevents storing entries when privacy mode is enabled', () => {
    service.setPrivacyMode(true);
    const saved = service.addEntry({
      originalText: 'Secret text',
      translatedText: 'ரகசிய உரை',
      sourceLanguage: 'en',
      sourceLanguageName: 'English',
      targetLanguage: 'ta',
      targetLanguageName: 'Tamil',
    });

    expect(saved).toBe(false);
    expect(service.entries().length).toBe(0);
  });

  it('deletes individual entries and clears all history', () => {
    service.addEntry({
      originalText: 'Hello',
      translatedText: 'नमस्ते',
      sourceLanguage: 'en',
      sourceLanguageName: 'English',
      targetLanguage: 'hi',
      targetLanguageName: 'Hindi',
    });
    const id = service.entries()[0].id;
    service.deleteEntry(id);
    expect(service.entries().length).toBe(0);

    service.addEntry({
      originalText: 'Thanks',
      translatedText: 'நன்றி',
      sourceLanguage: 'en',
      sourceLanguageName: 'English',
      targetLanguage: 'ta',
      targetLanguageName: 'Tamil',
    });
    service.clearAll();
    expect(service.entries().length).toBe(0);
  });
});
