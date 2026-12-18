import { Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { LanguageOption } from '../../models/language.model';

@Component({
  selector: 'app-language-selector',
  standalone: true,
  imports: [FormsModule, MatFormFieldModule, MatSelectModule, MatIconModule],
  templateUrl: './language-selector.component.html',
  styleUrl: './language-selector.component.scss',
})
export class LanguageSelectorComponent {
  readonly label = input.required<string>();
  readonly controlId = input<string>('language-select');
  readonly languages = input.required<LanguageOption[]>();
  readonly selectedCode = input.required<string>();
  readonly includeAutoDetect = input<boolean>(false);
  readonly detectedLabel = input<string | null>(null);
  readonly disabled = input<boolean>(false);

  readonly selectionChange = output<string>();
  readonly searchQuery = signal('');

  readonly filteredLanguages = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.languages();
    if (!q) {
      return list;
    }
    return list.filter(
      (lang) =>
        lang.name.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q)
    );
  });

  onValueChange(code: string): void {
    this.selectionChange.emit(code);
  }

  onOpenedChange(opened: boolean): void {
    if (!opened) {
      this.searchQuery.set('');
    }
  }

  stopSelectKeydown(event: KeyboardEvent): void {
    // Allow normal typing inside the search input without triggering MatSelect type-ahead
    event.stopPropagation();
  }
}
