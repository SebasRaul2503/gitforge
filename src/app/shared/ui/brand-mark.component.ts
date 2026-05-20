import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'gf-brand-mark',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="relative grid size-8 place-items-center rounded-[10px] border border-surface-line bg-canvas-elevated shadow-soft"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" class="size-4 text-accent-300">
        <defs>
          <linearGradient id="gf-mark-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#6e99ff" />
            <stop offset="100%" stop-color="#c084fc" />
          </linearGradient>
        </defs>
        <circle cx="6" cy="6" r="2.6" fill="url(#gf-mark-grad)" />
        <circle cx="18" cy="6" r="2.6" fill="url(#gf-mark-grad)" />
        <circle cx="6" cy="18" r="2.6" fill="url(#gf-mark-grad)" />
        <circle cx="18" cy="18" r="2.6" fill="url(#gf-mark-grad)" />
        <path
          d="M6 6 L18 18 M18 6 L6 18"
          stroke="url(#gf-mark-grad)"
          stroke-width="1.4"
          stroke-linecap="round"
          fill="none"
          opacity="0.55"
        />
      </svg>
    </span>
  `,
})
export class BrandMarkComponent {}
