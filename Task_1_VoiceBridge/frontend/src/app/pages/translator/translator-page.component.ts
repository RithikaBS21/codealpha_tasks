import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subscription } from 'rxjs';
import { LanguageSelectorComponent } from '../../components/language-selector/language-selector.component';
import { ApiErrorPayload, DetectedLanguage } from '../../models/translation.model';
import { HistoryService } from '../../services/history.service';
import { LanguageService } from '../../services/language.service';
import { NotificationService } from '../../services/notification.service';
import { SpeechRecognitionService } from '../../services/speech-recognition.service';
import { SpeechSynthesisService } from '../../services/speech-synthesis.service';
import { TranslationApiService } from '../../services/translation-api.service';
import { downloadTextFile } from '../../shared/language-utils';

@Component({
  selector: 'app-translator-page',
  standalone: true,
  imports: [
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatSlideToggleModule,
    MatTooltipModule,
    LanguageSelectorComponent,
  ],
  templateUrl: './translator-page.component.html',
  styleUrl: './translator-page.component.scss',
  host: {
    '(window:keydown)': 'handleKeyboardShortcut($event)',
  },
})
export class TranslatorPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(TranslationApiService);
  readonly languageService = inject(LanguageService);
  readonly speechRecognition = inject(SpeechRecognitionService);
  readonly speechSynthesis = inject(SpeechSynthesisService);
  readonly historyService = inject(HistoryService);
  private readonly notifications = inject(NotificationService);

  private speechSub?: Subscription;
  private translateSub?: Subscription;

  readonly maxCharacters = 500;
  readonly sourceLanguage = signal<string>('auto');
  readonly targetLanguage = signal<string>('ta');
  readonly sourceText = signal<string>('');
  readonly translatedText = signal<string>('');
  readonly detectedLanguage = signal<DetectedLanguage | null>(null);
  readonly processingTimeMs = signal<number | null>(null);
  readonly isTranslating = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly characterCount = computed(() => this.sourceText().length);
  readonly effectiveSourceCode = computed(() => {
    const selected = this.sourceLanguage();
    if (selected === 'auto') {
      return this.detectedLanguage()?.language ?? 'auto';
    }
    return selected;
  });

  readonly detectedLanguageLabel = computed(() => {
    const detected = this.detectedLanguage();
    if (!detected) {
      return null;
    }
    const name = this.languageService.getLanguageName(detected.language);
    const pct = Math.round(detected.score * 100);
    return `${name} (${pct}%)`;
  });

  readonly sourceDir = computed(() => this.languageService.getDirection(this.effectiveSourceCode()));
  readonly targetDir = computed(() => this.languageService.getDirection(this.targetLanguage()));

  readonly canSwapLanguages = computed(() => {
    return this.sourceLanguage() !== 'auto' || this.detectedLanguage() !== null;
  });

  readonly hasSourceVoice = computed(() => {
    const code = this.effectiveSourceCode();
    if (code === 'auto') {
      return false;
    }
    return this.speechSynthesis.hasVoiceForLanguage(code);
  });

  readonly hasTargetVoice = computed(() => {
    return this.speechSynthesis.hasVoiceForLanguage(this.targetLanguage());
  });

  readonly sourceVoiceTooltip = computed(() => {
    const code = this.effectiveSourceCode();
    if (!this.speechSynthesis.isSupported) {
      return 'Text-to-speech is unavailable in this browser';
    }
    if (code === 'auto') {
      return 'Select or detect a source language to listen';
    }
    if (!this.hasSourceVoice()) {
      return `No ${this.languageService.getLanguageName(code)} voice installed on this device`;
    }
    return this.speechSynthesis.activeSpeakingId() === 'source'
      ? 'Stop speaking original text'
      : 'Listen to original text';
  });

  readonly targetVoiceTooltip = computed(() => {
    const code = this.targetLanguage();
    if (!this.speechSynthesis.isSupported) {
      return 'Text-to-speech is unavailable in this browser';
    }
    if (!this.hasTargetVoice()) {
      return `No ${this.languageService.getLanguageName(code)} voice installed on this device`;
    }
    return this.speechSynthesis.activeSpeakingId() === 'target'
      ? 'Stop speaking translated text'
      : 'Listen to translated text';
  });

  ngOnInit(): void {
    this.languageService.loadLanguages().subscribe();

    const reused = this.historyService.consumeReuse();
    if (reused) {
      this.sourceText.set(reused.originalText);
      this.sourceLanguage.set(reused.sourceLanguage || 'auto');
      this.targetLanguage.set(reused.targetLanguage || 'ta');
      this.notifications.info('Loaded translation from history.');
    }
  }

  ngOnDestroy(): void {
    this.speechSub?.unsubscribe();
    this.translateSub?.unsubscribe();
    this.speechRecognition.stopListening();
    this.speechSynthesis.stop();
  }

  onSourceLanguageChange(code: string): void {
    this.sourceLanguage.set(code);
    this.detectedLanguage.set(null);
    this.errorMessage.set(null);
  }

  onTargetLanguageChange(code: string): void {
    this.targetLanguage.set(code);
    this.errorMessage.set(null);
  }

  swapLanguages(): void {
    const currentSource = this.sourceLanguage();
    const currentTarget = this.targetLanguage();
    const resolvedSource =
      currentSource === 'auto' ? this.detectedLanguage()?.language ?? null : currentSource;

    if (!resolvedSource) {
      this.notifications.info('Select a source language or translate first before swapping.');
      return;
    }

    this.sourceLanguage.set(currentTarget);
    this.targetLanguage.set(resolvedSource);
    this.detectedLanguage.set(null);

    if (this.translatedText().trim()) {
      const previousInput = this.sourceText();
      this.sourceText.set(this.translatedText());
      this.translatedText.set(previousInput);
    }
  }

  translate(): void {
    if (this.isTranslating()) {
      return;
    }

    const text = this.sourceText().trim();
    if (!text) {
      this.errorMessage.set('Please enter or dictate text to translate.');
      return;
    }

    if (text.length > this.maxCharacters) {
      this.errorMessage.set(`Input text cannot exceed ${this.maxCharacters} characters.`);
      return;
    }

    if (this.sourceLanguage() !== 'auto' && this.sourceLanguage() === this.targetLanguage()) {
      this.errorMessage.set('Source and target languages must be different.');
      return;
    }

    this.errorMessage.set(null);
    this.isTranslating.set(true);

    this.translateSub?.unsubscribe();
    this.translateSub = this.api
      .translate({
        text,
        sourceLanguage: this.sourceLanguage(),
        targetLanguages: [this.targetLanguage()],
      })
      .subscribe({
        next: (response) => {
          this.isTranslating.set(false);
          const first = response.translations[0];
          this.translatedText.set(first?.translatedText ?? '');
          this.detectedLanguage.set(response.detectedSourceLanguage);
          this.processingTimeMs.set(response.processingTimeMs);

          const effectiveSource =
            this.sourceLanguage() === 'auto'
              ? response.detectedSourceLanguage?.language ?? 'auto'
              : this.sourceLanguage();

          if (first?.translatedText) {
            this.historyService.addEntry({
              originalText: text,
              translatedText: first.translatedText,
              sourceLanguage: effectiveSource,
              sourceLanguageName: this.languageService.getLanguageName(effectiveSource),
              targetLanguage: first.targetLanguage,
              targetLanguageName: this.languageService.getLanguageName(first.targetLanguage),
              detectedSourceLanguage: response.detectedSourceLanguage?.language ?? null,
              processingTimeMs: response.processingTimeMs,
            });
          }
        },
        error: (err: ApiErrorPayload) => {
          this.isTranslating.set(false);
          this.errorMessage.set(err.message);
          this.notifications.error(err.message);
        },
      });
  }

  clearAll(): void {
    this.speechRecognition.stopListening();
    this.speechSynthesis.stop();
    this.sourceText.set('');
    this.translatedText.set('');
    this.detectedLanguage.set(null);
    this.processingTimeMs.set(null);
    this.errorMessage.set(null);
  }

  toggleMicrophone(): void {
    if (!this.speechRecognition.isSupported) {
      this.notifications.error(
        'Speech recognition is not supported in this browser. Try Google Chrome or Microsoft Edge.'
      );
      return;
    }

    if (this.speechRecognition.isListening()) {
      this.speechRecognition.stopListening();
      return;
    }

    const baseText = this.sourceText().trim();
    this.speechSub?.unsubscribe();
    this.speechSub = this.speechRecognition.startListening(this.sourceLanguage()).subscribe({
      next: (update) => {
        const combined = baseText ? `${baseText} ${update.transcript}` : update.transcript;
        this.sourceText.set(combined.slice(0, this.maxCharacters));
      },
      error: (err: Error) => {
        this.notifications.error(err.message);
      },
    });
  }

  speakSource(): void {
    if (this.speechSynthesis.activeSpeakingId() === 'source') {
      this.speechSynthesis.stop();
      return;
    }

    const code = this.effectiveSourceCode();
    if (code === 'auto') {
      this.notifications.info('Select a source language or translate text first to listen.');
      return;
    }

    const result = this.speechSynthesis.speak(
      this.sourceText(),
      code,
      'source',
      undefined,
      (msg) => this.notifications.error(msg)
    );
    if (!result.started && result.errorMessage) {
      this.notifications.error(result.errorMessage);
    }
  }

  speakTarget(): void {
    if (this.speechSynthesis.activeSpeakingId() === 'target') {
      this.speechSynthesis.stop();
      return;
    }

    const result = this.speechSynthesis.speak(
      this.translatedText(),
      this.targetLanguage(),
      'target',
      undefined,
      (msg) => this.notifications.error(msg)
    );
    if (!result.started && result.errorMessage) {
      this.notifications.error(result.errorMessage);
    }
  }

  async copyTranslatedText(): Promise<void> {
    const text = this.translatedText();
    if (!text) {
      return;
    }

    try {
      await navigator.clipboard.writeText(text);
      this.notifications.success('Translated text copied to clipboard.');
    } catch {
      this.notifications.error('Unable to copy automatically. Please copy the text manually.');
    }
  }

  downloadTranslation(): void {
    const translated = this.translatedText();
    if (!translated) {
      return;
    }

    const sourceLabel = this.languageService.getLanguageName(this.effectiveSourceCode());
    const targetLabel = this.languageService.getLanguageName(this.targetLanguage());
    const content = [
      'VoiceBridge — Neural Machine Translation Export',
      `Source Language: ${sourceLabel}`,
      `Target Language: ${targetLabel}`,
      `Exported At: ${new Date().toLocaleString()}`,
      '',
      '--- Original Text ---',
      this.sourceText().trim(),
      '',
      '--- Translated Text ---',
      translated,
      '',
    ].join('\n');

    downloadTextFile(`voicebridge-${this.targetLanguage()}.txt`, content);
    this.notifications.success('Translation downloaded as TXT.');
  }

  onPrivacyToggle(enabled: boolean): void {
    this.historyService.setPrivacyMode(enabled);
    this.notifications.info(
      enabled
        ? 'Privacy mode enabled: local history will not be recorded.'
        : 'Privacy mode disabled: translations will be saved locally.'
    );
  }

  handleKeyboardShortcut(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      this.translate();
    } else if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 's') {
      event.preventDefault();
      if (this.canSwapLanguages()) {
        this.swapLanguages();
      }
    } else if (event.key === 'Escape') {
      this.speechRecognition.stopListening();
      this.speechSynthesis.stop();
    }
  }
}
