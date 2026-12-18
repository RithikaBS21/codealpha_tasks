import { Injectable, signal } from '@angular/core';
import { TranslationHistoryEntry } from '../models/history.model';

const HISTORY_STORAGE_KEY = 'voicebridge_history_v1';
const PRIVACY_STORAGE_KEY = 'voicebridge_privacy_mode';
const MAX_HISTORY_ITEMS = 100;

export interface ReuseTranslationPayload {
  originalText: string;
  sourceLanguage: string;
  targetLanguage: string;
}

@Injectable({ providedIn: 'root' })
export class HistoryService {
  readonly entries = signal<TranslationHistoryEntry[]>(this.readEntriesFromStorage());
  readonly privacyMode = signal<boolean>(this.readPrivacyFromStorage());
  readonly pendingReuse = signal<ReuseTranslationPayload | null>(null);

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event: StorageEvent) => {
        if (event.key === HISTORY_STORAGE_KEY) {
          this.entries.set(this.readEntriesFromStorage());
        } else if (event.key === PRIVACY_STORAGE_KEY) {
          this.privacyMode.set(this.readPrivacyFromStorage());
        }
      });
    }
  }

  setPrivacyMode(enabled: boolean): void {
    this.privacyMode.set(enabled);
    try {
      localStorage.setItem(PRIVACY_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage write errors
    }
  }

  togglePrivacyMode(): boolean {
    const next = !this.privacyMode();
    this.setPrivacyMode(next);
    return next;
  }

  addEntry(entry: Omit<TranslationHistoryEntry, 'id' | 'createdAt'>): boolean {
    if (this.privacyMode()) {
      return false;
    }

    const newEntry: TranslationHistoryEntry = {
      ...entry,
      id: this.generateId(),
      createdAt: new Date().toISOString(),
    };

    const updated = [newEntry, ...this.entries()].slice(0, MAX_HISTORY_ITEMS);
    this.entries.set(updated);
    this.persistEntries(updated);
    return true;
  }

  deleteEntry(id: string): void {
    const updated = this.entries().filter((item) => item.id !== id);
    this.entries.set(updated);
    this.persistEntries(updated);
  }

  clearAll(): void {
    this.entries.set([]);
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  searchEntries(query: string): TranslationHistoryEntry[] {
    const q = query.trim().toLowerCase();
    if (!q) {
      return this.entries();
    }
    return this.entries().filter(
      (item) =>
        item.originalText.toLowerCase().includes(q) ||
        item.translatedText.toLowerCase().includes(q) ||
        item.sourceLanguageName.toLowerCase().includes(q) ||
        item.targetLanguageName.toLowerCase().includes(q) ||
        item.sourceLanguage.toLowerCase().includes(q) ||
        item.targetLanguage.toLowerCase().includes(q)
    );
  }

  requestReuse(payload: ReuseTranslationPayload): void {
    this.pendingReuse.set(payload);
  }

  consumeReuse(): ReuseTranslationPayload | null {
    const current = this.pendingReuse();
    this.pendingReuse.set(null);
    return current;
  }

  private readEntriesFromStorage(): TranslationHistoryEntry[] {
    if (typeof localStorage === 'undefined') {
      return [];
    }
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private persistEntries(entries: TranslationHistoryEntry[]): void {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore quota/storage errors
    }
  }

  private readPrivacyFromStorage(): boolean {
    if (typeof localStorage === 'undefined') {
      return false;
    }
    try {
      return localStorage.getItem(PRIVACY_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  private generateId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}
