import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'gf-status-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer
      class="flex h-7 shrink-0 items-center justify-between gap-3 border-t border-surface-line px-4 font-mono text-[11px] text-ink-faint"
      role="contentinfo"
    >
      <div class="flex items-center gap-3">
        <span>v0.1.0</span>
        <span class="text-ink-faint/60">·</span>
        <span>frontend-only · angular {{ angularVersion }} · signals · standalone</span>
      </div>
      <div class="flex items-center gap-3">
        <span>press <kbd class="rounded-sm border border-surface-line bg-canvas-elevated px-1">?</kbd> for shortcuts</span>
        <span class="text-ink-faint/60">·</span>
        <span><kbd class="rounded-sm border border-surface-line bg-canvas-elevated px-1">/</kbd> to focus terminal</span>
      </div>
    </footer>
  `,
})
export class StatusBarComponent {
  protected readonly angularVersion = '20';
}
