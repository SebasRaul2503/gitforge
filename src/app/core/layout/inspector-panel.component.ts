import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'gf-inspector-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0' },
  template: `
    <section
      class="gf-surface flex min-h-0 w-full flex-col overflow-hidden gf-anim-fade-in"
      aria-label="Internal object inspector"
    >
      <header
        class="flex items-center justify-between gap-2 border-b border-surface-line px-4 py-2"
      >
        <span class="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-faint">
          internals
        </span>
        <span class="gf-chip">no selection</span>
      </header>

      <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-auto p-4">
        @for (concept of concepts; track concept.title) {
          <article
            class="rounded-md border border-surface-line bg-canvas-elevated/70 p-3"
          >
            <div class="flex items-center gap-2">
              <span
                class="size-1.5 rounded-full"
                [style.background-color]="concept.color"
              ></span>
              <h3 class="text-[12.5px] font-semibold tracking-tight text-ink-strong">
                {{ concept.title }}
              </h3>
            </div>
            <p class="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
              {{ concept.body }}
            </p>
          </article>
        }

        <div class="gf-divider"></div>

        <div class="rounded-md border border-dashed border-surface-line p-4 text-center">
          <p class="text-[12px] leading-relaxed text-ink-muted">
            Select a commit in the graph to inspect its
            <span class="font-mono text-ink-base">commit</span>,
            <span class="font-mono text-ink-base">tree</span>, and
            <span class="font-mono text-ink-base">blob</span> objects.
          </p>
        </div>
      </div>

      <footer class="border-t border-surface-line px-4 py-2 font-mono text-[11px] text-ink-faint">
        Inspector wires up in Phase 9.
      </footer>
    </section>
  `,
})
export class InspectorPanelComponent {
  protected readonly concepts = [
    {
      title: 'commit',
      color: '#6e99ff',
      body: 'A snapshot pointing at a tree, zero or more parent commits, and author/committer metadata. Identified by a content hash.',
    },
    {
      title: 'tree',
      color: '#2dd4bf',
      body: 'A directory listing — entries map filenames to other trees (subdirectories) or blobs (files).',
    },
    {
      title: 'blob',
      color: '#f4b740',
      body: 'The raw bytes of a single file at a single point in time. Content-addressed; identical files share a blob.',
    },
    {
      title: 'ref',
      color: '#c084fc',
      body: 'A named pointer to a commit. Branches are refs; tags are refs. Moving a ref does not move HEAD unless HEAD follows it.',
    },
    {
      title: 'HEAD',
      color: '#ff5c75',
      body: 'A pointer to the current commit. Usually attached to a branch ref. When pointed directly at a commit, the HEAD is "detached".',
    },
  ] as const;
}
