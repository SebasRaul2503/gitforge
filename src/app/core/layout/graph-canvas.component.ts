import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { GraphViewComponent } from '../../graph/rendering/graph-view.component';
import { RepositoryStore } from '../../services/repository-store.service';

@Component({
  selector: 'gf-graph-canvas',
  standalone: true,
  imports: [GraphViewComponent],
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
          @if (currentBranch()) {
            <span class="gf-chip">
              <span class="size-1.5 rounded-full bg-accent-300"></span>
              {{ currentBranch() }}
            </span>
          } @else if (head()?.mode === 'detached') {
            <span class="gf-chip" style="color: #ff5c75; border-color: rgba(255,92,117,0.3)">
              detached HEAD
            </span>
          }
        </div>
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="gf-focus-ring rounded-md border border-surface-line bg-canvas-elevated px-2 py-1 font-mono text-[11px] text-ink-muted transition-colors hover:border-surface-line-strong hover:text-ink-base"
            (click)="store.reseedDemo()"
            aria-label="Reseed demo repository"
          >
            reseed demo
          </button>
        </div>
      </header>

      <div class="relative min-h-0 flex-1">
        <gf-graph-view />
      </div>

      <footer
        class="flex items-center justify-between gap-3 border-t border-surface-line px-4 py-2"
      >
        <div class="flex items-center gap-3 font-mono text-[11px] text-ink-faint">
          <span>HEAD →</span>
          <span class="text-ink-base">{{ headLabel() }}</span>
        </div>
        <div class="flex items-center gap-3 font-mono text-[11px] text-ink-faint">
          <span>{{ store.commitCount() }} commits</span>
          <span>·</span>
          <span>{{ store.branchCount() }} branches</span>
        </div>
      </footer>
    </section>
  `,
})
export class GraphCanvasComponent {
  protected readonly store = inject(RepositoryStore);
  protected readonly head = this.store.headRef;

  protected currentBranch(): string | null {
    const head = this.head();
    return head?.mode === 'attached' ? head.branchName : null;
  }

  protected headLabel(): string {
    const head = this.head();
    if (!head) return '∅';
    const commit = this.store.headCommit();
    if (head.mode === 'attached') {
      return commit ? `${head.branchName} → ${commit.id.slice(0, 7)}` : head.branchName;
    }
    return commit ? `(detached) ${commit.id.slice(0, 7)}` : '(detached)';
  }
}
