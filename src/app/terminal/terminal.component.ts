import {
  type AfterViewChecked,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  inject,
  signal,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TerminalService } from './terminal.service';

@Component({
  selector: 'gf-terminal',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0' },
  template: `
    <section
      class="gf-surface flex min-h-0 w-full flex-col overflow-hidden gf-anim-fade-in"
      aria-label="Git command terminal"
    >
      <header
        class="flex items-center justify-between gap-2 border-b border-surface-line px-3 py-2"
      >
        <div class="flex items-center gap-2">
          <span class="flex items-center gap-1.5" aria-hidden="true">
            <span class="size-2 rounded-full bg-danger/80"></span>
            <span class="size-2 rounded-full bg-warning/80"></span>
            <span class="size-2 rounded-full bg-success/80"></span>
          </span>
          <span class="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-faint">
            terminal
          </span>
        </div>
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="gf-focus-ring rounded-md border border-surface-line bg-canvas-elevated px-2 py-1 font-mono text-[10.5px] text-ink-muted transition-colors hover:border-surface-line-strong hover:text-ink-base"
            (click)="terminal.clear()"
            aria-label="Clear terminal output"
          >
            clear
          </button>
        </div>
      </header>

      <div
        #scrollContainer
        class="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4 font-mono text-[12.5px] leading-relaxed"
      >
        @for (entry of terminal.entries(); track entry.id) {
          @switch (entry.kind) {
            @case ('prompt') {
              <p class="text-ink-base">
                <span class="text-accent-300">$</span>
                <span class="ml-2">{{ entry.command }}</span>
              </p>
            }
            @case ('lines') {
              <div class="space-y-0.5">
                @for (line of entry.lines; track $index) {
                  <p
                    class="whitespace-pre-wrap"
                    [class.text-ink-base]="line.kind === 'stdout'"
                    [class.text-ink-muted]="line.kind === 'note'"
                    [class.text-danger]="line.kind === 'stderr'"
                    [class.text-ink-faint]="line.kind === 'command'"
                  >
                    {{ line.text }}
                  </p>
                }
              </div>
            }
            @case ('narrative') {
              <div
                class="rounded-md border border-surface-line bg-canvas-elevated/60 p-3 text-[12px] leading-relaxed text-ink-muted"
              >
                <p class="mb-1 font-sans text-[10.5px] uppercase tracking-[0.18em] text-ink-faint">
                  what just happened
                </p>
                <ul class="space-y-1">
                  @for (bullet of entry.bullets; track $index) {
                    <li class="flex gap-2 text-ink-base">
                      <span class="text-accent-300">·</span>
                      <span class="font-sans">{{ bullet }}</span>
                    </li>
                  }
                </ul>
              </div>
            }
            @case ('error') {
              <div class="text-danger">
                <p class="whitespace-pre-wrap">{{ entry.message }}</p>
                @if (entry.hint) {
                  <p class="mt-0.5 text-ink-muted">hint: {{ entry.hint }}</p>
                }
              </div>
            }
          }
        }
      </div>

      <footer class="border-t border-surface-line p-3">
        <label
          class="flex items-center gap-2 rounded-md border border-surface-line bg-canvas-base px-3 py-2 focus-within:border-accent-500/60 focus-within:shadow-[0_0_0_3px_rgba(64,121,255,0.18)]"
        >
          <span class="font-mono text-[12px] text-accent-300">$</span>
          <input
            #input
            type="text"
            class="w-full bg-transparent font-mono text-[12.5px] text-ink-base placeholder:text-ink-faint focus:outline-none"
            placeholder='try "git status", "git commit -m \"hi\"", or ":help"'
            aria-label="Git command input"
            spellcheck="false"
            autocomplete="off"
            [(ngModel)]="draft"
            (keydown)="onKeyDown($event)"
          />
        </label>
      </footer>
    </section>
  `,
})
export class TerminalComponent implements AfterViewChecked {
  protected readonly terminal = inject(TerminalService);
  protected readonly draftSignal = signal('');
  protected draft = '';

  @ViewChild('scrollContainer') private readonly scrollContainer?: ElementRef<HTMLDivElement>;

  private shouldScroll = false;
  private lastEntryCount = 0;

  ngAfterViewChecked(): void {
    const count = this.terminal.entries().length;
    if (count !== this.lastEntryCount) {
      this.lastEntryCount = count;
      this.shouldScroll = true;
    }
    if (this.shouldScroll && this.scrollContainer) {
      const el = this.scrollContainer.nativeElement;
      el.scrollTop = el.scrollHeight;
      this.shouldScroll = false;
    }
  }

  protected onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.submit();
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.draft = this.terminal.recallPrevious(this.draft);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.draft = this.terminal.recallNext();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'l') {
      event.preventDefault();
      this.terminal.clear();
    }
  }

  private submit(): void {
    const command = this.draft;
    if (command.trim().length === 0) return;
    this.terminal.submit(command);
    this.draft = '';
  }
}
