import { Injectable, NgZone, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { toSpeechLocale } from '../shared/language-utils';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export interface SpeechTranscriptUpdate {
  transcript: string;
  isFinal: boolean;
}

@Injectable({ providedIn: 'root' })
export class SpeechRecognitionService {
  private readonly ngZone = inject(NgZone);
  private activeRecognition: SpeechRecognitionLike | null = null;

  readonly isListening = signal(false);
  readonly isSupported = this.detectSupport();

  private detectSupport(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    const win = window as unknown as Record<string, unknown>;
    return Boolean(win['SpeechRecognition'] || win['webkitSpeechRecognition']);
  }

  private getConstructor(): SpeechRecognitionConstructor | null {
    if (typeof window === 'undefined') {
      return null;
    }
    const win = window as unknown as Record<string, unknown>;
    return (
      (win['SpeechRecognition'] as SpeechRecognitionConstructor | undefined) ||
      (win['webkitSpeechRecognition'] as SpeechRecognitionConstructor | undefined) ||
      null
    );
  }

  startListening(languageCode: string): Observable<SpeechTranscriptUpdate> {
    return new Observable<SpeechTranscriptUpdate>((observer) => {
      const RecognitionCtor = this.getConstructor();
      if (!RecognitionCtor) {
        observer.error(
          new Error(
            'Speech recognition is not supported in this browser. Please use Google Chrome or Microsoft Edge for voice input.'
          )
        );
        return;
      }

      this.stopListening();

      const recognition = new RecognitionCtor();
      recognition.lang = toSpeechLocale(languageCode === 'auto' ? navigator.language || 'en-US' : languageCode);
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      this.activeRecognition = recognition;
      this.ngZone.run(() => this.isListening.set(true));

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let combined = '';
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          if (result[0]?.transcript) {
            combined += result[0].transcript;
          }
          if (result.isFinal) {
            hasFinal = true;
          }
        }
        this.ngZone.run(() => {
          observer.next({ transcript: combined.trim(), isFinal: hasFinal });
        });
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        this.ngZone.run(() => {
          this.isListening.set(false);
          this.activeRecognition = null;
          observer.error(new Error(this.mapSpeechError(event.error)));
        });
      };

      recognition.onend = () => {
        this.ngZone.run(() => {
          this.isListening.set(false);
          this.activeRecognition = null;
          observer.complete();
        });
      };

      try {
        recognition.start();
      } catch (err) {
        this.isListening.set(false);
        this.activeRecognition = null;
        observer.error(
          err instanceof Error
            ? err
            : new Error('Unable to start microphone speech recognition.')
        );
      }

      return () => {
        if (this.activeRecognition === recognition) {
          try {
            recognition.abort();
          } catch {
            // Ignore cleanup abort errors
          }
          this.activeRecognition = null;
          this.isListening.set(false);
        }
      };
    });
  }

  stopListening(): void {
    if (this.activeRecognition) {
      try {
        this.activeRecognition.stop();
      } catch {
        // Ignore stop errors
      }
      this.activeRecognition = null;
    }
    this.isListening.set(false);
  }

  private mapSpeechError(code: string): string {
    switch (code) {
      case 'not-allowed':
      case 'service-not-allowed':
        return 'Microphone permission was denied. Allow microphone access in browser settings to use voice input.';
      case 'no-speech':
        return 'No speech was detected. Please speak clearly into your microphone and try again.';
      case 'audio-capture':
        return 'No microphone device was found or audio capture failed.';
      case 'network':
        return 'Network error occurred during browser speech recognition.';
      case 'language-not-supported':
        return 'Voice dictation for the selected language is not supported by your browser speech recognizer.';
      default:
        return `Speech recognition stopped (${code || 'unknown error'}).`;
    }
  }
}
