import { Component } from '@angular/core';

@Component({
  selector: 'app-footer',
  standalone: true,
  template: `
    <footer class="vb-footer">
      <div class="vb-footer-inner">
        <p class="vb-footer-brand">
          <strong>VoiceBridge</strong> — Connecting Worlds Through Words.
        </p>
        <p class="vb-footer-credit">
          Developed by Rithika B S | CodeAlpha AI Internship – Task 1
        </p>
      </div>
    </footer>
  `,
  styles: [
    `
      .vb-footer {
        border-block-start: 1px solid var(--vb-border-subtle);
        background-color: var(--vb-bg-surface);
        padding-block: 1.15rem;
        margin-block-start: auto;
      }

      .vb-footer-inner {
        inline-size: min(1240px, 100% - 2rem);
        margin-inline: auto;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem 1.5rem;
        font-size: 0.875rem;
        color: var(--vb-text-secondary);
      }

      .vb-footer-brand,
      .vb-footer-credit {
        margin: 0;
      }

      .vb-footer-brand strong {
        color: var(--vb-text-primary);
      }
    `,
  ],
})
export class FooterComponent {}
