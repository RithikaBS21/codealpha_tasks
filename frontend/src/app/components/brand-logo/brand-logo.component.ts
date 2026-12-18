import { Component, input } from '@angular/core';

@Component({
  selector: 'app-brand-logo',
  standalone: true,
  template: `
    <svg
      class="brand-logo"
      [style.width.px]="size()"
      [style.height.px]="size()"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="14" fill="#102B46" />
      <path
        d="M12 43 C20 21, 44 21, 52 43"
        stroke="#2DD4BF"
        stroke-width="3.5"
        stroke-linecap="round"
      />
      <line
        x1="10"
        y1="43"
        x2="54"
        y2="43"
        stroke="#0D9488"
        stroke-width="3"
        stroke-linecap="round"
      />
      <line x1="20" y1="31" x2="20" y2="43" stroke="#2DD4BF" stroke-width="3" stroke-linecap="round" />
      <line x1="26" y1="22" x2="26" y2="43" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" />
      <line x1="32" y1="17" x2="32" y2="43" stroke="#2DD4BF" stroke-width="3.2" stroke-linecap="round" />
      <line x1="38" y1="22" x2="38" y2="43" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" />
      <line x1="44" y1="31" x2="44" y2="43" stroke="#2DD4BF" stroke-width="3" stroke-linecap="round" />
    </svg>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
      }
      .brand-logo {
        display: block;
      }
    `,
  ],
})
export class BrandLogoComponent {
  readonly size = input<number>(36);
}
