import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { BrandMarkComponent } from '../../shared/ui/brand-mark.component';
import { LearnService } from '../../education/learn.service';
import { RepositoryStore } from '../../services/repository-store.service';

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
        <button
          type="button"
          class="gf-focus-ring rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors"
          [class.text-ink-strong]="!learnMode()"
          [class.text-ink-muted]="learnMode()"
          [class.bg-white/5]="!learnMode()"
          (click)="learn.setLearnMode(false)"
        >
          Workbench
        </button>
        <button
          type="button"
          class="gf-focus-ring rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors"
          [class.text-ink-strong]="learnMode()"
          [class.text-ink-muted]="!learnMode()"
          [class.bg-white/5]="learnMode()"
          (click)="learn.setLearnMode(true)"
        >
          Learn
        </button>
      </nav>

      <div class="flex items-center gap-2">
        <span class="gf-chip">
          <span class="size-1.5 rounded-full bg-success gf-anim-pulse"></span>
          local simulation
        </span>
        <button
          type="button"
          class="gf-focus-ring rounded-md border border-surface-line bg-canvas-elevated px-2.5 py-1.5 text-[12px] font-medium text-ink-base transition-colors hover:border-surface-line-strong hover:bg-canvas-overlay"
          (click)="store.reset()"
        >
          Reset session
        </button>
      </div>
    </header>
  `,
})
export class TopNavComponent {
  protected readonly learn = inject(LearnService);
  protected readonly store = inject(RepositoryStore);
  protected readonly learnMode = computed(() => this.learn.learnMode());
}
