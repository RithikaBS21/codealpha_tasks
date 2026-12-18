import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { TranslationHistoryEntry } from '../../models/history.model';
import { HistoryService } from '../../services/history.service';
import { NotificationService } from '../../services/notification.service';
import { formatHistoryTimestamp } from '../../shared/language-utils';

@Component({
  selector: 'app-history-page',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatIconModule, MatSlideToggleModule, MatTooltipModule],
  templateUrl: './history-page.component.html',
  styleUrl: './history-page.component.scss',
})
export class HistoryPageComponent {
  readonly historyService = inject(HistoryService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  readonly searchQuery = signal('');
  readonly confirmingClearAll = signal(false);

  readonly filteredEntries = computed(() =>
    this.historyService.searchEntries(this.searchQuery())
  );

  formatTime(iso: string): string {
    return formatHistoryTimestamp(iso);
  }

  onPrivacyToggle(enabled: boolean): void {
    this.historyService.setPrivacyMode(enabled);
    this.notifications.info(
      enabled
        ? 'Privacy mode enabled: future translations will not be saved locally.'
        : 'Privacy mode disabled: translations will be saved locally.'
    );
  }

  reuseEntry(entry: TranslationHistoryEntry): void {
    this.historyService.requestReuse({
      originalText: entry.originalText,
      sourceLanguage: entry.sourceLanguage || 'auto',
      targetLanguage: entry.targetLanguage,
    });
    this.router.navigate(['/translator']);
  }

  async copyEntry(entry: TranslationHistoryEntry): Promise<void> {
    try {
      await navigator.clipboard.writeText(entry.translatedText);
      this.notifications.success('Translated text copied to clipboard.');
    } catch {
      this.notifications.error('Unable to copy text automatically.');
    }
  }

  deleteEntry(id: string): void {
    this.historyService.deleteEntry(id);
    this.notifications.info('Translation record deleted.');
  }

  requestClearAll(): void {
    this.confirmingClearAll.set(true);
  }

  cancelClearAll(): void {
    this.confirmingClearAll.set(false);
  }

  confirmClearAll(): void {
    this.historyService.clearAll();
    this.confirmingClearAll.set(false);
    this.notifications.info('All translation history cleared.');
  }
}
