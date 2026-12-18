import { Injectable, NgZone, inject, signal } from '@angular/core';
import { toSpeechLocale } from '../shared/language-utils';

export interface SpeakResult {
  started: boolean;
  voiceName?: string;
  errorMessage?: string;
}

@Injectable({ providedIn: 'root' })
export class SpeechSynthesisService {
  private readonly ngZone = inject(NgZone);

  readonly isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  readonly voices = signal<SpeechSynthesisVoice[]>([]);
  readonly isSpeaking = signal(false);
  readonly activeSpeakingId = signal<string | null>(null);

  constructor() {
    if (this.isSupported) {
      this.refreshVoices();
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        this.ngZone.run(() => this.refreshVoices());
      });
    }
  }

  refreshVoices(): void {
    if (!this.isSupported) {
      return;
    }
    const available = window.speechSynthesis.getVoices();
    this.voices.set(available);
  }

  /**
   * Returns true only when the user's device/browser actually has a voice installed
   * matching the target language (exact BCP-47 or primary language subtag).
   */
  hasVoiceForLanguage(languageCode: string | null | undefined): boolean {
    if (!this.isSupported || !languageCode || languageCode === 'auto') {
      return false;
    }
    const available = this.voices();
    if (available.length === 0) {
      return false;
    }
    return this.findBestVoice(languageCode) !== null;
  }

  findBestVoice(languageCode: string): SpeechSynthesisVoice | null {
    const available = this.voices();
    if (!available.length) {
      return null;
    }

    const targetBcp47 = toSpeechLocale(languageCode).toLowerCase();
    const primarySubtag = targetBcp47.split('-')[0];
    const langPrimary = languageCode.toLowerCase().split('-')[0];

    // 1. Exact locale match (e.g., ta-in)
    const exactMatch = available.find((v) => v.lang.toLowerCase() === targetBcp47);
    if (exactMatch) {
      return exactMatch;
    }

    // 2. Primary subtag match (e.g., ta, en-gb for en, zh-cn)
    const prefixMatch = available.find((v) => {
      const voiceLang = v.lang.toLowerCase();
      const voicePrimary = voiceLang.split('-')[0];
      return voicePrimary === primarySubtag || voicePrimary === langPrimary;
    });
    return prefixMatch ?? null;
  }

  speak(
    text: string,
    languageCode: string,
    speakingId: string,
    onDone?: () => void,
    onError?: (message: string) => void
  ): SpeakResult {
    if (!this.isSupported) {
      return {
        started: false,
        errorMessage: 'Text-to-speech is not supported in this browser.',
      };
    }

    const trimmed = text.trim();
    if (!trimmed) {
      return {
        started: false,
        errorMessage: 'There is no text to read aloud.',
      };
    }

    this.refreshVoices();
    const matchedVoice = this.findBestVoice(languageCode);
    if (!matchedVoice) {
      return {
        started: false,
        errorMessage: `No text-to-speech voice for '${languageCode}' is installed on this device.`,
      };
    }

    this.stop();

    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.voice = matchedVoice;
    utterance.lang = matchedVoice.lang || toSpeechLocale(languageCode);
    utterance.rate = 0.98;
    utterance.pitch = 1.0;

    utterance.onstart = () => {
      this.ngZone.run(() => {
        this.isSpeaking.set(true);
        this.activeSpeakingId.set(speakingId);
      });
    };

    utterance.onend = () => {
      this.ngZone.run(() => {
        this.isSpeaking.set(false);
        this.activeSpeakingId.set(null);
        onDone?.();
      });
    };

    utterance.onerror = (event) => {
      this.ngZone.run(() => {
        this.isSpeaking.set(false);
        this.activeSpeakingId.set(null);
        if (event.error !== 'interrupted' && event.error !== 'canceled') {
          onError?.(`Speech playback failed (${event.error}).`);
        }
      });
    };

    window.speechSynthesis.speak(utterance);
    return {
      started: true,
      voiceName: matchedVoice.name,
    };
  }

  stop(): void {
    if (this.isSupported) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking.set(false);
    this.activeSpeakingId.set(null);
  }
}
