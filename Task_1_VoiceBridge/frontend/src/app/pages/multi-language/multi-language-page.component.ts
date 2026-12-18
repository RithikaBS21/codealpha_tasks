import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subscription } from 'rxjs';
import { LanguageSelectorComponent } from '../../components/language-selector/language-selector.component';
import { ApiErrorPayload, DetectedLanguage, TranslationItem } from '../../models/translation.model';
import { HistoryService } from '../../services/history.service';
import { LanguageService } from '../../services/language.service';
import { NotificationService } from '../../services/notification.service';
import { SpeechRecognitionService } from '../../services/speech-recognition.service';
import { SpeechSynthesisService } from '../../services/speech-synthesis.service';
import { TranslationApiService } from '../../services/translation-api.service';
import { downloadTextFile } from '../../shared/language-utils';

interface TargetPreset {
  label: string;
  codes: string[];
}

@Component({
  selector: 'app-multi-language-page',
  standalone: true,
  imports: [
    FormsModule,
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    LanguageSelectorComponent,
  ],
  templateUrl: './multi-language-page.component.html',
  styleUrl: './multi-language-page.component.scss',
})
export class MultiLanguagePageComponent implements OnInit, OnDestroy {
  private readonly api = inject(TranslationApiService);
  readonly languageService = inject(LanguageService);
  readonly speechRecognition = inject(SpeechRecognitionService);
  readonly speechSynthesis = inject(SpeechSynthesisService);
  private readonly historyService = inject(HistoryService);
  private readonly notifications = inject(NotificationService);

  private speechSub?: Subscription;
  private translateSub?: Subscription;

  readonly maxCharacters = 500;
  readonly maxTargets = 10;

  readonly sourceLanguage = signal<string>('auto');
  readonly sourceText = signal<string>('');
  readonly selectedTargets = signal<string[]>(['ta', 'hi', 'fr', 'es']);
  readonly targetFilter = signal<string>('');
  readonly results = signal<TranslationItem[]>([]);
  readonly detectedLanguage = signal<DetectedLanguage | null>(null);
  readonly processingTimeMs = signal<number | null>(null);
  readonly isTranslating = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly presets: TargetPreset[] = [
    { label: 'Indian Languages', codes: ['ta', 'hi', 'te', 'ml', 'kn', 'bn', 'mr'] },
    { label: 'European Mix', codes: ['fr', 'de', 'es', 'it', 'pt'] },
    { label: 'East Asian', codes: ['ja', 'ko', 'zh-CN'] },
  ];

  readonly filteredLanguagePicker = computed(() => {
    const q = this.targetFilter().trim().toLowerCase();
    const list = this.languageService.languages();
    if (!q) {
      return list.slice(0, 24);
    }
    return list
      .filter(
        (lang) =>
          lang.name.toLowerCase().includes(q) ||
          lang.nativeName.toLowerCase().includes(q) ||
          lang.code.toLowerCase().includes(q)
      )
      .slice(0, 30);
  });

  ngOnInit(): void {
    this.languageService.loadLanguages().subscribe();
  }

  ngOnDestroy(): void {
    this.speechSub?.unsubscribe();
    this.translateSub?.unsubscribe();
    this.speechRecognition.stopListening();
    this.speechSynthesis.stop();
  }

  isTargetSelected(code: string): boolean {
    return this.selectedTargets().includes(code);
  }

  toggleTargetLanguage(code: string): void {
    const current = this.selectedTargets();
    if (current.includes(code)) {
      this.selectedTargets.set(current.filter((item) => item !== code));
      return;
    }
    if (current.length >= this.maxTargets) {
      this.notifications.info(`You can select up to ${this.maxTargets} target languages at once.`);
      return;
    }
    this.selectedTargets.set([...current, code]);
  }

  applyPreset(preset: TargetPreset): void {
    const valid = preset.codes
      .filter((code) => this.languageService.getLanguageByCode(code) !== undefined)
      .slice(0, this.maxTargets);
    this.selectedTargets.set(valid);
  }

  clearTargets(): void {
    this.selectedTargets.set([]);
  }

  translateAll(): void {
    if (this.isTranslating()) {
      return;
    }

    const text = this.sourceText().trim();
    if (!text) {
      this.errorMessage.set('Please enter text to translate into multiple languages.');
      return;
    }

    const targets = this.selectedTargets().filter((code) => code !== this.sourceLanguage());
    if (targets.length === 0) {
      this.errorMessage.set('Select at least one target language different from the source language.');
      return;
    }

    this.errorMessage.set(null);
    this.isTranslating.set(true);

    this.translateSub?.unsubscribe();
    this.translateSub = this.api
      .translate({
        text,
        sourceLanguage: this.sourceLanguage(),
        targetLanguages: targets,
      })
      .subscribe({
        next: (response) => {
          this.isTranslating.set(false);
          this.results.set(response.translations);
          this.detectedLanguage.set(response.detectedSourceLanguage);
          this.processingTimeMs.set(response.processingTimeMs);

          const effectiveSource =
            this.sourceLanguage() === 'auto'
              ? response.detectedSourceLanguage?.language ?? 'auto'
              : this.sourceLanguage();

          for (const item of response.translations) {
            this.historyService.addEntry({
              originalText: text,
              translatedText: item.translatedText,
              sourceLanguage: effectiveSource,
              sourceLanguageName: this.languageService.getLanguageName(effectiveSource),
              targetLanguage: item.targetLanguage,
              targetLanguageName: this.languageService.getLanguageName(item.targetLanguage),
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

  toggleMicrophone(): void {
    if (!this.speechRecognition.isSupported) {
      this.notifications.error('Speech recognition is not supported in this browser.');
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
      error: (err: Error) => this.notifications.error(err.message),
    });
  }

  speakCard(item: TranslationItem): void {
    const id = `multi-${item.targetLanguage}`;
    if (this.speechSynthesis.activeSpeakingId() === id) {
      this.speechSynthesis.stop();
      return;
    }
    const result = this.speechSynthesis.speak(
      item.translatedText,
      item.targetLanguage,
      id,
      undefined,
      (msg) => this.notifications.error(msg)
    );
    if (!result.started && result.errorMessage) {
      this.notifications.error(result.errorMessage);
    }
  }

  async copyCard(item: TranslationItem): Promise<void> {
    try {
      await navigator.clipboard.writeText(item.translatedText);
      this.notifications.success(
        `${this.languageService.getLanguageName(item.targetLanguage)} translation copied.`
      );
    } catch {
      this.notifications.error('Unable to copy text automatically.');
    }
  }

  downloadCard(item: TranslationItem): void {
    const langName = this.languageService.getLanguageName(item.targetLanguage);
    const content = [
      `VoiceBridge — ${langName} Translation`,
      `Exported At: ${new Date().toLocaleString()}`,
      '',
      '--- Original Text ---',
      this.sourceText().trim(),
      '',
      `--- ${langName} (${item.targetLanguage}) ---`,
      item.translatedText,
      '',
    ].join('\n');
    downloadTextFile(`voicebridge-${item.targetLanguage}.txt`, content);
    this.notifications.success(`Downloaded ${langName} translation.`);
  }
}
