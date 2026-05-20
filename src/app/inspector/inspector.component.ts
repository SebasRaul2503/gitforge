import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RepositoryStore } from '../services/repository-store.service';
import { shortenId, type ObjectId } from '../models/object-id';
import { isTreeObject } from '../utils/guards';
import {
  collectBlobsForCommit,
  describeFileMode,
  findRefsPointingAt,
  renderCommitRaw,
  renderTreeRaw,
} from './inspector-helpers';

type InspectorTab = 'overview' | 'tree' | 'blobs' | 'raw';

@Component({
  selector: 'gf-inspector',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0' },
  template: `
    <section
      class="gf-surface flex min-h-0 w-full flex-col overflow-hidden gf-anim-fade-in"
      aria-label="Internal object inspector"
    >
      <header class="flex items-center justify-between gap-2 border-b border-surface-line px-4 py-2">
        <span class="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-faint">
          internals
        </span>
        @if (commit(); as c) {
          <span class="gf-chip">
            <span class="size-1.5 rounded-full bg-accent-300"></span>
            commit {{ shortId(c.id) }}
          </span>
        } @else {
          <span class="gf-chip">no selection</span>
        }
      </header>

      @if (commit(); as c) {
        <nav class="flex border-b border-surface-line">
          @for (tab of tabs; track tab.id) {
            <button
              type="button"
              class="gf-focus-ring flex-1 px-3 py-2 text-[11.5px] font-mono uppercase tracking-[0.15em] transition-colors"
              [class.text-ink-strong]="active() === tab.id"
              [class.text-ink-faint]="active() !== tab.id"
              [class.bg-canvas-elevated]="active() === tab.id"
              (click)="active.set(tab.id)"
            >
              {{ tab.label }}
            </button>
          }
        </nav>

        <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4">
          @switch (active()) {
            @case ('overview') {
              <article class="space-y-3">
                <header>
                  <h3 class="text-[13px] font-semibold tracking-tight text-ink-strong">
                    {{ firstLine(c.message) }}
                  </h3>
                  <p class="mt-1 font-mono text-[11px] text-ink-faint">
                    {{ c.id }}
                  </p>
                </header>

                <dl class="grid grid-cols-[100px_1fr] gap-x-3 gap-y-1.5 text-[12px]">
                  <dt class="text-ink-faint">tree</dt>
                  <dd class="font-mono text-ink-base">{{ shortId(c.treeId) }}</dd>

                  <dt class="text-ink-faint">parents</dt>
                  <dd class="font-mono text-ink-base">
                    @if (c.parentIds.length === 0) {
                      <span class="text-ink-muted">(root commit)</span>
                    }
                    @for (parent of c.parentIds; track parent) {
                      <button
                        type="button"
                        class="gf-focus-ring mr-1 rounded-sm bg-canvas-overlay px-1.5 py-0.5 text-accent-200 hover:text-accent-300"
                        (click)="select(parent)"
                      >
                        {{ shortId(parent) }}
                      </button>
                    }
                  </dd>

                  <dt class="text-ink-faint">author</dt>
                  <dd class="text-ink-base">
                    {{ c.author.name }}
                    <span class="text-ink-muted">&lt;{{ c.author.email }}&gt;</span>
                  </dd>

                  <dt class="text-ink-faint">date</dt>
                  <dd class="text-ink-base">{{ formatDate(c.author.timestamp) }}</dd>

                  <dt class="text-ink-faint">refs</dt>
                  <dd>
                    @if (refs().length === 0) {
                      <span class="text-ink-muted">(unreferenced)</span>
                    }
                    @for (ref of refs(); track ref) {
                      <span class="gf-chip mr-1">{{ ref }}</span>
                    }
                  </dd>
                </dl>

                <div class="gf-divider"></div>

                <p class="whitespace-pre-wrap text-[12.5px] leading-relaxed text-ink-base">{{ c.message }}</p>

                <aside
                  class="rounded-md border border-surface-line bg-canvas-elevated/60 p-3 text-[12px] leading-relaxed text-ink-muted"
                >
                  <p class="mb-1 font-sans text-[10.5px] uppercase tracking-[0.18em] text-ink-faint">
                    what this commit really is
                  </p>
                  <ul class="space-y-1 text-ink-base">
                    <li>
                      <span class="text-accent-300">·</span>
                      The commit object stores a pointer to one tree object — that tree captures
                      the entire project state at this moment.
                    </li>
                    <li>
                      <span class="text-accent-300">·</span>
                      The {{ c.parentIds.length === 0 ? 'absence of a parent' : c.parentIds.length === 1 ? 'single parent' : c.parentIds.length + ' parents' }}
                      tells you this is a {{ c.parentIds.length === 0 ? 'root commit' : c.parentIds.length === 1 ? 'normal commit' : 'merge commit' }}.
                    </li>
                  </ul>
                </aside>
              </article>
            }
            @case ('tree') {
              <article class="space-y-3">
                <header class="flex items-center justify-between">
                  <h3 class="text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-faint">
                    tree {{ shortId(c.treeId) }}
                  </h3>
                  <span class="font-mono text-[11px] text-ink-muted">
                    {{ blobs().length }} file(s)
                  </span>
                </header>

                <ul class="space-y-1.5 text-[12px]">
                  @for (item of treeEntries(); track item.path) {
                    <li class="flex items-center gap-3 rounded-md border border-surface-line bg-canvas-elevated/50 px-3 py-2">
                      <span class="font-mono text-[10.5px] text-ink-faint">{{ item.entry.mode }}</span>
                      <span
                        class="font-mono text-[10.5px] uppercase tracking-[0.15em]"
                        [style.color]="item.entry.type === 'tree' ? '#2dd4bf' : '#f4b740'"
                      >
                        {{ item.entry.type }}
                      </span>
                      <span class="font-mono text-[11px] text-ink-muted">{{ shortId(item.entry.objectId) }}</span>
                      <span class="ml-auto truncate font-sans text-ink-base">{{ item.path }}</span>
                    </li>
                  }
                </ul>
              </article>
            }
            @case ('blobs') {
              <article class="space-y-3">
                <header class="flex items-center justify-between">
                  <h3 class="text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-faint">
                    blobs at this commit
                  </h3>
                </header>
                @for (item of blobs(); track item.path) {
                  <div class="overflow-hidden rounded-md border border-surface-line bg-canvas-elevated/50">
                    <header
                      class="flex items-center justify-between gap-3 border-b border-surface-line/70 px-3 py-1.5"
                    >
                      <span class="truncate font-sans text-[12px] text-ink-base">{{ item.path }}</span>
                      <div class="flex items-center gap-2 font-mono text-[10.5px] text-ink-faint">
                        <span>{{ shortId(item.blob.id) }}</span>
                        <span>·</span>
                        <span>{{ item.blob.size }}b</span>
                      </div>
                    </header>
                    <pre
                      class="m-0 max-h-40 overflow-auto whitespace-pre-wrap px-3 py-2 font-mono text-[11.5px] leading-snug text-ink-base"
                    >{{ item.blob.content }}</pre>
                  </div>
                }
                @if (blobs().length === 0) {
                  <p class="text-ink-muted">No blobs at this commit's tree.</p>
                }
              </article>
            }
            @case ('raw') {
              <article class="space-y-4 text-[12px] text-ink-base">
                <section>
                  <h3 class="mb-1 font-mono text-[10.5px] uppercase tracking-[0.18em] text-ink-faint">
                    git cat-file -p {{ shortId(c.id) }}
                  </h3>
                  <pre
                    class="m-0 overflow-auto rounded-md border border-surface-line bg-canvas-elevated/50 p-3 font-mono text-[11.5px] leading-snug"
                  >{{ rawCommit() }}</pre>
                </section>
                <section>
                  <h3 class="mb-1 font-mono text-[10.5px] uppercase tracking-[0.18em] text-ink-faint">
                    git cat-file -p {{ shortId(c.treeId) }}
                  </h3>
                  <pre
                    class="m-0 overflow-auto rounded-md border border-surface-line bg-canvas-elevated/50 p-3 font-mono text-[11.5px] leading-snug"
                  >{{ rawTree() }}</pre>
                </section>
              </article>
            }
          }
        </div>
      } @else {
        <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-auto p-4">
          @for (concept of concepts; track concept.title) {
            <article class="rounded-md border border-surface-line bg-canvas-elevated/70 p-3">
              <div class="flex items-center gap-2">
                <span class="size-1.5 rounded-full" [style.background-color]="concept.color"></span>
                <h3 class="text-[12.5px] font-semibold tracking-tight text-ink-strong">
                  {{ concept.title }}
                </h3>
              </div>
              <p class="mt-1.5 text-[12px] leading-relaxed text-ink-muted">{{ concept.body }}</p>
            </article>
          }
          <div class="rounded-md border border-dashed border-surface-line p-4 text-center">
            <p class="text-[12px] leading-relaxed text-ink-muted">
              Click a commit node to inspect its
              <span class="font-mono text-ink-base">commit</span>,
              <span class="font-mono text-ink-base">tree</span>, and
              <span class="font-mono text-ink-base">blob</span> objects.
            </p>
          </div>
        </div>
      }

      <footer class="border-t border-surface-line px-4 py-2 font-mono text-[11px] text-ink-faint">
        @if (commit()) {
          showing object hierarchy for the selected commit
        } @else {
          select any commit in the graph
        }
      </footer>
    </section>
  `,
})
export class InspectorComponent {
  protected readonly store = inject(RepositoryStore);
  protected readonly commit = this.store.selectedCommit;
  protected readonly active = signal<InspectorTab>('overview');
  protected readonly shortId = (id: ObjectId): string => shortenId(id);

