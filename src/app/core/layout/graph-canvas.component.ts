import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'gf-graph-canvas',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full min-h-0' },
  template: `
    <section
      class="gf-surface relative flex h-full min-h-0 flex-col overflow-hidden gf-anim-fade-in"
      aria-label="Repository graph"
    >
      <header
        class="flex items-center justify-between gap-2 border-b border-surface-line px-4 py-2"
      >
        <div class="flex items-center gap-2">
          <span class="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-faint">
            repository graph
          </span>
          <span class="gf-chip">main</span>
        </div>
        <div class="flex items-center gap-1.5">
          @for (tool of tools; track tool.id) {
            <button
              type="button"
              class="gf-focus-ring rounded-md border border-surface-line bg-canvas-elevated px-2 py-1 font-mono text-[11px] text-ink-muted transition-colors hover:border-surface-line-strong hover:text-ink-base"
              [attr.aria-label]="tool.label"
            >
              {{ tool.symbol }}
            </button>
          }
        </div>
      </header>

      <div class="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        <div
          class="pointer-events-none absolute inset-0 opacity-[0.55]"
          aria-hidden="true"
          style="
            background-image:
              linear-gradient(rgba(255, 255, 255, 0.025) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255, 255, 255, 0.025) 1px, transparent 1px);
            background-size: 32px 32px;
            mask-image: radial-gradient(ellipse at center, black 40%, transparent 80%);
          "
        ></div>

        <div class="relative z-10 max-w-md text-center">
          <div
            class="mx-auto mb-5 grid size-12 place-items-center rounded-full border border-surface-line bg-canvas-elevated"
          >
            <svg viewBox="0 0 24 24" class="size-5 text-accent-300" fill="none">
              <circle cx="6" cy="12" r="2.6" stroke="currentColor" stroke-width="1.5" />
              <circle cx="18" cy="6" r="2.6" stroke="currentColor" stroke-width="1.5" />
              <circle cx="18" cy="18" r="2.6" stroke="currentColor" stroke-width="1.5" />
              <path
                d="M8.2 11 L15.8 7 M8.2 13 L15.8 17"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </div>
          <h2 class="text-[15px] font-semibold tracking-tight text-ink-strong">
            The repository graph will render here.
          </h2>
          <p class="mt-2 text-[12.5px] leading-relaxed text-ink-muted">
            Once the simulation engine lands in Phase 3, this canvas will show commit nodes, branch
            refs, and the HEAD pointer with smooth, animated transitions.
          </p>
          <div class="mt-5 flex items-center justify-center gap-2">
            <span class="gf-chip">zoom / pan</span>
            <span class="gf-chip">hover</span>
            <span class="gf-chip">select</span>
          </div>
        </div>
      </div>

      <footer
        class="flex items-center justify-between gap-3 border-t border-surface-line px-4 py-2"
      >
        <div class="flex items-center gap-3 font-mono text-[11px] text-ink-faint">
          <span>HEAD →</span>
          <span class="text-ink-muted">—</span>
        </div>
        <div class="flex items-center gap-3 font-mono text-[11px] text-ink-faint">
          <span>0 commits</span>
          <span>·</span>
          <span>0 branches</span>
        </div>
      </footer>
    </section>
  `,
})
export class GraphCanvasComponent {
  protected readonly tools = [
    { id: 'zoom-in', symbol: '+', label: 'Zoom in' },
    { id: 'zoom-out', symbol: '−', label: 'Zoom out' },
    { id: 'fit', symbol: '⤢', label: 'Fit to view' },
  ] as const;
}
