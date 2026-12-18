import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TranslationApiService } from './translation-api.service';

describe('TranslationApiService', () => {
  let service: TranslationApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TranslationApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('posts translation request and receives single or multi-target response', () => {
    let resultText = '';
    service
      .translate({
        text: 'Hello',
        sourceLanguage: 'en',
        targetLanguages: ['ta', 'hi'],
      })
      .subscribe((res) => {
        resultText = res.translations.map((t) => `${t.targetLanguage}:${t.translatedText}`).join(',');
      });

    const req = httpMock.expectOne('/api/translate');
    expect(req.request.method).toBe('POST');
    req.flush({
      originalText: 'Hello',
      detectedSourceLanguage: null,
      sourceLanguage: 'en',
      translations: [
        { targetLanguage: 'ta', translatedText: 'வணக்கம்' },
        { targetLanguage: 'hi', translatedText: 'नमस्ते' },
      ],
      processingTimeMs: 45,
    });

    expect(resultText).toBe('ta:வணக்கம்,hi:नमस्ते');
  });

  it('normalizes backend error responses', () => {
    let capturedCode = '';
    service
      .translate({
        text: 'Hello',
        sourceLanguage: 'en',
        targetLanguages: ['ta'],
      })
      .subscribe({
        error: (err) => {
          capturedCode = err.code;
        },
      });

    const req = httpMock.expectOne('/api/translate');
    req.flush(
      { status: 429, code: 'MYMEMORY_QUOTA_EXCEEDED', message: 'Daily free limit reached' },
      { status: 429, statusText: 'Too Many Requests' }
    );

    expect(capturedCode).toBe('MYMEMORY_QUOTA_EXCEEDED');
  });
});
