import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'gf-terminal-panel',
  standalone: true,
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
          <span class="flex items-center gap-1.5">
            <span class="size-2 rounded-full bg-danger/80"></span>
            <span class="size-2 rounded-full bg-warning/80"></span>
            <span class="size-2 rounded-full bg-success/80"></span>
          </span>
          <span
            class="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-faint"
          >
            terminal
          </span>
        </div>
        <span class="gf-chip">sim</span>
      </header>

      <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4 font-mono text-[12.5px]">
        <div class="leading-relaxed text-ink-muted">
          <p class="text-ink-base">
            <span class="text-accent-300">gitforge</span>
            <span class="text-ink-faint">@</span>
            <span class="text-ink-base">workbench</span>
            <span class="text-ink-faint">:</span>
            <span class="text-success">~</span>
            <span class="ml-1 text-ink-faint">·</span>
          </p>
          <p class="mt-2">
            <span class="text-ink-faint"># </span>
            GitForge simulates the git plumbing layer entirely in your browser.
          </p>
          <p>
            <span class="text-ink-faint"># </span>
            No commands are executed against a real repository.
          </p>
        </div>

        <div class="gf-divider"></div>

        <ul class="space-y-2 text-ink-base">
          @for (cmd of suggestions; track cmd.token) {
            <li class="flex items-start gap-3">
              <span
                class="mt-[2px] inline-flex shrink-0 items-center rounded-sm border border-surface-line bg-canvas-overlay px-1.5 py-0.5 font-mono text-[11px] text-accent-200"
              >
                {{ cmd.token }}
              </span>
              <span class="text-[12px] leading-snug text-ink-muted">{{ cmd.hint }}</span>
            </li>
          }
        </ul>
      </div>

      <footer class="border-t border-surface-line p-3">
        <label
          class="flex items-center gap-2 rounded-md border border-surface-line bg-canvas-base px-3 py-2 focus-within:border-accent-500/60 focus-within:shadow-[0_0_0_3px_rgba(64,121,255,0.18)]"
        >
          <span class="font-mono text-[12px] text-accent-300">$</span>
          <input
            type="text"
            disabled
            class="w-full bg-transparent font-mono text-[12.5px] text-ink-base placeholder:text-ink-faint focus:outline-none"
            placeholder="git ... — command palette wires up in Phase 4"
            aria-label="Git command input"
          />
        </label>
      </footer>
    </section>
  `,
})
export class TerminalPanelComponent {
  protected readonly suggestions = [
    { token: 'git init', hint: 'create an empty repository' },
    { token: 'git commit', hint: 'snapshot the staging area into a new commit object' },
    { token: 'git branch <name>', hint: 'create a new ref pointing at HEAD' },
    { token: 'git checkout <ref>', hint: 'move HEAD; may detach when pointing at a commit' },
    { token: 'git merge <ref>', hint: 'integrate another branch into the current one' },
    { token: 'git rebase <ref>', hint: 'replay commits on top of a different base' },
    { token: 'git reset [--soft|--mixed|--hard]', hint: 'move the branch ref and (optionally) tree' },
  ] as const;
}