  protected readonly tabs = [
    { id: 'overview' as const, label: 'overview' },
    { id: 'tree' as const, label: 'tree' },
    { id: 'blobs' as const, label: 'blobs' },
    { id: 'raw' as const, label: 'raw' },
  ];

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
      body: 'The raw bytes of a single file. Content-addressed; identical files share a blob.',
    },
    {
      title: 'ref',
      color: '#c084fc',
      body: 'A named pointer to a commit. Branches are refs; tags are refs.',
    },
    {
      title: 'HEAD',
      color: '#ff5c75',
      body: 'A pointer to the current commit. Usually attached to a branch; when pointed directly at a commit it is "detached".',
    },
  ] as const;

  protected readonly refs = computed<readonly string[]>(() => {
    const c = this.commit();
    return c ? findRefsPointingAt(this.store.repository(), c.id) : [];
  });

  protected readonly blobs = computed(() => {
    const c = this.commit();
    return c ? collectBlobsForCommit(this.store.repository(), c) : [];
  });

  protected readonly treeEntries = computed(() => {
    const c = this.commit();
    if (!c) return [];
    const repo = this.store.repository();
    return [...enumerateTreeShallow(repo, c.treeId)];
  });

  protected readonly rawCommit = computed(() => {
    const c = this.commit();
    return c ? renderCommitRaw(c) : '';
  });

  protected readonly rawTree = computed(() => {
    const c = this.commit();
    if (!c) return '';
    const obj = this.store.repository().objects.get(c.treeId);
    return obj && isTreeObject(obj) ? renderTreeRaw(obj) : '';
  });

  protected select(id: ObjectId): void {
    this.store.selectCommit(id);
  }

  protected firstLine(message: string): string {
    return message.split('\n')[0] ?? message;
  }

  protected formatDate(ms: number): string {
    try {
      return new Date(ms).toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return String(ms);
    }
  }

  protected describeFileMode = describeFileMode;
}

function* enumerateTreeShallow(
  repo: ReturnType<RepositoryStore['repository']>,
  rootTreeId: ObjectId,
): Generator<{ entry: { mode: string; type: 'tree' | 'blob'; objectId: ObjectId; name: string }; path: string }, void, void> {
  const obj = repo.objects.get(rootTreeId);
  if (!obj || obj.type !== 'tree') return;
  // shallow listing of the root tree only — Phase 11 will add expandable nesting
  for (const entry of obj.entries) {
    yield { entry, path: entry.name };
  }
}
