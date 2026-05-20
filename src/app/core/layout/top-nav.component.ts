import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BrandMarkComponent } from '../../shared/ui/brand-mark.component';

@Component({
  selector: 'gf-top-nav',
  standalone: true,
  imports: [BrandMarkComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header
      class="flex h-14 shrink-0 items-center justify-between gap-4 px-4"
      role="banner"
    >
      <div class="flex items-center gap-3">
        <gf-brand-mark />
        <div class="flex flex-col leading-tight">
          <span class="text-[13px] font-semibold tracking-tight text-ink-strong">GitForge</span>
          <span class="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
            Git Internals Visualizer
          </span>
        </div>
      </div>

      <nav class="flex items-center gap-1" aria-label="Primary">
        @for (item of navItems; track item.id) {
          <button
            type="button"
            class="gf-focus-ring rounded-md px-3 py-1.5 text-[12px] font-medium text-ink-muted transition-colors hover:bg-white/[0.04] hover:text-ink-base"
            [attr.data-active]="item.active"
          >
            {{ item.label }}
          </button>
        }
      </nav>

      <div class="flex items-center gap-2">
        <span class="gf-chip">
          <span class="size-1.5 rounded-full bg-success gf-anim-pulse"></span>
          local simulation
        </span>
        <button
          type="button"
          class="gf-focus-ring rounded-md border border-surface-line bg-canvas-elevated px-2.5 py-1.5 text-[12px] font-medium text-ink-base transition-colors hover:border-surface-line-strong hover:bg-canvas-overlay"
        >
          Reset session
        </button>
      </div>
    </header>
  `,
})
export class TopNavComponent {
  protected readonly navItems = [
    { id: 'workbench', label: 'Workbench', active: true },
    { id: 'learn', label: 'Learn', active: false },
    { id: 'docs', label: 'Docs', active: false },
  ] as const;
}
